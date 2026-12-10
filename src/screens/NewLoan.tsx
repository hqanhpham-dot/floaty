import { useState } from 'react'
import { useStore } from '../App'
import { applyAi, DEMO_RESULT, SAMPLE_IMAGE } from '../domain/aiRead'
import { blankLoan } from '../domain/store'
import type { LoanKind } from '../domain/types'
import { Mascot, Top } from '../ui/parts'
import { KindIcon } from './Home'

export function NewLoan() {
  const { today, upsert } = useStore()
  const [kind, setKind] = useState<LoanKind | null>(null)

  const manual = () => {
    if (!kind) return
    const l = blankLoan(kind, today)
    upsert(l)
    window.location.hash = `#/vay/${l.id}/nhap/0`
  }

  return (
    <>
      <Top back="#/" where="Thêm khoản vay" />
      <h1>{kind ? 'Bạn muốn nhập thế nào?' : 'Bạn vay để mua gì?'}</h1>
      {!kind ? (
        <>
          <button className="loanrow" style={{ width: '100%', border: 0, textAlign: 'left', cursor: 'pointer' }} onClick={() => setKind('home')}>
            <span className="blob" style={{ background: 'var(--sky)' }}>
              <KindIcon kind="home" />
            </span>
            <span>
              <b>Mua nhà</b>
              <span>Căn hộ, nhà đất. Thường vay 15–25 năm.</span>
            </span>
          </button>
          <button className="loanrow" style={{ width: '100%', border: 0, textAlign: 'left', cursor: 'pointer' }} onClick={() => setKind('car')}>
            <span className="blob" style={{ background: 'var(--coral)' }}>
              <KindIcon kind="car" />
            </span>
            <span>
              <b>Mua xe</b>
              <span>Ô tô. Thường vay 5–8 năm, hay kèm điều kiện bảo hiểm.</span>
            </span>
          </button>
        </>
      ) : (
        <>
          <a className="loanrow" href={`#/them/anh/${kind === 'car' ? 'xe' : 'nha'}`}>
            <span className="blob" style={{ background: 'var(--butter)', fontSize: 24 }}>📷</span>
            <span>
              <b>Chụp hợp đồng hoặc bảng đề nghị vay</b>
              <span>AI đọc ra các con số, bạn kiểm lại từng ô.</span>
            </span>
          </a>
          <button className="loanrow" style={{ width: '100%', border: 0, textAlign: 'left', cursor: 'pointer' }} onClick={manual}>
            <span className="blob" style={{ background: 'var(--lilac)', fontSize: 24 }}>✍️</span>
            <span>
              <b>Tự nhập</b>
              <span>Khoảng 5 phút. Ô nào chưa biết có thể để trống.</span>
            </span>
          </button>
          <button className="link" style={{ margin: '8px 4px' }} onClick={() => setKind(null)}>
            Chọn lại loại vay
          </button>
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
  const { today, upsert, setPhoto } = useStore()
  const [agree, setAgree] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  const finish = (raw: unknown, imgUrl: string) => {
    const base = blankLoan(kind, today)
    const { loan, count } = applyAi(base, raw)
    if (count === 0) {
      setBusy(false)
      setErr('AI không đọc được con số nào trên ảnh này. Bạn thử ảnh rõ hơn, hoặc tự nhập.')
      return
    }
    upsert(loan)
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
        setBusy(false)
        setErr('Bản này chưa bật đọc ảnh bằng AI. Bạn có thể thử với hợp đồng mẫu, hoặc tự nhập.')
        return
      }
      if (!res.ok) throw new Error(String(res.status))
      const body = (await res.json()) as { fields?: unknown }
      finish(body.fields, img.url)
    } catch {
      setBusy(false)
      setErr('Chưa đọc được ảnh. Bạn kiểm tra mạng rồi thử lại, hoặc tự nhập.')
    }
  }

  if (busy)
    return (
      <div className="hero">
        <Mascot size={120} mood="think" />
        <div className="spinner" aria-hidden="true" />
        <h1>Đang đọc hợp đồng…</h1>
        <p className="lead">Thường mất vài giây. Đọc xong, bạn sẽ kiểm từng ô.</p>
      </div>
    )

  return (
    <>
      <Top back="#/them" where={kind === 'car' ? 'Vay mua xe' : 'Vay mua nhà'} />
      <h1>Trước khi chụp</h1>
      <div className="card">
        <b style={{ fontWeight: 900 }}>Che những thông tin này</b>
        <ul className="tips">
          <li>Họ tên, số CCCD, ngày sinh</li>
          <li>Số tài khoản, số hợp đồng</li>
          <li>Địa chỉ tài sản thế chấp, biển số xe</li>
        </ul>
        <p className="hint">Floaty chỉ cần các con số: tiền vay, lãi, biên độ, kỳ hạn, phí.</p>
      </div>
      <div className="card">
        <b style={{ fontWeight: 900 }}>Ảnh đi đâu</b>
        <p style={{ fontSize: 14.5, color: 'var(--ink2)' }}>
          Ảnh được gửi tới dịch vụ AI của Google (máy chủ ở nước ngoài) để đọc chữ, rồi bỏ đi. Floaty không lưu ảnh. Các con số đọc
          được chỉ lưu trên máy này.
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
      {err && <p className="err">{err}</p>}
      <button className="btn sec" onClick={useSample}>
        Thử với hợp đồng mẫu
      </button>
      <p className="note">Hợp đồng mẫu do Floaty tự soạn, không phải của ngân hàng nào. Kết quả đọc mẫu được chuẩn bị sẵn.</p>
    </>
  )
}
