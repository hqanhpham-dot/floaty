import { useState } from 'react'
import { useStore } from '../App'
import { MON, addMonths, fmtVN } from '../domain/dates'
import { periodsDue, promoMonths } from '../domain/calc'
import { loanNow, paidAssumption, paidStatus, planningFloatRate } from '../domain/forecast'
import { bankBalanceCheck, bankBalanceNote, loanNow, paidAssumption, paidStatus, planningFloatRate } from '../domain/forecast'
import { ACTION_TAG, loanActions } from '../domain/actions'
import { SAMPLE_NOTE } from '../domain/samples'
import { STATE_LABEL, canSchedule, checklistItems, loanState, FIELD_BY_KEY, FIELDS, SOURCE_NAME } from '../domain/fields'
import { valueText } from '../domain/history'
import { milestones } from '../domain/milestones'
import { money, pct, plural } from '../domain/format'
import type { Loan } from '../domain/types'
import { Estimate, LevelPill, Mascot, Top } from '../ui/parts'

export function LoanHome({ loan }: { loan: Loan }) {
  const { today, remove, withUndo } = useStore()
  const acts = loanActions(loan, today)
  const setSettled = (v: boolean) =>
    withUndo(v ? 'Marked as paid off' : 'Unmarked as paid off', (d) => ({ ...d, loans: d.loans.map((l) => (l.id === loan.id ? { ...l, settled: v } : l)) }))
  const [confirmDel, setConfirmDel] = useState(false)
  const s = loanState(loan, today)
  const items = checklistItems(loan)
  const clear = items.filter((f) => loan.fields[f.key] === 'confirmed').length
  const gaps = items.filter((f) => loan.fields[f.key] !== 'confirmed')
  // Lãi dùng để nói về giai đoạn sau ưu đãi: lãi hiện tại, hoặc mức bạn đã ghi cho ngày sắp tới.
  const fr = planningFloatRate(loan, today)
  const ok = canSchedule(loan)
  const now = ok ? loanNow(loan, today) : null
  const rows = now?.rows ?? []
  const due = ok ? periodsDue(loan, today) : 0
  const nextRow = rows[due] && !now?.unknown.has(rows[due].k) ? rows[due] : undefined
  const promoEnd = addMonths(loan.disbursedOn, promoMonths(loan))
  const firstFloat = rows.find((r) => r.phase === 'float' && !now?.unknown.has(r.k))
  const nextMs = milestones(loan, 1, today).find((m) => m.kind !== 'end')
  const base = `#/vay/${loan.id}`
  const bb = bankBalanceCheck(loan, today)
  const missingMin = (['principal', 'termMonths', 'promo', 'method'] as const).filter((k) => loan.fields[k] !== 'confirmed')

  return (
    <>
      <Top back="#/" where={loan.isSample ? 'Sample loan' : 'Loan'} />
      <h1>{loan.name}</h1>
      {loan.isSample && SAMPLE_NOTE[loan.id] && (
        <details className="card" style={{ background: 'var(--sky-s)', boxShadow: 'none' }}>
          <summary style={{ fontWeight: 900, cursor: 'pointer' }}>Where does this sample loan come from?</summary>
          <p className="hint">{SAMPLE_NOTE[loan.id]}</p>
        </details>
      )}

      <section className={`big s-${s}`}>
        <span className="tag">{STATE_LABEL[s]}</span>
        {s === 'draft' && (
          <>
            <h3>A few numbers missing</h3>
            <p>Floaty needs the {missingMin.map((k) => FIELD_BY_KEY[k].label.toLowerCase()).join(', ')} to start.</p>
          </>
        )}
        {(s === 'promo' || s === 'unsigned') && ok && (
          <>
            <h3>{s === 'promo' ? `Promo ends ${fmtVN(promoEnd)}` : `Promo rate for the first ${promoMonths(loan)} months`}</h3>
            {firstFloat && fr ? (
              <>
                <p className="num">
                  {money(firstFloat.payment)}
                  <small>first month after the promo, estimated</small>
                </p>
                <p>
                  At a post-promo rate of {pct(fr.rate)} ({fr.source === 'formula' ? 'from the contract formula' : fr.fromOffer ? 'as offered when you compared loans' : `the rate you logged, effective ${fmtVN(fr.effectiveOn!)}`}). You now pay about{' '}
                  {nextRow ? money(nextRow.payment) : '—'} per payment.
                </p>
              </>
            ) : (
              <p>With the base rate and margin from your contract, Floaty can estimate post-promo payments. Until then, try a few rates under “Try rate changes”.</p>
            )}
          </>
        )}
        {s === 'floating' && ok && (
          <>
            <h3>{fr ? `Current rate: ${pct(fr.rate)}` : 'Promo has ended'}</h3>
            {nextRow && fr && (
              <p className="num">
                {money(nextRow.payment)}
                <small>next payment, {fmtVN(nextRow.date)}, estimated</small>
              </p>
            )}
            <p>{fr?.source === 'log' ? (fr.fromOffer ? 'This is the rate the bank offered when you chose the loan. When you get a real rate notice, log it so Floaty is more accurate.' : 'Based on the rate you logged most recently.') : fr ? 'From the contract formula. When your bank announces a new rate, log it to compare.' : 'When your bank announces a new rate, log it so Floaty can continue.'}</p>
          </>
        )}
        {s === 'settled' && <h3>This loan is paid off</h3>}
        {s === 'draft' && (
          <div style={{ position: 'absolute', right: -8, bottom: -14 }}>
            <Mascot size={92} mood="think" />
          </div>
        )}
      </section>

      {now && (s === 'promo' || s === 'floating') && (
        <section className="card status-strip" aria-label="Tình hình khoản vay">
          <div className="kv2">
            <span>
              <small>Dư nợ theo lịch</small>
              <b>{money(now.balance)}</b>
            </span>
            <span>
              <small>Kỳ trả tới{nextRow ? `, ${fmtVN(nextRow.date)}` : ''}</small>
              <b>{nextRow ? money(nextRow.payment) : 'Chưa biết'}</b>
        <section className="card status-strip" aria-label="Loan status">
          <div className="kv2">
            <span>
              <small>Scheduled balance</small>
              <b>{money(now.balance)}</b>
            </span>
            <span>
              <small>Next payment{nextRow ? `, ${fmtVN(nextRow.date)}` : ''}</small>
              <b>{nextRow ? money(nextRow.payment) : 'Unknown'}</b>
            </span>
          </div>
          <p className="hint" style={{ margin: '8px 0 0' }}>
            {paidAssumption(paidStatus(loan, today))}{' '}
            <a className="link" href={`${base}/da-tra`}>
              {loan.payments.length ? 'Xem các lần trả' : 'Ghi lần trả'}
            </a>
          </p>
              {loan.payments.length ? 'See payments' : 'Log a payment'}
            </a>
          </p>
          {bb && (
            <p className={bb.off ? 'warn-box' : 'hint'} style={{ margin: '8px 0 0' }}>
              {bankBalanceNote(bb)}
            </p>
          )}
        </section>
      )}

      {s === 'draft' && (
        <a className="btn" href={`${base}/nhap/0`}>
          Continue
        </a>
      )}

      {acts.length > 0 && s !== 'draft' && (
        <div className="list" style={{ marginBottom: 12 }}>
          {acts.slice(0, 3).map((a) => (
            <a key={a.id} className="li" href={a.cta.href}>
              <span style={{ flex: 1 }}>
                <LevelPill level={a.level}>{ACTION_TAG[a.level]}</LevelPill>
                <b style={{ marginTop: 6 }}>{a.title}</b>
                <span className="go">{a.cta.label} →</span>
              </span>
            </a>
          ))}
        </div>
      )}

      {nextMs && s !== 'draft' && (
        <a className="row" href={`${base}/moc`} style={{ textDecoration: 'none' }}>
          <span className="date" style={{ background: 'var(--butter-s)' }}>
            <b>{Number(nextMs.date.slice(8))}</b>
            <span>{MON[Number(nextMs.date.slice(5, 7)) - 1]}</span>
          </span>
          <span>
            <b style={{ fontWeight: 900 }}>Next date: {nextMs.title}</b>
            <small>{nextMs.detail}</small>
          </span>
        </a>
      )}

      <section className="grp" aria-labelledby="g-hieu">
        <h2 id="g-hieu">Hiểu khoản vay</h2>
        <p className="hint">Hợp đồng nói gì, khoản vay đang ổn tới đâu.</p>
        <div className="grid2">
        <a className="tile" href={`${base}/kiem`}>
          <i aria-hidden="true" style={{ background: 'var(--butter-s)' }}>✓</i>
          <b>Kiểm hợp đồng</b>
        <h2 id="g-hieu">1. Hiểu khoản vay</h2>
        <p className="hint">Hợp đồng nói gì, khoản vay đang ổn tới đâu.</p>
        <h2 id="g-hieu">1. Understand your loan</h2>
        <p className="hint">What the contract says and how the loan is doing.</p>
        <div className="grid2">
        <a className="tile" href={`${base}/bao-cao`}>
          <i aria-hidden="true" style={{ background: 'var(--sky-s)' }}>▤</i>
          <b>Loan summary</b>
          <span>Key points, print or save as PDF</span>
        </a>
        <a className="tile" href={`${base}/kiem`}>
          <i aria-hidden="true" style={{ background: 'var(--butter-s)' }}>✓</i>
          <b>Contract check</b>
          <span>
            {clear}/{items.length} terms clear{gaps.length ? `, ${gaps.length} to ask about` : ''}
          </span>
        </a>
        <a className="tile" href={`${base}/suc-khoe`}>
          <i aria-hidden="true" style={{ background: 'var(--good-s)' }}>♥</i>
          <b>Sức khoẻ khoản vay</b>
          <span>Năm điều nên để mắt tới</span>
          <b>Loan health check</b>
          <span>Five things worth watching</span>
        </a>
        </div>
      </section>
      <section className="grp" aria-labelledby="g-theo-doi">
        <h2 id="g-theo-doi">Theo dõi</h2>
        <p className="hint">Kỳ trả, mốc quan trọng và những gì đã thay đổi.</p>
        <div className="grid2">
        <a className="tile" href={`${base}/lich-tra`}>
          <i aria-hidden="true" style={{ background: 'var(--bg)' }}>≡</i>
          <b>Lịch trả nợ</b>
          <span>Từng kỳ, từng đồng</span>
        </a>
        <a className="tile" href={`${base}/moc`}>
          <i aria-hidden="true" style={{ background: 'var(--lilac-s)' }}>◷</i>
          <b>Mốc và nhắc</b>
          <span>Thêm vào lịch điện thoại</span>
        </a>
        <a className="tile" href={`${base}/lai-moi`}>
          <i aria-hidden="true" style={{ background: 'var(--coral-s)' }}>%</i>
          <b>Lịch sử lãi</b>
          <span>{loan.rateLog.length ? `${loan.rateLog.length} lần ghi` : 'Ghi khi ngân hàng báo đổi lãi'}</span>
        <h2 id="g-theo-doi">2. Theo dõi hằng tháng</h2>
        <p className="hint">Kỳ trả, mốc quan trọng và những gì đã thay đổi.</p>
        <h2 id="g-theo-doi">2. Track it monthly</h2>
        <p className="hint">Payments, key dates and what has changed.</p>
        <div className="grid2">
        {(s === 'promo' || s === 'floating') && (
          <a className="tile" href={`${base}/thang-nay`}>
            <i aria-hidden="true" style={{ background: 'var(--butter-s)' }}>✓</i>
            <b>This month's check-in</b>
            <span>{loan.lastCheckIn ? `Last time ${fmtVN(loan.lastCheckIn)}` : 'Rate, payment, balance'}</span>
          </a>
        )}
        <a className="tile" href={`${base}/da-tra`}>
          <i aria-hidden="true" style={{ background: 'var(--sage-s)' }}>₫</i>
          <b>Payments</b>
          <span>{loan.payments.length ? `${loan.payments.length} logged` : 'Log each payment you make'}</span>
        </a>
        <a className="tile" href={`${base}/lich-tra`}>
          <i aria-hidden="true" style={{ background: 'var(--bg)' }}>≡</i>
          <b>Repayment schedule</b>
          <span>Every payment, to the dong</span>
        </a>
        <a className="tile" href={`${base}/lich-tra`}>
          <i aria-hidden="true" style={{ background: 'var(--bg)' }}>≡</i>
          <b>Lịch trả nợ</b>
          <span>Từng kỳ, từng đồng</span>
        </a>
        <a className="tile" href={`${base}/moc`}>
          <i aria-hidden="true" style={{ background: 'var(--lilac-s)' }}>◷</i>
          <b>Dates and reminders</b>
          <span>Add to your phone calendar</span>
        </a>
        <a className="tile" href={`${base}/lai-moi`}>
          <i aria-hidden="true" style={{ background: 'var(--coral-s)' }}>%</i>
          <b>New rate</b>
          <span>{loan.rateLog.length ? `${loan.rateLog.length} logged` : 'Log when your bank changes the rate'}</span>
        </a>
        <a className="tile" href={`${base}/lich-su`}>
          <i aria-hidden="true" style={{ background: 'var(--unk-s)' }}>↺</i>
          <b>Lịch sử sửa</b>
          <span>{loan.history.length ? `${loan.history.length} thay đổi` : 'Chưa có thay đổi'}</span>
        </a>
        </div>
      </section>
      <section className="grp" aria-labelledby="g-quyet-dinh">
        <h2 id="g-quyet-dinh">Ra quyết định</h2>
        <p className="hint">Thử các tình huống trước khi làm gì đó.</p>
        <div className="grid2">
        <a className="tile" href={`${base}/kich-ban`}>
          <i aria-hidden="true" style={{ background: 'var(--sky-s)' }}>≈</i>
          <b>Mô phỏng lãi suất</b>
          <span>Tiền trả mỗi tháng nếu lãi lên</span>
        </a>
        <a className="tile" href={`${base}/so-sanh`}>
          <i aria-hidden="true" style={{ background: 'var(--sage-s)' }}>⇄</i>
          <b>Tối ưu khoản vay</b>
          <span>Giữ nguyên, trả bớt gốc, chuyển ngân hàng</span>
        </a>
        </div>
      </section>
          <b>Edit history</b>
          <span>{loan.history.length ? plural(loan.history.length, 'change') : 'No changes yet'}</span>
        </a>
        </div>
      </section>
      <section className="grp" aria-labelledby="g-quyet-dinh">
        <h2 id="g-quyet-dinh">3. Thử trước khi quyết</h2>
        <p className="hint">Xem trước kết quả. Không có gì thay đổi thật cho tới khi bạn làm với ngân hàng.</p>
        <h2 id="g-quyet-dinh">3. Try before you decide</h2>
        <p className="hint">Preview outcomes. Nothing really changes until you act with your bank.</p>
        <div className="grid2">
        <a className="tile" href={`${base}/kich-ban`}>
          <i aria-hidden="true" style={{ background: 'var(--sky-s)' }}>≈</i>
          <b>Try rate changes</b>
          <span>Monthly payment if rates rise</span>
        </a>
        <a className="tile" href={`${base}/tra-them`}>
          <i aria-hidden="true" style={{ background: 'var(--butter-s)' }}>+</i>
          <b>If you pay extra principal</b>
          <span>Interest saved, how much sooner you finish</span>
        </a>
        <a className="tile" href={`${base}/so-sanh`}>
          <i aria-hidden="true" style={{ background: 'var(--sage-s)' }}>⇄</i>
          <b>Keep, prepay or refinance</b>
          <span>Three options compared, fees included</span>
        </a>
        </div>
      </section>

      {s !== 'draft' && (
        <details className="card srcs">
          <summary>Where do these numbers come from?</summary>
          <dl>
            {FIELDS.filter((f) => f.group !== 'you' && loan.fields[f.key] === 'confirmed').map((f) => (
              <div key={f.key}>
                <dt>{f.label}</dt>
                <dd>
                  {valueText(loan, f.key)} <span className="srcname">{loan.isSample ? 'Sample figure, see the source at the top' : loan.sources[f.key] ? SOURCE_NAME[loan.sources[f.key]!] : 'You entered'}</span>
                </dd>
              </div>
            ))}
            {loan.upfrontFees != null && (
              <div>
                <dt>One-off costs</dt>
                <dd>{money(loan.upfrontFees)}</dd>
              </div>
            )}
          </dl>
          {gaps.length > 0 && <p className="hint">Not checked yet: {gaps.map((f) => f.label.toLowerCase()).join(', ')}. Check these against your contract before relying on the results.</p>}
          <p className="hint">Payments, balances and total interest in the app are Floaty's estimates from the fields above, not figures confirmed by your bank.</p>
        </details>
      )}

      <a className="btn sec" href={`${base}/nhap/0`}>
        Edit loan details
      </a>
      {s !== 'draft' && s !== 'settled' && (
        <button className="btn sec" onClick={() => setSettled(true)}>
          Mark as paid off
        </button>
      )}
      {s === 'settled' && (
        <button className="btn sec" onClick={() => setSettled(false)}>
          Unmark as paid off
        </button>
      )}
      {!confirmDel ? (
        <button className="link" style={{ margin: '18px 4px 0', color: 'var(--mute)' }} onClick={() => setConfirmDel(true)}>
          Delete this loan from this device
        </button>
      ) : (
        <div className="warn-box">
          <b>Delete “{loan.name}”?</b>
          <p>After deleting, you have 8 seconds to undo.</p>
          <div className="acts">
            <button
              className="chip on"
              onClick={() => {
                remove(loan.id)
                window.location.hash = '#/'
              }}
            >
              Delete
            </button>
            <button className="chip" onClick={() => setConfirmDel(false)}>
              Keep
            </button>
          </div>
        </div>
      )}
      <Estimate />
    </>
  )
}
