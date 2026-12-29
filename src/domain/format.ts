/** 18,500,000 -> "₫18.5M"; 1,480,000,000 -> "₫1.48B"; 950,000 -> "₫950,000". */
export function money(n: number): string {
  const a = Math.abs(n)
  const sign = n < 0 ? '−' : ''
  if (a >= 1e9) return `${sign}₫${(a / 1e9).toLocaleString('en-US', { maximumFractionDigits: 2 })}B`
  if (a >= 1e6) return `${sign}₫${(a / 1e6).toLocaleString('en-US', { maximumFractionDigits: 1 })}M`
  return `${sign}₫${Math.round(a).toLocaleString('en-US')}`
}

/** Full amount: ₫18,516,438 */
export function dong(n: number): string {
  return `₫${Math.round(n).toLocaleString('en-US')}`
}

export function pct(n: number): string {
  return `${n.toLocaleString('en-US', { maximumFractionDigits: 2 })}%`
}

/** Plain number for inputs: 1500000 -> "1,500,000". */
export function numFmt(n: number, digits = 0): string {
  return n.toLocaleString('en-US', { maximumFractionDigits: digits })
}

const UNITS: [RegExp, number][] = [
  [/^(b|bn|billion|tỷ|ty)$/, 1e9],
  [/^(m|mn|mil|million|tr|triệu|trieu)$/, 1e6],
  [/^(k|thousand|nghìn|nghin)$/, 1e3],
  [/^(₫|đ|d|vnd|dong)?$/, 1],
]

/**
 * Reads an amount the user typed: "1,500,000,000", "1.5b", "1.5 billion", "700m", "18.5M", "500k".
 * Vietnamese forms still work ("1,5 tỷ", "18,5tr"). With a unit, a single "." or "," is the decimal point.
 * Without a unit, "." and "," are thousands separators.
 */
export function parseAmount(input: string): number | null {
  const s = input.trim().toLowerCase().replace(/\s+/g, '').replace(/^(₫|vnd)/, '')
  if (!s) return null
  const m = s.match(/^([\d.,]+)([a-zà-ỹđ₫]*)$/)
  if (!m) return null
  const unit = UNITS.find(([re]) => re.test(m[2]))
  if (!unit) return null
  const mult = unit[1]
  let num = m[1]
  if (mult > 1) {
    const seps = num.match(/[.,]/g) ?? []
    num = seps.length === 1 ? num.replace(',', '.') : num.replace(/[.,](?=\d{3}(\D|$))/g, '').replace(',', '.')
  } else {
    num = num.replace(/[.,]/g, '')
  }
  const v = Number(num)
  return Number.isFinite(v) ? Math.round(v * mult) : null
}

/** Ngôn ngữ của các màn song ngữ. */
export type Lang = 'vi' | 'en'

const viNum = (x: number, digits: number) => x.toLocaleString('vi-VN', { maximumFractionDigits: digits })

/** Số tiền rút gọn theo ngôn ngữ: "18,5 triệu", "1,48 tỷ" hoặc "₫18.5M", "₫1.48B". */
export function moneyIn(lang: Lang, n: number): string {
  if (lang === 'en') return money(n)
  const a = Math.abs(n)
  const sign = n < 0 ? '−' : ''
  if (a >= 1e9) return `${sign}${viNum(a / 1e9, 2)} tỷ`
  if (a >= 1e6) return `${sign}${viNum(a / 1e6, 1)} triệu`
  return `${sign}${viNum(Math.round(a), 0)} đồng`
}

/** Số tiền đầy đủ: "18.516.438 đồng" hoặc "₫18,516,438". */
export function dongIn(lang: Lang, n: number): string {
  return lang === 'en' ? dong(n) : `${viNum(Math.round(n), 0)} đồng`
}

/** "12,5%" hoặc "12.5%". */
export function pctIn(lang: Lang, n: number): string {
  return lang === 'en' ? pct(n) : `${viNum(n, 2)}%`
}

/** Reads a rate or percent: "9.8" or "9,8" -> 9.8 */
export function parseRate(input: string): number | null {
  const s = input.trim().replace('%', '').replace(',', '.')
  if (!s) return null
  const v = Number(s)
  return Number.isFinite(v) ? v : null
}

/** Phrases that must never appear in the interface: Floaty informs, it does not advise or predict. */
export const BANNED_PHRASES = [
  'you should switch',
  'you should pay',
  'should refinance',
  'best choice',
  'best option',
  'bank made a mistake',
  'bank is wrong',
  'guaranteed saving',
  'rates will rise',
  'rates will fall',
  'approved',
  'partner bank',
  'bạn nên chuyển',
  'bạn nên trả',
  'lựa chọn tốt nhất',
  'lãi sẽ tăng',
  'lãi sẽ giảm',
  // Tone: avoid canned, machine-like phrases
  'awesome',
  'don\'t worry',
  'here for you',
  'congratulations',
]

/** "1 question", "3 questions". Pass the plural when it isn't just +s. */
export function plural(n: number, one: string, many = one + 's'): string {
  return `${n} ${n === 1 ? one : many}`
}
