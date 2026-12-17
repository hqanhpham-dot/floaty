import { useState } from 'react'
import { blankProfile, type Saved } from '../domain/store'
import { backupFileName, backupSnoozedUntil, lastBackupAt, markBackedUp, needsBackup, snoozeBackup } from '../domain/backup'
import { useStore } from '../App'
import { ACTION_TAG, allActions, type Action } from '../domain/actions'
import { MON, addMonths, fmtMonth, fmtVN } from '../domain/dates'
import { promoMonths } from '../domain/calc'
import { STATE_LABEL, loanState, type LoanState } from '../domain/fields'
import { forecast, isTrackable, overview, promoJump } from '../domain/forecast'
import { currentFloatRate, forecast, isTrackable, overview, promoJump } from '../domain/forecast'
import { STATE_LABEL, loanState } from '../domain/fields'
import { currentFloatRate, forecast, householdPaidNote, isTrackable, overview, promoJump } from '../domain/forecast'
import { money, pct } from '../domain/format'
import { money, pct, plural } from '../domain/format'
import { affordability, cashSafety, household, LEVEL_LABEL, loanHealth, worse, STRESS, type Level } from '../domain/health'
import type { Loan } from '../domain/types'
import { LevelPill, Term, download, useToast } from '../ui/parts'
import { KindIcon } from './Home'
import { Landing } from './Landing'

function oneLine(l: Loan, today: string): string {
  const s = loanState(l, today)
  if (s === 'draft') return 'A few numbers missing'
  if (s === 'unsigned') return `${money(l.principal)} · not disbursed`
  if (s === 'promo') return `${money(l.principal)} · promo ends ${fmtVN(addMonths(l.disbursedOn, promoMonths(l)))}`
  if (s === 'floating') {
    const cr = currentFloatRate(l, today)
    return cr?.source === 'log' ? `Lãi đang áp dụng (bạn ghi): ${pct(cr.rate)}` : 'Đã hết ưu đãi, chưa ghi lãi mới'
    return cr?.source === 'log' ? (cr.fromOffer ? `Rate ${pct(cr.rate)}, as offered by the bank` : `Current rate ${pct(cr.rate)}, logged by you`) : 'Promo ended, no new rate logged'
  }
  return 'Paid off'
}

/** Nhắc sao lưu: hiện khi có khoản vay thật mà chưa sao lưu, hoặc lần cuối đã quá 30 ngày. Bấm là tải file luôn. */
function BackupCard() {
  const { loans, offers, profile, events, track } = useStore()
  const [, bump] = useState(0)
  const [toast, say] = useToast()
  const last = lastBackupAt()
  if (!needsBackup(loans, last, backupSnoozedUntil(), new Date())) return toast
  const save = () => {
    const d: Saved = { version: 2, loans, offers, profile, events }
    try {
      download(backupFileName(), JSON.stringify(d, null, 2), 'application/json')
      markBackedUp()
      track('backup_saved', { via: 'reminder' })
      say('Backup file saved. Keep it somewhere safe, like your email or cloud drive.')
    } catch {
      say('This browser won’t download the file. Try another browser.')
    }
    bump((n) => n + 1)
  }
  const later = () => {
    snoozeBackup()
    bump((n) => n + 1)
  }
  return (
    <section className="card backup-card" aria-labelledby="backup-h">
      <b id="backup-h" style={{ fontWeight: 900 }}>Back up your data</b>
      <p className="hint" style={{ margin: '6px 0 10px' }}>
        Your loans are saved only in this browser. If browser data is cleared, they are gone.{' '}
        {last ? `Your last backup was on ${fmtVN(last.slice(0, 10))}.` : 'You have not saved a backup yet.'}
      </p>
      <div className="acts">
        <button className="btn sec" onClick={save}>Save backup file</button>
        <button className="chip" onClick={later}>Not now</button>
      </div>
      {toast}
    </section>
  )
}

