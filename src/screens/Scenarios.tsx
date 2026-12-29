import { useEffect, useState } from 'react'
import { useStore } from '../App'
import { canFormula, canSchedule } from '../domain/fields'
import { floatingRate, round2, scenario, schedule } from '../domain/calc'
import { dateIn } from '../domain/dates'
import { moneyIn, parseRate, pctIn, type Lang } from '../domain/format'
import type { Loan } from '../domain/types'
import { useLang } from '../ui/lang'
import { Estimate, Mascot, NeedBasics, Term, Top } from '../ui/parts'
import { belowFloor, floatAssumptions, floatAssumptionsVi } from '../domain/assumptions'
import { planningFloatRate } from '../domain/forecast'

const COLORS = ['var(--sky)', 'var(--butter)', 'var(--coral)']

const T = {
  vi: {
    tryH: 'Thử thay đổi lãi',
    tryWhy: 'thử các mức lãi khác nhau',
    h1: 'Hết ưu đãi, nếu lãi là…',
    leadFormula: (l: Loan) =>
      `Theo hợp đồng bạn đã kiểm: lãi cơ sở ${pctIn('vi', l.baseRate)} + biên độ ${pctIn('vi', l.margin)}${l.insurance.viaBank || !l.insurance.extraMarginIfOutside ? '' : ` + ${pctIn('vi', l.insurance.extraMarginIfOutside)} vì tự mua bảo hiểm`}${l.floorRate != null ? `, không dưới ${pctIn('vi', l.floorRate)}` : ''}. Lãi cơ sở tính tới ${dateIn('vi', l.baseAsOf)}.`,
    leadLogged: (r: number) => `Bạn chưa nhập lãi cơ sở và biên độ, nên Floaty bắt đầu từ mức lãi bạn đã ghi (${pctIn('vi', r)}). Bạn sửa số % ở từng thẻ để thử.`,
    leadEmpty: 'Còn thiếu một số: lãi sau ưu đãi. Nhập số bạn biết, hoặc thử vài mức lãi, để xem mỗi tháng trả bao nhiêu.',
    findH: 'Tìm số này ở đâu?',
    find1: ['Nếu hợp đồng ghi ', 'lãi cơ sở', ' và ', 'biên độ', ', cộng hai số lại. Ví dụ 9% + 3,5% = 12,5%.'],
    find2: 'Nếu chưa biết, bạn có thể hỏi ngân hàng: “Sau ưu đãi, lãi của tôi bằng lãi cơ sở nào cộng bao nhiêu điểm %? Hiện tại là bao nhiêu?”',
    find3: 'Trong lúc chờ, bạn thử vài mức lãi tự chọn. Đó là số giả định, không phải lãi ngân hàng báo.',
    enter: 'Lưu lãi cơ sở và biên độ vào khoản vay (tiếng Anh)',
    promo: 'Trong thời gian ưu đãi',
    first: 'kỳ đầu tiên',
    formula: ['Theo công thức, lãi cơ sở như hiện nay', 'Nếu lãi cơ sở tăng 2 điểm %', 'Nếu lãi cơ sở tăng 4 điểm %'],
    logged: ['Mức lãi bạn đã ghi', 'Nếu cao hơn 2 điểm %', 'Nếu cao hơn 4 điểm %'],
    test: ['Mức lãi thử 1', 'Mức lãi thử 2', 'Mức lãi thử 3'],
    kth: (k: number, d: string) => `kỳ ${k}, ${dateIn('vi', d)}`,
    diff: (d: number) => (d < 0 ? `Ít hơn kỳ đầu tiên ${moneyIn('vi', -d)}` : `Nhiều hơn kỳ đầu tiên ${moneyIn('vi', d)}`),
    interest: 'Tổng lãi cả thời hạn vay:',
    noIns: 'Chưa gồm bảo hiểm (bạn chưa kiểm điều khoản bảo hiểm)',
    ins: 'Bảo hiểm cả thời hạn vay:',
    income: (p: number, drop: boolean) => `${p}% thu nhập${drop ? ' (sau khi giảm 20%)' : ''}`,
    noFloat: 'Khoản vay này không có giai đoạn lãi thả nổi.',
    enterRate: 'Nhập lãi từ 0 đến 40%.',
    drop: 'Thử khi thu nhập giảm 20%',
    dropNote: 'Nhiều người vay kể trên báo rằng thu nhập giảm cũng khó khăn như lãi tăng.',
    budget: 'Nhập thu nhập ở mục Thu chi để xem tiền trả nợ chiếm bao nhiêu phần.',
    budgetLink: 'Nhập thu nhập (tiếng Anh)',
    assumeH: 'Floaty giả định gì về lãi',
    assumeLog: 'Các kỳ thả nổi bắt đầu trước hôm nay dùng mức lãi bạn đã ghi. Từ hôm nay, mỗi thẻ giữ nguyên mức lãi thử tới hết hạn vay để dễ so sánh.',
    assumeFix: 'Mỗi thẻ giữ một mức lãi cố định từ lúc hết ưu đãi tới hết hạn vay để dễ so sánh.',
    home: 'Tới trang khoản vay (tiếng Anh)',
    insH: 'Mua bảo hiểm qua ngân hàng hay tự mua?',
    bank: 'Qua ngân hàng',
    self: 'Tự mua',
    post: 'Lãi sau ưu đãi',
    total: 'Tổng lãi',
    insYears: (y: number) => `Bảo hiểm, ${y} năm`,
    noQuote: 'chưa có báo giá',
    insDiff: (d: string) => `Chênh lệch giữa hai cách: ${d}. Phí bảo hiểm có thể đổi mỗi năm; Floaty giữ nguyên số bạn nhập.`,
    insAsk: 'Bạn hỏi giá bảo hiểm ở nơi khác rồi nhập vào bước Insurance để so hai cách.',
  },
  en: {
    tryH: 'Try rate changes',
    tryWhy: 'try different rates',
    h1: 'If the post-promo rate is…',
    leadFormula: (l: Loan) =>
      `From the contract you checked: base rate ${pctIn('en', l.baseRate)} + margin ${pctIn('en', l.margin)}${l.insurance.viaBank || !l.insurance.extraMarginIfOutside ? '' : ` + ${pctIn('en', l.insurance.extraMarginIfOutside)} for buying your own insurance`}${l.floorRate != null ? `, not below ${pctIn('en', l.floorRate)}` : ''}. Base rate as of ${dateIn('en', l.baseAsOf)}.`,
    leadLogged: (r: number) => `You don't have a base rate and margin yet, so Floaty starts from the rate you logged (${pctIn('en', r)}). Edit the % on each card to test.`,
    leadEmpty: 'One number is missing: the rate after the promo. Enter it if you know it, or try a few rates, to see what you would pay each month.',
    findH: 'Where do I find this number?',
    find1: ['If your contract gives a ', 'base rate', ' and a ', 'margin', ', add them up. For example, 9% + 3.5% = 12.5%.'],
    find2: 'If you don’t know, you could ask your bank: “After the promo, which base rate is my rate built on, and how many points are added? What is it today?”',
    find3: 'While you wait, try a few rates of your own. They are assumptions, not rates your bank quoted.',
    enter: 'Save the base rate and margin to this loan',
    promo: 'During the promo',
    first: 'first payment',
    formula: ['By formula, base rate as today', 'If the base rate rises 2 points', 'If the base rate rises 4 points'],
    logged: ['The rate you logged', 'If 2 points higher', 'If 4 points higher'],
    test: ['Test rate 1', 'Test rate 2', 'Test rate 3'],
    kth: (k: number, d: string) => `payment ${k}, ${dateIn('en', d)}`,
    diff: (d: number) => `${moneyIn('en', Math.abs(d))} ${d < 0 ? 'less' : 'more'} than the first payment`,
    interest: 'Total interest over the term:',
    noIns: 'Insurance not included (insurance terms not checked)',
    ins: 'Insurance over the term:',
    income: (p: number, drop: boolean) => `${p}% of income${drop ? ' (after a 20% drop)' : ''}`,
    noFloat: 'This loan has no floating-rate period.',
    enterRate: 'Enter a rate from 0 to 40%.',
    drop: 'Try a 20% income drop',
    dropNote: 'Many borrowers in the press say an income drop hurts as much as a rate rise.',
    budget: 'Enter your income under Budget to see what share goes to loan payments.',
    budgetLink: 'Enter income',
    assumeH: 'What Floaty assumes about rates',
    assumeLog: 'Floating periods that started before today use the rates you logged. From today, each card holds its test rate fixed to the end of the term, to make comparison easy.',
    assumeFix: 'Each card holds one fixed rate from the end of the promo to the end of the term, to make comparison easy.',
    home: 'Go to the loan page',
    insH: 'Insurance through the bank or on your own?',
    bank: 'Through the bank',
    self: 'On your own',
    post: 'Post-promo rate',
    total: 'Total interest',
    insYears: (y: number) => `Insurance, ${y} years`,
    noQuote: 'no quote yet',
    insDiff: (d: string) => `Difference between the two: ${d}. Premiums can change each year; Floaty keeps the amount you entered.`,
    insAsk: 'Get an insurance quote elsewhere and enter it in the Insurance step to compare both sides.',
  },
}

