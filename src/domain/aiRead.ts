import { isISODate } from './dates'
import type { FieldKey, Loan, LoanKind, PrepayFee, PromoTier } from './types'

/** Kết quả đọc ảnh: mỗi ô có giá trị và đoạn chữ AI dựa vào. */
export interface AiField<T> {
  value: T
  quote: string
}

export interface AiResult {
  principal?: AiField<number>
  disbursedOn?: AiField<string>
  termMonths?: AiField<number>
  method?: AiField<'equal_principal' | 'annuity'>
  promo?: AiField<PromoTier[]>
  baseRate?: AiField<{ name: string; rate: number }>
  margin?: AiField<number>
  resetEveryMonths?: AiField<number>
  floorRate?: AiField<number>
  prepayFees?: AiField<PrepayFee[]>
  otherCloseFees?: AiField<number>
  insurance?: AiField<{ required: boolean; annualPremium: number; extraMarginIfOutside: number }>
}

const num = (x: unknown, min: number, max: number): x is number => typeof x === 'number' && Number.isFinite(x) && x >= min && x <= max
const q = (x: unknown) => (typeof x === 'string' ? x.slice(0, 240) : '')

/**
 * Đưa kết quả AI vào khoản vay. Ô nào hợp lệ thì ở trạng thái "AI đề xuất",
 * người dùng phải xác nhận mới được dùng để tính. Ô không hợp lệ bị bỏ qua.
 */
export function applyAi(loan: Loan, raw: unknown): { loan: Loan; count: number } {
  const r = (raw ?? {}) as Record<string, { value?: unknown; quote?: unknown } | undefined>
  const l: Loan = structuredClone(loan)
  let count = 0
  const mark = (k: FieldKey, quote: unknown) => {
    l.fields[k] = 'ai'
    l.ai[k] = { quote: q(quote) }
    count++
  }
  const v = (k: string) => r[k]?.value

  /** Nhận ô k nếu hợp lệ: gán giá trị và đánh dấu "AI đề xuất". */
  const take = (k: FieldKey, ok: boolean, apply: () => void) => {
    if (!ok) return
    apply()
    mark(k, r[k]?.quote)
  }

  take('principal', num(v('principal'), 1_000_000, 100_000_000_000), () => (l.principal = Math.round(v('principal') as number)))
  take('disbursedOn', typeof v('disbursedOn') === 'string' && isISODate(v('disbursedOn') as string), () => (l.disbursedOn = v('disbursedOn') as string))
  take('termMonths', num(v('termMonths'), 1, 420), () => (l.termMonths = Math.round(v('termMonths') as number)))
  take('method', v('method') === 'equal_principal' || v('method') === 'annuity', () => (l.method = v('method') as Loan['method']))
  const promo = v('promo')
  take(
    'promo',
    Array.isArray(promo) && promo.length > 0 && promo.every((t) => num(t?.months, 1, 120) && num(t?.rate, 0, 40)),
    () => (l.promo = (promo as PromoTier[]).map((t) => ({ months: Math.round(t.months), rate: t.rate }))),
  )
  const base = v('baseRate') as { name?: unknown; rate?: unknown } | undefined
  take('baseRate', !!base && num(base.rate, 0, 40), () => {
    l.baseRate = base!.rate as number
    l.baseName = typeof base!.name === 'string' ? base!.name.slice(0, 120) : ''
  })
  take('margin', num(v('margin'), 0, 20), () => (l.margin = v('margin') as number))
  take('resetEveryMonths', num(v('resetEveryMonths'), 1, 24), () => (l.resetEveryMonths = Math.round(v('resetEveryMonths') as number)))
  take('floorRate', num(v('floorRate'), 0, 40), () => (l.floorRate = v('floorRate') as number))
  const fees = v('prepayFees')
  take(
    'prepayFees',
    Array.isArray(fees) && fees.length > 0 && fees.every((t) => num(t?.fromYear, 1, 35) && num(t?.pct, 0, 10)),
    () => (l.prepayFees = (fees as PrepayFee[]).map((t) => ({ fromYear: Math.round(t.fromYear), pct: t.pct }))),
  )
  take('otherCloseFees', num(v('otherCloseFees'), 0, 1_000_000_000), () => (l.otherCloseFees = Math.round(v('otherCloseFees') as number)))
  const ins = v('insurance') as { required?: unknown; annualPremium?: unknown; extraMarginIfOutside?: unknown } | undefined
  if (ins && typeof ins.required === 'boolean') {
    l.insurance = {
      ...l.insurance,
      required: ins.required,
      annualPremium: num(ins.annualPremium, 0, 1_000_000_000) ? Math.round(ins.annualPremium) : 0,
      extraMarginIfOutside: num(ins.extraMarginIfOutside, 0, 20) ? ins.extraMarginIfOutside : 0,
    }
    mark('insurance', r.insurance?.quote)
  }
  return { loan: l, count }
}

