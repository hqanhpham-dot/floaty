import { describe, expect, it } from 'vitest'
import { testLoans } from './fixtures'
import { loanNow } from './forecast'
import { checkPayment, paySummary, periodPays } from './payments'
import { migrate } from './store'
import type { Loan, PaymentRecord } from './types'

// Sprint 3: ghi các lần trả thật. Khoản nhà mẫu: giải ngân 15/1/2025, gốc đều, hôm nay 10/12/2026 (đã tới 22 kỳ).
const T = '2026-12-10'
const [home] = testLoans(T)
const rec = (k: number, amount: number, extra: Partial<PaymentRecord> = {}): PaymentRecord => ({
  id: `p${k}-${amount}`,
  k,
  paidOn: '2026-11-15',
  amount,
  principal: null,
  interest: null,
  fees: null,
  recordedAt: T,
  ...extra,
})

function pays(l: Loan) {
  const n = loanNow(l, T)
  return periodPays(l, n.rows, n.unknown, T)
}

describe('trạng thái từng kỳ', () => {
  it('chưa ghi lần nào: kỳ đã qua là "chưa ghi", không phải quá hạn', () => {
    const p = pays(home)
    expect(p[0].status).toBe('not_tracked')
    expect(p[21].status).toBe('not_tracked')
    expect(p[22].status).toBe('upcoming')
  })
  it('ghi đủ là đã trả, ghi thiếu là trả một phần, bỏ trống sau mốc bắt đầu là quá hạn', () => {
    const n = loanNow(home, T)
    const due20 = n.rows[19].payment
    const l: Loan = { ...home, payments: [rec(20, due20), rec(21, Math.round(due20 / 2))] }
    const p = pays(l)
    expect(p[18].status).toBe('not_tracked')
    expect(p[19].status).toBe('paid')
    expect(p[20].status).toBe('partial')
    expect(p[21].status).toBe('overdue')
    expect(p[22].status).toBe('upcoming')
  })
  it('trả làm hai lần trong một kỳ thì cộng lại', () => {
    const due = loanNow(home, T).rows[21].payment
    const l: Loan = { ...home, payments: [rec(22, due - 5_000_000), { ...rec(22, 5_000_000), id: 'b' }] }
    expect(pays(l)[21]).toMatchObject({ status: 'paid', paid: due })
  })
  it('chênh dưới 1.000 đ do làm tròn vẫn là đã trả', () => {
    const due = loanNow(home, T).rows[21].payment
    expect(pays({ ...home, payments: [rec(22, due - 999)] })[21].status).toBe('paid')
  })
  it('không tự đánh dấu đã trả', () => {
    expect(pays(home).some((p) => p.status === 'paid')).toBe(false)
  })
  it('tóm tắt: tổng đã trả và gốc đã ghi', () => {
    const l: Loan = { ...home, payments: [rec(21, 20e6, { principal: 6.25e6, interest: 13.75e6 }), rec(22, 20e6)] }
    const s = paySummary(l, pays(l))
    expect(s.totalPaid).toBe(40e6)
    expect(s.principalRecorded).toBe(6.25e6)
    expect(s.missingSplit).toBe(1)
    expect(s.start).toBe(21)
  })
})

describe('kiểm bản ghi', () => {
  const ok = { k: 3, paidOn: '2025-04-15', amount: 20e6, principal: null, interest: null, fees: null }
  it('hợp lệ', () => expect(checkPayment(ok, home, T)).toEqual({}))
  it('ngày trong tương lai, trước giải ngân, số tiền trống', () => {
    expect(checkPayment({ ...ok, paidOn: '2027-01-01' }, home, T).paidOn).toBeTruthy()
    expect(checkPayment({ ...ok, paidOn: '2024-12-01' }, home, T).paidOn).toBeTruthy()
    expect(checkPayment({ ...ok, amount: null }, home, T).amount).toBeTruthy()
    expect(checkPayment({ ...ok, k: 0 }, home, T).k).toBeTruthy()
  })
  it('gốc + lãi + phí không vượt số tiền', () => {
    expect(checkPayment({ ...ok, principal: 15e6, interest: 10e6 }, home, T).principal).toBeTruthy()
  })
})

describe('dữ liệu cũ', () => {
  it('khoản vay chưa có trường payments được nâng lên danh sách rỗng', () => {
    const old = { ...home } as Partial<Loan>
    delete old.payments
    const d = migrate({ version: 2, loans: [old], offers: [], profile: {}, events: [] })!
    expect(d.loans[0].payments).toEqual([])
  })
  it('bản ghi hỏng bị bỏ, bản ghi tốt giữ lại', () => {
    const d = migrate({ version: 2, loans: [{ ...home, payments: [rec(3, 1e6), { id: 'x', k: 'a' }] }] })!
    expect(d.loans[0].payments.length).toBe(1)
  })
})

describe('việc cần làm từ lần trả', async () => {
  const { loanActions } = await import('./actions')
  it('chưa ghi lần nào thì không nhắc quá hạn', () => {
    expect(loanActions(home, T).some((a) => a.id.includes('pay-'))).toBe(false)
  })
  it('đã bắt đầu ghi mà bỏ trống kỳ đã qua thì nhắc gấp', () => {
    const due = loanNow(home, T).rows[19].payment
    const l: Loan = { ...home, payments: [rec(20, due)] }
    const a = loanActions(l, T).find((x) => x.id.endsWith('pay-overdue'))!
    expect(a.level).toBe('high')
    expect(a.title).toContain('2 kỳ')
    expect(a.title).toContain('2 past-due payments')
  })
  it('ghi thiếu thì nhắc kiểm lại', () => {
    const due = loanNow(home, T).rows[21].payment
    const l: Loan = { ...home, payments: [rec(22, Math.round(due / 2))] }
    expect(loanActions(l, T).some((x) => x.id.endsWith('pay-partial'))).toBe(true)
  })
})
