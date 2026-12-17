/**
 * Kiểm tra sức khoẻ khoản vay. Không có điểm số chung: mỗi tiêu chí có trạng thái, lý do bằng số, căn cứ và việc nên làm.
 * Các mốc (30%, 50%, 10%, 25%, 3 tháng) là mốc tham khảo Floaty đặt để nhắc chú ý, không phải quy định pháp luật.
 */
import { feePct, periodsDue, promoMonths, schedule } from './calc'
import { fmtVN } from './dates'
import { canSchedule, checklistItems, FIELD_BY_KEY, isConfirmed, loanState } from './fields'
import { money, pct, plural } from './format'
import { peakDebt12, planningFloatRate } from './forecast'
import type { Loan, Profile } from './types'

export type Level = 'good' | 'watch' | 'high' | 'unknown'
export type CriterionKey = 'afford' | 'rate' | 'cash' | 'fees' | 'data'

export interface Criterion {
  key: CriterionKey
  title: string
  level: Level
  reason: string
  /** Vì sao tiêu chí này đáng để ý, một câu. */
  why: string
  basis: string
  actions: { label: string; href: string }[]
}

export const LEVEL_LABEL: Record<Level, string> = {
  good: 'OK',
  watch: 'Watch',
  high: 'Look closely',
  unknown: 'Not enough data',
}

const RANK: Record<Level, number> = { unknown: 0, good: 1, watch: 2, high: 3 }
export const worse = (a: Level, b: Level): Level => (RANK[a] >= RANK[b] ? a : b)

export const STRESS = 2

export interface Household {
  income: number | null
  living: number | null
  otherFixed: number
  otherDebt: number
  debtPeak: number
  partial: boolean
  /** Tổng nghĩa vụ trả nợ mỗi tháng (lúc cao nhất trong 12 tháng tới). */
  obligations: number
}

export function household(loans: Loan[], profile: Profile, today: string): Household {
  const { peak, partial } = peakDebt12(loans, today)
  const otherDebt = profile.otherDebtPayments ?? 0
  return {
    income: profile.monthlyIncome,
    living: profile.livingCosts,
    otherFixed: profile.otherFixedCosts ?? 0,
    otherDebt,
    debtPeak: peak,
    partial,
    obligations: peak + otherDebt,
  }
}

const CASHFLOW = '#/thu-chi'

export function affordability(h: Household): Criterion {
  const c: Criterion = {
    key: 'afford',
    why: 'Khi phần lớn thu nhập đi trả nợ, chỉ cần lãi tăng hay thu nhập giảm một chút là dễ trễ hạn.',
    title: 'Tiền trả so với thu nhập',
    why: 'When most of your income goes to loan payments, a small rate rise or income drop can make you pay late.',
    title: 'Payments vs income',
    level: 'unknown',
    reason: '',
    basis:
      'Ratio = highest loan payment in the next 12 months / income. The 30% mark is the level often cited in the Vietnamese press (Báo Đầu Tư, 29 Nov 2026). The 50% mark is Floaty\'s own: more than half of income going to debt.',
    actions: [],
  }
  if (!h.income) {
    c.reason = 'You haven\'t entered your income, so Floaty can\'t tell what share goes to loan payments.'
    c.actions = [{ label: 'Enter income', href: CASHFLOW }]
    return c
  }
  if (h.obligations === 0) {
    c.reason = h.partial ? 'Floaty can\'t estimate payments yet because your loans have no post-promo rate.' : 'No active loans to calculate.'
    return c
  }
  const ratio = h.obligations / h.income
  c.level = ratio <= 0.3 ? 'good' : ratio <= 0.5 ? 'watch' : 'high'
  c.reason = `In your highest-payment month over the next year, you pay about ${money(h.obligations)}, or ${Math.round(ratio * 100)}% of income.`
  if (h.partial) c.reason += ' Post-promo payments for loans without a known rate are not included.'
  c.actions =
    c.level === 'good'
      ? [{ label: 'Xem thu chi', href: CASHFLOW }]
      : [{ label: 'Try lower income, higher rates', href: CASHFLOW }]
  return c
}

