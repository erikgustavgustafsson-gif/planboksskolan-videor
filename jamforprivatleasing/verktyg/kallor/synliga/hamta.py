"""Fas 1: hämtar sidtexter till ra_<kalla>.json.  python3 hamta.py <volvo|toveks|tovkamp|bilkompani|bendt|bildeve|nybergs> [--ny]"""
import sys,json
from nat import *
def volvo():
    ut={};p=1
    while 1:
        k,s,_=get("https://www.volvocarretail.se/umbraco/api/cars/search",json.dumps({"carConditionNew":True,"carConditionUsed":True,"onlyPrivateLeasing":True,"page":p}),["Accept: application/json"])
        d=json.loads(s[s.find("{"):])["cars"]
        for c in d["items"]: ut["https://www.volvocarretail.se"+c["url"]]={x:c.get(x) for x in("manufacturer","modelText","variantText","descriptionText","modelYear","facility","mileage","leasingPrice","isNew")}
        if p>=d["totalPages"]: break
        p+=1
    return ut
def toveks():
    ut={};p=1
    while p<40:
        k,s,_=get(f"https://toveksbil.se/bilar-med-privatleasing?page={p}")
        n=[x for x in dict.fromkeys(re.findall(r"/bilar/[a-z0-9-]+",s)) if "https://toveksbil.se"+x not in ut]
        if not n: break
        for x in n: ut["https://toveksbil.se"+x]={}
        p+=1
    return ut
def bilkompani():
    ut={};p=1
    while p<40:
        k,s,_=get(f"https://bilar.bilkompani.se/?status=1&page={p}")
        n=[x for x in dict.fromkeys(re.findall(r'href="(https://bilar\.bilkompani\.se/[^"/?]+/[A-Z0-9]+)"',s)) if x not in ut]
        if not n: break
        for x in n: ut[x]={}
        p+=1
    return ut
def bildeve():
    ut={};p=1
    while p<30:
        k,s,_=get("https://www.bildeve.se/bilar/nya-bilar/"+(f"page/{p}/" if p>1 else ""))
        n=[x for x in dict.fromkeys(re.findall(r'href="(https://www\.bildeve\.se/bil/[^"?#/]+/)"',s)) if x not in ut]
        if k!=200 or not n: break
        for x in n: ut[x]={}
        p+=1
    for x in("nya-volvo-ex40","bilmarken/hyundai","bilmarken/polestar"): ut[f"https://www.bildeve.se/{x}/"]={}
    return ut
def nybergs():
    ut={}
    k,s,_=get("https://nybergsbil.se/sitemap.xml")
    for x in re.findall(r"<loc>([^<]*)",s):
        if re.search(r"/kampanjer/|privatleas|/bilar/.*kampanj|/bilar/[^/]+$",x): ut[x]={}
    for u in("https://nybergsbil.se/kampanjer","https://nybergsbil.se/bilar/volvo/kampanjer"):
        k,s,_=get(u)
        for x in re.findall(r'href="(/(?:kampanjer|bilar)/[^"?#]+)"',s): ut["https://nybergsbil.se"+x]={}
    return ut
def tovkamp():
    k,s,_=get("https://toveksbil.se/kampanjer")
    return {"https://toveksbil.se"+x:{} for x in dict.fromkeys(re.findall(r'(/kampanjer/[a-z0-9-]+)"',s)) if "transport" not in x}
def bendt():
    ut={}
    for p in range(1,30):
        k,s,_=get("https://www.bendtbil.se/umbraco/surface/car/index?freetext=&brand=&carModel=&priceFrom=&priceTo=20000&yearFrom=2025&yearTo=&milesFrom=&milesTo=&fuelType=&transmission=&bodyType=&sorting=null&priceReducted=0&dedcutibleVat=0&page=%d&scrollToResult=undefined"%p)
        n=[html.unescape(x) for x in dict.fromkeys(re.findall(r'<a href="(\?marke=[^"]+)"',s))]
        n=[x for x in n if "https://www.bendtbil.se/bilar/privatleasing/privatleasing-i-lager/"+x not in ut]
        if not n: break
        for x in n: ut["https://www.bendtbil.se/bilar/privatleasing/privatleasing-i-lager/"+x]={}
        if not re.search(r'<option[^>]*value="%d"[^>]*>%d<'%(p+1,p+1),s): break
    return ut
n=sys.argv[1]; U=globals()[n](); print(n,len(U),flush=True); f=f"{HERE}/ra_{n}.json"

# avbruten körning från samma dygn fortsätter där den slutade ("--ny" börjar om)
if os.path.exists(f) and "--ny" not in sys.argv:
    G=json.load(open(f)); U={u:(G[u] if G.get(u,{}).get("status")==200 else r) for u,r in U.items()}
from concurrent.futures import ThreadPoolExecutor
def en(x):
    u,r=x
    if r.get("status")==200: return
    k,s,e=get(u); r["status"]=k; r["slut"]=e; r["text"]=text(s) if k==200 else ""
    r["ld"]=[x for x in re.findall(r'<script[^>]*ld\+json"[^>]*>(.*?)</script>',s,re.S) if '"Car"' in x or '"Vehicle"' in x][:1]
P=list(U.items())
with ThreadPoolExecutor(3) as ex:
    for a in range(0,len(P),30):
        list(ex.map(en,P[a:a+30])); json.dump(U,open(f,"w"),ensure_ascii=False); print(a,flush=True)
print("klar",len(U))
