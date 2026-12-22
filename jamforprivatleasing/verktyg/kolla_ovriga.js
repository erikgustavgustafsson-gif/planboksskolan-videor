// Kontrollerar alla erbjudanden som INTE hämtas automatiskt (allt utanför blocken BILWEB, HEDIN och VWFS i app.js). Körs varje natt i Higgsfield-sandlådan:
//   NODE_PATH=$(npm root -g) node kolla_ovriga.js app.js
// OK = sidan svarar och priset står på sidan. FEL = ta bort eller rätta bilen i kalla/app.js samma natt. GÅR INTE ATT LÄSA = kontrollera på annat sätt, gissa aldrig.
const { chromium } = require('playwright'); const fs = require('fs');
let s = fs.readFileSync(process.argv[2] || 'app.js', 'utf8');
const konst = {}; for (const m of s.matchAll(/^\s*const (TOYOTA|PEUGEOT|MB) = .*?url: "([^"]+)"/gm)) konst[m[1]] = m[2];
for (const n of ['BILWEB', 'HEDIN', 'VWFS']) s = s.replace(new RegExp(`// --- ${n} START[\\s\\S]*?// --- ${n} SLUT ---`), '');
const rader = [];
for (const l of s.split('\n')) {
  const m = l.match(/^\s*B\("([^"]+)", "([^"]+)", (?:"[^"]*"|null), "[^"]+", (\d+),/); if (!m) continue;
  let u = (l.match(/url: "(https[^"]+)"/) || [])[1];
  if (!u && /HA \+ "/.test(l)) u = 'https://hedinautomotive.se/bilar/kop-bil/' + l.match(/HA \+ "([^"]+)"/)[1];
  if (!u && /KU\("/.test(l)) u = 'https://www.kia.com/se/nya-bilar/' + l.match(/KU\("([^"]+)"/)[1] + '/upptack/';
  if (!u) for (const k in konst) if (new RegExp('\\b' + k + '\\b').test(l)) u = konst[k];
  rader.push({ namn: m[1] + ' ' + m[2], pris: +m[3], u });
}
(async () => {
  const b = await chromium.launch(), sidor = {}, adr = [...new Set(rader.map(r => r.u).filter(Boolean))];
  const las = async u => { const c = await b.newContext({ locale: 'sv-SE' }), p = await c.newPage(); let kod = 0, t = '';
    try { const r = await p.goto(u, { waitUntil: 'domcontentloaded', timeout: 40000 }); kod = r ? r.status() : 0; await p.waitForTimeout(7000); t = await p.evaluate(() => document.body.innerText); } catch (e) {}
    sidor[u] = { kod, t: t.replace(/[\s.\u00a0\u202f]+/g, '') }; await c.close(); };
  for (let i = 0; i < adr.length; i += 4) await Promise.all(adr.slice(i, i + 4).map(las));
  await b.close(); let fel = 0;
  for (const r of rader) { const q = sidor[r.u] || { kod: 0, t: '' };
    let d = 'OK';
    if (q.kod === 404 || q.kod === 410) d = 'FEL annonsen finns inte'; else if (q.kod !== 200 || q.t.length < 300) d = 'GÅR INTE ATT LÄSA (' + q.kod + ')';
    else if (/gäller inte längre|erbjudandet har (passerat|gått ut|upphört)|bilen är såld/i.test(q.t) || /gällerintelängre|harpasseratsitt/i.test(q.t)) d = 'FEL erbjudandet har gått ut';
    else if (!new RegExp('(^|\\D)' + r.pris + 'kr', 'i').test(q.t) && !new RegExp('(^|\\D)' + r.pris + '(\\D|$)').test(q.t)) d = 'FEL priset står inte på sidan';
    if (d !== 'OK') fel++; console.log(d.padEnd(32), r.pris, r.namn, r.u); }
  console.log(`${rader.length} kontrollerade, ${fel} att åtgärda`);
})();
