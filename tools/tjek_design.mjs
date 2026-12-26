// Designtjek (docs/DESIGN.md, "Afstande" og "Farver og mål"): tæller løse værdier i stilarkene og sidernes <style>.
//   node tools/tjek_design.mjs          fejler, hvis en fil har flere løse værdier end i tools/design-loft.json
//   node tools/tjek_design.mjs --skriv  sætter loftet til det nuværende antal (det kan kun blive lavere)
//   node tools/tjek_design.mjs --vis    viser også de løse værdier pr. fil
// En ny fil har loftet 0. Kilden er Forside; de andre repoer har en kopi, og hvert repo har sit eget loft.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROD = join(fileURLToPath(import.meta.url), '..', '..');
const LOFT = join(ROD, 'tools', 'design-loft.json');
const SPRING_OVER = new Set(['.git', 'node_modules', 'dist', 'docs', 'design', '_design', 'tests', 'test', 'api', 'data', 'pools', 'fonts', 'specs', 'kort', 'tools', 'scripts']);
// Selve kilden til værdierne, og topbjælken, som også bruges på sider uden tokens.css.
const UNDTAGET = /(^|\/)(tokens|topbjaelke)\.css$/;
const AFSTAND = /^(padding|margin)(-[a-z]+)*$|^(row-|column-)?gap$/;

const tokens = ['assets/tokens.css', 'src/tokens.css'].map((s) => join(ROD, s)).find((s) => existsSync(s));
const faelles = readFileSync(tokens, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const farver = new Set([...faelles.matchAll(/--[\w-]+:\s*(#[0-9a-f]{6})\b/gi)].map((m) => m[1].toLowerCase()));
farver.delete('#ffffff'); // Hvid tekst på mørk flade har ingen fælles rolle.

/** Løse afstande (px uden for var()) og fælles farver skrevet som tal. 0 og 1 px er tilladt. */
export function loese(css) {
  const ud = { afstand: [], farve: [] };
  const ren = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@page[^{]*\{[^{}]*\}/g, '').replace(/url\([^)]*\)/g, '');
  for (const [, navn, vaerdi] of ren.matchAll(/(?<![\w-])([a-z][a-z-]*)\s*:\s*([^;{}]*)(?=[;}])/g)) {
    if (AFSTAND.test(navn)) for (const m of vaerdi.matchAll(/(?<![\w.])(\d*\.?\d+)px\b/g)) if (Number(m[1]) > 1) ud.afstand.push(`${m[1]}px`);
    for (const m of vaerdi.matchAll(/#[0-9a-f]{6}\b/gi)) if (farver.has(m[0].toLowerCase())) ud.farve.push(m[0].toLowerCase());
  }
  return ud;
}

function* filer(mappe) {
  for (const d of readdirSync(mappe, { withFileTypes: true })) {
    if (d.isDirectory()) { if (!SPRING_OVER.has(d.name) && !d.name.startsWith('.')) yield* filer(join(mappe, d.name)); }
    else if (/\.(css|html)$/.test(d.name)) yield join(mappe, d.name);
  }
}

const skriv = process.argv.includes('--skriv');
const vis = process.argv.includes('--vis');
const foer = existsSync(LOFT) ? JSON.parse(readFileSync(LOFT, 'utf8')) : null;
const nu = {};
let fejl = 0;
let ialt = 0;
for (const fil of [...filer(ROD)].sort()) {
  const sti = relative(ROD, fil).split(sep).join('/');
  if (UNDTAGET.test(sti)) continue;
  const tekst = readFileSync(fil, 'utf8');
  const css = sti.endsWith('.html') ? [...tekst.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]).join('\n') : tekst;
  const l = loese(css);
  const antal = { afstand: l.afstand.length, farve: l.farve.length };
  ialt += antal.afstand + antal.farve;
  if (vis && antal.afstand + antal.farve) console.log(`${sti}: ${[...l.afstand, ...l.farve].join(' ')}`);
  const loft = foer ? foer[sti] ?? { afstand: 0, farve: 0 } : antal;
  for (const slags of ['afstand', 'farve']) {
    if (antal[slags] > loft[slags]) {
      fejl++;
      console.log(`FEJL ${sti}: ${antal[slags]} løse værdier (${slags}), loftet er ${loft[slags]}. Brug en variabel fra tokens.css (docs/DESIGN.md).`);
    }
  }
  const nyt = { afstand: Math.min(antal.afstand, loft.afstand), farve: Math.min(antal.farve, loft.farve) };
  if (nyt.afstand + nyt.farve) nu[sti] = nyt;
}
if (skriv && !fejl) writeFileSync(LOFT, JSON.stringify(nu, null, 2) + '\n');
console.log(fejl ? `${fejl} fejl.` : `Designtjek i orden (${ialt} løse værdier tilbage, ingen nye).`);
process.exit(fejl ? 1 : 0);
