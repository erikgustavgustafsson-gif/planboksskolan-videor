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
    const KONTROLL = "21 dec 2026"; // uppdateras vid varje daglig kontroll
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
    const BWORT = {"Karlskrona":[[56.16,15.59],"Blekinge"],"Kalmar":[[56.66,16.36],"Kalmar"],"Motala":[[58.41,15.62],"Östergötland"],"Gävle":[[60.67,17.14],"Gävleborg"],"Mölndal":[[57.66,12.01],"Västra Götaland"],"Helsingborg":[[56.05,12.69],"Skåne"],"Hudiksvall":[[61.0,16.8],"Gävleborg"],"Ängelholm":[[55.8,13.4],"Skåne"],"Jönköping":[[57.78,14.16],"Jönköping"],"Kista":[[59.4,17.94],"Stockholm"],"Växjö":[[56.88,14.81],"Kronoberg"],"Åskloster":[[56.9,12.7],"Halland"],"Handen":[[59.17,18.14],"Stockholm"],"Stockholm":[[59.33,18.07],"Stockholm"],"Segeltorp":[[59.28,17.94],"Stockholm"],"Danderyd":[[59.4,18.04],"Stockholm"],"Södertälje":[[59.2,17.63],"Stockholm"],"Sundsvall":[[62.39,17.31],"Västernorrland"],"Norrtälje":[[59.76,18.7],"Stockholm"],"Kungälv":[[57.87,11.98],"Västra Götaland"],"Karlstad":[[59.38,13.5],"Värmland"],"Kristianstad":[[56.03,14.16],"Skåne"],"Malmö":[[55.6,13.0],"Skåne"],"Lund":[[55.7,13.19],"Skåne"],"Trollhättan":[[58.28,12.29],"Västra Götaland"],"Halmstad":[[56.67,12.86],"Halland"],"Hisings Kärra":[[57.9,12.6],"Västra Götaland"],"Åby":[[58.41,15.62],"Östergötland"],"Uppsala":[[59.86,17.64],"Uppsala"],"Falkenberg":[[56.9,12.7],"Halland"],"Linköping":[[58.41,15.62],"Östergötland"],"Täby":[[59.44,18.07],"Stockholm"],"Skärholmen":[[59.28,17.91],"Stockholm"],"Vällingby":[[59.33,18.07],"Stockholm"],"Upplands Väsby":[[59.52,17.91],"Stockholm"],"Västra Frölunda":[[57.9,12.6],"Västra Götaland"],"Borlänge":[[60.48,15.43],"Dalarna"],"Oskarshamn":[[56.66,16.36],"Kalmar"],"Varberg":[[57.11,12.25],"Halland"],"Österhaninge":[[59.33,18.07],"Stockholm"],"Falun":[[60.61,15.63],"Dalarna"],"Saltsjö-Boo":[[59.33,18.07],"Stockholm"],"Norrköping":[[58.59,16.19],"Östergötland"],"Örebro":[[59.27,15.21],"Örebro"],"Borås":[[57.72,12.94],"Västra Götaland"],"Alingsås":[[57.9,12.6],"Västra Götaland"],"Västerås":[[59.61,16.55],"Västmanland"],"Värnamo":[[57.78,14.16],"Jönköping"],"Nacka Strand":[[59.33,18.07],"Stockholm"],"Bromma":[[59.34,17.94],"Stockholm"],"Eskilstuna":[[59.37,16.51],"Södermanland"],"Karlshamn":[[56.17,14.86],"Blekinge"],"Nässjö":[[57.78,14.16],"Jönköping"],"Kungsängen":[[59.48,17.75],"Stockholm"],"Järfälla":[[59.43,17.83],"Stockholm"],"Arvika":[[59.38,13.5],"Värmland"],"Åkersberga":[[59.48,18.3],"Stockholm"],"Ludvika":[[60.6,15.4],"Dalarna"],"Lindesberg":[[59.27,15.21],"Örebro"],"Östergötland":[[58.41,15.62],"Östergötland"],"Västra Götaland":[[57.9,12.6],"Västra Götaland"],"Västervik":[[56.66,16.36],"Kalmar"],"Uddevalla":[[58.35,11.94],"Västra Götaland"],"Nacka":[[59.31,18.16],"Stockholm"],"Solna":[[59.36,18.0],"Stockholm"],"Mora":[[60.6,15.4],"Dalarna"],"Hässleholm":[[55.8,13.4],"Skåne"],"Tranås":[[57.78,14.16],"Jönköping"],"Eksjö":[[57.78,14.16],"Jönköping"],"Lidköping":[[58.5,13.16],"Västra Götaland"],"Sollentuna":[[59.33,18.07],"Stockholm"],"Östhammar":[[59.86,17.64],"Uppsala"],"Haninge":[[59.17,18.14],"Stockholm"],"Kungsbacka":[[57.49,12.08],"Halland"],"Kungens Kurva":[[59.33,18.07],"Stockholm"],"Sundbyberg":[[59.36,17.97],"Stockholm"],"Trelleborg":[[55.8,13.4],"Skåne"],"Hisings Backa":[[57.75,11.93],"Västra Götaland"],"Askim":[[57.63,11.94],"Västra Götaland"],"Arlandastad":[[59.33,18.07],"Stockholm"],"Nyköping":[[58.75,17.01],"Södermanland"],"Skee":[[57.9,12.6],"Västra Götaland"],"Vallentuna":[[59.53,18.08],"Stockholm"],"Enköping":[[59.64,17.08],"Uppsala"],"Köping":[[59.61,16.55],"Västmanland"]};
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

    const BILAR = [
      // --- HEDIN START: Hedin Automotives lagerbilar med privatleasingpris (genereras av verktyg/gen_hedin.py – ändra inte för hand) ---
      HD("BMW", "1-serie", "1-serie", "bmw120", "Bensin", 2495, 1000, 595, 55, "Solna", [59.36, 18.0], "246888/pc-nc-bmw-120-2026", 0, "", 0),
      HD("BMW", "1-serie", "1-serie", "bmw120", "Bensin", 2495, 1000, 595, 55, "Kista", [59.4, 17.94], "246889/pc-nc-bmw-120-2026", 0, "", 0),
      HD("BMW", "1-serie", "1-serie", "bmw120", "Bensin", 2495, 1000, 595, 55, "Sundsvall", [62.39, 17.31], "246885/pc-nc-bmw-120-2026", 0, "", 0),
      HD("BMW", "1-serie", "1-serie", "bmw120", "Bensin", 2495, 1000, 595, 55, "Luleå", [65.58, 22.15], "246881/pc-nc-bmw-120-2026", 1, "", 0),
      HD("BMW", "1-serie", "1-serie", "bmw120", "Bensin", 2495, 1000, 595, 55, "Bromma", [59.34, 17.94], "246883/pc-nc-bmw-120-2026", 0, "", 0),
      HD("BMW", "1-serie", "1-serie", "bmw120", "Bensin", 2923, 1000, 595, 55, "Uppsala", [59.86, 17.64], "265275/pc-nc-bmw-120-2026", 0, "", 0),
      HD("BMW", "1-serie", "1-serie", "bmw120", "Bensin", 2924, 1000, 595, 55, "Danderyd", [59.4, 18.04], "265413/pc-nc-bmw-120-2026", 0, "", 0),
      HD("BMW", "1-serie", "1-serie", "bmw120", "Bensin", 2924, 1000, 595, 55, "Gävle", [60.67, 17.14], "265277/pc-nc-bmw-120-2026", 0, "", 0),
      HD("BMW", "1-serie", "1-serie", "bmw120", "Bensin", 3039, 1000, 595, 55, "Gävle", [60.67, 17.14], "265264/pc-nc-bmw-120-2026", 0, "", 0),
      HD("BMW", "1-serie", "1-serie", "bmw120", "Bensin", 3045, 1000, 595, 55, "Solna", [59.36, 18.0], "265263/pc-nc-bmw-120-2026", 0, "", 0),
      HD("BMW", "1-serie", "1-serie", "bmw120", "Bensin", 3049, 1000, 595, 55, "Sundsvall", [62.39, 17.31], "265409/pc-nc-bmw-120-2026", 0, "", 0),
      HD("BMW", "1-serie", "1-serie", "bmw120", "Bensin", 3049, 1000, 595, 55, "Umeå", [63.83, 20.26], "265411/pc-nc-bmw-120-2026", 0, "", 0),
      HD("BMW", "1-serie", "1-serie", "bmw120", "Bensin", 3049, 1000, 595, 55, "Kista", [59.4, 17.94], "265273/pc-nc-bmw-120-2026", 0, "", 0),
      HD("BMW", "1-serie", "1-serie", "bmw120", "Bensin", 3049, 1000, 595, 55, "Danderyd", [59.4, 18.04], "265274/pc-nc-bmw-120-2026", 0, "", 0),
      HD("BMW", "1-serie", "1-serie", "bmw120", "Bensin", 3049, 1000, 595, 55, "Gävle", [60.67, 17.14], "265271/pc-nc-bmw-120-2026", 0, "", 0),
      HD("BMW", "1-serie", "1-serie", "bmw120", "Bensin", 3049, 1000, 595, 55, "Bromma", [59.34, 17.94], "265269/pc-nc-bmw-120-2026", 0, "", 0),
      HD("BMW", "1-serie", "1-serie", "bmw120", "Bensin", 3049, 1000, 595, 55, "Östersund", [63.18, 14.64], "265267/pc-nc-bmw-120-2026", 0, "", 0),
      HD("BMW", "1-serie", "1-serie", "bmw120", "Bensin", 3511, 1000, 595, 55, "Kista", [59.4, 17.94], "250251/pc-nc-bmw-120-2026", 0, "", 0),
      HD("BMW", "1-serie", "1-serie", "bmw120", "Bensin", 3548, 1000, 595, 55, "Gävle", [60.67, 17.14], "250252/pc-nc-bmw-120-2026", 1, "", 0),
      HD("BMW", "1-serie", "1-serie", "bmw120", "Bensin", 3548, 1000, 595, 55, "Danderyd", [59.4, 18.04], "250250/pc-nc-bmw-120-2026", 0, "", 0),
      HD("BMW", "1-serie", "1-serie", "bmw120", "Bensin", 3548, 1000, 595, 55, "Kista", [59.4, 17.94], "250249/pc-nc-bmw-120-2026", 0, "", 0),
      HD("BMW", "1-serie", "1-serie", "bmw120", "Bensin", 3548, 1000, 595, 55, "Umeå", [63.83, 20.26], "250232/pc-nc-bmw-120-2026", 0, "", 0),
      HD("BMW", "1-serie", "1-serie", "bmw120", "Bensin", 3695, 1000, 595, 55, "Luleå", [65.58, 22.15], "202306/pc-nc-bmw-120-2026", 1, "", 0),
      HD("BMW", "1-serie", "1-serie", "bmw120", "Bensin", 3734, 1000, 595, 55, "Luleå", [65.58, 22.15], "202323/pc-nc-bmw-120-2026", 1, "", 0),
      HD("BMW", "i3", "i3 50 xDrive M Sport Edition", null, "El", 9497, 1000, 595, 55, "Östersund", [63.18, 14.64], "264321/pc-nc-bmw-i3-2026", 0, "", 0),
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
      HD("Dacia", "Sandero Stepway", "Sandero Stepway EXTREME TCe110", null, "Bensin", 2190, 1000, 995, 59, "Halmstad", [56.67, 12.86], "245842/pc-nc-dacia-sandero-stepway-2026", 1, "", 0),
      HD("Dacia", "Sandero Stepway", "Sandero Stepway 110 EXTREME FACELIFT", null, "Bensin", 2190, 3000, 995, 59, "Kista", [59.4, 17.94], "234900/pc-nc-dacia-sandero-stepway-2026", 1, "", 0),
      HD("Dacia", "Sandero Stepway", "Sandero Stepway", null, "Bensin", 2190, 1000, 995, 59, "Västerås", [59.61, 16.55], "219243/pc-nc-dacia-sandero-stepway-2026", 1, "", 0),
      HD("Dacia", "Sandero Stepway", "SANDERO STEPWAY EXTREME TCE 110", null, "Bensin", 2290, 1000, 995, 59, "Halmstad", [56.67, 12.86], "266219/pc-nc-dacia-sandero-stepway-2027", 0, "", 0),
      HD("Dacia", "Sandero Stepway", "SANDERO STEPWAY EXTREME", null, "Bensin", 2290, 1000, 995, 59, "Mölndal", [57.66, 12.01], "264755/pc-nc-dacia-sandero-stepway-2027", 1, "", 0),
      HD("Dacia", "Sandero Stepway", "Sandero Stepway EXTREME TCE 110", null, "Bensin", 2290, 1000, 995, 59, "Kristianstad", [56.03, 14.16], "261652/pc-nc-dacia-sandero-stepway-2027", 1, "", 0),
      HD("Dacia", "Sandero Stepway", "Sandero Stepway EXTREME TCE 1", null, "Bensin", 2290, 1000, 995, 59, "Halmstad", [56.67, 12.86], "261686/pc-nc-dacia-sandero-stepway-2027", 0, "", 0),
      HD("Dacia", "Sandero Stepway", "SANDERO STEPWAY EXTREME TCE 110", null, "Bensin", 2290, 1000, 995, 59, "Trelleborg", null, "261650/pc-nc-dacia-sandero-stepway-2026", 1, "", 0),
      HD("Dacia", "Sandero Stepway", "SANDERO STEPWAY EXTREME TCE 110", null, "Bensin", 2290, 1000, 995, 59, "Borås", [57.72, 12.94], "249865/pc-nc-dacia-sandero-stepway-2027", 1, "", 0),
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
      HD("Ford", "Explorer", "Explorer RWD Nordic Edt VINTER", null, "El", 4341, 1000, 995, 60, "Uppsala", [59.86, 17.64], "264872/pc-nc-ford-explorer-2027", 0, "", 1),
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
      HD("Honda", "HR-V", "HR-V ELEGANCE 1.5 AUT", null, "Hybrid", 2995, 3000, 995, 59, "Kista", [59.4, 17.94], "258361/pc-nc-honda-hr-v-2027", 1, "", 0),
      HD("Honda", "ZR-V", "ZR-V ELEGANCE 2.0 AT HYBRID", null, "Hybrid", 4495, 1000, 995, 59, "Mölndal", [57.66, 12.01], "237767/pc-nc-honda-zr-v-2026", 1, "", 0),
      HD("Hyundai", "Bayon", "Bayon 1.0 T-GDI ESSENTIAL Manuell - 2.99%", "bayon", "Hybrid", 2595, 1000, 995, 60, "Kista", [59.4, 17.94], "246652/pc-nc-hyundai-bayon-2026", 1, "", 0),
      HD("Hyundai", "Bayon", "Bayon Essential - Manuell 2,99% i", "bayon", "Bensin", 2695, 3000, 995, 60, "Segeltorp", [59.28, 17.94], "245701/pc-nc-hyundai-bayon-2026", 1, "", 0),
      HD("Hyundai", "Bayon", "Bayon ESSENTIAL 1.0T 90hk Manuell", "bayon", "Bensin", 2895, 1000, 995, 59, "Nacka", [59.31, 18.16], "264452/pc-nc-hyundai-bayon-2027", 1, "", 0),
      HD("Hyundai", "Bayon", "Bayon", "bayon", "Bensin", 2895, 1000, 995, 60, "Södertälje", [59.2, 17.63], "259362/pc-nc-hyundai-bayon-2027", 1, "", 0),
      HD("Hyundai", "Bayon", "Bayon", "bayon", "Bensin", 2895, 3000, 995, 59, "Segeltorp", [59.28, 17.94], "257906/pc-nc-hyundai-bayon-2026", 1, "", 0),
      HD("Hyundai", "Bayon", "Bayon 2,99%", "bayon", "Bensin", 2895, 1000, 995, 60, "Mölndal", [57.66, 12.01], "251567/pc-nc-hyundai-bayon-2027", 1, "", 0),
      HD("Hyundai", "Bayon", "Bayon Essential", "bayon", "Bensin", 2895, 3000, 995, 60, "Segeltorp", [59.28, 17.94], "245678/pc-nc-hyundai-bayon-2026", 1, "", 0),
      HD("Hyundai", "Bayon", "Bayon Essential 100 hk 1.0 T-GDI DCT", "bayon", "Bensin", 2995, 1000, 995, 59, "Nacka", [59.31, 18.16], "264193/pc-nc-hyundai-bayon-2027", 1, "", 0),
      HD("Hyundai", "Bayon", "Bayon Automat", "bayon", "Bensin", 2995, 1000, 995, 60, "Danderyd", [59.4, 18.04], "260377/pc-nc-hyundai-bayon-2027", 1, "", 0),
      HD("Hyundai", "Bayon", "Bayon 1.0 T-GDI", "bayon", "Bensin", 2995, 1000, 995, 59, "Södertälje", [59.2, 17.63], "258950/pc-nc-hyundai-bayon-2027", 1, "", 0),
      HD("Hyundai", "Bayon", "Bayon 2,99%", "bayon", "Hybrid", 2995, 1000, 995, 59, "Segeltorp", [59.28, 17.94], "256546/pc-nc-hyundai-bayon-2026", 1, "", 0),
      HD("Hyundai", "Bayon", "Bayon 2,99%", "bayon", "Hybrid", 2995, 1000, 995, 60, "Danderyd", [59.4, 18.04], "254891/pc-nc-hyundai-bayon-2026", 1, "", 0),
      HD("Hyundai", "Bayon", "Bayon Essential 1.0 T-GDI DCT AUT", "bayon", "Hybrid", 2995, 1000, 995, 59, "Danderyd", [59.4, 18.04], "254706/pc-nc-hyundai-bayon-2026", 1, "", 0),
      HD("Hyundai", "Bayon", "Bayon 2,99%", "bayon", "Bensin", 2995, 1000, 995, 60, "Mölndal", [57.66, 12.01], "251564/pc-nc-hyundai-bayon-2026", 1, "", 0),
      HD("Hyundai", "Bayon", "Bayon", "bayon", "Bensin", 3095, 1000, 995, 59, "Segeltorp", [59.28, 17.94], "256551/pc-nc-hyundai-bayon-2026", 1, "", 0),
      HD("Hyundai", "Bayon", "Bayon Advanced - Automat - 1.0 T-GDI DCT", "bayon", "Bensin", 3095, 3000, 995, 60, "Segeltorp", [59.28, 17.94], "245699/pc-nc-hyundai-bayon-2026", 1, "", 0),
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
      HD("Hyundai", "IONIQ 5", "IONIQ 5 84 kWh RWD 228hk Essential 2,99%", null, "El", 4495, 1000, 995, 60, "Mölndal", [57.66, 12.01], "257426/pc-nc-hyundai-ioniq-5-2027", 1, "", 1),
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
      HD("Hyundai", "Kona", "Kona 2,99%", "kona", "Hybrid", 3395, 1000, 995, 60, "Danderyd", [59.4, 18.04], "249600/pc-nc-hyundai-kona-2027", 1, "", 0),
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
      HD("Hyundai", "Santa Fe", "Santa Fe 2,99%", null, "Laddhybrid", 5995, 1000, 995, 60, "Mölndal", [57.66, 12.01], "246446/pc-nc-hyundai-santa-fe-2027", 1, "", 0),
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
      HD("Hyundai", "Tucson", "Tucson Essential Hybrid AWD 239hk", "tucson", "Hybrid", 3495, 1000, 995, 60, "Nacka", [59.31, 18.16], "264187/pc-nc-hyundai-tucson-2027", 1, "", 0),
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
      HD("Hyundai", "Tucson", "Tucson PHEV 288hk AWD Essential", "tucson", "Laddhybrid", 3695, 1000, 995, 60, "Södertälje", [59.2, 17.63], "260149/pc-nc-hyundai-tucson-2027", 1, "", 0),
      HD("Hyundai", "Tucson", "Tucson ESSENTIAL Plug-in Hybrid AWD", "tucson", "Laddhybrid", 3695, 1000, 995, 60, "Södertälje", [59.2, 17.63], "259539/pc-nc-hyundai-tucson-2027", 1, "", 0),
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
      HD("Kia", "EV2", "EV2 Plus 42,2 kWh FWD", "ev2", "El", 3495, 1000, 995, 59, "Norrtälje", [59.76, 18.7], "226727/pc-nc-kia-ev2-2027", 0, "", 1),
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
      HD("Kia", "EV2", "EV2 PLUS LONG RANGE", "ev2", "El", 4196, 1000, 995, 59, "Hisings Kärra", null, "262575/pc-nc-kia-ev2-2027", 0, "", 1),
      HD("Kia", "EV2", "EV2 PLUS LONG RANGE", "ev2", "El", 4495, 1000, 995, 59, "Hisings Kärra", null, "261932/pc-nc-kia-ev2-2027", 0, "", 1),
      HD("Kia", "EV2", "EV2 GT-LINE LONGRANGE", "ev2", "El", 5195, 1000, 995, 59, "Kungsbacka", [57.49, 12.08], "246640/pc-nc-kia-ev2-2027", 1, "", 0),
      HD("Kia", "EV2", "EV2 GT LINE LONG RANGE", "ev2", "El", 5595, 1000, 995, 59, "Halmstad", [56.67, 12.86], "261692/pc-nc-kia-ev2-2027", 0, "", 0),
      HD("Kia", "EV2", "EV2 GT LINE LONG RANGE", "ev2", "El", 5595, 1000, 995, 59, "Kungsbacka", [57.49, 12.08], "260981/pc-nc-kia-ev2-2027", 1, "", 0),
      HD("Kia", "EV3", "EV3 FWD LONG RANGE", "ev3", "El", 4495, 1000, 995, 59, "Kristianstad", [56.03, 14.16], "265583/pc-nc-kia-ev3-2027", 1, "", 1),
      HD("Kia", "EV3", "EV3 FWD LONG RANGE", "ev3", "El", 4495, 1000, 995, 59, "Jönköping", [57.78, 14.16], "265597/pc-nc-kia-ev3-2027", 1, "", 1),
      HD("Kia", "EV3", "EV3 Long Range FWD", "ev3", "El", 4495, 1000, 995, 59, "Hisings Kärra", null, "263752/pc-nc-kia-ev3-2027", 0, "", 1),
      HD("Kia", "EV3", "EV3 LONG RANGE", "ev3", "El", 4495, 1000, 995, 59, "Hisings Kärra", null, "263747/pc-nc-kia-ev3-2027", 0, "", 1),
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
      HD("Kia", "Seltos", "Seltos ADVANCE 1.6 T-GDI DCT FWD", "seltos", "Bensin", 3795, 1000, 995, 59, "Hisings Kärra", null, "262579/pc-nc-kia-seltos-2027", 0, "", 0),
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
      HD("Kia", "Sportage Plug-In Hybrid", "Sportage Plug-In Hybrid GT LINE PANORAMA 2.99%! FRIA VINTERHJUL", null, "Laddhybrid", 5595, 1000, 995, 59, "Hisings Kärra", null, "262578/pc-nc-kia-sportage-plug-in-hybrid-2027", 0, "", 0),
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
      HD("Kia", "Stonic", "Stonic 1.0T AUT ADVANCE", "stonic", "Bensin", 3295, 1000, 995, 59, "Kista", [59.4, 17.94], "261104/pc-nc-kia-stonic-2027", 1, "", 0),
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
      HD("MG", "4 EV Urban", "4 EV Urban 54kWh 160hk", null, "El", 4250, 1000, 0, 0, "Segeltorp", [59.28, 17.94], "262725/pc-nc-mg-4-ev-urban-2026", 1, "", 1),
      HD("MG", "4 EV Urban", "4 EV Urban Premium 54KWH", null, "El", 4250, 1000, 0, 0, "Mölndal", [57.66, 12.01], "264903/pc-nc-mg-4-ev-urban-2026", 0, "", 1),
      HD("MG", "4 EV Urban", "4 EV Urban Premium 54kWh 405km Range Privatlease", null, "El", 4250, 1000, 995, 59, "Eskilstuna", [59.37, 16.51], "249615/pc-nc-mg-4-ev-urban-2026", 1, "", 1),
      HD("MG", "4 EV Urban", "4 EV Urban PREMIUM 54KWH", null, "El", 4250, 1000, 0, 0, "Halmstad", [56.67, 12.86], "262703/pc-nc-mg-4-ev-urban-2026", 1, "", 1),
      HD("MG", "4 EV Urban", "4 EV Urban MG4 EV URBAN PREMIUM", null, "El", 4250, 3000, 995, 59, "Kista", [59.4, 17.94], "258835/pc-nc-mg-4-ev-urban-2026", 1, "", 1),
      HD("MG", "4 EV Urban", "4 EV Urban PREMIUM 54KWH", null, "El", 4250, 1000, 0, 0, "Alingsås", null, "250668/pc-nc-mg-4-ev-urban-2026", 1, "", 1),
      HD("MG", "4 EV Urban", "4 EV Urban MG4 EV URBAN PREMIUM 54KWH (BLACK) - BLACK PEARL", null, "El", 4390, 1000, 0, 0, "Jönköping", [57.78, 14.16], "262901/pc-nc-mg-4-ev-urban-2026", 1, "", 1),
      HD("MG", "4 EV Urban", "4 EV Urban 54kWh", null, "El", 4466, 1000, 0, 0, "Varberg", [57.11, 12.25], "260323/pc-nc-mg-4-ev-urban-2026", 0, "", 1),
      HD("MG", "4 EV Urban", "4 EV Urban PREMIUM 54KWH", null, "El", 4466, 1000, 0, 0, "Kristianstad", [56.03, 14.16], "258177/pc-nc-mg-4-ev-urban-2026", 1, "", 1),
      HD("MG", "4 EV Urban Värmepump", "4 EV Urban Värmepump", null, "El", 2995, 1000, 0, 0, "Hisings Kärra", null, "240886/pc-nc-mg-4-ev-urban-varmepump-2026", 0, "", 1),
      HD("MG", "S5", "S5 Comfort 49 kWh 340km Range", null, "El", 4295, 1000, 995, 59, "Eskilstuna", [59.37, 16.51], "249617/pc-nc-mg-s5-2026", 1, "", 1),
      HD("MG", "S5", "S5 EV COMFORT 49 KWH 170Hk", null, "El", 4295, 1000, 0, 0, "Hisings Kärra", null, "245971/pc-nc-mg-s5-2025", 0, "", 1),
      HD("MG", "S5", "S5 Comfort 49 kWh", null, "El", 4295, 1000, 0, 0, "Värnamo", null, "187280/pc-nc-mg-s5-2025", 0, "", 1),
      HD("MG", "S5", "S5 COMFORT 49 KWH", null, "El", 4295, 1000, 0, 0, "Kristianstad", [56.03, 14.16], "187057/pc-nc-mg-s5-2025", 1, "", 1),
      HD("MG", "S5", "S5 EV LUXURY 64KWH (BLACK) - DOVER WHITE", null, "El", 4995, 1000, 0, 0, "Kristianstad", [56.03, 14.16], "262351/pc-nc-mg-s5-2026", 0, "", 0),
      HD("MG", "S5", "S5 EV Luxury 64kWh", null, "El", 4995, 1000, 0, 0, "Varberg", [57.11, 12.25], "262056/pc-nc-mg-s5-2026", 0, "", 0),
      HD("MG", "S5", "S5 MGS5 EV LUXURY 64KWH (BLACK) - DOVER WHITE", null, "El", 4995, 1000, 0, 0, "Lund", [55.7, 13.19], "261902/pc-nc-mg-s5-2026", 0, "", 0),
      HD("MG", "S5", "S5 LUXURY 64KWH", null, "El", 4995, 1000, 0, 0, "Alingsås", null, "245545/pc-nc-mg-s5-2025", 1, "", 0),
      HD("MG", "S5", "S5 LUXURY 64 KWH", null, "El", 4995, 1000, 0, 0, "Mölndal", [57.66, 12.01], "242369/pc-nc-mg-s5-2025", 1, "", 0),
      HD("MG", "S6", "S6 EV LUXURY AWD 77KWH (BLACK) - DOVER WHITE", null, "El", 6950, 1000, 995, 59, "Jönköping", [57.78, 14.16], "234816/pc-nc-mg-s6-2026", 1, "", 0),
      HD("MG", "S6", "S6 EV LUXURY 77 KWH AWD - LADDKORT", null, "El", 6995, 1000, 0, 0, "Uddevalla", [58.35, 11.94], "260988/pc-nc-mg-s6-2026", 1, "", 0),
      HD("MG", "S6", "S6 LUXURY 77 KWH AWD - LADDKORT", null, "El", 6995, 1000, 0, 0, "Halmstad", [56.67, 12.86], "263864/pc-nc-mg-s6-2026", 1, "", 0),
      HD("MG", "S6", "S6 LUXURY 77 KWH AWD - 0%", null, "El", 6995, 1000, 0, 0, "Västerås", [59.61, 16.55], "257733/pc-nc-mg-s6-2026", 1, "", 0),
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
      HD("Nissan", "X-Trail", "X-Trail MHEV 2WD Tekna inkl 3års serviceavtal", null, "Bensin", 5271, 1000, 995, 59, "Mölndal", [57.66, 12.01], "204547/pc-nc-nissan-x-trail-2025", 1, "", 0),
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
      HD("Renault", "4 E-Tech", "4 E-Tech ICONIC *V-HJUL", null, "El", 4390, 1000, 995, 59, "Mölndal", [57.66, 12.01], "260203/pc-nc-renault-4-e-tech-2026", 1, "", 1),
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
      HD("Renault", "5 E-Tech", "5 E-Tech ELECTRIC EV40 EVOLUTION", "r5", "El", 3490, 1000, 995, 59, "Mölndal", [57.66, 12.01], "265289/pc-nc-renault-5-e-tech-2027", 1, "", 1),
      HD("Renault", "5 E-Tech", "5 E-Tech Evolution 3", "r5", "El", 3490, 1000, 995, 59, "Halmstad", [56.67, 12.86], "246107/pc-nc-renault-5-e-tech-2026", 1, "", 1),
      HD("Renault", "5 E-Tech", "5 E-Tech R5 E-TECH EV52 TECHNO", "r5", "El", 3990, 1000, 995, 59, "Halmstad", [56.67, 12.86], "265367/pc-nc-renault-5-e-tech-2027", 1, "", 1),
      HD("Renault", "5 E-Tech", "5 E-Tech Techno *V-hjul", "r5", "El", 3990, 1000, 995, 59, "Mölndal", [57.66, 12.01], "262496/pc-nc-renault-5-e-tech-2027", 1, "", 1),
      HD("Renault", "5 E-Tech", "5 E-Tech ELECTRIC TECHNO EV52 V-Hjul", "r5", "El", 3990, 1000, 995, 59, "Kista", [59.4, 17.94], "251390/pc-nc-renault-5-e-tech-2026", 0, "", 1),
      HD("Renault", "5 E-Tech", "5 E-Tech Techno 52kwh V-Hjul", "r5", "El", 3990, 1000, 995, 59, "Kista", [59.4, 17.94], "257300/pc-nc-renault-5-e-tech-2027", 0, "", 1),
      HD("Renault", "5 E-Tech", "5 E-Tech Techno 52kwh", "r5", "El", 3990, 3000, 995, 59, "Trelleborg", null, "249666/pc-nc-renault-5-e-tech-2026", 1, "", 1),
      HD("Renault", "5 E-Tech", "5 E-Tech R5 TECHNO EV52", "r5", "El", 3990, 1000, 995, 59, "Helsingborg", [56.05, 12.69], "243478/pc-nc-renault-5-e-tech-2026", 1, "", 1),
      HD("Renault", "5 E-Tech", "5 E-Tech TECHNO EV52 // VINTERHJULS", "r5", "El", 3990, 1000, 995, 59, "Borås", [57.72, 12.94], "247279/pc-nc-renault-5-e-tech-2026", 1, "", 1),
      HD("Renault", "5 E-Tech", "5 E-Tech R5 Techno 52kwh", "r5", "El", 3990, 1000, 995, 59, "Trelleborg", null, "244297/pc-nc-renault-5-e-tech-2026", 1, "", 1),
      HD("Renault", "5 E-Tech", "5 E-Tech TECHNO EV52", "r5", "El", 3990, 1000, 995, 59, "Kristianstad", [56.03, 14.16], "243795/pc-nc-renault-5-e-tech-2026", 1, "", 1),
      HD("Renault", "5 E-Tech", "5 E-Tech R5 TECHNO", "r5", "El", 3990, 1000, 995, 59, "Helsingborg", [56.05, 12.69], "243482/pc-nc-renault-5-e-tech-2026", 1, "", 1),
      HD("Renault", "5 E-Tech", "5 E-Tech ELECTRIC TECHNO EV52", "r5", "El", 3990, 1000, 995, 59, "Ängelholm", null, "244128/pc-nc-renault-5-e-tech-2026", 1, "", 1),
      HD("Renault", "5 E-Tech", "5 E-Tech R5 E-TECH ELECTRIC TECHNO EV52", "r5", "El", 3990, 1000, 995, 59, "Kristianstad", [56.03, 14.16], "242534/pc-nc-renault-5-e-tech-2026", 1, "", 1),
      HD("Renault", "5 E-Tech", "5 E-Tech ELECTRIC ICONIC FIVE EV52 V-Hjul", "r5", "El", 4490, 1000, 995, 59, "Kista", [59.4, 17.94], "260472/pc-nc-renault-5-e-tech-2027", 0, "", 1),
      HD("Renault", "Captur", "Captur TECHNO AUTOMAT MILDHYBRID", null, "Hybrid", 4390, 1000, 995, 59, "Kista", [59.4, 17.94], "228624/pc-nc-renault-captur-2026", 1, "", 0),
      HD("Renault", "Captur", "Captur 3ÅRS FRI SERVICE & FÖRSÄKRING INGÅR VIA SMARTABILLÅN", null, "Hybrid", 4490, 1000, 995, 59, "Mölndal", [57.66, 12.01], "250902/pc-nc-renault-captur-2026", 1, "", 0),
      HD("Renault", "Captur", "CAPTUR TECHNO MILDHYBRID 140 EDC", null, "Hybrid", 4490, 1000, 995, 59, "Borås", [57.72, 12.94], "236210/pc-nc-renault-captur-2026", 1, "", 0),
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
      // --- BILWEB START: handlarnas egna annonser från Bilweb (genereras av verktyg/gen_bilweb2.py – ändra inte för hand) ---
      BW("Audi", "A2 e-tron", "A2 e-tron Proline", null, "El", 4495, 0, "Börjessons Karlskrona", "Karlskrona", "blekinge-lan/audi-a2-e-tron-proline-privatleasing-kampanj-2027-halvkombi-478445", "23 nov", 0, "Halvkombi/sedan", null, null, {"r": 494}),
      BW("Audi", "A2 e-tron", "A2 e-tron E-tron", null, "El", 4389, 1000, "Bilkompani Kalmar", "Kalmar", "kalmar-lan/audi-a2-e-tron-e-tron-privatleasing-4383kr-man-2027-halvkombi-394049", "24 sep", 10000, "Halvkombi/sedan", null, null, null),
      BW("Audi", "A2 e-tron", "A2 e-tron Proline 140,00 kW", null, "El", 4695, 0, "Toveks Bil Motala", "Motala", "ostergotlands-lan/audi-a2-e-tron-proline-140-00-kw-privatleasing-2027-halvkombi-489372", "2 dec", 0, "Halvkombi/sedan", null, null, {"r": 423}),
      BW("Audi", "A2 e-tron", "A2 e-tron Proline 140 KW", null, "El", 4695, 0, "Din Bil / Audi Gävle", "Gävle", "gavleborgs-lan/audi-a2-e-tron-proline-140-kw-privatleasing-2027-suv-440898", "23 okt", 0, "SUV", null, null, null),
      BW("Audi", "A2 e-tron", "A2 e-tron e-tron 140kW", null, "El", 4695, 1000, "Din Bil / Audi Göteborg", "Mölndal", "vastra-gotalands-lan/audi-a2-e-tron-e-tron-140kw-proline-privatleasing-2027-halvkombi-421773", "10 okt", 0, "Halvkombi/sedan", null, null, null),
      BW("Audi", "A2 e-tron", "A2 e-tron e-tron", null, "El", 4695, 1000, "Din Bil / Audi Helsingborg", "Helsingborg", "skane-lan/audi-a2-e-tron-e-tron-privatleasing-2027-halvkombi-415936", "10 okt", 0, "Halvkombi/sedan", null, null, {"t": "2026-12-30"}),
      BW("Audi", "A2 e-tron", "A2 e-tron 140 kw proline", null, "El", 4695, 1000, "Din Bil / Audi Hudiksvall", "Hudiksvall", "gavleborgs-lan/audi-a2-e-tron-140-kw-proline-privatleasing-2027-halvkombi-412896", "9 okt", 0, "Halvkombi/sedan", null, null, null),
      BW("Audi", "A2 e-tron", "A2 e-tron e-tron Proline", null, "El", 4695, 1000, "Börjessons Bil i Ängelholm AB", "Ängelholm", "skane-lan/audi-a2-e-tron-e-tron-proline-140-00-kw-privatleasing-2027-halvkombi-385472", "18 sep", 0, "Halvkombi/sedan", null, null, null),
      BW("Audi", "A2 e-tron", "A2 e-tron E-TRON 125 KW", null, "El", 4995, 0, "Atteviks Bil AB - Jönköping", "Jönköping", "jonkopings-lan/audi-a2-e-tron-e-tron-125-kw-privatleasing-fr-4-995-kr-man-v-2027-halvkombi-493026", "4 dec", 0, "Halvkombi/sedan", null, null, {"a": "r"}),
      BW("Audi", "A2 e-tron", "A2 e-tron Proline 140,00 kW", null, "El", 4995, 1000, "Din Bil / Audi Kista", "Kista", "stockholms-lan/audi-a2-e-tron-proline-140-00-kw-privatleasing-2027-halvkombi-385928", "18 sep", 0, "Halvkombi/sedan", null, null, null),
      BW("Audi", "A2 e-tron", "A2 e-tron e-tron 140,00 kW", null, "El", 4995, 0, "Atteviks Bil AB - Växjö", "Växjö", "kronobergs-lan/audi-a2-e-tron-e-tron-140-00-kw-proline-privatleasing-2027-halvkombi-373810", "10 sep", 0, "Halvkombi/sedan", null, null, {"r": 638}),
      BW("Audi", "A3", "A3", null, "Bensin", 2795, 1000, "Toveks Bil Varberg", "Åskloster", "hallands-lan/audi-a3-kampanj-privatleasing-fran-2-795kr-man-2027-halvkombi-482427", "25 nov", 0, "Halvkombi/sedan", null, null, null),
      BW("Audi", "A3", "A3", null, "Hybrid", 2795, 1000, "Toveks Bil Motala", "Motala", "ostergotlands-lan/audi-a3-privatleasing-0-i-kontant-bilar-bestallda-svart-vit-2027-halvkombi-387853", "21 sep", 0, "Halvkombi/sedan", null, null, {"v": "t"}),
      BW("Audi", "A3", "A3 150hk automat", null, "Bensin", 2879, 1000, "Bilkompani Kalmar", "Kalmar", "kalmar-lan/audi-a3-150hk-automat-privatleasing-2879-kr-man-lagerbil-2027-halvkombi-437503", "21 okt", 0, "Halvkombi/sedan", null, null, null),
      BW("Audi", "A3", "A3", null, "Hybrid", 3195, 1000, "Bilia Haninge Audi", "Handen", "stockholms-lan/audi-a3-privatleasing-3195kr-man-2027-halvkombi-428125", "14 okt", 0, "Halvkombi/sedan", null, {"m": {"1500": 315, "2000": 432}, "o": null}, null),
      BW("Audi", "A3 Sedan", "A3 Sedan 35", "a3sedan", "Bensin", 2895, 1000, "Din Bil / Audi Helsingborg", "Helsingborg", "skane-lan/audi-a3-sedan-35-tfsi-s-tronic-proline-privatleasing-2027-halvkombi-435298", "20 okt", 0, "Halvkombi/sedan", null, null, {"t": "2026-12-30"}),
      BW("Audi", "A3 Sedan", "A3 Sedan TFSI", "a3sedan", "Bensin", 2895, 1000, "Din Bil / Audi Kista", "Kista", "stockholms-lan/audi-a3-sedan-tfsi-110-kw-s-tronic-proline-privatleasing-2027-halvkombi-372503", "10 sep", 0, "Halvkombi/sedan", null, null, null),
      BW("Audi", "A3 Sedan", "A3 Sedan TFSI", "a3sedan", "Hybrid", 3095, 0, "Din Bil / Audi Gävle", "Gävle", "gavleborgs-lan/audi-a3-sedan-tfsi-150hk-s-tronic-s-line-privatleasing-3095-2027-halvkombi-404701", "2 okt", 0, "Halvkombi/sedan", null, null, null),
      BW("Audi", "A3 Sedan", "A3 Sedan 35", "a3sedan", "Bensin", 3195, 1000, "Din Bil / Audi Hammarby", "Stockholm", "stockholms-lan/audi-a3-sedan-35-tfsi-s-tronic-s-line-selection-privatleasing-2027-halvkombi-482992", "26 nov", 0, "Halvkombi/sedan", null, null, {"v": "i"}),
      BW("Audi", "A3 Sportback", "A3 Sportback 35", "a3", "Bensin", 2795, 1000, "Börjessons Bil i Ängelholm AB", "Ängelholm", "skane-lan/audi-a3-sportback-35-tfsi-150-hk-s-tronic-privatleasing-2027-halvkombi-454393", "4 nov", 0, "Halvkombi/sedan", [590, 0], {"m": null, "o": 7.5}, null),
      BW("Audi", "A3 Sportback", "A3 Sportback 35", "a3", "Bensin", 2795, 0, "Din Bil / Audi Gävle", "Gävle", "gavleborgs-lan/audi-a3-sportback-35-tfsi-s-tronic-privatleasing-2027-halvkombi-437494", "21 okt", 0, "Halvkombi/sedan", null, null, null),
      BW("Audi", "A3 Sportback", "A3 Sportback 35", "a3", "Bensin", 2795, 1000, "Din Bil / Audi Helsingborg", "Helsingborg", "skane-lan/audi-a3-sportback-35-tfsi-s-tronic-proline-privatleasing-2027-halvkombi-415950", "10 okt", 0, "Halvkombi/sedan", null, null, {"t": "2026-12-30"}),
      BW("Audi", "A3 Sportback", "A3 Sportback TFSI", "a3", "Bensin", 2795, 1000, "Din Bil / Audi Kista", "Kista", "stockholms-lan/audi-a3-sportback-tfsi-110-kw-s-tronic-proline-privatleasing-2027-halvkombi-372504", "10 sep", 0, "Halvkombi/sedan", null, null, null),
      BW("Audi", "A3 Sportback", "A3 Sportback TFSI", "a3", "Bensin", 2795, 1000, "Din Bil / Audi Hammarby", "Stockholm", "stockholms-lan/audi-a3-sportback-tfsi-proline-110-kw-s-tr-privatleasing-2026-halvkombi-330458", "13 aug", 0, "Halvkombi/sedan", null, null, null),
      BW("Audi", "A3 Sportback", "A3 Sportback TFSI", "a3", "Bensin", 2795, 1000, "Din Bil / Audi Smista", "Segeltorp", "stockholms-lan/audi-a3-sportback-tfsi-150-hk-proline-s-tronic-privatleasing-2025-halvkombi-329839", "13 aug", 0, "Halvkombi/sedan", null, null, null),
      BW("Audi", "A3 Sportback", "A3 Sportback 150hk", "a3", "Bensin", 2879, 1000, "Bilkompani Kalmar", "Kalmar", "kalmar-lan/audi-a3-sportback-150hk-automat-privatleasing-nya-modellen-2027-halvkombi-302924", "18 jul", 0, "Halvkombi/sedan", null, null, null),
      BW("Audi", "A3 Sportback", "A3 NYA! Sportback", "a3", "Bensin", 2995, 1000, "Din Bil / Audi Danderyd", "Danderyd", "stockholms-lan/audi-a3-nya-sportback-35-tfsi-proline-s-tronic-privatleasing-2027-halvkombi-332335", "13 aug", 0, "Halvkombi/sedan", null, null, null),
      BW("Audi", "A3 Sportback", "A3 Sportback S-tronic", "a3", "Bensin", 2995, 1000, "Din Bil / Audi Smista", "Segeltorp", "stockholms-lan/audi-a3-sportback-s-tronic-s-line-kampanj-privatleasing-2025-halvkombi-329848", "13 aug", 0, "Halvkombi/sedan", null, null, null),
      BW("Audi", "A3 Sportback", "A3 Sportback TFSI", "a3", "Bensin", 3195, 1000, "Din Bil / Audi Hammarby", "Stockholm", "stockholms-lan/audi-a3-sportback-tfsi-110-kw-s-tr-prol-privatleasing-nya-2027-halvkombi-330398", "13 aug", 0, "Halvkombi/sedan", null, null, null),
      BW("Audi", "A3 Sportback", "A3 Sportback e-hybrid", "a3", "Laddhybrid", 4995, 0, "Bilia Haninge Audi", "Handen", "stockholms-lan/audi-a3-sportback-e-hybrid-150kw-s-tronic-proline-privatleasing-2027-halvkombi-293520", "9 jul", 0, "Halvkombi/sedan", null, null, null),
      BW("Audi", "A5", "A5", "a5", "Laddhybrid", 4395, 1000, "Toveks Bil Varberg", "Åskloster", "hallands-lan/audi-a5-kampanj-privatleasing-4-395kr-man-2027-sportkupe-482428", "25 nov", 0, "Halvkombi/sedan", null, null, null),
      BW("Audi", "A5", "A5 E-HYBRID", "a5", "Laddhybrid", 4395, 1000, "Toveks Bil Varberg", "Åskloster", "hallands-lan/audi-a5-e-hybrid-privatleasing-kampanj-2027-sportkupe-461977", "10 nov", 0, "Halvkombi/sedan", null, null, null),
      BW("Audi", "A5", "A5 Sedan e-hybrid", "a5", "Laddhybrid", 4395, 0, "Din Bil / Audi Södertälje", "Södertälje", "stockholms-lan/audi-a5-sedan-e-hybrid-quattro-proline-299hk-privatleasing-2027-sportkupe-441887", "24 okt", 0, "Halvkombi/sedan", null, null, null),
      BW("Audi", "A5", "A5 Sedan e-hybrid", "a5", "Laddhybrid", 4395, 1000, "Din Bil / Audi Göteborg", "Mölndal", "vastra-gotalands-lan/audi-a5-sedan-e-hybrid-quattro-299hk-privatleasing-4395kr-man-2027-sportkupe-421779", "10 okt", 0, "Halvkombi/sedan", null, null, null),
      BW("Audi", "A5", "A5 sedan e-hybrid", "a5", "Laddhybrid", 4395, 1000, "Din Bil / Audi Danderyd", "Danderyd", "stockholms-lan/audi-a5-sedan-e-hybrid-quattro-proline-edition-privatleasing-2027-sportkupe-332440", "13 aug", 0, "Halvkombi/sedan", null, null, null),
      BW("Audi", "A5", "A5", "a5", "Laddhybrid", 4595, 0, "Toveks Bil Varberg", "Åskloster", "hallands-lan/audi-a5-privatleasing-4-595kr-man-2027-sportkupe-408373", "6 okt", 0, "Halvkombi/sedan", null, null, null),
      BW("Audi", "A5", "A5 Sedan e-hybrid", "a5", "Laddhybrid", 4595, 1000, "Din Bil / Audi Kista", "Kista", "stockholms-lan/audi-a5-sedan-e-hybrid-proline-quattro-220-kw-privatleasing-2027-sportkupe-330476", "13 aug", 0, "Halvkombi/sedan", null, null, null),
      BW("Audi", "A5", "A5", "a5", "Laddhybrid", 4795, 1000, "Bilia Haninge Audi", "Handen", "stockholms-lan/audi-a5-privatleasing-4795kr-man-2027-sportkupe-426672", "13 okt", 0, "Halvkombi/sedan", null, {"m": {"1500": 569, "2000": 782}, "o": null}, null),
      BW("Audi", "A5", "A5 e-hybrid", "a5", "Laddhybrid", 4995, 0, "Berners Person & Transportbilar AB", "Sundsvall", "vasternorrlands-lan/audi-a5-e-hybrid-privatleasing-4995-2027-sportkupe-301188", "16 jul", 0, "Halvkombi/sedan", null, null, null),
      BW("Audi", "A5", "A5 sedan s-line", "a5", "Laddhybrid", 5195, 1000, "Din Bil / Audi Danderyd", "Danderyd", "stockholms-lan/audi-a5-sedan-s-line-e-hybrid-270-kw-privatleasing-2027-sportkupe-332357", "13 aug", 0, "Halvkombi/sedan", null, null, null),
      BW("Audi", "A5 Avant", "A5 Avant E-Hybrid", "a5avant", "Laddhybrid", 3795, 0, "AB Norrbil", "Norrtälje", "stockholms-lan/audi-a5-avant-e-hybrid-quattro-privatleasing-kampanj-just-nu-2026-sportkupe-479803", "24 nov", 0, "Halvkombi/sedan", null, null, {"v": "i"}),
      BW("Audi", "A5 Avant", "A5 Avant e-hybrid", "a5avant", "Laddhybrid", 4395, 0, "Din Bil / Audi Södertälje", "Södertälje", "stockholms-lan/audi-a5-avant-e-hybrid-quattro-proline-299hk-privatleasing-2027-sportkupe-441886", "24 okt", 0, "Halvkombi/sedan", null, null, null),
      BW("Audi", "A5 Avant", "A5 Avant laddhybrid", "a5avant", "Laddhybrid", 4395, 0, "Din Bil / Audi Gävle", "Gävle", "gavleborgs-lan/audi-a5-avant-laddhybrid-quattro-s-tronic-299hk-privatleasing-2027-sportkupe-437492", "21 okt", 0, "Halvkombi/sedan", null, null, null),
      BW("Audi", "A5 Avant", "A5 Avant e-hybrid", "a5avant", "Laddhybrid", 4395, 1000, "Din Bil / Audi Göteborg", "Mölndal", "vastra-gotalands-lan/audi-a5-avant-e-hybrid-quattro-299hk-privatleasing-4395kr-man-2027-sportkupe-421777", "10 okt", 0, "Halvkombi/sedan", null, null, null),
      BW("Audi", "A5 Avant", "A5 Avant e-hybrid", "a5avant", "Laddhybrid", 4395, 1000, "Din Bil / Audi Helsingborg", "Helsingborg", "skane-lan/audi-a5-avant-e-hybrid-q-s-tr-proline-299-hk-privatleasing-2027-sportkupe-415993", "10 okt", 0, "Halvkombi/sedan", null, null, {"t": "2026-12-30"}),
      BW("Audi", "A5 Avant", "A5 Avant e-hybrid", "a5avant", "Laddhybrid", 4395, 1000, "Din Bil / Audi Danderyd", "Danderyd", "stockholms-lan/audi-a5-avant-e-hybrid-quattro-proline-edition-privatleasing-2027-sportkupe-332426", "13 aug", 0, "Halvkombi/sedan", null, null, null),
      BW("Audi", "A5 Avant", "A5 Avant e-hybrid", "a5avant", "Laddhybrid", 4395, 1000, "Din Bil / Audi Kista", "Kista", "stockholms-lan/audi-a5-avant-e-hybrid-proline-quattro-220-kw-privatleasing-2027-sportkupe-330577", "13 aug", 0, "Halvkombi/sedan", null, null, null),
      BW("Audi", "A5 Avant", "A5 Avant E-Hybrid", "a5avant", "Laddhybrid", 4495, 1000, "AB Norrbil", "Norrtälje", "stockholms-lan/audi-a5-avant-e-hybrid-quattro-privatleasing-kampanj-just-nu-2026-sportkupe-331705", "13 aug", 0, "Halvkombi/sedan", null, null, {"v": "t"}),
      BW("Audi", "A5 Avant", "A5 Avant E-HYBRID", "a5avant", "Laddhybrid", 4595, 0, "Din Bil / Audi Gävle", "Gävle", "gavleborgs-lan/audi-a5-avant-e-hybrid-quattro-299hk-privatleasing-fran-4595-2026-sportkupe-362492", "3 sep", 0, "Halvkombi/sedan", null, null, null),
      BW("Audi", "A5 Avant", "A5 Avant e-hybrid", "a5avant", "Laddhybrid", 4595, 1000, "Din Bil / Audi Hammarby", "Stockholm", "stockholms-lan/audi-a5-avant-e-hybrid-q-proline-220-kw-s-tr-privatleasing-2027-sportkupe-330463", "13 aug", 0, "Halvkombi/sedan", null, null, null),
      BW("Audi", "A5 Avant", "A5 Avant Quattro", "a5avant", "Laddhybrid", 4995, 1000, "Börjessons Karlskrona", "Karlskrona", "blekinge-lan/audi-a5-avant-quattro-laddhybrid-299hk-106km-privatleasing-2026-sportkupe-421414", "10 okt", 0, "Halvkombi/sedan", null, {"m": {"1500": 450, "2000": 890}, "o": null}, null),
      BW("Audi", "A5 Avant", "A5 Avant e-hybrid", "a5avant", "Laddhybrid", 5095, 1000, "Din Bil / Audi Helsingborg", "Helsingborg", "skane-lan/audi-a5-avant-e-hybrid-q-s-tronic-s-line-privatleasing-2027-sportkupe-415961", "10 okt", 0, "Halvkombi/sedan", null, null, {"t": "2026-12-30"}),
      BW("Audi", "A5 Avant", "A5 Avant e-hybrid", "a5avant", "Laddhybrid", 5095, 1000, "Din Bil / Audi Kista", "Kista", "stockholms-lan/audi-a5-avant-e-hybrid-s-line-quattro-220-kw-privatleasing-2027-sportkupe-330505", "13 aug", 0, "Halvkombi/sedan", null, null, null),
      BW("Audi", "A5 Avant", "A5 Avant e-hybrid", "a5avant", "Laddhybrid", 5195, 1000, "Din Bil / Audi Hammarby", "Stockholm", "stockholms-lan/audi-a5-avant-e-hybrid-q-s-line-edition-220kw-privatleasing-2027-sportkupe-330479", "13 aug", 0, "Halvkombi/sedan", null, null, null),
      BW("Audi", "A5 Avant", "A5 Avant e-hybrid", "a5avant", "Laddhybrid", 5495, 1000, "Din Bil / Audi Helsingborg", "Helsingborg", "skane-lan/audi-a5-avant-e-hybrid-q-s-tr-s-line-privatleasing-2027-sportkupe-415962", "10 okt", 0, "Halvkombi/sedan", null, null, {"t": "2026-12-30"}),
      BW("Audi", "A5 Avant", "A5 Avant E-Hybrid", "a5avant", "Laddhybrid", 6828, 1000, "AB Norrbil", "Norrtälje", "stockholms-lan/audi-a5-avant-e-hybrid-privatleasing-keyless-drag-360cam-2025-sportkupe-331628", "13 aug", 0, "Halvkombi/sedan", null, null, {"v": "t"}),
      BW("Audi", "A6", "A6 Avant E-hybrid", null, "Laddhybrid", 4995, 0, "Din Bil / Audi Hammarby - Begagnade bilar", "Stockholm", "stockholms-lan/audi-a6-avant-e-hybrid-299hk-quattro-s-tronic-privatleasing-499-2026-kombi-455995", "5 nov", 0, "Kombi", null, null, null),
      BW("Audi", "A6", "A6 Avant e-hybrid", null, "Laddhybrid", 6995, 1000, "Din Bil / Audi Kista", "Kista", "stockholms-lan/audi-a6-avant-e-hybrid-selection-edition-220-kw-privatleasing-2027-kombi-330475", "13 aug", 0, "Kombi", null, null, null),
      BW("Audi", "A6", "A6 Avant e-hybrid", null, "Laddhybrid", 7595, 1000, "Din Bil / Audi Helsingborg", "Helsingborg", "skane-lan/audi-a6-avant-e-hybrid-quattro-s-tronic-s-line-privatleasing-2026-kombi-415947", "10 okt", 0, "Kombi", null, null, null),
      BW("Audi", "A6", "A6 Avant e-hybrid", null, "Laddhybrid", 7895, 1000, "Din Bil / Audi Helsingborg", "Helsingborg", "skane-lan/audi-a6-avant-e-hybrid-q-s-tronic-selection-ed-privatleasing-2026-kombi-415959", "10 okt", 0, "Kombi", null, null, {"t": "2026-12-30"}),
      BW("Audi", "A6", "A6 Avant e-hybrid", null, "Laddhybrid", 7895, 1000, "Din Bil / Audi Hammarby", "Stockholm", "stockholms-lan/audi-a6-avant-e-hybrid-q-s-line-selection-s-tr-privatleasing-2027-kombi-330444", "13 aug", 0, "Kombi", null, null, null),
      BW("Audi", "A6 Allroad", "A6 Allroad e-hybrid Proline", null, "Laddhybrid", 8995, 0, "Din Bil / Audi Gävle", "Gävle", "gavleborgs-lan/audi-a6-allroad-e-hybrid-proline-edition-367hk-privatleasing-2027-kombi-437491", "21 okt", 0, "Kombi", null, null, null),
      BW("Audi", "A6 Allroad", "A6 Allroad e-hybrid quattro", null, "Laddhybrid", 8995, 1000, "Din Bil / Audi Helsingborg", "Helsingborg", "skane-lan/audi-a6-allroad-e-hybrid-quattro-s-tronic-proline-ed-privatleasing-2027-kombi-415957", "10 okt", 0, "Kombi", null, null, {"t": "2026-12-30"}),
      BW("Audi", "A6 Allroad", "A6 Allroad e-hybrid 270 kW", null, "Laddhybrid", 8995, 1000, "Din Bil / Audi Kista", "Kista", "stockholms-lan/audi-a6-allroad-e-hybrid-270-kw-quattro-s-tr-proline-privatleasing-2027-kombi-372506", "10 sep", 0, "Kombi", null, null, null),
      BW("Audi", "A6 e-tron", "A6 e-tron Sportback e-tron", null, "El", 10295, 1000, "Din Bil / Audi Helsingborg", "Helsingborg", "skane-lan/audi-a6-e-tron-sportback-e-tron-proline-edition-privatleasing-2027-halvkombi-415983", "10 okt", 0, "Halvkombi/sedan", null, null, {"t": "2026-12-30"}),
      BW("Audi", "A6 e-tron", "A6 e-tron Avant e-tron", null, "El", 10395, 1000, "Din Bil / Audi Gävle", "Gävle", "gavleborgs-lan/audi-a6-e-tron-avant-e-tron-proline-edition-privatleasing-2027-kombi-437493", "21 okt", 0, "Kombi", null, null, null),
      BW("Audi", "A6 e-tron", "A6 e-tron Avant e-tron", null, "El", 10395, 1000, "Din Bil / Audi Helsingborg", "Helsingborg", "skane-lan/audi-a6-e-tron-avant-e-tron-proline-edition-privatleasing-2027-kombi-415981", "10 okt", 0, "Kombi", null, null, {"t": "2026-12-30"}),
      BW("Audi", "A6 e-tron", "A6 e-tron Avant e-tron", null, "El", 10395, 1000, "Din Bil / Audi Danderyd", "Danderyd", "stockholms-lan/audi-a6-e-tron-avant-e-tron-proline-edition-privatleasing-2027-kombi-405587", "4 okt", 0, "Kombi", null, null, null),
      BW("Audi", "A6 e-tron", "A6 e-tron Avant e-tron", null, "El", 10395, 1000, "Din Bil / Audi Kista", "Kista", "stockholms-lan/audi-a6-e-tron-avant-e-tron-proline-210-kw-pluspaket-privatleasing-2027-kombi-330553", "13 aug", 0, "Kombi", null, null, null),
      BW("Audi", "A6 e-tron", "A6 e-tron Avant e-tron", null, "El", 10395, 1000, "Din Bil / Audi Hammarby", "Stockholm", "stockholms-lan/audi-a6-e-tron-avant-e-tron-proline-edition-210-00-kw-privatleasing-2027-kombi-330410", "13 aug", 0, "Kombi", null, null, null),
      BW("Audi", "Q3", "Q3 E-hybrid 204hk", null, "Laddhybrid", 4895, 1000, "Börjessons Karlskrona", "Karlskrona", "blekinge-lan/audi-q3-e-hybrid-204hk-116km-privatleasing-4-895kr-2027-suv-503745", "15 dec", 0, "SUV", null, null, null),
      BW("Audi", "Q3", "Q3 Proline 204hk", null, "Laddhybrid", 4895, 1000, "Toveks Bil Motala", "Motala", "ostergotlands-lan/audi-q3-proline-204hk-privatleasing-toveks-special-2027-suv-502022", "12 dec", 0, "SUV", null, null, {"t": "2026-12-31"}),
      BW("Audi", "Q3", "Q3 E-hybrid 272hk", null, "Laddhybrid", 5279, 1000, "Bilkompani Kalmar", "Kalmar", "kalmar-lan/audi-q3-e-hybrid-272hk-dragkrok-5279-kr-man-privatleasing-2026-suv-404102", "2 okt", 0, "SUV", null, null, {"v": "t"}),
      BW("Audi", "Q4 e-tron", "Q4 e-tron", "q4", "El", 4995, 1000, "Toveks Bil Motala", "Motala", "ostergotlands-lan/audi-q4-e-tron-privatleasing-0-kontantinsats-2027-crossover-489371", "2 dec", 0, "SUV", null, null, {"v": "t"}),
      BW("Audi", "Q4 e-tron", "Q4 e-tron performance proline", "q4", "El", 4995, 1000, "Börjessons Bil i Ängelholm AB", "Ängelholm", "skane-lan/audi-q4-e-tron-performance-proline-286-hk-privatleasing-2027-crossover-475432", "19 nov", 0, "SUV", [590, 0], null, null),
      BW("Audi", "Q4 e-tron", "Q4 e-tron SUV Proline", "q4", "El", 4995, 1000, "Din Bil / Audi Göteborg", "Mölndal", "vastra-gotalands-lan/audi-q4-e-tron-suv-proline-performance-privatleasing-2027-crossover-421781", "10 okt", 0, "SUV", null, null, {"v": "t", "r": 565}),
      BW("Audi", "Q4 e-tron", "Q4 e-tron Proline Performance", "q4", "El", 4995, 1000, "Din Bil / Audi Helsingborg", "Helsingborg", "skane-lan/audi-q4-e-tron-proline-performance-edition-privatleasing-2027-crossover-415968", "10 okt", 0, "SUV", null, null, {"t": "2026-12-30"}),
      BW("Audi", "Q4 e-tron", "Q4 e-tron Proline Performance", "q4", "El", 4995, 0, "Din Bil / Audi Gävle", "Gävle", "gavleborgs-lan/audi-q4-e-tron-proline-performance-privatleasing-2027-crossover-410451", "7 okt", 0, "SUV", null, null, null),
      BW("Audi", "Q4 e-tron", "Q4 e-tron SUV e-tron", "q4", "El", 4995, 1000, "Din Bil / Audi Kista", "Kista", "stockholms-lan/audi-q4-e-tron-suv-e-tron-performance-proline-210-kw-privatleasing-2027-crossover-330544", "13 aug", 0, "SUV", null, null, null),
      BW("Audi", "Q4 e-tron", "Q4 e-tron Performance Proline", "q4", "El", 4995, 1000, "Din Bil / Audi Smista", "Segeltorp", "stockholms-lan/audi-q4-e-tron-performance-proline-privatleasing-2027-crossover-329831", "13 aug", 0, "SUV", null, null, null),
      BW("Audi", "Q4 e-tron", "Q4 e-tron performance", "q4", "El", 5195, 0, "Din Bil / Audi Danderyd", "Danderyd", "stockholms-lan/audi-q4-e-tron-performance-privatleasing-2027-crossover-332439", "13 aug", 0, "SUV", null, null, null),
      BW("Audi", "Q4 e-tron", "Q4 e-tron SUV performance", "q4", "El", 5195, 1000, "Din Bil / Audi Hammarby", "Stockholm", "stockholms-lan/audi-q4-e-tron-suv-performance-proline-210-00-kw-privatleasing-2027-crossover-330401", "13 aug", 0, "SUV", null, null, null),
      BW("Audi", "Q4 e-tron", "Q4 e-tron E-tron 286hk", "q4", "El", 5345, 0, "Börjessons Karlskrona", "Karlskrona", "blekinge-lan/audi-q4-e-tron-e-tron-286hk-proline-performance-privatleasing-2027-crossover-421495", "10 okt", 0, "SUV", null, null, null),
      BW("Audi", "Q4 e-tron", "Q4 e-tron Sportback Performance", "q4", "El", 5395, 1000, "Din Bil / Audi Helsingborg", "Helsingborg", "skane-lan/audi-q4-e-tron-sportback-performance-proline-privatleasing-2027-crossover-461726", "10 nov", 0, "SUV", null, null, {"t": "2026-12-30"}),
      BW("Audi", "Q4 e-tron", "Q4 e-tron quattro Proline", "q4", "El", 5395, 1000, "Din Bil / Audi Helsingborg", "Helsingborg", "skane-lan/audi-q4-e-tron-quattro-proline-edition-privatleasing-2027-crossover-415966", "10 okt", 0, "SUV", null, null, {"t": "2026-12-30"}),
      BW("Audi", "Q4 e-tron", "Q4 e-tron Performance Privatleasingfr", "q4", "El", 4995, 0, "AB Norrbil", "Norrtälje", "stockholms-lan/audi-q4-e-tron-performance-privatleasingfr-4995kr-man-2027-crossover-331909", "13 aug", 15000, "SUV", null, null, null),
      BW("Audi", "Q4 e-tron", "Q4 e-tron e-tron quattro", "q4", "El", 5595, 1000, "Din Bil / Audi Helsingborg", "Helsingborg", "skane-lan/audi-q4-e-tron-e-tron-quattro-proline-edition-evolution-privatleasing-2027-crossover-415967", "10 okt", 0, "SUV", null, null, {"t": "2026-12-30"}),
      BW("Audi", "Q4 e-tron", "Q4 e-tron SUV e-tron", "q4", "El", 5595, 1000, "Din Bil / Audi Kista", "Kista", "stockholms-lan/audi-q4-e-tron-suv-e-tron-quattro-proline-ed-evolution-privatleasing-2027-crossover-330536", "13 aug", 0, "SUV", null, null, null),
      BW("Audi", "Q4 e-tron", "Q4 e-tron SUV quattro", "q4", "El", 5595, 1000, "Din Bil / Audi Hammarby", "Stockholm", "stockholms-lan/audi-q4-e-tron-suv-quattro-proline-edition-210-00-kw-privatleasing-2027-crossover-330399", "13 aug", 0, "SUV", null, null, null),
      BW("Audi", "Q4 e-tron", "Q4 e-tron Proline quattro", "q4", "El", 5595, 1000, "Din Bil / Audi Smista", "Segeltorp", "stockholms-lan/audi-q4-e-tron-proline-quattro-edition-evolution-privatleasing-2027-crossover-329819", "13 aug", 0, "SUV", null, null, null),
      BW("Audi", "Q4 e-tron", "Q4 e-tron Sportback quattro", "q4", "El", 5795, 1000, "Din Bil / Audi Helsingborg", "Helsingborg", "skane-lan/audi-q4-e-tron-sportback-quattro-proline-ed-privatleasing-2027-crossover-461727", "10 nov", 0, "SUV", null, null, {"t": "2026-12-30"}),
      BW("Audi", "Q4 e-tron", "Q4 e-tron SUV q", "q4", "El", 5795, 1000, "Din Bil / Audi Hammarby", "Stockholm", "stockholms-lan/audi-q4-e-tron-suv-q-proline-edition-evolu-210-00-kw-privatleasing-2027-crossover-330404", "13 aug", 0, "SUV", null, null, null),
      BW("Audi", "Q4 e-tron", "Q4 e-tron e-tron Proline", "q4", "El", 5953, 1000, "Din Bil / Audi Smista", "Segeltorp", "stockholms-lan/audi-q4-e-tron-e-tron-proline-quattro-edition-privatleasing-2027-crossover-329843", "13 aug", 0, "SUV", null, null, null),
      BW("Audi", "Q4 e-tron", "Q4 e-tron Sportback quattro", "q4", "El", 5995, 1000, "Din Bil / Audi Helsingborg", "Helsingborg", "skane-lan/audi-q4-e-tron-sportback-quattro-proline-ed-evolution-privatleasing-2027-crossover-461729", "10 nov", 0, "SUV", null, null, {"t": "2026-12-30"}),
      BW("Audi", "Q5", "Q5 SUV e-hybrid", null, "Laddhybrid", 6995, 1000, "Din Bil / Audi Smista", "Segeltorp", "stockholms-lan/audi-q5-suv-e-hybrid-kampanj-privatleasing-2026-suv-329835", "13 aug", 0, "SUV", null, null, null),
      BW("Audi", "Q5", "Q5 SUV e-hybrid", null, "Laddhybrid", 7395, 1000, "Din Bil / Audi Göteborg", "Mölndal", "vastra-gotalands-lan/audi-q5-suv-e-hybrid-quattro-s-line-selection-privatleasing-2027-suv-421778", "10 okt", 0, "SUV", null, null, null),
      BW("Audi", "Q5", "Q5 e-Hybrid q", null, "Laddhybrid", 7395, 1000, "Din Bil / Audi Helsingborg", "Helsingborg", "skane-lan/audi-q5-e-hybrid-q-s-tr-s-line-selection-ed-privatleasing-2027-suv-415988", "10 okt", 0, "SUV", null, null, null),
      BW("Audi", "Q5", "Q5 e-hybrid quattro", null, "Laddhybrid", 7395, 1000, "Din Bil / Audi Danderyd", "Danderyd", "stockholms-lan/audi-q5-e-hybrid-quattro-s-line-edition-privatleasing-2027-suv-332493", "13 aug", 0, "SUV", null, null, null),
      BW("Audi", "Q5", "Q5 SUV e-hybrid", null, "Laddhybrid", 7395, 1000, "Din Bil / Audi Kista", "Kista", "stockholms-lan/audi-q5-suv-e-hybrid-selection-edition-270-kw-privatleasing-2027-suv-330484", "13 aug", 0, "SUV", null, null, null),
      BW("Audi", "Q5", "Q5 e-hybrid q", null, "Laddhybrid", 7395, 1000, "Din Bil / Audi Hammarby", "Stockholm", "stockholms-lan/audi-q5-e-hybrid-q-s-tr-s-line-selection-privatleasing-2027-suv-330437", "13 aug", 0, "SUV", null, null, null),
      BW("Audi", "Q6 e-tron", "Q6 e-tron Proline 185 KW", "q6", "El", 6395, 0, "Din Bil / Audi Gävle", "Gävle", "gavleborgs-lan/audi-q6-e-tron-proline-185-kw-privatleasing-2027-suv-440904", "23 okt", 0, "SUV", null, null, null),
      BW("Audi", "Q6 e-tron", "Q6 e-tron SUV e-tron", "q6", "El", 6395, 1000, "Din Bil / Audi Hammarby", "Stockholm", "stockholms-lan/audi-q6-e-tron-suv-e-tron-185-00-kw-proline-privatleasing-2027-suv-427164", "13 okt", 0, "SUV", null, null, null),
      BW("Audi", "Q6 e-tron", "Q6 e-tron e-tron Proline", "q6", "El", 6395, 1000, "Din Bil / Audi Helsingborg", "Helsingborg", "skane-lan/audi-q6-e-tron-e-tron-proline-privatleasing-2027-suv-415942", "10 okt", 0, "SUV", null, null, {"t": "2026-12-30"}),
      BW("Audi", "Q6 e-tron", "Q6 e-tron Proline 185 Kw", "q6", "El", 6395, 1000, "Din Bil / Audi Hudiksvall", "Hudiksvall", "gavleborgs-lan/audi-q6-e-tron-proline-185-kw-privatleasing-2027-suv-412895", "9 okt", 0, "SUV", null, null, null),
      BW("Audi", "Q6 e-tron", "Q6 e-tron SUV e-tron", "q6", "El", 6395, 1000, "Din Bil / Audi Kista", "Kista", "stockholms-lan/audi-q6-e-tron-suv-e-tron-185-00-kw-proline-edition-privatleasing-2027-suv-373771", "10 sep", 0, "SUV", null, null, null),
      BW("Audi", "Q6 e-tron", "Q6 e-tron e-tron Sportback", "q6", "El", 6795, 1000, "Din Bil / Audi Helsingborg", "Helsingborg", "skane-lan/audi-q6-e-tron-e-tron-sportback-proline-privatleasing-2027-suv-415944", "10 okt", 0, "SUV", null, null, {"t": "2026-12-30"}),
      BW("Audi", "Q6 e-tron", "Q6 e-tron SUV e-tron", "q6", "El", 6995, 1000, "Din Bil / Audi Hammarby", "Stockholm", "stockholms-lan/audi-q6-e-tron-suv-e-tron-performan-225-00-kw-proline-privatleasing-2027-suv-427163", "13 okt", 0, "SUV", null, null, null),
      BW("Audi", "Q6 e-tron", "Q6 e-tron e-tron Proline", "q6", "El", 6995, 1000, "Din Bil / Audi Helsingborg", "Helsingborg", "skane-lan/audi-q6-e-tron-e-tron-proline-performance-privatleasing-2027-suv-415940", "10 okt", 0, "SUV", null, null, {"t": "2026-12-30"}),
      BW("Audi", "Q6 e-tron", "Q6 e-tron SUV e-tron", "q6", "El", 6995, 1000, "Din Bil / Audi Kista", "Kista", "stockholms-lan/audi-q6-e-tron-suv-e-tron-perf-225-00-kw-proline-ed-privatleasing-2027-suv-373769", "10 sep", 0, "SUV", null, null, null),
      BW("Audi", "Q6 e-tron", "Q6 e-tron e-tron Sportback", "q6", "El", 7395, 1000, "Din Bil / Audi Helsingborg", "Helsingborg", "skane-lan/audi-q6-e-tron-e-tron-sportback-performance-privatleasing-2027-suv-415946", "10 okt", 0, "SUV", null, null, {"t": "2026-12-30"}),
      BW("Audi", "Q6 e-tron", "Q6 e-tron quattro Proline", "q6", "El", 10995, 1000, "Din Bil / Audi Helsingborg", "Helsingborg", "skane-lan/audi-q6-e-tron-quattro-proline-privatleasing-2027-suv-415999", "10 okt", 0, "SUV", null, null, {"t": "2026-12-30"}),
      BW("Audi", "Q6 e-tron", "Q6 e-tron e-tron quattro", "q6", "El", 10995, 1000, "Din Bil / Audi Kista", "Kista", "stockholms-lan/audi-q6-e-tron-e-tron-quattro-proline-315-kw-pluspkt-privatleasing-2027-suv-330502", "13 aug", 0, "SUV", null, null, null),
      BW("Audi", "Q6 e-tron", "Q6 e-tron SUV e-tron", "q6", "El", 10995, 1000, "Din Bil / Audi Hammarby", "Stockholm", "stockholms-lan/audi-q6-e-tron-suv-e-tron-q-proline-edition-315-00-kw-privatleasing-2027-suv-330416", "13 aug", 0, "SUV", null, null, null),
      BW("Audi", "Q6 e-tron", "Q6 e-tron e-tron Sportback", "q6", "El", 11495, 1000, "Din Bil / Audi Helsingborg", "Helsingborg", "skane-lan/audi-q6-e-tron-e-tron-sportback-quattro-proline-privatleasing-2027-suv-415953", "10 okt", 0, "SUV", null, null, {"t": "2026-12-30"}),
      BW("Audi", "Q7", "Q7 TDI quattro", null, "Diesel", 11595, 1000, "Din Bil / Audi Helsingborg", "Helsingborg", "skane-lan/audi-q7-tdi-quattro-tiptronic-privatleasing-2027-suv-415929", "10 okt", 0, "SUV", null, null, {"t": "2026-12-30"}),
      BW("Audi", "Q8", "Q8 SUV 60", null, "Laddhybrid", 7995, 0, "Din Bil / Audi Gävle", "Gävle", "gavleborgs-lan/audi-q8-suv-60-tfsie-quattro-privatleasing-2027-suv-440901", "23 okt", 0, "SUV", null, null, null),
      BW("Audi", "Q8", "Q8 e-hybrid quattro", null, "Laddhybrid", 7995, 0, "Din Bil / Audi Göteborg", "Mölndal", "vastra-gotalands-lan/audi-q8-e-hybrid-quattro-s-line-490hk-privatleasing-2027-suv-421774", "10 okt", 0, "SUV", null, null, null),
      BW("Audi", "Q8", "Q8 60 TFSIe", null, "Hybrid", 7995, 1000, "Din Bil / Audi Helsingborg", "Helsingborg", "skane-lan/audi-q8-60-tfsie-quattro-edition-tiptronic-s-line-privatleasing-2027-suv-415960", "10 okt", 0, "SUV", null, null, {"t": "2026-12-30"}),
      BW("Audi", "Q8", "Q8 e-hybrid quattro", null, "Laddhybrid", 7995, 1000, "Din Bil / Audi Kista", "Kista", "stockholms-lan/audi-q8-e-hybrid-quattro-s-line-edition-360-kw-privatleasing-2027-suv-330537", "13 aug", 0, "SUV", null, null, null),
      BW("Audi", "Q8", "Q8 SUV TFSI", null, "Hybrid", 7995, 1000, "Din Bil / Audi Hammarby", "Stockholm", "stockholms-lan/audi-q8-suv-tfsi-e-q-edition-360-kw-tip-tr-privatleasing-2026-suv-330480", "13 aug", 0, "SUV", null, null, null),
      BW("Audi", "Q8", "Q8 TFSIe 490hk", null, "Laddhybrid", 8749, 1000, "Bilab Kungälv", "Kungälv", "vastra-gotalands-lan/audi-q8-tfsie-490hk-s-line-privatleasing-8-749-man-2026-suv-332576", "13 aug", 0, "SUV", null, null, null),
      BW("Audi", "e-tron", "e-tron Q4 Performance", null, "El", 4995, 0, "AB Norrbil", "Norrtälje", "stockholms-lan/audi-e-tron-q4-performance-privatleasing-fr-4995kr-man-2027-suv-331829", "13 aug", 15000, "SUV", null, null, null),
      BW("BMW", "1-serie", "M135", "bmw120", "Bensin", 2895, 0, "Autowåx Bil AB", "Karlstad", "varmlands-lan/bmw-m135-privatleasing-kampanj-2027-halvkombi-479691", "24 nov", 0, "Halvkombi/sedan", null, null, null),
      BW("BMW", "1-serie", "120 Apple CarPlay", "bmw120", "Bensin", 2610, 1000, "Förenade Bil i Kristianstad", "Kristianstad", "skane-lan/bmw-120-apple-carplay-backkamera-privatleasing-2026-halvkombi-487137", "30 nov", 35000, "Halvkombi/sedan", null, {"m": null, "o": 12.5}, null),
      BW("BMW", "1-serie", "120", "bmw120", "Bensin", 3753, 1000, "Förenade Bil i Malmö", "Malmö", "skane-lan/bmw-120-privatleasing-fr-3-753-kr-man-kampanj-2027-halvkombi-362220", "3 sep", 0, "Halvkombi/sedan", null, null, {"a": "f"}),
      BW("BMW", "1-serie", "120", "bmw120", "Bensin", 2795, 1000, "Autowåx Bil AB", "Karlstad", "varmlands-lan/bmw-120-privatleasing-kampanj-2026-halvkombi-257185", "26 jun", 35000, "Halvkombi/sedan", null, null, null),
      BW("BMW", "1-serie", "120", "bmw120", "Bensin", 3795, 1000, "Förenade Bil i Ängelholm", "Ängelholm", "skane-lan/bmw-120-privatleasing-fran-3-795-kr-man-2026-halvkombi-418628", "10 okt", 0, "Halvkombi/sedan", null, null, {"a": "f"}),
      BW("BMW", "1-serie", "120", "bmw120", "Bensin", 3795, 1000, "Förenade Bil i Helsingborg", "Helsingborg", "skane-lan/bmw-120-privatleasing-fast-ranta-fran-3-795kr-man-2026-halvkombi-330688", "13 aug", 0, "Halvkombi/sedan", null, null, {"a": "f"}),
      BW("BMW", "X1", "X1 Active Edition", null, "Bensin", 5395, 0, "Förenade Bil i Helsingborg", "Helsingborg", "skane-lan/bmw-x1-active-edition-privatleasing-kampanj-fr-5-395-man-2026-suv-330711", "13 aug", 0, "SUV", null, null, null),
      BW("BMW", "X1", "X1 sDrive18i Active", null, "Bensin", 5795, 1000, "Förenade Bil i Lund", "Lund", "skane-lan/bmw-x1-sdrive18i-active-edition-privatleasing-fran-5-795kr-man-2027-suv-418469", "10 okt", 0, "SUV", null, null, null),
      BW("BMW", "X1", "X1 xDrive25e", null, "Hybrid", 6395, 0, "Förenade Bil i Ängelholm", "Ängelholm", "skane-lan/bmw-x1-xdrive25e-privatleasing-fr-6-395kr-man-2026-suv-418640", "10 okt", 0, "SUV", null, null, null),
      BW("BMW", "X1", "X1 xDrive25e", null, "Hybrid", 6395, 1000, "Förenade Bil i Malmö", "Malmö", "skane-lan/bmw-x1-xdrive25e-privatleasing-fr-6-395-kr-man-2027-suv-333316", "13 aug", 0, "SUV", null, null, {"a": "f"}),
      BW("BMW", "X3", "X3 xDrive 30e", null, "Laddhybrid", 8295, 0, "Bilia Trollhättan - BMW MINI", "Trollhättan", "vastra-gotalands-lan/bmw-x3-xdrive-30e-m-sport-active-ed-privatleasing-kampanj-2025-suv-420283", "10 okt", 0, "SUV", null, null, null),
      BW("BMW", "X3", "X3 30 xDrive", null, "Hybrid", 8295, 1000, "Förenade Bil i Malmö", "Malmö", "skane-lan/bmw-x3-30-xdrive-privatleasing-fr-8-295-kr-man-2027-suv-332669", "13 aug", 0, "SUV", null, null, {"a": "f"}),
      BW("BMW", "iX", "iX xDrive60", null, "El", 12295, 1000, "Förenade Bil i Malmö", "Malmö", "skane-lan/bmw-ix-xdrive60-privatleasing-fr-12-295-kr-man-2027-suv-332664", "13 aug", 0, "SUV", null, null, {"a": "f"}),
      BW("BMW", "iX1", "iX1 eDrive20 Active", null, "El", 5995, 1000, "Förenade Bil i Ängelholm", "Ängelholm", "skane-lan/bmw-ix1-edrive20-active-edition-privatleasing-fr-5-995kr-man-2027-suv-463073", "10 nov", 0, "SUV", null, null, null),
      BW("BMW", "iX1", "iX1 eDrive20", null, "El", 5995, 1000, "Förenade Bil i Malmö", "Malmö", "skane-lan/bmw-ix1-edrive20-privatleasing-fr-5-995-kr-man-2027-suv-333314", "13 aug", 0, "SUV", null, null, {"v": "t", "vp": 395}),
      BW("BMW", "iX1", "iX1 eDrive20", null, "El", 5995, 1000, "Förenade Bil i Helsingborg", "Helsingborg", "skane-lan/bmw-ix1-edrive20-privatleasing-fran-5-995-kr-man-2026-suv-330667", "13 aug", 0, "SUV", null, null, {"v": "t", "vp": 395, "r": 473}),
      BW("BMW", "iX1", "iX1 xDrive30", null, "El", 6195, 1000, "Förenade Bil i Malmö", "Malmö", "skane-lan/bmw-ix1-xdrive30-privatleasing-fr-6-195-kr-man-2027-suv-333354", "13 aug", 0, "SUV", null, null, {"v": "t", "vp": 395, "a": "f", "r": 473}),
      BW("BMW", "iX2", "iX2 xDrive30", "ix2", "El", 6895, 1000, "Förenade Bil i Malmö", "Malmö", "skane-lan/bmw-ix2-xdrive30-privatleasing-fr-6-895-kr-man-2027-suv-333330", "13 aug", 0, "SUV", null, null, {"v": "t", "vp": 395, "a": "f", "r": 449}),
      BW("BMW", "iX2", "iX2 xDrive30", "ix2", "El", 6895, 0, "Förenade Bil i Helsingborg", "Helsingborg", "skane-lan/bmw-ix2-xdrive30-privatleasing-kampanj-fr-6-895-man-2026-suv-330699", "13 aug", 0, "SUV", null, null, {"r": 449}),
      BW("BMW", "iX3", "iX3 40 xDrive", null, "El", 9695, 1000, "Förenade Bil i Malmö", "Malmö", "skane-lan/bmw-ix3-40-xdrive-snabb-leverans-privatleasing-fr-9-695kr-man-2027-suv-332659", "13 aug", 0, "SUV", null, null, {"a": "f", "r": 637}),
      BW("BYD", "Atto 2", "Atto 2 DM-i PHEV", null, "Laddhybrid", 3490, 1000, "Bendt Bil AB", "Halmstad", "hallands-lan/byd-atto-2-dm-i-phev-boost-privatleasing-0-kontant-360-vy-2026-suv-489029", "2 dec", 0, "SUV", null, {"m": {"1500": 142, "2000": 677}, "o": null}, {"v": "t"}),
      BW("BYD", "Atto 2", "Atto 2 DM-i BOOST", null, "Laddhybrid", 3490, 0, "Frontbilar AB", "Hisings Kärra", "vastra-gotalands-lan/byd-atto-2-dm-i-boost-plug-in-privatleasing-i-0kr-kontant-2026-suv-480419", "24 nov", 0, "SUV", null, null, null),
      BW("BYD", "Atto 2", "Atto 2 DM-i Boost", null, "Laddhybrid", 3490, 0, "Platinumcars.se", "Åby", "ostergotlands-lan/byd-atto-2-dm-i-boost-phev-0-95-ranta-privatleasing-2026-suv-271167", "26 jun", 0, "SUV", null, null, null),
      BW("BYD", "Atto 2", "Atto 2 DM-i PHEV", null, "Laddhybrid", 3708, 1000, "Bendt Bil AB", "Halmstad", "hallands-lan/byd-atto-2-dm-i-phev-boost-privatleasing-0-kontant-360-vy-2026-suv-468792", "14 nov", 0, "SUV", null, {"m": {"1500": 142, "2000": 677}, "o": null}, {"v": "t"}),
      BW("BYD", "Atto 2", "Atto 2 EV COMFORT", null, "El", 3890, 0, "Frontbilar AB", "Hisings Kärra", "vastra-gotalands-lan/byd-atto-2-ev-comfort-privatleasing-i-0kr-kontant-2026-suv-480423", "24 nov", 0, "SUV", null, null, {"r": 430}),
      BW("BYD", "Atto 2", "Atto 2 EV Comfort", null, "El", 3890, 1000, "Bendt Bil AB", "Halmstad", "hallands-lan/byd-atto-2-ev-comfort-privatleasing-0-kontant-360-kamera-2026-suv-468795", "14 nov", 0, "SUV", null, {"m": {"1500": 124, "2000": 423}, "o": null}, {"v": "t", "r": 430}),
      BW("BYD", "Atto 2", "Atto 2 EV Comfort", null, "El", 4108, 1000, "Bendt Bil AB", "Halmstad", "hallands-lan/byd-atto-2-ev-comfort-privatleasing-0-kontant-360-kamera-2026-suv-476659", "20 nov", 0, "SUV", null, {"m": {"1500": 124, "2000": 423}, "o": null}, {"v": "t", "r": 430}),
      BW("BYD", "Atto 3", "Atto 3 Evo DESIGN", null, "El", 4290, 0, "Frontbilar AB", "Hisings Kärra", "vastra-gotalands-lan/byd-atto-3-evo-design-privatleasing-i-0kr-kontant-2026-suv-480412", "24 nov", 0, "SUV", null, null, {"r": 510}),
      BW("BYD", "Atto 3", "Atto 3 Evo Design", null, "El", 4290, 1000, "Bendt Bil AB", "Halmstad", "hallands-lan/byd-atto-3-evo-design-privatleasing-0-kontant-el-stolar-2026-suv-467255", "13 nov", 0, "SUV", null, {"m": {"1500": 163, "2000": 462}, "o": null}, {"v": "t", "r": 510}),
      BW("BYD", "Atto 3", "Atto 3 Evo Exellence", null, "El", 4690, 1000, "Bendt Bil AB", "Halmstad", "hallands-lan/byd-atto-3-evo-exellence-awd-privatleasing-0-kontant-panorama-2026-suv-492431", "4 dec", 0, "SUV", null, {"m": {"1500": 231, "2000": 647}, "o": null}, {"v": "t", "r": 470}),
      BW("BYD", "Atto 3", "Atto 3 Evo EXCELLENCE", null, "El", 4690, 0, "Frontbilar AB", "Hisings Kärra", "vastra-gotalands-lan/byd-atto-3-evo-excellence-privatleasing-i-0kr-kontant-2026-suv-480416", "24 nov", 0, "SUV", null, null, null),
      BW("BYD", "Dolphin G", "Dolphin G DM-i ACTIVE", null, "Laddhybrid", 2990, 0, "Frontbilar AB", "Hisings Kärra", "vastra-gotalands-lan/byd-dolphin-g-dm-i-active-plug-in-privatleasing-i-0kr-kont-2026-halvkombi-480422", "24 nov", 0, "Halvkombi/sedan", null, null, null),
      BW("BYD", "Dolphin G", "Dolphin G DM-i Boost", null, "Laddhybrid", 3290, 1000, "Bendt Bil AB", "Halmstad", "hallands-lan/byd-dolphin-g-dm-i-boost-privatleasing-0-kontant-1040km-wltp-2026-halvkombi-486114", "30 nov", 0, "Halvkombi/sedan", null, {"m": {"1500": 167, "2000": 713}, "o": null}, null),
      BW("BYD", "Dolphin G", "Dolphin G DM-i BOOST", null, "Laddhybrid", 3290, 0, "Frontbilar AB", "Hisings Kärra", "vastra-gotalands-lan/byd-dolphin-g-dm-i-boost-plug-in-privatleasing-i-0kr-kont-2026-halvkombi-480421", "24 nov", 0, "Halvkombi/sedan", null, null, null),
      BW("BYD", "Dolphin G", "Dolphin G DM-i COMFORT", null, "Laddhybrid", 3490, 0, "Frontbilar AB", "Hisings Kärra", "vastra-gotalands-lan/byd-dolphin-g-dm-i-comfort-plug-in-privatleasing-0kr-kontant-2026-halvkombi-480425", "24 nov", 0, "Halvkombi/sedan", null, null, null),
      BW("BYD", "Dolphin G", "Dolphin G DM-i Comfort", null, "Laddhybrid", 3490, 1000, "Bendt Bil AB", "Halmstad", "hallands-lan/byd-dolphin-g-dm-i-comfort-privatleasing-0-kontant-el-stol-2026-halvkombi-477668", "21 nov", 0, "Halvkombi/sedan", null, {"m": {"1500": 167, "2000": 713}, "o": null}, null),
      BW("BYD", "Dolphin G", "Dolphin G DM-i Boost", null, "Laddhybrid", 3508, 1000, "Bendt Bil AB", "Halmstad", "hallands-lan/byd-dolphin-g-dm-i-boost-privatleasing-0-kontant-1040km-wltp-2026-halvkombi-486121", "30 nov", 0, "Halvkombi/sedan", null, {"m": {"1500": 167, "2000": 713}, "o": null}, null),
      BW("BYD", "Dolphin G", "Dolphin G DM-i SPORT", null, "Laddhybrid", 3690, 0, "Frontbilar AB", "Hisings Kärra", "vastra-gotalands-lan/byd-dolphin-g-dm-i-sport-plug-in-privatleasing-i-0kr-kontant-2026-halvkombi-480420", "24 nov", 0, "Halvkombi/sedan", null, null, null),
      BW("BYD", "Seal 6", "Seal 6 DM-i Touring", "seal6", "Laddhybrid", 3490, 0, "Frontbilar AB", "Hisings Kärra", "vastra-gotalands-lan/byd-seal-6-dm-i-touring-boost-plug-in-privatleasing-0kr-kontant-2026-kombi-480414", "24 nov", 0, "Kombi", null, null, {"r": 350}),
      BW("BYD", "Seal 6", "Seal 6 DM-i plug-in", "seal6", "Laddhybrid", 3490, 0, "Platinumcars.se", "Åby", "ostergotlands-lan/byd-seal-6-dm-i-plug-in-phev-privatleasing-leasebar-2026-kombi-476323", "20 nov", 0, "Kombi", null, null, {"v": "t", "vp": 524, "r": 350}),
      BW("BYD", "Seal 6", "Seal 6 DM-i Touring", "seal6", "Laddhybrid", 3490, 0, "Platinumcars.se", "Åby", "ostergotlands-lan/byd-seal-6-dm-i-touring-privatleasing-2026-kombi-271172", "26 jun", 0, "Kombi", null, null, {"v": "t", "vp": 524, "r": 350}),
      BW("BYD", "Seal 6", "Seal 6 DM-i Touring", "seal6", "Laddhybrid", 3690, 1000, "Bendt Bil AB", "Halmstad", "hallands-lan/byd-seal-6-dm-i-touring-comfort-privatleasing-0-kontant-2026-kombi-506565", "17 dec", 0, "Kombi", null, {"m": {"1500": 129, "2000": 603}, "o": null}, {"v": "t", "r": 350}),
      BW("BYD", "Seal 6", "Seal 6 DM-i Touring", "seal6", "Laddhybrid", 3690, 0, "Frontbilar AB", "Hisings Kärra", "vastra-gotalands-lan/byd-seal-6-dm-i-touring-comfort-plug-in-privatleasing-0kr-kontant-2026-kombi-480411", "24 nov", 0, "Kombi", null, null, {"r": 350}),
      BW("BYD", "Seal 6", "Seal 6 DM-i Touring", "seal6", "Laddhybrid", 4006, 1000, "Bendt Bil AB", "Halmstad", "hallands-lan/byd-seal-6-dm-i-touring-comfort-privatleasing-0-kontant-2026-kombi-506562", "17 dec", 0, "Kombi", null, {"m": {"1500": 129, "2000": 603}, "o": null}, {"v": "t", "r": 350}),
      BW("BYD", "Seal U", "Seal U DM-i PHEV", null, "Laddhybrid", 4190, 0, "Platinumcars.se", "Åby", "ostergotlands-lan/byd-seal-u-dm-i-phev-comfort-privatleasing-leasebar-2026-suv-502346", "14 dec", 0, "SUV", null, null, {"v": "t", "vp": 593}),
      BW("BYD", "Seal U", "Seal U DM-i Boost", null, "Laddhybrid", 4190, 1000, "Bendt Bil AB", "Halmstad", "hallands-lan/byd-seal-u-dm-i-boost-privatleasing-0-kontant-glastak-2026-suv-488482", "1 dec", 0, "SUV", null, {"m": {"1500": 122, "2000": 570}, "o": null}, {"v": "t"}),
      BW("BYD", "Seal U", "Seal U DM-i BOOST", null, "Laddhybrid", 4190, 0, "Frontbilar AB", "Hisings Kärra", "vastra-gotalands-lan/byd-seal-u-dm-i-boost-plug-in-privatleasing-i-0kr-kont-2026-suv-480417", "24 nov", 0, "SUV", null, null, null),
      BW("BYD", "Seal U", "Seal U DM-i COMFORT", null, "Laddhybrid", 4290, 0, "Frontbilar AB", "Hisings Kärra", "vastra-gotalands-lan/byd-seal-u-dm-i-comfort-privatleasing-i-0kr-kontant-2026-suv-480415", "24 nov", 0, "SUV", null, null, null),
      BW("BYD", "Seal U", "Seal U DM-i Comfort", null, "Laddhybrid", 4290, 1000, "Bendt Bil AB", "Halmstad", "hallands-lan/byd-seal-u-dm-i-comfort-privatleasing-0-kontant-glastak-2026-suv-472374", "17 nov", 0, "SUV", null, {"m": {"1500": 122, "2000": 570}, "o": null}, {"v": "t"}),
      BW("BYD", "Seal U", "Seal U DM-i DESIGN", null, "Laddhybrid", 4490, 0, "Frontbilar AB", "Hisings Kärra", "vastra-gotalands-lan/byd-seal-u-dm-i-design-awd-privatleasing-i-0kr-kontant-2026-suv-480424", "24 nov", 0, "SUV", null, null, null),
      BW("BYD", "Seal U", "Seal U DM-i AWD", null, "Laddhybrid", 4490, 0, "Platinumcars.se", "Åby", "ostergotlands-lan/byd-seal-u-dm-i-awd-324hk-privatleasing-0-kontant-2026-suv-271173", "26 jun", 0, "SUV", null, null, {"v": "t", "vp": 593}),
      BW("BYD", "Seal U", "Seal U DM-i Boost", null, "Laddhybrid", 4506, 1000, "Bendt Bil AB", "Halmstad", "hallands-lan/byd-seal-u-dm-i-boost-privatleasing-0-kontant-glastak-2026-suv-273148", "26 jun", 0, "SUV", null, {"m": {"1500": 122, "2000": 570}, "o": null}, {"v": "t"}),
      BW("BYD", "Seal U", "Seal U DM-i Comfort", null, "Laddhybrid", 4606, 1000, "Bendt Bil AB", "Halmstad", "hallands-lan/byd-seal-u-dm-i-comfort-privatleasing-0-kontant-glastak-2026-suv-364069", "4 sep", 0, "SUV", null, {"m": {"1500": 122, "2000": 570}, "o": null}, {"v": "t"}),
      BW("BYD", "Sealion 7", "Sealion 7 Comfort RWD", null, "El", 5990, 1000, "Bendt Bil AB", "Halmstad", "hallands-lan/byd-sealion-7-comfort-rwd-privatleasing-0-kontant-glastak-2026-suv-488476", "1 dec", 0, "SUV", null, {"m": {"1500": 165, "2000": 507}, "o": null}, {"v": "t", "r": 482}),
      BW("BYD", "Sealion 7", "Sealion 7 COMFORT", null, "El", 5990, 0, "Frontbilar AB", "Hisings Kärra", "vastra-gotalands-lan/byd-sealion-7-comfort-privatleasing-0kr-kontant-2026-suv-480418", "24 nov", 0, "SUV", null, null, {"r": 482}),
      BW("BYD", "Sealion 7", "Sealion 7 Exellence AWD", null, "El", 6190, 1000, "Bendt Bil AB", "Halmstad", "hallands-lan/byd-sealion-7-exellence-awd-privatleasing-0-kontant-hu-d-2026-suv-488477", "1 dec", 0, "SUV", null, {"m": {"1500": 272, "2000": 741}, "o": null}, {"v": "t", "r": 502}),
      BW("BYD", "Sealion 7", "Sealion 7 AWD EXCELLENCE", null, "El", 6190, 0, "Frontbilar AB", "Hisings Kärra", "vastra-gotalands-lan/byd-sealion-7-awd-excellence-privatleasing-0kr-kontant-2026-suv-480413", "24 nov", 0, "SUV", null, null, {"r": 502}),
      BW("BYD", "Sealion 7", "Sealion 7 Comfort RWD", null, "El", 6306, 1000, "Bendt Bil AB", "Halmstad", "hallands-lan/byd-sealion-7-comfort-rwd-privatleasing-0-kontant-glastak-2026-suv-474860", "19 nov", 0, "SUV", null, {"m": {"1500": 165, "2000": 507}, "o": null}, {"v": "t", "r": 482}),
      BW("BYD", "Sealion 7", "Sealion 7 Exellence AWD", null, "El", 6506, 1000, "Bendt Bil AB", "Halmstad", "hallands-lan/byd-sealion-7-exellence-awd-privatleasing-0-kontant-hu-d-2025-suv-474861", "19 nov", 0, "SUV", null, {"m": {"1500": 272, "2000": 741}, "o": null}, {"v": "t", "r": 502}),
      BW("Citroën", "C3 Aircross", "Citroen C3 Aircross Plus", null, "Bensin", 2799, 0, "Uppsala Bilgalleri AB", "Uppsala", "uppsala-lan/citroen-c3-aircross-plus-privatleasing-fran-2799kr-manad-2026-crossover-328445", "13 aug", 0, "SUV", null, null, null),
      BW("Citroën", "C3 Aircross", "Citroen C3 Aircross MAX Hybrid", null, "Hybrid", 2999, 1000, "J BIL Ängelholm", "Ängelholm", "skane-lan/citroen-c3-aircross-max-hybrid-145hk-privatleasing-2026-crossover-377018", "14 sep", 10000, "SUV", null, null, null),
      BW("Citroën", "C3 Aircross", "Citroen C3 Aircross MAX Hybrid", null, "Hybrid", 2999, 1000, "J BIL Jönköping", "Jönköping", "jonkopings-lan/citroen-c3-aircross-max-hybrid-145hk-privatleasing-2026-crossover-376872", "14 sep", 10000, "SUV", null, null, null),
      BW("Citroën", "C3 Aircross", "Citroen C3 Aircross MAX Hybrid", null, "Hybrid", 2999, 1000, "J BIL Falkenberg", "Falkenberg", "hallands-lan/citroen-c3-aircross-max-hybrid-145hk-privatleasing-2026-crossover-376420", "14 sep", 10000, "SUV", null, null, null),
      BW("Citroën", "C3 Aircross", "Citroen C3 Aircross MAX Hybrid", null, "Hybrid", 2999, 1000, "J Bil Linköping", "Linköping", "ostergotlands-lan/citroen-c3-aircross-max-hybrid-145hk-privatleasing-2026-crossover-285614", "3 jul", 10000, "SUV", null, null, null),
      BW("Citroën", "C3 Aircross", "Citroen C3 Aircross MAX Hybrid", null, "Hybrid", 2999, 1000, "J BIL Täby", "Täby", "stockholms-lan/citroen-c3-aircross-max-hybrid-145hk-privatleasing-2026-crossover-270682", "26 jun", 10000, "SUV", null, null, null),
      BW("Citroën", "C3 Aircross", "Citroen C3 Aircross MAX Hybrid", null, "Hybrid", 2999, 1000, "J Bil Sätra", "Skärholmen", "stockholms-lan/citroen-c3-aircross-max-hybrid-145hk-privatleasing-2026-crossover-269039", "26 jun", 10000, "SUV", null, null, null),
      BW("Citroën", "C3 Aircross", "Citroen C3 Aircross MAX Hybrid", null, "Hybrid", 2999, 1000, "J BIL Vällingby", "Vällingby", "stockholms-lan/citroen-c3-aircross-max-hybrid-145hk-privatleasing-2026-crossover-254531", "26 jun", 10000, "SUV", null, null, null),
      BW("Citroën", "C3 Aircross", "Citroen C3 Aircross MAX Hybrid", null, "Hybrid", 2999, 1000, "J BIL Tagene", "Hisings Kärra", "vastra-gotalands-lan/citroen-c3-aircross-max-hybrid-145hk-privatleasing-2026-crossover-252219", "26 jun", 10000, "SUV", null, null, null),
      BW("Citroën", "C3 Aircross", "Citroen C3 Aircross MAX Hybrid", null, "Hybrid", 2999, 1000, "J BIL Väsby", "Upplands Väsby", "stockholms-lan/citroen-c3-aircross-max-hybrid-145hk-privatleasing-2026-crossover-250153", "26 jun", 10000, "SUV", null, null, null),
      BW("Citroën", "C3 Aircross", "Citroen C3 Aircross MAX Hybrid", null, "Hybrid", 2999, 1000, "J BIL Haninge", "Handen", "stockholms-lan/citroen-c3-aircross-max-hybrid-145hk-privatleasing-2026-crossover-249197", "26 jun", 10000, "SUV", null, null, null),
      BW("Citroën", "C3 Aircross", "Citroen C3 Aircross MAX Hybrid", null, "Hybrid", 2999, 1000, "J BIL Frölunda", "Västra Frölunda", "vastra-gotalands-lan/citroen-c3-aircross-max-hybrid-145hk-privatleasing-2026-crossover-245455", "26 jun", 10000, "SUV", null, null, null),
      BW("Citroën", "C3 Aircross", "Citroen C3 Aircross Plus Hybrid", null, "Hybrid", 3527, 1000, "Uppsala Bilgalleri AB", "Uppsala", "uppsala-lan/citroen-c3-aircross-plus-hybrid-7sits-privatleasing-36man-2026-crossover-328431", "13 aug", 0, "SUV", null, null, null),
      BW("Citroën", "C4", "Citroen C4 Hybrid 145", null, "Hybrid", 2599, 0, "Bilomatic Bil AB", "Uppsala", "uppsala-lan/citroen-c4-hybrid-145-aut-plus-omg-lev-privatleasing-fran-2599-m-2026-halvkombi-506506", "17 dec", 0, "Halvkombi/sedan", null, null, null),
      BW("Citroën", "C4", "Citroen C4 PLUS Hybrid", null, "Hybrid", 2599, 1000, "J BIL Ängelholm", "Ängelholm", "skane-lan/citroen-c4-plus-hybrid-145hk-aut-privatleasing-2026-suv-377016", "14 sep", 10000, "SUV", null, null, null),
      BW("Citroën", "C4", "Citroen C4 PLUS Hybrid", null, "Hybrid", 2599, 1000, "J BIL Jönköping", "Jönköping", "jonkopings-lan/citroen-c4-plus-hybrid-145hk-aut-privatleasing-2026-suv-376874", "14 sep", 10000, "SUV", null, null, null),
      BW("Citroën", "C4", "Citroen C4 PLUS Hybrid", null, "Hybrid", 2599, 1000, "J BIL Falkenberg", "Falkenberg", "hallands-lan/citroen-c4-plus-hybrid-145hk-aut-privatleasing-2026-suv-376415", "14 sep", 10000, "SUV", null, null, null),
      BW("Citroën", "C4", "Citroen C4 PLUS Hybrid", null, "Hybrid", 2599, 1000, "J Bil Linköping", "Linköping", "ostergotlands-lan/citroen-c4-plus-hybrid-145hk-aut-privatleasing-2026-suv-285609", "3 jul", 10000, "SUV", null, null, null),
      BW("Citroën", "C4", "Citroen C4 PLUS Hybrid", null, "Hybrid", 2599, 1000, "J BIL Täby", "Täby", "stockholms-lan/citroen-c4-plus-hybrid-145hk-aut-privatleasing-2026-suv-270610", "26 jun", 10000, "SUV", null, null, null),
      BW("Citroën", "C4", "Citroen C4 PLUS Hybrid", null, "Hybrid", 2599, 1000, "J Bil Sätra", "Skärholmen", "stockholms-lan/citroen-c4-plus-hybrid-145hk-aut-privatleasing-2026-suv-268931", "26 jun", 10000, "SUV", null, null, null),
      BW("Citroën", "C4", "Citroen C4 PLUS Hybrid", null, "Hybrid", 2599, 1000, "J BIL Vällingby", "Vällingby", "stockholms-lan/citroen-c4-plus-hybrid-145hk-aut-privatleasing-2026-suv-254463", "26 jun", 10000, "SUV", null, null, null),
      BW("Citroën", "C4", "Citroen C4 PLUS Hybrid", null, "Hybrid", 2599, 1000, "J BIL Tagene", "Hisings Kärra", "vastra-gotalands-lan/citroen-c4-plus-hybrid-145hk-aut-privatleasing-2026-suv-252140", "26 jun", 10000, "SUV", null, null, null),
      BW("Citroën", "C4", "Citroen C4 PLUS Hybrid", null, "Hybrid", 2599, 1000, "J BIL Väsby", "Upplands Väsby", "stockholms-lan/citroen-c4-plus-hybrid-145hk-aut-privatleasing-2026-suv-250123", "26 jun", 10000, "SUV", null, null, null),
      BW("Citroën", "C4", "Citroen C4 PLUS Hybrid", null, "Hybrid", 2599, 1000, "J BIL Haninge", "Handen", "stockholms-lan/citroen-c4-plus-hybrid-145hk-aut-privatleasing-2026-suv-249066", "26 jun", 10000, "SUV", null, null, null),
      BW("Citroën", "C4", "Citroen C4 PLUS Hybrid", null, "Hybrid", 2599, 1000, "J BIL Frölunda", "Västra Frölunda", "vastra-gotalands-lan/citroen-c4-plus-hybrid-145hk-aut-privatleasing-2026-suv-245449", "26 jun", 10000, "SUV", null, null, null),
      BW("Citroën", "C4", "Citroen C4 Plus Hybrid", null, "Hybrid", 2899, 1000, "Dala Bilgalleri AB", "Borlänge", "dalarnas-lan/citroen-c4-plus-hybrid-145hk-aut-privatleasing-2026-halvkombi-330791", "13 aug", 0, "Halvkombi/sedan", null, null, {"v": "t"}),
      BW("Citroën", "C5 AirCross", "Citroen C5 AirCross PLUS Hybrid", null, "Hybrid", 2799, 0, "Uppsala Bilgalleri AB", "Uppsala", "uppsala-lan/citroen-c5-aircross-plus-hybrid-145hk-auto-privatleasing-fran-2799kr-mnd-2026-suv-328412", "13 aug", 0, "SUV", null, null, null),
      BW("Citroën", "C5 AirCross", "Citroen C5 AirCross Max Hybrid", null, "Hybrid", 2899, 0, "Njudungs Bil Oskarshamn AB", "Oskarshamn", "kalmar-lan/citroen-c5-aircross-max-hybrid-145-e-dcsf-privatleasing-fran-2-899-man-2026-suv-472446", "17 nov", 0, "SUV", null, {"m": null, "o": 20}, {"a": "f"}),
      BW("Citroën", "C5 AirCross", "Citroen C5 AirCross MAX Hybrid", null, "Hybrid", 2899, 0, "Uppsala Bilgalleri AB", "Uppsala", "uppsala-lan/citroen-c5-aircross-max-hybrid-145hk-auto-privatleasing-fran-2899kr-mnd-2026-suv-328410", "13 aug", 0, "SUV", null, null, null),
      BW("Citroën", "C5 AirCross", "Citroen C5 AirCross Plus Hybrid", null, "Hybrid", 2799, 1000, "J BIL Ängelholm", "Ängelholm", "skane-lan/citroen-c5-aircross-plus-hybrid-145hk-aut-privatleasing-2026-suv-377013", "14 sep", 10000, "SUV", null, null, null),
      BW("Citroën", "C5 AirCross", "Citroen C5 AirCross Plus Hybrid", null, "Hybrid", 2799, 1000, "J BIL Jönköping", "Jönköping", "jonkopings-lan/citroen-c5-aircross-plus-hybrid-145hk-aut-privatleasing-2026-suv-376867", "14 sep", 10000, "SUV", null, null, null),
      BW("Citroën", "C5 AirCross", "Citroen C5 AirCross Plus Hybrid", null, "Hybrid", 2799, 1000, "J BIL Falkenberg", "Falkenberg", "hallands-lan/citroen-c5-aircross-plus-hybrid-145hk-aut-privatleasing-2026-suv-376414", "14 sep", 10000, "SUV", null, null, null),
      BW("Citroën", "C5 AirCross", "Citroen C5 AirCross Plus Hybrid", null, "Hybrid", 2799, 1000, "J Bil Linköping", "Linköping", "ostergotlands-lan/citroen-c5-aircross-plus-hybrid-145hk-aut-privatleasing-2026-suv-285611", "3 jul", 10000, "SUV", null, null, null),
      BW("Citroën", "C5 AirCross", "Citroen C5 AirCross Plus Hybrid", null, "Hybrid", 2799, 1000, "J BIL Täby", "Täby", "stockholms-lan/citroen-c5-aircross-plus-hybrid-145hk-aut-privatleasing-2026-suv-270977", "26 jun", 10000, "SUV", null, null, null),
      BW("Citroën", "C5 AirCross", "Citroen C5 AirCross Plus Hybrid", null, "Hybrid", 2799, 1000, "J Bil Sätra", "Skärholmen", "stockholms-lan/citroen-c5-aircross-plus-hybrid-145hk-aut-privatleasing-2026-suv-269036", "26 jun", 10000, "SUV", null, null, null),
      BW("Citroën", "C5 AirCross", "Citroen C5 AirCross Plus Hybrid", null, "Hybrid", 2799, 1000, "J BIL Vällingby", "Vällingby", "stockholms-lan/citroen-c5-aircross-plus-hybrid-145hk-aut-privatleasing-2026-suv-254532", "26 jun", 10000, "SUV", null, null, null),
      BW("Citroën", "C5 AirCross", "Citroen C5 AirCross Plus Hybrid", null, "Hybrid", 2799, 1000, "J BIL Tagene", "Hisings Kärra", "vastra-gotalands-lan/citroen-c5-aircross-plus-hybrid-145hk-aut-privatleasing-2026-suv-252215", "26 jun", 10000, "SUV", null, null, null),
      BW("Citroën", "C5 AirCross", "Citroen C5 AirCross Plus Hybrid", null, "Hybrid", 2799, 1000, "J BIL Väsby", "Upplands Väsby", "stockholms-lan/citroen-c5-aircross-plus-hybrid-145hk-aut-privatleasing-2026-suv-250235", "26 jun", 10000, "SUV", null, null, null),
      BW("Citroën", "C5 AirCross", "Citroen C5 AirCross Plus Hybrid", null, "Hybrid", 2799, 1000, "J BIL Haninge", "Handen", "stockholms-lan/citroen-c5-aircross-plus-hybrid-145hk-aut-privatleasing-2026-suv-249100", "26 jun", 10000, "SUV", null, null, null),
      BW("Citroën", "C5 AirCross", "Citroen C5 AirCross Plus Hybrid", null, "Hybrid", 2799, 1000, "J BIL Frölunda", "Västra Frölunda", "vastra-gotalands-lan/citroen-c5-aircross-plus-hybrid-145hk-aut-privatleasing-2026-suv-245447", "26 jun", 10000, "SUV", null, null, null),
      BW("Citroën", "C5 AirCross", "Citroen C5 AirCross MAX Hybrid", null, "Hybrid", 2899, 1000, "J BIL Ängelholm", "Ängelholm", "skane-lan/citroen-c5-aircross-max-hybrid-145hk-aut-privatleasing-2026-suv-377021", "14 sep", 10000, "SUV", null, null, null),
      BW("Citroën", "C5 AirCross", "Citroen C5 AirCross MAX Hybrid", null, "Hybrid", 2899, 1000, "J BIL Jönköping", "Jönköping", "jonkopings-lan/citroen-c5-aircross-max-hybrid-145hk-aut-privatleasing-2026-suv-376868", "14 sep", 10000, "SUV", null, null, null),
      BW("Citroën", "C5 AirCross", "Citroen C5 AirCross MAX Hybrid", null, "Hybrid", 2899, 1000, "J BIL Falkenberg", "Falkenberg", "hallands-lan/citroen-c5-aircross-max-hybrid-145hk-aut-privatleasing-2026-suv-376417", "14 sep", 10000, "SUV", null, null, null),
      BW("Citroën", "C5 AirCross", "Citroen C5 AirCross MAX Hybrid", null, "Hybrid", 2899, 1000, "J Bil Linköping", "Linköping", "ostergotlands-lan/citroen-c5-aircross-max-hybrid-145hk-aut-privatleasing-2026-suv-285607", "3 jul", 10000, "SUV", null, null, null),
      BW("Citroën", "C5 AirCross", "Citroen C5 AirCross MAX Hybrid", null, "Hybrid", 2899, 1000, "J BIL Täby", "Täby", "stockholms-lan/citroen-c5-aircross-max-hybrid-145hk-aut-privatleasing-2026-suv-271020", "26 jun", 10000, "SUV", null, null, null),
      BW("Citroën", "C5 AirCross", "Citroen C5 AirCross MAX Hybrid", null, "Hybrid", 2899, 1000, "J Bil Sätra", "Skärholmen", "stockholms-lan/citroen-c5-aircross-max-hybrid-145hk-aut-privatleasing-2026-suv-269052", "26 jun", 10000, "SUV", null, null, null),
      BW("Citroën", "C5 AirCross", "Citroen C5 AirCross MAX Hybrid", null, "Hybrid", 2899, 1000, "J BIL Vällingby", "Vällingby", "stockholms-lan/citroen-c5-aircross-max-hybrid-145hk-aut-privatleasing-2026-suv-254538", "26 jun", 10000, "SUV", null, null, null),
      BW("Citroën", "C5 AirCross", "Citroen C5 AirCross MAX Hybrid", null, "Hybrid", 2899, 1000, "J BIL Tagene", "Hisings Kärra", "vastra-gotalands-lan/citroen-c5-aircross-max-hybrid-145hk-aut-privatleasing-2026-suv-252268", "26 jun", 10000, "SUV", null, null, null),
      BW("Citroën", "C5 AirCross", "Citroen C5 AirCross MAX Hybrid", null, "Hybrid", 2899, 1000, "J BIL Väsby", "Upplands Väsby", "stockholms-lan/citroen-c5-aircross-max-hybrid-145hk-aut-privatleasing-2026-suv-250162", "26 jun", 10000, "SUV", null, null, null),
      BW("Citroën", "C5 AirCross", "Citroen C5 AirCross MAX Hybrid", null, "Hybrid", 2899, 1000, "J BIL Haninge", "Handen", "stockholms-lan/citroen-c5-aircross-max-hybrid-145hk-aut-privatleasing-2026-suv-249106", "26 jun", 10000, "SUV", null, null, null),
      BW("Citroën", "C5 AirCross", "Citroen C5 AirCross MAX Hybrid", null, "Hybrid", 2899, 1000, "J BIL Frölunda", "Västra Frölunda", "vastra-gotalands-lan/citroen-c5-aircross-max-hybrid-145hk-aut-privatleasing-2026-suv-245441", "26 jun", 10000, "SUV", null, null, null),
      BW("Citroën", "C5 AirCross", "Citroen C5 AirCross MAX Hybrid", null, "Hybrid", 3199, 1000, "Dala Bilgalleri AB", "Borlänge", "dalarnas-lan/citroen-c5-aircross-max-hybrid-145-e-dcs-privatleasing-2026-suv-330834", "13 aug", 0, "SUV", null, null, null),
      BW("Citroën", "C5 AirCross", "Citroen C5 AirCross MAX Hybrid", null, "Hybrid", 3699, 1500, "Deluxe Bil AB", "Varberg", "hallands-lan/citroen-c5-aircross-max-hybrid-145hk-aut-privatleasing-3699-kr-man-2026-suv-270262", "26 jun", 0, "SUV", null, null, {"v": "t", "vp": 458}),
      BW("Citroën", "C5 AirCross", "Citroen C5 AirCross MAX PHEV", null, "Laddhybrid", 4199, 0, "Uppsala Bilgalleri AB", "Uppsala", "uppsala-lan/citroen-c5-aircross-max-phev-hybrid-225hk-95km-rackvidd-pa-el-privatleasing-2026-suv-328413", "13 aug", 0, "SUV", null, null, null),
      BW("Citroën", "C5 AirCross", "Citroen C5 AirCross MAX PHEV", null, "Laddhybrid", 4199, 1000, "J BIL Ängelholm", "Ängelholm", "skane-lan/citroen-c5-aircross-max-phev-195hk-aut-privatleasing-2026-suv-377017", "14 sep", 10000, "SUV", null, null, null),
      BW("Citroën", "C5 AirCross", "Citroen C5 AirCross MAX PHEV", null, "Laddhybrid", 4199, 1000, "J BIL Jönköping", "Jönköping", "jonkopings-lan/citroen-c5-aircross-max-phev-195hk-aut-privatleasing-2026-suv-376869", "14 sep", 10000, "SUV", null, null, null),
      BW("Citroën", "C5 AirCross", "Citroen C5 AirCross MAX PHEV", null, "Laddhybrid", 4199, 1000, "J BIL Falkenberg", "Falkenberg", "hallands-lan/citroen-c5-aircross-max-phev-195hk-aut-privatleasing-2026-suv-376413", "14 sep", 10000, "SUV", null, null, null),
      BW("Citroën", "C5 AirCross", "Citroen C5 AirCross MAX PHEV", null, "Laddhybrid", 4199, 1000, "J Bil Linköping", "Linköping", "ostergotlands-lan/citroen-c5-aircross-max-phev-195hk-aut-privatleasing-2026-suv-285610", "3 jul", 10000, "SUV", null, null, null),
      BW("Citroën", "C5 AirCross", "Citroen C5 AirCross MAX PHEV", null, "Laddhybrid", 4199, 1000, "J BIL Täby", "Täby", "stockholms-lan/citroen-c5-aircross-max-phev-195hk-aut-privatleasing-2026-suv-270684", "26 jun", 10000, "SUV", null, null, null),
      BW("Citroën", "C5 AirCross", "Citroen C5 AirCross MAX PHEV", null, "Laddhybrid", 4199, 1000, "J Bil Sätra", "Skärholmen", "stockholms-lan/citroen-c5-aircross-max-phev-195hk-aut-privatleasing-2026-suv-269041", "26 jun", 10000, "SUV", null, null, null),
      BW("Citroën", "C5 AirCross", "Citroen C5 AirCross MAX PHEV", null, "Laddhybrid", 4199, 1000, "J BIL Vällingby", "Vällingby", "stockholms-lan/citroen-c5-aircross-max-phev-195hk-aut-privatleasing-2026-suv-254679", "26 jun", 10000, "SUV", null, null, null),
      BW("Citroën", "C5 AirCross", "Citroen C5 AirCross MAX PHEV", null, "Laddhybrid", 4199, 1000, "J BIL Tagene", "Hisings Kärra", "vastra-gotalands-lan/citroen-c5-aircross-max-phev-195hk-aut-privatleasing-2026-suv-252228", "26 jun", 10000, "SUV", null, null, null),
      BW("Citroën", "C5 AirCross", "Citroen C5 AirCross MAX PHEV", null, "Laddhybrid", 4199, 1000, "J BIL Väsby", "Upplands Väsby", "stockholms-lan/citroen-c5-aircross-max-phev-195hk-aut-privatleasing-2026-suv-250157", "26 jun", 10000, "SUV", null, null, null),
      BW("Citroën", "C5 AirCross", "Citroen C5 AirCross MAX PHEV", null, "Laddhybrid", 4199, 1000, "J BIL Haninge", "Handen", "stockholms-lan/citroen-c5-aircross-max-phev-195hk-aut-privatleasing-2026-suv-249107", "26 jun", 10000, "SUV", null, null, null),
      BW("Citroën", "C5 AirCross", "Citroen C5 AirCross MAX PHEV", null, "Laddhybrid", 4199, 1000, "J BIL Frölunda", "Västra Frölunda", "vastra-gotalands-lan/citroen-c5-aircross-max-phev-195hk-aut-privatleasing-2026-suv-245439", "26 jun", 10000, "SUV", null, null, null),
      BW("Citroën", "C5 AirCross", "Citroen C5 AirCross MAX Plug-in", null, "Laddhybrid", 4799, 1500, "Deluxe Bil AB", "Varberg", "hallands-lan/citroen-c5-aircross-max-plug-in-hybrid-195hk-privatleasing-4799-kr-man-2026-suv-270263", "26 jun", 0, "SUV", null, null, {"v": "t", "vp": 535}),
      BW("Citroën", "C5 AirCross", "Citroen C5 AirCross MAX Elektrisk", null, "El", 5499, 1500, "Deluxe Bil AB", "Varberg", "hallands-lan/citroen-c5-aircross-max-elektrisk-73-kwh-520km-privatleasing-5499-kr-man-2026-suv-270265", "26 jun", 0, "SUV", null, null, {"v": "t", "vp": 535, "r": 520}),
      BW("Citroën", "e-C3", "Citroen e-C3 MAX 44 kWh", null, "El", 3399, 0, "J Bil Linköping", "Linköping", "ostergotlands-lan/citroen-e-c3-max-44-kwh-privatleasing-2026-halvkombi-285616", "3 jul", 0, "Halvkombi/sedan", null, null, {"r": 320}),
      BW("Citroën", "e-C3", "Citroen e-C3 MAX 44 kWh", null, "El", 3199, 1000, "J BIL Ängelholm", "Ängelholm", "skane-lan/citroen-e-c3-max-44-kwh-privatleasing-2026-halvkombi-377022", "14 sep", 10000, "Halvkombi/sedan", null, null, {"r": 320}),
      BW("Citroën", "e-C3", "Citroen e-C3 MAX 44 kWh", null, "El", 3199, 1000, "J BIL Jönköping", "Jönköping", "jonkopings-lan/citroen-e-c3-max-44-kwh-privatleasing-2026-halvkombi-376878", "14 sep", 10000, "Halvkombi/sedan", null, null, {"r": 320}),
      BW("Citroën", "e-C3", "Citroen e-C3 MAX 44 kWh", null, "El", 3199, 1000, "J BIL Falkenberg", "Falkenberg", "hallands-lan/citroen-e-c3-max-44-kwh-privatleasing-2026-halvkombi-376422", "14 sep", 10000, "Halvkombi/sedan", null, null, {"r": 320}),
      BW("Citroën", "e-C3", "Citroen e-C3 MAX 44 kWh", null, "El", 3199, 1000, "J BIL Täby", "Täby", "stockholms-lan/citroen-e-c3-max-44-kwh-privatleasing-2026-halvkombi-270989", "26 jun", 10000, "Halvkombi/sedan", null, null, {"r": 320}),
      BW("Citroën", "e-C3", "Citroen e-C3 MAX 44 kWh", null, "El", 3199, 1000, "J Bil Sätra", "Skärholmen", "stockholms-lan/citroen-e-c3-max-44-kwh-privatleasing-2026-halvkombi-269044", "26 jun", 10000, "Halvkombi/sedan", null, null, {"r": 320}),
      BW("Citroën", "e-C3", "Citroen e-C3 MAX 44 kWh", null, "El", 3199, 1000, "J BIL Vällingby", "Vällingby", "stockholms-lan/citroen-e-c3-max-44-kwh-privatleasing-2026-halvkombi-254681", "26 jun", 10000, "Halvkombi/sedan", null, null, {"r": 320}),
      BW("Citroën", "e-C3", "Citroen e-C3 MAX 44 kWh", null, "El", 3199, 1000, "J BIL Tagene", "Hisings Kärra", "vastra-gotalands-lan/citroen-e-c3-max-44-kwh-privatleasing-2026-halvkombi-252232", "26 jun", 10000, "Halvkombi/sedan", null, null, {"r": 320}),
      BW("Citroën", "e-C3", "Citroen e-C3 MAX 44 kWh", null, "El", 3199, 1000, "J BIL Väsby", "Upplands Väsby", "stockholms-lan/citroen-e-c3-max-44-kwh-privatleasing-2026-halvkombi-250244", "26 jun", 10000, "Halvkombi/sedan", null, null, {"r": 320}),
      BW("Citroën", "e-C3", "Citroen e-C3 MAX 44 kWh", null, "El", 3199, 1000, "J BIL Haninge", "Handen", "stockholms-lan/citroen-e-c3-max-44-kwh-privatleasing-2026-halvkombi-249101", "26 jun", 10000, "Halvkombi/sedan", null, null, {"r": 320}),
      BW("Citroën", "e-C3", "Citroen e-C3 MAX 44 kWh", null, "El", 3199, 1000, "J BIL Frölunda", "Västra Frölunda", "vastra-gotalands-lan/citroen-e-c3-max-44-kwh-privatleasing-2026-halvkombi-245463", "26 jun", 10000, "Halvkombi/sedan", null, null, {"r": 320}),
      BW("Citroën", "e-C3 Aircross", "Citroen e-C3 Aircross MAX", null, "El", 3099, 1000, "J BIL Ängelholm", "Ängelholm", "skane-lan/citroen-e-c3-aircross-max-privatleasing-2026-suv-377019", "14 sep", 10000, "SUV", null, null, {"r": 300}),
      BW("Citroën", "e-C3 Aircross", "Citroen e-C3 Aircross MAX", null, "El", 3099, 1000, "J BIL Jönköping", "Jönköping", "jonkopings-lan/citroen-e-c3-aircross-max-privatleasing-2026-suv-376876", "14 sep", 10000, "SUV", null, null, {"r": 300}),
      BW("Citroën", "e-C3 Aircross", "Citroen e-C3 Aircross MAX", null, "El", 3099, 1000, "J BIL Falkenberg", "Falkenberg", "hallands-lan/citroen-e-c3-aircross-max-privatleasing-2026-suv-376419", "14 sep", 10000, "SUV", null, null, {"r": 300}),
      BW("Citroën", "e-C3 Aircross", "Citroen e-C3 Aircross MAX", null, "El", 3099, 1000, "J Bil Linköping", "Linköping", "ostergotlands-lan/citroen-e-c3-aircross-max-privatleasing-2026-suv-285613", "3 jul", 10000, "SUV", null, null, {"r": 300}),
      BW("Citroën", "e-C3 Aircross", "Citroen e-C3 Aircross MAX", null, "El", 3099, 1000, "J BIL Täby", "Täby", "stockholms-lan/citroen-e-c3-aircross-max-privatleasing-2026-suv-270717", "26 jun", 10000, "SUV", null, null, {"r": 300}),
      BW("Citroën", "e-C3 Aircross", "Citroen e-C3 Aircross MAX", null, "El", 3099, 1000, "J Bil Sätra", "Skärholmen", "stockholms-lan/citroen-e-c3-aircross-max-privatleasing-2026-suv-268960", "26 jun", 10000, "SUV", null, null, {"r": 300}),
      BW("Citroën", "e-C3 Aircross", "Citroen e-C3 Aircross MAX", null, "El", 3099, 1000, "J BIL Vällingby", "Vällingby", "stockholms-lan/citroen-e-c3-aircross-max-privatleasing-2026-suv-254524", "26 jun", 10000, "SUV", null, null, {"r": 300}),
      BW("Citroën", "e-C3 Aircross", "Citroen e-C3 Aircross MAX", null, "El", 3099, 1000, "J BIL Tagene", "Hisings Kärra", "vastra-gotalands-lan/citroen-e-c3-aircross-max-privatleasing-2026-suv-252162", "26 jun", 10000, "SUV", null, null, {"r": 300}),
      BW("Citroën", "e-C3 Aircross", "Citroen e-C3 Aircross MAX", null, "El", 3099, 1000, "J BIL Väsby", "Upplands Väsby", "stockholms-lan/citroen-e-c3-aircross-max-privatleasing-2026-suv-250142", "26 jun", 10000, "SUV", null, null, {"r": 300}),
      BW("Citroën", "e-C3 Aircross", "Citroen e-C3 Aircross MAX", null, "El", 3099, 1000, "J BIL Haninge", "Handen", "stockholms-lan/citroen-e-c3-aircross-max-privatleasing-2026-suv-249099", "26 jun", 10000, "SUV", null, null, {"r": 300}),
      BW("Citroën", "e-C3 Aircross", "Citroen e-C3 Aircross MAX", null, "El", 3099, 1000, "J BIL Frölunda", "Västra Frölunda", "vastra-gotalands-lan/citroen-e-c3-aircross-max-privatleasing-2026-suv-245453", "26 jun", 10000, "SUV", null, null, {"r": 300}),
      BW("Citroën", "e-C3 Aircross", "Citroen e-C3 Aircross MAX 44 kWh", null, "El", 3399, 1500, "Deluxe Bil AB", "Varberg", "hallands-lan/citroen-e-c3-aircross-max-44-kwh-300-km-privatleasing-3399-kr-man-2026-suv-270196", "26 jun", 0, "SUV", null, null, {"v": "t", "vp": 330, "r": 300}),
      BW("Citroën", "e-C3 Aircross", "Citroen e-C3 Aircross MAX Long Range", null, "El", 3399, 1000, "J BIL Ängelholm", "Ängelholm", "skane-lan/citroen-e-c3-aircross-max-long-range-privatleasing-2026-suv-377012", "14 sep", 10000, "SUV", null, null, {"r": 400}),
      BW("Citroën", "e-C3 Aircross", "Citroen e-C3 Aircross MAX Long Range", null, "El", 3399, 1000, "J BIL Jönköping", "Jönköping", "jonkopings-lan/citroen-e-c3-aircross-max-long-range-privatleasing-2026-suv-376870", "14 sep", 10000, "SUV", null, null, {"r": 400}),
      BW("Citroën", "e-C3 Aircross", "Citroen e-C3 Aircross MAX Long Range", null, "El", 3399, 1000, "J BIL Falkenberg", "Falkenberg", "hallands-lan/citroen-e-c3-aircross-max-long-range-privatleasing-2026-suv-376418", "14 sep", 10000, "SUV", null, null, {"r": 400}),
      BW("Citroën", "e-C3 Aircross", "Citroen e-C3 Aircross MAX Long Range", null, "El", 3399, 1000, "J Bil Linköping", "Linköping", "ostergotlands-lan/citroen-e-c3-aircross-max-long-range-privatleasing-2026-suv-285612", "3 jul", 10000, "SUV", null, null, {"r": 400}),
      BW("Citroën", "e-C3 Aircross", "Citroen e-C3 Aircross MAX Long Range", null, "El", 3399, 1000, "J BIL Täby", "Täby", "stockholms-lan/citroen-e-c3-aircross-max-long-range-privatleasing-2026-suv-270704", "26 jun", 10000, "SUV", null, null, {"r": 400}),
      BW("Citroën", "e-C3 Aircross", "Citroen e-C3 Aircross MAX Long Range", null, "El", 3399, 1000, "J Bil Sätra", "Skärholmen", "stockholms-lan/citroen-e-c3-aircross-max-long-range-privatleasing-2026-suv-268959", "26 jun", 10000, "SUV", null, null, {"r": 400}),
      BW("Citroën", "e-C3 Aircross", "Citroen e-C3 Aircross MAX Long Range", null, "El", 3399, 1000, "J BIL Vällingby", "Vällingby", "stockholms-lan/citroen-e-c3-aircross-max-long-range-privatleasing-2026-suv-254529", "26 jun", 10000, "SUV", null, null, {"r": 400}),
      BW("Citroën", "e-C3 Aircross", "Citroen e-C3 Aircross MAX Long Range", null, "El", 3399, 1000, "J BIL Tagene", "Hisings Kärra", "vastra-gotalands-lan/citroen-e-c3-aircross-max-long-range-privatleasing-2026-suv-252164", "26 jun", 10000, "SUV", null, null, {"r": 400}),
      BW("Citroën", "e-C3 Aircross", "Citroen e-C3 Aircross MAX Long Range", null, "El", 3399, 1000, "J BIL Väsby", "Upplands Väsby", "stockholms-lan/citroen-e-c3-aircross-max-long-range-privatleasing-2026-suv-250143", "26 jun", 10000, "SUV", null, null, {"r": 400}),
      BW("Citroën", "e-C3 Aircross", "Citroen e-C3 Aircross MAX Long Range", null, "El", 3399, 1000, "J BIL Haninge", "Handen", "stockholms-lan/citroen-e-c3-aircross-max-long-range-privatleasing-2026-suv-249104", "26 jun", 10000, "SUV", null, null, {"r": 400}),
      BW("Citroën", "e-C3 Aircross", "Citroen e-C3 Aircross MAX Long Range", null, "El", 3399, 1000, "J BIL Frölunda", "Västra Frölunda", "vastra-gotalands-lan/citroen-e-c3-aircross-max-long-range-privatleasing-2026-suv-245452", "26 jun", 10000, "SUV", null, null, {"r": 400}),
      BW("Citroën", "e-C3 Aircross", "Citroen e-C3 Aircross MAX Long Range", null, "El", 3699, 1000, "Dala Bilgalleri AB", "Borlänge", "dalarnas-lan/citroen-e-c3-aircross-max-long-range-400km-privatleasing-2025-suv-330779", "13 aug", 0, "SUV", null, null, {"v": "t"}),
      BW("Citroën", "e-C3 Aircross", "Citroen e-C3 Aircross MAX 54 kWh", null, "El", 3699, 1500, "Deluxe Bil AB", "Varberg", "hallands-lan/citroen-e-c3-aircross-max-54-kwh-400-km-privatleasing-3699-kr-man-2026-suv-270264", "26 jun", 0, "SUV", null, null, {"v": "t", "vp": 330, "r": 400}),
      BW("Cupra", "Born", "Born 58kWh 190hk", "born", "El", 3595, 1000, "Atteviks Bil AB - Växjö", "Växjö", "kronobergs-lan/cupra-born-58kwh-190hk-privatleasing-nya-sommar-kampanj-2027-halvkombi-305701", "22 jul", 20000, "Halvkombi/sedan", null, null, null),
      BW("Cupra", "Born", "Born 58 kWh 190 hk", "born", "El", 4095, 1000, "CUPRA Haninge Bilia", "Österhaninge", "stockholms-lan/cupra-born-58-kwh-190-hk-2027-edition-privatleasing-2027-halvkombi-481957", "25 nov", 4395, "Halvkombi/sedan", null, {"m": {"1500": 395, "2000": 545}, "o": null}, null),
      BW("Cupra", "Born", "Born 58kWh 190hk", "born", "El", 4145, 1000, "Atteviks Bil AB - Växjö", "Växjö", "kronobergs-lan/cupra-born-58kwh-190hk-privatleasing-nya-2027-halvkombi-503040", "14 dec", 15000, "Halvkombi/sedan", null, null, null),
      BW("Cupra", "Born", "Born 58kWh 190hk", "born", "El", 4295, 1000, "Atteviks Bil AB - Växjö", "Växjö", "kronobergs-lan/cupra-born-58kwh-190hk-privatleasing-nya-2027-kombi-504432", "15 dec", 15000, "Kombi", null, null, null),
      BW("Cupra", "Born", "Born 58 kWh 190hk", "born", "El", 4646, 0, "Din Bil / CUPRA Falun", "Falun", "dalarnas-lan/cupra-born-58-kwh-190hk-privatleasing-2027-halvkombi-238183", "24 jun", 10000, "Halvkombi/sedan", null, null, {"r": 480}),
      BW("Cupra", "Formentor", "Formentor", "formentor", "Bensin", 2895, 0, "Motor Halland", "Halmstad", "hallands-lan/cupra-formentor-privatleasing-kampanj-2027-suv-504506", "15 dec", 0, "SUV", null, null, null),
      BW("Cupra", "Formentor", "Formentor eTSI 150hk", "formentor", "Bensin", 2745, 1000, "Atteviks Bil AB - Växjö", "Växjö", "kronobergs-lan/cupra-formentor-etsi-150hk-dsg-privatleasing-lagerbilar-2026-suv-503033", "14 dec", 15000, "SUV", null, null, null),
      BW("Cupra", "Formentor", "Formentor eTSI 150hk", "formentor", "Bensin", 2845, 1000, "Atteviks Bil AB - Jönköping", "Jönköping", "jonkopings-lan/cupra-formentor-etsi-150hk-dsg-tribe-edition-privatleasing-2026-suv-411819", "8 okt", 15000, "SUV", null, null, null),
      BW("Cupra", "Formentor", "Formentor 1.5 eTSI", "formentor", "Bensin", 3295, 1000, "Aftén Bil CUPRA Nybil Upplands Väsby", "Upplands Väsby", "stockholms-lan/cupra-formentor-1-5-etsi-150hk-dsg-privatleasing-0kr-insats-lagerbil-2027-suv-480024", "24 nov", 0, "SUV", null, null, null),
      BW("Cupra", "Formentor", "Formentor 150 eTSI", "formentor", "Bensin", 3095, 1000, "Frontbilar AB", "Hisings Kärra", "vastra-gotalands-lan/cupra-formentor-150-etsi-dsg-7-privatleasing-3-095-man-2027-suv-472273", "17 nov", 10000, "SUV", null, {"m": {"1500": 230, "2000": 650}, "o": null}, {"t": "2026-12-31"}),
      BW("Cupra", "Formentor", "Formentor 1.5 eTSI", "formentor", "Bensin", 3395, 1000, "CUPRA Haninge Bilia", "Österhaninge", "stockholms-lan/cupra-formentor-1-5-etsi-150hk-edge-paket-privatleasing-lagerbil-2027-suv-498466", "9 dec", 0, "SUV", null, null, null),
      BW("Cupra", "Formentor", "Formentor eTSI150hk", "formentor", "Bensin", 3649, 1000, "CUPRA Haninge Bilia", "Österhaninge", "stockholms-lan/cupra-formentor-etsi150hk-privatleasing-inkl-edgepaket-2027-suv-414251", "10 okt", 0, "SUV", null, null, null),
      BW("Cupra", "Formentor", "Formentor eTSI 150hk", "formentor", "Bensin", 3795, 1000, "CUPRA Haninge Bilia", "Österhaninge", "stockholms-lan/cupra-formentor-etsi-150hk-b-w-privatleasing-2026-suv-428774", "14 okt", 0, "SUV", null, null, null),
      BW("Cupra", "Formentor", "Formentor e-HYBRID 204hk", "formentor", "Laddhybrid", 4849, 1000, "CUPRA Haninge Bilia", "Österhaninge", "stockholms-lan/cupra-formentor-e-hybrid-204hk-ultimate-edt-inkl-edge-drag-privatleasing-2027-suv-480137", "24 nov", 0, "SUV", null, null, null),
      BW("Cupra", "Leon", "Leon 1.5 E-HYBRID", "leon", "Laddhybrid", 4215, 1000, "CUPRA Haninge Bilia", "Österhaninge", "stockholms-lan/cupra-leon-1-5-e-hybrid-204-dsg-privatleasing-2027-suv-481952", "25 nov", 0, "SUV", null, null, null),
      BW("Cupra", "Leon", "Leon", "leon", "Laddhybrid", 3995, 1000, "Din Bil / CUPRA Malmö", "Malmö", "skane-lan/cupra-leon-privatleasing-sp-204hk-e-hybrid-inkl-ultimate-edition-2026-suv-354035", "27 aug", 10000, "SUV", null, null, null),
      BW("Cupra", "Leon", "Leon SP 1.5", "leon", "Laddhybrid", 4295, 1000, "Aftén Bil CUPRA Nybil Upplands Väsby", "Upplands Väsby", "stockholms-lan/cupra-leon-sp-1-5-plug-in-12-mil-pa-el-privatleasing-utan-insats-2026-suv-266926", "26 jun", 0, "SUV", null, null, null),
      BW("Cupra", "Leon Sportstourer", "Leon Sportstourer 150hk", "cupraleon", "Bensin", 3649, 1000, "CUPRA Haninge Bilia", "Österhaninge", "stockholms-lan/cupra-leon-sportstourer-150hk-privatleasing-2027-suv-481954", "25 nov", 0, "SUV", null, {"m": {"1500": 446, "2000": 629}, "o": null}, null),
      BW("Cupra", "Leon Sportstourer", "Leon Sportstourer eTSI", "cupraleon", "Bensin", 3815, 1000, "Atteviks Bil AB - Växjö", "Växjö", "kronobergs-lan/cupra-leon-sportstourer-etsi-150hk-drag-backkamera-privatleasing-2026-suv-503037", "14 dec", 15000, "SUV", null, null, null),
      BW("Cupra", "Leon Sportstourer", "Leon Sportstourer 1.5", "cupraleon", "Bensin", 4495, 1000, "CUPRA Haninge Bilia", "Österhaninge", "stockholms-lan/cupra-leon-sportstourer-1-5-150-hk-privatleasing-tribe-edt-2027-suv-296142", "13 jul", 0, "SUV", null, null, null),
      BW("Cupra", "Leon Sportstourer", "Leon Sportstourer VZ", "cupraleon", "Hybrid", 4595, 1000, "CUPRA Haninge Bilia", "Österhaninge", "stockholms-lan/cupra-leon-sportstourer-vz-e-hybrid-272hk-privatleasing-2027-suv-480138", "24 nov", 0, "SUV", null, null, null),
      BW("Cupra", "Raval", "Raval Plus 37 kWh", "raval", "El", 3045, 1000, "Atteviks Bil AB - Växjö", "Växjö", "kronobergs-lan/cupra-raval-plus-37-kwh-135hk-privatleasing-2027-halvkombi-503035", "14 dec", 15000, "Halvkombi/sedan", null, null, null),
      BW("Cupra", "Raval", "Raval Plus 37 kWh", "raval", "El", 3295, 1000, "Frontbilar AB", "Hisings Kärra", "vastra-gotalands-lan/cupra-raval-plus-37-kwh-135-hk-privatleasing-2027-halvkombi-297686", "14 jul", 10000, "Halvkombi/sedan", null, {"m": {"1500": 175, "2000": 340}, "o": null}, null),
      BW("Cupra", "Raval", "Raval Endurance 52 kWh", "raval", "El", 3345, 1000, "Atteviks Bil AB - Växjö", "Växjö", "kronobergs-lan/cupra-raval-endurance-52-kwh-210hk-privatleasing-2027-halvkombi-503034", "14 dec", 15000, "Halvkombi/sedan", null, null, null),
      BW("Cupra", "Raval", "Raval Endurance 52kWh", "raval", "El", 3935, 1000, "Aftén Bil CUPRA Nybil Upplands Väsby", "Upplands Väsby", "stockholms-lan/cupra-raval-endurance-52kwh-211hk-privatleasing-ink-edgepaket-2027-halvkombi-502657", "14 dec", 0, "Halvkombi/sedan", null, null, null),
      BW("Cupra", "Raval", "Raval Endurance 52kWh", "raval", "El", 4105, 1000, "Aftén Bil CUPRA Nybil Upplands Väsby", "Upplands Väsby", "stockholms-lan/cupra-raval-endurance-52kwh-211hk-privatleasing-ink-edge-plus-metallic-2027-halvkombi-502658", "14 dec", 0, "Halvkombi/sedan", null, null, null),
      BW("Cupra", "Raval", "Raval VZ 52kWh", "raval", "El", 4495, 1000, "Frontbilar AB", "Hisings Kärra", "vastra-gotalands-lan/cupra-raval-vz-52kwh-225hk-privatleasing-2027-halvkombi-412259", "8 okt", 10000, "Halvkombi/sedan", null, {"m": {"1500": 215, "2000": 420}, "o": null}, null),
      BW("Cupra", "Tavascan", "Tavascan Drive 77 kWh", "tavascan", "El", 4215, 1000, "Atteviks Bil AB - Växjö", "Växjö", "kronobergs-lan/cupra-tavascan-drive-77-kwh-286hk-privatleasing-kampanj-2025-suv-373540", "10 sep", 20000, "SUV", null, null, null),
      BW("Cupra", "Tavascan", "Tavascan 2WD 77 kWh", "tavascan", "El", 4990, 1000, "CUPRA Haninge Bilia", "Österhaninge", "stockholms-lan/cupra-tavascan-2wd-77-kwh-286hk-drive-privatleasing-2026-suv-481951", "25 nov", 0, "SUV", null, null, {"r": 550}),
      BW("Cupra", "Terramar", "Terramar eTSI 150hk", "terramar", "Bensin", 3345, 1000, "Atteviks Bil AB - Växjö", "Växjö", "kronobergs-lan/cupra-terramar-etsi-150hk-dsg-tribe-edition-privatleasing-2027-suv-504430", "15 dec", 15000, "SUV", null, null, null),
      BW("Cupra", "Terramar", "Terramar Ultimate Edition", "terramar", "Hybrid", 4895, 1000, "CUPRA Haninge Bilia", "Österhaninge", "stockholms-lan/cupra-terramar-ultimate-edition-svart-dragkrok-privatleasing-2026-suv-480135", "24 nov", 0, "SUV", null, null, null),
      BW("DFSK", "500", "500 114hk Automat", null, "Bensin", 3299, 0, "Dahlbacka Bil AB", "Saltsjö-Boo", "stockholms-lan/dfsk-500-114hk-automat-6-ars-garanti-privatleasing-2025-suv-268677", "26 jun", 0, "SUV", null, null, null),
      BW("DFSK", "E5", "E5 Plug-in Hybrid", null, "Laddhybrid", 6490, 0, "Dahlbacka Bil AB", "Saltsjö-Boo", "stockholms-lan/dfsk-e5-plug-in-hybrid-283hk-87km-wltp-privatleasing-2025-suv-268685", "26 jun", 0, "SUV", null, null, {"r": 150}),
      BW("DS", "7", "7 Pallas BHDi", null, "Diesel", 2799, 0, "Bråviken Bil AB", "Norrköping", "ostergotlands-lan/ds-7-pallas-bhdi-130-aut-privatleasing-fr-2799-2026-suv-510479", "19 dec", 0, "SUV", null, null, null),
      BW("DS", "7", "7 130hk Auto", null, "Diesel", 2799, 1000, "Uppsala Bilgalleri AB", "Uppsala", "uppsala-lan/ds-7-130hk-auto-pallas-premiumbil-privatleasing-36-manad-2026-suv-328466", "13 aug", 0, "SUV", null, null, {"a": "f"}),
      BW("DS", "7 Crossback", "7 Crossback Pallas 130hk", null, "Diesel", 2799, 1000, "J BIL Täby", "Täby", "stockholms-lan/ds-7-crossback-pallas-130hk-aut-privatleasing-2026-suv-270802", "26 jun", 0, "SUV", null, null, null),
      BW("DS", "7 Crossback", "7 Crossback Pallas 130hk", null, "Diesel", 2799, 1000, "J Bil Sätra", "Skärholmen", "stockholms-lan/ds-7-crossback-pallas-130hk-aut-privatleasing-2026-suv-268988", "26 jun", 0, "SUV", null, null, null),
      BW("DS", "7 Crossback", "7 Crossback Pallas 130hk", null, "Diesel", 2799, 1000, "J BIL Vällingby", "Vällingby", "stockholms-lan/ds-7-crossback-pallas-130hk-aut-privatleasing-2026-suv-254590", "26 jun", 0, "SUV", null, null, null),
      BW("DS", "7 Crossback", "7 Crossback Pallas 130hk", null, "Diesel", 2799, 1000, "J BIL Tagene", "Hisings Kärra", "vastra-gotalands-lan/ds-7-crossback-pallas-130hk-aut-privatleasing-2026-suv-252171", "26 jun", 0, "SUV", null, null, null),
      BW("DS", "7 Crossback", "7 Crossback Pallas 130hk", null, "Diesel", 2799, 1000, "J BIL Väsby", "Upplands Väsby", "stockholms-lan/ds-7-crossback-pallas-130hk-aut-privatleasing-2026-suv-250186", "26 jun", 0, "SUV", null, null, null),
      BW("DS", "7 Crossback", "7 Crossback Pallas 130hk", null, "Diesel", 2799, 1000, "J BIL Haninge", "Handen", "stockholms-lan/ds-7-crossback-pallas-130hk-aut-privatleasing-2026-suv-249139", "26 jun", 0, "SUV", null, null, null),
      BW("DS", "7 Crossback", "7 Crossback Pallas 130hk", null, "Diesel", 2799, 1000, "J BIL Frölunda", "Västra Frölunda", "vastra-gotalands-lan/ds-7-crossback-pallas-130hk-aut-privatleasing-2026-suv-245579", "26 jun", 0, "SUV", null, null, null),
      BW("Dacia", "Duster", "Duster 4x4 hybrid", null, "Hybrid", 3390, 0, "Finnvedens Bil Örebro", "Örebro", "orebro-lan/dacia-duster-4x4-hybrid-150-expression-privatleasing-2026-suv-470867", "16 nov", 0, "SUV", null, null, null),
      BW("Dacia", "Duster", "Duster 4x4 hybrid", null, "Hybrid", 3390, 0, "Finnvedens Bil Norrköping", "Norrköping", "ostergotlands-lan/dacia-duster-4x4-hybrid-150-expression-privatleasing-2026-suv-467063", "12 nov", 0, "SUV", null, null, null),
      BW("Dacia", "Duster", "Duster 155 EXPRESSION", null, "Hybrid", 3390, 0, "Hedin Automotive Akalla", "Kista", "stockholms-lan/dacia-duster-155-expression-3390-man-privatleasing-2026-suv-408151", "6 okt", 0, "SUV", null, null, null),
      BW("Dacia", "Duster", "Duster EXPRESSION HYBRID", null, "Hybrid", 3390, 0, "Hedin Automotive Borås", "Borås", "vastra-gotalands-lan/dacia-duster-expression-hybrid-150-4x4-privatleasing-fr-3390-kr-ma-2026-suv-395265", "25 sep", 0, "SUV", null, null, null),
      BW("Dacia", "Duster", "Duster Expression HYBRID", null, "Hybrid", 3390, 0, "Hedin Automotive Alingsås", "Alingsås", "vastra-gotalands-lan/dacia-duster-expression-hybrid-150-4x4-privatleasing-fr-3390kr-man-2026-suv-288024", "6 jul", 0, "SUV", null, null, null),
      BW("Dacia", "Duster", "Duster 4x4 hybrid", null, "Hybrid", 3590, 0, "Finnvedens Bil Örebro", "Örebro", "orebro-lan/dacia-duster-4x4-hybrid-150-extreme-privatleasing-2026-suv-469692", "16 nov", 0, "SUV", null, null, null),
      BW("Dacia", "Duster", "Duster 4x4 hybrid", null, "Hybrid", 3590, 0, "Finnvedens Bil Norrköping", "Norrköping", "ostergotlands-lan/dacia-duster-4x4-hybrid-150-extreme-privatleasing-2026-suv-467061", "12 nov", 0, "SUV", null, null, null),
      BW("Dacia", "Duster", "Duster EXTREME HYBRID", null, "Hybrid", 3590, 0, "Hedin Automotive Västerås Bilvaruhuset", "Västerås", "vastmanlands-lan/dacia-duster-extreme-hybrid-150-4x4-privatleasing-fr-3590-man-2026-suv-365936", "5 sep", 0, "SUV", null, null, null),
      BW("Dacia", "Sandero", "Sandero essential TCe", "sandero", "Bensin", 1990, 0, "Finnvedens Bil Värnamo Kapellgatan", "Värnamo", "jonkopings-lan/dacia-sandero-essential-tce-100-privatleasing-1-990-kr-man-2026-halvkombi-366497", "7 sep", 0, "Halvkombi/sedan", null, null, null),
      BW("Dacia", "Sandero", "Sandero Stepway III", "sandero", "Bensin", 2190, 0, "Finnvedens Bil Värnamo Kapellgatan", "Värnamo", "jonkopings-lan/dacia-sandero-stepway-iii-tce-110-stepway-extreme-privatleasing-2027-kombi-366437", "7 sep", 0, "Kombi", null, null, null),
      BW("Dacia", "Sandero", "Sandero Stepway EXTREME", "sandero", "Bensin", 2190, 0, "Hedin Automotive Borås", "Borås", "vastra-gotalands-lan/dacia-sandero-stepway-extreme-tce-110-privatleasing-fr-2190-kr-man-2026-kombi-243093", "26 jun", 0, "Kombi", null, null, null),
      BW("Dacia", "Sandero", "Sandero III TCe", "sandero", "Bensin", 2290, 1000, "Finnvedens Bil Örebro", "Örebro", "orebro-lan/dacia-sandero-iii-tce-110-stepway-extreme-privatleasing-2026-suv-470865", "16 nov", 0, "SUV", null, null, null),
      BW("Dacia", "Sandero", "Sandero III TCe", "sandero", "Bensin", 2290, 0, "Finnvedens Bil Norrköping", "Norrköping", "ostergotlands-lan/dacia-sandero-iii-tce-110-stepway-extreme-privatleasing-2026-halvkombi-467062", "12 nov", 0, "Halvkombi/sedan", null, null, null),
      BW("Dacia", "Sandero", "Sandero Expression Hybrid", "sandero", "Hybrid", 2790, 0, "Hedin Automotive Ängelholm", "Ängelholm", "skane-lan/dacia-sandero-expression-hybrid-155-privatleasing-fr-2790-kr-man-2027-halvkombi-428763", "14 okt", 0, "Halvkombi/sedan", null, null, null),
      BW("Dacia", "Sandero", "Sandero III hybrid", "sandero", "Hybrid", 2990, 1000, "Finnvedens Bil Örebro", "Örebro", "orebro-lan/dacia-sandero-iii-hybrid-155-stepway-extreme-privatleasing-2026-halvkombi-501573", "11 dec", 0, "Halvkombi/sedan", null, null, null),
      BW("Dacia", "Sandero", "Sandero Extreme HYBRID", "sandero", "Hybrid", 2990, 0, "Hedin Automotive Ängelholm", "Ängelholm", "skane-lan/dacia-sandero-extreme-hybrid-155-privatleasing-2990-kr-man-2027-suv-425196", "12 okt", 0, "SUV", null, null, null),
      BW("Ford", "Capri", "Capri RWD LR", null, "El", 4995, 1000, "Hedin Automotive Lund", "Lund", "skane-lan/ford-capri-rwd-lr-business-edition-privatleasing-fr-4995-2025-sportkupe-425953", "13 okt", 0, "Halvkombi/sedan", null, null, {"r": 627}),
      BW("Ford", "Capri", "Capri Premium RWD", null, "El", 5995, 0, "Hedin Automotive Ford Haninge", "Österhaninge", "stockholms-lan/ford-capri-premium-rwd-long-range-privatleasing-fran-5995kr-man-2027-sportkupe-379272", "15 sep", 0, "Halvkombi/sedan", null, null, {"r": 598}),
      BW("Ford", "Capri", "Capri Premium AWD", null, "El", 6195, 0, "Hedin Automotive Ford Haninge", "Österhaninge", "stockholms-lan/ford-capri-premium-awd-long-range-privatleasing-fran-6195kr-man-2027-sportkupe-381766", "16 sep", 0, "Halvkombi/sedan", null, null, {"r": 598}),
      BW("Ford", "Capri", "Capri Premium AWD", null, "El", 6195, 0, "Hedin Automotive Ford Nacka", "Nacka Strand", "stockholms-lan/ford-capri-premium-awd-long-range-privatleasing-fran-6195-2026-sportkupe-378974", "15 sep", 0, "Halvkombi/sedan", null, null, null),
      BW("Ford", "Explorer", "Explorer Nordic Edition", null, "El", 4995, 0, "Hedin Automotive Ford Bromma", "Bromma", "stockholms-lan/ford-explorer-nordic-edition-privatleasing-4995-2026-suv-493291", "4 dec", 0, "SUV", null, null, null),
      BW("Ford", "Explorer", "Explorer", null, "El", 4995, 0, "Hedin Automotive Ford Bromma", "Bromma", "stockholms-lan/ford-explorer-kampanj-privatleasing-4995kr-2027-suv-489818", "2 dec", 0, "SUV", null, null, null),
      BW("Ford", "Explorer", "Explorer Nordic Edition", null, "El", 4995, 0, "Hedin Automotive Ford Haninge", "Österhaninge", "stockholms-lan/ford-explorer-nordic-edition-long-range-rwd-privatleasing-fran-4995-k-2026-suv-489777", "2 dec", 0, "SUV", null, null, null),
      BW("Ford", "Explorer", "Explorer Nordic Edition", null, "El", 4995, 0, "Hedin Automotive Ford Nacka", "Nacka Strand", "stockholms-lan/ford-explorer-nordic-edition-long-range-rwd-privatleasing-fran-4995-k-2027-suv-489738", "2 dec", 0, "SUV", null, null, null),
      BW("Ford", "Explorer", "Explorer Premium RWD", null, "El", 5395, 0, "Hedin Automotive Eskilstuna", "Eskilstuna", "sodermanlands-lan/ford-explorer-premium-rwd-long-range-5395kr-man-privatleasing-2027-suv-464812", "11 nov", 0, "SUV", null, null, null),
      BW("Ford", "Explorer", "Explorer Premium Edition", null, "El", 5395, 0, "Hedin Automotive Ford Södertälje", "Södertälje", "stockholms-lan/ford-explorer-premium-edition-lr-rwd-286hk-privatleasing-fran-5395-2026-suv-413316", "9 okt", 0, "SUV", null, null, null),
      BW("Ford", "Explorer", "Explorer RWD Long Range", null, "El", 5395, 0, "Hedin Automotive Eskilstuna", "Eskilstuna", "sodermanlands-lan/ford-explorer-rwd-long-range-premium-edition-privatleasing-5395kr-man-2027-suv-391272", "23 sep", 0, "SUV", null, null, null),
      BW("Ford", "Explorer", "Explorer Premium", null, "El", 5595, 0, "Hedin Automotive Ford Södertälje", "Södertälje", "stockholms-lan/ford-explorer-premium-privatleasing-fran-5595-2026-suv-466063", "12 nov", 0, "SUV", null, null, null),
      BW("Ford", "Kuga", "Kuga Black Edition", null, "Hybrid", 4795, 0, "Hedin Automotive Eskilstuna", "Eskilstuna", "sodermanlands-lan/ford-kuga-black-edition-phev-243hk-4795kr-man-privatleasing-2026-suv-343597", "19 aug", 0, "SUV", null, null, null),
      BW("Ford", "Kuga", "Kuga ST-Line X", null, "Laddhybrid", 4795, 0, "Hedin Automotive Ford Karlshamn", "Karlshamn", "blekinge-lan/ford-kuga-st-line-x-black-edition-privatleasing-fr-4795-man-2026-suv-341085", "18 aug", 0, "SUV", null, null, null),
      BW("Ford", "Mustang Mach-E", "Mustang Mach-E PREMIUM LONG RANGE", null, "El", 5995, 0, "Hedin Automotive Akalla Väst", "Kista", "stockholms-lan/ford-mustang-mach-e-premium-long-range-rwd-276hk-privatleasing-5-995-kr-man-2025-suv-380796", "16 sep", 0, "SUV", null, null, {"r": 615}),
      BW("Ford", "Puma", "Puma Gen-E Premium", null, "El", 2995, 0, "Hedin Automotive Segeltorp Syd", "Segeltorp", "stockholms-lan/ford-puma-gen-e-premium-168hk-privatleasing-2995-2026-halvkombi-394950", "25 sep", 0, "Halvkombi/sedan", null, null, {"r": 376}),
      BW("Honda", "Jazz", "Jazz Elegance Hybrid", null, "Hybrid", 3715, 1000, "ER Bil AB, Nässjö", "Nässjö", "jonkopings-lan/honda-jazz-elegance-hybrid-aut-privatleasing-2025-halvkombi-420005", "10 okt", 0, "Halvkombi/sedan", null, null, {"v": "t", "vp": 275}),
      BW("Hyundai", "Bayon", "Bayon 1.0 T-GDi", "bayon", "Bensin", 2695, 0, "RA Motor AB - Uppsala Nya bilar", "Uppsala", "uppsala-lan/hyundai-bayon-1-0-t-gdi-90hk-essential-manuell-privatleasing-2027-halvkombi-336335", "14 aug", 0, "Halvkombi/sedan", null, null, null),
      BW("Hyundai", "Bayon", "Bayon 1.0 T-GDi", "bayon", "Bensin", 2995, 0, "RA Motor AB - Uppsala Nya bilar", "Uppsala", "uppsala-lan/hyundai-bayon-1-0-t-gdi-90hk-dct-essential-automat-privatleasing-2027-suv-336331", "14 aug", 0, "SUV", null, null, null),
      BW("Hyundai", "Bayon", "Bayon 1.0 T-GDi", "bayon", "Bensin", 3195, 0, "RA Motor AB - Uppsala Nya bilar", "Uppsala", "uppsala-lan/hyundai-bayon-1-0-t-gdi-90hk-dct-advanced-automat-privatleasing-2027-suv-336332", "14 aug", 0, "SUV", null, null, null),
      BW("Hyundai", "IONIQ 5", "IONIQ 5 84 kWh Essential", null, "El", 3903, 0, "RA Motor AB - Uppsala Nya bilar", "Uppsala", "uppsala-lan/hyundai-ioniq-5-84-kwh-essential-privatleasing-med-fast-hyra-2027-suv-460371", "9 nov", 0, "SUV", null, null, null),
      BW("Hyundai", "IONIQ 5", "IONIQ 5 Essential RWD", null, "El", 4495, 1000, "Hedin Automotive Ford Nacka", "Nacka Strand", "stockholms-lan/hyundai-ioniq-5-essential-rwd-228hk-84-kwh-privatleasing-fran-4495-2027-halvkombi-510003", "18 dec", 0, "Halvkombi/sedan", null, null, {"a": "f", "r": 570}),
      BW("Hyundai", "IONIQ 5", "IONIQ 5 Essential AWD", null, "El", 4495, 1000, "Hedin Automotive Ford Nacka", "Nacka Strand", "stockholms-lan/hyundai-ioniq-5-essential-awd-325-hk-84-kwh-privatleasing-fran-4495-2027-halvkombi-500244", "11 dec", 0, "Halvkombi/sedan", null, null, {"a": "f", "r": 570}),
      BW("Hyundai", "IONIQ 5", "IONIQ 5 84 kWh Essential", null, "El", 4495, 0, "RA Motor AB - Kungsängen", "Kungsängen", "stockholms-lan/hyundai-ioniq-5-84-kwh-essential-privatleasing-fast-ranta-2027-suv-452624", "3 nov", 0, "SUV", null, null, null),
      BW("Hyundai", "IONIQ 5", "IONIQ 5 84 kWh Essential", null, "El", 4495, 0, "RA Motor AB - Uppsala Nya bilar", "Uppsala", "uppsala-lan/hyundai-ioniq-5-84-kwh-essential-privatleasing-2027-suv-326966", "12 aug", 0, "SUV", null, null, null),
      BW("Hyundai", "IONIQ 5", "IONIQ 5 84 kWh AWD", null, "El", 4795, 0, "RA Motor AB - Kungsängen", "Kungsängen", "stockholms-lan/hyundai-ioniq-5-84-kwh-awd-essential-privatleasing-fast-ranta-2027-suv-452623", "3 nov", 0, "SUV", null, null, null),
      BW("Hyundai", "IONIQ 5", "IONIQ 5 RWD 84kWh", null, "El", 4795, 0, "Bendt Bil AB", "Halmstad", "hallands-lan/hyundai-ioniq-5-rwd-84kwh-essential-lagerbil-privatleasing-fr-4795-2027-suv-410136", "7 okt", 0, "SUV", null, null, {"v": "t"}),
      BW("Hyundai", "IONIQ 5", "IONIQ 5 Facelift 84 kWh", null, "El", 4795, 0, "RA Motor AB - Uppsala Nya bilar", "Uppsala", "uppsala-lan/hyundai-ioniq-5-facelift-84-kwh-awd-essential-privatleasing-2027-suv-326965", "12 aug", 0, "SUV", null, null, null),
      BW("Hyundai", "IONIQ 5", "IONIQ 5 Facelift 84 kWh", null, "El", 5095, 0, "RA Motor AB - Uppsala Nya bilar", "Uppsala", "uppsala-lan/hyundai-ioniq-5-facelift-84-kwh-awd-advanced-privatleasing-2027-suv-326967", "12 aug", 0, "SUV", null, null, null),
      BW("Hyundai", "IONIQ 5", "IONIQ 5 Advanced", null, "El", 5395, 0, "Hedin Automotive Ford Södertälje", "Södertälje", "stockholms-lan/hyundai-ioniq-5-advanced-84-kwh-awd-privatleasing-fran-5395-2027-suv-468750", "14 nov", 0, "SUV", null, null, {"t": "2026-12-30", "r": 495}),
      BW("Hyundai", "IONIQ 5", "IONIQ 5 Facelift 84 kWh", null, "El", 5695, 0, "RA Motor AB - Uppsala Nya bilar", "Uppsala", "uppsala-lan/hyundai-ioniq-5-facelift-84-kwh-awd-n-line-privatleasing-2027-suv-326968", "12 aug", 0, "SUV", null, null, null),
      BW("Hyundai", "IONIQ 5", "IONIQ 5 Facelift 84 kWh", null, "El", 5995, 0, "RA Motor AB - Kungsängen", "Kungsängen", "stockholms-lan/hyundai-ioniq-5-facelift-84-kwh-awd-n-line-privatleasing-2027-suv-452621", "3 nov", 0, "SUV", null, null, null),
      BW("Hyundai", "IONIQ 9", "IONIQ 9 9 Essential", null, "El", 6203, 0, "RA Motor AB - Uppsala Nya bilar", "Uppsala", "uppsala-lan/hyundai-ioniq-9-9-essential-110-kwh-privatleasing-med-fast-hyra-2027-suv-460367", "9 nov", 0, "SUV", null, null, null),
      BW("Hyundai", "IONIQ 9", "IONIQ 9 9 Essential", null, "El", 6795, 0, "RA Motor AB - Uppsala Nya bilar", "Uppsala", "uppsala-lan/hyundai-ioniq-9-9-essential-110-kwh-rackvidd-620km-privatleasing-2027-suv-326961", "12 aug", 0, "SUV", null, null, null),
      BW("Hyundai", "IONIQ 9", "IONIQ 9 9 Advanced", null, "El", 7295, 0, "RA Motor AB - Uppsala Nya bilar", "Uppsala", "uppsala-lan/hyundai-ioniq-9-9-advanced-awd-110-3-kwh-privatleasing-2027-suv-326962", "12 aug", 0, "SUV", null, null, null),
      BW("Hyundai", "IONIQ 9", "IONIQ 9 9 Calligraphy", null, "El", 7395, 0, "RA Motor AB - Uppsala Nya bilar", "Uppsala", "uppsala-lan/hyundai-ioniq-9-9-calligraphy-line-awd-110-3kwh-privatleasing-2027-suv-326963", "12 aug", 0, "SUV", null, null, null),
      BW("Hyundai", "IONIQ 9", "IONIQ 9 Calligraphy Performance", null, "El", 7595, 0, "RA Motor AB - Uppsala Nya bilar", "Uppsala", "uppsala-lan/hyundai-ioniq-9-calligraphy-performance-awd-7-sits-privatleasing-2026-suv-326964", "12 aug", 0, "SUV", null, null, null),
      BW("Hyundai", "Ioniq 3", "Ioniq 3 Standard Range", null, "El", 3395, 0, "RA Motor AB - Uppsala Nya bilar", "Uppsala", "uppsala-lan/hyundai-ioniq-3-standard-range-select-privatleasing-2027-halvkombi-463959", "11 nov", 0, "Halvkombi/sedan", null, null, null),
      BW("Hyundai", "Ioniq 3", "Ioniq 3 3 Standard Range", null, "El", 3395, 0, "RA Motor AB - Kungsängen", "Kungsängen", "stockholms-lan/hyundai-ioniq-3-3-standard-range-select-privatleasing-2027-halvkombi-358967", "1 sep", 0, "Halvkombi/sedan", null, null, {"r": 335}),
      BW("Hyundai", "Ioniq 3", "Ioniq 3 Standard Range Select", null, "El", 3495, 0, "Hedin Automotive Akalla Väst", "Kista", "stockholms-lan/hyundai-ioniq-3-standard-range-select-42-kwh-privatleasing-2027-suv-361780", "3 sep", 0, "SUV", null, null, null),
      BW("Hyundai", "Ioniq 3", "Ioniq 3 Standard Range", null, "El", 3595, 0, "RA Motor AB - Uppsala Nya bilar", "Uppsala", "uppsala-lan/hyundai-ioniq-3-standard-range-trend-privatleasing-2027-halvkombi-463960", "11 nov", 0, "Halvkombi/sedan", null, null, null),
      BW("Hyundai", "Ioniq 3", "Ioniq 3 Standard Range", null, "El", 3595, 0, "RA Motor AB - Kungsängen", "Kungsängen", "stockholms-lan/hyundai-ioniq-3-standard-range-trend-privatleasing-2027-halvkombi-358971", "1 sep", 0, "Halvkombi/sedan", null, null, {"r": 335}),
      BW("Hyundai", "Ioniq 3", "Ioniq 3 Longe Range", null, "El", 3995, 0, "MMC Malmö AB", "Malmö", "skane-lan/hyundai-ioniq-3-longe-range-privatleasing-2027-suv-358901", "1 sep", 0, "SUV", null, null, {"r": 497}),
      BW("Hyundai", "Kona", "Kona Hybrid Automat", "kona", "Hybrid", 2703, 0, "RA Motor AB - Uppsala Nya bilar", "Uppsala", "uppsala-lan/hyundai-kona-hybrid-automat-essential-privatleasing-med-fast-hyra-2026-suv-460372", "9 nov", 0, "SUV", null, null, null),
      BW("Hyundai", "Kona", "Kona Hybrid DCT", "kona", "Hybrid", 3295, 0, "RA Motor AB - Uppsala Nya bilar", "Uppsala", "uppsala-lan/hyundai-kona-hybrid-dct-essential-privatleasing-2026-suv-326960", "12 aug", 0, "SUV", null, null, null),
      BW("Hyundai", "Kona", "Kona Essential Hybrid", "kona", "Hybrid", 3395, 0, "Hedin Automotive Ford Nacka", "Nacka Strand", "stockholms-lan/hyundai-kona-essential-hybrid-1-6-gdi-129-hk-privatleasing-fran-3395-2027-suv-493154", "4 dec", 0, "SUV", null, null, null),
      BW("Hyundai", "Kona", "Kona Hybrid Automat", "kona", "Hybrid", 3495, 0, "RA Motor AB - Uppsala Nya bilar", "Uppsala", "uppsala-lan/hyundai-kona-hybrid-automat-advanced-privatleasing-2026-suv-334614", "13 aug", 0, "SUV", null, null, null),
      BW("Hyundai", "Santa Fe", "Santa Fe Plug-In Hybrid", null, "Laddhybrid", 5203, 0, "RA Motor AB - Uppsala Nya bilar", "Uppsala", "uppsala-lan/hyundai-santa-fe-plug-in-hybrid-7s-advanced-privatleasing-med-fast-hyra-2027-suv-460370", "9 nov", 0, "SUV", null, null, null),
      BW("Hyundai", "Santa Fe", "Santa Fe Plug-In Hybrid", null, "Laddhybrid", 5795, 0, "RA Motor AB - Uppsala Nya bilar", "Uppsala", "uppsala-lan/hyundai-santa-fe-plug-in-hybrid-7s-288hk-advanced-privatleasing-2027-suv-336334", "14 aug", 0, "SUV", null, null, null),
      BW("Hyundai", "Santa Fe", "Santa Fe Plug-In Hybrid", null, "Laddhybrid", 6395, 0, "RA Motor AB - Uppsala Nya bilar", "Uppsala", "uppsala-lan/hyundai-santa-fe-plug-in-hybrid-288hk-calligraphy-line-privatleasing-2027-suv-336333", "14 aug", 0, "SUV", null, null, null),
      BW("Hyundai", "Tucson", "Tucson Hybrid 2WD", "tucson", "Hybrid", 2903, 0, "RA Motor AB - Uppsala Nya bilar", "Uppsala", "uppsala-lan/hyundai-tucson-hybrid-2wd-essential-privatleasing-med-fast-hyra-2027-suv-460373", "9 nov", 0, "SUV", null, null, null),
      BW("Hyundai", "Tucson", "Tucson Plug-in-Hybrid 2WD", "tucson", "Laddhybrid", 3103, 0, "RA Motor AB - Uppsala Nya bilar", "Uppsala", "uppsala-lan/hyundai-tucson-plug-in-hybrid-2wd-essential-privatleasing-fast-hyra-2027-suv-460366", "9 nov", 0, "SUV", null, null, null),
      BW("Hyundai", "Tucson", "Tucson Essential Hybrid", "tucson", "Hybrid", 3495, 1000, "Hedin Automotive Ford Nacka", "Nacka Strand", "stockholms-lan/hyundai-tucson-essential-hybrid-awd-239hk-privatleasing-fran-3495-2027-suv-496728", "8 dec", 0, "SUV", null, null, {"t": "2026-12-30", "a": "f"}),
      BW("Hyundai", "Tucson", "Tucson Hybrid 2WD", "tucson", "Hybrid", 3495, 1000, "RA Motor AB - Kungsängen", "Kungsängen", "stockholms-lan/hyundai-tucson-hybrid-2wd-essential-privatleasing-fast-ranta-2027-suv-361215", "2 sep", 0, "SUV", null, null, null),
      BW("Hyundai", "Tucson", "Tucson Essential PHEV", "tucson", "Laddhybrid", 3695, 1000, "Hedin Automotive Ford Nacka", "Nacka Strand", "stockholms-lan/hyundai-tucson-essential-phev-awd-288hk-privatleasing-fran-3695-2027-suv-510004", "18 dec", 0, "SUV", null, null, null),
      BW("Hyundai", "Tucson", "Tucson Advanced PHEV", "tucson", "Laddhybrid", 4495, 1000, "Hedin Automotive Ford Nacka", "Nacka Strand", "stockholms-lan/hyundai-tucson-advanced-phev-awd-288hk-privatleasing-fran-4495-2027-suv-491637", "3 dec", 0, "SUV", null, null, {"a": "f"}),
      BW("Hyundai", "Tucson", "Tucson Plug-in-Hybrid 4WD", "tucson", "Laddhybrid", 4495, 0, "RA Motor AB - Uppsala Nya bilar", "Uppsala", "uppsala-lan/hyundai-tucson-plug-in-hybrid-4wd-advanced-privatleasing-2027-suv-334617", "13 aug", 0, "SUV", null, null, null),
      BW("Hyundai", "Tucson", "Tucson Plug-in-Hybrid 2WD", "tucson", "Laddhybrid", 4695, 1000, "RA Motor AB - Kungsängen", "Kungsängen", "stockholms-lan/hyundai-tucson-plug-in-hybrid-2wd-n-line-privatleasing-fast-ranta-2027-suv-358980", "1 sep", 0, "SUV", null, null, null),
      BW("Hyundai", "Tucson", "Tucson Plug-in-Hybrid 2WD", "tucson", "Laddhybrid", 4695, 0, "RA Motor AB - Uppsala Nya bilar", "Uppsala", "uppsala-lan/hyundai-tucson-plug-in-hybrid-2wd-n-line-privatleasing-2027-suv-334615", "13 aug", 0, "SUV", null, null, null),
      BW("Hyundai", "Tucson", "Tucson Plug-in-Hybrid 4WD", "tucson", "Laddhybrid", 4795, 0, "RA Motor AB - Uppsala Nya bilar", "Uppsala", "uppsala-lan/hyundai-tucson-plug-in-hybrid-4wd-n-line-privatleasing-2027-suv-334616", "13 aug", 0, "SUV", null, null, null),
      BW("Hyundai", "i20", "i20 1.0 T-GDI", "i20", "Bensin", 2595, 0, "Hedin Automotive Ford Södertälje", "Södertälje", "stockholms-lan/hyundai-i20-1-0-t-gdi-man-essential-privatleasing-fran-2595-2027-halvkombi-471582", "17 nov", 0, "Halvkombi/sedan", null, null, null),
      BW("Hyundai", "i20", "i20 1.0 T-GDi", "i20", "Bensin", 2595, 0, "RA Motor AB - Uppsala Nya bilar", "Uppsala", "uppsala-lan/hyundai-i20-1-0-t-gdi-manuell-privatleasing-2027-halvkombi-336330", "14 aug", 0, "Halvkombi/sedan", null, null, null),
      BW("Hyundai", "i20", "i20 Essential Manuell", "i20", "Bensin", 2595, 0, "Bendt Bil AB", "Halmstad", "hallands-lan/hyundai-i20-essential-manuell-t-gdi-privatleasing-2595-kr-man-2027-halvkombi-272826", "26 jun", 0, "Halvkombi/sedan", null, null, null),
      BW("Hyundai", "i20", "i20 Essential 1.0", "i20", "Bensin", 2895, 1000, "Bendt Bil AB", "Halmstad", "hallands-lan/hyundai-i20-essential-1-0-t-gdi-automat-privatleasing-2895-kr-man-2027-halvkombi-272844", "26 jun", 0, "Halvkombi/sedan", null, {"m": {"1500": 129, "2000": 473, "2500": 732, "3000": 997}, "o": null}, {"v": "t", "vp": 228}),
      BW("Hyundai", "i20", "i20 1.0T Automat", "i20", "Bensin", 2995, 0, "RA Motor AB - Uppsala Nya bilar", "Uppsala", "uppsala-lan/hyundai-i20-1-0t-automat-advanced-privatleasing-2027-halvkombi-402719", "1 okt", 0, "Halvkombi/sedan", null, null, null),
      BW("Hyundai", "i20", "i20 2,99% ränta", "i20", "Bensin", 2995, 0, "RA Motor AB - Kungsängen", "Kungsängen", "stockholms-lan/hyundai-i20-2-99-ranta-1-0t-automat-advanced-privatleasing-2027-halvkombi-358982", "1 sep", 0, "Halvkombi/sedan", null, null, null),
      BW("Kia", "EV2", "EV2 StandardRange", "ev2", "El", 2896, 1000, "Aftén Bil KIA Nybil Bromma", "Bromma", "stockholms-lan/kia-ev2-standardrange-privatleasing-kampanj-2026-suv-274492", "26 jun", 20000, "SUV", null, null, {"r": 317}),
      BW("Kia", "EV2", "EV2 5-SITS", "ev2", "El", 3495, 0, "Hedin Automotive Akalla", "Kista", "stockholms-lan/kia-ev2-5-sits-privatleasing-fran-3495kr-man-2027-suv-483291", "26 nov", 0, "SUV", null, null, {"r": 315}),
      BW("Kia", "EV2", "EV2 Standard Range", "ev2", "El", 3495, 1000, "Aftén Bil KIA Nybil Barkarby", "Järfälla", "stockholms-lan/kia-ev2-standard-range-privatleasing-kampanj-snabb-leverans-2027-suv-441734", "24 okt", 0, "SUV", null, null, {"v": "t", "vp": 441}),
      BW("Kia", "EV2", "EV2 SR 5-SITS", "ev2", "El", 3495, 1000, "Hedin Automotive KIA Tagene", "Hisings Kärra", "vastra-gotalands-lan/kia-ev2-sr-5-sits-privatleasing-3495kr-man-2027-suv-432433", "16 okt", 0, "SUV", null, null, null),
      BW("Kia", "EV2", "EV2 5 sits", "ev2", "El", 3495, 0, "Hedin Automotive Kia Värnamo", "Värnamo", "jonkopings-lan/kia-ev2-5-sits-standard-range-privatleasing-fran-3495-kr-man-2027-suv-372202", "10 sep", 0, "SUV", null, null, null),
      BW("Kia", "EV2", "EV2", "ev2", "El", 3495, 1000, "Förenade Bil i Göteborg AB", "Mölndal", "vastra-gotalands-lan/kia-ev2-kampanj-privatleasing-serviceavtal-ingar-2027-suv-328864", "13 aug", 0, "SUV", null, null, {"v": "t"}),
      BW("Kia", "EV2", "EV2 Standard range 5-sits", "ev2", "El", 3495, 0, "Hedin Automotive Alingsås Öst", "Alingsås", "vastra-gotalands-lan/kia-ev2-standard-range-5-sits-kampanj-privatleasing-3495kr-2027-suv-315315", "2 aug", 0, "SUV", null, null, null),
      BW("Kia", "EV2", "EV2 StandardRange", "ev2", "El", 3495, 1000, "Aftén Bil KIA Nybil Bromma", "Bromma", "stockholms-lan/kia-ev2-standardrange-privatleasing-kampanj-2027-suv-274488", "26 jun", 0, "SUV", null, null, {"r": 317}),
      BW("Kia", "EV2", "EV2 PLUS 5-SITS", "ev2", "El", 3695, 0, "Hedin Automotive Akalla", "Kista", "stockholms-lan/kia-ev2-plus-5-sits-privatleasing-fran-3695kr-man-2027-suv-509895", "18 dec", 0, "SUV", null, null, {"r": 314}),
      BW("Kia", "EV2", "EV2 Plus Standard Range", "ev2", "El", 3695, 0, "Wafab Bil AB, Arvika", "Arvika", "varmlands-lan/kia-ev2-plus-standard-range-42-2kwh-privatleasing-fran-3695kr-2027-suv-402753", "1 okt", 0, "SUV", null, null, null),
      BW("Kia", "EV2", "EV2 PLUS 5-Sits", "ev2", "El", 3695, 0, "Hedin Automotive Kia Värnamo", "Värnamo", "jonkopings-lan/kia-ev2-plus-5-sits-standard-range-privatleasing-fran-3695-kr-2027-suv-372204", "10 sep", 0, "SUV", null, null, null),
      BW("Kia", "EV2", "EV2 Standard Range PLUS", "ev2", "El", 3695, 1000, "Aftén Bil KIA Nybil Barkarby", "Järfälla", "stockholms-lan/kia-ev2-standard-range-plus-5-sits-privatleasing-kampanj-2026-suv-344413", "20 aug", 0, "SUV", null, null, null),
      BW("Kia", "EV2", "EV2 PLUS 5-SITS", "ev2", "El", 3695, 1000, "Förenade Bil i Göteborg AB", "Mölndal", "vastra-gotalands-lan/kia-ev2-plus-5-sits-kampanj-privatleasing-2027-suv-328865", "13 aug", 0, "SUV", null, null, {"v": "t"}),
      BW("Kia", "EV2", "EV2 Plus Standard Range", "ev2", "El", 3695, 1000, "Aftén Bil KIA Nybil Åkersberga", "Åkersberga", "stockholms-lan/kia-ev2-plus-standard-range-5-sits-kampanj-privatleasing-2026-suv-241176", "24 jun", 0, "SUV", null, null, {"r": 308}),
      BW("Kia", "EV2", "EV2 Plus 4-sits", "ev2", "El", 3795, 1000, "Wafab Bil AB, Arvika", "Arvika", "varmlands-lan/kia-ev2-plus-4-sits-sr-42-2-kwh-privatleasing-fran-3-795-kr-2027-suv-402752", "1 okt", 0, "SUV", null, null, {"r": 308}),
      BW("Kia", "EV2", "EV2 PLUS 4-Sits", "ev2", "El", 3795, 0, "Hedin Automotive Kia Värnamo", "Värnamo", "jonkopings-lan/kia-ev2-plus-4-sits-standard-range-privatleasing-fran-3795-kr-2027-suv-372205", "10 sep", 0, "SUV", null, null, null),
      BW("Kia", "EV2", "EV2 PLUS 4-SITS", "ev2", "El", 3795, 1000, "Förenade Bil i Göteborg AB", "Mölndal", "vastra-gotalands-lan/kia-ev2-plus-4-sits-bagage-upp-till-403l-privatleasing-2027-suv-328871", "13 aug", 0, "SUV", null, null, {"v": "t"}),
      BW("Kia", "EV2", "EV2 Standard Range Plus", "ev2", "El", 3795, 1000, "Aftén Bil KIA Nybil Bromma", "Bromma", "stockholms-lan/kia-ev2-standard-range-plus-privatleasing-super-kampanj-2027-suv-274491", "26 jun", 0, "SUV", null, null, {"v": "t", "r": 317}),
      BW("Kia", "EV2", "EV2 Standard Range Plus", "ev2", "El", 3795, 1000, "Björkmans Bil Örebro", "Örebro", "orebro-lan/kia-ev2-standard-range-plus-5-sits-42-2-kwh-privatleasing-2027-suv-244438", "26 jun", 0, "SUV", [1295, 59], null, {"a": "r"}),
      BW("Kia", "EV2", "EV2 Plus Standard Range", "ev2", "El", 3795, 1000, "Aftén Bil KIA Nybil Åkersberga", "Åkersberga", "stockholms-lan/kia-ev2-plus-standard-range-4-sits-kampanj-privatleasing-2026-suv-241206", "24 jun", 0, "SUV", null, null, {"r": 308}),
      BW("Kia", "EV2", "EV2 Standard Range PLUS", "ev2", "El", 3895, 1000, "Aftén Bil KIA Nybil Barkarby", "Järfälla", "stockholms-lan/kia-ev2-standard-range-plus-4-sits-privatleasing-kampanj-2026-suv-249678", "26 jun", 0, "SUV", null, null, null),
      BW("Kia", "EV2", "EV2 Long Range", "ev2", "El", 2998, 1000, "Aftén Bil KIA Nybil Barkarby", "Järfälla", "stockholms-lan/kia-ev2-long-range-privatleasing-2026-suv-249792", "26 jun", 40000, "SUV", null, null, null),
      BW("Kia", "EV2", "EV2 LONG RANGE LANSERINGSKAMPANJ", "ev2", "El", 4195, 1000, "Förenade Bil i Göteborg AB", "Mölndal", "vastra-gotalands-lan/kia-ev2-long-range-lanseringskampanj-privatleasing-2027-suv-328855", "13 aug", 0, "SUV", null, null, {"v": "t"}),
      BW("Kia", "EV2", "EV2 Long Range 61 kWh", "ev2", "El", 4195, 1000, "Aftén Bil KIA Nybil Åkersberga", "Åkersberga", "stockholms-lan/kia-ev2-long-range-61-kwh-kampanj-privatleasing-2027-suv-241158", "24 jun", 0, "SUV", null, null, {"r": 453}),
      BW("Kia", "EV2", "EV2 PLUS LONG RANGE", "ev2", "El", 4495, 0, "Hedin Automotive KIA Trollhättan", "Trollhättan", "vastra-gotalands-lan/kia-ev2-plus-long-range-privatleasing-fran-4495-2027-suv-469805", "16 nov", 0, "SUV", null, null, {"r": 418}),
      BW("Kia", "EV2", "EV2 PLUS LONG RANGE", "ev2", "El", 4495, 0, "Hedin Automotive KIA Danderyd", "Täby", "stockholms-lan/kia-ev2-plus-long-range-4495-man-privatleasing-2027-suv-350719", "25 aug", 0, "SUV", null, null, {"r": 453}),
      BW("Kia", "EV2", "EV2 PLUS LONG RANGE", "ev2", "El", 4495, 1000, "Förenade Bil i Göteborg AB", "Mölndal", "vastra-gotalands-lan/kia-ev2-plus-long-range-kampanjpris-privatleasing-2027-suv-328854", "13 aug", 0, "SUV", null, null, {"v": "t"}),
      BW("Kia", "EV2", "EV2 Plus Long Range", "ev2", "El", 4495, 1000, "Aftén Bil KIA Nybil Åkersberga", "Åkersberga", "stockholms-lan/kia-ev2-plus-long-range-5-sits-privatleasing-2027-suv-241179", "24 jun", 0, "SUV", null, null, {"r": 413}),
      BW("Kia", "EV2", "EV2 PLUS LONG RANGE", "ev2", "El", 4595, 1000, "Förenade Bil i Göteborg AB", "Mölndal", "vastra-gotalands-lan/kia-ev2-plus-long-range-4-sits-kampanj-privatleasing-2027-suv-484254", "27 nov", 0, "SUV", null, null, {"v": "t"}),
      BW("Kia", "EV2", "EV2 GT LINE", "ev2", "El", 5595, 1000, "Förenade Bil i Göteborg AB", "Mölndal", "vastra-gotalands-lan/kia-ev2-gt-line-long-range-5-sits-privatleasing-2027-suv-328848", "13 aug", 0, "SUV", null, null, {"v": "t"}),
      BW("Kia", "EV2", "EV2 GT-Line Long Range", "ev2", "El", 5595, 1000, "Aftén Bil KIA Nybil Åkersberga", "Åkersberga", "stockholms-lan/kia-ev2-gt-line-long-range-5-sits-privatleasing-2027-suv-241178", "24 jun", 0, "SUV", null, null, {"r": 413}),
      BW("Kia", "EV2", "EV2 GT LINE", "ev2", "El", 5695, 1000, "Förenade Bil i Göteborg AB", "Mölndal", "vastra-gotalands-lan/kia-ev2-gt-line-long-range-4-sits-privatleasing-2027-suv-328851", "13 aug", 0, "SUV", null, null, {"v": "t"}),
      BW("Kia", "EV2", "EV2 GT-Line Long Range", "ev2", "El", 5695, 1000, "Aftén Bil KIA Nybil Åkersberga", "Åkersberga", "stockholms-lan/kia-ev2-gt-line-long-range-4-sits-privatleasing-2027-suv-241177", "24 jun", 0, "SUV", null, null, {"r": 413}),
      BW("Kia", "EV2", "EV2 BLACK LINE", "ev2", "El", 5795, 1000, "Förenade Bil i Göteborg AB", "Mölndal", "vastra-gotalands-lan/kia-ev2-black-line-long-range-kampanj-privatleasing-2027-suv-497587", "9 dec", 0, "SUV", null, null, {"v": "t"}),
      BW("Kia", "EV3", "EV3 Long Range 81.4 kWh", "ev3", "El", 3900, 1000, "Aftén Bil KIA Nybil Bromma", "Bromma", "stockholms-lan/kia-ev3-long-range-81-4-kwh-privatleasing-kampanj-3900kr-2027-suv-410364", "7 okt", 20000, "SUV", null, null, {"r": 605}),
      BW("Kia", "EV3", "EV3 LONG RANGE FWD", "ev3", "El", 4495, 1000, "Förenade Bil i Göteborg AB", "Mölndal", "vastra-gotalands-lan/kia-ev3-long-range-fwd-605-km-rackvidd-privatleasing-2027-suv-497191", "8 dec", 0, "SUV", null, null, {"v": "t", "r": 605}),
      BW("Kia", "EV3", "EV3 LONG RANGE", "ev3", "El", 4495, 0, "Hedin Automotive Akalla", "Kista", "stockholms-lan/kia-ev3-long-range-privatleasing-fran-4495kr-man-2026-suv-483294", "26 nov", 0, "SUV", null, null, {"r": 605}),
      BW("Kia", "EV3", "EV3 LONG RANGE", "ev3", "El", 4495, 0, "Hedin Automotive KIA Tagene", "Hisings Kärra", "vastra-gotalands-lan/kia-ev3-long-range-privatleasing-fran-4495kr-man-2027-suv-439749", "22 okt", 0, "SUV", null, null, null),
      BW("Kia", "EV3", "EV3 FWD Long Range", "ev3", "El", 4495, 0, "Hedin Automotive Kia Värnamo", "Värnamo", "jonkopings-lan/kia-ev3-fwd-long-range-privatleasing-4495kr-man-2027-suv-372189", "10 sep", 0, "SUV", null, null, null),
      BW("Kia", "EV3", "EV3 FWD Long Range", "ev3", "El", 4495, 0, "Hedin Automotive KIA Danderyd", "Täby", "stockholms-lan/kia-ev3-fwd-long-range-privatleasing-fran-4495kr-manad-2027-suv-334006", "13 aug", 0, "SUV", null, null, {"r": 605}),
      BW("Kia", "EV3", "EV3 Long Range 81.4 kWh", "ev3", "El", 4495, 1000, "Aftén Bil KIA Nybil Bromma", "Bromma", "stockholms-lan/kia-ev3-long-range-81-4-kwh-privatleasing-kampanj-4495kr-2026-suv-274494", "26 jun", 0, "SUV", null, null, {"r": 605}),
      BW("Kia", "EV3", "EV3 LONG RANGE", "ev3", "El", 4495, 1000, "Aftén Bil KIA Nybil Upplands Väsby", "Upplands Väsby", "stockholms-lan/kia-ev3-long-range-privatleasing-2026-suv-249911", "26 jun", 0, "SUV", null, null, {"v": "t", "a": "r", "r": 605}),
      BW("Kia", "EV3", "EV3 Long Range", "ev3", "El", 4495, 1000, "Aftén Bil KIA Nybil Barkarby", "Järfälla", "stockholms-lan/kia-ev3-long-range-privatleasing-kampanj-begransat-antal-2026-suv-249693", "26 jun", 0, "SUV", null, null, {"v": "t"}),
      BW("Kia", "EV3", "EV3 Long Range 81,4 kWh", "ev3", "El", 4495, 1000, "Björkmans Bil Örebro", "Örebro", "orebro-lan/kia-ev3-long-range-81-4-kwh-privatleasing-kampanj-2026-suv-244463", "26 jun", 0, "SUV", [1295, 59], null, {"a": "r"}),
      BW("Kia", "EV3", "EV3 PLUS Long Range", "ev3", "El", 4197, 1000, "Aftén Bil KIA Nybil Bromma", "Bromma", "stockholms-lan/kia-ev3-plus-long-range-privatleasing-4197kr-man-2026-suv-412100", "8 okt", 20000, "SUV", null, null, {"a": "r"}),
      BW("Kia", "EV3", "EV3 PLUS FWD", "ev3", "El", 4795, 0, "Hedin Automotive Kia Värnamo", "Värnamo", "jonkopings-lan/kia-ev3-plus-fwd-long-range-privatleasing-4795kr-man-2027-suv-372198", "10 sep", 0, "SUV", null, null, null),
      BW("Kia", "EV3", "EV3 PLUS Long Range", "ev3", "El", 4795, 1000, "Aftén Bil KIA Nybil Bromma", "Bromma", "stockholms-lan/kia-ev3-plus-long-range-privatleasing-4795kr-man-2026-suv-336897", "15 aug", 0, "SUV", null, null, {"a": "r"}),
      BW("Kia", "EV3", "EV3 PLUS LONG RANGE", "ev3", "El", 4795, 1000, "Förenade Bil i Göteborg AB", "Mölndal", "vastra-gotalands-lan/kia-ev3-plus-long-range-fwd-upp-till-605km-privatleasing-2027-suv-328912", "13 aug", 0, "SUV", null, null, {"v": "t", "r": 605}),
      BW("Kia", "EV3", "EV3 Plus Long Range", "ev3", "El", 4795, 1000, "Aftén Bil KIA Nybil Barkarby", "Järfälla", "stockholms-lan/kia-ev3-plus-long-range-81-4-kwh-privatleasing-kampanj-2026-suv-249809", "26 jun", 0, "SUV", null, null, null),
      BW("Kia", "EV3", "EV3 LONG RANGE PLUS", "ev3", "El", 4795, 1000, "Aftén Bil KIA Nybil Upplands Väsby", "Upplands Väsby", "stockholms-lan/kia-ev3-long-range-plus-privatleasing-2026-suv-249791", "26 jun", 0, "SUV", null, null, {"v": "t", "a": "r", "r": 605}),
      BW("Kia", "EV3", "EV3 LONG RANGE", "ev3", "El", 4933, 0, "Aftén Bil KIA Nybil Bromma", "Bromma", "stockholms-lan/kia-ev3-long-range-privatleasing-inkl-vinterhjul-2026-suv-274533", "26 jun", 0, "SUV", null, null, null),
      BW("Kia", "EV3", "EV3 LONG RANGE", "ev3", "El", 4933, 1000, "Aftén Bil KIA Nybil Upplands Väsby", "Upplands Väsby", "stockholms-lan/kia-ev3-long-range-privatleasing-inkl-v-hjul-2026-suv-249730", "26 jun", 0, "SUV", null, null, {"a": "r", "r": 605}),
      BW("Kia", "EV3", "EV3 Plus AWD", "ev3", "El", 4943, 1000, "Aftén Bil KIA Nybil Barkarby", "Järfälla", "stockholms-lan/kia-ev3-plus-awd-long-range-265hk-privatleasing-kampanj-2027-suv-432897", "17 okt", 0, "SUV", null, null, null),
      BW("Kia", "EV3", "EV3 FWD Long Range", "ev3", "El", 4495, 1000, "Aftén Bil KIA Nybil Åkersberga", "Åkersberga", "stockholms-lan/kia-ev3-fwd-long-range-privatleasing-2026-suv-241086", "24 jun", 20000, "SUV", null, {"m": {"1500": 300, "2000": 655, "3000": 1214}, "o": null}, {"v": "t"}),
      BW("Kia", "EV3", "EV3 LONG RANGE PLUS", "ev3", "El", 5233, 1000, "Aftén Bil KIA Nybil Upplands Väsby", "Upplands Väsby", "stockholms-lan/kia-ev3-long-range-plus-privatleasing-inkl-v-hjul-2026-suv-249781", "26 jun", 0, "SUV", null, null, {"a": "r", "r": 605}),
      BW("Kia", "EV3", "EV3 GT-LINE Long Range", "ev3", "El", 4697, 1000, "Aftén Bil KIA Nybil Bromma", "Bromma", "stockholms-lan/kia-ev3-gt-line-long-range-81-4-kwh-privatleasing-4697kr-2026-suv-410363", "7 okt", 20000, "SUV", null, null, {"a": "r"}),
      BW("Kia", "EV3", "EV3 GT Line", "ev3", "El", 5295, 0, "Hedin Automotive Kia Värnamo", "Värnamo", "jonkopings-lan/kia-ev3-gt-line-fwd-long-range-privatleasing-5295kr-man-2027-suv-372200", "10 sep", 0, "SUV", null, null, null),
      BW("Kia", "EV3", "EV3 GT LINE", "ev3", "El", 5295, 0, "Förenade Bil i Göteborg AB", "Mölndal", "vastra-gotalands-lan/kia-ev3-gt-line-long-range-fwd-kampanj-privatleasing-2027-suv-328827", "13 aug", 0, "SUV", null, null, {"r": 605}),
      BW("Kia", "EV3", "EV3 GT-LINE LongRange", "ev3", "El", 5295, 1000, "Aftén Bil KIA Nybil Bromma", "Bromma", "stockholms-lan/kia-ev3-gt-line-longrange-81-4-kwh-privatleasing-2026-suv-274567", "26 jun", 0, "SUV", null, null, {"a": "r"}),
      BW("Kia", "EV3", "EV3 LONG RANGE GT", "ev3", "El", 5295, 1000, "Aftén Bil KIA Nybil Upplands Väsby", "Upplands Väsby", "stockholms-lan/kia-ev3-long-range-gt-line-privatleasing-2026-suv-249909", "26 jun", 0, "SUV", null, null, {"v": "t", "a": "r", "r": 605}),
      BW("Kia", "EV3", "EV3 GT-Line Long Range", "ev3", "El", 5295, 1000, "Aftén Bil KIA Nybil Barkarby", "Järfälla", "stockholms-lan/kia-ev3-gt-line-long-range-81-4kwh-privatleasing-kampanj-2026-suv-249806", "26 jun", 0, "SUV", null, null, null),
      BW("Kia", "EV3", "EV3 Plus FWD", "ev3", "El", 4795, 1000, "Aftén Bil KIA Nybil Åkersberga", "Åkersberga", "stockholms-lan/kia-ev3-plus-fwd-long-range-privatleasing-2027-suv-241157", "24 jun", 20000, "SUV", null, {"m": {"1500": 277, "2000": 692, "3000": 1273}, "o": null}, {"v": "t"}),
      BW("Kia", "EV3", "EV3 PLUS AWD", "ev3", "El", 5395, 1000, "Förenade Bil i Göteborg AB", "Mölndal", "vastra-gotalands-lan/kia-ev3-plus-awd-long-range-kampanj-privatleasing-2027-suv-487051", "30 nov", 0, "SUV", null, null, {"v": "t", "r": 563}),
      BW("Kia", "EV3", "EV3 LONG RANGE GT", "ev3", "El", 5733, 1000, "Aftén Bil KIA Nybil Upplands Väsby", "Upplands Väsby", "stockholms-lan/kia-ev3-long-range-gt-line-privatleasing-inkl-v-hjul-2026-suv-249779", "26 jun", 0, "SUV", null, null, {"a": "r", "r": 605}),
      BW("Kia", "EV3", "EV3 GT-Line Long Range", "ev3", "El", 5737, 1000, "Aftén Bil KIA Nybil Barkarby", "Järfälla", "stockholms-lan/kia-ev3-gt-line-long-range-ink-vinterhjul-privatleasing-kampanj-2026-suv-249855", "26 jun", 0, "SUV", null, null, {"v": "i"}),
      BW("Kia", "EV3", "EV3 GT LINE", "ev3", "El", 5795, 0, "Förenade Bil i Göteborg AB", "Mölndal", "vastra-gotalands-lan/kia-ev3-gt-line-awd-long-range-privatleasing-2027-suv-503506", "15 dec", 0, "SUV", null, null, {"r": 605}),
      BW("Kia", "EV3", "EV3 GT-Line AWD", "ev3", "El", 5795, 1000, "Aftén Bil KIA Nybil Barkarby", "Järfälla", "stockholms-lan/kia-ev3-gt-line-awd-265hk-privatleasing-tillfallig-kampanj-2027-suv-432898", "17 okt", 0, "SUV", null, null, null),
      BW("Kia", "EV3", "EV3 GT Line", "ev3", "El", 5795, 0, "Hedin Automotive Kia Värnamo", "Värnamo", "jonkopings-lan/kia-ev3-gt-line-awd-long-range-privatleasing-5795kr-man-2027-suv-372196", "10 sep", 0, "SUV", null, null, null),
      BW("Kia", "EV3", "EV3 GT-Line FWD", "ev3", "El", 5295, 1000, "Aftén Bil KIA Nybil Åkersberga", "Åkersberga", "stockholms-lan/kia-ev3-gt-line-fwd-long-range-privatleasing-2026-suv-241171", "24 jun", 20000, "SUV", null, {"m": {"1500": 303, "2000": 755, "3000": 1375}, "o": null}, {"v": "t"}),
      BW("Kia", "EV3", "EV3 Plus AWD", "ev3", "El", 5395, 1000, "Aftén Bil KIA Nybil Åkersberga", "Åkersberga", "stockholms-lan/kia-ev3-plus-awd-long-range-privatleasing-2027-suv-432501", "16 okt", 20000, "SUV", null, {"m": {"1500": 294, "2000": 737, "3000": 1344}, "o": null}, {"v": "t"}),
      BW("Kia", "EV3", "EV3 GT-Line AWD", "ev3", "El", 5795, 1000, "Aftén Bil KIA Nybil Åkersberga", "Åkersberga", "stockholms-lan/kia-ev3-gt-line-awd-long-range-privatleasing-2027-suv-432502", "16 okt", 20000, "SUV", null, {"m": {"1500": 320, "2000": 800, "3000": 1446}, "o": null}, {"v": "t"}),
      BW("Kia", "EV4", "EV4 LONG RANGE", "ev4", "El", 4995, 1000, "Björkmans Bil Ludvika", "Ludvika", "dalarnas-lan/kia-ev4-long-range-privatleasing-4995-kr-man-2026-sedan-269139", "26 jun", 0, "Halvkombi/sedan", [995, 59], null, {"a": "r"}),
      BW("Kia", "EV4", "EV4 GT LINE", "ev4", "El", 6195, 1000, "Aftén Bil KIA Nybil Barkarby", "Järfälla", "stockholms-lan/kia-ev4-gt-line-fwd-long-range-my26-privatleasing-kampanj-2026-sedan-249862", "26 jun", 0, "Halvkombi/sedan", null, null, {"v": "i", "r": 625}),
      BW("Kia", "EV4", "EV4 GT-Line FWD", "ev4", "El", 6195, 1000, "Aftén Bil KIA Nybil Åkersberga", "Åkersberga", "stockholms-lan/kia-ev4-gt-line-fwd-long-range-privatleasing-2027-sedan-241228", "24 jun", 20000, "Halvkombi/sedan", null, {"m": {"1500": 319, "2000": 748, "3000": 1426}, "o": null}, {"v": "t", "vp": 441}),
      BW("Kia", "EV4", "EV4 GT LINE", "ev4", "El", 6632, 1000, "Aftén Bil KIA Nybil Barkarby", "Järfälla", "stockholms-lan/kia-ev4-gt-line-fwd-long-range-inkl-v-hjul-privatleasing-2026-sedan-249857", "26 jun", 20000, "Halvkombi/sedan", null, null, {"v": "t", "vp": 437}),
      BW("Kia", "EV5", "EV5 FWD Long Range", "ev5", "El", 6495, 1000, "Aftén Bil KIA Nybil Åkersberga", "Åkersberga", "stockholms-lan/kia-ev5-fwd-long-range-privatleasing-2027-suv-388780", "22 sep", 20000, "SUV", null, {"m": {"1500": 284, "2000": 568, "3000": 1143}, "o": null}, {"v": "t", "vp": 450}),
      BW("Kia", "EV5", "EV5 FWD Long Range", "ev5", "El", 6495, 1000, "Aftén Bil KIA Nybil Bromma", "Bromma", "stockholms-lan/kia-ev5-fwd-long-range-kampanj-privatleasing-2026-suv-274508", "26 jun", 20000, "SUV", null, {"m": {"1500": 284, "2000": 568, "3000": 1143}, "o": null}, {"v": "t", "vp": 450}),
      BW("Kia", "EV5", "EV5 FWD Long Range", "ev5", "El", 6495, 1000, "Aftén Bil KIA Nybil Upplands Väsby", "Upplands Väsby", "stockholms-lan/kia-ev5-fwd-long-range-81-4kwh-kampanj-privatleasing-2026-suv-249944", "26 jun", 20000, "SUV", null, {"m": {"1500": 284, "2000": 568, "3000": 1143}, "o": null}, {"v": "t", "vp": 450, "r": 530}),
      BW("Kia", "EV5", "EV5 GT LINE", "ev5", "El", 7495, 1000, "Förenade Bil i Göteborg AB", "Mölndal", "vastra-gotalands-lan/kia-ev5-gt-line-long-range-privatleasing-2026-suv-328932", "13 aug", 0, "SUV", null, null, {"v": "t"}),
      BW("Kia", "EV5", "EV5 PLUS FWD", "ev5", "El", 6995, 1000, "Aftén Bil KIA Nybil Bromma", "Bromma", "stockholms-lan/kia-ev5-plus-fwd-long-range-kampanj-privatleasing-2026-suv-274539", "26 jun", 20000, "SUV", null, {"m": {"1500": 300, "2000": 603, "3000": 1205}, "o": null}, {"v": "t", "vp": 450}),
      BW("Kia", "EV5", "EV5 Plus FWD", "ev5", "El", 6995, 1000, "Aftén Bil KIA Nybil Upplands Väsby", "Upplands Väsby", "stockholms-lan/kia-ev5-plus-fwd-long-range-81-4kwh-kampanj-privatleasing-2026-suv-249937", "26 jun", 20000, "SUV", null, {"m": {"1500": 284, "2000": 568, "3000": 1143}, "o": null}, {"v": "t", "vp": 450, "r": 530}),
      BW("Kia", "EV5", "EV5 Plus FWD", "ev5", "El", 6995, 1000, "Aftén Bil KIA Nybil Åkersberga", "Åkersberga", "stockholms-lan/kia-ev5-plus-fwd-long-range-privatleasing-2027-suv-241232", "24 jun", 20000, "SUV", null, {"m": {"1500": 300, "2000": 603, "3000": 1205}, "o": null}, {"v": "t", "vp": 450}),
      BW("Kia", "EV5", "EV5 GT Line", "ev5", "El", 7495, 1000, "Aftén Bil KIA Nybil Upplands Väsby", "Upplands Väsby", "stockholms-lan/kia-ev5-gt-line-fwd-long-range-81-4-kwh-kampanj-privatleasing-2026-suv-249901", "26 jun", 20000, "SUV", null, {"m": {"1500": 284, "2000": 568, "3000": 1143}, "o": null}, {"v": "t", "vp": 450, "r": 530}),
      BW("Kia", "EV5", "EV5 GT-Line FWD", "ev5", "El", 7495, 1000, "Aftén Bil KIA Nybil Åkersberga", "Åkersberga", "stockholms-lan/kia-ev5-gt-line-fwd-long-range-privatleasing-2027-suv-241250", "24 jun", 20000, "SUV", null, {"m": {"1500": 319, "2000": 638, "3000": 1266}, "o": null}, {"v": "t", "vp": 450}),
      BW("Kia", "EV5", "EV5 GT-Line Panorama", "ev5", "El", 7595, 1000, "Aftén Bil KIA Nybil Åkersberga", "Åkersberga", "stockholms-lan/kia-ev5-gt-line-panorama-fwd-long-range-privatleasing-2027-suv-241235", "24 jun", 20000, "SUV", null, {"m": {"1500": 325, "2000": 650, "3000": 1288}, "o": null}, {"v": "t", "vp": 450}),
      BW("Kia", "K4", "K4 Action Mildhybrid", null, "Hybrid", 3296, 1000, "Aftén Bil KIA Nybil Bromma", "Bromma", "stockholms-lan/kia-k4-action-mildhybrid-automat-privatleasing-3296kr-man-2026-kombi-412707", "9 okt", 20000, "Kombi", null, null, null),
      BW("Kia", "K4", "K4", null, "Hybrid", 3895, 0, "Hedin Automotive KIA Tagene", "Hisings Kärra", "vastra-gotalands-lan/kia-k4-privatleasing-fran-3895-manad-2026-kombi-443271", "26 okt", 0, "Kombi", null, null, null),
      BW("Kia", "K4", "K4 Action Mildhybrid", null, "Hybrid", 3895, 1000, "Aftén Bil KIA Nybil Bromma", "Bromma", "stockholms-lan/kia-k4-action-mildhybrid-automat-privatleasing-3895kr-2026-kombi-297785", "14 jul", 0, "Kombi", null, null, null),
      BW("Kia", "K4", "K4 NYA SW1.6", null, "Bensin", 4495, 1000, "Björkmans Bil Lindesberg", "Lindesberg", "orebro-lan/kia-k4-nya-sw1-6-t-gdi-150-hk-dct-privatleasing-2027-kombi-252207", "26 jun", 0, "Kombi", [1295, 59], null, {"a": "r"}),
      BW("Kia", "K4", "K4 NYA SW1.6", null, "Bensin", 4495, 1000, "Björkmans Bil Örebro", "Örebro", "orebro-lan/kia-k4-nya-sw1-6-t-gdi-150-hk-dct-privatleasing-2026-kombi-244451", "26 jun", 0, "Kombi", [1295, 59], null, {"a": "r"}),
      BW("Kia", "K4 Sportswagon", "K4 SW ACTION", "k4sw", "Bensin", 2996, 1000, "Aftén Bil KIA Nybil Bromma", "Bromma", "stockholms-lan/kia-k4-sw-action-115hk-privatleasing-2996kr-man-2026-kombi-412708", "9 okt", 20000, "Kombi", null, null, null),
      BW("Kia", "K4 Sportswagon", "K4 SW 1.6", "k4sw", "Bensin", 3595, 0, "Hedin Automotive KIA Danderyd", "Täby", "stockholms-lan/kia-k4-sw-1-6-advance-privatleasing-fr-3595-2026-kombi-297034", "14 jul", 0, "Kombi", null, null, null),
      BW("Kia", "K4 Sportswagon", "K4 SW ACTION", "k4sw", "Bensin", 3595, 1000, "Aftén Bil KIA Nybil Bromma", "Bromma", "stockholms-lan/kia-k4-sw-action-115hk-privatleasing-3595kr-man-2026-kombi-274573", "26 jun", 0, "Kombi", null, null, null),
      BW("Kia", "K4 Sportswagon", "K4 SW Action", "k4sw", "Bensin", 3595, 1000, "Aftén Bil KIA Nybil Åkersberga", "Åkersberga", "stockholms-lan/kia-k4-sw-action-1-0-t-gdi-115hk-manuell-privatleasing-2026-kombi-241216", "24 jun", 0, "Kombi", null, {"m": {"1500": 160, "2000": 400, "3000": 1073}, "o": null}, {"v": "t", "vp": 350}),
      BW("Kia", "K4 Sportswagon", "K4 SW 1.0T", "k4sw", "Hybrid", 3895, 0, "Hedin Automotive Akalla", "Kista", "stockholms-lan/kia-k4-sw-1-0t-aut-action-privatleasing-fran-3895kr-man-2026-kombi-509890", "18 dec", 0, "Kombi", null, null, null),
      BW("Kia", "K4 Sportswagon", "K4 SW 1.0T", "k4sw", "Hybrid", 3895, 0, "Hedin Automotive KIA Danderyd", "Täby", "stockholms-lan/kia-k4-sw-1-0t-aut-action-privatleasing-fran-3895kr-man-2026-kombi-486394", "30 nov", 0, "Kombi", null, null, null),
      BW("Kia", "K4 Sportswagon", "K4 SW Action", "k4sw", "Bensin", 3895, 1000, "Aftén Bil KIA Nybil Åkersberga", "Åkersberga", "stockholms-lan/kia-k4-sw-action-mildhybrid-automat-privatleasing-inkl-vhjul-2026-kombi-442440", "26 okt", 0, "Kombi", null, {"m": {"1500": 160, "2000": 400, "3000": 1073}, "o": null}, {"v": "t", "vp": 350}),
      BW("Kia", "K4 Sportswagon", "K4 NYA SW", "k4sw", "Bensin", 3895, 1000, "Björkmans Bil Lindesberg", "Lindesberg", "orebro-lan/kia-k4-nya-sw-action-1-0-t-gdi-mhev-aut-privatleasing-2027-kombi-252208", "26 jun", 0, "Kombi", [1295, 59], null, {"a": "r"}),
      BW("Kia", "K4 Sportswagon", "K4 NYA SW", "k4sw", "Bensin", 3895, 1000, "Björkmans Bil Örebro", "Örebro", "orebro-lan/kia-k4-nya-sw-action-1-0-t-gdi-mhev-aut-privatleasing-2026-kombi-244448", "26 jun", 0, "Kombi", [1295, 59], null, {"a": "r"}),
      BW("Kia", "K4 Sportswagon", "K4 SW 1.6", "k4sw", "Hybrid", 4295, 1000, "Förenade Bil i Göteborg AB", "Mölndal", "vastra-gotalands-lan/kia-k4-sw-1-6-gdi-hybrid-dct-advance-kampanj-privatleasing-2027-kombi-496015", "8 dec", 0, "Kombi", null, null, {"v": "t", "vp": 100}),
      BW("Kia", "K4 Sportswagon", "K4 SW 1.6", "k4sw", "Bensin", 4495, 1000, "Förenade Bil i Göteborg AB", "Mölndal", "vastra-gotalands-lan/kia-k4-sw-1-6-t-gdi-dct-advance-kampanj-privatleasing-2027-kombi-496013", "8 dec", 0, "Kombi", null, null, {"v": "t", "vp": 100}),
      BW("Kia", "K4 Sportswagon", "K4 SW 1.6", "k4sw", "Bensin", 4495, 0, "Hedin Automotive Mölndal Bilvaruhuset", "Mölndal", "vastra-gotalands-lan/kia-k4-sw-1-6-t-gdi-150hp-dct-advance-4495kr-man-privatleasin-2026-kombi-452759", "3 nov", 0, "Kombi", null, null, null),
      BW("Kia", "K4 Sportswagon", "K4 SW Advance", "k4sw", "Bensin", 4495, 1000, "Aftén Bil KIA Nybil Åkersberga", "Åkersberga", "stockholms-lan/kia-k4-sw-advance-1-6-t-gdi-150hk-dct-aut-privatleasing-2026-kombi-241217", "24 jun", 0, "Kombi", null, {"m": {"1500": 160, "2000": 400, "3000": 1073}, "o": null}, {"v": "t", "vp": 350}),
      BW("Kia", "K4 Sportswagon", "K4 Sportswagon GT-Line", "k4sw", "Bensin", 4396, 1000, "Aftén Bil KIA Nybil Bromma", "Bromma", "stockholms-lan/kia-k4-sportswagon-gt-line-4396kr-man-privatleasing-2026-kombi-412709", "9 okt", 20000, "Kombi", null, null, null),
      BW("Kia", "K4 Sportswagon", "K4 SW 1.6", "k4sw", "Hybrid", 4958, 1000, "Förenade Bil i Göteborg AB", "Mölndal", "vastra-gotalands-lan/kia-k4-sw-1-6-gdi-hybrid-dct-gt-line-kampanj-privatleasing-2027-kombi-496019", "8 dec", 0, "Kombi", null, null, {"v": "t", "vp": 100}),
      BW("Kia", "K4 Sportswagon", "K4 SW 1.6", "k4sw", "Bensin", 4995, 1000, "Förenade Bil i Göteborg AB", "Mölndal", "vastra-gotalands-lan/kia-k4-sw-1-6-t-gdi-dct-gt-line-kampanj-privatleasing-2027-kombi-496018", "8 dec", 0, "Kombi", null, null, {"v": "t", "vp": 100}),
      BW("Kia", "K4 Sportswagon", "K4 Sportswagon GT-Line", "k4sw", "Bensin", 4995, 1000, "Aftén Bil KIA Nybil Bromma", "Bromma", "stockholms-lan/kia-k4-sportswagon-gt-line-4995kr-privatleasing-2026-kombi-412710", "9 okt", 0, "Kombi", null, null, null),
      BW("Kia", "K4 Sportswagon", "K4 SW GT-Line", "k4sw", "Bensin", 4995, 1000, "Aftén Bil KIA Nybil Barkarby", "Järfälla", "stockholms-lan/kia-k4-sw-gt-line-dct-180hk-privatleasing-kampanj-2026-kombi-249674", "26 jun", 0, "Kombi", null, null, null),
      BW("Kia", "K4 Sportswagon", "K4 SW GT-Line", "k4sw", "Bensin", 4995, 1000, "Aftén Bil KIA Nybil Åkersberga", "Åkersberga", "stockholms-lan/kia-k4-sw-gt-line-1-6-t-gdi-180hk-dct-aut-privatleasing-2026-kombi-241218", "24 jun", 0, "Kombi", null, {"m": {"1500": 160, "2000": 400, "3000": 1073}, "o": null}, {"v": "t", "vp": 350}),
      BW("Kia", "Niro", "Niro PLUG-IN HYBRID", null, "Laddhybrid", 4795, 1000, "Björkmans Bil Erikslund, i Västerås", "Västerås", "vastmanlands-lan/kia-niro-plug-in-hybrid-action-privatleasing-4-795-kr-manad-2026-suv-266988", "26 jun", 0, "SUV", [1295, 59], null, {"a": "r"}),
      BW("Kia", "Picanto", "Picanto 1.0 ACTION", "picanto", "Bensin", 2995, 0, "Björkmans Bil Lindesberg", "Lindesberg", "orebro-lan/kia-picanto-1-0-action-manuell-privatleasing-kampanj-2026-halvkombi-252325", "26 jun", 0, "Halvkombi/sedan", null, null, null),
      BW("Kia", "Picanto", "Picanto Action 1.0", "picanto", "Bensin", 2995, 1000, "Aftén Bil KIA Nybil Barkarby", "Järfälla", "stockholms-lan/kia-picanto-action-1-0-67hk-privatleasing-2026-halvkombi-249817", "26 jun", 0, "Halvkombi/sedan", null, null, {"v": "t", "vp": 232}),
      BW("Kia", "Picanto", "Picanto 1.0 ACTION", "picanto", "Bensin", 3095, 0, "Björkmans Bil Lindesberg", "Lindesberg", "orebro-lan/kia-picanto-1-0-action-automat-privatleasing-kampanj-2026-halvkombi-252310", "26 jun", 0, "Halvkombi/sedan", null, null, null),
      BW("Kia", "Picanto", "Picanto Action AMT", "picanto", "Bensin", 3095, 1000, "Aftén Bil KIA Nybil Barkarby", "Järfälla", "stockholms-lan/kia-picanto-action-amt-automat-privatleasing-2026-halvkombi-249913", "26 jun", 0, "Halvkombi/sedan", null, null, {"v": "t", "vp": 232}),
      BW("Kia", "Picanto", "Picanto 1.0 AUT", "picanto", "Bensin", 3145, 0, "Hedin Automotive Akalla", "Kista", "stockholms-lan/kia-picanto-1-0-aut-action-privatleasing-fran-3145kr-man-2027-halvkombi-511783", "21 dec", 0, "Halvkombi/sedan", null, null, null),
      BW("Kia", "Picanto", "Picanto 1.0 GDI", "picanto", "Bensin", 3145, 1000, "Wafab Bil AB, Arvika", "Arvika", "varmlands-lan/kia-picanto-1-0-gdi-amt-action-privatleasing-2027-halvkombi-346414", "21 aug", 0, "Halvkombi/sedan", null, null, {"a": "r"}),
      BW("Kia", "Picanto", "Picanto Action Automat", "picanto", "Bensin", 3145, 1000, "Aftén Bil KIA Nybil Åkersberga", "Åkersberga", "stockholms-lan/kia-picanto-action-automat-privatleasing-2027-halvkombi-241219", "24 jun", 0, "Halvkombi/sedan", null, null, {"v": "t", "vp": 232}),
      BW("Kia", "Picanto", "Picanto Automat Inkl", "picanto", "Bensin", 3278, 1000, "Aftén Bil KIA Nybil Upplands Väsby", "Upplands Väsby", "stockholms-lan/kia-picanto-automat-inkl-v-hjul-privatleasing-2027-halvkombi-472148", "17 nov", 0, "Halvkombi/sedan", null, null, {"a": "r"}),
      BW("Kia", "Seltos", "Seltos ACTION 1.6", "seltos", "Bensin", 3795, 0, "Hedin Automotive KIA & BYD Halmstad", "Halmstad", "hallands-lan/kia-seltos-action-1-6-t-gdi-privatleasing-3795-2027-suv-408484", "6 okt", 0, "SUV", null, null, null),
      BW("Kia", "Seltos", "Seltos ACTION 1.6", "seltos", "Bensin", 3895, 1000, "Aftén Bil KIA Nybil Bromma", "Bromma", "stockholms-lan/kia-seltos-action-1-6-t-gdi-dct-privatleasing-3895kr-2027-suv-354391", "28 aug", 0, "SUV", null, null, {"a": "r"}),
      BW("Kia", "Seltos", "Seltos Advance 1.6", "seltos", "Bensin", 4095, 1000, "Aftén Bil KIA Nybil Åkersberga", "Åkersberga", "stockholms-lan/kia-seltos-advance-1-6-t-gdi-dct-fwd-180hk-privatleasing-2027-suv-363770", "4 sep", 0, "SUV", null, {"m": {"1500": 202, "2000": 482, "3000": 1334}, "o": null}, {"v": "t", "vp": 420}),
      BW("Kia", "Seltos", "Seltos 1.6 T-GDI", "seltos", "Bensin", 4095, 1000, "Förenade Bil i Göteborg AB", "Mölndal", "vastra-gotalands-lan/kia-seltos-1-6-t-gdi-dct-advance-privatleasing-2027-suv-328808", "13 aug", 0, "SUV", null, null, {"v": "t"}),
      BW("Kia", "Seltos", "Seltos ADVANCE INKL", "seltos", "Bensin", 4245, 1000, "Aftén Bil KIA Nybil Bromma", "Bromma", "stockholms-lan/kia-seltos-advance-inkl-vinterhjul-privatleasing-4245kr-man-2027-kombi-454881", "4 nov", 0, "Kombi", null, null, null),
      BW("Kia", "Seltos", "Seltos X-LINE Inkl", "seltos", "Bensin", 4995, 1000, "Aftén Bil KIA Nybil Bromma", "Bromma", "stockholms-lan/kia-seltos-x-line-inkl-vinterhjul-privatleasing-4995kr-man-2027-suv-454883", "4 nov", 0, "SUV", null, null, {"a": "r"}),
      BW("Kia", "Seltos", "Seltos X-Line 1.6", "seltos", "Bensin", 4995, 0, "Aftén Bil KIA Nybil Åkersberga", "Åkersberga", "stockholms-lan/kia-seltos-x-line-1-6-t-gdi-dct-awd-180hk-privatleasing-2027-suv-363768", "4 sep", 0, "SUV", null, null, null),
      BW("Kia", "Seltos", "Seltos 1.6 T-GDI", "seltos", "Bensin", 4995, 1000, "Förenade Bil i Göteborg AB", "Mölndal", "vastra-gotalands-lan/kia-seltos-1-6-t-gdi-dct-awd-x-line-privatleasing-2027-suv-328807", "13 aug", 0, "SUV", null, null, {"v": "t"}),
      BW("Kia", "Seltos", "Seltos X-Line Panorama", "seltos", "Bensin", 5095, 0, "Aftén Bil KIA Nybil Åkersberga", "Åkersberga", "stockholms-lan/kia-seltos-x-line-panorama-1-6-t-gdi-dct-awd-180hk-privatleasing-2027-suv-363769", "4 sep", 0, "SUV", null, null, null),
      BW("Kia", "Sorento", "Sorento Plug-in AWD", "sorento", "Laddhybrid", 9407, 1500, "Aftén Bil KIA Nybil Barkarby", "Järfälla", "stockholms-lan/kia-sorento-plug-in-awd-advance-plus-panorama-my27-privatleasing-2027-suv-323535", "11 aug", 0, "SUV", null, null, {"v": "t"}),
      BW("Kia", "Sportage", "Sportage Plug-In Hybrid", "sportage", "Laddhybrid", 4695, 1000, "Aftén Bil KIA Nybil Bromma", "Bromma", "stockholms-lan/kia-sportage-plug-in-hybrid-awd-my27-action-privatleasing-2027-suv-354059", "27 aug", 0, "SUV", null, null, null),
      BW("Kia", "Sportage", "Sportage ACTION 1.6", "sportage", "Laddhybrid", 4695, 1000, "Förenade Bil i Göteborg AB", "Mölndal", "vastra-gotalands-lan/kia-sportage-action-1-6-t-gdi-plug-in-hybrid-awd-privatleasing-2027-suv-328799", "13 aug", 0, "SUV", null, null, {"v": "t"}),
      BW("Kia", "Sportage", "Sportage Plug-in Hybrid", "sportage", "Laddhybrid", 4695, 1000, "Aftén Bil KIA Nybil Barkarby", "Järfälla", "stockholms-lan/kia-sportage-plug-in-hybrid-action-privatleasing-kampanj-2027-suv-249621", "26 jun", 0, "SUV", null, null, {"v": "t"}),
      BW("Kia", "Sportage", "Sportage ADVANCE 1.6", "sportage", "Laddhybrid", 4995, 1000, "Förenade Bil i Göteborg AB", "Mölndal", "vastra-gotalands-lan/kia-sportage-advance-1-6-t-gdi-plug-in-hybrid-awd-privatleasing-2027-suv-504244", "15 dec", 0, "SUV", null, null, {"v": "t"}),
      BW("Kia", "Sportage", "Sportage ADVANCE 1.6", "sportage", "El", 4995, 1000, "Förenade Bil i Göteborg AB", "Mölndal", "vastra-gotalands-lan/kia-sportage-advance-1-6-t-gdi-plug-in-hybrid-awd-privatleasing-2027-suv-328816", "13 aug", 0, "SUV", null, null, {"v": "t"}),
      BW("Kia", "Sportage", "Sportage PHEV AWD", "sportage", "Laddhybrid", 4995, 1000, "Aftén Bil KIA Nybil Bromma", "Bromma", "stockholms-lan/kia-sportage-phev-awd-my27-advance-privatleasing-2027-suv-274566", "26 jun", 0, "SUV", null, null, {"a": "r"}),
      BW("Kia", "Sportage", "Sportage Plug-in Hybrid", "sportage", "Laddhybrid", 4995, 1000, "Aftén Bil KIA Nybil Barkarby", "Järfälla", "stockholms-lan/kia-sportage-plug-in-hybrid-advance-privatleasing-kampanj-2027-suv-249723", "26 jun", 0, "SUV", null, null, {"v": "t"}),
      BW("Kia", "Sportage", "Sportage PHEV AWD", "sportage", "Laddhybrid", 5465, 1000, "Aftén Bil KIA Nybil Bromma", "Bromma", "stockholms-lan/kia-sportage-phev-awd-my27-advance-ink-vinterhjul-privatleasing-2027-suv-354061", "27 aug", 0, "SUV", null, null, {"a": "r"}),
      BW("Kia", "Sportage", "Sportage PHEV GT-LINE", "sportage", "Laddhybrid", 5595, 1000, "Aftén Bil KIA Nybil Bromma", "Bromma", "stockholms-lan/kia-sportage-phev-gt-line-privatleasing-inkl-d-krok-dackhotell-2027-suv-457517", "6 nov", 0, "SUV", null, null, {"t": "2026-11-22", "a": "r"}),
      BW("Kia", "Sportage", "Sportage PHEV GT-Line", "sportage", "Laddhybrid", 5595, 1000, "Aftén Bil KIA Nybil Barkarby", "Järfälla", "stockholms-lan/kia-sportage-phev-gt-line-pano-privatleasing-2027-suv-409927", "7 okt", 0, "SUV", null, null, null),
      BW("Kia", "Sportage", "Sportage GT LINE", "sportage", "Laddhybrid", 5595, 1000, "Förenade Bil i Göteborg AB", "Mölndal", "vastra-gotalands-lan/kia-sportage-gt-line-1-6-t-gdi-plug-in-hybrid-awd-privatleasing-2027-suv-401464", "1 okt", 0, "SUV", null, null, {"v": "t"}),
      BW("Kia", "Sportage", "Sportage PHEV AWD", "sportage", "Laddhybrid", 5595, 1000, "Aftén Bil KIA Nybil Bromma", "Bromma", "stockholms-lan/kia-sportage-phev-awd-gt-line-inkl-vhjul-privatleasing-5595kr-2027-suv-274516", "26 jun", 0, "SUV", null, null, {"a": "r"}),
      BW("Kia", "Sportage", "Sportage GT LINE", "sportage", "Laddhybrid", 5895, 1000, "Förenade Bil i Göteborg AB", "Mölndal", "vastra-gotalands-lan/kia-sportage-gt-line-pano-1-6-t-gdi-phev-awd-privatleasing-2027-suv-328801", "13 aug", 0, "SUV", null, null, {"v": "t"}),
      BW("Kia", "Sportage", "Sportage Plug-In Hybrid", "sportage", "Laddhybrid", 5895, 1000, "Aftén Bil KIA Nybil Bromma", "Bromma", "stockholms-lan/kia-sportage-plug-in-hybrid-awd-gt-line-pano-privatleasing-2027-suv-274500", "26 jun", 0, "SUV", null, null, null),
      BW("Kia", "Sportage", "Sportage Plug-In Hybrid", "sportage", "Laddhybrid", 5167, 1000, "Aftén Bil KIA Nybil Bromma", "Bromma", "stockholms-lan/kia-sportage-plug-in-hybrid-awd-gt-line-inkl-v-hjul-privatleasing-2027-suv-274537", "26 jun", 30000, "SUV", null, null, {"v": "i"}),
      BW("Kia", "Stonic", "Stonic Action 100hk", "stonic", "Bensin", 3295, 0, "Aftén Bil KIA Nybil Barkarby", "Järfälla", "stockholms-lan/kia-stonic-action-100hk-my26-privatleasing-kampanj-2026-suv-401528", "1 okt", 0, "SUV", null, null, null),
      BW("Kia", "Stonic", "Stonic Action 100hk", "stonic", "Bensin", 3495, 1000, "Aftén Bil KIA Nybil Barkarby", "Järfälla", "stockholms-lan/kia-stonic-action-100hk-my26-privatleasing-kampanj-2026-suv-249828", "26 jun", 0, "SUV", null, null, {"v": "t", "vp": 296}),
      BW("Kia", "Stonic", "Stonic 1.0T AUT", "stonic", "Hybrid", 3795, 0, "Hedin Automotive Akalla", "Kista", "stockholms-lan/kia-stonic-1-0t-aut-advance-privatleasing-fran-3795kr-man-2027-suv-466123", "12 nov", 0, "SUV", null, null, null),
      BW("Kia", "Stonic", "Stonic 1.0 Mild-Hybrid", "stonic", "Hybrid", 3795, 0, "Björkmans Bil Lindesberg", "Lindesberg", "orebro-lan/kia-stonic-1-0-mild-hybrid-automat-advance-privatleasing-kampanj-2026-suv-252321", "26 jun", 0, "SUV", null, null, null),
      BW("Kia", "Stonic", "Stonic Action 100hk", "stonic", "Bensin", 3795, 1000, "Aftén Bil KIA Nybil Barkarby", "Järfälla", "stockholms-lan/kia-stonic-action-100hk-my26-inkl-privatleasing-kampanj-2026-suv-249824", "26 jun", 0, "SUV", null, null, null),
      BW("Kia", "Stonic", "Stonic Advance Mildhybrid", "stonic", "Hybrid", 3795, 0, "Aftén Bil KIA Nybil Åkersberga", "Åkersberga", "stockholms-lan/kia-stonic-advance-mildhybrid-automat-privatleasing-2027-suv-241139", "24 jun", 0, "SUV", null, null, null),
      BW("Kia", "Stonic", "Stonic 1.0 T-GDi", "stonic", "Bensin", 3795, 1000, "Förenade Bil i Göteborg AB", "Mölndal", "vastra-gotalands-lan/kia-stonic-1-0-t-gdi-mhev-dct-advance-kampanj-privatleasing-2027-suv-481395", "25 nov", 3795, "SUV", null, null, {"v": "t"}),
      BW("Kia", "Stonic", "Stonic GT-Line Aut", "stonic", "Bensin", 3995, 1000, "Aftén Bil KIA Nybil Barkarby", "Järfälla", "stockholms-lan/kia-stonic-gt-line-aut-sollucka-my26-privatleasing-kampanj-2026-suv-249866", "26 jun", 0, "SUV", null, null, null),
      BW("Leapmotor", "B05", "B05 Design ProMax", null, "El", 4899, 1000, "J BIL Ängelholm", "Ängelholm", "skane-lan/leapmotor-b05-design-promax-218hk-privatleasing-2026-halvkombi-392268", "23 sep", 0, "Halvkombi/sedan", null, null, {"r": 482}),
      BW("Leapmotor", "B05", "B05 Design ProMax", null, "El", 4899, 1000, "J BIL Jönköping", "Jönköping", "jonkopings-lan/leapmotor-b05-design-promax-218hk-privatleasing-2026-halvkombi-391733", "23 sep", 0, "Halvkombi/sedan", null, null, {"r": 482}),
      BW("Leapmotor", "B05", "B05 Design ProMax", null, "El", 4899, 1000, "J BIL Kristianstad", "Kristianstad", "skane-lan/leapmotor-b05-design-promax-218hk-privatleasing-2026-halvkombi-391724", "23 sep", 0, "Halvkombi/sedan", null, null, {"r": 482}),
      BW("Leapmotor", "B05", "B05 Design ProMax", null, "El", 4899, 1000, "J BIL Falkenberg", "Falkenberg", "hallands-lan/leapmotor-b05-design-promax-218hk-privatleasing-2026-halvkombi-391423", "23 sep", 0, "Halvkombi/sedan", null, null, {"r": 482}),
      BW("Leapmotor", "B05", "B05 Design ProMax", null, "El", 4899, 1000, "J BIL Lund", "Lund", "skane-lan/leapmotor-b05-design-promax-218hk-privatleasing-2026-halvkombi-391295", "23 sep", 0, "Halvkombi/sedan", null, null, {"r": 482}),
      BW("Leapmotor", "B05", "B05 Design ProMax", null, "El", 4899, 1000, "J Bil Sätra", "Skärholmen", "stockholms-lan/leapmotor-b05-design-promax-218hk-privatleasing-2026-halvkombi-391094", "23 sep", 0, "Halvkombi/sedan", null, null, {"r": 482}),
      BW("Leapmotor", "B05", "B05 Design ProMax", null, "El", 4899, 1000, "J BIL Vällingby", "Vällingby", "stockholms-lan/leapmotor-b05-design-promax-218hk-privatleasing-2026-halvkombi-391075", "23 sep", 0, "Halvkombi/sedan", null, null, {"r": 482}),
      BW("Leapmotor", "B05", "B05 Design ProMax", null, "El", 4899, 1000, "J BIL Tagene", "Hisings Kärra", "vastra-gotalands-lan/leapmotor-b05-design-promax-218hk-privatleasing-2026-halvkombi-391027", "23 sep", 0, "Halvkombi/sedan", null, null, {"r": 482}),
      BW("Leapmotor", "B05", "B05 Design ProMax", null, "El", 4899, 1000, "J BIL Täby", "Täby", "stockholms-lan/leapmotor-b05-design-promax-218hk-privatleasing-2026-halvkombi-391004", "23 sep", 0, "Halvkombi/sedan", null, null, {"r": 482}),
      BW("Leapmotor", "B05", "B05 Design ProMax", null, "El", 4899, 1000, "J BIL Haninge", "Handen", "stockholms-lan/leapmotor-b05-design-promax-218hk-privatleasing-2026-halvkombi-390999", "23 sep", 0, "Halvkombi/sedan", null, null, {"r": 482}),
      BW("Leapmotor", "B05", "B05 Design ProMax", null, "El", 4899, 1000, "J BIL Frölunda", "Västra Frölunda", "vastra-gotalands-lan/leapmotor-b05-design-promax-218hk-privatleasing-2026-halvkombi-390976", "23 sep", 0, "Halvkombi/sedan", null, null, {"r": 482}),
      BW("Leapmotor", "B05", "B05 Design ProMax", null, "El", 4899, 1000, "J BIL Väsby", "Upplands Väsby", "stockholms-lan/leapmotor-b05-design-promax-218hk-privatleasing-2026-halvkombi-390942", "23 sep", 0, "Halvkombi/sedan", null, null, {"r": 482}),
      BW("Leapmotor", "B05", "B05 Design ProMax", null, "El", 4899, 1000, "J Bil Linköping", "Linköping", "ostergotlands-lan/leapmotor-b05-design-promax-218hk-privatleasing-2026-halvkombi-390887", "23 sep", 0, "Halvkombi/sedan", null, null, {"r": 482}),
      BW("Leapmotor", "B10", "B10 ProMax Design", null, "El", 4499, 0, "Deluxe Bil AB", "Varberg", "hallands-lan/leapmotor-b10-promax-design-218hk-434km-privatleasing-4499-kr-man-2026-suv-394065", "24 sep", 0, "SUV", null, null, {"r": 434}),
      BW("Leapmotor", "B10", "B10 Design ProMax", null, "El", 4499, 1000, "J BIL Ängelholm", "Ängelholm", "skane-lan/leapmotor-b10-design-promax-218hk-privatleasing-2026-suv-392264", "23 sep", 0, "SUV", null, null, {"r": 434}),
      BW("Leapmotor", "B10", "B10 Design ProMax", null, "El", 4499, 1000, "J BIL Jönköping", "Jönköping", "jonkopings-lan/leapmotor-b10-design-promax-218hk-privatleasing-2026-suv-391732", "23 sep", 0, "SUV", null, null, {"r": 434}),
      BW("Leapmotor", "B10", "B10 Design ProMax", null, "El", 4499, 1000, "J BIL Kristianstad", "Kristianstad", "skane-lan/leapmotor-b10-design-promax-218hk-privatleasing-2026-suv-391720", "23 sep", 0, "SUV", null, null, {"r": 434}),
      BW("Leapmotor", "B10", "B10 Design ProMax", null, "El", 4499, 1000, "J BIL Falkenberg", "Falkenberg", "hallands-lan/leapmotor-b10-design-promax-218hk-privatleasing-2026-suv-391422", "23 sep", 0, "SUV", null, null, {"r": 434}),
      BW("Leapmotor", "B10", "B10 Design ProMax", null, "El", 4499, 1000, "J BIL Lund", "Lund", "skane-lan/leapmotor-b10-design-promax-218hk-privatleasing-2026-suv-391298", "23 sep", 0, "SUV", null, null, {"r": 434}),
      BW("Leapmotor", "B10", "B10 Design ProMax", null, "El", 4499, 1000, "J Bil Sätra", "Skärholmen", "stockholms-lan/leapmotor-b10-design-promax-218hk-privatleasing-2026-suv-391093", "23 sep", 0, "SUV", null, null, {"r": 434}),
      BW("Leapmotor", "B10", "B10 Design ProMax", null, "El", 4499, 1000, "J BIL Vällingby", "Vällingby", "stockholms-lan/leapmotor-b10-design-promax-218hk-privatleasing-2026-suv-391074", "23 sep", 0, "SUV", null, null, {"r": 434}),
      BW("Leapmotor", "B10", "B10 Design ProMax", null, "El", 4499, 1000, "J BIL Tagene", "Hisings Kärra", "vastra-gotalands-lan/leapmotor-b10-design-promax-218hk-privatleasing-2026-suv-391026", "23 sep", 0, "SUV", null, null, {"r": 434}),
      BW("Leapmotor", "B10", "B10 Design ProMax", null, "El", 4499, 1000, "J BIL Täby", "Täby", "stockholms-lan/leapmotor-b10-design-promax-218hk-privatleasing-2026-suv-391003", "23 sep", 0, "SUV", null, null, {"r": 434}),
      BW("Leapmotor", "B10", "B10 Design ProMax", null, "El", 4499, 1000, "J BIL Haninge", "Handen", "stockholms-lan/leapmotor-b10-design-promax-218hk-privatleasing-2026-suv-390998", "23 sep", 0, "SUV", null, null, {"r": 434}),
      BW("Leapmotor", "B10", "B10 Design ProMax", null, "El", 4499, 1000, "J BIL Frölunda", "Västra Frölunda", "vastra-gotalands-lan/leapmotor-b10-design-promax-218hk-privatleasing-2026-suv-390975", "23 sep", 0, "SUV", null, null, {"r": 434}),
      BW("Leapmotor", "B10", "B10 Design ProMax", null, "El", 4499, 1000, "J BIL Väsby", "Upplands Väsby", "stockholms-lan/leapmotor-b10-design-promax-218hk-privatleasing-2026-suv-390941", "23 sep", 0, "SUV", null, null, {"r": 434}),
      BW("Leapmotor", "B10", "B10 Design ProMax", null, "El", 4499, 1000, "J Bil Linköping", "Linköping", "ostergotlands-lan/leapmotor-b10-design-promax-218hk-privatleasing-2026-suv-390886", "23 sep", 0, "SUV", null, null, {"r": 434}),
      BW("Leapmotor", "B10", "B10 ProMax Design", null, "El", 4499, 3000, "Aros Auto AB", "Västerås", "vastmanlands-lan/leapmotor-b10-promax-design-el-218hk-privatleasing-fr-4499-2026-suv-333066", "13 aug", 0, "SUV", null, null, {"r": 434}),
      BW("Leapmotor", "B10", "B10 ProMax Räckvidd", null, "El", 4899, 0, "Bendt Bil AB", "Halmstad", "hallands-lan/leapmotor-b10-promax-rackvidd-434km-privatleasing-4-899-man-2026-suv-273126", "26 jun", 0, "SUV", null, null, {"r": 434}),
      BW("Leapmotor", "C10", "C10 EREV I", null, "El", 4499, 0, "Bendt Bil AB", "Halmstad", "hallands-lan/leapmotor-c10-erev-i-970km-rackvidd-i-privatleasing-4-499-man-2026-suv-273129", "26 jun", 0, "SUV", null, null, null),
      BW("Leapmotor", "C10", "C10 Design EREV", null, "El", 4799, 1000, "J BIL Ängelholm", "Ängelholm", "skane-lan/leapmotor-c10-design-erev-215hk-privatleasing-2026-suv-392265", "23 sep", 0, "SUV", null, null, null),
      BW("Leapmotor", "C10", "C10 Design EREV", null, "El", 4799, 1000, "J BIL Jönköping", "Jönköping", "jonkopings-lan/leapmotor-c10-design-erev-215hk-privatleasing-2026-suv-391735", "23 sep", 0, "SUV", null, null, null),
      BW("Leapmotor", "C10", "C10 Design EREV", null, "El", 4799, 1000, "J BIL Kristianstad", "Kristianstad", "skane-lan/leapmotor-c10-design-erev-215hk-privatleasing-2026-suv-391723", "23 sep", 0, "SUV", null, null, null),
      BW("Leapmotor", "C10", "C10 Design EREV", null, "El", 4799, 1000, "J BIL Falkenberg", "Falkenberg", "hallands-lan/leapmotor-c10-design-erev-215hk-privatleasing-2026-suv-391425", "23 sep", 0, "SUV", null, null, null),
      BW("Leapmotor", "C10", "C10 Design EREV", null, "El", 4799, 1000, "J BIL Lund", "Lund", "skane-lan/leapmotor-c10-design-erev-215hk-privatleasing-2026-suv-391297", "23 sep", 0, "SUV", null, null, null),
      BW("Leapmotor", "C10", "C10 Design EREV", null, "El", 4799, 1000, "J Bil Sätra", "Skärholmen", "stockholms-lan/leapmotor-c10-design-erev-215hk-privatleasing-2026-suv-391095", "23 sep", 0, "SUV", null, null, null),
      BW("Leapmotor", "C10", "C10 Design EREV", null, "El", 4799, 1000, "J BIL Vällingby", "Vällingby", "stockholms-lan/leapmotor-c10-design-erev-215hk-privatleasing-2026-suv-391076", "23 sep", 0, "SUV", null, null, null),
      BW("Leapmotor", "C10", "C10 Design EREV", null, "El", 4799, 1000, "J BIL Tagene", "Hisings Kärra", "vastra-gotalands-lan/leapmotor-c10-design-erev-215hk-privatleasing-2026-suv-391028", "23 sep", 0, "SUV", null, null, null),
      BW("Leapmotor", "C10", "C10 Design EREV", null, "El", 4799, 1000, "J BIL Täby", "Täby", "stockholms-lan/leapmotor-c10-design-erev-215hk-privatleasing-2026-suv-391005", "23 sep", 0, "SUV", null, null, null),
      BW("Leapmotor", "C10", "C10 Design EREV", null, "El", 4799, 1000, "J BIL Haninge", "Handen", "stockholms-lan/leapmotor-c10-design-erev-215hk-privatleasing-2026-suv-391000", "23 sep", 0, "SUV", null, null, null),
      BW("Leapmotor", "C10", "C10 Design EREV", null, "El", 4799, 1000, "J BIL Frölunda", "Västra Frölunda", "vastra-gotalands-lan/leapmotor-c10-design-erev-215hk-privatleasing-2026-suv-390978", "23 sep", 0, "SUV", null, null, null),
      BW("Leapmotor", "C10", "C10 Design EREV", null, "Hybrid", 4799, 1000, "J BIL Väsby", "Upplands Väsby", "stockholms-lan/leapmotor-c10-design-erev-215hk-privatleasing-2026-suv-390943", "23 sep", 0, "SUV", null, null, null),
      BW("Leapmotor", "C10", "C10 Design EREV", null, "El", 4799, 1000, "J Bil Linköping", "Linköping", "ostergotlands-lan/leapmotor-c10-design-erev-215hk-privatleasing-2026-suv-390888", "23 sep", 0, "SUV", null, null, null),
      BW("Leapmotor", "C10", "C10 EREV Design", null, "Hybrid", 4799, 3000, "Aros Auto AB", "Västerås", "vastmanlands-lan/leapmotor-c10-erev-design-215hk-970km-privatleasing-fr-4799-manad-2026-suv-333078", "13 aug", 0, "SUV", null, null, {"v": "t"}),
      BW("Leapmotor", "C10", "C10 ProMax Design", null, "El", 5499, 0, "Deluxe Bil AB", "Varberg", "hallands-lan/leapmotor-c10-promax-design-299hk-510-km-privatleasing-5499-kr-man-2026-suv-394066", "24 sep", 0, "SUV", null, null, null),
      BW("Leapmotor", "C10", "C10 Design ProMax", null, "El", 5499, 1000, "J BIL Ängelholm", "Ängelholm", "skane-lan/leapmotor-c10-design-promax-299hk-privatleasing-2026-suv-392267", "23 sep", 0, "SUV", null, null, {"r": 510}),
      BW("Leapmotor", "C10", "C10 Design ProMax", null, "El", 5499, 1000, "J BIL Jönköping", "Jönköping", "jonkopings-lan/leapmotor-c10-design-promax-299hk-privatleasing-2026-suv-391736", "23 sep", 0, "SUV", null, null, {"r": 510}),
      BW("Leapmotor", "C10", "C10 Design ProMax", null, "El", 5499, 1000, "J BIL Kristianstad", "Kristianstad", "skane-lan/leapmotor-c10-design-promax-299hk-privatleasing-2026-suv-391722", "23 sep", 0, "SUV", null, null, {"r": 510}),
      BW("Leapmotor", "C10", "C10 Design ProMax", null, "El", 5499, 1000, "J BIL Falkenberg", "Falkenberg", "hallands-lan/leapmotor-c10-design-promax-299hk-privatleasing-2026-suv-391426", "23 sep", 0, "SUV", null, null, {"r": 510}),
      BW("Leapmotor", "C10", "C10 Design ProMax", null, "El", 5499, 1000, "J BIL Lund", "Lund", "skane-lan/leapmotor-c10-design-promax-299hk-privatleasing-2026-suv-391296", "23 sep", 0, "SUV", null, null, {"r": 510}),
      BW("Leapmotor", "C10", "C10 Design ProMax", null, "El", 5499, 1000, "J Bil Sätra", "Skärholmen", "stockholms-lan/leapmotor-c10-design-promax-299hk-privatleasing-2026-suv-391096", "23 sep", 0, "SUV", null, null, {"r": 510}),
      BW("Leapmotor", "C10", "C10 Design ProMax", null, "El", 5499, 1000, "J BIL Vällingby", "Vällingby", "stockholms-lan/leapmotor-c10-design-promax-299hk-privatleasing-2026-suv-391077", "23 sep", 0, "SUV", null, null, {"r": 510}),
      BW("Leapmotor", "C10", "C10 Design ProMax", null, "El", 5499, 1000, "J BIL Tagene", "Hisings Kärra", "vastra-gotalands-lan/leapmotor-c10-design-promax-299hk-privatleasing-2026-suv-391029", "23 sep", 0, "SUV", null, null, {"r": 510}),
      BW("Leapmotor", "C10", "C10 Design ProMax", null, "El", 5499, 1000, "J BIL Täby", "Täby", "stockholms-lan/leapmotor-c10-design-promax-299hk-privatleasing-2026-suv-391006", "23 sep", 0, "SUV", null, null, {"r": 510}),
      BW("Leapmotor", "C10", "C10 Design ProMax", null, "El", 5499, 1000, "J BIL Haninge", "Handen", "stockholms-lan/leapmotor-c10-design-promax-299hk-privatleasing-2026-suv-391001", "23 sep", 0, "SUV", null, null, {"r": 510}),
      BW("Leapmotor", "C10", "C10 Design ProMax", null, "El", 5499, 1000, "J BIL Frölunda", "Västra Frölunda", "vastra-gotalands-lan/leapmotor-c10-design-promax-299hk-privatleasing-2026-suv-390977", "23 sep", 0, "SUV", null, null, {"r": 510}),
      BW("Leapmotor", "C10", "C10 Design ProMax", null, "El", 5499, 1000, "J BIL Väsby", "Upplands Väsby", "stockholms-lan/leapmotor-c10-design-promax-299hk-privatleasing-2026-suv-390945", "23 sep", 0, "SUV", null, null, {"r": 510}),
      BW("Leapmotor", "C10", "C10 Design ProMax", null, "El", 5499, 1000, "J Bil Linköping", "Linköping", "ostergotlands-lan/leapmotor-c10-design-promax-299hk-privatleasing-2026-suv-390889", "23 sep", 0, "SUV", null, null, {"r": 510}),
      BW("Leapmotor", "C10", "C10 Design ProMax", null, "El", 5799, 1000, "J BIL Vällingby", "Vällingby", "stockholms-lan/leapmotor-c10-design-promax-awd-598hk-privatleasing-2026-suv-392379", "23 sep", 0, "SUV", null, null, {"r": 437}),
      BW("Leapmotor", "C10", "C10 Design ProMax", null, "El", 5799, 1000, "J BIL Ängelholm", "Ängelholm", "skane-lan/leapmotor-c10-design-promax-awd-598hk-privatleasing-2026-suv-392266", "23 sep", 0, "SUV", null, null, {"r": 437}),
      BW("Leapmotor", "C10", "C10 Design ProMax", null, "El", 5799, 1000, "J BIL Frölunda", "Västra Frölunda", "vastra-gotalands-lan/leapmotor-c10-design-promax-awd-598hk-privatleasing-2026-suv-392158", "23 sep", 0, "SUV", null, null, {"r": 437}),
      BW("Leapmotor", "C10", "C10 Design ProMax", null, "El", 5799, 1000, "J BIL Täby", "Täby", "stockholms-lan/leapmotor-c10-design-promax-awd-598hk-privatleasing-2026-suv-391856", "23 sep", 0, "SUV", null, null, {"r": 437}),
      BW("Leapmotor", "C10", "C10 Design ProMax", null, "El", 5799, 1000, "J Bil Sätra", "Skärholmen", "stockholms-lan/leapmotor-c10-design-promax-awd-598hk-privatleasing-2026-suv-391778", "23 sep", 0, "SUV", null, null, {"r": 437}),
      BW("Leapmotor", "C10", "C10 Design ProMax", null, "El", 5799, 1000, "J BIL Jönköping", "Jönköping", "jonkopings-lan/leapmotor-c10-design-promax-awd-598hk-privatleasing-2026-suv-391734", "23 sep", 0, "SUV", null, null, {"r": 437}),
      BW("Leapmotor", "C10", "C10 Design ProMax", null, "El", 5799, 1000, "J BIL Kristianstad", "Kristianstad", "skane-lan/leapmotor-c10-design-promax-awd-598hk-privatleasing-2026-suv-391721", "23 sep", 0, "SUV", null, null, {"r": 437}),
      BW("Leapmotor", "C10", "C10 Design ProMax", null, "El", 5799, 1000, "J Bil Linköping", "Linköping", "ostergotlands-lan/leapmotor-c10-design-promax-awd-598hk-privatleasing-2026-suv-391601", "23 sep", 0, "SUV", null, null, {"r": 437}),
      BW("Leapmotor", "C10", "C10 Design ProMax", null, "El", 5799, 1000, "J BIL Tagene", "Hisings Kärra", "vastra-gotalands-lan/leapmotor-c10-design-promax-awd-598hk-privatleasing-2026-suv-391436", "23 sep", 0, "SUV", null, null, {"r": 437}),
      BW("Leapmotor", "C10", "C10 Design ProMax", null, "El", 5799, 1000, "J BIL Falkenberg", "Falkenberg", "hallands-lan/leapmotor-c10-design-promax-awd-598hk-privatleasing-2026-suv-391424", "23 sep", 0, "SUV", null, null, {"r": 437}),
      BW("Leapmotor", "C10", "C10 Design ProMax", null, "El", 5799, 1000, "J BIL Lund", "Lund", "skane-lan/leapmotor-c10-design-promax-awd-598hk-privatleasing-2026-suv-391294", "23 sep", 0, "SUV", null, null, {"r": 437}),
      BW("Leapmotor", "C10", "C10 Design ProMax", null, "El", 5799, 1000, "J BIL Haninge", "Handen", "stockholms-lan/leapmotor-c10-design-promax-awd-598hk-privatleasing-2026-suv-391261", "23 sep", 0, "SUV", null, null, {"r": 437}),
      BW("Leapmotor", "C10", "C10 Design ProMax", null, "El", 5799, 1000, "J BIL Väsby", "Upplands Väsby", "stockholms-lan/leapmotor-c10-design-promax-awd-598hk-privatleasing-2026-suv-390944", "23 sep", 0, "SUV", null, null, {"r": 437}),
      BW("Leapmotor", "T03", "T03 Design 100", null, "El", 3199, 0, "Deluxe Bil AB", "Varberg", "hallands-lan/leapmotor-t03-design-100-el-privatleasing-3199-kr-man-2026-halvkombi-394064", "24 sep", 0, "Halvkombi/sedan", null, null, {"r": 265}),
      BW("Leapmotor", "T03", "T03 Design", null, "El", 3199, 1000, "J BIL Vällingby", "Vällingby", "stockholms-lan/leapmotor-t03-design-privatleasing-2026-halvkombi-392378", "23 sep", 0, "Halvkombi/sedan", null, null, {"r": 265}),
      BW("Leapmotor", "T03", "T03 Design", null, "El", 3199, 1000, "J BIL Ängelholm", "Ängelholm", "skane-lan/leapmotor-t03-design-privatleasing-2026-halvkombi-392263", "23 sep", 0, "Halvkombi/sedan", null, null, {"r": 265}),
      BW("Leapmotor", "T03", "T03 Design", null, "El", 3199, 1000, "J BIL Frölunda", "Västra Frölunda", "vastra-gotalands-lan/leapmotor-t03-design-privatleasing-2026-halvkombi-392157", "23 sep", 0, "Halvkombi/sedan", null, null, {"r": 265}),
      BW("Leapmotor", "T03", "T03 Design", null, "El", 3199, 1000, "J BIL Täby", "Täby", "stockholms-lan/leapmotor-t03-design-privatleasing-2026-halvkombi-391855", "23 sep", 0, "Halvkombi/sedan", null, null, {"r": 265}),
      BW("Leapmotor", "T03", "T03 Design", null, "El", 3199, 1000, "J Bil Sätra", "Skärholmen", "stockholms-lan/leapmotor-t03-design-privatleasing-2026-halvkombi-391777", "23 sep", 0, "Halvkombi/sedan", null, null, {"r": 265}),
      BW("Leapmotor", "T03", "T03 Design", null, "El", 3199, 1000, "J BIL Jönköping", "Jönköping", "jonkopings-lan/leapmotor-t03-design-privatleasing-2026-halvkombi-391731", "23 sep", 0, "Halvkombi/sedan", null, null, {"r": 265}),
      BW("Leapmotor", "T03", "T03 Design", null, "El", 3199, 1000, "J BIL Kristianstad", "Kristianstad", "skane-lan/leapmotor-t03-design-privatleasing-2026-halvkombi-391719", "23 sep", 0, "Halvkombi/sedan", null, null, {"r": 265}),
      BW("Leapmotor", "T03", "T03 Design", null, "El", 3199, 1000, "J Bil Linköping", "Linköping", "ostergotlands-lan/leapmotor-t03-design-privatleasing-2026-halvkombi-391600", "23 sep", 0, "Halvkombi/sedan", null, null, {"r": 265}),
      BW("Leapmotor", "T03", "T03 Design", null, "El", 3199, 1000, "J BIL Tagene", "Hisings Kärra", "vastra-gotalands-lan/leapmotor-t03-design-privatleasing-2026-halvkombi-391435", "23 sep", 0, "Halvkombi/sedan", null, null, {"r": 265}),
      BW("Leapmotor", "T03", "T03 Design", null, "El", 3199, 1000, "J BIL Falkenberg", "Falkenberg", "hallands-lan/leapmotor-t03-design-privatleasing-2026-halvkombi-391421", "23 sep", 0, "Halvkombi/sedan", null, null, {"r": 265}),
      BW("Leapmotor", "T03", "T03 Design", null, "El", 3199, 1000, "J BIL Lund", "Lund", "skane-lan/leapmotor-t03-design-privatleasing-2026-halvkombi-391291", "23 sep", 0, "Halvkombi/sedan", null, null, {"r": 265}),
      BW("Leapmotor", "T03", "T03 Design", null, "El", 3199, 1000, "J BIL Haninge", "Handen", "stockholms-lan/leapmotor-t03-design-privatleasing-2026-halvkombi-391260", "23 sep", 0, "Halvkombi/sedan", null, null, {"r": 265}),
      BW("Leapmotor", "T03", "T03 Design", null, "El", 3199, 1000, "J BIL Väsby", "Upplands Väsby", "stockholms-lan/leapmotor-t03-design-privatleasing-2026-halvkombi-390940", "23 sep", 0, "Halvkombi/sedan", null, null, {"r": 265}),
      BW("Lynk & Co", "01", "01 Core", null, "Laddhybrid", 4895, 0, "Bilia Jägersro - Volvo", "Malmö", "skane-lan/lynk-co-01-core-privatleasing-fran-4895-kr-man-2025-crossover-418584", "10 okt", 0, "SUV", null, null, null),
      BW("MG", "4 EV Urban", "4 EV Urban 43 kWh", null, "El", 2995, 1000, "Niemi Bil Uppsala - Begagnat", "Uppsala", "uppsala-lan/mg-4-ev-urban-43-kwh-kampanj-privatleasing-2995kr-man-2026-halvkombi-394845", "25 sep", 0, "Halvkombi/sedan", null, null, null),
      BW("MINI", "Aceman", "Aceman E Blackyard", null, "El", 4795, 1000, "Förenade Bil i Malmö", "Malmö", "skane-lan/mini-aceman-e-blackyard-privatleasing-fran-4-795-kr-man-2026-suv-368141", "7 sep", 0, "SUV", null, null, {"t": "2027-02-28", "a": "f"}),
      BW("MINI", "Cooper", "Cooper S 3-dörrar", null, "Bensin", 2995, 1000, "Bilia Mölndal - BMW MINI", "Mölndal", "vastra-gotalands-lan/mini-cooper-s-3-dorrar-privatleasing-kampanj-fran-2995kr-man-2026-halvkombi-472698", "17 nov", 0, "Halvkombi/sedan", null, null, {"v": "t", "a": "f"}),
      BW("MINI", "Cooper", "Cooper S", null, "Bensin", 2995, 0, "Förenade Bil i Malmö", "Malmö", "skane-lan/mini-cooper-s-privatleasing-fran-2-995-kr-man-2026-halvkombi-333176", "13 aug", 0, "Halvkombi/sedan", null, null, {"t": "2026-12-31"}),
      BW("MINI", "Cooper", "Cooper S 5-dörrar", null, "Bensin", 3195, 1000, "Bilia Mölndal - BMW MINI", "Mölndal", "vastra-gotalands-lan/mini-cooper-s-5-dorrar-privatleasing-kampanj-fran-3195kr-man-2026-halvkombi-472699", "17 nov", 0, "Halvkombi/sedan", null, null, {"v": "t", "a": "f"}),
      BW("MINI", "Cooper", "Cooper E Blackyard", null, "El", 4095, 1000, "Förenade Bil i Malmö", "Malmö", "skane-lan/mini-cooper-e-blackyard-privatleasing-fran-4-095kr-man-2026-halvkombi-368140", "7 sep", 0, "Halvkombi/sedan", null, null, {"v": "t", "a": "f"}),
      BW("MINI", "Cooper", "Cooper 0% E", null, "El", 4644, 1000, "Holmgrens Bil Värnamo", "Värnamo", "jonkopings-lan/mini-cooper-0-e-paul-smith-edition-paket-m-privatleasing-fr-4-2027-halvkombi-465189", "11 nov", 0, "Halvkombi/sedan", null, null, {"a": "r", "r": 293}),
      BW("MINI", "Cooper", "Cooper 0% E", null, "El", 4644, 1000, "Holmgrens Bil Norrköping", "Östergötland", "ostergotlands-lan/mini-cooper-0-e-paul-smith-edition-paket-m-privatleasing-fr-4-2027-halvkombi-465157", "11 nov", 0, "Halvkombi/sedan", null, null, {"a": "r", "r": 293}),
      BW("MINI", "Cooper", "Cooper 0% E", null, "El", 4644, 1000, "Holmgrens Bil AB Kalmar", "Kalmar", "kalmar-lan/mini-cooper-0-e-paul-smith-edition-paket-m-privatleasing-fr-4-2027-halvkombi-464985", "11 nov", 0, "Halvkombi/sedan", null, null, {"a": "r", "r": 293}),
      BW("MINI", "Cooper", "Cooper 0% E", null, "El", 4644, 1000, "Holmgrens Bil Jönköping", "Jönköping", "jonkopings-lan/mini-cooper-0-e-paul-smith-edition-paket-m-privatleasing-fr-4-2027-halvkombi-464932", "11 nov", 0, "Halvkombi/sedan", null, null, {"a": "r", "r": 293}),
      BW("MINI", "Cooper", "Cooper 0% E", null, "El", 4644, 1000, "Holmgrens Bil AB Skövde", "Västra Götaland", "vastra-gotalands-lan/mini-cooper-0-e-paul-smith-edition-paket-m-privatleasing-fr-4-2027-halvkombi-464586", "11 nov", 0, "Halvkombi/sedan", null, null, {"a": "r", "r": 293}),
      BW("MINI", "Countryman", "Countryman S Essential", null, "Bensin", 3795, 1000, "Förenade Bil i Malmö", "Malmö", "skane-lan/mini-countryman-s-essential-trim-paket-xs-privatleasing-fran-3795-kr-man-2026-halvkombi-370173", "8 sep", 0, "Halvkombi/sedan", null, null, {"v": "t", "a": "f"}),
      BW("MINI", "Countryman", "Countryman E", null, "El", 4595, 1000, "Bilia Mölndal - BMW MINI", "Mölndal", "vastra-gotalands-lan/mini-countryman-e-privatleasing-kampanj-blackyard-edition-2027-suv-417089", "10 okt", 0, "SUV", null, null, {"v": "t"}),
      BW("Mazda", "2", "2 Hybrid Centre", null, "Hybrid", 4390, 0, "Höglunds Bil AB, Norrtälje", "Norrtälje", "stockholms-lan/mazda-2-hybrid-centre-line-privatleasing-4390-kr-man-2025-halvkombi-328276", "13 aug", 0, "Halvkombi/sedan", null, null, null),
      BW("Mazda", "CX-30", "CX-30 2.5 Centre", null, "Bensin", 5074, 0, "Höglunds Bil AB, Norrtälje", "Norrtälje", "stockholms-lan/mazda-cx-30-2-5-centre-line-privatleasing-5074-kr-man-2026-suv-328290", "13 aug", 0, "SUV", null, null, null),
      BW("Mazda", "CX-60", "CX-60 PHEV 2,5", null, "Laddhybrid", 8344, 2000, "Uppsala Bilgalleri AB", "Uppsala", "uppsala-lan/mazda-cx-60-phev-2-5-327-hk-exclusive-line-privatleasing-m-serv-2026-suv-328393", "13 aug", 0, "SUV", null, null, null),
      BW("Mercedes-Benz", "A-Klass", "Mercedes A250 e AMG", null, "Hybrid", 4995, 1500, "Höglunds Bil AB, Norrtälje", "Norrtälje", "stockholms-lan/mercedes-a250-e-amg-night-edition-privatleasing-kampanj-4995kr-man-2027-halvkombi-466669", "12 nov", 0, "Halvkombi/sedan", null, null, {"t": "2026-12-31", "a": "f"}),
      BW("Mercedes-Benz", "A-Klass", "Mercedes A250 e", null, "Hybrid", 4995, 1500, "Landrins Bil Västerås Hässlö", "Västerås", "vastmanlands-lan/mercedes-a250-e-privatleasing-kampanj-4995kr-man-2026-halvkombi-466044", "12 nov", 0, "Halvkombi/sedan", null, null, null),
      BW("Mercedes-Benz", "CLA", "Mercedes CLA250", "cla", "El", 5995, 0, "Hedin Automotive Mercedes-Benz Hisings-kärra", "Hisings Kärra", "vastra-gotalands-lan/mercedes-cla250-privatleasing-fr-5995-man-2026-sedan-439424", "22 okt", 0, "Halvkombi/sedan", null, null, null),
      BW("Mercedes-Benz", "CLA", "Mercedes CLA250 Shooting Brake", "cla", "El", 6295, 1500, "Veho Bil AB Karlstad", "Karlstad", "varmlands-lan/mercedes-cla250-shooting-brake-privatleasing-761km-2026-kombi-269492", "26 jun", 0, "Kombi", null, null, null),
      BW("Mercedes-Benz", "CLA", "Mercedes CLA250 Shooting Brake", "cla", "El", 6295, 1500, "Veho Bil AB Smista", "Segeltorp", "stockholms-lan/mercedes-cla250-shooting-brake-privatleasing-761km-2026-kombi-252825", "26 jun", 0, "Kombi", null, null, null),
      BW("Mercedes-Benz", "CLA", "Mercedes CLA350 4M Shooting", "cla", "El", 6995, 1500, "Veho Bil AB Karlstad", "Karlstad", "varmlands-lan/mercedes-cla350-4m-shooting-brake-privatleasing-761km-2026-sportkupe-269508", "26 jun", 0, "Halvkombi/sedan", null, null, null),
      BW("Mercedes-Benz", "E-Klass", "Mercedes E300 e Kombi", null, "Hybrid", 7995, 0, "Landrins Bil Västervik", "Västervik", "kalmar-lan/mercedes-e300-e-kombi-amg-advanced-edition-privatleasing-2025-kombi-265072", "26 jun", 0, "Kombi", null, null, null),
      BW("Mercedes-Benz", "EQE", "Mercedes EQE350+", null, "El", 6000, 0, "Hedin Automotive Mercedes-Benz Uddevalla", "Uddevalla", "vastra-gotalands-lan/mercedes-eqe350-plus-privatleasing-fr-6000kr-man-nov-dec-ut-lagerbi-2026-sedan-479960", "24 nov", 0, "Halvkombi/sedan", null, null, {"v": "t"}),
      BW("Mercedes-Benz", "EQE", "Mercedes EQE350+ AMG", null, "El", 7695, 1500, "Veho Bil AB Karlstad", "Karlstad", "varmlands-lan/mercedes-eqe350-plus-amg-privatleasing-kampanj-690km-rack-2025-sedan-269516", "26 jun", 0, "Halvkombi/sedan", null, null, null),
      BW("Mercedes-Benz", "GLA", "Mercedes GLA250+ electric Advanced", null, "El", 5495, 0, "Landrins Bil Västervik", "Västervik", "kalmar-lan/mercedes-gla250-plus-electric-advanced-paket-plus-privatleasing-54-2027-suv-452804", "3 nov", 0, "SUV", null, null, {"r": 656}),
      BW("Mercedes-Benz", "GLA", "Mercedes GLA250+ Beställning", null, "El", 5495, 0, "Veho Bil AB Karlstad", "Karlstad", "varmlands-lan/mercedes-gla250-plus-bestallning-privatleasing-fr-5495kr-m-2027-suv-343875", "20 aug", 0, "SUV", null, null, null),
      BW("Mercedes-Benz", "GLA", "Mercedes GLA250+ Electric Advanced", null, "El", 5495, 0, "Råbergs Bil, Karlskrona", "Karlskrona", "blekinge-lan/mercedes-gla250-plus-electric-advanced-edition-privatleasing-2027-suv-336922", "15 aug", 0, "SUV", null, null, null),
      BW("Mercedes-Benz", "GLA", "Mercedes GLA250+ Electric Advanced", null, "El", 5495, 0, "Veho Bil AB Uppsala", "Uppsala", "uppsala-lan/mercedes-gla250-plus-electric-advanced-edition-privatleasing-2027-suv-320042", "6 aug", 0, "SUV", null, null, {"r": 657}),
      BW("Mercedes-Benz", "GLA", "Mercedes GLA250+", null, "El", 5495, 1500, "Hedin Automotive Mercedes-Benz Sisjön", "Västra Frölunda", "vastra-gotalands-lan/mercedes-gla250-plus-privatleasing-fran-5495-2027-suv-313289", "30 jul", 0, "SUV", null, null, null),
      BW("Mercedes-Benz", "GLA", "Mercedes GLA350 4MATIC", null, "El", 6295, 1500, "Hedin Automotive Mercedes-Benz Sisjön", "Västra Frölunda", "vastra-gotalands-lan/mercedes-gla350-4matic-privatleasing-fran-6295-2027-suv-313288", "30 jul", 0, "SUV", null, null, null),
      BW("Mercedes-Benz", "GLA", "Mercedes GLA350 4Matic Beställning", null, "El", 6395, 0, "Veho Bil AB Karlstad", "Karlstad", "varmlands-lan/mercedes-gla350-4matic-bestallning-privatleasing-fr-6395kr-man-2027-suv-343876", "20 aug", 0, "SUV", null, null, null),
      BW("Mercedes-Benz", "GLB", "Mercedes GLB250+", "glb", "El", 5495, 1500, "Veho Bil AB Karlstad", "Karlstad", "varmlands-lan/mercedes-glb250-plus-privatleasing-5495kr-man-630km-2026-suv-269500", "26 jun", 0, "SUV", null, null, {"r": 631}),
      BW("Mercedes-Benz", "GLB", "Mercedes GLB350 4Matic", "glb", "El", 5995, 1500, "Veho Bil AB Karlstad", "Karlstad", "varmlands-lan/mercedes-glb350-4matic-privatleasing-5995kr-man-613km-2026-suv-269499", "26 jun", 0, "SUV", null, null, {"r": 631}),
      BW("Mercedes-Benz", "GLB", "Mercedes GLB250+", "glb", "El", 6295, 1500, "Veho Bil AB Smista", "Segeltorp", "stockholms-lan/mercedes-glb250-plus-privatleasing-fr-6295kr-man-630km-2026-suv-252829", "26 jun", 0, "SUV", null, null, {"r": 631}),
      BW("Mercedes-Benz", "GLB", "Mercedes GLB250+", "glb", "El", 6495, 1500, "Veho Bil AB Karlstad", "Karlstad", "varmlands-lan/mercedes-glb250-plus-privatleasing-fr-6495kr-man-630km-2026-suv-269505", "26 jun", 0, "SUV", null, null, {"r": 631}),
      BW("Mercedes-Benz", "GLB", "Mercedes GLB250+ Advanced Edition", "glb", "El", 6495, 0, "Landrins Bil Västervik", "Västervik", "kalmar-lan/mercedes-glb250-plus-advanced-edition-privatleasing-2026-suv-265068", "26 jun", 0, "SUV", null, null, null),
      BW("Mercedes-Benz", "GLB", "Mercedes GLB220 4MATIC Advanced", "glb", "Bensin", 6595, 1500, "Höglunds Bil AB, Norrtälje", "Norrtälje", "stockholms-lan/mercedes-glb220-4matic-advanced-edition-privatleasing-fran-6595kr-man-2027-suv-478739", "23 nov", 0, "SUV", null, null, {"t": "2026-12-31", "a": "f"}),
      BW("Mercedes-Benz", "GLB", "Mercedes GLB350 4Matic", "glb", "El", 6795, 1500, "Veho Bil AB Smista", "Segeltorp", "stockholms-lan/mercedes-glb350-4matic-privatleasing-fr-6795kr-man-613km-2026-suv-252827", "26 jun", 0, "SUV", null, null, {"r": 631}),
      BW("Mercedes-Benz", "GLB", "Mercedes GLB350 4Matic", "glb", "El", 6995, 1500, "Veho Bil AB Karlstad", "Karlstad", "varmlands-lan/mercedes-glb350-4matic-privatleasing-fr-6995kr-man-613km-2026-suv-269501", "26 jun", 0, "SUV", null, null, {"r": 631}),
      BW("Mercedes-Benz", "GLB", "Mercedes GLB350 4MATIC Advanced", "glb", "El", 6995, 0, "Landrins Bil Västervik", "Västervik", "kalmar-lan/mercedes-glb350-4matic-advanced-edition-privatleasing-2026-suv-265019", "26 jun", 0, "SUV", null, null, null),
      BW("Mercedes-Benz", "GLC", "Mercedes GLC400 Matic", "glc", "El", 8495, 1500, "Veho Bil AB Smista", "Segeltorp", "stockholms-lan/mercedes-glc400-matic-privatleasing-fr-8495kr-man-2026-suv-252819", "26 jun", 0, "SUV", null, null, null),
      BW("Mercedes-Benz", "GLC", "Mercedes GLC400 Matic", "glc", "El", 8695, 1500, "Veho Bil AB Karlstad", "Karlstad", "varmlands-lan/mercedes-glc400-matic-privatleasing-fr-8695kr-man-2026-suv-269512", "26 jun", 0, "SUV", null, null, null),
      BW("Mitsubishi", "Outlander", "Outlander Invite PHEV", null, "Laddhybrid", 3999, 1000, "J BIL Ängelholm", "Ängelholm", "skane-lan/mitsubishi-outlander-invite-phev-4wd-privatleasing-2026-suv-376959", "14 sep", 0, "SUV", null, null, null),
      BW("Mitsubishi", "Outlander", "Outlander Invite PHEV", null, "Laddhybrid", 3999, 1000, "J BIL Jönköping", "Jönköping", "jonkopings-lan/mitsubishi-outlander-invite-phev-4wd-privatleasing-2026-suv-376818", "14 sep", 0, "SUV", null, null, null),
      BW("Mitsubishi", "Outlander", "Outlander Invite PHEV", null, "Laddhybrid", 3999, 1000, "J BIL Täby", "Täby", "stockholms-lan/mitsubishi-outlander-invite-phev-4wd-privatleasing-2026-suv-270328", "26 jun", 0, "SUV", null, null, null),
      BW("Mitsubishi", "Outlander", "Outlander Invite PHEV", null, "Laddhybrid", 3999, 1000, "J Bil Sätra", "Skärholmen", "stockholms-lan/mitsubishi-outlander-invite-phev-4wd-privatleasing-2026-suv-268777", "26 jun", 0, "SUV", null, null, null),
      BW("Mitsubishi", "Outlander", "Outlander Invite PHEV", null, "Laddhybrid", 3999, 1000, "J BIL Vällingby", "Vällingby", "stockholms-lan/mitsubishi-outlander-invite-phev-4wd-privatleasing-2026-suv-254385", "26 jun", 0, "SUV", null, null, null),
      BW("Mitsubishi", "Outlander", "Outlander Invite PHEV", null, "Laddhybrid", 3999, 1000, "J BIL Tagene", "Hisings Kärra", "vastra-gotalands-lan/mitsubishi-outlander-invite-phev-4wd-privatleasing-2026-suv-251955", "26 jun", 0, "SUV", null, null, null),
      BW("Mitsubishi", "Outlander", "Outlander Invite PHEV", null, "Laddhybrid", 3999, 1000, "J BIL Väsby", "Upplands Väsby", "stockholms-lan/mitsubishi-outlander-invite-phev-4wd-privatleasing-2026-suv-250032", "26 jun", 0, "SUV", null, null, null),
      BW("Mitsubishi", "Outlander", "Outlander Invite PHEV", null, "Laddhybrid", 3999, 1000, "J BIL Haninge", "Handen", "stockholms-lan/mitsubishi-outlander-invite-phev-4wd-privatleasing-2026-suv-248983", "26 jun", 0, "SUV", null, null, null),
      BW("Mitsubishi", "Outlander", "Outlander Invite PHEV", null, "Laddhybrid", 3999, 1000, "J BIL Frölunda", "Västra Frölunda", "vastra-gotalands-lan/mitsubishi-outlander-invite-phev-4wd-privatleasing-2026-suv-245104", "26 jun", 0, "SUV", null, null, null),
      BW("Mitsubishi", "Outlander", "Outlander Intense PHEV", null, "Laddhybrid", 4399, 1000, "J BIL Ängelholm", "Ängelholm", "skane-lan/mitsubishi-outlander-intense-phev-4wd-privatleasing-2026-suv-376960", "14 sep", 0, "SUV", null, null, null),
      BW("Mitsubishi", "Outlander", "Outlander Intense PHEV", null, "Laddhybrid", 4399, 1000, "J BIL Jönköping", "Jönköping", "jonkopings-lan/mitsubishi-outlander-intense-phev-4wd-privatleasing-2026-suv-376817", "14 sep", 0, "SUV", null, null, null),
      BW("Mitsubishi", "Outlander", "Outlander Intense PHEV", null, "Laddhybrid", 4399, 1000, "J BIL Täby", "Täby", "stockholms-lan/mitsubishi-outlander-intense-phev-4wd-privatleasing-2026-suv-270327", "26 jun", 0, "SUV", null, null, null),
      BW("Mitsubishi", "Outlander", "Outlander Intense PHEV", null, "Laddhybrid", 4399, 1000, "J Bil Sätra", "Skärholmen", "stockholms-lan/mitsubishi-outlander-intense-phev-4wd-privatleasing-2026-suv-268772", "26 jun", 0, "SUV", null, null, null),
      BW("Mitsubishi", "Outlander", "Outlander Intense PHEV", null, "Laddhybrid", 4399, 1000, "J BIL Vällingby", "Vällingby", "stockholms-lan/mitsubishi-outlander-intense-phev-4wd-privatleasing-2026-suv-254384", "26 jun", 0, "SUV", null, null, null),
      BW("Mitsubishi", "Outlander", "Outlander Intense PHEV", null, "Laddhybrid", 4399, 1000, "J BIL Tagene", "Hisings Kärra", "vastra-gotalands-lan/mitsubishi-outlander-intense-phev-4wd-privatleasing-2026-suv-251953", "26 jun", 0, "SUV", null, null, null),
      BW("Mitsubishi", "Outlander", "Outlander Intense PHEV", null, "Laddhybrid", 4399, 1000, "J BIL Väsby", "Upplands Väsby", "stockholms-lan/mitsubishi-outlander-intense-phev-4wd-privatleasing-2026-suv-250029", "26 jun", 0, "SUV", null, null, null),
      BW("Mitsubishi", "Outlander", "Outlander Intense PHEV", null, "Laddhybrid", 4399, 1000, "J BIL Haninge", "Handen", "stockholms-lan/mitsubishi-outlander-intense-phev-4wd-privatleasing-2026-suv-248981", "26 jun", 0, "SUV", null, null, null),
      BW("Mitsubishi", "Outlander", "Outlander Intense PHEV", null, "Laddhybrid", 4399, 1000, "J BIL Frölunda", "Västra Frölunda", "vastra-gotalands-lan/mitsubishi-outlander-intense-phev-4wd-privatleasing-2026-suv-245100", "26 jun", 0, "SUV", null, null, null),
      BW("Mitsubishi", "Outlander", "Outlander Instyle PHEV", null, "Laddhybrid", 4599, 1000, "J BIL Ängelholm", "Ängelholm", "skane-lan/mitsubishi-outlander-instyle-phev-4wd-privatleasing-2026-suv-376966", "14 sep", 0, "SUV", null, null, null),
      BW("Mitsubishi", "Outlander", "Outlander Instyle PHEV", null, "Laddhybrid", 4599, 1000, "J BIL Jönköping", "Jönköping", "jonkopings-lan/mitsubishi-outlander-instyle-phev-4wd-privatleasing-2026-suv-376824", "14 sep", 0, "SUV", null, null, null),
      BW("Mitsubishi", "Outlander", "Outlander Instyle PHEV", null, "Laddhybrid", 4599, 1000, "J BIL Täby", "Täby", "stockholms-lan/mitsubishi-outlander-instyle-phev-4wd-privatleasing-2026-suv-270698", "26 jun", 0, "SUV", null, null, null),
      BW("Mitsubishi", "Outlander", "Outlander Instyle PHEV", null, "Laddhybrid", 4599, 1000, "J Bil Sätra", "Skärholmen", "stockholms-lan/mitsubishi-outlander-instyle-phev-4wd-privatleasing-2026-suv-268961", "26 jun", 0, "SUV", null, null, null),
      BW("Mitsubishi", "Outlander", "Outlander Instyle PHEV", null, "Laddhybrid", 4599, 1000, "J BIL Vällingby", "Vällingby", "stockholms-lan/mitsubishi-outlander-instyle-phev-4wd-privatleasing-2026-suv-254642", "26 jun", 0, "SUV", null, null, null),
      BW("Mitsubishi", "Outlander", "Outlander Instyle PHEV", null, "Laddhybrid", 4599, 1000, "J BIL Tagene", "Hisings Kärra", "vastra-gotalands-lan/mitsubishi-outlander-instyle-phev-4wd-privatleasing-2026-suv-252180", "26 jun", 0, "SUV", null, null, null),
      BW("Mitsubishi", "Outlander", "Outlander Instyle PHEV", null, "Laddhybrid", 4599, 1000, "J BIL Väsby", "Upplands Väsby", "stockholms-lan/mitsubishi-outlander-instyle-phev-4wd-privatleasing-2026-suv-250161", "26 jun", 0, "SUV", null, null, null),
      BW("Mitsubishi", "Outlander", "Outlander Instyle PHEV", null, "Laddhybrid", 4599, 1000, "J BIL Haninge", "Handen", "stockholms-lan/mitsubishi-outlander-instyle-phev-4wd-privatleasing-2026-suv-249097", "26 jun", 0, "SUV", null, null, null),
      BW("Mitsubishi", "Outlander", "Outlander Instyle PHEV", null, "Laddhybrid", 4599, 1000, "J BIL Frölunda", "Västra Frölunda", "vastra-gotalands-lan/mitsubishi-outlander-instyle-phev-4wd-privatleasing-2026-suv-245672", "26 jun", 0, "SUV", null, null, null),
      BW("Nissan", "Juke", "Juke DIG-T 114 hk", "juke", "Bensin", 2995, 1000, "Bilia Haninge - Volvo", "Handen", "stockholms-lan/nissan-juke-dig-t-114-hk-at-acenta-privatleasing-kampanj-2026-suv-495618", "7 dec", 0, "SUV", null, null, {"v": "t", "vp": 231}),
      BW("Nissan", "Juke", "Juke 1.0 DIG-T", "juke", "Bensin", 2995, 1000, "Bilia Nacka - Volvo", "Nacka", "stockholms-lan/nissan-juke-1-0-dig-t-114-acenta-aut-privatleasing-kampanj-2025-suv-332811", "13 aug", 0, "SUV", null, null, {"t": "2026-09-30"}),
      BW("Nissan", "Leaf", "Leaf Engage 52 kWh", null, "El", 3995, 0, "Bilia Haninge - Volvo", "Handen", "stockholms-lan/nissan-leaf-engage-52-kwh-privatleasing-2026-halvkombi-495615", "7 dec", 0, "Halvkombi/sedan", null, null, null),
      BW("Nissan", "Leaf", "Leaf 52kwh Engage", null, "El", 3995, 1000, "Hedin Automotive Nissan Mölndal", "Mölndal", "vastra-gotalands-lan/nissan-leaf-52kwh-engage-privatleasing-fr-3995kr-man-2026-halvkombi-428512", "14 okt", 0, "Halvkombi/sedan", null, null, {"r": 445}),
      BW("Nissan", "Leaf", "Leaf ADVANCE 52 kWh", null, "El", 3995, 0, "Hedin Automotive Alingsås Öst", "Alingsås", "vastra-gotalands-lan/nissan-leaf-advance-52-kwh-privatleasing-fran-3995kr-man-2026-halvkombi-409973", "7 okt", 0, "Halvkombi/sedan", null, null, null),
      BW("Nissan", "Leaf", "Leaf Evolve 75 kWh", null, "El", 3995, 0, "Hedin Automotive Alingsås Öst", "Alingsås", "vastra-gotalands-lan/nissan-leaf-evolve-75-kwh-privatleasing-fran-3995kr-man-2026-halvkombi-409975", "7 okt", 0, "Halvkombi/sedan", null, null, null),
      BW("Nissan", "Leaf", "Leaf 52 kWh Engage", null, "El", 3995, 3000, "Bilia Nacka - Volvo", "Nacka", "stockholms-lan/nissan-leaf-52-kwh-engage-privatleasing-kampanj-2026-halvkombi-403565", "2 okt", 0, "Halvkombi/sedan", null, null, {"t": "2026-12-31"}),
      BW("Nissan", "Leaf", "Leaf", null, "El", 3995, 1000, "Landrins Bil Västerås Hälla", "Västerås", "vastmanlands-lan/nissan-leaf-privatleasing-52-kwh-engage-2027-halvkombi-402811", "1 okt", 0, "Halvkombi/sedan", null, null, {"t": "2026-12-31", "r": 451}),
      BW("Nissan", "Leaf", "Leaf 52kWh", null, "El", 4095, 1000, "Hedin Automotive Nissan Mölndal", "Mölndal", "vastra-gotalands-lan/nissan-leaf-52kwh-privatleasing-fr-4095kr-man-2026-halvkombi-238602", "24 jun", 0, "Halvkombi/sedan", null, null, {"r": 445}),
      BW("Nissan", "Leaf", "Leaf 52kwh Advance", null, "El", 4395, 0, "RA Motor AB - Kungsängen", "Kungsängen", "stockholms-lan/nissan-leaf-52kwh-advance-privatleasing-2027-halvkombi-481380", "25 nov", 0, "Halvkombi/sedan", null, null, null),
      BW("Nissan", "Leaf", "Leaf", null, "El", 4695, 1000, "Landrins Bil Västerås Hälla", "Västerås", "vastmanlands-lan/nissan-leaf-privatleasing-75-kwh-engage-2027-halvkombi-402809", "1 okt", 0, "Halvkombi/sedan", null, null, {"t": "2026-12-31", "r": 622}),
      BW("Nissan", "Leaf", "Leaf 75kwh Engage", null, "El", 4695, 0, "Hedin Automotive Trollhättan Bilvaruhuset", "Trollhättan", "vastra-gotalands-lan/nissan-leaf-75kwh-engage-privatleasing-fr-4695kr-man-2026-halvkombi-289862", "7 jul", 0, "Halvkombi/sedan", null, null, null),
      BW("Nissan", "Leaf", "Leaf 75kwh Engage", null, "El", 5040, 0, "RA Motor AB - Kungsängen", "Kungsängen", "stockholms-lan/nissan-leaf-75kwh-engage-privatleasing-2026-halvkombi-427983", "14 okt", 0, "Halvkombi/sedan", null, null, {"v": "t"}),
      BW("Nissan", "Leaf", "Leaf 75kwh EVOLVE", null, "El", 5503, 1000, "RA Motor AB - Kungsängen", "Kungsängen", "stockholms-lan/nissan-leaf-75kwh-evolve-privatleasing-kampanj-2027-halvkombi-481381", "25 nov", 0, "Halvkombi/sedan", null, null, {"r": 611}),
      BW("Nissan", "Micra", "Micra Advance 52 kWh", "micra", "El", 4595, 0, "Bilia Haninge - Volvo", "Handen", "stockholms-lan/nissan-micra-advance-52-kwh-privatleasing-2026-halvkombi-495623", "7 dec", 0, "Halvkombi/sedan", null, null, {"v": "t", "vp": 438}),
      BW("Nissan", "Micra", "Micra 52kwh Advance", "micra", "El", 4768, 0, "RA Motor AB - Kungsängen", "Kungsängen", "stockholms-lan/nissan-micra-52kwh-advance-privatleasing-2026-halvkombi-250372", "26 jun", 0, "Halvkombi/sedan", null, null, {"v": "t", "r": 415}),
      BW("Nissan", "Qashqai", "Qashqai Acenta MHEV", "qashqai", "Hybrid", 2995, 1000, "Bilia Haninge - Volvo", "Handen", "stockholms-lan/nissan-qashqai-acenta-mhev-privatleasing-superkampanj-2026-suv-495619", "7 dec", 0, "SUV", null, null, {"v": "t", "vp": 295}),
      BW("Nissan", "Qashqai", "Qashqai", "qashqai", "Hybrid", 2995, 1000, "Landrins Bil Västerås Hälla", "Västerås", "vastmanlands-lan/nissan-qashqai-privatleasing-mildhybrid-xtronic-aut-2wd-acenta-2026-suv-402822", "1 okt", 0, "SUV", null, null, {"v": "t", "vp": 295, "a": "f"}),
      BW("Nissan", "Qashqai", "Qashqai MHEV", "qashqai", "Bensin", 2995, 0, "Bilia Haga Norra - Volvo Nissan", "Solna", "stockholms-lan/nissan-qashqai-mhev-privatleasing-fr-2995-kr-man-ink-service-2026-suv-333583", "13 aug", 0, "SUV", [995, 59], null, {"t": "2026-12-31", "a": "r"}),
      BW("Nissan", "Qashqai", "Qashqai ACENTA AUTOMAT", "qashqai", "Bensin", 2995, 0, "RA Motor AB - Kungsängen", "Kungsängen", "stockholms-lan/nissan-qashqai-acenta-automat-privatleasing-kampanj-2026-suv-250354", "26 jun", 0, "SUV", null, null, null),
      BW("Nissan", "Qashqai", "Qashqai MHEV 158 HK", "qashqai", "Bensin", 3347, 3000, "Bilia Nacka - Volvo", "Nacka", "stockholms-lan/nissan-qashqai-mhev-158-hk-n-connecta-4wd-privatleasing-kampanj-2026-suv-333398", "13 aug", 0, "SUV", null, null, null),
      BW("Nissan", "Qashqai", "Qashqai MHEV N-Connecta", "qashqai", "Bensin", 3495, 0, "Hedin Automotive Nissan Mölndal", "Mölndal", "vastra-gotalands-lan/nissan-qashqai-mhev-n-connecta-privatleasing-fast-ranta-fr-3495kr-man-2026-suv-424957", "12 okt", 0, "SUV", null, null, {"v": "t"}),
      BW("Nissan", "Qashqai", "Qashqai", "qashqai", "Hybrid", 3495, 0, "Bilkompaniet AB Mora", "Mora", "dalarnas-lan/nissan-qashqai-privatleasing-inkl-serviceavtal-2026-suv-352704", "27 aug", 0, "SUV", [995, 59], null, {"a": "r"}),
      BW("Nissan", "Qashqai", "Qashqai N-Connecta", "qashqai", "Bensin", 3695, 0, "RA Motor AB - Kungsängen", "Kungsängen", "stockholms-lan/nissan-qashqai-n-connecta-privatleasing-vinterhjul-ingar-2027-suv-482331", "25 nov", 0, "SUV", null, null, {"v": "i"}),
      BW("Nissan", "Qashqai", "Qashqai Acenta E-Power", "qashqai", "Hybrid", 3995, 0, "RA Motor AB - Kungsängen", "Kungsängen", "stockholms-lan/nissan-qashqai-acenta-e-power-privatleasing-kampanj-2026-suv-405161", "3 okt", 0, "SUV", null, null, null),
      BW("Nissan", "Qashqai", "Qashqai", "qashqai", "Hybrid", 3995, 1000, "Landrins Bil Västerås Hälla", "Västerås", "vastmanlands-lan/nissan-qashqai-privatleasing-epower-acenta-base-2026-suv-402821", "1 okt", 0, "SUV", null, null, {"v": "t", "vp": 295, "a": "f"}),
      BW("Nissan", "Qashqai", "Qashqai 4WD", "qashqai", "Bensin", 3999, 1000, "RA Motor AB - Kungsängen", "Kungsängen", "stockholms-lan/nissan-qashqai-4wd-privatleasing-inkl-vinterhjul-2027-suv-478897", "23 nov", 0, "SUV", null, null, {"v": "i"}),
      BW("Nissan", "Qashqai", "Qashqai MHEV 158 HK", "qashqai", "Bensin", 4432, 3000, "Bilia Nacka - Volvo", "Nacka", "stockholms-lan/nissan-qashqai-mhev-158-hk-tekna-plus-4wd-privatleasing-k-2026-suv-332721", "13 aug", 0, "SUV", null, null, {"t": "2026-09-30"}),
      BW("Nissan", "X-Trail", "X-Trail MHEV 2WD", null, "Bensin", 3995, 0, "Bilia Haninge - Volvo", "Handen", "stockholms-lan/nissan-x-trail-mhev-2wd-privatleasing-2025-suv-417085", "10 okt", 0, "SUV", null, null, {"v": "t", "vp": 337}),
      BW("Nissan", "X-Trail", "X-Trail N-Connecta MHEV", null, "Bensin", 4397, 0, "Bilia Nacka - Volvo", "Nacka", "stockholms-lan/nissan-x-trail-n-connecta-mhev-158-hk-7-saten-privatleasing-lagerbil-2025-suv-332717", "13 aug", 0, "SUV", null, null, {"t": "2026-09-30"}),
      BW("Opel", "Astra", "Astra Sports Tourer", null, "El", 4999, 0, "Bendt Bil AB", "Halmstad", "hallands-lan/opel-astra-sports-tourer-electric-gs-privatleasing-ink-forsakring-2026-kombi-323566", "11 aug", 0, "Kombi", null, null, null),
      BW("Opel", "Corsa", "Corsa GS 100", null, "Bensin", 3399, 0, "Newman Bil", "Hässleholm", "skane-lan/opel-corsa-gs-100-aut-privatleasing-2025-halvkombi-333554", "13 aug", 0, "Halvkombi/sedan", null, null, null),
      BW("Opel", "Corsa-e", "Corsa-e Electric", null, "El", 5999, 0, "Newman Bil", "Hässleholm", "skane-lan/opel-corsa-e-electric-privatleasing-2025-halvkombi-333575", "13 aug", 0, "Halvkombi/sedan", null, null, null),
      BW("Opel", "Corsa-e", "Corsa-e Electric 136 hk", null, "El", 5999, 1500, "Deluxe Bil AB", "Varberg", "hallands-lan/opel-corsa-e-electric-136-hk-privatleasing-5999-kr-man-2025-halvkombi-270424", "26 jun", 0, "Halvkombi/sedan", null, null, {"v": "t", "vp": 273, "r": 357}),
      BW("Opel", "Frontera", "Frontera GS Electric", null, "El", 2899, 1000, "J BIL Kristianstad", "Kristianstad", "skane-lan/opel-frontera-gs-electric-privatleasing-2026-suv-377214", "14 sep", 0, "SUV", null, null, null),
      BW("Opel", "Frontera", "Frontera GS Electric", null, "El", 2899, 1000, "J BIL Helsingborg", "Helsingborg", "skane-lan/opel-frontera-gs-electric-privatleasing-2026-suv-377107", "14 sep", 0, "SUV", null, null, null),
      BW("Opel", "Frontera", "Frontera GS Electric", null, "El", 2899, 1000, "J BIL Ängelholm", "Ängelholm", "skane-lan/opel-frontera-gs-electric-privatleasing-2026-suv-376973", "14 sep", 0, "SUV", null, null, null),
      BW("Opel", "Frontera", "Frontera GS Electric", null, "El", 2899, 1000, "J BIL Jönköping", "Jönköping", "jonkopings-lan/opel-frontera-gs-electric-privatleasing-2026-suv-376826", "14 sep", 0, "SUV", null, null, null),
      BW("Opel", "Frontera", "Frontera GS Electric", null, "El", 2899, 1000, "J BIL Falkenberg", "Falkenberg", "hallands-lan/opel-frontera-gs-electric-privatleasing-2026-suv-376372", "14 sep", 0, "SUV", null, null, null),
      BW("Opel", "Frontera", "Frontera GS Electric", null, "El", 2899, 1000, "Dala Bilgalleri AB", "Borlänge", "dalarnas-lan/opel-frontera-gs-electric-305-km-rackvidd-privatleasing-2026-suv-330569", "13 aug", 0, "SUV", null, null, {"r": 401}),
      BW("Opel", "Frontera", "Frontera Electric GS", null, "El", 2899, 1000, "Uppsala Bilgalleri AB", "Uppsala", "uppsala-lan/opel-frontera-electric-gs-36man-privatleasing-fran-2-899kr-man-2026-suv-328441", "13 aug", 0, "SUV", null, null, null),
      BW("Opel", "Frontera", "Frontera GS Electric", null, "El", 2899, 1000, "J Bil Linköping", "Linköping", "ostergotlands-lan/opel-frontera-gs-electric-privatleasing-2026-suv-285594", "3 jul", 0, "SUV", null, null, null),
      BW("Opel", "Frontera", "Frontera GS Electric", null, "El", 2899, 0, "Bendt Bil AB", "Halmstad", "hallands-lan/opel-frontera-gs-electric-standard-range-2899-privatleasing-2026-suv-273122", "26 jun", 0, "SUV", null, null, {"v": "t"}),
      BW("Opel", "Frontera", "Frontera GS Electric", null, "El", 2899, 1000, "J BIL Täby", "Täby", "stockholms-lan/opel-frontera-gs-electric-privatleasing-2026-suv-270678", "26 jun", 0, "SUV", null, null, null),
      BW("Opel", "Frontera", "Frontera GS Electric", null, "El", 2899, 1500, "Deluxe Bil AB", "Varberg", "hallands-lan/opel-frontera-gs-electric-44-kwh-privatleasing-2899-kr-man-2026-suv-270377", "26 jun", 0, "SUV", null, null, {"v": "t", "vp": 311, "r": 305}),
      BW("Opel", "Frontera", "Frontera GS Electric", null, "El", 2899, 1000, "J Bil Sätra", "Skärholmen", "stockholms-lan/opel-frontera-gs-electric-privatleasing-2026-suv-268962", "26 jun", 0, "SUV", null, null, null),
      BW("Opel", "Frontera", "Frontera GS Electric", null, "El", 2899, 1000, "J BIL Vällingby", "Vällingby", "stockholms-lan/opel-frontera-gs-electric-privatleasing-2026-suv-254537", "26 jun", 0, "SUV", null, null, null),
      BW("Opel", "Frontera", "Frontera GS Electric", null, "El", 2899, 1000, "J BIL Tagene", "Hisings Kärra", "vastra-gotalands-lan/opel-frontera-gs-electric-privatleasing-2026-suv-252159", "26 jun", 0, "SUV", null, null, null),
      BW("Opel", "Frontera", "Frontera GS Electric", null, "El", 2899, 1000, "J BIL Väsby", "Upplands Väsby", "stockholms-lan/opel-frontera-gs-electric-privatleasing-2026-suv-250152", "26 jun", 0, "SUV", null, null, null),
      BW("Opel", "Frontera", "Frontera GS Electric", null, "El", 2899, 1000, "J BIL Haninge", "Handen", "stockholms-lan/opel-frontera-gs-electric-privatleasing-2026-suv-249177", "26 jun", 0, "SUV", null, null, null),
      BW("Opel", "Frontera", "Frontera GS Electric", null, "El", 2899, 1000, "J BIL Frölunda", "Västra Frölunda", "vastra-gotalands-lan/opel-frontera-gs-electric-privatleasing-2026-suv-245695", "26 jun", 0, "SUV", null, null, null),
      BW("Opel", "Frontera", "Frontera GS Electric", null, "El", 3199, 1000, "Dala Bilgalleri AB", "Borlänge", "dalarnas-lan/opel-frontera-gs-electric-long-range-401km-privatleasing-2026-suv-330599", "13 aug", 0, "SUV", null, null, {"v": "t"}),
      BW("Opel", "Frontera", "Frontera GS Long Range", null, "El", 3199, 1000, "J Bil Linköping", "Linköping", "ostergotlands-lan/opel-frontera-gs-long-range-electric-privatleasing-2026-suv-285588", "3 jul", 0, "SUV", null, null, null),
      BW("Opel", "Frontera", "Frontera GS. Electric", null, "El", 3199, 1000, "Bendt Bil AB", "Halmstad", "hallands-lan/opel-frontera-gs-electric-long-range-privatleasing-fr-3-199-man-2026-suv-273171", "26 jun", 0, "SUV", null, null, null),
      BW("Opel", "Frontera", "Frontera GS Long Range", null, "El", 3199, 0, "Bendt Bil AB", "Halmstad", "hallands-lan/opel-frontera-gs-long-range-rackvidd-400km-privatleasing-3199-2026-suv-272633", "26 jun", 0, "SUV", null, null, null),
      BW("Opel", "Frontera", "Frontera Electric LR", null, "El", 3199, 0, "Bilkompani Karlskrona", "Karlskrona", "blekinge-lan/opel-frontera-electric-lr-privatleasing-fran-3199kr-manad-lagerbil-2026-suv-271106", "26 jun", 0, "SUV", null, null, null),
      BW("Opel", "Frontera", "Frontera GS Long Range", null, "El", 3199, 1000, "J BIL Täby", "Täby", "stockholms-lan/opel-frontera-gs-long-range-electric-privatleasing-2026-suv-270818", "26 jun", 0, "SUV", null, null, null),
      BW("Opel", "Frontera", "Frontera GS Long Range", null, "El", 3199, 1000, "J Bil Sätra", "Skärholmen", "stockholms-lan/opel-frontera-gs-long-range-electric-privatleasing-2026-suv-268992", "26 jun", 0, "SUV", null, null, null),
      BW("Opel", "Frontera", "Frontera GS Long Range", null, "El", 3199, 1000, "J BIL Vällingby", "Vällingby", "stockholms-lan/opel-frontera-gs-long-range-electric-privatleasing-2026-suv-254595", "26 jun", 0, "SUV", null, null, null),
      BW("Opel", "Frontera", "Frontera GS Long Range", null, "El", 3199, 1000, "J BIL Tagene", "Hisings Kärra", "vastra-gotalands-lan/opel-frontera-gs-long-range-electric-privatleasing-2026-suv-252173", "26 jun", 0, "SUV", null, null, null),
      BW("Opel", "Frontera", "Frontera GS Long Range", null, "El", 3199, 1000, "J BIL Väsby", "Upplands Väsby", "stockholms-lan/opel-frontera-gs-long-range-electric-privatleasing-2026-suv-250156", "26 jun", 0, "SUV", null, null, null),
      BW("Opel", "Frontera", "Frontera GS Long Range", null, "El", 3199, 1000, "J BIL Haninge", "Handen", "stockholms-lan/opel-frontera-gs-long-range-electric-privatleasing-2026-suv-249118", "26 jun", 0, "SUV", null, null, null),
      BW("Opel", "Frontera", "Frontera GS Long Range", null, "El", 3199, 1000, "J BIL Frölunda", "Västra Frölunda", "vastra-gotalands-lan/opel-frontera-gs-long-range-electric-privatleasing-2026-suv-245505", "26 jun", 0, "SUV", null, null, null),
      BW("Opel", "Frontera", "Frontera GS Hybrid", null, "Hybrid", 3299, 1000, "J BIL Kristianstad", "Kristianstad", "skane-lan/opel-frontera-gs-hybrid-145hk-aut-privatleasing-2026-suv-377218", "14 sep", 0, "SUV", null, null, null),
      BW("Opel", "Frontera", "Frontera GS Long Range", null, "El", 3299, 1000, "J BIL Kristianstad", "Kristianstad", "skane-lan/opel-frontera-gs-long-range-electric-privatleasing-2026-suv-377213", "14 sep", 0, "SUV", null, null, null),
      BW("Opel", "Frontera", "Frontera GS Long Range", null, "El", 3299, 1000, "J BIL Helsingborg", "Helsingborg", "skane-lan/opel-frontera-gs-long-range-electric-privatleasing-2026-suv-377106", "14 sep", 0, "SUV", null, null, null),
      BW("Opel", "Frontera", "Frontera GS Hybrid", null, "Hybrid", 3299, 1000, "J BIL Helsingborg", "Helsingborg", "skane-lan/opel-frontera-gs-hybrid-145hk-aut-privatleasing-2026-suv-377111", "14 sep", 0, "SUV", null, null, null),
      BW("Opel", "Frontera", "Frontera GS Long Range", null, "El", 3299, 1000, "J BIL Ängelholm", "Ängelholm", "skane-lan/opel-frontera-gs-long-range-electric-privatleasing-2026-suv-376970", "14 sep", 0, "SUV", null, null, null),
      BW("Opel", "Frontera", "Frontera GS Hybrid", null, "Hybrid", 3299, 1000, "J BIL Ängelholm", "Ängelholm", "skane-lan/opel-frontera-gs-hybrid-145hk-aut-privatleasing-2026-suv-376974", "14 sep", 0, "SUV", null, null, null),
      BW("Opel", "Frontera", "Frontera GS Long Range", null, "El", 3299, 1000, "J BIL Jönköping", "Jönköping", "jonkopings-lan/opel-frontera-gs-long-range-electric-privatleasing-2026-suv-376825", "14 sep", 0, "SUV", null, null, null),
      BW("Opel", "Frontera", "Frontera GS Hybrid", null, "Hybrid", 3299, 1000, "J BIL Jönköping", "Jönköping", "jonkopings-lan/opel-frontera-gs-hybrid-145hk-aut-privatleasing-2026-suv-376829", "14 sep", 0, "SUV", null, null, null),
      BW("Opel", "Frontera", "Frontera GS Long Range", null, "El", 3299, 1000, "J BIL Falkenberg", "Falkenberg", "hallands-lan/opel-frontera-gs-long-range-electric-privatleasing-2026-suv-376370", "14 sep", 0, "SUV", null, null, null),
      BW("Opel", "Frontera", "Frontera GS Hybrid", null, "Hybrid", 3299, 1000, "J BIL Falkenberg", "Falkenberg", "hallands-lan/opel-frontera-gs-hybrid-145hk-aut-privatleasing-2026-suv-376374", "14 sep", 0, "SUV", null, null, null),
      BW("Opel", "Frontera", "Frontera Hybrid 145", null, "Hybrid", 3299, 0, "Newman Bil", "Hässleholm", "skane-lan/opel-frontera-hybrid-145-aut-privatleasing-aven-7-sits-2025-suv-332921", "13 aug", 0, "SUV", null, null, null),
      BW("Opel", "Frontera", "Frontera GS Hybrid", null, "Laddhybrid", 3299, 1000, "Dala Bilgalleri AB", "Borlänge", "dalarnas-lan/opel-frontera-gs-hybrid-145-edct-privatleasing-2026-suv-330906", "13 aug", 0, "SUV", null, null, {"v": "t"}),
      BW("Opel", "Frontera", "Frontera GS Hybrid", null, "Hybrid", 3299, 0, "Uppsala Bilgalleri AB", "Uppsala", "uppsala-lan/opel-frontera-gs-hybrid-145hk-36man-privatleasing-2026-suv-328507", "13 aug", 0, "SUV", null, null, null),
      BW("Opel", "Frontera", "Frontera GS Hybrid", null, "Hybrid", 3299, 1000, "J Bil Linköping", "Linköping", "ostergotlands-lan/opel-frontera-gs-hybrid-145hk-aut-privatleasing-2026-suv-285595", "3 jul", 0, "SUV", null, null, null),
      BW("Opel", "Frontera", "Frontera GS Hybrid", null, "Hybrid", 3299, 1000, "J BIL Täby", "Täby", "stockholms-lan/opel-frontera-gs-hybrid-145hk-aut-privatleasing-2026-suv-270838", "26 jun", 0, "SUV", null, null, null),
      BW("Opel", "Frontera", "Frontera Hybrid GS", null, "Hybrid", 3299, 1500, "Deluxe Bil AB", "Varberg", "hallands-lan/opel-frontera-hybrid-gs-145hk-aut-privatleasing-3299-kr-man-2026-suv-270128", "26 jun", 0, "SUV", null, null, {"v": "t", "vp": 239}),
      BW("Opel", "Frontera", "Frontera GS Hybrid", null, "Hybrid", 3299, 1000, "J Bil Sätra", "Skärholmen", "stockholms-lan/opel-frontera-gs-hybrid-145hk-aut-privatleasing-2026-suv-268991", "26 jun", 0, "SUV", null, null, null),
      BW("Opel", "Frontera", "Frontera GS Hybrid", null, "Hybrid", 3299, 1000, "J BIL Vällingby", "Vällingby", "stockholms-lan/opel-frontera-gs-hybrid-145hk-aut-privatleasing-2026-suv-254598", "26 jun", 0, "SUV", null, null, null),
      BW("Opel", "Frontera", "Frontera GS Hybrid", null, "Hybrid", 3299, 1000, "J BIL Tagene", "Hisings Kärra", "vastra-gotalands-lan/opel-frontera-gs-hybrid-145hk-aut-privatleasing-2026-suv-252172", "26 jun", 0, "SUV", null, null, null),
      BW("Opel", "Frontera", "Frontera GS Hybrid", null, "Hybrid", 3299, 1000, "J BIL Väsby", "Upplands Väsby", "stockholms-lan/opel-frontera-gs-hybrid-145hk-aut-privatleasing-2026-suv-250151", "26 jun", 0, "SUV", null, null, null),
      BW("Opel", "Frontera", "Frontera GS Hybrid", null, "Hybrid", 3299, 1000, "J BIL Haninge", "Handen", "stockholms-lan/opel-frontera-gs-hybrid-145hk-aut-privatleasing-2026-suv-249136", "26 jun", 0, "SUV", null, null, null),
      BW("Opel", "Frontera", "Frontera GS Hybrid", null, "Hybrid", 3299, 1000, "J BIL Frölunda", "Västra Frölunda", "vastra-gotalands-lan/opel-frontera-gs-hybrid-145hk-aut-privatleasing-2026-suv-245595", "26 jun", 0, "SUV", null, null, null),
      BW("Opel", "Grandland", "Grandland Hybrid 145", null, "Hybrid", 4299, 0, "Newman Bil", "Hässleholm", "skane-lan/opel-grandland-hybrid-145-aut-privatleasing-2025-suv-333545", "13 aug", 0, "SUV", null, null, null),
      BW("Opel", "Grandland", "Grandland Hybrid 145hk", null, "Hybrid", 4299, 1000, "Uppsala Bilgalleri AB", "Uppsala", "uppsala-lan/opel-grandland-hybrid-145hk-automat-36man-privatleasing-2025-suv-328439", "13 aug", 0, "SUV", null, null, {"v": "t"}),
      BW("Opel", "Grandland", "Grandland GS PHEV", null, "Laddhybrid", 4399, 1000, "J Bil Linköping", "Linköping", "ostergotlands-lan/opel-grandland-gs-phev-195hk-aut-privatleasing-2026-suv-285460", "3 jul", 0, "SUV", null, null, null),
      BW("Opel", "Grandland", "Grandland GS PHEV", null, "Laddhybrid", 4399, 1000, "J BIL Täby", "Täby", "stockholms-lan/opel-grandland-gs-phev-195hk-aut-privatleasing-2026-suv-270936", "26 jun", 0, "SUV", null, null, null),
      BW("Opel", "Grandland", "Grandland GS PHEV", null, "Laddhybrid", 4399, 1000, "J Bil Sätra", "Skärholmen", "stockholms-lan/opel-grandland-gs-phev-195hk-aut-privatleasing-2026-suv-269025", "26 jun", 0, "SUV", null, null, null),
      BW("Opel", "Grandland", "Grandland Plug in", null, "Hybrid", 4399, 0, "Grahns Bilar AB", "Tranås", "jonkopings-lan/opel-grandland-plug-in-hybrid-privatleasing-2025-suv-260921", "26 jun", 0, "SUV", null, null, null),
      BW("Opel", "Grandland", "Grandland GS PHEV", null, "Laddhybrid", 4399, 1000, "J BIL Vällingby", "Vällingby", "stockholms-lan/opel-grandland-gs-phev-195hk-aut-privatleasing-2026-suv-254545", "26 jun", 0, "SUV", null, null, null),
      BW("Opel", "Grandland", "Grandland GS PHEV", null, "Laddhybrid", 4399, 1000, "J BIL Tagene", "Hisings Kärra", "vastra-gotalands-lan/opel-grandland-gs-phev-195hk-aut-privatleasing-2026-suv-252158", "26 jun", 0, "SUV", null, null, null),
      BW("Opel", "Grandland", "Grandland GS PHEV", null, "Laddhybrid", 4399, 1000, "J BIL Väsby", "Upplands Väsby", "stockholms-lan/opel-grandland-gs-phev-195hk-aut-privatleasing-2026-suv-250160", "26 jun", 0, "SUV", null, null, null),
      BW("Opel", "Grandland", "Grandland GS PHEV", null, "Laddhybrid", 4399, 1000, "J BIL Haninge", "Handen", "stockholms-lan/opel-grandland-gs-phev-195hk-aut-privatleasing-2026-suv-249094", "26 jun", 0, "SUV", null, null, null),
      BW("Opel", "Grandland", "Grandland GS PHEV", null, "Laddhybrid", 4399, 1000, "J BIL Frölunda", "Västra Frölunda", "vastra-gotalands-lan/opel-grandland-gs-phev-195hk-aut-privatleasing-2026-suv-245710", "26 jun", 0, "SUV", null, null, null),
      BW("Opel", "Grandland", "Grandland GS PHEV", null, "Laddhybrid", 4499, 1000, "J BIL Kristianstad", "Kristianstad", "skane-lan/opel-grandland-gs-phev-195hk-aut-privatleasing-2026-suv-377224", "14 sep", 0, "SUV", null, null, null),
      BW("Opel", "Grandland", "Grandland GS PHEV", null, "Laddhybrid", 4499, 1000, "J BIL Helsingborg", "Helsingborg", "skane-lan/opel-grandland-gs-phev-195hk-aut-privatleasing-2026-suv-377119", "14 sep", 0, "SUV", null, null, null),
      BW("Opel", "Grandland", "Grandland GS PHEV", null, "Laddhybrid", 4499, 1000, "J BIL Ängelholm", "Ängelholm", "skane-lan/opel-grandland-gs-phev-195hk-aut-privatleasing-2026-suv-376983", "14 sep", 0, "SUV", null, null, null),
      BW("Opel", "Grandland", "Grandland GS PHEV", null, "Laddhybrid", 4499, 1000, "J BIL Jönköping", "Jönköping", "jonkopings-lan/opel-grandland-gs-phev-195hk-aut-privatleasing-2026-suv-376837", "14 sep", 0, "SUV", null, null, null),
      BW("Opel", "Grandland", "Grandland GS PHEV", null, "Laddhybrid", 4499, 1000, "J BIL Falkenberg", "Falkenberg", "hallands-lan/opel-grandland-gs-phev-195hk-aut-privatleasing-2026-suv-376383", "14 sep", 0, "SUV", null, null, null),
      BW("Opel", "Grandland", "Grandland GS Plug-in", null, "Laddhybrid", 4499, 1500, "Deluxe Bil AB", "Varberg", "hallands-lan/opel-grandland-gs-plug-in-hybrid-195hk-privatleasing-4499-kr-man-drag-2026-suv-270197", "26 jun", 0, "SUV", null, null, {"v": "t", "vp": 549}),
      BW("Opel", "Grandland", "Grandland GS Hybrid", null, "Hybrid", 4999, 1000, "Uppsala Bilgalleri AB", "Uppsala", "uppsala-lan/opel-grandland-gs-hybrid-145hk-automat-36man-privatleasing-2025-suv-328437", "13 aug", 0, "SUV", null, null, {"v": "t"}),
      BW("Opel", "Mokka", "Mokka GS PT", null, "Bensin", 2999, 0, "Newman Bil", "Hässleholm", "skane-lan/opel-mokka-gs-pt-130-aut-privatleasing-2025-suv-333589", "13 aug", 0, "SUV", null, null, null),
      BW("Opel", "Mokka", "Mokka GS Hybrid", null, "Hybrid", 3299, 1000, "J BIL Kristianstad", "Kristianstad", "skane-lan/opel-mokka-gs-hybrid-145hk-aut-privatleasing-2026-suv-377232", "14 sep", 0, "SUV", null, null, null),
      BW("Opel", "Mokka", "Mokka GS Hybrid", null, "Hybrid", 3299, 1000, "J BIL Helsingborg", "Helsingborg", "skane-lan/opel-mokka-gs-hybrid-145hk-aut-privatleasing-2026-suv-377124", "14 sep", 0, "SUV", null, null, null),
      BW("Opel", "Mokka", "Mokka GS Hybrid", null, "Hybrid", 3299, 1000, "J BIL Ängelholm", "Ängelholm", "skane-lan/opel-mokka-gs-hybrid-145hk-aut-privatleasing-2026-suv-376988", "14 sep", 0, "SUV", null, null, null),
      BW("Opel", "Mokka", "Mokka GS Hybrid", null, "Hybrid", 3299, 1000, "J BIL Jönköping", "Jönköping", "jonkopings-lan/opel-mokka-gs-hybrid-145hk-aut-privatleasing-2026-suv-376844", "14 sep", 0, "SUV", null, null, null),
      BW("Opel", "Mokka", "Mokka GS Hybrid", null, "Hybrid", 3299, 1000, "J BIL Falkenberg", "Falkenberg", "hallands-lan/opel-mokka-gs-hybrid-145hk-aut-privatleasing-2026-suv-376387", "14 sep", 0, "SUV", null, null, null),
      BW("Opel", "Mokka", "Mokka GS Hybrid", null, "Laddhybrid", 3299, 1000, "Dala Bilgalleri AB", "Borlänge", "dalarnas-lan/opel-mokka-gs-hybrid-145hk-aut-privatleasing-2026-suv-330850", "13 aug", 0, "SUV", null, null, {"a": "f"}),
      BW("Opel", "Mokka", "Mokka 145 hk hybrid", null, "Hybrid", 3299, 1000, "Uppsala Bilgalleri AB", "Uppsala", "uppsala-lan/opel-mokka-145-hk-hybrid-gs-automat-36-man-privatleasing-2026-suv-328400", "13 aug", 0, "SUV", null, null, null),
      BW("Opel", "Mokka", "Mokka GS Hybrid", null, "Hybrid", 3299, 0, "Bilkompani Karlskrona", "Karlskrona", "blekinge-lan/opel-mokka-gs-hybrid-privatleasing-3299kr-man-omgaende-leverans-2026-suv-312403", "29 jul", 0, "SUV", null, null, null),
      BW("Opel", "Mokka", "Mokka GS Hybrid", null, "Hybrid", 3299, 1000, "J Bil Linköping", "Linköping", "ostergotlands-lan/opel-mokka-gs-hybrid-145hk-aut-privatleasing-2026-suv-285475", "3 jul", 0, "SUV", null, null, null),
      BW("Opel", "Mokka", "Mokka Hybrid 145", null, "Hybrid", 3299, 0, "Bendt Bil AB", "Halmstad", "hallands-lan/opel-mokka-hybrid-145-privatleasing-rattvarme-navi-fr-3-299-2026-suv-272748", "26 jun", 0, "SUV", null, null, null),
      BW("Opel", "Mokka", "Mokka GS Hybrid", null, "Hybrid", 3299, 0, "Bendt Bil AB", "Halmstad", "hallands-lan/opel-mokka-gs-hybrid-145-automat-privatleasing-3299-man-2026-suv-272701", "26 jun", 0, "SUV", null, null, null),
      BW("Opel", "Mokka", "Mokka GS Hybrid", null, "Hybrid", 3299, 1000, "J BIL Täby", "Täby", "stockholms-lan/opel-mokka-gs-hybrid-145hk-aut-privatleasing-2026-suv-270967", "26 jun", 0, "SUV", null, null, null),
      BW("Opel", "Mokka", "Mokka GS Hybrid", null, "Hybrid", 3299, 1000, "J Bil Sätra", "Skärholmen", "stockholms-lan/opel-mokka-gs-hybrid-145hk-aut-privatleasing-2026-suv-269032", "26 jun", 0, "SUV", null, null, null),
      BW("Opel", "Mokka", "Mokka GS Hybrid", null, "Hybrid", 3299, 1000, "J BIL Vällingby", "Vällingby", "stockholms-lan/opel-mokka-gs-hybrid-145hk-aut-privatleasing-2026-suv-254670", "26 jun", 0, "SUV", null, null, null),
      BW("Opel", "Mokka", "Mokka GS Hybrid", null, "Hybrid", 3299, 1000, "J BIL Tagene", "Hisings Kärra", "vastra-gotalands-lan/opel-mokka-gs-hybrid-145hk-aut-privatleasing-2026-suv-252211", "26 jun", 0, "SUV", null, null, null),
      BW("Opel", "Mokka", "Mokka GS Hybrid", null, "Hybrid", 3299, 1000, "J BIL Väsby", "Upplands Väsby", "stockholms-lan/opel-mokka-gs-hybrid-145hk-aut-privatleasing-2026-suv-250232", "26 jun", 0, "SUV", null, null, null),
      BW("Opel", "Mokka", "Mokka GS Hybrid", null, "Hybrid", 3299, 1000, "J BIL Haninge", "Handen", "stockholms-lan/opel-mokka-gs-hybrid-145hk-aut-privatleasing-2026-suv-249188", "26 jun", 0, "SUV", null, null, null),
      BW("Opel", "Mokka", "Mokka GS Hybrid", null, "Hybrid", 3299, 1000, "J BIL Frölunda", "Västra Frölunda", "vastra-gotalands-lan/opel-mokka-gs-hybrid-145hk-aut-privatleasing-2026-suv-245745", "26 jun", 0, "SUV", null, null, null),
      BW("Opel", "Mokka-e", "Mokka-e GS Electric", null, "El", 3999, 1000, "J BIL Kristianstad", "Kristianstad", "skane-lan/opel-mokka-e-gs-electric-privatleasing-2026-suv-377229", "14 sep", 0, "SUV", null, null, null),
      BW("Opel", "Mokka-e", "Mokka-e GS Electric", null, "El", 3999, 1000, "J BIL Helsingborg", "Helsingborg", "skane-lan/opel-mokka-e-gs-electric-privatleasing-2026-suv-377122", "14 sep", 0, "SUV", null, null, null),
      BW("Opel", "Mokka-e", "Mokka-e GS Electric", null, "El", 3999, 1000, "J BIL Ängelholm", "Ängelholm", "skane-lan/opel-mokka-e-gs-electric-privatleasing-2026-suv-376984", "14 sep", 0, "SUV", null, null, null),
      BW("Opel", "Mokka-e", "Mokka-e GS Electric", null, "El", 3999, 1000, "J BIL Jönköping", "Jönköping", "jonkopings-lan/opel-mokka-e-gs-electric-privatleasing-2026-suv-376839", "14 sep", 0, "SUV", null, null, null),
      BW("Opel", "Mokka-e", "Mokka-e GS Electric", null, "El", 3999, 1000, "J BIL Falkenberg", "Falkenberg", "hallands-lan/opel-mokka-e-gs-electric-privatleasing-2026-suv-376385", "14 sep", 0, "SUV", null, null, null),
      BW("Opel", "Mokka-e", "Mokka-e GS Electric", null, "El", 3999, 1000, "J Bil Linköping", "Linköping", "ostergotlands-lan/opel-mokka-e-gs-electric-privatleasing-2026-suv-285476", "3 jul", 0, "SUV", null, null, null),
      BW("Opel", "Mokka-e", "Mokka-e GS. ELECTRIC", null, "El", 3999, 0, "Bendt Bil AB", "Halmstad", "hallands-lan/opel-mokka-e-gs-electric-privatleasing-fr-3-999-man-2026-suv-273155", "26 jun", 0, "SUV", null, null, {"r": 404}),
      BW("Opel", "Mokka-e", "Mokka-e GS Electric", null, "El", 3999, 1000, "J BIL Täby", "Täby", "stockholms-lan/opel-mokka-e-gs-electric-privatleasing-2026-suv-270937", "26 jun", 0, "SUV", null, null, null),
      BW("Opel", "Mokka-e", "Mokka-e GS Electric", null, "El", 3999, 1000, "J Bil Sätra", "Skärholmen", "stockholms-lan/opel-mokka-e-gs-electric-privatleasing-2026-suv-269029", "26 jun", 0, "SUV", null, null, null),
      BW("Opel", "Mokka-e", "Mokka-e GS Electric", null, "El", 3999, 1000, "J BIL Vällingby", "Vällingby", "stockholms-lan/opel-mokka-e-gs-electric-privatleasing-2026-suv-254665", "26 jun", 0, "SUV", null, null, null),
      BW("Opel", "Mokka-e", "Mokka-e GS Electric", null, "El", 3999, 1000, "J BIL Tagene", "Hisings Kärra", "vastra-gotalands-lan/opel-mokka-e-gs-electric-privatleasing-2026-suv-252202", "26 jun", 0, "SUV", null, null, null),
      BW("Opel", "Mokka-e", "Mokka-e GS Electric", null, "El", 3999, 1000, "J BIL Väsby", "Upplands Väsby", "stockholms-lan/opel-mokka-e-gs-electric-privatleasing-2026-suv-250227", "26 jun", 0, "SUV", null, null, null),
      BW("Opel", "Mokka-e", "Mokka-e GS Electric", null, "El", 3999, 1000, "J BIL Haninge", "Handen", "stockholms-lan/opel-mokka-e-gs-electric-privatleasing-2026-suv-249182", "26 jun", 0, "SUV", null, null, null),
      BW("Opel", "Mokka-e", "Mokka-e GS Electric", null, "El", 3999, 1000, "J BIL Frölunda", "Västra Frölunda", "vastra-gotalands-lan/opel-mokka-e-gs-electric-privatleasing-2026-suv-245722", "26 jun", 0, "SUV", null, null, null),
      BW("Opel", "Zafira", "Zafira GS 180hk", null, "Diesel", 4299, 1000, "J BIL Kristianstad", "Kristianstad", "skane-lan/opel-zafira-gs-180hk-aut-privatleasing-2026-suv-377211", "14 sep", 0, "SUV", null, null, null),
      BW("Opel", "Zafira", "Zafira GS 180hk", null, "Diesel", 4299, 1000, "J BIL Helsingborg", "Helsingborg", "skane-lan/opel-zafira-gs-180hk-aut-privatleasing-2026-suv-377105", "14 sep", 0, "SUV", null, null, null),
      BW("Opel", "Zafira", "Zafira GS 180hk", null, "Diesel", 4299, 1000, "J BIL Ängelholm", "Ängelholm", "skane-lan/opel-zafira-gs-180hk-aut-privatleasing-2026-suv-376971", "14 sep", 0, "SUV", null, null, null),
      BW("Opel", "Zafira", "Zafira GS 180hk", null, "Diesel", 4299, 1000, "J BIL Jönköping", "Jönköping", "jonkopings-lan/opel-zafira-gs-180hk-aut-privatleasing-2026-suv-376827", "14 sep", 0, "SUV", null, null, null),
      BW("Opel", "Zafira", "Zafira GS 180hk", null, "Diesel", 4299, 1000, "J BIL Falkenberg", "Falkenberg", "hallands-lan/opel-zafira-gs-180hk-aut-privatleasing-2026-suv-376368", "14 sep", 0, "SUV", null, null, null),
      BW("Opel", "Zafira", "Zafira GS 180hk", null, "Diesel", 4299, 1000, "J Bil Linköping", "Linköping", "ostergotlands-lan/opel-zafira-gs-180hk-aut-privatleasing-2026-suv-285589", "3 jul", 0, "SUV", null, null, null),
      BW("Opel", "Zafira", "Zafira GS 180hk", null, "Diesel", 4299, 1000, "J BIL Täby", "Täby", "stockholms-lan/opel-zafira-gs-180hk-aut-privatleasing-2026-suv-270935", "26 jun", 0, "SUV", null, null, null),
      BW("Opel", "Zafira", "Zafira GS 180hk", null, "Diesel", 4299, 1000, "J Bil Sätra", "Skärholmen", "stockholms-lan/opel-zafira-gs-180hk-aut-privatleasing-2026-suv-269022", "26 jun", 0, "SUV", null, null, null),
      BW("Opel", "Zafira", "Zafira GS 180hk", null, "Diesel", 4299, 1000, "J BIL Vällingby", "Vällingby", "stockholms-lan/opel-zafira-gs-180hk-aut-privatleasing-2026-suv-254487", "26 jun", 0, "SUV", null, null, null),
      BW("Opel", "Zafira", "Zafira GS 180hk", null, "Diesel", 4299, 1000, "J BIL Tagene", "Hisings Kärra", "vastra-gotalands-lan/opel-zafira-gs-180hk-aut-privatleasing-2026-suv-252201", "26 jun", 0, "SUV", null, null, null),
      BW("Opel", "Zafira", "Zafira GS 180hk", null, "Diesel", 4299, 1000, "J BIL Väsby", "Upplands Väsby", "stockholms-lan/opel-zafira-gs-180hk-aut-privatleasing-2026-suv-250224", "26 jun", 0, "SUV", null, null, null),
      BW("Opel", "Zafira", "Zafira GS 180hk", null, "Diesel", 4299, 1000, "J BIL Haninge", "Handen", "stockholms-lan/opel-zafira-gs-180hk-aut-privatleasing-2026-suv-249180", "26 jun", 0, "SUV", null, null, null),
      BW("Opel", "Zafira", "Zafira GS 180hk", null, "Diesel", 4299, 1000, "J BIL Frölunda", "Västra Frölunda", "vastra-gotalands-lan/opel-zafira-gs-180hk-aut-privatleasing-2026-suv-245706", "26 jun", 0, "SUV", null, null, null),
      BW("Opel", "Zafira", "Zafira 180hk AUT", null, "Diesel", 4999, 0, "Bendt Bil AB", "Halmstad", "hallands-lan/opel-zafira-180hk-aut-gs-privatleasing-fr-4-999-man-8-9-saten-2026-suv-273176", "26 jun", 0, "SUV", null, null, null),
      BW("Opel", "Zafira", "Zafira GS BlueHDi", null, "Diesel", 4999, 1500, "Deluxe Bil AB", "Varberg", "hallands-lan/opel-zafira-gs-bluehdi-180hk-8-sits-privatleasing-4999-kr-man-2026-suv-270267", "26 jun", 0, "SUV", null, null, {"v": "t", "vp": 389}),
      BW("Opel", "Zafira", "Zafira GS BlueHDi", null, "Diesel", 4999, 0, "Bråviken Bil AB", "Norrköping", "ostergotlands-lan/opel-zafira-gs-bluehdi-180-aut-privatleasing-4-999kr-man-2026-suv-258390", "26 jun", 0, "SUV", null, null, null),
      BW("Peugeot", "2008", "2008 Style PureTech", "p2008", "Bensin", 2499, 1000, "J BIL Kristianstad", "Kristianstad", "skane-lan/peugeot-2008-style-puretech-100hk-privatleasing-2026-suv-377253", "14 sep", 0, "SUV", null, null, null),
      BW("Peugeot", "2008", "2008 Style PureTech", "p2008", "Bensin", 2499, 1000, "J BIL Helsingborg", "Helsingborg", "skane-lan/peugeot-2008-style-puretech-100hk-privatleasing-2026-suv-377150", "14 sep", 0, "SUV", null, null, null),
      BW("Peugeot", "2008", "2008 Style PureTech", "p2008", "Bensin", 2499, 1000, "J BIL Ängelholm", "Ängelholm", "skane-lan/peugeot-2008-style-puretech-100hk-privatleasing-2026-suv-377024", "14 sep", 0, "SUV", null, null, null),
      BW("Peugeot", "2008", "2008 Style PureTech", "p2008", "Bensin", 2499, 1000, "J BIL Jönköping", "Jönköping", "jonkopings-lan/peugeot-2008-style-puretech-100hk-privatleasing-2026-suv-376877", "14 sep", 0, "SUV", null, null, null),
      BW("Peugeot", "2008", "2008 Style PureTech", "p2008", "Bensin", 2499, 1000, "J BIL Falkenberg", "Falkenberg", "hallands-lan/peugeot-2008-style-puretech-100hk-privatleasing-2026-suv-376425", "14 sep", 0, "SUV", null, null, null),
      BW("Peugeot", "2008", "2008 1.2 PT", "p2008", "Bensin", 2499, 0, "Aros Auto AB", "Västerås", "vastmanlands-lan/peugeot-2008-1-2-pt-100-hk-manuell-privatleasing-fran-2499-2026-suv-333328", "13 aug", 0, "SUV", null, null, {"v": "t"}),
      BW("Peugeot", "2008", "2008 Style 1.2", "p2008", "Bensin", 2499, 1000, "Dala Bilgalleri AB", "Borlänge", "dalarnas-lan/peugeot-2008-style-1-2-puretech-100hk-privatleasing-2026-suv-330836", "13 aug", 0, "SUV", null, null, null),
      BW("Peugeot", "2008", "2008 Style 100hk", "p2008", "Bensin", 2499, 1000, "Uppsala Bilgalleri AB", "Uppsala", "uppsala-lan/peugeot-2008-style-100hk-manuell-36man-privatleasing-fran-2-499kr-2025-suv-328440", "13 aug", 0, "SUV", null, null, null),
      BW("Peugeot", "2008", "2008 Style PureTech", "p2008", "Bensin", 2499, 1000, "J Bil Linköping", "Linköping", "ostergotlands-lan/peugeot-2008-style-puretech-100hk-privatleasing-2026-suv-285631", "3 jul", 0, "SUV", null, null, null),
      BW("Peugeot", "2008", "2008 Style PureTech", "p2008", "Bensin", 2499, 1000, "J BIL Täby", "Täby", "stockholms-lan/peugeot-2008-style-puretech-100hk-privatleasing-2026-suv-270658", "26 jun", 0, "SUV", null, null, null),
      BW("Peugeot", "2008", "2008 STYLE 100hk", "p2008", "Bensin", 2499, 1500, "Deluxe Bil AB", "Varberg", "hallands-lan/peugeot-2008-style-100hk-pt-privatleasing-2499-kr-man-2026-suv-270274", "26 jun", 0, "SUV", null, null, {"v": "t", "vp": 344}),
      BW("Peugeot", "2008", "2008 Style PureTech", "p2008", "Bensin", 2499, 1000, "J Bil Sätra", "Skärholmen", "stockholms-lan/peugeot-2008-style-puretech-100hk-privatleasing-2026-suv-269046", "26 jun", 0, "SUV", null, null, null),
      BW("Peugeot", "2008", "2008 Style PureTech", "p2008", "Bensin", 2499, 1000, "J BIL Vällingby", "Vällingby", "stockholms-lan/peugeot-2008-style-puretech-100hk-privatleasing-2026-suv-254511", "26 jun", 0, "SUV", null, null, null),
      BW("Peugeot", "2008", "2008 Style PureTech", "p2008", "Bensin", 2499, 1000, "J BIL Tagene", "Hisings Kärra", "vastra-gotalands-lan/peugeot-2008-style-puretech-100hk-privatleasing-2026-suv-252254", "26 jun", 0, "SUV", null, null, null),
      BW("Peugeot", "2008", "2008 Style PureTech", "p2008", "Bensin", 2499, 1000, "J BIL Väsby", "Upplands Väsby", "stockholms-lan/peugeot-2008-style-puretech-100hk-privatleasing-2026-suv-250145", "26 jun", 0, "SUV", null, null, null),
      BW("Peugeot", "2008", "2008 Style PureTech", "p2008", "Bensin", 2499, 1000, "J BIL Haninge", "Handen", "stockholms-lan/peugeot-2008-style-puretech-100hk-privatleasing-2026-suv-249090", "26 jun", 0, "SUV", null, null, null),
      BW("Peugeot", "2008", "2008 Style PureTech", "p2008", "Bensin", 2499, 1000, "J BIL Frölunda", "Västra Frölunda", "vastra-gotalands-lan/peugeot-2008-style-puretech-100hk-privatleasing-2026-suv-245789", "26 jun", 0, "SUV", null, null, null),
      BW("Peugeot", "2008", "2008 Allure Hybrid", "p2008", "Hybrid", 2699, 1000, "J Bil Sätra", "Skärholmen", "stockholms-lan/peugeot-2008-allure-hybrid-145hk-aut-privatleasing-2026-suv-467391", "13 nov", 0, "SUV", null, null, null),
      BW("Peugeot", "2008", "2008 GT Hybrid", "p2008", "Hybrid", 2699, 1000, "J Bil Sätra", "Skärholmen", "stockholms-lan/peugeot-2008-gt-hybrid-aut-privatleasing-2026-suv-467393", "13 nov", 0, "SUV", null, null, null),
      BW("Peugeot", "2008", "2008 GT Hybrid", "p2008", "Hybrid", 2699, 1000, "J BIL Täby", "Täby", "stockholms-lan/peugeot-2008-gt-hybrid-aut-privatleasing-2026-suv-467369", "13 nov", 0, "SUV", null, null, null),
      BW("Peugeot", "2008", "2008 Allure Hybrid", "p2008", "Hybrid", 2699, 1000, "J BIL Frölunda", "Västra Frölunda", "vastra-gotalands-lan/peugeot-2008-allure-hybrid-145hk-aut-privatleasing-2026-suv-467349", "13 nov", 0, "SUV", null, null, null),
      BW("Peugeot", "2008", "2008 Allure Hybrid", "p2008", "Hybrid", 2699, 1000, "J BIL Tagene", "Hisings Kärra", "vastra-gotalands-lan/peugeot-2008-allure-hybrid-145hk-aut-privatleasing-2026-suv-467283", "13 nov", 0, "SUV", null, null, null),
      BW("Peugeot", "2008", "2008 GT Hybrid", "p2008", "Hybrid", 2699, 1000, "J BIL Tagene", "Hisings Kärra", "vastra-gotalands-lan/peugeot-2008-gt-hybrid-aut-privatleasing-2026-suv-467284", "13 nov", 0, "SUV", null, null, null),
      BW("Peugeot", "2008", "2008 GT Hybrid", "p2008", "Hybrid", 2699, 1000, "J BIL Väsby", "Upplands Väsby", "stockholms-lan/peugeot-2008-gt-hybrid-aut-privatleasing-2026-suv-467241", "13 nov", 0, "SUV", null, null, null),
      BW("Peugeot", "2008", "2008 Allure Hybrid", "p2008", "Hybrid", 2699, 1000, "J BIL Kristianstad", "Kristianstad", "skane-lan/peugeot-2008-allure-hybrid-145hk-aut-privatleasing-2026-suv-377254", "14 sep", 0, "SUV", null, null, null),
      BW("Peugeot", "2008", "2008 GT Hybrid", "p2008", "Hybrid", 2699, 1000, "J BIL Kristianstad", "Kristianstad", "skane-lan/peugeot-2008-gt-hybrid-aut-privatleasing-2026-suv-377255", "14 sep", 0, "SUV", null, null, null),
      BW("Peugeot", "2008", "2008 GT Hybrid", "p2008", "Hybrid", 2699, 1000, "J BIL Helsingborg", "Helsingborg", "skane-lan/peugeot-2008-gt-hybrid-aut-privatleasing-2026-suv-377147", "14 sep", 0, "SUV", null, null, null),
      BW("Peugeot", "2008", "2008 Allure Hybrid", "p2008", "Hybrid", 2699, 1000, "J BIL Helsingborg", "Helsingborg", "skane-lan/peugeot-2008-allure-hybrid-145hk-aut-privatleasing-2026-suv-377149", "14 sep", 0, "SUV", null, null, null),
      BW("Peugeot", "2008", "2008 Allure Hybrid", "p2008", "Hybrid", 2699, 1000, "J BIL Ängelholm", "Ängelholm", "skane-lan/peugeot-2008-allure-hybrid-145hk-aut-privatleasing-2026-suv-377020", "14 sep", 0, "SUV", null, null, null),
      BW("Peugeot", "2008", "2008 GT Hybrid", "p2008", "Hybrid", 2699, 1000, "J BIL Ängelholm", "Ängelholm", "skane-lan/peugeot-2008-gt-hybrid-aut-privatleasing-2026-suv-377007", "14 sep", 0, "SUV", null, null, null),
      BW("Peugeot", "2008", "2008 Allure Hybrid", "p2008", "Hybrid", 2699, 1000, "J BIL Jönköping", "Jönköping", "jonkopings-lan/peugeot-2008-allure-hybrid-145hk-aut-privatleasing-2026-suv-376875", "14 sep", 0, "SUV", null, null, null),
      BW("Peugeot", "2008", "2008 GT Hybrid", "p2008", "Hybrid", 2699, 1000, "J BIL Jönköping", "Jönköping", "jonkopings-lan/peugeot-2008-gt-hybrid-aut-privatleasing-2026-suv-376863", "14 sep", 0, "SUV", null, null, null),
      BW("Peugeot", "2008", "2008 GT Hybrid", "p2008", "Hybrid", 2699, 1000, "J BIL Falkenberg", "Falkenberg", "hallands-lan/peugeot-2008-gt-hybrid-aut-privatleasing-2026-suv-376410", "14 sep", 0, "SUV", null, null, null),
      BW("Peugeot", "2008", "2008 Allure Hybrid", "p2008", "Hybrid", 2699, 1000, "J BIL Falkenberg", "Falkenberg", "hallands-lan/peugeot-2008-allure-hybrid-145hk-aut-privatleasing-2026-suv-376423", "14 sep", 0, "SUV", null, null, null),
      BW("Peugeot", "2008", "2008 Allure Hybrid", "p2008", "Hybrid", 2699, 1000, "Uppsala Bilgalleri AB", "Uppsala", "uppsala-lan/peugeot-2008-allure-hybrid-aut-privatleasing-fran-2699kr-man-2026-suv-328419", "13 aug", 0, "SUV", null, null, null),
      BW("Peugeot", "2008", "2008 Allure Hybrid", "p2008", "Hybrid", 2699, 1000, "J Bil Linköping", "Linköping", "ostergotlands-lan/peugeot-2008-allure-hybrid-145hk-aut-privatleasing-2026-suv-285632", "3 jul", 0, "SUV", null, null, null),
      BW("Peugeot", "2008", "2008 GT Hybrid", "p2008", "Hybrid", 2699, 1000, "J Bil Linköping", "Linköping", "ostergotlands-lan/peugeot-2008-gt-hybrid-aut-privatleasing-2026-suv-285459", "3 jul", 0, "SUV", null, null, null),
      BW("Peugeot", "2008", "2008 HYBRID 145hk", "p2008", "Hybrid", 2699, 1000, "Eksjö Bilaffär AB", "Eksjö", "jonkopings-lan/peugeot-2008-hybrid-145hk-aut-privatleasing-0-i-insats-2026-suv-275943", "26 jun", 0, "SUV", null, null, null),
      BW("Peugeot", "2008", "2008 PureTech 145hk", "p2008", "Bensin", 2699, 1000, "Eksjö Bilaffär AB", "Eksjö", "jonkopings-lan/peugeot-2008-puretech-145hk-style-hybrid-privatleasing-2026-suv-275814", "26 jun", 0, "SUV", null, null, null),
      BW("Peugeot", "2008", "2008 Hybrid", "p2008", "Hybrid", 2699, 0, "Bilkompani Karlskrona", "Karlskrona", "blekinge-lan/peugeot-2008-hybrid-privatleasing-fran-2699-fast-pris-serviceavtal-2026-suv-271060", "26 jun", 0, "SUV", null, null, null),
      BW("Peugeot", "2008", "2008 Allure Hybrid", "p2008", "Hybrid", 2699, 1000, "J BIL Täby", "Täby", "stockholms-lan/peugeot-2008-allure-hybrid-145hk-aut-privatleasing-2026-suv-270662", "26 jun", 0, "SUV", null, null, null),
      BW("Peugeot", "2008", "2008 ALLURE Hybrid", "p2008", "Hybrid", 2699, 1500, "Deluxe Bil AB", "Varberg", "hallands-lan/peugeot-2008-allure-hybrid-145hk-aut-privatleasing-2699-kr-man-2026-suv-270211", "26 jun", 0, "SUV", null, null, {"v": "t", "vp": 344}),
      BW("Peugeot", "2008", "2008 Allure Hybrid", "p2008", "Hybrid", 2699, 1000, "J BIL Vällingby", "Vällingby", "stockholms-lan/peugeot-2008-allure-hybrid-145hk-aut-privatleasing-2026-suv-254483", "26 jun", 0, "SUV", null, null, null),
      BW("Peugeot", "2008", "2008 GT Hybrid", "p2008", "Hybrid", 2699, 1000, "J BIL Vällingby", "Vällingby", "stockholms-lan/peugeot-2008-gt-hybrid-aut-privatleasing-2026-suv-254521", "26 jun", 0, "SUV", null, null, null),
      BW("Peugeot", "2008", "2008 Allure Hybrid", "p2008", "Hybrid", 2699, 1000, "J BIL Väsby", "Upplands Väsby", "stockholms-lan/peugeot-2008-allure-hybrid-145hk-aut-privatleasing-2026-suv-250155", "26 jun", 0, "SUV", null, null, null),
      BW("Peugeot", "2008", "2008 GT Hybrid", "p2008", "Hybrid", 2699, 1000, "J BIL Haninge", "Handen", "stockholms-lan/peugeot-2008-gt-hybrid-aut-privatleasing-2026-suv-249119", "26 jun", 0, "SUV", null, null, null),
      BW("Peugeot", "2008", "2008 Allure Hybrid", "p2008", "Hybrid", 2699, 1000, "J BIL Haninge", "Handen", "stockholms-lan/peugeot-2008-allure-hybrid-145hk-aut-privatleasing-2026-suv-249096", "26 jun", 0, "SUV", null, null, null),
      BW("Peugeot", "2008", "2008 GT Hybrid", "p2008", "Hybrid", 2699, 1000, "J BIL Frölunda", "Västra Frölunda", "vastra-gotalands-lan/peugeot-2008-gt-hybrid-aut-privatleasing-2026-suv-245515", "26 jun", 0, "SUV", null, null, null),
      BW("Peugeot", "2008", "2008 Allure Hybrid", "p2008", "Hybrid", 2799, 1000, "J BIL Tagene", "Hisings Kärra", "vastra-gotalands-lan/peugeot-2008-allure-hybrid-145hk-aut-privatleasing-ink-vinterhjul-2026-suv-445839", "28 okt", 0, "SUV", null, null, {"v": "i"}),
      BW("Peugeot", "2008", "2008 Allure Hybrid", "p2008", "Hybrid", 2799, 1000, "J BIL Lund", "Lund", "skane-lan/peugeot-2008-allure-hybrid-145hk-aut-privatleasing-ink-vinterhjul-2026-suv-432307", "16 okt", 0, "SUV", null, null, {"v": "i"}),
      BW("Peugeot", "2008", "2008 Allure Hybrid", "p2008", "Hybrid", 2799, 1000, "J BIL Kristianstad", "Kristianstad", "skane-lan/peugeot-2008-allure-hybrid-145hk-aut-privatleasing-ink-vinterhjul-2026-suv-432068", "16 okt", 0, "SUV", null, null, {"v": "i"}),
      BW("Peugeot", "2008", "2008 Allure Hybrid", "p2008", "Hybrid", 2799, 1000, "J BIL Falkenberg", "Falkenberg", "hallands-lan/peugeot-2008-allure-hybrid-145hk-aut-privatleasing-ink-vinterhjul-2026-suv-432102", "16 okt", 0, "SUV", null, null, {"v": "i"}),
      BW("Peugeot", "2008", "2008 Allure Hybrid", "p2008", "Hybrid", 2799, 1000, "J BIL Helsingborg", "Helsingborg", "skane-lan/peugeot-2008-allure-hybrid-145hk-aut-privatleasing-ink-vinterhjul-2026-suv-431849", "16 okt", 0, "SUV", null, null, {"v": "i"}),
      BW("Peugeot", "2008", "2008 Allure Hybrid", "p2008", "Hybrid", 2799, 1000, "J BIL Haninge", "Handen", "stockholms-lan/peugeot-2008-allure-hybrid-145hk-aut-privatleasing-ink-vinterhjul-2026-suv-431209", "16 okt", 0, "SUV", null, null, {"v": "i"}),
      BW("Peugeot", "2008", "2008 Allure Hybrid", "p2008", "Hybrid", 2799, 1000, "J Bil Sätra", "Skärholmen", "stockholms-lan/peugeot-2008-allure-hybrid-145hk-aut-privatleasing-ink-vinterhjul-2026-suv-431176", "16 okt", 0, "SUV", null, null, {"v": "i"}),
      BW("Peugeot", "2008", "2008 Allure Hybrid", "p2008", "Hybrid", 2799, 1000, "J BIL Ängelholm", "Ängelholm", "skane-lan/peugeot-2008-allure-hybrid-145hk-aut-privatleasing-ink-vinterhjul-2026-suv-408736", "6 okt", 0, "SUV", null, null, {"v": "i"}),
      BW("Peugeot", "2008", "2008 Allure Hybrid", "p2008", "Hybrid", 2799, 1000, "J Bil Linköping", "Linköping", "ostergotlands-lan/peugeot-2008-allure-hybrid-145hk-aut-privatleasing-ink-vinterhjul-2026-suv-407782", "6 okt", 0, "SUV", null, null, {"v": "i"}),
      BW("Peugeot", "2008", "2008 Allure Hybrid", "p2008", "Hybrid", 2799, 1000, "J BIL Täby", "Täby", "stockholms-lan/peugeot-2008-allure-hybrid-145hk-aut-privatleasing-ink-vinterhjul-2026-suv-407591", "6 okt", 0, "SUV", null, null, {"v": "i"}),
      BW("Peugeot", "2008", "2008 Allure Hybrid", "p2008", "Hybrid", 2799, 1000, "J BIL Jönköping", "Jönköping", "jonkopings-lan/peugeot-2008-allure-hybrid-145hk-aut-privatleasing-ink-vinterhjul-2026-suv-402372", "1 okt", 0, "SUV", null, null, {"v": "i"}),
      BW("Peugeot", "2008", "2008 Allure Hybrid", "p2008", "Hybrid", 2799, 1000, "J Bil Norrtälje", "Norrtälje", "stockholms-lan/peugeot-2008-allure-hybrid-145hk-aut-privatleasing-ink-vinterhjul-2026-suv-402057", "1 okt", 0, "SUV", null, null, {"v": "i"}),
      BW("Peugeot", "2008", "2008 Allure Hybrid", "p2008", "Hybrid", 2799, 1000, "J BIL Väsby", "Upplands Väsby", "stockholms-lan/peugeot-2008-allure-hybrid-145hk-aut-privatleasing-ink-vinterhjul-2026-suv-401732", "1 okt", 0, "SUV", null, null, {"v": "i"}),
      BW("Peugeot", "2008", "2008 Allure Hybrid", "p2008", "Hybrid", 2799, 1000, "J BIL Vällingby", "Vällingby", "stockholms-lan/peugeot-2008-allure-hybrid-145hk-aut-privatleasing-ink-vinterhjul-2026-suv-401595", "1 okt", 0, "SUV", null, null, {"v": "i"}),
      BW("Peugeot", "2008", "2008 GT Hybrid", "p2008", "Hybrid", 2799, 0, "Bilkompani Karlskrona", "Karlskrona", "blekinge-lan/peugeot-2008-gt-hybrid-privatleasing-fran-2799kr-man-lagerbil-2026-suv-396671", "28 sep", 0, "SUV", null, null, null),
      BW("Peugeot", "2008", "2008 GT", "p2008", "Hybrid", 2799, 0, "Biltjänst Truvegatan Lidköping", "Lidköping", "vastra-gotalands-lan/peugeot-2008-gt-privatleasing-fran-2799-man-2026-suv-371312", "9 sep", 0, "SUV", null, null, null),
      BW("Peugeot", "2008", "2008 HYBRID 145", "p2008", "Hybrid", 2799, 0, "Aros Auto AB", "Västerås", "vastmanlands-lan/peugeot-2008-hybrid-145-gt-automat-privatleasing-fran-2799-2026-suv-333384", "13 aug", 0, "SUV", null, null, {"v": "t"}),
      BW("Peugeot", "2008", "2008 GT Hybrid", "p2008", "Laddhybrid", 2799, 1000, "Dala Bilgalleri AB", "Borlänge", "dalarnas-lan/peugeot-2008-gt-hybrid-145hk-privatleasing-2026-suv-330587", "13 aug", 0, "SUV", null, null, {"v": "t"}),
      BW("Peugeot", "2008", "2008 Hybrid STYLE", "p2008", "Hybrid", 2799, 0, "Eksjö Bilaffär AB", "Eksjö", "jonkopings-lan/peugeot-2008-hybrid-style-145hk-automat-privatleasing-2026-suv-275920", "26 jun", 0, "SUV", null, null, null),
      BW("Peugeot", "2008", "2008 GT Hybrid", "p2008", "Hybrid", 2799, 1500, "Deluxe Bil AB", "Varberg", "hallands-lan/peugeot-2008-gt-hybrid-145-aut-privatleasing-2799-kr-man-2026-suv-270273", "26 jun", 0, "SUV", null, null, {"v": "t", "vp": 344}),
      BW("Peugeot", "2008", "2008 Allure Hybrid", "p2008", "Hybrid", 2814, 1000, "Eksjö Bilaffär AB", "Eksjö", "jonkopings-lan/peugeot-2008-allure-hybrid-145hk-automat-privatleasing-2026-suv-346702", "21 aug", 0, "SUV", null, null, null),
      BW("Peugeot", "2008", "2008 GT Hybrid", "p2008", "Hybrid", 2914, 0, "Eksjö Bilaffär AB", "Eksjö", "jonkopings-lan/peugeot-2008-gt-hybrid-145hk-automat-privatleasing-2026-suv-344789", "20 aug", 0, "SUV", null, null, null),
      BW("Peugeot", "2008", "2008 GT PureTech", "p2008", "Bensin", 2999, 1000, "J BIL Ängelholm", "Ängelholm", "skane-lan/peugeot-2008-gt-puretech-130hk-aut-kampanj-privatleasing-2025-suv-376921", "14 sep", 0, "SUV", null, null, null),
      BW("Peugeot", "2008", "2008 GT PureTech", "p2008", "Bensin", 2999, 1000, "J BIL Täby", "Täby", "stockholms-lan/peugeot-2008-gt-puretech-130hk-aut-kampanj-privatleasing-2025-suv-270675", "26 jun", 0, "SUV", null, null, null),
      BW("Peugeot", "2008", "2008 GT PureTech", "p2008", "Bensin", 2999, 1000, "J Bil Sätra", "Skärholmen", "stockholms-lan/peugeot-2008-gt-puretech-130hk-aut-kampanj-privatleasing-2025-suv-268955", "26 jun", 0, "SUV", null, null, null),
      BW("Peugeot", "2008", "2008 GT PureTech", "p2008", "Bensin", 2999, 1000, "J BIL Haninge", "Handen", "stockholms-lan/peugeot-2008-gt-puretech-130hk-aut-kampanj-privatleasing-2025-suv-249092", "26 jun", 0, "SUV", null, null, null),
      BW("Peugeot", "2008", "2008 GT PureTech", "p2008", "Bensin", 2999, 1000, "J BIL Frölunda", "Västra Frölunda", "vastra-gotalands-lan/peugeot-2008-gt-puretech-130hk-aut-kampanj-privatleasing-2025-suv-245815", "26 jun", 0, "SUV", null, null, null),
      BW("Peugeot", "2008", "2008 GT Hybrid", "p2008", "Hybrid", 3214, 0, "Eksjö Bilaffär AB", "Eksjö", "jonkopings-lan/peugeot-2008-gt-hybrid-145hk-automat-privatleasing-2026-suv-275887", "26 jun", 0, "SUV", null, null, null),
      BW("Peugeot", "208", "208 STYLE manuell", null, "Bensin", 2699, 1000, "Uppsala Bilgalleri AB", "Uppsala", "uppsala-lan/peugeot-208-style-manuell-36man-privatleasing-2025-halvkombi-328443", "13 aug", 0, "Halvkombi/sedan", null, null, null),
      BW("Peugeot", "208", "208 STYLE hybrid", null, "Hybrid", 3999, 1000, "Uppsala Bilgalleri AB", "Uppsala", "uppsala-lan/peugeot-208-style-hybrid-36man-privatleasing-2025-halvkombi-328442", "13 aug", 0, "Halvkombi/sedan", null, null, null),
      BW("Peugeot", "3008", "3008 GT Hybrid", "p3008", "Hybrid", 3099, 1000, "J BIL Kristianstad", "Kristianstad", "skane-lan/peugeot-3008-gt-hybrid-145hk-privatleasing-2026-suv-377250", "14 sep", 0, "SUV", null, null, null),
      BW("Peugeot", "3008", "3008 GT Hybrid", "p3008", "Hybrid", 3099, 1000, "J BIL Helsingborg", "Helsingborg", "skane-lan/peugeot-3008-gt-hybrid-145hk-privatleasing-2026-suv-377145", "14 sep", 0, "SUV", null, null, null),
      BW("Peugeot", "3008", "3008 GT Hybrid", "p3008", "Hybrid", 3099, 1000, "J BIL Ängelholm", "Ängelholm", "skane-lan/peugeot-3008-gt-hybrid-145hk-privatleasing-2026-suv-377010", "14 sep", 0, "SUV", null, null, null),
      BW("Peugeot", "3008", "3008 GT Hybrid", "p3008", "Hybrid", 3099, 1000, "J BIL Jönköping", "Jönköping", "jonkopings-lan/peugeot-3008-gt-hybrid-145hk-privatleasing-2026-suv-376861", "14 sep", 0, "SUV", null, null, null),
      BW("Peugeot", "3008", "3008 GT Hybrid", "p3008", "Hybrid", 3099, 1000, "J BIL Falkenberg", "Falkenberg", "hallands-lan/peugeot-3008-gt-hybrid-145hk-privatleasing-2026-suv-376408", "14 sep", 0, "SUV", null, null, null),
      BW("Peugeot", "3008", "3008 GT Hybrid", "p3008", "Hybrid", 3099, 1000, "J Bil Linköping", "Linköping", "ostergotlands-lan/peugeot-3008-gt-hybrid-145hk-privatleasing-2026-suv-285634", "3 jul", 0, "SUV", null, null, null),
      BW("Peugeot", "3008", "3008 GT Hybrid", "p3008", "Hybrid", 3099, 1000, "J BIL Täby", "Täby", "stockholms-lan/peugeot-3008-gt-hybrid-145hk-privatleasing-2026-suv-270608", "26 jun", 0, "SUV", null, null, null),
      BW("Peugeot", "3008", "3008 GT Hybrid", "p3008", "Hybrid", 3099, 1000, "J Bil Sätra", "Skärholmen", "stockholms-lan/peugeot-3008-gt-hybrid-145hk-privatleasing-2026-suv-268923", "26 jun", 0, "SUV", null, null, null),
      BW("Peugeot", "3008", "3008 GT Hybrid", "p3008", "Hybrid", 3099, 1000, "J BIL Vällingby", "Vällingby", "stockholms-lan/peugeot-3008-gt-hybrid-145hk-privatleasing-2026-suv-254459", "26 jun", 0, "SUV", null, null, null),
      BW("Peugeot", "3008", "3008 GT Hybrid", "p3008", "Hybrid", 3099, 1000, "J BIL Tagene", "Hisings Kärra", "vastra-gotalands-lan/peugeot-3008-gt-hybrid-145hk-privatleasing-2026-suv-252139", "26 jun", 0, "SUV", null, null, null),
      BW("Peugeot", "3008", "3008 GT Hybrid", "p3008", "Hybrid", 3099, 1000, "J BIL Väsby", "Upplands Väsby", "stockholms-lan/peugeot-3008-gt-hybrid-145hk-privatleasing-2026-suv-250120", "26 jun", 0, "SUV", null, null, null),
      BW("Peugeot", "3008", "3008 GT Hybrid", "p3008", "Hybrid", 3099, 1000, "J BIL Haninge", "Handen", "stockholms-lan/peugeot-3008-gt-hybrid-145hk-privatleasing-2026-suv-249065", "26 jun", 0, "SUV", null, null, null),
      BW("Peugeot", "3008", "3008 GT Hybrid", "p3008", "Hybrid", 3099, 1000, "J BIL Frölunda", "Västra Frölunda", "vastra-gotalands-lan/peugeot-3008-gt-hybrid-145hk-privatleasing-2026-suv-245412", "26 jun", 0, "SUV", null, null, null),
      BW("Peugeot", "3008", "3008 GT Hybrid", "p3008", "Hybrid", 3199, 0, "Newman Bil", "Hässleholm", "skane-lan/peugeot-3008-gt-hybrid-145-aut-privatleasing-2025-suv-332844", "13 aug", 0, "SUV", null, null, null),
      BW("Peugeot", "3008", "3008 HYBRID GT", "p3008", "Hybrid", 3199, 0, "Aros Auto AB", "Västerås", "vastmanlands-lan/peugeot-3008-hybrid-gt-145-automat-privatleasing-3199-man-2026-suv-332729", "13 aug", 0, "SUV", null, null, {"v": "t"}),
      BW("Peugeot", "3008", "3008 GT HYBRID", "p3008", "Laddhybrid", 3199, 1000, "Dala Bilgalleri AB", "Borlänge", "dalarnas-lan/peugeot-3008-gt-hybrid-145-edct-privatleasing-2026-suv-330656", "13 aug", 0, "SUV", null, null, {"v": "t"}),
      BW("Peugeot", "3008", "3008 GT HYBRID", "p3008", "Hybrid", 3199, 0, "Uppsala Bilgalleri AB", "Uppsala", "uppsala-lan/peugeot-3008-gt-hybrid-automat-36man-privatleasing-fran-3199kr-man-2026-suv-328361", "13 aug", 0, "SUV", null, null, null),
      BW("Peugeot", "3008", "3008 GT Hybrid", "p3008", "Hybrid", 3199, 0, "Eksjö Bilaffär AB", "Eksjö", "jonkopings-lan/peugeot-3008-gt-hybrid-145hkl-automat-privatleasing-2026-suv-275689", "26 jun", 0, "SUV", null, null, null),
      BW("Peugeot", "3008", "3008 GT Hybrid", "p3008", "Hybrid", 3199, 0, "Bilkompani Karlskrona", "Karlskrona", "blekinge-lan/peugeot-3008-gt-hybrid-privatleasing-fran-3199-kr-manad-2026-suv-271029", "26 jun", 0, "SUV", null, null, null),
      BW("Peugeot", "3008", "3008 GT Hybrid", "p3008", "Hybrid", 3199, 1500, "Deluxe Bil AB", "Varberg", "hallands-lan/peugeot-3008-gt-hybrid-145hk-privatleasing-3199-kr-man-2026-suv-270272", "26 jun", 0, "SUV", null, null, {"v": "t", "vp": 418}),
      BW("Peugeot", "3008", "3008 HYBRID GT", "p3008", "Hybrid", 3585, 1000, "Eksjö Bilaffär AB", "Eksjö", "jonkopings-lan/peugeot-3008-hybrid-gt-automat-dragkrok-privatleasing-2026-suv-275939", "26 jun", 0, "SUV", null, null, null),
      BW("Peugeot", "3008", "3008 GT Ultimate", "p3008", "Hybrid", 3599, 1000, "J BIL Jönköping", "Jönköping", "jonkopings-lan/peugeot-3008-gt-ultimate-hybrid-145hk-privatleasing-2026-suv-466926", "12 nov", 0, "SUV", null, null, null),
      BW("Peugeot", "3008", "3008 GT Ultimate", "p3008", "Hybrid", 3599, 1000, "J BIL Falkenberg", "Falkenberg", "hallands-lan/peugeot-3008-gt-ultimate-hybrid-145hk-privatleasing-2026-suv-466424", "12 nov", 0, "SUV", null, null, null),
      BW("Peugeot", "3008", "3008 GT Ultimate", "p3008", "Hybrid", 3599, 1000, "J BIL Helsingborg", "Helsingborg", "skane-lan/peugeot-3008-gt-ultimate-hybrid-145hk-privatleasing-2026-suv-466333", "12 nov", 0, "SUV", null, null, null),
      BW("Peugeot", "3008", "3008 GT Ultimate", "p3008", "Hybrid", 3599, 1000, "J BIL Kristianstad", "Kristianstad", "skane-lan/peugeot-3008-gt-ultimate-hybrid-145hk-privatleasing-2026-suv-466263", "12 nov", 0, "SUV", null, null, null),
      BW("Peugeot", "3008", "3008 GT Ultimate", "p3008", "Hybrid", 3599, 1000, "J Bil Norrtälje", "Norrtälje", "stockholms-lan/peugeot-3008-gt-ultimate-hybrid-145hk-privatleasing-2026-suv-466137", "12 nov", 0, "SUV", null, null, null),
      BW("Peugeot", "3008", "3008 GT Ultimate", "p3008", "Hybrid", 3599, 1000, "J BIL Lund", "Lund", "skane-lan/peugeot-3008-gt-ultimate-hybrid-145hk-privatleasing-2026-suv-466079", "12 nov", 0, "SUV", null, null, null),
      BW("Peugeot", "3008", "3008 GT Ultimate", "p3008", "Hybrid", 3599, 1000, "J BIL Ängelholm", "Ängelholm", "skane-lan/peugeot-3008-gt-ultimate-hybrid-145hk-privatleasing-2026-suv-465977", "12 nov", 0, "SUV", null, null, null),
      BW("Peugeot", "3008", "3008 GT Ultimate", "p3008", "Hybrid", 3599, 1000, "J Bil Linköping", "Linköping", "ostergotlands-lan/peugeot-3008-gt-ultimate-hybrid-145hk-privatleasing-2026-suv-465711", "12 nov", 0, "SUV", null, null, null),
      BW("Peugeot", "3008", "3008 GT Ultimate", "p3008", "Hybrid", 3599, 1000, "J BIL Täby", "Täby", "stockholms-lan/peugeot-3008-gt-ultimate-hybrid-145hk-privatleasing-2026-suv-465703", "12 nov", 0, "SUV", null, null, null),
      BW("Peugeot", "3008", "3008 GT Ultimate", "p3008", "Hybrid", 3599, 1000, "J BIL Vällingby", "Vällingby", "stockholms-lan/peugeot-3008-gt-ultimate-hybrid-145hk-privatleasing-2026-suv-465701", "12 nov", 0, "SUV", null, null, null),
      BW("Peugeot", "3008", "3008 GT Ultimate", "p3008", "Hybrid", 3599, 1000, "J Bil Sätra", "Skärholmen", "stockholms-lan/peugeot-3008-gt-ultimate-hybrid-145hk-privatleasing-2026-suv-465680", "12 nov", 0, "SUV", null, null, null),
      BW("Peugeot", "3008", "3008 GT Ultimate", "p3008", "Hybrid", 3599, 1000, "J BIL Frölunda", "Västra Frölunda", "vastra-gotalands-lan/peugeot-3008-gt-ultimate-hybrid-145hk-privatleasing-2026-suv-465628", "12 nov", 0, "SUV", null, null, null),
      BW("Peugeot", "3008", "3008 GT Ultimate", "p3008", "Hybrid", 3599, 1000, "J BIL Väsby", "Upplands Väsby", "stockholms-lan/peugeot-3008-gt-ultimate-hybrid-145hk-privatleasing-2026-suv-465602", "12 nov", 0, "SUV", null, null, null),
      BW("Peugeot", "3008", "3008 GT Ultimate", "p3008", "Hybrid", 3599, 1000, "J BIL Tagene", "Hisings Kärra", "vastra-gotalands-lan/peugeot-3008-gt-ultimate-hybrid-145hk-privatleasing-2026-suv-465587", "12 nov", 0, "SUV", null, null, null),
      BW("Peugeot", "3008", "3008 GT Ultimate", "p3008", "Hybrid", 3599, 1000, "J BIL Haninge", "Handen", "stockholms-lan/peugeot-3008-gt-ultimate-hybrid-145hk-privatleasing-2026-suv-465567", "12 nov", 0, "SUV", null, null, null),
      BW("Peugeot", "3008", "3008 GT Ulitmate", "p3008", "Hybrid", 3699, 1000, "Dala Bilgalleri AB", "Borlänge", "dalarnas-lan/peugeot-3008-gt-ulitmate-hybrid-145-e-dsc-privatleasing-2026-suv-330807", "13 aug", 0, "SUV", null, null, {"v": "t"}),
      BW("Peugeot", "3008", "3008 GT Ultimate", "p3008", "Hybrid", 3892, 1000, "Eksjö Bilaffär AB", "Eksjö", "jonkopings-lan/peugeot-3008-gt-ultimate-hybrid-automat-privatleasing-2026-suv-275983", "26 jun", 0, "SUV", null, null, null),
      BW("Peugeot", "3008", "3008 GT HYBRID", "p3008", "Hybrid", 3973, 0, "Eksjö Bilaffär AB", "Eksjö", "jonkopings-lan/peugeot-3008-gt-hybrid-privatleasing-panoramaglastak-focal-hifi-2026-suv-428811", "14 okt", 0, "SUV", null, null, null),
      BW("Peugeot", "3008", "3008 GT PHEV", "p3008", "Laddhybrid", 4999, 1000, "J BIL Kristianstad", "Kristianstad", "skane-lan/peugeot-3008-gt-phev-195hk-privatleasing-2026-suv-377247", "14 sep", 0, "SUV", null, null, null),
      BW("Peugeot", "3008", "3008 GT PHEV", "p3008", "Laddhybrid", 4999, 1000, "J BIL Helsingborg", "Helsingborg", "skane-lan/peugeot-3008-gt-phev-195hk-privatleasing-2026-suv-377141", "14 sep", 0, "SUV", null, null, null),
      BW("Peugeot", "3008", "3008 GT PHEV", "p3008", "Laddhybrid", 4999, 1000, "J BIL Ängelholm", "Ängelholm", "skane-lan/peugeot-3008-gt-phev-195hk-privatleasing-2026-suv-377004", "14 sep", 0, "SUV", null, null, null),
      BW("Peugeot", "3008", "3008 GT PHEV", "p3008", "Laddhybrid", 4999, 1000, "J BIL Jönköping", "Jönköping", "jonkopings-lan/peugeot-3008-gt-phev-195hk-privatleasing-2026-suv-376859", "14 sep", 0, "SUV", null, null, null),
      BW("Peugeot", "3008", "3008 GT PHEV", "p3008", "Laddhybrid", 4999, 1000, "J BIL Falkenberg", "Falkenberg", "hallands-lan/peugeot-3008-gt-phev-195hk-privatleasing-2026-suv-376405", "14 sep", 0, "SUV", null, null, null),
      BW("Peugeot", "3008", "3008 GT Edition", "p3008", "Laddhybrid", 4999, 0, "Aros Auto AB", "Västerås", "vastmanlands-lan/peugeot-3008-gt-edition-plug-in-hybrid-privatleasing-2026-suv-333168", "13 aug", 0, "SUV", null, null, {"v": "t"}),
      BW("Peugeot", "3008", "3008 GT Plug-in", "p3008", "Laddhybrid", 4999, 1000, "Dala Bilgalleri AB", "Borlänge", "dalarnas-lan/peugeot-3008-gt-plug-in-hybrid-85km-195hk-privatleasing-2026-suv-330777", "13 aug", 0, "SUV", null, null, null),
      BW("Peugeot", "3008", "3008 GT PHEV", "p3008", "Laddhybrid", 4999, 1000, "Uppsala Bilgalleri AB", "Uppsala", "uppsala-lan/peugeot-3008-gt-phev-el-rackvidd-85km-55l-tank-privatleasing-2026-suv-328414", "13 aug", 0, "SUV", null, null, null),
      BW("Peugeot", "3008", "3008 GT PHEV", "p3008", "Laddhybrid", 4999, 1000, "J Bil Linköping", "Linköping", "ostergotlands-lan/peugeot-3008-gt-phev-195hk-privatleasing-2026-suv-285628", "3 jul", 0, "SUV", null, null, null),
      BW("Peugeot", "3008", "3008 GT PLUG-IN-HYBRID", "p3008", "Laddhybrid", 4999, 1000, "Eksjö Bilaffär AB", "Eksjö", "jonkopings-lan/peugeot-3008-gt-plug-in-hybrid-automat-privatleasing-2026-suv-275921", "26 jun", 0, "SUV", null, null, null),
      BW("Peugeot", "3008", "3008 GT PHEV", "p3008", "Laddhybrid", 4999, 1000, "J BIL Täby", "Täby", "stockholms-lan/peugeot-3008-gt-phev-195hk-privatleasing-2026-suv-270663", "26 jun", 0, "SUV", null, null, null),
      BW("Peugeot", "3008", "3008 GT Plug-in", "p3008", "Laddhybrid", 4999, 1500, "Deluxe Bil AB", "Varberg", "hallands-lan/peugeot-3008-gt-plug-in-hybrid-225hk-privatleasing-4999-kr-man-2026-suv-270304", "26 jun", 0, "SUV", null, null, {"v": "t", "vp": 498}),
      BW("Peugeot", "3008", "3008 GT PHEV", "p3008", "Laddhybrid", 4999, 1000, "J Bil Sätra", "Skärholmen", "stockholms-lan/peugeot-3008-gt-phev-195hk-privatleasing-2026-suv-268945", "26 jun", 0, "SUV", null, null, null),
      BW("Peugeot", "3008", "3008 GT PHEV", "p3008", "Laddhybrid", 4999, 1000, "J BIL Vällingby", "Vällingby", "stockholms-lan/peugeot-3008-gt-phev-195hk-privatleasing-2026-suv-254513", "26 jun", 0, "SUV", null, null, null),
      BW("Peugeot", "3008", "3008 GT PHEV", "p3008", "Laddhybrid", 4999, 1000, "J BIL Tagene", "Hisings Kärra", "vastra-gotalands-lan/peugeot-3008-gt-phev-195hk-privatleasing-2026-suv-252250", "26 jun", 0, "SUV", null, null, null),
      BW("Peugeot", "3008", "3008 GT PHEV", "p3008", "Laddhybrid", 4999, 1000, "J BIL Väsby", "Upplands Väsby", "stockholms-lan/peugeot-3008-gt-phev-195hk-privatleasing-2026-suv-250248", "26 jun", 0, "SUV", null, null, null),
      BW("Peugeot", "3008", "3008 GT PHEV", "p3008", "Laddhybrid", 4999, 1000, "J BIL Haninge", "Handen", "stockholms-lan/peugeot-3008-gt-phev-195hk-privatleasing-2026-suv-249098", "26 jun", 0, "SUV", null, null, null),
      BW("Peugeot", "3008", "3008 GT PHEV", "p3008", "Laddhybrid", 4999, 1000, "J BIL Frölunda", "Västra Frölunda", "vastra-gotalands-lan/peugeot-3008-gt-phev-195hk-privatleasing-2026-suv-245787", "26 jun", 0, "SUV", null, null, null),
      BW("Peugeot", "3008", "3008 Plug-In Hybrid", "p3008", "Laddhybrid", 5192, 1000, "Eksjö Bilaffär AB", "Eksjö", "jonkopings-lan/peugeot-3008-plug-in-hybrid-225hk-automat-privatleasing-2026-suv-344788", "20 aug", 0, "SUV", null, null, null),
      BW("Peugeot", "408", "408", null, "Bensin", 3299, 1000, "Biltjänst Truvegatan Lidköping", "Lidköping", "vastra-gotalands-lan/peugeot-408-privatleasing-fran-laga-3299-man-inkl-service-2027-crossover-491902", "3 dec", 0, "SUV", null, null, null),
      BW("Peugeot", "408", "408 GT Hybrid", null, "Hybrid", 3299, 1000, "Svema Bil AB", "Karlstad", "varmlands-lan/peugeot-408-gt-hybrid-auto-privatleasing-3-299kr-man-2026-crossover-430510", "15 okt", 0, "SUV", null, null, null),
      BW("Peugeot", "408", "408 Edition Hybrid", null, "Hybrid", 3299, 0, "Aros Auto AB", "Västerås", "vastmanlands-lan/peugeot-408-edition-hybrid-automat-facelift-privatleasing-3299-2026-crossover-332805", "13 aug", 0, "SUV", null, null, {"v": "t"}),
      BW("Peugeot", "408", "408 GT Hybrid", null, "Hybrid", 3299, 1000, "Dala Bilgalleri AB", "Borlänge", "dalarnas-lan/peugeot-408-gt-hybrid-145-e-dsc-privatleasing-2026-crossover-330742", "13 aug", 0, "SUV", null, null, {"v": "t"}),
      BW("Peugeot", "408", "408 Hybrid GT", null, "Hybrid", 3299, 0, "Bilkompani Karlskrona", "Karlskrona", "blekinge-lan/peugeot-408-hybrid-gt-privatleasing-3299kr-man-ink-serviceavtal-2026-crossover-271057", "26 jun", 0, "SUV", null, null, null),
      BW("Peugeot", "408", "408 GT Hybrid", null, "Hybrid", 3299, 1500, "Deluxe Bil AB", "Varberg", "hallands-lan/peugeot-408-gt-hybrid-145hk-aut-privatleasing-3299-kr-man-2026-crossover-270156", "26 jun", 0, "SUV", null, null, {"v": "t", "vp": 384}),
      BW("Peugeot", "408", "408 GT Hybrid", null, "Hybrid", 3745, 0, "Eksjö Bilaffär AB", "Eksjö", "jonkopings-lan/peugeot-408-gt-hybrid-145hk-automat-privatleasing-2026-crossover-275669", "26 jun", 0, "SUV", null, null, null),
      BW("Peugeot", "408", "408 Hybrid PureTech", null, "Hybrid", 3938, 0, "Eksjö Bilaffär AB", "Eksjö", "jonkopings-lan/peugeot-408-hybrid-puretech-145hk-gt-exclusive-drag-privatleasing-2026-crossover-435100", "20 okt", 0, "SUV", null, null, null),
      BW("Peugeot", "5008", "5008 GT Hybrid", "p5008", "Hybrid", 3299, 1000, "J BIL Kristianstad", "Kristianstad", "skane-lan/peugeot-5008-gt-hybrid-145hk-privatleasing-2026-suv-377239", "14 sep", 0, "SUV", null, null, null),
      BW("Peugeot", "5008", "5008 GT Hybrid", "p5008", "Hybrid", 3299, 1000, "J BIL Helsingborg", "Helsingborg", "skane-lan/peugeot-5008-gt-hybrid-145hk-privatleasing-2026-suv-377135", "14 sep", 0, "SUV", null, null, null),
      BW("Peugeot", "5008", "5008 GT Hybrid", "p5008", "Hybrid", 3299, 1000, "J BIL Ängelholm", "Ängelholm", "skane-lan/peugeot-5008-gt-hybrid-145hk-privatleasing-2026-suv-377000", "14 sep", 0, "SUV", null, null, null),
      BW("Peugeot", "5008", "5008 GT Hybrid", "p5008", "Hybrid", 3299, 1000, "J BIL Jönköping", "Jönköping", "jonkopings-lan/peugeot-5008-gt-hybrid-145hk-privatleasing-2026-suv-376854", "14 sep", 0, "SUV", null, null, null),
      BW("Peugeot", "5008", "5008 GT Hybrid", "p5008", "Hybrid", 3299, 1000, "J BIL Falkenberg", "Falkenberg", "hallands-lan/peugeot-5008-gt-hybrid-145hk-privatleasing-2026-suv-376398", "14 sep", 0, "SUV", null, null, null),
      BW("Peugeot", "5008", "5008 GT Hybrid", "p5008", "Hybrid", 3299, 1000, "J Bil Linköping", "Linköping", "ostergotlands-lan/peugeot-5008-gt-hybrid-145hk-privatleasing-2026-suv-285630", "3 jul", 0, "SUV", null, null, null),
      BW("Peugeot", "5008", "5008 GT Hybrid", "p5008", "Hybrid", 3299, 1000, "J BIL Täby", "Täby", "stockholms-lan/peugeot-5008-gt-hybrid-145hk-privatleasing-2026-suv-270606", "26 jun", 0, "SUV", null, null, null),
      BW("Peugeot", "5008", "5008 GT Hybrid", "p5008", "Hybrid", 3299, 1500, "Deluxe Bil AB", "Varberg", "hallands-lan/peugeot-5008-gt-hybrid-aut-7-sits-kampanj-privatleasing-3299-kr-man-2026-suv-270269", "26 jun", 0, "SUV", null, null, {"t": "2026-12-31", "v": "t", "vp": 424}),
      BW("Peugeot", "5008", "5008 GT Hybrid", "p5008", "Hybrid", 3299, 1000, "J Bil Sätra", "Skärholmen", "stockholms-lan/peugeot-5008-gt-hybrid-145hk-privatleasing-2026-suv-268924", "26 jun", 0, "SUV", null, null, null),
      BW("Peugeot", "5008", "5008 GT Hybrid", "p5008", "Hybrid", 3299, 1000, "J BIL Vällingby", "Vällingby", "stockholms-lan/peugeot-5008-gt-hybrid-145hk-privatleasing-2026-suv-254460", "26 jun", 0, "SUV", null, null, null),
      BW("Peugeot", "5008", "5008 GT Hybrid", "p5008", "Hybrid", 3299, 1000, "J BIL Tagene", "Hisings Kärra", "vastra-gotalands-lan/peugeot-5008-gt-hybrid-145hk-privatleasing-2026-suv-252138", "26 jun", 0, "SUV", null, null, null),
      BW("Peugeot", "5008", "5008 GT Hybrid", "p5008", "Hybrid", 3299, 1000, "J BIL Väsby", "Upplands Väsby", "stockholms-lan/peugeot-5008-gt-hybrid-145hk-privatleasing-2026-suv-250119", "26 jun", 0, "SUV", null, null, null),
      BW("Peugeot", "5008", "5008 GT Hybrid", "p5008", "Hybrid", 3299, 1000, "J BIL Haninge", "Handen", "stockholms-lan/peugeot-5008-gt-hybrid-145hk-privatleasing-2026-suv-249064", "26 jun", 0, "SUV", null, null, null),
      BW("Peugeot", "5008", "5008 GT Hybrid", "p5008", "Hybrid", 3299, 1000, "J BIL Frölunda", "Västra Frölunda", "vastra-gotalands-lan/peugeot-5008-gt-hybrid-145hk-privatleasing-2026-suv-245409", "26 jun", 0, "SUV", null, null, null),
      BW("Peugeot", "5008", "5008 GT Hybrid", "p5008", "Hybrid", 3399, 0, "Aros Auto AB", "Västerås", "vastmanlands-lan/peugeot-5008-gt-hybrid-aut-privatleasing-fran-3399-man-2026-suv-333352", "13 aug", 0, "SUV", null, null, {"v": "t"}),
      BW("Peugeot", "5008", "5008 GT HYBRID", "p5008", "Hybrid", 3399, 1000, "Dala Bilgalleri AB", "Borlänge", "dalarnas-lan/peugeot-5008-gt-hybrid-145-e-dsc-7-sits-privatleasing-2026-suv-330642", "13 aug", 0, "SUV", null, null, {"v": "t"}),
      BW("Peugeot", "5008", "5008 GT HYBRID", "p5008", "Hybrid", 3399, 1000, "Uppsala Bilgalleri AB", "Uppsala", "uppsala-lan/peugeot-5008-gt-hybrid-automat-7-sits-36man-privatleasing-2025-suv-328359", "13 aug", 0, "SUV", null, null, null),
      BW("Peugeot", "5008", "5008 GT HYBRID", "p5008", "Hybrid", 3399, 1000, "Eksjö Bilaffär AB", "Eksjö", "jonkopings-lan/peugeot-5008-gt-hybrid-145hk-automat-7-sits-privatleasing-2026-suv-275974", "26 jun", 0, "SUV", null, null, null),
      BW("Peugeot", "5008", "5008 Hybrid PureTech", "p5008", "Hybrid", 3399, 0, "Eksjö Bilaffär AB", "Eksjö", "jonkopings-lan/peugeot-5008-hybrid-puretech-145-automat-7-sits-privatleasing-2026-suv-275743", "26 jun", 0, "SUV", null, null, null),
      BW("Peugeot", "5008", "5008 GT Hybrid", "p5008", "Hybrid", 3399, 0, "Bendt Bil AB", "Halmstad", "hallands-lan/peugeot-5008-gt-hybrid-7-sits-privatleasing-3-399-man-2026-suv-273019", "26 jun", 0, "SUV", null, null, {"v": "t", "vp": 378}),
      BW("Peugeot", "5008", "5008 GT Hybrid", "p5008", "Hybrid", 3399, 0, "Bilkompani Karlskrona", "Karlskrona", "blekinge-lan/peugeot-5008-gt-hybrid-privatleasing-fran-3399-kr-man-7-sitsig-2026-suv-271023", "26 jun", 0, "SUV", null, null, null),
      BW("Peugeot", "5008", "5008 GT Ultimate", "p5008", "Hybrid", 3899, 1000, "J BIL Jönköping", "Jönköping", "jonkopings-lan/peugeot-5008-gt-ultimate-hybrid-145hk-privatleasing-2026-suv-466927", "12 nov", 0, "SUV", null, null, null),
      BW("Peugeot", "5008", "5008 GT Ultimate", "p5008", "Hybrid", 3899, 1000, "J BIL Falkenberg", "Falkenberg", "hallands-lan/peugeot-5008-gt-ultimate-hybrid-145hk-privatleasing-2026-suv-466425", "12 nov", 0, "SUV", null, null, null),
      BW("Peugeot", "5008", "5008 GT Ultimate", "p5008", "Hybrid", 3899, 1000, "J BIL Helsingborg", "Helsingborg", "skane-lan/peugeot-5008-gt-ultimate-hybrid-145hk-privatleasing-2026-suv-466334", "12 nov", 0, "SUV", null, null, null),
      BW("Peugeot", "5008", "5008 GT Ultimate", "p5008", "Hybrid", 3899, 1000, "J BIL Kristianstad", "Kristianstad", "skane-lan/peugeot-5008-gt-ultimate-hybrid-145hk-privatleasing-2026-suv-466264", "12 nov", 0, "SUV", null, null, null),
      BW("Peugeot", "5008", "5008 GT Ultimate", "p5008", "Hybrid", 3899, 1000, "J Bil Norrtälje", "Norrtälje", "stockholms-lan/peugeot-5008-gt-ultimate-hybrid-145hk-privatleasing-2026-suv-466138", "12 nov", 0, "SUV", null, null, null),
      BW("Peugeot", "5008", "5008 GT Ultimate", "p5008", "Hybrid", 3899, 1000, "J BIL Lund", "Lund", "skane-lan/peugeot-5008-gt-ultimate-hybrid-145hk-privatleasing-2026-suv-466080", "12 nov", 0, "SUV", null, null, null),
      BW("Peugeot", "5008", "5008 GT Ultimate", "p5008", "Hybrid", 3899, 1000, "J BIL Ängelholm", "Ängelholm", "skane-lan/peugeot-5008-gt-ultimate-hybrid-145hk-privatleasing-2026-suv-465978", "12 nov", 0, "SUV", null, null, null),
      BW("Peugeot", "5008", "5008 GT Ultimate", "p5008", "Hybrid", 3899, 1000, "J Bil Linköping", "Linköping", "ostergotlands-lan/peugeot-5008-gt-ultimate-hybrid-145hk-privatleasing-2026-suv-465712", "12 nov", 0, "SUV", null, null, null),
      BW("Peugeot", "5008", "5008 GT Ultimate", "p5008", "Hybrid", 3899, 1000, "J BIL Täby", "Täby", "stockholms-lan/peugeot-5008-gt-ultimate-hybrid-145hk-privatleasing-2026-suv-465704", "12 nov", 0, "SUV", null, null, null),
      BW("Peugeot", "5008", "5008 GT Ultimate", "p5008", "Hybrid", 3899, 1000, "J BIL Vällingby", "Vällingby", "stockholms-lan/peugeot-5008-gt-ultimate-hybrid-145hk-privatleasing-2026-suv-465702", "12 nov", 0, "SUV", null, null, null),
      BW("Peugeot", "5008", "5008 GT Ultimate", "p5008", "Hybrid", 3899, 1000, "J Bil Sätra", "Skärholmen", "stockholms-lan/peugeot-5008-gt-ultimate-hybrid-145hk-privatleasing-2026-suv-465681", "12 nov", 0, "SUV", null, null, null),
      BW("Peugeot", "5008", "5008 GT Ultimate", "p5008", "Hybrid", 3899, 1000, "J BIL Väsby", "Upplands Väsby", "stockholms-lan/peugeot-5008-gt-ultimate-hybrid-145hk-privatleasing-2026-suv-465603", "12 nov", 0, "SUV", null, null, null),
      BW("Peugeot", "5008", "5008 GT Ultimate", "p5008", "Hybrid", 3899, 1000, "J BIL Frölunda", "Västra Frölunda", "vastra-gotalands-lan/peugeot-5008-gt-ultimate-hybrid-145hk-privatleasing-2026-suv-465629", "12 nov", 0, "SUV", null, null, null),
      BW("Peugeot", "5008", "5008 GT Ultimate", "p5008", "Hybrid", 3899, 1000, "J BIL Tagene", "Hisings Kärra", "vastra-gotalands-lan/peugeot-5008-gt-ultimate-hybrid-145hk-privatleasing-2026-suv-465588", "12 nov", 0, "SUV", null, null, null),
      BW("Peugeot", "5008", "5008 GT Ultimate", "p5008", "Hybrid", 3899, 1000, "J BIL Haninge", "Handen", "stockholms-lan/peugeot-5008-gt-ultimate-hybrid-145hk-privatleasing-2026-suv-465568", "12 nov", 0, "SUV", null, null, null),
      BW("Peugeot", "5008", "5008 GT PHEV", "p5008", "Laddhybrid", 4999, 1000, "J BIL Kristianstad", "Kristianstad", "skane-lan/peugeot-5008-gt-phev-195hk-privatleasing-2026-suv-377243", "14 sep", 0, "SUV", null, null, null),
      BW("Peugeot", "5008", "5008 GT PHEV", "p5008", "Laddhybrid", 4999, 1000, "J BIL Helsingborg", "Helsingborg", "skane-lan/peugeot-5008-gt-phev-195hk-privatleasing-2026-suv-377134", "14 sep", 0, "SUV", null, null, null),
      BW("Peugeot", "5008", "5008 GT PHEV", "p5008", "Laddhybrid", 4999, 1000, "J BIL Ängelholm", "Ängelholm", "skane-lan/peugeot-5008-gt-phev-195hk-privatleasing-2026-suv-376995", "14 sep", 0, "SUV", null, null, null),
      BW("Peugeot", "5008", "5008 GT PHEV", "p5008", "Laddhybrid", 4999, 1000, "J BIL Jönköping", "Jönköping", "jonkopings-lan/peugeot-5008-gt-phev-195hk-privatleasing-2026-suv-376851", "14 sep", 0, "SUV", null, null, null),
      BW("Peugeot", "5008", "5008 GT PHEV", "p5008", "Laddhybrid", 4999, 1000, "J BIL Falkenberg", "Falkenberg", "hallands-lan/peugeot-5008-gt-phev-195hk-privatleasing-2026-suv-376397", "14 sep", 0, "SUV", null, null, null),
      BW("Peugeot", "5008", "5008 GT Edition", "p5008", "Laddhybrid", 4999, 0, "Aros Auto AB", "Västerås", "vastmanlands-lan/peugeot-5008-gt-edition-plug-in-hybrid-privatleasing-2026-suv-333175", "13 aug", 0, "SUV", null, null, {"v": "t"}),
      BW("Peugeot", "5008", "5008 GT PHEV", "p5008", "Laddhybrid", 4999, 1000, "J Bil Linköping", "Linköping", "ostergotlands-lan/peugeot-5008-gt-phev-195hk-privatleasing-2026-suv-285626", "3 jul", 0, "SUV", null, null, null),
      BW("Peugeot", "5008", "5008 GT Plug-In-Hybrid", "p5008", "El", 4999, 0, "Eksjö Bilaffär AB", "Eksjö", "jonkopings-lan/peugeot-5008-gt-plug-in-hybrid-automat-7-sits-privatleasing-2026-suv-275856", "26 jun", 0, "SUV", null, null, null),
      BW("Peugeot", "5008", "5008 GT Plug-In", "p5008", "Laddhybrid", 4999, 0, "Eksjö Bilaffär AB", "Eksjö", "jonkopings-lan/peugeot-5008-gt-plug-in-hybrid-225hk-automat-privatleasing-7-sits-2026-suv-275839", "26 jun", 0, "SUV", null, null, null),
      BW("Peugeot", "5008", "5008 GT PHEV", "p5008", "Laddhybrid", 4999, 1000, "J BIL Täby", "Täby", "stockholms-lan/peugeot-5008-gt-phev-195hk-privatleasing-2026-suv-270640", "26 jun", 0, "SUV", null, null, null),
      BW("Peugeot", "5008", "5008 GT Plug-in", "p5008", "Laddhybrid", 4999, 1500, "Deluxe Bil AB", "Varberg", "hallands-lan/peugeot-5008-gt-plug-in-hybrid-85km-7-sits-privatleasing-4999-kr-man-2026-suv-270292", "26 jun", 0, "SUV", null, null, {"v": "t", "vp": 498}),
      BW("Peugeot", "5008", "5008 GT PHEV", "p5008", "Laddhybrid", 4999, 1000, "J Bil Sätra", "Skärholmen", "stockholms-lan/peugeot-5008-gt-phev-195hk-privatleasing-2026-suv-268958", "26 jun", 0, "SUV", null, null, null),
      BW("Peugeot", "5008", "5008 GT PHEV", "p5008", "Laddhybrid", 4999, 1000, "J BIL Vällingby", "Vällingby", "stockholms-lan/peugeot-5008-gt-phev-195hk-privatleasing-2026-suv-254493", "26 jun", 0, "SUV", null, null, null),
      BW("Peugeot", "5008", "5008 GT PHEV", "p5008", "Laddhybrid", 4999, 1000, "J BIL Tagene", "Hisings Kärra", "vastra-gotalands-lan/peugeot-5008-gt-phev-195hk-privatleasing-2026-suv-252242", "26 jun", 0, "SUV", null, null, null),
      BW("Peugeot", "5008", "5008 GT PHEV", "p5008", "Laddhybrid", 4999, 1000, "J BIL Väsby", "Upplands Väsby", "stockholms-lan/peugeot-5008-gt-phev-195hk-privatleasing-2026-suv-250246", "26 jun", 0, "SUV", null, null, null),
      BW("Peugeot", "5008", "5008 GT PHEV", "p5008", "Laddhybrid", 4999, 1000, "J BIL Haninge", "Handen", "stockholms-lan/peugeot-5008-gt-phev-195hk-privatleasing-2026-suv-249079", "26 jun", 0, "SUV", null, null, null),
      BW("Peugeot", "5008", "5008 GT PHEV", "p5008", "Laddhybrid", 4999, 1000, "J BIL Frölunda", "Västra Frölunda", "vastra-gotalands-lan/peugeot-5008-gt-phev-195hk-privatleasing-2026-suv-245767", "26 jun", 0, "SUV", null, null, null),
      BW("Peugeot", "5008", "5008 GT Ultimate", "p5008", "Hybrid", 5499, 0, "Dala Bilgalleri AB", "Borlänge", "dalarnas-lan/peugeot-5008-gt-ultimate-plug-in-hybrid-7-sits-privatleasing-2026-suv-330750", "13 aug", 0, "SUV", null, null, {"v": "t"}),
      BW("Peugeot", "e-2008", "e-2008 GT", "pe2008", "El", 3899, 1000, "J BIL Kristianstad", "Kristianstad", "skane-lan/peugeot-e-2008-gt-privatleasing-2026-halvkombi-377249", "14 sep", 0, "Halvkombi/sedan", null, null, {"r": 406}),
      BW("Peugeot", "e-2008", "e-2008 GT", "pe2008", "El", 3899, 1000, "J BIL Helsingborg", "Helsingborg", "skane-lan/peugeot-e-2008-gt-privatleasing-2026-halvkombi-377143", "14 sep", 0, "Halvkombi/sedan", null, null, {"r": 406}),
      BW("Peugeot", "e-2008", "e-2008 GT", "pe2008", "El", 3899, 1000, "J BIL Ängelholm", "Ängelholm", "skane-lan/peugeot-e-2008-gt-privatleasing-2026-halvkombi-377005", "14 sep", 0, "Halvkombi/sedan", null, null, {"r": 406}),
      BW("Peugeot", "e-2008", "e-2008 GT", "pe2008", "El", 3899, 1000, "J BIL Jönköping", "Jönköping", "jonkopings-lan/peugeot-e-2008-gt-privatleasing-2026-halvkombi-376862", "14 sep", 0, "Halvkombi/sedan", null, null, {"r": 406}),
      BW("Peugeot", "e-2008", "e-2008 GT", "pe2008", "El", 3899, 1000, "J BIL Falkenberg", "Falkenberg", "hallands-lan/peugeot-e-2008-gt-privatleasing-2026-halvkombi-376407", "14 sep", 0, "Halvkombi/sedan", null, null, {"r": 406}),
      BW("Peugeot", "e-2008", "e-2008 GT Elbil", "pe2008", "El", 3899, 0, "Aros Auto AB", "Västerås", "vastmanlands-lan/peugeot-e-2008-gt-elbil-privatleasing-2026-halvkombi-333120", "13 aug", 0, "Halvkombi/sedan", null, null, {"v": "t", "r": 408}),
      BW("Peugeot", "e-2008", "e-2008 GT 406km", "pe2008", "El", 3899, 1000, "Dala Bilgalleri AB", "Borlänge", "dalarnas-lan/peugeot-e-2008-gt-406km-rackvidd-privatleasing-2026-halvkombi-330874", "13 aug", 0, "Halvkombi/sedan", null, null, null),
      BW("Peugeot", "e-2008", "e-2008 GT, 406km", "pe2008", "El", 3899, 1000, "Uppsala Bilgalleri AB", "Uppsala", "uppsala-lan/peugeot-e-2008-gt-406km-privatleasing-36man-bakkamera-carplay-2026-halvkombi-328415", "13 aug", 0, "Halvkombi/sedan", null, null, null),
      BW("Peugeot", "e-2008", "e-2008 GT", "pe2008", "El", 3899, 1000, "J Bil Linköping", "Linköping", "ostergotlands-lan/peugeot-e-2008-gt-privatleasing-2026-halvkombi-285633", "3 jul", 0, "Halvkombi/sedan", null, null, {"r": 406}),
      BW("Peugeot", "e-2008", "e-2008 GT Automat", "pe2008", "El", 3899, 0, "Eksjö Bilaffär AB", "Eksjö", "jonkopings-lan/peugeot-e-2008-gt-automat-privatleasing-2026-halvkombi-275947", "26 jun", 0, "Halvkombi/sedan", null, null, null),
      BW("Peugeot", "e-2008", "e-2008 GT", "pe2008", "El", 3899, 0, "Bilkompani Karlskrona", "Karlskrona", "blekinge-lan/peugeot-e-2008-gt-privatleasing-156hk-54kwh-ink-serviceavtal-2026-halvkombi-271110", "26 jun", 0, "Halvkombi/sedan", null, null, null),
      BW("Peugeot", "e-2008", "e-2008 GT", "pe2008", "El", 3899, 1000, "J BIL Täby", "Täby", "stockholms-lan/peugeot-e-2008-gt-privatleasing-2026-halvkombi-270665", "26 jun", 0, "Halvkombi/sedan", null, null, {"r": 406}),
      BW("Peugeot", "e-2008", "e-2008 GT 156hk", "pe2008", "El", 3899, 1500, "Deluxe Bil AB", "Varberg", "hallands-lan/peugeot-e-2008-gt-156hk-406km-privatleasing-3899-kr-man-2026-halvkombi-270310", "26 jun", 0, "Halvkombi/sedan", null, null, {"v": "t", "vp": 344}),
      BW("Peugeot", "e-2008", "e-2008 GT", "pe2008", "El", 3899, 1000, "J Bil Sätra", "Skärholmen", "stockholms-lan/peugeot-e-2008-gt-privatleasing-2026-halvkombi-268953", "26 jun", 0, "Halvkombi/sedan", null, null, {"r": 406}),
      BW("Peugeot", "e-2008", "e-2008 GT", "pe2008", "El", 3899, 1000, "J BIL Vällingby", "Vällingby", "stockholms-lan/peugeot-e-2008-gt-privatleasing-2026-halvkombi-254515", "26 jun", 0, "Halvkombi/sedan", null, null, {"r": 406}),
      BW("Peugeot", "e-2008", "e-2008 GT", "pe2008", "El", 3899, 1000, "J BIL Tagene", "Hisings Kärra", "vastra-gotalands-lan/peugeot-e-2008-gt-privatleasing-2026-halvkombi-252263", "26 jun", 0, "Halvkombi/sedan", null, null, {"r": 406}),
      BW("Peugeot", "e-2008", "e-2008 GT", "pe2008", "El", 3899, 1000, "J BIL Väsby", "Upplands Väsby", "stockholms-lan/peugeot-e-2008-gt-privatleasing-2026-halvkombi-250150", "26 jun", 0, "Halvkombi/sedan", null, null, {"r": 406}),
      BW("Peugeot", "e-2008", "e-2008 GT", "pe2008", "El", 3899, 1000, "J BIL Haninge", "Handen", "stockholms-lan/peugeot-e-2008-gt-privatleasing-2026-halvkombi-249110", "26 jun", 0, "Halvkombi/sedan", null, null, {"r": 406}),
      BW("Peugeot", "e-2008", "e-2008 GT", "pe2008", "El", 3899, 1000, "J BIL Frölunda", "Västra Frölunda", "vastra-gotalands-lan/peugeot-e-2008-gt-privatleasing-2026-halvkombi-245807", "26 jun", 0, "Halvkombi/sedan", null, null, {"r": 406}),
      BW("Peugeot", "e-2008", "e-2008 GT 54 kWh", "pe2008", "El", 4014, 1000, "Eksjö Bilaffär AB", "Eksjö", "jonkopings-lan/peugeot-e-2008-gt-54-kwh-156hk-automat-privatleasing-2026-halvkombi-347188", "22 aug", 0, "Halvkombi/sedan", null, null, null),
      BW("Peugeot", "e-3008", "e-3008 GT", null, "El", 4999, 1000, "J BIL Kristianstad", "Kristianstad", "skane-lan/peugeot-e-3008-gt-privatleasing-2026-suv-377245", "14 sep", 0, "SUV", null, null, {"r": 525}),
      BW("Peugeot", "e-3008", "e-3008 GT", null, "El", 4999, 1000, "J BIL Helsingborg", "Helsingborg", "skane-lan/peugeot-e-3008-gt-privatleasing-2026-suv-377139", "14 sep", 0, "SUV", null, null, {"r": 525}),
      BW("Peugeot", "e-3008", "e-3008 GT", null, "El", 4999, 1000, "J BIL Ängelholm", "Ängelholm", "skane-lan/peugeot-e-3008-gt-privatleasing-2026-suv-377002", "14 sep", 0, "SUV", null, null, {"r": 525}),
      BW("Peugeot", "e-3008", "e-3008 GT", null, "El", 4999, 1000, "J BIL Jönköping", "Jönköping", "jonkopings-lan/peugeot-e-3008-gt-privatleasing-2026-suv-376857", "14 sep", 0, "SUV", null, null, {"r": 525}),
      BW("Peugeot", "e-3008", "e-3008 GT", null, "El", 4999, 1000, "J BIL Falkenberg", "Falkenberg", "hallands-lan/peugeot-e-3008-gt-privatleasing-2026-suv-376403", "14 sep", 0, "SUV", null, null, {"r": 525}),
      BW("Peugeot", "e-3008", "e-3008 GT Automat", null, "El", 4999, 0, "Eksjö Bilaffär AB", "Eksjö", "jonkopings-lan/peugeot-e-3008-gt-automat-privatleasing-2026-suv-368112", "7 sep", 0, "SUV", null, null, null),
      BW("Peugeot", "e-3008", "e-3008 GT", null, "El", 4999, 0, "Bilkompani Karlskrona", "Karlskrona", "blekinge-lan/peugeot-e-3008-gt-privatleasing-fran-4999-ink-serviceavtal-2026-suv-367315", "7 sep", 0, "SUV", null, null, null),
      BW("Peugeot", "e-3008", "e-3008 GT Edition", null, "El", 4999, 0, "Aros Auto AB", "Västerås", "vastmanlands-lan/peugeot-e-3008-gt-edition-elbil-privatleasing-2026-suv-333155", "13 aug", 0, "SUV", null, null, {"v": "t", "r": 525}),
      BW("Peugeot", "e-3008", "e-3008 GT 525km", null, "El", 4999, 1000, "Dala Bilgalleri AB", "Borlänge", "dalarnas-lan/peugeot-e-3008-gt-525km-privatleasing-2026-suv-330829", "13 aug", 0, "SUV", null, null, null),
      BW("Peugeot", "e-3008", "e-3008 GT, 525km", null, "El", 4999, 1000, "Uppsala Bilgalleri AB", "Uppsala", "uppsala-lan/peugeot-e-3008-gt-525km-privatleasing-motoriserad-baklucka-2026-suv-328420", "13 aug", 0, "SUV", null, null, null),
      BW("Peugeot", "e-3008", "e-3008 GT", null, "El", 4999, 1000, "J Bil Linköping", "Linköping", "ostergotlands-lan/peugeot-e-3008-gt-privatleasing-2026-suv-285627", "3 jul", 0, "SUV", null, null, {"r": 525}),
      BW("Peugeot", "e-3008", "e-3008 GT 73 kWh", null, "El", 4999, 0, "Eksjö Bilaffär AB", "Eksjö", "jonkopings-lan/peugeot-e-3008-gt-73-kwh-automat-privatleasing-2026-suv-275892", "26 jun", 0, "SUV", null, null, null),
      BW("Peugeot", "e-3008", "e-3008 GT", null, "El", 4999, 1000, "J BIL Täby", "Täby", "stockholms-lan/peugeot-e-3008-gt-privatleasing-2026-suv-270659", "26 jun", 0, "SUV", null, null, {"r": 525}),
      BW("Peugeot", "e-3008", "e-3008 GT 213hk", null, "El", 4999, 1500, "Deluxe Bil AB", "Varberg", "hallands-lan/peugeot-e-3008-gt-213hk-525-km-privatleasing-4999-kr-man-2026-suv-270306", "26 jun", 0, "SUV", null, null, {"v": "t", "vp": 498}),
      BW("Peugeot", "e-3008", "e-3008 GT", null, "El", 4999, 1000, "J Bil Sätra", "Skärholmen", "stockholms-lan/peugeot-e-3008-gt-privatleasing-2026-suv-268948", "26 jun", 0, "SUV", null, null, {"r": 525}),
      BW("Peugeot", "e-3008", "e-3008 GT", null, "El", 4999, 1000, "J BIL Vällingby", "Vällingby", "stockholms-lan/peugeot-e-3008-gt-privatleasing-2026-suv-254503", "26 jun", 0, "SUV", null, null, {"r": 525}),
      BW("Peugeot", "e-3008", "e-3008 GT", null, "El", 4999, 1000, "J BIL Tagene", "Hisings Kärra", "vastra-gotalands-lan/peugeot-e-3008-gt-privatleasing-2026-suv-252267", "26 jun", 0, "SUV", null, null, {"r": 525}),
      BW("Peugeot", "e-3008", "e-3008 GT", null, "El", 4999, 1000, "J BIL Väsby", "Upplands Väsby", "stockholms-lan/peugeot-e-3008-gt-privatleasing-2026-suv-250163", "26 jun", 0, "SUV", null, null, {"r": 525}),
      BW("Peugeot", "e-3008", "e-3008 GT", null, "El", 4999, 1000, "J BIL Haninge", "Handen", "stockholms-lan/peugeot-e-3008-gt-privatleasing-2026-suv-249085", "26 jun", 0, "SUV", null, null, {"r": 525}),
      BW("Peugeot", "e-3008", "e-3008 GT", null, "El", 4999, 1000, "J BIL Frölunda", "Västra Frölunda", "vastra-gotalands-lan/peugeot-e-3008-gt-privatleasing-2026-suv-245820", "26 jun", 0, "SUV", null, null, {"r": 525}),
      BW("Peugeot", "e-3008", "e-3008 GT 4x4", null, "El", 5499, 1000, "J BIL Kristianstad", "Kristianstad", "skane-lan/peugeot-e-3008-gt-4x4-privatleasing-2026-suv-377241", "14 sep", 0, "SUV", null, null, {"r": 490}),
      BW("Peugeot", "e-3008", "e-3008 GT 4x4", null, "El", 5499, 1000, "J BIL Helsingborg", "Helsingborg", "skane-lan/peugeot-e-3008-gt-4x4-privatleasing-2026-suv-377137", "14 sep", 0, "SUV", null, null, {"r": 490}),
      BW("Peugeot", "e-3008", "e-3008 GT 4x4", null, "El", 5499, 1000, "J BIL Ängelholm", "Ängelholm", "skane-lan/peugeot-e-3008-gt-4x4-privatleasing-2026-suv-376998", "14 sep", 0, "SUV", null, null, {"r": 490}),
      BW("Peugeot", "e-3008", "e-3008 GT 4x4", null, "El", 5499, 1000, "J BIL Jönköping", "Jönköping", "jonkopings-lan/peugeot-e-3008-gt-4x4-privatleasing-2026-suv-376853", "14 sep", 0, "SUV", null, null, {"r": 490}),
      BW("Peugeot", "e-3008", "e-3008 GT 4x4", null, "El", 5499, 1000, "J BIL Falkenberg", "Falkenberg", "hallands-lan/peugeot-e-3008-gt-4x4-privatleasing-2026-suv-376400", "14 sep", 0, "SUV", null, null, {"r": 490}),
      BW("Peugeot", "e-3008", "e-3008 GT 4X4", null, "El", 5499, 1000, "Dala Bilgalleri AB", "Borlänge", "dalarnas-lan/peugeot-e-3008-gt-4x4-490km-325hk-privatleasing-2026-suv-330876", "13 aug", 0, "SUV", null, null, null),
      BW("Peugeot", "e-3008", "e-3008 GT 490km", null, "El", 5499, 1000, "Uppsala Bilgalleri AB", "Uppsala", "uppsala-lan/peugeot-e-3008-gt-490km-4x4-awd-privatleasing-hog-utrustning-2026-suv-328416", "13 aug", 0, "SUV", null, null, null),
      BW("Peugeot", "e-3008", "e-3008 GT 4x4", null, "El", 5499, 1000, "J Bil Linköping", "Linköping", "ostergotlands-lan/peugeot-e-3008-gt-4x4-privatleasing-2026-suv-285629", "3 jul", 0, "SUV", null, null, {"r": 490}),
      BW("Peugeot", "e-3008", "e-3008 GT Dual", null, "El", 5499, 0, "Eksjö Bilaffär AB", "Eksjö", "jonkopings-lan/peugeot-e-3008-gt-dual-motor-4x4-awd-325hk-automat-privaleasing-2026-suv-275817", "26 jun", 0, "SUV", null, null, null),
      BW("Peugeot", "e-3008", "e-3008 GT 4x4", null, "El", 5499, 0, "Bilkompani Karlskrona", "Karlskrona", "blekinge-lan/peugeot-e-3008-gt-4x4-325hk-privatleasing-inklusive-serviceavtal-2026-suv-271112", "26 jun", 0, "SUV", null, null, null),
      BW("Peugeot", "e-3008", "e-3008 GT 4x4", null, "El", 5499, 1000, "J BIL Täby", "Täby", "stockholms-lan/peugeot-e-3008-gt-4x4-privatleasing-2026-suv-270642", "26 jun", 0, "SUV", null, null, {"r": 490}),
      BW("Peugeot", "e-3008", "e-3008 4x4 GT", null, "El", 5499, 1500, "Deluxe Bil AB", "Varberg", "hallands-lan/peugeot-e-3008-4x4-gt-325hk-490km-privatleasing-5499-kr-man-2026-suv-270302", "26 jun", 0, "SUV", null, null, {"v": "t", "vp": 498, "r": 490}),
      BW("Peugeot", "e-3008", "e-3008 GT 4x4", null, "El", 5499, 1000, "J Bil Sätra", "Skärholmen", "stockholms-lan/peugeot-e-3008-gt-4x4-privatleasing-2026-suv-268946", "26 jun", 0, "SUV", null, null, {"r": 490}),
      BW("Peugeot", "e-3008", "e-3008 GT 4x4", null, "El", 5499, 1000, "J BIL Vällingby", "Vällingby", "stockholms-lan/peugeot-e-3008-gt-4x4-privatleasing-2026-suv-254689", "26 jun", 0, "SUV", null, null, {"r": 490}),
      BW("Peugeot", "e-3008", "e-3008 GT 4x4", null, "El", 5499, 1000, "J BIL Tagene", "Hisings Kärra", "vastra-gotalands-lan/peugeot-e-3008-gt-4x4-privatleasing-2026-suv-252247", "26 jun", 0, "SUV", null, null, {"r": 490}),
      BW("Peugeot", "e-3008", "e-3008 GT 4x4", null, "El", 5499, 1000, "J BIL Väsby", "Upplands Väsby", "stockholms-lan/peugeot-e-3008-gt-4x4-privatleasing-2026-suv-250139", "26 jun", 0, "SUV", null, null, {"r": 490}),
      BW("Peugeot", "e-3008", "e-3008 GT 4x4", null, "El", 5499, 1000, "J BIL Haninge", "Handen", "stockholms-lan/peugeot-e-3008-gt-4x4-privatleasing-2026-suv-249088", "26 jun", 0, "SUV", null, null, {"r": 490}),
      BW("Peugeot", "e-3008", "e-3008 GT 4x4", null, "El", 5499, 1000, "J BIL Frölunda", "Västra Frölunda", "vastra-gotalands-lan/peugeot-e-3008-gt-4x4-privatleasing-2026-suv-245771", "26 jun", 0, "SUV", null, null, {"r": 490}),
      BW("Peugeot", "e-5008", "e-5008 GT", null, "El", 4999, 1000, "J BIL Kristianstad", "Kristianstad", "skane-lan/peugeot-e-5008-gt-privatleasing-2026-suv-377237", "14 sep", 0, "SUV", null, null, {"r": 500}),
      BW("Peugeot", "e-5008", "e-5008 GT", null, "El", 4999, 1000, "J BIL Helsingborg", "Helsingborg", "skane-lan/peugeot-e-5008-gt-privatleasing-2026-suv-377131", "14 sep", 0, "SUV", null, null, {"r": 500}),
      BW("Peugeot", "e-5008", "e-5008 GT", null, "El", 4999, 1000, "J BIL Ängelholm", "Ängelholm", "skane-lan/peugeot-e-5008-gt-privatleasing-2026-suv-376994", "14 sep", 0, "SUV", null, null, {"r": 500}),
      BW("Peugeot", "e-5008", "e-5008 GT", null, "El", 4999, 1000, "J BIL Jönköping", "Jönköping", "jonkopings-lan/peugeot-e-5008-gt-privatleasing-2026-suv-376849", "14 sep", 0, "SUV", null, null, {"r": 500}),
      BW("Peugeot", "e-5008", "e-5008 GT", null, "El", 4999, 1000, "J BIL Falkenberg", "Falkenberg", "hallands-lan/peugeot-e-5008-gt-privatleasing-2026-suv-376395", "14 sep", 0, "SUV", null, null, {"r": 500}),
      BW("Peugeot", "e-5008", "e-5008 GT Edition", null, "El", 4999, 0, "Aros Auto AB", "Västerås", "vastmanlands-lan/peugeot-e-5008-gt-edition-elbil-privatleasing-2026-suv-333156", "13 aug", 0, "SUV", null, null, {"v": "t", "r": 500}),
      BW("Peugeot", "e-5008", "e-5008 GT 7-sits", null, "El", 4999, 1000, "Dala Bilgalleri AB", "Borlänge", "dalarnas-lan/peugeot-e-5008-gt-7-sits-525km-privatleasing-2026-suv-330566", "13 aug", 0, "SUV", null, null, null),
      BW("Peugeot", "e-5008", "e-5008 GT, 7sits", null, "El", 4999, 1000, "Uppsala Bilgalleri AB", "Uppsala", "uppsala-lan/peugeot-e-5008-gt-7sits-525km-privatleasing-2026-suv-328407", "13 aug", 0, "SUV", null, null, {"a": "f", "r": 525}),
      BW("Peugeot", "e-5008", "e-5008 GT", null, "El", 4999, 1000, "J Bil Linköping", "Linköping", "ostergotlands-lan/peugeot-e-5008-gt-privatleasing-2026-suv-285621", "3 jul", 0, "SUV", null, null, {"r": 500}),
      BW("Peugeot", "e-5008", "e-5008 GT Automat", null, "El", 4999, 0, "Eksjö Bilaffär AB", "Eksjö", "jonkopings-lan/peugeot-e-5008-gt-automat-7-sits-privatleasing-2026-suv-275938", "26 jun", 0, "SUV", null, null, null),
      BW("Peugeot", "e-5008", "e-5008 GT", null, "El", 4999, 0, "Bilkompani Karlskrona", "Karlskrona", "blekinge-lan/peugeot-e-5008-gt-privatleasing-fran-4999-7-sits-ink-serviceavtal-2026-suv-271108", "26 jun", 0, "SUV", null, null, null),
      BW("Peugeot", "e-5008", "e-5008 GT", null, "El", 4999, 1000, "J BIL Täby", "Täby", "stockholms-lan/peugeot-e-5008-gt-privatleasing-2026-suv-270676", "26 jun", 0, "SUV", null, null, {"r": 500}),
      BW("Peugeot", "e-5008", "e-5008 GT 213hk", null, "El", 4999, 1500, "Deluxe Bil AB", "Varberg", "hallands-lan/peugeot-e-5008-gt-213hk-500km-7-sits-privatleasing-4999-kr-man-2026-suv-270289", "26 jun", 0, "SUV", null, null, {"v": "t", "vp": 498, "r": 500}),
      BW("Peugeot", "e-5008", "e-5008 GT", null, "El", 4999, 1000, "J Bil Sätra", "Skärholmen", "stockholms-lan/peugeot-e-5008-gt-privatleasing-2026-suv-268943", "26 jun", 0, "SUV", null, null, {"r": 500}),
      BW("Peugeot", "e-5008", "e-5008 GT", null, "El", 4999, 1000, "J BIL Vällingby", "Vällingby", "stockholms-lan/peugeot-e-5008-gt-privatleasing-2026-suv-254517", "26 jun", 0, "SUV", null, null, {"r": 500}),
      BW("Peugeot", "e-5008", "e-5008 GT", null, "El", 4999, 1000, "J BIL Tagene", "Hisings Kärra", "vastra-gotalands-lan/peugeot-e-5008-gt-privatleasing-2026-suv-252238", "26 jun", 0, "SUV", null, null, {"r": 500}),
      BW("Peugeot", "e-5008", "e-5008 GT", null, "El", 4999, 1000, "J BIL Väsby", "Upplands Väsby", "stockholms-lan/peugeot-e-5008-gt-privatleasing-2026-suv-250136", "26 jun", 0, "SUV", null, null, {"r": 500}),
      BW("Peugeot", "e-5008", "e-5008 GT", null, "El", 4999, 1000, "J BIL Haninge", "Handen", "stockholms-lan/peugeot-e-5008-gt-privatleasing-2026-suv-249108", "26 jun", 0, "SUV", null, null, {"r": 500}),
      BW("Peugeot", "e-5008", "e-5008 GT", null, "El", 4999, 1000, "J BIL Frölunda", "Västra Frölunda", "vastra-gotalands-lan/peugeot-e-5008-gt-privatleasing-2026-suv-245759", "26 jun", 0, "SUV", null, null, {"r": 500}),
      BW("Peugeot", "e-5008", "e-5008 GT Automat", null, "El", 5192, 1000, "Eksjö Bilaffär AB", "Eksjö", "jonkopings-lan/peugeot-e-5008-gt-automat-privatleasing-7-sits-2026-suv-275802", "26 jun", 0, "SUV", null, null, null),
      BW("Peugeot", "e-5008", "e-5008 GT 4x4", null, "El", 5499, 1000, "J BIL Kristianstad", "Kristianstad", "skane-lan/peugeot-e-5008-gt-4x4-privatleasing-2026-suv-377235", "14 sep", 0, "SUV", null, null, {"r": 465}),
      BW("Peugeot", "e-5008", "e-5008 GT 4x4", null, "El", 5499, 1000, "J BIL Helsingborg", "Helsingborg", "skane-lan/peugeot-e-5008-gt-4x4-privatleasing-2026-suv-377130", "14 sep", 0, "SUV", null, null, {"r": 465}),
      BW("Peugeot", "e-5008", "e-5008 GT 4x4", null, "El", 5499, 1000, "J BIL Ängelholm", "Ängelholm", "skane-lan/peugeot-e-5008-gt-4x4-privatleasing-2026-suv-376992", "14 sep", 0, "SUV", null, null, {"r": 465}),
      BW("Peugeot", "e-5008", "e-5008 GT 4x4", null, "El", 5499, 1000, "J BIL Jönköping", "Jönköping", "jonkopings-lan/peugeot-e-5008-gt-4x4-privatleasing-2026-suv-376847", "14 sep", 0, "SUV", null, null, {"r": 465}),
      BW("Peugeot", "e-5008", "e-5008 GT 4x4", null, "El", 5499, 1000, "J BIL Falkenberg", "Falkenberg", "hallands-lan/peugeot-e-5008-gt-4x4-privatleasing-2026-suv-376393", "14 sep", 0, "SUV", null, null, {"r": 465}),
      BW("Peugeot", "e-5008", "e-5008 GT 4x4", null, "El", 5499, 1000, "Uppsala Bilgalleri AB", "Uppsala", "uppsala-lan/peugeot-e-5008-gt-4x4-awd-465km-325hk-privatleasing-2026-suv-328405", "13 aug", 0, "SUV", null, null, {"r": 465}),
      BW("Peugeot", "e-5008", "e-5008 GT 4x4", null, "El", 5499, 1000, "J Bil Linköping", "Linköping", "ostergotlands-lan/peugeot-e-5008-gt-4x4-privatleasing-2026-suv-285620", "3 jul", 0, "SUV", null, null, {"r": 465}),
      BW("Peugeot", "e-5008", "e-5008 GT 4x4", null, "El", 5499, 1000, "J BIL Täby", "Täby", "stockholms-lan/peugeot-e-5008-gt-4x4-privatleasing-2026-suv-270647", "26 jun", 0, "SUV", null, null, {"r": 465}),
      BW("Peugeot", "e-5008", "e-5008 4x4 GT", null, "El", 5499, 1500, "Deluxe Bil AB", "Varberg", "hallands-lan/peugeot-e-5008-4x4-gt-325hk-465km-7-sits-privatleasing-5499-kr-man-2026-suv-270280", "26 jun", 0, "SUV", null, null, {"v": "t", "vp": 498, "r": 465}),
      BW("Peugeot", "e-5008", "e-5008 GT 4x4", null, "El", 5499, 1000, "J Bil Sätra", "Skärholmen", "stockholms-lan/peugeot-e-5008-gt-4x4-privatleasing-2026-suv-268937", "26 jun", 0, "SUV", null, null, {"r": 465}),
      BW("Peugeot", "e-5008", "e-5008 GT 4x4", null, "El", 5499, 1000, "J BIL Vällingby", "Vällingby", "stockholms-lan/peugeot-e-5008-gt-4x4-privatleasing-2026-suv-254491", "26 jun", 0, "SUV", null, null, {"r": 465}),
      BW("Peugeot", "e-5008", "e-5008 GT 4x4", null, "El", 5499, 1000, "J BIL Tagene", "Hisings Kärra", "vastra-gotalands-lan/peugeot-e-5008-gt-4x4-privatleasing-2026-suv-252229", "26 jun", 0, "SUV", null, null, {"r": 465}),
      BW("Peugeot", "e-5008", "e-5008 GT 4x4", null, "El", 5499, 1000, "J BIL Väsby", "Upplands Väsby", "stockholms-lan/peugeot-e-5008-gt-4x4-privatleasing-2026-suv-250241", "26 jun", 0, "SUV", null, null, {"r": 465}),
      BW("Peugeot", "e-5008", "e-5008 GT 4x4", null, "El", 5499, 1000, "J BIL Haninge", "Handen", "stockholms-lan/peugeot-e-5008-gt-4x4-privatleasing-2026-suv-249082", "26 jun", 0, "SUV", null, null, {"r": 465}),
      BW("Peugeot", "e-5008", "e-5008 GT 4x4", null, "El", 5499, 1000, "J BIL Frölunda", "Västra Frölunda", "vastra-gotalands-lan/peugeot-e-5008-gt-4x4-privatleasing-2026-suv-245753", "26 jun", 0, "SUV", null, null, {"r": 465}),
      BW("Peugeot", "e-5008", "e-5008 GT Dual", null, "El", 5692, 1000, "Eksjö Bilaffär AB", "Eksjö", "jonkopings-lan/peugeot-e-5008-gt-dual-motor-4x4-325hk-automat-privatleasing-7-sits-2026-suv-275809", "26 jun", 0, "SUV", null, null, null),
      BW("Polestar", "4", "4 Coupé Rear", "pol4", "El", 6995, 1500, "Finnvedens Bil Örebro", "Örebro", "orebro-lan/polestar-4-coupe-rear-motor-privatleasing-fran-6995-2027-suv-354678", "28 aug", 0, "SUV", null, null, {"t": "2026-12-31"}),
      BW("Polestar", "4", "4 LRSM Pilot", "pol4", "El", 6995, 0, "Volvo Car Hammarby Sjöstad", "Stockholm", "stockholms-lan/polestar-4-lrsm-pilot-privatleasing-fran-6995-kr-manad-2027-suv-354011", "27 aug", 0, "SUV", null, null, null),
      BW("Polestar", "4", "4", "pol4", "El", 6995, 1500, "Volvo Car Kista", "Sollentuna", "stockholms-lan/polestar-4-privatleasing-fran-6995-man-2027-suv-299772", "15 jul", 0, "SUV", null, null, {"a": "f"}),
      BW("Polestar", "4", "4 LRDM Pilot", "pol4", "El", 7295, 0, "Volvo Car Hammarby Sjöstad", "Stockholm", "stockholms-lan/polestar-4-lrdm-pilot-privatleasing-fran-7295-kr-manad-2027-suv-354002", "27 aug", 0, "SUV", null, null, null),
      BW("Polestar", "4", "4 LRSM Prime", "pol4", "El", 7495, 0, "Volvo Car Hammarby Sjöstad", "Stockholm", "stockholms-lan/polestar-4-lrsm-prime-privatleasing-fran-7495-kr-manad-2027-suv-354010", "27 aug", 0, "SUV", null, null, null),
      BW("Polestar", "4", "4 LRDM Prime", "pol4", "El", 7795, 0, "Volvo Car Hammarby Sjöstad", "Stockholm", "stockholms-lan/polestar-4-lrdm-prime-privatleasing-fran-7795-kr-manad-2027-suv-354005", "27 aug", 0, "SUV", null, null, null),
      BW("Polestar", "4", "4 LRDM Performance", "pol4", "El", 8920, 0, "Volvo Car Hammarby Sjöstad", "Stockholm", "stockholms-lan/polestar-4-lrdm-performance-business-edition-prime-privatleasing-2027-suv-354006", "27 aug", 0, "SUV", null, null, null),
      BW("Renault", "4 E-Tech", "4 E-Tech R4 E-TECH", null, "El", 3390, 0, "Finnvedens Bil Värnamo Kapellgatan", "Värnamo", "jonkopings-lan/renault-4-e-tech-r4-e-tech-evolution-ev40-privatleasing-2025-suv-366512", "7 sep", 0, "SUV", null, null, null),
      BW("Renault", "4 E-Tech", "4 E-Tech R4 E-TECH", null, "El", 3890, 0, "Finnvedens Bil Värnamo Kapellgatan", "Värnamo", "jonkopings-lan/renault-4-e-tech-r4-e-tech-techno-ev52-privatleasing-2025-suv-366513", "7 sep", 0, "SUV", null, null, null),
      BW("Renault", "4 E-Tech", "4 E-Tech R4 E-Tech", null, "El", 3990, 0, "Finnvedens Bil Norrköping", "Norrköping", "ostergotlands-lan/renault-4-e-tech-r4-e-tech-techno-52kwh-privatleasing-2026-suv-465295", "11 nov", 0, "SUV", null, null, null),
      BW("Renault", "4 E-Tech", "4 E-Tech 52 kWh", null, "El", 4190, 0, "Finnvedens Bil Örebro", "Örebro", "orebro-lan/renault-4-e-tech-52-kwh-privatleasing-2026-suv-471363", "17 nov", 0, "SUV", null, null, null),
      BW("Renault", "4 E-Tech", "4 E-Tech R4 E-TECH", null, "El", 4390, 0, "Finnvedens Bil Värnamo Kapellgatan", "Värnamo", "jonkopings-lan/renault-4-e-tech-r4-e-tech-iconic-ev52-privatleasing-2025-suv-366510", "7 sep", 0, "SUV", null, null, null),
      BW("Renault", "5 E-Tech", "5 E-Tech", "r5", "El", 3990, 2500, "RN Automotive  Haninge", "Österhaninge", "stockholms-lan/renault-5-e-tech-privatleasing-techno-fr-3-990kr-man-2026-halvkombi-489570", "2 dec", 0, "Halvkombi/sedan", null, null, null),
      BW("Renault", "5 E-Tech", "5 E-Tech R5 E-Tech", "r5", "El", 3990, 0, "Finnvedens Bil Norrköping", "Norrköping", "ostergotlands-lan/renault-5-e-tech-r5-e-tech-techno-52kwh-ii-privatleasing-2026-halvkombi-465296", "11 nov", 0, "Halvkombi/sedan", null, null, null),
      BW("Renault", "5 E-Tech", "5 E-Tech R5 E-Tech", "r5", "El", 3990, 0, "Finnvedens Bil Örebro", "Örebro", "orebro-lan/renault-5-e-tech-r5-e-tech-techno-52kwh-privatleasing-2026-halvkombi-465293", "11 nov", 0, "Halvkombi/sedan", null, null, null),
      BW("Renault", "5 E-Tech", "5 E-Tech ELECTRIC TECHNO", "r5", "El", 3990, 0, "Hedin Automotive Ängelholm", "Ängelholm", "skane-lan/renault-5-e-tech-electric-techno-ev52-privatleasing-fr-3990-kr-man-2026-halvkombi-314789", "31 jul", 0, "Halvkombi/sedan", null, null, {"r": 410}),
      BW("Renault", "Clio", "Clio TCe 115", null, "Bensin", 3990, 0, "Finnvedens Bil Örebro", "Örebro", "orebro-lan/renault-clio-tce-115-techno-privatleasing-2026-halvkombi-469695", "16 nov", 0, "Halvkombi/sedan", null, null, null),
      BW("Renault", "Rafale", "Rafale Esprit Alpine", null, "Hybrid", 7690, 0, "Finnvedens Bil Värnamo Kapellgatan", "Värnamo", "jonkopings-lan/renault-rafale-esprit-alpine-edition-4x4-privatleasing-2025-suv-366503", "7 sep", 0, "SUV", null, null, null),
      BW("Renault", "Rafale", "Rafale Atelier Alpine", null, "Hybrid", 8291, 0, "Finnvedens Bil Värnamo Kapellgatan", "Värnamo", "jonkopings-lan/renault-rafale-atelier-alpine-edition-4x4-privatleasing-2025-suv-366502", "7 sep", 0, "SUV", null, null, null),
      BW("Renault", "Scenic E-Tech", "Scenic E-Tech E-TECH Evolution", null, "El", 3990, 0, "Finnvedens Bil Värnamo Kapellgatan", "Värnamo", "jonkopings-lan/renault-scenic-e-tech-e-tech-evolution-privatleasing-2025-suv-366505", "7 sep", 0, "SUV", null, null, null),
      BW("Renault", "Scenic E-Tech", "Scenic E-Tech Electric techno", null, "El", 4990, 0, "Finnvedens Bil Örebro", "Örebro", "orebro-lan/renault-scenic-e-tech-electric-techno-87kwh-220hk-privatleasing-2026-suv-467084", "12 nov", 0, "SUV", null, null, null),
      BW("Renault", "Scenic E-Tech", "Scenic E-Tech E-TECH Techno", null, "El", 4990, 0, "Finnvedens Bil Värnamo Kapellgatan", "Värnamo", "jonkopings-lan/renault-scenic-e-tech-e-tech-techno-privatleasing-2025-suv-366504", "7 sep", 0, "SUV", null, null, null),
      BW("Renault", "Scenic E-Tech", "Scenic E-Tech I TECHNO", null, "El", 4990, 0, "Hedin Automotive Borås", "Borås", "vastra-gotalands-lan/renault-scenic-e-tech-i-techno-ev87-privatleasing-fr-4990-kr-man-2027-suv-365507", "4 sep", 0, "SUV", null, null, null),
      BW("Renault", "Scenic E-Tech", "Scenic E-Tech E-TECH Esprit", null, "El", 5790, 0, "Finnvedens Bil Värnamo Kapellgatan", "Värnamo", "jonkopings-lan/renault-scenic-e-tech-e-tech-esprit-alpine-privatleasing-2025-suv-366508", "7 sep", 0, "SUV", null, null, null),
      BW("Seat", "Arona", "Arona", null, "Bensin", 2295, 1000, "CUPRA Haninge Bilia", "Österhaninge", "stockholms-lan/seat-arona-fr-115hk-privatleasing-2027-suv-452704", "3 nov", 0, "SUV", null, null, null),
      BW("Seat", "Arona", "Arona 1.0 TSI", null, "Bensin", 2429, 0, "Din Bil / CUPRA Malmö", "Malmö", "skane-lan/seat-arona-1-0-tsi-115hk-privatleasing-inkl-komfortpaket-2027-suv-449651", "30 okt", 0, "SUV", null, null, null),
      BW("Seat", "Arona", "Arona", null, "Bensin", 2540, 1000, "Aftén Bil CUPRA Nybil Upplands Väsby", "Upplands Väsby", "stockholms-lan/seat-arona-fr-aften-edition-privatleasing-omgaende-leverans-2027-suv-467851", "13 nov", 0, "SUV", null, null, null),
      BW("Seat", "Arona", "Arona", null, "Bensin", 2604, 1000, "Aftén Bil CUPRA Nybil Upplands Väsby", "Upplands Väsby", "stockholms-lan/seat-arona-fr-aften-edition-automat-jul-rea-privatleasing-2027-suv-505096", "16 dec", 0, "SUV", null, null, null),
      BW("Seat", "Arona", "Arona", null, "Bensin", 2664, 1000, "Aftén Bil CUPRA Nybil Upplands Väsby", "Upplands Väsby", "stockholms-lan/seat-arona-fr-aften-edition-automat-jul-rea-privatleasing-2027-suv-505095", "16 dec", 0, "SUV", null, null, null),
      BW("Seat", "Arona", "Arona", null, "Bensin", 2695, 1000, "Aftén Bil CUPRA Nybil Upplands Väsby", "Upplands Väsby", "stockholms-lan/seat-arona-fr-aften-edition-automat-privatleasing-2027-suv-266845", "26 jun", 0, "SUV", null, null, null),
      BW("Skoda", "Elroq", "Elroq 60", "elroq", "El", 3995, 1000, "CUPRA Nacka Bilia", "Nacka", "stockholms-lan/skoda-elroq-60-privatleasing-3995-hos-bilia-nacka-2027-suv-471658", "17 nov", 0, "SUV", null, null, null),
      BW("Skoda", "Elroq", "Elroq 60", "elroq", "El", 3995, 1000, "Din Bil / Skoda Täby", "Täby", "stockholms-lan/skoda-elroq-60-privatleasing-2027-suv-418904", "10 okt", 0, "SUV", null, null, {"r": 440}),
      BW("Skoda", "Elroq", "Elroq 60 58 kWh", "elroq", "El", 3995, 1000, "Bilteam Östhammar AB", "Östhammar", "uppsala-lan/skoda-elroq-60-58-kwh-190hk-privatleasing-2027-suv-265541", "26 jun", 0, "SUV", null, null, {"v": "t", "vp": 690, "r": 420}),
      BW("Skoda", "Elroq", "Elroq 60 Selection", "elroq", "El", 4295, 0, "Din Bil / Skoda Bromma", "Bromma", "stockholms-lan/skoda-elroq-60-selection-privatleasing-fran-4-295kr-man-2027-suv-469282", "15 nov", 0, "SUV", null, null, {"r": 444}),
      BW("Skoda", "Elroq", "Elroq 85x Sportline", "elroq", "El", 5395, 1000, "Din Bil / Skoda Sätra", "Skärholmen", "stockholms-lan/skoda-elroq-85x-sportline-fr-5-395kr-man-privatleasing-4x4-2027-suv-421998", "10 okt", 0, "SUV", null, null, {"r": 534}),
      BW("Skoda", "Enyaq", "Enyaq 85 Selection", "enyaq", "El", 4995, 1000, "Din Bil / Skoda Bromma", "Bromma", "stockholms-lan/skoda-enyaq-85-selection-4-995-manad-privatleasing-2027-suv-436473", "20 okt", 0, "SUV", null, null, null),
      BW("Skoda", "Enyaq", "Enyaq 85", "enyaq", "El", 4995, 1000, "Din Bil / Skoda Täby", "Täby", "stockholms-lan/skoda-enyaq-85-privatleasing-2027-suv-418914", "10 okt", 0, "SUV", null, null, null),
      BW("Skoda", "Enyaq", "Enyaq 85 Backkamera", "enyaq", "El", 4995, 1000, "Atteviks Bil AB - Växjö", "Växjö", "kronobergs-lan/skoda-enyaq-85-backkamera-drag-navigation-privatleasing-2027-suv-410072", "7 okt", 0, "SUV", null, null, null),
      BW("Skoda", "Enyaq", "Enyaq", "enyaq", "El", 5295, 0, "Toveks Bil Varberg", "Åskloster", "hallands-lan/skoda-enyaq-privatleasing-2027-suv-505351", "16 dec", 0, "SUV", null, null, null),
      BW("Skoda", "Enyaq", "Enyaq 85 Solid", "enyaq", "El", 5295, 0, "Din Bil / Skoda Sätra", "Skärholmen", "stockholms-lan/skoda-enyaq-85-solid-edition-privatleasing-fr-5-295kr-man-2027-suv-421993", "10 okt", 0, "SUV", null, null, null),
      BW("Skoda", "Enyaq", "Enyaq Sportline 85X", "enyaq", "El", 5625, 0, "Din Bil / Skoda Bromma", "Bromma", "stockholms-lan/skoda-enyaq-sportline-85x-5-625-man-privatleasing-2027-suv-461666", "10 nov", 0, "SUV", null, null, null),
      BW("Skoda", "Enyaq", "Enyaq 85x Sportline", "enyaq", "El", 5970, 1000, "Din Bil / Skoda Täby", "Täby", "stockholms-lan/skoda-enyaq-85x-sportline-privatleasing-2027-suv-418936", "10 okt", 0, "SUV", null, null, null),
      BW("Skoda", "Enyaq Coupé", "Enyaq Coupe RS", "enyaqc", "El", 5995, 1000, "Din Bil / Skoda Täby", "Täby", "stockholms-lan/skoda-enyaq-coupe-rs-coupe-rs-fran-5-995kr-man-privatleasing-2027-suv-418933", "10 okt", 0, "SUV", null, null, {"r": 544}),
      BW("Skoda", "Enyaq Coupé", "Enyaq Coupe RS", "enyaqc", "El", 6995, 1000, "Din Bil / Skoda Sätra", "Skärholmen", "stockholms-lan/skoda-enyaq-coupe-rs-coupe-rs-6995-man-privatleasing-2027-suv-478438", "23 nov", 0, "SUV", null, null, {"r": 550}),
      BW("Skoda", "Enyaq Coupé", "Enyaq Coupe RS", "enyaqc", "El", 6995, 0, "Din Bil / Skoda Bromma", "Bromma", "stockholms-lan/skoda-enyaq-coupe-rs-340-hk-6-995-man-privatleasing-2027-suv-461663", "10 nov", 0, "SUV", null, null, {"r": 550}),
      BW("Skoda", "Epiq", "Epiq 35 ESSENCE", "epiq", "El", 2795, 0, "Börjessons Bil i Alingsås", "Alingsås", "vastra-gotalands-lan/skoda-epiq-35-essence-privatleasing-fran-2-795-kr-man-2027-suv-433149", "17 okt", 0, "SUV", null, null, null),
      BW("Skoda", "Epiq", "Epiq 35", "epiq", "El", 2795, 1000, "Din Bil / Skoda Bäckebol", "Västra Götaland", "vastra-gotalands-lan/skoda-epiq-35-privatleasing-2795-kr-man-ink-service-2027-suv-426817", "13 okt", 0, "SUV", null, null, {"r": 325}),
      BW("Skoda", "Epiq", "Epiq 55 ESSENCE", "epiq", "El", 3295, 0, "Börjessons Bil i Alingsås", "Alingsås", "vastra-gotalands-lan/skoda-epiq-55-essence-privatleasing-fran-3-295-kr-man-2027-suv-433148", "17 okt", 0, "SUV", null, null, null),
      BW("Skoda", "Epiq", "Epiq 55 Essence", "epiq", "El", 3295, 0, "Din Bil / Skoda Bredden", "Upplands Väsby", "stockholms-lan/skoda-epiq-55-essence-privatleasing-3-295-2027-suv-420315", "10 okt", 0, "SUV", null, null, {"r": 430}),
      BW("Skoda", "Epiq", "Epiq Essence 55", "epiq", "El", 3295, 0, "Din Bil / Skoda Bredden", "Upplands Väsby", "stockholms-lan/skoda-epiq-essence-55-privatleasing-fran-3-295-inkl-service-2027-suv-420317", "10 okt", 0, "SUV", null, null, {"r": 430}),
      BW("Skoda", "Epiq", "Epiq 55 Essence", "epiq", "El", 3295, 1000, "Din Bil / Skoda Täby", "Täby", "stockholms-lan/skoda-epiq-55-essence-privatleasing-2027-suv-418927", "10 okt", 0, "SUV", null, null, null),
      BW("Skoda", "Epiq", "Epiq 55 Essence", "epiq", "El", 3295, 1000, "Atteviks Bil AB - Växjö", "Växjö", "kronobergs-lan/skoda-epiq-55-essence-privatleasing-2027-suv-410074", "7 okt", 0, "SUV", null, null, null),
      BW("Skoda", "Epiq", "Epiq 40 Selection", "epiq", "El", 3995, 1000, "AB Norrbil", "Norrtälje", "stockholms-lan/skoda-epiq-40-selection-privatleasing-fr-3995-kr-man-2027-suv-505163", "16 dec", 0, "SUV", null, null, null),
      BW("Skoda", "Epiq", "Epiq", "epiq", "El", 3995, 1000, "Din Bil / Skoda Sätra", "Skärholmen", "stockholms-lan/skoda-epiq-fr-3-995-man-privatleasing-55-essence-211hk-2027-suv-421982", "10 okt", 0, "SUV", null, null, {"r": 435}),
      BW("Skoda", "Fabia", "Fabia Monte Carlo", "fabia", "Bensin", 2895, 1000, "Toveks Bil Varberg", "Åskloster", "hallands-lan/skoda-fabia-monte-carlo-privatleasing-2027-halvkombi-509724", "18 dec", 0, "Halvkombi/sedan", null, null, null),
      BW("Skoda", "Fabia", "Fabia Monte Carlo", "fabia", "Bensin", 2895, 1000, "AB Norrbil", "Norrtälje", "stockholms-lan/skoda-fabia-monte-carlo-privatleasing-fr-2895-kr-man-2027-kombi-506581", "17 dec", 0, "Kombi", null, null, {"v": "t", "vp": 350}),
      BW("Skoda", "Fabia", "Fabia", "fabia", "Bensin", 2995, 1000, "Din Bil / Skoda Täby", "Täby", "stockholms-lan/skoda-fabia-kampanj-privatleasing-monte-carlo-tsi-116-dsg-2027-halvkombi-418938", "10 okt", 0, "Halvkombi/sedan", null, null, null),
      BW("Skoda", "Fabia", "Fabia Monte Carlo", "fabia", "Bensin", 2995, 1000, "Din Bil / Skoda Täby", "Täby", "stockholms-lan/skoda-fabia-monte-carlo-dsg-privatleasing-2027-halvkombi-418917", "10 okt", 0, "Halvkombi/sedan", null, null, null),
      BW("Skoda", "Kamiq", "Kamiq", "kamiq", "Bensin", 2395, 1000, "Din Bil / Skoda Södertälje", "Södertälje", "stockholms-lan/skoda-kamiq-privatleasing-fran-2-395-kr-man-2027-suv-510535", "19 dec", 0, "SUV", null, null, {"v": "t"}),
      BW("Skoda", "Kamiq", "Kamiq", "kamiq", "Bensin", 2395, 1000, "Din Bil / Skoda Täby", "Täby", "stockholms-lan/skoda-kamiq-kampanj-privatleasing-2-395kr-man-2027-halvkombi-482628", "25 nov", 0, "Halvkombi/sedan", null, null, null),
      BW("Skoda", "Kamiq", "Kamiq", "kamiq", "Bensin", 2395, 1500, "Din Bil / Skoda Sätra", "Skärholmen", "stockholms-lan/skoda-kamiq-privatleasing-fr-2395-man-inkl-service-2027-suv-422022", "10 okt", 0, "SUV", null, null, {"v": "t"}),
      BW("Skoda", "Kamiq", "Kamiq", "kamiq", "Bensin", 2995, 1000, "Din Bil / Skoda Täby", "Täby", "stockholms-lan/skoda-kamiq-kampanj-privatleasing-2-995kr-man-2027-suv-418920", "10 okt", 0, "SUV", null, null, null),
      BW("Skoda", "Karoq", "Karoq 1.5TSI 150HK", "karoq", "Bensin", 2695, 1000, "CUPRA Nacka Bilia", "Nacka", "stockholms-lan/skoda-karoq-1-5tsi-150hk-aut-privatleasing-2695-2027-suv-471663", "17 nov", 0, "SUV", null, null, null),
      BW("Skoda", "Karoq", "Karoq Selection DSG", "karoq", "Bensin", 3030, 1000, "Din Bil / Skoda Täby", "Täby", "stockholms-lan/skoda-karoq-selection-dsg-privatleasing-2027-suv-418908", "10 okt", 0, "SUV", null, null, null),
      BW("Skoda", "Kodiaq", "Kodiaq Selection 1,5", "kodiaq", "Hybrid", 3743, 1000, "Din Bil / Skoda Bromma", "Bromma", "stockholms-lan/skoda-kodiaq-selection-1-5-tsi-m-hev-dsg-privatleasing-fr-3743kr-man-2027-suv-461345", "9 nov", 0, "SUV", null, null, null),
      BW("Skoda", "Kodiaq", "Kodiaq Laddhybrid", "kodiaq", "Laddhybrid", 3795, 1000, "CUPRA Nacka Bilia", "Nacka", "stockholms-lan/skoda-kodiaq-laddhybrid-lagerbilar-privatleasing-3795-man-2026-suv-494836", "7 dec", 0, "SUV", null, null, null),
      BW("Skoda", "Kodiaq", "Kodiaq Selection Explore", "kodiaq", "Bensin", 3995, 1000, "Börjessons Bil i Helsingborg", "Helsingborg", "skane-lan/skoda-kodiaq-selection-explore-150hk-m-hev-privatleasing-2027-suv-507466", "17 dec", 0, "SUV", null, null, null),
      BW("Skoda", "Kodiaq", "Kodiaq Selection TSI", "kodiaq", "Bensin", 3995, 0, "Din Bil / Skoda Bredden - Begagnade", "Upplands Väsby", "stockholms-lan/skoda-kodiaq-selection-tsi-150-7-sits-privatleasing-36man-2026-suv-497313", "8 dec", 0, "SUV", null, null, null),
      BW("Skoda", "Kodiaq", "Kodiaq Sportline 1,5", "kodiaq", "Hybrid", 4275, 1000, "Din Bil / Skoda Bromma", "Bromma", "stockholms-lan/skoda-kodiaq-sportline-1-5-tsi-m-hev-dsg-privatleasing-fr-4275-2026-suv-461347", "9 nov", 0, "SUV", null, null, null),
      BW("Skoda", "Kodiaq", "Kodiaq Selection Laddhybrid", "kodiaq", "Laddhybrid", 5195, 1000, "Din Bil / Skoda Sätra", "Skärholmen", "stockholms-lan/skoda-kodiaq-selection-laddhybrid-privatleasing-fran-5195kr-man-2027-suv-448251", "29 okt", 0, "SUV", null, null, null),
      BW("Skoda", "Kodiaq", "Kodiaq Selection iV", "kodiaq", "Hybrid", 5280, 1000, "Din Bil / Skoda Täby", "Täby", "stockholms-lan/skoda-kodiaq-selection-iv-privatleasing-2027-suv-418948", "10 okt", 0, "SUV", null, null, null),
      BW("Skoda", "Octavia", "Octavia 1,5TSI AUT", null, "Bensin", 2730, 1000, "Bilia Haninge Skoda", "Haninge", "stockholms-lan/skoda-octavia-1-5tsi-aut-privatleasing-2730-drag-varmare-2027-kombi-471907", "17 nov", 0, "Kombi", null, null, null),
      BW("Skoda", "Octavia", "Octavia", null, "Bensin", 3030, 1000, "Börjessons Karlskrona", "Karlskrona", "blekinge-lan/skoda-octavia-privatleasing-2027-kombi-421452", "10 okt", 0, "Kombi", null, {"m": {"1500": 265}, "o": null}, null),
      BW("Skoda", "Octavia", "Octavia 1.5 TSI", null, "Bensin", 3030, 1000, "Börjessons Karlshamn", "Karlshamn", "blekinge-lan/skoda-octavia-1-5-tsi-mhev-116hk-dsg-privatleasing-fr-3-030-man-2027-kombi-330760", "13 aug", 0, "Kombi", null, null, null),
      BW("Skoda", "Octavia", "Octavia", null, "Hybrid", 3295, 0, "Din Bil / Skoda Sätra", "Skärholmen", "stockholms-lan/skoda-octavia-kampanj-privatleasing-fr-3295-kr-man-2027-kombi-422039", "10 okt", 0, "Kombi", null, null, null),
      BW("Skoda", "Octavia", "Octavia Sportline", null, "Hybrid", 4130, 0, "Din Bil / Skoda Sätra", "Skärholmen", "stockholms-lan/skoda-octavia-sportline-privatleasing-fr-4130-kr-man-2027-kombi-421992", "10 okt", 0, "Kombi", null, null, null),
      BW("Skoda", "Octavia", "Octavia RS", null, "Bensin", 5188, 1000, "Bilia Haninge Skoda", "Haninge", "stockholms-lan/skoda-octavia-rs-privatleasing-5188-for-omgaende-leverans-2026-kombi-495521", "7 dec", 0, "Kombi", null, null, null),
      BW("Skoda", "Peaq", "Peaq 90", "peaq", "El", 6645, 1000, "Bilia Haninge Skoda", "Haninge", "stockholms-lan/skoda-peaq-90-privatleasing-6645-hos-bilia-haninge-2027-suv-243036", "26 jun", 10000, "SUV", null, null, {"r": 628}),
      BW("Skoda", "Peaq", "Peaq 90", "peaq", "El", 6949, 1000, "Din Bil / Skoda Täby", "Täby", "stockholms-lan/skoda-peaq-90-privatleasing-2027-suv-418919", "10 okt", 0, "SUV", null, null, null),
      BW("Skoda", "Peaq", "Peaq 90", "peaq", "El", 6995, 1000, "Din Bil / Skoda Sätra", "Skärholmen", "stockholms-lan/skoda-peaq-90-privatleasing-5-eller-7-sits-2027-suv-421985", "10 okt", 0, "SUV", null, null, null),
      BW("Skoda", "Peaq", "Peaq 90X 4X4", "peaq", "El", 7095, 0, "Bilia Haninge Skoda", "Haninge", "stockholms-lan/skoda-peaq-90x-4x4-privatleasing-7095-hos-bilia-haninge-2027-suv-470426", "16 nov", 0, "SUV", null, null, {"r": 596}),
      BW("Skoda", "Peaq", "Peaq 90X 4X4", "peaq", "El", 7095, 0, "CUPRA Nacka Bilia", "Nacka", "stockholms-lan/skoda-peaq-90x-4x4-privatleasing-7095-hos-bilia-nacka-2027-suv-460987", "9 nov", 0, "SUV", null, null, {"r": 596}),
      BW("Skoda", "Peaq", "Peaq 90X", "peaq", "El", 7454, 1000, "Din Bil / Skoda Sätra", "Skärholmen", "stockholms-lan/skoda-peaq-90x-privatleasing-finns-som-7-sits-4x4-2027-suv-422019", "10 okt", 0, "SUV", null, null, null),
      BW("Skoda", "Superb", "Superb IV", null, "Hybrid", 5195, 1000, "Toveks Bil Varberg", "Åskloster", "hallands-lan/skoda-superb-iv-privatleasing-2027-kombi-509722", "18 dec", 0, "Kombi", null, null, null),
      BW("Skoda", "Superb Combi", "Superb Combi Selection", "superb", "Hybrid", 4995, 1000, "Din Bil / Skoda Täby", "Täby", "stockholms-lan/skoda-superb-combi-selection-iv-privatleasing-2027-kombi-418945", "10 okt", 0, "Kombi", null, null, null),
      BW("Suzuki", "Swift", "Swift Select Hybrid", null, "Hybrid", 3145, 1000, "Inlags Bil AB", "Kungsbacka", "hallands-lan/suzuki-swift-select-hybrid-3ars-privatleasing-2026-halvkombi-486832", "30 nov", 0, "Halvkombi/sedan", null, null, null),
      BW("Suzuki", "Swift", "Swift Hybrid CVT", null, "Hybrid", 3295, 0, "Inlags Bil AB", "Kungsbacka", "hallands-lan/suzuki-swift-hybrid-cvt-select-privatleasing-3295-man-2026-halvkombi-266634", "26 jun", 0, "Halvkombi/sedan", null, null, {"a": "f"}),
      BW("Suzuki", "Vitara", "Vitara Hybrid Euro", null, "Hybrid", 3095, 0, "Inlags Bil AB", "Kungsbacka", "hallands-lan/suzuki-vitara-hybrid-euro-6-privatleasing-3095kr-man-2026-suv-378331", "14 sep", 0, "SUV", null, null, null),
      BW("Suzuki", "Vitara", "Vitara 1.4T Hybrid", null, "Hybrid", 3795, 0, "Inlags Bil AB", "Kungsbacka", "hallands-lan/suzuki-vitara-1-4t-hybrid-base-mc-hybrid-privatleasing-2026-suv-266646", "26 jun", 0, "SUV", null, null, null),
      BW("Suzuki", "e Vitara", "e Vitara 61 kWh Select", null, "El", 4645, 0, "Inlags Bil AB", "Kungsbacka", "hallands-lan/suzuki-e-vitara-61-kwh-select-2wd-privatleasing-4645kr-manad-2026-suv-266563", "26 jun", 0, "SUV", null, null, null),
      BW("Toyota", "Aygo", "Aygo X 1.0", null, "Bensin", 2795, 0, "Bilia Eskilstuna - Toyota", "Eskilstuna", "sodermanlands-lan/toyota-aygo-x-1-0-manuell-x-play-privatleasing-fast-ranta-2025-halvkombi-421658", "10 okt", 0, "Halvkombi/sedan", null, null, null),
      BW("Toyota", "Aygo", "Aygo X Hybrid", null, "Hybrid", 3503, 0, "Biltrean Toyota Norrtälje nya bilar", "Norrtälje", "stockholms-lan/toyota-aygo-x-hybrid-x-play-biltrean-all-inclusive-privatleasing-2026-halvkombi-347760", "24 aug", 0, "Halvkombi/sedan", null, null, {"a": "f"}),
      BW("Toyota", "Aygo X", "Aygo X", "aygox", "Bensin", 2995, 1500, "Bilia Haninge - Toyota", "Handen", "stockholms-lan/toyota-aygo-x-privatleasing-fast-ranta-2025-halvkombi-418720", "10 okt", 0, "Halvkombi/sedan", null, null, {"a": "f"}),
      BW("Toyota", "Aygo X", "Aygo X HYBRID", "aygox", "Hybrid", 2995, 1500, "Toyota Uppsala", "Uppsala", "uppsala-lan/toyota-aygo-x-hybrid-privatleasing-fran-2995-kr-man-2026-halvkombi-342543", "19 aug", 0, "Halvkombi/sedan", null, null, {"a": "f"}),
      BW("Toyota", "Aygo X", "Aygo X X Hybrid", "aygox", "Hybrid", 2995, 1500, "Bilia Nacka  - Toyota", "Nacka", "stockholms-lan/toyota-aygo-x-x-hybrid-privatleasing-fast-manadskostnad-2026-halvkombi-332370", "13 aug", 0, "Halvkombi/sedan", null, null, {"a": "f"}),
      BW("Toyota", "Aygo X", "Aygo X HYBRID", "aygox", "Hybrid", 3503, 1500, "Toyota Uppsala", "Uppsala", "uppsala-lan/toyota-aygo-x-hybrid-privatleasing-biltrean-all-inclusive-2026-halvkombi-332425", "13 aug", 0, "Halvkombi/sedan", null, null, {"a": "f"}),
      BW("Toyota", "C-HR", "C-HR Nya HEV", "chr", "Bensin", 3595, 1500, "Bilia Haninge - Toyota", "Handen", "stockholms-lan/toyota-c-hr-nya-hev-privatleasing-fast-ranta-2025-suv-418718", "10 okt", 0, "SUV", null, null, {"a": "f"}),
      BW("Toyota", "C-HR", "C-HR 1,8 Hybrid", "chr", "Hybrid", 3595, 1500, "Biltrean Toyota Åkersberga nya bilar", "Åkersberga", "stockholms-lan/toyota-c-hr-1-8-hybrid-active-privatleasing-kampanj-2026-suv-345418", "21 aug", 0, "SUV", null, null, {"a": "f"}),
      BW("Toyota", "C-HR", "C-HR HYBRID", "chr", "Hybrid", 3595, 1500, "Toyota Uppsala", "Uppsala", "uppsala-lan/toyota-c-hr-hybrid-privatleasing-fran-3-595kr-man-2026-suv-332626", "13 aug", 0, "SUV", null, null, {"a": "f"}),
      BW("Toyota", "C-HR", "C-HR Hybrid", "chr", "Hybrid", 3595, 1500, "Bilia Nacka  - Toyota", "Nacka", "stockholms-lan/toyota-c-hr-hybrid-privatleasing-kampanj-fast-manadskostnad-2026-suv-332361", "13 aug", 0, "SUV", null, null, {"a": "f"}),
      BW("Toyota", "C-HR", "C-HR", "chr", "Hybrid", 4695, 1500, "Toyota Uppsala", "Uppsala", "uppsala-lan/toyota-c-hr-privatleasing-style-fran-4-695kr-man-2026-suv-332890", "13 aug", 0, "SUV", null, null, {"a": "f"}),
      BW("Toyota", "C-HR+", "C-HR+ C-HR+ Active", null, "El", 5795, 0, "Bilia Lund - Toyota", "Lund", "skane-lan/toyota-c-hr-plus-c-hr-plus-active-18-privatleasing-2026-sedan-421358", "10 okt", 0, "Halvkombi/sedan", null, null, null),
      BW("Toyota", "C-HR+", "C-HR+ Active 18\"", null, "El", 5795, 1500, "Bilia Kungens Kurva - Toyota", "Kungens Kurva", "stockholms-lan/toyota-c-hr-plus-active-18-privatleasing-2026-suv-415911", "10 okt", 0, "SUV", null, null, {"a": "f", "r": 610}),
      BW("Toyota", "C-HR+", "C-HR+", null, "El", 5795, 1500, "Biltrean Toyota Norrtälje nya bilar", "Norrtälje", "stockholms-lan/toyota-c-hr-plus-privatleasing-fran-5795-kr-2026-suv-347763", "24 aug", 0, "SUV", null, null, {"a": "f"}),
      BW("Toyota", "C-HR+", "C-HR+", null, "El", 5795, 1500, "Biltrean Toyota Åkersberga nya bilar", "Åkersberga", "stockholms-lan/toyota-c-hr-plus-privatleasing-fran-5795-kr-2026-suv-345441", "21 aug", 0, "SUV", null, null, {"a": "f"}),
      BW("Toyota", "Corolla", "Corolla 1,8 HSD", null, "Hybrid", 3395, 1500, "Europeiska Motor - Rissne", "Sundbyberg", "stockholms-lan/toyota-corolla-1-8-hsd-touring-sports-active-privatleasing-2025-kombi-419689", "10 okt", 0, "Kombi", null, null, {"a": "f"}),
      BW("Toyota", "Corolla", "Corolla 1,8 HSD", null, "Hybrid", 3595, 1500, "Europeiska Motor - Rissne", "Sundbyberg", "stockholms-lan/toyota-corolla-1-8-hsd-touring-active-plus-privatleasing-2025-kombi-419690", "10 okt", 0, "Kombi", null, null, {"a": "f"}),
      BW("Toyota", "Corolla", "Corolla 1.8 HSD", null, "Hybrid", 3945, 0, "Bilia Eskilstuna - Toyota", "Eskilstuna", "sodermanlands-lan/toyota-corolla-1-8-hsd-active-5-d-privatleasing-fast-ranta-2025-halvkombi-421638", "10 okt", 0, "Halvkombi/sedan", null, null, null),
      BW("Toyota", "Corolla", "Corolla 5-D Hybrid", null, "Hybrid", 3945, 1500, "Bilia Haninge - Toyota", "Handen", "stockholms-lan/toyota-corolla-5-d-hybrid-privatleasing-fast-ranta-2025-halvkombi-418710", "10 okt", 0, "Halvkombi/sedan", null, null, {"a": "f"}),
      BW("Toyota", "Corolla", "Corolla 5-D Hybrid", null, "Hybrid", 3945, 1500, "Bilia Nacka  - Toyota", "Nacka", "stockholms-lan/toyota-corolla-5-d-hybrid-privatleasing-fast-manadskostnad-2026-halvkombi-332354", "13 aug", 0, "Halvkombi/sedan", null, null, {"a": "f"}),
      BW("Toyota", "Corolla Cross", "Corolla Cross 1,8 Active", "corollacross", "Hybrid", 4595, 1500, "Bilia Eskilstuna - Toyota", "Eskilstuna", "sodermanlands-lan/toyota-corolla-cross-1-8-active-privatleasing-fast-ranta-2025-crossover-421636", "10 okt", 0, "SUV", null, null, null),
      BW("Toyota", "Corolla Cross", "Corolla Cross Hybrid", "corollacross", "Hybrid", 4595, 1500, "Bilia Haninge - Toyota", "Handen", "stockholms-lan/toyota-corolla-cross-hybrid-privatleasing-fast-ranta-2025-crossover-418719", "10 okt", 0, "SUV", null, null, {"a": "f"}),
      BW("Toyota", "Corolla Cross", "Corolla Cross Hybrid Active", "corollacross", "Hybrid", 4595, 0, "Bilia Kungens Kurva - Toyota", "Kungens Kurva", "stockholms-lan/toyota-corolla-cross-hybrid-active-privatleasing-2026-crossover-415900", "10 okt", 0, "SUV", null, null, {"a": "f"}),
      BW("Toyota", "Corolla Cross", "Corolla Cross NYA KAROSSEN", "corollacross", "Bensin", 4595, 0, "Biltrean Toyota Åkersberga nya bilar", "Åkersberga", "stockholms-lan/toyota-corolla-cross-nya-karossen-privatleasing-4595kr-man-2026-crossover-345439", "21 aug", 0, "SUV", null, null, null),
      BW("Toyota", "Corolla Cross", "Corolla Cross", "corollacross", "Hybrid", 4595, 1500, "Toyota Uppsala", "Uppsala", "uppsala-lan/toyota-corolla-cross-privatleasing-fran-4595-kr-man-2026-crossover-332861", "13 aug", 0, "SUV", null, null, {"a": "f"}),
      BW("Toyota", "Corolla Cross", "Corolla Cross Hybrid", "corollacross", "Hybrid", 4595, 1500, "Bilia Nacka  - Toyota", "Nacka", "stockholms-lan/toyota-corolla-cross-hybrid-privatleasing-fast-manadskostnad-nya-modellen-2026-crossover-332367", "13 aug", 0, "SUV", null, null, {"a": "f"}),
      BW("Toyota", "Corolla Touring Sports", "Corolla 1.8 TS", "corollats", "Hybrid", 3395, 0, "Bilia Lund - Toyota", "Lund", "skane-lan/toyota-corolla-1-8-ts-hybrid-active-privatleasing-2026-kombi-421347", "10 okt", 0, "Kombi", null, null, {"a": "f"}),
      BW("Toyota", "Corolla Touring Sports", "Corolla Touring Hybrid", "corollats", "Hybrid", 3395, 1500, "Bilia Haninge - Toyota", "Handen", "stockholms-lan/toyota-corolla-touring-hybrid-privatleasing-fast-ranta-2025-kombi-418722", "10 okt", 0, "Kombi", null, null, {"a": "f"}),
      BW("Toyota", "Corolla Touring Sports", "Corolla TS 1,8", "corollats", "Hybrid", 3395, 0, "Biltrean Toyota Norrtälje nya bilar", "Norrtälje", "stockholms-lan/toyota-corolla-ts-1-8-140hk-elhybrid-privatleasing-endast-3395kr-man-2026-kombi-347751", "24 aug", 0, "Kombi", null, null, {"a": "f"}),
      BW("Toyota", "Corolla Touring Sports", "Corolla TS Hybrid", "corollats", "Hybrid", 3395, 1500, "Bilia Nacka  - Toyota", "Nacka", "stockholms-lan/toyota-corolla-ts-hybrid-privatleasing-fast-manadskostnad-2026-kombi-332254", "13 aug", 0, "Kombi", null, null, {"a": "f"}),
      BW("Toyota", "RAV4", "RAV4", "rav4", "Laddhybrid", 5395, 1000, "Toyota Uppsala", "Uppsala", "uppsala-lan/toyota-rav4-superkampanj-privatleasing-laddhybrid-active-2027-suv-487136", "30 nov", 0, "SUV", null, null, {"v": "t", "vp": 500}),
      BW("Toyota", "RAV4", "RAV4 Active Laddhybrid", "rav4", "Laddhybrid", 5395, 1000, "Biltrean Toyota Norrtälje nya bilar", "Norrtälje", "stockholms-lan/toyota-rav4-active-laddhybrid-privatleasing-kampanj-2027-suv-486110", "30 nov", 10000, "SUV", null, null, {"v": "t", "vp": 600}),
      BW("Toyota", "RAV4", "RAV4 Hybrid", "rav4", "Hybrid", 5995, 1500, "Bilia Haninge - Toyota", "Handen", "stockholms-lan/toyota-rav4-hybrid-privatleasing-fast-ranta-2025-suv-418708", "10 okt", 0, "SUV", null, null, {"a": "f"}),
      BW("Toyota", "RAV4", "RAV4 Hybrid AWD-i", "rav4", "Hybrid", 5995, 0, "Bilia Kungens Kurva - Toyota", "Kungens Kurva", "stockholms-lan/toyota-rav4-hybrid-awd-i-privatleasing-2026-suv-415906", "10 okt", 0, "SUV", null, null, null),
      BW("Toyota", "RAV4", "RAV4 HYBRID", "rav4", "Hybrid", 6295, 1500, "Biltrean Toyota Norrtälje nya bilar", "Norrtälje", "stockholms-lan/toyota-rav4-hybrid-nya-modellen-privatleasing-2026-suv-347761", "24 aug", 0, "SUV", null, null, {"a": "f"}),
      BW("Toyota", "RAV4", "RAV4 HYBRID", "rav4", "Hybrid", 6295, 1500, "Biltrean Toyota Åkersberga nya bilar", "Åkersberga", "stockholms-lan/toyota-rav4-hybrid-nya-modellen-privatleasing-2026-suv-345409", "21 aug", 0, "SUV", null, null, {"a": "f"}),
      BW("Toyota", "RAV4", "RAV4 NYA Hybrid", "rav4", "Hybrid", 6295, 1500, "Bilia Nacka  - Toyota", "Nacka", "stockholms-lan/toyota-rav4-nya-hybrid-privatleasing-fast-manadskostnad-2026-suv-332250", "13 aug", 0, "SUV", null, null, {"a": "f"}),
      BW("Toyota", "RAV4", "RAV4 Laddhybrid", "rav4", "Laddhybrid", 6795, 1500, "Bilia Haninge - Toyota", "Handen", "stockholms-lan/toyota-rav4-laddhybrid-privatleasing-fast-ranta-2025-suv-418714", "10 okt", 0, "SUV", null, null, {"a": "f"}),
      BW("Toyota", "RAV4", "RAV4 Active", "rav4", "Hybrid", 7195, 0, "Bilia Kungens Kurva - Toyota", "Kungens Kurva", "stockholms-lan/toyota-rav4-active-privatleasing-2026-suv-415892", "10 okt", 0, "SUV", null, null, null),
      BW("Toyota", "RAV4", "RAV4 NYA Laddhybrid", "rav4", "Laddhybrid", 7195, 1500, "Bilia Nacka  - Toyota", "Nacka", "stockholms-lan/toyota-rav4-nya-laddhybrid-privatleasing-fast-manadskostnad-2026-suv-332275", "13 aug", 0, "SUV", null, null, {"a": "f"}),
      BW("Toyota", "RAV4", "RAV4 2.5 Laddhybrid", "rav4", "Laddhybrid", 7295, 0, "Bilia Eskilstuna - Toyota", "Eskilstuna", "sodermanlands-lan/toyota-rav4-2-5-laddhybrid-active-privatleasing-fast-ranta-2025-suv-421648", "10 okt", 0, "SUV", null, null, null),
      BW("Toyota", "Yaris", "Yaris Hybrid", "yaris", "Hybrid", 2995, 1500, "Bilia Haninge - Toyota", "Handen", "stockholms-lan/toyota-yaris-hybrid-privatleasing-fast-ranta-2025-halvkombi-418713", "10 okt", 0, "Halvkombi/sedan", null, null, {"a": "f"}),
      BW("Toyota", "Yaris", "Yaris Hybrid 115 HK", "yaris", "Hybrid", 2995, 0, "Biltrean Toyota Norrtälje nya bilar", "Norrtälje", "stockholms-lan/toyota-yaris-hybrid-115-hk-active-privatleasing-fran-2995kr-man-2026-halvkombi-347759", "24 aug", 0, "Halvkombi/sedan", null, null, {"a": "f"}),
      BW("Toyota", "Yaris", "Yaris Hybrid 115", "yaris", "Hybrid", 2995, 0, "Biltrean Toyota Åkersberga nya bilar", "Åkersberga", "stockholms-lan/toyota-yaris-hybrid-115-active-privatleasing-2995kr-2026-halvkombi-345415", "21 aug", 0, "Halvkombi/sedan", null, null, null),
      BW("Toyota", "Yaris", "Yaris", "yaris", "Hybrid", 2995, 1500, "Toyota Uppsala", "Uppsala", "uppsala-lan/toyota-yaris-privatleasing-fran-2-995-kr-man-2026-halvkombi-332800", "13 aug", 0, "Halvkombi/sedan", null, null, {"a": "f"}),
      BW("Toyota", "Yaris", "Yaris Hybrid", "yaris", "Hybrid", 2995, 1500, "Bilia Nacka  - Toyota", "Nacka", "stockholms-lan/toyota-yaris-hybrid-privatleasing-fast-manadskostnad-2026-halvkombi-332251", "13 aug", 0, "Halvkombi/sedan", null, null, {"a": "f"}),
      BW("Toyota", "Yaris", "Yaris 1,5 Active", "yaris", "Hybrid", 2995, 1500, "Erlings Bil i Kungälv AB", "Kungälv", "vastra-gotalands-lan/toyota-yaris-1-5-active-kampanj-pa-privatleasing-2026-halvkombi-322634", "10 aug", 0, "Halvkombi/sedan", null, null, {"a": "f"}),
      BW("Toyota", "Yaris", "Yaris", "yaris", "Hybrid", 3248, 1500, "Toyota Uppsala", "Uppsala", "uppsala-lan/toyota-yaris-privatleasing-biltrean-all-inclusive-se-annons-2026-halvkombi-332466", "13 aug", 0, "Halvkombi/sedan", null, null, {"a": "f"}),
      BW("Toyota", "Yaris", "Yaris 1.5 HSD", "yaris", "Hybrid", 3595, 0, "Bilia Eskilstuna - Toyota", "Eskilstuna", "sodermanlands-lan/toyota-yaris-1-5-hsd-life-privatleasing-fast-ranta-2025-halvkombi-421663", "10 okt", 0, "Halvkombi/sedan", null, null, null),
      BW("Toyota", "Yaris Cross", "Yaris Cross", "yariscross", "Bensin", 3195, 0, "Bilia Trelleborg - Toyota", "Trelleborg", "skane-lan/toyota-yaris-cross-kampanj-privatleasing-2025-crossover-421667", "10 okt", 0, "SUV", null, null, null),
      BW("Toyota", "Yaris Cross", "Yaris Cross 1.5 Hybrid", "yariscross", "Hybrid", 3195, 1500, "Europeiska Motor - Rissne", "Sundbyberg", "stockholms-lan/toyota-yaris-cross-1-5-hybrid-active-privatleasing-2025-crossover-419691", "10 okt", 0, "SUV", null, null, {"a": "f"}),
      BW("Toyota", "Yaris Cross", "Yaris Cross Hybrid", "yariscross", "Hybrid", 3195, 1500, "Bilia Haninge - Toyota", "Handen", "stockholms-lan/toyota-yaris-cross-hybrid-privatleasing-fast-ranta-2025-crossover-418721", "10 okt", 0, "SUV", null, null, {"a": "f"}),
      BW("Toyota", "Yaris Cross", "Yaris Cross 1,5 130HK", "yariscross", "Hybrid", 3195, 0, "Biltrean Toyota Norrtälje nya bilar", "Norrtälje", "stockholms-lan/toyota-yaris-cross-1-5-130hk-elhybrid-privatleasing-endast-3195kr-man-2026-crossover-347752", "24 aug", 0, "SUV", null, null, {"a": "f"}),
      BW("Toyota", "Yaris Cross", "Yaris Cross 1,5 Active", "yariscross", "Hybrid", 3195, 1500, "Erlings Bil i Kungälv AB", "Kungälv", "vastra-gotalands-lan/toyota-yaris-cross-1-5-active-kampanj-pa-privatleasing-2026-crossover-334589", "13 aug", 0, "SUV", null, null, {"a": "f"}),
      BW("Toyota", "Yaris Cross", "Yaris Cross NYA", "yariscross", "Hybrid", 3195, 1500, "Toyota Uppsala", "Uppsala", "uppsala-lan/toyota-yaris-cross-nya-privatleasing-fran-3-195kr-man-2026-crossover-332624", "13 aug", 0, "SUV", null, null, {"a": "f"}),
      BW("Toyota", "Yaris Cross", "Yaris Cross Hybrid", "yariscross", "Hybrid", 3195, 1500, "Bilia Nacka  - Toyota", "Nacka", "stockholms-lan/toyota-yaris-cross-hybrid-privatleasing-fast-manadskostnad-2026-crossover-332259", "13 aug", 0, "SUV", null, null, {"a": "f"}),
      BW("Toyota", "Yaris Cross", "Yaris Cross 1,5 130HK", "yariscross", "Hybrid", 3530, 0, "Biltrean Toyota Norrtälje nya bilar", "Norrtälje", "stockholms-lan/toyota-yaris-cross-1-5-130hk-elhybrid-biltrean-all-inclusive-privatleasing-2026-crossover-347749", "24 aug", 0, "SUV", null, null, {"a": "f"}),
      BW("Toyota", "bZ4X", "bZ4X", "bz4x", "El", 5895, 1500, "Bilia Haninge - Toyota", "Handen", "stockholms-lan/toyota-bz4x-privatleasing-fast-ranta-2025-suv-418711", "10 okt", 0, "SUV", null, null, {"a": "f"}),
      BW("Toyota", "bZ4X", "bZ4X", "bz4x", "El", 5895, 1500, "Biltrean Toyota Norrtälje nya bilar", "Norrtälje", "stockholms-lan/toyota-bz4x-privatleasing-fran-5895-kr-man-2026-suv-347736", "24 aug", 0, "SUV", null, null, {"a": "f"}),
      BW("Toyota", "bZ4X", "bZ4X", "bz4x", "El", 5895, 1500, "Biltrean Toyota Åkersberga nya bilar", "Åkersberga", "stockholms-lan/toyota-bz4x-privatleasing-fran-5895-kr-man-2026-suv-345440", "21 aug", 0, "SUV", null, null, {"a": "f"}),
      BW("Toyota", "bZ4X", "bZ4X", "bz4x", "El", 5895, 1500, "Bilia Nacka  - Toyota", "Nacka", "stockholms-lan/toyota-bz4x-privatleasing-fast-manadskostnad-2026-suv-332279", "13 aug", 0, "SUV", null, null, {"a": "f"}),
      BW("Toyota", "bZ4X", "bZ4X Active 2WD", "bz4x", "El", 5995, 1500, "Bilia Eskilstuna - Toyota", "Eskilstuna", "sodermanlands-lan/toyota-bz4x-active-2wd-100-el-privatleasing-fast-ranta-2025-suv-421664", "10 okt", 0, "SUV", null, null, {"a": "f"}),
      BW("Toyota", "bZ4X Touring", "bZ4X Touring", "bz4xt", "El", 6295, 1500, "Biltrean Toyota Norrtälje nya bilar", "Norrtälje", "stockholms-lan/toyota-bz4x-touring-privatleasing-fran-6295-kr-man-2026-kombi-347758", "24 aug", 0, "Kombi", null, null, {"a": "f"}),
      BW("Toyota", "bZ4X Touring", "bZ4X TOURING", "bz4xt", "El", 6295, 1500, "Biltrean Toyota Åkersberga nya bilar", "Åkersberga", "stockholms-lan/toyota-bz4x-touring-privatleasing-fran-6295-kr-man-2026-suv-345430", "21 aug", 0, "SUV", null, null, {"a": "f"}),
      BW("Volkswagen", "Golf", "Golf VIII", "golf", "Hybrid", 2595, 1000, "Bilia Haninge Volkswagen", "Handen", "stockholms-lan/volkswagen-golf-viii-privatleasing-kampanj-2027-halvkombi-409512", "7 okt", 0, "Halvkombi/sedan", null, {"m": {"1500": 232, "2000": 455}, "o": null}, null),
      BW("Volkswagen", "Golf", "Golf VIII", "golf", "Bensin", 2595, 1000, "Bilia Haninge Volkswagen", "Handen", "stockholms-lan/volkswagen-golf-viii-privatleasing-kampanj-2027-halvkombi-409511", "7 okt", 0, "Halvkombi/sedan", null, {"m": {"1500": 232, "2000": 455}, "o": null}, null),
      BW("Volkswagen", "Golf", "Golf I Life", "golf", "Bensin", 2695, 1000, "Din Bil / Volkswagen Bredden - Begagnade bilar", "Upplands Väsby", "stockholms-lan/volkswagen-golf-i-life-tsi150-edition-backkamera-privatleasing-2026-halvkombi-488620", "1 dec", 0, "Halvkombi/sedan", null, null, null),
      BW("Volkswagen", "Golf", "Golf I Life", "golf", "Bensin", 2795, 1000, "Din Bil / Volkswagen Bredden - Begagnade bilar", "Upplands Väsby", "stockholms-lan/volkswagen-golf-i-life-tsi150-edition-backkamera-privatleasing-2026-halvkombi-488619", "1 dec", 0, "Halvkombi/sedan", null, null, null),
      BW("Volkswagen", "Golf", "Golf VIII", "golf", "Bensin", 2895, 1000, "Bilia Haninge Volkswagen", "Handen", "stockholms-lan/volkswagen-golf-viii-privatleasing-kampanj-2027-halvkombi-409510", "7 okt", 0, "Halvkombi/sedan", null, {"m": {"1500": 232, "2000": 455}, "o": null}, null),
      BW("Volkswagen", "Golf", "Golf I", "golf", "Bensin", 2950, 1000, "Aftén Bil VW Nybil Åkersberga", "Åkersberga", "stockholms-lan/volkswagen-golf-i-privatleasing-life-edition-2-950kr-man-deal-2026-kombi-352819", "27 aug", 0, "Kombi", null, {"m": {"1500": 297, "2000": 408}, "o": null}, null),
      BW("Volkswagen", "Golf", "Golf I Life", "golf", "Bensin", 3195, 1000, "Din Bil / Volkswagen Backa", "Hisings Backa", "vastra-gotalands-lan/volkswagen-golf-i-life-edition-tsi-150-hk-privatleasing-2026-halvkombi-417766", "10 okt", 0, "Halvkombi/sedan", null, null, null),
      BW("Volkswagen", "Golf", "Golf I Life", "golf", "Bensin", 3495, 1000, "Din Bil / Volkswagen Sisjön", "Askim", "vastra-gotalands-lan/volkswagen-golf-i-life-edition-etsi-150-dsg-privatleasing-2027-halvkombi-415248", "10 okt", 0, "Halvkombi/sedan", null, null, null),
      BW("Volkswagen", "Golf", "Golf VIII Edition", "golf", "Bensin", 3575, 1000, "Bilia Haninge Volkswagen", "Handen", "stockholms-lan/volkswagen-golf-viii-edition-etsi-dsg-privatleasing-2027-kombi-409487", "7 okt", 0, "Kombi", null, {"m": {"1500": 247, "2000": 481}, "o": null}, null),
      BW("Volkswagen", "Golf", "Golf VIII Edition", "golf", "Hybrid", 3575, 1000, "Bilia Haninge Volkswagen", "Handen", "stockholms-lan/volkswagen-golf-viii-edition-etsi-dsg-privatleasing-2027-kombi-409498", "7 okt", 0, "Kombi", null, {"m": {"1500": 247, "2000": 481}, "o": null}, null),
      BW("Volkswagen", "Golf", "Golf I eTSI", "golf", "Bensin", 3695, 1000, "Din Bil / Volkswagen Backa", "Hisings Backa", "vastra-gotalands-lan/volkswagen-golf-i-etsi-dsg-150-hk-privatleasing-omgaende-leverans-2026-halvkombi-418033", "10 okt", 0, "Halvkombi/sedan", null, null, null),
      BW("Volkswagen", "Golf", "Golf VIII", "golf", "Bensin", 3995, 0, "Toveks Bil Varberg", "Åskloster", "hallands-lan/volkswagen-golf-viii-kampanj-privatleasing-fran-3995-2026-kombi-474293", "18 nov", 0, "Kombi", null, null, null),
      BW("Volkswagen", "Golf", "Golf I GTI", "golf", "Bensin", 3895, 1000, "Din Bil / Volkswagen Backa", "Hisings Backa", "vastra-gotalands-lan/volkswagen-golf-i-gti-2-0-tsi-265hk-privatleasing-2027-halvkombi-418108", "10 okt", 10000, "Halvkombi/sedan", null, null, {"v": "t"}),
      BW("Volkswagen", "Golf", "Golf I GTI", "golf", "Bensin", 4195, 1000, "Din Bil / Volkswagen Backa", "Hisings Backa", "vastra-gotalands-lan/volkswagen-golf-i-gti-2-0-tsi-265hk-privatleasing-2027-halvkombi-418095", "10 okt", 0, "Halvkombi/sedan", null, null, {"v": "t"}),
      BW("Volkswagen", "Golf", "Golf I GTI", "golf", "Bensin", 4295, 1000, "Aftén Bil VW Nybil Åkersberga", "Åkersberga", "stockholms-lan/volkswagen-golf-i-gti-clubsport-300hk-performance-privatleasing-fr-4295kr-2025-halvkombi-246722", "26 jun", 0, "Halvkombi/sedan", null, {"m": {"1500": 404, "2000": 555}, "o": null}, null),
      BW("Volkswagen", "Golf", "Golf I R-Line", "golf", "Bensin", 4795, 1000, "Aftén Bil VW Nybil Arlandastad", "Arlandastad", "stockholms-lan/volkswagen-golf-i-r-line-2-0-204-hk-4m-privatleasing-2026-kombi-273613", "26 jun", 0, "Kombi", null, {"m": {"1500": 270, "2000": 528}, "o": null}, null),
      BW("Volkswagen", "Golf Sportscombi", "Golf I SC", "golfsc", "Bensin", 3595, 1000, "Din Bil / Volkswagen Backa", "Hisings Backa", "vastra-gotalands-lan/volkswagen-golf-i-sc-life-etsi-160-hk-dsg-privatleasing-2027-kombi-418083", "10 okt", 0, "Kombi", null, null, null),
      BW("Volkswagen", "Golf Sportscombi", "Golf I Sportscombi", "golfsc", "Bensin", 3995, 1000, "Atteviks Bil AB - Växjö", "Växjö", "kronobergs-lan/volkswagen-golf-i-sportscombi-etsi-150hk-dsg-edition-privatleasing-2027-kombi-407372", "5 okt", 0, "Kombi", null, null, null),
      BW("Volkswagen", "ID.3", "ID.3 Neo LIFE", "id3", "El", 3995, 1000, "Aftén Bil VW Nybil Åkersberga", "Åkersberga", "stockholms-lan/volkswagen-id-3-neo-life-privatleasing-fr-3995-kr-man-kampanj-tom-16-dec-2027-halvkombi-427571", "14 okt", 0, "Halvkombi/sedan", null, {"m": {"1500": 243, "2000": 487}, "o": null}, {"t": "2026-12-16"}),
      BW("Volkswagen", "ID.3", "ID.3 Neo Trend", "id3", "El", 3995, 1000, "Din Bil / Volkswagen Hammarby", "Stockholm", "stockholms-lan/volkswagen-id-3-neo-trend-50kwh-privatleasing-kampanj-2027-halvkombi-416680", "10 okt", 0, "Halvkombi/sedan", null, null, null),
      BW("Volkswagen", "ID.3", "ID.3 Neo Trend", "id3", "El", 3995, 1000, "Bilia Nyköping Volkswagen", "Nyköping", "sodermanlands-lan/volkswagen-id-3-neo-trend-kampanj-privatleasing-2027-halvkombi-413889", "9 okt", 0, "Halvkombi/sedan", null, {"m": {"1500": 232, "2000": 455}, "o": null}, null),
      BW("Volkswagen", "ID.3", "ID.3 Neo Life", "id3", "El", 3995, 1000, "Bilia Haninge Volkswagen", "Handen", "stockholms-lan/volkswagen-id-3-neo-life-kampanj-privatleasing-2027-halvkombi-409492", "7 okt", 0, "Halvkombi/sedan", null, {"m": {"1500": 232, "2000": 455}, "o": null}, null),
      BW("Volkswagen", "ID.3", "ID.3 Neo Life", "id3", "El", 4125, 1000, "Aftén Bil VW Nybil Arlandastad", "Arlandastad", "stockholms-lan/volkswagen-id-3-neo-life-privatleasing-fr-3-675-kr-man-2027-halvkombi-273547", "26 jun", 0, "Halvkombi/sedan", null, {"m": {"1500": 408, "2000": 560}, "o": null}, null),
      BW("Volkswagen", "ID.3", "ID.3 Neo LIFE", "id3", "El", 4150, 1000, "Aftén Bil VW Nybil Åkersberga", "Åkersberga", "stockholms-lan/volkswagen-id-3-neo-life-privatleasing-fr-4-150kr-man-kampanj-2027-halvkombi-398019", "29 sep", 0, "Halvkombi/sedan", null, {"m": {"1500": 243, "2000": 487}, "o": null}, null),
      BW("Volkswagen", "ID.3", "ID.3 Neo Life", "id3", "El", 4195, 0, "Din Bil / Volkswagen Trelleborg", "Trelleborg", "skane-lan/volkswagen-id-3-neo-life-58kwh-492km-rackvidd-privatleasing-fr-4195-2027-halvkombi-433726", "19 okt", 0, "Halvkombi/sedan", null, null, {"v": "t"}),
      BW("Volkswagen", "ID.3", "ID.3 Neo Life", "id3", "El", 4195, 1000, "Din Bil / Volkswagen Gävle", "Gävle", "gavleborgs-lan/volkswagen-id-3-neo-life-58kwh-privatleasing-2027-halvkombi-366940", "7 sep", 0, "Halvkombi/sedan", null, null, {"r": 492}),
      BW("Volkswagen", "ID.4", "ID.4 GTX SWE", "id4", "El", 5195, 1000, "Din Bil / Volkswagen Backa", "Hisings Backa", "vastra-gotalands-lan/volkswagen-id-4-gtx-swe-edition-privatleasing-2027-suv-432584", "16 okt", 0, "SUV", null, null, null),
      BW("Volkswagen", "ID.4", "ID.4 GTX", "id4", "El", 5045, 0, "Bilia Haninge Volkswagen", "Handen", "stockholms-lan/volkswagen-id-4-gtx-kampanj-privatleasing-2027-suv-439058", "22 okt", 15000, "SUV", null, null, null),
      BW("Volkswagen", "ID.4", "ID.4 GTX", "id4", "El", 5495, 1000, "Börjessons Bil i Alingsås", "Alingsås", "vastra-gotalands-lan/volkswagen-id-4-gtx-superkampanj-privatleasing-ink-dragkrok-2027-suv-468889", "14 nov", 0, "SUV", [690, 0], {"m": null, "o": 11}, null),
      BW("Volkswagen", "ID.4", "ID.4 GTX SWE", "id4", "El", 5495, 1000, "Atteviks Bil AB - Jönköping", "Jönköping", "jonkopings-lan/volkswagen-id-4-gtx-swe-edition-4motion-privatleasing-2027-suv-443687", "26 okt", 0, "SUV", null, null, null),
      BW("Volkswagen", "ID.4", "ID.4 GTX", "id4", "El", 5495, 0, "Bilia Haninge Volkswagen", "Handen", "stockholms-lan/volkswagen-id-4-gtx-kampanj-privatleasing-2027-suv-439059", "22 okt", 0, "SUV", null, null, null),
      BW("Volkswagen", "ID.4", "ID.4 GTX", "id4", "El", 5495, 0, "Din Bil / Volkswagen Sisjön", "Askim", "vastra-gotalands-lan/volkswagen-id-4-gtx-privatleasing-fran-5495-run-out-kampanj-2027-suv-432667", "16 okt", 0, "SUV", null, null, null),
      BW("Volkswagen", "ID.7", "ID.7 Pro S", "id7", "El", 6495, 1000, "Din Bil / Volkswagen Trelleborg", "Trelleborg", "skane-lan/volkswagen-id-7-pro-s-swe-edition-86kwh-286hk-privatleasing-fr-6495-2027-sedan-433727", "19 okt", 0, "Halvkombi/sedan", null, null, {"v": "t"}),
      BW("Volkswagen", "ID.7", "ID.7 Pro S", "id7", "El", 6495, 1000, "Din Bil / Volkswagen Sisjön", "Askim", "vastra-gotalands-lan/volkswagen-id-7-pro-s-privatleasing-2027-sedan-415311", "10 okt", 0, "Halvkombi/sedan", null, null, null),
      BW("Volkswagen", "ID.7", "ID.7 Pro S", "id7", "El", 6495, 1000, "Bilkompani Kalmar", "Kalmar", "kalmar-lan/volkswagen-id-7-pro-s-swe-edition-86kwh-286hk-677km-privatleasing-2027-sedan-404107", "2 okt", 0, "Halvkombi/sedan", null, null, {"v": "i"}),
      BW("Volkswagen", "ID.7", "ID.7 PRO S", "id7", "El", 6495, 1000, "Toveks Bil i Skee", "Skee", "vastra-gotalands-lan/volkswagen-id-7-pro-s-privatleasing-6495kr-man-inkl-service-2027-sedan-400256", "30 sep", 0, "Halvkombi/sedan", null, null, null),
      BW("Volkswagen", "ID.7", "ID.7 OMGÅENDE LEVERANS", "id7", "El", 7995, 0, "Bilia Haninge Volkswagen", "Handen", "stockholms-lan/volkswagen-id-7-omgaende-leverans-kampanj-privatleasing-2027-sedan-479270", "23 nov", 0, "Halvkombi/sedan", null, null, null),
      BW("Volkswagen", "ID.7", "ID.7 GTX Edition", "id7", "El", 7995, 1000, "Bilkompani Kalmar", "Kalmar", "kalmar-lan/volkswagen-id-7-gtx-edition-4m-86kwh-286hk-597km-privatleasing-2027-sedan-404105", "2 okt", 0, "Halvkombi/sedan", null, null, {"v": "i"}),
      BW("Volkswagen", "ID.7 Tourer", "ID.7 Tourer PRO", "id7t", "El", 6045, 1000, "Din Bil / Volkswagen Backa", "Hisings Backa", "vastra-gotalands-lan/volkswagen-id-7-tourer-pro-s-swe-edition-privatleasing-2027-sedan-417776", "10 okt", 0, "Halvkombi/sedan", null, null, null),
      BW("Volkswagen", "ID.7 Tourer", "ID.7 Tourer PRO", "id7t", "El", 6495, 1000, "Din Bil / Volkswagen Backa", "Hisings Backa", "vastra-gotalands-lan/volkswagen-id-7-tourer-pro-s-swe-edition-privatleasing-2027-sedan-417873", "10 okt", 0, "Halvkombi/sedan", null, null, null),
      BW("Volkswagen", "ID.7 Tourer", "ID.7 Tourer Pro", "id7t", "El", 6495, 1000, "Din Bil / Volkswagen Hammarby", "Stockholm", "stockholms-lan/volkswagen-id-7-tourer-pro-s-swe-edition-privatleasing-kampanj-2027-sedan-416671", "10 okt", 0, "Halvkombi/sedan", null, null, {"t": "2026-12-31"}),
      BW("Volkswagen", "ID.7 Tourer", "ID.7 Tourer Pro", "id7t", "El", 6495, 1000, "Din Bil / Volkswagen Sisjön", "Askim", "vastra-gotalands-lan/volkswagen-id-7-tourer-pro-s-edition-privatleasing-2027-sedan-415312", "10 okt", 0, "Halvkombi/sedan", null, null, null),
      BW("Volkswagen", "ID.7 Tourer", "ID.7 Tourer Pro", "id7t", "El", 6495, 1000, "Atteviks Bil AB - Växjö", "Växjö", "kronobergs-lan/volkswagen-id-7-tourer-pro-s-swe-edition-privatleasing-2027-sedan-407375", "5 okt", 0, "Halvkombi/sedan", null, null, null),
      BW("Volkswagen", "ID.7 Tourer", "ID.7 Tourer GTX", "id7t", "El", 7995, 0, "Din Bil / Volkswagen Smista", "Segeltorp", "stockholms-lan/volkswagen-id-7-tourer-gtx-privatleasing-fr-7540-man-ink-serviceavtal-2027-sedan-434857", "19 okt", 0, "Halvkombi/sedan", null, null, null),
      BW("Volkswagen", "ID.7 Tourer", "ID.7 Tourer PRO", "id7t", "El", 7995, 1000, "Din Bil / Volkswagen Backa", "Hisings Backa", "vastra-gotalands-lan/volkswagen-id-7-tourer-pro-gtx-swe-edition-privatleasing-2027-sedan-417871", "10 okt", 0, "Halvkombi/sedan", null, null, null),
      BW("Volkswagen", "ID.7 Tourer", "ID.7 Tourer GTX", "id7t", "El", 7995, 0, "Din Bil / Volkswagen Sisjön", "Askim", "vastra-gotalands-lan/volkswagen-id-7-tourer-gtx-privatleasing-2027-sedan-415310", "10 okt", 0, "Halvkombi/sedan", null, null, null),
      BW("Volkswagen", "ID.7 Tourer", "ID.7 GTX Tourer", "id7t", "El", 7995, 1000, "Atteviks Bil AB - Växjö", "Växjö", "kronobergs-lan/volkswagen-id-7-gtx-tourer-privatleasing-kampanj-fr-7-995kr-man-2027-sedan-407377", "5 okt", 0, "Halvkombi/sedan", null, null, null),
      BW("Volkswagen", "ID.7 Tourer", "ID.7 Tourer GTX", "id7t", "El", 7995, 1000, "Bilkompani Kalmar", "Kalmar", "kalmar-lan/volkswagen-id-7-tourer-gtx-edition-4m-86kwh-340hk-597km-privatleasing-2027-sedan-404104", "2 okt", 0, "Halvkombi/sedan", null, null, {"v": "i"}),
      BW("Volkswagen", "ID.Cross", "ID. Cross Trend 37 kWh", "idcross", "El", 2995, 0, "Din Bil / Volkswagen Täby", "Täby", "stockholms-lan/volkswagen-id-cross-trend-37-kwh-batteri-privatleasing-fr-2995-kr-man-2027-suv-442873", "26 okt", 0, "SUV", null, null, {"v": "t"}),
      BW("Volkswagen", "ID.Cross", "ID. Cross Trend 37kWh", "idcross", "El", 2995, 1000, "Atteviks Bil AB - Jönköping", "Jönköping", "jonkopings-lan/volkswagen-id-cross-trend-37kwh-privatleasing-2027-suv-436465", "20 okt", 0, "SUV", null, null, null),
      BW("Volkswagen", "ID.Cross", "ID. Cross Trend Privtaleasing", "idcross", "El", 3045, 1000, "Bilia Haninge Volkswagen", "Handen", "stockholms-lan/volkswagen-id-cross-trend-privtaleasing-2027-suv-439056", "22 okt", 0, "SUV", null, {"m": {"1500": 340, "2000": 615}, "o": null}, null),
      BW("Volkswagen", "ID.Cross", "ID. Cross Trend 37 kWh", "idcross", "El", 3495, 1000, "Atteviks Bil AB - Växjö", "Växjö", "kronobergs-lan/volkswagen-id-cross-trend-37-kwh-116hk-privatleasing-fr-3495kr-man-2027-suv-510298", "18 dec", 0, "SUV", null, null, {"r": 324}),
      BW("Volkswagen", "ID.Cross", "ID. Cross Trend Privtaleasing", "idcross", "El", 3495, 1000, "Bilia Haninge Volkswagen", "Handen", "stockholms-lan/volkswagen-id-cross-trend-privtaleasing-2027-suv-439055", "22 okt", 0, "SUV", null, {"m": {"1500": 340, "2000": 615}, "o": null}, null),
      BW("Volkswagen", "ID.Cross", "ID. Cross", "idcross", "El", 3495, 0, "Toveks Bil i Skee", "Skee", "vastra-gotalands-lan/volkswagen-id-cross-privatleasing-fran-3495-kr-manaden-2027-suv-439004", "22 okt", 0, "SUV", null, null, {"v": "t"}),
      BW("Volkswagen", "ID.Cross", "ID. Cross Trend", "idcross", "El", 3495, 0, "AB Norrbil", "Norrtälje", "stockholms-lan/volkswagen-id-cross-trend-privatleasing-fran-3495kr-man-2027-suv-435313", "20 okt", 0, "SUV", null, null, null),
      BW("Volkswagen", "ID.Cross", "ID. Cross Trend", "idcross", "El", 3495, 1000, "Atteviks Bil AB - Jönköping", "Jönköping", "jonkopings-lan/volkswagen-id-cross-trend-privatleasing-2027-suv-434691", "19 okt", 0, "SUV", null, null, null),
      BW("Volkswagen", "ID.Cross", "ID. Cross Trend 37 kWh", "idcross", "El", 3495, 1000, "Din Bil / Volkswagen Sisjön", "Askim", "vastra-gotalands-lan/volkswagen-id-cross-trend-37-kwh-batteri-116-hk-privatleasing-2027-suv-432663", "16 okt", 0, "SUV", null, null, {"v": "t"}),
      BW("Volkswagen", "ID.Cross", "ID. Cross Trend 37 kWh", "idcross", "El", 3495, 1000, "Din Bil / Volkswagen Backa", "Hisings Backa", "vastra-gotalands-lan/volkswagen-id-cross-trend-37-kwh-116-hk-privatleasing-2027-suv-432578", "16 okt", 0, "SUV", null, null, {"t": "2027-01-31"}),
      BW("Volkswagen", "ID.Cross", "ID. Cross", "idcross", "El", 3245, 1000, "Bilia Haninge Volkswagen", "Handen", "stockholms-lan/volkswagen-id-cross-kampanj-privatleasing-2027-suv-479268", "23 nov", 15000, "SUV", null, {"m": {"1500": 340, "2000": 615}, "o": null}, null),
      BW("Volkswagen", "ID.Cross", "ID. Cross Life 37kWh", "idcross", "El", 3695, 1000, "Atteviks Bil AB - Jönköping", "Jönköping", "jonkopings-lan/volkswagen-id-cross-life-37kwh-privatleasing-2027-suv-507623", "17 dec", 0, "SUV", null, null, null),
      BW("Volkswagen", "ID.Cross", "ID. Cross Life", "idcross", "El", 3695, 0, "AB Norrbil", "Norrtälje", "stockholms-lan/volkswagen-id-cross-life-privatleasing-fran-3695kr-man-2027-suv-506582", "17 dec", 0, "SUV", null, null, null),
      BW("Volkswagen", "ID.Cross", "ID. Cross", "idcross", "El", 3695, 1000, "Bilkompani Kalmar", "Kalmar", "kalmar-lan/volkswagen-id-cross-kampanjmodell-life-52kwh-211hk-427km-privatleasing-2027-halvkombi-447619", "29 okt", 0, "Halvkombi/sedan", null, null, {"v": "t", "r": 427}),
      BW("Volkswagen", "ID.Cross", "ID. Cross Life 37 kWh", "idcross", "El", 3695, 0, "Din Bil / Volkswagen Täby", "Täby", "stockholms-lan/volkswagen-id-cross-life-37-kwh-batteri-privatleasing-fr-3695-kr-man-2027-suv-442874", "26 okt", 0, "SUV", null, null, null),
      BW("Volkswagen", "ID.Cross", "ID. Cross Life 37 kWh", "idcross", "El", 3695, 1000, "Atteviks Bil AB - Växjö", "Växjö", "kronobergs-lan/volkswagen-id-cross-life-37-kwh-135hk-privatleasing-fr-3695-kr-man-2027-suv-433203", "17 okt", 0, "SUV", null, null, {"r": 312}),
      BW("Volkswagen", "ID.Cross", "ID. Cross Life 37 kWh", "idcross", "El", 3695, 1000, "Din Bil / Volkswagen Sisjön", "Askim", "vastra-gotalands-lan/volkswagen-id-cross-life-37-kwh-batteri-135-hk-privatleasing-2027-suv-432662", "16 okt", 0, "SUV", null, null, {"v": "t"}),
      BW("Volkswagen", "ID.Cross", "ID. Cross", "idcross", "El", 3795, 1000, "Bilia Haninge Volkswagen", "Handen", "stockholms-lan/volkswagen-id-cross-kampanj-privatleasing-2027-suv-479267", "23 nov", 0, "SUV", null, {"m": {"1500": 340, "2000": 615}, "o": null}, null),
      BW("Volkswagen", "ID.Cross", "ID. Cross Life 52 kWh", "idcross", "El", 4195, 1000, "Din Bil / Volkswagen Sisjön", "Askim", "vastra-gotalands-lan/volkswagen-id-cross-life-52-kwh-batteri-211-hk-privatleasing-2027-suv-440145", "22 okt", 0, "SUV", null, null, {"v": "t"}),
      BW("Volkswagen", "ID.Polo", "ID. Polo", "idpolo", "El", 3095, 1000, "Bilia Haninge Volkswagen", "Handen", "stockholms-lan/volkswagen-id-polo-kampanj-privatleasing-2027-halvkombi-479269", "23 nov", 0, "Halvkombi/sedan", null, {"m": {"1500": 232, "2000": 455}, "o": null}, null),
      BW("Volkswagen", "ID.Polo", "ID. Polo Life 37kWh", "idpolo", "El", 3495, 0, "Atteviks Bil AB - Jönköping", "Jönköping", "jonkopings-lan/volkswagen-id-polo-life-37kwh-privatleasing-2027-halvkombi-434689", "19 okt", 0, "Halvkombi/sedan", null, null, null),
      BW("Volkswagen", "ID.Polo", "ID. Polo Life", "idpolo", "El", 3495, 1000, "Atteviks Bil AB - Växjö", "Växjö", "kronobergs-lan/volkswagen-id-polo-life-privatleasing-fr-3495kr-man-2027-halvkombi-425294", "12 okt", 0, "Halvkombi/sedan", null, null, null),
      BW("Volkswagen", "ID.Polo", "ID. Polo Life", "idpolo", "El", 3495, 1000, "Din Bil / Volkswagen Sisjön", "Askim", "vastra-gotalands-lan/volkswagen-id-polo-life-privatleasing-2027-halvkombi-415309", "10 okt", 0, "Halvkombi/sedan", null, null, null),
      BW("Volkswagen", "ID.Polo", "ID. Polo", "idpolo", "El", 3495, 1000, "Bilia Nyköping Volkswagen", "Nyköping", "sodermanlands-lan/volkswagen-id-polo-kampanj-privatleasing-2027-halvkombi-413886", "9 okt", 0, "Halvkombi/sedan", null, {"m": {"1500": 232, "2000": 455}, "o": null}, null),
      BW("Volkswagen", "ID.Polo", "ID. Polo", "idpolo", "El", 3495, 0, "Atteviks Bil AB - Växjö", "Växjö", "kronobergs-lan/volkswagen-id-polo-privatleasing-kampanj-fran-3-495kr-man-2027-halvkombi-412426", "8 okt", 0, "Halvkombi/sedan", null, null, null),
      BW("Volkswagen", "ID.Polo", "ID. Polo Life 116hk", "idpolo", "El", 3495, 0, "Atteviks Bil AB - Växjö", "Växjö", "kronobergs-lan/volkswagen-id-polo-life-116hk-37kwh-privatleasing-2027-halvkombi-405001", "2 okt", 0, "Halvkombi/sedan", null, null, null),
      BW("Volkswagen", "ID.Polo", "ID. Polo Life 116hk", "idpolo", "El", 3495, 0, "Atteviks Bil AB - Jönköping", "Jönköping", "jonkopings-lan/volkswagen-id-polo-life-116hk-37kwh-privatleasing-2027-halvkombi-403095", "1 okt", 0, "Halvkombi/sedan", null, null, null),
      BW("Volkswagen", "ID.Polo", "ID. Polo", "idpolo", "El", 3495, 0, "Toveks Bil Varberg", "Åskloster", "hallands-lan/volkswagen-id-polo-fr-3495-kr-man-privatleasing-erbjudande-2027-halvkombi-402607", "1 okt", 0, "Halvkombi/sedan", null, null, null),
      BW("Volkswagen", "ID.Polo", "ID. Polo", "idpolo", "El", 3495, 1000, "Toveks Bil i Skee", "Skee", "vastra-gotalands-lan/volkswagen-id-polo-privatleasing-fran-3495kr-man-inklusive-service-2027-halvkombi-400257", "30 sep", 0, "Halvkombi/sedan", null, null, null),
      BW("Volkswagen", "ID.Polo", "ID. Polo LIFE 116HK", "idpolo", "El", 3495, 0, "Din Bil / Volkswagen Gävle", "Gävle", "gavleborgs-lan/volkswagen-id-polo-life-116hk-elbil-privatleasing-2027-halvkombi-366933", "7 sep", 0, "Halvkombi/sedan", null, null, {"r": 323}),
      BW("Volkswagen", "ID.Polo", "ID. Polo", "idpolo", "El", 3495, 0, "Din Bil / Volkswagen Smista", "Segeltorp", "stockholms-lan/volkswagen-id-polo-privatleasing-fr-3045-man-life-37-kwh-batteri-116-hk-2027-halvkombi-360412", "2 sep", 0, "Halvkombi/sedan", null, null, null),
      BW("Volkswagen", "ID.Polo", "ID. Polo Life 37 kWh", "idpolo", "El", 3495, 0, "Toveks Bil Varberg", "Åskloster", "hallands-lan/volkswagen-id-polo-life-37-kwh-privatleasing-fran-3495-2027-halvkombi-308911", "25 jul", 0, "Halvkombi/sedan", null, null, null),
      BW("Volkswagen", "ID.Polo", "ID. Polo Life 135hk", "idpolo", "El", 3595, 0, "Atteviks Bil AB - Jönköping", "Jönköping", "jonkopings-lan/volkswagen-id-polo-life-135hk-privatleasing-omg-leverans-2027-halvkombi-472680", "17 nov", 0, "Halvkombi/sedan", null, null, null),
      BW("Volkswagen", "ID.Polo", "ID. Polo Life 37kWh", "idpolo", "El", 3595, 0, "Atteviks Bil AB - Jönköping", "Jönköping", "jonkopings-lan/volkswagen-id-polo-life-37kwh-lagerbilar-privatleasing-2027-halvkombi-481053", "24 nov", 15000, "Halvkombi/sedan", null, null, null),
      BW("Volkswagen", "ID.Tiguan", "ID. Tiguan Life 77 kWh", "idtiguan", "El", 4995, 0, "Din Bil / Volkswagen Backa", "Hisings Backa", "vastra-gotalands-lan/volkswagen-id-tiguan-life-77-kwh-batteri-286-hk-privatleasing-2027-suv-484029", "26 nov", 15000, "SUV", null, null, {"t": "2026-12-31"}),
      BW("Volkswagen", "ID.Tiguan", "ID. Tiguan Life 77kWh", "idtiguan", "El", 5045, 0, "Bilia Haninge Volkswagen", "Handen", "stockholms-lan/volkswagen-id-tiguan-life-77kwh-kampanj-privatleasing-2027-suv-439049", "22 okt", 15000, "SUV", null, null, {"r": 605}),
      BW("Volkswagen", "ID.Tiguan", "ID. Tiguan 77kWh 286hk", "idtiguan", "El", 5495, 1000, "Atteviks Bil AB - Jönköping", "Jönköping", "jonkopings-lan/volkswagen-id-tiguan-77kwh-286hk-privatleasing-2027-suv-507630", "17 dec", 0, "SUV", null, null, null),
      BW("Volkswagen", "ID.Tiguan", "ID. Tiguan Life 77 kWh", "idtiguan", "El", 5495, 0, "Din Bil / Volkswagen Täby", "Täby", "stockholms-lan/volkswagen-id-tiguan-life-77-kwh-privatleasing-5495kr-man-2027-suv-486935", "30 nov", 0, "SUV", null, null, {"v": "t"}),
      BW("Volkswagen", "ID.Tiguan", "ID. Tiguan", "idtiguan", "El", 5495, 1000, "Toveks Bil i Skee", "Skee", "vastra-gotalands-lan/volkswagen-id-tiguan-privatleasing-fran-5495kr-man-inkl-service-2027-suv-482369", "25 nov", 0, "SUV", null, null, null),
      BW("Volkswagen", "ID.Tiguan", "ID. Tiguan Life 77kWh", "idtiguan", "El", 5495, 0, "Bilia Haninge Volkswagen", "Handen", "stockholms-lan/volkswagen-id-tiguan-life-77kwh-kampanj-privatleasing-2027-suv-439047", "22 okt", 0, "SUV", null, null, {"r": 605}),
      BW("Volkswagen", "ID.Tiguan", "ID. Tiguan Life 77kWh", "idtiguan", "El", 5495, 1000, "Din Bil / Volkswagen Sisjön", "Askim", "vastra-gotalands-lan/volkswagen-id-tiguan-life-77kwh-286hk-privatleasing-2027-suv-432669", "16 okt", 0, "SUV", null, null, null),
      BW("Volkswagen", "ID.Tiguan", "ID. Tiguan Life 77 kWh", "idtiguan", "El", 5495, 0, "Din Bil / Volkswagen Backa", "Hisings Backa", "vastra-gotalands-lan/volkswagen-id-tiguan-life-77-kwh-batteri-286-hk-privatleasing-2027-suv-432585", "16 okt", 0, "SUV", null, null, {"t": "2026-12-31"}),
      BW("Volkswagen", "ID.Tiguan", "ID. Tiguan Life 77 kWh", "idtiguan", "El", 5495, 0, "Atteviks Bil AB - Växjö", "Växjö", "kronobergs-lan/volkswagen-id-tiguan-life-77-kwh-286hk-privatleasing-fr-5495-kr-man-2027-suv-427207", "13 okt", 0, "SUV", null, null, null),
      BW("Volkswagen", "ID.Tiguan", "ID. Tiguan Life 58kWh", "idtiguan", "El", 5545, 0, "Bilia Haninge Volkswagen", "Handen", "stockholms-lan/volkswagen-id-tiguan-life-58kwh-kampanj-privatleasing-2027-suv-439046", "22 okt", 15000, "SUV", null, null, {"r": 454}),
      BW("Volkswagen", "ID.Tiguan", "ID. Tiguan Style", "idtiguan", "El", 5545, 0, "Bilia Haninge Volkswagen", "Handen", "stockholms-lan/volkswagen-id-tiguan-style-kampanj-privatleasing-2027-suv-439050", "22 okt", 15000, "SUV", null, null, {"r": 603}),
      BW("Volkswagen", "ID.Tiguan", "ID. Tiguan Life 4Motion", "idtiguan", "El", 5545, 0, "Bilia Haninge Volkswagen", "Handen", "stockholms-lan/volkswagen-id-tiguan-life-4motion-77-kwh-kampanj-privatleasing-2027-suv-439054", "22 okt", 15000, "SUV", null, null, {"r": 564}),
      BW("Volkswagen", "ID.Tiguan", "ID. Tiguan LIFE 58 KWH", "idtiguan", "El", 5995, 0, "Din Bil / Volkswagen Gävle", "Gävle", "gavleborgs-lan/volkswagen-id-tiguan-life-58-kwh-privatleasing-2027-suv-439317", "22 okt", 0, "SUV", null, null, null),
      BW("Volkswagen", "ID.Tiguan", "ID. Tiguan Style", "idtiguan", "El", 5995, 0, "Bilia Haninge Volkswagen", "Handen", "stockholms-lan/volkswagen-id-tiguan-style-kampanj-privatleasing-2027-suv-439048", "22 okt", 0, "SUV", null, null, {"r": 603}),
      BW("Volkswagen", "ID.Tiguan", "ID. Tiguan Life 4Motion", "idtiguan", "El", 5995, 0, "Bilia Haninge Volkswagen", "Handen", "stockholms-lan/volkswagen-id-tiguan-life-4motion-77-kwh-kampanj-privatleasing-2027-suv-439051", "22 okt", 0, "SUV", null, null, {"r": 564}),
      BW("Volkswagen", "ID.Tiguan", "ID. Tiguan Life 58 kWh", "idtiguan", "El", 5995, 0, "Bilia Haninge Volkswagen", "Handen", "stockholms-lan/volkswagen-id-tiguan-life-58-kwh-kampanj-privatleasing-2027-suv-439053", "22 okt", 0, "SUV", null, null, {"r": 454}),
      BW("Volkswagen", "ID.Tiguan", "ID. Tiguan Style 77kWh", "idtiguan", "El", 5995, 1000, "Din Bil / Volkswagen Sisjön", "Askim", "vastra-gotalands-lan/volkswagen-id-tiguan-style-77kwh-286hk-privatleasing-2027-suv-432666", "16 okt", 0, "SUV", null, null, null),
      BW("Volkswagen", "ID.Tiguan", "ID. Tiguan Life 58kWh", "idtiguan", "El", 5995, 1000, "Din Bil / Volkswagen Sisjön", "Askim", "vastra-gotalands-lan/volkswagen-id-tiguan-life-58kwh-190hk-privatleasing-2027-suv-432668", "16 okt", 0, "SUV", null, null, null),
      BW("Volkswagen", "ID.Tiguan", "ID. Tiguan Life 4MOTION", "idtiguan", "El", 5995, 0, "Din Bil / Volkswagen Backa", "Hisings Backa", "vastra-gotalands-lan/volkswagen-id-tiguan-life-4motion-299hk-privatleasing-2027-suv-432581", "16 okt", 0, "SUV", null, null, {"t": "2026-12-31"}),
      BW("Volkswagen", "ID.Tiguan", "ID. Tiguan Style 77 kWh", "idtiguan", "El", 5995, 0, "Din Bil / Volkswagen Backa", "Hisings Backa", "vastra-gotalands-lan/volkswagen-id-tiguan-style-77-kwh-batteri-286hk-privatleasing-2027-suv-432583", "16 okt", 0, "SUV", null, null, {"t": "2026-12-31"}),
      BW("Volkswagen", "ID.Tiguan", "ID. Tiguan LIFE 77 KWH", "idtiguan", "El", 6295, 0, "Din Bil / Volkswagen Gävle", "Gävle", "gavleborgs-lan/volkswagen-id-tiguan-life-77-kwh-privatleasing-2027-suv-439318", "22 okt", 0, "SUV", null, null, null),
      BW("Volkswagen", "ID.Tiguan", "Tiguan ID Life", "idtiguan", "El", 6295, 1000, "Atteviks Bil AB - Växjö", "Växjö", "kronobergs-lan/volkswagen-tiguan-id-life-286hk-privatleasing-6295kr-man-2027-suv-434938", "20 okt", 0, "SUV", null, null, {"t": "2026-12-31"}),
      BW("Volkswagen", "ID.Tiguan", "ID. Tiguan Life 77kWh", "idtiguan", "El", 6295, 0, "Bilia Nyköping Volkswagen", "Nyköping", "sodermanlands-lan/volkswagen-id-tiguan-life-77kwh-286-hk-privatleasing-2027-suv-434373", "19 okt", 0, "SUV", null, null, null),
      BW("Volkswagen", "ID.Tiguan", "ID. Tiguan Style 4Motion", "idtiguan", "El", 6045, 0, "Bilia Haninge Volkswagen", "Handen", "stockholms-lan/volkswagen-id-tiguan-style-4motion-kampanj-privatleasing-2027-suv-439052", "22 okt", 15000, "SUV", null, null, {"r": 563}),
      BW("Volkswagen", "ID.Tiguan", "ID. Tiguan Style 4Motion", "idtiguan", "El", 6495, 0, "Din Bil / Volkswagen Backa", "Hisings Backa", "vastra-gotalands-lan/volkswagen-id-tiguan-style-4motion-77-kwh-batteri-286hk-privatleasing-2027-suv-484028", "26 nov", 0, "SUV", null, null, {"t": "2026-12-31"}),
      BW("Volkswagen", "ID.Tiguan", "ID. Tiguan Style 4Motion", "idtiguan", "El", 6495, 0, "Bilia Haninge Volkswagen", "Handen", "stockholms-lan/volkswagen-id-tiguan-style-4motion-kampanj-privatleasing-2027-suv-439045", "22 okt", 0, "SUV", null, null, {"r": 563}),
      BW("Volkswagen", "ID.Tiguan", "ID. Tiguan Style 4Motion", "idtiguan", "El", 6495, 1000, "Din Bil / Volkswagen Sisjön", "Askim", "vastra-gotalands-lan/volkswagen-id-tiguan-style-4motion-77kwh-299hk-privatleasing-2027-suv-432665", "16 okt", 0, "SUV", null, null, null),
      BW("Volkswagen", "ID.Tiguan", "ID. Tiguan Life 4MOTION", "idtiguan", "El", 6595, 0, "Bilia Nyköping Volkswagen", "Nyköping", "sodermanlands-lan/volkswagen-id-tiguan-life-4motion-77-kwh-299-hk-privatleasing-2027-suv-434374", "19 okt", 0, "SUV", null, null, null),
      BW("Volkswagen", "ID.Tiguan", "ID. Tiguan Life 4M", "idtiguan", "El", 6595, 1000, "Din Bil / Volkswagen Sisjön", "Askim", "vastra-gotalands-lan/volkswagen-id-tiguan-life-4m-77kwh-299hk-privatleasing-2027-suv-432664", "16 okt", 0, "SUV", null, null, null),
      BW("Volkswagen", "ID.Tiguan", "ID. Tiguan STYLE 77 KWH", "idtiguan", "El", 6795, 0, "Din Bil / Volkswagen Gävle", "Gävle", "gavleborgs-lan/volkswagen-id-tiguan-style-77-kwh-privatleasing-2027-suv-439319", "22 okt", 0, "SUV", null, null, null),
      BW("Volkswagen", "ID.Tiguan", "Tiguan ID. Style", "idtiguan", "El", 6995, 0, "Bilia Nyköping Volkswagen", "Nyköping", "sodermanlands-lan/volkswagen-tiguan-id-style-4motion-77-kwh-batteri-299-hk-privatleasing-2027-suv-434377", "19 okt", 0, "SUV", null, null, null),
      BW("Volkswagen", "Passat", "Passat R-Line SWE", "passat", "Laddhybrid", 4299, 0, "Din Bil / Volkswagen Kista", "Kista", "stockholms-lan/volkswagen-passat-r-line-swe-edition-ehybrid-privatleasing-kampanj-2027-kombi-404416", "2 okt", 4299, "Kombi", null, null, null),
      BW("Volkswagen", "Passat", "Passat R-Line SWE", "passat", "Laddhybrid", 4495, 1000, "Bilia Nyköping Volkswagen", "Nyköping", "sodermanlands-lan/volkswagen-passat-r-line-swe-edition-bilia-kampanj-privatleasing-2027-kombi-424460", "12 okt", 0, "Kombi", null, {"m": {"1500": 274, "2000": 449}, "o": null}, null),
      BW("Volkswagen", "Passat", "Passat R-Line SWE", "passat", "Laddhybrid", 4495, 1000, "Bilia Haninge Volkswagen", "Handen", "stockholms-lan/volkswagen-passat-r-line-swe-edition-kampanj-privatleasing-2027-kombi-409484", "7 okt", 0, "Kombi", null, {"m": {"1500": 274, "2000": 449}, "o": null}, null),
      BW("Volkswagen", "Passat", "Passat R-Line SWE", "passat", "Hybrid", 4495, 1000, "Bilia Haninge Volkswagen", "Handen", "stockholms-lan/volkswagen-passat-r-line-swe-edition-kampanj-privatleasing-2027-kombi-409485", "7 okt", 0, "Kombi", null, {"m": {"1500": 274, "2000": 449}, "o": null}, null),
      BW("Volkswagen", "Passat", "Passat eHybrid 272hk", "passat", "Laddhybrid", 4595, 1000, "Aftén Bil VW Nybil Åkersberga", "Åkersberga", "stockholms-lan/volkswagen-passat-ehybrid-272hk-r-line-privatleasing-fr-4595kr-2027-kombi-490675", "3 dec", 0, "Kombi", null, {"m": {"1500": 375, "2000": 733}, "o": null}, null),
      BW("Volkswagen", "Passat", "Passat Hybrid 272hk", "passat", "Laddhybrid", 4595, 1000, "Aftén Bil VW Nybil Åkersberga", "Åkersberga", "stockholms-lan/volkswagen-passat-hybrid-272hk-rline-privatleasing-fr4595kr-2027-kombi-246661", "26 jun", 0, "Kombi", null, {"m": {"1500": 358, "2000": 685}, "o": null}, null),
      BW("Volkswagen", "Passat", "Passat eHybrid 272hk", "passat", "Laddhybrid", 4669, 1000, "Aftén Bil VW Nybil Åkersberga", "Åkersberga", "stockholms-lan/volkswagen-passat-ehybrid-272hk-r-line-privatleasing-4595kr-2027-kombi-501846", "12 dec", 0, "Kombi", null, {"m": {"1500": 335, "2000": 670}, "o": null}, null),
      BW("Volkswagen", "Passat", "Passat Business eHybrid", "passat", "Laddhybrid", 4995, 1000, "Atteviks Bil AB - Växjö", "Växjö", "kronobergs-lan/volkswagen-passat-business-ehybrid-272hk-privatleasing-fr-4995-kr-man-2027-kombi-427201", "13 okt", 0, "Kombi", null, null, null),
      BW("Volkswagen", "Passat", "Passat eHybrid 272hk", "passat", "Laddhybrid", 4995, 1000, "Aftén Bil VW Nybil Åkersberga", "Åkersberga", "stockholms-lan/volkswagen-passat-ehybrid-272hk-r-line-privatleasing-4595kr-2026-kombi-246704", "26 jun", 0, "Kombi", null, {"m": {"1500": 358, "2000": 685}, "o": null}, null),
      BW("Volkswagen", "Passat", "Passat eHybrid R-Line", "passat", "Laddhybrid", 5295, 1000, "Atteviks Bil AB - Växjö", "Växjö", "kronobergs-lan/volkswagen-passat-ehybrid-r-line-swe-edition-privatleasing-2027-kombi-407376", "5 okt", 0, "Kombi", null, null, null),
      BW("Volkswagen", "Passat", "Passat eHybrid R-Line", "passat", "Laddhybrid", 5295, 1000, "Atteviks Bil AB - Jönköping", "Jönköping", "jonkopings-lan/volkswagen-passat-ehybrid-r-line-swe-edition-privatleasing-2027-kombi-392461", "23 sep", 0, "Kombi", null, null, null),
      BW("Volkswagen", "Polo", "Polo Life SWE", "polo", "Bensin", 1545, 0, "Din Bil / Volkswagen Backa", "Hisings Backa", "vastra-gotalands-lan/volkswagen-polo-life-swe-edition-1-0-tsi-115-hk-dsg-privatleasing-lager-2027-halvkombi-417927", "10 okt", 0, "Halvkombi/sedan", null, null, null),
      BW("Volkswagen", "Polo", "Polo Life 1,0", "polo", "Bensin", 1695, 0, "Din Bil / Volkswagen Backa", "Hisings Backa", "vastra-gotalands-lan/volkswagen-polo-life-1-0-tsi-115-hk-dsg-privatleasing-lagerrensning-2027-halvkombi-417759", "10 okt", 0, "Halvkombi/sedan", null, null, {"v": "t"}),
      BW("Volkswagen", "Polo", "Polo Life 1,0", "polo", "Bensin", 1995, 0, "Din Bil / Volkswagen Backa", "Hisings Backa", "vastra-gotalands-lan/volkswagen-polo-life-1-0-tsi-115-hk-dsg-privatleasing-lagererbjudande-2027-halvkombi-468877", "14 nov", 0, "Halvkombi/sedan", null, null, null),
      BW("Volkswagen", "Polo", "Polo TSI 115hk", "polo", "Bensin", 2395, 0, "Atteviks Bil AB - Jönköping", "Jönköping", "jonkopings-lan/volkswagen-polo-tsi-115hk-dsg-privatleasing-2027-halvkombi-338467", "17 aug", 0, "Halvkombi/sedan", null, null, null),
      BW("Volkswagen", "Polo", "Polo", "polo", "Bensin", 2499, 1000, "Bilia Nyköping Volkswagen", "Nyköping", "sodermanlands-lan/volkswagen-polo-bilia-kampanj-privatleasing-2027-halvkombi-424463", "12 okt", 0, "Halvkombi/sedan", null, {"m": {"1500": 192, "2000": 377}, "o": null}, null),
      BW("Volkswagen", "Polo", "Polo OMGÅENDE LEVERANS", "polo", "Bensin", 2499, 1000, "Bilia Haninge Volkswagen", "Handen", "stockholms-lan/volkswagen-polo-omgaende-leverans-kampanj-privatleasing-2027-halvkombi-409515", "7 okt", 0, "Halvkombi/sedan", null, {"m": {"1500": 192, "2000": 377}, "o": null}, null),
      BW("Volkswagen", "Polo", "Polo SUPERDEAL* SWE", "polo", "Bensin", 2695, 1000, "Aftén Bil VW Nybil Arlandastad", "Arlandastad", "stockholms-lan/volkswagen-polo-superdeal-swe-edition-privatleasing-fr-2-395-kr-man-2027-halvkombi-360909", "2 sep", 0, "Halvkombi/sedan", null, {"m": {"1500": 191, "2000": 373}, "o": null}, null),
      BW("Volkswagen", "T-Cross", "T-Cross SUPER", null, "Bensin", 2823, 1000, "Aftén Bil VW Nybil Åkersberga", "Åkersberga", "stockholms-lan/volkswagen-t-cross-super-privatleasing-erbjudande-2823kr-man-2026-halvkombi-246658", "26 jun", 0, "Halvkombi/sedan", null, {"m": {"1500": 172, "2000": 344}, "o": null}, null),
      BW("Volkswagen", "T-Cross", "T-Cross 1.0 TSI", null, "Bensin", 3295, 1000, "Din Bil / Volkswagen Gävle", "Gävle", "gavleborgs-lan/volkswagen-t-cross-1-0-tsi-95hk-superkampanj-privatleasing-2026-halvkombi-366964", "7 sep", 0, "Halvkombi/sedan", null, null, null),
      BW("Volkswagen", "T-Roc", "T-Roc NYA", "troc", "Bensin", 2395, 1000, "Din Bil / Volkswagen Backa", "Hisings Backa", "vastra-gotalands-lan/volkswagen-t-roc-nya-privatleasing-omgaende-leverans-2027-suv-417795", "10 okt", 10000, "SUV", null, null, {"v": "t"}),
      BW("Volkswagen", "T-Roc", "T-Roc NYA", "troc", "Bensin", 2695, 1000, "Din Bil / Volkswagen Backa", "Hisings Backa", "vastra-gotalands-lan/volkswagen-t-roc-nya-privatleasing-lagerrensning-omgaende-lev-2026-suv-417793", "10 okt", 0, "SUV", null, null, {"v": "t"}),
      BW("Volkswagen", "T-Roc", "T-Roc", "troc", "Bensin", 2695, 1000, "Bilia Haninge Volkswagen", "Handen", "stockholms-lan/volkswagen-t-roc-kampanj-privatleasing-2027-suv-409506", "7 okt", 0, "SUV", null, {"m": {"1500": 232, "2000": 455}, "o": null}, null),
      BW("Volkswagen", "T-Roc", "T-Roc NYA eTSi", "troc", "Bensin", 2749, 1000, "Aftén Bil VW Nybil Åkersberga", "Åkersberga", "stockholms-lan/volkswagen-t-roc-nya-etsi-privatleasing-fr-2749kr-erbjudande-2027-suv-476437", "20 nov", 0, "SUV", null, {"m": {"1500": 231, "2000": 453}, "o": null}, null),
      BW("Volkswagen", "T-Roc", "T-Roc", "troc", "Bensin", 2895, 1000, "Bilia Haninge Volkswagen", "Handen", "stockholms-lan/volkswagen-t-roc-kampanj-privatleasing-2027-suv-409507", "7 okt", 0, "SUV", null, {"m": {"1500": 232, "2000": 455}, "o": null}, null),
      BW("Volkswagen", "T-Roc", "T-Roc NYA eTSi", "troc", "Bensin", 3095, 1000, "Aftén Bil VW Nybil Åkersberga", "Åkersberga", "stockholms-lan/volkswagen-t-roc-nya-etsi-privatleasing-fr-3095kr-erbjudande-2027-suv-425719", "13 okt", 0, "SUV", null, {"m": {"1500": 231, "2000": 453}, "o": null}, null),
      BW("Volkswagen", "T-Roc", "T-Roc", "troc", "Bensin", 3100, 0, "Toveks Bil i Skee", "Skee", "vastra-gotalands-lan/volkswagen-t-roc-privatleasing-fran-3100-kr-man-inkl-service-life-e-2027-suv-474626", "19 nov", 0, "SUV", null, null, null),
      BW("Volkswagen", "T-Roc", "T-Roc NYA eTSI", "troc", "Bensin", 3295, 1000, "Börjessons Karlskrona", "Karlskrona", "blekinge-lan/volkswagen-t-roc-nya-etsi-150hk-dsg-privatleasing-2026-suv-421420", "10 okt", 0, "SUV", [495, 0], {"m": null, "o": 11}, null),
      BW("Volkswagen", "T-Roc", "T-Roc", "troc", "Bensin", 3495, 0, "Toveks Bil i Skee", "Skee", "vastra-gotalands-lan/volkswagen-t-roc-privatleasing-3495kr-man-inkl-serviceavtal-2027-suv-502504", "14 dec", 0, "SUV", null, null, {"v": "t"}),
      BW("Volkswagen", "Taigo", "Taigo", "taigo", "Bensin", 2695, 1000, "Bilia Nyköping Volkswagen", "Nyköping", "sodermanlands-lan/volkswagen-taigo-bilia-kampanj-privatleasing-2027-suv-424459", "12 okt", 0, "SUV", null, {"m": {"1500": 192, "2000": 377}, "o": null}, null),
      BW("Volkswagen", "Taigo", "Taigo", "taigo", "Bensin", 2695, 1000, "Bilia Haninge Volkswagen", "Handen", "stockholms-lan/volkswagen-taigo-kampanj-privatleasing-2027-suv-409514", "7 okt", 0, "SUV", null, {"m": {"1500": 192, "2000": 377}, "o": null}, null),
      BW("Volkswagen", "Taigo", "Taigo R-line Edition", "taigo", "Bensin", 2995, 1000, "Din Bil / Volkswagen Backa", "Hisings Backa", "vastra-gotalands-lan/volkswagen-taigo-r-line-edition-privatleasing-0kr-kontant-2026-suv-417801", "10 okt", 0, "SUV", null, null, {"v": "t"}),
      BW("Volkswagen", "Taigo", "Taigo R-Line Edition", "taigo", "Bensin", 2995, 1000, "Din Bil / Volkswagen Hammarby", "Stockholm", "stockholms-lan/volkswagen-taigo-r-line-edition-1-0tsi-116hk-dsg-privatleasing-kampanj-2027-suv-416672", "10 okt", 0, "SUV", null, null, null),
      BW("Volkswagen", "Taigo", "Taigo R-Line Black", "taigo", "Bensin", 3195, 1000, "Din Bil / Volkswagen Backa", "Hisings Backa", "vastra-gotalands-lan/volkswagen-taigo-r-line-black-edition-116-hk-7-vxl-dsg-privatleasing-2026-suv-418054", "10 okt", 0, "SUV", null, null, {"v": "t"}),
      BW("Volkswagen", "Taigo", "Taigo R-Line Edition", "taigo", "Bensin", 3295, 1000, "Din Bil / Volkswagen Sisjön", "Askim", "vastra-gotalands-lan/volkswagen-taigo-r-line-edition-116-hk-dsg-privatleasing-2027-suv-429574", "15 okt", 0, "SUV", null, null, null),
      BW("Volkswagen", "Tayron", "Tayron 1.5 TSI", "tayron", "Bensin", 2895, 1000, "Aftén Bil VW Nybil Åkersberga", "Åkersberga", "stockholms-lan/volkswagen-tayron-1-5-tsi-edition-privatleasing-fr-2-895kr-man-passa-pa-2027-suv-467605", "13 nov", 0, "SUV", null, {"m": {"1500": 388, "2000": 526}, "o": null}, null),
      BW("Volkswagen", "Tayron", "Tayron eTSI 150H", "tayron", "Bensin", 2995, 1000, "Din Bil / Volkswagen Backa", "Hisings Backa", "vastra-gotalands-lan/volkswagen-tayron-etsi-150h-7-sits-dsg-privatleasing-lagererbjudan-2027-suv-468876", "14 nov", 0, "SUV", null, null, {"t": "2026-12-31"}),
      BW("Volkswagen", "Tayron", "Tayron", "tayron", "Bensin", 3250, 1000, "Aftén Bil VW Nybil Arlandastad", "Arlandastad", "stockholms-lan/volkswagen-tayron-privatleasing-fr-3-250-kr-man-vinterkampanj-2027-suv-428096", "14 okt", 0, "SUV", null, {"m": {"1500": 388, "2000": 526}, "o": null}, null),
      BW("Volkswagen", "Tayron", "Tayron 1.5 TSI", "tayron", "Bensin", 3295, 1000, "Aftén Bil VW Nybil Åkersberga", "Åkersberga", "stockholms-lan/volkswagen-tayron-1-5-tsi-edition-privatleasing-fr-3-295kr-man-passa-pa-2027-suv-476436", "20 nov", 0, "SUV", null, {"m": {"1500": 388, "2000": 526}, "o": null}, null),
      BW("Volkswagen", "Tayron", "Tayron eTSI 150H", "tayron", "Bensin", 3295, 1000, "Din Bil / Volkswagen Backa", "Hisings Backa", "vastra-gotalands-lan/volkswagen-tayron-etsi-150h-7-sits-dsg-privatleasing-lagererbjudan-2027-suv-468878", "14 nov", 0, "SUV", null, null, {"t": "2026-12-31"}),
      BW("Volkswagen", "Tayron", "Tayron OMGÅENDE LEVERANS", "tayron", "Bensin", 3495, 1000, "Bilia Haninge Volkswagen", "Handen", "stockholms-lan/volkswagen-tayron-omgaende-leverans-kampanj-privatleasing-2027-suv-444978", "27 okt", 0, "SUV", null, {"m": {"1500": 263, "2000": 516}, "o": null}, null),
      BW("Volkswagen", "Tayron", "Tayron", "tayron", "Bensin", 3495, 1000, "Bilia Nyköping Volkswagen", "Nyköping", "sodermanlands-lan/volkswagen-tayron-bilia-kampanj-privatleasing-2027-suv-424472", "12 okt", 0, "SUV", null, {"m": {"1500": 263, "2000": 516}, "o": null}, null),
      BW("Volkswagen", "Tayron", "Tayron 1.5 TSI", "tayron", "Bensin", 3495, 1000, "Aftén Bil VW Nybil Åkersberga", "Åkersberga", "stockholms-lan/volkswagen-tayron-1-5-tsi-edition-privatleasing-fr-3-195kr-man-2027-suv-402412", "1 okt", 0, "SUV", null, {"m": {"1500": 388, "2000": 526}, "o": null}, null),
      BW("Volkswagen", "Tayron", "Tayron", "tayron", "Bensin", 3495, 1000, "Aftén Bil VW Nybil Arlandastad", "Arlandastad", "stockholms-lan/volkswagen-tayron-privatleasing-fr-3-495-kr-man-hostkampanj-2026-suv-347478", "23 aug", 0, "SUV", null, {"m": {"1500": 388, "2000": 526}, "o": null}, null),
      BW("Volkswagen", "Tayron", "Tayron eTSI 150Hk", "tayron", "Bensin", 3795, 1000, "Din Bil / Volkswagen Backa", "Hisings Backa", "vastra-gotalands-lan/volkswagen-tayron-etsi-150hk-7-sits-dsg-privatleasing-2027-suv-418062", "10 okt", 0, "SUV", null, null, null),
      BW("Volkswagen", "Tayron", "Tayron eTSI 150H", "tayron", "Bensin", 3795, 1000, "Din Bil / Volkswagen Backa", "Hisings Backa", "vastra-gotalands-lan/volkswagen-tayron-etsi-150h-7-sits-dsg-privatleasing-0-kr-kontantinsats-2026-suv-417968", "10 okt", 0, "SUV", null, null, {"t": "2026-12-31"}),
      BW("Volkswagen", "Tayron", "Tayron 150HK eTSI", "tayron", "Bensin", 3795, 1000, "Din Bil / Volkswagen Gävle", "Gävle", "gavleborgs-lan/volkswagen-tayron-150hk-etsi-dsg-7-sits-privatleasing-2026-suv-366950", "7 sep", 4395, "SUV", null, null, null),
      BW("Volkswagen", "Tayron", "Tayron Life eTSI", "tayron", "Bensin", 3995, 1000, "AB Norrbil", "Norrtälje", "stockholms-lan/volkswagen-tayron-life-etsi-150-dsg-7-sits-privatleasing-fr-3995kr-man-2027-suv-435314", "20 okt", 0, "SUV", null, null, null),
      BW("Volkswagen", "Tayron", "Tayron eHybrid R-Line", "tayron", "Laddhybrid", 4095, 1000, "Aftén Bil VW Nybil Åkersberga", "Åkersberga", "stockholms-lan/volkswagen-tayron-ehybrid-r-line-swe-edt-privatleasing-deal-4095kr-2027-suv-480445", "24 nov", 0, "SUV", null, {"m": {"1500": 573, "2000": 786}, "o": null}, null),
      BW("Volkswagen", "Tayron", "Tayron R-Line SWE", "tayron", "Hybrid", 4454, 1000, "Din Bil / Volkswagen Backa", "Hisings Backa", "vastra-gotalands-lan/volkswagen-tayron-r-line-swe-edition-privatleasing-0kr-kontantinsats-2027-suv-417839", "10 okt", 0, "SUV", null, null, {"a": "f"}),
      BW("Volkswagen", "Tayron", "Tayron R-line SWE", "tayron", "Hybrid", 4595, 1000, "Bilia Haninge Volkswagen", "Handen", "stockholms-lan/volkswagen-tayron-r-line-swe-edition-kampanj-privatleasing-2027-suv-444979", "27 okt", 0, "SUV", null, {"m": {"1500": 396, "2000": 775}, "o": null}, null),
      BW("Volkswagen", "Tayron", "Tayron R-line SWE", "tayron", "Hybrid", 4595, 0, "Bilia Nyköping Volkswagen", "Nyköping", "sodermanlands-lan/volkswagen-tayron-r-line-swe-edition-bilia-kampanj-privatleasing-2027-suv-424470", "12 okt", 0, "SUV", null, null, null),
      BW("Volkswagen", "Tayron", "Tayron R-line SWE", "tayron", "Laddhybrid", 4595, 1000, "Bilia Haninge Volkswagen", "Handen", "stockholms-lan/volkswagen-tayron-r-line-swe-edition-kampanj-privatleasing-2027-suv-409495", "7 okt", 0, "SUV", null, {"m": {"1500": 396, "2000": 775}, "o": null}, null),
      BW("Volkswagen", "Tayron", "Tayron eHybrid R-Line", "tayron", "Laddhybrid", 4695, 1000, "Aftén Bil VW Nybil Åkersberga", "Åkersberga", "stockholms-lan/volkswagen-tayron-ehybrid-r-line-swe-edt-privatleasing-host-deal-4695kr-2027-suv-472195", "17 nov", 0, "SUV", null, {"m": {"1500": 573, "2000": 786}, "o": null}, null),
      BW("Volkswagen", "Tayron", "Tayron eHybrid R-Line", "tayron", "El", 4695, 1000, "Aftén Bil VW Nybil Åkersberga", "Åkersberga", "stockholms-lan/volkswagen-tayron-ehybrid-r-line-swe-edt-privatleasing-host-deal-4695kr-2027-suv-455457", "4 nov", 0, "SUV", null, {"m": {"1500": 573, "2000": 786}, "o": null}, null),
      BW("Volkswagen", "Tayron", "Tayron R-Line SWE", "tayron", "Hybrid", 4695, 1000, "Din Bil / Volkswagen Backa", "Hisings Backa", "vastra-gotalands-lan/volkswagen-tayron-r-line-swe-privatleasing-0kr-forsta-forhojd-avgift-2027-suv-417847", "10 okt", 0, "SUV", null, null, {"a": "f"}),
      BW("Volkswagen", "Tayron", "Tayron R-Line SWE", "tayron", "Hybrid", 5295, 1000, "Din Bil / Volkswagen Backa", "Hisings Backa", "vastra-gotalands-lan/volkswagen-tayron-r-line-swe-edition-privatleasing-2026-suv-417965", "10 okt", 0, "SUV", null, null, {"a": "f"}),
      BW("Volkswagen", "Tiguan", "Tiguan Life eTSI", "tiguan", "Bensin", 2395, 0, "Toveks Bil Varberg", "Åskloster", "hallands-lan/volkswagen-tiguan-life-etsi-150-hk-privatleasing-kampanj-fran-2395-kr-man-2027-suv-472504", "17 nov", 0, "SUV", null, null, {"t": "2026-12-31"}),
      BW("Volkswagen", "Tiguan", "Tiguan", "tiguan", "Bensin", 2545, 1000, "Din Bil / Volkswagen Backa", "Hisings Backa", "vastra-gotalands-lan/volkswagen-tiguan-superkampanj-privatleasing-lagererbjudande-2027-suv-487134", "30 nov", 0, "SUV", null, {"m": {"1500": 350, "2000": 665}, "o": null}, null),
      BW("Volkswagen", "Tiguan", "Tiguan", "tiguan", "Bensin", 2795, 1000, "Aftén Bil VW Nybil Åkersberga", "Åkersberga", "stockholms-lan/volkswagen-tiguan-privatleasing-aften-bil-kampanj-2795kr-man-lagerbil-2027-suv-470424", "16 nov", 0, "SUV", null, {"m": {"1500": 354, "2000": 486}, "o": null}, null),
      BW("Volkswagen", "Tiguan", "Tiguan", "tiguan", "Bensin", 2895, 0, "Toveks Bil Varberg", "Åskloster", "hallands-lan/volkswagen-tiguan-privatleasing-fran-endast-2895-2027-suv-480932", "24 nov", 0, "SUV", null, null, null),
      BW("Volkswagen", "Tiguan", "Tiguan", "tiguan", "Bensin", 2695, 1000, "Din Bil / Volkswagen Backa", "Hisings Backa", "vastra-gotalands-lan/volkswagen-tiguan-superkampanj-privatleasing-lagererbjudande-2027-suv-417798", "10 okt", 10000, "SUV", null, {"m": {"1500": 244, "2000": 478}, "o": null}, null),
      BW("Volkswagen", "Tiguan", "Tiguan", "tiguan", "Bensin", 2995, 1000, "Din Bil / Volkswagen Backa", "Hisings Backa", "vastra-gotalands-lan/volkswagen-tiguan-superkampanj-privatleasing-lagererbjudande-2027-suv-468879", "14 nov", 0, "SUV", null, {"m": {"1500": 350, "2000": 665}, "o": null}, null),
      BW("Volkswagen", "Tiguan", "Tiguan eTSI 150hk", "tiguan", "Bensin", 2995, 1000, "Din Bil / Volkswagen Backa", "Hisings Backa", "vastra-gotalands-lan/volkswagen-tiguan-etsi-150hk-privatleasing-0kr-kontantinsats-2027-suv-417830", "10 okt", 0, "SUV", null, null, {"v": "t"}),
      BW("Volkswagen", "Tiguan", "Tiguan", "tiguan", "Bensin", 2995, 1000, "Bilia Nyköping Volkswagen", "Nyköping", "sodermanlands-lan/volkswagen-tiguan-kampanj-privatleasing-2027-suv-413892", "9 okt", 0, "SUV", null, {"m": {"1500": 350, "2000": 665}, "o": null}, null),
      BW("Volkswagen", "Tiguan", "Tiguan Life Edition", "tiguan", "Bensin", 3195, 1000, "Bilab Kungälv", "Kungälv", "vastra-gotalands-lan/volkswagen-tiguan-life-edition-1-5-etsi-160hk-dsg-privatleasing-2027-suv-500267", "11 dec", 0, "SUV", null, null, null),
      BW("Volkswagen", "Tiguan", "Tiguan eTSI 150hk", "tiguan", "Bensin", 3195, 0, "Din Bil / Volkswagen Backa", "Hisings Backa", "vastra-gotalands-lan/volkswagen-tiguan-etsi-150hk-privatleasing-2027-suv-417829", "10 okt", 0, "SUV", null, null, {"v": "t"}),
      BW("Volkswagen", "Tiguan", "Tiguan", "tiguan", "Bensin", 3195, 1000, "Bilia Nyköping Volkswagen", "Nyköping", "sodermanlands-lan/volkswagen-tiguan-kampanj-privatleasing-2027-suv-413893", "9 okt", 0, "SUV", null, {"m": {"1500": 350, "2000": 665}, "o": null}, null),
      BW("Volkswagen", "Tiguan", "Tiguan", "tiguan", "Bensin", 3350, 1000, "Aftén Bil VW Nybil Arlandastad", "Arlandastad", "stockholms-lan/volkswagen-tiguan-privatleasing-fr-2-895-kr-man-superdeal-2026-suv-390411", "22 sep", 0, "SUV", null, {"m": {"1500": 354, "2000": 486}, "o": null}, null),
      BW("Volkswagen", "Tiguan", "Tiguan T.O.M 31", "tiguan", "Bensin", 3350, 1000, "Aftén Bil VW Nybil Arlandastad", "Arlandastad", "stockholms-lan/volkswagen-tiguan-t-o-m-31-12-privatleasing-fr-2-895-kr-man-2027-suv-316719", "4 aug", 0, "SUV", null, {"m": {"1500": 354, "2000": 486}, "o": null}, null),
      BW("Volkswagen", "Tiguan", "Tiguan eTSI 150hk", "tiguan", "Bensin", 3495, 0, "Din Bil / Volkswagen Backa", "Hisings Backa", "vastra-gotalands-lan/volkswagen-tiguan-etsi-150hk-privatleasing-2027-suv-417767", "10 okt", 0, "SUV", null, null, {"v": "t"}),
      BW("Volkswagen", "Tiguan", "Tiguan Life Edition", "tiguan", "Bensin", 3495, 1000, "Atteviks Bil AB - Jönköping", "Jönköping", "jonkopings-lan/volkswagen-tiguan-life-edition-etsi-150hk-aut-privatleasing-fran-3-495kr-2027-suv-413970", "9 okt", 0, "SUV", null, null, null),
      BW("Volkswagen", "Tiguan", "Tiguan Edition eTSI", "tiguan", "Bensin", 3495, 1000, "Din Bil / Volkswagen Gävle", "Gävle", "gavleborgs-lan/volkswagen-tiguan-edition-etsi-150hk-din-bil-edition-privatleasing-2026-suv-366960", "7 sep", 0, "SUV", null, null, null),
      BW("Volkswagen", "Tiguan", "Tiguan", "tiguan", "Bensin", 3495, 1000, "Aftén Bil VW Nybil Åkersberga", "Åkersberga", "stockholms-lan/volkswagen-tiguan-privatleasing-3495kr-man-erbjudande-drag-varmare-2027-suv-246679", "26 jun", 0, "SUV", null, {"m": {"1500": 236, "2000": 472}, "o": null}, null),
      BW("Volkswagen", "Tiguan", "Tiguan R-Line SWE", "tiguan", "Laddhybrid", 4081, 0, "Din Bil / Volkswagen Kista", "Kista", "stockholms-lan/volkswagen-tiguan-r-line-swe-edition-ehybrid-privatleasing-kampanj-2027-suv-479977", "24 nov", 4081, "SUV", null, null, null),
      BW("Volkswagen", "Tiguan", "Tiguan R-Line SWE", "tiguan", "Laddhybrid", 4295, 1000, "Bilab Kungälv", "Kungälv", "vastra-gotalands-lan/volkswagen-tiguan-r-line-swe-edition-1-5-ehybrid-272hk-dsg-privatleasing-2027-suv-500269", "11 dec", 0, "SUV", [695, 0], {"m": null, "o": 11}, null),
      BW("Volkswagen", "Tiguan", "Tiguan R-line SWE", "tiguan", "Hybrid", 4295, 1000, "Bilia Nyköping Volkswagen", "Nyköping", "sodermanlands-lan/volkswagen-tiguan-r-line-swe-edition-bilia-kampanj-privatleasing-2027-suv-413884", "9 okt", 0, "SUV", null, {"m": {"1500": 560, "2000": 950}, "o": null}, null),
      BW("Volkswagen", "Tiguan", "Tiguan R-line SWE", "tiguan", "Hybrid", 4295, 1000, "Bilia Haninge Volkswagen", "Handen", "stockholms-lan/volkswagen-tiguan-r-line-swe-edition-kampanj-privatleasing-2027-suv-409500", "7 okt", 0, "SUV", null, {"m": {"1500": 247, "2000": 481}, "o": null}, null),
      BW("Volkswagen", "Tiguan", "Tiguan R-LINE eHYBRID", "tiguan", "Laddhybrid", 4495, 0, "Din Bil / Volkswagen Backa", "Hisings Backa", "vastra-gotalands-lan/volkswagen-tiguan-r-line-ehybrid-272-hk-privatleasing-2027-suv-418081", "10 okt", 0, "SUV", null, null, {"v": "t"}),
      BW("Volkswagen", "Tiguan", "Tiguan R-Line", "tiguan", "Hybrid", 4495, 1000, "Din Bil / Volkswagen Backa", "Hisings Backa", "vastra-gotalands-lan/volkswagen-tiguan-r-line-privatleasing-0kr-kontant-2026-suv-417833", "10 okt", 0, "SUV", null, null, {"v": "t"}),
      BW("Volkswagen", "Tiguan", "Tiguan R-LINE SWE", "tiguan", "Hybrid", 4495, 1000, "Din Bil / Volkswagen Backa", "Hisings Backa", "vastra-gotalands-lan/volkswagen-tiguan-r-line-swe-ehybrid-272-hk-privatleasing-0kr-kontant-2026-suv-417838", "10 okt", 0, "SUV", null, null, {"v": "t"}),
      BW("Volkswagen", "Tiguan", "Tiguan R-Line eHybrid", "tiguan", "Laddhybrid", 4695, 1000, "Atteviks Bil AB - Jönköping", "Jönköping", "jonkopings-lan/volkswagen-tiguan-r-line-ehybrid-swe-edition-privatleasing-ink-dragkrok-2027-suv-504738", "15 dec", 0, "SUV", null, null, null),
      BW("Volkswagen", "Tiguan", "Tiguan", "tiguan", "Hybrid", 4995, 1000, "Toveks Bil i Skee", "Skee", "vastra-gotalands-lan/volkswagen-tiguan-privatleasing-4995kr-man-ehybrid-swe-edition-2027-suv-437399", "21 okt", 0, "SUV", null, null, null),
      BW("Volvo", "EC40", "EC40 P5 RWD", "ec40", "El", 5590, 0, "Volvo Car Vallentuna", "Vallentuna", "stockholms-lan/volvo-ec40-p5-rwd-l-range-plus-se-privatleasing-2027-crossover-465813", "12 nov", 0, "SUV", null, null, null),
      BW("Volvo", "EC40", "EC40 P5 RWD", "ec40", "El", 5598, 0, "Volvo Car Kungsängen", "Kungsängen", "stockholms-lan/volvo-ec40-p5-rwd-long-range-plus-se-privatleasing-5598-man-2027-crossover-465506", "12 nov", 0, "SUV", null, null, null),
      BW("Volvo", "EC40", "EC40 NYA EX40", "ec40", "El", 5695, 1000, "Bilia Segeltorp - Volvo", "Segeltorp", "stockholms-lan/volvo-ec40-nya-ex40-p5-long-range-plus-se-privatleasing-2027-crossover-505176", "16 dec", 0, "SUV", null, null, null),
      BW("Volvo", "EX30", "EX30 P5 RWD", "ex30", "El", 3790, 1000, "Volvo Car Kista", "Sollentuna", "stockholms-lan/volvo-ex30-p5-rwd-plus-privatleasing-3790-kr-man-2027-suv-485040", "27 nov", 0, "SUV", null, {"m": {"1500": 400, "2000": 800}, "o": null}, {"v": "t", "vp": 600}),
      BW("Volvo", "EX30", "EX30", "ex30", "El", 3790, 0, "Volvo Car Enköping", "Enköping", "uppsala-lan/volvo-ex30-privatleasing-3790-man-2027-suv-449896", "30 okt", 0, "SUV", null, null, null),
      BW("Volvo", "EX30", "EX30 P5 RWD", "ex30", "El", 3790, 1000, "Volvo Car Hammarby Sjöstad", "Stockholm", "stockholms-lan/volvo-ex30-p5-rwd-plus-privatleasing-3790kr-man-2027-suv-446353", "28 okt", 0, "SUV", null, null, null),
      BW("Volvo", "EX30", "EX30 P5 Long Range", "ex30", "El", 3890, 0, "Volvo Car Enköping", "Enköping", "uppsala-lan/volvo-ex30-p5-long-range-privatleasing-3890-man-2027-suv-489197", "2 dec", 0, "SUV", null, null, null),
      BW("Volvo", "EX30", "EX30 P5 RWD", "ex30", "El", 3890, 0, "Volvo Car Enköping", "Enköping", "uppsala-lan/volvo-ex30-p5-rwd-long-range-plus-privatleasing-3890kr-man-2027-suv-484210", "27 nov", 0, "SUV", null, null, null),
      BW("Volvo", "EX30", "EX30 P5 LONG RANGE", "ex30", "El", 3890, 1000, "Volvo Car Kungsängen", "Kungsängen", "stockholms-lan/volvo-ex30-p5-long-range-plus-privatleasing-fr-3890kr-man-2027-suv-455543", "4 nov", 0, "SUV", null, {"m": {"1500": 380, "2000": 839}, "o": null}, {"v": "t", "vp": 595}),
      BW("Volvo", "EX30", "EX30", "ex30", "El", 3890, 0, "Volvo Car Enköping", "Enköping", "uppsala-lan/volvo-ex30-privatleasing-3890-man-2027-suv-449897", "30 okt", 0, "SUV", null, null, null),
      BW("Volvo", "EX30", "EX30 P5 RWD", "ex30", "El", 3890, 1000, "Volvo Car Hammarby Sjöstad", "Stockholm", "stockholms-lan/volvo-ex30-p5-rwd-long-range-plus-privatleasing-3890kr-man-2027-suv-446355", "28 okt", 0, "SUV", null, null, null),
      BW("Volvo", "EX30", "EX30 P5 Long Range", "ex30", "El", 3890, 1000, "Volvo Car Kista", "Sollentuna", "stockholms-lan/volvo-ex30-p5-long-range-plus-privatleasing-3890kr-man-2027-suv-398882", "29 sep", 0, "SUV", null, null, null),
      BW("Volvo", "EX30", "EX30 LR Plus", "ex30", "El", 3890, 1000, "Volvo Car Kista", "Sollentuna", "stockholms-lan/volvo-ex30-lr-plus-privatleasing-3-890kr-man-2027-suv-350583", "25 aug", 0, "SUV", null, null, null),
      BW("Volvo", "EX30", "EX30 Long Range Plus", "ex30", "El", 3890, 1000, "Volvo Car Vallentuna", "Vallentuna", "stockholms-lan/volvo-ex30-long-range-plus-privatleasing-2027-suv-330082", "13 aug", 0, "SUV", null, {"m": {"1500": 380, "2000": 839}, "o": null}, {"v": "t", "vp": 595}),
      BW("Volvo", "EX30", "EX30 P5 Plus", "ex30", "El", 3895, 1000, "Bilia Västerås - Volvo", "Västerås", "vastmanlands-lan/volvo-ex30-p5-plus-privatleasing-fr-3895-man-2027-suv-421033", "10 okt", 0, "SUV", null, null, {"a": "r"}),
      BW("Volvo", "EX30", "EX30 Long Range Plus", "ex30", "El", 3990, 1000, "Volvo Car Hammarby Sjöstad", "Stockholm", "stockholms-lan/volvo-ex30-long-range-plus-cross-country-privatleasing-3990kr-man-2027-suv-446354", "28 okt", 0, "SUV", null, null, null),
      BW("Volvo", "EX30", "EX30 P5 Long Range", "ex30", "El", 3995, 1000, "Bilia Västerås - Volvo", "Västerås", "vastmanlands-lan/volvo-ex30-p5-long-range-plus-privatleasing-fr-3995-man-2027-suv-421028", "10 okt", 0, "SUV", null, null, {"a": "r"}),
      BW("Volvo", "EX30", "EX30 P5 Long Range", "ex30", "El", 3995, 0, "Bilia Nacka - Volvo", "Nacka", "stockholms-lan/volvo-ex30-p5-long-range-plus-privatleasing-2027-suv-333379", "13 aug", 0, "SUV", null, null, {"v": "t"}),
      BW("Volvo", "EX30", "EX30 P5 Long Range", "ex30", "El", 3995, 1000, "Bilia Södertälje - Volvo", "Södertälje", "stockholms-lan/volvo-ex30-p5-long-range-privatleasing-3995-kr-man-2027-suv-330017", "13 aug", 0, "SUV", null, {"m": {"1500": 300, "2000": 650}, "o": null}, {"r": 475}),
      BW("Volvo", "EX30", "EX30 P5 Plus", "ex30", "El", 4095, 1000, "Bilia Kungälv - Volvo", "Kungälv", "vastra-gotalands-lan/volvo-ex30-p5-plus-privatleasing-fr-4095-man-2027-suv-420559", "10 okt", 0, "SUV", null, null, null),
      BW("Volvo", "EX30", "EX30 P5 Long Range", "ex30", "El", 4099, 0, "Volvo Car Enköping", "Enköping", "uppsala-lan/volvo-ex30-p5-long-range-privatleasing-4099-man-2027-suv-489196", "2 dec", 0, "SUV", null, null, null),
      BW("Volvo", "EX30", "EX30 P5 Long Range", "ex30", "El", 4195, 1000, "Bilia Kungälv - Volvo", "Kungälv", "vastra-gotalands-lan/volvo-ex30-p5-long-range-plus-privatleasing-fr-4195-man-2027-suv-420605", "10 okt", 0, "SUV", null, null, null),
      BW("Volvo", "EX30", "EX30 EXT. Range", "ex30", "El", 4195, 1000, "Bilia Jägersro - Volvo", "Malmö", "skane-lan/volvo-ex30-ext-range-plus-privatleasing-2026-suv-418604", "10 okt", 0, "SUV", null, null, {"a": "r"}),
      BW("Volvo", "EX30", "EX30 Single Motor", "ex30", "El", 4290, 1000, "Volvo Car Upplands Väsby", "Upplands Väsby", "stockholms-lan/volvo-ex30-single-motor-ext-range-ultra-privatleasing-4290-kr-man-2026-suv-415818", "10 okt", 0, "SUV", null, null, null),
      BW("Volvo", "EX30", "EX30 P8 AWD", "ex30", "El", 4395, 0, "Bilia Nacka - Volvo", "Nacka", "stockholms-lan/volvo-ex30-p8-awd-plus-privatleasing-2027-suv-392906", "24 sep", 0, "SUV", null, null, {"v": "t"}),
      BW("Volvo", "EX30", "EX30 Ultra", "ex30", "El", 4590, 1000, "Volvo Car Vallentuna", "Vallentuna", "stockholms-lan/volvo-ex30-ultra-privatleasing-2027-suv-330155", "13 aug", 0, "SUV", null, {"m": {"1500": 380, "2000": 839}, "o": null}, {"v": "t", "vp": 595}),
      BW("Volvo", "EX30", "EX30 P5 Long Range", "ex30", "El", 4795, 0, "Bilia Nacka - Volvo", "Nacka", "stockholms-lan/volvo-ex30-p5-long-range-ultra-privatleasing-2027-suv-390485", "22 sep", 0, "SUV", null, null, {"v": "t"}),
      BW("Volvo", "EX30", "EX30 P5 Long Range", "ex30", "El", 4990, 1000, "Volvo Car Kista", "Sollentuna", "stockholms-lan/volvo-ex30-p5-long-range-ultra-privatleasing-4990-kr-man-2027-suv-481863", "25 nov", 0, "SUV", null, null, null),
      BW("Volvo", "EX30", "EX30 P5 Long Range", "ex30", "El", 4995, 1000, "Bilia Kungälv - Volvo", "Kungälv", "vastra-gotalands-lan/volvo-ex30-p5-long-range-ultra-privatleasing-fr-4995-man-2027-suv-420602", "10 okt", 0, "SUV", null, null, null),
      BW("Volvo", "EX30", "EX30 P8 AWD", "ex30", "El", 5190, 0, "Volvo Car Enköping", "Enköping", "uppsala-lan/volvo-ex30-p8-awd-ultra-privatleasing-5190-man-2027-suv-489198", "2 dec", 0, "SUV", null, null, null),
      BW("Volvo", "EX30", "EX30 P8 AWD", "ex30", "El", 5195, 0, "Bilia Nacka - Volvo", "Nacka", "stockholms-lan/volvo-ex30-p8-awd-ultra-privatleasing-2027-suv-394109", "24 sep", 0, "SUV", null, null, {"v": "t"}),
      BW("Volvo", "EX30 Cross Country", "EX30 Cross Country", "ex30cc", "El", 3990, 0, "Volvo Car Enköping", "Enköping", "uppsala-lan/volvo-ex30-cross-country-privatleasing-3990-man-2027-suv-449898", "30 okt", 0, "SUV", null, null, null),
      BW("Volvo", "EX30 Cross Country", "EX30 Cross Country", "ex30cc", "El", 4695, 0, "Bilia Nacka - Volvo", "Nacka", "stockholms-lan/volvo-ex30-cross-country-p8-awd-plus-privatleasing-2027-suv-333374", "13 aug", 0, "SUV", null, null, {"v": "t"}),
      BW("Volvo", "EX40", "EX40 P5 Long Range", "ex40", "El", 4990, 0, "Volvo Car Kungsängen", "Kungsängen", "stockholms-lan/volvo-ex40-p5-long-range-plus-se-privatleasing-4990kr-man-1500mil-2027-suv-502402", "14 dec", 0, "SUV", null, {"m": {"2000": 378}, "o": null}, {"v": "t", "vp": 695, "r": 572}),
      BW("Volvo", "EX40", "EX40 P5 LR", "ex40", "El", 4990, 0, "Volvo Car Enköping", "Enköping", "uppsala-lan/volvo-ex40-p5-lr-plus-se-privatleasing-4990-man-1500mil-2027-suv-484211", "27 nov", 0, "SUV", null, null, null),
      BW("Volvo", "EX40", "EX40 P5 RWD", "ex40", "El", 4990, 1000, "Volvo Car Vallentuna", "Vallentuna", "stockholms-lan/volvo-ex40-p5-rwd-long-range-plus-se-privatleasing-2027-suv-476101", "19 nov", 0, "SUV", null, null, null),
      BW("Volvo", "EX40", "EX40 P5 LR", "ex40", "El", 4990, 1000, "Volvo Car Hammarby Sjöstad", "Stockholm", "stockholms-lan/volvo-ex40-p5-lr-plus-se-privatleasing-4990kr-man-2027-suv-467607", "13 nov", 0, "SUV", null, null, null),
      BW("Volvo", "EX40", "EX40 NYA FACELIFT", "ex40", "El", 4990, 1500, "Volvo Car Kista", "Sollentuna", "stockholms-lan/volvo-ex40-nya-facelift-privatleasing-4-990-kr-man-1-500-mil-aret-2027-suv-466876", "12 nov", 0, "SUV", null, null, null),
      BW("Volvo", "EX40", "EX40 NYA P5", "ex40", "El", 4995, 1000, "Bilia Trelleborg - Volvo", "Trelleborg", "skane-lan/volvo-ex40-nya-p5-long-range-plus-se-privatleasing-2027-suv-473341", "18 nov", 0, "SUV", null, null, null),
      BW("Volvo", "EX40", "EX40 NYA P5", "ex40", "El", 4995, 1000, "Bilia Segeltorp - Volvo", "Segeltorp", "stockholms-lan/volvo-ex40-nya-p5-long-range-plus-se-privatleasing-2027-suv-473208", "18 nov", 0, "SUV", null, null, null),
      BW("Volvo", "EX40", "EX40 P5 RWD", "ex40", "El", 4995, 1000, "Bildeve AB, Helsingborg", "Helsingborg", "skane-lan/volvo-ex40-p5-rwd-l-range-plus-se-privatleasing-2027-suv-466094", "12 nov", 0, "SUV", null, null, null),
      BW("Volvo", "EX40", "EX40 P5 Long Range", "ex40", "El", 4995, 1000, "Bilia Västerås - Volvo", "Västerås", "vastmanlands-lan/volvo-ex40-p5-long-range-plus-se-privatleasing-fr-4995-man-2027-suv-421034", "10 okt", 0, "SUV", null, null, {"a": "r"}),
      BW("Volvo", "EX40", "EX40 SM Extended Range", "ex40", "El", 4995, 1000, "Bilia Eskilstuna - Volvo", "Eskilstuna", "sodermanlands-lan/volvo-ex40-sm-extended-range-plus-se-privatleasing-fr-4995-man-2026-suv-420395", "10 okt", 0, "SUV", null, null, {"a": "r"}),
      BW("Volvo", "EX40", "EX40 P5 Long Range", "ex40", "El", 4995, 0, "Bilia Nacka - Volvo", "Nacka", "stockholms-lan/volvo-ex40-p5-long-range-plus-se-privatleasing-2027-suv-333400", "13 aug", 0, "SUV", null, null, {"v": "t"}),
      BW("Volvo", "EX40", "EX40 Black Edition", "ex40", "El", 5190, 1000, "Volvo Car Hammarby Sjöstad", "Stockholm", "stockholms-lan/volvo-ex40-black-edition-privatleasing-5-190-kr-man-2027-suv-464437", "11 nov", 0, "SUV", null, null, null),
      BW("Volvo", "EX40", "EX40 Single M", "ex40", "El", 5195, 1000, "Bilia Haninge - Volvo", "Handen", "stockholms-lan/volvo-ex40-single-m-ext-plus-se-privatleasing-2027-suv-417057", "10 okt", 0, "SUV", null, null, null),
      BW("Volvo", "EX40", "EX40 P5 Long Range", "ex40", "El", 5295, 0, "Bilia Nacka - Volvo", "Nacka", "stockholms-lan/volvo-ex40-p5-long-range-ultra-se-privatleasing-2027-suv-394609", "25 sep", 0, "SUV", null, null, {"v": "t"}),
      BW("Volvo", "EX40", "EX40 NYA P8", "ex40", "El", 5395, 1000, "Bilia Segeltorp - Volvo", "Segeltorp", "stockholms-lan/volvo-ex40-nya-p8-awd-performance-plus-se-privatleasing-2027-suv-473207", "18 nov", 0, "SUV", null, null, null),
      BW("Volvo", "EX40", "EX40 P8 AWD", "ex40", "El", 5395, 0, "Bilia Nacka - Volvo", "Nacka", "stockholms-lan/volvo-ex40-p8-awd-performance-plus-se-privatleasing-2027-suv-394607", "25 sep", 0, "SUV", null, null, {"v": "t"}),
      BW("Volvo", "EX40", "EX40 P8 AWD", "ex40", "El", 5695, 0, "Bilia Nacka - Volvo", "Nacka", "stockholms-lan/volvo-ex40-p8-awd-performance-ultra-se-privatleasing-2027-suv-394608", "25 sep", 0, "SUV", null, null, {"v": "t"}),
      BW("Volvo", "EX60", "EX60 P10 AWD", "ex60", "El", 10462, 0, "Volvo Car Hammarby Sjöstad", "Stockholm", "stockholms-lan/volvo-ex60-p10-awd-plus-privatleasing-10462kr-man-2027-suv-437881", "21 okt", 0, "SUV", null, null, {"a": "f", "r": 660}),
      BW("Volvo", "EX60", "EX60 P12 AWD", "ex60", "El", 10495, 0, "Bilia Nacka - Volvo", "Nacka", "stockholms-lan/volvo-ex60-p12-awd-plus-privatleasing-2027-suv-333228", "13 aug", 0, "SUV", null, null, {"v": "t"}),
      BW("Volvo", "EX60", "EX60 P10 AWD", "ex60", "El", 12001, 0, "Volvo Car Hammarby Sjöstad", "Stockholm", "stockholms-lan/volvo-ex60-p10-awd-ultra-privatleasing-12001kr-man-2027-suv-437882", "21 okt", 0, "SUV", null, null, {"a": "f", "r": 648}),
      BW("Volvo", "EX60", "EX60 P12 AWD", "ex60", "El", 12395, 0, "Bilia Nacka - Volvo", "Nacka", "stockholms-lan/volvo-ex60-p12-awd-ultra-privatleasing-2027-suv-333184", "13 aug", 0, "SUV", null, null, {"v": "t"}),
      BW("Volvo", "XC60", "XC60 T6 Core", null, "Laddhybrid", 7997, 0, "Bilia Köping - Volvo", "Köping", "vastmanlands-lan/volvo-xc60-t6-core-nordic-edition-privatleasing-7997-kr-man-2027-suv-419048", "10 okt", 0, "SUV", null, null, null),
      BW("Volvo", "XC60", "XC60", null, "Bensin", 8990, 1000, "Volvo Car Hammarby Sjöstad", "Stockholm", "stockholms-lan/volvo-xc60-helgerbjudande-privatleasing-fran-8-990-kr-man-2026-suv-399272", "29 sep", 0, "SUV", null, null, {"v": "i"}),
      BW("Volvo", "XC90", "XC90", "xc90", "Hybrid", 9995, 1500, "Volvo Car Hammarby Sjöstad", "Stockholm", "stockholms-lan/volvo-xc90-privatleasing-9-995-ink-vinterhjul-plus-dragkrok-2026-suv-375347", "11 sep", 0, "SUV", null, null, {"v": "i"}),
      BW("Volvo", "XC90", "XC90", "xc90", "Laddhybrid", 9995, 1500, "Volvo Car Hammarby Sjöstad", "Stockholm", "stockholms-lan/volvo-xc90-privatleasing-9-995-ink-vinterhjul-plus-dragkrok-2026-suv-375348", "11 sep", 0, "SUV", null, null, {"v": "i"}),
      BW("Volvo", "XC90", "XC90", "xc90", "Laddhybrid", 10595, 1500, "Volvo Car Hammarby Sjöstad", "Stockholm", "stockholms-lan/volvo-xc90-privatleasing-10595-ink-vinterhjul-plus-dragkrok-2026-suv-375349", "11 sep", 0, "SUV", null, null, {"v": "i"}),
      BW("XPENG", "G6", "G6 RWD Standard Range", null, "El", 5995, 1000, "Olofsson Auto AB", "Norrköping", "ostergotlands-lan/xpeng-g6-rwd-standard-range-air-privatleasing-2026-suv-328608", "13 aug", 0, "SUV", null, null, null),
      BW("XPENG", "L03", "L03 Standard Range", null, "El", 4995, 1000, "Olofsson Auto AB", "Norrköping", "ostergotlands-lan/xpeng-l03-standard-range-privatleasing-2026-suv-360280", "2 sep", 0, "SUV", null, null, null),
      BW("XPENG", "L03", "L03 Long Rang", null, "El", 5795, 1000, "Olofsson Auto AB", "Norrköping", "ostergotlands-lan/xpeng-l03-long-rang-520-km-privatleasing-2026-suv-361458", "2 sep", 0, "SUV", null, null, {"r": 520}),
      BW("XPENG", "L03", "L03 AWD Performance", null, "El", 6595, 1000, "Olofsson Auto AB", "Norrköping", "ostergotlands-lan/xpeng-l03-awd-performance-privatleasing-2026-suv-361457", "2 sep", 0, "SUV", null, null, null),
      // --- BILWEB SLUT ---
      B("Volvo", "EX30 Single Motor Plus", "ex30", "El", 3795, 1000, 457000, { typ: "Märket", kalla: "Volvo Nationell Privatleasing (via Nybergs Bil)", url: "https://nybergsbil.se/kampanjer/volvo-ex30" }),
      B("Volvo", "EX30 Cross Country P5 Long Range Plus", "ex30cc", "El", 3990, 1000, 542000, { mer: {1500: 380, 2000: 839}, kalla: "Volvo Car Kungsängen", url: "https://bilweb.se/stockholms-lan/volvo-ex30-cross-country-plus-2027-suv-445689" }),
      B("Volvo", "EX40 Single Motor Extended Range Plus", "ex40", "El", 4790, 1000, 591000, { kalla: "Volvo Car Kista (Volvofinans)", url: "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/ex40/single-motor-extended-range-b87144ea45ec4d118984580faf6be5f1", not: "Modellår 2027. Lagerbil, begränsat antal. Försäkring tillkommer", utr: ["Serviceavtal", "Volvo Assistans (36 mån)", "Privatleasingskydd i 3 månader"] }),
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
      B("Audi", "Q6 e-tron Proline Edition", "q6", "El", 7995, 1000, 669900, { ...AUDI, url: "https://privatleasing.audi.se/tillval/q6_e-tron_proline_edition", cfg: "audi/q6_e-tron_proline_edition", mer: {1500: 590, 2000: 810} }),
      B("Cupra", "Formentor eTSI 150hk DSG", "formentor", "Bensin", 2995, 1000, 434900, { ...CUPRA, url: "https://privatleasing.cupraofficial.se/tillval/cupra_formentor_etsi_150hk_dsg", cfg: "cupraofficial/cupra_formentor_etsi_150hk_dsg", mer: {1500: 470, 2000: 660} }),
      B("Cupra", "Formentor Swedish Edition e-HYBRID", "formentor", "Laddhybrid", 4945, 1000, 469900, { ...CUPRA, url: "https://privatleasing.cupraofficial.se/tillval/cupra_formentor_swe_edition_e-hybrid", cfg: "cupraofficial/cupra_formentor_swe_edition_e-hybrid", mer: {1500: 580, 2000: 795} }),
      B("Cupra", "Leon eTSI 150hk DSG", "leon", "Bensin", 4095, 1000, 402900, { ...CUPRA, url: "https://privatleasing.cupraofficial.se/tillval/cupra_leon_etsi_150hk_dsg", cfg: "cupraofficial/cupra_leon_etsi_150hk_dsg", mer: {1500: 480, 2000: 660} }),
      B("Cupra", "Leon Sportstourer eTSI 150hk DSG", "cupraleon", "Bensin", 3595, 1000, 413900, { ...CUPRA, url: "https://privatleasing.cupraofficial.se/tillval/cupra_leon_sportstourer_etsi_150hk_dsg", cfg: "cupraofficial/cupra_leon_sportstourer_etsi_150hk_dsg", mer: {1500: 490, 2000: 675} }),
      B("Cupra", "Leon Sportstourer Swedish Edition e-HYBRID", "cupraleon", "Laddhybrid", 4495, 1000, 429900, { ...CUPRA, url: "https://privatleasing.cupraofficial.se/tillval/cupra_leon_sportstourer_swe_edition_e-hybrid", cfg: "cupraofficial/cupra_leon_sportstourer_swe_edition_e-hybrid", mer: {1500: 530, 2000: 730} }),
      B("Cupra", "Tavascan Drive Swedish Edition", "tavascan", "El", 4695, 1000, 554900, { ...CUPRA, url: "https://privatleasing.cupraofficial.se/tillval/cupra_tavascan_drive_swe_ed", cfg: "cupraofficial/cupra_tavascan_drive_swe_ed", mer: {1500: 520, 2000: 715} }),
      B("Cupra", "Tavascan VZ Swedish Edition", "tavascan", "El", 5195, 1000, 599900, { ...CUPRA, url: "https://privatleasing.cupraofficial.se/tillval/cupra_tavascan_vz", cfg: "cupraofficial/cupra_tavascan_vz", mer: {1500: 620, 2000: 850} }),
      B("Cupra", "Terramar eTSI 150hk DSG", "terramar", "Bensin", 2995, 1000, 444900, { ...CUPRA, url: "https://privatleasing.cupraofficial.se/tillval/cupra_terramar_etsi_150hk_dsg", cfg: "cupraofficial/cupra_terramar_etsi_150hk_dsg", mer: {1500: 480, 2000: 670} }),
      B("Cupra", "Terramar Swedish Edition e-HYBRID", "terramar", "Laddhybrid", 5495, 1000, 519900, { ...CUPRA, url: "https://privatleasing.cupraofficial.se/tillval/cupra_terramar_swe_edition_e-hybrid", cfg: "cupraofficial/cupra_terramar_swe_edition_e-hybrid", mer: {1500: 610, 2000: 840} }),
      B("Cupra", "Terramar Swedish Edition TSI 204hk DSG 4Drive", "terramar", "Bensin", 5395, 1000, 499900, { ...CUPRA, url: "https://privatleasing.cupraofficial.se/tillval/cupra_terramar_swe_edition_tsi_204hk_dsg_4drive", cfg: "cupraofficial/cupra_terramar_swe_edition_tsi_204hk_dsg_4drive", mer: {1500: 580, 2000: 795} }),
      B("Cupra", "Born 58 kWh", "born", "El", 4095, 1000, 466900, { ...CUPRA, url: "https://privatleasing.cupraofficial.se/tillval/nya_cupra_born_58_kwh", cfg: "cupraofficial/nya_cupra_born_58_kwh", mer: {1500: 400, 2000: 545} }),
      B("Cupra", "Raval Endurance", "raval", "El", 3495, 1000, 425900, { ...CUPRA, url: "https://privatleasing.cupraofficial.se/tillval/nya_cupra_raval____", cfg: "cupraofficial/nya_cupra_raval____", mer: {1500: 365, 2000: 495} }),
      B("Cupra", "Raval Plus", "raval", "El", 3295, 1000, 368900, { ...CUPRA, url: "https://privatleasing.cupraofficial.se/tillval/nya_cupra_raval_plus____", cfg: "cupraofficial/nya_cupra_raval_plus____", mer: {1500: 315, 2000: 430} }),
      B("Cupra", "Raval VZ", "raval", "El", 4395, 1000, 457900, { ...CUPRA, url: "https://privatleasing.cupraofficial.se/tillval/nya_cupra_raval_vz", cfg: "cupraofficial/nya_cupra_raval_vz", mer: {1500: 390, 2000: 535} }),
      B("Skoda", "Fabia Monte Carlo Explore", "fabia", "Bensin", 2995, 1000, 279000, { ...SKODA, url: "https://privatleasing.skoda.se/tillval/fabia_monte_carlo_explore", cfg: "skoda/fabia_monte_carlo_explore", mer: {1500: 265, 2000: 540} }),
      B("Skoda", "Kamiq Selection Explore", "kamiq", "Bensin", 2815, 1000, 289000, { ...SKODA, url: "https://privatleasing.skoda.se/tillval/kamiq_130_edition", cfg: "skoda/kamiq_130_edition", mer: {1500: 295, 2000: 580} }),
      B("Skoda", "Karoq Selection Explore", "karoq", "Bensin", 3030, 1000, 356500, { ...SKODA, url: "https://privatleasing.skoda.se/tillval/karoq_selection-2", cfg: "skoda/karoq_selection-2", mer: {1500: 360, 2000: 660} }),
      B("Skoda", "Karoq Sportline Explore", "karoq", "Bensin", 3325, 1000, 388900, { ...SKODA, url: "https://privatleasing.skoda.se/tillval/karoq_sportline_", cfg: "skoda/karoq_sportline_", mer: {1500: 390, 2000: 700} }),
      B("Skoda", "Kodiaq Sportline Explore Edition iV", "kodiaq", "Laddhybrid", 5645, 1000, 539400, { ...SKODA, url: "https://privatleasing.skoda.se/tillval/kodiaq_sportline_iv_130_edition", cfg: "skoda/kodiaq_sportline_iv_130_edition", mer: {1500: 520, 2000: 880} }),
      B("Skoda", "Elroq 60", "elroq", "El", 3995, 1000, 449500, { ...SKODA, url: "https://privatleasing.skoda.se/tillval/nya_elroq_60_", cfg: "skoda/nya_elroq_60_", mer: {1500: 430, 2000: 590} }),
      B("Skoda", "Enyaq 85 Selection Solid Edition", "enyaq", "El", 4995, 1000, 599500, { ...SKODA, url: "https://privatleasing.skoda.se/tillval/nya_enyaq_85_solid_edition", cfg: "skoda/nya_enyaq_85_solid_edition", mer: {1500: 515, 2000: 710} }),
      B("Skoda", "Enyaq Coupé RS Solid Edition", "enyaqc", "El", 5995, 1000, 705900, { ...SKODA, url: "https://privatleasing.skoda.se/tillval/nya_enyaq_coupe_rs_solid_edition", cfg: "skoda/nya_enyaq_coupe_rs_solid_edition", mer: {1500: 605, 2000: 835} }),
      B("Skoda", "Epiq 35 Essence", "epiq", "El", 2795, 1000, 315900, { ...SKODA, url: "https://privatleasing.skoda.se/tillval/nya_epiq_35_essence", cfg: "skoda/nya_epiq_35_essence", mer: {1500: 285, 2000: 390} }),
      B("Skoda", "Epiq 55 Essence", "epiq", "El", 3295, 1000, 384900, { ...SKODA, url: "https://privatleasing.skoda.se/tillval/nya_epiq_55_essence", cfg: "skoda/nya_epiq_55_essence", mer: {1500: 340, 2000: 470} }),
      B("Skoda", "Kodiaq Selection Explore", "kodiaq", "Bensin", 4395, 1000, 399900, { ...SKODA, url: "https://privatleasing.skoda.se/tillval/nya_kodiaq", cfg: "skoda/nya_kodiaq", mer: {1500: 400, 2000: 715} }),
      B("Skoda", "Kodiaq Selection Explore Edition iV", "kodiaq", "Laddhybrid", 5280, 1000, 506400, { ...SKODA, url: "https://privatleasing.skoda.se/tillval/nya_kodiaq_iv", cfg: "skoda/nya_kodiaq_iv", mer: {1500: 490, 2000: 840} }),
      B("Skoda", "Kodiaq RS Explore", "kodiaq", "Bensin", 6345, 1000, 564900, { ...SKODA, url: "https://privatleasing.skoda.se/tillval/nya_kodiaq_rs", cfg: "skoda/nya_kodiaq_rs", mer: {1500: 530, 2000: 895} }),
      B("Skoda", "Octavia Combi Selection", "octaviac", "Bensin", 2945, 1000, 353000, { ...SKODA, url: "https://privatleasing.skoda.se/tillval/nya_octavia", cfg: "skoda/nya_octavia", mer: {1500: 345, 2000: 650} }),
      B("Skoda", "Octavia Combi Sportline", "octaviac", "Bensin", 3845, 1000, 449000, { ...SKODA, url: "https://privatleasing.skoda.se/tillval/nya_octavia_sportline", cfg: "skoda/nya_octavia_sportline", mer: {1500: 425, 2000: 755} }),
      B("Skoda", "Superb Combi Selection Explore", "superb", "Bensin", 5225, 1000, 462900, { ...SKODA, url: "https://privatleasing.skoda.se/tillval/nya_superb_", cfg: "skoda/nya_superb_", mer: {1500: 435, 2000: 765} }),
      B("Skoda", "Peaq Selection Explore Edition", "peaq", "El", 6945, 1000, 654900, { ...SKODA, url: "https://privatleasing.skoda.se/tillval/peaq_selection_explore_edition", cfg: "skoda/peaq_selection_explore_edition", mer: {1500: 595, 2000: 815} }),
      B("Skoda", "Peaq Sportline Explore Edition", "peaq", "El", 7795, 1000, 713500, { ...SKODA, url: "https://privatleasing.skoda.se/tillval/peaq_sportline_explore_edition", cfg: "skoda/peaq_sportline_explore_edition", mer: {1500: 640, 2000: 880} }),
      B("Skoda", "Superb Combi L&K Explore", "superb", "Bensin", 6495, 1000, 560900, { ...SKODA, url: "https://privatleasing.skoda.se/tillval/superb_combi_l_k", cfg: "skoda/superb_combi_l_k", mer: {1500: 500, 2000: 860} }),
      B("Skoda", "Superb Combi L&K Explore Edition iV", "superb", "Laddhybrid", 5395, 1000, 522900, { ...SKODA, url: "https://privatleasing.skoda.se/tillval/superb_combi_l_k_iv", cfg: "skoda/superb_combi_l_k_iv", mer: {1500: 535, 2000: 905} }),
      B("Skoda", "Superb Combi Selection Explore Edition iV", "superb", "Laddhybrid", 4995, 1000, 477900, { ...SKODA, url: "https://privatleasing.skoda.se/tillval/superb_combi_selection_iv", cfg: "skoda/superb_combi_selection_iv", mer: {1500: 495, 2000: 850} }),
      B("Skoda", "Superb Combi Sportline Explore Edition iV", "superb", "Laddhybrid", 5200, 1000, 507900, { ...SKODA, url: "https://privatleasing.skoda.se/tillval/superb_combi_sportline_130_edition_iv", cfg: "skoda/superb_combi_sportline_130_edition_iv", mer: {1500: 535, 2000: 900} }),
      B("Volkswagen", "Golf Life Edition", "golf", "Bensin", 3495, 1000, 337200, { ...VW, url: "https://privatleasing.volkswagen.se/tillval/golf_life_edition", cfg: "volkswagen/golf_life_edition", mer: {1500: 310, 2000: 590} }),
      B("Volkswagen", "Golf Sportscombi Life Edition", "golfsc", "Bensin", 3995, 1000, 370200, { ...VW, url: "https://privatleasing.volkswagen.se/tillval/golf_sportscombi_life_edition", cfg: "volkswagen/golf_sportscombi_life_edition", mer: {1500: 335, 2000: 630} }),
      B("Volkswagen", "ID.3 Neo Life", "id3", "El", 4195, 1000, 481900, { ...VW, url: "https://privatleasing.volkswagen.se/tillval/id_3_neo_life", cfg: "volkswagen/id_3_neo_life", mer: {1500: 410, 2000: 560} }),
      B("Volkswagen", "ID.3 Neo Trend", "id3", "El", 3995, 1000, 409900, { ...VW, url: "https://privatleasing.volkswagen.se/tillval/id_3_neo_trend", cfg: "volkswagen/id_3_neo_trend", mer: {1500: 345, 2000: 475} }),
      B("Volkswagen", "ID.4 GTX SWE Edition", "id4", "El", 5495, 1000, 620900, { ...VW, url: "https://privatleasing.volkswagen.se/tillval/id_4_gtx_swe_edition", cfg: "volkswagen/id_4_gtx_swe_edition", mer: {1500: 580, 2000: 800} }),
      B("Volkswagen", "ID.7 GTX Edition", "id7", "El", 7995, 1000, 674900, { ...VW, url: "https://privatleasing.volkswagen.se/tillval/id_7_gtx_edition", cfg: "volkswagen/id_7_gtx_edition", mer: {1500: 615, 2000: 840} }),
      B("Volkswagen", "ID.7 Pro S SWE Edition", "id7", "El", 6495, 1000, 595900, { ...VW, url: "https://privatleasing.volkswagen.se/tillval/id_7_pro_s_edition", cfg: "volkswagen/id_7_pro_s_edition", mer: {1500: 580, 2000: 800} }),
      B("Volkswagen", "ID.7 Tourer GTX Edition", "id7t", "El", 7995, 1000, 679900, { ...VW, url: "https://privatleasing.volkswagen.se/tillval/id_7_tourer_gtx_edition", cfg: "volkswagen/id_7_tourer_gtx_edition", mer: {1500: 615, 2000: 845} }),
      B("Volkswagen", "ID.7 Tourer Pro S SWE Edition", "id7t", "El", 6495, 1000, 605900, { ...VW, url: "https://privatleasing.volkswagen.se/tillval/id_7_tourer_pro_s_edition", cfg: "volkswagen/id_7_tourer_pro_s_edition", mer: {1500: 585, 2000: 805} }),
      B("Volkswagen", "ID.Cross Life", "idcross", "El", 3695, 1000, 411900, { ...VW, url: "https://privatleasing.volkswagen.se/tillval/id_cross_life", cfg: "volkswagen/id_cross_life", mer: {1500: 385, 2000: 680} }),
      B("Volkswagen", "ID.Cross Trend", "idcross", "El", 2995, 1000, 356900, { ...VW, url: "https://privatleasing.volkswagen.se/tillval/id_cross_trend", cfg: "volkswagen/id_cross_trend", mer: {1500: 340, 2000: 615} }),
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
      B("Kia", "Seltos Hybrid Action", "seltos", "Hybrid", 3995, 1000, 374400, { ...KIA, mer: {1500: 287, 2000: 559}, url: KU("seltos") }),
      B("Kia", "EV4 GT Line Long Range", "ev4", "El", 6195, 1000, 623400, { ...KIA, mer: {1500: 319, 2000: 798}, url: KU("ev4") }),
      B("Kia", "EV5 Long Range", "ev5", "El", 6495, 1000, 553900, { ...KIA, url: KU("ev5"), mer: {1500: 284, 2000: 567} }),
      B("Kia", "Sorento Plug-in Hybrid AWD Action", "sorento", "Laddhybrid", 7845, 1000, 619900, { ...KIA, mer: {1500: 317, 2000: 801}, url: KU("sorento-plug-in-hybrid") }),
      B("Kia", "Sportage Plug-in Hybrid AWD Advance", "sportage", "Laddhybrid", 4695, 1000, 508900, { ...HEDIN, url: HA + "228511/pc-nc-kia-sportage-2027" }),
      // --- Mercedes-Benz (märkets egna priser, 1 500 mil/år) ---
      B("Mercedes-Benz", "GLA 250+ electric Advanced Edition", null, "El", 5495, 1500, 559000, MB),
      B("Mercedes-Benz", "CLA 250+ electric Advanced Edition", "cla", "El", 5995, 1500, 599000, MB),
      B("Mercedes-Benz", "CLA 250+ Shooting Brake electric", "clasb", "El", 6295, 1500, 615000, MB),
      B("Mercedes-Benz", "GLB 250+ electric Advanced Edition", "glb", "El", 6495, 1500, 619000, MB),
      B("Mercedes-Benz", "C 300 4MATIC electric Advanced Edition", null, "El", 6995, 1500, 649000, MB),
      B("Mercedes-Benz", "GLC 300 4MATIC electric Advanced Edition", "glc", "El", 7995, 1500, 719000, MB),
      B("Mercedes-Benz", "Mercedes-AMG CLA 45 4MATIC+ electric", "cla", "El", 9595, 1500, 799000, MB),
      // --- Tesla ---
      B("Tesla", "Model 3 bakhjulsdrift", "m3", "El", 4795, 1000, 449900, { ...TESLA, url: "https://www.tesla.com/sv_SE/model3/design" }),
      B("Tesla", "Model 3 Long Range", "m3", "El", 5495, 1000, 539900, { ...TESLA, url: "https://www.tesla.com/sv_SE/model3/design" }),
      B("Tesla", "Model Y bakhjulsdrift", "my", "El", 4595, 1000, 499900, { ...TESLA, url: "https://www.tesla.com/sv_SE/modely/design" }),
      B("Tesla", "Model Y Long Range", "my", "El", 5495, 1000, 612900, { ...TESLA, url: "https://www.tesla.com/sv_SE/modely/design" }),
      B("Tesla", "Model Y Long Range AWD", "my", "El", 5995, 1000, 649900, { ...TESLA, url: "https://www.tesla.com/sv_SE/modely/design" }),
      // --- Volvo, fler modeller ---
      B("Volvo", "EC40 Single Motor Core SE", "ec40", "El", 5195, 1000, 529900, { typ: "Märket", kalla: "Volvo Nationell Privatleasing (via Nybergs Bil)", url: "https://nybergsbil.se/kampanjer/volvo-ec40" }),
      B("Volvo", "V60 T6 Plus Dark Nordic Edition", "v60", "Laddhybrid", 7595, 1000, 542900, { kalla: "Volvo Car Hisings Backa (Volvofinans)", url: "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/v60/bf247c793d344dd38df67cf0a40ff31d", not: "Modellår 2026. Lagerbil, begränsat antal. Försäkring tillkommer", utr: ["Serviceavtal", "Volvo Assistans (36 mån)", "Privatleasingskydd i 3 månader"] }),
      B("Volvo", "EX60 P6 Plus", "ex60", "El", 8995, 1000, 689000, { kalla: "Volvo Car Hammarby Sjöstad via Wayke", url: "https://www.wayke.se/objekt/170a712b-5743-4b66-9e23-bb33b98d7edd" }),
      B("Volvo", "XC90 T8 AWD Ultra Dark", "xc90", "Laddhybrid", 10900, 1000, 1050200, { kalla: "Volvo Car Hisings Backa (Volvofinans)", url: "https://www.volvocarretail.se/bilar-i-lager/nya/volvo/xc90/recharge-t8-awd-01a0aaa83f127b4a9ea8344ce2d7b075", not: "Modellår 2027. Lagerbil, begränsat antal. Annonsen anger 1 000 mil/år men handlarens kampanjtext 1 500 mil/år och vinterhjul – fråga handlaren. Försäkring tillkommer" }),
      B("Cupra", "Formentor eTSI 150 DSG", "formentor", "Bensin", 2495, 1000, 324500, { forhojd: 10000, kalla: "Lecab", url: "https://lecab.se/erbjudande/cupra-formentor-10/", not: "Gäller ett begränsat antal lagerbilar i färgen Fiord Blue. Metalliclack +300 kr/mån. Nybeställd bil 3 295 kr/mån" }),
      B("Seat", "Ibiza Edition 1.0 MPI 80 hk", "ibiza", "Bensin", 2695, 1000, 229900, { forhojd: 10000, kalla: "Bilia", url: "https://www.bilia.se/bilar/seat/" }),
      B("Audi", "A3 Sportback 35 TFSI S tronic Proline", "a3", "Bensin", 2795, 1000, 359900, { service: false, kalla: "Din Bil", url: "https://dinbil.se/audi/erbjudanden/privatleasing-audi-a3-sportback", start: 495, not: "Serviceavtal från 100 kr/mån tillkommer. Finansiering via VW Finans: aviavgift 59 kr/mån vid pappersfaktura, e-faktura gratis. Erbjudandet gäller t.o.m. 31 dec 2026" }),
      B("BMW", "120", "bmw120", "Bensin", 3690, 1000, 392400, { start: 595, adm: 55, kalla: "Hedin Automotive", url: HA + "246889/pc-nc-bmw-120-2026" }),
      B("BMW", "iX2 xDrive30 Active Edition", "ix2", "El", 6895, 1000, 569900, { typ: "Märket", start: 595, adm: 55, kalla: "BMW", url: "https://hitta.bmw.se/leasing/58a78c30-ae30-46d2-8bc8-89887262abdd/5977fbc3-ac12-42c0-a5bd-974161bea67c?offerType=0" }),
      B("Kia", "EV2 Standard Range", "ev2", "El", 3495, 1500, 324800, { ...HEDIN, url: HA + "226224/pc-nc-kia-ev2-2027" }),
      B("Kia", "EV3 Long Range", "ev3", "El", 4495, 1000, 508300, { typ: "Märket", start: 592, adm: 59, mer: {1500: 262, 2000: 655}, kalla: "Kia", url: "https://www.kia.com/se/nya-bilar/ev3/upptack/" }),
      B("Hyundai", "i20 1.0 T-GDi Essential (manuell)", "i20", "Bensin", 2395, 1000, 242900, { ...HEDIN, url: HA + "245702/pc-nc-hyundai-i20-2026", adm: 60 }),
      B("Hyundai", "Bayon 1.0 T-GDi Essential (manuell)", "bayon", "Bensin", 2595, 1000, 264900, { ...HEDIN, url: HA + "246041/pc-nc-hyundai-bayon-2026", adm: 60 }),
      B("Hyundai", "Kona Hybrid Essential", "kona", "Hybrid", 3395, 1000, 375400, { ...HEDIN, url: HA + "246649/pc-nc-hyundai-kona-2026", adm: 60 }),
      B("Hyundai", "Tucson Hybrid 4WD Essential", "tucson", "Hybrid", 3995, 1000, 427900, { typ: "Märket", start: 995, adm: 59, kalla: "Hyundai", url: "https://lager.hyundai.se/model/TUCSON%20Hybrid/JFW5D5G1GEV1KK0BB?ext=SAW&int=NNB&customer=private" }),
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
      B("Renault", "5 E-Tech Evolution EV40", "r5", "El", 3490, 1000, 364900, { ...HEDIN, url: HA + "233165/pc-nc-renault-5-2026" }),
      B("Dacia", "Sandero Essential TCe 100", "sandero", "Bensin", 1990, 1000, 199900, { ...HEDIN, adm: 60, url: HA + "44281/pc-sc-dacia-sandero" }),
      B("Peugeot", "2008 Allure Hybrid", "p2008", "Hybrid", 2599, 1000, 349900, PEUGEOT),
      B("Peugeot", "3008 GT Hybrid", "p3008", "Hybrid", 3099, 1000, 354900, { ...PEUGEOT, mer: {1500: 200, 2000: 400} }),
      B("Peugeot", "5008 GT Hybrid", "p5008", "Hybrid", 3299, 1000, 394900, PEUGEOT),
      B("Peugeot", "e-2008 GT", "pe2008", "El", 3899, 1000, 369900, PEUGEOT),
      B("MG", "MG4 Urban", "mg4", "El", 2995, 1000, 307900, { ...HEDIN, adm: 60, url: HA + "234893/pc-nc-mg-4-ev-urban-2026", not: "15 000 kr att ladda för hos Hedin ingår" }),
      B("BYD", "Seal 6 DM-i Touring Comfort", "seal6", "Laddhybrid", 4511, 1000, 482800, { kalla: "Hedin Automotive (Arval)", url: HA + "214169/pc-nc-byd-seal-6-dm-i-touring-2025" }),
      B("Mazda", "6e Takumi", "mazda6e", "El", 8530, 1000, 464600, { kalla: "Nybergs Bil", url: "https://nybergsbil.se/kampanjer/mazda-6e" })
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
      const lika = MODELLER[b.mkey].filter(x => !x.milokand && !x.bilweb && x.typ === "Märket" && x.manad === b.manad);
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
      b.textContent = pa ? "✓ Tillagd i jämförelsen" : "＋ Lägg till i jämförelsen";
    }
    document.addEventListener("click", e => {
      const b = e.target.closest("button[data-jmf]"); if (!b) return;
      if (!JMF.vaxla(b.dataset.jmf)) { b.textContent = "Högst 4 bilar – ta bort en först"; return; }
      uppdJmfKnapp(b); jmfFalt();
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
    const STDSORT = _bd.sort || (sortera && sortera.options.length ? sortera.value : "");
    function tryck(grupp, vald) { grupp.querySelectorAll("button").forEach(x => { x.classList.toggle("vald", vald(x)); x.setAttribute("aria-pressed", vald(x)); }); }
    function rensaFilter() {
      if (sok) sok.value = ""; if (drivmedel) drivmedel.value = _bd.driv || "alla"; if (markeSel) markeSel.value = "alla"; if (maxpris) maxpris.value = _bd.tak || "0";
      if (rackSel) rackSel.value = "0"; if (radieSel) radieSel.value = "0"; if (sortera && STDSORT) sortera.value = STDSORT;
      FORVAL.kaross = _bd.kaross || ""; FORVAL.lan = _bd.lan || "";
      if (chips) tryck(chips, x => x.dataset.v === (drivmedel ? drivmedel.value : "alla"));
      antalVisas = STEGVIS; rita(); sparaFilter();
    }
    document.addEventListener("click", e => { if (e.target.closest("[data-rensafilter]")) { rensaFilter(); if (sok) sok.focus({ preventScroll: true }); } });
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
    const prisInnehall = b => b.avgokand ? (b.forhojd ? "med insats · avgifter: fråga handlaren" : "avgifter: fråga handlaren") : (b.forhojd ? "insats och avgifter inräknade" : "avgifter inräknade");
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
      rader = rader.filter(b =>
        (!rv || (b.rackvidd && b.rackvidd >= rv)) &&
        (!drivmedel || drivmedel.value === "alla" || b.drivmedel === drivmedel.value) &&
        (SIDMARKE ? b.marke === SIDMARKE : (!markeSel || markeSel.value === "alla" || b.marke === markeSel.value)) &&
        (!tak || (b.eff != null && !b.milokand && b.eff <= tak)) &&
        (!FORVAL.kaross || FORVAL.kaross.split(",").includes(b.kaross)) &&
        (!FORVAL.lan || !b.lokal || b.lan.includes(FORVAL.lan)) &&
        (SIDA !== "kampanjer" || (b.andel != null && b.andel < 0.45)) &&
        (!radie || !MINPLATS || !b.orter || avstand(b) <= radie) &&
        (!tillvalIn || tillvalIn.value === "alla" || (tillvalIn.value === "bygg" ? b.tillval === "alla" : b.tillval !== "alla")) &&
        (!text || sokTraff(b, text))
      );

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
      const aktiva = [text && `”${esc(sok.value.trim())}”`, drivmedel && drivmedel.value !== "alla" && drivmedel.value !== _bd.driv && esc(drivmedel.value), markeSel && markeSel.value !== "alla" && esc(markeSel.value),
        FORVAL.kaross && FORVAL.kaross !== _bd.kaross && esc(FORVAL.kaross.split(",").join(", ")), FORVAL.lan && FORVAL.lan !== _bd.lan && esc(FORVAL.lan),
        tak && tak !== Number(_bd.tak) && "högst " + kr(tak) + "/mån", rv && `minst ${rv} km räckvidd`,
        radieSel && radie && MINPLATS && `inom ${radie / 10} mil från ${esc(MINPLATS.text)}`].filter(Boolean);
      const utanPris = valdMil > 1000 ? modellRader.filter(r => r.m == null).length : 0;
      const medVal = b => [forsKost(b) && "din försäkring", hjulKost(b) && "vinterhjul"].filter(Boolean).join(" och ");
      if (summary) summary.innerHTML = `<p class="antalrad">${modellRader.length ? `<b>${modellRader.length}</b> ${modellRader.length === 1 ? "modell" : "modeller"} · ${sortTxt}` : "<b>0</b> modeller"}${aktiva.length ? ` · filter: ${aktiva.join(", ")} <button type="button" class="lanklik" data-rensafilter>Rensa filter</button>` : ""}${modellRader.length ? ` <button type="button" class="lanklik" data-dela="lista">Dela listan</button>` : ""}${rv && modellRader.length ? `<br>Bara elbilar där annonsen anger räckvidd (WLTP) är med.` : ""}${utanPris ? `<br>${modellRader.length - utanPris} av modellerna har pris för ${milTal(valdMil)}. Övriga visas sist – där anger ingen säljare det priset.` : ""}</p>`;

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
            ${b.forhojd ? `<span class="tag warn">${kr(b.forhojd)} vid start</span>` : ""}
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
      }).join("") || `<div class="ingatraff"><p><b>${text ? `Inga träffar på ”${esc(sok.value.trim())}”${aktiva.length > 1 ? " med de valda filtren" : ""}.` : "Inga bilar passar dina val."}</b> ${tak && (valdMil > 1000 || VAL.fors || VAL.hjul) ? `Vi räknar med ${[milTal(valdMil), ...valTillagg()].join(", ")}. ` : ""}${text ? "Kontrollera stavningen eller prova bara märket eller modellen." : tak ? "Prova att höja maxpriset eller ta bort något filter." : "Prova att ta bort något filter."}</p>${(x => x ? `<p>Visa i stället <a href="${esc(x.href)}"><b>${esc(x.text)}</b></a>${x.info ? ` (${x.info})` : ""}</p>` : "")(text && narmaste(text, { driv: drivmedel && drivmedel.value !== "alla" ? drivmedel.value : "", marke: SIDMARKE || (markeSel && markeSel.value !== "alla" ? markeSel.value : ""), max: tak, kaross: FORVAL.kaross, lan: FORVAL.lan, ort: FORVAL.lan }))}${tak && (valdMil > 1000 || VAL.fors || VAL.hjul) ? `<button type="button" class="visamer" data-nollval>Räkna utan mina val</button>` : ""}<button type="button" class="visamer" data-rensafilter>Rensa filter och visa alla</button></div>`;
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
              r.forhojd ? "" : `<span class="ja">Ingen insats</span>`,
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
                ${r.forhojd ? `<tr><td>Insats / förhöjd första hyra</td><td>${kr(r.forhojd)}</td></tr>` : ""}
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
      if (FORVAL.tak > 0 && maxpris) { if (![...maxpris.options].some(o => Number(o.value) === FORVAL.tak)) maxpris.add(new Option(kr(FORVAL.tak), FORVAL.tak)); maxpris.value = FORVAL.tak; }
      valj(sortera, FORVAL.sort); if (FORVAL.mil) { valj(mil, FORVAL.mil); const t = document.getElementById("mvtext"); if (t) t.textContent = t.textContent.replace(/^.*?mil\/år/, milTal(Number(mil.value))); document.querySelectorAll("#minaval [data-nollval]").forEach(x => x.hidden = !(VAL.fors || VAL.hjul || mil.value !== "1000")); } valj(rackSel, FORVAL.rackvidd);
      if (markeSel && FORVAL.marke) { const o = [...markeSel.options].find(o => sokTat(o.value) === sokTat(FORVAL.marke)); if (o) markeSel.value = o.value; }
      if (["marke", "max", "rackvidd"].some(n => _qs.has(n))) document.querySelectorAll("details.flerfilter").forEach(d => d.open = true);   // visa filtren som är valda
      const v = Number(_qs.get("visa")) || 0; if (v > STEGVIS) antalVisas = Math.min(v, 600);
    }
    rita();
    jmfFalt();
    // Sök direkt från startsidan
    const startSok = document.getElementById("startsok");
    if (startSok) {
      // Förslagslista enligt mönstret combobox + listbox: pil upp/ner väljer, Enter öppnar, Esc stänger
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
