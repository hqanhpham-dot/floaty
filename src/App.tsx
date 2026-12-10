import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { todayISO } from './domain/dates'
import { load, save, wipe, type Saved } from './domain/store'
import { sampleLoans } from './domain/samples'
import type { Loan } from './domain/types'
import { Tabs } from './ui/parts'
import { HomeScreen } from './screens/Home'
import { NewLoan, PhotoRead } from './screens/NewLoan'
import { EditLoan } from './screens/EditLoan'
import { LoanHome } from './screens/LoanHome'
import { Checklist } from './screens/Checklist'
import { Scenarios } from './screens/Scenarios'
import { ScheduleScreen } from './screens/Schedule'
import { MilestonesScreen, AllMilestones } from './screens/Milestones'
import { RateScreen } from './screens/Rate'
import { CompareScreen } from './screens/Compare'
import { Settings } from './screens/Settings'

interface Store {
  loans: Loan[]
  today: string
  upsert: (l: Loan) => void
  /** Sửa khoản vay từ bản mới nhất trong bộ nhớ, tránh ghi đè khi thao tác nhanh. */
  patch: (id: string, fn: (l: Loan) => Loan) => void
  remove: (id: string) => void
  replaceAll: (d: Saved | null) => void
  /** Ảnh vừa đọc, chỉ giữ trong bộ nhớ của trang, không lưu. */
  photo: Record<string, string>
  setPhoto: (id: string, url: string | null) => void
}

const Ctx = createContext<Store | null>(null)
export const useStore = () => useContext(Ctx)!

function useRoute(): string {
  const [r, setR] = useState(() => window.location.hash || '#/')
  useEffect(() => {
    const on = () => {
      setR(window.location.hash || '#/')
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return r
}

export default function App() {
  const [data, setData] = useState<Saved>(() => load())
  const [photo, setPhotoMap] = useState<Record<string, string>>({})
  const route = useRoute()
  const today = useMemo(() => new URLSearchParams(window.location.search).get('hom-nay') ?? todayISO(), [])

  useEffect(() => save(data), [data])

  const upsert = useCallback((l: Loan) => {
    setData((d) => {
      const i = d.loans.findIndex((x) => x.id === l.id)
      const loans = [...d.loans]
      if (i >= 0) loans[i] = l
      else loans.push(l)
      return { ...d, loans }
    })
  }, [])
  const patch = useCallback((id: string, fn: (l: Loan) => Loan) => {
    setData((d) => ({ ...d, loans: d.loans.map((l) => (l.id === id ? fn(l) : l)) }))
  }, [])
  const remove = useCallback((id: string) => setData((d) => ({ ...d, loans: d.loans.filter((l) => l.id !== id) })), [])
  const replaceAll = useCallback((d: Saved | null) => {
    if (!d) {
      wipe()
      setData({ version: 1, loans: [] })
      setPhotoMap({})
    } else setData(d)
  }, [])
  const setPhoto = useCallback((id: string, url: string | null) => {
    setPhotoMap((m) => {
      const n = { ...m }
      if (url) n[id] = url
      else delete n[id]
      return n
    })
  }, [])

  const store: Store = { loans: data.loans, today, upsert, patch, remove, replaceAll, photo, setPhoto }
  const [path] = route.slice(1).split('?')
  const parts = path.split('/').filter(Boolean)
  const loan = parts[0] === 'vay' ? data.loans.find((l) => l.id === parts[1]) : undefined

  let screen
  if (parts.length === 0) screen = <HomeScreen />
  else if (parts[0] === 'mau') screen = <LoadSamples />
  else if (parts[0] === 'them' && parts[1] === 'anh') screen = <PhotoRead kind={parts[2] === 'xe' ? 'car' : 'home'} />
  else if (parts[0] === 'them') screen = <NewLoan />
  else if (parts[0] === 'moc') screen = <AllMilestones />
  else if (parts[0] === 'cai-dat') screen = <Settings />
  else if (parts[0] === 'vay' && !loan) screen = <NotFound />
  else if (loan) {
    const sub = parts[2]
    if (!sub) screen = <LoanHome loan={loan} />
    else if (sub === 'nhap') screen = <EditLoan loan={loan} step={Number(parts[3] ?? 0)} />
    else if (sub === 'kiem') screen = <Checklist loan={loan} />
    else if (sub === 'kich-ban') screen = <Scenarios loan={loan} />
    else if (sub === 'lich-tra') screen = <ScheduleScreen loan={loan} />
    else if (sub === 'moc') screen = <MilestonesScreen loan={loan} />
    else if (sub === 'lai-moi') screen = <RateScreen loan={loan} />
    else if (sub === 'so-sanh') screen = <CompareScreen loan={loan} />
    else screen = <NotFound />
  } else screen = <NotFound />

  return (
    <Ctx.Provider value={store}>
      <main className="page" key={route}>
        {screen}
      </main>
      <Tabs route={route} />
    </Ctx.Provider>
  )
}

/** Đường dẫn #/mau: thêm hai khoản vay mẫu rồi về danh sách, để chia sẻ bản demo. */
function LoadSamples() {
  const { loans, today, upsert } = useStore()
  useEffect(() => {
    for (const s of sampleLoans(today)) if (!loans.some((l) => l.id === s.id)) upsert(s)
    window.location.replace('#/')
  }, [loans, today, upsert])
  return null
}

function NotFound() {
  return (
    <div className="hero">
      <h1>Không tìm thấy trang này</h1>
      <p className="lead">Có thể khoản vay đã bị xoá trên máy này.</p>
      <a className="btn" href="#/">
        Về danh sách khoản vay
      </a>
    </div>
  )
}
