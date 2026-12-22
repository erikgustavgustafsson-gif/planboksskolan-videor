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
srv = http.server.ThreadingHTTPServer(("127.0.0.1", PORT), functools.partial(Tyst, directory=str(KAT)))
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

TESTER = [mina_val]
if __name__ == "__main__":
    if BILD: BILD.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        b = p.chromium.launch()
        for t in TESTER: t(b); print("klar:", t.__name__)
        b.close()
    print(f"{antal - len(fel)} av {antal} kontroller godkända"); sys.exit(1 if fel else 0)
