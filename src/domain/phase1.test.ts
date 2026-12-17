import { describe, expect, it } from 'vitest'
import { allActions, lastRateChangeOn, loanActions } from './actions'
import { compareOffers, missingFor, offerResult } from './offers'
import { forecast, loanNow, overview } from './forecast'
import { affordability, cashSafety, dataQuality, feeRisk, household, rateRisk } from './health'
import { appendHistory, diffLoan } from './history'
import { metrics } from './events'
import { testLoans as sampleLoans, testOffers as sampleOffers, testProfile as sampleProfile } from './fixtures'
import { blankProfile, migrate } from './store'
import { BANNED_PHRASES } from './format'
import type { Loan } from './types'

const T = '2026-12-10'
const [home, car] = sampleLoans(T)
const loans = [home, car]
const prof = sampleProfile()

describe('di chuyển dữ liệu bản 1', () => {
  it('thêm thu chi, nguồn, lịch sử', () => {
    const v1 = { version: 1, loans: [{ ...home, sources: undefined, history: undefined }] }
    const d = migrate(v1)!
    expect(d.version).toBe(2)
    expect(d.profile.monthlyIncome).toBe(65_000_000)
    expect(d.loans[0].sources.margin).toBe('contract')
    expect(d.loans[0].history).toEqual([])
    expect(d.offers).toEqual([])
  })
  it('từ chối dữ liệu hỏng', () => {
    expect(migrate({ version: 3, loans: [] })).toBeNull()
    expect(migrate({ version: 2, loans: [{ id: 1 }] })).toBeNull()
  })
})

describe('tổng quan', () => {
  it('dư nợ và tiền trả kỳ tới của hai khoản mẫu', () => {
    const o = overview(loans, T)
    expect(o.count).toBe(2)
    expect(o.tracked).toBe(2)
    expect(Math.abs(o.balance - (1_362_500_000 + 600_000_000))).toBeLessThan(10)
    // Sprint 1 (P0-6): kỳ tới của từng khoản giữ riêng ngày, không cộng thành một số.
    expect(o.nextPayments.map((p) => p.amount)).toEqual(
      [loanNow(home, T).next!, loanNow(car, T).next!].sort((a, b) => a.date.localeCompare(b.date)).map((r) => r.payment),
    )
  })
  it('khoản nháp không cộng vào', () => {
    const draft = { ...home, id: 'x', fields: { ...home.fields, promo: 'ai' as const } }
    expect(overview([draft], T).tracked).toBe(0)
  })
})

describe('dự báo 6 tháng', () => {
  const f = forecast(loans, T)
  it('6 tháng, bắt đầu từ tháng này', () => {
    expect(f.map((x) => x.ym)).toEqual(['2026-12', '2027-01', '2027-02', '2027-03', '2027-04', '2027-05'])
    expect(f.every((x) => !x.partial)).toBe(true)
  })
  it('tháng 2/2027 nhà đã thả nổi: kịch bản +2 điểm cao hơn', () => {
    expect(f[2].stress).toBeGreaterThan(f[2].base)
    expect(f[0].stress).toBe(f[0].base)
  })
  it('thiếu công thức thì đánh dấu chưa biết, không đoán', () => {
    const noFormula = { ...home, rateLog: [], fields: { ...home.fields, margin: 'empty' as const } }
    const g = forecast([noFormula], T)
    expect(g[2].partial).toBe(true)
    expect(g[0].partial).toBe(false)
  })
})

describe('việc cần làm', () => {
  it('sắp hết ưu đãi: 36 ngày là cần chú ý, 26 ngày là cao', () => {
    expect(loanActions(home, T).find((a) => a.id.endsWith('promo'))!.level).toBe('watch')
    expect(loanActions(home, '2026-12-20').find((a) => a.id.endsWith('promo'))!.level).toBe('high')
  })
  it('phí trả trước sắp giảm từ 3% xuống 2%', () => {
    const a = loanActions(home, T).find((x) => x.id.includes('fee-'))!
    expect(a.reason).toContain('3%')
    expect(a.reason).toContain('2%')
  })
  it('qua kỳ điều chỉnh mà chưa ghi lãi thì nhắc ghi lãi', () => {
    expect(lastRateChangeOn(car, '2027-03-01')).toBe('2027-02-20')
    expect(loanActions(car, T).some((a) => a.id.endsWith('confirm-rate'))).toBe(false)
    expect(loanActions(car, '2027-03-01').some((a) => a.id.endsWith('confirm-rate'))).toBe(true)
  })
  it('sắp xếp theo mức độ', () => {
    const a = allActions(loans, '2026-12-20')
    expect(a[0].level).toBe('high')
  })
})

