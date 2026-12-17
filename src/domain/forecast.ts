/**
 * Dự báo tiền trả theo tháng cho cả hộ, và các số liệu chung (dư nợ, tiền trả kỳ tới).
 * Chỉ dùng ô đã xác nhận. Khoản vay chưa biết lãi sau ưu đãi thì phần đó được đánh dấu "chưa biết", không đoán.
 */
import { addDays, addMonths, fmtVN } from './dates'
import { money, plural } from './format'
import { floatingRate, periodsDue, promoMonths, schedule, type Row } from './calc'
import { canFormula, canSchedule, isConfirmed, loanState } from './fields'
import { milestones } from './milestones'
import { periodPays } from './payments'
import type { Loan } from './types'

export interface CurrentRate {
  rate: number
  source: 'log' | 'formula'
  /** Ngày áp dụng, khi lãi lấy từ mức người dùng ghi. */
  effectiveOn?: string
  /** Mức ghi lấy từ gói vay ngân hàng chào (chưa phải thông báo lãi). */
  fromOffer?: boolean
}

/**
 * Lãi sau ưu đãi đang áp dụng vào ngày `today`: mức người dùng ghi có ngày áp dụng gần nhất mà không sau `today`;
 * không có thì theo công thức đã xác nhận. Mức ghi cho ngày trong tương lai không được coi là lãi hiện tại.
 * Bỏ trống `today` thì lấy mức ghi có ngày áp dụng muộn nhất (cách cũ, chỉ dùng khi không có ngày).
 */
export function currentFloatRate(loan: Loan, today?: string): CurrentRate | null {
  const logs = [...loan.rateLog].sort((a, b) => a.effectiveOn.localeCompare(b.effectiveOn))
  const last = (today == null ? logs : logs.filter((x) => x.effectiveOn <= today)).at(-1)
  if (last) return { rate: last.rate, source: 'log', effectiveOn: last.effectiveOn, fromOffer: last.origin === 'offer' }
  if (canFormula(loan)) return { rate: floatingRate(loan), source: 'formula' }
  return null
}

/** Mức lãi người dùng đã ghi nhưng chưa tới ngày áp dụng. */
export function upcomingRate(loan: Loan, today: string): { rate: number; effectiveOn: string; fromOffer: boolean } | null {
  const next = [...loan.rateLog].filter((x) => x.effectiveOn > today).sort((a, b) => a.effectiveOn.localeCompare(b.effectiveOn))[0]
  return next ? { rate: next.rate, effectiveOn: next.effectiveOn, fromOffer: next.origin === 'offer' } : null
}

/**
 * Lãi dùng để tính giai đoạn sau ưu đãi: lãi đang áp dụng, nếu chưa có thì mức người dùng đã ghi cho ngày sắp tới
 * (thường là thông báo lãi mới khi hết ưu đãi). Dùng cho các màn thử, so sánh, báo cáo khi khoản vay còn trong ưu đãi.
 */
export function planningFloatRate(loan: Loan, today: string): CurrentRate | null {
  const cr = currentFloatRate(loan, today)
  if (cr) return cr
  const upc = upcomingRate(loan, today)
  return upc ? { rate: upc.rate, source: 'log', effectiveOn: upc.effectiveOn, fromOffer: upc.fromOffer } : null
}

/** Khoản vay đang chạy và đủ dữ liệu để lập lịch trả nợ. */
export function isTrackable(loan: Loan, today: string): boolean {
  const s = loanState(loan, today)
  return canSchedule(loan) && isConfirmed(loan, 'disbursedOn') && (s === 'promo' || s === 'floating')
}

export interface LoanNow {
  /**
   * Dư nợ ước tính: giả định mọi kỳ đã tới hạn đều được trả đủ và đúng hạn theo lịch.
   * Floaty chưa ghi các lần trả thật, nên đây không phải số dư ngân hàng báo.
   */
  balance: number
  next: Row | null
  rows: Row[]
  /** true nếu có kỳ sau ưu đãi chưa biết lãi. */
  floatUnknown: boolean
  /** Kỳ chưa biết lãi (theo số kỳ k). Số tiền của các kỳ này không được cộng hay hiển thị như số thật. */
  unknown: Set<number>
}

/**
 * Dư nợ ước tính và kỳ trả tới.
 * Mỗi kỳ sau ưu đãi dùng mức lãi người dùng ghi đã có hiệu lực khi kỳ bắt đầu; không có thì lãi hiện tại hoặc công thức.
 * Không có cả hai thì kỳ đó "chưa biết". Với trả góp đều, mọi kỳ sau một kỳ chưa biết cũng chưa biết (dư nợ phụ thuộc lãi).
 */
