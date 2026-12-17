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
  return !!x && typeof x.id === 'string' && Number.isInteger(x.k) && x.k >= 1 && typeof x.paidOn === 'string' && Number.isFinite(x.amount) && x.amount >= 0 && (x.note == null || (typeof x.note === 'string' && x.note.length <= 200))
}

/** Sample names saved before the app moved to English (Dec 2026). Only exact old names are renamed. */
const OLD_SAMPLE_NAME: Record<string, string> = {
  'Căn hộ của chị Hà (mẫu)': "Ms Hà's apartment (sample)",
  'Xe của anh N.T.K. (mẫu)': "Mr N.T.K.'s car (sample)",
  'Vietcombank · Mua nhà an cư (mẫu)': 'Vietcombank · home-buyer loan (sample)',
  'Vietcombank · Mua nhà an cư (sample)': 'Vietcombank · home-buyer loan (sample)',
  'Agribank · dưới 35 tuổi (mẫu)': 'Agribank · under 35 (sample)',
}

function upgradeLoan(l: Loan): Loan {
  const sources = { ...(l.sources ?? {}) }
  for (const [k, st] of Object.entries(l.fields ?? {})) {
    const key = k as keyof Loan['fields']
    if (st === 'confirmed' && !sources[key]) sources[key] = l.isSample || l.ai?.[key] ? 'contract' : 'self'
  }
  return {
    ...l,
    name: l.isSample ? (OLD_SAMPLE_NAME[l.name] ?? l.name) : l.name,
    ai: l.ai ?? {},
    rateLog: l.rateLog ?? [],
    sources,
    history: Array.isArray(l.history) ? l.history : [],
    payments: Array.isArray(l.payments) ? l.payments.filter(validPayment) : [],
    bankBalance:
      l.bankBalance && typeof l.bankBalance.amount === 'number' && l.bankBalance.amount >= 0 && /^\d{4}-\d{2}-\d{2}$/.test(l.bankBalance.asOf ?? '')
        ? l.bankBalance
        : null,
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
      offers: Array.isArray(d.offers) ? d.offers.map((o) => ({ ...o, bank: o.isSample ? (OLD_SAMPLE_NAME[o.bank] ?? o.bank) : o.bank, afterRate: o.afterRate ?? null, sources: { ...o.sources, afterRate: o.sources?.afterRate ?? 'unknown' } })) : [],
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
    localStorage.removeItem(BEFORE_IMPORT)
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
    name: kind === 'home' ? 'Home loan' : 'Car loan',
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

const isDate = (x: unknown) => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x) && !Number.isNaN(Date.parse(x))
const num = (x: unknown, lo: number, hi: number) => typeof x === 'number' && Number.isFinite(x) && x >= lo && x <= hi
const rate = (x: unknown) => num(x, 0, 40)
const MAX_MONEY = 1e12 // 1.000 tỷ đồng

/**
 * Tìm số liệu không dùng được trong dữ liệu sắp nhập: số âm, không phải số, lãi ngoài 0–40%/năm,
 * thời hạn ngoài 1–600 tháng, ngày sai dạng. Trả danh sách lỗi dễ đọc (rỗng = dùng được).
 * Ô để trống của khoản vay nháp (số 0) vẫn hợp lệ.
 */
export function importProblems(d: Saved): string[] {
  const out: string[] = []
  d.loans.forEach((l, i) => {
    const who = `Loan ${i + 1}${l.name ? ` (${l.name})` : ''}`
    const bad: string[] = []
    if (!num(l.principal, 0, MAX_MONEY)) bad.push('loan amount')
    if (!(Number.isInteger(l.termMonths) && l.termMonths >= 0 && l.termMonths <= 600)) bad.push('term')
    if (!isDate(l.disbursedOn)) bad.push('disbursement date')
    if (l.method !== 'equal_principal' && l.method !== 'annuity') bad.push('repayment method')
    if (!Array.isArray(l.promo) || !l.promo.every((t) => Number.isInteger(t?.months) && t.months >= 0 && t.months <= 600 && rate(t.rate))) bad.push('promo rate')
    if (!rate(l.baseRate)) bad.push('base rate')
    if (!num(l.margin, -10, 40)) bad.push('margin')
    if (l.floorRate != null && !rate(l.floorRate)) bad.push('floor rate')
    if (!Array.isArray(l.prepayFees) || !l.prepayFees.every((f) => Number.isInteger(f?.fromYear) && f.fromYear >= 1 && num(f.pct, 0, 100))) bad.push('prepayment fees')
    if (l.upfrontFees != null && !num(l.upfrontFees, 0, MAX_MONEY)) bad.push('one-off costs')
    if (l.insurance && !(num(l.insurance.annualPremium, 0, MAX_MONEY) && num(l.insurance.annualPremiumOutside ?? 0, 0, MAX_MONEY) && num(l.insurance.extraMarginIfOutside ?? 0, 0, 40))) bad.push('insurance')
    if (!Array.isArray(l.rateLog) || !l.rateLog.every((r) => rate(r?.rate) && isDate(r.effectiveOn) && (r.baseRate == null || rate(r.baseRate)) && (r.payment == null || num(r.payment, 0, MAX_MONEY)))) bad.push('rate history')
    if (bad.length) out.push(`${who}: invalid ${bad.join(', ')}`)
  })
  d.offers.forEach((o, i) => {
    const bad: string[] = []
    if (!num(o.principal, 0, MAX_MONEY)) bad.push('loan amount')
    if (!(Number.isInteger(o.termMonths) && o.termMonths >= 0 && o.termMonths <= 600)) bad.push('term')
    if (!Array.isArray(o.promo) || !o.promo.every((t) => Number.isInteger(t?.months) && t.months >= 0 && rate(t.rate))) bad.push('promo rate')
    if (!rate(o.baseRate) || !num(o.margin, -10, 40) || (o.afterRate != null && !rate(o.afterRate))) bad.push('post-promo rate')
    if (!num(o.insurancePerYear, 0, MAX_MONEY) || !num(o.upfrontFees, 0, MAX_MONEY)) bad.push('fees')
    if (bad.length) out.push(`Offer ${i + 1}${o.bank ? ` (${o.bank})` : ''}: invalid ${bad.join(', ')}`)
  })
  const p = d.profile
  for (const k of ['monthlyIncome', 'livingCosts', 'otherDebtPayments', 'otherFixedCosts', 'savings', 'emergencyFund'] as const) {
    const v = (p as unknown as Record<string, unknown>)[k]
    if (v != null && !num(v, 0, MAX_MONEY)) out.push('Budget: a value is negative or not a number')
  }
  return [...new Set(out)]
}

export type ImportResult = { ok: true; data: Saved } | { ok: false; reason: 'format' } | { ok: false; reason: 'values'; problems: string[] }

/** Đọc file nhập vào (bản 1 hoặc 2) và kiểm từng số. Không nhận file nếu có số không hợp lệ. */
export function readImport(text: string): ImportResult {
  let d: Saved | null
  try {
    d = migrate(JSON.parse(text))
  } catch {
    d = null
  }
  if (!d) return { ok: false, reason: 'format' }
  const problems = importProblems(d)
  return problems.length ? { ok: false, reason: 'values', problems } : { ok: true, data: d }
}

/** Giữ lại cho test cũ: null nếu không đọc được hoặc có số không hợp lệ. */
export function parseImport(text: string): Saved | null {
  const r = readImport(text)
  return r.ok ? r.data : null
}

const BEFORE_IMPORT = 'floaty.truoc-khi-nhap'
/** Giữ bản dữ liệu ngay trước lần nhập file gần nhất, để khôi phục sau khi hết 8 giây hoàn tác. */
export function keepBeforeImport(d: Saved): void {
  try {
    localStorage.setItem(BEFORE_IMPORT, JSON.stringify({ at: new Date().toISOString(), data: d }))
  } catch {
    /* bộ nhớ đầy: bỏ qua */
  }
}
export function beforeImport(): { at: string; data: Saved } | null {
  try {
    const raw = localStorage.getItem(BEFORE_IMPORT)
    if (!raw) return null
    const x = JSON.parse(raw)
    const data = migrate(x.data)
    return data ? { at: x.at, data } : null
  } catch {
    return null
  }
}
export function dropBeforeImport(): void {
  try {
    localStorage.removeItem(BEFORE_IMPORT)
  } catch {
    /* bỏ qua */
  }
}
