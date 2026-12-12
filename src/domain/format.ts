/** 18.500.000 -> "18,5 triệu"; 1.480.000.000 -> "1,48 tỷ". */
export function money(n: number): string {
  const a = Math.abs(n)
  const sign = n < 0 ? '−' : ''
  if (a >= 1e9) return `${sign}${(a / 1e9).toLocaleString('vi-VN', { maximumFractionDigits: 2 })} tỷ`
  if (a >= 1e6) return `${sign}${(a / 1e6).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} triệu`
  return `${sign}${Math.round(a).toLocaleString('vi-VN')} đ`
}

/** Số đầy đủ: 18.516.438 đ */
export function dong(n: number): string {
  return `${Math.round(n).toLocaleString('vi-VN')} đ`
}

export function pct(n: number): string {
  return `${n.toLocaleString('vi-VN', { maximumFractionDigits: 2 })}%`
}

/** Đọc số người dùng gõ: "1.500.000.000", "1,5 tỷ", "18,5tr", "9,8". */
export function parseAmount(input: string): number | null {
  const s = input.trim().toLowerCase().replace(/\s+/g, '')
  if (!s) return null
  const m = s.match(/^([\d.,]+)(tỷ|ty|triệu|trieu|tr|nghìn|nghin|k|đ|d)?$/)
  if (!m) return null
  const unit = m[2] ?? ''
  let num = m[1]
  const mult = unit.startsWith('t') && (unit === 'tỷ' || unit === 'ty') ? 1e9 : unit.startsWith('tr') ? 1e6 : unit === 'k' || unit.startsWith('ngh') ? 1e3 : 1
  if (mult > 1) {
    num = num.replace(/\./g, '').replace(',', '.')
  } else {
    // không có đơn vị: dấu chấm và phẩy đều là phân cách hàng nghìn
    num = num.replace(/[.,]/g, '')
  }
  const v = Number(num)
  return Number.isFinite(v) ? Math.round(v * mult) : null
}

/** Đọc lãi suất / phần trăm: "9,8" hoặc "9.8" -> 9.8 */
export function parseRate(input: string): number | null {
  const s = input.trim().replace('%', '').replace(',', '.')
  if (!s) return null
  const v = Number(s)
  return Number.isFinite(v) ? v : null
}

/** Câu chữ không được xuất hiện trong giao diện (PRD, mục Câu chữ). */
export const BANNED_PHRASES = [
  'nên chuyển',
  'nên trả',
  'lựa chọn tốt nhất',
  'ngân hàng tính sai',
  'chắc chắn tiết kiệm',
  'lãi sẽ tăng',
  'lãi sẽ giảm',
  'được duyệt',
  'đối tác ngân hàng',
  // Giọng văn: tránh câu sáo kiểu máy
  'tuyệt vời',
  'đừng lo',
  'đồng hành cùng bạn',
  'chúc mừng',
]
