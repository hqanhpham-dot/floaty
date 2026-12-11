import { describe, expect, it } from 'vitest'
import { addMonths } from './dates'
import { compare, insuranceLeft, schedule, type CompareInput } from './calc'
import { testLoans } from './fixtures'
import type { Loan } from './types'

// Sprint 1 (P0-1, P0-2, P0-4): so các lựa chọn bắt đầu đúng kỳ, chặn lãi vô lý, tính cả bảo hiểm.
const [home, car0] = testLoans('2026-12-10')
// Bản xe trong dữ liệu thử để trống "phí khác khi tất toán"; ở đây coi như đã xác nhận là 0 để so được.
const car: Loan = { ...car0, fields: { ...car0.fields, otherCloseFees: 'confirmed' } }
const base: CompareInput = { atPeriod: 0, floatRate: 13, partialAmount: 0, newLoan: null }

function ok(l: Loan, inp: Partial<CompareInput>) {
  const r = compare(l, { ...base, ...inp })
  if (!r.ok) throw new Error('thiếu: ' + r.missing.join(', '))
  return r
}

describe('so sánh: kỳ bắt đầu', () => {
  it('chưa tới kỳ trả đầu tiên: so từ kỳ 1, dư nợ = số tiền vay', () => {
    const r = ok(home, { atPeriod: 0 })
    expect(r.balance).toBe(home.principal)
    expect(r.startDate).toBe(home.disbursedOn)
    expect(r.keep.nextDate).toBe(addMonths(home.disbursedOn, 1))
    const first = schedule(home, { floatRate: 13 })[0]
    expect(r.keep.nextPayment).toBe(first.payment)
    // Không bỏ sót kỳ 1: tổng gốc của các kỳ còn lại bằng toàn bộ tiền vay.
    expect(r.keep.cost - r.keep.interest - r.keep.insurance).toBe(home.principal)
  })

  it('đã trả 1 kỳ: so từ kỳ 2, dư nợ đã trừ gốc kỳ 1', () => {
    const r = ok(home, { atPeriod: 1 })
    expect(r.balance).toBe(home.principal - home.principal / 240)
    expect(r.keep.nextDate).toBe(addMonths(home.disbursedOn, 2))
  })

  it('đang ưu đãi: kỳ tới vẫn dùng lãi ưu đãi', () => {
    const r = ok(car, { atPeriod: 5, floatRate: 16 })
    const row6 = schedule(car, { floatRate: 16 }).find((x) => x.k === 6)!
    expect(row6.rate).toBe(8.2)
    expect(r.keep.nextPayment).toBe(row6.payment)
  })

  it('đã hết ưu đãi: các kỳ từ lúc so dùng lãi giả định', () => {
    const at = 13
    const r = ok(car, { atPeriod: at, floatRate: 16 })
    const rows = schedule(car, { floatRate: 16, rateLog: car.rateLog, logBefore: addMonths(car.disbursedOn, at) })
    expect(rows.find((x) => x.k === 14)!.rate).toBe(16)
    expect(r.keep.nextPayment).toBe(rows.find((x) => x.k === 14)!.payment)
  })

  it('gần đáo hạn: chỉ còn kỳ cuối', () => {
    const r = ok(car, { atPeriod: 83, partialAmount: 1e12 })
    expect(r.keep.nextDate).toBe(addMonths(car.disbursedOn, 84))
    expect(r.keep.cost - r.keep.interest - r.keep.insurance).toBe(r.balance)
    expect(r.partial!.amount).toBe(r.balance)
  })

  it('đã hết kỳ hạn thì không so', () => {
    const r = compare(car, { ...base, atPeriod: 84 })
    expect(r.ok).toBe(false)
  })
})

describe('so sánh: lãi giả định phải hợp lệ', () => {
  for (const bad of [-5, 41, Number.NaN]) {
    it(`từ chối lãi ${bad}`, () => {
      const r = compare(home, { ...base, floatRate: bad })
      expect(r.ok).toBe(false)
    })
  }
  it('từ chối lãi khoản vay mới quá 40%', () => {
    const r = compare(home, { ...base, newLoan: { promo: [], floatRate: 45, fees: 0, termMonths: 120 } })
    expect(r.ok).toBe(false)
  })
})

describe('so sánh: trả bớt gốc', () => {
  it('trả bớt ngay từ đầu (kỳ 0) tính phí năm 1', () => {
    const r = ok(home, { atPeriod: 0, partialAmount: 100_000_000 })
    expect(r.partial!.fee).toBe(3_000_000)
    expect(r.partial!.cashNeeded).toBe(103_000_000)
    expect(r.partial!.nextDate).toBe(addMonths(home.disbursedOn, 1))
    expect(r.partial!.cost).toBeLessThan(r.keep.cost)
  })

  it('trả bớt sau kỳ 24 tính phí năm 3', () => {
    const r = ok(home, { atPeriod: 24, partialAmount: 100_000_000 })
    expect(r.partial!.fee).toBe(2_000_000)
  })

  it('trả hết thì cộng phí tất toán khác và thôi đóng bảo hiểm', () => {
    const l: Loan = { ...car, otherCloseFees: 2_000_000, fields: { ...car.fields, otherCloseFees: 'confirmed' } }
    const r = ok(l, { atPeriod: 13, partialAmount: 1e12 })
    expect(r.partial!.closeFees).toBe(2_000_000)
    expect(r.partial!.insurance).toBe(0)
    expect(r.partial!.nextDate).toBeNull()
  })
})

