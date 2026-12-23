"""Gör om erbjudanden hämtade direkt från handlarnas egna sidor till SD(...)-rader i kalla/app.js, samt korttid.json och begagnad.json.

   python3 gen_direkt.py <mapp med */data.json> <godkand.json> app.js

godkand.json = lista av domäner som klarat den oberoende kontrollen (annonser öppnade på nytt). Andra källor tas aldrig med.
Regler (gissa aldrig): bara 36 månader i huvudjämförelsen, 12–24 månader i korttid, begagnat för sig, saknad avtalstid = tas inte med.
"""
import json, re, sys, glob, unicodedata, datetime, collections, os
MAPP, GODK, APP = sys.argv[1:4]
KALLA = os.path.dirname(os.path.abspath(APP))
IDAG = datetime.date.today(); MAN = "jan feb mar apr maj jun jul aug sep okt nov dec".split()
gk = json.load(open(GODK)); godk = set(gk if isinstance(gk, list) else gk["godkand"])
norm = lambda t: re.sub(r"[^a-z0-9]", "", "".join(c for c in unicodedata.normalize("NFD", (t or "").lower()) if unicodedata.category(c) != "Mn"))
MARKE = {"skoda": "Skoda", "cupra": "Cupra", "seat": "Seat", "citroen": "Citroën", "mercedes": "Mercedes-Benz", "mercedesbenz": "Mercedes-Benz", "mercedesamg": "Mercedes-Benz", "mini": "MINI", "bmw": "BMW", "mg": "MG", "byd": "BYD", "ds": "DS", "kia": "Kia", "xpeng": "XPENG", "lynkco": "Lynk & Co", "smart": "Smart", "vw": "Volkswagen"}
DRIV = {"el": "El", "laddhybrid": "Laddhybrid", "plugin": "Laddhybrid", "hybrid": "Hybrid", "elhybrid": "Hybrid", "mildhybrid": "Bensin", "bensin": "Bensin", "diesel": "Diesel"}
# Modeller som bara finns som elbil: drivmedlet är ett faktum om modellen även när annonsen inte skriver ut det
BARAEL = {"Volvo|EX30", "Volvo|EX30 Cross Country", "Volvo|EX40", "Volvo|EC40", "Volvo|EX60", "Polestar|2", "Polestar|3", "Polestar|4", "Kia|EV2", "Kia|EV3", "Kia|EV4", "Kia|EV5", "Kia|EV6", "Volkswagen|ID.3", "Volkswagen|ID.4", "Volkswagen|ID.7", "Volkswagen|ID.7 Tourer", "Volkswagen|ID.Cross", "Volkswagen|ID.Polo", "Volkswagen|ID.Tiguan", "Audi|A2 e-tron", "Audi|Q4 e-tron", "Audi|Q6 e-tron", "Audi|A6 e-tron", "Skoda|Elroq", "Skoda|Enyaq", "Skoda|Enyaq Coupé", "Skoda|Epiq", "Skoda|Peaq", "Cupra|Born", "Cupra|Tavascan", "Cupra|Raval", "Renault|5 E-Tech", "Renault|4 E-Tech", "Renault|Scenic E-Tech", "Renault|Megane E-Tech", "Hyundai|IONIQ 3", "Hyundai|IONIQ 5", "Hyundai|IONIQ 9", "Alpine|A290", "Leapmotor|T03", "Lynk & Co|02", "MG|MG4", "MG|S5", "MG|S6", "XPENG|G6", "BMW|i4", "BMW|iX", "BMW|iX1", "BMW|iX2", "BMW|iX3", "BMW|i3"}

