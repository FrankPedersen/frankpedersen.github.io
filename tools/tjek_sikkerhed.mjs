// Sikkerhedstjek af sitets egne filer (SPEC-sikkerhed.md). Kør: node tools/tjek_sikkerhed.mjs
// Fejler på farlige mønstre. innerHTML m.fl. må ikke blive flere i en fil, end basislinjen tillader
// (tools/sikkerhed-innerhtml.json); `--skriv-basislinje` skriver den, når en ændring er gennemgået.
import { readdirSync, readFileSync, statSync, writeFileSync, existsSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROD = join(fileURLToPath(import.meta.url), '..', '..');
const SPRING_OVER = new Set(['.git', 'node_modules', 'docs', '_design', 'design', 'tools', '_kontakt-api', 'tests', 'dist', 'pools', 'data']);
const BASIS = join(ROD, 'tools', 'sikkerhed-innerhtml.json');

const FORBUDT = [
  ['eval()', /\beval\s*\(/],
  ['new Function()', /\bnew\s+Function\s*\(/],
  ['document.write', /\bdocument\.write(ln)?\s*\(/],
  ['setTimeout/setInterval med tekst', /\bset(Timeout|Interval)\s*\(\s*['"`]/],
  ['javascript:-adresse', /(href|src|action)\s*=\s*["']\s*javascript:/i],
  ['inline hændelse (onclick= m.fl.)', /<[a-z][^>]*\son[a-z]+\s*=/i],
  ['ekstern script', /<script[^>]+src\s*=\s*["']?(https?:)?\/\//i],
];
const TAELLES = /\b(innerHTML|outerHTML|insertAdjacentHTML)\b/g;

function filer(mappe) {
  return readdirSync(mappe).flatMap((n) => {
    const sti = join(mappe, n);
    if (statSync(sti).isDirectory()) return SPRING_OVER.has(n) ? [] : filer(sti);
    return /\.(js|mjs|html)$/.test(n) ? [sti] : [];
  });
}

const fejl = [];
const antal = {};
for (const f of filer(ROD)) {
  const navn = relative(ROD, f).split(sep).join('/');
  const tekst = readFileSync(f, 'utf8');
  const uden = tekst.replace(/\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->|(^|[^:'"`\\])\/\/[^\n]*/g, '$1');
  for (const [hvad, moenster] of FORBUDT) if (moenster.test(uden)) fejl.push(`${navn}: ${hvad}`);
  const n = (uden.match(TAELLES) || []).length;
  if (n) antal[navn] = n;
}

if (process.argv.includes('--skriv-basislinje')) {
  writeFileSync(BASIS, JSON.stringify(Object.fromEntries(Object.entries(antal).sort()), null, 1) + '\n');
  console.log(`Basislinje skrevet: ${Object.keys(antal).length} filer.`);
} else {
  const basis = existsSync(BASIS) ? JSON.parse(readFileSync(BASIS, 'utf8')) : {};
  for (const [navn, n] of Object.entries(antal)) {
    if (n > (basis[navn] ?? 0)) fejl.push(`${navn}: ${n} steder med innerHTML/outerHTML/insertAdjacentHTML, basislinjen tillader ${basis[navn] ?? 0}. Brug textContent eller DOM-opbygning, eller gennemgå og kør --skriv-basislinje.`);
  }
}
if (fejl.length) { console.error('Sikkerhedstjek fejlede:\n' + fejl.map((x) => ' - ' + x).join('\n')); process.exit(1); }
console.log('Sikkerhedstjek ok.');
