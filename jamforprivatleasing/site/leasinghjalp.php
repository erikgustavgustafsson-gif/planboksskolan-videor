<?php
// Jämföra Privatleasing – Leasinghjälp: kunden beskriver sina behov, vi tar fram tre alternativ och skickar en rapport.
//  POST (från leasinghjalp.html)               -> sparar uppdraget, mejlar kontakt@ och en bekräftelse till kunden
//  ?radera=<token>                             -> kunden raderar sitt uppdrag och sina uppgifter
//  ?r=<token>                                  -> kundens rapport
//  ?nyckel=…                                   -> Eriks lista över uppdrag
//  ?u=<id>&nyckel=…                            -> arbetsverktyget för ett uppdrag (välj alternativ, offerter, skicka rapport)
// Uppgifterna ligger i data/leasinghjalp/ på servern, aldrig i repot. Nyckeln läses från statistik.php (finns bara på servern).
const FRAN = 'kontakt@jamforprivatleasing.se';
const SAJT = 'https://jamforprivatleasing.se/';
const PILOT_MAX = 20;
const INBJUDAN_SHA256 = '58e765ca8597700e0b7c52689b7f7858d005607f2594818841bb1e5c32d97117';   // testperiod: bara den som har inbjudningslänken kan beställa
const NYCKEL_SHA256 = '25ddbd2af0c08ffac804e2956e18934d17fd91364f07f43e7e3f8e396fde84fe';
$MAPP = __DIR__ . '/data/leasinghjalp';
ini_set('display_errors', '0');   // PHP-fel ska till serverns logg, aldrig ut till besökaren
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'HEAD') exit;   // länkkontroller ska inte radera något
foreach ([&$_GET, &$_POST, &$_REQUEST] as &$_in) foreach ($_in as $_k => $_v) if (!is_string($_v) && !in_array($_k, ['k', 'd', 'mast'], true)) unset($_in[$_k]);   // bara bilsort, drivmedel och krav får vara listor
unset($_in);
header('X-Robots-Tag: noindex');
header('Cache-Control: no-store');
header('Referrer-Policy: no-referrer');   // hemliga adresser (rapport, radera, nyckel) ska inte följa med till nästa sida

