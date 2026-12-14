import { useStore } from '../App'
import { periodsDue } from '../domain/calc'
import { canSchedule, isConfirmed } from '../domain/fields'
import { addMonths, fmtVN } from '../domain/dates'
import { planningFloatRate } from '../domain/forecast'
import { money, parseAmount, parseRate } from '../domain/format'
import { whatIf } from '../domain/whatif'
import type { Loan } from '../domain/types'
import { useDraft } from '../ui/draft'
import { Estimate, Top, NeedBasics } from '../ui/parts'
import { floatAssumptions, rateSourceOf } from '../domain/assumptions'
import { paidAssumption, paidStatus } from '../domain/forecast'

const num = (s: string) => (s.trim() === '' ? 0 : s.trim() === '0' ? 0 : (parseAmount(s) ?? Number.NaN))

/** Mô phỏng trả thêm gốc: hằng tháng, một lần, thời điểm, giảm tiền mỗi kỳ hay rút ngắn kỳ hạn, cộng lãi tăng. */
export function WhatIfScreen({ loan }: { loan: Loan }) {
  const { today } = useStore()
  const fr = planningFloatRate(loan, today)
  const k = `wi-${loan.id}-`
  const [rate, setRate] = useDraft(`${k}rate`, fr ? String(fr.rate).replace('.', ',') : '')
  const [delta, setDelta] = useDraft(`${k}delta`, 0)
  const [monthly, setMonthly] = useDraft(`${k}m`, '')
  const [once, setOnce] = useDraft(`${k}o`, '')
  const [onceIn, setOnceIn] = useDraft(`${k}oi`, '0')
  const [startIn, setStartIn] = useDraft(`${k}si`, '0')
  const [mode, setMode] = useDraft<'lower_payment' | 'shorter_term'>(`${k}mode`, 'shorter_term')

  if (!canSchedule(loan))
    return (
      <>
        <Top back={`#/vay/${loan.id}`} where={loan.name} />
        <h1>Nếu trả thêm gốc</h1>
        <NeedBasics loanId={loan.id} why="tính tiền lãi bớt được" />
      </>
    )

  const r = parseRate(rate)
  const due = periodsDue(loan, today)
  // Kỳ sớm nhất có thể trả thêm: ngay sau kỳ trả tới.
  const first = due + 1
  const res = whatIf(loan, today, {
    floatRate: r ?? Number.NaN,
    rateDelta: delta,
    monthly: num(monthly),
    once: num(once),
    onceAfter: first + Number(onceIn),
    startAfter: due + Number(startIn),
    mode,
  })
  const rateErr = rate.trim() === '' ? 'Nhập mức lãi sau ưu đãi bạn muốn thử.' : r == null || r < 0 || r > 40 ? 'Nhập một mức từ 0 tới 40%/năm.' : null
  const offsets = [0, 3, 6, 12, 24].filter((o) => first + o < loan.termMonths)

  return (
    <>
      <Top back={`#/vay/${loan.id}`} where={loan.name} />
      <h1>Nếu trả thêm gốc</h1>
      <p className="lead">Thử trả thêm mỗi tháng hoặc một lần, xem bớt được bao nhiêu lãi, xong sớm bao lâu và mất bao nhiêu phí trả trước.</p>

      <div className="fld">
        <label className="lbl" htmlFor="wi-rate">
          Lãi sau ưu đãi để tính thử
        </label>
        <div className="inrow">
          <input id="wi-rate" className="in sm" inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} aria-invalid={rateErr != null} aria-describedby={rateErr ? 'wi-rate-err' : undefined} />
          <span className="unit">%/năm</span>
        </div>
        {rateErr && (
          <p className="err" id="wi-rate-err">
            {rateErr}
          </p>
        )}
        <span className="lbl" style={{ marginTop: 12 }}>
          Nếu lãi tăng thêm
        </span>
        <div className="seg" role="group" aria-label="Lãi tăng thêm">
          {[0, 1, 2, 4].map((d) => (
            <button key={d} type="button" className={delta === d ? 'on' : ''} aria-pressed={delta === d} onClick={() => setDelta(d)}>
              {d === 0 ? 'Giữ nguyên' : `+${d} điểm`}
            </button>
          ))}
        </div>

        <label className="lbl" htmlFor="wi-m" style={{ marginTop: 14 }}>
          Trả thêm gốc mỗi tháng
        </label>
        <div className="inrow">
          <input id="wi-m" className="in sm" inputMode="decimal" value={monthly} onChange={(e) => setMonthly(e.target.value)} placeholder="ví dụ 3 triệu" />
          <span className="unit">đồng</span>
        </div>
        <label className="lbl" htmlFor="wi-si" style={{ marginTop: 8 }}>
          Bắt đầu từ
        </label>
        <select id="wi-si" className="in sm" value={startIn} onChange={(e) => setStartIn(e.target.value)}>
          {offsets.map((o) => (
            <option key={o} value={o}>
              {o === 0 ? 'Kỳ tới' : `Sau ${o} tháng nữa`} ({fmtVN(addMonths(loan.disbursedOn, due + o + 1))})
            </option>
          ))}
        </select>

        <label className="lbl" htmlFor="wi-o" style={{ marginTop: 14 }}>
          Trả thêm một lần
        </label>
        <div className="inrow">
          <input id="wi-o" className="in sm" inputMode="decimal" value={once} onChange={(e) => setOnce(e.target.value)} placeholder="ví dụ 200 triệu" />
          <span className="unit">đồng</span>
        </div>
        <label className="lbl" htmlFor="wi-oi" style={{ marginTop: 8 }}>
          Vào lúc
        </label>
        <select id="wi-oi" className="in sm" value={onceIn} onChange={(e) => setOnceIn(e.target.value)}>
          {offsets.map((o) => (
            <option key={o} value={o}>
              Sau kỳ {first + o} ({fmtVN(addMonths(loan.disbursedOn, first + o))})
            </option>
          ))}
        </select>

        <span className="lbl" style={{ marginTop: 14 }}>
          Sau khi trả thêm, ngân hàng sẽ
        </span>
        <div className="seg" role="group" aria-label="Cách ngân hàng tính lại">
          <button type="button" className={mode === 'shorter_term' ? 'on' : ''} aria-pressed={mode === 'shorter_term'} onClick={() => setMode('shorter_term')}>
            Rút ngắn thời hạn
            <br />
            <small>tiền mỗi kỳ gần như cũ</small>
          </button>
          <button type="button" className={mode === 'lower_payment' ? 'on' : ''} aria-pressed={mode === 'lower_payment'} onClick={() => setMode('lower_payment')}>
            Giảm tiền mỗi kỳ
            <br />
            <small>giữ thời hạn</small>
          </button>
        </div>
        <p className="hint">Mỗi ngân hàng làm một kiểu, có nơi cho bạn chọn. Bạn hỏi ngân hàng trước khi trả.</p>
      </div>

      {rateErr ? null : !res.ok ? (
        <div className="warn-box" role="alert">
          <b>Chưa tính được</b>
          <p>{res.errors.join(' ')}</p>
        </div>
      ) : (
        <>
          <div className="cmp">
            <h3>Nếu trả thêm như trên</h3>
            <p className="total">{res.interestSaved > 0 ? `Ước tính bớt khoảng ${money(res.interestSaved)} tiền lãi` : 'Chưa bớt được lãi'}</p>
            <dl>
              <dt>Xong nợ</dt>
              <dd>
                {res.plan.lastDate ? fmtVN(res.plan.lastDate) : '—'}
                {res.monthsSaved > 0 ? `, sớm ${res.monthsSaved} tháng` : ''}
              </dd>
              <dt>Tổng tiền trả thêm</dt>
              <dd>{money(res.plan.extra)}</dd>
              <dt>Phí trả trước hạn</dt>
              <dd>{money(res.plan.fees)}</dd>
              <dt>Bớt được sau khi trừ phí</dt>
              <dd>{money(res.interestSaved - res.plan.fees)}</dd>
              <dt>Tổng lãi còn lại</dt>
              <dd>{money(res.plan.interest)}</dd>
            </dl>
          </div>
          {!isConfirmed(loan, 'prepayFees') && (
            <div className="warn-box">
              <b>Chưa cộng phí trả trước hạn</b>
              <p>
                Bạn chưa kiểm phí trả nợ trước hạn, nên Floaty đang tính phí là 0.{' '}
                <a className="link" href={`#/vay/${loan.id}/kiem`}>
                  Xem câu hỏi cho ngân hàng
                </a>
              </p>
            </div>
          )}
          <div className="cmp">
            <h3>Nếu không trả thêm</h3>
            <dl>
              <dt>Xong nợ</dt>
              <dd>{res.base.lastDate ? fmtVN(res.base.lastDate) : '—'}</dd>
              <dt>Tổng lãi còn lại</dt>
              <dd>{money(res.base.interest)}</dd>
            </dl>
          </div>
          <details className="card" style={{ boxShadow: 'none' }}>
            <summary style={{ fontWeight: 900, cursor: 'pointer' }}>Floaty đang giả định những gì</summary>
            <ul className="hint">
              {(() => {
                const u = rateSourceOf(r, fr)
                return u ? floatAssumptions(loan, { ...u, delta }, { usesLog: true }).map((t) => <li key={t}>{t}</li>) : null
              })()}
              <li>Floaty tính từ kỳ {res.from + 1}. {paidAssumption(paidStatus(loan, today))}</li>
              <li>Phí trả trước hạn theo bậc phí bạn đã nhập, tính theo năm vay của kỳ ngay sau lần trả thêm.</li>
              <li>Floaty chưa tính tiền lời bạn có thể có nếu dùng số tiền đó vào việc khác, như gửi tiết kiệm.</li>
            <li>Tiền lãi bớt được là ước tính, không phải con số ngân hàng cam kết.</li>
            </ul>
          </details>
        </>
      )}
      <Estimate />
    </>
  )
}
