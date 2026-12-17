import { useState } from 'react'
import { useStore } from '../App'
import { scenario } from '../domain/calc'
import { canFormula, canSchedule, isConfirmed } from '../domain/fields'
import { fmtVN } from '../domain/dates'
import { planningFloatRate, loanNow } from '../domain/forecast'
import { money, pct } from '../domain/format'
import { BASIS_LABEL, insights } from '../domain/insights'
import { PAY_LABEL, periodPays } from '../domain/payments'
import type { Loan } from '../domain/types'
import { Top } from '../ui/parts'

const KIND: Record<Loan['kind'], string> = { home: 'Home loan', car: 'Car loan' }
const METHOD: Record<Loan['method'], string> = { equal_principal: 'Equal principal, interest on the falling balance', annuity: 'Same amount every month (annuity)' }

/** Nhìn lại và báo cáo in được (Sprint 3). Mặc định không in tên khoản vay vì tên có thể chứa thông tin cá nhân. */
export function ReportScreen({ loan }: { loan: Loan }) {
  const { today } = useStore()
  const [withName, setWithName] = useState(false)
  const ins = insights(loan, today, money)
  const ready = canSchedule(loan)
  const n = ready ? loanNow(loan, today) : null
  const pays = n ? periodPays(loan, n.rows, n.unknown, today) : []
  const recorded = pays.filter((p) => p.records.length)
  const fr = planningFloatRate(loan, today)
  const base = fr?.rate
  const scen = ready && base != null ? [0, 2, 4].map((d) => ({ d, s: scenario({ ...loan }, base + d) })) : []
  const due = n ? n.rows.findIndex((r) => r.date > today) : -1
  const nextRows = n && due >= 0 ? n.rows.slice(due, due + 12) : []
  const c = (k: keyof Loan['fields']) => isConfirmed(loan, k)

  return (
    <>
      <div className="no-print">
        <Top back={`#/vay/${loan.id}`} where={loan.name} />
      </div>
      <h1>Loan summary</h1>

      <section aria-labelledby="ins-h">
        <h2 id="ins-h">Key points</h2>
        {ins.unconfirmed > 0 && (
          <p className="hint" role="note">
            {ins.unconfirmed} terms are not checked yet, so the numbers below may change once you fill them in.
          </p>
        )}
        {ins.items.length === 0 ? (
          <p className="hint">The loan is not disbursed yet or is missing numbers, so there is nothing to summarise.</p>
        ) : (
          <div className="list">
            {ins.items.map((i) => (
              <div key={i.key} className="li" style={{ display: 'block' }}>
                <b>{i.title}</b>
                <p>{i.text}</p>
                <p className="hint" style={{ margin: '2px 0 0' }}>
                  {BASIS_LABEL[i.basis]}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="no-print fld" style={{ marginTop: 16 }}>
        <label className="check" style={{ boxShadow: 'none', padding: 0, background: 'none' }}>
          <input type="checkbox" checked={withName} onChange={(e) => setWithName(e.target.checked)} />
          <span>Include the loan name in the report (it may contain personal details)</span>
        </label>
        <button className="btn" style={{ marginTop: 12 }} onClick={() => window.print()}>
          Print or save as PDF
        </button>
        <p className="hint">In the print dialog, choose “Save as PDF”. The report is made on your device and is not sent anywhere.</p>
      </div>

      <article className="report" aria-label="Loan report">
        <h2>Loan report · {withName ? loan.name : KIND[loan.kind]}</h2>
        <p className="hint">Made on {fmtVN(today)} with Floaty. Not a bank statement.</p>

        <h3>Loan details</h3>
        <dl className="kv">
          <dt>Loan amount</dt>
          <dd>{c('principal') ? money(loan.principal) : 'not checked'}</dd>
          <dt>Disbursed on</dt>
          <dd>{c('disbursedOn') ? fmtVN(loan.disbursedOn) : 'not checked'}</dd>
          <dt>Term</dt>
          <dd>{c('termMonths') ? `${loan.termMonths} months` : 'not checked'}</dd>
          <dt>Repayment method</dt>
          <dd>{c('method') ? METHOD[loan.method] : 'not checked'}</dd>
          <dt>Promo</dt>
          <dd>{c('promo') ? loan.promo.map((p) => `${pct(p.rate)} for ${p.months} months`).join(', ') : 'not checked'}</dd>
          <dt>Post-promo rate</dt>
          <dd>
            {canFormula(loan)
              ? `base rate ${pct(loan.baseRate)} + margin ${pct(loan.margin)}`
              : fr?.source === 'log'
                ? `${pct(fr.rate)} (rate you logged, from ${fmtVN(fr.effectiveOn!)}); no base rate + margin formula yet`
                : 'no checked formula (base rate + margin) yet'}
          </dd>
          <dt>Prepayment fee</dt>
          <dd>{c('prepayFees') ? loan.prepayFees.map((f) => `from year ${f.fromYear}: ${pct(f.pct)}`).join('; ') || 'none' : 'not checked'}</dd>
          <dt>Required insurance</dt>
          <dd>{c('insurance') ? (loan.insurance.required ? `${money(loan.insurance.viaBank ? loan.insurance.annualPremium : loan.insurance.annualPremiumOutside)}/year` : 'no') : 'not checked'}</dd>
        </dl>

        <h3>Logged rates</h3>
        {loan.rateLog.length === 0 ? (
          <p className="hint">No rate changes logged.</p>
        ) : (
          <table className="sch">
            <thead>
              <tr>
                <th>From</th>
                <th>Rate</th>
                <th>Payment quoted by the bank</th>
              </tr>
            </thead>
            <tbody>
              {[...loan.rateLog]
                .sort((a, b) => a.effectiveOn.localeCompare(b.effectiveOn))
                .map((r) => (
                  <tr key={r.effectiveOn + r.rate}>
                    <td>{fmtVN(r.effectiveOn)}</td>
                    <td>{pct(r.rate)}</td>
                    <td>{r.payment ? money(r.payment) : '—'}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        )}

        <h3>Next 12 payments (estimate)</h3>
        {nextRows.length === 0 ? (
          <p className="hint">Not enough numbers for a schedule.</p>
        ) : (
          <table className="sch">
            <thead>
              <tr>
                <th><abbr title="Payment number">No.</abbr></th>
                <th>Date</th>
                <th>Rate</th>
                <th>Amount</th>
                <th>Balance</th>
              </tr>
            </thead>
            <tbody>
              {nextRows.map((r) => (
                <tr key={r.k}>
                  <td>{r.k}</td>
                  <td>{fmtVN(r.date)}</td>
                  {n!.unknown.has(r.k) ? (
                    <td colSpan={3}>Rate unknown</td>
                  ) : (
                    <>
                      <td>{pct(r.rate)}</td>
                      <td>{money(r.payment)}</td>
                      <td>{money(r.closing)}</td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}

        <h3>Logged payments</h3>
        {recorded.length === 0 ? (
          <p className="hint">No payments logged.</p>
        ) : (
          <table className="sch">
            <thead>
              <tr>
                <th>Payment</th>
                <th>Estimate</th>
                <th>Logged</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {recorded.map((p) => (
                <tr key={p.k}>
                  <td>{p.k}</td>
                  <td>{p.expected == null ? '—' : money(p.expected)}</td>
                  <td>{money(p.paid)}</td>
                  <td>{PAY_LABEL[p.status]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        <h3>Post-promo rate scenarios</h3>
        {scen.length === 0 ? (
          <p className="hint">The post-promo rate is unknown, so there are no scenarios.</p>
        ) : (
          <table className="sch">
            <thead>
              <tr>
                <th>Rate</th>
                <th>First post-promo payment</th>
                <th>Total interest over the term</th>
              </tr>
            </thead>
            <tbody>
              {scen.map(({ d, s }) => (
                <tr key={d}>
                  <td>
                    {pct(s.rate)}
                    {d ? ` (+${d})` : ''}
                  </td>
                  <td>{s.firstFloat ? money(s.firstFloat.payment) : '—'}</td>
                  <td>{money(s.totalInterest)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        <h3>Assumptions and limits</h3>
        <ul className="hint">
          <li>Balances and payments are estimates that assume every earlier payment was made in full and on time. The bank’s figures are the exact ones.</li>
          <li>Interest uses actual days over a 365-day year. Payment k is due k months after disbursement.</li>
          <li>Each scenario holds one rate to the end of the term, while real rates change at each reset. This is not a forecast.</li>
          <li>Numbers may differ from the bank by a few thousand dong because of rounding.</li>
          <li>Floaty does not connect to any bank. All numbers were entered or checked by the user.</li>
        </ul>
      </article>
    </>
  )
}
