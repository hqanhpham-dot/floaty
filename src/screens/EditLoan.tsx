import { createContext, useContext, useState, type ReactNode } from 'react'
import { useStore } from '../App'
import { reanchorOfferRates } from '../domain/offers'
import { FIELD_BY_KEY, FIELDS } from '../domain/fields'
import { isISODate } from '../domain/dates'
import { dong, parseAmount, parseRate } from '../domain/format'
import type { FieldKey, FieldStatus, Loan, PrepayFee, PromoTier, Source } from '../domain/types'
import { StatusChip, Term, Top } from '../ui/parts'

const STEPS = ['Cơ bản', 'Ưu đãi', 'Sau ưu đãi', 'Phí', 'Bảo hiểm', 'Về bạn']

const FieldLabel = createContext('')

const GROUP_STEP: Record<string, number> = { basic: 0, promo: 1, float: 2, fees: 3, insurance: 4, you: 5 }

const numStr = (n: number) => (n ? n.toLocaleString('vi-VN') : '')
const rateStr = (n: number | null | undefined) => (n == null || Number.isNaN(n) ? '' : String(n).replace('.', ','))

type Setter = (patch: Partial<Loan>, k: FieldKey, s: FieldStatus) => void

export function EditLoan({ loan, step }: { loan: Loan; step: number }) {
  const { patch: patchLoan, photo } = useStore()
  const set: Setter = (patch, k, s) =>
    patchLoan(loan.id, (l) => {
      const sources = { ...l.sources }
      if (s === 'confirmed') sources[k] = sources[k] ?? (l.fields[k] === 'ai' ? 'contract' : 'self')
      else delete sources[k]
      return reanchorOfferRates({ ...l, ...patch, fields: { ...l.fields, [k]: s }, sources })
    })
  const upsert = (fn: (l: Loan) => Loan) => patchLoan(loan.id, fn)
  const st = Math.max(0, Math.min(STEPS.length - 1, step))
  const aiCount = Object.values(loan.fields).filter((s) => s === 'ai').length
  const aiRead = FIELDS.filter((f) => loan.ai[f.key] || loan.fields[f.key] === 'ai')
  const aiChecked = aiRead.filter((f) => loan.fields[f.key] !== 'ai').length
  const aiPendingSteps = STEPS.map((name, i) => ({
    name,
    i,
    n: FIELDS.filter((f) => GROUP_STEP[f.group] === i && loan.fields[f.key] === 'ai').length,
  })).filter((x) => x.n > 0)
  const aiMissed = aiCount > 0 ? FIELDS.filter((f) => f.key !== 'monthlyIncome' && loan.fields[f.key] === 'empty') : []
  const next = st < STEPS.length - 1 ? `#/vay/${loan.id}/nhap/${st + 1}` : `#/vay/${loan.id}`

  return (
    <>
      <Top back={st > 0 ? `#/vay/${loan.id}/nhap/${st - 1}` : `#/vay/${loan.id}`} where={`${st + 1}/${STEPS.length} · ${STEPS[st]}`} />
      <div className="steps" aria-hidden="true">
        {STEPS.map((s, i) => (
          <i key={s} className={i <= st ? 'on' : ''} />
        ))}
      </div>
      <h1>{TITLES[st]}</h1>
      {photo[loan.id] && st < 5 && (
        <details className="card" open={st === 0}>
          <summary style={{ fontWeight: 900, cursor: 'pointer' }}>Ảnh bạn vừa chụp</summary>
          <img className="thumb" src={photo[loan.id]} alt="Ảnh hợp đồng để đối chiếu" style={{ marginTop: 10, maxHeight: 360 }} />
          <p className="hint">Ảnh chỉ hiện trong lúc bạn kiểm, không được lưu.</p>
        </details>
      )}
      {aiCount > 0 && (
        <div className="warn-box" style={{ marginTop: 0, marginBottom: 12 }} role="status">
          <b>
            Bạn đã kiểm {aiChecked}/{aiRead.length} ô AI đọc · còn {aiCount} ô chờ kiểm
          </b>
          <progress className="ai-prog" max={aiRead.length} value={aiChecked} aria-label="Tiến độ kiểm các ô AI đọc" />
          <p>
            AI có thể đọc nhầm. Với mỗi ô có nhãn “AI đề xuất”: so với câu AI trích từ hợp đồng, đúng thì bấm “Đúng rồi”, sai thì sửa lại. Ô chưa kiểm
            chưa được dùng để tính.
          </p>
          {aiPendingSteps.length > 0 && (
            <p>
              Còn ô chờ kiểm ở:{' '}
              {aiPendingSteps.map((x, j) => (
                <span key={x.i}>
                  {j > 0 && ', '}
                  {x.i === st ? (
                    <b>
                      bước này ({x.n})
                    </b>
                  ) : (
                    <a href={`#/vay/${loan.id}/nhap/${x.i}`}>
                      {x.name} ({x.n})
                    </a>
                  )}
                </span>
              ))}
              .
            </p>
          )}
          {aiMissed.length > 0 && (
            <p>
              <b>AI chưa tìm thấy:</b> {aiMissed.map((f) => f.label.toLowerCase()).join(', ')}. Có thể ảnh bị mờ, thiếu trang, hoặc hợp đồng không ghi. Bạn xem lại hợp đồng rồi điền tay, hoặc chọn “Hợp đồng không ghi”.
            </p>
          )}
        </div>
      )}

      {st === 0 && (
        <>
          <Field loan={loan} k="principal" set={set} hint="Ví dụ: 1,5 tỷ hoặc 700 triệu">
            <TextNum
              init={loan.fields.principal === 'empty' ? '' : numStr(loan.principal)}
              parse={(s) => {
                const v = parseAmount(s)
                return v != null && v >= 1_000_000 ? v : null
              }}
              unit="đồng"
              onValue={(v) => set(v == null ? {} : { principal: v }, 'principal', v == null ? 'empty' : 'confirmed')}
              preview={(v) => dong(v)}
            />
          </Field>
          <Field loan={loan} k="disbursedOn" set={set} hint="Chưa giải ngân thì nhập ngày dự kiến.">
            <input
              className="in"
              type="date"
              aria-label="Ngày giải ngân"
              defaultValue={loan.fields.disbursedOn === 'empty' ? '' : loan.disbursedOn}
              onChange={(e) => {
                const v = e.target.value
                set(isISODate(v) ? { disbursedOn: v } : {}, 'disbursedOn', isISODate(v) ? 'confirmed' : 'empty')
              }}
            />
          </Field>
          <Field loan={loan} k="termMonths" set={set}>
            <TextNum
              init={loan.fields.termMonths === 'empty' ? '' : String(loan.termMonths)}
              parse={(s) => {
                const v = Number(s.trim())
                return Number.isInteger(v) && v >= 1 && v <= 420 ? v : null
              }}
              unit="tháng"
              onValue={(v) => set(v == null ? {} : { termMonths: v }, 'termMonths', v == null ? 'empty' : 'confirmed')}
              preview={(v) => (v % 12 === 0 ? `${v / 12} năm` : `${Math.floor(v / 12)} năm ${v % 12} tháng`)}
            />
          </Field>
          <Field loan={loan} k="method" set={set}>
            <div className="seg">
              <button
                className={loan.fields.method !== 'empty' && loan.method === 'equal_principal' ? 'on' : ''}
                onClick={() => set({ method: 'equal_principal' }, 'method', 'confirmed')}
              >
                Gốc đều
                <br />
                <small style={{ fontWeight: 700, color: 'var(--mute)' }}>tiền trả giảm dần</small>
              </button>
              <button
                className={loan.fields.method !== 'empty' && loan.method === 'annuity' ? 'on' : ''}
                onClick={() => set({ method: 'annuity' }, 'method', 'confirmed')}
              >
                Trả đều
                <br />
                <small style={{ fontWeight: 700, color: 'var(--mute)' }}>mỗi kỳ gần như nhau</small>
              </button>
            </div>
          </Field>
        </>
      )}

      {st === 1 && (
        <Field loan={loan} k="promo" set={set} hint="Có nhiều bậc (ví dụ 9,5% năm đầu, 10,5% năm hai) thì thêm bậc.">
          <Tiers
            init={loan.fields.promo === 'empty' ? [{ a: '12', b: '' }] : loan.promo.map((t) => ({ a: String(t.months), b: rateStr(t.rate) }))}
            labels={['Số tháng', 'Lãi %/năm']}
            parse={(rows) => {
              const out: PromoTier[] = []
              for (const r of rows) {
                const m = Number(r.a)
                const rate = parseRate(r.b)
                if (!Number.isInteger(m) || m < 1 || rate == null || rate < 0 || rate > 40) return null
                out.push({ months: m, rate })
              }
              return out.length ? out : null
            }}
            onValue={(v) => set(v ? { promo: v } : {}, 'promo', v ? 'confirmed' : 'empty')}
            addLabel="Thêm bậc ưu đãi"
          />
        </Field>
      )}

      {st === 2 && (
        <>
          <Field loan={loan} k="baseRate" set={set} hint="Tên lãi cơ sở và nơi ngân hàng công bố thường nằm trong điều khoản lãi suất.">
            <input
              className="in sm"
              placeholder="Tên, ví dụ: lãi cơ sở cho vay mua nhà"
              aria-label="Tên lãi cơ sở"
              defaultValue={loan.baseName}
              onChange={(e) => { const v = e.target.value; upsert((l) => ({ ...l, baseName: v })) }}
              style={{ marginBottom: 8 }}
            />
            <TextNum
              init={loan.fields.baseRate === 'empty' ? '' : rateStr(loan.baseRate)}
              parse={(s) => {
                const v = parseRate(s)
                return v != null && v >= 0 && v <= 40 ? v : null
              }}
              unit="%/năm hiện tại"
              onValue={(v) => set(v == null ? {} : { baseRate: v }, 'baseRate', v == null ? 'empty' : 'confirmed')}
            />
            <div className="inrow" style={{ marginTop: 8 }}>
              <span className="unit">Mức này của ngày</span>
              <input
                className="in sm"
                type="date"
                aria-label="Lãi cơ sở là mức của ngày"
                defaultValue={loan.baseAsOf}
                onChange={(e) => { const v = e.target.value; if (isISODate(v)) upsert((l) => ({ ...l, baseAsOf: v })) }}
              />
            </div>
          </Field>
          <Field loan={loan} k="margin" set={set}>
            <TextNum
              init={loan.fields.margin === 'empty' ? '' : rateStr(loan.margin)}
              parse={(s) => {
                const v = parseRate(s)
                return v != null && v >= 0 && v <= 20 ? v : null
              }}
              unit="điểm %"
              onValue={(v) => set(v == null ? {} : { margin: v }, 'margin', v == null ? 'empty' : 'confirmed')}
            />
          </Field>
          <Field loan={loan} k="resetEveryMonths" set={set}>
            <TextNum
              init={loan.fields.resetEveryMonths === 'empty' ? '' : String(loan.resetEveryMonths)}
              parse={(s) => {
                const v = Number(s.trim())
                return Number.isInteger(v) && v >= 1 && v <= 24 ? v : null
              }}
              unit="tháng một lần"
              onValue={(v) => set(v == null ? {} : { resetEveryMonths: v }, 'resetEveryMonths', v == null ? 'empty' : 'confirmed')}
            />
          </Field>
          <Field loan={loan} k="floorRate" set={set} notInContract={{ floorRate: null }}>
            <TextNum
              init={loan.fields.floorRate === 'confirmed' || loan.fields.floorRate === 'ai' ? rateStr(loan.floorRate) : ''}
              parse={(s) => {
                const v = parseRate(s)
                return v != null && v >= 0 && v <= 40 ? v : null
              }}
              unit="%/năm"
              onValue={(v) => set({ floorRate: v }, 'floorRate', v == null ? 'empty' : 'confirmed')}
            />
          </Field>
        </>
      )}

      {st === 3 && (
        <>
          <Field loan={loan} k="prepayFees" set={set} hint="Ví dụ: từ năm 1 là 3%, từ năm 3 là 2%. Phí tính trên số tiền trả trước.">
            <Tiers
              init={
                loan.fields.prepayFees === 'empty'
                  ? [{ a: '1', b: '' }]
                  : loan.prepayFees.map((t) => ({ a: String(t.fromYear), b: rateStr(t.pct) }))
              }
              labels={['Từ năm thứ', 'Phí %']}
              parse={(rows) => {
                const out: PrepayFee[] = []
                for (const r of rows) {
                  const y = Number(r.a)
                  const p = parseRate(r.b)
                  if (!Number.isInteger(y) || y < 1 || p == null || p < 0 || p > 10) return null
                  out.push({ fromYear: y, pct: p })
                }
                return out.length ? out : null
              }}
              onValue={(v) => set(v ? { prepayFees: v } : {}, 'prepayFees', v ? 'confirmed' : 'empty')}
              addLabel="Thêm bậc phí"
            />
          </Field>
          <Field loan={loan} k="otherCloseFees" set={set} hint="Không có thì nhập 0." notInContract={{ otherCloseFees: 0 }}>
            <TextNum
              init={loan.fields.otherCloseFees === 'confirmed' || loan.fields.otherCloseFees === 'ai' ? numStr(loan.otherCloseFees) || '0' : ''}
              parse={(s) => (s.trim() === '0' ? 0 : parseAmount(s))}
              unit="đồng"
              onValue={(v) => set(v == null ? {} : { otherCloseFees: v }, 'otherCloseFees', v == null ? 'empty' : 'confirmed')}
            />
          </Field>
        </>
      )}

      {st === 4 && <InsuranceField loan={loan} set={set} />}

      {st === 5 && (
        <>
          <div className="fld">
            <div className="fld-h">
              <b>Đặt tên cho khoản vay</b>
            </div>
            <input className="in" aria-label="Tên khoản vay" defaultValue={loan.name} maxLength={40} onChange={(e) => { const v = e.target.value; upsert((l) => ({ ...l, name: v || 'Khoản vay' })) }} />
          </div>
          <div className="fld">
            <div className="fld-h">
              <b>Thu nhập và chi tiêu</b>
            </div>
            <p className="hint" style={{ marginTop: 0 }}>
              Không bắt buộc. Bạn nhập thu nhập một lần ở mục Thu chi, Floaty dùng chung cho mọi khoản vay để xem tiền trả nợ chiếm bao nhiêu phần thu nhập.
            </p>
            <a className="chip" href="#/thu-chi" style={{ display: 'inline-block', marginTop: 10, textDecoration: 'none' }}>
              Mở Thu chi
            </a>
          </div>
        </>
      )}

      <a className="btn" href={next}>
        {st < STEPS.length - 1 ? 'Tiếp' : 'Xong'}
      </a>
      {st < STEPS.length - 1 && (
        <a className="btn sec" href={`#/vay/${loan.id}`}>
          Lưu và xem khoản vay
        </a>
      )}
      <p className="note">Floaty lưu ngay mỗi thay đổi, trên máy này.</p>
    </>
  )
}

