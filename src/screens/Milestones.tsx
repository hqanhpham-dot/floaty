import { useStore } from '../App'
import { fmtVN } from '../domain/dates'
import { milestones, toICS, type Milestone } from '../domain/milestones'
import type { Loan } from '../domain/types'
import { Mascot, Top, download } from '../ui/parts'

const BG: Record<Milestone['kind'], string> = {
  promo_end: 'var(--coral-s)',
  reset: 'var(--sky-s)',
  fee_step: 'var(--sage-s)',
  end: 'var(--lilac-s)',
}

function List({ items }: { items: { m: Milestone; loan?: Loan }[] }) {
  return (
    <>
      {items.map(({ m, loan }, i) => (
        <div className="row" key={i}>
          <span className="date" style={{ background: BG[m.kind] }}>
            <b>{m.date.slice(8)}</b>
            <span>
              th {Number(m.date.slice(5, 7))}/{m.date.slice(2, 4)}
            </span>
          </span>
          <span>
            <b style={{ fontWeight: 900 }}>{m.title}</b>
            {loan && <small>{loan.name}</small>}
            <small>{m.detail}</small>
          </span>
        </div>
      ))}
    </>
  )
}

export function MilestonesScreen({ loan }: { loan: Loan }) {
  const { today, track } = useStore()
  const ms = milestones(loan, 4, today)
  return (
    <>
      <Top back={`#/vay/${loan.id}`} where={loan.name} />
      <h1>Mốc và nhắc</h1>
      <p className="lead">Thêm các mốc vào lịch điện thoại. Mỗi mốc có nhắc trước 60, 30 và 7 ngày, để bạn kịp hỏi ngân hàng hoặc chuẩn bị tiền.</p>
      {ms.length === 0 ? (
        <p className="lead">Để tạo mốc, Floaty cần ngày giải ngân và thời hạn vay bạn đã kiểm.</p>
      ) : (
        <>
          <List items={ms.map((m) => ({ m }))} />
          <button className="btn" onClick={() => {
            download(`floaty-${loan.id}.ics`, toICS(loan, ms), 'text/calendar')
            track('ics_downloaded', { loanId: loan.id })
          }}>
            Thêm vào lịch (.ics)
          </button>
        </>
      )}
      {loan.fields.resetEveryMonths !== 'confirmed' && (
        <p className="note">Bạn chưa nhập chu kỳ điều chỉnh lãi, nên chưa có các ngày đổi lãi.</p>
      )}
    </>
  )
}

export function AllMilestones() {
  const { loans, today } = useStore()
  const items = loans
    .filter((l) => !l.settled)
    .flatMap((l) => milestones(l, 2, today).filter((m) => m.kind !== 'end').map((m) => ({ m, loan: l })))
    .sort((a, b) => a.m.date.localeCompare(b.m.date))
    .slice(0, 12)
  return (
    <>
      <p className="hi">Floaty</p>
      <h1>Các mốc sắp tới</h1>
      {items.length === 0 ? (
        <div className="hero" style={{ paddingTop: 8 }}>
          <Mascot size={120} />
          <p className="lead">Chưa có mốc nào. Thêm khoản vay để Floaty tính ngày hết ưu đãi và các ngày điều chỉnh lãi.</p>
          <a className="btn" href="#/them">
            Thêm khoản vay
          </a>
        </div>
      ) : (
        <>
          <List items={items} />
          <p className="note">Hôm nay là {fmtVN(today)}.</p>
        </>
      )}
    </>
  )
}
