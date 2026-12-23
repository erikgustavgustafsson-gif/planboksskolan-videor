"""Hämtar privatleasing av nya bilar direkt från handlare som sajten saknade (dec 2026).
   python3 skord.py lager data_lager.json      – lagerbilar (en rad per bil, bilens egen sida)
   python3 skord.py kampanj data_kampanj.json  – handlarens egna erbjudandesidor (från-pris per modell)
   NODE_PATH=$(npm root -g) node skord_js.js data_js.json – sajter som kräver webbläsare (Bilmånsson, Möller, Norrlands Bil, Ahlberg …)
   python3 skord.py slut data.json             – slår ihop filerna ovan och tar bort dubbletter
Regler: pris/mil/månader/avgifter tas bara ur text som handlar om privatleasing, annars null. Högst ca 2 anrop/s per sajt."""
import subprocess,re,sys,html,json,time,os,datetime,concurrent.futures as cf
from urllib.parse import quote
UA="Mozilla/5.0 (compatible; JamforaPrivatleasing-bot/1.0; +https://jamforprivatleasing.se)"
IDAG=datetime.date.today()
STOPPAD={}; SEN={}
VANTA={'lager.hyundai.se':10}   # sekunder mellan anropen; övriga 0,5
def g(u):
    """403 och 429 är stopp: sajten får inga fler anrop i samma körning"""
    h=u.split('/')[2]
    if h in STOPPAD: return '',STOPPAD[h],u
    r=subprocess.run(['curl','-sL','--compressed','-m','40','-A',UA,'-w','\n%{http_code} %{url_effective}',u],capture_output=True).stdout.decode('utf8','ignore')
    time.sleep(VANTA.get(h,.5)); t,k=r.rsplit('\n',1)
    if k[:3] in('403','429'): STOPPAD[h]=k[:3]; print('STOPP',h,k[:3],flush=True)
    return t,k[:3],k[4:]
def tx(t):
    t=re.sub(r'<(script|style|svg|noscript)\b.*?</\1>',' ',t,flags=re.S); return re.sub(r'\s+',' ',html.unescape(re.sub(r'<[^>]+>',' ',t))).strip()
def tal(s): return int(re.sub(r'\D','',s))
PRIS=r'(\d{1,2}[ .]?\d{3})\s*(?:kr\b|:-|SEK)?\s*(?:/|per |i )?\s*(?:m[åa]n|m\b)'
STOPP=r'(?i)billån|kreditbelopp|representativt|delbetala|ex\.moms|business|f[öo]retagsleas|operationell|förmånsv|kontantpris|smarta lån|effektiv ränta|tj[äa]nstebil|exkl\.? ?moms'
def plseg(x):
    """bara de textbitar som börjar med privatleasing och slutar när något annat (billån, företagsleasing …) tar vid"""
    ut=[]
    for m in re.finditer(r'(?i)privat.?leas|p-leas',x):
        s=x[m.start():m.start()+700]; e=re.search(STOPP,s); ut.append(s[:e.start()] if e else s)
    return ut
def ett(L):
    L=list(dict.fromkeys(L)); return L[0] if len(L)==1 else None
def villkor(x):
    x=re.sub(r'\s+',' ',x); S=plseg(x)+[x[m.start():m.start()+300] for m in re.finditer(r'(?i)Leasing via Ziklo',x)]; man=[];tot=[];ar=[];ins=[];up=[];avi=[];dat=[]
    for s in S:
        man+=[int(v) for v in re.findall(r'(?i)\b(12|24|36|48)\s*(?:st )?(?:mån|månader|månaders|mån\.)(?![a-zåäö]*kost)',s)]
        ar+=[tal(v) for v in re.findall(r'(?i)(\d[ .]?\d{3})\s*mil\s*(?:/|per |om )\s*[åa]r',s)]
        ar+=[int(v)*100 for v in re.findall(r'(?i)(\d\d) ?000 km\s*(?:/|per )\s*år',s)]
        tot+=[tal(v) for v in re.findall(r'(?i)(\d[ .]?\d{3})\s*mil\b(?!\s*(?:/|per |om )\s*[åa]r)',s)]
        ins+=[tal(v) for v in re.findall(r'(?i)förhöjd[a-zåäö ]{0,30}(?:hyra|avgift|leasingavgift)?[^0-9.]{0,25}(\d{1,2}[ .]?\d{3})\s*(?:kr|:-)',s)]+[tal(v) for v in re.findall(r'(?i)(\d{1,2}[ .]?\d{3})\s*(?:kr|:-)[a-zåäö ]{0,12}(?:i |som )?(?:en )?(?:första )?förhöjd',s)]
        up+=[tal(v) for v in re.findall(r'(?i)(?:uppl[äa]gg\w*|start|etablering\w*)\.?\s*-?\s*(?:avg\w*)?\.?[^0-9]{0,25}(\d[ .]?\d{3}|\d{3})\s*(?:kr|:-)',s)]
        avi+=[tal(v) for v in re.findall(r'(?i)(?:admin\w*|avi\w*|faktur\w*)\.?\s*-?\s*(?:avg\w*)?\.?[^0-9]{0,25}(\d{2,3})\s*(?:kr|:-)',s)]
        dat+=re.findall(r'(?i)(?:t\.?o\.?m\.?|till och med|senast|slutar|gäller till)\s*(?:den )?(\d{1,2}[ /.]\w+\.? ?(?:20\d\d)?|20\d\d-\d\d-\d\d)',s)
    m=ett(man); a=ett(ar)
    if a is None and not ar and m:
        t=ett(tot)
        if t and t>=1000*m//12 and t%(m//12)==0: a=t//(m//12)
    if a is not None and not 500<=a<=4000: a=None
    return {'manader':m,'mil':a,'insats':ett(ins),'uppl':ett(up),'avi':ett(avi)}
MAN={n:i+1 for i,n in enumerate('januari februari mars april maj juni juli augusti september oktober november december'.split())}
def slut(x):
    for m in re.finditer(r'(?i)(?:t\.?o\.?m\.?|till och med|slutar|gäller till|senast)\s*(?:den )?(\d{1,2})\s+(januari|februari|mars|april|maj|juni|juli|augusti|september|oktober|november|december)\s*(20\d\d)?',x):
        y=int(m.group(3) or IDAG.year)
        try: return datetime.date(y,MAN[m.group(2).lower()],int(m.group(1))).isoformat()
        except ValueError: pass
    m=re.search(r'(?i)(?:t\.?o\.?m\.?|till och med|slutar)\s*(20\d\d-\d\d-\d\d)',x); return m.group(1) if m else None
def premie(x): return bool(any(re.search(r'(?i)(?:inkl\w*|efter|med|avdragen)[^.]{0,25}elbilspremie',s) and not re.search(r'(?i)(?:före|innan|exkl\w*) (?:ev\.? )?elbilspremie',s) for s in plseg(x)))
MARKEN=['Alfa Romeo','Aiways','Audi','BMW','BYD','Citroën','Cupra','Dacia','DS','Fiat','Ford','Honda','Hyundai','Isuzu','Jeep','KGM','Kia','Leapmotor','Lexus','Lynk & Co','Maxus','Mazda','Mercedes-Benz','MG','MINI','Mitsubishi','Nissan','Opel','Peugeot','Polestar','Renault','Seat','Skoda','Smart','Subaru','Suzuki','Tesla','Toyota','Volkswagen','Volvo','XPENG','Zeekr']
def norm(s): return s.replace('Škoda','Skoda').replace('ŠKODA','Skoda').replace('Citroen','Citroën')
MOD={'Volvo':r'EX30|EX40|EC40|EX60|EX90|ES90|XC40|XC60|XC90|V60|V90|S60|S90','Volkswagen':r'ID\.? ?(?:Polo|Cross|Tiguan|Buzz|[3457])|Polo|Golf|Taigo|T-Roc|T-Cross|Tiguan|Tayron|Passat|Touareg','Audi':r'(?:A[1-8]|Q[2-9])\b','Skoda':r'Fabia|Scala|Kamiq|Karoq|Kodiaq|Enyaq|Elroq|Epiq|Peaq|Octavia|Superb','Cupra':r'Born|Tavascan|Terramar|Formentor|Leon|Raval|Ateca','Seat':r'Ibiza|Arona|Leon|Ateca','Kia':r'EV[2-9]\b|K4|Picanto|Seltos|Niro|Sportage|Sorento|XCeed|Ceed|Stonic|PV5','Hyundai':r'Inster|Ioniq ?[3569]|Kona|Tucson|Santa Fe|Bayon|i[123]0','Renault':r'Renault 4|Renault 5|R4|R5|Clio|Captur|Symbioz|Austral|Espace|Rafale|Sc[eé]nic|M[eé]gane|Arkana|Twingo','Dacia':r'Sandero|Jogger|Duster|Bigster|Spring|Striker','Polestar':r'Polestar ?[2-5]','Lynk & Co':r'\b0[128]\b','Ford':r'Puma|Kuga|Explorer|Capri|Focus|Mustang|Bronco','Mercedes-Benz':r'CLA|CLE|GLA|GLB|GLC|GLE|EQ[ABES]\b|A-Klass|B-Klass|C-Klass|E-Klass|\bA ?\d{3}','Citroën':r'C3 Aircross|C5 Aircross|\bë?-?C[345]\b','Honda':r'HR-V|ZR-V|CR-V|Jazz|Civic|e:Ny1','BYD':r'Atto [23]|Seal(?:ion)? ?[567]?|Dolphin','XPENG':r'L03|G6|G9|P7'}
def marke(t):
    t=norm(t)
    for m in MARKEN:
        if re.search(r'(?i)(?<![a-zåäö])'+re.escape(m)+r'(?![a-zåäö])',t): return m
    if re.search(r'(?i)\bmercedes\b',t): return 'Mercedes-Benz'
    for m,r in MOD.items():
        if re.search(r'(?<![A-Za-z])(?:'+r+')',t): return m
    return None
