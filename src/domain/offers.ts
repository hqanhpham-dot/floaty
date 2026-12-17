/**
 * So các gói vay trước khi ký. Không xếp hạng: chỉ tính và nói ra sự đánh đổi.
 * Lãi sau ưu đãi của mỗi gói = lãi cơ sở + biên độ (không thấp hơn lãi sàn nếu có), giữ cố định để so.
 */
import { floatingRate, schedule } from './calc'
import { money, pct } from './format'
import { addMonths } from './dates'
import { blankLoan } from './store'
import type { FieldKey, Loan, LoanKind, Offer, OfferKey, Source } from './types'

export const OFFER_LABEL: Record<OfferKey, string> = {
  principal: 'Loan amount',
  termMonths: 'Loan term',
  method: 'Repayment method',
  promo: 'Promo rate and period',
  baseRate: 'Base rate',
  margin: 'Margin',
  afterRate: 'Post-promo rate quoted by the bank',
  floorRate: 'Floor rate',
  prepayFees: 'Prepayment fees',
  insurancePerYear: 'Insurance per year',
  upfrontFees: 'One-off costs (appraisal, notary…)',
}

/** Bắt buộc phải rõ để so. Lãi sau ưu đãi: cần lãi cơ sở + biên độ, hoặc một con số ngân hàng báo. */
export const OFFER_REQUIRED: OfferKey[] = ['principal', 'termMonths', 'method', 'promo']

const known = (o: Offer, k: OfferKey) => o.sources[k] !== 'unknown'
/** Gói có dùng công thức lãi cơ sở + biên độ không (nếu không thì dùng con số ngân hàng báo). */
export const hasFormula = (o: Offer) => known(o, 'baseRate') && known(o, 'margin')
export const needsFloat = (o: Offer) => o.promo.reduce((s, t) => s + t.months, 0) < o.termMonths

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
    m.push('Post-promo rate (base rate + margin, or the figure the bank quoted)')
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
  if (o.sources.floorRate === 'unknown') notes.push('floor rate unknown')
  if (o.sources.prepayFees === 'unknown') notes.push('prepayment fees unknown')
  if (o.sources.insurancePerYear === 'unknown') notes.push('insurance not included')
  if (o.sources.upfrontFees === 'unknown') notes.push('one-off costs not included')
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

const name = (o: Offer) => o.bank.trim() || 'Unnamed offer'

export function compareOffers(offers: Offer[], delta = 2): OfferCompare {
  if (offers.length < 2) return { ok: false, missing: [{ bank: 'List', fields: ['At least 2 offers are needed'] }] }
  const missing = offers.map((o) => ({ bank: name(o), fields: missingFor(o) })).filter((m) => m.fields.length)
  if (missing.length) return { ok: false, missing }
  const results = offers.map((o) => offerResult(o, delta))
  const warnings: string[] = []
  if (new Set(offers.map((o) => o.principal)).size > 1 || new Set(offers.map((o) => o.termMonths)).size > 1)
    warnings.push('The offers have different loan amounts or terms, so total interest and total cost can\'t be compared directly. Monthly payments still can.')
  const pm = new Set(offers.map((o) => o.promo.reduce((s, t) => s + t.months, 0)))
  if (pm.size > 1) warnings.push('Promo periods differ: the offer with the shorter promo switches to a floating rate sooner.')

  const t: string[] = []
  const byFirst = [...results].sort((a, b) => a.firstPayment - b.firstPayment)
  const lo = byFirst[0]
  const hi = byFirst[byFirst.length - 1]
  if (hi.firstPayment - lo.firstPayment >= 100_000)
    t.push(`First month: ${name(lo.offer)} costs about ${money(hi.firstPayment - lo.firstPayment)} less than ${name(hi.offer)}.`)
  const byFloat = results.filter((r) => needsFloat(r.offer)).sort((a, b) => a.floatRate - b.floatRate)
  for (const r of results) if (!needsFloat(r.offer)) t.push(`${name(r.offer)} has no floating period: its promo rates cover the whole term.`)
  if (byFloat.length >= 2 && byFloat[byFloat.length - 1].floatRate - byFloat[0].floatRate >= 0.1)
    t.push(
      `After the promo: ${byFloat.map((r) => `${name(r.offer)} ${pct(r.floatRate)}${hasFormula(r.offer) ? '' : ' (bank quote)'}`).join(', ')}.${results.some((r) => hasFormula(r.offer)) ? ` Margin: ${results.map((r) => `${name(r.offer)} ${hasFormula(r.offer) ? pct(r.offer.margin) : 'unknown'}`).join(', ')}.` : ''}`,
    )
  if (!warnings.length || warnings.every((w) => !w.startsWith('The offers have different'))) {
    const byCost = [...results].sort((a, b) => a.totalCost - b.totalCost)
    const gap = byCost[byCost.length - 1].totalCost - byCost[0].totalCost
    const byStress = [...results].sort((a, b) => a.stress.totalCost - b.stress.totalCost)
    const sgap = byStress[byStress.length - 1].stress.totalCost - byStress[0].stress.totalCost
    t.push(
      `Over the full term, if the base rate stays the same: ${name(byCost[0].offer)} is estimated to cost about ${money(gap)} less than ${name(byCost[byCost.length - 1].offer)}. If the base rate rises ${delta} points: ${name(byStress[0].offer)} costs about ${money(sgap)} less than ${name(byStress[byStress.length - 1].offer)}.`,
    )
  }
  const fees = results.map((r) => r.offer.prepayFees.map((f) => `year ${f.fromYear}+ ${pct(f.pct)}`).join(', '))
  if (new Set(fees).size > 1) t.push(`Prepayment fees differ: ${results.map((r, i) => `${name(r.offer)} (${fees[i]})`).join('; ')}. Worth noting if you might prepay or refinance early.`)
  return { ok: true, results, warnings, tradeoffs: t }
}


