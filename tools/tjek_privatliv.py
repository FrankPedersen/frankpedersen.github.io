"""Accepttest for privatlivsteksten på Om mig, den private systemdokumentation og reglen i CLAUDE.md
(SPEC-privatlivstekst.md). Fra 28. oktober 2026 ligger systemdokumentationen og reglen i mappen Kontraktbridge uden
for repoerne (../SYSTEM.md og ../CLAUDE.md), og repoernes CLAUDE.md henviser dertil.

    python tools/tjek_privatliv.py

Placeringen under formularen, kontrasten og bredden ved 390 px tjekkes i Chrome med `node tools/tjek_privatliv.mjs`;
formularen tjekkes som før med `tools/tjek_kontakt.py` og `tools/tjek_kontakt.mjs`.
"""
import html
import pathlib
import re
import subprocess
import unittest

ROD = pathlib.Path(__file__).resolve().parent.parent
SIDE = ROD / 'om-mig' / 'index.html'
SYSTEM = ROD.parent / 'SYSTEM.md'
FOER = 'v-foer-privatliv'

DANSK = ('Om dine oplysninger. Når du sender en besked, går dit navn, din e-mail og din besked gennem Microsoft Azure '
         'til min e-mail, så jeg kan svare dig. Siden gemmer ikke beskeden. Jeg sletter beskeder fra formularen og mine '
         'svar senest 14 dage efter, at jeg har modtaget dem. Din IP-adresse gemmes i højst 20 minutter som en kode, der '
         'ikke kan føres tilbage til adressen uden en hemmelig nøgle, kun for at stoppe spam. Azure logger tidspunktet for hvert kald og et omtrentligt land og en by i 30 dage, men ikke '
         'din besked. Vil du vide, hvad jeg har om dig, eller have det slettet før, kan du skrive det her. '
         'Dataansvarlig: Frank Pedersen.')
ENGELSK = ('About your information. When you send a message, your name, e-mail and message go through Microsoft Azure to '
           'my e-mail so I can reply. The site does not store the message. I delete messages from the form and my replies '
           'no later than 14 days after I receive them. Your IP address is stored for up to 20 minutes as a code that '
           'cannot be traced back to the address without a secret key, only to stop spam. Azure logs the time of each request and an approximate country and city for 30 days, but not '
           'your message. If you want to know what I hold about you, or want it deleted sooner, you can write to me here. '
           'Data controller: Frank Pedersen.')

# Reglen i den fælles CLAUDE.md (specen, med Franks valg 25. oktober 2026: filen er privat og ligger kun lokalt)
REGEL = ['**Systemdokumentation:**', '`SYSTEM.md`', 'beslutningsloggen og datoen øverst',
         'Hemmeligheder skrives aldrig i filen.']
HENVISNING = '`../CLAUDE.md`'


def ren(tekst):
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', '', tekst))).strip()


def git(*args):
    return subprocess.run(['git', *args], cwd=ROD, capture_output=True, text=True, encoding='utf-8')


def privatliv(side):
    """Afsnittet med privatlivsteksten: (attributterne som tekst, indholdet)."""
    m = re.search(r'<p class="om-privat"([^>]*)>(.*?)</p>', side, re.S)
    return (m.group(1), m.group(2)) if m else (None, None)


