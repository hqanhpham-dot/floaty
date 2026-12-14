import { useEffect, useState } from 'react'
import { useDraft } from '../ui/draft'
import { useStore } from '../App'
import { compare, promoMonths } from '../domain/calc'
import { loanState } from '../domain/fields'
import { addMonths, fmtVN } from '../domain/dates'
import { money, parseAmount, parseRate } from '../domain/format'
import type { Loan } from '../domain/types'
import { Estimate, Mascot, Top } from '../ui/parts'
import { belowFloor, floatAssumptions, rateSourceOf } from '../domain/assumptions'
import { bankBalanceCheck, bankBalanceNote, nextActionPeriod, paidAssumption, paidStatus, planningFloatRate } from '../domain/forecast'

function Diff({ v, keep }: { v: number; keep: number }) {
  const d = v - keep
  if (Math.abs(d) < 1000) return <span className="diff">Gần bằng nếu giữ nguyên</span>
  return (
    <span className="diff" style={{ background: d < 0 ? 'var(--sage-s)' : 'var(--coral-s)' }}>
      {d < 0 ? 'Ít hơn' : 'Nhiều hơn'} so với giữ nguyên {money(Math.abs(d))}
    </span>
  )
}

export function CompareScreen({ loan }: { loan: Loan }) {
  const { today, track } = useStore()
  const st = loanState(loan, today)
  const nap = nextActionPeriod(loan, today)
  const pm = promoMonths(loan)
  const [when, setWhen] = useState<'now' | 'promo'>(st === 'promo' ? 'promo' : 'now')
  const fr = planningFloatRate(loan, today)
  const [rate, setRate] = useDraft(`cmp-${loan.id}-rate`, fr ? String(fr.rate).replace('.', ',') : '')
  const [part, setPart] = useDraft(`cmp-${loan.id}-part`, '')
  const [hasNew, setHasNew] = useDraft(`cmp-${loan.id}-hasNew`, false)
  // So từ ngay sau kỳ trả tới (không lùi về kỳ đã qua, kể cả khi chưa tới kỳ đầu), hoặc từ lúc hết ưu đãi.
  const at = when === 'promo' ? Math.max(pm, nap) : nap
  const bb = bankBalanceCheck(loan, today)
  const ps = paidStatus(loan, today)
  const remaining = loan.termMonths - at
  const [nl, setNl] = useDraft(`cmp-${loan.id}-nl`, { months: '12', prate: '', frate: '', fees: '', term: String(remaining), ins: '' })

  const r = parseRate(rate)
  const rateErr = rate.trim() === '' ? 'Nhập mức lãi bạn muốn thử.' : r == null || r < 0 || r > 40 ? 'Nhập một mức từ 0 tới 40%/năm.' : null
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
      <h1>Giữ, trả bớt hay chuyển ngân hàng?</h1>
      <div className="mode-note" role="note">
        <b>Tối ưu khoản vay bạn đang trả</b>
        <p>
          Floaty đặt ba cách cạnh nhau: giữ nguyên, trả bớt gốc, hoặc chuyển sang ngân hàng khác, tính từ dư nợ hiện tại và có phí trả nợ trước hạn. Nếu bạn chưa vay và chỉ muốn so
          các gói mới, dùng{' '}
          <a className="link" href="#/goi-vay">
            So gói vay mới
          </a>
          .
        </p>
      </div>
      <p className="lead">
        Tổng tiền bạn sẽ chi ra từ kỳ {at + 1} ({fmtVN(addMonths(loan.disbursedOn, at + 1))}) tới khi trả hết nợ, gồm gốc, lãi, bảo
        hiểm và các khoản phí bạn đã nhập.
      </p>

      <div className="fld">
        {st === 'promo' && (
          <>
            <span className="lbl" style={{ marginBottom: 6 }}>Tính từ</span>
            <div className="seg" style={{ marginBottom: 12 }}>
              <button className={when === 'now' ? 'on' : ''} onClick={() => setWhen('now')}>
                Sau kỳ trả tới
              </button>
              <button className={when === 'promo' ? 'on' : ''} onClick={() => setWhen('promo')}>
                Khi hết ưu đãi
              </button>
            </div>
          </>
        )}
        <label className="lbl" htmlFor="cmp-rate">
          Nếu giữ khoản vay này, lãi sau ưu đãi là bao nhiêu?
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
          <span className="unit">%/năm</span>
        </div>
        {rateErr ? (
          <p className="err" id="cmp-rate-err">
            {rateErr}
          </p>
        ) : (
          <p className="hint" id="cmp-rate-hint">
            {fr?.source === 'log'
              ? `Đang điền sẵn mức bạn ghi, áp dụng từ ${fmtVN(fr.effectiveOn!)}. `
              : fr
                ? 'Đang điền sẵn mức theo công thức trong hợp đồng. '
                : ''}
            Floaty giữ mức này cố định tới hết hạn để dễ so. Thực tế lãi có thể đổi.
            {floorWarn && <b style={{ display: 'block', color: 'var(--tomato)' }}>{floorWarn}</b>}
          </p>
        )}
        <span className="lbl" style={{ marginTop: 12 }}>Số tiền bạn có thể trả bớt (không bắt buộc)</span>
        <div className="inrow">
          <input className="in sm" inputMode="decimal" value={part} onChange={(e) => setPart(e.target.value)} placeholder="ví dụ 300 triệu" />
          <span className="unit">đồng</span>
        </div>
        <label className="check" style={{ boxShadow: 'none', padding: '12px 0 0' }}>
          <input type="checkbox" checked={hasNew} onChange={(e) => setHasNew(e.target.checked)} />
          <span>Tôi có đề nghị vay từ ngân hàng khác</span>
        </label>
        {hasNew && (
          <div style={{ marginTop: 8 }}>
            <div className="inrow">
              <label style={{ flex: 1 }}>
                <span className="lbl">Ưu đãi (tháng)</span>
                <input className="in sm" inputMode="numeric" value={nl.months} onChange={(e) => setNl({ ...nl, months: e.target.value })} />
              </label>
              <label style={{ flex: 1 }}>
                <span className="lbl">Lãi ưu đãi %</span>
                <input className="in sm" inputMode="decimal" value={nl.prate} onChange={(e) => setNl({ ...nl, prate: e.target.value })} />
              </label>
            </div>
            <div className="inrow" style={{ marginTop: 8 }}>
              <label style={{ flex: 1 }}>
                <span className="lbl">Lãi sau ưu đãi %</span>
                <input className="in sm" inputMode="decimal" value={nl.frate} onChange={(e) => setNl({ ...nl, frate: e.target.value })} />
              </label>
              <label style={{ flex: 1 }}>
                <span className="lbl">Thời hạn vay (tháng)</span>
                <input className="in sm" inputMode="numeric" value={nl.term} onChange={(e) => setNl({ ...nl, term: e.target.value })} />
              </label>
            </div>
            <label>
              <span className="lbl" style={{ marginTop: 8 }}>Bảo hiểm bắt buộc của khoản vay mới, mỗi năm</span>
              <input className="in sm" inputMode="decimal" value={nl.ins} onChange={(e) => setNl({ ...nl, ins: e.target.value })} placeholder="không có thì 0, chưa biết thì để trống" />
            </label>
            <label>
              <span className="lbl" style={{ marginTop: 8 }}>Phí của khoản vay mới (thẩm định, đăng ký thế chấp, công chứng…)</span>
              <input className="in sm" inputMode="decimal" value={nl.fees} onChange={(e) => setNl({ ...nl, fees: e.target.value })} placeholder="ví dụ 5 triệu, không có thì 0" />
            </label>
          </div>
        )}
      </div>

      {rateErr ? null : !res.ok ? (
        <div className="warn-box" style={{ display: 'flex', gap: 12 }}>
          <div style={{ flex: 1 }}>
            <b>Còn thiếu vài số để so</b>
            <p>Còn thiếu: {res.missing.join('; ')}.</p>
            <p>
              <a className="link" href={`#/vay/${loan.id}/kiem`}>
                Xem câu hỏi để hỏi ngân hàng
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
            {bb && ` ${bankBalanceNote(bb)}`}
          </p>
          <div className="cmp">
            <h3>Giữ nguyên</h3>
            <p className="total">{money(res.keep.cost)}</p>
            <dl>
              <dt>Trong đó lãi</dt>
              <dd>{money(res.keep.interest)}</dd>
              <dt>Bảo hiểm còn phải đóng</dt>
              <dd>{money(res.keep.insurance)}</dd>
              <dt>Kỳ trả tới{res.keep.nextDate ? `, ${fmtVN(res.keep.nextDate)}` : ''}</dt>
              <dd>{money(res.keep.nextPayment)}</dd>
            </dl>
          </div>
          {res.partial && (
            <div className="cmp">
              <h3>Trả bớt {money(res.partial.amount)}</h3>
              <p className="total">{money(res.partial.cost)}</p>
              <Diff v={res.partial.cost} keep={res.keep.cost} />
              <dl>
                <dt>Tiền cần sẵn để trả bớt</dt>
                <dd>{money(res.partial.cashNeeded)}</dd>
                <dt>Phí trả trước</dt>
                <dd>{money(res.partial.fee)}</dd>
                {res.partial.closeFees > 0 && (
                  <>
                    <dt>Phí khác khi tất toán</dt>
                    <dd>{money(res.partial.closeFees)}</dd>
                  </>
                )}
                <dt>Lãi còn lại</dt>
                <dd>{money(res.partial.interest)}</dd>
                <dt>Bảo hiểm còn phải đóng</dt>
                <dd>{money(res.partial.insurance)}</dd>
                <dt>Kỳ trả tới{res.partial.nextDate ? `, ${fmtVN(res.partial.nextDate)}` : ''}</dt>
                <dd>{res.partial.nextDate ? money(res.partial.nextPayment) : 'Đã trả hết'}</dd>
              </dl>
              <p className="hint">Floaty giả định ngân hàng giữ thời hạn vay và giảm tiền trả mỗi kỳ. Có ngân hàng làm ngược lại: giữ tiền trả, rút ngắn thời hạn.</p>
            </div>
          )}
          {res.refinance && (
            <div className="cmp">
              <h3>Chuyển sang khoản vay mới</h3>
              <p className="total">{money(res.refinance.cost)}</p>
              <Diff v={res.refinance.cost} keep={res.keep.cost} />
              <dl>
                <dt>Phí trả trước khoản cũ</dt>
                <dd>{money(res.refinance.prepayFee)}</dd>
                <dt>Phí khác khi tất toán</dt>
                <dd>{money(res.refinance.otherCloseFees)}</dd>
                <dt>Phí khoản vay mới</dt>
                <dd>{money(res.refinance.newFees)}</dd>
                <dt>Lãi của khoản mới</dt>
                <dd>{money(res.refinance.interest)}</dd>
                <dt>Bảo hiểm của khoản mới</dt>
                <dd>{money(res.refinance.insurance)}</dd>
                <dt>Kỳ trả đầu của khoản mới{res.refinance.nextDate ? `, ${fmtVN(res.refinance.nextDate)}` : ''}</dt>
                <dd>{money(res.refinance.nextPayment)}</dd>
              </dl>
              <div className="warn-box">
                <b>Có thể cần sẵn {money(res.refinance.cashNeeded)}</b>
                <p>
                  Nếu ngân hàng mới không trả thẳng khoản cũ giúp bạn, bạn phải tự trả hết khoản cũ trước để lấy lại giấy tờ tài sản. Bạn hỏi ngân hàng mới điều này trước khi quyết định.
                </p>
              </div>
            </div>
          )}
          {res.notCounted.length > 0 && (
            <div className="warn-box">
              <b>Chưa cộng vào tổng</b>
              <p>{res.notCounted.join('; ')}.</p>
            </div>
          )}
<details className="card" style={{ boxShadow: 'none' }}>
            <summary style={{ fontWeight: 900, cursor: 'pointer' }}>Floaty đang giả định những gì về lãi và các kỳ đã qua</summary>
            <ul className="hint">
              {used && floatAssumptions(loan, used, { usesLog: true }).map((t) => <li key={t}>{t}</li>)}
              <li>Mọi cách đều bắt đầu ngay sau kỳ {at}. {paidAssumption(ps)}</li>
              <li>Trả bớt gốc: ngân hàng giữ thời hạn vay, giảm tiền trả mỗi kỳ. Có ngân hàng rút ngắn thời hạn thay vào đó.</li>
              <li>Phí trả trước hạn tính theo năm vay của kỳ tới.</li>
              <li>Floaty chỉ cộng các khoản tiền, chưa tính chuyện tiền hôm nay đáng giá hơn tiền vài năm sau.</li>
            </ul>
          </details>
          <p className="note">
            Đây là phép cộng theo giả định, không phải dự báo hay lời khuyên. Tiền trả mỗi kỳ thấp hơn chưa chắc tổng chi phí thấp hơn, nên bạn xem cả tổng tiền và số tiền cần có sẵn.
          </p>
        </>
      )}
      <Estimate />
    </>
  )
}
