"""Rebuilds the synthetic data, runs every query, saves CSVs to results/."""
import csv, sqlite3, subprocess, sys
from pathlib import Path
HERE = Path(__file__).parent
subprocess.run([sys.executable, str(HERE / "generate_data.py")], check=True)
db = sqlite3.connect(HERE / "floaty_book.db")
out = HERE / "results"; out.mkdir(exist_ok=True)
for f in sorted(p for p in (HERE / "sql").glob("*.sql") if not p.name.startswith("00")):
    cur = db.execute(f.read_text())
    cols = [c[0] for c in cur.description]; rows = cur.fetchall()
    with open(out / (f.stem + ".csv"), "w", newline="") as fh:
        w = csv.writer(fh); w.writerow(cols); w.writerows(rows)
    print(f"\n== {f.name} ({len(rows)} rows)")
    print(" | ".join(cols))
    for r in rows[:16]: print(" | ".join(str(x) for x in r))
