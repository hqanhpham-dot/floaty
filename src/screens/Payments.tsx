import { useState } from 'react'
import { useStore } from '../App'
import { canSchedule } from '../domain/fields'
import { fmtVN } from '../domain/dates'
import { bankBalanceCheck, bankBalanceNote, loanNow } from '../domain/forecast'
import { dong, money, parseAmount } from '../domain/format'
import { actualVsEstimate, meaningful, checkPayment, PAY_LABEL, paySummary, periodPays, type PayStatus } from '../domain/payments'
import type { Loan, PaymentRecord } from '../domain/types'
import { useDraft, clearDrafts } from '../ui/draft'
import { LevelPill, Top, NeedBasics } from '../ui/parts'

const PILL: Record<PayStatus, 'good' | 'watch' | 'high' | 'unknown' | 'info'> = {
  paid: 'good',
  partial: 'watch',
  overdue: 'high',
  upcoming: 'info',
  not_tracked: 'unknown',
  recorded: 'info',
}

const amt = (s: string) => (s.trim() === '' ? null : s.trim() === '0' ? 0 : (parseAmount(s) ?? Number.NaN))

export function PaymentsScreen({ loan }: { loan: Loan }) {
  const { today, withUndo } = useStore()
  const [all, setAll] = useState(false)
  const [tried, setTried] = useState(false)
  const key = `pay-${loan.id}-`
  if (!canSchedule(loan))
    return (
      <>
        <Top back={`#/vay/${loan.id}`} where={loan.name} />
        <h1>Các lần trả</h1>
        <NeedBasics loanId={loan.id} why="biết mỗi kỳ cần trả bao nhiêu" />
      </>
    )
  return <PaymentsBody loan={loan} today={today} withUndo={withUndo} all={all} setAll={setAll} tried={tried} setTried={setTried} draftKey={key} />
}