const TITLES = [
  'Khoản vay cơ bản',
  'Lãi ưu đãi',
  'Sau khi hết ưu đãi',
  'Phí khi trả trước hạn',
  'Điều kiện bảo hiểm',
  'Gần xong rồi',
]

const TERM: Partial<Record<FieldKey, string>> = {
  promo: 'lai-uu-dai',
  baseRate: 'lai-co-so',
  margin: 'bien-do',
  floorRate: 'lai-san',
  resetEveryMonths: 'chu-ky',
  prepayFees: 'phi-tra-truoc',
}
const SRC_LABEL: Record<Source, string> = { contract: 'Hợp đồng', bank: 'Ngân hàng báo', self: 'Tự nhập' }

function Field({
  loan,
  k,
  set,
  hint,
  children,
  notInContract,
}: {
  loan: Loan
  k: FieldKey
  set: Setter
  hint?: string
  children: ReactNode
  notInContract?: Partial<Loan>
}) {
  const { patch } = useStore()
  const meta = FIELD_BY_KEY[k]
  const s = loan.fields[k]
  const quote = loan.ai[k]?.quote
  return (
    <div className={`fld ${s === 'ai' ? 'ai' : ''}`}>
      <div className="fld-h">
        <b>{TERM[k] ? <Term k={TERM[k]!}>{meta.label}</Term> : meta.label}</b>
        <StatusChip s={s} />
      </div>
      {s === 'not_in_contract' ? (
        <p className="hint" style={{ marginTop: 0 }}>
          Bạn đã đánh dấu hợp đồng không ghi điều này. Bạn có thể hỏi ngân hàng: “{meta.question}”
        </p>
      ) : (
        <FieldLabel.Provider value={meta.label}>{children}</FieldLabel.Provider>
      )}
      {s === 'ai' && quote && (
        <div className="quote">
          <b>AI đọc được:</b> “{quote}”
        </div>
      )}
      {hint && s !== 'not_in_contract' && <p className="hint">{hint}</p>}
      {s === 'confirmed' && (
        <div className="src" role="group" aria-label={`Nguồn của ${meta.label}`}>
          Số này lấy từ:
          {(['contract', 'bank', 'self'] as Source[]).map((src) => (
            <button
              key={src}
              type="button"
              className={loan.sources[k] === src ? 'on' : ''}
              aria-pressed={loan.sources[k] === src}
              onClick={() => patch(loan.id, (l) => ({ ...l, sources: { ...l.sources, [k]: src } }))}
            >
              {SRC_LABEL[src]}
            </button>
          ))}
        </div>
      )}
      <div className="acts">
        {s === 'ai' && (
          <button className="chip okc" onClick={() => set({}, k, 'confirmed')} title="Số này đúng như hợp đồng">
            Đúng rồi
          </button>
        )}
        {meta.checklist &&
          (s === 'not_in_contract' ? (
            <button className="chip" onClick={() => set({}, k, 'empty')}>
              Bỏ đánh dấu, tôi sẽ nhập
            </button>
          ) : (
            <button className="chip" onClick={() => set(notInContract ?? {}, k, 'not_in_contract')}>
              Hợp đồng không ghi
            </button>
          ))}
      </div>
    </div>
  )
}

