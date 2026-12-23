<?php
// Jämföra Privatleasing – Prisbevakning Plus (49 kr en gång, 12 månader, ingen automatisk förlängning).
//  GET  (utan parametrar)       -> köpsidan (404 tills tjänsten är påslagen i inställningarna)
//  POST atgard=kop {epost, villkor} -> skapar en betalning hos Stripe och skickar kunden dit. Vi ser aldrig kortnummer.
//  GET  ?klar=<session>         -> frågar Stripe om betalningen är klar och aktiverar (webhook gör samma sak om kunden stänger sidan)
//  POST ?webhook=1              -> signerat meddelande från Stripe
//  GET  ?n=<kod>                -> kundens sida: valfritt antal bevakningar, prishistorik, ångra köpet.
//        Koden man får direkt efter betalningen visar bara det som lagts till via köpet. Koden i mejlet visar alla bevakningar för adressen.
//  GET/POST ?installning=1&nyckel=… -> Eriks inställningar: Stripe-nycklar, firmans uppgifter och på/av
// Allt sparas i data/plus.json och data/plus-inst.json (stängd mapp, aldrig i GitHub).
ini_set('display_errors', '0'); ignore_user_abort(true);   // ett påbörjat köp sparas och mejlas även om kunden stänger sidan
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'HEAD') exit;
header('X-Robots-Tag: noindex'); header('Cache-Control: no-store'); header('X-Content-Type-Options: nosniff'); header('Referrer-Policy: no-referrer');
const FRAN = 'kontakt@jamforprivatleasing.se';
const SAJT = 'https://jamforprivatleasing.se/';
const PRIS = 49; const DAGAR = 365; const ANGER_DAGAR = 14; const MATSTART = '2026-11-11'; const KALLBYTE = '2026-12-22';
const NYCKEL_SHA256 = '25ddbd2af0c08ffac804e2956e18934d17fd91364f07f43e7e3f8e396fde84fe';
$mapp = __DIR__ . '/data';
if (!is_dir($mapp)) @mkdir($mapp, 0750, true);
if (!file_exists($mapp . '/.htaccess')) @file_put_contents($mapp . '/.htaccess', "Require all denied\nDeny from all\n");
$PF = $mapp . '/plus.json'; $IF = $mapp . '/plus-inst.json'; $BF = $mapp . '/bevakning.json';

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
$I = las_json($IF) ?: [];

