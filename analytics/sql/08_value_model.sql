-- Q8. Is the warning worth it for the bank? Net value per 1,000 warned customers.
-- Uses the experiment's measured differences plus ASSUMPTIONS that a real team must replace:
--   cost of one loan reaching 30+ DPD (collections + provisioning)  = 25,000,000 VND
--   margin income lost when a customer refinances out (rest of year)   = 18,000,000 VND
--   cost to send one warning (app push + SMS)                          = 2,000 VND
with p as (select 25e6 as cost_dpd, 18e6 as cost_exit, 2000 as cost_send),
o as (
  select e.warned,
         max(case when pm.days_past_due >= 30 then 1 else 0 end) as dpd30,
         max(case when pm.outcome = 'refinanced_out' then 1 else 0 end) as left_bank
  from warning_experiment e join loans l on l.loan_id = e.loan_id
  join payments pm on pm.loan_id = e.loan_id and pm.month_no between l.promo_months + 1 and l.promo_months + 6
  group by e.loan_id, e.warned
),
r as (
  select avg(case when warned = 0 then dpd30 end) d0, avg(case when warned = 1 then dpd30 end) d1,
         avg(case when warned = 0 then left_bank end) x0, avg(case when warned = 1 then left_bank end) x1 from o
)
select round(1000 * (d0 - d1), 1) as fewer_30dpd_per_1000,
       round(1000 * (x1 - x0), 1) as extra_exits_per_1000,
       round(1000 * (d0 - d1) * cost_dpd / 1e6, 0) as saved_mn_vnd,
       round(1000 * (x1 - x0) * cost_exit / 1e6, 0) as lost_margin_mn_vnd,
       round(1000 * cost_send / 1e6, 1) as send_cost_mn_vnd,
       round((1000 * (d0 - d1) * cost_dpd - 1000 * (x1 - x0) * cost_exit - 1000 * cost_send) / 1e6, 0) as net_mn_vnd_per_1000,
       -- break-even: how big can the exit cost be before the warning stops paying off?
       round(((d0 - d1) * cost_dpd - cost_send) / nullif(x1 - x0, 0) / 1e6, 1) as breakeven_exit_cost_mn_vnd
from r, p;
