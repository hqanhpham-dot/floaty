import { useStore } from '../App'
import { allActions, type Action } from '../domain/actions'
import { addMonths, fmtVN } from '../domain/dates'
import { promoMonths } from '../domain/calc'
import { STATE_LABEL, loanState, type LoanState } from '../domain/fields'
import { currentFloatRate, forecast, isTrackable, overview, promoJump } from '../domain/forecast'
import { money, pct } from '../domain/format'
import { affordability, cashSafety, household, LEVEL_LABEL, loanHealth, worse, STRESS, type Level } from '../domain/health'
import type { Loan } from '../domain/types'
import { LevelPill, Mascot, Term } from '../ui/parts'
import { KindIcon } from './Home'

function oneLine(l: Loan, today: string): string {
  const s = loanState(l, today)
  if (s === 'draft') return 'Còn thiếu vài con số'
  if (s === 'unsigned') return `${money(l.principal)} · chưa giải ngân`
  if (s === 'promo') return `${money(l.principal)} · hết ưu đãi ${fmtVN(addMonths(l.disbursedOn, promoMonths(l)))}`
  if (s === 'floating') {
    const cr = currentFloatRate(l, today)
    return cr?.source === 'log' ? `Lãi đang áp dụng (bạn ghi): ${pct(cr.rate)}` : 'Đã hết ưu đãi, chưa ghi lãi mới'
  }
  return 'Đã tất toán'
}

const ACTION_LEVEL: Record<Action['level'], 'high' | 'watch' | 'info'> = { high: 'high', watch: 'watch', info: 'info' }
const ACTION_TAG: Record<Action['level'], string> = { high: 'Gấp', watch: 'Cần làm', info: 'Để ý' }

function Empty() {
  const { loadSamples } = useStore()
  return (
    <div className="hero">
      <Mascot size={140} />
      <h1>Hết ưu đãi, mỗi tháng bạn trả bao nhiêu?</h1>
      <p className="lead">
        Floaty giúp bạn đọc hiểu khoản vay mua nhà, mua xe, thấy trước tiền trả khi lãi đổi, và nhắc bạn việc cần làm.
      </p>
      <div className="list" style={{ textAlign: 'left', marginTop: 8 }}>
        <a className="li" href="#/them/nhanh/nha">
          <span style={{ flex: 1 }}>
            <b>Nhập nhanh 6 con số</b>
            <p>Số tiền, kỳ hạn, lãi ưu đãi, ngày giải ngân. Khoảng 1 phút, bổ sung sau cũng được.</p>
          </span>
        </a>
        <a className="li" href="#/them">
          <span style={{ flex: 1 }}>
            <b>Chụp hợp đồng để AI đọc</b>
            <p>AI đọc giúp, bạn soát lại từng con số rồi mới tính.</p>
          </span>
        </a>
        <a className="li" href="#/goi-vay">
          <span style={{ flex: 1 }}>
            <b>Chưa vay, đang so vài gói</b>
            <p>Đặt các gói cạnh nhau để thấy mỗi tháng trả bao nhiêu, cả kỳ tốn bao nhiêu.</p>
          </span>
        </a>
      </div>
      <button className="btn sec" onClick={loadSamples}>
        Xem thử với dữ liệu mẫu
      </button>
      <p className="note" style={{ textAlign: 'center' }}>
        Không cần tài khoản. Dữ liệu lưu trong trình duyệt trên máy này.
      </p>
    </div>
  )
}

