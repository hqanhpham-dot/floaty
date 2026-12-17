import { describe, expect, it } from 'vitest'
import { offerToLoan, reanchorOfferRates } from './offers'
import { annuityPayment, schedule } from './calc'
import { blankOffer, emptySaved, readImport } from './store'
import { testLoans } from './fixtures'

describe('chuyển gói vay thành khoản vay', () => {
  const base = blankOffer('2026-12-12', {
    bank: 'Ngân hàng X',
    principal: 1_000_000_000,
    termMonths: 240,
    method: 'annuity',
    promo: [{ months: 12, rate: 8 }],
    afterRate: 12,
    insurancePerYear: 5_000_000,
    upfrontFees: 3_000_000,
  })
  const o = {
    ...base,
    sources: { ...base.sources, principal: 'contract', termMonths: 'contract', method: 'contract', promo: 'contract', afterRate: 'bank', insurancePerYear: 'bank', upfrontFees: 'self' },
  } as typeof base

  it('giữ lãi sau ưu đãi ngân hàng báo, bảo hiểm và chi phí một lần', () => {
    const l = offerToLoan(o, 'home', '2026-12-12', 'x')
    expect(l.principal).toBe(1_000_000_000)
    expect(l.fields.promo).toBe('confirmed')
    expect(l.sources.promo).toBe('contract')
    expect(l.insurance.annualPremium).toBe(5_000_000)
    expect(l.fields.insurance).toBe('confirmed')
    expect(l.sources.insurance).toBe('bank')
    expect(l.upfrontFees).toBe(3_000_000)
    expect(l.rateLog).toEqual([{ effectiveOn: '2027-12-12', rate: 12, baseRate: null, recordedAt: 'x', payment: null, origin: 'offer' }])
  })

  it('ô chưa biết vẫn để trống', () => {
    const l = offerToLoan(o, 'home', '2026-12-12')
    expect(l.fields.baseRate).not.toBe('confirmed')
    expect(l.fields.floorRate).not.toBe('confirmed')
    expect(l.fields.prepayFees).not.toBe('confirmed')
  })

  it('có lãi cơ sở và biên độ thì không thêm mức ngân hàng báo vào lịch sử', () => {
    const f = { ...o, baseRate: 6, margin: 3.5, sources: { ...o.sources, baseRate: 'contract', margin: 'contract' } } as typeof o
    expect(offerToLoan(f, 'home', '2026-12-12').rateLog).toEqual([])
  })

  it('đổi ngày giải ngân thì mức gói vay chào dời theo ngày hết ưu đãi', () => {
    const l = offerToLoan(o, 'home', '2026-12-12', 'x')
    const m = reanchorOfferRates({ ...l, disbursedOn: '2027-02-01' })
    expect(m.rateLog[0].effectiveOn).toBe('2028-02-01')
  })
})

describe('kiểm cách tính: trả đều, lãi theo ngày thực tế', () => {
  it('khoản 1 tỷ, 20 năm, 10%/năm: tiền trả mỗi kỳ ~9,65 triệu, gốc trả đủ, kỳ cuối gánh phần lãi ngày năm nhuận', () => {
    expect(Math.round(annuityPayment(1_000_000_000, 10 / 1200, 240))).toBe(9_650_216)
    const loan = { ...testLoans('2026-12-12T00:00:00Z')[0], principal: 1_000_000_000, termMonths: 240, method: 'annuity' as const, promo: [], baseRate: 10, margin: 0, floorRate: null, rateLog: [] }
    const rows = schedule(loan, { floatRate: 10 })
    expect(rows.length).toBe(240)
    const principalPaid = rows.reduce((s, r) => s + r.principal, 0)
    expect(Math.abs(principalPaid - 1_000_000_000)).toBeLessThan(2)
    // Kỳ 31 ngày có lãi cao hơn kỳ 28 ngày, nên gốc trả trong kỳ thay đổi theo độ dài tháng.
    const pays = rows.slice(0, -1).map((r) => r.payment)
    expect(Math.max(...pays) - Math.min(...pays)).toBeLessThan(2)
    // 20 năm có 5 năm nhuận: thêm 5 ngày lãi so với tính theo tháng, dồn vào kỳ cuối (~10,93 triệu).
    const last = rows[rows.length - 1].payment
    expect(last - 9_650_216).toBeGreaterThan(0)
    expect(last - 9_650_216).toBeLessThan(1_500_000)
    // Tổng lãi chỉ lệch ~0,1% so với công thức trả đều theo tháng.
    const interest = rows.reduce((s, r) => s + r.interest, 0)
    const monthly = 9_650_216.2 * 240 - 1_000_000_000
    expect(Math.abs(interest - monthly) / monthly).toBeLessThan(0.002)
  })
})

describe('nhập file sao lưu', () => {
  const good = () => ({ ...emptySaved(), loans: testLoans('2026-12-12T00:00:00Z') })

  it('nhận file hợp lệ', () => {
    expect(readImport(JSON.stringify(good())).ok).toBe(true)
  })
  it('không nhận file không phải JSON của Floaty', () => {
    expect(readImport('abc')).toEqual({ ok: false, reason: 'format' })
    expect(readImport('{"x":1}')).toEqual({ ok: false, reason: 'format' })
  })
  it.each([
    ['số tiền âm', { principal: -1 }],
    ['lãi 400%', { baseRate: 400 }],
    ['thời hạn lẻ', { termMonths: 12.5 }],
    ['ngày sai', { disbursedOn: '15/01/2025' }],
    ['lãi ưu đãi không phải số', { promo: [{ months: 12, rate: 'abc' }] }],
  ])('không nhận %s', (_, patch) => {
    const d = good()
    d.loans[0] = { ...d.loans[0], ...(patch as object) }
    const r = readImport(JSON.stringify(d))
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.reason).toBe('values')
  })
})

import { actualVsEstimate, periodPays } from './payments'
import { loanActions } from './actions'
import { loanNow } from './forecast'

describe('so tiền đã trả với ước tính', () => {
  const loan = testLoans('2026-12-12T00:00:00Z')[0]
  const today = '2026-12-12'
  it('chỉ báo các kỳ lệch đáng kể, và báo khi lãi sao kê khác lãi ước tính', () => {
    const n = loanNow(loan, today)
    const [r1, r2, r3] = n.rows
    const l = {
      ...loan,
      payments: [
        { id: 'a', k: 1, paidOn: r1.date, amount: r1.payment, principal: null, interest: null, fees: null, recordedAt: 'x' },
        { id: 'b', k: 2, paidOn: r2.date, amount: r2.payment + 500, principal: null, interest: null, fees: null, recordedAt: 'x' },
        { id: 'c', k: 3, paidOn: r3.date, amount: r3.payment + 2_000_000, principal: r3.principal, interest: r3.interest + 2_000_000, fees: null, recordedAt: 'x' },
      ],
    }
    const ave = actualVsEstimate(periodPays(l, n.rows, n.unknown, today), n.rows)
    expect(ave.periods).toBe(3)
    expect(ave.flagged.map((x) => x.k)).toEqual([3])
    expect(ave.interestFlagged.map((x) => x.k)).toEqual([3])
  })
  it('nhắc kiểm tra tháng này cho tới khi bạn bấm xong', () => {
    const a = loanActions(loan, today).filter((x) => x.id.includes('checkin'))
    expect(a.length).toBe(1)
    expect(loanActions({ ...loan, lastCheckIn: today }, today).some((x) => x.id.includes('checkin'))).toBe(false)
  })
})
