<?php
// Jämföra Privatleasing – hämtar nya versioner av sidan själv, så att ingen dator behöver vara på.
//  Körs av bevaka.php?kor=1 (varje besökares webbläsare knuffar igång den en gång per dag) eller genom att öppna /hamta.php.
//  Läser version.json på grenen strato-paket. Är den ny hämtas zip-filen, kontrolleras mot sin kontrollsumma, packas upp vid sidan av
//  och läggs sedan ut fil för fil. Stämmer något inte ändras ingenting. Adressen är fast och inget i anropet påverkar vad som hämtas.
//  statistik.php, uppdatera.php och data/ rörs aldrig. Läget sparas i data/hamta.json.
const HAMTA_MINUTER = 10;       // minsta tid mellan två kontroller
const HAMTA_MINFILER = 800; const HAMTA_MINERBJ = 2000;

function hamta_url($u, $till = null) {        // text, eller true när svaret skrivits till filen $till. false = misslyckades
  if (function_exists('curl_init')) {
    $c = curl_init($u); $fp = $till ? fopen($till, 'wb') : null; if ($till && !$fp) return false;
    curl_setopt_array($c, [CURLOPT_FOLLOWLOCATION => false, CURLOPT_CONNECTTIMEOUT => 10, CURLOPT_TIMEOUT => $till ? 180 : 15, CURLOPT_FAILONERROR => true, CURLOPT_USERAGENT => 'jamforprivatleasing.se'] + ($fp ? [CURLOPT_FILE => $fp] : [CURLOPT_RETURNTRANSFER => true]));
    $s = curl_exec($c); if ($fp) fclose($fp); return $s;
  }
  $x = stream_context_create(['http' => ['timeout' => $till ? 180 : 15, 'follow_location' => 0, 'user_agent' => 'jamforprivatleasing.se']]);
  return $till ? @copy($u, $till, $x) : @file_get_contents($u, false, $x);
}
function hamta_rensa($m) {
  if (!is_dir($m)) return;
  foreach (new RecursiveIteratorIterator(new RecursiveDirectoryIterator($m, FilesystemIterator::SKIP_DOTS), RecursiveIteratorIterator::CHILD_FIRST) as $f) $f->isDir() ? @rmdir($f->getPathname()) : @unlink($f->getPathname());
  @rmdir($m);
}
function hamta_lagg_ut($v, $rot, $mapp) {     // null = klart, annars vad som gick fel. Inget på sidan ändras förrän alla kontroller är godkända
  $zip = $mapp . '/ny.zip'; $ny = $mapp . '/ny';
  hamta_rensa($ny); @unlink($zip);
  if (!class_exists('ZipArchive')) return 'servern saknar zip-stöd';
  if (!hamta_url(HAMTA_BAS . 'jamforprivatleasing.zip', $zip)) return 'zip-filen gick inte att hämta';
  if (!hash_equals($v['sha256'], (string)hash_file('sha256', $zip))) return 'kontrollsumman stämmer inte (GitHub kan ligga några minuter efter)';
  $z = new ZipArchive(); if ($z->open($zip) !== true) return 'zip-filen gick inte att öppna';
  $filer = [];
  for ($i = 0; $i < $z->numFiles; $i++) {
    $n = $z->getNameIndex($i); if (substr($n, -1) === '/') continue;
    if (!preg_match('~^[\w.][\w.\- ()]*(/[\w][\w.\- ()]*)*$~', $n) || strpos($n, '..') !== false) return 'otillåtet filnamn i zip-filen';
    if (preg_match('~^(data/|statistik\.php$|uppdatera\.php$)~i', $n)) return 'zip-filen innehåller en skyddad fil';
    $filer[] = $n;
  }
  if (count($filer) < HAMTA_MINFILER || array_diff(['index.html', 'app.js', '.htaccess', 'erbjudanden.json', 'bevaka.php', 'hamta.php'], $filer)) return 'zip-filen är inte komplett';
  if (!@mkdir($ny, 0750) || !$z->extractTo($ny)) { hamta_rensa($ny); return 'uppackningen misslyckades'; }
  $z->close(); @unlink($zip);
  $e = json_decode((string)@file_get_contents($ny . '/erbjudanden.json'), true); if (is_array($e) && !array_is_list($e)) foreach ($e as $x) if (is_array($x) && array_is_list($x) && count($x) > 50) { $e = $x; break; }
  if (!is_array($e) || count($e) < HAMTA_MINERBJ) { hamta_rensa($ny); return 'för få erbjudanden i den nya versionen'; }
  // Bilder och skript först, sidorna sedan och .htaccess sist, så att en sida aldrig pekar på något som inte finns än
  $vikt = fn($n) => $n === '.htaccess' ? 3 : (preg_match('~\.php$~', $n) ? 2 : (preg_match('~\.html$~', $n) ? 1 : 0));
  usort($filer, fn($a, $b) => $vikt($a) <=> $vikt($b));
  $fel = 0;
  foreach ($filer as $n) {
    $mal = $rot . '/' . $n; if (!is_dir(dirname($mal))) @mkdir(dirname($mal), 0755, true);
    @chmod($ny . '/' . $n, 0644); if (!@rename($ny . '/' . $n, $mal)) $fel++;     // rename byter filen i ett steg: besökaren får aldrig en halv fil
  }
  hamta_rensa($ny); if (function_exists('opcache_reset')) @opcache_reset();
  return $fel ? "$fel filer gick inte att skriva" : null;
}
function hamta_ny_version() {
  $rot = __DIR__; $mapp = $rot . '/data'; $test = getenv('JP_HAMTA');      // JP_HAMTA: bara för tester på den egna datorn
  if (!defined('HAMTA_BAS')) define('HAMTA_BAS', $test ?: 'https://raw.githubusercontent.com/erikgustavgustafsson-gif/planboksskolan-videor/strato-paket/');
  if (!$test && php_sapi_name() === 'cli-server') return 'testserver: hämtar inget';
  ignore_user_abort(true); @set_time_limit(400);
  $fp = @fopen($mapp . '/hamta.json', 'c+'); if (!$fp) return 'kan inte skriva i data';
  if (!flock($fp, LOCK_EX | LOCK_NB)) { fclose($fp); return 'en hämtning pågår redan'; }
  $L = json_decode((string)stream_get_contents($fp), true) ?: []; $nu = time();
  $spara = function () use (&$L, $fp) { rewind($fp); ftruncate($fp, 0); fwrite($fp, json_encode($L, JSON_UNESCAPED_UNICODE)); fflush($fp); };
  if ($nu - ($L['koll'] ?? 0) < HAMTA_MINUTER * 60) { fclose($fp); return 'kontrollerades nyss. Version ute: ' . ($L['version'] ?? 'okänd') . (!empty($L['fel']) ? '. Senaste fel: ' . $L['fel'] : ''); }
  $L['koll'] = $nu; $spara();
  $v = json_decode((string)hamta_url(HAMTA_BAS . 'version.json'), true); $svar = 'sidan är redan uppdaterad'; $fel = null;
  if (!is_array($v) || !preg_match('~^[a-f0-9]{64}$~', $v['sha256'] ?? '') || !preg_match('~^\d{4}-\d\d-\d\d \d\d:\d\d$~', $v['tid'] ?? '')) $fel = 'versionsfilen gick inte att läsa';
  elseif ($v['sha256'] !== ($L['sha256'] ?? '')) {
    if ($v['tid'] < ($L['version'] ?? '')) $fel = 'versionen är äldre än den som ligger ute';
    else {
      $fel = hamta_lagg_ut($v, $rot, $mapp);
      if (!$fel) { $L['sha256'] = $v['sha256']; $L['version'] = $v['tid']; $L['utlagd'] = $nu; $svar = 'ny version utlagd'; }
    }
  }
  if ($fel) {
    $L['fel'] = $fel; $L['felfran'] = $L['felfran'] ?? $nu; $svar = $fel;
    if ($nu - $L['felfran'] > 3 * 3600 && ($L['mejlat'] ?? '') !== date('Y-m-d')) {       // felet har varat i tre timmar: ett mejl per dag
      $L['mejlat'] = date('Y-m-d'); $h = "From: kontakt@jamforprivatleasing.se\r\nContent-Type: text/plain; charset=UTF-8";
      @mail('kontakt@jamforprivatleasing.se', '=?UTF-8?B?' . base64_encode('Sidan kunde inte uppdateras') . '?=', "Den nya versionen av sidan kunde inte läggas ut: $fel.\n\nDen gamla versionen ligger kvar och fungerar. Visa det här mejlet för Claude.", $h, '-fkontakt@jamforprivatleasing.se');
    }
  } else unset($L['fel'], $L['felfran'], $L['mejlat']);
  $spara(); flock($fp, LOCK_UN); fclose($fp);
  if ($svar === 'ny version utlagd') {      // meddela sökmotorerna med den nya sidlistan
    $k = preg_match("~hash_equals\('([a-f0-9]+)'~", (string)@file_get_contents($rot . '/indexnow.php'), $m) ? $m[1] : '';
    if ($k && !$test) { $s = hamta_url('https://jamforprivatleasing.se/indexnow.php?k=' . $k); if ($s === false) error_log('hamta.php: indexnow svarade inte'); }
  }
  return $svar . (isset($L['version']) ? '. Version ute: ' . $L['version'] : '');
}
if (basename((string)($_SERVER['SCRIPT_FILENAME'] ?? '')) === 'hamta.php') {     // öppnad direkt
  ini_set('display_errors', '0'); header('Content-Type: text/plain; charset=utf-8'); header('Cache-Control: no-store'); header('X-Robots-Tag: noindex');
  if (($_SERVER['REQUEST_METHOD'] ?? '') === 'HEAD') exit;
  echo ucfirst(hamta_ny_version()), ".\n";
}
