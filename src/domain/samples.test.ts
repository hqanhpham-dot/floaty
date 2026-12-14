import { describe, expect, it } from 'vitest'
import { compareOffers } from './offers'
import { sampleLoans, sampleOffers, SAMPLE_NOTE } from './samples'
import { loanNow } from './forecast'

describe('số mẫu lấy từ báo', () => {
  it('mỗi mẫu có ghi nguồn', () => {
    for (const l of sampleLoans('2026-12-10')) expect(SAMPLE_NOTE[l.id]).toMatch(/\(\d+ [A-Z][a-z]{2} 2026\)/)
    for (const o of sampleOffers('2026-12-10')) expect(o.note).toMatch(/2026/)
  })
  it('chị Hà: lãi 12% thì tiền trả gần 60% thu nhập 35 triệu, như chị kể', () => {
    const ha = sampleLoans('2026-12-10')[0]
    const after = loanNow(ha, '2027-02-01').next!
    expect(after.payment / 35_000_000).toBeGreaterThan(0.5)
    expect(after.payment / 35_000_000).toBeLessThan(0.62)
  })
  it('hai gói mẫu so được, không cần đoán biên độ', () => {
    expect(compareOffers(sampleOffers('2026-12-10')).ok).toBe(true)
  })
})