def modell(mk,t):
    r=MOD.get(mk); m=re.search(r'(?i)(?<![A-Za-z])(?:'+r+')',norm(t)) if r else None
    return m.group(0).strip() if m else None
def driv(t):
    t=(t or '').lower()
    if re.search('phev|laddhybrid|plug|e-hybrid|ehybrid',t) or t in('bensin+el','bensin; el laddhybrid'): return 'Laddhybrid'
    if re.search(r'hybrid|hev',t): return 'Hybrid'
    if t in('el','ev','elektrisk') : return 'El'
    if t.startswith('bensin') and 'el' not in t[6:]: return 'Bensin'
    return {'diesel':'Diesel'}.get(t)
def rad(**k):
    b=dict(marke=None,modell=None,rubrik=None,pris=None,manader=None,mil=None,insats=None,uppl=None,avi=None,mer=None,drivmedel=None,arsmodell=None,saljare=None,ort=None,url=None,kalla=None,begagnad=False,lagerbil=True,slutdatum=None,elbilspremie=False); b.update(k)
    if b['rubrik']: b['rubrik']=re.sub(r'\s+',' ',b['rubrik'])[:150]
    return b
def beg(mil,ar): return bool((mil or 0)>100 or (ar and int(ar)<IDAG.year-1))
def brandtvillkor(r,x):
    m=re.search(r'Mil per år (\d[ .]?\d{3}) mil Avtalsperiod (\d\d) månader',x)
    if m: r['mil']=tal(m.group(1)); r['manader']=int(m.group(2))
def liljasvillkor(r,x):
    # sidan: "Privatleasingpriset avser 36 månader ... 1 500 mil/år, om inget annat anges i text ovan"
    i=x.find('En ny bil utan kontantinsats'); topp=x[:i] if i>0 else x; m=re.search(r'(?i)\b(12|24|36|48) ?mån',topp); mil=re.search(r'(?i)(\d[ .]?\d{3}) ?mil\b',topp[topp.find('Boka provkörning'):topp.find('Fakta')])
    m2=re.search(r'Privatleasingpriset avser (\d\d) månader bindningstid och körsträcka (\d ?\d{3}) mil/år',x)
    r['manader']=int(m.group(1)) if m else int(m2.group(1)) if m2 else None
    r['mil']=tal(m2.group(2)) if m2 and not mil and not m else None
def detalj(r,fran=None,till=None,extra=None):
    """läser bilens egen sida; raden behålls bara om sidan finns och leasingpriset står där"""
    t,k,u=g(r['url'].split('#')[0]) ; x=tx(t)
    if k!='200': return None
    if fran and fran in x: x=x[x.index(fran):]
    if till and till in x: x=x[:x.index(till)]
    p=str(r['pris']); 
    if not re.search(p[:-3]+r'[ .\u00a0]?'+p[-3:],x): return None
    v=villkor(x)
    for a,b in v.items():
        if r.get(a) is None: r[a]=b
    if extra: extra(r,x)
    r['elbilspremie']=premie(x) or r['elbilspremie']; r['slutdatum']=r['slutdatum'] or slut(' '.join(plseg(x)))
    return r
# ---------- lagerbilar ----------
def brandt():
    t,k,_=g('https://www.brandtbil.se/wp-json/wp/v2/carstock?per_page=100&category=privatleasing&sortOrder=published-desc&searchString=&price%5B0%5D=0&price%5B1%5D=1500000&leasingPrice%5B0%5D=100&leasingPrice%5B1%5D=20000&mileage%5B0%5D=0&mileage%5B1%5D=30000&modelYear%5B0%5D=2010&modelYear%5B1%5D=2028')
    for i in json.loads(t)['items']:
        a=i['acf']; 
        if not a.get('leasingPrice'): continue
        m=re.search(r'^(.*?)\s*\((.*)\)',a['facilityName'] or ''); ort=(i.get('address') or {}).get('city')
        yield detalj(rad(marke=a['manufacturer'],modell=a['modelSeries'],rubrik=html.unescape(i['title']['rendered'])+' '+(a['description'] or ''),pris=int(a['leasingPrice']),drivmedel={'Elektrisk':'El','Fullhybrid (HEV)':'Hybrid','Laddhybrid (PHEV)':'Laddhybrid','Mildhybrid (MHEV)':'Bensin'}.get(a['enginetype'],driv(a['fuelType'])),arsmodell=int(a['modelYear']),saljare='Brandt Bil '+(ort or ''),ort=ort,url=i['link'],kalla='brandtbil.se',begagnad=i['status']!='new' or beg(int(a['mileage'] or 0),a['modelYear'])),'Försäljningspris','Liknande bilar',brandtvillkor)
def torvalla():
    t,k,_=g('https://www.torvallabil.se/wp-content/plugins/nitea-cars-in-stock/api/cars/get.php?showAll=true&showType=model&conditions%5B%5D=new&conditions%5B%5D=incoming&sort_by=price')
    for z in json.loads(t)['data']:
        p=z['price'].get('leasing_campaign') or z['price'].get('leasing_regular')
        if not p: continue
        s=z['specs']; v=z.get('privateLeasingTerms') or {}
        yield (rad(marke=z['brand']['name'],modell=s['model'],rubrik=z['title'].replace('\\',''),pris=p,manader=int(v['contractMonths']) if v.get('contractMonths') else None,mil=int(v['annualMileage']) if v.get('annualMileage') else None,drivmedel='Laddhybrid' if 'PHEV' in z['title'] else driv(s['fuel_type']) or ('Hybrid' if 'hybrid' in s['fuel_type'].lower() else None),arsmodell=int(s['model_year']),saljare='Torvalla Bil '+z['facility']['name'],ort={'Albyberg':'Haninge'}.get(z['facility']['name'],z['facility']['name']),url='https://www.torvallabil.se/bilar-i-lager/'+z['brand']['slug']+'/'+z['post_name'],kalla='torvallabil.se',begagnad=beg(s.get('mileage'),s['model_year'])))  # bilens sida byggs i webbläsaren; kontrolleras av kontroll-steget
def rebil():
    o=0
    while o<600:
        t,k,_=g(f'https://rebil.se/wp-json/re-bil/wayke/search?sort=published-desc&hits=100&offset={o}&query=')
        d=json.loads(t); L=[]
        def f(x):
            if isinstance(x,dict):
                if 'salesName' in x and 'manufacturer' in x: L.append(x); return
                for v in x.values(): f(v)
            elif isinstance(x,list):
                for v in x: f(v)
        f(d)
        for i in L:
            if not i.get('leasingPrice') : continue
            yield detalj(rad(marke=i['manufacturer'],modell=i['modelSeries'],rubrik=i['title']+' '+(i.get('shortDescription') or ''),pris=int(i['leasingPrice']),drivmedel={'Elektrisk':'El','Laddhybrid':'Laddhybrid','Fullhybrid':'Hybrid','Hybrid':'Hybrid'}.get(i.get('engineBaseType')) or (driv(i['fuelType']) if 'hybrid' not in i['title'].lower() else 'Hybrid'),arsmodell=i['modelYear'],saljare=(i.get('branches') or [{}])[0].get('name') or 'Rolf Ericson Bil',ort=i['position']['city'],url='https://rebil.se/bilsok/'+i['id'],kalla='rebil.se',begagnad=beg(i.get('mileage'),i['modelYear'])),None,'Nybilsgaranti För')
        o+=100
        if not L or o>=d['stats']['totalHits']: break
