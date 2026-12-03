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

// ---- Bilförsäkring ----
// När du blivit godkänd i ett försäkringsprogram: klistra in spårningslänken och namnet nedan.
// Då visas knappen "Jämför bilförsäkring" (märkt Annons) på modellsidorna och på guiden. Tomt = ingen knapp.
const FORSAKRING = { namn: "", lank: "" };
function visaForsakring() {
  if (!FORSAKRING.lank) return;
  const ren = t => String(t || "").replace(/[<>&"]/g, "");
  document.querySelectorAll("[data-forsakring]").forEach(el => {
    if (el.dataset.klar) return; el.dataset.klar = "1";
    const bil = el.dataset.forsakring;
    el.innerHTML = '<p class="forsknapp"><a class="cta" href="' + FORSAKRING.lank + '" target="_blank" rel="sponsored noopener">Jämför bilförsäkring' + (bil ? " för " + ren(bil) : "") + ' ↗</a><small>Annons' + (FORSAKRING.namn ? " – " + ren(FORSAKRING.namn) : "") + '</small></p>';
  });
  document.querySelectorAll("[data-forsakring-lank]").forEach(el => {
    if (el.dataset.klar) return; el.dataset.klar = "1";
    el.innerHTML = ' · <a href="' + FORSAKRING.lank + '" target="_blank" rel="sponsored noopener">Jämför bilförsäkring ↗</a> <small>(Annons)</small>';
  });
}
document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", visaForsakring) : visaForsakring();
