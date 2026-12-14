import { blankOffer } from './store'
import { emptyFields } from './fields'
import type { FieldKey, FieldStatus, Loan, Offer, Profile, Source } from './types'

/**
 * Số mẫu lấy từ người vay và gói vay thật đã đăng báo năm 2026.
 * Ô nào báo không nói thì để trống; ô Floaty phải giả định (kỳ hạn, cách trả, ngày giải ngân) được ghi nguồn "tự nhập" và nói rõ trong SAMPLE_NOTE.
 */
export const SAMPLE_NOTE: Record<string, string> = {
  'mau-nha':
    'Ms Hà in Hanoi, as told to CafeF (28 Oct 2026): borrowed ₫1.8B at a promo rate of about 6% for 18 months; the bank said the rate would rise to 11–12%; household income fell from ₫55M to ₫35M. Floaty assumes: 20-year term, annuity, disbursed 15 Jul 2025, new rate 12%. The article doesn\'t give the margin or prepayment fees.',
  'mau-xe':
    'Mr N.T.K. in Ho Chi Minh City, as told to CafeF and Tiền Phong (8 Oct 2026): borrowed ₫353M for a car over 7 years, fixed at 8.2% for the first year, then 18%. Floaty assumes: equal principal, disbursed 8 Sep 2025. The articles don\'t give the margin, fees or insurance.',
  'mau-vcb':
    'Vietcombank\'s “Mua nhà an cư” home loan, per Dân Trí (4 Dec 2026): 9% fixed for 12 months, then about 11.5% per the bank\'s notice at that time; only for projects with a title deed. Amount, term and method: Floaty uses the same as the other offer so they compare. The article doesn\'t give fees.',
  'mau-agri':
    'Agribank\'s under-35 home loan, per Thương gia (7 Dec 2026): 6.5% for the first 5 years, 7.5% for the next 10. Floaty sets a 15-year term to match. The article doesn\'t give fees or the rate after 15 years.',
}

/** Thu chi mẫu: chỉ có thu nhập chị Hà kể; các ô khác báo không nói nên để trống. */
export function sampleProfile(): Profile {
  return {
    monthlyIncome: 35_000_000,
    livingCosts: null,
    otherDebtPayments: null,
    otherFixedCosts: null,
    savings: null,
    emergencyFund: null,
    emergencyTargetMonths: 6,
    isSample: true,
  }
}

export function sampleOffers(nowISO: string): Offer[] {
  const base = { principal: 1_800_000_000, termMonths: 180, method: 'annuity' as const, isSample: true, createdAt: nowISO }
  const src = (s: Partial<Offer['sources']>): Offer['sources'] => ({
    principal: 'self',
    termMonths: 'self',
    method: 'self',
    promo: 'bank',
    baseRate: 'unknown',
    margin: 'unknown',
    afterRate: 'unknown',
    floorRate: 'unknown',
    prepayFees: 'unknown',
    insurancePerYear: 'unknown',
    upfrontFees: 'unknown',
    ...s,
  })
  return [
    blankOffer(nowISO, {
      ...base,
      id: 'mau-vcb',
      bank: 'Vietcombank · Mua nhà an cư (sample)',
      promo: [{ months: 12, rate: 9 }],
      afterRate: 11.5,
      sources: src({ afterRate: 'bank' }),
      note: SAMPLE_NOTE['mau-vcb'],
    }),
    blankOffer(nowISO, {
      ...base,
      id: 'mau-agri',
      bank: 'Agribank · under 35 (sample)',
      promo: [
        { months: 60, rate: 6.5 },
        { months: 120, rate: 7.5 },
      ],
      sources: src({}),
      note: SAMPLE_NOTE['mau-agri'],
    }),
  ]
}

const fields = (confirmed: FieldKey[], notInContract: FieldKey[] = []): Record<FieldKey, FieldStatus> => {
  const f = emptyFields()
  for (const k of confirmed) f[k] = 'confirmed'
  for (const k of notInContract) f[k] = 'not_in_contract'
  return f
}

export function sampleLoans(nowISO: string): Loan[] {
  const blankIns = { required: false, annualPremium: 0, annualPremiumOutside: 0, extraMarginIfOutside: 0, viaBank: true }
  return [
    {
      id: 'mau-nha',
      name: 'Ms Hà\'s apartment (sample)',
      kind: 'home',
      isSample: true,
      principal: 1_800_000_000,
      disbursedOn: '2025-07-15',
      termMonths: 240,
      method: 'annuity',
      promo: [{ months: 18, rate: 6 }],
      baseName: '',
      baseRate: 0,
      baseAsOf: nowISO,
      margin: 0,
      resetEveryMonths: 3,
      floorRate: null,
      prepayFees: [{ fromYear: 1, pct: 0 }],
      otherCloseFees: 0,
      insurance: blankIns,
      monthlyIncome: null,
      settled: false,
      fields: fields(['principal', 'disbursedOn', 'termMonths', 'method', 'promo']),
      ai: {},
      rateLog: [{ effectiveOn: '2027-01-15', rate: 12, baseRate: null, recordedAt: '2026-10-28', payment: null }],
      createdAt: nowISO,
      sources: { principal: 'contract', promo: 'contract', termMonths: 'self', method: 'self', disbursedOn: 'self' } as Partial<Record<FieldKey, Source>>,
      history: [],
      payments: [],
    },
    {
      id: 'mau-xe',
      name: 'Mr N.T.K.\'s car (sample)',
      kind: 'car',
      isSample: true,
      principal: 353_000_000,
      disbursedOn: '2025-09-08',
      termMonths: 84,
      method: 'equal_principal',
      promo: [{ months: 12, rate: 8.2 }],
      baseName: '',
      baseRate: 0,
      baseAsOf: nowISO,
      margin: 0,
      resetEveryMonths: 3,
      floorRate: null,
      prepayFees: [{ fromYear: 1, pct: 0 }],
      otherCloseFees: 0,
      insurance: { ...blankIns, required: true },
      monthlyIncome: null,
      settled: false,
      fields: fields(['principal', 'disbursedOn', 'termMonths', 'method', 'promo']),
      ai: {},
      rateLog: [{ effectiveOn: '2026-09-08', rate: 18, baseRate: null, recordedAt: '2026-10-08', payment: null }],
      createdAt: nowISO,
      sources: { principal: 'contract', promo: 'contract', termMonths: 'contract', method: 'self', disbursedOn: 'self' } as Partial<Record<FieldKey, Source>>,
      history: [],
      payments: [],
    },
  ]
}
