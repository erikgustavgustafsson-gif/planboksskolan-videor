"""J Bil (jbil.se, inkl. f.d. Appelskog-anläggningar): privatleasing.  python3 skord_jbil.py jbil.json
1) Fliken Privatleasing (articleType=leasebil) = beställningserbjudanden. 2) Personbilar per anläggning, billigast först: privatleasingannonser har månadspris (< 15 000 kr).
Samma annons ligger ute på upp till 15 anläggningar; de slås ihop till ett erbjudande med listan "anlaggningar". Bilsidan öppnas en gång per rubrik+pris.
robots.txt tillåter allt (kontrollerat 2026-12-22; skriptet stannar om det ändras). 401/403/429 = stopp. Ca 2 anrop/s, ca 6 min."""
import re,html,json,subprocess,time,sys,datetime,collections
UA="Mozilla/5.0 (compatible; JamforaPrivatleasing-bot/1.0; +https://jamforprivatleasing.se)";B='https://www.jbil.se'
def get(u):
    for f in range(3):
        b,_,k=subprocess.run(['curl','-sL','-m','60','-A',UA,'-w','\n%{http_code}',u],capture_output=True,text=True).stdout.rpartition('\n');time.sleep(.55)
        if k=='200':return b
        if k in('401','403','429'):raise SystemExit('STOPP '+k+' '+u)
        time.sleep(4)
    return ''
def kort(s):
    ut=[]
    for m in re.finditer(r'<li>\s*<a href="(/bilar/[^"]+)"(.*?)</a>',s,re.S):
        t=html.unescape(m[2]);h=re.search(r'<h2>(.*?)</h2>',t,re.S);p=re.search(r'price-number">\s*([\d\s\xa0]+?)\s*kr',t)
        if h:ut.append((m[1],h[1].strip(),int(re.sub(r'\D','',p[1])) if p else None))
    return ut
def text(s):
    t=re.sub(r'<(script|style)[^>]*>.*?</\1>',' ',s,flags=re.S);t=html.unescape(re.sub(r'<[^>]+>','|',t)).replace('\xa0',' ');t=re.sub(r'\s*\|[\s|]*',' | ',t)
    i=t.find('Tillbaka till listan');j=t.find('Vill du veta mer om hur',i);return t[i:j] if i>=0 and j>0 else ''
MK={'DS':'DS','Citroen':'Citroën'}
DR={'Hybrid el/bensin':'Hybrid','Elektrisk':'El','EREV':'Laddhybrid','Plug-in hybrid':'Laddhybrid'}
def drivm(rub,d):
    if re.search(r'(?i)PHEV|plug-?in|EREV',rub):return 'Laddhybrid'
    if re.search(r'(?i)\bhybrid\b',rub):return 'Hybrid'
    if re.search(r'(?i)\belectric\b',rub):return 'El'
    return DR.get(d,d)
def tolka(u,h,p,t):
    f=lambda n:(re.search(r'\| '+n+r' \| ([^|]+) \|',t) or [0,None])[1]
    b=re.sub(r'Utrustning \|.*?Se all utrustning','',t,flags=re.S);b=b.replace('J Bil Privatleasing','')
    if not re.search(r'(?i)privatleas|releasing',h+b):return None,'ingen privatleasing i texten'
    if 'HYRBIL' in h.upper():return None,'hyrbil'
    pris=int(re.sub(r'\D','',f('Pris') or '0'))
    if pris!=p:return None,f'priset skiljer mellan lista {p} och sida {pris}'
    m=re.search(r'Priset:? ?(\d[\d ]*?) ?(?:kr)? gäller',b)
    if m and int(m[1].replace(' ',''))!=p:return None,f'rubrikpris {p} men texten säger {m[1]}'
    man=re.search(r'Avtalstid \| (\d+) mån',t) or re.search(r'(\d\d) ?mån(?:ader)? ?[/-] ?\d',b) or re.search(r'avtalstid (\d\d) mån',b) or re.search(r'(?i)(\d\d) ?mån',h)
    man=int(man[1]) if man else None;hm=re.search(r'(?i)(\d\d) ?mån',h)
    if hm and man and int(hm[1])!=man:man=None   # rubrik och fält säger olika
    mil=re.search(r'Antal mil per år \| (\d+)',t) or re.search(r'(\d[ ]?\d{3}) mil(?:/| per )år',b)
    mil=int(mil[1].replace(' ','')) if mil else None
    if not mil and man:
        x=re.search(r'\d\d ?mån(?:ader)? ?/ ?(\d ?\d{3}) ?mil',b)
        if x:mil=round(int(x[1].replace(' ',''))*12/man)
    ins=re.search(r'kontantinsats på (\d[\d ]*) kr',b);my=int(f('Modellår') or 0) or None;mm=int(re.sub(r'\D','',f('Mil') or '') or 0)
    beg='RELEASING' in h.upper() or mm>100 or bool(my and my<datetime.date.today().year-1)
    r=re.sub(r'\s*[-–]+\s*(PRIVATLEASING.*|Privatleasing \d.*|\d\d mån.*|INK VINTERHJUL.*|KAMPANJ.*|FINNS FÖR.*|OMGÅENDE.*)$','',h).strip();r=re.sub(r'\s+(B-KAMERA )?RELEASING.*','',r)
    mk=next(x for x in('Citroën','Citroen','DS','Peugeot','Opel','Leapmotor','Mitsubishi','') if r.startswith(x)) or r.split()[0]
    mo=re.sub(r'^(DS |'+re.escape(mk)+r' )+','',r);mo=re.sub(r'^Grandland Grandland( GS)?',r'Grandland\1',mo)
    if mk=='DS' and mo.startswith('7'):mo='DS '+mo
    fo=re.search(r'obligatorisk försäkring[^.]*?(\d+) kr/mån',b)
    return dict(marke=MK.get(mk,mk),modell=mo,rubrik=h,pris=p,manader=man,mil=mil,insats=int(ins[1].replace(' ','')) if ins else None,uppl=None,avi=None,mer=None,drivmedel=drivm(h,f('Drivmedel')),arsmodell=my,saljare='J BIL',ort=None,url=B+u,kalla='jbil.se',begagnad=beg,lagerbil=False,slutdatum=None,obl_forsakring=int(fo[1]) if fo else None,matarmil=mm if '/pl' not in u else None),None
