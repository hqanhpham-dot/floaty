import { useEffect, useRef, useState, type ReactNode, useSyncExternalStore } from 'react'
import { STATUS_LABEL } from '../domain/fields'
import type { FieldStatus } from '../domain/types'
import { GLOSSARY, GLOSSARY_VI } from '../domain/glossary'
import type { Lang } from '../domain/format'
import { useLang } from './lang'

/** Linh vật: chiếc phao nhỏ có mắt chấm. */
export function Mascot({ size = 120, mood = 'calm' }: { size?: number; mood?: 'calm' | 'happy' | 'think' }) {
  const mouth =
    mood === 'happy' ? 'M52 85 q8 7 16 0' : mood === 'think' ? 'M53 86 h14' : 'M53 85 q7 4 14 0'
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" aria-hidden="true" className="bob">
      <path d="M6 96 q14 -8 27 0 t27 0 t27 0 t27 0" fill="none" stroke="#9fd0f5" strokeWidth="5" strokeLinecap="round" />
      <circle cx="60" cy="58" r="34" fill="none" stroke="#e24d3c" strokeWidth="20" />
      <circle cx="60" cy="58" r="34" fill="none" stroke="#fff7ee" strokeWidth="20" strokeDasharray="17.8 35.6" strokeDashoffset="8.9" />
      <circle cx="60" cy="58" r="44" fill="none" stroke="#2b2622" strokeWidth="2" opacity=".12" />
      <circle cx="48" cy="80" r="3.6" fill="#2b2622" />
      <circle cx="72" cy="80" r="3.6" fill="#2b2622" />
      <path d={mouth} fill="none" stroke="#2b2622" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="42" cy="86" r="3" fill="#ff9a7a" opacity=".7" />
      <circle cx="78" cy="86" r="3" fill="#ff9a7a" opacity=".7" />
    </svg>
  )
}

/** Nút đổi ngôn ngữ, chỉ có trên các màn song ngữ. */
export function LangToggle() {
  const [lang, flip] = useLang()
  return (
    <button type="button" className="link lang-toggle" onClick={flip} lang={lang === 'vi' ? 'en' : 'vi'}>
      {lang === 'vi' ? 'English' : 'Tiếng Việt'}
    </button>
  )
}

/** Truyền `lang` ở màn song ngữ để có nút đổi ngôn ngữ; màn chỉ có tiếng Anh thì bỏ trống. */
export function Top({ back, where, lang }: { back?: string; where?: string; lang?: Lang }) {
  return (
    <div className="top">
      {back != null && (
        <a className="back" href={back} aria-label={lang === 'vi' ? 'Quay lại' : 'Back'}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </a>
      )}
      {where && <span className="where">{where}</span>}
      {lang && <LangToggle />}
    </div>
  )
}

export function StatusChip({ s }: { s: FieldStatus }) {
  return <span className={`st st-${s}`}>{STATUS_LABEL[s]}</span>
}

export function Estimate({ lang = 'en' }: { lang?: Lang }) {
  if (lang === 'vi')
    return <p className="note">Đây là số ước tính từ những gì bạn nhập, không phải lời khuyên tài chính. Floaty không kết nối với ngân hàng nào. <a href="#/ve-floaty">Cách Floaty tính (tiếng Anh)</a></p>
  return <p className="note">These are estimates from the details you checked, not financial advice. Floaty isn't connected to any bank. <a href="#/ve-floaty">How Floaty calculates</a></p>
}

const icons = {
  home: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 11l8-6 8 6v8a1 1 0 0 1-1 1h-4v-5h-6v5H5a1 1 0 0 1-1-1z" />
    </svg>
  ),
  cal: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="4" y="5" width="16" height="15" rx="3" />
      <path d="M8 3v4M16 3v4M4 10h16" />
    </svg>
  ),
  gear: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="3" />
      <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4" />
    </svg>
  ),
}

export function Tabs({ route }: { route: string }) {
  const [lang] = useLang()
  const vi = lang === 'vi'
  const on = (p: string) => (p === '#/' ? route === '#/' || route.startsWith('#/vay') : route.startsWith(p))
  const items: [string, keyof typeof TAB_ICONS, string][] = [
    ['#/', 'home', vi ? 'Tổng quan' : 'Overview'],
    ['#/moc', 'cal', vi ? 'Lịch' : 'Calendar'],
    ['#/goi-vay', 'scale', vi ? 'Gói vay' : 'Offers'],
    ['#/thu-chi', 'wallet', vi ? 'Thu chi' : 'Budget'],
    ['#/cai-dat', 'gear', vi ? 'Dữ liệu' : 'Data'],
  ]
  return (
    <div className="tabs">
      <p className="tabs-brand" aria-hidden="true">
        Floaty
      </p>
      <nav aria-label={vi ? 'Điều hướng chính' : 'Main navigation'} lang={lang}>
        {items.map(([href, ic, label]) => (
          <a key={href} href={href} className={on(href) ? 'on' : ''} aria-current={on(href) ? 'page' : undefined}>
            {TAB_ICONS[ic]}
            {label}
          </a>
        ))}
      </nav>
    </div>
  )
}

