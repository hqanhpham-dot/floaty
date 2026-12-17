-- Q9. Was the experiment big enough? Customers needed per arm to detect the observed
-- 30+ DPD difference with 5% significance (two-sided) and 80% power.
with o as (
  select e.warned, max(case when p.days_past_due >= 30 then 1 else 0 end) as dpd30
  from warning_experiment e join loans l on l.loan_id = e.loan_id
  join payments p on p.loan_id = e.loan_id and p.month_no between l.promo_months + 1 and l.promo_months + 6
  group by e.loan_id, e.warned
),
r as (select avg(case when warned = 0 then dpd30 end) p0, avg(case when warned = 1 then dpd30 end) p1,
             sum(warned = 0) n0, sum(warned = 1) n1 from o)
select round(100 * p0, 2) as control_pct, round(100 * p1, 2) as warned_pct, n0 as control_n, n1 as warned_n,
       cast(power(1.96 * sqrt(2 * ((p0 + p1) / 2) * (1 - (p0 + p1) / 2)) + 0.8416 * sqrt(p0 * (1 - p0) + p1 * (1 - p1)), 2)
            / power(p0 - p1, 2) + 0.999 as integer) as needed_per_arm
from r;
