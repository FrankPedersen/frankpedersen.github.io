"""Bygger ordbogssiden ordbog/index.html fra ordbog/Dansk_bridgeordbog.md (SPEC-sprog-og-ordbog.md, Ordbogssiden).

    python tools/build_ordbog.py

index.html rettes aldrig i hånden. Scriptet stopper med en fejl ved døde henvisninger, dobbelte id'er og et
opslagsord, der er et af husets "Ikke"-ord. Siden bruger ingen eksterne biblioteker i browseren.

Opslagene i tools/data/ordbog-scoring.json får et link til Scoring i bridge (SPEC-scoring.md, leverancetrin 5);
linkets tekst er overskriften ved ankeret på scoring/index.html. Byg derfor scoringssiden før ordbogen, når en
overskrift dér ændres. Et ukendt opslag eller anker i tabellen stopper scriptet.
"""
import html
import json
import pathlib
import re
import sys
import unicodedata

ROD = pathlib.Path(__file__).resolve().parent.parent
KILDE = ROD / 'ordbog' / 'Dansk_bridgeordbog.md'
SIDE = ROD / 'ordbog' / 'index.html'


def med_csp(side, sti):
    """Content-Security-Policy og referrer som meta-tags (docs/specs/SPEC-sikkerhed-csp.md), samme regler som tools/csp.mjs."""
    import subprocess
    r = subprocess.run(['node', str(ROD / 'tools' / 'csp.mjs'), '--stdin', sti], input=side, check=True, capture_output=True, text=True, encoding='utf-8')
    return r.stdout
SCORING_TABEL = ROD / 'tools' / 'data' / 'ordbog-scoring.json'
SCORING_SIDE = ROD / 'scoring' / 'index.html'

# Husets "Ikke"-ord (SPEC-sprog-og-ordbog.md, Husets fagord); de må kun stå som alternative termer.
FORBUDTE_OPSLAGSORD = {'blindemand', 'den blinde', 'kipning', 'dobbelt kipning', 'dobbeltkipning', 'snit', 'dobbeltknibning', 'broer'}

FELTER = {
    'ID': 'id',
    'Engelsk': 'engelsk',
    'Alternative termer': 'alternative',
    'Forkortelse': 'forkortelse',
    'Niveau': 'niveau',
    'Kategori': 'kategori',
    'Systemafhængig': 'systemafhaengig',
    'Kort definition': 'definition',
    'Forklaring': 'forklaring',
    'Relaterede begreber': 'relaterede',
}
KRÆVEDE = ('id', 'niveau', 'kategori', 'definition', 'forklaring')
# Feltet Engelsk skal stå, men må være tomt, hvor der ikke findes en almindelig engelsk term (SPEC-ordbog-kategorier)
SKAL_STÅ = ('engelsk',)
NIVEAUER = ['begynder', 'let øvet', 'øvet', 'avanceret']
INDEKS_EN = 'Engelsk-dansk indeks'
INDEKS_DA = 'Dansk-engelsk indeks'


class OrdbogFejl(Exception):
    pass


def parse(tekst):
    """Opslagene, kategorierne i kildens rækkefølge, det engelsk-danske indeks og antallet, kilden selv angiver."""
    opslag, kategorier, indeks = [], [], []
    angivet, afsnit, nu = None, None, None
    for nr, linje in enumerate(tekst.splitlines(), 1):
        m = re.match(r'_Version [\d.]+\. Ordbogen indeholder (\d+) kanoniske opslag\._$', linje)
        if m:
            angivet = int(m.group(1))
            continue
        if linje.startswith('## '):
            afsnit, nu = linje[3:].strip(), None
            if afsnit not in (INDEKS_EN, INDEKS_DA):
                kategorier.append(afsnit)
            continue
        if afsnit == INDEKS_DA:
            continue
        if afsnit == INDEKS_EN:
            m = re.match(r'- \*\*(.+?)\*\* → \[(.+?)\]\(#([^)]+)\)$', linje)
            if m:
                indeks.append({'engelsk': m.group(1), 'dansk': m.group(2), 'id': m.group(3), 'linje': nr})
            elif linje.strip():
                raise OrdbogFejl(f'Linje {nr}: ukendt linje i det engelsk-danske indeks: {linje}')
            continue
        if linje.startswith('### '):
            nu = {'ord': linje[4:].strip(), 'linje': nr}
            opslag.append(nu)
            continue
        m = re.match(r'\*\*(.+?):\*\*(?: (.*))?$', linje)
        if m and nu is not None:
            if m.group(1) not in FELTER:
                raise OrdbogFejl(f'Linje {nr}: ukendt felt "{m.group(1)}"')
            nu[FELTER[m.group(1)]] = (m.group(2) or '').strip()
    for o in opslag:
        for felt in KRÆVEDE:
            if not o.get(felt):
                raise OrdbogFejl(f'Linje {o["linje"]}: opslaget "{o["ord"]}" mangler {felt}')
        for felt in SKAL_STÅ:
            if felt not in o:
                raise OrdbogFejl(f'Linje {o["linje"]}: opslaget "{o["ord"]}" mangler feltet {felt}')
        o['id'] = o['id'].strip('`')
        o['alternative'] = [t.strip() for t in o.get('alternative', '').split(',') if t.strip()]
        o['relaterede'] = [t.strip() for t in o.get('relaterede', '').split(',') if t.strip()]
        o['systemafhaengig'] = o.get('systemafhaengig') == 'Ja'
    return {'opslag': opslag, 'kategorier': kategorier, 'indeks': indeks, 'angivet': angivet}


