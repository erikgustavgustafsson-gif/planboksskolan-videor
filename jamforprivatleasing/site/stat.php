<?php
// Jämföra Privatleasing – enkel besöksräknare utan kakor.
// Sparar antal per dag, sida och händelse, och en dygnskod per besökare för att räkna unika. IP-adressen sparas aldrig, inga kakor.
ini_set('display_errors', '0');
header('Cache-Control: no-store');
foreach ([&$_POST, &$_GET] as &$_in) foreach ($_in as $_k => $_v) if (!is_string($_v)) unset($_in[$_k]);   // bara textfält, inga listor
unset($_in);
$ua = $_SERVER['HTTP_USER_AGENT'] ?? '';
// Sökrobotar, testverktyg och skript räknas inte. Riktiga webbläsare skickar alltid språkinställning.
if ($ua === '' || empty($_SERVER['HTTP_ACCEPT_LANGUAGE'])
    || preg_match('/bot|crawl|spider|slurp|preview|monitor|curl|wget|python|headless|lighthouse|pagespeed|inspectiontool|googleother|gtmetrix|facebookexternalhit|semrush|ahrefs|dataforseo|bytespider|gptbot|claude|chatgpt|perplexity|phantom|selenium|puppeteer|playwright|scrapy|httpclient|axios|node-fetch|go-http|java\//i', $ua)) { http_response_code(204); exit; }

$handelse = $_POST['t'] ?? $_GET['t'] ?? 'visa';
$TILLATNA = ['visa', 'konf', 'bestall', 'utlank', 'kontaktruta', 'kontakt-ring', 'kontakt-sms', 'kontakt-mejl', 'kontakt-annons', 'kontakt-skickat', 'sparad', 'puls', 'aktiv', 'bevakning', 'minbasta', 'leasinghjalp', 'annons'];
if (!in_array($handelse, $TILLATNA, true)) { http_response_code(204); exit; }
$sida = $_POST['p'] ?? $_GET['p'] ?? '/';
$sida = preg_replace('/[^a-z0-9\-\/\.]/', '', strtolower(substr($sida, 0, 80)));
if ($sida === '' ) $sida = '/';
$bil = preg_replace('/[^\p{L}\p{N} \-\.]/u', '', $_POST['b'] ?? '') ?? '';
$bil = trim(function_exists('mb_substr') ? mb_substr($bil, 0, 60) : preg_replace('/[^\x20-\x7E]/', '', substr($bil, 0, 60)));   // aldrig mitt i ett å, ä eller ö – då går filen inte att spara
$saljare = trim(preg_replace('/[^\p{L}\p{N} \-\.&\/]/u', '', $_POST['s'] ?? '') ?? ''); $saljare = function_exists('mb_substr') ? mb_substr($saljare, 0, 60) : substr($saljare, 0, 60);