const ACTION_LEVEL: Record<Action['level'], 'high' | 'watch' | 'info'> = { high: 'high', watch: 'watch', info: 'info' }

/** Đi thử với dữ liệu mẫu: 4 bước, mỗi bước mở một màn có sẵn. Xoá mẫu bằng một nút. */
function SampleTour() {
  const { loans, withUndo, resetSamples } = useStore()
  const home = loans.find((l) => l.id === 'mau-nha') ?? loans.find((l) => l.isSample)
  const realCount = loans.filter((l) => !l.isSample).length
  const steps = home
    ? [
        { href: `#/vay/${home.id}`, t: 'Open a loan', d: 'What you pay each month after the promo, and where each number comes from.' },
        { href: `#/vay/${home.id}/kich-ban`, t: 'Try rate changes', d: 'How your monthly payment changes if rates rise 2–3 points.' },
        { href: `#/vay/${home.id}/thang-nay`, t: 'Monthly check-in', d: 'What you do each month: log new rates, log payments, review the balance.' },
        { href: '#/goi-vay', t: 'Compare two offers', d: 'If you haven\'t borrowed yet or are thinking of switching banks.' },
      ]
    : []
  return (
    <section className="card tour" aria-labelledby="tour-h">
      <h2 id="tour-h">You are viewing sample data</h2>
      <p className="hint" style={{ marginTop: 0 }}>
        Loans tagged “Sample” are built from borrowers' stories in the press, not yours. Try the 4 steps below to see what Floaty does. When you're ready, tap “Clear sample and start” to enter your own loan.
      </p>
      <ol>
        {steps.map((x) => (
          <li key={x.href}>
            <a href={x.href}>
              <b>{x.t}</b>
              <span>{x.d}</span>
            </a>
          </li>
        ))}
      </ol>
      <button
        className="btn sec"
        onClick={() => {
          withUndo('Sample data cleared', (d) => ({
            ...d,
            loans: d.loans.filter((l) => !l.isSample),
            offers: d.offers.filter((o) => !o.isSample),
            profile: d.profile.isSample ? blankProfile() : d.profile,
          }))
          if (!realCount) window.location.hash = '#/them'
        }}
      >
        {realCount ? 'Clear sample data' : 'Clear sample and start'}
      </button>
      <button className="link-btn" onClick={resetSamples}>
        Reset the sample
      </button>
    </section>
  )
}

