<?php
// Jämföra Privatleasing – Eriks statistiköversikt. Öppna: oversikt.php?nyckel=DIN_NYCKEL
// Här står bara en SHA-256-kontrollsumma av nyckeln, aldrig själva nyckeln – därför får filen ligga i det publika repot.
const NYCKEL_SHA256 = '25ddbd2af0c08ffac804e2956e18934d17fd91364f07f43e7e3f8e396fde84fe';
ini_set('display_errors', '0');
header('X-Robots-Tag: noindex');
header('Referrer-Policy: no-referrer');   // nyckeln i adressen ska inte följa med till nästa sida
header('Cache-Control: no-store');
$nyckel = is_string($_GET['nyckel'] ?? null) ? $_GET['nyckel'] : '';
// Samma nyckel som statistik.php fungerar också (den läses från statistik.php på servern, som inte finns i repot).
preg_match("/NYCKEL\s*=\s*'([A-Za-z0-9]+)'/", (string)@file_get_contents(__DIR__ . '/statistik.php'), $_m);
$ok = $nyckel !== '' && (hash_equals(NYCKEL_SHA256, hash('sha256', $nyckel)) || (!empty($_m[1]) && hash_equals($_m[1], $nyckel)));
if (!$ok) { http_response_code(404); exit('Sidan finns inte.'); }
if (isset($_GET['live'])) {   // "Just nu": besökare med aktivitet de senaste 3 minuterna
  header('Content-Type: application/json; charset=utf-8'); header('Cache-Control: no-store');
  $live = json_decode((string)@file_get_contents(__DIR__ . '/data/live.json'), true) ?: [];
  $sidor = []; $kall = []; $antal = 0;
  foreach ($live as $v) { if (time() - ($v['t'] ?? 0) > 180) continue; $antal++; $sidor[$v['p'] ?? '/'] = ($sidor[$v['p'] ?? '/'] ?? 0) + 1; if (!empty($v['k'])) $kall[$v['k']] = ($kall[$v['k']] ?? 0) + 1; }
  arsort($sidor); arsort($kall);
  exit(json_encode(['antal' => $antal, 'sidor' => $sidor, 'kallor' => $kall], JSON_UNESCAPED_UNICODE));
}

