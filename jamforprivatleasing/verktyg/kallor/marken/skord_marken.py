"""Märkenas egna sidor (Renault, Dacia, Ford, Alpine, Mitsubishi, Polestar, MG) och Carplus.
   lynkco.com hämtas INTE: robots.txt spärrar ClaudeBot. Nybergs Bil hämtas av synliga/.
   python3 skord_marken.py ut.json            Körs varje natt, vanlig sidhämtning utan inloggning, ca 1 anrop/s.
Varje källa har ett fast mönster. Hittas inte priset ELLER villkorstexten (månader, mil, slutdatum) skrivs "SAKNAS" och raden tas inte med.
Inget gissas. Erbjudanden vars slutdatum passerat tas bort."""
import re, json, subprocess, sys, time, html, datetime
UA = "Mozilla/5.0 (compatible; JamforaPrivatleasing-bot/1.0; +https://jamforprivatleasing.se)"; IDAG = datetime.date.today().isoformat(); CACHE = {}; UT = []; FEL = []
def txt(u):
    if u in CACHE: return CACHE[u]
    r = subprocess.run(["curl", "-sL", "-m", "60", "-A", UA, "-w", "\n@@%{http_code}", u], capture_output=True).stdout.decode("utf8", "ignore")
    h, kod = r.rsplit("\n@@", 1); time.sleep(1)
    h = re.sub(r"<!--.*?-->", " ", h, flags=re.S)
    h = re.sub(r"<(script|style|noscript)\b.*?</\1>", " ", h, flags=re.S | re.I)
    h = re.sub(r"</?(span|b|strong|em|i|sup|sub|a|font|u)\b[^>]*>", "", h)
    t = html.unescape(re.sub(r"<[^>]+>", "\n", h)).replace("\u00a0", " ").replace("\u202f", " ").replace("\u200b", "").replace("\u00ad", "")
    CACHE[u] = re.sub(r"\s*\n\s*", "\n", re.sub(r"[ \t]+", " ", t)) if kod == "200" else ""
    return CACHE[u]
def tal(s): return int(re.sub(r"\D", "", s))
def ny(url, marke, modell, rubrik, pris, manader, mil, driv, saljare, ort=None, **k):
    if k.get("slutdatum") and k["slutdatum"] < IDAG: FEL.append(f"UTGÅNGET {marke} {modell} {k['slutdatum']}"); return
    r = {"marke": marke, "modell": modell, "rubrik": rubrik, "pris": pris, "manader": manader, "mil": mil, "insats": None, "uppl": None, "avi": None, "mer": None,
         "drivmedel": driv, "arsmodell": None, "saljare": saljare, "ort": ort, "url": url, "kalla": re.sub(r"^www\.", "", url.split("/")[2]), "begagnad": False, "lagerbil": False, "slutdatum": None}
    r.update(k); UT.append(r)
def hitta(m, t, vad):
    x = re.search(m, t, re.S | re.I)
    if not x: FEL.append("SAKNAS " + vad)
    return x

def renault():
    u = "https://www.renault.se/kopa/privatleasing"; t = txt(u)
    v = hitta(r"Avtalstid: 36 månader, max\. 3000 mil körsträcka\. Service ingår\. Uppläggningsavgift (\d+) kr och administrationsavgift (\d+) kr/mån", t, "Renault villkor")
    d = hitta(r"t\.o\.m\.? 4/1 2027", t, "Renault slutdatum")
    if not v: return
    for m, dr in [("Renault 5 E-Tech electric", "El"), ("Renault 4 E-Tech electric", "El"), ("Megane E-Tech electric", "El"), ("Scenic E-Tech electric", "El"), ("Clio", "Bensin"), ("Captur", None)]:
        p = hitta(r"\n" + re.escape(m) + r"\s*\n(?:(?!\nRenault |\nMegane |\nScenic |\nClio|\nCaptur).){0,220}?Privatleasa från:?\s*([\d ]+) kr/mån", t, "Renault " + m)
        if p: ny(u, "Renault", m.replace("Renault ", ""), m, tal(p[1]), 36, 1000, dr, "Renault (nationellt pris)", uppl=int(v[1]), avi=int(v[2]), insats=0 if "0 kr i kontantinsats" in t else None, slutdatum="2027-01-04" if d else None)

