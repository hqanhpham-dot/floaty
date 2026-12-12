import { useState } from 'react'
import { useStore } from '../App'
import { checkRate } from '../domain/calc'
import { canFormula } from '../domain/fields'
import { fmtVN, isISODate } from '../domain/dates'
import { money, parseAmount, parseRate, pct } from '../domain/format'
import type { Loan } from '../domain/types'
import { Term, Top, useToast } from '../ui/parts'

export function RateScreen({ loan }: { loan: Loan }) {
  const { today, patch, track, withUndo } = useStore()
  const [toast, say] = useToast()
  const [rate, setRate] = useState('')
  const [base, setBase] = useState('')
  const [date, setDate] = useState(today)
  const [pay, setPay] = useState('')
  const p = pay.trim() ? parseAmount(pay) : null
  const r = parseRate(rate)
  const b = parseRate(base)
  const valid = r != null && r > 0 && r < 40 && isISODate(date)
  const formula = canFormula(loan)
  const res = valid && formula ? checkRate(loan, r, b ?? undefined) : null

  const save = () => {
    if (!valid) return
    patch(loan.id, (l) => ({
      ...l,
      rateLog: [...l.rateLog, { effectiveOn: date, rate: r, baseRate: b, recordedAt: today, payment: p }].sort((x, y) => x.effectiveOn.localeCompare(y.effectiveOn)),
      ...(b != null ? { baseRate: b, baseAsOf: date } : {}),
    }))
    track('rate_recorded', { loanId: loan.id })
    setRate('')
    setBase('')
    setPay('')
    say('Đã ghi lại')
  }

  return (
    <>
      <Top back={`#/vay/${loan.id}`} where={loan.name} />
      <h1>Ghi lãi mới</h1>
      <p className="lead">Khi ngân hàng báo lãi mới qua tin nhắn, thư hoặc ứng dụng, bạn ghi lại ở đây. Floaty dùng mức này để tính tiếp và so với công thức trong hợp đồng.</p>
      <div className="fld">
        <span className="lbl">Lãi ngân hàng báo</span>
        <div className="inrow">
          <input className="in" inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} placeholder="ví dụ 13,2" />
          <span className="unit">%/năm</span>
        </div>
        <span className="lbl" style={{ marginTop: 12 }}>Áp dụng từ ngày</span>
        <input className="in sm" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        <span className="lbl" style={{ marginTop: 12 }}>Tiền trả mỗi kỳ ngân hàng báo (không bắt buộc)</span>
        <div className="inrow">
          <input className="in sm" inputMode="decimal" value={pay} onChange={(e) => setPay(e.target.value)} placeholder="ví dụ 18,7 triệu" aria-invalid={pay.trim() !== '' && p == null} />
        </div>
        {pay.trim() !== '' && p == null && <p className="err">Floaty chưa hiểu số tiền này. Bạn viết lại, ví dụ 18,7 triệu.</p>}
        <span className="lbl" style={{ marginTop: 12 }}>
          <Term k="lai-co-so">Lãi cơ sở</Term> mới, nếu ngân hàng có báo (không bắt buộc)
        </span>
        <div className="inrow">
          <input className="in sm" inputMode="decimal" value={base} onChange={(e) => setBase(e.target.value)} placeholder={String(loan.baseRate).replace('.', ',')} />
          <span className="unit">%/năm</span>
        </div>
      </div>

      {res &&
        (res.match ? (
          <div className="ok-box">
            <b>Khớp với công thức trong hợp đồng</b>
            <p>
              Lãi cơ sở {pct(b ?? loan.baseRate)} + biên độ {pct(loan.margin)}
              {loan.insurance.viaBank || !loan.insurance.extraMarginIfOutside ? '' : ` + ${pct(loan.insurance.extraMarginIfOutside)}`} ={' '}
              {pct(res.expected)}.
            </p>
          </div>
        ) : (
          <div className="warn-box">
            <b>Chưa khớp với công thức trong hợp đồng</b>
            <p>
              Theo công thức: {pct(res.expected)}. Ngân hàng báo: {pct(r!)}, lệch {res.diff > 0 ? '+' : ''}
              {pct(res.diff)}. Lệch chưa chắc là có sai sót, vì Floaty chỉ biết những số bạn đã nhập.
            </p>
            <p style={{ fontWeight: 800, marginTop: 8 }}>Có thể vì:</p>
            <ul className="tips">
              <li>Lãi cơ sở đã đổi nhưng bạn chưa nhập mức mới (ô lãi cơ sở ở trên).</li>
              <li>Có khoản cộng thêm, ví dụ biên độ tăng khi không mua bảo hiểm qua ngân hàng.</li>
              <li>Lãi sàn đang được áp dụng.</li>
              <li>Ngày áp dụng khác ngày bạn nghĩ, hoặc một ô trong hợp đồng nhập chưa đúng.</li>
            </ul>
            <p>
              Bạn có thể hỏi ngân hàng: “Lãi mới của khoản vay tôi được tính từ lãi cơ sở bao nhiêu và biên độ bao nhiêu? Lãi cơ sở này công bố ở
              đâu, áp dụng từ ngày nào? Có khoản cộng thêm nào không?”
            </p>
          </div>
        ))}
      {valid && !formula && (
        <div className="warn-box">
          <b>Chưa so được</b>
          <p>Để so, Floaty cần lãi cơ sở, biên độ và lãi sàn (hoặc bạn đánh dấu hợp đồng không ghi lãi sàn). Bạn vẫn ghi lại lãi mới được.</p>
        </div>
      )}
      <button className="btn" disabled={!valid} onClick={save}>
        Ghi lại
      </button>

      <RateHistory loan={loan} onDelete={(i) => withUndo('Đã xoá một lần ghi lãi', (d) => ({ ...d, loans: d.loans.map((l) => (l.id === loan.id ? { ...l, rateLog: l.rateLog.filter((_, j) => j !== i) } : l)) }))} />
      {toast}
    </>
  )
}