$manad = preg_match('/^\d{4}-\d{2}$/', is_string($_GET['m'] ?? null) ? $_GET['m'] : '') ? $_GET['m'] : date('Y-m');
$fil = __DIR__ . '/data/stat-' . $manad . '.json';
$d = is_file($fil) ? (json_decode(file_get_contents($fil), true) ?: []) : [];
$filer = glob(__DIR__ . '/data/stat-*.json') ?: []; rsort($filer);
$dagar = $d['dagar'] ?? []; krsort($dagar);
$H = ['visa' => 'Sidvisningar', 'utlank' => 'Klick till erbjudanden', 'kontakt-annons' => 'Klick till annonsen', 'kontaktruta' => 'Öppnade kontakt', 'kontakt-ring' => 'Ringde', 'kontakt-sms' => 'Sms', 'kontakt-mejl' => 'Mejl', 'kontakt-skickat' => 'Förfrågan skickad', 'sparad' => 'Sparade bilar', 'annons' => 'Klick på annonser'];
$sum = array_fill_keys(array_keys($H), 0);
foreach ($dagar as $v) foreach ($sum as $k => $_) $sum[$k] += $v[$k] ?? 0;
$idag = $dagar[date('Y-m-d')] ?? [];
$bes = array_map('count', $d['besokare'] ?? []);
// Från 4 dec 2026 räknas bara besökare som scrollat, tryckt eller stannat 10 sekunder (robotar som bara hämtar sidan räknas bort)
if (!empty($d['manniskor'])) { $forsta = min(array_keys($d['manniskor'])); foreach ($bes as $dg => $_) if ($dg >= $forsta) $bes[$dg] = count($d['manniskor'][$dg] ?? []); } $klk = array_map('count', $d['klickare'] ?? []);
$besSum = array_sum($bes); $klkSum = array_sum($klk);
// Äldre rader där ChatGPT räknades som "Kampanjlänk: chatgpt.com" slås ihop med ChatGPT
foreach (['kallor', 'kallpers', 'landning'] as $_f) if (isset($d[$_f]['Kampanjlänk: chatgpt.com'])) {
  $gammal = $d[$_f]['Kampanjlänk: chatgpt.com']; unset($d[$_f]['Kampanjlänk: chatgpt.com']);
  if ($_f === 'kallor') $d[$_f]['ChatGPT'] = ($d[$_f]['ChatGPT'] ?? 0) + $gammal;
  elseif ($_f === 'kallpers') foreach ($gammal as $dg => $koder) $d[$_f]['ChatGPT'][$dg] = ($d[$_f]['ChatGPT'][$dg] ?? []) + $koder;
  else foreach ($gammal as $sd => $x) $d[$_f]['ChatGPT'][$sd] = ($d[$_f]['ChatGPT'][$sd] ?? 0) + $x;
}
$kallor = $d['kallor'] ?? []; $kallPers = []; foreach (($d['kallpers'] ?? []) as $kn => $dg) $kallPers[$kn] = array_sum(array_map('count', $dg));
uksort($kallor, fn($a, $b) => ($kallPers[$b] ?? 0) <=> ($kallPers[$a] ?? 0) ?: $kallor[$b] <=> $kallor[$a]);
$saljUnika = []; foreach (($d['saljklick'] ?? []) as $sn => $dg) $saljUnika[$sn] = array_sum(array_map('count', $dg));
$sidor = $d['sidor'] ?? []; arsort($sidor);
$bilar = [];
foreach (($d['bilar'] ?? []) as $hand => $lista) foreach ($lista as $b => $x) $bilar[$b] = ($bilar[$b] ?? 0) + $x;
arsort($bilar);
$salj = $d['saljare'] ?? [];
$tot = fn($v) => array_sum(array_map('intval', $v));
uasort($salj, fn($a, $b) => $tot($b) <=> $tot($a));
// Konton (Mina sidor): räknar bara antal och datum – inga e-postadresser eller namn visas här
$kTot = 0; $kManad = 0; $kIdag = 0; $kAktiva = 0; $kDag = [];
foreach (glob(__DIR__ . '/data/konto-*/anv/*.json') ?: [] as $f) {
  $a = json_decode((string)@file_get_contents($f), true); if (!is_array($a)) continue;
  $kTot++; $sk = (int)($a['skapad'] ?? 0);
  if ($sk && date('Y-m', $sk) === $manad) { $kManad++; $kDag[date('Y-m-d', $sk)] = ($kDag[date('Y-m-d', $sk)] ?? 0) + 1; }
  if ($sk && date('Y-m-d', $sk) === date('Y-m-d')) $kIdag++;
  if ((int)($a['senast'] ?? 0) > time() - 86400 * 30) $kAktiva++;
}
$h = fn($t) => htmlspecialchars((string)$t, ENT_QUOTES);
$n = fn($x) => number_format((int)$x, 0, ',', ' ');
$q = '?nyckel=' . rawurlencode($nyckel);
$max = max(array_merge([1], array_map(fn($v) => (int)($v['visa'] ?? 0), array_values($dagar))));
?><!doctype html><html lang="sv"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Statistik – Jämföra Privatleasing</title>
<style>body{font-family:system-ui,sans-serif;margin:0;background:#F5F7FA;color:#0E2A47}header{background:#0E2A47;color:#fff;padding:18px 16px}header b{letter-spacing:.3em}main{max-width:820px;margin:0 auto;padding:16px}
.k{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}.k div{background:#fff;border-radius:12px;padding:12px}.k b{display:block;font-size:26px}.k small{color:#5B6478}.k i{font-style:normal;font-size:12px;color:#5B6478}
table{width:100%;border-collapse:collapse;background:#fff;border-radius:12px;overflow:hidden;margin:8px 0 22px}td,th{padding:8px 10px;border-bottom:1px solid #E3E7EE;text-align:left;font-size:14px}th{background:#E3F4F1}td.r,th.r{text-align:right}
.stapel{display:inline-block;height:8px;background:#2BB3A0;border-radius:4px;vertical-align:middle;margin-left:6px}
h2{font-size:18px;margin:22px 0 4px}nav a{margin-right:10px;color:#0E2A47}@media(max-width:600px){.k{grid-template-columns:1fr 1fr}}</style></head><body>
<header><b>JÄMFÖRA</b> PRIVATLEASING · statistik <?= $h($manad) ?></header><main>
<nav><?php foreach ($filer as $f) { $m = substr(basename($f), 5, 7); echo '<a href="' . $q . '&m=' . $h($m) . '">' . $h($m) . '</a>'; } ?></nav>
<div id="live" style="margin-top:12px;padding:14px 16px;border-radius:14px;background:#0E2A47;color:#fff"><b style="font-size:15px"><span id="liveprick" style="display:inline-block;width:10px;height:10px;border-radius:50%;background:#2EC4B6;margin-right:8px"></span>Just nu på sajten: <span id="liveantal" style="font-size:22px">…</span></b><div id="livemer" style="font-size:13px;margin-top:6px;opacity:.85"></div></div>
<script>
(function () {
  const url = location.pathname + location.search + "&live=1";
  async function hamta() {
    try {
      const r = await fetch(url, { cache: "no-store" }); const d = await r.json();
      document.getElementById("liveantal").textContent = d.antal;
      const s = Object.entries(d.sidor).slice(0, 5).map(([p, n]) => p.replace(/^\//, "").replace(".html", "") + (n > 1 ? " (" + n + ")" : "")).join(", ");
      const k = Object.entries(d.kallor).map(([p, n]) => p + " " + n).join(", ");
      document.getElementById("livemer").textContent = d.antal ? ("Sidor: " + s + (k ? " · Kom från: " + k : "")) : "Ingen just nu. Uppdateras var 15:e sekund.";
    } catch (e) {}
  }
  hamta(); setInterval(hamta, 15000);
})();
</script>
<div class="k" style="margin-top:12px">
<div><small>Besökare</small><b><?= $n($besSum) ?></b><i>i dag <?= $n($bes[date('Y-m-d')] ?? 0) ?></i></div>
<div><small>Besökare som klickat vidare</small><b><?= $n($klkSum) ?></b><i>i dag <?= $n($klk[date('Y-m-d')] ?? 0) ?></i></div>
<div><small>Sidvisningar</small><b><?= $n($sum['visa']) ?></b><i>i dag <?= $n($idag['visa'] ?? 0) ?></i></div>
<div><small>Klick till erbjudanden</small><b><?= $n($sum['utlank'] + $sum['kontakt-annons']) ?></b><i>i dag <?= $n(($idag['utlank'] ?? 0) + ($idag['kontakt-annons'] ?? 0)) ?></i></div>
<?php if ($sum['annons']): ?><div><small>Klick på annonser</small><b><?= $n($sum['annons']) ?></b><i>i dag <?= $n($idag['annons'] ?? 0) ?></i></div>
<?php endif; ?><div><small>Kontakt med säljare</small><b><?= $n($sum['kontakt-ring'] + $sum['kontakt-sms'] + $sum['kontakt-mejl'] + $sum['kontakt-skickat']) ?></b><i>ring, sms, mejl, förfrågan</i></div>
<?php $bevd = json_decode((string)@file_get_contents(__DIR__ . '/data/bevakning.json'), true)['bev'] ?? []; $bevOk = count(array_filter($bevd, fn($x) => !empty($x['ok']))); ?>
<div><small>Prisbevakningar</small><b><?= $n($bevOk) ?></b><i>bekräftade · <?= $n(count($bevd) - $bevOk) ?> väntar · i dag <?= $n($idag['bevakning'] ?? 0) ?> nya</i></div>
<div><small>Konton totalt</small><b><?= $n($kTot) ?></b><i>aktiva senaste 30 dagarna <?= $n($kAktiva) ?></i></div>
<div><small>Nya konton <?= $h($manad) ?></small><b><?= $n($kManad) ?></b><i>i dag <?= $n($kIdag) ?></i></div>
</div>
<h2>Handlare som besökarna klickat till</h2><p style="margin:0 0 6px;color:#5B6478;font-size:13px">Det här kan du visa för en handlare. "Personer" räknar varje besökare en gång per dag.</p>
<div style="overflow-x:auto"><table><tr><th>Säljare</th><th class="r">Personer</th><th class="r">Klick</th><th class="r">Öppnade kontakt</th><th class="r">Ringde</th><th class="r">Mejl/sms</th><th class="r">Förfrågan</th></tr>
<?php foreach (array_slice($salj, 0, 60, true) as $s => $v): ?><tr><td><?= $h($s) ?></td><td class="r"><?= isset($saljUnika[$s]) ? $n($saljUnika[$s]) : '–' ?></td><td class="r"><?= $n(($v['utlank'] ?? 0) + ($v['kontakt-annons'] ?? 0)) ?></td><td class="r"><?= $n($v['kontaktruta'] ?? 0) ?></td><td class="r"><?= $n($v['kontakt-ring'] ?? 0) ?></td><td class="r"><?= $n(($v['kontakt-mejl'] ?? 0) + ($v['kontakt-sms'] ?? 0)) ?></td><td class="r"><?= $n($v['kontakt-skickat'] ?? 0) ?></td></tr><?php endforeach; if (!$salj) echo '<tr><td colspan="7">Inga ännu.</td></tr>'; ?></table></div>
<h2>Varifrån besökarna kommer</h2><p style="margin:0 0 6px;color:#5B6478;font-size:13px">Räknas när ett besök börjar. "Direkt" betyder att adressen skrevs in, kom från ett bokmärke eller från en app som inte visar varifrån länken kom (t.ex. Snapchat eller Messenger). Räknas från 2 december 2026.</p>
<table><tr><th>Källa</th><th class="r">Personer</th><th class="r">Besök</th></tr><?php foreach (array_slice($kallor, 0, 25, true) as $kn => $x): ?><tr><td><?= $h($kn) ?></td><td class="r"><?= $n($kallPers[$kn] ?? 0) ?></td><td class="r"><?= $n($x) ?></td></tr><?php endforeach; if (!$kallor) echo '<tr><td colspan="3">Inget räknat ännu.</td></tr>'; ?></table>
<h2>Var besöken började</h2><p style="margin:0 0 6px;color:#5B6478;font-size:13px">De sidor besökarna landade på först, per källa – visar vilka frågor ChatGPT, Google m.fl. skickar folk till oss för.</p>
<?php $land = $d['landning'] ?? []; uksort($land, fn($a, $b) => array_sum($land[$b]) <=> array_sum($land[$a])); if (!$land) echo '<p>Inget räknat ännu.</p>';
foreach (array_slice($land, 0, 6, true) as $kn => $sidorK): arsort($sidorK); ?>
<details<?= $kn === array_key_first($land) ? ' open' : '' ?> style="margin:0 0 8px"><summary><b><?= $h($kn) ?></b> – <?= $n(array_sum($sidorK)) ?> besök</summary>
<table><tr><th>Sida</th><th class="r">Besök</th></tr><?php foreach (array_slice($sidorK, 0, 15, true) as $sd => $x): ?><tr><td><a href="<?= $h($sd) ?>"><?= $h($sd) ?></a></td><td class="r"><?= $n($x) ?></td></tr><?php endforeach; ?></table></details>
<?php endforeach; ?>
<h2>Per dag</h2>
<div style="overflow-x:auto"><table><tr><th>Dag</th><th class="r">Besökare</th><th class="r">Visningar</th><th class="r">Klick</th><th class="r">Kontakt</th><th class="r">Nya konton</th></tr>
<?php foreach ($dagar as $dag => $v): $vis = $v['visa'] ?? 0; ?><tr><td><?= $h($dag) ?></td><td class="r"><?= isset($bes[$dag]) ? $n($bes[$dag]) : '–' ?></td><td class="r"><?= $n($vis) ?><span class="stapel" style="width:<?= round(60 * $vis / $max) ?>px"></span></td><td class="r"><?= $n(($v['utlank'] ?? 0) + ($v['kontakt-annons'] ?? 0)) ?></td><td class="r"><?= $n(($v['kontakt-ring'] ?? 0) + ($v['kontakt-sms'] ?? 0) + ($v['kontakt-mejl'] ?? 0) + ($v['kontakt-skickat'] ?? 0)) ?></td><td class="r"><?= $n($kDag[$dag] ?? 0) ?></td></tr><?php endforeach; if (!$dagar) echo '<tr><td colspan="6">Inget räknat den här månaden ännu.</td></tr>'; ?></table></div>
<h2>Mest besökta sidor</h2>
<table><tr><th>Sida</th><th class="r">Visningar</th></tr><?php foreach (array_slice($sidor, 0, 25, true) as $s => $x): ?><tr><td><?= $h($s) ?></td><td class="r"><?= $n($x) ?></td></tr><?php endforeach; if (!$sidor) echo '<tr><td colspan="2">–</td></tr>'; ?></table>
<h2>Bilar som fått klick</h2>
<table><tr><th>Bil</th><th class="r">Klick och kontakter</th></tr><?php foreach (array_slice($bilar, 0, 25, true) as $b => $x): ?><tr><td><?= $h($b) ?></td><td class="r"><?= $n($x) ?></td></tr><?php endforeach; if (!$bilar) echo '<tr><td colspan="2">–</td></tr>'; ?></table>
<p style="color:#5B6478;font-size:13px">Räknas av sajten själv, utan kakor. IP-adresser sparas aldrig – besökare räknas med en kod som byts varje dygn. Sökrobotar och testprogram räknas inte, och "Besökare" räknas från 2 december 2026. Från 4 december 2026 räknas bara besökare som scrollat, tryckt eller haft sidan öppen i 10 sekunder – program och AI-tjänster som bara hämtar sidan räknas bort (de syns fortfarande som sidvisningar). Ett besök över flera dagar räknas en gång per dag. Google Analytics räknar bara besökare som godkänt kakor, så siffrorna där blir lägre.</p></main></body></html>
