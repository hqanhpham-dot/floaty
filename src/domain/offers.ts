/**
 * So các gói vay trước khi ký. Không xếp hạng: chỉ tính và nói ra sự đánh đổi.
 * Lãi sau ưu đãi của mỗi gói = lãi cơ sở + biên độ (không thấp hơn lãi sàn nếu có), giữ cố định để so.
 */
import { floatingRate, schedule } from './calc'
import { money, pct } from './format'
import type { Offer, OfferKey } from './types'

export const OFFER_LABEL: Record<OfferKey, string> = {
  principal: 'Số tiền vay',
  termMonths: 'Thời hạn vay',
  method: 'Cách trả nợ',
  promo: 'Lãi và thời gian ưu đãi',
  baseRate: 'Lãi cơ sở',
  margin: 'Biên độ',
  afterRate: 'Lãi sau ưu đãi ngân hàng báo',
  floorRate: 'Lãi sàn',
  prepayFees: 'Phí trả nợ trước hạn',
  insurancePerYear: 'Phí bảo hiểm mỗi năm',
  upfrontFees: 'Chi phí một lần (thẩm định, công chứng…)',
}

/** Bắt buộc phải rõ để so. Lãi sau ưu đãi: cần lãi cơ sở + biên độ, hoặc một con số ngân hàng báo. */
export const OFFER_REQUIRED: OfferKey[] = ['principal', 'termMonths', 'method', 'promo']

const known = (o: Offer, k: OfferKey) => o.sources[k] !== 'unknown'
/** Gói có dùng công thức lãi cơ sở + biên độ không (nếu không thì dùng con số ngân hàng báo). */
export const hasFormula = (o: Offer) => known(o, 'baseRate') && known(o, 'margin')
const needsFloat = (o: Offer) => o.promo.reduce((s, t) => s + t.months, 0) < o.termMonths

export interface OfferResult {
  offer: Offer
  floatRate: number
  firstPayment: number
  firstFloatPayment: number | null
  promoInterest: number
  afterInterest: number
  totalInterest: number
  fees: number
  totalCost: number
  stress: { floatRate: number; firstFloatPayment: number | null; totalCost: number }
  notes: string[]
}

function afterRateOf(o: Offer): { baseRate: number; margin: number } {
  if (hasFormula(o)) return { baseRate: o.baseRate, margin: o.margin }
  if (known(o, 'afterRate') && o.afterRate != null) return { baseRate: o.afterRate, margin: 0 }
  return { baseRate: 0, margin: 0 }
}

function asLoan(o: Offer) {
  return {
    ...afterRateOf(o),
    principal: o.principal,
    disbursedOn: '2027-01-15',
    termMonths: o.termMonths,
    method: o.method,
    promo: o.promo,
    floorRate: o.sources.floorRate === 'unknown' ? null : o.floorRate,
    insurance: { required: false, annualPremium: 0, annualPremiumOutside: 0, extraMarginIfOutside: 0, viaBank: true },
    prepayFees: o.prepayFees,
  }
}

export function missingFor(o: Offer): string[] {
  const m = OFFER_REQUIRED.filter((k) => o.sources[k] === 'unknown').map((k) => OFFER_LABEL[k])
  if (needsFloat(o) && !hasFormula(o) && !(known(o, 'afterRate') && o.afterRate != null))
    m.push('Lãi sau ưu đãi (lãi cơ sở + biên độ, hoặc con số ngân hàng báo)')
  if (o.sources.principal !== 'unknown' && !(o.principal > 0)) m.push(OFFER_LABEL.principal)
  if (o.sources.termMonths !== 'unknown' && !(o.termMonths > 0)) m.push(OFFER_LABEL.termMonths)
  return [...new Set(m)]
}

export function offerResult(o: Offer, delta = 2): OfferResult {
  const l = asLoan(o)
  const fr = floatingRate(l)
  const rows = schedule(l, { floatRate: fr })
  const srows = schedule(l, { floatRate: fr + delta })
  const promoInterest = rows.filter((r) => r.phase === 'promo').reduce((s, r) => s + r.interest, 0)
  const totalInterest = rows.reduce((s, r) => s + r.interest, 0)
  const years = Math.ceil(o.termMonths / 12)
  const ins = o.sources.insurancePerYear === 'unknown' ? 0 : o.insurancePerYear * years
  const up = o.sources.upfrontFees === 'unknown' ? 0 : o.upfrontFees
  const fees = ins + up
  const notes: string[] = []
  if (o.sources.floorRate === 'unknown') notes.push('chưa rõ lãi sàn')
  if (o.sources.prepayFees === 'unknown') notes.push('chưa rõ phí trả trước')
  if (o.sources.insurancePerYear === 'unknown') notes.push('chưa tính bảo hiểm')
  if (o.sources.upfrontFees === 'unknown') notes.push('chưa tính chi phí một lần')
  const ff = rows.find((r) => r.phase === 'float')
  const sff = srows.find((r) => r.phase === 'float')
  return {
    offer: o,
    floatRate: fr,
    firstPayment: rows[0]?.payment ?? 0,
    firstFloatPayment: ff?.payment ?? null,
    promoInterest,
    afterInterest: totalInterest - promoInterest,
    totalInterest,
    fees,
    totalCost: totalInterest + fees,
    stress: { floatRate: fr + delta, firstFloatPayment: sff?.payment ?? null, totalCost: srows.reduce((s, r) => s + r.interest, 0) + fees },
    notes,
  }
}

