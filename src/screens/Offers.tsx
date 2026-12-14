import { useEffect, useState, type ReactNode } from 'react'
import { useStore } from '../App'
import { compareOffers, hasFormula, missingFor, OFFER_LABEL, offerToLoan } from '../domain/offers'
import { dong, money, parseAmount, parseRate, pct } from '../domain/format'
import { blankOffer } from '../domain/store'
import { STRESS } from '../domain/health'
import type { LoanKind, Offer, OfferKey, OfferSource } from '../domain/types'
import { LevelPill, Term, Top } from '../ui/parts'

const SOURCE_LABEL: Record<OfferSource, string> = {
  contract: 'Hợp đồng',
  bank: 'Ngân hàng báo',
  self: 'Tự nhập',
  unknown: 'Chưa rõ',
}
const SOURCE_SHORT: Record<OfferSource, string> = { contract: 'HĐ', bank: 'NH', self: 'Tự', unknown: '?' }

export function OffersList() {
  const { offers, today, upsertOffer, loadSamples, removeOffer, loans } = useStore()
  const loansActive = loans.filter((l) => !l.settled)
  const add = () => {
    const o = blankOffer(today)
    upsertOffer(o)
    window.location.hash = `#/goi-vay/${o.id}`
  }
  return (
    <>
      <p className="hi">Trước khi ký</p>
      <h1>So các gói vay mới</h1>
      <p className="lead">
        Dành cho lúc bạn chưa ký, hoặc muốn xem các gói ngân hàng đang chào. Floaty tính tất cả theo cùng một cách, không chấm gói nào tốt hơn, chỉ cho bạn thấy mỗi gói lợi
        ở đâu, tốn ở đâu.
      </p>
      <div className="mode-note" role="note">
        <b>Đã có khoản vay và muốn giảm chi phí?</b>
        <p>
          Phần này không tính dư nợ hiện tại hay phí trả nợ trước hạn của khoản đang vay. Để so giữ nguyên, trả bớt gốc hay chuyển ngân hàng, mở khoản vay của bạn rồi chọn
          “Giữ, trả bớt hay chuyển”.
        </p>
        {loansActive.length > 0 && (
          <p>
            {loansActive.map((l, i) => (
              <span key={l.id}>
                {i > 0 ? ' · ' : ''}
                <a className="link" href={`#/vay/${l.id}/so-sanh`}>
                  {l.name}
                </a>
              </span>
            ))}
          </p>
        )}
      </div>
      {offers.length === 0 ? (
        <div className="list">
          <div className="li">
            <span>
              <b>Chưa có gói vay nào</b>
              <p>Bạn cần ít nhất 2 gói để so. Số liệu lấy từ bảng tư vấn hoặc bản hợp đồng nháp ngân hàng gửi.</p>
            </span>
          </div>
        </div>
      ) : (
        <div className="list">
          {offers.map((o) => {
            const miss = missingFor(o)
            return (
              <div key={o.id} className="li">
                <a href={`#/goi-vay/${o.id}`} style={{ flex: 1, textDecoration: 'none', color: 'inherit' }}>
                  <b>{o.bank.trim() || 'Gói chưa đặt tên'}</b>
                  <p>
                    {o.principal ? money(o.principal) : 'Chưa có số tiền'}
                    {o.sources.promo !== 'unknown' && ` · ưu đãi ${pct(o.promo[0].rate)} trong ${o.promo[0].months} tháng`}
                  </p>
                  {miss.length > 0 ? <LevelPill level="unknown">Còn thiếu {miss.length} số</LevelPill> : <LevelPill level="good">Đủ để so</LevelPill>}
                </a>
                <button className="link" onClick={() => removeOffer(o.id)} aria-label={`Xoá ${o.bank || 'gói vay'}`}>
                  Xoá
                </button>
              </div>
            )
          })}
        </div>
      )}
      <button className="btn" onClick={add}>
        Thêm gói vay
      </button>
      {offers.length >= 2 && (
        <a className="btn sec" href="#/goi-vay/so">
          So {offers.length} gói
        </a>
      )}
      {!offers.some((o) => o.isSample) && (
        <button className="btn sec" onClick={loadSamples}>
          Thử với hai gói mẫu
        </button>
      )}
      <p className="note">Hai gói mẫu lấy từ tin báo tháng 12/2026 (Dân Trí, Thương gia). Lãi có thể đã đổi, bạn hỏi lại ngân hàng trước khi quyết định.</p>
    </>
  )
}