export function Scenarios({ loan }: { loan: Loan }) {
  const { profile, track, today } = useStore()
  const [lang] = useLang()
  const t = T[lang]
  const money = (n: number) => moneyIn(lang, n)
  const formula = canFormula(loan)
  // Mức gốc để thử: công thức trong hợp đồng, nếu không có thì mức lãi bạn đã ghi. Không có cả hai thì để trống, không tự đặt số.
  const logged = formula ? null : planningFloatRate(loan, today)
  const r0 = formula ? floatingRate(loan) : (logged?.rate ?? null)
  const [rates, setRates] = useState<string[]>(r0 != null ? [r0, r0 + 2, r0 + 4].map((r) => (lang === 'vi' ? String(round2(r)).replace('.', ',') : String(round2(r)))) : ['', '', ''])
  const [drop, setDrop] = useState(false)
  const ready = canSchedule(loan)
  useEffect(() => {
    if (ready) track('scenario_viewed', { loanId: loan.id })
  }, [ready, track, loan.id])

  if (!canSchedule(loan))
    return (
      <div lang={lang}>
        <Top back={`#/vay/${loan.id}`} where={loan.name} lang={lang} />
        <div className="hero">
          <Mascot size={110} mood="think" />
          <h1>{t.tryH}</h1>
          <NeedBasics loanId={loan.id} why={t.tryWhy} lang={lang} />
        </div>
      </div>
    )

  const labels = formula ? t.formula : r0 != null ? t.logged : t.test
  const parsed = rates.map((s) => parseRate(s))
  const results = parsed.map((r) => (r != null && r > 0 && r < 40 ? scenario(loan, r, { rateLog: loan.rateLog, today }) : null))
  const promoPay = schedule(loan, { floatRate: r0 ?? 0 })[0]?.payment ?? 0
  const maxPay = Math.max(promoPay, ...results.map((r) => r?.firstFloat?.payment ?? 0))
  const income = profile.monthlyIncome ? profile.monthlyIncome * (drop ? 0.8 : 1) : null
  const assumptions =
    lang === 'vi'
      ? floatAssumptionsVi(loan, parsed[0] ?? r0 ?? 0)
      : floatAssumptions(loan, { rate: parsed[0] ?? r0 ?? 0, source: formula ? 'formula' : logged ? 'log' : 'input', effectiveOn: logged?.effectiveOn }).slice(1)

  return (
    <div lang={lang}>
      <Top back={`#/vay/${loan.id}`} where={loan.name} lang={lang} />
      <h1>{t.h1}</h1>
      <p className="lead">
        {formula ? t.leadFormula(loan) : r0 != null ? t.leadLogged(r0) : t.leadEmpty}
      </p>

      <div className="card" style={{ padding: '12px 16px' }}>
        <small>{t.promo}</small>
        <div className="r" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <b style={{ fontSize: 22, fontWeight: 900 }}>{money(promoPay)}</b>
          <span style={{ fontSize: 13.5, color: 'var(--ink2)' }}>{t.first}</span>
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
                aria-label={t.test[i]}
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
                {money(r.firstFloat.payment)} <small>{t.kth(r.firstFloat.k, r.firstFloat.date)}</small>
              </p>
              <div className="bar">
                <i style={{ width: `${(r.firstFloat.payment / maxPay) * 100}%` }} />
              </div>
              <div className="meta">
                <span>{t.diff(r.firstFloat.payment - promoPay)}</span>
                <span>{t.interest} {money(r.totalInterest)}</span>
                {loan.fields.insurance !== 'confirmed' && loan.fields.insurance !== 'not_in_contract' ? (
                  <span>{t.noIns}</span>
                ) : (
                  r.insuranceTotal > 0 && <span>{t.ins} {money(r.insuranceTotal)}</span>
                )}
              </div>
              {income && (
                <span className="ratio">
                  {t.income(Math.round((r.firstFloat.payment / income) * 100), drop)}
                </span>
              )}
            </>
          ) : (
            <p style={{ margin: '8px 0 0', fontSize: 14.5 }}>{r ? t.noFloat : t.enterRate}</p>
          )}
          {parsed[i] != null && belowFloor(loan, parsed[i]!, lang) && <p style={{ margin: '6px 0 0', fontSize: 13.5, fontWeight: 800 }}>{belowFloor(loan, parsed[i]!, lang)}</p>}
        </section>
      ))}

      {r0 == null && (
        <section className="card">
          <b>{t.findH}</b>
          <ul className="tips">
            <li>
              {t.find1[0]}
              <Term k="lai-co-so" lang={lang}>{t.find1[1]}</Term>
              {t.find1[2]}
              <Term k="bien-do" lang={lang}>{t.find1[3]}</Term>
              {t.find1[4]}
            </li>
            <li>{t.find2}</li>
            <li>{t.find3}</li>
          </ul>
          <a className="link" href={`#/vay/${loan.id}/nhap/2`}>
            {t.enter}
          </a>
        </section>
      )}

      {profile.monthlyIncome ? (
        <label className="check" style={{ marginTop: 4 }}>
          <input type="checkbox" checked={drop} onChange={(e) => setDrop(e.target.checked)} />
          <span>
            {t.drop}
            <small style={{ display: 'block', color: 'var(--mute)', fontSize: 13 }}>{t.dropNote}</small>
          </span>
        </label>
      ) : (
        <p className="note">
          {t.budget}{' '}
          <a className="link" href="#/thu-chi">
            {t.budgetLink}
          </a>
        </p>
      )}

      {loan.fields.insurance === 'confirmed' && loan.insurance.required && formula && <InsuranceCompare loan={loan} lang={lang} />}
      <details className="card" style={{ boxShadow: 'none' }}>
        <summary style={{ fontWeight: 900, cursor: 'pointer' }}>{t.assumeH}</summary>
        <ul className="hint">
          <li>
            {loan.rateLog.length ? t.assumeLog : t.assumeFix}
          </li>
          {assumptions.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
      </details>
      <a className="btn sec" href={`#/vay/${loan.id}`}>
        {t.home}
      </a>
      <Estimate lang={lang} />
    </div>
  )
}

