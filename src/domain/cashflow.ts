/**
 * Thu chi hằng tháng và quỹ dự phòng. Chỉ dùng số người dùng nhập và tiền trả nợ tính từ khoản vay đã xác nhận.
 * Tiền trả nợ lấy tháng cao nhất trong 12 tháng tới, để không đánh giá thấp lúc hết ưu đãi.
 */
import { forecast } from './forecast'
import type { Loan, Profile } from './types'

export interface Stress {
  /** Thu nhập giảm, phần trăm (10 = giảm 10%). */
  incomeCut: number
  /** Chi phí sinh hoạt tăng, phần trăm. */
  livingUp: number
  /** Lãi cơ sở tăng, điểm %. */
  rateUp: number
}

export const NO_STRESS: Stress = { incomeCut: 0, livingUp: 0, rateUp: 0 }

export interface CashFlow {
  ready: boolean
  missing: string[]
  income: number
  living: number
  fixed: number
  loanDebt: number
  otherDebt: number
  debt: number
  costs: number
  left: number
  /** Tiền trả nợ / thu nhập, 0–1. null khi chưa có thu nhập. */
  debtRatio: number | null
  /** Có khoản vay chưa biết lãi sau ưu đãi, nên tiền trả nợ có thể thiếu. */
  partial: boolean
}

export function loanDebtPeak(loans: Loan[], today: string, rateUp: number): { peak: number; partial: boolean } {
  const f = forecast(loans, today, 12, rateUp)
  return { peak: f.reduce((m, x) => Math.max(m, rateUp ? x.stress : x.base), 0), partial: f.some((x) => x.partial) }
}

export function cashflow(profile: Profile, loans: Loan[], today: string, s: Stress = NO_STRESS): CashFlow {
  const missing: string[] = []
  if (!profile.monthlyIncome) missing.push('Thu nhập hằng tháng')
  if (profile.livingCosts == null) missing.push('Chi phí sinh hoạt')
  const income = (profile.monthlyIncome ?? 0) * (1 - s.incomeCut / 100)
  const living = (profile.livingCosts ?? 0) * (1 + s.livingUp / 100)
  const fixed = profile.otherFixedCosts ?? 0
  const { peak, partial } = loanDebtPeak(loans, today, s.rateUp)
  const otherDebt = profile.otherDebtPayments ?? 0
  const debt = peak + otherDebt
  const costs = living + fixed
  return {
    ready: missing.length === 0,
    missing,
    income,
    living,
    fixed,
    loanDebt: peak,
    otherDebt,
    debt,
    costs,
    left: income - costs - debt,
    debtRatio: income > 0 ? debt / income : null,
    partial,
  }
}

export interface Emergency {
  ready: boolean
  fund: number
  monthly: number
  /** Số tháng quỹ đủ trả nợ, null khi chưa có nghĩa vụ trả nợ. */
  months: number | null
  target: number
  gap: number
}

/** Quỹ dự phòng chỉ tính cho nghĩa vụ trả nợ, không gồm chi phí sinh hoạt. */
export function emergency(profile: Profile, debtMonthly: number): Emergency {
  const fund = profile.emergencyFund ?? 0
  const target = debtMonthly * profile.emergencyTargetMonths
  return {
    ready: profile.emergencyFund != null && debtMonthly > 0,
    fund,
    monthly: debtMonthly,
    months: debtMonthly > 0 ? fund / debtMonthly : null,
    target,
    gap: Math.max(0, target - fund),
  }
}
