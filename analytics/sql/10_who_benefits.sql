-- Q10. Does the warning work better for some customers? Split the experiment by payment jump,
-- then price each segment with the same assumptions as Q8 (25m per 30+ DPD, 18m per exit, 2k per send).
with o as (
  select e.warned,
         case when 1.0 * p1.payment_due / p0.payment_due - 1 >= 0.20 then 'jump 20%+' else 'jump under 20%' end as segment,
         max(case when p.days_past_due >= 30 then 1 else 0 end) as dpd30,
         max(case when p.outcome = 'refinanced_out' then 1 else 0 end) as left_bank
  from warning_experiment e join loans l on l.loan_id = e.loan_id
  join payments p0 on p0.loan_id = l.loan_id and p0.month_no = l.promo_months
  join payments p1 on p1.loan_id = l.loan_id and p1.month_no = l.promo_months + 1
  join payments p on p.loan_id = e.loan_id and p.month_no between l.promo_months + 1 and l.promo_months + 6
  group by e.loan_id, e.warned, segment
),
s as (
  select segment, sum(warned = 0) n0, sum(warned = 1) n1,
         avg(case when warned = 0 then dpd30 end) d0, avg(case when warned = 1 then dpd30 end) d1,
         avg(case when warned = 0 then left_bank end) x0, avg(case when warned = 1 then left_bank end) x1
  from o group by segment
)
select segment, n0 as control_n, n1 as warned_n,
       round(100 * d0, 2) as control_dpd30_pct, round(100 * d1, 2) as warned_dpd30_pct,
       round(100 * x0, 2) as control_exit_pct, round(100 * x1, 2) as warned_exit_pct,
       round((1000 * (d0 - d1) * 25e6 - 1000 * (x1 - x0) * 18e6 - 1000 * 2000) / 1e6, 0) as net_mn_vnd_per_1000
from s order by segment;
