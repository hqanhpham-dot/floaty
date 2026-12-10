export type LoanKind = 'home' | 'car'
export type Method = 'equal_principal' | 'annuity'

/** Trạng thái của một ô. Chỉ "confirmed" được dùng để tính. */
export type FieldStatus = 'empty' | 'ai' | 'confirmed' | 'not_in_contract'

export type FieldKey =
  | 'principal'
  | 'disbursedOn'
  | 'termMonths'
  | 'method'
  | 'promo'
  | 'baseRate'
  | 'margin'
  | 'resetEveryMonths'
  | 'floorRate'
  | 'prepayFees'
  | 'otherCloseFees'
  | 'insurance'
  | 'monthlyIncome'

/** Một bậc ưu đãi, lãi tính theo %/năm. */
export interface PromoTier {
  months: number
  rate: number
}

/** Phí trả trước, áp dụng từ năm thứ fromYear (tính từ 1) cho tới bậc kế tiếp. */
export interface PrepayFee {
  fromYear: number
  pct: number
}

export interface Insurance {
  required: boolean
  /** Phí bảo hiểm mỗi năm khi mua qua ngân hàng, đồng. */
  annualPremium: number
  /** Phí bảo hiểm mỗi năm nếu tự mua ở nơi khác, đồng. */
  annualPremiumOutside: number
  /** Biên độ cộng thêm nếu không mua bảo hiểm qua ngân hàng, điểm %. */
  extraMarginIfOutside: number
  /** Người vay mua bảo hiểm qua ngân hàng hay không. */
  viaBank: boolean
}

export interface RateRecord {
  /** Ngày ngân hàng áp dụng lãi mới, YYYY-MM-DD. */
  effectiveOn: string
  rate: number
  /** Lãi cơ sở người dùng nhập lúc ghi, nếu có. */
  baseRate: number | null
  recordedAt: string
}

export interface AiNote {
  /** Đoạn chữ AI đọc được trên ảnh, để người dùng đối chiếu. */
  quote: string
}

export interface Loan {
  id: string
  name: string
  kind: LoanKind
  isSample: boolean
  principal: number
  disbursedOn: string
  termMonths: number
  method: Method
  promo: PromoTier[]
  baseName: string
  baseRate: number
  baseAsOf: string
  margin: number
  resetEveryMonths: number
  floorRate: number | null
  prepayFees: PrepayFee[]
  otherCloseFees: number
  insurance: Insurance
  monthlyIncome: number | null
  settled: boolean
  fields: Record<FieldKey, FieldStatus>
  ai: Partial<Record<FieldKey, AiNote>>
  rateLog: RateRecord[]
  createdAt: string
}
