// Företagsuppgifter – visas i sidfoten och på Om oss, Integritetspolicy och Villkor.
// FYLL I innan lansering (lämna tomt = raden döljs).
const FORETAG = {
  varumarke: "Jämföra Privatleasing",
  namn: "Erik Gustafsson",                 // innehavare av den enskilda firman
  orgnr: "",                               // organisationsnummer (för enskild firma = personnummer). Krävs om firman är registrerad hos Bolagsverket eller för moms
  adress: "",                              // postadress, t.ex. ett box- eller c/o-adress
  epost: "kontakt@jamforprivatleasing.se",
  webb: "https://jamforprivatleasing.se",
  fskatt: true,                            // visas som "Godkänd för F-skatt" när firman är registrerad
};

;
// Affiliatelänkar – här lägger du in spårningslänkarna från affiliatenätverken (t.ex. Adtraction, Awin, Adservice).
//
// SÅ FUNKAR DET
// Varje rad kopplar en webbplats (domän) till nätverkets "deeplink"-länk för den annonsören.
// Skriv {url} där målsidan ska in – sidan fyller i länken till exakt rätt erbjudande automatiskt.
// Alla länkar till den domänen blir då affiliatelänkar och märks med "Annonslänk" på sidan.
// Domäner som inte står här får vanliga länkar.
//
// EXEMPEL (ta bort // framför och byt till din riktiga länk från nätverket):
//   "lecab.se": "https://track.adtraction.com/t/t?a=1234567&as=7654321&t=2&tk=1&url={url}",
//
const AFFILIATE = {
  // "lecab.se":   "",
  // "dinbil.se":  "",
};

// ---- Behöver inte ändras nedanför ----
function affMall(url) {
  try {
    const host = new URL(url).hostname.replace(/^www\./, "");
    for (const doman in AFFILIATE) {
      const mall = AFFILIATE[doman];
      if (mall && (host === doman || host.endsWith("." + doman))) return mall;
    }
  } catch (e) {}
  return "";
}
function arAff(url) { return !!affMall(url); }
// Vanliga länkar till handlare och märken märks med var besökaren kom ifrån (syns i deras egen statistik, t.ex. Google Analytics).
// Taggen läggs bara till om länken inte redan har en egen utm_source.
function utmTagg(url) {
  try {
    const u = new URL(url);
    if (!/^https?:$/.test(u.protocol) || u.searchParams.has("utm_source")) return url;
    u.searchParams.set("utm_source", "jamforprivatleasing");
    u.searchParams.set("utm_medium", "jamforelse");
    u.searchParams.set("utm_campaign", "privatleasing");
    return u.href;
  } catch (e) { return url; }
}
function ut(url) {
  const mall = affMall(url);
  return mall ? mall.replace("{url}", encodeURIComponent(url)) : utmTagg(url);
}
function rel(url) { return arAff(url) ? "sponsored noopener" : "noopener"; }

// ---- Annonsrutor: en länk per kategori ----
// Fyll i lank (spårningslänken från nätverket, måste börja med https://) och namn (annonsören som besökaren kommer till).
// Rutan visas först när BÅDA är ifyllda, och är alltid märkt "Annons". Tomt = inget syns på sidan.
// Efter ändring måste sidan byggas om (python3 kalla/build.py), för koden ligger i paket.js.
//
// Var rutorna visas:
//   forsakring – modellsidorna (efter fjärde erbjudandet), försäkringssidan och Räkna
//   laddbox    – elbilarnas modellsidor (under erbjudandena) och de tre elbilssidorna
//   elavtal    – elbilspremien och billigaste elbilarna
//   dack       – Räkna (vinterhjul)
// En annons ändrar aldrig ordningen, priserna eller texterna i jämförelsen.
const ANNONSER = {
  forsakring: { namn: "", lank: "" },
  laddbox:    { namn: "", lank: "" },
  elavtal:    { namn: "", lank: "" },
  dack:       { namn: "", lank: "" },
};

// ---- Behöver inte ändras nedanför ----
const ANNONSTEXT = {
  forsakring: ["Bilförsäkring", "Ingår försäkringen inte i leasingen behöver du teckna en själv. Kontrollera vad leasingavtalet kräver innan du väljer."],
  laddbox: ["Laddbox hemma", "Parkerar du hos en hyresvärd eller förening? Fråga dem först om du får sätta upp en laddbox."],
  elavtal: ["Elavtal", "Laddar du hemma påverkar elpriset vad bilen kostar att köra. Jämför med avtalet du har i dag."],
  dack: ["Vinterhjul", "Fråga först vad säljaren tar för vinterhjul, och vilken storlek som är godkänd för bilen."],
};
function annonsFor(kat) {
  const a = Object.prototype.hasOwnProperty.call(ANNONSER, kat) ? ANNONSER[kat] : null;
  if (!a || !ANNONSTEXT[kat] || !String(a.namn || "").trim()) return null;
  try { const u = new URL(String(a.lank || "").trim()); return u.protocol === "https:" ? { kat, namn: String(a.namn).trim(), lank: u.href, rubrik: ANNONSTEXT[kat][0], text: ANNONSTEXT[kat][1] } : null; } catch (e) { return null; }
}
// <div data-annons="forsakring"></div> blir en ruta, <span data-annons-lank="forsakring"></span> en kort textlänk
function visaAnnonser() {
  const ny = (tagg, klass, text) => { const e = document.createElement(tagg); if (klass) e.className = klass; if (text) e.textContent = text; return e; };
  const lank = (a, klass, text) => { const l = ny("a", klass, text); l.href = a.lank; l.target = "_blank"; l.rel = "sponsored noopener"; return l; };
  document.querySelectorAll("[data-annons], [data-annons-lank]").forEach(el => {
    if (el.dataset.klar) return;
    const kort = el.hasAttribute("data-annons-lank"), a = annonsFor(kort ? el.dataset.annonsLank : el.dataset.annons);
    if (!a) return;
    el.dataset.klar = "1";
    if (kort) { el.append(" · ", lank(a, "", a.rubrik + " hos " + a.namn + " ↗"), " ", ny("small", "", "(Annons)")); return; }
    el.classList.add("annonsruta"); el.setAttribute("role", "complementary"); el.setAttribute("aria-label", "Annons: " + a.namn);
    el.append(ny("span", "annonsmarke", "Annons"), ny("b", "annonsrub", a.rubrik + " hos " + a.namn), ny("p", "", a.text),
      lank(a, "annonsknapp", "Gå till " + a.namn + " ↗"), ny("small", "", "Vi kan få ersättning om du går vidare. Det påverkar inte jämförelsen."));
  });
}
document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", visaAnnonser) : visaAnnonser();

;
// Bildkälla för bilarna.
//
// I dag: egna foton från Wikimedia Commons (mappen bilder/). De visar modellen, men inte alltid
// exakt årsmodell, utrustning eller färg.
//
// När du har en kundnyckel från IMAGIN.studio (licensierade, renderade bilder av exakt rätt bil):
//   1. Skriv in nyckeln i KUND nedan.
//   2. Claude kontrollerar varje bils märke/modell mot IMAGIN:s lista (getCarListing) och fyller i MODELL.
// Då visar sidan en renderad bild av exakt rätt bil, och i beställningen byter bilen färg när kunden väljer färg.
const BILDKALLA = {
  KUND: "",          // t.ex. "jamforprivatleasing" – får du av IMAGIN.studio (service@imagin.studio)
  CDN: "https://cdn.imagin.studio/getImage",
  // Per bil (nyckel = bildnamnet i bilder/, t.ex. "ex30"): IMAGIN:s exakta värden.
  // Fylls i och kontrolleras när nyckeln finns. Exempel:
  //   ex30: { make: "volvo", modelFamily: "ex30", modelYear: 2026 },
  MODELL: {},
  // Färger: kundens val (t.ex. "Glaciärvit Metallic") -> IMAGIN paintId. Fylls i per modell via getPaints.
  FARG: {}
};

function bildUrl(bil, farg, bredd) {
  const m = BILDKALLA.KUND && bil.foto && BILDKALLA.MODELL[bil.foto];
  if (!m) return bil.foto ? "bilder/" + bil.foto + (bredd && bredd <= 600 ? "-480" : "-960") + ".webp" : "";   // WebP i två storlekar skapas av kalla/build.py
  const p = new URLSearchParams({ customer: BILDKALLA.KUND, zoomtype: "fullscreen", angle: "23", width: String(bredd || 800) });
  Object.entries(m).forEach(([k, v]) => p.set(k, String(v)));
  if (farg) {
    const id = (BILDKALLA.FARG[bil.foto] || {})[farg];
    if (id) p.set("paintId", id);
    p.set("paintDescription", farg.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""));
  }
  return BILDKALLA.CDN + "?" + p;
}
function arRenderad(bil) { return !!(BILDKALLA.KUND && bil.foto && BILDKALLA.MODELL[bil.foto]); }

;
// Genereras av kalla/build.py – lägsta faktiska månadskostnad per modell och dag
const PRISHIST = {"audi-a3-sedan":[["2026-12-22",2709],["2026-12-23",2709],["2026-12-24",2709],["2026-12-25",2709],["2026-12-26",2709]],"audi-a3-sportback":[["2026-12-22",2609],["2026-12-23",2609],["2026-12-24",2609],["2026-12-25",2609],["2026-12-26",2609]],"audi-a5":[["2026-12-22",4595],["2026-12-23",4595],["2026-12-24",4595],["2026-12-25",4595],["2026-12-26",4595]],"audi-a5-avant":[["2026-12-22",4395],["2026-12-23",4395],["2026-12-24",4395],["2026-12-25",4395],["2026-12-26",4395]],"audi-q4-e-tron":[["2026-12-22",4995],["2026-12-23",4995],["2026-12-24",4995],["2026-12-25",4995],["2026-12-26",4995]],"audi-q6-e-tron":[["2026-12-22",6395],["2026-12-23",6395],["2026-12-24",6395],["2026-12-25",6395],["2026-12-26",6395]],"bmw-1-serie":[["2026-12-22",2567],["2026-12-23",2567],["2026-12-24",2567],["2026-12-25",2567],["2026-12-26",2567]],"byd-seal-6":[["2026-12-22",3690],["2026-12-23",3690],["2026-12-24",3690],["2026-12-25",3690],["2026-12-26",3690]],"cupra-born":[["2026-12-22",4273],["2026-12-23",4273],["2026-12-24",4273],["2026-12-25",4273],["2026-12-26",4273]],"cupra-formentor":[["2026-12-22",2973],["2026-12-23",2973],["2026-12-24",2973],["2026-12-25",2973],["2026-12-26",2973]],"cupra-leon":[["2026-12-22",3773],["2026-12-23",3773],["2026-12-24",3773],["2026-12-25",3773],["2026-12-26",3773]],"cupra-leon-sportstourer":[["2026-12-22",3873],["2026-12-23",3873],["2026-12-24",3873],["2026-12-25",3873],["2026-12-26",3873]],"cupra-raval":[["2026-12-22",3349],["2026-12-23",3349],["2026-12-24",3349],["2026-12-25",3349],["2026-12-26",3349]],"cupra-terramar":[["2026-12-22",3087],["2026-12-23",3087],["2026-12-24",3087],["2026-12-25",3087],["2026-12-26",3087]],"hyundai-kona":[["2026-12-22",3383],["2026-12-23",3383],["2026-12-24",3383],["2026-12-25",3383],["2026-12-26",3383]],"hyundai-tucson":[["2026-12-22",3067],["2026-12-23",3067],["2026-12-24",3067],["2026-12-25",3067],["2026-12-26",3067]],"hyundai-i20":[["2026-12-22",2483],["2026-12-23",2483],["2026-12-24",2483],["2026-12-25",2483],["2026-12-26",2483]],"kia-ev2":[["2026-12-22",3495],["2026-12-23",3495],["2026-12-24",3495],["2026-12-25",3495],["2026-12-26",3495]],"kia-ev3":[["2026-12-22",4495],["2026-12-23",4495],["2026-12-24",4495],["2026-12-25",4495],["2026-12-26",4495]],"kia-k4-sportswagon":[["2026-12-22",3667],["2026-12-23",3667],["2026-12-24",3667],["2026-12-25",3667],["2026-12-26",3667]],"kia-sportage":[["2026-12-22",4695],["2026-12-23",4695],["2026-12-24",4695],["2026-12-25",4695],["2026-12-26",4695]],"kia-stonic":[["2026-12-22",3370],["2026-12-23",3370],["2026-12-24",3370],["2026-12-25",3370],["2026-12-26",3370]],"nissan-juke":[["2026-12-22",2986],["2026-12-23",2986],["2026-12-24",2986],["2026-12-25",2986],["2026-12-26",2986]],"nissan-qashqai":[["2026-12-22",3082],["2026-12-23",3082],["2026-12-24",3082],["2026-12-25",3082],["2026-12-26",3082]],"peugeot-2008":[["2026-12-22",2399],["2026-12-23",2399],["2026-12-24",2399],["2026-12-25",2399],["2026-12-26",2399]],"peugeot-3008":[["2026-12-22",3099],["2026-12-23",3099],["2026-12-24",3099],["2026-12-25",3099],["2026-12-26",3099]],"polestar-4":[["2026-12-22",6995],["2026-12-23",6995],["2026-12-24",6995],["2026-12-25",6995],["2026-12-26",6995]],"skoda-elroq":[["2026-12-22",3995],["2026-12-23",3995],["2026-12-24",3995],["2026-12-25",3995],["2026-12-26",3995]],"skoda-enyaq":[["2026-12-22",4995],["2026-12-23",4995],["2026-12-24",4995],["2026-12-25",4995],["2026-12-26",4995]],"skoda-enyaq-coupe":[["2026-12-22",6995],["2026-12-23",6995],["2026-12-24",6995],["2026-12-25",6995],["2026-12-26",6995]],"skoda-epiq":[["2026-12-22",2795],["2026-12-23",2795],["2026-12-24",2795],["2026-12-25",2795],["2026-12-26",2795]],"skoda-kodiaq":[["2026-12-22",3995],["2026-12-23",3995],["2026-12-24",3995],["2026-12-25",3995],["2026-12-26",3995]],"skoda-peaq":[["2026-12-22",6995],["2026-12-23",6995],["2026-12-24",6995],["2026-12-25",6995],["2026-12-26",6995]],"skoda-superb-combi":[["2026-12-22",4691],["2026-12-23",4691],["2026-12-24",4691],["2026-12-25",4691],["2026-12-26",4691]],"toyota-aygo-x":[["2026-12-22",2995],["2026-12-23",2995],["2026-12-24",2995],["2026-12-25",2995],["2026-12-26",2995]],"toyota-c-hr":[["2026-12-22",3595],["2026-12-23",3595],["2026-12-24",3595],["2026-12-25",3595],["2026-12-26",3595]],"toyota-corolla-cross":[["2026-12-22",4595],["2026-12-23",4595],["2026-12-24",4595],["2026-12-25",4595],["2026-12-26",4595]],"toyota-corolla-touring-sports":[["2026-12-22",3395],["2026-12-23",3395],["2026-12-24",3395],["2026-12-25",3395],["2026-12-26",3395]],"toyota-rav4":[["2026-12-22",6295],["2026-12-23",6295],["2026-12-24",6295],["2026-12-25",6295],["2026-12-26",6295]],"toyota-yaris":[["2026-12-22",2995],["2026-12-23",2995],["2026-12-24",2995],["2026-12-25",2995],["2026-12-26",2995]],"toyota-yaris-cross":[["2026-12-22",3195],["2026-12-23",3195],["2026-12-24",3195],["2026-12-25",3195],["2026-12-26",3195]],"toyota-bz4x":[["2026-12-22",5895],["2026-12-23",5895],["2026-12-24",5895],["2026-12-25",5895],["2026-12-26",5895]],"volkswagen-golf":[["2026-12-22",3009],["2026-12-23",3009],["2026-12-24",3009],["2026-12-25",3009],["2026-12-26",3009]],"volkswagen-golf-sportscombi":[["2026-12-22",3609],["2026-12-23",3609],["2026-12-24",3609],["2026-12-25",3609],["2026-12-26",3609]],"volkswagen-id-3":[["2026-12-22",3973],["2026-12-23",3995],["2026-12-24",3995],["2026-12-25",3995],["2026-12-26",3995]],"volkswagen-id-4":[["2026-12-22",5473],["2026-12-23",5473],["2026-12-24",5473],["2026-12-25",5473],["2026-12-26",5473]],"volkswagen-id-7":[["2026-12-22",6462],["2026-12-23",6462],["2026-12-24",6462],["2026-12-25",6462],["2026-12-26",6462]],"volkswagen-id-7-tourer":[["2026-12-22",6462],["2026-12-23",6462],["2026-12-24",6462],["2026-12-25",6462],["2026-12-26",6462]],"volkswagen-id-cross":[["2026-12-22",2973],["2026-12-23",2995],["2026-12-24",2995],["2026-12-25",2995],["2026-12-26",2995]],"volkswagen-id-polo":[["2026-12-22",3462],["2026-12-23",3462],["2026-12-24",3462],["2026-12-25",3462],["2026-12-26",3462]],"volkswagen-id-tiguan":[["2026-12-22",5462],["2026-12-23",5462],["2026-12-24",5462],["2026-12-25",5462],["2026-12-26",5462]],"volkswagen-passat":[["2026-12-22",4595],["2026-12-23",4595],["2026-12-24",4595],["2026-12-25",4595],["2026-12-26",4595]],"volkswagen-polo":[["2026-12-22",2009],["2026-12-23",2009],["2026-12-24",2009],["2026-12-25",2009],["2026-12-26",2009]],"volkswagen-t-roc":[["2026-12-22",2709],["2026-12-23",2709],["2026-12-24",2709],["2026-12-25",3195],["2026-12-26",3195]],"volkswagen-taigo":[["2026-12-22",3009],["2026-12-23",3009],["2026-12-24",3009],["2026-12-25",3009],["2026-12-26",3009]],"volkswagen-tayron":[["2026-12-22",3309],["2026-12-23",3309],["2026-12-24",3309],["2026-12-25",3309],["2026-12-26",3309]],"volkswagen-tiguan":[["2026-12-22",2712],["2026-12-23",2712],["2026-12-24",2712],["2026-12-25",2712],["2026-12-26",2712]],"volvo-ex30":[["2026-12-22",3690],["2026-12-23",3690],["2026-12-24",3690],["2026-12-25",3690],["2026-12-26",3690]],"volvo-ex40":[["2026-12-22",4790],["2026-12-23",4790],["2026-12-24",4790],["2026-12-25",4790],["2026-12-26",4790]],"volvo-xc60":[["2026-12-22",8290],["2026-12-23",8290],["2026-12-24",8290],["2026-12-25",8290],["2026-12-26",8290]],"volvo-xc90":[["2026-12-22",9990],["2026-12-23",9990],["2026-12-24",9990],["2026-12-25",9990],["2026-12-26",9990]],"volvo-ex30-cross-country":[["2026-12-22",3990],["2026-12-23",3990],["2026-12-24",3990],["2026-12-25",3990],["2026-12-26",3990]],"cupra-tavascan":[["2026-12-22",4496],["2026-12-23",4496],["2026-12-24",4496],["2026-12-25",4496],["2026-12-26",4496]],"skoda-fabia":[["2026-12-22",2895],["2026-12-23",2895],["2026-12-24",2895],["2026-12-25",2895],["2026-12-26",2895]],"skoda-kamiq":[["2026-12-22",2409],["2026-12-23",2409],["2026-12-24",2409],["2026-12-25",2409],["2026-12-26",2409]],"skoda-karoq":[["2026-12-22",3030],["2026-12-23",3030],["2026-12-24",3030],["2026-12-25",3030],["2026-12-26",3030]],"skoda-octavia-combi":[["2026-12-22",3195],["2026-12-23",3195],["2026-12-24",3195],["2026-12-25",3195],["2026-12-26",3195]],"kia-picanto":[["2026-12-22",2790],["2026-12-23",2790],["2026-12-24",2790],["2026-12-25",2790],["2026-12-26",2790]],"kia-seltos":[["2026-12-22",3870],["2026-12-23",3870],["2026-12-24",3870],["2026-12-25",3870],["2026-12-26",3870]],"kia-ev4":[["2026-12-22",6270],["2026-12-23",6270],["2026-12-24",6270],["2026-12-25",6270],["2026-12-26",6270]],"kia-ev5":[["2026-12-22",6570],["2026-12-23",6570],["2026-12-24",6570],["2026-12-25",6570],["2026-12-26",6570]],"kia-sorento":[["2026-12-22",7920],["2026-12-23",7920],["2026-12-24",7920],["2026-12-25",7920],["2026-12-26",7920]],"mercedes-benz-gla":[["2026-12-22",5579],["2026-12-23",5579],["2026-12-24",5579],["2026-12-25",5579],["2026-12-26",5579]],"mercedes-benz-cla":[["2026-12-22",6079],["2026-12-23",6079],["2026-12-24",6079],["2026-12-25",6079],["2026-12-26",6079]],"mercedes-benz-cla-shooting-brake":[["2026-12-22",6079],["2026-12-23",6079],["2026-12-24",6079],["2026-12-25",6079],["2026-12-26",6079]],"mercedes-benz-glb":[["2026-12-22",6079],["2026-12-23",6079],["2026-12-24",6079],["2026-12-25",6079],["2026-12-26",6079]],"mercedes-benz-glc":[["2026-12-22",8079],["2026-12-23",8079],["2026-12-24",8079],["2026-12-25",8079],["2026-12-26",8079]],"mercedes-benz-e-klass":[["2026-12-22",8079],["2026-12-23",8079],["2026-12-24",8079],["2026-12-25",8079],["2026-12-26",8079]],"volvo-ec40":[["2026-12-22",5295],["2026-12-23",5295],["2026-12-24",5295],["2026-12-25",5295],["2026-12-26",5295]],"volvo-v60":[["2026-12-22",7595],["2026-12-23",7595],["2026-12-24",7595],["2026-12-25",7595],["2026-12-26",7595]],"seat-ibiza":[["2026-12-22",2973],["2026-12-23",2973],["2026-12-24",2973],["2026-12-25",2973],["2026-12-26",2973]],"bmw-ix2":[["2026-12-22",6967],["2026-12-23",6967],["2026-12-24",6967],["2026-12-25",6967],["2026-12-26",6967]],"hyundai-bayon":[["2026-12-22",2683],["2026-12-23",2683],["2026-12-24",2683],["2026-12-25",2683],["2026-12-26",2683]],"toyota-bz4x-touring":[["2026-12-22",6295],["2026-12-23",6295],["2026-12-24",6295],["2026-12-25",6295],["2026-12-26",6295]],"toyota-corolla":[["2026-12-22",3995],["2026-12-23",3995],["2026-12-24",3995],["2026-12-25",3995],["2026-12-26",3995]],"nissan-micra":[["2026-12-22",3895],["2026-12-23",3895],["2026-12-24",3895],["2026-12-25",3895],["2026-12-26",3895]],"renault-5-e-tech":[["2026-12-22",3277],["2026-12-23",3490],["2026-12-24",3490],["2026-12-25",3490],["2026-12-26",3490]],"dacia-sandero":[["2026-12-22",1977],["2026-12-23",1977],["2026-12-24",1977],["2026-12-25",1977],["2026-12-26",1977]],"peugeot-5008":[["2026-12-22",3299],["2026-12-23",3299],["2026-12-24",3299],["2026-12-25",3299],["2026-12-26",3299]],"peugeot-e-2008":[["2026-12-22",3899],["2026-12-23",3899],["2026-12-24",3899],["2026-12-25",3899],["2026-12-26",3899]],"mg-mg4":[["2026-12-22",2995],["2026-12-23",2995],["2026-12-24",2995],["2026-12-25",2995],["2026-12-26",2995]],"bmw-ix1":[["2026-12-22",6067],["2026-12-23",5787],["2026-12-24",5787],["2026-12-25",5787],["2026-12-26",5787]],"bmw-ix3":[["2026-12-22",9267],["2026-12-23",9267],["2026-12-24",9267],["2026-12-25",9267],["2026-12-26",9267]],"dacia-bigster":[["2026-12-22",5477],["2026-12-23",5477],["2026-12-24",5477],["2026-12-25",5477],["2026-12-26",5477]],"dacia-duster":[["2026-12-22",3077],["2026-12-23",3077],["2026-12-24",3077],["2026-12-25",3077],["2026-12-26",3077]],"dacia-jogger":[["2026-12-22",2877],["2026-12-23",2877],["2026-12-24",2877],["2026-12-25",2877],["2026-12-26",2877]],"ford-capri":[["2026-12-22",5083],["2026-12-23",5083],["2026-12-24",5083],["2026-12-25",5083],["2026-12-26",5083]],"ford-explorer":[["2026-12-22",4429],["2026-12-23",4995],["2026-12-24",4995],["2026-12-25",4995],["2026-12-26",4995]],"ford-kuga":[["2026-12-22",4383],["2026-12-23",4383],["2026-12-24",4383],["2026-12-25",4383],["2026-12-26",4383]],"ford-mustang-mach-e":[["2026-12-22",6083],["2026-12-23",6083],["2026-12-24",6083],["2026-12-25",6083],["2026-12-26",6083]],"ford-puma-gen-e":[["2026-12-22",3495],["2026-12-23",3495],["2026-12-24",3495],["2026-12-25",3495],["2026-12-26",3495]],"honda-hr-v":[["2026-12-22",3082],["2026-12-23",3082],["2026-12-24",3082],["2026-12-25",3082],["2026-12-26",3082]],"honda-zr-v":[["2026-12-22",4582],["2026-12-23",4582],["2026-12-24",4582],["2026-12-25",4582],["2026-12-26",4582]],"hyundai-ioniq-3":[["2026-12-22",3483],["2026-12-23",3483],["2026-12-24",3483],["2026-12-25",3483],["2026-12-26",3483]],"hyundai-ioniq-5":[["2026-12-22",4582],["2026-12-23",4582],["2026-12-24",4582],["2026-12-25",4582],["2026-12-26",4582]],"hyundai-ioniq-9":[["2026-12-22",6883],["2026-12-23",6883],["2026-12-24",6883],["2026-12-25",6883],["2026-12-26",6883]],"hyundai-santa-fe":[["2026-12-22",5883],["2026-12-23",5883],["2026-12-24",5883],["2026-12-25",5883],["2026-12-26",5883]],"kia-ev6":[["2026-12-22",9682],["2026-12-23",9682],["2026-12-24",9682],["2026-12-25",9682],["2026-12-26",9682]],"kia-k4":[["2026-12-22",3682],["2026-12-23",3682],["2026-12-24",3682],["2026-12-25",3682],["2026-12-26",3682]],"kia-niro":[["2026-12-22",4982],["2026-12-23",4982],["2026-12-24",4982],["2026-12-25",4982],["2026-12-26",4982]],"mg-s5":[["2026-12-22",4295],["2026-12-23",4295],["2026-12-24",4295],["2026-12-25",4295],["2026-12-26",4295]],"mg-s6":[["2026-12-22",6995],["2026-12-23",6995],["2026-12-24",6995],["2026-12-25",6995],["2026-12-26",6995]],"mercedes-benz-a-klass":[["2026-12-22",5079],["2026-12-23",5079],["2026-12-24",5079],["2026-12-25",5079],["2026-12-26",5079]],"nissan-ariya":[["2026-12-22",6603],["2026-12-23",6603],["2026-12-24",6603],["2026-12-25",6603],["2026-12-26",6603]],"nissan-leaf":[["2026-12-22",4082],["2026-12-23",4082],["2026-12-24",4082],["2026-12-25",4082],["2026-12-26",4082]],"nissan-x-trail":[["2026-12-22",4075],["2026-12-23",4075],["2026-12-24",4075],["2026-12-25",4075],["2026-12-26",4075]],"renault-4-e-tech":[["2026-12-22",3390],["2026-12-23",3477],["2026-12-24",3477],["2026-12-25",3477],["2026-12-26",3477]],"renault-captur":[["2026-12-22",4477],["2026-12-23",4477],["2026-12-24",4490],["2026-12-25",4490],["2026-12-26",4490]],"renault-clio":[["2026-12-22",3077],["2026-12-23",3077],["2026-12-24",3077],["2026-12-25",3077],["2026-12-26",3077]],"renault-rafale":[["2026-12-22",7777],["2026-12-23",7777],["2026-12-24",7777],["2026-12-25",7777],["2026-12-26",7777]],"subaru-e-outback":[["2026-12-22",8495],["2026-12-23",8495],["2026-12-24",8495],["2026-12-25",8495],["2026-12-26",8495]],"alpine-a290":[["2026-12-22",4687],["2026-12-23",4687],["2026-12-24",4687],["2026-12-25",4687],["2026-12-26",4687]],"audi-a2-e-tron":[["2026-12-22",4695],["2026-12-23",4695],["2026-12-24",4695],["2026-12-25",4695],["2026-12-26",4695]],"audi-a6":[["2026-12-22",6995],["2026-12-23",6995],["2026-12-24",6995],["2026-12-25",6995],["2026-12-26",6995]],"audi-a6-e-tron":[["2026-12-22",8295],["2026-12-23",8295],["2026-12-24",8295],["2026-12-25",8295],["2026-12-26",8295]],"audi-q3":[["2026-12-22",4895],["2026-12-23",4895],["2026-12-24",4895],["2026-12-25",4895],["2026-12-26",4895]],"audi-q5":[["2026-12-22",7812],["2026-12-23",7812],["2026-12-24",7812],["2026-12-25",7812],["2026-12-26",7812]],"audi-q8":[["2026-12-22",7995],["2026-12-23",7995],["2026-12-24",7995],["2026-12-25",7995],["2026-12-26",7995]],"bmw-x1":[["2026-12-22",6467],["2026-12-23",6467],["2026-12-24",6467],["2026-12-25",6467],["2026-12-26",6467]],"bmw-x3":[["2026-12-22",8367],["2026-12-23",8367],["2026-12-24",8367],["2026-12-25",8367],["2026-12-26",8367]],"bmw-ix":[["2026-12-22",12367],["2026-12-23",12367],["2026-12-24",12367],["2026-12-25",12367],["2026-12-26",12367]],"byd-seal-u":[["2026-12-22",4190],["2026-12-23",4190],["2026-12-24",4190],["2026-12-25",4190],["2026-12-26",4190]],"citroen-c3-aircross":[["2026-12-22",2999],["2026-12-23",2999],["2026-12-24",2999],["2026-12-25",2999],["2026-12-26",2999]],"citroen-c4":[["2026-12-22",2877],["2026-12-23",2877],["2026-12-24",2877],["2026-12-25",2877],["2026-12-26",2877]],"citroen-c5-aircross":[["2026-12-22",3077],["2026-12-23",3077],["2026-12-24",3077],["2026-12-25",3077],["2026-12-26",3077]],"citroen-e-c3":[["2026-12-22",3477],["2026-12-23",3477],["2026-12-24",3477],["2026-12-25",3477],["2026-12-26",3477]],"ds-7":[["2026-12-22",2799],["2026-12-23",2799],["2026-12-24",2799],["2026-12-25",2799],["2026-12-26",2799]],"honda-jazz":[["2026-12-22",3397],["2026-12-23",3397],["2026-12-24",3397],["2026-12-25",3397],["2026-12-26",3397]],"leapmotor-b05":[["2026-12-22",4899],["2026-12-23",4899],["2026-12-24",4899],["2026-12-25",4899],["2026-12-26",4899]],"leapmotor-b10":[["2026-12-22",3999],["2026-12-23",3999],["2026-12-24",3999],["2026-12-25",3999],["2026-12-26",3999]],"leapmotor-c10":[["2026-12-22",4799],["2026-12-23",4799],["2026-12-24",4799],["2026-12-25",4799],["2026-12-26",4799]],"leapmotor-t03":[["2026-12-22",3199],["2026-12-23",3199],["2026-12-24",3199],["2026-12-25",3199],["2026-12-26",3199]],"lynk-co-01":[["2026-12-22",4195],["2026-12-23",4195],["2026-12-24",4195],["2026-12-25",4195],["2026-12-26",4195]],"lynk-co-08":[["2026-12-22",5995],["2026-12-23",5995],["2026-12-24",5995],["2026-12-25",5995],["2026-12-26",5995]],"mini-aceman":[["2026-12-22",4767],["2026-12-23",4767],["2026-12-24",4767],["2026-12-25",4767],["2026-12-26",4767]],"mini-cooper":[["2026-12-22",3067],["2026-12-23",3067],["2026-12-24",3067],["2026-12-25",3067],["2026-12-26",3067]],"mini-countryman":[["2026-12-22",3867],["2026-12-23",3867],["2026-12-24",3867],["2026-12-25",3867],["2026-12-26",3867]],"mazda-cx-60":[["2026-12-22",5695],["2026-12-23",5695],["2026-12-24",5695],["2026-12-25",5695],["2026-12-26",5695]],"mercedes-benz-cle":[["2026-12-22",11637],["2026-12-23",11637],["2026-12-24",11637],["2026-12-25",11637],["2026-12-26",11637]],"mercedes-benz-eqe":[["2026-12-22",6779],["2026-12-23",6779],["2026-12-24",6779],["2026-12-25",6779],["2026-12-26",6779]],"mitsubishi-outlander":[["2026-12-22",3977],["2026-12-23",3977],["2026-12-24",3977],["2026-12-25",3977],["2026-12-26",3977]],"opel-astra":[["2026-12-22",4894],["2026-12-23",4894],["2026-12-24",4894],["2026-12-25",4894],["2026-12-26",4894]],"opel-frontera":[["2026-12-22",2899],["2026-12-23",2899],["2026-12-24",2899],["2026-12-25",2899],["2026-12-26",2899]],"opel-grandland":[["2026-12-22",4394],["2026-12-23",4394],["2026-12-24",4394],["2026-12-25",4394],["2026-12-26",4394]],"opel-mokka":[["2026-12-22",3299],["2026-12-23",3299],["2026-12-24",3299],["2026-12-25",3299],["2026-12-26",3299]],"opel-zafira":[["2026-12-22",3799],["2026-12-23",3799],["2026-12-24",3799],["2026-12-25",3799],["2026-12-26",3799]],"peugeot-408":[["2026-12-22",3299],["2026-12-23",3299],["2026-12-24",3299],["2026-12-25",3299],["2026-12-26",3299]],"renault-scenic-e-tech":[["2026-12-22",4077],["2026-12-23",4077],["2026-12-24",4077],["2026-12-25",4077],["2026-12-26",4077]],"seat-arona":[["2026-12-22",3623],["2026-12-23",3623],["2026-12-24",3623],["2026-12-25",3623],["2026-12-26",3623]],"subaru-uncharted":[["2026-12-22",5995],["2026-12-23",5995],["2026-12-24",5995],["2026-12-25",5995],["2026-12-26",5995]],"suzuki-swift":[["2026-12-22",2795],["2026-12-23",2795],["2026-12-24",2795],["2026-12-25",2795],["2026-12-26",2795]],"suzuki-vitara":[["2026-12-22",4695],["2026-12-23",4695],["2026-12-24",4695],["2026-12-25",4695],["2026-12-26",4695]],"suzuki-e-vitara":[["2026-12-22",5495],["2026-12-23",5495],["2026-12-24",5495],["2026-12-25",5495],["2026-12-26",5495]],"xpeng-g6":[["2026-12-22",5995],["2026-12-23",5995],["2026-12-24",5995],["2026-12-25",5995],["2026-12-26",5995]],"xpeng-l03":[["2026-12-22",4995],["2026-12-23",4995],["2026-12-24",4995],["2026-12-25",4995],["2026-12-26",4995]],"byd-atto-2":[["2026-12-22",3490],["2026-12-23",3490],["2026-12-24",3490],["2026-12-25",3490],["2026-12-26",3490]],"polestar-2":[["2026-12-22",5495],["2026-12-23",5495],["2026-12-24",5495],["2026-12-25",5495],["2026-12-26",5495]],"toyota-c-hr-plus":[["2026-12-22",5795],["2026-12-23",5795],["2026-12-24",5795],["2026-12-25",5795],["2026-12-26",5795]],"byd-sealion-7":[["2026-12-22",5990],["2026-12-23",5990],["2026-12-24",5990],["2026-12-25",5990],["2026-12-26",5990]],"dacia-striker":[["2026-12-22",4077],["2026-12-23",4077],["2026-12-24",4077],["2026-12-25",4077],["2026-12-26",4077]],"smart-5":[["2026-12-22",11076],["2026-12-23",11076],["2026-12-24",11076],["2026-12-25",11076],["2026-12-26",11076]],"bmw-i3":[["2026-12-22",9569],["2026-12-23",9569],["2026-12-24",9569],["2026-12-25",9569],["2026-12-26",9569]],"mercedes-benz-c-klass":[["2026-12-22",7079],["2026-12-23",7079],["2026-12-24",7079],["2026-12-25",7079],["2026-12-26",7079]],"citroen-spacetourer":[["2026-12-22",4999],["2026-12-23",4999],["2026-12-24",4999],["2026-12-25",4999],["2026-12-26",4999]],"honda-civic":[["2026-12-22",5082],["2026-12-23",5082],["2026-12-24",5082],["2026-12-25",5082],["2026-12-26",5082]],"mercedes-benz-sl":[["2026-12-22",25623],["2026-12-23",25623],["2026-12-24",25623],["2026-12-25",25623],["2026-12-26",25623]],"mercedes-benz-g-klass":[["2026-12-22",23525],["2026-12-23",23525],["2026-12-24",23525],["2026-12-25",23525],["2026-12-26",23525]],"mini-cabrio":[["2026-12-22",4267],["2026-12-23",4267],["2026-12-24",4267],["2026-12-25",4267],["2026-12-26",4267]],"mitsubishi-colt":[["2026-12-22",2999],["2026-12-23",2999],["2026-12-24",2999],["2026-12-25",2999],["2026-12-26",2999]],"peugeot-traveller":[["2026-12-22",5499],["2026-12-23",5499],["2026-12-24",5499],["2026-12-25",5499],["2026-12-26",5499]],"polestar-3":[["2026-12-22",10266],["2026-12-23",10266],["2026-12-24",10266],["2026-12-25",10266],["2026-12-26",10266]],"renault-megane-e-tech":[["2026-12-22",4677],["2026-12-23",4677],["2026-12-24",4677],["2026-12-25",4677],["2026-12-26",4677]],"seat-leon-sportstourer":[["2026-12-22",3073],["2026-12-23",3073],["2026-12-24",3073],["2026-12-25",3073],["2026-12-26",3073]],"skoda-octavia":[["2026-12-22",3030],["2026-12-23",3030],["2026-12-24",3030],["2026-12-25",3030],["2026-12-26",3030]],"subaru-solterra":[["2026-12-22",7195],["2026-12-23",7195],["2026-12-24",7195],["2026-12-25",7195],["2026-12-26",7195]],"volkswagen-caddy":[["2026-12-22",4509],["2026-12-23",4509],["2026-12-24",4509],["2026-12-25",4509],["2026-12-26",4509]],"lynk-co-02":[["2026-12-22",3895],["2026-12-23",3895],["2026-12-24",3895],["2026-12-25",3895],["2026-12-26",3895]],"mazda-cx-6e":[["2026-12-22",6695],["2026-12-23",6695],["2026-12-24",6695],["2026-12-25",6695],["2026-12-26",6695]],"suzuki-s-cross":[["2026-12-22",3995],["2026-12-23",3995],["2026-12-24",3995],["2026-12-25",3995],["2026-12-26",3995]]};

;
// Säljarnas telefon och e-post – som de själva visar i sina annonser. Byggs av verktyg/gen_kontakt.py.
const SALJARE = {"AB Norrbil":{"epost":"info@norrbil.se","tel":"017677500","visa":"0176-775 00"},"Aftén Bil CUPRA Nybil Upplands Väsby":{"epost":"salesseat@aftenbil.se","tel":"0812108040","visa":"08-121 080 40"},"Aftén Bil KIA Nybil Barkarby":{"epost":"saleskiaby@aftenbil.se","tel":"0851005200","visa":"08-510 052 00"},"Aftén Bil KIA Nybil Bromma":{"epost":"saleskiabr@aftenbil.se","tel":"0840068301","visa":"08-400 683 01"},"Aftén Bil KIA Nybil Upplands Väsby":{"epost":"saleskiauv@aftenbil.se","tel":"0851005200","visa":"08-510 052 00"},"Aftén Bil KIA Nybil Åkersberga":{"epost":"sales@aftenbil.se","tel":"0850119800","visa":"08-501 198 00"},"Aftén Bil VW Nybil Arlandastad":{"epost":"salesvwas@aftenbil.se","tel":"0840061201","visa":"08-400 612 01"},"Aftén Bil VW Nybil Åkersberga":{"epost":"salesvw@aftenbil.se","tel":"0850335145","visa":"08-503 351 45"},"Aros Auto AB":{"epost":"forsaljning.vasteras@arosauto.se","tel":"021306300","visa":"021-30 63 00"},"Atteviks Bil AB - Jönköping":{"epost":"forsaljning.jonkoping@atteviks.se","tel":"036348860","visa":"036-34 88 60"},"Atteviks Bil AB - Ljungby":{"epost":"anders.gustafsson@atteviks.se","tel":"037226770","visa":"0372-267 70"},"Atteviks Bil AB - Nässjö":{"epost":"jkpg@atteviks.se","tel":"0380556300","visa":"0380-55 63 00"},"Atteviks Bil AB - Växjö":{"epost":"lenny.wilsson@atteviks.se","tel":"0470753130","visa":"0470-75 31 30"},"Autowåx Bil AB":{"epost":"forsaljning@autowax.se","tel":"054217712","visa":"054-21 77 12"},"Bendt Bil AB":{"epost":"marcus.johansson@bendtbil.se","tel":"035104050","visa":"035-10 40 50"},"Berners Person & Transportbilar AB":{"epost":"begagnat.sundsvall@berners.se","tel":"060646400","visa":"060-64 64 00"},"Bilab Kungälv":{"epost":"forsaljning@bilab.se","tel":"030362000","visa":"0303-620 00"},"Bilbörsen i Linköping AB":{"epost":"olle.nilsson@bilborsen.com","tel":"013139096","visa":"013-13 90 96"},"Bildeve AB, Helsingborg":{"epost":"prospekt@bildeve.se","tel":"042172520","visa":"042-17 25 20"},"Bilia Eskilstuna - Toyota":{"epost":"tommy.widh@bilia.se","tel":"0104974330","visa":"010-497 43 30"},"Bilia Eskilstuna - Volvo":{"epost":"begbil.eskilstuna@bilia.se","tel":"0771400000","visa":"0771-40 00 00"},"Bilia Haga Norra - Volvo Nissan":{"epost":"leads@bilia.se","tel":"087347000","visa":"08-734 70 00"},"Bilia Haninge - Toyota":{"epost":"leads@bilia.se","tel":"0104974320","visa":"010-497 43 20"},"Bilia Haninge - Volvo":{"epost":"olof.reneby@bilia.se","tel":"0771400000","visa":"0771-40 00 00"},"Bilia Haninge Audi":{"epost":"audi.haninge.salj@bilia.se","tel":"0771400000","visa":"0771-40 00 00"},"Bilia Haninge Skoda":{"epost":"skoda.haninge.salj@bilia.se","tel":"0771400000","visa":"0771-40 00 00"},"Bilia Haninge Volkswagen":{"epost":"vw.haninge.salj@bilia.se","tel":"0771400000","visa":"0771-40 00 00"},"Bilia Jägersro - Volvo":{"epost":"biliakontakt.syd@bilia.se","tel":"0771400000","visa":"0771-40 00 00"},"Bilia Kungens Kurva - Toyota":{"epost":"bcmkungenskurva-saljare@bilia.se","tel":"0104974350","visa":"010-497 43 50"},"Bilia Kungälv - Volvo":{"epost":"jimmy.mossan@bilia.se","tel":"0771400000","visa":"0771-40 00 00"},"Bilia Köping - Volvo":{"epost":"leads@bilia.se","tel":"0771400000","visa":"0771-40 00 00"},"Bilia Lund - Toyota":{"epost":"tim.andersson@bilia.se","tel":"0104979900","visa":"010-497 99 00"},"Bilia Mölndal - BMW MINI":{"epost":"leads@bilia.se","tel":"0104978500","visa":"010-497 85 00"},"Bilia Nacka  - Toyota":{"epost":"toyotaleads@bilia.se","tel":"0104974360","visa":"010-497 43 60"},"Bilia Nacka - Volvo":{"epost":"leads@bilia.se","tel":"0771400000","visa":"0771-40 00 00"},"Bilia Nyköping Volkswagen":{"epost":"vw.nykoping.salj@bilia.se","tel":"0771400000","visa":"0771-40 00 00"},"Bilia Segeltorp - Volvo":{"epost":"leads@bilia.se","tel":"0771400000","visa":"0771-40 00 00"},"Bilia Södertälje - Volvo":{"epost":"leads@bilia.se","tel":"0771400000","visa":"0771-40 00 00"},"Bilia Trelleborg - Toyota":{"epost":"leads@bilia.se","tel":"0104979930","visa":"010-497 99 30"},"Bilia Trelleborg - Volvo":{"epost":"biliakontakt.syd@bilia.se","tel":"0104972200","visa":"010-497 22 00"},"Bilia Trollhättan - BMW MINI":{"epost":"leads@bilia.se","tel":"0104978800","visa":"010-497 88 00"},"Bilia Västerås - Volvo":{"epost":"begbil.vasteras@bilia.se","tel":"0771400000","visa":"0771-40 00 00"},"Bilkompani Kalmar":{"epost":"incoming@bilkompani.se","tel":"0480480010","visa":"0480-48 00 10"},"Bilkompani Karlskrona":{"epost":"incoming@bilkompani.se","tel":"0455309760","visa":"0455-30 97 60"},"Bilkompaniet AB Mora":{"epost":null,"tel":"025028870","visa":"0250-288 70"},"Bilkompaniet i Falun":{"epost":"leads.falun@bilkompaniet.se","tel":"023783100","visa":"023-78 31 00"},"Bilomatic Bil AB":{"epost":"mats@bilomatic.com","tel":"018120145","visa":"018-12 01 45"},"Bilteam Östhammar AB":{"epost":"janne.holmberg@bilteam.com","tel":"017310000","visa":"0173-100 00"},"Biltjänst Truvegatan Lidköping":{"epost":"info@biltjanst.se","tel":"051022266","visa":"0510-222 66"},"Biltrean Toyota Norrtälje nya bilar":{"epost":null,"tel":"0176700170","visa":"0176-70 01 70"},"Biltrean Toyota Åkersberga nya bilar":{"epost":null,"tel":"0854410360","visa":"08-544 103 60"},"Björkmans Bil Erikslund, i Västerås":{"epost":"bilavdelning-erikslund@bjorkmansbil.se","tel":"0214804941","visa":"021-480 49 41"},"Björkmans Bil Lindesberg":{"epost":"bilavdelning-lindesberg@bjorkmansbil.se","tel":"0581778810","visa":"0581-77 88 10"},"Björkmans Bil Ludvika":{"epost":"bilavdelning-ludvika@bjorkmansbil.se","tel":"0240571110","visa":"0240-57 11 10"},"Björkmans Bil Örebro":{"epost":"bilavdelning-orebro@bjorkmansbil.se","tel":"0197004010","visa":"019-700 40 10"},"Bråviken Bil AB":{"epost":"bil@bravikenbil.se","tel":"0114020110","visa":"011-402 01 10"},"Börjessons Bil i Alingsås":{"epost":null,"tel":"032278910","visa":"0322-789 10"},"Börjessons Bil i Helsingborg":{"epost":null,"tel":"0426105500","visa":"042-610 55 00"},"Börjessons Bil i Ängelholm AB":{"epost":"info@borjessonsbil.se","tel":"0431458500","visa":"0431-45 85 00"},"Börjessons Karlshamn":{"epost":"jens.hakansson@borjessonsbil.se","tel":"0454388000","visa":"0454-38 80 00"},"Börjessons Karlskrona":{"epost":"jens.hakansson@borjessonsbil.se","tel":"0455388000","visa":"0455-38 80 00"},"CUPRA Haninge Bilia":{"epost":"leads@bilia.se","tel":"0771400000","visa":"0771-40 00 00"},"CUPRA Nacka Bilia":{"epost":"cupra.nacka.salj@bilia.se","tel":"0771400000","visa":"0771-40 00 00"},"CUPRA Norrköping Bilia":{"epost":"leads@bilia.se","tel":"0771400000","visa":"0771-40 00 00"},"Dahlbacka Bil AB":{"epost":"glenn@dahlbacka.se","tel":"0855661650","visa":"08-556 616 50"},"Dala Bilgalleri AB":{"epost":"saljare@dalabilgalleri.se","tel":"0243204550","visa":"0243-20 45 50"},"Deluxe Bil AB":{"epost":"info@deluxebil.se","tel":"0340205700","visa":"0340-20 57 00"},"Din Bil / Audi Danderyd":{"epost":"nathalie.gardi@dinbil.se","tel":"0850333610","visa":"08-503 336 10"},"Din Bil / Audi Gävle":{"epost":"intresse.audi.gavle@dinbil.se","tel":"026657133","visa":"026-65 71 33"},"Din Bil / Audi Göteborg":{"epost":"info@audigoteborg.se","tel":"0317501400","visa":"031-750 14 00"},"Din Bil / Audi Hammarby":{"epost":"deni.beslic@audistockholm.se","tel":"0850333601","visa":"08-503 336 01"},"Din Bil / Audi Hammarby - Begagnade bilar":{"epost":"begagnat.hammarby@audistockholm.se","tel":"0850333242","visa":"08-503 332 42"},"Din Bil / Audi Helsingborg":{"epost":"philip.grahn@audihelsingborg.se","tel":"042170000","visa":"042-17 00 00"},"Din Bil / Audi Hudiksvall":{"epost":"intresse.hudiksvall@dinbil.se","tel":"0650547200","visa":"0650-54 72 00"},"Din Bil / Audi Kista":{"epost":"niklas.persson@audistockholm.se","tel":"0850333618","visa":"08-503 336 18"},"Din Bil / Audi Smista":{"epost":"patrick.jakobsson@audistockholm.se","tel":"0812081290","visa":"08-120 812 90"},"Din Bil / Audi Södertälje":{"epost":"katarina.patz@audisodertalje.se","tel":"0855377905","visa":"08-553 779 05"},"Din Bil / CUPRA Falun":{"epost":"pierre.bergh@dinbil.se","tel":"023792500","visa":"023-79 25 00"},"Din Bil / CUPRA Lund":{"epost":"cupraseat.syd@dinbil.se","tel":"0462715590","visa":"046-271 55 90"},"Din Bil / CUPRA Malmö":{"epost":"cupra.malmo@dinbil.se","tel":"040380280","visa":"040-38 02 80"},"Din Bil / Skoda Bredden":{"epost":"johan.gehlin@skodastockholm.se","tel":"0840899300","visa":"08-408 993 00"},"Din Bil / Skoda Bredden - Begagnade":{"epost":"infracity.skoda.wayke@dinbil.se","tel":"0840899310","visa":"08-408 993 10"},"Din Bil / Skoda Bromma":{"epost":"dbst.bmbrommaskodasalj@dinbil.se","tel":"0850333933","visa":"08-503 339 33"},"Din Bil / Skoda Bäckebol":{"epost":"dbgb.bmskodabackebol@dinbil.se","tel":"0317501782","visa":"031-750 17 82"},"Din Bil / Skoda Eklanda":{"epost":"tim.hakansson@skodagoteborg.se","tel":"0317501700","visa":"031-750 17 00"},"Din Bil / Skoda Sätra":{"epost":"hampus.hjarner@skodastockholm.se","tel":"0850333901","visa":"08-503 339 01"},"Din Bil / Skoda Täby":{"epost":"henrik.nordstrom@skodastockholm.se","tel":"0850333927","visa":"08-503 339 27"},"Din Bil / Volkswagen Backa":{"epost":"bilforsaljning.arod@dinbil.se","tel":"0313501810","visa":"031-350 18 10"},"Din Bil / Volkswagen Bredden - Begagnade bilar":{"epost":"vwbredden@dinbil.se","tel":"0850333801","visa":"08-503 338 01"},"Din Bil / Volkswagen Gävle":{"epost":"intresse.gavle@dinbil.se","tel":"026657159","visa":"026-65 71 59"},"Din Bil / Volkswagen Hammarby":{"epost":"bilforsaljning.hammarby@vwstockholm.se","tel":"0850333210","visa":"08-503 332 10"},"Din Bil / Volkswagen Kista":{"epost":"intresseanm.web@vwstockholm.se","tel":"0850333212","visa":"08-503 332 12"},"Din Bil / Volkswagen Sisjön":{"epost":"fredrik.rafstedt@dinbil.se","tel":"0317501751","visa":"031-750 17 51"},"Din Bil / Volkswagen Smista":{"epost":"petter.englund@dinbil.se","tel":"0850333830","visa":"08-503 338 30"},"Din Bil / Volkswagen Trelleborg":{"epost":"tomas.lindbro@dinbil.se","tel":"041015650","visa":"0410-156 50"},"Din Bil / Volkswagen Täby":{"epost":"nyapb.taby@vwstockholm.se","tel":"0850333230","visa":"08-503 332 30"},"ER Bil AB, Nässjö":{"epost":"kjell@erbil.se","tel":"038018900","visa":"0380-189 00"},"Eksjö Bilaffär AB":{"epost":"info@eksjobilaffar.se","tel":"038115200","visa":"0381-152 00"},"Erlings Bil i Kungälv AB":{"epost":"daniel@odeliusbil.se","tel":"0303245770","visa":"0303-24 57 70"},"Europeiska Motor - Rissne":{"epost":"martin.blaha@europeiskamotor.se","tel":"0858562040","visa":"08-585 620 40"},"Finnvedens Bil Linköping":{"epost":"bilfors.linkoping@rejmes.se","tel":"013203500","visa":"013-20 35 00"},"Finnvedens Bil Norrköping":{"epost":"bilfors.norrkoping@rejmes.se","tel":"011219000","visa":"011-21 90 00"},"Finnvedens Bil Peugeot & Begagnatcenter":{"epost":"begcenter.varnamo@finnvedensbil.se","tel":"037042500","visa":"0370-425 00"},"Finnvedens Bil Värnamo Kapellgatan":{"epost":"begcenter.varnamo@finnvedensbil.se","tel":"037042555","visa":"0370-425 55"},"Finnvedens Bil Örebro":{"epost":"bilfors.orebro@rejmes.se","tel":"019301700","visa":"019-30 17 00"},"Frontbilar AB":{"epost":"info@frontbilar.se","tel":"031577400","visa":"031-57 74 00"},"Förenade Bil i Göteborg AB":{"epost":"kia@forenadebil.com","tel":"0317973510","visa":"031-797 35 10"},"Förenade Bil i Helsingborg":{"epost":"bilforsaljningen.helsingborg@forenadebil.se","tel":"042329700","visa":"042-32 97 00"},"Förenade Bil i Kristianstad":{"epost":"bilforsaljningen.kristianstad@forenadebil.se","tel":"0446203100","visa":"044-620 31 00"},"Förenade Bil i Lund":{"epost":"bilforsaljningen.lund@forenadebil.se","tel":"046311550","visa":"046-31 15 50"},"Förenade Bil i Malmö":{"epost":"bilforsaljningen.malmo@forenadebil.se","tel":"040243750","visa":"040-24 37 50"},"Förenade Bil i Ängelholm":{"epost":"bilforsaljningen.angelholm@forenadebil.se","tel":"0431415730","visa":"0431-41 57 30"},"Grahns Bilar AB":{"epost":"thomas.andersson@grahnsbilar.se","tel":"014018095","visa":"0140-180 95"},"Hedin Automotive Akalla":{"epost":"forsaljning.akalla@hedinautomotive.se","tel":"0850569200","visa":"08-505 692 00"},"Hedin Automotive Akalla Väst":{"epost":"info.akallavast@hedinautomotive.se","tel":"0101717870","visa":"010-171 78 70"},"Hedin Automotive Alingsås":{"epost":"info.alingsas@hedinautomotive.se","tel":"0322670905","visa":"0322-67 09 05"},"Hedin Automotive Alingsås Öst":{"epost":"info.bvhalingsas@hedinautomotive.se","tel":"0322653210","visa":"0322-65 32 10"},"Hedin Automotive Alingsås|Dacia":{"epost":"info.alingsas@hedinautomotive.se","tel":"0322670905","visa":"0322-67 09 05"},"Hedin Automotive Alingsås|Ford":{"epost":"info.fordalingsas@hedinautomotive.se","tel":"0322647910","visa":"0322-64 79 10"},"Hedin Automotive Alingsås|Kia":{"epost":"info.bvhalingsas@hedinautomotive.se","tel":"0322653210","visa":"0322-65 32 10"},"Hedin Automotive Alingsås|MG":{"epost":"info.fordalingsas@hedinautomotive.se","tel":"0322647910","visa":"0322-64 79 10"},"Hedin Automotive Alingsås|Mercedes-Benz":{"epost":"info.alingsas@hedinautomotive.se","tel":"0322670905","visa":"0322-67 09 05"},"Hedin Automotive Alingsås|Nissan":{"epost":"info.bvhalingsas@hedinautomotive.se","tel":"0322653210","visa":"0322-65 32 10"},"Hedin Automotive Alingsås|Renault":{"epost":"info.alingsas@hedinautomotive.se","tel":"0322670905","visa":"0322-67 09 05"},"Hedin Automotive Borås":{"epost":"daniel.kjellberg@hedinbil.se","tel":"033447521","visa":"033-44 75 21"},"Hedin Automotive Borås|BYD":{"epost":"info.boras@hedinautomotive.se","tel":"033447521","visa":"033-44 75 21"},"Hedin Automotive Borås|Dacia":{"epost":"info.boras@hedinautomotive.se","tel":"033447521","visa":"033-44 75 21"},"Hedin Automotive Borås|Kia":{"epost":"info.boras@hedinautomotive.se","tel":"033447521","visa":"033-44 75 21"},"Hedin Automotive Borås|MG":{"epost":"info.boras@hedinautomotive.se","tel":"033447521","visa":"033-44 75 21"},"Hedin Automotive Borås|Nissan":{"epost":"info.boras@hedinautomotive.se","tel":"033447521","visa":"033-44 75 21"},"Hedin Automotive Borås|Renault":{"epost":"info.boras@hedinautomotive.se","tel":"033447521","visa":"033-44 75 21"},"Hedin Automotive Bromma|BMW":{"epost":"begagnat.bromma@hedinautomotive.se","tel":"0858893610","visa":"08-588 936 10"},"Hedin Automotive Bromma|Ford":{"epost":"info.fordbromma@hedinautomotive.se","tel":"0858638410","visa":"08-586 384 10"},"Hedin Automotive Danderyd|BMW":{"epost":"bmw.danderyd@hedinautomotive.se","tel":"084465860","visa":"08-446 58 60"},"Hedin Automotive Danderyd|Hyundai":{"epost":"info.hedinbildanderyd@hedinautomotive.se","tel":"0852270410","visa":"08-522 704 10"},"Hedin Automotive Danderyd|Kia":{"epost":"forsaljning.danderyd.kia@hedinautomotive.se","tel":"0840931105","visa":"08-409 311 05"},"Hedin Automotive Danderyd|MINI":{"epost":"mini.danderyd@hedinautomotive.se","tel":"087353960","visa":"08-735 39 60"},"Hedin Automotive Enköping|Ford":{"epost":"bilforsaljning.fordenkoping@hedinautomotive.se","tel":"0171100050","visa":"0171-10 00 50"},"Hedin Automotive Eskilstuna":{"epost":"info.hedineskilstuna@hedinautomotive.se","tel":"016166065","visa":"016-16 60 65"},"Hedin Automotive Eskilstuna|Ford":{"epost":null,"tel":"016166065","visa":"016-16 60 65"},"Hedin Automotive Eskilstuna|MG":{"epost":null,"tel":"016166065","visa":"016-16 60 65"},"Hedin Automotive Ford Bromma":{"epost":"info.fordbromma@hedinautomotive.se","tel":"0858638410","visa":"08-586 384 10"},"Hedin Automotive Ford Enköping":{"epost":"bilforsaljning.fordenkoping@hedinautomotive.se","tel":"0171100050","visa":"0171-10 00 50"},"Hedin Automotive Ford Haninge":{"epost":"salj.fordhaninge@hedinautomotive.se","tel":"0812866110","visa":"08-128 661 10"},"Hedin Automotive Ford Karlshamn":{"epost":"info.fordkarlshamn@hedinautomotive.se","tel":"0454200100","visa":"0454-20 01 00"},"Hedin Automotive Ford Nacka":{"epost":"bilforsaljning.fordnacka@hedinautomotive.se","tel":"0812959000","visa":"08-129 590 00"},"Hedin Automotive Ford Södertälje":{"epost":"info.fordsodertalje@hedinautomotive.se","tel":"0855020510","visa":"08-550 205 10"},"Hedin Automotive Gävle|BMW":{"epost":"gavle@hedinautomotive.se","tel":"0264213110","visa":"026-421 31 10"},"Hedin Automotive Halmstad Bilvaruhuset":{"epost":"info.bilvaruhuset.halmstad@hedinautomotive.se","tel":"0352609410","visa":"035-260 94 10"},"Hedin Automotive Halmstad|Dacia":{"epost":"info.bilvaruhuset.halmstad@hedinautomotive.se","tel":"0352609400","visa":"035-260 94 00"},"Hedin Automotive Halmstad|Ford":{"epost":"info.fordhalmstad@hedinautomotive.se","tel":"0352400360","visa":"035-240 03 60"},"Hedin Automotive Halmstad|Kia":{"epost":"info.kia.byd.halmstad@hedinautomotive.se","tel":"035144215","visa":"035-14 42 15"},"Hedin Automotive Halmstad|MG":{"epost":"info.bilvaruhuset.halmstad@hedinautomotive.se","tel":"0352609400","visa":"035-260 94 00"},"Hedin Automotive Halmstad|Mercedes-Benz":{"epost":"mb.halmstad@hedinautomotive.se","tel":"035176120","visa":"035-17 61 20"},"Hedin Automotive Halmstad|Nissan":{"epost":"info.bilvaruhuset.halmstad@hedinautomotive.se","tel":"0352609400","visa":"035-260 94 00"},"Hedin Automotive Halmstad|Renault":{"epost":"info.bilvaruhuset.halmstad@hedinautomotive.se","tel":"0352609400","visa":"035-260 94 00"},"Hedin Automotive Helsingborg Östra":{"epost":"info.helsingborg@hedinautomotive.se","tel":"042166310","visa":"042-16 63 10"},"Hedin Automotive Helsingborg|BYD":{"epost":"info.helsingborg@hedinautomotive.se","tel":"042166310","visa":"042-16 63 10"},"Hedin Automotive Helsingborg|Dacia":{"epost":"info.helsingborg@hedinautomotive.se","tel":"042166310","visa":"042-16 63 10"},"Hedin Automotive Helsingborg|Kia":{"epost":"info.kia.helsingborg@hedinautomotive.se","tel":"042166310","visa":"042-16 63 10"},"Hedin Automotive Helsingborg|Nissan":{"epost":"info.helsingborg@hedinautomotive.se","tel":"042166310","visa":"042-16 63 10"},"Hedin Automotive Helsingborg|Renault":{"epost":"info.helsingborg@hedinautomotive.se","tel":"042166310","visa":"042-16 63 10"},"Hedin Automotive Hisings Kärra|Ford":{"epost":"tagene.info@hedinautomotive.se","tel":"0317517550","visa":"031-751 75 50"},"Hedin Automotive Hisings Kärra|Kia":{"epost":"forsaljning.kiatagene@hedinautomotive.se","tel":"0317181221","visa":"031-718 12 21"},"Hedin Automotive Hisings Kärra|MG":{"epost":"tagene.info@hedinautomotive.se","tel":"0317517550","visa":"031-751 75 50"},"Hedin Automotive Hisings Kärra|Mercedes-Benz":{"epost":null,"tel":"0317900520","visa":"031-790 05 20"},"Hedin Automotive Jönköping":{"epost":"info.jonkoping@hedinautomotive.se","tel":"036345340","visa":"036-34 53 40"},"Hedin Automotive Jönköping|BYD":{"epost":"info.jonkoping@hedinautomotive.se","tel":"036345340","visa":"036-34 53 40"},"Hedin Automotive Jönköping|Dacia":{"epost":"info.jonkoping@hedinautomotive.se","tel":"036345340","visa":"036-34 53 40"},"Hedin Automotive Jönköping|Kia":{"epost":"info.jonkoping@hedinautomotive.se","tel":"036345340","visa":"036-34 53 40"},"Hedin Automotive Jönköping|MG":{"epost":"info.jonkoping@hedinautomotive.se","tel":"036345340","visa":"036-34 53 40"},"Hedin Automotive Jönköping|Renault":{"epost":"info.jonkoping@hedinautomotive.se","tel":"036345340","visa":"036-34 53 40"},"Hedin Automotive KIA & BYD Halmstad":{"epost":"info.kia.byd.halmstad@hedinautomotive.se","tel":"035144200","visa":"035-14 42 00"},"Hedin Automotive KIA Danderyd":{"epost":"forsaljning.danderyd.kia@hedinautomotive.se","tel":"0840931100","visa":"08-409 311 00"},"Hedin Automotive KIA Helsingborg":{"epost":"info.kia.helsingborg@hedinautomotive.se","tel":"042166310","visa":"042-16 63 10"},"Hedin Automotive KIA Norrtälje":{"epost":"forsaljning.norrtalje.kia@hedinautomotive.se","tel":"017679772","visa":"0176-797 72"},"Hedin Automotive KIA Tagene":{"epost":"forsaljning.kiatagene@hedinautomotive.se","tel":"0317181221","visa":"031-718 12 21"},"Hedin Automotive KIA Trollhättan":{"epost":"kia.trollhattan@hedinautomotive.se","tel":"0520526421","visa":"0520-52 64 21"},"Hedin Automotive Karlshamn|Ford":{"epost":"info.fordkarlshamn@hedinautomotive.se","tel":"0454200110","visa":"0454-20 01 10"},"Hedin Automotive Kia Värnamo":{"epost":"salj.kia-varnamo@hedinautomotive.se","tel":"0370600810","visa":"0370-60 08 10"},"Hedin Automotive Kista|BMW":{"epost":"bmw.kista@hedinautomotive.se","tel":"087353920","visa":"08-735 39 20"},"Hedin Automotive Kista|BYD":{"epost":"forsaljning.akalla@hedinautomotive.se","tel":"0850569201","visa":"08-505 692 01"},"Hedin Automotive Kista|Dacia":{"epost":"forsaljning.akalla@hedinautomotive.se","tel":"0850569201","visa":"08-505 692 01"},"Hedin Automotive Kista|Ford":{"epost":"info.akallavast@hedinautomotive.se","tel":"0101717870","visa":"010-171 78 70"},"Hedin Automotive Kista|Honda":{"epost":"forsaljning.akalla@hedinautomotive.se","tel":"0850569201","visa":"08-505 692 01"},"Hedin Automotive Kista|Kia":{"epost":"forsaljning.akalla@hedinautomotive.se","tel":"0850569201","visa":"08-505 692 01"},"Hedin Automotive Kista|MG":{"epost":"forsaljning.akalla@hedinautomotive.se","tel":"0850569201","visa":"08-505 692 01"},"Hedin Automotive Kista|Nissan":{"epost":"forsaljning.akalla@hedinautomotive.se","tel":"0850569201","visa":"08-505 692 01"},"Hedin Automotive Kista|Renault":{"epost":"forsaljning.akalla@hedinautomotive.se","tel":"0850569201","visa":"08-505 692 01"},"Hedin Automotive Kristianstad|Dacia":{"epost":"bilforsaljning.kristianstad.bilvaruhuset@hedinautomotive.se","tel":"0447817708","visa":"044-781 77 08"},"Hedin Automotive Kristianstad|Ford":{"epost":"salj.fordkristianstad@hedinautomotive.se","tel":"0443000200","visa":"044-300 02 00"},"Hedin Automotive Kristianstad|Kia":{"epost":"bilforsaljning.kristianstad.bilvaruhuset@hedinautomotive.se","tel":"0447817708","visa":"044-781 77 08"},"Hedin Automotive Kristianstad|MG":{"epost":"bilforsaljning.kristianstad.bilvaruhuset@hedinautomotive.se","tel":"0447817708","visa":"044-781 77 08"},"Hedin Automotive Kristianstad|Mercedes-Benz":{"epost":"info.kristianstad@hedinautomotive.se","tel":"044246600","visa":"044-24 66 00"},"Hedin Automotive Kristianstad|Nissan":{"epost":"bilforsaljning.kristianstad.bilvaruhuset@hedinautomotive.se","tel":"0447817708","visa":"044-781 77 08"},"Hedin Automotive Kristianstad|Renault":{"epost":"bilforsaljning.kristianstad.bilvaruhuset@hedinautomotive.se","tel":"0447817708","visa":"044-781 77 08"},"Hedin Automotive Kristianstad|Subaru":{"epost":"bilforsaljning.kristianstad.bilvaruhuset@hedinautomotive.se","tel":"0447817708","visa":"044-781 77 08"},"Hedin Automotive Kungsbacka|Kia":{"epost":"info.kungsbacka@hedinautomotive.se","tel":"0300320220","visa":"0300-32 02 20"},"Hedin Automotive Kungsbacka|Mercedes-Benz":{"epost":"info.kungsbacka@hedinautomotive.se","tel":"0300320220","visa":"0300-32 02 20"},"Hedin Automotive Kungsbacka|Nissan":{"epost":"info.kungsbacka@hedinautomotive.se","tel":"0300320220","visa":"0300-32 02 20"},"Hedin Automotive Luleå|BMW":{"epost":"lulea@hedinautomotive.se","tel":"0920432605","visa":"0920-43 26 05"},"Hedin Automotive Lund":{"epost":"lund.info@hedinautomotive.se","tel":"0462882000","visa":"046-288 20 00"},"Hedin Automotive Lund|MG":{"epost":"lund.info@hedinautomotive.se","tel":"0462882010","visa":"046-288 20 10"},"Hedin Automotive Lund|Renault":{"epost":"info.lund@hedinautomotive.se","tel":"046235110","visa":"046-23 51 10"},"Hedin Automotive Lysekil|Kia":{"epost":"info.lysekil@hedinautomotive.se","tel":"0523460410","visa":"0523-46 04 10"},"Hedin Automotive Malmö|MG":{"epost":"info.malmo@hedinautomotive.se","tel":"0406601410","visa":"040-660 14 10"},"Hedin Automotive Malmö|Renault":{"epost":"salj.jagersro@hedinautomotive.se","tel":"0406711110","visa":"040-671 11 10"},"Hedin Automotive Mercedes-Benz Hisings-kärra":{"epost":"info.orrekulla@hedinautomotive.se","tel":"0317900520","visa":"031-790 05 20"},"Hedin Automotive Mercedes-Benz Sisjön":{"epost":"info.sisjon@hedinautomotive.se","tel":"0317900900","visa":"031-790 09 00"},"Hedin Automotive Mercedes-Benz Uddevalla":{"epost":"info.uddevalla@hedinautomotive.se","tel":"0522670700","visa":"0522-67 07 00"},"Hedin Automotive Mölndal Bilvaruhuset":{"epost":"info.bilvaruhuset@hedinautomotive.se","tel":"0317900420","visa":"031-790 04 20"},"Hedin Automotive Mölndal|BYD":{"epost":"info.bilvaruhuset@hedinautomotive.se","tel":"0317900420","visa":"031-790 04 20"},"Hedin Automotive Mölndal|Dacia":{"epost":"info.bilvaruhuset@hedinautomotive.se","tel":"0317900420","visa":"031-790 04 20"},"Hedin Automotive Mölndal|Ford":{"epost":"info.fordeklanda@hedinautomotive.se","tel":"0317517520","visa":"031-751 75 20"},"Hedin Automotive Mölndal|Honda":{"epost":"info.bilvaruhuset@hedinautomotive.se","tel":"0317900420","visa":"031-790 04 20"},"Hedin Automotive Mölndal|Hyundai":{"epost":"hyundai.eklanda@hedinautomotive.se","tel":"0313515600","visa":"031-351 56 00"},"Hedin Automotive Mölndal|Kia":{"epost":"info.bilvaruhuset@hedinautomotive.se","tel":"0317900420","visa":"031-790 04 20"},"Hedin Automotive Mölndal|MG":{"epost":"info.bilvaruhuset@hedinautomotive.se","tel":"0317900420","visa":"031-790 04 20"},"Hedin Automotive Mölndal|Mercedes-Benz":{"epost":"mb.molndal.sales@hedinautomotive.se","tel":"0317900200","visa":"031-790 02 00"},"Hedin Automotive Mölndal|Nissan":{"epost":"info.nissan@hedinautomotive.se","tel":"0317900140","visa":"031-790 01 40"},"Hedin Automotive Mölndal|Renault":{"epost":"info.bilvaruhuset@hedinautomotive.se","tel":"0317900420","visa":"031-790 04 20"},"Hedin Automotive Mölndal|Smart":{"epost":"mb.molndal.sales@hedinautomotive.se","tel":"0317900200","visa":"031-790 02 00"},"Hedin Automotive Nacka|Ford":{"epost":"bilforsaljning.fordnacka@hedinautomotive.se","tel":"0812959000","visa":"08-129 590 00"},"Hedin Automotive Nacka|Hyundai":{"epost":"bilforsaljning.nacka@hedinautomotive.se","tel":"0812959000","visa":"08-129 590 00"},"Hedin Automotive Nissan Mölndal":{"epost":"info.nissan@hedinautomotive.se","tel":"0317900140","visa":"031-790 01 40"},"Hedin Automotive Norrtälje|Kia":{"epost":"forsaljning.norrtalje.kia@hedinautomotive.se","tel":"017679772","visa":"0176-797 72"},"Hedin Automotive Segeltorp":{"epost":"info.segeltorp@hedinautomotive.se","tel":"0850569100","visa":"08-505 691 00"},"Hedin Automotive Segeltorp Syd":{"epost":"info.segeltorpsyd@hedinautomotive.se","tel":"087350510","visa":"08-735 05 10"},"Hedin Automotive Segeltorp|Dacia":{"epost":"info.segeltorp@hedinautomotive.se","tel":"0850569120","visa":"08-505 691 20"},"Hedin Automotive Segeltorp|Ford":{"epost":"info.segeltorpsyd@hedinautomotive.se","tel":"087350510","visa":"08-735 05 10"},"Hedin Automotive Segeltorp|Hyundai":{"epost":"info.segeltorp@hedinautomotive.se","tel":"0850569120","visa":"08-505 691 20"},"Hedin Automotive Segeltorp|MG":{"epost":"info.segeltorpsyd@hedinautomotive.se","tel":"087350510","visa":"08-735 05 10"},"Hedin Automotive Segeltorp|Renault":{"epost":"info.segeltorp@hedinautomotive.se","tel":"0850569120","visa":"08-505 691 20"},"Hedin Automotive Segeltorp|Subaru":{"epost":"info.segeltorp@hedinautomotive.se","tel":"0850569120","visa":"08-505 691 20"},"Hedin Automotive Solna|BMW":{"epost":"bmw.solna@hedinautomotive.se","tel":"0857046130","visa":"08-570 461 30"},"Hedin Automotive Sundsvall|BMW":{"epost":"sundsvall@hedinautomotive.se","tel":"0607445113","visa":"060-744 51 13"},"Hedin Automotive Södertälje|Ford":{"epost":"info.sodertalje@hedinautomotive.se","tel":"0855020510","visa":"08-550 205 10"},"Hedin Automotive Södertälje|Hyundai":{"epost":"info.sodertalje@hedinautomotive.se","tel":"0855020510","visa":"08-550 205 10"},"Hedin Automotive Tagene":{"epost":"info.tagene@hedinautomotive.se","tel":"0317900820","visa":"031-790 08 20"},"Hedin Automotive Trelleborg|Dacia":{"epost":"forsaljningtrelleborg@hedinautomotive.se","tel":"041048101","visa":"0410-481 01"},"Hedin Automotive Trelleborg|Kia":{"epost":"forsaljningtrelleborg@hedinautomotive.se","tel":"041048101","visa":"0410-481 01"},"Hedin Automotive Trelleborg|Renault":{"epost":"forsaljningtrelleborg@hedinautomotive.se","tel":"041048101","visa":"0410-481 01"},"Hedin Automotive Trollhättan Bilvaruhuset":{"epost":"info.bilvaruhuset.trollhattan@hedinautomotive.se","tel":"0520526420","visa":"0520-52 64 20"},"Hedin Automotive Trollhättan|Kia":{"epost":"kia.trollhattan@hedinautomotive.se","tel":"0520526421","visa":"0520-52 64 21"},"Hedin Automotive Trollhättan|MG":{"epost":null,"tel":"0520526420","visa":"0520-52 64 20"},"Hedin Automotive Trollhättan|Nissan":{"epost":null,"tel":"0520526420","visa":"0520-52 64 20"},"Hedin Automotive Uddevalla|Kia":{"epost":"info.bilvaruhuset.uddevalla@hedinautomotive.se","tel":"0522582820","visa":"0522-58 28 20"},"Hedin Automotive Uddevalla|MG":{"epost":"info.bilvaruhuset.uddevalla@hedinautomotive.se","tel":"0522582820","visa":"0522-58 28 20"},"Hedin Automotive Uddevalla|Mercedes-Benz":{"epost":"sales.mbuddevalla@hedinautomotive.se","tel":"0522670700","visa":"0522-67 07 00"},"Hedin Automotive Uddevalla|Nissan":{"epost":"info.bilvaruhuset.uddevalla@hedinautomotive.se","tel":"0522582820","visa":"0522-58 28 20"},"Hedin Automotive Umeå|BMW":{"epost":"umea@hedinautomotive.se","tel":"0909996111","visa":"090-999 61 11"},"Hedin Automotive Uppsala|BMW":{"epost":"bmw.uppsala@hedinautomotive.se","tel":"0184184510","visa":"018-418 45 10"},"Hedin Automotive Uppsala|Ford":{"epost":"bilforsaljning.forduppsala@hedinautomotive.se","tel":"018182310","visa":"018-18 23 10"},"Hedin Automotive Varberg|BYD":{"epost":"forsaljning.holmagarde@hedinautomotive.se","tel":"0340593440","visa":"0340-59 34 40"},"Hedin Automotive Varberg|Ford":{"epost":"salj.fordvarberg@hedinautomotive.se","tel":"0340593210","visa":"0340-59 32 10"},"Hedin Automotive Varberg|MG":{"epost":"salj.fordvarberg@hedinautomotive.se","tel":"0340593210","visa":"0340-59 32 10"},"Hedin Automotive Varberg|Mercedes-Benz":{"epost":"forsaljning.holmagarde@hedinautomotive.se","tel":"0340593440","visa":"0340-59 34 40"},"Hedin Automotive Varberg|Nissan":{"epost":"forsaljning.holmagarde@hedinautomotive.se","tel":"0340593440","visa":"0340-59 34 40"},"Hedin Automotive Värnamo|Kia":{"epost":"salj.kia-varnamo@hedinautomotive.se","tel":"0370600810","visa":"0370-60 08 10"},"Hedin Automotive Värnamo|MG":{"epost":"info.varnamo@hedinautomotive.se","tel":"037020810","visa":"0370-208 10"},"Hedin Automotive Värnamo|Nissan":{"epost":"info.varnamo@hedinautomotive.se","tel":"037020810","visa":"0370-208 10"},"Hedin Automotive Västerås Bilvaruhuset":{"epost":"info.bilvaruhuset.vasteras@hedinautomotive.se","tel":"0215400610","visa":"021-540 06 10"},"Hedin Automotive Västerås|Dacia":{"epost":"info.bilvaruhuset.vasteras@hedinautomotive.se","tel":"0215400610","visa":"021-540 06 10"},"Hedin Automotive Västerås|Ford":{"epost":"info.fordvasteras@hedinautomotive.se","tel":"0214804710","visa":"021-480 47 10"},"Hedin Automotive Västerås|MG":{"epost":"info.bilvaruhuset.vasteras@hedinautomotive.se","tel":"0215400610","visa":"021-540 06 10"},"Hedin Automotive Västerås|Renault":{"epost":"info.bilvaruhuset.vasteras@hedinautomotive.se","tel":"0215400610","visa":"021-540 06 10"},"Hedin Automotive Västra Frölunda|Mercedes-Benz":{"epost":"info.sisjon@hedinautomotive.se","tel":"0317900920","visa":"031-790 09 20"},"Hedin Automotive Ängelholm":{"epost":"info.angelholm@hedinautomotive.se","tel":"0431416070","visa":"0431-41 60 70"},"Hedin Automotive Ängelholm|Dacia":{"epost":"info.angelholm@hedinautomotive.se","tel":"0431416070","visa":"0431-41 60 70"},"Hedin Automotive Ängelholm|Ford":{"epost":"salj.fordangelholm@hedinautomotive.se","tel":"0431600510","visa":"0431-60 05 10"},"Hedin Automotive Ängelholm|Kia":{"epost":"info.angelholm@hedinautomotive.se","tel":"0431416070","visa":"0431-41 60 70"},"Hedin Automotive Ängelholm|Mercedes-Benz":{"epost":"info.angelholm@hedinautomotive.se","tel":"0431416070","visa":"0431-41 60 70"},"Hedin Automotive Ängelholm|Renault":{"epost":"info.angelholm@hedinautomotive.se","tel":"0431416070","visa":"0431-41 60 70"},"Hedin Automotive Österhaninge|Ford":{"epost":"salj.fordhaninge@hedinautomotive.se","tel":"0812866110","visa":"08-128 661 10"},"Hedin Automotive Östersund|BMW":{"epost":"ostersund@hedinautomotive.se","tel":"0636605610","visa":"063-660 56 10"},"Holmgrens Bil AB Kalmar":{"epost":"bil.kalmar.crm@holmgrensbil.se","tel":"0480442740","visa":"0480-44 27 40"},"Holmgrens Bil AB Skövde":{"epost":"bil.skovde.crm@holmgrensbil.se","tel":"0500103000","visa":"0500-10 30 00"},"Holmgrens Bil Jönköping":{"epost":"bil.jonkoping.crm@holmgrensbil.se","tel":"036348000","visa":"036-34 80 00"},"Holmgrens Bil Norrköping":{"epost":"bil.norrkoping.crm@holmgrensbil.se","tel":"0114705800","visa":"011-470 58 00"},"Holmgrens Bil Värnamo":{"epost":"bil.varnamo.crm@holmgrensbil.se","tel":"0370694400","visa":"0370-69 44 00"},"Höglunds Bil AB, Norrtälje":{"epost":"leads.norrtalje@hoglundsbil.se","tel":"017617430","visa":"0176-174 30"},"Inlags Bil AB":{"epost":"cl@inlagsbil.se","tel":"030074350","visa":"0300-743 50"},"J BIL Falkenberg":{"epost":"forsaljning.falkenberg@jbil.se","tel":"0346714470","visa":"0346-71 44 70"},"J BIL Frölunda":{"epost":"forsaljning.frolunda@jbil.se","tel":"031897910","visa":"031-89 79 10"},"J BIL Haninge":{"epost":"forsaljning.haninge@jbil.se","tel":"0840031020","visa":"08-400 310 20"},"J BIL Helsingborg":{"epost":"forsaljning.helsingborg@jbil.se","tel":"042381120","visa":"042-38 11 20"},"J BIL Jönköping":{"epost":"forsaljning.jonkoping@jbil.se","tel":"036304930","visa":"036-30 49 30"},"J BIL Kristianstad":{"epost":"forsaljning.kristianstad@jbil.se","tel":"0443006070","visa":"044-300 60 70"},"J BIL Lund":{"epost":"forsaljning.lund@jbil.se","tel":"0465905562","visa":"046-590 55 62"},"J BIL Tagene":{"epost":"forsaljning.tagene@jbil.se","tel":"0313487850","visa":"031-348 78 50"},"J BIL Täby":{"epost":"forsaljning.taby@jbil.se","tel":"0840031030","visa":"08-400 310 30"},"J BIL Vällingby":{"epost":"forsaljning.vallingby@jbil.se","tel":"0840031040","visa":"08-400 310 40"},"J BIL Väsby":{"epost":"forsaljning.vasby@jbil.se","tel":"0840031010","visa":"08-400 310 10"},"J BIL Ängelholm":{"epost":"forsaljning.angelholm@jbil.se","tel":"0431442510","visa":"0431-44 25 10"},"J Bil Linköping":{"epost":"bilar@appelskog.se","tel":"013254700","visa":"013-25 47 00"},"J Bil Norrtälje":{"epost":"forsaljning.norrtalje@jbil.se","tel":"017615508","visa":"0176-155 08"},"J Bil Sätra":{"epost":"forsaljning.satra@jbil.se","tel":"0855634650","visa":"08-556 346 50"},"Laholms Bil":{"epost":"info@laholmsbil.se","tel":"0430369000","visa":"0430-36 90 00"},"Landrins Bil Västervik":{"epost":"vastervik.forsaljning@landrinsbil.se","tel":"049013250","visa":"0490-132 50"},"Landrins Bil Västerås Hälla":{"epost":"halla.forsaljning@landrinsbil.se","tel":"021382962","visa":"021-38 29 62"},"Landrins Bil Västerås Hässlö":{"epost":"vasteras.forsaljning@landrinsbil.se","tel":"021170040","visa":"021-17 00 40"},"Lecab AB":{"epost":"info@lecab.se","tel":"0104700700","visa":"010-470 07 00"},"MMC Malmö AB":{"epost":"go@mmcmalmo.se","tel":"040552640","visa":"040-55 26 40"},"Motor Halland":{"epost":"info@motorhalland.se","tel":"035180700","visa":"035-18 07 00"},"Newman Bil":{"epost":"info@newmanbil.se","tel":"0451384000","visa":"0451-38 40 00"},"Niemi Bil Uppsala - Begagnat":{"epost":"uppsala@niemibil.se","tel":"018696800","visa":"018-69 68 00"},"Njudungs Bil Oskarshamn AB":{"epost":"info@njudungsbil.se","tel":"0491761300","visa":"0491-76 13 00"},"Olofsson Auto AB":{"epost":"info@olofssonauto.com","tel":"011142545","visa":"011-14 25 45"},"Platinumcars.se":{"epost":"leads@platinumcars.se","tel":"011160100","visa":"011-16 01 00"},"RA Motor AB - Kungsängen":{"epost":"kungsangen@ramotor.se","tel":"0858173415","visa":"08-581 734 15"},"RA Motor AB - Uppsala Nya bilar":{"epost":"nybil@ramotor.se","tel":"0702948005","visa":"0702-94 80 05"},"RN Automotive  Haninge":{"epost":"haninge@rnautomotive.se","tel":"0841070660","visa":"08-410 706 60"},"RN Automotive Spånga":{"epost":"spanga@rnautomotive.se","tel":"0841070660","visa":"08-410 706 60"},"Risbergs Bil AB":{"epost":"claes.risberg@risbergsbil.se","tel":"0854443440","visa":"08-544 434 40"},"Råbergs Bil, Karlskrona":{"epost":"henric.klasson@rabergsbil.se","tel":"0455336600","visa":"0455-33 66 00"},"Svema Bil AB":{"epost":"leads@svemabil.se","tel":"054176670","visa":"054-17 66 70"},"Tage Rejmes Bil AB - Norrköping":{"epost":"bilfors.norrkoping@rejmes.se","tel":"011219000","visa":"011-21 90 00"},"Tage Rejmes Bil AB - Örebro":{"epost":"bilfors.orebro@rejmes.se","tel":"019301700","visa":"019-30 17 00"},"Torvalla Bil Sätra AB":{"epost":"mats.skoglund@torvallabil.se","tel":"0855634800","visa":"08-556 348 00"},"Toveks Bil Motala":{"epost":"kontakt@toveksbil.se","tel":"0141216030","visa":"0141-21 60 30"},"Toveks Bil Varberg":{"epost":"anders.bergenhed@toveksbil.se","tel":"0340664100","visa":"0340-66 41 00"},"Toveks Bil i Skee":{"epost":"bilforsaljning@nilssonbil.com","tel":"052649900","visa":"0526-499 00"},"Toyota Uppsala":{"epost":"niklas.hoglund@toyotauppsala.se","tel":"018660880","visa":"018-66 08 80"},"Uppsala Bilgalleri AB":{"epost":"saljare@uppsalabilgalleri.se","tel":"018102440","visa":"018-10 24 40"},"Veho Bil AB Karlstad":{"epost":"personbil.karlstad@vehobil.se","tel":"0547770008","visa":"054-777 00 08"},"Veho Bil AB Smista":{"epost":"beg.stockholm@vehobil.se","tel":"0841030482","visa":"08-410 304 82"},"Veho Bil AB Uppsala":{"epost":"info.uppsala@vehobil.se","tel":"0102120600","visa":"010-212 06 00"},"Volvo Car Enköping":{"epost":"christian.pihlqvist@brabil.se","tel":"017123710","visa":"0171-237 10"},"Volvo Car Hammarby Sjöstad":{"epost":"oskar.nikamo@volvocarretail.se","tel":"020818100","visa":"020-81 81 00"},"Volvo Car Hisings Backa":{"epost":null,"tel":"0313805000","visa":"031-380 50 00"},"Volvo Car Kista":{"epost":"d_begagnat_kista@volvocarretail.se","tel":"020818100","visa":"020-81 81 00"},"Volvo Car Kungsängen":{"epost":"martin.vaisanen@volvocarretail.se","tel":"0812006000","visa":"08-120 060 00"},"Volvo Car Upplands Väsby":{"epost":"daniel.barkman@brabil.se","tel":"0812006000","visa":"08-120 060 00"},"Volvo Car Vallentuna":{"epost":"fredrik.wallin@volvocarretail.se","tel":"020818100","visa":"020-81 81 00"},"Wafab Bil AB, Arvika":{"epost":"timmi.rask@wafabbil.se","tel":"057018210","visa":"0570-182 10"}};

;
// Konfiguratorns data (konfig.js) laddas inte längre – sidan är en ren jämförelsesajt.
if (typeof KONFIG === "undefined") var KONFIG = {};
    // Besöksstatistik utan kakor (stat.php på servern räknar bara antal)
    function stat(t, bil) {
      try {
        if (!/^https?:$/.test(location.protocol) || /claude|localhost|127\.0\.0\.1/.test(location.hostname)) return;
        if (localStorage.getItem("jp_intern") === "1") return;
        if (navigator.webdriver) return;   // automatiserade webbläsare (testverktyg, robotar) räknas inte   // ägarens egna besök räknas inte (sätts med ?intern=1)
        const d = new URLSearchParams({ t, p: location.pathname });
        if (t === "aktiv") {   // varifrån besökaren kom: bara domänen på sidan innan (t.ex. google.com), aldrig hela adressen
          let ref = ""; try { ref = document.referrer ? new URL(document.referrer).hostname : ""; } catch (e) {}
          if (ref !== location.hostname) {
            d.set("in", "1"); d.set("r", ref);
            const us = new URLSearchParams(location.search).get("utm_source"); if (us) d.set("u", us.slice(0, 40));
          }
        }
        if (bil) { d.set("b", helnamn(bil.marke, bil.modell)); if (bil.kalla) d.set("s", bil.kalla.replace(/ \(via Bilweb\)$/, "").split(/ \(|,/)[0]); }
        navigator.sendBeacon ? navigator.sendBeacon("stat.php", d) : fetch("stat.php", { method: "POST", body: d, keepalive: true });
      } catch (e) {}
    }
    // Öppna sidan med ?intern=1 för att sluta räkna dina egna besök i den här webbläsaren (?intern=0 slår på igen)
    try {
      const iq = new URLSearchParams(location.search).get("intern");
      if (iq === "1" || iq === "0") {
        if (iq === "1") localStorage.setItem("jp_intern", "1"); else localStorage.removeItem("jp_intern");
        const visa = () => { const n = document.createElement("div"); n.setAttribute("role", "status");
          n.textContent = iq === "1" ? "Klart – dina besök i den här webbläsaren räknas inte längre i statistiken." : "Dina besök räknas igen i statistiken.";
          n.style.cssText = "position:fixed;left:12px;right:12px;bottom:16px;z-index:9999;background:#0E2A47;color:#fff;padding:12px 14px;border-radius:12px;font:15px/1.4 system-ui,sans-serif;text-align:center;box-shadow:0 6px 20px rgba(0,0,0,.25)";
          document.body.appendChild(n); setTimeout(() => n.remove(), 6000); };
        document.body ? visa() : document.addEventListener("DOMContentLoaded", visa);
      }
    } catch (e) {}
    stat("visa");
    // Prisbevakningen kontrolleras högst en gång per dygn på servern; första besökaren för dagen knuffar igång den
    try { const dag = new Date().toISOString().slice(0, 10); if (/^(www\.)?jamforprivatleasing\.se$/.test(location.hostname) && localStorage.getItem("jp_bevkor") !== dag) { localStorage.setItem("jp_bevkor", dag); fetch("/bevaka.php?kor=1").catch(() => {}); } } catch (e) {}
    // ---------- Prisbevakning (formuläret på modellsidan -> bevaka.php) ----------
    const bevForm = document.getElementById("bevakaform");
    if (bevForm) bevForm.addEventListener("submit", async e => {
      e.preventDefault();
      const svar = bevForm.querySelector(".bevsvar"), knapp = bevForm.querySelector("button");
      const visa = (t, ok) => { svar.hidden = false; svar.textContent = t; svar.className = "bevsvar " + (ok ? "ok" : "fel"); };
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(bevForm.epost.value.trim())) return visa("Skriv en giltig e-postadress.", false);
      if (!bevForm.samtycke.checked) return visa("Kryssa i rutan så att vi får mejla dig när priset sänks.", false);
      knapp.disabled = true;
      try {
        const d = new FormData(bevForm); d.set("mkey", bevForm.dataset.mkey); d.set("namn", bevForm.dataset.namn);
        const r = await (await fetch("/bevaka.php", { method: "POST", body: d })).json();
        visa(r.message, r.success); if (r.success) { bevForm.epost.value = ""; bevForm.samtycke.checked = false; stat("bevakning"); }
      } catch (err) { visa("Det gick inte att spara just nu. Försök igen om en stund.", false); }
      knapp.disabled = false;
    });
    // Räkna besökaren som en människa först när den gör något: scrollar, trycker, klickar, skriver – eller har sidan synlig i 10 sekunder.
    // Robotar och AI-tjänster som bara hämtar sidan räknas då som sidvisning men inte som besökare.
    (() => { let klar = false, synlig = 0;
      const aktiv = () => { if (klar) return; klar = true; ["scroll", "pointerdown", "touchstart", "keydown"].forEach(h => removeEventListener(h, aktiv, true)); clearInterval(tid); stat("aktiv"); };
      ["scroll", "pointerdown", "touchstart", "keydown"].forEach(h => addEventListener(h, aktiv, { capture: true, passive: true }));
      const tid = setInterval(() => { if (document.visibilityState === "visible" && (synlig += 1) >= 10) aktiv(); }, 1000);
    })();
    // Puls för "just nu"-räkningen i statistiken: en gång i minuten medan sidan är öppen och synlig, högst 30 minuter
    (() => { let n = 0; const tid = setInterval(() => { if (++n > 30) return clearInterval(tid); if (document.visibilityState === "visible") stat("puls"); }, 60000); })();
    // Vilket erbjudande en utlänk går till – så att statistiken kan räknas per säljare
    let _utlankKarta = null;
    function utlankBil(href) {
      try {
        if (!_utlankKarta) { _utlankKarta = new Map(); BILAR.forEach(b => { if (b.url) _utlankKarta.set(new URL(ut(b.url), location.href).href, b); }); }
        return _utlankKarta.get(href) || null;
      } catch (e) { return null; }
    }
    // Kontot (Mina sidor) – fylls i av konto-delen längst ned när sidan laddat klart
    var KONTO = { inloggad: false, epost: "", namn: "", telefon: "", sparade: [], kontakter: [] }, KONTAKTRADER = {}, KONTAKTNR = 0;
    document.addEventListener("click", e => { const a = e.target.closest('a[target="_blank"]'); if (a && a.closest("[data-annons], [data-annons-lank]")) { const el = a.closest("[data-annons], [data-annons-lank]"), kat = el.dataset.annons || el.dataset.annonsLank; stat("annons", { marke: "Annons", modell: kat }); if (window.jpHandelse) jpHandelse("annons", { kategori: kat }); }   // annonser räknas för sig, aldrig som klick till en säljare
      else if (a && !/wikimedia|creativecommons/.test(a.href)) { stat("utlank", utlankBil(a.href)); if (window.jpHandelse) jpHandelse("utlank", { saljare: a.hostname }); } });

    // Gör ett märkesnamn till en adress: "Mercedes-Benz" -> "mercedes-benz", "Škoda" -> "skoda"
    function slug(t) { return t.replace(/\+/g, " plus ").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); }

    // Mobilmenyn (☰)
    const menyKnapp = document.getElementById("menyKnapp");
    if (menyKnapp) menyKnapp.onclick = () => {
      const oppen = document.body.classList.toggle("menyoppen");
      menyKnapp.setAttribute("aria-expanded", oppen);
    };
    if (menyKnapp) document.addEventListener("keydown", e => {
      if (e.key === "Escape" && document.body.classList.contains("menyoppen")) { document.body.classList.remove("menyoppen"); menyKnapp.setAttribute("aria-expanded", "false"); menyKnapp.focus(); }
    });
    const MJUK = matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";   // ingen rullande rörelse för den som valt bort den

    /* ---------------------------------------------------------------
       BILAR – här ligger all data. En rad per bil.
       Varje erbjudande är kontrollerat mot säljarens egen sida (6 nov 2026):
       pris, avtalstid, mil/år, avgifter och om första hyran är förhöjd.

       Hjälpfunktionen B() tar värdena i en bestämd ordning:
         B(märke, modell, foto, drivmedel, kr/mån, mil/år, nypris, extra)

       nypris  = vad bilen kostar kontant enligt Skatteverket (null = saknas)
       extra   = valfria tillägg som skriver över standardvärdena:
         start   = uppläggningsavgift (kr, en gång)
         adm     = administrations-/aviavgift (kr/mån)
         forhojd = första förhöjd hyra (kr, en gång) – en dold kostnad!
         mer     = pris för fler mil, t.ex. {1500: 345, 2000: 650}
         service = false om service INTE ingår
         not     = något viktigt i villkoren som inte syns i siffrorna
         kalla   = vem som erbjuder avtalet, url = länk dit
       ---------------------------------------------------------------- */
    const KONTROLL = "26 dec 2026"; // uppdateras vid varje daglig kontroll
    const HEDIN = { start: 995, adm: 59, kalla: "Hedin Automotive" };
    const LEASABIL = { start: 495, kalla: "Leasabil" };
    const TOYOTA = { typ: "Märket", kalla: "Toyota Easy Privatleasing", start: 695, adm: 59, url: "https://easyprivatleasing.toyota.se/", not: "Fordonsskatt tillkommer. Övermil 8 kr/mil" };
    const PEUGEOT = { typ: "Märket", kalla: "Peugeot (Ayvens)", url: "https://www.peugeot.se/kop/finansiering/privatleasing.html", forsakring: 395, not: "Försäkring via Ayvens är obligatorisk: 395 kr/mån utöver hyran (ingår i totalen). Fordonsskatt faktureras utöver hyran" };
    const VWFS_NOT = "Aviavgift 59 kr/mån vid pappersfaktura, e-faktura gratis. Fordonsskatt tillkommer";
    const VW = { typ: "Märket", kalla: "Volkswagen (VW Finans)", start: 495, not: VWFS_NOT };
    const SKODA = { typ: "Märket", kalla: "Škoda (VW Finans)", start: 495, not: VWFS_NOT };
    const CUPRA = { typ: "Märket", kalla: "Cupra (VW Finans)", start: 495, forhojd: 10000, not: "Priset förutsätter 10 000 kr i första förhöjd hyra (kan väljas bort mot +300 kr/mån). " + VWFS_NOT };
    const AUDI = { typ: "Märket", kalla: "Audi (VW Finans)", start: 495, service: false, not: "Audi Serviceavtal kan läggas till. " + VWFS_NOT };
    const KIA = { typ: "Märket", kalla: "Kia", start: 592, adm: 59 };
    const KU = m => "https://www.kia.com/se/nya-bilar/" + m + "/upptack/";
    const MB = { typ: "Märket", kalla: "Mercedes-Benz", start: 695, adm: 65, url: "https://www.mercedes-benz.se/passengercars/finance/financing-leasing/offers-private.html", not: "Fordonsskatt tillkommer. Mercedes-Benz Finans kan begära förhöjd första avgift efter kreditprövning" };
    const TESLA = { typ: "Märket", kalla: "Tesla (via DNB Finans), uppgifter från Leasabil", forhojd: 30000, service: null, not: "Priset förutsätter 30 000 kr i kontantinsats. Avtalet tecknas direkt hos Tesla" };
    const HA = "https://hedinautomotive.se/bilar/kop-bil/";
    const LB = "https://leasabil.com/bilmarken/";

    function B(marke, modell, foto, drivmedel, manad, mil, nypris, extra = {}) {
      return {
        marke, modell, foto, drivmedel, manad, mil, nypris,
        start: 0, adm: 0, forhojd: 0, mer: null, service: true, not: "",
        typ: "Återförsäljare", kalla: "", url: "",
        ...extra          // "..." kopierar in extra-värdena och skriver över standardvärdena ovan
      };
    }

    // --- BWORT START (genereras av verktyg/gen_bilweb2.py) ---
    const BWORT = {"Karlskrona":[[56.16,15.59],"Blekinge"],"Kalmar":[[56.66,16.36],"Kalmar"],"Motala":[[58.41,15.62],"Östergötland"],"Gävle":[[60.67,17.14],"Gävleborg"],"Mölndal":[[57.66,12.01],"Västra Götaland"],"Helsingborg":[[56.05,12.69],"Skåne"],"Hudiksvall":[[61.0,16.8],"Gävleborg"],"Ängelholm":[[55.8,13.4],"Skåne"],"Jönköping":[[57.78,14.16],"Jönköping"],"Kista":[[59.4,17.94],"Stockholm"],"Växjö":[[56.88,14.81],"Kronoberg"],"Åskloster":[[56.9,12.7],"Halland"],"Handen":[[59.17,18.14],"Stockholm"],"Stockholm":[[59.33,18.07],"Stockholm"],"Segeltorp":[[59.28,17.94],"Stockholm"],"Danderyd":[[59.4,18.04],"Stockholm"],"Södertälje":[[59.2,17.63],"Stockholm"],"Sundsvall":[[62.39,17.31],"Västernorrland"],"Norrtälje":[[59.76,18.7],"Stockholm"],"Kungälv":[[57.87,11.98],"Västra Götaland"],"Karlstad":[[59.38,13.5],"Värmland"],"Kristianstad":[[56.03,14.16],"Skåne"],"Malmö":[[55.6,13.0],"Skåne"],"Lund":[[55.7,13.19],"Skåne"],"Trollhättan":[[58.28,12.29],"Västra Götaland"],"Halmstad":[[56.67,12.86],"Halland"],"Hisings Kärra":[[57.9,12.6],"Västra Götaland"],"Åby":[[58.41,15.62],"Östergötland"],"Uppsala":[[59.86,17.64],"Uppsala"],"Falkenberg":[[56.9,12.7],"Halland"],"Linköping":[[58.41,15.62],"Östergötland"],"Täby":[[59.44,18.07],"Stockholm"],"Skärholmen":[[59.28,17.91],"Stockholm"],"Vällingby":[[59.33,18.07],"Stockholm"],"Upplands Väsby":[[59.52,17.91],"Stockholm"],"Västra Frölunda":[[57.9,12.6],"Västra Götaland"],"Borlänge":[[60.48,15.43],"Dalarna"],"Oskarshamn":[[56.66,16.36],"Kalmar"],"Varberg":[[57.11,12.25],"Halland"],"Österhaninge":[[59.33,18.07],"Stockholm"],"Saltsjö-Boo":[[59.33,18.07],"Stockholm"],"Norrköping":[[58.59,16.19],"Östergötland"],"Örebro":[[59.27,15.21],"Örebro"],"Borås":[[57.72,12.94],"Västra Götaland"],"Alingsås":[[57.9,12.6],"Västra Götaland"],"Västerås":[[59.61,16.55],"Västmanland"],"Värnamo":[[57.78,14.16],"Jönköping"],"Nacka Strand":[[59.33,18.07],"Stockholm"],"Bromma":[[59.34,17.94],"Stockholm"],"Eskilstuna":[[59.37,16.51],"Södermanland"],"Karlshamn":[[56.17,14.86],"Blekinge"],"Nässjö":[[57.78,14.16],"Jönköping"],"Kungsängen":[[59.48,17.75],"Stockholm"],"Järfälla":[[59.43,17.83],"Stockholm"],"Arvika":[[59.38,13.5],"Värmland"],"Åkersberga":[[59.48,18.3],"Stockholm"],"Ludvika":[[60.6,15.4],"Dalarna"],"Lindesberg":[[59.27,15.21],"Örebro"],"Östergötland":[[58.41,15.62],"Östergötland"],"Västra Götaland":[[57.9,12.6],"Västra Götaland"],"Västervik":[[56.66,16.36],"Kalmar"],"Uddevalla":[[58.35,11.94],"Västra Götaland"],"Nacka":[[59.31,18.16],"Stockholm"],"Solna":[[59.36,18.0],"Stockholm"],"Mora":[[60.6,15.4],"Dalarna"],"Hässleholm":[[55.8,13.4],"Skåne"],"Tranås":[[57.78,14.16],"Jönköping"],"Eksjö":[[57.78,14.16],"Jönköping"],"Lidköping":[[58.5,13.16],"Västra Götaland"],"Sollentuna":[[59.33,18.07],"Stockholm"],"Östhammar":[[59.86,17.64],"Uppsala"],"Haninge":[[59.17,18.14],"Stockholm"],"Kungsbacka":[[57.49,12.08],"Halland"],"Kungens Kurva":[[59.33,18.07],"Stockholm"],"Sundbyberg":[[59.36,17.97],"Stockholm"],"Trelleborg":[[55.8,13.4],"Skåne"],"Hisings Backa":[[57.75,11.93],"Västra Götaland"],"Askim":[[57.63,11.94],"Västra Götaland"],"Arlandastad":[[59.33,18.07],"Stockholm"],"Nyköping":[[58.75,17.01],"Södermanland"],"Skee":[[57.9,12.6],"Västra Götaland"],"Vallentuna":[[59.53,18.08],"Stockholm"],"Enköping":[[59.64,17.08],"Uppsala"],"Köping":[[59.61,16.55],"Västmanland"]};
    // --- BWORT SLUT ---
    // Samma bil under olika namn hos säljarna slås ihop till ett modellnamn (annars får bilen två sidor)
    const MODELLALIAS = { "MINI|Cooper S": "Cooper", "Ford|Puma": "Puma Gen-E", "Skoda|Superb": "Superb Combi", "Renault|5": "5 E-Tech", "Renault|4": "4 E-Tech", "Renault|Scénic": "Scenic E-Tech", "Renault|Scenic": "Scenic E-Tech", "Hyundai|Ioniq 3": "IONIQ 3", "Hyundai|Ioniq 5": "IONIQ 5",
      "Kia|Sportage Plug-In Hybrid": "Sportage", "Audi|A2": "A2 e-tron", "Nissan|Juke Hybrid": "Juke", "BYD|SEAL U DM-i": "Seal U", "BYD|SEAL 6 DM-i Touring": "Seal 6 Touring", "Mercedes-Benz|C": "C-Klass", "Audi|e-tron": "Q4 e-tron", "BYD|Atto 2": "ATTO 2", "BYD|Atto 3": "ATTO 3", "BYD|Atto 3 EVO": "ATTO 3 EVO", "BYD|Atto 3 Evo": "ATTO 3 EVO", "Audi|A2": "A2 e-tron",
      "Toyota|Aygo": "Aygo X", "DS|7 Crossback": "7", "MG|MG4": "MG4", "Dacia|Sandero Stepway": "Sandero", "Opel|Corsa-e": "Corsa", "Suzuki|e Vitara": "e Vitara", "MG|4 EV Urban Värmepump": "MG4", "MG|4 EV Urban": "MG4" };
    // Elvarianter med samma kaross som en modell vi redan har bild på
    const FOTOALIAS = {"Dacia|Striker": "striker", "Smart|#5": "smart5", "BMW|i3": "bmwi3", "Peugeot|e-3008": "p3008", "Peugeot|e-5008": "p5008", "Renault|5 E-Tech": "r5", "Opel|Frontera": "frontera", "Opel|Grandland": "grandland", "Kia|K4": "k4", "Citroën|C5 AirCross": "c5aircross", "Mitsubishi|Outlander": "outlander", "Hyundai|Santa Fe": "santafe", "Citroën|C3 Aircross": "c3aircross", "Renault|Scenic E-Tech": "scenic", "Hyundai|IONIQ 9": "ioniq9", "Ford|Explorer": "explorer", "Opel|Mokka": "mokka", "Leapmotor|B10": "b10", "Leapmotor|T03": "t03", "MG|S5": "mgs5", "Ford|Capri": "capri", "MINI|Aceman": "aceman", "Dacia|Duster": "duster", "BMW|iX1": "ix1", "Mercedes-Benz|GLA": "gla", "Peugeot|408": "p408", "Opel|Mokka-e": "mokka", "Citroën|e-C3 Aircross": "c3aircross", "Hyundai|IONIQ 3": "ioniq3", "Hyundai|IONIQ 5": "ioniq5", "Nissan|Leaf": "leaf", "Ford|Kuga": "kuga", "Renault|4 E-Tech": "r4", "MG|4 EV Urban": "mg4urban", "Nissan|X-Trail": "xtrail", "Opel|Zafira": "zafira", "MG|S6": "mgs6", "Citroën|C4": "c4", "Citroën|e-C3": "ec3", "Renault|Clio": "clio", "DS|7": "ds7", "BYD|Seal U": "sealu", "Audi|A2 e-tron": "a2etron", "MINI|Cooper": "cooper", "BYD|Seal 6 Touring": "seal6t", "Audi|A6 e-tron": "a6etron", "Audi|Q5": "q5", "Audi|Q8": "q8", "Dacia|Jogger": "jogger", "Nissan|Ariya": "ariya", "Renault|Rafale": "rafale", "Audi|A6": "a6", "Skoda|Octavia": "octavia", "Volkswagen|T-Cross": "tcross", "Ford|Mustang Mach-E": "mache", "Kia|Niro": "niro", "Renault|Captur": "captur", "Audi|A6 Allroad": "a6allroad", "BMW|X1": "x1", "Mercedes-Benz|C": "cklass", "Opel|Corsa": "corsa", "XPENG|L03": "l03", "BMW|iX3": "ix3", "Ford|Puma Gen-E": "pumagene", "Honda|HR-V": "hrv", "Audi|Q3": "q3", "BMW|X3": "x3", "Ford|Puma": "puma", "MINI|Countryman": "countryman", "Mercedes-Benz|CLE": "cle", "Peugeot|208": "p208", "Suzuki|Swift": "swift", "Suzuki|Vitara": "vitara", "Dacia|Bigster": "bigster", "Honda|ZR-V": "zrv", "Kia|EV6": "ev6", "BMW|5-serie": "bmw5", "BMW|iX": "ix", "BYD|Seal": "seal", "DFSK|500": "dfsk500", "DFSK|E5": "dfske5", "Honda|Jazz": "jazz", "Lynk & Co|01": "lynk01", "Lynk & Co|08": "lynk08", "Mazda|2": "mazda2", "Mazda|CX-30": "cx30", "Mazda|CX-60": "cx60", "Mercedes-Benz|EQE": "eqe", "Mercedes-Benz|GLS": "gls", "Opel|Astra": "astra", "Subaru|Forester": "forester", "Subaru|Uncharted": "uncharted", "Suzuki|e Vitara": "evitara", "Volvo|ES90": "es90", "XPENG|G6": "g6", "Audi|A3": "a3", "Audi|A2": "a2etron", "Leapmotor|C10": "c10", "Leapmotor|B05": "b05", "Seat|Arona": "arona", "Toyota|Corolla": "corolla", "Subaru|Outback": "outback", "Subaru|E-Outback": "eoutback", "Audi|Q7": "q7", "BYD|ATTO 2": "atto2", "BYD|ATTO 3": "atto3", "BYD|ATTO 3 EVO": "atto3evo", "BYD|Dolphin G": "dolphing", "BYD|Sealion 7": "sealion7", "Mercedes-Benz|A-Klass": "aklass", "Mercedes-Benz|E-Klass": "eclass", "Toyota|C-HR+": "chrplus", "Polestar|2": "pol2", "Volvo|XC60": "xc60"};
    // Namnet som folk söker på: "MG4" (inte "MG MG4"), "DS 7", "Volkswagen Tiguan"
    const helnamn = (marke, mnamn) => mnamn.toLowerCase().startsWith(marke.toLowerCase()) ? mnamn : marke + " " + mnamn;
    const _alias = (marke, mnamn) => MODELLALIAS[marke + "|" + mnamn] || mnamn;
    // Säljarnas rubriker innehåller ofta reklam ("2,99%", "PRIVATLEASA…", "Beställningsbil") och VERSALER – här blir det ett rent variantnamn
    const _BEHALL = new Set(["PHEV", "HEV", "MHEV", "BEV", "AWD", "FWD", "RWD", "4WD", "2WD", "TSI", "TDI", "TFSI", "GTI", "GTX", "GTE", "GT", "GTS", "RS", "EV", "DCT", "DSG", "CVT", "TCE", "GDI", "T-GDI", "DM-I", "XC", "EX", "ID", "II", "III", "IV", "SE", "SEL", "XLE", "GS", "SUV", "SW", "ST", "N", "X", "S", "R", "E", "M", "LR", "SR", "AMG", "EQ", "JCW", "MG", "BYD", "BMW", "DS"]);
    function snyggNamn(marke, mnamn, modell) {
      let t = String(modell || "").split("*")[0].split(" / ")[0]
        .replace(/\s*[-–|,]?\s*\d{1,2}([.,]\d{1,2})?\s?%.*$/, "")                          // "2,99% ränta …", "0%"
        .replace(/\b(europas mest sålda bil|\/?priv\w{0,5}\s?l?t?eas\w*|\w*kampanj\w*|leasing fr\.?|erbjudande\w*|beställningsbil\w*|lagerbil\w*|omgående\b.*|snabb leverans.*|NYA!?)/gi, " ")
        .replace(/\s*(inkl\.?|ink\.?|&|och|med)?\s*(fria\s+)?(drag\s*(&|och)\s*)?(service\w*\s*(&|och)\s*)?vinterhjul.*$/i, "")
        .replace(/\s*\b(serviceavtal|service)\b.*$/i, "").replace(/\s\d[\d ]*\s?kr\b.*$/i, "")
        .replace(/\s+(t\.?\s?o\.?\s?m\.?|tom)\s.*$/i, "").replace(/\s+inkl\b.*$/i, "").replace(/\s+(\+|")+\s*$/g, "").replace(/\s+"\s*$/, "")
        .replace(/[\s/.\-–]*\b(lager|leasing)\b\.?\s*(fr\.?)?$/i, "")
        .replace(/^(citroen|mercedes-benz|mercedes|vw)\s+/i, "")
        .replace(/\s+(fr\.?|från|i|nu|pris|fr\.?\s*\d.*)$/i, "").replace(/\s+/g, " ").replace(/^[\s\-–|,*!/.:&]+|[\s\-–|,*!/.:&]+$/g, "");
      const egna = (marke + " " + mnamn).split(/\s+/);
      t = t.split(" ").map(o => {
        const eget = egna.find(x => x.toLowerCase() === o.toLowerCase()); if (eget) return eget;
        if (/^\d+HK$/i.test(o)) return o.toLowerCase(); if (/^\d+KWH$/i.test(o)) return o.replace(/kwh/i, "kWh");
        if (_BEHALL.has(o) || !/^[A-ZÅÄÖ\d-]+$/.test(o) || o.replace(/[^A-ZÅÄÖ]/g, "").length < 4) return o;      // bara ord helt i VERSALER med minst 4 bokstäver ändras
        return o.split("-").map(d => _BEHALL.has(d) || /\d/.test(d) && d.length <= 3 ? d : d.charAt(0) + d.slice(1).toLowerCase()).join("-");
      }).join(" ");
      if (!egna.some(x => t.toLowerCase().startsWith(mnamn.toLowerCase().split(" ")[0])) && !t.toLowerCase().startsWith(mnamn.toLowerCase())) t = t;
      t = t.split(" ").filter((o, i, a) => i === 0 || o.toLowerCase() !== a[i - 1].toLowerCase()).join(" ");   // "IONIQ 3 3 Standard" -> "IONIQ 3 Standard"
      return t && t.length > 1 ? t : mnamn;
    }
    // En handlarannons från Bilweb. Kort form för att hålla filen liten:
    // BW(märke, modellnamn, variant, bild, drivmedel, kr/mån, mil/år (0 = står inte i annonsen), säljare, ort, sökväg hos Bilweb, annonsens datum, insats, karosstyp)
    function BW(marke, mnamn, modell, foto, drivmedel, manad, mil, saljare, ort, vag, dat, forhojd, kaross, avg, fm, vk) {
      const o = BWORT[ort] || [];
      mnamn = _alias(marke, mnamn); foto = foto || FOTOALIAS[marke + "|" + mnamn] || null; const rubrik = modell; modell = snyggNamn(marke, mnamn, modell);
      const noter = [`Annons hos ${saljare}, uppdaterad ${dat}`];
      if (mil >= 2500) { noter.push(`Annonsen anger ${mil.toLocaleString("sv-SE")} mil, vilket vi räknar som hela avtalet (${Math.round(mil / 3).toLocaleString("sv-SE")} mil/år)`); mil = Math.round(mil / 3); }
      if (!mil) noter.push("Körsträckan framgår inte av annonsen – fråga handlaren");
      if (forhojd) noter.push(`Priset förutsätter ${forhojd.toLocaleString("sv-SE")} kr i insats/förhöjd första hyra`);
      // Avgifter räknas bara in när annonsen själv anger dem – annars visas "fråga handlaren" (vi gissar aldrig)
      const avgkand = Array.isArray(avg);
      // fm = vad fler mil kostar enligt annonsen: {m: {mil/år: +kr/mån}, o: kr per övermil} (genereras av gen_bilweb2.py)
      const mer = fm && fm.m && mil ? Object.fromEntries(Object.entries(fm.m).map(([k, v]) => [Number(k), v])) : null;
      if (fm && fm.o && mil) noter.push(`Övermil enligt annonsen: ${String(fm.o).replace(".", ",")} kr/mil`);
      noter.push(avgkand ? `Avgifter enligt annonsen: uppläggning ${avg[0].toLocaleString("sv-SE")} kr, avi ${avg[1]} kr/mån` : "Annonsen anger inga uppläggnings- eller aviavgifter – fråga handlaren, de kan tillkomma");
      return B(marke, modell, foto, drivmedel, manad, mil || 1000, null, { mnamn, rubrik, kaross: kaross || "", kalla: saljare + " (via Bilweb)", url: "https://bilweb.se/" + vag,
        ort, ortpos: o[0] || null, ortlan: o[1] || "", service: null, not: noter.join(". "), tillval: "inga", bilweb: true, annonsdatum: dat, forhojd: forhojd || 0, milokand: !mil,
        start: avgkand ? avg[0] : 0, adm: avgkand ? avg[1] : 0, avgokand: !avgkand, mer, overmil: fm && fm.o && mil ? fm.o : null,
        // vk = villkor som står i annonsen: kampanjens slutdatum, vinterhjul (i = ingår, t = tillkommer, vp = kr/mån), avgift (f = fast, r = rörlig)
        slutdatum: vk && vk.t || null, vinterhjul: vk && vk.v || null, vinterpris: vk && vk.vp || null, avgtyp: vk && vk.a || null,
        rackvidd: drivmedel === "El" && vk && vk.r || null });
    }

    // En lagerbil hos Hedin Automotive med Hedins egna privatleasinguppgifter (pris, avgifter, körsträcka):
    // HD(märke, modellnamn, variant, bild, drivmedel, kr/mån, mil/år, uppläggning, avi/mån, ort, [lat, lon], id/slug, service ingår (1/0), karosstyp)
    function HD(marke, mnamn, modell, foto, drivmedel, manad, mil, start, adm, ort, pos, vag, service, kaross, premie) {
      // Hedin anger ibland körsträckan för hela avtalet (t.ex. 3 000 mil på 36 mån = 1 000 mil/år), inte per år
      const miltot = mil >= 2500 ? mil : 0; if (miltot) mil = Math.round(mil / 3);
      mnamn = _alias(marke, mnamn); foto = foto || FOTOALIAS[marke + "|" + mnamn] || null; const rubrik = modell; modell = snyggNamn(marke, mnamn, modell);
      return B(marke, modell, foto, drivmedel, manad, mil, null, { mnamn, rubrik, kaross: kaross || "", kalla: "Hedin Automotive " + ort, url: "https://hedinautomotive.se/bilar/kop-bil/" + vag,
        start, adm, ort, ortpos: pos || (BWORT[ort] || [])[0] || null, ortlan: (BWORT[ort] || [])[1] || "", service: service ? true : null, not: "Lagerbil hos Hedin Automotive " + ort + (miltot ? ". Annonsen anger " + miltot.toLocaleString("sv-SE") + " mil för hela avtalet, det vill säga " + mil.toLocaleString("sv-SE") + " mil/år" : "") + ". Skatt, vinterhjul och försäkring tillkommer" + (premie ? ". Bilen kan ge rätt till elbilspremie – fråga Hedin om den påverkar priset" : ""), tillval: "inga", hedin: true });
    }

    // Ett erbjudande hämtat från handlarens egen sida (kort form, se verktyg/gen_direkt.py)
    const FOTOKARTA = {"Citroën|C5 Aircross": "c5aircross", "BMW|1-serie": "bmw120", "Dacia|Sandero": "sandero", "Hyundai|Bayon": "bayon", "Hyundai|Kona": "kona", "Hyundai|Tucson": "tucson", "Hyundai|i20": "i20", "Kia|EV2": "ev2", "Kia|EV3": "ev3", "Kia|EV5": "ev5", "Kia|Picanto": "picanto", "Kia|Seltos": "seltos", "Kia|Sorento": "sorento", "Kia|Sportage": "sportage", "Kia|Stonic": "stonic", "Mercedes-Benz|CLA": "cla", "Mercedes-Benz|GLB": "glb", "Nissan|Juke": "juke", "Nissan|Micra": "micra", "Nissan|Qashqai": "qashqai", "Renault|5 E-Tech": "r5", "Audi|A3 Sedan": "a3sedan", "Audi|A3 Sportback": "a3", "Audi|A5": "a5", "Audi|A5 Avant": "a5avant", "Audi|Q4 e-tron": "q4", "Audi|Q6 e-tron": "q6", "BMW|iX2": "ix2", "BYD|Seal 6": "seal6", "Cupra|Born": "born", "Cupra|Formentor": "formentor", "Cupra|Leon": "leon", "Cupra|Leon Sportstourer": "cupraleon", "Cupra|Raval": "raval", "Cupra|Tavascan": "tavascan", "Cupra|Terramar": "terramar", "Kia|EV4": "ev4", "Kia|K4 Sportswagon": "k4sw", "Mercedes-Benz|GLC": "glc", "Peugeot|2008": "p2008", "Peugeot|3008": "p3008", "Peugeot|5008": "p5008", "Peugeot|e-2008": "pe2008", "Polestar|4": "pol4", "Skoda|Elroq": "elroq", "Skoda|Enyaq": "enyaq", "Skoda|Enyaq Coupé": "enyaqc", "Skoda|Epiq": "epiq", "Skoda|Fabia": "fabia", "Skoda|Kamiq": "kamiq", "Skoda|Karoq": "karoq", "Skoda|Kodiaq": "kodiaq", "Skoda|Peaq": "peaq", "Skoda|Superb Combi": "superb", "Toyota|Aygo X": "aygox", "Toyota|C-HR": "chr", "Toyota|Corolla Cross": "corollacross", "Toyota|Corolla Touring Sports": "corollats", "Toyota|RAV4": "rav4", "Toyota|Yaris": "yaris", "Toyota|Yaris Cross": "yariscross", "Toyota|bZ4X": "bz4x", "Toyota|bZ4X Touring": "bz4xt", "Volkswagen|Golf": "golf", "Volkswagen|Golf Sportscombi": "golfsc", "Volkswagen|ID.3": "id3", "Volkswagen|ID.4": "id4", "Volkswagen|ID.7": "id7", "Volkswagen|ID.7 Tourer": "id7t", "Volkswagen|ID.Cross": "idcross", "Volkswagen|ID.Polo": "idpolo", "Volkswagen|ID.Tiguan": "idtiguan", "Volkswagen|Passat": "passat", "Volkswagen|Polo": "polo", "Volkswagen|T-Roc": "troc", "Volkswagen|Taigo": "taigo", "Volkswagen|Tayron": "tayron", "Volkswagen|Tiguan": "tiguan", "Volvo|EC40": "ec40", "Volvo|EX30": "ex30", "Volvo|EX30 Cross Country": "ex30cc", "Volvo|EX40": "ex40", "Volvo|EX60": "ex60", "Volvo|XC90": "xc90", "Skoda|Octavia Combi": "octaviac", "Mercedes-Benz|CLA Shooting Brake": "clasb", "Tesla|Model 3": "m3", "Tesla|Model Y": "my", "Volvo|V60": "v60", "Seat|Ibiza": "ibiza", "MG|MG4": "mg4"};
    function SD(marke, mnamn, modell, foto, drivmedel, manad, mil, saljare, ort, url, insats, avg, mer, fors, slut, lager, anm, markets) {
      const o = BWORT[ort] || [], noter = [];
      mnamn = _alias(marke, mnamn); foto = foto || FOTOKARTA[marke + "|" + mnamn] || FOTOALIAS[marke + "|" + mnamn] || null; const rubrik = modell; modell = snyggNamn(marke, mnamn, modell);
      if (anm) noter.push(anm);
      if (!mil) noter.push("Körsträckan framgår inte av annonsen – fråga handlaren");
      if (insats > 0) noter.push(`Priset förutsätter ${insats.toLocaleString("sv-SE")} kr i insats/förhöjd första hyra`);
      if (insats < 0) noter.push("Annonsen säger inget om insats – fråga handlaren");
      if (fors) noter.push(`Säljaren kräver försäkring för ${fors} kr/mån utöver hyran (ingår i totalen)`);
      if (!avg) noter.push("Annonsen anger inga uppläggnings- eller aviavgifter – fråga handlaren, de kan tillkomma");
      return B(marke, modell, foto, drivmedel, manad, mil || 1000, null, { mnamn, rubrik, kaross: "", kalla: saljare, url, typ: markets ? "Märket" : "Återförsäljare",
        ort, ortpos: o[0] || null, ortlan: o[1] || "", service: null, not: noter.join(". "), tillval: "inga", direkt: true, forhojd: insats > 0 ? insats : 0, insatsokand: insats < 0, milokand: !mil,
        start: avg ? avg[0] : 0, adm: avg ? avg[1] : 0, avgokand: !avg, mer: mer && mil ? Object.fromEntries(Object.entries(mer).map(([k, v]) => [Number(k), v])) : null, forsakring: fors || 0, slutdatum: slut || null });
    }

    const BILAR = [
      // --- HEDIN START: Hedin Automotives lagerbilar med privatleasingpris (genereras av verktyg/gen_hedin.py – ändra inte för hand) ---
      HD("BMW", "1-serie", "1-serie 120", null, "Hybrid", 2573, 1000, 595, 55, "Danderyd", [59.4, 18.04], "242712/pc-nc-bmw-118-2026", 0, "", 0),
      HD("BMW", "1-serie", "1-serie", null, "Bensin", 2495, 1000, 595, 55, "Uppsala", [59.86, 17.64], "237152/pc-nc-bmw-120-2026", 0, "", 0),
      HD("BMW", "1-serie", "1-serie", null, "Bensin", 2495, 1000, 595, 55, "Danderyd", [59.4, 18.04], "237162/pc-nc-bmw-120-2026", 0, "", 0),
      HD("BMW", "1-serie", "1-serie", null, "Bensin", 2495, 1000, 595, 55, "Gävle", [60.67, 17.14], "237157/pc-nc-bmw-120-2026", 0, "", 0),
      HD("BMW", "1-serie", "1-serie", null, "Bensin", 2495, 1000, 595, 55, "Solna", [59.36, 18.0], "246888/pc-nc-bmw-120-2026", 0, "", 0),
      HD("BMW", "1-serie", "1-serie", null, "Bensin", 2495, 1000, 595, 55, "Kista", [59.4, 17.94], "246889/pc-nc-bmw-120-2026", 0, "", 0),
      HD("BMW", "1-serie", "1-serie", null, "Bensin", 2495, 1000, 595, 55, "Sundsvall", [62.39, 17.31], "246885/pc-nc-bmw-120-2026", 0, "", 0),
      HD("BMW", "1-serie", "1-serie", null, "Bensin", 2495, 1000, 595, 55, "Luleå", [65.58, 22.15], "246881/pc-nc-bmw-120-2026", 1, "", 0),
      HD("BMW", "1-serie", "1-serie", null, "Bensin", 2495, 1000, 595, 55, "Bromma", [59.34, 17.94], "246883/pc-nc-bmw-120-2026", 0, "", 0),
      HD("BMW", "1-serie", "1-serie 120", null, "Hybrid", 2573, 1000, 595, 55, "Uppsala", [59.86, 17.64], "259761/pc-nc-bmw-120-2026", 0, "", 0),
      HD("BMW", "1-serie", "1-serie", null, "Bensin", 2923, 1000, 595, 55, "Uppsala", [59.86, 17.64], "265275/pc-nc-bmw-120-2026", 0, "", 0),
      HD("BMW", "1-serie", "1-serie", null, "Bensin", 2924, 1000, 595, 55, "Skellefteå", [64.75, 20.95], "266908/pc-nc-bmw-120-2026", 0, "", 0),
      HD("BMW", "1-serie", "1-serie", null, "Bensin", 2924, 1000, 595, 55, "Luleå", [65.58, 22.15], "266891/pc-nc-bmw-120-2026", 0, "", 0),
      HD("BMW", "1-serie", "1-serie", null, "Bensin", 2924, 1000, 595, 55, "Östersund", [63.18, 14.64], "266878/pc-nc-bmw-120-2026", 0, "", 0),
      HD("BMW", "1-serie", "1-serie", null, "Bensin", 2924, 1000, 595, 55, "Kista", [59.4, 17.94], "266879/pc-nc-bmw-120-2026", 0, "", 0),
      HD("BMW", "1-serie", "1-serie", null, "Bensin", 2924, 1000, 595, 55, "Solna", [59.36, 18.0], "266890/pc-nc-bmw-120-2026", 0, "", 0),
      HD("BMW", "1-serie", "1-serie", null, "Bensin", 2924, 1500, 595, 55, "Uppsala", [59.86, 17.64], "266882/pc-nc-bmw-120-2026", 0, "", 0),
      HD("BMW", "1-serie", "1-serie", null, "Bensin", 2924, 1000, 595, 55, "Umeå", [63.83, 20.26], "266887/pc-nc-bmw-120-2026", 0, "", 0),
      HD("BMW", "1-serie", "1-serie", null, "Bensin", 2924, 1000, 595, 55, "Danderyd", [59.4, 18.04], "266881/pc-nc-bmw-120-2026", 0, "", 0),
      HD("BMW", "1-serie", "1-serie", null, "Bensin", 2924, 1000, 595, 55, "Gävle", [60.67, 17.14], "266872/pc-nc-bmw-120-2026", 0, "", 0),
      HD("BMW", "1-serie", "1-serie 120", null, "Bensin", 2924, 1000, 595, 55, "Uppsala", [59.86, 17.64], "255748/pc-nc-bmw-120-2026", 0, "", 0),
      HD("BMW", "1-serie", "1-serie", null, "Bensin", 3039, 1000, 595, 55, "Gävle", [60.67, 17.14], "265264/pc-nc-bmw-120-2026", 0, "", 0),
      HD("BMW", "1-serie", "1-serie", null, "Bensin", 3045, 1000, 595, 55, "Solna", [59.36, 18.0], "265263/pc-nc-bmw-120-2026", 0, "", 0),
      HD("BMW", "1-serie", "1-serie", null, "Bensin", 3048, 1000, 595, 55, "Kista", [59.4, 17.94], "266871/pc-nc-bmw-120-2026", 0, "", 0),
      HD("BMW", "1-serie", "1-serie", null, "Bensin", 3049, 1000, 595, 55, "Umeå", [63.83, 20.26], "266909/pc-nc-bmw-120-2026", 0, "", 0),
      HD("BMW", "1-serie", "1-serie", null, "Bensin", 3049, 1000, 595, 55, "Danderyd", [59.4, 18.04], "266903/pc-nc-bmw-120-2026", 0, "", 0),
      HD("BMW", "1-serie", "1-serie", null, "Bensin", 3049, 1000, 595, 55, "Sundsvall", [62.39, 17.31], "266907/pc-nc-bmw-120-2026", 0, "", 0),
      HD("BMW", "1-serie", "1-serie", null, "Bensin", 3049, 1000, 595, 55, "Solna", [59.36, 18.0], "266906/pc-nc-bmw-120-2026", 0, "", 0),
      HD("BMW", "1-serie", "1-serie", null, "Bensin", 3049, 1000, 595, 55, "Kista", [59.4, 17.94], "266905/pc-nc-bmw-120-2026", 0, "", 0),
      HD("BMW", "1-serie", "1-serie", null, "Bensin", 3049, 1000, 595, 55, "Uppsala", [59.86, 17.64], "266896/pc-nc-bmw-120-2026", 0, "", 0),
      HD("BMW", "1-serie", "1-serie", null, "Bensin", 3049, 1000, 595, 55, "Gävle", [60.67, 17.14], "266886/pc-nc-bmw-120-2026", 0, "", 0),
      HD("BMW", "1-serie", "1-serie", null, "Bensin", 3049, 1000, 595, 55, "Skellefteå", [64.75, 20.95], "266884/pc-nc-bmw-120-2026", 0, "", 0),
      HD("BMW", "1-serie", "1-serie", null, "Bensin", 3049, 1000, 595, 55, "Östersund", [63.18, 14.64], "266889/pc-nc-bmw-120-2026", 0, "", 0),
      HD("BMW", "1-serie", "1-serie", null, "Bensin", 3049, 1000, 595, 55, "Bromma", [59.34, 17.94], "266863/pc-nc-bmw-120-2026", 0, "", 0),
      HD("BMW", "1-serie", "1-serie", null, "Bensin", 3049, 1000, 595, 55, "Luleå", [65.58, 22.15], "266861/pc-nc-bmw-120-2026", 0, "", 0),
      HD("BMW", "1-serie", "1-serie", null, "Bensin", 3511, 1000, 595, 55, "Kista", [59.4, 17.94], "250251/pc-nc-bmw-120-2026", 0, "", 0),
      HD("BMW", "1-serie", "1-serie", null, "Bensin", 3548, 1000, 595, 55, "Gävle", [60.67, 17.14], "250252/pc-nc-bmw-120-2026", 1, "", 0),
      HD("BMW", "1-serie", "1-serie", null, "Bensin", 3548, 1000, 595, 55, "Danderyd", [59.4, 18.04], "250250/pc-nc-bmw-120-2026", 0, "", 0),
      HD("BMW", "1-serie", "1-serie", null, "Bensin", 3548, 1000, 595, 55, "Kista", [59.4, 17.94], "250249/pc-nc-bmw-120-2026", 0, "", 0),
      HD("BMW", "1-serie", "1-serie", null, "Bensin", 3548, 1000, 595, 55, "Umeå", [63.83, 20.26], "250232/pc-nc-bmw-120-2026", 0, "", 0),
      HD("BMW", "1-serie", "1-serie", null, "Bensin", 3695, 1000, 595, 55, "Luleå", [65.58, 22.15], "202306/pc-nc-bmw-120-2026", 1, "", 0),
      HD("BMW", "1-serie", "1-serie", null, "Bensin", 3734, 1000, 595, 55, "Luleå", [65.58, 22.15], "202323/pc-nc-bmw-120-2026", 1, "", 0),
      HD("BMW", "i3", "i3 50 xDrive M Sport Edition", null, "El", 9497, 1000, 595, 55, "Östersund", [63.18, 14.64], "264321/pc-nc-bmw-i3-2026", 0, "", 0),
      HD("BMW", "iX1", "iX1 eDrive20", null, "El", 5715, 1000, 595, 55, "Kista", [59.4, 17.94], "237530/pc-nc-bmw-ix1-2026", 0, "", 0),
      HD("BMW", "iX3", "iX3 Beställningsbil", null, "El", 10295, 1000, 595, 55, "Solna", [59.36, 18.0], "191141/pc-nc-bmw-ix3-2026", 0, "", 0),
      HD("Dacia", "Bigster", "Bigster Hybrid 155 MultiMode", null, "Hybrid", 5390, 1000, 995, 59, "Kista", [59.4, 17.94], "203394/pc-nc-dacia-bigster-2026", 1, "", 0),
      HD("Dacia", "Bigster", "Bigster EXTREME fullhybrid", null, "Hybrid", 5390, 1000, 995, 59, "Mölndal", [57.66, 12.01], "221153/pc-nc-dacia-bigster-2026", 1, "", 0),
      HD("Dacia", "Bigster", "BIGSTER EXTREME HYBRID 155", null, "Hybrid", 5390, 1000, 995, 59, "Trelleborg", null, "222515/pc-nc-dacia-bigster-2026", 0, "", 0),
      HD("Dacia", "Bigster", "Bigster HEV 155hk", null, "Bensin", 5390, 1000, 995, 59, "Västerås", [59.61, 16.55], "219247/pc-nc-dacia-bigster-2026", 1, "", 0),
      HD("Dacia", "Bigster", "BIGSTER EXTREME HYBRID 150 4X4", null, "Hybrid", 5690, 1000, 995, 59, "Ängelholm", null, "261656/pc-nc-dacia-bigster-2027", 1, "", 0),
      HD("Dacia", "Bigster", "Bigster Fri Försäkring* EXTREME HYBRID 150 4X4", null, "Hybrid", 5690, 1000, 995, 59, "Halmstad", [56.67, 12.86], "244320/pc-nc-dacia-bigster-2026", 1, "", 0),
      HD("Dacia", "Bigster", "Bigster EXTREME HYBRID 150 4X4", null, "Hybrid", 5690, 1000, 995, 59, "Halmstad", [56.67, 12.86], "231697/pc-nc-dacia-bigster-2026", 1, "", 0),
      HD("Dacia", "Duster", "DUSTER EXPRESSION HYBRID 155", null, "Hybrid", 3390, 1000, 995, 59, "Segeltorp", [59.28, 17.94], "230253/pc-nc-dacia-duster-2026", 0, "", 0),
      HD("Dacia", "Duster", "Duster EXPRESSION HYBRID 155", null, "Hybrid", 3390, 1000, 995, 59, "Halmstad", [56.67, 12.86], "259231/pc-nc-dacia-duster-2026", 1, "", 0),
      HD("Dacia", "Duster", "Duster EXPRESSION HYBRID 155", null, "Hybrid", 3390, 1000, 995, 59, "Kristianstad", [56.03, 14.16], "256304/pc-nc-dacia-duster-2026", 1, "", 0),
      HD("Dacia", "Duster", "Duster 155 EXPRESSION", null, "Hybrid", 3390, 1000, 995, 59, "Kista", [59.4, 17.94], "246539/pc-nc-dacia-duster-2026", 1, "", 0),
      HD("Dacia", "Duster", "Duster Expression 4X4", null, "Hybrid", 3390, 1000, 995, 59, "Helsingborg", [56.05, 12.69], "241372/pc-nc-dacia-duster-2026", 1, "", 0),
      HD("Dacia", "Duster", "Duster Expression Hybrid 150hk 4X4", null, "Hybrid", 3390, 1000, 995, 59, "Trelleborg", null, "240971/pc-nc-dacia-duster-2026", 1, "", 0),
      HD("Dacia", "Duster", "Duster EXPRESSION HYBRID 155 HK", null, "Hybrid", 3390, 1000, 995, 59, "Kista", [59.4, 17.94], "230774/pc-nc-dacia-duster-2026", 1, "", 0),
      HD("Dacia", "Duster", "Duster EXPRESSION 150HK 4X4 HYBRID *DIREKT", null, "Hybrid", 3390, 1000, 995, 59, "Mölndal", [57.66, 12.01], "242789/pc-nc-dacia-duster-2026", 1, "", 0),
      HD("Dacia", "Duster", "DUSTER EXPRESSION HYBRID 150 4X4", null, "Hybrid", 3390, 1000, 995, 59, "Borås", [57.72, 12.94], "240338/pc-nc-dacia-duster-2026", 1, "", 0),
      HD("Dacia", "Duster", "Duster Expression HYBRID 150 4x4", null, "Hybrid", 3390, 1000, 995, 59, "Alingsås", null, "241245/pc-nc-dacia-duster-2026", 0, "", 0),
      HD("Dacia", "Duster", "Duster EXPRESSION HYBRID 150 4X4", null, "Hybrid", 3390, 1000, 995, 59, "Halmstad", [56.67, 12.86], "240182/pc-nc-dacia-duster-2026", 1, "", 0),
      HD("Dacia", "Duster", "Duster EXPRESSION", null, "Hybrid", 3390, 1000, 995, 59, "Halmstad", [56.67, 12.86], "237675/pc-nc-dacia-duster-2026", 1, "", 0),
      HD("Dacia", "Duster", "Duster", null, "Hybrid", 3390, 1000, 995, 59, "Kista", [59.4, 17.94], "232980/pc-nc-dacia-duster-2026", 1, "", 0),
      HD("Dacia", "Duster", "Duster Expression 155 Hybrid", null, "Hybrid", 3390, 1000, 995, 59, "Halmstad", [56.67, 12.86], "223464/pc-nc-dacia-duster-2026", 1, "", 0),
      HD("Dacia", "Duster", "DUSTER EXTREME HYBRID 155 MY26 TECHNOPAKETET", null, "Hybrid", 3390, 1000, 995, 59, "Jönköping", [57.78, 14.16], "208599/pc-nc-dacia-duster-2025", 1, "", 0),
      HD("Dacia", "Duster", "DUSTER EXPRESSION HYBRID 155 privat leasing", null, "Hybrid", 3590, 1000, 995, 59, "Segeltorp", [59.28, 17.94], "230252/pc-nc-dacia-duster-2026", 1, "", 0),
      HD("Dacia", "Duster", "Duster HYBRID 155 EXTREME", null, "Hybrid", 3590, 1000, 995, 59, "Segeltorp", [59.28, 17.94], "239692/pc-nc-dacia-duster-2026", 1, "", 0),
      HD("Dacia", "Duster", "Duster EXTREME HYBRID 150 4X4", null, "Hybrid", 3590, 1000, 995, 59, "Kristianstad", [56.03, 14.16], "255888/pc-nc-dacia-duster-2027", 0, "", 0),
      HD("Dacia", "Duster", "Duster EXPRESSION HYBRID 150 4X4", null, "Hybrid", 3590, 1000, 995, 59, "Jönköping", [57.78, 14.16], "241165/pc-nc-dacia-duster-2026", 1, "", 0),
      HD("Dacia", "Duster", "Duster EXTREME HYBRID 150 4X4", null, "Hybrid", 3590, 1000, 995, 59, "Västerås", [59.61, 16.55], "249039/pc-nc-dacia-duster-2026", 1, "", 0),
      HD("Dacia", "Duster", "Duster EXTREME HYBRID 155 4X4", null, "Hybrid", 3590, 1000, 995, 59, "Kista", [59.4, 17.94], "241152/pc-nc-dacia-duster-2026", 1, "", 0),
      HD("Dacia", "Duster", "Duster EXPRESSION HYBRID 150 4X4", null, "Hybrid", 3590, 1000, 995, 59, "Ängelholm", null, "240993/pc-nc-dacia-duster-2026", 1, "", 0),
      HD("Dacia", "Duster", "Duster Extreme HYBRID 150 4X4", null, "Hybrid", 3590, 1000, 995, 59, "Kista", [59.4, 17.94], "229094/pc-nc-dacia-duster-2027", 1, "", 0),
      HD("Dacia", "Duster", "Duster EXTREME HYBRID 155hk", null, "Hybrid", 3590, 1000, 995, 59, "Kristianstad", [56.03, 14.16], "217148/pc-nc-dacia-duster-2026", 1, "", 0),
      HD("Dacia", "Duster", "Duster EXTREME HYBRID 155", null, "Hybrid", 3590, 1000, 995, 59, "Ängelholm", null, "92510/pc-nc-dacia-duster-2025", 1, "", 0),
      HD("Dacia", "Duster", "Duster EXTREME HYBRID 150 4x4", null, "Hybrid", 3690, 1000, 995, 59, "Västerås", [59.61, 16.55], "229446/pc-nc-dacia-duster-2026", 1, "", 0),
      HD("Dacia", "Jogger", "JOGGER EXTREME TCE BENSIN 110HK 6-VXL-MANUELL", null, "Bensin", 2990, 1000, 995, 59, "Halmstad", [56.67, 12.86], "266218/pc-nc-dacia-jogger-2027", 0, "", 0),
      HD("Dacia", "Jogger", "JOGGER EXTREME TCE 110 7-SITS", null, "Bensin", 2990, 1000, 995, 59, "Mölndal", [57.66, 12.01], "257104/pc-nc-dacia-jogger-2027", 1, "", 0),
      HD("Dacia", "Jogger", "Jogger EXTREME TCe 110", null, "Bensin", 2990, 1000, 995, 59, "Halmstad", [56.67, 12.86], "252893/pc-nc-dacia-jogger-2026", 1, "", 0),
      HD("Dacia", "Jogger", "JOGGER EXTREME TCE 110 7-SITS", null, "Bensin", 2990, 1000, 995, 59, "Ängelholm", null, "238033/pc-nc-dacia-jogger-2026", 0, "", 0),
      HD("Dacia", "Jogger", "JOGGER EXTREME TCE 110 7-SITS", null, "Bensin", 2990, 1000, 995, 59, "Trelleborg", null, "198751/pc-nc-dacia-jogger-2026", 0, "", 0),
      HD("Dacia", "Sandero", "Sandero ESSENTIAL", "sandero", "Bensin", 1990, 1000, 995, 59, "Kista", [59.4, 17.94], "234495/pc-nc-dacia-sandero-2026", 1, "", 0),
      HD("Dacia", "Sandero", "Sandero ESSENTIAL 100", "sandero", "Bensin", 1990, 1000, 995, 59, "Västerås", [59.61, 16.55], "226531/pc-nc-dacia-sandero-2026", 1, "", 0),
      HD("Dacia", "Sandero", "Sandero S PRIVATLEASA EUROPAS MEST SÅLDA BIL fr", "sandero", "Bensin", 1990, 1000, 995, 59, "Alingsås", null, "103700/pc-nc-dacia-sandero-2025", 1, "", 0),
      HD("Dacia", "Sandero", "Sandero E", "sandero", "Bensin", 1990, 1000, 995, 59, "Alingsås", null, "67890/pc-nc-dacia-sandero-2024", 1, "", 0),
      HD("Dacia", "Sandero", "Sandero STEPWAY 110 EXTREME", "sandero", "Bensin", 2190, 3000, 995, 59, "Kista", [59.4, 17.94], "235756/pc-nc-dacia-sandero-2026", 1, "", 0),
      HD("Dacia", "Sandero", "Sandero STEPWAY EXTREME 110", "sandero", "Bensin", 2190, 3000, 995, 59, "Kista", [59.4, 17.94], "217578/pc-nc-dacia-sandero-2026", 1, "", 0),
      HD("Dacia", "Sandero", "Sandero EXPRESSION HYBRID 155", "sandero", "Hybrid", 2790, 1000, 995, 59, "Segeltorp", [59.28, 17.94], "265590/pc-nc-dacia-sandero-2027", 0, "", 0),
      HD("Dacia", "Sandero", "Sandero EXPRESSION HYBRID 155", "sandero", "Hybrid", 2790, 1000, 995, 59, "Kristianstad", [56.03, 14.16], "265333/pc-nc-dacia-sandero-2027", 1, "", 0),
      HD("Dacia", "Sandero", "Sandero Expression Hybrid 155", "sandero", "Hybrid", 2790, 1000, 995, 59, "Ängelholm", null, "256197/pc-nc-dacia-sandero-2027", 1, "", 0),
      HD("Dacia", "Sandero", "Sandero Expression Hybrid 155", "sandero", "Hybrid", 2790, 1000, 995, 59, "Halmstad", [56.67, 12.86], "255962/pc-nc-dacia-sandero-2027", 1, "", 0),
      HD("Dacia", "Sandero Stepway", "Sandero Stepway EXTREME TCE 110", null, "Bensin", 2190, 1000, 995, 59, "Jönköping", [57.78, 14.16], "241166/pc-nc-dacia-sandero-stepway-2026", 0, "", 0),
      HD("Dacia", "Sandero Stepway", "Sandero Stepway EXTREME TCe110", null, "Bensin", 2500, 1000, 995, 59, "Halmstad", [56.67, 12.86], "245842/pc-nc-dacia-sandero-stepway-2026", 1, "", 0),
      HD("Dacia", "Sandero Stepway", "Sandero Stepway 110 EXTREME FACELIFT", null, "Bensin", 2190, 3000, 995, 59, "Kista", [59.4, 17.94], "234900/pc-nc-dacia-sandero-stepway-2026", 1, "", 0),
      HD("Dacia", "Sandero Stepway", "Sandero Stepway", null, "Bensin", 2190, 1000, 995, 59, "Västerås", [59.61, 16.55], "219243/pc-nc-dacia-sandero-stepway-2026", 1, "", 0),
      HD("Dacia", "Sandero Stepway", "Sandero Stepway EXTREME", null, "Bensin", 2290, 1000, 995, 59, "Helsingborg", [56.05, 12.69], "266591/pc-nc-dacia-sandero-stepway-2027", 1, "", 0),
      HD("Dacia", "Sandero Stepway", "SANDERO STEPWAY EXTREME TCE 110", null, "Bensin", 2290, 1000, 995, 59, "Kristianstad", [56.03, 14.16], "266567/pc-nc-dacia-sandero-stepway-2027", 0, "", 0),
      HD("Dacia", "Sandero Stepway", "Sandero Stepway", null, "Bensin", 2290, 1000, 995, 59, "Helsingborg", [56.05, 12.69], "266208/pc-nc-dacia-sandero-stepway-2027", 1, "", 0),
      HD("Dacia", "Sandero Stepway", "SANDERO STEPWAY EXTREME TCE 110", null, "Bensin", 2290, 1000, 995, 59, "Halmstad", [56.67, 12.86], "266219/pc-nc-dacia-sandero-stepway-2027", 0, "", 0),
      HD("Dacia", "Sandero Stepway", "SANDERO STEPWAY EXTREME", null, "Bensin", 2290, 1000, 995, 59, "Mölndal", [57.66, 12.01], "264755/pc-nc-dacia-sandero-stepway-2027", 1, "", 0),
      HD("Dacia", "Sandero Stepway", "Sandero Stepway EXTREME TCE 110", null, "Bensin", 2290, 1000, 995, 59, "Kristianstad", [56.03, 14.16], "261652/pc-nc-dacia-sandero-stepway-2027", 1, "", 0),
      HD("Dacia", "Sandero Stepway", "Sandero Stepway EXTREME TCE 1", null, "Bensin", 2290, 1000, 995, 59, "Halmstad", [56.67, 12.86], "261686/pc-nc-dacia-sandero-stepway-2027", 0, "", 0),
      HD("Dacia", "Sandero Stepway", "SANDERO STEPWAY EXTREME TCE 110", null, "Bensin", 2290, 1000, 995, 59, "Trelleborg", null, "261650/pc-nc-dacia-sandero-stepway-2026", 1, "", 0),
      HD("Dacia", "Sandero Stepway", "Sandero Stepway EXTREME TCe110", null, "Bensin", 2290, 1000, 995, 59, "Halmstad", [56.67, 12.86], "245844/pc-nc-dacia-sandero-stepway-2026", 1, "", 0),
      HD("Dacia", "Sandero Stepway", "Sandero Stepway", null, "Bensin", 2290, 1000, 995, 59, "Halmstad", [56.67, 12.86], "237676/pc-nc-dacia-sandero-stepway-2026", 1, "", 0),
      HD("Dacia", "Sandero Stepway", "Sandero Stepway TCe 110 EXTREME", null, "Bensin", 2290, 1000, 995, 59, "Halmstad", [56.67, 12.86], "234125/pc-nc-dacia-sandero-stepway-2026", 1, "", 0),
      HD("Dacia", "Sandero Stepway", "Sandero Stepway EXTREME 110", null, "Bensin", 2290, 1000, 995, 59, "Halmstad", [56.67, 12.86], "231935/pc-nc-dacia-sandero-stepway-2026", 1, "", 0),
      HD("Dacia", "Sandero Stepway", "Sandero Stepway 1.0 TCe Manuell, 110hk", null, "Bensin", 2290, 1000, 995, 59, "Ängelholm", null, "228043/pc-nc-dacia-sandero-stepway-2026", 1, "", 0),
      HD("Dacia", "Sandero Stepway", "Sandero Stepway Extreme Hybrid 155", null, "Hybrid", 2990, 1000, 995, 59, "Halmstad", [56.67, 12.86], "256012/pc-nc-dacia-sandero-stepway-2027", 1, "", 0),
      HD("Dacia", "Sandero Stepway", "Sandero Stepway Extreme HYBRID 155", null, "Hybrid", 2990, 1000, 995, 59, "Ängelholm", null, "92511/pc-nc-dacia-sandero-stepway-2027", 1, "", 0),
      HD("Dacia", "Striker", "Striker Expression 155 Hybrid", null, "Hybrid", 3990, 1000, 995, 59, "Halmstad", [56.67, 12.86], "264008/pc-nc-dacia-striker-2027", 1, "", 0),
      HD("Dacia", "Striker", "Striker Extreme Hybrid 150 4x4", null, "Hybrid", 4490, 1000, 995, 59, "Ängelholm", null, "264511/pc-nc-dacia-striker-2027", 0, "", 0),
      HD("Dacia", "Striker", "Striker Journey Hybrid 4x4", null, "Hybrid", 4490, 1000, 995, 59, "Halmstad", [56.67, 12.86], "264007/pc-nc-dacia-striker-2027", 1, "", 0),
      HD("Dacia", "Striker", "Striker Extreme Hybrid 150 4x4", null, "Hybrid", 4490, 1000, 995, 59, "Halmstad", [56.67, 12.86], "264000/pc-nc-dacia-striker-2027", 1, "", 0),
      HD("Ford", "Capri", "Capri Long Range RWD 286hk Premium Edition", null, "El", 4995, 1000, 995, 60, "Segeltorp", [59.28, 17.94], "253303/pc-nc-ford-capri-2025", 1, "", 0),
      HD("Ford", "Capri", "Capri PREMIUM RWD LONG RANGE BUSINESS EDITION", null, "El", 4995, 1000, 995, 60, "Kista", [59.4, 17.94], "232216/pc-nc-ford-capri-2025", 1, "", 0),
      HD("Ford", "Capri", "Capri RWD Long Range 286hk", null, "El", 5495, 1000, 995, 60, "Varberg", [57.11, 12.25], "219516/pc-nc-ford-capri-2026", 1, "", 0),
      HD("Ford", "Capri", "Capri LR RWD Business 286HK", null, "El", 5495, 1000, 995, 60, "Varberg", [57.11, 12.25], "188210/pc-nc-ford-capri-2026", 0, "", 0),
      HD("Ford", "Capri", "Capri Premium RWD Long Range", null, "El", 5995, 1000, 995, 60, "Österhaninge", null, "250716/pc-nc-ford-capri-2027", 0, "", 0),
      HD("Ford", "Capri", "Capri LONG RANGE", null, "El", 5995, 1000, 995, 60, "Alingsås", null, "230899/pc-nc-ford-capri-2026", 1, "", 0),
      HD("Ford", "Capri", "Capri RWD Long Range Premium Edition", null, "El", 5995, 1000, 995, 60, "Ängelholm", null, "188274/pc-nc-ford-capri-2027", 0, "", 0),
      HD("Ford", "Capri", "Capri Long Range RWD Premium Edition", null, "El", 5995, 1000, 995, 60, "Eskilstuna", [59.37, 16.51], "187792/pc-nc-ford-capri-2027", 1, "", 0),
      HD("Ford", "Capri", "Capri Premium AWD Long Range", null, "El", 6195, 1000, 995, 60, "Österhaninge", null, "250718/pc-nc-ford-capri-2027", 0, "", 0),
      HD("Ford", "Capri", "Capri AWD Premium Edition", null, "El", 6195, 1000, 995, 60, "Eskilstuna", [59.37, 16.51], "127202/pc-nc-ford-capri-2027", 1, "", 0),
      HD("Ford", "Explorer", "Explorer RWD Nordic Edt VINTER", null, "El", 5221, 1000, 995, 60, "Uppsala", [59.86, 17.64], "264872/pc-nc-ford-explorer-2027", 0, "", 1),
      HD("Ford", "Explorer", "Explorer RWD LONG RANGE NORDIC", null, "El", 4995, 1000, 995, 60, "Mölndal", [57.66, 12.01], "265867/pc-nc-ford-explorer-2027", 1, "", 0),
      HD("Ford", "Explorer", "Explorer RWD LR Nordic Edition", null, "El", 4995, 1000, 995, 60, "Halmstad", [56.67, 12.86], "265658/pc-nc-ford-explorer-2026", 0, "", 0),
      HD("Ford", "Explorer", "Explorer Nordic Edition Fyrhjulsdriven AWD", null, "El", 4995, 1000, 995, 60, "Bromma", [59.34, 17.94], "265405/pc-nc-ford-explorer-2026", 1, "", 0),
      HD("Ford", "Explorer", "Explorer Nordic Edition", null, "El", 4995, 1000, 995, 60, "Kista", [59.4, 17.94], "264478/pc-nc-ford-explorer-2027", 0, "", 0),
      HD("Ford", "Explorer", "Explorer Nordic Edition", null, "El", 4995, 1000, 995, 60, "Segeltorp", [59.28, 17.94], "264255/pc-nc-ford-explorer-2027", 1, "", 0),
      HD("Ford", "Explorer", "Explorer RWD Long Range Nordic Edition 286HK", null, "El", 4995, 1000, 995, 60, "Hisings Kärra", null, "264245/pc-nc-ford-explorer-2027", 1, "", 0),
      HD("Ford", "Explorer", "Explorer Nordic Edition Long Range RWD", null, "El", 4995, 1000, 995, 60, "Österhaninge", null, "264044/pc-nc-ford-explorer-2026", 1, "", 0),
      HD("Ford", "Explorer", "Explorer NORDIC RWD", null, "El", 4995, 1000, 995, 60, "Varberg", [57.11, 12.25], "261606/pc-nc-ford-explorer-2026", 1, "", 0),
      HD("Ford", "Explorer", "Explorer", null, "El", 4995, 1000, 995, 60, "Bromma", [59.34, 17.94], "264043/pc-nc-ford-explorer-2027", 1, "", 0),
      HD("Ford", "Explorer", "Explorer Nordic Edition Long Range RWD", null, "El", 4995, 1000, 995, 60, "Nacka", [59.31, 18.16], "250656/pc-nc-ford-explorer-2027", 1, "", 0),
      HD("Ford", "Explorer", "Explorer Nordic edition", null, "El", 4995, 1000, 995, 60, "Mölndal", [57.66, 12.01], "239779/pc-nc-ford-explorer-2026", 1, "", 0),
      HD("Ford", "Explorer", "Explorer Nordic Edition RWD", null, "El", 4995, 1000, 995, 60, "Mölndal", [57.66, 12.01], "239769/pc-nc-ford-explorer-2026", 1, "", 0),
      HD("Ford", "Explorer", "Explorer Long Range RWD Nordic Edt", null, "El", 4995, 1000, 995, 60, "Kista", [59.4, 17.94], "232199/pc-nc-ford-explorer-2026", 1, "", 0),
      HD("Ford", "Explorer", "Explorer Long Range Nordic edt RWD", null, "El", 4995, 1000, 995, 60, "Kista", [59.4, 17.94], "172482/pc-nc-ford-explorer-2025", 1, "", 0),
      HD("Ford", "Explorer", "Explorer LR RWD Business 286HK", null, "El", 4995, 1000, 995, 60, "Varberg", [57.11, 12.25], "187907/pc-nc-ford-explorer-2025", 0, "", 0),
      HD("Ford", "Explorer", "Explorer LR RWD Nordic Edition 286HK", null, "El", 4995, 1000, 995, 60, "Kista", [59.4, 17.94], "119714/pc-nc-ford-explorer-2026", 1, "", 0),
      HD("Ford", "Explorer", "Explorer LR RWD 286HK NORDIC", null, "El", 5221, 1000, 995, 60, "Mölndal", [57.66, 12.01], "265639/pc-nc-ford-explorer-2027", 1, "", 0),
      HD("Ford", "Explorer", "Explorer LR RWD 286hk Nordic Edition", null, "El", 5221, 1000, 995, 60, "Halmstad", [56.67, 12.86], "265885/pc-nc-ford-explorer-2027", 0, "", 0),
      HD("Ford", "Explorer", "Explorer Long Range RWD 286hk Nordic Edition", null, "El", 5221, 1000, 995, 60, "Eskilstuna", [59.37, 16.51], "265872/pc-nc-ford-explorer-2027", 1, "", 0),
      HD("Ford", "Explorer", "EXPLORER LR RWD 286HK NORDIC EDITION Drag", null, "El", 5267, 1000, 995, 60, "Kristianstad", [56.03, 14.16], "265877/pc-nc-ford-explorer-2027", 0, "", 0),
      HD("Ford", "Explorer", "Explorer Premium Edition LR RWD 286hk", null, "El", 5395, 1000, 995, 60, "Södertälje", [59.2, 17.63], "255552/pc-nc-ford-explorer-2026", 1, "", 0),
      HD("Ford", "Explorer", "Explorer RWD Long Range Premium Edition", null, "El", 5395, 1000, 995, 60, "Eskilstuna", [59.37, 16.51], "252908/pc-nc-ford-explorer-2027", 1, "", 0),
      HD("Ford", "Explorer", "Explorer Long Range (79 kWh) RWD Premium Edition", null, "El", 5395, 1000, 995, 60, "Segeltorp", [59.28, 17.94], "250452/pc-nc-ford-explorer-2027", 1, "", 0),
      HD("Ford", "Explorer", "Explorer PREMIUM EDT RWD", null, "El", 5395, 1000, 995, 60, "Alingsås", null, "231184/pc-nc-ford-explorer-2026", 1, "", 0),
      HD("Ford", "Explorer", "Explorer Long Range RWD Premium Edt", null, "El", 5395, 1000, 995, 60, "Österhaninge", null, "233066/pc-nc-ford-explorer-2026", 1, "", 0),
      HD("Ford", "Explorer", "Explorer Premium Edition RWD Long Range", null, "El", 5395, 1000, 995, 60, "Ängelholm", null, "232802/pc-nc-ford-explorer-2026", 1, "", 0),
      HD("Ford", "Explorer", "Explorer Premium Edition", null, "El", 5395, 1000, 995, 60, "Bromma", [59.34, 17.94], "232240/pc-nc-ford-explorer-2026", 1, "", 0),
      HD("Ford", "Explorer", "Explorer Premium RWD Long Range", null, "El", 5395, 1000, 995, 60, "Eskilstuna", [59.37, 16.51], "188541/pc-nc-ford-explorer-2027", 1, "", 0),
      HD("Ford", "Explorer", "Explorer RWD Premium Edition", null, "El", 5395, 1000, 995, 60, "Eskilstuna", [59.37, 16.51], "187776/pc-nc-ford-explorer-2027", 1, "", 0),
      HD("Ford", "Explorer", "Explorer Premium", null, "El", 5595, 1000, 995, 60, "Södertälje", [59.2, 17.63], "255550/pc-nc-ford-explorer-2026", 1, "", 0),
      HD("Ford", "Explorer", "Explorer AWD LR 599Km Premium Edt", null, "El", 5595, 1000, 995, 60, "Österhaninge", null, "250712/pc-nc-ford-explorer-2026", 1, "", 0),
      HD("Ford", "Explorer", "Explorer Premium AWD Long Range", null, "El", 5595, 1000, 995, 60, "Eskilstuna", [59.37, 16.51], "127200/pc-nc-ford-explorer-2027", 1, "", 0),
      HD("Ford", "Kuga", "Kuga ST-LINE X Privat leasing Fr", null, "Laddhybrid", 4295, 1000, 995, 60, "Österhaninge", null, "248130/pc-nc-ford-kuga-2026", 0, "", 0),
      HD("Ford", "Kuga", "Kuga ST-LINE X Black Edition 243hk", null, "Laddhybrid", 4295, 1000, 995, 60, "Kista", [59.4, 17.94], "246621/pc-nc-ford-kuga-2026", 1, "", 0),
      HD("Ford", "Kuga", "Kuga Black Edition Laddhybrid", null, "Laddhybrid", 4295, 1000, 995, 60, "Enköping", [59.64, 17.08], "213336/pc-nc-ford-kuga-2026", 1, "", 0),
      HD("Ford", "Kuga", "Kuga ST-Line X 2.5 Elhybrid AWD 183hk", null, "Hybrid", 4795, 1000, 995, 60, "Västerås", [59.61, 16.55], "254019/pc-nc-ford-kuga-2026", 1, "", 0),
      HD("Ford", "Kuga", "Kuga ST-Line X Black Edt. PHEV", null, "Laddhybrid", 4795, 1000, 995, 60, "Uppsala", [59.86, 17.64], "247789/pc-nc-ford-kuga-2026", 1, "", 0),
      HD("Ford", "Kuga", "Kuga Black Edition pHev 243hk", null, "Laddhybrid", 4795, 1000, 995, 60, "Eskilstuna", [59.37, 16.51], "246707/pc-nc-ford-kuga-2026", 1, "", 0),
      HD("Ford", "Kuga", "Kuga ST-LINE X 2.5 PHEV", null, "Laddhybrid", 4795, 1000, 995, 60, "Nacka", [59.31, 18.16], "246633/pc-nc-ford-kuga-2026", 1, "", 0),
      HD("Ford", "Kuga", "KUGA ST-LINE X 2.5 PHEV FWD 243HK", null, "Laddhybrid", 4795, 1000, 995, 60, "Kista", [59.4, 17.94], "246626/pc-nc-ford-kuga-2026", 1, "", 0),
      HD("Ford", "Kuga", "Kuga ST-Line X Black Edition", null, "Laddhybrid", 4795, 1000, 995, 60, "Karlshamn", [56.17, 14.86], "246434/pc-nc-ford-kuga-2026", 1, "", 0),
      HD("Ford", "Kuga", "Kuga ST-Line X", null, "Laddhybrid", 4795, 1000, 995, 60, "Halmstad", [56.67, 12.86], "246417/pc-nc-ford-kuga-2026", 1, "", 0),
      HD("Ford", "Kuga", "Kuga ST-Line X Black Edition", null, "Laddhybrid", 4795, 1000, 995, 60, "Eskilstuna", [59.37, 16.51], "241949/pc-nc-ford-kuga-2026", 1, "", 0),
      HD("Ford", "Kuga", "Kuga ST-LINE X PHEV", null, "Laddhybrid", 4795, 1000, 995, 60, "Alingsås", null, "237858/pc-nc-ford-kuga-2026", 1, "", 0),
      HD("Ford", "Kuga", "Kuga ST-Line X Black Edition", null, "Laddhybrid", 4795, 1000, 995, 60, "Mölndal", [57.66, 12.01], "213097/pc-nc-ford-kuga-2026", 1, "", 0),
      HD("Ford", "Kuga", "Kuga ST-Line X Black Edition pHev Privatlease", null, "Laddhybrid", 4795, 1000, 995, 60, "Eskilstuna", [59.37, 16.51], "202793/pc-nc-ford-kuga-2026", 1, "", 0),
      HD("Ford", "Kuga", "Kuga ST-Line X Black Edition Plug-In Hybrid 243hk", null, "Laddhybrid", 4795, 1000, 995, 60, "Västerås", [59.61, 16.55], "188532/pc-nc-ford-kuga-2026", 1, "", 0),
      HD("Ford", "Kuga", "Kuga Black Edition X 2.5 PHEV 243hk Aut", null, "Laddhybrid", 4995, 1000, 995, 60, "Segeltorp", [59.28, 17.94], "253300/pc-nc-ford-kuga-2026", 1, "", 0),
      HD("Ford", "Kuga", "Kuga ST-Line X 2.5 PHEV 243hk Automat", null, "Laddhybrid", 4995, 1000, 995, 60, "Segeltorp", [59.28, 17.94], "250435/pc-nc-ford-kuga-2027", 1, "", 0),
      HD("Ford", "Kuga", "Kuga 2,5 PHEV ST-Line X Black Edition", null, "Laddhybrid", 4995, 1000, 995, 60, "Ängelholm", null, "211850/pc-nc-ford-kuga-2026", 1, "", 0),
      HD("Ford", "Kuga", "Kuga ST-Line X Black Edition pHev Privatlease", null, "Laddhybrid", 4995, 1000, 995, 60, "Eskilstuna", [59.37, 16.51], "44508/pc-nc-ford-kuga-2026", 1, "", 0),
      HD("Ford", "Mustang Mach-E", "Mustang Mach-E Premium Long Range RWD 276hk", null, "El", 5995, 1000, 995, 60, "Segeltorp", [59.28, 17.94], "253295/pc-nc-ford-mustang-mach-e-2026", 1, "", 0),
      HD("Ford", "Puma Gen-E", "Puma Gen-E 168HK", null, "El", 3495, 1000, 995, 60, "Hisings Kärra", null, "230570/pc-nc-ford-puma-gen-e-2026", 0, "", 1),
      HD("Ford", "Puma Gen-E", "Puma Gen-E GEN-E", null, "El", 3995, 1000, 995, 60, "Alingsås", null, "237855/pc-nc-ford-puma-gen-e-2026", 1, "", 1),
      HD("Honda", "HR-V", "HR-V ELEGANCE 1.5 AUT", null, "Hybrid", 2995, 1000, 995, 59, "Kista", [59.4, 17.94], "258361/pc-nc-honda-hr-v-2027", 1, "", 0),
      HD("Honda", "ZR-V", "ZR-V ELEGANCE 2.0 AT HYBRID", null, "Hybrid", 4495, 1000, 995, 59, "Mölndal", [57.66, 12.01], "237767/pc-nc-honda-zr-v-2026", 1, "", 0),
      HD("Hyundai", "Bayon", "Bayon 1.0 T-GDI ESSENTIAL Manuell - 2.99%", null, "Hybrid", 2595, 1000, 995, 60, "Kista", [59.4, 17.94], "246652/pc-nc-hyundai-bayon-2026", 1, "", 0),
      HD("Hyundai", "Bayon", "Bayon Essential - Manuell 2,99% i", null, "Bensin", 2695, 3000, 995, 60, "Segeltorp", [59.28, 17.94], "245701/pc-nc-hyundai-bayon-2026", 1, "", 0),
      HD("Hyundai", "Bayon", "Bayon ESSENTIAL 1.0T 90hk Manuell", null, "Bensin", 2895, 1000, 995, 59, "Nacka", [59.31, 18.16], "264452/pc-nc-hyundai-bayon-2027", 1, "", 0),
      HD("Hyundai", "Bayon", "Bayon", null, "Bensin", 2895, 1000, 995, 60, "Södertälje", [59.2, 17.63], "259362/pc-nc-hyundai-bayon-2027", 1, "", 0),
      HD("Hyundai", "Bayon", "Bayon", null, "Bensin", 2895, 3000, 995, 59, "Segeltorp", [59.28, 17.94], "257906/pc-nc-hyundai-bayon-2026", 1, "", 0),
      HD("Hyundai", "Bayon", "Bayon 2,99%", null, "Bensin", 2895, 1000, 995, 60, "Mölndal", [57.66, 12.01], "251567/pc-nc-hyundai-bayon-2027", 1, "", 0),
      HD("Hyundai", "Bayon", "Bayon Essential", null, "Bensin", 2895, 3000, 995, 60, "Segeltorp", [59.28, 17.94], "245678/pc-nc-hyundai-bayon-2026", 1, "", 0),
      HD("Hyundai", "Bayon", "Bayon Essential 100 hk 1.0 T-GDI DCT", null, "Bensin", 2995, 1000, 995, 59, "Nacka", [59.31, 18.16], "264193/pc-nc-hyundai-bayon-2027", 1, "", 0),
      HD("Hyundai", "Bayon", "Bayon Automat", null, "Bensin", 2995, 1000, 995, 60, "Danderyd", [59.4, 18.04], "260377/pc-nc-hyundai-bayon-2027", 1, "", 0),
      HD("Hyundai", "Bayon", "Bayon 1.0 T-GDI", null, "Bensin", 2995, 1000, 995, 59, "Södertälje", [59.2, 17.63], "258950/pc-nc-hyundai-bayon-2027", 1, "", 0),
      HD("Hyundai", "Bayon", "Bayon 2,99%", null, "Hybrid", 2995, 1000, 995, 59, "Segeltorp", [59.28, 17.94], "256546/pc-nc-hyundai-bayon-2026", 1, "", 0),
      HD("Hyundai", "Bayon", "Bayon 2,99%", null, "Hybrid", 2995, 1000, 995, 60, "Danderyd", [59.4, 18.04], "254891/pc-nc-hyundai-bayon-2026", 1, "", 0),
      HD("Hyundai", "Bayon", "Bayon Essential 1.0 T-GDI DCT AUT", null, "Hybrid", 2995, 1000, 995, 59, "Danderyd", [59.4, 18.04], "254706/pc-nc-hyundai-bayon-2026", 1, "", 0),
      HD("Hyundai", "Bayon", "Bayon 2,99%", null, "Bensin", 2995, 1000, 995, 60, "Mölndal", [57.66, 12.01], "251564/pc-nc-hyundai-bayon-2026", 1, "", 0),
      HD("Hyundai", "Bayon", "Bayon", null, "Bensin", 3095, 1000, 995, 59, "Segeltorp", [59.28, 17.94], "256551/pc-nc-hyundai-bayon-2026", 1, "", 0),
      HD("Hyundai", "Bayon", "Bayon Advanced - Automat - 1.0 T-GDI DCT", null, "Bensin", 3095, 3000, 995, 60, "Segeltorp", [59.28, 17.94], "245699/pc-nc-hyundai-bayon-2026", 1, "", 0),
      HD("Hyundai", "IONIQ 3", "IONIQ 3 Trend Standard Range 146hk Tech-paket", null, "El", 3495, 1000, 995, 60, "Nacka", [59.31, 18.16], "264453/pc-nc-hyundai-ioniq-3-2027", 1, "", 1),
      HD("Hyundai", "IONIQ 3", "IONIQ 3", null, "El", 3495, 1000, 995, 60, "Mölndal", [57.66, 12.01], "261541/pc-nc-hyundai-ioniq-3-2027", 1, "", 1),
      HD("Hyundai", "IONIQ 3", "IONIQ 3 STANDARD RANGE 42kWh SELECT", null, "El", 3495, 1000, 995, 60, "Danderyd", [59.4, 18.04], "259582/pc-nc-hyundai-ioniq-3-2027", 1, "", 1),
      HD("Hyundai", "IONIQ 3", "IONIQ 3 2,99%", null, "El", 3495, 1000, 995, 60, "Södertälje", [59.2, 17.63], "259590/pc-nc-hyundai-ioniq-3-2027", 1, "", 1),
      HD("Hyundai", "IONIQ 3", "IONIQ 3 2,99%", null, "El", 3495, 3000, 995, 59, "Segeltorp", [59.28, 17.94], "257914/pc-nc-hyundai-ioniq-3-2027", 1, "", 1),
      HD("Hyundai", "IONIQ 3", "IONIQ 3 Select", null, "El", 3495, 1000, 995, 59, "Segeltorp", [59.28, 17.94], "255791/pc-nc-hyundai-ioniq-3-2027", 1, "", 1),
      HD("Hyundai", "IONIQ 3", "IONIQ 3 Standard range Select", null, "El", 3495, 1000, 995, 59, "Segeltorp", [59.28, 17.94], "255789/pc-nc-hyundai-ioniq-3-2027", 1, "", 1),
      HD("Hyundai", "IONIQ 3", "IONIQ 3 STANDARD RANGE 42kWh SELECT 15", null, "El", 3495, 1000, 995, 60, "Kista", [59.4, 17.94], "255564/pc-nc-hyundai-ioniq-3-2027", 1, "", 1),
      HD("Hyundai", "IONIQ 3", "IONIQ 3 Standard range Select 2,99% i", null, "El", 3495, 1000, 995, 59, "Segeltorp", [59.28, 17.94], "254435/pc-nc-hyundai-ioniq-3-2027", 1, "", 1),
      HD("Hyundai", "IONIQ 3", "IONIQ 3 2,99%", null, "El", 3495, 1000, 995, 59, "Danderyd", [59.4, 18.04], "254409/pc-nc-hyundai-ioniq-3-2027", 1, "", 1),
      HD("Hyundai", "IONIQ 3", "IONIQ 3 Range Select", null, "El", 3495, 3000, 995, 59, "Segeltorp", [59.28, 17.94], "249149/pc-nc-hyundai-ioniq-3-2027", 1, "", 1),
      HD("Hyundai", "IONIQ 3", "IONIQ 3 Standard Range Select 42 kWh", null, "El", 3495, 1000, 995, 60, "Kista", [59.4, 17.94], "248904/pc-nc-hyundai-ioniq-3-2027", 1, "", 1),
      HD("Hyundai", "IONIQ 3", "IONIQ 3 2,99%", null, "El", 3495, 1000, 995, 60, "Mölndal", [57.66, 12.01], "248752/pc-nc-hyundai-ioniq-3-2027", 1, "", 1),
      HD("Hyundai", "IONIQ 3", "IONIQ 3 STANDARD RANGE 42kWh TREND", null, "El", 3695, 1000, 995, 60, "Danderyd", [59.4, 18.04], "264711/pc-nc-hyundai-ioniq-3-2027", 1, "", 1),
      HD("Hyundai", "IONIQ 3", "IONIQ 3 STANDARD RANGE 42kWh TREND", null, "El", 3695, 1000, 995, 60, "Segeltorp", [59.28, 17.94], "263298/pc-nc-hyundai-ioniq-3-2027", 1, "", 1),
      HD("Hyundai", "IONIQ 3", "IONIQ 3 STANDARD RANGE 42kWh TREND", null, "El", 3695, 1000, 995, 60, "Södertälje", [59.2, 17.63], "262941/pc-nc-hyundai-ioniq-3-2027", 1, "", 1),
      HD("Hyundai", "IONIQ 3", "IONIQ 3 2,99%", null, "El", 3695, 1000, 995, 60, "Danderyd", [59.4, 18.04], "248761/pc-nc-hyundai-ioniq-3-2027", 1, "", 1),
      HD("Hyundai", "IONIQ 3", "IONIQ 3 2,99%", null, "El", 3695, 1000, 995, 60, "Mölndal", [57.66, 12.01], "248754/pc-nc-hyundai-ioniq-3-2027", 1, "", 1),
      HD("Hyundai", "IONIQ 3", "IONIQ 3 Standard Range Trend Tech-paket", null, "El", 3867, 1000, 995, 60, "Danderyd", [59.4, 18.04], "265922/pc-nc-hyundai-ioniq-3-2027", 1, "", 1),
      HD("Hyundai", "IONIQ 3", "IONIQ 3 2,99%", null, "El", 3995, 3000, 995, 60, "Segeltorp", [59.28, 17.94], "259629/pc-nc-hyundai-ioniq-3-2027", 1, "", 1),
      HD("Hyundai", "IONIQ 3", "IONIQ 3 2,99%", null, "El", 3995, 1000, 995, 59, "Danderyd", [59.4, 18.04], "254654/pc-nc-hyundai-ioniq-3-2027", 1, "", 1),
      HD("Hyundai", "IONIQ 3", "IONIQ 3 2,99%", null, "El", 3995, 1000, 995, 60, "Mölndal", [57.66, 12.01], "248753/pc-nc-hyundai-ioniq-3-2027", 1, "", 1),
      HD("Hyundai", "IONIQ 3", "IONIQ 3 LONG RANGE 61kWh TREND - RÄCKVIDD 497KM", null, "El", 4195, 1000, 995, 60, "Södertälje", [59.2, 17.63], "262942/pc-nc-hyundai-ioniq-3-2027", 1, "", 1),
      HD("Hyundai", "IONIQ 3", "IONIQ 3 2,99%", null, "El", 4195, 1000, 995, 59, "Danderyd", [59.4, 18.04], "254443/pc-nc-hyundai-ioniq-3-2027", 1, "", 1),
      HD("Hyundai", "IONIQ 3", "IONIQ 3 2,99%", null, "El", 4195, 1000, 995, 60, "Mölndal", [57.66, 12.01], "248755/pc-nc-hyundai-ioniq-3-2027", 1, "", 1),
      HD("Hyundai", "IONIQ 3", "IONIQ 3 2,99%", null, "El", 4795, 1000, 995, 60, "Segeltorp", [59.28, 17.94], "263299/pc-nc-hyundai-ioniq-3-2027", 1, "", 0),
      HD("Hyundai", "IONIQ 3", "IONIQ 3 LONG RANGE 61kWh PRIME", null, "El", 4795, 1000, 995, 60, "Södertälje", [59.2, 17.63], "261561/pc-nc-hyundai-ioniq-3-2027", 1, "", 0),
      HD("Hyundai", "IONIQ 3", "IONIQ 3 LONG RANGE 61kWh PRIME - RÄCKVIDD 497KM", null, "El", 4795, 1000, 995, 60, "Södertälje", [59.2, 17.63], "261545/pc-nc-hyundai-ioniq-3-2027", 1, "", 0),
      HD("Hyundai", "IONIQ 3", "IONIQ 3 LONG RANGE 61kWh PRIME MY27", null, "El", 4795, 1000, 995, 59, "Danderyd", [59.4, 18.04], "257877/pc-nc-hyundai-ioniq-3-2027", 1, "", 0),
      HD("Hyundai", "IONIQ 3", "IONIQ 3 Long Range 61kWh Prime 136hk 2,99%", null, "El", 4795, 1000, 995, 60, "Mölndal", [57.66, 12.01], "257660/pc-nc-hyundai-ioniq-3-2027", 1, "", 0),
      HD("Hyundai", "IONIQ 3", "IONIQ 3 2,99%", null, "El", 4795, 1000, 995, 59, "Danderyd", [59.4, 18.04], "249592/pc-nc-hyundai-ioniq-3-2027", 1, "", 0),
      HD("Hyundai", "IONIQ 3", "IONIQ 3 2,99%", null, "El", 4795, 1000, 995, 60, "Mölndal", [57.66, 12.01], "248757/pc-nc-hyundai-ioniq-3-2027", 1, "", 0),
      HD("Hyundai", "IONIQ 3", "IONIQ 3 Long Range 136hp N Line EVO Pano Komfort-Pkt", null, "El", 4995, 1000, 995, 60, "Södertälje", [59.2, 17.63], "264266/pc-nc-hyundai-ioniq-3-2027", 1, "", 0),
      HD("Hyundai", "IONIQ 3", "IONIQ 3 Long Range 136hp N Line EVO Pano Komfort-Pkt", null, "El", 4995, 1000, 995, 60, "Mölndal", [57.66, 12.01], "262844/pc-nc-hyundai-ioniq-3-2027", 1, "", 0),
      HD("Hyundai", "IONIQ 3", "IONIQ 3 LONG RANGE 61kWh N-LINE EVO - 2,99%", null, "El", 4995, 1000, 995, 60, "Segeltorp", [59.28, 17.94], "263300/pc-nc-hyundai-ioniq-3-2027", 1, "", 0),
      HD("Hyundai", "IONIQ 3", "IONIQ 3 LONG RANGE 61kWh N-LINE EVO - 2,99%", null, "El", 4995, 1000, 995, 59, "Danderyd", [59.4, 18.04], "258743/pc-nc-hyundai-ioniq-3-2027", 1, "", 0),
      HD("Hyundai", "IONIQ 3", "IONIQ 3 Long Range N-Line 2,99%", null, "El", 4995, 1000, 995, 59, "Segeltorp", [59.28, 17.94], "256071/pc-nc-hyundai-ioniq-3-2027", 1, "", 0),
      HD("Hyundai", "IONIQ 3", "IONIQ 3 2,99%", null, "El", 4995, 1000, 995, 60, "Danderyd", [59.4, 18.04], "248763/pc-nc-hyundai-ioniq-3-2027", 1, "", 0),
      HD("Hyundai", "IONIQ 3", "IONIQ 3 2,99%", null, "El", 4995, 1000, 995, 60, "Mölndal", [57.66, 12.01], "248759/pc-nc-hyundai-ioniq-3-2027", 1, "", 0),
      HD("Hyundai", "IONIQ 3", "IONIQ 3 LONG RANGE N LINE EVO PANO KOMFORTPAKET", null, "El", 5468, 1000, 995, 60, "Kista", [59.4, 17.94], "255164/pc-nc-hyundai-ioniq-3-2027", 1, "", 0),
      HD("Hyundai", "IONIQ 5", "IONIQ 5 RWD", null, "El", 4495, 1000, 995, 60, "Södertälje", [59.2, 17.63], "265213/pc-nc-hyundai-ioniq-5-2027", 1, "", 1),
      HD("Hyundai", "IONIQ 5", "IONIQ 5 Essential RWD 228hk / 84 kWh", null, "El", 4495, 1000, 995, 60, "Nacka", [59.31, 18.16], "264449/pc-nc-hyundai-ioniq-5-2027", 1, "", 1),
      HD("Hyundai", "IONIQ 5", "IONIQ 5 RWD", null, "El", 4495, 1000, 995, 60, "Segeltorp", [59.28, 17.94], "263301/pc-nc-hyundai-ioniq-5-2027", 1, "", 1),
      HD("Hyundai", "IONIQ 5", "IONIQ 5", null, "El", 4495, 1000, 995, 60, "Segeltorp", [59.28, 17.94], "263291/pc-nc-hyundai-ioniq-5-2026", 1, "", 1),
      HD("Hyundai", "IONIQ 5", "IONIQ 5 ESSENTIAL 84kWh 228Hk", null, "El", 4495, 1000, 995, 60, "Södertälje", [59.2, 17.63], "262949/pc-nc-hyundai-ioniq-5-2027", 1, "", 1),
      HD("Hyundai", "IONIQ 5", "IONIQ 5 ESSENTIAL LONG RANGE 84kWh RWD - FAST MÅNADSAVGIFT", null, "El", 4495, 1000, 995, 60, "Danderyd", [59.4, 18.04], "260411/pc-nc-hyundai-ioniq-5-2027", 1, "", 1),
      HD("Hyundai", "IONIQ 5", "IONIQ 5 84 kWh RWD 228hk", null, "El", 4495, 1000, 995, 60, "Mölndal", [57.66, 12.01], "259617/pc-nc-hyundai-ioniq-5-2027", 1, "", 1),
      HD("Hyundai", "IONIQ 5", "IONIQ 5 ESSENTIAL 84kWh 228Hk", null, "El", 4495, 1000, 995, 60, "Danderyd", [59.4, 18.04], "259091/pc-nc-hyundai-ioniq-5-2027", 1, "", 1),
      HD("Hyundai", "IONIQ 5", "IONIQ 5 84 kWh RWD 228hk Essential", null, "El", 4495, 1000, 995, 60, "Mölndal", [57.66, 12.01], "256061/pc-nc-hyundai-ioniq-5-2027", 1, "", 1),
      HD("Hyundai", "IONIQ 5", "IONIQ 5 84 kWh RWD 228hk Essential 2,99%", null, "El", 4795, 1000, 995, 60, "Mölndal", [57.66, 12.01], "257426/pc-nc-hyundai-ioniq-5-2027", 1, "", 1),
      HD("Hyundai", "IONIQ 5", "IONIQ 5 84 kWh RWD - Essential", null, "El", 4495, 1000, 995, 59, "Segeltorp", [59.28, 17.94], "254451/pc-nc-hyundai-ioniq-5-2027", 1, "", 1),
      HD("Hyundai", "IONIQ 5", "IONIQ 5 RWD 84KWH Essential", null, "El", 4495, 1000, 995, 59, "Segeltorp", [59.28, 17.94], "254401/pc-nc-hyundai-ioniq-5-2026", 1, "", 1),
      HD("Hyundai", "IONIQ 5", "IONIQ 5 RWD ESSENTIAL 84KWH 2.99%", null, "El", 4495, 1000, 995, 60, "Kista", [59.4, 17.94], "250555/pc-nc-hyundai-ioniq-5-2027", 1, "", 1),
      HD("Hyundai", "IONIQ 5", "IONIQ 5", null, "El", 4795, 1000, 995, 60, "Södertälje", [59.2, 17.63], "261566/pc-nc-hyundai-ioniq-5-2026", 1, "", 0),
      HD("Hyundai", "IONIQ 5", "IONIQ 5 84 kWh RWD 228hk", null, "El", 4795, 1000, 995, 60, "Södertälje", [59.2, 17.63], "259611/pc-nc-hyundai-ioniq-5-2027", 1, "", 0),
      HD("Hyundai", "IONIQ 5", "IONIQ 5 ESSENTIAL 84 kWh AWD 325Hk", null, "El", 4995, 1000, 995, 60, "Danderyd", [59.4, 18.04], "254010/pc-nc-hyundai-ioniq-5-2027", 1, "", 0),
      HD("Hyundai", "IONIQ 5", "IONIQ 5", null, "El", 5095, 1000, 995, 59, "Segeltorp", [59.28, 17.94], "255802/pc-nc-hyundai-ioniq-5-2027", 1, "", 0),
      HD("Hyundai", "IONIQ 5", "IONIQ 5 AWD 84KWH ADVANCED 2.99%", null, "El", 5095, 1000, 995, 60, "Kista", [59.4, 17.94], "250576/pc-nc-hyundai-ioniq-5-2027", 1, "", 0),
      HD("Hyundai", "IONIQ 5", "IONIQ 5 84 kWh AWD ADVANCED 2.99%", null, "El", 5095, 1000, 995, 60, "Kista", [59.4, 17.94], "247186/pc-nc-hyundai-ioniq-5-2027", 1, "", 0),
      HD("Hyundai", "IONIQ 5", "IONIQ 5 Advanced - 84 kWh", null, "El", 5195, 1000, 995, 60, "Danderyd", [59.4, 18.04], "255823/pc-nc-hyundai-ioniq-5-2027", 1, "", 0),
      HD("Hyundai", "IONIQ 5", "IONIQ 5 Advanced - 84 kWh", null, "El", 5395, 1000, 995, 60, "Södertälje", [59.2, 17.63], "259250/pc-nc-hyundai-ioniq-5-2027", 1, "", 0),
      HD("Hyundai", "IONIQ 5", "IONIQ 5 2,99%", null, "El", 5395, 1000, 995, 60, "Mölndal", [57.66, 12.01], "247947/pc-nc-hyundai-ioniq-5-2027", 1, "", 0),
      HD("Hyundai", "IONIQ 5", "IONIQ 5 EV - AWD - ADVANCE", null, "El", 5395, 3000, 995, 60, "Segeltorp", [59.28, 17.94], "237720/pc-nc-hyundai-ioniq-5-2027", 1, "", 0),
      HD("Hyundai", "IONIQ 5", "IONIQ 5 Essential - Panoramatak - 84 kWh - AWD", null, "El", 5499, 1000, 995, 60, "Danderyd", [59.4, 18.04], "264112/pc-nc-hyundai-ioniq-5-2027", 1, "", 0),
      HD("Hyundai", "IONIQ 5", "IONIQ 5 2,99%", null, "El", 5575, 1000, 995, 60, "Danderyd", [59.4, 18.04], "253559/pc-nc-hyundai-ioniq-5-2027", 1, "", 0),
      HD("Hyundai", "IONIQ 5", "IONIQ 5 84 KWH AWD 325HK 2.99%", null, "El", 5695, 1000, 995, 60, "Kista", [59.4, 17.94], "246647/pc-nc-hyundai-ioniq-5-2026", 1, "", 0),
      HD("Hyundai", "IONIQ 5", "IONIQ 5 84kWh - AWD - ADVANCED - TECH+KOMFORT PAKET", null, "El", 5760, 1000, 995, 59, "Danderyd", [59.4, 18.04], "258122/pc-nc-hyundai-ioniq-5-2027", 1, "", 0),
      HD("Hyundai", "IONIQ 5", "IONIQ 5 84 kWh AWD N Line 325hk", null, "El", 6095, 1000, 995, 60, "Mölndal", [57.66, 12.01], "233351/pc-nc-hyundai-ioniq-5-2027", 1, "", 0),
      HD("Hyundai", "IONIQ 5", "IONIQ 5 2,99%", null, "El", 6095, 1000, 995, 60, "Mölndal", [57.66, 12.01], "241234/pc-nc-hyundai-ioniq-5-2027", 1, "", 0),
      HD("Hyundai", "IONIQ 5", "IONIQ 5 84 kWh AWD N Line 325hk Hedin Edition", null, "El", 6095, 1000, 995, 60, "Mölndal", [57.66, 12.01], "233344/pc-nc-hyundai-ioniq-5-2027", 1, "", 0),
      HD("Hyundai", "IONIQ 5", "IONIQ 5 2,99%", null, "El", 6372, 1000, 995, 60, "Danderyd", [59.4, 18.04], "233527/pc-nc-hyundai-ioniq-5-2027", 1, "", 0),
      HD("Hyundai", "IONIQ 5", "IONIQ 5 84kWh - AWD - N LINE - TECH PAKET - PANORAMA - ULTIMATE RED", null, "El", 6403, 1000, 995, 59, "Danderyd", [59.4, 18.04], "258120/pc-nc-hyundai-ioniq-5-2027", 1, "", 0),
      HD("Hyundai", "IONIQ 9", "IONIQ 9 Long Range AWD CALLIGRAPHY 110kWh/600km", null, "El", 6995, 1000, 995, 59, "Nacka", [59.31, 18.16], "264454/pc-nc-hyundai-ioniq-9-2027", 1, "", 0),
      HD("Hyundai", "IONIQ 9", "IONIQ 9 Essential RWD 110kWh", null, "El", 6995, 1000, 995, 60, "Kista", [59.4, 17.94], "246847/pc-nc-hyundai-ioniq-9-2027", 1, "", 0),
      HD("Hyundai", "IONIQ 9", "IONIQ 9 ADVANCED 110 kWh AWD 7-SITS 313Hk", null, "El", 7495, 1000, 995, 60, "Danderyd", [59.4, 18.04], "261612/pc-nc-hyundai-ioniq-9-2025", 1, "", 0),
      HD("Hyundai", "IONIQ 9", "IONIQ 9 Calligraphy line AWD 110kWh 313Hk 7-sits - HEDIN EDITION", null, "El", 7595, 1000, 995, 60, "Segeltorp", [59.28, 17.94], "262793/pc-nc-hyundai-ioniq-9-2027", 1, "", 0),
      HD("Hyundai", "IONIQ 9", "IONIQ 9 Calligraphy Line AWD 7-Sits", null, "El", 7595, 1000, 995, 60, "Danderyd", [59.4, 18.04], "262271/pc-nc-hyundai-ioniq-9-2027", 1, "", 0),
      HD("Hyundai", "IONIQ 9", "IONIQ 9 110kWh AWD 313Hk CALLIGRAPHY LINE 7-SITS", null, "El", 7595, 1000, 995, 60, "Danderyd", [59.4, 18.04], "261605/pc-nc-hyundai-ioniq-9-2027", 1, "", 0),
      HD("Hyundai", "IONIQ 9", "IONIQ 9 Calligraphy line AWD 110kWh 313Hk 7-sits - HEDIN EDITION", null, "El", 7595, 1000, 995, 60, "Danderyd", [59.4, 18.04], "260609/pc-nc-hyundai-ioniq-9-2027", 1, "", 0),
      HD("Hyundai", "IONIQ 9", "IONIQ 9 AWD 110kwh Calligraphy", null, "El", 7595, 1000, 995, 59, "Segeltorp", [59.28, 17.94], "252726/pc-nc-hyundai-ioniq-9-2027", 1, "", 0),
      HD("Hyundai", "IONIQ 9", "IONIQ 9 Calligraphy Line AWD 110.3 kWh Long Range 313hk", null, "El", 7595, 1000, 995, 60, "Mölndal", [57.66, 12.01], "251516/pc-nc-hyundai-ioniq-9-2026", 1, "", 0),
      HD("Hyundai", "IONIQ 9", "IONIQ 9 Calligraphy 6 sits", null, "El", 7595, 3000, 995, 59, "Segeltorp", [59.28, 17.94], "249408/pc-nc-hyundai-ioniq-9-2026", 1, "", 0),
      HD("Hyundai", "IONIQ 9", "IONIQ 9 CALLIGRAPHY LINE 110 kWh AWD 7-SITS", null, "El", 7595, 1000, 995, 60, "Danderyd", [59.4, 18.04], "249343/pc-nc-hyundai-ioniq-9-2027", 1, "", 0),
      HD("Hyundai", "IONIQ 9", "IONIQ 9 AWD CALLIGRAPHY LINE 6S HEDIN EDITION", null, "El", 7595, 1000, 995, 60, "Kista", [59.4, 17.94], "246749/pc-nc-hyundai-ioniq-9-2026", 1, "", 0),
      HD("Hyundai", "IONIQ 9", "IONIQ 9 Calligraphy Line - 110 kWh - Fyrhjulsdrift", null, "El", 7595, 1000, 995, 60, "Danderyd", [59.4, 18.04], "237558/pc-nc-hyundai-ioniq-9-2027", 1, "", 0),
      HD("Hyundai", "IONIQ 9", "IONIQ 9 ADVANCED AWD 7-SITS 110 kWH 307HK LAGER", null, "El", 7682, 1000, 995, 60, "Kista", [59.4, 17.94], "265695/pc-nc-hyundai-ioniq-9-2027", 1, "", 0),
      HD("Hyundai", "IONIQ 9", "IONIQ 9 Calligraphy Line - 110 kWh - Fyrhjulsdrift - 7 sätes", null, "El", 7691, 1000, 995, 59, "Segeltorp", [59.28, 17.94], "237709/pc-nc-hyundai-ioniq-9-2026", 1, "", 0),
      HD("Hyundai", "IONIQ 9", "IONIQ 9 CALLIGRAPHY LINE AWD 110kWh 7-SITS - IONOSPHERE GREEN PEARL", null, "El", 7759, 1000, 995, 60, "Danderyd", [59.4, 18.04], "252939/pc-nc-hyundai-ioniq-9-2027", 1, "", 0),
      HD("Hyundai", "IONIQ 9", "IONIQ 9 CALLIGRAGPY LINE AWD 7-SITS 313HK - 2,99%", null, "El", 7782, 1000, 995, 60, "Kista", [59.4, 17.94], "264018/pc-nc-hyundai-ioniq-9-2027", 1, "", 0),
      HD("Hyundai", "IONIQ 9", "IONIQ 9 AWD 435Hk 110 kWh CALLIGRAPHY PERFORMANCE 6-SITS", null, "El", 7795, 1000, 995, 60, "Danderyd", [59.4, 18.04], "261608/pc-nc-hyundai-ioniq-9-2027", 1, "", 0),
      HD("Hyundai", "IONIQ 9", "IONIQ 9 PERFORMANCE 435Hk CALLIGRAPHY LINE AWD 110kWh 7-SITS", null, "El", 7795, 1000, 995, 59, "Danderyd", [59.4, 18.04], "259023/pc-nc-hyundai-ioniq-9-2027", 1, "", 0),
      HD("Hyundai", "IONIQ 9", "IONIQ 9 AWD - Calligraphy Line", null, "El", 7795, 1000, 995, 60, "Segeltorp", [59.28, 17.94], "237710/pc-nc-hyundai-ioniq-9-2026", 1, "", 0),
      HD("Hyundai", "IONIQ 9", "IONIQ 9 AWD 110kWh Calligraphy Black 313hk 7 Sits", null, "El", 7995, 3000, 995, 60, "Södertälje", [59.2, 17.63], "259622/pc-nc-hyundai-ioniq-9-2027", 1, "", 0),
      HD("Hyundai", "IONIQ 9", "IONIQ 9 AWD 110kWh Calligraphy Black 313hk 7 Sits", null, "El", 7995, 1000, 995, 60, "Mölndal", [57.66, 12.01], "256062/pc-nc-hyundai-ioniq-9-2027", 1, "", 0),
      HD("Hyundai", "IONIQ 9", "IONIQ 9 Calligraphy Line AWD 110.3 kWh Long Range 313hk", null, "El", 7995, 1000, 995, 60, "Mölndal", [57.66, 12.01], "249344/pc-nc-hyundai-ioniq-9-2027", 1, "", 0),
      HD("Hyundai", "IONIQ 9", "IONIQ 9 Calligraphy Black Line 110 kWh", null, "El", 7995, 1000, 995, 60, "Danderyd", [59.4, 18.04], "246862/pc-nc-hyundai-ioniq-9-2027", 1, "", 0),
      HD("Hyundai", "Kona", "Kona HYBRID 2.99%", "kona", "Hybrid", 3395, 1000, 995, 60, "Kista", [59.4, 17.94], "246021/pc-nc-hyundai-kona-2026", 1, "", 0),
      HD("Hyundai", "Kona", "Kona Essential Hybrid 1.6 GDI 129 hk", "kona", "Hybrid", 3395, 1000, 995, 60, "Nacka", [59.31, 18.16], "262612/pc-nc-hyundai-kona-2027", 1, "", 0),
      HD("Hyundai", "Kona", "Kona HEV HYBRID AUTOMAT - FAST MÅNADSKOSTNAD", "kona", "Hybrid", 3395, 1000, 995, 60, "Danderyd", [59.4, 18.04], "260387/pc-nc-hyundai-kona-2027", 1, "", 0),
      HD("Hyundai", "Kona", "Kona ESSENTIAL HYBRID HEV AUTOMAT", "kona", "Hybrid", 3395, 1000, 995, 60, "Danderyd", [59.4, 18.04], "251021/pc-nc-hyundai-kona-2027", 1, "", 0),
      HD("Hyundai", "Kona", "Kona 2,99%", "kona", "Hybrid", 3395, 1000, 995, 60, "Danderyd", [59.4, 18.04], "246894/pc-nc-hyundai-kona-2027", 1, "", 0),
      HD("Hyundai", "Kona", "Kona HEV 1.6 GDI DCT ADVANCED", "kona", "Hybrid", 3595, 1000, 995, 60, "Södertälje", [59.2, 17.63], "258948/pc-nc-hyundai-kona-2027", 1, "", 0),
      HD("Hyundai", "Kona", "Kona 2,99%", "kona", "Hybrid", 3695, 1000, 995, 60, "Mölndal", [57.66, 12.01], "251518/pc-nc-hyundai-kona-2027", 1, "", 0),
      HD("Hyundai", "Kona", "Kona 2,99%", "kona", "Hybrid", 3838, 1000, 995, 60, "Danderyd", [59.4, 18.04], "247958/pc-nc-hyundai-kona-2026", 1, "", 0),
      HD("Hyundai", "Santa Fe", "Santa Fe ADVANCED AWD 288Hk PLUG-IN HYBRID 7-SITS", null, "Laddhybrid", 5995, 1000, 995, 60, "Södertälje", [59.2, 17.63], "265216/pc-nc-hyundai-santa-fe-2027", 1, "", 0),
      HD("Hyundai", "Santa Fe", "Santa Fe PLUG-IN HYBRID ADVANCED 4WD 7-SITS", null, "Laddhybrid", 5995, 1000, 995, 60, "Kista", [59.4, 17.94], "263458/pc-nc-hyundai-santa-fe-2027", 1, "", 0),
      HD("Hyundai", "Santa Fe", "Santa Fe ADVANCED AWD 288Hk PLUG-IN HYBRID 7-SITS", null, "Laddhybrid", 5995, 1000, 995, 60, "Danderyd", [59.4, 18.04], "254243/pc-nc-hyundai-santa-fe-2027", 1, "", 0),
      HD("Hyundai", "Santa Fe", "Santa Fe Calligraphy Line - Plug-In Hybrid - Fyrhjulsdrift - 6 sätes", null, "Laddhybrid", 5995, 1000, 995, 60, "Södertälje", [59.2, 17.63], "259252/pc-nc-hyundai-santa-fe-2027", 1, "", 0),
      HD("Hyundai", "Santa Fe", "Santa Fe 2,99%", null, "Laddhybrid", 5995, 1000, 995, 60, "Södertälje", [59.2, 17.63], "259624/pc-nc-hyundai-santa-fe-2027", 1, "", 0),
      HD("Hyundai", "Santa Fe", "Santa Fe PHEV AWD Advanced 2,99% i", null, "Laddhybrid", 5995, 1000, 995, 59, "Segeltorp", [59.28, 17.94], "254415/pc-nc-hyundai-santa-fe-2027", 1, "", 0),
      HD("Hyundai", "Santa Fe", "Santa Fe PHEV Calligraphy Line 4WD HEDIN EDITION", null, "Laddhybrid", 5995, 1000, 995, 60, "Kista", [59.4, 17.94], "250573/pc-nc-hyundai-santa-fe-2027", 1, "", 0),
      HD("Hyundai", "Santa Fe", "Santa Fe PHEV 4WD CALLIGRAPHY LINE HEDIN EDITION", null, "Laddhybrid", 5995, 1000, 995, 60, "Kista", [59.4, 17.94], "250440/pc-nc-hyundai-santa-fe-2027", 1, "", 0),
      HD("Hyundai", "Santa Fe", "Santa Fe PHEV Calligraphy 4WD HEDIN EDITION", null, "Laddhybrid", 5995, 1000, 995, 60, "Kista", [59.4, 17.94], "250434/pc-nc-hyundai-santa-fe-2027", 1, "", 0),
      HD("Hyundai", "Santa Fe", "Santa Fe ADVANCED AWD PHEV 7-SITS", null, "Laddhybrid", 5995, 1000, 995, 60, "Danderyd", [59.4, 18.04], "247044/pc-nc-hyundai-santa-fe-2026", 1, "", 0),
      HD("Hyundai", "Santa Fe", "Santa Fe PHEV 4WD 7-sits 2,99%", null, "Laddhybrid", 5995, 1000, 995, 60, "Kista", [59.4, 17.94], "246848/pc-nc-hyundai-santa-fe-2027", 1, "", 0),
      HD("Hyundai", "Santa Fe", "Santa Fe PHEV 7-SITS 4WD CALLIGRAPHY LINE HEDIN EDITION", null, "Laddhybrid", 5995, 1000, 995, 60, "Kista", [59.4, 17.94], "246665/pc-nc-hyundai-santa-fe-2026", 1, "", 0),
      HD("Hyundai", "Santa Fe", "Santa Fe 2,99%", null, "Laddhybrid", 6595, 1000, 995, 60, "Mölndal", [57.66, 12.01], "246446/pc-nc-hyundai-santa-fe-2027", 1, "", 0),
      HD("Hyundai", "Santa Fe", "Santa Fe PHEV AWD Calligraphy", null, "Laddhybrid", 5995, 1000, 995, 60, "Segeltorp", [59.28, 17.94], "237711/pc-nc-hyundai-santa-fe-2026", 1, "", 0),
      HD("Hyundai", "Santa Fe", "Santa Fe 2,99%", null, "Laddhybrid", 5995, 1000, 995, 60, "Danderyd", [59.4, 18.04], "237559/pc-nc-hyundai-santa-fe-2027", 1, "", 0),
      HD("Hyundai", "Santa Fe", "Santa Fe PHEV AWD, Calligraphy+", null, "Laddhybrid", 6185, 3000, 995, 60, "Segeltorp", [59.28, 17.94], "237717/pc-nc-hyundai-santa-fe-2026", 1, "", 0),
      HD("Hyundai", "Santa Fe", "Santa Fe PHEV AWD, Calligraphy", null, "Laddhybrid", 6495, 3000, 995, 59, "Segeltorp", [59.28, 17.94], "249963/pc-nc-hyundai-santa-fe-2026", 1, "", 0),
      HD("Hyundai", "Santa Fe", "Santa Fe Calligraphy Line PHEV AWD 288hk 7-sits", null, "Laddhybrid", 6595, 1000, 995, 60, "Nacka", [59.31, 18.16], "264191/pc-nc-hyundai-santa-fe-2027", 1, "", 0),
      HD("Hyundai", "Santa Fe", "Santa Fe 2,99% PHEV 4WD Calligraphy Line", null, "Laddhybrid", 6595, 1000, 995, 60, "Södertälje", [59.2, 17.63], "263146/pc-nc-hyundai-santa-fe-2027", 1, "", 0),
      HD("Hyundai", "Santa Fe", "Santa Fe Calligraphy Line AWD Plug-In Hybrid 7-Sits 288Hk", null, "Laddhybrid", 6595, 1000, 995, 60, "Segeltorp", [59.28, 17.94], "262792/pc-nc-hyundai-santa-fe-2026", 1, "", 0),
      HD("Hyundai", "Santa Fe", "Santa Fe Calligraphy Line AWD Plug-In Hybrid 7-Sits 288Hk", null, "Laddhybrid", 6595, 1000, 995, 60, "Danderyd", [59.4, 18.04], "262653/pc-nc-hyundai-santa-fe-2026", 1, "", 0),
      HD("Hyundai", "Santa Fe", "Santa Fe Hyundai SANTA FE Calligraphy AWD Plug-In Hybrid 6-Sits 288Hk", null, "Laddhybrid", 6595, 1000, 995, 60, "Danderyd", [59.4, 18.04], "259202/pc-nc-hyundai-santa-fe-2027", 1, "", 0),
      HD("Hyundai", "Santa Fe", "Santa Fe AWD CALLIGRAPHY PLUG-IN 6 alt 7-SITS - EARTHY BRASS MATT", null, "Laddhybrid", 6595, 1000, 995, 59, "Danderyd", [59.4, 18.04], "258286/pc-nc-hyundai-santa-fe-2027", 1, "", 0),
      HD("Hyundai", "Santa Fe", "Santa Fe 2,99% PHEV 4WD Calligraphy Line", null, "Laddhybrid", 6595, 1200, 995, 60, "Mölndal", [57.66, 12.01], "254403/pc-nc-hyundai-santa-fe-2026", 1, "", 0),
      HD("Hyundai", "Santa Fe", "Santa Fe 2,99 %", null, "Laddhybrid", 6595, 1000, 995, 60, "Mölndal", [57.66, 12.01], "254405/pc-nc-hyundai-santa-fe-2027", 1, "", 0),
      HD("Hyundai", "Santa Fe", "Santa Fe 2,99%", null, "Laddhybrid", 6595, 1000, 995, 60, "Danderyd", [59.4, 18.04], "251023/pc-nc-hyundai-santa-fe-2027", 1, "", 0),
      HD("Hyundai", "Santa Fe", "Santa Fe PHEV AWD Calligraphy 2,99% i", null, "Laddhybrid", 6795, 3000, 995, 59, "Segeltorp", [59.28, 17.94], "257907/pc-nc-hyundai-santa-fe-2027", 1, "", 0),
      HD("Hyundai", "Santa Fe", "Santa Fe PHEV AWD Calligraphy", null, "Laddhybrid", 6795, 1000, 995, 59, "Segeltorp", [59.28, 17.94], "249967/pc-nc-hyundai-santa-fe-2027", 1, "", 0),
      HD("Hyundai", "Santa Fe", "Santa Fe 2,99%", null, "Laddhybrid", 6916, 3000, 995, 59, "Segeltorp", [59.28, 17.94], "255818/pc-nc-hyundai-santa-fe-2027", 1, "", 0),
      HD("Hyundai", "Tucson", "Tucson ESSENTIAL HYBRID HEV 239Hk", "tucson", "Hybrid", 3495, 1000, 995, 60, "Danderyd", [59.4, 18.04], "266726/pc-nc-hyundai-tucson-2027", 1, "", 0),
      HD("Hyundai", "Tucson", "Tucson Essential Hybrid AWD 239hk", "tucson", "Hybrid", 3495, 1000, 995, 60, "Nacka", [59.31, 18.16], "262310/pc-nc-hyundai-tucson-2027", 1, "", 0),
      HD("Hyundai", "Tucson", "Tucson ESSENTIAL HYBRID HEV", "tucson", "Hybrid", 3495, 1000, 995, 60, "Södertälje", [59.2, 17.63], "261542/pc-nc-hyundai-tucson-2027", 1, "", 0),
      HD("Hyundai", "Tucson", "Tucson Hybrid 239hk 4WD Essential", "tucson", "Hybrid", 3495, 1000, 995, 60, "Mölndal", [57.66, 12.01], "261537/pc-nc-hyundai-tucson-2027", 1, "", 0),
      HD("Hyundai", "Tucson", "Tucson ESSENTIAL 2WD HEV HYBRID", "tucson", "Hybrid", 3495, 3000, 995, 60, "Segeltorp", [59.28, 17.94], "260579/pc-nc-hyundai-tucson-2026", 1, "", 0),
      HD("Hyundai", "Tucson", "Tucson ESSENTIAL 2WD HEV HYBRID", "tucson", "Hybrid", 3495, 1000, 995, 60, "Danderyd", [59.4, 18.04], "259021/pc-nc-hyundai-tucson-2026", 1, "", 0),
      HD("Hyundai", "Tucson", "Tucson HYBRID ESSENTIAL 2WD HEDIN-EDITION", "tucson", "Hybrid", 3495, 1000, 995, 60, "Kista", [59.4, 17.94], "258758/pc-nc-hyundai-tucson-2027", 1, "", 0),
      HD("Hyundai", "Tucson", "Tucson HYBRID 4WD ESSENTIAL", "tucson", "Hybrid", 3595, 1000, 995, 60, "Södertälje", [59.2, 17.63], "261091/pc-nc-hyundai-tucson-2027", 1, "", 0),
      HD("Hyundai", "Tucson", "Tucson HEV AWD", "tucson", "Hybrid", 3595, 1000, 995, 60, "Danderyd", [59.4, 18.04], "260606/pc-nc-hyundai-tucson-2027", 1, "", 0),
      HD("Hyundai", "Tucson", "Tucson ESSENTIAL 1.6 HYBRID HEV 239Hk 4WD", "tucson", "Hybrid", 3595, 1000, 995, 59, "Danderyd", [59.4, 18.04], "249384/pc-nc-hyundai-tucson-2026", 1, "", 0),
      HD("Hyundai", "Tucson", "Tucson Essential PHEV AWD 288hk", "tucson", "Laddhybrid", 3695, 1000, 995, 60, "Nacka", [59.31, 18.16], "264190/pc-nc-hyundai-tucson-2027", 1, "", 0),
      HD("Hyundai", "Tucson", "Tucson Plug-in Hybrid 2wd Essential", "tucson", "Laddhybrid", 3695, 1000, 995, 60, "Södertälje", [59.2, 17.63], "263297/pc-nc-hyundai-tucson-2027", 1, "", 0),
      HD("Hyundai", "Tucson", "Tucson Plug-in hybrid AWD", "tucson", "Laddhybrid", 3695, 1000, 995, 60, "Segeltorp", [59.28, 17.94], "263295/pc-nc-hyundai-tucson-2026", 1, "", 0),
      HD("Hyundai", "Tucson", "Tucson ESSENTIAL PHEV", "tucson", "Laddhybrid", 3695, 1000, 995, 60, "Södertälje", [59.2, 17.63], "261151/pc-nc-hyundai-tucson-2027", 1, "", 0),
      HD("Hyundai", "Tucson", "Tucson", "tucson", "Laddhybrid", 3695, 3000, 995, 60, "Segeltorp", [59.28, 17.94], "260571/pc-nc-hyundai-tucson-2027", 1, "", 0),
      HD("Hyundai", "Tucson", "Tucson PHEV 288hk AWD Essential", "tucson", "Laddhybrid", 3795, 1000, 995, 60, "Södertälje", [59.2, 17.63], "260149/pc-nc-hyundai-tucson-2027", 1, "", 0),
      HD("Hyundai", "Tucson", "Tucson ESSENTIAL Plug-in Hybrid AWD", "tucson", "Laddhybrid", 3795, 1000, 995, 60, "Södertälje", [59.2, 17.63], "259539/pc-nc-hyundai-tucson-2027", 1, "", 0),
      HD("Hyundai", "Tucson", "Tucson Plug-in Hybrid 2wd Essential", "tucson", "Laddhybrid", 3695, 1000, 995, 59, "Segeltorp", [59.28, 17.94], "253515/pc-nc-hyundai-tucson-2027", 1, "", 0),
      HD("Hyundai", "Tucson", "Tucson PHEV ESSENTIAL 2WD HEDIN-EDITION", "tucson", "Hybrid", 3695, 1000, 995, 60, "Kista", [59.4, 17.94], "250575/pc-nc-hyundai-tucson-2027", 1, "", 0),
      HD("Hyundai", "Tucson", "Tucson PLUG-IN HYBRID ESSENTIAL HEDIN-EDITION", "tucson", "Laddhybrid", 3695, 1000, 995, 60, "Kista", [59.4, 17.94], "250018/pc-nc-hyundai-tucson-2027", 1, "", 0),
      HD("Hyundai", "Tucson", "Tucson ESSENTIAL PLUG-IN HYBRID 4WD 288Hk - OMG", "tucson", "Laddhybrid", 3795, 1000, 995, 60, "Danderyd", [59.4, 18.04], "263703/pc-nc-hyundai-tucson-2026", 1, "", 0),
      HD("Hyundai", "Tucson", "Tucson ESSENTIAL PHEV 4WD 288Hk - HEDIN EDITION", "tucson", "Laddhybrid", 3795, 1000, 995, 60, "Danderyd", [59.4, 18.04], "262976/pc-nc-hyundai-tucson-2027", 1, "", 0),
      HD("Hyundai", "Tucson", "Tucson PHEV AWD", "tucson", "Laddhybrid", 3795, 1000, 995, 60, "Segeltorp", [59.28, 17.94], "262795/pc-nc-hyundai-tucson-2027", 1, "", 0),
      HD("Hyundai", "Tucson", "Tucson PHEV AWD", "tucson", "Laddhybrid", 3795, 1000, 995, 60, "Danderyd", [59.4, 18.04], "260616/pc-nc-hyundai-tucson-2027", 1, "", 0),
      HD("Hyundai", "Tucson", "Tucson PHEV 4WD Essential", "tucson", "Laddhybrid", 3795, 3000, 995, 60, "Södertälje", [59.2, 17.63], "260147/pc-nc-hyundai-tucson-2027", 1, "", 0),
      HD("Hyundai", "Tucson", "Tucson PHEV", "tucson", "Laddhybrid", 3795, 1000, 995, 60, "Danderyd", [59.4, 18.04], "259815/pc-nc-hyundai-tucson-2027", 1, "", 0),
      HD("Hyundai", "Tucson", "Tucson PHEV 4WD Essential", "tucson", "Laddhybrid", 3795, 1000, 995, 60, "Mölndal", [57.66, 12.01], "259616/pc-nc-hyundai-tucson-2027", 1, "", 0),
      HD("Hyundai", "Tucson", "Tucson Fast Månadskostnad - Plug-in Hybrid - AWD", "tucson", "Laddhybrid", 3795, 1000, 995, 60, "Danderyd", [59.4, 18.04], "259141/pc-nc-hyundai-tucson-2027", 1, "", 0),
      HD("Hyundai", "Tucson", "Tucson ESSENTIAL PLUG-IN HYBRID 4WD 288Hk", "tucson", "Laddhybrid", 3795, 1000, 995, 60, "Danderyd", [59.4, 18.04], "259017/pc-nc-hyundai-tucson-2027", 1, "", 0),
      HD("Hyundai", "Tucson", "Tucson PHEV AWD HEDIN EDITION", "tucson", "Laddhybrid", 3795, 1000, 995, 60, "Danderyd", [59.4, 18.04], "259011/pc-nc-hyundai-tucson-2027", 1, "", 0),
      HD("Hyundai", "Tucson", "Tucson Plug-in hybrid AWD Essential", "tucson", "Laddhybrid", 3795, 1000, 995, 59, "Segeltorp", [59.28, 17.94], "254441/pc-nc-hyundai-tucson-2026", 1, "", 0),
      HD("Hyundai", "Tucson", "Tucson PHEV ESSENTIAL 4WD HEDIN-EDITION", "tucson", "Hybrid", 3795, 1000, 995, 60, "Kista", [59.4, 17.94], "250577/pc-nc-hyundai-tucson-2027", 1, "", 0),
      HD("Hyundai", "Tucson", "Tucson PLUG-IN HYBRID 4WD HEDIN-EDITION", "tucson", "Laddhybrid", 3795, 1000, 995, 60, "Kista", [59.4, 17.94], "250019/pc-nc-hyundai-tucson-2027", 1, "", 0),
      HD("Hyundai", "Tucson", "Tucson PLUG-IN HYBRID Essential 4WD HEDIN-EDITION", "tucson", "Hybrid", 3795, 1000, 995, 60, "Kista", [59.4, 17.94], "250016/pc-nc-hyundai-tucson-2027", 1, "", 0),
      HD("Hyundai", "Tucson", "Tucson ESSENTIAL PLUG-IN HYBRID AWD 288Hk", "tucson", "Laddhybrid", 3795, 1000, 995, 60, "Danderyd", [59.4, 18.04], "247078/pc-nc-hyundai-tucson-2026", 1, "", 0),
      HD("Hyundai", "Tucson", "Tucson PHEV 1.6T 288hk 4WD HEDIN-EDITION", "tucson", "Laddhybrid", 3795, 1000, 995, 60, "Kista", [59.4, 17.94], "246745/pc-nc-hyundai-tucson-2027", 1, "", 0),
      HD("Hyundai", "Tucson", "Tucson", "tucson", "Laddhybrid", 3895, 3000, 995, 59, "Segeltorp", [59.28, 17.94], "257905/pc-nc-hyundai-tucson-2027", 1, "", 0),
      HD("Hyundai", "Tucson", "Tucson Plug-in Hybrid 2wd Essential", "tucson", "Laddhybrid", 3895, 3000, 995, 59, "Segeltorp", [59.28, 17.94], "251279/pc-nc-hyundai-tucson-2027", 1, "", 0),
      HD("Hyundai", "Tucson", "Tucson Plug-in hybrid AWD Essential", "tucson", "Laddhybrid", 3995, 1000, 995, 59, "Segeltorp", [59.28, 17.94], "255790/pc-nc-hyundai-tucson-2026", 1, "", 0),
      HD("Hyundai", "Tucson", "Tucson Plug-in Hybrid 4wd Essential", "tucson", "Laddhybrid", 3995, 1000, 995, 59, "Segeltorp", [59.28, 17.94], "253511/pc-nc-hyundai-tucson-2027", 1, "", 0),
      HD("Hyundai", "Tucson", "Tucson Essential - Plug-in Hybrid - AWD", "tucson", "Laddhybrid", 3995, 3000, 995, 60, "Segeltorp", [59.28, 17.94], "231424/pc-nc-hyundai-tucson-2026", 1, "", 0),
      HD("Hyundai", "Tucson", "Tucson PHEV 2WD", "tucson", "Laddhybrid", 4075, 1000, 995, 60, "Segeltorp", [59.28, 17.94], "237738/pc-nc-hyundai-tucson-2027", 1, "", 0),
      HD("Hyundai", "Tucson", "Tucson PHEV 2WD Essential", "tucson", "El", 4395, 1000, 995, 60, "Segeltorp", [59.28, 17.94], "237736/pc-nc-hyundai-tucson-2027", 1, "", 1),
      HD("Hyundai", "Tucson", "Tucson PHEV 2WD", "tucson", "Laddhybrid", 4395, 3000, 995, 60, "Segeltorp", [59.28, 17.94], "237723/pc-nc-hyundai-tucson-2027", 1, "", 0),
      HD("Hyundai", "Tucson", "Tucson PHEV 4WD", "tucson", "Bensin", 4465, 1000, 995, 60, "Segeltorp", [59.28, 17.94], "237739/pc-nc-hyundai-tucson-2027", 1, "", 0),
      HD("Hyundai", "Tucson", "Tucson Advanced PHEV AWD 288hk", "tucson", "Laddhybrid", 4495, 1000, 995, 60, "Nacka", [59.31, 18.16], "262295/pc-nc-hyundai-tucson-2027", 1, "", 0),
      HD("Hyundai", "Tucson", "Tucson PLUG-IN HYBRID 4WD ADVANCED HEDIN-EDITION", "tucson", "Laddhybrid", 4495, 1000, 995, 60, "Kista", [59.4, 17.94], "246662/pc-nc-hyundai-tucson-2027", 1, "", 0),
      HD("Hyundai", "Tucson", "Tucson N Line", "tucson", "Laddhybrid", 5284, 1000, 995, 60, "Danderyd", [59.4, 18.04], "252938/pc-nc-hyundai-tucson-2027", 1, "", 0),
      HD("Hyundai", "Tucson", "Tucson PHEV N-LINE", "tucson", "Laddhybrid", 5503, 1000, 995, 60, "Segeltorp", [59.28, 17.94], "262790/pc-nc-hyundai-tucson-2027", 1, "", 0),
      HD("Hyundai", "i20", "i20 Essential - Manuell 2,99% i", "i20", "Bensin", 2395, 1000, 995, 60, "Segeltorp", [59.28, 17.94], "245702/pc-nc-hyundai-i20-2026", 1, "", 0),
      HD("Hyundai", "i20", "i20 Essential 1,0T 90 hk 2.99%", "i20", "Bensin", 2595, 1000, 995, 59, "Nacka", [59.31, 18.16], "262610/pc-nc-hyundai-i20-2027", 1, "", 0),
      HD("Hyundai", "i20", "i20 1.0 T-GDI", "i20", "Bensin", 2595, 1000, 995, 60, "Södertälje", [59.2, 17.63], "261543/pc-nc-hyundai-i20-2027", 1, "", 0),
      HD("Hyundai", "i20", "i20 ESSENTIAL Manuell 1.0 T-GDI", "i20", "Bensin", 2595, 1000, 995, 60, "Kista", [59.4, 17.94], "247046/pc-nc-hyundai-i20-2027", 1, "", 0),
      HD("Hyundai", "i20", "I20 1.0 T-GDI DCT ESSENTIAL MY27", "i20", "Bensin", 2895, 1000, 995, 59, "Södertälje", [59.2, 17.63], "264955/pc-nc-hyundai-i20-2027", 1, "", 0),
      HD("Hyundai", "i20", "i20 Essential 1,0T 90 hk 2.99%", "i20", "Bensin", 2895, 1000, 995, 59, "Nacka", [59.31, 18.16], "264189/pc-nc-hyundai-i20-2027", 1, "", 0),
      HD("Hyundai", "i20", "i20", "i20", "Bensin", 2895, 1000, 995, 60, "Södertälje", [59.2, 17.63], "263149/pc-nc-hyundai-i20-2027", 1, "", 0),
      HD("Hyundai", "i20", "i20 Essential Automat", "i20", "Bensin", 2895, 1000, 995, 60, "Södertälje", [59.2, 17.63], "261544/pc-nc-hyundai-i20-2027", 1, "", 0),
      HD("Hyundai", "i20", "i20 Automat", "i20", "Bensin", 2895, 1000, 995, 60, "Danderyd", [59.4, 18.04], "260356/pc-nc-hyundai-i20-2027", 1, "", 0),
      HD("Hyundai", "i20", "i20", "i20", "Bensin", 2895, 3000, 995, 59, "Segeltorp", [59.28, 17.94], "257904/pc-nc-hyundai-i20-2027", 1, "", 0),
      HD("Hyundai", "i20", "i20 2,99% I", "i20", "Bensin", 2895, 1000, 995, 59, "Segeltorp", [59.28, 17.94], "256544/pc-nc-hyundai-i20-2027", 1, "", 0),
      HD("Hyundai", "i20", "i20 2,99%", "i20", "Bensin", 2895, 1000, 995, 60, "Danderyd", [59.4, 18.04], "247229/pc-nc-hyundai-i20-2027", 1, "", 0),
      HD("Hyundai", "i20", "i20 ESSENTIAL AUTOMAT 1.0 T-GDI DCT 2.99%", "i20", "Bensin", 2895, 1000, 995, 60, "Kista", [59.4, 17.94], "247068/pc-nc-hyundai-i20-2027", 1, "", 0),
      HD("Hyundai", "i20", "i20 Automat", "i20", "Bensin", 3035, 1000, 995, 60, "Danderyd", [59.4, 18.04], "260165/pc-nc-hyundai-i20-2027", 1, "", 0),
      HD("Hyundai", "i20", "i20 2,99%", "i20", "Bensin", 3095, 1000, 995, 60, "Mölndal", [57.66, 12.01], "251255/pc-nc-hyundai-i20-2026", 1, "", 0),
      HD("Kia", "EV2", "EV2 42,2 kWh", "ev2", "El", 3495, 1000, 995, 59, "Hisings Kärra", null, "256608/pc-nc-kia-ev2-2027", 0, "", 1),
      HD("Kia", "EV2", "EV2 SR 5-SITS", "ev2", "El", 3495, 1000, 995, 59, "Hisings Kärra", null, "256607/pc-nc-kia-ev2-2027", 0, "", 1),
      HD("Kia", "EV2", "EV2 STANDARD RANGE *SNABB", "ev2", "El", 3495, 1000, 995, 59, "Mölndal", [57.66, 12.01], "255370/pc-nc-kia-ev2-2027", 1, "", 1),
      HD("Kia", "EV2", "EV2 SR 5-SITS", "ev2", "El", 3495, 1000, 995, 59, "Hisings Kärra", null, "254722/pc-nc-kia-ev2-2027", 0, "", 1),
      HD("Kia", "EV2", "EV2 Standard range 5-sits", "ev2", "El", 3495, 1000, 995, 59, "Alingsås", null, "244567/pc-nc-kia-ev2-2027", 0, "", 1),
      HD("Kia", "EV2", "EV2", "ev2", "El", 3495, 1000, 995, 59, "Mölndal", [57.66, 12.01], "224075/pc-nc-kia-ev2-2026", 1, "", 1),
      HD("Kia", "EV2", "EV2 STANDARD *Beställningsbar", "ev2", "El", 3495, 1000, 995, 59, "Mölndal", [57.66, 12.01], "228211/pc-nc-kia-ev2-2027", 1, "", 1),
      HD("Kia", "EV2", "EV2 5 sits Standard Range", "ev2", "El", 3495, 1000, 995, 59, "Värnamo", null, "227995/pc-nc-kia-ev2-2027", 0, "", 1),
      HD("Kia", "EV2", "EV2 standard", "ev2", "El", 3495, 1000, 995, 59, "Mölndal", [57.66, 12.01], "227036/pc-nc-kia-ev2-2026", 1, "", 1),
      HD("Kia", "EV2", "EV2 Plus 42,2 kWh FWD", "ev2", "El", 3895, 1000, 995, 59, "Norrtälje", [59.76, 18.7], "226727/pc-nc-kia-ev2-2027", 0, "", 1),
      HD("Kia", "EV2", "EV2 Standard Range", "ev2", "El", 3495, 1000, 995, 59, "Helsingborg", [56.05, 12.69], "226431/pc-nc-kia-ev2-2027", 1, "", 1),
      HD("Kia", "EV2", "EV2 Standard Range 5-sits", "ev2", "El", 3495, 1000, 995, 59, "Helsingborg", [56.05, 12.69], "226266/pc-nc-kia-ev2-2027", 1, "", 1),
      HD("Kia", "EV2", "EV2 STANDARD *Beställningsbar", "ev2", "El", 3495, 1000, 995, 59, "Mölndal", [57.66, 12.01], "226255/pc-nc-kia-ev2-2027", 1, "", 1),
      HD("Kia", "EV2", "EV2 Standard", "ev2", "El", 3495, 1000, 595, 55, "Borås", [57.72, 12.94], "226249/pc-nc-kia-ev2-2026", 0, "", 1),
      HD("Kia", "EV2", "EV2 Standard range", "ev2", "El", 3495, 1500, 995, 59, "Halmstad", [56.67, 12.86], "226224/pc-nc-kia-ev2-2027", 0, "", 1),
      HD("Kia", "EV2", "EV2 Standard Range", "ev2", "El", 3495, 1000, 995, 59, "Ängelholm", null, "226199/pc-nc-kia-ev2-2026", 1, "", 1),
      HD("Kia", "EV2", "EV2 Standard Range", "ev2", "El", 3495, 1000, 995, 59, "Uddevalla", [58.35, 11.94], "225492/pc-nc-kia-ev2-2026", 1, "", 1),
      HD("Kia", "EV2", "EV2 Standard Range", "ev2", "El", 3495, 1000, 995, 59, "Alingsås", null, "223873/pc-nc-kia-ev2-2026", 1, "", 1),
      HD("Kia", "EV2", "EV2 PLUS 5-SITS", "ev2", "El", 3659, 1000, 995, 59, "Kista", [59.4, 17.94], "266311/pc-nc-kia-ev2-2027", 1, "", 1),
      HD("Kia", "EV2", "EV2 PLUS 5-SITS", "ev2", "El", 3695, 1000, 995, 59, "Kista", [59.4, 17.94], "266308/pc-nc-kia-ev2-2027", 1, "", 1),
      HD("Kia", "EV2", "EV2 PLUS SR 5-SITS", "ev2", "El", 3695, 1000, 995, 59, "Kungsbacka", [57.49, 12.08], "264909/pc-nc-kia-ev2-2027", 1, "", 1),
      HD("Kia", "EV2", "EV2 PLUS SR 5-SITS", "ev2", "El", 3695, 1000, 995, 59, "Kungsbacka", [57.49, 12.08], "264027/pc-nc-kia-ev2-2027", 1, "", 1),
      HD("Kia", "EV2", "EV2 PLUS", "ev2", "El", 3695, 1000, 995, 59, "Kungsbacka", [57.49, 12.08], "251671/pc-nc-kia-ev2-2027", 1, "", 1),
      HD("Kia", "EV2", "EV2 PLUS SR 5-SITS", "ev2", "El", 3695, 1000, 995, 59, "Hisings Kärra", null, "261944/pc-nc-kia-ev2-2027", 0, "", 1),
      HD("Kia", "EV2", "EV2 PLUS SR 5-SITS", "ev2", "El", 3695, 1000, 995, 59, "Kristianstad", [56.03, 14.16], "256644/pc-nc-kia-ev2-2027", 1, "", 1),
      HD("Kia", "EV2", "EV2 PLUS SR 5-SITS", "ev2", "El", 3695, 1000, 995, 59, "Mölndal", [57.66, 12.01], "247386/pc-nc-kia-ev2-2027", 1, "", 1),
      HD("Kia", "EV2", "EV2 SR, PLUS", "ev2", "El", 3695, 1000, 995, 59, "Kungsbacka", [57.49, 12.08], "246901/pc-nc-kia-ev2-2027", 1, "", 1),
      HD("Kia", "EV2", "EV2 PLUS SR", "ev2", "El", 3695, 1000, 995, 59, "Kungsbacka", [57.49, 12.08], "246634/pc-nc-kia-ev2-2027", 1, "", 1),
      HD("Kia", "EV2", "EV2 PLUS SR", "ev2", "El", 3695, 1000, 995, 59, "Kungsbacka", [57.49, 12.08], "245855/pc-nc-kia-ev2-2027", 1, "", 1),
      HD("Kia", "EV2", "EV2 PLUS SR 5-SITS", "ev2", "El", 3695, 1000, 995, 59, "Alingsås", null, "238249/pc-nc-kia-ev2-2026", 0, "", 1),
      HD("Kia", "EV2", "EV2 PLUS 5-Sits Standard Range", "ev2", "El", 3695, 1000, 995, 59, "Värnamo", null, "227982/pc-nc-kia-ev2-2027", 1, "", 1),
      HD("Kia", "EV2", "EV2 PLUS SR 5-SITS", "ev2", "El", 3795, 1000, 995, 59, "Mölndal", [57.66, 12.01], "265927/pc-nc-kia-ev2-2027", 1, "", 1),
      HD("Kia", "EV2", "EV2 LONG RANGE", "ev2", "El", 3795, 1000, 995, 59, "Alingsås", null, "248159/pc-nc-kia-ev2-2027", 0, "", 1),
      HD("Kia", "EV2", "EV2 PLUS SR 4-SITS", "ev2", "El", 3795, 1000, 995, 59, "Alingsås", null, "238251/pc-nc-kia-ev2-2027", 0, "", 1),
      HD("Kia", "EV2", "EV2", "ev2", "El", 3795, 1000, 995, 59, "Danderyd", [59.4, 18.04], "235495/pc-nc-kia-ev2-2026", 1, "", 1),
      HD("Kia", "EV2", "EV2 PLUS SR 5-SITS", "ev2", "El", 3795, 1000, 995, 59, "Danderyd", [59.4, 18.04], "229711/pc-nc-kia-ev2-2027", 1, "", 1),
      HD("Kia", "EV2", "EV2 PLUS 4-Sits Standard Range", "ev2", "El", 3795, 1000, 995, 59, "Värnamo", null, "227975/pc-nc-kia-ev2-2027", 0, "", 1),
      HD("Kia", "EV2", "EV2 PLUS SR 4-SITS", "ev2", "El", 3895, 1000, 995, 59, "Norrtälje", [59.76, 18.7], "237259/pc-nc-kia-ev2-2026", 1, "", 1),
      HD("Kia", "EV2", "EV2 PLUS 4 SITS", "ev2", "El", 3895, 1000, 995, 59, "Danderyd", [59.4, 18.04], "234492/pc-nc-kia-ev2-2027", 1, "", 1),
      HD("Kia", "EV2", "EV2 PLUS SR 4-SITS", "ev2", "El", 3895, 1000, 995, 59, "Danderyd", [59.4, 18.04], "229713/pc-nc-kia-ev2-2027", 1, "", 1),
      HD("Kia", "EV2", "EV2 PLUS SR 4-SITS *LANSERINGS", "ev2", "El", 3895, 1000, 995, 59, "Norrtälje", [59.76, 18.7], "229216/pc-nc-kia-ev2-2026", 0, "", 1),
      HD("Kia", "EV2", "EV2 pluspaket", "ev2", "El", 3895, 1000, 995, 59, "Mölndal", [57.66, 12.01], "228256/pc-nc-kia-ev2-2026", 0, "", 1),
      HD("Kia", "EV2", "EV2 PLUS 4-SITS", "ev2", "El", 3895, 1000, 995, 59, "Alingsås", null, "228230/pc-nc-kia-ev2-2026", 1, "", 1),
      HD("Kia", "EV2", "EV2 LONG RANGE PLUS", "ev2", "El", 3995, 1000, 995, 59, "Alingsås", null, "248157/pc-nc-kia-ev2-2026", 0, "", 1),
      HD("Kia", "EV2", "EV2 PLUS LONG RANGE", "ev2", "El", 3995, 1000, 995, 59, "Danderyd", [59.4, 18.04], "247376/pc-nc-kia-ev2-2027", 0, "", 1),
      HD("Kia", "EV2", "EV2 PLUS LONGRANGE", "ev2", "El", 3995, 1000, 995, 59, "Kungsbacka", [57.49, 12.08], "246900/pc-nc-kia-ev2-2027", 1, "", 1),
      HD("Kia", "EV2", "EV2 LONG RANGE", "ev2", "El", 4195, 1000, 995, 59, "Hisings Kärra", null, "259581/pc-nc-kia-ev2-2027", 0, "", 1),
      HD("Kia", "EV2", "EV2 LONG RANGE *SNABB", "ev2", "El", 4195, 1000, 995, 59, "Hisings Kärra", null, "256609/pc-nc-kia-ev2-2027", 0, "", 1),
      HD("Kia", "EV2", "EV2 Long Range 5-SITS", "ev2", "El", 4195, 1000, 995, 59, "Mölndal", [57.66, 12.01], "247738/pc-nc-kia-ev2-2027", 1, "", 1),
      HD("Kia", "EV2", "EV2 Long Range", "ev2", "El", 4195, 1000, 995, 59, "Borås", [57.72, 12.94], "233074/pc-nc-kia-ev2-2027", 0, "", 1),
      HD("Kia", "EV2", "EV2 LONG RANGE", "ev2", "El", 4195, 1000, 995, 59, "Mölndal", [57.66, 12.01], "230380/pc-nc-kia-ev2-2027", 1, "", 1),
      HD("Kia", "EV2", "EV2 PLUS LONG RANGE", "ev2", "El", 4495, 1000, 995, 59, "Hisings Kärra", null, "262575/pc-nc-kia-ev2-2027", 0, "", 1),
      HD("Kia", "EV2", "EV2 PLUS LONG RANGE", "ev2", "El", 4495, 1000, 995, 59, "Hisings Kärra", null, "261932/pc-nc-kia-ev2-2027", 0, "", 1),
      HD("Kia", "EV2", "EV2 GT-LINE LONGRANGE", "ev2", "El", 5195, 1000, 995, 59, "Kungsbacka", [57.49, 12.08], "246640/pc-nc-kia-ev2-2027", 1, "", 0),
      HD("Kia", "EV2", "EV2 GT LINE LONG RANGE", "ev2", "El", 5595, 1000, 995, 59, "Halmstad", [56.67, 12.86], "261692/pc-nc-kia-ev2-2027", 0, "", 0),
      HD("Kia", "EV2", "EV2 GT LINE LONG RANGE", "ev2", "El", 5595, 1000, 995, 59, "Kungsbacka", [57.49, 12.08], "260981/pc-nc-kia-ev2-2027", 1, "", 0),
      HD("Kia", "EV3", "EV3 Long Range FWD", "ev3", "El", 4495, 1000, 995, 59, "Hisings Kärra", null, "263752/pc-nc-kia-ev3-2027", 0, "", 1),
      HD("Kia", "EV3", "EV3 LONG RANGE", "ev3", "El", 4795, 1000, 995, 59, "Hisings Kärra", null, "263747/pc-nc-kia-ev3-2027", 0, "", 1),
      HD("Kia", "EV3", "EV3 LONG RANGE", "ev3", "El", 4495, 1000, 995, 59, "Hisings Kärra", null, "257448/pc-nc-kia-ev3-2027", 1, "", 1),
      HD("Kia", "EV3", "EV3 FWD LONG RANGE", "ev3", "El", 4495, 1000, 995, 59, "Hisings Kärra", null, "256605/pc-nc-kia-ev3-2027", 0, "", 1),
      HD("Kia", "EV3", "EV3 FWD Long Range *SNABB", "ev3", "El", 4495, 1000, 995, 59, "Hisings Kärra", null, "254718/pc-nc-kia-ev3-2027", 0, "", 1),
      HD("Kia", "EV3", "EV3 FWD Long Range", "ev3", "El", 4495, 1000, 995, 59, "Hisings Kärra", null, "254228/pc-nc-kia-ev3-2027", 0, "", 1),
      HD("Kia", "EV3", "EV3 LONG RANGE", "ev3", "El", 4495, 1000, 995, 59, "Mölndal", [57.66, 12.01], "246854/pc-nc-kia-ev3-2025", 1, "", 1),
      HD("Kia", "EV3", "EV3 FWD Long Range", "ev3", "El", 4495, 1000, 995, 59, "Danderyd", [59.4, 18.04], "245873/pc-nc-kia-ev3-2027", 1, "", 1),
      HD("Kia", "EV3", "EV3 LONG RANGE", "ev3", "El", 4495, 1000, 995, 59, "Borås", [57.72, 12.94], "237880/pc-nc-kia-ev3-2027", 0, "", 1),
      HD("Kia", "EV3", "EV3 Long Range", "ev3", "El", 4495, 1000, 995, 59, "Ängelholm", null, "236845/pc-nc-kia-ev3-2027", 1, "", 1),
      HD("Kia", "EV3", "EV3 FWD Long Range", "ev3", "El", 4495, 1000, 995, 59, "Värnamo", null, "230639/pc-nc-kia-ev3-2027", 0, "", 1),
      HD("Kia", "EV3", "EV3 LONG RANGE", "ev3", "El", 4495, 1000, 995, 59, "Alingsås", null, "207371/pc-nc-kia-ev3-2026", 1, "", 1),
      HD("Kia", "EV3", "EV3 Long Range", "ev3", "El", 4495, 1000, 995, 59, "Helsingborg", [56.05, 12.69], "203964/pc-nc-kia-ev3-2026", 1, "", 1),
      HD("Kia", "EV3", "EV3 Long Range", "ev3", "El", 4495, 1000, 995, 59, "Trollhättan", [58.28, 12.29], "194971/pc-nc-kia-ev3-2025", 1, "", 1),
      HD("Kia", "EV3", "EV3 LONG RANGE", "ev3", "El", 4495, 1000, 995, 59, "Uddevalla", [58.35, 11.94], "120614/pc-nc-kia-ev3-2026", 0, "", 1),
      HD("Kia", "EV3", "EV3 Long Range", "ev3", "El", 4495, 1000, 995, 59, "Mölndal", [57.66, 12.01], "108347/pc-nc-kia-ev3-2025", 0, "", 1),
      HD("Kia", "EV3", "EV3 Long Range", "ev3", "El", 4695, 1000, 995, 59, "Mölndal", [57.66, 12.01], "172842/pc-nc-kia-ev3-2027", 0, "", 0),
      HD("Kia", "EV3", "EV3 PLUS FWD LONG RANGE", "ev3", "El", 4795, 1000, 995, 59, "Kungsbacka", [57.49, 12.08], "265750/pc-nc-kia-ev3-2027", 1, "", 0),
      HD("Kia", "EV3", "EV3 PLUS FWD LONG RANGE", "ev3", "El", 4795, 1000, 995, 59, "Hisings Kärra", null, "265563/pc-nc-kia-ev3-2027", 1, "", 0),
      HD("Kia", "EV3", "EV3 PLUS LONG RANGE", "ev3", "El", 4795, 1000, 995, 59, "Hisings Kärra", null, "259648/pc-nc-kia-ev3-2026", 1, "", 0),
      HD("Kia", "EV3", "EV3 PLUS LONGRANGE 4.795", "ev3", "El", 4795, 1000, 995, 59, "Kungsbacka", [57.49, 12.08], "246934/pc-nc-kia-ev3-2027", 1, "", 0),
      HD("Kia", "EV3", "EV3 LONGRANGE", "ev3", "El", 4795, 1000, 995, 59, "Kungsbacka", [57.49, 12.08], "201375/pc-nc-kia-ev3-2027", 0, "", 0),
      HD("Kia", "EV3", "EV3 PLUS FWD Long Range", "ev3", "El", 4795, 1000, 995, 59, "Värnamo", null, "230621/pc-nc-kia-ev3-2027", 0, "", 0),
      HD("Kia", "EV3", "EV3 Long range plus", "ev3", "El", 4795, 1000, 995, 59, "Ängelholm", null, "197986/pc-nc-kia-ev3-2027", 1, "", 0),
      HD("Kia", "EV3", "EV3 PLUS LONG RANGE Long Range Plus", "ev3", "El", 4795, 1000, 995, 59, "Alingsås", null, "97722/pc-nc-kia-ev3-2026", 0, "", 0),
      HD("Kia", "EV3", "EV3 Plus Long range", "ev3", "El", 4995, 1000, 995, 59, "Ängelholm", null, "197977/pc-nc-kia-ev3-2027", 1, "", 0),
      HD("Kia", "EV3", "EV3 Long Range", "ev3", "El", 4995, 1000, 995, 59, "Uddevalla", [58.35, 11.94], "171307/pc-nc-kia-ev3-2026", 0, "", 0),
      HD("Kia", "EV3", "EV3 FWD GT-LINE LONG RANGE *BUSINESS EDITION* SNABB LEV", "ev3", "El", 5295, 1000, 995, 59, "Kista", [59.4, 17.94], "266316/pc-nc-kia-ev3-2027", 0, "", 0),
      HD("Kia", "EV3", "EV3 GT-LINE LONG RANGE *BUSINESS EDITION", "ev3", "El", 5295, 1000, 995, 59, "Kista", [59.4, 17.94], "266314/pc-nc-kia-ev3-2027", 0, "", 0),
      HD("Kia", "EV3", "EV3 FWD GT LINE LONG RANGE", "ev3", "El", 5295, 1000, 995, 59, "Trelleborg", null, "263603/pc-nc-kia-ev3-2027", 1, "", 0),
      HD("Kia", "EV3", "EV3 GT LINE LONG RANGE BUSINESS EDITION", "ev3", "El", 5295, 1000, 995, 59, "Norrtälje", [59.76, 18.7], "247574/pc-nc-kia-ev3-2025", 1, "", 0),
      HD("Kia", "EV3", "EV3 GT LINE LONG RANGE", "ev3", "El", 5295, 1000, 995, 59, "Norrtälje", [59.76, 18.7], "237273/pc-nc-kia-ev3-2026", 1, "", 0),
      HD("Kia", "EV3", "EV3 GT-Line Long range", "ev3", "El", 5295, 1000, 995, 59, "Ängelholm", null, "236593/pc-nc-kia-ev3-2027", 1, "", 0),
      HD("Kia", "EV3", "EV3 GT LINE LONG RANGE", "ev3", "El", 5295, 1000, 995, 59, "Danderyd", [59.4, 18.04], "235091/pc-nc-kia-ev3-2026", 1, "", 0),
      HD("Kia", "EV3", "EV3 GT-LINE", "ev3", "El", 5295, 1000, 995, 59, "Danderyd", [59.4, 18.04], "234652/pc-nc-kia-ev3-2027", 0, "", 0),
      HD("Kia", "EV3", "EV3 GT Line FWD Long Range \"", "ev3", "El", 5295, 1000, 995, 59, "Värnamo", null, "230185/pc-nc-kia-ev3-2027", 0, "", 0),
      HD("Kia", "EV3", "EV3 GT-LINE", "ev3", "El", 5295, 1000, 995, 59, "Kungsbacka", [57.49, 12.08], "191315/pc-nc-kia-ev3-2027", 1, "", 0),
      HD("Kia", "EV3", "EV3 GT LINE LONG RANGE - Business Edition", "ev3", "El", 5295, 1000, 995, 59, "Danderyd", [59.4, 18.04], "184589/pc-nc-kia-ev3-2026", 0, "", 0),
      HD("Kia", "EV3", "EV3 GT LINE AWD LONG RANGE", "ev3", "El", 5795, 1000, 995, 59, "Mölndal", [57.66, 12.01], "247388/pc-nc-kia-ev3-2027", 0, "", 0),
      HD("Kia", "EV3", "EV3 GT Line AWD Long Range", "ev3", "El", 5795, 1000, 995, 59, "Värnamo", null, "230634/pc-nc-kia-ev3-2027", 0, "", 0),
      HD("Kia", "EV3", "EV3 BUSINESS EDITION GT LINE LONG RANGE", "ev3", "El", 6095, 1000, 995, 59, "Lysekil", null, "113899/pc-nc-kia-ev3-2026", 0, "", 0),
      HD("Kia", "EV5", "EV5 Long Range", "ev5", "El", 6495, 1000, 995, 59, "Ängelholm", null, "207619/pc-nc-kia-ev5-2026", 1, "", 0),
      HD("Kia", "EV5", "EV5 PLUS FWD LONG RANGE", "ev5", "El", 6995, 1000, 995, 59, "Kungsbacka", [57.49, 12.08], "246876/pc-nc-kia-ev5-2026", 1, "", 0),
      HD("Kia", "EV5", "EV5 PLUS FWD LONG RANGE", "ev5", "El", 6995, 1000, 995, 59, "Norrtälje", [59.76, 18.7], "237260/pc-nc-kia-ev5-2026", 1, "", 0),
      HD("Kia", "EV5", "EV5 Plus FWD Long Range", "ev5", "El", 6995, 1000, 995, 59, "Värnamo", null, "230640/pc-nc-kia-ev5-2027", 0, "", 0),
      HD("Kia", "EV5", "EV5 Plus Long Range FWD", "ev5", "El", 6995, 1000, 995, 59, "Kungsbacka", [57.49, 12.08], "227204/pc-nc-kia-ev5-2026", 1, "", 0),
      HD("Kia", "EV5", "EV5 GT-LINE", "ev5", "El", 6995, 1000, 995, 59, "Norrtälje", [59.76, 18.7], "222049/pc-nc-kia-ev5-2026", 0, "", 0),
      HD("Kia", "EV5", "EV5 Plus Long range", "ev5", "El", 6995, 1000, 995, 59, "Ängelholm", null, "207618/pc-nc-kia-ev5-2026", 1, "", 0),
      HD("Kia", "EV5", "EV5 PLUS FWD LONG RANGE", "ev5", "El", 6995, 1000, 995, 59, "Alingsås", null, "207361/pc-nc-kia-ev5-2026", 1, "", 0),
      HD("Kia", "EV5", "EV5 GT LINE FWD LONG RANGE", "ev5", "El", 7495, 1000, 995, 59, "Kristianstad", [56.03, 14.16], "258173/pc-nc-kia-ev5-2026", 1, "", 0),
      HD("Kia", "EV5", "EV5 GT-LINE", "ev5", "El", 7495, 1000, 995, 59, "Kungsbacka", [57.49, 12.08], "205481/pc-nc-kia-ev5-2026", 1, "", 0),
      HD("Kia", "EV5", "EV5 GT-Line Long Range Business Edition", "ev5", "El", 7495, 1000, 995, 59, "Ängelholm", null, "204741/pc-nc-kia-ev5-2026", 1, "", 0),
      HD("Kia", "EV5", "EV5 GT LINE PANORAMA FWD LONG RANGE", "ev5", "El", 7595, 1000, 995, 59, "Jönköping", [57.78, 14.16], "259857/pc-nc-kia-ev5-2026", 1, "", 0),
      HD("Kia", "EV5", "EV5 GT LINE PANORAMA FWD LONG RANGE *BUSINESS EDITION", "ev5", "El", 7595, 1000, 995, 59, "Hisings Kärra", null, "255362/pc-nc-kia-ev5-2026", 0, "", 0),
      HD("Kia", "EV5", "EV5 GT-LINE PANORAMA", "ev5", "El", 7595, 1000, 995, 59, "Kungsbacka", [57.49, 12.08], "246653/pc-nc-kia-ev5-2026", 1, "", 0),
      HD("Kia", "EV5", "EV5 GT Line FWD Panorama LONG RANGE", "ev5", "El", 7595, 1000, 995, 59, "Värnamo", null, "229677/pc-nc-kia-ev5-2027", 0, "", 0),
      HD("Kia", "EV5", "EV5 GT LINE PANORAMA FWD LONG RANGE", "ev5", "El", 7595, 1000, 995, 59, "Norrtälje", [59.76, 18.7], "222085/pc-nc-kia-ev5-2026", 0, "", 0),
      HD("Kia", "EV5", "EV5 GT LINE AWD LONG RANGE", "ev5", "El", 7795, 1000, 995, 59, "Kungsbacka", [57.49, 12.08], "246878/pc-nc-kia-ev5-2026", 1, "", 0),
      HD("Kia", "EV5", "EV5 GT Line AWD Long Range", "ev5", "El", 7795, 1000, 995, 59, "Värnamo", null, "230643/pc-nc-kia-ev5-2027", 0, "", 0),
      HD("Kia", "EV5", "EV5 GT LINE AWD LONG RANGE", "ev5", "El", 7995, 1000, 995, 59, "Norrtälje", [59.76, 18.7], "242641/pc-nc-kia-ev5-2026", 0, "", 0),
      HD("Kia", "EV6", "EV6 GT LINE AWD 325 HK", null, "El", 9595, 1000, 995, 59, "Alingsås", null, "121765/pc-nc-kia-ev6-2026", 0, "", 0),
      HD("Kia", "K4", "K4 SW 1.0 T-GDI 115HP MT6 ACTION", null, "Bensin", 3595, 1000, 995, 59, "Kristianstad", [56.03, 14.16], "255664/pc-nc-kia-k4-2026", 1, "", 0),
      HD("Kia", "K4", "K4 Action", null, "Bensin", 3595, 1000, 995, 59, "Hisings Kärra", null, "259605/pc-nc-kia-k4-2027", 1, "", 0),
      HD("Kia", "K4", "K4 SW 1.0 T-GDI 115HP MT6 ACTION", null, "Bensin", 3595, 1000, 995, 59, "Alingsås", null, "244565/pc-nc-kia-k4-2027", 0, "", 0),
      HD("Kia", "K4", "K4 SW 1.0T MANUELL ACTION", null, "Bensin", 3595, 1000, 995, 59, "Alingsås", null, "237134/pc-nc-kia-k4-2026", 1, "", 0),
      HD("Kia", "K4", "K4 SW 1.0 T-GDi MT6 Action", null, "Bensin", 3595, 1000, 995, 59, "Helsingborg", [56.05, 12.69], "232832/pc-nc-kia-k4-2026", 1, "", 0),
      HD("Kia", "K4", "K4 SW 1.0T-GDi Action", null, "Bensin", 3595, 1000, 995, 59, "Värnamo", null, "231713/pc-nc-kia-k4-2027", 0, "", 0),
      HD("Kia", "K4", "K4 SW 1.0T ACTION", null, "Bensin", 3595, 1000, 995, 59, "Mölndal", [57.66, 12.01], "230620/pc-nc-kia-k4-2026", 0, "", 0),
      HD("Kia", "K4", "K4 Action", null, "Bensin", 3595, 3000, 995, 59, "Halmstad", [56.67, 12.86], "219907/pc-nc-kia-k4-2026", 0, "", 0),
      HD("Kia", "K4", "K4 SW 1.0T-GDi Action * Finns nu för provkörning", null, "Bensin", 3595, 1000, 595, 55, "Borås", [57.72, 12.94], "226228/pc-nc-kia-k4-2026", 0, "", 0),
      HD("Kia", "K4", "K4 Action", null, "Bensin", 3595, 1000, 995, 59, "Alingsås", null, "222775/pc-nc-kia-k4-2026", 0, "", 0),
      HD("Kia", "K4", "K4 SW 1.0T-GDi Action", null, "Bensin", 3595, 1000, 995, 59, "Ängelholm", null, "219669/pc-nc-kia-k4-2026", 1, "", 0),
      HD("Kia", "K4", "K4 SW 1.0T-GDi Action", null, "Bensin", 3595, 1000, 995, 59, "Helsingborg", [56.05, 12.69], "219512/pc-nc-kia-k4-2026", 1, "", 0),
      HD("Kia", "K4", "K4 SW 1.0 T-GDI MHEV 115HP DCT ACTION", null, "Hybrid", 3895, 1000, 995, 59, "Hisings Kärra", null, "264761/pc-nc-kia-k4-2026", 1, "", 0),
      HD("Kia", "K4", "K4 SW 1.0 T-GDI MHEV 115HP DCT ACTION", null, "Hybrid", 3895, 1000, 995, 59, "Uddevalla", [58.35, 11.94], "264074/pc-nc-kia-k4-2026", 1, "", 0),
      HD("Kia", "K4", "K4 SW 1.0 T-GDI MHEV 115HP DCT ACTION", null, "Hybrid", 3895, 1000, 995, 59, "Helsingborg", [56.05, 12.69], "263653/pc-nc-kia-k4-2026", 1, "", 0),
      HD("Kia", "K4", "K4 SW 1.0 T-GDI MHEV 115HP DCT ACTION", null, "Hybrid", 3895, 1000, 995, 59, "Jönköping", [57.78, 14.16], "259889/pc-nc-kia-k4-2026", 1, "", 0),
      HD("Kia", "K4", "K4 Action", null, "Bensin", 3895, 1000, 995, 59, "Hisings Kärra", null, "259627/pc-nc-kia-k4-2027", 1, "", 0),
      HD("Kia", "K4", "K4", null, "Hybrid", 3895, 1000, 995, 59, "Hisings Kärra", null, "257860/pc-nc-kia-k4-2026", 1, "", 0),
      HD("Kia", "K4", "K4 SW 1.0T AUT ACTION", null, "Bensin", 3895, 1000, 995, 59, "Norrtälje", [59.76, 18.7], "237269/pc-nc-kia-k4-2026", 1, "", 0),
      HD("Kia", "K4", "K4 SW 1.0T-GDi Action", null, "Bensin", 3895, 1000, 995, 59, "Värnamo", null, "231714/pc-nc-kia-k4-2027", 0, "", 0),
      HD("Kia", "K4", "K4 ACTION mHEV", null, "Bensin", 3895, 1000, 995, 59, "Mölndal", [57.66, 12.01], "230597/pc-nc-kia-k4-2026", 0, "", 0),
      HD("Kia", "K4", "K4 Action MHEV", null, "Bensin", 3895, 1000, 995, 59, "Alingsås", null, "222776/pc-nc-kia-k4-2026", 0, "", 0),
      HD("Kia", "K4", "K4 SW 1.0T AUT ACTION", null, "Bensin", 3895, 1000, 995, 59, "Ängelholm", null, "219672/pc-nc-kia-k4-2026", 1, "", 0),
      HD("Kia", "K4", "K4 SW 1.0T AUT ACTION", null, "Hybrid", 4295, 1000, 995, 59, "Kista", [59.4, 17.94], "261105/pc-nc-kia-k4-2026", 1, "", 0),
      HD("Kia", "K4", "K4 SW 1.6 T-GDI 150HP DCT ADVANCE", null, "Bensin", 4495, 1000, 995, 59, "Kristianstad", [56.03, 14.16], "255665/pc-nc-kia-k4-2026", 1, "", 0),
      HD("Kia", "K4", "K4 SW 1.6 T-GDI 150HP DCT ADVANCE", null, "Bensin", 4495, 1000, 995, 59, "Jönköping", [57.78, 14.16], "257514/pc-nc-kia-k4-2026", 1, "", 0),
      HD("Kia", "K4", "K4 SW 1.6 T-GDI 150HP DCT ADVANCE *Lager", null, "Bensin", 4495, 1000, 995, 59, "Ängelholm", null, "259479/pc-nc-kia-k4-2026", 1, "", 0),
      HD("Kia", "K4", "K4 SW 1.6 T-GDI 150HP DCT ADVANCE", null, "Bensin", 4495, 1000, 995, 59, "Uddevalla", [58.35, 11.94], "257476/pc-nc-kia-k4-2026", 1, "", 0),
      HD("Kia", "K4", "K4 SW 1.6 T-GDI 150HP DCT ADVANCE", null, "Bensin", 4495, 1000, 995, 59, "Halmstad", [56.67, 12.86], "256679/pc-nc-kia-k4-2026", 1, "", 0),
      HD("Kia", "K4", "K4 SW 1.6 T-GDI 150HP DCT ADVANCE", null, "Bensin", 4495, 1000, 995, 59, "Kungsbacka", [57.49, 12.08], "256276/pc-nc-kia-k4-2026", 1, "", 0),
      HD("Kia", "K4", "K4 SW 1.6 T-GDI 150HP DCT ADVANCE", null, "Bensin", 4495, 1000, 995, 59, "Alingsås", null, "237135/pc-nc-kia-k4-2026", 0, "", 0),
      HD("Kia", "K4", "K4 Advance 1.6 T-GDI 150 HK DCT", null, "Bensin", 4495, 1000, 995, 59, "Borås", [57.72, 12.94], "233909/pc-nc-kia-k4-2027", 0, "", 0),
      HD("Kia", "K4", "K4 ADVANCE", null, "Bensin", 4495, 1000, 995, 59, "Mölndal", [57.66, 12.01], "230603/pc-nc-kia-k4-2026", 0, "", 0),
      HD("Kia", "K4", "K4 SW 1.6 T-GDI 180HP DCT GT LINE", null, "Bensin", 4995, 1000, 995, 59, "Helsingborg", [56.05, 12.69], "260072/pc-nc-kia-k4-2026", 1, "", 0),
      HD("Kia", "K4", "K4 SW 1.6 T-GDI 180HP DCT GT LINE", null, "Bensin", 4995, 1000, 995, 59, "Kristianstad", [56.03, 14.16], "255459/pc-nc-kia-k4-2026", 1, "", 0),
      HD("Kia", "K4", "K4 SW 1.6 T-GDI 180HP DCT GT LINE", null, "Bensin", 4995, 1000, 995, 59, "Jönköping", [57.78, 14.16], "251624/pc-nc-kia-k4-2026", 1, "", 0),
      HD("Kia", "K4", "K4 GT-LINE", null, "Bensin", 4995, 1000, 995, 59, "Mölndal", [57.66, 12.01], "230624/pc-nc-kia-k4-2026", 0, "", 0),
      HD("Kia", "Niro", "NIRO PLUG-IN ADVANCE", null, "Laddhybrid", 5195, 1000, 995, 59, "Norrtälje", [59.76, 18.7], "237270/pc-nc-kia-niro-2025", 1, "", 0),
      HD("Kia", "Picanto", "PICANTO 1.0 GDI AMT ACTION", "picanto", "Bensin", 2995, 1000, 995, 59, "Halmstad", [56.67, 12.86], "238366/pc-nc-kia-picanto-2026", 1, "", 0),
      HD("Kia", "Picanto", "Picanto 1.0 GDI ACTION", "picanto", "Bensin", 2995, 1000, 995, 59, "Danderyd", [59.4, 18.04], "223102/pc-nc-kia-picanto-2026", 1, "", 0),
      HD("Kia", "Picanto", "Picanto ADVANCE", "picanto", "Bensin", 2995, 1000, 995, 59, "Kungsbacka", [57.49, 12.08], "206111/pc-nc-kia-picanto-2025", 1, "", 0),
      HD("Kia", "Picanto", "Picanto 1.0 GDI Action", "picanto", "Bensin", 3045, 1000, 995, 59, "Helsingborg", [56.05, 12.69], "217744/pc-nc-kia-picanto-2026", 1, "", 0),
      HD("Kia", "Picanto", "PICANTO 1.0 GDI AMT ACTION", "picanto", "Bensin", 3145, 1000, 995, 59, "Hisings Kärra", null, "265957/pc-nc-kia-picanto-2027", 1, "", 0),
      HD("Kia", "Picanto", "PICANTO 1.0 GDI AMT ACTION", "picanto", "Bensin", 3145, 3000, 995, 59, "Trelleborg", null, "260249/pc-nc-kia-picanto-2027", 1, "", 0),
      HD("Kia", "Picanto", "Picanto AMT 1.0 Action", "picanto", "Bensin", 3164, 1000, 995, 59, "Alingsås", null, "121751/pc-nc-kia-picanto-2026", 0, "", 0),
      HD("Kia", "Picanto", "Picanto Action", "picanto", "Bensin", 3166, 1000, 995, 59, "Ängelholm", null, "170957/pc-nc-kia-picanto-2026", 1, "", 0),
      HD("Kia", "Picanto", "Picanto ACTION AUTOMAT", "picanto", "Bensin", 3495, 1000, 995, 59, "Norrtälje", [59.76, 18.7], "222061/pc-nc-kia-picanto-2025", 0, "", 0),
      HD("Kia", "Seltos", "Seltos ADVANCE 1.6 T-GDI DCT FWD", "seltos", "Bensin", 4095, 1000, 995, 59, "Hisings Kärra", null, "262579/pc-nc-kia-seltos-2027", 0, "", 0),
      HD("Kia", "Seltos", "Seltos 1.6 T-GDI DCT FWD", "seltos", "Bensin", 3895, 1000, 995, 59, "Hisings Kärra", null, "252768/pc-nc-kia-seltos-2027", 1, "", 0),
      HD("Kia", "Seltos", "SELTOS", "seltos", "Bensin", 3895, 1000, 995, 59, "Hisings Kärra", null, "258247/pc-nc-kia-seltos-2027", 1, "", 0),
      HD("Kia", "Seltos", "Seltos ACTION 1.6 T-GDI DCT FWD", "seltos", "Bensin", 3895, 1000, 995, 59, "Kungsbacka", [57.49, 12.08], "250583/pc-nc-kia-seltos-2027", 1, "", 0),
      HD("Kia", "Seltos", "Seltos ACTION 1.6 T-GDI DCT *SNABB", "seltos", "Bensin", 3895, 1000, 995, 59, "Hisings Kärra", null, "250300/pc-nc-kia-seltos-2027", 1, "", 0),
      HD("Kia", "Seltos", "SELTOS ACTION 1.6 T-GDI DCT FWD", "seltos", "Bensin", 3895, 1000, 995, 59, "Hisings Kärra", null, "250298/pc-nc-kia-seltos-2027", 1, "", 0),
      HD("Kia", "Seltos", "Seltos ACTION Automat", "seltos", "Bensin", 3895, 1000, 995, 59, "Alingsås", null, "248160/pc-nc-kia-seltos-2027", 0, "", 0),
      HD("Kia", "Seltos", "Seltos ADVANCE 1.6 T-GDI DCT FWD", "seltos", "Bensin", 4095, 1000, 995, 59, "Hisings Kärra", null, "259630/pc-nc-kia-seltos-2027", 1, "", 0),
      HD("Kia", "Seltos", "Seltos ADVANCE 1.6 T-GDI DCT FWD", "seltos", "Bensin", 4095, 1000, 995, 59, "Borås", [57.72, 12.94], "250582/pc-nc-kia-seltos-2027", 0, "", 0),
      HD("Kia", "Seltos", "SELTOS ADVANCE 1.6 T-GDI DCT FWD", "seltos", "Bensin", 4095, 1000, 995, 59, "Hisings Kärra", null, "249647/pc-nc-kia-seltos-2027", 1, "", 0),
      HD("Kia", "Seltos", "Seltos ADVANCE 1.6 T-GDI DCT FWD. LAGER", "seltos", "Bensin", 4095, 1000, 995, 59, "Kungsbacka", [57.49, 12.08], "241699/pc-nc-kia-seltos-2027", 1, "", 0),
      HD("Kia", "Seltos", "Seltos ADVANCE", "seltos", "Bensin", 4095, 1000, 995, 59, "Kungsbacka", [57.49, 12.08], "245862/pc-nc-kia-seltos-2027", 1, "", 0),
      HD("Kia", "Seltos", "Seltos X-LINE 1.6 T-GDI DCT AWD", "seltos", "Bensin", 4995, 1000, 995, 59, "Borås", [57.72, 12.94], "252750/pc-nc-kia-seltos-2027", 0, "", 0),
      HD("Kia", "Seltos", "SELTOS X-LINE 1.6 T-GDI DCT AWD", "seltos", "Bensin", 4995, 1000, 995, 59, "Jönköping", [57.78, 14.16], "249256/pc-nc-kia-seltos-2027", 1, "", 0),
      HD("Kia", "Seltos", "Seltos X-LINE AWD. LAGER", "seltos", "Bensin", 4995, 1000, 995, 59, "Kungsbacka", [57.49, 12.08], "245861/pc-nc-kia-seltos-2027", 1, "", 0),
      HD("Kia", "Seltos", "Seltos X-LINE 1.6 T-GDI DCT AWD", "seltos", "Bensin", 4995, 1000, 995, 59, "Kristianstad", [56.03, 14.16], "241717/pc-nc-kia-seltos-2027", 1, "", 0),
      HD("Kia", "Seltos", "Seltos X-Line 1.6 T. AWD", "seltos", "Bensin", 4995, 1000, 995, 59, "Kungsbacka", [57.49, 12.08], "241853/pc-nc-kia-seltos-2027", 0, "", 0),
      HD("Kia", "Sorento", "Sorento PHEV AWD ADVANCE PLUS", "sorento", "Laddhybrid", 7845, 1000, 995, 59, "Norrtälje", [59.76, 18.7], "234297/pc-nc-kia-sorento-2026", 1, "", 0),
      HD("Kia", "Sorento", "Sorento Plug-in Hybrid AWD Advance, Fria v-hjul", "sorento", "Laddhybrid", 8445, 1000, 995, 59, "Trelleborg", null, "221570/pc-nc-kia-sorento-2026", 1, "", 0),
      HD("Kia", "Sorento", "Sorento PHEV AWD ADVANCE PLUS", "sorento", "Laddhybrid", 8845, 1000, 995, 59, "Norrtälje", [59.76, 18.7], "237272/pc-nc-kia-sorento-2026", 1, "", 0),
      HD("Kia", "Sorento", "Sorento Plug In Hybrid AUT AWD ADVANCE PLUS PANORAMA", "sorento", "Laddhybrid", 9045, 1000, 995, 59, "Kristianstad", [56.03, 14.16], "253025/pc-nc-kia-sorento-2027", 1, "", 0),
      HD("Kia", "Sorento", "Sorento PHEV ADVANCE PLUS PANORAMA *BUSINESS EDITION", "sorento", "Laddhybrid", 9045, 1000, 995, 59, "Hisings Kärra", null, "259377/pc-nc-kia-sorento-2027", 0, "", 0),
      HD("Kia", "Sorento", "Sorento PHEV ADVANCE PLUS PANO", "sorento", "Laddhybrid", 9045, 1000, 995, 59, "Norrtälje", [59.76, 18.7], "242527/pc-nc-kia-sorento-2027", 1, "", 0),
      HD("Kia", "Sportage", "Sportage PHEV 288HK AWD AUT Advance", "sportage", "Laddhybrid", 4695, 1000, 995, 59, "Alingsås", null, "228511/pc-nc-kia-sportage-2027", 1, "", 0),
      HD("Kia", "Sportage", "SPORTAGE PHEV GT LINE", "sportage", "Laddhybrid", 5595, 1000, 995, 59, "Hisings Kärra", null, "260448/pc-nc-kia-sportage-2027", 1, "", 0),
      HD("Kia", "Sportage", "SPORTAGE PHEV GT LINE *2,99%", "sportage", "Laddhybrid", 5595, 1000, 995, 59, "Mölndal", [57.66, 12.01], "245348/pc-nc-kia-sportage-2026", 1, "", 0),
      HD("Kia", "Sportage", "Sportage GT Line", "sportage", "Laddhybrid", 5595, 1000, 995, 59, "Värnamo", null, "231653/pc-nc-kia-sportage-2027", 0, "", 0),
      HD("Kia", "Sportage Plug-In Hybrid", "Sportage Plug-In Hybrid PHEV ACTION *FRIA VINTERHJUL* *2.99%", null, "Laddhybrid", 4695, 1000, 995, 59, "Hisings Kärra", null, "259631/pc-nc-kia-sportage-plug-in-hybrid-2027", 1, "", 0),
      HD("Kia", "Sportage Plug-In Hybrid", "Sportage Plug-In Hybrid ACTION *FRIA VINTERHJUL* 2,99%", null, "Laddhybrid", 4695, 1000, 995, 59, "Hisings Kärra", null, "257114/pc-nc-kia-sportage-plug-in-hybrid-2027", 1, "", 0),
      HD("Kia", "Sportage Plug-In Hybrid", "Sportage Plug-In Hybrid SPORTAGE PHEV ACTION", null, "Laddhybrid", 4695, 1000, 995, 59, "Hisings Kärra", null, "254881/pc-nc-kia-sportage-plug-in-hybrid-2027", 0, "", 0),
      HD("Kia", "Sportage Plug-In Hybrid", "Sportage Plug-In Hybrid ACTION *V-HJUL INGÅR & 2,99%", null, "Laddhybrid", 4695, 1000, 995, 59, "Kista", [59.4, 17.94], "249409/pc-nc-kia-sportage-plug-in-hybrid-2027", 1, "", 0),
      HD("Kia", "Sportage Plug-In Hybrid", "Sportage Plug-In Hybrid Action", null, "Hybrid", 4695, 1000, 995, 59, "Helsingborg", [56.05, 12.69], "226264/pc-nc-kia-sportage-plug-in-hybrid-2026", 1, "", 0),
      HD("Kia", "Sportage Plug-In Hybrid", "Sportage Plug-In Hybrid ADVANCE", null, "Laddhybrid", 4995, 1000, 995, 59, "Hisings Kärra", null, "249573/pc-nc-kia-sportage-plug-in-hybrid-2027", 0, "", 0),
      HD("Kia", "Sportage Plug-In Hybrid", "Sportage Plug-In Hybrid Advance *2,99%", null, "Laddhybrid", 4995, 1000, 995, 59, "Ängelholm", null, "229403/pc-nc-kia-sportage-plug-in-hybrid-2027", 1, "", 0),
      HD("Kia", "Sportage Plug-In Hybrid", "Sportage Plug-In Hybrid Advance", null, "Laddhybrid", 4995, 1000, 995, 59, "Helsingborg", [56.05, 12.69], "225973/pc-nc-kia-sportage-plug-in-hybrid-2026", 1, "", 0),
      HD("Kia", "Sportage Plug-In Hybrid", "Sportage Plug-In Hybrid PHEV GT LINE", null, "Laddhybrid", 4995, 1000, 995, 59, "Norrtälje", [59.76, 18.7], "222064/pc-nc-kia-sportage-plug-in-hybrid-2026", 0, "", 0),
      HD("Kia", "Sportage Plug-In Hybrid", "Sportage Plug-In Hybrid GT LINE *2.99%", null, "Laddhybrid", 5595, 1000, 995, 59, "Hisings Kärra", null, "261632/pc-nc-kia-sportage-plug-in-hybrid-2027", 0, "", 0),
      HD("Kia", "Sportage Plug-In Hybrid", "Sportage Plug-In Hybrid GT LINE AWD AUT 288hk \"2,99%", null, "Laddhybrid", 5595, 1000, 995, 59, "Kristianstad", [56.03, 14.16], "260056/pc-nc-kia-sportage-plug-in-hybrid-2027", 1, "", 0),
      HD("Kia", "Sportage Plug-In Hybrid", "Sportage Plug-In Hybrid GT LINE", null, "Laddhybrid", 5595, 1000, 995, 59, "Jönköping", [57.78, 14.16], "261659/pc-nc-kia-sportage-plug-in-hybrid-2027", 1, "", 0),
      HD("Kia", "Sportage Plug-In Hybrid", "Sportage Plug-In Hybrid GT LINE PANORAMA 2.99%! FRIA VINTERHJUL", null, "Laddhybrid", 5895, 1000, 995, 59, "Hisings Kärra", null, "262578/pc-nc-kia-sportage-plug-in-hybrid-2027", 0, "", 0),
      HD("Kia", "Sportage Plug-In Hybrid", "Sportage Plug-In Hybrid GT-Line *2,99", null, "Laddhybrid", 5595, 1000, 995, 59, "Helsingborg", [56.05, 12.69], "260075/pc-nc-kia-sportage-plug-in-hybrid-2027", 1, "", 0),
      HD("Kia", "Sportage Plug-In Hybrid", "Sportage Plug-In Hybrid GT LINE PHEV AUT AWD", null, "Laddhybrid", 5595, 1000, 995, 59, "Borås", [57.72, 12.94], "257267/pc-nc-kia-sportage-plug-in-hybrid-2027", 0, "", 0),
      HD("Kia", "Sportage Plug-In Hybrid", "Sportage Plug-In Hybrid GT LINE *V-HJUL INGÅR & 2,99%", null, "Laddhybrid", 5595, 1000, 995, 59, "Kista", [59.4, 17.94], "250847/pc-nc-kia-sportage-plug-in-hybrid-2027", 1, "", 0),
      HD("Kia", "Sportage Plug-In Hybrid", "Sportage Plug-In Hybrid GT-LINE /SUPER", null, "Laddhybrid", 5595, 1000, 995, 59, "Danderyd", [59.4, 18.04], "245853/pc-nc-kia-sportage-plug-in-hybrid-2027", 1, "", 0),
      HD("Kia", "Sportage Plug-In Hybrid", "Sportage Plug-In Hybrid GT Line", null, "Hybrid", 5595, 1000, 995, 59, "Helsingborg", [56.05, 12.69], "226235/pc-nc-kia-sportage-plug-in-hybrid-2026", 1, "", 0),
      HD("Kia", "Sportage Plug-In Hybrid", "Sportage Plug-In Hybrid GT-Line", null, "Laddhybrid", 5595, 1000, 995, 59, "Ängelholm", null, "213292/pc-nc-kia-sportage-plug-in-hybrid-2027", 1, "", 0),
      HD("Kia", "Sportage Plug-In Hybrid", "Sportage Plug-In Hybrid GT LINE PANORAMA TWO COLOR", null, "Laddhybrid", 5895, 1000, 995, 59, "Ängelholm", null, "262522/pc-nc-kia-sportage-plug-in-hybrid-2027", 1, "", 0),
      HD("Kia", "Sportage Plug-In Hybrid", "Sportage Plug-In Hybrid SPORTAGE PHEV GT LINE PANORAMA TWO COLOR", null, "Laddhybrid", 5895, 1000, 995, 59, "Kungsbacka", [57.49, 12.08], "262340/pc-nc-kia-sportage-plug-in-hybrid-2027", 0, "", 0),
      HD("Kia", "Sportage Plug-In Hybrid", "Sportage Plug-In Hybrid GT-Line Panorama Two Color", null, "Laddhybrid", 5895, 1000, 995, 59, "Helsingborg", [56.05, 12.69], "260078/pc-nc-kia-sportage-plug-in-hybrid-2027", 1, "", 0),
      HD("Kia", "Sportage Plug-In Hybrid", "Sportage Plug-In Hybrid GT LINE PANORAMA BUSINESS EDITION* FRIA VINTERHJUL", null, "Laddhybrid", 5895, 1000, 995, 59, "Hisings Kärra", null, "260234/pc-nc-kia-sportage-plug-in-hybrid-2027", 1, "", 0),
      HD("Kia", "Sportage Plug-In Hybrid", "Sportage Plug-In Hybrid GT-LINE PANORAMA BUSINESS EDITION* SNABB", null, "Laddhybrid", 5895, 1000, 995, 59, "Hisings Kärra", null, "259848/pc-nc-kia-sportage-plug-in-hybrid-2027", 1, "", 0),
      HD("Kia", "Sportage Plug-In Hybrid", "Sportage Plug-In Hybrid GT-LINE PANORAMA", null, "Laddhybrid", 5895, 1000, 995, 59, "Hisings Kärra", null, "260182/pc-nc-kia-sportage-plug-in-hybrid-2027", 1, "", 0),
      HD("Kia", "Sportage Plug-In Hybrid", "Sportage Plug-In Hybrid GT LINE PANORAMA 2.99%! FRIA VINTERHJUL", null, "Laddhybrid", 5895, 1000, 995, 59, "Hisings Kärra", null, "259846/pc-nc-kia-sportage-plug-in-hybrid-2027", 1, "", 0),
      HD("Kia", "Sportage Plug-In Hybrid", "Sportage Plug-In Hybrid GT LINE PANORAMA 2-COLOR *FRIA VINTERHJUL", null, "Laddhybrid", 5895, 1000, 995, 59, "Hisings Kärra", null, "259120/pc-nc-kia-sportage-plug-in-hybrid-2027", 0, "", 0),
      HD("Kia", "Sportage Plug-In Hybrid", "Sportage Plug-In Hybrid GT LINE PANORAMA AWD AUT \"2,99%", null, "Laddhybrid", 5895, 1000, 995, 59, "Kristianstad", [56.03, 14.16], "253026/pc-nc-kia-sportage-plug-in-hybrid-2027", 1, "", 0),
      HD("Kia", "Sportage Plug-In Hybrid", "Sportage Plug-In Hybrid PHEV GT LINE PANORAMA TWO COLOR", null, "Laddhybrid", 5895, 1000, 995, 59, "Kungsbacka", [57.49, 12.08], "256285/pc-nc-kia-sportage-plug-in-hybrid-2027", 1, "", 0),
      HD("Kia", "Sportage Plug-In Hybrid", "Sportage Plug-In Hybrid GT LINE PANORAMA TWO COLOR \"", null, "Laddhybrid", 5895, 1000, 995, 59, "Kristianstad", [56.03, 14.16], "247481/pc-nc-kia-sportage-plug-in-hybrid-2027", 1, "", 0),
      HD("Kia", "Sportage Plug-In Hybrid", "Sportage Plug-In Hybrid GT-Line *2,99%", null, "Laddhybrid", 5995, 1000, 995, 59, "Ängelholm", null, "209283/pc-nc-kia-sportage-plug-in-hybrid-2027", 1, "", 0),
      HD("Kia", "Stonic", "Stonic 1.0T AUT ADVANCE", "stonic", "Bensin", 3295, 1000, 995, 59, "Kista", [59.4, 17.94], "266918/pc-nc-kia-stonic-2027", 1, "", 0),
      HD("Kia", "Stonic", "Stonic Action", "stonic", "Bensin", 3295, 1000, 995, 59, "Alingsås", null, "232808/pc-nc-kia-stonic-2026", 1, "", 0),
      HD("Kia", "Stonic", "Stonic Advance Hybrid *LANSERINGS", "stonic", "Hybrid", 3295, 1000, 995, 59, "Norrtälje", [59.76, 18.7], "222070/pc-nc-kia-stonic-2026", 0, "", 0),
      HD("Kia", "Stonic", "Stonic ACTION *LANSERINGS", "stonic", "Bensin", 3295, 1000, 995, 59, "Norrtälje", [59.76, 18.7], "222080/pc-nc-kia-stonic-2026", 0, "", 0),
      HD("Kia", "Stonic", "Stonic PE2 1.0 T-GDI MHEV DCT ADVANCE", "stonic", "Bensin", 3295, 1000, 995, 59, "Alingsås", null, "221931/pc-nc-kia-stonic-2026", 0, "", 0),
      HD("Kia", "Stonic", "Stonic PE2 1.0 T-GDI MHEV DCT ACTION", "stonic", "Hybrid", 3495, 1000, 995, 59, "Helsingborg", [56.05, 12.69], "217009/pc-nc-kia-stonic-2026", 1, "", 0),
      HD("Kia", "Stonic", "Stonic 1.0 T-GDI DCT Action *Lanserings", "stonic", "Bensin", 4307, 1000, 995, 59, "Ängelholm", null, "209724/pc-nc-kia-stonic-2026", 1, "", 0),
      HD("Kia", "Stonic", "Stonic 1.0 T-GDI MHEV DCT ADVANCE *Lanserings", "stonic", "Bensin", 4589, 1000, 995, 59, "Ängelholm", null, "209723/pc-nc-kia-stonic-2026", 1, "", 0),
      HD("MG", "4 EV Urban", "4 EV Urban 43kwh / Privatleasa fr", null, "El", 2995, 1000, 0, 0, "Trollhättan", [58.28, 12.29], "264835/pc-nc-mg-4-ev-urban-2026", 1, "", 1),
      HD("MG", "4 EV Urban", "4 EV Urban MG4 EV URBAN PREMIUM 54KWH", null, "El", 2995, 1000, 0, 0, "Uddevalla", [58.35, 11.94], "262172/pc-nc-mg-4-ev-urban-2026", 0, "", 1),
      HD("MG", "4 EV Urban", "4 EV Urban Comfort 43kWh 160hk 0%", null, "El", 2995, 1000, 0, 0, "Segeltorp", [59.28, 17.94], "260412/pc-nc-mg-4-ev-urban-2026", 1, "", 1),
      HD("MG", "4 EV Urban", "4 EV Urban Comfort 43kWh 160hk", null, "El", 2995, 1000, 0, 0, "Segeltorp", [59.28, 17.94], "259649/pc-nc-mg-4-ev-urban-2026", 1, "", 1),
      HD("MG", "4 EV Urban", "4 EV Urban Comfort 325km WLTP Privatlease", null, "El", 2995, 1000, 0, 0, "Eskilstuna", [59.37, 16.51], "256769/pc-nc-mg-4-ev-urban-2026", 1, "", 1),
      HD("MG", "4 EV Urban", "4 EV Urban", null, "El", 2995, 1000, 995, 60, "Varberg", [57.11, 12.25], "244782/pc-nc-mg-4-ev-urban-2026", 1, "", 1),
      HD("MG", "4 EV Urban", "4 EV Urban COMFORT", null, "El", 2995, 1000, 0, 0, "Malmö", [55.6, 13.0], "241830/pc-nc-mg-4-ev-urban-2026", 1, "", 1),
      HD("MG", "4 EV Urban", "4 EV Urban Urban", null, "El", 2995, 1000, 995, 59, "Varberg", [57.11, 12.25], "234881/pc-nc-mg-4-ev-urban-2026", 1, "", 1),
      HD("MG", "4 EV Urban", "4 EV Urban Comfort 43kWh", null, "El", 3212, 1000, 0, 0, "Segeltorp", [59.28, 17.94], "261771/pc-nc-mg-4-ev-urban-2026", 1, "", 1),
      HD("MG", "4 EV Urban", "4 EV Urban PREMIUM 54KWH", null, "El", 4250, 1000, 0, 0, "Mölndal", [57.66, 12.01], "266173/pc-nc-mg-4-ev-urban-2026", 0, "", 1),
      HD("MG", "4 EV Urban", "4 EV Urban 54kWh 160hk", null, "El", 4250, 1000, 0, 0, "Segeltorp", [59.28, 17.94], "262725/pc-nc-mg-4-ev-urban-2026", 1, "", 1),
      HD("MG", "4 EV Urban", "4 EV Urban Premium 54kWh 405km Range Privatlease", null, "El", 4250, 1000, 995, 59, "Eskilstuna", [59.37, 16.51], "249615/pc-nc-mg-4-ev-urban-2026", 1, "", 1),
      HD("MG", "4 EV Urban", "4 EV Urban PREMIUM 54KWH", null, "El", 4250, 1000, 0, 0, "Halmstad", [56.67, 12.86], "262703/pc-nc-mg-4-ev-urban-2026", 1, "", 1),
      HD("MG", "4 EV Urban", "4 EV Urban MG4 EV URBAN PREMIUM", null, "El", 4250, 3000, 995, 59, "Kista", [59.4, 17.94], "258835/pc-nc-mg-4-ev-urban-2026", 1, "", 1),
      HD("MG", "4 EV Urban", "4 EV Urban PREMIUM 54KWH", null, "El", 4250, 1000, 0, 0, "Alingsås", null, "250668/pc-nc-mg-4-ev-urban-2026", 1, "", 1),
      HD("MG", "4 EV Urban", "4 EV Urban MG4 EV URBAN PREMIUM 54KWH (BLACK) - BLACK PEARL", null, "El", 4390, 1000, 0, 0, "Jönköping", [57.78, 14.16], "262901/pc-nc-mg-4-ev-urban-2026", 1, "", 1),
      HD("MG", "4 EV Urban", "4 EV Urban 54kWh", null, "El", 4466, 1000, 0, 0, "Varberg", [57.11, 12.25], "260323/pc-nc-mg-4-ev-urban-2026", 0, "", 1),
      HD("MG", "4 EV Urban", "4 EV Urban PREMIUM 54KWH", null, "El", 4466, 1000, 0, 0, "Kristianstad", [56.03, 14.16], "258177/pc-nc-mg-4-ev-urban-2026", 1, "", 1),
      HD("MG", "4 EV Urban Värmepump", "4 EV Urban Värmepump", null, "El", 2995, 1000, 0, 0, "Hisings Kärra", null, "240886/pc-nc-mg-4-ev-urban-varmepump-2026", 0, "", 1),
      HD("MG", "S5", "S5 Comfort 49 kWh 340km Range", null, "El", 4295, 1000, 995, 59, "Eskilstuna", [59.37, 16.51], "249617/pc-nc-mg-s5-2026", 1, "", 1),
      HD("MG", "S5", "S5 EV LUXURY 64KWH (BLACK) - DOVER WHITE", null, "El", 4995, 1000, 0, 0, "Kristianstad", [56.03, 14.16], "262351/pc-nc-mg-s5-2026", 0, "", 0),
      HD("MG", "S5", "S5 EV Luxury 64kWh", null, "El", 4995, 1000, 0, 0, "Varberg", [57.11, 12.25], "262056/pc-nc-mg-s5-2026", 0, "", 0),
      HD("MG", "S5", "S5 MGS5 EV LUXURY 64KWH (BLACK) - DOVER WHITE", null, "El", 4995, 1000, 0, 0, "Lund", [55.7, 13.19], "261902/pc-nc-mg-s5-2026", 0, "", 0),
      HD("MG", "S5", "S5 LUXURY 64KWH", null, "El", 4995, 1000, 0, 0, "Alingsås", null, "245545/pc-nc-mg-s5-2025", 1, "", 0),
      HD("MG", "S5", "S5 LUXURY 64 KWH", null, "El", 4995, 1000, 0, 0, "Mölndal", [57.66, 12.01], "242369/pc-nc-mg-s5-2025", 1, "", 0),
      HD("MG", "S6", "S6 EV LUXURY AWD 77KWH (BLACK) - DOVER WHITE", null, "El", 6950, 1000, 995, 59, "Jönköping", [57.78, 14.16], "234816/pc-nc-mg-s6-2026", 1, "", 0),
      HD("MG", "S6", "S6 EV LUXURY 77 KWH AWD - LADDKORT", null, "El", 6995, 1000, 0, 0, "Uddevalla", [58.35, 11.94], "260988/pc-nc-mg-s6-2026", 1, "", 0),
      HD("MG", "S6", "S6 EV Luxury AWD 485km Range 0%", null, "El", 6995, 1000, 0, 0, "Eskilstuna", [59.37, 16.51], "251056/pc-nc-mg-s6-2027", 1, "", 0),
      HD("MG", "S6", "S6 EV LUXURY AWD 77 KWH", null, "El", 6995, 1000, 0, 0, "Borås", [57.72, 12.94], "246663/pc-nc-mg-s6-2026", 1, "", 0),
      HD("MG", "S6", "S6 MGS6 EV LUXURY AWD 77KWH", null, "El", 6995, 1000, 995, 59, "Kista", [59.4, 17.94], "245258/pc-nc-mg-s6-2026", 1, "", 0),
      HD("MG", "S6", "S6 MGS6 EV LUXURY AWD 77KWH (BLACK) - COSMIC SILVER", null, "El", 6995, 1000, 0, 0, "Varberg", [57.11, 12.25], "239571/pc-nc-mg-s6-2026", 1, "", 0),
      HD("MG", "S6", "S6 MGS6 EV LUXURY AWD 77KWH - ARCTIC WHITE 0%", null, "El", 6995, 1000, 0, 0, "Lund", [55.7, 13.19], "238740/pc-nc-mg-s6-2026", 1, "", 0),
      HD("MG", "S6", "S6 LUXURY 77KWH AWD", null, "El", 6995, 1000, 0, 0, "Alingsås", null, "241199/pc-nc-mg-s6-2026", 1, "", 0),
      HD("MG", "S6", "S6 EV LUXURY AWD 77KWH", null, "El", 6995, 1000, 0, 0, "Hisings Kärra", null, "238715/pc-nc-mg-s6-2026", 0, "", 0),
      HD("MG", "S6", "S6 LUXURY AWD 77KWH", null, "El", 6995, 1000, 0, 0, "Trollhättan", [58.28, 12.29], "238315/pc-nc-mg-s6-2026", 1, "", 0),
      HD("MINI", "Aceman", "Aceman E Blackyard Backkamera / Apple CarPay", null, "El", 4795, 1000, 595, 55, "Danderyd", [59.4, 18.04], "243123/pc-nc-mini-aceman-2026", 1, "", 0),
      HD("MINI", "Cooper", "Cooper E Blackyard Backkamera / Apple CarPlay", null, "El", 4095, 1000, 595, 55, "Danderyd", [59.4, 18.04], "242332/pc-nc-mini-cooper-2026", 1, "", 1),
      HD("MINI", "Cooper S", "Cooper S 5-dörrar", null, "Bensin", 3195, 1000, 595, 55, "Danderyd", [59.4, 18.04], "264012/pc-nc-mini-cooper-s-2027", 1, "", 0),
      HD("MINI", "Countryman", "Countryman S ALL4 Blackyard PRO Edition", null, "Bensin", 3995, 1000, 595, 55, "Danderyd", [59.4, 18.04], "263981/pc-nc-mini-countryman-2027", 1, "", 0),
      HD("MINI", "Countryman", "Countryman E Blackyard Pro", null, "El", 4695, 1000, 595, 55, "Danderyd", [59.4, 18.04], "264014/pc-nc-mini-countryman-2027", 1, "", 0),
      HD("Mercedes-Benz", "A-Klass", "A-Klass 250 e", null, "Laddhybrid", 4995, 1500, 695, 65, "Hisings Kärra", null, "266516/pc-nc-mercedes-benz-a-class-2027", 0, "", 0),
      HD("Mercedes-Benz", "A-Klass", "A-Klass A250 \"LEASING", null, "Laddhybrid", 4995, 1500, 695, 65, "Ängelholm", null, "264976/pc-nc-mercedes-benz-a-class-2026", 0, "", 0),
      HD("Mercedes-Benz", "A-Klass", "A-Klass 250 e LEASING", null, "Laddhybrid", 4995, 1500, 695, 65, "Uddevalla", [58.35, 11.94], "264244/pc-nc-mercedes-benz-a-class-2027", 1, "", 0),
      HD("Mercedes-Benz", "A-Klass", "A-Klass 250e", null, "Laddhybrid", 4995, 1500, 695, 65, "Kristianstad", [56.03, 14.16], "262460/pc-nc-mercedes-benz-a-class-2027", 0, "", 0),
      HD("Mercedes-Benz", "A-Klass", "A-Klass 250 e AMG Advanced Edition", null, "Laddhybrid", 4995, 1500, 695, 65, "Hisings Kärra", null, "260416/pc-nc-mercedes-benz-a-class-2027", 1, "", 0),
      HD("Mercedes-Benz", "A-Klass", "A-Klass 250 e AMG Night", null, "Laddhybrid", 4995, 1500, 695, 65, "Halmstad", [56.67, 12.86], "260138/pc-nc-mercedes-benz-a-class-2027", 1, "", 0),
      HD("Mercedes-Benz", "A-Klass", "A-Klass 250 e", null, "Laddhybrid", 4995, 1500, 695, 65, "Uddevalla", [58.35, 11.94], "259364/pc-nc-mercedes-benz-a-class-2027", 1, "", 0),
      HD("Mercedes-Benz", "A-Klass", "A-Klass 250e", null, "Laddhybrid", 4995, 1500, 695, 65, "Alingsås", null, "259128/pc-nc-mercedes-benz-a-class-2027", 0, "", 0),
      HD("Mercedes-Benz", "A-Klass", "A-Klass 250 e Halvkombi AMG Advanced Edition", null, "Laddhybrid", 4995, 1500, 695, 65, "Varberg", [57.11, 12.25], "255151/pc-nc-mercedes-benz-a-class-2027", 0, "", 0),
      HD("Mercedes-Benz", "A-Klass", "A-Klass 250 e", null, "Laddhybrid", 4995, 1500, 695, 65, "Mölndal", [57.66, 12.01], "251049/pc-nc-mercedes-benz-a-class-2027", 0, "", 0),
      HD("Mercedes-Benz", "A-Klass", "A-Klass 250 E", null, "Laddhybrid", 4995, 1500, 695, 65, "Västra Frölunda", null, "227250/pc-nc-mercedes-benz-a-class-2026", 1, "", 0),
      HD("Mercedes-Benz", "A-Klass", "A-Klass 250 e AMG Advanced Edition", null, "Laddhybrid", 4995, 1500, 695, 65, "Kungsbacka", [57.49, 12.08], "237749/pc-nc-mercedes-benz-a-class-2027", 1, "", 0),
      HD("Mercedes-Benz", "CLA", "CLA 250+ AMG LINE PLUS", "cla", "El", 6121, 1500, 695, 65, "Västra Frölunda", null, "188503/pc-nc-mercedes-benz-cla-2026", 0, "", 0),
      HD("Mercedes-Benz", "CLA", "CLA 250+ Advanced Edition *Lager", "cla", "El", 6141, 1500, 695, 65, "Varberg", [57.11, 12.25], "260401/pc-nc-mercedes-benz-cla-2025", 1, "", 0),
      HD("Mercedes-Benz", "CLA", "CLA 250+ SHOOTING BRAKE *BESTÄLLNING", "cla", "El", 7678, 1500, 695, 65, "Västra Frölunda", null, "223903/pc-nc-mercedes-benz-cla-2027", 1, "", 0),
      HD("Mercedes-Benz", "CLA", "CLA 350 4MATIC Advanced", "cla", "El", 7899, 1500, 695, 65, "Ängelholm", null, "218243/pc-nc-mercedes-benz-cla-2026", 1, "", 0),
      HD("Mercedes-Benz", "EQE", "EQE 350+", null, "El", 6695, 1500, 695, 65, "Uddevalla", [58.35, 11.94], "262576/pc-nc-mercedes-benz-eqe-2026", 1, "", 0),
      HD("Mercedes-Benz", "GLA", "GLA 250 e AMG Advanced Edition", null, "Laddhybrid", 8318, 1500, 695, 65, "Kungsbacka", [57.49, 12.08], "264690/pc-nc-mercedes-benz-gla-2026", 1, "", 0),
      HD("Mercedes-Benz", "GLB", "GLB 250+ Advanced Edition", "glb", "El", 7283, 1500, 695, 65, "Kungsbacka", [57.49, 12.08], "260386/pc-nc-mercedes-benz-glb-2027", 1, "", 0),
      HD("Nissan", "Ariya", "Ariya Advance 63kwh", null, "El", 6516, 3000, 995, 59, "Helsingborg", [56.05, 12.69], "217028/pc-nc-nissan-ariya-2025", 0, "", 0),
      HD("Nissan", "Ariya", "Ariya Advance 63 KWH 109", null, "El", 6564, 1000, 995, 59, "Kista", [59.4, 17.94], "266149/pc-nc-nissan-ariya-2025", 1, "", 0),
      HD("Nissan", "Ariya", "Ariya 63Khw Advance *3 år fri service// 9000 mil", null, "El", 6564, 1000, 995, 59, "Borås", [57.72, 12.94], "244912/pc-nc-nissan-ariya-2024", 0, "", 0),
      HD("Nissan", "Juke", "Juke N-Connecta P-LEASING", "juke", "Bensin", 2899, 1000, 995, 59, "Kista", [59.4, 17.94], "266153/pc-nc-nissan-juke-2025", 1, "", 0),
      HD("Nissan", "Juke", "Juke", "juke", "Hybrid", 2995, 1000, 995, 59, "Halmstad", [56.67, 12.86], "218122/pc-nc-nissan-juke-2024", 0, "", 0),
      HD("Nissan", "Juke", "Juke DIG-T 114HP 7DCT Acenta", "juke", "Bensin", 2995, 1000, 995, 59, "Alingsås", null, "213826/pc-nc-nissan-juke-2025", 1, "", 0),
      HD("Nissan", "Juke", "Juke Acenta", "juke", "Bensin", 2995, 1000, 995, 59, "Alingsås", null, "209035/pc-nc-nissan-juke-2025", 0, "", 0),
      HD("Nissan", "Juke", "Juke DIG-T 114HP 7DCT Acenta", "juke", "Bensin", 2995, 1000, 995, 59, "Mölndal", [57.66, 12.01], "202003/pc-nc-nissan-juke-2025", 1, "", 0),
      HD("Nissan", "Juke", "Juke DIG-T DCT Acenta", "juke", "Bensin", 2995, 1000, 995, 59, "Mölndal", [57.66, 12.01], "187699/pc-nc-nissan-juke-2025", 1, "", 0),
      HD("Nissan", "Juke", "Juke Acenta / Backkamera / Apple CarPlay / 4 år Service", "juke", "Bensin", 3186, 1000, 995, 59, "Mölndal", [57.66, 12.01], "202007/pc-nc-nissan-juke-2025", 0, "", 0),
      HD("Nissan", "Juke", "Juke DIG-T 114 / 3 års Service / CarPlay & Android Auto", "juke", "Bensin", 3186, 1000, 995, 59, "Mölndal", [57.66, 12.01], "199684/pc-nc-nissan-juke-2025", 0, "", 0),
      HD("Nissan", "Juke", "Juke DIG-T 114 Automat Acenta Plus 0kr Serviceavtal", "juke", "Bensin", 3295, 1000, 995, 59, "Varberg", [57.11, 12.25], "245845/pc-nc-nissan-juke-2027", 0, "", 0),
      HD("Nissan", "Juke", "Juke ACENTA PLUS", "juke", "Bensin", 3295, 3000, 995, 59, "Halmstad", [56.67, 12.86], "243127/pc-nc-nissan-juke-2026", 1, "", 0),
      HD("Nissan", "Juke", "Juke ACENTA PLUS *Inkl. Serviceavtal", "juke", "Bensin", 3295, 1000, 995, 59, "Alingsås", null, "124619/pc-nc-nissan-juke-2027", 0, "", 0),
      HD("Nissan", "Juke", "Juke 6MT Acenta", "juke", "Bensin", 3295, 1000, 995, 59, "Mölndal", [57.66, 12.01], "117891/pc-nc-nissan-juke-2025", 0, "", 0),
      HD("Nissan", "Juke", "Juke Acenta", "juke", "Bensin", 3295, 1000, 995, 59, "Uddevalla", [58.35, 11.94], "92536/pc-nc-nissan-juke-2026", 0, "", 0),
      HD("Nissan", "Juke", "Juke DIG-T 114 N-Connecta / 3 års service / CarPlay & Android Aut", "juke", "Bensin", 3386, 1000, 995, 59, "Mölndal", [57.66, 12.01], "201042/pc-nc-nissan-juke-2025", 0, "", 0),
      HD("Nissan", "Juke", "Juke N-Connecta", "juke", "Bensin", 3386, 1000, 995, 59, "Mölndal", [57.66, 12.01], "136603/pc-nc-nissan-juke-2025", 1, "", 0),
      HD("Nissan", "Juke", "Juke Pulse", "juke", "Bensin", 3695, 1000, 995, 59, "Kista", [59.4, 17.94], "266152/pc-nc-nissan-juke-2026", 1, "", 0),
      HD("Nissan", "Juke", "Juke Pulse Bensin 114hk", "juke", "Bensin", 3695, 1000, 995, 59, "Kristianstad", [56.03, 14.16], "259382/pc-nc-nissan-juke-2027", 1, "", 0),
      HD("Nissan", "Juke Hybrid", "Juke Hybrid N-Connecta Hybrid 61", null, "Hybrid", 4645, 1000, 995, 59, "Kista", [59.4, 17.94], "266151/pc-nc-nissan-juke-hybrid-2025", 1, "", 0),
      HD("Nissan", "Juke Hybrid", "Juke Hybrid Hybrid N-Connecta", null, "Hybrid", 4645, 1000, 995, 59, "Borås", [57.72, 12.94], "207362/pc-nc-nissan-juke-hybrid-2025", 1, "", 0),
      HD("Nissan", "Juke Hybrid", "Juke Hybrid Hybrid Tekna", null, "Hybrid", 4836, 1000, 995, 59, "Borås", [57.72, 12.94], "193085/pc-nc-nissan-juke-hybrid-2025", 1, "", 0),
      HD("Nissan", "Juke Hybrid", "Juke Hybrid Hybrid 143 hk Pulse Serviceavtal 0 kr", null, "Hybrid", 4995, 1000, 995, 59, "Varberg", [57.11, 12.25], "246743/pc-nc-nissan-juke-hybrid-2027", 0, "", 0),
      HD("Nissan", "Leaf", "Leaf P-LEASING", null, "El", 3995, 1000, 995, 59, "Kista", [59.4, 17.94], "266155/pc-nc-nissan-leaf-2026", 1, "", 1),
      HD("Nissan", "Leaf", "Leaf 52kWh Engage", null, "El", 3995, 1000, 995, 59, "Kristianstad", [56.03, 14.16], "257233/pc-nc-nissan-leaf-2026", 1, "", 1),
      HD("Nissan", "Leaf", "Leaf 52kwh Engage", null, "El", 3995, 1000, 995, 59, "Mölndal", [57.66, 12.01], "254213/pc-nc-nissan-leaf-2026", 1, "", 1),
      HD("Nissan", "Leaf", "Leaf ADVANCE 52 kWh", null, "El", 3995, 1000, 995, 59, "Alingsås", null, "255182/pc-nc-nissan-leaf-2026", 0, "", 1),
      HD("Nissan", "Leaf", "Leaf 52kWh", null, "El", 3995, 1000, 995, 59, "Mölndal", [57.66, 12.01], "254877/pc-nc-nissan-leaf-2026", 1, "", 1),
      HD("Nissan", "Leaf", "Leaf 52 kWh", null, "El", 3995, 1000, 995, 59, "Varberg", [57.11, 12.25], "247232/pc-nc-nissan-leaf-2027", 1, "", 1),
      HD("Nissan", "Leaf", "Leaf", null, "El", 3995, 3000, 995, 59, "Halmstad", [56.67, 12.86], "232236/pc-nc-nissan-leaf-2026", 1, "", 1),
      HD("Nissan", "Leaf", "Leaf 52 kWh Engage", null, "El", 3995, 1000, 995, 59, "Varberg", [57.11, 12.25], "221459/pc-nc-nissan-leaf-2027", 0, "", 1),
      HD("Nissan", "Leaf", "Leaf 52kwh Engage / Privatleasa fr", null, "El", 3995, 1000, 995, 59, "Trollhättan", [58.28, 12.29], "214010/pc-nc-nissan-leaf-2026", 1, "", 1),
      HD("Nissan", "Leaf", "Leaf 52 kWh ENGAGE", null, "El", 3995, 1000, 995, 59, "Alingsås", null, "213793/pc-nc-nissan-leaf-2026", 0, "", 1),
      HD("Nissan", "Leaf", "Leaf 52kwh Engage / Privatleasa", null, "El", 3995, 1000, 995, 59, "Trollhättan", [58.28, 12.29], "213341/pc-nc-nissan-leaf-2026", 1, "", 1),
      HD("Nissan", "Leaf", "Leaf 52kWh", null, "El", 4095, 1000, 0, 0, "Mölndal", [57.66, 12.01], "239030/pc-nc-nissan-leaf-2026", 1, "", 1),
      HD("Nissan", "Leaf", "Leaf Engange", null, "El", 4095, 3000, 0, 0, "Halmstad", [56.67, 12.86], "213773/pc-nc-nissan-leaf-2026", 1, "", 1),
      HD("Nissan", "Leaf", "Leaf 52 khw Engage +", null, "El", 4336, 1000, 995, 59, "Borås", [57.72, 12.94], "241638/pc-nc-nissan-leaf-2026", 1, "", 1),
      HD("Nissan", "Leaf", "Leaf ADVANCE", null, "El", 4395, 3000, 995, 59, "Halmstad", [56.67, 12.86], "236356/pc-nc-nissan-leaf-2026", 0, "", 1),
      HD("Nissan", "Leaf", "Leaf 75kWh Evolve", null, "El", 4495, 1000, 0, 0, "Mölndal", [57.66, 12.01], "237128/pc-nc-nissan-leaf-2026", 1, "", 1),
      HD("Nissan", "Leaf", "Leaf 75 kWh Evolve / Beställning / Redo för Provkörning", null, "El", 4495, 1000, 0, 0, "Mölndal", [57.66, 12.01], "237139/pc-nc-nissan-leaf-2026", 0, "", 1),
      HD("Nissan", "Leaf", "Leaf 75kWh Evolve 2-tone", null, "El", 4495, 1000, 0, 0, "Mölndal", [57.66, 12.01], "237129/pc-nc-nissan-leaf-2026", 1, "", 1),
      HD("Nissan", "Leaf", "Leaf 52kWh Advance + 2 Tone Metallic", null, "El", 4563, 1000, 995, 59, "Kristianstad", [56.03, 14.16], "257228/pc-nc-nissan-leaf-2026", 1, "", 1),
      HD("Nissan", "Leaf", "Leaf 62MIL WLTP P-LEASING", null, "El", 4695, 1000, 995, 59, "Kista", [59.4, 17.94], "266154/pc-nc-nissan-leaf-2026", 1, "", 0),
      HD("Nissan", "Leaf", "Leaf 52 kWh Advance", null, "El", 4695, 1000, 0, 0, "Mölndal", [57.66, 12.01], "241438/pc-nc-nissan-leaf-2026", 1, "", 0),
      HD("Nissan", "Leaf", "Leaf 75 kwh Engage 622 km", null, "El", 4695, 1000, 995, 59, "Varberg", [57.11, 12.25], "221650/pc-nc-nissan-leaf-2027", 0, "", 0),
      HD("Nissan", "Leaf", "Leaf 75KWH P-Leasing", null, "El", 4695, 1000, 0, 0, "Värnamo", null, "214583/pc-nc-nissan-leaf-2026", 0, "", 0),
      HD("Nissan", "Leaf", "Leaf EVOLVE 75 kWh 2-tone", null, "El", 4895, 1000, 995, 59, "Kungsbacka", [57.49, 12.08], "245674/pc-nc-nissan-leaf-2026", 1, "", 0),
      HD("Nissan", "Leaf", "Leaf 75 khw Evolve 2 tone", null, "El", 5503, 1000, 995, 59, "Borås", [57.72, 12.94], "242636/pc-nc-nissan-leaf-2026", 1, "", 0),
      HD("Nissan", "Leaf", "Leaf 75KWH EVOLVE", null, "El", 5503, 1000, 0, 0, "Alingsås", null, "214011/pc-nc-nissan-leaf-2026", 0, "", 0),
      HD("Nissan", "Micra", "Micra 52 kWh Evolve * INKL. Vinterhjul & Serviceavtal", "micra", "El", 3895, 1000, 0, 0, "Alingsås", null, "218293/pc-nc-nissan-micra-2026", 0, "", 1),
      HD("Nissan", "Micra", "Micra INKL V-HJUL/SERVICE 3ÅR/INBYTES", "micra", "El", 3995, 1000, 995, 59, "Kista", [59.4, 17.94], "264270/pc-nc-nissan-micra-2026", 1, "", 1),
      HD("Nissan", "Micra", "Micra 40kWh Engage", "micra", "El", 3995, 1000, 995, 59, "Kristianstad", [56.03, 14.16], "257230/pc-nc-nissan-micra-2026", 1, "", 1),
      HD("Nissan", "Micra", "Micra Engage Service & vinterhjul ingår", "micra", "El", 3995, 1000, 995, 59, "Varberg", [57.11, 12.25], "226200/pc-nc-nissan-micra-2026", 0, "", 1),
      HD("Nissan", "Micra", "Micra ENGAGE", "micra", "El", 3995, 1000, 0, 0, "Kungsbacka", [57.49, 12.08], "217070/pc-nc-nissan-micra-2026", 1, "", 1),
      HD("Nissan", "Micra", "Micra Engage 40kWh *INKL. Vinterhjul & Serviceavtal", "micra", "El", 3995, 1000, 995, 59, "Alingsås", null, "216357/pc-nc-nissan-micra-2026", 0, "", 1),
      HD("Nissan", "Micra", "Micra 40kWh", "micra", "El", 3995, 1000, 0, 0, "Mölndal", [57.66, 12.01], "214714/pc-nc-nissan-micra-2026", 1, "", 1),
      HD("Nissan", "Micra", "Micra Engage 40kWh", "micra", "El", 3995, 1000, 995, 59, "Uddevalla", [58.35, 11.94], "200410/pc-nc-nissan-micra-2026", 0, "", 1),
      HD("Nissan", "Micra", "Micra ADVANCE 40kWh *INKL. Vinterhjul & Serviceavtal", "micra", "El", 4295, 1000, 995, 59, "Alingsås", null, "243125/pc-nc-nissan-micra-2026", 0, "", 1),
      HD("Nissan", "Micra", "Micra 40 kWh Advance vinterhjul & Serviceavtal ingår", "micra", "El", 4295, 1000, 995, 59, "Varberg", [57.11, 12.25], "238501/pc-nc-nissan-micra-2026", 0, "", 1),
      HD("Nissan", "Micra", "Micra Advance 40 kWh / 31 mil Räckvidd / Parkeringsvärme", "micra", "El", 4295, 1000, 0, 0, "Mölndal", [57.66, 12.01], "237117/pc-nc-nissan-micra-2026", 0, "", 1),
      HD("Nissan", "Micra", "Micra 40 kWh Advance", "micra", "El", 4296, 1000, 995, 59, "Borås", [57.72, 12.94], "213112/pc-nc-nissan-micra-2026", 1, "", 1),
      HD("Nissan", "Micra", "Micra INKL V-HJUL/SERVICE 3ÅR/INBYTES", "micra", "El", 4595, 1000, 995, 59, "Kista", [59.4, 17.94], "264271/pc-nc-nissan-micra-2026", 1, "", 1),
      HD("Nissan", "Micra", "Micra Advance 52 kWh / 41 mil Räckvidd / Parkeringsvärme", "micra", "El", 4595, 1000, 0, 0, "Mölndal", [57.66, 12.01], "237116/pc-nc-nissan-micra-2026", 0, "", 1),
      HD("Nissan", "Micra", "Micra 52 kWh ADVANCE *INKL. Vinterhjul & Serviceavtal", "micra", "El", 4595, 1000, 995, 59, "Alingsås", null, "208875/pc-nc-nissan-micra-2026", 0, "", 1),
      HD("Nissan", "Micra", "Micra 52 kWh Advance", "micra", "El", 4595, 1000, 0, 0, "Mölndal", [57.66, 12.01], "188884/pc-nc-nissan-micra-2026", 1, "", 1),
      HD("Nissan", "Micra", "Micra 52kWh Advance", "micra", "El", 4768, 1000, 995, 59, "Kristianstad", [56.03, 14.16], "257225/pc-nc-nissan-micra-2026", 1, "", 0),
      HD("Nissan", "Micra", "Micra INKL V-HJUL/SERVICE 3ÅR/INBYTES", "micra", "El", 4795, 1000, 995, 59, "Kista", [59.4, 17.94], "264273/pc-nc-nissan-micra-2026", 1, "", 0),
      HD("Nissan", "Micra", "Micra 52 kWh Evolve *V-Hjul & Service påköpet", "micra", "El", 4895, 1000, 0, 0, "Borås", [57.72, 12.94], "219250/pc-nc-nissan-micra-2026", 1, "", 0),
      HD("Nissan", "Qashqai", "Qashqai ACENTA P-LEASING FR", "qashqai", "Bensin", 2995, 1000, 995, 59, "Kista", [59.4, 17.94], "266331/pc-nc-nissan-qashqai-2026", 1, "", 0),
      HD("Nissan", "Qashqai", "Qashqai 158 hk Mildhybrid Automat Gratis service 3st", "qashqai", "Bensin", 2995, 1000, 995, 59, "Varberg", [57.11, 12.25], "237862/pc-nc-nissan-qashqai-2027", 0, "", 0),
      HD("Nissan", "Qashqai", "Qashqai", "qashqai", "Bensin", 2995, 1000, 995, 59, "Halmstad", [56.67, 12.86], "236359/pc-nc-nissan-qashqai-2026", 1, "", 0),
      HD("Nissan", "Qashqai", "Qashqai ACENTA", "qashqai", "Bensin", 2995, 1000, 995, 59, "Alingsås", null, "228885/pc-nc-nissan-qashqai-2026", 0, "", 0),
      HD("Nissan", "Qashqai", "Qashqai", "qashqai", "Hybrid", 2995, 1000, 995, 59, "Varberg", [57.11, 12.25], "221275/pc-nc-nissan-qashqai-2027", 0, "", 0),
      HD("Nissan", "Qashqai", "Qashqai MHEV 158 Automat", "qashqai", "Hybrid", 2995, 1000, 995, 59, "Varberg", [57.11, 12.25], "218971/pc-nc-nissan-qashqai-2027", 0, "", 0),
      HD("Nissan", "Qashqai", "Qashqai MHEV Acenta / 3 år Service / Apple CarPlay / Rattvärme", "qashqai", "Bensin", 2995, 1000, 995, 59, "Mölndal", [57.66, 12.01], "174465/pc-nc-nissan-qashqai-2026", 1, "", 0),
      HD("Nissan", "Qashqai", "Qashqai MHEV Acenta Leasing fr:", "qashqai", "Bensin", 2995, 1000, 995, 59, "Mölndal", [57.66, 12.01], "203039/pc-nc-nissan-qashqai-2026", 1, "", 0),
      HD("Nissan", "Qashqai", "Qashqai Acenta / Privatleasng fr", "qashqai", "Bensin", 2995, 1000, 995, 59, "Trollhättan", [58.28, 12.29], "202797/pc-nc-nissan-qashqai-2026", 1, "", 0),
      HD("Nissan", "Qashqai", "Qashqai MHEV Acenta P-leasing", "qashqai", "Bensin", 2995, 1000, 995, 59, "Mölndal", [57.66, 12.01], "196163/pc-nc-nissan-qashqai-2026", 1, "", 0),
      HD("Nissan", "Qashqai", "Qashqai MHEV ACENTA", "qashqai", "Bensin", 2995, 1000, 995, 59, "Mölndal", [57.66, 12.01], "189841/pc-nc-nissan-qashqai-2026", 1, "", 0),
      HD("Nissan", "Qashqai", "Qashqai Acenta / Privatleasa fr", "qashqai", "Bensin", 2995, 1000, 995, 59, "Trollhättan", [58.28, 12.29], "175692/pc-nc-nissan-qashqai-2026", 0, "", 0),
      HD("Nissan", "Qashqai", "Qashqai MHEV 158 Xtronic 2WD Acenta /3 år fri service", "qashqai", "Bensin", 2995, 1000, 995, 59, "Mölndal", [57.66, 12.01], "123903/pc-nc-nissan-qashqai-2026", 1, "", 0),
      HD("Nissan", "Qashqai", "Qashqai Acenta", "qashqai", "Bensin", 2995, 1000, 995, 59, "Uddevalla", [58.35, 11.94], "92545/pc-nc-nissan-qashqai-2026", 1, "", 0),
      HD("Nissan", "Qashqai", "Qashqai MHEV N-Connecta", "qashqai", "Bensin", 3177, 1000, 995, 59, "Mölndal", [57.66, 12.01], "236918/pc-nc-nissan-qashqai-2026", 1, "", 0),
      HD("Nissan", "Qashqai", "Qashqai MHEV N-Connecta / 3års Serviceavtal", "qashqai", "Bensin", 3177, 1000, 995, 59, "Mölndal", [57.66, 12.01], "231487/pc-nc-nissan-qashqai-2026", 1, "", 0),
      HD("Nissan", "Qashqai", "Qashqai N-CONNECTA", "qashqai", "Bensin", 3177, 1000, 995, 59, "Alingsås", null, "215976/pc-nc-nissan-qashqai-2025", 0, "", 0),
      HD("Nissan", "Qashqai", "Qashqai MHEV N-Connecta / 3 år Service / 360° kamera / CarPlay", "qashqai", "Hybrid", 3177, 1000, 995, 59, "Mölndal", [57.66, 12.01], "213816/pc-nc-nissan-qashqai-2026", 0, "", 0),
      HD("Nissan", "Qashqai", "Qashqai N-Connecta MHEV Xtronic", "qashqai", "Hybrid", 3177, 1000, 995, 59, "Mölndal", [57.66, 12.01], "207401/pc-nc-nissan-qashqai-2026", 0, "", 0),
      HD("Nissan", "Qashqai", "Qashqai Xtronic 158 N-Connecta / 3 år service / 360° Kamera", "qashqai", "Hybrid", 3177, 1000, 995, 59, "Mölndal", [57.66, 12.01], "198076/pc-nc-nissan-qashqai-2026", 0, "", 0),
      HD("Nissan", "Qashqai", "Qashqai N-Connecta 158 Xtronic", "qashqai", "Hybrid", 3177, 1000, 995, 59, "Mölndal", [57.66, 12.01], "197829/pc-nc-nissan-qashqai-2026", 1, "", 0),
      HD("Nissan", "Qashqai", "Qashqai TEKNA MHEV 2WD", "qashqai", "Bensin", 3387, 1000, 995, 59, "Alingsås", null, "227416/pc-nc-nissan-qashqai-2026", 0, "", 0),
      HD("Nissan", "Qashqai", "Qashqai Tekna", "qashqai", "Hybrid", 3387, 3000, 995, 59, "Mölndal", [57.66, 12.01], "217402/pc-nc-nissan-qashqai-2026", 0, "", 0),
      HD("Nissan", "Qashqai", "Qashqai Tekna MHEV", "qashqai", "Bensin", 3387, 1000, 995, 59, "Mölndal", [57.66, 12.01], "171573/pc-nc-nissan-qashqai-2026", 1, "", 0),
      HD("Nissan", "Qashqai", "Qashqai N-CONNECTA", "qashqai", "Bensin", 3495, 1000, 995, 60, "Alingsås", null, "255826/pc-nc-nissan-qashqai-2026", 1, "", 0),
      HD("Nissan", "Qashqai", "Qashqai MHEV TEKNA", "qashqai", "Bensin", 3795, 1000, 995, 59, "Borås", [57.72, 12.94], "252722/pc-nc-nissan-qashqai-2026", 1, "", 0),
      HD("Nissan", "Qashqai", "Qashqai MHEV Tekna +", "qashqai", "Bensin", 3807, 1000, 995, 59, "Borås", [57.72, 12.94], "235307/pc-nc-nissan-qashqai-2026", 1, "", 0),
      HD("Nissan", "Qashqai", "Qashqai MHEV", "qashqai", "Bensin", 3990, 1000, 995, 59, "Borås", [57.72, 12.94], "156529/pc-nc-nissan-qashqai-2026", 1, "", 0),
      HD("Nissan", "Qashqai", "Qashqai Acenta e-POWER *NYA GENERATIONEN", "qashqai", "Hybrid", 3995, 1000, 995, 59, "Kista", [59.4, 17.94], "264551/pc-nc-nissan-qashqai-2027", 0, "", 0),
      HD("Nissan", "Qashqai", "Qashqai E-power Fullhybrid 0,44 L/mil* Fullhybrid 206 hk", "qashqai", "Hybrid", 3995, 1000, 995, 59, "Varberg", [57.11, 12.25], "225700/pc-nc-nissan-qashqai-2027", 0, "", 0),
      HD("Nissan", "Qashqai", "Qashqai E-power 190hk Acenta", "qashqai", "Hybrid", 3995, 1000, 995, 59, "Trollhättan", [58.28, 12.29], "222604/pc-nc-nissan-qashqai-2026", 1, "", 0),
      HD("Nissan", "Qashqai", "Qashqai TEKNA *INKL DRAG & VINTERHJUL", "qashqai", "Bensin", 4034, 1000, 995, 59, "Alingsås", null, "226801/pc-nc-nissan-qashqai-2025", 0, "", 0),
      HD("Nissan", "Qashqai", "Qashqai TEKNA ePOWER GEN3 inkl Serviceavtal", "qashqai", "Hybrid", 4295, 1000, 995, 59, "Alingsås", null, "255199/pc-nc-nissan-qashqai-2026", 0, "", 0),
      HD("Nissan", "Qashqai", "Qashqai ePOWER GEN3 Tekna inkl Serviceavtal", "qashqai", "Hybrid", 4690, 1000, 995, 59, "Mölndal", [57.66, 12.01], "245555/pc-nc-nissan-qashqai-2026", 1, "", 0),
      HD("Nissan", "Qashqai", "Qashqai TEKNA PLUS PACK. HEDIN EDITION", "qashqai", "Bensin", 4731, 1000, 995, 59, "Kungsbacka", [57.49, 12.08], "247372/pc-nc-nissan-qashqai-2026", 1, "", 0),
      HD("Nissan", "Qashqai", "Qashqai E-Power Fullhybrid Tekna Plus Automat / Fri service", "qashqai", "Hybrid", 4995, 1000, 995, 59, "Varberg", [57.11, 12.25], "249757/pc-nc-nissan-qashqai-2027", 0, "", 0),
      HD("Nissan", "X-Trail", "X-Trail MHEV / Lager", null, "Bensin", 4495, 1000, 995, 59, "Trollhättan", [58.28, 12.29], "126512/pc-nc-nissan-x-trail-2025", 1, "", 0),
      HD("Nissan", "X-Trail", "X-Trail MHEV 163 hk Automat Tekna", null, "Hybrid", 4792, 1000, 995, 59, "Varberg", [57.11, 12.25], "237921/pc-nc-nissan-x-trail-2026", 0, "", 0),
      HD("Nissan", "X-Trail", "X-Trail N-Connecta ​MHEV 2WD *INKL SERVICE", null, "Bensin", 4855, 1000, 995, 59, "Alingsås", null, "224629/pc-nc-nissan-x-trail-2025", 0, "", 0),
      HD("Nissan", "X-Trail", "X-Trail MHEV 2WD Tekna 5ST /3 år fri service", null, "Bensin", 5017, 1000, 995, 59, "Mölndal", [57.66, 12.01], "138112/pc-nc-nissan-x-trail-2025", 1, "", 0),
      HD("Nissan", "X-Trail", "X-Trail Tekna / 4 år Service / Skinsäte Minne / Elbagage", null, "Hybrid", 5045, 1000, 995, 59, "Mölndal", [57.66, 12.01], "220422/pc-nc-nissan-x-trail-2025", 0, "", 0),
      HD("Nissan", "X-Trail", "X-Trail E-4orce N-Connecta inkl 3 års Serviceavtal", null, "Hybrid", 5115, 1000, 995, 59, "Mölndal", [57.66, 12.01], "199341/pc-nc-nissan-x-trail-2025", 1, "", 0),
      HD("Nissan", "X-Trail", "X-Trail Tekna+ ​85", null, "Bensin", 5165, 1000, 995, 59, "Kista", [59.4, 17.94], "266150/pc-nc-nissan-x-trail-2025", 1, "", 0),
      HD("Nissan", "X-Trail", "X-Trail MHEV 2WD Tekna inkl 3års serviceavtal", null, "Bensin", 5571, 1000, 995, 59, "Mölndal", [57.66, 12.01], "204547/pc-nc-nissan-x-trail-2025", 1, "", 0),
      HD("Nissan", "X-Trail", "X-Trail N-Trek e-4orce / 4WD / 360° kamera / 3 servicetillfälle", null, "Hybrid", 5542, 1000, 995, 59, "Mölndal", [57.66, 12.01], "229448/pc-nc-nissan-x-trail-2025", 0, "", 0),
      HD("Nissan", "X-Trail", "X-Trail E-4orce N-Connecta /3 år fri service", null, "Hybrid", 5739, 1000, 995, 59, "Mölndal", [57.66, 12.01], "138885/pc-nc-nissan-x-trail-2025", 0, "", 0),
      HD("Nissan", "X-Trail", "X-Trail e-4ORCE N-Connecta 5ST", null, "Hybrid", 5827, 1000, 995, 59, "Mölndal", [57.66, 12.01], "186871/pc-nc-nissan-x-trail-2025", 0, "", 0),
      HD("Nissan", "X-Trail", "X-Trail e-4ORCE Tekna 5ST", null, "Hybrid", 6087, 1000, 995, 59, "Mölndal", [57.66, 12.01], "212930/pc-nc-nissan-x-trail-2025", 1, "", 0),
      HD("Nissan", "X-Trail", "X-Trail e-4ORCE Tekna 5ST , 3års Serviceavtal", null, "Hybrid", 6087, 1000, 995, 59, "Mölndal", [57.66, 12.01], "192023/pc-nc-nissan-x-trail-2025", 0, "", 0),
      HD("Renault", "4", "4 E-TECH EVOLUTION", null, "El", 3790, 1000, 995, 59, "Västerås", [59.61, 16.55], "231718/pc-nc-renault-4-2025", 1, "", 1),
      HD("Renault", "4", "4", null, "El", 3890, 1000, 995, 59, "Ängelholm", null, "228000/pc-nc-renault-4-2026", 1, "", 1),
      HD("Renault", "4", "4 Techno", null, "El", 3890, 1000, 995, 59, "Halmstad", [56.67, 12.86], "199061/pc-nc-renault-4-2025", 1, "", 1),
      HD("Renault", "4", "4 EVOLUTION 40kWh", null, "El", 3890, 1000, 995, 59, "Kista", [59.4, 17.94], "195459/pc-nc-renault-4-2026", 1, "", 1),
      HD("Renault", "4", "4 E-TECH ELECTRIC EVOLUTION EV52", null, "El", 3990, 1000, 995, 59, "Segeltorp", [59.28, 17.94], "265827/pc-nc-renault-4-2027", 0, "", 1),
      HD("Renault", "4", "4 R4 TECHNO *4", null, "El", 4190, 1000, 995, 59, "Helsingborg", [56.05, 12.69], "233311/pc-nc-renault-4-2026", 1, "", 1),
      HD("Renault", "4", "4 Techno", null, "El", 4190, 1000, 995, 59, "Halmstad", [56.67, 12.86], "231989/pc-nc-renault-4-2026", 1, "", 1),
      HD("Renault", "4", "4 E-TECH TECHNO", null, "El", 4290, 1000, 995, 59, "Västerås", [59.61, 16.55], "231717/pc-nc-renault-4-2025", 1, "", 1),
      HD("Renault", "4", "4 TECHNO 52KWH", null, "El", 4290, 1000, 995, 59, "Västerås", [59.61, 16.55], "231716/pc-nc-renault-4-2025", 1, "", 1),
      HD("Renault", "4", "4 TECHNO", null, "El", 4290, 1000, 995, 59, "Västerås", [59.61, 16.55], "219239/pc-nc-renault-4-2026", 1, "", 1),
      HD("Renault", "4", "4 E-TECH EV52 150HK TECHNO PLEIN SUD", null, "El", 4390, 3000, 995, 59, "Segeltorp", [59.28, 17.94], "261308/pc-nc-renault-4-2027", 0, "", 1),
      HD("Renault", "4 E-Tech", "4 E-Tech TECHNO EV52, LAGERRENSNING", null, "El", 3890, 1000, 995, 59, "Ängelholm", null, "251478/pc-nc-renault-4-e-tech-2026", 1, "", 1),
      HD("Renault", "4 E-Tech", "4 E-Tech R4 EVOLUTION", null, "El", 3990, 1000, 995, 59, "Helsingborg", [56.05, 12.69], "262529/pc-nc-renault-4-e-tech-2027", 1, "", 1),
      HD("Renault", "4 E-Tech", "4 E-Tech Techno EV52 PLEIN SUD *Canvas top", null, "El", 4190, 1000, 995, 59, "Trelleborg", null, "261254/pc-nc-renault-4-e-tech-2027", 1, "", 1),
      HD("Renault", "4 E-Tech", "4 E-Tech R4 E-TECH TECHNO EV52", null, "El", 4190, 1000, 995, 59, "Helsingborg", [56.05, 12.69], "258900/pc-nc-renault-4-e-tech-2026", 1, "", 1),
      HD("Renault", "4 E-Tech", "4 E-Tech TECHNO PLEIN SUD *V-HJUL", null, "El", 4390, 1000, 995, 59, "Mölndal", [57.66, 12.01], "262495/pc-nc-renault-4-e-tech-2027", 1, "", 1),
      HD("Renault", "4 E-Tech", "4 E-Tech R4 E-TECH ELECTRIC TECHNO EV52 PLEIN SUD", null, "El", 4390, 1000, 995, 59, "Halmstad", [56.67, 12.86], "261689/pc-nc-renault-4-e-tech-2027", 0, "", 1),
      HD("Renault", "4 E-Tech", "4 E-Tech Techno Plein Sud 52Kwh NYHET", null, "El", 4390, 1000, 995, 59, "Kista", [59.4, 17.94], "261957/pc-nc-renault-4-e-tech-2027", 0, "", 1),
      HD("Renault", "4 E-Tech", "4 E-Tech Plein sud 4", null, "El", 4390, 1000, 995, 59, "Halmstad", [56.67, 12.86], "261275/pc-nc-renault-4-e-tech-2027", 1, "", 1),
      HD("Renault", "4 E-Tech", "4 E-Tech Electric Iconic 52kwh", null, "El", 4390, 1000, 995, 59, "Trelleborg", null, "253863/pc-nc-renault-4-e-tech-2026", 1, "", 1),
      HD("Renault", "4 E-Tech", "4 E-Tech R4 E-TECH ELECTRIC ICONIC EV52", null, "El", 4619, 1500, 995, 59, "Jönköping", [57.78, 14.16], "248581/pc-nc-renault-4-e-tech-2026", 1, "", 0),
      HD("Renault", "5", "5 E-TECH ELECTRIC EVOLUTION EV40", null, "El", 3490, 1000, 995, 59, "Segeltorp", [59.28, 17.94], "265163/pc-nc-renault-5-2027", 0, "", 1),
      HD("Renault", "5", "5 E-TECH ELECTRIC EVOLUTION EV40 *0%", null, "El", 3490, 3000, 995, 59, "Segeltorp", [59.28, 17.94], "255268/pc-nc-renault-5-2027", 0, "", 1),
      HD("Renault", "5", "5 ELECTRIC EVOLUTION EV40", null, "El", 3490, 3000, 995, 59, "Segeltorp", [59.28, 17.94], "255176/pc-nc-renault-5-2027", 1, "", 1),
      HD("Renault", "5", "5 Evolution EV40", null, "El", 3490, 1000, 995, 59, "Kista", [59.4, 17.94], "193921/pc-nc-renault-5-2026", 1, "", 1),
      HD("Renault", "5", "5 EVOLUTION 40 KWh", null, "El", 3490, 1000, 995, 59, "Ängelholm", null, "122502/pc-nc-renault-5-2026", 1, "", 1),
      HD("Renault", "5", "5 E-TECH ELECTRIC TECHNO EV52", null, "El", 3990, 1000, 995, 59, "Segeltorp", [59.28, 17.94], "252797/pc-nc-renault-5-2026", 0, "", 1),
      HD("Renault", "5", "5 TECHNO EV52 // VINTERHJULS", null, "El", 3990, 1000, 995, 59, "Borås", [57.72, 12.94], "232713/pc-nc-renault-5-2026", 1, "", 1),
      HD("Renault", "5", "5 TECHNO 52KWH", null, "El", 3990, 1000, 995, 59, "Västerås", [59.61, 16.55], "220443/pc-nc-renault-5-2026", 1, "", 1),
      HD("Renault", "5", "5 TECHNO 3", null, "El", 3990, 1000, 995, 59, "Halmstad", [56.67, 12.86], "187102/pc-nc-renault-5-2025", 1, "", 1),
      HD("Renault", "5", "5 TECHNO 52kWh", null, "El", 3990, 1000, 995, 59, "Ängelholm", null, "122501/pc-nc-renault-5-2026", 1, "", 1),
      HD("Renault", "5", "5 E-tech 52KWH V-Hjul", null, "El", 4190, 1000, 995, 59, "Kista", [59.4, 17.94], "260475/pc-nc-renault-5-2027", 0, "", 1),
      HD("Renault", "5", "5 ICONIC 4", null, "El", 4190, 1000, 995, 59, "Halmstad", [56.67, 12.86], "187840/pc-nc-renault-5-2025", 1, "", 1),
      HD("Renault", "5", "5 ICONIC 5 E-TECH ELECTRIC V-Hjul", null, "El", 4490, 1000, 995, 59, "Kista", [59.4, 17.94], "260473/pc-nc-renault-5-2025", 0, "", 1),
      HD("Renault", "5", "5 ICONIC 52kWh", null, "El", 4490, 1000, 995, 59, "Ängelholm", null, "122503/pc-nc-renault-5-2026", 1, "", 1),
      HD("Renault", "5 E-Tech", "5 E-Tech EV40 EVOLUTION", null, "El", 3490, 1000, 995, 59, "Halmstad", [56.67, 12.86], "266221/pc-nc-renault-5-e-tech-2027", 1, "", 1),
      HD("Renault", "5 E-Tech", "5 E-Tech ELECTRIC EV40 EVOLUTION", null, "El", 3490, 1000, 995, 59, "Mölndal", [57.66, 12.01], "265289/pc-nc-renault-5-e-tech-2027", 1, "", 1),
      HD("Renault", "5 E-Tech", "5 E-Tech Evolution 3", null, "El", 3490, 1000, 995, 59, "Halmstad", [56.67, 12.86], "246107/pc-nc-renault-5-e-tech-2026", 1, "", 1),
      HD("Renault", "5 E-Tech", "5 E-Tech R5 E-TECH EV52 TECHNO", null, "El", 3990, 1000, 995, 59, "Halmstad", [56.67, 12.86], "265367/pc-nc-renault-5-e-tech-2027", 1, "", 1),
      HD("Renault", "5 E-Tech", "5 E-Tech Techno *V-hjul", null, "El", 3990, 1000, 995, 59, "Mölndal", [57.66, 12.01], "262496/pc-nc-renault-5-e-tech-2027", 1, "", 1),
      HD("Renault", "5 E-Tech", "5 E-Tech ELECTRIC TECHNO EV52 V-Hjul", null, "El", 3990, 1000, 995, 59, "Kista", [59.4, 17.94], "251390/pc-nc-renault-5-e-tech-2026", 0, "", 1),
      HD("Renault", "5 E-Tech", "5 E-Tech Techno 52kwh V-Hjul", null, "El", 3990, 1000, 995, 59, "Kista", [59.4, 17.94], "257300/pc-nc-renault-5-e-tech-2027", 0, "", 1),
      HD("Renault", "5 E-Tech", "5 E-Tech Techno 52kwh", null, "El", 3990, 3000, 995, 59, "Trelleborg", null, "249666/pc-nc-renault-5-e-tech-2026", 1, "", 1),
      HD("Renault", "5 E-Tech", "5 E-Tech R5 TECHNO EV52", null, "El", 3990, 1000, 995, 59, "Helsingborg", [56.05, 12.69], "243478/pc-nc-renault-5-e-tech-2026", 1, "", 1),
      HD("Renault", "5 E-Tech", "5 E-Tech TECHNO EV52 // VINTERHJULS", null, "El", 3990, 1000, 995, 59, "Borås", [57.72, 12.94], "247279/pc-nc-renault-5-e-tech-2026", 1, "", 1),
      HD("Renault", "5 E-Tech", "5 E-Tech R5 Techno 52kwh", null, "El", 3990, 1000, 995, 59, "Trelleborg", null, "244297/pc-nc-renault-5-e-tech-2026", 1, "", 1),
      HD("Renault", "5 E-Tech", "5 E-Tech TECHNO EV52", null, "El", 3990, 1000, 995, 59, "Kristianstad", [56.03, 14.16], "243795/pc-nc-renault-5-e-tech-2026", 1, "", 1),
      HD("Renault", "5 E-Tech", "5 E-Tech R5 TECHNO", null, "El", 3990, 1000, 995, 59, "Helsingborg", [56.05, 12.69], "243482/pc-nc-renault-5-e-tech-2026", 1, "", 1),
      HD("Renault", "5 E-Tech", "5 E-Tech ELECTRIC TECHNO EV52", null, "El", 3990, 1000, 995, 59, "Ängelholm", null, "244128/pc-nc-renault-5-e-tech-2026", 1, "", 1),
      HD("Renault", "5 E-Tech", "5 E-Tech R5 E-TECH ELECTRIC TECHNO EV52", null, "El", 3990, 1000, 995, 59, "Kristianstad", [56.03, 14.16], "242534/pc-nc-renault-5-e-tech-2026", 1, "", 1),
      HD("Renault", "5 E-Tech", "5 E-Tech ELECTRIC ICONIC FIVE EV52 V-Hjul", null, "El", 4490, 1000, 995, 59, "Kista", [59.4, 17.94], "260472/pc-nc-renault-5-e-tech-2027", 0, "", 1),
      HD("Renault", "Captur", "Captur TECHNO AUTOMAT MILDHYBRID", null, "Hybrid", 4490, 1000, 995, 59, "Kista", [59.4, 17.94], "228624/pc-nc-renault-captur-2026", 1, "", 0),
      HD("Renault", "Captur", "Captur 3ÅRS FRI SERVICE & FÖRSÄKRING INGÅR VIA SMARTABILLÅN", null, "Hybrid", 4490, 1000, 995, 59, "Mölndal", [57.66, 12.01], "250902/pc-nc-renault-captur-2026", 1, "", 0),
      HD("Renault", "Clio", "Clio TECHNO TCE 115 EDC", null, "Bensin", 3990, 1000, 995, 59, "Kista", [59.4, 17.94], "230995/pc-nc-renault-clio-2026", 1, "", 0),
      HD("Renault", "Clio", "CLIO TECHNO TCE 115 EDC 2,99%", null, "Bensin", 3990, 1000, 995, 59, "Halmstad", [56.67, 12.86], "242824/pc-nc-renault-clio-2026", 1, "", 0),
      HD("Renault", "Clio", "Clio AUTOMAT 115Hk", null, "Bensin", 3990, 1000, 995, 59, "Kista", [59.4, 17.94], "241138/pc-nc-renault-clio-2026", 0, "", 0),
      HD("Renault", "Clio", "CLIO TECHNO TCE 115 EDC", null, "Bensin", 3990, 1000, 995, 59, "Trelleborg", null, "226894/pc-nc-renault-clio-2026", 1, "", 0),
      HD("Renault", "Clio", "Clio TECHNO TCE 115 EDC", null, "Bensin", 3990, 1000, 995, 59, "Jönköping", [57.78, 14.16], "224385/pc-nc-renault-clio-2026", 1, "", 0),
      HD("Renault", "Clio", "Clio TECHNO TCE 115 EDC", null, "Bensin", 3990, 1000, 995, 59, "Kristianstad", [56.03, 14.16], "223722/pc-nc-renault-clio-2026", 1, "", 0),
      HD("Renault", "Clio", "CLIO TECHNO TCE 115 EDC", null, "Bensin", 3990, 1000, 995, 59, "Ängelholm", null, "223546/pc-nc-renault-clio-2026", 1, "", 0),
      HD("Renault", "Clio", "Clio Nya Clio - Techno TCE 115", null, "Bensin", 3990, 1000, 995, 59, "Västerås", [59.61, 16.55], "219238/pc-nc-renault-clio-2026", 1, "", 0),
      HD("Renault", "Clio", "Clio Nya Clio - Techno TCE 115", null, "Bensin", 3990, 3000, 995, 59, "Halmstad", [56.67, 12.86], "214573/pc-nc-renault-clio-2026", 1, "", 0),
      HD("Renault", "Rafale", "Rafale Plug-in Hybrid AWD 300hk 2.99%", null, "Laddhybrid", 7690, 1000, 995, 59, "Västerås", [59.61, 16.55], "241447/pc-nc-renault-rafale-2026", 1, "", 0),
      HD("Renault", "Rafale", "Rafale ESPRIT ALPINE 300 4X4 PLUGIN", null, "Laddhybrid", 7790, 1000, 995, 59, "Kista", [59.4, 17.94], "247643/pc-nc-renault-rafale-2027", 1, "", 0),
      HD("Renault", "Scénic", "Scénic E-TECH EVOLUTION+ 60 KWH FR", null, "El", 3990, 1000, 995, 59, "Alingsås", null, "197545/pc-nc-renault-scenic-2025", 1, "", 1),
      HD("Renault", "Scénic", "Scénic Techno 87KWh 4", null, "El", 4680, 1000, 995, 59, "Halmstad", [56.67, 12.86], "231960/pc-nc-renault-scenic-2026", 1, "", 0),
      HD("Renault", "Scénic", "SCENIC E-TECH ELECTRIC TECHNO EV87", null, "El", 4690, 1000, 995, 59, "Jönköping", [57.78, 14.16], "248578/pc-nc-renault-scenic-2027", 1, "", 0),
      HD("Renault", "Scénic", "Scénic TECHNO 4", null, "El", 4690, 1000, 995, 59, "Halmstad", [56.67, 12.86], "187842/pc-nc-renault-scenic-2026", 1, "", 0),
      HD("Renault", "Scénic", "SCENIC E-TECH ELECTRIC TECHNO EV87", null, "El", 4990, 1000, 995, 59, "Helsingborg", [56.05, 12.69], "260071/pc-nc-renault-scenic-2027", 1, "", 0),
      HD("Renault", "Scénic", "SCENIC E-TECH ELECTRIC TECHNO 610KM RÄCKVIDD", null, "El", 4990, 1000, 995, 59, "Västerås", [59.61, 16.55], "249038/pc-nc-renault-scenic-2027", 1, "", 0),
      HD("Renault", "Scénic", "Scénic E-Tech Techno 87kwh", null, "El", 4990, 1000, 995, 59, "Trelleborg", null, "249669/pc-nc-renault-scenic-2027", 1, "", 0),
      HD("Renault", "Scénic", "Scénic Techno 87KWh 4", null, "El", 4990, 1000, 995, 59, "Halmstad", [56.67, 12.86], "249268/pc-nc-renault-scenic-2027", 1, "", 0),
      HD("Renault", "Scénic", "Scénic TECHNO EV87", null, "El", 4990, 1000, 995, 59, "Borås", [57.72, 12.94], "247624/pc-nc-renault-scenic-2027", 1, "", 0),
      HD("Renault", "Scénic", "Scénic E-TECH ELECTRIC TECHNO EV87", null, "El", 4990, 1000, 995, 59, "Kristianstad", [56.03, 14.16], "246793/pc-nc-renault-scenic-2027", 1, "", 0),
      HD("Renault", "Scénic", "Scénic E-TECH ELECTRIC TECHNO EV87 *FR", null, "El", 4990, 3000, 995, 59, "Segeltorp", [59.28, 17.94], "246570/pc-nc-renault-scenic-2027", 0, "", 0),
      HD("Renault", "Scénic", "SCENIC E-TECH ELECTRIC TECHNO EV87", null, "El", 4990, 1000, 995, 59, "Ängelholm", null, "246356/pc-nc-renault-scenic-2027", 1, "", 0),
      HD("Renault", "Scénic", "Scénic E-Tech Techno EV87", null, "El", 4990, 1000, 995, 59, "Ängelholm", null, "223320/pc-nc-renault-scenic-2026", 0, "", 0),
      HD("Renault", "Scénic", "Scénic Techno 87kWh", null, "El", 4990, 1000, 995, 59, "Helsingborg", [56.05, 12.69], "232187/pc-nc-renault-scenic-2026", 1, "", 0),
      HD("Renault", "Scénic", "Scénic E-TECH TECHNO 87KWH 622km WLTP", null, "El", 4990, 1000, 995, 59, "Västerås", [59.61, 16.55], "231741/pc-nc-renault-scenic-2026", 1, "", 0),
      HD("Smart", "#5", "#5 BRABUS", null, "El", 10988, 1000, 995, 60, "Mölndal", [57.66, 12.01], "263985/pc-nc-smart-5-2027", 1, "", 0),
      HD("Subaru", "E-Outback", "E-Outback Touring Plus Inkl V-hjul + 0,99% + Service", null, "El", 10040, 1000, 995, 60, "Segeltorp", [59.28, 17.94], "253362/pc-nc-subaru-e-outback-2027", 1, "", 0),
      HD("Subaru", "Uncharted", "Uncharted Touring+ AWD", null, "El", 7918, 1500, 995, 60, "Kristianstad", [56.03, 14.16], "262101/pc-nc-subaru-uncharted-2027", 1, "", 0),
      // --- HEDIN SLUT ---
      // --- DIREKT START: erbjudanden från handlarnas egna sidor (genereras av verktyg/gen_direkt.py – ändra inte för hand) ---
      SD("Alpine", "A290", "A290 inkl 3 års servicekontrakt", null, "El", 4600, 0, "Alpine (nationellt pris)", "", "https://www.alpinecars.se/", -1, [995, 59], null, 0, null, 0, "", 1),
      SD("Alpine", "A290", "A290 GT", null, "El", 4600, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260690/pc-fv-alpine-a290-0", 0, [995, 59], null, 0, "2027-01-09", 0, "", 0),
      SD("Audi", "A2 e-tron", "A2 e-tron", null, "El", 4345, 1000, "Lecab Bil", "", "https://lecab.se/erbjudande/audi-a2-e-tron/", 15000, null, null, 0, null, 0, "", 0),
      SD("Audi", "A2 e-tron", "A2 e-tron Nya Audi A2 e-tron", null, "El", 4695, 1000, "Möller Bil", "", "https://mollerbil.se/erbjudanden/nya-audi-a2-e-tron", -1, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Audi", "A2 e-tron", "A2 e-tron", null, "El", 4695, 1000, "Bilab", "Kungälv", "https://bilab.se/audi/a2-e-tron", 0, null, null, 0, "2027-01-31", 0, "Serviceavtal ingår inte", 0),
      SD("Audi", "A2 e-tron", "A2 e-tron Nya Audi A2 e-tron", null, "El", 4695, 1000, "Din Bil (Audi, alla anläggningar)", "", "https://dinbil.se/audi/erbjudanden/privatleasing-audi-a2-e-tron", 0, [495, 0], null, 0, "2027-01-31", 0, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Audi", "A2 e-tron", "A2 e-tron", null, "El", 4695, 1000, "Toveks Bil Borås", "Borås", "https://toveksbil.se/bilar/audi-a2-e-tron-41e898", -1, null, null, 0, null, 0, "", 0),
      SD("Audi", "A2 e-tron", "A2 e-tron", null, "El", 4695, 1000, "Toveks Bil Borås", "Borås", "https://toveksbil.se/bilar/audi-a2-e-tron-f48a60", -1, null, null, 0, null, 0, "", 0),
      SD("Audi", "A2 e-tron", "A2 e-tron", null, "El", 4695, 1000, "Toveks Bil", "", "https://toveksbil.se/kampanjer/audi-a2-etron", -1, null, null, 0, null, 0, "", 0),
      SD("Audi", "A2 e-tron", "A2 e-tron 140 kW Proline", null, "El", 4695, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/audi/audi-a2-e-tron", 0, null, null, 0, "2026-12-31", 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Audi", "A3 Sportback", "A3 Sportback Proline 35 TFSI S tronic", "a3", "Bensin", 2795, 1000, "Bilab", "Kungälv", "https://bilab.se/audi/a3", 0, null, null, 0, "2027-01-31", 0, "Serviceavtal ingår inte", 0),
      SD("Audi", "A3 Sportback", "A3 Sportback 35 TFSI Audi A3 Sportback 35 TFSI - Facelift", "a3", "Bensin", 2795, 1000, "Toveks Bil Borås", "Borås", "https://toveksbil.se/bilar/audi-a3-sportback-35-tfsi-06d0da", -1, null, null, 0, null, 0, "", 0),
      SD("Audi", "A3 Sportback", "A3 Sportback 35 TFSI", "a3", "Bensin", 2795, 1000, "Toveks Bil Varberg", "Varberg", "https://toveksbil.se/bilar/audi-a3-sportback-35-tfsi-391732", -1, null, null, 0, null, 0, "", 0),
      SD("Audi", "A3 Sportback", "A3 SPORTBACK SPORTBACK Leasing", "a3", "Bensin", 2795, 1000, "Toveks Bil Lidköping", "Lidköping", "https://toveksbil.se/bilar/audi-a3-sportback-4b5051", -1, null, null, 0, null, 0, "", 0),
      SD("Audi", "A3 Sportback", "A3 Sportback 35 TFSI Audi A3 Sportback 35 TFSI Facelift", "a3", "Bensin", 2795, 1000, "Toveks Bil Borås", "Borås", "https://toveksbil.se/bilar/audi-a3-sportback-35-tfsi-c53812", -1, null, null, 0, null, 0, "", 0),
      SD("Audi", "A3 Sportback", "A3 SPORTBACK 2027 Leasing", "a3", "Bensin", 2795, 1000, "Toveks Bil Lidköping", "Lidköping", "https://toveksbil.se/bilar/audi-a3-368e05", -1, null, null, 0, null, 0, "", 0),
      SD("Audi", "A3 Sportback", "A3 Sportback 35 TFSI Audi A3 Sportback 35 TFSI - Facelift", "a3", "Bensin", 2795, 1000, "Toveks Bil Borås", "Borås", "https://toveksbil.se/bilar/audi-a3-sportback-35-tfsi-17e2be", -1, null, null, 0, null, 0, "", 0),
      SD("Audi", "A3 Sportback", "A3 Sportback 35 TFSI Audi A3 Sportback 35 TFSI 150 HK", "a3", "Bensin", 2795, 1000, "Toveks Bil Borås", "Borås", "https://toveksbil.se/bilar/audi-a3-sportback-35-tfsi-d2dc82", -1, null, null, 0, null, 0, "", 0),
      SD("Audi", "A3 Sportback", "A3 Sportback 35 TFSI Nya Audi A3 2027", "a3", "Bensin", 2795, 2000, "Toveks Bil Lidköping", "Lidköping", "https://toveksbil.se/bilar/audi-a3-sportback-35-tfsi-f4f117", -1, null, null, 0, null, 0, "", 0),
      SD("Audi", "A3 Sportback", "A3 Sportback", "a3", "Bensin", 2795, 1000, "Toveks Bil", "", "https://toveksbil.se/kampanjer/audi-a3-sportback", -1, null, null, 0, null, 0, "", 0),
      SD("Audi", "A3 Sportback", "A3 Sportback A3 150hk automat", "a3", "Bensin", 2879, 1000, "Bilkompani Kalmar", "Kalmar", "https://bilar.bilkompani.se/audi-a3-150hk-automat-privatleasing-2879-krman-lagerbil/HZW78P", -1, null, {"1500": 314}, 0, null, 1, "", 0),
      SD("Audi", "A3 Sedan", "A3 Sedan 35 TFSI Audi A3 Sedan 35 TFSI 150 HK", "a3sedan", "Bensin", 2895, 1000, "Toveks Bil Borås", "Borås", "https://toveksbil.se/bilar/audi-a3-sedan-35-tfsi-db1873", -1, null, null, 0, null, 0, "", 0),
      SD("Audi", "A3 Sedan", "A3 Sedan 35 TFSI Audi A3 Sedan 35 TFSI 150 HK", "a3sedan", "Bensin", 2895, 1000, "Toveks Bil Borås", "Borås", "https://toveksbil.se/bilar/audi-a3-sedan-35-tfsi-38523e", -1, null, null, 0, null, 0, "", 0),
      SD("Audi", "A3 Sedan", "A3 Sedan 35 TFSI Audi A3 Sedan 35 TFSI 150 HK", "a3sedan", "Bensin", 2895, 1000, "Toveks Bil Borås", "Borås", "https://toveksbil.se/bilar/audi-a3-sedan-35-tfsi-01efc4", -1, null, null, 0, null, 0, "", 0),
      SD("Audi", "A3 Sportback", "A3 Sportback 35 TFSI 150 HK", "a3", "Bensin", 2995, 1000, "Toveks Bil Borås", "Borås", "https://toveksbil.se/bilar/audi-a3-sportback-35-tfsi-fce8ba", -1, null, null, 0, null, 0, "", 0),
      SD("Audi", "A3 Sportback", "A3 Sportback 35 TFSI 150 HK", "a3", "Bensin", 2995, 1000, "Toveks Bil Borås", "Borås", "https://toveksbil.se/bilar/audi-a3-sportback-35-tfsi-fae489", -1, null, null, 0, null, 1, "", 0),
      SD("Audi", "A3 Sportback", "A3 Sportback 35 TFSI", "a3", "Bensin", 2995, 1000, "Toveks Bil Skövde", "", "https://toveksbil.se/bilar/audi-a3-sportback-35-tfsi-c4791e", -1, null, null, 0, null, 0, "Ort: Skövde", 0),
      SD("Audi", "A3 Sportback", "A3 SPORTBACK", "a3", "Bensin", 3095, 1000, "Toveks Bil Lidköping", "Lidköping", "https://toveksbil.se/bilar/audi-a3-sportback-ba879f", -1, null, null, 0, null, 0, "", 0),
      SD("Audi", "A3 Sedan", "A3 Sedan 35 TFSI 150 HK", "a3sedan", "Bensin", 3095, 1000, "Toveks Bil Borås", "Borås", "https://toveksbil.se/bilar/audi-a3-sedan-35-tfsi-e2850b", -1, null, null, 0, null, 0, "", 0),
      SD("Audi", "A3 Sportback", "A3 Sportback 35 TFSI Proline", "a3", "Bensin", 3195, 2000, "Toveks Bil Skövde", "", "https://toveksbil.se/bilar/audi-a3-sportback-35-tfsi-f8e8aa", -1, null, null, 0, null, 0, "Ort: Skövde", 0),
      SD("Audi", "A3 Sportback", "A3 Sportback 35 TFSI Proline S-tronic", "a3", "Bensin", 3495, 1000, "Din Bil / Audi Borlänge", "Borlänge", "https://dinbil.se/audi/bilar-i-lager/alla-bilar-i-lager/aaa112", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Audi", "A3 Sportback", "A3 Sportback A3 e-hybrid", "a3", "Laddhybrid", 4795, 1000, "Bilcentrumgruppen", "", "https://bilcentrumgruppen.se/kampanjer/audi-a3-ehybrid", -1, null, null, 0, null, 0, "", 0),
      SD("Audi", "A3 Sportback", "A3 Sportback TFSI e laddhybrid", "a3", "Laddhybrid", 5145, 1000, "Möller Bil", "", "https://mollerbil.se/erbjudanden/audi-a3-sportback-tfsi-e-laddhybrid", -1, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Audi", "A3 Sportback", "A3 Sportback A3 laddhybrid", "a3", "Laddhybrid", 5145, 1000, "Toveks Bil", "", "https://toveksbil.se/kampanjer/audi-a3-laddhybrid", -1, null, null, 0, null, 0, "", 0),
      SD("Audi", "A3 Sedan", "A3 Sedan TFSI Proline 150 hk S tronic", "a3sedan", "Bensin", 2695, 1000, "Din Bil", "", "https://dinbil.se/audi/bilar-i-lager/alla-bilar-i-lager/njb74m", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Audi", "A3 Sedan", "A3 Sedan TFSI S line 110 kW S tronic", "a3sedan", "Bensin", 3195, 1000, "Din Bil / Audi Södertälje", "Södertälje", "https://dinbil.se/audi/bilar-i-lager/alla-bilar-i-lager/zek443", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Audi", "A3 Sedan", "A3 Sedan TFSI 110kW S tronic S line", "a3sedan", "Bensin", 3195, 1000, "Din Bil / Audi Center Smista", "", "https://dinbil.se/audi/bilar-i-lager/alla-bilar-i-lager/jzp05t", -1, [495, 0], null, 0, null, 1, "Ort: Smista. Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Audi", "A3 Sedan", "A3 Sedan TFSI 110 KW S TRONIC S LINE", "a3sedan", "Bensin", 3195, 1000, "Din Bil / Audi Center Kista", "Kista", "https://dinbil.se/audi/bilar-i-lager/alla-bilar-i-lager/pwu17m", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Audi", "A3 Sedan", "A3 Sedan TFSI S line 110 kW S tronic", "a3sedan", "Bensin", 3195, 1000, "Din Bil / Audi Södertälje", "Södertälje", "https://dinbil.se/audi/bilar-i-lager/alla-bilar-i-lager/wdk53j", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Audi", "A3 Sedan", "A3 Sedan TFSI 110 KW S TRONIC S LINE", "a3sedan", "Bensin", 3195, 1000, "Din Bil / Audi Center Kista", "Kista", "https://dinbil.se/audi/bilar-i-lager/alla-bilar-i-lager/arb87m", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Audi", "A3 Sedan", "A3 Sedan TFSI 110 KW S TRONIC S LINE", "a3sedan", "Bensin", 3195, 1000, "Din Bil / Audi Center Kista", "Kista", "https://dinbil.se/audi/bilar-i-lager/alla-bilar-i-lager/wdk69p", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Audi", "A3 Sedan", "A3 Sedan TFSI 110 KW S TRONIC S LINE", "a3sedan", "Bensin", 3195, 1000, "Din Bil / Audi Center Kista", "Kista", "https://dinbil.se/audi/bilar-i-lager/alla-bilar-i-lager/rdd26l", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Audi", "A3 Sedan", "A3 Sedan TFSI 110 KW S TRONIC S LINE", "a3sedan", "Bensin", 3195, 1000, "Din Bil / Audi Center Kista", "Kista", "https://dinbil.se/audi/bilar-i-lager/alla-bilar-i-lager/cym23p", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Audi", "A3 Sedan", "A3 Sedan TFSI 110 KW S TRONIC S LINE", "a3sedan", "Bensin", 3195, 1000, "Din Bil / Audi Hammarby Sjöstad", "", "https://dinbil.se/audi/bilar-i-lager/alla-bilar-i-lager/lks75h", -1, [495, 0], null, 0, null, 1, "Ort: Hammarby Sjöstad. Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Audi", "A3 Sedan", "A3 Sedan TFSI 110 KW S TRONIC S LINE", "a3sedan", "Bensin", 3195, 1000, "Din Bil / Audi Center Kista", "Kista", "https://dinbil.se/audi/bilar-i-lager/alla-bilar-i-lager/hmu30j", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Audi", "A3 Sedan", "A3 Sedan TFSI 110 KW S TRONIC S LINE", "a3sedan", "Bensin", 3195, 1000, "Din Bil / Audi Center Kista", "Kista", "https://dinbil.se/audi/bilar-i-lager/alla-bilar-i-lager/rrc00m", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Audi", "A3 Sedan", "A3 Sedan TFSI 110 KW S TRONIC S LINE", "a3sedan", "Bensin", 3195, 1000, "Din Bil / Audi Center Kista", "Kista", "https://dinbil.se/audi/bilar-i-lager/alla-bilar-i-lager/tmw04f", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Audi", "A3 Sedan", "A3 Sedan TFSI 110 KW S TRONIC S LINE", "a3sedan", "Bensin", 3195, 1000, "Din Bil / Audi Center Kista", "Kista", "https://dinbil.se/audi/bilar-i-lager/alla-bilar-i-lager/kjf90x", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Audi", "A3 Sedan", "A3 Sedan S-line Selection", "a3sedan", "Bensin", 3195, 1000, "Din Bil (Audi, alla anläggningar)", "", "https://dinbil.se/audi/erbjudanden/privatleasing-audi-a3-sedan", 0, [495, 0], null, 0, "2027-01-31", 0, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Audi", "A3 Sportback", "A3 Sportback TFSI 110 KW S TRONIC PROLINE", "a3", "Bensin", 2595, 1000, "Din Bil / Audi Hudiksvall", "Hudiksvall", "https://dinbil.se/audi/bilar-i-lager/alla-bilar-i-lager/grl83x", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Audi", "A3 Sportback", "A3 Sportback TFSI 110kW S line", "a3", "Bensin", 2995, 1000, "Din Bil / Audi Center Smista", "", "https://dinbil.se/audi/bilar-i-lager/alla-bilar-i-lager/znt54f", -1, [495, 0], null, 0, null, 1, "Ort: Smista. Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Audi", "A3 Sportback", "A3 Sportback TFSI 110kW S line", "a3", "Bensin", 2995, 1000, "Din Bil / Audi Center Smista", "", "https://dinbil.se/audi/bilar-i-lager/alla-bilar-i-lager/hrb47g", -1, [495, 0], null, 0, null, 1, "Ort: Smista. Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Audi", "A3 Sportback", "A3 Sportback A3 5-dörrar TFSI 150 hk S tronic Proline", "a3", "Bensin", 2795, 1000, "Din Bil / Audi Malmö", "Malmö", "https://dinbil.se/audi/bilar-i-lager/alla-bilar-i-lager/tfu53b", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Audi", "A3 Sportback", "A3 Sportback A3 5-dörrar TFSI 110 kW S tronic Proline", "a3", "Bensin", 2795, 1000, "Din Bil / Audi Malmö", "Malmö", "https://dinbil.se/audi/bilar-i-lager/alla-bilar-i-lager/ljx11e", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Audi", "A3 Sportback", "A3 Sportback A3 5-dörrar TFSI 150 HK S TRONIC PROLINE", "a3", "Bensin", 2795, 1000, "Din Bil / Audi Borlänge", "Borlänge", "https://dinbil.se/audi/bilar-i-lager/alla-bilar-i-lager/pem18f", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Audi", "A3 Sportback", "A3 Sportback A3 5-dörrar TFSI 110 KW S TRONIC PROLINE", "a3", "Bensin", 2795, 1000, "Din Bil / Audi Center Kista", "Kista", "https://dinbil.se/audi/bilar-i-lager/alla-bilar-i-lager/ymw43j", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Audi", "A3 Sportback", "A3 Sportback A3 5-dörrar TFSI 110 KW S TRONIC PROLINE", "a3", "Bensin", 2795, 1000, "Din Bil / Audi Center Kista", "Kista", "https://dinbil.se/audi/bilar-i-lager/alla-bilar-i-lager/nkw03k", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Audi", "A3 Sportback", "A3 Sportback A3 5-dörrar TFSI 110 KW S TRONIC PROLINE", "a3", "Bensin", 2795, 1000, "Din Bil / Audi Center Kista", "Kista", "https://dinbil.se/audi/bilar-i-lager/alla-bilar-i-lager/rdk78k", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Audi", "A3 Sportback", "A3 Sportback A3 5-dörrar TFSI 110 KW S TRONIC PROLINE", "a3", "Bensin", 2795, 1000, "Din Bil / Audi Center Kista", "Kista", "https://dinbil.se/audi/bilar-i-lager/alla-bilar-i-lager/rjc23a", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Audi", "A3 Sportback", "A3 Sportback A3 5-dörrar TFSI 110 KW S TRONIC PROLINE", "a3", "Bensin", 2795, 1000, "Din Bil / Audi Center Kista", "Kista", "https://dinbil.se/audi/bilar-i-lager/alla-bilar-i-lager/ugu63s", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Audi", "A3 Sportback", "A3 Sportback Nya A3 Sportback 35 TFSI Proline S tronic", "a3", "Bensin", 2995, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/audi/audi-a3-sportback", 0, null, null, 0, "2026-12-31", 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Audi", "A3 Sportback", "A3 Sportback A3 5-dörrar TFSI 110 kW S tronic Proline", "a3", "Bensin", 2995, 1000, "Din Bil / Audi Hammarby Sjöstad", "", "https://dinbil.se/audi/bilar-i-lager/alla-bilar-i-lager/jcc86a", -1, [495, 0], null, 0, null, 1, "Ort: Hammarby Sjöstad. Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Audi", "A3 Sportback", "A3 Sportback A3 5-dörrar TFSI 110 KW S TRONIC PROLINE", "a3", "Bensin", 3195, 1000, "Din Bil / Audi Center Kista", "Kista", "https://dinbil.se/audi/bilar-i-lager/alla-bilar-i-lager/ytu06e", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Audi", "A3 Sportback", "A3 Sportback A3 5-dörrar TFSI 110 KW S TRONIC S LINE", "a3", "Bensin", 3495, 1000, "Din Bil / Audi Center Kista", "Kista", "https://dinbil.se/audi/bilar-i-lager/alla-bilar-i-lager/sgs04f", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Audi", "A3 Sportback", "A3 Sportback 35 TFSI Audi A3 Sportback 35 TFSI", "a3", "Bensin", 3795, 1000, "Atteviks Jönköping", "Jönköping", "https://www.atteviks.se/bil/Audi%20A3%20Sportback%2035%20TFSI&id=1687678b-1003-4857-84a9-2e54eeba5eb3", -1, null, null, 0, null, 1, "", 0),
      SD("Audi", "A3 Sportback", "A3 Sportback 40 TFSI e Proline S tronic", "a3", "Laddhybrid", 5145, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/audi/audi-a3-sportback-laddhybrid", 0, null, null, 0, "2026-12-31", 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Audi", "A3 Sportback", "A3 Sportback Proline 35 TFSI S tronic", "a3", "Bensin", 2795, 1000, "Din Bil (Audi, alla anläggningar)", "", "https://dinbil.se/audi/erbjudanden/privatleasing-audi-a3-sportback", 0, [495, 0], null, 0, "2027-01-31", 0, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Audi", "A5 Avant", "A5 Avant e-hybrid Proline quattro", "a5avant", "Laddhybrid", 4395, 1000, "Bilab", "Kungälv", "https://bilab.se/audi/a5", 0, null, null, 0, "2026-12-31", 0, "Serviceavtal ingår inte", 0),
      SD("Audi", "A5 Avant", "A5 Avant e-hybrid quattro e-hybrid quattro", "a5avant", "Laddhybrid", 4395, 1000, "Toveks Bil Borås", "Borås", "https://toveksbil.se/bilar/audi-a5-avant-e-hybrid-quattro-e4cad3", -1, null, null, 0, null, 0, "", 0),
      SD("Audi", "A5 Avant", "A5 Avant e-hybrid quattro", "a5avant", "Laddhybrid", 4395, 1000, "Toveks Bil Varberg", "Varberg", "https://toveksbil.se/bilar/audi-a5-avant-e-hybrid-quattro-965e4c", -1, null, null, 0, null, 0, "", 0),
      SD("Audi", "A5 Avant", "A5 Avant e-hybrid quattro e-hybrid quattro", "a5avant", "Laddhybrid", 4395, 1000, "Toveks Bil Borås", "Borås", "https://toveksbil.se/bilar/audi-a5-avant-e-hybrid-quattro-be300e", -1, null, null, 0, null, 0, "", 0),
      SD("Audi", "A5 Avant", "A5 Avant e-hybrid quattro Proline Edition S tronic", "a5avant", "Laddhybrid", 4395, 1000, "Toveks Bil", "", "https://toveksbil.se/kampanjer/audi-a5-laddhybrid", -1, null, null, 0, null, 0, "", 0),
      SD("Audi", "A5 Avant", "A5 Avant e-hybrid", "a5avant", "Laddhybrid", 4495, 1000, "Lecab Bil", "", "https://lecab.se/erbjudande/audi-a5-avant-e-hybrid-3/", 15000, null, null, 0, null, 0, "", 0),
      SD("Audi", "A5 Avant", "A5 Avant e-hybrid quattro Proline Edition", "a5avant", "Laddhybrid", 4595, 1000, "Toveks Bil Skövde", "", "https://toveksbil.se/bilar/audi-a5-avant-e-hybrid-quattro-1ff457", -1, null, null, 0, null, 0, "Ort: Skövde", 0),
      SD("Audi", "A5 Avant", "A5 Avant e-hybrid 299hk Quattro", "a5avant", "Laddhybrid", 4888, 1000, "Bilkompani Kalmar", "Kalmar", "https://bilar.bilkompani.se/audi-a5-avant-e-hybrid-299hk-quattro-privatleasing-kampanj/QNJ787", -1, null, {"1500": 569}, 0, null, 1, "", 0),
      SD("Audi", "A5 Avant", "A5 Avant e-hybrid quattro A5 Avant e-hybrid quattro 220 kW, S-line Sva", "a5avant", "Laddhybrid", 5495, 1000, "Toveks Bil Skövde", "", "https://toveksbil.se/bilar/audi-a5-avant-e-hybrid-quattro-0411a2", 0, null, {"1500": 500, "2000": 800, "2500": 1100}, 0, null, 0, "Ort: Skövde", 0),
      SD("Audi", "A5", "A5 Sedan e-hybrid quattro S-line, 367hk", "a5", "Laddhybrid", 5795, 1000, "Toveks Bil Borås", "Borås", "https://toveksbil.se/bilar/audi-a5-sedan-e-hybrid-quattro-7a3bfd", -1, null, null, 0, null, 0, "", 0),
      SD("Audi", "A5", "A5 Sedan e-hybrid quattro S-line, 367hk", "a5", "Laddhybrid", 5795, 1000, "Toveks Bil Borås", "Borås", "https://toveksbil.se/bilar/audi-a5-sedan-e-hybrid-quattro-becad5", -1, null, null, 0, null, 0, "", 0),
      SD("Audi", "A5 Avant", "A5 Avant e-hybrid quattro Avant e-hybrid S-line, 367 hk, OMG LEV", "a5avant", "Laddhybrid", 5995, 1000, "Toveks Bil Skövde", "", "https://toveksbil.se/bilar/audi-a5-avant-e-hybrid-quattro-377d66", 0, null, {"1500": 600, "2000": 1400, "2500": 1700}, 0, null, 0, "Ort: Skövde", 0),
      SD("Audi", "A5 Avant", "A5 Avant e-hybrid quattro 270 KW S-Line / Svart Optik", "a5avant", "Laddhybrid", 6195, 1000, "Toveks Bil Skövde", "", "https://toveksbil.se/bilar/audi-a5-avant-e-hybrid-quattro-29bdeb", -1, null, null, 0, null, 0, "Ort: Skövde", 0),
      SD("Audi", "A5 Avant", "A5 Avant E-HYBRID QUATTRO 270 KW S TRONIC", "a5avant", "Laddhybrid", 7295, 1000, "Din Bil / Audi Center Kista", "Kista", "https://dinbil.se/audi/bilar-i-lager/alla-bilar-i-lager/bht76y", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Audi", "A5 Avant", "A5 Avant e-hybrid proline quattro", "a5avant", "Laddhybrid", 4395, 1000, "Din Bil (Audi, alla anläggningar)", "", "https://dinbil.se/audi/erbjudanden/audi_a5_e-hybrid_privatleasing", 0, [495, 0], null, 0, "2027-01-10", 0, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Audi", "A5 Avant", "A5 Avant E-HYBRID QUATTRO 220 KW S TRONIC", "a5avant", "Laddhybrid", 4495, 1000, "Din Bil / Audi Center Kista", "Kista", "https://dinbil.se/audi/bilar-i-lager/alla-bilar-i-lager/xsp04u", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Audi", "A5 Avant", "A5 Avant e-hybrid quattro 299 hk S tronic Proline Edition", "a5avant", "Laddhybrid", 4595, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/audi/audi-a5-laddhybrid", 0, null, null, 0, "2026-12-31", 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Audi", "A5 Avant", "A5 Avant E-HYBRID QUATTRO 220 KW S TRONIC", "a5avant", "Laddhybrid", 4995, 1000, "Din Bil / Audi Danderyd", "Danderyd", "https://dinbil.se/audi/bilar-i-lager/alla-bilar-i-lager/jjs05t", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Audi", "A5 Avant", "A5 Avant E-HYBRID QUATTRO 220 KW S TRONIC", "a5avant", "Laddhybrid", 5095, 1000, "Din Bil / Audi Center Kista", "Kista", "https://dinbil.se/audi/bilar-i-lager/alla-bilar-i-lager/cus93x", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Audi", "A5 Avant", "A5 Avant E-HYBRID QUATTRO 220 KW S TRONIC", "a5avant", "Laddhybrid", 5095, 1000, "Din Bil / Audi Center Kista", "Kista", "https://dinbil.se/audi/bilar-i-lager/alla-bilar-i-lager/byr06a", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Audi", "A5 Avant", "A5 Avant e-hybrid quattro 299 hk S tronic S-line Edition", "a5avant", "Laddhybrid", 5495, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/audi/audi-a5-laddhybrid", 0, null, null, 0, "2026-12-31", 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Audi", "A5", "A5 Sedan e-hybrid quattro 299 hk S tronic Proline Edition", "a5", "Laddhybrid", 4595, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/audi/audi-a5-sedan-e-hybrid", 0, null, null, 0, "2026-12-31", 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Audi", "A6", "A6 Avant e-hybrid quattro Selection Edition", null, "Laddhybrid", 6995, 1000, "Bilab", "Kungälv", "https://bilab.se/audi/a6", 0, null, null, 0, "2027-01-31", 0, "Serviceavtal ingår inte", 0),
      SD("Audi", "A6", "A6 Avant e-hybrid", null, "Laddhybrid", 7895, 1000, "Lecab Bil", "", "https://lecab.se/erbjudande/audi-a6-avant-e-hybrid-3/", 15000, null, null, 0, null, 0, "", 0),
      SD("Audi", "A6", "A6 Avant e-hybrid Selection Edition", null, "Laddhybrid", 6995, 1000, "Din Bil (Audi, alla anläggningar)", "", "https://dinbil.se/audi/erbjudanden/privatleasing-audi-a6-e-hybrid", 0, [495, 0], null, 0, "2027-01-31", 0, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Audi", "A6", "A6 Avant e-hybrid quattro S line Selection 299 hk S tronic", null, "Laddhybrid", 7295, 1000, "Din Bil / Audi Malmö", "Malmö", "https://dinbil.se/audi/bilar-i-lager/alla-bilar-i-lager/rjc24y", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Audi", "A6", "A6 Avant E-HYBRID 220 KW QUATTRO S TRONIC", null, "Laddhybrid", 7495, 1000, "Din Bil / Audi Center Kista", "Kista", "https://dinbil.se/audi/bilar-i-lager/alla-bilar-i-lager/ldh95e", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Audi", "A6", "A6 Avant E-HYBRID 220 KW QUATTRO S TRONIC", null, "Laddhybrid", 7495, 1000, "Din Bil / Audi Center Kista", "Kista", "https://dinbil.se/audi/bilar-i-lager/alla-bilar-i-lager/cdr50x", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Audi", "A6", "A6 Avant E-HYBRID 220 KW QUATTRO S TRONIC", null, "Laddhybrid", 7495, 1000, "Din Bil / Audi Center Kista", "Kista", "https://dinbil.se/audi/bilar-i-lager/alla-bilar-i-lager/tcl98h", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Audi", "A6", "A6 Avant E-HYBRID 220 KW QUATTRO S TRONIC", null, "Laddhybrid", 7495, 1000, "Din Bil / Audi Center Kista", "Kista", "https://dinbil.se/audi/bilar-i-lager/alla-bilar-i-lager/gmr46z", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Audi", "A6", "A6 Avant E-HYBRID 220 KW QUATTRO S TRONIC", null, "Laddhybrid", 7495, 1000, "Din Bil / Audi Center Kista", "Kista", "https://dinbil.se/audi/bilar-i-lager/alla-bilar-i-lager/pnr37a", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Audi", "A6", "A6 Avant e-hybrid quattro S line Selection 299 hk S tronic", null, "Laddhybrid", 7895, 1000, "Din Bil / Audi Malmö", "Malmö", "https://dinbil.se/audi/bilar-i-lager/alla-bilar-i-lager/wdh35k", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Audi", "A6", "A6 Avant e-hybrid quattro S line Selection 299 hk S tronic", null, "Laddhybrid", 7895, 1000, "Din Bil / Audi Malmö", "Malmö", "https://dinbil.se/audi/bilar-i-lager/alla-bilar-i-lager/puj72s", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Audi", "A6", "A6 Avant e-hybrid quattro S line Selection 299 hk S tronic", null, "Laddhybrid", 7895, 1000, "Din Bil / Audi Malmö", "Malmö", "https://dinbil.se/audi/bilar-i-lager/alla-bilar-i-lager/kbl83w", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Audi", "A6", "A6 Avant e-hybrid quattro S line Selection 299 hk S tronic", null, "Laddhybrid", 7895, 1000, "Din Bil / Audi Malmö", "Malmö", "https://dinbil.se/audi/bilar-i-lager/alla-bilar-i-lager/ojk07d", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Audi", "A6 e-tron", "A6 e-tron A6 Sportback e-tron 286 hk Proline Edition", null, "El", 8295, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/audi/audi-a6-sportback-e-tron", 0, null, null, 0, "2026-12-31", 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Audi", "A6 e-tron", "A6 e-tron Avant", null, "El", 10725, 1000, "Toveks Bil", "", "https://toveksbil.se/kampanjer/audi-a6-e-tron-avant", -1, null, null, 0, null, 0, "", 0),
      SD("Audi", "Q3", "Q3 SUV e-hybrid", null, "Laddhybrid", 4895, 1000, "Toveks Bil Borås", "Borås", "https://toveksbil.se/bilar/audi-q3-suv-q3-e-hybrid-2e3b3f", -1, null, null, 0, null, 0, "", 0),
      SD("Audi", "Q3", "Q3 e-hybrid Proline 204hk", null, "Laddhybrid", 4895, 1000, "Toveks Bil Motala", "Motala", "https://toveksbil.se/bilar/audi-q3-e-hybrid-9ca214", -1, null, null, 0, null, 0, "", 0),
      SD("Audi", "Q3", "Q3 e-hybrid", null, "Laddhybrid", 4895, 1000, "Toveks Bil", "", "https://toveksbil.se/kampanjer/audi-q3-e-hybrid", -1, null, null, 0, null, 0, "", 0),
      SD("Audi", "Q3", "Q3 SUV e-hybrid Proline S tronic", null, "Laddhybrid", 4995, 1000, "Bilab", "Kungälv", "https://bilab.se/audi/q3", 0, null, null, 0, "2027-01-31", 0, "Serviceavtal ingår inte", 0),
      SD("Audi", "Q3", "Q3 E-hybrid 272hk", null, "Laddhybrid", 5279, 1000, "Bilkompani Kalmar", "Kalmar", "https://bilar.bilkompani.se/audi-q3-e-hybrid-272hk-dragkrok-5279-krman-privatleasing/BKL76P", -1, null, null, 0, null, 1, "", 0),
      SD("Audi", "Q3", "Q3 e-hybrid Proline / Drag", null, "Laddhybrid", 5895, 1000, "Toveks Bil Skövde", "", "https://toveksbil.se/bilar/audi-q3-e-hybrid-1083ba", -1, null, null, 0, null, 0, "Ort: Skövde", 0),
      SD("Audi", "Q3", "Q3", null, "Bensin", 5995, 1000, "Toveks Bil", "", "https://toveksbil.se/kampanjer/audi-q3", -1, null, null, 0, null, 0, "", 0),
      SD("Audi", "Q3", "Q3 SUV e-hybrid Proline S tronic", null, "Laddhybrid", 4995, 1000, "Din Bil (Audi, alla anläggningar)", "", "https://dinbil.se/audi/erbjudanden/privatleasing-audi-q3-e-hybrid", 0, [495, 0], null, 0, "2027-01-31", 0, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Audi", "Q4 e-tron", "Q4 e-tron", "q4", "El", 5195, 1000, "Lecab Bil", "", "https://lecab.se/erbjudande/audi-q4-e-tron-5/", 15000, null, null, 0, null, 0, "", 0),
      SD("Audi", "Q4 e-tron", "Q4 e-tron", "q4", "El", 5195, 1000, "Engströms Bil Linköping", "Linköping", "https://www.engstromsbil.se/kampanj/audi-q4/", -1, null, null, 0, null, 0, "", 0),
      SD("Audi", "Q4 e-tron", "Q4 e-tron", "q4", "El", 5395, 1000, "Lecab Bil", "", "https://lecab.se/erbjudande/audi-q4-e-tron-3/", 15000, null, null, 0, null, 0, "", 0),
      SD("Audi", "Q4 e-tron", "Q4 e-tron Performance Proline", "q4", "El", 4995, 1000, "Bilab", "Kungälv", "https://bilab.se/audi/q4-e-tron", 0, null, null, 0, "2027-01-31", 0, "Serviceavtal ingår inte", 0),
      SD("Audi", "Q4 e-tron", "Q4 e-tron 286 hk Proline Performance Edition", "q4", "El", 4995, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/audi/audi-q4-e-tron", 0, null, null, 0, "2026-12-31", 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Audi", "Q4 e-tron", "Q4 e-tron SUV perfromance Proline 210 kW", "q4", "El", 4995, 1000, "Din Bil / Audi Malmö", "Malmö", "https://dinbil.se/audi/bilar-i-lager/alla-bilar-i-lager/zhf55g", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Audi", "Q4 e-tron", "Q4 e-tron SUV performance 210 kW", "q4", "El", 4995, 1000, "Din Bil / Audi Hammarby Sjöstad", "", "https://dinbil.se/audi/bilar-i-lager/alla-bilar-i-lager/ezk08f", -1, [495, 0], null, 0, null, 1, "Ort: Hammarby Sjöstad. Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Audi", "Q4 e-tron", "Q4 e-tron performance", "q4", "El", 4995, 1000, "Toveks Bil Motala", "Motala", "https://toveksbil.se/bilar/audi-q4-e-tron-performance-0a8b8d", 0, null, null, 0, null, 0, "", 0),
      SD("Audi", "Q4 e-tron", "Q4 e-tron performance Proline", "q4", "El", 4995, 1000, "Toveks Bil", "", "https://toveksbil.se/kampanjer/audi-q4-e-tron", -1, null, null, 0, null, 0, "", 0),
      SD("Audi", "Q4 e-tron", "Q4 e-tron Q4 45 e-tron Proline Performance", "q4", "El", 5195, 1000, "Toveks Bil Skövde", "", "https://toveksbil.se/bilar/audi-q4-45-e-tron-dd0a0e", -1, null, null, 0, null, 0, "Ort: Skövde", 0),
      SD("Audi", "Q4 e-tron", "Q4 e-tron performance Q4 SUV Proline Performance", "q4", "El", 5195, 1000, "Toveks Bil Borås", "Borås", "https://toveksbil.se/bilar/audi-q4-e-tron-performance-ba51fa", -1, null, null, 0, null, 0, "", 0),
      SD("Audi", "Q4 e-tron", "Q4 e-tron Performance 210 kW", "q4", "El", 5295, 1000, "Din Bil / Audi Helsingborg", "Helsingborg", "https://dinbil.se/audi/bilar-i-lager/alla-bilar-i-lager/xzj06r", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Audi", "Q4 e-tron", "Q4 e-tron SUV 210kW Performance/ Facelift", "q4", "El", 5494, 1000, "Bilkompani Kalmar", "Kalmar", "https://bilar.bilkompani.se/audi-q4-e-tron-suv-210kw-performance-facelift-privatleasing/QKW739", -1, null, {"1500": 545}, 0, null, 1, "", 0),
      SD("Audi", "Q4 e-tron", "Q4 e-tron Quattro Proline Edition 220kW", "q4", "El", 5789, 1000, "Bilkompani Kalmar", "Kalmar", "https://bilar.bilkompani.se/audi-q4-e-tron-quattro-proline-edition-220kw-privatleasingerbjudande/QKB828", -1, null, {"1500": 556}, 0, null, 1, "", 0),
      SD("Audi", "Q4 e-tron", "Q4 e-tron quattro Proline Edition", "q4", "El", 5995, 1000, "Toveks Bil", "", "https://toveksbil.se/kampanjer/audi-q4-e-tron", -1, null, null, 0, null, 0, "", 0),
      SD("Audi", "Q4 e-tron", "Q4 e-tron quattro Q4 SUV e-tron quattro 220 kW/S-line/Drag/OMG", "q4", "El", 6295, 1000, "Toveks Bil Skövde", "", "https://toveksbil.se/bilar/audi-q4-e-tron-quattro-164722", 0, null, {"1500": 600, "2000": 800, "2500": 1100, "3000": 1300}, 0, null, 0, "Ort: Skövde", 0),
      SD("Audi", "Q4 e-tron", "Q4 e-tron quattro Q4 SUV e-tron quattro 220 kW/S-line/Svart optik/OMG,", "q4", "El", 6895, 1000, "Toveks Bil Skövde", "", "https://toveksbil.se/bilar/audi-q4-e-tron-quattro-6f8c81", 0, null, {"1500": 600, "2000": 800, "2500": 1010, "3000": 1300}, 0, null, 0, "Ort: Skövde", 0),
      SD("Audi", "Q4 e-tron", "Q4 e-tron Nya Audi Q4 e-tron Performance Proline", "q4", "El", 4995, 1000, "Din Bil (Audi, alla anläggningar)", "", "https://dinbil.se/audi/erbjudanden/privatleasing-audi-q4-e-tron", 0, [495, 0], null, 0, "2027-01-31", 0, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Audi", "Q4 e-tron", "Q4 e-tron SUV PERFORMANCE 210 KW", "q4", "El", 4995, 1000, "Din Bil / Audi Center Kista", "Kista", "https://dinbil.se/audi/bilar-i-lager/alla-bilar-i-lager/gfj68f", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Audi", "Q4 e-tron", "Q4 e-tron SUV PERFORMANCE 210 KW", "q4", "El", 4995, 1000, "Din Bil / Audi Center Kista", "Kista", "https://dinbil.se/audi/bilar-i-lager/alla-bilar-i-lager/jcc27c", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Audi", "Q4 e-tron", "Q4 e-tron Performance Proline 210 kW", "q4", "El", 5295, 1000, "Din Bil / Audi Malmö", "Malmö", "https://dinbil.se/audi/bilar-i-lager/alla-bilar-i-lager/hgr03x", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Audi", "Q4 e-tron", "Q4 e-tron Performance Proline 210 kW", "q4", "El", 5295, 1000, "Din Bil / Audi Malmö", "Malmö", "https://dinbil.se/audi/bilar-i-lager/alla-bilar-i-lager/gys67n", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Audi", "Q4 e-tron", "Q4 e-tron performance Proline 210 kW", "q4", "El", 5495, 1000, "Din Bil / Audi Malmö", "Malmö", "https://dinbil.se/audi/bilar-i-lager/alla-bilar-i-lager/anb55k", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Audi", "Q4 e-tron", "Q4 e-tron performance Proline 210 kW", "q4", "El", 5495, 1000, "Din Bil / Audi Malmö", "Malmö", "https://dinbil.se/audi/bilar-i-lager/alla-bilar-i-lager/omd97f", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Audi", "Q4 e-tron", "Q4 e-tron performance Proline 210 kW", "q4", "El", 5495, 1000, "Din Bil / Audi Malmö", "Malmö", "https://dinbil.se/audi/bilar-i-lager/alla-bilar-i-lager/lyp91u", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Audi", "Q4 e-tron", "Q4 e-tron quattro 299 hk Proline Edition", "q4", "El", 5995, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/audi/audi-q4-e-tron", 0, null, null, 0, "2026-12-31", 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Audi", "Q5", "Q5 SUV e-hybrid", null, "Laddhybrid", 7395, 1000, "Lecab Bil", "", "https://lecab.se/erbjudande/audi-q5-su-e-hybrid/", 15000, null, null, 0, null, 0, "", 0),
      SD("Audi", "Q5", "Q5 SUV e-hybrid quattro S tronic Selection Edition", null, "Laddhybrid", 8555, 1000, "Toveks Bil", "", "https://toveksbil.se/kampanjer/audi-q5-laddhybrid", -1, null, null, 0, null, 0, "", 0),
      SD("Audi", "Q5", "Q5 e-hybrid quattro 367 hk S tronic Selection Edition", null, "Laddhybrid", 8555, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/audi/audi-q5-e-hybrid", 0, null, null, 0, "2026-12-31", 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Audi", "Q6 e-tron", "Q6 e-tron", "q6", "El", 6895, 1000, "Lecab Bil", "", "https://lecab.se/erbjudande/audi-q6-2/", 15000, null, null, 0, null, 0, "", 0),
      SD("Audi", "Q6 e-tron", "Q6 e-tron Proline", "q6", "El", 6395, 1000, "Bilab", "Kungälv", "https://bilab.se/audi/q6-e-tron", 0, null, null, 0, "2027-01-31", 0, "Serviceavtal ingår inte", 0),
      SD("Audi", "Q6 e-tron", "Q6 e-tron e-tron 185 kW 1000 mil", "q6", "El", 6395, 1000, "Toveks Bil Skövde", "", "https://toveksbil.se/bilar/audi-q6-e-tron-1220de", -1, null, {"1500": 600, "2000": 800, "2500": 1100}, 0, null, 0, "Ort: Skövde", 0),
      SD("Audi", "Q6 e-tron", "Q6 e-tron Proline Edition / Drag", "q6", "El", 6395, 1000, "Toveks Bil Skövde", "", "https://toveksbil.se/bilar/audi-q6-e-tron-56eba5", -1, null, {"1500": 500, "2000": 800}, 0, null, 0, "Ort: Skövde", 0),
      SD("Audi", "Q6 e-tron", "Q6 e-tron Metallic", "q6", "El", 6395, 1000, "Toveks Bil Borås", "Borås", "https://toveksbil.se/bilar/audi-q6-e-tron-d61212", -1, null, null, 0, null, 0, "", 0),
      SD("Audi", "Q6 e-tron", "Q6 e-tron Audi Q6 E-Tron SUV Proline Edition 185,00 kW inklusive plusp", "q6", "El", 6395, 1000, "Toveks Bil Lidköping", "Lidköping", "https://toveksbil.se/bilar/audi-q6-e-tron-94f7f6", -1, null, null, 0, null, 0, "", 0),
      SD("Audi", "Q6 e-tron", "Q6 e-tron", "q6", "El", 6395, 1000, "Toveks Bil", "", "https://toveksbil.se/kampanjer/audi-business-q6-e-tron", -1, null, null, 0, null, 0, "", 0),
      SD("Audi", "Q6 e-tron", "Q6 e-tron Proline", "q6", "El", 6395, 1000, "Din Bil (Audi, alla anläggningar)", "", "https://dinbil.se/audi/erbjudanden/privatleasing-audi-q6-e-tron-proline", 0, [495, 0], null, 0, "2027-01-31", 0, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Audi", "Q6 e-tron", "Q6 e-tron quattro 428 hk Proline Edition", "q6", "El", 8895, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/audi/audi-q6-e-tron", 0, null, null, 0, "2026-12-31", 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Audi", "Q8", "Q8 TFSI e quattro tiptronic", null, "Laddhybrid", 7995, 1000, "Bilab", "Kungälv", "https://bilab.se/audi/q8", 0, null, null, 0, "2027-01-31", 0, "Serviceavtal ingår inte", 0),
      SD("Audi", "Q8", "Q8 TFSI e quattro tiptronic", null, "Laddhybrid", 7995, 1000, "Din Bil (Audi, alla anläggningar)", "", "https://dinbil.se/audi/erbjudanden/privatleasing-audi-q8", 0, [495, 0], null, 0, "2027-01-31", 0, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("BMW", "1-serie", "1-serie Grundmodell", "bmw120", "Bensin", 2495, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260862/pc-fv-bmw-120-0", 0, [595, 55], null, 0, "2027-02-28", 0, "", 0),
      SD("BMW", "1-serie", "1-serie 120", "bmw120", "Bensin", 4095, 1000, "Förenade Bil (BMW/MINI)", "", "https://forenadebil.se/120-2/", 0, [595, 55], null, 0, "2027-02-28", 0, "Finns hos: Malmö/Lund/Helsingborg/Ängelholm/Kristianstad/Halmstad", 0),
      SD("BMW", "X1", "X1 xDrive 25e Active Edition", null, "Laddhybrid", 6395, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260852/pc-fv-bmw-x1-0", 0, [595, 55], null, 0, "2027-02-28", 0, "", 0),
      SD("BMW", "X3", "X3 30e xDrive M Sport Edition", null, "Hybrid", 8295, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260835/pc-fv-bmw-x3-0", 0, [595, 55], null, 0, "2027-02-28", 0, "", 0),
      SD("BMW", "X3", "X3 M50 xDrive Active Edition", null, "Hybrid", 8295, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260876/pc-fv-bmw-x3-0", 0, [595, 55], null, 0, "2027-02-28", 0, "", 0),
      SD("BMW", "i3", "i3 Supercharged M Sport Edition", null, "El", 9995, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260872/pc-fv-bmw-i3-0", 0, [595, 55], null, 0, "2027-02-28", 0, "", 0),
      SD("BMW", "i3", "i3 Supercharged Edition", null, "El", 9995, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260871/pc-fv-bmw-i3-0", 0, [595, 55], null, 0, "2027-02-28", 0, "", 0),
      SD("BMW", "i3", "i3 Fully Charged Edition", null, "El", 9995, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260870/pc-fv-bmw-i3-0", 0, [595, 55], null, 0, "2027-02-28", 0, "", 0),
      SD("BMW", "i3", "i3 M Sport Edition", null, "El", 9995, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260869/pc-fv-bmw-i3-0", 0, [595, 55], null, 0, "2027-02-28", 0, "", 0),
      SD("BMW", "iX", "iX xDrive 60 M Sport Edition", null, "El", 12295, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260636/pc-fv-bmw-ix-0", 0, [595, 55], null, 0, "2027-02-28", 0, "", 0),
      SD("BMW", "iX1", "iX1 eDrive 20 Active Edition", null, "El", 5995, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260821/pc-fv-bmw-ix1-0", 0, [595, 55], null, 0, "2027-02-28", 0, "", 0),
      SD("BMW", "iX1", "iX1 eDrive20 Active Edition", null, "El", 5995, 1000, "Förenade Bil (BMW/MINI)", "", "https://forenadebil.se/ix1/", 0, [595, 55], null, 0, "2027-02-28", 0, "Finns hos: Malmö/Lund/Helsingborg/Ängelholm/Kristianstad/Halmstad", 0),
      SD("BMW", "iX1", "iX1 eDrive 20 M Sport Edition", null, "El", 6195, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260822/pc-fv-bmw-ix1-0", 0, [595, 55], null, 0, "2027-02-28", 0, "", 0),
      SD("BMW", "iX3", "iX3 eDrive40 Active Edition", null, "El", 9195, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260646/pc-fv-bmw-ix3-0", 0, [595, 55], null, 0, "2027-02-28", 0, "", 0),
      SD("BMW", "iX3", "iX3 xDrive40 Active Edition", null, "El", 9695, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/266673/pc-fv-bmw-ix3-0", 0, [595, 55], null, 0, "2027-02-28", 0, "", 0),
      SD("BYD", "ATTO 2", "Atto 2 DM-i PHEV Boost", null, "Laddhybrid", 3490, 1000, "Bendt Bil Halmstad", "Halmstad", "https://www.bendtbil.se/bilar/privatleasing/privatleasing-i-lager/?marke=BYD&modell=Atto+2+Atto+2+DM-i+PHEV+Boost+%7c+PRIVATLEASING+%7c+0%3a-+kontant+%7c+360%c2%b0-vy&reg=QGS746", 0, null, {"1500": 142, "2000": 677}, 0, null, 1, "", 0),
      SD("BYD", "ATTO 2", "Atto 2 DM-i PHEV Boost", null, "Laddhybrid", 3490, 1000, "Bendt Bil Halmstad", "Halmstad", "https://www.bendtbil.se/bilar/privatleasing/privatleasing-i-lager/?marke=BYD&modell=Atto+2+Atto+2+DM-i+PHEV+Boost+%7c+PRIVATLEASING+%7c+0%3a-+kontant+%7c+360%c2%b0-vy&reg=QHH972", 0, null, {"1500": 142, "2000": 677}, 0, null, 1, "", 0),
      SD("BYD", "ATTO 2", "Atto 2 DM-i PHEV Boost", null, "Laddhybrid", 3708, 1000, "Bendt Bil Halmstad", "Halmstad", "https://www.bendtbil.se/bilar/privatleasing/privatleasing-i-lager/?marke=BYD&modell=Atto+2+Atto+2+DM-i+PHEV+Boost+%7c+PRIVATLEASING%7c+0%3a-+kontant+%7c+360%c2%b0-vy&reg=QHH113", 0, null, {"1500": 142, "2000": 677}, 0, null, 1, "", 0),
      SD("BYD", "ATTO 2", "Atto 2 EV Comfort", null, "El", 3890, 1000, "Bendt Bil Halmstad", "Halmstad", "https://www.bendtbil.se/bilar/privatleasing/privatleasing-i-lager/?marke=BYD&modell=Atto+2+Atto+2+EV+Comfort+%7c+PRIVATLEASING+%7c+0%3a-+kontant+%7c+360%c2%b0-kamera&reg=QHH081", 0, null, {"1500": 124, "2000": 423}, 0, null, 1, "", 0),
      SD("BYD", "ATTO 2", "Atto 2 EV Comfort", null, "El", 4108, 1000, "Bendt Bil Halmstad", "Halmstad", "https://www.bendtbil.se/bilar/privatleasing/privatleasing-i-lager/?marke=BYD&modell=Atto+2+Atto+2+EV+Comfort+%7c+PRIVATLEASING+%7c+0%3a-+kontant+%7c+360%c2%b0-kamera&reg=QHA930", 0, null, {"1500": 124, "2000": 423}, 0, null, 1, "", 0),
      SD("BYD", "ATTO 2", "Atto 2 EV Comfort", null, "El", 4108, 1000, "Bendt Bil Halmstad", "Halmstad", "https://www.bendtbil.se/bilar/privatleasing/privatleasing-i-lager/?marke=BYD&modell=Atto+2+Atto+2+EV+Comfort+%7c+PRIVATLEASING+%7c+0%3a-+kontant+%7c+360%c2%b0-kamera&reg=QHH126", 0, null, {"1500": 124, "2000": 423}, 0, null, 1, "", 0),
      SD("BYD", "Seal 6", "Seal 6 DM-i Touring Comfort", "seal6", "Laddhybrid", 3690, 1000, "Bendt Bil Halmstad", "Halmstad", "https://www.bendtbil.se/bilar/privatleasing/privatleasing-i-lager/?marke=BYD&modell=Seal+6+Seal+6+DM-i+Touring+Comfort+%7c+PRIVATLEASING+%7c+0%3a-+kontant+&reg=QGK314", 0, null, {"1500": 129, "2000": 603}, 0, null, 1, "", 0),
      SD("BYD", "Seal 6", "Seal 6 DM-i Touring Comfort", "seal6", "Laddhybrid", 4006, 1000, "Bendt Bil Halmstad", "Halmstad", "https://www.bendtbil.se/bilar/privatleasing/privatleasing-i-lager/?marke=BYD&modell=Seal+6+Seal+6+DM-i+Touring+Comfort+%7c+PRIVATLEASING+%7c+0%3a-+kontant+&reg=QGK270", 0, null, {"1500": 129, "2000": 603}, 0, null, 1, "", 0),
      SD("BYD", "Seal 6", "Seal 6 DM-i Touring Comfort", "seal6", "Laddhybrid", 4006, 1000, "Bendt Bil Halmstad", "Halmstad", "https://www.bendtbil.se/bilar/privatleasing/privatleasing-i-lager/?marke=BYD&modell=Seal+6+Seal+6+DM-i+Touring+Comfort+%7c+PRIVATLEASING+%7c+0%3a-+kontant+&reg=QGK293", 0, null, {"1500": 129, "2000": 603}, 0, null, 1, "", 0),
      SD("BYD", "Seal 6", "Seal 6 DM-i Touring Comfort", "seal6", "Laddhybrid", 4006, 1000, "Bendt Bil Halmstad", "Halmstad", "https://www.bendtbil.se/bilar/privatleasing/privatleasing-i-lager/?marke=BYD&modell=Seal+6+Seal+6+DM-i+Touring+Comfort+%7c+PRIVATLEASING+%7c+0%3a-+kontant+&reg=QGU757", 0, null, {"1500": 129, "2000": 603}, 0, null, 0, "", 0),
      SD("BYD", "Seal U", "Seal U DM-i Boost", null, "Laddhybrid", 4190, 1000, "Bendt Bil Halmstad", "Halmstad", "https://www.bendtbil.se/bilar/privatleasing/privatleasing-i-lager/?marke=BYD&modell=Seal+U+Seal+U+DM-i+Boost+%7c+PRIVATLEASING+%7c+0%3a-+kontant+%7c+Glastak&reg=QGT086", 0, null, {"1500": 122, "2000": 570}, 0, null, 1, "", 0),
      SD("BYD", "Seal U", "Seal U DM-i Boost", null, "Laddhybrid", 4190, 1000, "Bendt Bil Halmstad", "Halmstad", "https://www.bendtbil.se/bilar/privatleasing/privatleasing-i-lager/?marke=BYD&modell=Seal+U+Seal+U+DM-i+Boost+%7c+PRIVATLEASING+%7c+0%3a-+kontant+%7c+Glastak&reg=QGT091", 0, null, {"1500": 122, "2000": 570}, 0, null, 1, "", 0),
      SD("BYD", "Seal U", "Seal U DM-i Comfort", null, "Laddhybrid", 4290, 1000, "Bendt Bil Halmstad", "Halmstad", "https://www.bendtbil.se/bilar/privatleasing/privatleasing-i-lager/?marke=BYD&modell=Seal+U+Seal+U+DM-i+Comfort+%7c+PRIVATLEASING+%7c+0%3a-+kontant+%7c+Glastak&reg=QHD846", 0, null, {"1500": 122, "2000": 570}, 0, null, 1, "", 0),
      SD("BYD", "Seal U", "Seal U DM-i Comfort", null, "Laddhybrid", 4290, 1000, "Bendt Bil Halmstad", "Halmstad", "https://www.bendtbil.se/bilar/privatleasing/privatleasing-i-lager/?marke=BYD&modell=Seal+U+Seal+U+DM-i+Comfort+%7c+Privatleasing+%7c+0%3a-+kontant+%7c+Glastak&reg=QJE043", 0, null, {"1500": 122, "2000": 570}, 0, null, 1, "", 0),
      SD("BYD", "Seal U", "Seal U DM-i Comfort", null, "Laddhybrid", 4290, 1000, "Bendt Bil Halmstad", "Halmstad", "https://www.bendtbil.se/bilar/privatleasing/privatleasing-i-lager/?marke=BYD&modell=Seal+U+Seal+U+DM-i+Comfort+%7c+Privatleasing+%7c+0%3a-+kontant+%7c+Glastak&reg=QJE162", 0, null, {"1500": 122, "2000": 570}, 0, null, 1, "", 0),
      SD("BYD", "Seal U", "Seal U DM-i Comfort", null, "Laddhybrid", 4290, 1000, "Bendt Bil Halmstad", "Halmstad", "https://www.bendtbil.se/bilar/privatleasing/privatleasing-i-lager/?marke=BYD&modell=Seal+U+Seal+U+DM-i+Comfort+%7c+Privatleasing+%7c+0%3a-+kontant+%7c+Glastak&reg=QJF304", 0, null, {"1500": 122, "2000": 570}, 0, null, 1, "", 0),
      SD("BYD", "Seal U", "Seal U DM-i Comfort", null, "Laddhybrid", 4290, 1000, "Bendt Bil Halmstad", "Halmstad", "https://www.bendtbil.se/bilar/privatleasing/privatleasing-i-lager/?marke=BYD&modell=Seal+U+Seal+U+DM-i+Comfort+%7c+PRIVATLEASING+%7c+0%3a-+kontant+%7c+Glastak&reg=QJF320", 0, null, {"1500": 122, "2000": 570}, 0, null, 1, "", 0),
      SD("BYD", "Seal U", "Seal U DM-i Boost", null, "Laddhybrid", 4506, 1000, "Bendt Bil Halmstad", "Halmstad", "https://www.bendtbil.se/bilar/privatleasing/privatleasing-i-lager/?marke=BYD&modell=Seal+U+Seal+U+DM-i+Boost+%7c+PRIVATLEASING+%7c+0%3a-+kontant+%7c+Glastak&reg=QMQ058", 0, null, {"1500": 122, "2000": 570}, 0, null, 1, "", 0),
      SD("BYD", "Seal U", "Seal U DM-i Comfort", null, "Laddhybrid", 4606, 1000, "Bendt Bil Halmstad", "Halmstad", "https://www.bendtbil.se/bilar/privatleasing/privatleasing-i-lager/?marke=BYD&modell=Seal+U+Seal+U+DM-i+Comfort+%7c+Privatleasing+%7c+0%3a-+kontant+%7c+Glastak&reg=QJH143", 0, null, {"1500": 122, "2000": 570}, 0, null, 1, "", 0),
      SD("BYD", "Seal U", "Seal U DM-i Comfort", null, "Laddhybrid", 4606, 1000, "Bendt Bil Halmstad", "Halmstad", "https://www.bendtbil.se/bilar/privatleasing/privatleasing-i-lager/?marke=BYD&modell=Seal+U+Seal+U+DM-i+Comfort+%7c+Privatleasing+%7c+0%3a-+kontant+%7c+Panorama&reg=QMQ037", 0, null, {"1500": 180, "2000": 685}, 0, null, 0, "", 0),
      SD("BYD", "Sealion 7", "Sealion 7 Comfort RWD", null, "El", 5990, 1000, "Bendt Bil Halmstad", "Halmstad", "https://www.bendtbil.se/bilar/privatleasing/privatleasing-i-lager/?marke=BYD&modell=Sealion+7+Sealion+7+Comfort+RWD+%7c+PRIVATLEASING+%7c+0%3a-+Kontant+%7c+Glastak&reg=QGT283", 0, null, {"1500": 165, "2000": 507}, 0, null, 0, "", 0),
      SD("BYD", "Sealion 7", "Sealion 7 Exellence AWD", null, "El", 6190, 1000, "Bendt Bil Halmstad", "Halmstad", "https://www.bendtbil.se/bilar/privatleasing/privatleasing-i-lager/?marke=BYD&modell=Sealion+7+Sealion+7+Exellence+AWD+%7c+PRIVATLEASING+%7c+0%3a-+Kontant+%7c+HU-D&reg=QGT229", 0, null, {"1500": 272, "2000": 741}, 0, null, 0, "", 0),
      SD("BYD", "Sealion 7", "Sealion 7 Comfort RWD", null, "El", 6306, 1000, "Bendt Bil Halmstad", "Halmstad", "https://www.bendtbil.se/bilar/privatleasing/privatleasing-i-lager/?marke=BYD&modell=Sealion+7+Sealion+7+Comfort+RWD+%7c+PRIVATLEASING+%7c+0%3a-+Kontant+%7c+Glastak&reg=QHC263", 0, null, {"1500": 165, "2000": 507}, 0, null, 1, "", 0),
      SD("Citroën", "C3 Aircross", "C3 Aircross MAX Hybrid 145hk", null, "Hybrid", 2999, 1000, "J BIL", "", "https://www.jbil.se/bilar/ici533/", 10000, null, null, 0, null, 0, "Finns hos: Falkenberg, Frölunda, Haninge, Jönköping, Linköping, Lund, Norrtälje, Sätra, Tagene, Täby, Vällingby, Väsby, Ängelholm", 0),
      SD("Citroën", "C3 Aircross", "C3 Aircross Max Hybrid", null, "Hybrid", 3299, 1000, "J BIL", "", "https://www.jbil.se/bilar/pl36-citroen-c3-aircross-max-hybrid/", -1, null, null, 395, null, 0, "Ort: Alla anläggningar", 0),
      SD("Citroën", "C4", "C4 Max Hybrid", null, "Hybrid", 2999, 1000, "J BIL", "", "https://www.jbil.se/bilar/pl36-citroen-c4-max-hybrid/", -1, null, null, 395, null, 0, "Ort: Alla anläggningar", 0),
      SD("Citroën", "C4", "C4 PLUS Hybrid 145hk Aut", null, "Hybrid", 2599, 1000, "J BIL", "", "https://www.jbil.se/bilar/ici540/", 10000, null, null, 0, null, 0, "Finns hos: Falkenberg, Frölunda, Haninge, Jönköping, Linköping, Lund, Norrtälje, Sätra, Tagene, Täby, Vällingby, Väsby, Ängelholm", 0),
      SD("Citroën", "C4", "C4 Plus Hybrid", null, "Hybrid", 2899, 1000, "J BIL", "", "https://www.jbil.se/bilar/pl36-citroen-c4-plus-hybrid/", -1, null, null, 395, null, 0, "Ort: Alla anläggningar", 0),
      SD("Citroën", "C5 Aircross", "C5 Aircross PLUS Hybrid 145Hk / Adaptiv Stop & Go", "c5aircross", "Hybrid", 3199, 1000, "Bendt Bil Halmstad", "Halmstad", "https://www.bendtbil.se/bilar/privatleasing/privatleasing-i-lager/?marke=Citroen&modell=C5+Aircross+C5+Aircross+PLUS+Hybrid+145Hk+%2f+Adaptiv+Stop+%26+Go+%2f+3199%3a-%2fm%c3%a5n&reg=QNL555", -1, null, null, 0, null, 1, "Obligatorisk försäkring tillkommer: 395 kr", 0),
      SD("Citroën", "C5 Aircross", "C5 Aircross Plus Hybrid AUT", "c5aircross", "Hybrid", 3299, 1000, "Uppsala Bilgalleri", "Uppsala", "https://uppsalabilgalleri.se/erbjudanden/citroen-c5-aircross/", -1, null, null, 0, null, 0, "", 0),
      SD("Citroën", "C5 Aircross", "C5 Aircross Plus Hybrid AUT", "c5aircross", "Hybrid", 3299, 1000, "Dala Bilgalleri", "Borlänge", "https://dalabilgalleri.se/erbjudanden/citroen-c5-aircross/", -1, null, null, 0, null, 0, "", 0),
      SD("Citroën", "C5 Aircross", "C5 Aircross MAX Hybrid 145Hk / Adaptiv / 360 Kamera", "c5aircross", "Hybrid", 3699, 1000, "Bendt Bil Halmstad", "Halmstad", "https://www.bendtbil.se/bilar/privatleasing/privatleasing-i-lager/?marke=Citroen&modell=C5+Aircross+C5+Aircross+MAX+Hybrid+145Hk+%2f+Adaptiv+%2f+360+Kamera+%2f+PL+36+m%c3%a5n&reg=QNL564", -1, null, null, 0, null, 1, "Obligatorisk försäkring tillkommer: 395 kr", 0),
      SD("Citroën", "C5 Aircross", "C5 Aircross MAX Hybrid 145hk Aut", "c5aircross", "Hybrid", 3699, 1000, "Deluxe Bil Varberg", "Varberg", "https://deluxebil.se/kop/#/objekt/18979635", -1, null, {"1500": 350, "2000": 700}, 0, null, 1, "", 0),
      SD("Citroën", "C5 Aircross", "C5 Aircross Plugin-Hybrid AUT", "c5aircross", "Laddhybrid", 4199, 1000, "Uppsala Bilgalleri", "Uppsala", "https://uppsalabilgalleri.se/erbjudanden/citroen-c5-aircross-2/", -1, null, null, 0, null, 0, "", 0),
      SD("Citroën", "C5 Aircross", "C5 Aircross Plugin-Hybrid AUT", "c5aircross", "Laddhybrid", 4699, 1000, "Dala Bilgalleri", "Borlänge", "https://dalabilgalleri.se/erbjudanden/citroen-c5-aircross-2/", -1, null, null, 0, null, 0, "", 0),
      SD("Citroën", "C5 Aircross", "C5 Aircross MAX Plug-in Hybrid 195hk", "c5aircross", "Laddhybrid", 4799, 1000, "Deluxe Bil Varberg", "Varberg", "https://deluxebil.se/kop/#/objekt/18979709", -1, null, {"1500": 350, "2000": 700}, 0, null, 1, "", 0),
      SD("Citroën", "C5 Aircross", "C5 Aircross MAX Plug-in Hybrid 1.6 194Hk", "c5aircross", "Laddhybrid", 4999, 1000, "Bendt Bil Halmstad", "Halmstad", "https://www.bendtbil.se/bilar/privatleasing/privatleasing-i-lager/?marke=Citroen&modell=C5+Aircross+C5+Aircross+MAX+Plug-in+Hybrid+1.6+194Hk+%2f+4999%3a-%2fm%c3%a5n+&reg=QNL556", -1, null, null, 0, null, 1, "Obligatorisk försäkring tillkommer: 395 kr", 0),
      SD("Citroën", "C5 Aircross", "C5 Aircross MAX Elektrisk 73 kWh 520km", "c5aircross", "El", 5499, 1000, "Deluxe Bil Varberg", "Varberg", "https://deluxebil.se/kop/#/objekt/18979836", -1, null, {"1500": 400, "2000": 800}, 0, null, 1, "", 0),
      SD("Citroën", "C5 Aircross", "C5 Aircross MAX Hybrid 145hk Aut", "c5aircross", "Hybrid", 2899, 1000, "J BIL", "", "https://www.jbil.se/bilar/ici553/", 10000, null, null, 0, null, 0, "Finns hos: Falkenberg, Frölunda, Haninge, Jönköping, Linköping, Lund, Norrtälje, Sätra, Tagene, Täby, Vällingby, Väsby, Ängelholm", 0),
      SD("Citroën", "C5 Aircross", "C5 Aircross MAX PHEV 195hk Aut", "c5aircross", "Laddhybrid", 4199, 1000, "J BIL", "", "https://www.jbil.se/bilar/ici563/", 10000, null, null, 0, null, 0, "Finns hos: Falkenberg, Frölunda, Haninge, Jönköping, Linköping, Lund, Norrtälje, Sätra, Tagene, Täby, Vällingby, Väsby, Ängelholm", 0),
      SD("Citroën", "C5 Aircross", "C5 Aircross Max Hybrid", "c5aircross", "Hybrid", 3199, 1000, "J BIL", "", "https://www.jbil.se/bilar/pl36-citroen-c5-aircross-max-hybrid/", -1, null, null, 395, null, 0, "Ort: Alla anläggningar", 0),
      SD("Citroën", "C5 Aircross", "C5 Aircross Plug-In Hybrid Max", "c5aircross", "Laddhybrid", 4199, 1000, "J BIL", "", "https://www.jbil.se/bilar/pl36-citroen-c5-aircross-plug-in-hybrid-max/", -1, null, null, 395, null, 0, "Ort: Alla anläggningar", 0),
      SD("Citroën", "C5 Aircross", "C5 Aircross Plus Hybrid", "c5aircross", "Hybrid", 3099, 1000, "J BIL", "", "https://www.jbil.se/bilar/pl36-citroen-c5-aircross-plus-hybrid/", -1, null, null, 395, null, 0, "Ort: Alla anläggningar", 0),
      SD("Citroën", "C5 Aircross", "C5 Aircross Plus Hybrid 145hk Aut", "c5aircross", "Hybrid", 2799, 1000, "J BIL", "", "https://www.jbil.se/bilar/ici550/", 10000, null, null, 0, null, 0, "Finns hos: Falkenberg, Frölunda, Haninge, Jönköping, Linköping, Lund, Norrtälje, Sätra, Tagene, Täby, Vällingby, Väsby, Ängelholm", 0),
      SD("Citroën", "C3 Aircross", "C3 Aircross E-C3 Aircross MAX Electric 44kWh", null, "El", 3399, 1000, "Bendt Bil Halmstad", "Halmstad", "https://www.bendtbil.se/bilar/privatleasing/privatleasing-i-lager/?marke=Citroen&modell=E-C3+Aircross+E-C3+Aircross+MAX+Electric+44kWh+%2f+3399%3a-%2fm%c3%a5n+%2f+Carplay+&reg=QNL578", -1, null, null, 0, null, 1, "Obligatorisk försäkring tillkommer: 395 kr", 0),
      SD("Citroën", "C3 Aircross", "C3 Aircross E-C3 Aircross MAX 44 kWh 300 km", null, "El", 3399, 1000, "Deluxe Bil Varberg", "Varberg", "https://deluxebil.se/kop/#/objekt/18977556", -1, null, {"1500": 300, "2000": 600}, 0, null, 1, "", 0),
      SD("Citroën", "C3 Aircross", "C3 Aircross E-C3 Aircross MAX Electric Long Range 54kWh", null, "El", 3699, 1000, "Bendt Bil Halmstad", "Halmstad", "https://www.bendtbil.se/bilar/privatleasing/privatleasing-i-lager/?marke=Citroen&modell=E-C3+Aircross+E-C3+Aircross+MAX+Electric+Long+Range+54kWh+%2f+3699%3a-%2fm%c3%a5n+%2f+Carpl&reg=QNL571", -1, null, null, 0, null, 1, "Obligatorisk försäkring tillkommer: 395 kr", 0),
      SD("Citroën", "C3 Aircross", "C3 Aircross E-C3 Aircross MAX 54 kWh 400 km", null, "El", 3699, 1000, "Deluxe Bil Varberg", "Varberg", "https://deluxebil.se/kop/#/objekt/18977585", -1, null, {"1500": 300, "2000": 600}, 0, null, 1, "", 0),
      SD("Citroën", "C3 Aircross", "C3 Aircross E-C3 Aircross MAX", null, "El", 3099, 1000, "J BIL", "", "https://www.jbil.se/bilar/ici520/", 10000, null, null, 0, null, 0, "Finns hos: Falkenberg, Frölunda, Haninge, Jönköping, Linköping, Lund, Norrtälje, Sätra, Tagene, Täby, Vällingby, Väsby, Ängelholm", 0),
      SD("Citroën", "C3 Aircross", "C3 Aircross E-C3 Aircross MAX Long Range", null, "El", 3399, 1000, "J BIL", "", "https://www.jbil.se/bilar/ici530/", 10000, null, null, 0, null, 0, "Finns hos: Falkenberg, Frölunda, Haninge, Jönköping, Linköping, Lund, Norrtälje, Sätra, Tagene, Täby, Vällingby, Väsby, Ängelholm", 0),
      SD("Citroën", "e-C3", "E-C3 MAX 44 kWh", null, "El", 3199, 1000, "J BIL", "", "https://www.jbil.se/bilar/ici503/", 10000, null, null, 0, null, 0, "Finns hos: Falkenberg, Frölunda, Haninge, Jönköping, Lund, Norrtälje, Sätra, Tagene, Täby, Vällingby, Väsby, Ängelholm", 0),
      SD("Citroën", "SpaceTourer", "SpaceTourer Jumpy SpaceTourer Jumpy Spacetourer PLUS BlueHDi 180hk 8-sits", null, "Diesel", 4999, 1000, "Deluxe Bil Varberg", "Varberg", "https://deluxebil.se/kop/#/objekt/18974689", -1, null, {"1500": 310, "2000": 730}, 0, null, 1, "", 0),
      SD("Citroën", "C5 Aircross", "C5 Aircross e-C5 Aircross MAX AUT", "c5aircross", "El", 5199, 1000, "Uppsala Bilgalleri", "Uppsala", "https://uppsalabilgalleri.se/erbjudanden/citroen-e-c5-aircross/", -1, null, null, 0, null, 0, "", 0),
      SD("Citroën", "C5 Aircross", "C5 Aircross e-C5 Aircross MAX AUT", "c5aircross", "El", 5199, 1000, "Dala Bilgalleri", "Borlänge", "https://dalabilgalleri.se/erbjudanden/citroen-e-c5-aircross/", -1, null, null, 0, null, 0, "", 0),
      SD("Citroën", "C3 Aircross", "C3 Aircross ë-C3 Aircross Helelektrisk SUV", null, "El", 2999, 1000, "Uppsala Bilgalleri", "Uppsala", "https://uppsalabilgalleri.se/erbjudanden/citroen-e-c3-aircross/", -1, null, null, 0, null, 0, "Försäkring tillkommer", 0),
      SD("Citroën", "C3 Aircross", "C3 Aircross ë-C3 Aircross Helelektrisk SUV", null, "El", 2999, 1000, "Dala Bilgalleri", "Borlänge", "https://dalabilgalleri.se/erbjudanden/citroen-e-c3-aircross/", -1, null, null, 0, null, 0, "Försäkring tillkommer", 0),
      SD("Citroën", "C3 Aircross", "C3 Aircross ë-C3 Aircross Max", null, "El", 3399, 1000, "J BIL", "", "https://www.jbil.se/bilar/pl36-citroen-e-c3-aircross-max/", -1, null, null, 395, null, 0, "Ort: Alla anläggningar", 0),
      SD("Citroën", "C3 Aircross", "C3 Aircross ë-C3 Aircross Max Long Range", null, "El", 3699, 1000, "J BIL", "", "https://www.jbil.se/bilar/pl36-citroen-e-c3-aircross-max-long-range/", -1, null, null, 395, null, 0, "Ort: Alla anläggningar", 0),
      SD("Citroën", "e-C3", "ë-C3 Max", null, "El", 3498, 1000, "J BIL", "", "https://www.jbil.se/bilar/pl36-citroen-e-c3-max/", -1, null, null, 395, null, 0, "Ort: Alla anläggningar", 0),
      SD("Citroën", "C5 Aircross", "C5 Aircross ë-C5 Aircross Max", "c5aircross", "El", 5499, 1000, "J BIL", "", "https://www.jbil.se/bilar/pl36-citroen-e-c5-aircross-max/", -1, null, null, 395, null, 0, "Ort: Alla anläggningar", 0),
      SD("Cupra", "Born", "Born 59 58kwh 190 hk Facelift-2027", "born", "El", 3995, 1000, "Toveks Bil Trollhättan", "Trollhättan", "https://toveksbil.se/bilar/cupra-born-59-31e9ab", 10000, null, null, 0, null, 0, "", 0),
      SD("Cupra", "Born", "Born", "born", "El", 4095, 1000, "Lecab Bil", "", "https://lecab.se/erbjudande/cupra-born-2/", 10000, null, null, 0, null, 0, "", 0),
      SD("Cupra", "Born", "Born", "born", "El", 4095, 1000, "Bilcentrumgruppen", "", "https://bilcentrumgruppen.se/kampanjer/cupra-born-nya", 10000, null, null, 0, null, 0, "", 0),
      SD("Cupra", "Born", "Born Plus 58 kwh 48 mils räckvidd facelift", "born", "El", 4095, 1000, "Toveks Bil Trollhättan", "Trollhättan", "https://toveksbil.se/bilar/cupra-born-plus-tkr06n", 10000, null, null, 0, null, 1, "", 0),
      SD("Cupra", "Born", "Born 59", "born", "El", 4195, 0, "Toveks Bil Stora Höga", "", "https://toveksbil.se/bilar/cupra-born-59-5b37f8", 10000, null, null, 0, null, 0, "Ort: Stora Höga", 0),
      SD("Cupra", "Born", "Born 58 kWh (140 kW/190 hk) 100% EL", "born", "El", 4395, 1000, "Frontbilar", "", "https://www.frontbilar.se/erbjudanden/nya-cupra-born-58-kwh", 10000, null, null, 0, null, 0, "Ort: Göteborg", 0),
      SD("Cupra", "Born", "Born 58 kWh 190 hk Edition", "born", "El", 4295, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/cupra/cupra-born", 10000, null, null, 0, null, 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Cupra", "Born", "Born 58 kWh 190hk", "born", "El", 4095, 1000, "Din Bil (Cupra, alla anläggningar)", "", "https://dinbil.se/cupra/erbjudanden/cupra-born-58kwh-190hk", 10000, [495, 0], null, 0, null, 0, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Cupra", "Born", "Born Plus 58kWh 190hk", "born", "El", 4295, 1000, "Atteviks Växjö", "Växjö", "https://www.atteviks.se/bil/CUPRA%20Born%20Plus&id=41495af1-809f-4480-ab11-21d43bb4c1c5", 15000, null, null, 0, null, 1, "", 0),
      SD("Cupra", "Born", "Born VZ 79 kWh 326 hk", "born", "El", 6595, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/cupra/cupra-born", 10000, null, null, 0, null, 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Cupra", "Formentor", "Formentor eTSI 150HK DSG7", "formentor", "Bensin", 2575, 1000, "Möller Bil Uppsala", "Uppsala", "https://mollerbil.se/bilar-i-lager/wcz58r", 15000, null, null, 0, null, 1, "", 0),
      SD("Cupra", "Formentor", "Formentor Cupra Formentor 150hk mhev tribe edit", "formentor", "Bensin", 2695, 1000, "Toveks Bil Borås", "Borås", "https://toveksbil.se/bilar/cupra-formentor-xan59t", 10000, null, null, 0, null, 1, "", 0),
      SD("Cupra", "Formentor", "Formentor eTSI 150 DSG", "formentor", "Hybrid", 2895, 1000, "Toveks Bil", "", "https://toveksbil.se/kampanjer/cupra-formentor", 10000, null, null, 0, null, 0, "", 0),
      SD("Cupra", "Formentor", "Formentor 1.5 eTSI Cupra formentor", "formentor", "Bensin", 2995, 1000, "Toveks Bil Skövde", "", "https://toveksbil.se/bilar/cupra-formentor-15-etsi-04a135", 10000, null, null, 0, null, 0, "Ort: Skövde", 0),
      SD("Cupra", "Formentor", "Formentor 1.5 eTSI", "formentor", "Bensin", 2995, 1000, "Toveks Bil Lidköping", "Lidköping", "https://toveksbil.se/bilar/cupra-formentor-bf489b", 10000, null, null, 0, null, 0, "", 0),
      SD("Cupra", "Formentor", "Formentor 1.5 eTSI", "formentor", "Bensin", 2995, 0, "Toveks Bil Stora Höga", "", "https://toveksbil.se/bilar/cupra-formentor-lkd64p", 10000, null, null, 0, null, 1, "Ort: Stora Höga", 0),
      SD("Cupra", "Formentor", "Formentor 1.5 eTSI", "formentor", "Bensin", 2995, 1000, "Toveks Bil Stora Höga", "", "https://toveksbil.se/bilar/cupra-formentor-wdk71m", 10000, null, null, 0, null, 1, "Ort: Stora Höga", 0),
      SD("Cupra", "Formentor", "Formentor eTSI150hk DSG", "formentor", "Bensin", 3195, 1000, "Frontbilar", "", "https://frontbilar.se/erbjudanden/nya-cupra-formentor-etsi150hk-dsg", 10000, null, null, 0, null, 0, "Ort: Göteborg", 0),
      SD("Cupra", "Formentor", "Formentor eTSI 150 DSG", "formentor", "Bensin", 3295, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/cupra/cupra-formentor", 10000, null, null, 0, null, 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Cupra", "Formentor", "Formentor eTSI150hk Tribe Edition", "formentor", "Bensin", 3295, 1000, "Frontbilar", "", "https://frontbilar.se/erbjudanden/cupra-formentor-etsi150hk-tribe-edition", 10000, null, null, 0, null, 0, "Ort: Göteborg", 0),
      SD("Cupra", "Formentor", "Formentor laddhybrid 204hk", "formentor", "Laddhybrid", 4995, 1000, "Frontbilar", "", "https://frontbilar.se/erbjudanden/nya-cupra-formentor-e-hybrid-204hk", 10000, null, null, 0, null, 0, "Ort: Göteborg", 0),
      SD("Cupra", "Formentor", "Formentor VZ e-Hybrid 272hk", "formentor", "Laddhybrid", 5695, 1000, "Frontbilar", "", "https://frontbilar.se/erbjudanden/nya-cupra-formentor-vz-e-hybrid-272hk", 10000, null, null, 0, null, 0, "Ort: Göteborg", 0),
      SD("Cupra", "Formentor", "Formentor TSI 204 e-Hybrid Swedish Edition", "formentor", "Laddhybrid", 5795, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/cupra/cupra-formentor-e-hybrid", 10000, null, null, 0, null, 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Cupra", "Formentor", "Formentor Ultimate Edition eHybrid 204 hk DSG", "formentor", "Laddhybrid", 5795, 1000, "Toveks Bil", "", "https://toveksbil.se/kampanjer/cupra-formentor", 10000, null, null, 0, null, 0, "", 0),
      SD("Cupra", "Formentor", "Formentor Automatisk e-HYBRID 204 hk", "formentor", "Laddhybrid", 4995, 1000, "Din Bil (Cupra, alla anläggningar)", "", "https://dinbil.se/cupra/erbjudanden/cupra-formentor-1-5-e-hybrid-204-hk-dsg-swedish-edition", 10000, [495, 0], null, 0, null, 0, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Cupra", "Formentor", "Formentor Tribe Edition 1.5 eTSI 150 hk DSG Mildhybrid", "formentor", "Bensin", 3299, 1000, "Din Bil (Cupra, alla anläggningar)", "", "https://dinbil.se/cupra/erbjudanden/formentor-tribe-edition", 10000, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Cupra", "Formentor", "Formentor eTSI 150 hk DSG Mildhybrid", "formentor", "Bensin", 2795, 1000, "Din Bil (Cupra, alla anläggningar)", "", "https://dinbil.se/cupra/erbjudanden/cupra-formentor-etsi-150hk-dsg", 10000, [495, 0], null, 0, null, 0, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Cupra", "Leon", "Leon eTSI150hk", "leon", "Bensin", 3495, 1000, "Frontbilar", "", "https://frontbilar.se/erbjudanden/cupra-leon-etsi-150hk-dsg", 10000, null, null, 0, null, 0, "Ort: Göteborg", 0),
      SD("Cupra", "Leon", "Leon e-Hybrid", "leon", "Laddhybrid", 3795, 1000, "Frontbilar", "", "https://frontbilar.se/erbjudanden/cupra-leon-e-hybrid-204hk", 10000, null, null, 0, null, 0, "Ort: Göteborg", 0),
      SD("Cupra", "Leon Sportstourer", "Leon Sportstourer e-Hybrid Hybrid upp till 124km på ren el", "cupraleon", "Laddhybrid", 3895, 0, "Toveks Bil Stora Höga", "", "https://toveksbil.se/bilar/cupra-leon-sportstourer-e-hybrid-2ed8c6", 10000, null, null, 0, null, 0, "Ort: Stora Höga", 0),
      SD("Cupra", "Leon", "Leon 5D eTSI 150 DSG", "leon", "Hybrid", 4095, 1000, "Toveks Bil", "", "https://toveksbil.se/kampanjer/cupra-leon", 10000, null, null, 0, null, 0, "", 0),
      SD("Cupra", "Leon", "Leon 5D eHybrid 204 hk DSG", "leon", "Laddhybrid", 4295, 1000, "Toveks Bil", "", "https://toveksbil.se/kampanjer/cupra-leon", 10000, null, null, 0, null, 0, "", 0),
      SD("Cupra", "Leon Sportstourer", "Leon SP eTSI 150 hk DSG", "cupraleon", "Bensin", 3795, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/cupra/cupra-leon-sportstourer", 10000, null, null, 0, null, 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Cupra", "Leon Sportstourer", "Leon SP e-Hybrid 204 hk DSG Swedish Edition", "cupraleon", "Laddhybrid", 4395, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/cupra/cupra-leon-sportstourer-e-hybrid", 10000, null, null, 0, null, 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Cupra", "Leon Sportstourer", "Leon Sportstourer", "cupraleon", "Hybrid", 3595, 1000, "Toveks Bil", "", "https://toveksbil.se/kampanjer/cupra-leon-sportstourer", 10000, null, null, 0, null, 0, "", 0),
      SD("Cupra", "Leon Sportstourer", "Leon Sportstourer eHybrid", "cupraleon", "Laddhybrid", 3895, 1000, "Toveks Bil", "", "https://toveksbil.se/kampanjer/cupra-leon-sportstourer-ehybrid", 10000, null, null, 0, null, 0, "", 0),
      SD("Cupra", "Leon Sportstourer", "Leon Sportstourer Automatisk e-HYBRID 204 hk - Ultimate Edition", "cupraleon", "Laddhybrid", 3995, 1000, "Din Bil (Cupra, alla anläggningar)", "", "https://dinbil.se/cupra/erbjudanden/cupra-leon-ehybrid-204hk-ultimate-edition", 10000, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Cupra", "Leon Sportstourer", "Leon Sportstourer Automatisk mildhybrid 150hk", "cupraleon", "Bensin", 3595, 1000, "Din Bil (Cupra, alla anläggningar)", "", "https://dinbil.se/cupra/erbjudanden/nya-cupra-leon-sportstourer-150hk-etsi", 10000, [495, 0], null, 0, null, 0, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Cupra", "Raval", "Raval Plus", "raval", "El", 3071, 1000, "Toveks Bil Stora Höga", "", "https://toveksbil.se/bilar/cupra-raval-plus-a8bd3f", 10000, null, null, 0, null, 0, "Ort: Stora Höga", 0),
      SD("Cupra", "Raval", "Raval Plus", "raval", "El", 3079, 1000, "Toveks Bil", "", "https://toveksbil.se/kampanjer/cupra-raval", 10000, null, null, 0, null, 0, "", 0),
      SD("Cupra", "Raval", "Raval", "raval", "El", 3195, 1000, "MotorHalland", "Halmstad", "https://motorhalland.se/erbjudanden/cupra-raval", 10000, null, null, 0, null, 0, "", 0),
      SD("Cupra", "Raval", "Raval", "raval", "El", 3295, 1000, "Lecab Bil", "", "https://lecab.se/erbjudande/cupra-raval/", 10000, null, null, 0, null, 0, "", 0),
      SD("Cupra", "Raval", "Raval Nya CUPRA Raval", "raval", "El", 3295, 1000, "Bilcentrumgruppen", "", "https://bilcentrumgruppen.se/kampanjer/nya-cupra-raval", 10000, null, null, 0, null, 0, "", 0),
      SD("Cupra", "Raval", "Raval Endurance 52 KWh", "raval", "El", 3445, 1000, "Toveks Bil Stora Höga", "", "https://toveksbil.se/bilar/cupra-raval-endurance-0d01c3", 10000, null, null, 0, null, 0, "Ort: Stora Höga", 0),
      SD("Cupra", "Raval", "Raval Endurance", "raval", "El", 3445, 1000, "Toveks Bil", "", "https://toveksbil.se/kampanjer/cupra-raval", 10000, null, null, 0, null, 0, "", 0),
      SD("Cupra", "Raval", "Raval VZ", "raval", "El", 4295, 1000, "Toveks Bil", "", "https://toveksbil.se/kampanjer/cupra-raval", 10000, null, null, 0, null, 0, "", 0),
      SD("Cupra", "Raval", "Raval Endurance", "raval", "El", 3449, 1000, "Din Bil (Cupra, alla anläggningar)", "", "https://dinbil.se/cupra/erbjudanden/nya-cupra-raval-endurance", 10000, [495, 0], null, 0, null, 0, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Cupra", "Raval", "Raval Endurance 210 hk", "raval", "El", 3495, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/cupra/nya-cupra-raval", 10000, null, null, 0, null, 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Cupra", "Raval", "Raval Endurance", "raval", "El", 3495, 1000, "Frontbilar", "", "https://frontbilar.se/erbjudanden/cupra-raval-endurance", 10000, null, null, 0, null, 0, "Ort: Göteborg", 0),
      SD("Cupra", "Raval", "Raval Endurance 210 hk Börjessons Edition", "raval", "El", 4084, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/cupra/nya-cupra-raval", 10000, null, null, 0, null, 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Cupra", "Raval", "Raval Plus 135 hk", "raval", "El", 3195, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/cupra/nya-cupra-raval", 10000, null, null, 0, null, 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Cupra", "Raval", "Raval Plus", "raval", "El", 3249, 1000, "Din Bil (Cupra, alla anläggningar)", "", "https://dinbil.se/cupra/erbjudanden/nya-cupra-raval", 10000, [495, 0], null, 0, null, 0, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Cupra", "Raval", "Raval Plus", "raval", "El", 3295, 1000, "Frontbilar", "", "https://frontbilar.se/erbjudanden/cupra-raval-plus", 10000, null, null, 0, null, 0, "Ort: Göteborg", 0),
      SD("Cupra", "Raval", "Raval VZ 225 hk", "raval", "El", 4395, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/cupra/nya-cupra-raval", 10000, null, null, 0, null, 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Cupra", "Tavascan", "Tavascan Endurance", "tavascan", "El", 4079, 1000, "Toveks Bil Stora Höga", "", "https://toveksbil.se/bilar/cupra-tavascan-endurance-xxw95x", 15000, null, null, 0, null, 1, "Ort: Stora Höga", 0),
      SD("Cupra", "Tavascan", "Tavascan Endurance", "tavascan", "El", 4079, 0, "Toveks Bil Stora Höga", "", "https://toveksbil.se/bilar/cupra-tavascan-endurance-uag66h", 15000, null, null, 0, null, 1, "Ort: Stora Höga", 0),
      SD("Cupra", "Tavascan", "Tavascan Drive 2WD", "tavascan", "El", 4231, 1000, "Toveks Bil", "", "https://toveksbil.se/kampanjer/cupra-tavascan", 10000, null, null, 0, null, 0, "", 0),
      SD("Cupra", "Tavascan", "Tavascan 286 hk 2WD Swedish Edition", "tavascan", "El", 4595, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/cupra/cupra-tavascan", 10000, null, null, 0, null, 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Cupra", "Tavascan", "Tavascan 2WD - Swedish Edition", "tavascan", "El", 4695, 1000, "Frontbilar", "", "https://www.frontbilar.se/erbjudanden/cupra-tavascan", 10000, null, null, 0, null, 0, "Ort: Göteborg", 0),
      SD("Cupra", "Tavascan", "Tavascan", "tavascan", "El", 4695, 1000, "Lecab Bil", "", "https://lecab.se/erbjudande/cupra-tavascan-2-2/", 10000, null, null, 0, null, 0, "", 0),
      SD("Cupra", "Tavascan", "Tavascan", "tavascan", "El", 4695, 1000, "Bilcentrumgruppen", "", "https://bilcentrumgruppen.se/kampanjer/cupra-tavascan", 10000, null, null, 0, null, 0, "", 0),
      SD("Cupra", "Tavascan", "Tavascan DRIVE AWD VZ 77 KWH 250 K", "tavascan", "El", 6292, 1000, "Norrlands Bil", "", "https://www.norrlandsbil.se/personbilar/bilar-i-lager/#/GTY30J", 10000, null, {"1500": 424, "2000": 830}, 0, null, 1, "", 0),
      SD("Cupra", "Tavascan", "Tavascan 340 hk 4WD VZ", "tavascan", "El", 6495, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/cupra/cupra-tavascan", 10000, null, null, 0, null, 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Cupra", "Tavascan", "Tavascan VZ 4wd", "tavascan", "El", 6595, 1000, "Frontbilar", "", "https://www.frontbilar.se/erbjudanden/cupra-tavascan-vz-4wd", 10000, null, null, 0, null, 0, "Ort: Göteborg", 0),
      SD("Cupra", "Tavascan", "Tavascan VZ Drive 4WD", "tavascan", "El", 7445, 1000, "Toveks Bil", "", "https://toveksbil.se/kampanjer/cupra-tavascan", 10000, null, null, 0, null, 0, "", 0),
      SD("Cupra", "Tavascan", "Tavascan VZ Adrenaline 4WD", "tavascan", "El", 8545, 1000, "Toveks Bil", "", "https://toveksbil.se/kampanjer/cupra-tavascan", 10000, null, null, 0, null, 0, "", 0),
      SD("Cupra", "Tavascan", "Tavascan 77 kWh 286hk", "tavascan", "El", 4695, 1000, "Din Bil (Cupra, alla anläggningar)", "", "https://dinbil.se/cupra/erbjudanden/cupra-tavascan-77-kwh-286hk-2wd", 10000, [495, 0], null, 0, null, 0, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Cupra", "Tavascan", "Tavascan VZ 77 kWh 340hk Fyrhjulsdriven", "tavascan", "El", 4945, 1000, "Din Bil (Cupra, alla anläggningar)", "", "https://dinbil.se/cupra/erbjudanden/cupra-tavascan-vz", 10000, [495, 0], null, 0, null, 0, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Cupra", "Terramar", "Terramar 1.5 eTSI Cupra terramar tribe edition", "terramar", "Bensin", 2670, 1000, "Toveks Bil Skövde", "", "https://toveksbil.se/bilar/cupra-terramar-15-etsi-1b3df4", 15000, null, null, 0, null, 0, "Ort: Skövde", 0),
      SD("Cupra", "Terramar", "Terramar 1.5 eTSI 1,5 eTSI 150hk Tribe Edt", "terramar", "Bensin", 2679, 1000, "Toveks Bil Lidköping", "Lidköping", "https://toveksbil.se/bilar/cupra-terramar-15-etsi-4f8172", 15000, null, null, 0, null, 0, "", 0),
      SD("Cupra", "Terramar", "Terramar 1.5 eTSI Tribe Edition", "terramar", "Bensin", 2826, 0, "Toveks Bil Stora Höga", "", "https://toveksbil.se/bilar/cupra-terramar-15-etsi-7bf2c3", 10000, null, null, 0, null, 0, "Ort: Stora Höga", 0),
      SD("Cupra", "Terramar", "Terramar eTSI 150 DSG Tribe Edition", "terramar", "Hybrid", 2826, 1000, "Toveks Bil", "", "https://toveksbil.se/kampanjer/cupra-terramar", 10000, null, null, 0, null, 0, "", 0),
      SD("Cupra", "Terramar", "Terramar 1.5 eTSI150hk", "terramar", "Bensin", 3195, 1000, "Frontbilar", "", "https://www.frontbilar.se/erbjudanden/cupra-terramar-1-5-etsi150hk", 10000, null, null, 0, null, 0, "Ort: Göteborg", 0),
      SD("Cupra", "Terramar", "Terramar 1.5 eTSI Tribe Edition", "terramar", "Bensin", 3195, 1000, "Bilcentrumgruppen Hässleholm", "Hässleholm", "https://bilcentrumgruppen.se/sok/01a16d8e-f49e-73bd-a2e1-98689e4bcfa3", 10000, null, null, 0, null, 1, "", 0),
      SD("Cupra", "Terramar", "Terramar 1.5 eTSI Tribe Edition", "terramar", "Bensin", 3195, 1000, "Bilcentrumgruppen Kristianstad", "Kristianstad", "https://bilcentrumgruppen.se/sok/01a16337-08d9-7c4e-97df-51e5dc982a3c", 10000, null, null, 0, null, 1, "", 0),
      SD("Cupra", "Terramar", "Terramar eTSI 150 DSG", "terramar", "Hybrid", 3295, 1000, "Toveks Bil", "", "https://toveksbil.se/kampanjer/cupra-terramar", 10000, null, null, 0, null, 0, "", 0),
      SD("Cupra", "Terramar", "Terramar eTSI 150 hk DSG", "terramar", "Bensin", 3395, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/cupra/cupra-terramar", 10000, null, null, 0, null, 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Cupra", "Terramar", "Terramar Terramar 150hk 1.5 eTSI med dragkrok, backkamera, adaptiv far", "terramar", "Bensin", 3820, 1000, "Toveks Bil Borås", "Borås", "https://toveksbil.se/bilar/cupra-terramar-tss51w", 10000, null, null, 0, null, 1, "", 0),
      SD("Cupra", "Terramar", "Terramar 1.5 eTSI med dragkrok & edge", "terramar", "Bensin", 3820, 1000, "Toveks Bil Borås", "Borås", "https://toveksbil.se/bilar/cupra-terramar-rcu03s", 10000, null, null, 0, null, 1, "", 0),
      SD("Cupra", "Terramar", "Terramar eHybrid 204 hk Ultimate Edition", "terramar", "Laddhybrid", 4595, 1000, "Toveks Bil", "", "https://toveksbil.se/kampanjer/cupra-terramar", 10000, null, null, 0, null, 0, "", 0),
      SD("Cupra", "Terramar", "Terramar 2.0 VZ TSI 265hk 4drive", "terramar", "Bensin", 4995, 1000, "Frontbilar", "", "https://www.frontbilar.se/erbjudanden/cupra-terramar-2-0-vz-tsi-265hk-4drive", 10000, null, null, 0, null, 0, "Ort: Göteborg", 0),
      SD("Cupra", "Terramar", "Terramar TSI 204 hk DSG 4DRIVE Swedish Edition", "terramar", "Bensin", 5195, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/cupra/cupra-terramar", 10000, null, null, 0, null, 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Cupra", "Terramar", "Terramar 1.5 Plug-in hybrid 204hk", "terramar", "Laddhybrid", 5492, 1000, "Frontbilar", "", "https://www.frontbilar.se/erbjudanden/cupra-terramar-1-5-plug-in-hybrid-204hk", 10000, null, null, 0, null, 0, "Ort: Göteborg", 0),
      SD("Cupra", "Terramar", "Terramar 1.5 VZ Plug-in hybrid 272hk", "terramar", "Laddhybrid", 7395, 1000, "Frontbilar", "", "https://www.frontbilar.se/erbjudanden/cupra-terramar-1-5-vz-plug-in-hybrid-272hk", 10000, null, null, 0, null, 0, "Ort: Göteborg", 0),
      SD("Cupra", "Terramar", "Terramar Automatisk mildhybrid 150 hk", "terramar", "Bensin", 3295, 1000, "Din Bil (Cupra, alla anläggningar)", "", "https://dinbil.se/cupra/erbjudanden/cupra-terramar", 10000, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Cupra", "Terramar", "Terramar Automatisk plug-in hybrid 204 hk - Ultimate Edition", "terramar", "Laddhybrid", 4995, 1000, "Din Bil (Cupra, alla anläggningar)", "", "https://dinbil.se/cupra/erbjudanden/cupra-terramar-plug-in-hybrid-204-hk", 10000, [495, 0], null, 0, null, 0, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Cupra", "Terramar", "Terramar e-Hybrid 204 hk DSG Swedish Edition", "terramar", "Laddhybrid", 6395, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/cupra/cupra-terramar-ehybrid", 10000, null, null, 0, null, 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Dacia", "Bigster", "Bigster extreme hybrid 155", null, "Hybrid", 5390, 1000, "Dacia (nationellt pris)", "", "https://www.dacia.se/kopa/privatleasing", 0, [995, 59], null, 0, "2027-01-04", 0, "", 1),
      SD("Dacia", "Bigster", "Bigster Hybrid 155", null, "Hybrid", 5390, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260724/pc-fv-dacia-bigster-0", 0, [995, 59], null, 0, "2026-12-31", 0, "", 0),
      SD("Dacia", "Bigster", "Bigster EXTREME HYBRID 155", null, "Hybrid", 5390, 1000, "RN Automotive Hisings Kärra", "Hisings Kärra", "https://rnautomotive.se/bilar/247345/pc-nc-dacia-bigster-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Dacia", "Bigster", "Bigster Extreme", null, "Bensin", 5390, 1000, "RN Automotive Haninge", "Haninge", "https://rnautomotive.se/bilar/206721/pc-nc-dacia-bigster-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Dacia", "Bigster", "Bigster Extreme 155 *1-ÅRS JUBILEUM", null, "Hybrid", 5390, 1000, "RN Automotive Spånga", "", "https://rnautomotive.se/bilar/208188/pc-nc-dacia-bigster-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "Ort: Spånga", 0),
      SD("Dacia", "Bigster", "Bigster extreme hybrid 150 4x4", null, "Hybrid", 5690, 1000, "Dacia (nationellt pris)", "", "https://www.dacia.se/kopa/privatleasing", 0, [995, 59], null, 0, "2027-01-04", 0, "", 1),
      SD("Dacia", "Bigster", "Bigster Extreme 4X4", null, "Hybrid", 5690, 1000, "RN Automotive Spånga", "", "https://rnautomotive.se/bilar/229089/pc-nc-dacia-bigster-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "Ort: Spånga", 0),
      SD("Dacia", "Bigster", "Bigster Extreme 4X4", null, "Hybrid", 5690, 1000, "RN Automotive Spånga", "", "https://rnautomotive.se/bilar/229108/pc-nc-dacia-bigster-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "Ort: Spånga", 0),
      SD("Dacia", "Bigster", "BIGSTER EXTREME HYBRID 150 4X4", null, "Hybrid", 5690, 1000, "RN Automotive Mölndal", "Mölndal", "https://rnautomotive.se/bilar/248165/pc-nc-dacia-bigster-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Dacia", "Bigster", "Bigster Extreme", null, "Hybrid", 5690, 1000, "RN Automotive Haninge", "Haninge", "https://rnautomotive.se/bilar/229400/pc-nc-dacia-bigster-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Dacia", "Bigster", "BIGSTER EXTREME HYBRID 155", null, "Hybrid", 5693, 1000, "RN Automotive Hisings Kärra", "Hisings Kärra", "https://rnautomotive.se/bilar/253680/pc-nc-dacia-bigster-2027", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Dacia", "Duster", "Duster EXTREME *1-ÅRS JUBILEUM", null, "Hybrid", 2990, 1000, "RN Automotive Haninge", "Haninge", "https://rnautomotive.se/bilar/207617/pc-nc-dacia-duster-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Dacia", "Duster", "Duster Expression", null, "Bensin", 3090, 1000, "RN Automotive Mölndal", "Mölndal", "https://rnautomotive.se/bilar/218328/pc-nc-dacia-duster-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Dacia", "Duster", "Duster 1-ÅRS JUBILEUM", null, "Hybrid", 3090, 1000, "RN Automotive Spånga", "", "https://rnautomotive.se/bilar/239986/pc-nc-dacia-duster-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "Ort: Spånga", 0),
      SD("Dacia", "Duster", "Duster Expression", null, "Bensin", 3090, 1000, "RN Automotive Haninge", "Haninge", "https://rnautomotive.se/bilar/216478/pc-nc-dacia-duster-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Dacia", "Duster", "DUSTER EXPRESSION HYBRID 150 4X4 * 1-ÅRS JUBILEUM", null, "Hybrid", 3190, 1000, "RN Automotive Eskilstuna", "Eskilstuna", "https://rnautomotive.se/bilar/239958/pc-nc-dacia-duster-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Dacia", "Duster", "Duster EXPRESSION HYBRID 150 4X4 *1-ÅRS JUBILEUM", null, "Hybrid", 3190, 1000, "RN Automotive Hisings Kärra", "Hisings Kärra", "https://rnautomotive.se/bilar/240089/pc-nc-dacia-duster-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Dacia", "Duster", "Duster 1-ÅRS JUBILEUM", null, "Hybrid", 3190, 1000, "RN Automotive Spånga", "", "https://rnautomotive.se/bilar/241747/pc-nc-dacia-duster-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "Ort: Spånga", 0),
      SD("Dacia", "Duster", "Duster Expression", null, "Bensin", 3190, 1000, "RN Automotive Mölndal", "Mölndal", "https://rnautomotive.se/bilar/248424/pc-nc-dacia-duster-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Dacia", "Duster", "Duster HYBRID 155 SUPER", null, "Hybrid", 3190, 1000, "RN Automotive Mölndal", "Mölndal", "https://rnautomotive.se/bilar/248405/pc-nc-dacia-duster-2025", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Dacia", "Duster", "Duster Hybrid 155 4x2 Hybrid 155 Expression", null, "Hybrid", 3190, 0, "Rolf Ericson Bil Ludvika", "Ludvika", "https://rebil.se/bilsok/708c9bec-84a0-4fd2-881d-11d5abce1004", -1, null, null, 0, null, 1, "", 0),
      SD("Dacia", "Duster", "DUSTER EXTREME HYBRID 155 MY26", null, "Hybrid", 3290, 1000, "RN Automotive Mölndal", "Mölndal", "https://rnautomotive.se/bilar/207443/pc-nc-dacia-duster-2025", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Dacia", "Duster", "Duster EXTREME HYBRID 155 *1-ÅRS JUBILEUM", null, "Hybrid", 3290, 1000, "RN Automotive Hisings Kärra", "Hisings Kärra", "https://rnautomotive.se/bilar/235359/pc-nc-dacia-duster-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Dacia", "Duster", "Duster Expression", null, "Hybrid", 3290, 1000, "RN Automotive Haninge", "Haninge", "https://rnautomotive.se/bilar/229396/pc-nc-dacia-duster-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Dacia", "Duster", "Duster expression hybrid 155", null, "Hybrid", 3390, 1000, "Dacia (nationellt pris)", "", "https://www.dacia.se/kopa/privatleasing", 0, [995, 59], null, 0, "2027-01-04", 0, "", 1),
      SD("Dacia", "Duster", "Duster expression hybrid 150 4x4", null, "Hybrid", 3390, 1000, "Dacia (nationellt pris)", "", "https://www.dacia.se/kopa/privatleasing", 0, [995, 59], null, 0, "2027-01-04", 0, "", 1),
      SD("Dacia", "Duster", "Duster Hybrid 155", null, "Hybrid", 3390, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260722/pc-fv-dacia-duster-0", 0, [995, 60], null, 0, "2027-01-09", 0, "", 0),
      SD("Dacia", "Duster", "DUSTER EXTREME HYBRID 155 MY26", null, "Hybrid", 3390, 1000, "RN Automotive Mölndal", "Mölndal", "https://rnautomotive.se/bilar/248406/pc-nc-dacia-duster-2025", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Dacia", "Duster", "Duster Expression", null, "Bensin", 3390, 1000, "RN Automotive Spånga", "", "https://rnautomotive.se/bilar/229106/pc-nc-dacia-duster-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "Ort: Spånga", 0),
      SD("Dacia", "Duster", "Duster Expression", null, "Hybrid", 3390, 1000, "RN Automotive Haninge", "Haninge", "https://rnautomotive.se/bilar/259519/pc-nc-dacia-duster-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Dacia", "Duster", "Duster Expression", null, "Hybrid", 3390, 1000, "RN Automotive Spånga", "", "https://rnautomotive.se/bilar/229096/pc-nc-dacia-duster-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "Ort: Spånga", 0),
      SD("Dacia", "Duster", "DUSTER EXPRESSION HYBRID 150 4X4", null, "Hybrid", 3390, 1000, "RN Automotive Mölndal", "Mölndal", "https://rnautomotive.se/bilar/243106/pc-nc-dacia-duster-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Dacia", "Duster", "Duster Expression", null, "Hybrid", 3390, 1000, "RN Automotive Haninge", "Haninge", "https://rnautomotive.se/bilar/229389/pc-nc-dacia-duster-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Dacia", "Duster", "Duster EXPRESSION", null, "Hybrid", 3390, 1000, "RN Automotive Haninge", "Haninge", "https://rnautomotive.se/bilar/245305/pc-nc-dacia-duster-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Dacia", "Duster", "Duster Expression", null, "Hybrid", 3390, 1000, "RN Automotive Spånga", "", "https://rnautomotive.se/bilar/243352/pc-nc-dacia-duster-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "Ort: Spånga", 0),
      SD("Dacia", "Duster", "Duster Expression", null, "Bensin", 3390, 1000, "RN Automotive Spånga", "", "https://rnautomotive.se/bilar/209266/pc-nc-dacia-duster-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "Ort: Spånga", 0),
      SD("Dacia", "Duster", "Duster Hybrid 155 Hybrid 155 hk expression Automat", null, "Hybrid", 3390, 1000, "Brandt Bil Lidköping", "Lidköping", "https://www.brandtbil.se/bilar-i-lager/dacia/duster/mzh49m-dacia-duster-hybrid-155/", -1, null, null, 0, null, 1, "", 0),
      SD("Dacia", "Duster", "Duster EXTREME HYBRID 150 4X4", null, "Hybrid", 3590, 1000, "RN Automotive Hisings Kärra", "Hisings Kärra", "https://rnautomotive.se/bilar/253676/pc-nc-dacia-duster-2027", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Dacia", "Duster", "Duster EXTREME", null, "Hybrid", 3590, 1000, "RN Automotive Spånga", "", "https://rnautomotive.se/bilar/229100/pc-nc-dacia-duster-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "Ort: Spånga", 0),
      SD("Dacia", "Duster", "Duster EXTREME", null, "Hybrid", 3590, 1000, "RN Automotive Haninge", "Haninge", "https://rnautomotive.se/bilar/229398/pc-nc-dacia-duster-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Dacia", "Duster", "Duster Extreme 4X4", null, "Hybrid", 3590, 1000, "RN Automotive Spånga", "", "https://rnautomotive.se/bilar/238610/pc-nc-dacia-duster-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "Ort: Spånga", 0),
      SD("Dacia", "Duster", "Duster Extreme", null, "Bensin", 3590, 1000, "RN Automotive Spånga", "", "https://rnautomotive.se/bilar/239462/pc-nc-dacia-duster-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "Ort: Spånga", 0),
      SD("Dacia", "Duster", "Duster Extreme", null, "Hybrid", 3590, 1000, "RN Automotive Spånga", "", "https://rnautomotive.se/bilar/229855/pc-nc-dacia-duster-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "Ort: Spånga", 0),
      SD("Dacia", "Duster", "Duster hybrid-G 150 4x4 III 4x4 hybrid 150 extreme", null, "Hybrid", 3766, 0, "Rolf Ericson Bil Ludvika", "Ludvika", "https://rebil.se/bilsok/a49423f5-5730-5d04-bcb8-3f4e78845a78", -1, null, null, 0, null, 1, "", 0),
      SD("Dacia", "Jogger", "Jogger EXTREME TCE 110 7-SITS", null, "Bensin", 2790, 1200, "RN Automotive Mölndal", "Mölndal", "https://rnautomotive.se/bilar/248422/pc-nc-dacia-jogger-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Dacia", "Jogger", "Jogger EXTREME TCE 110 7-SITS *1-ÅRS JUBILEUM", null, "Bensin", 2790, 1000, "RN Automotive Hisings Kärra", "Hisings Kärra", "https://rnautomotive.se/bilar/222659/pc-nc-dacia-jogger-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Dacia", "Jogger", "Jogger extreme TCe 110 7 sits", null, "Bensin", 2990, 1000, "Dacia (nationellt pris)", "", "https://www.dacia.se/kopa/privatleasing", 0, [995, 59], null, 0, "2027-01-04", 0, "", 1),
      SD("Dacia", "Jogger", "Jogger extreme TCe 110", null, "Bensin", 2990, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260721/pc-fv-dacia-jogger-0", 0, [995, 60], null, 0, "2027-01-09", 0, "", 0),
      SD("Dacia", "Jogger", "Jogger Extreme", null, "Bensin", 2990, 1000, "RN Automotive Spånga", "", "https://rnautomotive.se/bilar/222629/pc-nc-dacia-jogger-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "Ort: Spånga", 0),
      SD("Dacia", "Jogger", "Jogger Extreme", null, "Bensin", 2990, 1000, "RN Automotive Spånga", "", "https://rnautomotive.se/bilar/247510/pc-nc-dacia-jogger-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "Ort: Spånga", 0),
      SD("Dacia", "Jogger", "Jogger Extreme", null, "Bensin", 2990, 1000, "RN Automotive Haninge", "Haninge", "https://rnautomotive.se/bilar/214352/pc-nc-dacia-jogger-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Dacia", "Jogger", "Jogger Extreme", null, "Bensin", 2990, 1000, "RN Automotive Haninge", "Haninge", "https://rnautomotive.se/bilar/259523/pc-nc-dacia-jogger-2027", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Dacia", "Jogger", "Jogger 7-sätes TCe 110 extreme 7 platser", null, "Bensin", 2990, 1000, "Skobes Bil Nyköping", "Nyköping", "https://www.skobes.se/fordon/nykoping/87622778-14d1-423e-98cf-41a334ecbe3b/dacia-jogger-tce-110-extreme-7-platser-privatleasing-fran-2990-man/", -1, null, null, 0, null, 1, "", 0),
      SD("Dacia", "Sandero", "Sandero ESSENTIAL TCE 100", "sandero", "Bensin", 1890, 1000, "RN Automotive Mölndal", "Mölndal", "https://rnautomotive.se/bilar/246187/pc-nc-dacia-sandero-2027", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Dacia", "Sandero", "Sandero Essential TCE 100 *1-ÅRS JUBILEUM", "sandero", "Bensin", 1890, 1000, "RN Automotive Spånga", "", "https://rnautomotive.se/bilar/246189/pc-nc-dacia-sandero-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "Ort: Spånga", 0),
      SD("Dacia", "Sandero", "Sandero ESSENTIAL TCE 100 *1-ÅRS JUBILEUM", "sandero", "Bensin", 1890, 1000, "RN Automotive Hisings Kärra", "Hisings Kärra", "https://rnautomotive.se/bilar/247369/pc-nc-dacia-sandero-2027", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Dacia", "Sandero", "Sandero ESSENTIAL TCE 100 *1-ÅRS JUBILEUM", "sandero", "Bensin", 1890, 1000, "RN Automotive Hisings Kärra", "Hisings Kärra", "https://rnautomotive.se/bilar/234954/pc-nc-dacia-sandero-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Dacia", "Sandero", "Sandero ESSENTIAL TCE *1-ÅRS JUBILEUM", "sandero", "Bensin", 1890, 1000, "RN Automotive Haninge", "Haninge", "https://rnautomotive.se/bilar/246193/pc-nc-dacia-sandero-2027", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Dacia", "Sandero", "Sandero essential TCe 100", "sandero", "Bensin", 1990, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260745/pc-fv-dacia-sandero-0", 0, [995, 60], null, 0, "2027-01-09", 0, "", 0),
      SD("Dacia", "Sandero", "Sandero Essential", "sandero", "Bensin", 1990, 1000, "RN Automotive Spånga", "", "https://rnautomotive.se/bilar/219871/pc-nc-dacia-sandero-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "Ort: Spånga", 0),
      SD("Dacia", "Sandero", "Sandero ESSENTIAL TCE 100", "sandero", "Bensin", 1990, 1000, "RN Automotive Mölndal", "Mölndal", "https://rnautomotive.se/bilar/247344/pc-nc-dacia-sandero-2027", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Dacia", "Sandero", "Sandero Essential", "sandero", "Bensin", 1990, 1000, "RN Automotive Haninge", "Haninge", "https://rnautomotive.se/bilar/222385/pc-nc-dacia-sandero-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Dacia", "Sandero", "Sandero", "sandero", "Bensin", 1990, 1000, "RN Automotive Haninge", "Haninge", "https://rnautomotive.se/bilar/222394/pc-nc-dacia-sandero-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Dacia", "Sandero", "Sandero Stepway", "sandero", "Bensin", 2290, 1000, "RN Automotive Haninge", "Haninge", "https://rnautomotive.se/bilar/222405/pc-nc-dacia-sandero-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Dacia", "Sandero", "Sandero expression Hybrid 155", "sandero", "Hybrid", 2790, 1000, "Dacia (nationellt pris)", "", "https://www.dacia.se/kopa/privatleasing", 0, [995, 59], null, 0, "2027-01-04", 0, "", 1),
      SD("Dacia", "Sandero", "Sandero Hybrid 155 hk Expression Automat", "sandero", "Hybrid", 2790, 1000, "Brandt Bil Lidköping", "Lidköping", "https://www.brandtbil.se/bilar-i-lager/dacia/sandero/kxn27f-dacia-sandero/", -1, null, null, 0, null, 1, "", 0),
      SD("Dacia", "Sandero", "Sandero EXTREME TCE 110", "sandero", "Bensin", 2090, 1000, "RN Automotive Mölndal", "Mölndal", "https://rnautomotive.se/bilar/235876/pc-nc-dacia-sandero-stepway-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Dacia", "Sandero", "SANDERO STEPWAY EXTREME TCE 110", "sandero", "Bensin", 2090, 1000, "RN Automotive Mölndal", "Mölndal", "https://rnautomotive.se/bilar/240096/pc-nc-dacia-sandero-stepway-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Dacia", "Sandero", "Sandero Extreme", "sandero", "Bensin", 2090, 1000, "RN Automotive Haninge", "Haninge", "https://rnautomotive.se/bilar/236805/pc-nc-dacia-sandero-stepway-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Dacia", "Sandero", "Sandero Stepway", "sandero", "Bensin", 2190, 1000, "RN Automotive Spånga", "", "https://rnautomotive.se/bilar/238460/pc-nc-dacia-sandero-stepway-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "Ort: Spånga", 0),
      SD("Dacia", "Sandero", "SANDERO STEPWAY EXTREME TCE 203", "sandero", "Bensin", 2190, 1000, "RN Automotive Mölndal", "Mölndal", "https://rnautomotive.se/bilar/248133/pc-nc-dacia-sandero-stepway-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Dacia", "Sandero", "Sandero Stepway extreme TCe 110", "sandero", "Bensin", 2290, 1000, "Dacia (nationellt pris)", "", "https://www.dacia.se/kopa/privatleasing", 0, [995, 59], null, 0, "2027-01-04", 0, "", 1),
      SD("Dacia", "Sandero", "Sandero extreme TCe 110", "sandero", "Bensin", 2290, 1500, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260710/pc-fv-dacia-sandero-stepway-0", 0, [995, 59], null, 0, "2026-12-31", 0, "", 0),
      SD("Dacia", "Sandero", "Sandero Stepway Extreme", "sandero", "Bensin", 2290, 1000, "RN Automotive Spånga", "", "https://rnautomotive.se/bilar/249423/pc-nc-dacia-sandero-stepway-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "Ort: Spånga", 0),
      SD("Dacia", "Sandero", "Sandero Stepway", "sandero", "Bensin", 2290, 1000, "RN Automotive Spånga", "", "https://rnautomotive.se/bilar/220118/pc-nc-dacia-sandero-stepway-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "Ort: Spånga", 0),
      SD("Dacia", "Sandero", "Sandero Stepway extreme Hybrid 155", "sandero", "Hybrid", 2990, 1000, "Dacia (nationellt pris)", "", "https://www.dacia.se/kopa/privatleasing", 0, [995, 59], null, 0, "2027-01-04", 0, "", 1),
      SD("Dacia", "Sandero", "Sandero Stepway", "sandero", "Hybrid", 2990, 1000, "RN Automotive Spånga", "", "https://rnautomotive.se/bilar/256744/pc-nc-dacia-sandero-stepway-2027", 0, [995, 59], null, 0, "2026-12-31", 1, "Ort: Spånga", 0),
      SD("Dacia", "Striker", "Striker expression hybrid 155", null, "Hybrid", 3990, 1000, "Dacia (nationellt pris)", "", "https://www.dacia.se/kopa/privatleasing", 0, [995, 59], null, 0, "2027-01-04", 0, "", 1),
      SD("Dacia", "Striker", "Striker Journey", null, "Hybrid", 3990, 1000, "RN Automotive Haninge", "Haninge", "https://rnautomotive.se/bilar/265491/pc-nc-dacia-striker-2027", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Dacia", "Striker", "Striker Expression hybrid 155hk", null, "Hybrid", 3990, 1000, "RN Automotive Spånga", "", "https://rnautomotive.se/bilar/265418/pc-nc-dacia-striker-2027", 0, [995, 59], null, 0, "2026-12-31", 1, "Ort: Spånga", 0),
      SD("Dacia", "Striker", "Striker Expression hybrid 155hk *ÖPPEN FÖR BESTÄLLNING", null, "Hybrid", 3990, 1000, "RN Automotive Eskilstuna", "Eskilstuna", "https://rnautomotive.se/bilar/265495/pc-nc-dacia-striker-2027", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Dacia", "Striker", "Striker extreme hybrid 150 4x4", null, "Hybrid", 4490, 1000, "Dacia (nationellt pris)", "", "https://www.dacia.se/kopa/privatleasing", 0, [995, 59], null, 0, "2027-01-04", 0, "", 1),
      SD("Dacia", "Striker", "Striker Journey", null, "Hybrid", 4490, 1000, "RN Automotive Spånga", "", "https://rnautomotive.se/bilar/257077/pc-nc-dacia-striker-2027", 0, [995, 59], null, 0, "2026-12-31", 1, "Ort: Spånga", 0),
      SD("DS", "7", "7 Diesel", null, "Diesel", 2799, 1000, "Bråviken Bil", "Norrköping", "https://bravikenbil.se/kampanjer/", -1, null, null, 0, null, 0, "Obligatorisk försäkring 395 kr/mån tillkommer", 0),
      SD("DS", "7", "7 DS 7 Crossback Pallas 130hk Aut", null, "Diesel", 2799, 1000, "J BIL", "", "https://www.jbil.se/bilar/ids005/", -1, null, null, 0, null, 0, "Finns hos: Frölunda, Haninge, Lund, Sätra, Tagene, Täby, Vällingby, Väsby", 0),
      SD("DS", "7", "7 Pallas BlueHDi", null, "Diesel", 2799, 1000, "J BIL", "", "https://www.jbil.se/bilar/pl36-ds7-pallas-bluehdi/", -1, null, null, 395, null, 0, "Ort: Alla anläggningar", 0),
      SD("Ford", "Capri", "Capri Premium Edition AWD", null, "El", 6195, 1000, "Ford (nationellt pris)", "", "https://www.ford.se/erbjudanden/privatperson", -1, null, null, 0, "2026-12-30", 0, "", 1),
      SD("Ford", "Capri", "Capri Premium Edition RWD Long Range", null, "El", 6195, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260701/pc-fv-ford-capri-0", -1, [995, 60], null, 0, "2026-12-31", 0, "", 0),
      SD("Ford", "Capri", "Capri Premium Edition AWD", null, "El", 6195, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260700/pc-fv-ford-capri-0", -1, [995, 60], null, 0, "2026-12-31", 0, "", 0),
      SD("Ford", "Capri", "Capri Premium Edition", null, "El", 6195, 1000, "Brandt Bil", "", "https://www.brandtbil.se/kampanjer/ford/privatleasa-ford-capri-premium-edition/", -1, null, null, 0, null, 0, "Obligatorisk försäkring ingår inte", 0),
      SD("Ford", "Capri", "Capri EV Extended Range AWD Premium Business Edition AWD 77 kWh", null, "El", 7603, 1000, "Brandt Bil Falköping", "", "https://www.brandtbil.se/bilar-i-lager/ford/capri-ev/jca17g-ford-capri-ev-extended-range-awd/", -1, null, null, 0, null, 1, "Ort: Falköping", 0),
      SD("Ford", "Explorer", "Explorer Premium Edition RWD", null, "El", 5395, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260696/pc-fv-ford-explorer-0", -1, [995, 60], null, 0, "2026-12-31", 0, "", 0),
      SD("Ford", "Explorer", "Explorer Premium Edition AWD", null, "El", 5595, 1000, "Ford (nationellt pris)", "", "https://www.ford.se/erbjudanden/privatperson", -1, null, null, 0, "2026-12-30", 0, "", 1),
      SD("Ford", "Explorer", "Explorer Premium Edition AWD", null, "El", 5595, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260695/pc-fv-ford-explorer-0", -1, [995, 60], null, 0, "2026-12-31", 0, "", 0),
      SD("Ford", "Explorer", "Explorer Premium Edition AWD", null, "El", 5595, 1000, "Brandt Bil", "", "https://www.brandtbil.se/kampanjer/ford/privatleasa-ford-explorer/", -1, null, null, 0, null, 0, "Obligatorisk försäkring ingår inte", 0),
      SD("Ford", "Explorer", "Explorer EV Extended Range RWD Explorer RWD Long Range (79 kWh) Nordic", null, "El", 4995, 1000, "Brandt Bil Lidköping", "Lidköping", "https://www.brandtbil.se/bilar-i-lager/ford/explorer-ev/ufr06z-ford-explorer-ev-extended-range-rwd/", -1, null, null, 0, null, 1, "", 0),
      SD("Ford", "Kuga", "Kuga PHEV Black Edition", null, "Laddhybrid", 4795, 1000, "Ford (nationellt pris)", "", "https://www.ford.se/erbjudanden/privatperson", -1, null, null, 0, "2026-12-31", 0, "", 1),
      SD("Ford", "Kuga", "Kuga ST-Line X Black Edition Elhybrid", null, "Hybrid", 4795, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260633/pc-fv-ford-kuga-0", -1, [995, 60], null, 0, "2026-12-31", 0, "", 0),
      SD("Ford", "Kuga", "Kuga ST-Line X Black Edition PHEV", null, "Laddhybrid", 4795, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260632/pc-fv-ford-kuga-0", -1, [995, 60], null, 0, "2026-12-31", 0, "", 0),
      SD("Ford", "Kuga", "Kuga Plug-In Hybrid Kuga ST-Line X 2,5 Plug-in Hybrid FWD 243Hk Black", null, "Laddhybrid", 4795, 1000, "Brandt Bil Uddevalla", "Uddevalla", "https://www.brandtbil.se/bilar-i-lager/ford/kuga/otm24u-ford-kuga-plug-in-hybrid/", -1, null, null, 0, null, 1, "", 0),
      SD("Ford", "Kuga", "Kuga ST-Line X Plug-In Hybrid FWD Black Edition", null, "Laddhybrid", 4995, 1000, "Brandt Bil Stenungsund", "", "https://www.brandtbil.se/bilar-i-lager/ford/kuga/ford-kuga-st-line-x-plug-in-hybrid-fwd/", -1, null, null, 0, null, 1, "Ort: Stenungsund", 0),
      SD("Ford", "Kuga", "Kuga Hybrid AWD ST-Line X Black Edition", null, "Bensin", 4995, 1000, "Brandt Bil Stenungsund", "", "https://www.brandtbil.se/bilar-i-lager/ford/kuga/ford-kuga-hybrid-awd/", -1, null, null, 0, null, 1, "Ort: Stenungsund", 0),
      SD("Ford", "Kuga", "Kuga ST-Line X Plug-In Hybrid FWD", null, "Laddhybrid", 4995, 1000, "Brandt Bil Mariestad", "", "https://www.brandtbil.se/bilar-i-lager/ford/kuga/ford-kuga-st-line-x-plug-in-hybrid-fwd-2/", -1, null, null, 0, null, 1, "Ort: Mariestad", 0),
      SD("Ford", "Kuga", "Kuga Plug-In Hybrid", null, "Laddhybrid", 6270, 1000, "Brandt Bil Mariestad", "", "https://www.brandtbil.se/bilar-i-lager/ford/kuga/sry95f-ford-kuga-plug-in-hybrid/", -1, null, null, 0, null, 1, "Ort: Mariestad", 0),
      SD("Ford", "Puma", "Puma Gen-E", null, "El", 3495, 1000, "Brandt Bil", "", "https://www.brandtbil.se/kampanjer/ford/ford-puma-gen-e/", -1, null, null, 0, null, 0, "Obligatorisk försäkring ingår inte", 0),
      SD("Ford", "Puma Gen-E", "Puma Gen-E Premium 44kWh", null, "El", 3995, 1000, "Brandt Bil Stenungsund", "", "https://www.brandtbil.se/bilar-i-lager/ford/puma-gen-e/ford-puma-gen-e/", -1, null, null, 0, null, 1, "Ort: Stenungsund", 0),
      SD("Ford", "Puma Gen-E", "Puma Gen-E", null, "El", 3995, 1000, "Brandt Bil Mariestad", "", "https://www.brandtbil.se/bilar-i-lager/ford/puma-gen-e/ford-puma-gen-e-2/", -1, null, null, 0, null, 1, "Ort: Mariestad", 0),
      SD("Honda", "Civic", "Civic Hybrid e:HEV Elegance", null, "Hybrid", 4995, 1000, "RA Motor", "", "https://ramotor.se/kampanjer/honda-kampanj/", -1, [995, 59], null, 0, "2026-12-31", 0, "Finns hos: Uppsala/Knivsta/Kungsängen/Haninge", 0),
      SD("Honda", "HR-V", "HR-V e:HEV Elegance", null, "Hybrid", 2995, 1000, "RA Motor", "", "https://ramotor.se/kampanjer/honda-kampanj/", -1, [995, 59], null, 0, "2026-12-31", 0, "Finns hos: Uppsala/Knivsta/Kungsängen/Haninge", 0),
      SD("Honda", "Jazz", "Jazz Hybrid e:HEV Elegance", null, "Hybrid", 3310, 1000, "RA Motor", "", "https://ramotor.se/kampanjer/honda-kampanj/", -1, [995, 59], null, 0, "2026-12-31", 0, "Finns hos: Uppsala/Knivsta/Kungsängen/Haninge", 0),
      SD("Honda", "ZR-V", "Z-RV e:HEV Elegance", null, "Hybrid", 4595, 1000, "RA Motor", "", "https://ramotor.se/kampanjer/honda-kampanj/", -1, [995, 59], null, 0, "2026-12-31", 0, "Finns hos: Uppsala/Knivsta/Kungsängen/Haninge", 0),
      SD("Hyundai", "Bayon", "BAYON 1.0 T-GDi MT Essential", "bayon", "Bensin", 2895, 1000, "RA Motor", "", "https://ramotor.se/kampanjer/hyundai-kampanj-12-kundrabatt-och-5-95-ranta/", 0, [995, 59], null, 0, "2026-12-31", 0, "Finns hos: Uppsala/Knivsta/Kungsängen/Haninge", 0),
      SD("Hyundai", "Bayon", "Bayon 1.0 Aut Essential 20 års jubileum 2", "bayon", "Bensin", 2590, 0, "Hyundai Center Malmö (MMC)", "Malmö", "https://www.mmcmalmo.se/begagnadebilar/19602202-hyundai-bayon-1-0-aut-essential-20-ars-jubileum-2-590-privatleasing/", -1, null, null, 0, null, 1, "", 0),
      SD("Hyundai", "Bayon", "Bayon 1.0 T-GDI Essential", "bayon", "Bensin", 2695, 1000, "Svema Bil", "Karlstad", "https://www.svemabil.se/privatleasing.html", 0, null, null, 0, null, 0, "", 0),
      SD("Hyundai", "Bayon", "Bayon 1.0 T-GDi MT Essential", "bayon", "Bensin", 2695, 0, "Hyundai Center Malmö (MMC)", "Malmö", "https://www.mmcmalmo.se/begagnadebilar/19338706-hyundai-bayon-1-0-t-gdi-mt-essential/", -1, null, null, 0, null, 1, "", 0),
      SD("Hyundai", "Bayon", "Bayon Essential", "bayon", "Bensin", 2895, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260684/pc-fv-hyundai-bayon-0", -1, [995, 59], null, 0, "2027-01-09", 0, "", 0),
      SD("Hyundai", "Bayon", "Bayon Advanced", "bayon", "Bensin", 3195, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260685/pc-fv-hyundai-bayon-0", -1, [995, 59], null, 0, "2027-01-09", 0, "", 0),
      SD("Hyundai", "Bayon", "Bayon 1.0 T-GDI Advanced", "bayon", "Bensin", 3295, 1000, "Svema Bil", "Karlstad", "https://www.svemabil.se/privatleasing.html", 0, null, null, 0, null, 0, "", 0),
      SD("Hyundai", "i20", "i20 1.0 T-GDI Manuell, 90hk", "i20", "Bensin", 2595, 1000, "Karmauto", "", "https://karmauto.se/bilar/ny/hyundai/i20/PBN61N", -1, null, null, 0, null, 1, "", 0),
      SD("Hyundai", "IONIQ 3", "IONIQ 3 Standard Range Select", null, "El", 3395, 1000, "RA Motor", "", "https://ramotor.se/kampanjer/hyundai-kampanj-12-kundrabatt-och-5-95-ranta/", 0, [995, 60], null, 0, "2026-12-31", 0, "Finns hos: Uppsala/Knivsta/Kungsängen/Haninge", 0),
      SD("Hyundai", "IONIQ 3", "IONIQ 3 Select", null, "El", 3495, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260763/pc-fv-hyundai-ioniq-3-0", -1, [995, 59], null, 0, "2027-01-09", 0, "", 0),
      SD("Hyundai", "IONIQ 3", "IONIQ 3 Standard Range Select", null, "El", 3495, 1000, "Svema Bil", "Karlstad", "https://www.svemabil.se/privatleasing.html", 0, null, null, 0, null, 0, "", 0),
      SD("Hyundai", "IONIQ 3", "IONIQ 3", null, "El", 3495, 1000, "Bilpunkten Borås", "Borås", "https://bilpunkten.se/hyundai-kampanjer/privatleasa-nya-hyundai-ioniq-3-fran-3-495-kr/", 0, [995, 59], null, 0, "2026-12-31", 0, "", 0),
      SD("Hyundai", "IONIQ 3", "IONIQ 3", null, "El", 3495, 1000, "Hyundai Luleå Luleå", "", "https://hyundailulea.se/erbjudanden/upptack-ioniq-3/", -1, [995, 59], null, 0, "2026-12-31", 0, "Ort: Luleå", 0),
      SD("Hyundai", "IONIQ 3", "IONIQ 3", null, "El", 3495, 0, "Bildeve", "Helsingborg", "https://www.bildeve.se/bilmarken/hyundai/", -1, null, null, 0, null, 0, "", 0),
      SD("Hyundai", "IONIQ 3", "IONIQ 3 Trend", null, "El", 3695, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260764/pc-fv-hyundai-ioniq-3-0", -1, [995, 59], null, 0, "2027-01-09", 0, "", 0),
      SD("Hyundai", "IONIQ 3", "IONIQ 3 Prime", null, "El", 3995, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260765/pc-fv-hyundai-ioniq-3-0", -1, [995, 59], null, 0, "2027-01-09", 0, "", 0),
      SD("Hyundai", "IONIQ 3", "IONIQ 3 Long Range Select", null, "El", 3995, 1000, "Svema Bil", "Karlstad", "https://www.svemabil.se/privatleasing.html", 0, null, null, 0, null, 0, "", 0),
      SD("Hyundai", "IONIQ 5", "IONIQ 5 Essential", null, "El", 4495, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260663/pc-fv-hyundai-ioniq-5-0", 0, [995, 60], null, 0, "2027-01-09", 0, "", 0),
      SD("Hyundai", "IONIQ 5", "IONIQ 5 RWD 84 kWh Essential", null, "El", 4495, 1000, "RA Motor", "", "https://ramotor.se/kampanjer/hyundai-kampanj-12-kundrabatt-och-5-95-ranta/", 0, [995, 60], null, 0, "2026-12-31", 0, "Finns hos: Uppsala/Knivsta/Kungsängen/Haninge", 0),
      SD("Hyundai", "IONIQ 5", "IONIQ 5 Essential 2WD", null, "El", 4795, 1000, "Svema Bil", "Karlstad", "https://www.svemabil.se/privatleasing.html", 0, null, null, 0, null, 0, "", 0),
      SD("Hyundai", "IONIQ 5", "IONIQ 5 – aktuella", null, "El", 4795, 1000, "Bilpunkten Borås", "Borås", "https://bilpunkten.se/hyundai-kampanjer/hyundai-ioniq-5-innovativ-design-och-toppmodern-teknik/", -1, [995, 59], null, 0, "2026-12-31", 0, "", 0),
      SD("Hyundai", "IONIQ 5", "IONIQ 5", null, "El", 4795, 0, "Bildeve", "Helsingborg", "https://www.bildeve.se/bilmarken/hyundai/", -1, null, null, 0, null, 0, "", 0),
      SD("Hyundai", "IONIQ 9", "IONIQ 9 RWD 110 kWh Essential", null, "El", 6795, 1000, "RA Motor", "", "https://ramotor.se/kampanjer/hyundai-kampanj-12-kundrabatt-och-5-95-ranta/", 0, [995, 60], null, 0, "2026-12-31", 0, "Finns hos: Uppsala/Knivsta/Kungsängen/Haninge", 0),
      SD("Hyundai", "IONIQ 9", "IONIQ 9 110,3 kWh RWD Essential", null, "El", 6795, 1000, "RA Motor", "", "https://ramotor.se/kampanjer/privatleasingerbjudanden-hyundai/", 0, [995, 60], null, 0, "2026-12-31", 0, "Finns hos: Uppsala/Knivsta/Kungsängen/Haninge", 0),
      SD("Hyundai", "IONIQ 9", "IONIQ 9 Essential", null, "El", 6995, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260711/pc-fv-hyundai-ioniq-9-0", 0, [995, 60], null, 0, "2027-01-09", 0, "", 0),
      SD("Hyundai", "IONIQ 9", "IONIQ 9 Essential 2WD 7-sits", null, "El", 6995, 1000, "Svema Bil", "Karlstad", "https://www.svemabil.se/privatleasing.html", 0, null, null, 0, null, 0, "", 0),
      SD("Hyundai", "IONIQ 9", "IONIQ 9", null, "El", 7495, 0, "Bildeve", "Helsingborg", "https://www.bildeve.se/bilmarken/hyundai/", -1, null, null, 0, null, 0, "", 0),
      SD("Hyundai", "IONIQ 9", "IONIQ 9 Advanced", null, "El", 7895, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260712/pc-fv-hyundai-ioniq-9-0", -1, [995, 59], null, 0, "2027-01-09", 0, "", 0),
      SD("Hyundai", "IONIQ 3", "Ioniq 3 Trend 42 kWh Tech pkt", null, "El", 3193, 1000, "Bendt Bil Halmstad", "Halmstad", "https://www.bendtbil.se/bilar/privatleasing/privatleasing-i-lager/?marke=Hyundai&modell=Ioniq+3+Ioniq+3+Trend+42+kWh+%7c+Tech+pkt.+%7c+Lagerbil+%7cLeasing+fr.+3193%3a-&reg=QUS487", 20000, null, null, 0, null, 1, "", 0),
      SD("Hyundai", "IONIQ 3", "Ioniq 3 Trend 42 kWh Tech pkt", null, "El", 3193, 1000, "Bendt Bil Halmstad", "Halmstad", "https://www.bendtbil.se/bilar/privatleasing/privatleasing-i-lager/?marke=Hyundai&modell=Ioniq+3+Ioniq+3+Trend+42+kWh+%7c+Tech+pkt.+%7c+Lagerbil+%7c+V%c3%a4rmepump+%7c+Navi&reg=QIG261", 20000, null, null, 0, null, 1, "", 0),
      SD("Hyundai", "IONIQ 3", "Ioniq 3 Trend 42 kWh Tech pkt", null, "El", 3193, 1000, "Bendt Bil Halmstad", "Halmstad", "https://www.bendtbil.se/bilar/privatleasing/privatleasing-i-lager/?marke=Hyundai&modell=Ioniq+3+Ioniq+3+Trend+42+kWh+%7c+Tech+pkt.+%7c+Lagerbil+%7c+V%c3%a4rmepump+%7c+Navi&reg=QIG269", 20000, null, null, 0, null, 1, "", 0),
      SD("Hyundai", "IONIQ 3", "Ioniq 3 Trend 42 kWh Tech pkt", null, "El", 3193, 1000, "Bendt Bil Halmstad", "Halmstad", "https://www.bendtbil.se/bilar/privatleasing/privatleasing-i-lager/?marke=Hyundai&modell=Ioniq+3+Ioniq+3+Trend+42+kWh+%7c+Tech+pkt.+%7c+Lagerbil+%7c+V%c3%a4rmepump+%7c+Navi&reg=QIL416", 20000, null, null, 0, null, 1, "", 0),
      SD("Hyundai", "IONIQ 3", "Ioniq 3 Trend 42 kWh Tech pkt", null, "El", 3193, 1000, "Bendt Bil Halmstad", "Halmstad", "https://www.bendtbil.se/bilar/privatleasing/privatleasing-i-lager/?marke=Hyundai&modell=Ioniq+3+Ioniq+3+Trend+42+kWh+%7c+Tech+pkt.+%7c+Lagerbil+%7cLeasing+fr.+3193%3a-&reg=QIL418", 20000, null, null, 0, null, 1, "", 0),
      SD("Hyundai", "IONIQ 3", "Ioniq 3 Trend 42 kWh Tech pkt", null, "El", 3371, 1000, "Bendt Bil Halmstad", "Halmstad", "https://www.bendtbil.se/bilar/privatleasing/privatleasing-i-lager/?marke=Hyundai&modell=Ioniq+3+Ioniq+3+Trend+42+kWh+%7c+Tech+pkt.+%7c+Lagerbil+%7cLeasing+fr.+3371%3a-&reg=QIL339", 20000, null, null, 0, null, 1, "", 0),
      SD("Hyundai", "IONIQ 3", "Ioniq 3 Standard Range Select", null, "El", 3495, 1000, "Hyundai Center Malmö (MMC)", "Malmö", "https://www.mmcmalmo.se/begagnadebilar/19571819-hyundai-ioniq-3-standard-range-select/", -1, [995, 59], null, 0, null, 1, "", 0),
      SD("Hyundai", "IONIQ 3", "Ioniq 3 NU INNE FÖR PROVKÖRNING", null, "El", 3495, 1000, "Hyundai Center Malmö (MMC)", "Malmö", "https://www.mmcmalmo.se/begagnadebilar/19365565-hyundai-ioniq-3-nu-inne-for-provkorning/", -1, [995, 59], null, 0, null, 1, "", 0),
      SD("Hyundai", "IONIQ 3", "Ioniq 3 IONIQ 3 Longe Range", null, "El", 3995, 0, "Hyundai Center Malmö (MMC)", "Malmö", "https://www.mmcmalmo.se/begagnadebilar/19366010-hyundai-ioniq-3-ioniq-3-longe-range-privatleasing/", -1, null, null, 0, null, 1, "", 0),
      SD("Hyundai", "IONIQ 5", "Ioniq 5 RWD Essential", null, "El", 4795, 1000, "Hyundai Center Malmö (MMC)", "Malmö", "https://www.mmcmalmo.se/begagnadebilar/19481589-hyundai-ioniq-5-rwd-essential-lagerbil/", -1, null, null, 0, null, 1, "", 0),
      SD("Hyundai", "IONIQ 5", "Ioniq 5 Essential RWD 84kWh", null, "El", 4795, 0, "Hyundai Center Malmö (MMC)", "Malmö", "https://www.mmcmalmo.se/begagnadebilar/19344345-hyundai-ioniq-5-essential-rwd-84kwh/", -1, null, null, 0, null, 1, "", 0),
      SD("Hyundai", "IONIQ 5", "Ioniq 5 Essential AWD 84kWh", null, "El", 4995, 0, "Hyundai Center Malmö (MMC)", "Malmö", "https://www.mmcmalmo.se/begagnadebilar/19343071-hyundai-ioniq-5-essential-awd-84kwh/", -1, null, null, 0, null, 1, "", 0),
      SD("Hyundai", "IONIQ 9", "Ioniq 9 Essential RWD 110kWh 620km", null, "El", 6995, 1000, "Hyundai Center Malmö (MMC)", "Malmö", "https://www.mmcmalmo.se/begagnadebilar/19344279-hyundai-ioniq-9-essential-rwd-110kwh-620km/", -1, null, null, 0, null, 1, "", 0),
      SD("Hyundai", "IONIQ 9", "IONIQ 9 Calligraphy AWD 313 hk 110 kWh", null, "El", 7528, 1000, "Bendt Bil Halmstad", "Halmstad", "https://www.bendtbil.se/bilar/privatleasing/privatleasing-i-lager/?marke=Hyundai&modell=Ioniq+9+IONIQ+9+Calligraphy+AWD+313+hk+110+kWh+%7c+Lagerbil%7c+7-sits&reg=QIY908", -1, null, null, 0, null, 1, "", 0),
      SD("Hyundai", "Kona", "KONA Hybrid 1.6 Essential", "kona", "Hybrid", 3395, 1000, "Svema Bil", "Karlstad", "https://www.svemabil.se/privatleasing.html", 0, null, null, 0, null, 0, "", 0),
      SD("Hyundai", "Kona", "KONA Hybrid 1.6 GDI Essential", "kona", "Hybrid", 3295, 1000, "RA Motor", "", "https://ramotor.se/kampanjer/hyundai-kampanj-12-kundrabatt-och-5-95-ranta/", 0, [995, 60], null, 0, "2026-12-31", 0, "Finns hos: Uppsala/Knivsta/Kungsängen/Haninge", 0),
      SD("Hyundai", "Kona", "KONA Hybrid 1.6 GDi 129 hk Essential", "kona", "Hybrid", 3295, 1000, "RA Motor", "", "https://ramotor.se/kampanjer/privatleasingerbjudanden-hyundai/", 0, [995, 60], null, 0, "2026-12-31", 0, "Finns hos: Uppsala/Knivsta/Kungsängen/Haninge", 0),
      SD("Hyundai", "Kona", "Kona Essential", "kona", "Hybrid", 3395, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260686/pc-fv-hyundai-kona-0", 0, [995, 60], null, 0, "2027-01-09", 0, "", 0),
      SD("Hyundai", "Kona", "Kona 1.6 Hybrid DCT Automat Essential", "kona", "Hybrid", 3395, 0, "Hyundai Center Malmö (MMC)", "Malmö", "https://www.mmcmalmo.se/begagnadebilar/19342894-hyundai-kona-1-6-hybrid-dct-automat-essential/", -1, null, null, 0, null, 1, "", 0),
      SD("Hyundai", "Kona", "Kona Advanced", "kona", "Hybrid", 3595, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260687/pc-fv-hyundai-kona-0", -1, [995, 59], null, 0, "2027-01-09", 0, "", 0),
      SD("Hyundai", "Kona", "Kona N Line", "kona", "Hybrid", 3795, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260688/pc-fv-hyundai-kona-0", -1, [995, 59], null, 0, "2027-01-09", 0, "", 0),
      SD("Hyundai", "Santa Fe", "SANTA FE Plug-in Hybrid PHEV Calligraphy Line", null, "Laddhybrid", 5795, 1000, "RA Motor", "", "https://ramotor.se/kampanjer/hyundai-kampanj-12-kundrabatt-och-5-95-ranta/", 0, [995, 60], null, 0, "2026-12-31", 0, "Finns hos: Uppsala/Knivsta/Kungsängen/Haninge", 0),
      SD("Hyundai", "Santa Fe", "SANTA FE Plug-in Hybrid 288 hk 4WD 7-sits Advanced", null, "Laddhybrid", 5795, 1000, "RA Motor", "", "https://ramotor.se/kampanjer/privatleasingerbjudanden-hyundai/", 0, [995, 60], null, 0, "2026-12-31", 0, "Finns hos: Uppsala/Knivsta/Kungsängen/Haninge", 0),
      SD("Hyundai", "Santa Fe", "Santa Fe Calligraphy Line", null, "Laddhybrid", 5995, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260676/pc-fv-hyundai-santa-fe-0", -1, [995, 59], null, 0, "2027-01-09", 0, "", 0),
      SD("Hyundai", "Santa Fe", "Santa Fe Advanced", null, "Laddhybrid", 5995, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260675/pc-fv-hyundai-santa-fe-0", 0, [995, 60], null, 0, "2027-01-09", 0, "", 0),
      SD("Hyundai", "Santa Fe", "Santa Fe PHEV Advanced 7-sits", null, "Laddhybrid", 5995, 1000, "Svema Bil", "Karlstad", "https://www.svemabil.se/privatleasing.html", 0, null, null, 0, null, 0, "", 0),
      SD("Hyundai", "Tucson", "TUCSON Hybrid 4WD Essential", "tucson", "Hybrid", 2995, 1000, "RA Motor", "", "https://ramotor.se/kampanjer/tucson-kampanj/", 0, [595, 55], null, 0, "2027-01-31", 0, "Finns hos: Uppsala/Knivsta/Kungsängen/Haninge", 0),
      SD("Hyundai", "Tucson", "TUCSON Hybrid 1.6T 239 hk 2WD Essential", "tucson", "Hybrid", 3495, 1000, "RA Motor", "", "https://ramotor.se/kampanjer/hyundai-kampanj-12-kundrabatt-och-5-95-ranta/", 0, null, null, 0, "2026-12-31", 0, "Finns hos: Uppsala/Knivsta/Kungsängen/Haninge", 0),
      SD("Hyundai", "Tucson", "TUCSON Plug-in Hybrid 1.6T 288 hk 2WD Essential", "tucson", "Laddhybrid", 3695, 1000, "RA Motor", "", "https://ramotor.se/kampanjer/hyundai-kampanj-12-kundrabatt-och-5-95-ranta/", 0, null, null, 0, "2026-12-31", 0, "Finns hos: Uppsala/Knivsta/Kungsängen/Haninge", 0),
      SD("Hyundai", "Tucson", "Tucson PHEV 4WD Essential", "tucson", "Laddhybrid", 3405, 1000, "Bendt Bil Halmstad", "Halmstad", "https://www.bendtbil.se/bilar/privatleasing/privatleasing-i-lager/?marke=Hyundai&modell=Tucson+Tucson+PHEV+4WD+Essential+%7c+Lagerbil+%7c+Navi+%7c63+km+El-r%c3%a4ckvidd&reg=QIN442", 20000, null, null, 0, null, 1, "", 0),
      SD("Hyundai", "Tucson", "Tucson Essential", "tucson", "Hybrid", 3495, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260714/pc-fv-hyundai-tucson-0", 0, [995, 60], null, 0, "2027-01-09", 0, "", 0),
      SD("Hyundai", "Tucson", "Tucson Essential", "tucson", "Laddhybrid", 3695, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260737/pc-fv-hyundai-tucson-0", 0, [995, 60], null, 0, "2027-01-09", 0, "", 0),
      SD("Hyundai", "Tucson", "Tucson 1.6T Hybrid 2WD Essential", "tucson", "Hybrid", 3695, 1000, "Svema Bil", "Karlstad", "https://www.svemabil.se/privatleasing.html", 0, null, null, 0, null, 0, "", 0),
      SD("Hyundai", "Tucson", "Tucson 1.6T 239hk Hybrid Automat Essential MY27", "tucson", "Hybrid", 3695, 0, "Hyundai Center Malmö (MMC)", "Malmö", "https://www.mmcmalmo.se/begagnadebilar/19339748-hyundai-tucson-1-6t-239hk-hybrid-automat-essential-my27/", -1, null, null, 0, null, 1, "", 0),
      SD("Hyundai", "Tucson", "Tucson HEV 2WD Essential Adaptiv farth. Rattvärme Kamera", "tucson", "Hybrid", 3695, 1000, "Bendt Bil Halmstad", "Halmstad", "https://www.bendtbil.se/bilar/privatleasing/privatleasing-i-lager/?marke=Hyundai&modell=Tucson+Tucson+HEV+2WD+Essential%7c+Adaptiv+farth.%7c+Rattv%c3%a4rme+%7c+Kamera&reg=QNV087", -1, null, {"1500": 244, "2000": 731, "2500": 1155, "3000": 1590}, 0, null, 1, "", 0),
      SD("Hyundai", "Tucson", "Tucson PHEV 4WD Essential", "tucson", "Laddhybrid", 3702, 1000, "Bendt Bil Halmstad", "Halmstad", "https://www.bendtbil.se/bilar/privatleasing/privatleasing-i-lager/?marke=Hyundai&modell=Tucson+Tucson+PHEV+4WD+Essential+%7c+Lagerbil+%7c+Navi+%7c63+km+El-r%c3%a4ckvidd&reg=QIN397", 20000, null, null, 0, null, 1, "", 0),
      SD("Hyundai", "Tucson", "Tucson PHEV 4WD Essential", "tucson", "Laddhybrid", 3702, 1000, "Bendt Bil Halmstad", "Halmstad", "https://www.bendtbil.se/bilar/privatleasing/privatleasing-i-lager/?marke=Hyundai&modell=Tucson+Tucson+PHEV+4WD+Essential+%7c+Lagerbil+%7c+Navi+%7c63+km+El-r%c3%a4ckvidd&reg=QIN716", 20000, null, null, 0, null, 1, "", 0),
      SD("Hyundai", "Tucson", "Tucson PHEV 4WD Essential", "tucson", "Laddhybrid", 3702, 1000, "Bendt Bil Halmstad", "Halmstad", "https://www.bendtbil.se/bilar/privatleasing/privatleasing-i-lager/?marke=Hyundai&modell=Tucson+Tucson+PHEV+4WD+Essential+%7c+Lagerbil+%7c+Navi+%7c63+km+El-r%c3%a4ckvidd&reg=QIN724", 20000, null, null, 0, null, 1, "", 0),
      SD("Hyundai", "Tucson", "Tucson PHEV 4WD Essential", "tucson", "Laddhybrid", 3702, 1000, "Bendt Bil Halmstad", "Halmstad", "https://www.bendtbil.se/bilar/privatleasing/privatleasing-i-lager/?marke=Hyundai&modell=Tucson+Tucson+PHEV+4WD+Essential+%7c+Lagerbil+%7c+Navi+%7c63+km+El-r%c3%a4ckvidd&reg=QIN728", 20000, null, null, 0, null, 1, "", 0),
      SD("Hyundai", "Tucson", "Tucson 4WD 1.6T 239hk Hybrid 20-års Jubileum omg", "tucson", "Hybrid", 3795, 0, "Hyundai Center Malmö (MMC)", "Malmö", "https://www.mmcmalmo.se/begagnadebilar/19571607-hyundai-tucson-4wd-1-6t-239hk-hybrid-20-ars-jubileum-omg-leverans/", -1, null, null, 0, null, 1, "", 0),
      SD("Hyundai", "Tucson", "Tucson 1.6T PHEV 2WD Essential", "tucson", "Laddhybrid", 3895, 1000, "Svema Bil", "Karlstad", "https://www.svemabil.se/privatleasing.html", 0, null, null, 0, null, 0, "", 0),
      SD("Hyundai", "Tucson", "Tucson Plug-in hybrid 288hk Automat Essential MY27", "tucson", "Laddhybrid", 3895, 1000, "Hyundai Center Malmö (MMC)", "Malmö", "https://www.mmcmalmo.se/begagnadebilar/19339631-hyundai-tucson-plug-in-hybrid-288hk-automat-essential-my27/", -1, [995, 59], null, 0, null, 1, "", 0),
      SD("Hyundai", "Tucson", "Tucson PHEV 2WD Essential Adaptiv farth. Rattvärme", "tucson", "Laddhybrid", 3895, 1000, "Bendt Bil Halmstad", "Halmstad", "https://www.bendtbil.se/bilar/privatleasing/privatleasing-i-lager/?marke=Hyundai&modell=Tucson+Tucson+PHEV+2WD+Essential+%7c+Adaptiv+farth.+%7c+Rattv%c3%a4rme+&reg=QNV088", -1, null, {"1500": 222, "2000": 689, "2500": 1093, "3000": 1506}, 0, null, 1, "", 0),
      SD("Hyundai", "Tucson", "Tucson PHEV Advanced", "tucson", "Laddhybrid", 4284, 1000, "Bendt Bil Halmstad", "Halmstad", "https://www.bendtbil.se/bilar/privatleasing/privatleasing-i-lager/?marke=Hyundai&modell=Tucson+Tucson+PHEV+Advanced+%7c+Lagerbil+%7cVentilerade+s%c3%a4ten+%7c+Head-up+&reg=QIW126", 20000, null, null, 0, null, 1, "", 0),
      SD("Hyundai", "Tucson", "Tucson PHEV Advanced", "tucson", "Laddhybrid", 4838, 1000, "Bendt Bil Halmstad", "Halmstad", "https://www.bendtbil.se/bilar/privatleasing/privatleasing-i-lager/?marke=Hyundai&modell=Tucson+Tucson+PHEV+Advanced+%7c+Lagerbil+%7c360%c2%b0-kamera+%7c+Head-up+%7c+Navi&reg=QIY836", -1, null, null, 0, null, 1, "", 0),
      SD("Hyundai", "Tucson", "Tucson PHEV Advanced", "tucson", "Laddhybrid", 4838, 1000, "Bendt Bil Halmstad", "Halmstad", "https://www.bendtbil.se/bilar/privatleasing/privatleasing-i-lager/?marke=Hyundai&modell=Tucson+Tucson+PHEV+Advanced+%7c+Lagerbil+%7c360%c2%b0-kamera+%7c+Head-up+%7c+Navi&reg=QIY956", -1, null, null, 0, null, 1, "", 0),
      SD("Hyundai", "i20", "i20 Essential", "i20", "Bensin", 2595, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260681/pc-fv-hyundai-i20-0", -1, [995, 59], null, 0, "2027-01-09", 0, "", 0),
      SD("Hyundai", "i20", "i20 1.0 T-GDi MT Essential", "i20", "Bensin", 2595, 1000, "RA Motor", "", "https://ramotor.se/kampanjer/hyundai-kampanj-12-kundrabatt-och-5-95-ranta/", 0, [995, 59], null, 0, "2026-12-31", 0, "Finns hos: Uppsala/Knivsta/Kungsängen/Haninge", 0),
      SD("Hyundai", "i20", "i20 1.0 T-GDI Essential", "i20", "Bensin", 2595, 1000, "Svema Bil", "Karlstad", "https://www.svemabil.se/privatleasing.html", 0, null, null, 0, null, 0, "", 0),
      SD("Hyundai", "i20", "i20 1,0T-GDi MT Essential", "i20", "Bensin", 2595, 1000, "Hyundai Center Malmö (MMC)", "Malmö", "https://www.mmcmalmo.se/begagnadebilar/19256132-hyundai-i20-1-0t-gdi-mt-essential-privatleasing-2595-man/", -1, [995, 59], null, 0, null, 1, "", 0),
      SD("Hyundai", "i20", "i20 1.0 T-GDi MT Essential", "i20", "Bensin", 2595, 1000, "Hyundai Center Malmö (MMC)", "Malmö", "https://www.mmcmalmo.se/begagnadebilar/19342845-hyundai-i20-1-0-t-gdi-mt-essential/", -1, [995, 59], null, 0, null, 1, "", 0),
      SD("Hyundai", "i20", "i20 Advanced", "i20", "Bensin", 2895, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260682/pc-fv-hyundai-i20-0", -1, [995, 59], null, 0, "2027-01-09", 0, "", 0),
      SD("Kia", "EV2", "EV2 Standard", "ev2", "El", 3495, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260651/pc-fv-kia-ev2-0", -1, [995, 59], null, 0, null, 0, "", 0),
      SD("Kia", "EV2", "EV2", "ev2", "El", 3495, 1000, "Förenade Bil (Kia)", "", "https://www.forenadebil.com/privatleasing/kia-ev2/", 0, [1295, 59], {"1500": 251, "2000": 437, "3000": 978}, 0, null, 0, "Finns hos: Varberg/Göteborg", 0),
      SD("Kia", "EV2", "EV2", "ev2", "El", 3495, 1000, "Upplands Bilforum", "Uppsala", "https://www.upplandsbilforum.se/bilar/kia-i-lager/#/details/kia-ev2-privatleasingkampanj-omgaende-leverans-2027-3a4f0fee-c8c5-4632-a667-73dea8025348", -1, null, null, 0, null, 1, "", 0),
      SD("Kia", "EV2", "EV2", "ev2", "El", 3495, 1000, "Svenska Motor", "", "https://svenskamotor.se/bilar-i-lager/kia-ev2-privatleasing-kampanj-3-495-man-ink-serviceav/", -1, null, null, 0, null, 1, "", 0),
      SD("Kia", "EV2", "EV2", "ev2", "El", 3495, 1000, "Småländska Bil", "", "https://www.smalandskabil.se/kampanjer/privatleasa-kia-ev2/", -1, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Kia", "EV2", "EV2", "ev2", "El", 3495, 1000, "Bilgruppen i Norr Sundsvall", "Sundsvall", "https://bilgruppeninorr.se/sundsvall/kampanj/nya-kia-ev2-sundsvall/", -1, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Kia", "EV2", "EV2", "ev2", "El", 3495, 1000, "Bilgruppen i Norr Umeå", "", "https://bilgruppeninorr.se/umea/kampanj/nya-kia-ev2-umea/", -1, null, null, 0, "2026-12-31", 0, "Ort: Umeå", 0),
      SD("Kia", "EV2", "EV2", "ev2", "El", 3495, 1000, "Bilgruppen i Norr Skellefteå", "", "https://bilgruppeninorr.se/skelleftea/kampanj/nya-kia-ev2-skelleftea/", -1, null, null, 0, "2026-12-31", 0, "Ort: Skellefteå", 0),
      SD("Kia", "EV2", "EV2", "ev2", "El", 3495, 1000, "Bilgruppen i Norr Kramfors", "", "https://bilgruppeninorr.se/kramfors/kampanj/nya-kia-ev2-kramfors/", -1, null, null, 0, "2026-12-31", 0, "Ort: Kramfors", 0),
      SD("Kia", "EV2", "EV2", "ev2", "El", 3495, 1000, "Bilbörsen Nyköping", "Nyköping", "https://bilborsen.com/kampanjer/kia-ev2/", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Kia", "EV2", "EV2 Plus 5-sits", "ev2", "El", 3695, 1000, "Förenade Bil (Kia)", "", "https://www.forenadebil.com/privatleasing/kia-ev2-plus-5-sits/", 0, [1295, 59], {"1500": 285, "2000": 495, "3000": 1087}, 0, null, 0, "Finns hos: Varberg/Göteborg", 0),
      SD("Kia", "EV2", "EV2 PLUS", "ev2", "El", 3695, 1000, "Svenska Motor", "", "https://svenskamotor.se/bilar-i-lager/kia-ev2-plus-privatleasing-3-695-man-1000mil-ar-ink-ser/", -1, null, null, 0, null, 1, "", 0),
      SD("Kia", "EV2", "EV2 Plus 4-sits", "ev2", "El", 3795, 1000, "Förenade Bil (Kia)", "", "https://www.forenadebil.com/privatleasing/kia-ev2-plus-4-sits/", 0, [1295, 59], {"1500": 285, "2000": 495, "3000": 1087}, 0, null, 0, "Finns hos: Varberg/Göteborg", 0),
      SD("Kia", "EV2", "EV2 Standard Range Plus 42.2 kWh 5 sits", "ev2", "El", 3795, 1000, "Småländska Bil Vetlanda", "", "https://www.smalandskabil.se/bilar-i-lager/details/kia-ev2-standard-range-plus-42-2-kwh-5-sits-privatleasing-2027-1c3fc011-3118-4fde-8443-b1fc23899ed9", 0, null, null, 0, null, 1, "Ort: Vetlanda", 0),
      SD("Kia", "EV2", "EV2 PLUS", "ev2", "El", 3795, 1000, "Svenska Motor", "", "https://svenskamotor.se/bilar-i-lager/kia-ev2-plus-privatleasing-3-795-man-1000mil-ar-ink-ser/", -1, null, null, 0, null, 1, "", 0),
      SD("Kia", "EV2", "EV2 PLUS 4-sits", "ev2", "El", 3895, 1000, "Svenska Motor", "", "https://svenskamotor.se/bilar-i-lager/kia-ev2-plus-4-sits-privatleasing-3-895-man-1000mil-ar/", -1, null, null, 0, null, 1, "", 0),
      SD("Kia", "EV2", "EV2 GT Line", "ev2", "El", 5195, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260653/pc-fv-kia-ev2-0", -1, [995, 59], null, 0, null, 0, "", 0),
      SD("Kia", "EV3", "EV3 FWD Long Range", "ev3", "El", 4495, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260654/pc-fv-kia-ev3-0", -1, [995, 59], null, 0, null, 0, "", 0),
      SD("Kia", "EV3", "EV3 FWD Long Range", "ev3", "El", 4495, 1000, "Förenade Bil (Kia)", "", "https://www.forenadebil.com/privatleasing/kia-ev3-fwd-long-range/", 0, [1295, 59], {"1500": 262, "2000": 655, "3000": 1214}, 0, null, 0, "Finns hos: Varberg/Göteborg", 0),
      SD("Kia", "EV3", "EV3 Long Range 81.4 kWh - 204 hk", "ev3", "El", 4495, 1000, "Småländska Bil Kalmar", "Kalmar", "https://www.smalandskabil.se/bilar-i-lager/details/kia-ev3-long-range-81-4-kwh-204-hk-privatleasing-2027-85d88870-3440-4eec-9d66-8cf4370d4f1b", -1, null, null, 0, null, 1, "", 0),
      SD("Kia", "EV3", "EV3", "ev3", "El", 4495, 1000, "Svenska Motor", "", "https://svenskamotor.se/bilar-i-lager/kia-ev3-lagerbil-privatleasing-kampanj-4-495-man-1000mi/", -1, null, null, 0, null, 1, "", 0),
      SD("Kia", "EV3", "EV3", "ev3", "El", 4495, 1000, "JemtBil Östersund", "", "https://www.jemtbil.se/bil/kia-ev3-long-range-kampanj-billan/", -1, null, null, 0, null, 1, "Ort: Östersund", 0),
      SD("Kia", "EV3", "EV3 FWD Long Range", "ev3", "El", 4495, 1000, "Småländska Bil", "", "https://www.smalandskabil.se/kampanjer/privatleasa-kia-ev3/", -1, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Kia", "EV3", "EV3 Plus FWD Long Range", "ev3", "El", 4795, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260655/pc-fv-kia-ev3-0", -1, [995, 59], null, 0, null, 0, "", 0),
      SD("Kia", "EV3", "EV3 Plus FWD Long Range", "ev3", "El", 4795, 1000, "Förenade Bil (Kia)", "", "https://www.forenadebil.com/privatleasing/kia-ev3-plus-fwd-long-range/", 0, [1295, 59], {"1500": 277, "2000": 691, "3000": 1272}, 0, null, 0, "Finns hos: Varberg/Göteborg", 0),
      SD("Kia", "EV3", "EV3 GT Line FWD Long Range", "ev3", "El", 5295, 1000, "Förenade Bil (Kia)", "", "https://www.forenadebil.com/privatleasing/kia-ev3-gt-line-fwd-long-range/", 0, [1295, 59], {"1500": 302, "2000": 755, "3000": 1375}, 0, null, 0, "Finns hos: Varberg/Göteborg", 0),
      SD("Kia", "EV3", "EV3 Plus AWD Long Range", "ev3", "El", 5395, 1000, "Förenade Bil (Kia)", "", "https://www.forenadebil.com/privatleasing/kia-ev3-plus-awd-long-range/", 0, [1295, 59], {"1500": 295, "2000": 736, "3000": 1344}, 0, null, 0, "Finns hos: Varberg/Göteborg", 0),
      SD("Kia", "EV3", "EV3 Plus AWD Long Range", "ev3", "El", 5795, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260657/pc-fv-kia-ev3-0", -1, [995, 59], null, 0, null, 0, "", 0),
      SD("Kia", "EV3", "EV3 GT Line AWD Long Range", "ev3", "El", 5795, 1000, "Förenade Bil (Kia)", "", "https://www.forenadebil.com/privatleasing/kia-ev3-gt-line-awd-long-range/", 0, [1295, 59], {"1500": 320, "2000": 800, "3000": 1446}, 0, null, 0, "Finns hos: Varberg/Göteborg", 0),
      SD("Kia", "EV4", "EV4 GT Line", "ev4", "El", 6195, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260802/pc-fv-kia-ev4-0", -1, [995, 59], null, 0, null, 0, "", 0),
      SD("Kia", "EV5", "EV5 FWD Long Range", "ev5", "El", 6495, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260658/pc-fv-kia-ev5-0", -1, [995, 59], null, 0, null, 0, "", 0),
      SD("Kia", "EV5", "EV5 FWD Long Range", "ev5", "El", 6495, 1000, "Förenade Bil (Kia)", "", "https://www.forenadebil.com/privatleasing/kia-ev5-fwd-long-range/", 0, [1295, 59], {"1500": 284, "2000": 567, "3000": 1168}, 0, null, 0, "Finns hos: Varberg/Göteborg", 0),
      SD("Kia", "EV5", "EV5 Plus FWD Long Range", "ev5", "El", 6995, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260659/pc-fv-kia-ev5-0", -1, [995, 59], null, 0, null, 0, "", 0),
      SD("Kia", "EV5", "EV5 Plus FWD Long Range", "ev5", "El", 6995, 1000, "Förenade Bil (Kia)", "", "https://www.forenadebil.com/privatleasing/kia-ev5-plus-fwd-long-range/", 0, [1295, 59], {"1500": 301, "2000": 603, "3000": 1231}, 0, null, 0, "Finns hos: Varberg/Göteborg", 0),
      SD("Kia", "EV5", "EV5 Plus AWD Long Range", "ev5", "El", 7295, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260661/pc-fv-kia-ev5-0", -1, [995, 59], null, 0, null, 0, "", 0),
      SD("Kia", "EV5", "EV5 Plus AWD Long Range", "ev5", "El", 7295, 1000, "Förenade Bil (Kia)", "", "https://www.forenadebil.com/privatleasing/kia-ev5-plus-awd-long-range/", 0, [1295, 59], {"1500": 319, "2000": 639, "3000": 1294}, 0, null, 0, "Finns hos: Varberg/Göteborg", 0),
      SD("Kia", "EV5", "EV5 GT Line FWD Long Range", "ev5", "El", 7495, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260660/pc-fv-kia-ev5-0", -1, [995, 59], null, 0, null, 0, "", 0),
      SD("Kia", "EV5", "EV5 GT Line FWD Long Range", "ev5", "El", 7495, 1000, "Förenade Bil (Kia)", "", "https://www.forenadebil.com/privatleasing/kia-ev5-gt-line-fwd-long-range/", 0, [1295, 59], {"1500": 319, "2000": 638, "3000": 1292}, 0, null, 0, "Finns hos: Varberg/Göteborg", 0),
      SD("Kia", "EV5", "EV5 GT Line Panorama FWD Long Range", "ev5", "El", 7595, 1000, "Förenade Bil (Kia)", "", "https://www.forenadebil.com/privatleasing/kia-ev5-gt-line-panorama-fwd-long-range/", 0, [1295, 59], {"1500": 325, "2000": 650, "3000": 1314}, 0, null, 0, "Finns hos: Varberg/Göteborg", 0),
      SD("Kia", "EV5", "EV5 GT Line AWD Long Range", "ev5", "El", 7795, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260662/pc-fv-kia-ev5-0", -1, [995, 59], null, 0, null, 0, "", 0),
      SD("Kia", "EV5", "EV5 GT Line AWD Long Range", "ev5", "El", 7795, 1000, "Förenade Bil (Kia)", "", "https://www.forenadebil.com/privatleasing/kia-ev5-gt-line-awd-long-range/", 0, [1295, 59], {"1500": 337, "2000": 674, "3000": 1355}, 0, null, 0, "Finns hos: Varberg/Göteborg", 0),
      SD("Kia", "EV5", "EV5 GT Line Panorama AWD Long Range", "ev5", "El", 7995, 1000, "Förenade Bil (Kia)", "", "https://www.forenadebil.com/privatleasing/kia-ev5-gt-line-panorama-awd-long-range/", 0, [1295, 59], {"1500": 343, "2000": 686, "3000": 1376}, 0, null, 0, "Finns hos: Varberg/Göteborg", 0),
      SD("Kia", "K4", "K4 Action", null, "Bensin", 3595, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260808/pc-fv-kia-k4-0", -1, [995, 59], null, 0, null, 0, "", 0),
      SD("Kia", "K4", "K4 Advance", null, "Bensin", 4495, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/266854/pc-fv-kia-k4-0", -1, [995, 59], null, 0, null, 0, "", 0),
      SD("Kia", "K4", "K4 GT Line", null, "Bensin", 4995, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/266855/pc-fv-kia-k4-0", -1, [995, 59], null, 0, null, 0, "", 0),
      SD("Kia", "K4 Sportswagon", "K4 SW 1.0 T-GDI MT Action", "k4sw", "Bensin", 3595, 1000, "Förenade Bil (Kia)", "", "https://www.forenadebil.com/privatleasing/kia-k4-sw-1-0-t-gdi-mt-action/", 0, [1295, 59], {"1500": 160, "2000": 399, "3000": 1073}, 0, null, 0, "Finns hos: Varberg/Göteborg", 0),
      SD("Kia", "K4 Sportswagon", "K4 SW 1.0 T-GDI mHEV DCT Action", "k4sw", "Bensin", 3895, 1000, "Förenade Bil (Kia)", "", "https://www.forenadebil.com/privatleasing/kia-k4-sw-1-0-t-gdi-mhev-dct-action/", 0, [1295, 59], {"1500": 175, "2000": 434, "3000": 784}, 0, null, 0, "Finns hos: Varberg/Göteborg", 0),
      SD("Kia", "K4 Sportswagon", "K4 SW 1.6 T-GDI DCT Advance", "k4sw", "Bensin", 4495, 1000, "Förenade Bil (Kia)", "", "https://www.forenadebil.com/privatleasing/kia-k4-sw-1-6-t-gdi-dct-advance/", 0, [1295, 59], {"1500": 198, "2000": 486, "3000": 1252}, 0, null, 0, "Finns hos: Varberg/Göteborg", 0),
      SD("Kia", "K4 Sportswagon", "K4 SW 1.6 T-GDi DCI GT Line", "k4sw", "Bensin", 4995, 1000, "Förenade Bil (Kia)", "", "https://www.forenadebil.com/privatleasing/kia-k4-sw-1-6-t-gdi-dci-gt-line/", 0, [1295, 59], {"1500": 224, "2000": 537, "3000": 1355}, 0, null, 0, "Finns hos: Varberg/Göteborg", 0),
      SD("Kia", "Niro", "Niro Action", null, "Laddhybrid", 4895, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260723/pc-fv-kia-niro-plug-in-hybrid-0", -1, [995, 59], null, 0, null, 0, "", 0),
      SD("Kia", "Picanto", "Picanto 1.0 GDI AMT Action", "picanto", "Bensin", 2695, 1000, "Förenade Bil (Kia)", "", "https://www.forenadebil.com/privatleasing/kia-picanto-1-0-gdi-amt-action/", 0, [1295, 59], {"1500": 107, "2000": 357, "3000": 881}, 0, null, 0, "Finns hos: Varberg/Göteborg", 0),
      SD("Kia", "Picanto", "Picanto 1.0 GDI Action", "picanto", "Bensin", 3045, 1000, "Förenade Bil (Kia)", "", "https://www.forenadebil.com/privatleasing/kia-picanto-1-0-gdi-action/", 0, [1295, 59], {"1500": 103, "2000": 347, "3000": 859}, 0, null, 0, "Finns hos: Varberg/Göteborg", 0),
      SD("Kia", "Picanto", "Picanto Action", "picanto", "Bensin", 3145, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260744/pc-fv-kia-picanto-0", -1, [995, 59], null, 0, null, 0, "", 0),
      SD("Kia", "Seltos", "Seltos Action", "seltos", "Bensin", 3795, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260812/pc-fv-kia-seltos-0", -1, [995, 59], null, 0, null, 0, "", 0),
      SD("Kia", "Seltos", "Seltos Action 1.6 T-GDI MT FWD", "seltos", "Bensin", 3795, 1000, "Förenade Bil (Kia)", "", "https://www.forenadebil.com/privatleasing/kia-seltos-action-1-6-t-gdi-mt-fwd/", 0, [1295, 59], {"1500": 170, "2000": 421, "3000": 1111}, 0, null, 0, "Finns hos: Varberg/Göteborg", 0),
      SD("Kia", "Seltos", "Seltos Action 1.6 T-GDI DCT FWD", "seltos", "Bensin", 3895, 1000, "Förenade Bil (Kia)", "", "https://www.forenadebil.com/privatleasing/kia-seltos-action-1-6-t-gdi-dct-fwd/", 0, [1295, 59], {"1500": 271, "2000": 531, "3000": 1333}, 0, null, 0, "Finns hos: Varberg/Göteborg", 0),
      SD("Kia", "Seltos", "Seltos Action 1.6 GDI HYBRID DCT FWD", "seltos", "Hybrid", 3995, 1000, "Förenade Bil (Kia)", "", "https://www.forenadebil.com/privatleasing/kia-seltos-action-1-6-gdi-hybrid-dct-fwd/", 0, [1295, 59], {"1500": 287, "2000": 559, "3000": 1388}, 0, null, 0, "Finns hos: Varberg/Göteborg", 0),
      SD("Kia", "Seltos", "Seltos Advance 1.6 T-GDI DCT FWD", "seltos", "Bensin", 4095, 1000, "Förenade Bil (Kia)", "", "https://www.forenadebil.com/privatleasing/kia-seltos-advance-1-6-t-gdi-dct-fwd/", 0, [1295, 59], {"1500": 201, "2000": 482, "3000": 1334}, 0, null, 0, "Finns hos: Varberg/Göteborg", 0),
      SD("Kia", "Seltos", "Seltos ADVANCE 1.6 T-GDI DCT", "seltos", "Bensin", 4095, 0, "Upplands Bilforum", "Uppsala", "https://www.upplandsbilforum.se/bilar/kia-i-lager/#/details/kia-seltos-advance-1-6-t-gdi-dct-privatleasing-2027-e6c9da12-075b-441f-a153-1afe2511e359", 0, null, null, 0, null, 1, "", 0),
      SD("Kia", "Seltos", "Seltos Advance 1.6 GDI HYBRID DCT FWD", "seltos", "Hybrid", 4295, 1000, "Förenade Bil (Kia)", "", "https://www.forenadebil.com/privatleasing/kia-seltos-advance-1-6-gdi-hybrid-dct-fwd/", 0, [1295, 59], {"1500": 212, "2000": 504, "3000": 1385}, 0, null, 0, "Finns hos: Varberg/Göteborg", 0),
      SD("Kia", "Seltos", "Seltos X-Line 1.6 T-GDI DCT AWD", "seltos", "Bensin", 4995, 1000, "Förenade Bil (Kia)", "", "https://www.forenadebil.com/privatleasing/kia-seltos-x-line-1-6-t-gdi-dct-awd/", 0, [1295, 59], {"1500": 224, "2000": 528, "3000": 1438}, 0, null, 0, "Finns hos: Varberg/Göteborg", 0),
      SD("Kia", "Seltos", "Seltos X-Line Panorama 1.6 T-GDI DCT AWD", "seltos", "Bensin", 5095, 1000, "Förenade Bil (Kia)", "", "https://www.forenadebil.com/privatleasing/kia-seltos-x-line-panorama-1-6-t-gdi-dct-awd/", 0, [1295, 59], {"1500": 232, "2000": 543, "3000": 1473}, 0, null, 0, "Finns hos: Varberg/Göteborg", 0),
      SD("Kia", "Seltos", "Seltos X-Line 1.6 GDI HYBRID DCT AWD", "seltos", "Hybrid", 5195, 1000, "Förenade Bil (Kia)", "", "https://www.forenadebil.com/privatleasing/kia-seltos-x-line-1-6-gdi-hybrid-dct-awd/", 0, [1295, 59], {"1500": 240, "2000": 561, "3000": 1511}, 0, null, 0, "Finns hos: Varberg/Göteborg", 0),
      SD("Kia", "Seltos", "Seltos X-Line Panorama 1.6 GDI HYBRID DCT AWD", "seltos", "Hybrid", 5395, 1000, "Förenade Bil (Kia)", "", "https://www.forenadebil.com/privatleasing/kia-seltos-x-line-panorama-1-6-gdi-hybrid-dct-awd/", 0, [1295, 59], {"1500": 248, "2000": 576, "3000": 1546}, 0, null, 0, "Finns hos: Varberg/Göteborg", 0),
      SD("Kia", "Sorento", "Sorento Plug-In Hybrid AWD", "sorento", "Laddhybrid", 7845, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260746/pc-fv-kia-sorento-0", -1, [995, 59], null, 0, null, 0, "", 0),
      SD("Kia", "Sorento", "Sorento 1.6 T-GDi Plug-in Hybrid AUT AWD Action", "sorento", "Laddhybrid", 7845, 1000, "Förenade Bil (Kia)", "", "https://www.forenadebil.com/privatleasing/kia-sorento-1-6-t-gdi-plug-in-hybrid-aut-awd-action/", 0, [1295, 59], {"1500": 317, "2000": 801, "3000": 1740}, 0, null, 0, "Finns hos: Varberg/Göteborg", 0),
      SD("Kia", "Sorento", "Sorento 1.6 T-GDi Plug-in Hybrid AUT AWD Advance", "sorento", "Laddhybrid", 8445, 1000, "Förenade Bil (Kia)", "", "https://www.forenadebil.com/privatleasing/kia-sorento-1-6-t-gdi-plug-in-hybrid-aut-awd-advance/", 0, [1295, 59], {"1500": 338, "2000": 842, "3000": 1822}, 0, null, 0, "Finns hos: Varberg/Göteborg", 0),
      SD("Kia", "Sorento", "Sorento 1.6 T-GDi Plug-in Hybrid AUT AWD Advance Plus", "sorento", "Laddhybrid", 8845, 1000, "Förenade Bil (Kia)", "", "https://www.forenadebil.com/privatleasing/kia-sorento-1-6-t-gdi-plug-in-hybrid-aut-awd-advance-plus/", 0, [1295, 59], {"1500": 355, "2000": 875, "3000": 1890}, 0, null, 0, "Finns hos: Varberg/Göteborg", 0),
      SD("Kia", "Sorento", "Sorento 1.6 T-GDi Plug-in Hybrid AUT AWD Advance Plus Panorama", "sorento", "Laddhybrid", 9045, 1000, "Förenade Bil (Kia)", "", "https://www.forenadebil.com/privatleasing/kia-sorento-1-6-t-gdi-plug-in-hybrid-aut-awd-advance-plus-panorama/", 0, [1295, 59], {"1500": 361, "2000": 889, "3000": 1916}, 0, null, 0, "Finns hos: Varberg/Göteborg", 0),
      SD("Kia", "Sportage", "Sportage Plug-In Hybrid", "sportage", "Laddhybrid", 4695, 1000, "Bilbörsen Nyköping", "Nyköping", "https://bilborsen.com/kampanjer/kia-sportage/", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Kia", "Sportage", "Sportage Action", "sportage", "Laddhybrid", 4695, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260728/pc-fv-kia-sportage-plug-in-hybrid-0", -1, [995, 59], null, 0, null, 0, "", 0),
      SD("Kia", "Sportage", "Sportage Action 1.6 T-GDI Plug-in Hybrid AUT AWD", "sportage", "Laddhybrid", 4695, 1000, "Förenade Bil (Kia)", "", "https://www.forenadebil.com/privatleasing/kia-sportage-action-1-6-t-gdi-plug-in-hybrid-aut-awd/", 0, [1295, 59], {"1500": 261, "2000": 757, "3000": 1688}, 0, null, 0, "Finns hos: Varberg/Göteborg", 0),
      SD("Kia", "Sportage", "Sportage Advance", "sportage", "Laddhybrid", 4995, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260729/pc-fv-kia-sportage-plug-in-hybrid-0", -1, [995, 59], null, 0, null, 0, "", 0),
      SD("Kia", "Sportage", "Sportage Advance 1.6 T-GDI Plug-in Hybrid AUT AWD", "sportage", "Laddhybrid", 4995, 1000, "Förenade Bil (Kia)", "", "https://www.forenadebil.com/privatleasing/kia-sportage-advance-1-6-t-gdi-plug-in-hybrid-aut-awd/", 0, [1295, 59], {"1500": 278, "2000": 802, "3000": 1769}, 0, null, 0, "Finns hos: Varberg/Göteborg", 0),
      SD("Kia", "Sportage", "Sportage GT Line", "sportage", "Laddhybrid", 5595, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260730/pc-fv-kia-sportage-plug-in-hybrid-0", -1, [995, 59], null, 0, null, 0, "", 0),
      SD("Kia", "Sportage", "Sportage GT Line 1.6 T-GDI Plug-in Hybrid AUT AWD", "sportage", "Laddhybrid", 5595, 1000, "Förenade Bil (Kia)", "", "https://www.forenadebil.com/privatleasing/kia-sportage-gt-line-1-6-t-gdi-plug-in-hybrid-aut-awd/", 0, [1295, 59], {"1500": 296, "2000": 847, "3000": 1850}, 0, null, 0, "Finns hos: Varberg/Göteborg", 0),
      SD("Kia", "Stonic", "Stonic Action", "stonic", "Bensin", 3295, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260731/pc-fv-kia-stonic-0", -1, [995, 59], null, 0, null, 0, "", 0),
      SD("Kia", "Stonic", "Stonic 1.0 T-GDI MT Action", "stonic", "Bensin", 3295, 1000, "Förenade Bil (Kia)", "", "https://www.forenadebil.com/privatleasing/kia-stonic-1-0-t-gdi-mt-action/", 0, [1295, 59], {"1500": 175, "2000": 520, "3000": 1224}, 0, null, 0, "Finns hos: Varberg/Göteborg", 0),
      SD("Kia", "Stonic", "Stonic 1.0 T-GDI DCT Action", "stonic", "Bensin", 3495, 1000, "Förenade Bil (Kia)", "", "https://www.forenadebil.com/privatleasing/kia-stonic-1-0-t-gdi-dct-action/", 0, [1295, 59], {"1500": 188, "2000": 546, "3000": 1276}, 0, null, 0, "Finns hos: Varberg/Göteborg", 0),
      SD("Kia", "Stonic", "Stonic Advance", "stonic", "Hybrid", 3795, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/265501/pc-fv-kia-stonic-0", -1, [995, 59], null, 0, null, 0, "", 0),
      SD("Kia", "Stonic", "Stonic 1.0 T-GDI mHEV DCT Advance", "stonic", "Hybrid", 3795, 1000, "Förenade Bil (Kia)", "", "https://www.forenadebil.com/privatleasing/kia-stonic-1-0-t-gdi-mhev-dct-advance/", 0, [1295, 59], {"1500": 212, "2000": 594, "3000": 1371}, 0, null, 0, "Finns hos: Varberg/Göteborg", 0),
      SD("Kia", "Stonic", "Stonic GT Line", "stonic", "Hybrid", 3995, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/265509/pc-fv-kia-stonic-0", -1, [995, 59], null, 0, null, 0, "", 0),
      SD("Kia", "Stonic", "Stonic 1.0 T-GDI mHEV DCT GT Line", "stonic", "Hybrid", 3995, 1000, "Förenade Bil (Kia)", "", "https://www.forenadebil.com/privatleasing/kia-stonic-1-0-t-gdi-mhev-dct-gt-line/", 0, [1295, 59], {"1500": 223, "2000": 617, "3000": 1417}, 0, null, 0, "Finns hos: Varberg/Göteborg", 0),
      SD("Leapmotor", "B05", "B05 Design ProMax 218hk", null, "El", 4899, 1000, "J BIL", "", "https://www.jbil.se/bilar/ile119/", -1, null, null, 0, null, 0, "Finns hos: Falkenberg, Frölunda, Haninge, Jönköping, Kristianstad, Linköping, Lund, Sätra, Tagene, Täby, Vällingby, Väsby, Ängelholm", 0),
      SD("Leapmotor", "B10", "B10 ProMax Design 218hk 434km", null, "El", 4499, 0, "Deluxe Bil Varberg", "Varberg", "https://deluxebil.se/kop/#/objekt/19419708", -1, null, null, 0, null, 1, "", 0),
      SD("Leapmotor", "B10", "B10 Design EREV", null, "Laddhybrid", 4199, 1000, "J BIL", "", "https://www.jbil.se/bilar/pl36-leapmotor-b10-design-erev/", -1, null, null, 0, null, 0, "Ort: Alla anläggningar", 0),
      SD("Leapmotor", "B10", "B10 Design ProMax", null, "El", 4499, 1000, "J BIL", "", "https://www.jbil.se/bilar/pl36-leapmotor-b10-design-promax/", -1, null, null, 0, null, 0, "Ort: Alla anläggningar", 0),
      SD("Leapmotor", "B10", "B10 Design ProMax 218hk", null, "El", 3999, 1000, "J BIL", "", "https://www.jbil.se/bilar/fml57t/", -1, null, null, 0, null, 0, "Finns hos: Frölunda, Lund, Vällingby, Väsby", 0),
      SD("Leapmotor", "C10", "C10 ProMax Design 299hk 510 km", null, "El", 5499, 0, "Deluxe Bil Varberg", "Varberg", "https://deluxebil.se/kop/#/objekt/19419769", -1, null, null, 0, null, 1, "", 0),
      SD("Leapmotor", "C10", "C10 Design EREV", null, "Laddhybrid", 4799, 1000, "J BIL", "", "https://www.jbil.se/bilar/pl36-leapmotor-c10-design-erev/", -1, null, null, 0, null, 0, "Ort: Alla anläggningar", 0),
      SD("Leapmotor", "C10", "C10 Design ProMax", null, "El", 5499, 1000, "J BIL", "", "https://www.jbil.se/bilar/pl36-leapmotor-c10-design-promax/", -1, null, null, 0, null, 0, "Ort: Alla anläggningar", 0),
      SD("Leapmotor", "C10", "C10 Design ProMax AWD", null, "El", 5799, 1000, "J BIL", "", "https://www.jbil.se/bilar/pl36-leapmotor-c10-design-promax-awd/", -1, null, null, 0, null, 0, "Ort: Alla anläggningar", 0),
      SD("Leapmotor", "T03", "T03 Design 100 % El", null, "El", 3199, 0, "Deluxe Bil Varberg", "Varberg", "https://deluxebil.se/kop/#/objekt/19419643", -1, null, null, 0, null, 1, "", 0),
      SD("Leapmotor", "T03", "T03 Design", null, "El", 3199, 1000, "J BIL", "", "https://www.jbil.se/bilar/pl36-leapmotor-t03-design/", -1, null, null, 0, null, 0, "Ort: Alla anläggningar", 0),
      SD("Lynk & Co", "01", "01 PHEV Core", null, "Laddhybrid", 4195, 1500, "Liljas Bil Kalmar", "Kalmar", "https://www.liljasbil.se/lynk-co-01-phev-core-bcn76z/", -1, null, null, 0, null, 1, "", 0),
      SD("Lynk & Co", "01", "01 PHEV More PHEV", null, "Laddhybrid", 4695, 1500, "Liljas Bil Kalmar", "Kalmar", "https://www.liljasbil.se/lynk-co-01-phev-more-phev-jcb39p/", -1, null, null, 0, null, 1, "", 0),
      SD("Lynk & Co", "02", "02 Core", null, "El", 3895, 1000, "Borås Bil", "", "https://borasbil.se/lynk-co/privatleasing", 0, null, null, 0, null, 0, "", 0),
      SD("Lynk & Co", "02", "02 More", null, "El", 4395, 1000, "Borås Bil", "", "https://borasbil.se/lynk-co/privatleasing", 0, null, null, 0, null, 0, "", 0),
      SD("Lynk & Co", "08", "08 PHEV Core", null, "Laddhybrid", 5995, 1500, "Liljas Bil Kalmar", "Kalmar", "https://www.liljasbil.se/lynk-co-08-phev-core-hse78u/", -1, null, null, 0, null, 1, "", 0),
      SD("Lynk & Co", "08", "08 PHEV More PHEV", null, "Laddhybrid", 6595, 1500, "Liljas Bil Kalmar", "Kalmar", "https://www.liljasbil.se/lynk-co-08-phev-more-phev-jcf64l/", -1, null, null, 0, null, 1, "", 0),
      SD("Lynk & Co", "08", "08 PHEV More", null, "Laddhybrid", 6595, 1500, "Liljas Bil Kalmar", "Kalmar", "https://www.liljasbil.se/lynk-co-08-phev-more-xga11k/", -1, null, null, 0, null, 1, "", 0),
      SD("Mazda", "CX-60", "CX 60 PHEV AUT AWD Exclusive Line", null, "Laddhybrid", 5695, 1000, "Torvalla Bil Haninge", "Haninge", "https://www.torvallabil.se/bilar-i-lager/mazda/mazda-cx-60-phev-aut-awd-exclusive-line-pl-kampanj-pwb13m", -1, null, null, 0, null, 1, "", 0),
      SD("Mazda", "CX-60", "CX 60 PHEV AUT AWD Exclusive Line", null, "Laddhybrid", 5695, 1000, "Torvalla Bil Sätra", "", "https://www.torvallabil.se/bilar-i-lager/mazda/mazda-cx-60-phev-aut-awd-exclusive-line-pl-kampanj-roa29b", -1, null, null, 0, null, 1, "Ort: Sätra", 0),
      SD("Mazda", "CX-60", "CX 60 PHEV AWD Homura/Conv & Sound", null, "Laddhybrid", 6795, 1000, "Torvalla Bil Sätra", "", "https://www.torvallabil.se/bilar-i-lager/mazda/mazda-cx-60-phev-awd-homura-conv-sound-pl-kampanj-pph56k", -1, null, null, 0, null, 1, "Ort: Sätra", 0),
      SD("Mazda", "CX-6e", "CX 6e Takumi, 258 hk/78 kWh", null, "El", 6695, 1000, "Torvalla Bil Sätra", "", "https://www.torvallabil.se/bilar-i-lager/mazda/mazda-cx-6e-takumi-258-hk-78-kwh-gau47c", -1, null, null, 0, null, 1, "Ort: Sätra", 0),
      SD("Mazda", "CX-6e", "CX 6e Takumi, 258 hk/78 kWh", null, "El", 6695, 1000, "Torvalla Bil Haninge", "Haninge", "https://www.torvallabil.se/bilar-i-lager/mazda/mazda-cx-6e-takumi-258-hk-78-kwh-wdf19x", -1, null, null, 0, null, 1, "", 0),
      SD("Mazda", "CX-6e", "CX 6e Takumi 21\" fälgar, 258 hk/78 kWh", null, "El", 6895, 1000, "Torvalla Bil Haninge", "Haninge", "https://www.torvallabil.se/bilar-i-lager/mazda/mazda-cx-6e-takumi-21-falgar-258-hk-78-kwh-sbt88m", -1, null, null, 0, null, 1, "", 0),
      SD("Mazda", "CX-6e", "CX 6e Takumi 21\" fälgar, 258 hk/78 kWh", null, "El", 6995, 1000, "Torvalla Bil Sätra", "", "https://www.torvallabil.se/bilar-i-lager/mazda/mazda-cx-6e-takumi-21-falgar-258-hk-78-kwh-fsu36c", -1, null, null, 0, null, 1, "Ort: Sätra", 0),
      SD("Mercedes-Benz", "CLE", "CLE 53 4MATIC+ Cabriolet", null, "Bensin", 16468, 1500, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260927/pc-fv-mercedes-amg-cle-0", -1, [695, 65], null, 0, "2027-01-09", 0, "", 0),
      SD("Mercedes-Benz", "E-Klass", "E-Klass 53 Hybrid 4MATIC Kombi", null, "Laddhybrid", 16894, 1500, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260912/pc-fv-mercedes-amg-e-0", -1, [695, 65], null, 0, "2027-01-09", 0, "", 0),
      SD("Mercedes-Benz", "GLC", "GLC 53 4MATIC+ SUV", "glc", "Bensin", 19143, 1500, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260909/pc-fv-mercedes-amg-glc-0", -1, [695, 65], null, 0, "2027-01-09", 0, "", 0),
      SD("Mercedes-Benz", "SL", "SL 43", null, "Bensin", 25539, 1500, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260929/pc-fv-mercedes-amg-sl-0", -1, [695, 65], null, 0, "2027-01-09", 0, "", 0),
      SD("Mercedes-Benz", "A-Klass", "A-Klass A 250 e Advanced Edition", null, "Laddhybrid", 4995, 1500, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/261126/pc-fv-mercedes-benz-a-class-0", -1, [695, 65], null, 0, "2027-01-09", 0, "", 0),
      SD("Mercedes-Benz", "C-Klass", "C-Klass Sedan 300 4MATIC Advanced Edition", null, "El", 6995, 1500, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260856/pc-fv-mercedes-benz-c-class-0", -1, [695, 65], null, 0, "2027-01-09", 0, "", 0),
      SD("Mercedes-Benz", "C-Klass", "C-Klass Nya helelektriska C-Klass", null, "El", 6995, 1500, "Veho Bil", "", "https://www.vehobil.se/modeller/c-klass-elektrisk/", -1, [695, 65], null, 0, null, 0, "Förhöjd första avgift kan krävas enligt villkoren. Finns hos: Stockholm/Uppsala/Karlstad/Örebro", 0),
      SD("Mercedes-Benz", "CLA Shooting Brake", "CLA Shooting Brake 200 Shooting Brake Advanced Edition", "clasb", "El", 5995, 1500, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260874/pc-fv-mercedes-benz-cla-0", -1, [695, 65], null, 0, "2027-01-09", 0, "", 0),
      SD("Mercedes-Benz", "CLA", "CLA 250+ Sedan Advanced Edition", "cla", "El", 5995, 1500, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260839/pc-fv-mercedes-benz-cla-0", -1, [695, 65], null, 0, "2027-01-09", 0, "", 0),
      SD("Mercedes-Benz", "CLA Shooting Brake", "CLA Shooting Brake Nya CLA Shooting Brake", "clasb", "El", 6295, 1500, "Veho Bil", "", "https://www.vehobil.se/modeller/cla-shooting-brake-eq/", -1, [695, 65], null, 0, null, 0, "Förhöjd första avgift kan krävas enligt villkoren. Finns hos: Stockholm/Uppsala/Karlstad/Örebro", 0),
      SD("Mercedes-Benz", "CLE", "CLE 300 e Coupé AMG Advanced Edition", null, "Laddhybrid", 11553, 1500, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260890/pc-fv-mercedes-benz-cle-0", -1, [695, 65], null, 0, "2027-01-09", 0, "", 0),
      SD("Mercedes-Benz", "CLE", "CLE 300 4MATIC AMG Line", null, "Bensin", 14799, 1500, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260891/pc-fv-mercedes-benz-cle-0", -1, [695, 65], null, 0, "2027-01-09", 0, "", 0),
      SD("Mercedes-Benz", "E-Klass", "E-Klass 300 E PHEV Kombi Advanced Edition", null, "Laddhybrid", 7995, 1500, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260817/pc-fv-mercedes-benz-e-class-0", -1, [695, 65], null, 0, "2027-01-09", 0, "", 0),
      SD("Mercedes-Benz", "EQE", "EQE 350+ AMG Night", null, "El", 11192, 1500, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260897/pc-fv-mercedes-benz-eqe-0", -1, [695, 65], null, 0, "2027-01-09", 0, "", 0),
      SD("Mercedes-Benz", "G-Klass", "G-Klass 580 AMG Edition", null, "Diesel", 23441, 1500, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260886/pc-fv-mercedes-benz-g-class-0", -1, [695, 65], null, 0, "2027-01-09", 0, "", 0),
      SD("Mercedes-Benz", "GLA", "GLA 250+ Advanced Edition", null, "El", 5495, 1500, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260641/pc-fv-mercedes-benz-gla-0", -1, [695, 65], null, 0, "2027-01-09", 0, "", 0),
      SD("Mercedes-Benz", "GLA", "GLA Nya helelektriska GLA", null, "El", 5495, 1500, "Veho Bil", "", "https://www.vehobil.se/modeller/elektriska-gla/", -1, [695, 65], null, 0, null, 0, "Förhöjd första avgift kan krävas enligt villkoren. Finns hos: Stockholm/Uppsala/Karlstad/Örebro", 0),
      SD("Mercedes-Benz", "GLB", "GLB 200 Advanced Edition", "glb", "Bensin", 5995, 1500, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260781/pc-fv-mercedes-benz-glb-0", -1, [695, 65], null, 0, "2027-01-09", 0, "", 0),
      SD("Mercedes-Benz", "GLB", "GLB 250+ Advanced Edition", "glb", "El", 6495, 1500, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260846/pc-fv-mercedes-benz-glb-0", -1, [695, 65], null, 0, "2027-01-09", 0, "", 0),
      SD("Mercedes-Benz", "GLB", "GLB Nya helelektriska GLB", "glb", "El", 6495, 1500, "Veho Bil", "", "https://www.vehobil.se/modeller/helelektriska-glb/", -1, [695, 65], null, 0, null, 0, "Förhöjd första avgift kan krävas enligt villkoren. Finns hos: Stockholm/Uppsala/Karlstad/Örebro", 0),
      SD("Mercedes-Benz", "GLC", "GLC 300 4MATIC Advanced Edition", "glc", "El", 7995, 1500, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260638/pc-fv-mercedes-benz-glc-0", -1, [695, 65], null, 0, "2027-01-09", 0, "", 0),
      SD("Mercedes-Benz", "GLC", "GLC Nya helelektriska GLC", "glc", "El", 7995, 1500, "Veho Bil", "", "https://www.vehobil.se/modeller/glc/", -1, [695, 65], null, 0, null, 0, "Förhöjd första avgift kan krävas enligt villkoren. Finns hos: Stockholm/Uppsala/Karlstad/Örebro", 0),
      SD("Mercedes-Benz", "GLC", "GLC 220 d 4MATIC", "glc", "Diesel", 8495, 1500, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260643/pc-fv-mercedes-benz-glc-0", -1, [695, 65], null, 0, "2027-01-09", 0, "", 0),
      SD("Mercedes-Benz", "GLC", "GLC 300 4MATIC AMG Line SUV", "glc", "Bensin", 11277, 1500, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260645/pc-fv-mercedes-benz-glc-0", -1, [695, 65], null, 0, "2027-01-09", 0, "", 0),
      SD("MG", "MG4", "MG4 43 kWh comfort", "mg4", "El", 2995, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260913/pc-fv-mg-4-ev-urban-0", -1, null, null, 0, "2027-03-31", 0, "", 0),
      SD("MG", "MG4", "MG4 54 kWh comfort", "mg4", "El", 3795, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260915/pc-fv-mg-4-ev-urban-0", -1, null, null, 0, "2027-03-31", 0, "", 0),
      SD("MG", "MG4", "MG4 54 kWh Premium", "mg4", "El", 4250, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260914/pc-fv-mg-4-ev-urban-0", -1, null, null, 0, "2027-03-31", 0, "", 0),
      SD("MG", "MG4", "MG4 EV Urban Comfort 43 kWh", "mg4", "El", 2995, 1000, "MG (via Arval, nationellt pris)", "", "https://www.mg.se/campaign/mg4-ev-urban?offer=private-leasing-2", -1, null, null, 0, "2026-12-31", 0, "", 1),
      SD("MG", "S5", "S5 MGS5 EV Comfort 49 kWh", null, "El", 4295, 1000, "MG (via Arval, nationellt pris)", "", "https://www.mg.se/campaign/mgs5?offer=private-leasing-2", -1, null, null, 0, "2026-12-31", 0, "", 1),
      SD("MG", "S5", "S5 49 kWh Comfort", null, "El", 4295, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260916/pc-fv-mg-s5-0", -1, null, null, 0, "2027-03-31", 0, "", 0),
      SD("MG", "S5", "S5 64 kWh Luxury", null, "El", 4995, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260918/pc-fv-mg-s5-0", -1, null, null, 0, "2027-03-31", 0, "", 0),
      SD("MG", "S6", "S6 Luxury AWD", null, "El", 6995, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260920/pc-fv-mg-s6-0", -1, null, null, 0, "2027-03-31", 0, "", 0),
      SD("MINI", "Aceman", "Aceman SE", null, "El", 4695, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260907/pc-fv-mini-aceman-0", -1, [595, 55], null, 0, "2027-02-28", 0, "", 0),
      SD("MINI", "Aceman", "Aceman E", null, "El", 4695, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260906/pc-fv-mini-aceman-0", -1, [595, 55], null, 0, "2027-02-28", 0, "", 0),
      SD("MINI", "Cabrio", "Cabrio C", null, "Bensin", 4195, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260910/pc-fv-mini-cabrio-0", -1, [595, 55], null, 0, "2027-02-28", 0, "", 0),
      SD("MINI", "Cooper", "Cooper E", null, "El", 3995, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260893/pc-fv-mini-cooper-0", -1, [595, 55], null, 0, "2027-02-28", 0, "", 0),
      SD("MINI", "Cooper", "Cooper E inkl. Essential + XS utrustningspaket", null, "El", 3995, 1000, "Förenade Bil (BMW/MINI)", "", "https://forenadebil.se/mini-cooper/", -1, [595, 55], null, 0, "2027-02-28", 0, "Finns hos: Malmö/Lund/Helsingborg/Ängelholm/Kristianstad/Halmstad", 0),
      SD("MINI", "Cooper", "Cooper S", null, "Bensin", 2995, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260899/pc-fv-mini-cooper-s-0", -1, [595, 55], null, 0, "2027-02-28", 0, "", 0),
      SD("MINI", "Cooper", "Cooper S utrustad med Essential + XS paket", null, "Bensin", 2995, 1000, "Förenade Bil (BMW/MINI)", "", "https://forenadebil.se/mini-cooper-3dr/", 0, [595, 55], null, 0, "2026-12-31", 0, "Finns hos: Malmö/Lund/Helsingborg/Ängelholm/Kristianstad/Halmstad", 0),
      SD("MINI", "Cooper", "Cooper S", null, "Bensin", 3195, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260898/pc-fv-mini-cooper-s-0", -1, [595, 55], null, 0, "2027-02-28", 0, "", 0),
      SD("MINI", "Cooper", "Cooper S 5 dörrar utrustad med Essential + XS paket", null, "Bensin", 3195, 1000, "Förenade Bil (BMW/MINI)", "", "https://forenadebil.se/mini-cooper-s-5dr/", 0, [595, 55], null, 0, "2026-12-31", 0, "Finns hos: Malmö/Lund/Helsingborg/Ängelholm/Kristianstad/Halmstad", 0),
      SD("MINI", "Cooper", "Cooper SE inkl Essential + XS utrustningspaket", null, "El", 4395, 1000, "Förenade Bil (BMW/MINI)", "", "https://forenadebil.se/mini-cooper/", -1, [595, 55], null, 0, "2027-02-28", 0, "Finns hos: Malmö/Lund/Helsingborg/Ängelholm/Kristianstad/Halmstad", 0),
      SD("MINI", "Cooper", "Cooper x Paul Smith", null, "El", 4895, 1000, "Förenade Bil (BMW/MINI)", "", "https://forenadebil.se/mini-paul-smith/", -1, [595, 55], null, 0, "2027-02-28", 0, "Finns hos: Malmö/Lund/Helsingborg/Ängelholm/Kristianstad/Halmstad", 0),
      SD("MINI", "Countryman", "Countryman C", null, "Bensin", 3795, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260900/pc-fv-mini-countryman-0", -1, [595, 55], null, 0, "2027-02-28", 0, "", 0),
      SD("MINI", "Countryman", "Countryman Blackyard PRO", null, "Bensin", 3995, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/261548/pc-fv-mini-countryman-0", -1, [595, 55], null, 0, "2027-02-28", 0, "", 0),
      SD("MINI", "Countryman", "Countryman E", null, "El", 4495, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260884/pc-fv-mini-countryman-0", -1, [595, 55], null, 0, "2027-02-28", 0, "", 0),
      SD("MINI", "Countryman", "Countryman SE ALL4", null, "El", 4795, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260885/pc-fv-mini-countryman-0", -1, [595, 55], null, 0, "2027-02-28", 0, "", 0),
      SD("Mitsubishi", "Colt", "Colt Nya Mitsubishi Colt Invite Bensin 90 hk manuell", null, "Bensin", 2999, 1000, "Uppsala Bilgalleri", "Uppsala", "https://uppsalabilgalleri.se/erbjudanden/nya-mitsubishi-colt/", 0, null, null, 0, null, 0, "", 0),
      SD("Mitsubishi", "Colt", "Colt Nya Mitsubishi Colt Invite Bensin 90 hk manuell", null, "Bensin", 2999, 1000, "Dala Bilgalleri", "Borlänge", "https://dalabilgalleri.se/erbjudanden/nya-mitsubishi-colt/", 0, null, null, 0, null, 0, "", 0),
      SD("Mitsubishi", "Outlander", "Outlander Plug-In Hybrid AWD Automat Invite", null, "Laddhybrid", 3699, 1000, "Mitsubishi (via Ayvens)", "", "https://www.mitsubishi-motors.se/privatleasing/", 10000, null, null, 0, null, 0, "", 0),
      SD("Mitsubishi", "Outlander", "Outlander Plug-in Hybrid", null, "Laddhybrid", 3999, 1000, "Uppsala Bilgalleri", "Uppsala", "https://uppsalabilgalleri.se/erbjudanden/mitsubishi-outlander-2/", -1, null, null, 0, null, 0, "Försäkring tillkommer", 0),
      SD("Mitsubishi", "Outlander", "Outlander Plug-in Hybrid", null, "Laddhybrid", 3999, 1000, "Dala Bilgalleri", "Borlänge", "https://dalabilgalleri.se/erbjudanden/mitsubishi-outlander-2/", -1, null, null, 0, null, 0, "Försäkring tillkommer", 0),
      SD("Mitsubishi", "Outlander", "Outlander PHEV Invite", null, "Laddhybrid", 3999, 1000, "Svema Bil", "Karlstad", "https://www.svemabil.se/privatleasing.html", -1, null, null, 0, null, 0, "Obligatorisk försäkring 395 kr/mån tillkommer", 0),
      SD("Mitsubishi", "Outlander", "Outlander Plug-In Hybrid AWD Automat Intense", null, "Laddhybrid", 4099, 1000, "Mitsubishi (via Ayvens)", "", "https://www.mitsubishi-motors.se/privatleasing/", 10000, null, null, 0, null, 0, "", 0),
      SD("Mitsubishi", "Outlander", "Outlander Plug-In Hybrid AWD Automat Instyle", null, "Laddhybrid", 4299, 1000, "Mitsubishi (via Ayvens)", "", "https://www.mitsubishi-motors.se/privatleasing/", 10000, null, null, 0, null, 0, "", 0),
      SD("Mitsubishi", "Outlander", "Outlander Instyle PHEV 4WD", null, "Laddhybrid", 4599, 1000, "J BIL", "", "https://www.jbil.se/bilar/ime054/", -1, null, null, 0, null, 0, "Finns hos: Frölunda, Haninge, Jönköping, Lund, Sätra, Tagene, Täby, Vällingby, Väsby, Ängelholm", 0),
      SD("Mitsubishi", "Outlander", "Outlander Intense PHEV 4WD", null, "Laddhybrid", 4399, 1000, "J BIL", "", "https://www.jbil.se/bilar/ime074/", -1, null, null, 0, null, 0, "Finns hos: Frölunda, Haninge, Jönköping, Lund, Sätra, Tagene, Täby, Vällingby, Väsby, Ängelholm", 0),
      SD("Mitsubishi", "Outlander", "Outlander Invite PHEV 4WD", null, "Laddhybrid", 3999, 1000, "J BIL", "", "https://www.jbil.se/bilar/ime064/", -1, null, null, 0, null, 0, "Finns hos: Frölunda, Haninge, Jönköping, Lund, Sätra, Tagene, Täby, Vällingby, Väsby, Ängelholm", 0),
      SD("Mitsubishi", "Outlander", "Outlander Plug-In Hybrid Instyle", null, "Laddhybrid", 4599, 1000, "J BIL", "", "https://www.jbil.se/bilar/pl36-mitsubishi-outlander-plug-in-hybrid-instyle/", -1, null, null, 395, null, 0, "Ort: Alla anläggningar", 0),
      SD("Nissan", "Ariya", "ARIYA 63 kWh Advance (", null, "El", 6563, 1000, "RA Motor", "Kungsängen", "https://ramotor.se/kampanjer/privatleasing-nissan/", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Nissan", "Leaf", "LEAF 52 kWh Engage", null, "El", 3995, 1000, "RA Motor", "Kungsängen", "https://ramotor.se/kampanjer/privatleasing-nissan/", 0, [995, 59], null, 0, "2026-12-31", 0, "", 0),
      SD("Nissan", "Leaf", "Leaf Engage", null, "El", 4095, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260677/pc-fv-nissan-leaf-0", -1, [995, 59], null, 0, "2027-01-09", 0, "", 0),
      SD("Nissan", "Micra", "MICRA 40 kWh Engage", "micra", "El", 3995, 1000, "RA Motor", "Kungsängen", "https://ramotor.se/kampanjer/privatleasing-nissan/", 0, [995, 59], null, 0, "2026-12-31", 0, "", 0),
      SD("Nissan", "Micra", "Micra Engage", "micra", "El", 3995, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260740/pc-fv-nissan-micra-0", -1, [995, 59], null, 0, "2027-01-09", 0, "", 0),
      SD("Nissan", "Micra", "Micra Advance", "micra", "El", 4295, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260741/pc-fv-nissan-micra-0", -1, [995, 59], null, 0, "2027-01-09", 0, "", 0),
      SD("Nissan", "Micra", "Micra Evovle", "micra", "El", 4895, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260742/pc-fv-nissan-micra-0", -1, [995, 59], null, 0, "2027-01-09", 0, "", 0),
      SD("Nissan", "Qashqai", "Qashqai Xtronic Acenta", "qashqai", "Hybrid", 2995, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260667/pc-fv-nissan-qashqai-0", -1, [995, 59], null, 0, "2027-01-09", 0, "", 0),
      SD("Nissan", "Qashqai", "Qashqai Xtronic N-connecta", "qashqai", "Hybrid", 3177, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260668/pc-fv-nissan-qashqai-0", -1, [995, 59], null, 0, "2027-01-09", 0, "", 0),
      SD("Nissan", "Qashqai", "Qashqai Xtronic Tekna", "qashqai", "Hybrid", 3387, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260669/pc-fv-nissan-qashqai-0", -1, [995, 59], null, 0, "2027-01-09", 0, "", 0),
      SD("Nissan", "Qashqai", "Qashqai Xtronic Tekna Plus", "qashqai", "Hybrid", 3628, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260670/pc-fv-nissan-qashqai-0", -1, [995, 59], null, 0, "2027-01-09", 0, "", 0),
      SD("Nissan", "Qashqai", "Qashqai e-Power N-Connecta", "qashqai", "Hybrid", 3995, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260793/pc-fv-nissan-qashqai-0", -1, [995, 59], null, 0, "2027-01-09", 0, "", 0),
      SD("Nissan", "Qashqai", "Qashqai e-Power Acenta", "qashqai", "Hybrid", 3995, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260792/pc-fv-nissan-qashqai-0", -1, [995, 59], null, 0, "2027-01-09", 0, "", 0),
      SD("Nissan", "X-Trail", "X-Trail N-Trek", null, "Hybrid", 3988, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/266067/pc-fv-nissan-x-trail-0", -1, [995, 59], null, 0, "2027-01-09", 0, "", 0),
      SD("Nissan", "X-Trail", "X-Trail Tekna+", null, "Hybrid", 4291, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/266066/pc-fv-nissan-x-trail-0", -1, [995, 59], null, 0, "2027-01-09", 0, "", 0),
      SD("Nissan", "X-Trail", "X-Trail Acenta", null, "Hybrid", 4495, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260750/pc-fv-nissan-x-trail-0", -1, [995, 59], null, 0, "2027-01-09", 0, "", 0),
      SD("Nissan", "X-Trail", "X-Trail Tekna", null, "Hybrid", 5260, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260752/pc-fv-nissan-x-trail-0", -1, [995, 59], null, 0, "2027-01-09", 0, "", 0),
      SD("Nissan", "X-Trail", "X-Trail Acenta", null, "Hybrid", 5595, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260941/pc-fv-nissan-x-trail-0", -1, [995, 59], null, 0, "2027-01-09", 0, "", 0),
      SD("Opel", "Astra", "Astra Sports Tourer Electric GS", null, "El", 4999, 1000, "Bendt Bil Halmstad", "Halmstad", "https://www.bendtbil.se/bilar/privatleasing/privatleasing-i-lager/?marke=Opel&modell=Astra+Astra+Sports+Tourer+Electric+GS+Privatleasing+ink+f%c3%b6rs%c3%a4kring&reg=QJU825", -1, null, null, 0, null, 1, "", 0),
      SD("Opel", "Astra", "Astra Electric GS", null, "El", 4899, 1000, "J BIL", "", "https://www.jbil.se/bilar/pl36-opel-astra-electric-gs/", -1, null, null, 395, null, 0, "Ort: Alla anläggningar", 0),
      SD("Opel", "Astra", "Astra Plug-In Hybrid GS", null, "Laddhybrid", 4499, 1000, "J BIL", "", "https://www.jbil.se/bilar/pl36-opel-astra-plug-in-hybrid-gs/", -1, null, null, 395, null, 0, "Ort: Alla anläggningar", 0),
      SD("Opel", "Astra", "Astra Sports Tourer Electric GS", null, "El", 4999, 1000, "J BIL", "", "https://www.jbil.se/bilar/pl36-opel-astra-sports-tourer-electric-gs/", -1, null, null, 395, null, 0, "Ort: Alla anläggningar", 0),
      SD("Opel", "Astra", "Astra Sports Tourer Plug-In Hybrid GS", null, "Laddhybrid", 4699, 1000, "J BIL", "", "https://www.jbil.se/bilar/pl36-opel-astra-sports-tourer-plug-in-hybrid-gs/", -1, null, null, 395, null, 0, "Ort: Alla anläggningar", 0),
      SD("Opel", "Frontera", "Frontera Electric GS", null, "El", 2899, 1000, "Uppsala Bilgalleri", "Uppsala", "https://uppsalabilgalleri.se/erbjudanden/opel-frontera/", -1, null, null, 0, null, 0, "", 0),
      SD("Opel", "Frontera", "Frontera Electric GS", null, "El", 2899, 1000, "Dala Bilgalleri", "Borlänge", "https://dalabilgalleri.se/erbjudanden/opel-frontera/", -1, null, null, 0, null, 0, "", 0),
      SD("Opel", "Frontera", "Frontera Elbil", null, "El", 2899, 1000, "Bråviken Bil", "Norrköping", "https://bravikenbil.se/kampanjer/", -1, null, null, 0, null, 0, "Obligatorisk försäkring 395 kr/mån tillkommer", 0),
      SD("Opel", "Frontera", "Frontera Electric GS", null, "El", 2899, 1000, "Bråviken Bil", "Norrköping", "https://bravikenbil.se/begagnade-bilar/opel-frontera-18936649/", -1, null, null, 0, null, 1, "", 0),
      SD("Opel", "Frontera", "Frontera GS Electric Standard Range", null, "El", 2899, 1000, "Bendt Bil Halmstad", "Halmstad", "https://www.bendtbil.se/bilar/privatleasing/privatleasing-i-lager/?marke=Opel&modell=Frontera+Frontera+GS+Electric+Standard+Range+%2f+2899%3a-+Privatleasing&reg=SWB62A", -1, null, {"1500": 350, "2000": 700}, 0, null, 1, "Obligatorisk försäkring tillkommer: 395 kr/mån", 0),
      SD("Opel", "Frontera", "Frontera GS Electric 44 kWh", null, "El", 2899, 1000, "Deluxe Bil Varberg", "Varberg", "https://deluxebil.se/kop/#/objekt/18744900", -1, null, {"1500": 350, "2000": 700}, 0, null, 1, "", 0),
      SD("Opel", "Frontera", "Frontera Hybrid", null, "Hybrid", 3199, 1000, "Bråviken Bil", "Norrköping", "https://bravikenbil.se/kampanjer/", -1, null, null, 0, null, 0, "Obligatorisk försäkring 395 kr/mån tillkommer", 0),
      SD("Opel", "Frontera", "Frontera Electric Long Range GS", null, "El", 3199, 1000, "Bråviken Bil", "Norrköping", "https://bravikenbil.se/begagnade-bilar/opel-frontera-18936654/", -1, null, null, 0, null, 1, "", 0),
      SD("Opel", "Frontera", "Frontera Hybrid GS 145hk Aut", null, "Hybrid", 3299, 1000, "Deluxe Bil Varberg", "Varberg", "https://deluxebil.se/kop/#/objekt/18228093", -1, null, {"1500": 250, "2000": 550}, 0, null, 1, "", 0),
      SD("Opel", "Frontera", "Frontera GS Electric", null, "El", 2899, 1000, "J BIL", "", "https://www.jbil.se/bilar/pl36-opel-frontera-gs-electric/", -1, null, null, 395, null, 0, "Ort: Alla anläggningar", 0),
      SD("Opel", "Frontera", "Frontera GS Electric Long Range", null, "El", 3199, 1000, "J BIL", "", "https://www.jbil.se/bilar/pl36-opel-frontera-gs-electric-long-range/", -1, null, null, 395, null, 0, "Ort: Alla anläggningar", 0),
      SD("Opel", "Frontera", "Frontera GS Hybrid", null, "Hybrid", 3199, 1000, "J BIL", "", "https://www.jbil.se/bilar/pl36-opel-frontera-gs-hybrid/", -1, null, null, 0, null, 0, "Ort: Alla anläggningar", 0),
      SD("Opel", "Frontera", "Frontera GS Hybrid 145hk Aut", null, "Hybrid", 3299, 1000, "J BIL", "", "https://www.jbil.se/bilar/iop775/", -1, null, null, 0, null, 0, "Finns hos: Falkenberg, Frölunda, Haninge, Helsingborg, Jönköping, Kristianstad, Linköping, Lund, Norrtälje, Sätra, Tagene, Täby, Vällingby, Väsby, Ängelholm", 0),
      SD("Opel", "Frontera", "Frontera GS Long Range Electric", null, "El", 3299, 1000, "J BIL", "", "https://www.jbil.se/bilar/iop790/", -1, null, null, 0, null, 0, "Finns hos: Falkenberg, Helsingborg, Jönköping, Kristianstad, Ängelholm", 0),
      SD("Opel", "Grandland", "Grandland Grandland", null, "Hybrid", 3999, 1000, "J BIL", "", "https://www.jbil.se/bilar/pl36-opel-grandland-hybrid-grandland/", -1, null, null, 395, null, 0, "Ort: Alla anläggningar", 0),
      SD("Opel", "Grandland", "Grandland Plug-in Hybrid", null, "Laddhybrid", 4399, 1000, "Bråviken Bil", "Norrköping", "https://bravikenbil.se/kampanjer/", -1, null, null, 0, null, 0, "Obligatorisk försäkring 395 kr/mån tillkommer", 0),
      SD("Opel", "Grandland", "Grandland PHEV GS", null, "Laddhybrid", 4499, 1000, "Bråviken Bil", "Norrköping", "https://bravikenbil.se/begagnade-bilar/opel-grandland-18936778/", -1, null, null, 0, null, 1, "", 0),
      SD("Opel", "Grandland", "Grandland GS Plug-in Hybrid 195hk", null, "Laddhybrid", 4499, 1000, "Deluxe Bil Varberg", "Varberg", "https://deluxebil.se/kop/#/objekt/19049803", -1, null, {"1500": 300, "2000": 600}, 0, null, 1, "", 0),
      SD("Opel", "Grandland", "Grandland Elbil", null, "El", 5199, 1000, "Bråviken Bil", "Norrköping", "https://bravikenbil.se/kampanjer/", -1, null, null, 0, null, 0, "Obligatorisk försäkring 395 kr/mån tillkommer", 0),
      SD("Opel", "Grandland", "Grandland Electric GS", null, "El", 5199, 1000, "Bråviken Bil", "Norrköping", "https://bravikenbil.se/begagnade-bilar/opel-grandland-18936748/", -1, null, null, 0, null, 1, "", 0),
      SD("Opel", "Grandland", "Grandland Electric AWD GS", null, "El", 5399, 1000, "Bråviken Bil", "Norrköping", "https://bravikenbil.se/begagnade-bilar/opel-grandland-18936758/", -1, null, null, 0, null, 1, "", 0),
      SD("Opel", "Grandland", "Grandland Electric GS 4x4", null, "El", 5399, 1000, "J BIL", "", "https://www.jbil.se/bilar/pl36-opel-grandland-electric-gs-4x4/", -1, null, null, 395, null, 0, "Ort: Alla anläggningar", 0),
      SD("Opel", "Grandland", "Grandland Electric GS Standard Range", null, "El", 5199, 1000, "J BIL", "", "https://www.jbil.se/bilar/pl36-opel-grandland-electric-gs-standard-range/", -1, null, null, 395, null, 0, "Ort: Alla anläggningar", 0),
      SD("Opel", "Grandland", "Grandland Grandland GS", null, "Hybrid", 4299, 1000, "J BIL", "", "https://www.jbil.se/bilar/pl36-opel-grandland-hybrid-grandland-gs/", -1, null, null, 395, null, 0, "Ort: Alla anläggningar", 0),
      SD("Opel", "Grandland", "Grandland GS PHEV 195hk Aut", null, "Laddhybrid", 4399, 1000, "J BIL", "", "https://www.jbil.se/bilar/iop284/", -1, null, null, 0, null, 0, "Finns hos: Frölunda, Haninge, Linköping, Lund, Norrtälje, Sätra, Tagene, Täby, Vällingby, Väsby", 0),
      SD("Opel", "Grandland", "Grandland GS PHEV 195hk Aut", null, "Laddhybrid", 4499, 1000, "J BIL", "", "https://www.jbil.se/bilar/iop745/", -1, null, null, 0, null, 0, "Finns hos: Falkenberg, Helsingborg, Jönköping, Kristianstad, Ängelholm", 0),
      SD("Opel", "Grandland", "Grandland Plug-In Hybrid GS", null, "Laddhybrid", 4399, 1000, "J BIL", "", "https://www.jbil.se/bilar/pl36-opel-grandland-plug-in-hybrid-gs/", -1, null, null, 395, null, 0, "Ort: Alla anläggningar", 0),
      SD("Opel", "Grandland", "Grandland-e GS Electric Aut", null, "El", 5199, 1000, "J BIL", "", "https://www.jbil.se/bilar/iop750/", -1, null, null, 0, null, 0, "Finns hos: Falkenberg, Frölunda, Haninge, Helsingborg, Jönköping, Kristianstad, Linköping, Lund, Norrtälje, Sätra, Tagene, Täby, Vällingby, Väsby, Ängelholm", 0),
      SD("Opel", "Mokka", "Mokka Hybrid", null, "Hybrid", 3299, 1000, "Bråviken Bil", "Norrköping", "https://bravikenbil.se/kampanjer/", -1, null, null, 0, null, 0, "Obligatorisk försäkring 395 kr/mån tillkommer", 0),
      SD("Opel", "Mokka", "Mokka Elbil", null, "El", 3999, 1000, "Bråviken Bil", "Norrköping", "https://bravikenbil.se/kampanjer/", -1, null, null, 0, null, 0, "Obligatorisk försäkring 395 kr/mån tillkommer", 0),
      SD("Opel", "Mokka", "Mokka Electric GS", null, "El", 3999, 1000, "Bråviken Bil", "Norrköping", "https://bravikenbil.se/begagnade-bilar/opel-mokka-18936681/", -1, null, null, 0, null, 1, "", 0),
      SD("Opel", "Mokka", "Mokka Electric GS", null, "El", 3999, 1000, "J BIL", "", "https://www.jbil.se/bilar/pl36-opel-mokka-electric-gs/", -1, null, null, 395, null, 0, "Ort: Alla anläggningar", 0),
      SD("Opel", "Mokka", "Mokka GS Hybrid", null, "Hybrid", 3299, 1000, "J BIL", "", "https://www.jbil.se/bilar/pl36-opel-mokka-gs-hybrid/", -1, null, null, 395, null, 0, "Ort: Alla anläggningar", 0),
      SD("Opel", "Zafira", "Zafira GS BlueHDi 180hk 8-sits", null, "Diesel", 4999, 1000, "Deluxe Bil Varberg", "Varberg", "https://deluxebil.se/kop/#/objekt/18974490", -1, null, {"1500": 300, "2000": 640}, 0, null, 1, "", 0),
      SD("Opel", "Zafira", "Zafira GS", null, "Diesel", 3799, 1000, "J BIL", "", "https://www.jbil.se/bilar/pl36-opel-zafira-gs/", -1, null, null, 0, null, 0, "Ort: Alla anläggningar", 0),
      SD("Opel", "Zafira", "Zafira GS 180hk Aut", null, "Diesel", 4299, 1000, "J BIL", "", "https://www.jbil.se/bilar/iop795/", -1, null, null, 0, null, 0, "Finns hos: Falkenberg, Frölunda, Haninge, Helsingborg, Jönköping, Kristianstad, Linköping, Lund, Norrtälje, Sätra, Tagene, Täby, Vällingby, Väsby, Ängelholm", 0),
      SD("Opel", "Zafira", "Zafira VIP", null, "Diesel", 5699, 1000, "J BIL", "", "https://www.jbil.se/bilar/pl36-opel-zafira-vip/", -1, null, null, 0, null, 0, "Ort: Alla anläggningar", 0),
      SD("Peugeot", "2008", "2008 Style", "p2008", "Bensin", 2399, 1000, "Svema Bil", "Karlstad", "https://www.svemabil.se/privatleasing.html", 0, null, null, 0, null, 0, "Obligatorisk försäkring 395 kr/mån tillkommer", 0),
      SD("Peugeot", "2008", "2008 Bensin", "p2008", "Bensin", 2499, 1000, "Bråviken Bil", "Norrköping", "https://bravikenbil.se/kampanjer/", -1, null, null, 0, null, 0, "Obligatorisk försäkring 395 kr/mån tillkommer", 0),
      SD("Peugeot", "2008", "2008 Style Bensin", "p2008", "Bensin", 2499, 0, "Aros Auto", "Västerås", "https://arosauto.se/privatleasing-fr-2-499-kr-kampanj/", 0, null, null, 0, null, 0, "", 0),
      SD("Peugeot", "2008", "2008 STYLE 100hk PT", "p2008", "Bensin", 2499, 1000, "Deluxe Bil Varberg", "Varberg", "https://deluxebil.se/kop/#/objekt/18735025", -1, null, {"1500": 350, "2000": 700}, 0, null, 1, "", 0),
      SD("Peugeot", "2008", "2008 Allure Hybrid", "p2008", "Hybrid", 2599, 1000, "Svema Bil", "Karlstad", "https://www.svemabil.se/privatleasing.html", 0, null, null, 0, null, 0, "Obligatorisk försäkring 395 kr/mån tillkommer", 0),
      SD("Peugeot", "2008", "2008 Nya Peugeot 2008 Style", "p2008", "Bensin", 2699, 1000, "Uppsala Bilgalleri", "Uppsala", "https://uppsalabilgalleri.se/erbjudanden/nya-peugeot-2008-2/", -1, null, null, 0, null, 0, "", 0),
      SD("Peugeot", "2008", "2008 Hybrid", "p2008", "Hybrid", 2699, 1000, "Uppsala Bilgalleri", "Uppsala", "https://uppsalabilgalleri.se/erbjudanden/nya-peugeot-2008/", -1, null, null, 0, null, 0, "", 0),
      SD("Peugeot", "2008", "2008 Hybrid", "p2008", "Hybrid", 2699, 1000, "Dala Bilgalleri", "Borlänge", "https://dalabilgalleri.se/erbjudanden/nya-peugeot-2008/", -1, null, null, 0, null, 0, "", 0),
      SD("Peugeot", "2008", "2008 GT Hybrid", "p2008", "Hybrid", 2699, 1000, "Svema Bil", "Karlstad", "https://www.svemabil.se/privatleasing.html", 0, null, null, 0, null, 0, "Obligatorisk försäkring 395 kr/mån tillkommer", 0),
      SD("Peugeot", "2008", "2008 Allure Hybrid", "p2008", "Hybrid", 2699, 0, "Aros Auto", "Västerås", "https://arosauto.se/privatleasing-fr-2-499-kr-kampanj/", 0, null, null, 0, null, 0, "", 0),
      SD("Peugeot", "2008", "2008 Hybrid", "p2008", "Hybrid", 2699, 0, "Bilkompani Karlskrona", "Karlskrona", "https://bilar.bilkompani.se/peugeot-2008-hybrid-privatleasing-fran-2699-fast-pris-serviceavtal/QML743", -1, null, null, 0, null, 1, "", 0),
      SD("Peugeot", "2008", "2008 Hybrid", "p2008", "Hybrid", 2699, 0, "Bilkompani Karlskrona", "Karlskrona", "https://bilar.bilkompani.se/peugeot-2008-hybrid-privatleasing-2699-fast-pris-serviceavtal/QLO283", -1, null, null, 0, null, 1, "", 0),
      SD("Peugeot", "2008", "2008 ALLURE Hybrid 145hk Aut", "p2008", "Hybrid", 2699, 1000, "Deluxe Bil Varberg", "Varberg", "https://deluxebil.se/kop/#/objekt/19038206", -1, null, {"1500": 350, "2000": 700}, 0, null, 1, "", 0),
      SD("Peugeot", "2008", "2008 GT Hybrid", "p2008", "Hybrid", 2799, 0, "Aros Auto", "Västerås", "https://arosauto.se/privatleasing-fr-2-499-kr-kampanj/", 0, null, null, 0, null, 0, "", 0),
      SD("Peugeot", "2008", "2008 GT Hybrid", "p2008", "Hybrid", 2799, 0, "Bilkompani Karlskrona", "Karlskrona", "https://bilar.bilkompani.se/peugeot-2008-gt-hybrid-privatleasing-fran-2799krman-lagerbil/QIT008", -1, null, null, 0, null, 1, "", 0),
      SD("Peugeot", "2008", "2008 GT Hybrid 145 Aut", "p2008", "Hybrid", 2799, 1000, "Deluxe Bil Varberg", "Varberg", "https://deluxebil.se/kop/#/objekt/18231880", -1, null, {"1500": 350, "2000": 700}, 0, null, 1, "", 0),
      SD("Peugeot", "2008", "2008 Elbil", "p2008", "El", 3899, 1000, "Bråviken Bil", "Norrköping", "https://bravikenbil.se/kampanjer/", -1, null, null, 0, null, 0, "Obligatorisk försäkring 395 kr/mån tillkommer", 0),
      SD("Peugeot", "2008", "2008 Allure Hybrid", "p2008", "Hybrid", 2599, 1000, "J BIL", "", "https://www.jbil.se/bilar/pl36-peugeot-2008-allure-hybrid/", -1, null, null, 395, null, 0, "Ort: Alla anläggningar", 0),
      SD("Peugeot", "2008", "2008 Allure Hybrid 145hk Aut", "p2008", "Hybrid", 2699, 1000, "J BIL", "", "https://www.jbil.se/bilar/ipe435/", -1, null, null, 0, null, 0, "Finns hos: Falkenberg, Frölunda, Haninge, Helsingborg, Jönköping, Kristianstad, Linköping, Lund, Norrtälje, Sätra, Tagene, Täby, Vällingby, Väsby, Ängelholm", 0),
      SD("Peugeot", "2008", "2008 Allure Hybrid 145hk Aut", "p2008", "Hybrid", 2799, 1000, "J BIL", "", "https://www.jbil.se/bilar/puj08c/", -1, null, null, 0, null, 0, "Finns hos: Falkenberg, Frölunda, Haninge, Helsingborg, Jönköping, Kristianstad, Linköping, Lund, Norrtälje, Sätra, Tagene, Täby, Vällingby, Väsby, Ängelholm", 0),
      SD("Peugeot", "2008", "2008 GT Hybrid", "p2008", "Hybrid", 2699, 1000, "J BIL", "", "https://www.jbil.se/bilar/pl36-peugeot-2008-gt-hybrid/", -1, null, null, 395, null, 0, "Ort: Alla anläggningar", 0),
      SD("Peugeot", "2008", "2008 GT Hybrid 145hk Aut", "p2008", "Hybrid", 2799, 1000, "J BIL Haninge", "Haninge", "https://www.jbil.se/bilar/rcy98a/", -1, null, null, 0, null, 0, "", 0),
      SD("Peugeot", "2008", "2008 GT PureTech 130hk Aut", "p2008", "Bensin", 2999, 1000, "J BIL", "", "https://www.jbil.se/bilar/bhj09k/", -1, null, null, 0, null, 0, "Finns hos: Frölunda, Haninge, Lund, Sätra, Täby, Ängelholm", 0),
      SD("Peugeot", "2008", "2008 Style PureTech", "p2008", "Bensin", 2399, 1000, "J BIL", "", "https://www.jbil.se/bilar/pl36-peugeot-2008-style-puretech/", -1, null, null, 395, null, 0, "Ort: Alla anläggningar", 0),
      SD("Peugeot", "2008", "2008 Style PureTech 100hk", "p2008", "Bensin", 2499, 1000, "J BIL", "", "https://www.jbil.se/bilar/ipe365/", -1, null, null, 0, null, 0, "Finns hos: Falkenberg, Frölunda, Haninge, Helsingborg, Jönköping, Kristianstad, Linköping, Lund, Norrtälje, Sätra, Tagene, Täby, Vällingby, Väsby, Ängelholm", 0),
      SD("Peugeot", "3008", "3008 GT HYBRID", "p3008", "Hybrid", 3099, 1000, "Svema Bil", "Karlstad", "https://www.svemabil.se/privatleasing.html", 0, null, null, 0, null, 0, "Obligatorisk försäkring 395 kr/mån tillkommer", 0),
      SD("Peugeot", "3008", "3008 GT Hybrid", "p3008", "Hybrid", 3099, 1000, "Borås Bil", "", "https://borasbil.se/peugeot/privatleasing", -1, null, null, 0, null, 0, "Obligatorisk försäkring via Ayvens tillkommer, 395 kr/mån", 0),
      SD("Peugeot", "3008", "3008 Nya Peugeot 3008 GT Hybrid", "p3008", "Hybrid", 3199, 1000, "Uppsala Bilgalleri", "Uppsala", "https://uppsalabilgalleri.se/erbjudanden/nya-peugeot-3008-2/", -1, null, null, 0, null, 0, "", 0),
      SD("Peugeot", "3008", "3008 Nya Peugeot 3008 GT Hybrid", "p3008", "Hybrid", 3199, 1000, "Dala Bilgalleri", "Borlänge", "https://dalabilgalleri.se/erbjudanden/nya-peugeot-3008-2/", -1, null, null, 0, null, 0, "", 0),
      SD("Peugeot", "3008", "3008 Hybrid", "p3008", "Hybrid", 3199, 1000, "Bråviken Bil", "Norrköping", "https://bravikenbil.se/kampanjer/", -1, null, null, 0, null, 0, "Obligatorisk försäkring 395 kr/mån tillkommer", 0),
      SD("Peugeot", "3008", "3008 GT Hybrid AUT", "p3008", "Hybrid", 3199, 0, "Aros Auto", "Västerås", "https://arosauto.se/privatleasing-fr-2-499-kr-kampanj/", 0, null, null, 0, null, 0, "", 0),
      SD("Peugeot", "3008", "3008 GT Hybrid", "p3008", "Hybrid", 3199, 0, "Bilkompani Karlskrona", "Karlskrona", "https://bilar.bilkompani.se/peugeot-3008-gt-hybrid-privatleasing-fran-3199-krmanad/QLO280", -1, null, null, 0, null, 1, "", 0),
      SD("Peugeot", "3008", "3008 GT Hybrid 145hk", "p3008", "Hybrid", 3199, 1000, "Deluxe Bil Varberg", "Varberg", "https://deluxebil.se/kop/#/objekt/17851260", -1, null, {"1500": 200, "2000": 400}, 0, null, 1, "", 0),
      SD("Peugeot", "3008", "3008 GT Plug-In Hybrid", "p3008", "Laddhybrid", 4999, 1000, "Svema Bil", "Karlstad", "https://www.svemabil.se/privatleasing.html", 0, null, null, 0, null, 0, "Obligatorisk försäkring 395 kr/mån tillkommer", 0),
      SD("Peugeot", "3008", "3008 Elbil", "p3008", "El", 4999, 1000, "Bråviken Bil", "Norrköping", "https://bravikenbil.se/kampanjer/", -1, null, null, 0, null, 0, "Obligatorisk försäkring 395 kr/mån tillkommer", 0),
      SD("Peugeot", "3008", "3008 GT Plug-in Hybrid AUT", "p3008", "Laddhybrid", 4999, 1000, "Bråviken Bil", "Norrköping", "https://bravikenbil.se/begagnade-bilar/peugeot-3008-18936419/", -1, null, null, 0, null, 1, "", 0),
      SD("Peugeot", "3008", "3008 GT Plug-in hybrid", "p3008", "Laddhybrid", 4999, 0, "Aros Auto", "Västerås", "https://arosauto.se/privatleasing-fr-2-499-kr-kampanj/", 0, null, null, 0, null, 0, "", 0),
      SD("Peugeot", "3008", "3008 GT Plug-in Hybrid / Adaptiv Farthållare", "p3008", "Laddhybrid", 4999, 1000, "Bendt Bil Halmstad", "Halmstad", "https://www.bendtbil.se/bilar/privatleasing/privatleasing-i-lager/?marke=Peugeot&modell=3008+3008+GT+Plug-in+Hybrid+%2f+Adaptiv+Farth%c3%a5llare+%2f+4999%3a-%2fm%c3%a5n&reg=QNL514", -1, null, {"1500": 350, "2000": 700}, 0, null, 1, "Obligatorisk försäkring tillkommer: 395 kr", 0),
      SD("Peugeot", "3008", "3008 GT Plug-in Hybrid 225hk", "p3008", "Laddhybrid", 4999, 1000, "Deluxe Bil Varberg", "Varberg", "https://deluxebil.se/kop/#/objekt/18949512", -1, null, {"1500": 350, "2000": 700}, 0, null, 1, "", 0),
      SD("Peugeot", "3008", "3008 GT Hybrid", "p3008", "Hybrid", 3099, 1000, "J BIL", "", "https://www.jbil.se/bilar/pl36-nya-peugeot-3008-gt-hybrid/", -1, null, null, 395, null, 0, "Ort: Alla anläggningar", 0),
      SD("Peugeot", "3008", "3008 GT PHEV 195hk", "p3008", "Laddhybrid", 4999, 1000, "J BIL", "", "https://www.jbil.se/bilar/ipe605/", -1, null, null, 0, null, 0, "Finns hos: Falkenberg, Frölunda, Haninge, Helsingborg, Jönköping, Kristianstad, Linköping, Lund, Norrtälje, Sätra, Tagene, Täby, Vällingby, Väsby, Ängelholm", 0),
      SD("Peugeot", "3008", "3008 GT Plug-In Hybrid", "p3008", "Laddhybrid", 4999, 1000, "J BIL", "", "https://www.jbil.se/bilar/pl36-nya-peugeot-3008-gt-plug-in-hybrid/", -1, null, null, 395, null, 0, "Ort: Alla anläggningar", 0),
      SD("Peugeot", "3008", "3008 GT Ultimate Hybrid", "p3008", "Hybrid", 3599, 1000, "J BIL", "", "https://www.jbil.se/bilar/pl36-nya-peugeot-3008-gt-ultimate-hybrid/", -1, null, null, 395, null, 0, "Ort: Alla anläggningar", 0),
      SD("Peugeot", "3008", "3008 GT Ultimate Plug-In Hybrid", "p3008", "Laddhybrid", 5499, 1000, "J BIL", "", "https://www.jbil.se/bilar/pl36-nya-peugeot-3008-gt-ultimate-plug-in-hybrid/", -1, null, null, 395, null, 0, "Ort: Alla anläggningar", 0),
      SD("Peugeot", "408", "408 GT Hybrid Aut", null, "Hybrid", 3299, 1000, "Uppsala Bilgalleri", "Uppsala", "https://uppsalabilgalleri.se/erbjudanden/peugeot-408-2/", -1, null, null, 0, null, 0, "", 0),
      SD("Peugeot", "408", "408 GT Hybrid Aut", null, "Hybrid", 3299, 1000, "Dala Bilgalleri", "Borlänge", "https://dalabilgalleri.se/erbjudanden/peugeot-408-2/", -1, null, null, 0, null, 0, "", 0),
      SD("Peugeot", "408", "408 GT Hybrid", null, "Hybrid", 3299, 1000, "Svema Bil", "Karlstad", "https://www.svemabil.se/privatleasing.html", 0, null, null, 0, null, 0, "Obligatorisk försäkring 395 kr/mån tillkommer", 0),
      SD("Peugeot", "408", "408 Hybrid", null, "Hybrid", 3299, 1000, "Bråviken Bil", "Norrköping", "https://bravikenbil.se/kampanjer/", -1, null, null, 0, null, 0, "Obligatorisk försäkring 395 kr/mån tillkommer", 0),
      SD("Peugeot", "408", "408 GT Hybrid", null, "Hybrid", 3299, 0, "Aros Auto", "Västerås", "https://arosauto.se/privatleasing-fr-2-499-kr-kampanj/", 0, null, null, 0, null, 0, "", 0),
      SD("Peugeot", "408", "408 GT Hybrid 145hk Aut", null, "Hybrid", 3299, 1000, "Deluxe Bil Varberg", "Varberg", "https://deluxebil.se/kop/#/objekt/19157026", -1, null, {"1500": 400, "2000": 800}, 0, null, 1, "", 0),
      SD("Peugeot", "408", "408 GT Exclusive Hybrid", null, "Hybrid", 3599, 0, "Aros Auto", "Västerås", "https://arosauto.se/privatleasing-fr-2-499-kr-kampanj/", 0, null, null, 0, null, 0, "", 0),
      SD("Peugeot", "408", "408 GT Exclusive Hybrid – 36 mån", null, "Hybrid", 3599, 1000, "J BIL", "", "https://www.jbil.se/bilar/pl36-peugeot-408-gt-exclusive-hybrid/", -1, null, null, 395, null, 0, "Ort: Alla anläggningar", 0),
      SD("Peugeot", "408", "408 GT Hybrid – 36 mån", null, "Hybrid", 3299, 1000, "J BIL", "", "https://www.jbil.se/bilar/pl36-peugeot-408-gt-hybrid/", -1, null, null, 395, null, 0, "Ort: Alla anläggningar", 0),
      SD("Peugeot", "5008", "5008 GT Hybrid", "p5008", "Hybrid", 3299, 1000, "Svema Bil", "Karlstad", "https://www.svemabil.se/privatleasing.html", 0, null, null, 0, null, 0, "Obligatorisk försäkring 395 kr/mån tillkommer", 0),
      SD("Peugeot", "5008", "5008 GT Hybrid", "p5008", "Hybrid", 3299, 1000, "Borås Bil", "", "https://borasbil.se/peugeot/privatleasing", -1, null, null, 0, null, 0, "Obligatorisk försäkring via Ayvens tillkommer, 395 kr/mån", 0),
      SD("Peugeot", "5008", "5008 GT Hybrid Aut 7-sits", "p5008", "Hybrid", 3299, 1000, "Deluxe Bil Varberg", "Varberg", "https://deluxebil.se/kop/#/objekt/18532564", -1, null, {"1500": 200, "2000": 400}, 0, "2026-12-31", 1, "", 0),
      SD("Peugeot", "5008", "5008 Hybrid", "p5008", "Hybrid", 3399, 1000, "Bråviken Bil", "Norrköping", "https://bravikenbil.se/kampanjer/", -1, null, null, 0, null, 0, "Obligatorisk försäkring 395 kr/mån tillkommer", 0),
      SD("Peugeot", "5008", "5008 GT Hybrid AUT", "p5008", "Hybrid", 3399, 0, "Aros Auto", "Västerås", "https://arosauto.se/privatleasing-fr-2-499-kr-kampanj/", 0, null, null, 0, null, 0, "", 0),
      SD("Peugeot", "5008", "5008 Nya Peugeot 5008 Allure Hybrid AUT", "p5008", "Hybrid", 3899, 1000, "Uppsala Bilgalleri", "Uppsala", "https://uppsalabilgalleri.se/erbjudanden/nya-peugeot-5008/", -1, null, null, 0, null, 0, "", 0),
      SD("Peugeot", "5008", "5008 GT Plug-In Hybrid", "p5008", "Laddhybrid", 4999, 1000, "Svema Bil", "Karlstad", "https://www.svemabil.se/privatleasing.html", 0, null, null, 0, null, 0, "Obligatorisk försäkring 395 kr/mån tillkommer", 0),
      SD("Peugeot", "5008", "5008 Elbil", "p5008", "El", 4999, 1000, "Bråviken Bil", "Norrköping", "https://bravikenbil.se/kampanjer/", -1, null, null, 0, null, 0, "Obligatorisk försäkring 395 kr/mån tillkommer", 0),
      SD("Peugeot", "5008", "5008 GT Plug-in Hybrid AUT 7-Sits", "p5008", "Laddhybrid", 4999, 1000, "Bråviken Bil", "Norrköping", "https://bravikenbil.se/begagnade-bilar/peugeot-5008-18936478/", -1, null, null, 0, null, 1, "", 0),
      SD("Peugeot", "5008", "5008 GT Plug-in hybrid", "p5008", "Laddhybrid", 4999, 0, "Aros Auto", "Västerås", "https://arosauto.se/privatleasing-fr-2-499-kr-kampanj/", 0, null, null, 0, null, 0, "", 0),
      SD("Peugeot", "5008", "5008 GT Plug-in Hybrid 225Hk / leasing fr", "p5008", "Laddhybrid", 4999, 1000, "Bendt Bil Halmstad", "Halmstad", "https://www.bendtbil.se/bilar/privatleasing/privatleasing-i-lager/?marke=Peugeot&modell=5008+5008+GT+Plug-in+Hybrid+225Hk+%2f+leasing+fr+4999%3a-%2fm%c3%a5n+7-Sits&reg=QNL486", -1, null, null, 0, null, 1, "", 0),
      SD("Peugeot", "5008", "5008 GT Plug-in Hybrid 85km 7-sits", "p5008", "Laddhybrid", 4999, 1000, "Deluxe Bil Varberg", "Varberg", "https://deluxebil.se/kop/#/objekt/18951217", -1, null, {"1500": 450, "2000": 900}, 0, null, 1, "", 0),
      SD("Peugeot", "5008", "5008 GT Hybrid", "p5008", "Hybrid", 3299, 1000, "J BIL", "", "https://www.jbil.se/bilar/pl36-peugeot-5008-gt-hybrid/", -1, null, null, 395, null, 0, "Ort: Alla anläggningar", 0),
      SD("Peugeot", "5008", "5008 GT PHEV 195hk", "p5008", "Laddhybrid", 4999, 1000, "J BIL", "", "https://www.jbil.se/bilar/ipe695/", -1, null, null, 0, null, 0, "Finns hos: Falkenberg, Frölunda, Haninge, Helsingborg, Jönköping, Kristianstad, Linköping, Lund, Norrtälje, Sätra, Tagene, Täby, Vällingby, Väsby, Ängelholm", 0),
      SD("Peugeot", "5008", "5008 GT Plug-In Hybrid", "p5008", "Laddhybrid", 4999, 1000, "J BIL", "", "https://www.jbil.se/bilar/pl36-peugeot-5008-gt-plug-in-hybrid/", -1, null, null, 395, null, 0, "Ort: Alla anläggningar", 0),
      SD("Peugeot", "5008", "5008 GT Ultimate Hybrid", "p5008", "Hybrid", 3799, 1000, "J BIL", "", "https://www.jbil.se/bilar/pl36-peugeot-5008-gt-ultimate-hybrid/", -1, null, null, 395, null, 0, "Ort: Alla anläggningar", 0),
      SD("Peugeot", "5008", "5008 GT Ultimate Hybrid 145hk", "p5008", "Hybrid", 3899, 1000, "J BIL", "", "https://www.jbil.se/bilar/ipe175/", -1, null, null, 0, null, 0, "Finns hos: Falkenberg, Frölunda, Haninge, Helsingborg, Jönköping, Kristianstad, Linköping, Lund, Norrtälje, Sätra, Tagene, Täby, Vällingby, Väsby, Ängelholm", 0),
      SD("Peugeot", "5008", "5008 GT Ultimate Plug-In Hybrid", "p5008", "Laddhybrid", 5499, 1000, "J BIL", "", "https://www.jbil.se/bilar/pl36-peugeot-5008-gt-ultimate-plug-in-hybrid/", -1, null, null, 395, null, 0, "Ort: Alla anläggningar", 0),
      SD("Peugeot", "e-2008", "E-2008 GT", "pe2008", "El", 3899, 0, "Aros Auto", "Västerås", "https://arosauto.se/privatleasing-fr-2-499-kr-kampanj/", 0, null, null, 0, null, 0, "", 0),
      SD("Peugeot", "e-2008", "E-2008 GT", "pe2008", "El", 3899, 1000, "J BIL", "", "https://www.jbil.se/bilar/pl36-peugeot-e-2008-gt/", -1, null, null, 395, null, 0, "Ort: Alla anläggningar", 0),
      SD("Peugeot", "3008", "3008 E-3008 GT Standard Range", "p3008", "El", 4999, 0, "Aros Auto", "Västerås", "https://arosauto.se/privatleasing-fr-2-499-kr-kampanj/", 0, null, null, 0, null, 0, "", 0),
      SD("Peugeot", "3008", "3008 E-3008 GT 4×4", "p3008", "El", 5499, 0, "Aros Auto", "Västerås", "https://arosauto.se/privatleasing-fr-2-499-kr-kampanj/", 0, null, null, 0, null, 0, "", 0),
      SD("Peugeot", "3008", "3008 E-3008 GT 4x4", "p3008", "El", 5499, 1000, "J BIL", "", "https://www.jbil.se/bilar/pl36-nya-peugeot-e-3008-gt-4x4/", -1, null, null, 395, null, 0, "Ort: Alla anläggningar", 0),
      SD("Peugeot", "3008", "3008 E-3008 GT Long Range", "p3008", "El", 6899, 1000, "J BIL", "", "https://www.jbil.se/bilar/pl36-nya-peugeot-e-3008-gt-long-range/", -1, null, null, 395, null, 0, "Ort: Alla anläggningar", 0),
      SD("Peugeot", "3008", "3008 E-3008 GT Standard Range", "p3008", "El", 4999, 1000, "J BIL", "", "https://www.jbil.se/bilar/pl36-nya-peugeot-e-3008-gt-standard-range/", -1, null, null, 395, null, 0, "Ort: Alla anläggningar", 0),
      SD("Peugeot", "3008", "3008 E-3008 GT Ultimate 4x4", "p3008", "El", 5999, 1000, "J BIL", "", "https://www.jbil.se/bilar/pl36-nya-peugeot-e-3008-gt-ultimate-4x4/", -1, null, null, 395, null, 0, "Ort: Alla anläggningar", 0),
      SD("Peugeot", "3008", "3008 E-3008 GT Ultimate Long Range", "p3008", "El", 7399, 1000, "J BIL", "", "https://www.jbil.se/bilar/pl36-nya-peugeot-e-3008-gt-ultimate-long-range/", -1, null, null, 395, null, 0, "Ort: Alla anläggningar", 0),
      SD("Peugeot", "3008", "3008 E-3008 GT Ultimate Standard Range", "p3008", "El", 5499, 1000, "J BIL", "", "https://www.jbil.se/bilar/pl36-nya-peugeot-e-3008-gt-ultimate-standard-range/", -1, null, null, 395, null, 0, "Ort: Alla anläggningar", 0),
      SD("Peugeot", "5008", "5008 E-5008 GT Standard Range", "p5008", "El", 4999, 0, "Aros Auto", "Västerås", "https://arosauto.se/privatleasing-fr-2-499-kr-kampanj/", 0, null, null, 0, null, 0, "", 0),
      SD("Peugeot", "5008", "5008 E-5008 GT 4×4", "p5008", "El", 5499, 0, "Aros Auto", "Västerås", "https://arosauto.se/privatleasing-fr-2-499-kr-kampanj/", 0, null, null, 0, null, 0, "", 0),
      SD("Peugeot", "5008", "5008 E-5008 GT 4x4", "p5008", "El", 5499, 1000, "J BIL", "", "https://www.jbil.se/bilar/pl36-peugeot-e-5008-gt-4x4/", -1, null, null, 395, null, 0, "Ort: Alla anläggningar", 0),
      SD("Peugeot", "5008", "5008 E-5008 GT Long Range", "p5008", "El", 6499, 1000, "J BIL", "", "https://www.jbil.se/bilar/pl36-peugeot-e-5008-gt-long-range/", -1, null, null, 395, null, 0, "Ort: Alla anläggningar", 0),
      SD("Peugeot", "5008", "5008 E-5008 GT Standard Range", "p5008", "El", 4999, 1000, "J BIL", "", "https://www.jbil.se/bilar/pl36-peugeot-e-5008-gt-standard-range/", -1, null, null, 395, null, 0, "Ort: Alla anläggningar", 0),
      SD("Peugeot", "5008", "5008 E-5008 GT Ultimate 4x4", "p5008", "El", 5999, 1000, "J BIL", "", "https://www.jbil.se/bilar/pl36-peugeot-e-5008-gt-ultimate-4x4/", -1, null, null, 395, null, 0, "Ort: Alla anläggningar", 0),
      SD("Peugeot", "5008", "5008 E-5008 GT Ultimate Long Range", "p5008", "El", 6999, 1000, "J BIL", "", "https://www.jbil.se/bilar/pl36-peugeot-e-5008-gt-ultimate-long-range/", -1, null, null, 395, null, 0, "Ort: Alla anläggningar", 0),
      SD("Peugeot", "5008", "5008 E-5008 GT Ultimate Standard Range", "p5008", "El", 5499, 1000, "J BIL", "", "https://www.jbil.se/bilar/pl36-peugeot-e-5008-gt-ultimate-standard-range/", -1, null, null, 395, null, 0, "Ort: Alla anläggningar", 0),
      SD("Peugeot", "Traveller", "Traveller Active", null, "Diesel", 5499, 1000, "Svema Bil", "Karlstad", "https://www.svemabil.se/privatleasing.html", 0, null, null, 0, null, 0, "Obligatorisk försäkring 395 kr/mån tillkommer", 0),
      SD("Peugeot", "Traveller", "Traveller Active Diesel", null, "Diesel", 5499, 0, "Aros Auto", "Västerås", "https://arosauto.se/privatleasing-fr-2-499-kr-kampanj/", 0, null, null, 0, null, 0, "", 0),
      SD("Peugeot", "Traveller", "Traveller Allure Diesel", null, "Diesel", 6499, 0, "Aros Auto", "Västerås", "https://arosauto.se/privatleasing-fr-2-499-kr-kampanj/", 0, null, null, 0, null, 0, "", 0),
      SD("Peugeot", "Traveller", "Traveller Active BlueHDi", null, "Diesel", 5499, 1000, "J BIL", "", "https://www.jbil.se/bilar/pl36-traveller-active-bluehdi/", -1, null, null, 0, null, 0, "Ort: Alla anläggningar", 0),
      SD("Peugeot", "Traveller", "Traveller Allure BlueHDi", null, "Diesel", 6499, 1000, "J BIL", "", "https://www.jbil.se/bilar/pl36-traveller-allure-bluehdi/", -1, null, null, 0, null, 0, "Ort: Alla anläggningar", 0),
      SD("Peugeot", "e-2008", "e-2008 GT 100% Elektrisk", "pe2008", "El", 3899, 1000, "Svema Bil", "Karlstad", "https://www.svemabil.se/privatleasing.html", 0, null, null, 0, null, 0, "Obligatorisk försäkring 395 kr/mån tillkommer", 0),
      SD("Peugeot", "e-2008", "E-2008 GT Edition", "pe2008", "El", 3899, 1000, "Bråviken Bil", "Norrköping", "https://bravikenbil.se/begagnade-bilar/peugeot-e-2008-18936342/", -1, null, null, 0, null, 1, "", 0),
      SD("Peugeot", "e-2008", "e-2008 GT", "pe2008", "El", 3899, 0, "Bilkompani Karlskrona", "Karlskrona", "https://bilar.bilkompani.se/peugeot-e-2008-gt-privatleasing-156hk-54kwh-ink-serviceavtal/QNL554", -1, null, null, 0, null, 1, "", 0),
      SD("Peugeot", "e-2008", "e-2008 E-2008 GT 156hk 406km", "pe2008", "El", 3899, 1000, "Deluxe Bil Varberg", "Varberg", "https://deluxebil.se/kop/#/objekt/18948585", -1, null, {"1500": 350, "2000": 700}, 0, null, 1, "", 0),
      SD("Peugeot", "3008", "3008 e-3008 GT 100% Elektrisk", "p3008", "El", 4999, 1000, "Svema Bil", "Karlstad", "https://www.svemabil.se/privatleasing.html", 0, null, null, 0, null, 0, "Obligatorisk försäkring 395 kr/mån tillkommer", 0),
      SD("Peugeot", "3008", "3008 E-3008 GT", "p3008", "El", 4999, 1000, "Bråviken Bil", "Norrköping", "https://bravikenbil.se/begagnade-bilar/peugeot-e-3008-18936387/", -1, null, null, 0, null, 1, "", 0),
      SD("Peugeot", "3008", "3008 e-3008 GT", "p3008", "El", 4999, 0, "Bilkompani Karlskrona", "Karlskrona", "https://bilar.bilkompani.se/peugeot-e-3008-gt-privatleasing-fran-4999-ink-serviceavtal/UWB71L", -1, null, null, 0, null, 1, "", 0),
      SD("Peugeot", "3008", "3008 E-3008 GT. Elektrisk Standard Range 523km räckvidd", "p3008", "El", 4999, 1000, "Bendt Bil Halmstad", "Halmstad", "https://www.bendtbil.se/bilar/privatleasing/privatleasing-i-lager/?marke=Peugeot&modell=e-3008+E-3008+GT.+Elektrisk+Standard+Range+523km+r%c3%a4ckvidd+4999%3a-%2fm%c3%a5n&reg=QNL529", -1, null, null, 0, null, 1, "", 0),
      SD("Peugeot", "3008", "3008 e-3008 E-3008 GT 213hk 525 km", "p3008", "El", 4999, 1000, "Deluxe Bil Varberg", "Varberg", "https://deluxebil.se/kop/#/objekt/18949280", -1, null, {"1500": 400, "2000": 800}, 0, null, 1, "", 0),
      SD("Peugeot", "3008", "3008 E-3008 4x4 GT", "p3008", "El", 5499, 1000, "Bråviken Bil", "Norrköping", "https://bravikenbil.se/begagnade-bilar/peugeot-e-3008-18936400/", -1, null, null, 0, null, 1, "", 0),
      SD("Peugeot", "3008", "3008 E-3008 GT. Elektrisk 4X4 490km räckvidd", "p3008", "El", 5499, 1000, "Bendt Bil Halmstad", "Halmstad", "https://www.bendtbil.se/bilar/privatleasing/privatleasing-i-lager/?marke=Peugeot&modell=e-3008+E-3008+GT.+Elektrisk+4X4++490km+r%c3%a4ckvidd+%2f+5499%3a-%2fm%c3%a5n&reg=QNL523", -1, null, null, 0, null, 1, "", 0),
      SD("Peugeot", "3008", "3008 e-3008 E-3008 4x4 GT 325hk 490km", "p3008", "El", 5499, 1000, "Deluxe Bil Varberg", "Varberg", "https://deluxebil.se/kop/#/objekt/18950248", -1, null, {"1500": 400, "2000": 800}, 0, null, 1, "", 0),
      SD("Peugeot", "3008", "3008 e-3008 GT", "p3008", "El", 4999, 1000, "J BIL", "", "https://www.jbil.se/bilar/ipe655/", -1, null, null, 0, null, 0, "Finns hos: Falkenberg, Frölunda, Haninge, Helsingborg, Jönköping, Kristianstad, Linköping, Lund, Norrtälje, Sätra, Tagene, Täby, Vällingby, Väsby, Ängelholm", 0),
      SD("Peugeot", "5008", "5008 e-5008 GT 100% Elektrisk", "p5008", "El", 4999, 1000, "Svema Bil", "Karlstad", "https://www.svemabil.se/privatleasing.html", 0, null, null, 0, null, 0, "Obligatorisk försäkring 395 kr/mån tillkommer", 0),
      SD("Peugeot", "5008", "5008 E-5008 GT 7-Sits", "p5008", "El", 4999, 1000, "Bråviken Bil", "Norrköping", "https://bravikenbil.se/begagnade-bilar/peugeot-e-5008-18936443/", -1, null, null, 0, null, 1, "", 0),
      SD("Peugeot", "5008", "5008 e-5008 GT Elektrisk 520km räckvidd", "p5008", "El", 4999, 1000, "Bendt Bil Halmstad", "Halmstad", "https://www.bendtbil.se/bilar/privatleasing/privatleasing-i-lager/?marke=Peugeot&modell=e-5008+e-5008+GT+Elektrisk++520km+r%c3%a4ckvidd+%2f+4999%3a-%2fm%c3%a5n+7-Sitsig&reg=QNL499", -1, null, null, 0, null, 1, "", 0),
      SD("Peugeot", "5008", "5008 e-5008 E-5008 GT 213hk 500km 7-sits", "p5008", "El", 4999, 1000, "Deluxe Bil Varberg", "Varberg", "https://deluxebil.se/kop/#/objekt/18950842", -1, null, {"1500": 350, "2000": 700}, 0, null, 1, "", 0),
      SD("Peugeot", "5008", "5008 E-5008 4X4 GT 7-Sits", "p5008", "El", 5499, 1000, "Bråviken Bil", "Norrköping", "https://bravikenbil.se/begagnade-bilar/peugeot-e-5008-18936461/", -1, null, null, 0, null, 1, "", 0),
      SD("Peugeot", "5008", "5008 e-5008 GT. El 4X4 465km räckvidd", "p5008", "El", 5499, 1000, "Bendt Bil Halmstad", "Halmstad", "https://www.bendtbil.se/bilar/privatleasing/privatleasing-i-lager/?marke=Peugeot&modell=e-5008+e-5008+GT.+El+4X4+465km+r%c3%a4ckvidd+%2f+5499%3a-%2fm%c3%a5n+7-Sitsig&reg=QNL488", -1, null, null, 0, null, 1, "", 0),
      SD("Peugeot", "5008", "5008 e-5008 E-5008 4x4 GT 325hk 465km 7-sits", "p5008", "El", 5499, 1000, "Deluxe Bil Varberg", "Varberg", "https://deluxebil.se/kop/#/objekt/18951279", -1, null, {"1500": 400, "2000": 800}, 0, null, 1, "", 0),
      SD("Peugeot", "5008", "5008 e-5008 GT", "p5008", "El", 4999, 1000, "J BIL", "", "https://www.jbil.se/bilar/ipe725/", -1, null, null, 0, null, 0, "Finns hos: Falkenberg, Frölunda, Haninge, Helsingborg, Jönköping, Kristianstad, Linköping, Lund, Norrtälje, Sätra, Tagene, Täby, Vällingby, Väsby, Ängelholm", 0),
      SD("Polestar", "2", "2 – Polestar 2 Business edition", null, "El", 5495, 1500, "Bilbolaget", "", "https://bilbolaget.nu/erbjudanden/polestar-2-privatleasing/", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Polestar", "2", "2", null, "El", 5495, 0, "Bildeve", "Helsingborg", "https://www.bildeve.se/bilmarken/polestar/", -1, null, null, 0, null, 0, "", 0),
      SD("Polestar", "2", "2", null, "El", 5495, 1500, "Nybergs Bil", "Jönköping", "https://nybergsbil.se/kampanjer/polestar-2", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Polestar", "2", "2 Long range Single motor Företagsleasing", null, "El", 6620, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/2/long-range-single-motor-mxd92e", 0, null, null, 0, null, 1, "", 0),
      SD("Polestar", "2", "2 Long range Single motor Företagsleasing", null, "El", 8244, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/2/long-range-single-motor-ufw05m", 0, null, null, 0, null, 1, "", 0),
      SD("Polestar", "3", "3 Long range Dual motor Företagsleasing", null, "El", 10266, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/3/long-range-dual-motor-rcm51h", 0, null, null, 0, null, 1, "", 0),
      SD("Polestar", "3", "3 Performance Företagsleasing", null, "El", 13975, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/3/performance-sor68j", 0, null, null, 0, null, 1, "", 0),
      SD("Polestar", "3", "3 Performance Företagsleasing", null, "El", 13999, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/3/performance-edk27u", 0, null, null, 0, null, 1, "", 0),
      SD("Polestar", "3", "3 Dual motor Företagsleasing", null, "El", 13999, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/3/dual-motor-nhn60x", 0, null, null, 0, null, 1, "", 0),
      SD("Polestar", "3", "3 Dual motor Företagsleasing", null, "El", 18849, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/3/dual-motor-ujr63c", 0, null, null, 0, null, 1, "", 0),
      SD("Polestar", "4", "4 Long range Single motor Business Edit Pilot", "pol4", "El", 6995, 1000, "Brandt Bil Skövde", "", "https://www.brandtbil.se/bilar-i-lager/polestar/p4/polestar-4-long-range-single-motor/", 0, null, {"2000": 229}, 0, null, 1, "Ort: Skövde", 0),
      SD("Polestar", "4", "4 coupé Business edition Pilot", "pol4", "El", 6995, 1500, "Brandt Bil", "", "https://www.brandtbil.se/kampanjer/polestar/polestar4-privatleasing-coupe/", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Polestar", "4", "4", "pol4", "El", 6995, 1500, "Liljas Bil", "", "https://www.liljasbil.se/erbjudande/polestar-4-coupe-privatleasing-fran-6-995-kr-manad/", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Polestar", "4", "4 Coupé Long range Single motor Polestar 4 Coupé Rear motor Pilot", "pol4", "El", 6995, 1500, "Volvo Car Hisings Backa", "Hisings Backa", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/coupe-long-range-single-motor-01a2089c085473caa8eb992d74d82de4", -1, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Polestar", "4", "4 Coupé Rear motor Business Edition Pilot", "pol4", "El", 6995, 1500, "Volvo Car Hisings Backa", "Hisings Backa", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/coupe-rear-motor-01a11190c16a7de194eab74ea1a63ef3", -1, null, null, 0, null, 0, "", 0),
      SD("Polestar", "4", "4 Coupé Rear motor Business Edition Pilot", "pol4", "El", 6995, 1500, "Volvo Car Sörred", "", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/coupe-rear-motor-1fd096dee21740b284cbc741a0986fb5", -1, null, null, 0, null, 0, "Ort: Göteborg", 0),
      SD("Polestar", "4", "4 Coupé Rear motor", "pol4", "El", 6995, 1500, "Volvo Car Sörred", "", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/coupe-rear-motor-01a06794baef7028b510395213cac438", -1, null, null, 0, null, 0, "Ort: Göteborg", 0),
      SD("Polestar", "4", "4 Coupé Rear motor", "pol4", "El", 6995, 1500, "Volvo Car Sörred", "", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/coupe-rear-motor-01a067924d4873f38f59ed4412929505", -1, null, null, 0, null, 0, "Ort: Göteborg", 0),
      SD("Polestar", "4", "4 Long Range Single Motor coupé Rear Pilot", "pol4", "El", 6995, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-single-motor-01a04235a2bb731499edf3141cc12d9e", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Polestar", "4", "4 Long Range Single Motor Polestar 4 coupé Rear motor Pilot", "pol4", "El", 6995, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-single-motor-01a04227fe4d7d4e896f09b775b462c9", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Polestar", "4", "4 Coupé Rear motor", "pol4", "El", 6995, 1500, "Volvo Car Sörred", "", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/coupe-rear-motor-d2d5dd4a6ad44e4cba7f28ac74a61742", -1, null, null, 0, null, 0, "Ort: Göteborg", 0),
      SD("Polestar", "4", "4 Coupé Rear motor", "pol4", "El", 6995, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/coupe-rear-motor-86d6cb32dfeb4aa2a44032a4aab76f47", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Polestar", "4", "4 Coupé Rear motor", "pol4", "El", 6995, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/coupe-rear-motor-f42a0fb428824091aa5de8ebfd7c6b3e", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Polestar", "4", "4 Coupé Rear motor", "pol4", "El", 6995, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/coupe-rear-motor-8dc40ddfae784c9ea524a64c63e4ca0b", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Polestar", "4", "4 Long Range Single Motor Rear Business Edition Pilot", "pol4", "El", 6995, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-single-motor-019f22e7b1cc798d9a9d55ceba33f36b", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Polestar", "4", "4 Coupé Rear motor", "pol4", "El", 6995, 1500, "Volvo Car Sörred", "", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/coupe-rear-motor-dffff4bf51c74246b807beb9704a6334", -1, null, null, 0, null, 0, "Ort: Göteborg", 0),
      SD("Polestar", "4", "4", "pol4", "El", 6995, 1500, "Nybergs Bil", "Jönköping", "https://nybergsbil.se/kampanjer/polestar-4", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Polestar", "4", "4 Long Range Dual Motor Polestar 4 Coupé Dual motor Pilot", "pol4", "El", 7295, 1500, "Volvo Car Hisings Backa", "Hisings Backa", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-dual-motor-01a208a2bf3c7146be324222d119019e", -1, null, null, 0, null, 0, "", 0),
      SD("Polestar", "4", "4 Long Range Dual Motor Coupé Business Edition Pilot", "pol4", "El", 7295, 1500, "Volvo Car Sörred", "", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-dual-motor-727829236e7c4b31a9636e845479004e", -1, null, null, 0, null, 0, "Ort: Göteborg", 0),
      SD("Polestar", "4", "4 Long Range Dual Motor coupé Pilot", "pol4", "El", 7295, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-dual-motor-01a04238b8b8758194013a65797cbf6f", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Polestar", "4", "4 Long Range Dual Motor Polestar 4 coupé Dual motor Pilot", "pol4", "El", 7295, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-dual-motor-01a0422f9e8274bea96785db2d54db39", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Polestar", "4", "4 Long Range Dual Motor Business edition - 2027", "pol4", "El", 7295, 1500, "Volvo Car Sörred", "", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-dual-motor-4c996029b9d1475383a0a5c40f23a783", -1, null, null, 0, null, 0, "Ort: Göteborg", 0),
      SD("Polestar", "4", "4 Rear motor Business edition Pilot inkl Vinterhjul", "pol4", "El", 7306, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/01a1e4d824197259bef00adea6884067", -1, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Polestar", "4", "4 Rear motor Business edition Pilot inkl Vinterhjul", "pol4", "El", 7306, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/01a1e4d5d7447a5ab9d65bfed0bd597e", -1, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Polestar", "4", "4 Rear motor Business edition Pilot inkl Vinterhjul", "pol4", "El", 7306, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/01a1e4c997b6731ca3156d34276ca14c", -1, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Polestar", "4", "4 Long Range Single Motor coupé Rear Pilot", "pol4", "El", 7306, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-single-motor-01a04286902e7a48a9749936ffe7104c", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Polestar", "4", "4 Long Range Single Motor Polestar 4 coupé Rear motor Pilot", "pol4", "El", 7306, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-single-motor-01a0428664d77182ac665cbb9164a010", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Polestar", "4", "4 Long Range Single Motor coupé Rear Pilot", "pol4", "El", 7306, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-single-motor-01a042862d7a74f99ecfd9ee4303a35f", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Polestar", "4", "4 Long Range Single Motor coupé Rear Pilot", "pol4", "El", 7306, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-single-motor-01a0428602bd77e8a7f1e1e0f21882d8", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Polestar", "4", "4 Long Range Single Motor coupé Rear Pilot", "pol4", "El", 7306, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-single-motor-01a04285c0eb743e98758ad4f04b843e", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Polestar", "4", "4 Long Range Single Motor Polestar 4 coupé Rear motor Pilot", "pol4", "El", 7306, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-single-motor-01a04285a0f574a0abdc2c1636bd4640", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Polestar", "4", "4 Long Range Single Motor coupé Rear Pilot", "pol4", "El", 7306, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-single-motor-01a04285852f78148da09dc842d383b0", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Polestar", "4", "4 Coupé Long range Single motor Polestar 4 Coupé Rear motor Prime", "pol4", "El", 7495, 1500, "Volvo Car Hisings Backa", "Hisings Backa", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/coupe-long-range-single-motor-01a208a7ff4e7bf68d42964e1cd62e1b", -1, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Polestar", "4", "4 Long Range Single Motor Polestar 4 Coupé Rear Motor Prime", "pol4", "El", 7495, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-single-motor-01a0423f500d72a5912ff07effd50eb9", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Polestar", "4", "4 Long Range Single Motor Polestar 4 Coupé Rear Motor Prime", "pol4", "El", 7495, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-single-motor-01a0423bb5257ea1ba51d983f3f77bce", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Polestar", "4", "4 Long Range Dual Motor coupé Pilot", "pol4", "El", 7606, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-dual-motor-01a042783f1374cb87e4561894ad2a0e", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Polestar", "4", "4 Long Range Dual Motor Polestar 4 coupé Dual motor Pilot", "pol4", "El", 7606, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-dual-motor-01a042780c327e5c9ea81e4478ec7bd9", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Polestar", "4", "4 Long Range Dual Motor Polestar 4 coupé Dual motor Pilot", "pol4", "El", 7606, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-dual-motor-01a04277cf6071328fec207df8089a77", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Polestar", "4", "4 Long Range Dual Motor Polestar 4 coupé Dual motor Pilot", "pol4", "El", 7606, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-dual-motor-01a042779b9d71689226e0f4f4abe682", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Polestar", "4", "4 SUV", "pol4", "El", 7695, 1500, "Helmia Bil", "", "https://helmia.se/kopa/polestar/erbjudande/polestar-4-business-edition/", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Polestar", "4", "4 SUV Business edition Pilot", "pol4", "El", 7695, 1500, "Brandt Bil", "", "https://www.brandtbil.se/kampanjer/polestar/polestar4-privatleasing-suv/", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Polestar", "4", "4 Long Range Single Motor Polestar 4 SUV Rear motor Pilot - Leasing", "pol4", "El", 7695, 1500, "Volvo Car Hisings Backa", "Hisings Backa", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-single-motor-01a2137674dc71cba0ec633a11fccd27", -1, null, null, 0, null, 0, "", 0),
      SD("Polestar", "4", "4 Long Range Single Motor SUV Rear - Leasing", "pol4", "El", 7695, 1500, "Volvo Car Sörred", "", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-single-motor-01a0bb6a479578e2a967723ba368a5b4", -1, null, null, 0, null, 0, "Ort: Göteborg", 0),
      SD("Polestar", "4", "4 Long Range Single Motor SUV Rear - Leasing", "pol4", "El", 7695, 1500, "Volvo Car Sörred", "", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-single-motor-01a0bb5ca3e37025a40457a0cad717a5", -1, null, null, 0, null, 0, "Ort: Göteborg", 0),
      SD("Polestar", "4", "4 Long Range Single Motor SUV Rear Business Edition Pilot", "pol4", "El", 7695, 1500, "Volvo Car Sörred", "", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-single-motor-01a0ba02d7717eeea5411d604217349a", 0, null, null, 0, null, 0, "Ort: Göteborg", 0),
      SD("Polestar", "4", "4 Long Range Single Motor SUV Rear Pilot", "pol4", "El", 7695, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-single-motor-01a06b7a0f6377eb8255cbfb22d1afb8", 0, null, null, 0, null, 0, "", 0),
      SD("Polestar", "4", "4 Long Range Single Motor Polestar 4 SUV Rear motor Pilot", "pol4", "El", 7695, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-single-motor-01a06b79c2c874fc87e802eabfdd864a", 0, null, null, 0, null, 0, "", 0),
      SD("Polestar", "4", "4 Long Range Single Motor SUV Rear Pilot", "pol4", "El", 7695, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-single-motor-01a06b73463175a4a9bed0c2a84e9d3a", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Polestar", "4", "4 SUV Rear Motor - Leasing", "pol4", "El", 7695, 1500, "Volvo Car Sörred", "", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/01a0676c8f3a7e97b980cc28850b4a90", -1, null, null, 0, null, 0, "Ort: Göteborg", 0),
      SD("Polestar", "4", "4 Long Range Dual Motor Polestar 4 coupé Dual motor Pilot", "pol4", "El", 7701, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-dual-motor-01a042755dbe743289e389975fad402e", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Polestar", "4", "4 Long Range Dual Motor Polestar 4 coupé Dual motor Pilot", "pol4", "El", 7701, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-dual-motor-01a04274d39d7da9b02ca525f77a4ae7", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Polestar", "4", "4 Long Range Dual Motor Polestar 4 Coupé Dual motor Prime", "pol4", "El", 7795, 1500, "Volvo Car Hisings Backa", "Hisings Backa", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-dual-motor-01a208af6e367646a71858fd5c64d6e6", -1, null, null, 0, null, 0, "", 0),
      SD("Polestar", "4", "4 Long Range Single Motor Polestar 4 SUV Rear motor Prime - Operatione", "pol4", "El", 7795, 1500, "Volvo Car Sörred", "", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-single-motor-01a0bb4251e27aae98f4d87c65acd67e", -1, null, null, 0, null, 0, "Ort: Göteborg", 0),
      SD("Polestar", "4", "4 Long Range Dual Motor coupé Prime", "pol4", "El", 7795, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-dual-motor-01a04241c30274ba86bfa4417ade5eba", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Polestar", "4", "4 Long Range Single Motor Polestar 4 Coupé Rear Motor Prime", "pol4", "El", 7806, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-single-motor-01a0425403757b74b8f0e3fe53127ee1", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Polestar", "4", "4 Long Range Single Motor Polestar 4 Coupé Rear Motor Prime", "pol4", "El", 7806, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-single-motor-01a042531c5e7d9ba7a9bc21f2308c40", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Polestar", "4", "4 Long Range Single Motor Polestar 4 Coupé Rear Motor Prime", "pol4", "El", 7806, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-single-motor-01a04251fa087351a89befb4bc7eba25", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Polestar", "4", "4 Long Range Single Motor Polestar 4 Coupé Rear Motor Prime", "pol4", "El", 7806, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-single-motor-01a04250fb767ac69c50a896d3204b1a", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Polestar", "4", "4 Long Range Single Motor Polestar 4 Coupé Rear Motor Prime", "pol4", "El", 7806, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-single-motor-01a0424f6b5f78a6a12cfe38e7ef5d5d", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Polestar", "4", "4 Long Range Single Motor Polestar 4 Coupé Rear Motor Prime", "pol4", "El", 7806, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-single-motor-01a0424c5e3e72e38cf8cb40bf420515", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Polestar", "4", "4 Long Range Single Motor Polestar 4 Coupé Rear Motor Prime", "pol4", "El", 7901, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-single-motor-01a04257a99f78f493194e28a1703f38", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Polestar", "4", "4 Long Range Single Motor Polestar 4 Coupé Rear Motor Prime", "pol4", "El", 7901, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-single-motor-01a042577d807811814f5d98b493b68c", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Polestar", "4", "4 Long Range Dual Motor Polestar 4 SUV Dual motor Pilot", "pol4", "El", 7995, 1500, "Volvo Car Hisings Backa", "Hisings Backa", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-dual-motor-01a21381972e7c09a1a8c3700e328702", -1, null, null, 0, null, 0, "", 0),
      SD("Polestar", "4", "4 Long Range Single Motor Polestar 4 SUV Rear motor Pilot", "pol4", "El", 8006, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-single-motor-01a06b8465327643b430963bfd609b29", 0, null, null, 0, null, 0, "", 0),
      SD("Polestar", "4", "4 Long Range Single Motor SUV Rear Pilot", "pol4", "El", 8006, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-single-motor-01a06b842a987e87b4a0576711522791", 0, null, null, 0, null, 0, "", 0),
      SD("Polestar", "4", "4 Long Range Single Motor Polestar 4 SUV Rear motor Pilot", "pol4", "El", 8006, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-single-motor-01a06b831cb871f1a4659ae065dca476", 0, null, null, 0, null, 0, "", 0),
      SD("Polestar", "4", "4 Long Range Single Motor Polestar 4 SUV Rear motor Pilot", "pol4", "El", 8006, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-single-motor-01a06b801108734bb5581a1a1d5b960a", 0, null, null, 0, null, 0, "", 0),
      SD("Polestar", "4", "4 Long Range Single Motor SUV Rear Pilot", "pol4", "El", 8006, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-single-motor-01a06b7fbe0874caa83e7dbbbac4ebd0", 0, null, null, 0, null, 0, "", 0),
      SD("Polestar", "4", "4 Long Range Single Motor Polestar 4 SUV Rear motor Pilot", "pol4", "El", 8006, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-single-motor-01a06b7d8d7c732ab4156754e58f7024", 0, null, null, 0, null, 0, "", 0),
      SD("Polestar", "4", "4 Long Range Single Motor Polestar 4 SUV Rear motor Pilot", "pol4", "El", 8006, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-single-motor-01a06b7bf80b7da0a1ba2cd291a85768", 0, null, null, 0, null, 0, "", 0),
      SD("Polestar", "4", "4 Long Range Single Motor Polestar 4 SUV Rear motor Pilot", "pol4", "El", 8006, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-single-motor-01a06b7bac6e7da6a72074a78c57643c", 0, null, null, 0, null, 0, "", 0),
      SD("Polestar", "4", "4 Long Range Single Motor Polestar 4 SUV Rear motor Pilot", "pol4", "El", 8006, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-single-motor-01a06b7a3c6b7aeb96449ac5b2389647", 0, null, null, 0, null, 0, "", 0),
      SD("Polestar", "4", "4 Long Range Single Motor SUV Rear Pilot", "pol4", "El", 8101, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-single-motor-01a06b8d251273b5b015d3788b317d14", 0, null, null, 0, null, 0, "", 0),
      SD("Polestar", "4", "4 Long Range Single Motor Polestar 4 SUV Rear motor Pilot", "pol4", "El", 8101, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-single-motor-01a06b8ce1227388bb57cb109804f296", 0, null, null, 0, null, 0, "", 0),
      SD("Polestar", "4", "4 Long Range Single Motor Polestar 4 SUV Rear motor Pilot", "pol4", "El", 8101, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-single-motor-01a06b89b7a576839fdfef10a43d7d7d", 0, null, null, 0, null, 0, "", 0),
      SD("Polestar", "4", "4 Long Range Single Motor SUV Rear Pilot", "pol4", "El", 8101, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-single-motor-01a06b89810f7b15aeb8b6ebb70154b5", 0, null, null, 0, null, 0, "", 0),
      SD("Polestar", "4", "4 Long Range Single Motor SUV Rear Pilot", "pol4", "El", 8101, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-single-motor-01a06b8941dc72428839d592444922f9", 0, null, null, 0, null, 0, "", 0),
      SD("Polestar", "4", "4 Long Range Single Motor Polestar 4 SUV Rear motor Pilot", "pol4", "El", 8101, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-single-motor-01a06b84aad673089efb9943da50fc85", 0, null, null, 0, null, 0, "", 0),
      SD("Polestar", "4", "4 Long Range Dual Motor Polestar 4 coupé Dual motor Prime", "pol4", "El", 8106, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-dual-motor-01a0425e5f4176d89585ef5211156250", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Polestar", "4", "4 Long Range Dual Motor Polestar 4 coupé Dual motor Prime", "pol4", "El", 8106, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-dual-motor-01a0425e0c5174e8ac280f9850eaa379", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Polestar", "4", "4 Long Range Dual Motor coupé Prime", "pol4", "El", 8106, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-dual-motor-01a0425c6ec677fea159447639bcf26e", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Polestar", "4", "4 Long Range Dual Motor Polestar 4 coupé Dual motor Prime", "pol4", "El", 8106, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-dual-motor-01a0425c47a678768b6b7d73a3e7bd6a", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Polestar", "4", "4 Long Range Dual Motor Polestar 4 coupé Dual motor Prime", "pol4", "El", 8106, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-dual-motor-01a0424a182a72f5beaaf93f22bf48e9", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Polestar", "4", "4 Long Range Dual Motor Polestar 4 coupé Dual motor Prime", "pol4", "El", 8106, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-dual-motor-01a042459c7073f5a5c1d57ef4c44e11", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Polestar", "4", "4 Long Range Single Motor Polestar 4 SUV Rear motor Prime", "pol4", "El", 8195, 1500, "Volvo Car Hisings Backa", "Hisings Backa", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-single-motor-01a21386e5c77be387f89d7c919b3653", -1, null, null, 0, null, 0, "", 0),
      SD("Polestar", "4", "4 Long Range Single Motor SUV Rear Business Edition Prime", "pol4", "El", 8195, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-single-motor-01a06b9573217b45b5e44f64ac18ff29", 0, null, null, 0, null, 0, "", 0),
      SD("Polestar", "4", "4 Long Range Single Motor Polestar 4 SUV Rear motor Business Edition P", "pol4", "El", 8195, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-single-motor-01a06b9520ab7573b9b1adfa96b6cc95", 0, null, null, 0, null, 0, "", 0),
      SD("Polestar", "4", "4 Long Range Single Motor SUV Rear Business Edition Prime", "pol4", "El", 8195, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-single-motor-01a06b8d764277dfad81118ef03e6e31", 0, null, null, 0, null, 0, "", 0),
      SD("Polestar", "4", "4 Long Range Dual Motor SUV Business Edition Pilot", "pol4", "El", 8306, 1500, "Volvo Car Sörred", "", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-dual-motor-01a0ca6c4c7e74739226de512939b5de", -1, null, null, 0, null, 0, "Ort: Göteborg", 0),
      SD("Polestar", "4", "4 Long Range Dual Motor Polestar 4 SUV Dual motor Business Edition Pil", "pol4", "El", 8306, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-dual-motor-01a06c9fe68b7866bd4eabd028468a00", 0, null, null, 0, null, 0, "", 0),
      SD("Polestar", "4", "4 Long Range Dual Motor SUV Business Edition Prime", "pol4", "El", 8306, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-dual-motor-01a06c9fbae37d989bfc08070c8ad73c", 0, null, null, 0, null, 0, "", 0),
      SD("Polestar", "4", "4 Long Range Dual Motor SUV Business Edition Prime", "pol4", "El", 8306, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-dual-motor-01a06c9ca7817f309e978608694220dd", 0, null, null, 0, null, 0, "", 0),
      SD("Polestar", "4", "4 Long Range Dual Motor Polestar 4 SUV Dual motor Business Edition Pil", "pol4", "El", 8306, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-dual-motor-01a06c9c47af75829e1943a6398a7870", 0, null, null, 0, null, 0, "", 0),
      SD("Polestar", "4", "4 Long Range Dual Motor SUV Business Edition Prime", "pol4", "El", 8306, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-dual-motor-01a06c9be3f77be48820ecc81d28000b", 0, null, null, 0, null, 0, "", 0),
      SD("Polestar", "4", "4 Long Range Dual Motor Polestar 4 SUV Dual motor Business Edition Pil", "pol4", "El", 8306, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-dual-motor-01a06c986cc176e28db5641e0c517482", 0, null, null, 0, null, 0, "", 0),
      SD("Polestar", "4", "4 Long Range Dual Motor Polestar 4 SUV Dual motor Business Edition Pil", "pol4", "El", 8306, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-dual-motor-01a06c981f2f771facaff341ea10951c", 0, null, null, 0, null, 0, "", 0),
      SD("Polestar", "4", "4 Long Range Dual Motor SUV Business Edition Prime", "pol4", "El", 8306, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-dual-motor-01a06c9790ac76a99b76ffb1d93aa0f0", 0, null, null, 0, null, 0, "", 0),
      SD("Polestar", "4", "4 Long Range Dual Motor Polestar 4 SUV Dual motor Business Edition Pil", "pol4", "El", 8306, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-dual-motor-01a06c8aab0c767f96971f0c891d385d", 0, null, null, 0, null, 0, "", 0),
      SD("Polestar", "4", "4 Long Range Dual Motor Polestar 4 SUV Dual motor Prime", "pol4", "El", 8495, 1500, "Volvo Car Hisings Backa", "Hisings Backa", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-dual-motor-01a2138e37907ebeb16c15a6edc55889", -1, null, null, 0, null, 0, "", 0),
      SD("Polestar", "4", "4 Long Range Single Motor SUV Rear Business Edition Prime", "pol4", "El", 8506, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-single-motor-01a06ba46fd07af7b1ff56307e781e38", 0, null, null, 0, null, 0, "", 0),
      SD("Polestar", "4", "4 Long Range Single Motor SUV Rear Business Edition Prime", "pol4", "El", 8506, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-single-motor-01a06ba433e87075b1cfa24c97ac40fc", 0, null, null, 0, null, 0, "", 0),
      SD("Polestar", "4", "4 Long Range Single Motor SUV Rear Business Edition Prime", "pol4", "El", 8506, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-single-motor-01a06ba346a47137893072f1071a148d", 0, null, null, 0, null, 0, "", 0),
      SD("Polestar", "4", "4 Long Range Single Motor SUV Rear Business Edition Prime", "pol4", "El", 8506, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-single-motor-01a06b9d7e8c74c7bbd5f20005ce5bf2", 0, null, null, 0, null, 0, "", 0),
      SD("Polestar", "4", "4 Long Range Single Motor Polestar 4 SUV Rear motor Business Edition P", "pol4", "El", 8506, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-single-motor-01a06b9d2ca47c84bd19b8f85638f90b", 0, null, null, 0, null, 0, "", 0),
      SD("Polestar", "4", "4 Long Range Single Motor Polestar 4 SUV Rear motor Business Edition P", "pol4", "El", 8506, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-single-motor-01a06b9ced9b7ae484e3dd8fe310d5e8", 0, null, null, 0, null, 0, "", 0),
      SD("Polestar", "4", "4 Long Range Single Motor Polestar 4 SUV Rear motor Business Edition P", "pol4", "El", 8506, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-single-motor-01a06b9a1f3b737ea5bc18ecc0914580", 0, null, null, 0, null, 0, "", 0),
      SD("Polestar", "4", "4 Long Range Single Motor Polestar 4 SUV Rear motor Business Edition P", "pol4", "El", 8506, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-single-motor-01a06b99dccf7c9586ad357c14445986", 0, null, null, 0, null, 0, "", 0),
      SD("Polestar", "4", "4 Long Range Single Motor SUV Rear Business Edition Prime", "pol4", "El", 8506, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-single-motor-01a06b997fb57a3993c91627152fcd4a", 0, null, null, 0, null, 0, "", 0),
      SD("Polestar", "4", "4 Long Range Single Motor Polestar 4 SUV Rear motor Business Edition P", "pol4", "El", 8506, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-single-motor-01a06b97c5e97900ad8de1c4e7a137f9", 0, null, null, 0, null, 0, "", 0),
      SD("Polestar", "4", "4 Long Range Single Motor SUV Rear Business Edition Prime", "pol4", "El", 8601, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-single-motor-01a06bab72fa7c7893c42af4cbef6de1", 0, null, null, 0, null, 0, "", 0),
      SD("Polestar", "4", "4 Long Range Single Motor Polestar 4 SUV Rear motor Business Edition P", "pol4", "El", 8601, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-single-motor-01a06bab325e72d09eccd083d447403f", 0, null, null, 0, null, 0, "", 0),
      SD("Polestar", "4", "4 Long Range Single Motor SUV Rear Business Edition Prime", "pol4", "El", 8601, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-single-motor-01a06ba82e2477f8b792280a02424f67", 0, null, null, 0, null, 0, "", 0),
      SD("Polestar", "4", "4 Long Range Single Motor Polestar 4 SUV Rear motor Business Edition P", "pol4", "El", 8601, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-single-motor-01a06ba7df2476aab9713ab8904c5c4a", 0, null, null, 0, null, 0, "", 0),
      SD("Polestar", "4", "4 Long Range Single Motor Polestar 4 SUV Rear motor Business Edition P", "pol4", "El", 8601, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-single-motor-01a06ba7aab87d86a8ef1870858f76de", 0, null, null, 0, null, 0, "", 0),
      SD("Polestar", "4", "4 Long Range Single Motor SUV Rear Business Edition Prime", "pol4", "El", 8601, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-single-motor-01a06ba4a4ef70f1bc8e67ed78bec1e6", 0, null, null, 0, null, 0, "", 0),
      SD("Polestar", "4", "4 Long Range Dual Motor Polestar 4 coupé Dual motor Prime", "pol4", "El", 8607, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-dual-motor-01a04367a92a77fd93cdab96d5e26e10", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Polestar", "4", "4 Long Range Dual Motor Polestar 4 coupé Dual motor Prime", "pol4", "El", 8607, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-dual-motor-01a043671d0d7d5b99c10d56da8f641e", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Polestar", "4", "4 Long Range Dual Motor Polestar 4 coupé Dual motor Prime", "pol4", "El", 8607, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-dual-motor-01a04361dfa87522a6d388fd7cd22338", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Polestar", "4", "4 Long Range Dual Motor Polestar 4 coupé Dual motor Prime", "pol4", "El", 8607, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-dual-motor-01a0435948da79dbba26f4960ce98364", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Polestar", "4", "4 Long Range Dual Motor Polestar 4 coupé Dual motor Prime", "pol4", "El", 8607, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-dual-motor-01a043591f717551b45b181b22ca7c04", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Polestar", "4", "4 Long Range Dual Motor Polestar 4 coupé Dual motor Prime", "pol4", "El", 8607, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-dual-motor-01a04358eac1713ca2a5e46d37a9e278", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Polestar", "4", "4 Long Range Dual Motor coupé Prime", "pol4", "El", 8702, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-dual-motor-01a04368ffa77df0aab9b80473ec766a", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Polestar", "4", "4 Long Range Dual Motor SUV Business Edition Prime", "pol4", "El", 8807, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-dual-motor-01a06caba0eb7d47af0339fc1f232c6b", 0, null, null, 0, null, 0, "", 0),
      SD("Polestar", "4", "4 Long Range Dual Motor SUV Business Edition Prime", "pol4", "El", 8807, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-dual-motor-01a06cab314f7eef98b11d226e24611b", 0, null, null, 0, null, 0, "", 0),
      SD("Polestar", "4", "4 Long Range Dual Motor SUV Business Edition Prime", "pol4", "El", 8807, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-dual-motor-01a06ca8528e788f996ad8427aa55780", 0, null, null, 0, null, 0, "", 0),
      SD("Polestar", "4", "4 Long Range Dual Motor SUV Business Edition Prime", "pol4", "El", 8807, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-dual-motor-01a06ca76f197cb7966fd896aec1d87a", 0, null, null, 0, null, 0, "", 0),
      SD("Polestar", "4", "4 Long Range Dual Motor SUV Business Edition Prime", "pol4", "El", 8807, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-dual-motor-01a06ca745e57dc7935d40d66ea3e69a", 0, null, null, 0, null, 0, "", 0),
      SD("Polestar", "4", "4 Long Range Dual Motor Polestar 4 SUV Dual motor Business Edition Pri", "pol4", "El", 8807, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-dual-motor-01a06ca1a459747aadd3d884b9d6f347", 0, null, null, 0, null, 0, "", 0),
      SD("Polestar", "4", "4 Long Range Dual Motor SUV Business Edition Prime", "pol4", "El", 8902, 1500, "Volvo Car Sörred", "", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-dual-motor-01a0ca5d3b0c7e52b5eda912a994dd68", -1, null, null, 0, null, 0, "Ort: Göteborg", 0),
      SD("Polestar", "4", "4 Long Range Dual Motor Polestar 4 coupé Dual motor Prime", "pol4", "El", 9208, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-dual-motor-01a0438a58757a5c8c9b0c0b862d5f09", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Polestar", "4", "4 Long Range Dual Motor coupé Prime", "pol4", "El", 9208, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-dual-motor-01a04389890c70b08ca9d6fefbc43ab9", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Polestar", "4", "4 Long Range Dual Motor Polestar 4 coupé Dual motor Prime", "pol4", "El", 9208, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-dual-motor-01a043893c8571f9a7e18945da6b3e95", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Polestar", "4", "4 Long Range Dual Motor Polestar 4 coupé Dual motor Prime", "pol4", "El", 9208, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-dual-motor-01a0437fbdd4774389db5799b3fdaf94", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Polestar", "4", "4 Long Range Dual Motor Polestar 4 coupé Dual motor Prime", "pol4", "El", 9208, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-dual-motor-01a0437089f77d0eb1cc2d02fafef933", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Polestar", "4", "4 Long Range Dual Motor coupé Prime", "pol4", "El", 9208, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-dual-motor-01a0436b578e77b9afead66a583bd905", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Polestar", "4", "4 Long Range Dual Motor Polestar 4 coupé Dual motor Prime", "pol4", "El", 9231, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-dual-motor-01a043951ab978a7aef64c1c9ac79db9", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Polestar", "4", "4 Long Range Dual Motor coupé Prime", "pol4", "El", 9231, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-dual-motor-01a04392bcca78bf845bc1ae46baea76", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Polestar", "4", "4 Long Range Dual Motor Polestar 4 coupé Dual motor Prime", "pol4", "El", 9231, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-dual-motor-01a0439274e07d6aa0fd5808b5b216df", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Polestar", "4", "4 Long Range Dual Motor Polestar 4 coupé Dual motor Prime", "pol4", "El", 9231, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-dual-motor-01a0438b958574c2ac02ac8648eb5612", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Polestar", "4", "4 Coupé Long range Dual motor Företagsleasing", "pol4", "El", 9400, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/coupe-long-range-dual-motor-wxa00j", 0, null, null, 0, null, 1, "", 0),
      SD("Polestar", "4", "4 Coupé Long range Dual motor Företagsleasing", "pol4", "El", 9415, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/coupe-long-range-dual-motor-owb40y", 0, null, null, 0, null, 1, "", 0),
      SD("Polestar", "4", "4 Long Range Dual Motor SUV Business Edition Prime", "pol4", "El", 9783, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-dual-motor-01a06cb07f837cb78c2ec815545322e9", 0, null, null, 0, null, 0, "", 0),
      SD("Polestar", "4", "4 Long Range Dual Motor SUV Business Edition Prime", "pol4", "El", 9783, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-dual-motor-01a06cb03cba79b3b72124a4706fedf1", 0, null, null, 0, null, 0, "", 0),
      SD("Polestar", "4", "4 Long Range Dual Motor Polestar 4 SUV Dual motor Business Edition Pri", "pol4", "El", 9783, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/long-range-dual-motor-01a06cacaea27003be7324b95718070a", 0, null, null, 0, null, 0, "", 0),
      SD("Polestar", "4", "4 Coupé Long range Dual motor SUV Performance Business Edition Prime", "pol4", "El", 10533, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/coupe-long-range-dual-motor-01a06cb60a7074a9a0ab26ff28ef46b1", 0, null, null, 0, null, 0, "", 0),
      SD("Polestar", "4", "4 Coupé Long range Dual motor Polestar 4 SUV Dual motor Performance Bu", "pol4", "El", 10533, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/coupe-long-range-dual-motor-01a06cb5d5907975a9b1034ccaeb27dd", 0, null, null, 0, null, 0, "", 0),
      SD("Polestar", "4", "4 Coupé Long range Dual motor SUV Performance Business Edition Prime", "pol4", "El", 10533, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/coupe-long-range-dual-motor-01a06cb1a5d47f1e9a2407e05b1e5ddc", 0, null, null, 0, null, 0, "", 0),
      SD("Polestar", "4", "4 Coupé Long range Dual motor SUV Performance Business Edition Prime", "pol4", "El", 11180, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/coupe-long-range-dual-motor-01a06cbb7f9c7cb8aa5b3881ebf4cdbd", 0, null, null, 0, null, 0, "", 0),
      SD("Polestar", "4", "4 Coupé Long range Dual motor SUV Performance Business Edition Prime", "pol4", "El", 11180, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/coupe-long-range-dual-motor-01a06cbb51e17e5db086917ab2d13820", 0, null, null, 0, null, 0, "", 0),
      SD("Polestar", "4", "4 Coupé Long range Dual motor SUV Performance Business Edition Prime", "pol4", "El", 11180, 1500, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/polestar/4/coupe-long-range-dual-motor-01a06cb6e1d77f05bd2c1de9bb30f715", 0, null, null, 0, null, 0, "", 0),
      SD("Polestar", "4", "4 SUV Rear motor Business edition Pilot", "pol4", "El", 7695, 1500, "Polestar (nationellt pris)", "", "https://www.polestar.com/se/offers/private/polestar-4-suv/", 0, null, null, 0, "2026-12-31", 0, "", 1),
      SD("Polestar", "4", "4 SUV Dual motor Business edition Pilot", "pol4", "El", 7995, 1500, "Polestar (nationellt pris)", "", "https://www.polestar.com/se/offers/private/polestar-4-suv/", 0, null, null, 0, "2026-12-31", 0, "", 1),
      SD("Polestar", "4", "4 coupé Rear motor Business edition Pilot", "pol4", "El", 6995, 1500, "Polestar (nationellt pris)", "", "https://www.polestar.com/se/offers/private/polestar-4-coupe/", 0, null, null, 0, "2026-12-31", 0, "", 1),
      SD("Polestar", "4", "4 coupé", "pol4", "El", 6995, 0, "Bildeve", "Helsingborg", "https://www.bildeve.se/bilmarken/polestar/", -1, null, null, 0, null, 0, "", 0),
      SD("Renault", "4 E-Tech", "4 E-Tech 4", null, "El", 3390, 1000, "Bilmånsson", "", "https://www.bilmansson.se/kampanjer/renault-4/", -1, [995, 59], null, 0, "2027-01-04", 0, "", 0),
      SD("Renault", "4 E-Tech", "4 E-Tech Techno EV52 * 1-ÅRS JUBILEUM", null, "El", 3590, 1000, "RN Automotive Eskilstuna", "Eskilstuna", "https://rnautomotive.se/bilar/251214/pc-nc-renault-4-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Renault", "4 E-Tech", "4 E-Tech ICONIC", null, "El", 3790, 3000, "RN Automotive Spånga", "", "https://rnautomotive.se/bilar/206525/pc-nc-renault-4-2025", 0, [995, 59], null, 0, "2026-12-31", 1, "Ort: Spånga", 0),
      SD("Renault", "4 E-Tech", "4 E-Tech Techno", null, "El", 3890, 1000, "RN Automotive Mölndal", "Mölndal", "https://rnautomotive.se/bilar/248395/pc-nc-renault-4-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Renault", "4 E-Tech", "4 E-Tech E-TECH ELECTRIC / Vinterhjul", null, "El", 3890, 1000, "RN Automotive Mölndal", "Mölndal", "https://rnautomotive.se/bilar/208752/pc-nc-renault-4-2025", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Renault", "4 E-Tech", "4 E-Tech R4", null, "El", 3890, 1000, "Helmia Bil", "", "https://helmia.se/kopa/renault/erbjudande/renault-r4-privatleasing-kampanj/", -1, [995, 59], null, 0, "2026-12-30", 0, "", 0),
      SD("Renault", "4 E-Tech", "4 E-Tech Evolution", null, "El", 3990, 1000, "RN Automotive Spånga", "", "https://rnautomotive.se/bilar/249421/pc-nc-renault-4-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "Ort: Spånga", 0),
      SD("Renault", "4 E-Tech", "4 E-Tech Evolution", null, "El", 3990, 3000, "RN Automotive Spånga", "", "https://rnautomotive.se/bilar/228678/pc-nc-renault-4-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "Ort: Spånga", 0),
      SD("Renault", "4 E-Tech", "4 E-Tech Evolution", null, "El", 3990, 1000, "RN Automotive Haninge", "Haninge", "https://rnautomotive.se/bilar/206582/pc-nc-renault-4-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Renault", "4 E-Tech", "4 E-Tech Techno", null, "El", 4190, 1000, "RN Automotive Spånga", "", "https://rnautomotive.se/bilar/240245/pc-nc-renault-4-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "Ort: Spånga", 0),
      SD("Renault", "4 E-Tech", "4 E-Tech Techno", null, "El", 4190, 3000, "RN Automotive Spånga", "", "https://rnautomotive.se/bilar/206636/pc-nc-renault-4-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "Ort: Spånga", 0),
      SD("Renault", "4 E-Tech", "4 E-Tech Techno", null, "El", 4190, 1000, "RN Automotive Haninge", "Haninge", "https://rnautomotive.se/bilar/206624/pc-nc-renault-4-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Renault", "4 E-Tech", "4 E-Tech Techno", null, "El", 4190, 1000, "RN Automotive Haninge", "Haninge", "https://rnautomotive.se/bilar/206621/pc-nc-renault-4-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Renault", "4 E-Tech", "4 E-Tech Iconic", null, "El", 4390, 1000, "RN Automotive Haninge", "Haninge", "https://rnautomotive.se/bilar/206577/pc-nc-renault-4-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Renault", "4 E-Tech", "4 E-Tech R4 E-TECH ELECTRIC ICONIC EV52 / Vinterhjul", null, "El", 4390, 1000, "RN Automotive Mölndal", "Mölndal", "https://rnautomotive.se/bilar/190361/pc-nc-renault-4-2025", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Renault", "4 E-Tech", "4 E-Tech ELECTRIC TECHNO EV52 *1-ÅRS JUBILEUM", null, "El", 3790, 1000, "RN Automotive Hisings Kärra", "Hisings Kärra", "https://rnautomotive.se/bilar/253681/pc-nc-renault-4-e-tech-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Renault", "4 E-Tech", "4 E-Tech Evolution", null, "El", 3990, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260864/pc-fv-renault-4-e-tech-0", 0, [995, 59], null, 0, "2027-01-09", 0, "", 0),
      SD("Renault", "4 E-Tech", "4 E-Tech ELECTRIC EVOLUTION EV52 // Vinterhjul", null, "El", 3990, 1000, "RN Automotive Hisings Kärra", "Hisings Kärra", "https://rnautomotive.se/bilar/261900/pc-nc-renault-4-e-tech-2027", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Renault", "4 E-Tech", "4 E-Tech Evolution", null, "El", 3990, 1000, "RN Automotive Spånga", "", "https://rnautomotive.se/bilar/262713/pc-nc-renault-4-e-tech-2027", 0, [995, 59], null, 0, "2026-12-31", 1, "Ort: Spånga", 0),
      SD("Renault", "4 E-Tech", "4 E-Tech ELECTRIC EVOLUTION EV52", null, "El", 3990, 1000, "RN Automotive Mölndal", "Mölndal", "https://rnautomotive.se/bilar/263671/pc-nc-renault-4-e-tech-2027", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Renault", "4 E-Tech", "4 E-Tech Techno 52kWh/ 150 HK/ 400 km räckvidd/ ICE White ELBILSPREMIE", null, "El", 3990, 1000, "Brandt Bil Skövde", "", "https://www.brandtbil.se/bilar-i-lager/renault/4-e-tech/zsf06a-renault-4-e-tech/", -1, null, null, 0, null, 1, "Ort: Skövde", 0),
      SD("Renault", "4 E-Tech", "4 E-Tech evolution 52kWh", null, "El", 3990, 0, "Rolf Ericson Bil Borlänge", "Borlänge", "https://rebil.se/bilsok/7d4b16dd-236c-5bc4-87bb-97ae99a2d422", -1, null, null, 0, null, 1, "", 0),
      SD("Renault", "4 E-Tech", "4 E-Tech Techno", null, "El", 4190, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260865/pc-fv-renault-4-e-tech-0", 0, [995, 59], null, 0, "2027-01-09", 0, "", 0),
      SD("Renault", "4 E-Tech", "4 E-Tech R4 E-Tech techno 52kWh Elbil med tuff design byggt på retrost", null, "El", 4190, 1000, "Brandt Bil Lidköping", "Lidköping", "https://www.brandtbil.se/bilar-i-lager/renault/4-e-tech/csj76j-renault-4-e-tech/", -1, null, null, 0, null, 1, "", 0),
      SD("Renault", "4 E-Tech", "4 E-Tech Techno Plein Sud", null, "El", 4390, 1000, "RN Automotive Spånga", "", "https://rnautomotive.se/bilar/262234/pc-nc-renault-4-e-tech-2027", 0, [995, 59], null, 0, "2026-12-31", 1, "Ort: Spånga", 0),
      SD("Renault", "4 E-Tech", "4 E-Tech ELECTRIC TECHNO EV52 PLEIN SUD // vinterhjul", null, "El", 4390, 1000, "RN Automotive Hisings Kärra", "Hisings Kärra", "https://rnautomotive.se/bilar/261901/pc-nc-renault-4-e-tech-2027", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Renault", "4 E-Tech", "4 E-Tech R4 E-Tech iconic 52kWh", null, "El", 4390, 0, "Rolf Ericson Bil Ludvika", "Ludvika", "https://rebil.se/bilsok/1149f9cb-9ee6-48af-91e1-c8524a4a08f4", -1, null, null, 0, null, 1, "", 0),
      SD("Renault", "4 E-Tech", "4 E-Tech electric", null, "El", 3990, 1000, "Renault (nationellt pris)", "", "https://www.renault.se/kopa/privatleasing", 0, [995, 59], null, 0, "2027-01-04", 0, "", 1),
      SD("Renault", "5 E-Tech", "5 E-Tech ELECTRIC EVOLUTION EV40 / Vinterhjul", "r5", "El", 3490, 1000, "RN Automotive Mölndal", "Mölndal", "https://rnautomotive.se/bilar/247955/pc-nc-renault-5-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Renault", "5 E-Tech", "5 E-Tech Evolution", "r5", "El", 3490, 1000, "RN Automotive Haninge", "Haninge", "https://rnautomotive.se/bilar/222453/pc-nc-renault-5-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Renault", "5 E-Tech", "5 E-Tech Evolution", "r5", "El", 3490, 1000, "RN Automotive Eskilstuna", "Eskilstuna", "https://rnautomotive.se/bilar/251443/pc-nc-renault-5-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Renault", "5 E-Tech", "5 E-Tech techno 52kWh II", "r5", "El", 3490, 1000, "Skobes Bil Nyköping", "Nyköping", "https://www.skobes.se/fordon/nykoping/d16c67c6-031b-502c-aef7-635a0a0cb20a/renault-5-e-tech-techno-52kwh-ii/", -1, null, null, 0, null, 1, "", 0),
      SD("Renault", "5 E-Tech", "5 E-Tech electric", "r5", "El", 3490, 1000, "Helmia Bil", "", "https://helmia.se/kopa/renault/erbjudande/57987/", -1, [995, 59], null, 0, "2026-12-30", 0, "", 0),
      SD("Renault", "5 E-Tech", "5 E-TECH ELECTRIC", "r5", "El", 3490, 1000, "Rolf Ericson Bil", "", "https://rebil.se/erbjudanden/renault/renault-5-e-tech-electric/", -1, [995, 59], null, 0, "2027-01-04", 0, "", 0),
      SD("Renault", "5 E-Tech", "5 E-Tech electric – evolution 120 hk", "r5", "El", 3490, 1000, "Bilbolaget", "", "https://bilbolaget.nu/erbjudanden/renault-5-e-tech-electric/", -1, [995, 59], null, 0, "2026-12-30", 0, "", 0),
      SD("Renault", "5 E-Tech", "5 E-Tech ELECTRIC TECHNO EV52", "r5", "El", 3590, 1000, "RN Automotive Mölndal", "Mölndal", "https://rnautomotive.se/bilar/239318/pc-nc-renault-5-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Renault", "5 E-Tech", "5 E-Tech E-TECH ELECTRIC TECHNO *1-ÅRS JUBILEUM", "r5", "El", 3590, 1000, "RN Automotive Eskilstuna", "Eskilstuna", "https://rnautomotive.se/bilar/241613/pc-nc-renault-5-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Renault", "5 E-Tech", "5 E-Tech TECHNO *1-ÅRS JUBILEUM", "r5", "El", 3590, 1000, "RN Automotive Haninge", "Haninge", "https://rnautomotive.se/bilar/236810/pc-nc-renault-5-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Renault", "5 E-Tech", "5 E-Tech E-Tech Techno 52KWH", "r5", "El", 3990, 1000, "RN Automotive Eskilstuna", "Eskilstuna", "https://rnautomotive.se/bilar/265434/pc-nc-renault-5-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Renault", "5 E-Tech", "5 E-Tech E-TECH EV52", "r5", "El", 3990, 1000, "RN Automotive Mölndal", "Mölndal", "https://rnautomotive.se/bilar/247956/pc-nc-renault-5-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Renault", "5 E-Tech", "5 E-Tech", "r5", "El", 3990, 1000, "RN Automotive Haninge", "Haninge", "https://rnautomotive.se/bilar/222462/pc-nc-renault-5-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Renault", "5 E-Tech", "5 E-Tech E-TECH ICONIC FIVE EV52 *1-ÅRS JUBILEUM", "r5", "El", 3990, 1000, "RN Automotive Hisings Kärra", "Hisings Kärra", "https://rnautomotive.se/bilar/225036/pc-nc-renault-5-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Renault", "5 E-Tech", "5 E-Tech Roland Garros", "r5", "El", 4290, 1000, "RN Automotive Spånga", "", "https://rnautomotive.se/bilar/220064/pc-nc-renault-5-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "Ort: Spånga", 0),
      SD("Renault", "5 E-Tech", "5 E-Tech Iconic", "r5", "El", 4490, 1000, "RN Automotive Spånga", "", "https://rnautomotive.se/bilar/206126/pc-nc-renault-5-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "Ort: Spånga", 0),
      SD("Renault", "5 E-Tech", "5 E-Tech Icopnic", "r5", "El", 4490, 1000, "RN Automotive Spånga", "", "https://rnautomotive.se/bilar/206124/pc-nc-renault-5-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "Ort: Spånga", 0),
      SD("Renault", "5 E-Tech", "5 E-Tech Iconic", "r5", "El", 4490, 1000, "RN Automotive Haninge", "Haninge", "https://rnautomotive.se/bilar/222432/pc-nc-renault-5-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Renault", "5 E-Tech", "5 E-Tech Iconic", "r5", "El", 4490, 1000, "RN Automotive Haninge", "Haninge", "https://rnautomotive.se/bilar/222425/pc-nc-renault-5-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Renault", "5 E-Tech", "5 E-Tech Evolution", "r5", "El", 3490, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/261123/pc-fv-renault-5-e-tech-0", 0, [995, 59], null, 0, "2027-01-09", 0, "", 0),
      SD("Renault", "5 E-Tech", "5 E-Tech Evolution", "r5", "El", 3490, 1000, "RN Automotive Spånga", "", "https://rnautomotive.se/bilar/245444/pc-nc-renault-5-e-tech-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "Ort: Spånga", 0),
      SD("Renault", "5 E-Tech", "5 E-Tech ELECTRIC EVOLUTION EV40 // vinterhjul", "r5", "El", 3490, 1000, "RN Automotive Hisings Kärra", "Hisings Kärra", "https://rnautomotive.se/bilar/254352/pc-nc-renault-5-e-tech-2027", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Renault", "5 E-Tech", "5 E-Tech ELECTRIC EV40 EVOLUTION // vinterhjul", "r5", "El", 3490, 1000, "RN Automotive Hisings Kärra", "Hisings Kärra", "https://rnautomotive.se/bilar/264808/pc-nc-renault-5-e-tech-2027", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Renault", "5 E-Tech", "5 E-Tech techno 52kWh II", "r5", "El", 3490, 1000, "Brandt Bil Skövde", "", "https://www.brandtbil.se/bilar-i-lager/renault/5-e-tech/xmp06p-renault-5-e-tech/", -1, null, null, 0, null, 1, "Ort: Skövde", 0),
      SD("Renault", "5 E-Tech", "5 E-Tech E-Tech Evolution – Ikonen är tillbaka, nu helt elektrisk", "r5", "El", 3490, 1000, "Brandt Bil Vänersborg", "", "https://www.brandtbil.se/bilar-i-lager/renault/5-e-tech/odr05u-renault-5-e-tech/", -1, null, null, 0, null, 1, "Ort: Vänersborg", 0),
      SD("Renault", "5 E-Tech", "5 E-Tech evolution 40kWh II", "r5", "El", 3490, 0, "Rolf Ericson Bil Ludvika", "Ludvika", "https://rebil.se/bilsok/772a88bc-b955-5140-8e4d-ea807e3884df", -1, null, null, 0, null, 1, "", 0),
      SD("Renault", "5 E-Tech", "5 E-Tech ELECTRIC TECHNO EV52", "r5", "El", 3590, 1000, "RN Automotive Mölndal", "Mölndal", "https://rnautomotive.se/bilar/239307/pc-nc-renault-5-e-tech-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Renault", "5 E-Tech", "5 E-Tech TECHNO *1-ÅRS JUBILEUM", "r5", "El", 3590, 1000, "RN Automotive Haninge", "Haninge", "https://rnautomotive.se/bilar/237521/pc-nc-renault-5-e-tech-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Renault", "5 E-Tech", "5 E-Tech ICONIC", "r5", "El", 3790, 1000, "RN Automotive Spånga", "", "https://rnautomotive.se/bilar/189444/pc-nc-renault-5-e-tech-2025", 0, [995, 59], null, 0, "2026-12-31", 1, "Ort: Spånga", 0),
      SD("Renault", "5 E-Tech", "5 E-Tech R5 E-Tech Exklusiv Roland Garros 52kWh/ räckvidd 410", "r5", "El", 3980, 1000, "Brandt Bil Vänersborg", "", "https://www.brandtbil.se/bilar-i-lager/renault/5-e-tech/kum16t-renault-5-e-tech/", -1, null, null, 0, null, 1, "Ort: Vänersborg", 0),
      SD("Renault", "5 E-Tech", "5 E-Tech Techno", "r5", "El", 3990, 1000, "RN Automotive Spånga", "", "https://rnautomotive.se/bilar/258663/pc-nc-renault-5-e-tech-2027", 0, [995, 59], null, 0, "2026-12-31", 1, "Ort: Spånga", 0),
      SD("Renault", "5 E-Tech", "5 E-Tech E-TECH ELECTRIC TECHNO EV52 // vinterhjul", "r5", "El", 3990, 1000, "RN Automotive Hisings Kärra", "Hisings Kärra", "https://rnautomotive.se/bilar/253682/pc-nc-renault-5-e-tech-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Renault", "5 E-Tech", "5 E-Tech ELECTRIC TECHNO EV52 // vinterhjul", "r5", "El", 3990, 1000, "RN Automotive Hisings Kärra", "Hisings Kärra", "https://rnautomotive.se/bilar/245354/pc-nc-renault-5-e-tech-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Renault", "5 E-Tech", "5 E-Tech R5 E-TECH ELECTRIC TECHNO EV52 // vinterhjul", "r5", "El", 3990, 1000, "RN Automotive Hisings Kärra", "Hisings Kärra", "https://rnautomotive.se/bilar/253679/pc-nc-renault-5-e-tech-2027", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Renault", "5 E-Tech", "5 E-Tech ELECTRIC TECHNO EV52 // vinterhjul", "r5", "El", 3990, 1000, "RN Automotive Hisings Kärra", "Hisings Kärra", "https://rnautomotive.se/bilar/265209/pc-nc-renault-5-e-tech-2027", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Renault", "5 E-Tech", "5 E-Tech Techno", "r5", "El", 3990, 1000, "RN Automotive Spånga", "", "https://rnautomotive.se/bilar/228837/pc-nc-renault-5-e-tech-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "Ort: Spånga", 0),
      SD("Renault", "5 E-Tech", "5 E-Tech TECHNO", "r5", "El", 3990, 1000, "RN Automotive Haninge", "Haninge", "https://rnautomotive.se/bilar/253436/pc-nc-renault-5-e-tech-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Renault", "5 E-Tech", "5 E-Tech Techno 52kWh/ Unik design/ Elektrisk körglädje/ 150 Hk", "r5", "El", 3990, 1000, "Brandt Bil Vänersborg", "", "https://www.brandtbil.se/bilar-i-lager/renault/5-e-tech/oeh97l-renault-5-e-tech/", -1, null, null, 0, null, 1, "Ort: Vänersborg", 0),
      SD("Renault", "5 E-Tech", "5 E-Tech R5 E-Tech techno 52kWh", "r5", "El", 3990, 0, "Rolf Ericson Bil Falun", "", "https://rebil.se/bilsok/6bf25ff8-b4d4-4880-8c71-e230d41a3502", -1, null, null, 0, null, 1, "Ort: Falun", 0),
      SD("Renault", "5 E-Tech", "5 E-Tech Iconic", "r5", "El", 4490, 1000, "RN Automotive Spånga", "", "https://rnautomotive.se/bilar/255056/pc-nc-renault-5-e-tech-2027", 0, [995, 59], null, 0, "2026-12-31", 1, "Ort: Spånga", 0),
      SD("Renault", "5 E-Tech", "5 E-Tech Iconic", "r5", "El", 4490, 1000, "RN Automotive Spånga", "", "https://rnautomotive.se/bilar/228873/pc-nc-renault-5-e-tech-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "Ort: Spånga", 0),
      SD("Renault", "5 E-Tech", "5 E-Tech Iconic Five 52kWh", "r5", "El", 4490, 1000, "RN Automotive Eskilstuna", "Eskilstuna", "https://rnautomotive.se/bilar/260305/pc-nc-renault-5-e-tech-2027", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Renault", "5 E-Tech", "5 E-Tech Iconic 52kWh", "r5", "El", 4490, 1000, "RN Automotive Haninge", "Haninge", "https://rnautomotive.se/bilar/232861/pc-nc-renault-5-e-tech-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Renault", "5 E-Tech", "5 E-Tech electric", "r5", "El", 3490, 1000, "Renault (nationellt pris)", "", "https://www.renault.se/kopa/privatleasing", 0, [995, 59], null, 0, "2027-01-04", 0, "", 1),
      SD("Renault", "Captur", "Captur techno mildhybrid 140 edc", null, "Hybrid", 4490, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260850/pc-fv-renault-captur-0", 0, [995, 59], null, 0, "2027-01-09", 0, "", 0),
      SD("Renault", "Captur", "Captur TECHNO MILDHYBRID 140 EDC * 1-ÅRS JUBILEUM", null, "Hybrid", 4490, 1000, "RN Automotive Eskilstuna", "Eskilstuna", "https://rnautomotive.se/bilar/227114/pc-nc-renault-captur-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Renault", "Captur", "Captur Techno Mildybrid 140 EDC", null, "Hybrid", 4490, 1000, "RN Automotive Mölndal", "Mölndal", "https://rnautomotive.se/bilar/248450/pc-nc-renault-captur-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Renault", "Captur", "Captur Techno Automat Navigation Rattvärme Apple Carplay", null, "Bensin", 4490, 1000, "Brandt Bil Skövde", "", "https://www.brandtbil.se/bilar-i-lager/renault/captur/bjb95w-renault-captur/", -1, null, null, 0, "2027-01-04", 1, "Ort: Skövde", 0),
      SD("Renault", "Clio", "CLIO TECHNO TCE 115 EDC", null, "Bensin", 2990, 1000, "RN Automotive Mölndal", "Mölndal", "https://rnautomotive.se/bilar/248392/pc-nc-renault-clio-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Renault", "Clio", "Clio TECHNO TCE 115 *1-ÅRS JUBILEUM", null, "Bensin", 3590, 1000, "RN Automotive Hisings Kärra", "Hisings Kärra", "https://rnautomotive.se/bilar/223213/pc-nc-renault-clio-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Renault", "Clio", "Clio Techno *1-ÅRS JUBILEUM", null, "Bensin", 3595, 1000, "RN Automotive Haninge", "Haninge", "https://rnautomotive.se/bilar/227633/pc-nc-renault-clio-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Renault", "Clio", "Clio", null, "Bensin", 3990, 1000, "Renault (nationellt pris)", "", "https://www.renault.se/kopa/privatleasing", 0, [995, 59], null, 0, "2027-01-04", 0, "", 1),
      SD("Renault", "Clio", "Clio Techno TCe 115", null, "Bensin", 3990, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260801/pc-fv-renault-clio-0", 0, [995, 59], null, 0, "2027-01-09", 0, "", 0),
      SD("Renault", "Clio", "Clio Techno *1-ÅRS JUBILEUM", null, "Bensin", 3990, 1000, "RN Automotive Spånga", "", "https://rnautomotive.se/bilar/241192/pc-nc-renault-clio-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "Ort: Spånga", 0),
      SD("Renault", "Clio", "Clio Techno TCE 115 EDC *1-ÅRS JUBILEUM", null, "Bensin", 3990, 1000, "RN Automotive Eskilstuna", "Eskilstuna", "https://rnautomotive.se/bilar/223542/pc-nc-renault-clio-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Renault", "Clio", "Clio Techno", null, "Bensin", 3990, 1000, "RN Automotive Haninge", "Haninge", "https://rnautomotive.se/bilar/227429/pc-nc-renault-clio-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Renault", "Clio", "Clio Techno / Vinterhjul", null, "Bensin", 3990, 1000, "RN Automotive Mölndal", "Mölndal", "https://rnautomotive.se/bilar/248391/pc-nc-renault-clio-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Renault", "Clio", "Clio Techno", null, "Bensin", 3990, 1000, "RN Automotive Spånga", "", "https://rnautomotive.se/bilar/242604/pc-nc-renault-clio-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "Ort: Spånga", 0),
      SD("Renault", "Clio", "Clio Techno", null, "Bensin", 3990, 1000, "RN Automotive Mölndal", "Mölndal", "https://rnautomotive.se/bilar/235362/pc-nc-renault-clio-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Renault", "Clio", "Clio TCe 115 Techno VINTERHJUL", null, "Bensin", 3990, 1000, "Brandt Bil Vänersborg", "", "https://www.brandtbil.se/bilar-i-lager/renault/clio/elu98k-renault-clio/", -1, null, null, 0, "2027-01-04", 1, "Ort: Vänersborg", 0),
      SD("Renault", "Clio", "Clio TCe 115 techno 5-d", null, "Bensin", 3990, 0, "Rolf Ericson Bil Ludvika", "Ludvika", "https://rebil.se/bilsok/49325b48-c77b-4d1b-8810-82533fb5a3a3", -1, null, null, 0, null, 1, "", 0),
      SD("Renault", "Clio", "Clio TCe 115 techno 5-d", null, "Bensin", 3990, 0, "Rolf Ericson Bil Falun", "", "https://rebil.se/bilsok/73ca4703-6f6f-4517-98b0-1859a6ef8841", -1, null, null, 0, null, 1, "Ort: Falun", 0),
      SD("Renault", "Clio", "Clio TCe 115 techno", null, "Bensin", 3990, 1000, "Skobes Bil Nyköping", "Nyköping", "https://www.skobes.se/fordon/nykoping/5ecbd101-df5d-4e9e-950d-4d1be1cba0b2/renault-clio-tce-115-techno/", -1, null, null, 0, null, 1, "", 0),
      SD("Renault", "Megane E-Tech", "MEGANE E-TECH ELECTRIC", null, "El", 4590, 1000, "Rolf Ericson Bil", "", "https://rebil.se/erbjudanden/renault/renault-megane-e-tech-electric/", -1, [995, 59], null, 0, "2027-01-04", 0, "", 0),
      SD("Renault", "Megane E-Tech", "Megane E-Tech Nya Renault Megane E-Tech electric – Techno EV67", null, "El", 4590, 1000, "Bilbolaget", "", "https://bilbolaget.nu/erbjudanden/renault-megane-e-tech-electric/", -1, [995, 59], null, 0, "2027-01-04", 0, "", 0),
      SD("Renault", "Megane E-Tech", "Megane E-Tech electric", null, "El", 4590, 1000, "Renault (nationellt pris)", "", "https://www.renault.se/kopa/privatleasing", 0, [995, 59], null, 0, "2027-01-04", 0, "", 1),
      SD("Renault", "Rafale", "Rafale Plug-In Hybrid", null, "Laddhybrid", 7790, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/260873/pc-fv-renault-rafale-0", 0, [995, 59], null, 0, "2027-01-09", 0, "", 0),
      SD("Renault", "Rafale", "Rafale Esprit Alpine Edition+", null, "Laddhybrid", 7790, 1000, "RN Automotive Spånga", "", "https://rnautomotive.se/bilar/249921/pc-nc-renault-rafale-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "Ort: Spånga", 0),
      SD("Renault", "Rafale", "Rafale ATELIER ALPINE", null, "Laddhybrid", 8390, 1000, "RN Automotive Spånga", "", "https://rnautomotive.se/bilar/228874/pc-nc-renault-rafale-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "Ort: Spånga", 0),
      SD("Renault", "Scenic E-Tech", "SCENIC E-TECH ELECTRIC", null, "El", 4790, 1000, "Rolf Ericson Bil", "", "https://rebil.se/erbjudanden/renault/renault-scenic-e-tech-electric/", -1, [995, 59], null, 0, "2027-01-04", 0, "", 0),
      SD("Renault", "Scenic E-Tech", "Scenic E-Tech – Scenic Techno EV67", null, "El", 4790, 1000, "Bilbolaget", "", "https://bilbolaget.nu/erbjudanden/renault-scenic-e-tech-electric/", -1, [995, 59], null, 0, "2026-12-30", 0, "", 0),
      SD("Renault", "Scenic E-Tech", "Scenic E-Tech electric", null, "El", 4990, 1000, "Helmia Bil", "", "https://helmia.se/kopa/renault/erbjudande/renault-scenic-e-tech-electric-privatleasing/", -1, [995, 59], null, 0, "2026-12-30", 0, "", 0),
      SD("Renault", "Scenic E-Tech", "SCENIC", null, "El", 4990, 1000, "Bilmånsson", "", "https://www.bilmansson.se/kampanjer/renault-scenic/", -1, [995, 59], null, 0, "2027-01-04", 0, "", 0),
      SD("Renault", "Scenic E-Tech", "Scenic E-Tech Techno 87kWh/ Modern och stilfull/220 hk", null, "El", 4736, 1000, "Brandt Bil Lidköping", "Lidköping", "https://www.brandtbil.se/bilar-i-lager/renault/scenic-e-tech/fbw36t-renault-scenic-e-tech/", -1, null, null, 0, null, 1, "", 0),
      SD("Renault", "Scenic E-Tech", "Scenic E-Tech electric", null, "El", 4790, 1000, "Renault (nationellt pris)", "", "https://www.renault.se/kopa/privatleasing", 0, [995, 59], null, 0, "2027-01-04", 0, "", 1),
      SD("Renault", "Scenic E-Tech", "Scenic E-Tech techno EV87", null, "El", 4990, 1000, "Hedin Automotive", "", "https://hedinautomotive.se/bilar/kop-bil/261125/pc-fv-renault-scenic-0", 0, [995, 59], null, 0, "2027-01-09", 0, "", 0),
      SD("Renault", "Scenic E-Tech", "Scenic E-Tech Techno", null, "El", 4990, 1000, "RN Automotive Spånga", "", "https://rnautomotive.se/bilar/206171/pc-nc-renault-scenic-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "Ort: Spånga", 0),
      SD("Renault", "Scenic E-Tech", "Scenic E-Tech E-TECH ELECTRIC TECHNO EV87 // vinterhjul", null, "El", 4990, 1000, "RN Automotive Hisings Kärra", "Hisings Kärra", "https://rnautomotive.se/bilar/258007/pc-nc-renault-scenic-2027", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Renault", "Scenic E-Tech", "Scenic E-Tech Techno", null, "El", 4990, 1000, "RN Automotive Haninge", "Haninge", "https://rnautomotive.se/bilar/259522/pc-nc-renault-scenic-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Renault", "Scenic E-Tech", "Scenic E-Tech ELECTRIC TECHNO 87KW / Vinterhjul", null, "El", 4990, 1000, "RN Automotive Mölndal", "Mölndal", "https://rnautomotive.se/bilar/249375/pc-nc-renault-scenic-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Renault", "Scenic E-Tech", "Scenic E-Tech ESPRIT ALPINE 87 KWH LONG RANGE", null, "El", 5190, 1000, "RN Automotive Haninge", "Haninge", "https://rnautomotive.se/bilar/222446/pc-nc-renault-scenic-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "", 0),
      SD("Renault", "Scenic E-Tech", "Scenic E-Tech Esprit Alpine", null, "El", 5790, 1000, "RN Automotive Spånga", "", "https://rnautomotive.se/bilar/205457/pc-nc-renault-scenic-2026", 0, [995, 59], null, 0, "2026-12-31", 1, "Ort: Spånga", 0),
      SD("Seat", "Arona", "Arona TSI 115 Style DSG", null, "Bensin", 3345, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/seat/nya-seat-arona", 10000, null, null, 0, null, 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Seat", "Arona", "Arona", null, "Bensin", 3345, 1000, "Toveks Bil", "", "https://toveksbil.se/kampanjer/seat-arona", 10000, null, null, 0, null, 0, "", 0),
      SD("Seat", "Arona", "Arona 1.0 TSI 115 DSG STYLE", null, "Bensin", 3620, 1000, "Möller Bil Uppsala", "Uppsala", "https://mollerbil.se/bilar-i-lager/kfm71w", 10000, null, null, 0, null, 1, "", 0),
      SD("Seat", "Arona", "Arona 1.0 TSI 115 DSG STYLE", null, "Bensin", 3695, 1000, "Möller Bil Uppsala", "Uppsala", "https://mollerbil.se/bilar-i-lager/emm35a", 10000, null, null, 0, null, 1, "", 0),
      SD("Seat", "Ibiza", "Ibiza MPI 80 Reference", "ibiza", "Bensin", 2695, 1000, "Toveks Bil", "", "https://toveksbil.se/kampanjer/seat-ibiza", 10000, null, null, 0, null, 0, "", 0),
      SD("Seat", "Ibiza", "Ibiza TSI 115 DSG Style", "ibiza", "Bensin", 3195, 1000, "Toveks Bil", "", "https://toveksbil.se/kampanjer/seat-ibiza", 10000, null, null, 0, null, 0, "", 0),
      SD("Seat", "Ibiza", "Ibiza MPI 80", "ibiza", "Bensin", 2695, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/seat/nya-seat-ibiza", 10000, null, null, 0, null, 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Seat", "Leon Sportstourer", "Leon Sportstourer Style TSI 115", null, "Bensin", 2795, 1000, "Toveks Bil", "", "https://toveksbil.se/kampanjer/seat-leon-sportstourer", 10000, null, null, 0, null, 0, "", 0),
      SD("Seat", "Leon Sportstourer", "Leon Sportstourer Style TSI 115", null, "Bensin", 2895, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/seat/seat-leon-sportstourer", 10000, null, null, 0, null, 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Seat", "Leon Sportstourer", "Leon Sportstourer Style eTSI 115 hk DSG", null, "Bensin", 2895, 1000, "Toveks Bil", "", "https://toveksbil.se/kampanjer/seat-leon-sportstourer", 10000, null, null, 0, null, 0, "", 0),
      SD("Seat", "Leon Sportstourer", "Leon Sportstourer Style eTSI 115 DSG", null, "Bensin", 3295, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/seat/seat-leon-sportstourer", 10000, null, null, 0, null, 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Skoda", "Elroq", "Elroq", "elroq", "El", 3995, 1000, "Engströms Bil Linköping", "Linköping", "https://www.engstromsbil.se/kampanj/nya-skoda-elroq/", -1, null, null, 0, null, 0, "", 0),
      SD("Skoda", "Elroq", "Elroq Nya Škoda Elroq", "elroq", "El", 3995, 1000, "Bilcentrumgruppen", "", "https://bilcentrumgruppen.se/kampanjer/skoda-elroq", 10000, null, null, 0, null, 0, "", 0),
      SD("Skoda", "Elroq", "Elroq 60 Explore Edition", "elroq", "El", 3995, 1000, "Bilkompani Kalmar", "Kalmar", "https://bilar.bilkompani.se/skoda-elroq-60-explore-edition-privatleasing-kampanj/QNG304", -1, null, null, 0, null, 1, "", 0),
      SD("Skoda", "Elroq", "Elroq", "elroq", "El", 4295, 1000, "Lecab Bil", "", "https://lecab.se/erbjudande/skoda-elroq-4/", 0, null, null, 0, null, 0, "", 0),
      SD("Skoda", "Elroq", "Elroq", "elroq", "El", 4295, 1000, "Toveks Bil", "", "https://toveksbil.se/kampanjer/skoda-elroq", 0, null, null, 0, null, 0, "", 0),
      SD("Skoda", "Elroq", "Elroq Elroq 85 82kWh", "elroq", "El", 4695, 1000, "Din Bil / Skoda Sätra", "", "https://dinbil.se/skoda/bilar-i-lager/alla-bilar-i-lager/elroq8", -1, [495, 0], null, 0, null, 1, "Ort: Sätra. Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Skoda", "Elroq", "Elroq 60 Selection Explore Edition", "elroq", "El", 4295, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/skoda/skoda-elroq", 0, null, null, 0, "2027-03-31", 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Skoda", "Elroq", "Elroq 85 Selection Explore Edition", "elroq", "El", 4995, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/skoda/skoda-elroq", 0, null, null, 0, "2027-03-31", 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Skoda", "Enyaq", "Enyaq 85 Solid Edition", "enyaq", "El", 4995, 1000, "Engströms Bil Linköping", "Linköping", "https://www.engstromsbil.se/kampanj/skoda-enyaq-coupe/", -1, null, null, 0, null, 0, "", 0),
      SD("Skoda", "Enyaq", "Enyaq Nya Škoda Enyaq", "enyaq", "El", 4995, 1000, "Bilcentrumgruppen", "", "https://bilcentrumgruppen.se/kampanjer/skoda-enyaq-nya", 10000, null, null, 0, null, 0, "", 0),
      SD("Skoda", "Enyaq", "Enyaq 85 SELECTION 82 KWH ELMOTOR 286 HK 1 VXL", "enyaq", "El", 4995, 1000, "Din Bil / Skoda Södertälje", "Södertälje", "https://dinbil.se/skoda/bilar-i-lager/alla-bilar-i-lager/ftj36z", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Skoda", "Enyaq", "Enyaq 85 Solid Edition", "enyaq", "El", 4995, 1000, "Bilkompani Kalmar", "Kalmar", "https://bilar.bilkompani.se/skoda-enyaq-85-solid-edition-privatleasing-kampanj/QNG275", -1, null, null, 0, null, 1, "", 0),
      SD("Skoda", "Enyaq", "Enyaq", "enyaq", "El", 5295, 1000, "Lecab Bil", "", "https://lecab.se/erbjudande/skoda-enyaq-2/", 0, null, null, 0, null, 0, "", 0),
      SD("Skoda", "Enyaq", "Enyaq", "enyaq", "El", 5295, 1000, "Toveks Bil", "", "https://toveksbil.se/kampanjer/skoda-enyaq", 0, null, null, 0, null, 0, "", 0),
      SD("Skoda", "Enyaq Coupé", "Enyaq Coupé", "enyaqc", "El", 6995, 1000, "Lecab Bil", "", "https://lecab.se/erbjudande/skoda-enyaq-coupe/", 0, null, null, 0, null, 0, "", 0),
      SD("Skoda", "Enyaq", "Enyaq 85 Solid Edition", "enyaq", "El", 5295, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/skoda/skoda-enyaq", 0, null, null, 0, "2027-03-31", 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Skoda", "Enyaq", "Enyaq 85x Solid Edition", "enyaq", "El", 5475, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/skoda/skoda-enyaq", 0, null, null, 0, "2027-03-31", 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Skoda", "Enyaq", "Enyaq 85x Sportline", "enyaq", "El", 5945, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/skoda/skoda-enyaq", 0, null, null, 0, "2027-03-31", 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Skoda", "Enyaq Coupé", "Enyaq Coupé 85X RS Solid Edition", "enyaqc", "El", 6995, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/skoda/skoda-enyaq-coupe-2", 0, null, null, 0, "2027-03-31", 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Skoda", "Epiq", "Epiq 35 Essence", "epiq", "El", 2795, 1000, "Engströms Bil Linköping", "Linköping", "https://www.engstromsbil.se/kampanj/skoda-epiq-55-essence/", -1, null, null, 0, null, 0, "", 0),
      SD("Skoda", "Epiq", "Epiq 35 Essence 116HK", "epiq", "El", 2795, 1000, "Toveks Bil Lidköping", "Lidköping", "https://toveksbil.se/bilar/skoda-epiq-29c9bb", -1, null, null, 0, null, 0, "", 0),
      SD("Skoda", "Epiq", "Epiq Nya Škoda Epiq 100% elektrisk", "epiq", "El", 3169, 1000, "Bilcentrumgruppen", "", "https://bilcentrumgruppen.se/kampanjer/skoda-epiq", 10000, null, null, 0, null, 0, "", 0),
      SD("Skoda", "Epiq", "Epiq Nya Škoda Epiq", "epiq", "El", 3295, 1000, "Möller Bil", "", "https://mollerbil.se/erbjudanden/skoda-epiq", -1, null, null, 0, "2027-03-31", 0, "", 0),
      SD("Skoda", "Epiq", "Epiq 55 43mil räckvidd", "epiq", "El", 3295, 1000, "Bilkompani Kalmar", "Kalmar", "https://bilar.bilkompani.se/skoda-epiq-55-43mil-rackvidd-privatleasing-kampanj-fr-3295/QNY995", -1, null, null, 0, null, 1, "", 0),
      SD("Skoda", "Epiq", "Epiq 55 55 Essence 211hk", "epiq", "El", 3295, 0, "Toveks Bil Lidköping", "Lidköping", "https://toveksbil.se/bilar/skoda-epiq-55-9d1488", -1, null, null, 0, null, 0, "", 0),
      SD("Skoda", "Epiq", "Epiq 55 Essence kWh", "epiq", "El", 3595, 1000, "Bilcentrumgruppen Kristianstad", "Kristianstad", "https://bilcentrumgruppen.se/sok/7abdaea6-3690-40cc-8a3a-e668d970dde8", 10000, null, null, 0, null, 1, "", 0),
      SD("Skoda", "Epiq", "Epiq Essence 55", "epiq", "El", 3895, 1000, "Din Bil / Skoda Bredden", "", "https://dinbil.se/skoda/bilar-i-lager/alla-bilar-i-lager/epc123", -1, [495, 0], null, 0, null, 1, "Ort: Bredden. Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Skoda", "Epiq", "Epiq", "epiq", "El", 3995, 1000, "Toveks Bil", "", "https://toveksbil.se/kampanjer/skoda-epiq", 0, null, null, 0, null, 0, "", 0),
      SD("Skoda", "Epiq", "Epiq 40 Essence", "epiq", "El", 3475, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/skoda/skoda-epiq", 0, null, null, 0, "2027-03-31", 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Skoda", "Epiq", "Epiq 55 Essence", "epiq", "El", 3995, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/skoda/skoda-epiq", 0, null, null, 0, "2027-03-31", 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Skoda", "Epiq", "Epiq 55 Selection", "epiq", "El", 4525, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/skoda/skoda-epiq", 0, null, null, 0, "2027-03-31", 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Skoda", "Epiq", "Epiq Selection 40", "epiq", "El", 3995, 1000, "Din Bil (Skoda, alla anläggningar)", "", "https://dinbil.se/skoda/erbjudanden/nya-skoda-epiq", 0, [495, 0], null, 0, "2027-03-31", 0, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Skoda", "Fabia", "Fabia", "fabia", "Bensin", 2895, 1000, "Toveks Bil", "", "https://toveksbil.se/kampanjer/skoda-fabia", 0, null, null, 0, null, 0, "", 0),
      SD("Skoda", "Fabia", "Fabia MONTE CARLO 1,0 TSI 116 HK 7 VXL DSG", "fabia", "Bensin", 2995, 1000, "Din Bil / Skoda Södertälje", "Södertälje", "https://dinbil.se/skoda/bilar-i-lager/alla-bilar-i-lager/sox88a", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Skoda", "Fabia", "Fabia Monte Carlo Explore 1.0 TSI 116hk För", "fabia", "Bensin", 2995, 0, "Bilkompani Kalmar", "Kalmar", "https://bilar.bilkompani.se/skoda-fabia-monte-carlo-explore-10-tsi-116hk-for-omgaende-lev/QNZ126", -1, null, null, 0, null, 1, "", 0),
      SD("Skoda", "Fabia", "Fabia MONTE CARLO 1,0 TSI 116 HK 7 VXL DSG", "fabia", "Bensin", 3099, 1000, "Din Bil / Skoda Täby", "Täby", "https://dinbil.se/skoda/bilar-i-lager/alla-bilar-i-lager/okw02t", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Skoda", "Fabia", "Fabia Monte Carlo TSI 110 DSG", "fabia", "Bensin", 2895, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/skoda/skoda-fabia", 0, null, null, 0, "2027-03-31", 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Skoda", "Kamiq", "Kamiq 2027 SELECTION 1,0 TSI 116HK DSG", "kamiq", "Bensin", 2395, 1000, "Din Bil / Skoda Sätra", "", "https://dinbil.se/skoda/bilar-i-lager/alla-bilar-i-lager/kamiq1", -1, [495, 0], null, 0, null, 1, "Ort: Sätra. Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Skoda", "Kamiq", "Kamiq", "kamiq", "Bensin", 2895, 1000, "Toveks Bil", "", "https://toveksbil.se/kampanjer/skoda-kamiq", 0, null, null, 0, null, 0, "", 0),
      SD("Skoda", "Kamiq", "Kamiq Explore 1.0 TSI 116hk Aut", "kamiq", "Bensin", 2995, 1000, "Bilkompani Kalmar", "Kalmar", "https://bilar.bilkompani.se/skoda-kamiq-explore-10-tsi-116hk-aut-privatleasing/QNZ107", -1, null, null, 0, null, 1, "", 0),
      SD("Skoda", "Kamiq", "Kamiq Selection TSI116 DSG Leasing fr", "kamiq", "Bensin", 3295, 1000, "Din Bil / Skoda Bredden", "", "https://dinbil.se/skoda/bilar-i-lager/alla-bilar-i-lager/qqq124", -1, [495, 0], null, 0, null, 1, "Ort: Bredden. Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Skoda", "Kamiq", "Kamiq Selection TSI 115", "kamiq", "Bensin", 2725, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/skoda/skoda-kamiq", 0, null, null, 0, "2027-03-31", 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Skoda", "Kamiq", "Kamiq Selection TSI 115 DSG", "kamiq", "Bensin", 2895, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/skoda/skoda-kamiq", 0, null, null, 0, "2027-03-31", 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Skoda", "Kamiq", "Kamiq Selection 1,0 TSI 116hk DSG Automat", "kamiq", "Bensin", 2395, 1000, "Din Bil (Skoda, alla anläggningar)", "", "https://dinbil.se/skoda/erbjudanden/skoda-kamiq-selection-1-0-tsi-116-hk", 0, [495, 0], null, 0, null, 0, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Skoda", "Karoq", "Karoq Selection Explore 1.5 TSI 150hk Aut", "karoq", "Bensin", 3030, 1000, "Bilkompani Kalmar", "Kalmar", "https://bilar.bilkompani.se/skoda-karoq-selection-explore-15-tsi-150hk-aut-privatleasing/QNZ099", -1, null, null, 0, null, 1, "", 0),
      SD("Skoda", "Karoq", "Karoq", "karoq", "Bensin", 3195, 1000, "Toveks Bil", "", "https://toveksbil.se/kampanjer/skoda-karoq", 0, null, null, 0, null, 0, "", 0),
      SD("Skoda", "Karoq", "Karoq Selection TSI 150 DSG", "karoq", "Bensin", 3295, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/skoda/skoda-karoq", 0, null, null, 0, "2027-03-31", 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Skoda", "Karoq", "Karoq TSI 150 DSG", "karoq", "Bensin", 3295, 1000, "Din Bil (Skoda, alla anläggningar)", "", "https://dinbil.se/skoda/erbjudanden/skoda-karoq-tsi-150-dsg", 0, [495, 0], null, 0, null, 0, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Skoda", "Kodiaq", "Kodiaq Selection Explore Mildhybrid 150hk", "kodiaq", "Bensin", 3645, 1000, "Bilkompani Kalmar", "Kalmar", "https://bilar.bilkompani.se/skoda-kodiaq-selection-explore-mildhybrid-150hk-privatleasing/QQJ117", 20000, null, null, 0, null, 1, "", 0),
      SD("Skoda", "Kodiaq", "Kodiaq Selection Explore TSI 150 hk m-HEV DSG", "kodiaq", "Hybrid", 3995, 1000, "Toveks Bil", "", "https://toveksbil.se/kampanjer/skoda-kodiaq", 0, null, null, 0, null, 0, "", 0),
      SD("Skoda", "Kodiaq", "Kodiaq Selection Explore Edt iV 204hk Aut Drag Värmare Leasing", "kodiaq", "Hybrid", 4265, 1000, "Bilkompani Kalmar", "Kalmar", "https://bilar.bilkompani.se/skoda-kodiaq-selection-explore-edt-iv-204hk-aut-drag-varmare-leasing/QPV326", 20000, null, null, 0, null, 1, "", 0),
      SD("Skoda", "Kodiaq", "Kodiaq iV laddhybrid", "kodiaq", "Laddhybrid", 5195, 1000, "Möller Bil", "", "https://mollerbil.se/erbjudanden/kodiaq-laddhybrid", -1, null, null, 0, "2027-03-31", 0, "", 0),
      SD("Skoda", "Kodiaq", "Kodiaq Selection-Explore Edition TSI 204 hk DSG iV", "kodiaq", "Laddhybrid", 5195, 1000, "Toveks Bil", "", "https://toveksbil.se/kampanjer/skoda-kodiaq", 0, null, null, 0, null, 0, "", 0),
      SD("Skoda", "Kodiaq", "Kodiaq", "kodiaq", "Laddhybrid", 5280, 1000, "Din Bil / Skoda Sätra", "", "https://dinbil.se/skoda/bilar-i-lager/alla-bilar-i-lager/laddhy", -1, [495, 0], null, 0, null, 1, "Ort: Sätra. Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Skoda", "Kodiaq", "Kodiaq", "kodiaq", "Laddhybrid", 5645, 0, "Din Bil / Skoda Sätra", "", "https://dinbil.se/skoda/bilar-i-lager/alla-bilar-i-lager/kodiaq", -1, [495, 0], null, 0, null, 1, "Ort: Sätra. Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Skoda", "Kodiaq", "Kodiaq Sportline IV Plug-In-Hybrid Leasing", "kodiaq", "Laddhybrid", 5795, 1000, "Din Bil / Skoda Bredden", "", "https://dinbil.se/skoda/bilar-i-lager/alla-bilar-i-lager/kodspo", -1, [495, 0], null, 0, null, 1, "Ort: Bredden. Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Skoda", "Kodiaq", "Kodiaq Selection Explore TDI 193hk 4x4", "kodiaq", "Diesel", 5795, 1000, "Bilkompani Kalmar", "Kalmar", "https://bilar.bilkompani.se/skoda-kodiaq-selection-explore-tdi-193hk-4x4-privatleasing/QOH188", -1, null, null, 0, null, 1, "", 0),
      SD("Skoda", "Kodiaq", "Kodiaq Selection eTSI 150 DSG", "kodiaq", "Bensin", 3995, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/skoda/skoda-kodiaq", 0, null, null, 0, "2027-03-31", 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Skoda", "Kodiaq", "Kodiaq Selection TDI 193 DSG 4x4", "kodiaq", "Diesel", 4955, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/skoda/skoda-kodiaq", 0, null, null, 0, "2027-03-31", 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Skoda", "Kodiaq", "Kodiaq Selection TSI iV 204 DSG Business Edition", "kodiaq", "Bensin", 5195, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/skoda/skoda-kodiaq-iv", 0, null, null, 0, "2027-03-31", 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Skoda", "Octavia", "Octavia 1.5 TSI 116hk Aut Drag Värmare Kamera", null, "Bensin", 3030, 1000, "Bilkompani Kalmar", "Kalmar", "https://bilar.bilkompani.se/skoda-octavia-15-tsi-116hk-aut-drag-varmare-kamera-privatleasing/QOH178", -1, null, null, 0, null, 1, "", 0),
      SD("Skoda", "Octavia", "Octavia", null, "Bensin", 3295, 1000, "Toveks Bil", "", "https://toveksbil.se/kampanjer/skoda-octavia", 0, null, null, 0, null, 0, "", 0),
      SD("Skoda", "Octavia Combi", "Octavia Combi 1.5 TSI 150hk Aut", "octaviac", "Bensin", 3875, 1000, "Bilkompani Kalmar", "Kalmar", "https://bilar.bilkompani.se/skoda-octavia-combi-15-tsi-150hk-aut-privatleasing-kampanj/QTB452", -1, null, null, 0, null, 1, "", 0),
      SD("Skoda", "Octavia Combi", "Octavia Combi Selection TSI 116", "octaviac", "Bensin", 3195, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/skoda/skoda-octavia-combi", 0, null, null, 0, "2027-03-31", 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Skoda", "Octavia Combi", "Octavia Combi Selection TSI 116 DSG", "octaviac", "Bensin", 3295, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/skoda/skoda-octavia-combi", 0, null, null, 0, "2027-03-31", 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Skoda", "Octavia Combi", "Octavia Combi Selection 1.5 TSI m-HEV 116 hk 7 vxl Automat", "octaviac", "Bensin", 3295, 1000, "Din Bil (Skoda, alla anläggningar)", "", "https://dinbil.se/skoda/erbjudanden/skoda-octavia-combi", 0, [495, 0], null, 0, "2027-03-31", 0, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Skoda", "Octavia Combi", "Octavia Combi Sportline TSI 150 DSG", "octaviac", "Bensin", 4130, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/skoda/skoda-octavia-combi", 0, null, null, 0, "2027-03-31", 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Skoda", "Peaq", "Peaq", "peaq", "El", 6995, 1000, "Lecab Bil", "", "https://lecab.se/erbjudande/skoda-peaq/", 0, null, null, 0, null, 0, "", 0),
      SD("Skoda", "Peaq", "Peaq Nya Škoda Peaq", "peaq", "El", 6995, 1000, "Möller Bil", "", "https://mollerbil.se/erbjudanden/nya-skoda-peaq", -1, null, null, 0, "2027-03-31", 0, "", 0),
      SD("Skoda", "Peaq", "Peaq", "peaq", "El", 6995, 1000, "Toveks Bil", "", "https://toveksbil.se/kampanjer/skoda-peaq", -1, null, null, 0, null, 0, "", 0),
      SD("Skoda", "Peaq", "Peaq SELECTION 90X 91KWH 299HK", "peaq", "El", 7395, 1000, "Din Bil / Skoda Sätra", "", "https://dinbil.se/skoda/bilar-i-lager/alla-bilar-i-lager/peaq90", -1, [495, 0], null, 0, null, 1, "Ort: Sätra. Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Skoda", "Peaq", "Peaq 90 Selection Explore Edition", "peaq", "El", 6995, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/skoda/skoda-peaq", 0, null, null, 0, "2027-03-31", 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Skoda", "Peaq", "Peaq 90 Sportline Explore Edition", "peaq", "El", 7845, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/skoda/skoda-peaq", 0, null, null, 0, "2027-03-31", 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Skoda", "Peaq", "Peaq 90x Selection Explore Edition", "peaq", "El", 7445, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/skoda/skoda-peaq", 0, null, null, 0, "2027-03-31", 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Skoda", "Peaq", "Peaq 90x Sportline Explore Edition", "peaq", "El", 8295, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/skoda/skoda-peaq", 0, null, null, 0, "2027-03-31", 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Skoda", "Superb Combi", "Superb Selection Explore Edt iV 204hk Drag Värmare Leasing", "superb", "Hybrid", 4135, 1000, "Bilkompani Kalmar", "Kalmar", "https://bilar.bilkompani.se/skoda-superb-selection-explore-edt-iv-204hk-drag-varmare-leasing/QOH171", 20000, null, null, 0, null, 1, "", 0),
      SD("Skoda", "Superb Combi", "Superb Sportline Explore Edt iV 204hk Aut Drag Värmare Leasing", "superb", "Hybrid", 4310, 1000, "Bilkompani Kalmar", "Kalmar", "https://bilar.bilkompani.se/skoda-superb-sportline-explore-edt-iv-204hk-aut-drag-varmare-leasing/QPW864", 20000, null, null, 0, null, 1, "", 0),
      SD("Skoda", "Superb Combi", "Superb", "superb", "Laddhybrid", 5120, 1000, "Din Bil / Skoda Sätra", "", "https://dinbil.se/skoda/bilar-i-lager/alla-bilar-i-lager/supspt", -1, [495, 0], null, 0, null, 1, "Ort: Sätra. Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Skoda", "Superb Combi", "Superb", "superb", "Laddhybrid", 5195, 1000, "Toveks Bil", "", "https://toveksbil.se/kampanjer/skoda-superb", 0, null, null, 0, null, 0, "", 0),
      SD("Skoda", "Superb Combi", "Superb Combi Selection TSI iV 204 DSG", "superb", "Bensin", 5195, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/skoda/skoda-superb-combi_laddhybrid", 0, null, null, 0, "2027-03-31", 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Skoda", "Superb Combi", "Superb Combi Selection TSI 150 DSG", "superb", "Bensin", 5395, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/skoda/skoda-superb-combi", 0, null, null, 0, "2027-03-31", 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Skoda", "Superb Combi", "Superb Combi Selection TDI 193 DSG 4x4", "superb", "Diesel", 6195, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/skoda/skoda-superb-combi", 0, null, null, 0, "2027-03-31", 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Skoda", "Superb Combi", "Superb iV laddhybrid Selection", "superb", "Laddhybrid", 5195, 1000, "Din Bil (Skoda, alla anläggningar)", "", "https://dinbil.se/skoda/erbjudanden/skoda-superb-iv", 0, [495, 0], null, 0, "2027-03-31", 0, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Subaru", "E-Outback", "E-Outback Limited 74,7kWh 380hk AWD", null, "El", 8495, 1000, "Carplus", "", "https://carplus.se/bilar/subaru/subaru-e-outback-2026/", 0, [0, 0], null, 0, null, 0, "", 0),
      SD("Subaru", "Solterra", "Solterra Limited 73 kWh 343 hk AWD M2026", null, "El", 7195, 1000, "Carplus", "", "https://carplus.se/bilar/subaru/subaru-solterra-2026/", 0, [0, 0], null, 0, null, 0, "", 0),
      SD("Subaru", "Uncharted", "Uncharted FWD Adventure", null, "El", 5195, 0, "Torvalla Bil Värmdö", "", "https://www.torvallabil.se/bilar-i-lager/subaru/subaru-uncharted-fwd-adventure-jby30y", -1, null, null, 0, null, 1, "Sidan anger två olika körsträckor. Ort: Värmdö", 0),
      SD("Subaru", "Uncharted", "Uncharted FWD Limited", null, "El", 6195, 0, "Torvalla Bil Haninge", "Haninge", "https://www.torvallabil.se/bilar-i-lager/subaru/subaru-uncharted-fwd-limited-qnu683", -1, null, null, 0, null, 1, "Sidan anger två olika körsträckor", 0),
      SD("Subaru", "Uncharted", "Uncharted FWD Limited", null, "El", 6195, 0, "Torvalla Bil Värmdö", "", "https://www.torvallabil.se/bilar-i-lager/subaru/subaru-uncharted-fwd-limited-hah68e", -1, null, null, 0, null, 1, "Sidan anger två olika körsträckor. Ort: Värmdö", 0),
      SD("Subaru", "Uncharted", "Uncharted Adventure Adventure EV 57,7 kWh 167 hk", null, "El", 5995, 1000, "Carplus", "", "https://carplus.se/bilar/subaru/subaru-uncharted-adventure/", 0, [0, 0], null, 0, null, 0, "", 0),
      SD("Subaru", "Uncharted", "Uncharted Touring Touring EV 77 kWh 343 hk 4WD", null, "El", 7595, 1000, "Carplus", "", "https://carplus.se/bilar/subaru/subaru-uncharted-touring/", 0, [0, 0], null, 0, null, 0, "", 0),
      SD("Suzuki", "S-Cross", "S Cross 1.4T AT Hybrid 2WD Select", null, "Bensin", 3995, 1000, "Torvalla Bil Haninge", "Haninge", "https://www.torvallabil.se/bilar-i-lager/suzuki/suzuki-s-cross-1-4t-at-hybrid-2wd-select-xck33d", -1, null, null, 0, null, 1, "", 0),
      SD("Suzuki", "S-Cross", "S Cross 1.4T AT Hybrid 2WD Select", null, "Bensin", 4145, 1000, "Torvalla Bil Sätra", "", "https://www.torvallabil.se/bilar-i-lager/suzuki/suzuki-s-cross-1-4t-at-hybrid-2wd-select-qjg790", -1, null, null, 0, null, 1, "Ort: Sätra", 0),
      SD("Suzuki", "S-Cross", "S Cross 1.4T AT Hybrid 4x4 Select", null, "Bensin", 4295, 1000, "Torvalla Bil Haninge", "Haninge", "https://www.torvallabil.se/bilar-i-lager/suzuki/suzuki-s-cross-1-4t-at-hybrid-4x4-select-rcp33g", -1, null, null, 0, null, 1, "", 0),
      SD("Suzuki", "S-Cross", "S Cross 1.4T AT Hybrid 4x4 Select", null, "Bensin", 4295, 1000, "Torvalla Bil Sätra", "", "https://www.torvallabil.se/bilar-i-lager/suzuki/suzuki-s-cross-1-4t-at-hybrid-4x4-select-qjg777", -1, null, null, 0, null, 1, "Ort: Sätra", 0),
      SD("Suzuki", "Swift", "Swift 1.2 Hybrid AUT Select 83hk", null, "Bensin", 3145, 1000, "Torvalla Bil Haninge", "Haninge", "https://www.torvallabil.se/bilar-i-lager/suzuki/suzuki-swift-1-2-hybrid-aut-select-83hk-jbw26a", -1, null, null, 0, null, 1, "", 0),
      SD("Suzuki", "Swift", "Swift Nya Suzuki Swift Hybrid", null, "Hybrid", 2795, 1000, "Dala Bilgalleri", "Borlänge", "https://dalabilgalleri.se/erbjudanden/nya-suzuki-swift-hybrid/", -1, null, null, 0, null, 0, "", 0),
      SD("Suzuki", "Vitara", "Vitara 1.4T AT Hybrid 4x4 Select", null, "Bensin", 4695, 1000, "Torvalla Bil Sätra", "", "https://www.torvallabil.se/bilar-i-lager/suzuki/suzuki-vitara-1-4t-at-hybrid-4x4-select-kampanj-v-hjul-ingar-yxw04j", -1, null, null, 0, "2027-02-28", 1, "Ort: Sätra", 0),
      SD("Suzuki", "e Vitara", "eVitara Inclusive 2WD 61kWh", null, "El", 5495, 1000, "Torvalla Bil Haninge", "Haninge", "https://www.torvallabil.se/bilar-i-lager/suzuki/suzuki-evitara-inclusive-2wd-61kwh-bag38y", -1, null, null, 0, null, 1, "", 0),
      SD("Suzuki", "e Vitara", "eVitara Inclusive 2WD 61 kWh", null, "El", 5645, 1000, "Torvalla Bil Sätra", "", "https://www.torvallabil.se/bilar-i-lager/suzuki/suzuki-evitara-inclusive-2wd-61-kwh-anw27s", -1, null, null, 0, null, 1, "Ort: Sätra", 0),
      SD("Toyota", "Aygo X", "Aygo X Hybrid", "aygox", "Hybrid", 2995, 1500, "Biltrean", "", "https://www.biltrean.se/kampanjer/personbilar/aygo-x-hybrid-kampanj", 0, null, null, 0, "2027-01-11", 0, "Finns hos: Uppsala/Norrtälje/Åkersberga", 0),
      SD("Toyota", "Aygo X", "Aygo X Hybrid", "aygox", "Hybrid", 2995, 1500, "Europeiska Motor", "", "https://europeiskamotor.se/kampanjer/personbilar/aygo-x-hybrid-kampanj", 0, null, null, 0, "2027-01-11", 0, "", 0),
      SD("Toyota", "C-HR", "C-HR Hybrid", "chr", "Hybrid", 3595, 1500, "Biltrean", "", "https://www.biltrean.se/kampanjer/personbilar/toyota-c-hr-hybrid-kampanj", 0, null, null, 0, "2027-01-11", 0, "Finns hos: Uppsala/Norrtälje/Åkersberga", 0),
      SD("Toyota", "C-HR", "C-HR Hybrid", "chr", "Hybrid", 3595, 1500, "Europeiska Motor", "", "https://europeiskamotor.se/kampanjer/personbilar/toyota-c-hr-hybrid-kampanj", 0, null, null, 0, "2027-01-11", 0, "", 0),
      SD("Toyota", "C-HR+", "C-HR+", null, "El", 5795, 1500, "Biltrean", "", "https://www.biltrean.se/kampanjer/personbilar/toyota-c-hr-plus-kampanj", 0, null, null, 0, "2027-01-11", 0, "Finns hos: Uppsala/Norrtälje/Åkersberga", 0),
      SD("Toyota", "C-HR+", "C-HR+", null, "El", 5795, 1500, "Europeiska Motor", "", "https://europeiskamotor.se/kampanjer/personbilar/toyota-c-hr-plus-kampanj", 0, null, null, 0, "2027-01-11", 0, "", 0),
      SD("Toyota", "Corolla Cross", "Corolla Cross Hybrid", "corollacross", "Hybrid", 4595, 1500, "Biltrean", "", "https://www.biltrean.se/kampanjer/personbilar/corolla-cross-hybrid-kampanj", 0, null, null, 0, "2027-01-11", 0, "Finns hos: Uppsala/Norrtälje/Åkersberga", 0),
      SD("Toyota", "Corolla Cross", "Corolla Cross Hybrid", "corollacross", "Hybrid", 4595, 1500, "Europeiska Motor", "", "https://europeiskamotor.se/kampanjer/personbilar/corolla-cross-hybrid-kampanj", 0, null, null, 0, "2027-01-11", 0, "", 0),
      SD("Toyota", "Corolla", "Corolla Hybrid", null, "Hybrid", 3995, 1500, "Biltrean", "", "https://www.biltrean.se/kampanjer/personbilar/corolla-hybrid-kampanj", 0, null, null, 0, "2027-01-11", 0, "Finns hos: Uppsala/Norrtälje/Åkersberga", 0),
      SD("Toyota", "Corolla", "Corolla Hybrid", null, "Hybrid", 3995, 1500, "Europeiska Motor", "", "https://europeiskamotor.se/kampanjer/personbilar/corolla-hybrid-kampanj", 0, null, null, 0, "2027-01-11", 0, "", 0),
      SD("Toyota", "Corolla Touring Sports", "Corolla Touring Sports Hybrid", "corollats", "Hybrid", 3395, 1500, "Biltrean", "", "https://www.biltrean.se/kampanjer/personbilar/corolla-touring-sports-hybrid-kampanj", 0, null, null, 0, "2027-01-11", 0, "Finns hos: Uppsala/Norrtälje/Åkersberga", 0),
      SD("Toyota", "Corolla Touring Sports", "Corolla Touring Sports Hybrid", "corollats", "Hybrid", 3395, 1500, "Europeiska Motor", "", "https://europeiskamotor.se/kampanjer/personbilar/corolla-touring-sports-hybrid-kampanj", 0, null, null, 0, "2027-01-11", 0, "", 0),
      SD("Toyota", "RAV4", "RAV4 Hybrid", "rav4", "Hybrid", 6295, 1500, "Biltrean", "", "https://www.biltrean.se/kampanjer/personbilar/rav4-hybrid-kampanj", 0, null, null, 0, "2027-01-11", 0, "Finns hos: Uppsala/Norrtälje/Åkersberga", 0),
      SD("Toyota", "RAV4", "RAV4 Hybrid", "rav4", "Hybrid", 6295, 1500, "Europeiska Motor", "", "https://europeiskamotor.se/kampanjer/personbilar/rav4-hybrid-kampanj", 0, null, null, 0, "2027-01-11", 0, "", 0),
      SD("Toyota", "RAV4", "RAV4 Laddhybrid", "rav4", "Laddhybrid", 7195, 1500, "Biltrean", "", "https://www.biltrean.se/kampanjer/personbilar/rav4-laddhybrid-kampanj", 0, null, null, 0, "2027-01-11", 0, "Finns hos: Uppsala/Norrtälje/Åkersberga", 0),
      SD("Toyota", "RAV4", "RAV4 Laddhybrid", "rav4", "Laddhybrid", 7195, 1500, "Europeiska Motor", "", "https://europeiskamotor.se/kampanjer/personbilar/rav4-laddhybrid-kampanj", 0, null, null, 0, "2027-01-11", 0, "", 0),
      SD("Toyota", "Yaris Cross", "Yaris Cross Hybrid", "yariscross", "Hybrid", 3195, 1500, "Biltrean", "", "https://www.biltrean.se/kampanjer/personbilar/yaris-cross-hybrid-kampanj", 0, null, null, 0, "2027-01-11", 0, "Finns hos: Uppsala/Norrtälje/Åkersberga", 0),
      SD("Toyota", "Yaris Cross", "Yaris Cross Hybrid", "yariscross", "Hybrid", 3195, 1500, "Europeiska Motor", "", "https://europeiskamotor.se/kampanjer/personbilar/yaris-cross-hybrid-kampanj", 0, null, null, 0, "2027-01-11", 0, "", 0),
      SD("Toyota", "Yaris", "Yaris Hybrid", "yaris", "Hybrid", 2995, 1500, "Biltrean", "", "https://www.biltrean.se/kampanjer/personbilar/yaris-hybrid-kampanj", 0, null, null, 0, "2027-01-11", 0, "Finns hos: Uppsala/Norrtälje/Åkersberga", 0),
      SD("Toyota", "Yaris", "Yaris Hybrid", "yaris", "Hybrid", 2995, 1500, "Europeiska Motor", "", "https://europeiskamotor.se/kampanjer/personbilar/yaris-hybrid-kampanj", 0, null, null, 0, "2027-01-11", 0, "", 0),
      SD("Toyota", "bZ4X", "bZ4X", "bz4x", "El", 5895, 1500, "Biltrean", "", "https://www.biltrean.se/kampanjer/personbilar/toyota-bz4x-kampanj", 0, null, null, 0, "2027-01-11", 0, "Finns hos: Uppsala/Norrtälje/Åkersberga", 0),
      SD("Toyota", "bZ4X", "bZ4X", "bz4x", "El", 5895, 1500, "Europeiska Motor", "", "https://europeiskamotor.se/kampanjer/personbilar/toyota-bz4x-kampanj", 0, null, null, 0, "2027-01-11", 0, "", 0),
      SD("Toyota", "bZ4X Touring", "bZ4X Touring", "bz4xt", "El", 6295, 1500, "Biltrean", "", "https://www.biltrean.se/kampanjer/personbilar/toyota-bz4x-touring-kampanj", 0, null, null, 0, "2027-01-11", 0, "Finns hos: Uppsala/Norrtälje/Åkersberga", 0),
      SD("Toyota", "bZ4X Touring", "bZ4X Touring", "bz4xt", "El", 6295, 1500, "Europeiska Motor", "", "https://europeiskamotor.se/kampanjer/personbilar/toyota-bz4x-touring-kampanj", 0, null, null, 0, "2027-01-11", 0, "", 0),
      SD("Volkswagen", "Caddy", "Caddy Life 1,5 TSI eHybrid 85 kW", null, "Laddhybrid", 4495, 1000, "Din Bil (Volkswagen, alla anläggningar)", "", "https://dinbil.se/volkswagen/erbjudanden/caddy-vwtrp", 0, [495, 0], null, 0, "2026-12-31", 0, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Volkswagen", "Golf", "Golf LIFE ETSI 110 KW/150 HK DSG7", "golf", "Bensin", 2995, 1000, "Din Bil / Volkswagen Backa", "", "https://dinbil.se/volkswagen/bilar-i-lager/alla-bilar-i-lager/wdk46d", -1, [495, 0], null, 0, null, 1, "Ort: Backa. Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Volkswagen", "Golf", "Golf LIFE ETSI 110 KW/150 HK DSG7", "golf", "Bensin", 2995, 1000, "Din Bil / Volkswagen Backa", "", "https://dinbil.se/volkswagen/bilar-i-lager/alla-bilar-i-lager/jcg28t", -1, [495, 0], null, 0, null, 1, "Ort: Backa. Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Volkswagen", "Golf", "Golf 5-dörrar LIFE ETSI 110 KW/150 HK DSG7", "golf", "Bensin", 3195, 1000, "Din Bil / Volkswagen Backa", "", "https://dinbil.se/volkswagen/bilar-i-lager/alla-bilar-i-lager/hdf32y", -1, [495, 0], null, 0, null, 1, "Ort: Backa. Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Volkswagen", "Golf", "Golf Edition TSI 150 / eTSI 150 DSG", "golf", "Bensin", 3495, 1000, "Bilab", "Kungälv", "https://bilab.se/volkswagen/golf", -1, null, null, 0, "2027-01-31", 0, "", 0),
      SD("Volkswagen", "Golf", "Golf eTSI 150 DSG Edition", "golf", "Bensin", 3495, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/volkswagen/volkswagen-golf", 0, null, null, 0, "2027-01-31", 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Volkswagen", "Golf", "Golf TSI 150 Edition", "golf", "Bensin", 3495, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/volkswagen/volkswagen-golf", 0, null, null, 0, "2027-01-31", 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Volkswagen", "Golf", "Golf", "golf", "Bensin", 3495, 1000, "Toveks Bil", "", "https://toveksbil.se/kampanjer/volkswagen-nya-golf", 0, null, null, 0, null, 0, "", 0),
      SD("Volkswagen", "Golf Sportscombi", "Golf Sportscombi", "golfsc", "Bensin", 3995, 1000, "Toveks Bil", "", "https://toveksbil.se/kampanjer/volkswagen-golf-sportscombi", -1, null, null, 0, null, 0, "", 0),
      SD("Volkswagen", "Golf Sportscombi", "Golf Sportscombi SPORTSCOMBI LIFE ETSI 150 HK DSG7 Edition leasing", "golfsc", "Bensin", 3595, 1000, "Din Bil / Volkswagen Trelleborg", "Trelleborg", "https://dinbil.se/volkswagen/bilar-i-lager/alla-bilar-i-lager/ddt35s", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Volkswagen", "Golf Sportscombi", "Golf Sportscombi Edition eTSI 150 DSG", "golfsc", "Bensin", 3995, 1000, "Bilab", "Kungälv", "https://bilab.se/volkswagen/golf-sportscombi", -1, null, null, 0, "2027-01-31", 0, "", 0),
      SD("Volkswagen", "Golf Sportscombi", "Golf Sportscombi eTSI 150 DSG Edition", "golfsc", "Bensin", 3995, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/volkswagen/nya-golf-sportscombi", 0, null, null, 0, "2027-01-31", 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Volkswagen", "Golf Sportscombi", "Golf Sportscombi Life Edition 1.5 TSI 150 hk DSG", "golfsc", "Bensin", 3995, 1000, "Din Bil (Volkswagen, alla anläggningar)", "", "https://dinbil.se/volkswagen/erbjudanden/golf-sportscombi", 0, [495, 0], null, 0, "2027-01-31", 0, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Volkswagen", "Golf", "Golf VIII Edition 1.5 TSI 150Hk", "golf", "Bensin", 3045, 1000, "Bilkompani Kalmar", "Kalmar", "https://bilar.bilkompani.se/volkswagen-golf-viii-edition-15-tsi-150hk-privatleasing-3045-man/QNJ865", 15000, null, null, 0, null, 1, "", 0),
      SD("Volkswagen", "Golf", "Golf VIII Edition 1.5 eTSI 150Hk Aut", "golf", "Bensin", 3045, 1000, "Bilkompani Kalmar", "Kalmar", "https://bilar.bilkompani.se/volkswagen-golf-viii-edition-15-etsi-150hk-aut-privatleasing-3045-man/QOH014", 15000, null, null, 0, null, 1, "", 0),
      SD("Volkswagen", "Golf Sportscombi", "Golf VIII Sportscombi 1.5 eTSI 150Hk", "golfsc", "Bensin", 3545, 1000, "Bilkompani Kalmar", "Kalmar", "https://bilar.bilkompani.se/volkswagen-golf-viii-sportscombi-15-etsi-150hk-privatleasing-3545-man/QOH008", 15000, null, null, 0, null, 1, "", 0),
      SD("Volkswagen", "Golf", "Golf eTSI 150 hk DSG", "golf", "Bensin", 3195, 1000, "Din Bil (Volkswagen, alla anläggningar)", "", "https://dinbil.se/volkswagen/erbjudanden/golf", 0, [495, 0], null, 0, "2027-01-31", 0, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Volkswagen", "ID.3", "ID. 3 Neo Trend", "id3", "El", 3995, 1000, "Toveks Bil", "", "https://toveksbil.se/kampanjer/volkswagen-id-3-neo", -1, null, null, 0, null, 0, "", 0),
      SD("Volkswagen", "ID.Cross", "ID. Cross", "idcross", "El", 2995, 1000, "MotorHalland", "Halmstad", "https://motorhalland.se/erbjudanden/id-cross-pl", 0, null, null, 0, null, 0, "", 0),
      SD("Volkswagen", "ID.Cross", "ID. Cross", "idcross", "El", 2995, 1000, "Lecab Bil", "", "https://lecab.se/erbjudande/volkswagen-id-cross/", 0, null, null, 0, null, 0, "", 0),
      SD("Volkswagen", "ID.Cross", "ID. Cross Nya Trend 37kWh 116hk 315km", "idcross", "El", 3045, 1000, "Bilkompani Kalmar", "Kalmar", "https://bilar.bilkompani.se/volkswagen-id-cross-nya-trend-37kwh-116hk-315km-privatleasingkampanj/QID226", 15000, null, null, 0, null, 1, "", 0),
      SD("Volkswagen", "ID.Cross", "ID.Cross Nya ID. Cross", "idcross", "El", 3195, 1000, "Bilcentrumgruppen", "", "https://bilcentrumgruppen.se/kampanjer/volkswagen-idcross", 10000, null, null, 0, null, 0, "", 0),
      SD("Volkswagen", "ID.Cross", "ID. Cross", "idcross", "El", 3245, 1000, "Bilkompani Kalmar", "Kalmar", "https://bilar.bilkompani.se/volkswagen-id-cross-kampanjmodell-life-52kwh-211hk-427km-privatleasing/QHW306", 15000, null, null, 0, null, 1, "", 0),
      SD("Volkswagen", "ID.Cross", "ID. Cross Nya Life 37kWh 135hk 315km", "idcross", "El", 3245, 1000, "Bilkompani Kalmar", "Kalmar", "https://bilar.bilkompani.se/volkswagen-id-cross-nya-life-37kwh-135hk-315km-privatleasingkampanj/QID001", 15000, null, null, 0, null, 1, "", 0),
      SD("Volkswagen", "ID.Cross", "ID. Cross Trend 37 kWh 116 hk", "idcross", "El", 3495, 1000, "Bilab", "Kungälv", "https://bilab.se/volkswagen/id-cross", -1, null, null, 0, "2027-01-31", 0, "", 0),
      SD("Volkswagen", "ID.Cross", "ID. Cross Trend 116 hk", "idcross", "El", 3495, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/volkswagen/id-cross", 0, null, null, 0, "2027-01-31", 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Volkswagen", "ID.Cross", "ID. Cross Trend 37 kWh", "idcross", "El", 3495, 1000, "Toveks Bil", "", "https://toveksbil.se/kampanjer/volkswagen-id-cross", -1, null, null, 0, null, 0, "", 0),
      SD("Volkswagen", "ID.Cross", "ID. Cross Life 37 kWh 135 hk", "idcross", "El", 3695, 1000, "Bilab", "Kungälv", "https://bilab.se/volkswagen/id-cross", -1, null, null, 0, "2027-01-31", 0, "", 0),
      SD("Volkswagen", "ID.Cross", "ID. Cross Life 135 hk", "idcross", "El", 3695, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/volkswagen/id-cross", 0, null, null, 0, "2027-01-31", 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Volkswagen", "ID.Cross", "ID. Cross Life 37 kWh", "idcross", "El", 3695, 1000, "Toveks Bil", "", "https://toveksbil.se/kampanjer/volkswagen-id-cross", -1, null, null, 0, null, 0, "", 0),
      SD("Volkswagen", "ID.Cross", "ID. Cross Nya Life 52kWh 211hk 427km", "idcross", "El", 3745, 1000, "Bilkompani Kalmar", "Kalmar", "https://bilar.bilkompani.se/volkswagen-id-cross-nya-life-52kwh-211hk-427km-privatleasingkampanj/QIC986", 15000, null, null, 0, null, 1, "", 0),
      SD("Volkswagen", "ID.Cross", "ID. Cross Life 52 kWh 211 hk", "idcross", "El", 4195, 1000, "Bilab", "Kungälv", "https://bilab.se/volkswagen/id-cross", -1, null, null, 0, "2027-01-31", 0, "", 0),
      SD("Volkswagen", "ID.Cross", "ID. Cross Life Pro 211 hk", "idcross", "El", 4195, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/volkswagen/id-cross", 0, null, null, 0, "2027-01-31", 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Volkswagen", "ID.Cross", "ID. Cross Life 52 kWh", "idcross", "El", 4195, 1000, "Toveks Bil", "", "https://toveksbil.se/kampanjer/volkswagen-id-cross", -1, null, null, 0, null, 0, "", 0),
      SD("Volkswagen", "ID.Cross", "ID. Cross LIFE 211 HK 52 KWH BATTERI Leasing fr", "idcross", "El", 4285, 1000, "Din Bil / Volkswagen Trelleborg", "Trelleborg", "https://dinbil.se/volkswagen/bilar-i-lager/alla-bilar-i-lager/wdm51d", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Volkswagen", "ID.Cross", "ID. Cross LIFE 211 HK 52 KWH BATTERI leasing fr", "idcross", "El", 4495, 1000, "Din Bil / Volkswagen Trelleborg", "Trelleborg", "https://dinbil.se/volkswagen/bilar-i-lager/alla-bilar-i-lager/cyy87a", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Volkswagen", "ID.Cross", "ID. Cross LIFE 211 HK 52 kWh", "idcross", "El", 4544, 1000, "Din Bil / Volkswagen Sandviken", "", "https://dinbil.se/volkswagen/bilar-i-lager/alla-bilar-i-lager/ynm07p", -1, [495, 0], null, 0, null, 1, "Ort: Sandviken. Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Volkswagen", "ID.Cross", "ID.Cross Nya ID. Cross Trend", "idcross", "El", 3495, 1000, "Din Bil (Volkswagen, alla anläggningar)", "", "https://dinbil.se/volkswagen/erbjudanden/id-cross", 0, [495, 0], null, 0, "2027-01-31", 0, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Volkswagen", "ID.Polo", "ID. Polo Life 37kWh 116hk 315km", "idpolo", "El", 3045, 1000, "Bilkompani Kalmar", "Kalmar", "https://bilar.bilkompani.se/volkswagen-id-polo-life-37kwh-116hk-315km-privatleasingkampanj/QKA507", 15000, null, null, 0, null, 1, "", 0),
      SD("Volkswagen", "ID.Polo", "ID. Polo Nya Life 37kWh 135hk 329km", "idpolo", "El", 3245, 1000, "Bilkompani Kalmar", "Kalmar", "https://bilar.bilkompani.se/volkswagen-id-polo-nya-life-37kwh-135hk-329km-privatleasingkampanj/QID204", 15000, null, null, 0, null, 1, "", 0),
      SD("Volkswagen", "ID.Polo", "ID. Polo Life 37 kWh 116 hk", "idpolo", "El", 3495, 1000, "Bilab", "Kungälv", "https://bilab.se/volkswagen/id-polo", -1, null, null, 0, "2027-01-31", 0, "", 0),
      SD("Volkswagen", "ID.Polo", "ID. Polo Life 116 hk", "idpolo", "El", 3495, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/volkswagen/id-polo", 0, null, null, 0, "2027-01-31", 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Volkswagen", "ID.Polo", "ID. Polo", "idpolo", "El", 3495, 1000, "Lecab Bil", "", "https://lecab.se/erbjudande/volkswagen-id-polo/", 0, null, null, 0, null, 0, "", 0),
      SD("Volkswagen", "ID.Polo", "ID. Polo Life", "idpolo", "El", 3495, 1000, "Toveks Bil", "", "https://toveksbil.se/kampanjer/volkswagen-id-polo", 0, null, null, 0, null, 0, "", 0),
      SD("Volkswagen", "ID.Polo", "ID. Polo Nya Life 52kWh 211hk 454km", "idpolo", "El", 3545, 1000, "Bilkompani Kalmar", "Kalmar", "https://bilar.bilkompani.se/volkswagen-id-polo-nya-life-52kwh-211hk-454km-privatleasingkampanj/QHZ599", 15000, null, null, 0, null, 1, "", 0),
      SD("Volkswagen", "ID.Polo", "ID. Polo ID. LIFE 135 HK 37 KWH BATTERI 1 VXL", "idpolo", "El", 3695, 1000, "Din Bil / Volkswagen Trelleborg", "Trelleborg", "https://dinbil.se/volkswagen/bilar-i-lager/alla-bilar-i-lager/lrb53g", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Volkswagen", "ID.Polo", "ID. Polo Nya Style 37kWh 135hk 329km", "idpolo", "El", 3845, 1000, "Bilkompani Kalmar", "Kalmar", "https://bilar.bilkompani.se/volkswagen-id-polo-nya-style-37kwh-135hk-329km-privatleasingkampanj/QHZ591", 15000, null, null, 0, null, 1, "", 0),
      SD("Volkswagen", "ID.Polo", "ID. Polo ID.LIFE 211HK 52kWh", "idpolo", "El", 3995, 1000, "Din Bil / Volkswagen Ludvika", "Ludvika", "https://dinbil.se/volkswagen/bilar-i-lager/alla-bilar-i-lager/bep15w", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Volkswagen", "ID.Polo", "ID. Polo LIFE 116 HK 37kWh", "idpolo", "El", 4050, 1000, "Din Bil / Volkswagen Sandviken", "", "https://dinbil.se/volkswagen/bilar-i-lager/alla-bilar-i-lager/rde21k", -1, [495, 0], null, 0, null, 1, "Ort: Sandviken. Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Volkswagen", "ID.Polo", "ID. Polo LIFE 99 KW/135 HK 37 KWH BATTERI 1 VXL", "idpolo", "El", 4095, 1000, "Din Bil / Volkswagen Backa", "", "https://dinbil.se/volkswagen/bilar-i-lager/alla-bilar-i-lager/aay28l", -1, [495, 0], null, 0, null, 1, "Ort: Backa. Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Volkswagen", "ID.Polo", "ID. Polo Nya Style 52kWh 211hk 454km", "idpolo", "El", 4545, 1000, "Bilkompani Kalmar", "Kalmar", "https://bilar.bilkompani.se/volkswagen-id-polo-nya-style-52kwh-211hk-454km-privatleasingkampanj/QHZ577", 15000, null, null, 0, null, 1, "", 0),
      SD("Volkswagen", "ID.Polo", "ID. Polo Nya GTI 52 kWh 226hk 431km", "idpolo", "El", 4745, 1000, "Bilkompani Kalmar", "Kalmar", "https://bilar.bilkompani.se/volkswagen-id-polo-nya-gti-52-kwh-226hk-431km-privatleasingkampanj/QHZ576", 15000, null, null, 0, null, 1, "", 0),
      SD("Volkswagen", "ID.Polo", "ID. Polo Style 52 kWh 211 hk", "idpolo", "El", 4995, 1000, "Bilab", "Kungälv", "https://bilab.se/volkswagen/id-polo", -1, null, null, 0, "2027-01-31", 0, "", 0),
      SD("Volkswagen", "ID.Polo", "ID. Polo Style 211 hk", "idpolo", "El", 4995, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/volkswagen/id-polo", 0, null, null, 0, "2027-01-31", 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Volkswagen", "ID.Polo", "ID. Polo GTI", "idpolo", "El", 5195, 1000, "Bilab", "Kungälv", "https://bilab.se/volkswagen/id-polo", -1, null, null, 0, "2027-01-31", 0, "", 0),
      SD("Volkswagen", "ID.Polo", "ID. Polo GTI 226 hk", "idpolo", "El", 5195, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/volkswagen/id-polo", 0, null, null, 0, "2027-01-31", 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Volkswagen", "ID.Polo", "ID.Polo Nya ID. Polo Life 116 hk", "idpolo", "El", 3495, 1000, "Din Bil (Volkswagen, alla anläggningar)", "", "https://dinbil.se/volkswagen/erbjudanden/id-polo", 0, [495, 0], null, 0, "2027-01-31", 0, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Volkswagen", "ID.Tiguan", "ID. Tiguan Life 77kWh 286hk 600km", "idtiguan", "El", 5045, 1000, "Bilkompani Kalmar", "Kalmar", "https://bilar.bilkompani.se/volkswagen-id-tiguan-life-77kwh-286hk-600km-privatleasingkampanj/QID195", 15000, null, null, 0, null, 1, "", 0),
      SD("Volkswagen", "ID.Tiguan", "ID. Tiguan", "idtiguan", "El", 5045, 0, "Toveks Bil Stora Höga", "", "https://toveksbil.se/bilar/volkswagen-id-tiguan-45b90e", 15000, null, null, 0, null, 0, "Ort: Stora Höga", 0),
      SD("Volkswagen", "ID.Tiguan", "ID. Tiguan Life 190hk *P.leasing 5", "idtiguan", "El", 5495, 1000, "Atteviks Växjö", "Växjö", "https://www.atteviks.se/bil/Volkswagen%20ID.%20Tiguan&id=01a21818-e226-7c43-a988-70f1fd967d4c", -1, null, null, 0, null, 1, "", 0),
      SD("Volkswagen", "ID.Tiguan", "ID.Tiguan Tiguan ID.Tiguan Life 190hk", "idtiguan", "El", 5495, 1000, "Atteviks Växjö", "Växjö", "https://www.atteviks.se/bil/Volkswagen%20Tiguan&id=01a1395e-1f77-7a3d-8a42-e3992208d2a2", -1, null, null, 0, null, 1, "", 0),
      SD("Volkswagen", "ID.Tiguan", "ID. Tiguan Life 77 kWh", "idtiguan", "El", 5495, 1000, "Bilab", "Kungälv", "https://bilab.se/volkswagen/id-tiguan", -1, null, null, 0, "2027-01-31", 0, "", 0),
      SD("Volkswagen", "ID.Tiguan", "ID. Tiguan Life 77 kWh", "idtiguan", "El", 5495, 1000, "Toveks Bil", "", "https://toveksbil.se/kampanjer/volkswagen-id-tiguan", -1, null, null, 0, null, 0, "", 0),
      SD("Volkswagen", "ID.Tiguan", "ID. Tiguan Style 77kWh 286hk 600km", "idtiguan", "El", 5545, 1000, "Bilkompani Kalmar", "Kalmar", "https://bilar.bilkompani.se/volkswagen-id-tiguan-style-77kwh-286hk-600km-privatleasingkampanj/QID180", 15000, null, null, 0, null, 1, "", 0),
      SD("Volkswagen", "ID.Tiguan", "ID. Tiguan Life 4Motion 77kWh 299hk 560km", "idtiguan", "El", 5545, 1000, "Bilkompani Kalmar", "Kalmar", "https://bilar.bilkompani.se/volkswagen-id-tiguan-life-4motion-77kwh-299hk-560km-privatleasingkampanj/QID186", 15000, null, null, 0, null, 1, "", 0),
      SD("Volkswagen", "ID.Tiguan", "ID. Tiguan Life 58kWh 190hk 450km", "idtiguan", "El", 5545, 1000, "Bilkompani Kalmar", "Kalmar", "https://bilar.bilkompani.se/volkswagen-id-tiguan-life-58kwh-190hk-450km-privatleasingkampanj/QID201", 15000, null, null, 0, null, 1, "", 0),
      SD("Volkswagen", "ID.Tiguan", "ID.Tiguan Tiguan ID.Tiguan Life 299hk 4Motion", "idtiguan", "El", 5995, 1000, "Atteviks Växjö", "Växjö", "https://www.atteviks.se/bil/Volkswagen%20Tiguan&id=01a13975-79f4-7592-8f5d-fa2f33c3d6f2", -1, null, null, 0, null, 1, "", 0),
      SD("Volkswagen", "ID.Tiguan", "ID.Tiguan Nya ID. Tiguan", "idtiguan", "El", 5995, 1000, "Möller Bil", "", "https://mollerbil.se/erbjudanden/nya-id-tiguan", 0, null, null, 0, null, 0, "", 0),
      SD("Volkswagen", "ID.Tiguan", "ID. Tiguan Style 77 kWh", "idtiguan", "El", 5995, 1000, "Toveks Bil", "", "https://toveksbil.se/kampanjer/volkswagen-id-tiguan", -1, null, null, 0, null, 0, "", 0),
      SD("Volkswagen", "ID.Tiguan", "ID. Tiguan Life 77 kWh 4MOTION", "idtiguan", "El", 5995, 1000, "Toveks Bil", "", "https://toveksbil.se/kampanjer/volkswagen-id-tiguan", -1, null, null, 0, null, 0, "", 0),
      SD("Volkswagen", "ID.Tiguan", "ID. Tiguan Style 4Motion 77kWh 299hk 560km", "idtiguan", "El", 6045, 1000, "Bilkompani Kalmar", "Kalmar", "https://bilar.bilkompani.se/volkswagen-id-tiguan-style-4motion-77kwh-299hk-560km-privatleasingkampanj/QID178", 15000, null, null, 0, null, 1, "", 0),
      SD("Volkswagen", "ID.Tiguan", "ID. Tiguan Style 4Motion 299hk *P.Leasing 6", "idtiguan", "El", 6495, 1000, "Atteviks Växjö", "Växjö", "https://www.atteviks.se/bil/Volkswagen%20ID.%20Tiguan&id=01a21812-a086-76e7-ab75-eed450d24d12", -1, null, null, 0, null, 1, "", 0),
      SD("Volkswagen", "ID.Tiguan", "ID. Tiguan Style 77 kWh 4MOTION", "idtiguan", "El", 6495, 1000, "Bilab", "Kungälv", "https://bilab.se/volkswagen/id-tiguan", -1, null, null, 0, "2027-01-31", 0, "", 0),
      SD("Volkswagen", "ID.Tiguan", "ID.Tiguan Nya ID. Tiguan Life", "idtiguan", "El", 5495, 1000, "Din Bil (Volkswagen, alla anläggningar)", "", "https://dinbil.se/volkswagen/erbjudanden/id-tiguan", 0, [495, 0], null, 0, "2027-01-30", 0, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Volkswagen", "ID.3", "ID.3", "id3", "El", 3995, 1000, "Lecab Bil", "", "https://lecab.se/erbjudande/volkswagen-id-3-neo/", 0, null, null, 0, null, 0, "", 0),
      SD("Volkswagen", "ID.3", "ID.3 NEO Life 50kWh 170hk", "id3", "El", 3995, 1000, "Din Bil / Volkswagen Ludvika", "Ludvika", "https://dinbil.se/volkswagen/bilar-i-lager/alla-bilar-i-lager/psw02h", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Volkswagen", "ID.3", "ID.3 Neo Trend 50 kWh 170 hk", "id3", "El", 3995, 1000, "Bilab", "Kungälv", "https://bilab.se/volkswagen/id-3-neo", -1, null, null, 0, "2027-01-31", 0, "", 0),
      SD("Volkswagen", "ID.3", "ID.3 Neo Life 58 kWh 190 hk", "id3", "El", 4195, 1000, "Bilab", "Kungälv", "https://bilab.se/volkswagen/id-3-neo", -1, null, null, 0, "2027-01-31", 0, "", 0),
      SD("Volkswagen", "ID.3", "ID.3 Neo Life", "id3", "El", 4195, 1000, "Toveks Bil", "", "https://toveksbil.se/kampanjer/volkswagen-id-3-neo", -1, null, null, 0, null, 0, "", 0),
      SD("Volkswagen", "ID.3", "ID.3 Life 58kWh 190hk", "id3", "El", 4295, 1000, "Din Bil / Volkswagen Ludvika", "Ludvika", "https://dinbil.se/volkswagen/bilar-i-lager/alla-bilar-i-lager/ddj97t", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Volkswagen", "ID.3", "ID.3 NEO Life 170hk 50kWh", "id3", "El", 4595, 1000, "Din Bil / Volkswagen Ludvika", "Ludvika", "https://dinbil.se/volkswagen/bilar-i-lager/alla-bilar-i-lager/sfp10y", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Volkswagen", "ID.3", "ID.3 NEO LIFE 190 HK 58 kWh", "id3", "El", 4603, 1000, "Din Bil / Volkswagen Sandviken", "", "https://dinbil.se/volkswagen/bilar-i-lager/alla-bilar-i-lager/fjp58b", -1, [495, 0], null, 0, null, 1, "Ort: Sandviken. Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Volkswagen", "ID.3", "ID.3 Pro Edition", "id3", "El", 3995, 1000, "Atteviks Jönköping", "Jönköping", "https://www.atteviks.se/bil/Volkswagen%20ID.3%20Pro%20Edition&id=6b88a21b-b29d-4a05-9dfe-00a1d0a49062", 0, null, null, 0, null, 1, "", 0),
      SD("Volkswagen", "ID.4", "ID.4 GTX 340hk 4 -Motion Editon P-leasing", "id4", "El", 5195, 1000, "Bilcentrumgruppen Hässleholm", "Hässleholm", "https://bilcentrumgruppen.se/sok/01a29a2f-1202-73d2-81dd-c91452eaa078", 10000, null, null, 0, null, 1, "", 0),
      SD("Volkswagen", "ID.4", "ID.4 GTX 340hk 4 -Motion Editon P-leasing", "id4", "El", 5195, 1000, "Bilcentrumgruppen Kristianstad", "Kristianstad", "https://bilcentrumgruppen.se/sok/01a1536c-38c4-7774-99d5-c028745c870a", 10000, null, null, 0, null, 1, "", 0),
      SD("Volkswagen", "ID.4", "ID.4", "id4", "El", 5495, 1000, "Lecab Bil", "", "https://lecab.se/erbjudande/id-4-gtx-4motion-swe-edition/", 0, null, null, 0, null, 0, "", 0),
      SD("Volkswagen", "ID.4", "ID.4 GTX SWE Edition", "id4", "El", 5495, 1000, "Möller Bil", "", "https://mollerbil.se/erbjudanden/id-4-gtx-swe-edition", 0, null, null, 0, null, 0, "", 0),
      SD("Volkswagen", "ID.4", "ID.4 GTX SWE Edition", "id4", "El", 5495, 1000, "Toveks Bil", "", "https://toveksbil.se/kampanjer/volkswagen-id-4", -1, null, null, 0, null, 0, "", 0),
      SD("Volkswagen", "ID.4", "ID.4 GTX", "id4", "El", 5495, 1000, "Din Bil (Volkswagen, alla anläggningar)", "", "https://dinbil.se/volkswagen/erbjudanden/id4gtx", 0, [495, 0], null, 0, "2026-12-31", 0, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Volkswagen", "ID.7 Tourer", "ID.7 Tourer Pro S SWE Edition 86kWh 286Hk 677km Leasing", "id7t", "El", 6045, 1000, "Bilkompani Kalmar", "Kalmar", "https://bilar.bilkompani.se/volkswagen-id7-tourer-pro-s-swe-edition-86kwh-286hk-677km-leasing/QIQ306", 15000, null, null, 0, null, 1, "", 0),
      SD("Volkswagen", "ID.7", "ID.7 Pro S SWE Edition 86kWh 286Hk 677km", "id7", "El", 6045, 1000, "Bilkompani Kalmar", "Kalmar", "https://bilar.bilkompani.se/volkswagen-id7-pro-s-swe-edition-86kwh-286hk-677km-privatleasing/QIQ307", 15000, null, null, 0, null, 1, "", 0),
      SD("Volkswagen", "ID.7 Tourer", "ID.7 tourer", "id7t", "El", 6195, 1000, "Bilcentrumgruppen", "", "https://bilcentrumgruppen.se/kampanjer/volkswagen-id7-tourer", 10000, null, null, 0, null, 0, "", 0),
      SD("Volkswagen", "ID.7", "ID.7 Pro S SWE Edition", "id7", "El", 6495, 1000, "Bilab", "Kungälv", "https://bilab.se/volkswagen/id-7", -1, null, null, 0, "2027-01-31", 0, "", 0),
      SD("Volkswagen", "ID.7", "ID.7 Pro S SWE Edition", "id7", "El", 6495, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/volkswagen/volkswagen-id-7", 0, null, null, 0, "2027-01-31", 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Volkswagen", "ID.7 Tourer", "ID.7 Tourer", "id7t", "El", 6495, 1000, "Lecab Bil", "", "https://lecab.se/erbjudande/volkswagen-id-7-tourer-7/", 0, null, null, 0, null, 0, "", 0),
      SD("Volkswagen", "ID.7 Tourer", "ID.7 Tourer Pro S SWE Edition", "id7t", "El", 6495, 1000, "Möller Bil", "", "https://mollerbil.se/erbjudanden/id-7-tourer-swe-edition", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Volkswagen", "ID.7", "ID.7 GTX Edition 4M 86kWh 286Hk 597km", "id7", "El", 7545, 1000, "Bilkompani Kalmar", "Kalmar", "https://bilar.bilkompani.se/volkswagen-id7-gtx-edition-4m-86kwh-286hk-597km-privatleasing/QIQ217", 15000, null, null, 0, null, 1, "", 0),
      SD("Volkswagen", "ID.7 Tourer", "ID.7 Tourer GTX Edition 4M 86kWh 340Hk 597km", "id7t", "El", 7545, 1000, "Bilkompani Kalmar", "Kalmar", "https://bilar.bilkompani.se/volkswagen-id7-tourer-gtx-edition-4m-86kwh-340hk-597km-privatleasing/QIQ239", 15000, null, null, 0, null, 1, "", 0),
      SD("Volkswagen", "ID.7", "ID.7 GTX SWE Edition", "id7", "El", 7995, 1000, "Bilab", "Kungälv", "https://bilab.se/volkswagen/id-7", -1, null, null, 0, "2027-01-31", 0, "", 0),
      SD("Volkswagen", "ID.7", "ID.7 GTX Edition", "id7", "El", 7995, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/volkswagen/volkswagen-id-7", 0, null, null, 0, "2027-01-31", 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Volkswagen", "ID.7 Tourer", "ID.7 Tourer", "id7t", "El", 7995, 1000, "Lecab Bil", "", "https://lecab.se/erbjudande/volkswagen-id-7-tourer/", 0, null, null, 0, null, 0, "", 0),
      SD("Volkswagen", "ID.7 Tourer", "ID.7 Tourer Pro S SWE Edition", "id7t", "El", 6495, 1000, "Bilab", "Kungälv", "https://bilab.se/volkswagen/id-7-tourer", -1, null, null, 0, "2027-01-31", 0, "", 0),
      SD("Volkswagen", "ID.7 Tourer", "ID.7 Tourer Pro S SWE Edition", "id7t", "El", 6495, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/volkswagen/volkswagen-id-7-tourer", 0, null, null, 0, "2027-01-31", 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Volkswagen", "ID.7 Tourer", "ID.7 Tourer GTX Edition", "id7t", "El", 7995, 1000, "Bilab", "Kungälv", "https://bilab.se/volkswagen/id-7-tourer", -1, null, null, 0, "2027-01-31", 0, "", 0),
      SD("Volkswagen", "ID.7 Tourer", "ID.7 Tourer GTX Edition", "id7t", "El", 7995, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/volkswagen/volkswagen-id-7-tourer", 0, null, null, 0, "2027-01-31", 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Volkswagen", "ID.7 Tourer", "ID.7 Tourer GTX Edition", "id7t", "El", 7995, 1000, "Din Bil (Volkswagen, alla anläggningar)", "", "https://dinbil.se/volkswagen/erbjudanden/id7-tourer", 0, [495, 0], null, 0, "2027-01-31", 0, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Volkswagen", "ID.7 Tourer", "ID.7 Tourer Pro S SWE Edition", "id7t", "El", 6495, 1000, "Din Bil (Volkswagen, alla anläggningar)", "", "https://dinbil.se/volkswagen/erbjudanden/id7-tourer", 0, [495, 0], null, 0, "2027-01-31", 0, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Volkswagen", "Passat", "Passat eHybrid Business Limited Edition 272Hk Leasing", "passat", "Laddhybrid", 4545, 1000, "Bilkompani Kalmar", "Kalmar", "https://bilar.bilkompani.se/volkswagen-passat-ehybrid-business-limited-edition-272hk-leasingkampanj/QMC098", 15000, null, null, 0, null, 1, "", 0),
      SD("Volkswagen", "Passat", "Passat Nya Passat eHybrid R-Line SWE Edition", "passat", "Laddhybrid", 4595, 1000, "Möller Bil", "", "https://mollerbil.se/erbjudanden/nya-passat-ehybrid-swe-edition", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Volkswagen", "Passat", "Passat R-Line SWE Edition eHybrid 272hk", "passat", "Laddhybrid", 4845, 1000, "Bilkompani Kalmar", "Kalmar", "https://bilar.bilkompani.se/volkswagen-passat-r-line-swe-edition-ehybrid-272hk-privatleasingkampanj/QPG070", 15000, null, null, 0, null, 1, "", 0),
      SD("Volkswagen", "Passat", "Passat eHybrid Business Limited Edition 272 hk", "passat", "Laddhybrid", 4995, 1000, "Bilab", "Kungälv", "https://bilab.se/volkswagen/passat", -1, null, null, 0, "2027-01-31", 0, "", 0),
      SD("Volkswagen", "Passat", "Passat eHybrid R-Line SWE Edition 272 hk", "passat", "Laddhybrid", 5295, 1000, "Bilab", "Kungälv", "https://bilab.se/volkswagen/passat", -1, null, null, 0, "2027-01-31", 0, "", 0),
      SD("Volkswagen", "Passat", "Passat R-Line eHybrid SWE Edition", "passat", "Laddhybrid", 5295, 1000, "Toveks Bil", "", "https://toveksbil.se/kampanjer/volkswagen-passat-ehybrid-swe-edition", 15000, null, null, 0, null, 0, "", 0),
      SD("Volkswagen", "Passat", "Passat Business Limited Edition eHybrid 272 hk DSG", "passat", "Laddhybrid", 4995, 1000, "Din Bil (Volkswagen, alla anläggningar)", "", "https://dinbil.se/volkswagen/erbjudanden/passat", 0, [495, 0], null, 0, "2027-01-31", 0, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Volkswagen", "Passat", "Passat R-Line SWE Edition eHybrid 272 hk DSG", "passat", "Laddhybrid", 5295, 1000, "Din Bil (Volkswagen, alla anläggningar)", "", "https://dinbil.se/volkswagen/erbjudanden/passat", 0, [495, 0], null, 0, "2027-01-31", 0, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Volkswagen", "Passat", "Passat Variant EHYBRID 272 DSG6 R-LINE Swe edition", "passat", "Laddhybrid", 4995, 1000, "Din Bil / Volkswagen Trelleborg", "Trelleborg", "https://dinbil.se/volkswagen/bilar-i-lager/alla-bilar-i-lager/jcg10g", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Volkswagen", "Passat", "Passat Variant eHyrbid 272hk R-LINE", "passat", "Laddhybrid", 5495, 1000, "Din Bil / Volkswagen Ludvika", "Ludvika", "https://dinbil.se/volkswagen/bilar-i-lager/alla-bilar-i-lager/ajc20r", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Volkswagen", "Passat", "Passat Variant eHyrbid 272hk R-LINE Black", "passat", "Laddhybrid", 5595, 1000, "Din Bil / Volkswagen Ludvika", "Ludvika", "https://dinbil.se/volkswagen/bilar-i-lager/alla-bilar-i-lager/wdg51s", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Volkswagen", "Passat", "Passat eHybrid 272 hk Business Limited Edition", "passat", "Laddhybrid", 4995, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/volkswagen/volkswagen-passat-ehybrid", 0, null, null, 0, "2027-01-31", 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Volkswagen", "Passat", "Passat eHybrid 272 hk R-Line SWE Edition", "passat", "Laddhybrid", 5295, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/volkswagen/volkswagen-passat-ehybrid", 0, null, null, 0, "2027-01-31", 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Volkswagen", "Polo", "Polo 5-dörrar LIFE TSI 115 DSG", "polo", "Bensin", 2195, 1000, "Din Bil / Volkswagen Hudiksvall", "Hudiksvall", "https://dinbil.se/volkswagen/bilar-i-lager/alla-bilar-i-lager/efk62t", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Volkswagen", "Polo", "Polo 5-dörrar LIFE 1.0 TSI 115 HK *FÖRST TILL KVARN", "polo", "Bensin", 2395, 1000, "Din Bil / Volkswagen Avesta", "", "https://dinbil.se/volkswagen/bilar-i-lager/alla-bilar-i-lager/brj38z", -1, [495, 0], null, 0, null, 1, "Ort: Avesta. Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Volkswagen", "Polo", "Polo 5-dörrar LIFE TSI 115 DSG", "polo", "Bensin", 2395, 1000, "Din Bil / Volkswagen Hudiksvall", "Hudiksvall", "https://dinbil.se/volkswagen/bilar-i-lager/alla-bilar-i-lager/fsh57f", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Volkswagen", "Polo", "Polo Life SWE Edition 1.0 TSI 116Hk Aut", "polo", "Bensin", 2545, 1000, "Bilkompani Kalmar", "Kalmar", "https://bilar.bilkompani.se/volkswagen-polo-life-swe-edition-10-tsi-116hk-aut-privatleasing/QKW437", 15000, null, null, 0, null, 1, "", 0),
      SD("Volkswagen", "Polo", "Polo 5-dörrar LIFE TSI 115 DSG", "polo", "Bensin", 2675, 1000, "Din Bil / Volkswagen Ludvika", "Ludvika", "https://dinbil.se/volkswagen/bilar-i-lager/alla-bilar-i-lager/own33d", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Volkswagen", "Polo", "Polo SWE Edition TSI 115 DSG", "polo", "Bensin", 2995, 1000, "Bilab", "Kungälv", "https://bilab.se/volkswagen/polo", -1, null, null, 0, "2027-01-31", 0, "", 0),
      SD("Volkswagen", "Polo", "Polo TSI 115 DSG Life SWE Edition", "polo", "Bensin", 2995, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/volkswagen/volkswagen-polo", 0, null, null, 0, "2027-01-31", 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Volkswagen", "Polo", "Polo", "polo", "Bensin", 2995, 1000, "Toveks Bil", "", "https://toveksbil.se/kampanjer/volkswagen-polo", 0, null, null, 0, null, 0, "", 0),
      SD("Volkswagen", "Polo", "Polo Nya Polo Life SWE Edition 1,0 TSI DSG", "polo", "Bensin", 2595, 1000, "Din Bil (Volkswagen, alla anläggningar)", "", "https://dinbil.se/volkswagen/erbjudanden/nya-polo", 0, [495, 0], null, 0, "2027-01-31", 0, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Volkswagen", "Polo", "Polo", "polo", "Bensin", 1995, 1000, "Din Bil (Volkswagen, alla anläggningar)", "", "https://dinbil.se/volkswagen/erbjudanden/nya-polo", 0, [495, 0], null, 0, "2027-01-31", 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Volkswagen", "T-Roc", "T-Roc Volkswagen T-Roc 1.5 eTSI", "troc", "Bensin", 2995, 1000, "Bilcentrumgruppen Kristianstad", "Kristianstad", "https://bilcentrumgruppen.se/sok/01a143f3-3f49-74ea-ad66-a87794fcefbc", 10000, null, null, 0, "2027-01-31", 1, "", 0),
      SD("Volkswagen", "T-Roc", "T-Roc NYA Life 1.5 eTSI 150hk Aut", "troc", "Bensin", 3045, 1000, "Bilkompani Kalmar", "Kalmar", "https://bilar.bilkompani.se/volkswagen-t-roc-nya-life-15-etsi-150hk-aut-privatleasing/QOG954", 15000, null, null, 0, null, 1, "", 0),
      SD("Volkswagen", "T-Roc", "T-Roc Life", "troc", "Bensin", 3195, 1000, "Atteviks Växjö", "Växjö", "https://www.atteviks.se/bil/Volkswagen%20T-Roc&id=34ad3542-71ec-4678-af99-e7cd9a8c86d1", 0, null, null, 0, null, 1, "", 0),
      SD("Volkswagen", "T-Roc", "T-Roc LIFE eTSI 150hk DSG", "troc", "Bensin", 3395, 1000, "Din Bil / Volkswagen Ludvika", "Ludvika", "https://dinbil.se/volkswagen/bilar-i-lager/alla-bilar-i-lager/opk44g", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Volkswagen", "T-Roc", "T-Roc Life TSI 150 DSG", "troc", "Bensin", 3495, 1000, "Bilab", "Kungälv", "https://bilab.se/volkswagen/t-roc", -1, null, null, 0, "2027-01-31", 0, "", 0),
      SD("Volkswagen", "T-Roc", "T-Roc TSI 150 DSG Life", "troc", "Bensin", 3495, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/volkswagen/nya-volkswagen-t-roc", 0, null, null, 0, "2027-01-31", 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Volkswagen", "T-Roc", "T-Roc eTSI 150 hk DSG Life", "troc", "Bensin", 3495, 1000, "Toveks Bil", "", "https://toveksbil.se/kampanjer/volkswagen-nya-t-roc", 0, null, null, 0, null, 0, "", 0),
      SD("Volkswagen", "T-Roc", "T-Roc R-LINE eTSI 150hk DSG", "troc", "Bensin", 4399, 1000, "Din Bil / Volkswagen Ludvika", "Ludvika", "https://dinbil.se/volkswagen/bilar-i-lager/alla-bilar-i-lager/rdc06n", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Volkswagen", "T-Roc", "T-Roc Edition T-Roc", "troc", "Bensin", 3394, 1000, "Atteviks Jönköping", "Jönköping", "https://www.atteviks.se/bil/Volkswagen%20T-Roc%20Edition&id=34148113-23b6-4477-8b0f-b81fd2d373d6", -1, null, null, 0, null, 1, "", 0),
      SD("Volkswagen", "T-Roc", "T-Roc Life 1.5 TSI 150 hk DSG", "troc", "Bensin", 3295, 1000, "Din Bil (Volkswagen, alla anläggningar)", "", "https://dinbil.se/volkswagen/erbjudanden/nya-t-roc", 0, [495, 0], null, 0, "2027-01-31", 0, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Volkswagen", "Taigo", "Taigo 1.0 TSI 115Hk R-Line Edition", "taigo", "Bensin", 2845, 1000, "Bilkompani Kalmar", "Kalmar", "https://bilar.bilkompani.se/volkswagen-taigo-10-tsi-115hk-r-line-edition-privatleasing-2845-man/QRP105", 15000, null, null, 0, null, 1, "", 0),
      SD("Volkswagen", "Taigo", "Taigo 1.0 RLINE GT 085 TSI D7F", "taigo", "Bensin", 2995, 1000, "Din Bil / Volkswagen Backa", "", "https://dinbil.se/volkswagen/bilar-i-lager/alla-bilar-i-lager/fpu72k", -1, [495, 0], null, 0, null, 1, "Ort: Backa. Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Volkswagen", "Taigo", "Taigo 1.0 RLINE GT 085 TSI D7F", "taigo", "Bensin", 2995, 1000, "Din Bil / Volkswagen Backa", "", "https://dinbil.se/volkswagen/bilar-i-lager/alla-bilar-i-lager/onu61d", -1, [495, 0], null, 0, null, 1, "Ort: Backa. Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Volkswagen", "Taigo", "Taigo 1.0 RLINE GT 085 TSI D7F", "taigo", "Bensin", 2995, 1000, "Din Bil / Volkswagen Backa", "", "https://dinbil.se/volkswagen/bilar-i-lager/alla-bilar-i-lager/jgj12c", -1, [495, 0], null, 0, null, 1, "Ort: Backa. Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Volkswagen", "Taigo", "Taigo 1.0 RLINE GT 085 TSI D7F", "taigo", "Bensin", 2995, 1000, "Din Bil / Volkswagen Backa", "", "https://dinbil.se/volkswagen/bilar-i-lager/alla-bilar-i-lager/wdl00m", -1, [495, 0], null, 0, null, 1, "Ort: Backa. Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Volkswagen", "Taigo", "Taigo 1.0 115HK R-Line DSG Edition leasing fr", "taigo", "Bensin", 2995, 1000, "Din Bil / Volkswagen Trelleborg", "Trelleborg", "https://dinbil.se/volkswagen/bilar-i-lager/alla-bilar-i-lager/wdl00r", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Volkswagen", "Taigo", "Taigo 1.0 RLINE GT 085 TSI D7F", "taigo", "Bensin", 2995, 1000, "Din Bil / Volkswagen Backa", "", "https://dinbil.se/volkswagen/bilar-i-lager/alla-bilar-i-lager/ljg13a", -1, [495, 0], null, 0, null, 1, "Ort: Backa. Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Volkswagen", "Taigo", "Taigo 1.0 115HK DSG R-Line Edition Leasing fr", "taigo", "Bensin", 2995, 1000, "Din Bil / Volkswagen Trelleborg", "Trelleborg", "https://dinbil.se/volkswagen/bilar-i-lager/alla-bilar-i-lager/drf52f", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Volkswagen", "Taigo", "Taigo 1.0 RLINE GT 085 TSI D7F", "taigo", "Bensin", 2995, 1000, "Din Bil / Volkswagen Backa", "", "https://dinbil.se/volkswagen/bilar-i-lager/alla-bilar-i-lager/hhm81d", -1, [495, 0], null, 0, null, 1, "Ort: Backa. Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Volkswagen", "Taigo", "Taigo 1.0 R-Line 115hk snabb", "taigo", "Bensin", 2995, 1000, "Din Bil / Volkswagen Backa", "", "https://dinbil.se/volkswagen/bilar-i-lager/alla-bilar-i-lager/tdh17h", -1, [495, 0], null, 0, null, 1, "Ort: Backa. Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Volkswagen", "Taigo", "Taigo 1.0 RLINE GT 085 TSI D7F", "taigo", "Bensin", 2995, 1000, "Din Bil / Volkswagen Backa", "", "https://dinbil.se/volkswagen/bilar-i-lager/alla-bilar-i-lager/wdf53t", -1, [495, 0], null, 0, null, 1, "Ort: Backa. Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Volkswagen", "Taigo", "Taigo 1.0 RLINE GT 085 TSI D7F", "taigo", "Bensin", 2995, 1000, "Din Bil / Volkswagen Backa", "", "https://dinbil.se/volkswagen/bilar-i-lager/alla-bilar-i-lager/arh17p", -1, [495, 0], null, 0, null, 1, "Ort: Backa. Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Volkswagen", "Taigo", "Taigo R-Line Edition TSI 116 DSG", "taigo", "Bensin", 3295, 1000, "Bilab", "Kungälv", "https://bilab.se/volkswagen/taigo", -1, null, null, 0, "2027-01-31", 0, "", 0),
      SD("Volkswagen", "Taigo", "Taigo TSI 116 DSG R-Line Edition", "taigo", "Bensin", 3295, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/volkswagen/volkswagen-taigo", 0, null, null, 0, "2027-01-31", 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Volkswagen", "Taigo", "Taigo R-Line Edition", "taigo", "Bensin", 3295, 1000, "Toveks Bil", "", "https://toveksbil.se/kampanjer/volkswagen-taigo", 15000, null, null, 0, null, 0, "", 0),
      SD("Volkswagen", "Taigo", "Taigo R-Line Edition TSI 115 hk DSG", "taigo", "Bensin", 3295, 1000, "Din Bil (Volkswagen, alla anläggningar)", "", "https://dinbil.se/volkswagen/erbjudanden/taigo", 0, [495, 0], null, 0, "2027-01-31", 0, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Volkswagen", "Tayron", "Tayron LIFE ETSI 110 KW/150 HK DSG7", "tayron", "Bensin", 3295, 1000, "Din Bil / Volkswagen Backa", "", "https://dinbil.se/volkswagen/bilar-i-lager/alla-bilar-i-lager/nyn59y", -1, [495, 0], null, 0, null, 1, "Ort: Backa. Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Volkswagen", "Tayron", "Tayron Life Edition 1.5 eTSI 150Hk Aut", "tayron", "Bensin", 3545, 1000, "Bilkompani Kalmar", "Kalmar", "https://bilar.bilkompani.se/volkswagen-tayron-life-edition-15-etsi-150hk-aut-privatleasingkampanj/QKW457", 15000, null, null, 0, null, 1, "", 0),
      SD("Volkswagen", "Tayron", "Tayron eTSI 150 DSG Life Edition", "tayron", "Bensin", 3795, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/volkswagen/volkswagen-tayron", 0, null, null, 0, "2027-01-31", 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Volkswagen", "Tayron", "Tayron Life Edition eTSI 150 DSG (7 säten)", "tayron", "Bensin", 3995, 1000, "Bilab", "Kungälv", "https://bilab.se/volkswagen/tayron", -1, null, null, 0, "2027-01-31", 0, "", 0),
      SD("Volkswagen", "Tayron", "Tayron eHybrid R-LINE EHYBRID 272HK, *0,95% Choice, Black-style/D", "tayron", "Laddhybrid", 4695, 1000, "Bilcentrumgruppen Hässleholm", "Hässleholm", "https://bilcentrumgruppen.se/sok/1cbcd8ec-8f58-4ad6-b616-3c0706d14816", 10000, null, null, 0, "2026-12-30", 1, "", 0),
      SD("Volkswagen", "Tayron", "Tayron R-Line SWE Edition eHybrid 272Hk", "tayron", "Laddhybrid", 4845, 1000, "Bilkompani Kalmar", "Kalmar", "https://bilar.bilkompani.se/volkswagen-tayron-r-line-swe-edition-ehybrid-272hk-privatleasingkampanj/QKW139", 15000, null, null, 0, null, 1, "", 0),
      SD("Volkswagen", "Tayron", "Tayron R-LINE EHYBRID 272 HK Swe Edition leasing fr 5069:", "tayron", "Laddhybrid", 5069, 1000, "Din Bil / Volkswagen Trelleborg", "Trelleborg", "https://dinbil.se/volkswagen/bilar-i-lager/alla-bilar-i-lager/ctl50j", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Volkswagen", "Tayron", "Tayron R-Line SWE Edition eHybrid 272 hk", "tayron", "Laddhybrid", 5295, 1000, "Bilab", "Kungälv", "https://bilab.se/volkswagen/tayron", -1, null, null, 0, "2027-01-31", 0, "", 0),
      SD("Volkswagen", "Tayron", "Tayron R-Line SWE Edition eHybrid 272 hk DSG", "tayron", "Laddhybrid", 5295, 1000, "Toveks Bil", "", "https://toveksbil.se/kampanjer/volkswagen-nya-tayron", 15000, null, null, 0, null, 0, "", 0),
      SD("Volkswagen", "Tayron", "Tayron", "tayron", "Bensin", 3295, 1000, "Din Bil (Volkswagen, alla anläggningar)", "", "https://dinbil.se/volkswagen/erbjudanden/tayron", 0, [495, 0], null, 0, "2027-01-31", 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Volkswagen", "Tayron", "Tayron Life Edition eTSI 150 hk DSG", "tayron", "Bensin", 3795, 1000, "Din Bil (Volkswagen, alla anläggningar)", "", "https://dinbil.se/volkswagen/erbjudanden/tayron", 0, [495, 0], null, 0, "2027-01-31", 0, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Volkswagen", "Tayron", "Tayron eHybrid 272 R-Line DSG SWE Edition", "tayron", "Laddhybrid", 5295, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/volkswagen/volkswagen_tayron-ehybrid", 0, null, null, 0, "2027-01-31", 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Volkswagen", "Tiguan", "Tiguan Life Edition eTSI 150 hk DSG", "tiguan", "Bensin", 2295, 1000, "Toveks Bil", "", "https://toveksbil.se/kampanjer/volkswagen-nya-tiguan", 15000, null, null, 0, null, 0, "", 0),
      SD("Volkswagen", "Tiguan", "Tiguan LIFE eTSI 150 DSG Edition Dragkrok", "tiguan", "Bensin", 2995, 1000, "Din Bil / Volkswagen Ludvika", "Ludvika", "https://dinbil.se/volkswagen/bilar-i-lager/alla-bilar-i-lager/nrj33d", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Volkswagen", "Tiguan", "Tiguan LIFE ETSI 150 HK DSG edition leasing fr", "tiguan", "Bensin", 3295, 1000, "Din Bil / Volkswagen Trelleborg", "Trelleborg", "https://dinbil.se/volkswagen/bilar-i-lager/alla-bilar-i-lager/kjb66h", -1, [495, 0], null, 0, null, 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Volkswagen", "Tiguan", "Tiguan Life Edition 1.5 eTSI 150Hk Aut", "tiguan", "Bensin", 3345, 1000, "Bilkompani Kalmar", "Kalmar", "https://bilar.bilkompani.se/volkswagen-tiguan-life-edition-15-etsi-150hk-aut-privatleasingkampanj/QKW444", 15000, null, null, 0, null, 1, "", 0),
      SD("Volkswagen", "Tiguan", "Tiguan Life Edition eTSI 150hk", "tiguan", "Bensin", 3395, 1000, "Atteviks Jönköping", "Jönköping", "https://www.atteviks.se/bil/Volkswagen%20Tiguan&id=5bc89016-df43-4bd0-8c75-62982c0770f2", 0, null, null, 0, null, 1, "", 0),
      SD("Volkswagen", "Tiguan", "Tiguan LIFE 1.5 ETSI 150 HK DSG", "tiguan", "Bensin", 3595, 1000, "Din Bil / Volkswagen Backa", "", "https://dinbil.se/volkswagen/bilar-i-lager/alla-bilar-i-lager/akj09e", -1, [495, 0], null, 0, null, 1, "Ort: Backa. Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Volkswagen", "Tiguan", "Tiguan Edition eTSI 150 DSG", "tiguan", "Bensin", 3795, 1000, "Bilab", "Kungälv", "https://bilab.se/volkswagen/tiguan", -1, null, null, 0, "2027-01-31", 0, "", 0),
      SD("Volkswagen", "Tiguan", "Tiguan eTSI 150 DSG Life Editon", "tiguan", "Bensin", 3795, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/volkswagen/tiguan", 0, null, null, 0, "2027-01-31", 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Volkswagen", "Tiguan", "Tiguan eHybrid eHybrid 1.5 R-Line 272hk", "tiguan", "Laddhybrid", 3809, 1000, "Toveks Bil Stora Höga", "", "https://toveksbil.se/bilar/volkswagen-tiguan-ehybrid-rdb67h", 15000, null, {"1500": 560, "2000": 769}, 0, null, 1, "Ort: Stora Höga", 0),
      SD("Volkswagen", "Tiguan", "Tiguan R-Line eHybrid SWE Edition 272hk", "tiguan", "Laddhybrid", 4545, 1000, "Bilkompani Kalmar", "Kalmar", "https://bilar.bilkompani.se/volkswagen-tiguan-r-line-ehybrid-swe-edition-272hk-privatleasingkampanj/QKW169", 15000, null, null, 0, null, 1, "", 0),
      SD("Volkswagen", "Tiguan", "Tiguan SWE Edition eHybrid 272 hk", "tiguan", "Laddhybrid", 4995, 1000, "Bilab", "Kungälv", "https://bilab.se/volkswagen/tiguan", -1, null, null, 0, "2027-01-31", 0, "", 0),
      SD("Volkswagen", "Tiguan", "Tiguan SWE Edition eHybrid 272 hk DSG", "tiguan", "Laddhybrid", 4495, 1000, "Din Bil (Volkswagen, alla anläggningar)", "", "https://dinbil.se/volkswagen/erbjudanden/tiguan", 0, [495, 0], null, 0, "2027-01-31", 0, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Volkswagen", "Tiguan", "Tiguan R-LINE EHYBRID 272 HK DSG6", "tiguan", "Laddhybrid", 4495, 1000, "Din Bil / Volkswagen Backa", "", "https://dinbil.se/volkswagen/bilar-i-lager/alla-bilar-i-lager/bxl93l", -1, [495, 0], null, 0, null, 1, "Ort: Backa. Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Volkswagen", "Tiguan", "Tiguan R-LINE EHYBRID 272 HK DSG6", "tiguan", "Laddhybrid", 4495, 1000, "Din Bil / Volkswagen Backa", "", "https://dinbil.se/volkswagen/bilar-i-lager/alla-bilar-i-lager/ybj74k", -1, [495, 0], null, 0, null, 1, "Ort: Backa. Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Volkswagen", "Tiguan", "Tiguan R-LINE EHYBRID 272 HK DSG6", "tiguan", "Laddhybrid", 4495, 1000, "Din Bil / Volkswagen Backa", "", "https://dinbil.se/volkswagen/bilar-i-lager/alla-bilar-i-lager/mnj50b", -1, [495, 0], null, 0, null, 1, "Ort: Backa. Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Volkswagen", "Tiguan", "Tiguan eHybrid 272 DSG R-Line SWE Edition", "tiguan", "Laddhybrid", 4995, 1000, "Börjessons Bil", "", "https://www.borjessonsbil.se/kampanjer/volkswagen/nya-tiguan-ehybrid", 0, null, null, 0, "2027-01-31", 0, "Finns hos: Alingsås/Helsingborg/Karlshamn/Karlskrona/Ronneby/Ängelholm/Klippan", 0),
      SD("Volkswagen", "Tiguan", "Tiguan", "tiguan", "Bensin", 2995, 1000, "Din Bil (Volkswagen, alla anläggningar)", "", "https://dinbil.se/volkswagen/erbjudanden/tiguan", 0, [495, 0], null, 0, "2027-01-31", 1, "Aviavgift 59 kr vid pappersfaktura, e-faktura gratis", 0),
      SD("Volvo", "EC40", "EC40 C40 E Single Motor Extended Range RWD M Ext. R Plus Black SE", "ec40", "El", 5457, 1000, "Volvo Car Kungsängen", "Kungsängen", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/c40/e-single-motor-extended-range-d5d62df3ddf14df29be9310ca0c74ffc", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "EC40", "EC40", "ec40", "El", 5295, 1000, "Bilmånsson", "", "https://www.bilmansson.se/kampanjer/privatleasa-nya-volvo-ec40/", 0, null, {"1500": 200, "2000": 500}, 0, null, 0, "Obligatorisk försäkring tillkommer (belopp anges inte)", 0),
      SD("Volvo", "EC40", "EC40 Upplev nya EC40", "ec40", "El", 5495, 1000, "Brandt Bil", "", "https://www.brandtbil.se/kampanjer/brandt/privatleasing-volvo-ec40/", 0, null, null, 0, null, 0, "Obligatorisk försäkring hos Volvia tillkommer (belopp anges inte)", 0),
      SD("Volvo", "EC40", "EC40 P5 Long Range Plus", "ec40", "El", 5495, 1000, "Nybergs Bil", "Jönköping", "https://nybergsbil.se/kampanjer/volvo-ec40", 0, null, null, 0, null, 0, "Obligatorisk försäkring tillkommer (belopp anges inte)", 0),
      SD("Volvo", "EC40", "EC40 Single Motor Extended Range P5 RWD L Plus SE", "ec40", "El", 5590, 1000, "Volvo Car Upplands Väsby", "Upplands Väsby", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ec40/single-motor-extended-range-01a1d06c4c8875a7853ba3909e77968d", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "EC40", "EC40 P5 RWD L Range Plus SE", "ec40", "El", 5590, 1000, "Volvo Car Vallentuna", "Vallentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ec40/01a1cf600c4f76a1803c49d6d650587e", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "EC40", "EC40 Single Motor Extended Range P5 RWD LONG PLUS SE", "ec40", "El", 5598, 1000, "Volvo Car Kungsängen", "Kungsängen", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ec40/single-motor-extended-range-01a1ce7ba1a671f28f1c788941d559cb", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "EC40", "EC40 Single Motor Extended Range Single M Extended R Plus Black SE", "ec40", "El", 5899, 1000, "Volvo Car Vallentuna", "Vallentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ec40/single-motor-extended-range-kmp27d", 0, null, null, 0, null, 1, "", 0),
      SD("Volvo", "EC40", "EC40 Twin Motor Performance P8 AWD Perf PlusBlack SE", "ec40", "El", 6342, 0, "Rolf Ericson Bil Ludvika", "Ludvika", "https://rebil.se/bilsok/ffc2c82a-021f-5786-b2d7-617cfe5b63f4", -1, null, null, 0, null, 1, "", 0),
      SD("Volvo", "EC40", "EC40 Single Motor Extended Range P5 RWD LR UltraBlack SE", "ec40", "El", 6342, 0, "Rolf Ericson Bil Borlänge", "Borlänge", "https://rebil.se/bilsok/ead2ed32-d5de-5f9d-8952-16fc6b6e0d03", -1, null, null, 0, null, 1, "", 0),
      SD("Volvo", "EC40", "EC40 Twin Motor Performance P8 AWD Perf UltraBlackSE", "ec40", "El", 6642, 0, "Rolf Ericson Bil Falun", "", "https://rebil.se/bilsok/d40494f5-ef8c-5fb3-b040-e2f697d42726", -1, null, null, 0, null, 1, "Ort: Falun", 0),
      SD("Volvo", "EX30", "EX30", "ex30", "El", 3690, 1000, "Bilbolaget", "", "https://bilbolaget.nu/erbjudanden/volvo-ex30-privatleasing/", 0, null, {"1500": 349, "2000": 699}, 0, null, 0, "Obligatorisk försäkring hos Volvia tillkommer (belopp anges inte)", 0),
      SD("Volvo", "EX30", "EX30", "ex30", "El", 3695, 1000, "Brandt Bil", "", "https://www.brandtbil.se/kampanjer/brandt/privatleasa-volvo-ex30-plus/", 0, null, null, 0, null, 0, "Obligatorisk försäkring hos Volvia tillkommer (belopp anges inte)", 0),
      SD("Volvo", "EX30", "EX30 P5 Plus", "ex30", "El", 3695, 1000, "Nybergs Bil", "Jönköping", "https://nybergsbil.se/kampanjer/volvo-ex30", 0, null, null, 0, null, 0, "Obligatorisk försäkring tillkommer (belopp anges inte)", 0),
      SD("Volvo", "EX30", "EX30 P5", "ex30", "El", 3790, 1000, "Volvo Car Enköping", "Enköping", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex30/p5-01a18d06af7d7365aa93f82069333e51", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "EX30", "EX30 P5 RWD Plus", "ex30", "El", 3790, 1000, "Volvo Car Hammarby Sjöstad", "Stockholm", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex30/01a18220665a7d9ebb7b9920837d0bd8", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "EX30", "EX30 P5 RWD Plus", "ex30", "El", 3790, 1000, "Volvo Car Hammarby Sjöstad", "Stockholm", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex30/01a1821d77c77028a297dfcf929020c7", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "EX30", "EX30 P5 RWD Plus", "ex30", "El", 3790, 1000, "Volvo Car Hammarby Sjöstad", "Stockholm", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex30/01a1821c578e7edd84ed2311a7cb318a", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "EX30", "EX30 P5 RWD Plus", "ex30", "El", 3790, 1000, "Volvo Car Hammarby Sjöstad", "Stockholm", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex30/01a1821a8ce576618fc3edc2b04835fa", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "EX30", "EX30 P5 Plus", "ex30", "El", 3790, 1000, "Volvo Car Hisings Backa", "Hisings Backa", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex30/p5-01a0a8e61f217360be58612c0c85c893", 0, null, {"1500": 380, "2000": 840}, 0, null, 0, "Obligatorisk försäkring tillkommer (belopp anges inte)", 0),
      SD("Volvo", "EX30", "EX30 P5 Plus", "ex30", "El", 3790, 1000, "Volvo Car Sörred", "", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex30/p5-083bb27757f34158a3fed0fedfb4f399", 0, null, null, 0, null, 0, "Ort: Göteborg", 0),
      SD("Volvo", "EX30", "EX30 P5 RWD Plus", "ex30", "El", 3790, 1000, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex30/p5-90c92221740f482abdea466b042d08e6", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "EX30", "EX30", "ex30", "El", 3795, 1000, "Bilmånsson", "", "https://www.bilmansson.se/kampanjer/volvo-ex30-privatleasingerbjudanden/", 0, null, {"1500": 200, "2000": 500}, 0, null, 0, "Obligatorisk försäkring tillkommer (belopp anges inte)", 0),
      SD("Volvo", "EX30", "EX30 P5 Long Range Plus", "ex30", "El", 3890, 1000, "Volvo Car Sörred", "", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex30/p5-long-range-01a255b693897c629777f74e0e08a9f0", 0, null, null, 0, null, 0, "Ort: Göteborg", 0),
      SD("Volvo", "EX30", "EX30 P5 Long Range", "ex30", "El", 3890, 1000, "Volvo Car Enköping", "Enköping", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex30/p5-long-range-01a2368afee27050b26b12ec63de2812", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "EX30", "EX30 P5 RWD Long Range Plus", "ex30", "El", 3890, 1000, "Volvo Car Enköping", "Enköping", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex30/01a1e93277f37188939c033c9b4b2ec6", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "EX30", "EX30 P5 Long Range RWD Plus", "ex30", "El", 3890, 1000, "Volvo Car Enköping", "Enköping", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex30/p5-long-range-01a1e92e34a8719c92f5b2b049e13df3", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "EX30", "EX30 P5 Long Range PLUS", "ex30", "El", 3890, 1000, "Volvo Car Kungsängen", "Kungsängen", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex30/p5-long-range-01a1a6bcc8b976bb93b4a779f3340030", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "EX30", "EX30 P5 Long Range PLUS", "ex30", "El", 3890, 1000, "Volvo Car Kungsängen", "Kungsängen", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex30/p5-long-range-01a1a6b208597622ade3812ef1665098", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "EX30", "EX30 P5 Long Range P5 LONG RANGE PLUS", "ex30", "El", 3890, 1000, "Volvo Car Kungsängen", "Kungsängen", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex30/p5-long-range-01a1a690380474e7812aeeea0b2dffa8", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "EX30", "EX30 P5 Long Range", "ex30", "El", 3890, 1000, "Volvo Car Enköping", "Enköping", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex30/p5-long-range-01a18d3bf6fd763594d4c19f4a831572", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "EX30", "EX30 P5 Long Range Plus", "ex30", "El", 3890, 1000, "Volvo Car Studio Stockholm", "Stockholm", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex30/p5-long-range-01a18295a47d702eb93b413f4746acf6", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "EX30", "EX30 P5 Long Range Plus", "ex30", "El", 3890, 1000, "Volvo Car Studio Stockholm", "Stockholm", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex30/p5-long-range-01a1828f9e31721ba8ceb7d960278892", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "EX30", "EX30 P5 RWD Long Range Plus", "ex30", "El", 3890, 1000, "Volvo Car Hammarby Sjöstad", "Stockholm", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex30/01a1822af4987632b35feb0c9883e044", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "EX30", "EX30 P5 RWD Long Range Plus", "ex30", "El", 3890, 1000, "Volvo Car Hammarby Sjöstad", "Stockholm", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex30/01a1822a0e3870d4b4be39c967764a3a", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "EX30", "EX30 P5 RWD Long Range Plus", "ex30", "El", 3890, 1000, "Volvo Car Hammarby Sjöstad", "Stockholm", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex30/01a182295de17222a519b09af50cae98", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "EX30", "EX30 P5 Long Range Plus", "ex30", "El", 3890, 1000, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex30/p5-long-range-51170c0944e04adaa6f104e4dc11172b", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "EX30", "EX30 P5 Long Range Plus", "ex30", "El", 3890, 1000, "Volvo Car Studio Stockholm", "Stockholm", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex30/p5-long-range-01a01fa1a71f7a439b0199d1da69beee", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "EX30", "EX30 P5 Long Range Plus", "ex30", "El", 3890, 1000, "Volvo Car Kungsängen", "Kungsängen", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex30/p5-long-range-2285eb7b721a4b919d92f58f39fee40e", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Volvo", "EX30", "EX30 P5 Long Range Volvo EX30 LR Plus", "ex30", "El", 3890, 1000, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex30/p5-long-range-92b2034b7af14f44be4ed2ab06eb5eb9", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "EX30", "EX30 P5 Long Range Plus", "ex30", "El", 3890, 1000, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex30/p5-096a11b505a145978c8a4bff2517e23f", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "EX30", "EX30 P5 Long Range Plus", "ex30", "El", 3890, 1000, "Volvo Car Studio Stockholm", "Stockholm", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex30/p5-long-range-019ff520fa427610b1f2d4aabcdd89c9", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "EX30", "EX30 P5 Long Range Plus", "ex30", "El", 3890, 1000, "Volvo Car Vallentuna", "Vallentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex30/p5-4f21636c2599462ba8d4bc52d66d585b", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "EX30", "EX30 P5 Long Range Plus", "ex30", "El", 3890, 1000, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex30/p5-long-range-7f08056a06f24e94b02bf51aa7df2d05", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "EX30", "EX30 P5 Plus", "ex30", "El", 3890, 1000, "Volvo Car Studio Stockholm", "Stockholm", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex30/6df782830dea490990ac0b161c5882d9", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "EX30", "EX30 P5 Plus", "ex30", "El", 3890, 1000, "Volvo Car Studio Stockholm", "Stockholm", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex30/82e29bd83b1a406aaf8702e3c845dcd8", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "EX30", "EX30 Single Motor Extended Range Plus", "ex30", "El", 3890, 1000, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex30/078534adb1a243afa9169f60216ca8c0", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "EX30 Cross Country", "EX30 Cross Country P5 Long Range Plus", "ex30cc", "El", 3990, 1000, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex30-cross-country/cross-country-p5-long-range-01a19cd0d4f471a38ea68d3916f1fea8", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "EX30 Cross Country", "EX30 P5 Long Range Cross Country", "ex30cc", "El", 3990, 1000, "Volvo Car Enköping", "Enköping", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex30/p5-long-range-01a18d4182007165a879ff22accdf868", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "EX30 Cross Country", "EX30 Cross Country P5 Long Range LR Plus", "ex30cc", "El", 3990, 1000, "Volvo Car Kungsängen", "Kungsängen", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex30-cross-country/cross-country-p5-long-range-01a182acf2987506bf48f42137ba9cd1", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Volvo", "EX30 Cross Country", "EX30 Cross Country P5 Long Range Plus", "ex30cc", "El", 3990, 1000, "Volvo Car Kungsängen", "Kungsängen", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex30-cross-country/cross-country-p5-long-range-01a18297be16747d8aa0132cb3576680", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Volvo", "EX30 Cross Country", "EX30 Cross Country P5 Long Range", "ex30cc", "El", 3990, 1000, "Volvo Car Studio Stockholm", "Stockholm", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex30-cross-country/cross-country-p5-long-range-01a1828433cc78b48419227b29f597af", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "EX30 Cross Country", "EX30 Cross Country P5 Long Range", "ex30cc", "El", 3990, 1000, "Volvo Car Studio Stockholm", "Stockholm", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex30-cross-country/cross-country-p5-long-range-01a1827b6f317425b36415d7a2a7de16", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "EX30 Cross Country", "EX30 Long Range Plus Cross Country", "ex30cc", "El", 3990, 1000, "Volvo Car Hammarby Sjöstad", "Stockholm", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex30/01a18228a2dc77fe95164b59c05e8c9e", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "EX30 Cross Country", "EX30 Long Range Plus Cross Country", "ex30cc", "El", 3990, 1000, "Volvo Car Hammarby Sjöstad", "Stockholm", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex30/01a18224e1d3740a82d29ed82c68f204", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "EX30", "EX30 P5 Long Range Volvo EX30 P5 Long Range Plus", "ex30", "El", 3990, 1000, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex30/p5-long-range-359b63765bd043259fa845f6e8304b33", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "EX30", "EX30", "ex30", "El", 3995, 1000, "Helmia Bil", "", "https://helmia.se/kopa/volvo/erbjudande/ex30-privatleasing/", 0, null, null, 0, null, 0, "Obligatorisk försäkring tillkommer (belopp anges inte)", 0),
      SD("Volvo", "EX30", "EX30", "ex30", "El", 3995, 1000, "Liljas Bil", "", "https://www.liljasbil.se/erbjudande/privatleasing-volvo-ex30/", 0, null, null, 0, null, 0, "Obligatorisk försäkring tillkommer (belopp anges inte)", 0),
      SD("Volvo", "EX30", "EX30 P5 Long Range Core", "ex30", "El", 3995, 1000, "Liljas Bil", "", "https://www.liljasbil.se/erbjudande/volvo-ex30-p5-long-range-core-privatleasing-3-995-kr-man/", -1, null, {"1500": 500}, 0, null, 0, "", 0),
      SD("Volvo", "EX30", "EX30 P5 Long Range Plus", "ex30", "El", 4090, 1000, "Volvo Car Hisings Backa", "Hisings Backa", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex30/p5-long-range-01a1cad91dad7c878c4a8f196684987a", 0, null, {"1500": 380, "2000": 840}, 0, null, 0, "Obligatorisk försäkring tillkommer (belopp anges inte)", 0),
      SD("Volvo", "EX30", "EX30 P5 Long Range", "ex30", "El", 4099, 1000, "Volvo Car Enköping", "Enköping", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex30/p5-long-range-01a2367a83bf75dc84f91de5b1f03f84", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "EX30", "EX30 P5 Long Range Plus Black Edition", "ex30", "El", 4190, 1000, "Volvo Car Kungsängen", "Kungsängen", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex30/p5-long-range-62e27a312bf2426196cfdf6f4a59ad88", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Volvo", "EX30", "EX30 Single Motor Extended Range Black Edt", "ex30", "El", 4190, 1000, "Volvo Car Studio Stockholm", "Stockholm", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex30/single-motor-extended-range-9de2823f27cd49eb98644cde5c27713a", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "EX30 Cross Country", "EX30 Cross Country P5 Long Range LR Ultra", "ex30cc", "El", 4491, 1000, "Volvo Car Kungsängen", "Kungsängen", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex30-cross-country/cross-country-p5-long-range-01a182b4dd5076dfbecc765f60c64945", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Volvo", "EX30 Cross Country", "EX30", "ex30cc", "El", 4495, 1000, "Bilmånsson", "", "https://www.bilmansson.se/kampanjer/ex30-cross-country/", 0, null, null, 0, null, 0, "Obligatorisk försäkring tillkommer (belopp anges inte)", 0),
      SD("Volvo", "EX30", "EX30 P5 Long Range Ultra", "ex30", "El", 4590, 1000, "Volvo Car Kungsängen", "Kungsängen", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex30/p5-long-range-bb39123cf7e5474c93408c206b67ee37", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Volvo", "EX30", "EX30 P8 AWD Plus Black Edition", "ex30", "El", 4740, 1000, "Volvo Car Kungsängen", "Kungsängen", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex30/p8-awd-2f466ce513a843a8a7f5f2050065a063", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "EX30", "EX30 P5 Long Range RWD LR Ultra Black Edt", "ex30", "El", 4790, 1000, "Volvo Car Enköping", "Enköping", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex30/p5-long-range-gzs67d", 0, null, null, 0, null, 1, "", 0),
      SD("Volvo", "EX30 Cross Country", "EX30 Cross Country", "ex30cc", "El", 4795, 1000, "Helmia Bil", "", "https://helmia.se/kopa/volvo/erbjudande/ex30cc-privatleasing/", 0, null, null, 0, null, 0, "Obligatorisk försäkring tillkommer (belopp anges inte)", 0),
      SD("Volvo", "EX30", "EX30 P8 AWD P8 AWD Ultra Black Edt", "ex30", "El", 4990, 0, "Rolf Ericson Bil Falun", "", "https://rebil.se/bilsok/8b93a92e-5522-5ab6-a6cb-2141ff8a8b5a", -1, null, null, 0, null, 1, "Ort: Falun", 0),
      SD("Volvo", "EX30", "EX30 P8 AWD Volvo EX30 P8 AWD Ultra Black Edt", "ex30", "El", 4990, 0, "Rolf Ericson Bil Borlänge", "Borlänge", "https://rebil.se/bilsok/30225999-54c5-5790-948e-4385c2604d24", -1, null, null, 0, null, 1, "", 0),
      SD("Volvo", "EX30", "EX30 P5 Long Range Ultra", "ex30", "El", 4990, 1000, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex30/p5-long-range-prb35w", 0, null, null, 0, null, 1, "", 0),
      SD("Volvo", "EX30", "EX30 EX30 P8 AWD Ultra", "ex30", "El", 4990, 1000, "Volvo Car Kungsängen", "Kungsängen", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex30/01a15db781997174bc87e42e13a55c0a", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Volvo", "EX30", "EX30 P8 AWD Ultra", "ex30", "El", 5180, 1000, "Volvo Car Sörred", "", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex30/p8-awd-01a255cb8c0271f196e8e81f91a9b714", 0, null, null, 0, null, 0, "Ort: Göteborg", 0),
      SD("Volvo", "EX30", "EX30 P8 AWD Ultra", "ex30", "El", 5190, 1000, "Volvo Car Enköping", "Enköping", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex30/p8-awd-xwj49e", 0, null, null, 0, null, 1, "", 0),
      SD("Volvo", "EX40", "EX40 Single Motor Extended Range Ext Plus SE", "ex40", "El", 4790, 1000, "Volvo Car Kungsängen", "Kungsängen", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex40/single-motor-extended-range-fac1046880a54289a3ea46ce836ef364", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "EX40", "EX40 Single Motor Extended Range Plus SE", "ex40", "El", 4790, 1000, "Volvo Car Kungsängen", "Kungsängen", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex40/single-motor-extended-range-76b0b830dd9b4783b869a1ef77858efc", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "EX40", "EX40 Single Motor Extended Range Plus SE", "ex40", "El", 4990, 1000, "Volvo Car Sörred", "", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex40/single-motor-extended-range-01a255e5c6ef72b284903bc7f20ae6d6", 0, null, null, 0, null, 0, "Ort: Göteborg", 0),
      SD("Volvo", "EX40", "EX40 P5 RWD Long Range Plus SE", "ex40", "El", 4990, 1000, "Volvo Car Vallentuna", "Vallentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex40/01a1f47dbf7e740788d3680aecae2e4c", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "EX40", "EX40 Single Motor Extended Range P5 Long Plus SE", "ex40", "El", 4990, 1000, "Volvo Car Kungsängen", "Kungsängen", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex40/single-motor-extended-range-01a1f3f7b9fe7bac9ce139f1b3c2912e", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "EX40", "EX40 Single Motor Extended Range P5 Long Plus SE", "ex40", "El", 4990, 1000, "Volvo Car Kungsängen", "Kungsängen", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex40/single-motor-extended-range-01a1f3845ee97cf29aa87de062c53fc6", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "EX40", "EX40 Single Motor Extended Range P5 Long Plus SE", "ex40", "El", 4990, 1000, "Volvo Car Kungsängen", "Kungsängen", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex40/single-motor-extended-range-01a1f35e4ec97eab83307a627f6b99c0", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "EX40", "EX40 P5 LR Plus SE", "ex40", "El", 4990, 1000, "Volvo Car Enköping", "Enköping", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex40/01a1e929892a760ea2f36896c7efcdf5", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "EX40", "EX40 P5 LR Plus SE", "ex40", "El", 4990, 1000, "Volvo Car Enköping", "Enköping", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex40/01a1e924e0f57e438336c824788b69ea", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "EX40", "EX40 P5 LR Plus SE", "ex40", "El", 4990, 1000, "Volvo Car Hammarby Sjöstad", "Stockholm", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex40/01a1d56d2ed97f1788d42018821d676b", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "EX40", "EX40 P5 LR Plus SE", "ex40", "El", 4990, 1000, "Volvo Car Hammarby Sjöstad", "Stockholm", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex40/01a1d5668c2e744eb7d6a8e99640f922", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "EX40", "EX40 P5 LR Plus SE", "ex40", "El", 4990, 1000, "Volvo Car Hammarby Sjöstad", "Stockholm", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex40/01a1d564e54872ae8c7baf9ffa987c9a", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "EX40", "EX40 P5 LR Plus SE", "ex40", "El", 4990, 1000, "Volvo Car Hammarby Sjöstad", "Stockholm", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex40/01a1d54e645c78619d5544d3691e34d6", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "EX40", "EX40 P5 LR Plus SE", "ex40", "El", 4990, 1000, "Volvo Car Hammarby Sjöstad", "Stockholm", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex40/01a1d541f41c7d06ac9ce38f0df59948", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "EX40", "EX40 P5 Long Range Plus SE", "ex40", "El", 4990, 0, "Volvo Car Hisings Backa", "Hisings Backa", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex40/01a1d00f84b774618ea5751fd54610d0", 0, null, null, 0, null, 0, "Obligatorisk försäkring tillkommer (belopp anges inte)", 0),
      SD("Volvo", "EX40", "EX40 Single Motor Extended Range P5 RWD L Plus SE", "ex40", "El", 4990, 1000, "Volvo Car Upplands Väsby", "Upplands Väsby", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex40/single-motor-extended-range-01a1cff96a1f72719cb6cf93fc4c6007", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "EX40", "EX40 NYA FACELIFT", "ex40", "El", 4990, 0, "Volvo Car Studio Stockholm", "Stockholm", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex40/01a1cfca203b7bd2b94152a5993003a8", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Volvo", "EX40", "EX40 Single Motor Extended Range NYA FACELIFT", "ex40", "El", 4990, 0, "Volvo Car Studio Stockholm", "Stockholm", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex40/single-motor-extended-range-01a1cfc63e977a098e7e0839559edba9", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Volvo", "EX40", "EX40 Single Motor Extended Range P5 RWD L Plus SE", "ex40", "El", 4990, 1000, "Volvo Car Upplands Väsby", "Upplands Väsby", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex40/single-motor-extended-range-01a1cfc5a498751eacccd92c7ed6e59f", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "EX40", "EX40 Single Motor Extended Range P5 RWD L Plus SE", "ex40", "El", 4990, 1000, "Volvo Car Upplands Väsby", "Upplands Väsby", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex40/single-motor-extended-range-01a1cfc0fcab7d119e769a01f3d69363", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "EX40", "EX40 Single Motor Extended Range P5 RWD L Plus SE", "ex40", "El", 4990, 1000, "Volvo Car Upplands Väsby", "Upplands Väsby", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex40/single-motor-extended-range-01a1cfbd3726773cb185412f77195177", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "EX40", "EX40 Single Motor Extended Range P5 RWD L Plus SE", "ex40", "El", 4990, 1000, "Volvo Car Upplands Väsby", "Upplands Väsby", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex40/single-motor-extended-range-01a1cf367bdc7d438719b593435b495c", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "EX40", "EX40 NYA FACELIFT", "ex40", "El", 4990, 0, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex40/01a1ceea352b7848b215ffe10aeaebce", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Volvo", "EX40", "EX40 NYA FACELIFT", "ex40", "El", 4990, 0, "Volvo Car Kista", "Sollentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex40/01a1cedde2147c43ba5c463c7584b005", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Volvo", "EX40", "EX40 P5 Long Range Plus SE", "ex40", "El", 4990, 1000, "Volvo Car Kungsängen", "Kungsängen", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex40/01a1ce6ee35070f58b4c7bf56b8d28a7", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "EX40", "EX40 P5 LR Plus FACELIFT", "ex40", "El", 4990, 1000, "Volvo Car Hammarby Sjöstad", "Stockholm", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex40/01a1cb75af24759fa4b0919715885f28", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "EX40", "EX40 P5 LR Plus FACELIFT", "ex40", "El", 4990, 1000, "Volvo Car Hammarby Sjöstad", "Stockholm", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex40/01a1cb6ead6977908b394be39aadf05a", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "EX40", "EX40 P5 Long Range Plus Special Edition", "ex40", "El", 4990, 1000, "Volvo Car Vallentuna", "Vallentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex40/4bfc31456a2441699a3948924d6fb92b", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "EX40", "EX40 Single Motor Extended Range P5 Long Plus SE", "ex40", "El", 4990, 1000, "Volvo Car Kungsängen", "Kungsängen", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex40/single-motor-extended-range-09ca475839f74ba59c56fac92f5be095", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "EX40", "EX40 Single Motor Extended Range P5 LR Plus FACELIFT", "ex40", "El", 4990, 1000, "Volvo Car Hammarby Sjöstad", "Stockholm", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex40/single-motor-extended-range-jbn08d", 0, null, null, 0, null, 1, "", 0),
      SD("Volvo", "EX40", "EX40 Möt nya EX40", "ex40", "El", 4995, 1000, "Brandt Bil", "", "https://www.brandtbil.se/kampanjer/brandt/privatleasing-volvo-ex40/", 0, null, null, 0, null, 0, "Obligatorisk försäkring hos Volvia tillkommer (belopp anges inte)", 0),
      SD("Volvo", "EX40", "EX40", "ex40", "El", 4995, 1000, "Liljas Bil", "", "https://www.liljasbil.se/erbjudande/privatleasing-volvo-ex40/", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "EX40", "EX40", "ex40", "El", 4995, 1000, "Bilbolaget", "", "https://bilbolaget.nu/erbjudanden/privatleasa-volvo-ex40-special-edt/", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "EX40", "EX40 Single Motor Extended Range P5 LR Plus SE", "ex40", "El", 4995, 1000, "Rejmes Bil Laholm", "", "https://www.rejmesbil.se/sok/id/01a250c5-5a97-7b25-b786-43f7f84ea4ba/volvo-ex40-single-motor-extended-range-p5-lr-plus-se-facelift-pl-fr-4995kr-man-automat", -1, null, null, 0, null, 1, "Ort: Laholm", 0),
      SD("Volvo", "EX40", "EX40 Single Motor Extended Range P5 LR Plus SE", "ex40", "El", 4995, 1000, "Rejmes Bil Halmstad", "Halmstad", "https://www.rejmesbil.se/sok/id/01a250b8-0b48-798f-8ef2-5ac327c68696/volvo-ex40-single-motor-extended-range-p5-lr-plus-se-facelift-pl-fr-4995kr-man-automat", -1, null, null, 0, null, 1, "", 0),
      SD("Volvo", "EX40", "EX40 P5 LR Plus SE", "ex40", "El", 4995, 1000, "Rejmes Bil Falkenberg", "Falkenberg", "https://www.rejmesbil.se/sok/id/01a1f3ab-8399-73ce-8619-2528d0c4c5c4/volvo-ex40-p5-lr-plus-se-facelift-pl-fr-4995kr-man-automat", -1, null, null, 0, null, 1, "", 0),
      SD("Volvo", "EX40", "EX40", "ex40", "El", 4995, 1000, "Bilmånsson", "", "https://www.bilmansson.se/kampanjer/privatleasa-nya-volvo-ex40/", 0, null, {"1500": 200, "2000": 500}, 0, null, 0, "Obligatorisk försäkring tillkommer (belopp anges inte)", 0),
      SD("Volvo", "EX40", "EX40 Plus Special Edition RWD. P5 Long Range", "ex40", "El", 4995, 1000, "Bildeve", "Helsingborg", "https://www.bildeve.se/nya-volvo-ex40/", 0, null, {"1500": 200, "2000": 500}, 0, null, 0, "Obligatorisk försäkring tillkommer (belopp anges inte)", 0),
      SD("Volvo", "EX40", "EX40 P5 RWF Long Range Plus", "ex40", "El", 4995, 1000, "Nybergs Bil", "Jönköping", "https://nybergsbil.se/kampanjer/volvo-ex40", 0, null, null, 0, null, 0, "Obligatorisk försäkring tillkommer (belopp anges inte)", 0),
      SD("Volvo", "EX40", "EX40 Single Motor Extended Range NYA FACELIFT Black Edition", "ex40", "El", 5190, 1000, "Volvo Car Studio Stockholm", "Stockholm", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex40/single-motor-extended-range-01a1cfcbb0c77f2db1c1f78c43e12cb4", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "EX40", "EX40 Black Edition", "ex40", "El", 5190, 1000, "Volvo Car Hammarby Sjöstad", "Stockholm", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex40/01a15ed2d2e472efa1fcea728f1ffa2a", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "EX40", "EX40 Single Motor Extended Range EX40 Long Range Ultra", "ex40", "El", 5290, 0, "Volvo Car Studio Stockholm", "Stockholm", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex40/single-motor-extended-range-01a297fade617089975882894719b19d", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Volvo", "EX40", "EX40 Single Motor Extended Range P5 RWD LR Plus SE", "ex40", "El", 5382, 0, "Rolf Ericson Bil Ludvika", "Ludvika", "https://rebil.se/bilsok/431f6f28-2e27-52b6-a61a-144013c2009b", -1, null, null, 0, null, 1, "", 0),
      SD("Volvo", "EX40", "EX40 Single Motor Extended Range P5 Long Range Plus SE", "ex40", "El", 5412, 0, "Rolf Ericson Bil Borlänge", "Borlänge", "https://rebil.se/bilsok/d7b5df81-d581-5ba9-a494-29d0861e5589", -1, null, null, 0, null, 1, "", 0),
      SD("Volvo", "EX40", "EX40 Single Motor Extended Range P5 Long Range Plus SE", "ex40", "El", 5412, 0, "Rolf Ericson Bil Falun", "", "https://rebil.se/bilsok/4b0d4411-4985-5281-aa8d-f56328f397c9", -1, null, null, 0, null, 1, "Ort: Falun", 0),
      SD("Volvo", "EX40", "EX40 Single Motor Extended Range P5 Long Range Plus SE", "ex40", "El", 5412, 0, "Rolf Ericson Bil Ludvika", "Ludvika", "https://rebil.se/bilsok/ac22286a-8f1e-56d5-9f1f-c98eef758652", -1, null, null, 0, null, 1, "", 0),
      SD("Volvo", "EX40", "EX40 Single Motor Extended Range Volvo EX40 Single Motor Long Range Pl", "ex40", "El", 5412, 0, "Rolf Ericson Bil Falun", "", "https://rebil.se/bilsok/aa3fd79b-22d5-57a6-8b7c-55a8ea4adf26", -1, null, null, 0, null, 1, "Ort: Falun", 0),
      SD("Volvo", "EX40", "EX40 Single Motor Extended Range EX40 P8 Perf. Ultra Black", "ex40", "El", 5490, 0, "Volvo Car Studio Stockholm", "Stockholm", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex40/single-motor-extended-range-01a273ec21637c0f89320608bcc6ccc0", 0, null, null, 0, "2026-12-31", 0, "", 0),
      SD("Volvo", "EX40", "EX40 P8 AWD Perf Plus Black SE", "ex40", "El", 5490, 1000, "Volvo Car Hisings Backa", "Hisings Backa", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex40/01a1d01562ce76a8b3281425090bf99a", 0, null, {"1500": 380, "2000": 840}, 0, null, 0, "Obligatorisk försäkring tillkommer (belopp anges inte)", 0),
      SD("Volvo", "EX40", "EX40 Plus Black Edition AWD. P8 Long Performance", "ex40", "El", 5495, 1000, "Bildeve", "Helsingborg", "https://www.bildeve.se/nya-volvo-ex40/", 0, null, {"1500": 200, "2000": 500}, 0, null, 0, "Obligatorisk försäkring tillkommer (belopp anges inte)", 0),
      SD("Volvo", "EX40", "EX40", "ex40", "El", 5995, 1000, "Bilbolaget Nord", "", "https://www.bilbolaget.com/erbjudanden/volvo-ex40/", 0, null, null, 0, null, 0, "Obligatorisk försäkring tillkommer (belopp anges inte)", 0),
      SD("Volvo", "V60", "V60 T6 Plus Dark Nordic Edt", "v60", "Laddhybrid", 7595, 1000, "Volvo Car Hisings Backa", "Hisings Backa", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/v60/bf247c793d344dd38df67cf0a40ff31d", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "V60", "V60 Recharge T6 AWD Plus", "v60", "Laddhybrid", 8414, 1000, "Volvo Car Studio Stockholm", "Stockholm", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/v60/recharge-t6-awd-01a182d29eb77aef9444f848be7d44ee", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "XC60", "XC60 Recharge T6 AWD T6 Plus Bright Nordic Edition", null, "Laddhybrid", 8290, 1000, "Volvo Car Vallentuna", "Vallentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/xc60/recharge-t6-awd-b57aa6204e7d43f8b23c04267ece7265", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "XC60", "XC60 Recharge T6 AWD Plus Dark Nordic Edition", null, "Laddhybrid", 8495, 1000, "Volvo Car Vallentuna", "Vallentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/xc60/recharge-t6-awd-czh39d", 0, null, null, 0, null, 1, "", 0),
      SD("Volvo", "XC60", "XC60 Recharge T6 AWD Plus Dark Nordic Edition", null, "Laddhybrid", 8495, 1000, "Volvo Car Vallentuna", "Vallentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/xc60/recharge-t6-awd-mtw21w", 0, null, null, 0, null, 1, "", 0),
      SD("Volvo", "XC60", "XC60 T6 Plug-In Hybrid AWD T6 Plus Bright Nordic Edition", null, "Laddhybrid", 8990, 1000, "Volvo Car Vallentuna", "Vallentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/xc60/t6-plug-in-hybrid-awd-wrb53r", 0, null, null, 0, null, 1, "", 0),
      SD("Volvo", "XC60", "XC60 T6 Plug-In Hybrid AWD T6 Plus Bright Nordic Edition", null, "Laddhybrid", 8990, 1000, "Volvo Car Vallentuna", "Vallentuna", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/xc60/t6-plug-in-hybrid-awd-ysj08n", 0, null, null, 0, null, 1, "", 0),
      SD("Volvo", "XC60", "XC60 Recharge T6 AWD T6 Plus Dark", null, "Laddhybrid", 9100, 1000, "Volvo Car Studio Stockholm", "Stockholm", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/xc60/recharge-t6-awd-llr03d", 0, null, null, 0, null, 1, "", 0),
      SD("Volvo", "XC60", "XC60 XC60 Dark/Bright", null, "Laddhybrid", 9100, 1000, "Volvo Car Studio Stockholm", "Stockholm", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/xc60/xc60-f08a49b138c240e8959bfc6bdcaa0cd3", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "XC60", "XC60 Plus Dark Nordic Edition T6 Dark/Bright", null, "Laddhybrid", 9100, 1000, "Volvo Car Studio Stockholm", "Stockholm", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/xc60/plus-dark-nordic-edition-0d9e9447517942af97b871ec16164f90", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "XC60", "XC60 Recharge T6 AWD T6 Plus Dark", null, "Laddhybrid", 9100, 1000, "Volvo Car Studio Stockholm", "Stockholm", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/xc60/recharge-t6-awd-yea32t", 0, null, null, 0, null, 1, "", 0),
      SD("Volvo", "XC90", "XC90 Recharge T8 AWD", "xc90", "Laddhybrid", 9990, 1000, "Volvo Car Studio Stockholm", "Stockholm", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/xc90/recharge-t8-awd-01a086d1afe07a77aca8e73f65d62159", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "XC90", "XC90", "xc90", "Laddhybrid", 9995, 0, "Volvo Car Hammarby Sjöstad", "Stockholm", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/xc90/a877b1d8f63f469ebaca8d9f30d80988", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "XC90", "XC90", "xc90", "Laddhybrid", 9995, 0, "Volvo Car Hammarby Sjöstad", "Stockholm", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/xc90/e671b70b2cc048f8b263f5ad3886febd", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "XC90", "XC90 T8 Plug-In Hybrid AWD XC90", "xc90", "Laddhybrid", 10595, 0, "Volvo Car Hammarby Sjöstad", "Stockholm", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/t8-plug-in-hybrid-awd/xc90-01a09083e50d71d8bb728ea6c83e0ff7", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "XC90", "XC90 T8 Ultra Dark", "xc90", "Laddhybrid", 10595, 1000, "Volvo Car Hammarby Sjöstad", "Stockholm", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/xc90/c6480bbee7864039b2484a712fcc2d49", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "XC90", "XC90 T8 Plug-In Hybrid AWD Loungepaket/22TUM/Dragkrok/Vhjul", "xc90", "Laddhybrid", 11288, 0, "Volvo Car Kungsängen", "Kungsängen", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/xc90/ec33c3ca678445e3987c33cdcf0b354c", 0, null, null, 0, null, 0, "", 0),
      SD("Volvo", "XC90", "XC90 T8 Plug-In Hybrid AWD Loungepaket/22TUM/Dragkrok/Vhjul", "xc90", "Laddhybrid", 11288, 0, "Volvo Car Kungsängen", "Kungsängen", "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/xc90/5d60f4d5a4c1455f88395696cd6e03aa", 0, null, null, 0, null, 0, "", 0),
      SD("XPENG", "G6", "G6 RWD Standard Range AIR", null, "El", 5995, 1000, "Olofsson Auto", "Norrköping", "https://olofssonauto.com/vehicles/xpeng-g6-rwd-standard-range-air-privatleasing-19032778/", -1, null, null, 0, null, 0, "Försäkring ingår", 0),
      SD("XPENG", "G6", "G6 RWD Standard Range", null, "El", 5995, 1000, "MotorHalland", "Halmstad", "https://motorhalland.se/erbjudanden/xpeng-g6-privat", -1, null, null, 0, null, 0, "", 0),
      SD("XPENG", "G6", "G6", null, "El", 5995, 1000, "Lecab Bil", "", "https://lecab.se/erbjudande/xpeng-g6-5/", -1, null, {"3000": 400}, 0, null, 0, "", 0),
      SD("XPENG", "G6", "G6 RWD Long Range", null, "El", 7095, 1000, "MotorHalland", "Halmstad", "https://motorhalland.se/erbjudanden/xpeng-g6-privat", -1, null, null, 0, null, 0, "", 0),
      SD("XPENG", "G6", "G6 AWD Performance", null, "El", 7895, 1000, "MotorHalland", "Halmstad", "https://motorhalland.se/erbjudanden/xpeng-g6-privat", -1, null, null, 0, null, 0, "", 0),
      SD("XPENG", "L03", "L03 Standard Range", null, "El", 4995, 1000, "Olofsson Auto", "Norrköping", "https://olofssonauto.com/vehicles/xpeng-l03-standard-range-privatleasing-19368055/", -1, null, null, 0, null, 0, "", 0),
      SD("XPENG", "L03", "L03 Long Rang 520 km", null, "El", 5795, 1000, "Olofsson Auto", "Norrköping", "https://olofssonauto.com/vehicles/xpeng-l03-long-rang-520-km-privatleasing-19369416/", -1, null, null, 0, null, 0, "", 0),
      SD("XPENG", "L03", "L03 AWD Performance", null, "El", 6595, 1000, "Olofsson Auto", "Norrköping", "https://olofssonauto.com/vehicles/xpeng-l03-awd-performance-privatleasing-19369484/", -1, null, null, 0, null, 0, "", 0),
      // --- DIREKT SLUT ---
      B("Polestar", "4 coupé Rear Motor Business edition Pilot", "pol4", "El", 6995, 1500, 619000, { typ: "Märket", kalla: "Polestar Privatleasing", url: "https://www.polestar.com/se/offers/polestar-4-business-edition-private-lease", not: "Fast ränta, 0 kr förhöjd hyra. Leverans senast 31 dec 2026" }),
      // --- Škoda (märkets egna priser) ---
      // --- Kia (märkets egna priser) ---
      // --- VWFS START: Volkswagen, Škoda, Cupra och Audi från märkenas privatleasingsidor (genereras av verktyg/gen.py) ---
      B("Audi", "A5 e-hybrid quattro Proline Edition", "a5", "Laddhybrid", 5695, 1000, 579000, { ...AUDI, url: "https://privatleasing.audi.se/tillval/_a5_e-hybrid_quattro_proline_edition", cfg: "audi/_a5_e-hybrid_quattro_proline_edition", mer: {1500: 620, 2000: 1030} }),
      B("Audi", "A2 e-tron S line", null, "El", 5225, 1000, 531300, { ...AUDI, url: "https://privatleasing.audi.se/tillval/a2_e-tron_s-line", cfg: "audi/a2_e-tron_s-line", mer: {1500: 410, 2000: 570} }),
      B("Audi", "A5 Avant e-hybrid quattro Proline Edition", "a5avant", "Laddhybrid", 5695, 1000, 579000, { ...AUDI, url: "https://privatleasing.audi.se/tillval/a5_avant_e-hybrid_quattro_proline_edition", cfg: "audi/a5_avant_e-hybrid_quattro_proline_edition", mer: {1500: 620, 2000: 1030} }),
      B("Audi", "A5 Avant e-hybrid quattro S line Edition", "a5avant", "Laddhybrid", 6595, 1000, 609000, { ...AUDI, url: "https://privatleasing.audi.se/tillval/a5_avant_e-hybrid_quattro_s_line_edition_", cfg: "audi/a5_avant_e-hybrid_quattro_s_line_edition_", mer: {1500: 630, 2000: 1020} }),
      B("Audi", "A2 e-tron Proline", null, "El", 4995, 1000, 511300, { ...AUDI, url: "https://privatleasing.audi.se/tillval/nya_a2_e-tron", cfg: "audi/nya_a2_e-tron", mer: {1500: 420, 2000: 580} }),
      B("Audi", "A3 Sedan Proline", "a3sedan", "Bensin", 3795, 1000, 382800, { ...AUDI, url: "https://privatleasing.audi.se/tillval/nya_a3_sedan_proline", cfg: "audi/nya_a3_sedan_proline", mer: {1500: 380, 2000: 690} }),
      B("Audi", "A3 Sportback e-hybrid Proline", "a3", "Laddhybrid", 5145, 1000, 499800, { ...AUDI, url: "https://privatleasing.audi.se/tillval/nya_a3_sportback_e-hybrid_proline", cfg: "audi/nya_a3_sportback_e-hybrid_proline", mer: {1500: 480, 2000: 830} }),
      B("Audi", "A3 Sportback Proline", "a3", "Bensin", 3695, 1000, 372100, { ...AUDI, url: "https://privatleasing.audi.se/tillval/nya_a3_sportback_proline", cfg: "audi/nya_a3_sportback_proline", mer: {1500: 370, 2000: 680} }),
      B("Audi", "Q4 e-tron performance Proline", "q4", "El", 5795, 1000, 640000, { ...AUDI, url: "https://privatleasing.audi.se/tillval/nya_q4_e-tron_performance_proline", cfg: "audi/nya_q4_e-tron_performance_proline", mer: {1500: 540, 2000: 745} }),
      B("Audi", "Q4 e-tron quattro Proline Edition", "q4", "El", 5995, 1000, 619000, { ...AUDI, url: "https://privatleasing.audi.se/tillval/nya_q4_e-tron_quattro_proline_edition", cfg: "audi/nya_q4_e-tron_quattro_proline_edition", mer: {1500: 560, 2000: 770} }),
      B("Audi", "Q3 e-hybrid Proline", null, "Laddhybrid", 5495, 1000, 539000, { ...AUDI, url: "https://privatleasing.audi.se/tillval/q3_e-hybrid_proline_", cfg: "audi/q3_e-hybrid_proline_", mer: {1500: 305, 2000: 735} }),
      B("Audi", "Q6 e-tron Proline Edition", "q6", "El", 7995, 1000, 669900, { ...AUDI, url: "https://privatleasing.audi.se/tillval/q6_e-tron_proline_edition", cfg: "audi/q6_e-tron_proline_edition", mer: {1500: 590, 2000: 810} }),
      B("Cupra", "Born Endurance", "born", "El", 5495, 1000, 534900, { ...CUPRA, url: "https://privatleasing.cupraofficial.se/tillval/cupra_born_endurance_", cfg: "cupraofficial/cupra_born_endurance_", mer: {1500: 250, 2000: 485} }),
      B("Cupra", "Formentor eTSI 150hk DSG", "formentor", "Bensin", 2995, 1000, 434900, { ...CUPRA, url: "https://privatleasing.cupraofficial.se/tillval/cupra_formentor_etsi_150hk_dsg", cfg: "cupraofficial/cupra_formentor_etsi_150hk_dsg", mer: {1500: 230, 2000: 645} }),
      B("Cupra", "Formentor Swedish Edition e-HYBRID", "formentor", "Laddhybrid", 4945, 1000, 469900, { ...CUPRA, url: "https://privatleasing.cupraofficial.se/tillval/cupra_formentor_swe_edition_e-hybrid", cfg: "cupraofficial/cupra_formentor_swe_edition_e-hybrid", mer: {1500: 580, 2000: 795} }),
      B("Cupra", "Leon eTSI 150hk DSG", "leon", "Bensin", 4795, 1000, 402900, { ...CUPRA, url: "https://privatleasing.cupraofficial.se/tillval/cupra_leon_etsi_150hk_dsg", cfg: "cupraofficial/cupra_leon_etsi_150hk_dsg", mer: {1500: 215, 2000: 620} }),
      B("Cupra", "Leon Sportstourer eTSI 150hk DSG", "cupraleon", "Bensin", 3895, 1000, 413900, { ...CUPRA, url: "https://privatleasing.cupraofficial.se/tillval/cupra_leon_sportstourer_etsi_150hk_dsg", cfg: "cupraofficial/cupra_leon_sportstourer_etsi_150hk_dsg", mer: {1500: 220, 2000: 630} }),
      B("Cupra", "Leon Sportstourer Swedish Edition e-HYBRID", "cupraleon", "Laddhybrid", 4495, 1000, 429900, { ...CUPRA, url: "https://privatleasing.cupraofficial.se/tillval/cupra_leon_sportstourer_swe_edition_e-hybrid", cfg: "cupraofficial/cupra_leon_sportstourer_swe_edition_e-hybrid", mer: {1500: 530, 2000: 730} }),
      B("Cupra", "Leon Swedish Edition e-HYBRID 204 hk DSG", "leon", "Laddhybrid", 5495, 1000, 419900, { ...CUPRA, url: "https://privatleasing.cupraofficial.se/tillval/cupra_leon_swedish_edition", cfg: "cupraofficial/cupra_leon_swedish_edition", mer: {1500: 235, 2000: 660} }),
      B("Cupra", "Tavascan Drive Swedish Edition", "tavascan", "El", 4695, 1000, 554900, { ...CUPRA, url: "https://privatleasing.cupraofficial.se/tillval/cupra_tavascan_drive_swe_ed", cfg: "cupraofficial/cupra_tavascan_drive_swe_ed", mer: {1500: 285, 2000: 560} }),
      B("Cupra", "Tavascan VZ Swedish Edition", "tavascan", "El", 6595, 1000, 599900, { ...CUPRA, url: "https://privatleasing.cupraofficial.se/tillval/cupra_tavascan_vz", cfg: "cupraofficial/cupra_tavascan_vz", mer: {1500: 340, 2000: 660} }),
      B("Cupra", "Terramar eTSI 150hk DSG", "terramar", "Bensin", 3495, 1000, 444900, { ...CUPRA, url: "https://privatleasing.cupraofficial.se/tillval/cupra_terramar_etsi_150hk_dsg", cfg: "cupraofficial/cupra_terramar_etsi_150hk_dsg", mer: {1500: 235, 2000: 655} }),
      B("Cupra", "Terramar Swedish Edition e-HYBRID", "terramar", "Laddhybrid", 6495, 1000, 519900, { ...CUPRA, url: "https://privatleasing.cupraofficial.se/tillval/cupra_terramar_swe_edition_e-hybrid", cfg: "cupraofficial/cupra_terramar_swe_edition_e-hybrid", mer: {1500: 285, 2000: 760} }),
      B("Cupra", "Terramar Swedish Edition TSI 204hk DSG 4Drive", "terramar", "Bensin", 5295, 1000, 499900, { ...CUPRA, url: "https://privatleasing.cupraofficial.se/tillval/cupra_terramar_swe_edition_tsi_204hk_dsg_4drive", cfg: "cupraofficial/cupra_terramar_swe_edition_tsi_204hk_dsg_4drive", mer: {1500: 270, 2000: 725} }),
      B("Cupra", "Born", "born", "El", 4395, 1000, 472900, { ...CUPRA, url: "https://privatleasing.cupraofficial.se/tillval/nya_cupra_born_58_kwh", cfg: "cupraofficial/nya_cupra_born_58_kwh", mer: {1500: 220, 2000: 430} }),
      B("Cupra", "Raval Endurance", "raval", "El", 3595, 1000, 425900, { ...CUPRA, url: "https://privatleasing.cupraofficial.se/tillval/nya_cupra_raval____", cfg: "cupraofficial/nya_cupra_raval____", mer: {1500: 205, 2000: 390} }),
      B("Cupra", "Raval Plus", "raval", "El", 3295, 1000, 372900, { ...CUPRA, url: "https://privatleasing.cupraofficial.se/tillval/nya_cupra_raval_plus____", cfg: "cupraofficial/nya_cupra_raval_plus____", mer: {1500: 175, 2000: 340} }),
      B("Cupra", "Raval VZ", "raval", "El", 4495, 1000, 461900, { ...CUPRA, url: "https://privatleasing.cupraofficial.se/tillval/nya_cupra_raval_vz", cfg: "cupraofficial/nya_cupra_raval_vz", mer: {1500: 215, 2000: 420} }),
      B("Skoda", "Fabia Monte Carlo Explore", "fabia", "Bensin", 2895, 1000, 282000, { ...SKODA, url: "https://privatleasing.skoda.se/tillval/fabia_monte_carlo_explore", cfg: "skoda/fabia_monte_carlo_explore", mer: {1500: 150, 2000: 465} }),
      B("Skoda", "Kamiq Selection Explore", "kamiq", "Bensin", 2725, 1000, 293000, { ...SKODA, url: "https://privatleasing.skoda.se/tillval/kamiq_130_edition", cfg: "skoda/kamiq_130_edition", mer: {1500: 170, 2000: 500} }),
      B("Skoda", "Karoq Selection Explore", "karoq", "Bensin", 3195, 1000, 361500, { ...SKODA, url: "https://privatleasing.skoda.se/tillval/karoq_selection-2", cfg: "skoda/karoq_selection-2", mer: {1500: 310, 2000: 660} }),
      B("Skoda", "Karoq Sportline Explore", "karoq", "Bensin", 3625, 1000, 393900, { ...SKODA, url: "https://privatleasing.skoda.se/tillval/karoq_sportline_", cfg: "skoda/karoq_sportline_", mer: {1500: 210, 2000: 575} }),
      B("Skoda", "Kodiaq Sportline Explore Edition iV", "kodiaq", "Laddhybrid", 5545, 1000, 545400, { ...SKODA, url: "https://privatleasing.skoda.se/tillval/kodiaq_sportline_iv_130_edition", cfg: "skoda/kodiaq_sportline_iv_130_edition", mer: {1500: 300, 2000: 740} }),
      B("Skoda", "Elroq 60", "elroq", "El", 4295, 1000, 449500, { ...SKODA, url: "https://privatleasing.skoda.se/tillval/nya_elroq_60_", cfg: "skoda/nya_elroq_60_", mer: {1500: 240, 2000: 465} }),
      B("Skoda", "Enyaq 85 Selection Solid Edition", "enyaq", "El", 5295, 1000, 606500, { ...SKODA, url: "https://privatleasing.skoda.se/tillval/nya_enyaq_85_solid_edition", cfg: "skoda/nya_enyaq_85_solid_edition", mer: {1500: 285, 2000: 560} }),
      B("Skoda", "Enyaq Coupé RS Solid Edition", "enyaqc", "El", 6995, 1000, 705900, { ...SKODA, url: "https://privatleasing.skoda.se/tillval/nya_enyaq_coupe_rs_solid_edition", cfg: "skoda/nya_enyaq_coupe_rs_solid_edition", mer: {1500: 340, 2000: 665} }),
      B("Skoda", "Epiq 35 Essence", "epiq", "El", 3295, 1000, 334500, { ...SKODA, url: "https://privatleasing.skoda.se/tillval/nya_epiq_35_essence", cfg: "skoda/nya_epiq_35_essence", mer: {1500: 140, 2000: 290} }),
      B("Skoda", "Epiq 55 Essence", "epiq", "El", 3995, 1000, 403500, { ...SKODA, url: "https://privatleasing.skoda.se/tillval/nya_epiq_55_essence", cfg: "skoda/nya_epiq_55_essence", mer: {1500: 185, 2000: 365} }),
      B("Skoda", "Kodiaq Selection Explore", "kodiaq", "Bensin", 3995, 1000, 399900, { ...SKODA, url: "https://privatleasing.skoda.se/tillval/nya_kodiaq", cfg: "skoda/nya_kodiaq", mer: {1500: 235, 2000: 605} }),
      B("Skoda", "Kodiaq Selection Explore Edition iV", "kodiaq", "Laddhybrid", 5195, 1000, 512400, { ...SKODA, url: "https://privatleasing.skoda.se/tillval/nya_kodiaq_iv", cfg: "skoda/nya_kodiaq_iv", mer: {1500: 285, 2000: 705} }),
      B("Skoda", "Kodiaq RS Explore", "kodiaq", "Bensin", 6025, 1000, 570900, { ...SKODA, url: "https://privatleasing.skoda.se/tillval/nya_kodiaq_rs", cfg: "skoda/nya_kodiaq_rs", mer: {1500: 300, 2000: 740} }),
      B("Skoda", "Octavia Combi Selection", "octaviac", "Bensin", 3195, 1000, 390500, { ...SKODA, url: "https://privatleasing.skoda.se/tillval/nya_octavia", cfg: "skoda/nya_octavia", mer: {1500: 195, 2000: 555} }),
      B("Skoda", "Octavia Combi Sportline", "octaviac", "Bensin", 4130, 1000, 480500, { ...SKODA, url: "https://privatleasing.skoda.se/tillval/nya_octavia_sportline", cfg: "skoda/nya_octavia_sportline", mer: {1500: 250, 2000: 645} }),
      B("Skoda", "Superb Combi Selection Explore", "superb", "Bensin", 5395, 1000, 468900, { ...SKODA, url: "https://privatleasing.skoda.se/tillval/nya_superb_", cfg: "skoda/nya_superb_", mer: {1500: 255, 2000: 650} }),
      B("Skoda", "Peaq Selection Explore Edition", "peaq", "El", 6995, 1000, 654900, { ...SKODA, url: "https://privatleasing.skoda.se/tillval/peaq_selection_explore_edition", cfg: "skoda/peaq_selection_explore_edition", mer: {1500: 325, 2000: 630} }),
      B("Skoda", "Peaq Sportline Explore Edition", "peaq", "El", 7845, 1000, 713500, { ...SKODA, url: "https://privatleasing.skoda.se/tillval/peaq_sportline_explore_edition", cfg: "skoda/peaq_sportline_explore_edition", mer: {1500: 345, 2000: 680} }),
      B("Skoda", "Superb Combi L&K Explore", "superb", "Bensin", 6825, 1000, 566900, { ...SKODA, url: "https://privatleasing.skoda.se/tillval/superb_combi_l_k", cfg: "skoda/superb_combi_l_k", mer: {1500: 295, 2000: 730} }),
      B("Skoda", "Superb Combi L&K Explore Edition iV", "superb", "Laddhybrid", 5750, 1000, 528900, { ...SKODA, url: "https://privatleasing.skoda.se/tillval/superb_combi_l_k_iv", cfg: "skoda/superb_combi_l_k_iv", mer: {1500: 315, 2000: 765} }),
      B("Skoda", "Superb Combi Selection Explore Edition iV", "superb", "Laddhybrid", 5195, 1000, 483900, { ...SKODA, url: "https://privatleasing.skoda.se/tillval/superb_combi_selection_iv", cfg: "skoda/superb_combi_selection_iv", mer: {1500: 285, 2000: 710} }),
      B("Skoda", "Superb Combi Sportline Explore Edition iV", "superb", "Laddhybrid", 5565, 1000, 513900, { ...SKODA, url: "https://privatleasing.skoda.se/tillval/superb_combi_sportline_130_edition_iv", cfg: "skoda/superb_combi_sportline_130_edition_iv", mer: {1500: 305, 2000: 750} }),
      B("Volkswagen", "Golf Life Edition", "golf", "Bensin", 3495, 1000, 337200, { ...VW, url: "https://privatleasing.volkswagen.se/tillval/golf_life_edition", cfg: "volkswagen/golf_life_edition", mer: {1500: 310, 2000: 590} }),
      B("Volkswagen", "Golf Sportscombi Life Edition", "golfsc", "Bensin", 3995, 1000, 370200, { ...VW, url: "https://privatleasing.volkswagen.se/tillval/golf_sportscombi_life_edition", cfg: "volkswagen/golf_sportscombi_life_edition", mer: {1500: 335, 2000: 630} }),
      B("Volkswagen", "ID.4 GTX SWE Edition", "id4", "El", 5495, 1000, 620900, { ...VW, url: "https://privatleasing.volkswagen.se/tillval/id_4_gtx_swe_edition", cfg: "volkswagen/id_4_gtx_swe_edition", mer: {1500: 580, 2000: 800} }),
      B("Volkswagen", "ID.7 GTX Edition", "id7", "El", 7995, 1000, 674900, { ...VW, url: "https://privatleasing.volkswagen.se/tillval/id_7_gtx_edition", cfg: "volkswagen/id_7_gtx_edition", mer: {1500: 615, 2000: 840} }),
      B("Volkswagen", "ID.7 Pro S SWE Edition", "id7", "El", 6495, 1000, 595900, { ...VW, url: "https://privatleasing.volkswagen.se/tillval/id_7_pro_s_edition", cfg: "volkswagen/id_7_pro_s_edition", mer: {1500: 580, 2000: 800} }),
      B("Volkswagen", "ID.7 Tourer GTX Edition", "id7t", "El", 7995, 1000, 679900, { ...VW, url: "https://privatleasing.volkswagen.se/tillval/id_7_tourer_gtx_edition", cfg: "volkswagen/id_7_tourer_gtx_edition", mer: {1500: 615, 2000: 845} }),
      B("Volkswagen", "ID.7 Tourer Pro S SWE Edition", "id7t", "El", 6495, 1000, 605900, { ...VW, url: "https://privatleasing.volkswagen.se/tillval/id_7_tourer_pro_s_edition", cfg: "volkswagen/id_7_tourer_pro_s_edition", mer: {1500: 585, 2000: 805} }),
      B("Volkswagen", "ID.Cross Life", "idcross", "El", 3695, 1000, 411900, { ...VW, url: "https://privatleasing.volkswagen.se/tillval/id_cross_life", cfg: "volkswagen/id_cross_life", mer: {1500: 385, 2000: 680} }),
      B("Volkswagen", "ID.Cross Trend", "idcross", "El", 3495, 1000, 356900, { ...VW, url: "https://privatleasing.volkswagen.se/tillval/id_cross_trend", cfg: "volkswagen/id_cross_trend", mer: {1500: 340, 2000: 615} }),
      B("Volkswagen", "ID.Polo GTI", "idpolo", "El", 5195, 1000, 484900, { ...VW, url: "https://privatleasing.volkswagen.se/tillval/id_polo_gti_", cfg: "volkswagen/id_polo_gti_", mer: {1500: 445, 2000: 765} }),
      B("Volkswagen", "ID.Tiguan Life", "idtiguan", "El", 5495, 1000, 588900, { ...VW, url: "https://privatleasing.volkswagen.se/tillval/id_tiguan_life_77", cfg: "volkswagen/id_tiguan_life_77", mer: {1500: 500, 2000: 685} }),
      B("Volkswagen", "ID.Tiguan Style", "idtiguan", "El", 5995, 1000, 606900, { ...VW, url: "https://privatleasing.volkswagen.se/tillval/id_tiguan_style", cfg: "volkswagen/id_tiguan_style", mer: {1500: 515, 2000: 705} }),
      B("Volkswagen", "ID.Polo Life", "idpolo", "El", 3495, 1000, 373900, { ...VW, url: "https://privatleasing.volkswagen.se/tillval/nya_id_polo_life", cfg: "volkswagen/nya_id_polo_life", mer: {1500: 355, 2000: 640} }),
      B("Volkswagen", "ID.Polo Style", "idpolo", "El", 4295, 1000, 387900, { ...VW, url: "https://privatleasing.volkswagen.se/tillval/nya_id_polo_style", cfg: "volkswagen/nya_id_polo_style", mer: {1500: 385, 2000: 680} }),
      B("Volkswagen", "T-roc Life", "troc", "Bensin", 3495, 1000, 395900, { ...VW, url: "https://privatleasing.volkswagen.se/tillval/nya_t-roc_life", cfg: "volkswagen/nya_t-roc_life", mer: {1500: 360, 2000: 660} }),
      B("Volkswagen", "Passat Business Limited Edition eHybrid", "passat", "Laddhybrid", 4995, 1000, 505900, { ...VW, url: "https://privatleasing.volkswagen.se/tillval/passat_business_lim_ed_ehybrid", cfg: "volkswagen/passat_business_lim_ed_ehybrid", mer: {1500: 515, 2000: 875} }),
      B("Volkswagen", "Passat R-Line SWE Edition eHybrid", "passat", "Laddhybrid", 5295, 1000, 552900, { ...VW, url: "https://privatleasing.volkswagen.se/tillval/passat_r-line_swe_edition_ehybrid", cfg: "volkswagen/passat_r-line_swe_edition_ehybrid", mer: {1500: 555, 2000: 925} }),
      B("Volkswagen", "Polo Life SWE Edition", "polo", "Bensin", 2995, 1000, 306900, { ...VW, url: "https://privatleasing.volkswagen.se/tillval/polo_life_swe_edition", cfg: "volkswagen/polo_life_swe_edition", mer: {1500: 290, 2000: 570} }),
      B("Volkswagen", "Taigo R-Line Edition", "taigo", "Bensin", 3295, 1000, 325900, { ...VW, url: "https://privatleasing.volkswagen.se/tillval/taigo_r-line_edition", cfg: "volkswagen/taigo_r-line_edition", mer: {1500: 285, 2000: 565} }),
      B("Volkswagen", "Tayron Life Edition", "tayron", "Bensin", 3995, 1000, 457900, { ...VW, url: "https://privatleasing.volkswagen.se/tillval/tayron_life_edition", cfg: "volkswagen/tayron_life_edition", mer: {1500: 410, 2000: 725} }),
      B("Volkswagen", "Tayron R-line SWE Edition", "tayron", "Bensin", 5295, 1000, 623400, { ...VW, url: "https://privatleasing.volkswagen.se/tillval/tayron_r-line_swe_edition", cfg: "volkswagen/tayron_r-line_swe_edition", mer: {1500: 595, 2000: 985} }),
      B("Volkswagen", "Tiguan Life Edition", "tiguan", "Bensin", 3795, 1000, 420200, { ...VW, url: "https://privatleasing.volkswagen.se/tillval/tiguan_life_edition", cfg: "volkswagen/tiguan_life_edition", mer: {1500: 380, 2000: 685} }),
      B("Volkswagen", "Tiguan R-Line SWE Edition eHybrid", "tiguan", "Laddhybrid", 4995, 1000, 595900, { ...VW, url: "https://privatleasing.volkswagen.se/tillval/tiguan_r-line_swe_edition_ehybrid_", cfg: "volkswagen/tiguan_r-line_swe_edition_ehybrid_", mer: {1500: 585, 2000: 970} }),
      // --- VWFS SLUT ---
      B("Kia", "Picanto 1.0 GDI AMT Action", "picanto", "Bensin", 3145, 1000, 208500, { ...KIA, mer: {1500: 107, 2000: 357}, url: KU("picanto") }),
      B("Kia", "Stonic 1.0 T-GDi Action", "stonic", "Bensin", 3295, 1000, 266900, { ...KIA, mer: {1500: 175, 2000: 520}, url: KU("stonic") }),
      B("Kia", "K4 Sportswagon 1.0 T-GDi Action (manuell)", "k4sw", "Bensin", 3595, 1000, 312000, { ...KIA, mer: {1500: 160, 2000: 399}, url: KU("k4") }),
      B("Kia", "Seltos 1.6 T-GDi Action", "seltos", "Bensin", 3795, 1000, 332600, { ...KIA, mer: {1500: 170, 2000: 421}, url: KU("seltos") }),
      B("Kia", "EV4 GT Line Long Range", "ev4", "El", 6195, 1000, 623400, { ...KIA, mer: {1500: 319, 2000: 798}, url: KU("ev4") }),
      B("Kia", "EV5 Long Range", "ev5", "El", 6495, 1000, 553900, { ...KIA, url: KU("ev5"), mer: {1500: 284, 2000: 567} }),
      B("Kia", "Sorento Plug-in Hybrid AWD Action", "sorento", "Laddhybrid", 7845, 1000, 619900, { ...KIA, mer: {1500: 317, 2000: 801}, url: KU("sorento-plug-in-hybrid") }),
      B("Kia", "Sportage Plug-in Hybrid AWD Advance", "sportage", "Laddhybrid", 4695, 1000, 508900, { ...HEDIN, url: HA + "228511/pc-nc-kia-sportage-2027" }),
      // --- Mercedes-Benz (märkets egna priser, 1 500 mil/år) ---
      B("Mercedes-Benz", "GLA 250+ electric Advanced Edition", null, "El", 5495, 1500, 559000, MB),
      B("Mercedes-Benz", "CLA 250+ electric Advanced Edition", "cla", "El", 5995, 1500, 599000, MB),
      B("Mercedes-Benz", "GLB 250+ electric Advanced Edition", "glb", "El", 6495, 1500, 619000, MB),
      B("Mercedes-Benz", "C 300 4MATIC electric Advanced Edition", null, "El", 6995, 1500, 649000, MB),
      B("Mercedes-Benz", "GLC 300 4MATIC electric Advanced Edition", "glc", "El", 7995, 1500, 719000, MB),
      // Teslas priser borttagna 22 dec 2026: gick inte att bekräfta och ser gamla ut. Lägg in igen när Erik läst av tesla.com.
      // --- Volvo, fler modeller ---
      B("Seat", "Ibiza Edition 1.0 MPI 80 hk", "ibiza", "Bensin", 2795, 1000, 229900, { forhojd: 10000, kalla: "Bilia", url: "https://www.bilia.se/bilar/seat/" }),
      B("BMW", "iX2 xDrive30 Active Edition", "ix2", "El", 6895, 1000, 569900, { typ: "Märket", start: 595, adm: 55, kalla: "BMW", url: "https://hitta.bmw.se/leasing/58a78c30-ae30-46d2-8bc8-89887262abdd/5977fbc3-ac12-42c0-a5bd-974161bea67c?offerType=0" }),
      B("Kia", "EV2 Standard Range", "ev2", "El", 3495, 1500, 324800, { ...HEDIN, url: HA + "226224/pc-nc-kia-ev2-2027" }),
      B("Kia", "EV3 Long Range", "ev3", "El", 4495, 1000, 508300, { typ: "Märket", start: 592, adm: 59, mer: {1500: 262, 2000: 655}, kalla: "Kia", url: "https://www.kia.com/se/nya-bilar/ev3/upptack/" }),
      B("Hyundai", "i20 1.0 T-GDi Essential (manuell)", "i20", "Bensin", 2395, 1000, 242900, { ...HEDIN, url: HA + "245702/pc-nc-hyundai-i20-2026", adm: 60 }),
      B("Hyundai", "Kona Hybrid Essential", "kona", "Hybrid", 3395, 1000, 375400, { ...HEDIN, url: HA + "246649/pc-nc-hyundai-kona-2026", adm: 60 }),
      B("Hyundai", "Tucson Plug-in Hybrid 2WD", "tucson", "Laddhybrid", 4075, 1000, 424900, { ...HEDIN, url: HA + "237738/pc-nc-hyundai-tucson-2027", adm: 60 }),
      B("Toyota", "Aygo X Hybrid", "aygox", "Hybrid", 2995, 1500, 238900, { ...TOYOTA, cfg: "toyota/ax" }),
      B("Toyota", "Yaris Hybrid", "yaris", "Hybrid", 2995, 1500, 254900, { ...TOYOTA, cfg: "toyota/ya" }),
      B("Toyota", "Yaris Cross Hybrid", "yariscross", "Hybrid", 3195, 1500, 294900, { ...TOYOTA, cfg: "toyota/yb" }),
      B("Toyota", "Corolla Touring Sports Hybrid", "corollats", "Hybrid", 3395, 1500, 334900, { ...TOYOTA, cfg: "toyota/corolla-ts" }),
      B("Toyota", "C-HR Hybrid", "chr", "Hybrid", 3595, 1500, 350900, { ...TOYOTA, cfg: "toyota/c-hr" }),
      B("Toyota", "RAV4 Hybrid AWD-i", "rav4", "Hybrid", 6295, 1500, 459900, { ...TOYOTA, cfg: "toyota/ra" }),
      B("Toyota", "bZ4X", "bz4x", "El", 5995, 1500, 479900, { ...TOYOTA, cfg: "toyota/de" }),
      B("Toyota", "C-HR+", null, "El", 5795, 1500, 519900, { ...TOYOTA, cfg: "toyota/cb" }),
      B("Toyota", "bZ4X Touring", "bz4xt", "El", 6295, 1500, 569900, { ...TOYOTA, cfg: "toyota/bz" }),
      B("Toyota", "Corolla Hybrid 5-dörrar", null, "Hybrid", 3995, 1500, 324900, { ...TOYOTA, cfg: "toyota/corolla-hb" }),
      B("Toyota", "Corolla Cross Hybrid", "corollacross", "Hybrid", 4595, 1500, 361900, { ...TOYOTA, cfg: "toyota/cx" }),
      B("Nissan", "Juke DIG-T DCT Acenta", "juke", "Bensin", 2995, 1000, 300600, { ...HEDIN, url: HA + "187699/pc-nc-nissan-juke-2025" }),
      B("Nissan", "Micra 40 kWh Engage", "micra", "El", 3995, 1000, 369000, { ...HEDIN, url: HA + "200410/pc-nc-nissan-micra-2026" }),
      B("Nissan", "Qashqai Acenta", "qashqai", "Bensin", 2995, 1000, 321750, { ...HEDIN, url: HA + "236359/pc-nc-nissan-qashqai-2026" }),
      B("Dacia", "Sandero Essential TCe 100", "sandero", "Bensin", 1990, 1000, 199900, { ...HEDIN, adm: 60, url: HA + "44281/pc-sc-dacia-sandero" }),
      B("Peugeot", "2008 Allure Hybrid", "p2008", "Hybrid", 2599, 1000, 349900, PEUGEOT),
      B("Peugeot", "3008 GT Hybrid", "p3008", "Hybrid", 3099, 1000, 354900, { ...PEUGEOT, mer: {1500: 200, 2000: 400} }),
      B("Peugeot", "5008 GT Hybrid", "p5008", "Hybrid", 3299, 1000, 394900, PEUGEOT),
      B("Peugeot", "e-2008 GT", "pe2008", "El", 3899, 1000, 369900, PEUGEOT),
      B("MG", "MG4 Urban", "mg4", "El", 2995, 1000, 307900, { ...HEDIN, adm: 60, url: HA + "234893/pc-nc-mg-4-ev-urban-2026", not: "15 000 kr att ladda för hos Hedin ingår" }),
    ];
    // Samma Hedin-lagerbil kan finnas både som handinlagt erbjudande och i nattens Hedin-block (samma adress, samma pris).
    // Då visas den bara en gång: nattens rad behålls (färskast, har ort); nypris och egen notering tas över från den handinlagda.
    {
      const nattlig = new Map(BILAR.filter(b => /^Hedin Automotive [^(]/.test(b.kalla) && b.url).map(b => [b.url, b]));
      for (let i = BILAR.length - 1; i >= 0; i--) {
        const b = BILAR[i], d = nattlig.get(b.url);
        if (!d || d === b || d.manad !== b.manad) continue;
        if (!d.nypris && b.nypris) d.nypris = b.nypris;
        if (b.not && !(d.not || "").includes(b.not)) d.not = (d.not ? d.not + ". " : "") + b.not;
        BILAR.splice(i, 1);
      }
    }

    // Utrustning som ingår i priset (utr), tillval med pris i kr/mån (tv) – från respektive erbjudandesida
    const UTRUSTNING = {
     "EX30 Cross Country P5 Long Range Plus": {
      "utr": [
       "Adaptiv farthållare",
       "Apple CarPlay",
       "Automatisk nödbromsning",
       "Backkamera",
       "DAB-radio",
       "Elbaklucka",
       "Laddkabel (typ 2)",
       "Premiumljudsystem",
       "Rattvärme",
       "Regnsensor",
       "Trådlös laddning",
       "2-zons klimatanläggning",
       "Uppvärmda framsäten",
       "ISOFIX"
      ]
     },
     "Picanto 1.0 GDI AMT Action": {
      "utr": [
       "8\" navigationssystem",
       "Apple CarPlay & Android Auto",
       "Bluetooth",
       "Backkamera",
       "Elfönsterhissar fram & bak",
       "Parkeringssensor bak",
       "Läderklädd ratt",
       "Skyltavläsning",
       "Farthållare",
       "Nyckelfritt dörrlås",
       "Rattvärme",
       "Metallic-/pärllack",
       "7 års nybilsgaranti",
       "7 års Kia Connect (app)",
       "7 års uppkopplad navigation (Kia Live)"
      ]
     },
     "Stonic 1.0 T-GDi Action": {
      "utr": [
       "12,3\" pekskärm med navigation, Apple CarPlay & Android Auto",
       "16\" aluminiumfälgar",
       "Autobroms med fotgängar- och cyklistskydd",
       "Backkamera",
       "Bluetooth med röststyrning",
       "LED-varselljus",
       "Parkeringssensorer fram och bak",
       "Läderklädd ratt",
       "Takreling",
       "Rattvärme",
       "Metallic-/pärllack",
       "7 års nybilsgaranti",
       "7 års Kia Connect (app)",
       "7 års uppkopplad navigation (Kia Live)"
      ]
     },
     "K4 Sportswagon 1.0 T-GDi Action (manuell)": {
      "utr": [
       "16\" aluminiumfälgar",
       "Rattvärme",
       "Metallic-/pärllack",
       "7 års nybilsgaranti",
       "7 års Kia Connect (app)",
       "7 års uppkopplad navigation (Kia Live)"
      ],
      "utrnot": "Kia har inte publicerat hela utrustningslistan för K4 Action"
     },
     "Seltos 1.6 T-GDi Action": {
      "utr": [
       "12,3\" pekskärm och 12,3\" digital instrumentering",
       "Apple CarPlay & Android Auto",
       "16\" aluminiumfälgar",
       "Backkamera",
       "Dödavinkelvarning",
       "LED-strålkastare",
       "Nyckelfritt system med startknapp",
       "Parkeringssensorer fram och bak",
       "Läderklädd ratt",
       "Rattvärme",
       "Metallic-/pärllack",
       "7 års nybilsgaranti",
       "7 års Kia Connect (app)",
       "7 års uppkopplad navigation (Kia Live)"
      ]
     },
     "Seltos Hybrid Action": {
      "utr": [
       "Samma Action-utrustning som Seltos 1.6 T-GDi Action",
       "Hybriddrivlina med DCT-växellåda",
       "Rattvärme",
       "Metallic-/pärllack",
       "7 års nybilsgaranti",
       "7 års Kia Connect (app)",
       "7 års uppkopplad navigation (Kia Live)"
      ]
     },
     "EV4 GT Line Long Range": {
      "utr": [
       "GT Line-design ute och inne",
       "Head-up display",
       "Harman Kardon ljudsystem",
       "Digital Key",
       "Ventilerade framstolar, Relaxation-säten",
       "Förarstol med minne",
       "Elmanövrerad passagerarstol",
       "Sollucka",
       "Rattvärme",
       "Metallic-/pärllack",
       "7 års nybilsgaranti",
       "7 års Kia Connect (app)",
       "7 års uppkopplad navigation (Kia Live)",
       "Värmepump"
      ]
     },
     "EV5 Long Range": {
      "utr": [
       "18\" aluminiumfälgar",
       "2 × 12,3\" skärmar med navigation och DAB",
       "Apple CarPlay & Android Auto",
       "Adaptiv farthållare med stop & go",
       "2-zons klimatanläggning",
       "Backkamera",
       "Dödavinkelassistans",
       "Nyckelfritt system",
       "Parkeringssensorer fram och bak",
       "Rattvärme",
       "Metallic-/pärllack",
       "7 års nybilsgaranti",
       "7 års Kia Connect (app)",
       "7 års uppkopplad navigation (Kia Live)",
       "Värmepump"
      ]
     },
     "Sorento Plug-in Hybrid AWD Action": {
      "utr": [
       "19\" aluminiumfälgar",
       "Adaptiv farthållare med stop & go",
       "2-zons klimatanläggning",
       "LED-strålkastare",
       "12,3\" pekskärm med navigation, DAB och backkamera",
       "Nyckelfritt system",
       "Parkeringssensorer fram och bak",
       "Filhållnings- och filkörningsassistans",
       "Rattvärme",
       "Metallic-/pärllack",
       "7 års nybilsgaranti",
       "7 års Kia Connect (app)",
       "7 års uppkopplad navigation (Kia Live)"
      ]
     },
     "Sportage Plug-in Hybrid AWD Advance": {
      "utr": [
       "Adaptiv farthållare",
       "Apple CarPlay & Android Auto",
       "Autobroms",
       "Backkamera",
       "Digital instrumentering",
       "Dödavinkelvarning",
       "Eluppvärmda framstolar och ytterplatser bak",
       "Filhållnings- och filföljningsassistans",
       "LED-strålkastare",
       "Nyckelfritt system",
       "Parkeringssensorer fram och bak",
       "Navigation på pekskärm",
       "Rattvärme",
       "Trådlös mobilladdning",
       "Metalliclack"
      ]
     },
     "E 300 e Sedan": {
      "utr": [
       "14,4\" MBUX-medieskärm",
       "Digital instrumentpanel",
       "Trådlös mobilladdning",
       "MULTIBEAM LED-strålkastare",
       "Mörktonade rutor bak",
       "Aktiv kurshållningsassistent",
       "Aktiv bromsassistent",
       "Dödvinkelassistent",
       "Vägmärkesassistent"
      ]
     },
     "XC60 T6 Plus": {
      "utr": [
       "Dragkrok",
       "Vinterdäck",
       "Laddhybrid 350 hk, fyrhjulsdrift, ca 80 km elräckvidd",
       "Automatlåda"
      ]
     },
     "Formentor eTSI 150 DSG": {
      "utr": [
       "Adaptiv farthållare",
       "LED-strålkastare",
       "Front Assist",
       "Full Link (Apple CarPlay & Android Auto)",
       "12,9\" pekskärm",
       "Helljusassistent",
       "Parkeringssensorer fram och bak",
       "Rattvärme",
       "CUPRA Care (service)"
      ],
      "tv": [
       {
        "n": "Metalliclack",
        "p": 300
       }
      ]
     },
     "Ibiza Edition 1.0 MPI 80 hk": {
      "utr": [
       "Full LED-strålkastare",
       "Uppgraderad interiör",
       "Multifunktionsratt",
       "SEAT Connect",
       "Parkeringssensorer bak",
       "Serviceavtal 3 år/3 000 mil",
       "Fri assistans i 3 år"
      ],
      "tv": [
       {
        "n": "SEAT Full Link (Apple CarPlay & Android Auto)",
        "p": 53
       }
      ]
     },
     "A3 Sportback 35 TFSI S tronic Proline": {
      "utr": [
       "3-zons automatisk klimatanläggning",
       "Audi virtual cockpit",
       "Audi smartphone interface",
       "Parkeringssensorer fram och bak med parkeringsassistent",
       "Backkamera",
       "Vägmärkesidentifiering",
       "Eluppvärmda och elinställbara ytterbackspeglar",
       "Audi connect (10 år)"
      ],
      "tv": [
       {
        "n": "Audi Serviceavtal",
        "p": 100
       }
      ]
     },
     "120": {
      "utr": [
       "17\" lättmetallfälgar",
       "Automatisk luftkonditionering",
       "Driving Assistant",
       "Parking Assistant",
       "Stolsvärme fram",
       "DAB-radio",
       "Steptronic-växellåda med dubbelkoppling",
       "Larm",
       "BMW Service Inclusive 5 år"
      ]
     },
     "EV2 Standard Range": {
      "utr": [
       "16\" aluminiumfälgar",
       "2 × 12,3\" skärmar",
       "11 kW 3-fasladdare och laddkabel",
       "Värmepump och batterivärmare",
       "Adaptiv farthållare med stop & go",
       "2-zons klimatanläggning",
       "Apple CarPlay & Android Auto",
       "Backkamera",
       "Dödavinkelvarning",
       "Eluppvärmda framstolar och ratt",
       "Nyckelfritt system",
       "Parkeringssensorer fram och bak",
       "Takreling"
      ]
     },
     "EV3 Long Range": {
      "utr": [
       "2 × 12,3\" skärmar med navigation",
       "Trådlös Apple CarPlay & Android Auto",
       "Digital Key",
       "Takreling",
       "Trådlös mobilladdare",
       "Nyckelfritt system",
       "Parkeringssensorer fram och bak",
       "Rattvärme",
       "Metallic-/pärllack",
       "7 års nybilsgaranti",
       "7 års Kia Connect (app)",
       "7 års uppkopplad navigation (Kia Live)",
       "Värmepump"
      ]
     },
     "i20 1.0 T-GDi Essential (manuell)": {
      "utr": [
       "16\" aluminiumfälgar",
       "Automatisk klimatanläggning",
       "Backkamera",
       "Eluppvärmd ratt",
       "Farthållare",
       "Filhållningsassistans",
       "Skyltavläsning",
       "Pekskärm med navigation",
       "Parkeringssensorer bak",
       "Regnsensor",
       "ISOFIX",
       "Förberedd för dragkrok"
      ]
     },
     "Bayon 1.0 T-GDi Essential (manuell)": {
      "utr": [],
      "utrnot": "Hedin listar bara färgen (Atlas white). Essential är samma utrustningsnivå som i20 Essential"
     },
     "Kona Hybrid Essential": {
      "utr": [],
      "utrnot": "Hedin har inte publicerat utrustningslistan för just den här bilen"
     },
     "Tucson Hybrid 4WD Essential": {
      "utr": [
       "17\" aluminiumfälgar",
       "LED-strålkastare",
       "12,3\" pekskärm med navigation och Bluelink",
       "12,3\" digital instrumentering",
       "Adaptiv farthållare med stop & go",
       "3-zons klimatanläggning",
       "Backkamera",
       "Parkeringssensorer fram och bak",
       "Dödavinkelvarnare med varning för korsande trafik",
       "Trådlös mobilladdare",
       "Smart Key",
       "Eluppvärmda framsäten och ratt",
       "Delläderklädsel",
       "Takrails",
       "Förberedd för dragkrok"
      ]
     },
     "Tucson Plug-in Hybrid 2WD": {
      "utr": [
       "2-zons klimatanläggning",
       "Adaptiv farthållare",
       "Apple CarPlay & Android Auto",
       "Navigation",
       "Backkamera",
       "Parkeringssensorer fram och bak",
       "Körfilsassistans",
       "Skyltigenkänning",
       "Rattvärme",
       "Sätesvärme fram",
       "Trådlös mobilladdare",
       "230 V-uttag",
       "Lättmetallfälgar"
      ]
     },
     "Juke DIG-T DCT Acenta": {
      "utr": [
       "Apple CarPlay & Android Auto",
       "Autobroms",
       "Avåkningsvarnare",
       "Backkamera",
       "Farthållare",
       "Elinfällbara sidospeglar",
       "Regn- och ljussensor",
       "Röststyrning",
       "Sätesvärme fram",
       "Skyltigenkänning",
       "Lättmetallfälgar"
      ]
     },
     "Micra 40 kWh Engage": {
      "utr": [
       "5 års nybilsgaranti",
       "10\" mittskärm och 7\" förardisplay",
       "Apple CarPlay & Android Auto",
       "11 kW AC- och 80 kW DC-laddning, laddkabel",
       "Värmepump",
       "V2L-adapter",
       "LED-strålkastare",
       "Klimatanläggning",
       "Aktiv filbytesvarnare",
       "Helljusassistans",
       "Parkeringssensorer bak",
       "Regnsensor",
       "18\" fälgar"
      ]
     },
     "Qashqai Acenta": {
      "utr": [
       "2-zons klimatanläggning",
       "Apple CarPlay & Android Auto",
       "Navigation på pekskärm",
       "Autobroms och kollisionsvarning",
       "Backkamera",
       "Döda vinkel-varning",
       "Farthållare med köassistans",
       "Helljusassistans",
       "Nyckelfritt lås och start",
       "LED-strålkastare",
       "Eluppvärmd vindruta",
       "Rattvärme och sätesvärme fram",
       "Lättmetallfälgar",
       "Gummimattor"
      ]
     },
     "5 E-Tech Evolution EV40": {
      "utr": [
       "40 kWh batteri, 120 hk, 312 km räckvidd",
       "11 kW AC- och 80 kW DC-laddning",
       "Värmepump",
       "V2L (bilen som powerbank)",
       "10,1\" huvudskärm och 7\" förardisplay",
       "Apple CarPlay & Android Auto",
       "Autobroms",
       "Automatisk AC",
       "Farthållare",
       "Parkeringssensor bak",
       "18\" stålfälgar med hjulsida"
      ]
     },
     "Sandero Essential TCe 100": {
      "utr": [],
      "utrnot": "Hedin har inte publicerat utrustningslistan för Essential"
     },
     "2008 Allure Hybrid": {
      "utr": [
       "10\" pekskärm",
       "Trådlös Apple CarPlay",
       "Adaptiv farthållare",
       "Automatisk klimatanläggning",
       "Backkamera",
       "Parkeringssensorer fram och bak",
       "Läderratt",
       "Höjdjusterbart passagerarsäte",
       "17\" aluminiumfälgar"
      ],
      "tv": [
       {
        "n": "Utrustningsnivå GT (Alcantara, massagestol, Full-LED, kamera fram och bak, nyckelfritt)",
        "p": 100
       }
      ]
     },
     "3008 GT Hybrid": {
      "utr": [
       "21\" Panorama i-Cockpit",
       "Motoriserad baklucka med handsfree",
       "Pixel LED-strålkastare",
       "Parkeringssensorer fram och bak",
       "Adaptiv farthållare"
      ],
      "tv": [
       {
        "n": "Utrustningsnivå GT Ultimate",
        "p": 500
       }
      ]
     },
     "5008 GT Hybrid": {
      "utr": [
       "21\" Panorama i-Cockpit",
       "Motoriserad baklucka med handsfree",
       "Pixel LED-strålkastare",
       "Parkeringssensorer fram och bak",
       "Adaptiv farthållare"
      ],
      "tv": [
       {
        "n": "Utrustningsnivå GT Ultimate",
        "p": 500
       }
      ]
     },
     "e-2008 GT": {
      "utr": [
       "Alcantara/halvläderklädsel",
       "Elinställbar förarstol med massage",
       "Full-LED-strålkastare",
       "Parkeringskamera fram och bak",
       "Nyckelfritt lås och start"
      ]
     },
     "MG4 Urban": {
      "utr": [
       "325 km räckvidd (WLTP)",
       "Snabbladdning 82 kW",
       "16\" lättmetallfälgar",
       "8\" pekskärm och 7\" förardisplay",
       "Trådlös Apple CarPlay & Android Auto",
       "Adaptiv farthållare",
       "Backkamera",
       "Dödvinkelvarnare",
       "Filhållningsassistans",
       "Keyless",
       "LED-strålkastare",
       "Navigation",
       "Rattvärme och uppvärmda framstolar"
      ]
     },
     "Seal 6 DM-i Touring Comfort": {
      "utr": [
       "360° kamera",
       "2-zons klimatanläggning",
       "Adaptiv farthållare",
       "Apple CarPlay & Android Auto",
       "Navigation",
       "Elektrisk baklucka",
       "Elstolar fram med värme och ventilation",
       "Helskinnsklädsel",
       "Panoramaglastak",
       "Parkeringssensorer fram och bak",
       "Rattvärme",
       "Trådlös mobilladdare",
       "Nyckelfritt lås och start"
      ]
     }
    };
    BILAR.forEach(b => Object.assign(b, UTRUSTNING[b.modell] || {}));


    /* ---------------------------------------------------------------
       FOTON – alla från Wikimedia Commons. Licensen kräver att vi anger
       fotograf, licens och att bilden är ändrad (beskuren och förminskad).
       Det görs under varje bild. "lic" säger vilken licens fotot har.
       ---------------------------------------------------------------- */
    const LICENSER = {
      "CC BY-SA 4.0":    "https://creativecommons.org/licenses/by-sa/4.0/deed.sv",
      "CC BY-SA 3.0 de": "https://creativecommons.org/licenses/by-sa/3.0/de/deed.sv",
      "CC BY 3.0":       "https://creativecommons.org/licenses/by/3.0/deed.sv",
      "CC BY 2.0":       "https://creativecommons.org/licenses/by/2.0/deed.sv",
      "CC BY 4.0":       "https://creativecommons.org/licenses/by/4.0/deed.sv",
      "CC0":             "https://creativecommons.org/publicdomain/zero/1.0/deed.sv"
    };
    const C = "https://commons.wikimedia.org/wiki/File:";
    const M = "Alexander Migl", A = "Alexander-93";
    const FOTON = {
      eoutback: { av: "Alexander Migl", lic: "CC BY-SA 4.0", fil: "Subaru_E-Outback_IMG_8893.jpg" },
      outback: { av: "Alexander Migl", lic: "CC BY-SA 4.0", fil: "Subaru_Outback_%28BT%29_DSC_8814.jpg" },
      corolla: { av: "Alexander-93", lic: "CC BY-SA 4.0", fil: "2023_Toyota_Corolla_Hybrid_%28E210%29_hatchback_IMG_9884.jpg" },
      arona: { av: "Alexander Migl", lic: "CC BY-SA 4.0", fil: "SEAT_Arona_Sindelfingen_2020_IMG_2429.jpg" },
      b05: { av: "Alexander Migl", lic: "CC BY-SA 4.0", fil: "Leapmotor_B05_IMG_8277.jpg" },
      c10: { av: "Alexander Migl", lic: "CC BY-SA 4.0", fil: "Leapmotor_C10_Leonberg_2026_IMG_8600.jpg" },
      ioniq3: { av: "Alexander Migl", lic: "CC BY-SA 4.0", fil: "Hyundai_Ioniq_3_Auto_Zuerich_2026_IMG_8549.jpg" },
      ioniq5: { av: "Alexander-93", lic: "CC BY-SA 4.0", fil: "Hyundai_Ioniq_5_1X7A7085.jpg" },
      leaf: { av: "Alexander Migl", lic: "CC BY-SA 4.0", fil: "Nissan_Leaf_%28ZE2%29_autoMOBIL_T%C3%BCbingen_2025_DSC_2751.jpg" },
      kuga: { av: "Alexander-93", lic: "CC BY-SA 4.0", fil: "2024_Ford_Kuga_%28third_generation%29_IMG_9853.jpg" },
      r4: { av: "Alexander Migl", lic: "CC BY-SA 4.0", fil: "Renault_4_E-Tech_Electric_IMG_3537.jpg" },
      mg4urban: { av: "Ssu", lic: "CC BY-SA 4.0", fil: "MG4_Urban%2C_2026_%28front%29.jpg" },
      xtrail: { av: "Alexander Migl", lic: "CC BY-SA 4.0", fil: "Nissan_X-Trail_e-Power_DSC_7092.jpg" },
      zafira: { av: "Alexander-93", lic: "CC BY-SA 4.0", fil: "Opel_Zafira_Life_%28Facelift%29_IMG_9905.jpg" },
      mgs6: { av: "Alexander Migl", lic: "CC BY-SA 4.0", fil: "MG_S6_EV_IMG_8377.jpg" },
      c4: { av: "Alexander Migl", lic: "CC BY-SA 4.0", fil: "2025_Citro%C3%ABn_C4_DSC_9296.jpg" },
      ec3: { av: "Alexander Migl", lic: "CC BY-SA 4.0", fil: "Citroen_%C3%AB-C3_IMG_4539.jpg" },
      clio: { av: "Alexander Migl", lic: "CC BY-SA 4.0", fil: "Renault_Clio_VI_IMG_4563.jpg" },
      ds7: { av: "Alexander-93", lic: "CC BY-SA 4.0", fil: "DS_7_%282022%29_IMG_9962.jpg" },
      sealu: { av: "Alexander Migl", lic: "CC BY-SA 4.0", fil: "BYD_Seal_U_EV_DSC_8762.jpg" },
      a2etron: { av: "Alexander Migl", lic: "CC BY-SA 4.0", fil: "Audi_A2_e-tron_Auto_Zuerich_2026_IMG_8601.jpg" },
      cooper: { av: "Alexander-93", lic: "CC BY-SA 4.0", fil: "Mini_Hatch_%28F66%29_IMG_8765.jpg" },
      seal6t: { av: "Alexander Migl", lic: "CC BY-SA 4.0", fil: "BYD_Seal_6_DM-i_Touring_IAA_2025_DSC_2119.jpg" },
      a6etron: { av: "Alexander Migl", lic: "CC BY-SA 4.0", fil: "Audi_A6_e-tron_DSC_2836.jpg" },
      q5: { av: "Alexander Migl", lic: "CC BY-SA 4.0", fil: "Audi_Q5_GU_DSC_8460.jpg" },
      q8: { av: "Alexander Migl", lic: "CC BY-SA 4.0", fil: "Audi_Q8_Facelift_IMG_3287.jpg" },
      jogger: { av: "Alexander Migl", lic: "CC BY-SA 4.0", fil: "2023_Dacia_Jogger_DSC_7203.jpg" },
      ariya: { av: "Alexander Migl", lic: "CC BY-SA 4.0", fil: "Nissan_Ariya_IMG_8787.jpg" },
      rafale: { av: "Alexander Migl", lic: "CC BY-SA 4.0", fil: "Renault_Rafale_DSC_7941.jpg" },
      a6: { av: "Alexander-93", lic: "CC BY-SA 4.0", fil: "Audi_A6_C9_IAA_2025_DSC_1920.jpg" },
      octavia: { av: "Alexander Migl", lic: "CC BY-SA 4.0", fil: "%C5%A0koda_Octavia_IV_Combi_Facelift_DSC_2692.jpg" },
      tcross: { av: "M 93", lic: "CC BY-SA 3.0 de", fil: "VW_T-Cross_Style_%28Facelift%29_%E2%80%93_f_22022025.jpg" },
      mache: { av: "Alexander Migl", lic: "CC BY-SA 4.0", fil: "Ford_Mustang_Mach-E_X_DSC_9357.jpg" },
      niro: { av: "Alexander-93", lic: "CC BY-SA 4.0", fil: "Kia_Niro_%28SG2%29_HEV_IMG_8251.jpg" },
      captur: { av: "Alexander-93", lic: "CC BY-SA 4.0", fil: "2024_Renault_Captur_II_IMG_9974.jpg" },
      a6allroad: { av: "Alexander Migl", lic: "CC BY-SA 4.0", fil: "Audi_A6_Allroad_Quattro_C8_1X7A0301.jpg" },
      x1: { av: "Alexander Migl", lic: "CC BY-SA 4.0", fil: "BMW_U11_X1_M35i_DSC_9809.jpg" },
      cklass: { av: "Alexander Migl", lic: "CC BY-SA 4.0", fil: "Mercedes-Benz_S206_1X7A6423.jpg" },
      corsa: { av: "M 93", lic: "CC BY-SA 3.0 de", fil: "Opel_Corsa_Electric_Edition_%28F%2C_Facelift%29_%E2%80%93_f_05072025.jpg" },
      l03: { av: "Poprace", lic: "CC0", fil: "XPeng_L03_MY2026_IMG01.jpg" },
      ix3: { av: "Alexander Migl", lic: "CC BY-SA 4.0", fil: "BMW_iX3_NA5_IMG_5333.jpg" },
      pumagene: { av: "Alexander Migl", lic: "CC BY-SA 4.0", fil: "Ford_Puma_Gen-E_DSC_8995.jpg" },
      hrv: { av: "Alexander Migl", lic: "CC BY-SA 4.0", fil: "2025_Honda_HR-V_Hybrid_DSC_7908.jpg" },
      q3: { av: "Alexander-93", lic: "CC BY-SA 4.0", fil: "Audi_Q3_FJ_IAA_2025_DSC_2505.jpg" },
      x3: { av: "Alexander Migl", lic: "CC BY-SA 4.0", fil: "BMW_G45_X3_M50_DSC_8509.jpg" },
      puma: { av: "Alexander-93", lic: "CC BY-SA 4.0", fil: "Ford_Puma_%282024%29_IMG_9871.jpg" },
      countryman: { av: "Alexander-93", lic: "CC BY-SA 4.0", fil: "Mini_Countryman_%28U25%29_IMG_9537.jpg" },
      cle: { av: "M 93", lic: "CC BY-SA 3.0 de", fil: "Mercedes-Benz_CLE_200_Coup%C3%A9_AMG_Line_%28C_236%29_%E2%80%93_f_21012024.jpg" },
      p208: { av: "M 93", lic: "CC BY-SA 3.0 de", fil: "Peugeot_208_PureTech_100_Allure_%28II%2C_Facelift%29_%E2%80%93_f_04092025.jpg" },
      swift: { av: "Alexander Migl", lic: "CC BY-SA 4.0", fil: "Suzuki_Swift_%282024%29_hybrid_DSC_7922.jpg" },
      vitara: { av: "M 93", lic: "CC BY-SA 3.0 de", fil: "Suzuki_Vitara_Turbo_%28IV%2C_Facelift%29_%E2%80%93_f_02012026.jpg" },
      bigster: { av: "Alexander Migl", lic: "CC BY-SA 4.0", fil: "Dacia_Bigster_DSC_8686.jpg" },
      zrv: { av: "Alexander-93", lic: "CC BY-SA 4.0", fil: "Honda_ZR-V_e-HEV_1X7A1679.jpg" },
      ev6: { av: "M 93", lic: "CC BY-SA 3.0 de", fil: "Kia_EV6_GT-line_%28Facelift%29_%E2%80%93_f_27072025.jpg" },
      bmw5: { av: "Alexander-93", lic: "CC BY-SA 4.0", fil: "BMW_G60_520i_1X7A2443.jpg" },
      ix: { av: "Alexander Migl", lic: "CC BY-SA 4.0", fil: "2025_BMW_iX_DSC_2685.jpg" },
      seal: { av: "Alexander Migl", lic: "CC BY-SA 4.0", fil: "BYD_Seal_DSC_8548.jpg" },
      dfsk500: { av: "Alexander-93", lic: "CC BY-SA 4.0", fil: "DFSK_Fengon_500_IMG_8162.jpg" },
      dfske5: { av: "Alexander Migl", lic: "CC BY-SA 4.0", fil: "DFSK_E5_PHEV_DSC_8406.jpg" },
      jazz: { av: "Alexander Migl", lic: "CC BY-SA 4.0", fil: "2023_Honda_Jazz_Crosstar_%284th_generation%29_hybrid_IMG_4612.jpg" },
      lynk01: { av: "Alexander-93", lic: "CC BY-SA 4.0", fil: "2024_Lynk_%26_Co_01_IAA_2025_DSC_2314.jpg" },
      lynk08: { av: "JustAnotherCarDesigner", lic: "CC0", fil: "Lynk_%26_Co_08_006.jpg" },
      mazda2: { av: "Calreyn88", lic: "CC BY-SA 4.0", fil: "2022_Mazda_2_Hybrid_Agile_CVT.jpg" },
      cx30: { av: "OWS Photography", lic: "CC BY 4.0", fil: "Mazda_CX-30_Washington_DC_Metro_Area%2C_USA.jpg" },
      cx60: { av: "Alexander Migl", lic: "CC BY-SA 4.0", fil: "Mazda_CX-60_XD_DSC_7920.jpg" },
      eqe: { av: "Alexander-93", lic: "CC BY-SA 4.0", fil: "Mercedes-Benz_V295_500_1X7A6809.jpg" },
      gls: { av: "M 93", lic: "CC BY-SA 3.0 de", fil: "Mercedes-Benz_GLS_580_4MATIC_AMG_Line_%28X_167%29_%E2%80%93_f_01062025.jpg" },
      astra: { av: "Alexander Migl", lic: "CC BY-SA 4.0", fil: "Opel_Astra_L_1X7A6738.jpg" },
      forester: { av: "Alexander Migl", lic: "CC BY-SA 4.0", fil: "Subaru_Forester_%28SL%29_e-BOXER_DSC_8811.jpg" },
      uncharted: { av: "Alexander Migl", lic: "CC BY-SA 4.0", fil: "Subaru_Uncharted_Auto_Zuerich_2025_DSC_3071.jpg" },
      evitara: { av: "TTTNIS", lic: "CC0", fil: "Suzuki_e_Vitara_Z_4WD.jpg" },
      es90: { av: "Alexander-93", lic: "CC BY-SA 4.0", fil: "Volvo_ES90_IAA_2025_DSC_1357.jpg" },
      g6: { av: "Alexander-93", lic: "CC BY-SA 4.0", fil: "XPeng_G6_%282025%29_IAA_2025_DSC_2057.jpg" },
      frontera: { av: "Alexander-93", lic: "CC BY-SA 4.0", fil: "Opel_Frontera_C_Electric_Auto_Zuerich_2024_DSC_6234.jpg" },
      grandland: { av: "Alexander-93", lic: "CC BY-SA 4.0", fil: "Opel_Grandland_B_Electric_DSC_6030.jpg" },
      k4: { av: "Oleg Yunakov", lic: "CC BY-SA 4.0", fil: "2026_Kia_K4_Hatchback_-_02.jpg" },
      c5aircross: { av: "Alexander Migl", lic: "CC BY-SA 4.0", fil: "Citro%C3%ABn_%C3%AB-C5_Aircross_Auto_Zuerich_2025_DSC_2991.jpg" },
      outlander: { av: "TTTNIS", lic: "CC0", fil: "2024_Mitsubishi_Outlander_PHEV_P_Executive_Package.jpg" },
      santafe: { av: "Alexander Migl", lic: "CC BY-SA 4.0", fil: "2024_Hyundai_Santa_Fe_%28MX5%29_IMG_5295.jpg" },
      c3aircross: { av: "Alexander-93", lic: "CC BY-SA 4.0", fil: "Citro%C3%ABn_C3_Aircross_%282024%29_DSC_0591.jpg" },
      scenic: { av: "M 93", lic: "CC BY-SA 3.0 de", fil: "Renault_Sc%C3%A9nic_E-Tech_Electric_220_Long_Range_Techno_%E2%80%93_f_30062024.jpg" },
      ioniq9: { av: "Alexander Migl", lic: "CC BY-SA 4.0", fil: "Hyundai_Ioniq_9_IMG_5950.jpg" },
      explorer: { av: "Alexander-93", lic: "CC BY-SA 4.0", fil: "Ford_Explorer_EV_Auto_Zuerich_2024_DSC_6362.jpg" },
      mokka: { av: "M 93", lic: "CC BY-SA 3.0 de", fil: "Opel_Mokka_Electric_Edition_%28B%2C_Facelift%29_%E2%80%93_f_12102025.jpg" },
      b10: { av: "Alexander-93", lic: "CC BY-SA 4.0", fil: "Leapmotor_B10_IAA_2025_DSC_2067.jpg" },
      t03: { av: "Alexander Migl (retuscherad av NearEMPTiness)", lic: "CC BY-SA 4.0", fil: "Leapmotor_T03_DSC_9337_%28retouched%29.jpg" },
      mgs5: { av: "Alexander Migl", lic: "CC BY-SA 4.0", fil: "MGS5_EV_DSC_2698.jpg" },
      capri: { av: "Alexander-93", lic: "CC BY-SA 4.0", fil: "Ford_Capri_%282024%29_Auto_Zuerich_2024_DSC_6382.jpg" },
      aceman: { av: "Alexander Migl", lic: "CC BY-SA 4.0", fil: "Mini_Aceman_JCW_Trim_DSC_7951.jpg" },
      duster: { av: "Alexander-93", lic: "CC BY-SA 4.0", fil: "Dacia_Duster_III_IMG_8961.jpg" },
      ix1: { av: "M 93", lic: "CC BY-SA 3.0 de", fil: "BMW_iX1_xDrive30_%28U11%29_%E2%80%93_f_05052024.jpg" },
      gla: { av: "Dinkun Chen", lic: "CC BY-SA 4.0", fil: "MERCEDES-BENZ_GLA_%28H247%29_China_%286%29.jpg" },
      p408: { av: "Alexander-93", lic: "CC BY-SA 4.0", fil: "Peugeot_408_%28crossover%29_1X7A7195.jpg" },
      a3:         { av: "M 93", lic: "CC BY-SA 3.0 de", fil: "Audi_A3_Sportback_(8Y,_Facelift)_%E2%80%93_f_03102025.jpg" },
      aygox:      { av: M, fil: "Toyota_Aygo_X_Hybrid_IMG_5984.jpg" },
      bayon:      { av: "M 93", lic: "CC BY-SA 3.0 de", fil: "Hyundai_Bayon_1.0_T-GDI_Prime_(Facelift)_%E2%80%93_f_07072024.jpg" },
      bmw120:     { av: A, fil: "BMW_120_(F70)_IMG_1166.jpg" },
      born:       { av: A, fil: "Cupra_Born_1X7A6953.jpg" },
      bz4x:       { av: M, fil: "2026_Toyota_bZ4X_IMG_8455.jpg" },
      chr:        { av: A, fil: "Toyota_C-HR_hybrid_II_GR_Sport_IMG_8881.jpg" },
      corollats:  { av: A, fil: "2024_Toyota_Corolla_Touring_Sports_Hybrid_(E210)_IMG_9888.jpg" },
      cupraleon:  { av: "M 93", lic: "CC BY-SA 3.0 de", fil: "Cupra_Leon_Sportstourer_VZ_2.0_TSI_4Drive_(Facelift)_%E2%80%93_f_19072025.jpg" },
      elroq:      { av: "M 93", lic: "CC BY-SA 3.0 de", fil: "Skoda_Elroq_85_%E2%80%93_f_09022025.jpg" },
      ev2:        { av: "Alexander Migl", lic: "CC BY-SA 4.0", fil: "Kia_EV2_Ditzingen_Mobil_2026_IMG_5552.jpg" },
      ev3:        { av: M, fil: "Kia_EV3_DSC_9146.jpg" },
      ex30:       { av: "Alexander-93", lic: "CC BY-SA 4.0", fil: "Volvo_EX30_1X7A2476.jpg" },
      ex30cc:     { av: "Chanokchon", fil: "2025_Volvo_EX30_Cross_Country_Ultra_Twin_Motor_Performance.jpg" },
      ex40:       { av: A, fil: "Volvo_XC40_Recharge_Facelift_IMG_8130.jpg" },
      formentor:  { av: "M 93", lic: "CC BY-SA 3.0 de", fil: "Cupra_Formentor_(Facelift)_%E2%80%93_f_01012025.jpg" },
      i20:        { av: A, fil: "Hyundai_i20_(BC3)_Facelift_IMG_8594.jpg" },
      ibiza:      { av: A, fil: "Seat_Ibiza_6F_Facelift_IMG_0117.jpg" },
      id3:        { av: M, fil: "Volkswagen_ID.3_Neo_IMG_7255.jpg" },
      id4:        { av: "Dennis Elzinga", lic: "CC BY 2.0", fil: "2020_Volkswagen_ID.4_Pro_(Netherlands)_front_view.jpg" },
      ix2:        { av: A, fil: "BMW_U10_1X7A2456.jpg" },
      juke:       { av: A, fil: "2024_Nissan_Juke_(F16)_IMG_2179.jpg" },
      karoq:      { av: M, fil: "Skoda_Karoq_Facelift_1X7A0318.jpg" },
      kodiaq:     { av: A, fil: "%C5%A0koda_Kodiaq_II_IMG_9433.jpg" },
      kona:       { av: "Damian B Oh", fil: "Hyundai_Kona_Hybrid_SX2_HEV_Abyss_Black_Pearl_Test_Vehicle_(1).jpg" },
      mazda6e:    { av: "Matti Blume", fil: "Mazda_6e,_Auto_2025,_Zurich_(20251029-P1073933).jpg" },
      mg4:        { av: "Captainmorlypogi1959", fil: "Morris_Garages_MG4_Urban_EV_2026_(1).jpg" },
      micra:      { av: M, fil: "Nissan_Micra_EV_IMG_4967.jpg" },
      octaviac:   { av: M, fil: "%C5%A0koda_Octavia_IV_Combi_RS_Facelift_DSC_7073.jpg" },
      p2008:      { av: A, fil: "Peugeot_2008_B_Facelift_IMG_1185.jpg" },
      p3008:      { av: A, fil: "Peugeot_3008_C_IMG_9387.jpg" },
      p5008:      { av: A, fil: "Peugeot_5008_C_Leonberg_2024_IMG_0827.jpg" },
      pe2008:     { av: A, fil: "Peugeot_e-2008_Facelift_Auto_Zuerich_2023_1X7A1206.jpg" },
      pol4:       { av: M, fil: "Polestar_4_DSC_8232_(cropped).jpg" },
      qashqai:    { av: "LuvsMG481", fil: "2025_Nissan_Qashqai_ST-L_facelift_front.jpg" },
      r5:         { av: M, fil: "Renault_5_E-Tech_Electric_DSC_7281.jpg" },
      rav4:       { av: M, fil: "Toyota_RAV4_Core_Hybrid_IMG_7545.jpg" },
      raval:      { av: M, fil: "Cupra_Raval_VZ_IMG_8811.jpg" },
      sandero:    { av: M, fil: "2023_Dacia_Sandero_III_1X7A6192.jpg" },
      seal6:      { av: A, fil: "BYD_Seal_6_DM-i_Touring_IAA_2025_DSC_2250.jpg" },
      superb:     { av: A, fil: "%C5%A0koda_Superb_IV_Combi_Automesse_Ludwigsburg_2024_IMG_1400.jpg" },
      tucson:     { av: "M 93", lic: "CC BY-SA 3.0 de", fil: "Hyundai_Tucson_1.6_T-GDI_PHEV_Trend_(IV,_Facelift)_%E2%80%93_f_15022025.jpg" },
      yaris:      { av: "M 93", lic: "CC BY-SA 3.0 de", fil: "Toyota_Yaris_Hybrid_Teamplayer_(IV,_Facelift)_%E2%80%93_f_12042026.jpg" },
      yariscross: { av: A, fil: "Toyota_Yaris_Cross_Hybrid_(XP210)_1X7A1846.jpg" },
      cla:        { av: "M 93", lic: "CC BY-SA 3.0 de", fil: "Mercedes-Benz_CLA_220_4MATIC_AMG_Line_(C_178)_%E2%80%93_f_11052026.jpg" },
      clasb:      { av: "M 93", lic: "CC BY-SA 3.0 de", fil: "Mercedes-Benz_CLA_220_Shooting_Brake_AMG_Line_Plus_(X_178)_%E2%80%93_f_30082026.jpg" },
      a3sedan:    { av: "Charles from Port Chester, New York", lic: "CC BY 2.0", fil: "Audi_A3_Limousine_35_TFSI_(2021)_(53334772786).jpg" },
      a5:         { av: "Alexander Migl", lic: "CC BY-SA 4.0", fil: "Audi_A5_B10_DSC_7306.jpg" },
      a5avant:    { av: "M 93", lic: "CC BY-SA 3.0 de", fil: "Audi_A5_Avant_Advanced_(B10)_%E2%80%93_f_18042026.jpg" },
      q4:         { av: "Calreyn88", fil: "2024_Audi_Q4_e-tron_Vorsprung_45.jpg" },
      q6:         { av: M, fil: "Audi_Q6_e-tron_DSC_2908.jpg" },
      tavascan:   { av: A, fil: "Cupra_Tavascan_Auto_Zuerich_2023_1X7A0992.jpg" },
      terramar:   { av: "M 93", lic: "CC BY-SA 3.0 de", fil: "Cupra_Terramar_1.5_eTSI_%E2%80%93_f_25012026.jpg" },
      leon:       { av: A, fil: "Cupra_Leon_Mk4_Facelift_Leonberg_2024_IMG_0888.jpg" },
      bz4xt:      { av: "TTTNIS", lic: "CC0", fil: "Toyota_bZ4X_Touring_Z_4WD.jpg" },
      corollacross: { av: "Ethan Llamas", fil: "Toyota_Corolla_Cross_FL_ZVG10_1.8_G_HEV_Platinum_White_Pearl_Mica.jpg" },
      ec40:       { av: "Ethan Llamas", fil: "Volvo_EC40_Crystal_White_Pearl_-_front.jpg" },
      eclass:     { av: A, fil: "Mercedes-Benz_W214_1X7A1841.jpg" },
      enyaq:      { av: "Ssu", fil: "2025_Skoda_Enyaq_sportline_(facelift)_-_front.jpg" },
      enyaqc:     { av: M, fil: "%C5%A0koda_Enyaq_Coup%C3%A9_DSC_7070.jpg" },
      epiq:       { av: A, fil: "%C5%A0koda_Epiq_Showcar_IAA_2025_DSC_1378.jpg" },
      ev4:        { av: M, fil: "Kia_EV4_GT-Line_Automesse_Ludwigsburg_2025_DSC_2534.jpg" },
      ev5:        { av: "Ethan Llamas", fil: "Kia_EV5_OV_GT-Line_Snow_White_Pearl_01.jpg" },
      ex60:       { av: M, fil: "Volvo_EX60_IMG_8339.jpg" },
      fabia:      { av: M, fil: "Skoda_Fabia_IV_1X7A6155.jpg" },
      glb:        { av: "M 93", lic: "CC BY-SA 3.0 de", fil: "Mercedes-Benz_GLB_250%2B_mit_EQ-Technologie_AMG_Line_(X_244)_%E2%80%93_f1_18042026.jpg" },
      glc:        { av: A, fil: "Mercedes-Benz_GLC_with_EQ_Technology_IAA_2025_DSC_2106.jpg" },
      golf:       { av: A, fil: "Volkswagen_Golf_VIII_Facelift_IMG_0375.jpg" },
      golfsc:     { av: A, fil: "Volkswagen_Golf_VIII_Variant_Facelift_IMG_0401.jpg" },
      id7:        { av: A, fil: "Volkswagen_ID.7_IAA_2023_1X7A0375.jpg" },
      id7t:       { av: M, fil: "Volkswagen_ID.7_Tourer_IMG_4193.jpg" },
      idcross:    { av: M, fil: "Volkswagen_ID._Cross_IAA_2025_DSC_1380.jpg" },
      idpolo:     { av: M, fil: "Volkswagen_ID.Polo_IMG_8403.jpg" },
      idtiguan:   { av: "Y.Leclercq", fil: "Volkswagen_ID._Tiguan_01.jpg" },
      k4sw:       { av: M, fil: "Kia_K4_Sportswagon_IMG_7822.jpg" },
      kamiq:      { av: A, fil: "%C5%A0koda_Kamiq_Facelift_IMG_8638.jpg" },
      m3:         { av: "Mliu92", fil: "Tesla_Model_3_%27Highland%27_(2024)_2.jpg" },
      my:         { av: "Damian B Oh", fil: "Tesla_Model_Y_Dual_Motor_First_Edition_Juniper_Quicksilver_(6).jpg" },
      passat:     { av: A, fil: "Volkswagen_Passat_Variant_B9_1X7A1960.jpg" },
      peaq:       { av: "Ssu", fil: "2026_Skoda_Peaq_(15).jpg" },
      picanto:    { av: "M 93", lic: "CC BY-SA 3.0 de", fil: "Kia_Picanto_Sport_(III,_2._Facelift)_%E2%80%93_f_02012026.jpg" },
      polo:       { av: "M 93", lic: "CC BY-SA 3.0 de", fil: "VW_Polo_MOVE_(VI,_Facelift)_%E2%80%93_f_18042025.jpg" },
      seltos:     { av: M, fil: "Kia_Seltos_(SP3)_IMG_7812.jpg" },
      sorento:    { av: "M 93", lic: "CC BY-SA 3.0 de", fil: "Kia_Sorento_2.2_CRDi_DCT_AWD_Platinum_(IV,_Facelift)_%E2%80%93_f_14102025.jpg" },
      sportage:   { av: "LuvsMG481", fil: "2025_Kia_Sportage_GT-Line_facelift_front.jpg" },
      stonic:     { av: M, fil: "Kia_Stonic_Facelift_IMG_3649.jpg" },
      taigo:      { av: M, fil: "Volkswagen_Taigo_1X7A0350.jpg" },
      tayron:     { av: M, fil: "Volkswagen_Tayron_II_eHybrid_DSC_7824.jpg" },
      tiguan:     { av: A, fil: "Volkswagen_Tiguan_III_IMG_8388.jpg" },
      troc:       { av: M, fil: "Volkswagen_T-Roc_II_IMG_5693.jpg" },
      v60:        { av: "M 93", lic: "CC BY-SA 3.0 de", fil: "Volvo_V60_Cross_Country_B4_AWD_Plus_(II,_Facelift)_%E2%80%93_f_12102025.jpg" },
      xc60:       { av: "JustAnotherCarDesigner", lic: "CC0", fil: "Volvo_XC60_II_2025_facelift_002.jpg" },
      xc90:       { av: "Kevauto", fil: "2025_Volvo_XC90_(facelift),_front_4.11.25.jpg" }
    };

    /* ================================================================
       PLATS – var bilen hämtas, och avstånd från kunden.
       Märkets egna erbjudanden (typ "Märket") gäller i hela Sverige:
       bilen hämtas hos närmaste märkeshandlare.
       Handlarnas egna erbjudanden är lokala. orter = där handlaren finns.
       Källor (6 nov 2026): Din Bil – Stockholm, Göteborg, västra Skåne,
       Gävleborg-Dalarna. Rejmes – Östergötland, Närke, Västmanland,
       Södermanland och Småland. Lecab – Karlstad och Arvika. Nybergs Bil –
       Jönköping, Nässjö och Habo. Hedin Hyundai – Danderyd, Segeltorp, Mölndal.
       ================================================================ */
    const ORT = {
      "Stockholm": [59.33, 18.07], "Hammarby Sjöstad": [59.30, 18.10], "Kungsängen": [59.48, 17.75], "Kista": [59.40, 17.94],
      "Danderyd": [59.40, 18.04], "Segeltorp": [59.28, 17.94], "Mölndal": [57.66, 12.01], "Göteborg": [57.71, 11.97], "Hisings Backa": [57.75, 11.93],
      "Malmö": [55.60, 13.00], "Helsingborg": [56.05, 12.69], "Ystad": [55.43, 13.82],
      "Gävle": [60.67, 17.14], "Borlänge": [60.48, 15.43], "Falun": [60.61, 15.63],
      "Karlstad": [59.38, 13.50], "Arvika": [59.65, 12.59],
      "Jönköping": [57.78, 14.16], "Nässjö": [57.65, 14.69], "Habo": [57.91, 14.07],
      "Linköping": [58.41, 15.62], "Norrköping": [58.59, 16.19], "Mjölby": [58.32, 15.13], "Åtvidaberg": [58.20, 16.00]
    };
    const LANEXTRA = { "Uddevalla": "Västra Götaland", "Lysekil": "Västra Götaland", "Luleå": "Norrbotten", "Skellefteå": "Västerbotten", "Umeå": "Västerbotten", "Östersund": "Jämtland" };   // län för orter som kommer från annonser (fylls nedan)
    const ORTREGLER = [
      { om: b => /Kungsängen/.test(b.kalla), orter: ["Kungsängen"] },
      { om: b => /Kista/.test(b.kalla), orter: ["Kista"] },
      { om: b => /Hammarby Sjöstad/.test(b.kalla), orter: ["Hammarby Sjöstad"] },
      { om: b => /Hisings Backa/.test(b.kalla), orter: ["Hisings Backa"] },
      { om: b => /Ystad/.test(b.kalla), orter: ["Ystad"] },
      { om: b => /^Rejmes/.test(b.kalla), orter: ["Linköping", "Norrköping", "Mjölby", "Åtvidaberg"], text: "Rejmes i Östergötland, Närke, Västmanland, Södermanland och Småland" },
      { om: b => /^Lecab/.test(b.kalla), orter: ["Karlstad", "Arvika"] },
      { om: b => /^Din Bil/.test(b.kalla), orter: ["Stockholm", "Göteborg", "Malmö", "Helsingborg", "Gävle", "Borlänge", "Falun"], text: "Din Bil i Stockholm, Göteborg, västra Skåne och Gävleborg-Dalarna" },
      { om: b => b.kalla === "Nybergs Bil", orter: ["Jönköping", "Nässjö", "Habo"] },
      { om: b => /^Hedin/.test(b.kalla) && b.marke === "Hyundai", orter: ["Danderyd", "Segeltorp", "Mölndal"] }
    ];
    BILAR.forEach(b => {
      // Tillval: "alla" = märkets hela konfigurator med priser, "vissa" = några tillval med pris, "inga" = färdig bil
      b.tillval = b.cfg && typeof KONFIG !== "undefined" && KONFIG[b.cfg] ? "alla" : (b.tv && b.tv.length ? "vissa" : "inga");
      b.lokal = b.typ !== "Märket";
      if (!b.lokal) return;
      // Annonser från handlare (t.ex. via Bilweb) har orten med sig: { ort, ortpos: [lat, lon], ortlan }
      if (b.ort) { if (b.ortpos) ORT[b.ort] = b.ortpos; if (b.ortlan) LANEXTRA[b.ort] = b.ortlan; b.orter = [b.ort]; b.orttext = b.ort; return; }
      const r = ORTREGLER.find(x => x.om(b));
      b.orter = r ? r.orter : null;
      b.orttext = r ? (r.text || b.orter.join(", ")) : "";
    });

    // ---------- Modeller: samma bil hos olika handlare jämförs på en egen sida ----------
    // Nyckel = bildnamnet (foto). Namnet är modellens namn utan utrustningsnivå. build.py läser raden nedan.
    const MODELLNAMN = {"a3":"A3 Sportback","a3sedan":"A3 Sedan","a5":"A5","a5avant":"A5 Avant","aygox":"Aygo X","bayon":"Bayon","bmw120":"1-serie","born":"Born","bz4x":"bZ4X","bz4xt":"bZ4X Touring","chr":"C-HR","cla":"CLA","clasb":"CLA Shooting Brake","corollacross":"Corolla Cross","corollats":"Corolla Touring Sports","cupraleon":"Leon Sportstourer","ec40":"EC40","eclass":"E-Klass","elroq":"Elroq","enyaq":"Enyaq","enyaqc":"Enyaq Coupé","epiq":"Epiq","ev2":"EV2","ev3":"EV3","ev4":"EV4","ev5":"EV5","ex30":"EX30","ex30cc":"EX30 Cross Country","ex40":"EX40","ex60":"EX60","fabia":"Fabia","formentor":"Formentor","glb":"GLB","glc":"GLC","golf":"Golf","golfsc":"Golf Sportscombi","i20":"i20","ibiza":"Ibiza","id3":"ID.3","id4":"ID.4","id7":"ID.7","id7t":"ID.7 Tourer","idcross":"ID.Cross","idpolo":"ID.Polo","idtiguan":"ID.Tiguan","ix2":"iX2","juke":"Juke","k4sw":"K4 Sportswagon","kamiq":"Kamiq","karoq":"Karoq","kodiaq":"Kodiaq","kona":"Kona","leon":"Leon","m3":"Model 3","mazda6e":"6e","mg4":"MG4","micra":"Micra","my":"Model Y","octaviac":"Octavia Combi","p2008":"2008","p3008":"3008","p5008":"5008","passat":"Passat","pe2008":"e-2008","peaq":"Peaq","picanto":"Picanto","pol4":"4","polo":"Polo","q4":"Q4 e-tron","q6":"Q6 e-tron","qashqai":"Qashqai","r5":"5 E-Tech","rav4":"RAV4","raval":"Raval","sandero":"Sandero","seal6":"Seal 6","seltos":"Seltos","sorento":"Sorento","sportage":"Sportage","stonic":"Stonic","superb":"Superb Combi","taigo":"Taigo","tavascan":"Tavascan","tayron":"Tayron","terramar":"Terramar","tiguan":"Tiguan","troc":"T-Roc","tucson":"Tucson","v60":"V60","xc60":"XC60","xc90":"XC90","yaris":"Yaris","yariscross":"Yaris Cross","frontera":"Frontera","grandland":"Grandland","k4":"K4","c5aircross":"C5 Aircross","outlander":"Outlander","santafe":"Santa Fe","c3aircross":"C3 Aircross","scenic":"Scenic E-Tech","ioniq9":"IONIQ 9","explorer":"Explorer","mokka":"Mokka","b10":"B10","t03":"T03","mgs5":"S5","capri":"Capri","aceman":"Aceman","duster":"Duster","ix1":"iX1","gla":"GLA","p408":"408"};
    // Karosstyp per modell (nyckel = bildnamnet). Används av kategorisidorna (SUV, kombi, småbil).
    const KAROSS = {};
    const _kar = (typ, lista) => lista.split(" ").forEach(k => KAROSS[k] = typ);
    _kar("SUV", "q7 atto2 atto3 atto3evo sealion7 chrplus xc60 xc90 bayon bz4x bz4xt chr corollacross ec40 elroq enyaq enyaqc epiq ev2 ev3 ev5 ex30 ex30cc ex40 ex60 formentor glb glc id4 idcross idtiguan ix2 juke kamiq karoq kodiaq kona my p2008 p3008 p5008 pe2008 peaq pol4 q4 q6 qashqai rav4 seltos sorento sportage stonic taigo tavascan tayron terramar tiguan troc tucson xc60 xc90 yariscross frontera grandland c5aircross outlander santafe c3aircross scenic ioniq9 explorer mokka b10 mgs5 capri aceman duster ix1 gla");
    _kar("Kombi", "a5avant clasb corollats cupraleon golfsc id7t k4sw octaviac passat superb v60");
    _kar("Småbil", "aygox fabia i20 ibiza idpolo micra picanto polo r5 raval sandero yaris t03");
    _kar("Halvkombi/sedan", "aklass dolphing pol2 a3 a3sedan a5 bmw120 born cla eclass ev4 golf id3 id7 leon m3 mazda6e mg4 seal6 k4 p408");
    // Karosstyp för modeller där bilden saknar typ eller där annonsernas typ är fel (T-Cross låg t.ex. som halvkombi och Kuga saknades bland SUV:arna)
    const KAROSSMODELL = {};
    const _karm = (typ, lista) => lista.split(" ").forEach(k => KAROSSMODELL[k] = typ);
    _karm("SUV", "dacia-bigster ford-kuga ford-mustang-mach-e ford-puma-gen-e honda-hr-v honda-zr-v kia-ev6 mg-s6 nissan-ariya renault-captur smart-5 subaru-uncharted subaru-e-outback mini-countryman volkswagen-t-cross");
    _karm("Kombi", "dacia-jogger dacia-striker opel-astra");
    _karm("Småbil", "citroen-e-c3 honda-jazz mazda-2 mini-cooper opel-corsa peugeot-208 renault-clio suzuki-swift toyota-aygo-x");
    _karm("Halvkombi/sedan", "bmw-i3 mercedes-benz-c-klass audi-a2-e-tron citroen-c4 hyundai-ioniq-3 skoda-octavia");
    _karm("Minibuss", "opel-zafira");
    _karm("SUV", "bmw-ix3 bmw-x1 bmw-x3 bmw-ix nissan-x-trail audi-q3 audi-q5 audi-q8 byd-seal-u citroen-c5-aircross ds-7 leapmotor-c10 mercedes-benz-g-klass polestar-3 seat-arona subaru-solterra xpeng-g6 volvo-xc40 volvo-ex90");
    _karm("Kombi", "seat-leon-sportstourer");
    _karm("Småbil", "renault-4-e-tech alpine-a290 mitsubishi-colt mini-cabrio");
    _karm("Halvkombi/sedan", "hyundai-ioniq-5 mercedes-benz-eqe mercedes-benz-cle mercedes-benz-sl nissan-leaf renault-rafale renault-megane-e-tech bmw-i4 byd-seal honda-civic leapmotor-b05 toyota-corolla xpeng-l03");
    _karm("SUV", "kia-niro renault-rafale hyundai-ioniq-5");
    _karm("SUV", "lynk-co-01 lynk-co-02 lynk-co-08 mazda-cx-60 mazda-cx-6e suzuki-s-cross suzuki-vitara suzuki-e-vitara");
    _karm("Minibuss", "citroen-spacetourer peugeot-traveller volkswagen-caddy mercedes-benz-vle");
    // Län per ort, för regionknapparna i jämförelsen
    const LAN = { "Stockholm": "Stockholm", "Hammarby Sjöstad": "Stockholm", "Kungsängen": "Stockholm", "Kista": "Stockholm", "Danderyd": "Stockholm", "Segeltorp": "Stockholm",
      "Mölndal": "Västra Götaland", "Göteborg": "Västra Götaland", "Hisings Backa": "Västra Götaland", "Malmö": "Skåne", "Helsingborg": "Skåne", "Ystad": "Skåne",
      "Gävle": "Gävleborg", "Borlänge": "Dalarna", "Falun": "Dalarna", "Karlstad": "Värmland", "Arvika": "Värmland",
      "Jönköping": "Jönköping", "Nässjö": "Jönköping", "Habo": "Jönköping", "Linköping": "Östergötland", "Norrköping": "Östergötland", "Mjölby": "Östergötland", "Åtvidaberg": "Östergötland" };
    // Samma bil från två källor: finns Hedins egen uppgift tas Hedins Bilweb-annons med samma modell och pris bort
    {
      const hd = new Set(BILAR.filter(b => b.hedin).map(b => slug(b.marke + " " + (b.mnamn || "")) + "|" + b.manad));
      for (let i = BILAR.length - 1; i >= 0; i--) { const b = BILAR[i]; if (b.bilweb && /^Hedin/i.test(b.kalla) && hd.has(slug(b.marke + " " + (MODELLNAMN[b.foto] || b.mnamn || "")) + "|" + b.manad)) BILAR.splice(i, 1); }
    }
    // ---------- Version: utrustning, batteri/motor, drivning, växellåda och kaross per erbjudande ----------
    // Säljarna skriver samma bil på många sätt ("EV3 Plus FWD Long Range", "EV3 Long range plus"). Här läses rubriken och annonsens adress,
    // och alla får samma ordning på namnet. Bara sådant som står i annonsen används – vi gissar inte. Säljarens egen rubrik sparas i b.rubrik.
    const VNIVA = {   // [namn, mönster] i den ordning de provas. Texten är gemener med ett mellanslag mellan orden.
      "Audi": [["S line", / s ?line /], ["Proline", / prol(ine)? /], ["Selection", / selection /]],
      "BMW": [["M Sport", / m ?sport /], ["Active", / active /]],
      "BYD": [["Excellence", / ex(c?)ell?ence /], ["Comfort", / comfort /], ["Design", / design /], ["Boost", / boost /], ["Active", / active /], ["Sport", / sport /]],
      "Citroën": [["Max", / max /], ["Plus", / plus /], ["You", / you /]],
      "Cupra": [["VZ", / vz /], ["Endurance", / endurance /], ["Ultimate Edition", / ultimate /], ["Swedish Edition", / swedish /], ["Tribe Edition", / tribe /], ["Drive", / drive /], ["Plus", / plus /]],
      "Dacia": [["Essential", / essential /], ["Expression", / expression /], ["Journey", / journey /], ["Extreme", / extreme /]],
      "DS": [["Pallas", / pallas /]],
      "Ford": [["ST-Line X Black Edition", / black ed/], ["ST-Line X", / st ?line x /], ["ST-Line", / st ?line /], ["Nordic Edition", / nordic /], ["Premium", / premium /], ["Business", / business /], ["Titanium", / titanium /]],
      "Honda": [["Advance", / advance /], ["Elegance", / elegance /], ["Sport", / sport /]],
      "Hyundai": [["Calligraphy Black", / calligra[pg]h?p?y black /], ["Calligraphy", / calligra[pg]h?p?y\+? /], ["N Line", / n ?line /], ["Prime", / prime /], ["Advanced", / advanced? /], ["Trend", / trend /], ["Select", / select /], ["Essential", / essential /]],
      "Kia": [["GT-Line", / gt ?line /], ["X-Line", / x ?line /], ["Black Line", / black line /], ["GT", / gt /], ["Advance Plus", / advance plus /], ["Advance", / advanced? /], ["Action", / action /], ["Plus", / plus(paket)? /]],
      "Leapmotor": [["Design", / design /], ["Life", / life /]],
      "Lynk & Co": [["Core", / core /], ["More", / more /]],
      "Mazda": [["Exclusive-Line", / exclusive ?line /], ["Prime-Line", / prime ?line /], ["Centre-Line", / cent(re|er) ?line /], ["Homura", / homura /], ["Takumi", / takumi /]],
      "Mercedes-Benz": [["AMG Night Edition", / amg night /], ["Advanced", / advanced /], ["AMG Line", / amg( line)? /]],
      "MG": [["Luxury", / luxury /], ["Premium", / premium /], ["Comfort", / comfort /]],
      "MINI": [["Paul Smith", / paul smith /], ["Blackyard", / blackyard /], ["Essential", / essential /]],
      "Mitsubishi": [["Instyle", / instyle /], ["Intense", / intense /], ["Invite", / invite /]],
      "Nissan": [["Tekna+", / tekna ?(\+|plus) /], ["Tekna", / tekna /], ["N-Connecta", / n ?connecta /], ["N-Design", / n ?design /], ["N-Trek", / n ?trek /], ["Acenta Plus", / acenta ?(\+|plus) /], ["Acenta", / acenta /], ["Pulse", / pulse /], ["Evolve", / evolve /], ["Advance", / advance /], ["Engage", / engan?ge /], ["Visia", / visia /]],
      "Opel": [["GS", / gs /], ["Edition", / edition /]],
      "Peugeot": [["GT Ultimate", / u(lti|lit)mate /], ["GT Exclusive", / gt exclusive /], ["GT", / gt /], ["Allure", / allure /], ["Style", / style /], ["Edition", / edition /]],
      "Polestar": [["Performance", / performance /], ["Prime", / prime /], ["Pilot", / pilot /]],
      "Renault": [["Esprit Alpine", / esprit /], ["Atelier Alpine", / atelier /], ["Iconic", / iconic /], ["Techno", / techno /], ["Evolution", / evolution ?\+? /]],
      "Seat": [["FR", / fr /], ["Style", / style /], ["Reference", / reference /]],
      "Skoda": [["RS", / rs /], ["Monte Carlo", / monte carlo /], ["L&K", / (l k|l&k|laurin) /], ["Sportline", / sportline /], ["Selection", / selection /], ["Essence", / essence /]],
      "Smart": [["Brabus", / brabus /]],
      "Subaru": [["Touring+", / touring ?(\+|plus) /], ["Touring", / touring /]],
      "Suzuki": [["Select", / select /], ["Inclusive", / inclusive /]],
      "Toyota": [["GR Sport", / gr ?sport /], ["Executive", / executive /], ["Style", / style /], ["Active", / active /], ["Play", / play /], ["Life", / life /]],
      "Volkswagen": [["GTI Clubsport", / clubsport /], ["GTI", / gti /], ["GTX", / gtx /], ["GTE", / gte /], ["R-Line", / r ?line /], ["Style", / style /], ["Life", / life /], ["Trend", / trend /], ["Business", / business /]],
      "Volvo": [["Black Edition", / black edition /], ["Ultra", / ultra /], ["Plus", / plus /], ["Core", / core /]],
      "XPENG": [["Performance", / performance /]],
      "Zeekr": [["Core", / core /], ["Privilege", / privilege /]]
    };
    const VHYBRID = /^toyota-(c-hr|yaris|yaris-cross|corolla|corolla-cross|corolla-touring-sports)$/;   // säljs bara som elhybrid
    const vtext = b => {
      const adr = b.bilweb ? b.url.split("/").pop().replace(/-(20\d\d)-[a-z]+(-\d+)?$/, "").replace(/-privatleas.*?(?=-|$)/, "-") : b.hedin ? b.url.split("pc-nc-").pop().replace(/-20\d\d$/, "") : "";
      const n = t => " " + String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f\u200b]/g, "").replace(/dm-i/g, "dmi").replace(/(^|[^a-z])e-?hybrid/g, "$1ehybrid").replace(/[^a-z0-9+&]+/g, " ").trim() + " ";
      return [n(b.rubrik), (n(b.rubrik) + n(adr)).replace(/\s+/g, " ")];
    };
    const vkwh = t => { const m = t.match(/ (\d{2,3})(?: \d{1,2})? ?k(?:wh|hw) /) || t.match(/ ev(40|52|60|87) /); return m ? Number(m[1]) : 0; };
    const vrack = t => / (long(e)? ?rang(e)?|longrange|lr|lrsm|lrdm|l range|ext(ended)?( range)?|maximal rackvidd) /.test(t) ? "Long Range" : / (standard ?range|sr|ev2 standard|srrwd|short range) /.test(t) ? "Standard Range" : "";
    function tolkaVersion(b) {
      if (b.rubrik == null) b.rubrik = b.modell;
      const [rub, t] = vtext(b), mk = b.marke, el = b.drivmedel === "El";
      // Drivmedel: rätta när annonsens egen text säger något annat än rubrikfältet
      const phev = / (plug ?in|phev|laddhybrid|dmi|erev|tfsi ?e|xdrive ?\d\de|30e|[1-9][1-5]\d ?e(?= (xdrive|sedan|touring|m sport))) /.test(t) || b.mkey === "lynk-co-08" || /^(Audi|Volkswagen|Skoda|Cupra|Seat)$/.test(mk) && / (ehybrid|\d* ?iv) /.test(t) || mk === "Volvo" && / t[68] /.test(t) || mk === "Mercedes-Benz" && / [a-z]*(250|300|350|450) ?e /.test(t)
        || b.mkey === "volkswagen-tayron" && / r ?line swe /.test(t) && !/ (etsi|mhev|mild|tdi)/.test(t)   // Tayron R-Line SWE Edition säljs som eHybrid (nypris 623 400 kr mot 457 900 kr för Life eTSI)
        || b.drivmedel === "Hybrid" && (mk === "Cupra" || /^volkswagen-(tiguan|passat)/.test(b.mkey) || mk === "BMW" && / 30 xdrive /.test(t)) && !/ (etsi|mhev|mild)/.test(t);   // de här säljs inte som vanlig elhybrid: "Hybrid" i annonsen är laddhybriden
      const mild = / (m ?hev|mild ?hybrid|mildhybrid|etsi\d*(h|hk)?) /.test(t) || b.drivmedel === "Hybrid" && (mk === "Volvo" || mk === "Suzuki" && (/swift/.test(b.mkey) || / 1 4t? /.test(t)));   // Volvo och Suzuki Swift/1.4T har bara mildhybrid utöver laddhybriden
      if (phev) b.drivmedel = "Laddhybrid";
      else if (mild) b.drivmedel = "Bensin";
      else if (b.drivmedel === "Laddhybrid" && / hybrid /.test(t) && /^(Opel|Peugeot|Citroën)$/.test(mk)) b.drivmedel = "Hybrid";
      else if (b.drivmedel === "Bensin" && (VHYBRID.test(b.mkey) || / (hev|fullhybrid|hybrid) /.test(t))) b.drivmedel = "Hybrid";
      else if (b.drivmedel === "Hybrid" && (b.mkey !== "audi-q8" && /^(Audi|Skoda|Seat)$/.test(mk) && / (tsi|tfsi|1 5) /.test(t) || /^(hyundai-(bayon|i20)|kia-stonic|audi-a3-.*|skoda-octavia.*|volkswagen-golf.*)$/.test(b.mkey) || b.mkey.startsWith("kia-k4") && / 1 0t? /.test(t) || mk === "Nissan" && / (158|140) /.test(t) && !/ e ?power /.test(t))) b.drivmedel = "Bensin";
      if (b.drivmedel === "Bensin" && mild) b.mild = true;
      // Utrustning
      const f = (VNIVA[mk] || []).find(([, re]) => re.test(t));
      b.niva = f ? f[0] : "";
      if (b.niva === "GT" && mk === "Kia" && !/^kia-ev(6|9)$/.test(b.mkey)) b.niva = "GT-Line";
      if (/^dacia-sandero/.test(b.mkey) && / stepway /.test(t)) b.niva = "Stepway" + (b.niva ? " " + b.niva : "");
      // Batteri, räckvidd eller motor
      b.kwh = b.drivmedel === "El" && mk !== "Skoda" ? vkwh(t) : 0; b.rack = b.drivmedel === "El" ? vrack(t) : ""; b.motorkod = ""; let m, awd = / (awd|4wd|4x4|4 ?motion|quattro|x?drive ?all|all4|4? ?matic\+?|4m|twin motor|dual( motor)?|e ?4orce|4drive|lrdm|fyrhjulsdrift|fyrhjulsdriven|allhjulsdrift) /.test(t) || / xdrive/.test(t) || mk === "Audi" && / q /.test(t)
        || /^(volkswagen-id-(4|7|7-tourer|tiguan))$/.test(b.mkey) && / gtx /.test(t) || /^skoda-(enyaq-coupe|enyaq|kodiaq)$/.test(b.mkey) && / rs /.test(t) || / m135 /.test(t);   // de här versionerna finns bara med fyrhjulsdrift
      if (mk === "Skoda" && b.drivmedel === "El" && (m = t.match(/ (35|40|50|55|60|85|90)(x)? /))) { b.motorkod = m[1] + (m[2] || ""); if (m[2]) awd = true; }
      else if (mk === "BMW" && (m = t.match(/ (m\d{3}|1[12]\d|[esx]drive ?\d\d[a-z]?|\d\de?(?= xdrive )|\d\de|[1-9][1-5]\d ?e(?= )) /))) b.motorkod = m[1].replace(/^(\d{3}) e$/, "$1e").replace(/^(\d\de?)$/, / \d\de? xdrive /.test(t) ? "$1 xDrive" : "$1").replace(/^([esx])drive ?/, "$1Drive").replace(/^m/, "M");
      else if (mk === "Mercedes-Benz" && (m = t.match(/ amg [a-z]{1,3} ?(35|43|45|53|63) /))) { b.motorkod = "AMG " + m[1]; b.niva = ""; }
      else if (mk === "Mercedes-Benz" && (m = t.match(/ (?:[a-z]{1,3} ?)?(180|200|220|250|300|350|400|450|500|580)(?: ?(e|\+|plus))? /))) b.motorkod = m[1] + (m[2] && m[2] !== "e" ? "+" : b.drivmedel === "Laddhybrid" ? " e" : "");
      else if (mk === "MINI" && (m = t.match(/ (jcw|se|s|e) /))) b.motorkod = m[1].toUpperCase();
      else if (mk === "Volvo" && (m = t.match(/ (p6|p8|p10|p12|t6|t8|b4|b5) /))) b.motorkod = m[1].toUpperCase();
      else if (/^volkswagen-id-7/.test(b.mkey) && b.niva !== "GTX" && (m = t.match(/ pro( s) /) || t.match(/ pro /))) b.motorkod = "Pro" + (m[1] ? " S" : "");
      else if (/^(audi-q[46]-e-tron|hyundai-ioniq-9)$/.test(b.mkey) && / perf(orman(ce)?)? /.test(t)) b.motorkod = "Performance";
      else if (mk === "Leapmotor" && / promax /.test(t)) b.motorkod = "ProMax";
      if (mk === "Volvo" && /^(P8|P10|P12|T6|T8)$/.test(b.motorkod)) awd = true;
      b.awd = awd; b.tvahjul = !awd && / (fwd|rwd|2wd|bakhjulsdrift|framhjulsdrift|sdrive\w+|edrive\w+) /.test(t);
      m = t.match(/ (?:etsi|tsi)?(\d{2,3}) ?(?:hk?|hp|hkl) /)
        || b.drivmedel !== "El" && (/^(Opel|Peugeot|Citroën|Dacia|Renault|Toyota)$/.test(mk) && t.match(/ (?:hybrid|tce|puretech|pt|bluehdi|multimode) ?(1\d\d) /) || mk === "Dacia" && t.match(/ (1[015][05]) (?:e?xpression|extreme|hybrid|stepway|facelift) /)
          || /^(Volkswagen|Skoda|Cupra|Seat)$/.test(mk) && (t.match(/ e?tsi ?(1[1-6][056]|2\d\d) /) || t.match(/ (1[1-6][056]) e?tsi /)) || mk === "Nissan" && t.match(/ (?:t|mhev|xtronic) (114|158) /));
      b.hk = m && Number(m[1]) > 60 ? Number(m[1]) : 0;
      if (!b.hk && mk === "Audi" && (m = t.match(/ (\d{3})(?: 00)? ?kw /))) b.hk = Math.round(Number(m[1]) * 1.35962);   // 220 kW = 299 hk
      // Växellåda (bara bilar med förbränningsmotor), kaross och antal säten
      b.vaxel = b.drivmedel === "El" ? "" : /^(Hybrid|Laddhybrid)$/.test(b.drivmedel) && mk !== "Suzuki" ? "Automat" : / (manuell\w*|\dmt|mt\d) /.test(t) ? "Manuell" : / (automat\w*|auto?|at|dct|\ddct|dsg|e?dct|edc|e? ?d[cs][cs]\w*|tiptronic|tip tr|s tr|amt|cvt|xtronic|s ?tronic|multimode) /.test(t) ? "Automat" : "";
      m = t.match(/ ([4-9]) ?(?:sits|sites|sate[sn]|sitsig|s) /); b.sits = m && !/ (\d (alt|eller) \d|finns som \d) /.test(t) ? Number(m[1]) : 0;
      const k = [["Sportback", / sportback /], ["Urban", / urban /], ["Evo", / atto 3 evo /], ["Avant", / avant /], ["Touring", / touring /], ["Sports Tourer", / sports tourer /], ["Kombi", / e ?\d\d\d ?e? kombi /], ["Shooting Brake", / shooting /], ["Coupé", / coupe /], ["Sportswagon", / (sw|sportswagon) /]].find(([n, re]) => re.test(t) && !b.mnamn.includes(n));
      b.karossnamn = k && !/^(DS|Subaru)$/.test(mk) ? k[0] : (m = rub.match(/ ([35]) ?(?:d|dorrar\w*) /)) ? m[1] + "-dörrars" : "";
      if (/^(Avant|Touring|Sports Tourer|Kombi|Sportswagon)$/.test(b.karossnamn) && b.kaross !== "SUV") b.kaross = "Kombi";
    }
    // Batteriet i kWh när säljaren bara skriver "Long Range": används om andra annonser på samma modell anger båda, och bara ett värde förekommer
    function samordnaVersioner(g) {
      const antal = {}; g.forEach(b => { if (b.kwh) antal[b.kwh] = (antal[b.kwh] || 0) + 1; });
      const vanligast = Object.keys(antal).map(Number).sort((a, b) => antal[b] - antal[a]);
      g.forEach(b => { if (b.kwh) { const n = vanligast.find(v => Math.abs(v - b.kwh) <= 2); if (n) b.kwh = n; } });
      ["Long Range", "Standard Range"].forEach(r => { const v = [...new Set(g.filter(b => b.rack === r && b.kwh).map(b => b.kwh))]; if (v.length === 1) g.forEach(b => { if (b.rack === r && !b.kwh) b.kwh = v[0]; }); });
      const kand = { "opel-frontera": { "Standard Range": 44, "Long Range": 54 }, "kia-ev4": { "Long Range": 81 } }[g[0].mkey];   // tillverkarens batteristorlekar där annonserna bara skriver räckviddsnamnet
      if (kand) g.forEach(b => { if (b.rack && !b.kwh) b.kwh = kand[b.rack] || 0; });
      // Finns exakt två batterier på modellen är Long Range det större och Standard Range det mindre
      const bat = [...new Set(g.filter(b => b.kwh).map(b => b.kwh))].sort((x, y) => x - y);
      if (bat.length === 2) g.forEach(b => { if (!b.kwh && b.rack) b.kwh = b.rack === "Long Range" ? bat[1] : bat[0]; });
      // Hästkrafter skrivs i namnet bara när de skiljer versioner åt – annars får samma bil två namn beroende på om säljaren skrev ut dem
      const hkgr = {}; g.forEach(b => { if (b.hk) (hkgr[b.drivmedel + b.awd] = hkgr[b.drivmedel + b.awd] || new Set()).add(b.hk); });
      const skiljer = b => { const v = [...(hkgr[b.drivmedel + b.awd] || [])].sort((x, y) => x - y); return v.length > 1 && v[v.length - 1] - v[0] > 5; };
      const evNamn = (b, namn) => b.drivmedel === "El" && (b.marke === "Peugeot" && /^\d/.test(namn) || b.marke === "Citroën" && /^C\d/.test(namn)) ? "e-" + namn : namn;   // e-3008, e-C3 Aircross
      g.forEach(b => {
        b.batteri = /^Pro/.test(b.motorkod) ? "" : b.kwh ? b.kwh + " kWh" : b.rack;
        const grund = b.motorkod && b.batteri && !/^(P\d|Performance)/.test(b.motorkod) ? b.motorkod : b.batteri || b.motorkod;
        b.motor = grund;
        const drivn = b.drivmedel === "Laddhybrid" ? "laddhybrid" : b.drivmedel === "Hybrid" ? "hybrid" : b.drivmedel === "El" ? "elbil" : "", flerdriv = new Set(g.map(x => x.drivmedel)).size > 1;
        const grundnamn = evNamn(b, b.mnamn);
        b.modell = [grundnamn, b.karossnamn, b.niva, b.motorkod, b.batteri, flerdriv && grundnamn === b.mnamn ? drivn : "", b.awd ? "fyrhjulsdrift" : "", !b.motorkod && !b.batteri && b.hk && skiljer(b) ? b.hk + " hk" : "", b.drivmedel === "Bensin" || b.drivmedel === "Diesel" ? b.vaxel.toLowerCase() : "", b.sits ? b.sits + "-sits" : ""].filter(Boolean).join(" ");
      });
    }
    // Kampanjer vars slutdatum enligt annonsen har passerat visas inte (sista dagen räknas som giltig)
    {
      const n = new Date(), idag = n.getFullYear() + "-" + String(n.getMonth() + 1).padStart(2, "0") + "-" + String(n.getDate()).padStart(2, "0");
      for (let i = BILAR.length - 1; i >= 0; i--) if (BILAR[i].slutdatum && BILAR[i].slutdatum < idag) BILAR.splice(i, 1);
    }
    // Samma bil (samma annonsadress) två gånger: behåll den första
    { const sedda = new Set(); for (let i = 0; i < BILAR.length; i++) { const u = BILAR[i].url, id = (String(u).match(/kop-bil\/(\d+)|-(\d{5,})$/) || [])[0]; if (!id) continue; if (sedda.has(id)) { BILAR.splice(i--, 1); } else sedda.add(id); } }
    const MODELLER = {};
    // Rätt modell, namn, bild, kaross och version för ett erbjudande. Används också av dump.js för korttidsleasing och begagnat.
    function namnge(b) {
      // Kombi och kupé som säljaren lagt under fel modell flyttas till sin egen sida
      const _t = (b.rubrik || b.modell) + " " + (b.bilweb ? b.url.split("/").pop() : "");
      if (b.marke === "Kia" && b.foto === "k4" && /\bsw|sportswagon|-kombi-/i.test(_t)) { b.foto = "k4sw"; b.mnamn = "K4 Sportswagon"; }
      if (b.marke === "Mercedes-Benz" && b.foto === "cla" && /shooting/i.test(_t)) { b.foto = "clasb"; b.mnamn = "CLA Shooting Brake"; }
      if (b.marke === "Skoda" && b.mnamn === "Octavia" && /combi|-kombi-/i.test(_t)) { b.foto = "octaviac"; b.mnamn = "Octavia Combi"; }
      if (b.marke === "BYD" && b.mnamn === "ATTO 3" && /\bevo\b/i.test(_t)) b.foto = "atto3evo";
      if (b.marke === "BYD" && /^seal 6$/i.test(b.mnamn || "") && /touring|-kombi-/i.test(_t)) b.foto = "seal6t";   // sidan heter Seal 6, men kombin har egen bild
      if (b.marke === "Volvo" && b.foto === "ex30" && /cross[ -]?country/i.test(_t)) { b.foto = "ex30cc"; b.mnamn = "EX30 Cross Country"; }
      if (b.marke === "MG" && b.mnamn === "MG4" && /urban/i.test(_t)) b.foto = "mg4urban";
      if (b.marke === "Toyota" && b.foto === "corolla" && /touring|\bts\b|-kombi-/i.test(_t)) { b.foto = "corollats"; b.mnamn = "Corolla Touring Sports"; }
      if (b.marke === "Cupra" && /^leon$/i.test(b.mnamn || "") && /\bsp\b|sportstourer|-kombi-/i.test(_t)) { b.foto = "cupraleon"; b.mnamn = "Leon Sportstourer"; }
      b.mnamn = MODELLNAMN[b.foto] || b.mnamn || b.modell.split(" ")[0]; b.mnamn = _alias(b.marke, b.mnamn); if (!b.foto) b.foto = FOTOALIAS[b.marke + "|" + b.mnamn] || null;
      b.mkey = slug(b.marke + " " + b.mnamn);
      b.kaross = KAROSSMODELL[b.mkey] || KAROSS[b.foto] || b.kaross || "";
      b.msida = "privatleasing-" + b.mkey + ".html";
      tolkaVersion(b);
    }
    BILAR.forEach(b => {
      namnge(b);
      b.lan = !b.lokal ? ["Hela Sverige"] : b.orter ? [...new Set(b.orter.map(o => LAN[o] || LANEXTRA[o] || o))] : ["Okänd ort"];
      (MODELLER[b.mkey] = MODELLER[b.mkey] || []).push(b);
    });
    // "Hybrid" utan närmare förklaring hos Hedin, till exakt samma pris som en mildhybrid/bensinbil i samma modell: det är mildhybriden
    Object.values(MODELLER).forEach(g => g.filter(b => b.hedin && b.drivmedel === "Hybrid" && /^(Nissan|Kia)$/.test(b.marke) && !/hybrid|hev|e-?power|e-?4orce/i.test(b.rubrik)).forEach(b => {
      if (g.some(x => x.hedin && x.drivmedel === "Bensin" && x.manad === b.manad && (!b.niva || x.niva === b.niva))) { b.drivmedel = "Bensin"; b.mild = true; b.vaxel = ""; }
    }));
    Object.values(MODELLER).forEach(samordnaVersioner);
    // Erbjudanden utan egen bild lånar bild och karosstyp från samma modell
    Object.values(MODELLER).forEach(g => {
      const f = g.find(b => b.foto), k = g.find(b => b.kaross);
      g.forEach(b => { if (!b.foto && f) b.foto = f.foto; if (!b.kaross && k) b.kaross = k.kaross; });
    });
    // Körsträcka som saknas i handlarens annons: om priset är exakt detsamma som märkets eget erbjudande
    // på samma modell är det samma kampanj – då gäller märkets körsträcka. Annars gissar vi inte.
    BILAR.filter(b => b.milokand).forEach(b => {
      const lika = MODELLER[b.mkey].filter(x => !x.milokand && !x.bilweb && !x.direkt && x.typ === "Märket" && x.manad === b.manad);
      const mils = [...new Set(lika.map(x => x.mil))];
      if (mils.length === 1) {
        b.mil = mils[0]; b.milokand = false; b.milharledd = true; b.mer = lika[0].mer;
        b.not = b.not.replace("Körsträckan framgår inte av annonsen – fråga handlaren", `Körsträckan står inte i annonsen, men priset är detsamma som ${b.marke}s eget kampanjpris (${b.mil.toLocaleString("sv-SE")} mil/år)`);
      }
    });

    // Postnummer -> ungefärlig plats (två första siffrorna). Räcker för avstånd i mil.
    const POSTNR = {
      10:[59.33,18.06],11:[59.33,18.06],12:[59.30,18.05],13:[59.31,18.15],14:[59.22,17.95],15:[59.20,17.63],16:[59.36,17.95],17:[59.37,17.98],18:[59.44,18.07],19:[59.58,17.85],
      20:[55.60,13.00],21:[55.59,13.02],22:[55.70,13.19],23:[55.42,13.10],24:[55.84,13.30],25:[56.05,12.69],26:[56.20,12.86],27:[55.43,13.82],28:[56.16,13.77],29:[56.03,14.16],
      30:[56.67,12.86],31:[57.00,12.40],33:[57.18,14.04],34:[56.83,13.94],35:[56.88,14.81],36:[56.63,15.54],37:[56.16,15.59],38:[56.66,16.00],39:[56.66,16.36],
      40:[57.71,11.97],41:[57.70,11.97],42:[57.78,12.00],43:[57.55,12.05],44:[57.90,12.25],45:[58.35,11.94],46:[58.28,12.29],47:[58.05,11.70],
      50:[57.72,12.94],51:[57.50,12.70],52:[58.17,13.55],53:[58.50,13.16],54:[58.39,13.85],55:[57.78,14.16],56:[57.86,14.40],57:[57.50,14.85],58:[58.41,15.62],59:[58.40,15.30],
      60:[58.59,16.19],61:[58.75,17.01],62:[57.64,18.30],63:[59.37,16.51],64:[59.00,16.20],65:[59.38,13.50],66:[59.13,12.93],67:[59.65,12.59],68:[59.60,13.50],69:[59.33,14.52],
      70:[59.27,15.21],71:[59.59,15.23],72:[59.61,16.55],73:[59.60,16.20],74:[59.90,17.50],75:[59.86,17.64],76:[59.76,18.70],77:[60.20,15.60],78:[60.48,15.43],79:[60.80,14.90],
      80:[60.67,17.14],81:[60.60,16.90],82:[61.50,16.60],83:[63.18,14.64],84:[62.50,15.00],85:[62.39,17.31],86:[62.55,17.60],87:[62.75,17.80],88:[63.17,17.27],89:[63.29,18.72],
      90:[63.83,20.26],91:[64.20,19.50],92:[64.60,17.80],93:[64.75,20.95],94:[65.32,21.48],95:[65.85,23.50],96:[66.00,21.00],97:[65.58,22.15],98:[67.40,20.50]
    };
    function km(a, b) {
      const r = Math.PI / 180, dLat = (b[0] - a[0]) * r, dLon = (b[1] - a[1]) * r;
      const x = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLon / 2) ** 2;
      return 6371 * 2 * Math.asin(Math.sqrt(x));
    }
    // Kundens plats: { pos: [lat, lon], text: "nära 754 xx" } – sparas bara i webbläsaren.
    let MINPLATS = null;
    try { MINPLATS = JSON.parse(localStorage.getItem("jp_plats") || "null"); } catch (e) {}
    function sparaPlats(p) { MINPLATS = p; try { p ? localStorage.setItem("jp_plats", JSON.stringify(p)) : localStorage.removeItem("jp_plats"); } catch (e) {} }
    function avstand(b) {
      if (!MINPLATS || !b.orter) return null;
      const kanda = b.orter.filter(o => ORT[o]);
      return kanda.length ? Math.min(...kanda.map(o => km(MINPLATS.pos, ORT[o]))) : null;
    }
    const tillMil = k => Math.max(1, Math.round(k / 10));
    function platstagg(b) {
      if (!b.lokal) return `<span class="tag el">Hela Sverige</span>`;
      if (!b.orter) return `<span class="tag warn">Lokal handlare – fråga var bilen hämtas</span>`;
      const a = avstand(b), namn = b.orter.length === 1 ? "Hämtas i " + b.orter[0] : "Lokal: " + b.orter.slice(0, 2).join(", ") + (b.orter.length > 2 ? " m.fl." : "");
      return `<span class="tag warn">📍 ${namn}${a != null ? " · " + tillMil(a) + " mil från dig" : ""}</span>`;
    }

    // Hämta elementen från HTML-delen så att vi kan läsa och ändra dem.
    const sok = document.getElementById("sok");
    const drivmedel = document.getElementById("drivmedel");
    const mil = document.getElementById("mil");
    const forsakring = document.getElementById("forsakring");
    const sortera = document.getElementById("sortera");
    const lista = document.getElementById("lista");
    const summary = document.getElementById("summary");
    // Vilken sida vi är på (sätts i <body data-sida="..." data-marke="...">)
    const SIDA = document.body.dataset.sida || "";
    const SIDMARKE = document.body.dataset.marke || "";
    const markeSel = document.getElementById("marke");
    const maxpris = document.getElementById("maxpris");
    const rackSel = document.getElementById("rackvidd");   // räckvidd enligt annonsen (bara elbilar)
    const visaMer = document.getElementById("visaMer");
    const vhjulIn = document.getElementById("vhjul");
    const radieSel = document.getElementById("radie");
    const tillvalIn = document.getElementById("tillval");
    const STEGVIS = 12;            // så många bilar visas åt gången
    let antalVisas = STEGVIS;

    // Förval för listan: kategorisidor sätter data-driv/-tak/-kaross/-sort på <body>, och adressen kan ha ?q=&driv=&max=&kaross=&sort=
    const _qs = new URLSearchParams(location.search), _bd = document.body.dataset;
    const FORVAL = { driv: _qs.get("driv") || _bd.driv || "", tak: Number(_qs.get("max") || _bd.tak) || 0, kaross: _qs.get("kaross") || _bd.kaross || "", lan: _qs.get("lan") || _bd.lan || "", sort: _qs.get("sort") || _bd.sort || "", q: _qs.get("q") || "",
      marke: _qs.get("marke") || "", mil: _qs.get("mil") || "", rackvidd: _qs.get("rackvidd") || "" };
    // Sökning som tål olika skrivsätt: "id4", "ID.4" och "id 4" är samma sak, liksom "citroen" och "Citroën"
    const sokNorm = x => String(x).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9+]+/g, " ").trim();
    const sokTat = x => sokNorm(x).replace(/ /g, "");
    const SOKORD = { vw: "volkswagen", merca: "mercedes", merc: "mercedes", elbil: "el", elbilar: "el", suvar: "suv", kombibil: "kombi", awd: "fyrhjulsdrift", "4wd": "fyrhjulsdrift", "4x4": "fyrhjulsdrift", fyrhjulsdriven: "fyrhjulsdrift", fyrhjulsdrivna: "fyrhjulsdrift", automatlada: "automat", automatvaxlad: "automat", automatvaxlade: "automat", manuellt: "manuell" };
    // Stavfel: "volksvagen" -> "volkswagen", "elrok" -> "elroq". Bara ord utan siffror med minst fyra bokstäver, och bara när ordet inte finns någonstans.
    // Högst en bokstavs skillnad (två i ord med minst sju bokstäver), samma första bokstav och bara ett möjligt ord – annars rättas inget.
    const _stavat = new Map();
    let _sokVokab = null;
    function stavskillnad(a, b) {
      let f2 = [], f1 = [...Array(b.length + 1).keys()];
      for (let i = 1; i <= a.length; i++) {
        const rad = [i];
        for (let j = 1; j <= b.length; j++) {
          rad[j] = Math.min(f1[j] + 1, rad[j - 1] + 1, f1[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
          if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) rad[j] = Math.min(rad[j], f2[j - 2] + 1);   // omkastade bokstäver
        }
        f2 = f1; f1 = rad;
      }
      return f1[b.length];
    }
    function rattaOrd(o) {
      if (o.length < 4 || /\d/.test(o)) return o;
      if (_stavat.has(o)) return _stavat.get(o);
      if (!_sokVokab) {
        _sokVokab = new Set(["elbil", "laddhybrid", "hybrid", "bensin", "diesel", "kombi", "familjebil", "smabil", "halvkombi", "sedan", "automat", "manuell", "fyrhjulsdrift", "begagnad", "kampanj", "korttid", "privatleasing", "svart"]);
        BILAR.forEach(b => sokNorm(b.marke + " " + b.mnamn + " " + b.modell).split(" ").forEach(x => { if (x.length > 3 && !/\d/.test(x)) _sokVokab.add(x); }));
        Object.keys(ORT).forEach(x => sokNorm(x).split(" ").forEach(y => { if (y.length > 3) _sokVokab.add(y); }));
      }
      let ut = o;
      if (!FYLLORD.has(o) && !SOKORD[o] && ![..._sokVokab].some(v => v.includes(o))) {
        const tak = o.length >= 7 ? 2 : 1, nara = [..._sokVokab].filter(v => v[0] === o[0] && Math.abs(v.length - o.length) <= tak).map(v => [stavskillnad(o, v), v]).filter(x => x[0] <= tak).sort((a, b) => a[0] - b[0]);
        if (nara.length && (nara.length === 1 || nara[1][0] > nara[0][0])) ut = nara[0][1];
      }
      _stavat.set(o, ut); return ut;
    }
    const SOKTEXT = new Map();
    const SITSORD = /\b(7|sju) ?(sits\w*|sate\w*)/g;   // "7 sits", "7-sitsig", "sju säten"
    function sokTraff(b, fraga) {
      let f7 = sokNorm(fraga); if (f7.match(SITSORD)) { if (b.sits !== 7) return false; f7 = f7.replace(SITSORD, " "); }   // bara när annonsen anger sju säten
      const ord = f7.split(" ").filter(o => o && !FYLLORD.has(o)).map(rattaOrd).map(o => SOKORD[o] || o); if (!ord.length) return true;
      let h = SOKTEXT.get(b.idx);
      if (!h) { const n = sokNorm([b.marke, b.mnamn, b.modell, b.drivmedel, b.kaross || ""].join(" ")); h = { n: " " + n, t: n.replace(/ /g, "") }; SOKTEXT.set(b.idx, h); }
      const tat = ord.join("");
      return (tat.length > 2 && h.t.includes(tat)) || ord.every(o => o === "el" ? h.n.includes(" el ") || h.n.endsWith(" el") : h.n.includes(" " + o) || (o.length > 2 && h.t.includes(o)));
    }

    // ---------- Smart sökning: "suv under 4000", "elbil göteborg", "7 sits", "volvo ex30" -> filter ----------
    const FYLLORD = new Set("en ett ny nya bil bilar billig billiga billigast billigaste basta leasa leasing privatleasa privatleasing jamfor pris med och pa i for till nara lan kr kronor manad manaden per ar om the som bilen bilarna lease finns vilken vilka vad kostar kosta kan man privat erbjudande erbjudanden".split(" "));
    let _sokOrter = null, _sokMarken = null;
    function tolkaFraga(text) {
      const u = { driv: "", kaross: "", max: 0, mil: 0, lan: "", ort: "", marke: "", sits: false, q: "" };
      let t = " " + sokNorm(text).replace(/\b(\d{1,2}) (000|500)\b/g, "$1$2").split(" ").map(rattaOrd).join(" ") + " ";
      t = t.replace(/ r ?([45])(?= )/, " renault $1");
      const ta = (re, f) => { t = t.replace(re, (...m) => { f(m); return " "; }); };
      ta(/ (\d{4}) ?mil( ?(per )?ar)?(?= )/, m => { if (VALMIL.includes(Number(m[1]))) u.mil = Number(m[1]); });
      ta(/ (?:under|max|hogst|upp till|maximalt|budget) (\d{4,5}) ?(kr|kronor)?( ?i? ?(per )?man(aden|ad)?)?(?= )/, m => u.max = Number(m[1]));
      if (!u.max) ta(/ (\d{4,5}) ?(kr|kronor)( ?i? ?(per )?man(aden|ad)?)?(?= )/, m => u.max = Number(m[1]));
      if (!u.max) ta(/^ (\d{2,3}00) $/, m => { if (Number(m[1]) >= 2000 && Number(m[1]) <= 20000) u.max = Number(m[1]); });   // bara ett belopp: "4000"
      if (t.match(SITSORD)) { u.sits = true; t = t.replace(SITSORD, " "); }
      ta(/ (laddhybrid(er|bil|bilar)?|plug ?in ?hybrid(er)?|phev)(?= )/, () => u.driv = "Laddhybrid");
      if (!u.driv) ta(/ (elbil(ar|en)?|eldriv(en|na)|el|ev(?! \d))(?= )/, () => u.driv = "El");
      if (!u.driv) ta(/ (hybrid(er|bil|bilar)?|elhybrid(er)?)(?= )/, () => u.driv = "Hybrid");
      if (!u.driv) ta(/ (bensin|diesel)(bil|bilar|driven)?(?= )/, m => u.driv = m[1] === "diesel" ? "Diesel" : "Bensin");
      ta(/ (suv|suvar|suven|crossover)(?= )/, () => u.kaross = "SUV");
      if (!u.kaross) ta(/ (kombi(bil|bilar)?|herrgardsvagn)(?= )/, () => u.kaross = "Kombi");
      if (!u.kaross) ta(/ (sma ?bil(ar|en)?|liten bil|stadsbil)(?= )/, () => u.kaross = "Småbil");
      if (!u.kaross) ta(/ (familjebil(ar|en)?)(?= )/, () => u.kaross = "SUV,Kombi");
      if (!u.kaross) ta(/ (halvkombi)(?= )/, () => u.kaross = "Halvkombi/sedan");
      if (!_sokOrter) {   // orter där det finns handlare, och länen
        const o = {}; Object.keys(ORT).forEach(x => { const l = LAN[x] || LANEXTRA[x]; if (l) o[sokNorm(x)] = [l, x]; });
        BILAR.forEach(b => b.lan.forEach(l => { if (!/^(Hela Sverige|Okänd ort)$/.test(l) && !o[sokNorm(l)]) o[sokNorm(l)] = [l, l]; }));
        _sokOrter = Object.entries(o).sort((a, b) => b[0].length - a[0].length);
        _sokMarken = [...new Set(BILAR.map(b => b.marke))].map(m => [sokNorm(m), m]).concat([["vw", "Volkswagen"], ["mercedes", "Mercedes-Benz"], ["merca", "Mercedes-Benz"], ["lynk", "Lynk & Co"]].filter(x => BILAR.some(b => b.marke === x[1]))).sort((a, b) => b[0].length - a[0].length);
      }
      const o = _sokOrter.find(([n]) => t.includes(" " + n + " ")); if (o) { u.lan = o[1][0]; u.ort = o[1][1]; t = t.replace(" " + o[0] + " ", " "); }
      const m = _sokMarken.find(([n]) => t.includes(" " + n + " ")); if (m) { u.marke = m[1]; t = t.replace(" " + m[0] + " ", " "); }
      u.q = t.split(" ").filter(x => x && !FYLLORD.has(x)).join(" ");
      u.filter = !!(u.driv || u.kaross || u.max || u.mil || u.lan || u.sits);
      return u;
    }
    // Antal modeller som listan visar för frågan – samma regler som i rita(), med besökarens egna val
    function fragaTraffar(u) {
      const vm = u.mil || VAL.mil, q = [u.q, u.sits && "7 sits"].filter(Boolean).join(" "), k = new Set();
      BILAR.forEach((b, idx) => {
        if (u.driv && b.drivmedel !== u.driv || u.marke && b.marke !== u.marke || u.kaross && !u.kaross.split(",").includes(b.kaross) || u.lan && b.lokal && !b.lan.includes(u.lan)) return;
        if (u.max) { const m = b.milokand || (b.milharledd && vm > b.mil) ? null : manadFor(b, vm); if (m == null || Math.round((m * 36 + b.start + b.forhojd) / 36) + (b.forsakring || 0) + forsKost(b) + hjulKost(b) > u.max) return; }
        if (q && !sokTraff({ ...b, idx }, q)) return;
        k.add(b.mkey);
      });
      return k.size;
    }
    const KATSIDOR = { SUV: "suv", Kombi: "kombi", "Småbil": "smabil", "SUV,Kombi": "familjebil", El: "elbil", Laddhybrid: "laddhybrid", Hybrid: "hybrid", Bensin: "bensin", 3000: "under-3000", 4000: "under-4000" };
    function fragaAdress(u) {
      if (!["driv", "kaross", "max", "mil", "lan", "marke", "sits", "q"].some(n => u[n])) return "alla-bilar.html";
      const satta = ["driv", "kaross", "max", "mil", "lan", "marke", "sits", "q"].filter(n => u[n]);
      if (satta.length === 1 && KATSIDOR[u[satta[0]]]) return "privatleasing-" + KATSIDOR[u[satta[0]]] + ".html";   // egen sida finns
      if (satta.length === 1 && u.marke) return "privatleasing-" + slug(u.marke) + ".html";
      const p = new URLSearchParams(), q = [u.q, u.sits && "7 sits"].filter(Boolean).join(" ");
      if (q) p.set("q", q); ["driv", "marke", "max", "mil", "kaross", "lan"].forEach(n => { if (u[n]) p.set(n, u[n]); });
      return "alla-bilar.html?" + p.toString().replace(/%2C/g, ",");
    }
    const KARTXT = { SUV: "SUV", Kombi: "Kombi", "Småbil": "Småbil", "SUV,Kombi": "Familjebil (SUV och kombi)", "Halvkombi/sedan": "Halvkombi och sedan" };
    const fragaText = u => [u.marke, u.q && `”${u.q}”`, KARTXT[u.kaross], u.driv && { El: "elbil", Laddhybrid: "laddhybrid", Hybrid: "hybrid", Bensin: "bensin", Diesel: "diesel" }[u.driv], u.sits && "7 säten enligt annonsen", u.max && `högst ${u.max.toLocaleString("sv-SE")} kr/mån`, u.mil && milTal(u.mil), u.lan && (u.ort === u.lan ? u.lan : `${u.ort} (${u.lan})`)].filter(Boolean).join(" · ").replace(/^./, c => c.toUpperCase());
    // Sådant som har en egen sida: [mönster, sida, text]
    const AMNEN = [[/\bbegagna(d|de|t)\b/, "begagnad-privatleasing.html", "Begagnad privatleasing"], [/\b(korttid\w*|kort tid|(6|12|18|24) ?(man|manader|manad))\b/, "korttidsleasing.html", "Korttidsleasing (12 och 24 månader)"],
      [/\b(utan|ingen|noll|0 kr) (kontant)?insats\b|\binsatsfri\w*/, "privatleasing-utan-insats.html", "Privatleasing utan insats"], [/\bkampanj(er|en)?\b/, "kampanjer.html", "Kampanjer just nu"]];
    const amne = text => { const n = sokNorm(text).split(" ").map(rattaOrd).join(" "), a = AMNEN.find(([re]) => re.test(n)); return a && { href: a[1], text: a[2], info: "" }; };
    // Inget passar: närmaste sökning som ger träffar – utan okända ord, sedan utan pristak, ort, körsträcka, drivmedel och kaross
    function narmaste(text, filter) {
      const a = amne(text); if (a) return a;
      const u = tolkaFraga(text); for (const n in filter) if (filter[n] && !u[n]) u[n] = filter[n];
      const prov = [u, { ...u, q: "" }, { ...u, max: 0 }, { ...u, lan: "", ort: "" }, { ...u, mil: 0 }, { ...u, q: "", max: 0, lan: "", ort: "", mil: 0 }, { ...u, q: "", max: 0, lan: "", ort: "", mil: 0, driv: "", kaross: "", sits: false }];
      for (const x of prov) if (x.driv || x.kaross || x.max || x.mil || x.lan || x.sits || x.marke || x.q && x.q !== u.q) { const n = fragaTraffar(x); if (n) return { href: fragaAdress(x), text: fragaText(x), info: n + (n === 1 ? " modell" : " modeller") }; }
      return null;
    }
    // Förslag medan man skriver: [{ href, text, info }]
    function sokForslag(text) {
      const tt = sokTat(text), ut = []; if (tt.length < 2) return ut;
      const am = amne(text); if (am) return [am];
      const u = tolkaFraga(text), namn = k => helnamn(MODELLER[k][0].marke, MODELLER[k][0].mnamn);
      if (u.filter) { const n = fragaTraffar(u); if (n) ut.push({ href: fragaAdress(u), text: fragaText(u), info: n + (n === 1 ? " modell" : " modeller") }); }
      if (!u.filter || u.q) {
        const n = sokNorm(text).split(" ").map(rattaOrd).join(" "), tt = sokTat(n), traff = k => { const a = sokTat(namn(k)), b = sokTat(MODELLER[k][0].mnamn), v = tt.replace(/^vw/, "volkswagen"); return b === v || a === v ? 0 : b.startsWith(v) ? 1 : a.startsWith(v) ? 2 : v.length > 2 && a.includes(v) || n.split(" ").every(o => (" " + sokNorm(namn(k))).includes(" " + (SOKORD[o] || o))) ? 3 : 9; };
        const marke = [...new Set(BILAR.map(b => b.marke))].filter(m => sokTat(m).startsWith(tt === "vw" ? "volkswagen" : tt)).slice(0, 2);
        marke.forEach(m => { const n = new Set(BILAR.filter(b => b.marke === m).map(b => b.mkey)).size; ut.push({ href: "privatleasing-" + slug(m) + ".html", text: "Alla " + m, info: n + (n === 1 ? " modell" : " modeller") }); });
        Object.keys(MODELLER).map(k => [traff(k), k]).filter(x => x[0] < 9).sort((a, b) => a[0] - b[0] || MODELLER[b[1]].length - MODELLER[a[1]].length).slice(0, 6 - ut.length)
          .forEach(([, k]) => { const s = modellSammanfattning(k).bast; ut.push({ href: s.msida, text: namn(k), info: s.milokand ? "" : "från " + kr(s.eff) + "/mån" }); });
      }
      return ut;
    }

    // ---------- Mina val: körsträcka, försäkring och vinterhjul som besökaren anger en gång ----------
    // Sparas bara i webbläsaren (jp_val) och gäller i listorna, på modellsidorna och i Jämför bilar.
    // Fler mil räknas bara med säljarens eget pris. Försäkring och vinterhjul är besökarens egna belopp och används bara där annonsen inte själv anger något.
    const VALMIL = [1000, 1500, 2000, 2500, 3000], belopp = x => Math.min(9999, Math.max(0, Math.round(Number(x)) || 0));
    const VAL = { mil: 1000, fors: 0, hjul: 0 };
    function lasVal() {
      let v = {}; try { v = JSON.parse(localStorage.getItem("jp_val") || "null") || { fors: localStorage.getItem("jp_fors") }; } catch (e) {}   // jp_fors = det äldre försäkringsfältet
      VAL.mil = VALMIL.includes(Number(v.mil)) ? Number(v.mil) : 1000; VAL.fors = belopp(v.fors); VAL.hjul = belopp(v.hjul);
    }
    lasVal();
    function sparaVal() { try { localStorage.setItem("jp_val", JSON.stringify(VAL)); localStorage.removeItem("jp_fors"); } catch (e) {} }
    // Ingår vinterhjul? "i" = ja, "t" = tillkommer, "" = står inte. Rubriken och annonsens adress räknas också ("inkl vinterhjul").
    const hjulLage = b => b.vinterhjul || (/(\bink[l.]*|\bfria)[ \-&a-zåäö]{0,14}vinterhjul|vinterhjul[ \-&a-zåäö]{0,16}ing[aå]r/i.test((b.rubrik || "") + " " + (b.bilweb ? b.url.split("/").pop() : "")) ? "i" : b.hedin ? "t" : "");
    const hjulKost = b => !VAL.hjul || hjulLage(b) === "i" ? 0 : b.vinterpris || VAL.hjul;
    const forsKost = b => b.forsakring ? 0 : VAL.fors;          // det som läggs till – obligatorisk försäkring ligger redan i priset
    const milTal = n => n.toLocaleString("sv-SE") + " mil/år";
    const valTillagg = () => [VAL.fors && `försäkring ${VAL.fors.toLocaleString("sv-SE")} kr`, VAL.hjul && `vinterhjul ${VAL.hjul.toLocaleString("sv-SE")} kr`].filter(Boolean);

    // Modeller som bytt adress (samma lista som 301-reglerna i site/.htaccess): gamla länkar och sparade bilar följer med
    const BYTTNAMN = {"audi-a2":"audi-a2-e-tron","renault-4":"renault-4-e-tech","citroen-e-c3-aircross":"citroen-c3-aircross","byd-seal-u-dm-i":"byd-seal-u","audi-e-tron":"audi-q4-e-tron","ds-7-crossback":"ds-7","opel-mokka-e":"opel-mokka","nissan-juke-hybrid":"nissan-juke","peugeot-e-5008":"peugeot-5008","dacia-sandero-stepway":"dacia-sandero","byd-seal-6-dm-i-touring":"byd-seal-6","byd-seal-6-touring":"byd-seal-6","byd-atto-3-evo":"byd-atto-3","audi-a3":"audi-a3-sportback","mg-4-ev-urban":"mg-mg4","mini-cooper-s":"mini-cooper","ford-puma":"ford-puma-gen-e","mercedes-benz-c":"mercedes-benz-c-klass","skoda-superb":"skoda-superb-combi","alpine":"alpine-a290","opel-corsa-e":"opel-corsa","renault-scenic":"renault-scenic-e-tech","peugeot-e-3008":"peugeot-3008","renault-5":"renault-5-e-tech","toyota-aygo":"toyota-aygo-x","kia-sportage-plug-in-hybrid":"kia-sportage"};
    const giltiga = l => [...new Set((Array.isArray(l) ? l : []).map(k => MODELLER[k] ? k : BYTTNAMN[k]).filter(k => MODELLER[k]))];
    // Jämför bilar sida vid sida: valda modeller sparas bara i webbläsaren (högst 4)
    const JMF = {
      lista() { try { return giltiga(JSON.parse(localStorage.getItem("jp_jamfor") || "[]")).slice(0, 4); } catch (e) { return this._m || []; } },
      spara(l) { this._m = l; try { localStorage.setItem("jp_jamfor", JSON.stringify(l)); } catch (e) {} },
      har(k) { return this.lista().includes(k); },
      vaxla(k) { let l = this.lista(); if (l.includes(k)) l = l.filter(x => x !== k); else { if (l.length >= 4) return false; l.push(k); } this.spara(l); return true; }
    };
    function jmfFalt() {
      let f = document.getElementById("jmffalt");
      const l = JMF.lista();
      if (!l.length || SIDA === "jamforbilar") { if (f) f.remove(); return; }
      if (!f) { f = document.createElement("div"); f.id = "jmffalt"; f.className = "jmffalt"; document.body.appendChild(f); }
      f.innerHTML = `<span><b>${l.length}</b> ${l.length === 1 ? "bil vald" : "bilar valda"}<small>${l.map(k => esc(MODELLER[k][0].mnamn)).join(", ")}</small></span>
        <button type="button" class="lanklik" id="jmfrensa">Rensa</button><a class="cta" href="jamfor-bilar.html">${l.length > 1 ? "Jämför sida vid sida" : "Välj en bil till"}</a>`;
      document.getElementById("jmfrensa").onclick = () => { JMF.spara([]); jmfFalt(); document.querySelectorAll("[data-jmf]").forEach(uppdJmfKnapp); };
    }
    function uppdJmfKnapp(b) {
      const pa = JMF.har(b.dataset.jmf);
      b.classList.toggle("vald", pa); b.setAttribute("aria-pressed", pa);
      b.textContent = b.classList.contains("jmfliten") ? (pa ? "✓ Vald" : "＋ Jämför") : pa ? "✓ Tillagd i jämförelsen" : "＋ Lägg till i jämförelsen";
    }
    document.addEventListener("click", e => {
      const b = e.target.closest("button[data-jmf]"); if (!b) return;
      if (!JMF.vaxla(b.dataset.jmf)) { b.textContent = b.classList.contains("jmfliten") ? "Högst 4 bilar" : "Högst 4 bilar – ta bort en först"; return; }
      document.querySelectorAll("button[data-jmf]").forEach(uppdJmfKnapp); jmfFalt();
    });
    // Lägsta faktiska månadskostnad per modell (insats och avgifter utslagna på 36 mån, bara erbjudanden med känd körsträcka)
    function modellSammanfattning(k) {
      const g = MODELLER[k] || [];
      const rader = g.map(bil => { const m = bil.manad + bil.adm + (bil.forsakring || 0), total = m * 36 + bil.start + bil.forhojd; return { ...bil, m, total, eff: Math.round(total / 36), krmil: bil.milokand ? null : total / (bil.mil * 3) }; });
      const kanda = rader.filter(r => !r.milokand);
      const bast = [...(kanda.length ? kanda : rader)].sort((a, b) => a.eff - b.eff)[0];
      return { rader, bast, antal: rader.length, saljare: new Set(rader.map(r => r.kalla.split(/ \(|,/)[0])).size };
    }

    // Kampanjens slutdatum (ÅÅÅÅ-MM-DD ur annonsen) -> "31 dec" och antal dagar kvar från i dag (negativt = har gått ut)
    const _MANK = ["jan", "feb", "mar", "apr", "maj", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];
    const slutTxt = d => { const [y, m, dd] = d.split("-").map(Number); return dd + " " + _MANK[m - 1] + (y !== new Date().getFullYear() ? " " + y : ""); };
    const dagarKvar = d => { const t = new Date(); t.setHours(0, 0, 0, 0); return Math.round((new Date(d + "T00:00:00") - t) / 864e5); };
    // Fordonsskatt enligt Transportstyrelsens regler (2026): grundbelopp 360 kr/år + koldioxidbelopp; malus de tre första åren för bensin och diesel.
    // Vi har inte CO2-värdet per variant, så bara elbilens belopp anges exakt – övriga får regeln och ett räkneexempel.
    const skattTxt = driv => driv === "El" ? "360 kr/år, alltså 30 kr/mån (grundbeloppet enligt Transportstyrelsen – elbilar har inga koldioxidutsläpp). Tillkommer utöver priset ovan om inget annat står."
      : driv === "Laddhybrid" ? "beror på bilens CO₂-värde. De flesta laddhybrider betalar bara grundbeloppet, 360 kr/år, enligt Transportstyrelsen – kontrollera värdet för den här versionen."
      : driv === "Diesel" ? "beror på bilens CO₂-värde. De tre första åren gäller malus: 360 kr + 107 kr per gram över 75 g/km (132 kr/g över 125), plus miljö- och bränsletillägg för diesel. Fråga säljaren om bilens belopp."
      : "beror på bilens CO₂-värde. De tre första åren gäller malus: 360 kr + 107 kr per gram över 75 g/km (132 kr/g över 125). En bensinbil med 110 g/km betalar 4 105 kr/år. Fråga säljaren om bilens värde.";
    // Filtren skrivs i adressen, så att sidan går att dela och bakåtknappen kommer tillbaka till samma lista
    function sparaFilter() {
      if (!lista || !/^https?:$/.test(location.protocol)) return;
      const p = new URLSearchParams(), satt = (namn, el, std) => { if (el && el.value && el.value !== std) p.set(namn, el.value); };
      if (sok && sok.value.trim()) p.set("q", sok.value.trim());
      satt("driv", drivmedel, _bd.driv || "alla"); satt("marke", markeSel, "alla"); satt("max", maxpris, String(_bd.tak || 0)); if (FORVAL.mil) satt("mil", mil, "1000"); satt("rackvidd", rackSel, "0"); satt("sort", sortera, STDSORT);
      if (FORVAL.kaross && FORVAL.kaross !== _bd.kaross) p.set("kaross", FORVAL.kaross);
      if (FORVAL.lan && FORVAL.lan !== _bd.lan) p.set("lan", FORVAL.lan);
      if (antalVisas > STEGVIS) p.set("visa", antalVisas);
      const q = p.toString().replace(/%2C/g, ",");
      try { history.replaceState(history.state, "", location.pathname + (q ? "?" + q : "") + location.hash); } catch (e) {}
    }
    let karossSel = null;   // rullistan Biltyp i Fler filter, skapas nedan
    const STDSORT = _bd.sort || (sortera && sortera.options.length ? sortera.value : "");
    function tryck(grupp, vald) { grupp.querySelectorAll("button").forEach(x => { x.classList.toggle("vald", vald(x)); x.setAttribute("aria-pressed", vald(x)); }); }
    function rensaFilter() {
      if (sok) sok.value = ""; if (drivmedel) drivmedel.value = _bd.driv || "alla"; if (markeSel) markeSel.value = "alla"; if (maxpris) maxpris.value = _bd.tak || "0";
      if (rackSel) rackSel.value = "0"; if (radieSel) radieSel.value = "0"; if (sortera && STDSORT) sortera.value = STDSORT;
      FORVAL.kaross = _bd.kaross || ""; FORVAL.lan = _bd.lan || ""; if (karossSel) karossSel.value = "";
      if (chips) tryck(chips, x => x.dataset.v === (drivmedel ? drivmedel.value : "alla"));
      antalVisas = STEGVIS; rita(); sparaFilter();
    }
    document.addEventListener("click", e => { if (e.target.closest("[data-rensafilter]")) { rensaFilter(); tillResultat(); } });
    // Fokus till resultatraden, inte sökfältet: annars öppnas telefonens tangentbord över listan
    function tillResultat() { if (summary) { summary.tabIndex = -1; summary.focus({ preventScroll: true }); if (summary.getBoundingClientRect().top < 70) summary.scrollIntoView({ block: "start" }); } }
    // Snabbvalen överst (SUV, Kombi, Elbil …) är vanliga länkar till egna sidor. Filtren som redan är valda följer med i adressen
    // först när någon klickar, så att länkarna i sidan alltid är de rena. Snabbvalet ersätter filtret av samma sort.
    const SNABBVAL = { suv: "kaross", kombi: "kaross", familjebil: "kaross", smabil: "kaross", elbil: "driv", laddhybrid: "driv", hybrid: "driv", bensin: "driv", "under-3000": "max", "under-4000": "max" };
    function medFilter(e) {
      const a = lista && e.target.closest(".katlankar a[href]"); if (!a) return;
      const ren = a.dataset.ren || a.getAttribute("href"), sort = SNABBVAL[(ren.match(/^privatleasing-(.+)\.html$/) || [])[1]]; if (!sort) return;
      a.dataset.ren = ren;
      const p = new URLSearchParams(), nu = new URLSearchParams(location.search), bas = { driv: _bd.driv, max: _bd.tak, kaross: _bd.kaross, lan: _bd.lan };
      ["q", "driv", "marke", "max", "mil", "rackvidd", "sort", "kaross", "lan"].forEach(n => { const v = nu.get(n) || bas[n]; if (v && v !== "0" && v !== "alla" && n !== sort) p.set(n, v); });
      if (sort === "driv" && !/-elbil\./.test(ren)) p.delete("rackvidd");   // räckvidd gäller bara elbilar
      const q = p.toString().replace(/%2C/g, ","); a.setAttribute("href", ren + (q ? "?" + q : ""));
    }
    document.addEventListener("click", medFilter, true); document.addEventListener("auxclick", medFilter, true);
    // Ta bort ett enskilt filter (brickorna ovanför listan och förslagen när listan är tom)
    function taBortFilter(id) {
      if (id === "q" && sok) sok.value = "";
      if (id === "driv" && drivmedel) { drivmedel.value = _bd.driv || "alla"; if (chips) tryck(chips, x => x.dataset.v === drivmedel.value); }
      if (id === "marke" && markeSel) markeSel.value = "alla";
      if (id === "max" && maxpris) maxpris.value = _bd.tak || "0";
      if (id === "rackvidd" && rackSel) rackSel.value = "0";
      if (id === "kaross") { FORVAL.kaross = _bd.kaross || ""; if (karossSel) karossSel.value = ""; }
      if (id === "lan") FORVAL.lan = _bd.lan || "";
      if (id === "plats") { sparaPlats(null); if (postIn) postIn.value = ""; visaPlats(); }
      antalVisas = STEGVIS; rita(); sparaFilter();
    }
    document.addEventListener("click", e => {
      const x = e.target.closest("[data-tabort]"); if (x) { taBortFilter(x.dataset.tabort); tillResultat(); return; }
      if (e.target.closest("[data-stangfilter]")) { document.querySelectorAll("details.flerfilter").forEach(d => d.open = false); if (summary) { tillResultat(); summary.scrollIntoView({ block: "start" }); } }
    });
    // Hjälpfunktioner: 20865 -> "20 865 kr", 0.384 -> "38 %"
    const kr = n => n.toLocaleString("sv-SE") + " kr";
    const pct = x => Math.round(x * 100) + " %";

    // Betyget för ett erbjudande, utifrån andelen av nypriset.
    function betyg(andel) {
      if (andel == null) return null;
      if (andel < 0.40) return { klass: "mb", text: "Mycket bra" };
      if (andel < 0.45) return { klass: "b",  text: "Bra" };
      if (andel < 0.55) return { klass: "ok", text: "OK" };
      return { klass: "d", text: "Dyrt" };
    }

    // Räkna ut månadspriset för den körsträcka man valt.
    // Returnerar null om tillägget inte är känt.
    function manadFor(bil, valdMil) {
      const ingar = bil.mil || 1000;               // okänt? anta 1 000 mil
      let pris = null;
      if (valdMil <= ingar) pris = bil.manad;      // ingår redan
      else if (bil.mer && bil.mer[valdMil] != null) pris = bil.manad + bil.mer[valdMil];
      return pris == null ? null : pris + bil.adm; // lägg på ev. admin-avgift
    }

    // Huvudfunktionen: körs varje gång man ändrar ett filter.
    // Vad priset på kortet faktiskt innehåller – skriv aldrig "allt inräknat" när annonsen inte anger avgifterna
    const prisInnehall = b => b.insatsokand ? (b.avgokand ? "insats och avgifter: fråga handlaren" : "insats: fråga handlaren") : b.avgokand ? (b.forhojd ? "med insats · avgifter: fråga handlaren" : "avgifter: fråga handlaren") : (b.forhojd ? "insats och avgifter inräknade" : "avgifter inräknade");
    function rita() {
      const text = sok ? sok.value.trim().toLowerCase() : "";
      const valdMil = mil ? Number(mil.value) : 1000;

      // 1) Räkna fram pris och andel för varje bil
      let rader = BILAR.map(bil => {
        // fler mil än annonsen: bara säljarens eget pris räknas (inte vid okänd körsträcka eller märkets tillägg på härledd körsträcka)
        const m = valdMil > 1000 && (bil.milokand || (bil.milharledd && valdMil > bil.mil)) ? null : manadFor(bil, valdMil);
        const leasing = m == null ? null : m * 36 + bil.start + bil.forhojd;   // allt du betalar till leasingbolaget
        const tillagg = (bil.forsakring || 0) + forsKost(bil) + hjulKost(bil);   // obligatorisk försäkring (vissa märken) + besökarens egna val
        const total = leasing == null ? null : leasing + tillagg * 36;
        const andel = leasing != null && bil.nypris ? leasing / bil.nypris : null;
        return { ...bil, m, total, andel, eff: leasing == null ? null : Math.round(leasing / 36) + tillagg, idx: BILAR.indexOf(bil) };
      });

      // 1b) Topp 5 överst: bästa erbjudandet per populär modell (räknas på alla bilar, oberoende av filtren)
      { const tp = document.getElementById("topp"); if (tp && !tp.children.length) { try { ritaTopp(); } catch (err) {} } }
      if (!lista) return;

      // 2) Filtrera
      const tak = maxpris ? Number(maxpris.value) || 0 : 0;
      const radie = radieSel ? Number(radieSel.value) || 0 : 0;
      const rv = rackSel ? Number(rackSel.value) || 0 : 0;
      // utan = ett filter att bortse från, så att vi kan säga hur många modeller som kommer fram om det tas bort
      const passar = utan => b =>
        (utan === "rackvidd" || !rv || (b.rackvidd && b.rackvidd >= rv)) &&
        (!drivmedel || (utan === "driv" ? !_bd.driv || b.drivmedel === _bd.driv : drivmedel.value === "alla" || b.drivmedel === drivmedel.value)) &&
        (SIDMARKE ? b.marke === SIDMARKE : (utan === "marke" || !markeSel || markeSel.value === "alla" || b.marke === markeSel.value)) &&
        (tak0 => !tak0 || (b.eff != null && !b.milokand && b.eff <= tak0))(utan === "max" ? Number(_bd.tak) || 0 : tak) &&
        (k => !k || k.split(",").includes(b.kaross))(utan === "kaross" ? _bd.kaross : FORVAL.kaross) &&
        (l => !l || !b.lokal || b.lan.includes(l))(utan === "lan" ? _bd.lan : FORVAL.lan) &&
        (SIDA !== "kampanjer" || (b.andel != null && b.andel < 0.45)) &&
        (utan === "plats" || !radie || !MINPLATS || !b.orter || avstand(b) <= radie) &&
        (!tillvalIn || tillvalIn.value === "alla" || (tillvalIn.value === "bygg" ? b.tillval === "alla" : b.tillval !== "alla")) &&
        (utan === "q" || !text || sokTraff(b, text));
      const allaRader = rader;
      rader = rader.filter(passar());

      // 3) Sortera (bilar där något värde saknas hamnar sist)
      const big = Number.MAX_SAFE_INTEGER;
      const s = sortera ? sortera.value : "andel";
      if (s === "andel") rader.sort((a, b) => (a.andel ?? big) - (b.andel ?? big));
      if (s === "total") rader.sort((a, b) => (a.total ?? big) - (b.total ?? big));
      if (s === "manad") rader.sort((a, b) => (a.m ?? big) - (b.m ?? big));
      if (s === "marke") rader.sort((a, b) => (a.marke + a.modell).localeCompare(b.marke + b.modell, "sv"));

      // 3b) Ren jämförelse: ett kort per modell, med modellens billigaste erbjudande (som matchar filtren) som "från"-pris
      const grupper = {};
      rader.forEach(r => (grupper[r.mkey] = grupper[r.mkey] || []).push(r));
      const kmp = (a, b) => s === "andel" ? (a.andel ?? big) - (b.andel ?? big) : s === "total" ? (a.total ?? big) - (b.total ?? big)
        : s === "marke" ? (a.marke + a.mnamn).localeCompare(b.marke + b.mnamn, "sv") : (a.m ?? big) - (b.m ?? big);
      const modellRader = Object.values(grupper).map(g => {
        const kg = g.filter(x => !x.milokand);
        const medpris = kg.filter(x => x.m != null);
        const bill = [...(medpris.length ? medpris : kg.length ? kg : g)].sort((a, b) => (a.total ?? big) - (b.total ?? big) || (a.m ?? big) - (b.m ?? big))[0];
        const ok = g.filter(x => x.milokand && x.eff != null).map(x => x.eff), okl = ok.length ? Math.min(...ok) : null;
        return { ...bill, lagre: !bill.milokand && bill.eff != null && okl != null && okl < bill.eff ? okl : null, antal: g.length, handlare: new Set(g.map(x => x.kalla.split(/ \(|,/)[0])).size, maxm: Math.max(...g.map(x => x.m ?? 0)) };
      }).sort((a, b) => (s === "marke" ? 0 : (a.milokand ? 1 : 0) - (b.milokand ? 1 : 0)) || kmp(a, b));   // okänd körsträcka kan inte bli billigast

      // 4) Sammanfattningen överst
      const minst = (lista, falt) => lista.filter(r => r[falt] != null).sort((a, b) => a[falt] - b[falt])[0];
      const bast = minst(rader, "andel");
      const billigast = minst(rader.filter(r => !r.milokand), "total") || minst(rader, "total");
      const billigastEl = minst(rader.filter(r => r.drivmedel === "El"), "total");
      const namn = b => b ? helnamn(b.marke, b.modell) : "";
      const sortTxt = { total: "billigast först", manad: "lägst månadshyra först", andel: "mest bil för pengarna först", marke: "i bokstavsordning" }[s] || "billigast först";
      const aktiva = [text && ["q", `”${sok.value.trim()}”`], drivmedel && drivmedel.value !== "alla" && drivmedel.value !== _bd.driv && ["driv", drivmedel.value], markeSel && markeSel.value !== "alla" && ["marke", markeSel.value],
        FORVAL.kaross && FORVAL.kaross !== _bd.kaross && ["kaross", FORVAL.kaross.split(",").join(", ")], FORVAL.lan && FORVAL.lan !== _bd.lan && ["lan", FORVAL.lan],
        tak && tak !== Number(_bd.tak) && ["max", "Högst " + kr(tak) + "/mån"], rv && ["rackvidd", `Minst ${rv} km räckvidd`],
        radieSel && radie && MINPLATS && ["plats", `Inom ${radie / 10} mil från ${MINPLATS.text}`]].filter(Boolean);
      const antalFler = aktiva.filter(([id]) => id !== "q" && id !== "driv").length;
      document.querySelectorAll(".filterantal").forEach(x => x.textContent = antalFler ? ` (${antalFler})` : "");
      document.querySelectorAll("[data-stangfilter]").forEach(x => x.textContent = modellRader.length ? `Visa ${modellRader.length} ${modellRader.length === 1 ? "modell" : "modeller"}` : "Inga modeller – se förslag");
      // Tom lista: vilka enskilda filter kan tas bort för att få träffar? Flest modeller först.
      const slapp = modellRader.length ? [] : aktiva.map(([id, t]) => [id, t, new Set(allaRader.filter(passar(id)).map(b => b.mkey)).size]).filter(x => x[2]).sort((a, b) => b[2] - a[2]);
      const utanPris = valdMil > 1000 ? modellRader.filter(r => r.m == null).length : 0;
      const medVal = b => [forsKost(b) && "din försäkring", hjulKost(b) && "vinterhjul"].filter(Boolean).join(" och ");
      if (summary) summary.innerHTML = `<p class="antalrad">${modellRader.length ? `<b>${modellRader.length}</b> ${modellRader.length === 1 ? "modell" : "modeller"} · ${sortTxt}` : "<b>0</b> modeller"}${modellRader.length ? ` <button type="button" class="lanklik" data-dela="lista">Dela listan</button>` : ""}${rv && modellRader.length ? `<br>Bara elbilar där annonsen anger räckvidd (WLTP) är med.` : ""}${utanPris ? `<br>${modellRader.length - utanPris} av modellerna har pris för ${milTal(valdMil)}. Övriga visas sist – där anger ingen säljare det priset.` : ""}</p>${aktiva.length ? `<div class="valdafilter" role="group" aria-label="Valda filter">${aktiva.map(([id, t]) => `<button type="button" data-tabort="${id}" aria-label="Ta bort filtret ${esc(t)}">${esc(t)}<span aria-hidden="true">×</span></button>`).join("")}${aktiva.length > 1 ? `<button type="button" class="rensaalla" data-rensafilter>Rensa alla</button>` : ""}</div>` : ""}`;

      // 5) Bygg ett kort per bil
      const visaN = modellRader.length - antalVisas <= 3 ? modellRader.length : antalVisas;   // en till tre sista visas direkt i stället för bakom en knapp
      if (visaMer) {
        const kvar = modellRader.length - visaN;
        visaMer.hidden = kvar <= 0;
        visaMer.textContent = `Visa fler modeller (${kvar} till)`;
      }
      lista.innerHTML = modellRader.slice(0, visaN).map((b, i) => {
        const bt = betyg(b.andel);
        const visaRank = s !== "marke" && !b.milokand && (s === "andel" ? b.andel != null : b.total != null);
        const ms = MODELLER[b.mkey] ? modellSammanfattning(b.mkey) : null;
        if (ms) { b.antal = ms.antal; b.handlare = ms.saljare; }
        const flera = b.antal > 1, handl = esc(b.kalla.split(/ \(|,/)[0]);
        const huvudlank = flera ? b.msida : ut(b.url), ny = flera ? "" : ` target="_blank" rel="${rel(b.url)}"`;
        return `
        <article class="car">
          <a class="piclink" href="${huvudlank}"${ny}>${b.drivmedel === "El" ? `<span class="elbadge">⚡<b>100% EL</b></span>` : ""}${b.foto ? `<img class="pic" src="${bildUrl(b, "", 600)}" alt="${b.marke} ${b.mnamn}" loading="lazy">` : `<div class="pic ingen"><b>${esc(helnamn(b.marke, b.mnamn))}</b><small>Bild kommer</small></div>`}</a>
          <div>
            <div class="brand">${visaRank ? `<span class="rank">#${i + 1}</span>` : ""}${b.marke}</div>
            <h3><a href="${b.msida}" style="color:inherit;text-decoration:none">${esc(helnamn(b.marke, b.mnamn))}</a></h3>
            <p class="kortvariant">${b.m == null ? "Annons" : "Billigast"}: ${esc(helnamn(b.marke, b.modell))}<br>hos ${handl}</p><p class="mantal">${b.antal} ${b.antal === 1 ? "erbjudande" : "erbjudanden"}${b.handlare > 1 ? `<span> från ${b.handlare} säljare</span>` : ""}</p>${b.lagre ? `<p class="lagrepris">Lägre annons: <b>${kr(b.lagre)}</b>, mil ej angivna</p>` : ""}
            <button type="button" class="jmfliten ${JMF.har(b.mkey) ? "vald" : ""}" data-jmf="${b.mkey}" aria-pressed="${JMF.har(b.mkey)}" aria-label="Jämför ${esc(helnamn(b.marke, b.mnamn))}">${JMF.har(b.mkey) ? "✓ Vald" : "＋ Jämför"}</button>
          </div>
          <div class="price">
            ${b.m != null
              ? `<small class="fran">${flera ? "Från" : "Pris"}</small><div class="month">${kr(b.eff)}/mån<sup class="fn"><a href="#villkor">1</a></sup></div><div class="effpris${b.avgokand ? " obs" : ""}">${prisInnehall(b)}${medVal(b) ? ` · även ${medVal(b)}` : ""}</div><div class="total">${kr(b.total)} totalt på 36 mån</div>`
              : `<div class="month">${kr(b.manad)}/mån</div><div class="total">${b.milokand ? "Körsträckan står inte i annonsen" : `vid ${b.mil.toLocaleString("sv-SE")} mil/år`} · pris för ${valdMil.toLocaleString("sv-SE")} mil: fråga handlaren</div>`}
            <div class="kortpiller"><span class="antalerb">${b.antal} ${b.antal === 1 ? "erbjudande" : "erbjudanden"}${b.handlare > 1 ? ` · ${b.handlare} säljare` : ""}</span><span>36 mån</span><span>${b.milokand ? "Körsträcka: fråga handlaren" : (b.m != null ? Math.max(valdMil, b.mil) : b.mil).toLocaleString("sv-SE") + " mil/år"}</span></div>
            ${flera
              ? `<a class="cta" href="${b.msida}">Se alla ${b.antal} erbjudanden</a>`
              : `<a class="cta" href="${ut(b.url)}" target="_blank" rel="${rel(b.url)}">Till erbjudandet</a><a class="ext" href="${b.msida}">Om ${esc(b.mnamn)}</a>`}${arAff(b.url) ? `<small class="annons">Annonslänk</small>` : ""}
            <button type="button" class="jmfval ${JMF.har(b.mkey) ? "vald" : ""}" data-jmf="${b.mkey}" aria-pressed="${JMF.har(b.mkey)}">${JMF.har(b.mkey) ? "✓ Tillagd i jämförelsen" : "＋ Lägg till i jämförelsen"}</button>
          </div>
          <div class="tags">
            <span class="tag ${b.drivmedel === "El" ? "el" : ""}">${b.drivmedel}</span>

            ${platstagg(b)}
            ${b.forhojd ? `<span class="tag warn">${kr(b.forhojd)} vid start</span>` : b.insatsokand ? `<span class="tag">Insats: fråga handlaren</span>` : ""}
          </div>
          ${flera ? "" : `<details class="mer"><summary>Avgifter, villkor och källa</summary>
          <div class="tags">
            <span class="tag">36 mån · ${b.mil.toLocaleString("sv-SE")} mil/år ingår</span>
            ${b.forhojd ? `<span class="tag warn">Engångsbelopp vid start: ${kr(b.forhojd)}</span>` : ""}
            ${b.start || b.adm ? `<span class="tag warn">Avgifter: ${kr(b.start)} start${b.adm ? " + " + b.adm + " kr/mån" : ""}</span>` : ""}
            <span class="tag">${b.service === null ? "Service: se villkor" : b.service ? "Service ingår" : "Service ingår inte"}</span>
            <span class="tag ${b.typ === "Märket" ? "" : "warn"}">${b.typ === "Märket" ? "Märkets eget pris" : "Pris från återförsäljare"}</span>
            ${b.cfg && KONFIG[b.cfg] ? `<span class="tag el">Alla tillval med pris</span>` : ""}
          </div>
          ${b.not ? `<div class="source"><b>Obs:</b> ${b.not}</div>` : ""}
          ${b.utr && b.utr.length ? `<details class="utr"><summary>Utrustning som ingår (${b.utr.length})</summary><ul>${b.utr.map(x => `<li>${x}</li>`).join("")}</ul></details>` : ""}
          <div class="source">Nypris ${b.nypris ? kr(b.nypris) : "saknas"} · ${b.kalla} · villkor kontrollerade ${KONTROLL}</div>
          </details>`}
        </article>`;
      }).join("") || `<div class="ingatraff"><p><b>${text ? `Inga träffar på ”${esc(sok.value.trim())}”${aktiva.length > 1 ? " med de valda filtren" : ""}.` : "Inga bilar passar dina val."}</b> ${tak && (valdMil > 1000 || VAL.fors || VAL.hjul) ? `Vi räknar med ${[milTal(valdMil), ...valTillagg()].join(", ")}. ` : ""}${text ? "Kontrollera stavningen eller prova bara märket eller modellen." : tak ? "Prova att höja maxpriset eller ta bort något filter." : "Prova att ta bort något filter."}</p>${(x => x ? `<p>Visa i stället <a href="${esc(x.href)}"><b>${esc(x.text)}</b></a>${x.info ? ` (${x.info})` : ""}</p>` : "")(text && narmaste(text, { driv: drivmedel && drivmedel.value !== "alla" ? drivmedel.value : "", marke: SIDMARKE || (markeSel && markeSel.value !== "alla" ? markeSel.value : ""), max: tak, kaross: FORVAL.kaross, lan: FORVAL.lan, ort: FORVAL.lan }))}${tak && (valdMil > 1000 || VAL.fors || VAL.hjul) ? `<button type="button" class="visamer" data-nollval>Räkna utan mina val</button>` : ""}${aktiva.length > 1 && slapp.length ? `<div class="slapp"><p>Ta bort ett filter så får du träffar:</p>${slapp.slice(0, 4).map(([id, t, n]) => `<button type="button" data-tabort="${id}"><span>Ta bort <b>${esc(t)}</b></span><span>${n} ${n === 1 ? "modell" : "modeller"}</span></button>`).join("")}</div>` : ""}<button type="button" class="visamer" data-rensafilter>Rensa filter och visa alla</button></div>`;
    }

    // Bildkällor: en rad per foto. Licenserna kräver att fotografen nämns,
    // men det räcker att det görs samlat här i stället för på varje kort.
    // Foton som frilagts och lagts på studiobakgrund (bearbetade enligt licensen)
    const FRILAGDA = new Set(["a3", "a3sedan", "a5", "a5avant", "aygox", "bayon", "bmw120", "bz4x", "chr", "cla", "clasb", "corollacross", "corollats", "cupraleon", "ec40", "eclass", "elroq", "enyaq", "enyaqc", "epiq", "ev2", "ev3", "ev4", "ex30", "ex40", "ex60", "fabia", "glb", "glc", "golfsc", "i20", "ibiza", "id3", "id4", "id7", "id7t", "juke", "karoq", "kodiaq", "kona", "leon", "mazda6e", "mg4", "micra", "octaviac", "p2008", "p3008", "p5008", "pol4", "q6", "qashqai", "r5", "rav4", "raval", "sandero", "seal6", "superb", "tavascan", "terramar", "yaris", "yariscross", "ioniq3", "ioniq5", "leaf", "kuga", "r4", "mg4urban", "xtrail", "zafira", "mgs6", "c4", "ec3", "clio", "ds7", "sealu", "a2etron", "cooper", "seal6t", "a6etron", "q5", "q8", "jogger", "ariya", "rafale", "a6", "octavia", "tcross", "mache", "niro", "captur", "a6allroad", "x1", "cklass", "corsa", "l03", "ix3", "pumagene", "hrv", "q3", "x3", "puma", "countryman", "cle", "p208", "swift", "vitara", "bigster", "zrv", "ev6", "bmw5", "ix", "seal", "dfsk500", "dfske5", "jazz", "lynk01", "lynk08", "mazda2", "cx30", "cx60", "eqe", "gls", "astra", "forester", "uncharted", "evitara", "es90", "g6", "c10", "b05", "arona", "corolla", "outback", "eoutback", "aceman", "b10", "capri", "duster", "explorer", "frontera", "idcross", "idpolo", "idtiguan", "k4", "k4sw", "kamiq", "m3", "my", "pe2008", "scenic", "seltos", "t03", "xc60", "c3aircross", "c5aircross", "ev5", "gla", "grandland", "ioniq9", "ix1", "mgs5", "mokka", "outlander", "p408", "polo", "santafe", "sorento", "sportage", "stonic", "taigo", "tayron", "tiguan", "troc", "tucson", "v60", "xc90"]);
    // Bilbilder från tillverkarna (nyckel = bildnamnet): [upphov, sidan bilden kommer från]. Se kalla/bildkallor.tsv.
    const BILDKALLOR = {"striker": ["Dacia", "https://www.dacia.se/bilar/striker"], "smart5": ["smart", "https://se.smart.com/sv/models/hashtag-five/"], "bmwi3": ["BMW", "https://www.bmw.se/sv/all-models.html"], "golf": ["Volkswagen", "https://www.volkswagen.se/sv/modeller/golf.html"], "golfsc": ["Volkswagen", "https://www.volkswagen.se/sv/modeller/golf-sportscombi.html"], "id3": ["Volkswagen", "https://www.volkswagen.se/sv/modeller/id3.html"], "id4": ["Volkswagen", "https://www.volkswagen.se/sv/modeller/id4.html"], "id7": ["Volkswagen", "https://www.volkswagen.se/sv/modeller/id7.html"], "id7t": ["Volkswagen", "https://www.volkswagen.se/sv/modeller/id7-tourer.html"], "idcross": ["Volkswagen", "https://www.volkswagen.se/sv/modeller/id-cross.html"], "idpolo": ["Volkswagen", "https://www.volkswagen.se/sv/modeller/id-polo.html"], "idtiguan": ["Volkswagen", "https://www.volkswagen.se/sv/modeller/id-tiguan.html"], "passat": ["Volkswagen", "https://www.volkswagen.se/sv/modeller/passat.html"], "polo": ["Volkswagen", "https://www.volkswagen.se/sv/modeller/polo.html"], "tcross": ["Volkswagen", "https://www.volkswagen.se/sv/modeller/t-cross.html"], "troc": ["Volkswagen", "https://www.volkswagen.se/sv/modeller/t-roc.html"], "taigo": ["Volkswagen", "https://www.volkswagen.se/sv/modeller/taigo.html"], "tayron": ["Volkswagen", "https://www.volkswagen.se/sv/modeller/tayron.html"], "tiguan": ["Volkswagen", "https://www.volkswagen.se/sv/modeller/tiguan.html"], "elroq": ["Škoda Auto", "https://www.skoda-storyboard.com/en/skoda-model/elroq/"], "enyaq": ["Škoda Auto", "https://www.skoda.se/modeller/enyaq/enyaq"], "enyaqc": ["Škoda Auto", "https://www.skoda.se/modeller/enyaq/enyaq-coupe-rs"], "epiq": ["Škoda Auto", "https://www.skoda.se/modeller/epiq/epiq"], "fabia": ["Škoda Auto", "https://www.skoda.se/modeller/fabia/fabia"], "kamiq": ["Škoda Auto", "https://www.skoda.se/modeller/kamiq/kamiq"], "karoq": ["Škoda Auto", "https://www.skoda.se/modeller/karoq/karoq"], "kodiaq": ["Škoda Auto", "https://www.skoda.se/modeller/kodiaq/kodiaq"], "octavia": ["Škoda Auto", "https://www.skoda-storyboard.com/en/skoda-model/octavia/"], "octaviac": ["Škoda Auto", "https://www.skoda-storyboard.com/en/skoda-model/octavia/"], "peaq": ["Škoda Auto", "https://www.skoda.se/modeller/peaq/peaq"], "superb": ["Škoda Auto", "https://www.skoda.se/modeller/superb-combi/superb-combi"], "a2etron": ["Audi AG", "https://www.audi-mediacenter.com/en/audi-a2-e-tron-17954"], "a3": ["Audi AG", "https://www.audi-mediacenter.com/en/audi-a3-sportback-15"], "a3sedan": ["Audi AG", "https://www.audi-mediacenter.com/en/audi-a3-sedan-14"], "a5": ["Audi AG", "https://www.audi-mediacenter.com/en/audi-a5-sedan-16091"], "a5avant": ["Audi AG", "https://www.audi-mediacenter.com/en/audi-a5-avant-16092"], "a6": ["Audi AG", "https://www.audi-mediacenter.com/en/audi-a6-sedan-16598"], "a6allroad": ["Audi AG", "https://www.audi-mediacenter.com/en/audi-a6-allroad-18009"], "a6etron": ["Audi AG", "https://www.audi-mediacenter.com/en/audi-a6-sportback-e-tron-16110"], "q3": ["Audi AG", "https://www.audi-mediacenter.com/en/audi-q3-suv-16689"], "q4": ["Audi AG", "https://www.audi-mediacenter.com/en/audi-q4-suv-e-tron-13911"], "q5": ["Audi AG", "https://www.audi-mediacenter.com/en/audi-q5-suv-12871"], "q6": ["Audi AG", "https://www.audi-mediacenter.com/en/audi-q6-suv-e-tron-15939"], "q7": ["Audi AG", "https://www.audi-mediacenter.com/en/audi-q7-suv-18005"], "q8": ["Audi AG", "https://www.audi-mediacenter.com/en/audi-q8-suv-10296"], "born": ["CUPRA", "https://www.seat-cupra-mediacenter.com/CUPRA-Brand/presskits/cupra-born-2026"], "formentor": ["CUPRA", "https://www.cupraofficial.se/bilar/formentor"], "leon": ["CUPRA", "https://www.cupraofficial.se/bilar/leon"], "cupraleon": ["CUPRA", "https://www.cupraofficial.se/bilar/leon-sportstourer"], "raval": ["CUPRA", "https://www.seat-cupra-mediacenter.com/CUPRA-Brand/cupra-news/2026/cupra-raval-expands-line-up-new-plus-variant-battery-upgrade"], "tavascan": ["CUPRA", "https://www.seat-cupra-mediacenter.com/CUPRA-Brand/presskits/cupra-tavascan"], "terramar": ["CUPRA", "https://www.cupraofficial.se/bilar/terramar"], "arona": ["SEAT", "https://www.seat.se/bilar/arona"], "ibiza": ["SEAT", "https://www.seat.se/bilar/seat-ibiza"], "ev2": ["Kia", "https://www.kia.com/se/nya-bilar/ev2/upptack/"], "ev3": ["Kia", "https://www.kia.com/se/nya-bilar/ev3/upptack/"], "ev4": ["Kia", "https://www.kia.com/se/nya-bilar/ev4/upptack/"], "ev5": ["Kia", "https://www.kia.com/se/nya-bilar/ev5/upptack/"], "ev6": ["Kia", "https://www.kia.com/se/nya-bilar/ev6/upptack/"], "k4": ["Kia", "https://www.kia.com/se/nya-bilar/k4/upptack/"], "k4sw": ["Kia", "https://www.kia.com/se/nya-bilar/k4/upptack/"], "niro": ["Kia", "https://www.kia.com/de/modelle/niro/entdecken/"], "picanto": ["Kia", "https://www.kia.com/se/nya-bilar/picanto/upptack/"], "seltos": ["Kia", "https://www.kia.com/se/nya-bilar/seltos/upptack/"], "sorento": ["Kia", "https://www.kia.com/se/nya-bilar/sorento-plug-in-hybrid/discover/"], "sportage": ["Kia", "https://www.kia.com/se/nya-bilar/sportage/upptack/"], "stonic": ["Kia", "https://www.kia.com/se/nya-bilar/stonic/upptack/"], "bayon": ["Hyundai", "https://www.hyundai.news/eu/models/suv/bayon.html"], "i20": ["Hyundai", "https://www.hyundai.news/eu/models/i-range/i20.html"], "ioniq3": ["Hyundai", "https://www.hyundai.com/se/sv/bilar/ioniq3.html"], "ioniq5": ["Hyundai", "https://www.hyundai.news/eu/models/electrified/ioniq-5.html"], "ioniq9": ["Hyundai", "https://www.hyundai.news/eu/models/electrified/ioniq-9.html"], "kona": ["Hyundai", "https://www.hyundai.com/se/sv/bilar/kona-hybrid.html"], "santafe": ["Hyundai", "https://www.hyundai.news/eu/models/suv/santa-fe.html"], "tucson": ["Hyundai", "https://www.hyundai.news/eu/models/suv/tucson.html"], "aygox": ["Toyota", "https://www.toyota.se/bilar/aygo-x"], "bz4x": ["Toyota", "https://www.toyota.se/bilar/bz4x"], "bz4xt": ["Toyota", "https://www.toyota.se/bilar/bz4x-touring"], "chr": ["Toyota", "https://www.toyota.se/bilar/c-hr"], "chrplus": ["Toyota", "https://www.toyota.se/bilar/toyota-c-hr-plus"], "corolla": ["Toyota", "https://www.toyota.se/bilar/corolla"], "corollacross": ["Toyota", "https://www.toyota.se/bilar/corolla-cross"], "corollats": ["Toyota", "https://www.toyota.se/bilar/corolla-touring-sports"], "rav4": ["Toyota", "https://www.toyota.se/bilar/rav4"], "yaris": ["Toyota", "https://www.toyota.se/bilar/yaris"], "yariscross": ["Toyota", "https://www.toyota.se/bilar/yaris-cross"], "ec40": ["Volvo Cars", "https://www.bilia.se/bilar/volvo/bilmodeller/volvo-ec40/"], "es90": ["Volvo Cars", "https://www.bilia.se/bilar/volvo/bilmodeller/volvo-es90/"], "ex30": ["Volvo Cars", "https://nybergsbil.se/kampanjer/volvo-ex30"], "ex30cc": ["Volvo Cars", "https://nybergsbil.se/kampanjer/volvo-ex30"], "ex40": ["Volvo Cars", "https://nybergsbil.se/kampanjer/volvo-ex40"], "ex60": ["Volvo Cars", "https://www.bilia.se/bilar/volvo/bilmodeller/volvo-ex60/"], "v60": ["Volvo Cars", "https://www.bilia.se/bilar/volvo/bilmodeller/volvo-v60/"], "xc60": ["Volvo Cars", "https://www.bilia.se/bilar/volvo/bilmodeller/volvo-xc60/"], "xc90": ["Volvo Cars", "https://www.bilia.se/bilar/volvo/bilmodeller/volvo-xc90/"], "pol2": ["Polestar", "https://www.polestar.com/se/polestar-2/"], "pol4": ["Polestar", "https://www.polestar.com/se/polestar-4-models/polestar-4-coupe/"], "lynk01": ["Lynk & Co", "https://www.lynkco.com/sv-se/cars/01"], "lynk08": ["Lynk & Co", "https://www.lynkco.com/sv-se/cars/08"], "mazda2": ["Mazda", "https://www.mazda.se/modeller/mazda2-hybrid/"], "mazda6e": ["Mazda", "https://www.mazda.se/modeller/mazda-6e/"], "cx30": ["Mazda", "https://www.mazda.se/modeller/mazda-cx-30/"], "cx60": ["Mazda", "https://www.mazda.se/modeller/mazda-cx-60/"], "hrv": ["Honda", "https://www.honda.se/cars/new/hr-v-hybrid-2026/overview.html"], "jazz": ["Honda", "https://www.honda.se/cars/new/jazz-hybrid/overview.html"], "zrv": ["Honda", "https://www.honda.se/cars/new/zr-v-hybrid-suv-2026/overview.html"], "eoutback": ["Subaru", "https://www.subaru.se/modeller/e-outback/"], "forester": ["Subaru", "https://www.subaru.se/modeller/forester/"], "uncharted": ["Subaru", "https://www.subaru.se/modeller/uncharted/"], "evitara": ["Suzuki", "https://suzukibilar.se/e-vitara"], "swift": ["Suzuki", "https://suzukibilar.se/swift"], "vitara": ["Suzuki", "https://suzukibilar.se/vitara"], "p2008": ["Peugeot", "https://www.peugeot.se/modeller/2008.html"], "p208": ["Peugeot", "https://www.peugeot.se/modeller/208.html"], "p3008": ["Peugeot", "https://www.peugeot.co.uk/models/new-peugeot-3008/hybrid.html"], "p408": ["Peugeot", "https://www.peugeot.se/modeller/408.html"], "p5008": ["Peugeot", "https://www.peugeot.co.uk/models/new-peugeot-5008/hybrid.html"], "pe2008": ["Peugeot", "https://www.media.stellantis.com/em-en/peugeot/media-library/press-images/634836"], "c3aircross": ["Citroën", "https://www.citroen.se/modeller/c3-aircross.html"], "c4": ["Citroën", "https://www.citroen.se/modeller/c4.html"], "c5aircross": ["Citroën", "https://www.media.stellantis.com/em-en/citroen/media-library/press-images/641970"], "ec3": ["Citroën", "https://www.citroen.se/modeller/e-c3.html"], "astra": ["Opel", "https://www.opel.se/personbilar/astra/oversikt.html"], "corsa": ["Opel", "https://www.opel.se/personbilar/corsa/oversikt.html"], "frontera": ["Opel", "https://www.opel.se/personbilar/frontera/oversikt.html"], "grandland": ["Opel", "https://www.media.stellantis.com/em-en/opel/media-library/press-images/593268"], "mokka": ["Opel", "https://www.opel.se/personbilar/mokka/oversikt.html"], "zafira": ["Opel", "https://www.opel.se/personbilar/zafira-e-life/oversikt.html"], "ds7": ["DS Automobiles", "https://www.dsautomobiles.se/modeller/ds-7/plug-in-hybrid.html"], "r4": ["Renault", "https://www.renault.se/personbilar/elbilar/r4-e-tech-electric"], "r5": ["Renault", "https://www.renault.se/personbilar/elbilar/r5-e-tech-electric"], "captur": ["Renault", "https://www.renault.se/personbilar/bensin-och-mildhybrider/captur"], "clio": ["Renault", "https://www.renault.se/personbilar/bensin-och-mildhybrider/clio"], "rafale": ["Renault", "https://www.renault.se/personbilar/plug-in-hybrider/rafale"], "scenic": ["Renault", "https://www.renault.se/personbilar/elbilar/scenic-e-tech-electric"], "bigster": ["Dacia", "https://www.dacia.se/bilar/bigster"], "duster": ["Dacia", "https://www.dacia.se/bilar/duster"], "jogger": ["Dacia", "https://www.dacia.se/bilar/jogger"], "sandero": ["Dacia", "https://www.dacia.se/bilar/sandero"], "ariya": ["Nissan", "https://www.nissan.se/fordon/fordon-utbud/ariya.html"], "juke": ["Nissan", "https://www.nissan.se/fordon/fordon-utbud/juke.html"], "leaf": ["Nissan", "https://www.nissan.se/cf/fordon/fordon-utbud/leaf"], "micra": ["Nissan", "https://micra.nissan.se/"], "qashqai": ["Nissan", "https://www.nissan.se/fordon/fordon-utbud/qashqai.html"], "xtrail": ["Nissan", "https://www.nissan.se/cf/fordon/fordon-utbud/x-trail"], "outlander": ["Mitsubishi Motors", "https://www.mitsubishi-motors.se/modeller/outlander/"], "capri": ["Ford", "https://hedinautomotive.se/bilar/bilmarken/ford/capri"], "explorer": ["Ford", "https://www.ford.se/bilar/personbilar-och-suver/explorer"], "kuga": ["Ford", "https://hedinautomotive.se/bilar/bilmarken/ford/kuga"], "mache": ["Ford", "https://hedinautomotive.se/bilar/bilmarken/ford/mustang-mach-e"], "puma": ["Ford", "https://hedinautomotive.se/bilar/bilmarken/ford/puma"], "pumagene": ["Ford", "https://hedinautomotive.se/bilar/bilmarken/ford/puma-gen-e"], "aklass": ["Mercedes-Benz", "https://hedinautomotive.se/bilar/bilmarken/mercedes-benz/a-klass"], "cklass": ["Mercedes-Benz", "https://hedinautomotive.se/bilar/bilmarken/mercedes-benz/c-klass-kombi"], "cla": ["Mercedes-Benz", "https://hedinautomotive.se/bilar/bilmarken/mercedes-benz/cla-electric"], "clasb": ["Mercedes-Benz", "https://hedinautomotive.se/bilar/bilmarken/mercedes-benz/cla-shooting-brake"], "cle": ["Mercedes-Benz", "https://hedinautomotive.se/bilar/bilmarken/mercedes-benz/cle"], "eclass": ["Mercedes-Benz", "https://hedinautomotive.se/bilar/bilmarken/mercedes-benz/e-klass"], "eqe": ["Mercedes-Benz", "https://hedinautomotive.se/bilar/bilmarken/mercedes-benz/eqe"], "gla": ["Mercedes-Benz", "https://hedinautomotive.se/bilar/bilmarken/mercedes-benz/gla-electric"], "glb": ["Mercedes-Benz", "https://hedinautomotive.se/bilar/bilmarken/mercedes-benz/glb-electric"], "glc": ["Mercedes-Benz", "https://hedinautomotive.se/bilar/bilmarken/mercedes-benz/glc-electric"], "gls": ["Mercedes-Benz", "https://hedinautomotive.se/bilar/bilmarken/mercedes-benz/gls"], "bmw120": ["BMW", "https://www.bmw.se/sv/alla-modeller/1-serie/bmw-1-serie/bmw-1-serie.html"], "bmw5": ["BMW", "https://www.bmw.se/sv/alla-modeller/5-serie/sedan/bmw-5-serie-Sedan-overblick.html"], "ix": ["BMW", "https://www.bmw.se/sv/alla-modeller/i-series/ix/bmw-ix.html"], "ix1": ["BMW", "https://www.bmw.se/sv/alla-modeller/i-series/ix1/bmw-ix1.html"], "ix2": ["BMW", "https://www.bmw.se/sv/alla-modeller/i-series/ix2/bmw-ix2-oversikt.html"], "ix3": ["BMW", "https://www.bmw.se/sv/alla-modeller/x-serie/ix3/bmw-ix3.html"], "x1": ["BMW", "https://www.bmw.se/sv/alla-modeller/x-serie/x1/bmw-x1.html"], "x3": ["BMW", "https://www.bmw.se/sv/alla-modeller/x-serie/x3/bmw-x3-phev.html"], "aceman": ["MINI", "https://www.mini.se/sv_SE/hem/modeller/helt-elektriska-mini-aceman.html"], "cooper": ["MINI", "https://www.mini.se/sv_SE/hem/modeller/mini-cooper-3-dorrar.html"], "countryman": ["MINI", "https://www.mini.se/sv_SE/hem/modeller/helt-elektriska-mini-countryman.html"], "atto2": ["BYD", "https://www.byd.com/se/electric-cars/atto-2.html"], "atto3": ["BYD", "https://www.byd.com/eu/electric-cars/atto3"], "atto3evo": ["BYD", "https://www.byd.com/se/electric-cars/atto-3-evo.html"], "dolphing": ["BYD", "https://www.byd.com/se/hybrid-cars/dolphin-g-dm-i"], "seal6": ["BYD", "https://www.byd.com/eu/hybrid-cars/seal-6-dm-i"], "seal6t": ["BYD", "https://www.byd.com/se/hybrid-cars/seal-6-dm-i-touring"], "sealu": ["BYD", "https://www.byd.com/se/hybrid-cars/seal-u-dm-i"], "sealion7": ["BYD", "https://www.byd.com/se/electric-cars/sealion-7"], "mg4urban": ["MG Motor", "https://www.mg.se/model/mg4-urban"], "mg4": ["MG Motor", "https://www.mgmotor.de/model/mg4"], "mgs5": ["MG Motor", "https://www.mg.se/model/mgs5-ev"], "mgs6": ["MG Motor", "https://www.mg.se/campaign/mgs6-ev"], "b05": ["Leapmotor", "https://www.leapmotor.net/en-gb/models/b05"], "b10": ["Leapmotor", "https://www.leapmotor.net/en-gb/models/b10"], "c10": ["Leapmotor", "https://www.leapmotor.net/en-gb/models/c10"], "t03": ["Leapmotor", "https://www.leapmotor.net/en-gb/models/t03"], "g6": ["XPENG", "https://www.xpeng.com/se/model/g6"], "l03": ["XPENG", "https://www.xpeng.com/se/model/L03"], "dfske5": ["DFSK", "https://www.dfsk.com/car/e5p"]};
    if (document.getElementById("kallor")) document.getElementById("kallor").innerHTML = [
      ...Object.keys(BILDKALLOR).map(k => { const [av, url] = BILDKALLOR[k]; const bil = BILAR.find(b => b.foto === k);
        return `<li>${bil ? helnamn(bil.marke, bil.mnamn) : k}: bild från <a href="${url}" target="_blank" rel="noopener">${av}</a></li>`; }),
      ...Object.keys(FOTON).filter(k => !BILDKALLOR[k] && BILAR.some(b => b.foto === k)).map(k => {
        const f = FOTON[k], lic = f.lic || "CC BY-SA 4.0"; const bil = BILAR.find(b => b.foto === k);
        return `<li>${bil ? helnamn(bil.marke, bil.mnamn) : k}: <a href="${C + f.fil}" target="_blank" rel="noopener">${f.av}</a>, Wikimedia Commons, <a href="${LICENSER[lic]}" target="_blank" rel="noopener">${lic}</a>, ${FRILAGDA.has(k) ? "frilagd och bearbetad" : "beskuren"}</li>`; })
    ].join("");

    /* ================================================================
       KONFIGURATORN – kunden väljer avtal, tillval och skickar beställningen.
       Steg: 1 Avtal → 2 Utrustning → 3 Dina uppgifter → 4 Sammanfattning
       För bilar som finns i KONFIG (konfig.js) har vi märkets alla tillval
       med exakta priser. För övriga bilar skriver kunden sina önskemål och
       handlaren lämnar pris i avtalet.
       ================================================================ */
    // NÄR SIDAN GÅR LIVE: Jämföra Privatleasing skickar beställningen åt kunden.
    // BESTALLNING_EPOST = Jämföra Privatleasings egen adress (får en kopia av varje beställning).
    // Beställningen går till bestall.php, som skickar den till BESTALLNING_EPOST (eller direkt till handlaren om bilen har fältet handlare
    // och handlaren finns i listan HANDLARE i bestall.php – mottagare bestäms bara på servern).
    // Tom adress = sidan är inte live än, kunden kopierar beställningen själv.
    const BESTALLNING_EPOST = "bestallning@jamforprivatleasing.se";
    // Beställningar skickas av bestall.php på Strato – bara på den riktiga sidan (inte i förhandsvisningen)
    const LIVE = /(^|\.)jamforprivatleasing\.se$/.test(location.hostname);
    const SIDAN_OPPNAD = Date.now();
    const konf = document.getElementById("konf");
    // Stegen byggs per bil: Översikt → (Version) → (Färg) → (Hjul) → Tillval → Dina uppgifter → Sammanfattning
    function byggSteg(bil, cfg) {
      const S = [{ t: "Översikt", typ: "ov", rub: "Översikt och avtal" }];
      if (cfg) {
        const d = { ver: [], farg: [], hjul: [], tv: [] };
        cfg.G.forEach((g, gi) => {
          if (/drivlina|utrustningsnivå|motor/i.test(g.g)) { if (g.v.length > 1) d.ver.push(gi); }
          else if (/färg|lack/i.test(g.g)) d.farg.push(gi);
          else if (/hjul|fälg|däck/i.test(g.g)) d.hjul.push(gi);
          else d.tv.push(gi);
        });
        if (d.ver.length) S.push({ t: "Version", typ: "g", gi: d.ver, rub: "Modellversion och motor" });
        if (d.farg.length) S.push({ t: "Färg", typ: "g", gi: d.farg, rub: "Välj färg", farg: true });
        if (d.hjul.length) S.push({ t: "Hjul", typ: "g", gi: d.hjul, rub: "Välj hjul" });
        S.push({ t: "Tillval", typ: "g", gi: d.tv, rub: "Välj tillval", onsk: true });
      } else S.push({ t: "Tillval", typ: "tv", rub: "Tillval och önskemål" });
      S.push({ t: "Dina uppgifter", typ: "kund", rub: "Dina uppgifter" }, { t: "Sammanfattning", typ: "sum", rub: "Sammanfattning" });
      return S;
    }
    const STEGTEXT = { ov: "Det här ingår, och hur långt du kör per år.", g: "Priset uppdateras direkt när du väljer.", tv: "Välj tillval – priset uppdateras direkt.", kund: "Vi skickar beställningen till handlaren åt dig.", sum: "Kontrollera din beställning innan du skickar den." };
    // Förvalda val: det märket har förvalt (s) eller som ingår (i)
    function standardVal(cfg) {
      const val = {};
      if (cfg) cfg.G.forEach((g, gi) => {
        val[gi] = g.v.map((v, vi) => (v.s || v.i) ? vi : -1).filter(vi => vi >= 0);
        if (!g.m && val[gi].length > 1) val[gi] = [val[gi][0]];
        if (!g.m && !g.o && !val[gi].length) val[gi] = [0];
      });
      return val;
    }
    const sparNyckel = bil => "jp_bygg_" + slug(bil.marke + "-" + bil.modell);
    function lasSparad(bil) { try { return JSON.parse(localStorage.getItem(sparNyckel(bil)) || "null"); } catch (e) { return null; } }
    // Ikon för ett tillval utifrån namnet (egna symboler, inga märkesbilder)
    function tvIkon(n) {
      const I = [[/dragkrok/i, "🪝"], [/kamera|360/i, "📷"], [/fälg|hjul|däck/i, "🛞"], [/vinter|dubb/i, "❄️"], [/värm|klimat|ac\b/i, "🌡️"], [/ljud|högtal|harman|bose|bang|audio/i, "🔊"],
        [/ljus|led|matrix|strålkast/i, "💡"], [/säte|stol|läder|klädsel/i, "💺"], [/tak|panorama|glas/i, "☀️"], [/ruta|tonad|mörkton/i, "🕶️"], [/assist|parker|fil|radar|säkerhet|pilot/i, "🛡️"],
        [/navi|skärm|display|head.?up|infotain/i, "🖥️"], [/ladd|kabel|värmepump|batteri/i, "🔌"], [/service|care|garanti/i, "🔧"], [/paket|pack|edition|line/i, "📦"], [/hyra|leasingavgift/i, "💳"]];
      for (const [r, i] of I) if (r.test(n)) return i;
      return "✚";
    }
    function fargTyp(v) {
      const n = v.n.toLowerCase();
      if (/pärl|pearl|mica|crystal/.test(n)) return "Pärleffekt";
      if (/matt|exclusive|special|individual/.test(n)) return "Specialfärger";
      if (/metall/.test(n)) return "Metallic";
      return Object.values(v.p).some(x => x > 0) ? "Metallic" : "Solid";
    }
    // Vägen med bilen som kör längre ju fler mil du väljer
    const VAGBIL = `<svg viewBox="0 0 120 44" aria-hidden="true"><path d="M8 30c0-5 3-7 8-8l14-3 16-10c3-2 6-3 10-3h22c5 0 9 2 12 5l9 9 10 2c5 1 7 4 7 8v4c0 2-1 3-3 3H11c-2 0-3-1-3-3z" fill="#4C6178"/><path d="M50 11h14v9H36zm18 0h14c3 0 5 1 7 3l6 6H68z" fill="#C9D6E3"/><circle cx="31" cy="36" r="7.5" fill="#1B2431"/><circle cx="31" cy="36" r="3.4" fill="#AEB8C7"/><circle cx="93" cy="36" r="7.5" fill="#1B2431"/><circle cx="93" cy="36" r="3.4" fill="#AEB8C7"/></svg>`;
    function vagHtml(mv, diffs) {
      const i = Math.max(0, mv.indexOf(K.mil)), n = mv.length;
      const pos = n > 1 ? i / (n - 1) * 100 : 0;
      return `<div class="kvag"><div class="vagbana"><div class="vagbil" id="vagbil" style="left:calc(${pos}% * .8)">${VAGBIL}</div></div>
        ${n > 1 ? `<input type="range" id="kmilr" min="0" max="${n - 1}" step="1" value="${i}" aria-label="Körsträcka per år">` : ""}
        <div class="vagetiketter" style="grid-template-columns:repeat(${n},1fr)">${mv.map((m, j) => `<button type="button" data-mil="${j}" class="${j === i ? "vald" : ""}"><span>${m.toLocaleString("sv-SE")} mil/år</span><b>${diffs[j] ? plus(diffs[j]) : "+0 kr/mån"}</b></button>`).join("")}</div></div>`;
    }
    const RUBRIK = [["Välj ditt avtal", "Avtalstid och hur långt du kör per år."], ["Utrustning och tillval", "Välj det du vill ha – priset uppdateras direkt."], ["Dina uppgifter", "Vi skickar beställningen till handlaren åt dig."], ["Sammanfattning", "Kontrollera din beställning innan du skickar den."]];
    // Ungefärlig färg för färgprov utifrån färgens namn
    function farg(namn) {
      const n = namn.toLowerCase(), F = [
        [/pärlemor|pearl|crystal white|glacier|snö|arctic|polar|vit|white|blanc/, "#F4F4F2"], [/svart|black|noir|midnight|obsidian|onyx|nero/, "#16181B"],
        [/silver|platin|moon|ice|metal grey/, "#BFC4CA"], [/mörkgrå|grafit|graphite|dark grey|manganese|thunder|antracit|titan/, "#4A4F56"],
        [/grå|grey|gray|gris|stone|cement|asfalt|vapour|sand/, "#8C9299"], [/mörkblå|navy|denim|night blue|marin|deep blue|blue night/, "#1F2D4D"],
        [/blå|blue|bleu|azur|aqua|turkos|teal|petrol/, "#2F5D9E"], [/röd|red|rosso|rouge|ruby|crimson|flame|karmin/, "#A32222"],
        [/grön|green|forest|olive|jade|mint|khaki/, "#3F6B4C"], [/gul|yellow|gold|guld/, "#D6A520"], [/orange|copper|koppar|brons|bronze/, "#C56A2D"],
        [/brun|brown|beige|champagne|cappuccino/, "#8A6A4F"], [/lila|purple|violet/, "#5B3E7A"]];
      for (const [r, c] of F) if (r.test(n)) return c;
      return null;
    }
    function konfBild() {
      const { bil } = K, r = berakna();
      const fg = K.cfg ? K.cfg.G.findIndex(g => /färg|lack/i.test(g.g)) : -1;
      const vf = fg >= 0 && (K.val[fg] || []).length ? K.cfg.G[fg].v[K.val[fg][0]].n : "";
      const c = vf && farg(vf);
      document.getElementById("konfBild").innerHTML = `
        ${bil.foto ? `<img src="${bildUrl(bil, vf, 900)}" alt="${esc(helnamn(bil.marke, bil.modell))}">` : `<div class="kingen"><div><b>Helt ny modell</b><br><small>Fri bild finns ännu inte</small></div></div>`}
        <div class="kvnamn">${esc(helnamn(bil.marke, bil.modell))}</div>
        <div class="kvkalla">Erbjudande från ${esc(bil.kalla)}</div>
        <div class="kchips"><span>36 månader</span><span>${K.mil.toLocaleString("sv-SE")} mil/år</span><span>0 kr kontantinsats</span>${r.nypris ? `<span>Nypris ${kr(r.nypris)}</span>` : ""}</div>
        <div class="kbildnot">${arRenderad(bil) ? "Bilden visar din bil i vald färg." : "Exempelbild av modellen. Din bil levereras ny, i den färg och med den utrustning du väljer här."}</div>
        ${vf ? `<div class="kvfarg">${c ? `<span class="sw" style="background:${c}"></span>` : ""}Vald färg: ${esc(vf)}</div>` : ""}`;
    }
    let K = null;   // { bil, cfg, steg, mil, val: {gruppIndex: [valIndex, ...]}, onskemal, kund: {...} }

    const esc = t => String(t ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    const plus = n => (n > 0 ? "+" : "") + kr(n) + "/mån";

    // Vilka körsträckor kan väljas för bilen?
    function milVal(bil, cfg) {
      if (cfg) return Object.keys(cfg.bas).map(Number).sort((a, b) => a - b);
      const lista = [bil.mil];
      if (bil.mer) Object.keys(bil.mer).map(Number).forEach(m => { if (m > bil.mil) lista.push(m); });
      return lista.sort((a, b) => a - b);
    }

    function oppnaKonf(bil) {
      stat("konf", bil);
      const cfg = bil.cfg ? KONFIG[bil.cfg] : null;
      const valdMil = mil ? Number(mil.value) : 1000;
      const mv = milVal(bil, cfg);
      const val = standardVal(cfg);
      K = { bil, cfg, S: byggSteg(bil, cfg), steg: 0, oppnad: Date.now(), mil: mv.includes(valdMil) ? valdMil : mv[0], val, tv: [], onskemal: "",
            kund: { namn: "", epost: "", tel: "", postnr: (MINPLATS && MINPLATS.postnr) || "", leverans: "Så snart som möjligt", samtycke: false, lokalok: false } };
      document.getElementById("konfTitel").textContent = helnamn(bil.marke, bil.modell);
      ritaKonf();
      konf.showModal();
    }

    // Räkna fram priset för det kunden har valt just nu
    function berakna() {
      const { bil, cfg, mil: m } = K;
      let manad, nypris = bil.nypris, forhojd = bil.forhojd, okand = false;
      const rader = [];
      if (cfg) {
        manad = cfg.bas[m];
        nypris = cfg.nypris ?? bil.nypris;
        cfg.G.forEach((g, gi) => (K.val[gi] || []).forEach(vi => {
          const v = g.v[vi], p = v.p[m] || 0;
          manad += p;
          if (/drivlina/i.test(g.g)) { if (v.t && cfg.nypris) nypris = nypris - cfg.nypris + v.t; }
          else if (v.t) nypris += v.t;
          if (/förhöjd/i.test(g.g)) forhojd = /10[ .]?000/.test(v.n) ? 10000 : 0;
          rader.push({ grupp: g.g, namn: v.n, pris: p, ingar: !!v.i });
        }));
      } else {
        manad = m <= bil.mil ? bil.manad : bil.manad + (bil.mer?.[m] ?? 0);
        (K.tv || []).forEach(i => { const t = bil.tv[i]; manad += t.p; rader.push({ grupp: "Tillval", namn: t.n, pris: t.p }); });
        if (K.onskemal.trim()) okand = true;
      }
      const adm = bil.adm || 0, fors = bil.forsakring || 0;
      const total = (manad + adm + fors) * 36 + bil.start + forhojd;
      const leasing = (manad + adm) * 36 + bil.start + forhojd;
      return { manad, adm, fors, forhojd, start: bil.start, total, nypris, andel: nypris ? leasing / nypris : null, rader, okand };
    }


    // Rutan "Ingår i priset" i steg 2
    function ingarRuta(bil) {
      const alltid = [`Privatleasing 36 mån, ${bil.mil.toLocaleString("sv-SE")} mil/år`, bil.service === true ? "Service ingår" : null].filter(Boolean);
      const lista = (bil.utr || []).concat(alltid);
      const not = bil.utr && bil.utr.length ? (bil.utrnot ? `<small>${esc(bil.utrnot)}</small>` : "")
        : `<small>${esc(bil.utrnot || (bil.cfg ? "Märket listar inte grundutrustningen här, se deras sida. Motor och utrustningsnivå väljer du nedan." : (bil.typ === "Märket" ? "Märket" : "Handlaren") + " har inte publicerat utrustningslistan för just den här bilen. Den står i avtalet, så du ser den innan du signerar."))} <a href="${ut(bil.url)}" target="_blank" rel="${rel(bil.url)}">Se sidan</a></small>`;
      return `<div class="kgrupp"><h4>Utrustning som ingår</h4><ul class="kutr">${lista.map(x => `<li>${esc(x)}</li>`).join("")}</ul>${not}</div>`;
    }
    // Checklistan "Det här ingår" (som Carplus faktasida)
    function checklista(bil) {
      const ja = ["Fast månadskostnad i 36 månader", "0 kr i kontantinsats", "Ny bil med nybilsgaranti"];
      const obs = [];
      if (bil.service === true) ja.push("Service ingår"); else if (bil.service === false) obs.push("Service ingår inte");
      if (bil.forsakring) obs.push(`Försäkring krävs: ${kr(bil.forsakring)}/mån (räknas in i priset)`);
      if (!bil.start) ja.push("Ingen uppläggningsavgift"); else obs.push(`Uppläggningsavgift ${kr(bil.start)}`);
      if (!bil.adm) ja.push("Ingen aviavgift"); else obs.push(`Aviavgift ${bil.adm} kr/mån (räknas in i priset)`);
      if (bil.forhojd) obs.push(`Förhöjd första hyra ${kr(bil.forhojd)}`);
      return `<ul class="kcheck">${ja.map(x => `<li>${esc(x)}</li>`).join("")}${obs.map(x => `<li class="obs">${esc(x)}</li>`).join("")}</ul>`;
    }
    function ritaKonf() {
      const { bil, cfg, steg, S } = K, st = S[steg];
      const r = berakna();
      document.getElementById("konfSteg").innerHTML = S.map((x, i) => `<button type="button" data-steg="${i}" class="${i === steg ? "akt" : i < steg ? "klar" : ""}" ${i < steg ? "" : "tabindex=-1"} ${i === steg ? 'aria-current="step"' : ""}><i>${i < steg ? "✓" : i + 1}</i><span>${x.t}</span></button>`).join("");
      const antal = st.typ === "g" ? st.gi.reduce((a, gi) => a + cfg.G[gi].v.length, 0) : st.typ === "tv" ? (bil.tv || []).length : 0;
      let h = K.skickad ? "" : `<p class="kstegnr">Steg ${steg + 1} av ${S.length}</p><h3>${st.rub}${antal > 1 ? ` <b class="kantal">(${antal} st)</b>` : ""}</h3><p class="kunder">${STEGTEXT[st.typ]}</p>`;
      if (st.typ === "g" || st.typ === "tv") {
        const sparad = lasSparad(bil);
        h += `<div class="kverktyg"><button type="button" data-k="aterstall">↺ Återställ till standard</button><button type="button" data-k="spara">♡ Spara byggd bil</button>${sparad ? `<button type="button" data-k="ladda">⤓ Ladda sparad bil</button>` : ""}</div>`;
      }
      if (st.typ === "ov") {
        const mv = milVal(bil, cfg);
        const diffs = mv.map(m => cfg ? cfg.bas[m] - cfg.bas[mv[0]] : (m <= bil.mil ? 0 : bil.mer[m]));
        h += `${bil.andel != null && bil.andel < .45 ? `<div class="kkampanj">${pct(bil.andel)} av nypriset på 36 månader</div>` : ""}`;
        h += `<div class="kgrupp"><h4>Det här ingår</h4>${checklista(bil)}</div>`;
        h += `<div class="kgrupp"><h4>Välj körsträcka</h4>${vagHtml(mv, diffs)}` + (mv.length === 1 ? `<small>Fler mil går ofta att välja mot en högre månadskostnad. Skriv det under önskemål, så räknar handlaren på det.</small>` : "") + `</div>`;
        h += `<div class="kgrupp"><h4>Avtal</h4><div class="kseg"><label><input type="radio" checked disabled><b>36 mån</b><small>Avtalstid</small></label><label><input type="radio" checked disabled><b>0 kr</b><small>Kontantinsats</small></label></div></div>`;
        h += ingarRuta(bil);
        h += `<div class="kinfo"><b>Villkor:</b> ${esc(bil.not || "se erbjudandet")}${bil.start ? `. Uppläggningsavgift ${kr(bil.start)}` : ""}${bil.adm ? `, aviavgift ${bil.adm} kr/mån` : ""}.</div>`;
      }
      if (st.typ === "g") {
        h += st.gi.map(gi => {
          const g = cfg.G[gi], typ = g.m ? "checkbox" : "radio", vals = K.val[gi] || [];
          const prisTxt = v => { const p = v.p[K.mil] || 0; return v.i ? "Ingår" : p ? plus(p) : "+0 kr/mån"; };
          const rubrik = st.gi.length > 1 || st.farg ? "" : "";
          if (/färg|lack/i.test(g.g)) {
            const grp = {};
            g.v.forEach((v, vi) => (grp[fargTyp(v)] = grp[fargTyp(v)] || []).push(vi));
            const vald = vals.length ? g.v[vals[0]] : null;
            return `<div class="kgrupp kfarger">` + ["Solid", "Metallic", "Pärleffekt", "Specialfärger"].filter(t => grp[t]).map(t => `<h4>${t}</h4><div class="kswatch">` + grp[t].map(vi => {
              const v = g.v[vi], c = farg(v.n);
              return `<label class="ksw" title="${esc(v.n)}"><input type="radio" name="g${gi}" value="${vi}" ${vals.includes(vi) ? "checked" : ""}><i style="${c ? `background:${c}` : ""}" class="${c ? "" : "okand"}"></i><span class="sr">${esc(v.n)}</span></label>`;
            }).join("") + `</div>`).join("") + `<div class="kvalbox" data-g="${gi}">${vald ? `<b>${esc(vald.n)}</b><span>${prisTxt(vald)}</span>` : "<b>Välj en färg</b>"}</div></div>`;
          }
          if (g.m || /tillval|paket|care/i.test(g.g)) {
            return `<div class="kgrupp"><h4>${esc(g.g)}</h4><div class="tvgrid">` + g.v.map((v, vi) => `<label class="tvkort"><input type="${typ}" name="g${gi}" value="${vi}" ${vals.includes(vi) ? "checked" : ""} ${v.i ? "disabled" : ""}><span class="tvikon">${tvIkon(v.n + " " + g.g)}</span><b>${esc(v.n)}</b>${v.d && v.d !== v.n ? `<small>${esc(v.d.length > 150 ? v.d.slice(0, 147) + "…" : v.d)}</small>` : "<small></small>"}<span class="tvpris">${prisTxt(v)}</span><span class="tvknapp"></span></label>`).join("") + `</div></div>`;
          }
          const ingen = (!g.m && g.o) ? `<label class="kval"><input type="radio" name="g${gi}" value="-1" ${!vals.length ? "checked" : ""}><span>Inget ${esc(g.g.toLowerCase())}</span><span class="kp">+0 kr/mån</span></label>` : "";
          return `<div class="kgrupp"><h4>${esc(g.g)}</h4>${ingen}` + g.v.map((v, vi) => `<label class="kval"><input type="radio" name="g${gi}" value="${vi}" ${vals.includes(vi) ? "checked" : ""} ${v.i ? "disabled" : ""}><span><span class="namnrad">${esc(v.n)}${v.s ? ` <em class="kstd">Standard</em>` : ""}${v.d ? `<small>${esc(v.d)}</small>` : ""}</span></span><span class="kp ${v.i ? "ingar" : ""}">${prisTxt(v)}</span></label>`).join("") + `</div>`;
        }).join("");
        if (st.onsk) h += `<div class="kgrupp"><h4>Övriga önskemål eller bortval</h4><div class="kform"><textarea class="hel" id="konsk" rows="3" placeholder="T.ex. leverans före ett visst datum eller utrustning du inte vill ha">${esc(K.onskemal)}</textarea></div></div>`;
      }
      if (st.typ === "tv") {
        if (bil.tv && bil.tv.length) h += `<div class="kgrupp"><h4>Tillval</h4><div class="tvgrid">` + bil.tv.map((t, i) => `<label class="tvkort"><input type="checkbox" name="ktv" value="${i}" ${K.tv.includes(i) ? "checked" : ""}><span class="tvikon">${tvIkon(t.n)}</span><b>${esc(t.n)}</b><small></small><span class="tvpris">${plus(t.p)}</span><span class="tvknapp"></span></label>`).join("") + `</div></div>`;
        h += `<div class="kinfo">${bil.tv && bil.tv.length ? "Fler tillval än ovan" : `Den här ${bil.typ === "Märket" ? "tillverkaren" : "handlaren"} har inte publicerat priser för tillval, men du`} kan önska färg, vinterhjul, dragkrok eller paket nedan. Handlaren lägger in det med pris i avtalet, och du ser det innan du signerar.</div>`;
        h += `<div class="kgrupp"><h4>Önskad utrustning, tillval och bortval</h4><div class="kform"><textarea class="hel" id="konsk" rows="5" placeholder="T.ex. metalliclack i blått, dubbade vinterhjul, dragkrok">${esc(K.onskemal)}</textarea></div></div>`;
      }
      if (st.typ === "kund") {
        const k = K.kund;
        h += `<div class="kform" style="margin-top:12px">
          <div><label for="kn">Namn</label><input id="kn" autocomplete="name" value="${esc(k.namn)}"></div>
          <div><label for="ke">E-post</label><input id="ke" type="email" autocomplete="email" value="${esc(k.epost)}"></div>
          <div><label for="kt">Telefon</label><input id="kt" type="tel" autocomplete="tel" value="${esc(k.tel)}"></div>
          <div><label for="kpn">Postnummer (för närmaste handlare)</label><input id="kpn" inputmode="numeric" autocomplete="postal-code" value="${esc(k.postnr)}"></div>
          <div class="hel"><label for="kl">När vill du ha bilen?</label><select id="kl">${["Så snart som möjligt", "Inom 3 månader", "Inom 6 månader", "Jag är flexibel"].map(o => `<option ${o === k.leverans ? "selected" : ""}>${o}</option>`).join("")}</select></div>
          ${bil.lokal ? `<label class="hel ksamtycke klokal"><input type="checkbox" id="klok" ${k.lokalok ? "checked" : ""}><span><b>Lokalt erbjudande:</b> jag förstår att bilen hämtas och lämnas tillbaka hos ${esc(bil.kalla.split(/ \(| via /)[0])}${bil.orttext ? " (" + esc(bil.orttext) + ")" : ""}, om handlaren inte erbjuder leverans.</span></label>` : ""}
          <label class="hel ksamtycke"><input type="checkbox" id="ks" ${k.samtycke ? "checked" : ""}><span>Jag godkänner att Jämföra Privatleasing skickar mina uppgifter och min beställning till handlaren, så att de kan skicka mitt leasingavtal. Uppgifterna används inte till något annat (<a href="integritetspolicy.html" target="_blank">integritetspolicy</a>).</span></label>
        </div><div class="kinfo">Du behöver inte lämna personnummer här. Kreditprövning och signering görs med BankID hos leasingbolaget.</div>`;
      }
      if (st.typ === "sum") {
        const k = K.kund, rad = (t, v) => v === "" ? `<tr><td colspan="2" style="text-align:left;font-weight:400">${t}</td></tr>` : `<tr><td>${t}</td><td>${v}</td></tr>`;
        const utr = r.rader.filter(x => x.pris || x.ingar || !/drivlina|färg/i.test(x.grupp)).map(x => rad(`${esc(x.grupp)}: ${esc(x.namn)}`, x.ingar ? "Ingår" : plus(x.pris)))
          .concat(r.rader.filter(x => /drivlina|färg/i.test(x.grupp) && !x.pris).map(x => rad(`${esc(x.grupp)}: ${esc(x.namn)}`, "Ingår i priset")));
        h += `<div class="kkvitto">
          <section><h5>Bil och avtal</h5><table class="ktabell">
            ${rad(`<b>${esc(helnamn(bil.marke, bil.modell))}</b>`, "")}
            ${rad("Privatleasing", "36 månader")}${rad("Körsträcka", K.mil.toLocaleString("sv-SE") + " mil/år")}${rad("Grundpris", kr(cfg ? cfg.bas[K.mil] : r.manad) + "/mån")}
            ${rad("Erbjudande från", esc(bil.kalla))}</table></section>
          ${utr.length || K.onskemal.trim() ? `<section><h5>Din utrustning</h5><table class="ktabell">${utr.join("")}${K.onskemal.trim() ? rad(`Önskemål: ${esc(K.onskemal)}`, cfg ? "" : "Pris från handlaren") : ""}</table></section>` : ""}
          <section><h5>Levereras till</h5><table class="ktabell">${rad(esc(k.namn), "")}${rad(esc(k.epost) + " · " + esc(k.tel), "")}${rad("Postnummer " + esc(k.postnr) + " · " + esc(k.leverans), "")}</table></section>
          <section class="ktot"><table class="ktabell">
            ${r.adm ? rad("Aviavgift", r.adm + " kr/mån") : ""}${r.fors ? rad("Obligatorisk försäkring", r.fors + " kr/mån") : ""}
            ${r.forhojd ? rad("Första förhöjd hyra", kr(r.forhojd)) : ""}${r.start ? rad("Uppläggningsavgift", kr(r.start)) : ""}
            ${rad("Totalt på 36 månader", kr(r.total))}
            ${r.nypris ? rad("Bilens nypris med dina val", `${kr(r.nypris)} (du betalar ${pct(r.andel)})`) : ""}
            <tr class="stor"><td>Per månad</td><td>${kr(r.manad + r.adm + r.fors)}</td></tr></table></section>
        </div>
        <div class="ktrygg"><div><b>Inte bindande</b>Inget gäller förrän du signerat avtalet.</div><div><b>Signera med BankID</b>Handlaren skickar avtalet till dig.</div><div><b>Helt gratis</b>Jämföra Privatleasing kostar inget för dig.</div></div>
        ${r.okand ? `<div class="kinfo">Priset för dina önskemål står i avtalet från handlaren.</div>` : ""}
        <div id="kskicka"></div>`;
      }
      document.getElementById("konfBody").innerHTML = h;
      konfBild();
      document.getElementById("konfBild").classList.toggle("kompakt", !(st.typ === "ov" || st.farg));
      document.getElementById("konfBild").classList.toggle("fargsteg", !!st.farg);
      document.getElementById("konfSum").innerHTML = sumHtml(r);
      document.getElementById("konfBak").style.visibility = steg ? "visible" : "hidden";
      document.getElementById("konfNasta").textContent = st.typ === "sum" ? (innerWidth < 600 ? "Skicka" : "Skicka beställningen") : (innerWidth < 600 ? "Nästa →" : "Nästa: " + S[steg + 1].t + " →");
      document.getElementById("konfPanel").scrollTop = 0;
      konf.querySelector(".kgrid").scrollTop = 0;
    }

    // Fältet längst ned: bilen, totalt och per månad (som Audis konfigurator)
    function sumHtml(r) {
      const { bil, cfg } = K;
      const vg = cfg ? cfg.G.findIndex(g => /drivlina|utrustningsnivå/i.test(g.g)) : -1;
      const ver = vg >= 0 && (K.val[vg] || []).length ? cfg.G[vg].v[K.val[vg][0]].n : `${K.mil.toLocaleString("sv-SE")} mil/år · 36 mån`;
      return `<div class="ksumbil"><b>${esc(helnamn(bil.marke, bil.modell))}</b><small>${esc(ver)}</small></div>
        <div class="ksumtal"><span><small>Totalt 36 mån</small><b>${kr(r.total)}</b></span><span class="ksummanad"><small>Per månad</small><b>${kr(r.manad + r.adm + r.fors)}</b>${r.okand ? `<small>+ önskemål</small>` : ""}</span></div>`;
    }
    function uppdLive() {
      const r = berakna();
      konfBild();
      document.getElementById("konfSum").innerHTML = sumHtml(r);
      konf.querySelectorAll(".kvalbox[data-g]").forEach(box => {
        const gi = Number(box.dataset.g), g = K.cfg.G[gi], v = (K.val[gi] || []).length ? g.v[K.val[gi][0]] : null, p = v ? (v.p[K.mil] || 0) : 0;
        box.innerHTML = v ? `<b>${esc(v.n)}</b><span>${v.i ? "Ingår" : p ? plus(p) : "+0 kr/mån"}</span>` : "<b>Välj en färg</b>";
      });
      const vb = document.getElementById("vagbil"), rr = document.getElementById("kmilr");
      if (vb && rr) {
        const n = Number(rr.max) || 1, i = Number(rr.value);
        vb.style.left = `calc(${i / n * 100}% * .8)`;
        konf.querySelectorAll(".vagetiketter button").forEach((b, j) => b.classList.toggle("vald", j === i));
      }
    }

    // Läs av det kunden har fyllt i på aktuellt steg
    function lasKonf() {
      const q = id => document.getElementById(id);
      const typ = K.S[K.steg].typ;
      if (typ === "ov") { const v = q("kmilr"); if (v) K.mil = milVal(K.bil, K.cfg)[Number(v.value)]; }
      if (typ === "g" || typ === "tv") {
        if (K.cfg) K.cfg.G.forEach((g, gi) => {
          const inp = [...konf.querySelectorAll(`input[name="g${gi}"]`)];
          if (inp.length) K.val[gi] = inp.filter(i => i.checked && i.value !== "-1").map(i => Number(i.value));
        });
        if (q("konsk")) K.onskemal = q("konsk").value;
        if (!K.cfg) K.tv = [...konf.querySelectorAll('input[name="ktv"]')].filter(i => i.checked).map(i => Number(i.value));
      }
      if (typ === "kund") Object.assign(K.kund, { namn: q("kn").value.trim(), epost: q("ke").value.trim(), tel: q("kt").value.trim(), postnr: q("kpn").value.trim(), leverans: q("kl").value, samtycke: q("ks").checked, lokalok: q("klok") ? q("klok").checked : true });
    }

    function bestallningText() {
      const { bil, kund } = K, r = berakna();
      return [
        "BESTÄLLNING AV PRIVATLEASING – via Jämföra Privatleasing",
        "",
        `Bil: ${bil.marke} ${bil.modell}`,
        `Erbjudande: ${bil.kalla} – ${bil.url}`,
        `Avtal: privatleasing 36 månader, ${K.mil.toLocaleString("sv-SE")} mil/år`,
        ...r.rader.map(x => `${x.grupp}: ${x.namn}${x.ingar ? " (ingår)" : x.pris ? ` (+${x.pris} kr/mån)` : ""}`),
        K.onskemal.trim() ? `Önskemål/bortval: ${K.onskemal.trim()}` : null,
        "",
        `Pris enligt erbjudandet (kontrollerat ${KONTROLL}): ${kr(r.manad)}/mån${r.adm ? ` + aviavgift ${r.adm} kr/mån` : ""}${r.fors ? ` + försäkring ${r.fors} kr/mån` : ""}`,
        r.forhojd ? `Första förhöjd hyra: ${kr(r.forhojd)}` : null,
        r.start ? `Uppläggningsavgift: ${kr(r.start)}` : null,
        `Totalt 36 mån: ${kr(r.total)}`,
        "",
        `Kund: ${kund.namn}`, `E-post: ${kund.epost}`, `Telefon: ${kund.tel}`, `Postnummer: ${kund.postnr}`, bil.lokal ? `Lokalt erbjudande – kunden har bekräftat att bilen hämtas hos ${bil.kalla}${bil.orttext ? " (" + bil.orttext + ")" : ""}` : `Märkets erbjudande – hela Sverige, välj handlare nära kundens postnummer`, `Önskad leverans: ${kund.leverans}`,
        "",
        "Kunden vill få leasingavtalet skickat för signering med BankID.",
      ].filter(rad => rad !== null).join("\n");
    }

    function visaKopiera(ruta, text, rubrik) {
      ruta.innerHTML = `<div class="kinfo"><b>${rubrik}</b> Kopiera beställningen och skicka den till handlaren via länken, så får du avtalet att signera.<br><br>
        <button type="button" class="cta" id="kkopiera">Kopiera beställningen</button>
        <a class="ext" href="${ut(K.bil.url)}" target="_blank" rel="${rel(K.bil.url)}">Öppna ${K.bil.typ === "Märket" ? "märkets" : "handlarens"} sida</a>${arAff(K.bil.url) ? ` <small class="annons">Annonslänk</small>` : ""}</div>
        <textarea readonly rows="8" style="width:100%;box-sizing:border-box;margin-top:8px;font:13px/1.4 monospace;border:1px solid var(--line);border-radius:8px;padding:8px">${esc(text)}</textarea>`;
      document.getElementById("kkopiera").onclick = async e => {
        try { await navigator.clipboard.writeText(text); e.target.textContent = "Kopierat ✓"; }
        catch (err) { ruta.querySelector("textarea").select(); e.target.textContent = "Markerad – kopiera med Ctrl/Cmd+C"; }
      };
    }

    async function skicka() {
      if (K.skickad) return;
      const text = bestallningText(), r = berakna(), { bil, kund } = K;
      const ruta = document.getElementById("kskicka"), knapp = document.getElementById("konfNasta");
      if (!LIVE) { visaKopiera(ruta, text, "Beställningen är klar."); return; }
      knapp.disabled = true; knapp.textContent = "Skickar…";
      try {
        const svar = await fetch("bestall.php", {
          method: "POST",
          headers: { "Content-Type": "application/json", "Accept": "application/json" },
          body: JSON.stringify({ typ: "bestallning", bil: `${bil.marke} ${bil.modell}`, namn: kund.namn, epost: kund.epost, tel: kund.tel,
            samtycke: kund.samtycke, text, handlare: bil.handlare || "", oppnad: K.oppnad, webbplats: "" }),
        });
        const data = await svar.json().catch(() => ({}));
        if (!svar.ok || String(data.success) === "false") throw new Error(data.message || svar.status);
        K.skickad = true;
        document.getElementById("konfBody").innerHTML = `<div class="kklar"><div class="bock">✓</div><h3>Tack, ${esc(kund.namn.split(" ")[0])}! Beställningen är skickad.</h3><p>Vi har skickat din beställning av ${esc(helnamn(bil.marke, bil.modell))} till handlaren. En bekräftelse har gått till ${esc(kund.epost)}.</p><div class="kinfo" style="text-align:left"><b>Nästa steg:</b> Handlaren kontaktar dig och skickar avtalet. Du godkänner det med BankID. Inget är bindande förrän du har signerat.</div></div>`;
        document.getElementById("konfBak").style.visibility = "hidden";
        knapp.textContent = "Skickad ✓"; stat("bestall", K.bil);
      } catch (err) {
        knapp.disabled = false; knapp.textContent = "Försök igen";
        visaKopiera(ruta, text, "Beställningen kunde inte skickas just nu.");
      }
    }

    document.getElementById("konfNasta").onclick = () => {
      lasKonf();
      if (K.S[K.steg].typ === "kund") {
        const k = K.kund, fel = [];
        if (!k.namn) fel.push("namn");
        if (!/^\S+@\S+\.\S+$/.test(k.epost)) fel.push("en giltig e-post");
        if (k.tel.replace(/\D/g, "").length < 7) fel.push("telefon");
        if (!/^\d{3}\s?\d{2}$/.test(k.postnr)) fel.push("postnummer (5 siffror)");
        if (K.bil.lokal && !k.lokalok) fel.push("att du förstår var bilen hämtas");
        if (!k.samtycke) fel.push("ditt godkännande");
        if (fel.length) { alertRuta("Fyll i " + fel.join(", ") + "."); return; }
      }
      if (K.S[K.steg].typ === "sum") { skicka(); return; }
      K.steg++; ritaKonf();
    };
    function alertRuta(t) {
      let f = konf.querySelector(".kfel");
      if (!f) { f = document.createElement("div"); f.className = "kfel"; document.getElementById("konfBody").appendChild(f); }
      f.textContent = t; f.scrollIntoView({ block: "nearest" });
    }
    document.getElementById("konfBak").onclick = () => { lasKonf(); K.steg--; ritaKonf(); };
    document.getElementById("konfSteg").onclick = e => { const b = e.target.closest("button.klar"); if (!b || K.skickad) return; lasKonf(); K.steg = Number(b.dataset.steg); ritaKonf(); };
    document.getElementById("konfStang").onclick = () => konf.close();
    konf.addEventListener("click", e => { if (e.target === konf) konf.close(); });
    // Uppdatera priset direkt när kunden klickar i ett val
    konf.addEventListener("change", () => { const t = K.S[K.steg].typ; lasKonf(); if (t !== "kund" && t !== "sum") uppdLive(); });
    konf.addEventListener("input", e => { if (e.target.id === "kmilr") { lasKonf(); uppdLive(); } });
    // Knappar i konfiguratorn: körsträcka, återställ, spara och ladda byggd bil
    document.getElementById("konfBody").addEventListener("click", e => {
      const mb = e.target.closest("button[data-mil]");
      if (mb) { const rr = document.getElementById("kmilr"); if (rr) { rr.value = mb.dataset.mil; lasKonf(); uppdLive(); } return; }
      const b = e.target.closest("button[data-k]"); if (!b) return;
      lasKonf();
      if (b.dataset.k === "aterstall") { K.val = standardVal(K.cfg); K.tv = []; K.onskemal = ""; ritaKonf(); }
      if (b.dataset.k === "spara") {
        try { localStorage.setItem(sparNyckel(K.bil), JSON.stringify({ mil: K.mil, val: K.val, tv: K.tv, onskemal: K.onskemal })); b.textContent = "✓ Sparad i din webbläsare"; }
        catch (err) { b.textContent = "Kunde inte spara här"; }
      }
      if (b.dataset.k === "ladda") { const sp = lasSparad(K.bil); if (sp) { Object.assign(K, { mil: sp.mil ?? K.mil, val: sp.val || K.val, tv: sp.tv || [], onskemal: sp.onskemal || "" }); ritaKonf(); } }
    });
    if (lista) lista.addEventListener("click", e => { const b = e.target.closest("button[data-bil]"); if (b) oppnaKonf(BILAR[Number(b.dataset.bil)]); });


    // Sveriges mest privatleasade bilar 2026 (VW Finans jan–maj, Carplus kv1, Mobility Sweden jan–aug)
    const TOPP = [
      { namn: "Volvo EX40", k: "volvo-ex40" }, { namn: "Volvo EX30", k: "volvo-ex30" }, { namn: "Volkswagen Tiguan", k: "volkswagen-tiguan" },
      { namn: "Kia EV3", k: "kia-ev3" }, { namn: "Volvo XC60", k: "volvo-xc60" },
    ];
    // Visar det billigaste erbjudandet (faktisk kostnad, känd körsträcka) på varje modell och hur många erbjudanden modellsidan har.
    // Beror inte på filter eller sparade val, och bilderna laddas direkt – korten ska alltid synas.
    function ritaTopp() {
      const el = document.getElementById("topp"); if (!el) return;
      el.innerHTML = TOPP.map((t, i) => {
        if (!MODELLER[t.k]) return "";
        const s = modellSammanfattning(t.k), b = s.bast, antal = s.antal;
        const bt = b.nypris ? betyg((b.total - (b.forsakring || 0) * 36) / b.nypris) : null;
        const version = b.modell.replace(new RegExp("^" + b.mnamn.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\s*", "i"), "");
        return `<article class="tkort">
          <a class="tbild" href="${b.msida}">${b.foto ? `<img src="${bildUrl(b, "", 600)}" alt="${t.namn}" width="480" height="360" decoding="async"${i < 2 ? ' fetchpriority="high"' : ""}>` : ""}<span class="tplats">#${i + 1} mest leasade</span></a>
          <div class="tinner">
            <div class="thuvud">
              <div><div class="tnamn">${t.namn}</div><div class="tversion">${esc(version) || "&nbsp;"}</div></div>
              <div class="tfran">Från<div class="tpris">${kr(b.eff != null ? b.eff : b.m)}<small>/mån</small><sup class="fn"><a href="#villkor">1</a></sup></div></div>
            </div>
            <div class="tchips"><span>36 månader</span><span>${b.milokand ? "Körsträcka: fråga handlaren" : b.mil.toLocaleString("sv-SE") + " mil/år"}</span>${b.forhojd ? `<span>${kr(b.forhojd)} vid start (inräknat)</span>` : ""}</div>
            <div class="ttotal">${kr(b.total)} totalt · ${/\bvia\b/.test(b.kalla.split(/ \(|,/)[0]) ? "" : "hos "}${esc(b.kalla.split(/ \(|,/)[0])}${antal > 1 ? ` · billigast av ${antal}` : ""}</div>
            <div class="tfot"><span></span><a class="cta" href="${b.msida}">${antal > 1 ? "Se erbjudanden" : "Se erbjudandet"}</a></div>
          </div>
        </article>`;
      }).join("");
    }
    if (document.getElementById("topp")) document.getElementById("topp").addEventListener("click", e => { const b = e.target.closest("button[data-bil]"); if (b) oppnaKonf(BILAR[Number(b.dataset.bil)]); });
    if (document.getElementById("trust")) document.getElementById("trust").innerHTML = `<span>${BILAR.length.toLocaleString("sv-SE")} erbjudanden på ${Object.keys(MODELLER).length} modeller</span><span>Kontrollerat ${KONTROLL}</span><span>Bara riktig privatleasing</span><span>Inga betalda placeringar</span>`;
    // Infosidorna: företagsuppgifterna från foretag.js där det står data-f="…"
    document.querySelectorAll("[data-f]").forEach(el => { const v = FORETAG[el.dataset.f]; if (v) el.textContent = v; else (el.closest(".valfri") || el).remove(); });
    if (document.getElementById("fotforetag")) document.getElementById("fotforetag").innerHTML = [FORETAG.namn + " (enskild firma)", FORETAG.orgnr && "Org.nr " + FORETAG.orgnr, FORETAG.epost].filter(Boolean).map(esc).join("<br>").replace("@", "@<wbr>");
    // ---------- Jämför handlare: alla erbjudanden på en modell, billigast först ----------
    const jamfor = document.getElementById("jamfor");
    let jmfRegion = "Alla", jmfMil = VAL.mil > 1000 ? VAL.mil : 0, jmfVisa = 20, jmfDriv = "Alla", jmfNiva = "Alla", jmfMot = "Alla";
    let jmfValOppen = false;
    const jmfKrav = new Set();   // "awd", "Automat", "Manuell"
    const KRAV = { awd: ["Fyrhjulsdrift", r => r.awd], Automat: ["Automat", r => r.vaxel === "Automat"], Manuell: ["Manuell", r => r.vaxel === "Manuell"] };
    // Utrustning, motor och växellåda räknas ut per erbjudande i tolkaVersion()/samordnaVersioner() ovan
    const niva = r => r.niva || "", motor = r => r.motor || "";
    const MAN = ["jan", "feb", "mars", "apr", "maj", "juni", "juli", "aug", "sep", "okt", "nov", "dec"];
    const datumKort = d => { const [, m, dag] = d.split("-"); return Number(dag) + " " + MAN[Number(m) - 1]; };
    // Prishistorik: lägsta faktiska månadskostnad per dag (prishistorik.js, fylls på av den dagliga kontrollen)
    function histHtml(k) {
      const h = (typeof PRISHIST !== "undefined" && PRISHIST[k]) || [];
      if (h.length < 2) return "";
      const nu = h[h.length - 1], forr = h[h.length - 2], forst = h[0], lagst = Math.min(...h.map(x => x[1])), hogst = Math.max(...h.map(x => x[1]));
      let andr = [...h].reverse().find(x => x[1] !== nu[1]);
      const diff = andr ? nu[1] - andr[1] : 0;
      const w = 220, hh = 44, n = h.length, sx = i => 4 + i * (w - 8) / Math.max(1, n - 1), sy = v => hogst === lagst ? hh / 2 : 6 + (hogst - v) * (hh - 12) / (hogst - lagst);
      const linje = h.map((x, i) => (i ? "L" : "M") + sx(i).toFixed(1) + " " + sy(x[1]).toFixed(1)).join(" ");
      return `<section class="jmfhist"><div><b>Lägsta pris över tid</b>
        <p>${diff ? `<span class="${diff < 0 ? "ned" : "upp"}">${diff < 0 ? "↓ " + kr(-diff) + " lägre" : "↑ " + kr(diff) + " högre"}</span> än ${datumKort(andr[0])}. ` : `Oförändrat sedan ${datumKort(forst[0])}. `}Lägst ${kr(lagst)}/mån, högst ${kr(hogst)}/mån sedan vi började mäta ${datumKort(forst[0])}.</p></div>
        <svg viewBox="0 0 ${w} ${hh}" width="${w}" height="${hh}" role="img" aria-label="Kurva över lägsta pris per dag"><path d="${linje}" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${sx(n - 1).toFixed(1)}" cy="${sy(nu[1]).toFixed(1)}" r="3.5" fill="currentColor"/></svg></section>`;
    }
    let jmfFlerOppen = false;
    const franPris = g => { const k = g.filter(r => !r.milokand && r.eff != null); return k.length ? Math.round(Math.min(...k.map(r => r.eff))) : null; };
    function ritaJamfor() {
      const mk = document.body.dataset.modell, grund = MODELLER[mk] || [];
      if (!grund.length) { jamfor.innerHTML = `<p>Just nu finns inga erbjudanden på den här modellen. <a href="alla-bilar.html">Se alla bilar</a></p>`; return; }
      // Körsträckor som går att välja: de som minst ett erbjudande har pris för
      const milval = [...new Set(grund.filter(b => !b.milokand).flatMap(b => [b.mil, ...(b.milharledd ? [] : Object.keys(b.mer || {}).map(Number))]))].sort((a, b) => a - b);
      if (jmfMil && jmfMil === VAL.mil && !milval.includes(jmfMil)) milval.push(jmfMil), milval.sort((a, b) => a - b);   // besökarens egen körsträcka visas alltid, även när ingen säljare anger pris för den
      if (!milval.includes(jmfMil)) jmfMil = 0;
      const alla = grund.map(bil => {
        const vald = jmfMil || bil.mil;
        const pm = bil.milokand ? (jmfMil ? null : bil.manad + bil.adm) : (bil.milharledd && vald > bil.mil ? null : manadFor(bil, vald));   // härledd körsträcka: vi lånar inte märkets tillägg för fler mil   // null = säljaren har inget pris för den körsträckan
        const m = pm == null ? null : pm + (bil.forsakring || 0);
        const total = m == null ? null : m * 36 + bil.start + bil.forhojd;
        const medfors = total == null ? null : total + (forsKost(bil) + hjulKost(bil)) * 36;
        const ingar = bil.milokand ? null : Math.max(bil.mil, vald);
        return { ...bil, m, total, medfors, ingar, eff: medfors == null ? null : medfors / 36, krmil: total == null || bil.milokand ? null : medfors / (ingar * 3),
          andel: total != null && bil.nypris && !jmfMil ? (total - (bil.forsakring || 0) * 36) / bil.nypris : null, avst: avstand(bil) };
      });
      // Version: drivmedel och utrustningsnivå. Billigast räknas inom vald version, så att man jämför samma bil.
      const drivN = {}; alla.forEach(r => drivN[r.drivmedel] = (drivN[r.drivmedel] || 0) + 1);
      const drivK = Object.keys(drivN).sort((a, b) => drivN[b] - drivN[a]);
      if (!drivN[jmfDriv]) jmfDriv = "Alla";
      const efterDriv = alla.filter(r => jmfDriv === "Alla" || r.drivmedel === jmfDriv);
      const nivaN = {}; efterDriv.forEach(r => { const n = niva(r) || "Övriga"; nivaN[n] = (nivaN[n] || 0) + 1; });
      const nivaK = Object.keys(nivaN).filter(n => n !== "Övriga").sort((a, b) => nivaN[b] - nivaN[a]);
      const visaNiva = Object.keys(nivaN).length > 1 && (efterDriv.length - (nivaN["Övriga"] || 0)) / efterDriv.length >= 0.25;
      // Ordnas efter nivåns lägsta pris. Påstå inte att det är utrustningsordning – den kan skilja sig (t.ex. Kia Stonic, Nissan X-Trail)
      const nivaOrd = [...nivaK].sort((x, y) => (franPris(efterDriv.filter(r => niva(r) === x)) || 1e9) - (franPris(efterDriv.filter(r => niva(r) === y)) || 1e9));
      if (!visaNiva || !nivaN[jmfNiva]) jmfNiva = "Alla";
      const efterNiva = efterDriv.filter(r => jmfNiva === "Alla" || (niva(r) || "Övriga") === jmfNiva);
      const motN = {}; efterNiva.forEach(r => { const n = motor(r) || "Övriga"; motN[n] = (motN[n] || 0) + 1; });
      const motK = Object.keys(motN).filter(n => n !== "Övriga").sort((a, b) => (parseInt(a) || 999) - (parseInt(b) || 999) || ["Standard Range", "Long Range", "Fyrhjulsdrift"].indexOf(a) - ["Standard Range", "Long Range", "Fyrhjulsdrift"].indexOf(b));
      const visaMot = motK.length > 1 && (efterNiva.length - (motN["Övriga"] || 0)) / efterNiva.length >= 0.25;
      if (!visaMot || !motN[jmfMot]) jmfMot = "Alla";
      const efterMot = efterNiva.filter(r => jmfMot === "Alla" || (motor(r) || "Övriga") === jmfMot);
      // Krav som bara visas när de skiljer erbjudandena åt: fyrhjulsdrift, automat, manuell
      const kravN = {}; Object.keys(KRAV).forEach(k => { const n = efterMot.filter(KRAV[k][1]).length; if (n && n < efterMot.length) kravN[k] = n; });
      [...jmfKrav].forEach(k => { if (!efterMot.some(KRAV[k][1])) jmfKrav.delete(k); });
      const kravK = Object.keys(KRAV).filter(k => kravN[k] || jmfKrav.has(k));
      const urval = efterMot.filter(r => [...jmfKrav].every(k => KRAV[k][1](r)));
      const kanda = urval.filter(r => !r.milokand && r.eff != null);
      const b0 = alla[0], lagst = kanda.length ? Math.min(...kanda.map(r => r.eff)) : null;
      const lan = {}; urval.forEach(r => r.lan.forEach(l => lan[l] = (lan[l] || 0) + 1));
      const lankn = Object.keys(lan).sort((a, b) => (a === "Hela Sverige" ? -1 : b === "Hela Sverige" ? 1 : a.localeCompare(b, "sv")));
      if (jmfRegion !== "Alla" && !lan[jmfRegion]) jmfRegion = "Alla";
      const sortSel = document.getElementById("jmfsort"), s = sortSel ? sortSel.value : "manad";
      // Väljer man ett län visas även erbjudanden som gäller i hela landet – de går att hämta där också
      let rader = urval.filter(r => jmfRegion === "Alla" || r.lan.includes(jmfRegion) || (jmfRegion !== "Hela Sverige" && r.lan[0] === "Hela Sverige"));
      const big = Number.MAX_SAFE_INTEGER, e = r => r.eff ?? big;
      rader.sort((a, b) => s === "krmil" ? (a.krmil ?? big) - (b.krmil ?? big) : s === "total" ? (a.milokand ? 1 : 0) - (b.milokand ? 1 : 0) || (a.medfors ?? big) - (b.medfors ?? big) : s === "nara" ? (a.avst ?? (a.lokal ? big : -1)) - (b.avst ?? (b.lokal ? big : -1)) || e(a) - e(b) : (a.milokand ? 1 : 0) - (b.milokand ? 1 : 0) || e(a) - e(b) || (a.m ?? big) - (b.m ?? big));   // okänd körsträcka kan inte bli Billigast – sorteras efter erbjudandena med kända villkor
      // Flera likadana bilar hos samma säljare till samma pris blir ett kort med antal
      const _lik = {}; rader = rader.filter(r => { const id = [r.modell, r.drivmedel, r.eff, r.m, r.kalla, r.ingar, r.forhojd].join("|"); if (_lik[id]) { _lik[id].likadana++; return false; } r.likadana = 1; _lik[id] = r; return true; });
      const tal = n => n.toLocaleString("sv-SE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      const milTxt = n => n.toLocaleString("sv-SE") + " mil/år";
      const bast = kanda.length ? [...kanda].sort((a, b) => a.eff - b.eff)[0] : null;
      const fokus = document.activeElement, fk = jamfor.contains(fokus) && fokus !== jamfor ? fokus : null;
      const fNyckel = fk && fk.id ? "#" + fk.id : fk && ["driv", "niva", "mot", "krav", "mil", "lan"].filter(d => fk.dataset[d] != null).map(d => `button[data-${d}]`)[0];
      const fNr = fNyckel ? [...jamfor.querySelectorAll(fNyckel)].indexOf(fk) : -1;
      jamfor.innerHTML = `
        <h2 class="jmfrub">${alla.length} ${alla.length === 1 ? "erbjudande" : "erbjudanden"} på ${esc(helnamn(b0.marke, b0.mnamn))}</h2>
        ${drivK.length > 1 || visaNiva || visaMot || kravK.length || milval.length > 1 ? `<div class="jmfversion ny">
          
          ${drivK.length > 1 ? `<p class="vsteg">Drivmedel</p><div class="vflikar">${drivK.map(d => { const f = franPris(alla.filter(r => r.drivmedel === d)); return `<button type="button" data-driv="${jmfDriv === d ? "Alla" : esc(d)}" class="${jmfDriv === d ? "vald" : ""}" aria-pressed="${jmfDriv === d}">${esc(d)}<small>${f ? "från " + kr(f) : drivN[d] + " st"}</small></button>`; }).join("")}</div>` : ""}
          ${visaNiva ? `<p class="vsteg">Utrustning</p><div class="vnivaer">${nivaOrd.map((n, i) => { const g = efterDriv.filter(r => (niva(r) || "Övriga") === n), f = franPris(g), sal = new Set(g.map(r => r.kalla.split(/ \(|,/)[0])).size;
            return `<button type="button" data-niva="${jmfNiva === n ? "Alla" : esc(n)}" class="vniva${jmfNiva === n ? " vald" : ""}" aria-pressed="${jmfNiva === n}"><b>${esc(n)}</b><span class="vpris">${f ? `från <strong>${kr(f)}</strong>` : "pris: fråga"}</span><span class="vsal">${sal} säljare</span></button>`; }).join("")}${nivaN["Övriga"] ? (() => { const g = efterDriv.filter(r => !niva(r)), f = franPris(g); return `<button type="button" data-niva="${jmfNiva === "Övriga" ? "Alla" : "Övriga"}" class="vniva okand${jmfNiva === "Övriga" ? " vald" : ""}" aria-pressed="${jmfNiva === "Övriga"}"><b>Ej angivet</b><span class="vpris">${f ? `från <strong>${kr(f)}</strong>` : ""}</span><span class="vsal">${nivaN["Övriga"]} ${nivaN["Övriga"] === 1 ? "erbjudande" : "erbjudanden"}</span></button>`; })() : ""}</div>` : ""}
          ${(() => { const delar = [visaMot && (motK.every(n => /kWh$|Range$/.test(n)) ? "batteri" : "motor"), kravN.awd && "fyrhjulsdrift", (kravN.Automat || kravN.Manuell) && "växellåda", milval.length > 1 && "körsträcka"].filter(Boolean);
            const aktiva = [jmfMot !== "Alla" && jmfMot, ...[...jmfKrav].map(k => KRAV[k][0]), jmfMil && jmfMil.toLocaleString("sv-SE") + " mil"].filter(Boolean);
            return delar.length || aktiva.length ? `<details class="vfler"${jmfValOppen ? " open" : ""}><summary>${aktiva.length ? "Valt: " + esc(aktiva.join(", ")) : "Välj " + delar.join(", ").replace(/, ([^,]*)$/, " eller $1")}</summary>` : "<div>"; })()}
          ${visaMot ? `<p class="vsteg">${motK.every(n => /kWh$|Range$/.test(n)) ? "Batteri" : "Motor"}</p><div class="jmfregion vmot"><button type="button" data-mot="Alla" class="${jmfMot === "Alla" ? "vald" : ""}" aria-pressed="${!!(jmfMot === "Alla")}">Alla</button>${motK.map(n => `<button type="button" data-mot="${esc(n)}" class="${jmfMot === n ? "vald" : ""}" aria-pressed="${!!(jmfMot === n)}">${esc(n)}</button>`).join("")}${motN["Övriga"] ? `<button type="button" data-mot="Övriga" class="${jmfMot === "Övriga" ? "vald" : ""}" aria-pressed="${!!(jmfMot === "Övriga")}">Ej angiven</button>` : ""}</div>` : ""}
          ${kravK.length ? `<p class="vsteg">Bara med</p><div class="jmfregion vkrav">${kravK.map(k => `<button type="button" data-krav="${k}" class="${jmfKrav.has(k) ? "vald" : ""}" aria-pressed="${jmfKrav.has(k)}">${KRAV[k][0]}</button>`).join("")}</div>` : ""}
          ${milval.length > 1 ? `<p class="vsteg">Körsträcka per år</p><div class="chips vmil" id="jmfmil"><button type="button" data-mil="0" class="${!jmfMil ? "vald" : ""}" aria-pressed="${!!(!jmfMil)}">Annonsens</button>${milval.map(v => `<button type="button" data-mil="${v}" class="${jmfMil === v ? "vald" : ""}" aria-pressed="${!!(jmfMil === v)}">${v.toLocaleString("sv-SE")} mil</button>`).join("")}</div>` : ""}
          ${visaMot || kravK.length || milval.length > 1 ? "</details>" : "</div>"}
          ${jmfDriv !== "Alla" || jmfNiva !== "Alla" || jmfMot !== "Alla" || jmfKrav.size ? `<p class="vvisar">Visar ${urval.length} av ${alla.length} erbjudanden. <button type="button" data-driv="Alla">Visa alla</button></p>` : ""}
        </div>` : ""}
        <details class="jmffler"${jmfFlerOppen ? " open" : ""}><summary>Sortera och välj region</summary>
          <div class="jmfkontroll">
          <select id="jmfsort" aria-label="Sortera erbjudandena">
            <option value="manad">Lägsta faktiska månadskostnad</option><option value="total">Lägsta totalkostnad</option><option value="krmil">Lägsta pris per mil</option>${MINPLATS ? `<option value="nara">Närmast mig</option>` : ""}
          </select>
          ${lankn.length > 1 ? `<div class="jmfregion"><span>Region:</span><button type="button" data-lan="Alla" class="${jmfRegion === "Alla" ? "vald" : ""}" aria-pressed="${!!(jmfRegion === "Alla")}">Alla</button>${lankn.map(l => `<button type="button" data-lan="${esc(l)}" class="${jmfRegion === l ? "vald" : ""}" aria-pressed="${!!(jmfRegion === l)}">${esc(l)} <i>${lan[l]}</i></button>`).join("")}</div>` : ""}
          </div>
        </details>
        ${jmfRegion !== "Alla" && jmfRegion !== "Hela Sverige" && rader.some(r => r.lan[0] === "Hela Sverige") ? `<p class="jmfnot">Erbjudanden som gäller i hela Sverige visas också – de hämtas hos närmaste märkeshandlare.</p>` : ""}
        ${jmfMil && rader.some(r => r.m == null) ? `<p class="mvsaknas">${rader.some(r => r.m != null) ? `${rader.filter(r => r.m != null).length} av ${rader.length} erbjudanden har pris för ${milTal(jmfMil)}. Övriga visas sist.` : `Ingen säljare anger pris för ${milTal(jmfMil)} här. Fråga säljaren vad det kostar.`} <button type="button" class="lanklik" data-mil="0">Visa annonsernas körsträcka</button></p>` : ""}
        <div class="jmflista">${rader.slice(0, jmfVisa).map((r, ri) => {
          const billigast = lagst != null && r.eff === lagst && !r.milokand, handlare = esc(r.kalla.split(/ \(|,/)[0]);
          const plats = !r.lokal ? "Hela Sverige – hämtas hos närmaste märkeshandlare" : r.orter ? r.orter.slice(0, 3).join(", ") + (r.orter.length > 3 ? " m.fl." : "") + (r.lan.length === 1 && !r.orter.includes(r.lan[0]) ? ", " + r.lan[0] : "") : "Lokal handlare – fråga var bilen hämtas";
          const milrad = r.milokand ? `<b class="jmfokand">Körsträcka: fråga handlaren</b>` : milTxt(r.ingar) + (r.milharledd ? " (som märkets kampanj)" : "") + (jmfMil && r.ingar > jmfMil ? ` – mer än du behöver` : "");
          const hogstEff = kanda.length ? Math.max(...kanda.map(x => x.eff)) : null;
          const pos = r.eff != null && !r.milokand && hogstEff > lagst ? Math.round((r.eff - lagst) / (hogstEff - lagst) * 100) : null;
          const ort = !r.lokal ? "Hela Sverige" : r.orter ? r.orter[0] + (r.orter.length > 1 ? " m.fl." : "") : "";
          return `<article class="jmfkort ${billigast ? "bast" : ""}">
            <div class="jk-huvud">
              <div class="jk-pris">${r.m == null ? `<b class="jmfsaknas">Pris saknas</b><span>för ${milTxt(jmfMil)} – fråga säljaren</span>` : r.eff != null && Math.round(r.eff) !== r.m ? `<b>${Math.round(r.eff).toLocaleString("sv-SE")}</b><small>kr/mån</small><span class="jk-annons">${kr(r.m)} + ${[r.forhojd && "insats", (r.start || r.adm) && "avgifter", forsKost(r) && "försäkring", hjulKost(r) && "vinterhjul"].filter(Boolean).join(", ")}</span>` : `<b>${r.m.toLocaleString("sv-SE")}</b><small>kr/mån</small>`}</div>
              <div class="jk-vem">
                ${billigast ? (ri ? `<span class="jk-markets">Samma lägsta pris</span>` : `<span class="jk-skylt">Billigast</span>`) : r.typ === "Märket" ? `<span class="jk-markets">Märkets eget pris</span>` : ""}
                <h3>${esc(helnamn(r.marke, r.modell))}</h3>
                <p class="jmfhandlare">${handlare}${ort && !handlare.includes(ort) ? `<span>${esc(ort)}</span>` : ""}${r.avst != null ? `<span>${tillMil(r.avst)} mil bort</span>` : ""}${r.likadana > 1 ? `<span>${r.likadana} likadana bilar</span>` : ""}</p>
              </div>
            </div>
            <p class="jk-fakta"><span>36 mån</span><span>${milrad}</span><span>${esc(r.drivmedel)}${r.mild ? " (mildhybrid)" : ""}</span>${r.hk ? `<span>${r.hk} hk</span>` : ""}${r.drivmedel === "El" ? `<span title="Fordonsskatt för elbil: 360 kr per år (Transportstyrelsen). Inte inräknad i priset.">+ fordonsskatt 30 kr/mån (360 kr/år)</span>` : ""}${r.krmil == null ? "" : `<span>${tal(r.krmil)} kr/mil</span>`}${r.avgokand ? `<span class="avgokand" title="Annonsen anger inga uppläggnings- eller aviavgifter">Avgifter: fråga handlaren</span>` : ""}</p>
            ${r.forhojd ? `<p class="jk-insats">${kr(r.forhojd)} av kostnaden betalas som insats vid start</p>` : ""}
            ${pos != null ? `<div class="jk-skala" role="img" aria-label="${billigast ? "Billigast" : pos >= 100 ? "Dyrast" : "Prisläge " + pos + " av 100"} bland erbjudandena på modellen"><i style="left:${pos}%"></i></div><p class="jk-skalatext"><span>Billigast</span><span>Dyrast</span></p>` : ""}
            ${(() => { const kvar = r.slutdatum ? dagarKvar(r.slutdatum) : null; const c = [
              r.forhojd ? "" : r.insatsokand ? `<span>Insats: fråga handlaren</span>` : `<span class="ja">Ingen insats</span>`,
              r.service ? `<span class="ja">Service ingår</span>` : "",
              r.forsakring ? `<span class="ja">Försäkring ingår</span>` : "",
              r.rackvidd ? `<span title="WLTP-räckvidd enligt säljarens annons">Räckvidd ${r.rackvidd} km</span>` : "",
              r.vinterhjul === "i" ? `<span class="ja">Vinterhjul ingår</span>` : r.vinterhjul === "t" && r.vinterpris ? `<span>Vinterhjul +${kr(r.vinterpris)}/mån</span>` : "",
              r.avgtyp === "f" ? `<span class="ja" title="Enligt annonsen">Fast avgift</span>` : r.avgtyp === "r" ? `<span class="obs" title="Enligt annonsen kan månadsavgiften ändras, till exempel om räntan stiger">Rörlig avgift</span>` : "",
              kvar != null && kvar >= 0 && kvar <= 21 ? `<span class="obs">Slutar ${slutTxt(r.slutdatum)}</span>` : kvar != null && kvar < 0 ? `<span class="obs">Kampanjen gick ut ${slutTxt(r.slutdatum)} – kolla priset</span>` : ""].filter(Boolean);
              return c.length ? `<div class="jmfchips">${c.join("")}</div>` : ""; })()}
            <div class="jmfknappar">
              ${saljarKontakt(r) ? `<a class="cta" href="${ut(r.url)}" target="_blank" rel="${rel(r.url)}">Till annonsen</a><button type="button" class="kontaktknapp" data-kontakt="${kontaktId(r)}">Kontakta säljaren</button>` : `<a class="cta" href="${ut(r.url)}" target="_blank" rel="${rel(r.url)}">Till erbjudandet</a>`}${arAff(r.url) ? `<small class="annons">Annonslänk</small>` : ""}
            </div>
            ${(n => n ? `<details class="jmffragor" data-fragor="${kontaktId(r)}"><summary>${n === 1 ? "1 fråga" : n + " frågor"} att ställa till säljaren</summary><div></div></details>` : "")(saljarFragor(r).length)}
            <details class="jmfmerinfo"><summary>Hela kostnaden och villkoren</summary>
              <table>
                <tr><td>Månadshyra${jmfMil && !r.milokand && r.m != null && r.ingar === jmfMil && jmfMil > r.mil ? ` (${milTxt(jmfMil)})` : ""}</td><td>${r.m == null ? "–" : kr(r.m - r.adm - (r.forsakring || 0)) + " × 36"}</td></tr>
                ${r.adm ? `<tr><td>Avi-/administrationsavgift</td><td>${kr(r.adm)} × 36</td></tr>` : ""}
                ${r.forsakring ? `<tr><td>Obligatorisk försäkring</td><td>${kr(r.forsakring)} × 36</td></tr>` : ""}
                ${r.start ? `<tr><td>Uppläggningsavgift</td><td>${kr(r.start)}</td></tr>` : ""}
                ${r.avgokand ? `<tr><td>Uppläggnings- och aviavgift</td><td>Framgår inte av annonsen – fråga handlaren</td></tr>` : ""}
                ${r.forhojd ? `<tr><td>Insats / förhöjd första hyra</td><td>${kr(r.forhojd)}</td></tr>` : r.insatsokand ? `<tr><td>Insats / förhöjd första hyra</td><td>Framgår inte av annonsen – fråga handlaren</td></tr>` : ""}
                ${forsKost(r) && r.total != null ? `<tr><td>Försäkring (ditt belopp)</td><td>${kr(forsKost(r))} × 36</td></tr>` : ""}
                ${hjulKost(r) && r.total != null ? `<tr><td>Vinterhjul (${r.vinterpris ? "säljarens pris" : "ditt belopp"})</td><td>${kr(hjulKost(r))} × 36</td></tr>` : ""}
                <tr class="sum"><td>Totalt på 36 månader</td><td>${r.medfors == null ? "–" : kr(r.medfors)}</td></tr>
                ${r.nypris ? `<tr><td>Bilens nypris</td><td>${kr(r.nypris)}</td></tr>` : ""}
              </table>
              ${r.vinterhjul || r.avgtyp || r.slutdatum ? `<ul class="jmfvillkor">
                ${r.slutdatum ? `<li><b>Kampanjen gäller:</b> till och med ${slutTxt(r.slutdatum)} enligt annonsen.</li>` : ""}
                ${r.vinterhjul === "i" ? `<li><b>Vinterhjul:</b> ingår enligt annonsen.</li>` : r.vinterhjul === "t" ? `<li><b>Vinterhjul:</b> tillkommer${r.vinterpris ? `, ${kr(r.vinterpris)}/mån` : ""} enligt annonsen.</li>` : ""}
                ${r.avgtyp === "f" ? `<li><b>Månadsavgiften:</b> fast enligt annonsen. Be ändå om att få det skriftligt i avtalet.</li>` : r.avgtyp === "r" ? `<li><b>Månadsavgiften:</b> rörlig enligt annonsen – den kan höjas under avtalet, till exempel om räntan stiger. Be om ett räkneexempel.</li>` : ""}
              </ul>` : ""}
              ${r.mer && !r.milokand && !r.milharledd ? `<p>Fler mil: ${Object.entries(r.mer).map(([k, v]) => `${milTxt(Number(k))} +${kr(v)}/mån`).join(" · ")}</p>` : ""}
              ${r.not ? `<p><b>Obs:</b> ${r.not}</p>` : ""}
              ${r.forsakring ? "" : `<p class="jmfforsrad"><b>Försäkring ingår inte</b> – <a href="bilforsakring-privatleasing.html">vad behöver jag?</a><span data-annons-lank="forsakring"></span></p>`}
              <p class="jmfskatt"><b>Fordonsskatt:</b> ${skattTxt(r.drivmedel)}</p>
              <p class="jmfskatt"><b>Avsluta i förtid:</b> hos flera finansbolag kostar det 40 % av de återstående avgifterna. <a href="guide.html#fortid">Se villkoren hos finansbolagen</a></p>
              <p class="jmftillk">Tillkommer normalt: ${r.forsakring ? "" : "bilförsäkring, "}${r.vinterhjul === "i" ? "" : "vinterhjul, "}fordonsskatt (om inget annat står), drivmedel/el och eventuella övermil. Kontrollera alltid hos säljaren.</p>
              ${r.nypris && r.total != null ? `<p><a href="rakna.html?pris=${r.nypris}&leasing=${r.m}&start=${r.start + r.forhojd}${r.drivmedel === "El" ? "&skatt=360" : ""}${r.vinterpris ? "&hjul=" + r.vinterpris * 36 : ""}&bil=${encodeURIComponent(helnamn(r.marke, r.mnamn))}#kopa">Räkna: leasa eller köpa den här bilen?</a></p>` : ""}
            </details>
          </article>` + (ri === 3 && rader.length > 5 ? `<aside class="forsinline"><p><b>Glöm inte försäkringen.</b> Den ingår oftast inte i månadspriset. Nya bilar har oftast vagnskadegaranti, så en halvförsäkring räcker ofta. <a href="bilforsakring-privatleasing.html">Så fungerar det</a></p></aside>` : "") + (ri === Math.min(3, rader.length - 1) && rader.some(x => !x.forsakring) ? `<div data-annons="forsakring"></div>` : "");
        }).join("") || "<p>Inga erbjudanden i den regionen.</p>"}</div>
        ${rader.length > jmfVisa ? `<button type="button" class="visamer" id="jmfmer">Visa fler erbjudanden (${rader.length - jmfVisa} till)</button>` : ""}
        <p class="jmffot">${rader.some(r => r.milokand) ? "Står körsträckan inte i handlarens annons visar vi den inte och räknar inget pris per mil – fråga handlaren. Sådana erbjudanden kan inte bli märkta Billigast. " : ""}Priserna gäller 36 månader. Avi- och uppläggningsavgifter är inräknade i totalkostnad och kr/mil. Kontrollerat ${KONTROLL}.</p>
        ${histHtml(mk)}
        ${rader.length && rader.every(r => r.drivmedel === "El") ? `<div data-annons="laddbox"></div>` : ""}
        <div class="jmfverktyg"><button type="button" class="delaknapp" data-dela="modell">Dela sidan</button><button type="button" class="sparaknapp ${arSparad(mk) ? "vald" : ""}" data-spara="${mk}" aria-pressed="${arSparad(mk)}">${arSparad(mk) ? "♥ Sparad på Mina sidor" : "♡ Spara bilen"}</button><button type="button" class="jmfval ${JMF.har(mk) ? "vald" : ""}" data-jmf="${mk}" aria-pressed="${JMF.har(mk)}">${JMF.har(mk) ? "✓ Tillagd i jämförelsen" : "＋ Lägg till i jämförelsen"}</button><a href="rakna.html${bast ? `?leasing=${bast.m}&start=${bast.start + bast.forhojd}&ingar=${bast.ingar}&bil=${encodeURIComponent(helnamn(b0.marke, b0.mnamn))}` : ""}">Räkna på hela kostnaden</a></div>`;
      if (typeof visaAnnonser === "function") visaAnnonser();   // annonsrutor – syns bara om affiliate.js har en länk
      document.getElementById("jmfsort").value = s;
      { const f = document.getElementById("mvfran"); if (f) f.textContent = lagst != null && (jmfMil || VAL.fors || VAL.hjul) ? `Från ${kr(Math.round(lagst))}/mån med dina val` : ""; }
      if (fNyckel) { const l = jamfor.querySelectorAll(fNyckel), f = l[fNr] || l[0]; if (f) f.focus({ preventScroll: true }); }   // tangentbordet står kvar där man var
    }
    if (jamfor) {
      ritaJamfor();
      jamfor.addEventListener("toggle", e => { if (e.target.classList && e.target.classList.contains("jmffler")) jmfFlerOppen = e.target.open; else if (e.target.classList && e.target.classList.contains("vfler")) jmfValOppen = e.target.open; }, true);
      jamfor.addEventListener("change", e => {
        if (e.target.id === "jmfsort") ritaJamfor();
      });
      jamfor.addEventListener("click", e => {
        const l = e.target.closest("button[data-lan]"); if (l) { jmfRegion = l.dataset.lan; jmfVisa = 20; ritaJamfor(); return; }
        const dv = e.target.closest("button[data-driv]"); if (dv) { jmfDriv = dv.dataset.driv; jmfNiva = "Alla"; jmfMot = "Alla"; jmfKrav.clear(); jmfVisa = 20; ritaJamfor(); return; }
        const nv = e.target.closest("button[data-niva]"); if (nv) { jmfNiva = nv.dataset.niva; jmfMot = "Alla"; jmfKrav.clear(); jmfVisa = 20; ritaJamfor(); return; }
        const kv = e.target.closest("button[data-krav]"); if (kv) { const k = kv.dataset.krav; if (jmfKrav.has(k)) jmfKrav.delete(k); else { if (k !== "awd") ["Automat", "Manuell"].forEach(x => jmfKrav.delete(x)); jmfKrav.add(k); } jmfVisa = 20; ritaJamfor(); return; }
        const mv = e.target.closest("button[data-mot]"); if (mv) { jmfMot = mv.dataset.mot; jmfVisa = 20; ritaJamfor(); return; }
        if (e.target.id === "jmfmer") { const forut = jmfVisa; jmfVisa += 20; ritaJamfor(); const n = jamfor.querySelectorAll(".jmfkort")[forut], a = n && n.querySelector(".cta"); if (a) a.focus({ preventScroll: true }); return; }
        const m = e.target.closest("button[data-mil]"); if (m) { jmfMil = Number(m.dataset.mil); const nytt = jmfMil || 1000; if (VALMIL.includes(nytt)) { VAL.mil = nytt; sparaVal(); visaVal(); } ritaJamfor(); }
      });
      const bild = document.getElementById("jmfbild"), b0 = (MODELLER[document.body.dataset.modell] || [])[0];
      if (bild && b0 && b0.foto) bild.innerHTML = `<img src="${bildUrl(b0, "", 900)}" alt="${esc(helnamn(b0.marke, b0.mnamn))}" width="960" height="600">`;
    }

    // ---------- Leasinghjälp (leasinghjalp.html): kundens behov -> leasinghjalp.php ----------
    const lhForm = document.getElementById("lhform");
    if (lhForm) {   // testperiod: formuläret visas bara via inbjudningslänken (?inbjudan=…), som sparas för besöket
      let kod = new URLSearchParams(location.search).get("inbjudan") || "";
      try { if (kod) sessionStorage.setItem("lhinbjudan", kod); else kod = sessionStorage.getItem("lhinbjudan") || ""; } catch (e) {}
      if (kod) { lhForm.elements.inbjudan.value = kod; lhForm.hidden = false; const st = document.getElementById("lhstangd"); if (st) st.hidden = true; }
    }
    if (lhForm) lhForm.addEventListener("submit", async e => {
      e.preventDefault();
      const svar = lhForm.querySelector(".bevsvar"), knapp = lhForm.querySelector("button[type=submit]");
      const visa = (t, ok) => { svar.hidden = false; svar.textContent = t; svar.className = "bevsvar " + (ok ? "ok" : "fel"); svar.scrollIntoView({ behavior: MJUK, block: "center" }); };
      const f = lhForm.elements;
      if (!(Number(f.budget.value) >= 1000)) return visa("Skriv hur mycket bilen högst får kosta per månad.", false);
      if (!f.lan.value) return visa("Välj vilket län du bor i.", false);
      if (!f.namn.value.trim()) return visa("Skriv ditt namn.", false);
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.epost.value.trim())) return visa("Skriv en giltig e-postadress.", false);
      if (!f.samtycke.checked) return visa("Kryssa i rutan så att vi får ta fram alternativ åt dig.", false);
      knapp.disabled = true;
      try {
        const r = await (await fetch("/leasinghjalp.php", { method: "POST", body: new FormData(lhForm) })).json();
        visa(r.message, r.success);
        if (r.success) { lhForm.querySelectorAll("fieldset").forEach(x => x.disabled = true); knapp.hidden = true; stat("leasinghjalp"); }
      } catch (err) { visa("Det gick inte att skicka just nu. Försök igen om en stund, eller mejla kontakt@jamforprivatleasing.se.", false); }
      knapp.disabled = false;
    });

    // ---------- Min bästa leasing (min-basta-leasing.html): frågor -> personlig topplista ----------
    const mblForm = document.getElementById("mblform");
    if (mblForm) {
      const rapport = document.getElementById("mblrapport"), budget = document.getElementById("mblbudget"), btext = document.getElementById("mblbudgettext");
      const visaBudget = () => { btext.textContent = kr(Number(budget.value)); };
      budget.addEventListener("input", visaBudget);
      // Svaren ligger i adressen, så att rapporten går att dela och öppna igen
      const q = new URLSearchParams(location.search);
      if (q.has("b")) {
        budget.value = q.get("b");
        ["mil", "ladd", "v"].forEach(n => { const el = mblForm.querySelector(`input[name="${n}"][value="${q.get(n)}"]`); if (el) el.checked = true; });
        ["k", "d"].forEach(n => (q.get(n) || "").split(",").forEach(v => { const el = mblForm.querySelector(`input[name="${n}"][value="${v}"]`); if (el) el.checked = true; }));
        if (q.get("l")) mblForm.l.value = q.get("l");
      }
      visaBudget();
      const svar = () => ({
        b: Number(budget.value), mil: Number(mblForm.querySelector('input[name="mil"]:checked').value),
        k: [...mblForm.querySelectorAll('input[name="k"]:checked')].map(x => x.value), d: [...mblForm.querySelectorAll('input[name="d"]:checked')].map(x => x.value),
        ladd: mblForm.querySelector('input[name="ladd"]:checked').value, l: mblForm.l.value, v: mblForm.querySelector('input[name="v"]:checked').value });
      // Ett erbjudande räknat vid vald körsträcka; null om säljaren inte har pris för den körsträckan eller körsträckan är okänd
      const rakna = (bil, mil) => {
        if (bil.milokand) return null;
        const pm = bil.milharledd && mil > bil.mil ? null : manadFor(bil, mil);
        if (pm == null) return null;
        const m = pm + (bil.forsakring || 0), total = m * 36 + bil.start + bil.forhojd;
        return { ...bil, m, total, eff: Math.round(total / 36), varde: bil.nypris ? total / bil.nypris : null };
      };
      function urval(s, b) {
        return BILAR.map(bil => rakna(bil, s.mil)).filter(r => r && r.eff <= b
          && (!s.k.length || s.k.includes(r.kaross)) && (!s.d.length || s.d.includes(r.drivmedel))
          && (!s.l || r.lan.includes("Hela Sverige") || r.lan.includes(s.l)));
      }
      function ritaRapport(s) {
        const passar = urval(s, s.b), grupper = {};
        passar.forEach(r => (grupper[r.mkey] = grupper[r.mkey] || []).push(r));
        const modeller = Object.values(grupper).map(g => { g.sort((a, b) => a.eff - b.eff); return { bast: g[0], alla: g }; });
        const big = 1e12;
        modeller.sort(s.v === "varde" ? (a, b) => (a.bast.varde ?? big) - (b.bast.varde ?? big) || a.bast.eff - b.bast.eff : (a, b) => a.bast.eff - b.bast.eff);
        const topp = modeller.slice(0, 5), okand = BILAR.filter(b => b.milokand).length;
        const valtext = [s.k.length ? s.k.map(k => k === "SUV" ? k : k.toLowerCase()).join(", ") : "alla storlekar", s.d.length ? s.d.join(", ").toLowerCase() : "alla drivmedel", `${s.mil.toLocaleString("sv-SE")} mil/år`, s.l || "hela Sverige"].join(" · ");
        let html = `<div class="mblhuvud"><h2>Din topplista</h2><p class="mblval">Högst ${kr(s.b)}/mån · ${esc(valtext)}</p>`;
        if (!topp.length) {
          // Inget passar: visa vad som krävs med samma val, eller med lösare val
          const hogre = urval(s, 1e9).sort((a, b) => a.eff - b.eff)[0];
          html += `<p class="direktsvar">Inget erbjudande passar alla dina val just nu.${hogre ? ` Med samma val börjar priserna på <b>${kr(hogre.eff)}/mån</b> (${esc(helnamn(hogre.marke, hogre.mnamn))}). Prova att höja budgeten.` : " Prova att välja fler storlekar eller drivmedel, eller hela Sverige."}</p></div>`;
          rapport.innerHTML = html; rapport.hidden = false; rapport.scrollIntoView({ behavior: MJUK, block: "start" }); return;
        }
        const b0 = topp[0].bast;
        html += `<p class="direktsvar"><b>${modeller.length} ${modeller.length === 1 ? "modell" : "modeller"}</b> med ${passar.length} ${passar.length === 1 ? "erbjudande" : "erbjudanden"} passar dina val. ${s.v === "varde" ? "Mest bil för pengarna" : "Billigast"} är <b>${esc(helnamn(b0.marke, b0.mnamn))}</b> för <b>${kr(b0.eff)}/mån</b> hos ${esc(b0.kalla.split(/ \(|,/)[0])}.</p></div><ol class="mbllista">`;
        html += topp.map(({ bast: b, alla }, i) => {
          const fler = alla.length - 1, saljare = new Set(alla.map(x => x.kalla.split(/ \(|,/)[0])).size;
          const avg = [b.start ? `uppläggning ${kr(b.start)}` : "", b.forhojd ? `insats ${kr(b.forhojd)}` : "", b.adm ? `avi ${kr(b.adm)}/mån` : "", b.forsakring ? `försäkring ${kr(b.forsakring)}/mån ingår` : ""].filter(Boolean).join(", ");
          return `<li class="mblbil">
            <a class="mblbild" href="${b.msida}">${b.foto ? `<img src="${bildUrl(b, "", 480)}" alt="${esc(helnamn(b.marke, b.mnamn))}" loading="lazy" width="480" height="360">` : `<span class="mblingen">${esc(b.marke)}</span>`}</a>
            <div class="mblinfo">
              <p class="mblplats">#${i + 1} · ${esc(b.drivmedel)}${b.kaross ? " · " + esc(b.kaross) : ""}</p>
              <h3><a href="${b.msida}">${esc(helnamn(b.marke, b.mnamn))}</a></h3>
              <p class="mblpris"><b>${kr(b.eff)}/mån</b> ${prisInnehall(b)}</p>
              <p class="mbldetalj">${esc(helnamn(b.marke, b.modell))} hos ${esc(b.kalla)}. Hyra ${kr(b.m)}/mån${avg ? `, ${esc(avg)}` : ""}. ${Math.max(b.mil, s.mil).toLocaleString("sv-SE")} mil/år ingår. Totalt ${kr(b.total)} på 36 månader.${s.v === "varde" && b.varde != null ? ` Du betalar ${Math.round(b.varde * 100)} % av nypriset.` : ""}</p>
              <div class="mblknappar"><a class="cta" href="${ut(b.url)}" target="_blank" rel="${rel(b.url)}">Till erbjudandet</a>${fler ? `<a class="mblfler" href="${b.msida}">${fler} till inom budget${saljare > 1 ? ` hos ${saljare} säljare` : ""}</a>` : ""}</div>${arAff(b.url) ? `<small class="annons">Annonslänk</small>` : ""}
            </div></li>`;
        }).join("") + "</ol>";
        // Att tänka på – bara det som gäller dina val
        const tips = [];
        if (s.mil >= 1500) tips.push("Kolla vad övermil kostar i avtalet. Det står sällan i annonsen, och kör du mer än avtalet blir slutfakturan dyrare.");
        if (s.ladd === "nej" && topp.some(t => ["El", "Laddhybrid"].includes(t.bast.drivmedel))) tips.push("Utan laddning hemma laddar du på publika laddare, som oftast kostar mer än hemma. En laddhybrid utnyttjas bara fullt ut om den laddas ofta.");
        if (s.ladd === "vet" && topp.some(t => t.bast.drivmedel === "El")) tips.push("Ta reda på om du kan ladda hemma innan du väljer elbil – det påverkar kostnaden mer än leasingpriset ofta gör.");
        if (topp.some(t => !t.bast.forsakring)) tips.push("Försäkring ingår sällan. Lägg till din egen försäkringskostnad – <a href=\"rakna.html\">räkna på hela kostnaden här</a>.");
        tips.push("Läs vad som ingår (service, vinterhjul) och vad som gäller vid återlämning innan du skriver på. <a href=\"guide.html#checklista\">Checklista</a>.");
        html += `<section class="mbltips"><h3>Att tänka på</h3><ul>${tips.map(t => `<li>${t}</li>`).join("")}</ul></section>`;
        html += `<p class="mblfot">Priserna kommer från märkenas och handlarnas egna erbjudanden, kontrollerade ${esc(KONTROLL)}. ${okand} erbjudanden där körsträckan inte står i annonsen är inte med. Ingen kan betala för att hamna högre.</p>
          <div class="mbldela"><button type="button" class="mbldelaknapp" id="mbldela">Kopiera länk till min topplista</button><button type="button" class="mbldelaknapp" onclick="window.print()">Spara som PDF</button></div>`;
        rapport.innerHTML = html; rapport.hidden = false;
        document.getElementById("mbldela").addEventListener("click", e => { (navigator.clipboard ? navigator.clipboard.writeText(location.href) : Promise.reject()).then(() => { e.target.textContent = "Länken är kopierad ✓"; }, () => { e.target.textContent = "Kopiera länken i adressfältet"; }); });
        rapport.scrollIntoView({ behavior: MJUK, block: "start" });
      }
      mblForm.addEventListener("submit", e => {
        e.preventDefault();
        const s = svar(), p = new URLSearchParams({ b: s.b, mil: s.mil, ladd: s.ladd, v: s.v });
        if (s.k.length) p.set("k", s.k.join(",")); if (s.d.length) p.set("d", s.d.join(",")); if (s.l) p.set("l", s.l);
        history.replaceState(null, "", "?" + p.toString());
        ritaRapport(s); stat("minbasta");
      });
      if (q.has("b")) ritaRapport(svar());
    }

    // ---------- Jämför bilar sida vid sida (jamfor-bilar.html) ----------
    const sidavid = document.getElementById("sidavid");
    function ritaSidavid() {
      const q = new URLSearchParams(location.search).get("m");
      if (q) { const nya = giltiga(q.toLowerCase().split(/[,\s]+/)).slice(0, 4); if (nya.length) JMF.spara(nya); }   // bara okända namn i länken: rör inte det besökaren redan valt
      const l = JMF.lista().filter(k => MODELLER[k]), tal = n => n.toLocaleString("sv-SE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      const namn = k => helnamn(MODELLER[k][0].marke, MODELLER[k][0].mnamn);
      const alla = Object.keys(MODELLER).filter(k => !l.includes(k)).sort((a, b) => namn(a).localeCompare(namn(b), "sv"));
      const marken = [...new Set(alla.map(k => MODELLER[k][0].marke))];
      const val = `<select id="svny" aria-label="Lägg till en bil i jämförelsen"><option value="">${l.length ? "＋ Lägg till en bil" : "Välj en bil…"}</option>${marken.map(m => `<optgroup label="${esc(m)}">${alla.filter(k => MODELLER[k][0].marke === m).map(k => `<option value="${k}">${esc(namn(k))}</option>`).join("")}</optgroup>`).join("")}</select>`;
      const forslag = TOPP.filter(t => MODELLER[t.k] && !l.includes(t.k)).slice(0, 4);
      const snabb = forslag.length ? `<p class="svsnabb"><span>Populära:</span>${forslag.map(t => `<button type="button" data-lagg="${t.k}">${esc(t.namn)}</button>`).join("")}</p>` : "";
      if (l.length < 2) {
        sidavid.innerHTML = `<div class="svstart"><p class="svtom">${l.length ? `<b>${esc(namn(l[0]))}</b> är vald. Välj minst en bil till att jämföra med.` : ""}</p>
          ${l.length ? `<p class="svvald"><span>${esc(namn(l[0]))}</span><button type="button" class="lanklik" data-bort="${l[0]}">Ta bort</button></p>` : ""}
          <div class="svvalj">${val}</div>${snabb}</div>`;
        return;
      }
      // Billigaste faktiska kostnad med besökarens egna val (utan val: 1 500 mil/år) – bara där säljaren själv anger priset för den körsträckan
      const egnaVal = VAL.mil > 1000 || VAL.fors || VAL.hjul, radMil = egnaVal ? VAL.mil : 1500;
      const vid1500 = k => { const v = (MODELLER[k] || []).filter(b => !b.milokand && !(b.milharledd && b.mil < radMil)).map(b => { const p = manadFor(b, radMil); return p == null ? null : Math.round(((p + (b.forsakring || 0) + forsKost(b) + hjulKost(b)) * 36 + b.start + b.forhojd) / 36); }).filter(x => x != null); return v.length ? Math.min(...v) : null; };
      const d = l.map(k => ({ k, ...modellSammanfattning(k), m1500: vid1500(k) }));
      const minst = f => { const v = d.map(f).filter(v => v != null); return v.length ? Math.min(...v) : null; };
      const l1500 = minst(x => x.m1500), lEff = minst(x => x.bast.eff), lKrmil = minst(x => x.bast.krmil), lStart = minst(x => x.bast.forhojd + x.bast.start), lTot = minst(x => x.bast.total);
      const unik = (f, v) => d.filter(x => f(x) === v).length < d.length;   // markera bara om alla inte är lika
      const rad = (rub, f, bastF, forklaring) => `<div class="svrad${forklaring ? " viktig" : ""}"><div class="svrub">${rub}${forklaring ? `<small>${forklaring}</small>` : ""}</div>${d.map(x => `<div class="svcell${bastF && bastF(x) ? " bast" : ""}">${f(x)}</div>`).join("")}</div>`;
      sidavid.innerHTML = `
        <div class="svgrid" style="--n:${d.length}">
          <div class="svrad svhuvud"><div class="svrub"></div>${d.map(x => `<div class="svcell svbil">
            <a href="${x.bast.msida}">${x.bast.foto ? `<span class="svbild"><img src="${bildUrl(x.bast, "", 600)}" alt="" loading="lazy"></span>` : ""}<small>${esc(x.bast.marke)}</small><b>${esc(x.bast.mnamn)}</b></a>
            <button type="button" class="svbort" data-bort="${x.k}" aria-label="Ta bort ${esc(namn(x.k))}">✕</button></div>`).join("")}</div>
          ${rad("Kostnad per månad", x => `<b>${kr(x.bast.eff)}</b>`, x => x.bast.eff === lEff && unik(y => y.bast.eff, lEff), "Med insats och avgifter utslaget på 36 mån")}
          ${rad("Månadshyra", x => kr(x.bast.m))}
          ${rad("Betalas vid start", x => kr(x.bast.forhojd + x.bast.start), x => x.bast.forhojd + x.bast.start === lStart && unik(y => y.bast.forhojd + y.bast.start, lStart))}
          ${rad("Totalt på 36 månader", x => kr(x.bast.total), x => x.bast.total === lTot && unik(y => y.bast.total, lTot))}
          ${rad("Körsträcka som ingår", x => x.bast.milokand ? "Fråga handlaren" : x.bast.mil.toLocaleString("sv-SE") + " mil/år")}
          ${rad(egnaVal ? "Kostnad med dina val" : "Kostnad med 1 500 mil/år", x => x.m1500 == null ? "Fråga säljaren" : kr(x.m1500), x => x.m1500 != null && x.m1500 === l1500 && unik(y => y.m1500, l1500), egnaVal ? [milTal(radMil), ...valTillagg()].join(", ") : "Billigaste erbjudandet där säljaren anger priset")}
          ${rad("Pris per mil", x => x.bast.krmil == null ? "–" : tal(x.bast.krmil) + " kr", x => x.bast.krmil != null && x.bast.krmil === lKrmil && unik(y => y.bast.krmil, lKrmil))}
          ${rad("Drivmedel", x => esc(x.bast.drivmedel))}
          ${rad("Kaross", x => esc(x.bast.kaross || "–"))}
          ${rad("Service", x => x.bast.service ? "Ingår" : x.bast.service === false ? "Ingår inte" : "Fråga säljaren")}
          ${rad("Försäkring", x => x.bast.forsakring ? "Ingår" : "Tillkommer")}
          ${rad("Nypris", x => x.bast.nypris ? kr(x.bast.nypris) : "Uppgift saknas")}
          ${rad("Billigast hos", x => esc(x.bast.kalla.split(/ \(|,/)[0]))}
          ${rad("Erbjudanden", x => `${x.antal} st hos ${x.saljare} säljare`)}
          <div class="svrad svfot"><div class="svrub"></div>${d.map(x => `<div class="svcell"><a class="cta" href="${x.bast.msida}"><span class="svse">Se </span>${x.antal > 1 ? "erbjudanden" : "erbjudandet"}</a></div>`).join("")}</div>
        </div>
        ${l.length < 4 ? `<div class="svvalj">${val}</div>${snabb}` : `<p class="svmax">Du kan jämföra fyra bilar åt gången. Ta bort en för att lägga till en annan.</p>`}
        <p class="jmffot">Vi jämför det billigaste erbjudandet med känd körsträcka på varje modell. Kostnad per månad = allt du betalar till säljaren på 36 månader (hyra, insats och avgifter) delat på 36. Grön ruta = bäst på raden. Kontrollerat ${KONTROLL}.</p>
        <p class="svdela"><button type="button" class="delaknapp" data-dela="jamforelse">Dela jämförelsen</button></p>`;
    }
    if (sidavid) {
      ritaSidavid();
      sidavid.addEventListener("change", e => { if (e.target.id === "svny" && e.target.value) { JMF.vaxla(e.target.value); history.replaceState(null, "", location.pathname); ritaSidavid(); const n = document.getElementById("svny"); if (n) n.focus({ preventScroll: true }); } });
      sidavid.addEventListener("click", e => {
        const b = e.target.closest("button[data-bort]"); if (b) { JMF.vaxla(b.dataset.bort); history.replaceState(null, "", location.pathname); ritaSidavid(); return; }
        const n = e.target.closest("button[data-lagg]"); if (n) { if (!JMF.lista().includes(n.dataset.lagg)) JMF.vaxla(n.dataset.lagg); history.replaceState(null, "", location.pathname); ritaSidavid(); return; }
      });
    }

    // ---------- Räkna (rakna.html): hela kostnaden + leasa eller köpa ----------
    const rakna = document.getElementById("rakna");
    if (rakna) {
      const q = new URLSearchParams(location.search), v = id => Math.max(0, Number(document.getElementById(id).value) || 0), satt = (id, x) => { if (x != null && x !== "" && document.getElementById(id)) document.getElementById(id).value = x; };
      satt("rLeasing", q.get("leasing")); satt("rStart", q.get("start")); satt("rSkatt", q.get("skatt")); satt("rHjul", q.get("hjul")); satt("rIngar", q.get("ingar")); satt("kLeasing", q.get("leasing")); satt("kStart", q.get("start")); satt("kPris", q.get("pris"));
      if (q.get("bil")) document.querySelectorAll(".raknabil").forEach(x => x.textContent = "Förifyllt med " + q.get("bil") + ". ");
      const r1 = () => {
        const man = v("rLeasing"), start = v("rStart"), fors = v("rFors"), hjul = v("rHjul"), skatt = v("rSkatt"), ingar = v("rIngar"), kor = v("rKor"), over = v("rOver");
        if (!man) { document.getElementById("rSvar").innerHTML = "<p>Fyll i månadshyran, så räknar vi.</p>"; return; }
        const overmil = Math.max(0, kor - ingar) * 3, overkost = overmil * over;
        const tot = man * 36 + start + fors * 36 + hjul + skatt * 3 + overkost, mil = (kor || ingar) * 3;
        document.getElementById("rSvar").innerHTML = `<div class="rstor"><small>Faktisk kostnad</small><b>${kr(Math.round(tot / 36))}/mån</b><span>${kr(Math.round(tot))} på 36 månader${mil ? " · " + (tot / mil).toLocaleString("sv-SE", { maximumFractionDigits: 2, minimumFractionDigits: 2 }) + " kr/mil" : ""}</span></div>
          <table><tr><td>Månadshyra × 36</td><td>${kr(man * 36)}</td></tr><tr><td>Vid start (insats och avgifter)</td><td>${kr(start)}</td></tr><tr><td>Försäkring × 36</td><td>${kr(fors * 36)}</td></tr><tr><td>Vinterhjul</td><td>${kr(hjul)}</td></tr><tr><td>Fordonsskatt × 3 år</td><td>${kr(skatt * 3)}</td></tr><tr><td>Övermil (${overmil.toLocaleString("sv-SE")} mil)</td><td>${kr(overkost)}</td></tr></table>
          ${overmil && !over ? `<p class="rvarn">Du kör ${overmil.toLocaleString("sv-SE")} mil mer än avtalet tillåter på tre år. Fyll i säljarens pris per övermil – eller välj en högre körsträcka från början, det är oftast billigare.</p>` : ""}
          <p class="rnot">Drivmedel eller el, parkering, tvätt och eventuella skador vid återlämning ingår inte i beräkningen.</p>`;
      };
      const r2 = () => {
        const pris = v("kPris"), insats = Math.min(v("kInsats"), pris), ranta = v("kRanta") / 100, rest = v("kRest") / 100, serv = v("kService"), man = v("kLeasing"), start = v("kStart");
        if (!pris || !man) { document.getElementById("kSvar").innerHTML = "<p>Fyll i bilens pris och leasingens månadshyra, så jämför vi.</p>"; return; }
        const lan = pris - insats, rantekost = lan * ranta / 12 * 37 / 2, vardem = pris * (1 - rest);
        const kopa = vardem + rantekost + serv * 3, leasa = man * 36 + start, diff = kopa - leasa;
        document.getElementById("kSvar").innerHTML = `<div class="rtva"><div class="${diff > 0 ? "vinn" : ""}"><small>Leasa i 3 år</small><b>${kr(Math.round(leasa))}</b><span>${kr(Math.round(leasa / 36))}/mån</span></div><div class="${diff < 0 ? "vinn" : ""}"><small>Köpa och sälja efter 3 år</small><b>${kr(Math.round(kopa))}</b><span>${kr(Math.round(kopa / 36))}/mån</span></div></div>
          <p class="rslut">${Math.abs(diff) < 1000 ? "Det går ungefär jämnt ut." : diff > 0 ? `<b>Leasing blir ${kr(Math.round(diff))} billigare</b> med dina siffror.` : `<b>Köp blir ${kr(Math.round(-diff))} billigare</b> med dina siffror.`}</p>
          <table><tr><td>Värdeminskning (${Math.round((1 - rest) * 100)} % av priset)</td><td>${kr(Math.round(vardem))}</td></tr><tr><td>Ränta på lånet (${kr(lan)}, rak amortering 36 mån)</td><td>${kr(Math.round(rantekost))}</td></tr><tr><td>Service × 3 år</td><td>${kr(serv * 3)}</td></tr></table>
          <p class="rnot">Försäkring, skatt, däck och drivmedel kostar ungefär lika mycket i båda fallen och är därför inte med. Restvärdet är den stora osäkerheten: ingen vet vad bilen är värd om tre år. Prova gärna ett lägre restvärde och se hur svaret ändras – den risken slipper du när du leasar.</p>`;
      };
      rakna.addEventListener("input", () => { r1(); r2(); });
      r1(); r2();
    }

    // Kör rita() när något ändras, och en gång direkt när sidan laddas.
    [sok, drivmedel, sortera, markeSel, maxpris, rackSel].filter(Boolean)
      .forEach(el => el.addEventListener("input", () => { antalVisas = STEGVIS; rita(); sparaFilter(); }));
    // Rutan "Räkna med dina val" (MINAVAL i build.py)
    function visaVal() {
      const t = document.getElementById("mvtext"); if (!t) return;
      if (mil) mil.value = String(VAL.mil); if (forsakring) forsakring.value = VAL.fors || ""; if (vhjulIn) vhjulIn.value = VAL.hjul || "";
      document.querySelectorAll("#minaval [data-nollval]").forEach(x => x.hidden = !(VAL.fors || VAL.hjul || mil && mil.value !== "1000"));
      t.textContent = [milTal(mil ? Number(mil.value) : VAL.mil), ...(valTillagg().length ? valTillagg() : ["utan försäkring och vinterhjul"])].join(" · ");
    }
    function ritaOm() { if (lista) { antalVisas = STEGVIS; rita(); sparaFilter(); } if (jamfor) { jmfMil = VAL.mil > 1000 ? VAL.mil : 0; ritaJamfor(); } if (sidavid) ritaSidavid(); }
    [mil, forsakring, vhjulIn].filter(Boolean).forEach(el => el.addEventListener("change", () => {
      VAL.mil = Number(mil.value); VAL.fors = belopp(forsakring.value); VAL.hjul = belopp(vhjulIn.value); sparaVal(); visaVal(); ritaOm();
    }));
    document.addEventListener("click", e => {
      if (!e.target.closest("[data-nollval]")) return;
      VAL.mil = 1000; VAL.fors = VAL.hjul = 0; FORVAL.mil = ""; sparaVal(); visaVal(); ritaOm();
      const s = document.querySelector("#minaval summary"); if (s) s.focus({ preventScroll: true });
    });
    window.addEventListener("pageshow", e => { if (e.persisted) { lasVal(); visaVal(); ritaOm(); } });   // bakåtknappen: valen kan ha ändrats på en annan sida
    visaVal();
    if (visaMer) visaMer.onclick = () => {
      const forut = antalVisas; antalVisas += STEGVIS; rita(); sparaFilter();
      const ny = lista.children[forut] && lista.children[forut].querySelector("h3 a"); if (ny) ny.focus({ preventScroll: true });
    };

    // "Nära dig": postnummer eller webbläsarens plats (bara efter kundens godkännande)
    const postIn = document.getElementById("postnr"), platsKnapp = document.getElementById("minPlats"), platsText = document.getElementById("plattext");
    function visaPlats() {
      if (!platsText) return;
      if (postIn && MINPLATS && MINPLATS.postnr) postIn.value = MINPLATS.postnr;
      platsText.innerHTML = MINPLATS
        ? `Visar avstånd från <b>${esc(MINPLATS.text)}</b>. <button type="button" class="lanklik" id="glomPlats">Ta bort plats</button>`
        : "Valfritt. Ange postnummer eller använd din plats, så visar vi hur långt det är till lokala erbjudanden. Platsen stannar i din webbläsare och skickas inte till oss.";
      const g = document.getElementById("glomPlats");
      if (g) g.onclick = () => { sparaPlats(null); if (postIn) postIn.value = ""; visaPlats(); antalVisas = STEGVIS; rita(); };
    }
    if (postIn) postIn.addEventListener("input", () => {
      const d = postIn.value.replace(/\D/g, "");
      if (d.length === 5 && POSTNR[d.slice(0, 2)]) { sparaPlats({ pos: POSTNR[d.slice(0, 2)], text: "postnummer " + d.slice(0, 3) + " " + d.slice(3), postnr: d.slice(0, 3) + " " + d.slice(3) }); visaPlats(); antalVisas = STEGVIS; rita(); }
      else if (d.length === 5 && platsText) platsText.textContent = "Vi känner inte igen det postnumret.";
      else if (/[^\d\s]/.test(postIn.value) && platsText) platsText.textContent = "Skriv postnumret med fem siffror, t.ex. 111 22.";
    });
    if (platsKnapp) platsKnapp.onclick = () => {
      if (!navigator.geolocation || !window.isSecureContext) { platsText.textContent = "Din webbläsare kan inte dela plats här. Skriv ditt postnummer i stället."; return; }
      platsText.textContent = "Din webbläsare frågar om du vill dela din plats…";
      navigator.geolocation.getCurrentPosition(
        p => { sparaPlats({ pos: [p.coords.latitude, p.coords.longitude], text: "din plats" }); visaPlats(); antalVisas = STEGVIS; rita(); },
        () => { platsText.textContent = "Du delade inte din plats. Skriv ditt postnummer i stället."; },
        { maximumAge: 600000, timeout: 10000 });
    };
    if (radieSel) radieSel.addEventListener("input", () => { antalVisas = STEGVIS; rita(); });
    visaPlats();

    // Snabbval för drivmedel (knappar i stället för rullista)
    const chips = document.getElementById("drivchips");
    if (chips && drivmedel) chips.addEventListener("click", e => {
      const b = e.target.closest("button[data-v]"); if (!b) return;
      tryck(chips, x => x === b);
      drivmedel.value = b.dataset.v; antalVisas = STEGVIS; rita(); sparaFilter();
    });

    // Snabbval för tillval: alla / bygg din bil / färdiga erbjudanden
    const tvChips = document.getElementById("tillvalchips");
    if (tvChips && tillvalIn) {
      const pool = BILAR.filter(b => !SIDMARKE || b.marke === SIDMARKE);
      const antal = { alla: pool.length, bygg: pool.filter(b => b.tillval === "alla").length };
      antal.fardig = antal.alla - antal.bygg;
      tvChips.querySelectorAll("button").forEach(x => { const n = antal[x.dataset.v]; x.querySelector("small").textContent = n; if (!n && x.dataset.v !== "alla") x.hidden = true; });
      tvChips.addEventListener("click", e => {
        const b = e.target.closest("button[data-v]"); if (!b) return;
        tryck(tvChips, x => x === b);
        tillvalIn.value = b.dataset.v; antalVisas = STEGVIS; rita();
      });
    }

    // Fyll märkeslistan och läs ?marke= från adressen
    if (markeSel) {
      const marken = [...new Set(BILAR.map(b => b.marke))].sort((a, b) => a.localeCompare(b, "sv"));
      markeSel.innerHTML = `<option value="alla">Alla märken</option>` + marken.map(m => `<option>${m}</option>`).join("");
    }
    // Biltyp i "Fler filter" (går att kombinera med övriga filter), antal valda filter på knappen och "Visa X modeller" längst ner i rutan
    const flerRuta = lista && document.querySelector("details.flerfilter");
    if (flerRuta) {
      const rad = flerRuta.querySelector(".rad"), typer = [...new Set(BILAR.filter(b => !SIDMARKE || b.marke === SIDMARKE).map(b => b.kaross).filter(Boolean))].sort((a, b) => a.localeCompare(b, "sv"));
      if (rad && !_bd.kaross && typer.length > 1) {
        if (FORVAL.kaross && !typer.includes(FORVAL.kaross)) typer.unshift(FORVAL.kaross);
        rad.insertAdjacentHTML("afterbegin", `<div><label for="kaross">Biltyp</label><select id="kaross" autocomplete="off"><option value="">Alla biltyper</option>${typer.map(t => `<option value="${esc(t)}">${esc(t.split(",").join(", "))}</option>`).join("")}</select></div>`);
        karossSel = document.getElementById("kaross"); karossSel.value = FORVAL.kaross;
        karossSel.addEventListener("input", () => { FORVAL.kaross = karossSel.value; antalVisas = STEGVIS; rita(); sparaFilter(); });
      }
      const st = flerRuta.querySelector("summary"), antal = document.createElement("span"); antal.className = "filterantal";
      st.insertBefore(antal, st.querySelector(".filtervad"));
      flerRuta.insertAdjacentHTML("beforeend", `<button type="button" class="visafilter" data-stangfilter></button>`);
    }
    // Lista med alla märken (länkar till märkessidorna)
    // Fler filter är öppet på datorn (där finns plats), stängt på mobilen så att bilarna syns direkt
    try { if (matchMedia("(min-width: 1100px)").matches) document.querySelectorAll("details.flerfilter").forEach(d => d.open = true); } catch (e) {}
    const markeLankar = document.getElementById("markelankar");
    if (markeLankar) {
      const antal = {}; BILAR.forEach(b => antal[b.marke] = (antal[b.marke] || 0) + 1);
      markeLankar.innerHTML = Object.keys(antal).sort((a, b) => a.localeCompare(b, "sv"))
        .filter(m => m !== SIDMARKE)
        .map(m => `<a href="privatleasing-${slug(m)}.html"><b>${m}</b><small>${antal[m]} ${antal[m] === 1 ? "erbjudande" : "erbjudanden"}</small></a>`).join("");
    }
    // Antal bilar i rubriker som har data-antal
    document.querySelectorAll("[data-antal]").forEach(el => {
      el.textContent = (SIDMARKE ? BILAR.filter(b => b.marke === SIDMARKE).length : BILAR.length).toLocaleString("sv-SE");
    });
    // Förval från kategorisidan eller adressen
    if (lista) {
      if (FORVAL.q && sok) sok.value = FORVAL.q;
      const valj = (el, v) => { if (el && v && [...el.options].some(o => o.value === String(v))) el.value = v; };   // okända värden i adressen hoppas över
      if (drivmedel && FORVAL.driv && (!chips || [...chips.querySelectorAll("button")].some(x => x.dataset.v === FORVAL.driv))) drivmedel.value = FORVAL.driv;
      if (chips && drivmedel) tryck(chips, x => x.dataset.v === drivmedel.value);
      { const v = chips && chips.querySelector(".vald"); if (v && v.offsetLeft + v.offsetWidth > chips.clientWidth) chips.scrollLeft = v.offsetLeft - chips.offsetLeft - 60; }   // valt drivmedel ska synas i den svepbara raden
      if (FORVAL.tak > 0 && maxpris) { if (![...maxpris.options].some(o => Number(o.value) === FORVAL.tak)) maxpris.add(new Option(kr(FORVAL.tak), FORVAL.tak)); maxpris.value = FORVAL.tak; }
      valj(sortera, FORVAL.sort); if (FORVAL.mil) { valj(mil, FORVAL.mil); const t = document.getElementById("mvtext"); if (t) t.textContent = t.textContent.replace(/^.*?mil\/år/, milTal(Number(mil.value))); document.querySelectorAll("#minaval [data-nollval]").forEach(x => x.hidden = !(VAL.fors || VAL.hjul || mil.value !== "1000")); } valj(rackSel, FORVAL.rackvidd);
      if (markeSel && FORVAL.marke) { const o = [...markeSel.options].find(o => sokTat(o.value) === sokTat(FORVAL.marke)); if (o) markeSel.value = o.value; }
      if (matchMedia("(min-width: 721px)").matches && ["marke", "max", "rackvidd"].some(n => _qs.has(n))) document.querySelectorAll("details.flerfilter").forEach(d => d.open = true);   // visa filtren som är valda (på mobilen syns de som brickor ovanför listan)
      const v = Number(_qs.get("visa")) || 0; if (v > STEGVIS) antalVisas = Math.min(v, 600);
    }
    rita();
    jmfFalt();
    // Sök direkt från startsidan
    const startSok = document.getElementById("startsok");
    if (startSok) {
      // Förslagslista enligt mönstret combobox + listbox: pil upp/ner väljer, Enter öppnar, Esc stänger
      if (matchMedia("(max-width: 899px)").matches) startSok.q.placeholder = "T.ex. SUV under 4 000";   // den långa exempeltexten kapas på mobilen
      const falt = startSok.q, lb = document.getElementById("sokforslag"), stt = document.getElementById("soksvar"); let val = -1, fl = [], tid = 0;
      const stang = () => { lb.hidden = true; val = -1; falt.setAttribute("aria-expanded", "false"); falt.removeAttribute("aria-activedescendant"); };
      const markera = i => { val = i; [...lb.children].forEach((li, j) => li.setAttribute("aria-selected", j === i)); if (i < 0) falt.removeAttribute("aria-activedescendant"); else { falt.setAttribute("aria-activedescendant", "sf" + i); lb.children[i].scrollIntoView({ block: "nearest" }); } };
      const visa = () => {
        fl = sokForslag(falt.value); val = -1; falt.removeAttribute("aria-activedescendant");
        lb.innerHTML = fl.map((f, i) => `<li role="option" id="sf${i}" aria-selected="false"><a href="${esc(f.href)}" tabindex="-1"><b>${esc(f.text)}</b>${f.info ? `<span>${esc(f.info)}</span>` : ""}</a></li>`).join("");
        lb.hidden = !fl.length; falt.setAttribute("aria-expanded", String(!!fl.length));
        clearTimeout(tid); tid = setTimeout(() => stt.textContent = falt.value.trim().length < 2 ? "" : fl.length ? fl.length + (fl.length === 1 ? " förslag" : " förslag, välj med piltangenterna") : "Inga förslag", 600);
      };
      falt.addEventListener("input", visa); falt.addEventListener("focus", () => { if (falt.value.trim()) visa(); });
      falt.addEventListener("keydown", e => {
        if (e.key === "Escape" && !lb.hidden) { e.preventDefault(); stang(); }
        else if ((e.key === "ArrowDown" || e.key === "ArrowUp") && !e.isComposing) { if (lb.hidden) visa(); if (!fl.length) return; e.preventDefault(); const d = e.key === "ArrowDown" ? 1 : -1; markera(val < 0 ? (d > 0 ? 0 : fl.length - 1) : (val + d + fl.length) % fl.length); }
        else if (e.key === "Enter" && val >= 0) { e.preventDefault(); location.href = fl[val].href; }
      });
      startSok.addEventListener("focusout", e => { if (!startSok.contains(e.relatedTarget)) stang(); });
      lb.addEventListener("mousedown", e => e.preventDefault());   // behåll fokus i fältet tills länken öppnas
      startSok.addEventListener("submit", e => {
        e.preventDefault();
        const t = falt.value.trim(); if (!t) { location.href = "alla-bilar.html"; return; }
        const tt = sokTat(t), nycklar = Object.keys(MODELLER), b0 = k => MODELLER[k][0];
        const helt = nycklar.filter(k => sokTat(helnamn(b0(k).marke, b0(k).mnamn)) === tt), kort = nycklar.filter(k => sokTat(b0(k).mnamn) === tt);   // "id4" eller "ex30" går direkt till modellen
        const k = helt[0] || (kort.length === 1 && kort[0]), m = [...new Set(BILAR.map(b => b.marke))].find(m => sokTat(m) === (tt === "vw" ? "volkswagen" : tt));
        location.href = k ? b0(k).msida : m ? "privatleasing-" + slug(m) + ".html" : (a => a ? a.href : (u => u.filter || u.marke || !u.q ? fragaAdress(u) : "alla-bilar.html?q=" + encodeURIComponent(u.q))(tolkaFraga(t)))(amne(t));
      });
    }
    // Siffror i löptext: <span data-tal="modeller|erbjudanden|saljare|kontroll">
    const _tal = { modeller: Object.keys(MODELLER).length, erbjudanden: BILAR.length, saljare: new Set(BILAR.map(b => b.kalla.split(/ \(|,/)[0])).size, kontroll: KONTROLL };
    document.querySelectorAll("[data-tal]").forEach(el => { const x = _tal[el.dataset.tal]; if (x != null) el.textContent = typeof x === "number" ? x.toLocaleString("sv-SE") : x; });
  
    // "Visa fler frågor"
    if (document.getElementById("visaFler")) document.getElementById("visaFler").onclick = e => { document.getElementById("fragor").classList.add("visaalla"); e.target.remove(); };

    // "Hittar du inte din bil?" – intresseförfrågan som skickas till Jämföra Privatleasing
    if (document.getElementById("ejbilForm")) document.getElementById("ejbilForm").addEventListener("submit", async e => {
      e.preventDefault();
      const f = e.target, d = Object.fromEntries(new FormData(f)), svar = document.getElementById("ejbilSvar");
      const fel = [];
      if (!d.bil.trim()) fel.push("vilken bil");
      if (!d.namn.trim()) fel.push("namn");
      if (!/^\S+@\S+\.\S+$/.test(d.epost)) fel.push("en giltig e-post");
      if (!d.ok) fel.push("ditt godkännande");
      if (fel.length) { svar.textContent = "Fyll i " + fel.join(", ") + "."; return; }
      const text = `INTRESSEFÖRFRÅGAN via Jämföra Privatleasing\nBil: ${d.bil}\nBudget: ${d.budget || "–"}\nMil/år: ${d.mil || "–"}\nNamn: ${d.namn}\nE-post: ${d.epost}\nTelefon: ${d.tel || "–"}`;
      if (!LIVE) { svar.innerHTML = "<b>Tack!</b> Formuläret skickas på den riktiga sidan, jamforprivatleasing.se."; return; }
      const knapp = f.querySelector("button"); knapp.disabled = true; knapp.textContent = "Skickar…";
      try {
        const r = await fetch("bestall.php", { method: "POST", headers: { "Content-Type": "application/json", "Accept": "application/json" },
          body: JSON.stringify({ typ: "intresse", bil: d.bil, namn: d.namn, epost: d.epost, tel: d.tel, samtycke: !!d.ok, text, oppnad: SIDAN_OPPNAD, webbplats: "" }) });
        const j = await r.json().catch(() => ({}));
        if (!r.ok || String(j.success) === "false") throw 0;
        f.reset(); svar.innerHTML = "<b>Tack!</b> Vi hör av oss när vi hittar ett bra erbjudande.";
      } catch { svar.textContent = "Det gick inte att skicka just nu. Försök igen om en stund."; }
      knapp.disabled = false; knapp.textContent = "Bli kontaktad";
    });

    /* ================================================================
       KONTO (Mina sidor) OCH KONTAKT MED SÄLJAREN
       Inloggning med e-postlänk via konto.php. Samtal, sms och mejl går från besökarens egen
       telefon eller e-post direkt till säljaren – vi skickar inget åt dem och ser inte vad de skriver.
       Säljarnas telefon och e-post (SALJARE) är de som säljarna själva visar i sina annonser.
       ================================================================ */
    const KAN_KONTO = /^https?:$/.test(location.protocol) && !/claude|usercontent/.test(location.hostname);
    async function kontoAnrop(a, data) {
      const r = await fetch("konto.php", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json", "X-JP": "1" }, body: JSON.stringify({ a, ...(data || {}) }) });
      const j = await r.json().catch(() => ({})); if (r.status === 401) { KONTO.inloggad = false; uppdKontoUI(); } return j;
    }
    function lokalaSparade() { try { return JSON.parse(localStorage.getItem("jp_sparade") || "[]"); } catch (e) { return []; } }
    function sattLokala(l) { try { localStorage.setItem("jp_sparade", JSON.stringify(l.slice(0, 100))); } catch (e) {} }
    function arSparad(mk) { return (KONTO.inloggad ? KONTO.sparade : lokalaSparade()).includes(mk); }
    async function vaxlaSparad(mk) {
      const pa = !arSparad(mk);
      if (KONTO.inloggad) { const j = await kontoAnrop("spara", { mkey: mk, pa }); if (j.ok) KONTO.sparade = j.sparade; }
      else { const l = lokalaSparade().filter(x => x !== mk); if (pa) l.unshift(mk); sattLokala(l); }
      if (pa) stat("sparad", (MODELLER[mk] || [])[0]);
      uppdKontoUI();
      return pa;
    }
    function uppdKontoUI() {
      document.querySelectorAll('.navlankar a[href="mina-sidor.html"]').forEach(a => a.textContent = KONTO.inloggad ? "Mina sidor" : "Logga in");
      document.querySelectorAll("[data-spara]").forEach(b => { const pa = arSparad(b.dataset.spara); b.classList.toggle("vald", pa); b.setAttribute("aria-pressed", pa); b.textContent = pa ? "♥ Sparad på Mina sidor" : "♡ Spara bilen"; });
      if (document.getElementById("minasidor")) ritaMinaSidor();
    }
    const kontoKlar = (async () => {
      if (KAN_KONTO) try {
        const j = await (await fetch("konto.php?a=jag", { credentials: "same-origin", cache: "no-store" })).json();
        KONTO.metoder = j.metoder || [];
        if (j.inloggad) {
          Object.assign(KONTO, j);
          const lok = lokalaSparade();
          if (lok.length) { const s2 = await kontoAnrop("sparalista", { mkeys: lok }); if (s2.ok) { KONTO.sparade = s2.sparade; sattLokala([]); } }
        }
      } catch (e) {}
      uppdKontoUI();
    })();
    document.addEventListener("click", async e => {
      const b = e.target.closest("button[data-spara]"); if (!b) return;
      const pa = await vaxlaSparad(b.dataset.spara);
      if (pa && !KONTO.inloggad) visaTips(b, 'Sparad i den här webbläsaren. <a href="mina-sidor.html">Logga in</a> så finns den kvar på alla dina enheter.');
    });
    function visaTips(nara, html) {
      let t = nara.parentElement.querySelector(".kontotips"); if (!t) { t = document.createElement("p"); t.className = "kontotips"; nara.parentElement.appendChild(t); }
      t.innerHTML = html;
    }

    // ---------- Kontakta säljaren ----------
    function saljarNyckel(r) {
      if (/hedinautomotive\.se/.test(r.url || "")) return r.kalla + "|" + r.marke;
      return r.kalla.replace(/ \(via Bilweb\)$/, "");
    }
    function saljarKontakt(r) { const k = typeof SALJARE !== "undefined" ? SALJARE[saljarNyckel(r)] : null; return k && (k.tel || k.epost) ? k : null; }
    function kontaktId(r) { const id = "k" + (KONTAKTNR++); KONTAKTRADER[id] = r; return id; }
    const arMobil = t => /^07[02369]\d{7}$/.test(t || "");
    function kontaktText(r, namn, tel) {
      const pris = r.manad ? `${kr(r.manad)}/mån` : "";
      return `Hej!\n\nJag är intresserad av er ${r.marke} ${r.modell}${pris ? " för " + pris : ""} (36 mån, ${r.milokand ? "körsträcka enligt er annons" : r.mil.toLocaleString("sv-SE") + " mil/år"}).\n` +
        `Annons: ${r.url}\n\nFinns bilen kvar, och kan ni skicka ett avtalsförslag med allt som ingår?${fragLista(r) ? "\n\nJag undrar också:\n" + fragLista(r) : ""}\n\nMvh\n${namn || ""}${tel ? "\n" + tel : ""}`.trimEnd();
    }
    // Frågor om det som inte står i annonsen – skapas ur samma uppgifter som visas på kortet
    function saljarFragor(r) {
      const f = [], vill = VAL.mil > 1000 ? VAL.mil : 0, hj = hjulLage(r);
      if (r.milokand) f.push(vill ? `Hur många mil per år ingår, och vad blir månadskostnaden med ${milTal(vill)}?` : "Hur många mil per år ingår i priset?");
      else if (vill && (manadFor(r, vill) == null || (r.milharledd && vill > r.mil))) f.push(`Vad blir månadskostnaden med ${milTal(vill)}?`);
      if (r.insatsokand) f.push("Krävs någon insats eller första förhöjd hyra, och hur stor är den?");
      if (r.avgokand) f.push("Tillkommer uppläggningsavgift eller aviavgift, och hur stora är de?");
      if (r.service == null) f.push("Ingår service i månadskostnaden?");
      if (!hj) f.push("Ingår vinterhjul? Om inte, vad kostar de per månad?"); else if (hj === "t" && !r.vinterpris) f.push("Vad kostar vinterhjul per månad?");
      if (!r.avgtyp) f.push("Är månadsavgiften fast under hela avtalet, eller kan den höjas?");
      if (!r.overmil && !/övermil/i.test(r.not || "")) f.push("Vad kostar varje mil om jag kör mer än avtalet?");
      return f;
    }
    const fragLista = r => saljarFragor(r).map((x, i) => `${i + 1}. ${x}`).join("\n");
    function fragText(r) {
      return `Hej!\n\nJag är intresserad av er ${helnamn(r.marke, r.modell)}${r.manad ? " för " + kr(r.manad) + "/mån" : ""} (privatleasing 36 mån).\nAnnons: ${r.url}\n\nInnan jag bestämmer mig undrar jag:\n${fragLista(r)}\n\nMvh`;
    }
    const smsLank = (tel, text) => `sms:${tel}${/iPhone|iPad/.test(navigator.userAgent) ? "&" : "?"}body=${encodeURIComponent(text)}`;
    const mejlLank = (epost, r, text) => `mailto:${epost || ""}?subject=${encodeURIComponent("Privatleasing " + helnamn(r.marke, r.modell))}&body=${encodeURIComponent(text.replace(/\n/g, "\r\n"))}`;
    async function kopieraText(t) {
      try { await navigator.clipboard.writeText(t); return true; } catch (e) {}
      const a = document.createElement("textarea"); a.value = t; a.style.cssText = "position:fixed;top:0;opacity:0"; document.body.appendChild(a); a.select();   // äldre webbläsare
      let ok = false; try { ok = document.execCommand("copy"); } catch (e) {} a.remove(); return ok;
    }
    document.addEventListener("toggle", e => {   // rutan fylls först när den öppnas
      const d = e.target; if (!d.matches || !d.matches("details.jmffragor") || !d.open) return;
      const r = KONTAKTRADER[d.dataset.fragor], k = saljarKontakt(r) || {}, ruta = d.querySelector("div"), text = fragText(r);
      ruta.innerHTML = `<p>Det här står inte i annonsen. Skicka frågorna från din egen mejl eller telefon – vi skickar inget.</p><ol>${saljarFragor(r).map(x => `<li>${esc(x)}</li>`).join("")}</ol>
        <div class="fragknappar"><button type="button" data-fragkopiera>Kopiera frågorna</button><a data-fragsatt="mejl" href="${esc(mejlLank(k.epost, r, text))}">Öppna i mejl</a>${arMobil(k.tel) ? `<a data-fragsatt="sms" href="${esc(smsLank(k.tel, text))}">Öppna i sms</a>` : ""}</div><p class="fragsvar" role="status"></p>`;
      ruta.querySelector("[data-fragkopiera]").onclick = async () => { ruta.querySelector(".fragsvar").textContent = await kopieraText(text) ? "Kopierat. Klistra in i ett mejl eller sms till säljaren." : "Det gick inte att kopiera. Markera frågorna och kopiera själv."; };
      ruta.querySelectorAll("[data-fragsatt]").forEach(a => a.addEventListener("click", () => stat("kontakt-" + a.dataset.fragsatt, r)));
    }, true);

    // ---------- Dela en modell, en jämförelse eller en lista ----------
    // Telefonens delningsruta om den finns, annars kopieras länken. Plats och belopp följer aldrig med i länken.
    async function dela(knapp, titel, adress) {
      const u = new URL(adress, location.href).href;
      if (navigator.share && matchMedia("(pointer: coarse)").matches) { try { await navigator.share({ title: titel, url: u }); return; } catch (e) { if (e && e.name === "AbortError") return; } }
      const ok = await kopieraText(u), forr = knapp.dataset.forr || (knapp.dataset.forr = knapp.textContent);
      if (!ok) { window.prompt("Kopiera länken:", u); return; }
      knapp.textContent = "Länken är kopierad"; setTimeout(() => { knapp.textContent = forr; }, 3000);
    }
    document.addEventListener("click", e => {
      const b = e.target.closest("button[data-dela]"); if (!b) return;
      const milDel = VAL.mil > 1000 ? VAL.mil : 0;
      if (b.dataset.dela === "modell") { const m = MODELLER[document.body.dataset.modell][0]; dela(b, helnamn(m.marke, m.mnamn) + " – jämför privatleasing", location.pathname); }
      else if (b.dataset.dela === "jamforelse") dela(b, "Jämförelse av privatleasing", location.pathname + "?m=" + JMF.lista().join(","));
      else { const p = new URLSearchParams(location.search); ["visa", "mil"].forEach(n => p.delete(n)); const m = mil ? Number(mil.value) : milDel; if (m > 1000) p.set("mil", m); const q = p.toString().replace(/%2C/g, ","); dela(b, document.title, location.pathname + (q ? "?" + q : "")); }
    });

    function kontaktRuta() {
      let d = document.getElementById("kontaktruta");
      if (!d) {
        d = document.createElement("dialog"); d.id = "kontaktruta"; d.className = "kontaktruta"; d.setAttribute("aria-labelledby", "kontaktRubrik");
        d.addEventListener("click", e => { if (e.target === d || e.target.closest("[data-stang]")) d.close(); });
        document.body.appendChild(d);
      }
      return d;
    }
    async function oppnaKontakt(r) {
      const k = saljarKontakt(r); if (!k) return;
      await kontoKlar;
      const d = kontaktRuta(), handl = esc(r.kalla.replace(/ \(via Bilweb\)$/, "").split(/ \(|,/)[0]);
      d.innerHTML = `<div class="kinner">
        <button type="button" class="kstang" data-stang aria-label="Stäng">✕</button>
        <h2 id="kontaktRubrik">Kontakta ${handl}</h2>
        <p class="kkbil">${esc(helnamn(r.marke, r.modell))} · <b>${r.manad ? kr(r.manad) + "/mån" : ""}</b> · 36 mån${r.milokand ? "" : " · " + r.mil.toLocaleString("sv-SE") + " mil/år"}</p>
        <div class="kkfalt"><label>Ditt namn<input id="kNamn" autocomplete="name" value="${esc(KONTO.namn)}"></label><label>Din telefon<input id="kTel" type="tel" autocomplete="tel" inputmode="tel" value="${esc(KONTO.telefon)}"></label></div>
        <label class="ktextrub" for="kText">Meddelande <small>(du kan ändra det)</small></label>
        <textarea id="kText" rows="8"></textarea>
        <div class="kkval">
          ${k.tel ? `<a class="kkknapp ring" data-satt="ring" href="tel:${k.tel}">📞 Ring ${esc(k.visa || k.tel)}</a>` : ""}
          ${k.epost ? `<button type="button" class="kkknapp skicka" id="kSkicka">${KONTO.inloggad || !KAN_KONTO ? "✉️ Skicka till säljaren" : "✉️ Logga in och skicka"}</button>` : ""}
          ${arMobil(k.tel) ? `<a class="kkknapp sms" data-satt="sms" href="#">💬 Skicka sms</a>` : ""}
          <a class="kkknapp kkannons" data-satt="annons" href="${ut(r.url)}" target="_blank" rel="${rel(r.url)}">Se annonsen</a>
        </div>
        <p class="kkfel" id="kFel" hidden></p>
        ${k.epost ? `<p class="kkinfo">${KONTO.inloggad || !KAN_KONTO ? "<b>Skicka</b> mejlar ditt meddelande till säljaren med din e-post" + (KONTO.epost ? " (" + esc(KONTO.epost) + ")" : "") + " som svarsadress – säljaren svarar direkt till dig, och du får en kopia." : "För att skicka direkt härifrån behöver du vara inloggad, så att säljaren vet att förfrågan kommer från en riktig person. Det tar en halv minut med Google eller e-post."} <a href="#" id="kMejlapp">Eller öppna i din egen mejlapp</a>.</p>` : ""}
        <p class="kkinfo">Ring och sms går från din egen telefon direkt till säljaren. ${KONTO.inloggad ? "Kontakten sparas på <a href=\"mina-sidor.html\">Mina sidor</a>." : ""}</p>
      </div>`;
      const txt = d.querySelector("#kText"), nm = d.querySelector("#kNamn"), tl = d.querySelector("#kTel");
      const fyll = () => { txt.value = kontaktText(r, nm.value.trim(), tl.value.trim()); };
      fyll(); let andrad = false; txt.addEventListener("input", () => andrad = true);
      [nm, tl].forEach(f => f.addEventListener("input", () => { if (!andrad) fyll(); }));
      const sk = d.querySelector("#kSkicka"), fel = d.querySelector("#kFel"), handlNamn = r.kalla.replace(/ \(via Bilweb\)$/, "");
      const mejlapp = d.querySelector("#kMejlapp");
      if (mejlapp) mejlapp.addEventListener("click", ev => { ev.preventDefault(); location.href = `mailto:${k.epost}?subject=${encodeURIComponent("Privatleasing " + helnamn(r.marke, r.modell))}&body=${encodeURIComponent(txt.value)}`;
        stat("kontakt-mejl", r); if (KONTO.inloggad) kontoAnrop("kontakt", { mkey: r.mkey, bil: helnamn(r.marke, r.modell), saljare: handlNamn, satt: "mejl", pris: r.manad, url: r.url }); });
      if (sk) sk.addEventListener("click", async () => {
        fel.hidden = true;
        if (KAN_KONTO && !KONTO.inloggad) {
          try { localStorage.setItem("jp_tillbaka", JSON.stringify({ url: location.pathname + location.search, bil: helnamn(r.marke, r.modell), t: Date.now() })); } catch (e) {}
          location.href = "mina-sidor.html"; return;
        }
        if (!nm.value.trim()) { fel.hidden = false; fel.textContent = "Skriv ditt namn så att säljaren vet vem du är."; nm.focus(); return; }
        if (!KAN_KONTO) { fel.hidden = false; fel.textContent = "Förhandsvisning – här skickas inget. På jamforprivatleasing.se går förfrågan iväg till säljaren."; return; }
        sk.disabled = true; sk.textContent = "Skickar…";
        try {
          const j = await kontoAnrop("skicka", { saljare: saljarNyckel(r), mkey: r.mkey, bil: helnamn(r.marke, r.modell), pris: r.manad, url: r.url, text: txt.value, namn: nm.value.trim(), telefon: tl.value.trim() });
          if (j.ok) {
            stat("kontakt-skickat", r); if (window.jpHandelse) jpHandelse("kontakt", { satt: "skickat", saljare: handl, bil: helnamn(r.marke, r.mnamn) });
            KONTO.namn = KONTO.namn || nm.value.trim(); KONTO.telefon = KONTO.telefon || tl.value.trim();
            d.querySelector(".kinner").innerHTML = `<button type="button" class="kstang" data-stang aria-label="Stäng">✕</button><h2>Skickat ✓</h2>
              <p>Din förfrågan om ${esc(helnamn(r.marke, r.modell))} har skickats till <b>${esc(j.till || handlNamn)}</b>. Svaret kommer till <b>${esc(KONTO.epost)}</b> – du har också fått en kopia.</p>
              <p class="kkinfo">Förfrågan finns under <a href="mina-sidor.html">Mina sidor</a>.</p><button type="button" class="kkknapp" data-stang>Stäng</button>`;
            return;
          }
          fel.hidden = false; fel.textContent = j.fel || "Det gick inte att skicka just nu. Försök igen om en stund.";
          if (j.inloggad === false) { KONTO.inloggad = false; }
        } catch (e) { fel.hidden = false; fel.textContent = "Det gick inte att skicka just nu. Försök igen om en stund."; }
        sk.disabled = false; sk.textContent = "✉️ Skicka till säljaren";
      });
      d.querySelectorAll("[data-satt]").forEach(a => a.addEventListener("click", ev => {
        const satt = a.dataset.satt, amne = `Privatleasing ${r.marke} ${r.modell}`;
        if (satt === "mejl") { ev.preventDefault(); location.href = `mailto:${k.epost}?subject=${encodeURIComponent(amne)}&body=${encodeURIComponent(txt.value)}`; }
        if (satt === "sms") { ev.preventDefault(); location.href = `sms:${k.tel}${/iPhone|iPad/.test(navigator.userAgent) ? "&" : "?"}body=${encodeURIComponent(txt.value)}`; }
        stat("kontakt-" + satt, r); if (window.jpHandelse) jpHandelse("kontakt", { satt, saljare: handl, bil: helnamn(r.marke, r.mnamn) });
        if (KONTO.inloggad) {
          kontoAnrop("kontakt", { mkey: r.mkey, bil: helnamn(r.marke, r.modell), saljare: r.kalla.replace(/ \(via Bilweb\)$/, ""), satt, pris: r.manad, url: r.url });
          if (nm.value.trim() !== KONTO.namn || tl.value.trim() !== KONTO.telefon) { KONTO.namn = nm.value.trim(); KONTO.telefon = tl.value.trim(); kontoAnrop("uppgifter", { namn: KONTO.namn, telefon: KONTO.telefon }); }
        }
      }));
      if (d.showModal) d.showModal(); else d.setAttribute("open", "");
      stat("kontaktruta", r);
    }
    document.addEventListener("click", e => {
      const b = e.target.closest("button[data-kontakt]"); if (!b) return;
      const r = KONTAKTRADER[b.dataset.kontakt]; if (r) oppnaKontakt(r);
    });

    // ---------- Mina sidor ----------
    let msLage = "", msEpost = "";
    function ritaMinaSidor() {
      const el = document.getElementById("minasidor"); if (!el) return;
      if (!KONTO.inloggad) {
        const met = KAN_KONTO ? (KONTO.metoder || []) : ["google"], metNamn = { google: "Google", facebook: "Facebook" };
        const metHtml = met.length ? `<div class="msmed">${met.map(p => `<a class="msmedknapp ms-${p}" href="konto.php?a=med&p=${p}" rel="nofollow">Fortsätt med ${metNamn[p]}</a>`).join("")}</div><p class="mseller"><span>eller med e-post</span></p>` : "";
        el.innerHTML = msLage === "skickat"
          ? `<section class="mskort"><h2>Kolla din e-post</h2><p>Vi har skickat en inloggningslänk till <b>${esc(msEpost)}</b>. Den gäller i 20 minuter. Hittar du den inte – titta i skräpposten.</p><button type="button" class="lank" id="msIgen">Skicka till en annan adress</button></section>`
          : `<section class="mskort"><h2>Logga in eller skapa konto</h2>
              ${metHtml}<p>Skriv din e-post så mejlar vi en inloggningslänk. Inget lösenord behövs – finns det inget konto skapas ett.</p>
              <form id="msForm" class="msform" novalidate><input type="email" id="msEpost" required autocomplete="email" placeholder="din@epost.se" aria-label="Din e-postadress"><button type="submit">Skicka länk</button></form>
              <p class="msfel" id="msFel" hidden></p>
              <ul class="msfordelar"><li><b>Spara bilar</b> och se det lägsta priset varje gång du kommer tillbaka</li><li><b>Kontakta säljare</b> med dina uppgifter ifyllda</li><li><b>Se vilka säljare</b> du har ringt eller mejlat, och om vilken bil</li></ul>
              <p class="msliten">Vi sparar bara din e-post${met.length ? " (och ditt namn om du loggar in med " + met.map(p => metNamn[p]).join(" eller ") + ")" : ""} och det du själv lägger in. Du kan radera kontot när du vill. <a href="integritetspolicy.html#konto">Så hanterar vi dina uppgifter</a>.</p>
            </section>` + msSparade(lokalaSparade());
        if (!KAN_KONTO) el.insertAdjacentHTML("afterbegin", `<p class="msforhand">Förhandsvisning – inloggningen fungerar först på jamforprivatleasing.se.</p>`);
        el.querySelectorAll(".msmedknapp").forEach(a => a.addEventListener("click", ev => { if (!KAN_KONTO) ev.preventDefault(); }));
        const f = document.getElementById("msForm");
        if (f) f.addEventListener("submit", async ev => {
          ev.preventDefault(); if (!KAN_KONTO) return; const ep = document.getElementById("msEpost").value.trim(), fel = document.getElementById("msFel"), kn = f.querySelector("button");
          if (!/^\S+@\S+\.\S+$/.test(ep)) { fel.hidden = false; fel.textContent = "Skriv din e-postadress."; return; }
          kn.disabled = true; kn.textContent = "Skickar…";
          try { const j = await kontoAnrop("lank", { epost: ep }); if (j.ok) { msLage = "skickat"; msEpost = ep; ritaMinaSidor(); return; } fel.hidden = false; fel.textContent = j.fel || "Det gick inte just nu. Försök igen om en stund."; }
          catch (e2) { fel.hidden = false; fel.textContent = "Det gick inte just nu. Försök igen om en stund."; }
          kn.disabled = false; kn.textContent = "Skicka länk";
        });
        const ig = document.getElementById("msIgen"); if (ig) ig.onclick = () => { msLage = ""; ritaMinaSidor(); };
        return;
      }
      const datum = t => new Date(t * 1000).toLocaleDateString("sv-SE", { day: "numeric", month: "short", year: "numeric" });
      const sattTxt = { ring: "📞 Ringde", sms: "💬 Sms", mejl: "✉️ Mejlade", skickat: "✉️ Skickade förfrågan", annons: "↗ Öppnade annonsen" };
      let tillbaka = null; try { tillbaka = JSON.parse(localStorage.getItem("jp_tillbaka") || "null"); localStorage.removeItem("jp_tillbaka"); } catch (e) {}
      const tbHtml = tillbaka && Date.now() - tillbaka.t < 3600000 && /^\/[\w\-\/.]*$/.test(tillbaka.url) ? `<a class="mstillbaka" href="${esc(tillbaka.url)}">← Tillbaka till ${esc(tillbaka.bil)} och skicka din förfrågan</a>` : "";
      el.innerHTML = tbHtml + `<section class="mskort"><h2>Hej${KONTO.namn ? " " + esc(KONTO.namn.split(" ")[0]) : ""}!</h2><p>Du är inloggad som <b>${esc(KONTO.epost)}</b>.</p></section>`
        + msSparade(KONTO.sparade)
        + `<section class="mskort"><h2>Mina kontakter</h2>${KONTO.kontakter.length ? `<ul class="mskontakter">${KONTO.kontakter.map(k => `<li><div><b>${esc(k.bil)}</b><span>${esc(k.saljare)}${k.pris ? " · " + kr(k.pris) + "/mån" : ""}</span></div><div class="mskmeta">${sattTxt[k.satt] || ""} · ${datum(k.t)}${k.url ? ` · <a href="${esc(k.url)}" target="_blank" rel="noopener">Annonsen</a>` : ""}${MODELLER[k.mkey] ? ` · <a href="privatleasing-${k.mkey}.html">Jämför igen</a>` : ""}</div></li>`).join("")}</ul>` : "<p>Du har inte kontaktat någon säljare än. Tryck på <b>Kontakta säljaren</b> på ett erbjudande.</p>"}</section>`
        + `<section class="mskort"><h2>Mina uppgifter</h2><p class="msliten">Fylls i när du kontaktar en säljare. Valfritt.</p>
            <form id="msUpp" class="msupp"><label>Namn<input id="msNamn" autocomplete="name" value="${esc(KONTO.namn)}"></label><label>Telefon<input id="msTel" type="tel" autocomplete="tel" value="${esc(KONTO.telefon)}"></label><button type="submit">Spara</button><span id="msUppOk" class="msok" hidden>Sparat ✓</span></form></section>`
        + `<section class="mskort"><h2>Konto</h2><div class="mskonto"><button type="button" id="msUt">Logga ut</button><button type="button" id="msRadera" class="farlig">Radera mitt konto</button></div><p class="msliten" id="msRaderaInfo" hidden>Tryck igen för att radera kontot, dina sparade bilar och kontakthistoriken. Det går inte att ångra.</p></section>`;
      document.getElementById("msUpp").addEventListener("submit", async ev => {
        ev.preventDefault(); KONTO.namn = document.getElementById("msNamn").value.trim(); KONTO.telefon = document.getElementById("msTel").value.trim();
        const j = await kontoAnrop("uppgifter", { namn: KONTO.namn, telefon: KONTO.telefon }); if (j.ok) document.getElementById("msUppOk").hidden = false;
      });
      document.getElementById("msUt").onclick = async () => { await kontoAnrop("ut"); Object.assign(KONTO, { inloggad: false, epost: "", namn: "", telefon: "", sparade: [], kontakter: [] }); uppdKontoUI(); };
      let radSteg = 0; document.getElementById("msRadera").onclick = async () => {
        if (!radSteg++) { document.getElementById("msRaderaInfo").hidden = false; document.getElementById("msRadera").textContent = "Ja, radera allt"; return; }
        const j = await kontoAnrop("radera"); if (j.ok) { Object.assign(KONTO, { inloggad: false, epost: "", namn: "", telefon: "", sparade: [], kontakter: [] }); msLage = "raderat"; uppdKontoUI();
          document.getElementById("minasidor").insertAdjacentHTML("afterbegin", '<p class="msok">Ditt konto och allt som hörde till det är raderat.</p>'); }
      };
    }
    function msSparade(lista) {
      const l = giltiga(lista);
      if (!l.length) return KONTO.inloggad ? `<section class="mskort"><h2>Sparade bilar</h2><p>Du har inga sparade bilar än. Tryck på <b>♡ Spara bilen</b> på en bils sida.</p></section>` : "";
      return `<section class="mskort"><h2>Sparade bilar${KONTO.inloggad ? "" : " i den här webbläsaren"}</h2><div class="mssparade">${l.map(mk => {
        const sm = modellSammanfattning(mk), b = sm.bast;
        return `<article><a href="privatleasing-${mk}.html">${b.foto ? `<img src="${bildUrl(b, "", 400)}" alt="" loading="lazy">` : ""}<b>${esc(helnamn(b.marke, b.mnamn))}</b><span>från <b>${kr(b.eff)}/mån</b> · ${sm.antal} ${sm.antal === 1 ? "erbjudande" : "erbjudanden"}</span></a><button type="button" data-spara="${mk}" class="sparaknapp vald">♥ Sparad</button></article>`;
      }).join("")}</div></section>`;
    }
    if (new URLSearchParams(location.search).get("inloggad") === "1") { try { history.replaceState(null, "", location.pathname); } catch (e) {} }


// ---------- Ljust/mörkt läge (ljust är standard, valet sparas i webbläsaren) ----------
(function () {
  const k = document.getElementById("temaKnapp"); if (!k) return;
  const uppd = () => {
    const mork = document.documentElement.dataset.tema === "mork", txt = mork ? "Byt till ljust läge" : "Byt till mörkt läge";
    k.setAttribute("aria-label", txt); k.title = txt;
    const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = mork ? "#07121D" : "#FFFFFF";
  };
  k.addEventListener("click", () => {
    const ny = document.documentElement.dataset.tema === "mork" ? "ljus" : "mork";
    document.documentElement.dataset.tema = ny; try { localStorage.setItem("jp_tema", ny); } catch (e) {}
    uppd();
  });
  uppd();
})();
