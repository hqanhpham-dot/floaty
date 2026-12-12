import { useStore } from '../App'
import { addMonths, fmtVN } from '../domain/dates'
import { isTrackable, loanNow } from '../domain/forecast'
import { money } from '../domain/format'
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

type CalItem = { date: string; title: string; detail: string; loan: Loan; bg: string; href: string }

/** Lịch khoản vay: kỳ trả 3 tháng tới và các mốc hợp đồng, xếp theo ngày, chia theo tháng. */
export function AllMilestones() {
  const { loans, today } = useStore()
  const until = addMonths(today, 3)
  const items: CalItem[] = []
  for (const l of loans.filter((x) => !x.settled)) {
    for (const m of milestones(l, 2, today).filter((m) => m.kind !== 'end'))
      items.push({ date: m.date, title: m.title, detail: m.detail, loan: l, bg: BG[m.kind], href: `#/vay/${l.id}/moc` })
    if (isTrackable(l, today)) {
      const n = loanNow(l, today)
      for (const r of n.rows.filter((r) => r.date >= today && r.date <= until))
        items.push({
          date: r.date,
          title: n.unknown.has(r.k) ? `Kỳ trả ${r.k}: chưa biết số tiền` : `Kỳ trả ${r.k}: khoảng ${money(r.payment)}`,
          detail: n.unknown.has(r.k) ? 'Chưa có lãi sau ưu đãi.' : 'Số ước tính. Số chính xác là số ngân hàng báo.',
          loan: l,
          bg: 'var(--butter-s)',
          href: `#/vay/${l.id}/da-tra`,
        })
    }
  }
  items.sort((a, b) => a.date.localeCompare(b.date))
  const shown = items.slice(0, 30)
  const months = [...new Set(shown.map((x) => x.date.slice(0, 7)))]
  return (
    <>
      <p className="hi">Floaty</p>
      <h1>Lịch khoản vay</h1>
      <p className="lead">Kỳ trả trong 3 tháng tới và các mốc như hết ưu đãi, ngày đổi lãi, phí trả trước giảm.</p>
      {shown.length === 0 ? (
        <div className="hero" style={{ paddingTop: 8 }}>
          <Mascot size={120} />
          <p className="lead">Chưa có gì trong lịch. Khi bạn nhập khoản vay có ngày giải ngân và thời hạn vay, Floaty sẽ xếp các kỳ trả và mốc vào đây.</p>
          <a className="btn" href="#/them">
            Thêm khoản vay
          </a>
        </div>
      ) : (
        <>
          {months.map((ym) => (
            <section key={ym} className="sec" aria-label={`Tháng ${Number(ym.slice(5))}/${ym.slice(0, 4)}`}>
              <h2>
                Tháng {Number(ym.slice(5))}/{ym.slice(0, 4)}
              </h2>
              {shown
                .filter((x) => x.date.startsWith(ym))
                .map((x, i) => (
                  <a className="row" key={i} href={x.href} style={{ textDecoration: 'none', color: 'inherit' }}>
                    <span className="date" style={{ background: x.bg }}>
                      <b>{x.date.slice(8)}</b>
                      <span>th {Number(x.date.slice(5, 7))}</span>
                    </span>
                    <span>
                      <b style={{ fontWeight: 900 }}>{x.title}</b>
                      <small>{x.loan.name}</small>
                      <small>{x.detail}</small>
                    </span>
                  </a>
                ))}
            </section>
          ))}
          <p className="note">
            Hôm nay là {fmtVN(today)}. Floaty không tự gửi thông báo. Muốn được nhắc, bạn mở từng khoản vay, vào “Mốc và nhắc” rồi thêm các mốc vào lịch
            điện thoại; lịch điện thoại sẽ nhắc bạn.
          </p>
        </>
      )}
    </>
  )
}
