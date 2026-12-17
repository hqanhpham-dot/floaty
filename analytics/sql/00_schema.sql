-- Synthetic mortgage book (see generate_data.py). Money in VND, rates in % per year.
create table loans (
  loan_id integer primary key,
  disbursed_on text,          -- first day of disbursement month
  channel text,               -- branch | developer_partner | online
  principal real,
  term_months integer,
  promo_months integer,       -- fixed promo period
  promo_rate real,
  margin real,                -- floating rate = base rate + margin
  floor_rate real,            -- null if the contract has no floor
  reset_every_months integer,
  monthly_income real         -- declared household income at origination
);
create table payments (
  loan_id integer,
  month_no integer,           -- 1 = first instalment
  due_on text,
  payment_due real,
  annual_rate real,
  days_past_due integer,
  balance_after real,
  outcome text                -- paid | refinanced_out (loan closed early)
);
create table base_rate (month text primary key, rate real);
create table warning_experiment (loan_id integer primary key, warned integer);  -- 1 = got the 30-day reset warning
create table app_events (loan_id integer, event text, event_month text);
create index ix_pay on payments(loan_id, month_no);
