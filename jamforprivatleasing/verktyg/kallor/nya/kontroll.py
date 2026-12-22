# python3 kontroll.py lista | python3 kontroll.py – öppnar slumpade annonser på nytt (minst 25 per källa, alla om färre)
# och jämför bil, pris, månader, mil, insats och slutdatum med sidans text. lager.hyundai.se öppnas inte (svarade 429).
import json,random,re,sys,time,collections,concurrent.futures as c
from skord import g,tx,JSK,IDAG,alladatum
R=json.load(open('data.json')); random.seed(20261222); K=collections.defaultdict(list)
for r in R: K[r['kalla']].append(r)
V=[]
for k in sorted(K):
    L=K[k][:]; random.shuffle(L)
    if k!='lager.hyundai.se': V+=L[:25]
JS=lambda r:(r['kalla'] in JSK and r['lagerbil']) or r['kalla']=='bilmansson.se'
if sys.argv[1:]==['lista']: json.dump(sorted({r['url'] for r in V if JS(r)}),open('ktr.lista','w')); print(len(V)); sys.exit()
F=json.load(open('ktrs.json')); H={}
def hamta(L):
    for r in L:
        if JS(r) or r['url'] in H: continue
        t,k,e=g(r['url']); H[r['url']]=(k,tx(t))
D=collections.defaultdict(list)
for r in V: D[r['kalla']].append(r)
with c.ThreadPoolExecutor(5) as e: list(e.map(hamta,D.values()))
def tal(n): s=str(n); return (s[:-3]+r'[ .]?'+s[-3:]) if len(s)>3 else s
def prova(r):
    k,x=(str(F.get(r['url'],[0])[0]),re.sub(r'\s+',' ',F.get(r['url'],[0,0,''])[2])) if JS(r) else H[r['url']]
    f=[]
    if k!='200': return ['sidan svarade '+k]
    P=[m.start() for m in re.finditer(r'(?<!\d)'+tal(r['pris'])+r'(?!\d)',x)]
    if not P: f.append('priset finns inte')
    elif not any(re.search(r'(?i)privat.?leas|p-leas|\bPL\b|care by volvo|leasingpris',x[max(0,i-300):i+300]) for i in P) and not 'Privatleasing genom Ayvens' in x: f.append('privatleasing står inte vid priset')
    if re.sub(r'\W','',r['modell'].lower()) not in re.sub(r'\W','',x.lower()): f.append('modellen finns inte')
    if r['manader'] and not re.search(r'(?i)\b%d ?m[åa]n|Avtalstid:? ?%d|"%d"'%((r['manader'],)*3),x): f.append(f"{r['manader']} mån står inte")
    if r['mil']:
        a=r['mil']; m=r['manader'] or 36
        if not re.search(r'(?i)(?<!\d)%s ?mil?\b|(?<!\d)%s ?mil|%d[ .]?000 ?km'%(tal(a),tal(a*m//12),a//100),x): f.append(f'{a} mil/år står inte')
    if r['insats']:
        if not re.search(r'(?i)%s ?(?:kr|:-)'%tal(r['insats']),x): f.append(f"insats {r['insats']} står inte")
    elif r['insats'] is None and re.search(r'(?i)(?:vid|med) (?:en )?(?:första )?(?:förhöjd[a-z ]*)?(?:om |på )?1[05][ .]?000 ?(?:kr|:-)[^.]{0,30}(?:förhöjd|insats)',x): f.append('sidan nämner insats som saknas i datan')
    d=alladatum(x)
    if any(v<IDAG.isoformat() for v in d) : f.append('utgånget datum på sidan '+min(d))
    if r['slutdatum'] and r['slutdatum'] not in d: f.append('slutdatum stämmer inte')
    return f
S=collections.defaultdict(lambda:[0,0]); fel=[]; ratt=[]
for r in V:
    f=prova(r); S[r['kalla']][bool(f)]+=1
    rad=f"{r['marke']} {r['modell']} | {r['pris']} kr | {r['manader']} mån | {r['mil']} mil | insats {r['insats']} | slut {r['slutdatum']} | {r['url']}"
    (fel if f else ratt).append((f"{'; '.join(f)} | " if f else '')+rad)
o=[f'Kontroll {IDAG}: sidorna öppnade på nytt. Jämfört: bil, pris, privatleasing, månader, mil, insats, slutdatum. Tomma fält (None) kontrolleras bara för insats.','']
for k in sorted(K,key=lambda k:-len(K[k])): o.append(f'{k}: {S[k][0]} rätt, {S[k][1]} fel, av {len(K[k])} erbjudanden' if k in S else f'{k}: EJ kontrollerad (429 = stopp), {len(K[k])} erbjudanden')
o+=['',f'Totalt {sum(a for a,b in S.values())} rätt, {sum(b for a,b in S.values())} fel','','FEL:']+fel+['','RÄTT:']+ratt
open('kontroll.txt','w').write('\n'.join(o)); print('\n'.join(o[:o.index('RÄTT:')]))
