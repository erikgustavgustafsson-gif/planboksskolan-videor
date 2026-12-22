"""Hedin Automotive: "Beställningsbil" (märkenas nationella från-priser) med privatleasingpris. Körs varje natt:
   python3 skord_hedin_bestallning.py ut.json
Läser sidans egen inbäddade data (__NEXT_DATA__), samma sätt som verktyg/skord_hedin.py, men det urval som den hoppar över.
Bara personbilar (PC) med car_private_leasing_option. Pris, månader, mil och avgifter tas som de står, inget räknas ut."""
import re, json, subprocess, sys, time
UA = "Mozilla/5.0 (compatible; JamforaPrivatleasing-bot/1.0; +https://jamforprivatleasing.se)"
B = "https://hedinautomotive.se/bilar/kop-bil/"
MARKE = {"Mercedes": "Mercedes-Benz", "Škoda": "Skoda", "Mini": "MINI", "Citroen": "Citroën"}
def page(u):
    for _ in range(3):
        s = subprocess.run(["curl", "-sL", "-m", "90", "-A", UA, u], capture_output=True, text=True).stdout
        m = re.search(r'<script id="__NEXT_DATA__"[^>]*>(.*?)</script>', s, re.S)
        if m:
            for v in json.loads(m.group(1))["props"]["pageProps"]["componentProps"].values():
                if isinstance(v, dict) and "dehydratedState" in v:
                    for q in v["dehydratedState"]["queries"]:
                        if q["queryKey"][0] == "cars": return q["state"]["data"]["pages"][0]
        time.sleep(3)
    sys.exit("Hedin svarar inte som väntat: " + u)
rader, sida, tot = {}, 0, 1
while sida * 48 < tot:
    p = page(f"{B}alla-bilar?car_condition=Best%C3%A4llningsbil&page={sida}"); tot = p["total_items"]
    for c in p["content"]: rader[c["car_id"]] = c
    sida += 1; time.sleep(0.6)
print("bilar", len(rader), "av", tot)
ut, sedda = [], set()
for c in rader.values():
    o = c.get("car_private_leasing_option")
    if not o or not o.get("monthly_cost") or c.get("car_vehicle_type_code") != "PC": continue
    txt = (o.get("disclaimer") or "") + " " + (o.get("sales_text") or "")
    d = re.search(r"gäller (?:fram till|till och med|t\.?o\.?m\.?)\s*(\d{1,2})/(\d{1,2})/(20\d\d)", txt, re.I)
    marke = MARKE.get(c["car_brand"], c["car_brand"])
    k = (marke, c["car_model"], c.get("car_model_text"), o["monthly_cost"], o.get("months"), o.get("mileage"))
    if k in sedda: continue
    sedda.add(k)
    avg = re.search(r"uppläggning", txt, re.I)  # avgift 0 utan att villkoret nämner den = okänd, inte gratis
    ut.append({"marke": marke, "modell": c["car_model"], "rubrik": re.sub(r"\s*Titel från factory", "", c.get("car_model_text") or ""), "pris": o["monthly_cost"], "manader": o.get("months"),
        "mil": o.get("mileage"), "insats": 0 if re.search(r"0 kr i (kontantinsats|första förhöjd)", txt) else None, "uppl": o.get("start_fee") or (0 if avg else None), "avi": o.get("invoice_fee") or (0 if avg else None), "mer": None,
        "drivmedel": c.get("car_fuel"), "arsmodell": c.get("car_year"), "saljare": "Hedin Automotive", "ort": c.get("car_site_city"),
        "url": f"{B}{c['car_id']}/{c['slug']}", "kalla": "hedinautomotive.se", "begagnad": False, "lagerbil": False,
        "slutdatum": f"{d[3]}-{int(d[2]):02d}-{int(d[1]):02d}" if d else None, "_text": txt.strip()})
# Listan kan ligga efter bilens egen sida (22 dec 2026: två BMW hade annat pris). Öppna varje bil och ta bara med den om priset stämmer.
def sidpris(u):
    for _ in range(2):
        r = subprocess.run(["curl", "-sL", "-m", "60", "-A", UA, u], capture_output=True, text=True).stdout
        b = re.sub(r"<[^>]+>", "\n", re.sub(r"<script.*?</script>", " ", r, flags=re.S)).replace("\xa0", " ").replace("&nbsp;", " ")
        m = re.search(r"Privatleasing\s*(?:från\s*)?([\d ]+?)\s*kr/mån", b)
        if m: return int(m[1].replace(" ", ""))
        time.sleep(2)
    return None
bra = []
for x in ut:
    sp = sidpris(x["url"]); time.sleep(0.6)
    if sp == x["pris"]: bra.append(x)
    else: print("STRUKEN", x["marke"], x["modell"], x["rubrik"], "listan", x["pris"], "bilens sida", sp, x["url"], flush=True)
ut = bra
json.dump(ut, open(sys.argv[1], "w"), ensure_ascii=False, indent=1); print("med privatleasing", len(ut))