function RateHistory({ loan, onDelete }: { loan: Loan; onDelete: (i: number) => void }) {
  const formula = canFormula(loan)
  if (loan.rateLog.length === 0)
    return (
      <section className="sec">
        <h2>Lịch sử lãi</h2>
        <div className="list">
          <div className="li">
            <span>
              <b>Chưa ghi lần nào</b>
              <p>Mỗi lần ngân hàng đổi lãi, bạn ghi lại để thấy lãi đang lên hay xuống và so với công thức trong hợp đồng.</p>
            </span>
          </div>
        </div>
      </section>
    )
  const promo = loan.promo.map((t) => ({ label: 'Ưu đãi', rate: t.rate, kind: 'promo' as const }))
  const points = [...promo, ...loan.rateLog.map((x) => ({ label: fmtVN(x.effectiveOn).slice(0, 5), rate: x.rate, kind: 'log' as const }))].slice(-8)
  const max = Math.max(...points.map((x) => x.rate), 1)
  const min = Math.max(0, Math.min(...points.map((x) => x.rate)) - 2)
  return (
    <section className="sec">
      <h2>Lịch sử lãi</h2>
      <div className="fc">
        <div className="chart-bars" role="img" aria-label={`Lãi qua các lần: ${points.map((x) => `${x.label} ${pct(x.rate)}`).join(', ')}`}>
          {points.map((x, i) => (
            <div key={i}>
              <span>{pct(x.rate)}</span>
              <i style={{ height: `${((x.rate - min) / (max - min || 1)) * 80 + 12}%`, background: x.kind === 'promo' ? 'var(--sky)' : 'var(--lilac)' }} />
              <span style={{ color: 'var(--mute)' }}>{x.label}</span>
            </div>
          ))}
        </div>
        <div className="legend">
          <span><i style={{ background: 'var(--sky)' }} />Lãi ưu đãi trong hợp đồng</span>
          <span><i style={{ background: 'var(--lilac)' }} />Lãi bạn ghi (ngày áp dụng)</span>
        </div>
        <p className="hint">Cột thấp nhất bắt đầu từ {pct(min)}, không phải từ 0, để thấy rõ chênh lệch.</p>
      </div>
      <div className="list" style={{ marginTop: 12 }}>
        {loan.rateLog
          .map((x, i) => ({ x, i }))
          .reverse()
          .map(({ x, i }) => {
            const chk = formula ? checkRate(loan, x.rate, x.baseRate ?? undefined) : null
            return (
              <div className="li" key={i}>
                <span style={{ flex: 1 }}>
                  <b>
                    {pct(x.rate)} từ {fmtVN(x.effectiveOn)}
                  </b>
                  <p>
                    {x.origin === 'offer' ? 'Con số ngân hàng chào khi bạn so gói vay, chưa phải thông báo lãi thật. Khi nhận thông báo, bạn ghi lại mức mới. ' : ''}
                    {x.payment ? `Ngân hàng báo trả ${money(x.payment)}/kỳ. ` : ''}
                    {x.baseRate != null ? `Lãi cơ sở ${pct(x.baseRate)}. ` : ''}
                    {chk ? (chk.match ? 'Khớp với công thức.' : `Công thức cho ${pct(chk.expected)}, lệch ${chk.diff > 0 ? '+' : ''}${pct(chk.diff)}.`) : 'Chưa đủ số để so với công thức.'}
                  </p>
                </span>
                <button className="link" style={{ color: 'var(--mute)' }} onClick={() => onDelete(i)} aria-label={`Xoá lần ghi ${pct(x.rate)} ngày ${fmtVN(x.effectiveOn)}`}>
                  Xoá
                </button>
              </div>
            )
          })}
      </div>
      <p className="note">Khi so với công thức, Floaty dùng lãi cơ sở bạn ghi kèm lần đó. Nếu lần đó không ghi, Floaty dùng lãi cơ sở đang lưu trong khoản vay.</p>
    </section>
  )
}