def bcg():
    s=1; sedda=set()
    while s<30:
        t,k,_=g(f'https://bilcentrumgruppen.se/sok?mileageMax=50&page={s}'); nya=0
        for u,c in re.findall(r'<a[^>]+href="(/sok/[0-9a-f-]{36})"[^>]*>(.*?)</a>',t,re.S):
            if u in sedda: continue
            sedda.add(u); nya+=1; c=tx(c); m=re.search(r'Privatleasing\s+(\d{1,2} ?\d{3})\s*kr/mån',c)
            if not m: continue
            n=re.match(r'(\S+)\s+(.*?)\s+(20\d\d)\s+(\d[\d ]*) mil\s+(\S+)',c)
            if not n: continue
            mk=marke(n.group(2)); f=n.group(5)
            yield detalj(rad(marke=mk,modell=modell(mk,n.group(2)),rubrik=n.group(2),pris=tal(m.group(1)),drivmedel=driv(f) or ('Laddhybrid' if f.startswith('Bensin') and 'ybrid' in n.group(2) else None),arsmodell=int(n.group(3)),saljare='Bilcentrumgruppen '+n.group(1),ort=n.group(1),url='https://bilcentrumgruppen.se'+u,kalla='bilcentrumgruppen.se',begagnad=beg(tal(n.group(4)),n.group(3))),'Milage','Intresseanmälan')
        if not nya: break
        s+=1
def skobes():
    o=0; sedda=set()
    while o<800:
        t,k,_=g(f'https://www.skobes.se/bilar/nya-bilar/?hits=100&mileage.max=20&offset={o}&sort=relevance'); L=re.findall(r'<a[^>]+href="([^"]*/fordon/([^/]+)/[^"]+)"[^>]*>(.*?)</a>',t,re.S); nya=0
        for u,o_,c in L:
            u='https:'+u if u.startswith('//') else u
            if u in sedda: continue
            sedda.add(u); nya+=1; c=tx(c); m=re.search(r'Privatleasing från\s*(\d{1,2} ?\d{3})\s*kr/mån',c); y=re.search(r'\b(20[12]\d)\b',c)
            if not m: continue
            mk=marke(c); ort={'nykoping':'Nyköping','vastervik':'Västervik','vimmerby':'Vimmerby','katrineholm':'Katrineholm','strangnas':'Strängnäs','flen':'Flen','tranas':'Tranås'}.get(o_,o_.capitalize())
            f=re.search(r'\b(El|Bensin\+El|Bensin|Diesel)\b',c)
            yield detalj(rad(marke=mk,modell=modell(mk,c),rubrik=re.sub(r'(?i)^(volvo \S+) (?=volvo)','',c.split(ort)[0]).strip(),pris=tal(m.group(1)),drivmedel=driv(f.group(1)) if f else None,arsmodell=int(y.group(1)) if y else None,saljare='Skobes Bil '+ort,ort=ort,url=u,kalla='skobes.se'),'Visa alla bilder','Dimensioner')
        if not nya: break
        o+=100
def liljas():
    t,k,_=g('https://www.liljasbil.se/nya-bilar-i-lager/')
    q='filter%5Bsort%5D=&filter%5Bsearch%5D=&filter%5BdeductableVat%5D=false&filter%5BmanufacturerPackaging%5D=false&filter%5BresellerPackaging%5D=false&filter%5Bleasing%5D=true&filter%5Bcondition%5D=new'
    t,k,_=g('https://www.liljasbil.se/app/themes/liljasbil/wayke/wayke-feed.php?'+q); h=json.loads(t).get('html','')
    for u,c in re.findall(r'<a href="([^"]+)"\s+class="liljas-car[^"]*">(.*?)</a>',h,re.S):
        c=tx(c); m=re.search(r'(\d{1,2} ?\d{3})\s*kr/mån\s*Privatleasing',c); n=re.match(r'(\S+)\s+(.*?)\s+(20\d\d)\s+(\d{1,3}(?: \d{3})*|\d+) mil',c)
        if not m or not n: continue
        mk=marke(n.group(2)); tt=n.group(2)
        yield detalj(rad(marke=mk,modell=modell(mk,tt),rubrik=tt,pris=tal(m.group(1)),drivmedel='Laddhybrid' if re.search('PHEV|T6|T8',tt) else 'El' if re.search(r'\bEV\b|EX\d0|EC40|Polestar',tt) else None,arsmodell=int(n.group(3)),saljare='Liljas Bil '+n.group(1),ort=n.group(1),url=u,kalla='liljasbil.se',begagnad=beg(tal(n.group(4)),n.group(3))),None,'Liknande bilar i lager',liljasvillkor)
def hyundai():
    """Hyundais lagersida: priset är märkets, bilen står hos namngivna återförsäljare"""
    for mod in ('i20','BAYON','INSTER','IONIQ 3','IONIQ 5','IONIQ 9','KONA Hybrid','KONA Electric','TUCSON Hybrid','TUCSON Plug-in Hybrid','SANTA FE Plug-in Hybrid','Staria'):
        t,k,_=g('https://lager.hyundai.se/model/'+quote(mod)+'?customer=private'); j=t.replace('\\"','"').replace('\\\\','\\')
        dec=json.JSONDecoder()
        def plocka(n):
            i=j.find('"'+n+'":['); return dec.raw_decode(j[i+len(n)+3:])[0] if i>=0 else []
        try: L=plocka('list'); K=plocka('monthlyCostsPerItem'); H=plocka('dealersWithStockPerItem')
        except ValueError as e: print('hyundai',mod,e); continue
        for b,k2,h in zip(L,K,H):
            p=next((q for q in k2 if q['label']=='Privatleasing'),None)
            if not p or not p.get('payment'): continue
            v=villkor('Privatleasing '+' '.join(p['termsAndConditions'])); v['manader']=v['manader'] or None
            m=re.search(r'MY(\d\d)',b['MAKTX']); 
            for d in h:
                yield rad(marke='Hyundai',modell={'i20':'i20','BAYON':'Bayon'}.get(mod,mod.title().replace('Ioniq','IONIQ').replace('Plug-In','Plug-in')),rubrik=f"Hyundai {mod} {b['MAKTX']}",pris=int(p['payment']),drivmedel={'HEV':'Hybrid','PHEV':'Laddhybrid','BEV':'El','EV':'El','ICE':'Bensin','MHEV':'Bensin'}.get(b.get('PT_TYPE')),arsmodell=2000+int(m.group(1)) if m else None,saljare=d.get('shortOutletName') or d['name'],ort=d['name'].replace('Hyundai ',''),url=f"https://lager.hyundai.se/model/{quote(mod)}/{b['MATNR']}?ext={b['ZZEXC']}&int={b['ZZINC']}&customer=private",kalla='lager.hyundai.se',**v)
def nextlease():
    for kalla,i,bas,namn in (('smalandskabil.se','d40fdd23-4803-4abb-a869-bbfed8264605','https://www.smalandskabil.se/bilar-i-lager/details/',None),('upplandsbilforum.se','002c7597-e33a-476d-90ca-9049832f34a6','https://www.upplandsbilforum.se/bilar/kia-i-lager/#/details/','Uppsala'),('bilkompaniet.com','ae9ddbdd-f451-4178-92c8-bc50471b038e','https://www.bilkompaniet.com/alla-bilar-i-lager/#/details/',None)):
        p=1
        while 1:
            t,k,_=g(f'https://api.nextlease.se/api/v1/export-vehicles/{i}?pageNumber={p}&pageSize=100'); d=json.loads(t)
            for x in d['items']:
                r=x['modelDescription']; 
                if not re.search('(?i)privat.?leas',r): continue
                m=re.search(r'(?i)privat.?leas\D{0,12}(\d{1,2}[ .]?\d{3})\s*(?:kr|:-)',r); pr=tal(m.group(1)) if m else int(x['price']) if 1500<=x['price']<=20000 else None
                if not pr: continue
                s=re.sub(r'[^a-z0-9]+','-',r.lower().translate(str.maketrans('åäö','aao'))).strip('-')
                yield rad(marke=x['brand'],modell=x['model'],rubrik=r,pris=pr,drivmedel={'EL':'El','PHEV':'Laddhybrid'}.get(x['fuelType'],driv(x['fuelType'])),arsmodell=int(x['modelYear']),saljare=x['location'],ort=namn or x['location'].split()[-1],url=f"{bas}{s}-{x['modelYear']}-{x['uid']}",kalla=kalla,begagnad=beg(int(x['mileage'] or 0),x['modelYear']))
            if not d['hasNext']: break
            p+=1
