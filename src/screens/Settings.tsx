import { useState } from 'react'
import { useStore } from '../App'
import { parseImport } from '../domain/store'
import { Top, download, useToast } from '../ui/parts'

export function Settings() {
  const { loans, replaceAll } = useStore()
  const [toast, say] = useToast()
  const [sure, setSure] = useState(false)
  return (
    <>
      <Top where="Dữ liệu" />
      <h1>Dữ liệu của bạn</h1>
      <div className="card">
        <b style={{ fontWeight: 900 }}>Nằm ở đâu</b>
        <p style={{ fontSize: 14.5, color: 'var(--ink2)' }}>
          Mọi khoản vay chỉ lưu trong trình duyệt trên máy này. Floaty không có tài khoản và không có máy chủ lưu dữ liệu. Xoá dữ liệu
          trình duyệt là mất, nên hãy xuất file nếu muốn giữ.
        </p>
      </div>
      <button
        className="btn sec"
        disabled={loans.length === 0}
        onClick={() => download('floaty-sao-luu.json', JSON.stringify({ version: 1, loans }, null, 2), 'application/json')}
      >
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
            if (!f) return
            const d = parseImport(await f.text())
            if (!d) return say('File này không đọc được')
            replaceAll(d)
            say(`Đã nhập ${d.loans.length} khoản vay`)
          }}
        />
      </label>
      {!sure ? (
        <button className="btn sec" style={{ color: 'var(--tomato-d)' }} onClick={() => setSure(true)}>
          Xoá tất cả dữ liệu
        </button>
      ) : (
        <div className="warn-box">
          <b>Xoá hết {loans.length} khoản vay trên máy này?</b>
          <p>Không khôi phục được.</p>
          <div className="acts">
            <button
              className="chip on"
              onClick={() => {
                replaceAll(null)
                setSure(false)
                say('Đã xoá tất cả')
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
      <p className="note">
        Floaty là công cụ ước tính, không phải tư vấn tài chính, không giới thiệu khoản vay và không nhận tiền từ ngân hàng nào. Các ví dụ
        mẫu dùng “Ngân hàng A” giả định.
      </p>
      {toast}
    </>
  )
}