class Teksten(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.side = SIDE.read_text(encoding='utf-8')
        cls.attr, cls.indhold = privatliv(cls.side)

    def test_teksten_staar_i_boksen_kontakt_under_formularen(self):
        self.assertIsNotNone(self.indhold, 'mangler <p class="om-privat">')
        boks = self.side[self.side.index('<aside class="om-kontakt"'):self.side.index('</aside>')]
        self.assertIn('<p class="om-privat"', boks)
        self.assertLess(boks.index('</form>'), boks.index('<p class="om-privat"'))

    def test_dansk_som_i_specen_med_fed_overskrift(self):
        self.assertEqual(ren(self.indhold), DANSK)
        self.assertTrue(self.indhold.strip().startswith('<strong>Om dine oplysninger.</strong>'))

    def test_engelsk_i_data_en_med_fed_overskrift(self):
        m = re.search(r'data-en="([^"]*)"', self.attr or '')
        self.assertIsNotNone(m, 'mangler data-en')
        en = html.unescape(m.group(1))
        self.assertEqual(ren(en), ENGELSK)
        self.assertTrue(en.startswith('<strong>About your information.</strong>'))

    def test_14_dage_20_minutter_og_den_dataansvarlige(self):
        # Grænsen pr. IP står i Table Storage som en HMAC i højst 20 minutter (SPEC-kontakt-ip-graense.md); "15 minutter"
        # om IP-adressen er den gamle tekst og må ikke stå i kontaktafsnittet.
        for del_ in ('14 dage', 'højst 20 minutter', 'uden en hemmelig nøgle', '30 dage', 'Dataansvarlig: Frank Pedersen.'):
            self.assertIn(del_, ren(self.indhold))
        self.assertNotIn('15 minutter', ren(self.indhold))
        m = re.search(r'data-en="([^"]*)"', self.attr or '')
        en = ren(html.unescape(m.group(1))) if m else ''
        for del_ in ('14 days', 'up to 20 minutes', 'without a secret key', '30 days', 'Data controller: Frank Pedersen.'):
            self.assertIn(del_, en)
        self.assertNotIn('15 minutes', en)

    def test_lille_tekst_med_eksisterende_vaerdier(self):
        m = re.search(r'\.om-privat\s*\{([^}]*)\}', self.side)
        self.assertIsNotNone(m, 'mangler stilen .om-privat')
        stil = m.group(1)
        self.assertIn('font-size:14px', stil.replace(' ', ''))
        self.assertIn('line-height:20px', stil.replace(' ', ''))
        # Kun værdier, siden allerede bruger
        før = git('show', f'{FOER}:om-mig/index.html').stdout
        for værdi in re.findall(r':\s*([^;]+)', stil):
            self.assertIn(værdi.strip(), før, værdi)

    def test_formularens_felter_og_afsendelse_er_uaendrede(self):
        # Siden har fået engelsk (Franks udvidelse); formularens felter, adressen og det, der sendes, er de samme.
        før = git('show', f'{FOER}:om-mig/index.html').stdout
        self.assertTrue(før, f'tagget {FOER} mangler')

        def felter(s):
            form = s[s.index('<form'):s.index('</form>')]
            return [re.sub(r'\s(?:data-en[\w-]*|placeholder)="[^"]*"', '', m)
                    for m in re.findall(r'<(?:input|textarea|button|form)\b[^>]*>', form)]

        def krop(s):
            return re.search(r'body: JSON\.stringify\(\{(.*?)\}\),', s, re.S).group(1)

        self.assertEqual(felter(self.side), felter(før))
        self.assertEqual(krop(self.side), krop(før))
        self.assertIn("const KONTAKT_API = 'https://kontraktbridge-kontakt.azurewebsites.net/api/contact';", self.side)


PM_DANSK = ('Post Mortem. Når du indsætter et link, henter en funktion i Microsoft Azure turneringens sider fra '
            'resultater.bridge.dk og regner spillene igennem. Navnene fra siderne gemmes ikke: kun beregningerne af '
            'spillene gemmes, uden navne, og svaret ligger kun i din browser, til du lukker fanen. Din IP-adresse gemmes i '
            'højst 20 minutter som en kode, der ikke kan føres tilbage til adressen uden en hemmelig nøgle, for at '
            'begrænse antallet af analyser. Formålet er at forhindre misbrug, og grundlaget er legitim interesse. Azure '
            'logger tidspunktet for hvert kald og et omtrentligt land og en by i 30 dage, men ikke din IP-adresse eller '
            'linket.')
PM_ENGELSK = ("Post Mortem. When you paste a link, a function in Microsoft Azure fetches the tournament's pages from "
              'resultater.bridge.dk and works through the boards. The names on the pages are not stored: only the '
              'calculations of the boards are stored, without names, and the result stays in your browser until you close '
              'the tab. Your IP address is stored for up to 20 minutes as a code that cannot be traced back to the address '
              'without a secret key, to limit the number of analyses. The purpose is to prevent misuse, and the legal '
              'basis is legitimate interest. Azure logs the time of each request and an approximate country and city for '
              '30 days, but not your IP address or the link.')


DBF_DANSK = 'DBf-opslag. Når du slår op med dit DBf-nummer, sendes nummeret til en funktion i Microsoft Azure, som henter dine seneste turneringer fra medlemmer.bridge.dk, så bridge.dk modtager nummeret som en del af opslaget. Navnene fra siderne sendes ikke tilbage og gemmes ikke. Nummeret gemmes ikke i Azures log. Funktionen gemmer kun, hvilke sider en turnering består af, uden navne og uden dit nummer. Din IP-adresse gemmes i højst 20 minutter som en kode, der ikke kan føres tilbage til adressen uden en hemmelig nøgle, for at begrænse antallet af opslag. Formålet er at forhindre misbrug, og grundlaget er legitim interesse. Nummeret huskes kun i din egen browser, hvis du selv sætter flueben ved "Nummeret huskes i denne browser", og kan fjernes igen ved at fjerne fluebenet.'
DBF_ENGELSK = 'DBf lookup. When you look up with your DBf number, the number is sent to a function in Microsoft Azure, which fetches your latest tournaments from medlemmer.bridge.dk, so bridge.dk receives the number as part of the lookup. The names on the pages are not sent back and are not stored. The number is not stored in Azure\'s log. The function only stores which pages a tournament consists of, without names and without your number. Your IP address is stored for up to 20 minutes as a code that cannot be traced back to the address without a secret key, to limit the number of lookups. The purpose is to prevent misuse, and the legal basis is legitimate interest. The number is remembered only in your own browser if you tick "Nummeret huskes i denne browser" yourself, and can be removed again by unticking.'


class DbfOpslag(unittest.TestCase):
    """Afsnittet om DBf-opslaget i Post Mortem: hvad der sendes, hvad der ikke gemmes, og at nummeret kun huskes i
    browseren med flueben."""

    @classmethod
    def setUpClass(cls):
        cls.side = SIDE.read_text(encoding='utf-8')
        cls.m = re.search(r'<p class="om-privat om-privat-dbf"([^>]*)>(.*?)</p>', cls.side, re.S)

    def test_afsnittet_staar_efter_post_mortem(self):
        self.assertIsNotNone(self.m, 'mangler <p class="om-privat om-privat-dbf">')
        self.assertLess(self.side.index('om-privat-pm"'), self.side.index('om-privat-dbf"'))

    def test_dansk_og_engelsk(self):
        self.assertEqual(ren(self.m.group(2)), DBF_DANSK)
        en = html.unescape(re.search(r'data-en="([^"]*)"', self.m.group(1)).group(1))
        self.assertEqual(ren(en), DBF_ENGELSK)
        self.assertTrue(en.startswith('<strong>DBf lookup.</strong>'))

    def test_nummeret_loves_ikke_logget_og_navne_ikke_gemt(self):
        tekst = ren(self.m.group(2))
        for del_ in ('medlemmer.bridge.dk', 'Nummeret gemmes ikke i Azures log', 'uden navne og uden dit nummer',
                     'højst 20 minutter', 'legitim interesse', 'kun i din egen browser'):
            self.assertIn(del_, tekst)


class PostMortem(unittest.TestCase):
    """Afsnittet om Post Mortem i privatlivspolitikken (SPEC-postmortem-ip-graense.md i postmortem-repoet): hvad der
    hentes fra bridge.dk, at navne ikke gemmes, IP-tælleren (formål, grundlag, opbevaring) og Azures log."""

    @classmethod
    def setUpClass(cls):
        cls.side = SIDE.read_text(encoding='utf-8')
        cls.m = re.search(r'<p class="om-privat om-privat-pm"([^>]*)>(.*?)</p>', cls.side, re.S)

    def test_afsnittet_staar_i_privatlivspolitikken_efter_det_foerste(self):
        self.assertIsNotNone(self.m, 'mangler <p class="om-privat om-privat-pm">')
        details = self.side[self.side.index('<details class="om-privatliv">'):self.side.index('</details>')]
        self.assertLess(details.index('<p class="om-privat"'), details.index('<p class="om-privat om-privat-pm"'))

    def test_dansk_med_fed_overskrift(self):
        self.assertEqual(ren(self.m.group(2)), PM_DANSK)
        self.assertTrue(self.m.group(2).strip().startswith('<strong>Post Mortem.</strong>'))

    def test_engelsk_i_data_en(self):
        en = html.unescape(re.search(r'data-en="([^"]*)"', self.m.group(1)).group(1))
        self.assertEqual(ren(en), PM_ENGELSK)
        self.assertTrue(en.startswith('<strong>Post Mortem.</strong>'))

    def test_det_specen_kraever(self):
        tekst = ren(self.m.group(2))
        for del_ in ('resultater.bridge.dk', 'Navnene fra siderne gemmes ikke', 'højst 20 minutter', 'uden en hemmelig nøgle',
                     'forhindre misbrug', 'legitim interesse', '30 dage', 'ikke din IP-adresse eller linket'):
            self.assertIn(del_, tekst)

    def test_det_foerste_afsnit_er_uaendret(self):
        self.assertEqual(ren(privatliv(self.side)[1]), DANSK)


class Systemdokumentationen(unittest.TestCase):
    def test_system_md_findes(self):
        self.assertTrue(SYSTEM.is_file())

    def test_den_er_privat_og_kommer_ikke_paa_github(self):
        # Mappen Kontraktbridge er ikke et git-repo, så SYSTEM.md kan ikke committes
        uden_for = subprocess.run(['git', 'rev-parse', '--git-dir'], cwd=SYSTEM.parent, capture_output=True)
        self.assertNotEqual(uden_for.returncode, 0, f'{SYSTEM.parent} er et git-repo')
        self.assertFalse((ROD / 'docs' / 'SYSTEM.md').exists(), 'docs/SYSTEM.md ligger stadig i repoet')
        self.assertEqual(git('check-ignore', '-q', 'docs/SYSTEM.md').returncode, 0, 'docs/SYSTEM.md står ikke i .gitignore')
        self.assertEqual(git('ls-files', '--cached', 'docs').stdout.strip(), '')

    def test_ingen_hemmeligheder(self):
        tekst = SYSTEM.read_text(encoding='utf-8')
        for mønster in (r'endpoint=https?://', r'accesskey=', r'AccountKey=', r'InstrumentationKey=', r'SharedAccessSignature',
                        r'[\w.+-]+@(?!kontraktbridge\.dk)[\w-]+\.(?:com|dk|net)'):
            self.assertIsNone(re.search(mønster, tekst, re.I), mønster)


class Reglen(unittest.TestCase):
    def test_den_faelles_claude_md(self):
        tekst = (ROD.parent / 'CLAUDE.md').read_text(encoding='utf-8')
        for del_ in REGEL:
            self.assertIn(del_, tekst)

    def test_claude_md_i_dette_repo(self):
        tekst = (ROD / 'CLAUDE.md').read_text(encoding='utf-8')
        self.assertIn(HENVISNING, tekst)
        # CLAUDE.md committes (Franks valg): den må ikke stå i .gitignore
        self.assertNotEqual(git('check-ignore', '-q', 'CLAUDE.md').returncode, 0, 'CLAUDE.md står i .gitignore')

    def test_de_to_andre_repoer(self):
        for repo in ('Fordelingstræneren', 'Konventionstræner'):
            sti = ROD.parent / repo / 'CLAUDE.md'
            if not sti.exists():
                self.skipTest(f'{repo} ligger ikke ved siden af dette repo')
            self.assertIn(HENVISNING, sti.read_text(encoding='utf-8'), repo)


class Besoegstal(unittest.TestCase):
    """Afsnittet om besøgstællingen (SPEC-besoegstal.md): ingen cookies, dagskoder og den dataansvarlige."""

    def test_dansk_og_engelsk(self):
        side = (ROD / 'om-mig' / 'index.html').read_text(encoding='utf-8')
        m = re.search(r'<p class="om-privat om-privat-tal" data-en="([^"]*)">(.*?)</p>', side, re.S)
        self.assertIsNotNone(m, 'mangler <p class="om-privat om-privat-tal">')
        da, en = m.group(2), html.unescape(m.group(1))
        self.assertTrue(da.startswith('<strong>Besøgstal.</strong>'))
        self.assertTrue(en.startswith('<strong>Visitor numbers.</strong>'))
        for tekst, krav in ((da, ('ingen cookies', 'skiftes hver dag', 'slettes efter døgnets udløb', 'Frank Pedersen')),
                            (en, ('No cookies', 'changes every day', 'deleted after the day has ended', 'Frank Pedersen'))):
            for ord_ in krav:
                self.assertIn(ord_, tekst)


if __name__ == '__main__':
    unittest.main()
