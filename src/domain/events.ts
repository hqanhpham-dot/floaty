/**
 * Đo sản phẩm ngay trên máy. Không gửi đi đâu; không chứa số tiền hay nội dung hợp đồng.
 * North Star: có ít nhất một hành động quản lý khoản vay có giá trị trong tháng.
 */
import { checklistItems, hasMinimum } from './fields'
import type { AppEvent, EventName, Loan } from './types'

/** Hành động được tính là "có giá trị" cho North Star. */
export const VALUABLE: EventName[] = ['rate_recorded', 'ics_downloaded', 'questions_copied', 'compare_used', 'offers_compared', 'scenario_viewed', 'health_viewed']

/** Sự kiện cho thấy người dùng đã thấy giá trị đầu tiên (một con số về chính khoản vay của họ). */
export const VALUE_EVENTS: EventName[] = ['scenario_viewed', 'health_viewed', 'compare_used', 'offers_compared']

export interface Metrics {
  activated: boolean
  setupMin: number
  setupFull: number
  loans: number
  ttfvMinutes: number | null
  scenarioViews: number
  activeDays30: number
  reminderDownloads: number
  aiProposed: number
  aiCorrected: number
  aiCorrectionRate: number | null
  valuableThisMonth: number
  northStar: boolean
}

export function metrics(events: AppEvent[], loans: Loan[], now: Date): Metrics {
  const own = loans.filter((l) => !l.isSample)
  const count = (n: EventName) => events.filter((e) => e.name === n).reduce((s, e) => s + (e.n ?? 1), 0)
  const firstOpen = events.find((e) => e.name === 'app_open')
  const firstValue = events.find((e) => e.name === 'first_value')
  const days = new Set(
    events.filter((e) => e.name === 'app_open' && now.getTime() - Date.parse(e.t) <= 30 * 86400000).map((e) => e.t.slice(0, 10)),
  )
  const ym = now.toISOString().slice(0, 7)
  const valuable = events.filter((e) => VALUABLE.includes(e.name) && e.t.slice(0, 7) === ym).length
  const proposed = count('ai_fields_proposed')
  const corrected = count('ai_field_corrected')
  return {
    activated: own.some(hasMinimum),
    setupMin: own.filter(hasMinimum).length,
    setupFull: own.filter((l) => checklistItems(l).every((f) => l.fields[f.key] === 'confirmed')).length,
    loans: own.length,
    ttfvMinutes: firstOpen && firstValue ? Math.round((Date.parse(firstValue.t) - Date.parse(firstOpen.t)) / 60000) : null,
    scenarioViews: count('scenario_viewed'),
    activeDays30: days.size,
    reminderDownloads: count('ics_downloaded'),
    aiProposed: proposed,
    aiCorrected: corrected,
    aiCorrectionRate: proposed ? corrected / proposed : null,
    valuableThisMonth: valuable,
    northStar: valuable > 0,
  }
}
