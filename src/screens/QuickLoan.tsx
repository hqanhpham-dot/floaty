import { useState } from 'react'
import { clearDrafts, useDraft } from '../ui/draft'
import { useStore } from '../App'
import { isISODate } from '../domain/dates'
import { dongIn, parseAmount, parseRate, plural } from '../domain/format'
import { blankLoan } from '../domain/store'
import type { LoanKind, Method } from '../domain/types'
import { useLang } from '../ui/lang'
import { Term, Top } from '../ui/parts'

const T = {
  vi: {
    where: { home: 'Vay mua nhà · nhập nhanh', car: 'Vay mua xe · nhập nhanh' },
    name: { home: 'Vay mua nhà', car: 'Vay mua xe' },
    h1: '6 con số chính',
    lead: 'Đủ để thấy tiền trả trong thời gian ưu đãi. Bước sau, bạn nhập hoặc thử một mức lãi để xem tiền trả khi hết ưu đãi.',
    amount: 'Số tiền vay ban đầu',
    amountHint: 'Là số ngân hàng cho vay lúc đầu, ghi trong hợp đồng. Đây không phải số bạn còn nợ hôm nay: Floaty tự tính số còn nợ theo ngày giải ngân.',
    amountPh: { home: '1,5 tỷ', car: '700 triệu' },
    term: 'Thời hạn vay',
    years: (y: number) => `${y} năm`,
    rate: 'Lãi ưu đãi',
    rateAria: 'Lãi ưu đãi, % một năm',
    ratePh: '8,5',
    rateUnit: '%/năm, trong',
    monthsAria: 'Số tháng ưu đãi',
    monthsUnit: 'tháng',
    date: 'Ngày giải ngân',
    dateHint: 'Ngày ngân hàng chuyển tiền vay.',
    notYet: 'Chưa giải ngân (còn đang cân nhắc hoặc chưa ký)',
    method: 'Cách trả nợ',
    ep: ['Gốc đều', 'kỳ đầu trả nhiều nhất'],
    an: ['Trả góp đều', 'mỗi tháng gần bằng nhau'],
    whatEp: 'Gốc đều là gì?',
    whatAn: 'Trả góp đều là gì?',
    create: 'Xem tiền trả sau ưu đãi',
    createNoPromo: 'Tạo khoản vay',
    fix: (n: number) => `Còn ${n} ô ở trên cần sửa.`,
    note: 'Các số này được ghi là do bạn tự nhập. Khi có hợp đồng, bạn đối chiếu lại ở mục Contract check (tiếng Anh).',
    err: {
      amount: 'Nhập số tiền vay, ví dụ 1,5 tỷ hoặc 700 triệu.',
      term: 'Chọn thời hạn vay.',
      rate: 'Nhập lãi ưu đãi, ví dụ 8,5.',
      months: 'Số tháng ưu đãi phải là số nguyên và không dài hơn thời hạn vay.',
      date: 'Chọn ngày giải ngân.',
      method: 'Chọn cách trả nợ. Nếu chưa rõ, bạn xem lịch trả nợ ngân hàng gửi hoặc hỏi ngân hàng.',
    },
  },
  en: {
    where: { home: 'Home loan · quick entry', car: 'Car loan · quick entry' },
    name: { home: 'Home loan', car: 'Car loan' },
    h1: '6 key numbers',
    lead: 'Enough to see your payments during the promo. In the next step, enter or try a rate to see your payments after it ends.',
    amount: 'Original loan amount',
    amountHint: 'The amount the bank lent you at the start, as written in the contract. Not what you still owe today: Floaty works that out from the disbursement date.',
    amountPh: { home: '1.5b', car: '700m' },
    term: 'Loan term',
    years: (y: number) => `${y} years`,
    rate: 'Promo rate',
    rateAria: 'Promo rate, % a year',
    ratePh: '8.5',
    rateUnit: '% a year, for',
    monthsAria: 'Promo months',
    monthsUnit: 'months',
    date: 'Disbursement date',
    dateHint: 'The day the bank paid out the loan.',
    notYet: 'Not disbursed yet (still deciding or not signed)',
    method: 'Repayment method',
    ep: ['Equal principal', 'first payment is the largest'],
    an: ['Annuity', 'about the same each month'],
    whatEp: 'What is equal principal?',
    whatAn: 'What is an annuity?',
    create: 'See payments after the promo',
    createNoPromo: 'Create loan',
    fix: (n: number) => `${plural(n, 'field above needs', 'fields above need')} fixing.`,
    note: 'These numbers are marked “You entered”. When you have the contract, check them under Contract check.',
    err: {
      amount: 'Enter the loan amount, e.g. 1.5b or 700m.',
      term: 'Choose the loan term.',
      rate: 'Enter the promo rate, e.g. 8.5.',
      months: 'Promo months must be a whole number no longer than the loan term.',
      date: 'Choose the disbursement date.',
      method: 'Choose the repayment method. If unsure, check the schedule your bank sent or ask the bank.',
    },
  },
}

