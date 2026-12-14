import { fmtVN } from '../domain/dates'
import type { Loan } from '../domain/types'
import { Top } from '../ui/parts'

const time = (iso: string) => {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : `${fmtVN(iso.slice(0, 10))} ${d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`
}

export function HistoryScreen({ loan }: { loan: Loan }) {
  const items = [...loan.history].reverse()
  return (
    <>
      <Top back={`#/vay/${loan.id}`} where={loan.name} />
      <h1>Edit history</h1>
      <p className="lead">Each row is a time you changed a number or checked a field. Edits within 2 minutes of each other are grouped into one row.</p>
      {items.length === 0 ? (
        <div className="list">
          <div className="li">
            <span>
              <b>No changes yet</b>
              <p>Whenever you edit or check a field, Floaty records it here.</p>
            </span>
          </div>
        </div>
      ) : (
        <div className="list">
          {items.map((h, i) => (
            <div key={i} className="li">
              <span style={{ flex: 1 }}>
                <b>{h.label}</b>
                <p>
                  {h.from || 'empty'} → {h.to || 'empty'}
                </p>
                <p className="hint" style={{ margin: '2px 0 0' }}>
                  {time(h.at)}
                </p>
              </span>
            </div>
          ))}
        </div>
      )}
      <p className="note">History is stored with the loan on this device, up to the latest 120 rows, and is included when you export a backup.</p>
    </>
  )
}
