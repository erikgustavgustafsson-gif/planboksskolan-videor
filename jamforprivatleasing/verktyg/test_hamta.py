#!/usr/bin/env python3
"""Testar hamta.php (servern hämtar nya versioner själv) mot en kopia och en låtsas-GitHub på den egna datorn. Kör: python3 verktyg/test_hamta.py"""
import os,json,shutil,subprocess,tempfile,socket,time,zipfile,hashlib,urllib.request,threading
S=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','site'); T=tempfile.mkdtemp(prefix='jp-hamta-'); R=T+'/site'; G=T+'/git'
shutil.copytree(S,R); os.makedirs(R+'/data'); os.makedirs(G); hemligt={'statistik.php':'<?php //stat','uppdatera.php':'<?php //upp','data/plus.json':'{"x":1}'}
for f,t in hemligt.items(): open(R+'/'+f,'w').write(t)
def led():
    s=socket.socket(); s.bind(('127.0.0.1',0)); n=s.getsockname()[1]; s.close(); return n
a,b=led(),led(); env={k:v for k,v in os.environ.items() if 'proxy' not in k.lower()}; env.update(JP_HAMTA=f'http://127.0.0.1:{b}/',PHP_CLI_SERVER_WORKERS='4')
mejl=T+'/mejl.txt'; open(T+'/sm','w').write(f'#!/bin/sh\ncat >> {mejl}\n'); os.chmod(T+'/sm',0o755)
q=dict(stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
ps=[subprocess.Popen(['php','-d','sendmail_path='+T+'/sm','-S',f'127.0.0.1:{a}','-t',R],env=env,**q),subprocess.Popen(['python3','-m','http.server',str(b),'--bind','127.0.0.1','-d',G],**q)]
time.sleep(1.2); op=urllib.request.build_opener(urllib.request.ProxyHandler({})); g=lambda p:op.open(f'http://127.0.0.1:{a}/{p}',timeout=120).read().decode().lower()
def paket(tid,andra=lambda z:None,ut=(),sha=None,text='NY'):
    with zipfile.ZipFile(G+'/jamforprivatleasing.zip','w') as z:
        for d,_,fs in os.walk(S):
            for f in fs:
                p=os.path.join(d,f); n=os.path.relpath(p,S)
                if n in ut or (ut=='bilder' and n.startswith('bilder')): continue
                if n=='om-oss.html': z.writestr(n,text)
                else: z.write(p,n)
        andra(z)
    json.dump(dict(tid=tid,sha256=sha or hashlib.sha256(open(G+'/jamforprivatleasing.zip','rb').read()).hexdigest()),open(G+'/version.json','w'))
def lage(): return json.load(open(R+'/data/hamta.json')) if os.path.exists(R+'/data/hamta.json') else {}
def slapp(**k):
    L=lage(); L['koll']=0; L.update(k); json.dump(L,open(R+'/data/hamta.json','w'))
om=lambda:open(R+'/om-oss.html').read(); orort=lambda:all(open(R+'/'+f).read()==t for f,t in hemligt.items()); stad=lambda:not os.path.exists(R+'/data/ny')
res=[]
def K(n,ok): res.append(bool(ok)); print(('OK  ' if ok else 'FEL ')+n)
try:
    paket('2027-01-01 06:00',text='V1'); s=g('hamta.php'); K('ny version läggs ut: '+s.strip(),om()=='V1' and orort() and stad())
    K('spärr mellan kontroller',g('hamta.php').startswith('kontrollerades nyss'))
    slapp(); K('samma version hämtas inte igen','redan uppdaterad' in g('hamta.php'))
    paket('2027-01-02 06:00',text='V2'); slapp(); g('bevaka.php?kor=1'); K('en vanlig besökare startar hämtningen',om()=='V2')
    paket('2027-01-03 06:00',sha='0'*64,text='X'); slapp(); K('fel kontrollsumma stoppas','kontrollsumman' in g('hamta.php') and om()=='V2')
    paket('2027-01-03 06:00',lambda z:z.writestr('../ond.php','x'),text='X'); slapp(); K('fil utanför mappen stoppas','otillåtet' in g('hamta.php') and om()=='V2' and not os.path.exists(T+'/ond.php'))
    for f in ('statistik.php','Uppdatera.php','data/plus.json'):
        paket('2027-01-03 06:00',lambda z:z.writestr(f,'x'),text='X'); slapp(); K('skyddad fil stoppas: '+f,'skyddad' in g('hamta.php') and om()=='V2' and orort())
    paket('2027-01-03 06:00',ut=('index.html',),text='X'); slapp(); K('ofullständigt paket stoppas','komplett' in g('hamta.php') and om()=='V2')
    paket('2027-01-03 06:00',lambda z:z.writestr('erbjudanden.json','[]'),ut=('erbjudanden.json',),text='X'); slapp(); K('för få erbjudanden stoppas','för få' in g('hamta.php') and om()=='V2' and stad())
    paket('2026-12-01 06:00',text='X'); slapp(); K('äldre version stoppas','äldre' in g('hamta.php') and om()=='V2')
    open(G+'/version.json','w').write('skräp'); slapp(); K('trasig versionsfil stoppas','versionsfilen' in g('hamta.php') and om()=='V2')
    K('inget mejl vid tillfälligt fel',not os.path.exists(mejl)); slapp(felfran=1); g('hamta.php'); slapp(); g('hamta.php'); K('ett mejl per dag vid långvarigt fel',open(mejl).read().count('Subject')==1)
    paket('2027-01-04 06:00',text='V3'); slapp(); ut=[]; tr=[threading.Thread(target=lambda:ut.append(g('hamta.php'))) for _ in range(4)]; [t.start() for t in tr]; [t.join() for t in tr]
    K('samtidiga besökare: bara en hämtar',sum('ny version utlagd' in x.lower() for x in ut)==1 and om()=='V3'); K('felet nollställs efter lyckad hämtning','fel' not in lage())
    K('alla filer är hela',all(open(os.path.join(R,n),'rb').read()==open(os.path.join(S,n),'rb').read() for n in os.listdir(S) if os.path.isfile(S+'/'+n) and n!='om-oss.html')); K('hemliga filer orörda',orort())
finally:
    for p in ps: p.terminate()
    subprocess.run(['pkill','-f',f'127.0.0.1:{a}']); shutil.rmtree(T,ignore_errors=True)
print(sum(res),'av',len(res))