function e($t) { return htmlspecialchars((string)$t, ENT_QUOTES, 'UTF-8'); }
function kr($n) { return number_format((float)$n, 0, ',', "\u{00A0}") . "\u{00A0}kr"; }
function dat($s) { $m = ['januari','februari','mars','april','maj','juni','juli','augusti','september','oktober','november','december']; $t = is_int($s) ? $s : strtotime($s); return date('j', $t) . ' ' . $m[date('n', $t) - 1] . ' ' . date('Y', $t); }
function falt($a, $k, $max = 200) { return is_string($a[$k] ?? null) ? mb_substr(trim($a[$k]), 0, $max) : ''; }
function med($fil, $fn) {      // läser, ändrar och skriver under lås; null = gick inte att spara
  $fp = @fopen($fil, 'c+'); if (!$fp) return null; flock($fp, LOCK_EX);
  $gammalt = (string)stream_get_contents($fp); $d = trim($gammalt) === '' ? [] : json_decode($gammalt, true);
  if (!is_array($d)) { error_log('plus.php: ' . basename($fil) . ' går inte att läsa och skrivs inte över'); flock($fp, LOCK_UN); fclose($fp); return null; }
  $svar = $fn($d); $ut = json_encode($d, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE); $ok = $ut !== false && skriv_om($fp, $ut, $gammalt);
  flock($fp, LOCK_UN); fclose($fp); return $ok ? $svar : null;
}
function mejl($till, $amne, $text) {
  if (getenv('JP_TEST')) { file_put_contents(getenv('JP_TEST'), "TILL: $till\nÄMNE: $amne\n$text\n-----\n", FILE_APPEND); return true; }
  $h = ['From: =?UTF-8?B?' . base64_encode('Jämföra Privatleasing') . '?= <' . FRAN . '>', 'Reply-To: ' . FRAN, 'MIME-Version: 1.0', 'Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: 8bit'];
  return @mail($till, '=?UTF-8?B?' . base64_encode($amne) . '?=', $text, implode("\r\n", $h), '-f' . FRAN);
}
function stripe($vag, $post = null) {
  global $I; $bas = getenv('JP_STRIPE') ?: 'https://api.stripe.com'; $h = ['Authorization: Bearer ' . ($I['sk'] ?? '')]; $kod = 0;
  if ($post !== null) $h[] = 'Content-Type: application/x-www-form-urlencoded';
  if (function_exists('curl_init')) {
    $c = curl_init($bas . $vag); curl_setopt_array($c, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 20, CURLOPT_HTTPHEADER => $h]);
    if ($post !== null) { curl_setopt($c, CURLOPT_POST, true); curl_setopt($c, CURLOPT_POSTFIELDS, http_build_query($post)); }
    $r = curl_exec($c); $kod = curl_getinfo($c, CURLINFO_HTTP_CODE); curl_close($c);
  } else {
    $r = @file_get_contents($bas . $vag, false, stream_context_create(['http' => ['method' => $post === null ? 'GET' : 'POST', 'header' => implode("\r\n", $h), 'content' => $post === null ? '' : http_build_query($post), 'timeout' => 20, 'ignore_errors' => true]]));
    $kod = (int)(explode(' ', $http_response_header[0] ?? ' 0')[1] ?? 0);
  }
  $d = json_decode((string)$r, true);
  if ($kod !== 200 || !is_array($d)) { error_log('plus.php: Stripe svarade ' . $kod . ' ' . ($d['error']['message'] ?? '')); return null; }
  return $d;
}
function klart_for_forsaljning($I) { return !empty($I['sk']) && !empty($I['whsec']) && !empty($I['namn']) && !empty($I['orgnr']) && !empty($I['adress']); }
function pa($I) { return !empty($I['pa']) && klart_for_forsaljning($I); }
function sida($titel, $inne, $kod = 200) {
  http_response_code($kod); header('Content-Type: text/html; charset=utf-8');
  echo '<!DOCTYPE html><html lang="sv"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>' . e($titel) . ' | Jämföra Privatleasing</title><link rel="icon" href="favicon.svg"><style>'
    . '@font-face{font-family:Bricolage;src:url(fonts/bricolage.woff2) format("woff2");font-weight:200 800;font-display:swap}@font-face{font-family:Inter;src:url(fonts/inter.woff2) format("woff2");font-weight:100 900;font-display:swap}h1,h2,.stor,header a{font-family:Bricolage,sans-serif}*{box-sizing:border-box}body{margin:0;font-family:Inter,system-ui,sans-serif;background:#EDF0F4;color:#0F1B2D;line-height:1.55;font-size:16px}header{background:#0F1B2D;padding:16px}header a{color:#fff;text-decoration:none;font-size:19px}header a b{font-weight:800}'
    . 'main{max-width:680px;margin:0 auto;padding:22px 16px 60px}h1{font-size:30px;line-height:1.15;letter-spacing:-.02em;margin:6px 0 10px}h2{font-size:20px;margin:0 0 8px}.kort{background:#fff;border:1px solid #DCE2EA;border-radius:16px;padding:18px;margin:14px 0}.stor{font-size:42px;font-weight:800;letter-spacing:-.03em}.liten{font-size:14px;color:#4E5B6E}'
    . 'ul{padding-left:20px;margin:8px 0}li{margin:5px 0}input,select{width:100%;font:inherit;padding:12px;border:1.5px solid #B9C3D1;border-radius:12px;background:#fff;color:#0F1B2D}label{display:block;margin:12px 0;font-weight:600}.kryss{display:flex;gap:10px;align-items:flex-start;font-weight:400;font-size:15px}.kryss input{width:22px;height:22px;flex:none;margin:1px 0 0}'
    . 'button,.knapp{display:inline-block;width:100%;min-height:50px;padding:12px 18px;border:0;border-radius:12px;background:#F5C431;color:#0F1B2D;font:inherit;font-weight:800;text-align:center;text-decoration:none;cursor:pointer}.ljus{background:#fff;border:1.5px solid #B9C3D1;font-weight:600}a{color:#0B5C8A}.ok{background:#E2F4EA;border-color:#9AD0B1}.fel{background:#FDECEA;border-color:#E9A9A2}'
    . '.rad{display:flex;justify-content:space-between;gap:12px;align-items:center;border-top:1px solid #E6EBF1;padding:12px 0}.rad:first-of-type{border-top:0}.rad form{flex:none}.rad button{min-height:44px;width:auto;padding:8px 14px}.tal{display:flex;gap:10px;flex-wrap:wrap}.tal div{flex:1 1 90px;background:#F3F6F9;border-radius:12px;padding:10px 12px}.tal b{display:block;font-size:18px;white-space:nowrap}svg{width:100%;height:auto;display:block;margin:12px 0}'
    . '</style></head><body><header><a href="' . SAJT . '"><b>Jämföra</b> privatleasing</a></header><main>' . $inne . '</main></body></html>'; exit;
}
function modeller() {          // märke och modell ur erbjudanden.json, plus dagens lägsta pris
  static $m = null; if ($m !== null) return $m; $d = json_decode((string)@file_get_contents(__DIR__ . '/erbjudanden.json'), true) ?: []; if (!array_is_list($d)) foreach ($d as $v) if (is_array($v) && array_is_list($v)) { $d = $v; break; }
  $m = []; foreach ($d as $x) if (!empty($x['k'])) $m[$x['k']] = $x['mk'] . ' ' . $x['mn']; asort($m, SORT_NATURAL | SORT_FLAG_CASE); return $m;
}
function historik($k) { static $h = null; if ($h === null) $h = json_decode((string)@file_get_contents(__DIR__ . '/prishistorik-lang.json'), true) ?: []; $gr = date('Y-m-d', time() - 366 * 86400); return array_values(array_filter($h[$k] ?? [], fn($x) => $x[0] >= $gr)); }
function graf($h) {
  if (count($h) < 2) return '<p class="liten">Vi har inte mätt den här bilen tillräckligt länge för att rita en kurva än.</p>';
  $p = array_column($h, 1); $lo = min($p); $hi = max($p); $rlo = $lo; $rhi = $hi; $minst = max(400, $hi * 0.2); if ($hi - $lo < $minst) { $mitt = ($hi + $lo) / 2; $hi = $mitt + $minst / 2; $lo = $mitt - $minst / 2; } $sp = $hi - $lo;   // liten ändring ska inte se ut som ett ras
  $t0 = strtotime($h[0][0]); $t1 = max($t0 + 1, strtotime(end($h)[0]));
  $X = fn($d) => round(14 + (strtotime($d) - $t0) / ($t1 - $t0) * 560, 1); $Y = fn($v) => round(24 + ($hi - $v) / $sp * 130, 1); $v = '';
  foreach ($h as $i => $x) $v .= $i ? ' H' . $X($x[0]) . ' V' . $Y($x[1]) : 'M' . $X($x[0]) . ' ' . $Y($x[1]);
  $s = '<svg viewBox="0 0 600 208" role="img" aria-label="Lägsta pris från ' . dat($h[0][0]) . ' till ' . dat(end($h)[0]) . ': lägst ' . kr($rlo) . ', högst ' . kr($rhi) . '">';
  if ($h[0][0] < KALLBYTE && end($h)[0] >= KALLBYTE) $s .= '<line x1="' . $X(KALLBYTE) . '" x2="' . $X(KALLBYTE) . '" y1="16" y2="162" stroke="#8792A2" stroke-dasharray="4 4"/>';
  return $s . '<path d="' . $v . '" fill="none" stroke="#0B5C8A" stroke-width="3" stroke-linejoin="round"/><circle cx="' . $X(end($h)[0]) . '" cy="' . $Y(end($h)[1]) . '" r="6" fill="#F5C431" stroke="#0F1B2D" stroke-width="2"/>'
    . '<text x="14" y="' . ($Y($h[0][1]) - 12) . '" font-size="22" font-weight="700" fill="#0F1B2D">' . kr($h[0][1]) . '</text><text x="588" y="' . ($Y(end($h)[1]) + 32) . '" font-size="22" font-weight="700" fill="#0F1B2D" text-anchor="end">' . kr(end($h)[1]) . '</text><text x="14" y="200" font-size="20" fill="#4E5B6E">' . dat($h[0][0]) . '</text><text x="588" y="200" font-size="20" fill="#4E5B6E" text-anchor="end">' . dat(end($h)[0]) . '</text></svg>';
}
function saljare_text($I) { return e($I['namn'] ?? '') . ', org.nr ' . e($I['orgnr'] ?? '') . ', ' . e($I['adress'] ?? '') . '. ' . (!empty($I['moms']) ? 'Momsnr ' . e($I['moms']) . '. ' : '') . '<a href="mailto:' . FRAN . '">' . FRAN . '</a>'; }
function skicka_lank($k) {    // mejlet med kvittot. Länken har en egen kod (mkod) som bara finns i mejlet och bevisar att man äger adressen
  global $I;
  return mejl($k['epost'], 'Din prisbevakning är igång',
    "Hej!\n\nTack för ditt köp. Här väljer du vilka bilar du vill bevaka och ser prishistoriken:\n" . SAJT . "plus.php?n=" . ($k['mkod'] ?? $k['kod']) . "\n\nSpara mejlet. Länken är din personliga nyckel, så dela den inte.\n\n"
    . "Kvitto\nPrisbevakning Plus, " . kr(PRIS) . " inklusive eventuell moms\nKöpt: " . dat($k['t']) . "\nGäller till: " . dat($k['till']) . " (förlängs inte automatiskt)\nKöpnummer: " . substr($k['kod'], 0, 8) . "\n"
    . "Säljare: {$I['namn']}, org.nr {$I['orgnr']}, {$I['adress']}\n\nÅngerrätt: du kan ångra köpet inom " . ANGER_DAGAR . " dagar och får då tillbaka hela beloppet. Tryck på Ångra köpet på sidan ovan eller svara på det här mejlet.\n\nJämföra Privatleasing");
}
function aktivera($s) {        // $s = betalningen från Stripe. Körs både när kunden kommer tillbaka och från webhooken – samma köp aktiveras bara en gång
  global $PF, $I;
  if (($s['payment_status'] ?? '') !== 'paid' || ($s['metadata']['produkt'] ?? '') !== 'bevakning-plus' || (int)($s['amount_total'] ?? 0) !== PRIS * 100 || strtolower($s['currency'] ?? '') !== 'sek') return null;
  $epost = strtolower($s['metadata']['epost'] ?? ''); $id = (string)$s['id']; if (!filter_var($epost, FILTER_VALIDATE_EMAIL)) return null; $skicka = false;
  $k = med($PF, function (&$d) use ($epost, $id, $s, &$skicka) {
    $nu = time();   // mejl_vantar = när mejlet började skickas (1 = misslyckades). Tas bort när mejlet är skickat; saknas på äldre köp.
    foreach ($d as $nr => $x) if ($x['kop'] === $id) { if (!empty($x['mejl_vantar']) && !$x['angrat'] && $nu - $x['mejl_vantar'] > 60) { $d[$nr]['mejl_vantar'] = $nu; $skicka = true; } return $d[$nr]; }
    $kod = bin2hex(random_bytes(24)); $till = (plus_aktiva($d)[$epost] ?? $nu) + DAGAR * 86400;   // köper kunden igen innan tiden gått ut läggs de nya 12 månaderna till
    $d[$kod] = ['kod' => $kod, 'mkod' => bin2hex(random_bytes(24)), 'epost' => $epost, 'kop' => $id, 'betalning' => (string)($s['payment_intent'] ?? ''), 't' => $nu, 'till' => $till, 'angrat' => 0, 'mejl_vantar' => $nu]; $skicka = true; return $d[$kod];
  });
  if ($k && $skicka) { $gick = skicka_lank($k);
    $k['mejl_vantar'] = $gick ? 0 : 1; med($PF, function (&$d) use ($k) { if (isset($d[$k['kod']])) $d[$k['kod']]['mejl_vantar'] = $k['mejl_vantar']; return 1; });
    if (!$gick) error_log('plus.php: mejlet med länken gick inte att skicka, köp ' . substr($k['kod'], 0, 8)); }
  return $k;
}