function TextNum({
  init,
  parse,
  unit,
  onValue,
  preview,
}: {
  init: string
  parse: (s: string) => number | null
  unit?: string
  onValue: (v: number | null) => void
  preview?: (v: number) => string
}) {
  const label = useContext(FieldLabel)
  const [s, setS] = useState(init)
  const v = parse(s)
  const bad = s.trim() !== '' && v == null
  return (
    <>
      <div className="inrow">
        <input
          className="in"
          inputMode="decimal"
          aria-label={unit ? `${label} (${unit})` : label || undefined}
          aria-invalid={bad || undefined}
          value={s}
          onChange={(e) => {
            setS(e.target.value)
            onValue(parse(e.target.value))
          }}
        />
        {unit && <span className="unit">{unit}</span>}
      </div>
      {bad && <p className="err">Floaty chưa hiểu số này. Bạn viết lại, ví dụ 9,5 hoặc 700 triệu.</p>}
      {!bad && v != null && preview && <p className="hint">= {preview(v)}</p>}
    </>
  )
}

function Tiers<T>({
  init,
  labels,
  parse,
  onValue,
  addLabel,
}: {
  init: { a: string; b: string }[]
  labels: [string, string]
  parse: (rows: { a: string; b: string }[]) => T[] | null
  onValue: (v: T[] | null) => void
  addLabel: string
}) {
  const [rows, setRows] = useState(init)
  const update = (r: { a: string; b: string }[]) => {
    setRows(r)
    onValue(parse(r))
  }
  const bad = rows.some((r) => r.a.trim() !== '' || r.b.trim() !== '') && parse(rows) == null
  return (
    <>
      {rows.map((r, i) => (
        <div className="inrow" key={i} style={{ marginBottom: 8 }}>
          <label style={{ flex: 1 }}>
            <span className="lbl">{labels[0]}</span>
            <input className="in sm" inputMode="numeric" value={r.a} onChange={(e) => update(rows.map((x, j) => (j === i ? { ...x, a: e.target.value } : x)))} />
          </label>
          <label style={{ flex: 1 }}>
            <span className="lbl">{labels[1]}</span>
            <input className="in sm" inputMode="decimal" value={r.b} onChange={(e) => update(rows.map((x, j) => (j === i ? { ...x, b: e.target.value } : x)))} />
          </label>
          {rows.length > 1 && (
            <button className="chip" style={{ alignSelf: 'flex-end', height: 44 }} aria-label="Xoá bậc này" onClick={() => update(rows.filter((_, j) => j !== i))}>
              ✕
            </button>
          )}
        </div>
      ))}
      {bad && <p className="err">Có ô chưa đúng. Số tháng và số năm là số nguyên (ví dụ 12), lãi và phí là số % (ví dụ 9,5).</p>}
      <button className="link" onClick={() => setRows([...rows, { a: '', b: '' }])}>
        + {addLabel}
      </button>
    </>
  )
}

