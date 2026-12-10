import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { BANNED_PHRASES } from './format'
import { applyAi, DEMO_RESULT } from './aiRead'
import { blankLoan } from './store'

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f)
    if (statSync(p).isDirectory()) return files(p)
    return /\.tsx?$/.test(p) && !p.endsWith('.test.ts') && !p.endsWith('format.ts') ? [p] : []
  })
}

describe('câu chữ', () => {
  it('giao diện không có câu cấm', () => {
    const hits: string[] = []
    for (const f of [...files('src'), ...files('api')]) {
      const t = readFileSync(f, 'utf8').toLowerCase()
      for (const b of BANNED_PHRASES) if (t.includes(b)) hits.push(`${f}: ${b}`)
    }
    expect(hits).toEqual([])
  })
})

describe('kết quả AI', () => {
  it('ô hợp lệ thành "AI đề xuất", không tự xác nhận', () => {
    const { loan, count } = applyAi(blankLoan('car', '2026-12-10'), DEMO_RESULT.car)
    expect(count).toBe(10)
    expect(Object.values(loan.fields).includes('confirmed')).toBe(false)
    expect(loan.fields.insurance).toBe('ai')
    expect(loan.insurance.extraMarginIfOutside).toBe(3)
  })
  it('bỏ qua giá trị vô lý hoặc sai kiểu', () => {
    const { loan, count } = applyAi(blankLoan('home', '2026-12-10'), {
      principal: { value: 'một tỷ', quote: 'x' },
      margin: { value: 55, quote: 'x' },
      disbursedOn: { value: '2026-02-31', quote: 'x' },
      promo: { value: [{ months: 12, rate: 9.5 }], quote: 'x'.repeat(500) },
      ghost: { value: 1 },
    })
    expect(count).toBe(1)
    expect(loan.fields.principal).toBe('empty')
    expect(loan.fields.margin).toBe('empty')
    expect(loan.ai.promo!.quote.length).toBeLessThanOrEqual(240)
  })
  it('đầu vào rỗng không làm hỏng', () => {
    expect(applyAi(blankLoan('home', '2026-12-10'), null).count).toBe(0)
  })
})