function mejl($till, $amne, $text) {
  $h = ['From: =?UTF-8?B?' . base64_encode('Jämföra Privatleasing') . '?= <' . FRAN . '>', 'Reply-To: ' . FRAN, 'MIME-Version: 1.0',
        'Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: 8bit'];
  if (getenv('JP_TEST')) { file_put_contents(getenv('JP_TEST'), "TILL: $till\nÄMNE: $amne\n$text\n-----\n", FILE_APPEND); return true; }
  return @mail($till, '=?UTF-8?B?' . base64_encode($amne) . '?=', $text, implode("\r\n", $h), '-f' . FRAN);
}
function e($t) { return htmlspecialchars((string)$t, ENT_QUOTES, 'UTF-8'); }
function kr($n) { return number_format((float)$n, 0, ',', ' ') . ' kr'; }
function svar($ok, $text) { header('Content-Type: application/json; charset=utf-8'); echo json_encode(['success' => $ok, 'message' => $text], JSON_UNESCAPED_UNICODE); exit; }
function las($fil) { return is_file($fil) ? (json_decode((string)file_get_contents($fil), true) ?: null) : null; }
function skriv($fil, $d) {
  @mkdir(dirname($fil), 0750, true);
  if (!file_exists(__DIR__ . '/data/.htaccess')) @file_put_contents(__DIR__ . '/data/.htaccess', "Require all denied\nDeny from all\n");
  $ut = json_encode($d, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT | JSON_INVALID_UTF8_SUBSTITUTE);
  return $ut !== false && file_put_contents($fil, $ut, LOCK_EX) !== false;
}
function admin_ok() {
  $n = (string)($_REQUEST['nyckel'] ?? '');
  preg_match("/NYCKEL\s*=\s*'([A-Za-z0-9]+)'/", (string)@file_get_contents(__DIR__ . '/statistik.php'), $m);
  return $n !== '' && (hash_equals(NYCKEL_SHA256, hash('sha256', $n)) || (!empty($m[1]) && hash_equals($m[1], $n)));
}
function alla($mapp) {
  $ut = [];
  foreach (glob($mapp . '/u-*.json') ?: [] as $f) {
    $d = las($f); if (!$d) continue;
    if (time() - ($d['skapad'] ?? 0) > 365 * 86400) { if (!empty($d['rapport'])) @unlink($mapp . '/r-' . basename($d['rapport']) . '.json'); @unlink($f); continue; }   // raderas efter 12 månader
    $ut[] = $d;
  }
  usort($ut, fn($a, $b) => ($b['skapad'] ?? 0) <=> ($a['skapad'] ?? 0));
  return $ut;
}
function sida($titel, $inne, $extra = '') {
  echo '<!DOCTYPE html><html lang="sv"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>' . e($titel) . '</title>'
     . '<style>body{margin:0;font-family:Inter,system-ui,sans-serif;background:#F3F5F8;color:#0F2138;line-height:1.5}main{max-width:900px;margin:0 auto;padding:24px 16px 60px}'
     . 'h1{font-size:28px;margin:8px 0 6px}h2{font-size:20px;margin:28px 0 10px}a{color:#1F7A6B}.kort{background:#fff;border:1px solid #D9E2EA;border-radius:16px;padding:16px 18px;margin:12px 0}'
     . '.liten{font-size:13px;color:#5B6478}.knapp{display:inline-block;min-height:44px;padding:10px 18px;border-radius:12px;border:0;background:#0F2138;color:#fff;font:inherit;font-weight:700;text-decoration:none;cursor:pointer}'
     . '.knapp.ljus{background:#fff;color:#0F2138;border:1.5px solid #CBD3DE}.gul{background:#F5C431;color:#0F2138;padding:1px 8px;border-radius:6px;font-weight:700}'
     . 'table{width:100%;border-collapse:collapse;font-size:14px}td,th{text-align:left;padding:6px 8px;border-bottom:1px solid #E6ECF2;vertical-align:top}'
     . 'input,textarea,select{font:inherit;font-size:15px;padding:8px 10px;border:1px solid #CBD3DE;border-radius:10px;box-sizing:border-box;width:100%}'
     . '.alt{display:grid;grid-template-columns:160px 1fr;gap:16px}.alt img{width:100%;border-radius:12px;aspect-ratio:4/3;object-fit:cover;background:#E6ECF2}'
     . '@media(max-width:600px){.alt{grid-template-columns:1fr}}' . $extra . '</style></head><body><main>'
     . '<p><a href="' . SAJT . '"><b>Jämföra</b> privatleasing</a></p>' . $inne . '</main></body></html>';
  exit;
}
$BEHOV_NAMN = ['litet' => 'Lite – mest pendling', 'normalt' => 'Normalt', 'stort' => 'Mycket – barnvagn, hund eller semesterpackning'];
$NAR_NAMN = ['snarast' => 'Så snart som möjligt', '3man' => 'Inom 3 månader', 'ingen' => 'Spelar ingen roll'];
$MAST_NAMN = ['dragkrok' => 'Dragkrok', 'fyrhjulsdrift' => 'Fyrhjulsdrift', 'automat' => 'Automatlåda', 'isofix' => 'Plats för barnstolar', 'rackvidd' => 'Lång räckvidd'];
function behov_text($u) {
  global $BEHOV_NAMN, $NAR_NAMN, $MAST_NAMN;
  $r = ['Paket' => $u['paket'] === 'premium' ? 'Premium' : 'Bas', 'Högst per månad' => kr($u['budget']) . ' allt inräknat',
        'Kontantinsats' => $u['insats'] ? kr($u['insats']) : 'Ingen', 'Körsträcka' => number_format($u['mil'], 0, ',', ' ') . ' mil/år',
        'Säten' => $u['saten'] . ' säten', 'Utrymme' => $BEHOV_NAMN[$u['utrymme']] ?? '',
        'Bilsort' => $u['k'] ? implode(', ', $u['k']) : 'Alla', 'Drivmedel' => $u['d'] ? implode(', ', $u['d']) : 'Alla',
        'Ladda hemma' => ['ja' => 'Ja', 'nej' => 'Nej', 'vet' => 'Vet inte än'][$u['ladd']] ?? '',
        'Måste ha' => $u['mast'] ? implode(', ', array_map(fn($x) => $MAST_NAMN[$x] ?? $x, $u['mast'])) : '–',
        'Bil i tankarna' => $u['bil'] ?: '–', 'Var' => $u['lan'] . ($u['ort'] ? ', ' . $u['ort'] : ''), 'När' => $NAR_NAMN[$u['nar']] ?? '', 'Övrigt' => $u['ovrigt'] ?: '–'];
  return $r;
}

