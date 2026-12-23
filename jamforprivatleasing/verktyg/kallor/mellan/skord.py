"""Privatleasing av nya bilar direkt från mellanstora handlares EGNA sidor (inte Bilweb/Wayke/Bytbil).
Kör:  python3 skord.py data.json            alla källor
      python3 skord.py ut.json bilab.se ... bara angivna källor
Behöver hjalp.py i samma mapp (följer robots.txt, högst 2 anrop/s per sajt, slutar vid 401/403/429). Tar ca 10 min (Newman är långsammast: 30 s mellan anropen enligt deras robots.txt).
Allt som inte står på sidan blir null. Erbjudanden vars slutdatum har passerat tas inte med."""
import re, sys, json, html, datetime, urllib.parse, traceback
from concurrent.futures import ThreadPoolExecutor
import hjalp as H
IDAG = datetime.date.today().isoformat()
MAN = dict(zip("jan feb mar apr maj jun jul aug sep okt nov dec".split(), range(1, 13)))
MARKEN = ["Volkswagen", "Audi", "Škoda", "Skoda", "SEAT", "CUPRA", "Hyundai", "Kia", "Peugeot", "Opel", "Citroën", "Citroen", "DS", "Mazda", "Mitsubishi",
          "Suzuki", "Toyota", "BMW", "MINI", "Mercedes-Benz", "Nissan", "Honda", "Zeekr", "XPENG", "Ford", "Dacia", "Renault", "Leapmotor", "Volvo", "Subaru"]
PR = r"(\d{1,2}[ .]?\d{3})"

def tal(s):
    s = re.sub(r"[^\d]", "", str(s or "")); return int(s) if s else None
def sida(u):
    """(slutadress, råtext, ren text) – eller None om sidan inte svarar 200."""
    k, e, s = H.hamta(u)
    if k >= 500: k, e, s = H.hamta(u)
    if k != 200: print("  hoppar", k, u, flush=True); return None
    return e, s, H.text(s)
def lankar(x, rx):
    if not x: return []
    L = [urllib.parse.urljoin(x[0], html.unescape(q)) for q in re.findall(r'href="([^"#]+)', x[1])]
    return [u for u in dict.fromkeys(L) if re.search(rx, u)]
def marke(n): return next((q for q in MARKEN if n.lower().startswith(q.lower())), None)
def datum(t):
    """Första 'gäller t.o.m.'-datumet i texten som ÅÅÅÅ-MM-DD, annars None."""
    m = re.search(r"(?i)(?:t\.? ?o\.? ?m\.?|\btom|fram till|giltigt till:?|gäller till:?)[ |]*(?:(20\d\d)[-.](\d\d)[-.](\d\d)|(\d{1,2})/(\d{1,2})[-–/ ]*(20\d\d)|(\d{1,2}) ([a-zå-ö]{3})[a-zå-ö]*\.? (20\d\d))", t)
    if not m: return None
    g = m.groups()
    if g[0]: return f"{g[0]}-{g[1]}-{g[2]}"
    if g[5]: return f"{g[5]}-{int(g[4]):02}-{int(g[3]):02}"
    return f"{g[8]}-{MAN[g[7].lower()]:02}-{int(g[6]):02}" if g[7].lower() in MAN else None
def passerad_bestallning(t):
    """True om annonstexten säger "beställ din bil senast d/m" och dagen har passerat (motsäger prisrutans datum)."""
    for d, m in re.findall(r"(?i)beställ (?:din |nya )?bil(?:en)? senast (\d{1,2})/(\d{1,2})", t):
        try: k = (datetime.date.fromisoformat(IDAG).replace(month=int(m), day=int(d)) - datetime.date.fromisoformat(IDAG)).days
        except ValueError: continue
        if k < 0 or k > 180: return True
    return False
def villkor(t):
    """Avtalstid, mil/år, avgifter och insats ur villkorstexten. Olika värden i samma text => null."""
    def en(v): v = set(v); return v.pop() if len(v) == 1 else None
    ar = [tal(x) for x in re.findall(r"(\d[\d .]*) ?mil ?(?:/|per|pr) ?år", t)]
    tot = [tal(x) for x in re.findall(r"(?<![\d/])(3[ .]?000|4[ .]?500|6[ .]?000) mil(?! ?(?:/|per|pr) ?år)", t)]
    m = en(int(x) for x in re.findall(r"\b(12|24|36|48) ?(?:mån|månader|månaders)\b", t)); mil = en(ar)
    if mil is None and not ar and m and en(tot): mil = en(tot) * 12 // m
    i = re.search(r"(\d[\d .]*) ?mil ?(?:/|per) ?år ingår", t)
    if mil is None and i: mil = tal(i.group(1))
    u = re.findall(r"(?i)uppl[a-zåäö.]*(?: avg\.?)?(?: om)? (\d[\d ]*) ?kr", t); a = re.findall(r"(?i)(?:avi[a-z]*|admin[a-z]*)\.?(?: avg\.?)?(?: om)? (\d+) ?kr", t)
    b = re.search(r"(?i)uppl[a-zåäö]*- och [a-z]*avgift tillkommer med (\d+) kr resp\.? (\d+) ?kr", t)
    if b: u, a = [b.group(1)], [b.group(2)]
    ins = 0 if re.search(r"(?i)ingen kontantinsats|utan kontantinsats|slipper (?:du )?kontantinsats|\b0 ?kr i kontantinsats|\b0 ?% särskild|ingen särskild leasingavgift", t) else None
    return {"manader": m, "mil": mil, "uppl": en(map(tal, u)), "avi": en(map(tal, a)), "insats": ins}
