"""Gemensam hämtning: ärlig robotidentitet, högst 2 anrop/s, stopp vid 401/403/429."""
import threading,subprocess,time,re,html,os,urllib.parse
UA="Mozilla/5.0 (compatible; JamforaPrivatleasing-bot/1.0; +https://jamforprivatleasing.se)"
HERE=os.path.dirname(os.path.abspath(__file__)); _s=[0]; _L=threading.Lock()
class Sparr(Exception): pass
def ca():
    # volvocarretail.se skickar inte sitt mellancertifikat; vi hämtar det från utfärdaren så att TLS fortfarande kontrolleras
    p=os.path.join(HERE,"ca.pem")
    if not os.path.exists(p):
        subprocess.run(["curl","-s","-m","20","-o",HERE+"/i.crt","http://crt.sectigo.com/SectigoPublicServerAuthenticationCADVR36.crt"])
        m=subprocess.run(["openssl","x509","-inform","DER","-in",HERE+"/i.crt"],capture_output=True,text=True).stdout
        open(p,"w").write(open("/etc/ssl/certs/ca-certificates.crt").read()+m)
    return p
def get(u,data=None,hdr=()):
    """-> (status, text, slutadress)"""
    for f in range(3):
        with _L:
            w=_s[0]+0.55-time.time()
            if w>0: time.sleep(w)
            _s[0]=time.time()
        a=["curl","-sL","-m","45","--cacert",ca(),"-A",UA,"-w","\n@@%{http_code} %{url_effective}"]
        for h in hdr: a+=["-H",h]
        if data is not None: a+=["-H","Content-Type: application/json","--data-binary",data]
        r=subprocess.run(a+[u],capture_output=True).stdout.decode("utf8","replace")
        b,_,e=r.rpartition("\n@@"); k,_,eu=e.partition(" "); k=int(k or 0)
        if k in(401,403,429): raise Sparr(f"{k} {u}")
        if k and k<500: return k,b,eu
        time.sleep(3)
    return k,b,eu
def text(s):
    s=re.sub(r"<!--.*?-->","",re.sub(r"<(script|style|noscript|svg)\b.*?</\1>"," ",s,flags=re.S|re.I),flags=re.S)
    return re.sub(r"[\s|]*\|[\s|]*"," | ",re.sub(r"[ \t\r\n\xa0\u202f]+"," ",html.unescape(re.sub(r"<[^>]+>","|",s)))).strip()
