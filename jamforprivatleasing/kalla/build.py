#!/usr/bin/env python3
"""Bygger alla sidor för Jämföra Privatleasing.

Källfiler i den här mappen:
  original-index.html  – den gamla ensidiga versionen (här hämtas textblocken)
  stil.css, app.js     – gemensam stil och logik för alla sidor
  marken.json          – antal bilar och lägsta pris per märke (för texterna på märkessidorna)
Resultatet skrivs till ../site/.
"""
import json, re, shutil, subprocess, unicodedata, html, datetime
from pathlib import Path

HIT = Path(__file__).parent
UT = HIT.parent / "site"
DOMAN = "https://jamforprivatleasing.se/"
DATUM = datetime.date.today().isoformat()
import hashlib
VER = hashlib.md5(b"".join((HIT / f).read_bytes() for f in ("app.js", "stil.css", "../site/foretag.js", "../site/affiliate.js", "../site/bildkalla.js", "../site/samtycke.js"))).hexdigest()[:8]   # ny adress när koden ändras -> webbläsaren kan spara filerna länge
_MAN = ["januari", "februari", "mars", "april", "maj", "juni", "juli", "augusti", "september", "oktober", "november", "december"]
MANAD = f"{_MAN[datetime.date.today().month - 1]} {datetime.date.today().year}"   # t.ex. "november 2026" – står i sidtitlarna
_MAN_KORT = MANAD[:3] + MANAD[-5:] if len(MANAD.split()[0]) > 4 else MANAD   # "dec 2026" i långa titlar
ORIG = (HIT / "original-index.html").read_text(encoding="utf-8")
# All bildata läses direkt ur app.js (dump.js kör datadelen i Node) – inga siffror skrivs för hand här.
DATA = json.loads(subprocess.run(["node", str(HIT / "dump.js")], capture_output=True, text=True, check=True).stdout)
BILAR, KONTROLL = DATA["bilar"], DATA["kontroll"]
MARKEN = {}
for _b in BILAR:
    _m = MARKEN.setdefault(_b["marke"], {"n": 0, "min": None, "mod": "", "driv": []})
    _m["n"] += 1
    if _b["drivmedel"] not in _m["driv"]: _m["driv"].append(_b["drivmedel"])
    if not _b["milokand"] and (_m["min"] is None or _b["manad"] < _m["min"]): _m["min"], _m["mod"] = _b["manad"], _b["mnamn"]
for _k, _m in MARKEN.items():
    if _m["min"] is None:
        _x = min((b for b in BILAR if b["marke"] == _k), key=lambda b: b["manad"]); _m["min"], _m["mod"] = _x["manad"], _x["mnamn"]
(HIT / "marken.json").write_text(json.dumps(MARKEN, ensure_ascii=False, indent=1), encoding="utf-8")
SALJARE = lambda b: re.split(r" \(|,", b["kalla"])[0]


def slug(t):
    t = unicodedata.normalize("NFD", t.replace("+", " plus ").lower())
    t = "".join(c for c in t if unicodedata.category(c) != "Mn")
    return re.sub(r"[^a-z0-9]+", "-", t).strip("-")


def block(start, slut):
    """Klipp ut ett textblock ur originalsidan, från start-markören till och med slut-markören."""
    i = ORIG.index(start)
    j = ORIG.index(slut, i) + len(slut)
    return ORIG[i:j]


def heltal(n): return f"{n:,}".replace(",", " ")   # 2509 -> 2 509
def kr(n):
    return f"{n:,}".replace(",", " ") + " kr"


ICON = re.search(r'<link rel="icon"[^>]*>', ORIG).group(0)
HERO = block('<header class="hero">', "</header>")
TOPP = block('<section class="topp" id="kampanjer"', "</section>")
TOPP = (TOPP.replace('Bästa kampanjerna just nu', 'Topp 5 bland de mest leasade bilarna')
        .replace('Bästa kampanj = lägst kostnad i förhållande till nypriset.', 'Priset är det billigaste erbjudandet på modellen just nu, med insats och angivna avgifter inräknade.'))
TOPP = TOPP.replace('<div class="topp10" id="topp"></div>', '<div class="topp10" id="topp"></div><p class="sveptips">Svep för att se alla fem →</p>')
STEG = block('<section class="steg2" id="sa-funkar-det">', "</section>")
INGAR = block('<section class="ingar" id="vad-ingar">', "</section>")
VILLKOR = block('<p class="villkor" id="villkor">', "</p>")
EJBIL = block('<section class="ejbil" id="hittar-inte">', "</section>")
INFOKORT = block('<section class="infokort">', "</section>")
FRAGOR = block('<section class="info" id="fragor">', "</section>")
KONF = block('<dialog id="konf"', "</dialog>").replace('<span class="klogo">Jämföra <b>Privatleasing</b></span>', '<span class="klogo"><b>JÄMFÖRA</b><br>PRIVATLEASING</span>')
FAQ_LD = block('{"@type":"FAQPage"', "]}")

# ---- Ren jämförelsesajt (nov 2026): kunden går vidare till handlarens erbjudande, ingen beställning här ----
STEG = (STEG.replace("<h2><b>Beställ</b> steg för steg</h2>", "<h2><b>Så funkar</b> det</h2>")
  .replace("<li><span>2</span><div><b>Välj färg och tillval</b>Lägg till vinterhjul, dragkrok eller paket och se det nya priset direkt.</div></li>",
           "<li><span>2</span><div><b>Jämför säljarna</b>Samma bil kan kosta olika hos märket och hos olika handlare. Vi listar alla erbjudanden på modellen, billigast överst.</div></li>")
  .replace("<li><span>3</span><div><b>Skicka beställningen</b>Fyll i dina uppgifter, så skickar vi beställningen till handlaren åt dig.</div></li>",
           "<li><span>3</span><div><b>Gå till erbjudandet</b>Klicka dig vidare till märket eller handlaren. Där ser du hela erbjudandet och väljer färg och leverans.</div></li>")
  .replace("<li><span>4</span><div><b>Signera avtalet</b>Handlaren skickar avtalet till dig. Du godkänner det med BankID, och inget är bindande innan dess.</div></li>",
           "<li><span>4</span><div><b>Leasa hos säljaren</b>Avtalet tecknar du direkt med handlaren eller leasingbolaget. Inget är bindande förrän du har signerat.</div></li>"))
assert "Gå till erbjudandet" in STEG and "Leasa hos säljaren" in STEG
_gammal_f = "<details><summary>Är beställningen bindande?</summary><p>Nej. Vi skickar din beställning till handlaren, som skickar avtalet till dig. Först när du har godkänt avtalet med BankID är det bindande. Handlaren och leasingbolaget gör en vanlig kreditprövning.</p></details>"
assert _gammal_f in FRAGOR
FRAGOR = FRAGOR.replace(_gammal_f, "<details><summary>Kan jag leasa bilen hos er?</summary><p>Nej. Jämföra Privatleasing är en oberoende jämförelsetjänst. Du klickar dig vidare till märket eller handlaren och tecknar avtalet direkt med dem. Där väljer du färg och tillval, och leasingbolaget gör en vanlig kreditprövning. Inget är bindande förrän du har signerat avtalet.</p></details>")
FAQ_LD = FAQ_LD.replace('{"@type":"Question","name":"Är beställningen bindande?","acceptedAnswer":{"@type":"Answer","text":"Nej. Vi skickar beställningen till handlaren, som skickar avtalet till dig. Först när du godkänner avtalet med BankID är det bindande."}}',
  '{"@type":"Question","name":"Kan jag leasa bilen hos er?","acceptedAnswer":{"@type":"Answer","text":"Nej. Jämföra Privatleasing är en oberoende jämförelsetjänst. Du klickar dig vidare till märket eller handlaren och tecknar avtalet direkt med dem."}}')
assert "Kan jag leasa bilen hos er?" in FAQ_LD
# Köpa loss bilen (dec 2026): forum blandar ihop restvärde och utköpspris – ingen konkurrent förklarar det
_slut_gammal = "Vill du fortsätta leasa tecknar du ett nytt avtal på en ny bil.</p></details>"
assert _slut_gammal in FRAGOR
FRAGOR = FRAGOR.replace(_slut_gammal, "Vill du fortsätta leasa tecknar du ett nytt avtal på en ny bil. Vill du behålla bilen måste du och handlaren göra en ny affär – se nästa fråga.</p></details>"
  "<details class=\"dold\"><summary>Kan jag köpa loss bilen när avtalet slutar?</summary><p>Bara om det står i avtalet. Bilen ägs av leasingbolaget. Ibland får du köpa den till ett restvärde som bolaget har bestämt. Annars är det en ny affär där handlaren sätter priset. Vill du ha möjligheten: fråga innan du skriver på och be om det skriftligt. <a href=\"guide.html#kopa-loss\">Läs mer i guiden</a>.</p></details>")
EJBIL = ""   # formuläret "Hittar du inte din bil?" används inte när vi bara jämför

HERO = """<header class="hero foto">
    <div class="wrap herotext">
      <h1>Jämför privatleasing med hela kostnaden</h1>
      <p class="heroingress">Alla märkens och handlarnas erbjudanden. Vi räknar in insats och avgifter – och säger till när en annons inte anger dem.</p>
      <form class="startsok" id="startsok" role="search"><input name="q" type="search" placeholder="Volvo EX30 eller suv under 4000" aria-label="Sök bil, till exempel Volvo EX30, suv under 4000 eller elbil Göteborg" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="sokforslag" autocomplete="off" autocapitalize="off" spellcheck="false"><button type="submit">Jämför</button><ul id="sokforslag" class="sokforslag" role="listbox" aria-label="Sökförslag" hidden></ul><span id="soksvar" class="baralas" role="status"></span></form>
      <nav class="herogenvagar" aria-label="Genvägar"><a href="billigaste-privatleasing.html">Billigast just nu</a><a href="privatleasing-elbil.html">Elbil</a><a href="privatleasing-suv.html">SUV</a><a href="privatleasing-kombi.html">Kombi</a><a href="privatleasing-familjebil.html">Familjebil</a><a href="privatleasing-smabil.html">Småbil</a><a href="privatleasing-under-3000.html">Under 3 000 kr/mån</a><a href="alla-bilar.html">Alla bilar</a></nav>
      <div class="trust" id="trust"></div>
    </div>
  </header>"""

MENY = [("index.html", "Start"), ("kampanjer.html", "Mest för pengarna"), ("alla-bilar.html", "Alla bilar"),
        ("begagnad-privatleasing.html", "Begagnat"), ("marken.html", "Märken"), ("jamfor-bilar.html", "Jämför bilar"), ("rakna.html", "Räkna"), ("guide.html", "Guide"), ("fragor.html", "Frågor & svar"), ("mina-sidor.html", "Logga in")]


def sida(fil, titel, beskr, innehall, aktiv="", sida_typ="", marke="", ld=None, ogtitel=None, modell="", forval=None, bild=""):
    if len(titel) > 62 and titel.endswith(" | Jämföra Privatleasing"):
        titel = titel[: -len(" | Jämföra Privatleasing")]   # Google klipper ändå långa titlar, och visar sajtnamnet separat
    if len(titel) > 62: titel = titel.replace(MANAD, _MAN_KORT)   # "december 2026" -> "dec 2026" när titeln är lång
    if len(titel) > 62: titel = titel.replace(f" ({_MAN_KORT})", "")
    beskr = beskr if len(beskr) <= 160 else beskr.replace(" med insats och angivna avgifter inräknade", "")
    while len(beskr) > 160:   # Google klipper beskrivningen – ta bort sista meningen hellre än att den kapas mitt i
        _del = re.split(r"(?<=[.?!]) (?=[A-ZÅÄÖ0-9])", beskr)
        if len(_del) < 2: break
        beskr = " ".join(_del[:-1])
    ogbild = f"{DOMAN}bilder/{bild}.jpg" if bild and (UT / "bilder" / f"{bild}.jpg").exists() else f"{DOMAN}bilder/dela-jamfora-privatleasing.jpg"
    url = DOMAN + ("" if fil == "index.html" else fil)
    graf = ld or []
    ldtext = json.dumps({"@context": "https://schema.org", "@graph": graf}, ensure_ascii=False) if graf else ""
    meny = "".join(f'<a href="{f}"{" class=\"aktiv\" aria-current=\"page\"" if f == aktiv else ""}>{html.escape(n)}</a>' for f, n in MENY)
    data = f' data-sida="{sida_typ}"' + (f' data-marke="{html.escape(marke)}"' if marke else "") + (f' data-modell="{modell}"' if modell else "") + "".join(f' data-{k}="{html.escape(str(v))}"' for k, v in (forval or {}).items())
    return f"""<!DOCTYPE html>
<!-- Jämföra Privatleasing – byggs av kalla/build.py. Stil: stil.css, logik: app.js, bilar och priser: i app.js (BILAR) och konfig.js. -->
<html lang="sv" data-tema="ljus">
<head>
  <script>try{{var t=localStorage.getItem("jp_tema");if(t==="mork"||t==="ljus")document.documentElement.dataset.tema=t}}catch(e){{}}</script>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{html.escape(titel)}</title>
  <meta name="description" content="{html.escape(beskr)}">
  <link rel="canonical" href="{url}">
  <meta name="robots" content="index, follow">
  <meta name="theme-color" content="#FFFFFF">
  <meta property="og:type" content="website">
  <meta property="og:locale" content="sv_SE">
  <meta property="og:site_name" content="Jämföra Privatleasing">
  <meta property="og:title" content="{html.escape(ogtitel or titel)}">
  <meta property="og:description" content="{html.escape(beskr)}">
  <meta property="og:url" content="{url}">
  <meta property="og:image" content="{ogbild}">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="icon" href="bilder/favicon.svg" type="image/svg+xml">
  <link rel="apple-touch-icon" href="bilder/app-ikon.png">
  <link rel="manifest" href="manifest.json">
  <link rel="preload" href="fonts/inter.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="fonts/bricolage.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="stil.css?v=__VER__">
  {f'<script type="application/ld+json">{ldtext}</script>' if ldtext else ''}
</head>
<body{data}>
  <nav class="topnav">
    <div class="wrap navrad">
      <a class="logo" href="index.html" aria-label="Jämföra Privatleasing – till startsidan"><svg class="logomark" viewBox="0 0 64 64" width="34" height="34" aria-hidden="true"><rect width="64" height="64" rx="16" fill="var(--lm-bg, #0F2138)"/><g transform="rotate(-35 32 32)"><circle cx="17" cy="32" r="9" fill="none" stroke="var(--lm-dot, #F5C431)" stroke-width="5.5"/><rect x="24" y="29" width="30" height="6" rx="3" fill="var(--lm-fg, #FFFFFF)"/><rect x="33" y="33" width="6" height="12" rx="2" fill="var(--lm-fg, #FFFFFF)"/><rect x="41" y="33" width="6" height="8.5" rx="2" fill="var(--lm-fg, #FFFFFF)"/><rect x="49" y="33" width="5" height="5" rx="2" fill="var(--lm-dot, #F5C431)"/></g></svg><span><b>Jämföra</b> <i>privatleasing</i></span></a>
      <button type="button" class="temaknapp" id="temaKnapp" aria-label="Byt till mörkt läge" title="Byt till mörkt läge"><svg class="ikon-mane" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5a8.5 8.5 0 1 0 10.7 10.7Z" fill="currentColor"/></svg><svg class="ikon-sol" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="12" cy="12" r="4.5" fill="currentColor"/><g stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/></g></svg></button>
      <button type="button" class="menyknapp" id="menyKnapp" aria-label="Meny" aria-expanded="false">☰</button>
      <div class="navlankar">{meny}</div>
    </div>
  </nav>
{innehall}
  {KONF}

  <footer class="sidfot">
    <div class="wrap fotrad">
      <div><a class="logo" href="index.html" aria-label="Jämföra Privatleasing – till startsidan"><svg class="logomark" viewBox="0 0 64 64" width="34" height="34" aria-hidden="true"><rect width="64" height="64" rx="16" fill="var(--lm-bg, #0F2138)"/><g transform="rotate(-35 32 32)"><circle cx="17" cy="32" r="9" fill="none" stroke="var(--lm-dot, #F5C431)" stroke-width="5.5"/><rect x="24" y="29" width="30" height="6" rx="3" fill="var(--lm-fg, #FFFFFF)"/><rect x="33" y="33" width="6" height="12" rx="2" fill="var(--lm-fg, #FFFFFF)"/><rect x="41" y="33" width="6" height="8.5" rx="2" fill="var(--lm-fg, #FFFFFF)"/><rect x="49" y="33" width="5" height="5" rx="2" fill="var(--lm-dot, #F5C431)"/></g></svg><span><b>Jämföra</b> <i>privatleasing</i></span></a><p>Oberoende jämförelse av privatleasing på nya bilar i Sverige.</p></div>
      <div><b>Hitta bil</b><a href="privatleasing-elbil.html">Privatleasing elbil</a><a href="privatleasing-suv.html">Privatleasing SUV</a><a href="privatleasing-familjebil.html">Privatleasing familjebil</a><a href="privatleasing-sedan.html">Privatleasing sedan</a><a href="privatleasing-under-3000.html">Under 3 000 kr/mån</a><a href="billigaste-privatleasing.html">Bästa privatleasingen</a><a href="billigaste-elbilarna-att-privatleasa.html">Billigaste elbilarna</a><a href="begagnad-privatleasing.html">Begagnad privatleasing</a><a href="korttidsleasing.html">Korttidsleasing 12–24 mån</a></div>
      <div><b>Jämför och räkna</b><a href="jamfor-bilar.html">Jämför bilar sida vid sida</a><a href="min-basta-leasing.html">Min bästa leasing</a><a href="rakna.html">Räkna på kostnaden</a><a href="prisandringar.html">Prisindex och prisändringar</a><a href="privatleasing-kampanj.html">Privatleasing kampanj</a><a href="privatleasing-slutar-snart.html">Kampanjer som slutar snart</a><a href="privatleasing-utan-insats.html">Utan kontantinsats</a><a href="privatleasing-1500-mil.html">1 500 mil per år</a><a href="privatleasing-2000-mil.html">2 000 och 3 000 mil per år</a></div>
      <div><b>Bra att veta</b><a href="fragor.html">Frågor &amp; svar</a><a href="bilforsakring-privatleasing.html">Bilförsäkring vid leasing</a><a href="forsta-forhojd-hyra.html">Första förhöjd hyra</a><a href="privatleasing-fast-manadskostnad.html">Fast eller rörlig avgift</a><a href="avsluta-privatleasing-i-fortid.html">Avsluta i förtid</a><a href="privatleasing-elbilspremie.html">Elbilspremien</a></div>
      <div><b>Om sidan</b><a href="sa-jamfor-vi.html">Så jämför vi</a><a href="om-oss.html">Om oss och kontakt</a><a href="villkor.html">Användarvillkor</a><a href="integritetspolicy.html">Integritetspolicy</a><a href="#" data-kakor>Kakinställningar</a><span id="fotforetag"></span></div>
    </div>
  </footer>
  <section class="wrap kallor">
    <details>
      <summary>Bildkällor</summary>
      <ul id="kallor"></ul>
    </details>
  </section>
  <footer>Jämföra Privatleasing · priser kontrollerade {KONTROLL} · nybilspriser från Skatteverket · bilder från biltillverkarna</footer>

  <script src="samtycke.js?v=__VER__"></script>
  <script src="paket.js?v=__VER__"></script>
</body>
</html>
"""


def milord(b): return _nb(f'{b["mil"]:,} mil/år'.replace(",", " "))

def insatsord(b):
    """Insatsen på ett erbjudande i ord, bara det annonsen anger."""
    return "insats: fråga handlaren" if b.get("insatsokand") else f'insats {_nb(kr(b["forhojd"]))}' if b["forhojd"] else "ingen insats"

def modellhuvud(hel, marke, namn, mfil, st, bb):
    """Modellsidans topp: bild, rubrik, lägsta pris och vad priset innehåller – så att erbjudandena syns direkt."""
    foto = bb["foto"] or next((b["foto"] for b in MOD[bb["mkey"]] if b["foto"]), "")
    bild = f'<img src="bilder/{foto}-480.webp" srcset="bilder/{foto}-480.webp 480w, bilder/{foto}-960.webp 960w" sizes="(max-width: 899px) 100vw, 560px" alt="{hel}" width="480" height="360" fetchpriority="high">' if foto else ""
    okant = [x for x, ok in (("körsträcka", bb["milokand"]), ("insats", bb.get("insatsokand")), ("avgifter", bb.get("avgokand"))) if ok]
    vad = f"hos <b>{html.escape(SALJARE(bb))}</b>. " + ("" if bb.get("avgokand") else "Avgifter inräknade. ") + (
        f'{(", ".join(okant[:-1]) + " och " + okant[-1] if len(okant) > 1 else okant[0]).capitalize()}: fråga handlaren.' if okant else "")
    # Finns en billigare annons som inte anger körsträckan? Visa den bredvid från-priset, men låt den aldrig bli från-priset (den går inte att jämföra).
    okb = min((b for b in MOD[bb["mkey"]] if b["milokand"] and b["eff"]), key=lambda b: b["eff"], default=None)
    lagre = (f'<p class="mhlagre"><b>Lägre annons: {kr(okb["eff"])}/mån</b> för {html.escape(helnamn(okb["marke"], okb["modell"]))} hos {html.escape(SALJARE(okb))}. {"Körsträcka och avgifter står" if okb.get("avgokand") else "Körsträckan står"} inte i annonsen – fråga säljaren innan du jämför.</p>'
             if okb and not bb["milokand"] and okb["eff"] < st["min"] else "")
    villkor = ", ".join(["36 mån"] + ([] if bb["milokand"] else [milord(bb)]) + ([] if bb.get("insatsokand") else [("inkl. " if bb["forhojd"] else "") + insatsord(bb)]))   # okänt står redan bredvid priset
    return f"""
  <header class="sidhuvud modell{'' if bild else ' utanbild'}">
    <div class="wrap">
      <div class="brodsmula">{brod(("marken.html", "Märken"), (mfil, html.escape(marke)), (None, html.escape(namn)))}</div>
      <div class="mhrad">{bild}
        <div><h1><small>Privatleasing</small> {hel}</h1>
        <p class="mhpris">från <b>{kr(st["min"])}</b>/mån</p>
        <p class="mhvad">{vad}</p></div>
      </div>
      <p class="mhfakta"><span class="mhvillkor">{villkor}</span><span>{st["n"]} {"erbjudande" if st["n"] == 1 else "erbjudanden"} från {st["saljare"]} säljare</span><span>Kontrollerat {KONTROLL}</span><a href="#bevaka">Bevaka priset</a></p>{lagre}
    </div>
  </header>"""

def sidhuvud(h1, text, brod=None):
    b = f'<div class="brodsmula">{brod}</div>' if brod else ""
    return f"""
  <header class="sidhuvud">
    <div class="wrap">{b}
      <h1>{h1}</h1>
      <p>{text}</p>
    </div>
  </header>"""


# Besökarens egna val (körsträcka, försäkring, vinterhjul). Sparas i webbläsaren och gäller i listor, på modellsidor och i Jämför bilar.
MINAVAL = """<details class="minaval" id="minaval"><summary><span><b>Räkna med dina val</b><span id="mvtext">1 000 mil/år · utan försäkring och vinterhjul</span><strong id="mvfran"></strong></span><i>Ändra</i></summary>
      <div class="mvfalt">
        <div><label for="mil">Så långt kör du per år</label><select id="mil" autocomplete="off"><option value="1000">1 000 mil</option><option value="1500">1 500 mil</option><option value="2000">2 000 mil</option><option value="2500">2 500 mil</option><option value="3000">3 000 mil</option></select></div>
        <div><label for="forsakring">Din försäkring, kr/mån</label><input id="forsakring" type="number" inputmode="numeric" min="0" max="9999" step="50" placeholder="Räknas inte in" autocomplete="off"></div>
        <div><label for="vhjul">Vinterhjul, kr/mån</label><input id="vhjul" type="number" inputmode="numeric" min="0" max="9999" step="50" placeholder="Räknas inte in" autocomplete="off"></div>
      </div>
      <p class="mvnot">Fler mil räknas bara med säljarens eget pris. Saknas det står det &quot;fråga handlaren&quot;, och bilen kan inte bli billigast. Dina belopp används inte där försäkring eller vinterhjul ingår enligt annonsen, och anger säljaren ett eget pris för vinterhjul gäller det. Valen sparas bara i din webbläsare.</p>
      <button type="button" class="lanklik" data-nollval hidden>Nollställ mina val</button></details>"""


def filter_html(med_marke=True):
    marke = '<div><label for="marke">Märke</label><select id="marke" autocomplete="off"><option value="alla">Alla märken</option></select></div>' if med_marke else ""
    tak = "".join(f'<option value="{v}">{kr(v)}</option>' for v in (3000, 3500, 4000, 5000, 6000, 8000))
    # Det viktigaste syns direkt (sök, sortering, drivmedel). Resten ligger under "Fler filter" så att bilarna kommer högt upp på mobilen.
    return f"""
    <section class="controls">
      <div class="sokfalt"><label for="sok">Sök modell</label><input id="sok" type="search" autocomplete="off" placeholder="t.ex. EX30 eller Tiguan"></div>
      <div class="sorterafalt"><label for="sortera">Sortera</label><select id="sortera" autocomplete="off">
        <option value="total">Billigast först</option><option value="manad">Lägst månadshyra</option>
        <option value="andel">Mest bil för pengarna</option><option value="marke">Märke A–Ö</option></select></div>
      <div class="hel"><span class="faltnamn" id="drivrub">Drivmedel</span>
        <div class="chips" id="drivchips" role="group" aria-labelledby="drivrub"><button type="button" class="vald" data-v="alla">Alla</button><button type="button" data-v="El">El</button><button type="button" data-v="Laddhybrid">Laddhybrid</button><button type="button" data-v="Hybrid">Hybrid</button><button type="button" data-v="Bensin">Bensin</button><button type="button" data-v="Diesel">Diesel</button></div>
        <input type="hidden" id="drivmedel" value="alla"></div>
      <input type="hidden" id="tillval" value="alla">
      <details class="flerfilter"><summary>Fler filter<span class="filtervad">: plats, {"märke, " if med_marke else ""}maxpris, räckvidd</span></summary>
        <div class="hel narabox"><label for="postnr">Nära dig</label>
          <div class="narad">
            <input id="postnr" inputmode="numeric" autocomplete="postal-code" maxlength="6" placeholder="Postnummer">
            <button type="button" id="minPlats">📍 Använd min plats</button>
            <select id="radie" aria-label="Avstånd"><option value="0">Hela Sverige</option><option value="50">Inom 5 mil</option><option value="100">Inom 10 mil</option><option value="250" selected>Inom 25 mil</option><option value="500">Inom 50 mil</option></select>
          </div>
          <small id="plattext"></small>
        </div>
        <div class="rad">
          {marke}
          <div><label for="maxpris">Max per månad</label><select id="maxpris" autocomplete="off"><option value="0">Inget tak</option>{tak}</select></div>
          <div><label for="rackvidd">Räckvidd, elbil</label><select id="rackvidd" autocomplete="off"><option value="0">Alla</option><option value="300">Minst 300 km</option><option value="400">Minst 400 km</option><option value="500">Minst 500 km</option></select></div>
        </div>
      </details>
    </section>"""


def lista_html(rubrik, med_marke=True, ejbil=True):
    return f"""
  <main class="wrap" style="padding: 0 16px;" id="alla">
    {filter_html(med_marke)}
    {MINAVAL}
    <section class="summary" id="summary" aria-live="polite"></section>
    <h2 class="allarubrik">{rubrik}</h2>
    <section class="list" id="lista"></section>
    <button type="button" class="visamer" id="visaMer" hidden>Visa fler modeller</button>
    {VILLKOR}
    {EJBIL if ejbil else ""}
  </main>"""


MARKE_BLOCK = """
  <section class="block" id="marken">
    <div class="wrap">
      <h2>Privatleasing per märke</h2>
      <div class="markegrid" id="markelankar"></div>
    </div>
  </section>"""

ORG_LD = [{"@type": "WebSite", "@id": DOMAN + "#webbplats", "name": "Jämföra Privatleasing", "alternateName": "jamforprivatleasing.se", "url": DOMAN, "inLanguage": "sv-SE",
           "publisher": {"@id": DOMAN + "#organisation"},
           "description": "Jämför privatleasing på nya bilar i Sverige med insats och angivna avgifter inräknade."},
          {"@type": "Organization", "@id": DOMAN + "#organisation", "name": "Jämföra Privatleasing", "url": DOMAN,
           "logo": DOMAN + "bilder/app-ikon.png", "email": "kontakt@jamforprivatleasing.se"}]


def brod(*delar):
    lankar = ['<a href="index.html">Start</a>'] + [f'<a href="{f}">{n}</a>' if f else n for f, n in delar]
    return " › ".join(lankar)


def brod_ld(*delar):
    items = [("Start", DOMAN)] + [(n, DOMAN + f) for f, n in delar]
    return {"@type": "BreadcrumbList", "itemListElement": [
        {"@type": "ListItem", "position": i + 1, "name": n, "item": u} for i, (n, u) in enumerate(items)]}


def helnamn(marke, namn):
    """Namnet som folk söker på: MG4 (inte "MG MG4"), DS 7, Volkswagen Tiguan. Samma regel som i app.js."""
    return namn if namn.lower().startswith(marke.lower()) else f"{marke} {namn}"

def _taltext(t):
    """Tal och kr hålls ihop på samma rad: 2 545 kr, 1 500 mil."""
    return html.escape(re.sub(r"(?<=\d) (?=\d{3}(?!\d)|kr\b|mil\b)", "\u00a0", t))

def billigast(urval):
    """'Modell för X kr/mån hos Säljare' – billigaste erbjudandet med känd körsträcka, eller None."""
    k = [b for b in urval if not b["milokand"]]
    if not k: return None
    b = min(k, key=lambda b: (b["eff"], b["manad"]))
    return f'{helnamn(b["marke"], b["mnamn"])} för {kr(b["eff"])}/mån hos {SALJARE(b)}' + (" (annonsen anger inga avgifter)" if b.get("avgokand") else "")

def pris_med_mil(b, mil):
    """Faktisk månadskostnad med minst så många mil per år, bara ur säljarens egna uppgifter. None = säljaren anger inget pris."""
    if b["milokand"]: return None
    if b["mil"] >= mil: return b["eff"]
    till = (b.get("mer") or {}).get(str(mil))
    return None if b["milharledd"] or till is None else b["eff"] + till

def _nb(t): return t.replace(" ", " ")

def _faq(fr, rubrik="Frågor och svar"):
    h = f'<section class="info alla modellfaq"><h2>{rubrik}</h2>' + "".join(f"<details><summary>{html.escape(q)}</summary><p>{a}</p></details>" for q, a in fr) + "</section>"
    return h, {"@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": re.sub(r"<[^>]+>", "", a)}} for q, a in fr]}

# ---------- Hjälp: statistik ur datan ----------
def kanda(lst):
    k = [b for b in lst if not b["milokand"]]
    return k or lst

def stats(lst):
    k = kanda(lst)
    bast = min(k, key=lambda b: (b["eff"], b["manad"]))
    return {"n": len(lst), "min": bast["eff"], "max": max(b["eff"] for b in k), "snitt": round(sum(b["eff"] for b in k) / len(k)),
            "bast": bast, "saljare": len({SALJARE(b) for b in lst}), "modeller": len({b["mkey"] for b in lst})}

MOD = {}
for _b in BILAR:
    MOD.setdefault(_b["mkey"], []).append(_b)
ALLT = stats(BILAR)
KAROSS_AV = {k: next((b.get("kaross") for b in v if b.get("kaross")), "") for k, v in MOD.items()}

CHECKLISTA = """
    <section class="kollruta">
      <h2>Kolla det här innan du skriver på</h2>
      <ul>
        <li><b>Körsträckan.</b> Räkna på hur långt du faktiskt kör. Övermil betalas per mil när bilen lämnas tillbaka, och du kan normalt inte ändra körsträckan under avtalet.</li>
        <li><b>Fast eller rörlig avgift.</b> Fråga om månadskostnaden kan höjas om räntan stiger, och be om ett räkneexempel.</li>
        <li><b>Vad som ingår.</b> Service ingår ofta. Försäkring, vinterhjul och fordonsskatt tillkommer oftast – be om pris på dem.</li>
        <li><b>Avgifter vid start.</b> Uppläggningsavgift, aviavgift och förhöjd första hyra syns inte alltid i annonspriset. Hos oss är de inräknade i den faktiska kostnaden när säljaren anger dem. Annars står det ”fråga handlaren”.</li>
        <li><b>Du kan normalt inte säga upp avtalet i förtid utan att det kostar.</b> Hos flera finansbolag är det 40 % av de återstående avgifterna. <a href="guide.html#fortid">Se villkoren →</a></li>
        <li><b>Återlämningen.</b> Be om leasingbolagets regler för normalt slitage, och fotografera bilen när du hämtar den och när du lämnar den.</li>
      </ul>
      <p>Källa: Konsumentverkets och M Sveriges råd om privatleasing. <a href="guide.html#checklista">Hela checklistan →</a></p>
    </section>"""

