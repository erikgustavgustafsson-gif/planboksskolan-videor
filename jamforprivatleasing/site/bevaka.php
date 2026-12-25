<?php
// Jämföra Privatleasing – prisbevakning.
//  POST epost, mkey, namn, samtycke  -> sparar en obekräftad bevakning och mejlar en bekräftelselänk (dubbel opt-in)
//  ?b=<kod> -> bekräftar bevakningen, ?a=<kod> -> avslutar den och raderar e-postadressen. GET visar en knapp, POST utför
//  GET  ?kor=1     -> högst en gång per dygn: jämför dagens lägsta pris (prishistorik.js) med bevakningarna och mejlar vid prissänkning
// Adresserna sparas i data/bevakning.json (mappen är stängd för besökare) och används bara till detta.
ini_set('display_errors', '0');   // PHP-fel ska till serverns logg, aldrig ut till besökaren
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'HEAD') exit;   // länkkontroller ska inte bekräfta eller avsluta något
header('X-Robots-Tag: noindex');
header('Cache-Control: no-store');
header('Referrer-Policy: no-referrer');   // koden i adressen ska inte följa med till nästa sida
const FRAN = 'kontakt@jamforprivatleasing.se';
const SAJT = 'https://jamforprivatleasing.se/';
const MAX_PER_TIMME = 60;      // nya bevakningar per timme för hela sidan (skydd mot missbruk)
const KNAPP = 'font:inherit;font-weight:800;width:100%;padding:15px;border:0;border-radius:12px;background:#2EC4B6;color:#08202B;cursor:pointer';
const MAX_PER_ADRESS = 10;     // bevakningar per e-postadress

$mapp = __DIR__ . '/data';
function las_json($fil) {        // läses under lås, så att vi aldrig får en halvskriven fil. null = filen finns men går inte att läsa
  if (!is_file($fil)) return []; $fp = @fopen($fil, 'r'); if (!$fp) return null;
  flock($fp, LOCK_SH); $s = (string)stream_get_contents($fp); flock($fp, LOCK_UN); fclose($fp);
  if (trim($s) === '') return []; $d = json_decode($s, true); return is_array($d) ? $d : null;
}
function skriv_om($fp, $ut, $gammalt) {   // skriver hela filen; blir den inte komplett (t.ex. full disk) läggs det gamla innehållet tillbaka
  rewind($fp); $ok = fwrite($fp, $ut) === strlen($ut) && fflush($fp);
  if (!$ok) { rewind($fp); fwrite($fp, $gammalt); }
  ftruncate($fp, strlen($ok ? $ut : $gammalt)); fflush($fp); return $ok;
}
function plus_aktiva($P) { $ut = []; foreach ($P as $x) if (empty($x['angrat']) && $x['till'] >= time()) $ut[$x['epost']] = max($ut[$x['epost']] ?? 0, $x['till']); return $ut; }   // e-post => gäller till
$plus_pa = !empty((las_json($mapp . '/plus-inst.json') ?: [])['pa']);
define('GRATIS', $plus_pa ? 1 : MAX_PER_ADRESS);   // när Prisbevakning Plus är påslagen är en ny bevakning gratis, gamla påverkas inte
if (!is_dir($mapp)) { @mkdir($mapp, 0750, true); @file_put_contents($mapp . '/.htaccess', "Require all denied\nDeny from all\n"); }
$fil = $mapp . '/bevakning.json';

