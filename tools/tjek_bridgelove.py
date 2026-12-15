"""Kontrol af Bridgelove-trænerens data (bridgelove/data/*.json).

Kør fra repoets rod:  python3 tools/tjek_bridgelove.py

Tjekker, at hvert scenarie er opbygget rigtigt og ikke modsiger sig selv:
  - felter, sæder, zone, perspektiv og unikke id'er
  - meldeforløbet: rækkefølge, tilstrækkelige bud, dobling og redobling, og at et afsluttet meldeforløb har tre afsluttende passer
  - hænder: 13 kort, ingen kort to steder, og at hp og form passer (hænder med "rest" er kun de sidste kort)
  - svarmuligheder og kort på bordet
  - at hver paragraf, der nævnes (§ 27B1a, § 50D2 …), findes i data/lovregister.json
Fejler med en liste over alt, der ikke stemmer.
"""
import json
import pathlib
import re
import sys

ROD = pathlib.Path(__file__).resolve().parent.parent / 'bridgelove'
DATA = ROD / 'data'
SÆDER = ['N', 'Ø', 'S', 'V']
ZONER = {'Ingen', 'NS', 'ØV', 'Alle'}
FARVER = '♣♦♥♠'
KORT = re.compile(r'^[♠♥♦♣](10|[EKDB2-9])$')
RK = {'E': 4, 'K': 3, 'D': 2, 'B': 1}


def næste(s):
    return SÆDER[(SÆDER.index(s) + 1) % 4]


def værdi(bud):
    m = re.fullmatch(r'([1-7])(♣|♦|♥|♠|NT)', bud)
    if not m:
        return None
    return int(m.group(1)) * 5 + (['♣', '♦', '♥', '♠', 'NT'].index(m.group(2)))


def parti(s):
    return 'NS' if s in 'NS' else 'ØV'


def meldeforløb(sc, mel, fejl):
    """Går meldeforløbet igennem. Returnerer om det er afsluttet og hvem der står for tur."""
    id_ = sc['id']
    seneste_bud = None        # (værdi, sæde)
    dobl = None               # None, 'X' eller 'XX' efter seneste bud
    passer = 0
    har_bud = False
    forventet = sc['giver']
    afsluttet = False
    uregelmæssig = False
    i = 0
    while i < len(mel):
        m = mel[i]
        s, bud, f = m['s'], m['bud'], m.get('fejl', '')
        i += 1
        if afsluttet:
            fejl.append(f'{id_}: melding efter meldeforløbets afslutning ({s} {bud})')
            continue
        if 'uden for tur' in f:
            uregelmæssig = True
            if s == forventet:
                fejl.append(f'{id_}: {s} {bud} er markeret uden for tur, men er i tur')
            continue
        if 'Utilstrækkeligt' in f:
            uregelmæssig = True
            v = værdi(bud)
            if s != forventet:
                fejl.append(f'{id_}: utilstrækkeligt bud af {s}, men {forventet} er i tur')
            if v is None or seneste_bud is None or v > seneste_bud[0]:
                fejl.append(f'{id_}: {s} {bud} er ikke utilstrækkeligt')
                continue
            # accepteret, hvis MTV melder
            if i < len(mel) and mel[i]['s'] == næste(s) and not mel[i].get('fejl'):
                seneste_bud, dobl, passer, har_bud = (v, s), None, 0, True
                forventet = næste(s)
            continue
        if s != forventet:
            fejl.append(f'{id_}: {s} melder {bud}, men {forventet} er i tur')
        if bud == 'Pas':
            passer += 1
        elif bud == 'X':
            if not seneste_bud or parti(seneste_bud[1]) == parti(s) or dobl:
                fejl.append(f'{id_}: {s} kan ikke doble her')
            dobl, passer = 'X', 0
        elif bud == 'XX':
            if dobl != 'X' or parti(seneste_bud[1]) != parti(s):
                fejl.append(f'{id_}: {s} kan ikke redoble her')
            dobl, passer = 'XX', 0
        else:
            v = værdi(bud)
            if v is None:
                fejl.append(f'{id_}: ukendt melding {bud!r}')
            elif seneste_bud and v <= seneste_bud[0]:
                fejl.append(f'{id_}: {s} {bud} er utilstrækkeligt, men ikke markeret')
            seneste_bud, dobl, passer, har_bud = (v or 0, s), None, 0, True
        forventet = næste(s)
        if (har_bud and passer >= 3) or (not har_bud and passer >= 4):
            afsluttet = True
    return afsluttet, forventet, uregelmæssig


def tjek_hænder(sc, fejl):
    set_kort = {}
    for s, h in (sc.get('hander') or {}).items():
        if s not in SÆDER:
            fejl.append(f"{sc['id']}: hånd for ukendt sæde {s}")
            continue
        antal, hp, form = 0, 0, []
        for k in 'SHRK':
            tekst = h[k].replace('10', 'T')
            if any(c not in 'EKDBT98765432' for c in tekst):
                fejl.append(f"{sc['id']}: ugyldigt kort i {s}-{k}: {h[k]}")
            if len(set(tekst)) != len(tekst):
                fejl.append(f"{sc['id']}: samme kort to gange i {s}-{k}")
            for c in tekst:
                if (k, c) in set_kort:
                    fejl.append(f"{sc['id']}: {k}{c} ligger både hos {set_kort[(k, c)]} og {s}")
                set_kort[(k, c)] = s
            antal += len(tekst)
            hp += sum(RK.get(c, 0) for c in tekst)
            form.append(len(tekst))
        if h.get('rest'):
            continue
        if antal != 13:
            fejl.append(f"{sc['id']}: hånden {s} har {antal} kort, ikke 13")
        if h.get('hp') != hp:
            fejl.append(f"{sc['id']}: hånden {s} har {hp} hp, ikke {h.get('hp')}")
        if h.get('form') != '-'.join(map(str, form)):
            fejl.append(f"{sc['id']}: hånden {s} har formen {'-'.join(map(str, form))}, ikke {h.get('form')}")


