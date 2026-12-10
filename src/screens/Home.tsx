import type { LoanState } from '../domain/fields'
import type { Loan } from '../domain/types'

export const STATE_BG: Record<LoanState, string> = {
  draft: 'var(--unk)',
  unsigned: 'var(--sand)',
  promo: 'var(--sky)',
  floating: 'var(--lilac)',
  settled: 'var(--good)',
}

export function KindIcon({ kind }: { kind: Loan['kind'] }) {
  return kind === 'home' ? (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#2b2622" strokeWidth="2.2" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 11l8-6 8 6v8a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z" />
      <rect x="10" y="14" width="4" height="6" />
    </svg>
  ) : (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#2b2622" strokeWidth="2.2" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 15v-3l2-5h14l2 5v3a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z" />
      <circle cx="7.5" cy="16.5" r="2" fill="#fff" />
      <circle cx="16.5" cy="16.5" r="2" fill="#fff" />
    </svg>
  )
}

