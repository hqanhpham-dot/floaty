/**
 * Nhìn lại khoản vay (Sprint 3). Mỗi ý có nhãn nguồn: "ước tính" (theo lịch, giả định trả đủ đúng hạn),
 * "bạn ghi" (từ các lần trả hoặc mức lãi người dùng ghi). Thiếu dữ liệu thì nói thiếu, không đoán.
 */
import { checklistItems, loanState } from './fields'
import { loanNow } from './forecast'
import { schedule } from './calc'
import { pct } from './format'
import type { Loan } from './types'

export interface Insight {
  key: 'balance' | 'principal' | 'rate' | 'next'
  title: string
  text: string
  basis: 'estimate' | 'recorded' | 'missing'
}

export const BASIS_LABEL: Record<Insight['basis'], string> = { estimate: 'Ước tính theo lịch', recorded: 'Theo số bạn ghi', missing: 'Thiếu dữ liệu' }

export function insights(loan: Loan, today: string, money: (n: number) => string): { items: Insight[]; unconfirmed: number } {
  const unconfirmed = checklistItems(loan).filter((f) => loan.fields[f.key] !== 'confirmed').length
  const items: Insight[] = []
  const s = loanState(loan, today)
  if (s === 'draft' || s === 'unsigned') return { items, unconfirmed }
  const n = loanNow(loan, today)
  const paidEst = loan.principal - n.balance
  items.push({
    key: 'balance',
    title: 'Dư nợ giảm thế nào',
    text: `Từ ${money(loan.principal)} còn khoảng ${money(n.balance)}, đã giảm ${Math.round((paidEst / loan.principal) * 100)}%.`,
    basis: 'estimate',
  })
  const recP = loan.payments.reduce((t, p) => t + (p.principal ?? 0), 0)
  const missing = loan.payments.filter((p) => p.principal == null).length
  if (loan.payments.length && recP > 0) {
    items.push({
      key: 'principal',
      title: 'Gốc đã trả',
      text: `Theo biên lai bạn ghi: ${money(recP)} tiền gốc.${missing ? ` ${missing} lần trả chưa tách gốc nên chưa cộng.` : ''} Theo lịch thì khoảng ${money(paidEst)}.`,
      basis: 'recorded',
    })
  } else {
    items.push({
      key: 'principal',
      title: 'Gốc đã trả',
      text: `Khoảng ${money(paidEst)} theo lịch. Ghi các lần trả kèm phần gốc trên biên lai để có số của bạn.`,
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
          basis: 'recorded',
        })
      }
    }
  } else if (s === 'floating' && !last) {
    items.push({ key: 'rate', title: 'Lãi đổi ảnh hưởng ra sao', text: 'Đã hết ưu đãi nhưng chưa ghi mức lãi ngân hàng báo.', basis: 'missing' })
  }
  if (n.next) {
    const unknown = n.unknown.has(n.next.k)
    items.push({
      key: 'next',
      title: 'Khoản trả sắp tới',
      text: unknown
        ? `Kỳ ${n.next.k} ngày ${n.next.date.split('-').reverse().join('/')}, chưa biết số tiền vì chưa biết lãi sau ưu đãi.`
        : `Kỳ ${n.next.k} ngày ${n.next.date.split('-').reverse().join('/')}: khoảng ${money(n.next.payment)}.`,
      basis: unknown ? 'missing' : 'estimate',
    })
  }
  return { items, unconfirmed }
}