export type OfferCompare =
  | { ok: false; missing: { bank: string; fields: string[] }[] }
  | { ok: true; results: OfferResult[]; warnings: string[]; tradeoffs: string[] }

const name = (o: Offer) => o.bank.trim() || 'Gói chưa đặt tên'

export function compareOffers(offers: Offer[], delta = 2): OfferCompare {
  if (offers.length < 2) return { ok: false, missing: [{ bank: 'Danh sách', fields: ['Cần ít nhất 2 gói vay'] }] }
  const missing = offers.map((o) => ({ bank: name(o), fields: missingFor(o) })).filter((m) => m.fields.length)
  if (missing.length) return { ok: false, missing }
  const results = offers.map((o) => offerResult(o, delta))
  const warnings: string[] = []
  if (new Set(offers.map((o) => o.principal)).size > 1 || new Set(offers.map((o) => o.termMonths)).size > 1)
    warnings.push('Số tiền vay hoặc thời hạn khác nhau, nên tổng tiền lãi và tổng chi phí không so trực tiếp được. Tiền trả mỗi tháng vẫn so được.')
  const pm = new Set(offers.map((o) => o.promo.reduce((s, t) => s + t.months, 0)))
  if (pm.size > 1) warnings.push('Thời gian ưu đãi khác nhau: gói ưu đãi ngắn sẽ sang lãi thả nổi sớm hơn.')

  const t: string[] = []
  const byFirst = [...results].sort((a, b) => a.firstPayment - b.firstPayment)
  const lo = byFirst[0]
  const hi = byFirst[byFirst.length - 1]
  if (hi.firstPayment - lo.firstPayment >= 100_000)
    t.push(`Tháng đầu: ${name(lo.offer)} trả ít hơn ${name(hi.offer)} khoảng ${money(hi.firstPayment - lo.firstPayment)}.`)
  const byFloat = [...results].sort((a, b) => a.floatRate - b.floatRate)
  if (byFloat[byFloat.length - 1].floatRate - byFloat[0].floatRate >= 0.1)
    t.push(
      `Sau ưu đãi: ${byFloat.map((r) => `${name(r.offer)} ${pct(r.floatRate)}${hasFormula(r.offer) ? '' : ' (ngân hàng báo)'}`).join(', ')}.${results.some((r) => hasFormula(r.offer)) ? ` Biên độ: ${results.map((r) => `${name(r.offer)} ${hasFormula(r.offer) ? pct(r.offer.margin) : 'chưa rõ'}`).join(', ')}.` : ''}`,
    )
  if (!warnings.length || warnings.every((w) => !w.startsWith('Số tiền'))) {
    const byCost = [...results].sort((a, b) => a.totalCost - b.totalCost)
    const gap = byCost[byCost.length - 1].totalCost - byCost[0].totalCost
    const byStress = [...results].sort((a, b) => a.stress.totalCost - b.stress.totalCost)
    const sgap = byStress[byStress.length - 1].stress.totalCost - byStress[0].stress.totalCost
    t.push(
      `Cả kỳ vay, nếu lãi cơ sở giữ nguyên: ${name(byCost[0].offer)} tốn ít hơn ${name(byCost[byCost.length - 1].offer)} khoảng ${money(gap)}. Nếu lãi cơ sở tăng ${delta} điểm: ${name(byStress[0].offer)} tốn ít hơn ${name(byStress[byStress.length - 1].offer)} khoảng ${money(sgap)}.`,
    )
  }
  const fees = results.map((r) => r.offer.prepayFees.map((f) => `năm ${f.fromYear}+ ${pct(f.pct)}`).join(', '))
  if (new Set(fees).size > 1) t.push(`Phí trả trước khác nhau: ${results.map((r, i) => `${name(r.offer)} (${fees[i]})`).join('; ')}. Điều này quan trọng nếu bạn định trả bớt hoặc chuyển ngân hàng sớm.`)
  return { ok: true, results, warnings, tradeoffs: t }
}
