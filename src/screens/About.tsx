import { Top } from '../ui/parts'

/** Floaty là gì, không là gì, dữ liệu đi đâu, con số tính thế nào. Trang công khai, không cần dữ liệu. */
export function About() {
  return (
    <>
      <Top where="About Floaty" />
      <h1>What Floaty does and doesn't do</h1>
      <p className="lead">
        Floaty helps you understand your home or car loan: what you pay next month, how much it rises when the promo ends, and whether prepaying or refinancing is worth it.
      </p>

      <section className="sec">
        <h2>Floaty is not a bank</h2>
        <ul className="tips">
          <li>Floaty doesn't lend, assess applications, refer you to banks or take money from any bank.</li>
          <li>Floaty doesn't connect to your bank account. Every number you rely on is one you entered or checked yourself.</li>
          <li>Results are estimates to help you understand and prepare. They are not an official statement and not personal financial advice. Before you prepay or move your loan, ask your bank for the exact figures.</li>
        </ul>
      </section>

      <section className="sec">
        <h2>Where your data lives</h2>
        <ul className="tips">
          <li>Everything you enter stays in this browser on this device. Floaty has no accounts, no sync between devices and no server that stores your loans.</li>
          <li>Clearing browser data or using private mode loses it. To keep it or move devices, export a backup file under Data.</li>
          <li>Floaty doesn't ask for your name, phone number, account number or contract number, and you never need to enter them.</li>
          <li>Floaty counts a few usage measures (for example, how many loans were added) on this device to improve itself. They are never sent anywhere; you can view and delete them under Data.</li>
        </ul>
      </section>

      <section className="sec">
        <h2>AI contract reading (sample contracts only)</h2>
        <ul className="tips">
          <li>On this public demo, the AI reads only Floaty's two sample contracts. Floaty's server refuses any other image, so photos of real contracts are never sent.</li>
          <li>Why: Floaty uses Google's free Gemini API. On the free tier, Google may use what is sent to improve its products, and Google's reviewers may read it. That is not acceptable for real loan contracts.</li>
          <li>When you tap read, the sample image goes through Floaty's server to Google's Gemini API, hosted outside Vietnam. Floaty doesn't store it or write its contents to logs. To limit abuse, the server keeps your IP address in memory for up to 10 minutes to count requests.</li>
          <li>Every field the AI reads is labelled, shows the line it came from, and isn't used until you check it. Your own loan is always entered by hand.</li>
        </ul>
      </section>

      <section className="sec">
        <h2>How the numbers are calculated</h2>
        <ul className="tips">
          <li>Interest each period = opening balance × annual rate × actual days in the period ÷ 365. A 31-day month has more interest than a 28-day month.</li>
          <li>Payment k falls on the disbursement date plus k months. If that day doesn't exist in the month (e.g. 31 Feb), the last day of the month is used.</li>
          <li>Equal principal: the same principal each period, with falling interest. Annuity: the payment comes from the annuity formula with monthly rate = annual rate ÷ 12, recalculated when the rate changes. Because real interest is charged by the day, the principal part moves a little each period and the final payment can differ by a few hundred thousand to about one million dong.</li>
          <li>After the promo, Floaty uses the rate you logged. If none, it uses the contract's base rate + margin, not below the floor rate if there is one. Base rates change at the bank's discretion, so post-promo figures are always assumptions.</li>
          <li>Banks may round differently, count days differently or change the method when the rate changes. So Floaty's figures can differ from your bank's schedule by a few thousand to a few hundred thousand dong per period.</li>
        </ul>
      </section>

      <section className="sec">
        <h2>Reminders</h2>
        <p className="hint">
          Floaty doesn't send notifications. To get reminders, open “Dates and reminders” in a loan and add the dates to your phone's calendar.
        </p>
      </section>

      <p className="note">
        <a href="#/dieu-khoan">Terms and contact</a>
      </p>
      <p className="note">Floaty is a personal project that shows how I build products. The sample data is built from borrowers' stories in the Vietnamese press and banks' published rates, with sources noted.</p>
    </>
  )
}
