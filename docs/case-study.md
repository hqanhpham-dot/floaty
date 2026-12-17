# Floaty: knowing what your loan costs after the teaser rate ends

**Role:** product owner, designer and builder (solo)
**Timeline:** 10–14 Dec 2026, MVP plus three sprints, two audit rounds, one PM review
**Live:** https://floaty-ibow.vercel.app (try `#/mau` for sample data) · **Code:** github.com/hqanhpham-dot/floaty
**Stack:** Vite, React 19, TypeScript, one Vercel Function for AI. Free tier only, no backend database.

## The problem

Most Vietnamese home and car loans start with a low fixed "promo" rate for 6–24 months, then float at a bank base rate plus a margin. In 2026 floating rates after the promo period rose 2–3 points (Báo Đầu Tư, 29/11/2026). Borrowers told the press the jump caught them out: a Hà Nội family with a 1.8 billion VND mortgage at about 6% for 18 months was told it would move to 11–12% just as household income fell from 55 to 35 million a month (CafeF, 28/10/2026). A car buyer in TP.HCM saw 8.2% become 18% after year one (CafeF, Tiền Phong, 8/10/2026).

The information to see this coming is in the contract, but it is spread across clauses (base rate, margin, reset period, floor, prepayment fees, insurance conditions) that most people never put together.

**Problem statement:** a borrower near the end of a promo period cannot easily answer "what will I pay each month after this, and is paying down or switching banks worth it?"

## Who it is for

People in Vietnam with an existing home or car loan who are close to the end of the promo period. Both personas are built from press stories, not interviews. That is the main open risk, listed below.

## What I decided not to build

- **No bank connection, no account, no server-side data.** Trust is the product. Everything stays in the browser; backup is a file the user owns.
- **No lending, referrals or advice.** Floaty is a calculator and organiser, which keeps it clear of lending and advice regulation and avoids conflicts of interest.
- **No push notifications.** Reminders go into the phone's own calendar as .ics files, so nothing needs a server.
- **No invented numbers.** If the margin or base rate is unknown, Floaty shows "not known yet" and turns the gap into a question to ask the bank. It does not guess.

## Solution

1. **Enter a loan three ways:** six numbers in about a minute, a full six-step form, or a demo of Gemini reading a sample contract. Each AI-read field shows the quoted text it came from and is not used until the user confirms it.
2. **Overview:** next payment, payments in the next 30 days, estimated balance, which loans change rate soon, and a short to-do list.
3. **Before the rate changes:** try +1/+2/+4 points, record the new rate the bank announces, see a schedule split into principal and interest.
4. **Decide:** keep, pay down or refinance with fees and insurance counted, extra-principal simulator, side-by-side offer comparison.
5. **Each month:** record actual payments and compare them with the estimate period by period.
6. **Take it to the bank:** a printable summary and a list of contract questions still unanswered.

## How I made sure the numbers are right

The calculation engine (`src/domain/calc.ts`) is deterministic and never goes through AI. Interest is balance × annual rate × actual days ÷ 365, rounded to the đồng; annuity payments use the monthly formula and are recomputed when the rate changes. Floaty labels every figure as an estimate because banks differ in rounding and day count.

- 158 unit tests, including 6 cases checked against an independently written reference calculator (equal principal, annuity, multi-tier promo, day-31 disbursement, mid-loan rate change, partial prepayment with fees).
- A browser smoke test runs the whole journey in Chrome on every push, including AI errors, offline mode and 360px screens.
- CI checks that the built bundle contains no API key.

## Process

| Round | What changed | Why |
| --- | --- | --- |
| MVP (10/12) | Calculator, loan screens, AI contract reading | Prove the core question can be answered |
| Sprint 1 | 8 P0 calculation fixes: comparison start period, rates by effective date, empty fields no longer read as 0% | An audit found the tool could be confidently wrong |
| Sprint 2–3 | Plainer copy, payment tracking, extra-principal simulator, printable report | Move from one-off calculator to something used monthly |
| Audit 2 + launch | Overdue reminders, data import checks, PWA, monthly check-in | Make it safe to rely on |
| PM review (14/12) | Every screen now uses the rate the user recorded for the promo end date; AI model name fixed with a fallback | Two screens disagreed at the exact moment users need Floaty most, and photo reading had likely stopped working on the live site |
| English UI (14/12) | Whole interface, amounts (₫18.5M), dates (15 Jan 2027), report and calendar reminders moved to English; amount entry accepts both `1.5b` and `1,5 tỷ`; sample contracts redrawn in English; a user's own contract is still quoted word for word | Make the product readable for reviewers outside Vietnam without losing the exact contract wording users check against |

The 14/12 review is a good example of the PM work: a user who has already written down the bank's new rate opened "Keep, prepay or refinance?" and got an empty field with a red error, while the loan page showed the correct post-promo payment. The fix was one shared rule (`planningFloatRate`) applied to seven screens, plus a regression test on the sample data.

## How I would measure success

There is no usage data yet. Floaty records a few events (rate recorded, comparison used, calendar file downloaded) only in the user's own browser and sends nothing. With real users I would look at:

- **Activation:** share of new loans with all six core numbers confirmed in the first session.
- **Core value:** share of loans in promo that have a recorded post-promo rate before the promo ends.
- **Habit:** monthly check-ins completed per active loan.
- **Trust:** share of AI-read fields the user corrects (a quality signal for the AI step).

## What is still open

- **No real users yet.** Next step is 5 moderated sessions with borrowers whose promo ends in the next 6 months, on their own phones.
- **Base rates are entered by hand.** There is no free, stable public source to pull them from, and I chose not to scrape or guess.
- **Photo reading is off on the live demo** until a free Gemini API key is added in Vercel. The app falls back to manual entry and says so.
- **AI reads sample contracts only:** on the free Gemini tier Google may use and review what is sent, so the public site refuses real contract photos (checked on the server). Reading real contracts would need a paid tier and a reviewed privacy notice.
- **Photo reading is slow:** 14–29 seconds per page on the free Gemini tier in live tests. The waiting screen says so; a faster path would be to resize photos in the browser before upload.
- **AI rate limit is soft** (in-memory per function instance). A shared free store would make it firm.

## What I learned

- In money tools, "not known yet" is a feature. Showing a confident wrong number does more damage than showing a gap.
- Consistency across screens matters more than any single screen. The worst bug found was two correct screens using different rules.
- Keeping the scope to "calculator and organiser" made privacy, cost (0 VND a month) and regulation simple at the same time.
