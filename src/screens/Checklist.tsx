import { checklistItems, STATUS_LABEL } from '../domain/fields'
import type { Loan } from '../domain/types'
import { Top, useToast } from '../ui/parts'

const DOT: Record<string, { bg: string; ch: string }> = {
  confirmed: { bg: 'var(--sage)', ch: '✓' },
  ai: { bg: 'var(--butter)', ch: '?' },
  not_in_contract: { bg: 'var(--lilac)', ch: '!' },
  empty: { bg: 'var(--line)', ch: '' },
}

const STEP_OF: Record<string, number> = {
  method: 0,
  promo: 1,
  baseRate: 2,
  margin: 2,
  resetEveryMonths: 2,
  floorRate: 2,
  prepayFees: 3,
  otherCloseFees: 3,
  insurance: 4,
}

export function Checklist({ loan }: { loan: Loan }) {
  const [toast, say] = useToast()
  const items = checklistItems(loan)
  const ask = items.filter((f) => loan.fields[f.key] !== 'confirmed')
  const copy = async () => {
    const text = `Câu hỏi về khoản vay của tôi:\n${ask.map((f, i) => `${i + 1}. ${f.question}`).join('\n')}`
    try {
      await navigator.clipboard.writeText(text)
      say('Đã chép câu hỏi')
    } catch {
      say('Không chép được, bạn bôi đen để chép nhé')
    }
  }
  return (
    <>
      <Top back={`#/vay/${loan.id}`} where={loan.name} />
      <h1>Danh sách kiểm hợp đồng</h1>
      <p className="lead">
        {items.length - ask.length}/{items.length} ô đã rõ ràng.{' '}
        {ask.length ? 'Những ô còn lại nên hỏi ngân hàng trước khi ký, hoặc trước ngày hết ưu đãi.' : 'Bạn đã có đủ các con số quan trọng.'}
      </p>
      {items.map((f) => {
        const s = loan.fields[f.key]
        const d = DOT[s]
        return (
          <a key={f.key} className="row" href={`#/vay/${loan.id}/nhap/${STEP_OF[f.key] ?? 0}`} style={{ textDecoration: 'none' }}>
            <span className="dot" style={{ background: d.bg }}>
              {d.ch}
            </span>
            <span style={{ flex: 1 }}>
              <b style={{ fontWeight: 900 }}>{f.label}</b>
              <small>{STATUS_LABEL[s]}</small>
              {s !== 'confirmed' && <span className="q" style={{ display: 'block' }}>“{f.question}”</span>}
            </span>
          </a>
        )
      })}
      {ask.length > 0 && (
        <button className="btn" onClick={copy}>
          Chép {ask.length} câu hỏi để gửi ngân hàng
        </button>
      )}
      <p className="note">
        Thông tư 39/2016/TT-NHNN yêu cầu hợp đồng ghi nguyên tắc, các yếu tố xác định lãi và thời điểm điều chỉnh, các loại phí và mức
        phí. Nếu hợp đồng không ghi rõ, bạn có quyền hỏi lại trước khi ký.
      </p>
      {toast}
    </>
  )
}
