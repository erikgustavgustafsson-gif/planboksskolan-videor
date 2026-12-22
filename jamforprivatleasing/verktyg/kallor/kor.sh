#!/bin/bash
# Nattkörning av en källgrupp i Higgsfield-sandlådan:  bash kor.sh <storst|synliga|mellan|nya|marken>
# Kör grupperna som var sitt bakgrundsjobb (gräns 15 min per jobb). synliga och nya delas upp, se CLAUDE.md steg 0.
cd "$(dirname "$0")/$1" || exit 1; export NODE_PATH=$(npm root -g); rm -f KLAR
case $1 in
 storst) python3 skord_jbil.py jbil.json; python3 skord_dinbil.py dinbil.json
   python3 - <<'P'
import json,os
u=[]
for f in('jbil.json','dinbil.json'):
    if os.path.exists(f): u+=json.load(open(f))
json.dump(u,open('data.json','w'),ensure_ascii=False)
P
 ;;
 synliga) python3 skord.py ${@:2} ;;
 mellan) python3 skord.py data.json ;;
 nya) bash kor_nya.sh ;;
 marken) python3 skord_marken.py m.json; python3 skord_hedin_bestallning.py h.json
   python3 -c "import json;json.dump(json.load(open('m.json'))+json.load(open('h.json')),open('data.json','w'),ensure_ascii=False)" ;;
esac
touch KLAR