export function loanNow(loan: Loan, today: string, delta = 0): LoanNow {
  const cr = currentFloatRate(loan, today)
  const rows = schedule(loan, { floatRate: cr?.rate ?? 0, rateLog: loan.rateLog, floatDelta: delta })
  const unknown = new Set<number>()
  let cascade = false
  for (const r of rows) {
    if (r.phase !== 'float') continue
    if (cascade || (r.src === 'given' && !cr)) {
      unknown.add(r.k)
      if (loan.method === 'annuity') cascade = true
    }
  }
  const due = periodsDue(loan, today)
  const balance = due === 0 ? loan.principal : (rows[due - 1]?.closing ?? 0)
  return { balance, next: rows[due] ?? null, rows, floatUnknown: unknown.size > 0, unknown }
}

export interface MonthForecast {
  /** YYYY-MM */
  ym: string
  base: number
  stress: number
  /** Có khoản vay chưa biết lãi trong tháng này. */
  partial: boolean
}

/** Ngày lãi có thể đổi tiếp theo kể từ hôm nay: hết ưu đãi, hoặc kỳ điều chỉnh tới. */
export function nextRateChange(loan: Loan, today: string): string | null {
  const ms = milestones(loan, 1, today).filter((m) => m.kind === 'promo_end' || m.kind === 'reset')
  const after = ms.filter((m) => m.date >= today).sort((a, b) => a.date.localeCompare(b.date))
  return after[0]?.date ?? null
}

/**
 * Tiền trả theo tháng trong `months` tháng tới (tính cả tháng này).
 * base: lãi hiện tại hoặc theo công thức. stress: từ lần lãi có thể đổi tiếp theo, lãi cao hơn `delta` điểm.
 */
export function forecast(loans: Loan[], today: string, months = 6, delta = 2): MonthForecast[] {
  const ymStart = today.slice(0, 7)
  const yms: string[] = []
  for (let i = 0; i < months; i++) yms.push(addMonths(`${ymStart}-01`, i).slice(0, 7))
  const out: MonthForecast[] = yms.map((ym) => ({ ym, base: 0, stress: 0, partial: false }))
  for (const loan of loans.filter((l) => isTrackable(l, today))) {
    const base = loanNow(loan, today)
    const stress = loanNow(loan, today, delta)
    const change = nextRateChange(loan, today)
    for (const f of out) {
      for (let i = 0; i < base.rows.length; i++) {
        const r = base.rows[i]
        if (r.date.slice(0, 7) !== f.ym || r.date < today) continue
        if (base.unknown.has(r.k)) {
          f.partial = true
          continue
        }
        f.base += r.payment
        const stressed = r.phase === 'float' && change != null && r.date > change
        f.stress += stressed ? stress.rows[i].payment : r.payment
      }
    }
  }
  return out
}

export interface NextPayment {
  loanId: string
  name: string
  date: string
  /** null khi kỳ đó chưa biết lãi. */
  amount: number | null
  /** Tổng người dùng đã ghi trả cho kỳ này (0 nếu chưa ghi). */
  recorded: number
}

export interface Overview {
  count: number
  tracked: number
  /** Tổng dư nợ ước tính (giả định đã trả đủ, đúng hạn các kỳ trước). */
  balance: number
  /** Kỳ trả tới của từng khoản, xếp theo ngày. Không cộng các ngày khác nhau thành một số. */
  nextPayments: NextPayment[]
  /** Tổng tiền phải trả trong 30 ngày tới, chỉ các kỳ đã biết số tiền. */
  due30: number
  /** Có kỳ trong 30 ngày tới chưa biết số tiền. */
  due30Partial: boolean
  states: Record<string, number>
}

export function overview(loans: Loan[], today: string): Overview {
  const active = loans.filter((l) => !l.settled)
  const states: Record<string, number> = {}
  let balance = 0
  let tracked = 0
  const nextPayments: NextPayment[] = []
  let due30 = 0
  let due30Partial = false
  const end = addDays(today, 30)
  for (const l of active) {
    const s = loanState(l, today)
    states[s] = (states[s] ?? 0) + 1
    if (!isTrackable(l, today)) continue
    tracked++
    const n = loanNow(l, today)
    balance += n.balance
    if (n.next) {
      const k = n.next.k
      const recorded = (l.payments ?? []).filter((p) => p.k === k).reduce((t, p) => t + p.amount, 0)
      nextPayments.push({ loanId: l.id, name: l.name, date: n.next.date, amount: n.unknown.has(k) ? null : n.next.payment, recorded })
    }
    for (const r of n.rows) {
      if (r.date < today || r.date > end) continue
      if (n.unknown.has(r.k)) due30Partial = true
      else due30 += r.payment
    }
  }
  nextPayments.sort((a, b) => a.date.localeCompare(b.date))
  return { count: active.length, tracked, balance, nextPayments, due30, due30Partial, states }
}

