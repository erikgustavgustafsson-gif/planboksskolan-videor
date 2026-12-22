"""Öppnar bilsidorna på nytt och jämför pris, privatleasing och bil med det skördade.  python3 kontroll.py fil.json antal|alla"""
import json,random,re,sys,html,subprocess,time
def get(u):
    b,_,k=subprocess.run(['curl','-sL','-m','60','-A','Mozilla/5.0 (compatible; JamforaPrivatleasing-bot/1.0; +https://jamforprivatleasing.se)','-w','\n%{http_code} %{url_effective}',u],capture_output=True,text=True).stdout.rpartition('\n');time.sleep(.55);return b,k.split(' ')
D=json.load(open(sys.argv[1]));n=len(D) if sys.argv[2]=='alla' else int(sys.argv[2])
if len(sys.argv)>3:D=[x for x in D if (x['url'].find('/erbjudanden/')>0)==(sys.argv[3]=='kampanj')]
U=[]
for x in D:
    a=x.get('anlaggningar') or [];z=random.choice(a) if a else x;U.append((dict(x,rubrik=z['rubrik']),z['url']))
U=random.sample(U,min(n,len(U)));ok=0;F=[]
def ord_(s):return {w for w in re.findall(r'[a-z0-9]+',s.lower().replace('ë','e').replace('š','s')) if len(w)>1}
for x,u in U:
    s,(k,eff)=get(u);t=re.sub(r'<(script|style)[^>]*>.*?</\1>',' ',s,flags=re.S);t=re.sub(r'\s*\|[\s|]*',' | ',html.unescape(re.sub(r'<[^>]+>','|',t)).replace('\xa0',' '))
    fel=[]
    if k!='200' or eff.rstrip('/').lower()!=u.rstrip('/').lower():fel.append(f'http {k} {eff}')
    if x['kalla']=='jbil.se':
        t=t[t.find('Tillbaka till listan'):];t=t[:t.find('Vill du veta mer om hur')];p=re.search(r'\| Pris \| (\d[\d ]*) kr',t);p=p and int(p[1].replace(' ',''))
        if x['rubrik'] not in t:fel.append('annan rubrik')
        if not re.search('(?i)privatleas|releasing',t.replace('J Bil Privatleasing','')):fel.append('ingen privatleasing')
        if p!=x['pris']:fel.append(f'pris {p}')
        if x['mil'] and x['manader'] and not re.search(rf"{x['mil']//1000} ?{x['mil']%1000:03}|{x['mil']*x['manader']//12}",t):fel.append('mil saknas på sidan')
        if x['insats'] and '10 000 kr' not in t:fel.append('insats')
    elif '/erbjudanden/' in u:
        q=re.findall(r'(\d[\d .]*) ?(?:kr|:-)/mån',t);q={int(re.sub(r'\D','',z)) for z in q}
        if x['pris'] not in q:fel.append(f'pris {sorted(q)}')
        if not re.search('(?i)privatleasing',t[t.rfind('Jobba på Din Bil'):]) :fel.append('ingen privatleasing')
        if len(ord_(x['rubrik'])&ord_(t[t.rfind('Jobba på Din Bil |'):]))<len(ord_(x['rubrik']))*.8:fel.append('annan bil')
    else:
        j=t.find('Snabbfakta');i=t.rfind('| Din Bil / ',0,j);b=t[i:j] if 0<i<j else ''
        m=re.search(r'Privatleasing \|(.*?)/mån',b);pr=[int(re.sub(r'\D','',z)) for z in re.findall(r'(\d[\d ]*) kr',m[1])] if m else []
        if x.get('pris_i_text'):
            T=re.sub(r'(\d)[ .](\d{3})',r'\1\2',html.unescape(s))
            if not re.search(r'(?i)privatleas.{0,90}?'+str(x['pris']),T,re.S):fel.append('priset finns inte i texten')
        elif not m:fel.append('ingen privatleasing på bilsidan')
        elif pr[-1]!=x['pris']:fel.append(f'pris {pr}')
        w=ord_(x['modell'])
        if not w&ord_(b):fel.append('annan bil '+b[:120])
        if x['ort'] and x['ort'].split()[-1] not in b:fel.append('annan ort')
    ok+=not fel
    if fel:F.append(f"FEL {u} | {x['marke']} {x['modell']} {x['pris']} | {'; '.join(fel)}")
print(sys.argv[1:],'öppnade',len(U),'rätt',ok,'fel',len(F));print('\n'.join(F))
json.dump([f.split()[1] for f in F],open('fel_'+sys.argv[1].split('.')[0]+(sys.argv[3] if len(sys.argv)>3 else '')+'.json','w'))
