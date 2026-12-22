#!/usr/bin/env python3
"""Lista hur säljarnas rubriker har tolkats, en rad per olika rubrik. Körs för hand när tolkaVersion() i kalla/app.js ändrats.
python3 verktyg/granska.py [del av modellnyckel, t.ex. kia-ev3]"""
import json, re, subprocess, sys
from collections import OrderedDict
from pathlib import Path
KALLA = Path(__file__).resolve().parent.parent / "kalla"
sok = sys.argv[1] if len(sys.argv) > 1 else ""
B = json.loads(subprocess.run(["node", str(KALLA / "dump.js")], capture_output=True, text=True, check=True).stdout)["bilar"]
mod = OrderedDict()
for b in sorted(B, key=lambda b: b["mkey"]):
    if sok in b["mkey"]: mod.setdefault(b["mkey"], []).append(b)
for k, g in mod.items():
    print(f'\n## {k} [{g[0]["mnamn"]}] {"/".join(sorted({b["kaross"] or "KAROSS SAKNAS" for b in g}))} bild:{g[0]["foto"]} {len(g)} st')
    rader = OrderedDict()
    for b in g:
        adr = b["url"].split("/")[-1] if b["bilweb"] else b["url"].split("pc-nc-")[-1] if "hedinautomotive" in b["url"] else ""
        rub = b["rubrik"].lower()
        rest = " ".join(o for o in re.sub(r"-\d{5,}$", "", adr).split("-") if o not in rub and not re.match(r"privatleas|kampanj|man$|kr$|20\d\d$|fr$|lager", o))
        rad = (b["drivmedel"][:4], b["niva"], b["motor"], "4x4" if b["awd"] else "", b["vaxel"][:3], b["modell"][len(b["mnamn"]):].strip(), b["rubrik"], rest)
        rader.setdefault(rad, []).append(b["eff"])
    for r, p in sorted(rader.items()):
        print(f'{r[0]}|{r[1]}|{r[2]}|{r[3]}|{r[4]} [{r[5]}] <= {r[6]} ¦ {r[7]} ({len(p)} st {min(p)}-{max(p)})' if len(p) > 1 else f'{r[0]}|{r[1]}|{r[2]}|{r[3]}|{r[4]} [{r[5]}] <= {r[6]} ¦ {r[7]} ({p[0]})')
