"""Accepttest for deling og ikoner: hver side med og:title har også og:description, og:url, og:image (absolut adresse),
størrelsen og en alt-tekst og twitter:card; delingsbilledet er en PNG på 1200 x 630 px og under 300 KB; ikonerne og
manifestet findes, og manifestet har ikoner på 192 og 512 px (også maskable).

    python tools/tjek_deling.py
"""
import json
import pathlib
import re
import struct
import unittest

ROD = pathlib.Path(__file__).resolve().parent.parent
SIDER = ['index.html', 'om-mig/index.html', 'ordbog/index.html', 'scoring/index.html', 'bridgelove/index.html']
BILLEDE = ROD / 'assets' / 'og-kontraktbridge.png'


def png_maal(fil):
    d = fil.read_bytes()[:24]
    assert d[:8] == b'\x89PNG\r\n\x1a\n', fil
    return struct.unpack('>II', d[16:24])


class Deling(unittest.TestCase):
    def test_sider_har_komplet_og_og_twitter(self):
        for side in SIDER:
            s = (ROD / side).read_text(encoding='utf-8')
            for felt in ('title', 'description', 'url', 'image', 'image:width', 'image:height', 'image:alt'):
                self.assertRegex(s, rf'<meta property="og:{felt}" content="[^"]+">', f'{side}: og:{felt}')
            self.assertIn('content="https://www.kontraktbridge.dk/assets/og-kontraktbridge.png"', s, side)
            self.assertIn('<meta name="twitter:card" content="summary_large_image">', s, side)
            self.assertEqual(len(re.findall(r'property="og:image"', s)), 1, side)

    def test_billedet(self):
        self.assertEqual(png_maal(BILLEDE), (1200, 630))
        self.assertLess(BILLEDE.stat().st_size, 300 * 1024)

    def test_ikoner_og_manifest(self):
        for fil in ('favicon.svg', 'favicon.ico', 'favicon-32.png', 'apple-touch-icon.png'):
            self.assertTrue((ROD / fil).exists(), fil)
        self.assertEqual(png_maal(ROD / 'apple-touch-icon.png'), (180, 180))
        m = json.loads((ROD / 'site.webmanifest').read_text(encoding='utf-8'))
        ikoner = {(i['sizes'], i.get('purpose', 'any')) for i in m['icons']}
        self.assertIn(('192x192', 'any'), ikoner)
        self.assertIn(('512x512', 'any'), ikoner)
        self.assertIn(('512x512', 'maskable'), ikoner)
        for i in m['icons']:
            self.assertTrue((ROD / i['src'].lstrip('/')).exists(), i['src'])

    def test_404_er_noindex_og_ligger_ikke_i_sitemappet(self):
        s = (ROD / '404.html').read_text(encoding='utf-8')
        self.assertIn('<meta name="robots" content="noindex">', s)
        self.assertNotIn('404.html', (ROD / 'sitemap.xml').read_text(encoding='utf-8'))


if __name__ == '__main__':
    unittest.main()
