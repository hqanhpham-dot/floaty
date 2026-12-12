import { addMonths } from './dates'
import { promoMonths } from './calc'
import type { Source, FieldKey, FieldStatus, Loan } from './types'

export interface FieldMeta {
  key: FieldKey
  label: string
  group: 'basic' | 'promo' | 'float' | 'fees' | 'insurance' | 'you'
  /** Câu hỏi mẫu để hỏi ngân hàng khi hợp đồng không ghi. */
  question: string
  /** Có trong danh sách kiểm hợp đồng không. */
  checklist: boolean
}

export const FIELDS: FieldMeta[] = [
  { key: 'principal', label: 'Số tiền vay', group: 'basic', checklist: false, question: 'Số tiền giải ngân chính xác là bao nhiêu?' },
  { key: 'disbursedOn', label: 'Ngày giải ngân', group: 'basic', checklist: false, question: 'Khoản vay được giải ngân ngày nào?' },
  { key: 'termMonths', label: 'Thời hạn vay', group: 'basic', checklist: false, question: 'Thời hạn vay là bao nhiêu tháng?' },
  { key: 'method', label: 'Cách trả nợ', group: 'basic', checklist: true, question: 'Khoản vay trả theo gốc đều (lãi trên dư nợ giảm dần) hay trả đều mỗi kỳ?' },
  { key: 'promo', label: 'Lãi và thời gian ưu đãi', group: 'promo', checklist: true, question: 'Lãi ưu đãi bao nhiêu, áp dụng mấy tháng, tính từ ngày nào?' },
  { key: 'baseRate', label: 'Lãi cơ sở', group: 'float', checklist: true, question: 'Lãi cơ sở dùng để tính khoản vay của tôi tên là gì, hiện bằng bao nhiêu, công bố ở đâu?' },
  { key: 'margin', label: 'Biên độ', group: 'float', checklist: true, question: 'Biên độ cộng thêm vào lãi cơ sở sau ưu đãi là bao nhiêu điểm %?' },
  { key: 'resetEveryMonths', label: 'Chu kỳ điều chỉnh lãi', group: 'float', checklist: true, question: 'Sau ưu đãi, lãi được điều chỉnh mấy tháng một lần, vào ngày nào?' },
  { key: 'floorRate', label: 'Lãi sàn', group: 'float', checklist: true, question: 'Hợp đồng có lãi tối thiểu (lãi sàn) không? Nếu có thì tính thế nào?' },
  { key: 'prepayFees', label: 'Phí trả nợ trước hạn', group: 'fees', checklist: true, question: 'Phí trả nợ trước hạn theo từng năm là bao nhiêu %, tính trên số tiền trả trước hay dư nợ?' },
  { key: 'otherCloseFees', label: 'Phí khác khi tất toán', group: 'fees', checklist: true, question: 'Khi tất toán trước hạn, ngoài phí trả trước còn khoản phí nào khác (giải chấp, xoá đăng ký thế chấp)?' },
  { key: 'insurance', label: 'Điều kiện bảo hiểm', group: 'insurance', checklist: true, question: 'Khoản vay có bắt buộc mua bảo hiểm không? Nếu tôi tự mua ở nơi khác thì lãi có bị cộng thêm không, bao nhiêu?' },
  { key: 'monthlyIncome', label: 'Thu nhập mỗi tháng', group: 'you', checklist: false, question: '' },
]

export const FIELD_BY_KEY = Object.fromEntries(FIELDS.map((f) => [f.key, f])) as Record<FieldKey, FieldMeta>

export const STATUS_LABEL: Record<FieldStatus, string> = {
  empty: 'Chưa nhập',
  ai: 'AI đề xuất',
  confirmed: 'Đã kiểm',
  not_in_contract: 'Hợp đồng không ghi',
}

export function emptyFields(): Record<FieldKey, FieldStatus> {
  return Object.fromEntries(FIELDS.map((f) => [f.key, 'empty'])) as Record<FieldKey, FieldStatus>
}

export function isConfirmed(loan: Loan, k: FieldKey): boolean {
  return loan.fields[k] === 'confirmed'
}

/** Bốn ô tối thiểu: số tiền vay, kỳ hạn, lãi ưu đãi, thời gian ưu đãi. */
export function hasMinimum(loan: Loan): boolean {
  return isConfirmed(loan, 'principal') && isConfirmed(loan, 'termMonths') && isConfirmed(loan, 'promo')
}

/** Đủ ô để tính bảng kịch bản. */
export function canSchedule(loan: Loan): boolean {
  return hasMinimum(loan) && isConfirmed(loan, 'method')
}

/** Đủ ô để tính lãi sau ưu đãi theo công thức hợp đồng. */
export function canFormula(loan: Loan): boolean {
  return (
    isConfirmed(loan, 'baseRate') &&
    isConfirmed(loan, 'margin') &&
    (isConfirmed(loan, 'floorRate') || loan.fields.floorRate === 'not_in_contract') &&
    (loan.kind !== 'car' || isConfirmed(loan, 'insurance') || loan.fields.insurance === 'not_in_contract')
  )
}

export type LoanState = 'draft' | 'unsigned' | 'promo' | 'floating' | 'settled'

export const STATE_LABEL: Record<LoanState, string> = {
  draft: 'Nháp',
  unsigned: 'Chưa giải ngân',
  promo: 'Đang ưu đãi',
  floating: 'Đang thả nổi',
  settled: 'Đã tất toán',
}

export function loanState(loan: Loan, today: string): LoanState {
  if (loan.settled) return 'settled'
  if (!hasMinimum(loan)) return 'draft'
  if (!isConfirmed(loan, 'disbursedOn') || loan.disbursedOn > today) return 'unsigned'
  return today < addMonths(loan.disbursedOn, promoMonths(loan)) ? 'promo' : 'floating'
}

export function checklistItems(loan: Loan) {
  return FIELDS.filter((f) => f.checklist && (f.key !== 'insurance' || loan.kind === 'car' || loan.fields.insurance !== 'empty'))
}

/** Tên nguồn của một con số, dùng giống nhau trên mọi màn hình. */
export const SOURCE_NAME: Record<Source, string> = { contract: 'Theo hợp đồng', bank: 'Ngân hàng báo', self: 'Bạn tự nhập' }
export const ESTIMATE_NAME = 'Floaty ước tính'
