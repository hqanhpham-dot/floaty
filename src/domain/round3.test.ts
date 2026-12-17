import { describe, expect, it } from 'vitest'
import { compare, schedule, type CompareInput } from './calc'
import { addMonths } from './dates'
import { belowFloor, floatAssumptions, rateSourceOf } from './assumptions'
import { loanNow, nextActionPeriod, paidAssumption, paidStatus } from './forecast'
import { testLoans } from './fixtures'
import { whatIf, type WhatIfInput } from './whatif'
import type { Loan, PaymentRecord } from './types'

// Vòng 3 (14/12/2026): P0 về độ tin cậy. Không đổi công thức tính lãi; chỉ đổi mốc bắt đầu so và cách nói giả định.
const [home0, car0] = testLoans('2026-12-10')
const home: Loan = home0
const car: Loan = { ...car0, fields: { ...car0.fields, otherCloseFees: 'confirmed' } }
// Khoản vay mới giải ngân 01/12/2026: hôm nay 14/12 chưa tới kỳ trả đầu tiên (01/01/2027).
const fresh: Loan = { ...home, id: 'moi', disbursedOn: '2026-12-01', payments: [], rateLog: [] }
const T = '2026-12-14'

const pay = (k: number, amount: number, paidOn: string): PaymentRecord => ({ id: `p${k}-${paidOn}`, k, paidOn, amount, principal: null, interest: null, fees: null, recordedAt: paidOn })

describe('mốc bắt đầu so: không lùi về kỳ đã qua', () => {
  it('chưa tới kỳ trả đầu tiên: so từ ngay sau kỳ 1, không phải từ ngày giải ngân', () => {
    expect(nextActionPeriod(fresh, T)).toBe(1)
  })
  it('đang giữa kỳ: mốc là kỳ trả tới', () => {
    // home giải ngân 15/01/2025; tới 14/12/2026 đã tới hạn 22 kỳ (kỳ 22 ngày 15/11/2026).
    expect(nextActionPeriod(home, T)).toBe(23)
    expect(addMonths(home.disbursedOn, 23)).toBe('2026-12-15')
  })
  it('đúng ngày tới hạn: kỳ hôm nay coi như tới hạn, mốc là kỳ sau', () => {
    expect(nextActionPeriod(home, '2026-12-15')).toBe(24)
  })
  it('chỉ còn kỳ cuối: mốc bằng thời hạn vay và so báo không còn gì để so', () => {
    const at = nextActionPeriod(home, addMonths(home.disbursedOn, 239))
    expect(at).toBe(240)
    const r = compare(home, { atPeriod: at, floatRate: 13, partialAmount: 0, newLoan: null })
    expect(r.ok).toBe(false)
  })
  it('so từ mốc mới: dư nợ lúc bắt đầu là dư nợ sau kỳ trả tới, các kỳ trước không cộng vào', () => {
    const at = nextActionPeriod(fresh, T)
    const r = compare(fresh, { atPeriod: at, floatRate: 13, partialAmount: 0, newLoan: null })
    if (!r.ok) throw new Error(r.missing.join())
    const rows = schedule(fresh, { floatRate: 13 })
    expect(r.balance).toBe(rows[0].closing)
    expect(r.keep.nextDate).toBe(rows[1].date)
    // Gốc các kỳ còn lại đúng bằng dư nợ lúc bắt đầu.
    expect(r.keep.cost - r.keep.interest - r.keep.insurance).toBe(r.balance)
  })
})

describe('trả thêm một lần: không cho chọn kỳ đã qua', () => {
  const inp: WhatIfInput = { floatRate: 13, rateDelta: 0, monthly: 0, once: 100_000_000, onceAfter: 22, startAfter: 22, mode: 'lower_payment' }
  it('kỳ đã tới hạn (22) bị từ chối', () => {
    expect(whatIf(home, T, inp).ok).toBe(false)
  })
  it('kỳ trả tới (23) được nhận, và tổng tiền có cả khoản trả thêm và phí', () => {
    const r = whatIf(home, T, { ...inp, onceAfter: 23 })
    if (!r.ok) throw new Error(r.errors.join())
    expect(r.plan.extra).toBe(100_000_000)
    expect(r.plan.fees).toBeGreaterThan(0)
    expect(r.plan.total).toBeGreaterThan(r.plan.extra)
  })
  it('chưa tới kỳ đầu: sớm nhất là sau kỳ 1', () => {
    expect(whatIf(fresh, T, { ...inp, onceAfter: 0, startAfter: 0 }).ok).toBe(false)
    expect(whatIf(fresh, T, { ...inp, onceAfter: 1, startAfter: 0 }).ok).toBe(true)
  })
})