/** Kết quả đọc sẵn cho hai hợp đồng mẫu, để demo chạy được khi chưa bật AI. */
export const DEMO_RESULT: Record<LoanKind, AiResult> = {
  home: {
    principal: { value: 1_500_000_000, quote: 'Số tiền cho vay: 1.500.000.000 đồng (Một tỷ năm trăm triệu đồng)' },
    disbursedOn: { value: '2026-12-20', quote: 'Ngày giải ngân dự kiến: 20/12/2026' },
    termMonths: { value: 240, quote: 'Thời hạn cho vay: 240 tháng kể từ ngày giải ngân' },
    method: { value: 'equal_principal', quote: 'Nợ gốc trả đều hằng tháng; lãi tính trên dư nợ thực tế' },
    promo: { value: [{ months: 12, rate: 9.5 }, { months: 12, rate: 10.5 }], quote: '12 tháng đầu: 9,5%/năm; tháng 13 đến tháng 24: 10,5%/năm' },
    baseRate: { value: { name: 'Lãi suất cơ sở cho vay mua nhà của Ngân hàng A', rate: 9 }, quote: 'Lãi suất cơ sở ... do Ngân hàng A công bố từng thời kỳ, hiện tại 9,0%/năm' },
    margin: { value: 3.8, quote: 'Biên độ: 3,8%/năm' },
    resetEveryMonths: { value: 3, quote: 'Định kỳ điều chỉnh lãi suất: 03 tháng/lần' },
    prepayFees: { value: [{ fromYear: 1, pct: 3 }, { fromYear: 4, pct: 1.5 }, { fromYear: 6, pct: 0 }], quote: 'Năm 1–3: 3%; năm 4–5: 1,5%; từ năm 6: miễn phí, trên số tiền trả trước' },
  },
  car: {
    principal: { value: 700_000_000, quote: 'Số tiền vay: 700.000.000 đồng' },
    disbursedOn: { value: '2026-12-18', quote: 'Ngày giải ngân dự kiến: 18/12/2026' },
    termMonths: { value: 84, quote: 'Thời hạn: 84 tháng' },
    method: { value: 'equal_principal', quote: 'Gốc trả đều hằng tháng, lãi theo dư nợ giảm dần' },
    promo: { value: [{ months: 12, rate: 8.5 }], quote: 'Lãi suất cố định 8,5%/năm trong 12 tháng đầu' },
    baseRate: { value: { name: 'Lãi suất cơ sở cho vay mua ô tô của Ngân hàng A', rate: 9 }, quote: 'Lãi suất cơ sở hiện hành: 9,0%/năm' },
    margin: { value: 4, quote: 'Biên độ 4,0%/năm' },
    resetEveryMonths: { value: 3, quote: 'Điều chỉnh 03 tháng/lần' },
    prepayFees: { value: [{ fromYear: 1, pct: 3 }, { fromYear: 3, pct: 1 }], quote: 'Năm 1–2: 3%; từ năm 3: 1%' },
    insurance: {
      value: { required: true, annualPremium: 15_000_000, extraMarginIfOutside: 3 },
      quote: 'Bên vay mua bảo hiểm vật chất xe ... Trường hợp không mua qua Ngân hàng A, biên độ cộng thêm 3,0%/năm',
    },
  },
}

export const SAMPLE_IMAGE: Record<LoanKind, string> = {
  home: 'mau/hop-dong-nha.png',
  car: 'mau/hop-dong-xe.png',
}