function InsuranceCompare({ loan, lang }: { loan: Loan; lang: Lang }) {
  const t = T[lang]
  const money = (n: number) => moneyIn(lang, n)
  const pct = (n: number) => pctIn(lang, n)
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
      <h2>{t.insH}</h2>
      <div>
        <div className="cmp">
          <h3>{t.bank}</h3>
          <dl>
            <dt>{t.post}</dt>
            <dd>{pct(rb)}</dd>
            <dt>{t.total}</dt>
            <dd>{money(ib)}</dd>
            <dt>{t.insYears(years)}</dt>
            <dd>{money(pb)}</dd>
          </dl>
          <p className="total">{money(ib + pb)}</p>
        </div>
        <div className="cmp">
          <h3>{t.self}</h3>
          <dl>
            <dt>{t.post}</dt>
            <dd>{pct(rs)}</dd>
            <dt>{t.total}</dt>
            <dd>{money(is)}</dd>
            <dt>{t.insYears(years)}</dt>
            <dd>{known ? money(ps) : t.noQuote}</dd>
          </dl>
          <p className="total">{known ? money(is + ps) : '—'}</p>
        </div>
      </div>
      <p className="note">
        {known
          ? t.insDiff(money(Math.abs(is + ps - (ib + pb))))
          : t.insAsk}
      </p>
    </>
  )
}
