#!/usr/bin/env python3
"""Testar tjänsterna på servern (plus, bevaka, konto, leasinghjalp, indexnow) mot en tillfällig kopia av site/.
Kör: python3 verktyg/test_tjanster.py            (eller med sökväg till en annan site-mapp, t.ex. en äldre version)
Kräver php. Inget riktigt mejl, ingen riktig Stripe och ingen sökmotor kontaktas: allt går till låtsastjänster på den egna datorn.
"""
import sys,os,json,time,hmac,hashlib,shutil,subprocess,tempfile,socket,signal,urllib.request,urllib.parse,urllib.error,glob,re
import concurrent.futures as cf
KALLA=sys.argv[1] if len(sys.argv)>1 else os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','site')
TMP=tempfile.mkdtemp(prefix='jp-test-'); rot=TMP+'/site'; V=TMP+'/'; D=rot+'/data/'
os.makedirs(D+'leasinghjalp')
for f in glob.glob(KALLA+'/*.php')+[KALLA+'/'+x for x in('erbjudanden.json','prishistorik-lang.json','prishistorik.js','saljare.js','sitemap.xml')]:
    if os.path.exists(f): shutil.copy(f,rot)
open(rot+'/statistik.php','w').write("<?php const NYCKEL = 'testnyckel1';")
p=rot+'/leasinghjalp.php'; s=open(p).read()   # egen inbjudningskod i kopian
open(p,'w').write(re.sub(r"INBJUDAN_SHA256 = '[a-f0-9]+'","INBJUDAN_SHA256 = '"+hashlib.sha256(b'testkod').hexdigest()+"'",s))
open(V+'sendmail','w').write(f'#!/bin/sh\n[ -e {V}mejlfel ] && {{ cat >/dev/null; exit 1; }}\ncat >> {V}mejl.txt\n'); os.chmod(V+'sendmail',0o755)
open(V+'stripe.php','w').write("""<?php header('Content-Type: application/json'); $p=$_SERVER['REQUEST_URI'];
if (str_contains($p,'indexnow')) { file_put_contents(__DIR__.'/in.txt','x',FILE_APPEND); if (is_file(__DIR__.'/infel')) http_response_code(500); exit; }
if (preg_match('~/sessions/(cs_\\w+)$~',$p,$m)) echo json_encode(json_decode((string)@file_get_contents(__DIR__.'/s.json'),true)[$m[1]]??['id'=>$m[1],'payment_status'=>'unpaid']);
else { file_put_contents(__DIR__.'/kassa.json',json_encode($_POST)); echo json_encode(['id'=>'cs_x','url'=>'https://checkout.example/x']); }""")
def ledig():
    s=socket.socket(); s.bind(('127.0.0.1',0)); n=s.getsockname()[1]; s.close(); return n
port,sport=ledig(),ledig(); B=f'http://127.0.0.1:{port}/'
env={k:v for k,v in os.environ.items() if 'proxy' not in k.lower() and k!='JP_TEST'}
env.update(JP_STRIPE=f'http://127.0.0.1:{sport}',JP_INDEXNOW=f'http://127.0.0.1:{sport}/indexnow',PHP_CLI_SERVER_WORKERS='4')
gammal_indexnow='JP_INDEXNOW' not in open(rot+'/indexnow.php').read()   # äldre version skulle anropa riktiga sökmotorer: hoppa över
tyst=dict(stderr=subprocess.DEVNULL,stdout=subprocess.DEVNULL,start_new_session=True)
ps=[subprocess.Popen(['php','-d','sendmail_path='+V+'sendmail','-S',f'127.0.0.1:{port}','-t',rot],env=env,**tyst),
    subprocess.Popen(['php','-S',f'127.0.0.1:{sport}',V+'stripe.php'],**tyst)]
time.sleep(1)
class NR(urllib.request.HTTPRedirectHandler):
    def redirect_request(s,*a): return None
