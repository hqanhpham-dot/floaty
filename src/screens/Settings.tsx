import { useState } from 'react'
import { useStore } from '../App'
import { metrics } from '../domain/events'
import { beforeImport, blankProfile, dropBeforeImport, keepBeforeImport, readImport, type Saved } from '../domain/store'
import { fmtVN } from '../domain/dates'
import { Top, download, useToast } from '../ui/parts'

export function Settings() {
  const { loans, offers, profile, events, replaceAll, withUndo, resetSamples } = useStore()
  const [toast, say] = useToast()
  const [sure, setSure] = useState(false)
  const [importErr, setImportErr] = useState<string | null>(null)
  const [prev, setPrev] = useState(() => beforeImport())
  const hasSample = loans.some((l) => l.isSample) || offers.some((o) => o.isSample) || profile.isSample
  const empty = loans.length === 0 && offers.length === 0 && Object.values(profile).every((v) => v == null || typeof v !== 'number' || v === 6)
  const [now] = useState(() => new Date())
  const m = metrics(events, loans, now)
  const exportData = () => {
    const d: Saved = { version: 2, loans, offers, profile, events }
    try {
      download(`floaty-sao-luu-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(d, null, 2), 'application/json')
      say('Đã tạo file sao lưu')
    } catch {
      say('Trình duyệt này chưa cho tải file. Bạn thử trình duyệt khác.')
    }
  }

  return (
    <>
      <Top where="Dữ liệu" />
      <h1>Dữ liệu của bạn</h1>

      <div className="card">
        <b style={{ fontWeight: 900 }}>Lưu ở đâu</b>
        <ul className="tips">
          <li>Khoản vay, gói vay và thu chi lưu trong bộ nhớ của trình duyệt này, trên máy này. Floaty không có tài khoản và không có máy chủ lưu các số này.</li>
          <li>Bộ nhớ trình duyệt không được mã hoá. Ai dùng chung máy và trình duyệt này đều có thể mở Floaty và xem.</li>
          <li>Nếu bạn xoá dữ liệu trình duyệt hoặc dùng chế độ ẩn danh, dữ liệu sẽ mất. Hãy xuất file sao lưu để giữ lại hoặc chuyển sang máy khác.</li>
        </ul>
      </div>
      <div className="card">
        <b style={{ fontWeight: 900 }}>Khi dùng AI đọc hợp đồng</b>
        <ul className="tips">
          <li>Chỉ ảnh bạn chọn mới được gửi, qua máy chủ của Floaty tới Gemini API của Google (ở nước ngoài).</li>
          <li>Floaty không lưu ảnh và không ghi nội dung ảnh vào nhật ký. Google xử lý ảnh theo điều khoản Gemini API; với gói miễn phí, Google có thể dùng nội dung để cải thiện sản phẩm.</li>
          <li>Các con số AI đọc chỉ được dùng để tính sau khi bạn kiểm từng ô. Số bạn sửa lại được ghi trong lịch sử sửa của khoản vay.</li>
        </ul>
      </div>

      <section className="sec">
        <h2>Sao lưu</h2>
        <button className="btn sec" disabled={empty} onClick={exportData}>
          Xuất file sao lưu
        </button>
        <label className="btn sec" style={{ cursor: 'pointer' }}>
          Nhập file sao lưu
          <input
            className="sr"
            type="file"
            accept="application/json,.json"
            onChange={async (e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (!f) return
              setImportErr(null)
              const r = readImport(await f.text())
              if (!r.ok) {
                setImportErr(
                  r.reason === 'format'
                    ? 'Floaty không đọc được file này. Hãy chọn file .json mà Floaty đã xuất ra. File đã sửa tay hoặc của ứng dụng khác thường không nhập được. Dữ liệu hiện tại của bạn vẫn giữ nguyên.'
                    : `File có số không dùng được, nên Floaty chưa nhập: ${r.problems.slice(0, 4).join('; ')}${r.problems.length > 4 ? '…' : ''}. Dữ liệu hiện tại của bạn vẫn giữ nguyên.`,
                )
                return
              }
              keepBeforeImport({ version: 2, loans, offers, profile, events })
              setPrev(beforeImport())
              replaceAll(r.data, `Đã nhập ${r.data.loans.length} khoản vay, ${r.data.offers.length} gói vay`)
            }}
          />
        </label>
        {importErr && <p className="err">{importErr}</p>}
        <p className="hint">Nhập file sẽ thay toàn bộ dữ liệu đang có. Floaty giữ lại một bản dữ liệu cũ để bạn lấy lại nếu nhập nhầm.</p>
        {prev && (
          <div className="li" style={{ marginTop: 8 }}>
            <span style={{ flex: 1 }}>
              <b>Dữ liệu trước lần nhập ngày {fmtVN(prev.at.slice(0, 10))}</b>
              <p>{prev.data.loans.length} khoản vay, {prev.data.offers.length} gói vay. Lấy lại sẽ thay dữ liệu đang có.</p>
            </span>
            <button
              className="link"
              onClick={() => {
                replaceAll(prev.data, 'Đã lấy lại dữ liệu trước lần nhập')
                dropBeforeImport()
                setPrev(null)
              }}
            >
              Lấy lại
            </button>
          </div>
        )}
      </section>

      <section className="sec">
        <h2>Xoá dữ liệu</h2>
        {hasSample && (
          <button
            className="btn sec"
            onClick={() =>
              withUndo('Đã xoá dữ liệu mẫu', (d) => ({
                ...d,
                loans: d.loans.filter((l) => !l.isSample),
                offers: d.offers.filter((o) => !o.isSample),
                profile: d.profile.isSample ? blankProfile() : d.profile,
              }))
            }
          >
            Xoá dữ liệu mẫu
          </button>
        )}
        {hasSample && (
          <button className="btn sec" onClick={resetSamples}>
            Đặt lại dữ liệu mẫu như ban đầu
          </button>
        )}
        {!sure ? (
          <button className="btn sec" style={{ color: 'var(--tomato-d)' }} disabled={empty && events.length === 0} onClick={() => setSure(true)}>
            Xoá toàn bộ dữ liệu trên máy này
          </button>
        ) : (
          <div className="warn-box">
            <b>Xoá hết {loans.length} khoản vay, {offers.length} gói vay, thu chi và số đo sử dụng?</b>
            <p>Bạn có 8 giây để hoàn tác. Sau đó không khôi phục được, trừ khi bạn có file sao lưu.</p>
            <div className="acts">
              <button
                className="chip on"
                onClick={() => {
                  replaceAll(null, 'Đã xoá toàn bộ dữ liệu')
                  setPrev(null)
                  setSure(false)
                }}
              >
                Xoá hết
              </button>
              <button className="chip" onClick={() => setSure(false)}>
                Thôi
              </button>
            </div>
          </div>
        )}
        <p className="hint">Muốn xoá một khoản vay, bạn mở khoản vay đó và kéo xuống cuối trang.</p>
      </section>

      <InstallHelp />

      <p className="hint">
        <a href="#/ve-floaty">Floaty làm gì, không làm gì, và tính số thế nào</a>
      </p>

      <section className="sec">
        <h2>Số đo sử dụng</h2>
        <p className="hint" style={{ marginTop: 0 }}>
          Floaty đếm một số thao tác để biết sản phẩm có giúp được bạn không. Chỉ lưu trên máy này, không gửi đi đâu, không chứa số tiền hay nội dung hợp đồng.
        </p>
        <table className="ctable" style={{ marginTop: 10 }}>
          <tbody>
            <tr><td>Đã nhập đủ 3 ô tối thiểu (khoản vay thật)</td><td>{m.setupMin}/{m.loans}</td></tr>
            <tr><td>Đã kiểm đủ mọi điều khoản</td><td>{m.setupFull}/{m.loans}</td></tr>
            <tr><td>Từ lần mở đầu tới lần đầu thấy kết quả</td><td>{m.ttfvMinutes == null ? '—' : `${m.ttfvMinutes} phút`}</td></tr>
            <tr><td>Lần xem kịch bản lãi</td><td>{m.scenarioViews}</td></tr>
            <tr><td>Số ngày mở Floaty trong 30 ngày</td><td>{m.activeDays30}</td></tr>
            <tr><td>Lần tải lịch nhắc</td><td>{m.reminderDownloads}</td></tr>
            <tr><td>Ô AI đề xuất / ô bạn phải sửa</td><td>{m.aiProposed} / {m.aiCorrected}{m.aiCorrectionRate != null && ` (${Math.round(m.aiCorrectionRate * 100)}%)`}</td></tr>
            <tr><td>Việc quản lý khoản vay trong tháng này</td><td>{m.valuableThisMonth}</td></tr>
          </tbody>
        </table>
        <button className="link" style={{ margin: '12px 4px' }} disabled={events.length === 0} onClick={() => withUndo('Đã xoá số đo sử dụng', (d) => ({ ...d, events: [] }))}>
          Xoá số đo sử dụng
        </button>
      </section>

      <p className="note">
        Floaty là công cụ ước tính, không phải tư vấn tài chính, không giới thiệu khoản vay và không nhận tiền từ ngân hàng nào. Khoản vay và gói vay mẫu dựng từ
        tin báo năm 2026, có ghi nguồn.
      </p>
      {toast}
    </>
  )
}

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }
let deferred: InstallEvent | null = null
if (typeof window !== 'undefined')
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    deferred = e as InstallEvent
  })

function InstallHelp() {
  const [canPrompt, setCanPrompt] = useState(() => deferred != null)
  const installed = typeof window !== 'undefined' && window.matchMedia?.('(display-mode: standalone)').matches
  return (
    <section className="sec">
      <h2>Cài Floaty lên điện thoại</h2>
      {installed ? (
        <p className="hint" style={{ marginTop: 0 }}>Bạn đang dùng Floaty như một ứng dụng đã cài.</p>
      ) : (
        <>
          {canPrompt && (
            <button
              className="btn sec"
              onClick={async () => {
                await deferred?.prompt()
                deferred = null
                setCanPrompt(false)
              }}
            >
              Cài Floaty
            </button>
          )}
          <ul className="tips">
            <li>Android (Chrome): bấm nút ⋮ ở góc trên, chọn “Thêm vào màn hình chính” hoặc “Cài đặt ứng dụng”.</li>
            <li>iPhone (Safari): bấm nút Chia sẻ, chọn “Thêm vào MH chính”.</li>
          </ul>
        </>
      )}
      <p className="hint">
        Sau khi cài, Floaty mở được cả khi không có mạng. Đọc ảnh hợp đồng bằng AI vẫn cần mạng. Floaty không gửi thông báo đẩy và không kết nối ngân hàng.
      </p>
      <p className="hint">
        Trên iPhone, Floaty cài trên màn hình chính có bộ nhớ riêng, tách khỏi Safari. Nếu bạn đã nhập khoản vay trong Safari, hãy xuất file sao lưu ở trên rồi nhập
        lại trong Floaty vừa cài.
      </p>
    </section>
  )
}
