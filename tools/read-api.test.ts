import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { FALLBACK_MODELS, hit, isSampleImage, LIMIT, POST, resetHits, SAMPLE_SHA256, sameOrigin, WINDOW_MS } from '../api/read'

// Sprint 1 (P0-8): giới hạn mềm cho chỗ đọc ảnh bằng AI.
function req(headers: Record<string, string>, body = '{}') {
  return new Request('https://floaty.example/api/read', { method: 'POST', headers, body })
}

describe('đọc ảnh bằng AI: chống lạm dụng', () => {
  beforeEach(() => {
    resetHits()
    process.env.GEMINI_API_KEY = 'test-key'
  })
  afterEach(() => {
    delete process.env.GEMINI_API_KEY
  })

  it('chỉ nhận yêu cầu từ chính trang', () => {
    expect(sameOrigin(req({ origin: 'https://floaty.example', host: 'floaty.example' }))).toBe(true)
    expect(sameOrigin(req({ origin: 'https://evil.example', host: 'floaty.example' }))).toBe(false)
    expect(sameOrigin(req({ host: 'floaty.example' }))).toBe(false)
  })

  it('khác trang thì trả 403, không gọi AI', async () => {
    const r = await POST(req({ origin: 'https://evil.example', host: 'floaty.example' }))
    expect(r.status).toBe(403)
  })

  it(`mỗi IP tối đa ${LIMIT} lần trong 10 phút`, () => {
    const t = 1_000_000
    for (let i = 0; i < LIMIT; i++) expect(hit('1.2.3.4', t + i)).toBe(0)
    expect(hit('1.2.3.4', t + LIMIT)).toBeGreaterThan(0)
    expect(hit('5.6.7.8', t + LIMIT)).toBe(0)
    expect(hit('1.2.3.4', t + WINDOW_MS + 1)).toBe(0)
  })

  it('vượt giới hạn thì trả 429 kèm thời gian chờ', async () => {
    const h = { origin: 'https://floaty.example', host: 'floaty.example', 'x-real-ip': '9.9.9.9' }
    for (let i = 0; i < LIMIT; i++) hit('9.9.9.9')
    const r = await POST(req(h))
    expect(r.status).toBe(429)
    expect(Number(r.headers.get('retry-after'))).toBeGreaterThan(0)
  })

  it('ảnh hỏng vẫn bị từ chối (400)', async () => {
    const h = { origin: 'https://floaty.example', host: 'floaty.example', 'x-real-ip': '8.8.8.8' }
    const r = await POST(req(h, JSON.stringify({ image: 'không phải base64', mime: 'image/png' })))
    expect(r.status).toBe(400)
  })
})

describe('AI only reads the sample contracts on the public site', () => {
  const h = { origin: 'https://floaty.example', host: 'floaty.example', 'x-real-ip': '6.6.6.6' }
  const sample = readFileSync('public/mau/hop-dong-xe.png').toString('base64')
  beforeEach(() => {
    resetHits()
    process.env.GEMINI_API_KEY = 'test-key'
  })
  afterEach(() => {
    delete process.env.GEMINI_API_KEY
    delete process.env.FLOATY_AI_ANY_IMAGE
    vi.unstubAllGlobals()
  })

  it('the allow-list matches the sample files exactly', () => {
    for (const f of ['public/mau/hop-dong-nha.png', 'public/mau/hop-dong-xe.png'])
      expect(SAMPLE_SHA256.has(createHash('sha256').update(readFileSync(f)).digest('hex'))).toBe(true)
    expect(isSampleImage(sample)).toBe(true)
    expect(isSampleImage('aGVsbG8=')).toBe(false)
  })

  it('any other image gets 403 sample_only and never reaches Gemini', async () => {
    const calls: string[] = []
    vi.stubGlobal('fetch', async (u: string) => (calls.push(u), new Response('{}')))
    const r = await POST(req(h, JSON.stringify({ image: 'aGVsbG8=', mime: 'image/jpeg' })))
    expect(r.status).toBe(403)
    expect(((await r.json()) as { error: string }).error).toBe('sample_only')
    expect(calls).toHaveLength(0)
  })

  it('a sample contract is sent to Gemini', async () => {
    const calls: string[] = []
    vi.stubGlobal('fetch', async (u: string) => (calls.push(u), new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: '{}' }] } }] }))))
    const r = await POST(req(h, JSON.stringify({ image: sample, mime: 'image/png' })))
    expect(r.status).toBe(200)
    expect(calls).toHaveLength(1)
  })

  it('FLOATY_AI_ANY_IMAGE=1 lifts the limit (local testing or a paid tier)', async () => {
    process.env.FLOATY_AI_ANY_IMAGE = '1'
    vi.stubGlobal('fetch', async () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: '{}' }] } }] })))
    const r = await POST(req(h, JSON.stringify({ image: 'aGVsbG8=', mime: 'image/png' })))
    expect(r.status).toBe(200)
  })
})