/** Số tháng quỹ dự phòng đỡ được khi mất thu nhập: chỉ nghĩa vụ nợ, và nợ cùng chi tiêu thiết yếu. */
export function emergencyMonths(fund: number, h: Household): { debtOnly: number; withEssentials: number } {
  const essentials = (h.living ?? 0) + h.otherFixed
  return { debtOnly: h.obligations > 0 ? fund / h.obligations : Infinity, withEssentials: fund / (h.obligations + essentials || 1) }
}

export function cashSafety(h: Household, profile: Profile): Criterion {
  const c: Criterion = {
    key: 'cash',
    why: 'Tiền còn lại và quỹ dự phòng là thứ đỡ bạn khi mất việc, ốm đau hay lãi tăng đột ngột.',
    title: 'Tiền còn lại mỗi tháng',
    level: 'unknown',
    reason: '',
    basis:
      'Còn lại = thu nhập − chi phí sinh hoạt − chi phí cố định khác − tiền trả nợ lúc cao nhất. Dưới 10% thu nhập là mốc Floaty đặt để nhắc chú ý. Quỹ dự phòng tính hai cách: số tháng chỉ trả nợ (quỹ / tiền trả nợ), và số tháng trả nợ cùng chi tiêu thiết yếu (quỹ / (tiền trả nợ + sinh hoạt + chi phí cố định khác)). Cách thứ hai dưới 3 tháng là mốc tham khảo Floaty đặt.',
    actions: [{ label: 'Mở thu chi', href: CASHFLOW }],
    why: 'Money left over and an emergency fund are what carry you through job loss, illness or a sudden rate rise.',
    title: 'Money left each month',
    level: 'unknown',
    reason: '',
    basis:
      'Left over = income − living costs − other fixed costs − peak loan payments. Under 10% of income is Floaty\'s own warning mark. The emergency fund is measured two ways: months of loan payments only (fund / payments), and months of payments plus essentials (fund / (payments + living costs + other fixed costs)). Under 3 months on the second measure is Floaty\'s own reference mark.',
    actions: [{ label: 'Open budget', href: CASHFLOW }],
  }
  if (!h.income || h.living == null) {
    c.reason = 'Enter your monthly income and spending to see what is left after loan payments.'
    return c
  }
  const left = h.income - h.living - h.otherFixed - h.obligations
  c.level = left < 0 ? 'high' : left < h.income * 0.1 ? 'watch' : 'good'
  c.reason = left < 0 ? `After payments and spending, you are short about ${money(-left)} a month.` : `After payments and spending, about ${money(left)} is left each month.`
  if (profile.emergencyFund != null && h.obligations > 0) {
    const { debtOnly, withEssentials } = emergencyMonths(profile.emergencyFund, h)
    const f = (m: number) => m.toLocaleString('vi-VN', { maximumFractionDigits: 1 })
    c.reason += ` Nếu mất thu nhập, quỹ dự phòng đủ trả nợ khoảng ${f(debtOnly)} tháng, hoặc khoảng ${f(withEssentials)} tháng nếu tính cả chi tiêu thiết yếu.`
    const f = (m: number) => m.toLocaleString('en-US', { maximumFractionDigits: 1 })
    c.reason += ` If you lost your income, your emergency fund covers loan payments for about ${f(debtOnly)} months, or about ${f(withEssentials)} months including essentials.`
    if (withEssentials < 3) c.level = worse(c.level, 'watch')
  } else if (profile.emergencyFund == null) {
    c.reason += ' You haven\'t entered an emergency fund.'
  }
  return c
}

