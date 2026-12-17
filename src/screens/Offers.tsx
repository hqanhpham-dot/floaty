import { useEffect, useState, type ReactNode } from 'react'
import { useStore } from '../App'
import { compareOffers, hasFormula, missingFor, needsFloat, OFFER_LABEL, offerToLoan } from '../domain/offers'
import { dong, money, parseAmount, parseRate, pct } from '../domain/format'
import { blankOffer } from '../domain/store'
import { STRESS } from '../domain/health'
import type { LoanKind, Offer, OfferKey, OfferSource } from '../domain/types'
import { LevelPill, Term, Top } from '../ui/parts'

const SOURCE_LABEL: Record<OfferSource, string> = {
  contract: 'Contract',
  bank: 'Bank',
  self: 'Me',
  unknown: 'Not sure',
}
const SOURCE_SHORT: Record<OfferSource, string> = { contract: 'C', bank: 'B', self: 'Me', unknown: '?' }

export function OffersList() {
  const { offers, today, upsertOffer, loadSamples, removeOffer, loans } = useStore()
  const loansActive = loans.filter((l) => !l.settled)
  const add = () => {
    const o = blankOffer(today)
    upsertOffer(o)
    window.location.hash = `#/goi-vay/${o.id}`
  }
  return (
    <>
      <p className="hi">Trước khi ký</p>
      <h1>So các gói vay mới</h1>
      <p className="lead">
        Dành cho lúc bạn chưa ký, hoặc muốn xem các gói ngân hàng đang chào. Floaty tính tất cả theo cùng một cách, không chấm gói nào tốt hơn, chỉ cho bạn thấy mỗi gói lợi
        ở đâu, tốn ở đâu.
      </p>
      <div className="mode-note" role="note">
        <b>Đã có khoản vay và muốn giảm chi phí?</b>
        <p>
          Phần này không tính dư nợ hiện tại hay phí trả nợ trước hạn của khoản đang vay. Để so giữ nguyên, trả bớt gốc hay chuyển ngân hàng, mở khoản vay của bạn rồi chọn
          “Giữ, trả bớt hay chuyển”.
      <p className="hi">Before you sign</p>
      <h1>Compare new loan offers</h1>
      <p className="lead">
        For when you have not signed yet, or want to see what banks are offering. Floaty works out every offer the same way. It does not rate any offer as better; it only shows where each one saves
        and where it costs.
      </p>
      <div className="mode-note" role="note">
        <b>Already have a loan and want to pay less?</b>
        <p>
          This page does not count the balance or prepayment fee of a loan you already have. To compare keeping it, paying some off, or switching banks, open your loan and choose
          “Keep, prepay or refinance?”.
        </p>
        {loansActive.length > 0 && (
          <p>
            {loansActive.map((l, i) => (
              <span key={l.id}>
                {i > 0 ? ' · ' : ''}
                <a className="link" href={`#/vay/${l.id}/so-sanh`}>
                  {l.name}
                </a>
              </span>
            ))}
          </p>
        )}
      </div>
      {offers.length === 0 ? (
        <div className="list">
          <div className="li">
            <span>
              <b>No offers yet</b>
              <p>You need at least 2 offers to compare. Take the numbers from the bank’s quote or draft contract.</p>
            </span>
          </div>
        </div>
      ) : (
        <div className="list">
          {offers.map((o) => {
            const miss = missingFor(o)
            return (
              <div key={o.id} className="li">
                <a href={`#/goi-vay/${o.id}`} style={{ flex: 1, textDecoration: 'none', color: 'inherit' }}>
                  <b>{o.bank.trim() || 'Unnamed offer'}</b>
                  <p>
                    {o.principal ? money(o.principal) : 'No amount yet'}
                    {o.sources.promo !== 'unknown' && ` · promo ${pct(o.promo[0].rate)} for ${o.promo[0].months} months`}
                  </p>
                  {miss.length > 0 ? <LevelPill level="unknown">{miss.length} missing</LevelPill> : <LevelPill level="good">Ready to compare</LevelPill>}
                </a>
                <button className="link" onClick={() => removeOffer(o.id)} aria-label={`Delete ${o.bank || 'offer'}`}>
                  Delete
                </button>
              </div>
            )
          })}
        </div>
      )}
      <button className="btn" onClick={add}>
        Add an offer
      </button>
      {offers.length >= 2 && (
        <a className="btn sec" href="#/goi-vay/so">
          Compare {offers.length} offers
        </a>
      )}
      {!offers.some((o) => o.isSample) && (
        <button className="btn sec" onClick={loadSamples}>
          Try two sample offers
        </button>
      )}
      <p className="note">The two sample offers come from news reports in Dec 2026 (Dân Trí, Thương gia). Rates may have changed; check with the bank before you decide.</p>
    </>
  )
}