def fuel(s):
    s = s.lower()
    if re.search(r"plug|phev|laddhybrid|e-?hybrid|tfsi e\b|bensin\+el", s): return "Laddhybrid"
    if re.search(r"hybrid|e:hev|\bhev\b|e-power", s): return "Hybrid"
    if re.search(r"100 ?%|elektrisk|electric|e-tron|\bkwh\b|\bid\. ?|\bë-|ioniq|\bel\b|elbil|bz4x|c-hr\+|aceman|tavascan|raval|born|epiq|elroq|enyaq|xpeng|zeekr|ariya|leaf|gen-e", s): return "El"
    if re.search(r"diesel|tdi|hdi", s): return "Diesel"
    if re.search(r"bensin|tsi|tfsi|t-gdi|puretech|mpi", s): return "Bensin"
def O(kalla, ma, modell, rubrik, pris, url, saljare, ort, **k):
    o = dict(marke={"Skoda": "Škoda", "Citroen": "Citroën", "XPeng": "XPENG"}.get(ma, ma), modell=modell.strip(), rubrik=re.sub(r"\s+", " ", rubrik).strip(" *|"), pris=tal(pris), manader=None, mil=None, insats=None, uppl=None,
             avi=None, mer=None, drivmedel=None, arsmodell=None, saljare=saljare, ort=ort, url=url, kalla=kalla, begagnad=False, lagerbil=False, slutdatum=None, anm=None)
    for a, b in k.items():
        assert a in o, a
        o[a] = b
    o["drivmedel"] = o["drivmedel"] or fuel(f"{o['modell']} {o['rubrik']}")
    o["drivmedel"] = {"Plug-in hybrid": "Laddhybrid", "Bensin/Hybrid": "Hybrid"}.get(o["drivmedel"], o["drivmedel"]); o["modell"] = o["modell"].replace("Z-RV", "ZR-V")
    if o["drivmedel"] in ("Hybrid", "Bensin") and re.search(r"(?i)plug|phev|laddhybrid", o["rubrik"]): o["drivmedel"] = "Laddhybrid"
    if o["marke"] == "DS": o["modell"] = "DS " + re.sub("(?i)^ds ?", "", o["modell"])
    o["modell"] = re.sub("(?i)^nya ", "", o["modell"]); return o

# ---------- RN Automotive (Hedins plattform på egen domän) ----------
def rnautomotive():
    def data(s):
        m = re.search(r'<script id="__NEXT_DATA__"[^>]*>(.*?)</script>', s, re.S); r, tot = [], [0]
        def g(o):
            if isinstance(o, dict):
                if o.get("content") and "total_items" in o: tot[0] = o["total_items"]
                if "car_id" in o and "car_brand" in o: r.append(o)
                else: [g(v) for v in o.values()]
            elif isinstance(o, list): [g(v) for v in o]
        if m: g(json.loads(m.group(1)))
        return r, tot[0]
    ut = []
    for ma in ("dacia", "renault"):
        n = 0
        while True:
            x = sida(f"https://rnautomotive.se/{ma}/bilar/nya-bilar" + (f"?page={n}" if n else ""))
            if not x: break
            r, tot = data(x[1])
            for c in r:
                p = c.get("car_private_leasing_option")
                if not p or not p.get("monthly_cost") or c.get("car_vehicle_type_code") != "PC" or c.get("car_condition") != "Ny": continue
                d = p.get("disclaimer") or ""; o = c.get("car_site_city")
                ut.append(O("rnautomotive.se", c["car_brand"], c["car_model"], c.get("car_model_text") or c.get("car_version"), p["monthly_cost"], f"https://rnautomotive.se/bilar/{c['car_id']}/{c['slug']}", f"RN Automotive {o or ''}".strip(), o,
                    manader=p.get("months"), mil=p.get("mileage"), uppl=p.get("start_fee"), avi=p.get("invoice_fee"), insats=villkor(d)["insats"], drivmedel=c.get("car_fuel"), arsmodell=c.get("car_year"), lagerbil=True, slutdatum=datum(d), begagnad=(c.get("car_mileage") or 0) > 100))
                y = sida(ut[-1]["url"])          # bilens egen sida: annonstexten kan motsäga prisrutan
                if not y or passerad_bestallning(y[2]): print("  struken, går inte att öppna eller gammalt beställningsdatum:", ut.pop()["url"])
            n += 1
            if n * 48 >= tot or not r: break
    return ut

# ---------- Atteviks (hela lagret ligger i söksidan) ----------
def atteviks():
    x = sida("https://www.atteviks.se/kopa-salja-bil/kop-bil/sok-bil"); ut = []
    for id_, t, lp, ar, mil, br, ort, kort in re.findall(r'\{id:"([^"]+)",title:"([^"]*)",price:[^,]*,leasingPrice:(\d+),modelYear:(\d+),mileage:(\d+),fuelTypes:"([^"]*)",gearboxType:"[^"]*",position:\{city:"([^"]*)"\},shortDescription:"((?:[^"\\]|\\.)*)"', x[1]):
        u = "https://www.atteviks.se/bil/" + urllib.parse.quote(t) + "&id=" + id_; y = sida(u)      # 500 = annonsen går inte att öppna
        m = y and re.search(r"Privatleasingpris: \| " + PR + " kr", y[2])
        if not m: continue
        b = re.search(r'<meta name="description" content="([^"]*)', y[1]); b = re.sub(r"\s+", " ", html.unescape(b.group(1)).replace("\xa0", " ")) if b else ""
        p = tal(m.group(1)); kort = kort.replace("\\u002F", "/").replace('\\"', '"')
        andra = {tal(q) for q in re.findall(PR + r" ?(?:kr|sek)? ?/ ?mån", kort + " " + b, re.I)}
        if andra and p not in andra: print("  priset i texten skiljer sig:", u, p, andra); continue
        v = villkor(re.sub("(?i)trygghetsgaranti 12/24/36 månader", "", b)); f = re.search(r"från " + PR + r" ?kr/mån med en första förhöjd avgift på (\d[\d ]*) ?kr", b)
        if f: v["insats"] = tal(f.group(2)) if tal(f.group(1)) == p else None
        elif re.search("(?i)utan insats", b): v["insats"] = 0
        if "mil/år i 3 år" in b: v["manader"] = 36
        g = re.search(r"Mätarställning \|(.{0,1500})", y[2]); g = villkor(re.sub("(?i)trygghetsgaranti 12/24/36 månader|ingen insats", lambda q: "utan kontantinsats" if "insats" in q.group(0).lower() else "", g.group(1))) if g else {}      # utrustningslistan på bilens sida
        v = {k: g.get(k) if v[k] is None else v[k] for k in v}
        ma = marke(t) or t.split()[0]; mod = t[len(ma):].strip()
        if mod == "Tiguan" and re.search(r"(?i)id\.? ?tiguan", kort): mod = "ID. Tiguan"
        ut.append(O("atteviks.se", ma, mod, f"{t} {kort}", p, u, "Atteviks " + ort, ort, drivmedel={"Bensin+El": "Laddhybrid"}.get(br, br), arsmodell=int(ar), lagerbil=True, begagnad=int(mil) > 100,
                    anm="Uppläggnings- och administrationsavgift 995 kr enligt annonsen" if re.search(r"administrationsavgift på 995", b) else "Serviceavtal ingår inte" if "Serviceavtal ingår ej" in b else None, **v))
    return ut

