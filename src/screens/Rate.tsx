import { useState } from 'react'
import { useStore } from '../App'
import { checkRate } from '../domain/calc'
import { canFormula } from '../domain/fields'
import { fmtVN, isISODate } from '../domain/dates'
import { money, parseAmount, parseRate, pct } from '../domain/format'
import type { Loan } from '../domain/types'
import { Term, Top, useToast } from '../ui/parts'

export function RateScreen({ loan }: { loan: Loan }) {
  const { today, patch, track, withUndo } = useStore()
  const [toast, say] = useToast()
  const [rate, setRate] = useState('')
  const [base, setBase] = useState('')
  const [date, setDate] = useState(today)
  const [pay, setPay] = useState('')
  const p = pay.trim() ? parseAmount(pay) : null
  const r = parseRate(rate)
  const b = parseRate(base)
  const valid = r != null && r > 0 && r < 40 && isISODate(date)
  const formula = canFormula(loan)
  const res = valid && formula ? checkRate(loan, r, b ?? undefined) : null

  const save = () => {
    if (!valid) return
    patch(loan.id, (l) => ({
      ...l,
      rateLog: [...l.rateLog, { effectiveOn: date, rate: r, baseRate: b, recordedAt: today, payment: p }].sort((x, y) => x.effectiveOn.localeCompare(y.effectiveOn)),
      ...(b != null ? { baseRate: b, baseAsOf: date } : {}),
    }))
    track('rate_recorded', { loanId: loan.id })
    setRate('')
    setBase('')
    setPay('')
    say('Saved')
  }

  return (
    <>
      <Top back={`#/vay/${loan.id}`} where={loan.name} />
      <h1>Log a new rate</h1>
      <p className="lead">When your bank tells you a new rate by text, letter or app, log it here. Floaty uses it from then on and checks it against your contract formula.</p>
      <div className="fld">
        <span className="lbl">Rate your bank quoted</span>
        <div className="inrow">
          <input className="in" inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} placeholder="e.g. 13.2" />
          <span className="unit">% a year</span>
        </div>
        <span className="lbl" style={{ marginTop: 12 }}>Effective from</span>
        <input className="in sm" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        <span className="lbl" style={{ marginTop: 12 }}>Payment your bank quoted (optional)</span>
        <div className="inrow">
          <input className="in sm" inputMode="decimal" value={pay} onChange={(e) => setPay(e.target.value)} placeholder="e.g. 18.7m" aria-invalid={pay.trim() !== '' && p == null} />
        </div>
        {pay.trim() !== '' && p == null && <p className="err">Floaty can't read this amount. Try again, e.g. 18.7m.</p>}
        <span className="lbl" style={{ marginTop: 12 }}>
          New <Term k="lai-co-so">base rate</Term>, if your bank gave one (optional)
        </span>
        <div className="inrow">
          <input className="in sm" inputMode="decimal" value={base} onChange={(e) => setBase(e.target.value)} placeholder={String(loan.baseRate)} />
          <span className="unit">% a year</span>
        </div>
      </div>

      {res &&
        (res.match ? (
          <div className="ok-box">
            <b>Matches your contract formula</b>
            <p>
              Base rate {pct(b ?? loan.baseRate)} + margin {pct(loan.margin)}
              {loan.insurance.viaBank || !loan.insurance.extraMarginIfOutside ? '' : ` + ${pct(loan.insurance.extraMarginIfOutside)}`} ={' '}
              {pct(res.expected)}.
            </p>
          </div>
        ) : (
          <div className="warn-box">
            <b>Doesn't match your contract formula</b>
            <p>
              By formula: {pct(res.expected)}. Bank quoted: {pct(r!)}, a difference of {res.diff > 0 ? '+' : ''}
              {pct(res.diff)}. A difference isn't necessarily a mistake; Floaty only knows the numbers you entered.
            </p>
            <p style={{ fontWeight: 800, marginTop: 8 }}>Possible reasons:</p>
            <ul className="tips">
              <li>The base rate changed but you haven't entered the new one (base rate field above).</li>
              <li>Something is added on, for example a higher margin when insurance isn't bought through the bank.</li>
              <li>The floor rate is in effect.</li>
              <li>The effective date is different from what you think, or a contract field was entered wrongly.</li>
            </ul>
            <p>
              You could ask your bank: “What base rate and margin is my new rate made of? Where is this base rate
              published, and from what date? Is anything added on?”
            </p>
          </div>
        ))}
      {valid && !formula && (
        <div className="warn-box">
          <b>Can't compare yet</b>
          <p>To compare, Floaty needs the base rate, margin and floor rate (or mark that the contract has no floor). You can still log the new rate.</p>
        </div>
      )}
      <button className="btn" disabled={!valid} onClick={save}>
        Save
      </button>

      <RateHistory loan={loan} onDelete={(i) => withUndo('Rate entry deleted', (d) => ({ ...d, loans: d.loans.map((l) => (l.id === loan.id ? { ...l, rateLog: l.rateLog.filter((_, j) => j !== i) } : l)) }))} />
      {toast}
    </>
  )
}

