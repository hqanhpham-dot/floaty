import { useState } from 'react'
import { useStore } from '../App'
import { fmtVN } from '../domain/dates'
import { periodsDue } from '../domain/calc'
import { bankBalanceCheck, bankBalanceNote, planningFloatRate, loanNow, paidAssumption, paidStatus } from '../domain/forecast'
import { actualVsEstimate, PAY_LABEL, periodPays } from '../domain/payments'
import { canSchedule, isConfirmed, loanState } from '../domain/fields'
import { money, pct } from '../domain/format'
import type { Loan } from '../domain/types'
import { Estimate, Top } from '../ui/parts'
import { ActualVsEstimateCard } from './Payments'

/** Kiểm tra hằng tháng: 3 bước, dùng lại màn Lãi mới và Các lần trả. Không tự ghi gì nếu bạn không bấm. */
export function CheckInScreen({ loan }: { loan: Loan }) {
  const { today, patch } = useStore()
  const base = `#/vay/${loan.id}`
  const [rateOk, setRateOk] = useState(false)
  const s = loanState(loan, today)
  if (!canSchedule(loan) || !isConfirmed(loan, 'disbursedOn') || (s !== 'promo' && s !== 'floating')) {
    return (
      <>
        <Top back={base} where={loan.name} />
        <h1>Kiểm tra tháng này</h1>
        <p className="lead">Mục này dành cho khoản vay đang trả. Bạn cần nhập đủ số tiền vay, kỳ hạn, lãi ưu đãi và ngày giải ngân trước.</p>
        <a className="btn" href={`${base}/nhap/0`}>
          Nhập thông tin khoản vay
        </a>
      </>
    )
  }
  const n = loanNow(loan, today)
  const pays = periodPays(loan, n.rows, n.unknown, today)
  const due = periodsDue(loan, today)
  const last = due > 0 ? pays[due - 1] : null
  const next = pays[due]
  const fr = planningFloatRate(loan, today)
  const nowRate = s === 'promo' ? n.rows[Math.max(0, due - 1)]?.rate : fr?.rate
  const ave = actualVsEstimate(pays, n.rows)
  const lastDone = last && (last.status === 'paid' || last.status === 'recorded')

  return (
    <>
      <Top back={base} where={loan.name} />
      <h1>Kiểm tra tháng này</h1>
      <p className="lead">Ba việc nhỏ, mất vài phút. Bạn mở tin nhắn hoặc ứng dụng ngân hàng bên cạnh để đối chiếu.</p>
      {loan.lastCheckIn && <p className="hint">Lần kiểm tra trước: {fmtVN(loan.lastCheckIn)}.</p>}

      <ol className="checkin">
        <li className={rateOk ? 'done' : ''}>
          <b>Lãi ngân hàng đang tính</b>
          {s === 'promo' ? (
            <p>Bạn đang trong thời gian ưu đãi, lãi {nowRate != null ? pct(nowRate) : 'theo hợp đồng'}. Thường chưa có gì đổi.</p>
          ) : (
            <p>
              Floaty đang dùng {fr ? pct(fr.rate) : 'chưa có mức lãi'}
              {fr?.source === 'log' ? (fr.fromOffer ? ', là mức ngân hàng chào khi bạn chọn gói vay.' : `, mức bạn ghi từ ${fmtVN(fr.effectiveOn!)}.`) : fr ? ', tính theo công thức trong hợp đồng.' : '.'} Ngân hàng có báo
              lãi mới không?
            </p>
          )}
          <div className="acts">
            <a className="chip" href={`${base}/lai-moi`}>
              Có, ghi lãi mới
            </a>
            <button className={`chip ${rateOk ? 'on' : ''}`} aria-pressed={rateOk} onClick={() => setRateOk(true)}>
              {s === 'promo' ? 'Đã xem, không đổi' : 'Không đổi'}
            </button>
          </div>
        </li>

        <li className={lastDone ? 'done' : ''}>
          <b>Lần trả gần nhất</b>
          {last ? (
            <p>
              Kỳ {last.k}, đến hạn {fmtVN(last.date)}: {PAY_LABEL[last.status].toLowerCase()}
              {last.expected != null ? `. Floaty ước tính ${money(last.expected)}` : ''}
              {last.paid > 0 ? `, bạn đã ghi ${money(last.paid)}` : ''}.
            </p>
          ) : (
            <p>Chưa tới kỳ trả đầu tiên.</p>
          )}
          {last && !lastDone && (
            <a className="chip" href={`${base}/da-tra`}>
              Ghi lần trả
            </a>
          )}
        </li>

        <li>
          <b>Tình hình khoản vay</b>
          <p>
            Dư nợ theo lịch khoảng <b>{money(n.balance)}</b>. {paidAssumption(paidStatus(loan, today))}{' '}
            {(() => {
              const bb = bankBalanceCheck(loan, today)
              return bb ? bankBalanceNote(bb) : 'Số dư thật xem trong ứng dụng ngân hàng, rồi ghi ở “Các lần trả” để Floaty so với lịch.'
            })()}
            {next && (next.expected != null ? ` Kỳ tới ${fmtVN(next.date)}: khoảng ${money(next.expected)}.` : ` Kỳ tới ${fmtVN(next.date)}: chưa biết số tiền vì chưa có lãi.`)}
          </p>
          <a className="chip" href={`${base}/bao-cao`}>
            Xem tóm tắt khoản vay
          </a>
        </li>
      </ol>

      {ave.periods > 0 && <ActualVsEstimateCard ave={ave} />}

      <button
        className="btn"
        onClick={() => {
          patch(loan.id, (l) => ({ ...l, lastCheckIn: today }))
          window.location.hash = base
        }}
      >
        Xong tháng này
      </button>
      <p className="hint">Floaty chỉ lưu ngày bạn kiểm tra. Floaty không gửi thông báo, nên tháng sau bạn mở app để kiểm tra tiếp.</p>
      <Estimate />
    </>
  )
}