op=urllib.request.build_opener(NR,urllib.request.ProxyHandler({}))
def h(p,d=None,hd={}):
    if isinstance(d,dict): d=urllib.parse.urlencode(d).encode()
    try: r=op.open(urllib.request.Request(B+p,data=d,headers=hd),timeout=60)
    except urllib.error.HTTPError as e: r=e
    return r.status if hasattr(r,'status') else r.code, r.read().decode(errors='replace'), dict(r.headers)
def sp(f,d): json.dump(d,open(D+f,'w'))
def la(f): return json.load(open(D+f))
def mejl(): return open(V+'mejl.txt').read() if os.path.exists(V+'mejl.txt') else ''
def nolla():
    open(V+'mejl.txt','w').close()
def fel(pa):
    open(V+'mejlfel','w').close() if pa else os.path.exists(V+'mejlfel') and os.remove(V+'mejlfel')
inst=dict(sk='sk_test_x',whsec='whsec_x',namn='Testfirma',orgnr='000000-0000',adress='Testgatan',pa=True)
def ses(i,ep='kund@example.se'): return dict(id=i,payment_status='paid',amount_total=4900,currency='sek',payment_intent='pi_'+i,metadata=dict(produkt='bevakning-plus',epost=ep))
def hook(s,typ='checkout.session.completed',ok=True):
    k=json.dumps(dict(type=typ,data=dict(object=s))).encode(); t=str(int(time.time()))
    sig=hmac.new(b'whsec_x' if ok else b'fel',t.encode()+b'.'+k,hashlib.sha256).hexdigest()
    return h('plus.php?webhook=1',k,{'Stripe-Signature':f't={t},v1={sig}','Content-Type':'application/json'})
res=[]; kr99='99\u00a0999'
def T(n,ok): res.append(ok); print(('OK  ' if ok else 'FEL ')+n)
def ren(): 
    for f in ('plus.json','bevakning.json'): 
        if os.path.exists(D+f): os.remove(D+f)
    sp('plus-inst.json',inst); nolla(); fel(False)
