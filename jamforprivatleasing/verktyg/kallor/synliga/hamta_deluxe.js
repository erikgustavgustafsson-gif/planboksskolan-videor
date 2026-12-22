// Hämtar Deluxe Bils bilar med privatleasing (sidan ritas i webbläsaren) -> ra_deluxe.json.  NODE_PATH=$(npm root -g) node hamta_deluxe.js
const {chromium}=require('playwright'),fs=require('fs');const W=ms=>new Promise(r=>setTimeout(r,ms));(async()=>{const b=await chromium.launch();const c=await b.newContext({userAgent:'Mozilla/5.0 (compatible; JamforaPrivatleasing-bot/1.0; +https://jamforprivatleasing.se)'});
await c.route('**/*',r=>['image','media','font'].includes(r.request().resourceType())?r.abort():r.continue());
const q=await c.newPage();await q.goto('https://deluxebil.se/kop/',{waitUntil:'networkidle',timeout:60000});await W(2000);const L={};
const grab=()=>q.evaluate(()=>[...document.querySelectorAll('a[href*="/objekt/"]')].map(a=>{let e=a;while(e.parentElement&&new Set([...e.parentElement.querySelectorAll('a[href*="/objekt/"]')].map(x=>x.href)).size<2)e=e.parentElement;return[a.href.match(/objekt\/(\d+)/)[1],e.innerText.replace(/\s*\n\s*/g,' | ')]}));
for(let n=1;n<=20;n++){for(const[x,y]of await grab())L[x]=y;const nx=q.getByText(String(n+1),{exact:true}).last();if(!await nx.count())break;await nx.click({timeout:3000}).catch(()=>{});await W(1500)}
const ut={};for(const[id,kort]of Object.entries(L)){if(!/privatleas/i.test(kort))continue;const u='https://deluxebil.se/kop/#/objekt/'+id;const p=await c.newPage();
 try{const r=await p.goto(u,{waitUntil:'networkidle',timeout:45000});await W(1200);ut[u]={status:r.status(),kort,text:(await p.evaluate(()=>document.body.innerText)).replace(/\s*\n\s*/g,' | ')}}catch(e){ut[u]={status:0,kort,text:''}}await p.close();await W(600)}
fs.writeFileSync(__dirname+'/ra_deluxe.json',JSON.stringify(ut));console.log(Object.keys(L).length,'bilar,',Object.keys(ut).length,'privatleasing');await b.close()})()