// ---------- Kunden raderar sitt uppdrag ----------
if (isset($_GET['radera'])) {
  $t = preg_replace('/[^a-f0-9]/', '', (string)$_GET['radera']);
  foreach (glob($MAPP . '/u-*.json') ?: [] as $f) {
    $d = las($f);
    if ($d && $t !== '' && hash_equals($d['radtoken'], $t)) {
      if ($_SERVER['REQUEST_METHOD'] !== 'POST') sida('Radera ditt uppdrag', '<h1>Radera ditt uppdrag?</h1><p>Vi tar bort ditt uppdrag, rapporten och allt du skrev i formuläret. Det går inte att ångra.</p><form method="post" action="leasinghjalp.php?radera=' . e($t) . '"><button class="knapp">Radera mina uppgifter</button></form>');   // e-postprogram som öppnar länkar själva ska inte radera något
      if (!empty($d['rapport'])) @unlink($MAPP . '/r-' . $d['rapport'] . '.json');
      @unlink($f);
      sida('Raderat', '<h1>Dina uppgifter är raderade</h1><p>Vi har tagit bort ditt uppdrag och allt du skrev i formuläret.</p>');
    }
  }
  sida('Finns inte', '<h1>Hittade inget att radera</h1><p>Uppdraget är redan borttaget eller så är länken fel.</p>');
}

// ---------- Kundens rapport ----------
if (isset($_GET['r'])) {
  $t = preg_replace('/[^a-f0-9]/', '', (string)$_GET['r']);
  $r = $t !== '' ? las($MAPP . '/r-' . $t . '.json') : null;
  if (!$r) { http_response_code(404); sida('Rapporten finns inte', '<h1>Rapporten finns inte</h1><p>Länken är fel eller så har rapporten tagits bort.</p>'); }
  $h = '<h1>Dina tre alternativ, ' . e($r['fornamn']) . '</h1><p class="liten">Rapport från Jämföra Privatleasing, ' . e($r['datum']) . '. Priserna gällde när rapporten skrevs – kontrollera alltid hos säljaren innan du skriver på.</p>';
  if ($r['hej']) $h .= '<div class="kort">' . nl2br(e($r['hej'])) . '</div>';
  foreach ($r['alt'] as $i => $a) {
    $man = $a['offert'] ?: $a['m'];
    $tot = $man * 36 + $a['st'] + $a['ins'];
    $h .= '<div class="kort alt"><div>' . ($a['f'] ? '<img src="' . SAJT . 'bilder/' . e($a['f']) . '-480.webp" alt="' . e($a['mk'] . ' ' . $a['mn']) . '">' : '') . '</div><div>'
        . '<p class="liten">Alternativ ' . ($i + 1) . '</p><h2 style="margin:0 0 4px">' . e($a['mk'] . ' ' . $a['v']) . '</h2>'
        . '<p style="margin:0 0 8px"><span class="gul">' . kr(round($tot / 36)) . '/mån</span> ' . ($a['ao'] && !$a['offert'] ? 'på 36 månader, utan uppläggnings- och aviavgift (står inte i annonsen)' : 'på 36 månader, med insats och avgifter till säljaren inräknade') . ($a['offert'] ? ' (enligt offert)' : '') . '</p>'
        . '<table><tr><td>Säljare</td><td>' . e($a['s']) . ($a['ort'] ? ', ' . e($a['ort']) : '') . '</td></tr>'
        . '<tr><td>Månadshyra</td><td>' . kr($man) . '</td></tr>'
        . ($a['st'] ? '<tr><td>Uppläggningsavgift</td><td>' . kr($a['st']) . '</td></tr>' : '')
        . ($a['ins'] ? '<tr><td>Insats / förhöjd första hyra</td><td>' . kr($a['ins']) . '</td></tr>' : '')
        . ($a['ao'] && !$a['offert'] ? '<tr><td>Avgifter</td><td>Står inte i annonsen – fråga säljaren</td></tr>' : '')
        . '<tr><td>Körsträcka</td><td>' . ($a['mo'] ? 'Fråga säljaren' : number_format($a['mil'], 0, ',', ' ') . ' mil/år') . '</td></tr>'
        . '<tr><td><b>Totalt på 36 månader</b></td><td><b>' . kr($tot) . '</b></td></tr></table>'
        . ($a['not'] ? '<p>' . nl2br(e($a['not'])) . '</p>' : '')
        . '<p><a class="knapp" href="' . e($a['u']) . '" target="_blank" rel="noopener">Se erbjudandet ↗</a></p></div></div>';
  }
  if ($r['tillagg']) $h .= '<h2>Om du kan tänka dig att ändra budgeten</h2><div class="kort">' . nl2br(e($r['tillagg'])) . '</div>';
  $h .= '<h2>Innan du skriver på</h2><div class="kort"><ul><li>Försäkring ingår oftast inte – <a href="' . SAJT . 'bilforsakring-privatleasing.html">så fungerar det</a>.</li><li>Fråga vad övermil kostar och vad som gäller vid återlämning.</li><li>Kolla om avgiften är fast eller rörlig.</li><li><a href="' . SAJT . 'guide.html#checklista">Hela checklistan</a></li></ul>'
      . '<p class="liten">Jämföra Privatleasing är en oberoende jämförelsetjänst. Du tecknar avtalet direkt med säljaren, och inget är bindande förrän du själv har signerat. Frågor? Svara på mejlet eller skriv till ' . FRAN . '.</p></div>';
  sida('Dina tre alternativ', $h);
}

