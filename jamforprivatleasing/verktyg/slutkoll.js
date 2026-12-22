// Slutkontroll före publicering: öppnar de två billigaste annonserna på varje modell och ser att sidan finns och priset står där.
//   NODE_PATH=$(npm root -g) node slutkoll.js erbjudanden.json   -> slutkoll.txt (ca 9 min, kör i bakgrunden)
// Rader med FEL och kod 404: lägg annonsens id i kalla/strukna.json och kör gen_direkt.py igen. 403 = går inte att läsa.
const { chromium } = require('playwright'), fs = require('fs');
let d = JSON.parse(fs.readFileSync(process.argv[2])); if (!Array.isArray(d)) d = Object.values(d).find(Array.isArray);
const g = {}, T = [], s = new Set(); for (const x of d) (g[x.k] = g[x.k] || []).push(x);
for (const k in g) for (const x of g[k].sort((a, b) => a.eff - b.eff).slice(0, 2)) if (!s.has(x.u + x.pr)) { s.add(x.u + x.pr); T.push(x); }
(async () => { const b = await chromium.launch(), o = fs.createWriteStream('slutkoll.txt'); let i = 0;
  const w = async () => { while (i < T.length) { const x = T[i++], p = await b.newPage({ userAgent: 'Mozilla/5.0 (compatible; JamforaPrivatleasing-bot/1.0; +https://jamforprivatleasing.se)' }), re = new RegExp('(^|\\D)' + x.pr + '(\\D|$)');
    await p.route(/\.(png|jpe?g|webp|woff2?|mp4)/, r => r.abort()); let k = 0, t = '';
    try { const r = await p.goto(x.u, { timeout: 40000, waitUntil: 'domcontentloaded' }); k = r.status(); for (let n = 0; n < 4; n++) { await p.waitForTimeout(3000); t = (await p.evaluate(() => document.body.innerText + ' ' + document.documentElement.innerHTML.slice(0, 900000))).replace(/[\s.,\u00a0\u202f]+/g, ''); if (re.test(t)) break; } } catch (e) {}
    o.write([k === 200 && re.test(t) && /privatleas/i.test(t) ? 'OK' : 'FEL', k, x.mk + ' ' + x.v, x.pr, x.s, x.u].join(' | ') + '\n'); await p.close(); } };
  await Promise.all([w(), w(), w(), w()]); await b.close(); o.end(() => fs.writeFileSync('slutkoll.klar', '1')); })();
