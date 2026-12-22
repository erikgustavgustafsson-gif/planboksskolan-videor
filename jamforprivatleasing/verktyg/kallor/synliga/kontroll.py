"""Fas 3: öppnar minst 25 slumpade annonser per källa på nytt och jämför pris, bil, privatleasing, avtalstid, mil/år och insats med sidan.
Läser sidan mening för mening på ett eget sätt (delar ingen kod med tolka.py). Säger också till när sidan har en entydig uppgift som saknas i data.
python3 kontroll.py [antal]      python3 kontroll.py ra   (alla annonser mot de sparade sidtexterna, inget nät)"""
import json,random,sys,re,datetime,collections,os
from nat import *
X=json.load(open(HERE+"/data.json")); RA="ra" in sys.argv; N=int(sys.argv[1]) if len(sys.argv)>1 and not RA else 25
norm=lambda s: re.sub(r"[^a-z0-9åäö]","",s.lower().replace("š","s"))
num=lambda s: int(re.sub(r"\D","",s))
START=["| Bilar i lager | Nya | ","| Bilar i lager | Begagnade | ","| Hem | / | ","Teknisk data | ","| Köpa bil | ","Tillbaka till nya bilar"]
SLUT=["Kontakta säljare | window","Läs mer om Volvo","Läs mer om Polestar","Läs mer om Lynk","Vad ser du som nästa steg","| Specifikation | Effekt","Provkörning eller offert","| Specifikationer | Effekt","Fler Volvo","Fler Polestar","Fler Lynk"]
def del_(t):
    i=max([t.find(s) for s in START]+[0]); j=min([k for k in(t.find(s,i+60) for s in SLUT) if k>0] or [len(t)]); return t[i:j]
def fakta(d,pris):
    """alla avtalstider, mil/år och insatser som sidan nämner i samband med privatleasing"""
    ut={"manader":set(),"mil":set(),"insats":set()}
    # ta bort andra finansieringsformer
    d=re.sub(r"Billån [\d ]+ kr/mån.*?Ränta:[^|]*","",d); d=re.sub(r"Räkna på din avbetalning.*","",d)
    st=[s.strip() for s in re.split(r"\||(?<=[a-zåäö)])\. |\* | - (?=\D)",d) if s.strip()]
    foretag=0
    for k,s in enumerate(st):
        l=s.lower()
        if re.search(r"företagsleasing|business lease|operationell",l): foretag=6
        if "privatleasing" in l: foretag=0
        foretag-=1
        if foretag>0 or "stor kontantinsats" in l: continue
        if not re.search(r"service|försäkring|garanti|ränta|assistans|skydd",l) or "leasing" in l or "mil/" in l:
            for a in re.findall(r"(?<!\d)(12|24|30|36|48) ?-?må?n",l): ut["manader"].add(int(a))
        for a in re.findall(r"^([1-5]) år – ?[\d ]+ mil/år",l): ut["manader"].add(12*int(a))
        for m in re.finditer(r"(?<!\d)(\d[ .]?\d{3}|\d{3}) ?mil\*{0,2} ?(?:(?:/|per|om) ?år|körsträcka)|(?<!\d)(1\d ?000) ?km ?(?:/|per) ?år",l):
            if "körsträcka" in m[0] and "mil/år" not in d: continue   # säger inte per år
            n=num(m[1]) if m[1] else num(m[2])//10
            if re.match(r"[^\d]{0,12}(?:\+|för (?:\d\d\d) ?kr)",l[m.end():]) or re.search(r"utöka|lägg till|välj|\+ ?\d+ ?kr[^.]*$",l[max(0,m.start()-30):m.start()]): continue
            q=re.match(r"[^\d]{0,16}?(\d[ .]?\d{3}) ?(?:kr|:-|/)",l[m.end():]); 
            if q and num(q[1])!=pris: continue
            ut["mil"].add(n)
        if re.search(r"\d ?% ränta|köppris",l): continue
        for m in re.finditer(r"(\d[\d .]*?) ?(?:kr|:-|%)(?:(?!mån)[^\d]){0,12}(?:första )?(?:förhöjd|kontan|särskild|insats|avgift)|(?:förhöjd|kontan?tinsats|insats|leasingavgift)[^\d]{0,30}?(\d[\d .]*?\d|0) ?(?:kr|:-|%)",l):
            v=num(m[1] or m[2]); fore=[num(z) for z in re.findall(r"(\d[ .]?\d{3}) ?(?:kr|:-)? ?/ ?mån",l)]
            if v==0 and re.search(r"räknad på[^|]{0,20}$",l[:m.start()]): fore=[]   # villkoren för grundpriset, följt av pris för fler mil
            if fore and pris not in fore: continue
            if v==0 or v>=1000: ut["insats"].add(v)
        if re.search(r"(?:ingen|utan|kräver ingen) (?:någon )?(?:kontant|första förhöjd|förhöjd)",l): 
            fore=[num(z) for z in re.findall(r"(\d[ .]?\d{3}) ?(?:kr|:-)? ?/ ?mån",l)]
            if not fore or pris in fore: ut["insats"].add(0)
    return ut
