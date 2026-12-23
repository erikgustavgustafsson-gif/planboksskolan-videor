"""Öppnar VARJE annons på sajten (slutkoll.js tar bara de två billigaste per modell). Körs i Higgsfield-sandlådan efter bygget, ca 8–12 min:
   python3 allkoll.py erbjudanden.json [korttid.json begagnad.json]      -> allkoll.txt, dod.json och hedin_rattat.json (kör i bakgrunden)

dod.json          = annonser som svarar 404/410 eller säger att bilen är såld -> lägg till i kalla/strukna.json
hedin_rattat.json = Hedinbilar där annonstexten visar att månadspriset kräver insats -> kalla/hedin_rattat.json, kör gen_hedin.py igen
PRIS? i allkoll.txt = priset syns inte i sidans html: öppna i webbläsare (sidor som byggs i webbläsaren hamnar alltid här, t.ex. VW Finans, Toyota, Deluxe Bil).
Högst 2 anrop/s per sajt, robots.txt följs, 401/403/429 = sajten lämnas direkt."""
import json, re, sys, os, time, threading, collections, subprocess, datetime
import urllib.robotparser as rp
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "kallor", "synliga"))
import nat
R = [(r["u"], r["pr"], f"{r['mk']} {r['v']}") for r in json.load(open(sys.argv[1], encoding="utf-8"))["rader"]]
for f in sys.argv[2:]: R += [(r["url"], r["manad"], f"{r['marke']} {r['namn']}") for r in json.load(open(f, encoding="utf-8"))["erbjudanden"]]
U = collections.OrderedDict(); D = collections.defaultdict(list)
for u, p, v in R: U.setdefault(u, []).append((p, v))
for u in U: D[u.split("/")[2]].append(u)
CA = nat.ca(); L = threading.Lock(); stopp, rader, dod, ratta = {}, [], [], {}
SALD = re.compile(r"(?i)bilen är såld|bilen du är ute efter har blivit såld")
tal = lambda t: int(re.sub(r"\D", "", t))

def hamta(u):
    r = subprocess.run(["curl", "-sL", "--compressed", "-m", "30", "--cacert", CA, "-A", nat.UA, "-w", "\n@@%{http_code}", u], capture_output=True).stdout.decode("utf8", "replace")
    b, _, k = r.rpartition("\n@@"); return int(k or 0), b

def hedin(u, t, pris):
    """Säljarens egen text: 'med 10 000kr i första förhöjd hyra kostar från 4196kr/mån ... utan första förhöjd hyra - 4495kr/mån'"""
    i = t.find("Övrig info"); j = t.find("| Kontakta oss |", max(i, 0)); x = t[i:j if j > 0 else i + 3000] if i > 0 else ""
    bilid = u.split("kop-bil/")[1].split("/")[0]; dag = datetime.date.today().isoformat()
    m = re.search(r"(?i)med (\d{1,2}[ .]?\d{3}) ?kr i första förhöjd hyra kostar (?:då )?från (\d ?\d{3}) ?kr", x)
    if m and tal(m[2]) == pris:
        n = re.search(r"(?i)utan första förhöjd hyra ?[-–:] ?(\d ?\d{3}) ?kr", x)
        ratta[bilid] = {"fran": pris, "till": tal(n[1]) if n else None, "skal": f"Annonstexten: {pris} kr/mån kräver {m[1]} kr i första förhöjd hyra" + (f", utan den {tal(n[1])} kr/mån" if n else "") + f" (kontrollerat {dag})"}
        return
    m = re.search(r"(?i)baseras på (\d{1,2}[ .]?\d{3}) ?kr första förhöjd hyra\.? ?\+ ?(\d{2,4}) ?kr/mån vid 0 ?kr", x)
    if m: ratta[bilid] = {"fran": pris, "till": pris + int(m[2]), "skal": f"Annonstexten: {pris} kr/mån baseras på {m[1]} kr första förhöjd hyra, +{m[2]} kr/mån vid 0 kr (kontrollerat {dag})"}; return
    lista = {tal(b): tal(a) for a, b in re.findall(r"(?i)(\d ?\d{3}) ?kr/mån inkl\. insats om (\d{1,3}(?:[ .]?\d{3})?) ?kr", x)}
    if lista and pris in lista.values() and lista.get(0) != pris: ratta[bilid] = {"fran": pris, "till": lista.get(0), "skal": f"Annonstexten: {pris} kr/mån förutsätter insats, vid 0 kr insats {lista.get(0)} kr/mån (kontrollerat {dag})"}; return
    m = re.search(r"(?i)(\d ?\d{3}) ?kr/mån[^.!]{0,40}insats på (\d{1,3}[ .]?\d{3}) ?kr", x)
    if m and tal(m[1]) == pris: ratta[bilid] = {"fran": pris, "till": None, "skal": f"Annonstexten: {pris} kr/mån avser en insats på {m[2]} kr (kontrollerat {dag})"}

class Sajt:
    def __init__(s, d):
        s.d, s.us, s.i, s.t, s.l = d, D[d], 0, 0, threading.Lock()
        k, b = hamta(f"https://{d}/robots.txt"); s.r = rp.RobotFileParser(); s.r.parse(b.splitlines() if k == 200 else [])
    def kor(s):
        while True:
            with s.l:
                if s.i >= len(s.us) or s.d in stopp: return
                u = s.us[s.i]; s.i += 1; w = s.t + 0.5 - time.time()
                if w > 0: time.sleep(w)
                s.t = time.time()
            if not s.r.can_fetch("JamforaPrivatleasing-bot", u): rad = f"ROBOTS | {u}"
            else:
                k, b = hamta(u); t = nat.text(b)
                if k in (401, 403, 429): stopp[s.d] = k
                if k in (404, 410) or k == 200 and SALD.search(t): rad = f"DÖD {k} | {U[u][0][1]} | {u}"; dod.append(u)
                elif k != 200: rad = f"STATUS {k} | {u}"
                else:
                    raw = re.sub(r"[.,\u00a0\u202f]|&nbsp;|(?<=\d) (?=\d{3})", "", b)
                    sak = [(p, v) for p, v in U[u] if not re.search(rf"(?<!\d){p}(?!\d)", raw) and not re.search(rf"(?<!\d){str(p)[:-3]}[ .,]?{str(p)[-3:]}(?!\d)", t)]
                    rad = f"PRIS? | {sak} | {u}" if sak else f"OK | {u}"
                    if "hedinautomotive.se/bilar/kop-bil/" in u: hedin(u, t, U[u][0][0])
            with L: rader.append(rad)

def sajt(d):
    x = Sajt(d); T = [threading.Thread(target=x.kor) for _ in range(3 if len(D[d]) > 60 else 1)]
    [t.start() for t in T]; [t.join() for t in T]
if __name__ == "__main__":
    with ThreadPoolExecutor(14) as e: list(e.map(sajt, sorted(D, key=lambda d: -len(D[d]))))
    json.dump(sorted(dod), open("dod.json", "w"), indent=0); json.dump(ratta, open("hedin_rattat.json", "w"), ensure_ascii=False, indent=1)
    n = collections.Counter(r.split(" |")[0].split(" ")[0] for r in rader)
    open("allkoll.txt", "w").write(f"{datetime.datetime.now():%F %H:%M} {dict(n)} av {len(U)} adresser, stoppade sajter: {stopp}\n" + "\n".join(sorted(r for r in rader if not r.startswith("OK"))) + "\n")
    print(dict(n), "stopp", stopp, "rättas", len(ratta))
