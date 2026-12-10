import { useState } from 'react'
import { useStore } from '../App'
import { periodsDue, schedule } from '../domain/calc'
import { canSchedule } from '../domain/fields'
import { fmtVN } from '../domain/dates'
import { dong, money, pct } from '../domain/format'
import type { Loan } from '../domain/types'
import { Estimate, Top } from '../ui/parts'
import { currentFloatRate } from '../domain/forecast'

export function ScheduleScreen({ loan }: { loan: Loan }) {
  const { today } = useStore()
  const [all, setAll] = useState(false)
  const fr = currentFloatRate(loan)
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
  const rate = fr?.rate ?? loan.promo.at(-1)?.rate ?? 0
  const rows = schedule(loan, { floatRate: rate })
  const due = periodsDue(loan, today)
  const start = Math.max(0, due - 1)
  const shown = all ? rows : rows.slice(start, start + 24)
  return (
    <>
      <Top back={`#/vay/${loan.id}`} where={loan.name} />
      <h1>Lịch trả nợ</h1>
      <p className="lead">
        Sau ưu đãi tính với lãi {pct(rate)}
        {fr ? (fr.source === 'log' ? ' (mức bạn ghi gần nhất)' : ' (theo công thức)') : ' (chưa có công thức, tạm giữ lãi ưu đãi)'}. Tổng lãi cả kỳ:{' '}
        {money(rows.reduce((s, r) => s + r.interest, 0))}.
      </p>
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
                <td>{pct(r.rate)}</td>
                <td title={dong(r.payment)}>{(r.payment / 1e6).toLocaleString('vi-VN', { maximumFractionDigits: 2 })}tr</td>
                <td>{money(r.closing)}</td>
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
      <p className="note">Dòng tô hồng là kỳ đã hết ưu đãi. Dòng in đậm là kỳ tới. Lãi tính theo số ngày thực tế của từng kỳ, năm 365 ngày.</p>
      <Estimate />
    </>
  )
}
