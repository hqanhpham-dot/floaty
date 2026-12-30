import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { todayISO } from './domain/dates'
import { checklistItems, hasMinimum } from './domain/fields'
import { appendHistory, diffLoan } from './domain/history'
import { VALUE_EVENTS } from './domain/events'
import { load, save, wipe, emptySaved, type Saved } from './domain/store'
import { sampleLoans, sampleOffers, sampleProfile } from './domain/samples'
import type { AppEvent, EventName, Loan, Offer, Profile } from './domain/types'
import { suggestLang } from './ui/lang'
import { OfflineBar, Tabs } from './ui/parts'
import { Dashboard } from './screens/Dashboard'
import { NewLoan, PhotoRead } from './screens/NewLoan'
import { QuickLoan } from './screens/QuickLoan'
import { EditLoan } from './screens/EditLoan'
import { LoanHome } from './screens/LoanHome'
import { Checklist } from './screens/Checklist'
import { Scenarios } from './screens/Scenarios'
import { ScheduleScreen } from './screens/Schedule'
import { MilestonesScreen, AllMilestones } from './screens/Milestones'
import { RateScreen } from './screens/Rate'
import { CompareScreen } from './screens/Compare'
import { PaymentsScreen } from './screens/Payments'
import { WhatIfScreen } from './screens/WhatIf'
import { CheckInScreen } from './screens/CheckIn'
import { ReportScreen } from './screens/Report'
import { About } from './screens/About'
import { Terms } from './screens/Terms'
import { Settings } from './screens/Settings'
import { HealthScreen } from './screens/Health'
import { HistoryScreen } from './screens/History'
import { OffersList, OfferEdit, OffersCompare } from './screens/Offers'
import { CashFlow } from './screens/CashFlow'