def svenskamotor():
    U=[]
    t,k,_=g('https://svenskamotor.se/sitemap_index.xml')
    for sm in re.findall(r'<loc>(.*?)</loc>',t):
        if re.search('post-|page-|category|staff|personal',sm) : continue
        U+=re.findall(r'<loc>(https://svenskamotor\.se/bilar-i-lager/[^/<]+/)</loc>',g(sm)[0])
    for u in U:
        if 'leas' not in u and '-pl-' not in u: continue
        t,k,_=g(u); x=tx(t); T=tx(re.search(r'<title>(.*?)</title>',t,re.S).group(1)).split(' - Svenska Motor')[0]
        i=x.rfind(T[:25]); x=x[i:]; e=re.search('Att låna kostar|Liknande bilar|Kontakta oss',x); x=x[:e.start()] if e else x
        m=re.search(r'(?i)privat.?leas\D{0,40}?(?:3000 ?mil\D{0,30})?(\d[ .]?\d{3})\s*(?:kr|:-)?\s*/?\s*m',T) or next((q for q in (re.search(r'(?i)^privat.?leas[^.!]{0,80}?(\d[ .]\d{3}|\d{4})\s*(?:kr|:-)\s*/?\s*(?:per )?m[åa]n',s) for s in plseg(x)) if q),None)
        if not m: continue
        if re.search(r'(?i)premie\w* sänker du kostnaden',x) and any(tal(v)>tal(m.group(1)) for v in re.findall(r'(?i)privatleasing[^0-9]{0,30}(?:\w*\d )?fr\.? (\d[ .]\d{3}):-',x)): continue   # rubrikpriset är efter elbilspremie
        y=re.search(r'(20\d\d) Årsmodell',x); mil=re.search(r'([\d ]+) mil Miltal',x); f=re.search(r'(?:Automatisk|Automat|Manuell) Växellåda (\w+) Drivmedel',x)
        o=re.search(r'Svenska Motor (Skövde|Falköping|Lidköping|Mariestad)',x)
        yield rad(marke=marke(T),modell=modell('Kia',T),rubrik=T,pris=tal(m.group(1)),drivmedel=driv(f.group(1)) if f else None,arsmodell=int(y.group(1)) if y else None,saljare='Svenska Motor'+(' '+o.group(1) if o else ''),ort=o.group(1) if o else None,url=u,kalla='svenskamotor.se',begagnad=beg(tal(mil.group(1)) if mil else 0,y.group(1) if y else None),slutdatum=slut(x),elbilspremie=premie(x),**villkor(x))
def jemtbil():
    t,k,_=g('https://www.jemtbil.se/wp-json/accesspackage/v1/cars'); d=json.loads(t); L=d if isinstance(d,list) else next(v for v in d.values() if isinstance(v,list))
    for z in L:
        s=json.dumps(z,ensure_ascii=False)
        x=z['data'].get('description') or ''; m=re.search(r'(?i)privat.?leas\D{0,20}(\d[ .]?\d{3})\s*(?:kr|:-)',z['title']+' '+x)
        if not m: continue
        a=z['data']; yield detalj(rad(marke=marke(z['title']),modell=modell(marke(z['title']),z['title']),rubrik=z['title'],pris=tal(m.group(1)),drivmedel=driv(a.get('fuel')),arsmodell=a.get('modelYear'),saljare='JemtBil Östersund',ort='Östersund',url=z['permalink'],kalla='jemtbil.se',begagnad=beg(a.get('mileage') if isinstance(a.get('mileage'),int) else 0,a.get('modelYear')),**villkor(x)))
# hyundai() körs INTE: Hyundais villkor förbjuder kopiering för kommersiella ändamål och sidan svarade 429. Kräver tillåtelse.
LAGER=[brandt,torvalla,rebil,bcg,skobes,liljas,nextlease,svenskamotor,jemtbil]
def kor(f):
    ut=[]
    try:
        for r in f():
            if r: ut.append(r)
    except Exception as e: print(f.__name__,'FEL',repr(e)[:200],flush=True)
    print(f.__name__,len(ut),'varav beg',sum(r['begagnad'] for r in ut),flush=True); return ut
# ---------- kampanjsidor ----------
EL=r'(?i)\bEX30|EX40|EC40|EX60|EX90|ES90|Polestar|\bID\.? ?(?:Polo|Cross|Tiguan|Buzz|\d)|\bEV[2-9]\b|Ioniq|Inster|e-tron(?! ?tfsi)|Enyaq|Elroq|Epiq|Peaq|\bBorn\b|Tavascan|Raval|Renault [45]\b|\bR[45]\b|electric|elektrisk|\bPV5|Lynk & Co 02|Gen-E|Capri|Explorer|EQ teknologi'
# handlare med flera anläggningar: kampanjen gäller hela företaget, så ort lämnas tom och orterna läggs i "orter"
ORTER={'helmia.se': ['Karlstad', 'Arvika', 'Filipstad', 'Karlskoga', 'Sunne', 'Torsby'], 'www.brandtbil.se': ['Lidköping', 'Skövde', 'Mariestad', 'Falköping', 'Vänersborg', 'Uddevalla', 'Stenungsund'], 'lecab.se': ['Karlstad', 'Arvika'], 'rebil.se': ['Falun', 'Borlänge', 'Ludvika'], 'www.smalandskabil.se': ['Växjö', 'Kalmar', 'Vetlanda'], 'www.liljasbil.se': ['Kalmar', 'Växjö', 'Nybro', 'Tingsryd'], 'www.skobes.se': ['Nyköping', 'Västervik', 'Vimmerby', 'Oskarshamn'], 'www.stendahlsbil.se': ['Lilla Edet', 'Stenungsund'], 'nybergsbil.se': ['Jönköping', 'Nässjö', 'Habo'], 'bilbolaget.nu': ['Gävle', 'Sandviken', 'Hudiksvall', 'Bollnäs', 'Sundsvall', 'Norrtälje', 'Östhammar'], 'www.bilbolaget.com': ['Umeå', 'Örnsköldsvik'], 'www.ahlbergbil.se': ['Karlskrona', 'Karlshamn', 'Ljungby', 'Olofström', 'Sölvesborg'], 'borasbil.se': ['Borås', 'Kinna', 'Ulricehamn'], 'www.kronobergsbil.se': ['Växjö', 'Ljungby'], 'mollerbil.se': ['Västerås', 'Eskilstuna', 'Uppsala'], 'bilcentrumgruppen.se': ['Kristianstad', 'Hässleholm'], 'www.torvallabil.se': ['Haninge', 'Värmdö', 'Sätra'], 'bilgruppeninorr.se': ['Sundsvall', 'Kramfors', 'Umeå', 'Skellefteå'], 'www.bilmansson.se': ['Eslöv', 'Hässleholm', 'Kristianstad', 'Lund', 'Ystad', 'Ängelholm']}
def tabell(x):
    """prisrader med både billån och privatleasing: tar priset i privatleasingkolumnen på första raden"""
    P=r'(\d{1,2}[ .]\d{3}) kr ?/ ?mån'
    for r,n in ((r'(?i)Smarta billån(?: fr\.?)? Privatleasing(?: fr\.?)?(?: Pris(?: fr\.?)?)? (.{3,80}?) '+P+' '+P,3),(r'(?i)Privatleasing Smarta billån (.{3,80}?) (?:\d{3} \d{3} kr )?'+P+' '+P,2),(r'(?i)Modell Privatleasing(?: Pris)? (.{3,90}?) '+P,2)):
        m=re.search(r,x)
        if m and not re.search('(?i)kr|billån|exkl',m.group(1)) and ' kr' not in m.group(1): return tal(m.group(n)),m.start(),m.group(1)
    m=re.search(r'(\d[ .]\d{3}):-\s*/m[åa]n\w*\*? Hyundai Privatleasing',x)
    return (tal(m.group(1)),m.start(),None) if m else (None,None,None)
def kpris(x):
    """första priset som uttryckligen är privatleasing; None om det är oklart"""
    for m in re.finditer(r'(?i)privat.?leas\w*',x):
        s=x[m.end():m.end()+130]
        q=re.match(r'(?i)(?:(?!billån|smarta|pris\b(?! fr)|modell|kr\b|exkl|business|företag|begagn|ränta)[^0-9])*?(?:från|fr\.|för|nu|:|till|endast|leasing|serviceavtal|service|\*|–|-|idag)\s*(?:endast |nu |fr\.? ?|från )?(\d{1,2}[ .]?\d{3})\s*(?:kr|:-)?\s*(?:/|per |i )\s*m[åa]n',s) or re.match(r'(?i)\s*[*\u2022:–-]?\s*(\d{1,2}[ .]\d{3})\s*(?:kr|:-)\s*(?:/|per )\s*m[åa]n',s) or re.match(r'(?i)(?:(?!billån|smarta|\bpris\b|modell|kr\b|exkl|business|företag|begagn|ränta).){0,90}?(?:från|fr\.|för)\s*(?:endast )?(\d{1,2}[ .]?\d{3})\s*(?:kr|:-)?\s*(?:/|per |i )\s*m[åa]n',s)
        if q and not re.match(r'\w*[*\d ]*\s*\(?(?:exkl|ex\.)',s[q.end():]) and 'Läs hela erbjudandet' not in s[q.end():q.end()+45]: return tal(q.group(1)),m.start()
    return None,None
