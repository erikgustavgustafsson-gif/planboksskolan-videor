// Läser bildatan ur app.js (utan webbläsare) och skriver den som JSON. Används av build.py och prishistorik.py.
// node dump.js [sökväg till app.js]
const fs = require("fs");
const src = fs.readFileSync(process.argv[2] || __dirname + "/app.js", "utf8");
const a = src.indexOf("const KONTROLL"), slutMark = "// Postnummer -> ungefärlig plats";
let b = src.indexOf(slutMark); if (b < 0) b = src.indexOf("const POSTNR");
if (a < 0 || b < 0) { console.error("Hittar inte datadelen i app.js"); process.exit(1); }
const slug = t => t.replace(/\+/g, " plus ").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const kod = src.slice(a, b) + `
;return { KONTROLL, BILAR, MA: typeof MODELLALIAS !== "undefined" ? MODELLALIAS : {}, FA: typeof FOTOALIAS !== "undefined" ? FOTOALIAS : {}, MODELLNAMN: typeof MODELLNAMN !== "undefined" ? MODELLNAMN : {}, namnge, samordnaVersioner, snyggNamn, _alias, MODELLER, FOTOALIAS };`;
const d = new Function("slug", "KONFIG", kod)(slug, {});
const ut = d.BILAR.map(x => {
  const m = x.manad + (x.adm || 0) + (x.forsakring || 0);
  const total = m * 36 + (x.start || 0) + (x.forhojd || 0);
  let mnamn = x.mnamn || d.MODELLNAMN[x.foto] || x.modell.split(" ")[0]; mnamn = d.MA[x.marke + "|" + mnamn] || mnamn; if (!x.foto) x.foto = d.FA[x.marke + "|" + mnamn] || null;
  return { marke: x.marke, modell: x.modell, foto: x.foto, drivmedel: x.drivmedel, manad: x.manad, mil: x.mil, nypris: x.nypris,
    start: x.start || 0, adm: x.adm || 0, forhojd: x.forhojd || 0, forsakring: x.forsakring || 0, service: x.service, typ: x.typ,
    lan: x.lan || [], kaross: x.kaross || "", kalla: x.kalla, url: x.url, ort: x.orttext || x.ort || "", lokal: x.typ !== "Märket", milokand: !!x.milokand, milharledd: !!x.milharledd,
    bilweb: !!x.bilweb, insatsokand: !!x.insatsokand, avgokand: !!x.avgokand, slutdatum: x.slutdatum || null, vinterhjul: x.vinterhjul || null, vinterpris: x.vinterpris || null, avgtyp: x.avgtyp || null, mer: x.mer || null, mnamn, mkey: slug(x.marke + " " + mnamn), rubrik: x.rubrik || "", niva: x.niva || "", motor: x.motor || "", vaxel: x.vaxel || "", awd: !!x.awd, sits: x.sits || 0, hk: x.hk || 0, mild: !!x.mild, m, total, eff: Math.round(total / 36) };
});
// Korttidsleasing och begagnat: samma namn-, drivmedels- och bildregler som för de nya bilarna. json-filerna ändras aldrig.
const lista = fil => {
  let j; try { j = JSON.parse(fs.readFileSync(__dirname + "/" + fil, "utf8")); } catch (e) { return { datum: "", erbjudanden: [] }; }
  j.erbjudanden = j.erbjudanden.map(r => {
    const mn = d._alias(r.marke, r.modell);
    const b = { marke: r.marke, mnamn: mn, foto: r.foto || d.FOTOALIAS[r.marke + "|" + mn] || null, rubrik: r.namn, modell: d.snyggNamn(r.marke, mn, r.namn), drivmedel: r.drivmedel, kaross: r.kaross || "", url: r.url, bilweb: true };
    d.namnge(b);
    const g = d.MODELLER[b.mkey] || []; if (!b.foto) b.foto = (g.find(x => x.foto) || {}).foto || null;
    d.samordnaVersioner([b, ...g.map(x => ({ ...x }))]);   // kopior, så att de nya bilarnas namn inte påverkas
    return { ...r, namn: b.modell, modell: b.mnamn, foto: b.foto, drivmedel: b.drivmedel, mild: !!b.mild, hk: b.hk || 0, mkey: b.mkey, rubrik: r.namn };
  });
  return j;
};
process.stdout.write(JSON.stringify({ kontroll: d.KONTROLL, bilar: ut, korttid: lista("korttid.json"), begagnat: lista("begagnad.json") }));
