"""Laver tal.zip til udrulning: funktionen plus kopier af sitets fælles filer i faelles/ (stier med /)."""
import pathlib
import re
import zipfile

rod = pathlib.Path(__file__).resolve().parent
site = rod.parent
faelles = re.findall(r"'((?:assets|fonts)/[^']+)'", (rod / 'src' / 'http.js').read_text(encoding='utf-8'))
egne = ['host.json', 'package.json', 'package-lock.json']
egne += [p.relative_to(rod).as_posix() for mappe in ('src', 'side') for p in sorted((rod / mappe).rglob('*')) if p.is_file()]
with zipfile.ZipFile(rod / 'tal.zip', 'w', zipfile.ZIP_DEFLATED) as z:
    for sti in egne:
        z.write(rod / sti, sti)
    for sti in faelles:
        z.write(site / sti, 'faelles/' + sti)
print(f'tal.zip: {len(egne)} egne og {len(faelles)} fælles filer')
