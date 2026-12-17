import { useState } from 'react'
import { useStore } from '../App'
import { fmtVN } from '../domain/dates'
import { periodsDue } from '../domain/calc'
import { planningFloatRate, loanNow, paidAssumption, paidStatus } from '../domain/forecast'
import { bankBalanceCheck, bankBalanceNote, planningFloatRate, loanNow, paidAssumption, paidStatus } from '../domain/forecast'
import { actualVsEstimate, PAY_LABEL, periodPays } from '../domain/payments'
import { canSchedule, isConfirmed, loanState } from '../domain/fields'
import { money, pct } from '../domain/format'
import type { Loan } from '../domain/types'
import { Estimate, Top } from '../ui/parts'
import { ActualVsEstimateCard } from './Payments'

/** Kiểm tra hằng tháng: 3 bước, dùng lại màn Lãi mới và Các lần trả. Không tự ghi gì nếu bạn không bấm. */
export function CheckInScreen({ loan }: { loan: Loan }) {
  const { today, patch } = useStore()
  const base = `#/vay/${loan.id}`
  const [rateOk, setRateOk] = useState(false)
  const s = loanState(loan, today)
  if (!canSchedule(loan) || !isConfirmed(loan, 'disbursedOn') || (s !== 'promo' && s !== 'floating')) {
    return (
      <>
        <Top back={base} where={loan.name} />
        <h1>This month's check-in</h1>
        <p className="lead">This is for loans you are repaying. Enter the loan amount, term, promo rate and disbursement date first.</p>
        <a className="btn" href={`${base}/nhap/0`}>
          Enter loan details
        </a>
      </>
    )
  }
  const n = loanNow(loan, today)
  const pays = periodPays(loan, n.rows, n.unknown, today)
  const due = periodsDue(loan, today)
  const last = due > 0 ? pays[due - 1] : null
  const next = pays[due]
  const fr = planningFloatRate(loan, today)
  const nowRate = s === 'promo' ? n.rows[Math.max(0, due - 1)]?.rate : fr?.rate
  const ave = actualVsEstimate(pays, n.rows)
  const lastDone = last && (last.status === 'paid' || last.status === 'recorded')

  return (
    <>
      <Top back={base} where={loan.name} />
      <h1>This month's check-in</h1>
      <p className="lead">Three small steps, a few minutes. Keep your bank's messages or app open alongside to compare.</p>
      {loan.lastCheckIn && <p className="hint">Last check-in: {fmtVN(loan.lastCheckIn)}.</p>}

      <ol className="checkin">
        <li className={rateOk ? 'done' : ''}>
          <b>The rate your bank is charging</b>
          {s === 'promo' ? (
            <p>You are in the promo period, at {nowRate != null ? pct(nowRate) : 'the contract rate'}. Usually nothing has changed.</p>
          ) : (
            <p>
              Floaty is using {fr ? pct(fr.rate) : 'no rate yet'}
              {fr?.source === 'log' ? (fr.fromOffer ? ', the rate the bank offered when you chose this loan.' : `, the rate you logged from ${fmtVN(fr.effectiveOn!)}.`) : fr ? ', from the contract formula.' : '.'} Has your bank told you
              about a new rate?
            </p>
          )}
          <div className="acts">
            <a className="chip" href={`${base}/lai-moi`}>
              Yes, log new rate
            </a>
            <button className={`chip ${rateOk ? 'on' : ''}`} aria-pressed={rateOk} onClick={() => setRateOk(true)}>
              {s === 'promo' ? 'Checked, no change' : 'No change'}
            </button>
          </div>
        </li>

        <li className={lastDone ? 'done' : ''}>
          <b>Latest payment</b>
          {last ? (
            <p>
              Payment {last.k}, due {fmtVN(last.date)}: {PAY_LABEL[last.status].toLowerCase()}
              {last.expected != null ? `. Floaty estimates ${money(last.expected)}` : ''}
              {last.paid > 0 ? `, you logged ${money(last.paid)}` : ''}.
            </p>
          ) : (
            <p>The first payment isn't due yet.</p>
          )}
          {last && !lastDone && (
            <a className="chip" href={`${base}/da-tra`}>
              Log a payment
            </a>
          )}
        </li>

        <li>
          <b>Where your loan stands</b>
          <p>
            Dư nợ theo lịch khoảng <b>{money(n.balance)}</b>. {paidAssumption(paidStatus(loan, today))} Số dư thật xem trong ứng dụng ngân hàng.
            {next && (next.expected != null ? ` Kỳ tới ${fmtVN(next.date)}: khoảng ${money(next.expected)}.` : ` Kỳ tới ${fmtVN(next.date)}: chưa biết số tiền vì chưa có lãi.`)}
            Scheduled balance about <b>{money(n.balance)}</b>. {paidAssumption(paidStatus(loan, today))}{' '}
            {(() => {
              const bb = bankBalanceCheck(loan, today)
              return bb ? bankBalanceNote(bb) : 'Check your real balance in your bank app, then enter it under “Payments” so Floaty can compare it with the schedule.'
            })()}
            {next && (next.expected != null ? ` Next payment ${fmtVN(next.date)}: about ${money(next.expected)}.` : ` Next payment ${fmtVN(next.date)}: amount unknown because there is no rate yet.`)}
          </p>
          <a className="chip" href={`${base}/bao-cao`}>
            See loan summary
          </a>
        </li>
      </ol>

      {ave.periods > 0 && <ActualVsEstimateCard ave={ave} />}

      <button
        className="btn"
        onClick={() => {
          patch(loan.id, (l) => ({ ...l, lastCheckIn: today }))
          window.location.hash = base
        }}
      >
        Done for this month
      </button>
      <p className="hint">Floaty only saves the date of your check-in. It doesn't send notifications, so open the app again next month.</p>
      <Estimate />
    </>
  )
}