/** Tiền trả nợ cao nhất trong 12 tháng tới của mọi khoản vay đang chạy. */
export function peakDebt12(loans: Loan[], today: string): { peak: number; partial: boolean } {
  const f = forecast(loans, today, 12, 0)
  return { peak: f.reduce((m, x) => Math.max(m, x.base), 0), partial: f.some((x) => x.partial) }
}

/** Khoảng tăng tiền trả khi hết ưu đãi, để giải thích trên tổng quan. */
export function promoJump(loan: Loan, today: string): { date: string; before: number; after: number; afterRate: number; fromLog: boolean } | null {
  if (loanState(loan, today) !== 'promo') return null
  const n = loanNow(loan, today)
  const pm = promoMonths(loan)
  const before = n.rows[pm - 1]
  const after = n.rows[pm]
  if (!before || !after || n.unknown.has(after.k)) return null
  return { date: addMonths(loan.disbursedOn, pm), before: before.payment, after: after.payment, afterRate: after.rate, fromLog: after.src === 'log' }
}

/**
 * Kỳ sớm nhất mà sau đó việc trả bớt gốc hay chuyển ngân hàng có thể diễn ra: ngay sau kỳ trả tới.
 * Không lùi về kỳ đã qua (kể cả khi chưa tới kỳ trả đầu tiên), vì lãi đã chạy từ kỳ trước tới hôm nay vẫn phải trả.
 * Giới hạn ở kỳ cuối; bằng termMonths nghĩa là không còn gì để so.
 */
export function nextActionPeriod(loan: Pick<Loan, 'disbursedOn' | 'termMonths'>, today: string): number {
  return Math.min(periodsDue(loan, today) + 1, loan.termMonths)
}

export interface PaidStatus {
  /** Số kỳ đã tới hạn tính tới hôm nay. */
  due: number
  /** Trong các kỳ đã tới hạn: số kỳ người dùng đã ghi trả đủ, trả một phần, qua hạn chưa ghi, và chưa theo dõi. */
  paid: number
  partial: number
  overdue: number
  notTracked: number
  /** Người dùng đã ghi ít nhất một lần trả. */
  tracking: boolean
}

/**
 * Tách "số kỳ đã tới hạn" với "số kỳ đã ghi trả". Dư nợ Floaty hiện là dư nợ theo lịch (giả định trả đủ mọi kỳ tới hạn);
 * trạng thái này cho biết giả định đó đã được người dùng xác nhận tới đâu.
 */
export function paidStatus(loan: Loan, today: string): PaidStatus {
  const n = loanNow(loan, today)
  const due = periodsDue(loan, today)
  const pays = periodPays(loan, n.rows, n.unknown, today).filter((p) => p.k <= due)
  const c = (st: string) => pays.filter((p) => p.status === st).length
  return {
    due,
    paid: c('paid') + c('recorded'),
    partial: c('partial'),
    overdue: c('overdue'),
    notTracked: c('not_tracked'),
    tracking: loan.payments.length > 0,
  }
}

/** Một câu nói rõ dư nợ theo lịch dựa trên giả định nào, theo những gì người dùng đã ghi. */
export function paidAssumption(s: PaidStatus): string {
  if (s.due === 0) return 'Chưa tới kỳ trả đầu tiên, nên dư nợ bằng số tiền vay.'
  if (!s.tracking) return `Đã tới hạn ${s.due} kỳ. Bạn chưa ghi lần trả nào, nên Floaty đang giả định cả ${s.due} kỳ đều đã trả đủ, đúng hạn.`
  const parts = [`Đã tới hạn ${s.due} kỳ, bạn ghi trả đủ ${s.paid} kỳ`]
  if (s.partial) parts.push(`${s.partial} kỳ trả một phần`)
  if (s.overdue) parts.push(`${s.overdue} kỳ qua hạn chưa ghi`)
  if (s.notTracked) parts.push(`${s.notTracked} kỳ trước khi bắt đầu ghi`)
  const tail = s.partial || s.overdue ? ' Dư nợ thật có thể cao hơn số theo lịch, cộng thêm lãi phạt nếu hợp đồng có.' : ''
  if (s.due === 0) return 'The first payment isn\'t due yet, so the balance equals the loan amount.'
  if (!s.tracking) return `${s.due === 1 ? '1 payment has' : `${s.due} payments have`} fallen due. You haven\'t logged any, so Floaty assumes ${s.due === 1 ? 'it was' : `all ${s.due} were`} paid in full and on time.`
  const parts = [`${s.due === 1 ? '1 payment has' : `${s.due} payments have`} fallen due; you logged ${s.paid} as paid in full`]
  if (s.partial) parts.push(`${s.partial} partly paid`)
  if (s.overdue) parts.push(`${s.overdue} past due and not logged`)
  if (s.notTracked) parts.push(`${s.notTracked} before you started logging`)
  const tail = s.partial || s.overdue ? ' Your real balance may be higher than scheduled, plus penalty interest if your contract has it.' : ''
  return parts.join(', ') + '.' + tail
}

