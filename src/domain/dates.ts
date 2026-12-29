/** Ngày dạng YYYY-MM-DD, tính theo lịch, không theo múi giờ. */

export function parse(d: string): { y: number; m: number; day: number } {
  const [y, m, day] = d.split('-').map(Number)
  return { y, m, day }
}

function daysInMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate()
}

export function fmtISO(y: number, m: number, day: number): string {
  return `${y}-${String(m).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

/** Cộng n tháng, giữ ngày; tháng ngắn hơn thì lùi về ngày cuối tháng. */
export function addMonths(d: string, n: number): string {
  const { y, m, day } = parse(d)
  const idx = y * 12 + (m - 1) + n
  const ny = Math.floor(idx / 12)
  const nm = (idx % 12) + 1
  return fmtISO(ny, nm, Math.min(day, daysInMonth(ny, nm)))
}

/** Cộng n ngày (n có thể âm). */
export function addDays(d: string, n: number): string {
  const t = new Date(toUTC(d) + n * 86400000)
  return fmtISO(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate())
}

export function toUTC(d: string): number {
  const { y, m, day } = parse(d)
  return Date.UTC(y, m - 1, day)
}

export function daysBetween(a: string, b: string): number {
  return Math.round((toUTC(b) - toUTC(a)) / 86400000)
}

export function todayISO(now = new Date()): string {
  return fmtISO(now.getFullYear(), now.getMonth() + 1, now.getDate())
}

export const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** 2027-01-15 -> "15 Jan 2027" (the name is kept from the Vietnamese version). */
export function fmtVN(d: string): string {
  const { y, m, day } = parse(d)
  return `${day} ${MON[m - 1]} ${y}`
}

/** 2027-01 -> "Jan 2027" */
export function fmtMonth(ym: string): string {
  return `${MON[Number(ym.slice(5, 7)) - 1]} ${ym.slice(0, 4)}`
}

export function isISODate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false
  const { y, m, day } = parse(s)
  return m >= 1 && m <= 12 && day >= 1 && day <= daysInMonth(y, m)
}

/** ISO date-time -> "16 Dec 2026, 15:40" in the device's time zone. Returns null for a missing or invalid value. */
export function fmtStamp(iso: string | undefined | null): string | null {
  if (!iso) return null
  const t = new Date(iso)
  if (Number.isNaN(t.getTime())) return null
  const p2 = (n: number) => String(n).padStart(2, '0')
  const ymd = `${t.getFullYear()}-${p2(t.getMonth() + 1)}-${p2(t.getDate())}`
  return `${fmtVN(ymd)}, ${p2(t.getHours())}:${p2(t.getMinutes())}`
}

/** Ngày theo ngôn ngữ: "15/01/2027" hoặc "15 Jan 2027". */
export function dateIn(lang: 'vi' | 'en', d: string): string {
  return lang === 'en' ? fmtVN(d) : d.split('-').reverse().join('/')
}
