#!/usr/bin/env python3
"""Tjekker de fem tal på forsiden (topbåndets talkort og teksterne på trænerkortene) mod kilderne.

  python3 tools/tjek_tal.py            tjekker; fejler, hvis tal.json eller index.html afviger fra kilderne
  python3 tools/tjek_tal.py --skriv    skriver tal.json og index.html, så de passer til kilderne
  python3 tools/tjek_tal.py --lokal    læser kun søsterrepoerne ved siden af dette (ellers hentes de fra GitHub, hvis de mangler)

Kilderne (tallene hentes aldrig fra forsiden selv):
  konventioner       konventionstraener/data/konventioner.json: de trænere, der står på Træn-siden (har et system, er ikke
                     fravalgt og har status "klar"), uden grundsystemerne (systemer, ikke konventioner) og de syv
                     generelle modspilsteknikker (ms-*; udspil, kald osv. er teknikker, ikke aftalte konventioner).
                     Markeringer og Lavinthal er konventioner og tæller med. Franks valg 19. december 2026.
  grundsystemer      konventionstraener/data/konventioner.json: trænerne i gruppen Grundsystemer. Tallet står med bogstaver på
                     forsiden ("Otte meldesystemer").
  farvekombinationer fordelingstraeneren/src/farvebehandling/content.test.ts: bankens længde (testen fejler ved en anden).
  moenstre           fordelingstraeneren/src/domain/patterns.test.ts: antal mønstre (13 kort i fire farver giver 39).
  ord                ordbog/Dansk_bridgeordbog.md: antal opslag med ID.
"""
import json, os, re, sys, urllib.request

ROD = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SIDE = os.path.dirname(ROD)
LOKAL = '--lokal' in sys.argv
RAW = 'https://raw.githubusercontent.com/FrankPedersen/{repo}/main/{sti}'


def hent(repo, sti):
    lokal = os.path.join(SIDE, repo, sti)
    if os.path.exists(lokal):
        return open(lokal, encoding='utf-8').read()
    if LOKAL:
        sys.exit(f'Mangler {lokal}')
    with urllib.request.urlopen(RAW.format(repo=repo, sti=sti), timeout=30) as r:
        return r.read().decode('utf-8')


# Tal med bogstaver, som de står på forsidens kort (dansk, engelsk)
ORD = {4: ('Fire', 'Four'), 5: ('Fem', 'Five'), 6: ('Seks', 'Six'), 7: ('Syv', 'Seven'), 8: ('Otte', 'Eight'), 9: ('Ni', 'Nine'),
       10: ('Ti', 'Ten'), 11: ('Elleve', 'Eleven'), 12: ('Tolv', 'Twelve')}


def viste_trenere():
    liste = json.loads(hent('konventionstraener', 'data/konventioner.json'))
    return [k for k in liste if k.get('system') and not k.get('fravalgt') and k.get('status') == 'klar']


def tael_grundsystemer():
    return len([k for k in viste_trenere() if k['gruppe'] == 'Grundsystemer'])


def tael_konventioner():
    return len([k for k in viste_trenere() if k['gruppe'] != 'Grundsystemer' and not k['id'].startswith('ms-')])


def tael_kombinationer():
    kilde = hent('fordelingstraeneren', 'src/farvebehandling/content.test.ts')
    tal = set(re.findall(r'expect\(bank\)\.toHaveLength\((\d+)\)', kilde))
    if len(tal) != 1:
        sys.exit(f'Fandt ikke ét antal for bankens længde i content.test.ts: {tal}')
    return int(tal.pop())


def tael_moenstre():
    kilde = hent('fordelingstraeneren', 'src/domain/patterns.test.ts')
    m = re.search(r'expect\(PATTERNS\)\.toHaveLength\((\d+)\)', kilde)
    if not m:
        sys.exit('Fandt ikke antallet af mønstre i patterns.test.ts')
    return int(m.group(1))


def tael_ord():
    with open(os.path.join(ROD, 'ordbog', 'Dansk_bridgeordbog.md'), encoding='utf-8') as f:
        return len(re.findall(r'^\*\*ID:\*\*', f.read(), re.M))


rigtige = {'konventioner': tael_konventioner(), 'grundsystemer': tael_grundsystemer(), 'farvekombinationer': tael_kombinationer(), 'moenstre': tael_moenstre(), 'ord': tael_ord()}
TAL = os.path.join(ROD, 'tools', 'tal.json')
INDEX = os.path.join(ROD, 'index.html')
html = open(INDEX, encoding='utf-8').read()
nu = json.load(open(TAL, encoding='utf-8'))

