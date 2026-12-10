import { useStore } from '../App'
import { addMonths, fmtVN } from '../domain/dates'
import { promoMonths } from '../domain/calc'
import { STATE_LABEL, loanState, type LoanState } from '../domain/fields'
import { money, pct } from '../domain/format'
import { sampleLoans } from '../domain/samples'
import type { Loan } from '../domain/types'
import { Mascot } from '../ui/parts'

export const STATE_BG: Record<LoanState, string> = {
  draft: 'var(--butter)',
  unsigned: 'var(--lilac)',
  promo: 'var(--sky)',
  floating: 'var(--coral)',
  settled: 'var(--sage)',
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

function oneLine(l: Loan, today: string): string {
  const s = loanState(l, today)
  if (s === 'draft') return 'Còn thiếu vài ô để tính'
  if (s === 'unsigned') return `${money(l.principal)} · chưa giải ngân`
  if (s === 'promo') return `${money(l.principal)} · hết ưu đãi ${fmtVN(addMonths(l.disbursedOn, promoMonths(l)))}`
  if (s === 'floating') {
    const last = l.rateLog.at(-1)
    return last ? `Lãi bạn ghi gần nhất: ${pct(last.rate)}` : 'Đã hết ưu đãi'
  }
  return 'Đã tất toán'
}

export function HomeScreen() {
  const { loans, today, upsert } = useStore()
  const addSamples = () => {
    for (const s of sampleLoans(today)) if (!loans.some((l) => l.id === s.id)) upsert(s)
  }

  if (loans.length === 0)
    return (
      <div className="hero">
        <Mascot size={150} />
        <h1>Hết ưu đãi, mỗi tháng bạn trả bao nhiêu?</h1>
        <p className="lead">
          Floaty đọc các con số trong hợp đồng vay mua nhà, mua xe của bạn, cho bạn thử trước vài mức lãi, và nhắc trước các mốc
          quan trọng.
        </p>
        <a className="btn" href="#/them">
          Thêm khoản vay
        </a>
        <button className="btn sec" onClick={addSamples}>
          Xem hai khoản vay mẫu
        </button>
        <p className="note" style={{ textAlign: 'center' }}>
          Không cần tài khoản. Dữ liệu chỉ nằm trên máy này.
        </p>
      </div>
    )

  return (
    <>
      <p className="hi">Floaty</p>
      <h1>Khoản vay của bạn</h1>
      {loans.map((l) => {
        const s = loanState(l, today)
        return (
          <a key={l.id} className="loanrow" href={`#/vay/${l.id}`}>
            <span className="blob" style={{ background: STATE_BG[s] }}>
              <KindIcon kind={l.kind} />
            </span>
            <span style={{ flex: 1 }}>
              <b>{l.name}</b>
              <span>{oneLine(l, today)}</span>
            </span>
            <span className="pill" style={{ background: 'var(--bg)' }}>
              {STATE_LABEL[s]}
            </span>
          </a>
        )
      })}
      <a className="btn" href="#/them">
        Thêm khoản vay
      </a>
      {!loans.some((l) => l.isSample) && (
        <button className="btn sec" onClick={addSamples}>
          Thêm hai khoản vay mẫu
        </button>
      )}
    </>
  )
}
