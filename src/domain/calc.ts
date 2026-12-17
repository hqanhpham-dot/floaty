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
  /** Lãi của kỳ lấy từ đâu: ưu đãi trong hợp đồng, mức người dùng ghi (rateLog), hay mức truyền vào (công thức hoặc giả định). */
  src: 'promo' | 'log' | 'given'
}

export interface ScheduleOptions {
  /** Lãi sau ưu đãi giả định, %/năm. Mặc định: theo công thức trong hợp đồng. */
  floatRate?: number
  /** Trả bớt ngay sau kỳ afterPeriod (0 = trước kỳ đầu tiên). */
  prepay?: { afterPeriod: number; amount: number }
  /**
   * Lãi người dùng đã ghi. Kỳ thả nổi bắt đầu (ngày đầu kỳ) từ ngày áp dụng trở đi dùng mức gần nhất;
   * kỳ chưa có mức nào thì dùng floatRate.
   */
  rateLog?: { effectiveOn: string; rate: number }[]
  /** Chỉ dùng rateLog cho kỳ bắt đầu trước ngày này (để phần sau là giả định). */
  logBefore?: string
  /** Cộng thêm vào lãi thả nổi (cả mức đã ghi), để thử lãi tăng. */
  floatDelta?: number
  /** Các lần trả thêm gốc ngay sau kỳ afterPeriod (≥ 1). Có phí trả trước hạn như prepay. */
  extras?: { afterPeriod: number; amount: number }[]
  /**
   * Sau khi trả thêm (extras): 'lower_payment' giữ kỳ hạn, giảm tiền mỗi kỳ (giống prepay);
   * 'shorter_term' giữ tiền gốc (gốc đều) hoặc tiền trả mỗi kỳ (trả đều), trả xong sớm hơn.
   */
  extraMode?: 'lower_payment' | 'shorter_term'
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
  const delta = opts.floatDelta ?? 0
  const logs = [...(opts.rateLog ?? [])].sort((a, b) => a.effectiveOn.localeCompare(b.effectiveOn))
  let pre0 = 0
  let nEff = n
  const extraAt = new Map<number, number>()
  for (const e of opts.extras ?? []) if (e.afterPeriod >= 1 && e.amount > 0) extraAt.set(e.afterPeriod, (extraAt.get(e.afterPeriod) ?? 0) + e.amount)
  const shorter = opts.extraMode === 'shorter_term'
  if (opts.prepay && opts.prepay.afterPeriod === 0 && bal > 0) {
    pre0 = Math.min(Math.round(opts.prepay.amount), bal)
    bal -= pre0
    pp = bal / n
  }
  for (let k = 1; k <= n && bal > 0; k++) {
    const date = addMonths(loan.disbursedOn, k)
    const days = daysBetween(prev, date)
    const base = rateFor(loan.promo, k, fr)
    const phase = base.phase
    let rate = base.rate
    let src: Row['src'] = phase === 'promo' ? 'promo' : 'given'
    if (phase === 'float') {
      const hit = logs.filter((x) => x.effectiveOn <= prev && (opts.logBefore == null || prev < opts.logBefore)).at(-1)
      if (hit) {
        rate = hit.rate
        src = 'log'
      }
      rate = round2(rate + delta)
    }
    const remaining = nEff - k + 1
    const last = k === nEff
    const opening = bal
    const interest = Math.round((bal * rate * days) / 36500)
    let principal: number
    if (loan.method === 'equal_principal') {
      principal = last ? bal : Math.min(bal, Math.round(pp))
    } else {
      if (recalc || rate !== lastRate) {
        annPay = annuityPayment(bal, rate / 1200, remaining)
        recalc = false
      }
      principal = last ? bal : Math.max(0, Math.min(bal, Math.round(annPay - interest)))
    }
    lastRate = rate
    bal -= principal
    let prepay = 0
    let fee = 0
    if (opts.prepay && opts.prepay.afterPeriod === k && bal > 0) {
      prepay = Math.min(Math.round(opts.prepay.amount), bal)
      fee = Math.round((prepay * feePct(loan, k + 1)) / 100)
      bal -= prepay
      if (nEff - k > 0) pp = bal / (nEff - k)
      recalc = true
    }
    const ex = Math.min(Math.round(extraAt.get(k) ?? 0), bal)
    if (ex > 0 && k < nEff) {
      fee += Math.round((ex * feePct(loan, k + 1)) / 100)
      prepay += ex
      bal -= ex
      if (bal > 0 && shorter) {
        const left = loan.method === 'equal_principal' ? Math.ceil(bal / Math.max(1, Math.round(pp))) : periodsToPay(bal, rate / 1200, annPay)
        nEff = Math.min(nEff, k + Math.max(1, left))
      } else if (bal > 0) {
        pp = bal / (nEff - k)
        recalc = true
      }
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
      src,
    })
    prev = date
  }
  return rows
}

