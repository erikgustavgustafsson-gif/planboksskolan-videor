// NODE_PATH=$(npm root -g) node sida.js ut.json url … – öppnar sidor i webbläsare och sparar synlig text
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const [ut,...U]=process.argv.slice(2);let L=U;if(U.length===1&&U[0].endsWith('.lista'))L=JSON.parse(fs.readFileSync(U[0]));const R={};const b=await chromium.launch();
for(const u of L){const c=await b.newContext({userAgent:'Mozilla/5.0 (compatible; JamforaPrivatleasing-bot/1.0; +https://jamforprivatleasing.se)',locale:'sv-SE'});const p=await c.newPage();await p.route('**/*',r=>/image|font|media/.test(r.request().resourceType())?r.abort():r.continue());
try{const r=await p.goto(u,{waitUntil:'domcontentloaded',timeout:35000});const T=()=>p.evaluate(()=>document.body.innerText);let a=0,n=0,t='';for(let i=0;i<7;i++){await p.waitForTimeout(1200);t=await T();if(t.length===a&&/\d (kr|:-)|\dkr/.test(t)){if(++n>2)break}else n=0;a=t.length}
// flikar som döljer beskrivningen
await p.evaluate(()=>{document.querySelectorAll('[id*=ookie],#coiOverlay').forEach(e=>e.remove());for(const e of document.querySelectorAll('button,a,li,span,div'))if(/^(Beskrivning|Fordonsbeskrivning)$/i.test((e.innerText||'').trim())&&!e.children.length){e.click()}}).catch(()=>{});await p.waitForTimeout(700);R[u]=[r?r.status():0,p.url(),t+' '+await T()]}catch(e){R[u]=[0,'',String(e).slice(0,150)]}
fs.writeFileSync(ut,JSON.stringify(R));await c.close()}
await b.close();console.log('KLAR',Object.keys(R).length)})()
