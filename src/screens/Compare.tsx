import { useEffect, useState } from 'react'
import { useDraft } from '../ui/draft'
import { useStore } from '../App'
import { compare, promoMonths } from '../domain/calc'
import { loanState } from '../domain/fields'
import { addMonths, fmtVN } from '../domain/dates'
import { money, parseAmount, parseRate, pct } from '../domain/format'
import type { Loan } from '../domain/types'
import { Estimate, Mascot, Top } from '../ui/parts'
import { belowFloor, floatAssumptions, rateSourceOf } from '../domain/assumptions'
import { nextActionPeriod, paidAssumption, paidStatus, planningFloatRate } from '../domain/forecast'
import { bankBalanceCheck, bankBalanceNote, nextActionPeriod, paidAssumption, paidStatus, planningFloatRate } from '../domain/forecast'

function Diff({ v, keep }: { v: number; keep: number }) {
  const d = v - keep
  if (Math.abs(d) < 1000) return <span className="diff">About the same as keeping</span>
  return (
    <span className="diff" style={{ background: d < 0 ? 'var(--sage-s)' : 'var(--coral-s)' }}>
      {money(Math.abs(d))} {d < 0 ? 'less' : 'more'} than keeping
    </span>
  )
}

export function CompareScreen({ loan }: { loan: Loan }) {
  const { today, track } = useStore()
  const st = loanState(loan, today)
  const nap = nextActionPeriod(loan, today)
  const pm = promoMonths(loan)
  const [when, setWhen] = useState<'now' | 'promo'>(st === 'promo' ? 'promo' : 'now')
  const fr = currentFloatRate(loan, today)
  const [rate, setRate] = useDraft(`cmp-${loan.id}-rate`, fr ? String(fr.rate).replace('.', ',') : '')
  const [part, setPart] = useDraft(`cmp-${loan.id}-part`, '')
  const [hasNew, setHasNew] = useDraft(`cmp-${loan.id}-hasNew`, false)
  // Số kỳ coi như đã trả: chưa tới kỳ đầu thì 0, so bắt đầu từ kỳ 1.
  const at = when === 'promo' ? Math.max(pm, due) : due
  const fr = planningFloatRate(loan, today)
  const [rate, setRate] = useDraft(`cmp-${loan.id}-rate`, fr ? String(fr.rate) : '')
  const [part, setPart] = useDraft(`cmp-${loan.id}-part`, '')
  const [hasNew, setHasNew] = useDraft(`cmp-${loan.id}-hasNew`, false)
  // So từ ngay sau kỳ trả tới (không lùi về kỳ đã qua, kể cả khi chưa tới kỳ đầu), hoặc từ lúc hết ưu đãi.
  const at = when === 'promo' ? Math.max(pm, nap) : nap
  const bb = bankBalanceCheck(loan, today)
  const ps = paidStatus(loan, today)
  const remaining = loan.termMonths - at
  const [nl, setNl] = useDraft(`cmp-${loan.id}-nl`, { months: '12', prate: '', frate: '', fees: '', term: String(remaining), ins: '' })

  const r = parseRate(rate)
  const rateErr = rate.trim() === '' ? 'Enter the rate you want to test.' : r == null || r < 0 || r > 40 ? 'Enter a rate from 0 to 40% a year.' : null
  const insVal = nl.ins.trim() === '' ? null : nl.ins.trim() === '0' ? 0 : (parseAmount(nl.ins) ?? -1)
  const newLoan = hasNew
    ? {
        promo: nl.months.trim() && nl.months !== '0' ? [{ months: Number(nl.months), rate: parseRate(nl.prate) ?? -1 }] : [],
        floatRate: parseRate(nl.frate) ?? Number.NaN,
        fees: nl.fees.trim() === '0' ? 0 : (parseAmount(nl.fees) ?? -1),
        termMonths: Number(nl.term),
        insurancePerYear: insVal != null && insVal < 0 ? null : insVal,
      }
    : null
  const res = compare(loan, { atPeriod: at, floatRate: r ?? Number.NaN, partialAmount: parseAmount(part) ?? 0, newLoan })
  const resOk = res.ok && !rateErr
  const used = rateSourceOf(r, fr)
  const floorWarn = r != null ? belowFloor(loan, r) : null
  useEffect(() => {
    if (resOk) track('compare_used', { loanId: loan.id })
  }, [resOk, track, loan.id])

  return (
    <>
      <Top back={`#/vay/${loan.id}`} where={loan.name} />
      <h1>Tối ưu khoản vay hiện tại</h1>
      <p className="hint" style={{ marginTop: -4 }}>
        Đặt cạnh nhau: giữ nguyên, trả bớt gốc, hoặc chuyển sang ngân hàng khác. Muốn so các gói vay mới khi chưa vay, dùng tab{' '}
        <a className="link" href="#/goi-vay">
          So gói vay
        </a>
        .
      </p>
      <h1>Giữ, trả bớt hay chuyển ngân hàng?</h1>
      <div className="mode-note" role="note">
        <b>Tối ưu khoản vay bạn đang trả</b>
        <p>
          Floaty đặt ba cách cạnh nhau: giữ nguyên, trả bớt gốc, hoặc chuyển sang ngân hàng khác, tính từ dư nợ hiện tại và có phí trả nợ trước hạn. Nếu bạn chưa vay và chỉ muốn so
          các gói mới, dùng{' '}
          <a className="link" href="#/goi-vay">
            So gói vay mới
      <h1>Keep, prepay or refinance?</h1>
      <div className="mode-note" role="note">
        <b>Optimise the loan you are repaying</b>
        <p>
          Floaty puts three options side by side: keep the loan, prepay some principal, or move to another bank, starting from your current balance and including prepayment fees. If you haven't borrowed yet and just want to compare
          new offers, use{' '}
          <a className="link" href="#/goi-vay">
            Compare new offers
          </a>
          .
        </p>
      </div>
      <p className="lead">
        Total you will pay from payment {at + 1} ({fmtVN(addMonths(loan.disbursedOn, at + 1))}) until the loan is repaid, including principal, interest,
        insurance and the fees you entered.
      </p>

      <div className="fld">
        {st === 'promo' && (
          <>
            <span className="lbl" style={{ marginBottom: 6 }}>Start from</span>
            <div className="seg" style={{ marginBottom: 12 }}>
              <button className={when === 'now' ? 'on' : ''} onClick={() => setWhen('now')}>
                Sau kỳ trả tới
                After the next payment
              </button>
              <button className={when === 'promo' ? 'on' : ''} onClick={() => setWhen('promo')}>
                When the promo ends
              </button>
            </div>
          </>
        )}
        <label className="lbl" htmlFor="cmp-rate">
          If you keep this loan, what is the post-promo rate?
        </label>
        <div className="inrow">
          <input
            id="cmp-rate"
            className="in sm"
            inputMode="decimal"
            value={rate}
            onChange={(e) => setRate(e.target.value)}
            aria-invalid={rateErr != null}
            aria-describedby={rateErr ? 'cmp-rate-err' : 'cmp-rate-hint'}
          />
          <span className="unit">% a year</span>
        </div>
        {rateErr ? (
          <p className="err" id="cmp-rate-err">
            {rateErr}
          </p>
        ) : (
          <p className="hint" id="cmp-rate-hint">
            {fr?.source === 'log'
              ? `Prefilled with the rate you logged, effective ${fmtVN(fr.effectiveOn!)}. `
              : fr
                ? 'Prefilled from the contract formula. '
                : ''}
            Floaty giữ mức này cố định tới hết hạn để dễ so. Thực tế lãi có thể đổi.
            Floaty holds this rate fixed to the end of the term to make comparison easy. In reality it can change.
            {floorWarn && <b style={{ display: 'block', color: 'var(--tomato)' }}>{floorWarn}</b>}
          </p>
        )}
        <span className="lbl" style={{ marginTop: 12 }}>Amount you could prepay (optional)</span>
        <div className="inrow">
          <input className="in sm" inputMode="decimal" value={part} onChange={(e) => setPart(e.target.value)} placeholder="e.g. 300m" />
          <span className="unit">VND</span>
        </div>
        <label className="check" style={{ boxShadow: 'none', padding: '12px 0 0' }}>
          <input type="checkbox" checked={hasNew} onChange={(e) => setHasNew(e.target.checked)} />
          <span>I have an offer from another bank</span>
        </label>
        {hasNew && (
          <div style={{ marginTop: 8 }}>
            <div className="inrow">
              <label style={{ flex: 1 }}>
                <span className="lbl">Promo (months)</span>
                <input className="in sm" inputMode="numeric" value={nl.months} onChange={(e) => setNl({ ...nl, months: e.target.value })} />
              </label>
              <label style={{ flex: 1 }}>
                <span className="lbl">Promo rate %</span>
                <input className="in sm" inputMode="decimal" value={nl.prate} onChange={(e) => setNl({ ...nl, prate: e.target.value })} />
              </label>
            </div>
            <div className="inrow" style={{ marginTop: 8 }}>
              <label style={{ flex: 1 }}>
                <span className="lbl">Post-promo rate %</span>
                <input className="in sm" inputMode="decimal" value={nl.frate} onChange={(e) => setNl({ ...nl, frate: e.target.value })} />
              </label>
              <label style={{ flex: 1 }}>
                <span className="lbl">Loan term (months)</span>
                <input className="in sm" inputMode="numeric" value={nl.term} onChange={(e) => setNl({ ...nl, term: e.target.value })} />
              </label>
            </div>
            <label>
              <span className="lbl" style={{ marginTop: 8 }}>Required insurance on the new loan, per year</span>
              <input className="in sm" inputMode="decimal" value={nl.ins} onChange={(e) => setNl({ ...nl, ins: e.target.value })} placeholder="0 if none, blank if unknown" />
            </label>
            <label>
              <span className="lbl" style={{ marginTop: 8 }}>New loan fees (appraisal, mortgage registration, notary…)</span>
              <input className="in sm" inputMode="decimal" value={nl.fees} onChange={(e) => setNl({ ...nl, fees: e.target.value })} placeholder="e.g. 5m, 0 if none" />
            </label>
          </div>
        )}
      </div>

      {rateErr ? null : !res.ok ? (
        <div className="warn-box" style={{ display: 'flex', gap: 12 }}>
          <div style={{ flex: 1 }}>
            <b>A few numbers are missing</b>
            <p>Missing: {res.missing.join('; ')}.</p>
            <p>
              <a className="link" href={`#/vay/${loan.id}/kiem`}>
                See questions to ask your bank
              </a>
            </p>
          </div>
          <Mascot size={70} mood="think" />
        </div>
      ) : (
        <>
          <p className="hi">Dư nợ theo lịch lúc bắt đầu so: {money(res.balance)}</p>
          <p className="hint" style={{ marginTop: 0 }}>
            Floaty giả định bạn trả bớt hoặc chuyển ngân hàng ngay sau khi trả kỳ {at} ({fmtVN(addMonths(loan.disbursedOn, at))}). Các kỳ tới lúc đó giống nhau ở cả ba cách nên
            không cộng vào. {paidAssumption(ps)}
          <p className="hi">Scheduled balance at the start: {money(res.balance)}</p>
          <p className="hint" style={{ marginTop: 0 }}>
            Floaty assumes you prepay or refinance right after payment {at} ({fmtVN(addMonths(loan.disbursedOn, at))}). Payments up to then are the same in all three options, so they
            aren't counted. {paidAssumption(ps)}
            {bb && ` ${bankBalanceNote(bb)}`}
          </p>
          <div className="cmp">
            <h3>Keep the loan</h3>
            <p className="total">{money(res.keep.cost)}</p>
            <dl>
              <dt>Of which interest</dt>
              <dd>{money(res.keep.interest)}</dd>
              <dt>Insurance still to pay</dt>
              <dd>{money(res.keep.insurance)}</dd>
              <dt>Next payment{res.keep.nextDate ? `, ${fmtVN(res.keep.nextDate)}` : ''}</dt>
              <dd>{money(res.keep.nextPayment)}</dd>
            </dl>
          </div>
          {res.partial && (
            <div className="cmp">
              <h3>Prepay {money(res.partial.amount)}</h3>
              <p className="total">{money(res.partial.cost)}</p>
              <Diff v={res.partial.cost} keep={res.keep.cost} />
              <dl>
                <dt>Cash needed to prepay</dt>
                <dd>{money(res.partial.cashNeeded)}</dd>
                <dt>Prepayment fee</dt>
                <dd>{money(res.partial.fee)}</dd>
                {res.partial.closeFees > 0 && (
                  <>
                    <dt>Other payoff fees</dt>
                    <dd>{money(res.partial.closeFees)}</dd>
                  </>
                )}
                <dt>Remaining interest</dt>
                <dd>{money(res.partial.interest)}</dd>
                <dt>Insurance still to pay</dt>
                <dd>{money(res.partial.insurance)}</dd>
                <dt>Next payment{res.partial.nextDate ? `, ${fmtVN(res.partial.nextDate)}` : ''}</dt>
                <dd>{res.partial.nextDate ? money(res.partial.nextPayment) : 'Fully repaid'}</dd>
              </dl>
              <p className="hint">Floaty assumes the bank keeps the term and lowers each payment. Some banks do the opposite: keep the payment and shorten the term.</p>
            </div>
          )}
          {res.refinance && (
            <div className="cmp">
              <h3>Move to a new loan</h3>
              <p className="total">{money(res.refinance.cost)}</p>
              <Diff v={res.refinance.cost} keep={res.keep.cost} />
              <dl>
                <dt>Prepayment fee on the old loan</dt>
                <dd>{money(res.refinance.prepayFee)}</dd>
                <dt>Other payoff fees</dt>
                <dd>{money(res.refinance.otherCloseFees)}</dd>
                <dt>New loan fees</dt>
                <dd>{money(res.refinance.newFees)}</dd>
                <dt>Interest on the new loan</dt>
                <dd>{money(res.refinance.interest)}</dd>
                <dt>Insurance on the new loan</dt>
                <dd>{money(res.refinance.insurance)}</dd>
                <dt>First payment on the new loan{res.refinance.nextDate ? `, ${fmtVN(res.refinance.nextDate)}` : ''}</dt>
                <dd>{money(res.refinance.nextPayment)}</dd>
              </dl>
              <div className="warn-box">
                <b>You may need {money(res.refinance.cashNeeded)} in cash</b>
                <p>
                  If the new bank won't pay off the old loan directly, you must repay it yourself first to get your property papers back. Ask the new bank about this before deciding.
                </p>
              </div>
            </div>
          )}
          {res.notCounted.length > 0 && (
            <div className="warn-box">
              <b>Not included in the total</b>
              <p>{res.notCounted.join('; ')}.</p>
            </div>
          )}
<details className="card" style={{ boxShadow: 'none' }}>
            <summary style={{ fontWeight: 900, cursor: 'pointer' }}>Các giả định đang dùng</summary>
            <ul className="hint">
              <li>Lãi sau ưu đãi giữ ở {pct(r ?? 0)}/năm tới hết hạn. Thực tế lãi có thể đổi mỗi kỳ điều chỉnh.</li>
              <li>{at === 0 ? 'Chưa tới kỳ trả đầu tiên.' : `${at} kỳ trước đã trả đủ và đúng hạn.`}</li>
              <li>Trả bớt gốc: ngân hàng giữ kỳ hạn, giảm tiền trả mỗi kỳ. Có ngân hàng rút ngắn kỳ hạn thay vào đó.</li>
              <li>Phí trả trước hạn tính theo năm vay của kỳ kế tiếp.</li>
              <li>Chỉ cộng các khoản tiền, chưa tính giá trị của tiền theo thời gian.</li>
            </ul>
          </details>
          <p className="note">
            Đây là phép cộng theo giả định, không phải dự báo hay lời khuyên. Tiền trả mỗi kỳ thấp hơn chưa chắc tổng chi phí thấp hơn; hãy
            xem cả tổng tiền và tiền cần sẵn.
            <summary style={{ fontWeight: 900, cursor: 'pointer' }}>Floaty đang giả định những gì về lãi và các kỳ đã qua</summary>
            <ul className="hint">
              {used && floatAssumptions(loan, used, { usesLog: true }).map((t) => <li key={t}>{t}</li>)}
              <li>Mọi cách đều bắt đầu ngay sau kỳ {at}. {paidAssumption(ps)}</li>
              <li>Trả bớt gốc: ngân hàng giữ thời hạn vay, giảm tiền trả mỗi kỳ. Có ngân hàng rút ngắn thời hạn thay vào đó.</li>
              <li>Phí trả trước hạn tính theo năm vay của kỳ tới.</li>
              <li>Floaty chỉ cộng các khoản tiền, chưa tính chuyện tiền hôm nay đáng giá hơn tiền vài năm sau.</li>
            <summary style={{ fontWeight: 900, cursor: 'pointer' }}>What Floaty assumes about rates and past payments</summary>
            <ul className="hint">
              {used && floatAssumptions(loan, used, { usesLog: true }).map((t) => <li key={t}>{t}</li>)}
              <li>Every option starts right after payment {at}. {paidAssumption(ps)}</li>
              <li>Prepaying principal: the bank keeps the term and lowers each payment. Some banks shorten the term instead.</li>
              <li>The prepayment fee uses the loan year of the next payment.</li>
              <li>Floaty simply adds amounts up; it doesn't account for money today being worth more than money years from now.</li>
            </ul>
          </details>
          <p className="note">
            This is arithmetic on assumptions, not a forecast or advice. A lower monthly payment doesn't always mean a lower total cost, so look at both the total and the cash you need up front.
          </p>
        </>
      )}
      <Estimate />
    </>
  )
}
