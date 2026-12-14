import { useEffect, useState } from 'react'
import { useStore } from '../App'
import { cashflow, emergency, NO_STRESS, type Stress } from '../domain/cashflow'
import { dong, money, parseAmount } from '../domain/format'
import { blankProfile } from '../domain/store'
import type { Profile } from '../domain/types'
import { LevelPill, Term } from '../ui/parts'

type MoneyKey = 'monthlyIncome' | 'livingCosts' | 'otherDebtPayments' | 'otherFixedCosts' | 'savings' | 'emergencyFund'
const INPUTS: [MoneyKey, string, string][] = [
  ['monthlyIncome', 'Monthly income', 'What your household takes home each month, after tax. E.g. 40m'],
  ['livingCosts', 'Living costs', 'Food, utilities, transport, children'],
  ['otherDebtPayments', 'Other loan payments per month', 'Credit cards, instalments, consumer loans not in Floaty'],
  ['otherFixedCosts', 'Other fixed costs', 'Insurance, school fees, rent…'],
  ['savings', 'Savings', 'Total savings you have now (optional)'],
  ['emergencyFund', 'Emergency fund', 'Money you keep aside for the unexpected'],
]

function MoneyIn({ k, label, hint, profile, onSet }: { k: MoneyKey; label: string; hint: string; profile: Profile; onSet: (k: MoneyKey, v: number | null) => void }) {
  const v0 = profile[k]
  const [t, setT] = useState(v0 == null ? '' : v0.toLocaleString('en-US'))
  const v = t.trim() === '' ? null : t.trim() === '0' ? 0 : parseAmount(t)
  const bad = t.trim() !== '' && v == null
  return (
    <div className="card">
      <label className="lbl" htmlFor={`cf-${k}`}>
        {label}
      </label>
      <div className="inrow">
        <input
          id={`cf-${k}`}
          className="in sm"
          inputMode="decimal"
          value={t}
          placeholder="leave blank if you prefer"
          aria-invalid={bad}
          onChange={(e) => {
            setT(e.target.value)
            const s = e.target.value.trim()
            const n = s === '' ? null : s === '0' ? 0 : parseAmount(s)
            if (s === '' || n != null) onSet(k, n)
          }}
        />
        <span className="unit">/month</span>
      </div>
      <p className="hint">{bad ? 'Floaty can\'t read this number. Try again, e.g. 25m or 25,000,000.' : v != null && v > 0 ? `= ${dong(v)}` : hint}</p>
    </div>
  )
}

const pctTxt = (x: number) => `${Math.round(x * 100)}%`

