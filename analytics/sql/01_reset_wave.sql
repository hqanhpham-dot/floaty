-- Q1. How big is the reset wave in the next 12 months?
-- For every active loan whose promo ends Dec 2026 - Nov 2027, estimate the first
-- floating payment with today's base rate (latest month) + margin, floor applied.
with latest as (select rate from base_rate where month = '2026-11-01'),
last_pay as (
  select p.* from payments p
  join (select loan_id, max(month_no) m from payments group by loan_id) x
    on x.loan_id = p.loan_id and x.m = p.month_no
),
upcoming as (
  select l.loan_id,
         date(l.disbursed_on, '+' || l.promo_months || ' months') as reset_month,
         lp.balance_after as balance,
         lp.payment_due as promo_payment,
         max(coalesce(l.floor_rate, 0), (select rate from latest) + l.margin) as float_rate,
         l.term_months - lp.month_no as months_left,
         l.monthly_income
  from loans l join last_pay lp on lp.loan_id = l.loan_id
  where lp.outcome = 'paid'
    and date(l.disbursed_on, '+' || l.promo_months || ' months') between '2026-12-01' and '2027-11-01'
),
priced as (
  select *, balance * (float_rate / 1200) / (1 - power(1 + float_rate / 1200, -months_left)) as float_payment
  from upcoming
)
select substr(reset_month, 1, 7) as reset_month,
       count(*) as loans,
       round(sum(balance) / 1e9, 1) as balance_bn_vnd,
       round(100.0 * avg(float_payment / promo_payment - 1), 1) as avg_payment_jump_pct,
       sum(case when float_payment / promo_payment - 1 >= 0.25 then 1 else 0 end) as loans_jump_25pct_plus
from priced group by 1 order by 1;
