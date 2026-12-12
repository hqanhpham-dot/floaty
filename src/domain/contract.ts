/**
 * Đọc hiểu điều khoản: chia các ô của hợp đồng thành 4 nhóm, mỗi ô có giải thích bằng lời thường,
 * ảnh hưởng tính bằng số đã xác nhận, và câu hỏi gợi ý. Không kết luận điều khoản nào trái luật.
 */
import { floatingRate, schedule } from './calc'
import { checklistItems, FIELD_BY_KEY, FIELDS, isConfirmed, canFormula } from './fields'
import { money, pct } from './format'
import { valueText } from './history'
import type { FieldKey, Loan, Source } from './types'

export type ClauseGroup = 'key' | 'watch' | 'unclear' | 'missing'

export const GROUP_LABEL: Record<ClauseGroup, { title: string; sub: string }> = {
  key: { title: 'Thông tin quan trọng', sub: 'Mấy con số này quyết định mỗi tháng bạn trả bao nhiêu.' },
  watch: { title: 'Điều khoản cần lưu ý', sub: 'Những chỗ có thể làm bạn tốn thêm: lúc đổi lãi, lúc trả sớm, lúc đổi bảo hiểm.' },
  unclear: { title: 'Điều khoản chưa rõ', sub: 'AI đã đọc nhưng bạn chưa kiểm lại, hoặc hợp đồng ghi chưa đủ để biết bạn phải trả gì.' },
  missing: { title: 'Chưa có số', sub: 'Bạn chưa nhập con số nào cho mấy điều này.' },
}

const KEY_FIELDS: FieldKey[] = ['principal', 'disbursedOn', 'termMonths', 'method', 'promo', 'baseRate', 'margin']

const EXPLAIN: Record<FieldKey, string> = {
  principal: 'Số tiền ngân hàng cho vay. Lãi mỗi kỳ tính trên phần còn nợ của số này.',
  disbursedOn: 'Ngày tiền được giải ngân. Thời gian ưu đãi và các kỳ điều chỉnh thường tính từ ngày này.',
  termMonths: 'Tổng thời gian vay. Vay càng dài, tiền trả mỗi tháng càng thấp nhưng tổng lãi càng cao.',
  method: 'Gốc đều: trả gốc bằng nhau, tháng đầu trả nhiều nhất rồi giảm dần. Trả đều: mỗi kỳ gần như bằng nhau.',
  promo: 'Mức lãi thấp ở giai đoạn đầu. Hết giai đoạn này, lãi chuyển sang thả nổi.',
  baseRate: 'Mức lãi ngân hàng tự công bố, làm gốc để tính lãi thả nổi. Nó có thể tăng hoặc giảm theo thời gian.',
  margin: 'Số điểm % cộng thêm vào lãi cơ sở sau ưu đãi. Thường cố định suốt hợp đồng.',
  resetEveryMonths: 'Bao lâu lãi được xem lại một lần. Chu kỳ ngắn thì tiền trả đổi thường xuyên hơn.',
  floorRate: 'Mức lãi thấp nhất. Nếu có, lãi cơ sở giảm thì lãi của bạn cũng không xuống dưới mức này.',
  prepayFees: 'Phí khi bạn trả bớt hoặc tất toán sớm, thường giảm dần theo năm.',
  otherCloseFees: 'Các khoản khác khi tất toán sớm, ví dụ giải chấp, xoá đăng ký thế chấp.',
  insurance: 'Điều kiện mua bảo hiểm. Một số hợp đồng cộng thêm biên độ nếu bạn tự mua bảo hiểm ở nơi khác.',
  monthlyIncome: '',
}

export interface Clause {
  key: FieldKey
  label: string
  group: ClauseGroup
  value: string | null
  source: Source | null
  /** Đoạn chữ gốc AI đọc trên ảnh, nếu có. */
  quote: string | null
  explain: string
  impact: string | null
  question: string
}

function impactOf(loan: Loan, k: FieldKey): string | null {
  if (!isConfirmed(loan, k)) return null
  const ok = isConfirmed(loan, 'principal') && isConfirmed(loan, 'termMonths') && isConfirmed(loan, 'promo') && isConfirmed(loan, 'method')
  switch (k) {
    case 'promo': {
      if (!ok) return null
      const first = schedule(loan, { floatRate: loan.promo.at(-1)?.rate ?? 0 })[0]
      return first ? `Kỳ đầu trả khoảng ${money(first.payment)}.` : null
    }
    case 'margin':
    case 'baseRate': {
      if (!canFormula(loan)) return null
      const fr = floatingRate(loan)
      if (!ok) return `Lãi sau ưu đãi theo công thức: ${pct(fr)}.`
      const rows = schedule(loan, { floatRate: fr })
      const f = rows.find((r) => r.phase === 'float')
      return `Lãi sau ưu đãi theo công thức: ${pct(fr)}${f ? `, kỳ đầu sau ưu đãi khoảng ${money(f.payment)}` : ''}.${k === 'margin' ? ` Mỗi 1 điểm biên độ thêm khoảng ${money((loan.principal * 0.01) / 12)} tiền lãi mỗi tháng khi dư nợ là ${money(loan.principal)}.` : ''}`
    }
    case 'resetEveryMonths':
      return loan.resetEveryMonths > 0 ? `Sau ưu đãi, tiền trả có thể đổi khoảng ${Math.floor(12 / loan.resetEveryMonths)} lần mỗi năm.` : null
    case 'floorRate':
      return loan.floorRate == null ? 'Không có lãi sàn: nếu lãi cơ sở giảm, lãi của bạn giảm theo.' : `Lãi của bạn không xuống dưới ${pct(loan.floorRate)} kể cả khi lãi cơ sở giảm.`
    case 'prepayFees': {
      const f = loan.prepayFees[0]
      if (!f) return null
      return `Trả trước 100 triệu trong năm đầu mất khoảng ${money(f.pct * 1_000_000)} phí.`
    }
    case 'insurance':
      return loan.insurance.extraMarginIfOutside
        ? `Tự mua bảo hiểm ở nơi khác thì lãi cộng thêm ${pct(loan.insurance.extraMarginIfOutside)}.`
        : loan.insurance.required
          ? `Bảo hiểm khoảng ${money(loan.insurance.annualPremium)}/năm.`
          : null
    default:
      return null
  }
}

export function clauses(loan: Loan): Clause[] {
  const inList = new Set(checklistItems(loan).map((f) => f.key))
  return FIELDS.filter((f) => f.key !== 'monthlyIncome' && (KEY_FIELDS.includes(f.key) || inList.has(f.key))).map((f) => {
    const st = loan.fields[f.key]
    const group: ClauseGroup = st === 'empty' ? 'missing' : st === 'ai' || st === 'not_in_contract' ? 'unclear' : KEY_FIELDS.includes(f.key) ? 'key' : 'watch'
    let explain = EXPLAIN[f.key]
    if (st === 'not_in_contract') explain += ' Bạn đã đánh dấu hợp đồng không ghi điều này.'
    if (st === 'ai') explain += ' AI đã đọc được nhưng bạn chưa kiểm lại, nên Floaty chưa dùng để tính.'
    return {
      key: f.key,
      label: f.label,
      group,
      value: st === 'confirmed' || st === 'ai' ? valueText(loan, f.key) : null,
      source: st === 'confirmed' ? (loan.sources[f.key] ?? null) : null,
      quote: loan.ai[f.key]?.quote ?? null,
      explain,
      impact: impactOf(loan, f.key),
      question: FIELD_BY_KEY[f.key].question,
    }
  })
}
