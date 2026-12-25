# Jämföra Privatleasing (jamforprivatleasing.se) – daglig kontroll (instruktioner för Claude)

Sidan hette tidigare Leasingkollen. **Använd aldrig namnet Leasingkollen eller leasingkollen.se** – sidan heter Jämföra Privatleasing och domänen är https://jamforprivatleasing.se. Den jämför privatleasing av nya bilar i Sverige (och har en separat lista med begagnad privatleasing). Användaren vill att **all info är korrekt och alltid uppdaterad**.

## Filer (flera sidor – inte en enda index.html)
- `kalla/app.js` – **all bildata och logik**: listan `BILAR` (`B(marke, modell, foto, drivmedel, manad, mil, nypris, extra)`), `UTRUSTNING`, bildkällor i `FOTON`, `FRILAGDA`, orter i `ORTREGLER`, `const KONTROLL`, `const TOPP`, konfiguratorn.
- `kalla/stil.css` – all stil. `kalla/build.py` – bygger alla sidor till `site/` (startsida, kampanjer, alla bilar, 20 märkessidor, guide, frågor, sitemap). `kalla/marken.json` – texter för märkessidorna. `kalla/original-index.html` – mall som build.py läser.
- `site/` – den färdiga sidan (det som publiceras och laddas upp till Strato). `site/konfig.js` – tillval per bil, genereras av `verktyg/gen_vwfs.py` (+ Toyota-delen, se nedan). Övriga filer i `site/` (foretag.js, affiliate.js, bildkalla.js, stat.php, statistik.php, bilder/) redigeras direkt där.
- **Redigera aldrig `site/app.js`, `site/stil.css` eller de byggda html-sidorna för hand** – ändra i `kalla/` och kör `python3 kalla/build.py` (kopierar app.js och stil.css till site/).

## Fasta uppgifter
- **Artifact-slug:** `2fa9c5ce-98e8-4c58-a44e-b49d99f229e2` (förhandsvisning). Publicera med `mcp__claude-artifacts__publish_files` i patch-läge och bara de filer som ändrats, med servad sökväg = sökväg under `site/` (t.ex. `app.js`, `index.html`, `privatleasing-volvo.html`, `konfig.js`, `sitemap.xml`, `bilder/x.jpg`). Hämta `base_version` med `get_artifact` precis innan.
- **Publicera aldrig en ensam index.html med all data i** – det var den gamla Leasingkollen-sidan och den skriver över den nya startsidan.
- Riktiga sidan ligger hos Strato (mappen `leasingkollen` i webbutrymmet). Användaren laddar upp själv från mobilen: en zip av `site/` + `kalla/packa-upp.php`. Den dagliga körningen kan inte ladda upp till Strato – skriv i rapporten om priser ändrats så att användaren vet att en ny zip behövs.

