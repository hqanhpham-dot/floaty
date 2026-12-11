import { useCallback, useState } from 'react'

/**
 * Giữ chữ đang nhập dở khi người dùng chuyển tab rồi quay lại (lưu trong sessionStorage của tab trình duyệt này).
 * Đóng tab thì mất. Không dùng cho dữ liệu đã lưu: dữ liệu thật vẫn nằm trong localStorage như cũ.
 */
const PREFIX = 'floaty.draft.'

function read<T>(key: string, init: T): T {
  try {
    const raw = sessionStorage.getItem(PREFIX + key)
    return raw == null ? init : (JSON.parse(raw) as T)
  } catch {
    return init
  }
}

export function useDraft<T>(key: string, init: T): [T, (v: T) => void] {
  const [v, setV] = useState<T>(() => read(key, init))
  const set = useCallback(
    (x: T) => {
      setV(x)
      try {
        sessionStorage.setItem(PREFIX + key, JSON.stringify(x))
      } catch {
        /* bộ nhớ đầy hoặc bị chặn: vẫn chạy, chỉ không giữ nháp */
      }
    },
    [key],
  )
  return [v, set]
}

/** Xoá mọi nháp có khoá bắt đầu bằng `prefix`, ví dụ sau khi đã lưu xong. */
export function clearDrafts(prefix: string): void {
  try {
    for (let i = sessionStorage.length - 1; i >= 0; i--) {
      const k = sessionStorage.key(i)
      if (k?.startsWith(PREFIX + prefix)) sessionStorage.removeItem(k)
    }
  } catch {
    /* bỏ qua */
  }
}