function PaymentsBody({
  loan,
  today,
  withUndo,
  all,
  setAll,
  tried,
  setTried,
  draftKey,
}: {
  loan: Loan
  today: string
  withUndo: ReturnType<typeof useStore>['withUndo']
  all: boolean
  setAll: (v: boolean) => void
  tried: boolean
  setTried: (v: boolean) => void
  draftKey: string
}) {
  const n = loanNow(loan, today)
  const pays = periodPays(loan, n.rows, n.unknown, today)
  const sum = paySummary(loan, pays)
  const ave = actualVsEstimate(pays, n.rows)
  const due = pays.filter((p) => p.date <= today).length
  const firstOpen = pays.find((p) => p.k <= due + 1 && (p.status === 'overdue' || p.status === 'partial' || p.status === 'upcoming'))
  const defK = firstOpen?.k ?? Math.min(due + 1, loan.termMonths)
  const [k, setK] = useDraft(`${draftKey}k`, String(defK))
  const [paidOn, setPaidOn] = useDraft(`${draftKey}on`, today)
  const [amount, setAmount] = useDraft(`${draftKey}amt`, '')
  const [pr, setPr] = useDraft(`${draftKey}pr`, '')
  const [it, setIt] = useDraft(`${draftKey}it`, '')
  const [fe, setFe] = useDraft(`${draftKey}fe`, '')
  const [note, setNote] = useDraft(`${draftKey}note`, '')
  const kNum = Number(k)
  const target = pays.find((p) => p.k === kNum)
  const draft = { k: kNum, paidOn, amount: amt(amount), principal: amt(pr), interest: amt(it), fees: amt(fe) }
  const bad = (x: number | null) => x != null && Number.isNaN(x)
  const errs = checkPayment(draft, loan, today)
  if (bad(draft.amount)) errs.amount = 'Floaty chưa hiểu số tiền này. Bạn viết lại, ví dụ 12,8 triệu.'
  for (const f of ['principal', 'interest', 'fees'] as const) if (bad(draft[f])) errs[f] = 'Floaty chưa hiểu số tiền này.'
  const err = (f: keyof typeof errs) =>
    tried && errs[f] ? (
      <p className="err" id={`pay-err-${f}`}>
        {errs[f]}
      </p>
    ) : null
  const aria = (f: keyof typeof errs) => (tried && errs[f] ? { 'aria-invalid': true as const, 'aria-describedby': `pay-err-${f}` } : {})

  const save = () => {
    setTried(true)
    if (Object.keys(errs).length) return
    const rec: PaymentRecord = {
      id: `pay-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      k: kNum,
      paidOn,
      amount: draft.amount!,
      principal: draft.principal,
      interest: draft.interest,
      fees: draft.fees,
      note: note.trim() || undefined,
      recordedAt: new Date().toISOString(),
    }
    withUndo(`Đã ghi lần trả kỳ ${kNum}`, (d) => ({
      ...d,
      loans: d.loans.map((l) =>
        l.id === loan.id
          ? {
              ...l,
              payments: [...l.payments, rec],
              history: [...l.history, { at: rec.recordedAt, field: 'payments', label: `Ghi lần trả kỳ ${kNum}`, from: '', to: `${money(rec.amount)} ngày ${fmtVN(paidOn)}` }].slice(-120),
            }
          : l,
      ),
    }))
    clearDrafts(draftKey)
    setAmount('')
    setPr('')
    setIt('')
    setFe('')
    setNote('')
    setTried(false)
  }
  const del = (p: PaymentRecord) =>
    withUndo(`Đã xoá lần trả kỳ ${p.k}`, (d) => ({
      ...d,
      loans: d.loans.map((l) =>
        l.id === loan.id
          ? {
              ...l,
              payments: l.payments.filter((x) => x.id !== p.id),
              history: [...l.history, { at: new Date().toISOString(), field: 'payments', label: `Xoá lần trả kỳ ${p.k}`, from: `${money(p.amount)} ngày ${fmtVN(p.paidOn)}`, to: '' }].slice(-120),
            }
          : l,
      ),
    }))

  const visible = all ? [...pays].reverse() : pays.filter((p) => p.k <= due + 2 && p.k >= due - 9).reverse()
  const options = pays.filter((p) => p.k <= due + 3)

  return (
    <>
      <Top back={`#/vay/${loan.id}`} where={loan.name} />
      <h1>Các lần trả</h1>
      <p className="lead">Sau mỗi lần trả, bạn ghi lại để biết kỳ nào đã đủ, kỳ nào còn thiếu. Floaty không tự đánh dấu là đã trả.</p>

      <div className="card" aria-live="polite">
        {sum.start == null ? (
          <p style={{ margin: 0 }}>Bạn chưa ghi lần trả nào. Các kỳ đã qua hiện là “Chưa ghi”, Floaty không coi là quá hạn.</p>
        ) : (
          <>
            <p style={{ margin: 0 }}>
              Bạn bắt đầu ghi từ kỳ {sum.start}. Tổng đã ghi: <b>{money(sum.totalPaid)}</b>.
            </p>
            <p className="hint">
              {(['paid', 'partial', 'overdue', 'recorded'] as const)
                .filter((s) => sum.counts[s])
                .map((s) => `${sum.counts[s]} kỳ ${PAY_LABEL[s].toLowerCase()}`)
                .join(' · ') || 'Chưa có kỳ nào đủ để so.'}
            </p>
          </>
        )}
      </div>

      {ave.periods > 0 && <ActualVsEstimateCard ave={ave} />}

      <BankBalanceCard loan={loan} />

      <section className="card" aria-labelledby="pay-form-h">
        <h2 id="pay-form-h" style={{ margin: '0 0 8px', fontSize: 18 }}>
          Ghi một lần trả
        </h2>
        <label className="lbl" htmlFor="pay-k">
          Kỳ
        </label>
        <select id="pay-k" className="in sm" value={k} onChange={(e) => setK(e.target.value)} {...aria('k')}>
          {options.map((p) => (
            <option key={p.k} value={p.k}>
              Kỳ {p.k}, đến hạn {fmtVN(p.date)}
              {p.expected != null ? `, khoảng ${money(p.expected)}` : ''} ({PAY_LABEL[p.status].toLowerCase()})
            </option>
          ))}
        </select>
        {err('k')}
        <label className="lbl" htmlFor="pay-on" style={{ marginTop: 12 }}>
          Ngày trả
        </label>
        <input id="pay-on" className="in sm" type="date" max={today} value={paidOn} onChange={(e) => setPaidOn(e.target.value)} {...aria('paidOn')} />
        {err('paidOn')}
        <label className="lbl" htmlFor="pay-amt" style={{ marginTop: 12 }}>
          Số tiền đã trả
        </label>
        <div className="inrow">
          <input
            id="pay-amt"
            className="in sm"
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder={target?.expected != null ? `ví dụ ${money(target.expected)}` : 'ví dụ 12,8 triệu'}
            {...aria('amount')}
          />
          <span className="unit">đồng</span>
        </div>
        {draft.amount != null && draft.amount > 0 && <p className="hint">= {dong(draft.amount)}</p>}
        {target?.expected != null && amount.trim() === '' && (
          <button type="button" className="chip" style={{ marginTop: 8 }} onClick={() => setAmount(String(target.expected))}>
            Điền số ước tính: {money(target.expected)}
          </button>
        )}
        {err('amount')}
        <details style={{ marginTop: 12 }}>
          <summary className="hint" style={{ cursor: 'pointer', fontWeight: 800 }}>
            Tách gốc, lãi, phí theo sao kê (không bắt buộc)
          </summary>
          {(
            [
              ['principal', 'Gốc', pr, setPr],
              ['interest', 'Lãi', it, setIt],
              ['fees', 'Phí phát sinh (phạt trễ hạn, phí khác)', fe, setFe],
            ] as const
          ).map(([f, label, v, set]) => (
            <div key={f} style={{ marginTop: 8 }}>
              <label className="lbl" htmlFor={`pay-${f}`}>
                {label}
              </label>
              <input id={`pay-${f}`} className="in sm" inputMode="decimal" value={v} onChange={(e) => set(e.target.value)} {...aria(f)} />
              {err(f)}
            </div>
          ))}
        </details>
        <label className="lbl" htmlFor="pay-note" style={{ marginTop: 12 }}>
          Ghi chú (không bắt buộc)
        </label>
        <input id="pay-note" className="in sm" maxLength={120} value={note} onChange={(e) => setNote(e.target.value)} placeholder="ví dụ: trả qua app, ngân hàng thu thêm phí SMS" />
        <button className="btn" style={{ marginTop: 14 }} onClick={save}>
          Ghi lại
        </button>
        {tried && Object.keys(errs).length > 0 && (
          <p className="err" role="alert">
            Còn {Object.keys(errs).length} ô cần sửa ở trên.
          </p>
        )}
      </section>

      <h2>Từng kỳ</h2>
      <div className="list">
        {visible.map((p) => (
          <div key={p.k} className="li" style={{ display: 'block' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'center' }}>
              <b>
                Kỳ {p.k} · {fmtVN(p.date)}
              </b>
              <LevelPill level={PILL[p.status]}>{PAY_LABEL[p.status]}</LevelPill>
            </div>
            <p>
              Ước tính: {p.expected == null ? 'chưa biết lãi' : money(p.expected)}
              {p.paid > 0 ? ` · đã ghi ${money(p.paid)}` : ''}
              {p.status === 'partial' && p.expected != null ? ` · còn thiếu khoảng ${money(p.expected - p.paid)}` : ''}
            </p>
            {p.records.map((r) => (
              <div key={r.id} className="hint" style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
                <span>
                  {fmtVN(r.paidOn)}: {money(r.amount)}
                  {r.principal != null ? ` (gốc ${money(r.principal)}` : ''}
                  {r.principal != null && r.interest != null ? `, lãi ${money(r.interest)}` : ''}
                  {r.principal != null ? ')' : ''}
                  {r.fees ? `, phí ${money(r.fees)}` : ''}
                  {r.note ? ` · ${r.note}` : ''}
                </span>
                <button className="link" onClick={() => del(r)} aria-label={`Xoá lần trả ${money(r.amount)} ngày ${fmtVN(r.paidOn)}`}>
                  Xoá
                </button>
              </div>
            ))}
          </div>
        ))}
      </div>
      {!all && pays.length > visible.length && (
        <button className="btn sec" onClick={() => setAll(true)}>
          Xem cả {pays.length} kỳ
        </button>
      )}
      <p className="note">
        “Ước tính” là số Floaty tính từ thông tin khoản vay bạn nhập, có thể lệch vài nghìn đồng so với ngân hàng. Dư nợ trên các màn khác
        vẫn là ước tính theo lịch. Các lần trả bạn ghi dùng để đối chiếu với sao kê. Muốn biết lịch lệch bao nhiêu so với thực tế, bạn
        ghi dư nợ ngân hàng báo ở trên.
      </p>
    </>
  )
}

export function ActualVsEstimateCard({ ave }: { ave: ReturnType<typeof actualVsEstimate> }) {
  const gap = ave.paid - ave.expected
  return (
    <section className="card" aria-labelledby="ave-h">
      <h2 id="ave-h" style={{ margin: '0 0 6px', fontSize: 18 }}>
        Bạn trả so với ước tính
      </h2>
      <p style={{ margin: 0 }}>
        {ave.periods} kỳ có ghi: bạn đã trả <b>{money(ave.paid)}</b>, Floaty ước tính <b>{money(ave.expected)}</b>
        {Math.abs(gap) < 1000 ? ', gần như khớp.' : gap > 0 ? `, bạn trả nhiều hơn ${money(gap)}.` : `, bạn trả ít hơn ${money(-gap)}.`}
      </p>
      {ave.flagged.length > 0 && (
        <ul className="hint" style={{ paddingLeft: 18 }}>
          {ave.flagged.slice(0, 4).map((x) => (
            <li key={x.k}>
              Kỳ {x.k}: {x.diff > 0 ? `trả nhiều hơn ước tính ${money(x.diff)}` : `trả ít hơn ước tính ${money(-x.diff)}`}
            </li>
          ))}
        </ul>
      )}
      {ave.interestFlagged.length > 0 && (
        <p className="hint">
          Ở kỳ {ave.interestFlagged.map((x) => x.k).slice(0, 3).join(', ')}, tiền lãi bạn ghi theo sao kê khác số Floaty tính (ví dụ kỳ {ave.interestFlagged[0].k}: ngân hàng{' '}
          {money(ave.interestFlagged[0].interestRecorded!)}, Floaty {money(ave.interestFlagged[0].interestEstimated)}). Có thể lãi đã đổi mà bạn chưa ghi. Bạn xem thông báo
          lãi gần nhất rồi ghi lại ở mục “Ghi lãi mới”.
        </p>
      )}
      <details className="more">
        <summary>Xem từng kỳ</summary>
        <div style={{ overflowX: 'auto' }}>
          <table className="sch" style={{ marginTop: 8 }}>
            <thead>
              <tr>
                <th>Kỳ</th>
                <th>Ước tính</th>
                <th>Đã trả</th>
                <th>Chênh</th>
              </tr>
            </thead>
            <tbody>
              {ave.list.slice(0, 24).map((x) => (
                <tr key={x.k}>
                  <td>
                    {x.k}
                    <small className="sub">trả {fmtVN(x.paidOn)}</small>
                    {x.notes.length > 0 && <small className="sub note-cell">{x.notes.join('; ')}</small>}
                  </td>
                  <td>{money(x.expected)}</td>
                  <td>{money(x.paid)}</td>
                  <td style={meaningful(x.diff, x.expected) ? { color: 'var(--high)', fontWeight: 900 } : undefined}>
                    {Math.abs(x.diff) < 1000 ? 'khớp' : `${x.diff > 0 ? '+' : '−'}${money(Math.abs(x.diff))}`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      {ave.flagged.length === 0 && ave.interestFlagged.length === 0 && <p className="hint">Không kỳ nào lệch từ 50.000 đ hoặc 1% trở lên, nên chưa có gì cần kiểm.</p>}
      <p className="hint">Số ước tính được tính từ thông tin bạn nhập, không phải số ngân hàng xác nhận. Khi có chênh, số trên sao kê ngân hàng mới là số đúng.</p>
    </section>
  )
}

/** Dư nợ ngân hàng báo: người dùng tự ghi từ sao kê hoặc app ngân hàng. Floaty chỉ đối chiếu, không sửa lịch. */
function BankBalanceCard({ loan }: { loan: Loan }) {
  const { today, withUndo } = useStore()
  const b = loan.bankBalance
  const [amount, setAmount] = useState(b ? String(b.amount) : '')
  const [asOf, setAsOf] = useState(b?.asOf ?? today)
  const [tried, setTried] = useState(false)
  const v = amt(amount)
  const bad = v == null || Number.isNaN(v) || v < 0 || v > loan.principal * 1.5
  const badDate = !/^\d{4}-\d{2}-\d{2}$/.test(asOf) || asOf > today || asOf < loan.disbursedOn
  const chk = bankBalanceCheck(loan, today)
  const save = () => {
    setTried(true)
    if (bad || badDate) return
    withUndo('Đã ghi dư nợ ngân hàng báo', (d) => ({
      ...d,
      loans: d.loans.map((l) =>
        l.id === loan.id
          ? {
              ...l,
              bankBalance: { amount: v as number, asOf },
              history: [...l.history, { at: new Date().toISOString(), field: 'bankBalance', label: 'Dư nợ ngân hàng báo', from: l.bankBalance ? `${money(l.bankBalance.amount)} ngày ${fmtVN(l.bankBalance.asOf)}` : '', to: `${money(v as number)} ngày ${fmtVN(asOf)}` }].slice(-120),
            }
          : l,
      ),
    }))
    setTried(false)
  }
  return (
    <section className="card" aria-labelledby="bank-bal-h">
      <h2 id="bank-bal-h" style={{ margin: '0 0 6px', fontSize: 18 }}>
        Dư nợ ngân hàng báo
      </h2>
      <p className="hint" style={{ marginTop: 0 }}>
        Xem trong app ngân hàng hoặc sao kê, rồi ghi vào đây. Floaty so với dư nợ theo lịch cùng ngày để biết lịch lệch bao nhiêu.
      </p>
      {chk && (
        <p role="status" className={chk.off ? 'warn-box' : undefined} style={{ margin: '0 0 10px' }}>
          {bankBalanceNote(chk)}
        </p>
      )}
      <label className="lbl" htmlFor="bb-amt">
        Dư nợ gốc còn lại
      </label>
      <div className="inrow">
        <input id="bb-amt" className="in sm" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="ví dụ 1,7 tỷ" aria-invalid={(tried && bad) || undefined} aria-describedby={tried && bad ? 'bb-amt-err' : undefined} />
        <span className="unit">đồng</span>
      </div>
      {!bad && v != null && <p className="hint">= {dong(v)}</p>}
      {tried && bad && (
        <p id="bb-amt-err" className="err">
          Nhập dư nợ gốc ngân hàng báo, ví dụ 1,7 tỷ hoặc 850 triệu.
        </p>
      )}
      <label className="lbl" htmlFor="bb-on" style={{ marginTop: 12 }}>
        Số này của ngày
      </label>
      <input id="bb-on" className="in sm" type="date" min={loan.disbursedOn} max={today} value={asOf} onChange={(e) => setAsOf(e.target.value)} aria-invalid={(tried && badDate) || undefined} />
      {tried && badDate && <p className="err">Chọn một ngày từ ngày giải ngân tới hôm nay.</p>}
      <button className="btn sec" style={{ marginTop: 12 }} onClick={save}>
        {b ? 'Cập nhật dư nợ' : 'Lưu dư nợ'}
      </button>
    </section>
  )
}