export function useToast(): [ReactNode, (m: string) => void] {
  const [msg, setMsg] = useState<string | null>(null)
  useEffect(() => {
    if (!msg) return
    const t = setTimeout(() => setMsg(null), 2200)
    return () => clearTimeout(t)
  }, [msg])
  return [msg ? <div className="toast" role="status">{msg}</div> : null, setMsg]
}

export function download(name: string, text: string, type: string) {
  const blob = new Blob([text], { type })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Nhãn mức độ dùng chung: tốt / cần chú ý / rủi ro cao / chưa đủ dữ liệu / thông tin. */
export function LevelPill({ level, children }: { level: 'good' | 'watch' | 'high' | 'unknown' | 'info'; children: ReactNode }) {
  return <span className={`lv lv-${level}`}>{children}</span>
}

/** Chữ có gạch chấm; bấm để mở giải thích thuật ngữ. */
export function Term({ k, lang = 'en', children }: { k: string; lang?: Lang; children?: ReactNode }) {
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const closeBtn = useRef<HTMLButtonElement>(null)
  const g = (lang === 'vi' && GLOSSARY_VI[k]) || GLOSSARY[k]
  const close = () => {
    setOpen(false)
    trigger.current?.focus()
  }
  useEffect(() => {
    if (!open) return
    closeBtn.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
      // Chỉ có một nút trong hộp thoại: giữ Tab ở lại nút đó.
      if (e.key === 'Tab') {
        e.preventDefault()
        closeBtn.current?.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])
  if (!g) return <>{children}</>
  const titleId = `term-${k}`
  return (
    <>
      <button ref={trigger} type="button" className="term" onClick={() => setOpen(true)} aria-haspopup="dialog">
        {children ?? g.term}
      </button>
      {open && (
        <div className="sheet-bg" onClick={close}>
          <div className="sheet" role="dialog" aria-modal="true" aria-labelledby={titleId} onClick={(e) => e.stopPropagation()}>
            <h3 id={titleId}>{g.term}</h3>
            <p>{g.text}</p>
            <button ref={closeBtn} className="btn sec" style={{ marginTop: 16 }} onClick={close}>
              {lang === 'vi' ? 'Đã hiểu' : 'Got it'}
            </button>
          </div>
        </div>
      )}
    </>
  )
}

const TAB_ICONS = {
  ...icons,
  scale: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 4v16M5 20h14M4 8h16M7 8l-3 6a3 3 0 0 0 6 0zM17 8l-3 6a3 3 0 0 0 6 0z" />
    </svg>
  ),
  wallet: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="6" width="18" height="14" rx="3" />
      <path d="M16 13h2M3 10h18" />
    </svg>
  ),
}


const subOnline = (cb: () => void) => {
  window.addEventListener('online', cb)
  window.addEventListener('offline', cb)
  return () => {
    window.removeEventListener('online', cb)
    window.removeEventListener('offline', cb)
  }
}
/** Trình duyệt có đang báo là có mạng không. */
export function useOnline(): boolean {
  return useSyncExternalStore(subOnline, () => navigator.onLine, () => true)
}

export function OfflineBar() {
  const online = useOnline()
  if (online) return null
  return (
    <div className="offline" role="status">
      You're offline. You can still view and edit your loans. Only the AI sample contract reading needs a connection.
    </div>
  )
}

/** Màn cần đủ số cơ bản mới tính được: nói rõ thiếu gì và đi đâu để nhập. */
export function NeedBasics({ loanId, why, lang = 'en' }: { loanId: string; why: string; lang?: Lang }) {
  if (lang === 'vi')
    return (
      <>
        <p className="lead">Để {why}, Floaty cần số tiền vay, thời hạn vay, cách trả nợ và lãi ưu đãi. Bạn nhập và đối chiếu các số này với hợp đồng trước nhé.</p>
        <a className="btn" href={`#/vay/${loanId}/nhap/0`}>
          Nhập thông tin khoản vay
        </a>
      </>
    )
  return (
    <>
      <p className="lead">
        To {why}, Floaty needs the loan amount, term, repayment method and promo rate. Enter these and check them against your contract first.
      </p>
      <a className="btn" href={`#/vay/${loanId}/nhap/0`}>
        Enter loan details
      </a>
    </>
  )
}