def modell(marke, m, rub):
    t = " ".join((m + " " + rub).replace("ë", "e").replace("Ë", "e").split()); T = t.lower(); M = m.replace("ë", "e").replace("Ë", "e").strip(); L = M.lower()
    har = lambda *r: any(re.search(x, T) for x in r)
    if marke == "Audi":
        k = re.match(r"(a\d|q\d|e-tron gt)", L); k = k.group(1).upper() if k else M
        if k == "A3": return "A3 Sedan" if har(r"\bsedan\b") else "A3 Sportback"
        if k == "A5": return "A5 Avant" if har(r"\bavant\b") else "A5"
        if k == "A6": return "A6 e-tron" if har(r"a6 (avant |sportback )?e-tron") else "A6 Allroad" if har("allroad") else "A6"
        return k + " e-tron" if k in ("A2", "Q4", "Q6") else k
    if marke == "Volkswagen":
        x = re.match(r"id\.?\s*(polo|cross|tiguan|buzz|3|4|5|7)", L)
        if x:
            n = "ID." + x.group(1).title(); return "ID.7 Tourer" if n == "ID.7" and har(r"id\.?\s*7\s+tourer") else n
        if L.startswith("golf"): return "Golf Sportscombi" if har(r"sportscombi|\bsc\b") else "Golf"
        x = re.match(r"(tiguan|taigo|tayron|t-roc|t-cross|passat|polo|caddy|touareg|multivan)", L); return {"t-roc": "T-Roc", "t-cross": "T-Cross"}.get(x.group(1), x.group(1).title()) if x else M
    if marke == "Skoda":
        x = re.match(r"(enyaq|elroq|epiq|karoq|kamiq|fabia|superb|octavia|kodiaq|peaq|scala)", L); n = x.group(1).title() if x else M
        if n == "Enyaq" and har("coup"): return "Enyaq Coupé"
        if n == "Superb": return "Superb Combi" if not har("liftback|sedan") else "Superb"
        if n == "Octavia": return "Octavia Combi" if har("combi|kombi") else "Octavia"
        return n
    if marke in ("Cupra", "Seat"):
        x = re.match(r"(born|formentor|leon|tavascan|terramar|raval|ibiza|arona|ateca)", L); n = x.group(1).title() if x else M
        return "Leon Sportstourer" if n == "Leon" and har(r"sportstourer|\bsp\b|\bst\b") else n
    if marke == "Citroën":
        if re.search(r"spacetourer", L): return "SpaceTourer"
        x = re.match(r"(e-)?(c3 aircross|c5 aircross|c3|c4 x|c4)", L); return ("e-C3" if x.group(1) and x.group(2) == "c3" else x.group(2).upper().replace("AIRCROSS", "Aircross")) if x else M
    if marke == "Peugeot":
        x = re.match(r"(e-)?(208|2008|308|3008|408|5008|traveller|rifter)", L)
        if not x: return M
        return "e-2008" if x.group(2) == "2008" and x.group(1) else x.group(2).title()
    if marke == "Opel": x = re.match(r"(frontera|mokka|zafira|grandland|astra|corsa|combo)", L); return x.group(1).title() if x else M
    if marke == "Renault":
        x = re.match(r"(5|4|scenic|megane|clio|captur|rafale|austral|symbioz|espace)", norm(M)); n = x.group(1) if x else M
        return {"5": "5 E-Tech", "4": "4 E-Tech", "scenic": "Scenic E-Tech", "megane": "Megane E-Tech"}.get(n, n.title())
    if marke == "Dacia": return M.split()[0].title()
    if marke == "Mercedes-Benz":
        if har("shooting brake"): return "CLA Shooting Brake"
        x = re.match(r"(?:amg )?([a-z]{2,3})\b", L)
        if x and x.group(1) in ("cla", "cle", "gla", "glb", "glc", "gle", "gls", "eqa", "eqb", "eqe", "eqs", "vle"): return x.group(1).upper()
        if re.match(r"amg sl", L): return "SL"
        x = re.match(r"(?:amg )?([a-gsv])(-klass)?\b", L); return x.group(1).upper() + "-Klass" if x else M
    if marke == "BMW":
        if re.match(r"m?1\d\d", L): return "1-serie"
        x = re.match(r"m?([2-8])\d\d", L); return x.group(1) + "-serie" if x else M.split()[0]
    if marke == "Hyundai":
        x = re.match(r"(ioniq \d|santa fe|tucson|kona|bayon|i10|i20|i30|inster)", L); n = x.group(1) if x else L
        return n.upper() if n.startswith("ioniq") else n if n.startswith("i") and n[1:].isdigit() else n.title()
    if marke == "Kia": x = re.match(r"(ev\d|k4 sportswagon|k4|seltos|stonic|sportage|picanto|sorento|niro|ceed|xceed)", L); n = x.group(1) if x else M; return "K4 Sportswagon" if n == "k4" and har("sportswagon|kombi") else n.upper() if n.startswith("ev") or n == "k4" else n.title()
    if marke == "Toyota":
        if L.startswith("corolla"): return "Corolla Cross" if har("corolla cross") else "Corolla Touring Sports" if har("touring sports|kombi") else "Corolla"
        x = re.match(r"(aygo x|yaris cross|yaris|c-hr\+|c-hr|bz4x touring|bz4x|rav4|prius|highlander|land cruiser)", L); n = x.group(1) if x else M
        return {"c-hr": "C-HR", "c-hr+": "C-HR+", "bz4x": "bZ4X", "bz4x touring": "bZ4X Touring", "rav4": "RAV4"}.get(n, n.title())
    if marke == "Volvo":
        n = M.split()[0].upper(); n = "EC40" if n == "C40" else n; return "EX30 Cross Country" if n == "EX30" and har("cross country") else n
    if marke == "Polestar": return re.match(r"\d", M).group(0) if re.match(r"\d", M) else M
    if marke == "BYD":
        x = re.match(r"(atto \d|sealion \d|seal u|seal \d|seal|dolphin g|dolphin surf|dolphin|tang|han)", L); n = x.group(1).title() if x else M; return n.replace("Atto", "ATTO")
    if marke == "MG": x = re.search(r"(?:^|mg|mgs?)\s*(s\d|4|5|zs|hs)\b", L); n = x.group(1).upper() if x else M; return "MG4" if n == "4" else n
    if marke == "MINI": return "Countryman" if "countryman" in L else "Aceman" if "aceman" in L else "Cabrio" if "cabrio" in L else "Cooper"
    if marke == "Nissan": x = re.match(r"(ariya|juke|leaf|micra|qashqai|x-trail)", L); return {"x-trail": "X-Trail"}.get(x.group(1), x.group(1).title()) if x else M
    if marke == "DS": x = re.search(r"\b(3|4|7|9|n°?8)\b", L); return x.group(1) if x else M
    if marke == "Leapmotor": return M.split()[0].upper()
    if marke == "Suzuki" and re.match(r"e-? ?vitara", L): return "e Vitara"
    if marke == "Mazda": return re.sub(r"(?i)^(cx)-?(\d+)(e?)\b.*", lambda x: f"CX-{x.group(2)}{x.group(3).lower()}", M)
    if marke == "Ford": M = re.sub(r"\s+EV\b.*", "", M)
    if marke in ("Mitsubishi", "Suzuki", "Honda", "Subaru", "Ford"): return re.sub(r"\s+(hybrid|plug-in|phev|invite|intense|instyle|adventure|touring)\b.*", "", M, flags=re.I)
    return M

