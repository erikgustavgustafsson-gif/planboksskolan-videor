// NODE_PATH=$(npm root -g) node kort.js ut.json namn url [namn url …] – öppnar handlarens listsida, laddar in alla kort och sparar länk + korttext
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const [ut,...a]=process.argv.slice(2);const R=fs.existsSync(ut)?JSON.parse(fs.readFileSync(ut)):{};const b=await chromium.launch();
for(let i=0;i<a.length;i+=2){const n=a[i];const c=await b.newContext({userAgent:'Mozilla/5.0 (compatible; JamforaPrivatleasing-bot/1.0; +https://jamforprivatleasing.se)',locale:'sv-SE'});const p=await c.newPage();
await p.route('**/*',r=>/image|font|media/.test(r.request().resourceType())?r.abort():r.continue());
try{await p.goto(a[i+1],{waitUntil:'domcontentloaded',timeout:35000});await p.waitForTimeout(5000);
let sist=0,still=0,varv=0;while(varv++<45&&still<2){await p.evaluate(()=>{document.querySelectorAll('[id*=ookie],[class*=ookie],#coiOverlay,#CybotCookiebotDialog').forEach(e=>e.remove());window.scrollTo(0,document.body.scrollHeight);const k=[...document.querySelectorAll('button,a')].filter(e=>/^(visa|ladda|se) (fler|mer|nästa)/i.test((e.innerText||'').trim())&&e.offsetParent&&!/filter|modell|alternativ/i.test(e.innerText)&&!(e.tagName==='A'&&/^http/.test(e.getAttribute('href')||'')));const e=k[k.length-1];if(e)e.click()});await p.waitForTimeout(1300);const m=await p.evaluate(()=>document.querySelectorAll('a[href]').length);if(m===sist)still++;else still=0;sist=m}
R[n]=await p.evaluate(()=>{const u={};for(const l of document.querySelectorAll('a[href]')){let e=l,t=(l.innerText||'').replace(/\s+/g,' ').trim();for(let k=0;k<6&&e.parentElement;k++){if(/\d[\d ]{2,}\s*(kr|:-)/i.test(t)&&t.length>25)break;e=e.parentElement;t=(e.innerText||'').replace(/\s+/g,' ').trim();if(t.length>700){t='';break}}
if(t&&/\d[\d ]{2,}\s*(kr|:-)/i.test(t)&&t.length<700)u[l.href]=t}return u});
const v=Object.entries(R[n]);console.log(n,v.length,'med PL',v.filter(x=>/leas/i.test(x[1])).length);}catch(e){console.log(n,'FEL',String(e).slice(0,120))}
fs.writeFileSync(ut,JSON.stringify(R));await c.close()}
await b.close();console.log('KLAR')})()