export function Dashboard() {
  const { loans, profile, today } = useStore()
  if (loans.length === 0) return <Empty />

  const ov = overview(loans, today)
  const actions = allActions(loans, today)
  const urgent = actions.filter((a) => a.level === 'high').length
  const todo = actions.filter((a) => a.level !== 'info').length
  const headline = urgent ? `Có ${urgent} việc nên làm sớm` : todo ? `Có ${todo} việc chờ bạn` : 'Tạm thời chưa có gì gấp'
  const active = loans.filter((l) => !l.settled)
  const h = household(loans, profile, today)
  const afford = affordability(h)
  const cash = cashSafety(h, profile)
  const fc = forecast(loans, today, 6, STRESS)
  const fcMax = Math.max(1, ...fc.map((f) => f.stress))
  const hasFc = fc.some((f) => f.base > 0)
  const jumps = active.map((l) => ({ l, j: promoJump(l, today) })).filter((x) => x.j && x.j.date <= addMonths(today, 6))
  const isSample = loans.some((l) => l.isSample)
  const firstGap = active.find((l) => !isTrackable(l, today) && loanState(l, today) === 'draft')

  return (
    <>
      <p className="hi">Floaty</p>
      <h1>{headline}</h1>
      {isSample && (
        <p className="note" style={{ marginTop: 0 }}>
          Đang có khoản vay mẫu, dựng từ chuyện người vay thật đã kể trên báo. Khi nhập khoản vay của bạn, xoá mẫu ở tab Dữ liệu.
        </p>
      )}

      <section className="ov" aria-label="Tổng quan">
        <small>Tổng dư nợ ước tính</small>
        <div className="num">{ov.tracked ? money(ov.balance) : '—'}</div>
        <div className="stats">
          <div>
            <small>Khoản vay đang có</small>
            <b>{ov.count}</b>
          </div>
          <div>
            <small>Đang theo dõi được</small>
            <b>{ov.tracked}</b>
          </div>
        </div>
        <p className="note2">Dư nợ ước tính theo lịch, giả định các kỳ trước đã trả đủ và đúng hạn. Số ngân hàng báo mới là số chính xác.</p>
        <p className="note2">
          {Object.entries(ov.states)
            .map(([s, n]) => `${n} ${STATE_LABEL[s as LoanState].toLowerCase()}`)
            .join(' · ')}
        </p>
      </section>
      {ov.tracked < ov.count && (
        <p className="hint" role="status">
          {ov.count - ov.tracked} khoản chưa đủ số đã xác nhận hoặc chưa giải ngân nên chưa cộng vào.{' '}
          {firstGap && (
            <a className="link" href={`#/vay/${firstGap.id}`}>
              Bổ sung {firstGap.name}
            </a>
          )}
        </p>
      )}

      <section className="sec" aria-labelledby="next-h">
        <div className="sec-h">
          <h2 id="next-h">Kỳ trả tới</h2>
        </div>
        {ov.nextPayments.length === 0 ? (
          <div className="list">
            <div className="li">
              <span>
                <b>Chưa có kỳ trả nào để hiện</b>
                <p>Cần khoản vay đã giải ngân, có số tiền, kỳ hạn, lãi ưu đãi và ngày giải ngân đã xác nhận.</p>
              </span>
            </div>
          </div>
        ) : (
          <>
            <div className="list">
              {ov.nextPayments.map((p) => (
                <a key={p.loanId} className="li" href={`#/vay/${p.loanId}/da-tra`}>
                  <span className="date-chip" aria-hidden="true">
                    <b>{p.date.slice(8)}</b>
                    <span>th {Number(p.date.slice(5, 7))}</span>
                  </span>
                  <span style={{ flex: 1 }}>
                    <b>{p.amount == null ? 'Chưa biết số tiền' : money(p.amount)}</b>
                    <p>
                      {p.name} · ngày {fmtVN(p.date)}
                      {p.amount == null ? ' · chưa biết lãi sau ưu đãi' : ''}
                      {p.recorded > 0 && p.amount != null && p.recorded >= p.amount - 1000 ? ' · bạn đã ghi trả' : ''}
                      {p.recorded > 0 && (p.amount == null || p.recorded < p.amount - 1000) ? ` · đã ghi ${money(p.recorded)}` : ''}
                    </p>
                  </span>
                </a>
              ))}
            </div>
            <p className="hint">
              Tổng phải trả trong 30 ngày tới: <b>{money(ov.due30)}</b>
              {ov.due30Partial ? ', chưa gồm kỳ chưa biết lãi' : ''}. Số tiền theo lịch ước tính, ngân hàng báo mới là số chính xác.
            </p>
          </>
        )}
      </section>

      <section className="sec">
        <div className="sec-h">
          <h2>Việc cần làm</h2>
          {actions.length > 4 && <span className="hint">{actions.length} việc</span>}
        </div>
        {actions.length === 0 ? (
          <div className="list">
            <div className="li">
              <span>
                <b>3 tháng tới chưa có mốc nào</b>
                <p>Gần hết ưu đãi, gần kỳ đổi lãi hay phí trả trước sắp giảm, Floaty sẽ nhắc ở đây.</p>
              </span>
            </div>
          </div>
        ) : (
          <div className="list">
            {actions.slice(0, 4).map((a) => (
              <a key={a.id} className="li" href={a.cta.href}>
                <span style={{ flex: 1 }}>
                  <LevelPill level={ACTION_LEVEL[a.level]}>{ACTION_TAG[a.level]}</LevelPill>
                  <b style={{ marginTop: 6 }}>{a.title}</b>
                  <p>{a.reason}</p>
                  <span className="go">{a.cta.label} →</span>
                </span>
              </a>
            ))}
          </div>
        )}
        {actions.length > 4 && (
          <details className="more">
            <summary>Xem thêm {actions.length - 4} việc</summary>
            <div className="list" style={{ marginTop: 10 }}>
              {actions.slice(4).map((a) => (
                <a key={a.id} className="li" href={a.cta.href}>
                  <span style={{ flex: 1 }}>
                    <b>{a.title}</b>
                    <p>{a.reason}</p>
                    <span className="go">{a.cta.label} →</span>
                  </span>
                </a>
              ))}
            </div>
          </details>
        )}
      </section>

      <section className="sec">
        <div className="sec-h">
          <h2>Sức khoẻ khoản vay</h2>
        </div>
        <div className="list">
          {[afford, cash].map((c) => (
            <a key={c.key} className="li" href="#/thu-chi">
              <span style={{ flex: 1 }}>
                <b>{c.title}</b>
                <p>{c.reason}</p>
              </span>
              <span className="right">
                <LevelPill level={c.level}>{LEVEL_LABEL[c.level]}</LevelPill>
              </span>
            </a>
          ))}
          {active.map((l) => {
            const cs = loanHealth(l, loans, profile, today).filter((c) => c.key === 'rate' || c.key === 'fees' || c.key === 'data')
            const lv = cs.reduce<Level>((m, c) => worse(m, c.level), 'unknown')
            const worst = cs.find((c) => c.level === lv) ?? cs[0]
            return (
              <a key={l.id} className="li" href={`#/vay/${l.id}/suc-khoe`}>
                <span style={{ flex: 1 }}>
                  <b>{l.name}</b>
                  <p>
                    {worst.title}: {worst.reason}
                  </p>
                </span>
                <span className="right">
                  <LevelPill level={lv}>{LEVEL_LABEL[lv]}</LevelPill>
                </span>
              </a>
            )
          })}
        </div>
        <p className="note">Floaty không chấm điểm. Bấm vào từng dòng để xem vì sao.</p>
      </section>

      <section className="sec">
        <div className="sec-h">
          <h2>6 tháng tới</h2>
        </div>
        {hasFc ? (
          <div className="fc">
            {fc.map((f) => (
              <div className="rowm" key={f.ym}>
                <span>T{Number(f.ym.slice(5))}</span>
                <div className="track" aria-label={`Tháng ${f.ym}: ${money(f.base)}${f.stress > f.base ? `, nếu lãi tăng ${STRESS} điểm ${money(f.stress)}` : ''}`}>
                  <i className="s" style={{ width: `${(f.stress / fcMax) * 100}%` }} />
                  <i className="b" style={{ width: `${(f.base / fcMax) * 100}%` }} />
                </div>
                <span className="val">
                  {money(f.base)}
                  {f.partial ? '*' : ''}
                </span>
              </div>
            ))}
            <div className="legend">
              <span>
                <i style={{ background: 'var(--ink)' }} />
                Tiền trả theo lãi hiện tại
              </span>
              <span>
                <i style={{ background: 'repeating-linear-gradient(135deg, var(--high) 0 4px, var(--high-s) 4px 7px)' }} />
                Thêm nếu lãi tăng {STRESS} điểm
              </span>
            </div>
            {fc.some((f) => f.partial) && <p className="hint">* Chưa tính khoản vay chưa biết lãi sau ưu đãi.</p>}
          </div>
        ) : (
          <div className="list">
            <div className="li">
              <span>
                <b>Chưa đủ số để nhìn trước</b>
                <p>Cần ít nhất một khoản vay đã giải ngân, có số tiền, kỳ hạn, lãi ưu đãi và ngày giải ngân.</p>
              </span>
            </div>
          </div>
        )}
        {(jumps.length > 0 || hasFc) && (
          <div className="list" style={{ marginTop: 12 }}>
            {jumps.map(({ l, j }) => (
              <a key={l.id} className="li" href={`#/vay/${l.id}/kich-ban`}>
                <span style={{ flex: 1 }}>
                  <b>Hết ưu đãi {fmtVN(j!.date)}</b>
                  <p>
                    {l.name}: từ {money(j!.before)} lên khoảng {money(j!.after)} mỗi kỳ theo công thức <Term k="lai-co-so">lãi cơ sở</Term> +{' '}
                    <Term k="bien-do">biên độ</Term>.
                  </p>
                </span>
              </a>
            ))}
            {hasFc && (
              <div className="li">
                <span>
                  <b>Nếu lãi cơ sở tăng {STRESS} điểm</b>
                  <p>
                    Tháng cao nhất có thể thêm khoảng {money(Math.max(...fc.map((f) => f.stress - f.base)))}. Chỉ tính từ lần đổi lãi tới của mỗi khoản
                    vay.
                  </p>
                </span>
              </div>
            )}
          </div>
        )}
      </section>

      <section className="sec">
        <div className="sec-h">
          <h2>Khoản vay</h2>
          <a href="#/moc">Lịch mốc</a>
        </div>
        {loans.map((l) => {
          const s = loanState(l, today)
          return (
            <a key={l.id} className="loanrow" href={`#/vay/${l.id}`}>
              <span className={`blob s-${s}`}>
                <KindIcon kind={l.kind} />
              </span>
              <span style={{ flex: 1 }}>
                <b>{l.name}</b>
                <span>{oneLine(l, today)}</span>
              </span>
              <span className="pill" style={{ background: 'var(--bg)' }}>
                {STATE_LABEL[s]}
              </span>
            </a>
          )
        })}
        <a className="btn" href="#/them">
          Thêm khoản vay
        </a>
      </section>
    </>
  )
}