def variant(t, marke):
    t = re.sub(r"^\s*(škoda|skoda|citroen|" + re.escape(marke) + r")\s+", "", t or "", flags=re.I)
    t = re.split(r"\||\bPL\b|privatleas|kampanj|\bfrån\b|\bfr\.|\d[\d ]{2,6}\s?(?:kr|:-|/mån)|fast ränta|omgående|lagerbil\w*|leverans|\bränta\b|erbjudande", t, flags=re.I)[0]
    return re.sub(r"\s+", " ", t).strip(" -–,*!/.")[:70].strip()

app = open(APP, encoding="utf-8").read()
g2 = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "gen_bilweb2.py"), encoding="utf-8").read()
mn = json.loads(re.search(r"const MODELLNAMN = (\{.*?\});", app).group(1))
foto = {}
for m in re.finditer(r'^\s*(?:B|HD|SD)\("([^"]+)", "([^"]+)", (?:"([^"]*)", )?"([a-z0-9]+)", "(\w+)"', app, re.M):
    if m.group(4) in mn: foto.setdefault(m.group(1) + "|" + mn[m.group(4)], m.group(4))
fa = re.search(r"const FOTOKARTA = (\{.*?\});", app)
if fa: foto = {**json.loads(fa.group(1)), **foto}
J = lambda x: json.dumps(x, ensure_ascii=False)
orter = set(re.findall(r'"([^"]+)":\s*\[\[', re.search(r"// --- BWORT START.*?// --- BWORT SLUT", app, re.S).group(0)))
stat, rader, kort, beg, sedda, okand = collections.Counter(), [], [], [], set(), collections.Counter()
alla = [y for f in sorted(glob.glob(MAPP + "/*/data.json")) for y in json.load(open(f, encoding="utf-8"))]
sp = f"{KALLA}/strukna.json"; STRUKNA = json.load(open(sp)) if os.path.exists(sp) else []   # annonser som slutkontrollen funnit döda
for y in sorted(alla, key=lambda y: (norm(y["marke"]), y["modell"], y["pris"])):
    dom = re.sub(r"^www\.", "", y["url"].split("/")[2])
    if dom not in godk and y["kalla"] not in godk: stat["ej godkänd källa"] += 1; continue
    if any(x in y["url"] for x in STRUKNA): stat["struken i slutkontroll"] += 1; continue
    if y.get("slutdatum") and y["slutdatum"] < IDAG.isoformat(): stat["utgången"] += 1; continue
    marke = MARKE.get(norm(y["marke"]), y["marke"].strip()); rub = y.get("rubrik") or y["modell"]; mnamn = modell(marke, y["modell"], rub + (" Cross Country" if "ex30-cross-country" in y["url"] else ""))   # Bilmånssons rubrik saknar versionen, adressen har den
    dm = DRIV.get(norm(y.get("drivmedel"))) or ("El" if marke + "|" + mnamn in BARAEL else None)
    if marke + "|" + mnamn in BARAEL: dm = "El"
    # Säljaren skriver ibland bara drivlinan i rubriken; dessa beteckningar är entydiga
    if not dm and re.search(r"plug-?in|phev|laddhybrid|e-?hybrid", rub, re.I): dm = "Laddhybrid"
    if not dm and marke == "Volvo" and re.search(r"\bT[68]\b", rub): dm = "Laddhybrid"
    if not dm and marke == "Volvo" and re.search(r"\bB[45]\b", rub): dm = "Bensin"
    if not dm and re.search(r"\bhybrid\b", rub, re.I) and marke in ("Peugeot", "Citroën", "Toyota", "Hyundai", "Opel"): dm = "Hybrid"
    if not dm: stat["drivmedel saknas"] += 1; okand[f"{marke} {y['modell']} ({y.get('drivmedel')})"] += 1; continue
    if not y.get("manader"): stat["avtalstid saknas"] += 1; continue
    if not 1200 <= y["pris"] <= 30000: stat["orimligt pris"] += 1; continue
    nyckel = (y["url"], marke, mnamn, y["pris"], y["manader"], y.get("mil"), variant(rub, marke))
    if nyckel in sedda: stat["dubblett"] += 1; continue
    sedda.add(nyckel)
    var = variant(rub, marke); var = var if norm(var).startswith(norm(mnamn)[:3]) else (mnamn + " " + var).strip()
    ort = (y.get("ort") or "").strip(); ort1 = ort if ort in orter else ""
    f = foto.get(marke + "|" + mnamn); insats = y.get("insats")
    if y.get("begagnad") or y["manader"] != 36:
        rad = {"marke": marke, "modell": mnamn, "namn": var, "foto": f, "drivmedel": dm, "manad": y["pris"], "insats": insats, "manader": y["manader"], "mil": y.get("mil"), "ar": y.get("arsmodell"), "matare": y.get("matarmil"), "saljare": y["saljare"], "ort": ort, "url": y["url"], "datum": f"{IDAG.day} {MAN[IDAG.month-1]}", "kaross": ""}
        if y.get("begagnad"):
            if not rad["ar"]: stat["begagnad utan år"] += 1; continue
            beg.append(rad); stat["begagnad"] += 1
        else: kort.append({**rad, "villkor": None}); stat["korttid"] += 1
        continue
    noter = [x for x in (y.get("anm"), y.get("not")) if x]
    if len(ort) > 25 or "/" in ort or ("," in ort): noter.append("Finns hos: " + ort)
    elif ort and not ort1: noter.append("Ort: " + ort)
    avg = [y["uppl"], y.get("avi") or 0] if y.get("uppl") is not None else None
    if "dinbil.se" in dom and avg: avg[1] = 0; noter.append("Aviavgift 59 kr vid pappersfaktura, e-faktura gratis")
    # SD(märke, modellnamn, variant, bild, drivmedel, kr/mån, mil/år (0 = står inte), säljare, ort, adress, insats (-1 = står inte), [uppläggning, avi] eller null, fler mil eller null, obligatorisk försäkring kr/mån, slutdatum, lagerbil 1/0, not, märkets eget pris 1/0)
    mer = {k: v for k, v in (y.get("mer") or {}).items() if int(k) > (y.get("mil") or 0)} or None
    rader.append("      SD(" + ", ".join(map(J, [marke, mnamn, var, f, dm, y["pris"], y.get("mil") or 0, y["saljare"], ort1, y["url"], -1 if insats is None else insats, avg, mer, y.get("obl_forsakring") or 0, y.get("slutdatum"), 1 if y.get("lagerbil") else 0, ". ".join(noter), 1 if "nationellt" in y["saljare"] or y["kalla"] in ("polestar.com", "alpinecars.se") else 0])) + "),")
    stat["ok"] += 1
block = "      // --- DIREKT START: erbjudanden från handlarnas egna sidor (genereras av verktyg/gen_direkt.py – ändra inte för hand) ---\n" + "\n".join(rader) + "\n      // --- DIREKT SLUT ---"
app = re.sub(r"      // --- (BILWEB|DIREKT) START.*?// --- \1 SLUT ---", lambda m: block, app, count=1, flags=re.S)
open(APP, "w", encoding="utf-8").write(app)
for n, l in (("korttid", kort), ("begagnad", beg)): json.dump({"datum": IDAG.isoformat(), "erbjudanden": l}, open(f"{KALLA}/{n}.json", "w", encoding="utf-8"), ensure_ascii=False, indent=0)
print(dict(stat)); print("drivmedel okänt:", dict(okand.most_common(25)))
print(sorted({r.split("(", 1)[1].split('", "')[0][1:] + "|" + r.split('", "')[1] for r in rader}))
