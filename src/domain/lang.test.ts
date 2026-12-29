import { describe, expect, it } from 'vitest'
import { belowFloor, floatAssumptionsVi } from './assumptions'
import { dateIn } from './dates'
import { dongIn, moneyIn, parseAmount, parseRate, pctIn } from './format'
import { sampleLoans } from './samples'

describe('màn song ngữ', () => {
  it('viết số và ngày theo từng ngôn ngữ', () => {
    expect(moneyIn('vi', 18_516_438)).toBe('18,5 triệu')
    expect(moneyIn('vi', 1_480_000_000)).toBe('1,48 tỷ')
    expect(moneyIn('vi', 950_000)).toBe('950.000 đồng')
    expect(moneyIn('en', 18_516_438)).toBe('₫18.5M')
    expect(dongIn('vi', 1_200_000_000)).toBe('1.200.000.000 đồng')
    expect(pctIn('vi', 12.5)).toBe('12,5%')
    expect(dateIn('vi', '2027-01-05')).toBe('05/01/2027')
    expect(dateIn('en', '2027-01-05')).toBe('5 Jan 2027')
  })
  it('đọc lại được các ví dụ gợi ý trong ô nhập', () => {
    expect(parseAmount('1,5 tỷ')).toBe(1_500_000_000)
    expect(parseAmount('700 triệu')).toBe(700_000_000)
    expect(parseRate('8,5')).toBe(8.5)
  })
  it('giả định tiếng Việt nói rõ lãi sàn như bản tiếng Anh', () => {
    const l = { ...sampleLoans('2026-12-10')[0], floorRate: 11 }
    l.fields = { ...l.fields, floorRate: 'confirmed' }
    expect(belowFloor(l, 10, 'vi')).toContain('lãi sàn 11%')
    expect(floatAssumptionsVi(l, 10).join(' ')).toContain('thấp hơn lãi sàn 11%')
    expect(floatAssumptionsVi(l, 12).join(' ')).toContain('không xuống dưới mức này')
    l.fields = { ...l.fields, floorRate: 'empty' }
    expect(floatAssumptionsVi(l, 12).join(' ')).toContain('Bạn chưa kiểm lãi sàn')
  })
})
