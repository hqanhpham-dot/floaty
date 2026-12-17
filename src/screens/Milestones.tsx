import { useStore } from '../App'
import { MON, addMonths, fmtMonth, fmtVN } from '../domain/dates'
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
            <b>{Number(m.date.slice(8))}</b>
            <span>
              {MON[Number(m.date.slice(5, 7)) - 1]} ’{m.date.slice(2, 4)}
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
      <h1>Dates and reminders</h1>
      <p className="lead">Add these dates to your phone's calendar. Each one reminds you 60, 30 and 7 days ahead, so you have time to ask your bank or set money aside.</p>
      {ms.length === 0 ? (
        <p className="lead">To create dates, Floaty needs a checked disbursement date and loan term.</p>
      ) : (
        <>
          <List items={ms.map((m) => ({ m }))} />
          <button className="btn" onClick={() => {
            download(`floaty-${loan.kind}-loan-reminders.ics`, toICS(loan, ms), 'text/calendar')
            track('ics_downloaded', { loanId: loan.id })
          }}>
            Add to calendar (.ics)
          </button>
        </>
      )}
      {loan.fields.resetEveryMonths !== 'confirmed' && (
        <p className="note">You haven't entered the rate reset period, so there are no reset dates yet.</p>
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
          title: n.unknown.has(r.k) ? `Payment ${r.k}: amount unknown` : `Payment ${r.k}: about ${money(r.payment)}`,
          detail: n.unknown.has(r.k) ? 'No post-promo rate yet.' : 'Estimate. The exact amount is what your bank tells you.',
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
      <h1>Loan calendar</h1>
      <p className="lead">Payments in the next 3 months, plus dates like promo end, rate resets and prepayment fee drops.</p>
      {shown.length === 0 ? (
        <div className="hero" style={{ paddingTop: 8 }}>
          <Mascot size={120} />
          <p className="lead">Nothing here yet. Once you add a loan with a disbursement date and term, Floaty lists its payments and key dates here.</p>
          <a className="btn" href="#/them">
            Add a loan
          </a>
        </div>
      ) : (
        <>
          {months.map((ym) => (
            <section key={ym} className="sec" aria-label={fmtMonth(ym)}>
              <h2>
                {fmtMonth(ym)}
              </h2>
              {shown
                .filter((x) => x.date.startsWith(ym))
                .map((x, i) => (
                  <a className="row" key={i} href={x.href} style={{ textDecoration: 'none', color: 'inherit' }}>
                    <span className="date" style={{ background: x.bg }}>
                      <b>{Number(x.date.slice(8))}</b>
                      <span>{MON[Number(x.date.slice(5, 7)) - 1]}</span>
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
            Today is {fmtVN(today)}. Floaty doesn't send notifications. For reminders, open each loan, go to “Dates and reminders” and add the dates to your phone's
            calendar; your calendar will remind you.
          </p>
        </>
      )}
    </>
  )
}
