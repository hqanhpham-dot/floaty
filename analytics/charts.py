"""Draws plain SVG charts from results/*.csv (no third-party libraries)."""
import csv
from pathlib import Path
HERE = Path(__file__).parent
R, OUT = HERE / "results", HERE / "charts"
OUT.mkdir(exist_ok=True)
INK, MUTE, A, B, GRID = "#2b2622", "#6e645b", "#c2392b", "#2f6e40", "#e6e0d8"
FONT = 'font-family="system-ui,-apple-system,Segoe UI,sans-serif"'

def rows(name):
    with open(R / f"{name}.csv") as fh:
        return list(csv.DictReader(fh))

def svg(name, w, h, body, title, note):
    s = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}" role="img" aria-label="{title}">'
         f'<rect width="{w}" height="{h}" fill="#fff"/>'
         f'<text x="20" y="28" {FONT} font-size="16" font-weight="600" fill="{INK}">{title}</text>'
         f'<text x="20" y="{h - 10}" {FONT} font-size="11" fill="{MUTE}">{note}</text>{body}</svg>')
    (OUT / f"{name}.svg").write_text(s)

def bars(name, labels, series, title, note, unit="", w=720, h=354):
    left, top, bottom = 60, 50, 74
    pw, ph = w - left - 20, h - top - bottom
    vmax = max(v for _, vals, _ in series for v in vals) * 1.15
    body = ""
    for i in range(5):
        y = top + ph - ph * i / 4
        body += f'<line x1="{left}" x2="{w-20}" y1="{y}" y2="{y}" stroke="{GRID}"/><text x="{left-8}" y="{y+4}" text-anchor="end" {FONT} font-size="11" fill="{MUTE}">{(f"{vmax*i/4:.1f}" if vmax < 20 else f"{vmax*i/4:,.0f}")}{unit}</text>'
    gw = pw / len(labels); bw = gw * 0.7 / len(series)
    for gi, lab in enumerate(labels):
        x0 = left + gi * gw + gw * 0.15
        for si, (sname, vals, col) in enumerate(series):
            v = vals[gi]; bh = ph * v / vmax; x = x0 + si * bw
            body += f'<rect x="{x:.1f}" y="{top+ph-bh:.1f}" width="{bw-2:.1f}" height="{bh:.1f}" fill="{col}"/>'
            body += f'<text x="{x+bw/2-1:.1f}" y="{top+ph-bh-4:.1f}" text-anchor="middle" {FONT} font-size="10" fill="{INK}">{v:g}</text>'
        body += f'<text x="{x0+gw*0.35:.1f}" y="{top+ph+16}" text-anchor="middle" {FONT} font-size="11" fill="{INK}">{lab}</text>'
    lx = left
    for sname, _, col in series:
        if len(series) > 1:
            body += f'<rect x="{lx}" y="{h-44}" width="10" height="10" fill="{col}"/><text x="{lx+14}" y="{h-35}" {FONT} font-size="11" fill="{INK}">{sname}</text>'
            lx += 14 + 8 * len(sname) + 20
    svg(name, w, h, body, title, note)

wave = rows("01_reset_wave")
bars("reset_wave", [r["reset_month"][2:] for r in wave], [("loans", [int(r["loans"]) for r in wave], A)],
     "Loans leaving their promo rate, Dec 2026 - Nov 2027", "Synthetic book of 40,000 loans. Count of active loans whose promo period ends each month.")
sh = rows("03_shock_vs_outcomes")
bars("jump_vs_outcomes", [r["payment_jump"].split(": ")[1] for r in sh],
     [("30+ days late within 6 months", [float(r["pct_30dpd_within_6m"]) for r in sh], A),
      ("refinanced out within 6 months", [float(r["pct_refinanced_out_within_6m"]) for r in sh], B)],
     "Bigger payment jump at reset, more lates and more exits", "Synthetic data, loans not warned. '+30% or more' has only 153 loans.", unit="%")
ex = rows("06_experiment")
bars("experiment", ["30+ days late", "refinanced out"],
     [("no warning", [float(r["control_pct"]) for r in ex], MUTE), ("30-day warning", [float(r["warned_pct"]) for r in ex], A)],
     "Warning cut lates but more customers left", "Synthetic randomised test, about 4,100 loans per arm, 6 months after reset.", unit="%", w=520)
fu = rows("07_feature_funnel")
bars("funnel", [r["step"] for r in fu], [("customers", [int(r["users"]) for r in fu], B)],
     "In-app funnel after the warning", "Synthetic events for warned customers.", w=560)

# event-time line chart
ev = rows("04_event_time_curve")
w, h, left, top, bottom = 720, 354, 60, 50, 74
pw, ph = w - left - 20, h - top - bottom
xs = sorted({int(r["months_from_reset"]) for r in ev}); vmax = max(float(r["pct_30dpd"]) for r in ev) * 1.2
X = lambda m: left + pw * (m - xs[0]) / (xs[-1] - xs[0]); Y = lambda v: top + ph - ph * v / vmax
body = ""
for i in range(5):
    y = top + ph - ph * i / 4
    body += f'<line x1="{left}" x2="{w-20}" y1="{y}" y2="{y}" stroke="{GRID}"/><text x="{left-8}" y="{y+4}" text-anchor="end" {FONT} font-size="11" fill="{MUTE}">{vmax*i/4:.1f}%</text>'
for m in xs:
    body += f'<text x="{X(m):.1f}" y="{top+ph+16}" text-anchor="middle" {FONT} font-size="10" fill="{MUTE}">{m}</text>'
body += f'<line x1="{X(0):.1f}" x2="{X(0):.1f}" y1="{top}" y2="{top+ph}" stroke="{INK}" stroke-dasharray="4 3"/><text x="{X(0)+4:.1f}" y="{top+12}" {FONT} font-size="11" fill="{INK}">first floating payment</text>'
for grp, col in (("jump 20%+", A), ("jump under 20%", B)):
    pts = sorted((int(r["months_from_reset"]), float(r["pct_30dpd"])) for r in ev if r["grp"] == grp)
    body += f'<polyline fill="none" stroke="{col}" stroke-width="2.5" points="{" ".join(f"{X(m):.1f},{Y(v):.1f}" for m, v in pts)}"/>'
body += f'<rect x="{left}" y="{h-44}" width="10" height="10" fill="{A}"/><text x="{left+14}" y="{h-35}" {FONT} font-size="11" fill="{INK}">payment jump 20%+</text>'
body += f'<rect x="{left+170}" y="{h-44}" width="10" height="10" fill="{B}"/><text x="{left+184}" y="{h-35}" {FONT} font-size="11" fill="{INK}">jump under 20%</text>'
svg("event_time", w, h, body, "Share of loans 30+ days late, by month around the reset", "Synthetic data, loans not warned. x = months from the first floating payment.")
print("charts:", sorted(p.name for p in OUT.glob("*.svg")))
