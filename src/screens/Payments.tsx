import { useState } from 'react'
import { useStore } from '../App'
import { canSchedule } from '../domain/fields'
import { fmtVN } from '../domain/dates'
import { bankBalanceCheck, bankBalanceNote, loanNow } from '../domain/forecast'
import { dong, money, parseAmount, plural } from '../domain/format'
import { actualVsEstimate, meaningful, checkPayment, PAY_LABEL, paySummary, periodPays, type PayStatus } from '../domain/payments'
import type { Loan, PaymentRecord } from '../domain/types'
import { useDraft, clearDrafts } from '../ui/draft'
import { LevelPill, Top, NeedBasics } from '../ui/parts'

const PILL: Record<PayStatus, 'good' | 'watch' | 'high' | 'unknown' | 'info'> = {
  paid: 'good',
  partial: 'watch',
  overdue: 'high',
  upcoming: 'info',
  not_tracked: 'unknown',
  recorded: 'info',
}

const amt = (s: string) => (s.trim() === '' ? null : s.trim() === '0' ? 0 : (parseAmount(s) ?? Number.NaN))

export function PaymentsScreen({ loan }: { loan: Loan }) {
  const { today, withUndo } = useStore()
  const [all, setAll] = useState(false)
  const [tried, setTried] = useState(false)
  const key = `pay-${loan.id}-`
  if (!canSchedule(loan))
    return (
      <>
        <Top back={`#/vay/${loan.id}`} where={loan.name} />
        <h1>Payments</h1>
        <NeedBasics loanId={loan.id} why="know how much each payment is" />
      </>
    )
  return <PaymentsBody loan={loan} today={today} withUndo={withUndo} all={all} setAll={setAll} tried={tried} setTried={setTried} draftKey={key} />
}