def valider(ordbog):
    opslag = ordbog['opslag']
    set_ = {}
    for o in opslag:
        if o['id'] in set_:
            raise OrdbogFejl(f'Dobbelt id "{o["id"]}": "{set_[o["id"]]["ord"]}" og "{o["ord"]}"')
        set_[o['id']] = o
        if o['ord'].strip().lower() in FORBUDTE_OPSLAGSORD:
            raise OrdbogFejl(f'Linje {o["linje"]}: "{o["ord"]}" er ikke husets ord og må kun stå som alternativ term')
    for o in opslag:
        for mål in o['relaterede']:
            if mål not in set_:
                raise OrdbogFejl(f'Død henvisning i "{o["ord"]}": {mål}')
    for række in ordbog['indeks']:
        if række['id'] not in set_:
            raise OrdbogFejl(f'Linje {række["linje"]}: død henvisning i indekset: {række["id"]}')
    if ordbog['angivet'] is not None and ordbog['angivet'] != len(opslag):
        raise OrdbogFejl(f'Kilden angiver {ordbog["angivet"]} opslag, men har {len(opslag)}')


# --- Siden ---

def e(tekst):
    return html.escape(tekst, quote=True)


def røde(markup):
    """♥ og ♦ i røde tegn (husreglen). Kun teksten mellem tags ændres, så attributter og søgeteksten er urørte."""
    return re.sub(r'>[^<]*[♥♦][^<]*<', lambda m: re.sub('[♥♦]', lambda f: f'<span class="r">{f[0]}</span>', m[0]), markup)


def sorteringsnøgle(ord_):
    """Dansk alfabetisk orden: tal først, æ, ø og å efter z, andre accenter som grundbogstavet."""
    s = ord_.lower().replace('æ', '{').replace('ø', '|').replace('å', '}')
    s = ''.join(c for c in unicodedata.normalize('NFKD', s) if not unicodedata.combining(c))
    return re.sub(r'[^0-9a-z{|} ]', '', s), ord_


def bogstav(ord_):
    først = sorteringsnøgle(ord_)[0].lstrip()[:1]
    if not først or først.isdigit():
        return 'tal'
    return {'{': 'æ', '|': 'ø', '}': 'å'}.get(først, først)


def søgetekst(o, ekstra):
    dele = [o['ord'], *o['alternative'], o['engelsk'], o.get('forkortelse', ''), *ekstra]
    tekst = ' '.join(d for d in dele if d).lower()
    return re.sub(r'\s+', ' ', re.sub(r'[‐-―]', '-', tekst)).strip()


def label(da, en):
    return f'<span data-en="{e(en)}">{e(da)}</span>'


def scoring_for_opslag(links, ids, scoring_html):
    """{opslagets id: (anker, overskrift)} ud fra tabellen; overskriften er den, der står ved ankeret på scoringssiden."""
    ud = {}
    for række in links:
        opslag, anker = række['opslag'], række['anker']
        if opslag not in ids:
            raise OrdbogFejl(f'tools/data/ordbog-scoring.json: opslaget "{opslag}" findes ikke i ordbogen')
        m = re.search(rf'\sid="{re.escape(anker)}"', scoring_html)
        if not m:
            raise OrdbogFejl(f'tools/data/ordbog-scoring.json: ankeret "#{anker}" findes ikke på scoring/index.html')
        # Overskriften ved ankeret: elementet selv, eller den overskrift, der følger lige efter (afsnittenes ekstra ankre)
        h = re.compile(r'<h[23][^>]*>(.*?)</h[23]>', re.S).search(scoring_html, scoring_html.rfind('<', 0, m.start()))
        tekst = re.sub(r'<span class="nr">.*?</span>', '', h.group(1))
        ud[opslag] = (anker, html.unescape(re.sub(r'<[^>]+>', '', tekst)).strip())
    return ud