KS={
'helmia.se':('Helmia Bil','Karlstad',['https://helmia.se/kopa/volvo-cars/','https://helmia.se/kopa/renault/','https://helmia.se/kopa/dacia/','https://helmia.se/kopa/polestar/','https://helmia.se/kopa/lynk-co/','https://helmia.se/kopa/privatleasing/','https://helmia.se/'],r'/kopa/[^/]+/erbjudande/[^/]+'),
'www.brandtbil.se':('Brandt Bil',None,['https://www.brandtbil.se/kampanjer/'],r'/kampanjer/[^/]+/[^/]+'),
'lecab.se':('Lecab Bil','Karlstad',['https://lecab.se/bilar/erbjudanden/'],r'lecab\.se/erbjudande/[^/]+'),
'motorcentralen.se':('Motorcentralen','Umeå',['https://motorcentralen.se/erbjudanden/','https://motorcentralen.se/audi/erbjudanden/','https://motorcentralen.se/cupra/erbjudanden/','https://motorcentralen.se/'],r'motorcentralen\.se/erbjudanden/[^/]+'),
'rebil.se':('Rolf Ericson Bil','Falun',['https://rebil.se/erbjudanden/','https://rebil.se/erbjudanden/dacia/','https://rebil.se/erbjudanden/renault/','https://rebil.se/erbjudanden/volvo/'],r'/erbjudanden/(?:dacia|renault|volvo|lynk-co|polestar)/[^/]+'),
'www.smalandskabil.se':('Småländska Bil','Växjö',['https://www.smalandskabil.se/kampanjer/','https://www.smalandskabil.se/kampanjer/page/2/'],r'smalandskabil\.se/kampanjer/(?!page)[^/]+'),
'www.liljasbil.se':('Liljas Bil','Kalmar',['https://www.liljasbil.se/erbjudande/'],r'/erbjudande/[^/]+'),
'www.skobes.se':('Skobes Bil','Nyköping',['https://www.skobes.se/kampanjer/'],r'/kampanjer/[^/]+'),
'www.stendahlsbil.se':('Stendahls Bil','Stenungsund',['https://www.stendahlsbil.se/erbjudanden/'],r'/erbjudande/[^/]+'),
'bilbolaget.nu':('Bilbolaget','Gävle',['https://bilbolaget.nu/erbjudanden/','https://bilbolaget.nu/finansiering/privatleasing/erbjudanden/'],r'bilbolaget\.nu/erbjudanden/[^/]+'),
'www.bilbolaget.com':('Bilbolaget Nord','Umeå',['https://www.bilbolaget.com/erbjudanden/'],r'/erbjudanden/[^/]+'),
'www.ahlbergbil.se':('Ahlberg Bil','Karlskrona',['https://www.ahlbergbil.se/bilar/volvo/aktuella-erbjudanden','https://www.ahlbergbil.se/bilar/volvo/kampanjer'],r'/erbjudanden/[^/]+'),
'borasbil.se':('Borås Bil','Borås',['https://borasbil.se/kampanjer','https://borasbil.se/privatleasing'],r'/kampanjer/[^/]+|/[a-z-]+/privatleasing$'),
'bilpunkten.se':('Bilpunkten','Borås',['https://bilpunkten.se/','https://bilpunkten.se/varumarken/hyundai/kampanjer/','https://bilpunkten.se/varumarken/suzuki/kampanjer/','https://bilpunkten.se/varumarken/mitsubishi/kampanjer/'],r'bilpunkten\.se/[a-z]+-kampanjer/[^/]+'),
'hyundailulea.se':('Hyundai Luleå','Luleå',['https://hyundailulea.se/','https://hyundailulea.se/erbjudanden/'],r'/erbjudanden/[^/]+'),
'bilgruppeninorr.se':('Bilgruppen i Norr',None,['https://bilgruppeninorr.se/','https://bilgruppeninorr.se/sundsvall/','https://bilgruppeninorr.se/umea/','https://bilgruppeninorr.se/skelleftea/','https://bilgruppeninorr.se/kramfors/'],r'/kampanj/[^/]+|/(?:umea|sundsvall|kramfors|skelleftea)/kampanj/[^/]+'),
'www.jemtbil.se':('JemtBil','Östersund',['https://www.jemtbil.se/erbjudanden/','https://www.jemtbil.se/aktuella-kampanjer/'],r'/erbjudanden/[^/]+'),
'bilborsen.com':('Bilbörsen','Nyköping',['https://bilborsen.com/privatleasing/','https://bilborsen.com/kampanjer/','https://bilborsen.com/'],r'/kampanjer/[^/]+'),
'bilinvest.se':('Bilinvest','Umeå',['https://bilinvest.se/','https://bilinvest.se/privatleasing/'],r'privatleasa/[^/]+'),
'bilkompaniet.se':('Bilkompaniet','Borlänge',['https://bilkompaniet.se/','https://bilkompaniet.se/privatleasing/'],r'/volvo-privatleasing|(?:kampanj|erbjudande)[^/]*/[^/]+'),
'visbybilcity.se':('Visby BilCity','Visby',['https://visbybilcity.se/kampanjer'],r'/kampanjer/[^/]+'),
'www.vmcgotland.se':('Visby Motorcentral','Visby',['https://www.vmcgotland.se/kampanjer','https://www.vmcgotland.se/erbjudanden'],r'/(?:kampanjer|erbjudanden)/[^/]+'),
'nordemansbil.se':('Nordemans Bil','Sandviken',['https://nordemansbil.se/','https://nordemansbil.se/erbjudanden'],r'/erbjudanden/[^/]+'),
'mollerbil.se':('Möller Bil',None,['https://mollerbil.se/vw/erbjudanden/','https://mollerbil.se/audi/erbjudanden/','https://mollerbil.se/skoda/erbjudanden/','https://mollerbil.se/cupra/erbjudanden/','https://mollerbil.se/seat/erbjudanden/'],r'/erbjudanden/[^/]+'),
'karmauto.se':('Karmauto','Göteborg',['https://karmauto.se/hyundai-erbjudanden','https://karmauto.se/mazda-erbjudanden','https://karmauto.se/'],r'erbjudand|deal'),
'www.upplandsbilforum.se':('Upplands Bilforum','Uppsala',['https://www.upplandsbilforum.se/kia-kampanj/'],r'/kampanj/[^/]+'),
'www.torvallabil.se':('Torvalla Bil','Haninge',['https://www.torvallabil.se/','https://www.torvallabil.se/kopa-bil/privat/kampanjer/'],r'torvallabil\.se/(?:kia|mazda|suzuki|subaru)/[^/]+/$'),
'www.engstromsbil.se':('Engströms Bil','Linköping',['https://www.engstromsbil.se/kampanjer/'],r'/kampanj/[^/]+'),
'bilcentrumgruppen.se':('Bilcentrumgruppen','Kristianstad',['https://bilcentrumgruppen.se/kampanjer'],r'/kampanjer/[^/]+'),
'bilfocusdalarna.se':('Bilfocus Dalarna','Falun',['https://bilfocusdalarna.se/'],r'kampanj|erbjud'),
'www.alandersbil.se':('Alanders Bil','Östersund',['https://www.alandersbil.se/'],r'kampanj|erbjud|leas'),
}
def tolka(d,u,h,x,grans=650):
    """gör en kampanjsidas text till en rad, eller None"""
    namn,ort=KS[d][:2] if d in KS else ('Bilmånsson',None)
    for s in ('Läs hela erbjudandet','Fler kampanjer','Fler erbjudanden','Andra erbjudanden','Se alla erbjudanden','Relaterade','Snabblänkar','Andra kampanjer','Fler aktuella','Mer från','Skicka intresseanmälan','LÄS MER'):
        i=x.find(s,80)
        if i>0: x=x[:i]
    if re.search('(?i)begagn|businesslease|företagsleas|foretagsleas|business.?leas|förmånsv|tjänstebil',h+' '+u): return None
    if re.search('(?i)privat.?leas',h):   # rubriken gäller privatleasing: första priset direkt efter rubriken räcker
        m=re.match(r'(?i).{0,%d}?(?:från|fr\.|–|för|)\s*(\d{1,2}[ .]?\d{3})\s*(?:kr|:-)?\s*(?:/|per )\s*m[åa]n'%(len(h)+45),x)
        p,i=(tal(m.group(1)),0) if m and not re.search('(?i)billån|exkl',m.group(0)+x[m.end():m.end()+12]) else kpris(x)
    else: p,i=kpris(x)
    if re.search('(?i)kampanjer$',h.strip()): return None   # märkets samlingssida, inte en bil
    tp,ti,tn=tabell(x)
    if tp and (not p or ti<i): p,i=tp,ti
    if tp and p==tp and tn and h: h=h+' – '+tn
    if not p or i>(1300 if p==tp else grans) or not 1500<=p<=15000: return None
    sl=slut(x)
    if sl and sl<IDAG.isoformat(): return None
    mk=marke(h) or marke(x[:200]) ; mo=modell(mk,h) or modell(mk,x[:250])
    if not mk or not mo: return None
    if d in('www.laholmsbil.se','www.kronobergsbil.se') and not modell(mk,h): return None
    if re.search('billanskampanj|vinterhjul',u): return None   # samlingssidor med flera modeller
    rub=h if h and marke(h) or len(h)>12 and mo.lower() in h.lower() else x[max(0,i-5):i+110]
    dm='Laddhybrid' if re.search(r'(?i)laddhybrid|plug-?in|e-hybrid|ehybrid|phev|\bT[68]\b',h) else 'El' if re.search(EL,h+' '+mk+' '+mo) else None
    o=ORTER.get(d); st={'umea':'Umeå','sundsvall':'Sundsvall','kramfors':'Kramfors','skelleftea':'Skellefteå'}.get(u.split('/')[3]) if d=='bilgruppeninorr.se' else None
    if st: ort,o=st,None
    elif o: ort=None
    return rad(orter=o,marke=mk,modell=mo,rubrik=rub,pris=p,drivmedel=dm,saljare=namn+(' '+ort if ort else ''),ort=ort,url=u,kalla=d.replace('www.',''),lagerbil=False,slutdatum=sl,elbilspremie=premie(x),**villkor(('Privatleasing ' if re.search('(?i)privat.?leas',h) else '')+x))
