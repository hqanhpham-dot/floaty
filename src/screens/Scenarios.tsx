import { useEffect, useState } from 'react'
import { useStore } from '../App'
import { canFormula, canSchedule } from '../domain/fields'
import { floatingRate, round2, scenario, schedule } from '../domain/calc'
import { fmtVN } from '../domain/dates'
import { money, parseRate, pct } from '../domain/format'
import type { Loan } from '../domain/types'
import { Estimate, Mascot, Top } from '../ui/parts'

const COLORS = ['var(--sky)', 'var(--butter)', 'var(--coral)']

export function Scenarios({ loan }: { loan: Loan }) {
  const formula = canFormula(loan)
  const r0 = formula ? floatingRate(loan) : 13
  const [rates, setRates] = useState<string[]>(
    formula ? [r0, r0 + 2, r0 + 4].map((r) => String(round2(r)).replace('.', ',')) : ['13', '14', '16'],
  )
  const [drop, setDrop] = useState(false)
  const { profile, track } = useStore()
  const ready = canSchedule(loan)
  useEffect(() => {
    if (ready) track('scenario_viewed', { loanId: loan.id })
  }, [ready, track, loan.id])

  if (!canSchedule(loan))
    return (
      <>
        <Top back={`#/vay/${loan.id}`} where={loan.name} />
        <div className="hero">
          <Mascot size={110} mood="think" />
          <h1>Cần thêm vài ô</h1>
          <p className="lead">Để tính kịch bản, Floaty cần số tiền vay, kỳ hạn, cách trả nợ và lãi ưu đãi đã được bạn xác nhận.</p>
          <a className="btn" href={`#/vay/${loan.id}/nhap/0`}>
            Nhập tiếp
          </a>
        </div>
      </>
    )

  const labels = formula
    ? ['Theo công thức hiện tại', 'Lãi cơ sở tăng 2 điểm', 'Lãi cơ sở tăng 4 điểm']
    : ['Mức 1, bạn tự đặt', 'Mức 2, bạn tự đặt', 'Mức 3, bạn tự đặt']
  const parsed = rates.map((s) => parseRate(s))
  const results = parsed.map((r) => (r != null && r > 0 && r < 40 ? scenario(loan, r) : null))
  const promoPay = schedule(loan, { floatRate: r0 })[0]?.payment ?? 0
  const maxPay = Math.max(promoPay, ...results.map((r) => r?.firstFloat?.payment ?? 0))
  const income = profile.monthlyIncome ? profile.monthlyIncome * (drop ? 0.8 : 1) : null

  return (
    <>
      <Top back={`#/vay/${loan.id}`} where={loan.name} />
      <h1>Nếu lãi sau ưu đãi là…</h1>
      <p className="lead">
        {formula
          ? `Công thức bạn đã xác nhận: lãi cơ sở ${pct(loan.baseRate)} + biên độ ${pct(loan.margin)}${loan.insurance.viaBank || !loan.insurance.extraMarginIfOutside ? '' : ` + ${pct(loan.insurance.extraMarginIfOutside)} vì tự mua bảo hiểm`}${loan.floorRate != null ? `, không thấp hơn ${pct(loan.floorRate)}` : ''}. Lãi cơ sở lấy ngày ${fmtVN(loan.baseAsOf)}.`
          : 'Chưa có đủ lãi cơ sở và biên độ, nên đây là các mức bạn tự đặt. Bạn sửa số % ở từng thẻ.'}
      </p>

      <div className="card" style={{ padding: '12px 16px' }}>
        <small>Trong thời gian ưu đãi</small>
        <div className="r" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <b style={{ fontSize: 22, fontWeight: 900 }}>{money(promoPay)}</b>
          <span style={{ fontSize: 13.5, color: 'var(--ink2)' }}>kỳ đầu tiên</span>
        </div>
        <div className="bar" style={{ background: 'var(--bg)' }}>
          <i style={{ width: `${(promoPay / maxPay) * 100}%`, background: 'var(--mute)' }} />
        </div>
      </div>

      {results.map((r, i) => (
        <section className="sc" key={i} style={{ background: COLORS[i] }}>
          <div className="r">
            <b>{labels[i]}</b>
            <span className="inrow" style={{ width: 118 }}>
              <input
                className="in sm"
                aria-label={`Lãi kịch bản ${i + 1}`}
                inputMode="decimal"
                value={rates[i]}
                onChange={(e) => setRates(rates.map((x, j) => (j === i ? e.target.value : x)))}
                style={{ height: 38, background: 'rgba(255,255,255,.75)', border: 0, textAlign: 'right' }}
              />
              <span className="unit" style={{ color: '#3d3530' }}>%</span>
            </span>
          </div>
          {r?.firstFloat ? (
            <>
              <p className="pay" style={{ margin: '4px 0 0' }}>
                {money(r.firstFloat.payment)} <small>kỳ {r.firstFloat.k}, {fmtVN(r.firstFloat.date)}</small>
              </p>
              <div className="bar">
                <i style={{ width: `${(r.firstFloat.payment / maxPay) * 100}%` }} />
              </div>
              <div className="meta">
                <span>Tăng {money(r.firstFloat.payment - promoPay)} so với kỳ đầu</span>
                <span>Tổng lãi cả kỳ vay: {money(r.totalInterest)}</span>
                {r.insuranceTotal > 0 && <span>Bảo hiểm cả kỳ: {money(r.insuranceTotal)}</span>}
              </div>
              {income && (
                <span className="ratio">
                  Bằng {Math.round((r.firstFloat.payment / income) * 100)}% thu nhập{drop ? ' (đã giảm 20%)' : ''}
                </span>
              )}
            </>
          ) : (
            <p style={{ margin: '8px 0 0', fontSize: 14.5 }}>{r ? 'Khoản vay không có kỳ thả nổi.' : 'Nhập một mức lãi từ 0 đến 40%.'}</p>
          )}
        </section>
      ))}

      {profile.monthlyIncome ? (
        <label className="check" style={{ marginTop: 4 }}>
          <input type="checkbox" checked={drop} onChange={(e) => setDrop(e.target.checked)} />
          <span>
            Thử trường hợp thu nhập giảm 20%
            <small style={{ display: 'block', color: 'var(--mute)', fontSize: 13 }}>Nhiều người vay kể rằng thu nhập giảm cũng khó như lãi tăng.</small>
          </span>
        </label>
      ) : (
        <p className="note">
          Nhập thu nhập ở mục Thu chi để xem tiền trả chiếm bao nhiêu phần.{' '}
          <a className="link" href="#/thu-chi">
            Nhập thu nhập
          </a>
        </p>
      )}

      {loan.fields.insurance === 'confirmed' && loan.insurance.required && formula && <InsuranceCompare loan={loan} />}
      <p className="note">Mỗi kịch bản giữ một mức lãi cố định từ khi hết ưu đãi tới hết kỳ vay. Thực tế lãi có thể đổi ở mỗi kỳ điều chỉnh.</p>
      <Estimate />
    </>
  )
}

