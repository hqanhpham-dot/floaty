import { useState } from 'react'
import { useStore } from '../App'
import { applyAi, DEMO_RESULT, SAMPLE_IMAGE } from '../domain/aiRead'
import { blankLoan } from '../domain/store'
import type { LoanKind } from '../domain/types'
import { Mascot, Top, useOnline } from '../ui/parts'
import { KindIcon } from './Home'

export function NewLoan() {
  const { today, upsert } = useStore()
  const [kind, setKind] = useState<LoanKind | null>(null)
  const [has, setHas] = useState(false)

  const manual = () => {
    if (!kind) return
    const l = blankLoan(kind, today)
    upsert(l)
    window.location.hash = `#/vay/${l.id}/nhap/0`
  }

  return (
    <>
      <Top back="#/" where="Add a loan" />
      <h1>{!has ? 'Where are you in the process?' : kind ? 'How would you like to enter it?' : 'What is the loan for?'}</h1>
      {!has ? (
        <>
          <button className="loanrow" style={{ width: '100%', border: 0, textAlign: 'left', cursor: 'pointer' }} onClick={() => setHas(true)}>
            <span className="blob" style={{ background: 'var(--sage)' }} aria-hidden="true">
              ✓
            </span>
            <span>
              <b>I already have a loan</b>
              <span>Signed or already disbursed. Floaty tracks your payments, promo end date and new rates.</span>
            </span>
          </button>
          <a className="loanrow" href="#/goi-vay">
            <span className="blob" style={{ background: 'var(--butter)' }} aria-hidden="true">
              ⇄
            </span>
            <span>
              <b>I'm getting ready to borrow</b>
              <span>Put the offers banks give you side by side to compare monthly payments and total cost.</span>
            </span>
          </a>
        </>
      ) : !kind ? (
        <>
          <button className="loanrow" style={{ width: '100%', border: 0, textAlign: 'left', cursor: 'pointer' }} onClick={() => setKind('home')}>
            <span className="blob" style={{ background: 'var(--sky)' }}>
              <KindIcon kind="home" />
            </span>
            <span>
              <b>Home</b>
              <span>Apartment or house. Usually 15–25 years.</span>
            </span>
          </button>
          <button className="loanrow" style={{ width: '100%', border: 0, textAlign: 'left', cursor: 'pointer' }} onClick={() => setKind('car')}>
            <span className="blob" style={{ background: 'var(--sand)' }}>
              <KindIcon kind="car" />
            </span>
            <span>
              <b>Car</b>
              <span>Usually 5–8 years, often with insurance conditions.</span>
            </span>
          </button>
        </>
      ) : (
        <>
          <a className="loanrow" href={`#/them/anh/${kind === 'car' ? 'xe' : 'nha'}`}>
            <span className="blob" style={{ background: 'var(--butter)', fontSize: 24 }}>📷</span>
            <span>
              <b>Photograph the contract or loan offer</b>
              <span>The AI reads the numbers; you check each field.</span>
            </span>
          </a>
          <a className="loanrow" href={`#/them/nhanh/${kind === 'car' ? 'xe' : 'nha'}`}>
            <span className="blob" style={{ background: 'var(--sky)', fontSize: 24 }}>⚡</span>
            <span>
              <b>Quick entry</b>
              <span>6 key numbers on one screen. Add the margin and fees later.</span>
            </span>
          </a>
          <button className="loanrow" style={{ width: '100%', border: 0, textAlign: 'left', cursor: 'pointer' }} onClick={manual}>
            <span className="blob" style={{ background: 'var(--lilac)', fontSize: 24 }}>✍️</span>
            <span>
              <b>Full entry</b>
              <span>Step by step, about 5 minutes. Leave blank anything you don't know.</span>
            </span>
          </button>
          <button className="link" style={{ margin: '8px 4px' }} onClick={() => setKind(null)}>
            Choose a different loan type
          </button>
          <p className="note">Tip: use quick entry first to see your monthly payment right away, then add the rest.</p>
        </>
      )}
    </>
  )
}

/** Thu nhỏ ảnh trước khi gửi, để nhanh hơn và gửi ít dữ liệu hơn. */
async function shrink(file: File): Promise<{ data: string; mime: string; url: string }> {
  const url = URL.createObjectURL(file)
  const img = new Image()
  img.src = url
  await img.decode()
  const scale = Math.min(1, 1600 / Math.max(img.width, img.height))
  const c = document.createElement('canvas')
  c.width = Math.round(img.width * scale)
  c.height = Math.round(img.height * scale)
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
  const dataUrl = c.toDataURL('image/jpeg', 0.85)
  return { data: dataUrl.split(',')[1], mime: 'image/jpeg', url: dataUrl }
}

