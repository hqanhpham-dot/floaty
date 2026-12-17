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
      <Top back="#/" where="Thêm khoản vay" />
      <h1>{!has ? 'Bạn đang ở bước nào?' : kind ? 'Bạn muốn nhập thế nào?' : 'Bạn vay để mua gì?'}</h1>
      <Top back="#/" where="Add a loan" />
      <h1>{!has ? 'Where are you in the process?' : kind ? 'How would you like to enter it?' : 'What is the loan for?'}</h1>
      {!has ? (
        <>
          <button className="loanrow" style={{ width: '100%', border: 0, textAlign: 'left', cursor: 'pointer' }} onClick={() => setHas(true)}>
            <span className="blob" style={{ background: 'var(--sage)' }} aria-hidden="true">
              ✓
            </span>
            <span>
              <b>Tôi đã có khoản vay</b>
              <span>Đã ký hoặc đã giải ngân. Floaty theo dõi kỳ trả, mốc hết ưu đãi và lãi mới.</span>
              <b>I already have a loan</b>
              <span>Signed or already disbursed. Floaty tracks your payments, promo end date and new rates.</span>
            </span>
          </button>
          <a className="loanrow" href="#/goi-vay">
            <span className="blob" style={{ background: 'var(--butter)' }} aria-hidden="true">
              ⇄
            </span>
            <span>
              <b>Tôi đang chuẩn bị vay</b>
              <span>Đặt vài gói vay ngân hàng chào cạnh nhau để so tiền trả mỗi tháng và cả kỳ.</span>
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
              <b>See AI read a sample contract</b>
              <span>A demo of the AI reading a contract. Real contract photos aren't accepted.</span>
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
          <p className="note">Mẹo: nhập nhanh trước để thấy ngay tiền trả khi hết ưu đãi, phần còn lại bổ sung sau.</p>
          <p className="note">Tip: use quick entry first to see your monthly payment right away, then add the rest.</p>
        </>
      )}
    </>
  )
}

/** Đọc ảnh hợp đồng mẫu thành base64 để gửi cho AI. Bản public chỉ nhận đúng hai ảnh mẫu (api/read.ts). */
async function sampleBase64(kind: LoanKind): Promise<string> {
  const buf = new Uint8Array(await (await fetch(SAMPLE_IMAGE[kind])).arrayBuffer())
  let bin = ''
  for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000))
  return btoa(bin)
}