# Hvert sted i index.html, hvor et tal står: (nøgle, mønster med gruppe 1 = tallet)
STEDER = [
    ('konventioner', r'data-en="(\d+) conventions">\d+ konventioner'),
    ('farvekombinationer', r'data-en="(\d+) combinations">\d+ kombinationer'),
    ('farvekombinationer', r'data-en="Declarer play · (\d+) combinations">Spilføring · \d+ kombinationer'),
    ('farvekombinationer', r'data-en="Analysis · (\d+) combinations">Analyse · \d+ kombinationer'),
    ('moenstre', r'data-en="The (\d+) patterns and how often they occur, so hands are counted out faster\.">De \d+ mønstre'),
    ('moenstre', r'data-en="The (\d+) patterns and how often they occur\.">De \d+ mønstre'),
    ('ord', r'data-en="(\d+) words with explanation, category and level\.">\d+ ord'),
    ('ord', r'data-en="(\d+) words with explanation">\d+ ord'),
    ('konventioner', r'<div class="tal-tal">(\d+)</div><div class="tal-navn kun-bred" data-en="conventions to practise">'),
    ('farvekombinationer', r'<div class="tal-tal">(\d+)</div><div class="tal-navn kun-bred" data-en="suit combinations, solved exactly">'),
    ('moenstre', r'<div class="tal-tal">(\d+)</div><div class="tal-navn kun-bred" data-en="distribution patterns with frequency">'),
    ('ord', r'<div class="tal-tal">(\d+)</div><div class="tal-navn kun-bred" data-en="words in the bridge dictionary">'),
]
# De danske tal ved siden af de engelske tjekkes med den samme sætning: se DANSK nedenfor
DANSK = [
    ('konventioner', r'>(\d+) konventioner</span>'),
    ('farvekombinationer', r'>(\d+) kombinationer</span>'),
    ('farvekombinationer', r'Spilføring · (\d+) kombinationer'),
    ('farvekombinationer', r'Analyse · (\d+) kombinationer'),
    ('moenstre', r'De (\d+) mønstre'),
    ('ord', r'>(\d+) ord med forklaring'),
]

fejl = []
ny = html
for nogle, moenster in STEDER + DANSK:
    fundet = re.findall(moenster, ny)
    if not fundet:
        fejl.append(f'Fandt ikke stedet for {nogle}: {moenster}')
        continue
    for f in fundet:
        if int(f) != rigtige[nogle]:
            fejl.append(f'index.html har {f} for {nogle}, kilden har {rigtige[nogle]}')
    if '--skriv' in sys.argv:
        ny = re.sub(moenster, lambda m: m.group(0).replace(m.group(1), str(rigtige[nogle]), 1) if m.group(1) else m.group(0), ny)

# Antallet af meldesystemer står med bogstaver på begge sprog, i kortets lange og korte tekst.
SYSTEMER = r'data-en="(\w+) (bidding systems [^"]*)">(\w+) (meldesystemer )'
if rigtige['grundsystemer'] not in ORD:
    sys.exit(f"Tilføj talordet for {rigtige['grundsystemer']} i ORD")
da, en = ORD[rigtige['grundsystemer']]
systemer = re.findall(SYSTEMER, ny)
if len(systemer) != 2:
    fejl.append(f'Fandt ikke de to steder med meldesystemer: {len(systemer)}')
for s in systemer:
    if (s[2], s[0]) != (da, en):
        fejl.append(f"index.html har {s[2]}/{s[0]} meldesystemer, kilden har {rigtige['grundsystemer']}")
if '--skriv' in sys.argv:
    ny = re.sub(SYSTEMER, lambda m: f'data-en="{en} {m.group(2)}">{da} {m.group(4)}', ny)

for nogle in rigtige:
    if nu.get(nogle) != rigtige[nogle]:
        fejl.append(f'tools/tal.json har {nu.get(nogle)} for {nogle}, kilden har {rigtige[nogle]}')

if '--skriv' in sys.argv:
    open(TAL, 'w', encoding='utf-8').write(json.dumps(rigtige, indent=1) + '\n')
    open(INDEX, 'w', encoding='utf-8', newline='').write(ny)
    print('Skrev', rigtige)
    sys.exit(0)

for f in sorted(set(fejl)):
    print('FEJL', f)
if fejl:
    print('Ret med: python3 tools/tjek_tal.py --skriv')
    sys.exit(1)
print('ok  tallene på forsiden passer til kilderne:', rigtige)