// ---------- Eriks inställningar ----------
if (isset($_GET['installning'])) {
  preg_match("/NYCKEL\s*=\s*'([A-Za-z0-9]+)'/", (string)@file_get_contents(__DIR__ . '/statistik.php'), $m); $n = (string)($_REQUEST['nyckel'] ?? '');
  if ($n === '' || !(hash_equals(NYCKEL_SHA256, hash('sha256', $n)) || (!empty($m[1]) && hash_equals($m[1], $n)))) { http_response_code(404); exit('Sidan finns inte.'); }
  $not = '';
  if ($_SERVER['REQUEST_METHOD'] === 'POST' && falt($_POST, 'atgard') === 'aterbetald') {
    $id = falt($_POST, 'kop'); $r = med($PF, function (&$d) use ($id) { if (empty($d[$id]['angrat'])) return 0; $d[$id]['aterbetald'] = time(); return 1; });
    $not .= $r ? '<div class="kort ok">Markerat som återbetalt.</div>' : '<div class="kort fel">Det gick inte att spara.</div>';
  } elseif ($_SERVER['REQUEST_METHOD'] === 'POST' && falt($_POST, 'atgard') === 'lank') {
    $ep = strtolower(falt($_POST, 'epost', 120)); $traff = array_filter(las_json($PF) ?: [], fn($x) => $x['epost'] === $ep && !$x['angrat'] && $x['till'] >= time()); $gick = $traff && skicka_lank(end($traff));
    $not .= $gick ? '<div class="kort ok">Länken är skickad till ' . e($ep) . '.</div>' : '<div class="kort fel">' . ($traff ? 'Mejlet gick inte att skicka.' : 'Inget köp som gäller hittades för den adressen.') . '</div>';
  } elseif ($_SERVER['REQUEST_METHOD'] === 'POST') {
    foreach (['namn', 'orgnr', 'adress', 'moms'] as $f) $I[$f] = falt($_POST, $f);
    foreach (['sk' => '/^(sk|rk)_(test|live)_\w+$/', 'whsec' => '/^whsec_\w+$/'] as $f => $re) { $v = falt($_POST, $f, 300); if ($v !== '') { if (preg_match($re, $v)) $I[$f] = $v; else $not .= '<div class="kort fel">Nyckeln "' . ($f === 'sk' ? 'Hemlig nyckel' : 'Webhook') . '" ser fel ut och sparades inte.</div>'; } }
    $I['pa'] = !empty($_POST['pa']); if ($I['pa'] && !klart_for_forsaljning($I)) { $I['pa'] = false; $not .= '<div class="kort fel">Tjänsten kan inte slås på förrän alla fält utom momsnummer är ifyllda.</div>'; }
    file_put_contents($IF, json_encode($I, JSON_UNESCAPED_UNICODE), LOCK_EX); $not .= '<div class="kort ok">Sparat.</div>';
  }
  $P = las_json($PF); if ($P === null) { $P = []; $not .= '<div class="kort fel">Filen med köp går inte att läsa. Inget skrivs över, men nya köp kan inte sparas förrän den är lagad.</div>'; } $akt = array_filter($P, fn($x) => !$x['angrat']); $ang = array_filter($P, fn($x) => $x['angrat'] && empty($x['aterbetald']));
  $inp = fn($f, $namn, $t = 'text', $ph = '') => '<label>' . $namn . '<input type="' . $t . '" name="' . $f . '" autocomplete="off" value="' . ($t === 'password' ? '' : e($I[$f] ?? '')) . '" placeholder="' . $ph . '"></label>';
  sida('Prisbevakning Plus – inställningar', '<h1>Prisbevakning Plus</h1>' . $not . '<div class="kort"><b>' . (pa($I) ? 'Påslagen' : 'Avstängd') . '</b>' . (str_contains($I['sk'] ?? '', '_test_') ? ' (testläge, inga riktiga pengar)' : '') . '<br>Sålda: ' . count($akt) . ' · ' . kr(count($akt) * PRIS) . '</div>'
    . ($ang ? '<div class="kort fel"><h2>Att betala tillbaka i Stripe</h2>' . implode('', array_map(fn($x) => '<p>' . e($x['epost']) . '<br><span class="liten">' . e($x['betalning']) . ' · ångrat ' . dat($x['angrat']) . '</span></p><form method="post"><input type="hidden" name="nyckel" value="' . e($n) . '"><input type="hidden" name="atgard" value="aterbetald"><input type="hidden" name="kop" value="' . e($x['kod']) . '"><button class="ljus">Jag har betalat tillbaka i Stripe</button></form>', $ang)) . '</div>' : '')
    . '<form method="post" class="kort"><input type="hidden" name="nyckel" value="' . e($n) . '"><input type="hidden" name="atgard" value="lank"><h2>Skicka kundens länk igen</h2><label>Adressen kunden köpte med<input type="email" name="epost" required></label><button class="ljus">Skicka länken</button></form>'
    . '<form method="post" class="kort"><input type="hidden" name="nyckel" value="' . e($n) . '"><h2>Firman (visas för kunden)</h2>' . $inp('namn', 'Namn') . $inp('orgnr', 'Organisationsnummer') . $inp('adress', 'Postadress') . $inp('moms', 'Momsnummer (om du har)')
    . '<h2>Stripe</h2>' . $inp('sk', 'Hemlig nyckel', 'password', !empty($I['sk']) ? 'Sparad – lämna tomt för att behålla' : 'sk_test_… eller rk_test_…') . $inp('whsec', 'Webhook-hemlighet', 'password', !empty($I['whsec']) ? 'Sparad – lämna tomt för att behålla' : 'whsec_…')
    . '<p class="liten">Webhook-adress att klistra in hos Stripe: ' . SAJT . 'plus.php?webhook=1<br>Händelser: checkout.session.completed och checkout.session.async_payment_succeeded</p><label class="kryss"><input type="checkbox" name="pa" value="1"' . (!empty($I['pa']) ? ' checked' : '') . '><span>Tjänsten är påslagen</span></label><button>Spara</button></form>');
}
// ---------- Webhook från Stripe ----------
if (isset($_GET['webhook'])) {
  $kropp = (string)file_get_contents('php://input'); $sig = (string)($_SERVER['HTTP_STRIPE_SIGNATURE'] ?? ''); $t = preg_match('/t=(\d+)/', $sig, $m) ? $m[1] : ''; preg_match_all('/v1=([a-f0-9]+)/', $sig, $v); $ok = false;
  foreach ($v[1] ?? [] as $x) if (!empty($I['whsec']) && $t !== '' && abs(time() - (int)$t) < 300 && hash_equals(hash_hmac('sha256', $t . '.' . $kropp, $I['whsec']), $x)) $ok = true;
  if (!$ok) { http_response_code(400); exit('fel signatur'); }
  $h = json_decode($kropp, true) ?: [];
  if (in_array($h['type'] ?? '', ['checkout.session.completed', 'checkout.session.async_payment_succeeded'], true)) { $s = $h['data']['object'] ?? []; if (($s['payment_status'] ?? '') === 'paid' && ($s['metadata']['produkt'] ?? '') === 'bevakning-plus') { $k = aktivera($s);
    if (!$k) { http_response_code(500); exit('kunde inte spara'); }
    if (!empty($k['mejl_vantar']) && !$k['angrat']) { http_response_code(500); exit('mejlet är inte skickat än'); } } }   // Stripe försöker igen senare, och då skickas mejlet på nytt
  exit('ok');
}
// ---------- Tillbaka från betalningen ----------
if (isset($_GET['klar'])) {
  $id = falt($_GET, 'klar', 200); $s = preg_match('/^cs_\w+$/', $id) ? stripe('/v1/checkout/sessions/' . $id) : null; $k = $s ? aktivera($s) : null;
  if ($k) { header('Location: plus.php?n=' . $k['kod'] . '&ny=1', true, 303); exit; }
  sida('Betalningen behandlas', '<h1>Betalningen behandlas</h1><div class="kort">Vi har inte fått besked om att betalningen är klar än. När den är det får du ett mejl med din personliga länk. Får du inget mejl inom en timme, skriv till <a href="mailto:' . FRAN . '">' . FRAN . '</a>.</div>');
}
// ---------- Kundens sida ----------
if (isset($_REQUEST['n'])) {
  $kod = preg_replace('/[^a-f0-9]/', '', falt($_REQUEST, 'n')); $P = las_json($PF);
  if ($P === null) sida('Försök igen', '<h1>Sidan kan inte visas just nu</h1><div class="kort fel">Felet är vårt och ditt köp gäller. Försök igen om en stund, eller skriv till <a href="mailto:' . FRAN . '">' . FRAN . '</a>.</div>', 500);
  $k = strlen($kod) === 48 ? ($P[$kod] ?? null) : null; $hela = $k && empty($k['mkod']);   // äldre köp har bara en kod, och den skickades i mejlet
  if (!$k && strlen($kod) === 48) foreach ($P as $x) if (hash_equals($x['mkod'] ?? '', $kod)) { $k = $x; $hela = true; }
  $min = fn($x) => $x['epost'] === ($k['epost'] ?? '') && ($hela || ($x['via'] ?? '') === $k['kod']);   // vilka bevakningar den här koden får se och ta bort
  if (!$k) sida('Länken fungerar inte', '<h1>Länken fungerar inte</h1><div class="kort">Använd länken i mejlet du fick när du köpte bevakningen. Hittar du inte mejlet? Skriv till <a href="mailto:' . FRAN . '">' . FRAN . '</a> från adressen du köpte med, så skickar vi länken igen.</div>', 404);
  if ($k['angrat']) sida('Köpet är ångrat', '<h1>Köpet är ångrat</h1><div class="kort">Vi har tagit emot din ånger ' . dat($k['angrat']) . ' och betalar tillbaka ' . kr(PRIS) . ' till samma betalsätt inom 14 dagar.</div>');
  if ($k['till'] < time()) sida('Bevakningen har gått ut', '<h1>Bevakningen har gått ut</h1><div class="kort">Den gällde till ' . dat($k['till']) . '. Inget dras automatiskt.</div>');
  $M = modeller(); $a = falt($_POST, 'atgard'); $not = isset($_GET['ny']) ? '<div class="kort ok"><b>Tack, betalningen är klar.</b><br>Välj bilarna du vill bevaka. ' . (($k['mejl_vantar'] ?? 0) === 1 ? '<b>Mejlet med din länk gick inte att skicka.</b> Spara den här sidan som bokmärke, så hittar du tillbaka.' : 'Vi har också mejlat länken till den här sidan till ' . e($k['epost']) . '.') . ' Är adressen fel? Skriv till <a href="mailto:' . FRAN . '">' . FRAN . '</a>.</div>' : '';
  $mk = preg_replace('/[^a-z0-9\-]/', '', falt($_REQUEST, 'bil'));
  if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    if ($a === 'lagg' && isset($M[$mk])) { $h = historik($mk); $pris = $h ? (int)end($h)[1] : 0;
      $r = $pris ? med($BF, function (&$d) use ($k, $mk, $M, $pris, $min) { $d += ['bev' => [], 'timme' => [], 'kord' => '']; foreach ($d['bev'] as &$x) if ($min($x) && $x['mkey'] === $mk) { $x['ok'] = $x['ok'] ?: time(); return $x['pris']; }
        $d['bev'][] = ['epost' => $k['epost'], 'mkey' => $mk, 'namn' => $M[$mk], 'pris' => $pris, 'kod' => bin2hex(random_bytes(16)), 'av' => bin2hex(random_bytes(16)), 't' => time(), 'ok' => time(), 'plus' => 1, 'via' => $k['kod']]; return $pris; }) : null;
      $not = $r ? '<div class="kort ok">Du bevakar nu <b>' . e($M[$mk]) . '</b>. Vi mejlar när det billigaste priset blir lägre än ' . kr($r) . '/mån.</div>' : '<div class="kort fel">Det gick inte att spara. Försök igen om en stund.</div>'; }
    if ($a === 'bort') { $r = med($BF, function (&$d) use ($min, $mk) { $d['bev'] = array_values(array_filter($d['bev'] ?? [], fn($x) => !($min($x) && $x['mkey'] === $mk))); return 1; }); $not = $r ? '<div class="kort ok">Bevakningen är borttagen.</div>' : '<div class="kort fel">Det gick inte att ta bort bevakningen. Försök igen om en stund.</div>'; }
    if ($a === 'angra' && time() < $k['t'] + (ANGER_DAGAR + 1) * 86400) {
      if (empty($_POST['saker'])) sida('Ångra köpet', '<h1>Ångra köpet</h1><form method="post" class="kort"><p>Köp: Prisbevakning Plus, ' . kr(PRIS) . ', ' . dat($k['t']) . '<br>E-post: ' . e($k['epost']) . '</p><p>Du får tillbaka hela beloppet och dina bevakningar avslutas.</p><input type="hidden" name="n" value="' . e($kod) . '"><input type="hidden" name="atgard" value="angra"><input type="hidden" name="saker" value="1"><button>Bekräfta att jag ångrar köpet</button></form><p><a href="plus.php?n=' . e($kod) . '">Nej, gå tillbaka</a></p>');
      $r = med($PF, function (&$d) use ($k) { $kod = $k['kod']; if ($d[$kod]['angrat']) return 2; $d[$kod]['angrat'] = time(); return isset(plus_aktiva($d)[$d[$kod]['epost']]) ? 3 : 1; });   // 2 = redan ångrat, 3 = kunden har ett annat köp som gäller
      if (!$r) sida('Försök igen', '<h1>Det gick inte att spara</h1><div class="kort fel">Mejla ' . FRAN . ' och skriv att du ångrar köpet, så räknas det från i dag.</div>', 500);
      if ($r === 2) { header('Location: plus.php?n=' . $kod, true, 303); exit; }   // dubbelklick: inga dubbla mejl
      if ($r === 1) med($BF, function (&$d) use ($k) { $d['bev'] = array_values(array_filter($d['bev'] ?? [], fn($x) => !($x['epost'] === $k['epost'] && !empty($x['plus'])))); return 1; });
      mejl($k['epost'], 'Vi har tagit emot din ånger', "Hej!\n\nDu ångrade köpet av Prisbevakning Plus " . dat(time()) . ' kl. ' . date('H:i') . ".\nKöpnummer: " . substr($k['kod'], 0, 8) . "\n\nVi betalar tillbaka " . kr(PRIS) . " till samma betalsätt inom 14 dagar. " . ($r === 1 ? 'Dina bevakningar är avslutade.' : 'Dina bevakningar fortsätter, eftersom du har ett annat köp som gäller.') . "\n\nJämföra Privatleasing");
      mejl(FRAN, 'Ångrat köp – betala tillbaka ' . kr(PRIS), "Betala tillbaka i Stripe: {$k['betalning']}\nKund: {$k['epost']}\nKöpnummer: " . substr($k['kod'], 0, 8));
      header('Location: plus.php?n=' . $kod, true, 303); exit;
    }
  }
  $B = las_json($BF) ?: []; $mina = array_values(array_filter($B['bev'] ?? [], fn($x) => $min($x) && $x['ok'])); $mina = array_values(array_column($mina, null, 'mkey')); $har = array_column($mina, 'mkey'); $dold = '<input type="hidden" name="n" value="' . e($kod) . '">';
  $u = '<h1>Mina bevakningar</h1><p class="liten">Gäller till ' . dat($k['till']) . '. Förlängs inte automatiskt.</p>' . $not;
  if ($mk !== '' && isset($M[$mk])) { $h = historik($mk);
    $u .= '<div class="kort" id="historik"><h2>Prishistorik: ' . e($M[$mk]) . '</h2>' . graf($h);
    if ($h) { $p = array_column($h, 1); $nu = (int)end($p); $u .= '<div class="tal"><div>Nu<b>' . kr($nu) . '</b></div><div>Lägst<b>' . kr(min($p)) . '</b></div><div>Högst<b>' . kr(max($p)) . '</b></div></div><p>' . ($nu <= min($p) ? 'Det är det lägsta pris vi har mätt på bilen.' : 'Priset är ' . kr($nu - min($p)) . ' i månaden högre än det lägsta vi har sett.') . '</p>'
      . '<p class="liten">Billigaste erbjudandet per månad i faktisk kostnad, från ' . dat($h[0][0]) . '. Vi började mäta den ' . dat(MATSTART) . ', så kurvan blir längre för varje dag, upp till 12 månader.' . ($h[0][0] < KALLBYTE ? ' Vid den streckade linjen, ' . dat(KALLBYTE) . ', bytte vi till priser direkt från handlarna. Ett hopp där kan bero på bytet.' : '') . '</p>'; }
    $u .= (in_array($mk, $har, true) ? '' : '<form method="post">' . $dold . '<input type="hidden" name="bil" value="' . e($mk) . '"><input type="hidden" name="atgard" value="lagg"><button>Bevaka ' . e($M[$mk]) . '</button></form>') . '<p><a href="privatleasing-' . e($mk) . '.html">Se alla erbjudanden</a></p></div>'; }
  $u .= '<form method="get" class="kort"><h2>Välj bil</h2>' . $dold . '<select name="bil" aria-label="Bil">' . implode('', array_map(fn($x, $namn) => '<option value="' . e($x) . '"' . ($x === $mk ? ' selected' : '') . '>' . e($namn) . '</option>', array_keys($M), $M)) . '</select><p></p><button>Visa prishistorik</button></form><div class="kort"><h2>' . count($mina) . ' bevakade bilar</h2>';
  foreach ($mina as $x) $u .= '<div class="rad"><div><a href="plus.php?n=' . e($kod) . '&bil=' . e($x['mkey']) . '#historik"><b>' . e($x['namn']) . '</b></a><br><span class="liten">Mejl under ' . kr($x['pris']) . '/mån</span></div><form method="post">' . $dold . '<input type="hidden" name="bil" value="' . e($x['mkey']) . '"><input type="hidden" name="atgard" value="bort"><button class="ljus">Ta bort</button></form></div>';
  $u .= ($mina ? '' : '<p>Du bevakar ingen bil än. Välj en bil ovan. Du kan lägga till hur många du vill.</p>') . ($hela ? '' : '<p class="liten">Har du bevakat bilar tidigare med samma e-postadress? De visas när du öppnar länken i mejlet vi skickade.</p>') . '</div>';
  if (time() < $k['t'] + (ANGER_DAGAR + 1) * 86400) $u .= '<form method="post" class="kort"><h2>Ångra köpet</h2><p>Du kan ångra till och med ' . dat($k['t'] + ANGER_DAGAR * 86400) . ' och får tillbaka hela beloppet.</p>' . $dold . '<input type="hidden" name="atgard" value="angra"><button class="ljus">Ångra köpet här</button></form>';
  sida('Mina bevakningar', $u);
}
// ---------- Köpsidan ----------
if (!pa($I)) sida('Inte öppet än', '<h1>Inte öppet än</h1><div class="kort">Tjänsten har inte öppnat. Du kan bevaka priset gratis på bilens sida.</div>', 404);
$fel = isset($_GET['avbruten']) ? 'Betalningen avbröts och inget har dragits. Du kan försöka igen här.' : '';
if ($_SERVER['REQUEST_METHOD'] === 'POST' && falt($_POST, 'atgard') === 'kop') {
  $ep = strtolower(falt($_POST, 'epost', 120));
  if (falt($_POST, 'webbplats') !== '') sida('Tack', '<h1>Tack</h1>');
  if (!filter_var($ep, FILTER_VALIDATE_EMAIL)) $fel = 'Skriv en giltig e-postadress.'; elseif (($_POST['villkor'] ?? '') !== '1') $fel = 'Godkänn köpvillkoren för att fortsätta.';
  else {
    $s = stripe('/v1/checkout/sessions', ['mode' => 'payment', 'locale' => 'sv', 'customer_email' => $ep, 'success_url' => SAJT . 'plus.php?klar={CHECKOUT_SESSION_ID}', 'cancel_url' => SAJT . 'plus.php?avbruten=1', 'metadata' => ['produkt' => 'bevakning-plus', 'epost' => $ep],
      'line_items' => [['quantity' => 1, 'price_data' => ['currency' => 'sek', 'unit_amount' => PRIS * 100, 'product_data' => ['name' => 'Prisbevakning Plus, 12 månader']]]]]);
    if ($s && preg_match('~^https://~', $s['url'] ?? '')) { header('Location: ' . $s['url'], true, 303); exit; }
    $fel = 'Betalningen kunde inte startas just nu. Inget har dragits. Försök igen om en stund.';
  }
}
$ex = historik('volvo-ex30');
sida('Prisbevakning Plus', '<h1>Bevaka så många bilar du vill</h1><p>Vi mejlar när priset sjunker, och du ser om dagens pris är bra jämfört med tidigare.</p>' . ($fel ? '<div class="kort fel" role="alert">' . e($fel) . '</div>' : '')
  . '<div class="kort"><span class="stor">' . kr(PRIS) . '</span> <span class="liten">en gång, för 12 månader</span><ul><li>Obegränsat antal bevakade bilar</li><li>Mejl när billigaste priset blir lägre</li><li>Prishistorik för alla bilar, från ' . dat(MATSTART) . ' och upp till 12 månader bakåt</li><li>Ingen automatisk förlängning</li></ul>'
  . '<form method="post"><input type="hidden" name="atgard" value="kop"><input type="text" name="webbplats" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px"><label>Din e-postadress<input type="email" name="epost" required autocomplete="email" placeholder="din@epost.se" value="' . e(falt($_POST, 'epost', 120)) . '"></label>'
  . '<label class="kryss"><input type="checkbox" name="villkor" value="1" required><span>Jag godkänner <a href="#villkor">köpvillkoren</a> och att tjänsten startar direkt.</span></label><button>Betala ' . kr(PRIS) . '</button></form><p class="liten">Du betalar på en säker sida hos Stripe. Vi ser aldrig ditt kortnummer.</p></div>'
  . ($ex ? '<div class="kort"><h2>Så ser prishistoriken ut: Volvo EX30</h2>' . graf($ex) . '<p class="liten">Billigaste erbjudandet per månad i faktisk kostnad. Den streckade linjen visar när vi bytte till priser direkt från handlarna, ' . dat(KALLBYTE) . '.</p></div>' : '')
  . '<div class="kort" id="villkor"><h2>Köpvillkor</h2><ul><li><b>Pris:</b> ' . kr(PRIS) . ' totalt, inklusive eventuell moms. Engångsköp.</li><li><b>Tid:</b> startar direkt och gäller i 12 månader. Sedan upphör den av sig själv.</li><li><b>Historiken</b> börjar ' . dat(MATSTART) . '. Vi kan alltså inte visa 12 hela månader förrän i november 2027. Nya modeller har kortare historik.</li><li><b>Priserna</b> hämtas en gång per dygn från säljarnas annonser. De kan ändras, och säljarens pris gäller alltid.</li>'
  . '<li><b>Ångerrätt:</b> du kan ångra köpet i ' . ANGER_DAGAR . ' dagar och får tillbaka hela beloppet, även om du har börjat använda tjänsten. Tryck på Ångra köpet på din sida eller mejla oss.</li><li><b>Fel på tjänsten:</b> mejla oss så rättar vi det eller betalar tillbaka. Är vi inte överens kan du vända dig till Allmänna reklamationsnämnden, <a href="https://www.arn.se">arn.se</a>.</li><li><b>Personuppgifter:</b> vi sparar din e-postadress, dina bevakningar och köpet. Betalningen hanteras av Stripe. Läs <a href="integritetspolicy.html#plus">integritetspolicyn</a>.</li></ul><p class="liten">Säljare: ' . saljare_text($I) . '</p></div>');