function SourcePick({ value, onChange }: { value: OfferSource; onChange: (s: OfferSource) => void }) {
  return (
    <div className="src" role="group" aria-label="Nguồn số liệu">
      Số này lấy từ:
      {(['contract', 'bank', 'self', 'unknown'] as OfferSource[]).map((s) => (
        <button key={s} type="button" className={value === s ? 'on' : ''} aria-pressed={value === s} onClick={() => onChange(s)}>
          {SOURCE_LABEL[s]}
        </button>
      ))}
    </div>
  )
}

/** Ô số giữ chuỗi người dùng gõ, chỉ ghi khi đọc được. */
function NumIn({ init, parse, onValue, unit, label, placeholder }: { init: string; parse: (s: string) => number | null; onValue: (v: number | null) => void; unit?: string; label: string; placeholder?: string }) {
  const [t, setT] = useState(init)
  const v = parse(t)
  return (
    <div className="inrow">
      <input
        className="in sm"
        inputMode="decimal"
        aria-label={label}
        placeholder={placeholder}
        value={t}
        onChange={(e) => {
          setT(e.target.value)
          onValue(parse(e.target.value))
        }}
        aria-invalid={t !== '' && v == null}
      />
      {unit && <span className="unit">{unit}</span>}
    </div>
  )
}

const rs = (n: number | null) => (n == null ? '' : String(n).replace('.', ','))
const ns = (n: number) => (n ? n.toLocaleString('vi-VN') : '')
const rate = (s: string) => {
  const v = parseRate(s)
  return v != null && v >= 0 && v <= 40 ? v : null
}