$mapp = __DIR__ . '/data';
if (!is_dir($mapp)) { @mkdir($mapp, 0750, true); @file_put_contents($mapp . '/.htaccess', "Require all denied\nDeny from all\n"); }
$dag = date('Y-m-d');
// Unika besökare utan kakor: IP-adress och webbläsare blandas med ett slumpat salt som byts varje dygn och sedan raderas.
// Bara en kort kod sparas – aldrig IP-adressen – och efter dygnet går koden inte att koppla till någon.
$saltfil = $mapp . '/salt-' . $dag;
$salt = @file_get_contents($saltfil);
if (!$salt) { $salt = bin2hex(random_bytes(16)); @file_put_contents($saltfil, $salt); foreach (glob($mapp . '/salt-*') ?: [] as $g) if ($g !== $saltfil) @unlink($g); }
$kod = substr(hash('sha256', $salt . '|' . ($_SERVER['REMOTE_ADDR'] ?? '') . '|' . $ua), 0, 12);
// ---- Live: vilka som är på sajten just nu (senaste minuterna). Egen liten fil som rensas hela tiden. ----
$arIn = $handelse === 'aktiv' && ($_POST['in'] ?? '') === '1';   // källan räknas när besökaren visat att den är en människa
$kalla = '';
if ($arIn) {
  $ref = strtolower(preg_replace('/[^a-z0-9.\-]/i', '', substr($_POST['r'] ?? '', 0, 80)));
  $utm = strtolower(preg_replace('/[^a-z0-9_.\-]/i', '', substr($_POST['u'] ?? '', 0, 40)));
  $GRUPP = [['/(^|\.)gemini\.google\./', 'Gemini'], ['/(^|\.)google\./', 'Google'], ['/(^|\.)bing\.com$/', 'Bing'], ['/duckduckgo/', 'DuckDuckGo'],
    ['/chatgpt\.com$|openai\.com$/', 'ChatGPT'], ['/perplexity/', 'Perplexity'], ['/copilot|microsoft/', 'Copilot'], ['/claude\.ai$|anthropic/', 'Claude'],
    ['/facebook|fb\.com|fb\.me/', 'Facebook'], ['/instagram/', 'Instagram'], ['/tiktok/', 'TikTok'], ['/youtube|youtu\.be/', 'YouTube'],
    ['/reddit/', 'Reddit'], ['/flashback/', 'Flashback'], ['/(^|\.)t\.co$|twitter|x\.com$/', 'X/Twitter'], ['/linkedin/', 'LinkedIn'], ['/mail\.|outlook|gmail/', 'E-post']];
  $kalla = $ref === '' ? 'Direkt (adress, bokmärke eller app)' : preg_replace('/^www\./', '', $ref);
  foreach ($GRUPP as [$re, $namn]) if ($ref !== '' && preg_match($re, $ref)) { $kalla = $namn; break; }
  if ($utm !== '') {   // AI-tjänster m.fl. lägger till egen utm_source – visa dem med rätt namn
    $kalla = 'Kampanjlänk: ' . $utm;
    foreach ($GRUPP as [$re, $namn]) if (preg_match($re, $utm) || preg_match('/' . preg_quote(strtolower($namn), '/') . '/', $utm)) { $kalla = $namn; break; }
  }
}
$lf = @fopen($mapp . '/live.json', 'c+');
if ($lf) {
  flock($lf, LOCK_EX);
  $live = json_decode(stream_get_contents($lf) ?: '{}', true) ?: [];
  $nu = time();
  foreach ($live as $k => $v) if ($nu - ($v['t'] ?? 0) > 300) unset($live[$k]);
  // Live visar bara besökare som gjort något (scrollat, tryckt) – inte robotar som bara hämtar sidan
  if (count($live) < 2000 && (isset($live[$kod]) || !in_array($handelse, ['visa', 'puls'], true))) $live[$kod] = ['t' => $nu, 'p' => $handelse === 'puls' ? ($live[$kod]['p'] ?? $sida) : $sida, 'k' => $kalla !== '' ? $kalla : ($live[$kod]['k'] ?? '')];
  ftruncate($lf, 0); rewind($lf); fwrite($lf, json_encode($live, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE) ?: '{}'); fflush($lf); flock($lf, LOCK_UN); fclose($lf);
}
if ($handelse === 'puls') { http_response_code(204); exit; }   // pulsen räknas bara live, inte i månadsstatistiken

$fil = $mapp . '/stat-' . date('Y-m') . '.json';
$fp = @fopen($fil, 'c+');
if (!$fp) { http_response_code(204); exit; }
flock($fp, LOCK_EX);
$data = json_decode(stream_get_contents($fp) ?: '{}', true) ?: [];
$antal = ($data['besokare'][$dag][$kod] ?? 0) + 1;
if ($antal > 400) { flock($fp, LOCK_UN); fclose($fp); http_response_code(204); exit; }   // orimligt många händelser från samma besökare = ett program
$data['besokare'][$dag][$kod] = $antal;
if ($handelse !== 'visa') $data['manniskor'][$dag][$kod] = 1;   // har scrollat, tryckt eller klickat = riktig besökare
if ($handelse === 'utlank' || $handelse === 'kontakt-annons') { $data['klickare'][$dag][$kod] = 1; if ($saljare !== '') $data['saljklick'][$saljare][$dag][$kod] = 1; }
$data['dagar'][$dag][$handelse] = ($data['dagar'][$dag][$handelse] ?? 0) + 1;
// Varifrån besökaren kom (bara när besöket börjar): domänen på sidan innan, grupperad. Hela adressen sparas aldrig.
if ($arIn) {
  $data['kallor'][$kalla] = ($data['kallor'][$kalla] ?? 0) + 1;
  $data['kallpers'][$kalla][$dag][$kod] = 1;
  // Vilken sida besöket började på, per källa (sidans adress på vår egen sajt)
  $land = substr(preg_replace('/[^a-z0-9\-_.\/]/i', '', $_POST['p'] ?? ''), 0, 80);
  if ($land !== '') $data['landning'][$kalla][$land] = ($data['landning'][$kalla][$land] ?? 0) + 1;
}
if ($handelse === 'visa') $data['sidor'][$sida] = ($data['sidor'][$sida] ?? 0) + 1;
if ($bil !== '' && $handelse !== 'visa') $data['bilar'][$handelse][$bil] = ($data['bilar'][$handelse][$bil] ?? 0) + 1;
// Per säljare: klick till annonsen, öppnad kontaktruta, ring/sms/mejl och skickade förfrågningar
if ($saljare !== '' && $handelse !== 'visa') $data['saljare'][$saljare][$handelse] = ($data['saljare'][$saljare][$handelse] ?? 0) + 1;
$ut = json_encode($data, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
if ($ut !== false) { ftruncate($fp, 0); rewind($fp); fwrite($fp, $ut); fflush($fp); }   // hellre behålla gårdagens siffror än att spara en tom fil
 flock($fp, LOCK_UN); fclose($fp);
http_response_code(204);
