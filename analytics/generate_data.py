"""Synthetic mortgage book for the Floaty reset-readiness case study.

Everything here is SIMULATED with a fixed seed. No real bank or customer
data is used. The shape follows how Vietnamese home loans are usually sold
(a fixed promo rate, then base rate + margin, reset every few months), but
every number and every effect below is an assumption written into this file.
Because the effects are planted, the SQL can only show that the method finds
them, not that they exist at any real bank.

Run:  python3 generate_data.py   ->  floaty_book.db (SQLite)
"""
import math, random, sqlite3, datetime as dt
from pathlib import Path

random.seed(20261217)
HERE = Path(__file__).parent
DB = HERE / "floaty_book.db"
AS_OF = dt.date(2026, 12, 1)          # analysis date: data runs up to Nov 2026
N_LOANS = 40000

def month_add(d, n):
    y, m = divmod(d.month - 1 + n, 12)
    return dt.date(d.year + y, m + 1, 1)

def months_between(a, b):
    return (b.year - a.year) * 12 + b.month - a.month

# --- base rate (synthetic 12-month deposit reference), monthly, 2022-01 .. 2028-12
base = {}
d = dt.date(2022, 1, 1)
for i in range(84):
    t = i / 12
    # falls through 2024, rises through 2026, flat-ish 2027 (all invented)
    level = 5.4 - 0.9 * math.sin(min(t, 3.2) * 0.9) + (0.55 if t > 4.0 else 0) * min(1, (t - 4.0) / 1.0)
    base[month_add(d, i)] = round(level + random.uniform(-0.05, 0.05), 2)

def annuity(p, r_year, n):
    r = r_year / 1200
    return p / n if r == 0 else p * r / (1 - (1 + r) ** -n)

CHANNELS = [("branch", 0.45), ("developer_partner", 0.35), ("online", 0.20)]
PROMOS = [(6, 6.5, 0.15), (12, 7.0, 0.35), (24, 7.8, 0.30), (36, 8.5, 0.20)]  # months, rate, share

def pick(options):
    r, c = random.random(), 0.0
    for *val, w in options:
        c += w
        if r < c:
            return val
    return val

db_existed = DB.exists()
if db_existed:
    DB.unlink()
db = sqlite3.connect(DB)
db.executescript((HERE / "sql" / "00_schema.sql").read_text())
db.executemany("insert into base_rate values (?,?)", [(k.isoformat(), v) for k, v in sorted(base.items())])

loans, pays, events, exp = [], [], [], []
for loan_id in range(1, N_LOANS + 1):
    disb = month_add(dt.date(2023, 1, 1), random.randint(0, 42))       # Jan 2023 .. Jul 2026
    (channel,) = pick(CHANNELS)
    promo_m, promo_rate = pick(PROMOS)
    promo_rate = round(promo_rate + random.uniform(-0.4, 0.4), 2)
    margin = round(random.choice([3.0, 3.5, 3.5, 4.0, 4.0, 4.5]), 2)
    floor = random.choice([None, None, 9.0, 9.5])
    term = random.choice([180, 240, 240, 300])
    principal = random.choice([1.0, 1.5, 2.0, 2.5, 3.0, 4.0]) * 1e9
    income = annuity(principal, promo_rate, term) / random.uniform(0.22, 0.50)  # promo payment = 22-50% of income
    loans.append((loan_id, disb.isoformat(), channel, principal, term, promo_m, promo_rate, margin, floor, 3, round(income)))

    reset_on = month_add(disb, promo_m)
    in_exp = dt.date(2026, 1, 1) <= reset_on <= dt.date(2026, 9, 1)
    warned = in_exp and random.random() < 0.5
    if in_exp:
        exp.append((loan_id, int(warned)))

    bal, rate, pay = principal, promo_rate, annuity(principal, promo_rate, term)
    promo_pay, shock = pay, 0.0
    status = "active"
    n_months = min(term, months_between(disb, AS_OF))
    for m in range(1, n_months + 1):
        due = month_add(disb, m)
        if m > promo_m and (m - promo_m - 1) % 3 == 0:                 # reset now, then every 3 months
            new_rate = base[month_add(due, -1)] + margin
            if floor:
                new_rate = max(new_rate, floor)
            if abs(new_rate - rate) > 1e-9:
                rate = round(new_rate, 2)
                pay = annuity(bal, rate, term - m + 1)
            if m == promo_m + 1:
                shock = pay / promo_pay - 1
        interest = bal * rate / 1200
        dti = pay / income
        since = m - promo_m                                            # months since reset (<=0 during promo)
        p_late = 0.010 + 0.06 * max(0.0, dti - 0.35)
        if promo_m and 1 <= since <= 6:
            p_late += 0.30 * max(0.0, shock - 0.15) * (1.0 if since <= 3 else 0.5)
            if warned:
                p_late *= 0.70                                        # planted: warning cuts early lates by 30%
        dpd = 0
        if random.random() < min(p_late, 0.8):
            dpd = random.choices([5, 15, 35, 65, 95], [40, 25, 18, 10, 7])[0]
        # refinance out (customer pays off and leaves): spikes after reset when the jump is big
        p_exit = 0.0015
        if 1 <= since <= 4:
            p_exit += 0.012 + 0.10 * max(0.0, shock - 0.15)
            if warned:
                p_exit *= 1.35                                        # planted: warned customers shop around more
        if random.random() < p_exit:
            pays.append((loan_id, m, due.isoformat(), round(pay), rate, dpd, 0, "refinanced_out"))
            status = "refinanced_out"
            break
        bal = max(0.0, bal - (pay - interest))
        pays.append((loan_id, m, due.isoformat(), round(pay), rate, dpd, round(bal), "paid"))
    if warned:
        send = month_add(reset_on, -1)
        events.append((loan_id, "warning_sent", send.isoformat()))
        if random.random() < 0.62:
            events.append((loan_id, "warning_opened", send.isoformat()))
            if random.random() < 0.55:
                events.append((loan_id, "compared_plans", send.isoformat()))
                if random.random() < 0.48:
                    events.append((loan_id, random.choice(["set_aside_plan", "partial_prepay", "asked_for_call"]), send.isoformat()))

db.executemany("insert into loans values (?,?,?,?,?,?,?,?,?,?,?)", loans)
db.executemany("insert into payments values (?,?,?,?,?,?,?,?)", pays)
db.executemany("insert into warning_experiment values (?,?)", exp)
db.executemany("insert into app_events values (?,?,?)", events)
db.commit()
print(f"loans={len(loans)} payment_rows={len(pays)} experiment_loans={len(exp)} events={len(events)}")
