import { describe, expect, it } from 'vitest'
import { currentFloatRate, forecast, loanNow, overview, planningFloatRate, upcomingRate } from './forecast'
import { testLoans } from './fixtures'
import type { Loan } from './types'

// Sprint 1: lãi theo ngày áp dụng (P0-3), kỳ trả tới theo ngày (P0-6), kỳ chưa biết lãi (P0-7).
const [home, car] = testLoans('2026-12-10')

describe('lãi đang áp dụng', () => {
  const l: Loan = {
    ...car,
    rateLog: [
      { effectiveOn: '2027-06-01', rate: 15, baseRate: null, recordedAt: '2026-12-01' },
      { effectiveOn: '2026-11-20', rate: 13, baseRate: null, recordedAt: '2026-11-21' },
    ],
  }
  it('mức ghi cho ngày trong tương lai không phải lãi hiện tại', () => {
    expect(currentFloatRate(l, '2026-12-10')).toMatchObject({ rate: 13, source: 'log', effectiveOn: '2026-11-20' })
    expect(currentFloatRate(l, '2027-06-01')!.rate).toBe(15)
    expect(upcomingRate(l, '2026-12-10')).toEqual({ rate: 15, effectiveOn: '2027-06-01', fromOffer: false })
  })
  it('lịch dùng mức tương lai từ đúng kỳ của nó', () => {
    const n = loanNow(l, '2026-12-10')
    expect(n.rows.find((r) => r.k === 14)!.rate).toBe(13)
    // Kỳ 19 bắt đầu 20/5/2027, trước ngày áp dụng; kỳ 20 bắt đầu 20/6/2027.
    expect(n.rows.find((r) => r.k === 19)!.rate).toBe(13)
    expect(n.rows.find((r) => r.k === 20)!.rate).toBe(15)
  })
  it('chỉ có mức ghi tương lai và không có công thức: chưa có lãi hiện tại', () => {
    const x: Loan = { ...l, rateLog: [l.rateLog[0]], fields: { ...l.fields, baseRate: 'empty' } }
    expect(currentFloatRate(x, '2026-12-10')).toBeNull()
  })
})

describe('kỳ chưa biết lãi', () => {
  const noRate: Loan = { ...home, rateLog: [], fields: { ...home.fields, baseRate: 'empty', margin: 'empty' } }
  it('các kỳ sau ưu đãi bị đánh dấu chưa biết, không được cộng', () => {
    const n = loanNow(noRate, '2026-12-10')
    expect(n.floatUnknown).toBe(true)
    expect(n.unknown.has(25)).toBe(true)
    expect(n.unknown.has(24)).toBe(false)
    const f = forecast([noRate], '2026-12-10', 6, 2)
    expect(f.find((m) => m.ym === '2027-02')!.partial).toBe(true)
    expect(f.find((m) => m.ym === '2027-02')!.base).toBe(0)
  })
  it('trả góp đều: sau một kỳ chưa biết thì các kỳ sau cũng chưa biết', () => {
    const x: Loan = {
      ...noRate,
      method: 'annuity',
      rateLog: [{ effectiveOn: '2027-07-15', rate: 12, baseRate: null, recordedAt: '2026-12-01' }],
    }
    const n = loanNow(x, '2026-12-10')
    const k = n.rows.find((r) => r.src === 'log')!.k
    expect(n.unknown.has(k)).toBe(true)
  })
  it('gốc đều: kỳ có mức ghi thì biết, dù kỳ trước chưa biết', () => {
    const x: Loan = { ...noRate, rateLog: [{ effectiveOn: '2027-07-15', rate: 12, baseRate: null, recordedAt: '2026-12-01' }] }
    const n = loanNow(x, '2026-12-10')
    expect(n.unknown.has(25)).toBe(true)
    expect(n.unknown.has(31)).toBe(false)
  })
})

describe('tổng quan: kỳ trả tới', () => {
  it('xếp theo ngày, chỉ cộng các kỳ trong 30 ngày tới', () => {
    const T = '2026-12-10'
    const o = overview([home, car], T)
    expect(o.nextPayments.map((p) => p.date)).toEqual(['2026-12-15', '2026-12-20'])
    expect(o.due30).toBe(o.nextPayments.reduce((s, p) => s + (p.amount ?? 0), 0))
    const later = overview([home, car], '2026-12-16')
    // Từ 16/12: xe 20/12 và nhà 15/01 đều trong 30 ngày.
    expect(later.nextPayments.map((p) => p.date)).toEqual(['2026-12-20', '2027-01-15'])
  })
  it('kỳ chưa biết lãi hiện "chưa biết", không thành 0', () => {
    const x: Loan = { ...home, disbursedOn: '2024-12-15', rateLog: [], fields: { ...home.fields, baseRate: 'empty', margin: 'empty' } }
    const o = overview([x], '2026-12-20')
    expect(o.nextPayments[0].amount).toBeNull()
    expect(o.due30Partial).toBe(true)
    expect(o.due30).toBe(0)
  })
})

describe('quỹ dự phòng', async () => {
  const { emergencyMonths } = await import('./health')
  it('tách số tháng chỉ trả nợ và số tháng gồm cả chi tiêu thiết yếu', () => {
    const h = { income: 40e6, living: 15e6, otherFixed: 5e6, otherDebt: 0, debtPeak: 10e6, partial: false, obligations: 10e6 }
    const m = emergencyMonths(60e6, h)
    expect(m.debtOnly).toBe(6)
    expect(m.withEssentials).toBe(2)
  })
})

describe('lãi để tính thử khi còn ưu đãi', () => {
  it('mẫu chị Hà: còn ưu đãi, đã ghi 12% từ 15/01/2027 thì các màn thử dùng 12%', async () => {
    const { sampleLoans } = await import('./samples')
    const ha = sampleLoans('2026-12-14T00:00:00Z').find((x) => x.id === 'mau-nha')!
    expect(currentFloatRate(ha, '2026-12-14')).toBeNull()
    expect(planningFloatRate(ha, '2026-12-14')).toMatchObject({ rate: 12, source: 'log', effectiveOn: '2027-01-15' })
  })
  it('đã có lãi hiện tại thì giữ lãi hiện tại', () => {
    const l: Loan = { ...car, rateLog: [{ effectiveOn: '2026-11-20', rate: 13, baseRate: null, recordedAt: '2026-11-21' }] }
    expect(planningFloatRate(l, '2026-12-10')!.rate).toBe(13)
  })
})
