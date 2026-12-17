-- Q4. Event-time view: 30+ DPD rate by month relative to the reset, high vs low jump.
with resets as (
  select l.loan_id, l.promo_months,
         case when 1.0 * p1.payment_due / p0.payment_due - 1 >= 0.20 then 'jump 20%+' else 'jump under 20%' end as grp
  from loans l
  join payments p0 on p0.loan_id = l.loan_id and p0.month_no = l.promo_months
  join payments p1 on p1.loan_id = l.loan_id and p1.month_no = l.promo_months + 1
  where l.loan_id not in (select loan_id from warning_experiment where warned = 1)
)
select r.grp, p.month_no - r.promo_months - 1 as months_from_reset,
       count(*) as loan_months,
       round(100.0 * avg(case when p.days_past_due >= 30 then 1.0 else 0 end), 2) as pct_30dpd
from resets r join payments p on p.loan_id = r.loan_id
where p.month_no - r.promo_months - 1 between -6 and 9
group by 1, 2 order by 1, 2;