## Daglig körning
1a. **Volkswagen, Škoda, Cupra och Audi (VW Finans):** kör verktygen i Higgsfield-sandlådan. Kopiera `verktyg/hamta_vwfs.js` och `verktyg/gen_vwfs.py` dit, kör `NODE_PATH=$(npm root -g) node hamta_vwfs.js` (skapar `lista.json` och `del0-2.json`), sedan de tre delarna parallellt i bakgrunden (`node hamta_vwfs.js del0.json` osv., ca 5 min). Kör `python3 gen_vwfs.py prod app.js konfig.js` på kopior av `kalla/app.js` och `site/konfig.js` i sandlådan (skriptet ersätter allt mellan `// --- VWFS START` och `// --- VWFS SLUT ---` i app.js). Behåll Toyota-delen (`Object.assign(KONFIG, …)` sist i konfig.js) om skriptet skriver över den. För tillbaka filerna genom att packa dem (`tar czf`), lägga bytes i en gråskale-PNG (4 byte längd + data, bredd 512) och returnera den med `image_paths`; packa upp lokalt med PIL. Skriver skriptet "BILD SAKNAS" behövs en bild (steg 4).
1b. **Toyota:** easyprivatleasing.toyota.se/konfiguration/grupp/<slug> (slugs: cb, de, bz, c-hr, ra, ax, ya, yb, corolla-ts, corolla-hb, cx). Klicka "Välj" och fånga svaret från `/api/builder`. Lägg in under `Object.assign(KONFIG, …)` sist i `site/konfig.js`. Avgifter: 695 kr + 59 kr/mån, 1 500 mil/år ingår.
1c. **Kia:** kia.com/se/nya-bilar/<modell>/upptack/ hämtar `kia.live.afonso.se/api/model/<kod>` med rek. pris, privatleasingpris per körsträcka (`manadshyra36<totala mil>`) och utrustning (`features`).
1d. **Hedin:** bilens sida har `#__NEXT_DATA__` med `car.car_equipment`, `car_retail_price` (nypris) och `car_private_leasing_option` (pris, start_fee, invoice_fee).
1e. **Utrustning:** varje bil ska ha `utr` och vid behov `tv` (tillval med kr/mån). Saknar källan en lista: skriv `utrnot` med varför, gissa aldrig.
0. **Handlarnas erbjudanden – BARA från säljarnas egna sidor (Eriks beslut 22 dec 2026). Bilweb, Blocket, Bytbil, Wayke och andra annonsplatser används ALDRIG** (Bilwebs villkor förbjuder kommersiell användning). Blocken `// --- DIREKT START … SLUT ---` och `// --- HEDIN START … SLUT ---` i kalla/app.js genereras varje natt, ändra dem aldrig för hand. I Higgsfield-sandlådan:
   - Hämta `verktyg/` och `kalla/app.js` från repot (låst till senaste SHA). Kör som separata bakgrundsjobb (högst 15 min per jobb), i `verktyg/kallor/`: `bash kor.sh storst`, `bash kor.sh marken`, `bash kor.sh mellan`, `bash kor.sh nya` (ca 35 min: dela upp stegen i `nya/kor_nya.sh` på flera jobb) och `bash kor.sh synliga` (kör källorna var för sig om det tar för lång tid: `bash kor.sh synliga volvo` osv.). Kör också `python3 skord_hedin.py hedin.json`.
   - För hem varje `data.json` till `verktyg/kallor/<grupp>/data.json` (skriv ut lzma+base64 i bitar om högst 18 000 tecken med `_save_result_to_file` och avkoda lokalt). Kör `python3 verktyg/gen_direkt.py verktyg/kallor kalla/godkand.json kalla/app.js` och `python3 verktyg/gen_hedin.py hedin.json kalla/app.js`. korttid.json och begagnad.json skapas samtidigt.
   - **Rimlighet:** har en grupp färre än 70 % av gårdagens rader är något fel: behåll gårdagens data.json för gruppen, men högst i två dygn, och skriv det i rapporten.
   - Bara domäner i `kalla/godkand.json` tas med. En ny källa läggs till först när robots.txt och villkor är lästa och minst 15 annonser öppnats och stämt. Svarar en källa 401/403/429 eller stänger ute robotar: sluta, gå aldrig runt det, ta bort källan och skriv det i rapporten.
   - Bilia, Aftén, Holmgrens, Finnvedens, Landrins, Björkmans, Norrbil, Berners, Biltjänst, Höglunds, Platinumcars, audihelsingborg.se, lynkco.com och lager.hyundai.se hämtas INTE utan skriftligt ja (Erik frågar).
   - Okänt visas som "fråga handlaren" (insats, avgifter, körsträcka). Saknas avtalstid tas bilen inte med. Gissa aldrig.
   - **Slutkontroll varje natt, obligatorisk:** efter bygget, kör `verktyg/slutkoll.js` på `site/erbjudanden.json`. Döda annonser läggs i `kalla/strukna.json`, sedan gen_direkt + bygg igen. Skriv antal rätt/fel i rapporten.
  - **Kör sedan `python3 verktyg/allkoll.py erbjudanden.json korttid.json begagnad.json` i sandlådan (bakgrund, ca 10 min), obligatoriskt.** Den öppnar varje annons. `kalla/hedin_rattat.json` måste finnas med. Lägg till `dod.json` i `kalla/strukna.json`, ersätt `kalla/hedin_rattat.json` med den nya filen, kör gen_direkt, gen_hedin och bygget igen. Står det SPÄRR i `allkoll.txt`: stryk inget från den sajten, kontrollera för hand och skriv det i rapporten.
  - **Köpflödet:** har någon php ändrats, kör `python3 verktyg/test_tjanster.py` före publicering.
   - Modellnamn: rätta i `modell()` i gen_direkt.py eller `MODELLALIAS` i kalla/app.js. Nya modeller utan bild visas med namnruta. Lägg bara till bild om den visar exakt rätt modell och generation; registrera den i `FOTON`, `MODELLNAMN`, `KAROSS` och `FOTOALIAS`.
0b. **OBLIGATORISKT VARJE NATT (från 22 dec 2026, efter att Erik hittade en såld bil överst på Volvo EX40):** kör `verktyg/kolla_ovriga.js` i Higgsfield-sandlådan på nattens app.js. Varje rad med FEL ska tas bort eller rättas samma natt. Rader som inte går att läsa kontrolleras på annat sätt; kan en enskild lagerbil inte bekräftas tas den bort. **Kör också 1a (VW Finans) varje natt** – priserna för Skoda och Cupra hade blivit gamla. Lägg aldrig in enskilda lagerbilar för hand; de säljs. Skriv in dagens datum i `kalla/kontrollerat.json` för varje del som faktiskt körts. Bygget varnar om ett datum är äldre än KONTROLL.
1. **Kontrollera varje övrigt erbjudande** i `BILAR` (kalla/app.js) via dess `url`. Använd WebFetch, WebSearch eller Higgsfield-sandlådan (`mcp__Higgsfield__sandbox_exec`, Playwright via `NODE_PATH=$(npm root -g)`). Starta en ny webbläsare per URL.
   - Stämmer månadspris, 36 mån, mil/år, förhöjd första hyra, uppläggnings- och aviavgift?
   - Har kampanjen gått ut? Leta upp det nya priset; finns det inget, ta bort bilen.
   - Når du inte en sida: leta i andra källor (återförsäljare, Hedin, märkets pressrum). Gissa aldrig.
   - **Lokala erbjudanden:** är `kalla` en ny handlare/ort, lägg till orten i `ORT` och en regel i `ORTREGLER` i app.js (annars visas "fråga var bilen hämtas").