def dacia():
    u = "https://www.dacia.se/kopa/privatleasing"; t = txt(u)
    v = hitta(r"Avtalstid: 36 månader, max\. 3000 mil körsträcka\. Service ingår\. Uppläggningsavgift (\d+) kr och administrationsavgift (\d+) kr/mån", t, "Dacia villkor")
    d = hitta(r"Gäller kundorder t\.o\.m\. 4/1 2027", t, "Dacia slutdatum")
    if not v: return
    delar = re.split(r"\nDacia (Striker|Bigster|Duster|Sandero Stepway|Sandero|Jogger)\s*\n", t[:t.find("Enkel och trygg privatleasing")])
    n = 0
    for m, b in zip(delar[1::2], delar[2::2]):
        if "Privatleasing inkl. serviceavtal och 10 000 km/år" not in b: continue
        for x in re.finditer(r"\n([a-z][^\n]{4,50}?)\s*\n+från ([\d ]+) kr/mån", b, re.I):
            n += 1; ny(u, "Dacia", m, m + " " + x[1].strip(), tal(x[2]), 36, 1000, "Hybrid" if "hybrid" in x[1].lower() else "Bensin", "Dacia (nationellt pris)", uppl=int(v[1]), avi=int(v[2]), insats=0, slutdatum="2027-01-04" if d else None)
    if n < 8: FEL.append(f"SAKNAS Dacia: bara {n} priser")

def ford():
    u = "https://www.ford.se/erbjudanden/privatperson"; t = txt(u); n = 0
    for x in re.finditer(r"([\d ]+) kr/mån inkl moms\s*36 månader\s*10 000 km\s*Service ingår\s*([^\n]+)\s*PRIVATLEASING\s*Från ([\d ]+) kr/mån\*(.{0,420}?)ERBJUDANDET GILTIGT TILL (20\d\d-\d\d-\d\d)", t, re.S):
        if tal(x[1]) != tal(x[3]): FEL.append("OLIKA PRIS Ford " + x[2]); continue
        n += 1; m = x[2].strip(); ny(u, "Ford", m.split()[0], m, tal(x[1]), 36, 1000, "Laddhybrid" if "PHEV" in m else "El", "Ford (nationellt pris)", slutdatum=x[5])
    if not n: FEL.append("SAKNAS Ford")

def alpine():
    u = "https://www.alpinecars.se/"; t = txt(u)
    p = hitta(r"privatleasing från ([\d ]+) kr/mån\* inkl 3 års servicekontrakt", t, "Alpine pris")
    v = re.search(r"\*Privatleasing.{0,400}?Avtalstid: 36 mån[^\n]{0,600}", t, re.S)
    if p and v:
        a = re.search(r"Uppläggningsavgift (\d+) kr och administrationsavgift (\d+) kr", v[0]); m = re.search(r"max\.? 3000 mil", v[0])
        ny(u, "Alpine", "A290", "A290 inkl 3 års servicekontrakt", tal(p[1]), 36, 1000 if m else None, "El", "Alpine (nationellt pris)", uppl=int(a[1]) if a else None, avi=int(a[2]) if a else None)
    elif not v: FEL.append("SAKNAS Alpine villkor")

def mitsubishi():
    u = "https://www.mitsubishi-motors.se/privatleasing/"; t = txt(u)
    if not hitta(r"baseras på 10\.000 kr i kontantinsats", t, "Mitsubishi insats") or not hitta(r"avtalstid 36 månader, 1 000 mil/år", t, "Mitsubishi villkor"): return
    for n in ("Invite", "Intense", "Instyle"):
        p = hitta(r"\n" + n + r"\s*från ([\d.]+) kr/mån", t, "Mitsubishi " + n)
        if p: ny(u, "Mitsubishi", "Outlander", "Outlander Plug-In Hybrid AWD Automat " + n, tal(p[1]), 36, 1000, "Laddhybrid", "Mitsubishi (via Ayvens)", insats=10000, _not="Obligatorisk försäkring via Ayvens 395 kr/mån tillkommer" if "395 kr/mån tillkommer" in t else None)

