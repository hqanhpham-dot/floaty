import { fmtVN } from '../domain/dates'
import type { Loan } from '../domain/types'
import { Top } from '../ui/parts'

const time = (iso: string) => {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : `${fmtVN(iso.slice(0, 10))} ${d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}`
}

export function HistoryScreen({ loan }: { loan: Loan }) {
  const items = [...loan.history].reverse()
  return (
    <>
      <Top back={`#/vay/${loan.id}`} where={loan.name} />
      <h1>Lịch sử sửa</h1>
      <p className="lead">Mỗi dòng là một lần bạn đổi số hoặc kiểm một ô. Các lần sửa liên tiếp trong 2 phút được gộp thành một dòng.</p>
      {items.length === 0 ? (
        <div className="list">
          <div className="li">
            <span>
              <b>Chưa có thay đổi nào</b>
              <p>Mỗi khi bạn sửa hoặc kiểm một ô, Floaty ghi lại ở đây.</p>
            </span>
          </div>
        </div>
      ) : (
        <div className="list">
          {items.map((h, i) => (
            <div key={i} className="li">
              <span style={{ flex: 1 }}>
                <b>{h.label}</b>
                <p>
                  {h.from || 'trống'} → {h.to || 'trống'}
                </p>
                <p className="hint" style={{ margin: '2px 0 0' }}>
                  {time(h.at)}
                </p>
              </span>
            </div>
          ))}
        </div>
      )}
      <p className="note">Lịch sử lưu cùng khoản vay trên máy này, tối đa 120 dòng gần nhất, và đi kèm khi bạn xuất file sao lưu.</p>
    </>
  )
}