MN="jan feb mar apr maj jun jul aug sep okt nov dec".split()
def gamla_datum(s):
    """passerade datum i alla skrivsätt, om texten runt handlar om kampanj, beställning eller leverans"""
    i=datetime.date.today(); L=[]
    for m in re.finditer(r"(?<![\d-])(20\d\d)[-/.](\d\d?)[-/.](\d\d?)(?!\d)",s): L.append((m,int(m[1]),int(m[2]),int(m[3])))
    for m in re.finditer(r"(?<![\d-])(2[5-7])([01]\d)([0-3]\d)(?![\d-])",s): L.append((m,2000+int(m[1]),int(m[2]),int(m[3])))
    for m in re.finditer(r"(?<![\d/.-])(\d{1,2})/(\d{1,2})(?:[- /](?:20)?(\d\d))?(?![\d/])",s): L.append((m,2000+int(m[3]) if m[3] else i.year,int(m[2]),int(m[1])))
    for m in re.finditer(r"(?i)(?:(\d{1,2}):?e? |sista |slutet av |hela )(jan|feb|mar|apr|maj|jun|jul|aug|sep|okt|nov|dec)[a-z]*(?: (20\d\d))?",s): L.append((m,int(m[3] or i.year),MN.index(m[2].lower())+1,int(m[1] or 31)))
    D=[(m,(y,mo,d)) for m,y,mo,d in L if 1<=mo<=12 and 1<=d<=31]; nu=(i.year,i.month,i.day)
    return [s[max(0,m.start()-40):m.end()] for m,d in D if d<nu and re.search(r"(?i)gäller|t\.? ?o\.? ?m|till|sista|erbjud|kampanj|bestäl",s[max(0,m.start()-60):m.start()+6]) and not any(e>=nu and 0<o.start()-m.start()<25 for o,e in D)]
