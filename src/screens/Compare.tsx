import { useEffect, useState } from 'react'
import { useStore } from '../App'
import { compare, periodsDue, promoMonths } from '../domain/calc'
import { loanState } from '../domain/fields'
import { addMonths, fmtVN } from '../domain/dates'
import { money, parseAmount, parseRate } from '../domain/format'
import type { Loan } from '../domain/types'
import { Estimate, Mascot, Top } from '../ui/parts'
import { currentFloatRate } from '../domain/forecast'

function Diff({ v, keep }: { v: number; keep: number }) {
  const d = v - keep
  if (Math.abs(d) < 1000) return <span className="diff">Gần bằng giữ nguyên</span>
  return (
    <span className="diff" style={{ background: d < 0 ? 'var(--sage-s)' : 'var(--coral-s)' }}>
      {d < 0 ? 'Ít hơn' : 'Nhiều hơn'} giữ nguyên {money(Math.abs(d))}
    </span>
  )
}

export function CompareScreen({ loan }: { loan: Loan }) {
  const { today, track } = useStore()
  const st = loanState(loan, today)
  const due = periodsDue(loan, today)
  const pm = promoMonths(loan)
  const [when, setWhen] = useState<'now' | 'promo'>(st === 'promo' ? 'promo' : 'now')
  const fr = currentFloatRate(loan)
  const [rate, setRate] = useState(String(fr?.rate ?? 13).replace('.', ','))
  const [part, setPart] = useState('')
  const [hasNew, setHasNew] = useState(false)
  const at = when === 'promo' ? pm : Math.max(due, 1)
  const remaining = loan.termMonths - at
  const [nl, setNl] = useState({ months: '12', prate: '', frate: '', fees: '', term: String(remaining) })

  const r = parseRate(rate) ?? 0
  const newLoan = hasNew
    ? {
        promo: nl.months.trim() && nl.months !== '0' ? [{ months: Number(nl.months), rate: parseRate(nl.prate) ?? -1 }] : [],
        floatRate: parseRate(nl.frate) ?? 0,
        fees: nl.fees.trim() === '0' ? 0 : (parseAmount(nl.fees) ?? -1),
        termMonths: Number(nl.term),
      }
    : null
  const res = compare(loan, { atPeriod: at, floatRate: r, partialAmount: parseAmount(part) ?? 0, newLoan })
  const atDate = addMonths(loan.disbursedOn, at)
  const resOk = res.ok
  useEffect(() => {
    if (resOk) track('compare_used', { loanId: loan.id })
  }, [resOk, track, loan.id])

  return (
    <>
      <Top back={`#/vay/${loan.id}`} where={loan.name} />
      <h1>So các lựa chọn</h1>
      <p className="lead">Tổng tiền bạn sẽ chi ra từ {fmtVN(atDate)} tới khi trả hết nợ, gồm gốc, lãi và các khoản phí bạn đã nhập.</p>

      <div className="fld">
        {st === 'promo' && (
          <>
            <span className="lbl" style={{ marginBottom: 6 }}>Tính từ</span>
            <div className="seg" style={{ marginBottom: 12 }}>
              <button className={when === 'now' ? 'on' : ''} onClick={() => setWhen('now')}>
                Kỳ tới
              </button>
              <button className={when === 'promo' ? 'on' : ''} onClick={() => setWhen('promo')}>
                Khi hết ưu đãi
              </button>
            </div>
          </>
        )}
        <span className="lbl">Lãi giả định nếu giữ khoản vay hiện tại</span>
        <div className="inrow">
          <input className="in sm" inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} />
          <span className="unit">%/năm</span>
        </div>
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
                <span className="lbl">Kỳ hạn (tháng)</span>
                <input className="in sm" inputMode="numeric" value={nl.term} onChange={(e) => setNl({ ...nl, term: e.target.value })} />
              </label>
            </div>
            <label>
              <span className="lbl" style={{ marginTop: 8 }}>Phí của khoản vay mới (thẩm định, đăng ký thế chấp, công chứng…)</span>
              <input className="in sm" inputMode="decimal" value={nl.fees} onChange={(e) => setNl({ ...nl, fees: e.target.value })} placeholder="ví dụ 5 triệu, không có thì 0" />
            </label>
          </div>
        )}
      </div>

      {!res.ok ? (
        <div className="warn-box" style={{ display: 'flex', gap: 12 }}>
          <div style={{ flex: 1 }}>
            <b>Chưa đủ để so</b>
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
          <p className="hi">Dư nợ lúc đó: {money(res.balance)}</p>
          <div className="cmp">
            <h3>Giữ nguyên</h3>
            <p className="total">{money(res.keep.cost)}</p>
            <dl>
              <dt>Kỳ trả kế tiếp</dt>
              <dd>{money(res.keep.nextPayment)}</dd>
            </dl>
          </div>
          {res.partial && (
            <div className="cmp">
              <h3>Trả bớt {money(res.partial.amount)}</h3>
              <p className="total">{money(res.partial.cost)}</p>
              <Diff v={res.partial.cost} keep={res.keep.cost} />
              <dl>
                <dt>Phí trả trước</dt>
                <dd>{money(res.partial.fee)}</dd>
                <dt>Kỳ trả kế tiếp</dt>
                <dd>{money(res.partial.nextPayment)}</dd>
              </dl>
              <p className="hint">Giả định ngân hàng giữ kỳ hạn và giảm tiền trả mỗi kỳ. Có ngân hàng rút ngắn kỳ hạn thay vào đó.</p>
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
                <dt>Kỳ trả đầu của khoản mới</dt>
                <dd>{money(res.refinance.nextPayment)}</dd>
              </dl>
              <div className="warn-box">
                <b>Có thể cần sẵn {money(res.refinance.cashNeeded)}</b>
                <p>
                  Nếu ngân hàng mới không giải ngân trả thẳng khoản cũ, bạn phải tất toán trước để giải chấp tài sản. Hãy hỏi ngân hàng mới
                  điều này trước khi quyết định.
                </p>
              </div>
            </div>
          )}
          <p className="note">
            Floaty chỉ cộng các khoản tiền, chưa tính giá trị của tiền theo thời gian và chưa tính bảo hiểm của khoản vay mới. Lãi sau ưu
            đãi được giữ cố định để so; thực tế có thể đổi.
          </p>
        </>
      )}
      <Estimate />
    </>
  )
}