def sida(t):
    m=re.search(r'<h1[^>]*>(.*?)</h1>',t,re.S); h=tx(m.group(1)) if m else ''
    if len(h)>3: return h,tx(t[m.start():])
    x=tx(t); T=re.search(r'<title[^>]*>(.*?)</title>',t,re.S); T=re.split(r' [-|»–] ',tx(T.group(1)))[0] if T else ''
    for s in ('Gå tillbaka','Sök efter: -->','Sök efter:'):
        i=x.find(s)
        if i>=0: return T,x[i+len(s):].lstrip(' ->')
    return T,x
def borasbil():
    """Borås Bils märkessidor listar flera modeller med pris och avtalstid på samma sida"""
    R=[]
    for b,mk in (('peugeot','Peugeot'),('citroen','Citroën'),('lynk-co','Lynk & Co')):
        u='https://borasbil.se/'+b+'/privatleasing'; t,k,e=g(u); x=tx(t)
        if k!='200': continue
        # listar sidan 12, 24 och 36 mån avser priset 36; kortare avtal kostar mer
        for m in re.finditer(r'Kontakta säljare '+re.escape(mk)+r' (.{2,45}?) (?:Privatleasing )?(?:från|fr\.?) (\d{1,2} \d{3}) kr/mån\*?((?:.(?!Kontakta säljare)){0,160})',x):
            a=None if re.match(r' ?12 mån, 24 mån, 36 mån',m.group(3)) else re.match(r' ?(12|24|36) mån',m.group(3)); mil=re.search(r'(\d ?\d{3}) mil/år',m.group(3)); ut=villkor(x)
            R.append(rad(marke=mk,modell=modell(mk,m.group(1)) or m.group(1).split()[0],rubrik=mk+' '+m.group(1),pris=tal(m.group(2)),manader=int(a.group(1)) if a else ut['manader'],mil=tal(mil.group(1)) if mil else ut['mil'],uppl=ut['uppl'],avi=ut['avi'],insats=ut['insats'],drivmedel=None,saljare='Borås Bil',orter=ORTER['borasbil.se'],url=u,kalla='borasbil.se',lagerbil=False,slutdatum=slut(x)))
    print('borasbil.se rader',len(R),flush=True); return R
def kampanj(d):
    if d=='borasbil.se': return borasbil()
    namn,ort,seeds,pat=KS[d]; L=[];R=[];n=0
    for s in seeds:
        t,k,e=g(s)
        if k!='200': continue
        for h in re.findall(r'href="([^"#]+)',t):
            h=html.unescape(h).strip(); h=h if h.startswith('http') else 'https:'+h if h.startswith('//') else 'https://'+d+(h if h.startswith('/') else '/'+h)
            if re.search(pat,h) and d.replace('www.','') in h and h not in seeds and not re.search(r'\.(pdf|jpe?g|png|svg|webp|css|js)|feed|wp-json|dackh|verkstad|transportbil|foretag|tjanstebil|service|mailto|output_format|\?',h): L.append(h)
    for u in list(dict.fromkeys(L))[:90]:
        t,k,e=g(u)
        if k!='200' or e.split('?')[0].rstrip('/') in [s.rstrip('/') for s in seeds]: continue
        n+=1; h,x=sida(t); r=tolka(d,e,h,x,650 if '<h1' in t else 2000)
        if r: R.append(r)
    print(d,'sidor',n,'rader',len(R),flush=True); return R
if __name__=='__main__' and sys.argv[1]=='kampanj':
    D=sys.argv[3:] or list(KS); gamla=[r for r in json.load(open(sys.argv[2]))if not any(d.replace('www.','')==r['kalla'] for d in D)] if sys.argv[3:] else []
    with cf.ThreadPoolExecutor(5) as e: R=[r for L in e.map(lambda d:kampanj(d),D) for r in L]
    if sys.argv[1]=='kampanj': R+=gamla
    json.dump(R,open(sys.argv[2],'w'),ensure_ascii=False,indent=0); print('KLAR',len(R))
# ---------- sajter som kräver webbläsare: tolkar korten som skord_js.js sparat ----------
def franjs(kort,bm):
    K=json.load(open(kort)); R=[]
    def privpris(t):
        L=re.findall(r'(\d{1,2}[ .]\d{3})\s*kr/mån',t.split('Privatleasing',1)[1]); return tal(L[0]) if len(set(L))==1 else None  # två olika priser = kampanj + ordinarie; se nedan
    for n,kalla,namn in (('moller','mollerbil.se','Möller Bil'),('norrland','norrlandsbil.se','Norrlands Bil')):
        for u,t in K.get(n,{}).items():
            if not t.startswith('Ny ') or 'Privatleasing' not in t.split('Kontantpris')[-1]: continue
            d=t.split('Privatleasing',1)[1]; L=[tal(v) for v in re.findall(r'(\d{1,2}[ .]\d{3})\s*kr/mån',d)]
            if not L: continue
            y=re.search(r'\b(20\d\d) /',t); mil=re.search(r'/ ([\d ]+) mil /',t); T=re.sub(r'^Ny ','',t.split(' / ')[0]).replace(' - ',' ',1); T=re.sub(r' 20\d\d$','',T); mk=marke(T)
            o=re.search(r'kr/mån ([A-ZÅÄÖ][a-zåäö]+(?: [A-ZÅÄÖ][a-zåäö]+)?) (?:CUPRA|SEAT|Škoda|Skoda|Volkswagen|Audi)',t)
            R.append(rad(marke=mk,modell=modell(mk,T),rubrik=T,pris=L[0],drivmedel='El' if re.search(EL,T) else None,arsmodell=int(y.group(1)) if y else None,saljare=namn+(' '+o.group(1) if o else ''),ort=o.group(1) if o else None,url=u,kalla=kalla,begagnad=beg(tal(mil.group(1)) if mil else 0,y.group(1) if y else None)))
    for n,kalla,namn in (('ahlberg','ahlbergbil.se','Ahlberg Bil'),('rejmes','rejmesbil.se','Rejmes Bil'),('bilpunkten','bilpunkten.se','Bilpunkten'),('karmauto','karmauto.se','Karmauto')):
        for u,t in K.get(n,{}).items():
            if '/sok?' in u or len(t)>400: continue
            m=re.search(r'Privatleasing (\d{1,2} \d{3})\s*kr/mån',t) or re.search(r'(?i)\bPL fr\.? ?(\d[ .]?\d{3}) ?kr/mån',t) or re.search(r'(\d[ .]\d{3}) kr/mån Leasingpris',t) or (re.search(r'PRIVATLEASING.*Pris: (\d\.\d{3}) kr',t))
            if not m: continue
            y=re.search(r'\b(20[12]\d)\b',t); mil=re.search(r'(?:20\d\d|Mil) ([\d ]+) mil',t); p1=t.split(' ',1)
            if n in('ahlberg','rejmes'): ort=p1[0].capitalize(); T=p1[1].split(' '+y.group(1))[0]
            elif n=='bilpunkten': ort='Borås'; T=t.split(' Årsmodell')[0]
            else: ort=None; T=t.split(' Modellår')[0]
            mk=marke(T); f=re.search(r'Automat (El|Bensin\+El|Bensin|Diesel)\b|Drivmedel: (\w+)',t)
            R.append(rad(marke=mk,modell=modell(mk,T),rubrik=T,pris=tal(m.group(1)),drivmedel=(driv(f.group(1) or f.group(2)) if f else 'Laddhybrid' if re.search('(?i)phev|plug',T) else 'Hybrid' if re.search('(?i)hybrid',T) else 'El' if re.search(EL,T) else None),arsmodell=int(y.group(1)) if y else None,saljare=namn+(' '+ort if ort else ''),ort=ort,url=u,kalla=kalla,begagnad=beg(tal(mil.group(1)) if mil else 0,y.group(1) if y else None)))
    for u,(k,e,x) in json.load(open(bm)).items():   # Bilmånssons kampanjsidor (skrivna som text av sida.js)
        if k!=200: continue
        x=re.sub(r'\s+',' ',x); i=x.find('Kontakta oss'); T=u.rstrip('/').split('/')[-1].replace('-',' '); r=tolka('www.bilmansson.se',u,T,x,2000)
        if r: r['saljare']='Bilmånsson'; r['rubrik']=(r['marke']+' '+re.sub('(?i)^'+re.escape(r['marke'])+' ?','',r['modell']).upper()+' privatleasing (kampanjsida)'); R.append(r)
    return R