/**
 * Chuyển một gói vay đang cân nhắc thành khoản vay (khi đã chọn gói đó).
 * Giữ nguồn từng ô; ô "chưa biết" để trống. Lãi sau ưu đãi ngân hàng báo bằng một con số
 * (khi chưa có lãi cơ sở và biên độ) được ghi vào lịch sử lãi, áp dụng từ ngày hết ưu đãi, đánh dấu là mức gói vay chào.
 * Ngày giải ngân chưa biết nên để chưa xác nhận.
 */
export function offerToLoan(o: Offer, kind: LoanKind, today: string, nowISO = new Date().toISOString()): Loan {
  const l = blankLoan(kind, today)
  const map: [OfferKey, FieldKey][] = [
    ['principal', 'principal'],
    ['termMonths', 'termMonths'],
    ['method', 'method'],
    ['promo', 'promo'],
    ['baseRate', 'baseRate'],
    ['margin', 'margin'],
    ['floorRate', 'floorRate'],
    ['prepayFees', 'prepayFees'],
    ['insurancePerYear', 'insurance'],
  ]
  const fields = { ...l.fields }
  const sources: Partial<Record<FieldKey, Source>> = {}
  for (const [ok, fk] of map) {
    const s = o.sources[ok]
    if (!s || s === 'unknown') continue
    fields[fk] = 'confirmed'
    sources[fk] = s
  }
  const insKnown = o.sources.insurancePerYear && o.sources.insurancePerYear !== 'unknown'
  const promoMonthsTotal = o.promo.reduce((t, p) => t + p.months, 0)
  const afterKnown = o.afterRate != null && o.sources.afterRate && o.sources.afterRate !== 'unknown'
  const formulaKnown = fields.baseRate === 'confirmed' && fields.margin === 'confirmed'
  return {
    ...l,
    name: o.bank.trim() ? `${kind === 'home' ? 'Home' : 'Car'} loan · ${o.bank.trim()}` : l.name,
    principal: o.principal,
    termMonths: o.termMonths,
    method: o.method,
    promo: o.promo,
    baseRate: o.baseRate,
    margin: o.margin,
    floorRate: o.floorRate,
    prepayFees: o.prepayFees,
    insurance: insKnown
      ? { required: o.insurancePerYear > 0, annualPremium: o.insurancePerYear, annualPremiumOutside: 0, extraMarginIfOutside: 0, viaBank: true }
      : l.insurance,
    upfrontFees: o.sources.upfrontFees && o.sources.upfrontFees !== 'unknown' ? o.upfrontFees : null,
    rateLog:
      afterKnown && !formulaKnown && promoMonthsTotal > 0
        ? [{ effectiveOn: addMonths(today, promoMonthsTotal), rate: o.afterRate!, baseRate: null, recordedAt: nowISO, payment: null, origin: 'offer' as const }]
        : [],
    fields,
    sources,
  }
}

/** Mức lãi lấy từ gói vay chào áp dụng từ ngày hết ưu đãi: khi ngày giải ngân hay ưu đãi đổi thì dời theo. */
export function reanchorOfferRates(l: Loan): Loan {
  if (!l.rateLog.some((r) => r.origin === 'offer')) return l
  const on = addMonths(l.disbursedOn, l.promo.reduce((t, p) => t + p.months, 0))
  return { ...l, rateLog: l.rateLog.map((r) => (r.origin === 'offer' ? { ...r, effectiveOn: on } : r)) }
}
