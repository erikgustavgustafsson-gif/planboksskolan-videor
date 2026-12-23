<?php
// Skickar alla adresser i sitemap.xml till IndexNow (Bing, DuckDuckGo, Ecosia, Yandex m.fl.) – gratis snabbindexering.
// Öppna https://jamforprivatleasing.se/indexnow.php?k=addd4b77d576202b9419a55f efter varje uppladdning.
ini_set('display_errors', '0');
if (!is_string($_GET['k'] ?? null) || !hash_equals('addd4b77d576202b9419a55f', $_GET['k'])) { http_response_code(404); exit; }
header('Content-Type: text/plain; charset=utf-8');
$xml = @file_get_contents(__DIR__ . '/sitemap.xml');
if (!$xml) { echo "Hittar inte sitemap.xml"; exit; }
preg_match_all('#<loc>([^<]+)</loc>#', $xml, $m);
$urls = array_values(array_unique($m[1]));
// Högst en gång per 10 minuter, så att ingen kan få sökmotorerna att stänga ute oss genom att öppna adressen om och om igen
$sparr = __DIR__ . '/data/indexnow.txt'; $lf = @fopen($sparr, 'c+');
if ($lf) {
  flock($lf, LOCK_EX); $kvar = 600 - (time() - (int)stream_get_contents($lf));
  if ($kvar > 0) { http_response_code(429); header('Retry-After: ' . $kvar); echo 'Listan skickades nyss. Vänta ' . (int)ceil($kvar / 60) . " min och öppna sidan igen om du har laddat upp något nytt.\n"; exit; }
  rewind($lf); ftruncate($lf, 0); fwrite($lf, (string)time()); fflush($lf); flock($lf, LOCK_UN);
}
$data = json_encode([
  'host' => 'jamforprivatleasing.se',
  'key' => '57ef8e3003528ddc515d27fd5530262d',
  'keyLocation' => 'https://jamforprivatleasing.se/57ef8e3003528ddc515d27fd5530262d.txt',
  'urlList' => array_slice($urls, 0, 10000)
]);
$ctx = stream_context_create(['http' => [
  'method' => 'POST',
  'header' => "Content-Type: application/json; charset=utf-8\r\n",
  'content' => $data, 'timeout' => 30, 'ignore_errors' => true
]]);
$ok = false;
echo "Skickar " . count($urls) . " adresser.\n\n";
foreach (getenv('JP_INDEXNOW') ? [getenv('JP_INDEXNOW')] : ['https://api.indexnow.org/indexnow', 'https://www.bing.com/indexnow', 'https://yandex.com/indexnow'] as $mal) {   // JP_INDEXNOW: bara för tester
  $http_response_header = null;
  $svar = @file_get_contents($mal, false, $ctx);
  $kod = isset($http_response_header[0]) ? $http_response_header[0] : 'inget svar';
  echo "$mal\n  $kod\n  " . substr(trim(strip_tags((string)$svar)), 0, 300) . "\n\n";
  if (strpos($kod, ' 200') !== false || strpos($kod, ' 202') !== false) $ok = true;
}
if (!$ok && $lf) { flock($lf, LOCK_EX); ftruncate($lf, 0); flock($lf, LOCK_UN); }   // inget kom fram: man får försöka igen direkt
echo $ok ? "Klart – sökmotorerna har fått listan.\n" : "Något gick fel – visa den här texten för Claude.\n";