export function Dashboard() {
  const { loans, profile, today } = useStore()
  if (loans.length === 0) return <Landing />

  const ov = overview(loans, today)
  const actions = allActions(loans, today)
  const urgent = actions.filter((a) => a.level === 'high').length
  const todo = actions.filter((a) => a.level !== 'info').length
  const headline = urgent ? `${urgent} thing${urgent > 1 ? 's' : ''} to do soon` : todo ? `${todo} thing${todo > 1 ? 's' : ''} waiting for you` : 'Nothing to do right now'
  const active = loans.filter((l) => !l.settled)
  const h = household(loans, profile, today)
  const afford = affordability(h)
  const cash = cashSafety(h, profile)
  const fc = forecast(loans, today, 6, STRESS)
  const fcMax = Math.max(1, ...fc.map((f) => f.stress))
  const hasFc = fc.some((f) => f.base > 0)
  const jumps = active.map((l) => ({ l, j: promoJump(l, today) })).filter((x) => x.j && x.j.date <= addMonths(today, 6))
  const isSample = loans.some((l) => l.isSample)
  const first = [...ov.nextPayments].sort((a, b) => a.date.localeCompare(b.date))[0]
  const paidNote = householdPaidNote(loans, today)
  const firstGap = active.find((l) => !isTrackable(l, today) && loanState(l, today) === 'draft')

  return (
    <>
      <p className="hi">Floaty</p>
      <h1>{headline}</h1>

      <section className="ov" aria-label="What you pay this month">
        <small>{first ? `Next payment, ${fmtVN(first.date)}` : 'Next payment'}</small>
        <div className="num">{first ? (first.amount == null ? 'Unknown' : money(first.amount)) : '—'}</div>
        <p className="note2" style={{ marginTop: 4 }}>
          {first ? `${first.name}${first.amount == null ? ', post-promo rate unknown' : ''}${first.amount != null && first.recorded >= first.amount - 1000 ? ', logged as paid' : ''}` : 'No loans being repaid yet.'}
        </p>
        <div className="stats">
          <div>
            <small>Due in the next 30 days</small>
            <b>{ov.tracked ? money(ov.due30) : '—'}{ov.due30Partial ? '*' : ''}</b>
          </div>
          <div>
            <small>Đang theo dõi được</small>
            <b>{ov.tracked}</b>
          </div>
        </div>
        <p className="note2">Dư nợ ước tính theo lịch, giả định các kỳ trước đã trả đủ và đúng hạn. Số ngân hàng báo mới là số chính xác.</p>
        <p className="note2">
          {Object.entries(ov.states)
            .map(([s, n]) => `${n} ${STATE_LABEL[s as LoanState].toLowerCase()}`)
            .join(' · ')}
            <small>Dư nợ theo lịch</small>
            <small>Scheduled balance</small>
            <b>{ov.tracked ? money(ov.balance) : '—'}</b>
          </div>
        </div>
        <p className="note2">
          {paidNote.text} Số chính xác xem trong ứng dụng ngân hàng.
          {ov.due30Partial ? ' * Chưa gồm kỳ chưa biết lãi.' : ''}
        </p>
        {paidNote.issues.map((i) => (
          <a key={i.loanId} className="note2 ov-warn" href={`#/vay/${i.loanId}/da-tra`}>
            {i.name}: {i.text}. Dư nợ thật có thể cao hơn. Xem các lần trả →
          {paidNote.text} Check your bank app for the exact figure.
          {ov.due30Partial ? ' * Excludes payments with an unknown rate.' : ''}
        </p>
        {paidNote.issues.map((i) => (
          <a key={i.loanId} className="note2 ov-warn" href={`#/vay/${i.loanId}/da-tra`}>
            {i.name}: {i.text}. Your real balance may be higher. See payments →
          </a>
        ))}
      </section>
      {ov.tracked < ov.count && (
        <p className="hint" role="status">
          {ov.count - ov.tracked} khoản chưa đủ số đã xác nhận hoặc chưa giải ngân nên chưa cộng vào.{' '}
          {firstGap && (
            <a className="link" href={`#/vay/${firstGap.id}`}>
              Bổ sung {firstGap.name}
          {plural(ov.count - ov.tracked, 'loan')} not included because numbers are missing or the loan isn't disbursed yet.{' '}
          {firstGap && (
            <a className="link" href={`#/vay/${firstGap.id}`}>
              Complete {firstGap.name}
            </a>
          )}
        </p>
      )}

      <section className="sec" aria-labelledby="next-h">
        <div className="sec-h">
          <h2 id="next-h">Kỳ trả tới</h2>
        </div>
        {ov.nextPayments.length === 0 ? (
          <div className="list">
            <div className="li">
              <span>
                <b>Chưa có kỳ trả nào để hiện</b>
                <p>Cần khoản vay đã giải ngân, có số tiền, kỳ hạn, lãi ưu đãi và ngày giải ngân đã xác nhận.</p>
              </span>
            </div>
          </div>
        ) : (
          <>
            <div className="list">
              {ov.nextPayments.map((p) => (
                <a key={p.loanId} className="li" href={`#/vay/${p.loanId}/lich-tra`}>
                  <span className="date-chip" aria-hidden="true">
                    <b>{p.date.slice(8)}</b>
                    <span>th {Number(p.date.slice(5, 7))}</span>
                  </span>
                  <span style={{ flex: 1 }}>
                    <b>{p.amount == null ? 'Chưa biết số tiền' : money(p.amount)}</b>
                    <p>
                      {p.name} · ngày {fmtVN(p.date)}
                      {p.amount == null ? ' · chưa biết lãi sau ưu đãi' : ''}
                    </p>
                  </span>
                </a>
              ))}
            </div>
            <p className="hint">
              Tổng phải trả trong 30 ngày tới: <b>{money(ov.due30)}</b>
              {ov.due30Partial ? ', chưa gồm kỳ chưa biết lãi' : ''}. Số tiền theo lịch ước tính, ngân hàng báo mới là số chính xác.
            </p>
          </>
        )}
      </section>

      <section className="sec" aria-labelledby="next-h">
        <div className="sec-h">
          <h2 id="next-h">Kỳ trả tới</h2>
        </div>
        {ov.nextPayments.length === 0 ? (
          <div className="list">
            <div className="li">
              <span>
                <b>Chưa có kỳ trả nào để hiện</b>
                <p>Cần khoản vay đã giải ngân, có số tiền, kỳ hạn, lãi ưu đãi và ngày giải ngân đã xác nhận.</p>
              </span>
            </div>
          </div>
        ) : (
          <>
            <div className="list">
              {ov.nextPayments.map((p) => (
                <a key={p.loanId} className="li" href={`#/vay/${p.loanId}/da-tra`}>
                  <span className="date-chip" aria-hidden="true">
                    <b>{p.date.slice(8)}</b>
                    <span>th {Number(p.date.slice(5, 7))}</span>
                  </span>
                  <span style={{ flex: 1 }}>
                    <b>{p.amount == null ? 'Chưa biết số tiền' : money(p.amount)}</b>
                    <p>
                      {p.name} · ngày {fmtVN(p.date)}
                      {p.amount == null ? ' · chưa biết lãi sau ưu đãi' : ''}
                      {p.recorded > 0 && p.amount != null && p.recorded >= p.amount - 1000 ? ' · bạn đã ghi trả' : ''}
                      {p.recorded > 0 && (p.amount == null || p.recorded < p.amount - 1000) ? ` · đã ghi ${money(p.recorded)}` : ''}
                    </p>
                  </span>
                </a>
              ))}
            </div>
            <p className="hint">
              Tổng phải trả trong 30 ngày tới: <b>{money(ov.due30)}</b>
              {ov.due30Partial ? ', chưa gồm kỳ chưa biết lãi' : ''}. Số tiền theo lịch ước tính, ngân hàng báo mới là số chính xác.
            </p>
          </>
        )}
      </section>
      <BackupCard />
      {isSample && <SampleTour />}

      <section className="sec" aria-labelledby="todo-h">
        <div className="sec-h">
          <h2 id="todo-h">Việc cần làm</h2>
          {actions.length > 3 && <span className="hint">{actions.length} mục</span>}
          <h2 id="todo-h">To do</h2>
          {actions.length > 3 && <span className="hint">{actions.length} items</span>}
        </div>
        {actions.length === 0 ? (
          <div className="list">
            <div className="li">
              <span>
                <b>3 tháng tới chưa có mốc nào</b>
                <p>Khi gần hết ưu đãi, sắp tới kỳ đổi lãi hoặc phí trả trước sắp giảm, việc cần làm sẽ hiện ở đây.</p>
                <b>Nothing in the next 3 months</b>
                <p>When a promo is about to end, a rate reset is near or a prepayment fee is about to drop, tasks show up here.</p>
              </span>
            </div>
          </div>
        ) : (
          <div className="list">
            {actions.slice(0, 3).map((a) => (
              <a key={a.id} className="li" href={a.cta.href}>
                <span style={{ flex: 1 }}>
                  <LevelPill level={ACTION_LEVEL[a.level]}>{ACTION_TAG[a.level]}</LevelPill>
                  <b style={{ marginTop: 6 }}>{a.title}</b>
                  <p>{a.reason}</p>
                  <span className="go">{a.cta.label} →</span>
                </span>
              </a>
            ))}
          </div>
        )}
        {actions.length > 3 && (
          <details className="more">
            <summary>Xem thêm {actions.length - 3} việc</summary>
            <summary>{actions.length - 3} more</summary>
            <div className="list" style={{ marginTop: 10 }}>
              {actions.slice(3).map((a) => (
                <a key={a.id} className="li" href={a.cta.href}>
                  <span style={{ flex: 1 }}>
                    <b>{a.title}</b>
                    <p>{a.reason}</p>
                    <span className="go">{a.cta.label} →</span>
                  </span>
                </a>
              ))}
            </div>
          </details>
        )}
      </section>

      <section className="sec" aria-labelledby="next-h">
        <div className="sec-h">
          <h2 id="next-h">Upcoming payments</h2>
        </div>
        {ov.nextPayments.length === 0 ? (
          <div className="list">
            <div className="li">
              <span>
                <b>No payments yet</b>
                <p>Once a loan is disbursed and you have checked its amount, term, promo rate and disbursement date, payments show up here.</p>
              </span>
            </div>
          </div>
        ) : (
          <>
            <div className="list">
              {ov.nextPayments.map((p) => (
                <a key={p.loanId} className="li" href={`#/vay/${p.loanId}/da-tra`}>
                  <span className="date-chip" aria-hidden="true">
                    <b>{Number(p.date.slice(8))}</b>
                    <span>{MON[Number(p.date.slice(5, 7)) - 1]}</span>
                  </span>
                  <span style={{ flex: 1 }}>
                    <b>{p.amount == null ? 'Amount unknown' : money(p.amount)}</b>
                    <p>
                      {p.name} · {fmtVN(p.date)}
                      {p.amount == null ? ' · post-promo rate unknown' : ''}
                      {p.recorded > 0 && p.amount != null && p.recorded >= p.amount - 1000 ? ' · logged as paid' : ''}
                      {p.recorded > 0 && (p.amount == null || p.recorded < p.amount - 1000) ? ` · logged ${money(p.recorded)}` : ''}
                    </p>
                  </span>
                </a>
              ))}
            </div>
          </>
        )}
      </section>

      {jumps.length > 0 && (
        <section className="sec" aria-labelledby="rate-h">
          <div className="sec-h">
            <h2 id="rate-h">Rate changes ahead</h2>
          </div>
        {(
          <div className="list" style={{ marginTop: 12 }}>
            {jumps.map(({ l, j }) => (
              <a key={l.id} className="li" href={`#/vay/${l.id}/kich-ban`}>
                <span style={{ flex: 1 }}>
                  <b>Promo ends {fmtVN(j!.date)}</b>
                  <p>
                    {l.name}: from {money(j!.before)} to about {money(j!.after)} per payment
                    {j!.fromLog ? (
                      <>, at the {pct(j!.afterRate)} rate you logged.</>
                    ) : (
                      <>
                        {' '}by the formula <Term k="lai-co-so">base rate</Term> + <Term k="bien-do">margin</Term>.
                      </>
                    )}
                  </p>
                </span>
              </a>
            ))}
            {hasFc && (
              <div className="li">
                <span>
                  <b>If the base rate rises {STRESS} points</b>
                  <p>
                    Your highest month could rise by about {money(Math.max(...fc.map((f) => f.stress - f.base)))}. Applied only from each loan's next rate change
                    vay.
                  </p>
                </span>
              </div>
            )}
          </div>
        )}
        </section>
      )}

      <section className="sec">
        <div className="sec-h">
          <h2>Khoản vay</h2>
          <a href="#/moc">Lịch khoản vay</a>
          <h2>Loans</h2>
          <a href="#/moc">Loan calendar</a>
        </div>
        {loans.map((l) => {
          const s = loanState(l, today)
          return (
            <a key={l.id} className="loanrow" href={`#/vay/${l.id}`}>
              <span className={`blob s-${s}`}>
                <KindIcon kind={l.kind} />
              </span>
              <span style={{ flex: 1 }}>
                <b>
                  {l.name}
                  {l.isSample && <span className="sample-tag">Sample</span>}
                </b>
                <span>{oneLine(l, today)}</span>
              </span>
              <span className="pill" style={{ background: 'var(--bg)' }}>
                {STATE_LABEL[s]}
              </span>
            </a>
          )
        })}
        <a className="btn" href="#/them">
          Add a loan
        </a>
      </section>
      <section className="sec">
        <div className="sec-h">
          <h2>Are your loans OK?</h2>
        </div>
        <div className="list">
          {[afford, cash].map((c) => (
            <a key={c.key} className="li" href="#/thu-chi">
              <span style={{ flex: 1 }}>
                <b>{c.title}</b>
                <p>{c.reason}</p>
              </span>
              <span className="right">
                <LevelPill level={c.level}>{LEVEL_LABEL[c.level]}</LevelPill>
              </span>
            </a>
          ))}
          {active.map((l) => {
            const cs = loanHealth(l, loans, profile, today).filter((c) => c.key === 'rate' || c.key === 'fees' || c.key === 'data')
            const lv = cs.reduce<Level>((m, c) => worse(m, c.level), 'unknown')
            const worst = cs.find((c) => c.level === lv) ?? cs[0]
            return (
              <a key={l.id} className="li" href={`#/vay/${l.id}/suc-khoe`}>
                <span style={{ flex: 1 }}>
                  <b>{l.name}</b>
                  <p>
                    {worst.title}: {worst.reason}
                  </p>
                </span>
                <span className="right">
                  <LevelPill level={lv}>{LEVEL_LABEL[lv]}</LevelPill>
                </span>
              </a>
            )
          })}
        </div>
        <p className="note">Floaty doesn't score loans. Tap a row to see why.</p>
      </section>

      <section className="sec">
        <div className="sec-h">
          <h2>Next 6 months</h2>
        </div>
        {hasFc ? (
          <div className="fc">
            {fc.map((f) => (
              <div className="rowm" key={f.ym}>
                <span>T{Number(f.ym.slice(5))}</span>
                <div className="track" role="img" aria-label={`Tháng ${f.ym}: ${money(f.base)}${f.stress > f.base ? `, nếu lãi tăng ${STRESS} điểm ${money(f.stress)}` : ''}`}>
                <div className="track" role="img" aria-label={`${fmtMonth(f.ym)}: ${money(f.base)}${f.stress > f.base ? `, if rates rise ${STRESS} points ${money(f.stress)}` : ''}`}>
                  <i className="s" style={{ width: `${(f.stress / fcMax) * 100}%` }} />
                  <i className="b" style={{ width: `${(f.base / fcMax) * 100}%` }} />
                </div>
                <span className="val">
                  {money(f.base)}
                  {f.partial ? '*' : ''}
                </span>
              </div>
            ))}
            <div className="legend">
              <span>
                <i style={{ background: 'var(--ink)' }} />
                Payment at today's rates
              </span>
              <span>
                <i style={{ background: 'repeating-linear-gradient(135deg, var(--high) 0 4px, var(--high-s) 4px 7px)' }} />
                Extra if rates rise {STRESS} points
              </span>
            </div>
            {fc.some((f) => f.partial) && <p className="hint">* Excludes loans with an unknown post-promo rate.</p>}
          </div>
        ) : (
          <div className="list">
            <div className="li">
              <span>
                <b>Not enough data to look ahead</b>
                <p>You need at least one disbursed loan with an amount, term, promo rate and disbursement date.</p>
              </span>
            </div>
          </div>
        )}
      </section>

    </>
  )
}
