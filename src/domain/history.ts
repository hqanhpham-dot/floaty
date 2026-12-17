/** Ghi lịch sử sửa và phát hiện ô AI bị người dùng sửa, bằng cách so khoản vay trước và sau một thay đổi. */
import { fmtVN } from './dates'
import { FIELD_BY_KEY, STATUS_LABEL } from './fields'
import { money, pct, plural } from './format'
import type { FieldKey, HistoryEntry, Loan } from './types'

export function valueText(l: Loan, k: FieldKey): string {
  switch (k) {
    case 'principal':
      return money(l.principal)
    case 'disbursedOn':
      return fmtVN(l.disbursedOn)
    case 'termMonths':
      return `${l.termMonths} months`
    case 'method':
      return l.method === 'annuity' ? 'Annuity' : 'Equal principal'
    case 'promo':
      return l.promo.map((t) => `${pct(t.rate)} × ${t.months} months`).join(', ')
    case 'baseRate':
      return pct(l.baseRate)
    case 'margin':
      return pct(l.margin)
    case 'resetEveryMonths':
      return `every ${l.resetEveryMonths} months`
    case 'floorRate':
      return l.floorRate == null ? 'none' : pct(l.floorRate)
    case 'prepayFees':
      return l.prepayFees.map((f) => `year ${f.fromYear}+: ${pct(f.pct)}`).join(', ')
    case 'otherCloseFees':
      return money(l.otherCloseFees)
    case 'insurance':
      return l.insurance.required
        ? `Required, ${money(l.insurance.annualPremium)}/year${l.insurance.extraMarginIfOutside ? `, own policy +${pct(l.insurance.extraMarginIfOutside)}` : ''}${l.insurance.viaBank ? '' : ', own policy'}`
        : 'Not required'
    case 'monthlyIncome':
      return l.monthlyIncome ? money(l.monthlyIncome) : '—'
  }
}

function describe(l: Loan, k: FieldKey): string {
  const st = l.fields[k]
  if (st === 'empty') return STATUS_LABEL.empty
  if (st === 'not_in_contract') return STATUS_LABEL.not_in_contract
  return `${valueText(l, k)}${st === 'ai' ? ' (AI suggested)' : ''}`
}

export interface DiffResult {
  entries: HistoryEntry[]
  aiAccepted: FieldKey[]
  aiCorrected: FieldKey[]
}

export function diffLoan(prev: Loan, next: Loan, at: string): DiffResult {
  const entries: HistoryEntry[] = []
  const aiAccepted: FieldKey[] = []
  const aiCorrected: FieldKey[] = []
  for (const k of Object.keys(FIELD_BY_KEY) as FieldKey[]) {
    const a = describe(prev, k)
    const b = describe(next, k)
    const srcChanged = prev.sources[k] !== next.sources[k] && next.fields[k] === 'confirmed'
    if (a !== b || srcChanged) entries.push({ at, field: k, label: FIELD_BY_KEY[k].label, from: a, to: srcChanged && a === b ? `${b} · source: ${next.sources[k]}` : b })
    if (prev.fields[k] === 'ai' && next.fields[k] === 'confirmed') {
      if (valueText(prev, k) === valueText(next, k)) aiAccepted.push(k)
      else aiCorrected.push(k)
    }
  }
  if (prev.name !== next.name) entries.push({ at, field: 'name', label: 'Loan name', from: prev.name, to: next.name })
  if (prev.settled !== next.settled) entries.push({ at, field: 'settled', label: 'Payoff', from: prev.settled ? 'Paid off' : 'Active', to: next.settled ? 'Paid off' : 'Active' })
  if (prev.rateLog.length !== next.rateLog.length) {
    const last = next.rateLog.length > prev.rateLog.length ? next.rateLog.find((r) => !prev.rateLog.includes(r)) : null
    entries.push({ at, field: 'rateLog', label: 'Logged rates', from: plural(prev.rateLog.length, 'entry', 'entries'), to: last ? `added ${pct(last.rate)} from ${fmtVN(last.effectiveOn)}` : plural(next.rateLog.length, 'entry', 'entries') })
  }
  return { entries, aiAccepted, aiCorrected }
}

/** Gộp các lần sửa liên tiếp cùng một ô trong 2 phút (gõ từng chữ), giữ "từ" ban đầu. */
export function appendHistory(history: HistoryEntry[], entries: HistoryEntry[]): HistoryEntry[] {
  const h = [...history]
  for (const e of entries) {
    const last = h[h.length - 1]
    if (last && last.field === e.field && Date.parse(e.at) - Date.parse(last.at) < 120_000) {
      h[h.length - 1] = { ...last, to: e.to, at: e.at }
      if (last.from === e.to) h.pop()
    } else h.push(e)
  }
  return h.slice(-120)
}
