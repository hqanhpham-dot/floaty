export type LoanKind = 'home' | 'car'
export type Method = 'equal_principal' | 'annuity'

/** Nguồn của một con số: hợp đồng, ngân hàng tư vấn (chưa thấy trên giấy), hay người dùng tự ước lượng. */
export type Source = 'contract' | 'bank' | 'self'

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
  /** Tiền trả mỗi kỳ ngân hàng báo kèm, nếu có. */
  payment?: number | null
  /** Mức này từ đâu: thông báo của ngân hàng (mặc định) hay gói vay ngân hàng chào trước khi ký. */
  origin?: 'notice' | 'offer'
}

/**
 * Một lần trả thật người dùng tự ghi (Sprint 3). Floaty không bao giờ tự tạo bản ghi này.
 * Gốc, lãi, phí là số trên biên lai ngân hàng nếu có; không có thì để null.
 */
export interface PaymentRecord {
  id: string
  /** Kỳ trả theo lịch (1 = kỳ đầu tiên). */
  k: number
  paidOn: string
  amount: number
  principal: number | null
  interest: number | null
  fees: number | null
  note?: string
  recordedAt: string
}

export interface HistoryEntry {
  at: string
  field: string
  label: string
  from: string
  to: string
}

export interface AiNote {
  /** Đoạn chữ AI đọc được trên ảnh, để người dùng đối chiếu. */
  quote: string
  /** When the user tapped "Correct" on this AI-read field (ISO date-time). Older data has none. */
  confirmedAt?: string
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
  /** Nguồn từng ô (khi đã có giá trị). */
  sources: Partial<Record<FieldKey, Source>>
  /** Lịch sử sửa, mới nhất ở cuối, tối đa 120 dòng. */
  history: HistoryEntry[]
  /** Phí một lần lúc vay (thẩm định, công chứng, đăng ký thế chấp), nếu biết. Dữ liệu cũ không có. */
  upfrontFees?: number | null
  /** Ngày người dùng làm xong lần kiểm tra hằng tháng gần nhất. */
  lastCheckIn?: string
  /** Các lần trả thật người dùng đã ghi. Dữ liệu cũ không có trường này được nâng lên []. */
  payments: PaymentRecord[]
  /** Dư nợ ngân hàng báo (sao kê, app ngân hàng) vào một ngày. Chỉ để đối chiếu, không thay lịch. */
  bankBalance?: { amount: number; asOf: string } | null
}

/** Thu chi của cả hộ, dùng chung cho mọi khoản vay. Mọi ô đều không bắt buộc. */
export interface Profile {
  monthlyIncome: number | null
  livingCosts: number | null
  otherDebtPayments: number | null
  otherFixedCosts: number | null
  savings: number | null
  emergencyFund: number | null
  /** Số tháng trả nợ mà người dùng muốn quỹ dự phòng đủ chi. */
  emergencyTargetMonths: number
  isSample: boolean
}

export type OfferKey =
  | 'principal'
  | 'termMonths'
  | 'method'
  | 'promo'
  | 'baseRate'
  | 'margin'
  | 'afterRate'
  | 'floorRate'
  | 'prepayFees'
  | 'insurancePerYear'
  | 'upfrontFees'

/** Nguồn của một ô trong gói vay đang so; "unknown" là chưa rõ. */
export type OfferSource = Source | 'unknown'

/** Một gói vay đang cân nhắc, trước khi ký. */
export interface Offer {
  id: string
  bank: string
  isSample: boolean
  principal: number
  termMonths: number
  method: Method
  promo: PromoTier[]
  baseRate: number
  margin: number
  /** Lãi sau ưu đãi ngân hàng báo bằng một con số, khi chưa tách được lãi cơ sở và biên độ. */
  afterRate: number | null
  floorRate: number | null
  prepayFees: PrepayFee[]
  insurancePerYear: number
  /** Phí một lần: thẩm định, công chứng, đăng ký thế chấp... */
  upfrontFees: number
  sources: Record<OfferKey, OfferSource>
  /** Ghi chú nguồn: bài báo, ngày, điều kiện của gói. */
  note?: string
  createdAt: string
}

export type EventName =
  | 'app_open'
  | 'loan_created'
  | 'loan_setup_min'
  | 'loan_setup_full'
  | 'first_value'
  | 'scenario_viewed'
  | 'health_viewed'
  | 'ics_downloaded'
  | 'rate_recorded'
  | 'questions_copied'
  | 'compare_used'
  | 'offers_compared'
  | 'ai_fields_proposed'
  | 'ai_field_accepted'
  | 'backup_saved'
  | 'ai_field_corrected'
  | 'cashflow_viewed'

/** Sự kiện dùng để đo sản phẩm. Chỉ lưu trên máy, không có số tiền hay nội dung hợp đồng. */
export interface AppEvent {
  t: string
  name: EventName
  loanId?: string
  n?: number
  via?: string
}