# ---------- Kia hos Förenade Bil ----------
def forenadebil_kia():
    L, n = [], 1
    while n < 10:
        x = sida("https://www.forenadebil.com/privatleasing/" + (f"page/{n}/" if n > 1 else "")); n += 1
        N = [u for u in dict.fromkeys(re.findall(r"https://www\.forenadebil\.com/privatleasing/kia-[a-z0-9-]+/", x[1].replace("\\/", "/"))) if u not in L] if x else []; L += N
        if not N or f"/privatleasing/page/{n}/" not in x[1]: break
    ut = []
    for u in L:
        x = sida(u); k = "var nitea_private_leasing_data = "
        if not x or k not in x[1]: continue
        d, _ = json.JSONDecoder().raw_decode(x[1][x[1].find(k) + len(k):]); b = d["basic"]; v = villkor(x[2]); cl = d.get("contract_lengths") or []; dm = [c for c in d.get("driving_mileages") or [] if c.get("active")]
        if d.get("status") != "publish" or not b.get("regular_price") or len(cl) != 1 or not dm: continue
        ar = cl[0]["months"] / 12; bas = min(dm, key=lambda c: c["mileage"]); pl = lambda c: c.get("sale_price") or c.get("regular_price") or 0
        ut.append(O("forenadebil.com", b["brand_name"], b["model_name"], f"{b['brand_name']} {d['name']}", pl(b) + pl(bas) + pl(cl[0]), u, "Förenade Bil (Kia)", "/".join(f["name"] for f in d.get("facilities", [])) or "Göteborg", manader=cl[0]["months"], mil=round(bas["mileage"] / ar),
                    uppl=v["uppl"], avi=v["avi"], insats=0, mer={str(round(c["mileage"] / ar)): pl(c) - pl(bas) for c in dm if c is not bas} or None, drivmedel=b.get("fuel_type_name")))
    return ut          # insats 0: "ingen kontantinsats" står på listsidan /privatleasing/

# ---------- BMW/MINI hos Förenade Bil (Skåne/Halmstad) ----------
def forenadebil_bmw():
    ut = []
    for u in lankar(sida("https://forenadebil.se/kampanjer/"), r"forenadebil\.se/[a-z0-9-]+/$"):
        if re.search(r"service|event|om-oss|historia|anlagg|lager|kampanjer|polic|samtycke|vissel|verkstad|feed|wp-json", u): continue
        y = sida(u)
        if not y or "rivatleas" not in y[2]: continue
        t = y[2].split("Jag är intresserad av att boka")[0]; v = villkor(t); sl = datum(t)
        for m in re.finditer(r"[Vv]i (?:erbjuder )?(?:erbjuder vi )?(?:privatleasing (?:på|av) )?(?:helt elektriska |bensindrivna )?((?:BMW|MINI) [^|?]{2,90}?) (?:för privatleasing )?från " + PR + r" ?kr/mån", t):
            namn = m.group(1); ma = namn.split()[0]; el = re.search(r"(?i)helt elektriska|elförbr|elektrisk räckvidd", t)
            ut.append(O("forenadebil.se", ma, re.sub(r"(?i) (inkl|utrustad|active|m sport|edrive).*", "", namn[len(ma):]), namn, m.group(2), u, "Förenade Bil (BMW/MINI)", "Malmö/Lund/Helsingborg/Ängelholm/Kristianstad/Halmstad", slutdatum=sl, drivmedel="El" if el else "Bensin" if "ensin" in t else None, **v))
    return ut

# ---------- Uppsala och Dala Bilgalleri (samma mall) ----------
def bilgalleri(dom, saljare, ort):
    def f():
        L, ut = [], []
        for n in range(1, 12):
            N = [u for u in lankar(sida(f"https://{dom}/erbjudande/" + (f"page/{n}/" if n > 1 else "")), r"/erbjudanden/[^/]+/$") if u not in L]; L += N
            if not N: break
        for u in L:
            x = sida(u); m = x and re.search(r"Företagsbil \| Kontakt \| (?:Gäller t\.o\.m\. (\S+) \| )?Privatleasing: \| ([^|]+) \| (.*?)(\d{1,2} ?\d{3}) \| kr/mån \|(.*?)(?:Jag är intresserad|Bilmodell:)", x[2])
            if not m: continue
            namn = m.group(2).strip(); r = m.group(3).split("|")[0].strip(); n2 = re.sub("^Nya ", "", namn); ma = marke(n2); dr = re.search(r"Drivmedel: \| ([^|(]+)", x[2])
            ut.append(O(dom, ma, n2[len(ma):], f"{namn} {'' if r == 'från' else r}", m.group(4), u, saljare, ort, slutdatum=m.group(1), drivmedel=dr and dr.group(1).strip(), anm="Försäkring tillkommer" if "örsäkring tillkommer" in m.group(5) else None, **villkor(m.group(5))))
        return ut
    return f

