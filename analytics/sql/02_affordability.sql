-- Q2. Who gets squeezed? Payment-to-income (PTI) before and after the coming reset.
with latest as (select rate from base_rate where month = '2026-11-01'),
last_pay as (
  select p.* from payments p
  join (select loan_id, max(month_no) m from payments group by loan_id) x
    on x.loan_id = p.loan_id and x.m = p.month_no
),
priced as (
  select l.loan_id, l.channel, lp.payment_due / l.monthly_income as pti_now,
         lp.balance_after * (r.f / 1200) / (1 - power(1 + r.f / 1200, -(l.term_months - lp.month_no))) / l.monthly_income as pti_after
  from loans l
  join last_pay lp on lp.loan_id = l.loan_id
  join (select l2.loan_id, max(coalesce(l2.floor_rate, 0), (select rate from latest) + l2.margin) as f from loans l2) r on r.loan_id = l.loan_id
  where lp.outcome = 'paid'
    and date(l.disbursed_on, '+' || l.promo_months || ' months') between '2026-12-01' and '2027-11-01'
),
b as (
  select *, case when pti_after < 0.40 then '1: under 40%'
                 when pti_after < 0.50 then '2: 40-50%'
                 when pti_after < 0.60 then '3: 50-60%'
                 else '4: 60%+' end as pti_after_band from priced
)
select pti_after_band, count(*) as loans,
       round(100.0 * count(*) / sum(count(*)) over (), 1) as share_pct,
       round(100.0 * avg(pti_now), 1) as avg_pti_now_pct,
       round(100.0 * avg(pti_after), 1) as avg_pti_after_pct,
       sum(case when pti_now < 0.40 and pti_after >= 0.40 then 1 else 0 end) as crossed_40pct_line
from b group by 1 order by 1;