def bev(ep,mk,**k): return dict(dict(epost=ep,mkey=mk,namn=mk,pris=99999,kod=os.urandom(16).hex(),av=os.urandom(16).hex(),t=int(time.time()),ok=int(time.time())),**k)
now=int(time.time()); DAG=86400
try:
    ren(); json.dump({c:ses(c) for c in('cs_a','cs_b','cs_c')},open(V+'s.json','w'))
    with cf.ThreadPoolExecutor(6) as e: list(e.map(lambda i: hook(ses('cs_a')) if i%2 else h('plus.php?klar=cs_a'),range(12)))
    T('12 samtidiga webhook/återkomst = ett köp, ett mejl',len(la('plus.json'))==1 and mejl().count('köpvillkor')==0 and mejl().count('Köpnummer')==1)
    T('fel signatur nekas',hook(ses('cs_z'),ok=False)[0]==400)
    T('obetald session ger väntesida, inget köp','behandlas' in h('plus.php?klar=cs_ej')[1] and len(la('plus.json'))==1)
    T('fel belopp aktiveras inte',hook(dict(ses('cs_y'),amount_total=100))[0]==500 and len(la('plus.json'))==1)
    ren(); fel(True); a=hook(ses('cs_b'))[0]; fel(False); b=hook(ses('cs_b'))[0]
    T(f'mejlet misslyckas -> Stripe får fel ({a}) och nästa försök skickar länken',a==500 and b==200 and mejl().count('Köpnummer')==1)
    hook(ses('cs_b')); T('därefter inget extra mejl',mejl().count('Köpnummer')==1)
    ren(); fel(True); r=h('plus.php?klar=cs_c'); s=h(r[2]['Location'])[1]; fel(False)
    T('kunden får veta att mejlet inte gick iväg','gick inte att skicka' in s)
    ren(); hook(ses('cs_a')); hook(ses('cs_b')); t=max(x['till'] for x in la('plus.json').values())
    T('andra köpet förlänger i stället för att försvinna',t>now+700*DAG)
    ren(); open(D+'plus.json','w').write('{"trasig'); a=hook(ses('cs_a'))[0]
    T('oläslig köpfil skrivs inte över',a==500 and open(D+'plus.json').read()=='{"trasig')
    # bevakningar
    ren(); kod='a'*48; kop=dict(kod=kod,epost='k@example.se',kop='cs_g',betalning='pi_g',t=now-DAG,till=now+300*DAG,angrat=0)
    sp('plus.json',{kod:kop}); sp('bevakning.json',dict(bev=[bev('k@example.se','volvo-ex30',ok=now-400*DAG,t=now-400*DAG),bev('gratis@example.se','volvo-ex30',ok=now-400*DAG,t=now-400*DAG)],timme={},kord=''))
    h('bevaka.php?kor=1'); e=[x['epost'] for x in la('bevakning.json')['bev']]
    T('betalande kunds äldre bevakning finns kvar, gratis efter 12 mån rensas',e==['k@example.se'])
    T('äldre köp utan nytt fält fungerar','Mina bevakningar' in h('plus.php?n='+kod)[1])
    sp('plus.json',{kod:dict(kop,till=now-DAG)}); sp('bevakning.json',dict(bev=[bev('k@example.se','volvo-ex30',plus=1)],timme={},kord=''))
    h('bevaka.php?kor=1'); T('plusbevakning upphör när köpet gått ut',la('bevakning.json')['bev']==[])
    ren(); sp('bevakning.json',dict(bev=[bev('g@example.se','volvo-ex30')],timme={},kord='')); fel(True); h('bevaka.php?kor=1'); fel(False)
    d=la('bevakning.json'); d['kord']=''; sp('bevakning.json',d); h('bevaka.php?kor=1')
    T('prismejl som misslyckas skickas nästa dag',mejl().count('Se alla erbjudanden')==1)
    ren(); x=bev('g@example.se','volvo-ex30'); sp('bevakning.json',dict(bev=[x],timme={},kord='')); s=h('bevaka.php?a='+x['av'])[1]; n=len(la('bevakning.json')['bev'])
    T('länkgranskning (GET) avslutar inte bevakningen',n==1); h('bevaka.php?a='+x['av'],{'List-Unsubscribe':'One-Click'}); T('knappen/one-click avslutar',la('bevakning.json')['bev']==[])
    form=lambda **k: json.loads(h('bevaka.php',dict(dict(epost='ny@example.se',mkey='volvo-ex30',namn='Vinn pengar evil.example',samtycke='1'),**k))[1])
    ren(); form(); T('besökarens text hamnar inte i mejlet','evil.example' not in mejl() and 'Volvo EX30' in mejl())
    ren(); fel(True); r=form(); fel(False); r2=form(); T('misslyckat bekräftelsemejl: felbesked, nytt försök fungerar',not r['success'] and r2['success'] and mejl().count('?b=')==1)
    ren(); sp('plus.json',{kod:dict(kop,epost='ny@example.se')}); sp('bevakning.json',dict(bev=[bev('ny@example.se','kia-ev3')],timme={},kord='')); r=form(); T('betalande kund ombeds inte köpa igen från bilsidan',r['success'])
    r=json.loads(h('bevaka.php',dict(epost='annan@example.se',mkey='kia-ev3',samtycke='1'))[1]); r=form(epost='annan@example.se'); T('gratisgränsen gäller fortfarande för andra',not r['success'] and '49 kr' in r['message'])
    # ånger
    ren(); k2='b'*48; sp('plus.json',{kod:kop,k2:dict(kop,kod=k2,kop='cs_h',till=now+600*DAG)}); sp('bevakning.json',dict(bev=[bev('k@example.se','volvo-ex30',plus=1)],timme={},kord=''))
    ang=dict(n=kod,atgard='angra',saker='1'); h('plus.php?n='+kod,ang)
    T('ånger av ett köp rör inte bevakningar från det andra',len(la('bevakning.json')['bev'])==1)
    with cf.ThreadPoolExecutor(4) as e: list(e.map(lambda i:h('plus.php?n='+k2,dict(ang,n=k2)),range(6)))
    T('ånger: bevakningar borta, ett mejl per köp även vid dubbelklick',la('bevakning.json')['bev']==[] and mejl().count('Betala tillbaka i Stripe')==2)
    s=h('plus.php?installning=1&nyckel=testnyckel1',dict(nyckel='testnyckel1',atgard='aterbetald',kop=kod))[1]; T('ägaren kan markera återbetald, inställningarna orörda',la('plus.json')[kod].get('aterbetald',0)>0 and la('plus-inst.json')==inst)
    # avstängd
    sp('plus-inst.json',{}); T('avstängd som standard',h('plus.php')[0]==404)
    # konto
    J={'X-JP':'1','Content-Type':'application/json'}
    nolla(); h('konto.php',json.dumps(dict(a='lank',epost='a@example.se')).encode(),J); h('konto.php',json.dumps(dict(a='lank',epost='a@example.se')).encode(),J)
    t=re.findall(r'a=in&t=([a-f0-9]{64})',mejl())[0]; r=h('konto.php',dict(a='in',t=t)); c=r[2]['Set-Cookie'].split(';')[0]
    T('inloggning fungerar','"inloggad":true' in h('konto.php?a=jag',None,{'Cookie':c})[1])
    h('konto.php',json.dumps(dict(a='radera')).encode(),dict(J,Cookie=c)); T('raderat konto: adressen finns inte kvar i någon kontofil',not any('a@example.se' in open(f).read() for f in glob.glob(D+'konto-*/*.json')+glob.glob(D+'konto-*/anv/*')))
    fel(True); r=h('konto.php',json.dumps(dict(a='lank',epost='b@example.se')).encode(),J); fel(False); T('inloggningsmejl som misslyckas ger felbesked',r[0]==500)
    # leasinghjälp
    u=dict(id='1',skapad=now-400*DAG,namn='Kim T',epost='l@example.se',telefon='',radtoken='c'*32,rapport='d'*32,paket='bas',status='ny',budget=3000,insats=0,mil=1000,saten=5,utrymme='normalt',k=[],d=[],ladd='vet',mast=[],bil='',lan='Skåne',ort='',nar='3man',ovrigt='')
    ren(); sp('bevakning.json',dict(bev=[],timme={},kord='')); sp('leasinghjalp/u-1.json',u); sp('leasinghjalp/r-'+'d'*32+'.json',{'fornamn':'Kim'}); h('bevaka.php?kor=1')
    T('uppdrag och rapport äldre än 12 mån raderas av sig själva',os.listdir(D+'leasinghjalp')==[])
    sp('leasinghjalp/u-1.json',dict(u,skapad=now)); h('leasinghjalp.php?radera='+'c'*32); a=os.path.exists(D+'leasinghjalp/u-1.json'); h('leasinghjalp.php?radera='+'c'*32,{'x':'1'})
    T('länkgranskning raderar inte uppdraget, knappen gör det',a and not os.path.exists(D+'leasinghjalp/u-1.json'))
    sp('leasinghjalp/u-1.json',dict(u,skapad=now)); fel(True); r=json.loads(h('leasinghjalp.php',dict(nyckel='testnyckel1',atgard='rapport',u='1',alt='[{"u":"https://x.se"}]',skicka='1'))[1]); fel(False)
    T('rapport som inte gick att mejla redovisas inte som skickad',not r['success'] and la('leasinghjalp/u-1.json')['status']=='ny')
    T('hemliga adresser följer inte med till nästa sida',all(h(p)[2].get('Referrer-Policy')=='no-referrer' for p in('konto.php?a=in&t=x','bevaka.php?a=x','leasinghjalp.php?r=x','oversikt.php?nyckel=testnyckel1','saljarstatistik.php?nyckel=testnyckel1')))
    # samtidighet
    ren(); sp('plus.json',{kod:kop}); M=list(json.load(open(rot+'/prishistorik-lang.json')))[:30]; M=[m for m in M]
    with cf.ThreadPoolExecutor(6) as e: r=list(e.map(lambda i:h('plus.php?n='+kod,dict(n=kod,atgard='lagg',bil=M[i])) if i<30 else h('plus.php?n='+kod),range(60)))
    n=len(la('bevakning.json')['bev']); T(f'30 samtidiga tillägg och 30 läsningar utan fel ({n} sparade)',n==sum('Du bevakar nu' in x[1] for x in r[:30]) and all(x[0]==200 for x in r))
    # ---- hela köpet i ordning: köp -> tillbaka -> webhook -> mejl -> bevaka -> prismejl -> ånger ----
    ren(); r=h('plus.php',dict(atgard='kop',epost='Kund@Example.se',villkor='1')); kassa=json.load(open(V+'kassa.json'))
    T('flöde: köp skickar till Stripe med rätt adress och belopp',r[0]==303 and 'checkout.example' in r[2]['Location'] and kassa['metadata']['epost']=='kund@example.se' and kassa['line_items'][0]['price_data']['unit_amount']=='4900')
    T('flöde: utan godkända villkor startar inget köp',h('plus.php',dict(atgard='kop',epost='x@example.se'))[0]==200)
    json.dump({'cs_f':ses('cs_f')},open(V+'s.json','w')); sp('bevakning.json',dict(bev=[bev('kund@example.se','kia-ev3',namn='HEMLIG BIL')],timme={},kord=''))
    r=h('plus.php?klar=cs_f'); n1=re.search(r'n=([a-f0-9]{48})',r[2]['Location'])[1]; w=hook(ses('cs_f'))[0]
    n2=re.search(r'plus\.php\?n=([a-f0-9]{48})',mejl())[1]; s1=h('plus.php?ny=1&n='+n1)[1]; s2=h('plus.php?n='+n2)[1]
    T('flöde: tillbaka och sedan webhook ger ett köp och ett mejl',w==200 and len(la('plus.json'))==1 and mejl().count('Köpnummer')==1 and 'betalningen är klar' in s1)
    T('tidigare bevakningar visas bara via länken i mejlet','HEMLIG BIL' not in s1 and 'HEMLIG BIL' in s2)
    l=lambda n,a,m,**k: h('plus.php?n='+n,dict(n=n,atgard=a,bil=m,**k))[1]
    s=l(n1,'lagg','volvo-ex30'); T('flöde: kunden kan bevaka direkt utan att öppna mejlet','Du bevakar nu' in s and '1 bevakade bilar' in s)
    s=l(n1,'lagg','kia-ev3'); T('att lägga till samma bil avslöjar inte den tidigare bevakningen','HEMLIG' not in s and kr99 not in s)
    l(n1,'bort','kia-ev3'); T('och kan inte ta bort den',[x['namn'] for x in la('bevakning.json')['bev'] if x['mkey']=='kia-ev3']==['HEMLIG BIL'])
    s=l(n2,'lagg','kia-ev3'); T('via mejlet: ingen dubblett',len(la('bevakning.json')['bev'])==2 and '2 bevakade bilar' in s)
    l(n1,'lagg','kia-ev3'); d=la('bevakning.json'); [x.update(pris=99999) for x in d['bev']]; sp('bevakning.json',d); nolla(); h('bevaka.php?kor=1')
    T('flöde: prissänkning ger ett mejl per bil, även om bilen finns två gånger',mejl().count('Se alla erbjudanden')==2)
    av=re.search(r'kia-ev3.*?bevaka\.php\?a=([a-f0-9]{32})',mejl(),re.S)[1]; h('bevaka.php?a='+av,{'x':'1'}); T('avslut gäller bilen, inte bara den ena raden',[x['mkey'] for x in la('bevakning.json')['bev']]==['volvo-ex30'])
    nolla(); s=l(n1,'angra',''); T('flöde: ånger frågar först','Bekräfta' in s and not list(la('plus.json').values())[0]['angrat'])
    l(n1,'angra','',saker='1'); T('flöde: ånger avslutar och mejlar båda',la('bevakning.json')['bev']==[] and mejl().count('To: kund@')==1 and mejl().count('Betala tillbaka i Stripe')==1 and all('ångrat' in h('plus.php?n='+n)[1] for n in(n1,n2)))
    nolla(); hook(ses('cs_f')); T('flöde: sen webhook efter ånger aktiverar inget igen',len(la('plus.json'))==1 and mejl()=='')
    ren(); hook(ses('cs_a')); nolla(); s=h('plus.php?installning=1&nyckel=testnyckel1',dict(nyckel='testnyckel1',atgard='lank',epost='kund@example.se'))[1]
    T('ägaren kan skicka länken igen',list(la('plus.json').values())[0]['mkod'] in mejl() and la('plus-inst.json')==inst)
    sp('plus.json',{kod:kop}); sp('bevakning.json',dict(bev=[bev('k@example.se','kia-ev3')],timme={},kord='')); T('köp från före ändringen ser alla sina bevakningar','1 bevakade bilar' in h('plus.php?n='+kod)[1])
    # bekräftelselänk
    ren(); form(); k=re.search(r'\?b=([a-f0-9]{32})',mejl())[1]; h('bevaka.php?b='+k); a=la('bevakning.json')['bev'][0]['ok']; s=h('bevaka.php?b='+k,{'x':'1'})[1]
    T('länkgranskning bekräftar inte, knappen gör det',a==0 and 'igång' in s and la('bevakning.json')['bev'][0]['ok']>0)
    # leasinghjälp: beställning
    nolla(); r=json.loads(h('leasinghjalp.php',dict(inbjudan='testkod',budget='3000',lan='Skåne',namn='Kim',epost='x@example.se',samtycke='1',ovrigt='FRITEXT'))[1]); m=mejl().split('To: x@example.se')
    T('Leasinghjälp: beställning fungerar, fri text går bara till oss',r['success'] and len(m)==2 and 'FRITEXT' in m[0] and 'FRITEXT' not in m[1])
    # indexnow
    if not gammal_indexnow:
        k=re.search(r"hash_equals\('([a-f0-9]+)'",open(rot+'/indexnow.php').read())[1]; antal=lambda: len(open(V+'in.txt').read()) if os.path.exists(V+'in.txt') else 0
        T('indexnow: fel nyckel nekas',h('indexnow.php?k=fel')[0]==404)
        open(V+'infel','w').close(); h('indexnow.php?k='+k); os.remove(V+'infel'); r=h('indexnow.php?k='+k); T('indexnow: misslyckat försök spärrar inte nästa',antal()==2 and 'Klart' in r[1])
        r=h('indexnow.php?k='+k); T('indexnow: upprepat anrop stoppas med besked',antal()==2 and r[0]==429 and 'Vänta' in r[1])
        open(D+'indexnow.txt','w').write(str(now-601)); T('indexnow: fungerar igen efter 10 minuter','Klart' in h('indexnow.php?k='+k)[1])
finally:
    for p in ps: os.killpg(p.pid,signal.SIGTERM)
    shutil.rmtree(TMP,ignore_errors=True)
print(sum(res),'av',len(res)); sys.exit(0 if all(res) else 1)
