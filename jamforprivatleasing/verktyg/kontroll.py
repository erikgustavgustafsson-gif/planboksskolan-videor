#!/usr/bin/env python3
"""Datakontroll: varnar i loggen om något ser fel ut. Stoppar aldrig bygget. Körs sist i kalla/build.py eller för hand:
python3 verktyg/kontroll.py"""
import datetime, difflib, json, re, statistics, subprocess
from collections import Counter
from pathlib import Path
ROT = Path(__file__).resolve().parent.parent
OLIKA = {("Suzuki", "e Vitara")}   # liknande namn men verkligen olika bilar
DRIVMEDEL = {"El", "Laddhybrid", "Hybrid", "Bensin", "Diesel"}

def kontrollera(data, bilder=ROT / "site" / "bilder"):
    B, v, idag = data["bilar"], [], datetime.date.today().isoformat()
    mod = {}
    for b in B: mod.setdefault(b["mkey"], []).append(b)
    namn = lambda b: f'{b["marke"]} {b["modell"]} ({b["kalla"]}, {b["manad"]} kr) {b["url"]}'
    for k, g in mod.items():
        if not any(b["kaross"] for b in g): v.append(f"KAROSS SAKNAS: {k} – lägg till i KAROSSMODELL")
        foto = next((b["foto"] for b in g if b["foto"]), None)
        if not foto: v.append(f"BILD SAKNAS: {k}")
        elif not (bilder / f"{foto}-480.webp").exists(): v.append(f"BILDFIL SAKNAS: {k} – {foto}-480.webp")
        for d in {b["drivmedel"] for b in g}:
            grupp = [b for b in g if b["drivmedel"] == d]
            if len(grupp) < 3: continue
            med = statistics.median(b["eff"] for b in grupp)
            v += [f"PRIS AVVIKER ({round(b['eff'] / med * 100)} % av medianen {round(med)}): {namn(b)}" for b in grupp if not 0.6 <= b["eff"] / med <= 2]
        if len(g) == 1 and (g[0]["marke"], g[0]["mnamn"]) not in OLIKA:
            andra = {q[0]["mnamn"]: q for m, q in mod.items() if m != k and q[0]["marke"] == g[0]["marke"]}
            norm = lambda t: re.sub(r"[^a-z0-9]", "", t.lower())
            for n in andra:   # samma namn bortsett från skrivsätt, eller nästan samma långa namn
                a, c = norm(g[0]["mnamn"]), norm(n)
                if a == c or len(a) > 4 and re.sub(r"\d", "", a) == a and difflib.SequenceMatcher(None, a, c).ratio() > 0.85: v.append(f"DUBBLETT? {g[0]['marke']} {g[0]['mnamn']} (1 erbjudande) liknar {n}")
    adr = Counter(b["url"] for b in B if re.search(r"-\d{5,}$|kop-bil/\d+", b["url"]))   # märkens kampanjsidor delas av flera modeller, annonser ska vara unika
    v += [f"DUBBEL ANNONS: {n} st {u}" for u, n in adr.items() if n > 1]
    for b in B:
        if b["drivmedel"] not in DRIVMEDEL: v.append(f"OKÄNT DRIVMEDEL {b['drivmedel']}: {namn(b)}")
        if re.search(r"bilweb\.se|blocket\.se|bytbil\.com|wayke\.se", b["url"] or ""): v.append(f"ANNONSPLATS, INTE SÄLJAREN: {namn(b)}")
        if not re.match(r"https://[a-z0-9.-]+\.[a-z]{2,}(/\S*)?$", b["url"] or ""): v.append(f"KONSTIG ADRESS: {namn(b)}")
        if b["slutdatum"] and b["slutdatum"] < idag: v.append(f"SLUTDATUM PASSERAT {b['slutdatum']}: {namn(b)}")
        if b["eff"] != int(b["total"] / 36 + 0.5): v.append(f"KOSTNADEN STÄMMER INTE: {namn(b)}")
    for l in ("korttid", "begagnat"):
        v += [f"OKÄNT DRIVMEDEL ({l}): {r['marke']} {r['namn']}" for r in data[l]["erbjudanden"] if r["drivmedel"] not in DRIVMEDEL]
    try: datum = json.loads((ROT / "kalla" / "kontrollerat.json").read_text(encoding="utf-8"))
    except Exception: datum = {}
    for del_ in ("direkt", "hedin", "vwfs", "ovriga"):
        d = datum.get(del_, "")
        if d < (datetime.date.today() - datetime.timedelta(days=1)).isoformat(): v.append(f"INTE KONTROLLERAT: {del_} (senast {d or 'aldrig'}) – kör kontrollen enligt CLAUDE.md steg 0–1a")
    print(f"Datakontroll: {len(B)} erbjudanden, {len(mod)} modeller, {len(v)} varningar")
    for x in v: print("  VARNING", x)
    return v

if __name__ == "__main__":
    kontrollera(json.loads(subprocess.run(["node", str(ROT / "kalla" / "dump.js")], capture_output=True, text=True, check=True).stdout))
