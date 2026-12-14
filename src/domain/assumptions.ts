/**
 * Giả định về lãi thả nổi mà mỗi phép thử đang dùng, viết thành câu để hiện cạnh kết quả.
 * Không đổi cách tính: chỉ nói rõ con số lấy từ đâu, giữ cố định bao lâu, và điều gì Floaty không biết.
 */
import { fmtVN } from './dates'
import { pct } from './format'
import type { Loan } from './types'

export type RateSource = 'log' | 'formula' | 'input'

export interface RateUsed {
  rate: number
  source: RateSource
  /** Ngày áp dụng khi lấy từ mức người dùng ghi. */
  effectiveOn?: string
  /** Điểm % cộng thêm để thử (0 nếu không). */
  delta?: number
}

/** Mức đang dùng có phải là mức gợi ý (ghi hoặc công thức) không, hay người dùng đã sửa. */
export function rateSourceOf(entered: number | null, suggested: { rate: number; source: 'log' | 'formula'; effectiveOn?: string } | null): RateUsed | null {
  if (entered == null) return null
  if (suggested && Math.abs(suggested.rate - entered) < 0.005) return { rate: entered, source: suggested.source, effectiveOn: suggested.effectiveOn }
  return { rate: entered, source: 'input' }
}

export function floatAssumptions(loan: Loan, used: RateUsed, opts: { usesLog?: boolean } = {}): string[] {
  const out: string[] = []
  const r = used.rate + (used.delta ?? 0)
  const plus = used.delta ? ` (đã cộng thêm ${used.delta} điểm để thử)` : ''
  if (used.source === 'log')
    out.push(`Lãi sau ưu đãi ${pct(r)}${plus}: mức bạn ghi${used.effectiveOn ? `, áp dụng từ ${fmtVN(used.effectiveOn)}` : ''}.`)
  else if (used.source === 'formula')
    out.push(
      `Lãi sau ưu đãi ${pct(r)}${plus}: theo công thức trong hợp đồng, lãi cơ sở ${pct(loan.baseRate)} (lấy ngày ${fmtVN(loan.baseAsOf)}) + biên độ ${pct(loan.margin)}.`,
    )
  else out.push(`Lãi sau ưu đãi ${pct(r)}${plus}: mức bạn nhập để thử, không phải mức ngân hàng báo.`)

  const reset = loan.fields.resetEveryMonths === 'confirmed' && loan.resetEveryMonths > 0 ? `mỗi ${loan.resetEveryMonths} tháng` : 'theo kỳ điều chỉnh trong hợp đồng (bạn chưa kiểm)'
  out.push(
    `Floaty giữ mức này cố định tới hết hạn vay. Thực tế ngân hàng điều chỉnh lãi ${reset} theo lãi cơ sở lúc đó, và Floaty không biết trước lãi cơ sở sẽ lên hay xuống.`,
  )
  if (opts.usesLog && loan.rateLog.length) out.push('Kỳ nào đã có mức lãi bạn ghi thì dùng mức đó từ ngày áp dụng.')

  if (loan.fields.floorRate === 'confirmed' && loan.floorRate != null) {
    if (r < loan.floorRate)
      out.push(`Mức này thấp hơn lãi sàn ${pct(loan.floorRate)} trong hợp đồng. Ngân hàng không cho lãi xuống dưới lãi sàn, nên tiền trả thật sẽ cao hơn số ở đây.`)
    else out.push(`Hợp đồng có lãi sàn ${pct(loan.floorRate)}: lãi không xuống thấp hơn mức này.`)
  } else if (loan.fields.floorRate === 'not_in_contract') out.push('Hợp đồng không có lãi sàn.')
  else out.push('Bạn chưa kiểm lãi sàn, nên Floaty chưa biết lãi có thể xuống thấp tới đâu.')
  out.push('Trong thời gian ưu đãi, Floaty dùng lãi ưu đãi ghi trong hợp đồng.')
  return out
}

/** Cảnh báo ngắn khi mức thử thấp hơn lãi sàn đã kiểm. */
export function belowFloor(loan: Loan, rate: number): string | null {
  if (loan.fields.floorRate === 'confirmed' && loan.floorRate != null && rate < loan.floorRate)
    return `Thấp hơn lãi sàn ${pct(loan.floorRate)} trong hợp đồng, ngân hàng sẽ không áp dụng mức này.`
  return null
}
