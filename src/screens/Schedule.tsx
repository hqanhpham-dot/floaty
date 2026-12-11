import { useState } from 'react'
import { useStore } from '../App'
import { periodsDue, schedule } from '../domain/calc'
import { canSchedule } from '../domain/fields'
import { fmtVN } from '../domain/dates'
import { dong, money, parseRate, pct } from '../domain/format'
import type { Loan } from '../domain/types'
import { Estimate, Top } from '../ui/parts'
import { currentFloatRate, loanNow, upcomingRate } from '../domain/forecast'

export function ScheduleScreen({ loan }: { loan: Loan }) {
  const { today } = useStore()
  const [all, setAll] = useState(false)
  const fr = currentFloatRate(loan, today)
  const [tryText, setTryText] = useState('')
  if (!canSchedule(loan))
    return (
      <>
        <Top back={`#/vay/${loan.id}`} where={loan.name} />
        <h1>Lịch trả nợ</h1>
        <p className="lead">Cần số tiền vay, kỳ hạn, cách trả và lãi ưu đãi đã xác nhận.</p>
        <a className="btn" href={`#/vay/${loan.id}/nhap/0`}>
          Nhập tiếp
        </a>
      </>
    )
  const tryRate = parseRate(tryText)
  const tryOk = tryRate != null && tryRate >= 0 && tryRate <= 40
  const n = loanNow(loan, today)
  // Chưa biết lãi sau ưu đãi: chỉ khi người dùng tự nhập mức thử thì mới tính các kỳ đó, và ghi rõ là mức thử.
  const trying = n.floatUnknown && tryOk
  const rows = trying ? schedule(loan, { floatRate: tryRate, rateLog: loan.rateLog }) : n.rows
  const unknown = trying ? new Set<number>() : n.unknown
  const due = periodsDue(loan, today)
  const start = Math.max(0, due - 1)
  const shown = all ? rows : rows.slice(start, start + 24)
  const up = upcomingRate(loan, today)
  return (
    <>
      <Top back={`#/vay/${loan.id}`} where={loan.name} />
      <h1>Lịch trả nợ</h1>
      <p className="lead">
        {n.floatUnknown && !trying
          ? 'Chưa biết lãi sau ưu đãi, nên Floaty chỉ tính các kỳ còn ưu đãi. Các kỳ sau ghi là "chưa biết".'
          : trying
            ? `Các kỳ sau ưu đãi đang tính thử với lãi ${pct(tryRate)} bạn vừa nhập. Đây không phải mức ngân hàng báo.`
            : fr?.source === 'log'
              ? `Sau ưu đãi: mỗi kỳ dùng mức lãi bạn đã ghi có hiệu lực lúc kỳ đó bắt đầu; các kỳ sau mức ghi cuối giữ ${pct(fr.rate)}.`
              : `Sau ưu đãi tính với lãi ${pct(fr?.rate ?? 0)} theo công thức trong hợp đồng, giữ cố định tới hết hạn.`}
        {!n.floatUnknown || trying ? ` Tổng lãi cả kỳ ước tính: ${money(rows.reduce((t, r) => t + r.interest, 0))}.` : ''}
      </p>
      {up && (
        <p className="hint">
          Bạn đã ghi lãi {pct(up.rate)} áp dụng từ {fmtVN(up.effectiveOn)}. Các kỳ từ đó được tính theo mức này.
        </p>
      )}
      {n.floatUnknown && (
        <div className="fld">
          <label htmlFor="try-rate" className="lbl">
            Thử với một mức lãi sau ưu đãi (không bắt buộc)
          </label>
          <div className="inrow">
            <input
              id="try-rate"
              className="in sm"
              inputMode="decimal"
              value={tryText}
              onChange={(e) => setTryText(e.target.value)}
              placeholder="ví dụ 12"
              aria-invalid={tryText.trim() !== '' && !tryOk}
              aria-describedby={tryText.trim() !== '' && !tryOk ? 'try-rate-err' : undefined}
            />
            <span className="unit">%/năm</span>
          </div>
          {tryText.trim() !== '' && !tryOk && (
            <p className="err" id="try-rate-err">
              Nhập một mức từ 0 tới 40%/năm.
            </p>
          )}
        </div>
      )}
      <div style={{ overflowX: 'auto' }}>
        <table className="sch">
          <thead>
            <tr>
              <th>Kỳ</th>
              <th>Ngày</th>
              <th>Lãi</th>
              <th>Tiền trả</th>
              <th>Còn nợ</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.k} className={r.phase === 'float' ? 'fl' : ''} style={r.k === due + 1 ? { fontWeight: 900 } : undefined}>
                <td>{r.k}</td>
                <td>{fmtVN(r.date).slice(0, 5) + '/' + r.date.slice(2, 4)}</td>
                {unknown.has(r.k) ? (
                  <td colSpan={3}>Chưa biết lãi</td>
                ) : (
                  <>
                    <td>{r.src === 'log' ? pct(r.rate) : r.phase === 'float' ? <em>{pct(r.rate)}*</em> : pct(r.rate)}</td>
                    <td title={dong(r.payment)}>{(r.payment / 1e6).toLocaleString('vi-VN', { maximumFractionDigits: 2 })}tr</td>
                    <td>{money(r.closing)}</td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!all && rows.length > shown.length && (
        <button className="btn sec" onClick={() => setAll(true)}>
          Xem cả {rows.length} kỳ
        </button>
      )}
      <p className="note">
        Dòng tô hồng là kỳ đã hết ưu đãi. Dòng in đậm là kỳ tới. Lãi có dấu * là mức Floaty tạm dùng (theo công thức, mức ghi gần nhất
        hoặc mức bạn nhập để thử), chưa phải mức ngân hàng báo cho kỳ đó. Lãi tính theo số ngày thực tế của từng kỳ, năm 365 ngày.
      </p>
      <p className="note">
        Cột "Còn nợ" là dư nợ ước tính, giả định mọi kỳ trước đã trả đủ và đúng hạn. Trả trễ, trả thiếu hay đã trả bớt gốc thì số ngân hàng
        báo sẽ khác.
      </p>
      <Estimate />
    </>
  )
}
