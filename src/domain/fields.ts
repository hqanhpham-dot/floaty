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
  { key: 'principal', label: 'Loan amount', group: 'basic', checklist: false, question: 'What is the exact amount disbursed?' },
  { key: 'disbursedOn', label: 'Disbursement date', group: 'basic', checklist: false, question: 'On what date was the loan disbursed?' },
  { key: 'termMonths', label: 'Loan term', group: 'basic', checklist: false, question: 'How many months is the loan term?' },
  { key: 'method', label: 'Repayment method', group: 'basic', checklist: true, question: 'Is the loan repaid with equal principal (interest on the reducing balance) or equal monthly payments?' },
  { key: 'promo', label: 'Promo rate and period', group: 'promo', checklist: true, question: 'What is the promo rate, for how many months, starting from which date?' },
  { key: 'baseRate', label: 'Base rate', group: 'float', checklist: true, question: 'What is the name of the base rate used for my loan, what is it now, and where is it published?' },
  { key: 'margin', label: 'Margin', group: 'float', checklist: true, question: 'How many percentage points are added to the base rate after the promo?' },
  { key: 'resetEveryMonths', label: 'Rate reset period', group: 'float', checklist: true, question: 'After the promo, how often is the rate reset, and on what date?' },
  { key: 'floorRate', label: 'Floor rate', group: 'float', checklist: true, question: 'Does the contract have a minimum (floor) rate? If so, how is it set?' },
  { key: 'prepayFees', label: 'Prepayment fees', group: 'fees', checklist: true, question: 'What is the prepayment fee in each year, as a %, and is it charged on the amount prepaid or on the balance?' },
  { key: 'otherCloseFees', label: 'Other payoff fees', group: 'fees', checklist: true, question: 'When paying off early, are there fees besides the prepayment fee (collateral release, mortgage deregistration)?' },
  { key: 'insurance', label: 'Insurance terms', group: 'insurance', checklist: true, question: 'Is insurance required for this loan? If I buy it elsewhere, is anything added to my rate, and how much?' },
  { key: 'monthlyIncome', label: 'Monthly income', group: 'you', checklist: false, question: '' },
]

export const FIELD_BY_KEY = Object.fromEntries(FIELDS.map((f) => [f.key, f])) as Record<FieldKey, FieldMeta>

export const STATUS_LABEL: Record<FieldStatus, string> = {
  empty: 'Not entered',
  ai: 'AI suggested',
  confirmed: 'Checked',
  not_in_contract: 'Not in contract',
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
  draft: 'Draft',
  unsigned: 'Not disbursed',
  promo: 'Promo rate',
  floating: 'Floating rate',
  settled: 'Paid off',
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
export const SOURCE_NAME: Record<Source, string> = { contract: 'From the contract', bank: 'From the bank', self: 'Entered by you' }
export const ESTIMATE_NAME = 'Floaty estimate'
