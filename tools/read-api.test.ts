import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { hit, LIMIT, POST, resetHits, sameOrigin, WINDOW_MS } from '../api/read'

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
