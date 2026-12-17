/**
 * Đối chiếu bộ tính với một cách tính viết riêng trong file này.
 * Cách tính tham chiếu không dùng dates.ts hay calc.ts: ngày tính bằng Date UTC,
 * lãi = dư nợ × lãi năm × số ngày / 36500, trả đều dùng lãi năm / 12.
 * Mục đích: bắt lỗi khi ai đó sửa bộ tính, không phải để khẳng định khớp lịch của ngân hàng nào.
 */
import { describe, expect, it } from 'vitest'
import { schedule, summarize } from './calc'
import { testLoans } from './fixtures'
import type { Loan, PromoTier } from './types'

const [home] = testLoans('2026-12-10')

function iso(d: Date) {
  return d.toISOString().slice(0, 10)
}
/** Cộng k tháng, ngày vượt cuối tháng thì lấy ngày cuối tháng. */
function refAddMonths(start: string, k: number) {
  const [y, m, d] = start.split('-').map(Number)
  const last = new Date(Date.UTC(y, m - 1 + k + 1, 0)).getUTCDate()
  return iso(new Date(Date.UTC(y, m - 1 + k, Math.min(d, last))))
}
function refDays(a: string, b: string) {
  return Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000)
}
interface RefIn {
  principal: number
  start: string
  n: number
  method: 'equal_principal' | 'annuity'
  rateOf: (k: number, periodStart: string) => number
  prepayAfter?: { k: number; amount: number; feePct: number }
}
function reference(x: RefIn) {
  const out: { date: string; interest: number; principal: number; closing: number; fee: number }[] = []
  let bal = x.principal
  let prev = x.start
  let pp = x.principal / x.n
  let pay = 0
  let lastRate = NaN
  let recalc = true
  for (let k = 1; k <= x.n && bal > 0; k++) {
    const date = refAddMonths(x.start, k)
    const rate = x.rateOf(k, prev)
    const interest = Math.round((bal * rate * refDays(prev, date)) / 36500)
    let principal: number
    if (x.method === 'equal_principal') principal = k === x.n ? bal : Math.min(bal, Math.round(pp))
    else {
      if (recalc || rate !== lastRate) {
        const r = rate / 1200
        const left = x.n - k + 1
        pay = r === 0 ? bal / left : (bal * r) / (1 - Math.pow(1 + r, -left))
        recalc = false
      }
      principal = k === x.n ? bal : Math.max(0, Math.min(bal, Math.round(pay - interest)))
    }
    lastRate = rate
    bal -= principal
    let fee = 0
    if (x.prepayAfter && x.prepayAfter.k === k) {
      const a = Math.min(x.prepayAfter.amount, bal)
      fee = Math.round((a * x.prepayAfter.feePct) / 100)
      bal -= a
      pp = bal / (x.n - k)
      recalc = true
    }
    out.push({ date, interest, principal, closing: bal, fee })
    prev = date
  }
  return out
}

function mk(over: Partial<Loan>): Loan {
  return { ...home, floorRate: null, insurance: { ...home.insurance, required: false, extraMarginIfNotViaBank: 0 }, prepayFees: [], ...over }
}
function promoRate(promo: PromoTier[], float: number) {
  return (k: number) => {
    let end = 0
    for (const t of promo) {
      end += t.months
      if (k <= end) return t.rate
    }
    return float
  }
}
function same(app: ReturnType<typeof schedule>, ref: ReturnType<typeof reference>) {
  expect(app.length).toBe(ref.length)
  app.forEach((r, i) => {
    expect(r.date, `kỳ ${r.k} ngày`).toBe(ref[i].date)
    expect(r.interest, `kỳ ${r.k} lãi`).toBe(ref[i].interest)
    expect(r.principal, `kỳ ${r.k} gốc`).toBe(ref[i].principal)
    expect(r.closing, `kỳ ${r.k} còn nợ`).toBe(ref[i].closing)
    expect(r.fee, `kỳ ${r.k} phí`).toBe(ref[i].fee)
  })
}

