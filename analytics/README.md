# Reset readiness: a SQL case study behind Floaty

Floaty helps a home-loan borrower see what happens when their promo rate ends and the loan moves to a floating rate. This folder asks the same question from the lender's side: **when thousands of loans leave their promo rate, who will struggle, and does warning them early actually help?**

> **All data here is synthetic.** `generate_data.py` builds a fictional book of 40,000 home loans with a fixed seed. The shape follows how Vietnamese home loans are usually sold (a fixed promo rate, then a base rate plus a margin, reset every three months), but every number and every effect is an assumption written into the script. The analysis shows the method, not facts about any real bank.

## The decision
A retail lending team is planning a "30 days before your rate changes" warning, like the one in Floaty. Before rolling it out to everyone they need to know:
1. How many loans reset, and when?
2. How much do payments jump, and who crosses an affordability line?
3. Does a bigger jump lead to more late payments, and to more customers leaving?
4. If capacity is limited, who should get a call instead of an app message?
5. Did a randomised pilot of the warning work, and is it worth the money?

## What the data says (synthetic)

**1. The wave is front-loaded.** 8,018 active loans (about 18,000 bn VND) leave their promo rate in the next 12 months. 886 reset in December 2026 alone, and the biggest payment jumps (average +15%) are in the first two months. `sql/01_reset_wave.sql`

![Reset wave](charts/reset_wave.svg)

**2. About one in six borrowers crosses a 40% payment-to-income line.** Among loans resetting in the next year, 1,350 go from under 40% of income to over 40% after the reset; 1,585 (about 20%) end up above 50%. The 40% line is a common rule of thumb used here for illustration; a bank would use its own policy. `sql/02_affordability.sql`

**3. The jump matters more than the rate.** Loans with a payment jump of 20-30% were 30+ days late within six months about 2.6 times as often as loans with a jump under 10% (7.0% vs 2.7%). They also refinanced to another bank more often (8.3% vs 6.0%). Lates cluster in the first five months after the reset and then fade. `sql/03_shock_vs_outcomes.sql`, `sql/04_event_time_curve.sql`

![Jump vs outcomes](charts/jump_vs_outcomes.svg)
![Event time](charts/event_time.svg)

**4. A simple, explainable priority list.** For the 2,498 loans resetting in the next 90 days, each loan gets a 0-1 score (45% payment jump, 35% payment-to-income after reset, 20% recent late months). With an assumed capacity of 150 calls a week, the top 600 get a call; they average a +22% jump and 52% payment-to-income, against +13% and 38% for the rest. The score uses window functions (`row_number`, running totals) so the team can see how much balance each extra call covers. `sql/05_priority_list.sql`

**5. The pilot worked on lates, but it also pushed customers out.** Loans resetting January-September 2026 were split 50/50 at random.
- 30+ days late within 6 months: 3.66% without the warning vs 2.57% with it (z = -2.9).
- Refinanced out within 6 months: 6.97% vs 9.29% (z = +3.9). Warned customers compared offers and some left.
- The test was large enough: about 3,900 loans per arm were needed to detect this difference on lates, and each arm had about 4,100. `sql/06_experiment.sql`, `sql/09_power.sql`

![Experiment](charts/experiment.svg)

**6. On the stated assumptions, warning everyone loses money.** Using 25m VND per loan that reaches 30+ days late and 18m VND of margin lost per customer who leaves, the warning saves 274m and loses 419m per 1,000 customers, a net of about -147m. It breaks even only if a lost customer costs the bank under about 11.7m. Splitting by payment jump did not rescue it: the warning cut lates more in the high-jump group (7.5% to 6.0%) but exits rose there too. `sql/08_value_model.sql`, `sql/10_who_benefits.sql`

**7. The in-app path leaks.** Of warned customers, 62% opened the message, 34% compared plans and 16% took an action (set money aside, prepaid part, or asked for a call). `sql/07_feature_funnel.sql`

![Funnel](charts/funnel.svg)

## Recommendation
- **Do not roll out the warning on its own.** It helps customers, but on these numbers it costs the bank more in lost customers than it saves in collections.
- **Pair the warning with a retention step.** Customers who open the warning and compare plans are the ones shopping around. Give them a clear next step from their own bank: a rate review, a longer term, or a call.
- **Run the next test with three arms:** no warning / warning only / warning plus retention offer, on the priority list first. Primary metric: 30+ days late within 6 months. Guardrail: refinanced out within 6 months. Decision rule written down before the test starts.
- **Replace the cost assumptions** with finance's real numbers before deciding. The break-even (about 11.7m per lost customer) tells finance exactly which number matters most.

## Limits
- Synthetic data with planted effects: the SQL recovers what the script put in. Real books have seasonality, income changes and partial prepayments this model ignores.
- Income is the declared figure at origination and is never updated.
- The rate path after November 2026 is held flat for the forward-looking queries; real resets follow the base rate at each reset date, as Floaty's own assumptions screen explains.
- No customer was interviewed for this analysis.

## Run it
```
python3 run_all.py   # builds floaty_book.db (SQLite, standard library only), runs sql/*.sql, writes results/*.csv
python3 charts.py    # draws charts/*.svg from the CSVs
```
Tables: `loans`, `payments`, `base_rate`, `warning_experiment`, `app_events` (see `sql/00_schema.sql`).
