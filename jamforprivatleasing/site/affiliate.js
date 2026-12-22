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
