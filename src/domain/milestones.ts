import { addMonths, fmtVN } from './dates'
import { promoMonths } from './calc'
import type { Loan } from './types'

export interface Milestone {
  date: string
  kind: 'promo_end' | 'reset' | 'fee_step' | 'end'
  title: string
  detail: string
}

/** Các mốc của khoản vay. Chỉ dùng ô đã xác nhận; ô khác bị bỏ qua. */
export function milestones(loan: Loan, maxResets = 4, from?: string): Milestone[] {
  const out: Milestone[] = []
  const f = loan.fields
  if (f.disbursedOn !== 'confirmed' || f.termMonths !== 'confirmed') return out
  const end = addMonths(loan.disbursedOn, loan.termMonths)
  if (f.promo === 'confirmed' && promoMonths(loan) > 0) {
    const pe = addMonths(loan.disbursedOn, promoMonths(loan))
    out.push({
      date: pe,
      kind: 'promo_end',
      title: 'Hết ưu đãi',
      detail: 'Từ kỳ trả sau ngày này, lãi tính theo lãi cơ sở cộng biên độ.',
    })
    if (f.resetEveryMonths === 'confirmed' && loan.resetEveryMonths > 0) {
      let count = 0
      for (let i = 1; count < maxResets; i++) {
        const d = addMonths(pe, i * loan.resetEveryMonths)
        if (d >= end) break
        if (from && d < from) continue
        out.push({ date: d, kind: 'reset', title: 'Ngày điều chỉnh lãi', detail: 'Ngân hàng có thể đổi lãi theo lãi cơ sở mới. Ghi lại lãi mới khi nhận được thông báo.' })
        count++
      }
    }
  }
  if (f.prepayFees === 'confirmed') {
    for (const t of [...loan.prepayFees].sort((a, b) => a.fromYear - b.fromYear)) {
      if (t.fromYear <= 1) continue
      out.push({
        date: addMonths(loan.disbursedOn, (t.fromYear - 1) * 12),
        kind: 'fee_step',
        title: `Phí trả trước còn ${String(t.pct).replace('.', ',')}%`,
        detail: `Từ năm thứ ${t.fromYear} của khoản vay.`,
      })
    }
  }
  out.push({ date: end, kind: 'end', title: 'Hết thời hạn vay', detail: `Kỳ trả cuối cùng, ${fmtVN(end)}.` })
  return out
    .filter((m) => !from || m.date >= from || m.kind === 'end')
    .sort((a, b) => a.date.localeCompare(b.date))
}

function esc(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n')
}

/** File lịch .ics, mỗi mốc có nhắc trước 60, 30 và 7 ngày. */
export function toICS(loan: Loan, ms: Milestone[], stamp = new Date()): string {
  const dt = stamp.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Floaty//VI', 'CALSCALE:GREGORIAN']
  ms.forEach((m, i) => {
    const d = m.date.replace(/-/g, '')
    lines.push(
      'BEGIN:VEVENT',
      `UID:${loan.id}-${m.kind}-${d}-${i}@floaty`,
      `DTSTAMP:${dt}`,
      `DTSTART;VALUE=DATE:${d}`,
      `SUMMARY:${esc(`${loan.name}: ${m.title}`)}`,
      `DESCRIPTION:${esc(m.detail)}`,
    )
    for (const days of [60, 30, 7]) {
      lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(m.title)}`, `TRIGGER:-P${days}D`, 'END:VALARM')
    }
    lines.push('END:VEVENT')
  })
  lines.push('END:VCALENDAR')
  return lines.join('\r\n')
}