describe('đối chiếu với cách tính viết riêng', () => {
  it('vay xe 700 triệu, 7 năm, gốc đều, ưu đãi 8,2% 12 tháng rồi 13%', () => {
    const promo = [{ months: 12, rate: 8.2 }]
    const l = mk({ principal: 700_000_000, termMonths: 84, method: 'equal_principal', disbursedOn: '2026-03-10', promo, baseRate: 9.5, margin: 3.5 })
    const app = schedule(l)
    same(app, reference({ principal: 7e8, start: '2026-03-10', n: 84, method: 'equal_principal', rateOf: promoRate(promo, 13) }))
    // Kỳ đầu tính tay: gốc 700tr/84 = 8.333.333; lãi 700tr × 8,2% × 31/365 = 4.875.068,49 -> 4.875.068
    expect(app[0].principal).toBe(8_333_333)
    expect(app[0].interest).toBe(4_875_068)
    expect(app.at(-1)!.closing).toBe(0)
  })

  it('vay nhà 2 tỷ, 25 năm, trả đều, ưu đãi 2 bậc (7% 12 tháng, 8,5% 12 tháng) rồi 12%', () => {
    const promo = [{ months: 12, rate: 7 }, { months: 12, rate: 8.5 }]
    const l = mk({ principal: 2_000_000_000, termMonths: 300, method: 'annuity', disbursedOn: '2025-08-20', promo, baseRate: 8.5, margin: 3.5 })
    const app = schedule(l)
    same(app, reference({ principal: 2e9, start: '2025-08-20', n: 300, method: 'annuity', rateOf: promoRate(promo, 12) }))
    // Tiền trả kỳ 1 gần với công thức niên kim tháng: 2 tỷ, 7%/12, 300 kỳ = 14.135.403 (sai khác do số ngày thực tế).
    expect(Math.abs(app[0].principal + app[0].interest - 14_135_403)).toBeLessThan(400_000)
    expect(app[12].rate).toBe(8.5)
    expect(app[24].rate).toBe(12)
  })

  it('giải ngân ngày 31: kỳ trả lùi về cuối tháng, số ngày đúng', () => {
    const l = mk({ principal: 300_000_000, termMonths: 6, method: 'equal_principal', disbursedOn: '2027-01-31', promo: [], baseRate: 10, margin: 0 })
    const app = schedule(l)
    expect(app.map((r) => r.date)).toEqual(['2027-02-28', '2027-03-31', '2027-04-30', '2027-05-31', '2027-06-30', '2027-07-31'])
    expect(app.map((r) => r.days)).toEqual([28, 31, 30, 31, 30, 31])
    same(app, reference({ principal: 3e8, start: '2027-01-31', n: 6, method: 'equal_principal', rateOf: () => 10 }))
  })

  it('trả đều, lãi đổi giữa chừng theo mức bạn ghi: tiền trả tính lại từ kỳ đó', () => {
    const promo = [{ months: 6, rate: 8 }]
    const l = mk({ principal: 1_000_000_000, termMonths: 120, method: 'annuity', disbursedOn: '2026-01-15', promo, baseRate: 8, margin: 3 })
    const rateLog = [{ effectiveOn: '2026-07-15', rate: 11.5 }, { effectiveOn: '2027-01-15', rate: 13 }]
    const app = schedule(l, { rateLog })
    const ref = reference({
      principal: 1e9,
      start: '2026-01-15',
      n: 120,
      method: 'annuity',
      rateOf: (k, ps) => (k <= 6 ? 8 : ps >= '2027-01-15' ? 13 : ps >= '2026-07-15' ? 11.5 : 11),
    })
    same(app, ref)
    expect(app[6].rate).toBe(11.5)
    expect(app[12].rate).toBe(13)
    expect(app[12].payment).toBeGreaterThan(app[11].payment)
  })

  it('trả bớt 200 triệu sau kỳ 18, phí 2% năm thứ 2: giữ thời hạn, giảm tiền mỗi kỳ', () => {
    const promo = [{ months: 12, rate: 9 }]
    const l = mk({
      principal: 1_500_000_000,
      termMonths: 240,
      method: 'equal_principal',
      disbursedOn: '2026-02-05',
      promo,
      baseRate: 9,
      margin: 3.5,
      prepayFees: [{ fromYear: 1, pct: 3 }, { fromYear: 2, pct: 2 }, { fromYear: 3, pct: 1 }],
    })
    const app = schedule(l, { prepay: { afterPeriod: 18, amount: 200_000_000 } })
    same(app, reference({ principal: 1.5e9, start: '2026-02-05', n: 240, method: 'equal_principal', rateOf: promoRate(promo, 12.5), prepayAfter: { k: 18, amount: 2e8, feePct: 2 } }))
    expect(app[17].fee).toBe(4_000_000)
    const before = summarize(schedule(l)).totalInterest
    expect(summarize(app).totalInterest).toBeLessThan(before)
  })

  it('thiếu số: thời hạn 0 hoặc số tiền 0 thì không ra lịch', () => {
    expect(schedule(mk({ termMonths: 0 }))).toEqual([])
    expect(schedule(mk({ principal: 0 }))).toEqual([])
  })
})