# ---------- AI-tjänster och sökmotorer: strukturerad data, llms.txt och manifest (ai-schema, dec 2026) ----------
# Allt här räknas ur samma data som sidorna. Inga siffror skrivs för hand. Används av kategori-, modell- och
# prisändringssidorna (ld=…) och skrivs ut sist i filen (llms.txt, manifest.json).
_AI_MAN = {"jan": 1, "feb": 2, "mar": 3, "mars": 3, "apr": 4, "maj": 5, "jun": 6, "juni": 6, "jul": 7, "juli": 7, "aug": 8, "sep": 9, "sept": 9, "okt": 10, "nov": 11, "dec": 12}
def ai_kdatum():
    """KONTROLL ("16 dec 2026") som datum."""
    d, m, y = KONTROLL.split()
    return datetime.date(int(y), _AI_MAN[m.lower().rstrip(".")], int(d))

def ai_tid():
    """Kontrolldatumet som <time> – samma text som förut, men maskinläsbart datum."""
    return f'<time datetime="{ai_kdatum().isoformat()}">{html.escape(KONTROLL)}</time>'

def ai_giltig_till():
    # Priserna kontrolleras varje natt men sidan laddas upp för hand – vi lovar inget längre än en vecka från kontrolldagen.
    return (ai_kdatum() + datetime.timedelta(days=7)).isoformat()

def ai_bild(lst):
    for b in lst:
        if b.get("foto") and (UT / "bilder" / f'{b["foto"]}-960.webp').exists():
            return f'{DOMAN}bilder/{b["foto"]}-960.webp'
    return None

def ai_produkt_ld(fil, lst, st):
    """Product + AggregateOffer för en modellsida. Priset är faktisk kostnad per månad (36 mån, insats och angivna avgifter inräknade)."""
    bb = st["bast"]
    p = {"@type": "Product", "name": helnamn(bb["marke"], bb["mnamn"]), "brand": {"@type": "Brand", "name": bb["marke"]},
         "category": "Privatleasing av ny bil",
         "description": (f'Privatleasing av {helnamn(bb["marke"], bb["mnamn"])} i Sverige: {st["n"]} erbjudanden från {st["saljare"]} säljare, '
                         f'36 månader. Priserna är faktisk kostnad per månad med insats och angivna avgifter inräknade. Kontrollerat {KONTROLL}.'),
         "url": DOMAN + fil,
         "offers": {"@type": "AggregateOffer", "priceCurrency": "SEK", "lowPrice": st["min"], "highPrice": st["max"],
                    "offerCount": st["n"], "priceValidUntil": ai_giltig_till(), "itemCondition": "https://schema.org/NewCondition",
                    "businessFunction": "http://purl.org/goodrelations/v1#LeaseOut", "url": DOMAN + fil,
                    "priceSpecification": {"@type": "UnitPriceSpecification", "priceCurrency": "SEK", "minPrice": st["min"], "maxPrice": st["max"],
                                           "unitCode": "MON", "unitText": "kr per månad, 36 månader"}}}
    bild = ai_bild([bb] + lst)
    if bild: p["image"] = bild
    return p

def ai_itemlist_ld(fil, rubrik, urval, n=30):
    """ItemList för en kategorisida: modellerna i samma ordning som topplistan (billigast faktisk kostnad först)."""
    per = {}
    for b in sorted(kanda(urval), key=lambda b: b["eff"]): per.setdefault(b["mkey"], b)
    return {"@type": "ItemList", "name": f"{rubrik} – billigast först, {MANAD}", "url": DOMAN + fil, "numberOfItems": len(per),
            "itemListOrder": "https://schema.org/ItemListOrderAscending",
            "itemListElement": [{"@type": "ListItem", "position": i + 1, "url": f'{DOMAN}privatleasing-{b["mkey"]}.html',
                                 "name": f'{helnamn(b["marke"], b["mnamn"])} – från {kr(b["eff"])}/mån'} for i, b in enumerate(list(per.values())[:n])]}

def ai_dataset_ld():
    """Dataset för privatleasingpriser.csv (Google Dataset Search m.fl.)."""
    return {"@type": "Dataset", "name": "Privatleasingpriser för nya bilar i Sverige",
            "description": (f"Lägsta, genomsnittliga och högsta faktiska månadskostnad för privatleasing av {ALLT['modeller']} nya bilmodeller i Sverige, "
                            f"med antal erbjudanden och säljare per modell och prisändring senaste 7 och 30 dagarna. Faktisk kostnad = hyra, insats och "
                            f"avgifter på 36 månader delat på 36. Bygger på {ALLT['n']} erbjudanden från märken och handlare. Uppdateras dagligen, kontrollerat {KONTROLL}."),
            "url": DOMAN + "prisandringar.html", "inLanguage": "sv-SE", "isAccessibleForFree": True,
            "license": DOMAN + "prisandringar.html#anvand-siffrorna",
            "creator": {"@type": "Organization", "name": "Jämföra Privatleasing", "url": DOMAN},
            "dateModified": ai_kdatum().isoformat(), "spatialCoverage": {"@type": "Place", "name": "Sverige"},
            "keywords": ["privatleasing", "bilpriser", "elbil", "leasingpriser", "Sverige"],
            "variableMeasured": ["lagst_kr_man", "snitt_kr_man", "hogst_kr_man", "erbjudanden", "saljare", "andring_7_dagar_kr", "andring_30_dagar_kr"],
            "distribution": [{"@type": "DataDownload", "encodingFormat": "text/csv", "name": "Alla modeller", "contentUrl": DOMAN + "privatleasingpriser.csv"},
                             {"@type": "DataDownload", "encodingFormat": "text/csv", "name": "Privatleasingindex per dag", "contentUrl": DOMAN + "privatleasingindex.csv"}]}

def ai_bevaka_genvag(hel):
    """Genväg till prisbevakningen högt upp på modellsidan (formuläret och reglerna är oförändrade)."""
    return f'<p class="jmfmer"><a href="#bevaka">Bevaka priset på {hel} – få ett mejl när det blir billigare →</a></p>'

