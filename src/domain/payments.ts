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
  paid: 'Paid',
  partial: 'Partly paid',
  overdue: 'Past due, not logged',
  upcoming: 'Upcoming',
  not_tracked: 'Not logged',
  recorded: 'Logged',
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
  if (!Number.isInteger(d.k) || d.k < 1 || d.k > loan.termMonths) e.k = `Choose a payment from 1 to ${loan.termMonths}.`
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.paidOn)) e.paidOn = 'Choose the payment date.'
  else if (d.paidOn > today) e.paidOn = 'The payment date can\'t be after today. Floaty only logs payments already made.'
  else if (d.paidOn < loan.disbursedOn) e.paidOn = 'The payment date is before the disbursement date.'
  if (d.amount == null || !(d.amount > 0)) e.amount = 'Enter the amount paid.'
  for (const k of ['principal', 'interest', 'fees'] as const) if (d[k] != null && d[k]! < 0) e[k] = 'Can\'t be negative.'
  const parts = (d.principal ?? 0) + (d.interest ?? 0) + (d.fees ?? 0)
  if (d.amount != null && parts > d.amount + TOLERANCE) e.principal = 'Principal + interest + fees is more than the amount paid.'
  return e
}

/** Chênh lệch đáng để ý: từ 50.000 đ hoặc 1% số ước tính, tuỳ số nào lớn hơn. */
export const DIFF_MIN = 50_000
export const meaningful = (diff: number, base: number) => Math.abs(diff) >= Math.max(DIFF_MIN, Math.abs(base) * 0.01)

export interface PeriodDiff {
  k: number
  date: string
  expected: number
  paid: number
  diff: number
  /** Lãi bạn ghi theo sao kê và lãi Floaty ước tính cho kỳ đó (khi bạn có ghi phần lãi). */
  interestRecorded: number | null
  interestEstimated: number
  /** Ngày trả gần nhất bạn ghi cho kỳ này. */
  paidOn: string
  /** Ghi chú của các lần trả trong kỳ. */
  notes: string[]
}

export interface ActualVsEstimate {
  /** Số kỳ so được: có ghi trả và biết số ước tính. */
  periods: number
  expected: number
  paid: number
  /** Mọi kỳ so được, kỳ gần nhất trước. */
  list: PeriodDiff[]
  /** Các kỳ chênh đáng để ý, kỳ gần nhất trước. */
  flagged: PeriodDiff[]
  /** Các kỳ có ghi phần lãi mà lãi ngân hàng tính khác ước tính đáng kể (gợi ý lãi thật khác lãi Floaty đang dùng). */
  interestFlagged: PeriodDiff[]
}

/**
 * So tiền bạn ghi đã trả với số Floaty ước tính cho từng kỳ.
 * Chỉ so các kỳ có ghi trả và biết lãi. Không suy ra dư nợ thật: số dư vẫn là ước tính.
 */
export function actualVsEstimate(pays: PeriodPay[], rows: Row[]): ActualVsEstimate {
  const rowByK = new Map(rows.map((r) => [r.k, r]))
  const list: PeriodDiff[] = []
  for (const p of pays) {
    if (p.expected == null || p.paid <= 0) continue
    const r = rowByK.get(p.k)
    const withInterest = p.records.filter((x) => x.interest != null)
    list.push({
      k: p.k,
      date: p.date,
      expected: p.expected,
      paid: p.paid,
      diff: p.paid - p.expected,
      interestRecorded: withInterest.length ? withInterest.reduce((s, x) => s + (x.interest ?? 0), 0) : null,
      interestEstimated: r?.interest ?? 0,
      paidOn: p.records[p.records.length - 1]?.paidOn ?? p.date,
      notes: p.records.map((x) => x.note?.trim() ?? '').filter(Boolean),
    })
  }
  return {
    periods: list.length,
    expected: list.reduce((s, x) => s + x.expected, 0),
    paid: list.reduce((s, x) => s + x.paid, 0),
    list: [...list].reverse(),
    flagged: list.filter((x) => meaningful(x.diff, x.expected)).reverse(),
    interestFlagged: list.filter((x) => x.interestRecorded != null && meaningful(x.interestRecorded - x.interestEstimated, x.interestEstimated)).reverse(),
  }
}