describe('sức khoẻ', () => {
  const h = household(loans, prof, T)
  it('khả năng chi trả có lý do bằng số', () => {
    const c = affordability(h)
    expect(h.debtPeak).toBeGreaterThan(30_000_000)
    expect(c.level).toBe('high')
    expect(c.reason).toMatch(/\d+% of income/)
  })
  it('thiếu thu nhập thì chưa đủ dữ liệu', () => {
    expect(affordability(household(loans, blankProfile(), T)).level).toBe('unknown')
    expect(cashSafety(household(loans, blankProfile(), T), blankProfile()).level).toBe('unknown')
  })
  it('dòng tiền còn ít thì cần chú ý, có số tháng dự phòng', () => {
    const c = cashSafety(h, prof)
    expect(c.level).toBe('watch')
    expect(c.reason).toContain('months')
  })
  it('rủi ro lãi: nhà sắp hết ưu đãi cao, xe đang thả nổi thấp', () => {
    expect(rateRisk(home, T).level).toBe('high')
    expect(rateRisk(car, T).level).toBe('good')
  })
  it('thiếu biên độ thì không đánh giá rủi ro lãi', () => {
    const l: Loan = { ...home, fields: { ...home.fields, margin: 'empty' } }
    expect(rateRisk(l, T).level).toBe('unknown')
  })
  it('phí: nhà đang 3%, xe chưa rõ phí tất toán', () => {
    expect(feeRisk(home, T).level).toBe('watch')
    expect(feeRisk(car, T).reason).toContain('Other payoff fees are unknown')
  })
  it('dữ liệu: ô hợp đồng không ghi thì cần chú ý', () => {
    expect(dataQuality(home).level).toBe('watch')
    const full: Loan = { ...home, fields: { ...home.fields, floorRate: 'confirmed' } }
    expect(dataQuality(full).level).toBe('good')
  })
})

describe('so gói vay', () => {
  const offers = sampleOffers(T)
  it('tính đủ các con số', () => {
    const r = offerResult(offers[0])
    expect(r.floatRate).toBe(13)
    expect(r.totalCost).toBe(r.totalInterest + r.fees)
    expect(r.promoInterest + r.afterInterest).toBe(r.totalInterest)
    expect(r.stress.totalCost).toBeGreaterThan(r.totalCost)
    expect(r.notes).toContain('floor rate unknown')
  })
  it('gói B có lãi sàn 11%', () => {
    expect(offerResult(offers[1]).floatRate).toBe(11.6)
  })
  it('so được và nêu đánh đổi, không dùng câu cấm', () => {
    const c = compareOffers(offers)
    expect(c.ok).toBe(true)
    if (!c.ok) return
    expect(c.tradeoffs.length).toBeGreaterThanOrEqual(3)
    const text = c.tradeoffs.join(' ').toLowerCase()
    expect(text).not.toContain('best')
    for (const b of BANNED_PHRASES) expect(text).not.toContain(b)
  })
  it('thiếu ô bắt buộc thì chưa đủ dữ liệu, nêu tên ô', () => {
    const bad = { ...offers[1], sources: { ...offers[1].sources, margin: 'unknown' as const } }
    expect(missingFor(bad).join()).toContain('Post-promo rate')
    const c = compareOffers([offers[0], bad])
    expect(c.ok).toBe(false)
  })
  it('dùng con số lãi sau ưu đãi ngân hàng báo khi chưa tách được biên độ', () => {
    const q = { ...offers[1], afterRate: 11.5, sources: { ...offers[1].sources, margin: 'unknown' as const, baseRate: 'unknown' as const, afterRate: 'bank' as const } }
    expect(missingFor(q)).toEqual([])
    const c = compareOffers([offers[0], q])
    expect(c.ok && c.results[1].floatRate).toBe(11.5)
  })
  it('ưu đãi phủ hết kỳ hạn thì không cần lãi sau ưu đãi', () => {
    const full = { ...offers[1], termMonths: 120, promo: [{ months: 60, rate: 6.5 }, { months: 60, rate: 7.5 }], sources: { ...offers[1].sources, margin: 'unknown' as const, baseRate: 'unknown' as const } }
    expect(missingFor(full)).toEqual([])
  })
  it('một gói thì chưa so', () => {
    expect(compareOffers([offers[0]]).ok).toBe(false)
  })
})

describe('lịch sử và đo lường', () => {
  it('ghi thay đổi và nhận ra ô AI bị sửa', () => {
    const prev: Loan = { ...home, fields: { ...home.fields, margin: 'ai' } }
    const next: Loan = { ...prev, margin: 3.8, fields: { ...prev.fields, margin: 'confirmed' } }
    const d = diffLoan(prev, next, '2026-12-10T10:00:00Z')
    expect(d.aiCorrected).toEqual(['margin'])
    expect(d.entries[0]).toMatchObject({ field: 'margin', to: '3.8%' })
  })
  it('gộp lần gõ liên tiếp', () => {
    const e = (at: string, to: string) => ({ at, field: 'principal', label: 'Số tiền vay', from: 'x', to })
    const h = appendHistory([e('2026-12-10T10:00:00Z', '1 tỷ')], [e('2026-12-10T10:00:30Z', '1,5 tỷ')])
    expect(h).toHaveLength(1)
    expect(h[0].to).toBe('1,5 tỷ')
  })
  it('chỉ số trên máy', () => {
    const now = new Date('2026-12-10T12:00:00Z')
    const own = { ...home, id: 'mine', isSample: false }
    const m = metrics(
      [
        { t: '2026-12-10T10:00:00Z', name: 'app_open' },
        { t: '2026-12-10T10:04:00Z', name: 'first_value' },
        { t: '2026-12-10T10:04:00Z', name: 'scenario_viewed' },
        { t: '2026-12-10T10:05:00Z', name: 'ai_fields_proposed', n: 10 },
        { t: '2026-12-10T10:06:00Z', name: 'ai_field_corrected' },
      ],
      [own],
      now,
    )
    expect(m.activated).toBe(true)
    expect(m.ttfvMinutes).toBe(4)
    expect(m.aiCorrectionRate).toBe(0.1)
    expect(m.northStar).toBe(true)
  })
})