function SourcePick({ value, onChange }: { value: OfferSource; onChange: (s: OfferSource) => void }) {
  return (
    <div className="src" role="group" aria-label="Source of this number">
      Source:
      {(['contract', 'bank', 'self', 'unknown'] as OfferSource[]).map((s) => (
        <button key={s} type="button" className={value === s ? 'on' : ''} aria-pressed={value === s} onClick={() => onChange(s)}>
          {SOURCE_LABEL[s]}
        </button>
      ))}
    </div>
  )
}

/** Ô số giữ chuỗi người dùng gõ, chỉ ghi khi đọc được. */
function NumIn({ init, parse, onValue, unit, label, placeholder }: { init: string; parse: (s: string) => number | null; onValue: (v: number | null) => void; unit?: string; label: string; placeholder?: string }) {
  const [t, setT] = useState(init)
  const v = parse(t)
  return (
    <div className="inrow">
      <input
        className="in sm"
        inputMode="decimal"
        aria-label={label}
        placeholder={placeholder}
        value={t}
        onChange={(e) => {
          setT(e.target.value)
          onValue(parse(e.target.value))
        }}
        aria-invalid={t !== '' && v == null}
      />
      {unit && <span className="unit">{unit}</span>}
    </div>
  )
}

const rs = (n: number | null) => (n == null ? '' : String(n))
const ns = (n: number) => (n ? n.toLocaleString('vi-VN') : '')
const rate = (s: string) => {
  const v = parseRate(s)
  return v != null && v >= 0 && v <= 40 ? v : null
}

