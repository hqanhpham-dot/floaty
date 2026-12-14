/**
 * Kiểm tra sức khoẻ khoản vay. Không có điểm số chung: mỗi tiêu chí có trạng thái, lý do bằng số, căn cứ và việc nên làm.
 * Các mốc (30%, 50%, 10%, 25%, 3 tháng) là mốc tham khảo Floaty đặt để nhắc chú ý, không phải quy định pháp luật.
 */
import { feePct, periodsDue, promoMonths, schedule } from './calc'
import { fmtVN } from './dates'
import { canSchedule, checklistItems, FIELD_BY_KEY, isConfirmed, loanState } from './fields'
import { money, pct } from './format'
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
  good: 'Ổn',
  watch: 'Cần để ý',
  high: 'Nên xem kỹ',
  unknown: 'Chưa đủ số',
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
    why: 'Khi phần lớn thu nhập dành để trả nợ, chỉ cần lãi tăng hay thu nhập giảm một chút là bạn dễ trả trễ.',
    title: 'Tiền trả so với thu nhập',
    level: 'unknown',
    reason: '',
    basis:
      'Tỷ lệ = tiền trả nợ cao nhất trong 12 tháng tới / thu nhập. Mốc 30% là mức báo chí hay nhắc tới (Báo Đầu Tư 29/11/2026). Mốc 50% là mốc Floaty tự đặt: hơn nửa thu nhập dành để trả nợ.',
    actions: [],
  }
  if (!h.income) {
    c.reason = 'Bạn chưa nhập thu nhập, nên Floaty chưa biết tiền trả nợ chiếm bao nhiêu phần.'
    c.actions = [{ label: 'Nhập thu nhập', href: CASHFLOW }]
    return c
  }
  if (h.obligations === 0) {
    c.reason = h.partial ? 'Floaty chưa tính được tiền trả vì các khoản vay chưa có lãi sau ưu đãi.' : 'Chưa có khoản vay nào đang chạy để tính.'
    return c
  }
  const ratio = h.obligations / h.income
  c.level = ratio <= 0.3 ? 'good' : ratio <= 0.5 ? 'watch' : 'high'
  c.reason = `Tháng phải trả nhiều nhất trong năm tới, bạn trả khoảng ${money(h.obligations)}, tức ${Math.round(ratio * 100)}% thu nhập.`
  if (h.partial) c.reason += ' Chưa tính phần sau ưu đãi của khoản vay chưa biết lãi.'
  c.actions =
    c.level === 'good'
      ? [{ label: 'Xem thu chi', href: CASHFLOW }]
      : [{ label: 'Thử thu nhập giảm, lãi tăng', href: CASHFLOW }]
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
  }
  if (!h.income || h.living == null) {
    c.reason = 'Bạn nhập thu nhập và chi tiêu hằng tháng để biết trả nợ xong còn lại bao nhiêu.'
    return c
  }
  const left = h.income - h.living - h.otherFixed - h.obligations
  c.level = left < 0 ? 'high' : left < h.income * 0.1 ? 'watch' : 'good'
  c.reason = left < 0 ? `Trả nợ và chi tiêu xong, mỗi tháng hụt khoảng ${money(-left)}.` : `Trả nợ và chi tiêu xong, mỗi tháng còn khoảng ${money(left)}.`
  if (profile.emergencyFund != null && h.obligations > 0) {
    const { debtOnly, withEssentials } = emergencyMonths(profile.emergencyFund, h)
    const f = (m: number) => m.toLocaleString('vi-VN', { maximumFractionDigits: 1 })
    c.reason += ` Nếu mất thu nhập, quỹ dự phòng đủ trả nợ khoảng ${f(debtOnly)} tháng, hoặc khoảng ${f(withEssentials)} tháng nếu tính cả chi tiêu thiết yếu.`
    if (withEssentials < 3) c.level = worse(c.level, 'watch')
  } else if (profile.emergencyFund == null) {
    c.reason += ' Bạn chưa nhập quỹ dự phòng.'
  }
  return c
}

