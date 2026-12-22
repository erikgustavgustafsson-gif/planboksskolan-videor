"""Din Bil (dinbil.se): privatleasing på lagerbilar + märkenas kampanjsidor.  python3 skord_dinbil.py dinbil.json
Lagerbilar: samma sökning som sidans filter "Visa endast privatleasing". Kampanjer: sidorna /<märke>/erbjudanden/... i sajtens sitemap.
robots.txt tillåter allt (kontrollerat 2026-12-22; skriptet stannar om det ändras). 401/403/429 = stopp. Ca 2 anrop/s.
audistockholm.se, audigoteborg.se, skodastockholm.se, vwstockholm.se skickar vidare till dinbil.se. audihelsingborg.se förbjuder robotar: hämtas inte."""
import re,json,subprocess,sys,time,html,datetime
UA='Mozilla/5.0 (compatible; JamforaPrivatleasing-bot/1.0; +https://jamforprivatleasing.se)';B='https://dinbil.se';IDAG=datetime.date.today().isoformat()
def get(u,data=None):
    for f in range(3):
        a=['curl','-sL','-m','60','-A',UA,'-w','\n%{http_code}']+(['-H','content-type: application/json','--data',json.dumps(data)] if data else [])
        b,_,k=subprocess.run(a+[u],capture_output=True,text=True).stdout.rpartition('\n');time.sleep(.55)
        if k in('401','403','429'):raise SystemExit('STOPP '+k+' '+u)
        if k in('200','404'):return b,k
        time.sleep(3)
    return '',k
def txt(s):
    t=re.sub(r'<(script|style|header|nav|footer)[^>]*>.*?</\1>',' ',s,flags=re.S);t=html.unescape(re.sub(r'<[^>]+>','|',t))
    t=re.sub(r'[\s|]*\|[\s|]*',' | ',t.replace('\xa0',' '));return t[t.rfind('Jobba på Din Bil | ')+19:]
def datum(t):
    m=re.search(r'(?:gäller|senast)[^|]{0,75}?(\d\d)\.(\d\d)\.(20\d\d)',t)
    if m:return f'{m[3]}-{m[2]}-{m[1]}'
    m=re.search(r't\.o\.m\.? (\d\d?)/(\d\d?)\s*[–-]\s*(20\d\d)',t)
    if m:return f'{m[3]}-{int(m[2]):02}-{int(m[1]):02}'
    m=re.search(r'(?i)t\.o\.m\.? (\d\d?) (mars|december|januari|februari) (20\d\d)',t)
    if m:return f'{m[3]}-{dict(januari="01",februari="02",mars="03",december="12")[m[2].lower()]}-{int(m[1]):02}'
