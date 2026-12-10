import { describe, expect, it } from 'vitest'
import { applyAi, DEMO_RESULT } from './aiRead'
import { clauses } from './contract'
import { testLoans as sampleLoans } from './fixtures'
import { blankLoan } from './store'

describe('đọc hiểu điều khoản', () => {
  it('khoản vay trống: mọi ô ở nhóm chưa tìm thấy', () => {
    const cs = clauses(blankLoan('home', '2026-12-10'))
    expect(cs.every((c) => c.group === 'missing')).toBe(true)
    expect(cs.some((c) => c.key === 'monthlyIncome')).toBe(false)
  })
  it('ô AI chưa xác nhận là chưa rõ, có nguyên văn và không có ảnh hưởng', () => {
    const { loan } = applyAi(blankLoan('car', '2026-12-10'), DEMO_RESULT.car)
    const m = clauses(loan).find((c) => c.key === 'margin')!
    expect(m.group).toBe('unclear')
    expect(m.quote).toBeTruthy()
    expect(m.impact).toBeNull()
  })
  it('khoản vay mẫu đã xác nhận: chia nhóm quan trọng / cần lưu ý, có ảnh hưởng bằng số', () => {
    const home = sampleLoans('2026-12-10')[0]
    const cs = clauses(home)
    expect(cs.find((c) => c.key === 'margin')!.group).toBe('key')
    expect(cs.find((c) => c.key === 'prepayFees')!.group).toBe('watch')
    expect(cs.find((c) => c.key === 'margin')!.impact).toMatch(/Lãi sau ưu đãi theo công thức/)
    expect(cs.find((c) => c.key === 'margin')!.source).toBe('contract')
  })
  it('không dùng từ kết luận pháp lý', () => {
    const txt = JSON.stringify(clauses(sampleLoans('2026-12-10')[1])).toLowerCase()
    for (const w of ['vi phạm', 'trái luật', 'bất hợp pháp']) expect(txt.includes(w)).toBe(false)
  })
})