export function CashFlow() {
  const { profile, setProfile, loans, today, track, withUndo } = useStore()
  const [s, setS] = useState<Stress>(NO_STRESS)
  const [ver, setVer] = useState(0)
  useEffect(() => {
    track('cashflow_viewed')
  }, [track])

  const set = (k: MoneyKey, v: number | null) => setProfile((p) => ({ ...p, [k]: v }))
  const base = cashflow(profile, loans, today)
  const cur = cashflow(profile, loans, today, s)
  const stressed = s.incomeCut || s.livingUp || s.rateUp
  const em = emergency(profile, base.debt)
  const level = (c: typeof cur) => (c.left < 0 ? 'high' : c.left < c.income * 0.1 ? 'watch' : 'good')
  const seg = (v: number, total: number) => `${Math.max(0, Math.min(100, (v / total) * 100))}%`

  const bar = (c: typeof cur, title: string) => {
    const total = Math.max(c.income, c.costs + c.debt, 1)
    return (
      <div style={{ marginTop: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5, fontWeight: 800, marginBottom: 6 }}>
          <span>{title}</span>
          <span>{c.left < 0 ? `short ${money(-c.left)}` : `${money(c.left)} left`}</span>
        </div>
        <div className="stack" role="img" aria-label={`${title}: loan payments ${money(c.debt)}, living ${money(c.living)}, fixed ${money(c.fixed)}, left ${money(c.left)}`}>
          <i style={{ width: seg(c.debt, total), background: 'var(--ink)' }} />
          <i style={{ width: seg(c.living, total), background: 'var(--sky)' }} />
          <i style={{ width: seg(c.fixed, total), background: 'var(--lilac)' }} />
          {c.left > 0 && <i style={{ width: seg(c.left, total), background: 'var(--good)' }} />}
          {c.left < 0 && <i style={{ width: seg(-c.left, total), background: 'repeating-linear-gradient(135deg, var(--high) 0 5px, var(--high-s) 5px 9px)' }} />}
        </div>
      </div>
    )
  }

  const chips = (field: keyof Stress, opts: number[], unit: (n: number) => string) => (
    <div className="acts" role="group">
      {opts.map((n) => (
        <button key={n} type="button" className={`chip ${s[field] === n ? 'on' : ''}`} aria-pressed={s[field] === n} onClick={() => setS({ ...s, [field]: n })}>
          {unit(n)}
        </button>
      ))}
    </div>
  )

  return (
    <>
      <p className="hi">Optional</p>
      <h1>Monthly budget</h1>
      <p className="lead">See what is left each month after loan payments. It's optional; the loan features work without it.</p>

      {profile.isSample && (
        <div className="warn-box" style={{ marginTop: 0, marginBottom: 12 }}>
          <b>These are sample figures</b>
          <p>The ₫35M income is Ms Hà's from the sample loan (CafeF, 28 Oct 2026). The article doesn't give spending, so the other fields are blank.</p>
          <button
            className="btn small sec"
            style={{ marginTop: 10 }}
            onClick={() => {
              withUndo('Sample budget cleared', (d) => ({ ...d, profile: blankProfile() }))
              setVer((v) => v + 1)
            }}
          >
            Clear the sample to enter yours
          </button>
        </div>
      )}

      <section aria-label="Result">
        {!base.ready ? (
          <div className="list">
            <div className="li">
              <span>
                <LevelPill level="unknown">Not enough data</LevelPill>
                <b style={{ marginTop: 6 }}>Still needed: {base.missing.join(', ').toLowerCase()}</b>
                <p>Floaty doesn't guess your budget. Enter it below to see the result right away.</p>
              </span>
            </div>
          </div>
        ) : (
          <div className="fc">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ margin: 0, fontSize: 18 }}>{stressed ? 'If something unexpected happens' : 'Each month'}</h2>
              <LevelPill level={level(cur)}>{cur.left < 0 ? 'Short' : level(cur) === 'watch' ? 'Tight' : 'Some left'}</LevelPill>
            </div>
            <dl className="kv">
              <dt>Total income</dt>
              <dd>{money(cur.income)}</dd>
              <dt>Costs (living + fixed)</dt>
              <dd>{money(cur.costs)}</dd>
              <dt>Loan payments</dt>
              <dd>{money(cur.debt)}</dd>
              <dt>Left over</dt>
              <dd style={{ color: cur.left < 0 ? 'var(--high-ink)' : undefined }}>{money(cur.left)}</dd>
              <dt>
                <Term k="ty-le-tra-no">Debt-to-income ratio</Term>
              </dt>
              <dd>{cur.debtRatio == null ? '—' : pctTxt(cur.debtRatio)}</dd>
            </dl>
            {stressed ? bar(base, 'Now') : null}
            {bar(cur, stressed ? 'If something unexpected happens' : 'Where income goes')}
            <div className="legend">
              <span><i style={{ background: 'var(--ink)' }} />Loan payments</span>
              <span><i style={{ background: 'var(--sky)' }} />Living</span>
              <span><i style={{ background: 'var(--lilac)' }} />Other fixed</span>
              <span><i style={{ background: 'var(--good)' }} />Left over</span>
              <span><i style={{ background: 'var(--high)' }} />Short</span>
            </div>
            {cur.partial && <p className="hint">Post-promo payments for loans without a known rate are not included.</p>}
          </div>
        )}
      </section>

      {base.ready && (
        <section className="sec">
          <h2>What if…</h2>
          <div className="card">
            <span className="lbl">Income falls</span>
            {chips('incomeCut', [0, 10, 20], (n) => (n ? `−${n}%` : 'Same'))}
            <span className="lbl" style={{ marginTop: 12 }}>Living costs rise</span>
            {chips('livingUp', [0, 10, 20], (n) => (n ? `+${n}%` : 'Same'))}
            <span className="lbl" style={{ marginTop: 12 }}>Base rate rises</span>
            {chips('rateUp', [0, 1, 2, 3], (n) => (n ? `+${n} pts` : 'No change'))}
            {stressed ? (
              <p className="hint">
                Left over goes from {money(base.left)} to {money(cur.left)} ({cur.left - base.left >= 0 ? '+' : '−'}
                {money(Math.abs(cur.left - base.left))}).
              </p>
            ) : null}
          </div>
        </section>
      )}

      <section className="sec">
        <h2>Emergency fund</h2>
        <div className="card">
          {em.ready ? (
            <>
              <p style={{ margin: 0, fontSize: 15 }}>
                If you lost your income, your {money(em.fund)} fund covers loan payments for about <b>{em.months!.toLocaleString('en-US', { maximumFractionDigits: 1 })} months</b>.
              </p>
              <span className="lbl" style={{ marginTop: 12 }}>Your target</span>
              <div className="acts" role="group" aria-label="Target months">
                {[3, 6, 9, 12].map((n) => (
                  <button
                    key={n}
                    type="button"
                    className={`chip ${profile.emergencyTargetMonths === n ? 'on' : ''}`}
                    aria-pressed={profile.emergencyTargetMonths === n}
                    onClick={() => setProfile((p) => ({ ...p, emergencyTargetMonths: n }))}
                  >
                    {n} months
                  </button>
                ))}
              </div>
              <div className="stack" style={{ marginTop: 12 }} role="img" aria-label={`${money(em.fund)} saved of a ${money(em.target)} target`}>
                <i style={{ width: seg(em.fund, Math.max(em.target, em.fund)), background: 'var(--good)' }} />
              </div>
              <p className="hint">
                Target of {profile.emergencyTargetMonths} months = {money(em.target)}. {em.gap > 0 ? `${money(em.gap)} to go.` : 'Target reached.'}
              </p>
            </>
          ) : (
            <p style={{ margin: 0 }}>
              {profile.emergencyFund == null ? 'Enter your emergency fund below to see how long it lasts.' : 'No active loan to count months against.'}
            </p>
          )}
          <p className="hint">
            How Floaty calculates: the fund only covers loan payments (using your highest-payment month in the next year, including other loans), not spending or deposit interest.
            You choose how many months is enough; Floaty doesn't set a level.
          </p>
        </div>
      </section>

      <section className="sec" key={ver}>
        <h2>Your numbers</h2>
        {INPUTS.map(([k, label, hint]) => (
          <MoneyIn key={k} k={k} label={label} hint={hint} profile={profile} onSet={set} />
        ))}
      </section>
      <p className="note">
        Loan payments use the highest-payment month in the next year for loans in Floaty, plus other loans you entered. When testing a rate rise, Floaty applies it only from the next rate change
        of each loan. Your numbers stay in this browser on this device.
      </p>
    </>
  )
}
