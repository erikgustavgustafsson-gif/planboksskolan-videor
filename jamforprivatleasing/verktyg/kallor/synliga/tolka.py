"""Fas 2: tolkar ra_<kalla>.json till data.json. Bara det som står på sidan; oklart eller motsägande = null.  python3 tolka.py"""
import datetime,json,re,os,sys,collections,urllib.parse,html
IDAG=datetime.date.today().isoformat()
H=os.path.dirname(os.path.abspath(__file__))
def tal(x): return int(re.sub(r"\D","",x))
def ett(v):
    v=set(v); return v.pop() if len(v)==1 else None
T=r"(\d{1,3}(?:[ .]\d{3})+|\d+)"
SPARA="saljare manader mil insats uppl avi mer slutdatum".split()
MAN={m:i+1 for i,m in enumerate("jan feb mar apr maj jun jul aug sep okt nov dec".split())}
HYRA=r"(?:(?:första )?förhöjd(?:a)? (?:första ?)?(?:leasing)?(?:hyra|avgift|månadsavgift)|första (?:kontan\w*|avgift|leasingavgift)|särskild leasingavgift|kontan?tinsats|insats\b|kontant\b(?! ?(?:köp|pris)))"
KR=r" ?(?:kr|kronor|:-)?"
def villkor(t,pris,idag=IDAG):
    """t = bilens egen annonstext, pris = sidans leasingpris. Uppgifter som står ihop med just det priset går före uppgifter
    som står fritt i texten; säger texten emot sig själv blir det null."""
    r=dict.fromkeys(["manader","mil","insats","uppl","avi","mer","slutdatum"])
    t=t.replace("slipper en stor kontantinsats","")
    t=re.sub(r"(?i)serviceinterval[^|]*","",t)
    # företagsleasingens och billånets villkor hör inte till privatleasingen
    t=re.sub(r"Företagsleasing (?:från )?[\d ]+ kr/mån \| ex\.? ?moms \|(?: \d år – ?[\d ]+ mil/år \|)?","",t)
    t=re.sub(r"(?i)företagsleasing(?:(?!privatleas).){0,40}ex\.? ?moms(?:(?!privatleas).){0,90}"," | ",t)
    t=re.sub(r"(?i)(?:företagsleasing|business ?lease|operationell leasing)[^|]*\bmån[^|]*","",t)
    Q=r"(?<!\d)"+r"[ .]?".join([str(pris)[:-3],str(pris)[-3:]])+r"(?!\d)"
    # --- avtalstid (inte hur länge service, försäkring, garanti eller ränta gäller)
    tm=re.sub(r"(?i)(?:service|serviceavtal|försäkring|garanti|ränta|skydd|assistans)\b(?:(?! och |avtal(?:et|stid)|leasing|\d\d ?mån)[^|.;]){0,40}(?<!\d)\d\d ?-?mån\w*(?! ?(?:leasing|privatleasing))","",t)
    tm=re.sub(r"(?i)\d\d månaders? (?:ytterligare |fri |kostnadsfri )?(?:garanti|service|försäkring)[^|.]*","",tm)
    ma=r"(?<!\d)(12|18|24|30|36|48|60) ?-?(?:mån\b|månader|månaders|månades)"
    m=[int(x) for x in re.findall(ma+"(?! ?garanti)",tm,re.I)]+[12*int(x) for x in re.findall(r"\| ([1-5]) år – ?[\d ]+ mil/år",t)]
    r["manader"]=ett(m)
    if len(set(m))>1 and not re.search(r"\| [1-5] år – ?[\d ]+ mil/år",t):
        r["manader"]=ett(int(x) for x in re.findall(Q+KR+r"(?: ?(?:/|per|i) ?mån\w*)?[^|.;]{0,60}?"+ma,tm,re.I)) or ett(int(x) for x in re.findall(ma+r"[^|.;\d]{0,40}"+Q,tm,re.I))
    # --- körsträcka och pris för fler mil
    bas=[];mer={}
    t2=re.sub(r"(?i)(?<!\d)1000 ?km ?/?.?mån","",t)
    for x in re.finditer(T+r" ?(mil|km)\b\*{0,2}( ?(?:/|per|om) ?år(?:et|ligen)?| årligen| körsträcka)?",t2,re.I):
        n=tal(x[1])//(10 if x[2].lower()=="km" else 1); s,e=x.span(); ef=t2[e:e+60]; fo=t2[max(0,s-45):s]
        if not 500<=n<=4000: continue
        y=re.match(r"[ :*=]{0,4}\(?\+ ?"+T+KR,ef); z=re.match(r"(?: ?(?:exkl?|inkl?)\.? service\w*)?(?: i(?=-))?\*{0,2} ?(?:[–:=-]|för|\bfr\.?|från) ?"+T+r" ?(?:kr|:-|/ ?mån)",ef)
        tot=re.match(r" ?(?:/|\||på|i|under|, ?) ?(24|36) ?mån",ef) or re.search(r"(?<!\d)(24|36) ?mån\w* ?[,/|] ?$",fo)
        if n>=2000 and not x[3] and tot:
            if n*12%int(tot[1])==0: bas.append(n*12//int(tot[1]))
            continue
        if not x[3]:
            q=re.match(r"\*{0,2}:? ?"+T+r" ?kr(?: ?/ ?mån)?",ef)
            if q and n>1000 and re.search(r"(?i)kostnad vid $",fo) and tal(q[1])>pris: mer[n]=tal(q[1])-pris
            elif q and n>1000 and "/" in q[0] and tal(q[1])>pris: mer[n]=tal(q[1])-pris
            continue
        if "körsträcka" in x[3] and "mil/år" not in t: continue
        if y: mer[n]=tal(y[1]); continue
        if z and tal(z[1])<pris/2: mer[n]=tal(z[1]); continue
        if re.search(r"\+ ?"+T+KR+r"[^|]{0,14}$",fo): continue
        # "4888 kr/mån med 1000 mil/år"
        q=re.search(T+KR+r" ?(?:(?:/|per) ?mån\w*)?,? (?:med|vid|ink\w*\.?) (?:upp till )?$",fo)
        p=tal(z[1]) if z else tal(q[1]) if q and tal(q[1])>1000 else None
        if p and p!=pris:
            if p>pris: mer.setdefault(n,p-pris)
            else: bas.append(-n)      # lägre pris för andra mil: då är sidans pris inte grundpriset
            continue
        bas.append(n)
    if not bas: bas=[int(tal(a)) for a in re.findall(r"(?i)årlig körsträcka: ?(?:från )?"+T+r" ?mil\b",t2)]   # Toveks: "Årlig körsträcka: från 1000 mil"
    par=ett(int(tal(a)) for a in re.findall(Q+KR+r" ?(?:(?:/|per) ?mån\w*)?,? (?:med|vid|ink\w*\.?) (?:upp till )?"+T+r" ?mil",t2,re.I)) if pris else None
    if r["manader"]==36:
        for x in re.finditer(r"(?i)total körsträcka på "+T+r" ?mil(?: = \+ ?"+T+")?",t):
            if x[2]: mer[tal(x[1])//3]=tal(x[2])
            else: bas.append(tal(x[1])//3)
    r["mil"]=ett(bas) or (par if not re.search(r"\| [1-5] år – ?[\d ]+ mil/år",t) else None)
    if r["mil"] is not None and r["mil"]<0: r["mil"]=None
    if r["mil"]:
        for x in re.finditer(r"\| ?\+ ?(500|1 ?000|1 ?500) mil "+T+" ?kr",t): mer[r["mil"]+tal(x[1])]=tal(x[2])
    r["mer"]={str(k):v for k,v in sorted(mer.items()) if v>0 and k>(r["mil"] or 1000)} or None
    # --- insats: först den som står ihop med sidans pris
    def belopp(L): return ett(tal(x) for x in L)
    med=re.findall(Q+KR+r" ?(?:(?:/|per) ?mån\w*\.?)?[ *\\|]{0,6}(?:med |vid |och |\+ )(?:en )?(?:"+HYRA+r"[^\d|]{0,12}"+T+r"|"+T+KR+r" (?:i )?"+HYRA+")",t,re.I)
    fore=re.findall(r"(?:vid|med) "+T+KR+r" ?kontant[^\d|]{0,6}"+Q,t,re.I)
    for2=re.findall(T+KR+r" i "+HYRA+r" (?:för|ger[^|\d]{0,30}) ?"+Q,t,re.I)
    par=[x for y in med for x in y if x]+fore+for2
    if par: r["insats"]=belopp(par)
    else:
        i=re.findall(T+r" ?(?:%|kr|kronor|:-)? ?(?:i |som |en )?(?:första ?,? ?)?"+HYRA,t,re.I)+re.findall(HYRA+r"[^\d|]{0,12}?"+T+r" ?(?:kr|kronor|:-|%)",t,re.I)
        if re.search(r"(?i)privatleasing[^|]*ingen särskild leasingavgift",t): i.append("0")
        i=[x for x in i if tal(x)==0 or 1000<=tal(x)<=100000]
        if re.search(r"(?i)(?:utan|ingen|kräver ingen|noll) (?:någon |extra |stor )?(?:första |förhöjd |kontant)[^|.]{0,14}(?:insats|hyra|avgift)|0 ?:- kontant",t): i.append("0")
        r["insats"]=belopp(i)
    r["uppl"]=ett([tal(x) for x in re.findall(r"(?:uppläggnings|upplägg|start)(?:s)?avgift[: på]{1,8}"+T+r" ?(?:kr|:-)",t,re.I)])
    r["avi"]=ett([tal(x) for x in re.findall(r"(?:avi|aviserings|administrations|faktura)(?:s)?avgift[: på]{1,8}"+T+r" ?(?:kr|:-)",t,re.I)])
    d=[]
    for x in re.finditer(r"(?:t\.? ?o\.? ?m\.?|till och med|gäller till|senast|fram till)[^|.\d]{0,30}(?:(20\d\d)-(\d\d)-(\d\d)|(\d{1,2})[/ ](\d{1,2})(?:[- /](20\d\d|\d\d))?(?!\d)|(\d{1,2}):?e? (jan|feb|mar|apr|maj|jun|jul|aug|sep|okt|nov|dec)[a-z]*(?: (20\d\d))?|sista (dec)ember)",t,re.I):
        g=x.groups()
        try:
            if g[0]: y,mo,da=map(int,g[:3])
            elif g[3]: da,mo=int(g[3]),int(g[4]); y=int(g[5] or 2026); y+=2000 if y<100 else 0
            elif g[6]: da,mo=int(g[6]),MAN[g[7].lower()]; y=int(g[8] or 2026)
            else: y,mo,da=int(idag[:4]),12,31
            if 1<=mo<=12 and 1<=da<=31: da=min(da,[31,28,31,30,31,30,31,31,30,31,30,31][mo-1]); d.append(f"{y}-{mo:02}-{da:02}")
        except(ValueError,KeyError): pass
    r["slutdatum"]=ett(d)
    return r
def brodpris(a):
    """privatleasingpriser i brödtexten"""
    a=re.sub(r"(?i)(?:företagsleasing|business|operationell|finansiell)[^|]*","",a)
    return {tal(x) for x in re.findall(r"(?i)(?:privat ?leas\w*|leasingpris|leasa)[^|\d]{0,45}"+T+r" ?(?:kr|:-|/ ?mån)",a)+re.findall(T+r" ?kr per månad ink",a) if 1500<=tal(x)<=20000}
def rad(marke,modell,rubrik,pris,saljare,ort,url,kalla,arsm,matar,driv,lager,v):
    if not driv: driv=None
    else:
        l=driv.lower(); driv="Laddhybrid" if re.search(r"laddhybrid|plug|bensin ?\+ ?el|bensin, el",l) or (not re.match(r"el\b|diesel",l) and re.search(r"(?i)laddhybrid|plug-?in|phev|e-?hybrid\b|\bdm-i|\bT[68]\b|recharge",rubrik)) else "Hybrid" if "hybrid" in l else "El" if l.startswith("el") else driv.strip().capitalize()
    marke="Škoda" if marke=="Skoda" else marke; modell=re.sub(r"^Ioniq$",lambda _:(re.search(r"(?i)ioniq \d",rubrik) or ["Ioniq"])[0].title(),modell)
    if marke=="Volvo" and re.match(r"T\d |B\d ",modell): modell=(re.search(r"\b(?:XC|EX|EC|ES|V|S|C)\d\d\b",rubrik) or [modell])[0]
    return {"marke":marke,"modell":modell,"rubrik":re.sub(r"\s+"," ",rubrik).strip(),"pris":pris,"manader":v["manader"],"mil":v["mil"],"insats":v["insats"],"uppl":v["uppl"],"avi":v["avi"],"mer":v["mer"],"drivmedel":driv,"arsmodell":arsm,"saljare":saljare,"ort":ort,"url":url,"kalla":kalla,"begagnad":(matar or 0)>100 or bool(arsm and arsm<2025),"lagerbil":lager,"slutdatum":v["slutdatum"]}
def utgangen(a):
    """kampanjen eller beställningstiden har passerat"""
    for x in re.finditer(r"(?i)(?:sista beställningsdag|under perioden 20\d\d[.-]\d\d[.-]\d\d ?[–-]|t\.? ?o\.? ?m\b\.?|till och med|gäller till|fram ?till|endast vid leverans)[^|\d]{0,25}(?:(20\d\d)[.-](\d\d)[.-](\d\d)|(?<!\d)(2\d)([01]\d)([0-3]\d)(?!\d)|(\d{1,2})/(\d{1,2})(?:[- /](?:20)?(\d\d))?(?!\d)|(\d{1,2}):?e? (jan|feb|mar|apr|maj|jun|jul|aug|sep|okt|nov|dec)[a-z]*(?: (20\d\d))?)|sista (jan|feb|mar|apr|maj|jun|jul|aug|sep|okt|nov|dec)[a-z]*(?: (20\d\d))?",a):
        g=x.groups()
        if g[0]: d=tuple(map(int,g[:3]))
        elif g[3]: d=(2000+int(g[3]),int(g[4]),int(g[5]))
        elif g[6]: d=(2000+int(g[8]) if g[8] else int(IDAG[:4]),int(g[7]),int(g[6]))
        elif g[9]: d=(int(g[11] or IDAG[:4]),MAN[g[10].lower()],int(g[9]))
        else: d=(int(g[13] or IDAG[:4]),MAN[g[12].lower()],31)
        if 1<=d[1]<=12 and d<tuple(map(int,IDAG.split("-"))): return True
    return False
def anm(a):
    """obligatorisk försäkring som tillkommer, med säljarens belopp om det står"""
    x=re.search(r"(?i)obligatorisk (?:halv|hel)?försäkring|försäkring\w* tillkommer via volvia \(krav\)",a)
    if not x: return None
    b=re.search(r"(?i)(\d{3}) ?(?:kr|:-)[^|\d]{0,45}obligatorisk|obligatorisk[^|\d]{0,45}\(?(\d{3}) ?(?:kr|:-)",a)
    return "Obligatorisk försäkring tillkommer"+(f": {b[1] or b[2]} kr"+("/mån" if re.match(r"(?i)[^|]{0,8}/ ?mån",a[b.start()+3:]) else "") if b else " (belopp anges inte)")
def text_for(x):
    global _A
    if not _A:
        for n in "volvo toveks tovkamp bilkompani bendt bildeve nybergs deluxe".split(): _A.update(las(n))
    t=_A[x["url"]]["text"]
    s={"toveksbil.se":("| Hem | / | ","Kontakta säljare | window"),"bendtbil.se":("| Köpa bil | "+x["marke"],"| Specifikation |"),"volvocarretail.se":("| Bilar i lager | ","Läs mer om "),"bilar.bilkompani.se":("Teknisk data","Vad ser du som")}.get(x["kalla"])
    if not s: return t
    if x["kalla"]=="volvocarretail.se": i=max(t.find("Bilar i lager | Nya | "),t.find("Bilar i lager | Begagnade | "))
    else: i=t.find(s[0])
    j=t.find(s[1],i)
    if j<0 and x["kalla"]=="toveksbil.se": j=t.find("Provkörning eller offert",i)
    return t[i:j if j>0 else len(t)]
_A={}
BORT=collections.defaultdict(list)
def bort(k,varfor,u): BORT[k+": "+varfor].append(u)
def las(n):
    p=f"{H}/ra_{n}.json"; return json.load(open(p)) if os.path.exists(p) else {}
def rubrikpris(r):
    """privatleasingpris som säljaren skrivit i rubriken"""
    if re.search(r"(?i)ex(?:kl)?\.? ?moms",r): return set()
    return {tal(x) for x in re.findall(T+r" ?(?:kr|:-)? ?(?:/|per)? ?(?:mån|månad)",r)+re.findall(r"(?i)leas[^|\d]{0,25}"+T,r) if 1000<=tal(x)<=20000}
REG=r"-[a-z]{3}\d\d[a-z0-9]$"
FAKE=r"(?i)\b(slutsåld|såld|reserverad)\b"
def bk():
    for u,r in las("bilkompani").items():
        if not r.get("ld"): bort("bilkompani","sidan svarade inte / ingen bildata",u); continue
        t=r["text"]; d=json.loads(html.unescape(r["ld"][0]) if "&quot;" in r["ld"][0] else r["ld"][0])
        m=re.search(r"\| Privatleasing \| "+T+r" kr/mån \|",t)
        if not m: bort("bilkompani","kontantpris, ingen privatleasing",u); continue
        p=tal(m[1]); namn=d["name"]; b=d["brand"]["name"]
        if rubrikpris(namn) and p not in rubrikpris(namn): bort("bilkompani","rubriken och prisrutan har olika pris",u); continue
        a=t[t.find("Teknisk data"):t.find("Vad ser du som nästa steg")]+" | "+namn
        bt=t[t.find("Teknisk data"):t.find("Angivet registreringsnummer")]
        if brodpris(bt) and p not in brodpris(bt): bort("bilkompani","brödtexten och prisrutan har olika pris",u); continue
        s=d["offers"]["seller"]
        yield rad(b,str(d["model"]),namn[len(b):] if namn.startswith(b) else namn,p,s["name"],s["address"]["addressLocality"].strip().title(),u,"bilar.bilkompani.se",int(d["vehicleModelDate"] or 0) or None,(d.get("mileageFromOdometer") or {}).get("value"),d.get("fuelType"),True,villkor(a,p))
def volvo():
    for u,r in las("volvo").items():
        t=r.get("text",""); i=t.find("Bilar i lager | Nya | "); i=i if i>=0 else t.find("Bilar i lager | Begagnade | ")
        if i<0: bort("volvocarretail","sidan svarade inte / bilen borta",u); continue
        a=t[i:]; a=a[:a.find("Läs mer om ")] if "Läs mer om " in a else a[:6000]
        m=re.search(r"Privatleasing "+T+r" kr/mån \|(?: (\d) år – ?([\d ]+) mil/år)?",a)
        if not m: bort("volvocarretail","inget privatleasingpris på sidan",u); continue
        p=tal(m[1]); d=r["descriptionText"] or ""
        if re.search(FAKE,d): bort("volvocarretail","märkt slutsåld",u); continue
        if p!=int(r["leasingPrice"]): bort("volvocarretail","listan och sidan har olika pris",u); continue
        if rubrikpris(d) and p not in rubrikpris(d): bort("volvocarretail","rubriken och prisrutan har olika pris",u); continue
        a=re.sub(r"Billån [\d ]+ kr/mån.*?konsumentverket\.se \| \.","",a); a=re.sub(r"Läs mer \| Kontantinsats \| \d+%.*?Ränta: [^|]*","",a)
        v=villkor(a,p); dr=re.search(r"Motortyp \| ([^|]+) \|",a)
        fac=r["facility"]; ort={"Studio Stockholm":"Stockholm","Sörred":"Göteborg","Tuve":"Göteborg","Hisings Backa":"Göteborg","Kista":"Sollentuna"}
        ad=re.search(re.escape(fac)+r" \| [^|]*, ([^|,]+) \|",a)
        yield rad(r["manufacturer"],r["modelText"],f'{r["modelText"]} {r["variantText"] or ""} {d}',p,fac,ad[1].strip() if ad else None,u,"volvocarretail.se",r["modelYear"],(r.get("mileage") or {}).get("value"),dr and dr[1],bool(re.search(REG,u)),v)
def toveks():
    for u,r in las("toveks").items():
        t=r.get("text",""); i=t.find("| Hem | / | Alla bilar"); j=t.find("Kontakta säljare",i)
        if i<0 or j<0: bort("toveks","sidan svarade inte / bilen borta",u); continue
        a=t[i:j]; f=lambda k:(re.search(r"\| "+k+r" \| ([^|]+) \|",a) or [0,None])[1]
        m=re.search(r"\| ([^|]+) \| ([^|]+) \| (?:([^|]+) \| )?Privatleasing \| "+T+r" kr/mån \|(?: Kontantinsats "+T+r" kr \|)?(?=[^@]*$)",a)
        if not m: bort("toveks","inget privatleasingpris på sidan",u); continue
        p=tal(m[4]); ru=(m[2]+" "+(m[3] or "")) if m[3] else m[2]; stad=(m[1] if m[3] else m[1]).strip()
        rutan=a[m.start():]; ruta=re.findall(r"\| ([^|]+) \|",rutan)
        if re.search(FAKE,ru): bort("toveks","såld",u); continue
        if rubrikpris(m[3] or "") and p not in rubrikpris(m[3]): bort("toveks","rubriken och prisrutan har olika pris",u); continue
        bt=a[:m.start()]
        if brodpris(bt) and p not in brodpris(bt): bort("toveks","brödtexten och prisrutan har olika pris",u); continue
        v=villkor(a.replace(m[0],"| "+(m[3] or "")+" |"),p)
        if m[5]:
            if v["insats"] not in(None,tal(m[5])): v["insats"]=None
            else: v["insats"]=tal(m[5])
        mi=f("Miltal"); y=f("Årsmodell") or f("Modellår")
        ho=re.search(r"Bilen finns hos Toveks Bil ([^|]+) \|",t)
        ladd=f("Drivmedel") or ""
        yield rad(f("Tillverkare"),f("Modell"),ru,p,"Toveks Bil "+(ho[1].strip() if ho else stad),re.sub(r" \(.*","",ho[1].strip() if ho else stad),u,"toveksbil.se",int(y) if y else None,tal(mi) if mi and re.search(r"\d",mi) else None,ladd,bool(re.search(REG,u)),v)
def tovkamp():
    for u,r in las("tovkamp").items():
        t=r.get("text",""); i=t.find("| Hem |"); t=t[i:]; e=t.find("Provkörning eller offertförfrågan"); t=t[:e] if e>0 else t
        if "Privatleasing från: |" not in t: continue
        st=[(x.start(),x[1].strip()) for x in re.finditer(r"\| ([^|]+) (?=\| Drivmedel \|)",t)]
        ti=re.search(r"\| Hem \| / \| Kampanjer \| / \| Kampanjer [^|]+ \| / \| ([^|]+) \|",t); vb=[x for x in re.findall(r"\*+ (?:[A-Za-zŠš]+ )?Privatleasing (?:inkl\. serviceavtal )?\d\d mån[^|]*",t)]
        seg=[(n,t[a:(st[q+1][0] if q+1<len(st) else len(t))]) for q,(a,n) in enumerate(st) if n!="Specifikation"]
        # underrubrik ("Gäller begränsat antal ...") mellan versionsnamnet och uppgifterna
        def namn(n,x):
            if n.endswith(".") or "egränsat" in n:
                y=re.search(r"\| ([^|]+) \| "+re.escape(n),t); return y[1].strip() if y else n
            return n
        seg=[(namn(n,x),x) for n,x in seg if "Privatleasing från: |" in x] or [(ti[1] if ti else "",t)]
        mk=next((m for a,m in(("audi","Audi"),("cupra","CUPRA"),("seat","SEAT"),("skoda","Škoda"),("volkswagen","Volkswagen")) if "/"+a in u),None)
        for n,x in seg:
            m=re.search(r"Privatleasing från: \| "+T+r" kr \| /mån\*{0,4} \|(?: \*{1,4} \|)?(?: Första leasingavgift \|)?((?:(?: Månadskostnad vid| Första förhöjd| Gäller)[^|]*\|?)*)",x)
            if not m or not mk: bort("tovekskampanj","oklart pris",u); continue
            v=dict.fromkeys(["manader","mil","insats","uppl","avi","mer","slutdatum"])
            v["manader"]=ett(int(a) for a in re.findall(r"(\d\d) mån"," ".join(vb)))
            v["mil"]=ett([tal(a) for a in re.findall(T+r" mil/år"," ".join(vb))]+[tal(a)//3 for a in re.findall(r"36 mån, (3 ?000) mil,"," ".join(vb))])
            a=re.search(r"avgift(?: om)? "+T+r" kr",m[2]); fot=ett(tal(b) for b in re.findall(T+r" kr (?:i )?(?:särskild|första)|avgift om "+T+" kr"," ".join(vb)) for b in ([b] if isinstance(b,str) else b) if b)
            v["insats"]=tal(a[1]) if a else fot if fot is not None else 0 if vb and all("ingen särskild leasingavgift" in b for b in vb) else None
            ing=brodpris(t[:t.find("Utrustad med")]) if "Utrustad med" in t else set()
            if ing and tal(m[1])>min(ing) and not ing&{tal(q) for q in re.findall(r"Privatleasing från: \| "+T,t)} and tal(m[1])==min(tal(q) for q in re.findall(r"Privatleasing från: \| "+T,t)): bort("tovekskampanj","ingressen och prisrutan har olika pris",u); continue
            dr=re.search(r"Drivmedel \| ([^|]+) \|",x); n=re.sub(r"^Nya ","",n); na=n[len(mk):].strip() if n.lower().startswith(mk.lower()) else n
            yield rad(mk,re.match(r"(ID\. ?\w+(?: Neo| Tourer)?|[AQ]\d e-tron|\S+(?: Sportstourer)?)",na)[1],na,tal(m[1]),"Toveks Bil",None,u,"toveksbil.se",None,None,dr and dr[1],False,v)
def bendt():
    for u,r in las("bendt").items():
        t=r.get("text",""); q=urllib.parse.parse_qs(u.split("?",1)[1]); mk=q["marke"][0]; reg=q["reg"][0]; mo=q["modell"][0]
        i=t.find(f"Köpa bil | {mk} |"); j=t.find("Specifikation |",i)
        if i<0: bort("bendtbil","sidan svarade inte / bilen borta",u); continue
        a=t[i+9:j if j>0 else i+6000]; m=re.search(r"\| Privatleasing: "+T+r" SEK",a)
        if not m: bort("bendtbil","inget privatleasingpris på sidan",u); continue
        p=tal(m[1]); ru=a[:m.start()].replace("|"," ").strip(); ru=re.sub(r"\s+"," ",ru)
        if ru.lower().startswith(mk.lower()): ru=ru[len(mk):].strip()
        if re.search(r"(?i)op\.? ?lease|operationell|företagsleas|ex\.? moms",ru): bort("bendtbil","företagsleasing i rubriken",u); continue
        if re.search(FAKE,ru): bort("bendtbil","såld",u); continue
        w=mo.split(); mod=next((" ".join(w[:n]) for n in range(6,0,-1) if w[:n]==w[n:2*n]),w[0])
        bp=brodpris(a[m.end():])
        if bp and min(bp)>p: bort("bendtbil","prisrutan är lägre än priset i texten",u); continue
        v=villkor(a,p)
        if rubrikpris(ru) and p not in rubrikpris(ru): bort("bendtbil","rubriken och prisrutan har olika pris",u); continue
        y=re.search(r"Kontakta säljare \| (20\d\d) \|",a); mi=re.search(r"\| ([\d ]+) mil \| "+re.escape(reg),a)
        dr=re.search(r"\| (Bensin|Diesel|El|Hybrid[^|]*) \|",a)
        yield rad(mk,mod,ru,p,"Bendt Bil Halmstad","Halmstad",u,"bendtbil.se",int(y[1]) if y else None,tal(mi[1]) if mi else None,dr and dr[1],not re.search(r"(?i)beställningsbil",a),v)
def deluxe():
    for u,r in las("deluxe").items():
        k=[x.strip() for x in r["kort"].split("|") if x.strip()]; t=r.get("text","")
        ny=k[0]=="Ny"; k=k[1:] if ny else k
        m=re.search(T+r" kr/mån$",r["kort"].strip()); i=t.find("Se alla bilder"); i=i if i>0 else t.find("Bilar i lager"); j=t.find("Inbytesbil?",i)
        if not m or i<0 or j<0: bort("deluxebil","inget leasingpris i prisrutan / sidan öppnades inte",u); continue
        p=tal(m[1]); a=t[i:j]
        if not re.search(re.escape(m[1])+r" kr/mån",a): bort("deluxebil","listan och sidan har olika pris",u); continue
        ru=k[1]
        if rubrikpris(ru) and p not in rubrikpris(ru): bort("deluxebil","rubriken och prisrutan har olika pris",u); continue
        g=lambda n:(re.search(r"\| "+n+r" \| ([^|]+) \|",a,re.I) or [0,""])[1]
        b,mo=k[0].split(" ",1); mi=g("Miltal"); y=g("Årsmodell")
        yield rad(b,mo,k[0].split(" ",1)[1]+" "+ru,p,"Deluxe Bil Varberg","Varberg",u,"deluxebil.se",int(y) if y.strip().isdigit() else None,tal(mi) if re.search(r"\d",mi) else None,g("Drivmedel"),True,villkor(a,p))
def bildeve():
    D=las("bildeve")
    for u,r in D.items():
        t=r.get("text","")
        if "/bil/" in u:
            i=t.find("Tillbaka till nya bilar"); j=t.find("Specifikationer",i); a=t[i:j]
            if i<0 or not re.search(r"(?i)privatleasa",a): continue
            L=[(tal(x),tal(y)) for x,y in re.findall(T+r" mil/år – "+T+r" kr/mån",a)]
            if not L: bort("bildeve","privatleasing nämns utan pris",u); continue
            L.sort(); p=L[0][1]; v=villkor(a[a.find("privatleasa"):],p); v["mil"]=L[0][0]; v["mer"]={str(x):y-p for x,y in L[1:]} or None
            ti=re.search(r"Show image \d+ \| ([^|]+) \| Pris",a) or re.search(r"\| ([^|]+) \| Pris \|",a); ti=ti[1]
            y=re.search(r"Årsmodell \| (\d+)",a); mi=re.search(r"Miltal \| ([\d ]+) mil",a); dr=re.search(r"Bränsle \| ([^|]+)",a); o=re.search(r"\| \d{5} ([A-ZÅÄÖ][a-zåäö]+) \|",a)
            mk="Lynk & Co" if ti.startswith("Lynk") else ti.split()[0]; ru=ti[len(mk):].strip()
            yield rad(mk,ru.split()[0],ru,p,"Bildeve "+(o[1] if o else ""),o and o[1],u,"bildeve.se",int(y[1]),tal(mi[1]) if mi else None,dr and dr[1],True,v)
        elif "/bilmarken/" in u:
            for x in re.finditer(r"MODELL \| ((?:(?!MODELL \|).)*?)Privatleasing från \| "+T+r" kr \| x (\d\d) mån",t.replace("Polestar 4 coupe |","MODELL | Polestar 4 coupé |")):
                n=x[1].split("|")[0].strip(); mk="Hyundai" if "hyundai" in u else "Polestar"
                v=dict.fromkeys(["manader","mil","insats","uppl","avi","mer","slutdatum"]); v["manader"]=int(x[3])
                yield rad(mk,n.replace("Polestar ",""),n,tal(x[2]),"Bildeve","Helsingborg",u,"bildeve.se",None,None,"El" if "ELEKTRISK" in x[1].upper() else None,False,v)
        elif u.endswith("/nya-volvo-ex40/"):
            fin=t[t.find("*Privatleasing via"):]; g=re.search(r"(\d\d) mån, ([\d ]+) mil/år, 0 kr i kontantin",fin); y=re.search(r"modellår (\d{4})",fin)
            for x in re.finditer(r"Nya (EX40 [^|]+) \| ([^|]+) \| Privatleasing från \| "+T+r" kr/mån\. \| 1000 mil,(.*?)(?=Nya EX40|Kontakta oss)",t):
                v=dict.fromkeys(["manader","mil","insats","uppl","avi","mer","slutdatum"]); v["mil"]=1000
                if g: v["manader"]=int(g[1]); v["insats"]=0
                v["mer"]={str(tal(a)):tal(b) for a,b in re.findall(T+r" mil/år \(\+"+T+r" kr",x[4])} or None
                yield rad("Volvo","EX40",x[1]+" "+x[2],tal(x[3]),"Bildeve","Helsingborg",u,"bildeve.se",int(y[1]) if y else None,None,"El",False,v)
def nybergs():
    D=las("nybergs"); K={"volvo-ec40":("Volvo","EC40","El"),"volvo-ex30":("Volvo","EX30","El"),"volvo-ex40":("Volvo","EX40","El"),"lynk-co-01":("Lynk & Co","01","Laddhybrid"),"lynk-co-02":("Lynk & Co","02","El"),"lynk-co-08":("Lynk & Co","08","Laddhybrid"),"polestar-2":("Polestar","2","El"),"polestar-3":("Polestar","3","El"),"polestar-4":("Polestar","4","El"),"polestar-4-suv":("Polestar","4 SUV","El"),"volvo-ex60":("Volvo","EX60","El"),"volvo-ex90":("Volvo","EX90","El")}
    for s,(mk,mo,dr) in K.items():
        u="https://nybergsbil.se/kampanjer/"+s; t=D.get(u,{}).get("text","")
        P=re.findall(r"(?i)privatleasing från "+T+r" kr/mån",t)+[y for y in re.findall(r"(?i)privatleasing inklusive[^|]*(?:\| \* )?\| 0\d Core från "+T+r" kr/mån",t)]
        p=ett([tal(x) for x in P])
        if not p: bort("nybergsbil","inget (entydigt) privatleasingpris",u); continue
        n=[x[0] for x in re.finditer(r"(?:Månadskostnaden för priva|Erbjudandet gäller|Privatleasing via|Lynk & Co [Pp]rivatleasing|Gäller)[^|]*(?:36|24) mån[^|]*",t) if not re.search(r"(?i)företagsl|ex moms|selekt",x[0])]
        a=" | ".join(n)+(" | 1000 mil/år" if re.search(r"(?i)privatleasing inklusive[^|]*1000 mil/år",t) else ""); v=villkor(a,p)
        yield rad(mk,mo,(re.search(r"(?i)begränsat antal (?:Volvo )?("+mo+r"[^.]{3,30})\.|gäller Polestar ("+mo+r" [^”\"]{3,45}?) med",a) or [0,mo+(" Core" if mk[0]=="L" else "")])[1] or mo,p,"Nybergs Bil","Jönköping",u,"nybergsbil.se",None,None,dr,False,v)
if __name__=="__main__":
    ut=[];sedda={}
    for f in(bk,volvo,toveks,tovkamp,bendt,deluxe,bildeve,nybergs):
        for x in f():
            a=text_for(x)
            if x["kalla"]!="deluxebil.se" and utgangen(a): bort(x["kalla"],"erbjudandet har gått ut",x["url"]); continue
            x["anm"]=anm(a)
            nk=x["url"]+"|"+x["rubrik"]+"|"+str(x["pris"])
            if x["slutdatum"] and x["slutdatum"]<IDAG: bort(x["kalla"],"erbjudandet har gått ut",x["url"]); continue
            if nk in sedda: continue
            sedda[nk]=1; ut.append(x)
    json.dump(ut,open(H+"/data.json","w"),ensure_ascii=False,indent=0); json.dump(BORT,open(H+"/bort.json","w"),ensure_ascii=False,indent=0)
    for k in sorted({x["kalla"] for x in ut}):
        X=[x for x in ut if x["kalla"]==k]; print(k,len(X),"begagnad",sum(x["begagnad"] for x in X),{f:sum(x[f] is not None for x in X) for f in("manader","mil","insats","uppl","avi","mer","drivmedel","arsmodell","ort","slutdatum")},min(x["pris"] for x in X),max(x["pris"] for x in X))
    for k,v in BORT.items(): print("bort",k,len(v))
