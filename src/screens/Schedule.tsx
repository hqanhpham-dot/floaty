import { useState } from 'react'
import { useStore } from '../App'
import { periodsDue, schedule } from '../domain/calc'
import { canSchedule } from '../domain/fields'
import { fmtVN, MON } from '../domain/dates'
import { dong, money, parseRate, pct } from '../domain/format'
import type { Loan } from '../domain/types'
import { Estimate, Top, NeedBasics } from '../ui/parts'
import { planningFloatRate, loanNow, upcomingRate } from '../domain/forecast'

const tr = (v: number) => `${(v / 1e6).toLocaleString('en-US', { maximumFractionDigits: 2 })}M`

export function ScheduleScreen({ loan }: { loan: Loan }) {
  const { today } = useStore()
  const [all, setAll] = useState(false)
  const fr = planningFloatRate(loan, today)
  const [tryText, setTryText] = useState('')
  if (!canSchedule(loan))
    return (
      <>
        <Top back={`#/vay/${loan.id}`} where={loan.name} />
        <h1>Repayment schedule</h1>
        <NeedBasics loanId={loan.id} why="build your payment schedule" />
      </>
    )
  const tryRate = parseRate(tryText)
  const tryOk = tryRate != null && tryRate >= 0 && tryRate <= 40
  const n = loanNow(loan, today)
  // Rate unknown sau ưu đãi: chỉ khi người dùng tự nhập mức thử thì mới tính các kỳ đó, và ghi rõ là mức thử.
  const trying = n.floatUnknown && tryOk
  const rows = trying ? schedule(loan, { floatRate: tryRate, rateLog: loan.rateLog }) : n.rows
  const unknown = trying ? new Set<number>() : n.unknown
  const due = periodsDue(loan, today)
  const start = Math.max(0, due - 1)
  const shown = all ? rows : rows.slice(start, start + 24)
  const up = upcomingRate(loan, today)
  return (
    <>
      <Top back={`#/vay/${loan.id}`} where={loan.name} />
      <h1>Repayment schedule</h1>
      <p className="lead">
        {n.floatUnknown && !trying
          ? 'Floaty doesn\'t know the post-promo rate, so it can only calculate promo-period payments. Later ones show as "unknown".'
          : trying
            ? `Post-promo payments are calculated with the ${pct(tryRate)} rate you just entered, not a rate your bank quoted.`
            : fr?.source === 'log'
              ? `After the promo, each period uses the logged rate in effect when it starts. After your last entry, Floaty holds ${pct(fr.rate)} to the end of the term.`
              : fr
                ? `After the promo, calculated at ${pct(fr.rate)} from the contract formula, held fixed to the end of the term.`
                : up
                  ? `After the promo, Floaty uses the rate you logged (${pct(up.rate)} from ${fmtVN(up.effectiveOn)}) and holds it to the end of the term.`
                  : 'After the promo, Floaty uses the rates you logged.'}
        {!n.floatUnknown || trying ? ` Estimated total interest over the term: ${money(rows.reduce((t, r) => t + r.interest, 0))}.` : ''}
      </p>
      {up && (
        <p className="hint">
          You logged {pct(up.rate)} effective {fmtVN(up.effectiveOn)}. Periods from then on use this rate.
        </p>
      )}
      {n.floatUnknown && (
        <div className="fld">
          <label htmlFor="try-rate" className="lbl">
            Try a post-promo rate (optional)
          </label>
          <div className="inrow">
            <input
              id="try-rate"
              className="in sm"
              inputMode="decimal"
              value={tryText}
              onChange={(e) => setTryText(e.target.value)}
              placeholder="e.g. 12"
              aria-invalid={tryText.trim() !== '' && !tryOk}
              aria-describedby={tryText.trim() !== '' && !tryOk ? 'try-rate-err' : undefined}
            />
            <span className="unit">% a year</span>
          </div>
          {tryText.trim() !== '' && !tryOk && (
            <p className="err" id="try-rate-err">
              Enter a rate from 0 to 40% a year.
            </p>
          )}
        </div>
      )}
      <div style={{ overflowX: 'auto' }}>
        <table className="sch">
          <thead>
            <tr>
              <th>#</th>
              <th>Principal</th>
              <th>Interest</th>
              <th>Payment</th>
              <th>Balance</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.k} className={r.phase === 'float' ? 'fl' : ''} style={r.k === due + 1 ? { fontWeight: 900 } : undefined}>
                <td>
                  {r.k}
                  <small className="sub">
                    {Number(r.date.slice(8))} {MON[Number(r.date.slice(5, 7)) - 1]} ’{r.date.slice(2, 4)}
                  </small>
                  {!unknown.has(r.k) && (
                    <small className="sub">{r.src === 'log' ? pct(r.rate) : r.phase === 'float' ? <em>{pct(r.rate)}*</em> : pct(r.rate)}</small>
                  )}
                </td>
                {unknown.has(r.k) ? (
                  <td colSpan={4}>Rate unknown</td>
                ) : (
                  <>
                    <td title={dong(r.principal)}>{tr(r.principal)}</td>
                    <td title={dong(r.interest)}>{tr(r.interest)}</td>
                    <td title={dong(r.payment)}>
                      <b>{tr(r.payment)}</b>
                    </td>
                    <td>{money(r.closing)}</td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!all && rows.length > shown.length && (
        <button className="btn sec" onClick={() => setAll(true)}>
          Show all {rows.length} payments
        </button>
      )}
      <p className="note">
        Each payment = principal + interest (in millions of dong, “M”). Interest follows the days in each month, so with an annuity a 31-day month has more interest and less principal than a 28-day month, though the payment barely changes. Pink rows are after the promo; the bold row is the next payment. The % rate is under the payment number; a % with * is a rate Floaty is assuming (from the formula, your latest logged rate
        or a rate you entered to test), not one your bank quoted for that period. Interest uses actual days per period and a 365-day year.
      </p>
      <p className="note">
        Cột "Còn nợ" là dư nợ theo lịch, coi như mọi kỳ trước bạn đều trả đủ và đúng hạn; các lần trả bạn ghi không làm đổi cột này. Nếu bạn trả trễ, trả thiếu hay đã trả bớt gốc, số ngân hàng
        báo sẽ khác.
        The "Balance" column is the scheduled balance, assuming every earlier payment was made in full and on time; payments you log don't change it. If you paid late, paid short or prepaid principal, your bank's
        figure will differ.
      </p>
      <Estimate />
    </>
  )
}
