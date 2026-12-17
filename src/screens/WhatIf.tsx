import { useStore } from '../App'
import { periodsDue } from '../domain/calc'
import { canSchedule, isConfirmed } from '../domain/fields'
import { addMonths, fmtVN } from '../domain/dates'
import { planningFloatRate } from '../domain/forecast'
import { money, parseAmount, parseRate } from '../domain/format'
import { whatIf } from '../domain/whatif'
import type { Loan } from '../domain/types'
import { useDraft } from '../ui/draft'
import { Estimate, Top, NeedBasics } from '../ui/parts'
import { floatAssumptions, rateSourceOf } from '../domain/assumptions'
import { paidAssumption, paidStatus } from '../domain/forecast'

const num = (s: string) => (s.trim() === '' ? 0 : s.trim() === '0' ? 0 : (parseAmount(s) ?? Number.NaN))

/** Mô phỏng trả thêm gốc: hằng tháng, một lần, thời điểm, giảm tiền mỗi kỳ hay rút ngắn kỳ hạn, cộng lãi tăng. */
export function WhatIfScreen({ loan }: { loan: Loan }) {
  const { today } = useStore()
  const fr = planningFloatRate(loan, today)
  const k = `wi-${loan.id}-`
  const [rate, setRate] = useDraft(`${k}rate`, fr ? String(fr.rate) : '')
  const [delta, setDelta] = useDraft(`${k}delta`, 0)
  const [monthly, setMonthly] = useDraft(`${k}m`, '')
  const [once, setOnce] = useDraft(`${k}o`, '')
  const [onceIn, setOnceIn] = useDraft(`${k}oi`, '0')
  const [startIn, setStartIn] = useDraft(`${k}si`, '0')
  const [mode, setMode] = useDraft<'lower_payment' | 'shorter_term'>(`${k}mode`, 'shorter_term')

  if (!canSchedule(loan))
    return (
      <>
        <Top back={`#/vay/${loan.id}`} where={loan.name} />
        <h1>If you pay extra principal</h1>
        <NeedBasics loanId={loan.id} why="work out the interest you could save" />
      </>
    )

  const r = parseRate(rate)
  const due = periodsDue(loan, today)
  // Kỳ sớm nhất có thể trả thêm: ngay sau kỳ trả tới.
  const first = due + 1
  const res = whatIf(loan, today, {
    floatRate: r ?? Number.NaN,
    rateDelta: delta,
    monthly: num(monthly),
    once: num(once),
    onceAfter: first + Number(onceIn),
    startAfter: due + Number(startIn),
    mode,
  })
  const rateErr = rate.trim() === '' ? 'Enter the post-promo rate you want to try.' : r == null || r < 0 || r > 40 ? 'Enter a rate from 0 to 40% a year.' : null
  const offsets = [0, 3, 6, 12, 24].filter((o) => first + o < loan.termMonths)

  return (
    <>
      <Top back={`#/vay/${loan.id}`} where={loan.name} />
      <h1>If you pay extra principal</h1>
      <p className="lead">Try paying extra each month or once, and see how much interest you save, how much sooner you finish, and what prepayment fee you pay.</p>

      <div className="fld">
        <label className="lbl" htmlFor="wi-rate">
          Post-promo rate to try
        </label>
        <div className="inrow">
          <input id="wi-rate" className="in sm" inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} aria-invalid={rateErr != null} aria-describedby={rateErr ? 'wi-rate-err' : undefined} />
          <span className="unit">% a year</span>
        </div>
        {rateErr && (
          <p className="err" id="wi-rate-err">
            {rateErr}
          </p>
        )}
        <span className="lbl" style={{ marginTop: 12 }}>
          If rates rise by
        </span>
        <div className="seg" role="group" aria-label="Rate rise">
          {[0, 1, 2, 4].map((d) => (
            <button key={d} type="button" className={delta === d ? 'on' : ''} aria-pressed={delta === d} onClick={() => setDelta(d)}>
              {d === 0 ? '0 pts' : `+${d} pts`}
            </button>
          ))}
        </div>

        <label className="lbl" htmlFor="wi-m" style={{ marginTop: 14 }}>
          Extra principal each month
        </label>
        <div className="inrow">
          <input id="wi-m" className="in sm" inputMode="decimal" value={monthly} onChange={(e) => setMonthly(e.target.value)} placeholder="e.g. 3m" />
          <span className="unit">VND</span>
        </div>
        <label className="lbl" htmlFor="wi-si" style={{ marginTop: 8 }}>
          Starting
        </label>
        <select id="wi-si" className="in sm" value={startIn} onChange={(e) => setStartIn(e.target.value)}>
          {offsets.map((o) => (
            <option key={o} value={o}>
              {o === 0 ? 'Next payment' : `In ${o} months`} ({fmtVN(addMonths(loan.disbursedOn, due + o + 1))})
            </option>
          ))}
        </select>

        <label className="lbl" htmlFor="wi-o" style={{ marginTop: 14 }}>
          One-off extra payment
        </label>
        <div className="inrow">
          <input id="wi-o" className="in sm" inputMode="decimal" value={once} onChange={(e) => setOnce(e.target.value)} placeholder="e.g. 200m" />
          <span className="unit">VND</span>
        </div>
        <label className="lbl" htmlFor="wi-oi" style={{ marginTop: 8 }}>
          When
        </label>
        <select id="wi-oi" className="in sm" value={onceIn} onChange={(e) => setOnceIn(e.target.value)}>
          {offsets.map((o) => (
            <option key={o} value={o}>
              After payment {first + o} ({fmtVN(addMonths(loan.disbursedOn, first + o))})
            </option>
          ))}
        </select>

        <span className="lbl" style={{ marginTop: 14 }}>
          After the extra payment, the bank will
        </span>
        <div className="seg" role="group" aria-label="How the bank recalculates">
          <button type="button" className={mode === 'shorter_term' ? 'on' : ''} aria-pressed={mode === 'shorter_term'} onClick={() => setMode('shorter_term')}>
            Shorten the term
            <br />
            <small>payments stay about the same</small>
          </button>
          <button type="button" className={mode === 'lower_payment' ? 'on' : ''} aria-pressed={mode === 'lower_payment'} onClick={() => setMode('lower_payment')}>
            Lower each payment
            <br />
            <small>keep the term</small>
          </button>
        </div>
        <p className="hint">Banks differ, and some let you choose. Ask your bank before you pay.</p>
      </div>

      {rateErr ? null : !res.ok ? (
        <div className="warn-box" role="alert">
          <b>Can’t work this out yet</b>
          <p>{res.errors.join(' ')}</p>
        </div>
      ) : (
        <>
          <div className="cmp">
            <h3>With the extra payments above</h3>
            <p className="total">{res.interestSaved > 0 ? `Saves about ${money(res.interestSaved)} in interest (estimate)` : 'No interest saved yet'}</p>
            <dl>
              <dt>Paid off</dt>
              <dd>
                {res.plan.lastDate ? fmtVN(res.plan.lastDate) : '—'}
                {res.monthsSaved > 0 ? `, ${res.monthsSaved} months sooner` : ''}
              </dd>
              <dt>Total extra paid</dt>
              <dd>{money(res.plan.extra)}</dd>
              <dt>Prepayment fee</dt>
              <dd>{money(res.plan.fees)}</dd>
              <dt>Saving after fees</dt>
              <dd>{money(res.interestSaved - res.plan.fees)}</dd>
              <dt>Interest still to pay</dt>
              <dd>{money(res.plan.interest)}</dd>
            </dl>
          </div>
          {!isConfirmed(loan, 'prepayFees') && (
            <div className="warn-box">
              <b>Prepayment fee not included</b>
              <p>
                You haven’t checked the prepayment fee, so Floaty counts it as 0.{' '}
                <a className="link" href={`#/vay/${loan.id}/kiem`}>
                  See questions for your bank
                </a>
              </p>
            </div>
          )}
          <div className="cmp">
            <h3>Without extra payments</h3>
            <dl>
              <dt>Paid off</dt>
              <dd>{res.base.lastDate ? fmtVN(res.base.lastDate) : '—'}</dd>
              <dt>Interest still to pay</dt>
              <dd>{money(res.base.interest)}</dd>
            </dl>
          </div>
          <details className="card" style={{ boxShadow: 'none' }}>
            <summary style={{ fontWeight: 900, cursor: 'pointer' }}>What Floaty assumes</summary>
            <ul className="hint">
              {(() => {
                const u = rateSourceOf(r, fr)
                return u ? floatAssumptions(loan, { ...u, delta }, { usesLog: true }).map((t) => <li key={t}>{t}</li>) : null
              })()}
              <li>Floaty tính từ kỳ {res.from + 1}. {paidAssumption(paidStatus(loan, today))}</li>
              <li>Phí trả trước hạn theo bậc phí bạn đã nhập, tính theo năm vay của kỳ ngay sau lần trả thêm.</li>
              <li>Floaty chưa tính tiền lời bạn có thể có nếu dùng số tiền đó vào việc khác, như gửi tiết kiệm.</li>
            <li>Tiền lãi bớt được là ước tính, không phải con số ngân hàng cam kết.</li>
              <li>Floaty starts from payment {res.from + 1}. {paidAssumption(paidStatus(loan, today))}</li>
              <li>The prepayment fee follows the fee tiers you entered, using the loan year of the payment right after the extra payment.</li>
              <li>Floaty does not count what you could earn by using that money elsewhere, such as a savings deposit.</li>
            <li>The interest saved is an estimate, not a figure the bank promises.</li>
            </ul>
          </details>
        </>
      )}
      <Estimate />
    </>
  )
}
