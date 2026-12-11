/**
 * Theo dõi các lần trả thật (Sprint 3).
 *
 * Quy tắc:
 * - Floaty không tự đánh dấu đã trả. Chỉ bản ghi người dùng nhập mới được tính.
 * - Một kỳ có thể có nhiều bản ghi (trả làm nhiều lần); cộng lại để so với số phải trả theo lịch.
 * - "Bắt đầu theo dõi" = kỳ nhỏ nhất có bản ghi. Các kỳ trước đó không bị coi là quá hạn, chỉ ghi "chưa ghi".
 * - Đã trả: tổng ghi ≥ số phải trả theo lịch − 1.000 đ (chênh do làm tròn).
 * - Trả một phần: có ghi nhưng ít hơn số phải trả.
 * - Quá hạn: từ kỳ bắt đầu theo dõi, đã qua ngày đến hạn mà chưa ghi trả.
 * - Sắp tới: chưa tới ngày đến hạn và chưa ghi.
 * - Kỳ chưa biết lãi thì chưa biết số phải trả: có ghi thì là "đã ghi", không so được đủ hay thiếu.
 */
import type { Row } from './calc'
import type { Loan, PaymentRecord } from './types'

export type PayStatus = 'paid' | 'partial' | 'overdue' | 'upcoming' | 'not_tracked' | 'recorded'

export const PAY_LABEL: Record<PayStatus, string> = {
  paid: 'Đã trả',
  partial: 'Trả một phần',
  overdue: 'Quá hạn',
  upcoming: 'Sắp tới',
  not_tracked: 'Chưa ghi',
  recorded: 'Đã ghi',
}

const TOLERANCE = 1000

export interface PeriodPay {
  k: number
  date: string
  /** Số phải trả theo lịch ước tính; null khi chưa biết lãi. */
  expected: number | null
  paid: number
  status: PayStatus
  records: PaymentRecord[]
}

export function trackingStart(loan: Pick<Loan, 'payments'>): number | null {
  return loan.payments.length ? Math.min(...loan.payments.map((p) => p.k)) : null
}

export function periodPays(loan: Loan, rows: Row[], unknown: Set<number>, today: string): PeriodPay[] {
  const start = trackingStart(loan)
  const byK = new Map<number, PaymentRecord[]>()
  for (const p of loan.payments) byK.set(p.k, [...(byK.get(p.k) ?? []), p])
  return rows.map((r) => {
    const records = (byK.get(r.k) ?? []).sort((a, b) => a.paidOn.localeCompare(b.paidOn))
    const paid = records.reduce((s, p) => s + p.amount, 0)
    const expected = unknown.has(r.k) ? null : r.payment
    let status: PayStatus
    if (paid > 0) status = expected == null ? 'recorded' : paid >= expected - TOLERANCE ? 'paid' : 'partial'
    else if (r.date >= today) status = 'upcoming'
    else status = start != null && r.k >= start ? 'overdue' : 'not_tracked'
    return { k: r.k, date: r.date, expected, paid, status, records }
  })
}

export interface PaySummary {
  start: number | null
  counts: Record<PayStatus, number>
  /** Tổng tiền đã ghi trả. */
  totalPaid: number
  /** Tổng gốc theo các bản ghi có ghi phần gốc. */
  principalRecorded: number
  /** Số bản ghi không ghi phần gốc (nên tổng gốc ở trên chưa đủ). */
  missingSplit: number
}

export function paySummary(loan: Loan, pays: PeriodPay[]): PaySummary {
  const counts = { paid: 0, partial: 0, overdue: 0, upcoming: 0, not_tracked: 0, recorded: 0 } as Record<PayStatus, number>
  for (const p of pays) counts[p.status]++
  return {
    start: trackingStart(loan),
    counts,
    totalPaid: loan.payments.reduce((s, p) => s + p.amount, 0),
    principalRecorded: loan.payments.reduce((s, p) => s + (p.principal ?? 0), 0),
    missingSplit: loan.payments.filter((p) => p.principal == null).length,
  }
}

export interface PaymentDraft {
  k: number
  paidOn: string
  amount: number | null
  principal: number | null
  interest: number | null
  fees: number | null
}

/** Kiểm một bản ghi trước khi lưu. Trả về danh sách lỗi theo ô. */
export function checkPayment(d: PaymentDraft, loan: Pick<Loan, 'termMonths' | 'disbursedOn'>, today: string): Partial<Record<keyof PaymentDraft, string>> {
  const e: Partial<Record<keyof PaymentDraft, string>> = {}
  if (!Number.isInteger(d.k) || d.k < 1 || d.k > loan.termMonths) e.k = `Chọn một kỳ từ 1 tới ${loan.termMonths}.`
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.paidOn)) e.paidOn = 'Chọn ngày trả.'
  else if (d.paidOn > today) e.paidOn = 'Ngày trả không thể sau hôm nay. Floaty chỉ ghi lần đã trả.'
  else if (d.paidOn < loan.disbursedOn) e.paidOn = 'Ngày trả trước ngày giải ngân.'
  if (d.amount == null || !(d.amount > 0)) e.amount = 'Nhập số tiền đã trả.'
  for (const k of ['principal', 'interest', 'fees'] as const) if (d[k] != null && d[k]! < 0) e[k] = 'Không được âm.'
  const parts = (d.principal ?? 0) + (d.interest ?? 0) + (d.fees ?? 0)
  if (d.amount != null && parts > d.amount + TOLERANCE) e.principal = 'Gốc + lãi + phí lớn hơn số tiền đã trả.'
  return e
}
