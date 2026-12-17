import { describe, expect, it } from 'vitest'
import { testLoans } from './fixtures'
import { insights } from './insights'
import type { Loan } from './types'

const T = '2026-12-10'
const [home, car] = testLoans(T)
const m = (n: number) => `${Math.round(n)}`

describe('nhìn lại khoản vay', () => {
  it('dư nợ và gốc đã trả là ước tính khi chưa ghi lần trả', () => {
    const r = insights(home, T, m)
    expect(r.items.find((i) => i.key === 'balance')!.basis).toBe('estimate')
    expect(r.items.find((i) => i.key === 'principal')!.basis).toBe('estimate')
  })
  it('có ghi phần gốc thì dùng số bạn ghi, và nói rõ lần nào chưa tách', () => {
    const l: Loan = {
      ...home,
      payments: [
        { id: 'a', k: 21, paidOn: '2026-10-15', amount: 20e6, principal: 6e6, interest: 14e6, fees: null, recordedAt: T },
        { id: 'b', k: 22, paidOn: '2026-11-15', amount: 20e6, principal: null, interest: null, fees: null, recordedAt: T },
      ],
    }
    const p = insights(l, T, m).items.find((i) => i.key === 'principal')!
    expect(p.basis).toBe('recorded')
    expect(p.text).toContain('6000000')
    expect(p.text).toContain('1 payment has no principal split')
  })
  it('lãi đổi: nói kỳ tới tăng bao nhiêu so với mức trước', () => {
    const r = insights(car, T, m).items.find((i) => i.key === 'rate')!
    expect(r.text).toContain('8,2% lên 13%')
    expect(r.text).toContain('tăng')
    expect(r.text).toContain('up from 8.2% to 13%')
    expect(r.text).toContain('rises')
  })
  it('khoản nháp không có ý nào', () => {
    const d: Loan = { ...home, fields: { ...home.fields, promo: 'empty' } }
    expect(insights(d, T, m).items).toEqual([])
  })
})
