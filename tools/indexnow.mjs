// Giver Bing og de andre søgemaskiner med IndexNow besked om nye, ændrede og slettede sider efter en udgivelse.
// Køres af .github/workflows/indexnow.yml i det repo, der er udgivet (alle fire bruger dette script).
// Protokollen: https://www.indexnow.org/documentation. Nøglen er offentlig og ligger som <nøgle>.txt i sitets rod.
//
//   node indexnow.mjs --rod=/konventionstraener/ --fra=<sha> [--app] [--alle] [--tør]
//
// Køres i det udgivne repos mappe. --app: en bygget app, hvor kun forsiden står i sitemappet. --alle: hele sitemappet.
// --tør skriver adresserne uden at sende dem. Ved første kørsel, hvor nøglefilen er ny, sendes hele sitemappet.
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const SITE = 'https://www.kontraktbridge.dk';
const VÆRT = new URL(SITE).host;
const arg = (n) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3);
const har = (n) => process.argv.includes(`--${n}`);
const rod = arg('rod') || '/';
const sov = (ms) => new Promise((r) => setTimeout(r, ms));

const forside = fileURLToPath(new URL('..', import.meta.url));
const nøglefil = readdirSync(forside).find((f) => /^[0-9a-f]{32}\.txt$/.test(f));
if (!nøglefil) throw new Error('Nøglefilen mangler i Forsidens rod');
const nøgle = nøglefil.slice(0, -4);

const git = (...a) => execFileSync('git', ['-c', 'core.quotePath=false', ...a], { encoding: 'utf8' });
function ændrede() {
  let fra = arg('fra');
  try { git('cat-file', '-e', `${fra}^{commit}`); } catch { fra = 'HEAD~1'; }
  return git('diff', '--name-status', '--no-renames', fra, 'HEAD').split('\n').filter(Boolean)
    .map((l) => { const [status, fil] = l.split('\t'); return { status, fil }; });
}

async function hent(url) {
  const r = await fetch(url, { headers: { 'Cache-Control': 'no-cache' }, redirect: 'manual' });
  return { status: r.status, tekst: await r.text() };
}
async function sitemap(url) {
  const { status, tekst } = await hent(url);
  if (status !== 200) throw new Error(`${url} svarede ${status}`);
  const loc = [...tekst.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/g)].map((m) => m[1]);
  return tekst.includes('<sitemapindex') ? (await Promise.all(loc.map(sitemap))).flat() : loc;
}
// Venter, til GitHub Pages viser det nye; efter 10 minutter sendes adresserne alligevel
async function vent(hvad, færdig) {
  for (let i = 0; i < 30; i++) {
    if (await færdig().catch(() => false)) return;
    await sov(20000);
  }
  console.log(`Sitet viser endnu ikke ${hvad}; sender alligevel`);
}

const UDVIKLER = /^([._]|(docs|tools|tests|api)\/)|\.md$|\.test\.[a-z]+$/;
const adresse = (fil) => SITE + rod + fil.replace(/(^|\/)index\.html$/, '$1').split('/').map(encodeURIComponent).join('/');

const filer = har('alle') ? [] : ændrede();
const alle = har('alle') || filer.some((f) => f.status === 'A' && f.fil === nøglefil);
let urler = [];
if (alle) {
  if (!har('tør')) await vent('nøglefilen', async () => (await hent(`${SITE}/${nøglefil}`)).status === 200);
  urler = await sitemap(`${SITE}/sitemap.xml`);
} else if (har('app')) {
  if (filer.some((f) => !UDVIKLER.test(f.fil))) urler = [SITE + rod];
} else {
  const sider = filer.filter((f) => f.fil.endsWith('.html') && !UDVIKLER.test(f.fil) && f.fil !== '404.html');
  if (sider.length) {
    const første = sider.find((f) => f.status !== 'D') || sider[0];
    if (!har('tør')) await vent(første.fil, async () => {
      const r = await hent(adresse(første.fil));
      return første.status === 'D' ? r.status === 404 : existsSync(første.fil) && r.tekst === readFileSync(første.fil, 'utf8');
    });
    const kendte = new Set(await sitemap(`${SITE}/sitemap.xml`));
    for (const { status, fil } of sider) {
      const url = adresse(fil);
      // En ny side står måske ikke i sitemappet endnu, fordi det bygges i Forside
      if (status === 'D' || kendte.has(url) || (status === 'A' && (await hent(url)).status === 200)) urler.push(url);
    }
  }
}

urler = [...new Set(urler)];
console.log(`${urler.length} adresser til IndexNow`);
urler.forEach((u) => console.log(`  ${u}`));
if (urler.length && !har('tør')) {
  for (let i = 0; i < urler.length; i += 10000) {
    const r = await fetch('https://api.indexnow.org/indexnow', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ host: VÆRT, key: nøgle, keyLocation: `${SITE}/${nøglefil}`, urlList: urler.slice(i, i + 10000) }),
    });
    console.log(`IndexNow svarede ${r.status}`);
    if (r.status !== 200 && r.status !== 202) { console.log(await r.text()); process.exitCode = 1; }
  }
}