describe('đọc ảnh bằng AI: chọn model', () => {
  const h = { origin: 'https://floaty.example', host: 'floaty.example', 'x-real-ip': '7.7.7.7' }
  const body = JSON.stringify({ image: 'aGVsbG8=', mime: 'image/png' })
  beforeEach(() => {
    resetHits()
    process.env.GEMINI_API_KEY = 'test-key'
    process.env.FLOATY_AI_ANY_IMAGE = '1'
  })
  afterEach(() => {
    delete process.env.GEMINI_API_KEY
    delete process.env.FLOATY_AI_ANY_IMAGE
    delete process.env.GEMINI_MODEL
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })
  const ok = () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: '{"termMonths":{"value":240,"quote":"240 tháng"}}' }] } }] }), { status: 200 })

  it('model mặc định là model có trong tài liệu Gemini API', async () => {
    const calls: string[] = []
    vi.stubGlobal('fetch', async (u: string) => (calls.push(u), ok()))
    const r = await POST(req(h, body))
    expect(r.status).toBe(200)
    expect(calls[0]).toContain(`/models/${FALLBACK_MODELS[0]}:generateContent`)
  })

  it('model đặt trong biến môi trường bị gỡ (404) thì thử model dự phòng', async () => {
    process.env.GEMINI_MODEL = 'gemini-da-go'
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const calls: string[] = []
    vi.stubGlobal('fetch', async (u: string) => (calls.push(u), calls.length === 1 ? new Response('{}', { status: 404 }) : ok()))
    const r = await POST(req(h, body))
    expect(r.status).toBe(200)
    expect(calls).toHaveLength(2)
    expect(calls[1]).toContain(FALLBACK_MODELS[0])
  })

  it('model overloaded (503) falls back to the lighter model', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const calls: string[] = []
    vi.stubGlobal('fetch', async (u: string) => (calls.push(u), calls.length === 1 ? new Response('{}', { status: 503 }) : ok()))
    const r = await POST(req(h, body))
    expect(r.status).toBe(200)
    expect(calls).toHaveLength(2)
    expect(calls[1]).toContain(FALLBACK_MODELS[1])
  })

  it('every model overloaded (503) returns 502 ai_failed after trying each once', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const calls: string[] = []
    vi.stubGlobal('fetch', async (u: string) => (calls.push(u), new Response('{}', { status: 503 })))
    const r = await POST(req(h, body))
    expect(r.status).toBe(502)
    expect(calls).toHaveLength(FALLBACK_MODELS.length)
  })

  it('lỗi khác 404 (ví dụ hết lượt 429) thì dừng, không thử model khác', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const calls: string[] = []
    vi.stubGlobal('fetch', async (u: string) => (calls.push(u), new Response('{}', { status: 429 })))
    const r = await POST(req(h, body))
    // Hết hạn mức miễn phí của Gemini: báo 503 ai_quota để người dùng biết là tạm thời
    expect(r.status).toBe(503)
    expect(((await r.json()) as { error: string }).error).toBe('ai_quota')
    expect(calls).toHaveLength(1)
  })

  it('lỗi máy chủ Gemini (500) trả 502, không thử model khác', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const calls: string[] = []
    vi.stubGlobal('fetch', async (u: string) => (calls.push(u), new Response('{}', { status: 500 })))
    const r = await POST(req(h, body))
    expect(r.status).toBe(502)
    expect(calls).toHaveLength(1)
  })
})
