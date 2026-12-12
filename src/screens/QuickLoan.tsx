import { useState } from 'react'
import { clearDrafts, useDraft } from '../ui/draft'
import { useStore } from '../App'
import { isISODate } from '../domain/dates'
import { dong, parseAmount, parseRate } from '../domain/format'
import { blankLoan } from '../domain/store'
import type { LoanKind, Method } from '../domain/types'
import { Term, Top } from '../ui/parts'

/** Tạo nhanh khoản vay bằng 6 con số chính. Các ô khác bổ sung sau. */
export function QuickLoan({ kind }: { kind: LoanKind }) {
  const { today, upsert } = useStore()
  const years = kind === 'home' ? [10, 15, 20, 25] : [3, 5, 7, 8]
  const [amount, setAmount] = useDraft(`quick-${kind}-amount`, '')
  const [term, setTerm] = useDraft<number | null>(`quick-${kind}-term`, null)
  const [rate, setRate] = useDraft(`quick-${kind}-rate`, '')
  const [months, setMonths] = useDraft(`quick-${kind}-months`, '12')
  const [date, setDate] = useDraft(`quick-${kind}-date`, today)
  const [notYet, setNotYet] = useDraft(`quick-${kind}-notYet`, false)
  const [method, setMethod] = useDraft<Method | null>(`quick-${kind}-method`, null)
  const [tried, setTried] = useState(false)

  const p = parseAmount(amount)
  const r = parseRate(rate)
  const m = Number(months)
  const errs = {
    amount: p == null || p < 1_000_000 ? 'Nhập số tiền vay, ví dụ 1,5 tỷ hoặc 700 triệu.' : null,
    term: term == null ? 'Chọn thời hạn vay.' : null,
    rate: r == null || r <= 0 || r > 30 ? 'Nhập lãi ưu đãi, ví dụ 8,5.' : null,
    months: !Number.isInteger(m) || m < 0 || (term != null && m > term * 12) ? 'Số tháng ưu đãi phải là số nguyên và không dài hơn thời hạn vay.' : null,
    date: !notYet && !isISODate(date) ? 'Chọn ngày giải ngân.' : null,
    method: method == null ? 'Chọn cách trả nợ. Nếu chưa rõ, bạn xem lịch trả nợ ngân hàng gửi hoặc hỏi ngân hàng.' : null,
  }
  const ok = Object.values(errs).every((e) => e == null)

  const create = () => {
    setTried(true)
    if (!ok) return
    const l = blankLoan(kind, today)
    const promo = m > 0 ? [{ months: m, rate: r! }] : [{ months: 0, rate: r! }]
    const fields = { ...l.fields, principal: 'confirmed', termMonths: 'confirmed', promo: 'confirmed', method: 'confirmed' } as typeof l.fields
    if (!notYet) fields.disbursedOn = 'confirmed'
    upsert({
      ...l,
      principal: p!,
      termMonths: term! * 12,
      promo,
      method: method!,
      disbursedOn: notYet ? today : date,
      fields,
      sources: { principal: 'self', termMonths: 'self', promo: 'self', method: 'self', ...(notYet ? {} : { disbursedOn: 'self' as const }) },
    })
    clearDrafts(`quick-${kind}-`)
    window.location.hash = `#/vay/${l.id}`
  }
  const e = (k: keyof typeof errs) =>
    tried && errs[k] ? (
      <p className="err" id={`q-err-${k}`}>
        {errs[k]}
      </p>
    ) : null
  const desc = (...ks: (keyof typeof errs)[]) => {
    const ids = ks.filter((k) => tried && errs[k]).map((k) => `q-err-${k}`)
    return ids.length ? { 'aria-describedby': ids.join(' '), 'aria-invalid': true as const } : {}
  }

  return (
    <>
      <Top back="#/them" where={kind === 'car' ? 'Vay mua xe · nhập nhanh' : 'Vay mua nhà · nhập nhanh'} />
      <h1>6 con số chính</h1>
      <p className="lead">Đủ để thấy tiền trả trong thời gian ưu đãi. Biên độ, phí và bảo hiểm bạn bổ sung sau, kể cả khi chưa có hợp đồng.</p>

      <div className="card">
        <label className="lbl" htmlFor="q-amt">Số tiền vay</label>
        <div className="inrow">
          <input id="q-amt" className="in" inputMode="decimal" placeholder={kind === 'home' ? '1,5 tỷ' : '700 triệu'} value={amount} onChange={(e) => setAmount(e.target.value)} {...desc('amount')} />
        </div>
        {p != null && p >= 1_000_000 && <p className="hint">= {dong(p)}</p>}
        {e('amount')}
      </div>

      <div className="card">
        <span className="lbl">Thời hạn vay</span>
        <div className="acts" role="group" aria-label="Thời hạn vay" {...desc('term')}>
          {years.map((y) => (
            <button key={y} type="button" className={`chip ${term === y ? 'on' : ''}`} onClick={() => setTerm(y)} aria-pressed={term === y}>
              {y} năm
            </button>
          ))}
        </div>
        {e('term')}
      </div>

      <div className="card">
        <span className="lbl">
          <Term k="lai-uu-dai">Lãi ưu đãi</Term>
        </span>
        <div className="inrow">
          <input className="in" inputMode="decimal" placeholder="8,5" value={rate} onChange={(e) => setRate(e.target.value)} aria-label="Lãi ưu đãi, % mỗi năm" {...desc('rate')} />
          <span className="unit">%/năm, trong</span>
          <input className="in" inputMode="numeric" style={{ maxWidth: 90 }} value={months} onChange={(e) => setMonths(e.target.value.replace(/\D/g, ''))} aria-label="Số tháng ưu đãi" {...desc('months')} />
          <span className="unit">tháng</span>
        </div>
        {e('rate')}
        {e('months')}
      </div>

      <div className="card">
        <label className="lbl" htmlFor="q-date">Ngày giải ngân</label>
        <input id="q-date" className="in sm" type="date" value={date} disabled={notYet} onChange={(e) => setDate(e.target.value)} {...desc('date')} />
        <label className="hint" style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 10 }}>
          <input type="checkbox" checked={notYet} onChange={(e) => setNotYet(e.target.checked)} />
          Chưa nhận tiền vay (đang cân nhắc hoặc chưa ký)
        </label>
        {e('date')}
      </div>

      <div className="card">
        <span className="lbl">Cách trả nợ</span>
        <div className="seg" role="group" aria-label="Cách trả nợ" {...desc('method')}>
          <button type="button" className={method === 'equal_principal' ? 'on' : ''} onClick={() => setMethod('equal_principal')} aria-pressed={method === 'equal_principal'}>
            Gốc đều
            <br />
            <small>tháng đầu trả nhiều nhất</small>
          </button>
          <button type="button" className={method === 'annuity' ? 'on' : ''} onClick={() => setMethod('annuity')} aria-pressed={method === 'annuity'}>
            Trả đều
            <br />
            <small>mỗi tháng gần như bằng nhau</small>
          </button>
        </div>
        <p className="hint">
          <Term k="goc-deu">Gốc đều là gì?</Term> · <Term k="tra-deu">Trả đều là gì?</Term>
        </p>
        {e('method')}
      </div>

      <button className="btn" onClick={create}>
        Tạo khoản vay
      </button>
      {tried && !ok && <p className="err" role="alert">Còn {Object.values(errs).filter(Boolean).length} ô cần sửa ở trên.</p>}
      <p className="note">Các số này được ghi là “Bạn tự nhập”. Khi có hợp đồng, bạn đối chiếu lại ở mục Kiểm hợp đồng.</p>
    </>
  )
}