describe('so sánh: chuyển ngân hàng', () => {
  const nl = { promo: [{ months: 12, rate: 7 }], floatRate: 11, fees: 5_000_000, termMonths: 120 }

  it('phí trả trước hạn theo năm của kỳ kế tiếp', () => {
    const r = ok(home, { atPeriod: 12, newLoan: nl })
    // Kỳ 13 thuộc năm 2: phí 3%.
    expect(r.refinance!.prepayFee).toBe(Math.round(r.balance * 0.03))
    expect(r.refinance!.cashNeeded).toBe(r.balance + r.refinance!.prepayFee + 5_000_000)
  })

  it('chưa nhập bảo hiểm khoản mới thì ghi rõ là chưa tính', () => {
    const r = ok(home, { newLoan: nl })
    expect(r.notCounted.some((x) => x.includes('khoản vay mới'))).toBe(true)
    const r2 = ok(home, { newLoan: { ...nl, insurancePerYear: 5_000_000 } })
    expect(r2.refinance!.insurance).toBe(50_000_000)
    expect(r2.refinance!.cost - r.refinance!.cost).toBe(50_000_000)
  })
})

describe('bảo hiểm còn phải đóng', () => {
  it('xe 7 năm, 15 triệu/năm qua ngân hàng', () => {
    expect(insuranceLeft(car, 0)).toBe(90_000_000)
    expect(insuranceLeft(car, 13)).toBe(75_000_000)
    expect(insuranceLeft({ ...car, insurance: { ...car.insurance, viaBank: false } }, 0)).toBe(60_000_000)
  })
  it('được cộng vào tổng khi giữ khoản vay', () => {
    const r = ok(car, { atPeriod: 13 })
    expect(r.keep.insurance).toBe(75_000_000)
  })
  it('chưa xác nhận thì không đoán, ghi là chưa tính', () => {
    const l: Loan = { ...car, fields: { ...car.fields, insurance: 'empty' } }
    expect(insuranceLeft(l, 0)).toBeNull()
    expect(ok(l, {}).notCounted.some((x) => x.includes('bảo hiểm'))).toBe(true)
  })
})

describe('lãi theo ngày áp dụng', () => {
  // Trả góp đều, hết ưu đãi sau 6 kỳ, giải ngân 15/1/2026.
  const l: Loan = {
    ...home,
    method: 'annuity',
    principal: 120_000_000,
    termMonths: 24,
    disbursedOn: '2026-01-15',
    promo: [{ months: 6, rate: 8 }],
    rateLog: [
      { effectiveOn: '2026-07-15', rate: 12, baseRate: null, recordedAt: '2026-07-16' },
      { effectiveOn: '2027-01-15', rate: 14, baseRate: null, recordedAt: '2027-01-16' },
    ],
  }
  const rows = schedule(l, { floatRate: 10, rateLog: l.rateLog })

  it('mỗi kỳ dùng mức ghi gần nhất đã có hiệu lực lúc kỳ bắt đầu', () => {
    expect(rows.find((r) => r.k === 6)!.src).toBe('promo')
    expect(rows.find((r) => r.k === 7)).toMatchObject({ rate: 12, src: 'log' })
    expect(rows.find((r) => r.k === 12)).toMatchObject({ rate: 12, src: 'log' })
    expect(rows.find((r) => r.k === 13)).toMatchObject({ rate: 14, src: 'log' })
  })

  it('mức ghi sau không ghi đè các kỳ trước', () => {
    const only12 = schedule(l, { floatRate: 10, rateLog: [l.rateLog[0]] })
    expect(rows.filter((r) => r.k <= 12).map((r) => r.interest)).toEqual(only12.filter((r) => r.k <= 12).map((r) => r.interest))
  })

  it('trước mốc so thì theo lịch sử, từ mốc so thì theo lãi giả định', () => {
    const r = schedule(l, { floatRate: 10, rateLog: l.rateLog, logBefore: '2026-10-15' })
    expect(r.find((x) => x.k === 9)).toMatchObject({ rate: 12, src: 'log' })
    expect(r.find((x) => x.k === 10)).toMatchObject({ rate: 10, src: 'given' })
  })

  it('cộng thêm điểm khi thử lãi tăng', () => {
    const r = schedule(l, { floatRate: 10, rateLog: l.rateLog, floatDelta: 2 })
    expect(r.find((x) => x.k === 7)!.rate).toBe(14)
    expect(r.find((x) => x.k === 3)!.rate).toBe(8)
  })

  it('dư nợ về 0 ở kỳ cuối', () => {
    expect(rows.at(-1)!.closing).toBe(0)
  })
})