if __name__=='__main__':
    if re.search(r'(?mi)^disallow:\s*/',get(B+'/robots.txt')):raise SystemExit('robots.txt har ändrats - stopp')
    G=collections.OrderedDict();sidor=set()
    for p in range(1,15):
        k=kort(get(f'{B}/bilar/?articleType=leasebil&SortOrder=PriceAscending&p={p}'));ny=[x for x in k if x[0] not in sidor]
        for x in ny:sidor.add(x[0]);G[(x[1],x[2],x[0])]=[(None,x[0])]
        if not ny:break
    print('leasebil',len(G),flush=True)
    s=get(B+'/bilar/?articleType=personbil');o=re.findall(r'<option value="(\d+)">\s*([^<]*?)\s*</option>',s[s.find('name="locationId"'):s.find('name="SortOrder"')]);n=0
    for i,ort in o:
        ort=html.unescape(ort);a=n
        for p in range(1,10):
            k=kort(get(f'{B}/bilar/?articleType=personbil&locationId={i}&SortOrder=PriceAscending&p={p}'));ny=[x for x in k if x[0] not in sidor]
            for x in ny:
                sidor.add(x[0])
                if x[2] and x[2]<=15000:G.setdefault((x[1],x[2],''),[]).append((ort,x[0]));n+=1
            if not ny or (k[-1][2] or 0)>15000:break
        print(ort,n-a,flush=True)
    ut=[];bort=[]
    for (h,p,_),an in G.items():
        beg='RELEASING' in h.upper()
        for grupp in ([[y] for y in an] if beg else [an]):   # begagnade är enskilda bilar, nya annonser är samma erbjudande på flera orter
            r=fel=None
            for ort,u in grupp[:3]:
                t=text(get(B+u))
                if t:r,fel=tolka(u,h,p,t);break
            if not r:bort.append((h,p,len(grupp),fel or 'sidan gick inte att läsa'));continue
            if grupp[0][0]:
                r['anlaggningar']=[{'ort':x,'url':B+y,'rubrik':h} for x,y in grupp];orter=sorted({x for x,_ in grupp});r['ort']=orter[0] if len(orter)==1 else ', '.join(orter);r['saljare']='J BIL '+orter[0] if len(orter)==1 else 'J BIL'
                r['lagerbil']=beg or r['matarmil']>0
            else:r['ort']='Alla anläggningar';r['anlaggningar']=[]
            ut.append(r)
    # samma erbjudande under två rubriker (beställningssida + lagerannons): slå ihop, beställningssidan blir huvudlänk
    def norm(x):return ' '.join(re.sub(r'-e\b|\be-|\b\d+hk\b|\baut\b|\belectric\b|\bcrossback\b|\bds\b',' ',x['modell'].lower().replace('ë','e')).split())
    M={};ny=[]
    for x in ut:
        k=(x['marke'],norm(x),x['pris'],x['manader'],x['insats'],x['drivmedel'])
        if x['begagnad'] or k not in M:ny.append(x);M.setdefault(k,x) if not x['begagnad'] else None;continue
        y=M[k];y['anlaggningar']+=x['anlaggningar'];y['arsmodell']=y['arsmodell'] or x['arsmodell'];y['matarmil']=y['matarmil'] or x['matarmil'];y['obl_forsakring']=y['obl_forsakring'] or x['obl_forsakring']
        orter=sorted({a['ort'] for a in y['anlaggningar']});y['ort']='Alla anläggningar' if '/pl' in y['url'] else ', '.join(orter)
    print('ihopslagna',len(ut)-len(ny));ut=ny
    json.dump(ut,open(sys.argv[1],'w'),ensure_ascii=False,indent=1);print('KLAR',len(ut),'erbjudanden varav begagnade',sum(x['begagnad'] for x in ut),'| annonser per ort',n,'| bort',bort)
