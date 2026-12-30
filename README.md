# Floaty

**Understand your loan. Know what's coming.**

Floaty is a web app (installable on a phone) for people in Vietnam with a home or car loan. It shows how much next month's payment is, how much it will rise when the promo rate ends, roughly how much is still owed, and whether prepaying or switching banks is worth it.

Live: https://floaty-ibow.vercel.app

(floaty-seven.vercel.app is an older duplicate deployment without the AI contract reader. Use the link above.)

Floaty is **not** a bank or a broker. It does not lend, refer loans, connect to bank accounts, or give personal financial advice. Every result is an estimate.

The landing page, quick entry and the post-promo rate screen are in Vietnamese by default, with an English toggle. The other screens are in English, including the sample contracts and sample data. Amounts are in Vietnamese dong (₫). When the AI reads a user's own contract, it quotes the exact line from the document so the user can check it, so a Vietnamese contract produces Vietnamese quotes. URL paths keep their original slugs (for example `#/vay/:id/lich-tra`) so existing links and saved data keep working.

## Users

People with a home or car loan whose promo rate is about to end, who are unsure what they will pay afterwards, who are weighing prepaying or switching banks, and who find bank contracts and schedules hard to read.

The two sample personas are built from borrowers' stories in the press (CafeF, Tiền Phong, Oct 2026): Ms Hà borrowed ₫1.8B for a home at 6% for 18 months, then 12%; Mr K. borrowed ₫353M for a car at 8.2% for 12 months, then 18%.

## Main journey