function InsuranceField({ loan, set }: { loan: Loan; set: Setter }) {
  const ins = loan.insurance
  const [prem, setPrem] = useState(ins.annualPremium ? numStr(ins.annualPremium) : '')
  const [out, setOut] = useState(ins.annualPremiumOutside ? numStr(ins.annualPremiumOutside) : '')
  const [extra, setExtra] = useState(rateStr(ins.extraMarginIfOutside) || '')
  const commit = (patch: Partial<Loan['insurance']>, strs?: { prem?: string; out?: string; extra?: string }) => {
    const next = { ...ins, ...patch }
    const p = parseAmount(strs?.prem ?? prem) ?? (((strs?.prem ?? prem).trim() === '0') ? 0 : null)
    const e = parseRate(strs?.extra ?? extra)
    const o = parseAmount(strs?.out ?? out)
    if (!next.required) return set({ insurance: { ...next } }, 'insurance', 'confirmed')
    const ok = p != null && e != null
    set(
      { insurance: { ...next, annualPremium: p ?? 0, extraMarginIfOutside: e ?? 0, annualPremiumOutside: o ?? 0 } },
      'insurance',
      ok ? 'confirmed' : 'empty',
    )
  }
  return (
    <Field
      loan={loan}
      k="insurance"
      set={set}
      hint={loan.kind === 'car' ? 'Vay mua xe thường bắt buộc bảo hiểm vật chất xe. Có hợp đồng cộng thêm biên độ nếu bạn tự mua ở nơi khác.' : undefined}
    >
      <span className="lbl" style={{ marginBottom: 6 }}>Khoản vay có bắt buộc mua bảo hiểm không?</span>
      <div className="seg">
        <button className={loan.fields.insurance !== 'empty' && ins.required ? 'on' : ''} onClick={() => commit({ required: true })}>
          Có
        </button>
        <button className={loan.fields.insurance !== 'empty' && !ins.required ? 'on' : ''} onClick={() => commit({ required: false })}>
          Không
        </button>
      </div>
      {ins.required && (
        <>
          <label>
            <span className="lbl" style={{ marginTop: 12 }}>Phí mỗi năm nếu mua qua ngân hàng</span>
            <div className="inrow">
              <input className="in sm" inputMode="decimal" value={prem} onChange={(e) => (setPrem(e.target.value), commit({}, { prem: e.target.value }))} />
              <span className="unit">đồng</span>
            </div>
          </label>
          <label>
            <span className="lbl" style={{ marginTop: 10 }}>Biên độ cộng thêm nếu tự mua ở nơi khác</span>
            <div className="inrow">
              <input className="in sm" inputMode="decimal" value={extra} onChange={(e) => (setExtra(e.target.value), commit({}, { extra: e.target.value }))} />
              <span className="unit">điểm %</span>
            </div>
          </label>
          <label>
            <span className="lbl" style={{ marginTop: 10 }}>Phí mỗi năm nếu tự mua (nếu đã hỏi giá)</span>
            <div className="inrow">
              <input className="in sm" inputMode="decimal" value={out} onChange={(e) => (setOut(e.target.value), commit({}, { out: e.target.value }))} />
              <span className="unit">đồng</span>
            </div>
          </label>
          <span className="lbl" style={{ marginTop: 12, marginBottom: 6 }}>Hiện bạn mua ở đâu?</span>
          <div className="seg">
            <button className={ins.viaBank ? 'on' : ''} onClick={() => commit({ viaBank: true })}>
              Qua ngân hàng
            </button>
            <button className={!ins.viaBank ? 'on' : ''} onClick={() => commit({ viaBank: false })}>
              Tự mua
            </button>
          </div>
        </>
      )}
    </Field>
  )
}
