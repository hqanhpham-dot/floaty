import { Top } from '../ui/parts'

/** Điều khoản sử dụng và liên hệ. Trang công khai, ngắn, chữ thường; liên hệ qua GitHub (chủ dự án chọn, không đưa email). */
export const CONTACT_URL = 'https://github.com/hqanhpham-dot/floaty/issues'
export const OWNER_URL = 'https://github.com/hqanhpham-dot'

export function Terms() {
  return (
    <>
      <Top where="Terms and contact" />
      <h1>Terms and contact</h1>
      <p className="lead">Floaty is a free personal project. By using it you agree to the points below.</p>

      <section className="sec">
        <h2>What Floaty is</h2>
        <ul className="tips">
          <li>A tool to estimate loan payments before and after a promo rate ends. It is not a bank, a broker or a financial adviser.</li>
          <li>Every figure is an estimate based on the numbers you enter and the assumptions shown on each screen. Your bank's figures may differ.</li>
          <li>Check with your bank before you prepay, refinance or sign anything. Decisions you make are your own.</li>
        </ul>
      </section>

      <section className="sec">
        <h2>Your data</h2>
        <ul className="tips">
          <li>Loans you enter stay in this browser on this device. Floaty has no accounts and no server that stores them.</li>
          <li>You are responsible for keeping a backup (Data, then Export backup file). Clearing browser data deletes everything.</li>
          <li>The AI demo reads only Floaty's sample contracts. Photos of real contracts are refused. <a href="#/ve-floaty">Details</a></li>
        </ul>
      </section>

      <section className="sec">
        <h2>No warranty</h2>
        <ul className="tips">
          <li>Floaty is provided as is, without any guarantee that it is accurate, complete or always available.</li>
          <li>Floaty may change or stop at any time. Keep your own backup if the numbers matter to you.</li>
        </ul>
      </section>

      <section className="sec">
        <h2>Contact</h2>
        <p>
          Floaty is built and maintained by <a href={OWNER_URL}>hqanhpham-dot on GitHub</a>. For questions, mistakes in a calculation or anything about your
          data, open an issue at <a href={CONTACT_URL}>github.com/hqanhpham-dot/floaty/issues</a>. Issues are public, so don't include your name, contract or
          account details.
        </p>
      </section>
    </>
  )
}
