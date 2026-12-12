import { useEffect, useState } from 'react'
import { useStore } from '../App'
import { cashflow, emergency, NO_STRESS, type Stress } from '../domain/cashflow'
import { dong, money, parseAmount } from '../domain/format'
import { blankProfile } from '../domain/store'
import type { Profile } from '../domain/types'
import { LevelPill, Term } from '../ui/parts'

type MoneyKey = 'monthlyIncome' | 'livingCosts' | 'otherDebtPayments' | 'otherFixedCosts' | 'savings' | 'emergencyFund'
const INPUTS: [MoneyKey, string, string][] = [
  ['monthlyIncome', 'Thu nhập hằng tháng', 'Cả nhà nhận về mỗi tháng, sau thuế. Ví dụ 40 triệu'],
  ['livingCosts', 'Chi phí sinh hoạt', 'Ăn uống, điện nước, đi lại, con cái'],
  ['otherDebtPayments', 'Các khoản vay khác mỗi tháng', 'Thẻ tín dụng, trả góp, vay tiêu dùng chưa có trong Floaty'],
  ['otherFixedCosts', 'Chi phí cố định khác', 'Bảo hiểm, học phí, tiền thuê…'],
  ['savings', 'Tiền tiết kiệm', 'Tổng tiết kiệm hiện có (không bắt buộc)'],
  ['emergencyFund', 'Quỹ dự phòng', 'Khoản bạn để riêng cho lúc bất ngờ'],
]

function MoneyIn({ k, label, hint, profile, onSet }: { k: MoneyKey; label: string; hint: string; profile: Profile; onSet: (k: MoneyKey, v: number | null) => void }) {
  const v0 = profile[k]
  const [t, setT] = useState(v0 == null ? '' : v0.toLocaleString('vi-VN'))
  const v = t.trim() === '' ? null : t.trim() === '0' ? 0 : parseAmount(t)
  const bad = t.trim() !== '' && v == null
  return (
    <div className="card">
      <label className="lbl" htmlFor={`cf-${k}`}>
        {label}
      </label>
      <div className="inrow">
        <input
          id={`cf-${k}`}
          className="in sm"
          inputMode="decimal"
          value={t}
          placeholder="chưa muốn nhập thì để trống"
          aria-invalid={bad}
          onChange={(e) => {
            setT(e.target.value)
            const s = e.target.value.trim()
            const n = s === '' ? null : s === '0' ? 0 : parseAmount(s)
            if (s === '' || n != null) onSet(k, n)
          }}
        />
        <span className="unit">/tháng</span>
      </div>
      <p className="hint">{bad ? 'Floaty chưa hiểu số này. Bạn viết lại, ví dụ 25 triệu hoặc 25.000.000.' : v != null && v > 0 ? `= ${dong(v)}` : hint}</p>
    </div>
  )
}

const pctTxt = (x: number) => `${Math.round(x * 100)}%`

