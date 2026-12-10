/** Việc cần làm: tính từ ngày, trạng thái ô và lịch sử lãi. Không đoán, chỉ nhắc theo dữ liệu đã có. */
import { addMonths, daysBetween, fmtVN } from './dates'
import { feePct, promoMonths } from './calc'
import { checklistItems, isConfirmed, loanState } from './fields'
import { money, pct } from './format'
import { promoJump } from './forecast'
import { milestones } from './milestones'
import type { Loan } from './types'

export type ActionLevel = 'high' | 'watch' | 'info'

export interface Action {
  id: string
  loanId: string
  level: ActionLevel
  date: string | null
  title: string
  reason: string
  cta: { label: string; href: string }
}

/** Ngày lãi gần nhất đã có thể đổi (hết ưu đãi hoặc kỳ điều chỉnh) tính tới hôm nay. */
export function lastRateChangeOn(loan: Loan, today: string): string | null {
  if (!isConfirmed(loan, 'disbursedOn') || !isConfirmed(loan, 'promo')) return null
  const pe = addMonths(loan.disbursedOn, promoMonths(loan))
  if (pe > today) return null
  let last = pe
  if (isConfirmed(loan, 'resetEveryMonths') && loan.resetEveryMonths > 0) {
    for (let i = 1; ; i++) {
      const d = addMonths(pe, i * loan.resetEveryMonths)
      if (d > today) break
      last = d
    }
  }
  return last
}

export function loanActions(loan: Loan, today: string): Action[] {
  if (loan.settled) return []
  const out: Action[] = []
  const base = `#/vay/${loan.id}`
  const s = loanState(loan, today)
  const add = (a: Omit<Action, 'loanId' | 'id'> & { key: string }) => out.push({ ...a, id: `${loan.id}-${a.key}`, loanId: loan.id })

  const aiPending = Object.values(loan.fields).filter((x) => x === 'ai').length
  if (aiPending > 0)
    add({ key: 'ai', level: 'watch', date: null, title: `Xác nhận ${aiPending} ô AI đã đọc`, reason: `${loan.name}: ô chưa xác nhận sẽ không được dùng để tính.`, cta: { label: 'Kiểm từng ô', href: `${base}/nhap/0` } })

  if (s === 'draft') {
    add({ key: 'draft', level: 'watch', date: null, title: 'Bổ sung thông tin cơ bản', reason: `${loan.name}: cần số tiền vay, kỳ hạn và lãi ưu đãi để Floaty tính.`, cta: { label: 'Nhập tiếp', href: `${base}/nhap/0` } })
    return out
  }

  const jump = promoJump(loan, today)
  if (s === 'promo' && isConfirmed(loan, 'disbursedOn')) {
    const pe = addMonths(loan.disbursedOn, promoMonths(loan))
    const days = daysBetween(today, pe)
    if (days <= 90)
      add({
        key: 'promo',
        level: days <= 30 ? 'high' : 'watch',
        date: pe,
        title: `Sắp hết ưu đãi (${fmtVN(pe)})`,
        reason: jump
          ? `${loan.name}: theo công thức đã xác nhận, tiền trả từ khoảng ${money(jump.before)} lên ${money(jump.after)} mỗi kỳ.`
          : `${loan.name}: chưa biết lãi sau ưu đãi vì thiếu lãi cơ sở hoặc biên độ.`,
        cta: jump ? { label: 'Thử các mức lãi', href: `${base}/kich-ban` } : { label: 'Bổ sung lãi sau ưu đãi', href: `${base}/nhap/2` },
      })
  }

  if (s === 'floating') {
    const last = lastRateChangeOn(loan, today)
    const logged = loan.rateLog.some((r) => last != null && r.effectiveOn >= last)
    if (last && !logged)
      add({
        key: 'confirm-rate',
        level: 'watch',
        date: last,
        title: 'Ghi lãi ngân hàng đang áp dụng',
        reason: `${loan.name}: lãi có thể đã đổi từ ${fmtVN(last)} mà chưa có mức bạn ghi. Xem tin nhắn hoặc ứng dụng ngân hàng.`,
        cta: { label: 'Ghi lãi mới', href: `${base}/lai-moi` },
      })
  }

  for (const m of milestones(loan, 2, today)) {
    const days = daysBetween(today, m.date)
    if (m.kind === 'reset' && days >= 0 && days <= 30)
      add({ key: `reset-${m.date}`, level: 'info', date: m.date, title: `Sắp đến kỳ điều chỉnh lãi (${fmtVN(m.date)})`, reason: `${loan.name}: lãi có thể đổi theo lãi cơ sở mới.`, cta: { label: 'Xem kịch bản', href: `${base}/kich-ban` } })
    if (m.kind === 'fee_step' && days >= 0 && days <= 60) {
      const k = Math.round(daysBetween(loan.disbursedOn, m.date) / 365.25) * 12
      add({
        key: `fee-${m.date}`,
        level: 'info',
        date: m.date,
        title: `Phí trả trước sắp giảm (${fmtVN(m.date)})`,
        reason: `${loan.name}: từ ${pct(feePct(loan, k))} xuống ${pct(feePct(loan, k + 1))}. Nếu định trả bớt, có thể cân nhắc thời điểm.`,
        cta: { label: 'So các lựa chọn', href: `${base}/so-sanh` },
      })
    }
  }

  const gaps = checklistItems(loan).filter((f) => loan.fields[f.key] === 'not_in_contract' || loan.fields[f.key] === 'empty')
  if (gaps.length && (s === 'unsigned' || s === 'promo' || s === 'floating'))
    add({
      key: 'gaps',
      level: s === 'unsigned' ? 'watch' : 'info',
      date: null,
      title: `Hỏi ngân hàng ${gaps.length} điều khoản còn thiếu`,
      reason: `${loan.name}: ${gaps.map((g) => g.label.toLowerCase()).slice(0, 3).join(', ')}${gaps.length > 3 ? '…' : ''}.`,
      cta: { label: 'Xem câu hỏi', href: `${base}/kiem` },
    })
  return out
}

const ORDER: Record<ActionLevel, number> = { high: 0, watch: 1, info: 2 }

export function allActions(loans: Loan[], today: string): Action[] {
  return loans
    .flatMap((l) => loanActions(l, today))
    .sort((a, b) => ORDER[a.level] - ORDER[b.level] || (a.date ?? '9999').localeCompare(b.date ?? '9999'))
}