function InsuranceCompare({ loan }: { loan: Loan }) {
  const years = Math.ceil(loan.termMonths / 12)
  const bank = { ...loan, insurance: { ...loan.insurance, viaBank: true } }
  const self = { ...loan, insurance: { ...loan.insurance, viaBank: false } }
  const rb = floatingRate(bank)
  const rs = floatingRate(self)
  const ib = scenario(bank, rb).totalInterest
  const is = scenario(self, rs).totalInterest
  const pb = loan.insurance.annualPremium * years
  const ps = loan.insurance.annualPremiumOutside * years
  const known = loan.insurance.annualPremiumOutside > 0
  return (
    <>
      <h2>Mua bảo hiểm qua ngân hàng hay tự mua?</h2>
      <div>
        <div className="cmp">
          <h3>Qua ngân hàng</h3>
          <dl>
            <dt>Lãi sau ưu đãi</dt>
            <dd>{pct(rb)}</dd>
            <dt>Tổng lãi</dt>
            <dd>{money(ib)}</dd>
            <dt>Bảo hiểm {years} năm</dt>
            <dd>{money(pb)}</dd>
          </dl>
          <p className="total">{money(ib + pb)}</p>
        </div>
        <div className="cmp">
          <h3>Tự mua</h3>
          <dl>
            <dt>Lãi sau ưu đãi</dt>
            <dd>{pct(rs)}</dd>
            <dt>Tổng lãi</dt>
            <dd>{money(is)}</dd>
            <dt>Bảo hiểm {years} năm</dt>
            <dd>{known ? money(ps) : 'chưa có giá'}</dd>
          </dl>
          <p className="total">{known ? money(is + ps) : '—'}</p>
        </div>
      </div>
      <p className="note">
        {known
          ? `Chênh lệch giữa hai cách: ${money(Math.abs(is + ps - (ib + pb)))}. Phí bảo hiểm có thể đổi mỗi năm; Floaty giữ nguyên mức bạn nhập.`
          : 'Bạn hỏi giá bảo hiểm ở nơi khác rồi nhập vào bước Bảo hiểm để so đủ hai bên.'}
      </p>
    </>
  )
}