// ---------- Ny beställning från formuläret ----------
if ($_SERVER['REQUEST_METHOD'] === 'POST' && !isset($_POST['atgard'])) {
  if (($_POST['webbplats'] ?? '') !== '') svar(true, 'Tack!');                       // fälla för robotar
  if (!hash_equals(INBJUDAN_SHA256, hash('sha256', (string)($_POST['inbjudan'] ?? '')))) svar(false, 'Leasinghjälp öppnar snart. Just nu kan bara inbjudna testa tjänsten.');
  $s = fn($k, $max = 200) => mb_substr(trim(strip_tags((string)($_POST[$k] ?? ''))), 0, $max);
  $lista = fn($k, $tillatna) => array_values(array_intersect((array)($_POST[$k] ?? []), $tillatna));
  $u = [
    'paket' => ($_POST['paket'] ?? '') === 'premium' ? 'premium' : 'bas',
    'budget' => (int)($_POST['budget'] ?? 0), 'insats' => max(0, (int)($_POST['insats'] ?? 0)),
    'mil' => in_array((int)($_POST['mil'] ?? 0), [1000, 1500, 2000, 2500, 3000], true) ? (int)$_POST['mil'] : 1000,
    'saten' => in_array((int)($_POST['saten'] ?? 5), [4, 5, 7], true) ? (int)($_POST['saten'] ?? 5) : 5,
    'utrymme' => in_array($_POST['utrymme'] ?? '', ['litet', 'normalt', 'stort'], true) ? $_POST['utrymme'] : 'normalt',
    'k' => $lista('k', ['Småbil', 'Halvkombi/sedan', 'Kombi', 'SUV']), 'd' => $lista('d', ['El', 'Laddhybrid', 'Hybrid', 'Bensin', 'Diesel']),
    'ladd' => in_array($_POST['ladd'] ?? '', ['ja', 'nej', 'vet'], true) ? $_POST['ladd'] : 'vet',
    'mast' => $lista('mast', ['dragkrok', 'fyrhjulsdrift', 'automat', 'isofix', 'rackvidd']),
    'bil' => $s('bil', 80), 'lan' => $s('lan', 40), 'ort' => $s('ort', 60),
    'nar' => in_array($_POST['nar'] ?? '', ['snarast', '3man', 'ingen'], true) ? $_POST['nar'] : '3man',
    'ovrigt' => $s('ovrigt', 1500), 'namn' => $s('namn', 80), 'epost' => $s('epost', 120), 'telefon' => $s('telefon', 30),
  ];
  if ($u['budget'] < 1000 || $u['budget'] > 30000) svar(false, 'Skriv hur mycket bilen högst får kosta per månad.');
  if ($u['lan'] === '') svar(false, 'Välj vilket län du bor i.');
  if ($u['namn'] === '') svar(false, 'Skriv ditt namn.');
  if (!filter_var($u['epost'], FILTER_VALIDATE_EMAIL)) svar(false, 'Skriv en giltig e-postadress.');
  if (($_POST['samtycke'] ?? '') !== '1') svar(false, 'Kryssa i rutan så att vi får ta fram alternativ åt dig.');
  // Högst 3 uppdrag per besökare och dygn (räknas på en hash, ingen ip-adress sparas)
  $spar = hash('sha256', date('Y-m-d') . '|' . ($_SERVER['REMOTE_ADDR'] ?? '') . '|lh');
  $antal = 0; foreach (alla($MAPP) as $x) if (($x['spar'] ?? '') === $spar) $antal++;
  if ($antal >= 3) svar(false, 'Du har redan skickat flera förfrågningar i dag. Mejla ' . FRAN . ' om du vill ändra något.');
  $ko = count(alla($MAPP)) >= PILOT_MAX;
  $u += ['id' => date('ymd') . '-' . bin2hex(random_bytes(3)), 'skapad' => time(), 'status' => $ko ? 'kö' : 'ny', 'radtoken' => bin2hex(random_bytes(16)), 'spar' => $spar, 'rapport' => ''];
  if (!skriv($MAPP . '/u-' . $u['id'] . '.json', $u)) svar(false, 'Det gick inte att spara just nu. Försök igen om en stund, eller mejla ' . FRAN . '.');
  $txt = ''; foreach (behov_text($u) as $k => $v) $txt .= $k . ': ' . $v . "\n";
  mejl(FRAN, 'Leasinghjälp: nytt uppdrag (' . ($u['paket'] === 'premium' ? 'Premium' : 'Bas') . ') från ' . $u['namn'],
       "Nytt uppdrag $u[id]" . ($ko ? ' – piloten är full, står i kö' : '') . "\n\n$txt\nKund: $u[namn], $u[epost]" . ($u['telefon'] ? ", $u[telefon]" : '')
       . "\n\nÖppna arbetsverktyget: " . SAJT . "leasinghjalp.php?u=$u[id]&nyckel=DIN_NYCKEL (samma nyckel som statistiken)\n");
  // Kundens fria text skickas inte tillbaka: adressen är inte bekräftad, och annars kunde formuläret användas för att mejla egen text till andra
  $fornamn = mb_substr(preg_replace('/[^\p{L}\-]/u', '', explode(' ', $u['namn'])[0]) ?? '', 0, 20);
  $lan = ['Blekinge', 'Dalarna', 'Gotland', 'Gävleborg', 'Halland', 'Jämtland', 'Jönköping', 'Kalmar', 'Kronoberg', 'Norrbotten', 'Skåne', 'Stockholm', 'Södermanland', 'Uppsala', 'Värmland', 'Västerbotten', 'Västernorrland', 'Västmanland', 'Västra Götaland', 'Örebro', 'Östergötland'];
  $ktxt = ''; foreach (behov_text(['bil' => '', 'ort' => '', 'ovrigt' => '', 'lan' => in_array($u['lan'], $lan, true) ? $u['lan'] : 'Ditt län'] + $u) as $k => $v) if ($v !== '–') $ktxt .= $k . ': ' . $v . "\n";
  $gick = mejl($u['epost'], 'Vi har fått din förfrågan – Leasinghjälp',
       "Hej $fornamn!\n\nTack! Vi har fått dina behov och börjar leta.\n\n$ktxt\n"
       . ($ko ? "Piloten är full just nu, så du står i kö. Vi hör av oss så fort det är din tur.\n\n"
              : ($u['paket'] === 'premium' ? "Du får rapporten med tre alternativ inom 48 timmar (vardagar). Vi kan ringa dig för en kort genomgång om du vill.\n\n" : "Du får rapporten med tre alternativ inom 72 timmar (vardagar).\n\n"))
       . "Vi lämnar aldrig ut ditt namn eller dina kontaktuppgifter till en handlare utan att fråga dig först.\n\n"
       . "Vill du ångra dig? Radera ditt uppdrag och dina uppgifter här:\n" . SAJT . "leasinghjalp.php?radera=$u[radtoken]\n\nVänliga hälsningar\nJämföra Privatleasing\n" . SAJT);
  if (!$gick) svar(true, 'Tack! Vi har fått din förfrågan, men bekräftelsen gick inte att mejla. Kontrollera att adressen ' . $u['epost'] . ' stämmer. Är den fel, skriv till ' . FRAN . '.');
  svar(true, $ko ? 'Tack! Piloten är full just nu, så du står i kö – vi har skickat en bekräftelse till din e-post.' : 'Tack! Vi har skickat en bekräftelse till din e-post och börjar leta efter dina tre alternativ.');
}

