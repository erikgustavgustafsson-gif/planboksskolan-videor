# sparar varje annonssidas text en gång (underlag för granska-steget); lager.hyundai.se hämtas inte
import json,re,time,concurrent.futures as c
from skord import g,tx,JSK
R=json.load(open('data.json')); F=json.load(open('fyll.json')); F.update(json.load(open('bm.json'))); T={}
D={}
for r in R:
    u=r['url']
    if 'hyundai.se' in r['kalla'] and 'lager.' in r['kalla']: continue
    if u in F: T[u]=re.sub(r'\s+',' ',F[u][2])
    elif not re.search('nybergsbil|kronobergsbil|laholmsbil',r['kalla']): D.setdefault(r['kalla'],{})[u]=1
def f(d):
    for u in D[d]:
        t,k,e=g(u); T[u]=tx(t) if k=='200' else 'STATUS '+k
    print(d,len(D[d]),flush=True)
with c.ThreadPoolExecutor(6) as e: list(e.map(f,D))
json.dump(T,open('texter.json','w'),ensure_ascii=False); print('KLAR',len(T))