export function CashFlow() {
  const { profile, setProfile, loans, today, track, withUndo } = useStore()
  const [s, setS] = useState<Stress>(NO_STRESS)
  const [ver, setVer] = useState(0)
  useEffect(() => {
    track('cashflow_viewed')
  }, [track])

  const set = (k: MoneyKey, v: number | null) => setProfile((p) => ({ ...p, [k]: v }))
  const base = cashflow(profile, loans, today)
  const cur = cashflow(profile, loans, today, s)
  const stressed = s.incomeCut || s.livingUp || s.rateUp
  const em = emergency(profile, base.debt)
  const level = (c: typeof cur) => (c.left < 0 ? 'high' : c.left < c.income * 0.1 ? 'watch' : 'good')
  const seg = (v: number, total: number) => `${Math.max(0, Math.min(100, (v / total) * 100))}%`

  const bar = (c: typeof cur, title: string) => {
    const total = Math.max(c.income, c.costs + c.debt, 1)
    return (
      <div style={{ marginTop: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5, fontWeight: 800, marginBottom: 6 }}>
          <span>{title}</span>
          <span>{c.left < 0 ? `thiếu ${money(-c.left)}` : `còn ${money(c.left)}`}</span>
        </div>
        <div className="stack" role="img" aria-label={`${title}: trả nợ ${money(c.debt)}, sinh hoạt ${money(c.living)}, cố định ${money(c.fixed)}, còn lại ${money(c.left)}`}>
          <i style={{ width: seg(c.debt, total), background: 'var(--ink)' }} />
          <i style={{ width: seg(c.living, total), background: 'var(--sky)' }} />
          <i style={{ width: seg(c.fixed, total), background: 'var(--lilac)' }} />
          {c.left > 0 && <i style={{ width: seg(c.left, total), background: 'var(--good)' }} />}
          {c.left < 0 && <i style={{ width: seg(-c.left, total), background: 'repeating-linear-gradient(135deg, var(--high) 0 5px, var(--high-s) 5px 9px)' }} />}
        </div>
      </div>
    )
  }

  const chips = (field: keyof Stress, opts: number[], unit: (n: number) => string) => (
    <div className="acts" role="group">
      {opts.map((n) => (
        <button key={n} type="button" className={`chip ${s[field] === n ? 'on' : ''}`} aria-pressed={s[field] === n} onClick={() => setS({ ...s, [field]: n })}>
          {unit(n)}
        </button>
      ))}
    </div>
  )

  return (
    <>
      <p className="hi">Không bắt buộc</p>
      <h1>Thu chi hằng tháng</h1>
      <p className="lead">Để biết trả nợ xong mỗi tháng bạn còn lại bao nhiêu. Không nhập cũng được, phần khoản vay vẫn dùng bình thường.</p>

      {profile.isSample && (
        <div className="warn-box" style={{ marginTop: 0, marginBottom: 12 }}>
          <b>Đây là số mẫu</b>
          <p>Thu nhập 35 triệu là của chị Hà trong khoản vay mẫu (CafeF 28/10/2026). Báo không nói chi tiêu nên các ô khác để trống.</p>
          <button
            className="btn small sec"
            style={{ marginTop: 10 }}
            onClick={() => {
              withUndo('Đã xoá thu chi mẫu', (d) => ({ ...d, profile: blankProfile() }))
              setVer((v) => v + 1)
            }}
          >
            Xoá số mẫu để nhập của bạn
          </button>
        </div>
      )}

      <section aria-label="Kết quả">
        {!base.ready ? (
          <div className="list">
            <div className="li">
              <span>
                <LevelPill level="unknown">Chưa đủ số</LevelPill>
                <b style={{ marginTop: 6 }}>Cần thêm: {base.missing.join(', ').toLowerCase()}</b>
                <p>Floaty không đoán thu chi của bạn. Bạn nhập ở dưới là thấy kết quả ngay.</p>
              </span>
            </div>
          </div>
        ) : (
          <div className="fc">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ margin: 0, fontSize: 18 }}>{stressed ? 'Nếu có chuyện bất ngờ' : 'Mỗi tháng'}</h2>
              <LevelPill level={level(cur)}>{cur.left < 0 ? 'Thiếu tiền' : level(cur) === 'watch' ? 'Còn ít' : 'Còn dư'}</LevelPill>
            </div>
            <dl className="kv">
              <dt>Tổng thu nhập</dt>
              <dd>{money(cur.income)}</dd>
              <dt>Chi phí (sinh hoạt + cố định)</dt>
              <dd>{money(cur.costs)}</dd>
              <dt>Trả nợ</dt>
              <dd>{money(cur.debt)}</dd>
              <dt>Còn lại</dt>
              <dd style={{ color: cur.left < 0 ? 'var(--high-ink)' : undefined }}>{money(cur.left)}</dd>
              <dt>
                <Term k="ty-le-tra-no">Tỷ lệ trả nợ / thu nhập</Term>
              </dt>
              <dd>{cur.debtRatio == null ? '—' : pctTxt(cur.debtRatio)}</dd>
            </dl>
            {stressed ? bar(base, 'Hiện tại') : null}
            {bar(cur, stressed ? 'Nếu có chuyện bất ngờ' : 'Thu nhập chia ra')}
            <div className="legend">
              <span><i style={{ background: 'var(--ink)' }} />Trả nợ</span>
              <span><i style={{ background: 'var(--sky)' }} />Sinh hoạt</span>
              <span><i style={{ background: 'var(--lilac)' }} />Cố định khác</span>
              <span><i style={{ background: 'var(--good)' }} />Còn lại</span>
              <span><i style={{ background: 'var(--high)' }} />Thiếu</span>
            </div>
            {cur.partial && <p className="hint">Chưa tính phần sau ưu đãi của khoản vay chưa biết lãi.</p>}
          </div>
        )}
      </section>

      {base.ready && (
        <section className="sec">
          <h2>Thử nếu…</h2>
          <div className="card">
            <span className="lbl">Thu nhập giảm</span>
            {chips('incomeCut', [0, 10, 20], (n) => (n ? `−${n}%` : 'Như cũ'))}
            <span className="lbl" style={{ marginTop: 12 }}>Chi phí sinh hoạt tăng</span>
            {chips('livingUp', [0, 10, 20], (n) => (n ? `+${n}%` : 'Như cũ'))}
            <span className="lbl" style={{ marginTop: 12 }}>Lãi cơ sở tăng</span>
            {chips('rateUp', [0, 1, 2, 3], (n) => (n ? `+${n} điểm` : 'Như cũ'))}
            {stressed ? (
              <p className="hint">
                Còn lại đổi từ {money(base.left)} thành {money(cur.left)} ({cur.left - base.left >= 0 ? '+' : '−'}
                {money(Math.abs(cur.left - base.left))}).
              </p>
            ) : null}
          </div>
        </section>
      )}

      <section className="sec">
        <h2>Quỹ dự phòng</h2>
        <div className="card">
          {em.ready ? (
            <>
              <p style={{ margin: 0, fontSize: 15 }}>
                Nếu mất thu nhập, quỹ {money(em.fund)} đủ trả nợ khoảng <b>{em.months!.toLocaleString('vi-VN', { maximumFractionDigits: 1 })} tháng</b>.
              </p>
              <span className="lbl" style={{ marginTop: 12 }}>Mục tiêu của bạn</span>
              <div className="acts" role="group" aria-label="Số tháng mục tiêu">
                {[3, 6, 9, 12].map((n) => (
                  <button
                    key={n}
                    type="button"
                    className={`chip ${profile.emergencyTargetMonths === n ? 'on' : ''}`}
                    aria-pressed={profile.emergencyTargetMonths === n}
                    onClick={() => setProfile((p) => ({ ...p, emergencyTargetMonths: n }))}
                  >
                    {n} tháng
                  </button>
                ))}
              </div>
              <div className="stack" style={{ marginTop: 12 }} role="img" aria-label={`Đã có ${money(em.fund)} trên mục tiêu ${money(em.target)}`}>
                <i style={{ width: seg(em.fund, Math.max(em.target, em.fund)), background: 'var(--good)' }} />
              </div>
              <p className="hint">
                Mục tiêu {profile.emergencyTargetMonths} tháng = {money(em.target)}. {em.gap > 0 ? `Còn thiếu ${money(em.gap)}.` : 'Đã đủ mục tiêu.'}
              </p>
            </>
          ) : (
            <p style={{ margin: 0 }}>
              {profile.emergencyFund == null ? 'Nhập quỹ dự phòng ở dưới để xem quỹ đỡ được bao lâu.' : 'Chưa có khoản vay nào đang trả để tính số tháng.'}
            </p>
          )}
          <p className="hint">
            Floaty tính như sau: quỹ chỉ dùng để trả nợ (lấy tháng phải trả nhiều nhất trong năm tới, gồm cả các khoản vay khác), chưa tính chi tiêu và lãi tiền gửi.
            Bao nhiêu tháng là đủ thì bạn tự chọn, Floaty không đặt mức nào.
          </p>
        </div>
      </section>

      <section className="sec" key={ver}>
        <h2>Số của bạn</h2>
        {INPUTS.map(([k, label, hint]) => (
          <MoneyIn key={k} k={k} label={label} hint={hint} profile={profile} onSet={set} />
        ))}
      </section>
      <p className="note">
        Tiền trả nợ là tháng phải trả nhiều nhất trong năm tới của các khoản vay trong Floaty, cộng các khoản vay khác bạn nhập. Khi thử lãi tăng, Floaty chỉ tính từ lần đổi lãi tới
        của mỗi khoản. Số liệu chỉ nằm trong trình duyệt trên máy này.
      </p>
    </>
  )
}