// ---------- Allt nedan är Eriks arbetsverktyg ----------
if (!admin_ok()) { http_response_code(404); exit('Sidan finns inte.'); }
$N = e($_REQUEST['nyckel']);

if (($_POST['atgard'] ?? '') === 'rapport') {           // skicka rapporten till kunden
  $id = preg_replace('/[^a-z0-9-]/', '', (string)($_POST['u'] ?? ''));
  $u = las($MAPP . '/u-' . $id . '.json'); if (!$u) svar(false, 'Uppdraget finns inte.');
  $alt = json_decode((string)($_POST['alt'] ?? '[]'), true) ?: [];
  if (count($alt) < 1 || count($alt) > 3) svar(false, 'Välj ett till tre alternativ.');
  $falt = ['k', 'mk', 'mn', 'v', 'f', 's', 'ort', 'u', 'm', 'st', 'ins', 'mil', 'mo', 'ao', 'offert', 'not'];
  $alt = array_map(fn($a) => array_intersect_key(array_merge(array_fill_keys($falt, ''), $a), array_flip($falt)), $alt);
  foreach ($alt as &$a) { foreach (['m', 'st', 'ins', 'mil', 'offert'] as $n) $a[$n] = (int)$a[$n]; $a['mo'] = !empty($a['mo']); $a['ao'] = !empty($a['ao']);
    if (!preg_match('#^https://#', $a['u'])) $a['u'] = SAJT; $a['f'] = preg_replace('/[^a-z0-9_-]/i', '', (string)$a['f']); $a['not'] = mb_substr((string)$a['not'], 0, 800); } unset($a);
  $token = $u['rapport'] ?: bin2hex(random_bytes(16));
  skriv($MAPP . '/r-' . $token . '.json', ['fornamn' => explode(' ', $u['namn'])[0], 'datum' => date('j') . ' ' . ['jan', 'feb', 'mar', 'apr', 'maj', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'][date('n') - 1] . ' ' . date('Y'), 'alt' => $alt,
        'hej' => mb_substr((string)($_POST['hej'] ?? ''), 0, 2000), 'tillagg' => mb_substr((string)($_POST['tillagg'] ?? ''), 0, 2000)]);
  $u['rapport'] = $token; if (!skriv($MAPP . '/u-' . $id . '.json', $u)) svar(false, 'Det gick inte att spara. Inget är skickat till kunden.');
  $lank = SAJT . 'leasinghjalp.php?r=' . $token;
  if (($_POST['skicka'] ?? '') === '1') {
    $gick = mejl($u['epost'], 'Dina tre alternativ – Leasinghjälp', 'Hej ' . explode(' ', $u['namn'])[0] . "!\n\nNu är din rapport klar. Där ser du tre alternativ som passar dina behov, med hela kostnaden på 36 månader:\n\n$lank\n\n"
         . "Har du frågor, eller vill du att vi tar kontakt med någon av säljarna åt dig? Svara bara på det här mejlet.\n\nVänliga hälsningar\nJämföra Privatleasing");
    if (!$gick) svar(false, 'Rapporten är sparad, men mejlet till kunden gick inte att skicka. Försök igen om en stund.');
    $u['status'] = 'skickad'; $u['skickad'] = time(); skriv($MAPP . '/u-' . $id . '.json', $u);
    svar(true, 'Rapporten är skickad till kunden. Länk: ' . $lank);
  }
  svar(true, 'Rapporten är sparad (inte skickad). Förhandsgranska: ' . $lank);
}
if (($_POST['atgard'] ?? '') === 'status') {
  $id = preg_replace('/[^a-z0-9-]/', '', (string)($_POST['u'] ?? ''));
  $u = las($MAPP . '/u-' . $id . '.json'); if (!$u) svar(false, 'Uppdraget finns inte.');
  $u['status'] = in_array($_POST['status'] ?? '', ['ny', 'pågår', 'väntar på offert', 'skickad', 'klar', 'kö'], true) ? $_POST['status'] : $u['status'];
  skriv($MAPP . '/u-' . $id . '.json', $u); svar(true, 'Status: ' . $u['status']);
}

if (!isset($_GET['u'])) {                               // listan
  $h = '<h1>Leasinghjälp – uppdrag</h1><p class="liten">Pilot: ' . count(alla($MAPP)) . ' av ' . PILOT_MAX . ' platser. Uppdrag raderas automatiskt efter 12 månader.</p>';
  $rader = '';
  foreach (alla($MAPP) as $u) $rader .= '<tr><td>' . date('j/n H:i', $u['skapad']) . '</td><td><a href="?u=' . e($u['id']) . '&nyckel=' . $N . '">' . e($u['namn']) . '</a></td><td>' . ($u['paket'] === 'premium' ? '<span class="gul">Premium</span>' : 'Bas') . '</td><td>' . kr($u['budget']) . '/mån</td><td>' . e($u['lan']) . '</td><td>' . e($u['status']) . '</td></tr>';
  sida('Leasinghjälp – uppdrag', $h . '<div class="kort"><table><tr><th>Inkom</th><th>Kund</th><th>Paket</th><th>Budget</th><th>Län</th><th>Status</th></tr>' . ($rader ?: '<tr><td colspan="6">Inga uppdrag än.</td></tr>') . '</table></div>');
}

// ---------- Arbetsverktyget för ett uppdrag ----------
$id = preg_replace('/[^a-z0-9-]/', '', (string)$_GET['u']);
$u = las($MAPP . '/u-' . $id . '.json');
if (!$u) sida('Finns inte', '<h1>Uppdraget finns inte</h1><p><a href="?nyckel=' . $N . '">Till listan</a></p>');
$beh = ''; foreach (behov_text($u) as $k => $v) $beh .= '<tr><td>' . e($k) . '</td><td>' . e($v) . '</td></tr>';
$h = '<p><a href="?nyckel=' . $N . '">← Alla uppdrag</a></p><h1>' . e($u['namn']) . ' <span class="liten">' . e($u['id']) . '</span></h1>'
   . '<p class="liten">' . e($u['epost']) . ($u['telefon'] ? ' · ' . e($u['telefon']) : '') . ' · inkom ' . date('j/n H:i', $u['skapad']) . ($u['rapport'] ? ' · <a href="?r=' . e($u['rapport']) . '" target="_blank">rapporten</a>' : '') . '</p>'
   . '<p><label class="liten">Status <select id="status" style="width:auto">' . implode('', array_map(fn($s) => '<option' . ($s === $u['status'] ? ' selected' : '') . '>' . $s . '</option>', ['ny', 'pågår', 'väntar på offert', 'skickad', 'klar', 'kö'])) . '</select></label></p>'
   . '<div class="kort"><table>' . $beh . '</table></div>'
   . '<h2>1. Välj tre alternativ</h2><p class="liten">' . ($u['insats'] > 0 ? 'Budgeten räknas som ' . kr($u['budget']) . '/mån + insatsen ' . kr($u['insats']) . ' delat på 36 = <b>' . kr($u['budget'] + $u['insats'] / 36) . '/mån faktisk kostnad</b>. ' : '') . 'Bästa erbjudandet per modell som passar budget, bilsort, drivmedel, körsträcka och län. Kolla platser, utrymme och "måste ha" själv – den datan finns inte i annonserna. <label><input type="checkbox" id="visaalla" style="width:auto"> Visa även över budget (+15 %)</label></p>'
   . '<div id="kandidater" class="kort">Laddar erbjudanden…</div>'
   . '<h2>2. Offerter och noteringar</h2><div id="valda"><p class="liten">Inga valda än.</p></div>'
   . '<h2>3. Rapporten</h2><div class="kort"><p class="liten">Personligt meddelande överst (valfritt)</p><textarea id="hej" rows="3">Hej ' . e(explode(' ', $u['namn'])[0]) . '! Här är tre alternativ som passar dina behov.</textarea>'
   . '<p class="liten">Om budgeten ändras – t.ex. vad som finns för några hundra kronor mer eller mindre (valfritt)</p><textarea id="tillagg" rows="3"></textarea>'
   . '<p style="display:flex;gap:10px;flex-wrap:wrap"><button class="knapp ljus" id="spara">Spara och förhandsgranska</button><button class="knapp" id="skicka">Skicka rapporten till kunden</button></p><p id="svar" class="liten"></p></div>';
$U = json_encode(array_intersect_key($u, array_flip(['id', 'paket', 'budget', 'insats', 'mil', 'k', 'd', 'lan', 'bil', 'saten', 'mast', 'nar'])), JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP);
$js = <<<JS
<script>
const U = $U, NYCKEL = "$N";
const kr = n => Math.round(n).toLocaleString("sv-SE") + " kr", esc = t => String(t ?? "").replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"})[c]);
let R = [], valda = [];
// Kundens kontantinsats räknas in: "Faktisk" i erbjudandena är (hyra + avgifter) + handlarens insats/36, så kundens tak blir budget + insats/36.
const BUDGET = U.budget + (U.insats || 0) / 36;
const post = async d => { const f = new FormData(); f.set("nyckel", NYCKEL); for (const [k, v] of Object.entries(d)) f.set(k, v); return (await fetch(location.pathname, { method: "POST", body: f })).json(); };
function passar(r, tak) {
  if (r.eff > tak) return false;
  if (U.k.length && !U.k.includes(r.ka)) return false;
  if (U.d.length && !U.d.includes(r.d)) return false;
  if (r.lok && !r.lan.includes(U.lan) && !r.lan.includes("Hela Sverige")) return false;
  return true;
}
function rita() {
  const tak = BUDGET * (document.getElementById("visaalla").checked ? 1.15 : 1);
  const bast = {};
  R.filter(r => passar(r, tak)).forEach(r => { if (!bast[r.k] || r.eff < bast[r.k].eff) bast[r.k] = r; });
  const bil = (U.bil || "").toLowerCase();
  const lista = Object.values(bast).sort((a, b) => ((bil && (b.mk + " " + b.mn).toLowerCase().includes(bil)) - (bil && (a.mk + " " + a.mn).toLowerCase().includes(bil))) || a.eff - b.eff);
  document.getElementById("kandidater").innerHTML = lista.length ? "<table><tr><th></th><th>Bil</th><th>Faktisk</th><th>Mil</th><th>Säljare</th></tr>" + lista.slice(0, 60).map((r, i) =>
    `<tr><td><input type="checkbox" data-i="\${R.indexOf(r)}" style="width:auto" \${valda.includes(r) ? "checked" : ""}></td><td><b>\${esc(r.mk + " " + r.mn)}</b><br><span class="liten">\${esc(r.v)} · \${esc(r.d)} · \${esc(r.ka)}</span></td><td>\${kr(r.eff)}/mån\${r.ins ? "<br><span class=liten>insats " + kr(r.ins) + "</span>" : ""}\${r.ao ? "<br><span class=liten>avgifter okända</span>" : ""}\${r.eff > BUDGET ? "<br><span class=gul>över budget</span>" : ""}</td><td>\${r.mo ? "okänd" : r.mil + (r.mil < U.mil ? " <span class=gul>för lite</span>" : "")}</td><td>\${esc(r.s)}<br><span class="liten">\${esc(r.ort)}</span> <a href="\${esc(r.u)}" target="_blank">annons</a></td></tr>`).join("") + "</table>" : "Inget passar – prova 'Visa även över budget'.";
}
function ritaValda() {
  document.getElementById("valda").innerHTML = valda.length ? valda.map((r, i) => {
    const brev = `Hej!\\n\\nJag hjälper en kund i \${U.lan} som är intresserad av privatleasing av \${r.mk} \${r.v} (er annons: \${r.u}).\\n\\nKan ni skicka en offert på 36 månader med \${U.mil.toLocaleString("sv-SE")} mil/år, där det framgår:\\n- månadshyra och eventuell insats\\n- uppläggnings- och aviavgift, och om avgiften är fast eller rörlig\\n- pris per övermil\\n- om vinterhjul och service ingår\\n- leveranstid\\n\\nFinns det utrymme för ett bättre pris? Samma modell finns hos andra handlare från \${kr(Math.min(...R.filter(x => x.k === r.k).map(x => x.eff)))}/mån.\\n\\nVänliga hälsningar\\nJämföra Privatleasing\\nkontakt@jamforprivatleasing.se`;
    return `<div class="kort"><b>\${i + 1}. \${esc(r.mk + " " + r.v)}</b> – \${esc(r.s)}, \${kr(r.eff)}/mån faktisk<br>
      <label class="liten">Månadshyra enligt offert (lämna tomt = annonsens \${kr(r.m)})<input type="number" data-offert="\${i}" value="\${r.offert || ""}"></label>
      <label class="liten">Notering till kunden<textarea data-not="\${i}" rows="2">\${esc(r.not || "")}</textarea></label>
      <details><summary class="liten">Mejl till säljaren (kundens namn är inte med)</summary><textarea rows="12" readonly>\${esc(brev.replace(/\\\\n/g, "\\n"))}</textarea>
      \${r.ep ? `<p><a class="knapp ljus" href="mailto:\${esc(r.ep)}?subject=\${encodeURIComponent("Offert privatleasing " + r.mk + " " + r.mn)}&body=\${encodeURIComponent(brev.replace(/\\\\n/g, "\\n"))}">Öppna i e-post (\${esc(r.ep)})</a></p>` : `<p class="liten">Ingen e-post till säljaren i vår lista\${r.tel ? " – ring " + esc(r.tel) : ""}.</p>`}</details></div>`;
  }).join("") : '<p class="liten">Inga valda än.</p>';
}
document.addEventListener("change", e => {
  if (e.target.dataset.i !== undefined) { const r = R[+e.target.dataset.i]; if (e.target.checked) { if (valda.length >= 3) { e.target.checked = false; return alert("Högst tre alternativ."); } valda.push(r); } else valda = valda.filter(x => x !== r); ritaValda(); }
  if (e.target.dataset.offert !== undefined) valda[+e.target.dataset.offert].offert = Number(e.target.value) || 0;
  if (e.target.id === "visaalla") rita();
  if (e.target.id === "status") post({ atgard: "status", u: U.id, status: e.target.value }).then(r => document.getElementById("svar").textContent = r.message);
});
document.addEventListener("input", e => { if (e.target.dataset.not !== undefined) valda[+e.target.dataset.not].not = e.target.value; });
async function spara(skicka) {
  if (!valda.length) return document.getElementById("svar").textContent = "Välj minst ett alternativ.";
  if (skicka && !confirm("Skicka rapporten till kunden nu?")) return;
  const alt = valda.map(r => ({ k: r.k, mk: r.mk, mn: r.mn, v: r.v, f: r.f, s: r.s, ort: r.ort, u: r.u, m: r.m, st: r.st, ins: r.ins, mil: r.mil, mo: r.mo, ao: r.ao, offert: r.offert || 0, not: r.not || "" }));
  const r = await post({ atgard: "rapport", u: U.id, alt: JSON.stringify(alt), hej: document.getElementById("hej").value, tillagg: document.getElementById("tillagg").value, skicka: skicka ? "1" : "0" });
  document.getElementById("svar").innerHTML = esc(r.message).replace(/(https:\\/\\/\\S+)/, '<a href="$1" target="_blank">$1</a>');
}
document.getElementById("spara").onclick = () => spara(false);
document.getElementById("skicka").onclick = () => spara(true);
fetch("erbjudanden.json", { cache: "no-store" }).then(r => r.json()).then(d => { R = d.rader; rita(); });
</script>
JS;
sida('Uppdrag ' . $u['id'], $h . $js);
