import { emptyFields } from './fields'
import type { AppEvent, Loan, LoanKind, Offer, OfferKey, PaymentRecord, Profile } from './types'

const KEY = 'floaty.v1'

export interface Saved {
  version: 2
  loans: Loan[]
  offers: Offer[]
  profile: Profile
  events: AppEvent[]
}

export function blankProfile(): Profile {
  return {
    monthlyIncome: null,
    livingCosts: null,
    otherDebtPayments: null,
    otherFixedCosts: null,
    savings: null,
    emergencyFund: null,
    emergencyTargetMonths: 6,
    isSample: false,
  }
}

export function emptySaved(): Saved {
  return { version: 2, loans: [], offers: [], profile: blankProfile(), events: [] }
}

/** Đưa một khoản vay lưu từ bản cũ về đủ trường của bản mới. */
function validPayment(p: unknown): boolean {
  const x = p as PaymentRecord
  return !!x && typeof x.id === 'string' && Number.isInteger(x.k) && x.k >= 1 && typeof x.paidOn === 'string' && typeof x.amount === 'number' && x.amount >= 0
}

function upgradeLoan(l: Loan): Loan {
  const sources = { ...(l.sources ?? {}) }
  for (const [k, st] of Object.entries(l.fields ?? {})) {
    const key = k as keyof Loan['fields']
    if (st === 'confirmed' && !sources[key]) sources[key] = l.isSample || l.ai?.[key] ? 'contract' : 'self'
  }
  return {
    ...l,
    ai: l.ai ?? {},
    rateLog: l.rateLog ?? [],
    sources,
    history: Array.isArray(l.history) ? l.history : [],
    payments: Array.isArray(l.payments) ? l.payments.filter(validPayment) : [],
  }
}

/** Đọc dữ liệu đã lưu, kể cả bản 1 (chưa có gói vay, thu chi, sự kiện). Trả null nếu không hợp lệ. */
export function migrate(raw: unknown): Saved | null {
  const d = raw as { version?: number; loans?: Loan[]; offers?: Offer[]; profile?: Partial<Profile>; events?: AppEvent[] }
  if (!d || typeof d !== 'object' || !Array.isArray(d.loans)) return null
  if (!d.loans.every((l) => l && typeof l.id === 'string' && typeof l.principal === 'number' && l.fields)) return null
  if (d.version === 1) {
    const incomes = d.loans.filter((l) => l.fields.monthlyIncome === 'confirmed' && l.monthlyIncome).map((l) => l.monthlyIncome as number)
    const profile = blankProfile()
    if (incomes.length) {
      profile.monthlyIncome = Math.max(...incomes)
      profile.isSample = d.loans.every((l) => l.isSample)
    }
    return { version: 2, loans: d.loans.map(upgradeLoan), offers: [], profile, events: [] }
  }
  if (d.version === 2) {
    return {
      version: 2,
      loans: d.loans.map(upgradeLoan),
      offers: Array.isArray(d.offers) ? d.offers.map((o) => ({ ...o, afterRate: o.afterRate ?? null, sources: { ...o.sources, afterRate: o.sources?.afterRate ?? 'unknown' } })) : [],
      profile: { ...blankProfile(), ...(d.profile ?? {}) },
      events: Array.isArray(d.events) ? d.events.slice(-500) : [],
    }
  }
  return null
}

export function load(): Saved {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return emptySaved()
    return migrate(JSON.parse(raw)) ?? emptySaved()
  } catch {
    return emptySaved()
  }
}

export function save(data: Saved): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(data))
  } catch {
    // Trình duyệt chặn bộ nhớ: app vẫn chạy, chỉ không giữ được dữ liệu sau khi đóng.
  }
}

export function wipe(): void {
  try {
    localStorage.removeItem(KEY)
  } catch {
    // như trên
  }
}

export function newId(): string {
  return Math.random().toString(36).slice(2, 10)
}

export function blankLoan(kind: LoanKind, today: string): Loan {
  return {
    id: newId(),
    name: kind === 'home' ? 'Khoản vay mua nhà' : 'Khoản vay mua xe',
    kind,
    isSample: false,
    principal: 0,
    disbursedOn: today,
    termMonths: kind === 'home' ? 240 : 84,
    method: 'equal_principal',
    promo: [{ months: 12, rate: 0 }],
    baseName: '',
    baseRate: 0,
    baseAsOf: today,
    margin: 0,
    resetEveryMonths: 3,
    floorRate: null,
    prepayFees: [{ fromYear: 1, pct: 0 }],
    otherCloseFees: 0,
    insurance: { required: kind === 'car', annualPremium: 0, annualPremiumOutside: 0, extraMarginIfOutside: 0, viaBank: true },
    monthlyIncome: null,
    settled: false,
    fields: emptyFields(),
    ai: {},
    rateLog: [],
    createdAt: today,
    sources: {},
    history: [],
    payments: [],
  }
}

export const OFFER_KEYS: OfferKey[] = [
  'principal',
  'termMonths',
  'method',
  'promo',
  'baseRate',
  'margin',
  'afterRate',
  'floorRate',
  'prepayFees',
  'insurancePerYear',
  'upfrontFees',
]

export function blankOffer(today: string, from?: Partial<Offer>): Offer {
  return {
    id: newId(),
    bank: '',
    isSample: false,
    principal: 0,
    termMonths: 240,
    method: 'equal_principal',
    promo: [{ months: 12, rate: 0 }],
    baseRate: 0,
    margin: 0,
    afterRate: null,
    floorRate: null,
    prepayFees: [{ fromYear: 1, pct: 0 }],
    insurancePerYear: 0,
    upfrontFees: 0,
    sources: Object.fromEntries(OFFER_KEYS.map((k) => [k, 'unknown'])) as Offer['sources'],
    createdAt: today,
    ...from,
  }
}

/** Kiểm sơ bộ file nhập vào (bản 1 hoặc 2). */
export function parseImport(text: string): Saved | null {
  try {
    return migrate(JSON.parse(text))
  } catch {
    return null
  }
}
