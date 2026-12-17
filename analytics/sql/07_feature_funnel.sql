-- Q7. In-app funnel for warned customers: sent -> opened -> compared plans -> took an action.
with steps as (
  select loan_id,
         max(event = 'warning_sent') sent, max(event = 'warning_opened') opened,
         max(event = 'compared_plans') compared,
         max(event in ('set_aside_plan', 'partial_prepay', 'asked_for_call')) acted
  from app_events group by loan_id
)
select 'sent' step, sum(sent) users, 100.0 as pct_of_sent from steps
union all select 'opened', sum(opened), round(100.0 * sum(opened) / sum(sent), 1) from steps
union all select 'compared plans', sum(compared), round(100.0 * sum(compared) / sum(sent), 1) from steps
union all select 'took an action', sum(acted), round(100.0 * sum(acted) / sum(sent), 1) from steps;
