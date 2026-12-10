import { describe, expect, it } from 'vitest'
import { cashflow, emergency } from './cashflow'
import { testLoans as sampleLoans, testProfile as sampleProfile } from './fixtures'
import { blankProfile } from './store'

const today = '2026-12-10'

describe('thu chi', () => {
  it('chưa đủ dữ liệu khi thiếu thu nhập hoặc chi phí sinh hoạt', () => {
    const c = cashflow(blankProfile(), [], today)
    expect(c.ready).toBe(false)
    expect(c.missing).toEqual(['Thu nhập hằng tháng', 'Chi phí sinh hoạt'])
    expect(c.debtRatio).toBeNull()
  })
  it('tính còn lại = thu nhập − chi phí − nợ', () => {
    const p = { ...blankProfile(), monthlyIncome: 40e6, livingCosts: 15e6, otherFixedCosts: 2e6, otherDebtPayments: 3e6 }
    const c = cashflow(p, [], today)
    expect(c.ready).toBe(true)
    expect(c.debt).toBe(3e6)
    expect(c.left).toBe(20e6)
    expect(c.debtRatio).toBeCloseTo(0.075)
  })
  it('thu nhập giảm và chi phí tăng áp đúng phần trăm', () => {
    const p = { ...blankProfile(), monthlyIncome: 40e6, livingCosts: 10e6 }
    const c = cashflow(p, [], today, { incomeCut: 20, livingUp: 10, rateUp: 0 })
    expect(c.income).toBe(32e6)
    expect(c.living).toBe(11e6)
  })
  it('lãi tăng làm tiền trả nợ không giảm, và tăng với khoản vay mẫu', () => {
    const loans = sampleLoans(today)
    const a = cashflow(sampleProfile(), loans, today)
    const b = cashflow(sampleProfile(), loans, today, { incomeCut: 0, livingUp: 0, rateUp: 3 })
    expect(a.loanDebt).toBeGreaterThan(0)
    expect(b.loanDebt).toBeGreaterThan(a.loanDebt)
  })
})

describe('quỹ dự phòng', () => {
  it('số tháng = quỹ / nghĩa vụ trả nợ', () => {
    const e = emergency({ ...blankProfile(), emergencyFund: 60e6, emergencyTargetMonths: 6 }, 20e6)
    expect(e.months).toBe(3)
    expect(e.target).toBe(120e6)
    expect(e.gap).toBe(60e6)
  })
  it('chưa đủ dữ liệu khi chưa nhập quỹ hoặc chưa có nợ', () => {
    expect(emergency(blankProfile(), 20e6).ready).toBe(false)
    expect(emergency({ ...blankProfile(), emergencyFund: 1e6 }, 0).months).toBeNull()
  })
})
