import { useState } from 'react'
import { useStore } from '../App'
import { scenario } from '../domain/calc'
import { canFormula, canSchedule, isConfirmed } from '../domain/fields'
import { fmtVN } from '../domain/dates'
import { planningFloatRate, loanNow } from '../domain/forecast'
import { money, pct } from '../domain/format'
import { BASIS_LABEL, insights } from '../domain/insights'
import { PAY_LABEL, periodPays } from '../domain/payments'
import type { Loan } from '../domain/types'
import { Top } from '../ui/parts'

const KIND: Record<Loan['kind'], string> = { home: 'Vay mua nhà', car: 'Vay mua xe' }
const METHOD: Record<Loan['method'], string> = { equal_principal: 'Gốc đều, lãi trên dư nợ giảm dần', annuity: 'Trả đều mỗi kỳ' }

/** Nhìn lại và báo cáo in được (Sprint 3). Mặc định không in tên khoản vay vì tên có thể chứa thông tin cá nhân. */
export function ReportScreen({ loan }: { loan: Loan }) {
  const { today } = useStore()
  const [withName, setWithName] = useState(false)
  const ins = insights(loan, today, money)
  const ready = canSchedule(loan)
  const n = ready ? loanNow(loan, today) : null
  const pays = n ? periodPays(loan, n.rows, n.unknown, today) : []
  const recorded = pays.filter((p) => p.records.length)
  const fr = planningFloatRate(loan, today)
  const base = fr?.rate
  const scen = ready && base != null ? [0, 2, 4].map((d) => ({ d, s: scenario({ ...loan }, base + d) })) : []
  const due = n ? n.rows.findIndex((r) => r.date > today) : -1
  const nextRows = n && due >= 0 ? n.rows.slice(due, due + 12) : []
  const c = (k: keyof Loan['fields']) => isConfirmed(loan, k)

  return (
    <>
      <div className="no-print">
        <Top back={`#/vay/${loan.id}`} where={loan.name} />
      </div>
      <h1>Tóm tắt khoản vay</h1>

      <section aria-labelledby="ins-h">
        <h2 id="ins-h">Điểm chính</h2>
        {ins.unconfirmed > 0 && (
          <p className="hint" role="note">
            Còn {ins.unconfirmed} điều khoản chưa kiểm, nên các số dưới đây có thể đổi khi bạn bổ sung.
          </p>
        )}
        {ins.items.length === 0 ? (
          <p className="hint">Khoản vay chưa giải ngân hoặc còn thiếu số, nên chưa có gì để tóm tắt.</p>
        ) : (
          <div className="list">
            {ins.items.map((i) => (
              <div key={i.key} className="li" style={{ display: 'block' }}>
                <b>{i.title}</b>
                <p>{i.text}</p>
                <p className="hint" style={{ margin: '2px 0 0' }}>
                  {BASIS_LABEL[i.basis]}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="no-print fld" style={{ marginTop: 16 }}>
        <label className="check" style={{ boxShadow: 'none', padding: 0, background: 'none' }}>
          <input type="checkbox" checked={withName} onChange={(e) => setWithName(e.target.checked)} />
          <span>Ghi tên khoản vay vào báo cáo (tên có thể chứa thông tin cá nhân)</span>
        </label>
        <button className="btn" style={{ marginTop: 12 }} onClick={() => window.print()}>
          In hoặc lưu thành PDF
        </button>
        <p className="hint">Trong hộp in, chọn “Lưu dưới dạng PDF”. Báo cáo chỉ tạo trên máy bạn, không gửi đi đâu.</p>
      </div>

      <article className="report" aria-label="Báo cáo khoản vay">
        <h2>Báo cáo khoản vay · {withName ? loan.name : KIND[loan.kind]}</h2>
        <p className="hint">Lập ngày {fmtVN(today)} bằng Floaty. Không phải sao kê ngân hàng.</p>

        <h3>Thông tin khoản vay</h3>
        <dl className="kv">
          <dt>Số tiền vay</dt>
          <dd>{c('principal') ? money(loan.principal) : 'chưa kiểm'}</dd>
          <dt>Ngày giải ngân</dt>
          <dd>{c('disbursedOn') ? fmtVN(loan.disbursedOn) : 'chưa kiểm'}</dd>
          <dt>Thời hạn vay</dt>
          <dd>{c('termMonths') ? `${loan.termMonths} tháng` : 'chưa kiểm'}</dd>
          <dt>Cách trả</dt>
          <dd>{c('method') ? METHOD[loan.method] : 'chưa kiểm'}</dd>
          <dt>Ưu đãi</dt>
          <dd>{c('promo') ? loan.promo.map((p) => `${pct(p.rate)} trong ${p.months} tháng`).join(', ') : 'chưa kiểm'}</dd>
          <dt>Lãi sau ưu đãi</dt>
          <dd>
            {canFormula(loan)
              ? `lãi cơ sở ${pct(loan.baseRate)} + biên độ ${pct(loan.margin)}`
              : fr?.source === 'log'
                ? `${pct(fr.rate)} (mức bạn ghi, từ ${fmtVN(fr.effectiveOn!)}); chưa có công thức lãi cơ sở + biên độ`
                : 'chưa có công thức (lãi cơ sở + biên độ) đã kiểm'}
          </dd>
          <dt>Phí trả trước hạn</dt>
          <dd>{c('prepayFees') ? loan.prepayFees.map((f) => `từ năm ${f.fromYear}: ${pct(f.pct)}`).join('; ') || 'không có' : 'chưa kiểm'}</dd>
          <dt>Bảo hiểm bắt buộc</dt>
          <dd>{c('insurance') ? (loan.insurance.required ? `${money(loan.insurance.viaBank ? loan.insurance.annualPremium : loan.insurance.annualPremiumOutside)}/năm` : 'không') : 'chưa kiểm'}</dd>
        </dl>

        <h3>Lãi suất đã ghi</h3>
        {loan.rateLog.length === 0 ? (
          <p className="hint">Chưa ghi lần đổi lãi nào.</p>
        ) : (
          <table className="sch">
            <thead>
              <tr>
                <th>Áp dụng từ</th>
                <th>Lãi</th>
                <th>Tiền trả ngân hàng báo</th>
              </tr>
            </thead>
            <tbody>
              {[...loan.rateLog]
                .sort((a, b) => a.effectiveOn.localeCompare(b.effectiveOn))
                .map((r) => (
                  <tr key={r.effectiveOn + r.rate}>
                    <td>{fmtVN(r.effectiveOn)}</td>
                    <td>{pct(r.rate)}</td>
                    <td>{r.payment ? money(r.payment) : '—'}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        )}

        <h3>12 kỳ tới (ước tính)</h3>
        {nextRows.length === 0 ? (
          <p className="hint">Chưa đủ số để lập lịch.</p>
        ) : (
          <table className="sch">
            <thead>
              <tr>
                <th>Kỳ</th>
                <th>Ngày</th>
                <th>Lãi</th>
                <th>Tiền trả</th>
                <th>Còn nợ</th>
              </tr>
            </thead>
            <tbody>
              {nextRows.map((r) => (
                <tr key={r.k}>
                  <td>{r.k}</td>
                  <td>{fmtVN(r.date)}</td>
                  {n!.unknown.has(r.k) ? (
                    <td colSpan={3}>Chưa biết lãi</td>
                  ) : (
                    <>
                      <td>{pct(r.rate)}</td>
                      <td>{money(r.payment)}</td>
                      <td>{money(r.closing)}</td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}

        <h3>Các lần trả đã ghi</h3>
        {recorded.length === 0 ? (
          <p className="hint">Chưa ghi lần trả nào.</p>
        ) : (
          <table className="sch">
            <thead>
              <tr>
                <th>Kỳ</th>
                <th>Ước tính</th>
                <th>Đã ghi</th>
                <th>Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {recorded.map((p) => (
                <tr key={p.k}>
                  <td>{p.k}</td>
                  <td>{p.expected == null ? '—' : money(p.expected)}</td>
                  <td>{money(p.paid)}</td>
                  <td>{PAY_LABEL[p.status]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        <h3>Kịch bản lãi sau ưu đãi</h3>
        {scen.length === 0 ? (
          <p className="hint">Chưa biết lãi sau ưu đãi nên chưa có kịch bản.</p>
        ) : (
          <table className="sch">
            <thead>
              <tr>
                <th>Lãi</th>
                <th>Kỳ đầu sau ưu đãi</th>
                <th>Tổng lãi cả thời hạn</th>
              </tr>
            </thead>
            <tbody>
              {scen.map(({ d, s }) => (
                <tr key={d}>
                  <td>
                    {pct(s.rate)}
                    {d ? ` (+${d})` : ''}
                  </td>
                  <td>{s.firstFloat ? money(s.firstFloat.payment) : '—'}</td>
                  <td>{money(s.totalInterest)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        <h3>Giả định và giới hạn</h3>
        <ul className="hint">
          <li>Dư nợ và tiền trả là số ước tính, coi như mọi kỳ trước đã trả đủ và đúng hạn. Số chính xác là số ngân hàng báo.</li>
          <li>Lãi tính theo số ngày thực tế, năm 365 ngày. Kỳ k đến hạn vào ngày giải ngân cộng k tháng.</li>
          <li>Mỗi kịch bản giữ một mức lãi cố định tới hết hạn, còn thực tế lãi đổi theo kỳ điều chỉnh. Đây không phải dự báo.</li>
          <li>Số có thể lệch vài nghìn đồng so với ngân hàng do cách làm tròn.</li>
          <li>Floaty không kết nối ngân hàng. Mọi số liệu do người dùng tự nhập hoặc tự kiểm.</li>
        </ul>
      </article>
    </>
  )
}
