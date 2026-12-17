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

describe('sample data saved before the English switch', () => {
  it('old Vietnamese sample names are renamed, other names are kept', async () => {
    const { migrate } = await import('./store')
    const [nha] = sampleLoans('2026-12-10')
    const [vcb] = sampleOffers('2026-12-10')
    const mine = { ...nha, id: 'x', isSample: false, name: 'Căn hộ của chị Hà (mẫu)' }
    const d = migrate({ version: 2, loans: [{ ...nha, name: 'Căn hộ của chị Hà (mẫu)' }, mine], offers: [{ ...vcb, bank: 'Vietcombank · Mua nhà an cư (mẫu)' }], events: [] })!
    expect(d.loans[0].name).toBe(nha.name)
    expect(d.loans[1].name).toBe('Căn hộ của chị Hà (mẫu)')
    expect(d.offers[0].bank).toBe(vcb.bank)
  })
})