export function PhotoRead({ kind }: { kind: LoanKind }) {
  const { today, upsert, setPhoto, track } = useStore()
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const online = useOnline()
  const slug = kind === 'car' ? 'xe' : 'nha'

  const finish = (raw: unknown) => {
    const base = blankLoan(kind, today)
    const { loan, count } = applyAi(base, raw)
    if (count === 0) {
      setBusy(false)
      setErr('The AI found no numbers this time. Try again, or use the prepared reading below.')
      return
    }
    upsert(loan)
    track('ai_fields_proposed', { loanId: loan.id, n: count })
    setPhoto(loan.id, SAMPLE_IMAGE[kind])
    window.location.hash = `#/vay/${loan.id}/nhap/0`
  }

  const usePrepared = () => {
    setBusy(true)
    setErr(null)
    setTimeout(() => finish(DEMO_RESULT[kind]), 600)
  }

  const onFile = async (f: File | undefined) => {
    if (!f) return
    if (!f.type.startsWith('image/')) {
      setErr('Floaty chỉ đọc được ảnh (JPG, PNG, WebP). File PDF thì chụp màn hình trang có con số rồi gửi ảnh.')
      return
    }
    if (f.size > 25 * 1024 * 1024) {
      setErr('Ảnh lớn hơn 25 MB. Bạn chụp lại hoặc cắt bớt rồi thử lại.')
  const readWithAi = async () => {
    if (!navigator.onLine) {
      setErr('You\'re offline, so the AI can\'t read the sample. Use the prepared reading below, or try again when you\'re online.')
      return
    }
    setBusy(true)
    setErr(null)
    try {
      const res = await fetch('/api/read', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ image: await sampleBase64(kind), mime: 'image/png', kind }),
      })
      if (!res.ok) {
        const e = ((await res.json().catch(() => ({}))) as { error?: string }).error
        setBusy(false)
        setErr(
          e === 'ai_quota'
            ? 'The AI has run out of free reads for now (per-minute or daily limit). Try again in a few minutes, or use the prepared reading below.'
            : res.status === 503
              ? 'AI reading isn\'t switched on right now. Use the prepared reading below.'
              : res.status === 429
                ? 'The AI has been asked several times in the last 10 minutes. Wait a few minutes, or use the prepared reading below.'
                : res.status === 504
                  ? 'The AI took too long, so Floaty stopped. Try again, or use the prepared reading below.'
                  : 'The AI hit an error and couldn\'t read the sample. Try again in a few minutes, or use the prepared reading below. Nothing has been saved.',
        )
        return
      }
      const body = (await res.json()) as { fields?: unknown }
      finish(body.fields)
    } catch {
      setBusy(false)
      setErr('The sample couldn\'t be sent. Check your connection and try again, or use the prepared reading below. Nothing has been saved.')
    }
  }

  if (busy)
    return (
      <div className="hero">
        <Mascot size={120} mood="think" />
        <div className="spinner" aria-hidden="true" />
        <h1>Đang đọc hợp đồng…</h1>
        <p className="lead">Thường mất 10–30 giây. Đọc xong, bạn kiểm lại từng ô trước khi Floaty tính.</p>
        <h1>Reading the sample contract…</h1>
        <p className="lead">This usually takes 10–30 seconds. Afterwards, you check each field before Floaty uses it.</p>
      </div>
    )

  return (
    <>
      <Top back="#/them" where={kind === 'car' ? 'Car loan' : 'Home loan'} />
      <h1>See how AI reads a contract</h1>
      <div className="card">
        <b style={{ fontWeight: 900 }}>Sample contracts only</b>
        <p style={{ fontSize: 14.5, color: 'var(--ink2)' }}>
          On this public demo, the AI reads only Floaty's own sample contract below. It doesn't accept photos of real contracts, because Floaty uses
          Google's free Gemini service, which lets Google use and review what is sent. To add your own loan, enter the numbers yourself.
        </p>
      </div>
      <img className="thumb" src={SAMPLE_IMAGE[kind]} alt={`Sample ${kind === 'car' ? 'car' : 'home'} loan contract written for Floaty`} style={{ maxHeight: 320 }} />
      <div className="card">
        <b style={{ fontWeight: 900 }}>What happens</b>
        <p style={{ fontSize: 14.5, color: 'var(--ink2)' }}>
          Floaty sends this sample image through its server to Google's Gemini API (servers outside Vietnam). The AI returns each number with the line
          it read it from. You check every field before Floaty uses it.
        </p>
      </div>
      <label className="check">
        <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
        <span>Tôi đã che thông tin cá nhân và đồng ý gửi ảnh để đọc.</span>
      </label>
      <label className="btn" style={{ opacity: agree ? 1 : 0.45, cursor: agree ? 'pointer' : 'not-allowed' }}>
        Chọn hoặc chụp ảnh
        <input className="sr" type="file" accept="image/*" capture="environment" disabled={!agree} onChange={(e) => onFile(e.target.files?.[0])} />
      </label>
      <button className="btn" onClick={readWithAi} disabled={!online} style={{ opacity: online ? 1 : 0.45 }}>
        Read the sample contract with AI
      </button>
      {err && (
        <p className="err" role="alert">
          {err}
        </p>
      )}
      <button className="btn sec" onClick={useSample}>
        Thử với hợp đồng mẫu
      <button className="btn sec" onClick={usePrepared}>
        Use the prepared reading
      </button>
      <p className="note">
        The prepared reading is the AI's answer saved in advance, so nothing is sent. The sample contract was written for Floaty and belongs to no bank.{' '}
        <a href={`#/them/nhanh/${slug}`}>Enter my own loan instead</a>
      </p>
    </>
  )
}
