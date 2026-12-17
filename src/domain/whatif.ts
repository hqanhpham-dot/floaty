/**
 * Mô phỏng trả thêm gốc (Sprint 3). Chỉ là phép tính theo giả định người dùng nhập:
 * lãi sau ưu đãi giữ ở mức đã chọn, các kỳ trước trả đủ và đúng hạn, phí trả trước theo năm của kỳ kế tiếp.
 */
import { periodsDue, schedule, type Row } from './calc'
import type { Loan } from './types'

export interface WhatIfInput {
  /** Lãi giả định sau ưu đãi, %/năm (0–40). */
  floatRate: number
  /** Cộng thêm vào lãi sau ưu đãi, điểm %. */
  rateDelta: number
  /** Trả thêm gốc mỗi kỳ, từ kỳ startAfter + 1. */
  monthly: number
  /** Trả thêm một lần ngay sau kỳ onceAfter (≥ 1). */
  once: number
  onceAfter: number
  /** Bắt đầu trả thêm hằng tháng sau kỳ này. */
  startAfter: number
  mode: 'lower_payment' | 'shorter_term'
}

export interface Outcome {
  interest: number
  fees: number
  extra: number
  /** Tổng tiền chi ra từ kỳ đầu sau mốc so (gốc + lãi + trả thêm + phí). */
  total: number
  lastDate: string | null
  periods: number
  nextPayment: number
}

export interface WhatIfResult {
  ok: true
  base: Outcome
  plan: Outcome
  interestSaved: number
  monthsSaved: number
  /** Kỳ đầu tiên được tính (các kỳ trước coi như đã trả đủ, đúng hạn). */
  from: number
}

export type WhatIfCheck = WhatIfResult | { ok: false; errors: string[] }

function outcome(rows: Row[], from: number): Outcome {
  const rest = rows.filter((r) => r.k > from)
  const interest = rest.reduce((s, r) => s + r.interest, 0)
  const fees = rest.reduce((s, r) => s + r.fee, 0)
  const extra = rest.reduce((s, r) => s + r.prepay, 0)
  return {
    interest,
    fees,
    extra,
    total: rest.reduce((s, r) => s + r.payment + r.prepay + r.fee, 0),
    lastDate: rest.at(-1)?.date ?? null,
    periods: rest.length,
    nextPayment: rest[0]?.payment ?? 0,
  }
}

export function whatIf(loan: Loan, today: string, inp: WhatIfInput): WhatIfCheck {
  const errors: string[] = []
  if (!(inp.floatRate >= 0 && inp.floatRate <= 40)) errors.push('The assumed post-promo rate must be 0–40% a year.')
  if (!(inp.floatRate + inp.rateDelta >= 0 && inp.floatRate + inp.rateDelta <= 40)) errors.push('The rate after adding the increase must be 0–40% a year.')
  if (!(inp.monthly >= 0) || !(inp.once >= 0)) errors.push('Extra payments can\'t be negative.')
  const from = Math.min(periodsDue(loan, today), loan.termMonths)
  if (from >= loan.termMonths) errors.push('Khoản vay đã tới hạn cuối.')
  // Trả thêm sớm nhất là ngay sau kỳ trả tới; kỳ đã qua không trả thêm được nữa.
  const first = from + 1
  if (!(inp.startAfter >= from) || inp.startAfter >= loan.termMonths - 1) errors.push('Thời điểm bắt đầu trả thêm hằng tháng phải sau kỳ đã tới hạn và trước kỳ cuối.')
  if (inp.once > 0 && (!(inp.onceAfter >= first) || inp.onceAfter >= loan.termMonths)) errors.push('Kỳ trả thêm một lần phải từ kỳ ' + first + ' và trước kỳ cuối.')
  if (from >= loan.termMonths) errors.push('The loan has reached its final payment.')
  // Trả thêm sớm nhất là ngay sau kỳ trả tới; kỳ đã qua không trả thêm được nữa.
  const first = from + 1
  if (!(inp.startAfter >= from) || inp.startAfter >= loan.termMonths - 1) errors.push('Monthly extra payments must start after the last payment due and before the final one.')
  if (inp.once > 0 && (!(inp.onceAfter >= first) || inp.onceAfter >= loan.termMonths)) errors.push('A one-off extra payment must be from payment ' + first + ' and before the final one.')
  if (errors.length) return { ok: false, errors }

  const common = { floatRate: inp.floatRate, rateLog: loan.rateLog, floatDelta: inp.rateDelta }
  const extras: { afterPeriod: number; amount: number }[] = []
  if (inp.monthly > 0) for (let k = Math.max(1, inp.startAfter + 1); k < loan.termMonths; k++) extras.push({ afterPeriod: k, amount: inp.monthly })
  if (inp.once > 0) extras.push({ afterPeriod: inp.onceAfter, amount: inp.once })
  const base = outcome(schedule(loan, common), from)
  const plan = outcome(schedule(loan, { ...common, extras, extraMode: inp.mode }), from)
  return {
    ok: true,
    base,
    plan,
    interestSaved: base.interest - plan.interest,
    monthsSaved: base.periods - plan.periods,
    from,
  }
}