/** Rủi ro lãi suất của một khoản vay: tiền trả tăng bao nhiêu nếu lãi cao hơn 2 điểm ở lần đổi lãi tới. */
export function rateRisk(loan: Loan, today: string): Criterion {
  const base = `#/vay/${loan.id}`
  const c: Criterion = {
    key: 'rate',
    why: 'Sau ưu đãi lãi thả nổi theo thị trường. Biết trước tiền trả có thể tăng bao nhiêu giúp bạn chuẩn bị sớm.',
    title: 'Nếu lãi tăng',
    why: 'After the promo, your rate floats with the market. Knowing how much payments could rise helps you prepare early.',
    title: 'If rates rise',
    level: 'unknown',
    reason: '',
    basis: `Compares your next payment with the payment after the next rate change, if the rate is ${STRESS} points above today. In 2026 post-promo rates rose 2–3 points (Báo Đầu Tư, 29 Nov 2026). Under 10% is rated OK, 10–25% Watch, and 25% or more Look closely. These marks are Floaty\'s own.`,
    actions: [],
  }
  if (!canSchedule(loan)) {
    c.reason = 'The loan amount, term, repayment method or promo rate is missing.'
    c.actions = [{ label: 'Continue', href: `${base}/nhap/0` }]
    return c
  }
  const s = loanState(loan, today)
  const cr = planningFloatRate(loan, today)
  if (!cr) {
    c.reason = 'Floaty doesn\'t know the post-promo rate because the base rate or margin is missing.'
    c.actions = [
      { label: 'Add the post-promo rate', href: `${base}/nhap/2` },
      { label: 'See questions for your bank', href: `${base}/kiem` },
    ]
    return c
  }
  const rows = schedule(loan, { floatRate: cr.rate, rateLog: loan.rateLog })
  const stressed = schedule(loan, { floatRate: cr.rate, rateLog: loan.rateLog, floatDelta: STRESS })
  const due = s === 'unsigned' ? 0 : periodsDue(loan, today)
  const now = rows[due]
  if (!now) {
    c.reason = 'The loan has no payments left.'
    return c
  }
  const pm = promoMonths(loan)
  const idx = Math.max(due, pm)
  const later = stressed[idx]
  if (!later) {
    c.reason = 'The loan ends before any floating-rate period.'
    c.level = 'good'
    return c
  }
  const inc = (later.payment - now.payment) / now.payment
  c.level = inc < 0.1 ? 'good' : inc < 0.25 ? 'watch' : 'high'
  const when = idx === pm && due < pm ? `sau khi hết ưu đãi (${fmtVN(later.date)})` : `ở kỳ ${fmtVN(later.date)}`
  c.reason = `Nếu lãi lên ${pct(cr.rate + STRESS)}, tiền trả ${when} khoảng ${money(later.payment)}, ${inc >= 0 ? 'cao hơn' : 'thấp hơn'} kỳ tới ${money(Math.abs(later.payment - now.payment))} (${Math.round(Math.abs(inc) * 100)}%).`
  if (cr.source === 'formula' && loan.fields.floorRate === 'not_in_contract') c.reason += ' Hợp đồng không ghi lãi sàn.'
  c.actions = [{ label: 'Mô phỏng lãi suất', href: `${base}/kich-ban` }]
  if (s === 'floating') c.actions.push({ label: 'Ghi lãi mới', href: `${base}/lai-moi` })
  if (!isConfirmed(loan, 'margin')) c.actions.push({ label: 'Hỏi lại biên độ', href: `${base}/kiem` })
  const when = idx === pm && due < pm ? `in the first payment after the promo (${fmtVN(later.date)})` : `in the ${fmtVN(later.date)} payment`
  c.reason = `If the rate rises to ${pct(cr.rate + STRESS)}, you pay about ${money(later.payment)} ${when}, ${money(Math.abs(later.payment - now.payment))} (${Math.round(Math.abs(inc) * 100)}%) ${inc >= 0 ? 'more' : 'less'} than your next payment.`
  if (cr.source === 'formula' && loan.fields.floorRate === 'not_in_contract') c.reason += ' Your contract has no floor rate.'
  c.actions = [{ label: 'Try rate changes', href: `${base}/kich-ban` }]
  if (s === 'floating') c.actions.push({ label: 'Log new rate', href: `${base}/lai-moi` })
  if (!isConfirmed(loan, 'margin')) c.actions.push({ label: 'Confirm the margin', href: `${base}/kiem` })
  return c
}

