/**
 * Bộ tính khoản vay. Công thức cố định, không qua AI.
 *
 * - Lãi mỗi kỳ = dư nợ đầu kỳ × lãi năm / 365 × số ngày thực tế của kỳ.
 * - Gốc đều: gốc mỗi kỳ = dư nợ / số kỳ còn lại (tính lại sau mỗi lần trả bớt).
 * - Trả đều: tiền trả mỗi kỳ tính bằng công thức niên kim với lãi tháng = lãi năm / 12,
 *   tính lại mỗi khi lãi đổi hoặc sau khi trả bớt; gốc = tiền trả − lãi thực tế; kỳ cuối trả hết dư nợ.
 * - Sau ưu đãi: lãi = lãi cơ sở + biên độ (+ biên độ cộng thêm nếu không mua bảo hiểm qua ngân hàng),
 *   không thấp hơn lãi sàn nếu hợp đồng có.
 * - Tiền làm tròn tới đồng.
 */
import { addMonths, daysBetween } from './dates'
import type { Loan, PromoTier } from './types'

export interface Row {
  k: number
  date: string
  days: number
  opening: number
  rate: number
  interest: number
  principal: number
  payment: number
  prepay: number
  fee: number
  closing: number
  phase: 'promo' | 'float'
}

export interface ScheduleOptions {
  /** Lãi sau ưu đãi giả định, %/năm. Mặc định: theo công thức trong hợp đồng. */
  floatRate?: number
  /** Trả bớt ngay sau kỳ afterPeriod. */
  prepay?: { afterPeriod: number; amount: number }
}

type CalcLoan = Pick<
  Loan,
  | 'principal'
  | 'disbursedOn'
  | 'termMonths'
  | 'method'
  | 'promo'
  | 'baseRate'
  | 'margin'
  | 'floorRate'
  | 'insurance'
  | 'prepayFees'
>

export function promoMonths(loan: Pick<Loan, 'promo'>): number {
  return loan.promo.reduce((s, t) => s + t.months, 0)
}

export function insuranceExtra(loan: Pick<Loan, 'insurance'>): number {
  return loan.insurance.viaBank ? 0 : loan.insurance.extraMarginIfOutside
}

/** Lãi sau ưu đãi theo công thức hợp đồng. baseRate có thể thay bằng giá trị mới. */
export function floatingRate(loan: CalcLoan, baseRate = loan.baseRate): number {
  const r = round2(baseRate + loan.margin + insuranceExtra(loan))
  return loan.floorRate != null ? Math.max(r, loan.floorRate) : r
}

export function rateFor(promo: PromoTier[], k: number, floatRate: number): { rate: number; phase: Row['phase'] } {
  let acc = 0
  for (const t of promo) {
    acc += t.months
    if (k <= acc) return { rate: t.rate, phase: 'promo' }
  }
  return { rate: floatRate, phase: 'float' }
}

/** % phí trả trước áp dụng cho kỳ k (năm = ceil(k/12)). Không có bậc nào thì 0. */
export function feePct(loan: Pick<Loan, 'prepayFees'>, k: number): number {
  const year = Math.ceil(k / 12)
  const tiers = [...loan.prepayFees].sort((a, b) => a.fromYear - b.fromYear)
  let pct = 0
  for (const t of tiers) if (t.fromYear <= year) pct = t.pct
  return pct
}

export function annuityPayment(balance: number, monthlyRate: number, periods: number): number {
  if (periods <= 0) return balance
  if (monthlyRate === 0) return balance / periods
  return (balance * monthlyRate) / (1 - Math.pow(1 + monthlyRate, -periods))
}

