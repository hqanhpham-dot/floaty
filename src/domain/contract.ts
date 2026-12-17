/**
 * Đọc hiểu điều khoản: chia các ô của hợp đồng thành 4 nhóm, mỗi ô có giải thích bằng lời thường,
 * ảnh hưởng tính bằng số đã xác nhận, và câu hỏi gợi ý. Không kết luận điều khoản nào trái luật.
 */
import { floatingRate, schedule } from './calc'
import { checklistItems, FIELD_BY_KEY, FIELDS, isConfirmed, canFormula } from './fields'
import { money, pct } from './format'
import { valueText } from './history'
import type { FieldKey, Loan, Source } from './types'

export type ClauseGroup = 'key' | 'watch' | 'unclear' | 'missing'

export const GROUP_LABEL: Record<ClauseGroup, { title: string; sub: string }> = {
  key: { title: 'Key terms', sub: 'These numbers decide how much you pay each month.' },
  watch: { title: 'Terms to watch', sub: 'Where you can end up paying more: rate resets, prepaying early, changing insurance.' },
  unclear: { title: 'Unclear terms', sub: 'Read by the AI but not checked by you yet, or the contract doesn\'t say enough to know what you pay.' },
  missing: { title: 'No numbers yet', sub: 'You haven\'t entered anything for these.' },
}

const KEY_FIELDS: FieldKey[] = ['principal', 'disbursedOn', 'termMonths', 'method', 'promo', 'baseRate', 'margin']

const EXPLAIN: Record<FieldKey, string> = {
  principal: 'The amount the bank lends you. Each month\'s interest is charged on what is still owed.',
  disbursedOn: 'The day the money is paid out. The promo period and rate resets usually count from this date.',
  termMonths: 'How long the loan runs. A longer term lowers the monthly payment but raises total interest.',
  method: 'Equal principal: the same principal each month, so the first payment is the largest and payments fall over time. Annuity: payments are about the same each month.',
  promo: 'A low rate at the start. When it ends, the rate becomes floating.',
  baseRate: 'A rate the bank publishes itself and uses as the base for your floating rate. It can go up or down over time.',
  margin: 'The percentage points added to the base rate after the promo. Usually fixed for the whole contract.',
  resetEveryMonths: 'How often the rate is reviewed. A shorter period means your payment changes more often.',
  floorRate: 'The lowest rate you can be charged. If there is one, your rate won\'t drop below it even when the base rate falls.',
  prepayFees: 'The fee for paying part or all of the loan early, usually lower each year.',
  otherCloseFees: 'Other costs of paying off early, such as releasing the collateral and deregistering the mortgage.',
  insurance: 'Insurance conditions. Some contracts add to the margin if you buy insurance elsewhere.',
  monthlyIncome: '',
}

export interface Clause {
  key: FieldKey
  label: string
  group: ClauseGroup
  value: string | null
  source: Source | null
  /** Đoạn chữ gốc AI đọc trên ảnh, nếu có. */
  quote: string | null
  explain: string
  impact: string | null
  question: string
}

function impactOf(loan: Loan, k: FieldKey): string | null {
  if (!isConfirmed(loan, k)) return null
  const ok = isConfirmed(loan, 'principal') && isConfirmed(loan, 'termMonths') && isConfirmed(loan, 'promo') && isConfirmed(loan, 'method')
  switch (k) {
    case 'promo': {
      if (!ok) return null
      const first = schedule(loan, { floatRate: loan.promo.at(-1)?.rate ?? 0 })[0]
      return first ? `First payment about ${money(first.payment)}.` : null
    }
    case 'margin':
    case 'baseRate': {
      if (!canFormula(loan)) return null
      const fr = floatingRate(loan)
      if (!ok) return `Post-promo rate by formula: ${pct(fr)}.`
      const rows = schedule(loan, { floatRate: fr })
      const f = rows.find((r) => r.phase === 'float')
      return `Post-promo rate by formula: ${pct(fr)}${f ? `, first payment after the promo about ${money(f.payment)}` : ''}.${k === 'margin' ? ` Each 1 point of margin adds about ${money((loan.principal * 0.01) / 12)} interest a month on a ${money(loan.principal)} balance.` : ''}`
    }
    case 'resetEveryMonths':
      return loan.resetEveryMonths > 0 ? `After the promo, your payment can change about ${Math.floor(12 / loan.resetEveryMonths)} times a year.` : null
    case 'floorRate':
      return loan.floorRate == null ? 'No floor rate: if the base rate falls, so does yours.' : `Your rate won\'t go below ${pct(loan.floorRate)} even if the base rate falls.`
    case 'prepayFees': {
      const f = loan.prepayFees[0]
      if (!f) return null
      return `Prepaying ₫100M in the first year costs about ${money(f.pct * 1_000_000)} in fees.`
    }
    case 'insurance':
      return loan.insurance.extraMarginIfOutside
        ? `Buying insurance elsewhere adds ${pct(loan.insurance.extraMarginIfOutside)} to your rate.`
        : loan.insurance.required
          ? `Insurance about ${money(loan.insurance.annualPremium)} a year.`
          : null
    default:
      return null
  }
}

export function clauses(loan: Loan): Clause[] {
  const inList = new Set(checklistItems(loan).map((f) => f.key))
  return FIELDS.filter((f) => f.key !== 'monthlyIncome' && (KEY_FIELDS.includes(f.key) || inList.has(f.key))).map((f) => {
    const st = loan.fields[f.key]
    const group: ClauseGroup = st === 'empty' ? 'missing' : st === 'ai' || st === 'not_in_contract' ? 'unclear' : KEY_FIELDS.includes(f.key) ? 'key' : 'watch'
    let explain = EXPLAIN[f.key]
    if (st === 'not_in_contract') explain += ' You marked this as not stated in the contract.'
    if (st === 'ai') explain += ' The AI read this but you haven\'t checked it, so Floaty doesn\'t use it yet.'
    return {
      key: f.key,
      label: f.label,
      group,
      value: st === 'confirmed' || st === 'ai' ? valueText(loan, f.key) : null,
      source: st === 'confirmed' ? (loan.sources[f.key] ?? null) : null,
      quote: loan.ai[f.key]?.quote ?? null,
      explain,
      impact: impactOf(loan, f.key),
      question: FIELD_BY_KEY[f.key].question,
    }
  })
}
