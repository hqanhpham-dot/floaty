-- Q3. Among loans that already reset (control group and pre-experiment only),
-- does a bigger payment jump mean more late payments and more customers leaving?
with resets as (
  select l.loan_id, l.promo_months,
         1.0 * p1.payment_due / p0.payment_due - 1 as jump
  from loans l
  join payments p0 on p0.loan_id = l.loan_id and p0.month_no = l.promo_months
  join payments p1 on p1.loan_id = l.loan_id and p1.month_no = l.promo_months + 1
  where l.loan_id not in (select loan_id from warning_experiment where warned = 1)
    and date(l.disbursed_on, '+' || (l.promo_months + 6) || ' months') <= '2026-11-01'  -- full 6 months observable
),
outcome as (
  select r.loan_id, r.jump,
         max(case when p.days_past_due >= 30 then 1 else 0 end) as hit_30dpd,
         max(case when p.outcome = 'refinanced_out' then 1 else 0 end) as left_bank
  from resets r
  join payments p on p.loan_id = r.loan_id and p.month_no between r.promo_months + 1 and r.promo_months + 6
  group by r.loan_id, r.jump
)
select case when jump < 0.10 then '1: under +10%'
            when jump < 0.20 then '2: +10% to +20%'
            when jump < 0.30 then '3: +20% to +30%'
            else '4: +30% or more' end as payment_jump,
       count(*) as loans,
       round(100.0 * avg(hit_30dpd), 2) as pct_30dpd_within_6m,
       round(100.0 * avg(left_bank), 2) as pct_refinanced_out_within_6m
from outcome group by 1 order by 1;