1. Open the app, read what Floaty does, and try it with sample data (a 4-step guide; clear or reset the sample with one button).
2. Add a loan: quick entry with 6 numbers, the full 6-step form, or a demo of AI reading a sample contract (the public site reads only Floaty's two sample contracts).
3. Check each field. Fields read by AI are labelled and are not used in any calculation until you check them. Fields the AI could not find are listed so you can fill them in.
4. Overview: next payment, amount due in the next 30 days, scheduled balance, loans whose rate is about to change, and things to do.
5. Prepare for a rate change: try higher or lower rates, log the new rate your bank sends, and see the schedule with principal, interest and balance for each payment.
6. Try options: pay extra, keep / prepay / switch banks (with fees), compare new offers.
7. Each month: run the monthly check-in, log real payments, and compare paid amounts with estimates.
8. Over time: loan calendar (payments and key dates), loan health check, and a printable PDF summary.

## Screens

| Screen | Path |
| --- | --- |
| Overview | `#/` |
| Calendar (payments and key dates for the next 3 months) | `#/moc` |
| Loan, entry and checking | `#/vay/:id`, `#/vay/:id/nhap/:step` |
| Repayment schedule | `#/vay/:id/lich-tra` |
| Try rate changes | `#/vay/:id/kich-ban` |
| Keep, prepay or refinance | `#/vay/:id/so-sanh` |
| If you pay extra principal | `#/vay/:id/tra-them` |
| Log a new rate | `#/vay/:id/lai-moi` |
| Payments vs estimates | `#/vay/:id/da-tra` |
| Monthly check-in | `#/vay/:id/thang-nay` |
| Dates and reminders (.ics) | `#/vay/:id/moc` |
| Loan summary | `#/vay/:id/bao-cao` |
| Compare offers | `#/goi-vay` |
| Budget and emergency fund | `#/thu-chi` |
| Data: backup, restore, delete, install | `#/cai-dat` |
| About Floaty, privacy, how it calculates | `#/ve-floaty` |

## How it calculates (fixed rules, no AI)

Code in `src/domain/calc.ts`.

- Interest per payment = opening balance × annual rate × actual days ÷ 36,500, rounded to the dong.
- Payment k falls on the disbursement date + k months; if that day doesn't exist, it moves to the last day of the month.
- Equal principal: principal = balance ÷ payments left.
- Annuity: payment from the annuity formula with monthly rate = annual rate ÷ 12, recalculated when the rate changes or after a prepayment; principal = payment − interest by days; the last payment clears the balance.
- After the promo: the rate the user logged, otherwise base rate + margin (+ the extra margin if insurance is not bought through the bank), never below the floor rate.

The annuity mixes two conventions (monthly annuity, daily interest), so principal per payment moves slightly and the last payment can differ. Example: ₫1B, 20 years, 10%: payment ₫9,650,216, total interest about 0.1% off the monthly formula, last payment about ₫10.93M because of leap years. Floaty does not claim to match any bank's schedule. `src/domain/reference.test.ts` checks the calculator against a separately written implementation for 6 cases (equal principal, annuity, multi-tier promo, day 31, mid-term rate change, prepayment with fee, missing numbers).

## Architecture

- Vite + React 19 + TypeScript, no UI library. Hash routing (`src/App.tsx`).
- Data: `localStorage` key `floaty.v1` (schema v2, with an upgrade from v1). Before a backup is imported, the current data is kept in `floaty.truoc-khi-nhap` so it can be restored. Every number in an imported file is checked before it is applied.
- Formatting: `src/domain/format.ts` (₫ amounts, %, and `parseAmount`, which accepts `1.5b`, `700m`, `500k`, `₫950,000`, and Vietnamese units such as `1,5 tỷ` or `700 triệu`). `src/domain/dates.ts` formats dates as `15 Jan 2027`.
- AI: `api/read.ts` (Vercel Function) sends the image to the Gemini API. The API key lives only on the server. The public site accepts only the two sample contracts in `public/mau/` (checked by SHA-256): the free Gemini tier lets Google use and review submitted content, so real contracts are refused (403 `sample_only`). Same-origin check, soft limit of 10 calls per 10 minutes, image size limit, no logging of content. Without a key it returns 503 and the app offers manual entry.
- PWA: `public/manifest.webmanifest`, `public/sw.js` (file list injected at build time); works offline except for AI. Floaty sends no background notifications.
- `src/domain/`: types, calculator, forecasts, key dates and .ics, field states, to-dos, health checks, payments vs estimates, storage, banned phrases.
- `src/screens/`: screens. `src/ui/parts.tsx`: shared parts.

## Run locally

```bash
npm ci
npm run dev          # http://localhost:5173
```

Add `?hom-nay=2026-12-10` to the URL to fix the date for a demo. `#/mau` loads the sample data and opens in English unless the visitor has already picked a language.

To try AI locally: `npx vercel dev` with `GEMINI_API_KEY` in `.env.local` (never commit this file).

## Environment variables

| Name | Required | Meaning |
| --- | --- | --- |
| `GEMINI_API_KEY` | No | Turns on AI reading of the sample contracts. Without it the app works fully; only the AI part says it is switched off. |
| `FLOATY_AI_ANY_IMAGE` | No | Set to `1` to accept any image. Only for local testing, or after moving the key to a paid Gemini tier and updating the privacy text. |
| `GEMINI_MODEL` | No | Defaults to `gemini-3.6-flash`, falling back to `gemini-3.5-flash-lite` if the model is gone (404). Both are on the Gemini API free tier (checked 14 Dec 2026). |

## Testing

```bash
npm test             # Vitest: calculator, independent reference, backup import, banned phrases, AI results
npm run lint         # oxlint
npm run build        # tsc + vite build
npx vite preview --port 4173 &
npm run smoke        # clicks through the whole flow in Chrome (tools/flow.mjs), incl. AI errors, offline, 360px screens
node tools/pwa-check.cjs
```

GitHub Actions (`.github/workflows/ci.yml`) runs all of the above on every push and checks that the build contains no API key.

## Deploy

1. Vercel, Import repo, framework Vite. No extra build settings.
2. (Optional) Settings → Environment Variables: add `GEMINI_API_KEY` for Production, then Redeploy.
3. Every merge to `main` deploys automatically. `vercel.json` sets security headers and caching for `sw.js`.

## Lender-side analysis

[`analytics/`](analytics/README.md) is a SQL case study on a synthetic book of 40,000 home loans: how big the reset wave is, who crosses an affordability line, whether a 30-day reset warning works in a randomised pilot, and whether it pays off for the bank.

## Known limits

- Data lives in one browser only: no sync, no encryption. It is lost if browser data is cleared; users must export backups themselves.
- Numbers are estimates and can differ from the bank's schedule (rounding, day counting, when the rate changes).
- The base rate after the promo is an assumption; Floaty does not update banks' base rates on its own.
- No notifications; reminders are an .ics file added to the phone calendar.
- On iPhone, the app installed to the Home Screen has storage separate from Safari.
- AI reading needs a connection and a Gemini key. Each device gets a few tries per 10 minutes (counted in server memory, so it is a soft limit). The hard limit is the Gemini free quota: the key has no billing, so there is no cost; when the quota runs out, users are told and can still enter numbers themselves.
- Balances on screens are scheduled balances. Users log the balance their bank reports under "Payments" to see how far off the schedule is; Floaty does not rewrite the schedule from it, because banks treat short and late payments differently.
- Not yet tested by real users on real phones; personas and sample numbers come from the press, not interviews.
