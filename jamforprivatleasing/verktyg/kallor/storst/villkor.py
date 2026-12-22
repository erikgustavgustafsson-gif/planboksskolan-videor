"""Jämför månader, mil och pris för alla Din Bil-lagerbilar med leasing-fältet i bilsidans egen __NEXT_DATA__.  python3 villkor.py dinbil.json"""
import json,re,sys
from skord_dinbil import get
D=[x for x in json.load(open(sys.argv[1])) if '/bilar-i-lager/' in x['url'] and 'bbb111' not in x['url']];R=[]
def hitta(o,reg):
    if isinstance(o,dict):
        if (o.get('regNumber') or '').lower()==reg and 'leasing' in o:return o
        o=list(o.values())
    if isinstance(o,list):
        for v in o:
            r=hitta(v,reg)
            if r:return r
for n,x in enumerate(D):
    s,k=get(x['url']);reg=x['url'].split('/')[-1];m=re.search(r'__NEXT_DATA__"[^>]*>(.*?)</script>',s,re.S)
    q=hitta(json.loads(m[1])['props']['pageProps'],reg) if m else None;l=(q or {}).get('leasing') or {}
    R.append(dict(reg=reg,http=k,hittad=bool(q),pris=x['pris'],spris=l.get('actualCost'),man=x['manader'],sman=l.get('term'),mil=x['mil'],smil=l.get('annualMiles'),text=x.get('pris_i_text')))
    if n%20==0:json.dump(R,open('villkor.json','w'))
json.dump(R,open('villkor.json','w'));print('KLAR',len(R))
