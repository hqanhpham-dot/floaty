import { useCallback, useSyncExternalStore } from 'react'
import type { Lang } from '../domain/format'

/**
 * Ngôn ngữ của luồng chính: trang đầu, nhập nhanh, thử lãi sau ưu đãi, thanh điều hướng.
 * Mặc định tiếng Việt cho người vay ở Việt Nam. Các màn còn lại vẫn bằng tiếng Anh.
 */
const KEY = 'floaty.lang'
const subs = new Set<() => void>()
// Chế độ riêng tư chặn localStorage: vẫn đổi được trong lần xem này.
let memory: Lang | null = null

function read(): Lang {
  if (memory) return memory
  try {
    return localStorage.getItem(KEY) === 'en' ? 'en' : 'vi'
  } catch {
    return 'vi'
  }
}

/** Đặt ngôn ngữ khi người xem chưa từng tự chọn; lựa chọn đã lưu thì giữ nguyên. */
export function suggestLang(lang: Lang) {
  try {
    if (memory || localStorage.getItem(KEY)) return
    localStorage.setItem(KEY, lang)
  } catch {
    memory = lang
  }
  subs.forEach((cb) => cb())
}

export function useLang(): [Lang, () => void] {
  const lang = useSyncExternalStore(
    (cb) => {
      subs.add(cb)
      return () => subs.delete(cb)
    },
    read,
    () => 'vi' as Lang,
  )
  const flip = useCallback(() => {
    memory = read() === 'vi' ? 'en' : 'vi'
    try {
      localStorage.setItem(KEY, memory)
    } catch {
      /* xem ghi chú ở memory */
    }
    subs.forEach((cb) => cb())
  }, [])
  return [lang, flip]
}
