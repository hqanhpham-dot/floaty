import { emptyFields } from './fields'
import type { Loan, LoanKind } from './types'

const KEY = 'floaty.v1'

export interface Saved {
  version: 1
  loans: Loan[]
}

export function load(): Saved {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return { version: 1, loans: [] }
    const parsed = JSON.parse(raw) as Saved
    if (parsed.version !== 1 || !Array.isArray(parsed.loans)) return { version: 1, loans: [] }
    return parsed
  } catch {
    return { version: 1, loans: [] }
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
  }
}

/** Kiểm sơ bộ file nhập vào. */
export function parseImport(text: string): Saved | null {
  try {
    const d = JSON.parse(text) as Saved
    if (d.version !== 1 || !Array.isArray(d.loans)) return null
    if (!d.loans.every((l) => typeof l.id === 'string' && typeof l.principal === 'number' && l.fields)) return null
    return d
  } catch {
    return null
  }
}