export function schedule(loan: CalcLoan, opts: ScheduleOptions = {}): Row[] {
  const fr = opts.floatRate ?? floatingRate(loan)
  const n = loan.termMonths
  const rows: Row[] = []
  let bal = loan.principal
  let prev = loan.disbursedOn
  let pp = loan.principal / n
  let annPay = 0
  let lastRate = Number.NaN
  let recalc = true
  for (let k = 1; k <= n && bal > 0; k++) {
    const date = addMonths(loan.disbursedOn, k)
    const days = daysBetween(prev, date)
    const { rate, phase } = rateFor(loan.promo, k, fr)
    const remaining = n - k + 1
    const opening = bal
    const interest = Math.round((bal * rate * days) / 36500)
    let principal: number
    if (loan.method === 'equal_principal') {
      principal = k === n ? bal : Math.min(bal, Math.round(pp))
    } else {
      if (recalc || rate !== lastRate) {
        annPay = annuityPayment(bal, rate / 1200, remaining)
        recalc = false
      }
      principal = k === n ? bal : Math.max(0, Math.min(bal, Math.round(annPay - interest)))
    }
    lastRate = rate
    bal -= principal
    let prepay = 0
    let fee = 0
    if (opts.prepay && opts.prepay.afterPeriod === k && bal > 0) {
      prepay = Math.min(Math.round(opts.prepay.amount), bal)
      fee = Math.round((prepay * feePct(loan, k + 1)) / 100)
      bal -= prepay
      if (n - k > 0) pp = bal / (n - k)
      recalc = true
    }
    rows.push({
      k,
      date,
      days,
      opening,
      rate,
      interest,
      principal,
      payment: principal + interest,
      prepay,
      fee,
      closing: bal,
      phase,
    })
    prev = date
  }
  return rows
}

export interface Summary {
  firstPayment: number
  firstFloat: Row | null
  maxPayment: number
  totalInterest: number
  totalFees: number
}

export function summarize(rows: Row[]): Summary {
  return {
    firstPayment: rows[0]?.payment ?? 0,
    firstFloat: rows.find((r) => r.phase === 'float') ?? null,
    maxPayment: rows.reduce((m, r) => Math.max(m, r.payment), 0),
    totalInterest: rows.reduce((s, r) => s + r.interest, 0),
    totalFees: rows.reduce((s, r) => s + r.fee, 0),
  }
}

/** Số kỳ đã tới hạn tính đến ngày `on` (kỳ k tới hạn vào ngày giải ngân + k tháng). */
export function periodsDue(loan: Pick<Loan, 'disbursedOn' | 'termMonths'>, on: string): number {
  let c = 0
  while (c < loan.termMonths && addMonths(loan.disbursedOn, c + 1) <= on) c++
  return c
}

export interface ScenarioResult {
  rate: number
  firstFloat: Row | null
  maxPayment: number
  totalInterest: number
  insuranceTotal: number
}

export function scenario(loan: CalcLoan, rate: number): ScenarioResult {
  const s = summarize(schedule(loan, { floatRate: rate }))
  return {
    rate,
    firstFloat: s.firstFloat,
    maxPayment: s.maxPayment,
    totalInterest: s.totalInterest,
    insuranceTotal: loan.insurance.required
      ? (loan.insurance.viaBank ? loan.insurance.annualPremium : loan.insurance.annualPremiumOutside) *
        Math.ceil(loan.termMonths / 12)
      : 0,
  }
}

export interface RateCheck {
  expected: number
  diff: number
  match: boolean
}

/** So lãi ngân hàng báo với công thức đã xác nhận. Lệch quá 0,05 điểm là không khớp. */
export function checkRate(loan: CalcLoan, entered: number, baseNow?: number): RateCheck {
  const expected = floatingRate(loan, baseNow ?? loan.baseRate)
  const diff = round2(entered - expected)
  return { expected, diff, match: Math.abs(diff) <= 0.05 + 1e-9 }
}

export interface NewLoanTerms {
  promo: PromoTier[]
  floatRate: number
  /** Phí của khoản vay mới: thẩm định, đăng ký thế chấp, công chứng..., đồng. */
  fees: number
  termMonths: number
}