/** Số kỳ cần để trả hết `bal` nếu mỗi kỳ trả `pay` với lãi tháng `r`. */
export function periodsToPay(bal: number, r: number, pay: number): number {
  if (pay <= 0) return Number.POSITIVE_INFINITY
  if (r === 0) return Math.ceil(bal / pay)
  const x = 1 - (bal * r) / pay
  if (x <= 0) return Number.POSITIVE_INFINITY
  return Math.ceil(-Math.log(x) / Math.log(1 + r))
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

/**
 * Kịch bản lãi sau ưu đãi. Có `rateLog` và `today` thì các kỳ đã qua dùng mức lãi đã ghi,
 * mức thử chỉ áp dụng từ hôm nay trở đi.
 */
export function scenario(loan: CalcLoan, rate: number, past?: { rateLog?: { effectiveOn: string; rate: number }[]; today?: string }): ScenarioResult {
  const s = summarize(schedule(loan, { floatRate: rate, rateLog: past?.rateLog, logBefore: past?.rateLog?.length ? past.today : undefined }))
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
  /** Phí bảo hiểm mỗi năm của khoản mới; null nếu chưa biết (không cộng, ghi rõ). */
  insurancePerYear?: number | null
}

export interface CompareInput {
  /**
   * Số kỳ coi như đã trả xong (0 = chưa trả kỳ nào). Mọi lựa chọn bắt đầu ngay sau kỳ này;
   * kỳ đầu tiên được so là kỳ atPeriod + 1.
   */
  atPeriod: number
  floatRate: number
  partialAmount: number
  newLoan: NewLoanTerms | null
}

export interface CompareOk {
  ok: true
  /** Dư nợ ước tính lúc bắt đầu so, giả định các kỳ trước đã trả đủ và đúng hạn. */
  balance: number
  startDate: string
  keep: { cost: number; interest: number; insurance: number; nextPayment: number; nextDate: string | null }
  partial: {
    cost: number
    fee: number
    closeFees: number
    amount: number
    interest: number
    insurance: number
    cashNeeded: number
    nextPayment: number
    nextDate: string | null
  } | null
  refinance: {
    cost: number
    prepayFee: number
    otherCloseFees: number
    newFees: number
    interest: number
    insurance: number
    cashNeeded: number
    nextPayment: number
    nextDate: string | null
  } | null
  /** Các khoản chưa cộng vào tổng vì thiếu dữ liệu. */
  notCounted: string[]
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
    ['principal', 'Loan amount'],
    ['disbursedOn', 'Disbursement date'],
    ['termMonths', 'Loan term'],
    ['method', 'Repayment method'],
    ['promo', 'Promo rate and period'],
    ['prepayFees', 'Prepayment fees'],
    ['otherCloseFees', 'Other payoff fees'],
  ]
  for (const [k, label] of need) if (loan.fields[k] !== 'confirmed') missing.push(label)
  if (!(input.floatRate >= 0 && input.floatRate <= 40)) missing.push('Mức lãi sau ưu đãi bạn muốn thử (0–40%/năm)')
  if (!(input.atPeriod >= 0 && input.atPeriod < loan.termMonths)) missing.push('Kỳ bắt đầu so: khoản vay chỉ còn kỳ cuối hoặc đã hết hạn, không còn gì để so')
  if (!(input.floatRate >= 0 && input.floatRate <= 40)) missing.push('The post-promo rate you want to test (0–40% a year)')
  if (!(input.atPeriod >= 0 && input.atPeriod < loan.termMonths)) missing.push('Start period: the loan has only its last payment left or has ended, so there is nothing to compare')
  if (input.newLoan) {
    const nl = input.newLoan
    if (!(nl.termMonths > 0) || !(nl.floatRate > 0) || nl.promo.some((t) => !(t.months > 0) || !(t.rate >= 0)))
      missing.push('New loan terms (rate, promo period, post-promo rate, term)')
    if (!(nl.fees >= 0)) missing.push('New loan fees')
    if (nl.floatRate > 40 || nl.promo.some((t) => t.rate > 40)) missing.push('New loan rate (0–40% a year)')
  }
  if (missing.length) return { ok: false, missing }

  const at = input.atPeriod
  const opts = { floatRate: input.floatRate, rateLog: loan.rateLog, logBefore: addMonths(loan.disbursedOn, at) }
  const keepRows = schedule(loan, opts)
  const balance = at === 0 ? loan.principal : (keepRows.find((r) => r.k === at)?.closing ?? 0)
  const keepAfter = after(keepRows, at)
  const ins = insuranceLeft(loan, at)
  const notCounted: string[] = []
  if (ins == null) notCounted.push('insurance on your current loan (insurance terms not checked yet)')
  const insKeep = ins ?? 0
  const keep = {
    cost: keepAfter.reduce((s, r) => s + r.payment, 0) + insKeep,
    interest: keepAfter.reduce((s, r) => s + r.interest, 0),
    insurance: insKeep,
    nextPayment: keepAfter[0]?.payment ?? 0,
    nextDate: keepAfter[0]?.date ?? null,
  }

  let partial: CompareOk['partial'] = null
  if (input.partialAmount > 0 && balance > 0) {
    const amount = Math.min(input.partialAmount, balance)
    const rows = schedule(loan, { ...opts, prepay: { afterPeriod: at, amount } })
    const fee = at === 0 ? Math.round((amount * feePct(loan, 1)) / 100) : (rows.find((r) => r.k === at)?.fee ?? 0)
    const rest = after(rows, at)
    const closes = amount >= balance
    const closeFees = closes ? loan.otherCloseFees : 0
    const insP = closes ? 0 : insKeep
    partial = {
      amount,
      fee,
      closeFees,
      interest: rest.reduce((s, r) => s + r.interest, 0),
      insurance: insP,
      cost: amount + fee + closeFees + rest.reduce((s, r) => s + r.payment, 0) + insP,
      cashNeeded: amount + fee + closeFees,
      nextPayment: rest[0]?.payment ?? 0,
      nextDate: rest[0]?.date ?? null,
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
    const newIns = nl.insurancePerYear == null ? 0 : nl.insurancePerYear * Math.ceil(nl.termMonths / 12)
    if (nl.insurancePerYear == null) notCounted.push('insurance on the new loan (not entered)')
    refinance = {
      prepayFee,
      otherCloseFees: loan.otherCloseFees,
      newFees: nl.fees,
      interest: rows.reduce((s, r) => s + r.interest, 0),
      insurance: newIns,
      cost: prepayFee + loan.otherCloseFees + nl.fees + rows.reduce((s, r) => s + r.payment, 0) + newIns,
      cashNeeded: balance + prepayFee + loan.otherCloseFees + nl.fees,
      nextPayment: rows[0]?.payment ?? 0,
      nextDate: rows[0]?.date ?? null,
    }
  }
  return { ok: true, balance, startDate: at === 0 ? loan.disbursedOn : addMonths(loan.disbursedOn, at), keep, partial, refinance, notCounted }
}

/**
 * Phí bảo hiểm còn phải đóng từ sau kỳ `at` tới hết hạn, theo năm (mỗi năm vay đóng một lần, năm đang chạy coi như đã đóng).
 * null khi điều kiện bảo hiểm chưa xác nhận. 0 khi không bắt buộc hoặc hợp đồng không ghi.
 */
export function insuranceLeft(loan: Loan, at: number): number | null {
  if (loan.fields.insurance === 'not_in_contract') return 0
  if (loan.fields.insurance !== 'confirmed') return null
  if (!loan.insurance.required) return 0
  const premium = loan.insurance.viaBank ? loan.insurance.annualPremium : loan.insurance.annualPremiumOutside
  const yearsLeft = Math.ceil(loan.termMonths / 12) - Math.ceil(Math.max(at, 1) / 12)
  return Math.max(0, yearsLeft) * premium
}

export function round2(x: number): number {
  return Math.round(x * 100) / 100
}
