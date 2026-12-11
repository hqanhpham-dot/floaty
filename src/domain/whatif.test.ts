import { describe, expect, it } from 'vitest'
import { schedule } from './calc'
import { testLoans } from './fixtures'
import type { Loan } from './types'
import { whatIf, type WhatIfInput } from './whatif'

// Sprint 3: trả thêm gốc. Số tính tay trên khoản 12 triệu, 3 kỳ, 10%/năm, giải ngân 15/1/2026, phí trả trước năm 1 là 3%.
const [home] = testLoans('2026-12-10')
const small: Loan = { ...home, principal: 12_000_000, termMonths: 3, disbursedOn: '2026-01-15', promo: [], baseRate: 10, margin: 0, rateLog: [] }

describe('trả thêm gốc trong lịch', () => {
  it('rút ngắn kỳ hạn: giữ gốc mỗi kỳ, xong sớm 1 kỳ', () => {
    const rows = schedule(small, { extras: [{ afterPeriod: 1, amount: 4_000_000 }], extraMode: 'shorter_term' })
    expect(rows.map((r) => r.principal)).toEqual([4_000_000, 4_000_000])
    expect(rows.map((r) => r.interest)).toEqual([101_918, 30_685])
    expect(rows[0]).toMatchObject({ prepay: 4_000_000, fee: 120_000 })
    expect(rows.at(-1)!.closing).toBe(0)
  })
  it('giảm tiền mỗi kỳ: giữ kỳ hạn, chia lại gốc', () => {
    const rows = schedule(small, { extras: [{ afterPeriod: 1, amount: 4_000_000 }], extraMode: 'lower_payment' })
    expect(rows.map((r) => r.principal)).toEqual([4_000_000, 2_000_000, 2_000_000])
    expect(rows.map((r) => r.interest)).toEqual([101_918, 30_685, 16_986])
  })
  it('không có trả thêm thì lịch y như cũ', () => {
    expect(schedule(home, { floatRate: 13, extras: [] })).toEqual(schedule(home, { floatRate: 13 }))
  })
  it('trả đều, rút ngắn kỳ hạn: tiền mỗi kỳ giữ nguyên, dư nợ về 0 sớm hơn', () => {
    const l: Loan = { ...home, method: 'annuity', principal: 600_000_000, termMonths: 120, promo: [{ months: 12, rate: 8 }], rateLog: [] }
    const base = schedule(l, { floatRate: 12 })
    const rows = schedule(l, { floatRate: 12, extras: [{ afterPeriod: 24, amount: 100_000_000 }], extraMode: 'shorter_term' })
    expect(rows.length).toBeLessThan(base.length)
    expect(Math.abs(rows[30].payment - base[30].payment)).toBeLessThan(base[30].payment * 0.02)
    expect(rows.at(-1)!.closing).toBe(0)
  })
})

describe('mô phỏng trả thêm', () => {
  const T = '2026-12-10'
  const inp: WhatIfInput = { floatRate: 13, rateDelta: 0, monthly: 0, once: 0, onceAfter: 24, startAfter: 23, mode: 'shorter_term' }
  it('không trả thêm thì không tiết kiệm gì', () => {
    const r = whatIf(home, T, inp)
    if (!r.ok) throw new Error(r.errors.join())
    expect(r.interestSaved).toBe(0)
    expect(r.monthsSaved).toBe(0)
    expect(r.from).toBe(22)
  })
  it('trả thêm 5 triệu mỗi tháng: bớt lãi, xong sớm hơn, có phí', () => {
    const r = whatIf(home, T, { ...inp, monthly: 5_000_000 })
    if (!r.ok) throw new Error(r.errors.join())
    expect(r.interestSaved).toBeGreaterThan(0)
    expect(r.monthsSaved).toBeGreaterThan(0)
    expect(r.plan.fees).toBeGreaterThan(0)
    expect(r.plan.extra).toBeGreaterThan(0)
  })
  it('giảm tiền mỗi kỳ: không xong sớm hơn nhưng vẫn bớt lãi', () => {
    const r = whatIf(home, T, { ...inp, once: 200_000_000, mode: 'lower_payment' })
    if (!r.ok) throw new Error(r.errors.join())
    expect(r.monthsSaved).toBe(0)
    expect(r.interestSaved).toBeGreaterThan(0)
  })
  it('lãi tăng thêm làm tổng lãi tăng', () => {
    const a = whatIf(home, T, inp)
    const b = whatIf(home, T, { ...inp, rateDelta: 2 })
    if (!a.ok || !b.ok) throw new Error('lỗi')
    expect(b.base.interest).toBeGreaterThan(a.base.interest)
  })
  it('từ chối đầu vào vô lý', () => {
    expect(whatIf(home, T, { ...inp, floatRate: -1 }).ok).toBe(false)
    expect(whatIf(home, T, { ...inp, monthly: -5 }).ok).toBe(false)
    expect(whatIf(home, T, { ...inp, once: 1e6, onceAfter: 5 }).ok).toBe(false)
  })
})