export function OfferEdit({ offer }: { offer: Offer }) {
  const { upsertOffer, upsert, today, removeOffer } = useStore()
  const o = offer
  const set = (patch: Partial<Offer>, k?: OfferKey, src?: OfferSource) => {
    const sources = { ...o.sources }
    if (k) sources[k] = src ?? (o.sources[k] === 'unknown' ? 'self' : o.sources[k])
    upsertOffer({ ...o, ...patch, sources })
  }
  const row = (k: OfferKey, children: ReactNode, term?: string) => (
    <div className="card" key={k}>
      <span className="lbl">{term ? <Term k={term}>{OFFER_LABEL[k]}</Term> : OFFER_LABEL[k]}</span>
      {children}
      <SourcePick value={o.sources[k]} onChange={(s) => set({}, k, s)} />
    </div>
  )
  const miss = missingFor(o)

  const toLoan = (kind: LoanKind) => {
    const l = offerToLoan(o, kind, today)
    upsert(l)
    window.location.hash = `#/vay/${l.id}`
  }

  return (
    <>
      <Top back="#/goi-vay" where="Offers" />
      <h1>{o.bank.trim() || 'New offer'}</h1>
      <p className="lead">Leave anything you don’t know as “Not sure”. Pick a source so you remember where each number came from.</p>
      {o.note && (
        <div className="warn-box" style={{ marginTop: 0, marginBottom: 12, background: 'var(--sky-s)' }}>
          <b>Where the numbers come from</b>
          <p>{o.note}</p>
        </div>
      )}
      <div className="card">
        <label className="lbl" htmlFor="bank">Bank or offer name</label>
        <input id="bank" className="in sm" value={o.bank} onChange={(e) => set({ bank: e.target.value })} placeholder="e.g. Bank X, 2027 home loan" />
      </div>

      {row('principal', <>
        <NumIn label="Loan amount" init={ns(o.principal)} parse={(s) => { const v = parseAmount(s); return v != null && v >= 1e6 ? v : null }} onValue={(v) => v != null && set({ principal: v }, 'principal')} placeholder="1.5b" />
        {o.principal > 0 && <p className="hint">= {dong(o.principal)}</p>}
      </>)}
      {row('termMonths', <>
        <NumIn label="Loan term" init={o.termMonths ? String(o.termMonths / 12) : ''} parse={(s) => { const v = parseRate(s); return v != null && v > 0 && v <= 35 ? Math.round(v * 12) : null }} onValue={(v) => v != null && set({ termMonths: v }, 'termMonths')} unit="years" />
      </>)}
      {row('method', <>
        <div className="seg">
          <button type="button" className={o.method === 'equal_principal' ? 'on' : ''} onClick={() => set({ method: 'equal_principal' }, 'method')}>
            Equal principal
          </button>
          <button type="button" className={o.method === 'annuity' ? 'on' : ''} onClick={() => set({ method: 'annuity' }, 'method')}>
            Annuity
          </button>
        </div>
      </>)}
      {row('promo', <>
        <div className="inrow">
          <NumIn label="Promo rate" init={rs(o.sources.promo === 'unknown' && !o.promo[0].rate ? null : o.promo[0].rate)} parse={rate} onValue={(v) => v != null && set({ promo: [{ ...o.promo[0], rate: v }] }, 'promo')} unit="% for" />
          <NumIn label="Promo months" init={String(o.promo[0].months)} parse={(s) => (/^\d+$/.test(s) && Number(s) <= 120 ? Number(s) : null)} onValue={(v) => v != null && set({ promo: [{ ...o.promo[0], months: v }] }, 'promo')} unit="months" />
        </div>
      </>, 'lai-uu-dai')}
      {row('baseRate', <>
        <NumIn label="Base rate" init={rs(o.baseRate || null)} parse={rate} onValue={(v) => v != null && set({ baseRate: v }, 'baseRate')} unit="%" />
      </>, 'lai-co-so')}
      {row('margin', <>
        <NumIn label="Margin" init={rs(o.margin || null)} parse={rate} onValue={(v) => v != null && set({ margin: v }, 'margin')} unit="pts" />
      </>, 'bien-do')}
      {row('afterRate', <>
        <NumIn label="Post-promo rate quoted by the bank" init={rs(o.afterRate)} parse={(s) => (s.trim() === '' ? null : rate(s))} onValue={(v) => set({ afterRate: v }, 'afterRate', v == null ? 'unknown' : undefined)} unit="%" placeholder="e.g. 11.5" />
        <p className="hint">Fill this in if the bank only said “about 11.5% after the promo” without splitting base rate and margin. If you have both base rate and margin, Floaty uses the formula instead.</p>
      </>)}
      {row('floorRate', <>
        <NumIn label="Floor rate" init={rs(o.floorRate)} parse={(s) => (s.trim() === '' ? null : rate(s))} onValue={(v) => set({ floorRate: v }, 'floorRate')} unit="%" placeholder="leave blank if none" />
      </>, 'lai-san')}
      {row('prepayFees', <>
        {o.prepayFees.map((f, i) => (
          <div className="inrow" key={i} style={{ marginBottom: 6 }}>
            <span className="unit">From year {f.fromYear}:</span>
            <NumIn
              label={`Fee from year ${f.fromYear}`}
              init={rs(f.pct)}
              parse={(s) => { const v = parseRate(s); return v != null && v >= 0 && v <= 10 ? v : null }}
              onValue={(v) => v != null && set({ prepayFees: o.prepayFees.map((x, j) => (j === i ? { ...x, pct: v } : x)) }, 'prepayFees')}
              unit="%"
            />
          </div>
        ))}
        <div className="acts">
          {o.prepayFees.length < 5 && (
            <button type="button" className="chip" onClick={() => set({ prepayFees: [...o.prepayFees, { fromYear: (o.prepayFees.at(-1)?.fromYear ?? 0) + 1, pct: 0 }] }, 'prepayFees')}>
              + Add a year
            </button>
          )}
          {o.prepayFees.length > 1 && (
            <button type="button" className="chip" onClick={() => set({ prepayFees: o.prepayFees.slice(0, -1) }, 'prepayFees')}>
              Remove last year
            </button>
          )}
        </div>
      </>, 'phi-tra-truoc')}
      {row('insurancePerYear', <>
        <NumIn label="Insurance per year" init={ns(o.insurancePerYear)} parse={(s) => (s.trim() === '0' ? 0 : parseAmount(s))} onValue={(v) => v != null && set({ insurancePerYear: v }, 'insurancePerYear')} placeholder="3m, or 0" />
      </>)}
      {row('upfrontFees', <>
        <NumIn label="One-off costs" init={ns(o.upfrontFees)} parse={(s) => (s.trim() === '0' ? 0 : parseAmount(s))} onValue={(v) => v != null && set({ upfrontFees: v }, 'upfrontFees')} placeholder="4m, or 0" />
      </>)}

      {miss.length > 0 ? (
        <div className="warn-box">
          <b>A few numbers are missing</b>
          <p>{miss.join(', ')}.</p>
        </div>
      ) : (
        <div className="ok-box">
          <b>This offer is ready to compare</b>
        </div>
      )}
      <a className="btn" href="#/goi-vay/so">
        See comparison
      </a>
      <details className="card" style={{ marginTop: 16 }}>
        <summary style={{ fontWeight: 900, cursor: 'pointer' }}>Chose this offer? Turn it into a loan to keep tracking it</summary>
        <p className="hint">Known fields, including the post-promo rate, insurance and one-off costs, are copied with their sources. The loan stays “Not disbursed” until you enter the disbursement date.</p>
        <div className="acts">
          <button className="chip" onClick={() => toLoan('home')}>
            Home loan
          </button>
          <button className="chip" onClick={() => toLoan('car')}>
            Car loan
          </button>
        </div>
      </details>
      <button
        className="link"
        style={{ margin: '18px 4px' }}
        onClick={() => {
          removeOffer(o.id)
          window.location.hash = '#/goi-vay'
        }}
      >
        Delete this offer
      </button>
    </>
  )
}