export function OfferEdit({ offer }: { offer: Offer }) {
  const { upsertOffer, upsert, today, removeOffer } = useStore()
  const o = offer
  const set = (patch: Partial<Offer>, k?: OfferKey, src?: OfferSource) => {
    const sources = { ...o.sources }
    if (k) sources[k] = src ?? (o.sources[k] === 'unknown' ? 'self' : o.sources[k])
    upsertOffer({ ...o, ...patch, sources })
  }
  const row = (k: OfferKey, children: ReactNode, term?: string) => (
    <div className="card" key={k}>
      <span className="lbl">{term ? <Term k={term}>{OFFER_LABEL[k]}</Term> : OFFER_LABEL[k]}</span>
      {children}
      <SourcePick value={o.sources[k]} onChange={(s) => set({}, k, s)} />
    </div>
  )
  const miss = missingFor(o)

  const toLoan = (kind: LoanKind) => {
    const l = offerToLoan(o, kind, today)
    upsert(l)
    window.location.hash = `#/vay/${l.id}`
  }

  return (
    <>
      <Top back="#/goi-vay" where="Gói vay" />
      <h1>{o.bank.trim() || 'Gói vay mới'}</h1>
      <p className="lead">Ô nào chưa biết thì để “Chưa rõ”. Chọn nguồn để sau này nhớ con số lấy từ đâu.</p>
      {o.note && (
        <div className="warn-box" style={{ marginTop: 0, marginBottom: 12, background: 'var(--sky-s)' }}>
          <b>Số này lấy từ đâu</b>
          <p>{o.note}</p>
        </div>
      )}
      <div className="card">
        <label className="lbl" htmlFor="bank">Tên ngân hàng hoặc gói</label>
        <input id="bank" className="in sm" value={o.bank} onChange={(e) => set({ bank: e.target.value })} placeholder="Ví dụ: Ngân hàng X, gói nhà ở 2027" />
      </div>

      {row('principal', <>
        <NumIn label="Số tiền vay" init={ns(o.principal)} parse={(s) => { const v = parseAmount(s); return v != null && v >= 1e6 ? v : null }} onValue={(v) => v != null && set({ principal: v }, 'principal')} placeholder="1,5 tỷ" />
        {o.principal > 0 && <p className="hint">= {dong(o.principal)}</p>}
      </>)}
      {row('termMonths', <>
        <NumIn label="Thời hạn vay" init={o.termMonths ? String(o.termMonths / 12).replace('.', ',') : ''} parse={(s) => { const v = parseRate(s); return v != null && v > 0 && v <= 35 ? Math.round(v * 12) : null }} onValue={(v) => v != null && set({ termMonths: v }, 'termMonths')} unit="năm" />
      </>)}
      {row('method', <>
        <div className="seg">
          <button type="button" className={o.method === 'equal_principal' ? 'on' : ''} onClick={() => set({ method: 'equal_principal' }, 'method')}>
            Gốc đều
          </button>
          <button type="button" className={o.method === 'annuity' ? 'on' : ''} onClick={() => set({ method: 'annuity' }, 'method')}>
            Trả đều
          </button>
        </div>
      </>)}
      {row('promo', <>
        <div className="inrow">
          <NumIn label="Lãi ưu đãi" init={rs(o.sources.promo === 'unknown' && !o.promo[0].rate ? null : o.promo[0].rate)} parse={rate} onValue={(v) => v != null && set({ promo: [{ ...o.promo[0], rate: v }] }, 'promo')} unit="% trong" />
          <NumIn label="Số tháng ưu đãi" init={String(o.promo[0].months)} parse={(s) => (/^\d+$/.test(s) && Number(s) <= 120 ? Number(s) : null)} onValue={(v) => v != null && set({ promo: [{ ...o.promo[0], months: v }] }, 'promo')} unit="tháng" />
        </div>
      </>, 'lai-uu-dai')}
      {row('baseRate', <>
        <NumIn label="Lãi cơ sở" init={rs(o.baseRate || null)} parse={rate} onValue={(v) => v != null && set({ baseRate: v }, 'baseRate')} unit="%" />
      </>, 'lai-co-so')}
      {row('margin', <>
        <NumIn label="Biên độ" init={rs(o.margin || null)} parse={rate} onValue={(v) => v != null && set({ margin: v }, 'margin')} unit="điểm %" />
      </>, 'bien-do')}
      {row('afterRate', <>
        <NumIn label="Lãi sau ưu đãi ngân hàng báo" init={rs(o.afterRate)} parse={(s) => (s.trim() === '' ? null : rate(s))} onValue={(v) => set({ afterRate: v }, 'afterRate', v == null ? 'unknown' : undefined)} unit="%" placeholder="ví dụ 11,5" />
        <p className="hint">Điền ô này nếu ngân hàng chỉ nói “sau ưu đãi khoảng 11,5%” mà chưa tách lãi cơ sở và biên độ. Nếu có đủ lãi cơ sở và biên độ, Floaty dùng công thức thay cho con số này.</p>
      </>)}
      {row('floorRate', <>
        <NumIn label="Lãi sàn" init={rs(o.floorRate)} parse={(s) => (s.trim() === '' ? null : rate(s))} onValue={(v) => set({ floorRate: v }, 'floorRate')} unit="%" placeholder="để trống nếu không có" />
      </>, 'lai-san')}
      {row('prepayFees', <>
        {o.prepayFees.map((f, i) => (
          <div className="inrow" key={i} style={{ marginBottom: 6 }}>
            <span className="unit">Từ năm {f.fromYear}:</span>
            <NumIn
              label={`Phí từ năm ${f.fromYear}`}
              init={rs(f.pct)}
              parse={(s) => { const v = parseRate(s); return v != null && v >= 0 && v <= 10 ? v : null }}
              onValue={(v) => v != null && set({ prepayFees: o.prepayFees.map((x, j) => (j === i ? { ...x, pct: v } : x)) }, 'prepayFees')}
              unit="%"
            />
          </div>
        ))}
        <div className="acts">
          {o.prepayFees.length < 5 && (
            <button type="button" className="chip" onClick={() => set({ prepayFees: [...o.prepayFees, { fromYear: (o.prepayFees.at(-1)?.fromYear ?? 0) + 1, pct: 0 }] }, 'prepayFees')}>
              + Thêm mốc năm
            </button>
          )}
          {o.prepayFees.length > 1 && (
            <button type="button" className="chip" onClick={() => set({ prepayFees: o.prepayFees.slice(0, -1) }, 'prepayFees')}>
              Bớt mốc cuối
            </button>
          )}
        </div>
      </>, 'phi-tra-truoc')}
      {row('insurancePerYear', <>
        <NumIn label="Phí bảo hiểm mỗi năm" init={ns(o.insurancePerYear)} parse={(s) => (s.trim() === '0' ? 0 : parseAmount(s))} onValue={(v) => v != null && set({ insurancePerYear: v }, 'insurancePerYear')} placeholder="3 triệu, hoặc 0" />
      </>)}
      {row('upfrontFees', <>
        <NumIn label="Chi phí một lần" init={ns(o.upfrontFees)} parse={(s) => (s.trim() === '0' ? 0 : parseAmount(s))} onValue={(v) => v != null && set({ upfrontFees: v }, 'upfrontFees')} placeholder="4 triệu, hoặc 0" />
      </>)}

      {miss.length > 0 ? (
        <div className="warn-box">
          <b>Còn thiếu vài số để so</b>
          <p>{miss.join(', ')}.</p>
        </div>
      ) : (
        <div className="ok-box">
          <b>Gói này đủ số để so</b>
        </div>
      )}
      <a className="btn" href="#/goi-vay/so">
        Xem bảng so
      </a>
      <details className="card" style={{ marginTop: 16 }}>
        <summary style={{ fontWeight: 900, cursor: 'pointer' }}>Đã chọn gói này? Chuyển thành khoản vay để theo dõi tiếp</summary>
        <p className="hint">Các ô đã biết, kể cả lãi sau ưu đãi, bảo hiểm và chi phí một lần, được chép sang kèm nguồn. Khoản vay ở trạng thái “Chưa giải ngân” cho tới khi bạn nhập ngày giải ngân.</p>
        <div className="acts">
          <button className="chip" onClick={() => toLoan('home')}>
            Khoản vay mua nhà
          </button>
          <button className="chip" onClick={() => toLoan('car')}>
            Khoản vay mua xe
          </button>
        </div>
      </details>
      <button
        className="link"
        style={{ margin: '18px 4px' }}
        onClick={() => {
          removeOffer(o.id)
          window.location.hash = '#/goi-vay'
        }}
      >
        Xoá gói này
      </button>
    </>
  )
}