def opslag_html(o, ord_for_id, ekstra, scoring=None):
    meta = [f'{label("Engelsk", "English")}: <span lang="en">{e(o["engelsk"])}</span>'] if o['engelsk'] else []
    if o['alternative']:
        meta.append(f'{label("Alternative termer", "Alternative terms")}: {e(", ".join(o["alternative"]))}')
    if o.get('forkortelse'):
        meta.append(f'{label("Forkortelse", "Abbreviation")}: {e(o["forkortelse"])}')
    meta.append(f'{label("Niveau", "Level")}: {e(o["niveau"])}')
    meta.append(f'{label("Kategori", "Category")}: {e(o["kategori"])}')
    if o['systemafhaengig']:
        meta.append(f'{label("Systemafhængig", "System-dependent")}: {label("Ja", "Yes")}')
    linjer = [
        f'<article class="entry" id="{e(o["id"])}" data-search="{e(søgetekst(o, ekstra))}" '
        f'data-kategori="{e(o["kategori"])}" data-niveau="{e(o["niveau"])}">',
        f'<h3>{e(o["ord"])}</h3>',
        f'<p class="meta">{" · ".join(meta)}</p>',
        f'<p class="def">{e(o["definition"])}</p>',
    ]
    if o['forklaring'].strip() != o['definition'].strip():
        linjer.append(f'<p class="expl">{e(o["forklaring"])}</p>')
    if o['relaterede']:
        links = ', '.join(f'<a href="#{e(m)}">{e(ord_for_id[m])}</a>' for m in o['relaterede'])
        linjer.append(f'<p class="rel">{label("Relaterede begreber", "Related terms")}: {links}</p>')
    if scoring:
        anker, titel = scoring
        linjer.append(f'<p class="scoring">{label("I Scoring i bridge", "In Scoring in bridge")}: '
                      f'<a href="/scoring/#{e(anker)}">{e(titel)}</a></p>')
    linjer.append('</article>')
    return '\n'.join(linjer)


def knapper(navn, værdier, antal):
    ud = [f'<button type="button" class="filter" data-filter="{navn}" data-value="" aria-pressed="true" data-en="All">Alle</button>']
    for v in værdier:
        ud.append(f'<button type="button" class="filter" data-filter="{navn}" data-value="{e(v)}" aria-pressed="false">'
                  f'{e(v)} <span class="n">{antal[v]}</span></button>')
    return '\n'.join(ud)


ADRESSE = 'https://www.kontraktbridge.dk/ordbog/'


