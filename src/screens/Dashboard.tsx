import { blankProfile } from '../domain/store'
import { useStore } from '../App'
import { ACTION_TAG, allActions, type Action } from '../domain/actions'
import { addMonths, fmtVN } from '../domain/dates'
import { promoMonths } from '../domain/calc'
import { STATE_LABEL, loanState } from '../domain/fields'
import { currentFloatRate, forecast, householdPaidNote, isTrackable, overview, promoJump } from '../domain/forecast'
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
    return cr?.source === 'log' ? (cr.fromOffer ? `Lãi ${pct(cr.rate)}, mức ngân hàng chào` : `Lãi hiện tại ${pct(cr.rate)}, bạn đã ghi`) : 'Đã hết ưu đãi, bạn chưa ghi lãi mới'
  }
  return 'Đã tất toán'
}

const ACTION_LEVEL: Record<Action['level'], 'high' | 'watch' | 'info'> = { high: 'high', watch: 'watch', info: 'info' }

/** Đi thử với dữ liệu mẫu: 4 bước, mỗi bước mở một màn có sẵn. Xoá mẫu bằng một nút. */
function SampleTour() {
  const { loans, withUndo, resetSamples } = useStore()
  const home = loans.find((l) => l.id === 'mau-nha') ?? loans.find((l) => l.isSample)
  const realCount = loans.filter((l) => !l.isSample).length
  const steps = home
    ? [
        { href: `#/vay/${home.id}`, t: 'Xem một khoản vay', d: 'Hết ưu đãi thì mỗi tháng trả bao nhiêu, và các con số lấy từ đâu.' },
        { href: `#/vay/${home.id}/kich-ban`, t: 'Thử lãi lên xuống', d: 'Nếu lãi lên 2–3 điểm, tiền trả mỗi tháng đổi thế nào.' },
        { href: `#/vay/${home.id}/thang-nay`, t: 'Kiểm tra hằng tháng', d: 'Việc bạn làm mỗi tháng: ghi lãi mới, ghi lần trả, xem dư nợ.' },
        { href: '#/goi-vay', t: 'So hai gói vay', d: 'Nếu bạn chưa vay hoặc đang định chuyển ngân hàng.' },
      ]
    : []
  return (
    <section className="card tour" aria-labelledby="tour-h">
      <h2 id="tour-h">Bạn đang xem dữ liệu mẫu</h2>
      <p className="hint" style={{ marginTop: 0 }}>
        Các khoản có nhãn “Mẫu” dựng từ chuyện người vay đã kể trên báo, không phải của bạn. Đi thử 4 bước dưới đây để biết Floaty làm được gì. Khi sẵn sàng, bấm “Xoá mẫu và bắt đầu” để nhập khoản vay của bạn.
      </p>
      <ol>
        {steps.map((x) => (
          <li key={x.href}>
            <a href={x.href}>
              <b>{x.t}</b>
              <span>{x.d}</span>
            </a>
          </li>
        ))}
      </ol>
      <button
        className="btn sec"
        onClick={() => {
          withUndo('Đã xoá dữ liệu mẫu', (d) => ({
            ...d,
            loans: d.loans.filter((l) => !l.isSample),
            offers: d.offers.filter((o) => !o.isSample),
            profile: d.profile.isSample ? blankProfile() : d.profile,
          }))
          if (!realCount) window.location.hash = '#/them'
        }}
      >
        {realCount ? 'Xoá dữ liệu mẫu' : 'Xoá mẫu và bắt đầu'}
      </button>
      <button className="link-btn" onClick={resetSamples}>
        Đặt lại mẫu như ban đầu
      </button>
    </section>
  )
}