export function feeRisk(loan: Loan, today: string): Criterion {
  const base = `#/vay/${loan.id}`
  const c: Criterion = {
    key: 'fees',
    why: 'Phí trả trước hạn quyết định trả bớt gốc hay chuyển ngân hàng có đáng không, và thường giảm dần theo năm.',
    title: 'Phí nếu trả sớm',
    level: 'unknown',
    reason: '',
    basis: 'Dựa trên phí trả trước hạn đang áp dụng và các khoản phí khác khi tất toán. Từ 2% trở lên là mốc Floaty đặt để nhắc: trả bớt hay chuyển ngân hàng lúc này tốn đáng kể.',
    actions: [{ label: 'Tối ưu khoản vay', href: `${base}/so-sanh` }],
    why: 'Prepayment fees largely decide whether prepaying or refinancing is worth it. They usually fall each year.',
    title: 'Fees for paying early',
    level: 'unknown',
    reason: '',
    basis: 'Based on the current prepayment fee and other payoff fees. 2% or more is Floaty\'s own mark to flag that prepaying or refinancing now costs a lot.',
    actions: [{ label: 'Compare: keep, prepay or refinance', href: `${base}/so-sanh` }],
  }
  if (!isConfirmed(loan, 'prepayFees')) {
    c.reason = 'Floaty doesn\'t know what paying early would cost in fees.'
    c.actions = [{ label: 'See questions for your bank', href: `${base}/kiem` }]
    return c
  }
  const k = Math.max(1, periodsDue(loan, today) + 1)
  const p = feePct(loan, k)
  const notes: string[] = [`Prepaying now costs ${pct(p)} of the amount prepaid.`]
  c.level = p >= 2 ? 'watch' : 'good'
  if (loan.fields.otherCloseFees !== 'confirmed') {
    notes.push('Other payoff fees are unknown.')
    c.level = worse(c.level, 'watch')
  }
  if (loan.insurance.required && isConfirmed(loan, 'insurance') && loan.insurance.annualPremium > 0)
    notes.push(`Required insurance about ${money(loan.insurance.annualPremium)} a year.`)
  c.reason = notes.join(' ')
  return c
}

export function dataQuality(loan: Loan): Criterion {
  const base = `#/vay/${loan.id}`
  const items = checklistItems(loan)
  const ai = Object.entries(loan.fields).filter(([, v]) => v === 'ai').length
  const gaps = items.filter((f) => loan.fields[f.key] === 'empty' || loan.fields[f.key] === 'not_in_contract')
  const notContract = items.filter((f) => loan.fields[f.key] === 'confirmed' && loan.sources[f.key] && loan.sources[f.key] !== 'contract')
  const fromContract = items.filter((f) => loan.fields[f.key] === 'confirmed' && loan.sources[f.key] === 'contract').length
  const c: Criterion = {
    key: 'data',
    why: 'Floaty chỉ tính đúng khi các con số đã được bạn xác nhận. Ô còn trống hoặc chưa xác nhận thì kết quả chỉ là tạm.',
    title: 'Số liệu đã đủ chưa',
    why: 'Floaty is only accurate once you have checked the numbers against your contract. With empty or unchecked fields, results are provisional.',
    title: 'Is your data complete?',
    level: 'good',
    reason: '',
    basis: `Counts the ${items.length} terms on the checklist: whether each is checked, whether it came from the contract, and any AI fields still unchecked.`,
    actions: [],
  }
  const notes: string[] = []
  if (!canSchedule(loan)) {
    c.level = 'high'
    notes.push('Basic details are missing, so other sections are incomplete.')
    c.actions.push({ label: 'Continue', href: `${base}/nhap/0` })
  }
  if (ai) {
    c.level = worse(c.level, 'watch')
    notes.push(`${plural(ai, 'AI-suggested field')} not checked yet.`)
    c.actions.push({ label: 'Check AI fields', href: `${base}/nhap/0` })
  }
  if (gaps.length) {
    c.level = worse(c.level, 'watch')
    notes.push(`${plural(gaps.length, 'term')} still unclear: ${gaps.map((g) => g.label.toLowerCase()).join(', ')}.`)
    c.actions.push({ label: 'See questions', href: `${base}/kiem` })
  }
  if (notContract.length) {
    c.level = worse(c.level, 'watch')
    notes.push(`${plural(notContract.length, 'field')} not matched to the contract (${notContract.map((f) => FIELD_BY_KEY[f.key].label.toLowerCase()).join(', ')}).`)
  }
  if (!notes.length) notes.push(`All ${items.length} terms entered; ${fromContract} taken from the contract.`)
  c.reason = notes.join(' ')
  return c
}

/** Năm tiêu chí cho một khoản vay; hai tiêu chí đầu là của cả hộ. */
export function loanHealth(loan: Loan, loans: Loan[], profile: Profile, today: string): Criterion[] {
  const h = household(loans, profile, today)
  return [affordability(h), rateRisk(loan, today), cashSafety(h, profile), feeRisk(loan, today), dataQuality(loan)]
}