UPPL,AVI=495,59   # dinbil.se/<märke>/privatleasing: "uppläggningsavgift på 495 kr ... administrationsavgift på 59 kr", 0 kr med e-faktura
DR={'Hybrid el/bensin':'Laddhybrid','El':'El','Bensin':'Bensin','Diesel':'Diesel'}
def lager():
    ut={};bort=[]
    for m,kod in(('audi','A'),('volkswagen','V'),('skoda','C'),('cupra','X'),('seat','S')):
        s,_=get(f'{B}/{m}/bilar-i-lager/alla-bilar-i-lager')
        d=json.loads(re.search(r'__NEXT_DATA__"[^>]*>(.*?)</script>',s,re.S)[1])['props']['pageProps'];i=d['initialRetailerData'];n=d['filteredCarsResponse']['filter']['privateLeasing'][0]['count']
        if not n:print(m,'0 lagerbilar med privatleasing');continue
        b={"filterRequest":{"uniqueRetailerIds":[],"showOnlyLeasing":True},"searchString":"","allRetailerIds":i['retailerIds'],"allLocationIds":i['locationIds'],"retailers":[],"defaultBrand":m,"defaultBrandCode":kod,"isDinBil":True}
        c=json.loads(get(f'{B}/api/lagerbilar/getcarswithfilter?limit=500&searchString=',b)[0]).get('filteredCars',[]);print(m,'sidan säger',n,'hämtade',len(c),flush=True)
        # några säljare skriver privatleasingpriset bara i annonstexten: sök på ordet och läs priset där
        b2=dict(b,filterRequest={"uniqueRetailerIds":[]},searchString='privatleasing');c2=json.loads(get(f'{B}/api/lagerbilar/getcarswithfilter?limit=500&searchString=privatleasing',b2)[0]).get('filteredCars',[])
        for q in c2:
            if q['pricePoints']['samsPrivateLeasingCost'] or q['used'] or q['brandCode']!=kod or q['brand'].lower()!=m:continue
            t=q['searchString'].split(', '+q['brand']+',')[0]+' '+(q['version'] or '')
            x=re.search(r'(?i)privatleas[^.!?]{0,60}?(\d[ .]?\d{3}) ?(?::-|kr)',t) or re.search(r'(?i)\*privatleasing (?:från )?(\d ?\d{3})\*',t)
            if not x:continue
            mm=re.search(r'(\d\d) ?mån',t);mi=re.search(r'(\d ?\d{3}) ?mil',t)
            q['leasing']={'term':int(mm[1]) if mm else None,'annualMiles':int(mi[1].replace(' ','')) if mi else None};q['pricePoints']['actualSamsPrivateLeasingCost']=int(re.sub(r'\D','',x[1]));q['itext']=True;c.append(q)
        for q in c:
            l=q['leasing'];p=q['pricePoints']['actualSamsPrivateLeasingCost'];reg=(q['regNumber'] or '').lower()
            if not reg or not p or p<900:bort.append((reg,p,'orimligt pris hos säljaren'));continue
            t=q['searchString'].split(', '+q['brand']+',')[0]
            man=l['term'] if l['term'] in(12,24,36) else None
            mt=re.search(r'(\d\d) ?mån(?!\w* *(?:fri |ny|bil|vagn|fabriks|till)?\w*garanti)',t)
            if mt and man and int(mt[1])!=man:man=None   # säljarens text säger emot fältet
            mil=l['annualMiles'] if l['annualMiles'] in(1000,1500,2000,2500,3000) else None
            sl=datum(t)
            if sl and sl<IDAG:bort.append((reg,p,'slutdatum passerat '+sl));continue
            beg=bool(q['used'] or q['mileage']>100 or q['modelYear']<datetime.date.today().year-1)
            namn=q['dinBilRetailerName'] or 'Din Bil'
            namn=re.sub(r' - Begagnade.*','',namn)
            ver=re.sub(r'\s+',' ',q['version'] or '').strip()
            ut[reg]=dict(marke='Skoda' if q['brand']=='Skoda' else q['brand'],modell=q['carInfoSaleName'] or q['model'],rubrik=f"{q['brand']} {q['model']} {ver}",pris=p,manader=man,mil=mil,insats=0 if re.search(r'(?i)\b0 kr i (kontant)?insats|utan insats',t) else None,uppl=UPPL,avi=AVI,mer=None,drivmedel='Hybrid' if q['fuelType']=='Hybrid el/bensin' and not re.search(r'(?i)e-?hyrbid|e-?hybrid|plug-?in|laddhybrid|\biv\b|phev',' '.join([ver,q['carInfoSaleName'] or '',t])) else DR.get(q['fuelType'],q['fuelType']),arsmodell=q['modelYear'],saljare=namn,ort=re.sub(r'^Din Bil / (Audi Center|Audi|Volkswagen|Skoda|SEAT|CUPRA) ?','',namn) if '/' in namn else None,
                url=f'{B}/bilar-i-lager/begagnat/{reg}' if q['used'] else f'{B}/{m}/bilar-i-lager/alla-bilar-i-lager/{reg}',kalla='dinbil.se',begagnad=beg,lagerbil=True,slutdatum=sl,pris_i_text=bool(q.get('itext')),matarmil=q['mileage'])
    return list(ut.values()),bort