# ---------- Toyota: Biltrean och Europeiska Motor (samma plattform) ----------
def toyota(bas, dom, saljare, ort):
    def f():
        ut = []; e = sida(bas + "/kampanjer/personbilar/easy-privatleasingerbjudande"); L = lankar(e, r"/kampanjer/personbilar/[^/?]+$") + lankar(sida(bas + "/kampanjer"), r"/kampanjer/personbilar/[^/?]+$")
        for u in dict.fromkeys(L):
            y = sida(u); m = y and re.search(r"Easy Privatleasing \| " + PR + r" \| kr/mån \| Mer information \| ([^|]+)", y[2])
            if not m: continue
            n = re.search(r"Alla kampanjer \| / \| Personbilar \| / \| ([^|]+) \|", y[2]).group(1).strip(); v = villkor(m.group(2))
            if e and re.search("ingen kontantinsats", e[2]): v["insats"] = 0
            ut.append(O(dom, "Toyota", re.sub("^Toyota ", "", n), n, m.group(1), u, saljare, ort, slutdatum=datum(m.group(2)), **v))
        return ut
    return f

# ---------- Bilab, Kungälv ----------
def bilab():
    ut = []
    for u in [q for q in H.sitemap("https://bilab.se/sitemap.xml") if re.search(r"^https://bilab\.se/(volkswagen|audi)/[^/?]+$", q)]:
        y = sida(u); m = y and re.search(r"Aktuella kampanjer på \| ([^|]+) \| Privatleasing \| (.*?)Gäller t\.o\.m\. \| ([^|]+) \| \.(.*?)\| (?:Rekommenderade priser|Priser) \|", y[2])
        if not m: continue
        ma = "Audi" if "/audi/" in u else "Volkswagen"; v = villkor(m.group(4)); namn = None
        for d in [q.strip() for q in m.group(2).split("Kampanjpris vid köp")[0].split("|")]:
            p = re.fullmatch(PR + r" kr/mån", d)
            if p and namn: ut.append(O("bilab.se", ma, m.group(1), f"{ma} {namn}", p.group(1), u, "Bilab", "Kungälv", slutdatum=datum("t.o.m. " + m.group(3)), anm="Serviceavtal ingår inte" if "ingår inte" in m.group(4) else None, **v)); namn = None
            elif d and namn is None and not re.search(r"(?i)kan läggas till|uppgradera|förbrukning", d): namn = d
    return ut

# ---------- Börjessons ----------
def borjessons():
    ut = []
    for u in lankar(sida("https://www.borjessonsbil.se/kampanjer"), r"borjessonsbil\.se/kampanjer/[^/]+/[^/?]+$"):
        y = sida(u)
        if not y: continue
        t = y[2]
        for d in re.split(r"(?=\| (?:Volkswagen|Audi|Skoda|Škoda|SEAT|CUPRA) \| [^|]{4,90} \|(?: [^|]* \|){0,4}? Pris från \|)", t)[1:]:
            ma, namn = [q.strip() for q in d.split("|")[1:3]]; m = re.search(r"Privatleasing från \| " + PR + r" ?kr/mån(\*?)", d.split("Utrustad med")[0])
            if not m: continue
            w = re.search(r"(?i)\| " + re.sub("^[SŠ]", "[SŠ]", ma) + r" Privatleasing:? ?(.*?)(?:Business Lease|\*\*|Fullständiga|Köp till)", t); v = villkor(w.group(1) if w else "")
            if m.group(2):
                i = re.search(r"\*Privatleasingpriset avser inkl\.? (\d[\d.]*) ?kr (?:i första|kontant|förhöjd|insats)", d) or re.search(r"\*Privatleasingpriset avser inkl\.? (\d[\d.]*) ?kr (?:i första|kontant|förhöjd|insats)", t); v["insats"] = tal(i.group(1)) if i else None
            ut.append(O("borjessonsbil.se", ma, re.split(r" (?:\d{2,3} (?:hk|h|TSI)|eTSI|TSI|TDI|Trend|Life|Style|Essence|Pro|GTX|R-)", namn)[0], f"{ma} {namn}", m.group(1), u, "Börjessons Bil", "Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", slutdatum=datum(t), **v))
    return ut

# ---------- Mercedes: Veho ----------
def veho():
    x = sida("https://www.vehobil.se/bilar/leasing/mercedes-privatleasing/"); ut = []
    for u in lankar(x, r"vehobil\.se/modeller/[^/]+/$"):
        y = sida(u); m = y and re.search(r"Privatleasing fr \| " + PR + r" \| kr/mån", y[2])
        if not m: continue
        w = re.search(r"Privat ?Leasing erbjuds av [^|]*", y[2], re.I); w = w.group(0) if w else ""; v = villkor(w); v["insats"] = None
        h = re.search(r"(?s)<h1[^>]*>(.*?)</h1>", y[1]); namn = re.sub(r"\s+", " ", html.unescape(re.sub("<[^>]+>", " ", h.group(1)))).strip() if h else u.split("/")[-2]
        d = re.search(r"\| [^|]* \| ([^|]*) \| Privatleasing fr " + m.group(1), x[2]); d = d.group(1) if d and x[2].count("Privatleasing fr " + m.group(1)) == 1 else ""
        ut.append(O("vehobil.se", "Mercedes-Benz", re.sub("(?i)nya |helelektriska |eldrivna |mercedes-benz ", "", namn), namn, m.group(1), u, "Veho Bil", "Stockholm/Uppsala/Karlstad/Örebro", slutdatum=datum((re.search(r"Erbjudandet gäller ordertecknat [^|]{0,40}", y[2]) or [""])[0]), drivmedel="El" if "Elbil" in d or re.search(r"-eq/|elektrisk", u) else "Laddhybrid" if "Laddhybrid" in d and not re.search(r"Drivmedel \| (?:[^|]+ \| )*?Diesel \|", y[2]) else None,   # finns både diesel och laddhybrid står det inte vilken från-priset gäller
                    anm="Förhöjd första avgift kan krävas enligt villkoren" if "förhöjd första avgift" in w else None, **v))
    return ut

