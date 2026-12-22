// Öppnar bilarnas egna sidor på nytt i webbläsare och jämför med data.json:  node kontroll.js data.json antal_per_källa ut.txt
const {chromium}=require('playwright');const fs=require('fs');
const [,,fil,antal,ut]=process.argv;const D=JSON.parse(fs.readFileSync(fil));const g={};for(const x of D)(g[x.kalla]??=[]).push(x);
const n=s=>(s||'').replace(/[\s.\u00a0\u202f\u00ad\u200b]+/g,'').toLowerCase();
(async()=>{const b=await chromium.launch();const sidor={};const urval=[];
for(const k in g){const v=g[k].map(x=>[Math.random(),x]).sort((a,c)=>a[0]-c[0]).map(x=>x[1]).slice(0,+antal);urval.push(...v)}
const las=async u=>{if(sidor[u])return sidor[u];const c=await b.newContext({locale:'sv-SE'}),p=await c.newPage();let k=0,t='',h='';try{const r=await p.goto(u,{waitUntil:'domcontentloaded',timeout:45000});k=r.status();await p.waitForTimeout(3500);t=await p.evaluate(()=>document.body.innerText);h=await p.content()}catch(e){}await c.close();return sidor[u]={k,t,h}};
const rad=[],st={};
fs.writeFileSync(ut+'.rad','');const kolla=async x=>{const {k,t,h}=await las(x.url);const q=n(t);const fel=[];let q2=q;
if(x.kalla==='hedinautomotive.se'){ // Sidan visar modellen med vald version. Priset för versionen är det första "Privatleasing från X kr/mån"; månader och mil står i villkoren (hopfällda, läses ur sidans källa).
 const f=(t.match(/Privatleasing\s*\n\s*(?:från )?([\d \u00a0]+)\s*kr\/mån/i)||[])[1];if(+(f||'').replace(/\D/g,'')!==x.pris)fel.push('versionens pris på sidan: '+f);
 const v=(x._text||'').split(/[\n&]/)[0].slice(0,150);if(v&&!n(h).includes(n(v)))fel.push('villkorstexten finns inte på sidan');
 q2=q+n(h.replace(/<[^>]+>/g,' '))}
if(k!==200)fel.push('status '+k);
if(!new RegExp('(^|\\D)'+x.pris+'(kr|:-)').test(q))fel.push('pris '+x.pris+' saknas');
if(!/privatleas|leasa/.test(q))fel.push('ordet privatleasing saknas');
if(!q.includes(n(x.modell)))fel.push('modell saknas');
if(!q.includes(n(x.marke).replace('mercedes-','mercedes-')))fel.push('märke saknas');
if(/bilen är såld|inte längre tillgänglig|erbjudandet har .{0,12}(löpt|gått) ut|sidan (finns inte|kunde inte hittas)/i.test(t))fel.push('såld/utgången');
if(x.manader&&!new RegExp('(^|\\D)'+x.manader+'(mån|m\\b)').test(q2)&&!q2.includes(x.manader+'månad'))fel.push('månader '+x.manader+' syns inte');
if(x.mil&&!new RegExp('(^|\\D)'+x.mil+'mil|'+x.mil*10+'km|'+(x.mil*x.manader/12)+'mil').test(q2))fel.push('mil '+x.mil+' syns inte');
const s=st[x.kalla]??={ok:0,fel:0};fel.length?s.fel++:s.ok++;rad.push((fel.length?'FEL ':'OK  ')+[x.kalla,x.marke,x.modell,x.rubrik,x.pris+' kr',x.url].join(' | ')+(fel.length?'  -> '+fel.join('; '):''));fs.appendFileSync(ut+'.rad',rad.at(-1)+'\n')};
// samma adress läses en gång; högst 3 samtidiga
const per={};for(const x of urval)(per[x.url]??=[]).push(x);const ko=Object.values(per);await Promise.all([0,1,2].map(async()=>{while(ko.length)for(const x of ko.shift())await kolla(x)}));
await b.close();fs.writeFileSync(ut,Object.entries(st).map(([k,s])=>`${k}: ${s.ok} rätt, ${s.fel} fel (av ${g[k].length} erbjudanden)`).join('\n')+'\n\n'+rad.join('\n')+'\n');console.log('KLAR')})()
