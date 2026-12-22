#!/usr/bin/env python3
"""Tester av besökarfunktionerna: mina val, sökförslag, frågor till säljaren och dela.
Kör efter python3 kalla/build.py:  python3 verktyg/test_funktioner.py [port] [mapp för skärmbilder]
Kopierar site/ till /tmp/funktioner, startar en egen server och blockerar alla anrop till andra sidor. Slutar med felkod 1 om något är fel."""
import functools, http.server, pathlib, re, shutil, sys, threading
from playwright.sync_api import sync_playwright

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8806
BILD = pathlib.Path(sys.argv[2]) if len(sys.argv) > 2 else None
ROT, KAT = pathlib.Path(__file__).resolve().parent.parent / "site", pathlib.Path("/tmp/funktioner")
shutil.rmtree(KAT, ignore_errors=True); shutil.copytree(ROT, KAT)
class Tyst(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
class Srv(http.server.ThreadingHTTPServer):
    def handle_error(self, *a): pass   # webbläsaren avbröt en hämtning
srv = Srv(("127.0.0.1", PORT), functools.partial(Tyst, directory=str(KAT)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
B = f"http://127.0.0.1:{PORT}/"
fel, antal = [], 0
def koll(namn, ok, info=""):
    global antal; antal += 1
    if not ok: fel.append(namn); print("FEL ", namn, str(info)[:300])
tal = lambda t: int(re.sub(r"\D", "", t) or 0)

def ny(b, bredd=390, tema="ljus", **k):
    c = b.new_context(viewport={"width": bredd, "height": 844 if bredd < 600 else 900}, **k)
    c.route("**/*", lambda r: r.continue_() if r.request.url.startswith(B) else r.abort())
    c.add_init_script(f"if(!localStorage.jp_tema)localStorage.jp_tema='{tema}'")
    pg = c.new_page(); pg.on("pageerror", lambda e: koll("JS-fel " + pg.url, False, e)); return pg
def ga(pg, sida):
    pg.goto(B + sida, wait_until="load"); pg.wait_for_timeout(250)
    try: pg.get_by_text("Bara nödvändiga").click(timeout=600)
    except Exception: pass
def bred(pg, namn): koll(namn + ": ingen sidscroll", pg.evaluate("document.documentElement.scrollWidth<=innerWidth"))
def foto(pg, namn, el=None):
    if BILD: (pg.locator(el).first if el else pg).screenshot(path=str(BILD / (namn + ".png")))

def mina_val(b):
    pg = ny(b); ga(pg, "alla-bilar.html")
    pris0 = tal(pg.locator("#lista .month").first.inner_text().split("/")[0])
    pg.locator("#minaval summary").click(); pg.fill("#forsakring", "600"); pg.locator("#forsakring").blur()
    koll("försäkring läggs på priset", tal(pg.locator("#lista .month").first.inner_text().split("/")[0]) == pris0 + 600)
    pg.select_option("#mil", "2000"); pg.wait_for_timeout(100)
    koll("summering säger hur många som har pris", "har pris för 2 000 mil/år" in pg.locator("#summary").inner_text().replace("\xa0", " "), pg.locator("#summary").inner_text())
    d = pg.evaluate("""()=>{antalVisas=999;rita();return [...document.querySelectorAll('#lista article')].map(a=>[!!a.querySelector('.rank'),a.innerText.includes('fråga handlaren</div>')||/pris för 2\\s000 mil: fråga/.test(a.innerText)])}""")
    koll("bil utan pris för fler mil får aldrig placering", d and not any(x[0] and x[1] for x in d))
    forsta_utan = next((i for i, x in enumerate(d) if x[1]), len(d)); koll("bilar utan pris ligger sist", all(x[1] for x in d[forsta_utan:]))
    koll("körsträckan ligger inte kvar i adressen", "mil=" not in pg.url)
    pg.reload(); pg.wait_for_timeout(300); koll("valen finns kvar efter omladdning", "2 000 mil/år · försäkring 600 kr" in pg.locator("#mvtext").inner_text().replace("\xa0", " "))
    # modellsidan: samma val, rätt uträkning, inget "Billigast" utan pris
    ok = pg.evaluate("Object.keys(MODELLER).find(k=>MODELLER[k].some(b=>b.mer&&b.mer[2000]&&!b.milharledd)&&MODELLER[k].some(b=>!b.mer&&b.mil<2000))")
    utan = pg.evaluate("Object.keys(MODELLER).find(k=>MODELLER[k].length>2&&MODELLER[k].every(b=>!b.mer&&b.mil<2000))")
    ga(pg, f"privatleasing-{ok}.html"); r = pg.evaluate(f"""()=>{{const g=MODELLER['{ok}'].filter(b=>!b.milokand&&!(b.milharledd&&b.mil<2000)).map(b=>[b,manadFor(b,2000)]).filter(x=>x[1]!=null);
      return Math.round(Math.min(...g.map(([b,p])=>((p+(b.forsakring||600))*36+b.start+b.forhojd)/36)))}}""")
    koll("modellsidans pris = säljarens pris för 2 000 mil + försäkring", tal(pg.locator(".jmfkort.bast .jk-pris b").first.inner_text()) == r, r)
    pg.locator("#minaval summary").click(); pg.fill("#vhjul", "300"); pg.locator("#vhjul").blur()
    r2 = pg.evaluate(f"""()=>{{const g=MODELLER['{ok}'].filter(b=>!b.milokand&&!(b.milharledd&&b.mil<2000)).map(b=>[b,manadFor(b,2000)]).filter(x=>x[1]!=null);
      return Math.round(Math.min(...g.map(([b,p])=>((p+(b.forsakring||600)+(hjulLage(b)==='i'?0:b.vinterpris||300))*36+b.start+b.forhojd)/36)))}}""")
    koll("vinterhjul: säljarens pris går före, ingår = 0 kr", tal(pg.locator(".jmfkort.bast .jk-pris b").first.inner_text()) == r2, r2)
    bred(pg, "modellsida med val"); foto(pg, "funktioner-1-mina-val-mobil")
    ga(pg, f"privatleasing-{utan}.html"); koll("ingen Billigast när ingen säljare har pris", pg.locator(".jmfkort.bast").count() == 0 and "Ingen säljare anger pris" in pg.locator(".mvsaknas").inner_text())
    pg.locator(".mvsaknas button").click(); koll("tillbaka till annonsernas körsträcka", pg.locator(".mvsaknas").count() == 0 and pg.evaluate("JSON.parse(localStorage.jp_val).mil") == 1000)
    ga(pg, "jamfor-bilar.html?m=kia-ev3,volvo-ex30"); koll("jämförelsen har egna val", "Kostnad med dina val" in pg.locator("#sidavid").inner_text()); bred(pg, "jämförelsen")
    ga(pg, "alla-bilar.html?mil=1500"); koll("mil i en delad länk gäller i listan", pg.input_value("#mil") == "1500" and "1 500 mil/år" in pg.locator("#mvtext").inner_text().replace("\xa0", " ")); koll("delad länk ändrar inte sparat val", pg.evaluate("JSON.parse(localStorage.jp_val).mil") == 1000)
    # gammal försäkring följer med, trasigt minne kraschar inte
    pg.evaluate("localStorage.removeItem('jp_val');localStorage.setItem('jp_fors','450')"); ga(pg, "alla-bilar.html"); koll("gammalt försäkringsbelopp följer med", "450 kr" in pg.locator("#mvtext").inner_text())
    pg.evaluate("localStorage.setItem('jp_val','{trasig')"); ga(pg, "alla-bilar.html"); koll("trasigt minne ger standardval", "1 000 mil/år" in pg.locator("#mvtext").inner_text().replace("\xa0", " "))
    d = ny(b, 1280, "mork"); ga(d, "privatleasing-suv.html"); d.locator("#minaval summary").click(); bred(d, "lista dator"); foto(d, "funktioner-1-mina-val-dator-mork")

def sokning(b):
    pg = ny(b); ga(pg, "./"); f = pg.locator("#startsok input")
    adr = lambda t: pg.evaluate("t=>(f=>f[0]&&f[0].href)(sokForslag(t))", t)
    for t, ska in [("suv under 4000", "alla-bilar.html?max=4000&kaross=SUV"), ("suv", "privatleasing-suv.html"), ("under 3 000 kr", "privatleasing-under-3000.html"), ("elbil göteborg", "alla-bilar.html?driv=El&lan=V%C3%A4stra+G%C3%B6taland"),
                   ("7 sits", "alla-bilar.html?q=7+sits"), ("sju säten elbil", "alla-bilar.html?q=7+sits&driv=El"), ("volvo", "privatleasing-volvo.html"), ("vw", "privatleasing-volkswagen.html"), ("ex30", "privatleasing-volvo-ex30.html"),
                   ("id4", "privatleasing-volkswagen-id-4.html"), ("peugeot 2008", "privatleasing-peugeot-2008.html"), ("kia kombi", "alla-bilar.html?marke=Kia&kaross=Kombi"), ("laddhybrid 1500 mil", "alla-bilar.html?driv=Laddhybrid&mil=1500")]:
        koll("sökning: " + t, adr(t) == ska, adr(t))
    for t, r in (("volksvagen golf", "q=golf&marke=Volkswagen"), ("skoda elrok", "q=elroq"), ("4000", "under-4000"), ("begagnad", "begagnad-privatleasing"), ("utan insats", "utan-insats"), ("elbil 24 månader", "korttidsleasing")):
        x = pg.evaluate("t=>{const a=amne(t);return a?a.href:fragaAdress(tolkaFraga(t))}", t); koll("sökning: " + t, r in x, x)
    koll("stavning: okända ord ändras inte", pg.evaluate("['porsche','svart','kyrkhult','xc40'].every(o=>rattaOrd(o)===o)"))
    koll("inga träffar ger närmaste sökning", pg.evaluate("(narmaste('polestar 2')||{}).href") == "privatleasing-polestar.html")
    koll("ingen träff ger inga förslag", pg.evaluate("sokForslag('zzzz').length+sokForslag('<img src=x>').length") == 0)
    # antalet i förslaget = antalet i listan
    for t in ("suv under 4000", "elbil göteborg", "7 sits", "kia kombi", "laddhybrid 1500 mil"):
        ga(pg, "./"); info = pg.evaluate("t=>sokForslag(t)[0]", t); ga(pg, info["href"]); koll("antal stämmer: " + t, tal(info["info"]) == tal(pg.locator("#summary b").first.inner_text()), info)
    # tangentbord och skärmläsare
    ga(pg, "./"); f.click(); f.press_sequentially("tig"); koll("listan öppnas", f.get_attribute("aria-expanded") == "true" and pg.locator("#sokforslag").is_visible())
    f.press("ArrowDown"); koll("pil ner markerar", f.get_attribute("aria-activedescendant") == "sf0" and pg.locator("#sf0").get_attribute("aria-selected") == "true")
    f.press("Escape"); koll("Esc stänger och behåller texten", not pg.locator("#sokforslag").is_visible() and f.input_value() == "tig")
    f.press("ArrowDown"); pg.wait_for_timeout(700); koll("skärmläsaren får antalet", "förslag" in pg.locator("#soksvar").inner_text()); f.press("Enter"); pg.wait_for_load_state(); koll("Enter öppnar förslaget", "tiguan" in pg.url, pg.url)
    ga(pg, "./"); f.fill("suv under 4000"); bred(pg, "startsida med förslag"); foto(pg, "funktioner-2-sokforslag-mobil"); f.press("Enter"); pg.wait_for_load_state(); koll("Enter utan val använder filtren", "max=4000&kaross=SUV" in pg.url, pg.url)
    ga(pg, "./"); f.fill("ioniq"); pg.locator("#sokforslag a").first.click(); pg.wait_for_load_state(); koll("klick öppnar modellen", "ioniq" in pg.url, pg.url)
    ga(pg, "alla-bilar.html?q=suv under 4000"); koll("listans sökfält föreslår rätt filter", "SUV" in pg.locator(".ingatraff a").first.inner_text() if pg.locator(".ingatraff a").count() else False)
    d = ny(b, 1280, "mork"); ga(d, "./"); d.locator("#startsok input").fill("volvo"); d.keyboard.press("ArrowDown"); foto(d, "funktioner-2-sokforslag-dator-mork")
    koll("hela förslagslistan syns", d.evaluate("(()=>{const r=document.querySelector('#sokforslag').lastElementChild.getBoundingClientRect(),e=document.elementFromPoint(r.left+30,r.top+20);return !!(e&&e.closest('#sokforslag'))})()"))

def fragor(b):
    pg = ny(b, permissions=["clipboard-read", "clipboard-write"]); ga(pg, "alla-bilar.html")
    ut = pg.evaluate("""()=>{const f=[];BILAR.forEach(r=>{const t=saljarFragor(r).join(' ');
      if(!!r.milokand!==/Hur många mil per år ingår/.test(t))f.push('mil '+r.url); if(!!r.avgokand!==/uppläggningsavgift/.test(t))f.push('avgift '+r.url);
      if((r.service==null)!==/Ingår service/.test(t))f.push('service '+r.url); if((r.vinterhjul==='i'||r.vinterpris)&&/vinterhjul/i.test(t))f.push('hjul '+r.url); if(r.overmil&&/kör mer/.test(t))f.push('övermil '+r.url);
      if(/undefined|null|NaN/.test(fragText(r)+kontaktText(r,'','')))f.push('text '+r.url)});return f}""")
    koll("bara frågor om det som saknas i annonsen", not ut, ut[:3])
    k = pg.evaluate("Object.keys(MODELLER).find(k=>MODELLER[k].length>3&&MODELLER[k].every(b=>b.milokand||b.avgokand)&&MODELLER[k].some(b=>arMobil((saljarKontakt(b)||{}).tel)))") or "kia-ev3"
    ga(pg, f"privatleasing-{k}.html"); ruta = pg.locator(".jmffragor").first; n = tal(ruta.locator("summary").inner_text()); ruta.locator("summary").click(); pg.wait_for_timeout(100)
    koll("antalet frågor stämmer", ruta.locator("li").count() == n and n > 0); ruta.locator("[data-fragkopiera]").click(); pg.wait_for_timeout(150)
    t = pg.evaluate("navigator.clipboard.readText()"); koll("frågorna kopieras", "undrar jag:" in t and f"{n}. " in t and "Annons: https://" in t, t); koll("besked om kopieringen", "Kopierat" in ruta.locator(".fragsvar").inner_text())
    koll("mejllänk", (ruta.locator("[data-fragsatt=mejl]").get_attribute("href") or "").startswith("mailto:")); bred(pg, "frågor"); foto(pg, "funktioner-3-fragor-mobil", ".jmfkort")
    d = ny(b, 1280, "mork"); ga(d, f"privatleasing-{k}.html"); d.locator(".jmffragor summary").first.click(); d.wait_for_timeout(100); foto(d, "funktioner-3-fragor-dator-mork", ".jmfkort")

def delning(b):
    pg = ny(b, 1280, permissions=["clipboard-read", "clipboard-write"]); las = lambda: pg.evaluate("navigator.clipboard.readText()")
    ga(pg, "alla-bilar.html?driv=El&visa=24"); pg.evaluate("localStorage.setItem('jp_val','{\"mil\":1500,\"fors\":600}')"); ga(pg, "alla-bilar.html?driv=El&visa=24")
    pg.locator("[data-dela=lista]").click(); pg.wait_for_timeout(150); koll("listans länk har filter och mil men inga belopp", las() == B + "alla-bilar.html?driv=El&mil=1500", las()); foto(pg, "funktioner-4-dela-lista-dator")
    ga(pg, "privatleasing-kia-ev3.html?utm_source=x"); pg.locator("[data-dela=modell]").click(); pg.wait_for_timeout(150); koll("modellens länk är ren", las() == B + "privatleasing-kia-ev3.html", las())
    ga(pg, "jamfor-bilar.html?m=kia-ev3,volvo-ex30"); pg.locator("[data-dela=jamforelse]").click(); pg.wait_for_timeout(150); koll("jämförelsens länk", las().endswith("?m=kia-ev3,volvo-ex30"), las())
    m = ny(b, 390, "mork", has_touch=True, is_mobile=True); m.add_init_script("navigator.share=d=>{window.delat=d;return Promise.resolve()}"); ga(m, "privatleasing-kia-ev3.html")
    m.locator("[data-dela=modell]").click(); koll("telefonens delningsruta används", m.evaluate("window.delat&&window.delat.url") == B + "privatleasing-kia-ev3.html"); bred(m, "modellsida mobil"); foto(m, "funktioner-4-dela-modell-mobil-mork")

TESTER = [mina_val, sokning, fragor, delning]
if __name__ == "__main__":
    if BILD: BILD.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        b = p.chromium.launch()
        for t in TESTER: t(b); print("klar:", t.__name__)
        b.close()
    print(f"{antal - len(fel)} av {antal} kontroller godkända"); sys.exit(1 if fel else 0)
