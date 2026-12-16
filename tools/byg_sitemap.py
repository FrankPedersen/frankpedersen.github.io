"""Bygger sitemap.xml (sitemapindeks) og sitemap-sider.xml (alle sider på www.kontraktbridge.dk) og tjekker robots.txt.

Kør fra repoets rod:
    python3 tools/byg_sitemap.py                skriver sitemap.xml og sitemap-sider.xml
    python3 tools/byg_sitemap.py --tjek         skriver intet og fejler, hvis filerne ikke er, som de ville blive bygget nu
    python3 tools/byg_sitemap.py --repos=a,b,c  mapperne med de andre repoer (ellers findes de ved siden af dette repo)

Siderne kommer fra hvert repos tools/topbjaelke-sider.json (samme lister som topbjælke-tjekket bruger), så en ny side kommer
med, når den står på sin liste. Sider med "live": false, kortsiderne (kort/<id>.html, de har deres egen sitemap
konventionstraener/kort/sitemap.xml fra tools/byg_seo_kort.py) og adresser med # eller ? springes over: Google indekserer en
adresse uden fragment, og trænerne i Fordelingstræneren og Post Mortem er én side med hash-ruter. Der er ingen engelske
adresser: sproget skiftes med JavaScript på samme adresse, så der er ingen hreflang. Ingen priority og changefreq (Google
ignorerer dem) og ingen lastmod (den kommer kun med, når den er pålidelig; en dato fra git er det ikke i en delvis klon).
"""
import html, json, pathlib, sys

ROD = pathlib.Path(__file__).resolve().parent.parent
SITE = 'https://www.kontraktbridge.dk'
# Faste sitemapper uden for sidelisterne
UNDER = [f'{SITE}/sitemap-sider.xml', f'{SITE}/konventionstraener/kort/sitemap.xml']
KANDIDATER = {
    'konventionstraener': ['konventionstraener', 'Konventionstræner'],
    'fordelingstraeneren': ['fordelingstraeneren', 'Fordelingstræneren'],
    'postmortem': ['postmortem', 'Postmortem'],
}


def find_repoer(valg):
    if valg:
        mapper = [pathlib.Path(x).resolve() for x in valg.split(',') if x]
        return mapper
    ud = []
    for navne in KANDIDATER.values():
        m = next((ROD.parent / n for n in navne if (ROD.parent / n / 'tools' / 'topbjaelke-sider.json').exists()), None)
        if m:
            ud.append(m)
    return ud


def sider(mappe):
    d = json.loads((mappe / 'tools' / 'topbjaelke-sider.json').read_text(encoding='utf-8'))
    for s in d['sider']:
        sti = s['sti']
        if s.get('live') is False or s.get('genereret') or '#' in sti or '?' in sti:
            continue
        yield d['rod'] + sti, mappe


def eksisterer(mappe, url_sti, rod):
    lokal = url_sti[len(rod):] if url_sti.startswith(rod) else url_sti
    f = mappe / lokal
    return (f / 'index.html').exists() if lokal == '' or lokal.endswith('/') else f.exists()


def alle(repoer):
    ud = {}
    for mappe in [ROD] + repoer:
        rod = json.loads((mappe / 'tools' / 'topbjaelke-sider.json').read_text(encoding='utf-8'))['rod']
        for sti, m in sider(mappe):
            ud.setdefault(SITE + sti, (m, rod, sti))
    return ud


def sitemap_sider(urls):
    return ('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
            + ''.join(f'  <url><loc>{html.escape(u)}</loc></url>\n' for u in urls) + '</urlset>\n')


def indeks():
    return ('<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
            + ''.join(f'  <sitemap><loc>{html.escape(u)}</loc></sitemap>\n' for u in UNDER) + '</sitemapindex>\n')


def main():
    valg = next((a.split('=', 1)[1] for a in sys.argv if a.startswith('--repos=')), None)
    repoer = find_repoer(valg)
    if len(repoer) < 3 and '--tjek' not in sys.argv:
        sys.exit(f'Fandt kun {len(repoer)} af de 3 andre repoer ved siden af dette; angiv dem med --repos=mappe,mappe,mappe')
    sider_ = alle(repoer)
    mangler = [u for u, (m, rod, sti) in sider_.items() if m != ROD and not eksisterer(m, sti, rod)]
    if mangler:
        sys.exit('Siderne findes ikke i deres repo: ' + ', '.join(mangler))
    urls = sorted(sider_, key=lambda u: (u != SITE + '/', u))
    maal = {ROD / 'sitemap-sider.xml': sitemap_sider(urls), ROD / 'sitemap.xml': indeks()}
    robots = (ROD / 'robots.txt').read_text(encoding='utf-8')
    if f'Sitemap: {SITE}/sitemap.xml' not in robots.splitlines():
        sys.exit('robots.txt skal have linjen "Sitemap: ' + SITE + '/sitemap.xml"')
    if '--tjek' in sys.argv:
        if len(repoer) < 3:
            print(f'Kun {len(repoer)} af de 3 andre repoer findes; sammenligningen springes over')
            return
        dårlige = [f.name for f, t in maal.items() if not f.exists() or f.read_text(encoding='utf-8') != t]
        if dårlige:
            sys.exit('Ikke bygget nu: ' + ', '.join(dårlige) + ' – kør python3 tools/byg_sitemap.py')
        print(f'sitemap.xml og sitemap-sider.xml er, som de ville blive bygget nu ({len(urls)} sider)')
        return
    for f, t in maal.items():
        f.write_text(t, encoding='utf-8', newline='\n')
    print(f'Bygget sitemap.xml (indeks over {len(UNDER)}) og sitemap-sider.xml ({len(urls)} sider)')


main()
