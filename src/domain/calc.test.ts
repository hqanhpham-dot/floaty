import { describe, expect, it } from 'vitest'
import { addMonths, daysBetween } from './dates'
import { annuityPayment, checkRate, compare, feePct, floatingRate, periodsDue, scenario, schedule, summarize } from './calc'
import { loanState } from './fields'
import { milestones, toICS } from './milestones'
import { testLoans as sampleLoans } from './fixtures'
import { parseAmount, parseRate } from './format'
import type { Loan } from './types'

const [home, car] = sampleLoans('2026-12-10')

function loan(over: Partial<Loan>): Loan {
  return { ...home, ...over }
}

describe('ngày', () => {
  it('cộng tháng giữ ngày, lùi về cuối tháng khi cần', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28')
    expect(addMonths('2024-01-31', 1)).toBe('2024-02-29')
    expect(addMonths('2026-11-15', 2)).toBe('2027-01-15')
    expect(daysBetween('2026-01-15', '2026-02-15')).toBe(31)
  })
})

describe('ca 1: gốc đều, tính tay', () => {
  // 12 triệu, 3 kỳ, 10%/năm, giải ngân 15/1/2026.
  // Kỳ 1: 31 ngày, 12.000.000 × 10% × 31/365 = 101.917,8 -> 101.918
  // Kỳ 2: 28 ngày,  8.000.000 × 10% × 28/365 =  61.369,9 ->  61.370
  // Kỳ 3: 31 ngày,  4.000.000 × 10% × 31/365 =  33.972,6 ->  33.973
  const l = loan({ principal: 12_000_000, termMonths: 3, disbursedOn: '2026-01-15', promo: [], baseRate: 10, margin: 0 })
  const rows = schedule(l)
  it('lãi từng kỳ khớp số tính tay', () => {
    expect(rows.map((r) => r.interest)).toEqual([101_918, 61_370, 33_973])
    expect(rows.map((r) => r.principal)).toEqual([4_000_000, 4_000_000, 4_000_000])
    expect(rows.at(-1)!.closing).toBe(0)
  })
})

describe('ca 2: khoản vay mua nhà mẫu', () => {
  const rows = schedule(home, { floatRate: 13 })
  it('trả hết gốc, 240 kỳ', () => {
    expect(rows).toHaveLength(240)
    expect(rows.reduce((s, r) => s + r.principal, 0)).toBe(1_500_000_000)
    expect(rows.at(-1)!.closing).toBe(0)
  })
  it('kỳ 1 khoảng 18,5 triệu, kỳ 25 là kỳ thả nổi đầu tiên', () => {
    expect(Math.abs(rows[0].payment - 18_500_000)).toBeLessThan(400_000)
    const s = summarize(rows)
    expect(s.firstFloat!.k).toBe(25)
    expect(s.firstFloat!.rate).toBe(13)
    // 6.250.000 gốc + 1,35 tỷ × 13% × số ngày/365, kỳ 25 có 31 ngày
    expect(s.firstFloat!.interest).toBe(Math.round((1_350_000_000 * 13 * 31) / 36500))
  })
  it('lãi cao hơn thì tổng lãi cao hơn', () => {
    expect(scenario(home, 16).totalInterest).toBeGreaterThan(scenario(home, 13).totalInterest)
  })
})

describe('ca 3: trả đều', () => {
  const l = loan({ principal: 600_000_000, termMonths: 60, method: 'annuity', promo: [], baseRate: 12, margin: 0 })
  const rows = schedule(l)
  it('tiền trả gần bằng công thức niên kim và trả hết nợ', () => {
    const pmt = annuityPayment(600_000_000, 0.01, 60)
    expect(Math.abs(rows[5].payment - pmt)).toBeLessThan(pmt * 0.02)
    expect(rows.at(-1)!.closing).toBe(0)
    expect(rows.reduce((s, r) => s + r.principal, 0)).toBe(600_000_000)
  })
  it('tính lại tiền trả khi hết ưu đãi', () => {
    const r2 = schedule({ ...l, promo: [{ months: 12, rate: 8 }] })
    expect(r2[12].payment).toBeGreaterThan(r2[11].payment)
  })
})

describe('ca 4: ưu đãi nhiều bậc', () => {
  const l = loan({ promo: [{ months: 12, rate: 9.5 }, { months: 6, rate: 10 }], baseRate: 9, margin: 3.5 })
  const rows = schedule(l)
  it('đổi lãi đúng kỳ', () => {
    expect(rows[11].rate).toBe(9.5)
    expect(rows[12].rate).toBe(10)
    expect(rows[17].rate).toBe(10)
    expect(rows[18].rate).toBe(12.5)
  })
})

describe('ca 5: lãi sàn', () => {
  it('không thấp hơn lãi sàn', () => {
    expect(floatingRate(loan({ baseRate: 6, margin: 3, floorRate: 11 }))).toBe(11)
    expect(floatingRate(loan({ baseRate: 9, margin: 3.5, floorRate: 11 }))).toBe(12.5)
    expect(floatingRate(loan({ baseRate: 9, margin: 3.5, floorRate: null }))).toBe(12.5)
  })
})

describe('ca 6: bảo hiểm vay xe', () => {
  it('tự mua bảo hiểm thì cộng biên độ', () => {
    expect(floatingRate(car)).toBe(13)
    const outside = { ...car, insurance: { ...car.insurance, viaBank: false } }
    expect(floatingRate(outside)).toBe(16)
  })
  it('tổng phí bảo hiểm theo nhánh', () => {
    expect(scenario(car, 13).insuranceTotal).toBe(15_000_000 * 7)
    expect(scenario({ ...car, insurance: { ...car.insurance, viaBank: false } }, 16).insuranceTotal).toBe(10_000_000 * 7)
  })
  it('kỳ 13 của xe mẫu khoảng 14,8 triệu ở 13%', () => {
    const r = summarize(schedule(car)).firstFloat!
    expect(r.k).toBe(13)
    expect(Math.abs(r.payment - 14_833_333)).toBeLessThan(300_000)
  })
})