# säljare som sajten redan hade 22 dec 2026 (och Hedin) hoppas över på Hyundais gemensamma lagersida
FINNS=r'(?i)hedin|holmgren|r ?a ?motor|bendt|svema|mmc malm'
def slutfor(filer):
    A=[r for f in filer if os.path.exists(f) for r in json.load(open(f))]; S={};ut=[]
    for r in A:
        if r['kalla']=='lager.hyundai.se' and re.search(FINNS,r['saljare']): continue
        r['marke']=norm(r['marke'] or ''); r['marke']={'Mercedes':'Mercedes-Benz','CUPRA':'Cupra','SEAT':'Seat','Mini':'MINI'}.get(r['marke'],r['marke'])
        mo=re.sub('(?i)^'+re.escape(r['marke'])+' +','',r['modell'] or '').strip()
        if mo.islower() or (mo.isupper() and len(mo)>4): mo=mo.title()
        mo=re.sub(r'(?i)^(ex\d0|ec\d0|xc\d0|es90|ev\d|cx-\S+|k4|gl[abce]|cla)$',lambda m:m.group(0).upper(),mo); mo=re.sub('(?i)^ioniq','IONIQ',mo); mo=re.sub(r'^R([45])$',r'\1',mo) if r['marke']=='Renault' else mo; r['modell']=mo
        if r['slutdatum'] and r['slutdatum']<IDAG.isoformat(): r['slutdatum']=None if r['lagerbil'] else r['slutdatum']
        if r['kalla']=='svenskamotor.se' and not r['ort']: r['orter']=['Skövde','Falköping','Lidköping','Mariestad']
        n=(r['saljare'],r['marke'],re.sub(r'\W','',(r['rubrik'] or '').lower())[:60],r['pris'],r['manader'],r['mil'],r['begagnad'])
        if n in S or (r['kalla']=='bilgruppeninorr.se' and not r['ort']): continue
        S[n]=1; ut.append(r)
    return ut
JSK={'mollerbil.se','norrlandsbil.se','ahlbergbil.se','rejmesbil.se','bilpunkten.se','karmauto.se','torvallabil.se','smalandskabil.se','upplandsbilforum.se','bilkompaniet.com'}
def fyll(fil,texter):
    """läser villkor ur bilsidor som bara byggs i webbläsare; rad vars sida inte visar priset stryks"""
    F=json.load(open(texter)); ut=[];bort=0
    for r in json.load(open(fil)):
        if r['kalla'] in JSK and r['lagerbil']:
            k,e,x=F.get(r['url'],[0,'','']); x=re.sub(r'\s+',' ',x); p=str(r['pris'])
            if k!=200 or not re.search(p[:-3]+r'[ .]?'+p[-3:],x): bort+=1; print('struken',r['kalla'],r['rubrik'][:50],r['pris'],k,len(x)); continue
            for s in ('Liknande bilar','Andra bilar','Fler bilar'):
                i=x.find(s,200); x=x[:i] if i>0 else x
            v=villkor(x); a=re.search(r'Privatleasing\s*[–-]\s*(\d\d) månader / (\d ?\d{3}) mil per år',x)
            if a: v['manader'],v['mil']=int(a.group(1)),tal(a.group(2))
            for a,b in v.items():
                if r[a] is None: r[a]=b
            r['elbilspremie']=premie(x); r['slutdatum']=slut(' '.join(plseg(x)))
            f=re.search(r'(?i)(?:drivmedel|bränsle)\s*:? ?(el|bensin|diesel|laddhybrid|hybrid)\b(?!\+)',x)
            if r['drivmedel'] is None and f: r['drivmedel']=driv(f.group(1)) or f.group(1).capitalize()
            if r['kalla']=='norrlandsbil.se': r['ort']=None; r['orter']=['Arvidsjaur','Kiruna','Luleå','Malå','Piteå','Skellefteå']   # sidan säger inte var bilen står
        ut.append(r)
    print(fil,len(ut),'strukna',bort); json.dump(ut,open(fil,'w'),ensure_ascii=False,indent=0)
if __name__=='__main__' and sys.argv[1]=='fyll': [fyll(f,'fyll.json') for f in ('data_js.json','data_lager.json')]
if __name__=='__main__' and sys.argv[1]=='js': R=franjs('kort.json','bm.json'); json.dump(R,open(sys.argv[2],'w'),ensure_ascii=False,indent=0); print('js',len(R))
if __name__=='__main__' and sys.argv[1]=='slut': R=slutfor(['data_lager.json','data_kampanj.json','data_js.json']); json.dump(R,open(sys.argv[2],'w'),ensure_ascii=False,indent=0); print('slut',len(R))
if __name__=='__main__' and sys.argv[1]=='lager':
    F=[f for f in LAGER if len(sys.argv)<4 or f.__name__ in sys.argv[3:]]
    with cf.ThreadPoolExecutor(5) as e: R=[r for L in e.map(kor,F) for r in L]
    if sys.argv[1]=='kampanj': R+=gamla
    json.dump(R,open(sys.argv[2],'w'),ensure_ascii=False,indent=0); print('KLAR',len(R))
# ---------- granska: läser om villkoren ur hela sidtexten (texter.json från texter.py) ----------
MK='jan feb mar apr maj jun jul aug sep okt nov dec'.split()
def alladatum(x):
    ut=[]
    for m in re.finditer(r'(?i)(?:\bt\.? ?o\.? ?m\b\.?|till och med|gäller till|giltig\w* till|slutar|senast|fram till)\s*(?:den |och med )?(?:(20\d\d)-(\d\d)-(\d\d)|(2[5-9])(\d\d)(\d\d)\b|(\d{1,2})/(\d{1,2})(?:\s*[-–/ ]\s*(20\d\d|2\d)\b)?|(\d{1,2}) (jan|feb|mar|apr|maj|jun|jul|aug|sep|okt|nov|dec)[a-zåäö]*\.?(?: (20\d\d))?)',x):
        q=m.groups()
        if q[0]: y,mo,d=q[0],q[1],q[2]
        elif q[3]: y,mo,d='20'+q[3],q[4],q[5]
        elif q[6]: y,mo,d=q[8] or IDAG.year,q[7],q[6]; y=int(y)+2000 if int(y)<100 else y
        else: y,mo,d=q[11] or IDAG.year,MK.index(q[10].lower())+1,q[9]
        y,mo,d=int(y),int(mo),int(d)
        if not 1<=mo<=12: continue
        while d>28:
            try: datetime.date(y,mo,d); break
            except ValueError: d-=1   # sidor skriver t.ex. 31/9
        ut.append(datetime.date(y,mo,max(d,1)).isoformat())
    return ut
BEL=r'(?<!\d)(?<!\d[ .])(\d{1,2}[ .]?\d{3}|0)\s*(?:kr|:-)\s*'
def insatser(x):
    """[(position, belopp)] för varje angiven första förhöjd hyra/insats i privatleasingtext"""
    ut=[]
    for m in re.finditer('(?i)'+BEL+r'(?:betalas )?(?:i |som )?(?:en )?(?:första )?(?:förhöjd|kontantinsats|insats|kontant\b)|(?:förhöjd[a-zåäö ]{0,30}|kontantinsats |insats )(?:på|om)\s*'+BEL+r'|utan (?:någon )?(?:första )?(?:förhöjd\w*|kontantinsats|insats|handpenning)(?!, låneskuld)|ingen handpenning',x):
        f=x[max(0,m.start()-90):m.start()]
        if re.search('(?i)kontantpriset är|kreditbelopp|delbetala',f) or re.search('(?i)billån|exkl|business',f[-45:]): continue
        if re.match(r'(?i)[^.]{0,45}?(?:\+ ?\d|höjs)',x[m.end():m.end()+60]): continue   # alternativ utan insats, dyrare
        v=m.group(1) or m.group(2); ut.append((m.start(),tal(v) if v else 0))
    return ut
def insatsfor(x,p):
    L=insatser(x); B=sorted({b for _,b in L})
    if not B: return None,False
    if len(B)==1: return B[0],False
    P=str(p); S=set()
    for m in re.finditer(r'(?<!\d)'+P[:-3]+r'[ .]?'+P[-3:]+r'(?!\d)',x):
        efter=[(a,b) for a,b in L if m.end()<=a<=m.end()+130 and not re.search(r'\d[ .]?\d{3}\s*(?:kr|:-)?\s*/ ?m',x[m.end()+12:a])]
        fore=[(a,b) for a,b in L if m.start()-75<=a<m.start() and re.search(r':\s*(?:från )?$',x[a:m.start()])]
        if fore: S.add(fore[-1][1])
        elif efter: S.add(efter[0][1])
    return (S.pop(),False) if len(S)==1 else (None,True)
