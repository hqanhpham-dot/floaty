import { useEffect, useState } from 'react'
import { useStore } from '../App'
import { canFormula, canSchedule } from '../domain/fields'
import { floatingRate, round2, scenario, schedule } from '../domain/calc'
import { fmtVN } from '../domain/dates'
import { money, parseRate, pct } from '../domain/format'
import type { Loan } from '../domain/types'
import { Estimate, Mascot, Top, NeedBasics } from '../ui/parts'
import { belowFloor, floatAssumptions } from '../domain/assumptions'
import { planningFloatRate } from '../domain/forecast'

const COLORS = ['var(--sky)', 'var(--butter)', 'var(--coral)']

export function Scenarios({ loan }: { loan: Loan }) {
  const { profile, track, today } = useStore()
  const formula = canFormula(loan)
  // Mức gốc để thử: công thức trong hợp đồng, nếu không có thì mức lãi bạn đã ghi. Không có cả hai thì để trống, không tự đặt số.
  const logged = formula ? null : planningFloatRate(loan, today)
  const r0 = formula ? floatingRate(loan) : (logged?.rate ?? null)
  const [rates, setRates] = useState<string[]>(r0 != null ? [r0, r0 + 2, r0 + 4].map((r) => String(round2(r)).replace('.', ',')) : ['', '', ''])
  const [rates, setRates] = useState<string[]>(r0 != null ? [r0, r0 + 2, r0 + 4].map((r) => String(round2(r))) : ['', '', ''])
  const [drop, setDrop] = useState(false)
  const ready = canSchedule(loan)
  useEffect(() => {
    if (ready) track('scenario_viewed', { loanId: loan.id })
  }, [ready, track, loan.id])

  if (!canSchedule(loan))
    return (
      <>
        <Top back={`#/vay/${loan.id}`} where={loan.name} />
        <div className="hero">
          <Mascot size={110} mood="think" />
          <h1>Try rate changes</h1>
          <NeedBasics loanId={loan.id} why="try different rates" />
        </div>
      </>
    )

  const labels = formula
    ? ['Theo công thức, lãi cơ sở như hiện nay', 'Nếu lãi cơ sở tăng 2 điểm', 'Nếu lãi cơ sở tăng 4 điểm']
    : r0 != null
      ? ['Mức lãi bạn đã ghi', 'Nếu cao hơn 2 điểm', 'Nếu cao hơn 4 điểm']
      : ['Mức thử 1', 'Mức thử 2', 'Mức thử 3']
  const parsed = rates.map((s) => parseRate(s))
  const results = parsed.map((r) => (r != null && r > 0 && r < 40 ? scenario(loan, r) : null))
    ? ['By formula, base rate as today', 'If the base rate rises 2 points', 'If the base rate rises 4 points']
    : r0 != null
      ? ['The rate you logged', 'If 2 points higher', 'If 4 points higher']
      : ['Test rate 1', 'Test rate 2', 'Test rate 3']
  const parsed = rates.map((s) => parseRate(s))
  const results = parsed.map((r) => (r != null && r > 0 && r < 40 ? scenario(loan, r, { rateLog: loan.rateLog, today }) : null))
  const promoPay = schedule(loan, { floatRate: r0 ?? 0 })[0]?.payment ?? 0
  const maxPay = Math.max(promoPay, ...results.map((r) => r?.firstFloat?.payment ?? 0))
  const income = profile.monthlyIncome ? profile.monthlyIncome * (drop ? 0.8 : 1) : null

  return (
    <>
      <Top back={`#/vay/${loan.id}`} where={loan.name} />
      <h1>If the post-promo rate is…</h1>
      <p className="lead">
        {formula
          ? `Theo hợp đồng bạn đã kiểm: lãi cơ sở ${pct(loan.baseRate)} + biên độ ${pct(loan.margin)}${loan.insurance.viaBank || !loan.insurance.extraMarginIfOutside ? '' : ` + ${pct(loan.insurance.extraMarginIfOutside)} vì tự mua bảo hiểm`}${loan.floorRate != null ? `, không thấp hơn ${pct(loan.floorRate)}` : ''}. Lãi cơ sở lấy ngày ${fmtVN(loan.baseAsOf)}.`
          : r0 != null
            ? `Bạn chưa có lãi cơ sở và biên độ, nên Floaty lấy mức lãi bạn đã ghi (${pct(r0)}) làm mốc. Bạn sửa số % ở từng thẻ để thử.`
            : 'Bạn chưa có lãi cơ sở, biên độ hay mức lãi ngân hàng báo. Nhập vài mức lãi bạn muốn thử vào từng thẻ, ví dụ mức ngân hàng đang áp dụng cho khoản vay mới.'}
          ? `From the contract you checked: base rate ${pct(loan.baseRate)} + margin ${pct(loan.margin)}${loan.insurance.viaBank || !loan.insurance.extraMarginIfOutside ? '' : ` + ${pct(loan.insurance.extraMarginIfOutside)} for buying your own insurance`}${loan.floorRate != null ? `, not below ${pct(loan.floorRate)}` : ''}. Base rate as of ${fmtVN(loan.baseAsOf)}.`
          : r0 != null
            ? `You don\'t have a base rate and margin yet, so Floaty starts from the rate you logged (${pct(r0)}). Edit the % on each card to test.`
            : 'You don\'t have a base rate, margin or bank-quoted rate yet. Enter a few rates to test on each card, for example what banks charge on new loans.'}
      </p>

      <div className="card" style={{ padding: '12px 16px' }}>
        <small>During the promo</small>
        <div className="r" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <b style={{ fontSize: 22, fontWeight: 900 }}>{money(promoPay)}</b>
          <span style={{ fontSize: 13.5, color: 'var(--ink2)' }}>first payment</span>
        </div>
        <div className="bar" style={{ background: 'var(--bg)' }}>
          <i style={{ width: `${(promoPay / maxPay) * 100}%`, background: 'var(--mute)' }} />
        </div>
      </div>

      {results.map((r, i) => (
        <section className="sc" key={i} style={{ background: COLORS[i] }}>
          <div className="r">
            <b>{labels[i]}</b>
            <span className="inrow" style={{ width: 118 }}>
              <input
                className="in sm"
                aria-label={`Test rate ${i + 1}`}
                inputMode="decimal"
                value={rates[i]}
                onChange={(e) => setRates(rates.map((x, j) => (j === i ? e.target.value : x)))}
                style={{ height: 38, background: 'rgba(255,255,255,.75)', border: 0, textAlign: 'right' }}
              />
              <span className="unit" style={{ color: '#3d3530' }}>%</span>
            </span>
          </div>
          {r?.firstFloat ? (
            <>
              <p className="pay" style={{ margin: '4px 0 0' }}>
                {money(r.firstFloat.payment)} <small>payment {r.firstFloat.k}, {fmtVN(r.firstFloat.date)}</small>
              </p>
              <div className="bar">
                <i style={{ width: `${(r.firstFloat.payment / maxPay) * 100}%` }} />
              </div>
              <div className="meta">
                <span>Nhiều hơn kỳ đầu {money(r.firstFloat.payment - promoPay)}</span>
                <span>Tổng tiền lãi cả thời hạn vay: {money(r.totalInterest)}</span>
                {loan.fields.insurance !== 'confirmed' && loan.fields.insurance !== 'not_in_contract' ? (
                  <span>Chưa tính bảo hiểm (bạn chưa kiểm điều kiện bảo hiểm)</span>
                ) : (
                  r.insuranceTotal > 0 && <span>Bảo hiểm cả thời hạn vay: {money(r.insuranceTotal)}</span>
                <span>{money(r.firstFloat.payment - promoPay)} more than the first payment</span>
                <span>Total interest over the term: {money(r.totalInterest)}</span>
                {loan.fields.insurance !== 'confirmed' && loan.fields.insurance !== 'not_in_contract' ? (
                  <span>Insurance not included (insurance terms not checked)</span>
                ) : (
                  r.insuranceTotal > 0 && <span>Insurance over the term: {money(r.insuranceTotal)}</span>
                )}
              </div>
              {income && (
                <span className="ratio">
                  {Math.round((r.firstFloat.payment / income) * 100)}% of income{drop ? ' (after a 20% drop)' : ''}
                </span>
              )}
            </>
          ) : (
            <p style={{ margin: '8px 0 0', fontSize: 14.5 }}>{r ? 'This loan has no floating-rate period.' : 'Enter a rate from 0 to 40%.'}</p>
          )}
          {parsed[i] != null && belowFloor(loan, parsed[i]!) && <p style={{ margin: '6px 0 0', fontSize: 13.5, fontWeight: 800 }}>{belowFloor(loan, parsed[i]!)}</p>}
        </section>
      ))}

      {profile.monthlyIncome ? (
        <label className="check" style={{ marginTop: 4 }}>
          <input type="checkbox" checked={drop} onChange={(e) => setDrop(e.target.checked)} />
          <span>
            Try a 20% income drop
            <small style={{ display: 'block', color: 'var(--mute)', fontSize: 13 }}>Many borrowers in the press say an income drop hurts as much as a rate rise.</small>
          </span>
        </label>
      ) : (
        <p className="note">
          Enter your income under Budget to see what share goes to loan payments.{' '}
          <a className="link" href="#/thu-chi">
            Enter income
          </a>
        </p>
      )}

      {loan.fields.insurance === 'confirmed' && loan.insurance.required && formula && <InsuranceCompare loan={loan} />}
      <details className="card" style={{ boxShadow: 'none' }}>
        <summary style={{ fontWeight: 900, cursor: 'pointer' }}>Floaty đang giả định những gì về lãi</summary>
        <ul className="hint">
          <li>Mỗi thẻ giữ một mức lãi cố định từ khi hết ưu đãi tới hết thời hạn vay, để dễ so. Các thẻ không dùng mức lãi bạn đã ghi cho từng kỳ.</li>
        <summary style={{ fontWeight: 900, cursor: 'pointer' }}>What Floaty assumes about rates</summary>
        <ul className="hint">
          <li>
            {loan.rateLog.length
              ? 'Floating periods that started before today use the rates you logged. From today, each card holds its test rate fixed to the end of the term, to make comparison easy.'
              : 'Each card holds one fixed rate from the end of the promo to the end of the term, to make comparison easy.'}
          </li>
          {floatAssumptions(loan, { rate: parsed[0] ?? r0 ?? 0, source: formula ? 'formula' : logged ? 'log' : 'input', effectiveOn: logged?.effectiveOn })
            .slice(1)
            .map((t) => (
              <li key={t}>{t}</li>
            ))}
        </ul>
      </details>
      <Estimate />
    </>
  )
}

function InsuranceCompare({ loan }: { loan: Loan }) {
  const years = Math.ceil(loan.termMonths / 12)
  const bank = { ...loan, insurance: { ...loan.insurance, viaBank: true } }
  const self = { ...loan, insurance: { ...loan.insurance, viaBank: false } }
  const rb = floatingRate(bank)
  const rs = floatingRate(self)
  const ib = scenario(bank, rb).totalInterest
  const is = scenario(self, rs).totalInterest
  const pb = loan.insurance.annualPremium * years
  const ps = loan.insurance.annualPremiumOutside * years
  const known = loan.insurance.annualPremiumOutside > 0
  return (
    <>
      <h2>Insurance through the bank or on your own?</h2>
      <div>
        <div className="cmp">
          <h3>Through the bank</h3>
          <dl>
            <dt>Post-promo rate</dt>
            <dd>{pct(rb)}</dd>
            <dt>Total interest</dt>
            <dd>{money(ib)}</dd>
            <dt>Insurance, {years} years</dt>
            <dd>{money(pb)}</dd>
          </dl>
          <p className="total">{money(ib + pb)}</p>
        </div>
        <div className="cmp">
          <h3>On your own</h3>
          <dl>
            <dt>Post-promo rate</dt>
            <dd>{pct(rs)}</dd>
            <dt>Total interest</dt>
            <dd>{money(is)}</dd>
            <dt>Insurance, {years} years</dt>
            <dd>{known ? money(ps) : 'no quote yet'}</dd>
          </dl>
          <p className="total">{known ? money(is + ps) : '—'}</p>
        </div>
      </div>
      <p className="note">
        {known
          ? `Difference between the two: ${money(Math.abs(is + ps - (ib + pb)))}. Premiums can change each year; Floaty keeps the amount you entered.`
          : 'Get an insurance quote elsewhere and enter it in the Insurance step to compare both sides.'}
      </p>
    </>
  )
}