2. **Nypris** ska alltid finnas. Källor: märkets prislista/konfigurator → pressmeddelande → Skatteverkets nybilspriser → motortidningar.
3. **Nya modeller:** VW, Kia, Volvo, Škoda, Mercedes-Benz och Tesla ska ha alla modeller som erbjuds med privatleasing.
4. **Bilder (ändrat 24 nov 2026 på Eriks begäran):** vi använder tillverkarnas egna bilder (märkets svenska sajt, pressida, eller märkets kampanjbild hos auktoriserad återförsäljare om märkets sajt spärrar automatisk åtkomst – försök aldrig ta sig runt spärrar). Hela fotot med bakgrund, inget friläggande. Rätt modell och generation, helst snett framifrån, ingen text i bilden. Beskärs till 4:3 med bilen i mitten: `bilder/<nyckel>-960.webp` (960×720), `-480.webp` (480×360) och `<nyckel>.jpg`. Registrera upphov och källsida i `kalla/bildkallor.tsv` och i `const BILDKALLOR` i kalla/app.js. Wikimedia-bilder (FOTON) finns bara kvar där ingen tillverkarbild hittats (Tesla Model 3/Y, DFSK 500). Startsidans stora bil är `bilder/hero-960.webp` (frilagd, rör inte).
5. **Uppdatera `const KONTROLL`** i kalla/app.js (t.ex. "8 nov 2026").
6. **Bygg och testa:** `python3 kalla/build.py`, `node --check site/app.js`, öppna `site/index.html`, `site/alla-bilar.html` och en märkessida i Playwright (desktop + mobil, inga JS-fel, öppna konfiguratorn för en bil) och titta på en skärmbild.
7. **Publicera** ändrade filer från `site/` till artifact-sluggen ovan, commit och push till `main`.
8. **Rapportera** kort på svenska bara vad som ändrats. Om priser ändrats: skriv att en ny zip till Strato behövs. Om inget ändrats: en rad.

## Begagnad privatleasing (från 5 dec 2026, på Eriks begäran)
- Egen sida `begagnad-privatleasing.html` (i menyn som "Begagnat"). Begagnade bilar blandas **aldrig** in i listorna, modellsidorna, prishistoriken eller rangordningen för nya bilar.
- Data: `kalla/begagnad.json`, skapas varje natt av `verktyg/gen_direkt.py` av handlarnas egna annonser som är äldre årsmodell eller har gått mer än 100 mil. Ändra aldrig filen för hand; build.py bygger sidan av den.
- Regler (i gen-skriptet): avtalstid 12, 24 eller 36 mån och den måste stå uttryckligen i annonsen (annars hoppas annonsen över), verifierat leasingpris, inget billån eller företagsleasing, annons högst 180 dagar, samma säljare + variant + pris + avtalstid = ett erbjudande. Årsmodell, mätarställning och körsträcka visas som de står i annonsen – gissas aldrig. Faktisk kostnad = hyra + insats/avtalstid.
- Rapportera antalet begagnade erbjudanden i den dagliga rapporten. Blir det 0 trots att källorna gav över 1 000 rader för nya bilar: behåll gårdagens begagnad.json och skriv det i rapporten.