export interface CompareInput {
  /** Số kỳ đã trả xong; mọi lựa chọn bắt đầu ngay sau kỳ này. */
  atPeriod: number
  floatRate: number
  partialAmount: number
  newLoan: NewLoanTerms | null
}

export interface CompareOk {
  ok: true
  balance: number
  keep: { cost: number; nextPayment: number }
  partial: { cost: number; fee: number; amount: number; nextPayment: number } | null
  refinance: {
    cost: number
    prepayFee: number
    otherCloseFees: number
    newFees: number
    cashNeeded: number
    nextPayment: number
  } | null
}

export type CompareResult = CompareOk | { ok: false; missing: string[] }

function after(rows: Row[], at: number): Row[] {
  return rows.filter((r) => r.k > at)
}

export function compare(
  loan: Loan,
  input: CompareInput,
): CompareResult {
  const missing: string[] = []
  const need: [keyof Loan['fields'], string][] = [
    ['principal', 'Số tiền vay'],
    ['disbursedOn', 'Ngày giải ngân'],
    ['termMonths', 'Kỳ hạn'],
    ['method', 'Cách trả nợ'],
    ['promo', 'Lãi và thời gian ưu đãi'],
    ['prepayFees', 'Phí trả nợ trước hạn'],
    ['otherCloseFees', 'Phí khác khi tất toán'],
  ]
  for (const [k, label] of need) if (loan.fields[k] !== 'confirmed') missing.push(label)
  if (input.newLoan) {
    const nl = input.newLoan
    if (!(nl.termMonths > 0) || !(nl.floatRate > 0) || nl.promo.some((t) => !(t.months > 0) || !(t.rate >= 0)))
      missing.push('Điều kiện khoản vay mới (lãi, thời gian ưu đãi, lãi sau ưu đãi, kỳ hạn)')
    if (!(nl.fees >= 0)) missing.push('Phí của khoản vay mới')
  }
  if (missing.length) return { ok: false, missing }

  const at = input.atPeriod
  const keepRows = schedule(loan, { floatRate: input.floatRate })
  const balance = at === 0 ? loan.principal : (keepRows.find((r) => r.k === at)?.closing ?? 0)
  const keepAfter = after(keepRows, at)
  const keep = {
    cost: keepAfter.reduce((s, r) => s + r.payment, 0),
    nextPayment: keepAfter[0]?.payment ?? 0,
  }

  let partial: CompareOk['partial'] = null
  if (input.partialAmount > 0 && at >= 1) {
    const amount = Math.min(input.partialAmount, balance)
    const rows = schedule(loan, { floatRate: input.floatRate, prepay: { afterPeriod: at, amount } })
    const fee = rows.find((r) => r.k === at)?.fee ?? 0
    const rest = after(rows, at)
    partial = {
      amount,
      fee,
      cost: amount + fee + rest.reduce((s, r) => s + r.payment, 0),
      nextPayment: rest[0]?.payment ?? 0,
    }
  }

  let refinance: CompareOk['refinance'] = null
  if (input.newLoan && balance > 0) {
    const nl = input.newLoan
    const startDate = at === 0 ? loan.disbursedOn : addMonths(loan.disbursedOn, at)
    const prepayFee = Math.round((balance * feePct(loan, at + 1)) / 100)
    const rows = schedule(
      {
        ...loan,
        principal: balance,
        disbursedOn: startDate,
        termMonths: nl.termMonths,
        promo: nl.promo,
        floorRate: null,
      },
      { floatRate: nl.floatRate },
    )
    refinance = {
      prepayFee,
      otherCloseFees: loan.otherCloseFees,
      newFees: nl.fees,
      cost: prepayFee + loan.otherCloseFees + nl.fees + rows.reduce((s, r) => s + r.payment, 0),
      cashNeeded: balance + prepayFee + loan.otherCloseFees + nl.fees,
      nextPayment: rows[0]?.payment ?? 0,
    }
  }
  return { ok: true, balance, keep, partial, refinance }
}

export function round2(x: number): number {
  return Math.round(x * 100) / 100
}
