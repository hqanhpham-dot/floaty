-- Q5. Who should the bank (or Floaty) reach first? Loans resetting in the next 90 days,
-- scored on payment jump, PTI after reset and recent late history. Capacity: 150 calls a week
-- for the first 4 weeks (assumption), so the top 600 get a call, the rest get the in-app warning.
with latest as (select rate from base_rate where month = '2026-11-01'),
last_pay as (
  select p.* from payments p
  join (select loan_id, max(month_no) m from payments group by loan_id) x
    on x.loan_id = p.loan_id and x.m = p.month_no
),
late6 as (
  select p.loan_id, sum(case when p.days_past_due > 0 then 1 else 0 end) as late_months_6m
  from payments p join last_pay lp on lp.loan_id = p.loan_id
  where p.month_no > lp.month_no - 6 group by p.loan_id
),
u as (
  select l.loan_id, l.channel,
         date(l.disbursed_on, '+' || l.promo_months || ' months') as reset_month,
         lp.balance_after as balance, lp.payment_due as promo_payment, l.monthly_income,
         max(coalesce(l.floor_rate, 0), (select rate from latest) + l.margin) as f,
         l.term_months - lp.month_no as n, coalesce(late6.late_months_6m, 0) as late_months_6m
  from loans l join last_pay lp on lp.loan_id = l.loan_id left join late6 on late6.loan_id = l.loan_id
  where lp.outcome = 'paid'
    and date(l.disbursed_on, '+' || l.promo_months || ' months') between '2026-12-01' and '2027-02-01'
),
s as (
  select *, balance * (f / 1200) / (1 - power(1 + f / 1200, -n)) as new_payment from u
),
scored as (
  select *, new_payment / promo_payment - 1 as jump, new_payment / monthly_income as pti_after,
         -- simple, explainable score: each part is 0..1, weights are a starting assumption
         0.45 * min(1.0, max(0.0, (new_payment / promo_payment - 1) / 0.35))
       + 0.35 * min(1.0, max(0.0, (new_payment / monthly_income - 0.30) / 0.30))
       + 0.20 * min(1.0, late_months_6m / 2.0) as risk_score
  from s
),
ranked as (
  select *, row_number() over (order by risk_score desc, balance desc) as priority,
         sum(balance) over (order by risk_score desc, balance desc rows unbounded preceding) as cum_balance
  from scored
)
select priority, loan_id, substr(reset_month, 1, 7) as reset_month, channel,
       round(100 * jump, 1) as jump_pct, round(100 * pti_after, 1) as pti_after_pct,
       late_months_6m, round(risk_score, 3) as risk_score,
       case when priority <= 600 then 'call' else 'in-app warning' end as treatment,
       round(cum_balance / 1e9, 1) as cum_balance_bn
from ranked order by priority;