def main():
    fejl = []
    reg_fil = json.loads((DATA / 'lovregister.json').read_text(encoding='utf-8'))
    register = reg_fil['paragraffer']
    dbf_register = reg_fil.get('dbf', {}).get('paragraffer', {})
    emner = json.loads((DATA / 'emner.json').read_text(encoding='utf-8'))['emner']
    ider = set()
    antal = 0
    for e in emner:
        fil = DATA / e['fil']
        if not fil.exists():
            fejl.append(f"emner.json: filen {e['fil']} findes ikke")
            continue
        d = json.loads(fil.read_text(encoding='utf-8'))
        if d['emneId'] != e['id']:
            fejl.append(f"{e['fil']}: emneId {d['emneId']} passer ikke til {e['id']}")
        if len(d['scenarier']) != e['antal']:
            fejl.append(f"{e['fil']}: emner.json siger {e['antal']} scenarier, filen har {len(d['scenarier'])}")
        for sc in d['scenarier']:
            antal += 1
            id_ = sc['id']
            if id_ in ider:
                fejl.append(f'{id_}: id findes to gange')
            ider.add(id_)
            for felt in ('par', 'titel', 'type', 'perspektiv', 'giver', 'zone', 'mel', 'trin'):
                if felt not in sc:
                    fejl.append(f'{id_}: feltet {felt} mangler')
            if sc['giver'] not in SÆDER or sc['zone'] not in ZONER or sc['perspektiv'] not in SÆDER + ['TL']:
                fejl.append(f'{id_}: giver, zone eller perspektiv er ugyldigt')
            if sc['type'] not in ('A', 'B', 'C', 'D'):
                fejl.append(f'{id_}: ukendt type {sc["type"]}')
            if (sc['type'] == 'B' or sc['type'] == 'D') and len(sc['trin']) < 2:
                fejl.append(f'{id_}: type {sc["type"]} skal have mindst to trin')
            if sc['type'] == 'C' and not any('klik' in t for t in sc['trin']):
                fejl.append(f'{id_}: type C skal have et klik-trin')
            # meldeforløb pr. trin (med tilføjelser)
            mel = list(sc['mel'])
            for n, t in enumerate(sc['trin']):
                mel += t.get('tilfoej', [])
                afsluttet, forventet, uregelmæssig = meldeforløb({**sc, 'id': f'{id_} trin {n + 1}'}, mel, fejl)
                iTur = t.get('iTur', sc.get('iTur')) if n else sc.get('iTur')
                if iTur is None and not afsluttet:
                    fejl.append(f'{id_} trin {n + 1}: meldeforløbet er ikke afsluttet, og ingen er i tur')
                if iTur is not None and afsluttet:
                    fejl.append(f'{id_} trin {n + 1}: {iTur} er i tur, men meldeforløbet er afsluttet')
                if iTur is not None and not uregelmæssig and iTur != forventet:
                    fejl.append(f'{id_} trin {n + 1}: {iTur} er markeret i tur, men {forventet} er det')
                if iTur is not None and iTur not in SÆDER:
                    fejl.append(f'{id_}: iTur {iTur} er ugyldigt')
            tjek_hænder(sc, fejl)
            for k in sc.get('midt', []) + [x for t in sc['trin'] for x in t.get('midt', [])]:
                if k['fra'] not in SÆDER or (not k.get('ryg') and not KORT.match(k['kort'])):
                    fejl.append(f'{id_}: ugyldigt kort på bordet: {k}')
            for k in sc.get('straf', []) + [x for t in sc['trin'] for x in t.get('straf', [])]:
                if k['s'] not in SÆDER or not KORT.match(k['kort']):
                    fejl.append(f'{id_}: ugyldigt strafkort: {k}')
            for n, t in enumerate(sc['trin'], 1):
                if 'klik' in t:
                    if t['klik'] not in SÆDER:
                        fejl.append(f'{id_} trin {n}: klik skal være et sæde')
                else:
                    if len(t['valg']) != 3 or not (0 <= t['rigtig'] < 3):
                        fejl.append(f'{id_} trin {n}: skal have tre svarmuligheder og ét rigtigt')
                    if len(set(t['valg'])) != len(t['valg']):
                        fejl.append(f'{id_} trin {n}: to ens svarmuligheder')
                for felt in ('sp', 'par', 'forklaring', 'navn'):
                    if not t.get(felt):
                        fejl.append(f'{id_} trin {n}: {felt} mangler')
            # paragrafhenvisninger
            tekst = sc['par'] + ' ' + ' '.join(t['par'] + ' ' + t['forklaring'] for t in sc['trin'])
            for m in re.finditer(r'(?<!DBf )§ ?(\d+)', tekst):
                if m.group(1) not in register:
                    fejl.append(f'{id_}: § {m.group(1)} findes ikke i lovregisteret')
            for m in re.finditer(r'DBf § ?(\d+)', tekst):
                if m.group(1) not in dbf_register:
                    fejl.append(f'{id_}: DBf § {m.group(1)} findes ikke i lovregisteret (dbf)')
            if not re.search(r'§ ?\d+', sc['par']):
                fejl.append(f'{id_}: par skal nævne en paragraf')
    if fejl:
        print('\n'.join(fejl))
        print(f'{len(fejl)} fejl i {antal} scenarier.')
        return 1
    print(f'Bridgelove: {antal} scenarier i {len(emner)} emner, i orden.')
    return 0


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    sys.exit(main())
