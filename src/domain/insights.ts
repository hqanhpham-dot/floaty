/**
 * Nhìn lại khoản vay (Sprint 3). Mỗi ý có nhãn nguồn: "ước tính" (theo lịch, giả định trả đủ đúng hạn),
 * "bạn ghi" (từ các lần trả hoặc mức lãi người dùng ghi). Thiếu dữ liệu thì nói thiếu, không đoán.
 */
import { checklistItems, loanState } from './fields'
import { loanNow } from './forecast'
import { schedule } from './calc'
import { pct } from './format'
import { fmtVN } from './dates'
import type { Loan } from './types'

export interface Insight {
  key: 'balance' | 'principal' | 'rate' | 'next'
  title: string
  text: string
  basis: 'estimate' | 'recorded' | 'missing'
}

export const BASIS_LABEL: Record<Insight['basis'], string> = { estimate: 'Floaty estimate', recorded: 'From your records', missing: 'Data missing' }

export function insights(loan: Loan, today: string, money: (n: number) => string): { items: Insight[]; unconfirmed: number } {
  const unconfirmed = checklistItems(loan).filter((f) => loan.fields[f.key] !== 'confirmed').length
  const items: Insight[] = []
  const s = loanState(loan, today)
  if (s === 'draft' || s === 'unsigned') return { items, unconfirmed }
  const n = loanNow(loan, today)
  const paidEst = loan.principal - n.balance
  items.push({
    key: 'balance',
    title: 'How much you have paid down',
    text: `From ${money(loan.principal)}, the scheduled balance is now about ${money(n.balance)}, down ${Math.round((paidEst / loan.principal) * 100)}%.`,
    basis: 'estimate',
  })
  const recP = loan.payments.reduce((t, p) => t + (p.principal ?? 0), 0)
  const missing = loan.payments.filter((p) => p.principal == null).length
  if (loan.payments.length && recP > 0) {
    items.push({
      key: 'principal',
      title: 'Principal paid',
      text: `From the statements you logged: ${money(recP)} of principal.${missing ? ` ${missing} ${missing === 1 ? 'payment has' : 'payments have'} no principal split, so they aren\'t counted.` : ''} Floaty\'s estimate is about ${money(paidEst)}.`,
      basis: 'recorded',
    })
  } else {
    items.push({
      key: 'principal',
      title: 'Principal paid',
      text: `About ${money(paidEst)} by estimate. When you log a payment, split out the principal from your statement to get your own figure.`,
      basis: 'estimate',
    })
  }
  const logs = [...loan.rateLog].filter((x) => x.effectiveOn <= today).sort((a, b) => a.effectiveOn.localeCompare(b.effectiveOn))
  const last = logs.at(-1)
  if (last && n.next) {
    const prevRate = logs.at(-2)?.rate ?? loan.promo.at(-1)?.rate
    if (prevRate != null && prevRate !== last.rate) {
      const without = schedule(loan, { floatRate: prevRate, rateLog: logs.slice(0, -1) })
      const other = without.find((r) => r.k === n.next!.k)
      if (other) {
        const d = n.next.payment - other.payment
        items.push({
          key: 'rate',
          title: 'Lãi đổi ảnh hưởng ra sao',
          text: `Lãi từ ${pct(prevRate)} ${last.rate >= prevRate ? 'lên' : 'xuống'} ${pct(last.rate)} (áp dụng ${last.effectiveOn.split('-').reverse().join('/')}) làm kỳ tới ${d >= 0 ? 'tăng' : 'giảm'} khoảng ${money(Math.abs(d))}.`,
          title: 'How the rate change moved your payment',
          text: `The rate went ${last.rate >= prevRate ? 'up' : 'down'} from ${pct(prevRate)} to ${pct(last.rate)} (effective ${fmtVN(last.effectiveOn)}), so your next payment ${d >= 0 ? 'rises' : 'falls'} by about ${money(Math.abs(d))}.`,
          basis: 'recorded',
        })
      }
    }
  } else if (s === 'floating' && !last) {
    items.push({ key: 'rate', title: 'How the rate change moved your payment', text: 'The promo has ended but you haven\'t logged the rate your bank quoted.', basis: 'missing' })
  }
  if (n.next) {
    const unknown = n.unknown.has(n.next.k)
    items.push({
      key: 'next',
      title: 'Next payment',
      text: unknown
        ? `Payment ${n.next.k} on ${fmtVN(n.next.date)}; amount unknown because the post-promo rate is unknown.`
        : `Payment ${n.next.k} on ${fmtVN(n.next.date)}: about ${money(n.next.payment)}.`,
      basis: unknown ? 'missing' : 'estimate',
    })
  }
  return { items, unconfirmed }
}