function PaymentsBody({
  loan,
  today,
  withUndo,
  all,
  setAll,
  tried,
  setTried,
  draftKey,
}: {
  loan: Loan
  today: string
  withUndo: ReturnType<typeof useStore>['withUndo']
  all: boolean
  setAll: (v: boolean) => void
  tried: boolean
  setTried: (v: boolean) => void
  draftKey: string
}) {
  const n = loanNow(loan, today)
  const pays = periodPays(loan, n.rows, n.unknown, today)
  const sum = paySummary(loan, pays)
  const ave = actualVsEstimate(pays, n.rows)
  const due = pays.filter((p) => p.date <= today).length
  const firstOpen = pays.find((p) => p.k <= due + 1 && (p.status === 'overdue' || p.status === 'partial' || p.status === 'upcoming'))
  const defK = firstOpen?.k ?? Math.min(due + 1, loan.termMonths)
  const [k, setK] = useDraft(`${draftKey}k`, String(defK))
  const [paidOn, setPaidOn] = useDraft(`${draftKey}on`, today)
  const [amount, setAmount] = useDraft(`${draftKey}amt`, '')
  const [pr, setPr] = useDraft(`${draftKey}pr`, '')
  const [it, setIt] = useDraft(`${draftKey}it`, '')
  const [fe, setFe] = useDraft(`${draftKey}fe`, '')
  const [note, setNote] = useDraft(`${draftKey}note`, '')
  const kNum = Number(k)
  const target = pays.find((p) => p.k === kNum)
  const draft = { k: kNum, paidOn, amount: amt(amount), principal: amt(pr), interest: amt(it), fees: amt(fe) }
  const bad = (x: number | null) => x != null && Number.isNaN(x)
  const errs = checkPayment(draft, loan, today)
  if (bad(draft.amount)) errs.amount = 'Floaty can’t read this amount. Try again, e.g. 12.8m.'
  for (const f of ['principal', 'interest', 'fees'] as const) if (bad(draft[f])) errs[f] = 'Floaty can’t read this amount.'
  const err = (f: keyof typeof errs) =>
    tried && errs[f] ? (
      <p className="err" id={`pay-err-${f}`}>
        {errs[f]}
      </p>
    ) : null
  const aria = (f: keyof typeof errs) => (tried && errs[f] ? { 'aria-invalid': true as const, 'aria-describedby': `pay-err-${f}` } : {})

  const save = () => {
    setTried(true)
    if (Object.keys(errs).length) return
    const rec: PaymentRecord = {
      id: `pay-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      k: kNum,
      paidOn,
      amount: draft.amount!,
      principal: draft.principal,
      interest: draft.interest,
      fees: draft.fees,
      note: note.trim() || undefined,
      recordedAt: new Date().toISOString(),
    }
    withUndo(`Logged payment ${kNum}`, (d) => ({
      ...d,
      loans: d.loans.map((l) =>
        l.id === loan.id
          ? {
              ...l,
              payments: [...l.payments, rec],
              history: [...l.history, { at: rec.recordedAt, field: 'payments', label: `Logged payment ${kNum}`, from: '', to: `${money(rec.amount)} on ${fmtVN(paidOn)}` }].slice(-120),
            }
          : l,
      ),
    }))
    clearDrafts(draftKey)
    setAmount('')
    setPr('')
    setIt('')
    setFe('')
    setNote('')
    setTried(false)
  }
  const del = (p: PaymentRecord) =>
    withUndo(`Deleted payment ${p.k}`, (d) => ({
      ...d,
      loans: d.loans.map((l) =>
        l.id === loan.id
          ? {
              ...l,
              payments: l.payments.filter((x) => x.id !== p.id),
              history: [...l.history, { at: new Date().toISOString(), field: 'payments', label: `Deleted payment ${p.k}`, from: `${money(p.amount)} on ${fmtVN(p.paidOn)}`, to: '' }].slice(-120),
            }
          : l,
      ),
    }))

  const visible = all ? [...pays].reverse() : pays.filter((p) => p.k <= due + 2 && p.k >= due - 9).reverse()
  const options = pays.filter((p) => p.k <= due + 3)

  return (
    <>
      <Top back={`#/vay/${loan.id}`} where={loan.name} />
      <h1>Payments</h1>
      <p className="lead">Log each payment after you make it, so you can see which ones are complete and which are short. Floaty never marks a payment as paid on its own.</p>

      <div className="card" aria-live="polite">
        {sum.start == null ? (
          <p style={{ margin: 0 }}>You haven’t logged any payments. Past payments show as “Not logged”; Floaty does not treat them as late.</p>
        ) : (
          <>
            <p style={{ margin: 0 }}>
              You started logging at payment {sum.start}. Total logged: <b>{money(sum.totalPaid)}</b>.
            </p>
            <p className="hint">
              {(['paid', 'partial', 'overdue', 'recorded'] as const)
                .filter((s) => sum.counts[s])
                .map((s) => `${sum.counts[s]} ${PAY_LABEL[s].toLowerCase()}`)
                .join(' · ') || 'No payments to compare yet.'}
            </p>
          </>
        )}
      </div>

      {ave.periods > 0 && <ActualVsEstimateCard ave={ave} />}

      <BankBalanceCard loan={loan} />

      <section className="card" aria-labelledby="pay-form-h">
        <h2 id="pay-form-h" style={{ margin: '0 0 8px', fontSize: 18 }}>
          Log a payment
        </h2>
        <label className="lbl" htmlFor="pay-k">
          Payment
        </label>
        <select id="pay-k" className="in sm" value={k} onChange={(e) => setK(e.target.value)} {...aria('k')}>
          {options.map((p) => (
            <option key={p.k} value={p.k}>
              Payment {p.k}, due {fmtVN(p.date)}
              {p.expected != null ? `, about ${money(p.expected)}` : ''} ({PAY_LABEL[p.status].toLowerCase()})
            </option>
          ))}
        </select>
        {err('k')}
        <label className="lbl" htmlFor="pay-on" style={{ marginTop: 12 }}>
          Date paid
        </label>
        <input id="pay-on" className="in sm" type="date" max={today} value={paidOn} onChange={(e) => setPaidOn(e.target.value)} {...aria('paidOn')} />
        {err('paidOn')}
        <label className="lbl" htmlFor="pay-amt" style={{ marginTop: 12 }}>
          Amount paid
        </label>
        <div className="inrow">
          <input
            id="pay-amt"
            className="in sm"
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder={target?.expected != null ? `e.g. ${money(target.expected)}` : 'e.g. 12.8m'}
            {...aria('amount')}
          />
          <span className="unit">VND</span>
        </div>
        {draft.amount != null && draft.amount > 0 && <p className="hint">= {dong(draft.amount)}</p>}
        {target?.expected != null && amount.trim() === '' && (
          <button type="button" className="chip" style={{ marginTop: 8 }} onClick={() => setAmount(String(target.expected))}>
            Use the estimate: {money(target.expected)}
          </button>
        )}
        {err('amount')}
        <details style={{ marginTop: 12 }}>
          <summary className="hint" style={{ cursor: 'pointer', fontWeight: 800 }}>
            Split into principal, interest and fees from your statement (optional)
          </summary>
          {(
            [
              ['principal', 'Principal', pr, setPr],
              ['interest', 'Interest', it, setIt],
              ['fees', 'Extra fees (late fee, other)', fe, setFe],
            ] as const
          ).map(([f, label, v, set]) => (
            <div key={f} style={{ marginTop: 8 }}>
              <label className="lbl" htmlFor={`pay-${f}`}>
                {label}
              </label>
              <input id={`pay-${f}`} className="in sm" inputMode="decimal" value={v} onChange={(e) => set(e.target.value)} {...aria(f)} />
              {err(f)}
            </div>
          ))}
        </details>
        <label className="lbl" htmlFor="pay-note" style={{ marginTop: 12 }}>
          Note (optional)
        </label>
        <input id="pay-note" className="in sm" maxLength={120} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. paid in the app, bank added an SMS fee" />
        <button className="btn" style={{ marginTop: 14 }} onClick={save}>
          Save payment
        </button>
        {tried && Object.keys(errs).length > 0 && (
          <p className="err" role="alert">
            {plural(Object.keys(errs).length, 'field above needs', 'fields above need')} fixing.
          </p>
        )}
      </section>

      <h2>Each payment</h2>
      <div className="list">
        {visible.map((p) => (
          <div key={p.k} className="li" style={{ display: 'block' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'center' }}>
              <b>
                Payment {p.k} · {fmtVN(p.date)}
              </b>
              <LevelPill level={PILL[p.status]}>{PAY_LABEL[p.status]}</LevelPill>
            </div>
            <p>
              Estimate: {p.expected == null ? 'rate unknown' : money(p.expected)}
              {p.paid > 0 ? ` · logged ${money(p.paid)}` : ''}
              {p.status === 'partial' && p.expected != null ? ` · about ${money(p.expected - p.paid)} short` : ''}
            </p>
            {p.records.map((r) => (
              <div key={r.id} className="hint" style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
                <span>
                  {fmtVN(r.paidOn)}: {money(r.amount)}
                  {r.principal != null ? ` (principal ${money(r.principal)}` : ''}
                  {r.principal != null && r.interest != null ? `, interest ${money(r.interest)}` : ''}
                  {r.principal != null ? ')' : ''}
                  {r.fees ? `, fees ${money(r.fees)}` : ''}
                  {r.note ? ` · ${r.note}` : ''}
                </span>
                <button className="link" onClick={() => del(r)} aria-label={`Delete payment of ${money(r.amount)} on ${fmtVN(r.paidOn)}`}>
                  Delete
                </button>
              </div>
            ))}
          </div>
        ))}
      </div>
      {!all && pays.length > visible.length && (
        <button className="btn sec" onClick={() => setAll(true)}>
          Show all {pays.length} payments
        </button>
      )}
      <p className="note">
        “Estimate” is what Floaty works out from the loan details you entered; it can differ from the bank by a few thousand dong. Balances on other screens
        are still scheduled estimates. The payments you log are for checking against your statement. To see how far the schedule is from reality,
        log the balance your bank reports above.
      </p>
    </>
  )
}

export function ActualVsEstimateCard({ ave }: { ave: ReturnType<typeof actualVsEstimate> }) {
  const gap = ave.paid - ave.expected
  return (
    <section className="card" aria-labelledby="ave-h">
      <h2 id="ave-h" style={{ margin: '0 0 6px', fontSize: 18 }}>
        What you paid vs the estimate
      </h2>
      <p style={{ margin: 0 }}>
        {ave.periods} logged payments: you paid <b>{money(ave.paid)}</b>, Floaty estimated <b>{money(ave.expected)}</b>
        {Math.abs(gap) < 1000 ? ', almost the same.' : gap > 0 ? `, you paid ${money(gap)} more.` : `, you paid ${money(-gap)} less.`}
      </p>
      {ave.flagged.length > 0 && (
        <ul className="hint" style={{ paddingLeft: 18 }}>
          {ave.flagged.slice(0, 4).map((x) => (
            <li key={x.k}>
              Payment {x.k}: {x.diff > 0 ? `${money(x.diff)} more than the estimate` : `${money(-x.diff)} less than the estimate`}
            </li>
          ))}
        </ul>
      )}
      {ave.interestFlagged.length > 0 && (
        <p className="hint">
          In payment {ave.interestFlagged.map((x) => x.k).slice(0, 3).join(', ')}, the interest on your statement differs from Floaty’s (e.g. payment {ave.interestFlagged[0].k}: bank{' '}
          {money(ave.interestFlagged[0].interestRecorded!)}, Floaty {money(ave.interestFlagged[0].interestEstimated)}). The rate may have changed without being logged. Check the latest rate
          notice and log it under “Log a new rate”.
        </p>
      )}
      <details className="more">
        <summary>See each payment</summary>
        <div style={{ overflowX: 'auto' }}>
          <table className="sch" style={{ marginTop: 8 }}>
            <thead>
              <tr>
                <th>Payment</th>
                <th>Estimate</th>
                <th>Paid</th>
                <th>Difference</th>
              </tr>
            </thead>
            <tbody>
              {ave.list.slice(0, 24).map((x) => (
                <tr key={x.k}>
                  <td>
                    {x.k}
                    <small className="sub">paid {fmtVN(x.paidOn)}</small>
                    {x.notes.length > 0 && <small className="sub note-cell">{x.notes.join('; ')}</small>}
                  </td>
                  <td>{money(x.expected)}</td>
                  <td>{money(x.paid)}</td>
                  <td style={meaningful(x.diff, x.expected) ? { color: 'var(--high)', fontWeight: 900 } : undefined}>
                    {Math.abs(x.diff) < 1000 ? 'matches' : `${x.diff > 0 ? '+' : '−'}${money(Math.abs(x.diff))}`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      {ave.flagged.length === 0 && ave.interestFlagged.length === 0 && <p className="hint">No payment is off by ₫50,000 or 1% or more, so nothing needs checking.</p>}
      <p className="hint">Estimates come from what you entered, not from the bank. When they differ, your bank statement is right.</p>
    </section>
  )
}

/** Balance from your bank: người dùng tự ghi từ sao kê hoặc app ngân hàng. Floaty chỉ đối chiếu, không sửa lịch. */
function BankBalanceCard({ loan }: { loan: Loan }) {
  const { today, withUndo } = useStore()
  const b = loan.bankBalance
  const [amount, setAmount] = useState(b ? String(b.amount) : '')
  const [asOf, setAsOf] = useState(b?.asOf ?? today)
  const [tried, setTried] = useState(false)
  const v = amt(amount)
  const bad = v == null || Number.isNaN(v) || v < 0 || v > loan.principal * 1.5
  const badDate = !/^\d{4}-\d{2}-\d{2}$/.test(asOf) || asOf > today || asOf < loan.disbursedOn
  const chk = bankBalanceCheck(loan, today)
  const save = () => {
    setTried(true)
    if (bad || badDate) return
    withUndo('Logged the bank’s balance', (d) => ({
      ...d,
      loans: d.loans.map((l) =>
        l.id === loan.id
          ? {
              ...l,
              bankBalance: { amount: v as number, asOf },
              history: [...l.history, { at: new Date().toISOString(), field: 'bankBalance', label: 'Balance from bank', from: l.bankBalance ? `${money(l.bankBalance.amount)} on ${fmtVN(l.bankBalance.asOf)}` : '', to: `${money(v as number)} on ${fmtVN(asOf)}` }].slice(-120),
            }
          : l,
      ),
    }))
    setTried(false)
  }
  return (
    <section className="card" aria-labelledby="bank-bal-h">
      <h2 id="bank-bal-h" style={{ margin: '0 0 6px', fontSize: 18 }}>
        Balance from your bank
      </h2>
      <p className="hint" style={{ marginTop: 0 }}>
        Find it in your banking app or statement and enter it here. Floaty compares it with the scheduled balance on the same day to see how far off the schedule is.
      </p>
      {chk && (
        <p role="status" className={chk.off ? 'warn-box' : undefined} style={{ margin: '0 0 10px' }}>
          {bankBalanceNote(chk)}
        </p>
      )}
      <label className="lbl" htmlFor="bb-amt">
        Principal still owed
      </label>
      <div className="inrow">
        <input id="bb-amt" className="in sm" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="e.g. 1.7b" aria-invalid={(tried && bad) || undefined} aria-describedby={tried && bad ? 'bb-amt-err' : undefined} />
        <span className="unit">VND</span>
      </div>
      {!bad && v != null && <p className="hint">= {dong(v)}</p>}
      {tried && bad && (
        <p id="bb-amt-err" className="err">
          Enter the principal balance your bank reports, e.g. 1.7b or 850m.
        </p>
      )}
      <label className="lbl" htmlFor="bb-on" style={{ marginTop: 12 }}>
        As of
      </label>
      <input id="bb-on" className="in sm" type="date" min={loan.disbursedOn} max={today} value={asOf} onChange={(e) => setAsOf(e.target.value)} aria-invalid={(tried && badDate) || undefined} />
      {tried && badDate && <p className="err">Pick a date between the disbursement date and today.</p>}
      <button className="btn sec" style={{ marginTop: 12 }} onClick={save}>
        {b ? 'Update balance' : 'Save balance'}
      </button>
    </section>
  )
}
