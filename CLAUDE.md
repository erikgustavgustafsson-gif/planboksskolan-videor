# Plånboksskolan – daglig video (instruktioner för Claude)

TikTok-kontot **@planboksskolan** ("Skolan du aldrig fick om pengar – ny lektion varje dag") publicerar en kort video om svensk privatekonomi varje dag, helt automatiskt. Det här repot innehåller videomallen, alla färdiga videor och en logg över publicerade ämnen.

## Fasta uppgifter
- **Metricool brandId:** `7817087` (tidszon Europe/Stockholm, TikTok-konto planboksskolan)
- **ElevenLabs-röst:** `voice_id 6eknYWL7D5Z4nRkDy15t`, modell `eleven_v4`, `generations_count: 1`
- **Publika filer:** `https://raw.githubusercontent.com/erikgustavgustafsson-gif/planboksskolan-videor/main/<sökväg>`

## Arbetsgång för en daglig körning
A. **Daglig analys först (varje körning, även om kön inte är tom).** Målet är fler visningar och följare – data styr ämnesvalet, även om det betyder att byta format eller genre.
   1. Hämta statistik med Metricool `getAnalyticsDataByMetrics` (brandId 7817087, `from` 2026-10-25T00:00:00+01:00, `to` i dag 23:59):
      - per video: `["TKPO02","TKPO03","TKPO05","TKPO06","TKPO07","TKPO08","TKPO09","TKPO10","TKPO13","TKPO15"]` (tid i UTC, url → video-id efter `/video/`, beskrivning, sek, visningar, likes, kommentarer, delningar, andel sett klart, snittittartid)
      - konto: `["TKEV07","TKEV08"]` (följare, nya följare per dag)
   2. Spara som `statistik/data/<YYYY-MM-DD>.json` i samma format som tidigare filer (`falt`, `rader`, `foljare`). Om `TKPO13`/`TKPO15` börjar ge värden: lägg till dem som fält och i `analys.py`.
   3. Lägg till nya video-id:n i `statistik/kategorier.json` (titel + kategori; matcha mot `publicerat.md` och specens `kategori`). Ny typ av video = ny kategori, förklara den under `_forklaring`.
   4. Kör `python3 statistik/analys.py statistik/data/<YYYY-MM-DD>.json` → skriver `statistik/rapport.md` och `statistik/videor.csv`.
   5. Uppdatera `statistik/lardomar.md`: nuläget, "vad nästa video ska göra" och experimentloggen (fyll i utfall för experiment som är minst 3 dagar gamla). Skriv bara det siffrorna stöder.
   6. Regler för att ändra inriktning: en kategori/genre vars median är ≥ 1,5 × kontots median efter minst 3 videor blir ett "utnyttja"-ämne. En kategori under 0,9 efter minst 4 videor slutar vi göra (utom som enstaka experiment). Ca 5 av 7 videor utnyttjar det som fungerar, ca 2 av 7 är experiment med nya format eller genrer.
   7. Genrebyte inom pengar, ekonomi, bolag, konsument och karriär får göras automatiskt. Pekar data mot en genre helt utanför pengar (så att kontonamnet/bion inte längre stämmer), föreslå det för Erik i rapporten i stället för att byta själv.
   8. Ta med 2–3 meningar om analysen i slutrapporten (vad gick bäst/sämst senaste dagarna, vad dagens video testar).
0. **Kö först:** om `klara/ko.json` innehåller videor, publicera den första i stället för att göra en ny (hoppa direkt till steg 8 och använd dess `file`, `cover`, `title`, `caption`). Ta sedan bort den ur `ko.json`, flytta filerna till `videor/` och `omslag/`, logga i `publicerat.md`, commit och push. En video med `publish_before` som annars skulle missas går före de andra.
1. **Läs `publicerat.md`** så att ämnet inte upprepas (inte samma ämne de senaste 30 dagarna).
2. **Hitta dagens ämne utifrån `statistik/lardomar.md`.** Avgör först om dagen är "utnyttja" eller "experiment" (se experimentloggen – högst 2 experiment per 7 dagar). Sök på webben efter vad som är aktuellt inom svensk privatekonomi just nu: nya regler och datum, räntebesked, skatter, ISK, sparkonton, bedrägerier, konsumenttips, säsong (lön den 25:e, jul, deklaration osv.), börsen och kända bolag. Vad som fungerar på just det här kontot står i `statistik/lardomar.md` och går före allmänna tumregler. Tumregler att testa mot datan:
   - ett känt namn eller en känd händelse kopplad till tittarens egna pengar ("…och din pension äger aktien")
   - ett avslöjande med en konkret siffra ("butiken höjde priset innan rean")
   - tvärtom-påståenden ("Sluta spara det som blir över")
   - ren myndighetsinfo med ett datum har hittills legat under medianen – ge den en "du förlorar pengar"-vinkel eller välj något annat