export interface Store {
  loans: Loan[]
  offers: Offer[]
  profile: Profile
  events: AppEvent[]
  today: string
  upsert: (l: Loan) => void
  /** Sửa khoản vay từ bản mới nhất trong bộ nhớ; ghi lịch sử sửa. */
  patch: (id: string, fn: (l: Loan) => Loan) => void
  remove: (id: string) => void
  replaceAll: (d: Saved | null, label: string) => void
  setProfile: (fn: (p: Profile) => Profile) => void
  upsertOffer: (o: Offer) => void
  removeOffer: (id: string) => void
  loadSamples: () => void
  /** Đưa các khoản mẫu về như lúc đầu, giữ nguyên dữ liệu của bạn. Có hoàn tác. */
  resetSamples: () => void
  track: (name: EventName, extra?: Omit<AppEvent, 't' | 'name'>) => void
  /** Chạy một thay đổi lớn và cho phép hoàn tác trong 8 giây. */
  withUndo: (label: string, fn: (d: Saved) => Saved) => void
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

const stamp = () => new Date().toISOString()

function addEvents(d: Saved, evs: AppEvent[]): Saved {
  if (!evs.length) return d
  let events = [...d.events, ...evs]
  if (!d.events.some((e) => e.name === 'first_value') && evs.some((e) => VALUE_EVENTS.includes(e.name)))
    events = [...events, { t: stamp(), name: 'first_value' as const }]
  return { ...d, events: events.slice(-500) }
}

export default function App() {
  const [data, setData] = useState<Saved>(() => {
    const d = load()
    try {
      if (sessionStorage.getItem('floaty.open')) return d
      sessionStorage.setItem('floaty.open', '1')
    } catch {
      // không có sessionStorage: vẫn ghi
    }
    return addEvents(d, [{ t: stamp(), name: 'app_open' }])
  })
  const dataRef = useRef(data)
  useEffect(() => {
    dataRef.current = data
    save(data)
  }, [data])
  const [photo, setPhotoMap] = useState<Record<string, string>>({})
  const [undo, setUndo] = useState<{ label: string; snapshot: Saved } | null>(null)
  const route = useRoute()
  const today = useMemo(() => new URLSearchParams(window.location.search).get('hom-nay') ?? todayISO(), [])

  useEffect(() => {
    if (!undo) return
    const t = setTimeout(() => setUndo(null), 8000)
    return () => clearTimeout(t)
  }, [undo])

  const track = useCallback((name: EventName, extra: Omit<AppEvent, 't' | 'name'> = {}) => {
    setData((d) => addEvents(d, [{ t: stamp(), name, ...extra }]))
  }, [])


  const upsert = useCallback((l: Loan) => {
    setData((d) => {
      const i = d.loans.findIndex((x) => x.id === l.id)
      const loans = [...d.loans]
      const evs: AppEvent[] = []
      if (i >= 0) loans[i] = l
      else {
        loans.push(l)
        evs.push({ t: stamp(), name: 'loan_created', loanId: l.id })
        if (hasMinimum(l)) evs.push({ t: stamp(), name: 'loan_setup_min', loanId: l.id })
      }
      return addEvents({ ...d, loans }, evs)
    })
  }, [])

  const patch = useCallback((id: string, fn: (l: Loan) => Loan) => {
    setData((d) => {
      const prev = d.loans.find((l) => l.id === id)
      if (!prev) return d
      const at = stamp()
      const next0 = fn(prev)
      const diff = diffLoan(prev, next0, at)
      const next = { ...next0, history: appendHistory(prev.history, diff.entries) }
      const evs: AppEvent[] = [
        ...diff.aiAccepted.map(() => ({ t: at, name: 'ai_field_accepted' as const, loanId: id })),
        ...diff.aiCorrected.map(() => ({ t: at, name: 'ai_field_corrected' as const, loanId: id })),
      ]
      if (!hasMinimum(prev) && hasMinimum(next)) evs.push({ t: at, name: 'loan_setup_min', loanId: id })
      const full = (l: Loan) => checklistItems(l).every((f) => l.fields[f.key] === 'confirmed')
      if (!full(prev) && full(next)) evs.push({ t: at, name: 'loan_setup_full', loanId: id })
      return addEvents({ ...d, loans: d.loans.map((l) => (l.id === id ? next : l)) }, evs)
    })
  }, [])

  const withUndo = useCallback((label: string, fn: (d: Saved) => Saved) => {
    setUndo({ label, snapshot: dataRef.current })
    setData((d) => fn(d))
  }, [])

  const remove = useCallback(
    (id: string) => withUndo('Loan deleted', (d) => ({ ...d, loans: d.loans.filter((l) => l.id !== id) })),
    [withUndo],
  )
  const replaceAll = useCallback(
    (d: Saved | null, label: string) => {
      if (!d) {
        wipe()
        setPhotoMap({})
      }
      withUndo(label, () => d ?? emptySaved())
    },
    [withUndo],
  )
  const setProfile = useCallback((fn: (p: Profile) => Profile) => setData((d) => ({ ...d, profile: fn(d.profile) })), [])
  const upsertOffer = useCallback((o: Offer) => {
    setData((d) => {
      const i = d.offers.findIndex((x) => x.id === o.id)
      const offers = [...d.offers]
      if (i >= 0) offers[i] = o
      else offers.push(o)
      return { ...d, offers }
    })
  }, [])
  const removeOffer = useCallback(
    (id: string) => withUndo('Offer deleted', (d) => ({ ...d, offers: d.offers.filter((o) => o.id !== id) })),
    [withUndo],
  )
  const loadSamples = useCallback(() => {
    setData((d) => {
      const loans = [...d.loans]
      for (const s of sampleLoans(today)) if (!loans.some((l) => l.id === s.id)) loans.push(s)
      const offers = [...d.offers]
      for (const s of sampleOffers(today)) if (!offers.some((o) => o.id === s.id)) offers.push(s)
      const p = d.profile
      const empty = [p.monthlyIncome, p.livingCosts, p.otherDebtPayments, p.otherFixedCosts, p.savings, p.emergencyFund].every((v) => v == null)
      return { ...d, loans, offers, profile: empty || p.isSample ? sampleProfile() : p }
    })
  }, [today])
  const resetSamples = useCallback(
    () =>
      withUndo('Sample data reset', (d) => {
        const p = d.profile
        const empty = [p.monthlyIncome, p.livingCosts, p.otherDebtPayments, p.otherFixedCosts, p.savings, p.emergencyFund].every((v) => v == null)
        return {
          ...d,
          loans: [...d.loans.filter((l) => !l.isSample), ...sampleLoans(today)],
          offers: [...d.offers.filter((o) => !o.isSample), ...sampleOffers(today)],
          profile: empty || p.isSample ? sampleProfile() : p,
        }
      }),
    [withUndo, today],
  )
  const setPhoto = useCallback((id: string, url: string | null) => {
    setPhotoMap((m) => {
      const n = { ...m }
      if (url) n[id] = url
      else delete n[id]
      return n
    })
  }, [])

  const store: Store = {
    loans: data.loans,
    offers: data.offers,
    profile: data.profile,
    events: data.events,
    today,
    upsert,
    patch,
    remove,
    replaceAll,
    setProfile,
    upsertOffer,
    removeOffer,
    loadSamples,
    resetSamples,
    track,
    withUndo,
    photo,
    setPhoto,
  }
  const [path] = route.slice(1).split('?')
  const parts = path.split('/').filter(Boolean)
  const loan = parts[0] === 'vay' ? data.loans.find((l) => l.id === parts[1]) : undefined

  let screen
  if (parts.length === 0) screen = <Dashboard />
  else if (parts[0] === 'mau') screen = <LoadSamples />
  else if (parts[0] === 'them' && parts[1] === 'anh') screen = <PhotoRead kind={parts[2] === 'xe' ? 'car' : 'home'} />
  else if (parts[0] === 'them' && parts[1] === 'nhanh') screen = <QuickLoan kind={parts[2] === 'xe' ? 'car' : 'home'} />
  else if (parts[0] === 'them') screen = <NewLoan />
  else if (parts[0] === 'moc') screen = <AllMilestones />
  else if (parts[0] === 'cai-dat') screen = <Settings />
  else if (parts[0] === 've-floaty') screen = <About />
  else if (parts[0] === 'dieu-khoan') screen = <Terms />
  else if (parts[0] === 'thu-chi') screen = <CashFlow />
  else if (parts[0] === 'goi-vay' && !parts[1]) screen = <OffersList />
  else if (parts[0] === 'goi-vay' && parts[1] === 'so') screen = <OffersCompare />
  else if (parts[0] === 'goi-vay') {
    const o = data.offers.find((x) => x.id === parts[1])
    screen = o ? <OfferEdit offer={o} /> : <NotFound />
  } else if (loan) {
    const sub = parts[2]
    if (!sub) screen = <LoanHome loan={loan} />
    else if (sub === 'nhap') screen = <EditLoan loan={loan} step={Number(parts[3] ?? 0)} />
    else if (sub === 'kiem') screen = <Checklist loan={loan} />
    else if (sub === 'kich-ban') screen = <Scenarios loan={loan} />
    else if (sub === 'lich-tra') screen = <ScheduleScreen loan={loan} />
    else if (sub === 'moc') screen = <MilestonesScreen loan={loan} />
    else if (sub === 'lai-moi') screen = <RateScreen loan={loan} />
    else if (sub === 'so-sanh') screen = <CompareScreen loan={loan} />
    else if (sub === 'suc-khoe') screen = <HealthScreen loan={loan} />
    else if (sub === 'lich-su') screen = <HistoryScreen loan={loan} />
    else if (sub === 'da-tra') screen = <PaymentsScreen loan={loan} />
    else if (sub === 'tra-them') screen = <WhatIfScreen loan={loan} />
    else if (sub === 'bao-cao') screen = <ReportScreen loan={loan} />
    else if (sub === 'thang-nay') screen = <CheckInScreen loan={loan} />
    else screen = <NotFound />
  } else screen = <NotFound />

  return (
    <Ctx.Provider value={store}>
      <main className="page" key={route}>
        <OfflineBar />
        {screen}
      </main>
      {undo && (
        <div className="undo" role="status">
          <span>{undo.label}</span>
          <button
            onClick={() => {
              setData(undo.snapshot)
              setUndo(null)
            }}
          >
            Undo
          </button>
        </div>
      )}
      <Tabs route={route} />
    </Ctx.Provider>
  )
}

/** Đường dẫn #/mau: thêm dữ liệu mẫu rồi về tổng quan, để chia sẻ bản demo.
 * Các màn có dữ liệu mẫu viết bằng tiếng Anh, nên menu cũng theo tiếng Anh; trang đầu vẫn mặc định tiếng Việt. */
function LoadSamples() {
  const { loadSamples } = useStore()
  useEffect(() => {
    suggestLang('en')
    loadSamples()
    window.location.replace('#/')
  }, [loadSamples])
  return null
}

function NotFound() {
  return (
    <div className="hero">
      <h1>Page not found</h1>
      <p className="lead">This loan or offer may have been deleted, or the link was opened on another device. Floaty data only lives on the device where you entered it.</p>
      <a className="btn" href="#/">
        Back to overview
      </a>
    </div>
  )
}
