"""Gemensam hämtare: följer robots.txt (jokertecken + Crawl-delay), högst 2 anrop/s per sajt, stannar vid 401/403/429."""
import re, time, subprocess, urllib.parse, html, threading
UA = "Mozilla/5.0 (compatible; JamforaPrivatleasing-bot/1.0; +https://jamforprivatleasing.se)"
AI = ("claudebot", "claude-searchbot", "claude-user", "anthropic-ai", "claude-web")
_rob, _sist, _las, _stopp = {}, {}, threading.Lock(), {}
def _curl(u):
    p = subprocess.run(["curl", "-sL", "--compressed", "-m", "60", "-A", UA, "-w", "\n@@%{http_code} %{url_effective}", u], capture_output=True)
    s = p.stdout.decode("utf-8", "replace"); i = s.rfind("\n@@")
    k, _, e = s[i+3:].partition(" "); return int(k or 0), e, s[:i]
def _robots(host):
    if host in _rob: return _rob[host]
    k, _, t = _curl(f"https://{host}/robots.txt"); grupper, ag, ny = {}, [], True
    if k == 200 and "<html" not in t[:300].lower():
        for r in t.replace("\ufeff", "").splitlines():
            r = r.split("#")[0].strip(); a, _, b = r.partition(":"); a = a.strip().lower(); b = b.strip()
            if a == "user-agent":
                if not ny: ag, ny = [], True
                ag.append(b.lower()); grupper.setdefault(b.lower(), [])
            elif a in ("allow", "disallow", "crawl-delay"):
                ny = False
                for g in ag: grupper[g].append((a, b))
    # regler för * och för Anthropics robotar gäller båda (det är Claude som kör)
    _rob[host] = [grupper[g] for g in ("*",) + AI if g in grupper]; return _rob[host]
def tillaten(u):
    p = urllib.parse.urlsplit(u); v = (p.path or "/") + ("?" + p.query if p.query else "")
    for regler in _robots(p.netloc):
        b = (-1, True)
        for a, m in regler:
            if a == "crawl-delay" or not m: continue
            rx = re.escape(m).replace(r"\*", ".*"); rx = rx[:-2] + "$" if rx.endswith(r"\$") else rx
            if re.match(rx, v): b = max(b, (len(m), a == "allow"))
        if not b[1]: return False
    return True
def hamta(u):
    """-> (kod, slutadress, text). Kod -1 = robots.txt säger nej, -2 = sajten har spärrat, vi har slutat."""
    h = urllib.parse.urlsplit(u).netloc
    if h in _stopp: return -2, u, ""
    if not tillaten(u): return -1, u, ""
    d = max([0.55] + [float(b) for g in _robots(h) for a, b in g if a == "crawl-delay"])
    with _las:
        t = max(time.time(), _sist.get(h, 0) + d); _sist[h] = t
    time.sleep(max(0, t - time.time()))
    k, e, s = _curl(u)
    if k in (401, 403, 429): _stopp[h] = k
    return k, e, s
def text(s):
    s = re.sub(r"(?s)<(script|style|noscript|svg)\b.*?</\1>", " ", s); s = re.sub(r"<[^>]+>", " | ", s)
    return re.sub(r"(\s*\|\s*)+", " | ", re.sub(r"\s+", " ", html.unescape(s).replace("\xa0", " ")))
def sitemap(u, djup=0):
    k, e, s = hamta(u); L = [html.unescape(x.strip()) for x in re.findall(r"<loc>\s*(?:<!\[CDATA\[)?(.*?)(?:\]\]>)?\s*</loc>", s)]
    if "<sitemapindex" in s and djup < 2:
        r = []
        for x in L[:60]: r += sitemap(x, djup + 1)
        return r
    return L
