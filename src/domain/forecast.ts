/**
 * Dự báo tiền trả theo tháng cho cả hộ, và các số liệu chung (dư nợ, tiền trả kỳ tới).
 * Chỉ dùng ô đã xác nhận. Khoản vay chưa biết lãi sau ưu đãi thì phần đó được đánh dấu "chưa biết", không đoán.
 */
import { addMonths } from './dates'
import { floatingRate, periodsDue, promoMonths, schedule, type Row } from './calc'
import { canFormula, canSchedule, isConfirmed, loanState } from './fields'
import { milestones } from './milestones'
import type { Loan } from './types'

export interface CurrentRate {
  rate: number
  source: 'log' | 'formula'
}

/** Lãi sau ưu đãi đang dùng để tính: mức người dùng ghi gần nhất, nếu không thì theo công thức đã xác nhận. */
export function currentFloatRate(loan: Loan): CurrentRate | null {
  const last = loan.rateLog.at(-1)
  if (last) return { rate: last.rate, source: 'log' }
  if (canFormula(loan)) return { rate: floatingRate(loan), source: 'formula' }
  return null
}

/** Khoản vay đang chạy và đủ dữ liệu để lập lịch trả nợ. */
export function isTrackable(loan: Loan, today: string): boolean {
  const s = loanState(loan, today)
  return canSchedule(loan) && isConfirmed(loan, 'disbursedOn') && (s === 'promo' || s === 'floating')
}

export interface LoanNow {
  balance: number
  next: Row | null
  rows: Row[]
  /** true nếu các kỳ sau ưu đãi chưa biết lãi. */
  floatUnknown: boolean
}

/** Dư nợ hiện tại và kỳ trả tới. Khi chưa biết lãi sau ưu đãi, các kỳ thả nổi bị đánh dấu chưa biết. */
export function loanNow(loan: Loan, today: string, delta = 0): LoanNow {
  const cr = currentFloatRate(loan)
  const rows = schedule(loan, { floatRate: (cr?.rate ?? 0) + delta })
  const due = periodsDue(loan, today)
  const balance = due === 0 ? loan.principal : (rows[due - 1]?.closing ?? 0)
  return { balance, next: rows[due] ?? null, rows, floatUnknown: !cr }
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
        if (r.phase === 'float' && base.floatUnknown) {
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

export interface Overview {
  count: number
  tracked: number
  balance: number
  nextMonthly: number
  states: Record<string, number>
}

export function overview(loans: Loan[], today: string): Overview {
  const active = loans.filter((l) => !l.settled)
  const states: Record<string, number> = {}
  let balance = 0
  let nextMonthly = 0
  let tracked = 0
  for (const l of active) {
    const s = loanState(l, today)
    states[s] = (states[s] ?? 0) + 1
    if (!isTrackable(l, today)) continue
    tracked++
    const n = loanNow(l, today)
    balance += n.balance
    if (n.next && !(n.next.phase === 'float' && n.floatUnknown)) nextMonthly += n.next.payment
  }
  return { count: active.length, tracked, balance, nextMonthly, states }
}

/** Tiền trả nợ cao nhất trong 12 tháng tới của mọi khoản vay đang chạy. */
export function peakDebt12(loans: Loan[], today: string): { peak: number; partial: boolean } {
  const f = forecast(loans, today, 12, 0)
  return { peak: f.reduce((m, x) => Math.max(m, x.base), 0), partial: f.some((x) => x.partial) }
}

/** Khoảng tăng tiền trả khi hết ưu đãi, để giải thích trên tổng quan. */
export function promoJump(loan: Loan, today: string): { date: string; before: number; after: number } | null {
  if (loanState(loan, today) !== 'promo') return null
  const cr = currentFloatRate(loan)
  if (!cr) return null
  const rows = schedule(loan, { floatRate: cr.rate })
  const pm = promoMonths(loan)
  const before = rows[pm - 1]
  const after = rows[pm]
  if (!before || !after) return null
  return { date: addMonths(loan.disbursedOn, pm), before: before.payment, after: after.payment }
}