def ai_skriv_filer():
    """llms.txt (sammanfattning för AI-tjänster) och manifest.json (app-ikon på hemskärmen, ingen service worker)."""
    kat = "".join(f"- [{h1}]({DOMAN}{f})\n" for f, h1, *_ in KATEGORIER if (UT / f).exists())
    def rad(k):
        st = stats(MOD[k]); b = st["bast"]
        vill = ["körsträcka ej angiven" if b["milokand"] else milord(b).replace("\u00a0", " "), "insats ej angiven" if b.get("insatsokand") else insatsord(b).replace("\u00a0", " ")] + (["avgifter ej angivna"] if b.get("avgokand") else [])
        return f'- [{helnamn(b["marke"], b["mnamn"])}]({DOMAN}privatleasing-{k}.html): från {kr(st["min"])}/mån hos {SALJARE(b)} ({", ".join(vill)}), {st["n"]} {"erbjudande" if st["n"] == 1 else "erbjudanden"}\n'
    mod = "".join(rad(k) for k in sorted(MOD, key=lambda k: (MOD[k][0]["marke"], MOD[k][0]["mnamn"])))
    snabb = "".join(f"- Billigaste {n}: {billigast(u)}\n" for n, u in [
        ("elbilen", [b for b in BILAR if b["drivmedel"] == "El"]), ("laddhybriden", [b for b in BILAR if b["drivmedel"] == "Laddhybrid"]), ("SUV:en", [b for b in BILAR if b["kaross"] == "SUV"]),
        ("kombin", [b for b in BILAR if b["kaross"] == "Kombi"]), ("småbilen", [b for b in BILAR if b["kaross"] == "Småbil"]), ("bilen med sju säten (enligt annonsen)", [b for b in BILAR if b.get("sits") == 7])] if billigast(u))
    tema = "".join(f"- [{n}]({DOMAN}{f})\n" for f, n in TEMASIDOR if f in sidor and f not in ("korttidsleasing.html", "begagnad-privatleasing.html"))
    mark = "".join(f"- [Privatleasing {m}]({DOMAN}{MFIL(m)})\n" for m in sorted(MARKEN, key=str.lower))
    txt = f"""# Jämföra Privatleasing

> Oberoende jämförelse av privatleasing på nya bilar i Sverige: {kr(ALLT['n']).replace(' kr', '')} erbjudanden på {ALLT['modeller']} modeller från märken och handlare, kontrollerade varje natt (senast {KONTROLL}). Priserna är faktisk kostnad per månad – hyra, insats och de avgifter säljaren anger på 36 månader, delat på 36 – inte bara annonspriset.

Ingen kan betala för en bättre placering. Annonslänkar är märkta. Sajten drivs av en enskild firma i Sverige och tar inte emot beställningar – besökaren går vidare till märkets eller handlarens erbjudande. Det är alltid säljarens avtal som gäller.

## Snabba svar ({KONTROLL}, faktisk kostnad på 36 månader)
- Billigaste privatleasingen: {billigast(BILAR)}
{snabb}
Ange gärna datum när du citerar, priserna ändras ofta.

## Metod och data
- [Så jämför vi]({DOMAN}sa-jamfor-vi.html): metod, källor och hur sajten tjänar pengar
- [Privatleasingindex och prisändringar]({DOMAN}prisandringar.html): prisindex sedan 14 november 2026, sänkta och höjda priser senaste 7 och 30 dagarna
- [Alla modeller som CSV]({DOMAN}privatleasingpriser.csv): lägsta, snitt och högsta faktiska kostnad, antal säljare och ändringar per modell (fri att använda med källhänvisning)
- [Privatleasingindex som CSV]({DOMAN}privatleasingindex.csv): index per kontrolldag (fri att använda med källhänvisning)

## Jämför
- [Alla bilar]({DOMAN}alla-bilar.html)
{kat}- [Kampanjer som slutar snart]({DOMAN}privatleasing-slutar-snart.html)
- [Korttidsleasing 12–24 månader]({DOMAN}korttidsleasing.html)
- [Begagnad privatleasing]({DOMAN}begagnad-privatleasing.html)
- [Jämför bilar sida vid sida]({DOMAN}jamfor-bilar.html)
- [Räkna: hela kostnaden och leasa eller köpa]({DOMAN}rakna.html)
{tema}- [Guide: så funkar privatleasing, vad ingår och checklista]({DOMAN}guide.html)
- [Frågor och svar]({DOMAN}fragor.html)

## Märken
{mark}
## Modeller (lägsta faktiska kostnad, {KONTROLL})
{mod}
## Kontakt
- kontakt@jamforprivatleasing.se
"""
    (UT / "llms.txt").write_text(txt, encoding="utf-8")
    (UT / "manifest.json").write_text(json.dumps({
        "name": "Jämföra Privatleasing", "short_name": "Privatleasing", "lang": "sv-SE",
        "description": "Jämför privatleasing på nya bilar i Sverige med insats och angivna avgifter inräknade.",
        "start_url": "/", "scope": "/", "display": "standalone", "background_color": "#FFFFFF", "theme_color": "#FFFFFF",
        "icons": [{"src": "bilder/app-ikon.png", "sizes": "180x180", "type": "image/png", "purpose": "any"}]},
        ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


# ---------- Kategorisidor (elbil, SUV, under 3 000 kr …) ----------
KATEGORIER = [
    ("privatleasing-elbil.html", "Privatleasing elbil", "elbilar", {"driv": "El", "sort": "total"}, lambda b: b["drivmedel"] == "El",
     "Här jämför vi alla elbilar hos märkena och handlarna, med billigast överst."),
    ("privatleasing-laddhybrid.html", "Privatleasing laddhybrid", "laddhybrider", {"driv": "Laddhybrid", "sort": "total"}, lambda b: b["drivmedel"] == "Laddhybrid",
     "En laddhybrid kör korta sträckor på el och långa på bensin. Här är alla laddhybrider du kan privatleasa just nu."),
    ("privatleasing-hybrid.html", "Privatleasing hybrid", "hybrider", {"driv": "Hybrid", "sort": "total"}, lambda b: b["drivmedel"] == "Hybrid",
     "Hybrider laddar sig själva och behöver ingen laddbox. Här är alla hybrider du kan privatleasa just nu."),
    ("privatleasing-bensin.html", "Privatleasing bensinbil", "bensinbilar", {"driv": "Bensin", "sort": "total"}, lambda b: b["drivmedel"] == "Bensin",
     "Bensinbilar har ofta de lägsta månadspriserna. Här är alla bensinbilar du kan privatleasa just nu."),
    ("privatleasing-suv.html", "Privatleasing SUV", "SUV:ar", {"kaross": "SUV", "sort": "total"}, lambda b: b.get("kaross") == "SUV",
     "Hög sittställning och gott om plats. Här jämför vi alla SUV:ar och crossovers du kan privatleasa just nu."),
    ("privatleasing-kombi.html", "Privatleasing kombi", "kombibilar", {"kaross": "Kombi", "sort": "total"}, lambda b: b.get("kaross") == "Kombi",
     "En kombi ger gott om plats för packning. Här är alla kombibilar du kan privatleasa just nu."),
    ("privatleasing-familjebil.html", "Privatleasing familjebil", "familjebilar", {"kaross": "SUV,Kombi", "sort": "total"}, lambda b: b.get("kaross") in ("SUV", "Kombi"),
     "Här är kombibilar och SUV:ar – de karosser som har mest plats för familj och packning. Små crossovers räknas också som SUV, så kolla bagageutrymmet och antalet säten på modellsidan eller hos säljaren."),
    ("privatleasing-smabil.html", "Privatleasing småbil", "småbilar", {"kaross": "Småbil", "sort": "total"}, lambda b: b.get("kaross") == "Småbil",
     "Småbilar är ofta billigast att leasa och lätta att parkera. Här är alla småbilar du kan privatleasa just nu."),
    ("privatleasing-under-3000.html", "Privatleasing under 3 000 kr/mån", "bilar under 3 000 kr/mån", {"tak": 3000, "sort": "total"}, lambda b: not b["milokand"] and b["eff"] <= 3000,
     "Här visar vi bara bilar där den faktiska kostnaden är högst 3 000 kr i månaden – med insats och angivna avgifter utslagna på 36 månader. Annonspriser som bara ser billiga ut kommer inte med."),
    ("privatleasing-under-4000.html", "Privatleasing under 4 000 kr/mån", "bilar under 4 000 kr/mån", {"tak": 4000, "sort": "total"}, lambda b: not b["milokand"] and b["eff"] <= 4000,
     "Här visar vi bara bilar där den faktiska kostnaden är högst 4 000 kr i månaden – med insats och angivna avgifter utslagna på 36 månader."),
    ("billigaste-privatleasing.html", "Billigaste privatleasingen just nu", "bilar", {"sort": "total"}, lambda b: True,
     "Den bästa privatleasingen är den som kostar minst på riktigt. Här är alla bilar sorterade efter vad de faktiskt kostar på 36 månader – insats, uppläggningsavgift och aviavgift är inräknade när säljaren anger dem. Säger annonsen inget om avgifter står det ”fråga handlaren”."),
]
_drivsist = sorted(KATEGORIER, key=lambda k: k[0] in ("privatleasing-elbil.html", "privatleasing-laddhybrid.html", "privatleasing-hybrid.html", "privatleasing-bensin.html"))   # karosser och pris först – drivmedlen finns också i filtret under
KATLANKAR = '<div class="katlankar">' + "".join(
    f'<a href="{f}">{html.escape(h.replace("Privatleasing ", "").replace(" just nu", "").capitalize().replace("Suv", "SUV"))}</a>' for f, h, *_ in _drivsist) + "</div>"
# Sidor efter sökord (dec 2026): byggs längre ned. Länkas från startsidan och sidfoten.
TEMASIDOR = [("privatleasing-kampanj.html", "Kampanjer just nu"), ("privatleasing-utan-insats.html", "Utan kontantinsats"),
             ("privatleasing-1500-mil.html", "1 500 mil per år"), ("privatleasing-2000-mil.html", "2 000 mil per år"), ("privatleasing-sedan.html", "Sedan"), ("forsta-forhojd-hyra.html", "Första förhöjd hyra"), ("billigaste-elbilarna-att-privatleasa.html", "Billigaste elbilarna"),
             ("privatleasing-fast-manadskostnad.html", "Fast månadskostnad"), ("privatleasing-elbilspremie.html", "Elbilspremien"),
             ("avsluta-privatleasing-i-fortid.html", "Avsluta i förtid"), ("korttidsleasing.html", "Korttidsleasing"),
             ("begagnad-privatleasing.html", "Begagnad privatleasing")]
KATLANKAR_ALLA = '<div class="katlankar radbryt">' + "".join(
    f'<a href="{f}">{html.escape(h.replace("Privatleasing ", "").replace(" just nu", "").capitalize().replace("Suv", "SUV"))}</a>' for f, h, *_ in KATEGORIER) + "".join(
    f'<a href="{f}">{html.escape(n)}</a>' for f, n in TEMASIDOR) + "</div>"
_mn = {}
for _b in BILAR: _mn[_b["marke"]] = _mn.get(_b["marke"], 0) + 1
MARKE_STATISK = "".join(f'<a href="privatleasing-{slug(m)}.html"><b>{html.escape(m)}</b><small>{n} {"erbjudande" if n == 1 else "erbjudanden"}</small></a>'
                        for m, n in sorted(_mn.items(), key=lambda x: x[0].lower()))

# Villkor för att avsluta i förtid – används i guiden och på avsluta-privatleasing-i-fortid.html
FORTID_TABELL = """      <div class="svrull"><table class="topptab">
        <thead><tr><th>Finansbolag</th><th>Säga upp i förtid</th><th>Låta någon ta över avtalet</th></tr></thead>
        <tbody>
          <tr><td><a href="https://www.vwfs.se/content/dam/bluelabel/valid/www-vwfs-se/documents/privatkund/allmanna-villkor/villkor_privatleasing.pdf" target="_blank" rel="noopener">Volkswagen Financial Services</a></td><td>Tidigast efter 12 månader. 40 % av de återstående månadsavgifterna, minst 1 000 kr per återstående månad.</td><td>Inte tillåtet enligt villkoren.</td></tr>
          <tr><td><a href="https://dnbportal.se/app/uploads/2024/10/Privatleasing.pdf" target="_blank" rel="noopener">DNB</a></td><td>40 % av de återstående avgifterna, minst tre månadsavgifter. Före månad 12: alla avgifter fram till månad 12. Tre månader eller mindre kvar: allt som återstår.</td><td>Bara om DNB godkänner det, mot en avgift.</td></tr>
          <tr><td><a href="https://carplus.se/faq/" target="_blank" rel="noopener">Carplus</a></td><td>40 % av de återstående avgifterna, minst tre månadsavgifter. Före månad 12: alla avgifter fram till månad 12. Tre månader eller mindre kvar: allt som återstår.</td><td>Ja, om du själv hittar någon som godkänns i kreditprövningen. En avgift tillkommer.</td></tr>
          <tr><td><a href="https://www.toyota.se/content/dam/toyota/sv/tfs/Kundservice%20FAQ%202022.pdf" target="_blank" rel="noopener">Toyota Financial Services</a></td><td>Kostar extra – beloppet anges inte i kundtjänstens frågor och svar.</td><td>Ja. Den som tar över betalar en avgift (1 875 kr enligt frågor och svar från 2022).</td></tr>
        </tbody>
      </table></div>
"""
FORTID_EXEMPEL = """      <p>Exempel: har du 20 månader kvar på 4 000 kr/mån blir 40 % av de återstående avgifterna 32 000 kr. Övermil och skador utöver normalt slitage tillkommer. Villkoren ändras ibland – läs ditt eget avtal.</p>
"""

GUIDE_CHECK = """
  <section class="block" id="checklista">
    <div class="wrap checklista">
      <h2>Checklista: innan, under och efter leasingen</h2>
      <p>Det finns ingen särskild lag för leasing av bil, och konsumentköplagen gäller inte eftersom du inte köper bilen. Avtalet styr, men villkoren måste vara skäliga enligt avtalsvillkorslagen. Läs avtalet innan du signerar.</p>
      <p>Tecknar du avtalet helt på distans, till exempel på webben, har du normalt 14 dagars ångerrätt. Skriver du på hos handlaren har du ingen ångerrätt enligt lag. Källa: <a href="https://www.konsumentverket.se/varor-och-tjanster/leasa-bil-tips/" target="_blank" rel="noopener">Konsumentverket, Leasa bil</a>.</p>
      <h3>Innan du skriver på</h3>
      <ul>
        <li><b>Välj rätt körsträcka från början.</b> Övermil betalas per mil när bilen lämnas tillbaka, och körsträckan går normalt inte att ändra under avtalet.</li>
        <li><b>Fråga om avgiften är fast eller rörlig.</b> Vid rörlig avgift kan månadskostnaden höjas när räntan stiger. Be om ett räkneexempel. Höjs avgiften får det bara ske om avtalet tillåter det, och du kan kräva att bolaget visar hur dess finansieringskostnader har ökat, enligt <a href="https://www.konsumentverket.se/fragor-och-svar/2897046/vad-galler-vid-andrad-leasingavgift-pa-grund-av-hojd-ranta/" target="_blank" rel="noopener">Konsumentverket</a>.</li>
        <li><b>Be om alla kostnader skriftligt:</b> uppläggningsavgift, aviavgift, förhöjd första hyra, vinterhjul, försäkring och fordonsskatt.</li>
        <li><b>Att avsluta avtalet i förtid kostar, och kan vara dyrt.</b> Villkoren skiljer sig mellan finansbolagen, se tabellen längre ned. Fråga vad som gäller vid till exempel flytt, sjukdom eller separation.</li>
        <li><b>Be om reglerna för normalt slitage</b> innan du signerar, inte när bilen ska lämnas tillbaka.</li>
      </ul>
      <h3>Under tiden</h3>
      <ul>
        <li><b>Fotografera bilen</b> noga när du hämtar den – utsida, fälgar och inredning.</li>
        <li><b>Gör service i tid</b> enligt tillverkarens intervall. Missad service kan bli dyr.</li>
        <li><b>Håll koll på mätaren.</b> Ser du att du kommer att köra för långt – kontakta leasingbolaget i god tid.</li>
      </ul>
      <h3>När bilen ska lämnas tillbaka</h3>
      <ul>
        <li><b>Kontakta handlaren i god tid</b>, gärna ett halvår innan avtalet går ut, och boka tid för återlämning.</li>
        <li><b>Normalt slitage ska du inte betala för:</b> mindre stenskott, lätt slitage i inredningen och små repor som inte kräver omlackering. Djupare repor, bucklor, fälgskador och saknad utrustning kan du få betala för.</li>
        <li><b>Fotografera bilen igen</b> och se till att nycklar, laddkablar och annan utrustning följer med.</li>
        <li><b>Inte nöjd med slutfakturan?</b> Klaga först hos företaget. Kommer ni inte överens kan du anmäla till Allmänna reklamationsnämnden (ARN).</li>
      </ul>
      <h3 id="fortid">Vad kostar det att avsluta avtalet i förtid?</h3>
      <p>Det bestäms av finansbolaget som står i ditt avtal – inte av märket eller handlaren. Fråga säljaren vilket bolag som finansierar innan du skriver på. Så här står det i villkoren hos några av de vanligaste:</p>
""" + FORTID_TABELL + FORTID_EXEMPEL + """      <h3 id="kopa-loss">Kan jag köpa loss bilen när avtalet slutar?</h3>
      <ul>
        <li><b>Bara om det står i avtalet.</b> Bilen ägs av leasingbolaget. Ibland får du köpa loss den till ett restvärde som bolaget har bestämt, och priset kan vara satt redan när du skriver på. Står det inget i avtalet har du ingen rätt att köpa bilen.</li>
        <li><b>Restvärdet är inte alltid ditt pris.</b> Det är leasingbolagets beräkning av vad bilen är värd efter avtalet. Är inget köppris avtalat är ett köp en ny affär, och priset kan bli både högre och lägre än restvärdet.</li>
        <li><b>Vill du kunna behålla bilen – fråga innan du skriver på.</b> Be handlaren skriva in i avtalet om du får köpa bilen och hur priset sätts. Ett muntligt löfte är svårt att hålla handlaren till.</li>
        <li><b>Jämför priset.</b> Får du ett pris: jämför med vad samma bil med samma årsmodell och miltal kostar begagnad hos andra handlare innan du bestämmer dig.</li>
      </ul>
      <p class="kalla">Källor: Konsumentverket, M Sverige och Motorbranschens Riksförbund (MRF). Läs mer hos <a href="https://www.konsumentverket.se/varor-och-tjanster/leasa-bil-tips/" target="_blank" rel="noopener">Konsumentverket</a> och <a href="https://www.arn.se/" target="_blank" rel="noopener">ARN</a>.</p>
    </div>
  </section>"""

# Orter och jämförelsepar räknas fram först – flera sidor länkar till dem
ORTSIDOR = [("stockholm", "Stockholm", "Stockholm", "Stockholms län"), ("goteborg", "Göteborg", "Västra Götaland", "Göteborg och Västra Götaland"), ("malmo", "Malmö", "Skåne", "Malmö och Skåne"),
    ("halmstad", "Halmstad", "Halland", "Halmstad och Halland"), ("jonkoping", "Jönköping", "Jönköping", "Jönköpings län"), ("uppsala", "Uppsala", "Uppsala", "Uppsala län"),
    ("linkoping", "Linköping", "Östergötland", "Linköping, Norrköping och Östergötland"), ("vasteras", "Västerås", "Västmanland", "Västerås och Västmanland"), ("vaxjo", "Växjö", "Kronoberg", "Växjö och Kronoberg"),
    ("eskilstuna", "Eskilstuna", "Södermanland", "Eskilstuna, Nyköping och Södermanland"), ("gavle", "Gävle", "Gävleborg", "Gävle och Gävleborg"), ("dalarna", "Dalarna", "Dalarna", "Falun, Borlänge och Dalarna"),
    ("karlstad", "Karlstad", "Värmland", "Karlstad och Värmland"), ("karlskrona", "Karlskrona", "Blekinge", "Karlskrona och Blekinge"), ("kalmar", "Kalmar", "Kalmar", "Kalmar län")]
ORTLANKAR = []
for oslug, ort, lan, omrade in ORTSIDOR:
    lokala = [b for b in BILAR if b["lokal"] and lan in b.get("lan", [])]
    if len(lokala) < 10: continue
    ORTLANKAR.append((f"privatleasing-{oslug}.html", ort, len(lokala)))
ORTBLOCK = '<div class="katlankar">' + "".join(f'<a href="{f}">{html.escape(o)} <small>{n}</small></a>' for f, o, n in ORTLANKAR) + "</div>"
def _popular(k): return len(MOD[k]) >= 4 and any(b["foto"] for b in MOD[k])
PAR, JMFMED = [], {}
for k in sorted(MOD):
    if not _popular(k) or not KAROSS_AV.get(k): continue
    sk = stats(MOD[k])
    narmast = sorted((k2 for k2 in MOD if k2 != k and _popular(k2) and MOD[k2][0]["marke"] != MOD[k][0]["marke"] and KAROSS_AV.get(k2) == KAROSS_AV[k]
                      and stats(MOD[k2])["bast"]["drivmedel"] == sk["bast"]["drivmedel"]), key=lambda k2: abs(stats(MOD[k2])["min"] - sk["min"]))[:2]
    for k2 in narmast:
        par = tuple(sorted((k, k2)))
        if par not in PAR: PAR.append(par)
        JMFMED.setdefault(k, []).append(par); JMFMED.setdefault(k2, []).append(par)
def parfil(par): return f"jamfor-{par[0]}-eller-{par[1]}.html"
# Jämförelsesidor med FASTA adresser (21 dec 2026): bara de som fått visningar i Google Search Console byggs som egna sidor.
# Tidigare byggdes alla PAR, som byts när priserna ändras – 275 sidor gav 3 klick på tre månader. Övriga skickas (301) till
# jamfor-bilar.html?m=a,b med bilarna ifyllda. Lägg till par här om Search Console visar efterfrågan; ta inte bort utan skäl.
FASTA_PAR = [p for p in [
    ("audi-a5-avant", "volkswagen-passat"), ("kia-ev2", "renault-4-e-tech"), ("ford-capri", "volkswagen-id-4"), ("hyundai-ioniq-5", "kia-ev3"),
    ("mercedes-benz-glb", "toyota-bz4x"), ("toyota-bz4x", "volkswagen-id-tiguan"), ("toyota-c-hr-plus", "volkswagen-id-tiguan"),
    ("mercedes-benz-glc", "volvo-ex60"), ("hyundai-ioniq-9", "volvo-ex60"), ("hyundai-i20", "kia-picanto"), ("kia-ev2", "skoda-elroq"),
    ("audi-q5", "renault-rafale"), ("kia-ev3", "mg-s5"), ("citroen-c4", "mercedes-benz-a-klass"), ("kia-seltos", "toyota-c-hr")] if p[0] in MOD and p[1] in MOD]
def MFIL(m): return f"privatleasing-{slug(m)}.html"   # märkets sida
def parlank(par): return parfil(par) if par in FASTA_PAR else f"jamfor-bilar.html?m={par[0]},{par[1]}"
sidor = {}
antal_bilar = sum(m["n"] for m in MARKEN.values())

# ---------- Startsidan ----------
# Topplistan och "trust"-raden skrivs in i html:en redan vid bygget, så att korten syns direkt på mobilen
# innan paket.js (all data) har laddats. app.js ritar bara om topplistan om den är tom.
_toppkod = re.search(r"const TOPP = \[(.*?)\];", (HIT / "app.js").read_text(encoding="utf-8"), re.S).group(1)
TOPPLISTA = re.findall(r'namn: "([^"]+)", k: "([^"]+)"', _toppkod)
def topp_html():
    ut = []
    for i, (namn, k) in enumerate(TOPPLISTA):
        if k not in MOD: continue
        st = stats(MOD[k]); b = st["bast"]
        version = re.sub("^" + re.escape(b["mnamn"]) + r"\s*", "", b["modell"], flags=re.I)
        bild = f'<img src="bilder/{b["foto"]}-480.webp" alt="{html.escape(namn)}" width="480" height="360" decoding="async"{" fetchpriority=\"high\"" if i < 2 else ""}>' if b["foto"] else ""
        mil = "Körsträcka: fråga handlaren" if b["milokand"] else f'{b["mil"]:,} mil/år'.replace(",", "\u00a0")
        hos = "" if re.search(r"\bvia\b", b["kalla"]) else "hos "
        ut.append(f"""<article class="tkort">
          <a class="tbild" href="{b['msida'] if 'msida' in b else 'privatleasing-' + k + '.html'}">{bild}<span class="tplats">#{i + 1} mest leasade</span></a>
          <div class="tinner">
            <div class="thuvud">
              <div><div class="tnamn">{html.escape(namn)}</div><div class="tversion">{html.escape(version) or "&nbsp;"}</div></div>
              <div class="tfran">Från<div class="tpris">{kr(b["eff"])}<small>/mån</small><sup class="fn"><a href="#villkor">1</a></sup></div></div>
            </div>
            <div class="tchips"><span>36 månader</span><span>{mil}</span>{f'<span>{kr(b["forhojd"])} vid start (inräknat)</span>' if b["forhojd"] else ""}</div>
            <div class="ttotal">{kr(b["total"])} totalt · {hos}{html.escape(SALJARE(b))}{f' · billigast av {st["n"]}' if st["n"] > 1 else ""}</div>
            <div class="tfot"><span></span><a class="cta" href="privatleasing-{k}.html">{"Se erbjudanden" if st["n"] > 1 else "Se erbjudandet"}</a></div>
          </div>
        </article>""")
    return "".join(ut)
def heropanel_html():
    """Startsidans prislista: billigaste erbjudandet per modell, med känd körsträcka och kända avgifter, billigast först."""
    bast = {}
    for b in sorted((b for b in BILAR if not b["milokand"] and not b.get("avgokand") and not b.get("insatsokand") and b.get("eff")), key=lambda b: b["eff"]):
        bast.setdefault(b["mkey"], b)
    rader = list(bast.values())[:6]
    li = "".join(f'<li><a href="privatleasing-{b["mkey"]}.html"><span class="hnr">{i + 1}</span><span class="hnamn"><b>{html.escape(b["marke"])} {html.escape(b["mnamn"])}</b><small>{html.escape(SALJARE(b))}</small></span><span class="hpris">{kr(b["eff"])[:-3]}<small>kr/mån</small></span></a></li>' for i, b in enumerate(rader))
    return (f'<aside class="heropanel tavla" aria-label="Billigast just nu"><h2>Billigast just nu</h2><p>Per månad i 36 månader, med alla avgifter kända och inräknade</p>'
            + f'<ol>{li}</ol><a class="tavlamer" href="billigaste-privatleasing.html">Hela listan</a></aside>')
# Bilar som fyller hela bilden i sidled: visa fronten i mobilen, annars syns bara en dörr
BILDFOKUS = {"sandero": ' style="object-position:100% 60%"'}
def bildspel_html():
    """Startsidans topp: de sex billigaste modellerna (samma urval som prislistan) med stor bild och pris, billigast först."""
    bast = {}
    for b in sorted((b for b in BILAR if not b["milokand"] and not b.get("avgokand") and not b.get("insatsokand") and b.get("eff")), key=lambda b: b["eff"]):
        bast.setdefault(b["mkey"], b)
    ut = []
    for i, b in enumerate(list(bast.values())[:8]):
        foto = b["foto"] or next((x["foto"] for x in MOD[b["mkey"]] if x["foto"]), "")
        if not foto: continue
        namn = html.escape(helnamn(b["marke"], b["mnamn"]))
        ut.append(f'<a class="bhbild" href="privatleasing-{b["mkey"]}.html"><img src="bilder/{foto}-960.webp" alt="{namn}" width="960" height="720"{BILDFOKUS.get(foto, "")}{" fetchpriority=\"high\"" if not ut else " loading=\"lazy\""}>'
                  f'<span class="bhtext"><small>{"Billigast just nu" if i == 0 else f"Plats {i + 1} bland de billigaste"}</small><b>{namn}</b><strong>{kr(b["eff"])[:-3]}<small>kr/mån</small></strong>'
                  f'<span>{html.escape(SALJARE(b))}, 36 månader, {milord(b)}. Alla avgifter inräknade.</span><em>Visa erbjudandet</em></span></a>')
    ut = ut[:6]
    return (f'<div class="bhspel" id="bhspel" tabindex="0" role="group" aria-label="De billigaste bilarna just nu">{"".join(ut)}</div>'
            f'<div class="bhprick" id="bhprick"><button type="button" data-steg="-1" aria-label="Föregående bil">‹</button>{"".join("<i class=nu></i>" if k == 0 else "<i></i>" for k in range(len(ut)))}<button type="button" data-steg="1" aria-label="Nästa bil">›</button></div>')
def avtalsexempel_html():
    """Två verkliga erbjudanden där det lägre annonspriset blir dyrare när insatsen räknas in. Tomt om datan inte har något sådant par."""
    k = [b for b in BILAR if not b["milokand"] and not b.get("avgokand") and not b.get("insatsokand") and b["mil"] == 1000]
    for a in sorted((b for b in k if b["forhojd"]), key=lambda b: b["manad"]):
        q = [b for b in k if not b["forhojd"] and not b.get("insatsokand") and b["manad"] > a["manad"] and b["eff"] < a["eff"] and b["kaross"] == a["kaross"]]
        if not q: continue
        c = min(q, key=lambda b: (a["manad"] - b["manad"], b["eff"]))
        def rad(b): return (f'<tr><td><a href="privatleasing-{b["mkey"]}.html">{html.escape(helnamn(b["marke"], b["mnamn"]))}</a></td><td>{_nb(kr(b["manad"]))}</td>'
                            f'<td>{_nb(kr(b["forhojd"] + b["start"] + b["adm"] * 36))}</td><td><b>{_nb(kr(b["eff"]))}</b></td></tr>')
        return (f'<p>Ett exempel ur listan {KONTROLL}: {html.escape(helnamn(a["marke"], a["mnamn"]))} har lägst annonspris av de två, men blir {_nb(kr(a["eff"] - c["eff"]))} dyrare i månaden när allt räknas in.</p>'
                f'<div class="svrull"><table class="topptab utannr"><thead><tr><th>Bil</th><th>Annonspris</th><th>Insats och avgifter</th><th>Faktiskt per månad</th></tr></thead><tbody>{rad(a)}{rad(c)}</tbody></table></div>')
    return ""
_trust = f'<span>{heltal(len(BILAR))} erbjudanden på {len(MOD)} modeller</span><span>Kontrollerat {KONTROLL}</span><span>Bara riktig privatleasing</span><span>Inga betalda placeringar</span>'
_sok = re.search(r'<form class="startsok".*?</form>', HERO, re.S).group(0)
_gen = re.search(r'<nav class="herogenvagar".*?</nav>', HERO, re.S).group(0)
_hero = (f'<header class="bildhero"><div class="bhtopp"><h1>Jämför privatleasing med hela kostnaden</h1>{_sok}</div>{bildspel_html()}</header>',
         f'<section class="bhunder"><div class="wrap">{_gen}<div class="trust" id="trust">{_trust}</div></div></section>')
sidor["index.html"] = sida(
    "index.html",
    f"Jämför privatleasing – {kr(len(BILAR))[:-3]} erbjudanden från {kr(ALLT['min'])}/mån ({MANAD})",
    f"Jämför {antal_bilar} privatleasingerbjudanden från märken och handlare på {len({b['mkey'] for b in BILAR})} nya bilmodeller. Insats och angivna avgifter inräknade, billigast överst, kontrollerat varje dag.",
    f"""
  {_hero[0]}
  {_hero[1]}
  {TOPP.replace('</small>', '</small><p class="toppmer"><a class="knapp" href="kampanjer.html">Mest bil för pengarna</a></p>', 1).replace('<div class="topplista" id="topp"></div>', '<div class="topplista" id="topp">' + topp_html() + '</div>')}
  <section class="block verktyg">
    <div class="wrap">
      <h2>Verktyg som hjälper dig välja</h2>
      <div class="verktyglista">
        <a href="min-basta-leasing.html"><b>Min bästa leasing</b><span>Sex frågor – din personliga topplista.</span></a>
        <a href="jamfor-bilar.html"><b>Jämför sida vid sida</b><span>Ställ två till fyra bilar bredvid varandra.</span></a>
        <a href="rakna.html"><b>Räkna på hela kostnaden</b><span>Med försäkring, vinterhjul och övermil.</span></a>
        <a href="rakna.html#kopa"><b>Leasa eller köpa?</b><span>Se vad som blir billigast för dig.</span></a>
        <a href="guide.html#checklista"><b>Checklista</b><span>Det här ska du kolla innan du skriver på.</span></a>
      </div>
    </div>
  </section>
  {MARKE_BLOCK.replace('class="block"', 'class="block ljus"').replace('<div class="markegrid" id="markelankar"></div>', '<div class="markegrid" id="markelankar">' + MARKE_STATISK + '</div>')}
  <section class="block">
    <div class="wrap">
      <h2>Privatleasing per kategori</h2>
      {KATLANKAR_ALLA}
      <h2 class="ortrub">Privatleasing nära dig</h2>
      {ORTBLOCK.replace('class="katlankar"', 'class="katlankar radbryt"')}
    </div>
  </section>
  <div class="wrap fallrad"><details class="stegfall" id="jamfor-leasingavtal"><summary><h2>Så jämför du leasingavtal</h2></summary><div class="fallin"><p>Lägg ihop månadshyran i 36 månader med insats, uppläggningsavgift och aviavgift, och dela med 36. Då får du den faktiska kostnaden, och avtalen går att jämföra rakt av. Se till att avtalen har samma avtalstid och lika många mil per år.</p>
      {avtalsexempel_html()}
      <p><a href="guide.html">Så funkar privatleasing och vad som ingår</a> · <a href="forsta-forhojd-hyra.html">Första förhöjd hyra</a></p>
</div></details>
  <details class="stegfall lita"><summary><h2>Därför kan du lita på jämförelsen</h2></summary><div class="fallin"><ul class="litalista">
        <li><b>Hela kostnaden räknas in.</b> Insats, uppläggningsavgift och aviavgift – ett lågt annonspris kan inte gömma en dyr start.</li>
        <li><b>Bara riktig privatleasing.</b> Inga billån och ingen företagsleasing. Begagnade bilar har en <a href="begagnad-privatleasing.html">egen lista</a> och blandas aldrig in.</li>
        <li><b>Vi gissar aldrig.</b> Saknas en uppgift hos säljaren står det "fråga handlaren".</li>
        <li><b>Ingen köper sig en plats.</b> Ordningen bestäms av priset, och annonslänkar är alltid märkta.</li>
      </ul>
      <p class="litamer"><a href="sa-jamfor-vi.html">Läs hur vi jämför</a></p>
</div></details>
  <details class="stegfall" id="sa-funkar-det"><summary><h2>Så funkar det och så räknar vi</h2></summary>{STEG.replace(' id="sa-funkar-det"', '')}</details></div>
  <div class="wrap" style="padding:0 16px">{VILLKOR}</div>""",
    aktiv="index.html", sida_typ="start", ld=ORG_LD,
    ogtitel="Jämför privatleasing – alla märken, hela kostnaden")

# ---------- Kampanjer ----------
sidor["kampanjer.html"] = sida(
    "kampanjer.html",
    f"Privatleasing kampanjer {MANAD} – mest bil för pengarna",
    "Märkenas och handlarnas privatleasingerbjudanden jämförda mot bilens nypris. Här visas bilarna där du betalar under 45 % av nypriset på 36 månader. Kontrolleras varje dag.",
    sidhuvud("Privatleasing kampanjer – mest bil för pengarna",
             "Bilarna där du betalar minst i förhållande till bilens nypris – under 45 % på 36 månader, med insats och angivna avgifter inräknade. Vi tar inte betalt av säljarna, så ordningen bestäms bara av priset. Listan visar bara erbjudanden där vi vet bilens nypris, så samma modell kan finnas till ett annat pris på modellsidan. <a href=\"privatleasing-kampanj.html\">Alla kampanjer just nu →</a> · <a href=\"privatleasing-slutar-snart.html\">Kampanjer som slutar snart →</a>",
             brod((None, "Mest för pengarna")))
    + lista_html("Lägst andel av nypriset", ejbil=True),   # Topp 5 (mest leasade) visas bara på startsidan
    aktiv="kampanjer.html", sida_typ="kampanjer", ld=[brod_ld(("kampanjer.html", "Mest för pengarna"))])

# ---------- Alla bilar ----------
def alla_modeller_html():
    """Alla modeller A–Ö som vanliga länkar: listan ovanför ritas i webbläsaren, så utan den här hittar Google inte modellsidorna härifrån."""
    per = {}
    for k, v in MOD.items(): per.setdefault(v[0]["marke"], []).append(k)
    return '<section class="allamod"><h2>Alla modeller A–Ö</h2>' + "".join(
        f'<h3><a href="{MFIL(m)}">{html.escape(m)}</a></h3><ul>' + "".join(f'<li><a href="privatleasing-{k}.html">{html.escape(MOD[k][0]["mnamn"])}</a> <span>från {kr(stats(MOD[k])["min"])}</span></li>' for k in sorted(per[m], key=lambda k: MOD[k][0]["mnamn"].lower())) + "</ul>"
        for m in sorted(per, key=str.lower)) + "</section>"
sidor["alla-bilar.html"] = sida(
    "alla-bilar.html",
    f"Jämför privatleasing på alla bilar ({antal_bilar} st) – sök och filtrera | Jämföra Privatleasing",
    f"Sök bland {antal_bilar} privatleasingerbjudanden. Filtrera på märke, drivmedel och max månadspris och se totalkostnaden på 36 månader.",
    sidhuvud("Jämför alla bilar",
             f"<span data-antal>{heltal(antal_bilar)}</span> erbjudanden från {len(MARKEN)} märken, billigast först.",
             brod((None, "Alla bilar")))
    + f'\n  <div class="wrap" style="padding:0 16px">{KATLANKAR}</div>'
    + lista_html("Bilar som matchar") + f'\n  <div class="wrap" style="padding:0 16px">{alla_modeller_html()}<h2 class="ortrub">Privatleasing nära dig</h2>{ORTBLOCK}{INFOKORT}</div>',
    aktiv="alla-bilar.html", sida_typ="alla", ld=[brod_ld(("alla-bilar.html", "Alla bilar"))])

def _utgangna_modeller():
    """Modeller som funnits men saknar erbjudanden nu (samma regel som UTGANGNA längre ned) -> [(nyckel, märke, namn)]."""
    if not (HIT / "modellnamn.json").exists(): return []
    alla = json.loads((HIT / "modellnamn.json").read_text(encoding="utf-8"))
    omdir = set(re.findall(r"\^(privatleasing-[a-z0-9-]+)\\\.html\$", (UT / ".htaccess").read_text(encoding="utf-8")))
    return [(k, v[0], v[1]) for k, v in sorted(alla.items()) if k not in MOD and f"privatleasing-{k}" not in omdir]

# ---------- Märken ----------
sidor["marken.html"] = sida(
    "marken.html",
    f"Privatleasing per bilmärke – {', '.join(sorted(MARKEN, key=lambda x: -MARKEN[x]['n'])[:3])} med flera",
    f"Jämför privatleasing hos {len(MARKEN)} bilmärken. Se alla erbjudanden för ditt märke med totalpris på 36 månader.",
    sidhuvud("Privatleasing per märke", "Välj märke för att se alla erbjudanden och vilken modell som är billigast just nu.", brod((None, "Märken")))
    + MARKE_BLOCK.replace("<h2>Privatleasing per märke</h2>", "").replace('class="block"', 'class="block ljus"')
    + (f'\n  <section class="block"><div class="wrap"><h2>Modeller utan erbjudanden just nu</h2><p>De här bilarna har vi haft med men hittar inget erbjudande på i dag.</p><div class="katlankar radbryt">' + "".join(f'<a href="privatleasing-{k}.html">{html.escape(helnamn(m, n))}</a>' for k, m, n in _utgangna_modeller()) + '</div></div></section>' if _utgangna_modeller() else ""),
    aktiv="marken.html", sida_typ="marken", ld=[brod_ld(("marken.html", "Märken"))])

# ---------- Guide ----------
_n_ins = sum(1 for b in BILAR if b["forhojd"]); _n_serv = sum(1 for b in BILAR if b["service"]); _n_vh = sum(1 for b in BILAR if b.get("vinterhjul") == "i")
GUIDE_SVAR = (f"<b>Privatleasing är att hyra en ny bil på lång tid, oftast 36 månader, för en månadskostnad.</b> Du lämnar tillbaka bilen när avtalet är slut. I månadskostnaden ingår bilen och ofta service. "
              f"Försäkring, fordonsskatt, vinterhjul och drivmedel tillkommer oftast. Billigast just nu är {html.escape(billigast(BILAR))} i faktisk kostnad. Kontrollerat {KONTROLL}.")
GUIDE_FR = [
    ("Hur funkar privatleasing?", "Du väljer bil, avtalstid och hur många mil du ska köra per år. Leasingbolaget gör en kreditprövning, du skriver på avtalet och betalar sedan en månadskostnad. När avtalet är slut lämnar du tillbaka bilen och betalar för eventuella övermil och för skador utöver normalt slitage."),
    ("Vad ingår i billeasing?", f"Bilen ingår alltid och service ofta. I {heltal(_n_serv)} av de {heltal(len(BILAR))} erbjudanden vi jämför framgår det att service ingår – i de flesta andra säger annonsen inget om service, så fråga säljaren. {f"Bara {_n_vh} annonser anger att vinterhjul ingår." if _n_vh else "Ingen av annonserna anger att vinterhjul ingår."} Kontrollerat {KONTROLL}."),
    ("Vad ingår inte i privatleasing?", "Oftast tillkommer bilförsäkring, fordonsskatt, vinterhjul och däckbyten, drivmedel eller laddning, övermil och skador utöver normalt slitage."),
    ("Behöver jag betala något vid start?", f'Oftast ingen insats, men ibland en uppläggningsavgift. {_n_ins} av {heltal(len(BILAR))} erbjudanden kräver en insats eller förhöjd första hyra. <a href="forsta-forhojd-hyra.html">Så fungerar första förhöjd hyra</a>.'),
    ("Kan leasingavgiften höjas under avtalet?", 'Ja, om avgiften är rörlig. Då kan månadskostnaden ändras när räntan ändras. Är avgiften fast ligger den kvar hela avtalet. <a href="privatleasing-fast-manadskostnad.html">Fast eller rörlig månadskostnad</a>.'),
    ("Hur jämför jag leasingavtal?", "Räkna ihop allt du betalar under hela avtalet – månadshyra, insats, uppläggningsavgift och aviavgift – och dela på antalet månader. Jämför bara avtal med samma avtalstid och samma antal mil per år. Kolla sedan vad som ingår, vad en övermil kostar och om avgiften är fast eller rörlig."),
]
sidor["guide.html"] = sida(
    "guide.html",
    "Så funkar privatleasing – vad ingår och vad tillkommer? | Jämföra Privatleasing",
    "Guide till privatleasing: så funkar det, vad som ingår i månadskostnaden och vad som tillkommer, som försäkring, fordonsskatt och övermil.",
    sidhuvud("Så funkar privatleasing", "Allt du behöver veta innan du leasar: hur det funkar, vad som ingår och vilka kostnader som tillkommer.", brod((None, "Guide")))
    + f'\n  <div class="wrap" style="padding:0 16px"><p class="direktsvar">{GUIDE_SVAR}</p></div>'
    + "\n  " + STEG + "\n  " + INGAR + GUIDE_CHECK + f'\n  <div class="wrap" style="padding:0 16px">{_faq(GUIDE_FR, "Vanliga frågor om hur leasing funkar")[0]}</div>' + f"\n  <div class=\"wrap\" style=\"padding:0 16px\">{INFOKORT}</div>"
    + '\n  <section class="block"><div class="wrap"><div class="genvagar"><a href="alla-bilar.html"><b>Jämför alla bilar →</b><span>Hitta rätt bil och pris.</span></a><a href="fragor.html"><b>Frågor &amp; svar →</b><span>Fler svar om privatleasing.</span></a></div></div></section>',
    aktiv="guide.html", sida_typ="guide", ld=[brod_ld(("guide.html", "Guide")), _faq(GUIDE_FR)[1]])

# ---------- Frågor & svar ----------
fragor = FRAGOR.replace('class="info" id="fragor"', 'class="info alla" id="fragor"')
fragor = re.sub(r'\s*<button type="button" id="visaFler">Visa fler frågor</button>', "", fragor).replace("<h2>Frågor &amp; svar</h2>", "")
# Fler frågor som folk söker på (dec 2026). Svaren bygger bara på det som står i guiden och hos Naturvårdsverket.
FRAGOR_NYA = [
    ("Kan man privatleasa utan kontantinsats?", 'Ja. De flesta erbjudanden har ingen insats. En del har en förhöjd första hyra eller en uppläggningsavgift som betalas vid start – de räknar vi in i den faktiska kostnaden. <a href="privatleasing-utan-insats.html">Se bilarna utan insats</a>.'),
    ("Kan man avsluta privatleasing i förtid?", 'Oftast, men det kostar. Det är finansbolaget i ditt avtal som bestämmer, och hos flera bolag är det 40 % av de återstående avgifterna. <a href="avsluta-privatleasing-i-fortid.html">Se villkoren hos de vanligaste bolagen</a>.'),
    ("Gör leasingbolaget en kreditprövning?", "Ja. Leasingbolaget gör en vanlig kreditprövning innan avtalet godkänns. Vilka krav som gäller bestämmer varje bolag själv – fråga säljaren."),
    ("Gäller elbilspremien vid privatleasing?", 'Ja, enligt Naturvårdsverket gäller premien köp eller leasing av en elbil (inte laddhybrid). Vid leasing ska månadskostnaden vara 1 800–4 600 kronor, och du måste bland annat bo på landsbygden enligt premiens regler och klara inkomstkraven. <a href="privatleasing-elbilspremie.html">Läs om villkoren</a>.'),
]
FRAGOR_RUBRIK = {"Vad ingår inte?": "Vad tillkommer utöver månadspriset?", "Vad kostar övermil?": "Vad kostar övermil vid privatleasing?",
                 "Kan månadskostnaden ändras?": "Kan månadskostnaden höjas under avtalet?", "Vilken försäkring krävs?": "Vilken försäkring krävs vid privatleasing?"}
fragor = fragor.replace('<p class="liten">', "".join(f"<details><summary>{html.escape(q)}</summary><p>{a}</p></details>\n      " for q, a in FRAGOR_NYA) + '<p class="liten">', 1)
faq = json.loads(FAQ_LD)
faq["mainEntity"] += [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": re.sub(r"<[^>]+>", "", a)}} for q, a in FRAGOR_NYA]
sidor["fragor.html"] = sida(
    "fragor.html",
    "Frågor och svar om privatleasing – övermil, ränta, försäkring | Jämföra Privatleasing",
    "Svar på vanliga frågor om privatleasing: vad ingår, var tecknar jag avtalet, vad kostar övermil, kan månadskostnaden ändras och vilken försäkring krävs.",
    sidhuvud("Frågor &amp; svar om privatleasing", "Det folk oftast undrar innan de leasar en ny bil.", brod((None, "Frågor &amp; svar")))
    + f'\n  <main class="wrap" style="padding: 0 16px;">{fragor}\n  {EJBIL}\n  </main>',
    aktiv="fragor.html", sida_typ="fragor", ld=[faq, brod_ld(("fragor.html", "Frågor & svar"))])

# ---------- En sida per märke ----------
UTG = _utgangna_modeller()

def marke_fakta(marke, bilar):
    """Tabell över märkets alla modeller och korta svar. Ligger i sidans html, så att den går att läsa och följa utan JavaScript."""
    per = {}
    for b in sorted(kanda(bilar), key=lambda b: b["eff"]): per.setdefault(b["mkey"], b)
    for b in bilar: per.setdefault(b["mkey"], b)   # modeller där ingen annons anger körsträckan
    rader = "".join(f'<tr><td><a href="privatleasing-{k}.html">{html.escape(helnamn(marke, b["mnamn"]))}</a></td><td><b>{_nb(kr(stats(MOD[k])["min"]))}/mån</b>{"<br><small>körsträcka ej angiven</small>" if b["milokand"] else ""}</td><td>{html.escape(SALJARE(stats(MOD[k])["bast"]))}</td>'
                    f'<td>{html.escape(", ".join(sorted({x["drivmedel"] for x in MOD[k]})))}</td><td>{len(MOD[k])}</td></tr>' for k, b in per.items())
    ms = stats(bilar); bb = ms["bast"]; nu = f" Kontrollerat {KONTROLL}."
    fr = [(f"Vad kostar det att privatleasa {marke}?", f"Från {kr(ms['min'])}/mån i faktisk kostnad på 36 månader. Det gäller {helnamn(marke, bb['mnamn'])} hos {SALJARE(bb)}. " + (f"Vi jämför {ms['n']} erbjudanden på {ms['modeller']} {'modell' if ms['modeller'] == 1 else 'modeller'} från {ms['saljare']} säljare." if ms["n"] > 1 else "Det är det enda erbjudandet just nu.") + nu)]
    dr = {d: [b for b in bilar if b["drivmedel"] == d] for d in ("El", "Laddhybrid", "Hybrid", "Bensin", "Diesel")}
    dr = {d: u for d, u in dr.items() if billigast(u)}
    if len(dr) > 1:
        fr.append((f"Vilken {marke} är billigast per drivmedel?", "; ".join(f"{d}: {billigast(u)}" for d, u in dr.items()) + "." + nu))
    utan = [b for b in bilar if not b["forhojd"] and not b.get("insatsokand")]
    if billigast(utan):
        fr.append((f"Kan man privatleasa {marke} utan insats?", (f"Ja, alla {len(bilar)} erbjudanden vi hittar är utan insats." if len(utan) == len(bilar) and len(bilar) > 1 else f"Ja. {len(utan)} av {len(bilar)} erbjudanden har ingen insats. Billigast av dem är {billigast(utan)}.") + nu))
    p15 = sorted(((pris_med_mil(b, 1500), i, b) for i, b in enumerate(bilar) if pris_med_mil(b, 1500) is not None))
    if p15:
        fr.append((f"Vad kostar {marke} med 1 500 mil per år?", f"Från {kr(p15[0][0])}/mån för {helnamn(marke, p15[0][2]['mnamn'])} hos {SALJARE(p15[0][2])}, enligt säljarens eget pris för minst 1 500 mil per år." + nu))
    borta = [f'<a href="privatleasing-{k}.html">{html.escape(helnamn(marke, n))}</a>' for k, m, n in UTG if m == marke]
    h = (f'\n  <div class="wrap" style="padding:0 16px"><section class="topp10"><h2>{html.escape(marke)}: alla modeller och lägsta pris</h2>'
         f'<div class="svrull"><table class="topptab utannr"><thead><tr><th>Modell</th><th>Faktisk kostnad</th><th>Billigast hos</th><th>Drivmedel</th><th>Erbjudanden</th></tr></thead><tbody>{rader}</tbody></table></div>'
         + (f'<p>Inga erbjudanden just nu: {", ".join(borta)}.</p>' if borta else "") + "</section>"
         + f'<section class="info alla modellfaq"><h2>Frågor om privatleasing av {html.escape(marke)}</h2>' + "".join(f"<details><summary>{_taltext(q)}</summary><p>{_taltext(a)}</p></details>" for q, a in fr) + "</section></div>")
    return h, {"@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in fr]}

DRIV = {"El": "elbilar", "Laddhybrid": "laddhybrider", "Hybrid": "hybrider", "Bensin": "bensinbilar", "Diesel": "dieselbilar"}
for marke, m in sorted(MARKEN.items(), key=lambda x: x[0]):
    fil = f"privatleasing-{slug(marke)}.html"
    typer = [DRIV.get(d, d.lower()) for d in m["driv"]]
    typtext = typer[0] if len(typer) == 1 else ", ".join(typer[:-1]) + " och " + typer[-1]
    bilord = "erbjudande" if m["n"] == 1 else "erbjudanden"
    _mb = [b for b in BILAR if b["marke"] == marke]
    _ms = stats(_mb); m = dict(m, min=_ms["min"], mod=_ms["bast"]["mnamn"])   # faktisk kostnad, som överallt
    sidor[fil] = sida(
        fil,
        f"Privatleasing {marke} från {kr(m['min'])}/mån – {m['n']} {bilord}",
        f"Jämför privatleasing på {marke}: {m['n']} {bilord}, billigast från {kr(m['min'])}/mån ({helnamn(marke, m['mod'])}). Insats och angivna avgifter inräknade, kontrollerat varje dag.",
        sidhuvud(f"Privatleasing {html.escape(marke)}",
                 f"Billigast just nu är <b>{html.escape(helnamn(marke, m['mod']))}</b> för <b>{kr(m['min'])}/mån</b> hos {html.escape(SALJARE(_ms['bast']))}, i faktisk kostnad på 36 månader. Vi jämför {m['n']} {bilord} på {html.escape(marke)} – {typtext}. Kontrollerat {KONTROLL}.",
                 brod(("marken.html", "Märken"), (None, html.escape(marke))))
        + lista_html(f"Alla {html.escape(marke)}-erbjudanden", med_marke=False, ejbil=False)
        + marke_fakta(marke, _mb)[0]
        + MARKE_BLOCK.replace("Privatleasing per märke", "Andra märken"),
        aktiv="marken.html", sida_typ="marke", marke=marke,
        ld=[brod_ld(("marken.html", "Märken"), (fil, f"Privatleasing {marke}")), marke_fakta(marke, _mb)[1], ai_itemlist_ld(fil, f"Privatleasing {marke}", _mb)])

PREMIUM = ("Audi", "BMW", "DS", "Mercedes-Benz", "Polestar", "Volvo")
def urval_faq(fil, urval):
    """Svar på det folk och AI-tjänster frågar om i kategorin. Bara sådant som går att läsa ut ur annonserna."""
    fr = []; nu = f" Priset är faktisk kostnad på 36 månader. Kontrollerat {KONTROLL}."
    def rad(par): return "; ".join(f"{n}: {billigast(u)}" for n, u in par if billigast(u)) + "."
    perdriv = [(n, [b for b in urval if b["drivmedel"] == d]) for n, d in (("elbil", "El"), ("laddhybrid", "Laddhybrid"), ("hybrid", "Hybrid"), ("bensin", "Bensin"))]
    awd = [b for b in urval if b.get("awd")]; s7 = [b for b in urval if b.get("sits") == 7]
    if fil == "privatleasing-suv.html":
        fr.append(("Vilken SUV är billigast att leasa?", f"Just nu {billigast(urval)}. Billigast per drivmedel – {rad(perdriv)}{nu}"))
        lyx = [b for b in urval if b["marke"] in PREMIUM]
        if billigast(lyx): fr.append(("Vilken lyx-SUV är billigast att leasa?", f"Bland SUV:ar från Audi, BMW, DS, Mercedes-Benz, Polestar och Volvo är det {billigast(lyx)}. Lyx-SUV är ingen officiell klass, så vi har utgått från märket.{nu}"))
        if billigast(s7): fr.append(("Vilken stor SUV med sju säten är billigast att leasa?", f"Bland annonser som anger sju säten är det {billigast(s7)}. Storleken i centimeter står sällan i annonserna, så vi delar inte in bilarna i kompakt, mellanstor och stor.{nu}"))
        if billigast(awd): fr.append(("Vilken SUV med fyrhjulsdrift är billigast att leasa?", f"{billigast(awd)}. Det gäller annonser där fyrhjulsdrift framgår – vi har hittat {len(awd)} sådana SUV-erbjudanden.{nu}"))
    elif fil == "privatleasing-familjebil.html":
        if billigast(s7): fr.append(("Vilken 7-sitsig bil är billigast att privatleasa?", f"Bland SUV:ar och kombibilar där annonsen anger sju säten är det {billigast(s7)}.{nu}"))
        fr.append(("Vilken familjebil är billigast per drivmedel?", rad(perdriv) + nu))
    elif fil == "privatleasing-kombi.html":
        fr.append(("Vilken kombi är billigast per drivmedel?", rad(perdriv) + nu))
        if billigast(awd): fr.append(("Vilken kombi med fyrhjulsdrift är billigast?", f"{billigast(awd)}, bland annonser där fyrhjulsdrift framgår.{nu}"))
    elif fil == "privatleasing-elbil.html":
        kort = [r for r in DATA["korttid"]["erbjudanden"] if r["drivmedel"] == "El"]
        for n in (24, 12):
            k = [r for r in kort if r["manader"] == n]
            if not k: continue
            b = min(k, key=lambda r: r["manad"] + (r.get("insats") or 0) / n)
            fr.append((f"Kan man privatleasa elbil på {n} månader?", f"Ja. Vi har hittat {len(k)} {'erbjudande' if len(k) == 1 else 'erbjudanden'} på nya elbilar med {n} månaders avtal. Billigast är {helnamn(b['marke'], b['modell'])} för {kr(round(b['manad'] + (b.get('insats') or 0) / n))}/mån hos {b['saljare']}, med eventuell insats utslagen på {n} månader. De finns på sidan Korttidsleasing. Kontrollerat {KONTROLL}."))
    elif fil in ("privatleasing-under-3000.html", "privatleasing-under-4000.html"):
        tak = "3 000" if "3000" in fil else "4 000"
        per = {}
        for b in sorted(urval, key=lambda b: b["eff"]): per.setdefault(b["mkey"], b)
        fr.append((f"Vilka bilar kan man privatleasa för under {tak} kr i månaden?", f"Just nu {len(per)} modeller. Billigast är " + ", ".join(f"{helnamn(b['marke'], b['mnamn'])} ({kr(b['eff'])})" for b in list(per.values())[:5]) + "." + nu))
        el = [b for b in urval if b["drivmedel"] == "El"]
        fr.append((f"Finns det elbilar under {tak} kr i månaden?", (f"Ja, {len({b['mkey'] for b in el})} {'modell' if len({b['mkey'] for b in el}) == 1 else 'modeller'}. Billigast är {billigast(el)}." if el else "Nej, inte just nu när insats och avgifter räknas in.") + nu))
        suv = [b for b in urval if b.get("kaross") == "SUV"]
        if suv: fr.append((f"Finns det SUV:ar under {tak} kr i månaden?", f"Ja, {len({b['mkey'] for b in suv})} modeller. Billigast är {billigast(suv)}.{nu}"))
        fr.append(("Ingår försäkring och vinterhjul i priset?", f"Oftast inte. Räkna med att försäkring, fordonsskatt och vinterhjul kommer utöver månadskostnaden, även när bilen kostar under {tak} kr."))
    return fr

def topptabell(urval, n=10):
    """Billigaste erbjudandet per modell (känd körsträcka), de n billigaste modellerna."""
    per = {}
    for b in sorted(kanda(urval), key=lambda b: b["eff"]): per.setdefault(b["mkey"], b)
    rader = "".join(f'<tr><td>{i + 1}</td><td><a href="privatleasing-{b["mkey"]}.html">{html.escape(b["marke"])} {html.escape(b["mnamn"])}</a></td><td>{html.escape(SALJARE(b))}</td><td>{kr(b["eff"])}/mån</td></tr>' for i, b in enumerate(list(per.values())[:n]))
    return f'<div class="svrull"><table class="topptab"><thead><tr><th>#</th><th>Bil</th><th>Säljare</th><th>Faktisk kostnad</th></tr></thead><tbody>{rader}</tbody></table></div>'

EN_SORT = {"familjebilar": "en familjebil", "elbilar": "en elbil", "laddhybrider": "en laddhybrid", "hybrider": "en hybrid", "bensinbilar": "en bensinbil",
           "SUV:ar": "en SUV", "kombibilar": "en kombi", "småbilar": "en småbil"}

def kategori_faq(fil, ord_, urval, st):
    """Korta frågor och svar som matchar hur folk söker ("hur hittar jag bästa privatleasingen på en kombi?"). Bara siffror ur datan."""
    bb = st["bast"]
    kanda_ = [b for b in kanda(urval) if b["mil"]]
    permil = min(kanda_, key=lambda b: b["total"] / (b["mil"] * 3)) if kanda_ else None
    pm = ""
    if permil:
        krm = f'{permil["total"] / (permil["mil"] * 3):.2f}'.replace(".", ",")
        pm = f' Billigast per mil är {permil["marke"]} {permil["mnamn"]} – {kr(permil["mil"]).replace(" kr", "")} mil/år för {krm} kr/mil.'
    nu = f'Just nu är billigast {bb["marke"]} {bb["mnamn"]} för {kr(bb["eff"])}/mån i faktisk kostnad hos {SALJARE(bb)}.{pm} Kontrollerat {KONTROLL}.'
    hur = ("Jämför den faktiska kostnaden i stället för annonspriset: månadshyran gånger 36 plus insats, uppläggningsavgift och aviavgift. "
           "Kolla sedan hur många mil per år som ingår och vad en övermil kostar, om service ingår och om månadsavgiften är fast eller rörlig. ")
    if fil == "billigaste-privatleasing.html":
        fr = [("Vilken är den bästa privatleasingen just nu?", f"Räknat på vad bilen faktiskt kostar på 36 månader är det {bb['marke']} {bb['mnamn']} för {kr(bb['eff'])}/mån hos {SALJARE(bb)}.{pm} Vi jämför {kr(st['n']).replace(' kr', '')} erbjudanden på {st['modeller']} modeller. Kontrollerat {KONTROLL}."),
              ("Hur hittar jag det bästa leasingavtalet?", hur + "Det är så listan här är sorterad, med insats och angivna avgifter inräknade."),
              ("Vad är en bra privatleasing?", "En bra privatleasing har låg faktisk månadskostnad, ingen eller låg insats, tillräckligt många mil per år för hur du kör och tydliga villkor för övermil och slitage. Det billigaste annonspriset är inte alltid billigast när insatsen räknas in."),
              ("Är det märkets kampanj eller handlarens pris som är bäst?", "Det varierar. Vi visar både märkenas egna erbjudanden och handlarnas, i samma lista. Handlare har ibland lägre pris på bilar i lager, men kontrollera körsträckan – en del annonser anger den inte.")]
    elif ord_ in EN_SORT:
        en = EN_SORT[ord_]
        fr = [(f"Hur hittar jag bästa privatleasingen på {en}?", hur + nu),
              (f"Vad kostar det att privatleasa {en}?", f"Just nu från {kr(st['min'])}/mån i faktisk kostnad. Vi jämför {kr(st['n']).replace(' kr', '')} erbjudanden på {st['modeller']} modeller av {ord_}. Försäkring, vinterhjul och fordonsskatt tillkommer oftast."),
              (f"Vilka kampanjer finns på {ord_} just nu?", f"Alla kampanjer vi hittar hos märkena och handlarna finns i listan på den här sidan, billigast först. Märkenas egna priser är märkta \"Märkets eget pris\". Kontrollerat {KONTROLL}.")]
    else:
        fr = []
    fr = urval_faq(fil, urval) + fr
    if not fr: return "", None
    h = '<section class="info alla modellfaq"><h2>Frågor och svar</h2>' + "".join(f"<details><summary>{_taltext(q)}</summary><p>{_taltext(a)}</p></details>" for q, a in fr) + "</section>"
    return h, {"@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in fr]}

for fil, h1, ord_, forval, villkor_f, intro in KATEGORIER:
    urval = [b for b in BILAR if villkor_f(b)]
    if not urval:
        continue
    extra = f'<section class="topp10"><h2>Topp 10: billigaste {ord_} att privatleasa i {MANAD}</h2>{topptabell(urval)}</section>'
    if fil == "billigaste-privatleasing.html":
        extra = "".join(f'<section class="topp10"><h2>{rub} – {MANAD}</h2>{topptabell([b for b in BILAR if f(b)])}</section>' for rub, f in [
            ("Bästa privatleasingen: topp 10 billigast", lambda b: True), ("Topp 10: billigaste elbilarna", lambda b: b["drivmedel"] == "El"),
            ("Topp 10: billigaste SUV:arna", lambda b: b.get("kaross") == "SUV"), ("Topp 10: billigaste kombibilarna", lambda b: b.get("kaross") == "Kombi")])
    if fil == "privatleasing-familjebil.html":
        _s7 = [b for b in BILAR if b.get("sits") == 7]   # även MPV och minibuss, om annonsen anger sju säten
        if _s7: extra += f'<section class="topp10" id="sju-saten"><h2>7-sitsiga bilar att privatleasa i {MANAD}</h2><p>Bara erbjudanden där säljaren skriver att bilen har sju säten. Fler modeller kan finnas med sju säten som tillval – fråga säljaren.</p>{topptabell(_s7, 20)}</section>'
    st = stats(urval); bb = st["bast"]
    faqhtml, faqld = kategori_faq(fil, ord_, urval, st)
    svar = (f'<b>{st["modeller"]} modeller och {kr(st["n"]).replace(" kr", "")} erbjudanden</b> just nu. Billigast är <a href="privatleasing-{bb["mkey"]}.html">{html.escape(bb["marke"])} {html.escape(bb["mnamn"])}</a> '
            f'för <b>{kr(bb["eff"])}/mån</b> i faktisk kostnad hos {html.escape(SALJARE(bb))}. Kontrollerat {KONTROLL}.')
    sidor[fil] = sida(
        fil,
        (f"Billigaste privatleasing just nu – från {kr(st['min'])}/mån ({MANAD})" if fil == "billigaste-privatleasing.html" else f"{h1} – från {kr(st['min'])}/mån, {MANAD}"),
        f"Jämför {ord_} med privatleasing: {st['n']} erbjudanden på {st['modeller']} modeller, billigast {bb['marke']} {bb['mnamn']} från {kr(st['min'])}/mån med insats och angivna avgifter inräknade. Kontrollerat {KONTROLL}.",
        sidhuvud(html.escape(h1), intro, brod(("alla-bilar.html", "Alla bilar"), (None, html.escape(h1))))
        + f'\n  <div class="wrap" style="padding:0 16px"><p class="direktsvar">{svar}</p>{KATLANKAR}</div>'
        + lista_html(f"{html.escape(h1)} – billigast först", ejbil=False)
        + f'\n  <div class="wrap" style="padding:0 16px">{extra}{'<div data-annons="laddbox"></div>' if fil == "privatleasing-elbil.html" else ""}{faqhtml}{CHECKLISTA}</div>',
        aktiv="alla-bilar.html", sida_typ="kategori", forval=forval,
        ld=[brod_ld(("alla-bilar.html", "Alla bilar"), (fil, h1))] + ([faqld] if faqld else []) + [ai_itemlist_ld(fil, h1, urval)])

# ---------- Jämför bilar sida vid sida ----------
sidor["jamfor-bilar.html"] = sida(
    "jamfor-bilar.html",
    "Jämför bilar sida vid sida – privatleasing | Jämföra Privatleasing",
    "Ställ två till fyra bilar bredvid varandra och jämför faktisk månadskostnad, totalpris, pris per mil, körsträcka och vad som ingår.",
    sidhuvud("Jämför bilar sida vid sida", "Välj två till fyra modeller. Vi ställer det billigaste erbjudandet på varje bil bredvid varandra och markerar vilken som är bäst på varje rad.", brod((None, "Jämför bilar")))
    + '\n  <main class="wrap" style="padding: 0 16px;">' + MINAVAL + '<section id="sidavid"></section><section class="svfardiga"><h2 class="ortrub">Färdiga jämförelser</h2><div class="katlankar radbryt">'
    + "".join(f'<a href="{parfil(p)}">{html.escape(MOD[p[0]][0]["marke"])} {html.escape(MOD[p[0]][0]["mnamn"])} eller {html.escape(MOD[p[1]][0]["marke"])} {html.escape(MOD[p[1]][0]["mnamn"])}</a>' for p in FASTA_PAR) + "</div></section></main>",
    aktiv="jamfor-bilar.html", sida_typ="jamforbilar", ld=[brod_ld(("jamfor-bilar.html", "Jämför bilar"))])

# ---------- Min bästa leasing: frågor -> personlig rapport (dec 2026) ----------
MBLLAN = ['Blekinge', 'Dalarna', 'Gotland', 'Gävleborg', 'Halland', 'Jämtland', 'Jönköping', 'Kalmar', 'Kronoberg', 'Norrbotten', 'Skåne', 'Stockholm', 'Södermanland', 'Uppsala', 'Värmland', 'Västerbotten', 'Västernorrland', 'Västmanland', 'Västra Götaland', 'Örebro', 'Östergötland']
def mblval(namn, typ, val):
    return "".join(f'<label class="mblchip"><input type="{typ}" name="{namn}" value="{v}"{" checked" if c else ""}><span>{t}</span></label>' for v, t, c in val)
sidor["min-basta-leasing.html"] = sida(
    "min-basta-leasing.html",
    "Min bästa leasing – din personliga topplista | Jämföra Privatleasing",
    f"Svara på sex frågor om budget, körsträcka, bilstorlek och var du bor – få en personlig topplista bland {str(len(BILAR)) if len(BILAR) < 1000 else f"{len(BILAR):,}".replace(",", " ")} privatleasingerbjudanden, med hela månadskostnaden.",
    sidhuvud("Min bästa leasing", f"Svara på sex frågor så går vi igenom alla {f"{len(BILAR):,}".replace(",", " ")} erbjudanden och gör en personlig topplista – med insats och angivna avgifter inräknade.", brod((None, "Min bästa leasing")))
    + """
  <main class="wrap" style="padding: 0 16px;">
    <form id="mblform" class="mblform" novalidate>
      <fieldset><legend>1. Hur mycket får bilen kosta per månad?</legend>
        <div class="mblbudget"><input type="range" id="mblbudget" name="b" min="2000" max="12000" step="250" value="4500" aria-label="Högsta månadskostnad"><output id="mblbudgettext" for="mblbudget">4 500 kr</output></div>
        <p class="mblhjalp">Högst, med uppläggningsavgift, aviavgift och insats utslagna på 36 månader.</p></fieldset>
      <fieldset><legend>2. Hur långt kör du per år?</legend><div class="mblchips">""" + mblval("mil", "radio", [(1000, "Upp till 1 000 mil", True), (1500, "1 500 mil", False), (2000, "2 000 mil", False), (2500, "2 500 mil", False)]) + """</div></fieldset>
      <fieldset><legend>3. Vilken sorts bil? <small>Välj en eller flera</small></legend><div class="mblchips">""" + mblval("k", "checkbox", [("Småbil", "Småbil", False), ("Halvkombi/sedan", "Halvkombi eller sedan", False), ("Kombi", "Kombi", False), ("SUV", "SUV", False)]) + """</div><p class="mblhjalp">Inget val = alla storlekar.</p></fieldset>
      <fieldset><legend>4. Vilket drivmedel? <small>Välj en eller flera</small></legend><div class="mblchips">""" + mblval("d", "checkbox", [("El", "El", False), ("Laddhybrid", "Laddhybrid", False), ("Hybrid", "Hybrid", False), ("Bensin", "Bensin", False), ("Diesel", "Diesel", False)]) + """</div><p class="mblhjalp">Inget val = alla drivmedel.</p></fieldset>
      <fieldset><legend>5. Kan du ladda hemma?</legend><div class="mblchips">""" + mblval("ladd", "radio", [("ja", "Ja", False), ("nej", "Nej", False), ("vet", "Vet inte än", True)]) + """</div></fieldset>
      <fieldset><legend>6. Var bor du?</legend><select id="mbllan" name="l" aria-label="Län"><option value="">Spelar ingen roll – hela Sverige</option>""" + "".join(f'<option value="{l}">{l}</option>' for l in MBLLAN) + """</select>
        <p class="mblhjalp">Handlarnas bilar hämtas oftast hos handlaren. Märkenas egna erbjudanden gäller i hela landet.</p></fieldset>
      <fieldset><legend>Vad är viktigast?</legend><div class="mblchips">""" + mblval("v", "radio", [("pris", "Lägsta månadskostnaden", True), ("varde", "Mest bil för pengarna", False)]) + """</div><p class="mblhjalp">"Mest bil för pengarna" = lägst kostnad i förhållande till bilens nypris.</p></fieldset>
      <button type="submit" class="cta mblknapp">Visa min topplista</button>
    </form>
    <section id="mblrapport" class="mblrapport" aria-live="polite" hidden></section>
  </main>""",
    aktiv="", sida_typ="minbasta", ld=[brod_ld(("min-basta-leasing.html", "Min bästa leasing"))])

# ---------- Leasinghjälp: betaltjänst där vi tar fram 3 alternativ åt kunden (dec 2026) ----------
LH_MODELLER = sorted({f"{v[0]['marke']} {v[0]['mnamn']}" for v in MOD.values()})
sidor["leasinghjalp.html"] = sida(
    "leasinghjalp.html",
    "Leasinghjälp – vi hittar de 3 bästa privatleasingbilarna åt dig | Jämföra Privatleasing",
    "Berätta vad du behöver – budget, körsträcka, antal platser och utrymme. Vi går igenom alla erbjudanden, tar fram offerter och skickar en rapport med tre alternativ och hela kostnaden.",
    sidhuvud("Leasinghjälp", "Berätta vad du behöver. Vi går igenom alla erbjudanden, kontaktar handlarna vid behov och skickar en rapport med de tre bästa alternativen – med hela kostnaden.", brod((None, "Leasinghjälp")))
    + """
  <main class="wrap" style="padding: 0 16px;">
    <section class="lhpaket" aria-label="Paket">
      <article class="lhkort">
        <h2>Bas</h2><p class="lhpris"><s>295 kr</s> <b>Gratis i pilotperioden</b></p>
        <ul><li>Tre alternativ som passar dina behov, valda för hand bland alla erbjudanden på sajten</li><li>Passar inget – till exempel om du kör långt – letar vi även hos leasingbolag och handlare på andra sajter</li><li>Hela kostnaden på 36 månader för varje alternativ</li><li>Vad du får om du höjer eller sänker budgeten lite</li><li>Rapport på mejl inom 72 timmar (vardagar)</li></ul>
      </article>
      <article class="lhkort lhpremium">
        <h2>Premium</h2><p class="lhpris"><s>995 kr</s> <b>Gratis i pilotperioden</b></p>
        <ul><li>Allt i Bas</li><li>Vi kontaktar handlarna och tar fram skriftliga offerter – med avgifter, övermil, vinterhjul och leveranstid</li><li>Vi ber om bättre pris med andra handlares priser som underlag</li><li>Rapport inom 48 timmar (vardagar)</li><li>15 minuters genomgång på telefon eller video</li><li>Vi går igenom avtalet med dig innan du skriver på</li><li>Bevakning i 30 dagar – vi hör av oss om något bättre dyker upp</li></ul>
      </article>
    </section>
    <p class="lhpilot">Just nu kör vi en pilot med ett begränsat antal kunder. Tjänsten är gratis och utan förpliktelser – du bestämmer själv om och var du vill leasa.</p>

    <div id="lhstangd" class="lhstangd"><h2>Leasinghjälp öppnar snart</h2><p>Just nu testar vi tjänsten med ett fåtal inbjudna. Under tiden kan du göra en egen topplista med <a href="min-basta-leasing.html">Min bästa leasing</a>.</p></div>
    <form id="lhform" class="mblform lhform" novalidate hidden>
      <input type="hidden" name="inbjudan" value="">
      <input type="text" name="webbplats" tabindex="-1" autocomplete="off" class="honung" aria-hidden="true" aria-label="Lämna tomt">
      <fieldset><legend>Vilket paket?</legend><div class="mblchips">""" + mblval("paket", "radio", [("bas", "Bas", True), ("premium", "Premium", False)]) + """</div></fieldset>
      <fieldset><legend>1. Högsta kostnad per månad</legend>
        <div class="lhrad"><label class="lhfalt"><span>Max kr/mån, allt inräknat</span><input type="number" name="budget" inputmode="numeric" min="1000" max="30000" step="100" placeholder="t.ex. 4500" required></label>
        <label class="lhfalt"><span>Kontantinsats du kan lägga <small>(valfritt, utöver månadskostnaden)</small></span><input type="number" name="insats" inputmode="numeric" min="0" max="200000" step="1000" placeholder="0 kr"></label></div></fieldset>
      <fieldset><legend>2. Hur långt kör du per år?</legend><div class="mblchips">""" + mblval("mil", "radio", [(1000, "1 000 mil", True), (1500, "1 500 mil", False), (2000, "2 000 mil", False), (2500, "2 500 mil", False), (3000, "3 000 mil eller mer", False)]) + """</div></fieldset>
      <fieldset><legend>3. Hur många säten behöver du?</legend><div class="mblchips">""" + mblval("saten", "radio", [(4, "4 säten", False), (5, "5 säten", True), (7, "7 säten", False)]) + """</div></fieldset>
      <fieldset><legend>4. Hur mycket utrymme behöver du?</legend><div class="mblchips">""" + mblval("utrymme", "radio", [("litet", "Lite – mest pendling", False), ("normalt", "Normalt – matkassar och väskor", True), ("stort", "Mycket – barnvagn, hund eller semesterpackning", False)]) + """</div></fieldset>
      <fieldset><legend>5. Vilken sorts bil? <small>Välj en eller flera – inget val = alla</small></legend><div class="mblchips">""" + mblval("k", "checkbox", [("Småbil", "Småbil", False), ("Halvkombi/sedan", "Halvkombi eller sedan", False), ("Kombi", "Kombi", False), ("SUV", "SUV", False)]) + """</div></fieldset>
      <fieldset><legend>6. Drivmedel <small>Välj en eller flera – inget val = alla</small></legend><div class="mblchips">""" + mblval("d", "checkbox", [("El", "El", False), ("Laddhybrid", "Laddhybrid", False), ("Hybrid", "Hybrid", False), ("Bensin", "Bensin", False), ("Diesel", "Diesel", False)]) + """</div>
        <p class="mblhjalp">Kan du ladda hemma?</p><div class="mblchips">""" + mblval("ladd", "radio", [("ja", "Ja", False), ("nej", "Nej", False), ("vet", "Vet inte än", True)]) + """</div></fieldset>
      <fieldset><legend>7. Måste bilen ha något särskilt? <small>Valfritt</small></legend><div class="mblchips">""" + mblval("mast", "checkbox", [("dragkrok", "Dragkrok", False), ("fyrhjulsdrift", "Fyrhjulsdrift", False), ("automat", "Automatlåda", False), ("isofix", "Plats för barnstolar", False), ("rackvidd", "Lång räckvidd (elbil)", False)]) + """</div></fieldset>
      <fieldset><legend>8. Har du en bil i tankarna? <small>Valfritt</small></legend>
        <input type="text" name="bil" list="lhmodeller" placeholder="t.ex. Kia EV3 – vi tar med den och jämför" aria-label="Bil du vill kolla på"><datalist id="lhmodeller">""" + "".join(f'<option value="{html.escape(m)}">' for m in LH_MODELLER) + """</datalist></fieldset>
      <fieldset><legend>9. Var bor du och när behöver du bilen?</legend>
        <div class="lhrad"><label class="lhfalt"><span>Län</span><select name="lan" required><option value="">Välj län</option>""" + "".join(f'<option value="{l}">{l}</option>' for l in MBLLAN) + """</select></label>
        <label class="lhfalt"><span>Ort <small>(valfritt)</small></span><input type="text" name="ort" maxlength="60" autocomplete="address-level2"></label></div>
        <div class="mblchips">""" + mblval("nar", "radio", [("snarast", "Så snart som möjligt", False), ("3man", "Inom 3 månader", True), ("ingen", "Spelar ingen roll", False)]) + """</div></fieldset>
      <fieldset><legend>10. Något mer vi ska veta? <small>Valfritt</small></legend>
        <textarea name="ovrigt" rows="3" maxlength="1500" placeholder="t.ex. vill ha värmepump, kör mycket på vintervägar, nuvarande avtal går ut i mars"></textarea></fieldset>
      <fieldset><legend>Dina uppgifter</legend>
        <div class="lhrad"><label class="lhfalt"><span>Namn</span><input type="text" name="namn" maxlength="80" autocomplete="name" required></label>
        <label class="lhfalt"><span>E-post</span><input type="email" name="epost" maxlength="120" autocomplete="email" required></label>
        <label class="lhfalt"><span>Telefon <small>(valfritt, för Premium)</small></span><input type="tel" name="telefon" maxlength="30" autocomplete="tel"></label></div>
        <label class="bevkryss"><input type="checkbox" name="samtycke" value="1" required> <span>Jag vill att Jämföra Privatleasing tar fram alternativ åt mig och har läst <a href="integritetspolicy.html#leasinghjalp">hur mina uppgifter används</a>. Vi lämnar aldrig ut ditt namn eller dina kontaktuppgifter till en handlare utan att fråga dig först.</span></label>
      </fieldset>
      <button type="submit" class="cta mblknapp">Skicka – vi hör av oss</button>
      <p class="bevsvar" role="status" hidden></p>
    </form>
    <section class="info alla" id="villkor-leasinghjalp"><h2>Så fungerar det</h2>
      <details><summary>Vad händer när jag har skickat formuläret?</summary><p>Du får en bekräftelse på mejl direkt. Vi går igenom alla erbjudanden som passar dina behov, kontrollerar dem hos säljarna och – med Premium – ber handlarna om skriftliga offerter. Rapporten med tre alternativ kommer på mejl inom 72 timmar (Bas) eller 48 timmar (Premium), räknat på vardagar.</p></details>
      <details><summary>Får handlarna mina uppgifter?</summary><p>Nej, inte utan att du säger ja. När vi frågar handlarna beskriver vi bara bilen, körsträckan och området. Vill du gå vidare med ett alternativ kontaktar du säljaren själv, eller ber oss presentera dig.</p></details>
      <details><summary>Är jag bunden till något?</summary><p>Nej. Rapporten är ett underlag. Du tecknar ett eventuellt avtal direkt med säljaren eller leasingbolaget, och inget är bindande förrän du själv har signerat. Vi ger information och jämförelser – inte juridisk eller ekonomisk rådgivning.</p></details>
      <details><summary>Vad kostar det?</summary><p>Under pilotperioden är tjänsten gratis. Efter piloten kostar Bas 295 kr och Premium 995 kr, och priset står alltid tydligt innan du beställer.</p></details>
    </section>
  </main>""",
    aktiv="", sida_typ="leasinghjalp", ld=[brod_ld(("leasinghjalp.html", "Leasinghjälp"))])

# ---------- Räkna: hela kostnaden + leasa eller köpa ----------
def falt(id_, text, hjalp="", varde="", ph=""):
    return f'<div><label for="{id_}">{text}{f" <small>{hjalp}</small>" if hjalp else ""}</label><input id="{id_}" type="number" inputmode="numeric" min="0" value="{varde}" placeholder="{ph}"></div>'

sidor["mina-sidor.html"] = sida(
    "mina-sidor.html",
    "Mina sidor – sparade bilar och kontakter | Jämföra Privatleasing",
    "Spara bilar, kontakta säljare och se vilka du har kontaktat. Logga in med en länk till din e-post – inget lösenord.",
    sidhuvud("Mina sidor", "Spara bilar och håll koll på vilka säljare du har kontaktat. Du loggar in med en länk till din e-post – inget lösenord.", brod((None, "Mina sidor")))
    + """
  <main class="wrap" style="padding: 0 16px;"><div id="minasidor" class="minasidor"><p>Laddar…</p></div></main>""",
    aktiv="mina-sidor.html", sida_typ="minasidor")
sidor["leasinghjalp.html"] = sidor["leasinghjalp.html"].replace('<meta name="robots" content="index, follow">', '<meta name="robots" content="noindex, nofollow">')
sidor["mina-sidor.html"] = sidor["mina-sidor.html"].replace('<meta name="robots" content="index, follow">', '<meta name="robots" content="noindex, follow">')

sidor["rakna.html"] = sida(
    "rakna.html",
    "Leasa eller köpa bil? Räkna på hela kostnaden för privatleasing",
    "Två kalkylatorer: vad leasingen kostar på riktigt med försäkring, vinterhjul, skatt och övermil – och om det blir billigare att leasa eller köpa bilen.",
    sidhuvud("Leasa eller köpa bil – räkna på hela kostnaden", "Annonspriset är aldrig hela kostnaden. Här räknar du ut vad bilen kostar dig på riktigt – och om det lönar sig att köpa i stället.", brod((None, "Räkna")))
    + f"""
  <main class="wrap raknasida" style="padding: 0 16px;" id="rakna">
    <section class="raknare" id="hela">
      <h2>1. Vad kostar leasingen på riktigt?</h2>
      <p><span class="raknabil"></span>Fyll i siffrorna från erbjudandet och dina egna kostnader. Tomma fält räknas som 0 kr.</p>
      <div class="rform">
        {falt("rLeasing", "Månadshyra, kr", ph="t.ex. 3 995")}
        {falt("rStart", "Betalas vid start, kr", "insats, förhöjd hyra, uppläggning")}
        {falt("rFors", "Försäkring, kr/mån", "om den inte ingår")}
        {falt("rHjul", "Vinterhjul, kr", "engångskostnad om de inte ingår")}
        {falt("rSkatt", "Fordonsskatt, kr/år", "om den inte ingår")}
        {falt("rIngar", "Mil per år som ingår", varde="1000")}
        {falt("rKor", "Mil per år du kör", varde="1000")}
        {falt("rOver", "Pris per övermil, kr", "står i säljarens villkor")}
      </div>
      <div class="rsvar" id="rSvar"></div>
    </section>
    <div data-annons="forsakring"></div>
    <section class="raknare" id="kopa">
      <h2>2. Leasa eller köpa?</h2>
      <p><span class="raknabil"></span>Vi jämför tre års leasing med att köpa samma bil på lån och sälja den efter tre år.</p>
      <div class="rform">
        {falt("kPris", "Bilens pris, kr", ph="t.ex. 450 000")}
        {falt("kInsats", "Din kontantinsats, kr", "resten lånas")}
        {falt("kRanta", "Ränta på billånet, %", "exempel – skriv din egen", varde="6")}
        {falt("kRest", "Bilens värde efter 3 år, % av priset", "exempel – ingen vet säkert", varde="55")}
        {falt("kService", "Service, kr/år", "ingår ofta i leasing")}
        {falt("kLeasing", "Leasingens månadshyra, kr", ph="t.ex. 4 995")}
        {falt("kStart", "Leasing: betalas vid start, kr")}
      </div>
      <div class="rsvar" id="kSvar"></div>
    </section>
    <div data-annons="dack"></div>
    {CHECKLISTA}
  </main>""",
    aktiv="rakna.html", sida_typ="rakna", ld=[brod_ld(("rakna.html", "Räkna"))])

# ---------- Bilförsäkring vid privatleasing ----------
KF = "https://www.konsumenternas.se"   # Konsumenternas (oberoende vägledning) – sidorna nedan lästa 22 dec 2026
_fing = sum(1 for b in BILAR if b["forsakring"])
FORS_FR = [
    ("Ingår försäkring i privatleasing?", f"Ibland, men oftast inte. Av de {kr(len(BILAR))[:-3]} erbjudanden vi jämför just nu har {_fing} en försäkring i priset. När det är så står det på erbjudandet. Kontrollera alltid vad ditt eget avtal säger."),
    ("Behöver jag helförsäkring när jag privatleasar?", "En helförsäkring är en halvförsäkring plus vagnskadeförsäkring. Nya bilar har nästan alltid tre års vagnskadegaranti, och då räcker det normalt med en halvförsäkring. Leasingavtalet kan ställa egna krav, så läs det först."),
    ("Vad är skillnaden mellan trafik-, halv- och helförsäkring?", "Trafikförsäkringen är obligatorisk. Den ersätter personskador och skador på andras egendom, men inte skador på bilen du kör. Halvförsäkringen lägger till bland annat stöld, brand, glas, maskinskada, räddning och rättsskydd. Helförsäkringen lägger till vagnskada, till exempel om du krockar eller kör av vägen."),
    ("Vem ska teckna försäkringen på en leasad bil?", "Ingår den inte i avtalet är det du som väljer och tecknar den. Leasingbolaget äger bilen och du är brukare. Säg därför till försäkringsbolaget att bilen är leasad och vem som kör den mest. Fel uppgifter kan göra att du inte får ersättning."),
    ("Måste jag ta försäkringen som handlaren erbjuder?", "Bara om den är ett krav i just det erbjudandet. Då räknar vi in den i den faktiska kostnaden. Annars kan du jämföra med andra bolag och välja själv, så länge försäkringen uppfyller leasingavtalets krav."),
    ("Behöver jag leasingskydd eller självriskförsäkring?", "Det är tilläggsförsäkringar. Fråga om de är frivilliga, läs vad de ersätter och vad de inte ersätter, och jämför priset med vad du får."),
]
sidor["bilforsakring-privatleasing.html"] = sida(
    "bilforsakring-privatleasing.html",
    "Bilförsäkring vid privatleasing – vad krävs och vad ingår?",
    "Ingår försäkring i privatleasing? Räcker halvförsäkring? Så fungerar vagnskadegarantin, vad du ska fråga säljaren och hur du jämför försäkringar till en leasad bil.",
    sidhuvud("Bilförsäkring vid privatleasing", "Försäkringen ingår oftast inte i månadspriset. Här är vad du behöver veta innan du skriver på.", brod((None, "Bilförsäkring vid privatleasing")))
    + f"""
  <main class="wrap textsida" style="padding: 0 16px;">
    <h2>Det viktigaste i korthet</h2>
    <ul>
      <li><b>Försäkringen ingår oftast inte.</b> Kontrollera vad ditt avtal säger. Ingår den inte tecknar du den själv.</li>
      <li><b>Halvförsäkring räcker normalt till en ny bil</b>, eftersom nya bilar nästan alltid har tre års vagnskadegaranti.</li>
      <li><b>Garantin är inte samma sak som en försäkring.</b> Självrisken är ofta högre och tiden för att anmäla en skada kortare.</li>
      <li><b>Räkna med försäkringen när du jämför bilar.</b> På modellsidorna kan du skriva in vad din försäkring kostar, så räknas priserna om.</li>
    </ul>
    <h2>Så gör du</h2>
    <ol>
      <li><b>Läs avtalets krav.</b> Fråga säljaren om försäkring ingår, vilken nivå som krävs och vilken högsta självrisk du får ha.</li>
      <li><b>Fråga om vagnskadegarantin.</b> Vilket bolag sköter den, hur hög är självrisken och hur snabbt måste en skada anmälas?</li>
      <li><b>Ta reda på priset innan du skriver på.</b> Försäkringen kan kosta olika mycket för olika bilar. Be om pris på just den bil du tänker leasa.</li>
      <li><b>Jämför innehållet, inte bara priset.</b> Titta på självrisk, vad som gäller för hyrbil och vägassistans, och vad som inte ersätts. Konsumenternas har en <a href="{KF}/forsakringar/fordonsforsakringar/bilforsakringar/" target="_blank" rel="noopener">oberoende jämförelse av bilförsäkringar</a>.</li>
      <li><b>Se till att försäkringen gäller från dagen du hämtar bilen.</b> Trafikförsäkringen är obligatorisk.</li>
    </ol>
    <div data-annons="forsakring"></div>
    <h2>Vad täcker vad?</h2>
    <div class="svrull"><table class="topptab">
      <thead><tr><th>Skada</th><th>Trafik</th><th>Halv</th><th>Hel</th></tr></thead>
      <tbody>
        <tr><td>Personskador och andras egendom</td><td>Ja</td><td>Ja</td><td>Ja</td></tr>
        <tr><td>Stöld, brand och glas</td><td>Nej</td><td>Ja</td><td>Ja</td></tr>
        <tr><td>Maskinskada, räddning och rättsskydd</td><td>Nej</td><td>Oftast</td><td>Oftast</td></tr>
        <tr><td>Skador på bilen när du krockar</td><td>Nej</td><td>Nej*</td><td>Ja</td></tr>
      </tbody>
    </table></div>
    <p>* Har bilen vagnskadegaranti är det den som ersätter. Vad som ingår skiljer sig mellan bolagen, så läs villkoren.</p>
    <h2>Vagnskadegarantin: det här missar många</h2>
    <ul>
      <li><b>Den gäller normalt i tre år</b> från bilens första registrering, inte från dagen då ditt avtal börjar. Är bilen redan registrerad, till exempel en demobil, kan garantin ta slut före leasingen. Då behöver du vagnskadeförsäkring för tiden som är kvar.</li>
      <li><b>Självrisken är högre</b> än i en vanlig vagnskadeförsäkring, och moms tillkommer på den.</li>
      <li><b>Anmäl skador direkt.</b> Tiden är ofta kort, ibland bara 30 dagar från skadan.</li>
      <li><b>Den finns bara på bilar som säljs i Sverige.</b> Importerade bilar omfattas inte. Ska du köra utomlands, läs i villkoren vad som gäller där.</li>
    </ul>
    <h2>Frågor och svar</h2>
""" + "".join(f"    <details><summary>{html.escape(q)}</summary><p>{html.escape(a)}</p></details>\n" for q, a in FORS_FR) + f"""
    <p style="color:var(--t-dampad);font-size:14px">Källor: Konsumenternas om <a href="{KF}/konsumentstod/fragor--svar/forsakringar/bilforsakringar/ovrigt/forsakring-vid-leasing/" target="_blank" rel="noopener">försäkring vid leasing</a>, <a href="{KF}/forsakringar/fordonsforsakringar/bilforsakringar/tillagg-och-garantier/" target="_blank" rel="noopener">vagnskadegaranti och tillägg</a>, <a href="{KF}/forsakringar/fordonsforsakringar/bilforsakringar/valja-bilforsakring/" target="_blank" rel="noopener">att välja bilförsäkring</a> och <a href="{KF}/forsakring/fordon/om-bilforsakringar/vad-ersatts/forsakrat-intresse-vem-ager-fordonet" target="_blank" rel="noopener">vem som ska teckna försäkringen</a>. Lästa 22 december 2026. Det här är allmän information. Ditt leasingavtal och försäkringens villkor gäller.</p>
  </main>""",
    sida_typ="guide",
    ld=[brod_ld(("bilforsakring-privatleasing.html", "Bilförsäkring vid privatleasing")),
        {"@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in FORS_FR]}])

# ---------- Så jämför vi ----------
sidor["sa-jamfor-vi.html"] = sida(
    "sa-jamfor-vi.html",
    "Så jämför vi privatleasing – metod, källor och hur vi tjänar pengar | Jämföra Privatleasing",
    "Så räknar vi fram priserna, var erbjudandena kommer ifrån, vad vi inte tar med och hur Jämföra Privatleasing tjänar pengar.",
    sidhuvud("Så jämför vi", "Du ska kunna lita på siffrorna. Här står exakt hur vi räknar, var uppgifterna kommer ifrån och vad vi inte vet.", brod((None, "Så jämför vi")))
    + f"""
  <main class="wrap textsida" style="padding: 0 16px;">
    <h2>Vi räknar på hela kostnaden</h2>
    <p>Ett annonspris kan till exempel gömma en insats på 30 000 kr, en uppläggningsavgift och en aviavgift varje månad. Därför rangordnar vi efter <b>faktisk månadskostnad</b>: allt du betalar till säljaren på 36 månader – hyra, insats eller förhöjd första hyra, uppläggningsavgift, aviavgift och obligatorisk försäkring – delat på 36.</p>
    <p>Försäkring, vinterhjul, fordonsskatt och drivmedel ingår sällan i priset. När något av det ingår står det på erbjudandet. På varje modellsida kan du lägga till din egen försäkring och välja din körsträcka, så räknas priserna om.</p>
    <h2>Var erbjudandena kommer ifrån</h2>
    <p>Just nu jämför vi <b><span data-tal="erbjudanden">{heltal(ALLT['n'])}</span> erbjudanden</b> på <b><span data-tal="modeller">{ALLT['modeller']}</span> modeller</b> från <b><span data-tal="saljare">{ALLT['saljare']}</span> säljare</b>. Uppgifterna hämtas från märkenas egna sidor och från handlarnas annonser, och kontrolleras varje dag. Senaste kontroll: <span data-tal="kontroll">{KONTROLL}</span>.</p>
    <h2>Det här tar vi inte med</h2>
    <ul>
      <li><b>Företagsleasing</b> och priser utan moms.</li>
      <li><b>Billån och avbetalning</b> som annonseras som "månadskostnad".</li>
      <li><b>Begagnade bilar och korta avtal</b> i jämförelsen av nya bilar. Där jämför vi bara nya bilar på 36 månader, så att priserna går att ställa mot varandra. Begagnad privatleasing (12–36 månader) har en <a href="begagnad-privatleasing.html">egen lista</a>.</li>
      <li><b>Priser som kräver elbilspremie eller annan rabatt</b> som inte alla får.</li>
      <li><b>Samma annons flera gånger.</b> Samma bil till samma pris hos samma säljare visas bara en gång.</li>
    </ul>
    <h2>När vi inte vet</h2>
    <p>Står körsträckan inte i handlarens annons gissar vi inte. Då står det "Körsträcka: fråga handlaren", vi räknar inget pris per mil och erbjudandet kan inte bli märkt Billigast. Saknas uppgift om service står det "fråga säljaren".</p>
    <h2>Hur vi tjänar pengar</h2>
    <p>Jämföra Privatleasing är oberoende. Tjänsten är gratis för dig. Vissa länkar till säljare kan vara annonslänkar, och då står det "Annonslänk" vid knappen. Det kan också finnas rutor märkta "Annons" för sådant som hör till bilen, till exempel försäkring, laddbox eller vinterhjul. Går du vidare via en sådan länk kan vi få ersättning. Det kostar dig inget extra. <b>Ingen kan betala för att hamna högre upp.</b> Ordningen bestäms bara av priset.</p>
    <h2>Citera oss</h2>
    <p>Du får använda våra siffror om du anger källa och datum. På sidan <a href="prisandringar.html">Privatleasingindex och prisändringar</a> finns alla modeller och indexet som filer att ladda ner.</p>
    <h2>Hittar du ett fel?</h2>
    <p>Kampanjer ändras ofta. Stämmer inte ett pris med säljarens sida vill vi veta det: <a href="mailto:kontakt@jamforprivatleasing.se">kontakt@jamforprivatleasing.se</a>. Det är alltid säljarens avtal som gäller.</p>
  </main>""",
    sida_typ="metod", ld=[brod_ld(("sa-jamfor-vi.html", "Så jämför vi"))])

# ---------- Ortssidor: privatleasing nära dig (ett län per sida, döpt efter största orten) ----------
for oslug, ort, lan, omrade in ORTSIDOR:
    fil = f"privatleasing-{oslug}.html"
    lokala = [b for b in BILAR if b["lokal"] and lan in b.get("lan", [])]
    if len(lokala) < 10: continue
    assert fil not in sidor, fil
    st = stats(lokala); bb = st["bast"]
    saljare = sorted({SALJARE(b): 0 for b in lokala}.keys(), key=lambda s2: -sum(1 for b in lokala if SALJARE(b) == s2))
    orter = [o for o, _ in __import__("collections").Counter(b["ort"] for b in lokala if b["ort"]).most_common(8)]
    topp = sorted({b["mkey"]: b for b in sorted(kanda(lokala), key=lambda b: -b["eff"])}.values(), key=lambda b: b["eff"])[:10]
    svar = (f'<b>{st["n"]} lokala erbjudanden</b> på {st["modeller"]} modeller från {st["saljare"]} handlare i {html.escape(omrade)}. '
            f'Billigast är <a href="privatleasing-{bb["mkey"]}.html">{html.escape(bb["marke"])} {html.escape(bb["mnamn"])}</a> för <b>{kr(bb["eff"])}/mån</b> i faktisk kostnad hos {html.escape(SALJARE(bb))}. '
            f'Märkenas rikstäckande kampanjer visas också – de hämtas hos närmaste märkeshandlare. Kontrollerat {KONTROLL}.')
    tabell = "".join(f'<tr><td>{i + 1}</td><td><a href="privatleasing-{b["mkey"]}.html">{html.escape(b["marke"])} {html.escape(b["mnamn"])}</a></td><td>{html.escape(SALJARE(b))}{", " + html.escape(b["ort"]) if b["ort"] else ""}</td><td>{kr(b["eff"])}/mån</td></tr>' for i, b in enumerate(topp))
    sidor[fil] = sida(
        fil,
        f"Privatleasing {ort} – {st['n']} erbjudanden från {kr(st['min'])}/mån ({MANAD}) | Jämföra Privatleasing",
        f"Jämför privatleasing i {omrade}: {st['n']} erbjudanden från {st['saljare']} lokala handlare, billigast {helnamn(bb['marke'], bb['mnamn'])} från {kr(st['min'])}/mån. Kontrollerat {KONTROLL}.",
        sidhuvud(f"Privatleasing i {html.escape(ort)}", f"Alla privatleasingerbjudanden hos handlare i {html.escape(omrade)} – billigast överst, med insats och angivna avgifter inräknade.",
                 brod(("alla-bilar.html", "Alla bilar"), (None, html.escape(ort))))
        + f'''
  <div class="wrap" style="padding:0 16px">
    <p class="direktsvar">{svar}</p>
    <section class="topp10"><h2>De 10 billigaste bilarna hos handlare i {html.escape(omrade)}</h2>
      <div class="svrull"><table class="topptab"><thead><tr><th>#</th><th>Bil</th><th>Handlare</th><th>Faktisk kostnad</th></tr></thead><tbody>{tabell}</tbody></table></div></section>
    <p class="ortinfo"><b>Handlare vi jämför här:</b> {html.escape(", ".join(saljare[:25]))}{" m.fl." if len(saljare) > 25 else ""}.{" <b>Orter:</b> " + html.escape(", ".join(orter)) + "." if orter else ""}</p>
    <h2 class="ortrub">Privatleasing på fler orter</h2>{ORTBLOCK}
  </div>'''
        + lista_html(f"Alla erbjudanden i {html.escape(omrade)}", ejbil=False)
        + f'\n  <div class="wrap" style="padding:0 16px">{CHECKLISTA}</div>',
        aktiv="alla-bilar.html", sida_typ="ort", forval={"lan": lan, "sort": "total"},
        ld=[brod_ld(("alla-bilar.html", "Alla bilar"), (fil, f"Privatleasing {ort}"))])

# ---------- Jämförelsesidor: "X eller Y" för bilar i samma klass och prisläge ----------
for par in FASTA_PAR:
    a, b = (stats(MOD[k]) for k in par); A, B = a["bast"], b["bast"]
    na, nb = helnamn(A["marke"], A["mnamn"]), helnamn(B["marke"], B["mnamn"])
    diff = a["min"] - b["min"]
    billig, dyr = (nb, na) if diff > 0 else (na, nb)
    slut = (f"{html.escape(na)} och {html.escape(nb)} kostar lika mycket per månad just nu." if diff == 0 else
            f"<b>{html.escape(billig)} är {kr(abs(diff))} billigare per månad</b> än {html.escape(dyr)} just nu – {kr(abs(diff) * 36)} på tre år.")
    # Olika villkor ska sägas direkt vid prisskillnaden, annars jämförs äpplen med päron
    obs = ""
    if not A["milokand"] and not B["milokand"] and A["mil"] != B["mil"]:
        obs += f" Tänk på att körsträckan skiljer: {html.escape(na)} har {milord(A)} och {html.escape(nb)} {milord(B)}."
    oklar = [html.escape(n) for n, x in ((na, A), (nb, B)) if x.get("avgokand") or x.get("insatsokand")]
    if oklar: obs += f" {'Annonserna' if len(oklar) > 1 else 'Annonsen'} för {' och '.join(oklar)} saknar uppgift om insats eller avgifter, så priset kan bli högre."
    def cell(x, y, f, lagre=True):
        vx, vy = f(x), f(y)
        return "".join(f'<td class="{"bast" if (v is not None and o is not None and v != o and ((v < o) == lagre)) else ""}">{t}</td>' for v, o, t in ((vx[0], vy[0], vx[1]), (vy[0], vx[0], vy[1])))
    def mil(s2): return (None, "Fråga handlaren") if s2["bast"]["milokand"] else (s2["bast"]["mil"], f'{s2["bast"]["mil"]:,} mil/år'.replace(",", " "))
    def vidstart(s2):   # säger annonsen inget om avgifter eller insats får det inte stå 0 kr
        x = s2["bast"]; summa = x["start"] + x["forhojd"]
        if x.get("insatsokand"): return (None, "Fråga handlaren")
        if x.get("avgokand"): return (None, (kr(summa) + " i insats" if summa else "Ingen insats") + "<br><small>avgifter: fråga handlaren</small>")
        return (summa, kr(summa))
    rader = [("Faktisk kostnad per månad", cell(a, b, lambda s2: (s2["min"], f"<b>{kr(s2['min'])}</b>"))),
             ("Månadshyra med aviavgift", cell(a, b, lambda s2: (None, kr(s2["bast"]["m"])))),
             ("Betalas vid start", cell(a, b, vidstart)),
             ("Totalt på 36 månader", cell(a, b, lambda s2: (s2["bast"]["total"], kr(s2["bast"]["total"])))),
             ("Körsträcka som ingår", cell(a, b, mil, lagre=False)),
             ("Drivmedel", cell(a, b, lambda s2: (None, html.escape(s2["bast"]["drivmedel"])))),
             ("Service", cell(a, b, lambda s2: (None, "Ingår" if s2["bast"]["service"] else "Ingår inte" if s2["bast"]["service"] is False else "Fråga säljaren"))),
             ("Billigaste säljare", cell(a, b, lambda s2: (None, html.escape(SALJARE(s2["bast"]))))),
             ("Dyraste erbjudandet", cell(a, b, lambda s2: (None, kr(s2["max"]) + "/mån"))),
             ("Erbjudanden hos oss", cell(a, b, lambda s2: (s2["n"], f'{s2["n"]} st från {s2["saljare"]} säljare'), lagre=False))]
    huvud = "".join(f'<th scope="col"><a href="privatleasing-{k}.html">{f"""<img src="bilder/{s2["bast"]["foto"]}-480.webp" alt="{html.escape(n)}" width="480" height="360" loading="lazy">""" if s2["bast"]["foto"] else ""}<span>{html.escape(s2["bast"]["marke"])}</span><b>{html.escape(s2["bast"]["mnamn"])}</b></a></th>' for k, s2, n in ((par[0], a, na), (par[1], b, nb)))
    fil = parfil(par)
    andra = [p for p in FASTA_PAR if p != par and set(p) & set(par)] + [p for p in FASTA_PAR if not set(p) & set(par)][:4]
    sidor[fil] = sida(
        fil,
        f"{na} eller {nb}? Privatleasing jämförd ({MANAD}) | Jämföra Privatleasing",
        f"{na} från {kr(a['min'])}/mån eller {nb} från {kr(b['min'])}/mån? " + ("Körsträckan skiljer mellan erbjudandena. " if A["mil"] != B["mil"] else f"{billig} är {kr(abs(diff))} billigare per månad just nu. " if diff else "De kostar lika mycket just nu. ") + f"Jämför avgifter och körsträcka. Kontrollerat {KONTROLL}.",
        sidhuvud(f"{html.escape(na)} eller {html.escape(nb)}?", "Vilken är billigast att privatleasa just nu? Vi ställer det billigaste erbjudandet på varje bil bredvid varandra.",
                 brod(("jamfor-bilar.html", "Jämför bilar"), (None, f"{html.escape(A['mnamn'])} eller {html.escape(B['mnamn'])}")))
        + f'''
  <main class="wrap" style="padding: 0 16px;">
    <p class="direktsvar">{slut}{obs} Vi jämför det billigaste erbjudandet med känd körsträcka på varje modell, med insats och angivna avgifter inräknade. Kontrollerat {KONTROLL}.</p>
    <div class="svrull"><table class="svtab par"><thead><tr><td></td>{huvud}</tr></thead><tbody>
      {"".join(f'<tr><th scope="row">{r}</th>{c}</tr>' for r, c in rader)}
      <tr><th scope="row"></th><td><a class="cta" href="privatleasing-{par[0]}.html">Se erbjudanden</a></td><td><a class="cta" href="privatleasing-{par[1]}.html">Se erbjudanden</a></td></tr>
    </tbody></table></div>
    <p class="jmffot">Grönt = bäst i raden. Priset säger inte allt: jämför också utrustning, räckvidd och bagage hos tillverkaren, och provkör båda. <a href="jamfor-bilar.html?m={par[0]},{par[1]}">Lägg till fler bilar i jämförelsen →</a></p>
    {('<h2 class="ortrub">Fler jämförelser</h2><div class="katlankar">' + "".join(f'<a href="{parfil(p)}">{html.escape(MOD[p[0]][0]["mnamn"])} eller {html.escape(MOD[p[1]][0]["mnamn"])}</a>' for p in andra) + "</div>") if andra else ""}
    {CHECKLISTA}
  </main>''',
        aktiv="jamfor-bilar.html", sida_typ="par", ld=[brod_ld(("jamfor-bilar.html", "Jämför bilar"), (fil, f"{na} eller {nb}"))])

# ---------- En sida per modell: jämför handlare ----------
def lista_ord(n, en, fl):
    return f"{n} {en if n == 1 else fl}"

_MANNAMN = ["januari", "februari", "mars", "april", "maj", "juni", "juli", "augusti", "september", "oktober", "november", "december"]
_FHIST = json.loads((HIT / "prishistorik.json").read_text(encoding="utf-8"))

for key, lst in sorted(MOD.items()):
    fil = f"privatleasing-{key}.html"
    assert fil not in sidor, fil
    st = stats(lst); bb = st["bast"]
    marke, namn = bb["marke"], bb["mnamn"]
    hnamn = helnamn(marke, namn); hel = html.escape(hnamn)
    mfil = f"privatleasing-{slug(marke)}.html"
    erb = lista_ord(st["n"], "erbjudande", "erbjudanden")
    driv = sorted({b["drivmedel"] for b in lst})
    okanda = sum(1 for b in lst if b["milokand"])
    # Direkt svar – står i sidans HTML så att det går att läsa utan JavaScript
    # Första meningen svarar rakt på "vad kostar billigaste privatleasingen av X just nu?" – så att AI-tjänster och Google kan citera den direkt
    bbmil = "körsträcka enligt handlaren" if bb["milokand"] else f"""{bb["mil"]:,}""".replace(",", " ") + " mil/år"
    avgtext = "annonsen anger inga avgifter, fråga handlaren" if bb.get("avgokand") else "avgifterna inräknade"
    villk = "annonsen anger varken insats eller avgifter, fråga handlaren" if bb.get("insatsokand") and bb.get("avgokand") else f"{insatsord(bb)}, {avgtext}"
    # Lägsta pris per utförande. Bara erbjudanden med känd körsträcka, precis som från-priset.
    utf = {}
    for b in sorted((b for b in lst if not b["milokand"]), key=lambda b: (b["eff"], b["manad"])): utf.setdefault((b["modell"], b["drivmedel"]), []).append(b)
    utftab = ""
    if len(utf) > 1:
        fleradriv = len({d for _, d in utf}) > 1
        def utfnamn(mod, d):
            kort = mod[len(namn):].strip() if mod.lower().startswith(namn.lower()) else mod
            return html.escape(kort or "Utförande ej angivet") + (f"<br><small>{html.escape(d)}</small>" if fleradriv else "")
        def utfvillkor(b):
            fraga = " och ".join(x for x, ok in (("insats", b.get("insatsokand")), ("avgifter", b.get("avgokand"))) if ok)
            return [milord(b)] + ([] if b.get("insatsokand") else [insatsord(b)]) + ([f"fråga om {fraga}"] if fraga else [])
        # De 12 billigaste, men "ej angivet" sist. Villkor som är lika på alla rader står en gång under tabellen.
        rader12 = sorted(list(utf.items())[:12], key=lambda x: utfnamn(*x[0]).startswith("Utförande ej"))
        lika_v = [x for x in utfvillkor(rader12[0][1][0]) if all(x in utfvillkor(v[0]) for _, v in rader12)]
        def utfrest(b):
            t = ", ".join(x for x in utfvillkor(b) if x not in lika_v); return f"<br><small>{t}</small>" if t else ""
        utfrad = "".join(f'<tr><td>{utfnamn(*k)}<br><small>{lista_ord(len(v), "erbjudande", "erbjudanden")}</small></td><td>{html.escape(SALJARE(v[0]))}{utfrest(v[0])}</td><td>{_nb(kr(v[0]["eff"]))}/mån</td></tr>' for k, v in rader12)
        utfnot = f'<p class="utfnot">Gäller alla rader: {", ".join(lika_v)}.</p>' if lika_v else ""
        utftab = (f'<section class="topp10 utftab"><h2>{hel}: lägsta pris per utförande</h2><div class="svrull"><table class="topptab utannr"><thead><tr><th>Utförande</th><th>Billigast hos</th><th>Faktisk kostnad</th></tr></thead><tbody>{utfrad}</tbody></table></div>{utfnot}'
                  + (f'<p>De 12 billigaste av {len(utf)} utföranden. Alla finns i listan ovan.</p>' if len(utf) > 12 else "") + "</section>")
    svar = f'Billigaste privatleasingen av {hel} just nu: <b>{kr(st["min"])}/mån</b> hos {html.escape(SALJARE(bb))} (36 mån, {bbmil}, {villk}).'
    # Annonspriset (det säljaren skriver) bredvid faktisk kostnad – andra sajter visar bara annonspriset
    kand = kanda(lst); ab = min(kand, key=lambda b: (b["manad"], b["eff"]))
    annons_min = ab["manad"]
    if annons_min < st["min"] - 50:
        varfor = " och ".join(x for x in (("insats " + kr(ab["forhojd"])) if ab["forhojd"] else "", "avgifter" if (ab["start"] or ab["adm"]) else "") if x) or "avgifter"
        nb = lambda t: t.replace(" ", "\u00a0")   # så att "20 000 kr" inte bryts mitt i talet
        svar += f' Lägsta annonspris är {nb(kr(annons_min))}/mån hos {html.escape(SALJARE(ab))}, men med {nb(varfor)} blir det {nb(kr(ab["eff"]))}/mån.'
    if st["n"] == 1:
        svar += ' Det är det enda erbjudandet på modellen just nu.'
    else:
        svar += (f' Vi jämför <b>{erb}</b> från {lista_ord(st["saljare"], "säljare", "säljare")}.' + ("" if not utftab else " Priset skiljer mellan utföranden – jämför samma utförande i tabellen." if len({v[0]["eff"] for v in utf.values()}) > 1 else " Lägsta priset är detsamma för alla utföranden i tabellen."))
    svar += f' Kontrollerat {ai_tid()}.'
    rutor = (f'<div class="jmfstats"><div><small>Lägst</small><b>{kr(st["min"])}</b></div><div><small>Erbjudanden</small><b>{st["n"]}</b></div>'
             f'<div><small>Säljare</small><b>{st["saljare"]}</b></div></div>') if st["n"] > 1 else ""
    # Samma mått som rubriken: faktisk kostnad (förut visades hyra + aviavgift). Likadana erbjudanden slås ihop till en rad.
    _rader = {}
    for b in sorted(lst, key=lambda b: (b["milokand"], b["eff"])):
        _ort = f', {html.escape(b["ort"])}' if b["ort"] and b["ort"].lower() not in SALJARE(b).lower() else ""
        _rad = (f'<b>{kr(b["eff"])}/mån</b> – {html.escape(helnamn(b["marke"], b["modell"]))}, {html.escape(SALJARE(b))}{_ort} · '
                + ("körsträcka: fråga handlaren" if b["milokand"] else f'{b["mil"]:,} mil/år'.replace(",", " ")) + f" · {insatsord(b)}"
                + (f' · månadshyra {kr(b["manad"])}' if b["manad"] != b["eff"] else ""))
        _rader[_rad] = _rader.get(_rad, 0) + 1
    statisk = "".join(f'<li>{t}{f" · {n} likadana erbjudanden" if n > 1 else ""}</li>' for t, n in _rader.items())
    # Vanliga frågor om modellen – svaren bygger bara på datan ovan
    _oc = {}
    for b in lst:
        if b["ort"] and "," not in b["ort"] and len(b["ort"]) < 25: _oc[b["ort"]] = _oc.get(b["ort"], 0) + 1
    _orter = sorted(_oc, key=lambda o: (-_oc[o], o))[:6]
    fr = [(f"Vad kostar det att leasa {hnamn} privat?",
           f"Det billigaste erbjudandet just nu kostar {kr(st['min'])} per månad i faktisk kostnad på 36 månader, hos {SALJARE(bb)}. "
           + (("Insatsen är inräknad. " if bb["forhojd"] else "Annonsen säger inte om någon insats tillkommer. " if bb.get("insatsokand") else "Erbjudandet har ingen insats. ") + "Handlarens annons anger inga uppläggnings- eller aviavgifter, så fråga handlaren om sådana tillkommer." if bb.get("avgokand") else "Då är alla avgifter som säljaren anger inräknade" + (", liksom insatsen." if bb["forhojd"] else ". Erbjudandet har ingen insats." if not bb.get("insatsokand") else ". Annonsen säger inte om någon insats tillkommer."))
           + (f" Det dyraste av de {st['n']} erbjudandena kostar {kr(st['max'])} per månad." if st["n"] > 1 else "")),
          (f"Vad ingår när jag leasar {hnamn}?",
           ("Service ingår i " + ("alla" if all(b["service"] for b in lst) else "en del av") + " erbjudandena här. " if any(b["service"] for b in lst) else "")
           + "Försäkring, vinterhjul och fordonsskatt tillkommer oftast. " + ("Fordonsskatten för en elbil är 360 kr per år, alltså 30 kr per månad, enligt Transportstyrelsen. " if all(b["drivmedel"] == "El" for b in lst) else "") + "På varje erbjudande står vad som ingår, och under \"Hela kostnaden och villkor\" ser du alla avgifter."),
          (f"Var kan jag leasa {hnamn}?",
           (f"Annonserna anger bland annat {', '.join(_orter[:-1]) + ' och ' + _orter[-1] if len(_orter) > 1 else _orter[0]}. " if _orter else "")
           + ("Märkets egna erbjudanden gäller i hela Sverige och hämtas hos närmaste märkeshandlare. " if any(not b["lokal"] for b in lst) else "")
           + "Handlarnas bilar hämtas normalt hos handlaren. Står ingen ort på erbjudandet, fråga var bilen hämtas.")]
    _utan = [b for b in lst if not b["forhojd"] and not b.get("insatsokand")]
    if billigast(_utan):
        _bu = min((b for b in _utan if not b["milokand"]), key=lambda b: (b["eff"], b["manad"]))
        fr.insert(1, (f"Kan man leasa {hnamn} utan insats?",
            ("Ja, det enda erbjudandet just nu har ingen insats." if len(lst) == 1 else f"Ja, {'båda erbjudandena' if len(lst) == 2 else f'alla {len(lst)} erbjudanden'} är utan insats." if len(_utan) == len(lst) else f"Ja, {len(_utan)} av {len(lst)} erbjudanden har ingen insats. Billigast av dem är {kr(_bu['eff'])} per månad hos {SALJARE(_bu)}.")))
    elif all(b["forhojd"] for b in lst):
        fr.insert(1, (f"Kan man leasa {hnamn} utan insats?", "Inte just nu. Alla erbjudanden vi hittar har en insats eller förhöjd första hyra. Den är inräknad i den faktiska kostnaden."))
    for _mil in (1500, 2000):
        _p = [(pris_med_mil(b, _mil), b) for b in lst]; _p = sorted((x for x in _p if x[0] is not None), key=lambda x: x[0])
        if _p and not (bb["mil"] >= _mil and not bb["milokand"]):
            _mt = f"{_mil:,}".replace(",", " ")
            fr.insert(2 if _mil == 2000 and "1 500 mil" in fr[1][0] else 1, (f"Vad kostar {hnamn} med {_mt} mil per år?",
                f"Från {kr(_p[0][0])} per månad hos {SALJARE(_p[0][1])}, i faktisk kostnad på 36 månader. Det bygger på säljarens eget pris för minst {_mt} mil per år."))
    _h = [x for x in _FHIST.get(key, []) if x[0] >= "2026-12-22" and (ai_kdatum() - datetime.date.fromisoformat(x[0])).days >= 21]
    if _h:
        _f = _h[-1]; _dat = datetime.date.fromisoformat(_f[0]); _skill = st["min"] - _f[1]
        fr.append((f"Har priset på {hnamn} ändrats?",
            f"Den {_dat.day} {_MANNAMN[_dat.month - 1]} kostade det billigaste erbjudandet {kr(_f[1])} per månad. " + ("Det är samma pris som nu." if abs(_skill) < 1 else f"Nu är det {kr(st['min'])}, alltså {kr(abs(_skill))} {'mer' if _skill > 0 else 'mindre'}.") + " Priset kan ändras både när en säljare byter pris och när ett erbjudande tillkommer eller försvinner."))
    if okanda:
        fr.append(("Varför står det \"fråga handlaren\" vid körsträckan?",
                   "Handlarens annons anger inte hur många mil per år som ingår. Vi gissar inte, så de erbjudandena får inget pris per mil och kan inte bli märkta Billigast."))
    faqhtml = '<section class="info alla modellfaq"><h2>Frågor om ' + hel + '</h2>' + "".join(f"<details><summary>{_taltext(q)}</summary><p>{_taltext(a)}</p></details>" for q, a in fr) + "</section>"
    faqld = {"@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in fr]}
    # Andra modeller: samma märke + liknande bilar (samma karosstyp, närmast i pris)
    def kortlank(k):
        s2 = stats(MOD[k]); b2 = s2["bast"]
        return f'<a href="privatleasing-{k}.html"><b>{html.escape(helnamn(b2["marke"], b2["mnamn"]))}</b><small>från {kr(s2["min"])}/mån</small></a>'
    samma = [k for k in sorted(MOD) if k != key and MOD[k][0]["marke"] == marke][:8]
    kar = KAROSS_AV.get(key)
    lika = sorted((k for k in MOD if k != key and MOD[k][0]["marke"] != marke and kar and KAROSS_AV.get(k) == kar), key=lambda k: abs(stats(MOD[k])["min"] - st["min"]))[:6]
    relaterat = ""
    if JMFMED.get(key):
        relaterat += '<section class="block"><div class="wrap"><h2>Jämför ' + hel + ' med</h2><div class="katlankar">' + "".join(
            f'<a href="{parlank(p)}">{html.escape(helnamn(MOD[p[0] if p[1] == key else p[1]][0]["marke"], MOD[p[0] if p[1] == key else p[1]][0]["mnamn"]))}</a>' for p in JMFMED[key][:6]) + "</div></div></section>"
    if lika:
        relaterat += f'<section class="block"><div class="wrap"><h2>Liknande bilar i samma prisklass</h2><div class="markegrid">{"".join(kortlank(k) for k in lika)}</div></div></section>'
    if samma:
        relaterat += f'<section class="block ljus"><div class="wrap"><h2>Fler modeller från {html.escape(marke)}</h2><div class="markegrid">{"".join(kortlank(k) for k in samma)}</div></div></section>'
    sidor[fil] = sida(
        fil,
        next((t for t in (f"Privatleasing {hnamn} från {kr(st['min'])}/mån ({x})" for x in (MANAD, _MAN_KORT)) if len(t) <= 62), f"Privatleasing {hnamn} från {kr(st['min'])}/mån"),
        f"Leasa {hnamn} privat från {kr(st['min'])}/mån hos {SALJARE(bb)}{'' if bb['milokand'] else f' (36 mån, {bbmil}, {insatsord(bb)})'}. " + (f"Jämför {erb} från {lista_ord(st['saljare'], 'säljare', 'säljare')}." if st['n'] > 1 else "Se hela kostnaden och liknande bilar.") + f" Kontrollerat {KONTROLL}.",
        modellhuvud(hel, marke, namn, mfil, st, bb)
        + f"""
  <main class="wrap jmfsida" style="padding: 0 16px;">
    {MINAVAL}
    <section id="jamfor"><h2 class="jmfrub">{erb} på {hel}</h2><ol class="jmfstatisk">{statisk}</ol></section>
    <section class="kortom"><h2>Vad kostar {hel} att leasa?</h2><p class="direktsvar">{svar}</p></section>
    {utftab}
    <section class="bevaka" id="bevaka">
      <h2>Bevaka priset på {hel}</h2>
      <p>Få ett mejl när det billigaste erbjudandet blir lägre än i dag. Gratis, och du avslutar när du vill.</p>
      <form id="bevakaform" data-mkey="{key}" data-namn="{hel}" novalidate>
        <input type="text" name="webbplats" tabindex="-1" autocomplete="off" class="honung" aria-hidden="true" aria-label="Lämna tomt">
        <div class="bevrad"><input type="email" name="epost" required placeholder="din@epost.se" aria-label="Din e-postadress" autocomplete="email"><button type="submit" class="cta">Bevaka priset</button></div>
        <label class="bevkryss"><input type="checkbox" name="samtycke" value="1" required> <span>Ja, mejla mig när priset på {hel} sänks. Jag har läst <a href="integritetspolicy.html#bevakning">hur min e-postadress används</a>.</span></label>
        <p class="bevsvar" role="status" hidden></p>
      </form>
    </section>
    <p class="jmfmer"><a href="{mfil}">Alla {html.escape(marke)}-erbjudanden →</a> · <a href="alla-bilar.html">Jämför alla bilar →</a> · <a href="sa-jamfor-vi.html">Så jämför vi →</a></p>
    {CHECKLISTA}
    {faqhtml}
    {VILLKOR}
  </main>""" + relaterat,
        aktiv="marken.html", sida_typ="modell", marke=marke, modell=key,
        ld=[brod_ld(("marken.html", "Märken"), (mfil, f"Privatleasing {marke}"), (fil, hnamn)), faqld, ai_produkt_ld(fil, lst, st)], bild=bb["foto"] or "")

# ---------- Prishistorik: lägsta faktiska månadskostnad per modell och kontrolldag ----------
# Källbyte: från den här dagen kommer handlarnas priser direkt från dem själva. Priser före och efter går inte att jämföra,
# så prisändringar räknas bara inom samma källa och indexet fortsätter från gårdagens nivå.
KALLBYTE = "2026-12-22"
# kalla/prishistorik.json fylls på vid varje bygge med dagens värde (datum = KONTROLL i app.js). Ändra aldrig filen för hand.
_km = {"jan": 1, "feb": 2, "mar": 3, "mars": 3, "apr": 4, "maj": 5, "jun": 6, "juni": 6, "jul": 7, "juli": 7, "aug": 8, "sep": 9, "sept": 9, "okt": 10, "nov": 11, "dec": 12}
_d, _m, _y = KONTROLL.split()
KDATUM = f"{int(_y):04d}-{_km[_m.lower().rstrip('.')]:02d}-{int(_d):02d}"
HISTFIL = HIT / "prishistorik.json"
HIST = json.loads(HISTFIL.read_text(encoding="utf-8")) if HISTFIL.exists() else {}
for key, lst in MOD.items():
    rad = [KDATUM, stats(lst)["min"], len(lst)]
    h = [x for x in HIST.get(key, []) if x[0] != KDATUM] + [rad]
    HIST[key] = sorted(h)[-400:]   # minst 12 månader, behövs för prishistoriken i Plus
# Har en bil flyttats till en annan modell sedan förra bygget samma dag ska dagens värde inte ligga kvar på den gamla (gav en modell för mycket i indexet)
for key in [k for k in HIST if k not in MOD]:
    HIST[key] = [x for x in HIST[key] if x[0] != KDATUM]
    if not HIST[key]: del HIST[key]
HISTFIL.write_text(json.dumps(HIST, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
# Hela historiken för Prisbevakning Plus (plus.php läser filen på servern, .htaccess stänger den för besökare)
(UT / "prishistorik-lang.json").write_text(json.dumps({k: [[d, v] for d, v, *_ in h] for k, h in HIST.items() if k in MOD}, separators=(",", ":")), encoding="utf-8")
(UT / "prishistorik.js").write_text("// Genereras av kalla/build.py – lägsta faktiska månadskostnad per modell och dag\nconst PRISHIST = "
    + json.dumps({k: [[d, v] for d, v, *_ in h if d >= KALLBYTE] for k, h in HIST.items() if k in MOD}, separators=(",", ":")) + ";\n", encoding="utf-8")

# ---------- Prisändringar och prisspridning (dec 2026) ----------
# Ur prishistoriken: lägsta faktiska månadskostnad per modell nu jämfört med för en vecka och en månad sedan,
# och spridningen mellan säljarna per modell. Allt räknas ur datan – inga siffror skrivs för hand.
def _hist_vid(key, dagar):
    mal = (datetime.date.fromisoformat(KDATUM) - datetime.timedelta(days=dagar)).isoformat()
    tidigare = [x for x in HIST.get(key, []) if x[0] <= mal and (x[0] >= KALLBYTE or KDATUM < KALLBYTE)]
    return tidigare[-1] if tidigare else None
def _andringar(dagar):
    ut = []
    for key, lst in MOD.items():
        f = _hist_vid(key, dagar)
        if not f: continue
        nu = stats(lst)["min"]
        if nu != f[1]: ut.append((nu - f[1], key, f[1], nu, f[0]))
    return ut
def _kan_jamfora(dagar):
    """Först när hela perioden ligger efter källbytet går det att räkna ändringar. Innan dess får det inte stå noll."""
    return (datetime.date.fromisoformat(KDATUM) - datetime.timedelta(days=dagar)).isoformat() >= KALLBYTE
def _forsta_jmf(dagar):
    d = datetime.date.fromisoformat(KALLBYTE) + datetime.timedelta(days=dagar); return f"{d.day} {_MANNAMN[d.month - 1]} {d.year}"
def _andsekt(rubrik, rader, dagar):
    return f'<section class="topp10"><h2>{rubrik}</h2>{_andtab(rader)}</section>' if _kan_jamfora(dagar) else ""
def _andtab(rader, n=15):
    if not rader: return "<p>Inga ändringar under perioden.</p>"
    r = "".join(f'<tr><td><a href="privatleasing-{k}.html">{html.escape(MOD[k][0]["marke"])} {html.escape(MOD[k][0]["mnamn"])}</a></td><td>{kr(fore)}</td><td>{kr(nu)}</td><td>{"+" if d > 0 else "−"}{kr(abs(d))}</td></tr>' for d, k, fore, nu, _ in rader[:n])
    return f'<div class="svrull"><table class="topptab"><thead><tr><th>Bil</th><th>Före</th><th>Nu</th><th>Ändring/mån</th></tr></thead><tbody>{r}</tbody></table></div>'
_v = _andringar(7); _mn = _andringar(30)
_sank7 = sorted([x for x in _v if x[0] < 0]); _hoj7 = sorted([x for x in _v if x[0] > 0], reverse=True)
_sank30 = sorted([x for x in _mn if x[0] < 0]); _hoj30 = sorted([x for x in _mn if x[0] > 0], reverse=True)
_spr = []
for key, lst in MOD.items():
    st = stats(lst)
    if st["saljare"] >= 3: _spr.append((st["max"] - st["min"], key, st))
_spr.sort(reverse=True)
_sprrad = "".join(f'<tr><td><a href="privatleasing-{k}.html">{html.escape(MOD[k][0]["marke"])} {html.escape(MOD[k][0]["mnamn"])}</a></td><td>{st["saljare"]}</td><td>{kr(st["min"])}</td><td>{kr(st["max"])}</td><td>{kr(d)}</td></tr>' for d, k, st in _spr[:15])
# CSV för journalister och guider: en rad per modell (fri att använda med källhänvisning)
_csv = ["marke;modell;erbjudanden;saljare;lagst_kr_man;snitt_kr_man;hogst_kr_man;andring_7_dagar_kr;andring_30_dagar_kr;kontrollerat"]
_d7 = {k: d for d, k, *_ in _v}; _d30 = {k: d for d, k, *_ in _mn}
for key in sorted(MOD):
    st = stats(MOD[key]); b0 = MOD[key][0]
    _csv.append(";".join(str(x) for x in (b0["marke"], b0["mnamn"], st["n"], st["saljare"], st["min"], st["snitt"], st["max"], _d7.get(key, 0) if _kan_jamfora(7) else "", _d30.get(key, 0) if _kan_jamfora(30) else "", KDATUM)))
(UT / "privatleasingpriser.csv").write_text("﻿" + "\n".join(_csv) + "\n", encoding="utf-8")
# ---- Privatleasingindex: samma modeller jämförs dag för dag (kedjeindex), så att nya källor eller modeller inte flyttar indexet
# kalla/prisindex.json fylls på vid varje bygge: {datum: [index, antal modeller i jämförelsen, antal modeller vars lägsta pris ändrats sedan förra dagen]}.
# Gamla dagar räknas aldrig om. Starten är 14 nov 2026 – dagarna innan byggdes källorna ut (97 -> 204 modeller).
import math
INDEXSTART = "2026-11-14"
INDEXFIL = HIT / "prisindex.json"
PINDEX = json.loads(INDEXFIL.read_text(encoding="utf-8")) if INDEXFIL.exists() else {}
PINDEX.pop(KDATUM, None)
_hd = {k: {x[0]: x[1] for x in h} for k, h in HIST.items()}
_dagar = sorted({d for h in _hd.values() for d in h if d >= INDEXSTART})
for _i, _dag in enumerate(_dagar):
    if _dag in PINDEX: continue
    if _i == 0: PINDEX[_dag] = [100.0, sum(1 for h in _hd.values() if _dag in h), 0]; continue
    if _dag == KALLBYTE: PINDEX[_dag] = [PINDEX[_dagar[_i - 1]][0], sum(1 for h in _hd.values() if _dag in h and _dagar[_i - 1] in h), 0]; continue
    _f = _dagar[_i - 1]; _kv = [h[_dag] / h[_f] for h in _hd.values() if _dag in h and _f in h]
    PINDEX[_dag] = [round(PINDEX[_f][0] * math.exp(sum(map(math.log, _kv)) / len(_kv)), 4), len(_kv), sum(1 for q in _kv if q != 1)]
PINDEX = dict(sorted(PINDEX.items()))
INDEXFIL.write_text(json.dumps(PINDEX, indent=0), encoding="utf-8")
(UT / "privatleasingindex.csv").write_text("\ufeffdatum;index;modeller_i_jamforelsen;modeller_med_andrat_lagsta_pris\n" + "".join(f"{d};{str(round(v[0], 2)).replace('.', ',')};{v[1]};{v[2]}\n" for d, v in PINDEX.items()), encoding="utf-8")
def _dtext(d, ar=False):
    x = datetime.date.fromisoformat(d); return f"{x.day} {_MAN[x.month - 1]}" + (f" {x.year}" if ar else "")
def _i1(v): return f"{v:.1f}".replace(".", ",")
_id0, _id1 = next(iter(PINDEX)), next(reversed(PINDEX)); _inu = PINDEX[_id1][0]; _iand = _inu - 100
# Antal billigare/dyrare och medelpris räknas bara från källbytet – priser från före och efter det går inte att jämföra modell för modell
_korg = [k for k, h in _hd.items() if k in MOD and KALLBYTE in h and _id1 in h]
_kner = sum(1 for k in _korg if _hd[k][_id1] < _hd[k][KALLBYTE]); _kupp = sum(1 for k in _korg if _hd[k][_id1] > _hd[k][KALLBYTE])
_km0, _km1 = (round(sum(_hd[k][d] for k in _korg) / len(_korg)) for d in (KALLBYTE, _id1))
_iord = "i stort sett oförändrade" if abs(_iand) < 1 else (f"{_i1(abs(_iand))} procent {'högre' if _iand > 0 else 'lägre'}")
def _indexsvg():
    B_, H_, V, N, T = 640, 250, 44, 30, 14
    ds = [datetime.date.fromisoformat(d) for d in PINDEX]; vs = [v[0] for v in PINDEX.values()]
    span = max(5, math.ceil(max(abs(v - 100) for v in vs) / 5) * 5); lo, hi = 100 - span, 100 + span
    dag = max(1, (ds[-1] - ds[0]).days)
    X = lambda d: V + (d - ds[0]).days / dag * (B_ - V - 62); Y = lambda v: T + (hi - v) / (hi - lo) * (H_ - T - N)
    rut = "".join(f'<line x1="{V}" x2="{B_ - 62}" y1="{Y(v):.1f}" y2="{Y(v):.1f}" class="{"ibas" if v == 100 else "irut"}"/><text x="{V - 8}" y="{Y(v) + 4:.1f}" text-anchor="end">{v:g}</text>' for v in (lo, 100, hi))
    man = [ds[0]] + [d for d in (datetime.date(y, m, 1) for y in range(ds[0].year, ds[-1].year + 1) for m in range(1, 13)) if (d - ds[0]).days > 12 and d <= ds[-1]]
    ax = "".join(f'<text x="{X(d):.1f}" y="{H_ - 8}" text-anchor="{"start" if i == 0 else "middle"}">{d.day} {_MAN[d.month - 1][:3]}</text>' for i, d in enumerate(man))
    pkt = " ".join(f"{X(d):.1f},{Y(v):.1f}" for d, v in zip(ds, vs))
    return (f'<svg class="indexsvg" viewBox="0 0 {B_} {H_}" role="img" aria-label="Privatleasingindex från {_dtext(_id0)} till {_dtext(_id1, True)}. Start 100, nu {_i1(_inu)}.">'
            f'{rut}{ax}<polyline points="{pkt}" class="ilinje"/><circle cx="{X(ds[-1]):.1f}" cy="{Y(vs[-1]):.1f}" r="4.5" class="ipunkt"/><text x="{X(ds[-1]) + 10:.1f}" y="{Y(vs[-1]) - 8:.1f}" class="inu">{_i1(vs[-1])}</text></svg>')
def _indextab():
    """Sista kontrolldagen varje månad."""
    man = {}
    for d in PINDEX: man[d[:7]] = d
    rader, fore = "", None
    for d in man.values():
        v = PINDEX[d]; utg = PINDEX[fore][0] if fore else 100.0; a = (v[0] / utg - 1) * 100
        rader = f'<tr><td>{_dtext(d, True)}</td><td>{_i1(v[0])}</td><td>{"+" if round(a, 1) > 0 else "−" if round(a, 1) < 0 else "±"}{_i1(abs(a))} %</td><td>{v[1]}</td></tr>' + rader; fore = d
    return f'<div class="svrull"><table class="topptab utannr"><thead><tr><th>Månadens sista kontroll</th><th>Index</th><th>Ändring sedan förra</th><th>Modeller</th></tr></thead><tbody>{rader}</tbody></table></div>'
INDEXBLOCK = (f'<section class="topp10" id="privatleasingindex"><h2>Privatleasingindex</h2><p class="direktsvar">Index är <b>{_i1(_inu)}</b> den {_dtext(_id1, True)} (14 november 2026 = 100). Priserna är alltså {_iord} sedan starten.</p>'
    f'<p>Den {_dtext(KALLBYTE, True)} började vi hämta priserna direkt från handlarna. Sedan dess har {_kner} av {len(_korg)} modeller fått ett lägre lägsta pris och {_kupp} ett högre. Snittet av modellernas lägsta faktiska kostnad var {_nb(kr(_km0))}/mån den dagen och är {_nb(kr(_km1))}/mån den {_dtext(_id1)}. Indexet är hopkopplat över bytet: den {_dtext(KALLBYTE)} fick det samma värde som dagen före.</p>'
    f'<figure class="indexfig">{_indexsvg()}<figcaption>Index per kontrolldag, 14 november 2026 = 100. Skalan börjar inte på noll. Källa: Jämföra Privatleasing.</figcaption></figure>{_indextab()}'
    '<details class="indexmetod"><summary>Så räknas indexet</summary><p>För varje modell tar vi det lägsta priset i faktisk kostnad på 36 månader. Vi jämför bara modeller som finns med båda dagarna, räknar ut den genomsnittliga procentuella ändringen (geometriskt medelvärde) och lägger den till förra dagens index. Därför påverkas indexet inte av att en ny modell eller en ny källa kommer till.</p>'
    '<p>Det finns svagheter. Alla modeller väger lika, oavsett hur många som säljs. En modells lägsta pris kan ändras för att ett enda erbjudande tar slut. Och indexet visar det billigaste erbjudandet, inte vad folk faktiskt betalar. Vi började mäta i november 2026, så det går ännu inte att se trender över längre tid.</p></details></section>')
_pa = _sank7[0] if _sank7 else None
_pa_txt = (f'Största sänkningen senaste veckan: <a href="privatleasing-{_pa[1]}.html">{html.escape(MOD[_pa[1]][0]["marke"])} {html.escape(MOD[_pa[1]][0]["mnamn"])}</a>, från {kr(_pa[2])} till <b>{kr(_pa[3])}/mån</b>. ' if _pa else "")
sidor["prisandringar.html"] = sida(
    "prisandringar.html",
    f"Privatleasingindex och prisändringar – {MANAD}",
    f"Privatleasingindex {_i1(_inu)} ({_dtext(_id0)} = 100). " + (f"{len(_sank7)} modeller sänkta och {len(_hoj7)} höjda senaste veckan, räknat i faktisk kostnad. " if _kan_jamfora(7) else f"Räknat i faktisk kostnad på {len(MOD)} modeller. ") + f"Kontrollerat {KONTROLL}.",
    sidhuvud("Privatleasingindex och prisändringar",
             f"Lägsta faktiska månadskostnad per modell{', jämfört med för en vecka och en månad sedan' if _kan_jamfora(30) else ' och hur den ändras över tid'}. {_pa_txt}Kontrollerat {KONTROLL}.",
             brod(("alla-bilar.html", "Alla bilar"), (None, "Prisindex och prisändringar")))
    + '\n  <div class="wrap" style="padding:0 16px">'
    + '<p class="direktsvar">' + (f"Senaste 7 dagarna: <b>{len(_sank7)} modeller billigare</b> och {len(_hoj7)} dyrare. " if _kan_jamfora(7) else f"<b>Ändringar per vecka visas från {_forsta_jmf(7)}.</b> Den 22 december 2026 började vi hämta priserna direkt från handlarna, och priser från före och efter bytet går inte att jämföra modell för modell. ")
    + (f"Senaste 30 dagarna: {len(_sank30)} billigare och {len(_hoj30)} dyrare." if _kan_jamfora(30) else f"Ändringar per månad visas från {_forsta_jmf(30)}.") + "</p>"
    + INDEXBLOCK
    + _andsekt("Billigare senaste veckan", _sank7, 7)
    + _andsekt("Dyrare senaste veckan", _hoj7, 7)
    + _andsekt("Billigare senaste månaden", _sank30, 30)
    + _andsekt("Dyrare senaste månaden", _hoj30, 30)
    + f'<section class="topp10"><h2>Störst skillnad mellan säljarna</h2><p>Samma modell kan kosta väldigt olika hos olika säljare. Här är modellerna med störst skillnad mellan billigaste och dyraste erbjudandet (minst tre säljare), i faktisk kostnad. Varianten och utrustningen kan skilja – jämför på modellsidan.</p><div class="svrull"><table class="topptab"><thead><tr><th>Bil</th><th>Säljare</th><th>Billigast</th><th>Dyrast</th><th>Skillnad/mån</th></tr></thead><tbody>{_sprrad}</tbody></table></div></section>'
    + '<section class="info alla"><h2>Så räknar vi</h2><p>Vi jämför det billigaste erbjudandet på varje modell i faktisk kostnad: hyra, avgifter och insats på 36 månader, delat på 36. Priset på en modell ändras när en säljare ändrar sitt pris, men också när ett erbjudande tillkommer eller försvinner. Klicka på bilen för att se alla erbjudanden och prishistoriken.</p><p>Den 22 december 2026 började vi hämta priserna direkt från handlarnas egna sidor. Ändringar räknas därför från den dagen, och indexet fortsätter från samma nivå.</p>'
    + '</section><section class="info alla" id="anvand-siffrorna"><h2>Använd siffrorna</h2><p>Siffrorna och diagrammet får användas fritt, även i tidningar och kommersiellt, om du anger källan ”Jämföra Privatleasing” och gärna länkar till jamforprivatleasing.se. Ange datumet, eftersom priserna ändras.</p>'
    '<ul><li><a href="privatleasingpriser.csv" download>Alla modeller (CSV)</a>: lägsta, snitt och högsta pris, antal säljare och ändringar på 7 och 30 dagar.</li><li><a href="privatleasingindex.csv" download>Privatleasingindex per dag (CSV)</a>: index, antal modeller och antal ändrade priser.</li></ul><p>Frågor om siffrorna: <a href="mailto:kontakt@jamforprivatleasing.se">kontakt@jamforprivatleasing.se</a>.</p></section>'
    + '</div>',
    aktiv="alla-bilar.html", sida_typ="prisandringar",
    ld=[brod_ld(("alla-bilar.html", "Alla bilar"), ("prisandringar.html", "Prisändringar")), ai_dataset_ld()])

# ---------- Kampanjer som slutar snart (dec 2026) ----------
# Bara slutdatum som står i säljarens annons (gen_bilweb2.py läser ut dem). Räknas från KONTROLL-datumet.
_idag = datetime.date.fromisoformat(KDATUM)
_slut = sorted((b for b in BILAR if b.get("slutdatum") and 0 <= (datetime.date.fromisoformat(b["slutdatum"]) - _idag).days <= 31),
               key=lambda b: (b["slutdatum"], b["eff"]))
def _slutdag(d):
    d = datetime.date.fromisoformat(d); return f'{d.day} {_MAN[d.month - 1][:3]}'
_sper = {}
for b in _slut: _sper.setdefault((b["mkey"], b["slutdatum"]), b)   # billigast per modell och slutdatum
_srader = "".join(f'<tr><td>{_slutdag(b["slutdatum"])}</td><td><a href="privatleasing-{b["mkey"]}.html">{html.escape(b["marke"])} {html.escape(b["mnamn"])}</a></td><td>{html.escape(SALJARE(b))}</td><td>{kr(b["eff"])}/mån</td></tr>'
                  for b in sorted(_sper.values(), key=lambda b: (b["slutdatum"], b["eff"])))
sidor["privatleasing-slutar-snart.html"] = sida(
    "privatleasing-slutar-snart.html",
    f"Privatleasingkampanjer som slutar snart – {MANAD} | Jämföra Privatleasing",
    f"{len(_sper)} privatleasingkampanjer hos handlarna slutar inom en månad. Se slutdatum och faktisk kostnad. Kontrollerat {KONTROLL}.",
    sidhuvud("Kampanjer som slutar snart",
             f"Erbjudanden där säljaren skriver i annonsen hur länge priset gäller – de som slutar inom en månad. Det som slutar först står överst. Kontrollerat {KONTROLL}.",
             brod(("kampanjer.html", "Mest för pengarna"), (None, "Slutar snart")))
    + '\n  <div class="wrap" style="padding:0 16px">'
    + (f'<p class="direktsvar"><b>{len(_sper)} kampanjer</b> på {len({k for k, _ in _sper})} modeller slutar inom 31 dagar. Slutdatumet är det som står i säljarens annons – kolla alltid med säljaren innan du räknar med priset.</p>'
       f'<div class="svrull"><table class="topptab"><thead><tr><th>Slutar</th><th>Bil</th><th>Säljare</th><th>Faktisk kostnad</th></tr></thead><tbody>{_srader}</tbody></table></div>'
       if _sper else '<p class="direktsvar">Just nu hittar vi inga kampanjer med slutdatum inom en månad.</p>')
    + '<p>Många kampanjer har inget slutdatum i annonsen, så listan är inte komplett. <a href="billigaste-privatleasing.html">Se alla bilar, billigast först →</a></p></div>',
    aktiv="kampanjer.html", sida_typ="slutar",
    ld=[brod_ld(("kampanjer.html", "Mest för pengarna"), ("privatleasing-slutar-snart.html", "Slutar snart"))])

# ---------- Sidor efter sökord (dec 2026, Eriks beslut) ----------
# Alla siffror räknas ur datan. Urval och regler:
#   utan insats: forhojd == 0 (och känd körsträcka) · 1 500 mil: bara säljarens egna priser (basmil >= 1 500 eller säljarens tillägg i `mer`,
#   aldrig märkets tillägg på en härledd körsträcka) · fast/rörlig: bara det som står i annonsen (avgtyp) · elbilspremie: bara Naturvårdsverkets villkor.
def _t(n): return kr(n)[:-3]   # 2544 -> "2 544"
def _bilcell(b): return f'<a href="privatleasing-{b["mkey"]}.html">{html.escape(b["marke"])} {html.escape(b["mnamn"])}</a>'
def _milcell(b): return "Fråga handlaren" if b["milokand"] else _nb(f'{b["mil"]:,} mil/år'.replace(",", " "))
def _per_modell(par):
    """par = [(värde, bil)] -> billigaste per modell, sorterat."""
    per = {}
    for v, b in sorted(par, key=lambda x: (x[0], x[1]["manad"])): per.setdefault(b["mkey"], (v, b))
    return list(per.values())
def _tabell(rader, kol, n=None):
    """rader = [(värde, bil)], kol = [(rubrik, funktion(värde, bil) -> html)]."""
    rr = rader[:n] if n else rader
    huvud = "".join(f"<th>{r}</th>" for r, _ in kol)
    kropp = "".join("<tr><td>" + str(i + 1) + "</td>" + "".join(f"<td>{f(v, b)}</td>" for _, f in kol) + "</tr>" for i, (v, b) in enumerate(rr))
    return f'<div class="svrull"><table class="topptab"><thead><tr><th>#</th>{huvud}</tr></thead><tbody>{kropp}</tbody></table></div>'
def _tema(fil, titel, beskr, h1, ingress, brodnamn, innehall, fr, sida_typ="tema"):
    faqhtml, faqld = _faq(fr) if fr else ("", None)
    sidor[fil] = sida(fil, titel, beskr,
        sidhuvud(html.escape(h1), ingress, brod(("alla-bilar.html", "Alla bilar"), (None, html.escape(brodnamn))))
        + f'\n  <div class="wrap" style="padding:0 16px">{innehall}{faqhtml}{CHECKLISTA}</div>',
        aktiv="alla-bilar.html", sida_typ=sida_typ,
        ld=[brod_ld(("alla-bilar.html", "Alla bilar"), (fil, brodnamn))] + ([faqld] if faqld else []))
K_SALJ = ("Säljare", lambda v, b: html.escape(SALJARE(b)))
K_EFF = ("Faktisk kostnad", lambda v, b: _nb(kr(b["eff"])) + "/mån")
K_START = ("Vid start", lambda v, b: _nb(kr(b["start"] + b["forhojd"])))
K_BIL = ("Bil", lambda v, b: _bilcell(b))

# 1. Privatleasing utan kontantinsats
_ui = [(b["eff"], b) for b in BILAR if not b["forhojd"] and not b.get("insatsokand") and not b["milokand"]]
_ui0 = [(v, b) for v, b in _ui if not b["start"]]
if _ui:
    _uim, _ui0m = _per_modell(_ui), _per_modell(_ui0)
    _ub = _uim[0][1]
    _tema("privatleasing-utan-insats.html",
        f"Privatleasing utan insats – från {kr(_ub['eff'])}/mån ({MANAD})",
        f"Privatleasa en ny bil utan kontantinsats: {_t(len(_ui))} erbjudanden på {len(_uim)} modeller utan insats eller förhöjd första hyra. Billigast {_ub['marke']} {_ub['mnamn']} från {kr(_ub['eff'])}/mån i faktisk kostnad. Kontrollerat {KONTROLL}.",
        "Privatleasing utan kontantinsats",
        "De flesta privatleasingavtal kräver ingen insats. Men en del lockpriser bygger på en förhöjd första hyra, och den syns inte i månadspriset. Här ser du bara bilar utan insats, billigast först.",
        "Utan kontantinsats",
        f'<p class="direktsvar">Billigast utan insats just nu: <a href="privatleasing-{_ub["mkey"]}.html">{html.escape(_ub["marke"])} {html.escape(_ub["mnamn"])}</a> för <b>{kr(_ub["eff"])}/mån</b> i faktisk kostnad hos {html.escape(SALJARE(_ub))}. '
        f'{_t(len(_ui))} erbjudanden på {len(_uim)} modeller har ingen insats och ingen förhöjd första hyra. {_t(len(_ui0))} av dem har inte heller någon uppläggningsavgift. Kontrollerat {KONTROLL}.</p>'
        f'<section class="topp10"><h2>Topp 10 utan insats – {MANAD}</h2>{_tabell(_uim, [K_BIL, K_SALJ, ("Uppläggning", lambda v, b: _nb(kr(b["start"]))), K_EFF], 10)}</section>'
        + (f'<section class="topp10"><h2>Topp 10 utan några avgifter vid start</h2><p>Ingen insats, ingen förhöjd första hyra och ingen uppläggningsavgift – du betalar bara månadshyran.</p>{_tabell(_ui0m, [K_BIL, K_SALJ, K_EFF], 10)}</section>' if _ui0m else "")
        + f'<section class="topp10"><h2>Alla modeller utan insats ({len(_uim)} st)</h2><p>Billigaste erbjudandet utan insats på varje modell. Klicka på bilen för att se alla erbjudanden.</p>{_tabell(_uim, [K_BIL, K_SALJ, ("Mil/år", lambda v, b: _milcell(b)), K_EFF])}</section>',
        [("Kan man privatleasa bil utan kontantinsats?", f"Ja. Just nu har {_t(len(_ui))} av {_t(len(BILAR))} erbjudanden hos oss ingen insats. Kolla ändå om det finns en uppläggningsavgift – den betalas vid start."),
         ("Vad är förhöjd första hyra?", "En extra summa du betalar första månaden. Den sänker månadspriset i annonsen, men du betalar den ändå. Vi slår ut den på 36 månader i den faktiska kostnaden."),
         ("Blir det dyrare utan insats?", "Inte alltid. Jämför den faktiska kostnaden – allt du betalar delat på 36 månader – i stället för månadspriset."),
         ("Behöver jag betala något vid start?", "Ibland en uppläggningsavgift. Den står i tabellen ovan och under \"Hela kostnaden och villkor\" på varje erbjudande.")])

# 2. Privatleasing 1 500 mil per år – bara säljarens egna priser
def _vid1500(b):
    if b["milokand"]: return None
    if b["mil"] >= 1500: p, till = b["manad"] + b["adm"], 0
    elif not b["milharledd"] and b.get("mer") and b["mer"].get("1500") is not None: till = b["mer"]["1500"]; p = b["manad"] + till + b["adm"]
    else: return None
    return int(((p + b["forsakring"]) * 36 + b["start"] + b["forhojd"]) / 36 + 0.5), till   # avrundas som i app.js
_m15 = []
for b in BILAR:
    x = _vid1500(b)
    if x: _m15.append((x[0], dict(b, _till=x[1])))
if _m15:
    _m15m = _per_modell(_m15); _mv, _mb = _m15m[0]
    _ingar = sum(1 for _, b in _m15 if not b["_till"])
    _tema("privatleasing-1500-mil.html",
        f"Privatleasing 1 500 mil/år – från {kr(_mv)}/mån ({MANAD})",
        f"Kör du mycket? {_t(len(_m15))} privatleasingerbjudanden med säljarens eget pris för 1 500 mil per år, billigast {_mb['marke']} {_mb['mnamn']} från {kr(_mv)}/mån i faktisk kostnad. Kontrollerat {KONTROLL}.",
        "Privatleasing för dig som kör 1 500 mil per år",
        "De flesta annonser räknar med 1 000 mil per år. Kör du mer kan övermilen bli dyr när bilen lämnas tillbaka. Här ser du bara erbjudanden där säljaren själv anger pris för 1 500 mil.",
        "1 500 mil per år",
        f'<p class="direktsvar">Billigast med 1 500 mil per år just nu: <a href="privatleasing-{_mb["mkey"]}.html">{html.escape(_mb["marke"])} {html.escape(_mb["mnamn"])}</a> för <b>{kr(_mv)}/mån</b> i faktisk kostnad hos {html.escape(SALJARE(_mb))}. '
        f'{_t(len(_m15))} erbjudanden på {len(_m15m)} modeller har ett pris för 1 500 mil – {_t(_ingar)} har 1 500 mil eller mer i grundpriset och {_t(len(_m15) - _ingar)} har ett tillägg från säljaren. Kontrollerat {KONTROLL}.</p>'
        f'<section class="topp10"><h2>Topp 10 med 1 500 mil per år – {MANAD}</h2>{_tabell(_m15m, [K_BIL, K_SALJ, ("Tillägg för 1 500 mil", lambda v, b: "Ingår" if not b["_till"] else "+" + _nb(kr(b["_till"])) + "/mån"), ("Faktisk kostnad", lambda v, b: _nb(kr(v)) + "/mån")], 10)}</section>'
        f'<section class="topp10"><h2>Alla modeller med pris för 1 500 mil ({len(_m15m)} st)</h2><p>Billigaste erbjudandet med 1 500 mil per år på varje modell, med insats och angivna avgifter inräknade.</p>{_tabell(_m15m, [K_BIL, K_SALJ, ("Ingår i grundpriset", lambda v, b: _milcell(b)), ("Faktisk kostnad", lambda v, b: _nb(kr(v)) + "/mån")])}</section>'
        '<p>Vi visar bara erbjudanden där säljaren själv anger ett pris för 1 500 mil. Vi räknar aldrig fram ett tillägg, så bilar utan sådant pris finns inte med här. På varje modellsida kan du välja körsträcka och se priset för fler mil där säljaren har det.</p>',
        [("Vad kostar 1 500 mil per år jämfört med 1 000?", "Det skiljer mellan säljare. I tabellen ser du tillägget per månad där säljaren anger det. Jämför med vad en övermil kostar i avtalet om du väljer färre mil."),
         ("Vad händer om jag kör mer än avtalat?", "Du betalar övermil när avtalet slutar. Priset per mil står i avtalet. Kör du mindre får du sällan pengar tillbaka."),
         ("Kan jag ändra körsträckan under avtalet?", "Det bestäms av leasingbolaget, och alla tillåter det inte. Fråga innan du skriver på."),
         ("Varför saknas vissa bilar?", "Vi visar bara erbjudanden där säljaren själv anger pris för 1 500 mil per år. Vi räknar aldrig fram ett pris själva.")])

# 2b. 2 000 och 3 000 mil per år – samma regel: bara säljarens egna priser
def _vidmil(mil):
    return [(p, dict(b, _till=0 if b["mil"] >= mil else p - b["eff"])) for b in BILAR for p in [pris_med_mil(b, mil)] if p is not None]
_m20, _m30 = _vidmil(2000), _vidmil(3000)
if _m20:
    _m20m, _m30m = _per_modell(_m20), _per_modell(_m30)
    _v2, _b2 = _m20m[0]
    _kol = lambda rub: [K_BIL, K_SALJ, (rub, lambda v, b: "Ingår" if not b["_till"] else "+" + _nb(kr(b["_till"])) + "/mån"), ("Faktisk kostnad", lambda v, b: _nb(kr(v)) + "/mån")]
    _t30 = (f'Med 3 000 mil per år är billigast <a href="privatleasing-{_m30m[0][1]["mkey"]}.html">{html.escape(helnamn(_m30m[0][1]["marke"], _m30m[0][1]["mnamn"]))}</a> för <b>{kr(_m30m[0][0])}/mån</b> hos {html.escape(SALJARE(_m30m[0][1]))}. ' if _m30m else "")
    _till20 = sorted(b["_till"] for _, b in _m20 if b["_till"])
    _tema("privatleasing-2000-mil.html",
        f"Leasing 2 000 och 3 000 mil per år – från {kr(_v2)}/mån",
        f"Billigast med 2 000 mil per år: {_b2['marke']} {_b2['mnamn']} från {kr(_v2)}/mån. {len(_m20m)} modeller med säljarens pris för 2 000 mil och {len(_m30m)} för 3 000 mil. Kontrollerat {KONTROLL}.",
        "Privatleasing med 2 000 eller 3 000 mil per år",
        "Kör du långt behöver du ett avtal med fler mil än de vanliga 1 000 per år. Här är bara erbjudanden där säljaren själv anger priset för 2 000 eller 3 000 mil.",
        "2 000 och 3 000 mil per år",
        f'<p class="direktsvar">Billigast med 2 000 mil per år just nu: <a href="privatleasing-{_b2["mkey"]}.html">{html.escape(helnamn(_b2["marke"], _b2["mnamn"]))}</a> för <b>{kr(_v2)}/mån</b> i faktisk kostnad hos {html.escape(SALJARE(_b2))}. {_t30}'
        f'Få säljare anger pris för så många mil: {_t(len(_m20))} av {_t(len(BILAR))} erbjudanden har ett pris för 2 000 mil och {len(_m30)} för 3 000 mil. Kontrollerat {KONTROLL}.</p>'
        + (f'<section class="topp10"><h2>3 000 mil per år ({len(_m30m)} {"modell" if len(_m30m) == 1 else "modeller"})</h2>{_tabell(_m30m, _kol("Tillägg för 3 000 mil"))}</section>' if _m30m else "")
        + f'<section class="topp10"><h2>2 000 mil per år ({len(_m20m)} modeller)</h2>{_tabell(_m20m, _kol("Tillägg för 2 000 mil"))}</section>'
        '<p>Saknas bilen du vill ha? Fråga säljaren om pris för din körsträcka. Vi räknar aldrig fram ett tillägg själva. <a href="privatleasing-1500-mil.html">Se priser för 1 500 mil per år →</a></p>',
        ([("Vad kostar 2 000 mil per år extra?", f"Hos säljarna som anger ett tillägg kostar steget till 2 000 mil per år mellan {kr(_till20[0])} och {kr(_till20[-1])} i månaden utöver grundpriset. Det som är mitt i listan är {kr(_till20[len(_till20) // 2])}. Kontrollerat {KONTROLL}.")] if _till20 else [])
        + [("Kan man privatleasa med 3 000 mil per år?", f"Ja, men få säljare annonserar priset. Vi hittar det på {len(_m30)} erbjudanden just nu. Saknas din bil: be säljaren om ett pris för din körsträcka."),
           ("Är det bättre att betala övermil i efterhand?", "Räkna på båda. Ta priset per övermil i avtalet gånger de extra milen, och jämför med tillägget per månad gånger 36. Vet du att du kör långt är det tryggare att ha milen i avtalet från början."),
           ("Hur många mil kör jag på tre år?", "Med 2 000 mil per år ingår 6 000 mil på 36 månader. Med 3 000 mil per år ingår 9 000 mil.")])

# 2c. Första förhöjd hyra – hur vanligt det är och vad det kostar per månad, ur datan
_fh = [b for b in BILAR if b["forhojd"]]
_fhk = sorted((b for b in _fh if not b["milokand"]), key=lambda b: (-(b["eff"] - b["manad"]), b["manad"]))
if _fhk:
    _fhm = _per_modell([(-b["forhojd"], b) for b in _fhk])
    _vanl = __import__("collections").Counter(b["forhojd"] for b in _fh).most_common(1)[0]
    _fx = min(_fhk, key=lambda b: (b["manad"], b["eff"]))
    _tema("forsta-forhojd-hyra.html",
        "Första förhöjd hyra vid leasing – vad är det och vad kostar det?",
        f"Första förhöjd hyra är en extra summa du betalar vid start. {len(_fh)} av {_t(len(BILAR))} privatleasingerbjudanden har det, oftast {kr(_vanl[0])}. Se vad det blir per månad.",
        "Vad är första förhöjd hyra vid leasing?",
        "Den kallas också förhöjd första leasingavgift, särskild leasingavgift eller insats. Så fungerar den, och så mycket blir den per månad.",
        "Första förhöjd hyra",
        f'<p class="direktsvar"><b>Första förhöjd hyra är en större summa som du betalar när leasingen börjar.</b> Den gör månadspriset i annonsen lägre, men pengarna är en del av vad bilen kostar och du får inte tillbaka dem när avtalet slutar. '
        f'Den {KONTROLL} har {len(_fh)} av {_t(len(BILAR))} erbjudanden hos oss en förhöjd första hyra eller insats. Vanligast är {kr(_vanl[0])}, vilket motsvarar {kr(round(_vanl[0] / 36))} i månaden på 36 månader.</p>'
        f'<section class="topp10"><h2>Så räknar du</h2><p>Dela den förhöjda hyran med antalet månader och lägg till det på månadshyran. Exempel: {html.escape(helnamn(_fx["marke"], _fx["mnamn"]))} hos {html.escape(SALJARE(_fx))} annonseras för {_nb(kr(_fx["manad"]))}/mån med {_nb(kr(_fx["forhojd"]))} vid start. '
        f'{_nb(kr(_fx["forhojd"]))} delat på 36 är {_nb(kr(round(_fx["forhojd"] / 36)))}. Den faktiska kostnaden blir {_nb(kr(_fx["eff"]))}/mån{"" if _fx["start"] or _fx["adm"] else ", och annonsen anger inga andra avgifter" if _fx.get("avgokand") else ""}.</p></section>'
        f'<section class="topp10"><h2>Så mycket höjer den första hyran månadskostnaden</h2><p>Högsta förhöjda hyra per modell bland erbjudandena just nu.</p>{_tabell(_fhm, [K_BIL, K_SALJ, ("Förhöjd första hyra", lambda v, b: _nb(kr(b["forhojd"]))), ("Annonspris", lambda v, b: _nb(kr(b["manad"])) + "/mån"), K_EFF])}</section>'
        '<p>Vill du slippa betala något extra vid start? <a href="privatleasing-utan-insats.html">Se bilarna utan insats →</a></p>',
        [("Får jag tillbaka den förhöjda första hyran?", "Nej, inte i ett vanligt privatleasingavtal. Den är en hyra som du betalar i förskott, inte en deposition. Kontrollera ditt eget avtal."),
         ("Är det bra att betala en förhöjd första hyra?", "Månadskostnaden blir lägre, men du betalar en del av bilen i förskott. Jämför den faktiska kostnaden: har två avtal samma totalkostnad på 36 månader är det ingen skillnad i pris, bara i när du betalar."),
         ("Är förhöjd första hyra samma sak som kontantinsats?", "I praktiken används orden för samma sak i annonser för privatleasing: en summa vid start utöver den vanliga månadshyran. När du köper en bil på avbetalning blir kontantinsatsen en del av köpet. Vid leasing äger du inte bilen."),
         ("Vad är skillnaden mot uppläggningsavgift?", "Uppläggningsavgiften är en engångsavgift för att starta avtalet, oftast under 1 000 kronor. Den förhöjda hyran är en del av hyran och oftast mycket större.")], sida_typ="guide")

# 2d. Sedan – modeller som säljs som sedan. Säljarna skriver "sedan" i annonsen, eller så finns modellen bara som sedan.
SEDANER = ("audi-a3-sedan", "audi-a5", "bmw-i3", "kia-ev4", "mercedes-benz-c-klass", "mercedes-benz-cla", "mercedes-benz-eqe", "tesla-model-3", "volkswagen-id-7")
def _arsedan(b): return b["mkey"] in SEDANER and b["kaross"] == "Halvkombi/sedan" and (b["mkey"] != "kia-ev4" or "sedan" in (b["rubrik"] + b["url"]).lower())
_sd = [(b["eff"], b) for b in BILAR if _arsedan(b) and not b["milokand"]]
if len({b["mkey"] for _, b in _sd}) >= 5:
    _sdm = _per_modell(_sd); _sv, _sb = _sdm[0]
    _sdriv = "; ".join(f"{d}: {billigast(u)}" for d in ("El", "Laddhybrid", "Hybrid", "Bensin", "Diesel") for u in [[b for _, b in _sd if b["drivmedel"] == d]] if u)
    _tema("privatleasing-sedan.html",
        f"Privatleasing sedan – från {kr(_sv)}/mån, {MANAD}",
        f"Jämför privatleasing på sedaner: {len(_sd)} erbjudanden på {len(_sdm)} modeller, billigast {helnamn(_sb['marke'], _sb['mnamn'])} från {kr(_sv)}/mån. Kontrollerat {KONTROLL}.",
        "Privatleasing sedan",
        "Här är sedanerna som märken och handlare erbjuder med privatleasing i 36 månader, med det billigaste erbjudandet på varje modell.",
        "Sedan",
        f'<p class="direktsvar">Billigaste sedanen att privatleasa just nu är <a href="privatleasing-{_sb["mkey"]}.html">{html.escape(helnamn(_sb["marke"], _sb["mnamn"]))}</a> för <b>{kr(_sv)}/mån</b> i faktisk kostnad hos {html.escape(SALJARE(_sb))}. Vi jämför {len(_sd)} erbjudanden på {len(_sdm)} modeller. Kontrollerat {KONTROLL}.</p>'
        f'<section class="topp10"><h2>Alla sedaner, billigast först – {MANAD}</h2>{_tabell(_sdm, [K_BIL, ("Drivmedel", lambda v, b: html.escape(b["drivmedel"])), K_SALJ, ("Mil/år", lambda v, b: _milcell(b)), K_EFF])}'
        '<p>Volkswagen ID.7 har stor baklucka som en halvkombi, men säljarna kallar den sedan. Klicka på bilen för att se alla erbjudanden på modellen.</p></section>'
        '<p>Behöver du mer plats? <a href="privatleasing-kombi.html">Jämför kombibilar →</a></p>',
        [("Hur hittar jag de bästa leasingavtalen för sedaner i Sverige?", f"Jämför den faktiska kostnaden på 36 månader, med insats och avgifter inräknade, och välj samma antal mil per år. Just nu är {billigast([b for _, b in _sd])} billigast. Kontrollerat {KONTROLL}."),
         ("Vilken sedan är billigast per drivmedel?", _sdriv + f". Kontrollerat {KONTROLL}."),
         ("Vad är skillnaden mellan sedan och halvkombi?", "En sedan har ett separat bagageutrymme med egen lucka. På en halvkombi öppnas bakrutan tillsammans med luckan, så det är lättare att lasta stora saker.")])

# 3. Privatleasing kampanj (fast adress, månaden i titeln byts automatiskt)
_marke_egna = _per_modell([(b["eff"], b) for b in BILAR if b["typ"] == "Märket" and not b["milokand"]])
_vard = sorted(((round((b["total"] - b["forsakring"] * 36) / b["nypris"] * 100), b) for b in BILAR if b["nypris"] and (b["total"] - b["forsakring"] * 36) / b["nypris"] < 0.45), key=lambda x: (x[0], x[1]["eff"]))
_vardm = []; _sett = set()
for v, b in _vard:
    if b["mkey"] not in _sett: _sett.add(b["mkey"]); _vardm.append((v, b))
_kb = stats(BILAR)["bast"]
_tema("privatleasing-kampanj.html",
    f"Privatleasing kampanj {MANAD} – från {kr(_kb['eff'])}/mån, slutar snart först",
    f"Privatleasingkampanjer från märken och handlare i {MANAD}: {len(_sper)} kampanjer slutar inom en månad, {len(_marke_egna)} modeller har märkets eget kampanjpris. Billigast {_kb['marke']} {_kb['mnamn']} från {kr(_kb['eff'])}/mån i faktisk kostnad. Kontrollerat {KONTROLL}.",
    f"Privatleasing kampanjer {MANAD}",
    "Här samlar vi märkenas och handlarnas kampanjpriser på privatleasing. Kampanjer med slutdatum visas först, så att du hinner innan priset ändras. Alla priser är räknade med insats och de avgifter säljaren anger.",
    "Kampanjer",
    f'<p class="direktsvar"><b>{len(_sper)} kampanjer</b> slutar inom 31 dagar enligt säljarnas annonser. Billigast just nu är <a href="privatleasing-{_kb["mkey"]}.html">{html.escape(_kb["marke"])} {html.escape(_kb["mnamn"])}</a> för <b>{kr(_kb["eff"])}/mån</b> i faktisk kostnad hos {html.escape(SALJARE(_kb))}. Kontrollerat {KONTROLL}.</p>'
    + (f'<section class="topp10"><h2>Slutar inom en månad</h2><div class="svrull"><table class="topptab"><thead><tr><th>Slutar</th><th>Bil</th><th>Säljare</th><th>Faktisk kostnad</th></tr></thead><tbody>{_srader}</tbody></table></div>'
       '<p>Slutdatumet är det som står i säljarens annons. Många kampanjer har inget slutdatum i annonsen, så listan är inte komplett. <a href="privatleasing-slutar-snart.html">Mer om kampanjer som slutar snart →</a></p></section>' if _sper else "")
    + (f'<section class="topp10"><h2>Märkenas egna kampanjpriser</h2><p>Priser som märkena själva annonserar. De gäller i hela landet och hämtas hos närmaste märkeshandlare.</p>{_tabell(_marke_egna, [K_BIL, ("Mil/år", lambda v, b: _milcell(b)), K_EFF], 10)}</section>' if _marke_egna else "")
    + (f'<section class="topp10"><h2>Mest bil för pengarna</h2><p>Lägst andel av bilens nypris på 36 månader. <a href="kampanjer.html">Hela listan →</a></p>{_tabell(_vardm, [K_BIL, K_SALJ, ("Andel av nypriset", lambda v, b: f"{v} %"), K_EFF], 10)}</section>' if _vardm else "")
    + (f'<section class="topp10"><h2>Sänkta priser senaste veckan</h2>{_andtab(_sank7, 10)}<p><a href="prisandringar.html">Alla prisändringar →</a></p></section>' if _sank7 else ""),
    [("När kommer de bästa privatleasingkampanjerna?", "Det varierar. Märkena byter ofta kampanj vid månadsskiften och när nya årsmodeller kommer. Vi kontrollerar priserna varje dag."),
     ("Gäller kampanjpriset hela avtalet?", 'Ja, om avgiften är fast. Är den rörlig kan månadskostnaden höjas under avtalet. <a href="privatleasing-fast-manadskostnad.html">Så skiljer sig fast och rörlig avgift</a>.'),
     ("Kan jag få kampanjpriset efter slutdatumet?", "Det bestämmer säljaren. Fråga om det räcker att avtalet skrivs före slutdatumet, även om bilen levereras senare."),
     ("Ingår vinterhjul i kampanjen?", "Oftast inte. När annonsen säger något om vinterhjul står det på erbjudandet.")])

# 6. Fast eller rörlig månadskostnad – bara det som står i annonsen
_fast = [(b["eff"], b) for b in BILAR if b.get("avgtyp") == "f"]
_rorl = [(b["eff"], b) for b in BILAR if b.get("avgtyp") == "r"]
_kand_avg = len(_fast) + len(_rorl)
_andel_kand = round(_kand_avg / len(BILAR) * 100) if BILAR else 0
if True:   # sidan är en guide och byggs även när inga annonser anger avgiftstyp
    _fm = _per_modell(_fast); _rm = _per_modell(_rorl)
    _fb = _fm[0] if _fm else None
    _tema("privatleasing-fast-manadskostnad.html",
        (f"Privatleasing med fast månadskostnad – från {kr(_fb[0])}/mån ({MANAD})" if _fb else f"Fast eller rörlig månadskostnad vid privatleasing ({MANAD})"),
        f"Kan månadskostnaden höjas under avtalet? Så skiljer sig fast och rörlig avgift, och det här ska du fråga säljaren." if not _kand_avg else f"Kan månadskostnaden höjas under avtalet? {_t(len(_fast))} privatleasingerbjudanden där annonsen säger att avgiften är fast" + (f", billigast {_fb[1]['marke']} {_fb[1]['mnamn']} från {kr(_fb[0])}/mån" if _fb else "") + f". Så skiljer sig fast och rörlig avgift. Kontrollerat {KONTROLL}.",
        "Fast eller rörlig månadskostnad vid privatleasing?",
        "Med rörlig avgift kan leasingbolaget höja månadskostnaden under avtalet, till exempel om räntan stiger. Med fast avgift vet du vad du betalar i 36 månader." + (" Här är bilarna där annonsen säger vad som gäller." if _kand_avg else ""),
        "Fast eller rörlig avgift",
        f'<p class="direktsvar"><b>De flesta annonser säger inte om avgiften är fast eller rörlig.</b> Fråga säljaren och be om att få det skriftligt i avtalet.</p>' if not _kand_avg else f'<p class="direktsvar"><b>De flesta annonser säger inte om avgiften är fast eller rörlig.</b> Bara {_t(_kand_avg)} av {_t(len(BILAR))} erbjudanden ({_andel_kand} %) anger det: {_t(len(_fast))} med fast och {len(_rorl)} med rörlig avgift. '
        f'För alla andra: fråga säljaren och be om att få det skriftligt i avtalet. Kontrollerat {KONTROLL}.</p>'
        + (f'<section class="topp10"><h2>Fast avgift enligt annonsen ({len(_fm)} modeller)</h2>{_tabell(_fm, [K_BIL, K_SALJ, ("Mil/år", lambda v, b: _milcell(b)), K_EFF])}</section>' if _fm else "")
        + (f'<section class="topp10"><h2>Rörlig avgift enligt annonsen ({len(_rm)} modeller)</h2><p>Här kan månadskostnaden höjas under avtalet. Be om ett räkneexempel innan du skriver på.</p>{_tabell(_rm, [K_BIL, K_SALJ, ("Mil/år", lambda v, b: _milcell(b)), K_EFF])}</section>' if _rm else ""),
        [("Kan leasingavgiften höjas under avtalet?", "Ja, om avtalet har rörlig avgift. Med fast avgift betalar du samma månadskostnad hela avtalet."),
         ("Vad är skillnaden mellan fast och rörlig avgift?", "Fast avgift ligger kvar hela avtalet. Rörlig avgift kan ändras under avtalet, oftast när räntan ändras."),
         ("Hur vet jag vad mitt avtal har?", "Det står i avtalet och i finansbolagets villkor. Står det inte i annonsen: fråga och be om ett räkneexempel."),
         ("Kan leasingbolaget höja priset hur som helst?", "Nej, en höjning måste följa avtalet. Be om en förklaring till varför avgiften ändras och hur höjningen är uträknad. Är du missnöjd: klaga hos bolaget först och vänd dig sedan till Allmänna reklamationsnämnden (ARN)."),
         ("Är fast avgift alltid dyrare?", "Inte nödvändigtvis. Jämför den faktiska kostnaden. Med fast avgift slipper du risken för höjningar.")])

# 7. Avsluta privatleasing i förtid – samma tabell som i guiden
_tema("avsluta-privatleasing-i-fortid.html",
    "Avsluta privatleasing i förtid eller låta någon ta över",
    "Vad kostar det att säga upp privatleasing i förtid, och får någon annan ta över avtalet? Villkoren hos Volkswagen Financial Services, DNB, Carplus och Toyota Financial Services jämförda.",
    "Avsluta privatleasing i förtid eller låta någon ta över avtalet",
    "Vad det kostar att avsluta avtalet bestäms av finansbolaget i ditt avtal, inte av märket eller handlaren. Hos flera bolag betalar du 40 % av de avgifter som återstår. Ibland går det att låta någon annan ta över avtalet.",
    "Avsluta i förtid",
    '<section class="topp10"><h2>Villkoren hos de vanligaste finansbolagen</h2>' + FORTID_TABELL + FORTID_EXEMPEL + '</section>'
    '<section class="kollruta"><h2>Så gör du</h2><ul>'
    '<li><b>Leta upp finansbolaget</b> i ditt avtal. Det är bolaget, inte handlaren, som bestämmer.</li>'
    '<li><b>Läs villkoret för förtida upphörande</b> och räkna på vad som återstår.</li>'
    '<li><b>Fråga om överlåtelse.</b> Ibland är det billigare att någon annan tar över avtalet. Fråga vad det kostar.</li>'
    '<li><b>Be om beskedet skriftligt</b> innan du lämnar tillbaka bilen.</li></ul>'
    '<p>Källor: finansbolagens villkor (länkade i tabellen), Konsumentverket och ARN. <a href="guide.html#checklista">Hela checklistan →</a></p></section>',
    [("Kan man säga upp privatleasing i förtid?", "Oftast ja, men det kostar. Hur mycket står i finansbolagets villkor – se tabellen."),
     ("Kan någon annan ta över mitt leasingavtal?", "Ibland. Finansbolaget måste godkänna den nya personen, och ofta tillkommer en avgift. Hos en del bolag är det inte tillåtet."),
     ("Kan jag ta över någon annans privatleasing?", "Ja, om finansbolaget tillåter överlåtelse och godkänner dig i en kreditprövning. Kolla hur många månader och mil som är kvar, vad mätaren står på, om bilen har skador och vem som betalar övermilen när avtalet slutar. Se till att övertagandet görs skriftligt med finansbolaget."),
     ("Tillkommer övermil och skador?", "Ja. Övermil och skador utöver normalt slitage betalas även när avtalet avslutas i förtid."),
     ("Vad gör jag om jag inte håller med om slutfakturan?", "Klaga först hos företaget. Kommer ni inte överens kan du anmäla till Allmänna reklamationsnämnden (ARN).")],
    sida_typ="guide")

# 8. Månadsrapport: billigaste elbilarna (fast adress)
_el = _per_modell([(b["eff"], b) for b in BILAR if b["drivmedel"] == "El" and not b["milokand"]])
if _el:
    _ev, _eb = _el[0]
    def _andr30(v, b):
        if any(x["drivmedel"] != "El" for x in MOD[b["mkey"]]): return "–"   # historiken gäller hela modellen
        f = _hist_vid(b["mkey"], 30)
        if not f: return "ny"
        d = stats(MOD[b["mkey"]])["min"] - f[1]
        return "±0 kr" if d == 0 else ("+" if d > 0 else "−") + _nb(kr(abs(d)))
    _tema("billigaste-elbilarna-att-privatleasa.html",
        f"Billigaste elbilarna att privatleasa – {MANAD}: från {kr(_ev)}/mån",
        f"Månadens topplista: de 10 billigaste elbilarna att privatleasa i {MANAD}, räknat med insats och angivna avgifter. Bland {_t(sum(1 for b in BILAR if b['drivmedel'] == 'El'))} elbilserbjudanden är {_eb['marke']} {_eb['mnamn']} billigast, från {kr(_ev)}/mån. Kontrollerat {KONTROLL}.",
        f"Billigaste elbilarna att privatleasa – {MANAD}",
        f"Varje månad går vi igenom alla privatleasingerbjudanden på nya elbilar i Sverige och rangordnar dem efter vad du faktiskt betalar. Insats, uppläggningsavgift och aviavgift är inräknade när säljaren anger dem. I {MANAD} är {html.escape(_eb['marke'])} {html.escape(_eb['mnamn'])} billigast, från {kr(_ev)}/mån.",
        "Billigaste elbilarna",
        f'<p class="direktsvar">Billigaste elbilen att privatleasa i {MANAD}: <a href="privatleasing-{_eb["mkey"]}.html">{html.escape(_eb["marke"])} {html.escape(_eb["mnamn"])}</a> för <b>{kr(_ev)}/mån</b> i faktisk kostnad hos {html.escape(SALJARE(_eb))}. '
        f'Vi har jämfört {_t(sum(1 for b in BILAR if b["drivmedel"] == "El"))} erbjudanden på {len({b["mkey"] for b in BILAR if b["drivmedel"] == "El"})} elbilsmodeller. Kontrollerat {KONTROLL}.</p>'
        f'<section class="topp10"><h2>Topp 10 elbilar – {MANAD}</h2>{_tabell(_el, [K_BIL, K_EFF, ("Annonspris", lambda v, b: _nb(kr(b["manad"])) + "/mån"), K_START, ("Mil/år", lambda v, b: _milcell(b)), K_SALJ, ("Ändring 30 dagar", _andr30)], 10)}'
        '<p>Ändring 30 dagar = skillnad i modellens lägsta faktiska kostnad mot för en månad sedan. "Ny" betyder att modellen inte fanns hos oss då.</p></section>'
        '<section class="info alla"><h2>Så räknade vi</h2><p>Faktisk kostnad = allt du betalar till säljaren på 36 månader – hyra, insats eller förhöjd första hyra, uppläggningsavgift och aviavgift – delat på 36. Vi tar bara med nya bilar, 36 månaders avtal och erbjudanden där körsträckan står i annonsen. Försäkring, vinterhjul och fordonsskatt ingår oftast inte. <a href="sa-jamfor-vi.html">Hela metoden →</a></p>'
        '<p><b>Fri att citera</b> med länk till Jämföra Privatleasing. Alla modeller finns också som <a href="privatleasingpriser.csv" download>CSV-fil</a>.</p></section>'
        '<p><a href="privatleasing-elbil.html">Se alla elbilar, billigast först →</a></p><div data-annons="laddbox"></div><div data-annons="elavtal"></div>',
        [("Vilken elbil är billigast att privatleasa just nu?", f"I {MANAD} är det {_eb['marke']} {_eb['mnamn']}, från {kr(_ev)}/mån med insats och angivna avgifter inräknade, hos {SALJARE(_eb)}."),
         ("Varför skiljer sig era priser från annonsernas?", "Vi räknar in insats och avgifter, utslagna på 36 månader. Annonsens månadspris visar bara hyran."),
         ("Ingår försäkring och vinterhjul?", "Oftast inte. När något ingår står det på erbjudandet."),
         ("Hur ofta uppdateras listan?", "Priserna kontrolleras varje dag, och listan byggs om varje gång. Rubriken visar aktuell månad.")])

# 5. Elbilspremien och privatleasing – bara Naturvårdsverkets villkor (kontrollerade 16 dec 2026, sidan granskad 5 juni 2026)
NV_URL = "https://www.naturvardsverket.se/bidrag/elbilspremien/villkor-for-elbilspremien/"
# Naturvårdsverket räknar genomsnittet över hela leasingperioden: en förhöjd första hyra slås alltså ut på månaderna
def _premiekost(b): return b["manad"] + b["forhojd"] / 36
_ep = _per_modell([(b["eff"], b) for b in BILAR if b["drivmedel"] == "El" and 1800 <= _premiekost(b) <= 4600 and not b["milokand"]])
_epn = sum(1 for b in BILAR if b["drivmedel"] == "El" and 1800 <= _premiekost(b) <= 4600)
_tema("privatleasing-elbilspremie.html",
    f"Elbilspremien och privatleasing – elbilar 1 800–4 600 kr/mån ({MANAD})",
    f"Elbilspremien gäller även leasing av elbil: totalt 46 800 kr, utbetalt varje månad i 36 månader, om du bor på landsbygden och klarar inkomstkraven. Se {_t(_epn)} elbilar med månadshyra 1 800–4 600 kr. Kontrollerat {KONTROLL}.",
    "Elbilspremien och privatleasing",
    "Bor du på landsbygden och har en lägre hushållsinkomst kan du få elbilspremie även när du leasar en elbil. Premien är totalt 46 800 kronor och betalas ut varje månad i 36 månader. Här är villkoren och elbilarna med månadshyra inom premiens spann.",
    "Elbilspremien",
    f'<section class="kollruta"><h2>Villkoren i korthet</h2><ul>'
    '<li><b>Belopp:</b> för ansökningar mellan 18 mars 2026 och 30 juni 2028 är bidraget totalt 46 800 kronor. För ansökningar mellan 1 juli 2028 och 30 juni 2029 är det totalt 32 400 kronor.</li>'
    '<li><b>Utbetalning:</b> premien betalas ut varje månad under 36 månader.</li>'
    '<li><b>Leasing:</b> stödet gäller köp eller leasing av en elbil (inte laddhybrid), både ny och begagnad. Vid leasing ska månadskostnaden vara 1 800–4 600 kronor.</li>'
    f'<li><b>Så räknas månadskostnaden:</b> bilen med fabriksmonterad utrustning. Vinterdäck, dragkrok, försäkring, service och utökad garanti räknas inte in, men då kan du behöva visa ett avtal där de står var för sig. Är första hyran högre gäller genomsnittet under hela leasingperioden (<a href="https://www.naturvardsverket.se/bidrag/elbilspremien/fragor-och-svar-om-elbilspremien/" target="_blank" rel="noopener">Naturvårdsverkets frågor och svar</a>).</li>'
    '<li><b>Inte haft laddbil nyligen:</b> ingen i hushållet får ha ägt eller leasat en annan elbil eller laddhybrid de senaste 12 månaderna före ansökan. Du kan bara få premien en gång.</li>'
    '<li><b>Leasingavtalet:</b> du måste vara registrerad som leasetagare i vägtrafikregistret. Alla leasingupplägg uppfyller inte det, så stäm av med säljaren innan du skriver på.</li>'
    '<li><b>Vem:</b> du ska vara minst 18 år. Hushållets sammanlagda årsinkomst får vara högst 80 procent av medelinkomsten i Sverige. Ingen i hushållet får betala statlig inkomstskatt. Stödområdet är Sveriges landsbygdskommuner och områden som SCB klassar som landsbygd, och du ska bo kvar i stödområdet de första 12 månaderna, varav minst fyra månader på samma adress.</li>'
    '<li><b>Starttillägg:</b> om hushållets årsinkomst är under 50 procent av medelinkomsten kan du få ett starttillägg. För ansökningar före 1 juli 2028 är det 18 000 kronor, därefter 10 000 kronor.</li>'
    '<li><b>Ansökan:</b> mellan 18 mars 2026 och 30 juni 2029. Ansöker du före du skaffar bilen har du fyra månader på dig. Ansöker du efteråt måste det ske senast två månader efter att du skaffade elbilen.</li></ul>'
    f'<p>Källa: <a href="{NV_URL}" target="_blank" rel="noopener">Naturvårdsverket, Villkor för elbilspremien</a> (sidan granskad 5 juni 2026, kontrollerad av oss 22 dec 2026). Fler villkor finns där – läs dem innan du ansöker. Inkomstgränserna uppdateras en gång per år.</p></section>'
    + (f'<section class="topp10"><h2>Elbilar med månadshyra 1 800–4 600 kr</h2><p>Billigaste erbjudandet per modell där månadshyran, med eventuell insats utslagen på 36 månader, ligger inom spannet. Säger annonsen inget om insats måste du fråga. Det är Naturvårdsverket som avgör vilken månadskostnad som gäller för ditt avtal – kontrollera innan du skriver på. Priserna är utan premie.</p>'
       f'{_tabell(_ep, [K_BIL, ("Månadshyra", lambda v, b: _nb(kr(b["manad"])) + "/mån"), K_SALJ, K_EFF], 20)}<p><a href="privatleasing-elbil.html">Se alla elbilar →</a></p></section>' if _ep else "") + '<div data-annons="laddbox"></div><div data-annons="elavtal"></div>',
    [("Gäller elbilspremien privatleasing?", "Ja. Enligt Naturvårdsverket gäller stödet köp eller leasing av en elbil, både ny och begagnad. Vid leasing ska månadskostnaden vara 1 800–4 600 kronor."),
     ("Hur mycket får man?", "Totalt 46 800 kronor för ansökningar mellan 18 mars 2026 och 30 juni 2028, utbetalt varje månad under 36 månader. Hushåll med årsinkomst under 50 procent av medelinkomsten kan också få ett starttillägg."),
     ("Vem kan få elbilspremien?", "Du ska vara minst 18 år och bo i stödområdet, som är Sveriges landsbygdskommuner och områden som SCB klassar som landsbygd. Hushållets sammanlagda årsinkomst får vara högst 80 procent av medelinkomsten i Sverige, och ingen i hushållet får betala statlig inkomstskatt eller ha ägt eller leasat en annan elbil eller laddhybrid de senaste 12 månaderna. Alla villkor finns hos Naturvårdsverket."),
     ("Gäller premien laddhybrider?", "Nej, bara elbilar."),
     ("Visar ni priser med premien avdragen?", "Nej. Alla priser här är utan premie, eftersom det är Naturvårdsverket som prövar vem som får den.")],
    sida_typ="guide")

# ---------- Snabbare bilder: WebP i två storlekar skapas för varje jpg som saknar dem ----------
try:
    from PIL import Image
    for jpg in sorted((UT / "bilder").glob("*.jpg")):
        for bredd, kval in ((480, 72), (960, 76)):
            mal = UT / "bilder" / f"{jpg.stem}-{bredd}.webp"
            if not mal.exists():   # finns WebP redan (t.ex. genomskinlig frilagd bil) rörs den inte
                im = Image.open(jpg).convert("RGB"); im.thumbnail((bredd, bredd)); im.save(mal, "WEBP", quality=kval, method=6)
except ImportError:
    print("OBS: Pillow saknas – WebP-bilder skapades inte (pip install pillow)")

# ---------- Begagnad privatleasing (egen lista – blandas aldrig med de nya bilarna) ----------
# Data: kalla/begagnad.json, skapas av verktyg/gen_bilweb2.py varje natt. Ändra aldrig för hand.
# Namn, drivmedel och bild sätts av dump.js med samma regler som för de nya bilarna.
BEG = DATA["begagnat"]
def _beg_kort(r):
    eff = int(r["manad"] + (r["insats"] or 0) / r["manader"] + 0.5)
    namn = helnamn(r["marke"], r["modell"])
    version = re.sub("^" + re.escape(r["modell"]) + r"\s*", "", r["namn"], flags=re.I)
    bild = (f'<img src="bilder/{r["foto"]}-480.webp" alt="{html.escape(namn)}" width="480" height="360" loading="lazy" decoding="async">'
            if r["foto"] and (UT / "bilder" / f'{r["foto"]}-480.webp').exists() else f'<span class="begnamnruta">{html.escape(namn)}</span>')
    fakta = [f'Årsmodell {r["ar"]}' if r["ar"] else "Årsmodell: fråga handlaren",
             "Ny bil" if "villkor" in r else f'{r["matare"]:,} mil på mätaren'.replace(",", " ") if r["matare"] is not None else "Mätarställning: fråga handlaren",
             r["drivmedel"] + (" (mildhybrid)" if r["mild"] else ""), f'{r["manader"]} månaders avtal',
             f'{r["mil"]:,} mil/år ingår'.replace(",", " ") if r["mil"] else "Körsträcka: fråga handlaren"]
    insats = f'<span class="beginsats">+ {kr(r["insats"])} i insats</span>' if r["insats"] else '<span class="beginsats">Insats: fråga handlaren</span>' if r["insats"] is None else '<span class="beginsats">Ingen insats</span>'
    plats = html.escape(r["saljare"]) + (f', {html.escape(r["ort"])}' if r["ort"] and r["ort"] not in r["saljare"] else "")
    return f"""      <li class="begkort" data-manader="{r['manader']}">
        <div class="begbild">{bild}</div>
        <div class="beginfo">
          <h3>{html.escape(namn)}{f" <small>{html.escape(version)}</small>" if version else ""}</h3>
          <ul class="begfakta">{"".join(f"<li>{html.escape(x)}</li>" for x in fakta)}</ul>
          <p class="begsaljare">{plats} · annons uppdaterad {html.escape(r["datum"])}</p>
        </div>
        <div class="begpris">
          <b>{kr(r["manad"])}/mån</b>{insats}
          <span class="begeff">Faktisk kostnad {kr(eff)}/mån i {r["manader"]} mån</span>
          <a class="knapp" href="{html.escape(r["url"])}" target="_blank" rel="noopener nofollow">Till annonsen</a>
        </div>
      </li>
"""
_beg = BEG["erbjudanden"]
_begn = {n: sum(1 for r in _beg if r["manader"] == n) for n in (12, 24, 36)}
_begtid = " · ".join(f"{n} mån: {_begn[n]}" for n in (12, 24, 36) if _begn[n])
BEG_FR = [
    ("Vad är begagnad privatleasing?", "Du hyr en bil som redan har körts en tid, till exempel en demobil eller en bil som kommit tillbaka efter ett tidigare leasingavtal. Upplägget är detsamma som för en ny bil: du betalar en månadshyra och lämnar tillbaka bilen när avtalet är slut."),
    ("Varför är avtalen kortare?", "Många handlare erbjuder begagnade bilar på 12 eller 24 månader. Därför står avtalstiden på varje erbjudande, och den faktiska kostnaden räknas på just den avtalstiden."),
    ("Vad ska jag kontrollera innan jag skriver på?", "Bilens skick och mätarställning, vad som gäller för service och garantier, om vagnskadegarantin finns kvar (annars kan du behöva helförsäkring), vilken körsträcka som ingår och vad övermil kostar. Det är alltid handlarens avtal som gäller."),
]
sidor["begagnad-privatleasing.html"] = sida(
    "begagnad-privatleasing.html",
    f"Begagnad privatleasing – {len(_beg)} begagnade bilar hos handlarna ({MANAD}) | Jämföra Privatleasing",
    f"Privatleasa en begagnad bil: {len(_beg)} erbjudanden från handlarna med avtalstid, mätarställning och årsmodell, billigast först. Kontrolleras varje dag.",
    sidhuvud("Begagnad privatleasing", "Begagnade bilar som handlarna erbjuder med privatleasing, billigast först. De hålls helt åtskilda från jämförelsen av nya bilar.", brod((None, "Begagnad privatleasing")))
    + f"""
  <main class="wrap textsida begsida" style="padding: 0 16px;">
    <p class="begsammanfattning"><b>{len(_beg)} erbjudanden</b>{f" ({_begtid})" if _begtid else ""}. Priserna kontrolleras varje dag mot handlarnas annonser. Senaste kontroll: {KONTROLL}.</p>
    <details class="begregler"><summary>Så har vi valt ut dem</summary>
      <p>Bara privatleasing för privatpersoner, avtalstid 12, 24 eller 36 månader som står i annonsen, ett månadspris vi kan belägga och en annons som uppdaterats det senaste halvåret. Den faktiska kostnaden är månadshyran plus en eventuell insats utslagen på avtalstiden. Bilden visar modellen, inte den bil som säljs.</p>
      <p>Avtal med olika längd går inte att jämföra helt rakt av: ett kort avtal kan ha högre månadshyra men binder dig kortare tid.</p>
    </details>
""" + (f'    <h2>Alla erbjudanden, billigast först</h2>\n    <ol class="beglista">\n{"".join(_beg_kort(r) for r in _beg)}    </ol>\n' if _beg else '    <p>Just nu hittar vi inga begagnade bilar med privatleasing som uppfyller kraven. Titta gärna in igen i morgon.</p>\n') + """    <p class="begmer">Vill du hellre ha en ny bil? <a href="alla-bilar.html">Jämför alla nya bilar →</a></p>
    <h2>Frågor och svar</h2>
""" + "".join(f"    <details><summary>{html.escape(q)}</summary><p>{html.escape(a)}</p></details>\n" for q, a in BEG_FR) + """  </main>""",
    aktiv="begagnad-privatleasing.html", sida_typ="begagnad",
    ld=[brod_ld(("begagnad-privatleasing.html", "Begagnad privatleasing")),
        {"@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in BEG_FR]}])

# ---------- Korttidsleasing: nya bilar på 12 eller 24 månader (dec 2026, Eriks beslut) ----------
# Data: kalla/korttid.json, skapas av verktyg/gen_bilweb2.py varje natt. Blandas aldrig in i 36-månadersjämförelsen,
# eftersom faktisk kostnad på olika avtalstider inte går att rangordna rakt av.
KT = DATA["korttid"]   # samma namn- och bildregler som för de nya bilarna, se dump.js
_kt = KT["erbjudanden"]
_ktn = {n: sum(1 for r in _kt if r["manader"] == n) for n in (12, 24)}
KT_FR = [
    ("Vad är korttidsleasing?", "Privatleasing med kortare avtal än de vanliga 36 månaderna, oftast 12 eller 24 månader. Du binder dig kortare tid, men månadshyran är oftast högre än på 36 månader."),
    ("Är det billigare än 36 månader?", "Sällan per månad, men det kan bli billigare totalt om du bara behöver bilen ett år eller två. Jämför vad du betalar under hela avtalet, inklusive insats och avgifter, och tänk på att du kan behöva en ny bil tidigare."),
    ("Varför finns de inte med i den vanliga jämförelsen?", "Vi rangordnar alla nya bilar på samma avtalstid, 36 månader, så att priserna går att jämföra rakt av. Kortare avtal visas därför här, med avtalstiden tydligt utskriven på varje erbjudande."),
]
def _ktbast(n):
    k = [r for r in _kt if r["manader"] == n]
    if not k: return ""
    b = min(k, key=lambda r: r["manad"] + (r.get("insats") or 0) / n)
    mk = f' (<a href="privatleasing-{b["mkey"]}.html">36-månaderspriser</a>)' if b.get("mkey") in MOD else ""
    return f'Billigast på {n} månader är <b>{html.escape(helnamn(b["marke"], b["modell"]))}</b> för <b>{kr(round(b["manad"] + (b.get("insats") or 0) / n))}/mån</b> hos {html.escape(b["saljare"])}{mk}. '
sidor["korttidsleasing.html"] = sida(
    "korttidsleasing.html",
    f"Privatleasing 12 och 24 månader – korttidsleasing ({MANAD})",
    f"Privatleasa en ny bil på kortare tid: {len(_kt)} erbjudanden på 12 eller 24 månader hos handlarna, billigast först. Kontrolleras varje dag.",
    sidhuvud("Korttidsleasing: 12 och 24 månader", "Nya bilar som handlarna erbjuder med kortare avtal än 36 månader, billigast först. De hålls åtskilda från 36-månadersjämförelsen.", brod((None, "Korttidsleasing")))
    + f"""
  <main class="wrap textsida begsida" style="padding: 0 16px;">
    {f'<p class="direktsvar">{_ktbast(12)}{_ktbast(24)}En eventuell insats är utslagen på avtalstiden. Alla annonser anger inte körsträcka och avgifter, så fråga säljaren. Kontrollerat {KONTROLL}.</p>' if _kt else ""}
    <p class="begsammanfattning"><b>{len(_kt)} erbjudanden</b>{f" (12 mån: {_ktn[12]} · 24 mån: {_ktn[24]})" if _kt else ""}. Priserna kontrolleras varje dag mot handlarnas annonser. Senaste kontroll: {KONTROLL}.</p>
    <details class="begregler"><summary>Så har vi valt ut dem</summary>
      <p>Nya bilar med privatleasing för privatpersoner, där avtalstiden 12 eller 24 månader står i annonsen, ett månadspris vi kan belägga och en annons som uppdaterats det senaste halvåret. Den faktiska kostnaden är månadshyran plus en eventuell insats utslagen på avtalstiden. Bilden visar modellen, inte den bil som säljs.</p>
    </details>
""" + (f'    <h2>Alla erbjudanden, billigast först</h2>\n    <ol class="beglista">\n{"".join(_beg_kort(r) for r in _kt)}    </ol>\n' if _kt else '    <p>Just nu hittar vi inga korttidsavtal som uppfyller kraven. Titta gärna in igen i morgon.</p>\n') + """    <p class="begmer">Vill du hellre jämföra vanliga 36-månadersavtal? <a href="billigaste-privatleasing.html">Se alla bilar, billigast först →</a></p>
    <h2>Frågor och svar</h2>
""" + "".join(f"    <details><summary>{html.escape(q)}</summary><p>{html.escape(a)}</p></details>\n" for q, a in KT_FR) + """  </main>""",
    aktiv="alla-bilar.html", sida_typ="korttid",
    ld=[brod_ld(("korttidsleasing.html", "Korttidsleasing")),
        {"@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in KT_FR]}])

# ---------- Skriv ut ----------
# Texter från den ursprungliga sidan som inte stämmer för en ren jämförelsesajt rättas här (gammal text -> ny text)
TEXTFIX = {
    'Från Wikimedia Commons, under fria licenser. Fotograf och licens för varje bild finns under Bildkällor längst ner. Bilden kan visa en annan färg eller årsmodell än i erbjudandet.': 'De flesta kommer från biltillverkarna. Några kommer från Wikimedia Commons under fria licenser. Källan till varje bild finns under Bildkällor längst ner på sidan. Bilden kan visa en annan färg, version eller årsmodell än den i erbjudandet.',
    'Hur stor del av bilens nypris du betalar. Under 40 % är mycket bra, under 45 % bra, upp till 55 % okej och över det dyrt.': 'Hur stor del av bilens nypris du betalar på 36 månader. Det visar hur mycket bil du får för pengarna när bilarna kostar olika mycket från början.',
    'Privatleasing i 36 månader utan kontantinsats, med den körsträcka som står i erbjudandet. Månadspriset inkluderar avi- och adminavgift och eventuell obligatorisk försäkring. Totalkostnaden inkluderar dessutom uppläggningsavgift och eventuell förhöjd första hyra.': 'Privatleasing i 36 månader med den körsträcka som står i erbjudandet. Priset är den faktiska månadskostnaden: hyra, avi- och uppläggningsavgift, eventuell insats eller förhöjd första hyra och eventuell obligatorisk försäkring, delat på 36. Anger annonsen inga avgifter står det ”fråga handlaren”, och då är de inte med.',
    'på Sveriges 5 mest privatleasade bilar 2026': 'Billigaste erbjudandet just nu på fem av Sveriges mest privatleasade bilar 2026.',
    'lägger vi på tillägget när märket har publicerat det.': 'lägger vi på tillägget när säljaren anger det.',
    '<span class="tagg oft">Ingår ofta</span></b><small>Kan läggas till som tillval.</small>': '<span class="tagg nej">Tillkommer oftast</span></b><small>Fråga säljaren vad de kostar.</small>',
    'Vinterhjul ingår sällan i grundpriset men finns ofta som tillval. Väljer du dem i vår konfigurator ser du det nya priset direkt.': 'Vinterhjul ingår sällan i månadshyran. Säljaren kan oftast lägga till dem mot en engångskostnad eller ett tillägg per månad – be om priset innan du skriver på. Ingår de står det på erbjudandet.',
    'Priser, avgifter och tillval hämtas från märkenas och handlarnas egna sidor och kontrolleras dagligen.': 'Priser, avgifter och villkor hämtas från märkenas och handlarnas egna sidor och kontrolleras dagligen.',
    'vinterhjul om du inte väljer dem som tillval, och kostnader': 'vinterhjul (om de inte ingår), din bilförsäkring, och kostnader',
    'boka en provkörning innan du skickar din beställning. Länken': 'boka en provkörning innan du skriver på avtalet. Länken',
    'Där väljer du färg och tillval, och leasingbolaget': 'Där väljer du färg och utrustning, och leasingbolaget',
    'Vi jämför i dag bara nya bilar. Fyll gärna i "Hittar du inte din bil?" så hör vi av oss.': 'Våra jämförelser gäller nya bilar, men begagnade bilar med privatleasing hos handlarna har en <a href="begagnad-privatleasing.html">egen lista</a>.',
    'Vi jämför i dag bara nya bilar. Fyll gärna i &quot;Hittar du inte din bil?&quot; så hör vi av oss.': 'Våra jämförelser gäller nya bilar, men begagnade bilar med privatleasing hos handlarna har en <a href="begagnad-privatleasing.html">egen lista</a>.',
    '<summary>Hur räknar ni ut bästa erbjudande?</summary><p>Vi delar det du betalar till leasingbolaget under 36 månader med bilens nypris. Exempel: betalar du 100 000 kr för en bil som kostar 250 000 kr blir det 40 %. Nypriset är märkets eller handlarens ordinarie pris (inkl. moms) för samma version.</p>':
        '<summary>Hur rangordnar ni erbjudandena?</summary><p>Efter faktisk månadskostnad: allt du betalar till säljaren på 36 månader – hyra, insats eller förhöjd första hyra, uppläggningsavgift, aviavgift och obligatorisk försäkring – delat på 36. Billigast hamnar överst. Ingen kan betala för en bättre plats. För erbjudanden där vi vet bilens nypris kan du också sortera på ”Mest bil för pengarna”: hur stor del av nypriset du betalar på 36 månader.</p>',
    'Märker du att du kör mer kan du ofta ändra körsträckan under avtalstiden – det blir oftast billigare än att betala övermil i efterhand.': 'Vissa leasingbolag låter dig ändra körsträckan under avtalstiden, andra inte – fråga innan du skriver på. Att välja rätt körsträcka från början är oftast billigare än att betala övermil i efterhand.',
    'Privatleasing kräver ingen kontantinsats. Vissa kampanjer bygger på en förhöjd första hyra – den räknar vi alltid in i totalkostnaden och visar tydligt.': 'De flesta erbjudanden kräver ingen kontantinsats. Vissa bygger på en insats eller förhöjd första hyra – den räknar vi alltid in i den faktiska kostnaden och visar tydligt på erbjudandet.',
    'Ny bil utan kontantinsats': 'Ny bil, oftast utan kontantinsats',
    '<small>Du betalar en fast månadskostnad.</small>': '<small>Du betalar en månadshyra i stället för att köpa bilen.</small>',
    'och körsträckan går normalt inte att ändra under avtalet.': 'och det är inte säkert att körsträckan går att ändra under avtalet.',
    'och du kan normalt inte ändra körsträckan under avtalet.': 'och det är inte säkert att du kan ändra körsträckan under avtalet.',
}
# All kod i EN fil (paket.js): sidan hämtar en fil i stället för fem – snabbare och topplistan ritas direkt.
# De enskilda filerna finns kvar (foretag.js används av villkorssidorna, prishistorik.js av prisbevakningen).
import json as _json
# Alla erbjudanden i kompakt form för Leasinghjälpens arbetsverktyg (leasinghjalp.php?u=…). Bara offentliga uppgifter.
_kontakter = _json.loads((HIT / "saljare.json").read_text(encoding="utf-8"))
def _snyckel(b): return (b["kalla"] + "|" + b["marke"]) if "hedinautomotive.se" in b["url"] else re.sub(r" \(via Bilweb\)$", "", b["kalla"])
(UT / "erbjudanden.json").write_text(_json.dumps({"kontroll": KONTROLL, "rader": [
    {"k": b["mkey"], "mk": b["marke"], "mn": b["mnamn"], "v": b["modell"], "f": b["foto"], "d": b["drivmedel"], "ka": b["kaross"],
     "pr": b["manad"], "m": b["m"], "eff": b["eff"], "tot": b["total"], "st": b["start"], "adm": b["adm"], "ins": b["forhojd"], "fo": b["forsakring"],
     "mil": b["mil"], "mo": b["milokand"], "ao": b.get("avgokand", False), "np": b["nypris"], "lan": b["lan"], "lok": b["lokal"], "ort": b["ort"],
     "s": SALJARE(b), "u": b["url"], "ep": (_kontakter.get(_snyckel(b)) or {}).get("epost", ""), "tel": (_kontakter.get(_snyckel(b)) or {}).get("visa", "")}
    for b in BILAR]}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
(UT / "saljare.js").write_text("// Säljarnas telefon och e-post – som de själva visar i sina annonser. Byggs av verktyg/gen_kontakt.py.\nconst SALJARE = " + _json.dumps(_json.loads((HIT / "saljare.json").read_text(encoding="utf-8")), ensure_ascii=False, separators=(",", ":")) + ";\n", encoding="utf-8")
PAKET = "\n;\n".join((UT / f).read_text(encoding="utf-8") for f in ("foretag.js", "affiliate.js", "bildkalla.js", "prishistorik.js", "saljare.js")) + "\n;\n" + (HIT / "app.js").read_text(encoding="utf-8")
(UT / "paket.js").write_text(PAKET, encoding="utf-8")
PVER = hashlib.md5((PAKET + (HIT / "stil.css").read_text(encoding="utf-8")).encode("utf-8")).hexdigest()[:8]
MALLDATUM = "2026-12-23"   # senaste gången sidornas innehåll gjordes om – ändra bara vid större omarbetning, så att lastmod i sajtkartan är sann
# ---------- Modeller utan erbjudanden just nu ----------
# Servern raderar aldrig gamla filer, så en modell som försvinner måste få en ny sida – annars ligger gamla priser kvar och Google skickar folk dit.
# modellnamn.json fylls på vid varje bygge med märke, namn och kaross, så att sidan kan byggas även när modellen är borta.
NAMNFIL = HIT / "modellnamn.json"
_mnamn = json.loads(NAMNFIL.read_text(encoding="utf-8"))
_mnamn.update({k: [v[0]["marke"], v[0]["mnamn"], KAROSS_AV.get(k) or ""] for k, v in MOD.items()})
NAMNFIL.write_text(json.dumps(_mnamn, ensure_ascii=False, indent=0, sort_keys=True), encoding="utf-8")
_omdir = set(re.findall(r"\^(privatleasing-[a-z0-9-]+)\\\.html\$", (UT / ".htaccess").read_text(encoding="utf-8")))
UTGANGNA = sorted(k for k in _mnamn if k not in MOD and f"privatleasing-{k}" not in _omdir)
for k in UTGANGNA:
    mk, mn, kar = _mnamn[k]; hn = helnamn(mk, mn); hel = html.escape(hn); fil = f"privatleasing-{k}.html"
    sist = HIST[k][-1] if HIST.get(k) else None
    dat = f"{int(sist[0][8:])} {['januari','februari','mars','april','maj','juni','juli','augusti','september','oktober','november','december'][int(sist[0][5:7]) - 1]} {sist[0][:4]}" if sist else ""
    lika = sorted((q for q in MOD if kar and KAROSS_AV.get(q) == kar), key=lambda q: abs(stats(MOD[q])["min"] - (sist[1] if sist else 5000)))[:6]
    samma = [q for q in sorted(MOD) if MOD[q][0]["marke"] == mk][:12]
    grid = lambda ks: '<div class="markegrid">' + "".join(f'<a href="privatleasing-{q}.html"><b>{html.escape(helnamn(MOD[q][0]["marke"], MOD[q][0]["mnamn"]))}</b><small>från {kr(stats(MOD[q])["min"])}/mån</small></a>' for q in ks) + "</div>"
    mlank = (MFIL(mk), html.escape(mk))   # märkessidan finns alltid, även när märket saknar erbjudanden
    sidor[fil] = sida(fil, f"Privatleasing {hn} – inga erbjudanden just nu | Jämföra Privatleasing",
        f"Just nu hittar vi ingen privatleasing på {hn} hos märket eller handlarna. Se liknande bilar och andra modeller från {mk}.",
        sidhuvud(f"Privatleasing {hel}", "Just nu finns inga erbjudanden på den här modellen.", brod(("marken.html", "Märken"), mlank, (None, html.escape(mn))))
        + '\n  <main class="wrap jmfsida" style="padding: 0 16px;"><p class="direktsvar">Vi letar hos märket och handlarna varje dag. '
        + (f"Senast vi hittade {hel} var {dat}, då från {kr(sist[1])}/mån i faktisk kostnad. Det priset gäller inte längre. " if sist else "") + "Dyker bilen upp igen visas erbjudandena här.</p>"
        + (f'<h2 class="ortrub">Liknande bilar som finns nu</h2>{grid(lika)}' if lika else "") + (f'<h2 class="ortrub">Andra modeller från {html.escape(mk)}</h2>{grid(samma)}' if samma else "")
        + '<p><a class="knapp" href="alla-bilar.html">Se alla bilar</a></p></main>', aktiv="marken.html", sida_typ="utgangen", ld=[brod_ld(("marken.html", "Märken"), (MFIL(mk), f"Privatleasing {mk}"), (fil, hn))])
# Samma sak när ett helt märke försvinner: märkessidan får inte ligga kvar med gamla priser
UTGANGNA_MARKEN = sorted({v[0] for v in _mnamn.values()} - {v[0]["marke"] for v in MOD.values()})
for mk in UTGANGNA_MARKEN:
    fil = MFIL(mk); hel = html.escape(mk)
    if fil in sidor or fil[:-5] in _omdir: continue
    egna = [k for k in UTGANGNA if _mnamn[k][0] == mk]
    sidor[fil] = sida(fil, f"Privatleasing {mk} – inga erbjudanden just nu | Jämföra Privatleasing",
        f"Just nu hittar vi ingen privatleasing på {mk} hos märket eller handlarna. Se andra märken och modeller.",
        sidhuvud(f"Privatleasing {hel}", "Just nu finns inga erbjudanden på det här märket.", brod(("marken.html", "Märken"), (None, hel)))
        + '\n  <main class="wrap jmfsida" style="padding: 0 16px;"><p class="direktsvar">Vi letar hos märket och handlarna varje dag. Dyker det upp ett erbjudande visas det här.</p>'
        + ('<h2 class="ortrub">Modeller vi har haft med</h2><div class="katlankar radbryt">' + "".join(f'<a href="privatleasing-{k}.html">{html.escape(helnamn(mk, _mnamn[k][1]))}</a>' for k in egna) + "</div>" if egna else "")
        + '<h2 class="ortrub">Andra märken</h2><div class="katlankar radbryt">' + "".join(f'<a href="{MFIL(m)}">{html.escape(m)}</a>' for m in sorted({v[0]["marke"] for v in MOD.values()}, key=str.lower)) + "</div>"
        + '<p><a class="knapp" href="alla-bilar.html">Se alla bilar</a></p></main>', aktiv="marken.html", sida_typ="utgangen", ld=[brod_ld(("marken.html", "Märken"), (fil, mk))])
# ---------- Infosidorna: samma topp, meny och sidfot som resten. Texten ligger i kalla/info/*.html (titel, beskrivning och rubrik överst) ----------
INFOSIDOR = []
for _f in sorted((HIT / "info").glob("*.html")):
    _t = _f.read_text(encoding="utf-8")
    _huv = dict(re.findall(r"<!-- (titel|beskrivning|rubrik): (.*?) -->\n", _t)); _t = re.sub(r"<!-- (?:titel|beskrivning|rubrik): .*? -->\n", "", _t)
    _brodn = _huv["rubrik"]
    _s = sida(_f.name, _huv["titel"], _huv["beskrivning"], sidhuvud(_huv["rubrik"], "", brod((None, _brodn))).replace("\n      <p></p>", "")
        + f'\n  <main class="wrap textsida infosida">\n{_t}  </main>', sida_typ="info", ld=None if _f.name == "404.html" else [brod_ld((_f.name, _brodn))])
    if _f.name == "404.html":   # visas på vilken adress som helst: länkar och filer måste utgå från roten, och sidan ska inte indexeras
        _s = re.sub(r'  <link rel="canonical"[^\n]*\n', "", _s).replace('content="index, follow"', 'content="noindex"').replace('<meta charset="utf-8">', '<meta charset="utf-8">\n  <base href="/">', 1)
    sidor[_f.name] = _s; INFOSIDOR.append(_f.name)
print(len(UTGANGNA), "modeller utan erbjudanden:", ", ".join(UTGANGNA))
_traff = {k: 0 for k in TEXTFIX}
for fil, text in sidor.items():
    text = text.replace("__VER__", PVER)
    for gammal, ny in ({} if fil in INFOSIDOR else TEXTFIX).items():
        if gammal in text: _traff[gammal] += 1; text = text.replace(gammal, ny)
    if fil == "fragor.html":
        _i = text.index('id="fragor"'); _j = text.index("</section>", _i)
        _del = re.sub(r"<summary>(.*?)</summary>", lambda m: f'<summary><h2>{FRAGOR_RUBRIK.get(m.group(1), m.group(1))}</h2></summary>', text[_i:_j])
        text = text[:_i] + _del + text[_j:]
        # FAQPage byggs av den färdiga texten, så att den alltid är ordagrant samma som det som syns
        _ren = lambda t: re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", "", t))).strip()
        _fl = {"@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": _ren(q), "acceptedAnswer": {"@type": "Answer", "text": _ren(a)}}
               for q, a in re.findall(r"<summary><h2>(.*?)</h2></summary>(.*?)</details>", _del, re.S)]}
        _ld = json.dumps({"@context": "https://schema.org", "@graph": [_fl, brod_ld(("fragor.html", "Frågor & svar"))]}, ensure_ascii=False)
        text = re.sub(r'<script type="application/ld\+json">.*?</script>', lambda m: f'<script type="application/ld+json">{_ld}</script>', text, count=1, flags=re.S)
    text = re.sub(r"\b(\d)(\d{3})(?= (?:privatleasing)?erbjudanden\b| st\))", r"\1 \2", text)   # 2509 erbjudanden -> 2 509 erbjudanden
    text = re.sub(r"(<b>\d{1,3}) (\d{3} kr)", "\\1\u00a0\\2", text)   # priser i fetstil bryts inte mitt i talet
    text = re.sub(r"(<td[^>]*>(?:<b>)?)([^<]*\d kr)(?=<)", lambda m: m.group(1) + m.group(2).replace(" ", "\u00a0") if len(m.group(2)) < 14 else m.group(0), text)   # 2 995 kr bryts aldrig i en tabell
    text = re.sub(r"\s*[→↗](?=</a>|</b>)", "", text)   # inga pilar i länktexter
    text = re.sub(r'<table class="topptab">(?=\s*(?:<thead>)?\s*<tr><th[^>]*>(?!#))', '<table class="topptab utannr">', text)   # första spalten är text, inte ett nummer
    text = text.replace('id="markelankar"></div>', 'id="markelankar">' + MARKE_STATISK + "</div>")   # listan finns i sidan direkt – inget hopp när den laddas
    text = text.replace("MG MG4", "MG4")   # så skrivs namnet, se helnamn()
    text = text.replace('href="index.html"', 'href="./"')   # en adress till startsidan
    (UT / fil).write_text(text, encoding="utf-8")
# Gamla jämförelsesidor skickas vidare med 301 i .htaccess (nedan). Filerna tas bort ur paketet.
for _f in UT.glob("jamfor-*-eller-*.html"):
    if _f.name not in sidor: _f.unlink()
_ht = (UT / ".htaccess").read_text(encoding="utf-8")
_a, _b = "# >>> byggs av build.py: jämförelsesidor och startsidan", "# <<< build.py"
_block = (_a + "\nRewriteCond %{THE_REQUEST} \\s/index\\.html[\\s?]\nRewriteRule ^index\\.html$ https://jamforprivatleasing.se/ [R=301,L]\n"
          + "RewriteCond %{REQUEST_URI} !^/(" + "|".join(parfil(p)[:-5] for p in FASTA_PAR) + ")\\.html$\n"
          # Ortssidor med för få bilar just nu: tillfällig hänvisning (302), eftersom sidan kan komma tillbaka
          + "".join(f"RewriteRule ^privatleasing-{o[0]}\\.html$ https://jamforprivatleasing.se/alla-bilar.html [R=302,L]\n" for o in ORTSIDOR if f"privatleasing-{o[0]}.html" not in sidor)
          + "RewriteRule ^jamfor-(.+)-eller-(.+)\\.html$ https://jamforprivatleasing.se/jamfor-bilar.html?m=$1,$2 [R=301,L]\n" + _b)
if _a in _ht: _ht = _ht[:_ht.index(_a)] + _block + _ht[_ht.index(_b) + len(_b):]
else: _ht = _ht.replace("# Sammanslagna modellsidor:", _block + "\n\n# Sammanslagna modellsidor:", 1)
assert _block in _ht
(UT / ".htaccess").write_text(_ht, encoding="utf-8")
# En sida som finns får aldrig skickas vidare, och målet måste finnas – annars hamnar besökaren i en slinga eller på 404.
for _fr, _ti in re.findall(r"RewriteRule \^(privatleasing-[a-z0-9-]+)\\\.html\$ https://jamforprivatleasing\.se/(\S+) \[R=301", _ht):
    if _fr + ".html" in sidor or _ti not in sidor: print("FEL I .HTACCESS:", _fr, "->", _ti, "– ta bort eller rätta regeln")
print("Texträttningar utan träff:", [k[:50] for k, v in _traff.items() if not v])
# for-handlare.html togs bort 8 dec 2026 (Eriks beslut) – ligger kvar på servern, så den pekar till startsidan och indexeras inte.
(UT / "for-handlare.html").write_text('<!doctype html><html lang="sv"><head><meta charset="utf-8"><meta name="robots" content="noindex">'
    '<link rel="canonical" href="' + DOMAN + '"><meta http-equiv="refresh" content="0; url=index.html"><title>Jämföra Privatleasing</title></head>'
    '<body><p><a href="index.html">Till Jämföra Privatleasing</a></p></body></html>\n', encoding="utf-8")
# En html-sida i site/ som bygget inte skriver ligger kvar med gamla priser
for _o in ORTSIDOR:
    if f"privatleasing-{_o[0]}.html" not in sidor: (UT / f"privatleasing-{_o[0]}.html").unlink(missing_ok=True)
_kvar = [f.name for f in UT.glob("*.html") if f.name not in sidor and f.name not in ("for-handlare.html", "basta-privatleasing.html") and not f.name.startswith("google") and f.name[:-5] not in _omdir]
if _kvar: print("GAMLA SIDOR SOM INTE BYGGS LÄNGRE (rätta eller lägg 301):", ", ".join(_kvar))
# stil.css utan kommentarer och indrag (mindre att hämta); källan i kalla/ är oförändrad
_css = re.sub(r"/\*.*?\*/", "", (HIT / "stil.css").read_text(encoding="utf-8"), flags=re.S)
(UT / "stil.css").write_text("\n".join(r.strip() for r in _css.splitlines() if r.strip()) + "\n", encoding="utf-8")
shutil.copy(HIT / "app.js", UT / "app.js")

ovriga = []
prio = {"min-basta-leasing.html": "0.7", "index.html": "1.0", "alla-bilar.html": "0.9", "begagnad-privatleasing.html": "0.8", "kampanjer.html": "0.9", "marken.html": "0.7", "guide.html": "0.6", "fragor.html": "0.6"}
rader = []
for fil in [f for f in sidor if f not in ("mina-sidor.html", "leasinghjalp.html", "404.html")] + ovriga:
    loc = DOMAN + ("" if fil == "index.html" else fil)
    if fil.startswith("privatleasing-") and (fil[14:-5] in UTGANGNA or fil in map(MFIL, UTGANGNA_MARKEN)): continue
    p = prio.get(fil, "0.8" if fil.startswith("privatleasing-") else "0.2")
    _h = HIST.get(fil[14:-5], []) if fil[14:-5] in MOD else []
    _lm = next((_h[n][0] for n in range(len(_h) - 1, 0, -1) if _h[n][1:] != _h[n - 1][1:]), _h[0][0]) if _h else DATUM
    rader.append(f"  <url><loc>{loc}</loc><lastmod>{max(_lm, MALLDATUM)}</lastmod><priority>{p}</priority></url>")
(UT / "sitemap.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + "\n".join(rader) + "\n</urlset>\n", encoding="utf-8")
ai_skriv_filer()   # llms.txt och manifest.json (ai-schema)
print(len(sidor), "sidor byggda:", ", ".join(sidor))
# Datakontroll: varnar i loggen men stoppar aldrig bygget
try:
    import sys; sys.dont_write_bytecode = True; sys.path.insert(0, str(HIT.parent / "verktyg"))
    import kontroll; kontroll.kontrollera(DATA)
except Exception as fel: print("Datakontrollen kunde inte köras:", fel)