# ---------- RA Motor ----------
def ramotor():
    ut = []
    for u in lankar(sida("https://ramotor.se/kampanjer/"), r"ramotor\.se/kampanjer/[^/]+/$"):
        y = sida(u)
        if not y or "| Nya bilar i kampanjen |" not in y[2]: continue
        t = y[2]; h, rest = t.split("| Nya bilar i kampanjen |", 1); lista = rest.split("| Intresseanmälan | Boka provkörning")[0]; vt = t[t.find("| Villkor |"):].split("| Skicka intresseanmälan")[0] if "| Villkor |" in t else ""; sl = datum(h) or datum(vt); hv = villkor(h)
        vt = " ".join(re.findall(r"Privatleasing.*?(?=Billån|$)", vt))      # billånets avgifter får inte följa med
        if "zeekr-7gt" in u:
            v = villkor(vt); v["mil"] = 1000 if v["manader"] == 12 and "max 1 000 mil under avtalstiden" in vt else None
            for m in re.finditer(r"\| (Zeekr 7GT [^|]+) \| " + PR + r" kr \| per månad", t): ut.append(O("ramotor.se", "Zeekr", "7GT", m.group(1), m.group(2), u, "RA Motor", "Uppsala", slutdatum=sl, **v))
            continue
        ma = next((b for b in ("Hyundai", "Honda", "Nissan", "Mazda", "Subaru") if b.lower() in u), "Hyundai" if "tucson" in u else None)
        if not ma: continue
        for d in lista.split("Gör en intresseanmälan"):
            c = [q.strip() for q in d.split("|") if q.strip()]
            while c and c[0] not in ("Privatleasing", "Kampanj"): c.pop(0)
            if len(c) < 4: continue
            m = re.search(r"\| Privatleasing \| (?:från )?" + PR + r" kr/mån", d) or (c[0] == "Privatleasing" and "Billån" not in d and re.search(r"\| " + PR + r" kr/mån", d))
            if not m: continue
            mod = re.sub(f"(?i)^{ma} ", "", c[1]); bit = vt
            if ma == "Hyundai" and "Privatleasing för i20 och BAYON" in vt: a, _, b = vt.partition("Privatleasing för i20 och BAYON"); bit = b if mod in ("i20", "BAYON") else a
            if ma == "Hyundai" and "i20 och BAYON: rörlig" in vt: a, _, b = vt.partition("i20 och BAYON: rörlig"); bit = (b if mod in ("i20", "BAYON") else a if "TUCSON" not in mod else "") + " 36 mån, max 1 000 mil/år"
            v = villkor(bit); v = {k: hv[k] if v[k] is None and k not in ("uppl", "avi") else v[k] for k in v}
            if v["mil"] is None and "3 000 mil på 36 månader" in t: v["mil"], v["manader"] = 1000, 36
            ut.append(O("ramotor.se", ma, mod, f"{ma} {mod} {c[2]}", m.group(1), u, "RA Motor", "Kungsängen" if ma == "Nissan" else "Uppsala/Knivsta/Kungsängen/Haninge", slutdatum=sl, lagerbil="lagerbil" in c[2].lower(), **v))
    return ut

# ---------- Svema Bil, Karlstad ----------
def svema():
    u = "https://www.svemabil.se/privatleasing.html"; t = sida(u)[2]; ut = []; ay = "Peugeot Privatleasing/Mitsubishi Privatleasing 36" in t and "obligatorisk försäkring" in t and "395 kr/mån" in t
    for m in re.finditer(r"\| (HYUNDAI|PEUGEOT|MITSUBISHI) \| ([^|]+) \| ((?:(?!Kontakta en säljare)[^|]*\| )+)Kontakta en säljare", t):
        ma = m.group(1).capitalize(); namn, d = m.group(2).strip(), m.group(3); bas = re.search(r"36 månader \| 1 000 mil/år \| (?:Nu: )?" + PR + r" kr/mån", d); nu = re.search(r"Nu fr\. " + PR, d)
        if not bas: continue
        mod = re.split(r" (?:1\.\d|GT|Style|Allure|Essential|Standard|Long|Active|PHEV|Hybrid)", namn)[0]; k = dict(mil=1000, insats=0 if ma != "Mitsubishi" and "erbjuder privatleasing utan kontantinsats" in t else None, drivmedel=fuel(namn + " " + d))
        ut.append(O("svemabil.se", ma, mod, f"{ma} {namn}", (nu or bas).group(1), u, "Svema Bil", "Karlstad", manader=36, anm="Obligatorisk försäkring 395 kr/mån tillkommer" if ay and ma != "Hyundai" else None, **k))
        for n, p in re.findall(r"(12|24) månader " + PR + r" kr/månad", d): ut.append(O("svemabil.se", ma, mod, f"{ma} {namn}", p, u, "Svema Bil", "Karlstad", manader=int(n), **k))
    return ut