/** Tạo nhanh khoản vay bằng 6 con số chính. Các ô khác bổ sung sau. */
export function QuickLoan({ kind }: { kind: LoanKind }) {
  const { today, upsert } = useStore()
  const [lang] = useLang()
  const t = T[lang]
  const years = kind === 'home' ? [10, 15, 20, 25] : [3, 5, 7, 8]
  const [amount, setAmount] = useDraft(`quick-${kind}-amount`, '')
  const [term, setTerm] = useDraft<number | null>(`quick-${kind}-term`, null)
  const [rate, setRate] = useDraft(`quick-${kind}-rate`, '')
  const [months, setMonths] = useDraft(`quick-${kind}-months`, '12')
  const [date, setDate] = useDraft(`quick-${kind}-date`, today)
  const [notYet, setNotYet] = useDraft(`quick-${kind}-notYet`, false)
  const [method, setMethod] = useDraft<Method | null>(`quick-${kind}-method`, null)
  const [tried, setTried] = useState(false)

  const p = parseAmount(amount)
  const r = parseRate(rate)
  const m = Number(months)
  const errs = {
    amount: p == null || p < 1_000_000 ? t.err.amount : null,
    term: term == null ? t.err.term : null,
    rate: r == null || r <= 0 || r > 30 ? t.err.rate : null,
    months: !Number.isInteger(m) || m < 0 || (term != null && m > term * 12) ? t.err.months : null,
    date: !notYet && !isISODate(date) ? t.err.date : null,
    method: method == null ? t.err.method : null,
  }
  const ok = Object.values(errs).every((e) => e == null)

  const create = () => {
    setTried(true)
    if (!ok) return
    const l = blankLoan(kind, today)
    const promo = m > 0 ? [{ months: m, rate: r! }] : [{ months: 0, rate: r! }]
    const fields = { ...l.fields, principal: 'confirmed', termMonths: 'confirmed', promo: 'confirmed', method: 'confirmed' } as typeof l.fields
    if (!notYet) fields.disbursedOn = 'confirmed'
    upsert({
      ...l,
      name: t.name[kind],
      principal: p!,
      termMonths: term! * 12,
      promo,
      method: method!,
      disbursedOn: notYet ? today : date,
      fields,
      sources: { principal: 'self', termMonths: 'self', promo: 'self', method: 'self', ...(notYet ? {} : { disbursedOn: 'self' as const }) },
    })
    clearDrafts(`quick-${kind}-`)
    // Có ưu đãi thì sang thẳng bước xem tiền trả sau ưu đãi: đó là câu hỏi người vay mang tới.
    window.location.hash = m > 0 ? `#/vay/${l.id}/kich-ban` : `#/vay/${l.id}`
  }
  const e = (k: keyof typeof errs) =>
    tried && errs[k] ? (
      <p className="err" id={`q-err-${k}`}>
        {errs[k]}
      </p>
    ) : null
  const desc = (...ks: (keyof typeof errs)[]) => {
    const ids = ks.filter((k) => tried && errs[k]).map((k) => `q-err-${k}`)
    if (ks.includes('amount')) ids.unshift('q-amt-hint')
    if (ks.includes('date')) ids.unshift('q-date-hint')
    const bad = ks.some((k) => tried && errs[k])
    return ids.length ? { 'aria-describedby': ids.join(' '), ...(bad ? { 'aria-invalid': true as const } : {}) } : {}
  }

  return (
    <div lang={lang}>
      <Top back="#/them" where={t.where[kind]} lang={lang} />
      <h1>{t.h1}</h1>
      <p className="lead">{t.lead}</p>

      <div className="card">
        <label className="lbl" htmlFor="q-amt">{t.amount}</label>
        <div className="inrow">
          <input id="q-amt" className="in" inputMode="decimal" placeholder={t.amountPh[kind]} value={amount} onChange={(e) => setAmount(e.target.value)} {...desc('amount')} />
        </div>
        {p != null && p >= 1_000_000 && <p className="hint">= {dongIn(lang, p)}</p>}
        <p className="hint" id="q-amt-hint">{t.amountHint}</p>
        {e('amount')}
      </div>

      <div className="card">
        <span className="lbl">{t.term}</span>
        <div className="acts" role="group" aria-label={t.term} {...desc('term')}>
          {years.map((y) => (
            <button key={y} type="button" className={`chip ${term === y ? 'on' : ''}`} onClick={() => setTerm(y)} aria-pressed={term === y}>
              {t.years(y)}
            </button>
          ))}
        </div>
        {e('term')}
      </div>

      <div className="card">
        <span className="lbl">
          <Term k="lai-uu-dai" lang={lang}>{t.rate}</Term>
        </span>
        <div className="inrow">
          <input className="in" inputMode="decimal" placeholder={t.ratePh} value={rate} onChange={(e) => setRate(e.target.value)} aria-label={t.rateAria} {...desc('rate')} />
          <span className="unit">{t.rateUnit}</span>
          <input className="in" inputMode="numeric" style={{ maxWidth: 90 }} value={months} onChange={(e) => setMonths(e.target.value.replace(/\D/g, ''))} aria-label={t.monthsAria} {...desc('months')} />
          <span className="unit">{t.monthsUnit}</span>
        </div>
        {e('rate')}
        {e('months')}
      </div>

      <div className="card">
        <label className="lbl" htmlFor="q-date">{t.date}</label>
        <input id="q-date" className="in sm" type="date" value={date} disabled={notYet} onChange={(e) => setDate(e.target.value)} {...desc('date')} />
        <p className="hint" id="q-date-hint">{t.dateHint}</p>
        <label className="hint" style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 10 }}>
          <input type="checkbox" checked={notYet} onChange={(e) => setNotYet(e.target.checked)} />
          {t.notYet}
        </label>
        {e('date')}
      </div>

      <div className="card">
        <span className="lbl">{t.method}</span>
        <div className="seg" role="group" aria-label={t.method} {...desc('method')}>
          <button type="button" className={method === 'equal_principal' ? 'on' : ''} onClick={() => setMethod('equal_principal')} aria-pressed={method === 'equal_principal'}>
            {t.ep[0]}
            <br />
            <small>{t.ep[1]}</small>
          </button>
          <button type="button" className={method === 'annuity' ? 'on' : ''} onClick={() => setMethod('annuity')} aria-pressed={method === 'annuity'}>
            {t.an[0]}
            <br />
            <small>{t.an[1]}</small>
          </button>
        </div>
        <p className="hint">
          <Term k="goc-deu" lang={lang}>{t.whatEp}</Term> · <Term k="tra-deu" lang={lang}>{t.whatAn}</Term>
        </p>
        {e('method')}
      </div>

      <button className="btn" onClick={create}>
        {m > 0 ? t.create : t.createNoPromo}
      </button>
      {tried && !ok && <p className="err" role="alert">{t.fix(Object.values(errs).filter(Boolean).length)}</p>}
      <p className="note">{t.note}</p>
    </div>
  )
}
