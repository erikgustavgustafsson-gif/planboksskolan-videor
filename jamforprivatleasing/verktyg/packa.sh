#!/bin/bash
# Gör paketet som servern hämtar själv: jamforprivatleasing.zip + version.json i mappen $1 (grenen strato-paket).
# Kör: bash verktyg/packa.sh /tmp/wt     Committa och pusha sedan båda filerna i SAMMA commit.
set -e
UT="$(cd "$1" && pwd)"; cd "$(dirname "$0")/../site"
[ ! -e statistik.php ] && [ ! -e uppdatera.php ] && [ ! -e data ] || { echo "STOPP: skyddad fil i site/"; exit 1; }
for f in *.php; do php -l "$f" >/dev/null || { echo "STOPP: fel i $f"; exit 1; }; done
rm -f /tmp/jp-paket.zip; zip -qr /tmp/jp-paket.zip . ; mv /tmp/jp-paket.zip "$UT/jamforprivatleasing.zip"
python3 - "$UT" <<'P'
import sys,json,hashlib,zipfile,datetime,zoneinfo
u=sys.argv[1]; z=zipfile.ZipFile(u+'/jamforprivatleasing.zip'); n=[x for x in z.namelist() if x[-1]!='/']
e=json.loads(z.read('erbjudanden.json')); e=e if isinstance(e,list) else next(v for v in e.values() if isinstance(v,list) and len(v)>50)
assert len(n)>=800 and len(e)>=2000,(len(n),len(e))
v=dict(tid=datetime.datetime.now(zoneinfo.ZoneInfo('Europe/Stockholm')).strftime('%Y-%m-%d %H:%M'),sha256=hashlib.sha256(open(u+'/jamforprivatleasing.zip','rb').read()).hexdigest(),filer=len(n),erbjudanden=len(e))
json.dump(v,open(u+'/version.json','w')); print(v)
P