# ---------- Hyundai Center Malmö (MMC) ----------
def mmc():
    v36 = sida("https://www.mmcmalmo.se/privatleasing-2/"); ut = []; gen = 36 if v36 and "leasar din nya bil i 36 månader" in v36[2] else None
    T = {(a.strip().lower(), tal(b)): villkor(c) for a, b, c in re.findall(r"\| ([^|]+) \| Privatleasing från " + PR + r" kr/mån \| Villkor för priset \| ([^|]+)", v36[2])} if v36 else {}
    for u in lankar(sida("https://www.mmcmalmo.se/begagnadebilar/?betal=leasing"), r"/begagnadebilar/\d+-"):
        y = sida(u); m = y and re.search(r"Ny · Privatleasing \| (?!\d)([^|]+) \| " + PR + r" kr/mån \| (20\d\d) \| (\d[\d ]*) mil \| ([^|]+) \|", y[2])
        if not m: continue
        mo = re.search(r"Modell \| ([^|]+) \| Skick", y[2]); mo = mo.group(1).strip() if mo else m.group(1).split()[1]; ph = "lug-in" in m.group(1); br = "Laddhybrid" if ph else m.group(5).strip().replace("Hybrid el/bensin", "Hybrid")
        v = T.get((mo.lower() + {"Hybrid": " hybrid", "Laddhybrid": " plug-in hybrid"}.get(br, ""), tal(m.group(2)))) or {}
        w = villkor(y[2].split("Om bilen", 1)[-1].split("Modellinformation")[0]); v = {k: w[k] if w[k] is not None else v.get(k) for k in w}; v["manader"] = v["manader"] or gen
        ut.append(O("mmcmalmo.se", "Hyundai", mo, m.group(1), m.group(2), u, "Hyundai Center Malmö (MMC)", "Malmö", arsmodell=int(m.group(3)), drivmedel=br, lagerbil=True, begagnad=tal(m.group(4)) > 100, **v))
    return ut

# ---------- Bråviken Bil, Norrköping ----------
def braviken():
    u = "https://bravikenbil.se/kampanjer/"; t = sida(u)[2]; ut, L = [], []
    a = re.search(r"Privatleasing genom Ayvens[^|]*avtalstid 36 månader, 1 000 mil/år", t); ob = "Obligatorisk försäkring 395 kr/mån tillkommer" if a and "obligatorisk försäkring" in t and "395 kr/mån" in t else None
    for m in re.finditer(r"LÄS MER OM ([^|]+) \| ((?:Privatleasing – [^|]+ \| 36 månader \| Från [^|]+ \| )+)", t):
        n = re.sub("^NYA ", "", m.group(1).strip()); ma = marke(n); mod = n[len(ma):].strip().capitalize()
        for br, p in re.findall(r"Privatleasing – ([^|]+) \| 36 månader \| Från " + PR + r" kr/mån", m.group(2)):
            ut.append(O("bravikenbil.se", ma, mod, f"{ma} {mod} {br}", p, u, "Bråviken Bil", "Norrköping", manader=36, mil=1000 if a else None, drivmedel={"Elbil": "El", "Plug-in Hybrid": "Laddhybrid"}.get(br.strip(), br.strip()), anm=ob))
    for n in range(1, 9):
        N = [q for q in lankar(sida("https://bravikenbil.se/nya-personbilar-i-lager/" + (f"page/{n}/" if n > 1 else "")), r"/begagnade-bilar/[^/]+-\d+/$") if q not in L]; L += N
        if not N: break
    for q in L:
        y = sida(q); m = y and re.search(r"Begagnade bilar \| / \| ([^|]+) \| [^|]+ \| ([^|]+) \| Årsmodell \| (20\d\d) \| Leasing \| " + PR + r" \| kr/mån", y[2])
        if not m: continue
        kropp = y[2][m.start():].split("Liknande")[0]
        if not re.search("(?i)privatleas", kropp): print("  oklart om det gäller privatpersoner:", q); continue
        n1 = m.group(1).strip(); ma = n1.split()[0]; dr = re.search(r"Drivmedel \| ([^|]+)", kropp)
        ut.append(O("bravikenbil.se", ma, n1[len(ma):], m.group(2), m.group(4), q, "Bråviken Bil", "Norrköping", arsmodell=int(m.group(3)), lagerbil=True, drivmedel=dr and dr.group(1).strip().replace("Hybrid el/bensin", "Hybrid"), **villkor(kropp)))
    return ut

# ---------- Aros Auto, Västerås ----------
def arosauto():
    L = lankar(sida("https://arosauto.se/kampanj-aktuella/"), r"/privatleasing-fr[^/]*/$"); ut = []
    if not L: return ut
    u, _, t = sida(L[0]); ins = 0 if "Ingen kontantinsats behövs" in t else None
    for blk in re.split(r"\| Peugeot \| (?=(?:2008|3008|408|5008|Traveller))", t)[1:]:
        fam = blk.split("|")[0].split("&")[0].strip(); blk = blk.split("Jag vill veta mer om")[0]
        for d in re.split(r"(?=\| (?:Bensin|Hybrid AUT|Hybrid \| AUT|Plug-in hybrid|E-\d+ – 100% elektrisk|Diesel \| AUT) \|)", blk)[1:]:
            typ = d.split("|")[1].strip(); el = "elektrisk" in typ; mod = re.match(r"E-\d+", typ).group(0) if el else fam; a = re.search(r"Avtalstid: \| 36 mån", d)
            for ver, mn, p in re.findall(r"\| ([A-Z][^|:]*?)(?: (12|36) mån)?: \| " + PR + r" kr/mån", d):
                ut.append(O("arosauto.se", "Peugeot", mod, f"Peugeot {mod} {ver}" + ("" if el else " " + typ), p, u, "Aros Auto", "Västerås", manader=int(mn) if mn else 36 if a else None, insats=ins, drivmedel="El" if el else {"Plug-in hybrid": "Laddhybrid", "Hybrid AUT": "Hybrid"}.get(typ, typ)))
    return ut

