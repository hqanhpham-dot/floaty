/**
 * Compare with a worked example a bank publishes (not a real customer schedule).
 * Source: Techcombank, "Cách tính lãi vay ngân hàng" (techcombank.com/thong-tin/blog/cach-tinh-lai-vay-ngan-hang), read 17 Dec 2026.
 * 120,000,000 VND, 12 months, 12%/year, equal principal, disbursed 1 Nov 2025, interest = balance x rate x actual days / 365.
 * Bank's month 1: interest 1,183,561, payment 11,183,561. Floaty rounds to the nearest dong, the bank drops the decimals,
 * so Floaty is 1 dong higher. The bank's months 2 and 3 apply the full 120M balance again, which contradicts its own
 * formula (balance falls by 10M a month), so we check those against the formula instead.
 */
import { describe, expect, it } from 'vitest'
import { schedule } from './calc'
import { blankLoan } from './store'

const loan = Object.assign(blankLoan('home', '2025-11-01'), {
  principal: 120_000_000,
  termMonths: 12,
  method: 'equal_principal' as const,
  disbursedOn: '2025-11-01',
  promo: [{ months: 12, rate: 12 }],
})
const rows = schedule(loan, { floatRate: 12 })

describe('Techcombank published example', () => {
  it('month 1 matches the bank within 1 dong', () => {
    expect(rows[0].days).toBe(30)
    expect(rows[0].principal).toBe(10_000_000)
    expect(Math.abs(rows[0].interest - 1_183_561)).toBeLessThanOrEqual(1)
    expect(Math.abs(rows[0].payment - 11_183_561)).toBeLessThanOrEqual(1)
  })
  it('months 2 and 3 follow the stated formula on the falling balance', () => {
    expect(rows[1].opening).toBe(110_000_000)
    expect(rows[1].interest).toBe(Math.round((110_000_000 * 12 * 31) / 36500))
    expect(rows[2].opening).toBe(100_000_000)
    expect(rows[2].interest).toBe(Math.round((100_000_000 * 12 * 31) / 36500))
  })
  it('pays off in 12 months', () => {
    expect(rows).toHaveLength(12)
    expect(rows.at(-1)!.closing).toBe(0)
  })
})
