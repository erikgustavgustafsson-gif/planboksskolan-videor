#!/usr/bin/env python3
"""Daglig analys av Plånboksskolans TikTok-statistik.

Användning: python3 statistik/analys.py statistik/data/<YYYY-MM-DD>.json
Läser ögonblicksbilden från Metricool + statistik/kategorier.json och skriver
statistik/videor.csv och statistik/rapport.md (skrivs över varje dag).
"""
import csv, json, statistics, sys
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent
snap = json.load(open(sys.argv[1]))
kat = json.load(open(ROOT / "kategorier.json"))["videor"]
F = snap["falt"]
rows = [dict(zip(F, r)) for r in snap["rader"]]
for r in rows:
    k = kat.get(r["video_id"], {})
    r["titel"] = k.get("titel", "?")
    r["kategori"] = k.get("kategori", "okategoriserad")
    r["interaktioner"] = r["likes"] + r["kommentarer"] + r["delningar"]

median = statistics.median(r["visningar"] for r in rows)
for r in rows:
    r["index"] = round(r["visningar"] / median, 2)  # 1.0 = mediangvideo

with open(ROOT / "videor.csv", "w", newline="") as f:
    w = csv.writer(f)
    w.writerow(["publicerad_utc", "video_id", "titel", "kategori", "sek", "visningar", "index", "likes", "kommentarer", "delningar"])
    for r in sorted(rows, key=lambda r: r["publicerad_utc"]):
        w.writerow([r["publicerad_utc"], r["video_id"], r["titel"], r["kategori"], r["sek"], r["visningar"], r["index"], r["likes"], r["kommentarer"], r["delningar"]])

by = defaultdict(list)
for r in rows:
    by[r["kategori"]].append(r)

L = [f"# Statistikrapport {Path(sys.argv[1]).stem}", "",
     f"Källa: {snap['kalla']}, hämtad {snap['hamtad']}. {len(rows)} videor, medianvideo {int(median)} visningar (index 1,0). Följare: {snap.get('foljare', {}).get('totalt', '?')}.", "",
     "## Per kategori (sorterat på medianindex)", "",
     "| Kategori | Antal | Median visningar | Medianindex | Bästa | Snitt interaktioner |", "|---|---|---|---|---|---|"]
for k, rs in sorted(by.items(), key=lambda kv: -statistics.median(x["visningar"] for x in kv[1])):
    med = statistics.median(x["visningar"] for x in rs)
    best = max(rs, key=lambda x: x["visningar"])
    L.append(f"| {k} | {len(rs)} | {int(med)} | {med/median:.2f} | {best['visningar']} ({best['titel']}) | {statistics.mean(x['interaktioner'] for x in rs):.1f} |")

L += ["", "## Topp 5", ""]
for r in sorted(rows, key=lambda r: -r["visningar"])[:5]:
    L.append(f"- {r['visningar']} visningar (index {r['index']}): {r['titel']} [{r['kategori']}, {r['sek']} s]")
L += ["", "## Botten 5", ""]
for r in sorted(rows, key=lambda r: r["visningar"])[:5]:
    L.append(f"- {r['visningar']} visningar (index {r['index']}): {r['titel']} [{r['kategori']}, {r['sek']} s]")

kort = [r["visningar"] for r in rows if r["sek"] <= 25]
lang = [r["visningar"] for r in rows if r["sek"] > 25]
L += ["", "## Längd", "",
      f"- ≤25 s: {len(kort)} videor, median {int(statistics.median(kort)) if kort else '-'} visningar",
      f"- >25 s: {len(lang)} videor, median {int(statistics.median(lang)) if lang else '-'} visningar"]

senaste = sorted(rows, key=lambda r: r["publicerad_utc"])[-7:]
L += ["", "## Senaste 7 videorna", ""]
for r in senaste:
    L.append(f"- {r['publicerad_utc'][:10]}: {r['visningar']} (index {r['index']}) – {r['titel']} [{r['kategori']}]")

nya = snap.get("foljare", {}).get("nya_per_dag", {})
if nya:
    L += ["", "## Dagar med flest nya följare", ""]
    for d, n in sorted(nya.items(), key=lambda kv: -kv[1])[:5]:
        dags = [r["titel"] for r in rows if r["publicerad_utc"].startswith(d)]
        L.append(f"- {d}: +{n} ({'; '.join(dags) or 'ingen video publicerad den dagen'})")

okat = [r["video_id"] for r in rows if r["kategori"] == "okategoriserad"]
if okat:
    L += ["", f"**Okategoriserade videor (lägg till i kategorier.json):** {', '.join(okat)}"]
(ROOT / "rapport.md").write_text("\n".join(L) + "\n")
print("\n".join(L))