/**
 * Câu tóm tắt cho tổng quan: dư nợ đang hiện dựa trên giả định trả đủ tới đâu.
 * Trả về một câu chung và danh sách khoản vay có kỳ qua hạn hoặc trả thiếu theo những gì người dùng ghi.
 */
export function householdPaidNote(loans: Loan[], today: string): { text: string; issues: { loanId: string; name: string; text: string }[] } {
  const tracked = loans.filter((l) => !l.settled && isTrackable(l, today))
  const st = tracked.map((l) => ({ l, s: paidStatus(l, today) }))
  const withDue = st.filter((x) => x.s.due > 0)
  const untracked = withDue.filter((x) => !x.s.tracking)
  const issues = st
    .filter((x) => x.s.overdue + x.s.partial > 0)
    .map((x) => ({
      loanId: x.l.id,
      name: x.l.name,
      text: [x.s.overdue ? `${x.s.overdue} kỳ qua hạn chưa ghi trả` : '', x.s.partial ? `${x.s.partial} kỳ trả một phần` : ''].filter(Boolean).join(', '),
    }))
  let text: string
  if (withDue.length === 0) text = 'Chưa tới kỳ trả đầu tiên, nên dư nợ bằng số tiền vay.'
  else if (untracked.length === withDue.length) text = 'Dư nợ theo lịch, giả định bạn đã trả đủ mọi kỳ tới hạn. Bạn chưa ghi lần trả nào nên Floaty chưa kiểm được điều này.'
  else if (untracked.length) text = `Dư nợ theo lịch. ${untracked.length} khoản vay chưa ghi lần trả nào, Floaty đang giả định đã trả đủ.`
  else text = 'Dư nợ theo lịch, đối chiếu với các lần trả bạn đã ghi.'
  return { text, issues }
}
      text: [x.s.overdue ? `${x.s.overdue} past-due ${x.s.overdue === 1 ? 'payment' : 'payments'} not logged` : '', x.s.partial ? `${x.s.partial} partly paid` : ''].filter(Boolean).join(', '),
    }))
  let text: string
  if (withDue.length === 0) text = 'The first payment isn\'t due yet, so the balance equals the loan amount.'
  else if (untracked.length === withDue.length) text = 'Scheduled balance, assuming every payment due so far was paid in full. You haven\'t logged any payments, so Floaty can\'t check this yet.'
  else if (untracked.length) text = `Scheduled balance. ${plural(untracked.length, 'loan has', 'loans have')} no logged payments; Floaty assumes ${untracked.length === 1 ? 'it was' : 'they were'} paid in full.`
  else text = 'Scheduled balance, checked against the payments you logged.'
  return { text, issues }
}

export interface BankBalanceCheck {
  amount: number
  asOf: string
  /** Dư nợ theo lịch vào cùng ngày (sau các kỳ đã tới hạn tới ngày đó). */
  scheduled: number
  diff: number
  /** Lệch quá 0,5% hoặc 500.000 đ (mốc Floaty tự đặt để nhắc, không phải quy định). */
  off: boolean
}

/** So dư nợ ngân hàng báo với dư nợ theo lịch cùng ngày. Không sửa lịch: chỉ báo chênh lệch. */
export function bankBalanceCheck(loan: Loan, today: string): BankBalanceCheck | null {
  const b = loan.bankBalance
  if (!b) return null
  const n = loanNow(loan, b.asOf <= today ? b.asOf : today)
  const diff = b.amount - n.balance
  return { amount: b.amount, asOf: b.asOf, scheduled: n.balance, diff, off: Math.abs(diff) > Math.max(500_000, n.balance * 0.005) }
}

export function bankBalanceNote(c: BankBalanceCheck): string {
  const d = money(Math.abs(c.diff))
  if (!c.off)
    return `Your bank reported a balance of ${money(c.amount)} on ${fmtVN(c.asOf)}, close to the scheduled balance (${d} ${c.diff >= 0 ? 'higher' : 'lower'}).`
  return `Your bank reported a balance of ${money(c.amount)} on ${fmtVN(c.asOf)}, ${d} ${c.diff > 0 ? 'higher' : 'lower'} than the scheduled balance. ${
    c.diff > 0
      ? 'There may be a short or late payment, or a rate change, that you haven\'t logged.'
      : 'You may have prepaid some principal, or the bank calculates differently.'
  } Comparisons and simulations still use the schedule, so they are off by about this much.`
}