def granska(fil,texter):
    T=json.load(open(texter)); ut=[]; bort=[]
    alla=json.load(open('data_fore.json'))
    for r in alla:
        k=r['kalla']
        if k in('nybergsbil.se','kronobergsbil.se','laholmsbil.se'): bort.append((k,'annan agents källa',r['modell'],r['url'])); continue
        if k=='lager.hyundai.se': bort.append((k,'behöver tillåtelse',r['modell'],r['url'])); continue
        x=T.get(r['url'],'')
        if not x or x.startswith('STATUS'): bort.append((k,'sidan gick inte att läsa '+x[:12],r['modell'],r['url'])); continue
        hel=x
        for s in ('Liknande bilar','Du kanske också är intresserad','Fler erbjudanden från','Fler kampanjer','Läs hela erbjudandet','Andra bilar'):
            i=x.find(s,1200); x=x[:i] if i>0 else x
        d=alladatum(hel if k=='bilmansson.se' else x); gamla=[v for v in d if v<IDAG.isoformat()]
        if gamla: bort.append((k,'utgången '+max(gamla),r['modell'],r['url'])); continue
        r['slutdatum']=min(d) if d else None
        rp=[tal(v) for v in re.findall(r'(?i)(?:PL|privat.?leas\w*)\W{0,3}(?:fr\w*\.?|från)?\s*(\d[ .]?\d{3})\s*(?:kr|:-)',r['rubrik'] or '')]
        if rp and r['pris'] not in rp: bort.append((k,f"rubriken säger {rp[0]}, sidan {r['pris']}",r['modell'],r['url'])); continue
        if re.search(r'(?i)premie\w* sänker du kostnaden',x) and r['pris']<3000 and k=='svenskamotor.se': bort.append((k,'pris efter elbilspremie',r['modell'],r['url'])); continue
        if k=='bilpunkten.se' and r['lagerbil'] and not (r['modell'].upper(),r['pris']) in {(q['modell'].upper(),q['pris']) for q in alla if q['kalla']==k and not q['lagerbil']}: bort.append((k,'sidan säger bara "Leasingpris"',r['modell'],r['url'])); continue
        r['insats'],oklar=insatsfor(hel if k=='bilmansson.se' else x,r['pris']); A=[]
        if oklar: A.append('Sidan anger flera insatser och det framgår inte vilken priset avser')
        rent=re.sub(r'(?i)(?:kreditbelopp|avbetalningstid|kampanjpris gäller|kampanjpris\b|(?<!Säkerhetsbetyg )assistans(?!system)|billån|smarta lån|delbetala|business.?lease|företagsleasing|kontantpriset|löptid)[^.]{0,220}','. ',x)
        man={int(v) for v in re.findall(r'(?i)\b(12|24|36|48) ?(?:mån\b|månader|månaders)(?! räntefri)',rent)}
        mer={}   # säljarens pris för fler mil: "1 500 mil/år +349 kr/mån"
        for a,b in re.findall(r'(?i)(\d ?\d{3})\s*mil\s*(?:/|per )\s*[åa]r\s*:?\s*\+ ?(\d{2,4})\s*(?:kr|:-)',x): mer.setdefault(str(tal(a)),set()).add(int(b))
        r['mer']={a:v.pop() for a,v in mer.items() if len(v)==1} or None
        rent=re.sub(r'(?i)(?:uppgradera till|upp till|utöka[^.:]{0,25}:?)\s*\d ?\d{3}\s*mil\s*(?:/|per )\s*[åa]r|\d ?\d{3}\s*mil\s*(?:/|per )\s*[åa]r\s*:?\s*\+',' ',rent)
        ar={tal(v) for v in re.findall(r'(?i)(\d ?\d{3})\s*mil?\s*(?:/|per )\s*[åa]r',rent)}|{int(v)*100 for v in re.findall(r'(?i)(\d\d)[ .]?000 km\s*/\s*[åa]r',rent)}
        ar={v for v in ar if 1000<=v<=2500}
        if k=='borasbil.se':
            r['manader']=36   # 12 och 24 mån kostar mer enligt sidan
            r['mil']=1000; r['insats']=0 if r['marke']=='Lynk & Co' else None
        elif k=='liljasbil.se':
            topp=x.split('En ny bil utan kontantinsats')[0]; a={tal(v) for v in re.findall(r'(?i)(\d ?\d{3})\s*mil\s*/\s*år',topp)}
            if len(a)>1: a={tal(v) for v in re.findall(r'(?i)(\d ?\d{3})\s*mil\s*/\s*år(?!\s*:?\s*\+)',topp)}   # "1 500 mil/år: +500 kr/mån" är tillval
            if len(a)==1: r['mil']=a.pop()
        else:
            if r['manader'] is None and len(man)==1: r['manader']=man.pop()
            elif r['manader'] and not re.search(r'(?i)\b%d ?(?:mån|måna|MÅN)|Avtalstid:? ?%d'%(r['manader'],r['manader']),x): r['manader']=None
            if r['mil'] is None and len(ar)==1: r['mil']=ar.pop()
            elif r['mil'] is None and not ar:
                t={tal(v) for v in re.findall(r'(?i)(?<![\d ])(3 ?000|4 ?500)\s*mil\s*(?:/ ?|på |under )36',rent)}|{tal(v) for v in re.findall(r'(?i)36 ?mån\w*\s*(?:/|och|,|med|&)?\s*(?:max\.? |maximalt )?(3 ?000|4 ?500)\s*mil',rent)}
                if len(t)==1 and r['manader'] in(None,36): r['mil']=t.pop()//3; r['manader']=36
        if k!='liljasbil.se':   # uttryckliga villkorsmeningar för privatleasing går före allt annat
            S=set()
            for p in (r'Ziklo[^)]{0,20}\)?\.? (\d\d) mån\w*,? (\d\d?)[ .]000 (km|mil)/år',r'Avtalstid:? (\d\d)(?: mån\w*)?,? max\.? (\d) ?000 (mil) kör',r'(?i)privatleasing:? avtalstid (\d\d) mån\w* baserat på (\d) ?000 (mil)/',r'förhöjd hyra\. (\d\d) månader\. (\d) ?000 (mil)/år'):
                for a,b,e in re.findall(p,hel if k=='bilmansson.se' else x): S.add((int(a),int(b)*100 if e=='km' else int(b)*1000 if int(b)<3 else int(b)*1000*12//int(a)))
            if len(S)==1: r['manader'],r['mil']=S.pop()
            if r['manader'] is None and re.search(r'36 månaders leasingperiod',x): r['manader']=36
        if k=='torvallabil.se':   # rutans standardvillkor gäller inte alltid: jämför med säljarens text
            y=x.replace('36 mån, 1000 mil/år','',1).replace('36 mån, 1500 mil/år','',1)
            q=re.search(r'(?i)\b(24|36) ?mån\w*\s*[/,]\s*(\d ?\d{3}) ?mil(?! ?/ ?år)',y)
            if q:
                ma=int(q.group(1)); mi=tal(q.group(2))*12//ma
                if ma!=r['manader']: r['manader'],r['mil']=ma,mi
                elif mi!=r['mil']: r['mil']=None; A.append('Sidan anger två olika körsträckor')
            q=re.search(r'(?i)leasing\w* 24 ?mån',(r['rubrik'] or ''))
            if q and r['manader']!=24: r['manader']=24; r['mil']=None
        m=re.search(r'(?i)obligatorisk (?:halv|hel)?försäkring[^.]{0,90}',hel if k=='bilmansson.se' else x)
        if m and not re.search('inkluderar inte',x[max(0,m.start()-70):m.start()]):
            b=re.search(r'(\d{3}) kr/mån',m.group(0)); A.append('Obligatorisk försäkring'+(' hos Volvia' if 'Volvia' in m.group(0) else ' via Ayvens' if 'Ayvens' in m.group(0) else '')+' tillkommer'+(f', {b.group(1)} kr/mån' if b else ' (belopp anges inte)'))
        elif m: A.append('Obligatorisk försäkring ingår inte')
        if r['uppl'] is None:   # "Avtalstid: 36 månader, max. 3 000 mil ... Uppläggn. avg. 995 kr och admin. avg. 59 kr/mån" (Santanders villkorsmening för privatleasing)
            q={(int(a),int(b)) for a,b in re.findall(r'Avtalstid:? 36(?: mån\w*)?,? max\.? 3 ?000 mil[^|]{0,60}?Uppläggn\w*\.? ?(?:avg\.?)? (\d{3}) kr och admin\w*\.? ?(?:avg\.?)? (\d{2,3}) kr/mån',hel if k=='bilmansson.se' else x)}
            if len(q)==1: r['uppl'],r['avi']=q.pop()
        r['anm']='. '.join(A) or None; ut.append(r)
    json.dump(ut,open(fil,'w'),ensure_ascii=False,indent=0); json.dump(bort,open('strukna.json','w'),ensure_ascii=False,indent=0)
    import collections; print('kvar',len(ut),'strukna',len(bort)); print(collections.Counter((b[0],b[1]) for b in bort))
if __name__=='__main__' and sys.argv[1]=='granska': granska('data.json','texter.json')