describe('kỳ đến hạn và kỳ đã trả là hai chuyện khác nhau', () => {
  it('chưa ghi lần trả nào: nói rõ đang giả định đã trả đủ', () => {
    const s = paidStatus(home, T)
    expect(s).toMatchObject({ due: 22, paid: 0, tracking: false })
    expect(paidAssumption(s)).toContain('giả định cả 22 kỳ')
  })
  it('chưa tới kỳ đầu: dư nợ bằng số tiền vay', () => {
    expect(paidAssumption(paidStatus(fresh, T))).toContain('Chưa tới kỳ trả đầu tiên')
    expect(paidAssumption(s)).toContain('assumes all 22')
  })
  it('chưa tới kỳ đầu: dư nợ bằng số tiền vay', () => {
    expect(paidAssumption(paidStatus(fresh, T))).toContain('first payment isn\'t due yet')
  })
  it('ghi trả đủ, trả thiếu và bỏ sót: đếm riêng từng loại và cảnh báo dư nợ thật có thể cao hơn', () => {
    const rows = loanNow(home, T).rows
    const l: Loan = { ...home, payments: [pay(20, rows[19].payment, '2026-09-15'), pay(21, 1_000_000, '2026-10-15')] }
    const s = paidStatus(l, T)
    expect(s).toMatchObject({ due: 22, paid: 1, partial: 1, overdue: 1, notTracked: 19, tracking: true })
    const t = paidAssumption(s)
    expect(t).toContain('1 kỳ trả một phần')
    expect(t).toContain('1 kỳ qua hạn chưa ghi')
    expect(t).toContain('có thể cao hơn')
    expect(t).toContain('1 partly paid')
    expect(t).toContain('1 past due and not logged')
    expect(t).toContain('may be higher')
  })
})

describe('tổng chi phí: bảo hiểm, phí, ca biên', () => {
  const base: CompareInput = { atPeriod: 6, floatRate: 16, partialAmount: 0, newLoan: null }
  it('trả bớt hết dư nợ: cộng phí trả trước và phí tất toán, không còn bảo hiểm', () => {
    const r = compare(car, { ...base, partialAmount: 10_000_000_000 })
    if (!r.ok || !r.partial) throw new Error('không so được')
    expect(r.partial.amount).toBe(r.balance)
    expect(r.partial.insurance).toBe(0)
    expect(r.partial.cost).toBe(r.partial.amount + r.partial.fee + r.partial.closeFees)
    expect(r.partial.cashNeeded).toBe(r.partial.cost)
  })
  it('chuyển ngân hàng: tổng = phí trả trước + phí tất toán + phí mới + gốc lãi mới + bảo hiểm mới', () => {
    const r = compare(car, { ...base, newLoan: { promo: [{ months: 12, rate: 9 }], floatRate: 12, fees: 5_000_000, termMonths: 60, insurancePerYear: 2_000_000 } })
    if (!r.ok || !r.refinance) throw new Error('không so được')
    const f = r.refinance
    expect(f.insurance).toBe(2_000_000 * 5)
    const rowsSum = f.cost - f.prepayFee - f.otherCloseFees - f.newFees - f.insurance
    // Phần còn lại là gốc + lãi của khoản mới: gốc đúng bằng dư nợ chuyển sang.
    expect(rowsSum - f.interest).toBe(r.balance)
  })
  it('chưa kiểm bảo hiểm: không âm thầm tính là 0 mà liệt kê là chưa cộng', () => {
    const l: Loan = { ...car, fields: { ...car.fields, insurance: 'ai' } }
    const r = compare(l, base)
    if (!r.ok) throw new Error(r.missing.join())
    expect(r.notCounted.join()).toContain('bảo hiểm')
    expect(r.notCounted.join()).toContain('insurance')
  })
  it('khoản vay mới chưa nhập bảo hiểm: liệt kê là chưa cộng', () => {
    const r = compare(car, { ...base, newLoan: { promo: [], floatRate: 12, fees: 0, termMonths: 60, insurancePerYear: null } })
    if (!r.ok) throw new Error(r.missing.join())
    expect(r.notCounted.join()).toContain('khoản vay mới')
    expect(r.notCounted.join()).toContain('new loan')
  })
})