function RateHistory({ loan, onDelete }: { loan: Loan; onDelete: (i: number) => void }) {
  const formula = canFormula(loan)
  if (loan.rateLog.length === 0)
    return (
      <section className="sec">
        <h2>Rate history</h2>
        <div className="list">
          <div className="li">
            <span>
              <b>Nothing logged yet</b>
              <p>Each time your bank changes the rate, log it to see whether rates are rising or falling and how they compare with your contract formula.</p>
            </span>
          </div>
        </div>
      </section>
    )
  const promo = loan.promo.map((t) => ({ label: 'Promo', rate: t.rate, kind: 'promo' as const }))
  const points = [...promo, ...loan.rateLog.map((x) => ({ label: fmtVN(x.effectiveOn).slice(0, 5), rate: x.rate, kind: 'log' as const }))].slice(-8)
  const max = Math.max(...points.map((x) => x.rate), 1)
  const min = Math.max(0, Math.min(...points.map((x) => x.rate)) - 2)
  return (
    <section className="sec">
      <h2>Rate history</h2>
      <div className="fc">
        <div className="chart-bars" role="img" aria-label={`Rates over time: ${points.map((x) => `${x.label} ${pct(x.rate)}`).join(', ')}`}>
          {points.map((x, i) => (
            <div key={i}>
              <span>{pct(x.rate)}</span>
              <i style={{ height: `${((x.rate - min) / (max - min || 1)) * 80 + 12}%`, background: x.kind === 'promo' ? 'var(--sky)' : 'var(--lilac)' }} />
              <span style={{ color: 'var(--mute)' }}>{x.label}</span>
            </div>
          ))}
        </div>
        <div className="legend">
          <span><i style={{ background: 'var(--sky)' }} />Promo rate in contract</span>
          <span><i style={{ background: 'var(--lilac)' }} />Rate you logged (effective date)</span>
        </div>
        <p className="hint">Bars start from {pct(min)}, not 0, to make differences visible.</p>
      </div>
      <div className="list" style={{ marginTop: 12 }}>
        {loan.rateLog
          .map((x, i) => ({ x, i }))
          .reverse()
          .map(({ x, i }) => {
            const chk = formula ? checkRate(loan, x.rate, x.baseRate ?? undefined) : null
            return (
              <div className="li" key={i}>
                <span style={{ flex: 1 }}>
                  <b>
                    {pct(x.rate)} from {fmtVN(x.effectiveOn)}
                  </b>
                  <p>
                    {x.origin === 'offer' ? 'The rate the bank offered when you compared loans, not a real rate notice. When you get a notice, log the new rate. ' : ''}
                    {x.payment ? `Bank quoted ${money(x.payment)} per payment. ` : ''}
                    {x.baseRate != null ? `Base rate ${pct(x.baseRate)}. ` : ''}
                    {chk ? (chk.match ? 'Matches the formula.' : `Formula gives ${pct(chk.expected)}, a difference of ${chk.diff > 0 ? '+' : ''}${pct(chk.diff)}.`) : 'Not enough data to check against the formula.'}
                  </p>
                </span>
                <button className="link" style={{ color: 'var(--mute)' }} onClick={() => onDelete(i)} aria-label={`Delete ${pct(x.rate)} from ${fmtVN(x.effectiveOn)}`}>
                  Delete
                </button>
              </div>
            )
          })}
      </div>
      <p className="note">When checking against the formula, Floaty uses the base rate you logged with that entry. If none, it uses the base rate saved on the loan.</p>
    </section>
  )
}
