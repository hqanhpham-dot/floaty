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
      {!has ? (
        <>
          <button className="loanrow" style={{ width: '100%', border: 0, textAlign: 'left', cursor: 'pointer' }} onClick={() => setHas(true)}>
            <span className="blob" style={{ background: 'var(--sage)' }} aria-hidden="true">
              ✓
            </span>
            <span>
              <b>Tôi đã có khoản vay</b>
              <span>Đã ký hoặc đã nhận tiền vay. Floaty giúp bạn theo dõi kỳ trả, ngày hết ưu đãi và lãi mới.</span>
            </span>
          </button>
          <a className="loanrow" href="#/goi-vay">
            <span className="blob" style={{ background: 'var(--butter)' }} aria-hidden="true">
              ⇄
            </span>
            <span>
              <b>Tôi đang chuẩn bị vay</b>
              <span>Đặt các gói vay ngân hàng chào cạnh nhau để so tiền trả mỗi tháng và tổng chi phí.</span>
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
              <b>Mua nhà</b>
              <span>Căn hộ, nhà đất. Thường vay 15–25 năm.</span>
            </span>
          </button>
          <button className="loanrow" style={{ width: '100%', border: 0, textAlign: 'left', cursor: 'pointer' }} onClick={() => setKind('car')}>
            <span className="blob" style={{ background: 'var(--sand)' }}>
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
          <a className="loanrow" href={`#/them/nhanh/${kind === 'car' ? 'xe' : 'nha'}`}>
            <span className="blob" style={{ background: 'var(--sky)', fontSize: 24 }}>⚡</span>
            <span>
              <b>Nhập nhanh</b>
              <span>6 con số chính trên một màn hình. Biên độ và phí bổ sung sau.</span>
            </span>
          </a>
          <button className="loanrow" style={{ width: '100%', border: 0, textAlign: 'left', cursor: 'pointer' }} onClick={manual}>
            <span className="blob" style={{ background: 'var(--lilac)', fontSize: 24 }}>✍️</span>
            <span>
              <b>Nhập đầy đủ</b>
              <span>Theo từng bước, khoảng 5 phút. Ô nào chưa biết thì để trống.</span>
            </span>
          </button>
          <button className="link" style={{ margin: '8px 4px' }} onClick={() => setKind(null)}>
            Chọn lại loại vay
          </button>
          <p className="note">Mẹo: nhập nhanh trước để thấy ngay tiền trả mỗi tháng, phần còn lại bổ sung sau.</p>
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
      setErr('AI không tìm thấy con số nào trên ảnh này. Bạn thử chụp rõ hơn, đủ sáng, hoặc tự nhập.')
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
      setErr('Floaty chỉ đọc được ảnh JPG, PNG hoặc WebP. Nếu bạn có file PDF, hãy chụp màn hình trang có con số rồi gửi ảnh đó.')
      return
    }
    if (f.size > 25 * 1024 * 1024) {
      setErr('Ảnh lớn hơn 25 MB nên chưa gửi được. Bạn cắt ảnh chỉ còn phần có con số rồi thử lại.')
      return
    }
    if (!navigator.onLine) {
      setErr('Máy đang không có mạng nên chưa đọc ảnh được. Bạn có thể tự nhập, hoặc đợi có mạng rồi thử lại.')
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
            ? 'AI đang hết lượt đọc miễn phí (giới hạn theo phút hoặc theo ngày). Bạn thử lại sau ít phút, hoặc tự nhập các ô. Chưa có gì được lưu.'
            : 'Hiện Floaty chưa bật tính năng đọc ảnh bằng AI. Bạn vẫn tự nhập được, hoặc xem thử với hợp đồng mẫu.',
        )
        return
      }
      if (!res.ok) {
        setBusy(false)
        setErr(
          res.status === 429
            ? 'Bạn đã gửi nhiều ảnh trong 10 phút qua. Đợi vài phút rồi thử lại, hoặc tự nhập các ô còn lại.'
            : res.status === 400 || res.status === 413
            ? 'Ảnh không đúng định dạng hoặc quá lớn. Bạn chụp lại rồi gửi ảnh JPG hoặc PNG.'
            : res.status === 504
              ? 'AI đọc quá lâu nên Floaty đã dừng. Bạn thử lại, hoặc cắt ảnh chỉ còn trang có con số.'
              : 'AI đang gặp lỗi nên chưa đọc được ảnh. Bạn thử lại sau ít phút, hoặc tự nhập. Chưa có gì được lưu.',
        )
        return
      }
      const body = (await res.json()) as { fields?: unknown }
      finish(body.fields, img.url)
    } catch {
      setBusy(false)
      setErr('Chưa gửi được ảnh. Bạn kiểm tra mạng rồi thử lại, hoặc tự nhập. Chưa có gì được lưu.')
    }
  }

  if (busy)
    return (
      <div className="hero">
        <Mascot size={120} mood="think" />
        <div className="spinner" aria-hidden="true" />
        <h1>Đang đọc hợp đồng…</h1>
        <p className="lead">Thường mất 10–30 giây. Đọc xong, bạn kiểm lại từng ô trước khi Floaty tính.</p>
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
        <p className="hint">Floaty chỉ cần các con số: tiền vay, lãi, biên độ, thời hạn vay, phí.</p>
      </div>
      <div className="card">
        <b style={{ fontWeight: 900 }}>Ảnh đi đâu</b>
        <p style={{ fontSize: 14.5, color: 'var(--ink2)' }}>
          Ảnh được gửi qua máy chủ của Floaty tới Gemini API của Google (máy chủ ở nước ngoài) để đọc chữ. Floaty không lưu ảnh và không
          ghi nội dung ảnh vào nhật ký. Google xử lý ảnh theo điều khoản Gemini API; với gói miễn phí, Google có thể dùng nội dung gửi lên để
          cải thiện sản phẩm. Các con số đọc được lưu trong trình duyệt trên máy này.
        </p>
      </div>
      <label className="check">
        <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
        <span>Tôi đã che thông tin cá nhân và đồng ý gửi ảnh để AI đọc.</span>
      </label>
      {!online && <p className="err">Đọc ảnh bằng AI cần mạng. Lúc này bạn tự nhập được, hoặc thử với hợp đồng mẫu.</p>}
      <label className="btn" style={{ opacity: agree && online ? 1 : 0.45, cursor: agree && online ? 'pointer' : 'not-allowed' }}>
        Chọn hoặc chụp ảnh
        <input className="sr" type="file" accept="image/*" capture="environment" disabled={!agree || !online} onChange={(e) => onFile(e.target.files?.[0])} />
      </label>
      {err && (
        <p className="err" role="alert">
          {err}
        </p>
      )}
      <button className="btn sec" onClick={useSample}>
        Thử với hợp đồng mẫu
      </button>
      <p className="note">Hợp đồng mẫu do Floaty tự soạn, không phải của ngân hàng nào. Kết quả đọc mẫu được chuẩn bị sẵn, không gửi ảnh đi đâu.</p>
    </>
  )
}