export function OffersCompare() {
  const { offers, track } = useStore()
  const c = compareOffers(offers, STRESS)
  useEffect(() => {
    if (c.ok) track('offers_compared', { n: offers.length })
    // chỉ ghi một lần khi mở màn hình
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (!c.ok)
    return (
      <>
        <Top back="#/goi-vay" where="Compare offers" />
        <h1>A few numbers are missing</h1>
        <div className="list">
          {c.missing.map((m) => (
            <div key={m.bank} className="li">
              <span>
                <b>{m.bank}</b>
                <p>Missing: {m.fields.join(', ')}.</p>
              </span>
            </div>
          ))}
        </div>
        <a className="btn" href="#/goi-vay">
          Add the numbers
        </a>
      </>
    )

  const R = c.results
  const nm = (o: Offer) => o.bank.trim() || 'Unnamed offer'
  const src = (o: Offer, k: OfferKey) => <sup className="srcmark" title={SOURCE_LABEL[o.sources[k]]}>{SOURCE_SHORT[o.sources[k]]}</sup>
  const rows: [string, (i: number) => ReactNode][] = [
    ['Promo rate', (i) => <>{R[i].offer.promo.map((t) => `${pct(t.rate)} · ${t.months} mo`).join(', then ')}{src(R[i].offer, 'promo')}</>],
    ['Post-promo rate', (i) => (needsFloat(R[i].offer) ? <>{pct(R[i].floatRate)}{src(R[i].offer, hasFormula(R[i].offer) ? 'margin' : 'afterRate')}</> : 'None: promo covers the full term')],
    ['First monthly payment', (i) => money(R[i].firstPayment)],
    ['First post-promo payment', (i) => (R[i].firstFloatPayment == null ? '—' : money(R[i].firstFloatPayment!))],
    ['Interest during promo', (i) => money(R[i].promoInterest)],
    ['Interest after the promo', (i) => money(R[i].afterInterest)],
    ['Total interest', (i) => money(R[i].totalInterest)],
    ['Total fees', (i) => <>{money(R[i].fees)}{src(R[i].offer, 'upfrontFees')}</>],
    ['Total cost of the loan (estimate)', (i) => <b>{money(R[i].totalCost)}</b>],
    [`If rates rise ${STRESS} points: first post-promo payment`, (i) => (R[i].stress.firstFloatPayment == null ? '—' : money(R[i].stress.firstFloatPayment!))],
    [`If rates rise ${STRESS} points: total cost`, (i) => money(R[i].stress.totalCost)],
  ]

  return (
    <>
      <Top back="#/goi-vay" where="Compare offers" />
      <h1>Where each offer saves and where it costs</h1>
      {c.warnings.map((w) => (
        <div key={w} className="warn-box" style={{ marginTop: 0, marginBottom: 12 }}>
          <p style={{ margin: 0 }}>{w}</p>
        </div>
      ))}
      <div style={{ overflowX: 'auto' }}>
        <table className="ctable">
          <thead>
            <tr>
              <th></th>
              {R.map((r) => (
                <th key={r.offer.id}>{nm(r.offer)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, f]) => (
              <tr key={label}>
                <td>{label}</td>
                {R.map((r, i) => (
                  <td key={r.offer.id}>{f(i)}</td>
                ))}
              </tr>
            ))}
            <tr>
              <td>Not counted</td>
              {R.map((r) => (
                <td key={r.offer.id} style={{ fontWeight: 600, fontSize: 12.5 }}>
                  {r.notes.length ? r.notes.join(', ') : 'none'}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      <p className="hint">Source: C = contract, B = bank (advice, offer sheet, notice), Me = entered by you, ? = not sure.</p>

      <section className="sec">
        <h2>How they differ</h2>
        <div className="list">
          {c.tradeoffs.map((t) => (
            <div key={t} className="li">
              <span>
                <p style={{ margin: 0, color: 'var(--ink)' }}>{t}</p>
              </span>
            </div>
          ))}
        </div>
      </section>
      <details className="card" style={{ marginTop: 16 }}>
        <summary style={{ fontWeight: 900, cursor: 'pointer' }}>How Floaty works it out</summary>
        <p className="hint">
          Post-promo rate = base rate + margin, never below the floor rate if there is one, held fixed for the whole term so offers compare fairly. Interest uses actual days / 365 on the
          balance. Total fees = insurance per year × years + one-off costs. Prepayment fees only apply if you prepay, so they are not added.
          In reality the base rate changes over time. The “rates rise {STRESS} points” rows only show how much more you would pay if rates went up. They are not a forecast.
        </p>
      </details>
      <p className="note">Floaty does not rank banks and takes no referral fees from any bank.</p>
    </>
  )
}
