#!/bin/bash
# Nattkörning av alla källor (ca 35 min). Körs i Higgsfield-sandlådan: bash kor.sh  → data.json + kontroll.txt
# skord.py = vanliga sidor, kort.js = listsidor som byggs i webbläsare, sida.js = bilsidor som byggs i webbläsare, kontroll.py = öppnar slumpade annonser på nytt
export NODE_PATH=$(npm root -g); B=$(echo -n 'mileage.max=50' | base64); rm -f kort.json
python3 skord.py lager data_lager.json
python3 skord.py kampanj data_kampanj.json
node kort.js kort.json moller "https://mollerbil.se/bilar-i-lager?showUsedCars=false&showNewCars=true" norrland https://www.norrlandsbil.se/personbilar/bilar-i-lager/ ahlberg "https://www.ahlbergbil.se/sok?qf=$B" rejmes "https://www.rejmesbil.se/sok?qf=$B" bilpunkten "https://bilpunkten.se/bilar-i-lager/?showfilter=leasing" karmauto "https://karmauto.se/bilar-i-lager?typ=ny" bmlista https://www.bilmansson.se/kampanjer/
python3 - <<'P'
import json,re
K=json.load(open('kort.json')); json.dump(sorted(u for u in K.get('bmlista',{}) if re.search(r'bilmansson\.se/kampanjer/[^/]+/?$',u)),open('bm.lista','w'))
P
node sida.js bm.json bm.lista
python3 skord.py js data_js.json
python3 - <<'P'
import json
from skord import JSK
json.dump(sorted({r['url'] for f in ('data_js.json','data_lager.json') for r in json.load(open(f)) if r['kalla'] in JSK and r['lagerbil']}),open('fyll.lista','w'))
P
node sida.js fyll.json fyll.lista; python3 skord.py fyll; python3 skord.py slut data.json
cp data.json data_fore.json; python3 texter.py; python3 skord.py granska   # läser om villkoren ur hela sidtexten, stryker utgångna (se strukna.json)
python3 kontroll.py lista; node sida.js ktrs.json ktr.lista; python3 kontroll.py
rm -f fyll.json ktrs.json bm.json texter.json   # texterna kan innehålla säljares kontaktuppgifter
