/**
 * Giả định về lãi thả nổi mà mỗi phép thử đang dùng, viết thành câu để hiện cạnh kết quả.
 * Không đổi cách tính: chỉ nói rõ con số lấy từ đâu, giữ cố định bao lâu, và điều gì Floaty không biết.
 */
import { fmtVN } from './dates'
import { pct, pctIn, type Lang } from './format'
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
  const plus = used.delta ? ` (plus ${used.delta} points to test)` : ''
  if (used.source === 'log')
    out.push(`Post-promo rate ${pct(r)}${plus}: the rate you logged${used.effectiveOn ? `, effective ${fmtVN(used.effectiveOn)}` : ''}.`)
  else if (used.source === 'formula')
    out.push(
      `Post-promo rate ${pct(r)}${plus}: from the contract formula, base rate ${pct(loan.baseRate)} (as of ${fmtVN(loan.baseAsOf)}) + margin ${pct(loan.margin)}.`,
    )
  else out.push(`Post-promo rate ${pct(r)}${plus}: a rate you entered to test, not one your bank quoted.`)

  const reset = loan.fields.resetEveryMonths === 'confirmed' && loan.resetEveryMonths > 0 ? `every ${loan.resetEveryMonths} months` : 'on the reset schedule in your contract (not checked yet)'
  out.push(
    `Floaty holds this rate fixed to the end of the term. In reality the bank resets the rate ${reset} based on the base rate at that time, and Floaty cannot know whether the base rate will go up or down.`,
  )
  if (opts.usesLog && loan.rateLog.length) out.push('Periods with a rate you logged use that rate from its effective date.')

  if (loan.fields.floorRate === 'confirmed' && loan.floorRate != null) {
    if (r < loan.floorRate)
      out.push(`This is below the ${pct(loan.floorRate)} floor rate in your contract. The bank won't go below the floor, so real payments would be higher than shown here.`)
    else out.push(`Your contract has a ${pct(loan.floorRate)} floor: the rate won't go below it.`)
  } else if (loan.fields.floorRate === 'not_in_contract') out.push('Your contract has no floor rate.')
  else out.push('You haven\'t checked the floor rate, so Floaty doesn\'t know how low the rate can go.')
  out.push('During the promo period, Floaty uses the promo rate in your contract.')
  return out
}

/** Các giả định của màn thử lãi bằng tiếng Việt: cùng nội dung với floatAssumptions, trừ câu đầu vì mức lãi đã hiện trên từng thẻ. */
export function floatAssumptionsVi(loan: Loan, rate: number): string[] {
  const reset = loan.fields.resetEveryMonths === 'confirmed' && loan.resetEveryMonths > 0 ? `${loan.resetEveryMonths} tháng một lần` : 'theo kỳ điều chỉnh ghi trong hợp đồng (bạn chưa kiểm mục này)'
  const out = [`Floaty giữ nguyên mức lãi này tới hết hạn vay. Thực tế ngân hàng điều chỉnh lãi ${reset}, dựa trên lãi cơ sở lúc đó, và Floaty không biết lãi cơ sở sẽ lên hay xuống.`]
  if (loan.fields.floorRate === 'confirmed' && loan.floorRate != null)
    out.push(
      rate < loan.floorRate
        ? `Mức này thấp hơn lãi sàn ${pctIn('vi', loan.floorRate)} trong hợp đồng. Ngân hàng không tính lãi dưới mức sàn, nên số tiền thật sẽ cao hơn số ở đây.`
        : `Hợp đồng của bạn có lãi sàn ${pctIn('vi', loan.floorRate)}: lãi không xuống dưới mức này.`,
    )
  else if (loan.fields.floorRate === 'not_in_contract') out.push('Hợp đồng của bạn không có lãi sàn.')
  else out.push('Bạn chưa kiểm lãi sàn, nên Floaty không biết lãi có thể xuống thấp tới đâu.')
  out.push('Trong thời gian ưu đãi, Floaty dùng mức lãi ưu đãi bạn đã nhập.')
  return out
}

/** Cảnh báo ngắn khi mức thử thấp hơn lãi sàn đã kiểm. */
export function belowFloor(loan: Loan, rate: number, lang: Lang = 'en'): string | null {
  if (loan.fields.floorRate === 'confirmed' && loan.floorRate != null && rate < loan.floorRate)
    return lang === 'vi' ? `Thấp hơn lãi sàn ${pctIn('vi', loan.floorRate)} trong hợp đồng; ngân hàng không áp dụng mức này.` : `Below the ${pct(loan.floorRate)} floor in your contract; the bank won't apply this rate.`
  return null
}