def polestar():
    for s, m in (("polestar-4-coupe", "Polestar 4 coupé"), ("polestar-4-suv", "Polestar 4 SUV")):
        u = f"https://www.polestar.com/se/offers/private/{s}/"; t = txt(u)
        noter = re.findall(r"Erbjudandet gäller " + m + r" (Rear|Dual) motor med Business edition Pilot och finansieringsalternativ [\"”]([^\"”]+)[\"”] vid beställning senast (20\d\d-\d\d-\d\d)[^\n]*?inklusive moms, beräknad på 36 mån leasingperiod och 1 500 mil/år\. 0 kr i första förhöjd hyra", t, re.I)
        priser = re.findall(r"Från ([\d ]+) kr/mån", t)
        if len(priser) != len(noter) or not priser: FEL.append(f"SAKNAS {m}: {priser} {noter}"); continue
        for p, (mo, fin, d) in zip(priser, noter):
            if "privatleasing" not in fin.lower(): FEL.append(f"HOPPAR ÖVER {m} {mo} motor {p} kr: villkoret säger {fin}"); continue
            ny(u, "Polestar", m.replace("Polestar ", ""), f"{m} {mo} motor Business edition Pilot", tal(p), 36, 1500, "El", "Polestar (nationellt pris)", insats=0, slutdatum=d)

def mg():
    for s in ("mg4-ev-urban", "mgs5"):
        u = f"https://www.mg.se/campaign/{s}?offer=private-leasing-2"; t = txt(u)
        x = hitta(r"Privatleasing av (MG[^\n]+?) erbjuds genom Arval\. Månadskostnad från ([\d ]+) kr baserat på 36 månaders avtalstid och en körsträcka på 1000 mil/år[^\n]*?ordertecknas senast 31 december 2026", t, "MG " + s)
        if x: ny(u, "MG", x[1].split(" Comfort")[0], x[1], tal(x[2]), 36, 1000, "El", "MG (via Arval, nationellt pris)", slutdatum="2026-12-31")

def carplus():
    u0 = "https://carplus.se/bilar/"
    r = subprocess.run(["curl", "-sL", "-m", "60", "-A", UA, u0], capture_output=True, text=True).stdout
    lank = sorted(set(re.findall(r'https://carplus\.se/(?:pre-owned|bilar/[a-z]+)/[a-z0-9-]+/', r)))
    if len(lank) < 5: FEL.append(f"SAKNAS Carplus: {len(lank)} länkar")
    ingen = "varken betala kontantinsats, uppläggningsavgift eller depositionsavgift" in txt("https://carplus.se/privatleasing-sa-funkar-det/")
    for u in lank:
        t = txt(u); i = t.find("\nBekräftelse\n"); namn = re.search(r"\n(?:Pre-Owned )?Privatleasing av ([^\n]+)", t); v = re.search(r"\n([^\n]+)\n(\d\d) månader\n(\d{4}) mil/år\n", t)
        # priset som gäller nu är det sista "x:-/mån" mellan Bekräftelse och Privatleasing av (överstruket ordinarie pris saknar /mån)
        p = re.findall(r"([\d ]+):-\s*/mån", t[i:namn.start()]) if i > 0 and namn else []
        if len(p) != 1 or not v: FEL.append(f"SAKNAS Carplus {u} {p}"); continue
        dr = re.search(r"Drivmedel:\s*([^\n]+)", t); marke, modell = namn[1].strip().split(" ", 1); beg = "/pre-owned/" in u
        ny(u, marke, modell, f"{namn[1].strip()} {v[1].strip()}", tal(p[0]), int(v[2]), int(v[3]), dr[1].strip() if dr else None, "Carplus", insats=0 if ingen else None,
           uppl=0 if ingen or "Ingen uppläggningsavgift" in t else None, avi=0 if re.search("Ingen (faktur|avi)", t) else None, begagnad=beg, _not="Försäkring, service och vägassistans ingår" + (". Pre-Owned (begagnad bil)" if beg else ""))

for f in (renault, dacia, ford, alpine, mitsubishi, polestar, mg, carplus):
    n = len(UT)
    try: f()
    except Exception as e: FEL.append(f"FEL {f.__name__}: {e!r}")
    print(f.__name__, len(UT) - n)
json.dump(UT, open(sys.argv[1], "w"), ensure_ascii=False, indent=1)
print("TOTALT", len(UT)); print("\n".join(FEL))
