"""Validerer sitemap.xml (indeks), sitemap-sider.xml og konventionstraener/kort/sitemap.xml samt robots.txt.

    python3 tools/tjek_sitemap.py [--repos=mappe,mappe,mappe]   filerne i arbejdsmapperne; hver adresse skal ligge i sit repo
    python3 tools/tjek_sitemap.py --live                         efter en udgivelse: henter sitemapperne og hver side fra
                                                                 www.kontraktbridge.dk og kræver svar 200 (og at robots.txt
                                                                 peger på sitemap.xml)

Reglerne er Googles (developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap): UTF-8, højst 50.000 adresser
og 50 MB pr. sitemap, fuldt kvalificerede adresser, en sitemap må kun have adresser i sin egen mappe eller under den, og
priority og changefreq ignoreres. Dertil: kun https på www.kontraktbridge.dk, ingen fragmenter, ingen dubletter og ingen
adresse, som robots.txt udelukker.
"""
import pathlib, re, sys, urllib.request
import xml.etree.ElementTree as ET
from urllib.parse import urlparse

ROD = pathlib.Path(__file__).resolve().parent.parent
SITE = 'https://www.kontraktbridge.dk'
NS = '{http://www.sitemaps.org/schemas/sitemap/0.9}'
LIVE = '--live' in sys.argv
fejl = 0


def tjek(ok, navn, detalje=''):
    global fejl
    if not ok:
        fejl += 1
        print(f'FEJL {navn}' + (f' – {detalje}' if detalje else ''))
    return ok


def hent(url):
    r = urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'tjek-sitemap'}), timeout=30)
    return r.status, r.read()


def repo_mappe():
    valg = next((a.split('=', 1)[1] for a in sys.argv if a.startswith('--repos=')), None)
    kandidater = [pathlib.Path(x) for x in valg.split(',')] if valg else [ROD.parent / n for n in ('konventionstraener', 'Konventionstræner')]
    return next((k for k in kandidater if (k / 'kort' / 'sitemap.xml').exists()), None)


def laes(sti_eller_url, lokal):
    if LIVE:
        status, data = hent(sti_eller_url)
        tjek(status == 200, f'{sti_eller_url}: svar 200', str(status))
        return data
    return lokal.read_bytes()


def validér(navn, data, rod_sti, indeks=False):
    tjek(len(data) <= 50 * 1024 * 1024, f'{navn}: højst 50 MB')
    try:
        data.decode('utf-8')
        træ = ET.fromstring(data)
    except Exception as e:
        tjek(False, f'{navn}: gyldig UTF-8 og XML', str(e))
        return []
    tjek(data.startswith(b'<?xml version="1.0" encoding="UTF-8"?>'), f'{navn}: XML-erklæring med UTF-8')
    tjek(træ.tag == NS + ('sitemapindex' if indeks else 'urlset'), f'{navn}: rodelementet er {"sitemapindex" if indeks else "urlset"}', træ.tag)
    pos = [e.find(NS + 'loc').text.strip() for e in træ if e.find(NS + 'loc') is not None]
    tjek(len(pos) == len(list(træ)) and pos, f'{navn}: alle poster har loc')
    tjek(len(pos) <= 50000, f'{navn}: højst 50.000 adresser', str(len(pos)))
    tjek(len(set(pos)) == len(pos), f'{navn}: ingen dubletter')
    for u in pos:
        p = urlparse(u)
        tjek(p.scheme == 'https' and p.netloc == 'www.kontraktbridge.dk' and not p.fragment and len(u) <= 2048, f'{navn}: {u} er en fuld https-adresse på www.kontraktbridge.dk uden fragment')
        tjek(p.path.startswith(rod_sti), f'{navn}: {u} ligger i sitemappens mappe ({rod_sti}) eller under den')
    tjek(not re.search(rb'<(priority|changefreq)>', data), f'{navn}: ingen priority eller changefreq')
    for m in re.findall(rb'<lastmod>([^<]*)</lastmod>', data):
        tjek(re.fullmatch(rb'\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2}))?', m) is not None, f'{navn}: lastmod i W3C-format', m.decode())
    return pos


robots = laes(SITE + '/robots.txt', ROD / 'robots.txt').decode('utf-8')
linjer = robots.splitlines()
tjek(f'Sitemap: {SITE}/sitemap.xml' in linjer, 'robots.txt: Sitemap-linjen peger på sitemap.xml')
alle_regler = [l.split(':', 1)[1].strip() for l in linjer if l.lower().startswith('disallow:')]
# Reglerne for alle robotter ("User-agent: *") må ikke lukke noget af siden
blok = re.split(r'\n\s*\n', robots)
for b in blok:
    if re.search(r'^User-agent:\s*\*\s*$', b, re.M | re.I):
        tjek(not re.search(r'^Disallow:\s*/', b, re.M | re.I), 'robots.txt: ingen Disallow for User-agent: *', b)

indeks = validér('sitemap.xml', laes(SITE + '/sitemap.xml', ROD / 'sitemap.xml'), '/', indeks=True)
tjek(len(indeks) > 0, 'sitemap.xml har mindst én under-sitemap')
kort_mappe = repo_mappe()
alle_urls = []
for u in indeks:
    sti = urlparse(u).path
    mappe = sti.rsplit('/', 1)[0] + '/'
    if sti == '/sitemap-sider.xml':
        lokal = ROD / 'sitemap-sider.xml'
    elif sti == '/konventionstraener/kort/sitemap.xml':
        lokal = kort_mappe / 'kort' / 'sitemap.xml' if kort_mappe else None
    else:
        tjek(False, f'sitemap.xml: ukendt under-sitemap {u}')
        continue
    if lokal is None and not LIVE:
        print(f'NB   {u} springes over: konventionstraener findes ikke ved siden af dette repo (brug --repos)')
        continue
    pos = validér(sti.lstrip('/'), laes(u, lokal), mappe)
    alle_urls += pos
tjek(len(set(alle_urls)) == len(alle_urls), 'ingen adresse står i to sitemapper')
if not LIVE and kort_mappe:
    for u in alle_urls:
        if u.startswith(SITE + '/konventionstraener/kort/'):
            tjek((kort_mappe / 'kort' / u.rsplit('/', 1)[1]).exists(), f'{u} findes som fil')
if LIVE:
    for u in alle_urls:
        try:
            status, _ = hent(u)
        except Exception as e:
            status = str(e)
        tjek(status == 200, f'{u}: svar 200', str(status))
print(f'{len(alle_urls)} adresser i sitemapperne')
print(f'{fejl} fejl' if fejl else 'alt ok')
sys.exit(1 if fejl else 0)
