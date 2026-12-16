import { describe, expect, it } from 'vitest'
import { landingExample, trieu } from '../screens/Landing'

describe('landing example', () => {
  it('comes from the calculator on the Ms Hà sample, before and after the promo', () => {
    const ex = landingExample()
    expect(ex.promoMonths).toBe(18)
    expect(ex.after).toBeGreaterThan(ex.before)
    // 1.8B, 20 years, annuity: about 12.9M at 6%, about 19.4M at 12%
    expect(Math.round(ex.before / 100_000) / 10).toBeCloseTo(12.9, 1)
    expect(Math.round(ex.after / 100_000) / 10).toBeCloseTo(19.4, 1)
  })
  it('formats Vietnamese millions', () => {
    expect(trieu(12_896_000)).toBe('12,9 triệu đồng')
    expect(trieu(6_500_000)).toBe('6,5 triệu đồng')
  })
})