function Empty() {
  const { loadSamples } = useStore()
  return (
    <div className="hero">
      <Mascot size={140} />
      <h1>Hết ưu đãi, mỗi tháng bạn trả bao nhiêu?</h1>
      <p className="lead">
        Nhiều khoản vay mua nhà, mua xe chỉ có lãi thấp trong vài tháng hoặc vài năm đầu. Sau đó lãi thả nổi, tiền trả mỗi tháng có thể tăng thêm vài triệu đồng. Floaty giúp bạn
        biết trước con số đó, theo dõi từng tháng và hiểu hợp đồng của mình.
      </p>
      <div className="list" style={{ textAlign: 'left', marginTop: 8 }}>
        <a className="li" href="#/them/nhanh/nha">
          <span style={{ flex: 1 }}>
            <b>Nhập nhanh 6 con số</b>
            <p>Số tiền, thời hạn, lãi ưu đãi, ngày giải ngân. Khoảng 1 phút, phần còn lại bổ sung sau.</p>
          </span>
        </a>
        <a className="li" href="#/them">
          <span style={{ flex: 1 }}>
            <b>Chụp hợp đồng để AI đọc</b>
            <p>AI đọc giúp, bạn kiểm lại từng con số trước khi Floaty tính.</p>
          </span>
        </a>
        <a className="li" href="#/goi-vay">
          <span style={{ flex: 1 }}>
            <b>Chưa vay, đang so vài gói</b>
            <p>Đặt các gói cạnh nhau để thấy mỗi tháng trả bao nhiêu, cả thời hạn vay tốn bao nhiêu.</p>
          </span>
        </a>
      </div>
      <button className="btn sec" onClick={loadSamples}>
        Xem thử với dữ liệu mẫu
      </button>
      <p className="note" style={{ textAlign: 'center' }}>
        Không cần tài khoản. Dữ liệu chỉ lưu trong trình duyệt trên máy này. Floaty không kết nối ngân hàng. <a href="#/ve-floaty">Floaty làm gì và không làm gì</a>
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
  const headline = urgent ? `Có ${urgent} việc nên làm sớm` : todo ? `Có ${todo} việc chờ bạn` : 'Hiện chưa có việc gì cần làm'
  const active = loans.filter((l) => !l.settled)
  const h = household(loans, profile, today)
  const afford = affordability(h)
  const cash = cashSafety(h, profile)
  const fc = forecast(loans, today, 6, STRESS)
  const fcMax = Math.max(1, ...fc.map((f) => f.stress))
  const hasFc = fc.some((f) => f.base > 0)
  const jumps = active.map((l) => ({ l, j: promoJump(l, today) })).filter((x) => x.j && x.j.date <= addMonths(today, 6))
  const isSample = loans.some((l) => l.isSample)
  const first = [...ov.nextPayments].sort((a, b) => a.date.localeCompare(b.date))[0]
  const paidNote = householdPaidNote(loans, today)
  const firstGap = active.find((l) => !isTrackable(l, today) && loanState(l, today) === 'draft')

  return (
    <>
      <p className="hi">Floaty</p>
      <h1>{headline}</h1>

      <section className="ov" aria-label="Tháng này bạn cần trả">
        <small>{first ? `Kỳ trả tới, ${fmtVN(first.date)}` : 'Kỳ trả tới'}</small>
        <div className="num">{first ? (first.amount == null ? 'Chưa biết' : money(first.amount)) : '—'}</div>
        <p className="note2" style={{ marginTop: 4 }}>
          {first ? `${first.name}${first.amount == null ? ', chưa biết lãi sau ưu đãi' : ''}${first.amount != null && first.recorded >= first.amount - 1000 ? ', bạn đã ghi trả' : ''}` : 'Chưa có khoản vay nào đang trả.'}
        </p>
        <div className="stats">
          <div>
            <small>30 ngày tới cần trả</small>
            <b>{ov.tracked ? money(ov.due30) : '—'}{ov.due30Partial ? '*' : ''}</b>
          </div>
          <div>
            <small>Dư nợ theo lịch</small>
            <b>{ov.tracked ? money(ov.balance) : '—'}</b>
          </div>
        </div>
        <p className="note2">
          {paidNote.text} Số chính xác xem trong ứng dụng ngân hàng.
          {ov.due30Partial ? ' * Chưa gồm kỳ chưa biết lãi.' : ''}
        </p>
        {paidNote.issues.map((i) => (
          <a key={i.loanId} className="note2 ov-warn" href={`#/vay/${i.loanId}/da-tra`}>
            {i.name}: {i.text}. Dư nợ thật có thể cao hơn. Xem các lần trả →
          </a>
        ))}
      </section>
      {ov.tracked < ov.count && (
        <p className="hint" role="status">
          {ov.count - ov.tracked} khoản chưa được cộng vào vì còn thiếu số hoặc chưa giải ngân.{' '}
          {firstGap && (
            <a className="link" href={`#/vay/${firstGap.id}`}>
              Bổ sung {firstGap.name}
            </a>
          )}
        </p>
      )}

      {isSample && <SampleTour />}

      <section className="sec" aria-labelledby="todo-h">
        <div className="sec-h">
          <h2 id="todo-h">Việc cần làm</h2>
          {actions.length > 3 && <span className="hint">{actions.length} mục</span>}
        </div>
        {actions.length === 0 ? (
          <div className="list">
            <div className="li">
              <span>
                <b>3 tháng tới chưa có mốc nào</b>
                <p>Khi gần hết ưu đãi, sắp tới kỳ đổi lãi hoặc phí trả trước sắp giảm, việc cần làm sẽ hiện ở đây.</p>
              </span>
            </div>
          </div>
        ) : (
          <div className="list">
            {actions.slice(0, 3).map((a) => (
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
        {actions.length > 3 && (
          <details className="more">
            <summary>Xem thêm {actions.length - 3} việc</summary>
            <div className="list" style={{ marginTop: 10 }}>
              {actions.slice(3).map((a) => (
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

      <section className="sec" aria-labelledby="next-h">
        <div className="sec-h">
          <h2 id="next-h">Các kỳ trả sắp tới</h2>
        </div>
        {ov.nextPayments.length === 0 ? (
          <div className="list">
            <div className="li">
              <span>
                <b>Chưa có kỳ trả nào</b>
                <p>Khi khoản vay đã giải ngân và bạn đã kiểm số tiền, kỳ hạn, lãi ưu đãi, ngày giải ngân, các kỳ trả sẽ hiện ở đây.</p>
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
          </>
        )}
      </section>

      {jumps.length > 0 && (
        <section className="sec" aria-labelledby="rate-h">
          <div className="sec-h">
            <h2 id="rate-h">Sắp đổi lãi</h2>
          </div>
        {(
          <div className="list" style={{ marginTop: 12 }}>
            {jumps.map(({ l, j }) => (
              <a key={l.id} className="li" href={`#/vay/${l.id}/kich-ban`}>
                <span style={{ flex: 1 }}>
                  <b>Hết ưu đãi {fmtVN(j!.date)}</b>
                  <p>
                    {l.name}: từ {money(j!.before)} lên khoảng {money(j!.after)} mỗi kỳ
                    {j!.fromLog ? (
                      <>, theo mức lãi {pct(j!.afterRate)} bạn đã ghi.</>
                    ) : (
                      <>
                        {' '}theo công thức <Term k="lai-co-so">lãi cơ sở</Term> + <Term k="bien-do">biên độ</Term>.
                      </>
                    )}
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
      )}

      <section className="sec">
        <div className="sec-h">
          <h2>Khoản vay</h2>
          <a href="#/moc">Lịch khoản vay</a>
        </div>
        {loans.map((l) => {
          const s = loanState(l, today)
          return (
            <a key={l.id} className="loanrow" href={`#/vay/${l.id}`}>
              <span className={`blob s-${s}`}>
                <KindIcon kind={l.kind} />
              </span>
              <span style={{ flex: 1 }}>
                <b>
                  {l.name}
                  {l.isSample && <span className="sample-tag">Mẫu</span>}
                </b>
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
      <section className="sec">
        <div className="sec-h">
          <h2>Khoản vay có đang ổn không</h2>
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
                <div className="track" role="img" aria-label={`Tháng ${f.ym}: ${money(f.base)}${f.stress > f.base ? `, nếu lãi tăng ${STRESS} điểm ${money(f.stress)}` : ''}`}>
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
                <b>Chưa đủ số để tính trước</b>
                <p>Cần ít nhất một khoản vay đã giải ngân, có số tiền, kỳ hạn, lãi ưu đãi và ngày giải ngân.</p>
              </span>
            </div>
          </div>
        )}
      </section>

    </>
  )
}
