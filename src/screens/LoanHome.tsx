import { useState } from 'react'
import { useStore } from '../App'
import { addMonths, fmtVN } from '../domain/dates'
import { periodsDue, promoMonths } from '../domain/calc'
import { bankBalanceCheck, bankBalanceNote, loanNow, paidAssumption, paidStatus, planningFloatRate } from '../domain/forecast'
import { ACTION_TAG, loanActions } from '../domain/actions'
import { SAMPLE_NOTE } from '../domain/samples'
import { STATE_LABEL, canSchedule, checklistItems, loanState, FIELD_BY_KEY, FIELDS, SOURCE_NAME } from '../domain/fields'
import { valueText } from '../domain/history'
import { milestones } from '../domain/milestones'
import { money, pct } from '../domain/format'
import type { Loan } from '../domain/types'
import { Estimate, LevelPill, Mascot, Top } from '../ui/parts'

export function LoanHome({ loan }: { loan: Loan }) {
  const { today, remove, withUndo } = useStore()
  const acts = loanActions(loan, today)
  const setSettled = (v: boolean) =>
    withUndo(v ? 'Đã đánh dấu tất toán' : 'Đã bỏ đánh dấu tất toán', (d) => ({ ...d, loans: d.loans.map((l) => (l.id === loan.id ? { ...l, settled: v } : l)) }))
  const [confirmDel, setConfirmDel] = useState(false)
  const s = loanState(loan, today)
  const items = checklistItems(loan)
  const clear = items.filter((f) => loan.fields[f.key] === 'confirmed').length
  const gaps = items.filter((f) => loan.fields[f.key] !== 'confirmed')
  // Lãi dùng để nói về giai đoạn sau ưu đãi: lãi hiện tại, hoặc mức bạn đã ghi cho ngày sắp tới.
  const fr = planningFloatRate(loan, today)
  const ok = canSchedule(loan)
  const now = ok ? loanNow(loan, today) : null
  const rows = now?.rows ?? []
  const due = ok ? periodsDue(loan, today) : 0
  const nextRow = rows[due] && !now?.unknown.has(rows[due].k) ? rows[due] : undefined
  const promoEnd = addMonths(loan.disbursedOn, promoMonths(loan))
  const firstFloat = rows.find((r) => r.phase === 'float' && !now?.unknown.has(r.k))
  const nextMs = milestones(loan, 1, today).find((m) => m.kind !== 'end')
  const base = `#/vay/${loan.id}`
  const bb = bankBalanceCheck(loan, today)
  const missingMin = (['principal', 'termMonths', 'promo', 'method'] as const).filter((k) => loan.fields[k] !== 'confirmed')

  return (
    <>
      <Top back="#/" where={loan.isSample ? 'Khoản vay mẫu' : 'Khoản vay'} />
      <h1>{loan.name}</h1>
      {loan.isSample && SAMPLE_NOTE[loan.id] && (
        <details className="card" style={{ background: 'var(--sky-s)', boxShadow: 'none' }}>
          <summary style={{ fontWeight: 900, cursor: 'pointer' }}>Khoản vay mẫu này lấy từ đâu?</summary>
          <p className="hint">{SAMPLE_NOTE[loan.id]}</p>
        </details>
      )}

      <section className={`big s-${s}`}>
        <span className="tag">{STATE_LABEL[s]}</span>
        {s === 'draft' && (
          <>
            <h3>Còn thiếu vài con số</h3>
            <p>Floaty cần thêm {missingMin.map((k) => FIELD_BY_KEY[k].label.toLowerCase()).join(', ')} để bắt đầu tính.</p>
          </>
        )}
        {(s === 'promo' || s === 'unsigned') && ok && (
          <>
            <h3>{s === 'promo' ? `Hết ưu đãi ngày ${fmtVN(promoEnd)}` : `Ưu đãi ${promoMonths(loan)} tháng đầu`}</h3>
            {firstFloat && fr ? (
              <>
                <p className="num">
                  {money(firstFloat.payment)}
                  <small>tháng đầu sau ưu đãi, ước tính</small>
                </p>
                <p>
                  Tính với lãi sau ưu đãi {pct(fr.rate)} ({fr.source === 'formula' ? 'tính theo công thức trong hợp đồng' : fr.fromOffer ? 'mức ngân hàng chào khi bạn so gói vay' : `mức bạn đã ghi, áp dụng từ ${fmtVN(fr.effectiveOn!)}`}). Bây giờ bạn trả khoảng{' '}
                  {nextRow ? money(nextRow.payment) : '—'} mỗi kỳ.
                </p>
              </>
            ) : (
              <p>Khi có lãi cơ sở và biên độ trong hợp đồng, Floaty tính được tiền trả sau ưu đãi. Chưa có thì bạn thử vài mức lãi ở mục “Thử lãi lên xuống”.</p>
            )}
          </>
        )}
        {s === 'floating' && ok && (
          <>
            <h3>{fr ? `Lãi hiện tại: ${pct(fr.rate)}` : 'Đã hết ưu đãi'}</h3>
            {nextRow && fr && (
              <p className="num">
                {money(nextRow.payment)}
                <small>kỳ tới, {fmtVN(nextRow.date)}, ước tính</small>
              </p>
            )}
            <p>{fr?.source === 'log' ? (fr.fromOffer ? 'Đây là mức ngân hàng chào lúc bạn chọn gói vay. Khi nhận thông báo lãi thật, bạn ghi lại để Floaty tính đúng hơn.' : 'Theo mức lãi bạn ghi gần nhất.') : fr ? 'Tính theo công thức trong hợp đồng. Khi ngân hàng báo lãi mới, bạn ghi lại để so.' : 'Khi ngân hàng báo lãi mới, bạn ghi lại để Floaty tính tiếp.'}</p>
          </>
        )}
        {s === 'settled' && <h3>Khoản vay đã tất toán</h3>}
        {s === 'draft' && (
          <div style={{ position: 'absolute', right: -8, bottom: -14 }}>
            <Mascot size={92} mood="think" />
          </div>
        )}
      </section>

      {now && (s === 'promo' || s === 'floating') && (
        <section className="card status-strip" aria-label="Tình hình khoản vay">
          <div className="kv2">
            <span>
              <small>Dư nợ theo lịch</small>
              <b>{money(now.balance)}</b>
            </span>
            <span>
              <small>Kỳ trả tới{nextRow ? `, ${fmtVN(nextRow.date)}` : ''}</small>
              <b>{nextRow ? money(nextRow.payment) : 'Chưa biết'}</b>
            </span>
          </div>
          <p className="hint" style={{ margin: '8px 0 0' }}>
            {paidAssumption(paidStatus(loan, today))}{' '}
            <a className="link" href={`${base}/da-tra`}>
              {loan.payments.length ? 'Xem các lần trả' : 'Ghi lần trả'}
            </a>
          </p>
          {bb && (
            <p className={bb.off ? 'warn-box' : 'hint'} style={{ margin: '8px 0 0' }}>
              {bankBalanceNote(bb)}
            </p>
          )}
        </section>
      )}

      {s === 'draft' && (
        <a className="btn" href={`${base}/nhap/0`}>
          Nhập tiếp
        </a>
      )}

      {acts.length > 0 && s !== 'draft' && (
        <div className="list" style={{ marginBottom: 12 }}>
          {acts.slice(0, 3).map((a) => (
            <a key={a.id} className="li" href={a.cta.href}>
              <span style={{ flex: 1 }}>
                <LevelPill level={a.level}>{ACTION_TAG[a.level]}</LevelPill>
                <b style={{ marginTop: 6 }}>{a.title}</b>
                <span className="go">{a.cta.label} →</span>
              </span>
            </a>
          ))}
        </div>
      )}

      {nextMs && s !== 'draft' && (
        <a className="row" href={`${base}/moc`} style={{ textDecoration: 'none' }}>
          <span className="date" style={{ background: 'var(--butter-s)' }}>
            <b>{nextMs.date.slice(8)}</b>
            <span>th {Number(nextMs.date.slice(5, 7))}</span>
          </span>
          <span>
            <b style={{ fontWeight: 900 }}>Mốc tới: {nextMs.title}</b>
            <small>{nextMs.detail}</small>
          </span>
        </a>
      )}

      <section className="grp" aria-labelledby="g-hieu">
        <h2 id="g-hieu">1. Hiểu khoản vay</h2>
        <p className="hint">Hợp đồng nói gì, khoản vay đang ổn tới đâu.</p>
        <div className="grid2">
        <a className="tile" href={`${base}/bao-cao`}>
          <i aria-hidden="true" style={{ background: 'var(--sky-s)' }}>▤</i>
          <b>Tóm tắt khoản vay</b>
          <span>Điểm chính, in hoặc lưu PDF</span>
        </a>
        <a className="tile" href={`${base}/kiem`}>
          <i aria-hidden="true" style={{ background: 'var(--butter-s)' }}>✓</i>
          <b>Kiểm hợp đồng</b>
          <span>
            {clear}/{items.length} điều khoản đã rõ{gaps.length ? `, ${gaps.length} điều cần hỏi lại` : ''}
          </span>
        </a>
        <a className="tile" href={`${base}/suc-khoe`}>
          <i aria-hidden="true" style={{ background: 'var(--good-s)' }}>♥</i>
          <b>Sức khoẻ khoản vay</b>
          <span>Năm điều nên để mắt tới</span>
        </a>
        </div>
      </section>
      <section className="grp" aria-labelledby="g-theo-doi">
        <h2 id="g-theo-doi">2. Theo dõi hằng tháng</h2>
        <p className="hint">Kỳ trả, mốc quan trọng và những gì đã thay đổi.</p>
        <div className="grid2">
        {(s === 'promo' || s === 'floating') && (
          <a className="tile" href={`${base}/thang-nay`}>
            <i aria-hidden="true" style={{ background: 'var(--butter-s)' }}>✓</i>
            <b>Kiểm tra tháng này</b>
            <span>{loan.lastCheckIn ? `Lần trước ${fmtVN(loan.lastCheckIn)}` : 'Lãi, lần trả, dư nợ'}</span>
          </a>
        )}
        <a className="tile" href={`${base}/da-tra`}>
          <i aria-hidden="true" style={{ background: 'var(--sage-s)' }}>₫</i>
          <b>Các lần trả</b>
          <span>{loan.payments.length ? `${loan.payments.length} lần đã ghi` : 'Ghi lại sau mỗi lần trả'}</span>
        </a>
        <a className="tile" href={`${base}/lich-tra`}>
          <i aria-hidden="true" style={{ background: 'var(--bg)' }}>≡</i>
          <b>Lịch trả nợ</b>
          <span>Từng kỳ, từng đồng</span>
        </a>
        <a className="tile" href={`${base}/moc`}>
          <i aria-hidden="true" style={{ background: 'var(--lilac-s)' }}>◷</i>
          <b>Mốc và nhắc</b>
          <span>Thêm vào lịch điện thoại</span>
        </a>
        <a className="tile" href={`${base}/lai-moi`}>
          <i aria-hidden="true" style={{ background: 'var(--coral-s)' }}>%</i>
          <b>Lãi mới</b>
          <span>{loan.rateLog.length ? `${loan.rateLog.length} lần ghi` : 'Ghi khi ngân hàng báo đổi lãi'}</span>
        </a>
        <a className="tile" href={`${base}/lich-su`}>
          <i aria-hidden="true" style={{ background: 'var(--unk-s)' }}>↺</i>
          <b>Lịch sử sửa</b>
          <span>{loan.history.length ? `${loan.history.length} thay đổi` : 'Chưa có thay đổi'}</span>
        </a>
        </div>
      </section>
      <section className="grp" aria-labelledby="g-quyet-dinh">
        <h2 id="g-quyet-dinh">3. Thử trước khi quyết</h2>
        <p className="hint">Xem trước kết quả. Không có gì thay đổi thật cho tới khi bạn làm với ngân hàng.</p>
        <div className="grid2">
        <a className="tile" href={`${base}/kich-ban`}>
          <i aria-hidden="true" style={{ background: 'var(--sky-s)' }}>≈</i>
          <b>Thử lãi lên xuống</b>
          <span>Tiền trả mỗi tháng nếu lãi lên</span>
        </a>
        <a className="tile" href={`${base}/tra-them`}>
          <i aria-hidden="true" style={{ background: 'var(--butter-s)' }}>+</i>
          <b>Nếu trả thêm gốc</b>
          <span>Bớt bao nhiêu lãi, xong sớm bao lâu</span>
        </a>
        <a className="tile" href={`${base}/so-sanh`}>
          <i aria-hidden="true" style={{ background: 'var(--sage-s)' }}>⇄</i>
          <b>Giữ, trả bớt hay chuyển</b>
          <span>So ba cách, đã tính phí</span>
        </a>
        </div>
      </section>

      {s !== 'draft' && (
        <details className="card srcs">
          <summary>Các con số này lấy từ đâu?</summary>
          <dl>
            {FIELDS.filter((f) => f.group !== 'you' && loan.fields[f.key] === 'confirmed').map((f) => (
              <div key={f.key}>
                <dt>{f.label}</dt>
                <dd>
                  {valueText(loan, f.key)} <span className="srcname">{loan.isSample ? 'Số mẫu, xem nguồn ở đầu trang' : loan.sources[f.key] ? SOURCE_NAME[loan.sources[f.key]!] : 'Bạn tự nhập'}</span>
                </dd>
              </div>
            ))}
            {loan.upfrontFees != null && (
              <div>
                <dt>Chi phí một lần</dt>
                <dd>{money(loan.upfrontFees)}</dd>
              </div>
            )}
          </dl>
          {gaps.length > 0 && <p className="hint">Bạn chưa kiểm: {gaps.map((f) => f.label.toLowerCase()).join(', ')}. Hãy đối chiếu với hợp đồng trước khi dựa vào kết quả.</p>}
          <p className="hint">Tiền trả mỗi kỳ, dư nợ và tổng lãi trong app là số Floaty ước tính từ các ô trên, không phải số ngân hàng xác nhận.</p>
        </details>
      )}

      <a className="btn sec" href={`${base}/nhap/0`}>
        Sửa thông tin khoản vay
      </a>
      {s !== 'draft' && s !== 'settled' && (
        <button className="btn sec" onClick={() => setSettled(true)}>
          Đánh dấu đã tất toán
        </button>
      )}
      {s === 'settled' && (
        <button className="btn sec" onClick={() => setSettled(false)}>
          Bỏ đánh dấu tất toán
        </button>
      )}
      {!confirmDel ? (
        <button className="link" style={{ margin: '18px 4px 0', color: 'var(--mute)' }} onClick={() => setConfirmDel(true)}>
          Xoá khoản vay này khỏi máy
        </button>
      ) : (
        <div className="warn-box">
          <b>Xoá “{loan.name}”?</b>
          <p>Sau khi xoá, bạn có 8 giây để hoàn tác.</p>
          <div className="acts">
            <button
              className="chip on"
              onClick={() => {
                remove(loan.id)
                window.location.hash = '#/'
              }}
            >
              Xoá
            </button>
            <button className="chip" onClick={() => setConfirmDel(false)}>
              Giữ lại
            </button>
          </div>
        </div>
      )}
      <Estimate />
    </>
  )
}
