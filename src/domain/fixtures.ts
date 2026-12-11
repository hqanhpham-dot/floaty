import { blankOffer } from './store'
import type { FieldKey, FieldStatus, Loan, Offer, Profile, Source } from './types'

const allConfirmed = (except: Partial<Record<FieldKey, FieldStatus>> = {}): Record<FieldKey, FieldStatus> => ({
  principal: 'confirmed',
  disbursedOn: 'confirmed',
  termMonths: 'confirmed',
  method: 'confirmed',
  promo: 'confirmed',
  baseRate: 'confirmed',
  margin: 'confirmed',
  resetEveryMonths: 'confirmed',
  floorRate: 'confirmed',
  prepayFees: 'confirmed',
  otherCloseFees: 'confirmed',
  insurance: 'confirmed',
  monthlyIncome: 'confirmed',
  ...except,
})

const contractSources = (): Partial<Record<FieldKey, Source>> =>
  Object.fromEntries(Object.keys(allConfirmed()).map((k) => [k, k === 'monthlyIncome' ? 'self' : 'contract'])) as Partial<Record<FieldKey, Source>>

/** Số liệu cố định cho test (bản mẫu cũ). Không hiện trong giao diện. */
export function testProfile(): Profile {
  return {
    monthlyIncome: 65_000_000,
    livingCosts: 22_000_000,
    otherDebtPayments: 0,
    otherFixedCosts: 3_000_000,
    savings: 150_000_000,
    emergencyFund: 120_000_000,
    emergencyTargetMonths: 6,
    isSample: true,
  }
}

/** Hai gói vay mẫu để thử phần so gói vay. Ngân hàng là giả định. */
export function testOffers(nowISO: string): Offer[] {
  const base = { principal: 1_500_000_000, termMonths: 240, method: 'equal_principal' as const, isSample: true, createdAt: nowISO }
  return [
    blankOffer(nowISO, {
      ...base,
      id: 'mau-goi-a',
      bank: 'Ngân hàng A (mẫu)',
      promo: [{ months: 12, rate: 8.5 }],
      baseRate: 9,
      margin: 4,
      floorRate: null,
      prepayFees: [{ fromYear: 1, pct: 3 }, { fromYear: 4, pct: 1 }],
      insurancePerYear: 3_000_000,
      upfrontFees: 4_000_000,
      sources: { principal: 'self', termMonths: 'self', method: 'bank', promo: 'bank', baseRate: 'bank', margin: 'bank', floorRate: 'unknown', prepayFees: 'bank', insurancePerYear: 'bank', upfrontFees: 'bank', afterRate: 'unknown' },
    }),
    blankOffer(nowISO, {
      ...base,
      id: 'mau-goi-b',
      bank: 'Ngân hàng B (mẫu)',
      promo: [{ months: 24, rate: 10 }],
      baseRate: 8.6,
      margin: 3,
      floorRate: 11,
      prepayFees: [{ fromYear: 1, pct: 2 }, { fromYear: 3, pct: 1 }],
      insurancePerYear: 0,
      upfrontFees: 6_000_000,
      sources: { principal: 'self', termMonths: 'self', method: 'contract', promo: 'contract', baseRate: 'contract', margin: 'contract', floorRate: 'contract', prepayFees: 'contract', insurancePerYear: 'contract', upfrontFees: 'bank', afterRate: 'unknown' },
    }),
  ]
}

/** Hai khoản vay mẫu. Số liệu dựng từ các trường hợp trên báo năm 2026, ngân hàng là giả định. */
export function testLoans(nowISO: string): Loan[] {
  return [
    {
      id: 'mau-nha',
      name: 'Căn hộ (mẫu)',
      kind: 'home',
      isSample: true,
      principal: 1_500_000_000,
      disbursedOn: '2025-01-15',
      termMonths: 240,
      method: 'equal_principal',
      promo: [{ months: 24, rate: 9.8 }],
      baseName: 'Lãi cơ sở cho vay mua nhà của Ngân hàng A',
      baseRate: 9.0,
      baseAsOf: '2026-07-10',
      margin: 3.5,
      resetEveryMonths: 3,
      floorRate: null,
      prepayFees: [
        { fromYear: 1, pct: 3 },
        { fromYear: 3, pct: 2 },
        { fromYear: 6, pct: 1 },
      ],
      otherCloseFees: 0,
      insurance: { required: false, annualPremium: 0, annualPremiumOutside: 0, extraMarginIfOutside: 0, viaBank: true },
      monthlyIncome: 65_000_000,
      settled: false,
      fields: allConfirmed({ floorRate: 'not_in_contract' }),
      ai: {},
      rateLog: [],
      createdAt: nowISO,
      sources: contractSources(),
      history: [],
      payments: [],
    },
    {
      id: 'mau-xe',
      name: 'Xe gia đình (mẫu)',
      kind: 'car',
      isSample: true,
      principal: 700_000_000,
      disbursedOn: '2025-11-20',
      termMonths: 84,
      method: 'equal_principal',
      promo: [{ months: 12, rate: 8.2 }],
      baseName: 'Lãi cơ sở cho vay mua ô tô của Ngân hàng A',
      baseRate: 9.0,
      baseAsOf: '2026-11-01',
      margin: 4,
      resetEveryMonths: 3,
      floorRate: null,
      prepayFees: [
        { fromYear: 1, pct: 3 },
        { fromYear: 3, pct: 1 },
      ],
      otherCloseFees: 0,
      insurance: { required: true, annualPremium: 15_000_000, annualPremiumOutside: 10_000_000, extraMarginIfOutside: 3, viaBank: true },
      monthlyIncome: 40_000_000,
      settled: false,
      fields: allConfirmed({ floorRate: 'not_in_contract', otherCloseFees: 'not_in_contract' }),
      ai: {},
      rateLog: [{ effectiveOn: '2026-11-20', rate: 13, baseRate: 9, recordedAt: '2026-11-21', payment: 14_766_667 }],
      createdAt: nowISO,
      sources: contractSources(),
      history: [],
      payments: [],
    },
  ]
}