# ---------- Olofsson Auto ----------
def olofsson():
    ut = []
    for u in [q for q in H.sitemap("https://olofssonauto.com/sitemap_index.xml") if "/vehicles/" in q and "privatleas" in q]:
        y = sida(u); m = y and re.search(r"\| ([^|]*[Pp]rivatleasing[^|]*) \| " + PR + r" \| kr/mån \|(.*?)Beskrivning \|(.*?)Utrustning \|", y[2])
        if not m: continue
        if not re.search(r"\b36 mån", m.group(4)): print("  oklara villkor:", u); continue
        g = lambda k: ((re.search(k + r" \| ([^|]+)", m.group(3)) or [None, ""])[1]).strip(); b = m.group(4)
        ut.append(O("olofssonauto.com", g("Märke"), g("Modell"), re.sub(r"(?i) privatleasing.*", "", m.group(1)), m.group(2), u, "Olofsson Auto", "Norrköping", arsmodell=tal(g("Modellår")), drivmedel=g("Bränsle"), begagnad=(tal(g("Miltal")) or 0) > 100,
                    anm="Försäkring ingår" if re.search(r"(?i)inkl[^.]{0,20}försäkring", b) else None, **villkor(b[:200])))
    return ut

# ---------- Frontbilar, MotorHalland, Bilteam (samma plattform, handskrivna kampanjsidor) ----------
def frontbilar():
    L, ut = [], []
    for q in ("erbjudanden-cupra-goteborg/", "erbjudanden-seat-goteborg/", ""): L += [u.rstrip("/") for u in lankar(sida("https://frontbilar.se/" + q), r"frontbilar\.se/erbjudanden/[^/]+")]
    for u in dict.fromkeys(L):
        y = sida(u); m = y and re.search(r"Privatleasing fr\.? ?(?:\| )?" + PR + r" ?kr/mån", y[2])
        if not m: continue
        t = y[2]; namn = re.sub("(?i)^nya ", "", t.split("|")[1].strip()); ma = marke(namn)
        if not ma: continue
        v = villkor(""); i = re.search(r"36 månader, 1000 mil/år, Privatleasing utgår från (\d[\d ]*) ?kr insats", t)
        if i: v.update(manader=36, mil=1000, insats=tal(i.group(1)))
        ut.append(O("frontbilar.se", ma, re.sub(r"(?i) (1\.5|2\.0|e?tsi|e-hybrid|vz|plug|laddhybrid|58 kwh|2wd|4wd|20\d\d|\d+hk).*", "", namn[len(ma):]), namn, m.group(1), u, "Frontbilar", "Göteborg", slutdatum=datum(t), **v))
    return ut
def motorhalland():
    ut = []
    for u in dict.fromkeys(q.rstrip("/") for q in lankar(sida("https://motorhalland.se/"), r"motorhalland\.se/erbjudanden/[^/]+")):
        y = sida(u)
        if not y: continue
        t = y[2]; namn = re.sub(r" [–-] .*", "", t.split("|")[1]).strip().replace("VW ", "Volkswagen "); ma = marke(namn); g = re.findall(r"\| ([^|]+) \| \(privatleasing från " + PR + r" kr/mån", t); m = re.search(r"\| Privatleasing \| Från " + PR + r" kr/mån", t)
        if not ma or not (g or m): continue
        w = re.search(r"\*(?:CUPRA |Volkswagen |XPENG )?[Pp]rivatleasing[^|]*", t); v = villkor(w.group(0) if w else ""); i = re.search(r"med (\d[\d ]*) ?kr i första förhöjd", w.group(0) if w else "")
        if i: v["insats"] = tal(i.group(1))
        for n, p in g or [(namn, m.group(1))]: ut.append(O("motorhalland.se", ma, namn[len(ma):], n if marke(n) else f"{ma} {n}", p, u, "MotorHalland", "Halmstad", slutdatum=datum(w.group(0)) if w else None, **v))
    x = sida("https://motorhalland.se/bilar-i-lager?amountCarsToShow=300"); m = x and re.search(r"__NEXT_DATA__[^>]*>(.*?)</script>", x[1], re.S)      # lagerbilar
    C = json.loads(m.group(1))["props"]["pageProps"]["filteredCarsResponse"]["filteredCars"] if m else []; print("  motorhalland lager:", len(C))
    for c in C:
        p = c["pricePoints"]
        if c["used"] or c["isTransport"] or not (p.get("samsPrivateLeasingCostCampaign") or p.get("samsPrivateLeasingCost")) or not c.get("regNumber"): continue
        u = "https://motorhalland.se/bilar-i-lager/" + c["regNumber"].lower(); y = sida(u); m = y and re.search(r"\| Privatleasing \| " + PR + r" kr/mån", y[2])
        if m: ut.append(O("motorhalland.se", c["brand"], c["model"], f"{c['brand']} {c['model']} {c['version']}", m.group(1), u, "MotorHalland", "Halmstad", drivmedel=c["fuelType"], arsmodell=c["modelYear"], lagerbil=True, begagnad=(c.get("mileage") or 0) > 100))
    return ut
def bilteam():
    ut = []
    for u in dict.fromkeys(q.rstrip("/") for q in lankar(sida("https://bilteam.com/"), r"bilteam\.com/erbjudanden/[^/]+")):
        y = sida(u); m = y and re.search(r"Privatleasing (?:\| )?från (?:\| )?" + PR + r" ?(?:\| )?kr/mån", y[2])
        if not m: continue
        t = y[2]; n = re.sub(r" \d$", "", t.split("|")[1].strip()); w = re.search(r"(?i)[sš]koda privatleasing[^|]*", t[m.end():])
        ut.append(O("bilteam.com", "Škoda", re.sub("(?i)^[sš]koda ", "", n), n, m.group(1), u, "Bilteam", "Östhammar", slutdatum=datum(t), **villkor(w.group(0) if w else "")))
    return ut