function mejl($till, $amne, $text) {
  $h = ['From: =?UTF-8?B?' . base64_encode('Jämföra Privatleasing') . '?= <' . FRAN . '>', 'Reply-To: ' . FRAN, 'MIME-Version: 1.0',
        'Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: 8bit', 'List-Unsubscribe: <' . SAJT . 'bevaka.php?a=' . ($GLOBALS['avkod'] ?? '') . '>', 'List-Unsubscribe-Post: List-Unsubscribe=One-Click'];
  if (getenv('JP_TEST')) { file_put_contents(getenv('JP_TEST'), "TILL: $till\nÄMNE: $amne\n$text\n-----\n", FILE_APPEND); return true; }
  return @mail($till, '=?UTF-8?B?' . base64_encode($amne) . '?=', $text, implode("\r\n", $h), '-f' . FRAN);
}
function med_data($fil, $fn) {      // läser, låter $fn ändra och skriver tillbaka under lås
  $fp = @fopen($fil, 'c+'); if (!$fp) return null;
  flock($fp, LOCK_EX);
  $gammalt = (string)stream_get_contents($fp); $d = trim($gammalt) === '' ? [] : json_decode($gammalt, true);
  if (!is_array($d)) { error_log('bevaka.php: ' . basename($fil) . ' går inte att läsa och skrivs inte över'); flock($fp, LOCK_UN); fclose($fp); return null; }
  $d += ['bev' => [], 'timme' => [], 'kord' => ''];
  $svar = $fn($d);
  $ut = json_encode($d, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
  $ok = $ut !== false && skriv_om($fp, $ut, $gammalt);   // går det inte att spara behålls den gamla filen
  flock($fp, LOCK_UN); fclose($fp);
  return $ok ? $svar : null;
}
function falt($kalla, $namn) { return is_string($kalla[$namn] ?? null) ? $kalla[$namn] : ''; }   // listor (?b[]=…) blir tom text i stället för ett fel
function kr($n) { return number_format($n, 0, ',', ' ') . ' kr'; }
function sida($rubrik, $text) {
  header('Content-Type: text/html; charset=utf-8');
  echo '<!DOCTYPE html><html lang="sv"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>' . htmlspecialchars($rubrik) . ' | Jämföra Privatleasing</title>'
     . '<style>body{font-family:system-ui,sans-serif;background:#0B1522;color:#E6EDF5;margin:0;padding:40px 20px;line-height:1.55}main{max-width:520px;margin:auto;background:#12202F;border-radius:16px;padding:28px}h1{font-size:24px;margin:0 0 10px}a{color:#8FE3DA}</style></head>'
     . '<body><main><h1>' . htmlspecialchars($rubrik) . '</h1><p>' . $text . '</p><p><a href="' . SAJT . '">Till Jämföra Privatleasing →</a></p></main></body></html>';
  exit;
}
// Modeller som bytt adress: gamla bevakningar fortsätter följa den nya sidan
const NAMNBYTEN = ['mg-4-ev-urban' => 'mg-mg4', 'mini-cooper-s' => 'mini-cooper', 'ford-puma' => 'ford-puma-gen-e', 'mercedes-benz-c' => 'mercedes-benz-c-klass', 'skoda-superb' => 'skoda-superb-combi', 'skoda-octavia' => 'skoda-octavia-combi'];
function priser() {                // lägsta faktiska månadskostnad per modell i dag, ur prishistorik.js
  $s = @file_get_contents(__DIR__ . '/prishistorik.js'); if (!$s) return [];
  $a = strpos($s, '{'); $b = strrpos($s, '}'); if ($a === false || $b === false) return [];
  $d = json_decode(substr($s, $a, $b - $a + 1), true) ?: []; $ut = [];
  foreach ($d as $k => $h) { $sist = end($h); if ($sist) $ut[$k] = (int)$sist[1]; }
  return $ut;
}

// ---------- Bekräfta ----------
if (isset($_GET['b'])) {
  $kod = preg_replace('/[^a-f0-9]/', '', falt($_GET, 'b'));
  if ($_SERVER['REQUEST_METHOD'] !== 'POST') sida('Starta bevakningen', 'Tryck på knappen, så mejlar vi dig när priset blir lägre.</p><form method="post" action="bevaka.php?b=' . $kod . '"><button style="' . KNAPP . '">Starta bevakningen</button></form><p>');   // länkgranskning i e-postprogram ska inte bekräfta åt någon
  $b = med_data($fil, function (&$d) use ($kod) { foreach ($d['bev'] as &$x) if ($kod !== '' && hash_equals($x['kod'], $kod)) { $x['ok'] = time(); return $x; } return null; });
  if (!$b) sida('Länken gäller inte längre', 'Bevakningen hittades inte. Den kan redan vara avslutad, eller så har länken hunnit bli för gammal. Du kan starta en ny bevakning på bilens sida.');
  sida('Bevakningen är igång', 'Vi mejlar dig när det billigaste erbjudandet på <b>' . htmlspecialchars($b['namn']) . '</b> blir lägre än ' . kr($b['pris']) . '/mån. Du kan avsluta när du vill via länken i varje mejl.');
}
// ---------- Avsluta ----------
if (isset($_GET['a'])) {
  $kod = preg_replace('/[^a-f0-9]/', '', falt($_GET, 'a'));
  // E-postprogram öppnar ibland länkar själva för att kontrollera dem. Därför avslutas inget förrän man tryckt på knappen (eller på "Avsluta prenumeration" i e-postprogrammet, som skickar POST).
  if ($_SERVER['REQUEST_METHOD'] !== 'POST') { $alla = isset($_GET['alla']);
    sida($alla ? 'Avsluta alla bevakningar' : 'Avsluta bevakningen', ($alla ? 'Alla dina bevakningar tas bort och din e-postadress raderas ur bevakningen.' : 'Vi slutar mejla dig om den här bilen.') . '</p><form method="post" action="bevaka.php?a=' . $kod . ($alla ? '&amp;alla=1' : '') . '"><button style="' . KNAPP . '">' . ($alla ? 'Avsluta alla' : 'Avsluta') . '</button></form><p>'); }
  $n = med_data($fil, function (&$d) use ($kod) {
    $epost = null; $mk = ''; foreach ($d['bev'] as $x) if ($kod !== '' && hash_equals($x['av'], $kod)) { $epost = $x['epost']; $mk = $x['mkey']; }
    if ($epost === null) return 0;
    $fore = count($d['bev']); $alla = isset($_GET['alla']);
    $d['bev'] = array_values(array_filter($d['bev'], fn($x) => $x['epost'] !== $epost || (!$alla && $x['mkey'] !== $mk)));   // samma bil kan finnas två gånger för en adress (gratis och via ett köp)
    return $fore - count($d['bev']);
  });
  if ($n === null) sida('Försök igen', 'Det gick inte att avsluta just nu. Försök igen om en stund, eller mejla ' . FRAN . ' så gör vi det åt dig.');
  sida($n ? 'Bevakningen är avslutad' : 'Redan avslutad', $n ? 'Vi har tagit bort bevakningen och mejlar dig inte mer om den. Finns inga andra bevakningar kvar är din e-postadress raderad hos oss.' : 'Den här bevakningen finns inte kvar hos oss.');
}
// ---------- Daglig körning ----------
if (isset($_GET['kor'])) {
  header('Content-Type: application/json'); ignore_user_abort(true); @set_time_limit(300);
  $P = las_json($mapp . '/plus.json'); $aktiva = plus_aktiva($P ?: []); $kordes = false;
  $pris = priser(); foreach (NAMNBYTEN as $gammal => $ny) if (isset($pris[$ny])) $pris += [$gammal => $pris[$ny]]; $idag = date('Y-m-d'); $skicka = [];
  med_data($fil, function (&$d) use ($pris, $idag, &$skicka, $P, $aktiva, &$kordes) {
    if ($d['kord'] === $idag || !$pris) return;
    $d['kord'] = $idag; $nu = time(); $kordes = true;
    // städa: obekräftade efter 7 dagar, bekräftade efter 12 månader. Har kunden Prisbevakning Plus gäller bevakningen så länge köpet gäller.
    $d['bev'] = array_values(array_filter($d['bev'], fn($x) => !$x['ok'] ? $nu - $x['t'] < 7 * 86400 : (isset($aktiva[$x['epost']]) || (empty($x['plus']) ? $nu - $x['ok'] < 365 * 86400 : !$P))));
    foreach ($d['bev'] as &$x) {
      if (!$x['ok'] || !isset($pris[$x['mkey']])) continue;
      $p = $pris[$x['mkey']];
      if ($p < $x['pris']) { $skicka[] = [$x, $p]; $x['pris'] = $p; }
      // går priset upp behålls kundens nivå – vi mejlar bara när det blir lägre än senast meddelade pris
    }
  });
  if (!$kordes) $skicka = [];
  $ej = []; $sant = [];
  foreach ($skicka as [$x, $p]) {
    if (isset($sant[$x['epost'] . '|' . $x['mkey']])) { if ($sant[$x['epost'] . '|' . $x['mkey']] === 0) $ej[$x['av']] = $x['pris']; continue; }   // högst ett mejl per adress och bil
    $GLOBALS['avkod'] = $x['av'];
    $gick = mejl($x['epost'], 'Prissänkning: ' . $x['namn'] . ' nu från ' . kr($p) . '/mån',
      "Hej!\n\nDet billigaste erbjudandet på {$x['namn']} har blivit lägre: nu från " . kr($p) . "/mån i faktisk kostnad (förut " . kr($x['pris']) . "/mån), med insats och avgifter inräknade.\n\n"
      . "Se alla erbjudanden: " . SAJT . "privatleasing-{$x['mkey']}.html\n\nPriser ändras ofta – kontrollera alltid priset hos säljaren.\n\n"
      . "Avsluta den här bevakningen: " . SAJT . "bevaka.php?a={$x['av']}\nAvsluta alla dina bevakningar: " . SAJT . "bevaka.php?a={$x['av']}&alla=1\n\nJämföra Privatleasing");
    $sant[$x['epost'] . '|' . $x['mkey']] = $gick ? 1 : 0; if (!$gick) $ej[$x['av']] = $x['pris'];
  }
  // Gick ett mejl inte att skicka läggs kundens gamla nivå tillbaka, så att vi försöker igen i morgon
  if ($ej) med_data($fil, function (&$d) use ($ej) { foreach ($d['bev'] as &$x) if (isset($ej[$x['av']])) $x['pris'] = $ej[$x['av']]; });
  // Leasinghjälp: uppdrag och rapporter äldre än 12 månader raderas, även när ingen öppnar listan
  if ($kordes) foreach (glob($mapp . '/leasinghjalp/u-*.json') ?: [] as $f) { $u = las_json($f); if ($u && time() - ($u['skapad'] ?? time()) > 365 * 86400) { if (!empty($u['rapport'])) @unlink($mapp . '/leasinghjalp/r-' . basename($u['rapport']) . '.json'); @unlink($f); } }
  echo json_encode(['ok' => true, 'mejl' => array_sum($sant)]);
  if (function_exists('fastcgi_finish_request')) @fastcgi_finish_request();
  if (is_file(__DIR__ . '/hamta.php')) { ob_start(); require __DIR__ . '/hamta.php'; hamta_ny_version(); ob_end_clean(); }   // finns en ny version av sidan hämtas den
  exit;
}
// ---------- Ny bevakning ----------
header('Content-Type: application/json; charset=utf-8');
function svar($ok, $text) { echo json_encode(['success' => $ok, 'message' => $text], JSON_UNESCAPED_UNICODE); exit; }
if ($_SERVER['REQUEST_METHOD'] !== 'POST') svar(false, 'Fel anrop.');
if (($_POST['webbplats'] ?? '') !== '') svar(true, 'Tack!');                                 // dolt fält som bara robotar fyller i
$epost = strtolower(trim(falt($_POST, 'epost')));
$mkey = preg_replace('/[^a-z0-9\-]/', '', falt($_POST, 'mkey'));
if (!filter_var($epost, FILTER_VALIDATE_EMAIL) || strlen($epost) > 120 || preg_match('/[\r\n,;]/', $epost)) svar(false, 'Skriv en giltig e-postadress.');
if (($_POST['samtycke'] ?? '') !== '1') svar(false, 'Kryssa i att du vill ha mejl om prisändringar.');
$pris = priser(); foreach (NAMNBYTEN as $gammal => $ny) if (isset($pris[$ny])) $pris += [$gammal => $pris[$ny]];
if ($mkey === '' || !isset($pris[$mkey])) svar(false, 'Bilen hittades inte. Ladda om sidan och försök igen.');
$namn = '';   // namnet står i mejlet och hämtas därför härifrån servern, aldrig från besökarens formulär
foreach ((json_decode((string)@file_get_contents(__DIR__ . '/erbjudanden.json'), true) ?: [])['rader'] ?? [] as $x) if (($x['k'] ?? '') === (NAMNBYTEN[$mkey] ?? $mkey)) { $namn = $x['mk'] . ' ' . $x['mn']; break; }
if ($namn === '') $namn = ucwords(str_replace('-', ' ', $mkey));
$har_plus = isset(plus_aktiva(las_json($mapp . '/plus.json') ?: [])[$epost]);
$ny = ['epost' => $epost, 'mkey' => $mkey, 'namn' => $namn, 'pris' => $pris[$mkey], 'kod' => bin2hex(random_bytes(16)), 'av' => bin2hex(random_bytes(16)), 't' => time(), 'ok' => 0];
$res = med_data($fil, function (&$d) use (&$ny, $har_plus) {
  $h = date('Y-m-d H'); $d['timme'] = [$h => ($d['timme'][$h] ?? 0) + 1];
  if ($d['timme'][$h] > MAX_PER_TIMME) return 'full';
  $egna = array_filter($d['bev'], fn($x) => $x['epost'] === $ny['epost']);
  foreach ($egna as $i => $x) if ($x['mkey'] === $ny['mkey']) {
    if ($x['ok'] || time() - ($x['sant'] ?? $x['t']) < 600 || ($x['antal'] ?? 1) >= 3) return $x['ok'] ? 'finns' : 'vantar';
    $d['bev'][$i]['sant'] = time(); $d['bev'][$i]['antal'] = ($x['antal'] ?? 1) + 1; $ny = $d['bev'][$i]; return 'igen';   // mejlet kom inte fram: skicka samma länk igen, högst tre gånger
  }
  if (count($egna) >= GRATIS) { if (!$har_plus) return 'max'; $ny['plus'] = 1; }   // den som betalat får bevaka hur många som helst
  $d['bev'][] = $ny; return 'ny';
});
if ($res === null) svar(false, 'Det gick inte att spara bevakningen just nu. Försök igen om en stund.');
if ($res === 'full') svar(false, 'Många bevakar just nu. Försök igen om en stund.');
if ($res === 'max' && $plus_pa) svar(false, 'En bevakning per e-postadress är gratis. Vill du bevaka fler bilar och se prishistoriken? Det kostar 49 kr för 12 månader: jamforprivatleasing.se/plus.php');
if ($res === 'max') svar(false, 'Du har redan ' . MAX_PER_ADRESS . ' bevakningar. Avsluta någon via länken i ett av våra mejl.');
if ($res === 'ny' || $res === 'igen') {
  $GLOBALS['avkod'] = $ny['av'];
  $gick = mejl($epost, 'Bekräfta din prisbevakning av ' . $namn,
    "Hej!\n\nNågon – förhoppningsvis du – vill bevaka priset på $namn hos Jämföra Privatleasing. Just nu kostar det billigaste erbjudandet " . kr($ny['pris']) . "/mån i faktisk kostnad.\n\n"
    . "Bekräfta bevakningen här:\n" . SAJT . "bevaka.php?b={$ny['kod']}\n\nVar det inte du? Då behöver du inte göra något – adressen raderas automatiskt inom 7 dagar.\n\nJämföra Privatleasing");
  if (!$gick) {
    if ($res === 'ny') med_data($fil, function (&$d) use ($ny) { $d['bev'] = array_values(array_filter($d['bev'], fn($x) => $x['kod'] !== $ny['kod'])); });
    svar(false, 'Mejlet med bekräftelsen gick inte att skicka just nu. Försök igen om en stund.');
  }
}
// Samma svar oavsett om adressen redan fanns, så att ingen kan ta reda på vem som bevakar vad
svar(true, 'Nästan klart! Vi har skickat ett mejl till dig – öppna länken i det och tryck på Starta bevakningen. Hittar du inte mejlet? Titta i skräpposten.');