/** Rủi ro lãi suất của một khoản vay: tiền trả tăng bao nhiêu nếu lãi cao hơn 2 điểm ở lần đổi lãi tới. */
export function rateRisk(loan: Loan, today: string): Criterion {
  const base = `#/vay/${loan.id}`
  const c: Criterion = {
    key: 'rate',
    why: 'Sau ưu đãi, lãi thả nổi theo thị trường. Biết trước tiền trả có thể tăng bao nhiêu giúp bạn chuẩn bị sớm.',
    title: 'Nếu lãi tăng',
    level: 'unknown',
    reason: '',
    basis: `So tiền trả kỳ tới với tiền trả sau lần lãi đổi tới, nếu lãi cao hơn mức hiện tại ${STRESS} điểm. Năm 2026 lãi sau ưu đãi đã tăng 2–3 điểm (Báo Đầu Tư 29/11/2026). Dưới 10% là ổn, 10–25% là cần để ý, từ 25% là nên xem kỹ. Đây là mốc Floaty tự đặt.`,
    actions: [],
  }
  if (!canSchedule(loan)) {
    c.reason = 'Còn thiếu số tiền vay, thời hạn vay, cách trả nợ hoặc lãi ưu đãi.'
    c.actions = [{ label: 'Nhập tiếp', href: `${base}/nhap/0` }]
    return c
  }
  const s = loanState(loan, today)
  const cr = planningFloatRate(loan, today)
  if (!cr) {
    c.reason = 'Floaty chưa biết lãi sau ưu đãi vì còn thiếu lãi cơ sở hoặc biên độ.'
    c.actions = [
      { label: 'Bổ sung lãi sau ưu đãi', href: `${base}/nhap/2` },
      { label: 'Xem câu hỏi cho ngân hàng', href: `${base}/kiem` },
    ]
    return c
  }
  const rows = schedule(loan, { floatRate: cr.rate, rateLog: loan.rateLog })
  const stressed = schedule(loan, { floatRate: cr.rate, rateLog: loan.rateLog, floatDelta: STRESS })
  const due = s === 'unsigned' ? 0 : periodsDue(loan, today)
  const now = rows[due]
  if (!now) {
    c.reason = 'Khoản vay không còn kỳ trả nào.'
    return c
  }
  const pm = promoMonths(loan)
  const idx = Math.max(due, pm)
  const later = stressed[idx]
  if (!later) {
    c.reason = 'Khoản vay hết trước khi có kỳ thả nổi.'
    c.level = 'good'
    return c
  }
  const inc = (later.payment - now.payment) / now.payment
  c.level = inc < 0.1 ? 'good' : inc < 0.25 ? 'watch' : 'high'
  const when = idx === pm && due < pm ? `ở kỳ đầu sau ưu đãi (${fmtVN(later.date)})` : `ở kỳ ${fmtVN(later.date)}`
  c.reason = `Nếu lãi lên ${pct(cr.rate + STRESS)}, tiền trả ${when} khoảng ${money(later.payment)}, ${inc >= 0 ? 'cao hơn' : 'thấp hơn'} kỳ tới ${money(Math.abs(later.payment - now.payment))} (${Math.round(Math.abs(inc) * 100)}%).`
  if (cr.source === 'formula' && loan.fields.floorRate === 'not_in_contract') c.reason += ' Hợp đồng không ghi lãi sàn.'
  c.actions = [{ label: 'Thử lãi lên xuống', href: `${base}/kich-ban` }]
  if (s === 'floating') c.actions.push({ label: 'Ghi lãi mới', href: `${base}/lai-moi` })
  if (!isConfirmed(loan, 'margin')) c.actions.push({ label: 'Hỏi lại biên độ', href: `${base}/kiem` })
  return c
}

