import { useState } from 'react'
import { useStore } from '../App'
import { checkRate } from '../domain/calc'
import { canFormula } from '../domain/fields'
import { fmtVN, isISODate } from '../domain/dates'
import { parseRate, pct } from '../domain/format'
import type { Loan } from '../domain/types'
import { Top, useToast } from '../ui/parts'

export function RateScreen({ loan }: { loan: Loan }) {
  const { today, upsert } = useStore()
  const [toast, say] = useToast()
  const [rate, setRate] = useState('')
  const [base, setBase] = useState('')
  const [date, setDate] = useState(today)
  const r = parseRate(rate)
  const b = parseRate(base)
  const valid = r != null && r > 0 && r < 40 && isISODate(date)
  const formula = canFormula(loan)
  const res = valid && formula ? checkRate(loan, r, b ?? undefined) : null

  const save = () => {
    if (!valid) return
    upsert({
      ...loan,
      rateLog: [...loan.rateLog, { effectiveOn: date, rate: r, baseRate: b, recordedAt: today }].sort((x, y) => x.effectiveOn.localeCompare(y.effectiveOn)),
      ...(b != null ? { baseRate: b, baseAsOf: date } : {}),
    })
    setRate('')
    setBase('')
    say('Đã ghi lại')
  }

  return (
    <>
      <Top back={`#/vay/${loan.id}`} where={loan.name} />
      <h1>Ghi lãi mới</h1>
      <p className="lead">Khi ngân hàng báo lãi mới (tin nhắn, thư, ứng dụng), ghi lại ở đây. Floaty so với công thức bạn đã xác nhận.</p>
      <div className="fld">
        <span className="lbl">Lãi ngân hàng báo</span>
        <div className="inrow">
          <input className="in" inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} placeholder="ví dụ 13,2" />
          <span className="unit">%/năm</span>
        </div>
        <span className="lbl" style={{ marginTop: 12 }}>Áp dụng từ ngày</span>
        <input className="in sm" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        <span className="lbl" style={{ marginTop: 12 }}>Lãi cơ sở mới, nếu ngân hàng có báo (không bắt buộc)</span>
        <div className="inrow">
          <input className="in sm" inputMode="decimal" value={base} onChange={(e) => setBase(e.target.value)} placeholder={String(loan.baseRate).replace('.', ',')} />
          <span className="unit">%/năm</span>
        </div>
      </div>

      {res &&
        (res.match ? (
          <div className="ok-box">
            <b>Khớp với công thức bạn đã xác nhận</b>
            <p>
              Lãi cơ sở {pct(b ?? loan.baseRate)} + biên độ {pct(loan.margin)}
              {loan.insurance.viaBank || !loan.insurance.extraMarginIfOutside ? '' : ` + ${pct(loan.insurance.extraMarginIfOutside)}`} ={' '}
              {pct(res.expected)}.
            </p>
          </div>
        ) : (
          <div className="warn-box">
            <b>Không khớp với công thức bạn đã xác nhận</b>
            <p>
              Theo công thức: {pct(res.expected)}. Ngân hàng báo: {pct(r!)}, lệch {res.diff > 0 ? '+' : ''}
              {pct(res.diff)}. Có thể lãi cơ sở đã đổi, hoặc một ô bạn nhập chưa đúng.
            </p>
            <p>
              Bạn có thể hỏi: “Lãi mới của khoản vay tôi được tính từ lãi cơ sở bao nhiêu và biên độ bao nhiêu? Lãi cơ sở này công bố ở
              đâu, áp dụng từ ngày nào?”
            </p>
          </div>
        ))}
      {valid && !formula && (
        <div className="warn-box">
          <b>Chưa so được</b>
          <p>Cần lãi cơ sở, biên độ và lãi sàn (hoặc đánh dấu hợp đồng không ghi) đã xác nhận. Bạn vẫn ghi lại được.</p>
        </div>
      )}
      <button className="btn" disabled={!valid} onClick={save}>
        Ghi lại
      </button>

      {loan.rateLog.length > 0 && (
        <>
          <h2>Lãi bạn đã ghi</h2>
          {[...loan.rateLog].reverse().map((x, i) => (
            <div className="row" key={i}>
              <span style={{ flex: 1 }}>
                <b style={{ fontWeight: 900 }}>{pct(x.rate)}</b>
                <small>
                  Từ {fmtVN(x.effectiveOn)}
                  {x.baseRate != null ? ` · lãi cơ sở ${pct(x.baseRate)}` : ''}
                </small>
              </span>
            </div>
          ))}
        </>
      )}
      {toast}
    </>
  )
}