describe('giả định về lãi thả nổi được nói rõ', () => {
  it('mức người dùng tự sửa thì ghi là mức nhập để thử', () => {
    expect(rateSourceOf(14, { rate: 12, source: 'log', effectiveOn: '2027-01-15' })?.source).toBe('input')
    expect(rateSourceOf(12, { rate: 12, source: 'log', effectiveOn: '2027-01-15' })?.source).toBe('log')
  })
  it('nói rõ giữ cố định, chu kỳ điều chỉnh và lãi sàn', () => {
    const a = floatAssumptions(home, { rate: 12.5, source: 'formula' }).join(' ')
    expect(a).toContain('cố định tới hết hạn')
    expect(a).toContain('mỗi 3 tháng')
    expect(a).toContain('không có lãi sàn')
  })
  it('mức thử thấp hơn lãi sàn: cảnh báo', () => {
    const l: Loan = { ...home, floorRate: 11, fields: { ...home.fields, floorRate: 'confirmed' } }
    expect(belowFloor(l, 10)).toContain('lãi sàn')
    expect(belowFloor(l, 12)).toBeNull()
    expect(floatAssumptions(l, { rate: 10, source: 'input' }).join(' ')).toContain('thấp hơn lãi sàn')
  })
  it('chưa kiểm chu kỳ điều chỉnh: không bịa số tháng', () => {
    const l: Loan = { ...home, fields: { ...home.fields, resetEveryMonths: 'ai' } }
    expect(floatAssumptions(l, { rate: 12, source: 'input' }).join(' ')).toContain('bạn chưa kiểm')
    expect(a).toContain('fixed to the end of the term')
    expect(a).toContain('every 3 months')
    expect(a).toContain('no floor rate')
  })
  it('mức thử thấp hơn lãi sàn: cảnh báo', () => {
    const l: Loan = { ...home, floorRate: 11, fields: { ...home.fields, floorRate: 'confirmed' } }
    expect(belowFloor(l, 10)).toContain('floor')
    expect(belowFloor(l, 12)).toBeNull()
    expect(floatAssumptions(l, { rate: 10, source: 'input' }).join(' ')).toContain('below the 11% floor rate')
  })
  it('chưa kiểm chu kỳ điều chỉnh: không bịa số tháng', () => {
    const l: Loan = { ...home, fields: { ...home.fields, resetEveryMonths: 'ai' } }
    expect(floatAssumptions(l, { rate: 12, source: 'input' }).join(' ')).toContain('not checked yet')
  })
})

describe('kịch bản dùng mức lãi đã ghi cho kỳ đã qua', () => {
  it('kỳ thả nổi đã qua giữ mức đã ghi, kỳ từ hôm nay dùng mức thử', async () => {
    const { scenario } = await import('./calc')
    const loan: Loan = {
      ...home,
      disbursedOn: '2024-01-10',
      termMonths: 60,
      promo: [{ months: 6, rate: 7 }],
      rateLog: [{ effectiveOn: '2024-07-10', rate: 11, baseRate: null, recordedAt: '2024-07-01', payment: null }],
    }
    const today = '2026-12-14'
    const withPast = scenario(loan, 15, { rateLog: loan.rateLog, today })
    const plain = scenario(loan, 15)
    // Có kỳ đã qua với 11% thay vì 15%, nên tổng lãi thấp hơn
    expect(withPast.totalInterest).toBeLessThan(plain.totalInterest)
    const rows = schedule(loan, { floatRate: 15, rateLog: loan.rateLog, logBefore: today })
    expect(rows[6].rate).toBe(11)
    const i = rows.findIndex((r) => r.date > today)
    // Kỳ đang chạy bắt đầu trước hôm nay nên vẫn là mức đã ghi; kỳ sau bắt đầu từ hôm nay trở đi mới dùng mức thử.
    expect(rows[i].rate).toBe(11)
    expect(rows[i + 1].rate).toBe(15)
    // Không có lần ghi nào thì như cũ
    expect(scenario({ ...loan, rateLog: [] }, 15, { rateLog: [], today }).totalInterest).toBe(plain.totalInterest)
  })
})

describe('dư nợ ngân hàng báo', () => {
  it('so với dư nợ theo lịch cùng ngày, chỉ báo lệch, không đổi lịch', async () => {
    const { bankBalanceCheck, bankBalanceNote } = await import('./forecast')
    expect(bankBalanceCheck(home, T)).toBeNull()
    const sched = loanNow(home, '2026-12-01').balance
    const near = bankBalanceCheck({ ...home, bankBalance: { amount: sched + 100_000, asOf: '2026-12-01' } }, T)!
    expect(near.scheduled).toBe(sched)
    expect(near.off).toBe(false)
    const far = bankBalanceCheck({ ...home, bankBalance: { amount: sched + 30_000_000, asOf: '2026-12-01' } }, T)!
    expect(far.off).toBe(true)
    expect(bankBalanceNote(far)).toMatch(/higher than the scheduled balance/)
    // Lịch không đổi
    expect(loanNow({ ...home, bankBalance: { amount: 1, asOf: '2026-12-01' } }, T).balance).toBe(loanNow(home, T).balance)
  })
})