def struktureret_data(opslag, ekstra):
    """schema.org DefinedTermSet med et DefinedTerm pr. opslag (JSON-LD i sidens head)."""
    def andre_navne(o):
        navne = [o['engelsk'], *ekstra.get(o['id'], []), *o['alternative'], o.get('forkortelse', '')]
        return [x for i, x in enumerate(navne) if x and x != o['ord'] and x not in navne[:i]]

    data = {
        '@context': 'https://schema.org',
        '@type': 'DefinedTermSet',
        '@id': ADRESSE + '#ordbog',
        'name': 'Bridgeordbog',
        'description': f'{len(opslag)} bridgeord på dansk med engelsk oversættelse.',
        'url': ADRESSE,
        'inLanguage': 'da',
        'hasDefinedTerm': [
            {
                '@type': 'DefinedTerm',
                '@id': ADRESSE + '#' + o['id'],
                'name': o['ord'],
                'description': o['definition'],
                'url': ADRESSE + '#' + o['id'],
                'inDefinedTermSet': ADRESSE + '#ordbog',
                **({'alternateName': andre_navne(o)} if andre_navne(o) else {}),
            }
            for o in opslag
        ],
    }
    tekst = json.dumps(data, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
    return f'<script type="application/ld+json">{tekst}</script>'


def render(ordbog, scoring):
    opslag = sorted(ordbog['opslag'], key=lambda o: sorteringsnøgle(o['ord']))
    ord_for_id = {o['id']: o['ord'] for o in opslag}
    ekstra = {}
    for række in ordbog['indeks']:
        ekstra.setdefault(række['id'], []).append(række['engelsk'])
    kategorier = [k for k in ordbog['kategorier'] if any(o['kategori'] == k for o in opslag)]
    kategorier += sorted({o['kategori'] for o in opslag} - set(kategorier))
    niveauer = [n for n in NIVEAUER if any(o['niveau'] == n for o in opslag)]
    niveauer += sorted({o['niveau'] for o in opslag} - set(niveauer))
    antal = {}
    for o in opslag:
        antal[o['kategori']] = antal.get(o['kategori'], 0) + 1
        antal[o['niveau']] = antal.get(o['niveau'], 0) + 1

    grupper = {}
    for o in opslag:
        grupper.setdefault(bogstav(o['ord']), []).append(o)
    alfabet = ['tal', *'abcdefghijklmnopqrstuvwxyz', 'æ', 'ø', 'å']
    spring = []
    for b in alfabet:
        tekst = '1–9' if b == 'tal' else b.upper()
        if b in grupper:
            spring.append(f'<a href="#bogstav-{b}">{tekst}</a>')
        elif b != 'tal':
            spring.append(f'<span aria-hidden="true">{tekst}</span>')
    afsnit = []
    for b in alfabet:
        if b not in grupper:
            continue
        overskrift = '1–9' if b == 'tal' else b.upper()
        afsnit.append(f'<section class="letter" id="bogstav-{b}" aria-label="{overskrift}">\n<h2>{overskrift}</h2>\n'
                      + '\n'.join(opslag_html(o, ord_for_id, ekstra.get(o['id'], []), scoring.get(o['id'])) for o in grupper[b])
                      + '\n</section>')
    indeks = '\n'.join(f'<li><span lang="en">{e(r["engelsk"])}</span> → <a href="#{e(r["id"])}">{e(r["dansk"])}</a></li>'
                       for r in ordbog['indeks'])
    n = len(opslag)
    return (SKABELON
            .replace('{{ANTAL}}', str(n))
            .replace('{{SPRING}}', '\n'.join(spring))
            .replace('{{KATEGORIER}}', knapper('kategori', kategorier, antal))
            .replace('{{NIVEAUER}}', knapper('niveau', niveauer, antal))
            .replace('{{OPSLAG}}', røde('\n'.join(afsnit)))
            .replace('{{INDEKS}}', røde(indeks))
            .replace('{{STRUKTUR}}', struktureret_data(opslag, ekstra)))


def byg(tekst, scoringslinks=None, scoringsside=None):
    """Siden fra kilden. scoringslinks og scoringsside er tabellen og scoring/index.html; uden dem læses filerne."""
    ordbog = parse(tekst)
    valider(ordbog)
    if scoringslinks is None:
        scoringslinks = json.loads(SCORING_TABEL.read_text(encoding='utf-8'))['links']
    if scoringsside is None:
        scoringsside = SCORING_SIDE.read_text(encoding='utf-8')
    scoring = scoring_for_opslag(scoringslinks, {o['id'] for o in ordbog['opslag']}, scoringsside)
    return med_csp(render(ordbog, scoring), 'ordbog/index.html')


def main():
    try:
        side = byg(KILDE.read_text(encoding='utf-8'))
    except OrdbogFejl as fejl:
        print(f'Fejl i {KILDE.relative_to(ROD)}: {fejl}', file=sys.stderr)
        return 1
    SIDE.write_text(side, encoding='utf-8', newline='\n')
    print(f'{SIDE.relative_to(ROD)}: {side.count("<article ")} opslag')
    return 0


SKABELON = '''<!doctype html>
<html lang="da">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Bridgeordbog – Kontraktbridge</title>
<meta name="description" content="{{ANTAL}} bridgeord på dansk med engelsk oversættelse, kort definition og alternative termer. Søgningen virker på dansk og engelsk.">
<meta name="theme-color" content="#1a1a1a">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/site.webmanifest">
<link rel="canonical" href="https://www.kontraktbridge.dk/ordbog/">
<meta property="og:type" content="website">
<meta property="og:locale" content="da_DK">
<meta property="og:site_name" content="Kontraktbridge">
<meta property="og:title" content="Bridgeordbog – Kontraktbridge">
<meta property="og:description" content="{{ANTAL}} bridgeord på dansk med engelsk oversættelse.">
<meta property="og:url" content="https://www.kontraktbridge.dk/ordbog/">
<meta property="og:image" content="https://www.kontraktbridge.dk/assets/og-kontraktbridge.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="7NT-logoet og teksten Kontraktbridge: gratis bridgetræning">
<meta name="twitter:card" content="summary_large_image">
{{STRUKTUR}}
<link rel="stylesheet" href="../fonts/tekst.css">
<link rel="stylesheet" href="../fonts/symboler.css">
<link rel="stylesheet" href="../assets/tokens.css">
<link rel="stylesheet" href="../assets/topbjaelke.css">
<style>
/* Bygget af tools/build_ordbog.py fra ordbog/Dansk_bridgeordbog.md; ret aldrig i hånden.
   Samme farver, skrift, topbjælke og sidefod som forsiden og Om mig (Subtle Gradient). */
:root{
  color-scheme: light;
  --primary:var(--sg-primary); --on-primary:var(--sg-on-primary); --primary-active:var(--sg-primary-active); --primary-pale:var(--sg-primary-pale);
  --ink:var(--sg-ink); --body:var(--sg-body); --canvas:var(--sg-canvas); --canvas-soft:var(--sg-canvas-soft);
  --eyebrow:var(--sg-eyebrow); --muted:#6b6f75; --grey:#9aa0a6; --soft-text:#c9cdd2; --line:#e2e4e7;
  --display:var(--sg-display);
  --sans:Inter, system-ui, -apple-system, "Segoe UI", "Noto Sans Symbols 2", "Segoe UI Symbol", sans-serif;
  --r-md:var(--sg-radius-md); --r-lg:var(--sg-radius-lg); --r-xl:var(--sg-radius-xl); --r-pill:var(--sg-radius-pill);
}
*,*::before,*::after{ box-sizing:border-box; }
html{ -webkit-text-size-adjust:100%; scroll-behavior:smooth; scroll-padding-top:var(--sg-space-lg); }
body{ margin:0; background:var(--canvas-soft); color:var(--ink); font:16px/1.5 var(--sans); }
a{ color:var(--ink); }
a:focus-visible, button:focus-visible, input:focus-visible, summary:focus-visible{ outline:2px solid var(--ink); outline-offset:3px; border-radius:var(--r-md); }
[hidden]{ display:none !important; }

/* Topbjælken er den fælles fra assets/topbjaelke.css og assets/topbjaelke.js; logoet herunder er sidefodens. */
.brand{ display:inline-flex; align-items:center; gap:var(--sg-space-md); color:#fff; text-decoration:none; font:800 20px/1 var(--display); letter-spacing:-.01em; }
.logo{ display:inline-flex; align-items:center; justify-content:center; flex:none; width:40px; height:40px; border-radius:10px; background:var(--primary); color:var(--ink); font:800 14px/1 var(--display); letter-spacing:-.02em; }

.ord{ max-width:1200px; margin:0 auto; padding:var(--sg-space-3xl) clamp(var(--sg-space-lg),3vw,var(--sg-space-2xl)) var(--sg-space-3xl); display:flex; flex-direction:column; gap:var(--sg-space-2xl); }
.ord-eyebrow{ font-size:14px; line-height:20px; font-weight:600; color:var(--eyebrow); }
.ord h1{ margin:var(--sg-space-sm) 0 var(--sg-space-lg); font:800 var(--sg-h1-size)/var(--sg-h1-line) var(--display); letter-spacing:-.02em; }
.ord-lead{ margin:0; max-width:620px; font-size:19px; line-height:30px; color:#3a3a3a; }

/* søgning, filtre og A–Å */
.tools{ display:flex; flex-direction:column; gap:var(--sg-space-lg); padding:var(--sg-space-xl); border-radius:var(--r-xl); background:var(--canvas); box-shadow:inset 0 0 0 1px var(--line); }
.search{ display:flex; flex-direction:column; gap:var(--sg-space-sm); font-size:14px; font-weight:600; }
.search input{ width:100%; min-height:48px; padding:var(--sg-space-md) var(--sg-space-lg); border:0; border-radius:var(--r-pill); background:var(--canvas-soft);
  box-shadow:inset 0 0 0 1px var(--line); color:var(--ink); font:16px/1.5 var(--sans); }
.filters{ display:flex; flex-direction:column; gap:var(--sg-space-sm); }
.filter-row{ display:flex; flex-wrap:wrap; align-items:center; gap:var(--sg-space-sm); margin:0; padding:0; border:0; }
.filter-row legend{ float:left; margin-right:var(--sg-space-xs); font-size:14px; font-weight:600; color:var(--body); }
.filter{ min-height:40px; padding:var(--sg-space-sm) var(--sg-space-lg); border:0; border-radius:var(--r-pill); background:var(--canvas-soft); color:var(--ink);
  box-shadow:inset 0 0 0 1px var(--line); font:600 14px/20px var(--sans); cursor:pointer; text-align:left; }
.filter .n{ font-weight:400; color:var(--muted); }
.filter[aria-pressed="true"]{ background:var(--primary-pale); box-shadow:inset 0 0 0 2px var(--ink); }
.az{ display:flex; flex-wrap:wrap; gap:var(--sg-space-xs); font-weight:600; }
.az a, .az span{ display:inline-flex; align-items:center; justify-content:center; min-width:36px; min-height:36px; border-radius:var(--r-md); }
.az a{ text-decoration:none; background:var(--canvas-soft); }
.az a:hover{ background:var(--primary-pale); }
.az span{ color:var(--grey); }
.count{ margin:0; font-size:14px; color:var(--body); }

/* opslagene */
.letter{ display:flex; flex-direction:column; gap:var(--sg-space-lg); }
.letter h2{ margin:var(--sg-space-sm) 0 0; font:800 32px/1 var(--display); }
.entry{ padding:var(--sg-space-lg) var(--sg-space-xl); border-radius:var(--r-xl); background:var(--canvas); box-shadow:inset 0 0 0 1px var(--line); overflow-wrap:anywhere; }
.entry:target{ box-shadow:inset 0 0 0 2px var(--ink); }
.entry .r, .idx .r{ color:var(--suit-red); }
.entry h3{ margin:0 0 var(--sg-space-sm); font-size:22px; line-height:28px; font-weight:600; letter-spacing:-.4px; }
.entry p{ margin:var(--sg-space-sm) 0 0; }
.entry .meta{ margin:0; font-size:13px; line-height:20px; color:var(--muted); }
.entry .meta span[data-en]{ font-weight:600; }
.entry .def{ color:var(--ink); }
.entry .expl{ color:var(--body); }
.entry .rel, .entry .scoring{ font-size:14px; color:var(--body); }
.entry .rel a, .entry .scoring a{ display:inline-flex; align-items:center; min-width:44px; min-height:44px; }
.empty{ margin:0; padding:var(--sg-space-xl); border-radius:var(--r-xl); background:var(--canvas); font-weight:600; }

/* indekset */
.idx{ padding:var(--sg-space-lg) var(--sg-space-xl); border-radius:var(--r-xl); background:var(--canvas); box-shadow:inset 0 0 0 1px var(--line); }
.idx summary{ cursor:pointer; font:800 24px/1.2 var(--display); }
.idx ul{ columns:2 260px; gap:var(--sg-space-2xl); margin:var(--sg-space-lg) 0 0; padding:0; list-style:none; font-size:15px; line-height:24px; overflow-wrap:anywhere; }
.idx li{ break-inside:avoid; }

/* sidefod som på alle sider (SPEC-ny-forside.md, Afklaret): logo, én linje, knappen til Om mig og kontakt, kolonnerne Trænere og Opslag og ©-linjen */
.footer{ display:flex; flex-direction:column; gap:var(--sg-space-xl); padding:var(--sg-space-xl); background:var(--ink); color:var(--canvas-soft); border-radius:var(--sg-radius-xl); font-size:14px; line-height:20px; }
.footer-top{ display:flex; flex-wrap:wrap; justify-content:space-between; align-items:flex-start; gap:var(--sg-space-xl); }
.footer-about{ display:flex; flex-direction:column; align-items:flex-start; gap:var(--sg-space-md); }
.footer .brand{ gap:var(--sg-space-sm); min-height:44px; font-size:18px; }
.footer .logo{ width:32px; height:32px; border-radius:var(--sg-radius-sm); font-size:12px; }
.footer-cols{ display:flex; flex-wrap:wrap; gap:var(--sg-space-xl) var(--sg-space-2xl); }
.footer summary{ margin-bottom:var(--sg-space-xs); list-style:none; pointer-events:none; }
.footer summary::-webkit-details-marker{ display:none; }
.footer .footer-title{ margin:0; font:600 14px/20px var(--sans); letter-spacing:normal; color:#c9cdd2; }
.footer-col ul{ margin:0; padding:0; list-style:none; }
.footer-col li a{ display:flex; align-items:center; min-height:44px; }
.footer a{ color:#fff; text-decoration:underline; text-decoration-color:rgba(255,255,255,.35); text-underline-offset:4px; }
.footer a:hover{ color:var(--primary-active); text-decoration-color:currentColor; }
.footer a.brand{ text-decoration:none; }
.footer a.footer-cta{ display:inline-flex; align-items:center; min-height:44px; padding:0 var(--sg-space-lg); border-radius:var(--sg-radius-pill); background:var(--primary); color:var(--on-primary); font-weight:600; text-decoration:none; white-space:nowrap; }
.footer a.footer-cta:hover{ background:#ffb46e; color:var(--on-primary); }
.footer a:focus-visible, .footer summary:focus-visible{ outline:2px solid var(--primary); outline-offset:2px; }
.legal{ padding-top:var(--sg-space-lg); border-top:1px solid var(--body); font-size:12px; line-height:16px; color:#c9cdd2; }
@media (max-width:999px){
  .footer{ gap:var(--sg-space-lg); padding:var(--sg-space-lg); }
  .footer-top{ flex-direction:column; align-items:stretch; gap:var(--sg-space-lg); }
  .footer-about{ flex-direction:row; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:var(--sg-space-sm) var(--sg-space-md); }
  .footer .brand{ font-size:16px; }
  .footer a.footer-cta{ padding:0 var(--sg-space-md); }
  .footer-cols{ flex-direction:column; gap:0; }
  .footer-col{ border-top:1px solid var(--body); }
  .footer summary{ display:flex; align-items:center; justify-content:space-between; min-height:48px; margin:0; cursor:pointer; pointer-events:auto; }
  .footer summary::after{ content:""; width:8px; height:8px; margin-right:var(--sg-space-xs); border:solid currentColor; border-width:0 2px 2px 0; transform:translateY(-2px) rotate(45deg); }
  .footer details[open] summary::after{ transform:translateY(2px) rotate(225deg); }
  .footer .footer-title{ font-size:16px; line-height:24px; color:var(--canvas-soft); }
  .footer-col ul{ padding-bottom:var(--sg-space-sm); }
}

/* trykflader mindst 44 px på mobil og tablet (docs/DESIGN.md) */
@media (max-width:999px){
  .filter{ min-height:44px; }
  .az a, .az span{ min-width:44px; min-height:44px; }
  .idx{ padding-top:var(--sg-space-sm); padding-bottom:var(--sg-space-sm); }
  .idx summary{ padding:var(--sg-space-sm) 0; }
}

@media (max-width:760px){
  .ord{ padding-top:var(--sg-space-2xl); gap:var(--sg-space-2xl); }
  .ord-lead{ font-size:17px; line-height:27px; }
  .tools{ padding:var(--sg-space-lg) var(--sg-space-lg); }
  .entry{ padding:var(--sg-space-lg) var(--sg-space-lg); }
  .idx{ padding-left:var(--sg-space-lg); padding-right:var(--sg-space-lg); }
}
</style>
</head>
<body>

<header id="topbjaelke" data-sektion="ordbog" data-sprog></header>
<script src="../assets/topbjaelke.js"></script>

<main class="ord">
  <header>
    <span class="ord-eyebrow" data-en="Reference">Opslag</span>
    <h1 data-en="Bridge dictionary">Bridgeordbog</h1>
    <p class="ord-lead" data-en="{{ANTAL}} bridge terms in Danish with English translations. The entries are in Danish.">{{ANTAL}} bridgeord på dansk med engelsk oversættelse.</p>
  </header>

  <section class="tools" aria-label="Søg og filtrér" data-en-aria="Search and filter">
    <label class="search"><span data-en="Search in Danish or English">Søgning på dansk eller engelsk</span>
      <input id="q" type="search" autocomplete="off" spellcheck="false" placeholder="Fx knibning, finesse eller bordet" data-en-placeholder="E.g. finesse, knibning or dummy">
    </label>
    <div class="filters">
      <fieldset class="filter-row"><legend data-en="Category">Kategori</legend>
{{KATEGORIER}}
      </fieldset>
      <fieldset class="filter-row"><legend data-en="Level">Niveau</legend>
{{NIVEAUER}}
      </fieldset>
    </div>
    <nav class="az" aria-label="Spring til bogstav" data-en-aria="Jump to letter">
{{SPRING}}
    </nav>
    <p class="count" id="antal" aria-live="polite">{{ANTAL}} opslag</p>
  </section>

  <p class="empty" id="ingen" hidden data-en="No entries match">Ingen opslag passer</p>

<!-- opslag -->
{{OPSLAG}}

<details class="idx" id="engelsk-dansk">
<summary data-en="English–Danish index">Engelsk–dansk indeks</summary>
<ul>
{{INDEKS}}
</ul>
</details>
<!-- /opslag -->

  <footer class="footer">
    <div class="footer-top">
      <div class="footer-about">
        <a class="brand" href="/"><span class="logo" aria-hidden="true">7NT</span>Kontraktbridge</a>
        <a class="footer-cta" href="/om-mig/" data-en="About me and contact">Om mig og kontakt</a>
      </div>
      <div class="footer-cols">
        <nav class="footer-col" aria-labelledby="footer-meldinger">
          <details open>
          <summary><h2 class="footer-title" id="footer-meldinger" data-en="Bidding">Meldinger</h2></summary>
          <ul>
            <li><a href="/konventionstraener/" data-en="Convention trainer">Konventionstræner</a></li>
            <li><a href="/konventionstraener/meldebord/" data-en="The bidding table">Meldebordet</a></li>
            <li><a href="/konventionstraener/systembygger/" data-en="System builder">Systembygger</a></li>
            <li><a href="/fordelingstraeneren/#haandevaluering" data-en="Hand evaluation">Håndevaluering</a></li>
            <li><a href="/konventionstraener/grundsystemer/" data-en="Basic systems">Grundsystemer</a></li>
            <li><a href="/konventionstraener/delkontrakten/" data-en="Part scores">Delkontrakten</a></li>
          </ul>
          </details>
        </nav>
        <nav class="footer-col" aria-labelledby="footer-spil">
          <details open>
          <summary><h2 class="footer-title" id="footer-spil" data-en="Play and defence">Spilføring og modspil</h2></summary>
          <ul>
            <li><a href="/fordelingstraeneren/#farvebehandling" data-en="Suit combinations">Farvebehandling</a></li>
            <li><a href="/fordelingstraeneren/#spilplan" data-en="Game plan">Spilplan</a></li>
            <li><a href="/fordelingstraeneren/#modspil" data-en="Defence">Modspil</a></li>
          </ul>
          </details>
        </nav>
        <nav class="footer-col" aria-labelledby="footer-optaelling">
          <details open>
          <summary><h2 class="footer-title" id="footer-optaelling" data-en="Counting and laws">Optælling og regler</h2></summary>
          <ul>
            <li><a href="/fordelingstraeneren/#fordeling" data-en="Distribution">Fordeling</a></li>
            <li><a href="/fordelingstraeneren/#pointregnskab" data-en="Point count">Pointregnskab</a></li>
            <li><a href="/bridgelove/" data-en="Laws of bridge">Bridgelove</a></li>
          </ul>
          </details>
        </nav>
        <nav class="footer-col" aria-labelledby="footer-opslag">
          <details open>
          <summary><h2 class="footer-title" id="footer-opslag" data-en="Analysis and reference">Analyse og opslag</h2></summary>
          <ul>
            <li><a href="/postmortem/" data-en="Post Mortem">Post Mortem</a></li>
            <li><a href="/fordelingstraeneren/#analyse" data-en="Suit analysis">Farvebehandling – Analyse</a></li>
            <li><a href="/ordbog/" data-en="Bridge dictionary">Bridgeordbog</a></li>
            <li><a href="/scoring/" data-en="Scoring in bridge">Scoring i bridge</a></li>
          </ul>
          </details>
        </nav>
      </div>
    </div>
    <div class="legal">© 2026 Frank Pedersen<span data-en=". All rights reserved">. Alle rettigheder forbeholdes</span></div>
  </footer>
  <script src="../assets/footer.js"></script>
</main>

<script>
/* Sprog som på forsiden: dansk som standard, engelsk med knappen i topbjælken (assets/topbjaelke.js, som også gemmer
   valget); valget gemmes under 'lang', og ?lang=en eller ?lang=da virker også. Sidens faste tekster har data-en;
   opslagene er kun på dansk. */
(function () {
  var lang = 'da';
  try { if (localStorage.getItem('lang') === 'en') lang = 'en'; } catch (e) {}
  var q = new URLSearchParams(location.search).get('lang');
  if (q === 'en' || q === 'da') { lang = q; try { localStorage.setItem('lang', q); } catch (e) {} }
  var EN = lang === 'en';
  document.documentElement.lang = lang;
  if (EN) {
    document.title = 'Bridge dictionary – Kontraktbridge';
    document.querySelectorAll('[data-en]').forEach(function (el) { el.innerHTML = el.getAttribute('data-en'); });
    document.querySelectorAll('[data-en-aria]').forEach(function (el) { el.setAttribute('aria-label', el.getAttribute('data-en-aria')); });
    document.querySelectorAll('[data-en-placeholder]').forEach(function (el) { el.setAttribute('placeholder', el.getAttribute('data-en-placeholder')); });
  }

  /* Søgning og filtre: søgefeltet ser på opslagsord, alternative termer og engelsk (data-search), mens man skriver;
     kategori og niveau vælges med knapperne. */
  var input = document.getElementById('q');
  var entries = Array.prototype.slice.call(document.querySelectorAll('.entry'));
  var letters = Array.prototype.slice.call(document.querySelectorAll('.letter'));
  var count = document.getElementById('antal');
  var none = document.getElementById('ingen');
  var index = document.getElementById('engelsk-dansk');
  var chosen = { kategori: '', niveau: '' };
  function norm(s) { return s.toLowerCase().replace(/[\\u2010-\\u2015]/g, '-').replace(/\\s+/g, ' ').trim(); }
  function apply() {
    var text = norm(input.value);
    var shown = 0;
    entries.forEach(function (el) {
      var ok = (!text || el.getAttribute('data-search').indexOf(text) >= 0)
        && (!chosen.kategori || el.getAttribute('data-kategori') === chosen.kategori)
        && (!chosen.niveau || el.getAttribute('data-niveau') === chosen.niveau);
      el.hidden = !ok;
      if (ok) shown++;
    });
    letters.forEach(function (sec) { sec.hidden = !sec.querySelector('.entry:not([hidden])'); });
    none.hidden = shown > 0;
    index.hidden = !!(text || chosen.kategori || chosen.niveau);
    count.textContent = shown + (EN ? (shown === 1 ? ' entry' : ' entries') : ' opslag');
  }
  input.addEventListener('input', apply);
  document.querySelectorAll('.filter').forEach(function (b) {
    b.addEventListener('click', function () {
      var kind = b.getAttribute('data-filter');
      chosen[kind] = b.getAttribute('data-value');
      document.querySelectorAll('.filter[data-filter="' + kind + '"]').forEach(function (o) { o.setAttribute('aria-pressed', o === b ? 'true' : 'false'); });
      apply();
    });
  });
  if (EN) count.textContent = entries.length + ' entries';
})();
</script>
</body>
</html>
'''

if __name__ == '__main__':
    sys.exit(main())