def kampanj():
    u=[x for x in re.findall(r'<loc>([^<]+)',get(B+'/sitemap.xml')[0]) if re.search(r'/(audi|volkswagen|skoda|cupra|seat)/erbjudanden/',x) and not re.search(r'service|dack|business|thule|garanti|cargo|crafter|tillbehor|vi-koper',x)]
    ut=[];bort=[]
    for x in u:
        s,k=get(x);t=txt(s)
        if k!='200':continue
        mk={'audi':'Audi','volkswagen':'Volkswagen','skoda':'Skoda','cupra':'Cupra','seat':'Seat'}[x.split('/')[3]]
        if not re.search(r'(?i)privatleasing',t):continue
        seg=t.split(' | ');rub=(seg[1]+' '+seg[0] if mk=='Cupra' else seg[0] if len(seg[1])>=60 else seg[1] if mk=='Skoda' else ' '.join(dict.fromkeys(seg[:2])))
        sett=set();sl=datum(t)
        if sl and sl<IDAG:bort.append((x,sl));continue
        i0=t.find('Teknisk data');huvud=t if i0<0 else t[:i0]
        tr=list(re.finditer(r'Privatleasing (?:(\d\d) mån )?från (?:\| )?(\d[\d .]{2,6}?) ?(?:kr|:-)/mån([^|]*)',huvud))
        if not tr:tr=[z for z in re.finditer(r'(?P<n>) (?P<m>)från \| (\d[\d .]{2,6}?) ?kr/mån(\*)',huvud)][:1] if re.search(r'\*Audi Privatleasing',t) and mk=='Audi' else []
        for z in tr:
            g=z.groups();pr=int(re.sub(r'\D','',g[-2]))
            if pr in sett:continue
            sett.add(pr);f=huvud[:z.start()].rstrip(' |').split(' | ')[-1].strip()
            namn=f if len(f)<62 and not f.endswith('.') and re.search(r'(?i)audi|q3|cupra|raval|polo|golf|id\.|tiguan|tayron|taigo|t-roc|passat|caddy|formentor',f) else rub
            stj='**' if g[-1].strip().endswith('**') else '*'
            fot=re.search(r'(?<!\*)'+re.escape(stj)+r'(?!\*)(?=[^|]{0,60}?(?:mån|1000 mil))([^|]*?)(?=\*\*|$|\|)',t[z.end():]);fo=fot[1] if fot else ''
            fo=fo if re.search(r'mån|\b3 år',fo) else ''
            mm=re.search(r'(\d\d) ?mån',fo);mi=re.search(r'(\d[ .]?\d{3}) ?mil/ ?år',fo)
            man=int(g[0]) if len(g)==3 and g[0] else int(mm[1]) if mm else 36 if re.search(r'avtal på 3 år',fo) else None
            ins=re.search(r'(\d[\d .]*\d) ?(?:kr|:-) i första förhöjd|förhöjd leasingavgift om (\d[\d .]*\d)',fo)
            ins=int(re.sub(r'\D','',ins[1] or ins[2])) if ins else 0 if re.search(r'0 ?% särskild leasingavgift|ingen särskild leasingavgift',fo) else None
            a=(namn+' '+rub).lower();dr='Laddhybrid' if re.search(r'e-?hybrid|plug-?in|tfsi e\b',a) else 'El' if re.search(r'e-tron|\bid\.|born|tavascan|raval|epiq|enyaq|elroq|peaq',a) else 'Bensin' if re.search(r'tsi|tfsi|mildhybrid',a) or re.search(r'\bpolo\b',a) else {'El':'El','Bensin':'Bensin','Laddhybrid (el/bensin)':'Laddhybrid'}.get((re.search(r'Bränsletyp: ([^|]+?) \|',t) or [0,''])[1])
            beg='egagnad' in seg[0];lag=beg or namn.startswith('Lagerbil') or 'Omgående leverans' in huvud
            if not fo:bort.append((x,pr,'inga privatleasingvillkor hittade'));continue
            ut.append(dict(marke=mk,modell=re.sub(r'^(Nya |Begagnade |Lagerbilar: )*(Audi |Škoda |CUPRA )*','',namn),rubrik=namn,pris=pr,manader=man,mil=int(re.sub(r'\D','',mi[1])) if mi else (1000 if '1000 mil/år' in fo else None),insats=ins,uppl=UPPL,avi=AVI,mer=None,pris_utan_insats=pr+int(ui[1]) if (ui:=re.search(r'utan första förhöjd leasingavgift \+ ?(\d+)',fo)) and ins else None,drivmedel=dr,arsmodell=2026 if 'årsmodell 2026' in t and beg else None,saljare=f'Din Bil ({mk}, alla anläggningar)',ort=None,url=x,kalla='dinbil.se',begagnad=beg,lagerbil=lag,slutdatum=sl))
    return ut,bort
if __name__=='__main__':
    if re.search(r'(?mi)^disallow:\s*/',get(B+'/robots.txt')[0]):raise SystemExit('robots.txt har ändrats - stopp')
    a,b1=lager();k,b2=kampanj();json.dump(a+k,open(sys.argv[1],'w'),ensure_ascii=False,indent=1)
    print('KLAR lager',len(a),'varav begagnade',sum(x['begagnad'] for x in a),'kampanj',len(k),'bortsorterade',b1,b2)