export function OffersCompare() {
  const { offers, track } = useStore()
  const c = compareOffers(offers, STRESS)
  useEffect(() => {
    if (c.ok) track('offers_compared', { n: offers.length })
    // chỉ ghi một lần khi mở màn hình
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (!c.ok)
    return (
      <>
        <Top back="#/goi-vay" where="So gói vay" />
        <h1>Còn thiếu vài số để so</h1>
        <div className="list">
          {c.missing.map((m) => (
            <div key={m.bank} className="li">
              <span>
                <b>{m.bank}</b>
                <p>Còn thiếu: {m.fields.join(', ')}.</p>
              </span>
            </div>
          ))}
        </div>
        <a className="btn" href="#/goi-vay">
          Bổ sung số liệu
        </a>
      </>
    )

  const R = c.results
  const nm = (o: Offer) => o.bank.trim() || 'Gói chưa đặt tên'
  const src = (o: Offer, k: OfferKey) => <sup className="srcmark" title={SOURCE_LABEL[o.sources[k]]}>{SOURCE_SHORT[o.sources[k]]}</sup>
  const rows: [string, (i: number) => ReactNode][] = [
    ['Lãi ưu đãi', (i) => <>{pct(R[i].offer.promo[0].rate)} · {R[i].offer.promo[0].months} th{src(R[i].offer, 'promo')}</>],
    ['Lãi sau ưu đãi', (i) => <>{pct(R[i].floatRate)}{src(R[i].offer, hasFormula(R[i].offer) ? 'margin' : 'afterRate')}</>],
    ['Trả tháng đầu', (i) => money(R[i].firstPayment)],
    ['Trả tháng đầu sau ưu đãi', (i) => (R[i].firstFloatPayment == null ? '—' : money(R[i].firstFloatPayment!))],
    ['Tiền lãi trong ưu đãi', (i) => money(R[i].promoInterest)],
    ['Tiền lãi sau ưu đãi', (i) => money(R[i].afterInterest)],
    ['Tổng tiền lãi', (i) => money(R[i].totalInterest)],
    ['Tổng phí', (i) => <>{money(R[i].fees)}{src(R[i].offer, 'upfrontFees')}</>],
    ['Tổng chi phí khoản vay (ước tính)', (i) => <b>{money(R[i].totalCost)}</b>],
    [`Nếu lãi tăng thêm ${STRESS} điểm: tháng đầu sau ưu đãi`, (i) => (R[i].stress.firstFloatPayment == null ? '—' : money(R[i].stress.firstFloatPayment!))],
    [`Nếu lãi tăng thêm ${STRESS} điểm: tổng chi phí`, (i) => money(R[i].stress.totalCost)],
  ]

  return (
    <>
      <Top back="#/goi-vay" where="So gói vay" />
      <h1>Mỗi gói lợi ở đâu, tốn ở đâu</h1>
      {c.warnings.map((w) => (
        <div key={w} className="warn-box" style={{ marginTop: 0, marginBottom: 12 }}>
          <p style={{ margin: 0 }}>{w}</p>
        </div>
      ))}
      <div style={{ overflowX: 'auto' }}>
        <table className="ctable">
          <thead>
            <tr>
              <th></th>
              {R.map((r) => (
                <th key={r.offer.id}>{nm(r.offer)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, f]) => (
              <tr key={label}>
                <td>{label}</td>
                {R.map((r, i) => (
                  <td key={r.offer.id}>{f(i)}</td>
                ))}
              </tr>
            ))}
            <tr>
              <td>Chưa tính</td>
              {R.map((r) => (
                <td key={r.offer.id} style={{ fontWeight: 600, fontSize: 12.5 }}>
                  {r.notes.length ? r.notes.join(', ') : 'không'}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      <p className="hint">Nguồn: HĐ = hợp đồng, NH = ngân hàng báo (lời tư vấn, tờ chào gói, thông báo), Tự = tự nhập, ? = chưa rõ.</p>

      <section className="sec">
        <h2>Khác nhau ở đâu</h2>
        <div className="list">
          {c.tradeoffs.map((t) => (
            <div key={t} className="li">
              <span>
                <p style={{ margin: 0, color: 'var(--ink)' }}>{t}</p>
              </span>
            </div>
          ))}
        </div>
      </section>
      <details className="card" style={{ marginTop: 16 }}>
        <summary style={{ fontWeight: 900, cursor: 'pointer' }}>Floaty tính thế nào</summary>
        <p className="hint">
          Lãi sau ưu đãi = lãi cơ sở + biên độ, không thấp hơn lãi sàn nếu có, giữ cố định cả kỳ để so. Lãi tính theo số ngày thực tế / 365 trên dư
          nợ. Tổng phí = phí bảo hiểm mỗi năm × số năm vay + chi phí một lần. Phí trả trước chỉ phát sinh nếu bạn trả trước, nên không cộng vào tổng.
          Thực tế lãi cơ sở đổi theo từng kỳ. Dòng “tăng thêm {STRESS} điểm” chỉ để bạn thấy nếu lãi lên thì tốn thêm bao nhiêu, không phải dự báo.
        </p>
      </details>
      <p className="note">Floaty không xếp hạng ngân hàng và không nhận tiền giới thiệu từ ngân hàng nào.</p>
    </>
  )
}
