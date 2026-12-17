import { useState } from 'react'
import { useStore } from '../App'
import { schedule, summarize } from '../domain/calc'
import { money } from '../domain/format'
import { sampleLoans } from '../domain/samples'
import { Mascot } from '../ui/parts'

/**
 * Trang đầu khi chưa có khoản vay. Song ngữ: mặc định tiếng Việt cho người vay ở Việt Nam, có nút English.
 * Chỉ trang này song ngữ; phần còn lại của app vẫn bằng tiếng Anh.
 * Ví dụ kết quả tính bằng chính bộ tính của Floaty trên khoản vay mẫu "Ms Hà" (CafeF, 28/10/2026), không phụ thuộc ngày hôm nay.
 */
export type LandingLang = 'vi' | 'en'
const KEY = 'floaty.lang'

function readLang(): LandingLang {
  try {
    return localStorage.getItem(KEY) === 'en' ? 'en' : 'vi'
  } catch {
    return 'vi'
  }
}

/** Số tiền kiểu Việt Nam: 12,9 triệu đồng. */
export function trieu(x: number): string {
  return `${(Math.round(x / 100_000) / 10).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} triệu đồng`
}

/** Tiền trả kỳ đầu (đang ưu đãi) và kỳ đầu sau ưu đãi của khoản vay mẫu. */
export function landingExample(): { before: number; after: number; promoMonths: number; promoRate: number; floatRate: number } {
  const loan = sampleLoans('2026-10-28').find((l) => l.id === 'mau-nha')!
  const floatRate = loan.rateLog[0]?.rate ?? 12
  const s = summarize(schedule(loan, { floatRate }))
  return { before: s.firstPayment, after: s.firstFloat?.payment ?? s.firstPayment, promoMonths: loan.promo[0].months, promoRate: loan.promo[0].rate, floatRate }
}

const T = {
  vi: {
    h1: 'Hết lãi ưu đãi, mỗi tháng bạn sẽ trả bao nhiêu?',
    lead: 'Nhiều khoản vay mua nhà, mua xe chỉ có lãi thấp trong vài tháng hoặc vài năm đầu. Sau đó lãi thả nổi và tiền trả mỗi tháng có thể tăng vài triệu đồng. Floaty giúp bạn thấy trước con số đó.',
    exTag: 'Ví dụ, không phải số của bạn',
    exWhat: (p: number, r: number, f: number) => `Vay 1,8 tỷ mua căn hộ, 20 năm, lãi ${r}% trong ${p} tháng đầu, sau đó ${f}%`,
    exNow: 'Đang trả',
    exAfter: 'Sau ưu đãi',
    exDiff: (d: string) => `Tăng khoảng ${d} mỗi tháng.`,
    exSrc: 'Dựa trên câu chuyện của chị Hà (CafeF, 10/2026). Floaty tự giả định thời hạn và cách trả.',
    month: 'đồng/tháng',
    cta: 'Tính cho khoản vay của tôi',
    ctaNote: 'Nhập 6 con số có trong hợp đồng: số tiền vay, thời hạn, lãi ưu đãi, số tháng ưu đãi, ngày giải ngân, cách trả gốc. Mất khoảng 2 đến 5 phút nếu bạn có hợp đồng bên cạnh.',
    sample: 'Xem thử với dữ liệu mẫu',
    offers: 'Chưa vay, đang so các gói vay',
    ai: 'Xem AI đọc một hợp đồng mẫu',
    rateH: 'Lãi sau ưu đãi lấy từ đâu',
    rate1: 'Phần lớn hợp đồng ghi: lãi sau ưu đãi = lãi cơ sở của ngân hàng + biên độ (ví dụ + 3,5%). Ngân hàng tự đổi lãi cơ sở, nên không ai biết trước con số chính xác.',
    rate2: 'Nếu bạn biết hai số này, Floaty tính đúng theo công thức trong hợp đồng. Nếu chưa biết, Floaty cho bạn thử vài mức lãi và ghi rõ đó là giả định. Floaty không tự đặt ra một mức lãi rồi coi đó là số của bạn.',
    dataH: 'Dữ liệu của bạn',
    data: [
      'Không cần tài khoản. Không cần tên, số điện thoại, số tài khoản hay số hợp đồng.',
      'Mọi số bạn nhập chỉ nằm trong trình duyệt trên máy này. Floaty không có máy chủ lưu khoản vay.',
      'Xoá dữ liệu trình duyệt là mất. Hãy xuất file sao lưu trong mục Data (Export backup file) để giữ hoặc chuyển sang máy khác.',
      'Floaty không kết nối với ngân hàng nào.',
    ],
    notBank: 'Floaty không phải ngân hàng. Floaty không cho vay, không giới thiệu khoản vay và không nhận tiền từ ngân hàng nào. Mọi con số là ước tính để bạn hiểu và chuẩn bị, không phải lời khuyên tài chính. Trước khi trả trước hạn hoặc chuyển ngân hàng, hãy hỏi ngân hàng con số chính xác.',
    appNote: 'Các màn hình bên trong app hiện bằng tiếng Anh.',
    about: 'Floaty làm gì và không làm gì',
    terms: 'Điều khoản và liên hệ',
    switchTo: 'English',
  },
  en: {
    h1: 'When your promo rate ends, what will you pay each month?',
    lead: 'Many home and car loans in Vietnam have a low rate only for the first months or years. Then the rate floats and monthly payments can jump by millions of dong. Floaty shows you that number ahead of time.',
    exTag: 'Example, not your numbers',
    exWhat: (p: number, r: number, f: number) => `₫1.8B apartment loan, 20 years, ${r}% for the first ${p} months, then ${f}%`,
    exNow: 'Paying now',
    exAfter: 'After the promo',
    exDiff: (d: string) => `About ${d} more each month.`,
    exSrc: 'Based on Ms Hà’s story (CafeF, Oct 2026). Floaty assumes the term and repayment method.',
    month: '/month',
    cta: 'Work it out for my loan',
    ctaNote: 'Enter 6 numbers from your contract: amount, term, promo rate, promo months, disbursement date and repayment method. About 2 to 5 minutes with the contract at hand.',
    sample: 'Try it with sample data',
    offers: 'Not borrowed yet, comparing offers',
    ai: 'See AI read a sample contract',
    rateH: 'Where the post-promo rate comes from',
    rate1: 'Most contracts say: post-promo rate = the bank’s base rate + a margin (for example + 3.5%). The bank changes its base rate, so nobody knows the exact figure in advance.',
    rate2: 'If you know both numbers, Floaty uses the contract’s formula. If not, Floaty lets you try a few rates and labels them as assumptions. Floaty never makes up a rate and presents it as yours.',
    dataH: 'Your data',
    data: [
      'No account needed. Floaty never asks for your name, phone number, account number or contract number.',
      'Everything you enter stays in this browser on this device. Floaty has no server that stores loans.',
      'Clearing browser data deletes it. Use Export backup file under Data to keep it or move devices.',
      'Floaty doesn’t connect to any bank.',
    ],
    notBank: 'Floaty is not a bank. It doesn’t lend, refer loans or take money from any bank. Every figure is an estimate to help you understand and prepare, not financial advice. Before you prepay or switch banks, ask your bank for the exact figures.',
    appNote: '',
    about: 'What Floaty does and doesn’t do',
    terms: 'Terms and contact',
    switchTo: 'Tiếng Việt',
  },
}

