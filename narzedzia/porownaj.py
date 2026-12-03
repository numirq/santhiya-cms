"""Porównuje stronę zbudowaną przez Eleventy (_site) z wersją wzorcową (santhiya-hosting/public)."""
import html, os, re, sys

sys.stdout.reconfigure(encoding='utf-8')
NEW = os.path.abspath(sys.argv[1])
REF = os.path.abspath(sys.argv[2])
problems = []


def rd(base, rel):
    return open(os.path.join(base, rel), encoding='utf-8').read()


def text(s):
    s = re.sub(r'<(script|style)[\s\S]*?</\1>', ' ', s)
    s = re.sub(r'<br\s*/?>', ' ', s)
    s = html.unescape(re.sub(r'<[^>]+>', ' ', s))
    s = s.replace('\\-', '-')
    return re.sub(r'\s+', ' ', s).strip()


def main(s):
    return s[s.find('<main'):s.find('</main>') + 7]


def head_info(s):
    return (re.search(r'<title>(.*?)</title>', s).group(1),
            (re.search(r'<link rel="canonical" href="([^"]+)"', s) or [None, None])[1],
            sorted(set(re.findall(r'<style id="([^"]+)"', s))))


def tags(s, names=('p', 'li', 'h2', 'h3', 'h4', 'img', 'strong', 'em', 'table', 'tr', 'td', 'th', 'figure', 'hr', 'ul', 'a')):
    return {n: len(re.findall(rf'<{n}\b', s)) for n in names}


def cmp(rel, what='main'):
    a, b = rd(NEW, rel), rd(REF, rel)
    ha, hb = head_info(a), head_info(b)
    if html.unescape(ha[0]) != html.unescape(hb[0]): problems.append((rel, 'title', hb[0], ha[0]))
    if ha[1] != hb[1]: problems.append((rel, 'canonical', hb[1], ha[1]))
    missing = set(hb[2]) - set(ha[2])
    if missing: problems.append((rel, 'brak stylów', sorted(missing)))
    ma, mb = main(a), main(b)
    if text(ma) != text(mb):
        ta, tb = text(ma), text(mb)
        i = next((k for k in range(min(len(ta), len(tb))) if ta[k] != tb[k]), min(len(ta), len(tb)))
        problems.append((rel, 'tekst', tb[max(0, i - 60):i + 60], ta[max(0, i - 60):i + 60]))
    ga, gb = tags(ma), tags(mb)
    diff = {k: (gb[k], ga[k]) for k in ga if ga[k] != gb[k]}
    if diff: problems.append((rel, 'tagi (wzorzec, nowe)', diff))
    ia = re.findall(r'<img [^>]*src="([^"]+)"', ma); ib = re.findall(r'<img [^>]*src="([^"]+)"', mb)
    if ia != ib: problems.append((rel, 'zdjęcia', ib, ia))
    la = re.findall(r'href="([^"]+)"', ma); lb = re.findall(r'href="([^"]+)"', mb)
    if la != lb: problems.append((rel, 'linki', [x for x in lb if x not in la][:5], [x for x in la if x not in lb][:5]))
    # poza <main> strony powinny być takie same (pomijając zaciemniony e-mail i kolejność stylów)
    def outside(s):
        s = s[:s.find('<main')] + s[s.find('</main>'):]
        s = re.sub(r'<style id="[^"]+">[\s\S]*?</style>\n?', '', s)
        s = re.sub(r'<a href="mailto:[^"]*">[\s\S]*?</a>', '', s)
        s = re.sub(r'<title>.*?</title>|<link rel="canonical"[^>]*>|<body class="[^"]*">', '', s)
        return re.sub(r'\s+', ' ', s)
    if outside(a) != outside(b):
        oa, ob = outside(a), outside(b)
        i = next((k for k in range(min(len(oa), len(ob))) if oa[k] != ob[k]), 0)
        problems.append((rel, 'poza main', ob[max(0, i - 80):i + 80], oa[max(0, i - 80):i + 80]))


pages = []
for dp, dn, fns in os.walk(os.path.join(REF, 'porady')):
    for f in fns:
        if f == 'index.html':
            pages.append(os.path.relpath(os.path.join(dp, f), REF))
pages += [f'cennik/{c}/index.html' for c in ['makijaz', 'fryzjer', 'depilacja-woskiem', 'stylizacja-paznokci',
                                              'zabiegi-laserowe', 'zabiegi-na-cialo', 'masaz-spa', 'zabiegi-na-twarz']]
pages += ['index.html']
for p in pages:
    if not os.path.exists(os.path.join(NEW, p)):
        problems.append((p, 'BRAK STRONY')); continue
    cmp(p)

# pozostałe pliki: identyczne?
same = diff = 0
for dp, dn, fns in os.walk(REF):
    for f in fns:
        rel = os.path.relpath(os.path.join(dp, f), REF)
        if rel.replace(os.sep, '/') in [x.replace(os.sep, '/') for x in pages] or rel == 'sitemap.xml':
            continue
        n = os.path.join(NEW, rel)
        if not os.path.exists(n):
            problems.append((rel, 'BRAK PLIKU')); continue
        if open(n, 'rb').read() == open(os.path.join(dp, f), 'rb').read(): same += 1
        else: diff += 1; problems.append((rel, 'plik różny'))

print(f'porównanych stron: {len(pages)}, pozostałe pliki identyczne: {same}, różne: {diff}')
print(f'problemów: {len(problems)}')
kinds = {}
for p in problems:
    kinds.setdefault(p[1], []).append(p)
for k, v in kinds.items():
    print(f'\n== {k}: {len(v)}')
    for x in v[:4]:
        print('  ', x[0], '|', *[str(y)[:240] for y in x[2:]])