describe('ca 7: phí trả trước theo năm', () => {
  it('chọn đúng bậc', () => {
    expect(feePct(home, 1)).toBe(3)
    expect(feePct(home, 24)).toBe(3)
    expect(feePct(home, 25)).toBe(2)
    expect(feePct(home, 61)).toBe(1)
    expect(feePct({ prepayFees: [] }, 5)).toBe(0)
  })
})

describe('ca 8: trả bớt giữa kỳ', () => {
  const rows = schedule(home, { floatRate: 13, prepay: { afterPeriod: 24, amount: 300_000_000 } })
  it('tính phí theo năm của kỳ kế tiếp và giảm tiền trả', () => {
    const r24 = rows.find((r) => r.k === 24)!
    expect(r24.prepay).toBe(300_000_000)
    expect(r24.fee).toBe(6_000_000) // năm 3: 2%
    const keep = schedule(home, { floatRate: 13 })
    expect(rows[24].payment).toBeLessThan(keep[24].payment)
    expect(rows.at(-1)!.closing).toBe(0)
  })
})

describe('ca 9: so lựa chọn', () => {
  it('đủ ô thì so được ba hướng', () => {
    const r = compare(home, {
      atPeriod: 24,
      floatRate: 13,
      partialAmount: 300_000_000,
      newLoan: { promo: [{ months: 12, rate: 8 }], floatRate: 12, fees: 5_000_000, termMonths: 216 },
    })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.balance).toBe(1_350_000_000)
    expect(r.refinance!.prepayFee).toBe(27_000_000)
    expect(r.refinance!.cashNeeded).toBe(1_350_000_000 + 27_000_000 + 5_000_000)
    expect(r.partial!.fee).toBe(6_000_000)
    expect(r.partial!.cost).toBeLessThan(r.keep.cost)
  })
  it('thiếu phí thì báo chưa đủ để so', () => {
    const r = compare(car, { atPeriod: 13, floatRate: 13, partialAmount: 0, newLoan: null })
    expect(r.ok).toBe(false)
    if (r.ok) return
    expect(r.missing).toContain('Phí khác khi tất toán')
  })
  it('khoản vay mới thiếu điều kiện thì báo thiếu', () => {
    const r = compare(home, { atPeriod: 24, floatRate: 13, partialAmount: 0, newLoan: { promo: [], floatRate: 0, fees: 0, termMonths: 216 } })
    expect(r.ok).toBe(false)
  })
})

describe('ca 10: kiểm lãi ngân hàng báo', () => {
  it('khớp trong 0,05 điểm', () => {
    expect(checkRate(car, 13).match).toBe(true)
    expect(checkRate(car, 13.05).match).toBe(true)
    expect(checkRate(car, 13.2).match).toBe(false)
    expect(checkRate(car, 13.9, 9.9).match).toBe(true)
  })
})

describe('ca 11: trạng thái và mốc', () => {
  it('trạng thái theo ngày', () => {
    expect(loanState(home, '2026-12-10')).toBe('promo')
    expect(loanState(home, '2027-01-15')).toBe('floating')
    expect(loanState(car, '2026-12-10')).toBe('floating')
    expect(loanState({ ...home, disbursedOn: '2027-03-01' }, '2026-12-10')).toBe('unsigned')
    expect(loanState({ ...home, fields: { ...home.fields, promo: 'ai' } }, '2026-12-10')).toBe('draft')
  })
  it('mốc hết ưu đãi, điều chỉnh, phí giảm bậc', () => {
    const ms = milestones(home)
    expect(ms[0]).toMatchObject({ date: '2027-01-15', kind: 'promo_end' })
    expect(ms.filter((m) => m.kind === 'reset').map((m) => m.date)).toEqual(['2027-04-15', '2027-07-15', '2027-10-15', '2028-01-15'])
    expect(ms.some((m) => m.kind === 'fee_step' && m.date === '2027-01-15')).toBe(true)
    expect(ms.at(-1)!.date).toBe('2045-01-15')
  })
  it('ô chưa xác nhận thì không tạo mốc', () => {
    expect(milestones({ ...home, fields: { ...home.fields, disbursedOn: 'ai' } })).toEqual([])
  })
  it('file lịch có nhắc 60/30/7 ngày', () => {
    const ics = toICS(home, milestones(home), new Date('2026-12-10T00:00:00Z'))
    expect(ics).toContain('DTSTART;VALUE=DATE:20270115')
    expect(ics).toContain('TRIGGER:-P60D')
    expect(ics).toContain('TRIGGER:-P7D')
  })
  it('đếm kỳ đã tới hạn', () => {
    expect(periodsDue(home, '2026-12-10')).toBe(22)
    expect(periodsDue(home, '2027-01-15')).toBe(24)
  })
})

describe('ca 12: đọc số người dùng gõ', () => {
  it('nhiều cách viết', () => {
    expect(parseAmount('1.500.000.000')).toBe(1_500_000_000)
    expect(parseAmount('1,5 tỷ')).toBe(1_500_000_000)
    expect(parseAmount('18,5tr')).toBe(18_500_000)
    expect(parseAmount('700 triệu')).toBe(700_000_000)
    expect(parseAmount('abc')).toBeNull()
    expect(parseRate('9,8')).toBe(9.8)
    expect(parseRate('13.5%')).toBe(13.5)
  })
})