export function Landing() {
  const { loadSamples } = useStore()
  const [lang, setLang] = useState<LandingLang>(readLang)
  const t = T[lang]
  const ex = landingExample()
  const fmt = (x: number) => (lang === 'vi' ? trieu(x) : money(x))
  const big = (x: number) => (lang === 'vi' ? trieu(x).replace(' đồng', '') : money(x))
  const flip = () => {
    const next = lang === 'vi' ? 'en' : 'vi'
    setLang(next)
    try {
      localStorage.setItem(KEY, next)
    } catch {
      /* chế độ riêng tư: vẫn đổi được trong lần xem này */
    }
  }

  return (
    <div lang={lang}>
      <p style={{ textAlign: 'right', margin: '0 4px' }}>
        <button className="link" onClick={flip} lang={lang === 'vi' ? 'en' : 'vi'}>
          {t.switchTo}
        </button>
      </p>
      <div className="hero" style={{ paddingTop: 4 }}>
        <Mascot size={64} />
        <h1>{t.h1}</h1>
        <p className="lead">{t.lead}</p>
      </div>

      <div className="card" aria-label={t.exTag}>
        <span className="pill" style={{ background: "var(--butter)" }}>{t.exTag}</span>
        <p className="hint" style={{ marginTop: 8 }}>{t.exWhat(ex.promoMonths, ex.promoRate, ex.floatRate)}</p>
        <dl className="ex-row">
          <div>
            <dt>{t.exNow}</dt>
            <dd>
              {big(ex.before)}
              <small>{t.month}</small>
            </dd>
          </div>
          <div>
            <dt>{t.exAfter}</dt>
            <dd className="up">
              {big(ex.after)}
              <small>{t.month}</small>
            </dd>
          </div>
        </dl>
        <p style={{ fontWeight: 800, margin: '4px 0 0' }}>{t.exDiff(fmt(ex.after - ex.before))}</p>
        <p className="hint">{t.exSrc}</p>
      </div>

      <a className="btn" href="#/them/nhanh/nha">
        {t.cta}
      </a>
      <p className="note" style={{ marginTop: 10 }}>{t.ctaNote}</p>

      <div className="list" style={{ marginTop: 16 }}>
        <button className="li" style={{ width: '100%', border: 0, background: 'none', textAlign: 'left', cursor: 'pointer', font: 'inherit' }} onClick={loadSamples}>
          <b>{t.sample}</b>
        </button>
        <a className="li" href="#/goi-vay">
          <b>{t.offers}</b>
        </a>
        <a className="li" href="#/them/anh/nha">
          <b>{t.ai}</b>
        </a>
      </div>

      <section className="sec">
        <h2>{t.rateH}</h2>
        <p>{t.rate1}</p>
        <p>{t.rate2}</p>
      </section>

      <section className="sec">
        <h2>{t.dataH}</h2>
        <ul className="tips">
          {t.data.map((d) => (
            <li key={d}>{d}</li>
          ))}
        </ul>
      </section>

      <p className="note">{t.notBank}</p>
      {t.appNote && <p className="note">{t.appNote}</p>}
      <p className="note">
        <a href="#/ve-floaty">{t.about}</a>
      </p>
      <p className="note">
        <a href="#/dieu-khoan">{t.terms}</a>
      </p>
    </div>
  )
}