def granska(x,t):
    f=[]; d=del_(t); p=f"{x['pris']:,}".replace(","," "); P=r"(?<!\d)"+p.replace(" ","[ .]?")+r"(?!\d)"
    if not re.search(r"(?i)privat ?leas",t): f.append("ordet privatleasing saknas")
    if not re.search(r"(?i)privatleas[^\d]{0,40}(?:\| ?)?"+P+r" ?(?:kr|SEK)",t) and not re.search(P+r" ?(?:kr|:-) ?(?:\| )?/ ?mån",t): f.append(f"hittar inte {p} kr/mån")
    if norm(x["modell"]) not in norm(t): f.append("modellen saknas")
    if norm(x["marke"]) not in norm(t): f.append("märket saknas")
    if re.search(r"(?i)\b(slutsåld|bilen är såld|inte längre tillgänglig|hittades inte)\b",d): f.append("såld?")
    if x["kalla"]!="deluxebil.se" and gamla_datum(d): f.append("passerat datum: "+gamla_datum(d)[0])
    ob=re.search(r"(?i)obligatorisk (?:halv|hel)?försäkring|\(krav\)",t if "nybergs" in x["url"] or "bildeve" in x["url"] else d)
    if bool(ob)!=bool(x.get("anm")): f.append("obligatorisk försäkring: data och sida stämmer inte")
    if x.get("anm") and "395" in x["anm"] and "395" not in t: f.append("försäkringsbeloppet saknas på sidan")
    if "/kampanjer/" not in x["url"] and "bilmarken" not in x["url"] and "nya-volvo-ex40" not in x["url"]:
        F=fakta(d,x["pris"])
        for k,namn in(("manader","avtalstid"),("mil","mil/år"),("insats","insats")):
            if x[k] is None:
                if len(F[k])==1: f.append(f"{namn} {min(F[k])} står på sidan men saknas i data")
            elif x[k] not in F[k] and not (k=="mil" and re.search(r"(?<!\d)"+str(x[k]*3//1000)+r"[ .]?"+f"{x[k]*3%1000:03}"+" ?mil",d)): f.append(f"{namn} {x[k]} i data men sidan säger {sorted(F[k])}")
    else:
        if x["mil"] and not re.search(rf"(?i){str(x['mil'])[0]}[ .]?{str(x['mil'])[1:]}0? ?(?:mil|km)|3 ?000 mil|{x['mil']//100} ?000 ?km",t): f.append("mil/år saknas på sidan")
        if x["manader"] and not re.search(rf"(?<!\d){x['manader']} ?mån",t): f.append("avtalstiden saknas på sidan")
        if x["insats"] and not re.search(f"{x['insats']//1000}[ .]?000 ?kr",t): f.append("insatsen saknas på sidan")
    return f
if __name__=="__main__":
    G=collections.defaultdict(list); UT=[]; FEL=[]; ra={}
    for x in X: G[x["kalla"]].append(x)
    if RA:
        for n in "volvo toveks tovkamp bilkompani bendt bildeve nybergs deluxe".split():
            p=f"{HERE}/ra_{n}.json"
            if os.path.exists(p): ra.update(json.load(open(p)))
    for k,L in G.items():
        if k=="deluxebil.se" and not RA: continue   # ritas i webbläsaren, se kontroll_deluxe.js
        if not RA: L=random.sample(L,min(N,len(L)))
        ok=0
        for x in L:
            if RA: f=granska(x,ra[x["url"]]["text"])
            else:
                s,b,e=get(x["url"]); f=granska(x,text(b)) if s==200 else [f"status {s}"]
                if e.split("?")[0].rstrip("/")!=x["url"].split("?")[0].rstrip("/"): f.append("skickas vidare till "+e)
            ok+=not f
            if f: FEL.append((k,x["url"],x["pris"],"; ".join(f)))
        UT.append(f"{k}: {len(L)} kontrollerade av {len(G[k])}, {ok} rätt, {len(L)-ok} fel"); print(UT[-1],flush=True)
    for f in FEL: UT.append("FEL "+" | ".join(map(str,f)))
    if RA: open(HERE+"/ra_fel.txt","w").write("\n".join(UT))
    else: open(HERE+"/kontroll.txt","w").write(f"Kontroll {datetime.datetime.now():%Y-%m-%d %H:%M}: annonserna öppnade på nytt. Jämfört: pris, privatleasing, märke, modell, avtalstid, mil/år, insats (även uppgifter som står på sidan men saknas i data).\nvolvocarretail.se skickar en ofullständig certifikatkedja (mellancertifikatet saknas). Det hämtas från utfärdaren Sectigo och läggs till; certifikatet kontrolleras alltså fortfarande.\n"+"\n".join(UT)+"\n")