## Villkor ur annonserna, korttidsleasing och nya sidor (16 dec 2026, Eriks beslut)
- (Historik, Bilweb används inte längre.) `gen_bilweb2.py` läste ur annonstexten: kampanjens slutdatum, vinterhjul (ingår/tillkommer + kr/mån) och fast/rörlig avgift. De ligger som 16:e argument i `BW(...)` (`{"t": "ÅÅÅÅ-MM-DD", "v": "i"/"t", "vp": kr/mån, "a": "f"/"r", "r": räckvidd km}` eller `null`). Räckvidden används bara för elbilar (filtret "Räckvidd, elbil" och etiketten på erbjudandet). Bara det som står uttryckligen – gissa aldrig.
- Bilwebs pris för fler mil och övermil (15:e argumentet) används nu på modellsidorna och i Jämför bilar (raden "Kostnad med 1 500 mil/år").
- **Korttidsleasing:** nya bilar på 12 eller 24 månader skrivs till `kalla/korttid.json` och visas bara på `korttidsleasing.html`. De blandas aldrig in i 36-månadersjämförelsen, rangordningen eller prishistoriken.
- Nya sidor som byggs automatiskt: `privatleasing-familjebil.html`, `prisandringar.html` (+ `privatleasingpriser.csv`), `privatleasing-slutar-snart.html`, `korttidsleasing.html`. Publicera dem tillsammans med övriga ändrade filer.
- **Sökordssidor (16 dec 2026, Eriks beslut):** build.py bygger också `privatleasing-utan-insats.html` (forhojd = 0), `privatleasing-1500-mil.html` (bara säljarens egna priser: basmil ≥ 1 500 eller säljarens tillägg i `mer`, som dump.js nu exporterar – aldrig märkets tillägg på härledd körsträcka), `privatleasing-kampanj.html` (fast adress, månaden byts i titeln), `privatleasing-fast-manadskostnad.html` (bara `avgtyp` ur annonsen), `avsluta-privatleasing-i-fortid.html` (samma tabell som guide.html#fortid, `FORTID_TABELL`), `billigaste-elbilarna-att-privatleasa.html` (månadsrapport) och `privatleasing-elbilspremie.html` (villkoren citerade från Naturvårdsverket, kontrollerade 16 dec 2026 – kontrollera sidan igen om reglerna ändras, och visa aldrig pris efter premie). Modell- och märkessidornas titel/H1 använder faktisk kostnad, samma mått som rangordningen.

## Ren jämförelsesajt (från 11 nov 2026)
- Sidan tar inte emot beställningar. Alla knappar leder till handlarens eller märkets erbjudande. Konfiguratorn och bestall.php finns kvar men används inte – koppla inte in dem igen utan att användaren ber om det.
- Listorna visar ett kort per modell med billigaste faktiska pris (insats utslagen på 36 mån). Modellsidan listar alla erbjudanden, billigast överst.

## Jämför handlare (modellsidor)
- Varje modell har en egen sida `privatleasing-<märke>-<modell>.html` som listar alla erbjudanden på modellen, billigast först. Bilar hör till samma modell när de har samma `foto`-nyckel; modellens namn står i `MODELLNAMN` i kalla/app.js.
- **Lägg gärna till fler handlares erbjudanden på modeller som redan finns** (samma `foto`-nyckel, `kalla` = handlarens namn och ort, `url` till handlarens sida) – det är det som gör jämförelsen värdefull. Samma krav som alltid: verifierat pris, 36 mån, nypris.
- Ny modell: lägg till `"<foto>": "<Modellnamn>"` i `MODELLNAMN`. Ny ort: lägg till den i `ORT`, `ORTREGLER` och `LAN` (län).
- build.py skapar modellsidorna och sitemap automatiskt. Publicera nya/ändrade modellsidor till artefakten.

## Nya delar (12 nov 2026) – rör inte logiken, bara datan
- `kalla/build.py` läser all data ur app.js via `kalla/dump.js` (Node). `kalla/marken.json` och `site/prishistorik.js` skapas automatiskt – ändra dem aldrig för hand.
- `kalla/prishistorik.json` fylls på vid varje bygge med lägsta faktiska månadskostnad per modell för datumet i `const KONTROLL`. **Uppdatera därför alltid KONTROLL före bygget, och committa prishistorik.json.** Radera aldrig filen.
- Nya sidor byggs automatiskt: kategorisidor (`privatleasing-elbil/-laddhybrid/-hybrid/-bensin/-suv/-kombi/-smabil/-under-3000/-under-4000.html`, `billigaste-privatleasing.html`), `jamfor-bilar.html`, `rakna.html`, `sa-jamfor-vi.html`. Sidtitlarna får aktuell månad automatiskt.
- Ny modell: lägg också till bildnyckeln i rätt rad i `KAROSS` (SUV, Kombi, Småbil, Halvkombi/sedan) i kalla/app.js.
- "Faktisk månadskostnad" = (hyra + avgifter + obligatorisk försäkring) × 36 + uppläggning + insats, delat på 36. Det är den som rangordnar. Ändra inte det.
- Efter bygget: publicera alla ändrade filer i `site/` (även nya html-sidor och `prishistorik.js`) och pusha zip till `strato-paket`.

## Hastighet (12 nov 2026)
- build.py skapar WebP-bilder (`bilder/<namn>-480.webp` och `-960.webp`) av varje jpg, och sätter `?v=<version>` på js/css. Kräver Pillow. Publicera även nya .webp-filer.
- build.py slår ihop all kod till `site/paket.js` (en fil i stället för fem). Sidorna laddar bara den – publicera alltid `paket.js` tillsammans med html-filerna.
- `site/.htaccess` slår på komprimering och lång cache för js/css/bilder – ändra den inte. `konfig.js` laddas inte längre.

## Kakor och mätning (13 nov 2026)
- `site/samtycke.js` innehåller kakrutan och Eriks ID:n (objektet `SPARNING`; Google Analytics `G-LX38W0PK9Q` är påslaget, övriga tomma = avstängda). **Ändra aldrig ID:na och skriv aldrig över filen.** Inget får laddas från andra företag utanför den filen – allt sådant kräver besökarens samtycke.
- Slås fler tjänster på (Ads, Meta, TikTok, AdSense) måste integritetspolicyn uppdateras samtidigt. Prisbevakningen (`site/bevaka.php`, formuläret på modellsidorna) är live från 4 dec 2026: dubbel opt-in, adresserna i `data/bevakning.json` på servern (aldrig i repot), jämför mot `prishistorik.js` en gång per dygn. Ändra inte reglerna (bekräftelse, avslutslänk, radering efter 7 dagar/12 månader) och lägg aldrig till nyhetsbrev utan samtycke och uppdaterad integritetspolicy.
- Nya bilbilder: se punkt 4 under Daglig körning (tillverkarnas bilder). Det gamla friläggningsflödet i `verktyg/bildflode/` används inte längre.

## Konto och kontakt med säljare (16 nov 2026)
- `site/konto.php`: Mina sidor. Inloggning med e-postlänk (inga lösenord), sparade bilar, kontakthistorik, radera konto. Data i `data/konto-<slump>/` på servern – **aldrig i repot**, och data/ ska aldrig skrivas över av zip-paketet.
- `kalla/saljare.json` = säljarnas telefon och e-post som de själva visar i sina annonser (nyckel: Bilweb-säljarens namn, Hedin "Hedin Automotive <ort>|<märke>"). build.py gör `site/saljare.js` och lägger den i paket.js.
- Nya säljare i den dagliga körningen: kör `verktyg/skord_kontakt.py '<json-lista med befintliga nycklar>'` i sandlådan, för över kontakt.tsv som gzip-PNG och kör `python3 verktyg/gen_kontakt.py kontakt.tsv kalla/saljare.json`. Säljare utan kontakt får knappen "Till erbjudandet" som förut.
- Samtal, sms och mejl öppnas i besökarens egen telefon/e-post – sidan skickar inget till säljarna.

## Regler
- Topp 5 (`const TOPP`) = Sveriges mest privatleasade modeller. Kontrollera statistiken en gång i månaden.
- Mercedes-Benz.se och tesla.com blockerar automatiska webbläsare – kontrollera via WebSearch och återförsäljare.
- Peugeot via Ayvens har obligatorisk försäkring 395 kr/mån (fältet `forsakring`).
- Ändra aldrig beräkningsmetoden (andel av nypris på 36 mån) utan att användaren bett om det. Märket "Mycket bra/Bra/OK/Dyrt" visas inte längre på sidan (borttaget 24 nov 2026 på Eriks begäran) – lägg inte tillbaka det.
- Ändra inte design, logotyp, sidstruktur eller texter – bara data. Ta inte bort bildkällorna.
- `site/statistik.php` (användarens privata statistiksida med hemlig nyckel) ligger medvetet inte i repot, som är publikt. Lägg aldrig in den.
- `site/oversikt.php` (22 nov 2026) är Eriks statistiksida som går ut med vanliga zip-paketet. Den innehåller bara SHA-256 av nyckeln, aldrig själva nyckeln – skriv aldrig in nyckeln i repot, i commit-meddelanden eller i rapporter. Öppnas med `oversikt.php?nyckel=…`.

## IndexNow (gratis snabbindexering hos Bing, DuckDuckGo, Ecosia m.fl., från 19 nov 2026)
- `site/57ef8e3003528ddc515d27fd5530262d.txt` är nyckelfilen och `site/indexnow.php` skickar alla adresser i sitemap.xml. Ta inte bort dem.
- Efter varje uppladdning till Strato: öppna `https://jamforprivatleasing.se/indexnow.php?k=addd4b77d576202b9419a55f` (svaret ska vara 200 eller 202). **Från 25 dec 2026 hämtar servern nya versioner själv** (`site/hamta.php`, startas av besökare via `bevaka.php?kor=1`, högst var tionde minut) och meddelar sökmotorerna. Ingen dator och inga länkar behövs. Allt som pushas till `strato-paket` går alltså live: pusha dit bara godkända versioner. Nya funktioner och designändringar förhandsvisas först och pushas dit först när Erik skrivit "kör".
- Gör ALLTID paketet med `bash verktyg/packa.sh <mapp med grenen strato-paket>` och pusha `jamforprivatleasing.zip` och `version.json` i samma commit. Utan rätt kontrollsumma i version.json läggs inget ut. Testa med `python3 verktyg/test_hamta.py` om hamta.php ändras.
- Läget syns på https://jamforprivatleasing.se/hamta.php. Vid fel som varar mer än tre timmar mejlar servern kontakt@. Reserv: uppdateringssidan på servern.

## Leasinghjälp (12 dec 2026, Eriks betaltjänst – gratis pilot just nu)
- `leasinghjalp.html` (byggs av build.py) + `site/leasinghjalp.php`: kunden fyller i behov, uppdraget sparas i `data/leasinghjalp/` på servern (aldrig i repot) och mejlas till kontakt@. Erik öppnar arbetsverktyget `leasinghjalp.php?nyckel=…`, väljer tre alternativ ur `site/erbjudanden.json` (byggs av build.py), får färdiga mejl till handlarna och skickar rapporten (`leasinghjalp.php?r=<token>`).
- Paket: Bas 295 kr (rapport inom 72 h vardagar), Premium 995 kr (offerter från handlare, rapport inom 48 h vardagar). Kundens namn och kontaktuppgifter lämnas aldrig till handlare utan kundens ja. Uppdrag raderas efter 12 månader; kunden kan radera själv.
- Ändra inte de reglerna, och lägg inte in betalning utan att Erik bett om det.
- Testperiod (12 dec): Leasinghjälp kräver inbjudningslänk `leasinghjalp.html?inbjudan=<kod>`. Koden finns bara hos Erik; i repot ligger bara dess SHA-256 (`INBJUDAN_SHA256` i leasinghjalp.php). Sidan är noindex, utanför sitemap och olänkad. Skriv aldrig koden i repot.

## Ny design (21 dec 2026, Eriks beslut)
- Mörk topp (#0F1B2D), ljusgrå sida (#EDF0F4), vita kort, gult (#F5C431) bara för det billigaste. Ligger sist i `kalla/stil.css` under "NY DESIGN" och vinner över äldre regler; mörkt läge har egna färger.
- Startsidan: "Billigast just nu" (heropanel_html i build.py) – billigaste erbjudandet per modell med känd körsträcka och kända avgifter.
- Modellsidan: "Vilken X vill du ha?" – drivmedel → utrustning → körsträcka i en ruta (nivåns namn ur annonsen, ordnat efter lägsta pris; påstå inte att det är utrustningsordning; "Ej angivet" för annonser utan nivå). Jämför aldrig ett prisspann mellan olika utrustningsnivåer – Erik: billigaste har ofta noll utrustning och dyraste max.
- Stort pris på korten = faktisk kostnad (insats + avgifter utslagna), annonspriset i liten text under. Skriv ALDRIG "allt inräknat"/"alla avgifter" när `avgokand` är satt (117 av 189 modeller 21 dec) – `prisInnehall()` i app.js och `modellhuvud()` i build.py väljer rätt text.
- Modellsidans topp byggs av `modellhuvud()`; erbjudandena ska börja inom ca 800 px i mobilen. Kategorisidor: listan först, topptabellen efter.

## Google-städning (21 dec 2026)
- **Jämförelsesidor "X eller Y":** bara `FASTA_PAR` i build.py byggs (de som fått visningar i Search Console). Alla andra adresser skickas med 301 till `jamfor-bilar.html?m=X,Y`. Reglerna mellan `# >>> byggs av build.py` och `# <<< build.py` i site/.htaccess skrivs vid varje bygge – ändra dem inte för hand.
- **Modeller som försvinner:** build.py bygger automatiskt en sida "inga erbjudanden just nu" (namnen sparas i kalla/modellnamn.json) så att gamla priser aldrig ligger kvar. Sidorna är inte med i sajtkartan. Commita modellnamn.json.
- **Sajtkartan:** lastmod = dagen då modellens lägsta pris eller antal erbjudanden senast ändrades (tidigast `MALLDATUM`). Sätt inte dagens datum på allt.
- Startsidan länkas som `./` eller `/`, aldrig `index.html`.
- **Lägre annons utan körsträcka:** från-priset bygger bara på annonser där körsträckan står. Finns en billigare annons utan körsträcka visas den som "Lägre annons" på modellsidan och i listorna. Den får aldrig bli från-pris eller Billigast. (I erbjudanden.json betyder `mo` = körsträckan är OKÄND.)
- **Modellsidornas rubriker i Google (21 dec 2026):** "<namn> privatleasing – leasing från X kr/mån (månad)". Folk söker både "leasing" och "privatleasing". `helnamn()` ger "MG4", inte "MG MG4". MG 4 EV Urban och MG4 är samma sida (privatleasing-mg-mg4.html).

## Versioner (22 dec 2026)
- `tolkaVersion()` och `samordnaVersioner()` i kalla/app.js läser säljarens rubrik (`b.rubrik`) och annonsens adress och räknar ut drivmedel, utrustning (`niva`), batteri/motor (`motor`), `awd`, `vaxel`, kaross och säten. `b.modell` blir ett enhetligt namn. Bara det som står i annonsen används. Nya utrustningsnamn läggs till i `VNIVA` per märke, i rätt ordning (längre namn först).
- Kombi/kupé som säljaren lagt under fel modell flyttas i början av MODELLER-loopen. Karosstyp per modell: `KAROSSMODELL` (vinner över `KAROSS`). Ny modell utan karosstyp hamnar inte i någon kategori – kontrollera med `ka` i site/erbjudanden.json.
- Likadana bilar hos samma säljare till samma pris visas som ett kort ("6 likadana bilar").
- **En bil = ett namn:** hästkrafter står i namnet bara när de skiljer versioner åt (annars som egen uppgift på kortet), växellåda bara på bensin/diesel (hybrider och laddhybrider är alltid automat, utom Suzuki). Peugeot och Citroën med elmotor skrivs e-3008, e-C3 Aircross.
- Drivmedel som säljarna ofta skriver fel rättas i `tolkaVersion()`, med skälet i koden (Tayron R-Line SWE = laddhybrid, Volvo "Hybrid" = mildhybrid). Hos Hedin: "Hybrid" till exakt samma pris som en mildhybrid i samma modell räknas som mildhybriden.
- Korttidsleasing och begagnat får namn, drivmedel och bild av samma regler i dump.js. json-filerna ändras aldrig.
- Erbjudanden vars slutdatum har passerat tas bort i app.js (sista dagen räknas som giltig).
- `verktyg/kontroll.py` körs sist i varje bygge och skriver `VARNING` i loggen (kaross, bild, pris under 60 % eller över 200 % av medianen, dubbla annonser, okänt drivmedel, dubblettmodeller, adress, slutdatum, kostnad). Gå igenom varningarna i den dagliga körningen. `verktyg/granska.py [modell]` listar hur rubrikerna har tolkats – kör den efter ändringar i `tolkaVersion()`.
- Fordonsskatt visas med belopp bara för elbilar (360 kr/år, Transportstyrelsen, kontrollerat 22 dec 2026) och räknas aldrig in i rangordningen. Kontrollera beloppet vid årsskiftet.
- `kampanjer.html` visar bara erbjudanden med känt nypris, så priset där kan vara ett annat erbjudande än det billigaste på modellsidan (t.ex. Dacia Sandero 2 078 mot 2 077 kr: aviavgift 60 mot 59 kr).
- Byter en modell adress: lägg 301 i site/.htaccess, flytta historiken i prishistorik.json och lägg till namnet i `NAMNBYTEN` i site/bevaka.php.

## Filter, adresser och säkerhet (22 dec 2026)
- Filtren på listsidorna skrivs i adressen (`?q=&driv=&marke=&max=&mil=&rackvidd=&sort=&kaross=&lan=&visa=`), så att länkar går att dela och bakåtknappen fungerar. Sökningen (`sokTraff`) tål "id4", "ID.4", "citroen", "vw".
- Byter en modell adress: lägg också till namnet i `BYTTNAMN` i kalla/app.js (gamla jämförelselänkar och sparade bilar). Skriver build.py "FEL I .HTACCESS" pekar en 301-regel bort från en sida som finns (slinga) eller till en som saknas – rätta före publicering.
- `site/stil.css` byggs utan kommentarer och indrag. `site/bestall.php` är avstängd (`PA = false`) – påslagen kunde vem som helst skicka egen text från vår adress.

## Synlighet och prisindex (22 dec 2026)
- **Privatleasingindex** ligger på `prisandringar.html` (+ `privatleasingindex.csv`). `kalla/prisindex.json` fylls på vid varje bygge och ska alltid committas. Gamla dagar räknas aldrig om; radera aldrig filen. Bara modeller som finns båda dagarna jämförs, så nya källor flyttar inte indexet. Ändra inte starten (14 nov 2026 = 100).
- Ändras modellindelningen (alias, kombi flyttas till egen modell) måste modellens gamla rader i prishistorik.json räknas om med den nya indelningen, annars visar indexet prisändringar som aldrig hänt. Gjort 22 dec 2026 för sju modeller (19–24 nov saknas för dem).
- Försvinner ett helt märke byggs märkessidan som "inga erbjudanden just nu". Skriver build.py "GAMLA SIDOR SOM INTE BYGGS LÄNGRE" ligger en sida kvar med gamla priser: lägg en 301 eller bygg den.
- Nya sidor: `forsta-forhojd-hyra.html`, `privatleasing-2000-mil.html` (2 000 och 3 000 mil, bara säljarens egna priser) och `privatleasing-sedan.html` (`SEDANER` i build.py – lägg till nya sedanmodeller där).
- Märkessidorna har tabell över alla modeller och frågor i html:en (`marke_fakta()`). Svar om SUV, 7 säten, fyrhjulsdrift och drivmedel byggs av `urval_faq()`. Dela inte in SUV:ar i kompakt/mellan/stor utan en källa för bilarnas mått.
- `billigast()` skriver själv ut när annonsen saknar avgifter. FAQPage på `fragor.html` byggs av den synliga texten.
- `sida()` kortar långa titlar och beskrivningar. `robots.txt` släpper in sökmotorer och AI-tjänster – ta inte bort det.

## Annonsrutor (22 dec 2026)
- `ANNONSER` i site/affiliate.js: en rad per kategori (forsakring, laddbox, elavtal, dack) med `namn` och `lank` (spårningslänk, https). Tomt = inget syns. Erik skickar länken, Claude klistrar in den och bygger om (koden ligger i paket.js, så det räcker inte att ändra affiliate.js på servern).
- Platserna är `<div data-annons="kategori">` (ruta) och `<span data-annons-lank="kategori">` (textlänk) i build.py och app.js. Rutan är alltid märkt "Annons", har `rel="sponsored"` och är aldrig gul. Annonser ändrar aldrig ordning eller priser.
- Klick räknas som `annons` i stat.php (visas i oversikt.php), aldrig som klick till en säljare.
- Ingen kategori för lån eller kredit utan att Erik har tagit reda på vad Finansinspektionen kräver (ny konsumentkreditlag 20 nov 2026).

## Infosidor och utseende (22 dec 2026)
- `om-oss.html`, `villkor.html`, `integritetspolicy.html` och `404.html` **byggs nu av build.py**. Texten ligger i `kalla/info/<sida>.html` (titel, beskrivning och rubrik i kommentarerna överst). Ändra där, aldrig i `site/`.
- Sista avsnittet i `kalla/stil.css` ("HANTVERK") styr gemensamma marginaler, frågor, tabeller, bilkort, sidfot och infosidor. Gult används bara för det billigaste. Inga pilar i länktexter (build.py tar bort dem).

## Mina val, smart sökning, frågor och dela (22 dec 2026)
- **Räkna med dina val** (`MINAVAL` i build.py, `VAL` i app.js): körsträcka, försäkring och vinterhjul anges en gång, sparas bara i webbläsaren (`jp_val`) och gäller i listor, på modellsidor och i Jämför bilar. Fler mil räknas bara med säljarens eget pris; saknas det visas "fråga handlaren" och bilen får aldrig placering eller Billigast. Försäkring och vinterhjul är besökarens egna belopp: 0 kr där det ingår enligt annonsen, säljarens pris för vinterhjul går före. Fälten `mil` och `forsakring` ligger här, inte längre under "Fler filter".
- `?mil=` i adressen gäller fortfarande (delade länkar) men ändrar inte det sparade valet.
- **Smart sökning:** `tolkaFraga()` gör "suv under 4000", "elbil göteborg", "7 sits" till filter, `sokForslag()` ger listan på startsidan. Antalet i förslaget räknas med samma regler som `rita()` – ändras reglerna där, ändra också `fragaTraffar()`. Nya ord läggs i `tolkaFraga()`/`FYLLORD`. "7 sits" kräver att annonsen anger sju säten.
- Sökningen rättar stavfel (`rattaOrd()`: bara ord utan siffror, bara när ett enda märke/modell/ort ligger nära), skickar "begagnad", "utan insats", "korttid" och "kampanj" till rätt sida (`AMNEN`) och föreslår närmaste sökning när inget passar (`narmaste()`). "Nollställ mina val" = `data-nollval`.
- **Frågor att ställa:** `saljarFragor()` frågar bara om det som saknas i annonsen. Samma frågor läggs i det färdiga meddelandet i kontaktrutan. Frågerutan skickar inget själv.
- **Dela:** `data-dela="modell|jamforelse|lista"`. Länken innehåller filter och körsträcka, aldrig plats eller belopp.
- Tester: `python3 verktyg/test_funktioner.py` efter bygget (alla ska vara godkända).

## Prisbevakning Plus (22 dec 2026, Eriks betaltjänst, 49 kr en gång för 12 månader)
- `site/plus.php`: köp via Stripe Checkout, kundens sida (obegränsat antal bevakningar, prishistorik, ångerknapp) och Eriks inställningar (`plus.php?installning=1&nyckel=…`). Avstängd tills Erik fyllt i Stripe-nycklar och firmans uppgifter där. Nycklar, org.nr och adress ligger bara i `data/` på servern och får ALDRIG skrivas i repot.
- När den är på är en bevakning per adress gratis (`GRATIS` i bevaka.php). Gamla bevakningar påverkas inte.
- Historiken (`site/prishistorik-lang.json`, stängd i .htaccess) börjar 11 nov 2026. Lova aldrig 12 månader bakåt förrän den finns. `HIST` sparar 400 dagar, sänk aldrig det.
- Delningsbilden är `bilder/dela-jamfora-privatleasing.jpg` (XC60, CC0). Inga urklippta bilar.
