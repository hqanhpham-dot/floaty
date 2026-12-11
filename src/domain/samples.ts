import { blankOffer } from './store'
import { emptyFields } from './fields'
import type { FieldKey, FieldStatus, Loan, Offer, Profile, Source } from './types'

/**
 * Số mẫu lấy từ người vay và gói vay thật đã đăng báo năm 2026.
 * Ô nào báo không nói thì để trống; ô Floaty phải giả định (kỳ hạn, cách trả, ngày giải ngân) được ghi nguồn "tự nhập" và nói rõ trong SAMPLE_NOTE.
 */
export const SAMPLE_NOTE: Record<string, string> = {
  'mau-nha':
    'Chuyện chị Hà ở Hà Nội kể với CafeF (28/10/2026): vay 1,8 tỷ, ưu đãi khoảng 6% trong 18 tháng, ngân hàng báo sắp lên 11–12%, thu nhập gia đình giảm từ 55 xuống 35 triệu. Floaty giả định: vay 20 năm, trả đều, giải ngân 15/7/2025, lãi mới 12%. Báo không nói biên độ, phí trả trước.',
  'mau-xe':
    'Chuyện anh N.T.K. ở TP.HCM kể với CafeF và Tiền Phong (8/10/2026): vay 353 triệu mua xe, 7 năm, cố định 8,2% năm đầu, sau đó lên 18%. Floaty giả định: trả gốc đều, giải ngân 8/9/2025. Báo không nói biên độ, phí, bảo hiểm.',
  'mau-vcb':
    'Gói “Mua nhà an cư” của Vietcombank theo Dân Trí (4/12/2026): 9% cố định 12 tháng đầu, sau ưu đãi khoảng 11,5% theo thông báo của ngân hàng lúc đó; chỉ cho dự án đã có sổ hồng. Số tiền, kỳ hạn, cách trả: Floaty đặt giống gói bên cạnh để so. Báo không nói phí.',
  'mau-agri':
    'Gói cho người dưới 35 tuổi của Agribank theo Thương gia (7/12/2026): 6,5% trong 5 năm đầu, 7,5% trong 10 năm tiếp theo. Floaty đặt kỳ hạn 15 năm cho vừa hai mức này. Báo không nói phí và lãi sau 15 năm.',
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
      bank: 'Vietcombank · Mua nhà an cư (mẫu)',
      promo: [{ months: 12, rate: 9 }],
      afterRate: 11.5,
      sources: src({ afterRate: 'bank' }),
      note: SAMPLE_NOTE['mau-vcb'],
    }),
    blankOffer(nowISO, {
      ...base,
      id: 'mau-agri',
      bank: 'Agribank · dưới 35 tuổi (mẫu)',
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
      name: 'Căn hộ của chị Hà (mẫu)',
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
      name: 'Xe của anh N.T.K. (mẫu)',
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
