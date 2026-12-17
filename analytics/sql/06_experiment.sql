-- Q6. Experiment (Jan-Sep 2026 resets, 50/50 random): 30-day reset warning vs nothing.
-- Primary metric: 30+ DPD within 6 months after reset. Guardrail: refinanced out within 6 months.
with o as (
  select e.warned,
         max(case when p.days_past_due >= 30 then 1 else 0 end) as dpd30,
         max(case when p.outcome = 'refinanced_out' then 1 else 0 end) as left_bank
  from warning_experiment e
  join loans l on l.loan_id = e.loan_id
  join payments p on p.loan_id = e.loan_id and p.month_no between l.promo_months + 1 and l.promo_months + 6
  group by e.loan_id, e.warned
),
g as (
  select warned, count(*) n, sum(dpd30) d, sum(left_bank) x from o group by warned
),
t as (
  select max(case when warned = 0 then n end) n0, max(case when warned = 0 then d end) d0, max(case when warned = 0 then x end) x0,
         max(case when warned = 1 then n end) n1, max(case when warned = 1 then d end) d1, max(case when warned = 1 then x end) x1
  from g
)
select 'dpd30_within_6m' as metric, n0 as control_n, round(100.0 * d0 / n0, 2) as control_pct,
       n1 as warned_n, round(100.0 * d1 / n1, 2) as warned_pct,
       round(100.0 * (1.0 * d1 / n1 - 1.0 * d0 / n0), 2) as diff_pts,
       round((1.0 * d1 / n1 - 1.0 * d0 / n0) / sqrt((1.0 * (d0 + d1) / (n0 + n1)) * (1 - 1.0 * (d0 + d1) / (n0 + n1)) * (1.0 / n0 + 1.0 / n1)), 2) as z
from t
union all
select 'refinanced_out_within_6m', n0, round(100.0 * x0 / n0, 2), n1, round(100.0 * x1 / n1, 2),
       round(100.0 * (1.0 * x1 / n1 - 1.0 * x0 / n0), 2),
       round((1.0 * x1 / n1 - 1.0 * x0 / n0) / sqrt((1.0 * (x0 + x1) / (n0 + n1)) * (1 - 1.0 * (x0 + x1) / (n0 + n1)) * (1.0 / n0 + 1.0 / n1)), 2)
from t;
