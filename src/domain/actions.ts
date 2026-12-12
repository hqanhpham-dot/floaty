/** Việc cần làm: tính từ ngày, trạng thái ô và lịch sử lãi. Không đoán, chỉ nhắc theo dữ liệu đã có. */
import { addMonths, daysBetween, fmtVN } from './dates'
import { feePct, periodsDue, promoMonths } from './calc'
import { canSchedule, checklistItems, isConfirmed, loanState } from './fields'
import { money, pct } from './format'
import { loanNow, promoJump } from './forecast'
import { periodPays } from './payments'
import { milestones } from './milestones'
import type { Loan } from './types'

export type ActionLevel = 'high' | 'watch' | 'info'
/** Nhãn mức độ, dùng chung mọi màn. Tránh chữ gây hoảng. */
export const ACTION_TAG: Record<ActionLevel, string> = { high: 'Làm sớm', watch: 'Cần làm', info: 'Để ý' }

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
    add({ key: 'ai', level: 'watch', date: null, title: `Kiểm lại ${aiPending} con số AI đã đọc`, reason: `${loan.name}: AI có thể đọc nhầm. Số nào bạn chưa kiểm thì Floaty chưa dùng để tính.`, cta: { label: 'Kiểm từng ô', href: `${base}/nhap/0` } })

  if (s === 'draft') {
    add({ key: 'draft', level: 'watch', date: null, title: 'Nhập nốt vài con số cơ bản', reason: `${loan.name}: Floaty cần số tiền vay, kỳ hạn và lãi ưu đãi để bắt đầu tính.`, cta: { label: 'Nhập tiếp', href: `${base}/nhap/0` } })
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
          ? `${loan.name}: theo ước tính, mỗi kỳ sẽ trả khoảng ${money(jump.after)} thay vì ${money(jump.before)} như bây giờ.`
          : `${loan.name}: chưa tính được tiền trả sau ưu đãi vì còn thiếu lãi cơ sở hoặc biên độ.`,
        cta: jump ? { label: 'Thử lãi lên xuống', href: `${base}/kich-ban` } : { label: 'Bổ sung lãi sau ưu đãi', href: `${base}/nhap/2` },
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
        title: 'Ghi lại lãi ngân hàng đang tính',
        reason: `${loan.name}: lãi có thể đã đổi từ ${fmtVN(last)}. Bạn xem tin nhắn hoặc ứng dụng ngân hàng rồi ghi lại mức mới.`,
        cta: { label: 'Ghi lãi mới', href: `${base}/lai-moi` },
      })
  }

  for (const m of milestones(loan, 2, today)) {
    const days = daysBetween(today, m.date)
    if (m.kind === 'reset' && days >= 0 && days <= 30)
      add({ key: `reset-${m.date}`, level: 'info', date: m.date, title: `Sắp đến kỳ đổi lãi (${fmtVN(m.date)})`, reason: `${loan.name}: ngân hàng có thể đổi lãi theo lãi cơ sở mới.`, cta: { label: 'Thử lãi lên xuống', href: `${base}/kich-ban` } })
    if (m.kind === 'fee_step' && days >= 0 && days <= 60) {
      const k = Math.round(daysBetween(loan.disbursedOn, m.date) / 365.25) * 12
      add({
        key: `fee-${m.date}`,
        level: 'info',
        date: m.date,
        title: `Phí trả trước sắp giảm (${fmtVN(m.date)})`,
        reason: `${loan.name}: từ ${pct(feePct(loan, k))} xuống ${pct(feePct(loan, k + 1))}. Nếu bạn định trả bớt, đợi qua ngày này thì phí thấp hơn.`,
        cta: { label: 'So giữ, trả bớt, chuyển', href: `${base}/so-sanh` },
      })
    }
  }

  // Lần trả đã ghi: chỉ nhắc khi người dùng đã bắt đầu theo dõi (có ít nhất một bản ghi).
  if (loan.payments.length && canSchedule(loan) && (s === 'promo' || s === 'floating')) {
    const n = loanNow(loan, today)
    const pays = periodPays(loan, n.rows, n.unknown, today)
    const overdue = pays.filter((p) => p.status === 'overdue')
    const partial = pays.filter((p) => p.status === 'partial' && p.date < today)
    if (overdue.length)
      add({
        key: 'pay-overdue',
        level: 'high',
        date: overdue[0].date,
        title: overdue.length === 1 ? `Kỳ ${overdue[0].k} chưa ghi trả (${fmtVN(overdue[0].date)})` : `${overdue.length} kỳ đã qua hạn chưa ghi trả`,
        reason: `${loan.name}: nếu bạn đã trả, ghi lại để Floaty theo dõi đúng. Nếu chưa, bạn liên hệ ngân hàng sớm để biết cách xử lý và có phí trả chậm không.`,
        cta: { label: 'Mở các lần trả', href: `${base}/da-tra` },
      })
    if (partial.length)
      add({
        key: 'pay-partial',
        level: 'watch',
        date: partial[0].date,
        title: `Kỳ ${partial[0].k} mới ghi trả một phần`,
        reason: `${loan.name}: đã ghi ${money(partial[0].paid)}, theo lịch là ${money(partial[0].expected ?? 0)}. Bạn kiểm lại với sao kê ngân hàng.`,
        cta: { label: 'Mở các lần trả', href: `${base}/da-tra` },
      })
  }

  // Kiểm tra hằng tháng: nhắc khi đã qua một kỳ đến hạn mà chưa kiểm tra từ kỳ đó.
  if (canSchedule(loan) && isConfirmed(loan, 'disbursedOn') && (s === 'promo' || s === 'floating')) {
    const due = periodsDue(loan, today)
    const lastDue = due > 0 ? addMonths(loan.disbursedOn, due) : null
    if (lastDue && (!loan.lastCheckIn || loan.lastCheckIn < lastDue))
      add({
        key: `checkin-${lastDue}`,
        level: 'info',
        date: lastDue,
        title: 'Kiểm tra khoản vay tháng này',
        reason: `${loan.name}: xem lãi có đổi không, ghi lần trả kỳ ${due} và xem dư nợ ước tính. Mất vài phút.`,
        cta: { label: 'Bắt đầu kiểm tra', href: `${base}/thang-nay` },
      })
  }

  const gaps = checklistItems(loan).filter((f) => loan.fields[f.key] === 'not_in_contract' || loan.fields[f.key] === 'empty')
  if (gaps.length && (s === 'unsigned' || s === 'promo' || s === 'floating'))
    add({
      key: 'gaps',
      level: s === 'unsigned' ? 'watch' : 'info',
      date: null,
      title: `Hỏi ngân hàng ${gaps.length} điều còn thiếu`,
      reason: `${loan.name}: ${gaps.map((g) => g.label.toLowerCase()).slice(0, 3).join(', ')}${gaps.length > 3 ? '…' : '.'}`,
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