def rabergs():
    ut = []
    for u in lankar(sida("https://rabergsbil.se/kampanjer/"), r"rabergsbil\.se/[^?]*(explorer|kuga|puma|privatleas)[^?]*/$"):
        y = sida(u)
        if not y: continue
        t = y[2]; sl = datum(t)
        for d in re.split(r"(?=\| Ford (?:Explorer|Capri|Puma Gen-E|Kuga)®? \|)", t)[1:]:
            m = re.search(r"Privatleasing från \| " + PR + r" kr/mån", d); n = d.split("|")[1].strip(" ®")
            if m: ut.append(O("rabergsbil.se", "Ford", n[5:], n, m.group(1), u, "Råbergs Bil", "Karlskrona/Kalmar", slutdatum=sl, drivmedel="El" if "Kuga" not in n else None, **villkor(t)))
    return ut

def wafab():
    u = "https://www.wafabbil.se/vara-marken/kia/alla-vara-kia-modeller/"; t = sida(u)[2]; ut = []; t = t[t.find("| Skicka |") + 9:]
    for d in t.split("| Läs mer |"):
        m = re.search(r"Privatleasing inkl\.? serviceavtal \| Från " + PR + r" ?kr/mån", d); c = [q.strip() for q in d.split("|") if q.strip()]
        if not m or len(c) < 3 or len(c[0]) > 40: continue
        g = re.search(r"Giltigt Tom – (\d+)/(\d+)", d); a = re.search(r"Giltighet tom (20\d\d-\d\d-\d\d)", t); sl = a.group(1) if a else None
        if g and sl: sl = f"{sl[:4]}-{int(g.group(2)):02}-{int(g.group(1)):02}"          # modellens eget datum går före sidans
        ver = re.search(r"\| ([^|:]{4,70}): Räntan är rörlig", d); n = re.sub("^Kia ", "", c[0]); ver = re.sub("^Kia ", "", ver.group(1).strip()) if ver else n
        ut.append(O("wafabbil.se", "Kia", n, "Kia " + (ver if n.split()[0].lower() in ver.lower() else f"{n} {ver}"), m.group(1), u, "Wafab Bil", "Karlstad/Kristinehamn/Arvika", slutdatum=sl, drivmedel={"Plug-in Hybrid": "Laddhybrid", "Elbil": "El"}.get(c[1], c[1]) if len(c[1]) < 20 else None))
    return ut
def newman():          # robots.txt anger 30 s mellan anropen för Claude – därför långsam
    ut = []
    for u in lankar(sida("https://www.newmanbil.se/kampanjer"), r"newmanbil\.se/kampanjer/[^/?]*(privatleas|citroen|peugeot|opel)[^/?]*$"):
        y = sida(u); m = y and re.search(r"Kampanjen slutar ([^|]+) \|(.*?)Visa hela erbjudandet \| Gäller denna modell \| ([^|]+) \|", y[2])
        if not m: continue
        b = m.group(2); p = re.search(r"(?i)privatleas.*?från (?:endast )?" + PR + r" kronor i månaden|från endast " + PR + r" kronor i månaden|eller " + PR + r" kronor i månaden när du väljer vår privatleasing", b)
        if not p or "rivatleas" not in b: continue
        i = re.search(r"Månadskostnaden är baserad på (\d[\d.]*) ?kr i kontantinsats", b); n = re.sub("^Nya ", "", m.group(3).strip()); ma = marke(n); v = villkor(b); v["insats"] = tal(i.group(1)) if i else None
        ut.append(O("newmanbil.se", ma, n[len(ma):], n, next(q for q in p.groups() if q), u, "Newman Bil", "Hässleholm", slutdatum=datum("t.o.m. " + m.group(1)), **v))
    return ut

KALLOR = {"wafabbil.se": wafab, "newmanbil.se": newman, "ramotor.se": ramotor, "atteviks.se": atteviks, "forenadebil.com": forenadebil_kia, "forenadebil.se": forenadebil_bmw, "rnautomotive.se": rnautomotive,
  "uppsalabilgalleri.se": bilgalleri("uppsalabilgalleri.se", "Uppsala Bilgalleri", "Uppsala"), "dalabilgalleri.se": bilgalleri("dalabilgalleri.se", "Dala Bilgalleri", "Borlänge"),
  "biltrean.se": toyota("https://www.biltrean.se", "biltrean.se", "Biltrean", "Uppsala/Norrtälje/Åkersberga"), "europeiskamotor.se": toyota("https://europeiskamotor.se", "europeiskamotor.se", "Europeiska Motor", None),
  "bilab.se": bilab, "borjessonsbil.se": borjessons, "vehobil.se": veho, "svemabil.se": svema, "mmcmalmo.se": mmc, "bravikenbil.se": braviken, "arosauto.se": arosauto,
  "olofssonauto.com": olofsson, "frontbilar.se": frontbilar, "motorhalland.se": motorhalland, "bilteam.com": bilteam, "rabergsbil.se": rabergs}
def rensa(L):
    ut = {}
    for o in L:
        if not o["pris"] or not 1000 <= o["pris"] <= 30000: continue
        if o["slutdatum"] and o["slutdatum"] < IDAG: print("  utgånget:", o["slutdatum"], o["rubrik"], o["url"]); continue
        if o["arsmodell"] and o["arsmodell"] < int(IDAG[:4]) - 1: o["begagnad"] = True
        ut.setdefault(tuple(str(o[k]).lower() for k in ("kalla", "saljare", "marke", "modell", "rubrik", "pris", "manader", "mil", "insats", "arsmodell")), o)
    return list(ut.values())
if __name__ == "__main__":
    def kor(k):
        try: r = KALLOR[k](); s = rensa(r); print(k, "hämtade", len(r), "kvar", len(s), flush=True); return s
        except Exception: print(k, "MISSLYCKADES", traceback.format_exc()[-500:], flush=True); return []
    with ThreadPoolExecutor(8) as p: D = [o for r in p.map(kor, sys.argv[2:] or list(KALLOR)) for o in r]
    print("spärrade:", H._stopp); json.dump(D, open(sys.argv[1], "w"), ensure_ascii=False, indent=1); print("KLAR", len(D))