export function feeRisk(loan: Loan, today: string): Criterion {
  const base = `#/vay/${loan.id}`
  const c: Criterion = {
    key: 'fees',
    why: 'Phí trả trước hạn ảnh hưởng nhiều tới chuyện trả bớt gốc hay chuyển ngân hàng có đáng không. Phí này thường giảm dần theo năm.',
    title: 'Phí nếu trả sớm',
    level: 'unknown',
    reason: '',
    basis: 'Dựa trên phí trả trước hạn đang áp dụng và các khoản phí khác khi tất toán. Từ 2% trở lên là mốc Floaty tự đặt để nhắc rằng trả bớt hay chuyển ngân hàng lúc này tốn đáng kể.',
    actions: [{ label: 'So giữ, trả bớt, chuyển', href: `${base}/so-sanh` }],
  }
  if (!isConfirmed(loan, 'prepayFees')) {
    c.reason = 'Floaty chưa biết trả nợ sớm thì mất phí bao nhiêu.'
    c.actions = [{ label: 'Xem câu hỏi cho ngân hàng', href: `${base}/kiem` }]
    return c
  }
  const k = Math.max(1, periodsDue(loan, today) + 1)
  const p = feePct(loan, k)
  const notes: string[] = [`Trả trước lúc này mất ${pct(p)} số tiền trả trước.`]
  c.level = p >= 2 ? 'watch' : 'good'
  if (loan.fields.otherCloseFees !== 'confirmed') {
    notes.push('Chưa rõ phí khác khi tất toán.')
    c.level = worse(c.level, 'watch')
  }
  if (loan.insurance.required && isConfirmed(loan, 'insurance') && loan.insurance.annualPremium > 0)
    notes.push(`Bảo hiểm bắt buộc khoảng ${money(loan.insurance.annualPremium)}/năm.`)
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
    why: 'Floaty chỉ tính đúng khi bạn đã kiểm các con số với hợp đồng. Ô còn trống hoặc chưa kiểm thì kết quả chỉ là tạm.',
    title: 'Số liệu đã đủ chưa',
    level: 'good',
    reason: '',
    basis: `Đếm ${items.length} điều khoản trong danh sách kiểm: đã kiểm chưa, có lấy từ hợp đồng không, còn ô AI nào chưa kiểm.`,
    actions: [],
  }
  const notes: string[] = []
  if (!canSchedule(loan)) {
    c.level = 'high'
    notes.push('Còn thiếu thông tin cơ bản, nên các mục khác chưa đầy đủ.')
    c.actions.push({ label: 'Nhập tiếp', href: `${base}/nhap/0` })
  }
  if (ai) {
    c.level = worse(c.level, 'watch')
    notes.push(`${ai} ô AI đề xuất bạn chưa kiểm.`)
    c.actions.push({ label: 'Kiểm ô AI', href: `${base}/nhap/0` })
  }
  if (gaps.length) {
    c.level = worse(c.level, 'watch')
    notes.push(`Còn ${gaps.length} điều khoản chưa rõ: ${gaps.map((g) => g.label.toLowerCase()).join(', ')}.`)
    c.actions.push({ label: 'Xem câu hỏi', href: `${base}/kiem` })
  }
  if (notContract.length) {
    c.level = worse(c.level, 'watch')
    notes.push(`${notContract.length} ô chưa đối chiếu với hợp đồng (${notContract.map((f) => FIELD_BY_KEY[f.key].label.toLowerCase()).join(', ')}).`)
  }
  if (!notes.length) notes.push(`Đủ ${items.length} điều khoản, ${fromContract} ô lấy từ hợp đồng.`)
  c.reason = notes.join(' ')
  return c
}

/** Năm tiêu chí cho một khoản vay; hai tiêu chí đầu là của cả hộ. */
export function loanHealth(loan: Loan, loans: Loan[], profile: Profile, today: string): Criterion[] {
  const h = household(loans, profile, today)
  return [affordability(h), rateRisk(loan, today), cashSafety(h, profile), feeRisk(loan, today), dataQuality(loan)]
}