3. **Faktakolla varje siffra** mot minst en tillförlitlig källa (myndighet, bank, Riksbanken, Skatteverket, Konsumentverket, större medier). Hittar du ingen säker källa: välj ett annat ämne eller ta bort siffran. Gissa aldrig belopp, räntor eller datum. Inga köp- eller säljråd om enskilda aktier (fakta om vad som hänt går bra).
4. **Skriv specen** `specs/<YYYY-MM-DD>_<slug>.json` enligt `mall/exempel_spec.json`:
   - 5 scener: `hook` → 2–3 av (`cards`, `statement`, `number`) → `cta`. Bakgrunden växlar automatiskt.
   - Lägg till `"kategori"` (från `statistik/kategorier.json`) och, för experiment, `"experiment": true` och `"hypotes"` (en mening: vad vi testar och varför). Lägg samtidigt till experimentet i experimentloggen i `statistik/lardomar.md`.
   - All `say`-text tillsammans **230–290 tecken** (≈ 17–22 s). Statistiken visar att längden inte påverkar visningarna, men korta manus sparar ElevenLabs-credits. Siffror skrivs med ord i `say` ("tiotusen kronor") men med siffror i bild.
   - **Det viktigaste ska komma inom 8 sekunder** – inte sist i videon.
   - **Lärdomar:** se `statistik/lardomar.md` (uppdateras dagligen). Hittills: kända bolag/aktier kopplade till tittarens egna pengar och något som händer nu fick ca 2 gånger fler visningar än medianen, och "butiken lurar dig"-avslöjanden med siffra kan slå igenom. Ge aldrig köp- eller säljråd om enskilda aktier – berätta vad som hänt och vad man ska tänka på, och skriv "Inget köp- eller säljråd" i fäst kommentar.
   - **Kroken** (första meningen) ska vara skarp från första ordet: ett påstående, en fråga tittaren känner igen sig i, eller en siffra. Aldrig "Om du …" eller vaga "förmodligen".
   - Texter i bild: korta (max ~22 tecken per rad i `big`/`highlight`, ~28 i `lines`).
   - Fyll i `title` (krävs av TikTok), `caption` (kort text + fråga till tittarna + högst 5 hashtags inkl. #plånboksskolan), `pinned_comment`, `sources` (URL:er) och `cover`.
   - Avsluta `cta`-scenens `say` med "…och följ Plånboksskolan." när det ryms.
5. **Röst:** skapa ett ElevenLabs-flow "Plånboksskolan – <titel>", kör `creative_generate_speech` med alla `say`-stycken separerade av en tom rad, vänta ~25 s, hämta `full_res_url` med `creative_get_generations` och ladda ner med curl till `/tmp/voice.mp3`. Generera inte om i onödan (kostar credits) – högst en gång om rösten blir längre än 29,5 s, då med kortare manus.
6. **Rendera:** `python3 mall/engine.py specs/<fil>.json /tmp/voice.mp3 /tmp/out` (kräver Pillow, numpy, ffmpeg och typsnittet Inter Display; installera vid behov). Titta på 3 bildrutor (krok, mitten, slut) med ffmpeg + Read och rätta text som går utanför bild.
7. **Spara i repot:** kopiera `<slug>.mp4` till `videor/` och `<slug>.jpg` till `omslag/`, lägg till en rad i `publicerat.md` (datum | titel | ämne | källor), commit och push till `main`. Kontrollera att rå-länken till videon svarar 200.
8. **Publicera via Metricool:** `getBestTimeToPostByNetwork` (tiktok, dagens datum) → välj den bästa timmen som ligger minst 20 minuter fram i tiden (finns ingen i dag: om 20 minuter). `createScheduledPost` med `providers: [{"network":"tiktok"}]`, `media: [<rå-länk mp4>]`, `videoThumbnailUrl: <rå-länk jpg>`, `text: caption`, `tiktokData: {title, privacyOption: "PUBLIC_TO_EVERYONE", isAigc: true, autoAddMusic: false}`, `autoPublish: true`.
9. **Rapportera** kort till användaren (på svenska): titel, publiceringstid, källor, och den fästa kommentaren att lägga in.

## Stil
Navy (#16213A) och mint, gul text (#F7C548) med mörk kontur, logga "PLÅNBOKSSKOLAN" överst. Allt detta sköts av `mall/engine.py` och `mall/render.py` – ändra inte färgerna.