export function PhotoRead({ kind }: { kind: LoanKind }) {
  const { today, upsert, setPhoto, track } = useStore()
  const [agree, setAgree] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const online = useOnline()

  const finish = (raw: unknown, imgUrl: string) => {
    const base = blankLoan(kind, today)
    const { loan, count } = applyAi(base, raw)
    if (count === 0) {
      setBusy(false)
      setErr('The AI found no numbers in this photo. Try a sharper, well-lit photo, or enter them yourself.')
      return
    }
    upsert(loan)
    track('ai_fields_proposed', { loanId: loan.id, n: count })
    setPhoto(loan.id, imgUrl)
    window.location.hash = `#/vay/${loan.id}/nhap/0`
  }

  const useSample = () => {
    setBusy(true)
    setErr(null)
    setTimeout(() => finish(DEMO_RESULT[kind], SAMPLE_IMAGE[kind]), 1200)
  }

  const onFile = async (f: File | undefined) => {
    if (!f) return
    if (!f.type.startsWith('image/')) {
      setErr('Floaty can only read JPG, PNG or WebP images. If you have a PDF, take a screenshot of the page with the numbers and send that.')
      return
    }
    if (f.size > 25 * 1024 * 1024) {
      setErr('The image is over 25 MB, so it can\'t be sent. Crop it to the part with the numbers and try again.')
      return
    }
    if (!navigator.onLine) {
      setErr('You\'re offline, so the photo can\'t be read. Enter the numbers yourself, or try again when you\'re online.')
      return
    }
    setBusy(true)
    setErr(null)
    try {
      const img = await shrink(f)
      const res = await fetch('/api/read', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ image: img.data, mime: img.mime, kind }),
      })
      if (res.status === 503) {
        const e = ((await res.json().catch(() => ({}))) as { error?: string }).error
        setBusy(false)
        setErr(
          e === 'ai_quota'
            ? 'The AI has run out of free reads for now (per-minute or daily limit). Try again in a few minutes, or enter the fields yourself. Nothing has been saved.'
            : 'AI photo reading isn\'t switched on right now. You can still enter the numbers yourself, or try the sample contract.',
        )
        return
      }
      if (!res.ok) {
        setBusy(false)
        setErr(
          res.status === 429
            ? 'You\'ve sent several photos in the last 10 minutes. Wait a few minutes and try again, or enter the remaining fields yourself.'
            : res.status === 400 || res.status === 413
            ? 'The image is the wrong format or too large. Take it again and send a JPG or PNG.'
            : res.status === 504
              ? 'The AI took too long, so Floaty stopped. Try again, or crop the image to the page with the numbers.'
              : 'The AI hit an error and couldn\'t read the photo. Try again in a few minutes, or enter the numbers yourself. Nothing has been saved.',
        )
        return
      }
      const body = (await res.json()) as { fields?: unknown }
      finish(body.fields, img.url)
    } catch {
      setBusy(false)
      setErr('The photo couldn\'t be sent. Check your connection and try again, or enter the numbers yourself. Nothing has been saved.')
    }
  }

  if (busy)
    return (
      <div className="hero">
        <Mascot size={120} mood="think" />
        <div className="spinner" aria-hidden="true" />
        <h1>Reading your contract…</h1>
        <p className="lead">This usually takes 10–30 seconds. Afterwards, you check each field before Floaty uses it.</p>
      </div>
    )

  return (
    <>
      <Top back="#/them" where={kind === 'car' ? 'Car loan' : 'Home loan'} />
      <h1>Before you take the photo</h1>
      <div className="card">
        <b style={{ fontWeight: 900 }}>Cover this information</b>
        <ul className="tips">
          <li>Full name, ID number, date of birth</li>
          <li>Account number, contract number</li>
          <li>Collateral address, licence plate</li>
        </ul>
        <p className="hint">Floaty only needs the numbers: amount, rates, margin, term, fees.</p>
      </div>
      <div className="card">
        <b style={{ fontWeight: 900 }}>Where the photo goes</b>
        <p style={{ fontSize: 14.5, color: 'var(--ink2)' }}>
          The photo is sent through Floaty's server to Google's Gemini API (servers outside Vietnam) to read the text. Floaty doesn't store the photo or
          write its contents to logs. Google processes it under the Gemini API terms; on the free tier, Google may use submitted content to
          improve its products. The numbers read are saved in this browser on this device.
        </p>
      </div>
      <label className="check">
        <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
        <span>I have covered my personal details and agree to send the photo for the AI to read.</span>
      </label>
      {!online && <p className="err">Reading photos with AI needs a connection. For now you can enter the numbers yourself or try the sample contract.</p>}
      <label className="btn" style={{ opacity: agree && online ? 1 : 0.45, cursor: agree && online ? 'pointer' : 'not-allowed' }}>
        Choose or take a photo
        <input className="sr" type="file" accept="image/*" capture="environment" disabled={!agree || !online} onChange={(e) => onFile(e.target.files?.[0])} />
      </label>
      {err && (
        <p className="err" role="alert">
          {err}
        </p>
      )}
      <button className="btn sec" onClick={useSample}>
        Try the sample contract
      </button>
      <p className="note">The sample contract was written for Floaty and belongs to no bank. Its reading is prepared in advance; no photo is sent anywhere.</p>
    </>
  )
}
