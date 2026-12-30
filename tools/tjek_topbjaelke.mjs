// Accepttest for den fælles topbjælke (../SPEC-navigation-og-layout.md, del 2; 2a skriver den for forsidens fire sider,
// 2b–2d lægger deres sider i deres egen tools/topbjaelke-sider.json). Siderne står i en liste med sidens sti, sektionen,
// om siden findes på engelsk, og den aktive gruppe og det aktive punkt (forsidens i tools/topbjaelke-sider.json). De
// vises fra en lille webserver i arbejdsmappen eller fra --url og åbnes i Chrome eller Edge uden vindue. Kopierne i de
// andre repoer sammenlignes byte for byte med kilden; findes en kopi eller en liste ikke endnu, meldes den som "ikke
// lavet endnu" uden at fejle.
//
//   node tools/tjek_topbjaelke.mjs                    tjekker punkt 1–7, 9 og 10 for forsidens sider (punkt 10 kører
//                                                     de andre tjek)
//   node tools/tjek_topbjaelke.mjs --hurtig           springer punkt 10 over
//   node tools/tjek_topbjaelke.mjs --sider=fil --url=adresse
//                                                     siderne i fil (fx et andet repos tools/topbjaelke-sider.json, stien
//                                                     regnet fra mappen, scriptet køres i) fra adresse (fx repoets egen
//                                                     server); punkt 6 og 9 kræver forsiden på listen, og punkt 10 køres
//                                                     kun for forsidens liste
//   node tools/tjek_topbjaelke.mjs --live             siderne fra www.kontraktbridge.dk (uden kopierne og punkt 10): alle
//                                                     repoers lister, hver under sin rod; sider med "live": false springes
//                                                     over, og antallet skrives
//   node tools/tjek_topbjaelke.mjs --billeder=mappe   gemmer bjælken, et åbent panel, burgermenuen og de to nye kort
//                                                     ved 1280, 390 og 320 px
//   node tools/tjek_topbjaelke.mjs --skriv            lægger tools/topbjaelke.json ind i assets/topbjaelke.js og stopper
//
// Kræver Node 22+, Python og Chrome eller Edge. Stien til browseren kan gives i CHROME.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROD = fileURLToPath(new URL('..', import.meta.url));
const ARG = process.argv.slice(2);
const valg = (navn) => ARG.find((a) => a.startsWith(`--${navn}=`))?.slice(navn.length + 3);
const LIVE = ARG.includes('--live');
const HURTIG = ARG.includes('--hurtig') || LIVE;
const BILLEDER = valg('billeder');
const SIDER_FIL = valg('sider');
const URL_VALG = valg('url')?.replace(/\/*$/, '/');
const SITE = 'https://www.kontraktbridge.dk/';
const KILDE = join(ROD, 'tools', 'topbjaelke.json');
const SCRIPT = join(ROD, 'assets', 'topbjaelke.js');
const DATA = JSON.parse(readFileSync(KILDE, 'utf8'));
// Dataene i scriptet står mellem de to markører (assets/topbjaelke.js har ingen anden kopi af listerne).
const START = '/* topbjaelke.json START */';
const SLUT = '/* topbjaelke.json SLUT */';

if (ARG.includes('--skriv')) {
  const js = readFileSync(SCRIPT, 'utf8');
  const a = js.indexOf(START);
  const b = js.indexOf(SLUT);
  if (a < 0 || b < a) { console.error(`Markørerne ${START} og ${SLUT} mangler i assets/topbjaelke.js.`); process.exit(1); }
  writeFileSync(SCRIPT, js.slice(0, a + START.length) + JSON.stringify(DATA) + js.slice(b));
  console.log('tools/topbjaelke.json står nu i assets/topbjaelke.js.');
  process.exit(0);
}

const CHROME = [
  process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean).find((p) => existsSync(p));
if (!CHROME) {
  console.error('Fandt hverken Chrome eller Edge; sæt CHROME til stien.');
  process.exit(2);
}

const stop = (tekst) => { console.error(tekst); process.exit(2); };
/** Sidelisterne (specens "Kontrollen"): forsidens egen eller den fra --sider, og med --live også de andre repoers. */
const EGEN_LISTE = join(ROD, 'tools', 'topbjaelke-sider.json');
const ens = (a, b) => (process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b);
const EGEN = !SIDER_FIL || ens(resolve(SIDER_FIL), EGEN_LISTE);
const LISTER = SIDER_FIL ? [[resolve(SIDER_FIL), SIDER_FIL]] : [[EGEN_LISTE, 'tools/topbjaelke-sider.json']];
if (LIVE && !SIDER_FIL) {
  for (const repo of ['Konventionstræner', 'Fordelingstræneren', 'Postmortem']) {
    const vis = `../${repo}/tools/topbjaelke-sider.json`;
    if (existsSync(join(ROD, vis))) LISTER.push([join(ROD, vis), vis]);
    else console.log(`---- ${vis}: ikke lavet endnu`);
  }
}
if (!EGEN && !LIVE && !URL_VALG) stop(`--sider=${SIDER_FIL} kræver --url (repoets egen server) eller --live; scriptets egen webserver viser kun Forside.`);
const PUNKTER = new Set([...DATA.traenere, DATA.oversigt, ...DATA.opslag, DATA.omMig].map((p) => p.id));
/** En liste: { rod, sider: [{ sti, sektion, engelsk, gruppe, punkt, under, live }] }. rod er listens sted på
 *  www.kontraktbridge.dk, under (valgfrit) siger, at siden er en underskærm, hvor sektionen er forælderen i brødkrummen (et link
 *  til sektionens forside, eller foraelder { da, en, href }, når den nærmeste forælder er en anden skærm) og side { da, en }
 *  det sidste led, og live: false (valgfrit), at siden kun kan vises lokalt (fx med testdata), så --live springer den over. */
const læsListe = ([fil, vis]) => {
  let l;
  try { l = JSON.parse(readFileSync(fil, 'utf8')); } catch (e) { stop(`${vis} kan ikke læses: ${e.message}`); }
  if (typeof l.rod !== 'string' || !l.rod.startsWith('/') || !l.rod.endsWith('/')) stop(`${vis}: rod skal begynde og slutte med /`);
  if (!Array.isArray(l.sider) || !l.sider.length) stop(`${vis}: listen sider mangler eller er tom`);
  return l.sider.map((s, i) => {
    const hvor = `${vis}, side ${i + 1}`;
    if (typeof s.sti !== 'string' || s.sti.startsWith('/')) stop(`${hvor}: sti skal være en tekst uden / først`);
    if (!DATA.sektioner[s.sektion]) stop(`${hvor}: sektionen "${s.sektion}" står ikke under sektioner i tools/topbjaelke.json`);
    if (typeof s.engelsk !== 'boolean') stop(`${hvor}: engelsk skal være true eller false`);
    if (s.under !== undefined && typeof s.under !== 'boolean') stop(`${hvor}: under skal være true eller false, når feltet står der`);
    if (s.under && !(s.side && typeof s.side.da === 'string' && (!s.engelsk || typeof s.side.en === 'string'))) stop(`${hvor}: en underskærm skal have side: { da, en } (en kun, hvis siden findes på engelsk)`);
    if (s.foraelder !== undefined && !(s.under && typeof s.foraelder.da === 'string' && typeof s.foraelder.href === 'string')) stop(`${hvor}: foraelder skal være { da, href } og kun stå på en underskærm`);
    if (s.live !== undefined && typeof s.live !== 'boolean') stop(`${hvor}: live skal være true eller false, når feltet står der`);
    if (s.gruppe !== null && !DATA.grupper[s.gruppe]) stop(`${hvor}: gruppen "${s.gruppe}" står ikke under grupper i tools/topbjaelke.json (null for ingen)`);
    if (s.punkt !== null && !PUNKTER.has(s.punkt)) stop(`${hvor}: punktet "${s.punkt}" står ikke i tools/topbjaelke.json (null for intet)`);
    return { ...s, rod: l.rod, navn: l.rod.slice(1) + s.sti || 'forsiden', sprog: s.engelsk ? ['da', 'en'] : ['da'] };
  });
};
const ALLE_SIDER = LISTER.flatMap(læsListe);
const SIDER = LIVE ? ALLE_SIDER.filter((s) => s.live !== false) : ALLE_SIDER;
if (LIVE) console.log(`---- ${ALLE_SIDER.length - SIDER.length} sider med "live": false er sprunget over`);
if (!SIDER.length) stop('Der er ingen sider at tjekke.');
const FORSIDE = SIDER.find((s) => s.sektion === 'forside');
/** Siden til fokusringen og skærmbillederne af panelerne og burgeren: ordbogen, ellers den første side efter forsiden. */
const UNDERSIDE = SIDER.find((s) => s.sektion === 'ordbog') ?? SIDER.find((s) => s !== FORSIDE) ?? SIDER[0];
const BREDDER = [1280, 999, 390, 320];
/** Kopierne i de andre repoer (2b–2d). */
const KOPIER = [
  ['tools/topbjaelke.json', '../Konventionstræner/data/topbjaelke.json'],
  ['tools/topbjaelke.json', '../Fordelingstræneren/src/ui/topbjaelke.json'],
  ['tools/topbjaelke.json', '../Postmortem/src/topbjaelke.json'],
  ['assets/topbjaelke.css', '../Konventionstræner/assets/topbjaelke.css'],
  ['assets/topbjaelke.js', '../Konventionstræner/assets/topbjaelke.js'],
  ['assets/topbjaelke.css', '../Fordelingstræneren/src/ui/topbjaelke.css'],
  ['assets/topbjaelke.css', '../Postmortem/src/topbjaelke.css'],
];
const MARKERET = 'rgba(255, 255, 255, 0.12)';
const SORT = 'rgb(26, 26, 26)';
const ORANGE = 'rgb(255, 159, 74)';

const vent = (ms) => new Promise((r) => setTimeout(r, ms));
let fejl = 0;
let antal = 0;
const tjek = (ok, navn, detalje = '') => {
  antal++;
  if (!ok) fejl++;
  console.log(`${ok ? 'ok  ' : 'FEJL'} ${navn}${!ok && detalje ? ` – ${detalje}` : ''}`);
};
const info = (tekst) => console.log(`---- ${tekst}`);
const t = (o, lang) => (o ? o[lang] : null);

// Punkt 5: kopierne og dataene i scriptet. Det kræver ingen browser.
info('Punkt 5: kilden og kopierne');
if (!LIVE) {
  const js = existsSync(SCRIPT) ? readFileSync(SCRIPT, 'utf8') : '';
  const a = js.indexOf(START);
  const b = js.indexOf(SLUT);
  let indlejret = null;
  try { indlejret = a >= 0 && b > a ? JSON.parse(js.slice(a + START.length, b)) : null; } catch {}
  tjek(JSON.stringify(indlejret) === JSON.stringify(DATA), 'assets/topbjaelke.js har tools/topbjaelke.json indlejret (node tools/tjek_topbjaelke.mjs --skriv)');
  tjek(existsSync(join(ROD, 'assets', 'topbjaelke.css')), 'assets/topbjaelke.css findes');
  for (const [kilde, kopi] of KOPIER) {
    const fil = join(ROD, kopi);
    if (!existsSync(fil)) { console.log(`---- ${kopi}: ikke lavet endnu`); continue; }
    const k = join(ROD, kilde);
    tjek(existsSync(k) && readFileSync(k).equals(readFileSync(fil)), `${kopi} er byte for byte som ${kilde}`);
  }
}

const TYPER = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2', '.json': 'application/json' };
async function webserver() {
  const s = createServer((req, res) => {
    let sti = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '');
    if (sti === '' || sti.endsWith('/')) sti += 'index.html';
    const fil = normalize(join(ROD, sti));
    if (sti.split('/').includes('..') || !fil.startsWith(normalize(ROD)) || !existsSync(fil) || !statSync(fil).isFile()) { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'Content-Type': TYPER[extname(sti)] || 'application/octet-stream' }).end(readFileSync(fil));
  });
  await new Promise((r) => s.listen(0, '127.0.0.1', r));
  return { s, url: `http://127.0.0.1:${s.address().port}/` };
}
const server = LIVE || URL_VALG ? { s: { close() {} }, url: URL_VALG ?? SITE } : await webserver();
const URL0 = server.url;
/** Sidens adresse: under --url eller scriptets webserver, og med --live under listens rod. ?lang= står før #. */
const adresse = (side, query = '') => {
  const i = side.sti.indexOf('#');
  const vej = i < 0 ? side.sti : side.sti.slice(0, i);
  const hash = i < 0 ? '' : side.sti.slice(i);
  return URL0 + (LIVE ? side.rod.slice(1) : '') + vej + (query && vej.includes('?') ? `&${query.slice(1)}` : query) + hash;
};

const profil = mkdtempSync(join(tmpdir(), 'topbjaelke-'));
const port = 9300 + Math.floor(Math.random() * 500);
const proc = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profil}`, '--no-first-run', '--hide-scrollbars', '--force-color-profile=srgb', '--lang=da-DK', 'about:blank'], { stdio: 'ignore' });
let targets;
for (let i = 0; i < 100 && !targets; i++) {
  try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); } catch { await vent(200); }
}
const ws = new WebSocket(targets.find((x) => x.type === 'page').webSocketDebuggerUrl);
await new Promise((ok, nej) => { ws.onopen = ok; ws.onerror = nej; });
let id = 0;
const venter = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && venter.has(d.id)) { venter.get(d.id)(d); venter.delete(d.id); } };
const send = (method, params = {}) => new Promise((ok) => { const n = ++id; venter.set(n, ok); ws.send(JSON.stringify({ id: n, method, params })); });
const kør = async (expression) => {
  const d = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (d.result?.exceptionDetails) throw new Error(`${expression.slice(0, 80)}: ${d.result.exceptionDetails.exception?.description}`);
  return d.result?.result?.value;
};
await send('Page.enable');
await send('Emulation.setFocusEmulationEnabled', { enabled: true });
await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });

let bredde = 1280;
const størrelse = async (b, h = 900) => {
  bredde = b;
  await send('Emulation.setDeviceMetricsOverride', { width: b, height: h, deviceScaleFactor: 1, mobile: b < 600 });
};
const åbn = async (side, b, query = '', h = 900) => {
  await størrelse(b, h);
  const url = adresse(side, query);
  // En adresse med # åbnes fra en tom side; ellers skifter browseren kun # og henter ikke siden igen.
  if (url.includes('#')) await send('Page.navigate', { url: 'about:blank' });
  await send('Page.navigate', { url });
  for (let i = 0; i < 50; i++) {
    await vent(100);
    if (await kør(`document.readyState === 'complete'`)) break;
  }
  await kør('document.fonts.ready.then(() => true)');
  await vent(150);
};
const tast = async (key, code = key, kode = 0, tekst) => {
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key, code, windowsVirtualKeyCode: kode, nativeVirtualKeyCode: kode, ...(tekst ? { text: tekst } : {}) });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: kode, nativeVirtualKeyCode: kode });
  await vent(120);
};
const mus = async (type, x, y) => send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', clickCount: 1 });
const klikPå = async (x, y) => { await mus('mouseMoved', x, y); await mus('mousePressed', x, y); await mus('mouseReleased', x, y); await vent(150); };
const midt = (sel) => kør(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
const gem = async (fil, helSide = false) => {
  if (!BILLEDER) return;
  mkdirSync(BILLEDER, { recursive: true });
  await vent(200);
  const h = helSide ? await kør('Math.max(document.documentElement.scrollHeight, innerHeight)') : null;
  const r = await send('Page.captureScreenshot', helSide ? { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width: bredde, height: h, scale: 1 } } : { format: 'png' });
  writeFileSync(join(BILLEDER, fil), Buffer.from(r.result.data, 'base64'));
};

/** Bjælken, som den står på siden: synlige elementer, tekster og mål. */
const BJÆLKEN = `(() => {
  const synlig = (e) => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
  const tekst = (e) => (e ? e.textContent.replace(/\\s+/g, ' ').trim() : null);
  const rect = (e) => { const r = e.getBoundingClientRect(); return { top: Math.round(r.top), left: Math.round(r.left), right: Math.round(r.right), bottom: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) }; };
  const rod = document.getElementById('topbjaelke');
  if (!rod) return null;
  const nav = rod.querySelector('nav');
  const brand = rod.querySelector('a.tb-brand');
  const navn = brand && brand.querySelector('.tb-navn');
  const logo = brand && brand.querySelector('.tb-logo');
  const krumme = rod.querySelector('nav[aria-label] > ol.tb-krumme');
  const led = krumme ? [...krumme.children].map((li) => { const e = li.querySelector('.tb-sektion'); return { tag: li.tagName.toLowerCase(), brand: !!li.querySelector('a.tb-brand'), tekst: e ? tekst(e) : null, elTag: e && e.tagName.toLowerCase(), href: e && e.getAttribute('href'), current: e && e.getAttribute('aria-current'), synlig: e ? synlig(e) : null, bredde: e ? Math.round(li.getBoundingClientRect().width) : null, afkortet: e ? e.scrollWidth > e.clientWidth : null, skille: li.querySelector('.tb-skille') ? synlig(li.querySelector('.tb-skille')) : null }; }) : null;
  const krummeBredde = krumme ? Math.round(krumme.getBoundingClientRect().width) : 0;
  const krummeNav = krumme && krumme.parentElement;
  const grupper = [...rod.querySelectorAll('button[aria-controls^="tb-panel-"]')];
  const om = rod.querySelector('a.tb-om');
  const lang = document.getElementById('langBtn');
  const burger = rod.querySelector('button.tb-burger');
  const klikbare = [...rod.querySelectorAll('a, button')].filter(synlig);
  const navnStil = navn ? getComputedStyle(navn) : null;
  return {
    højde: Math.round(rod.getBoundingClientRect().height),
    bredde: Math.round(rod.getBoundingClientRect().width),
    baggrund: getComputedStyle(rod).backgroundColor,
    navLabel: nav && nav.getAttribute('aria-label'),
    brand: brand && { href: brand.getAttribute('href'), label: brand.getAttribute('aria-label'), navnSynligt: synlig(navn) && navn.getBoundingClientRect().width > 2, navn: tekst(navn), font: navnStil && navnStil.fontFamily.split(',')[0].replace(/"/g, '').trim(), vægt: navnStil && navnStil.fontWeight, logo: logo && [tekst(logo), Math.round(logo.getBoundingClientRect().width), logo.getAttribute('aria-hidden')] },
    krumme: { label: krummeNav && krummeNav.getAttribute('aria-label'), nav: krummeNav && krummeNav.tagName.toLowerCase(), led, bredde: krummeBredde },
    tilbageRække: !![...document.querySelectorAll('.tilbage, .topbar-tilbage')].filter(synlig).length,
    grupper: grupper.map((g) => ({ navn: tekst(g).replace(/\\s*▾$/, ''), synlig: synlig(g), udvidet: g.getAttribute('aria-expanded'), current: g.getAttribute('aria-current'), baggrund: getComputedStyle(g).backgroundColor, panel: g.getAttribute('aria-controls') })),
    om: om && { tekst: tekst(om), href: om.getAttribute('href'), synlig: synlig(om), current: om.getAttribute('aria-current'), baggrund: getComputedStyle(om).backgroundColor },
    lang: lang && { tekst: tekst(lang), synlig: synlig(lang), iBjælken: rod.contains(lang), flag: !!lang.querySelector('svg.tb-flag') },
    burger: burger && { synlig: synlig(burger), udvidet: burger.getAttribute('aria-expanded'), label: burger.getAttribute('aria-label'), mål: synlig(burger) ? rect(burger) : null },
    små: klikbare.filter((e) => { const r = e.getBoundingClientRect(); return r.height < 44 || r.width < 44; }).map((e) => tekst(e) || e.getAttribute('aria-label')),
    ud: document.documentElement.scrollWidth - document.documentElement.clientWidth,
  };
})()`;
/** Et panels punkter (navn | undertitel og adresse) og markeringen. */
const PANEL = (navn) => `(() => {
  const synlig = (e) => !!e && e.getClientRects().length > 0;
  const tekst = (e) => (e ? e.textContent.replace(/\\s+/g, ' ').trim() : null);
  const p = document.getElementById('tb-panel-${navn}');
  if (!p) return null;
  const links = [...p.querySelectorAll('a')];
  return {
    synlig: synlig(p),
    punkter: links.map((a) => [[...a.children].length ? [...a.children].map(tekst).join(' | ') : tekst(a), a.getAttribute('href')]),
    current: links.filter((a) => a.getAttribute('aria-current') === 'page').map((a) => a.getAttribute('href')),
    markeret: links.filter((a) => getComputedStyle(a).backgroundColor === '${MARKERET}').map((a) => a.getAttribute('href')),
    små: synlig(p) ? links.filter((a) => { const r = a.getBoundingClientRect(); return r.height < 44; }).map(tekst) : [],
  };
})()`;
const MENUEN = `(() => {
  const synlig = (e) => !!e && e.getClientRects().length > 0;
  const tekst = (e) => (e ? e.textContent.replace(/\\s+/g, ' ').trim() : null);
  const rect = (e) => { const r = e.getBoundingClientRect(); return { top: Math.round(r.top), left: Math.round(r.left), right: Math.round(r.right), bottom: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height), midt: Math.round(r.top + r.height / 2) }; };
  const m = document.getElementById('tb-menu');
  if (!m) return null;
  const burger = document.querySelector('#topbjaelke button.tb-burger');
  const top = m.querySelector('.tb-menu-top');
  const luk = document.getElementById('tb-luk');
  const lang = document.getElementById('langBtnMenu');
  const brand = top && top.querySelector('a.tb-brand');
  const navn = brand && brand.querySelector('.tb-navn');
  const grupper = [...m.querySelectorAll('nav')];
  const a = document.activeElement;
  const knapperITop = top ? [...top.querySelectorAll('a, button')].filter(synlig) : [];
  return {
    åben: synlig(m),
    rolle: m.getAttribute('role'), modal: m.getAttribute('aria-modal'),
    udvidet: burger && burger.getAttribute('aria-expanded'),
    fokus: a === burger ? 'burger' : a && (a.id || a.getAttribute('aria-label') || tekst(a)),
    titler: grupper.map((g) => tekst(g.querySelector('.tb-menu-titel'))),
    punkter: grupper.map((g) => [...g.querySelectorAll('a')].map((x) => [[...x.children].length ? [...x.children].map(tekst).join(' | ') : tekst(x), x.getAttribute('href')])),
    current: [...m.querySelectorAll('a[aria-current="page"]')].map((x) => x.getAttribute('href')),
    markeret: [...m.querySelectorAll('nav a')].filter((x) => getComputedStyle(x).backgroundColor === '${MARKERET}').map((x) => x.getAttribute('href')),
    bund: [...m.querySelectorAll('.tb-menu-bund a, .tb-menu-bund button')].map((x) => [tekst(x), x.getAttribute('href'), x.getAttribute('aria-current')]),
    top: knapperITop.map((x) => (x === luk ? 'luk' : x === lang ? 'sprog' : x === brand ? 'logo' : tekst(x))),
    lang: lang && synlig(lang) ? { tekst: tekst(lang), mål: rect(lang), flag: !!lang.querySelector('svg.tb-flag') } : null,
    luk: luk && synlig(luk) ? rect(luk) : null,
    navnSynligt: !!navn && synlig(navn) && navn.getBoundingClientRect().width > 2,
    små: synlig(m) ? [...m.querySelectorAll('a, button')].filter(synlig).filter((x) => { const r = x.getBoundingClientRect(); return r.height < 44 || r.width < 44; }).map((x) => tekst(x) || x.getAttribute('aria-label')) : [],
    mørk: !!document.querySelector('.tb-bag') && synlig(document.querySelector('.tb-bag')),
    ud: document.documentElement.scrollWidth - document.documentElement.clientWidth,
  };
})()`;
/** Sidefodens to lister: titel og links (tekst og adresse). */
const SIDEFODEN = `(() => {
  const tekst = (e) => (e ? e.textContent.replace(/\\s+/g, ' ').trim() : null);
  const f = document.querySelector('#sidefod') || document.querySelector('footer'); // en side kan have sin egen footer før sitets
  if (!f) return null;
  return [...f.querySelectorAll('nav')].map((n) => ({ titel: tekst(n.querySelector('h2, h3, .footer-title, .foot-title')), links: [...n.querySelectorAll('a')].map((a) => [tekst(a), a.getAttribute('href')]) }));
})()`;

const gruppeKnap = (navn) => `#topbjaelke button[aria-controls="tb-panel-${navn}"]`;
const fokusId = () => kør(`(() => { const a = document.activeElement; return a ? (a.getAttribute('aria-controls') || a.id || a.className || a.tagName) : null; })()`);

/** Forventningerne fra tools/topbjaelke.json. */
const forventet = (lang) => ({
  grupper: [t(DATA.grupper.traenere, lang), t(DATA.grupper.opslag, lang)],
  traenere: [...DATA.traenere.map((p) => [t(p.navn, lang), p.href]), [t(DATA.oversigt.navn, lang), DATA.oversigt.href]],
  omraader: DATA.omraader.map((o) => t(o.navn, lang)),
  opslag: DATA.opslag.map((p) => [t(p.navn, lang), p.href]),
  om: [t(DATA.omMig.navn, lang), DATA.omMig.href],
  sprog: t(DATA.tekster.sprog, lang),
  fod: [
    ...DATA.omraader.map((o) => ({ titel: t(o.navn, lang), links: DATA.traenere.filter((p) => p.omraade === o.id).map((p) => [t(p.navn, lang), p.href]) })),
    { titel: t(DATA.grupper.opslag.fod, lang), links: DATA.opslag.map((p) => [t(p.navn, lang), p.href]) },
  ],
});
/** Den aktive gruppe og det aktive punkt (adressen) på en side, som sidelisten giver dem. */
const aktiv = (side) => {
  const alle = [...DATA.traenere, DATA.oversigt, ...DATA.opslag, DATA.omMig];
  return { gruppe: side.gruppe, href: side.punkt ? alle.find((p) => p.id === side.punkt).href : null };
};

/** Brødkrummens led efter logoet: forælderen (med href) og den aktuelle side. På en underskærm er forælderen sektionen
 *  og den aktuelle side sidens navn; ellers er den aktuelle side sektionen, og forælderen står i sektionens foraelder. */
const krummeForventet = (side, lang) => {
  const sek = DATA.sektioner[side.sektion];
  if (!sek.navn) return [];
  if (side.under) {
    const f = side.foraelder ? { navn: lang === 'en' && side.foraelder.en ? side.foraelder.en : side.foraelder.da, href: side.foraelder.href } : { navn: t(sek.navn, lang), href: sek.href };
    return [f, { navn: lang === 'en' && side.side.en ? side.side.en : side.side.da }];
  }
  const f = sek.foraelder && DATA.sektioner[sek.foraelder];
  return [...(f ? [{ navn: t(f.navn, lang), href: f.href }] : []), { navn: t(sek.navn, lang) }];
};

try {
  // Punkt 1: bjælken på alle sider ved alle bredder og på begge sprog.
  info('Punkt 1: bjælken');
  const højder = {};
  for (const side of SIDER) {
    for (const b of BREDDER) {
      for (const lang of side.sprog) {
        await åbn(side, b, `?lang=${lang}`);
        const f = forventet(lang);
        const s = await kør(BJÆLKEN);
        const hvor = `${side.navn} ved ${b} px på ${lang === 'da' ? 'dansk' : 'engelsk'}`;
        if (!s) { tjek(false, `${hvor}: bjælken står på siden (#topbjaelke)`); continue; }
        const sek = DATA.sektioner[side.sektion];
        tjek(s.navLabel === t(DATA.tekster.hovedmenu, lang), `${hvor}: menuen hedder ${t(DATA.tekster.hovedmenu, lang)}`, s.navLabel);
        tjek(s.brand && s.brand.href === '/' && s.brand.logo?.[0] === '7NT' && s.brand.logo?.[2] === 'true' && s.brand.navn === 'Kontraktbridge', `${hvor}: logoet og Kontraktbridge er ét link til forsiden`, JSON.stringify(s.brand));
        tjek(s.brand && s.brand.font === 'Manrope' && s.brand.vægt === '800', `${hvor}: Kontraktbridge står i Manrope 800`, JSON.stringify(s.brand && [s.brand.font, s.brand.vægt]));
        // Under 600 px giver ordet Kontraktbridge plads til sektionens navn. Forsiden har kun logo og navn (specens tabel) og
        // beholder ordet ved alle bredder.
        if (b < 600 && side.sektion !== 'forside') tjek(s.brand && !s.brand.navnSynligt && s.brand.label === '7NT Kontraktbridge', `${hvor}: ordet Kontraktbridge er skjult, og linket hedder 7NT Kontraktbridge`, JSON.stringify(s.brand));
        else tjek(s.brand && s.brand.navnSynligt, `${hvor}: ordet Kontraktbridge står i bjælken`, JSON.stringify(s.brand));
        if (side.sektion !== 'forside') {
          tjek(s.brand && s.brand.logo?.[1] === (b < 600 ? 30 : 36), `${hvor}: logoet er ${b < 600 ? 30 : 36} px`, JSON.stringify(s.brand?.logo));
          tjek(s.baggrund === SORT && s.bredde === b, `${hvor}: sort bjælke i fuld bredde`, JSON.stringify([s.baggrund, s.bredde]));
          (højder[`${b} ${lang}`] ??= new Set()).add(s.højde);
        }
        // Brødkrummen: logo og Kontraktbridge, nærmeste forælder som link og den aktuelle side (aria-current="page").
        const k = s.krumme;
        tjek(k.nav === 'nav' && k.label === t(DATA.tekster.braedkrumme, lang), `${hvor}: brødkrummen er en <nav> med navnet ${t(DATA.tekster.braedkrumme, lang)}`, JSON.stringify([k.nav, k.label]));
        const forv = krummeForventet(side, lang);
        tjek(k.led && k.led.length === 1 + forv.length && k.led.every((l) => l.tag === 'li') && k.led[0].brand, `${hvor}: brødkrummen har logoet og ${forv.length} led`, JSON.stringify(k.led?.map((l) => l.tekst)));
        forv.forEach((f, i) => {
          const l = k.led?.[i + 1];
          if (f.href && b < 600) tjek(l && !l.synlig, `${hvor}: forælderen "${f.navn}" er skjult på telefoner`, JSON.stringify(l));
          else if (f.href) tjek(l && l.synlig && l.tekst === f.navn && l.elTag === 'a' && l.href === f.href && l.current === null && l.skille === true, `${hvor}: forælderen "${f.navn}" er et link til ${f.href}`, JSON.stringify(l));
          else tjek(l && l.synlig && l.tekst === f.navn && l.elTag === 'span' && l.current === 'page' && l.skille === true, `${hvor}: den aktuelle side "${f.navn}" står som tekst med aria-current="page"`, JSON.stringify(l));
        });
        tjek(!s.tilbageRække, `${hvor}: ingen ekstra tilbage-række under bjælken`);
        if (b < 600 && forv.length === 2) {
          const nu = k.led[2] ?? {};
          tjek(nu.bredde > 0 && nu.synlig, `${hvor}: den aktuelle side er synlig`, JSON.stringify(nu));
        }
        if (b >= 1000) {
          tjek(JSON.stringify(s.grupper.filter((g) => g.synlig).map((g) => g.navn)) === JSON.stringify(f.grupper), `${hvor}: ${f.grupper.join(' ▾ og ')} ▾`, JSON.stringify(s.grupper));
          tjek(s.om && s.om.synlig && s.om.tekst === f.om[0] && s.om.href === f.om[1], `${hvor}: ${f.om[0]}`, JSON.stringify(s.om));
          if (side.engelsk) tjek(s.lang && s.lang.synlig && s.lang.iBjælken && s.lang.tekst === f.sprog && s.lang.flag, `${hvor}: sprogknappen ${f.sprog}`, JSON.stringify(s.lang));
          else tjek(!s.lang, `${hvor}: ingen sprogknap (siden findes ikke på engelsk)`, JSON.stringify(s.lang));
          tjek(!s.burger || !s.burger.synlig, `${hvor}: ingen ☰`, JSON.stringify(s.burger));
        } else {
          tjek(s.burger && s.burger.synlig && s.burger.udvidet === 'false' && s.burger.label === t(DATA.tekster.aabnMenu, lang), `${hvor}: kun ☰ til højre`, JSON.stringify(s.burger));
          tjek(!s.grupper.some((g) => g.synlig) && !(s.om && s.om.synlig) && !(s.lang && s.lang.synlig), `${hvor}: grupperne, Om mig og sprogknappen står ikke i bjælken`, JSON.stringify([s.grupper, s.om, s.lang]));
        }
        // Punkt 7 i bjælken: trykflader og vandret scroll.
        tjek(s.små.length === 0, `${hvor}: knapper og links i bjælken har mindst 44 px trykflade`, s.små.join(' | '));
        tjek(s.ud <= 0, `${hvor}: ingen vandret scroll`, `${s.ud} px`);
        if (BILLEDER && lang === 'da' && b !== 999) await gem(`bjaelke-${side.sektion}-${b}.png`);
      }
    }
  }
  const underNavne = [...new Set(SIDER.filter((s) => s.sektion !== 'forside').map((s) => t(DATA.sektioner[s.sektion].navn, 'da')))];
  const underTekst = underNavne.length > 1 ? `${underNavne.slice(0, -1).join(', ')} og ${underNavne.at(-1)}` : underNavne[0];
  for (const [hvor, set] of Object.entries(højder)) tjek(set.size === 1, `Bjælken har samme højde på ${underTekst} ved ${hvor.replace(' ', ' px på ')}`, [...set].join(', '));

  // Fokusringen er orange (#ff9f4a).
  await åbn(UNDERSIDE, 1280, '?lang=da');
  await kør(`document.body.focus(); true`);
  let ring = null;
  for (let i = 0; i < 4 && !ring; i++) {
    await tast('Tab', 'Tab', 9);
    ring = await kør(`(() => { const a = document.activeElement; if (!a || !document.getElementById('topbjaelke')?.contains(a)) return null; const s = getComputedStyle(a); return [s.outlineStyle, s.outlineColor, s.outlineWidth]; })()`);
  }
  tjek(ring && ring[0] !== 'none' && ring[1] === ORANGE, 'Fokusringen i bjælken er orange (#ff9f4a)', JSON.stringify(ring));

  // Punkt 2 og 4: panelerne og den aktive markering fra 1000 px.
  info('Punkt 2 og 4: panelerne og den aktive markering');
  for (const side of SIDER) {
    for (const lang of side.sprog) {
      await åbn(side, 1280, `?lang=${lang}`);
      const f = forventet(lang);
      const a = aktiv(side);
      const hvor = `${side.navn} på ${lang === 'da' ? 'dansk' : 'engelsk'}`;
      const s = await kør(BJÆLKEN);
      if (!s || s.grupper.length !== 2) { tjek(false, `${hvor}: bjælken har grupperne Trænere og Opslag`, JSON.stringify(s?.grupper)); continue; }
      for (const g of s.grupper) {
        const navn = g.panel.replace('tb-panel-', '');
        const erAktiv = a.gruppe === navn;
        tjek(erAktiv ? g.current === 'true' && g.baggrund === MARKERET : g.current === null && g.baggrund !== MARKERET, `${hvor}: ${g.navn} ${erAktiv ? 'er markeret med aria-current="true"' : 'er ikke markeret'}`, JSON.stringify(g));
      }
      if (side.punkt === DATA.omMig.id) tjek(s.om.current === 'page' && s.om.baggrund === MARKERET, `${hvor}: Om mig og kontakt er markeret med aria-current="page"`, JSON.stringify(s.om));
      else tjek(s.om.current === null && s.om.baggrund !== MARKERET, `${hvor}: Om mig og kontakt er ikke markeret`, JSON.stringify(s.om));

      for (const navn of ['traenere', 'opslag']) {
        const knap = gruppeKnap(navn);
        let p = await kør(PANEL(navn));
        tjek(p && !p.synlig, `${hvor}: panelet ${navn} er lukket fra start`, JSON.stringify(p));
        // Hover alene åbner ikke.
        const m = await midt(knap);
        if (m) { await mus('mouseMoved', m.x, m.y); await vent(300); }
        p = await kør(PANEL(navn));
        tjek(p && !p.synlig, `${hvor}: hover alene åbner ikke ${navn}`, JSON.stringify(p?.synlig));
        // Klik åbner, og panelet har punkterne fra kilden.
        if (m) await klikPå(m.x, m.y);
        p = await kør(PANEL(navn));
        const sb = await kør(BJÆLKEN);
        tjek(p && p.synlig && sb.grupper.find((g) => g.panel === `tb-panel-${navn}`)?.udvidet === 'true', `${hvor}: klik åbner ${navn}, og aria-expanded er true`, JSON.stringify([p?.synlig, sb.grupper]));
        tjek(p && JSON.stringify(p.punkter) === JSON.stringify(navn === 'traenere' ? f.traenere : f.opslag), `${hvor}: panelet ${navn} har punkterne fra kilden`, JSON.stringify(p?.punkter));
        if (navn === 'traenere') {
          const overskrifter = await kør(`[...document.querySelectorAll('#tb-panel-traenere .tb-omraade')].map((e) => e.textContent.trim())`);
          tjek(JSON.stringify(overskrifter) === JSON.stringify(f.omraader), `${hvor}: trænerne står under ${f.omraader.join(', ')}`, JSON.stringify(overskrifter));
        }
        tjek(p && p.små.length === 0, `${hvor}: punkterne i ${navn} har mindst 44 px trykflade`, JSON.stringify(p?.små));
        const forventetAktiv = a.gruppe === navn && a.href ? [a.href] : [];
        tjek(p && JSON.stringify(p.current) === JSON.stringify(forventetAktiv) && JSON.stringify(p.markeret) === JSON.stringify(forventetAktiv), `${hvor}: det aktive punkt i ${navn} er ${forventetAktiv[0] || 'intet'}`, JSON.stringify([p?.current, p?.markeret]));
        if (BILLEDER && lang === 'da' && side === UNDERSIDE) await gem(`panel-${navn}-1280.png`);
        // Esc lukker, og fokus går tilbage til knappen.
        await tast('Escape', 'Escape', 27);
        p = await kør(PANEL(navn));
        tjek(p && !p.synlig && (await fokusId()) === `tb-panel-${navn}`, `${hvor}: Esc lukker ${navn}, og fokus går tilbage til knappen`, JSON.stringify([p?.synlig, await fokusId()]));
        // Enter og mellemrum åbner.
        await kør(`document.querySelector(${JSON.stringify(knap)}).focus(); true`);
        await tast('Enter', 'Enter', 13, '\r');
        p = await kør(PANEL(navn));
        tjek(p && p.synlig, `${hvor}: Enter åbner ${navn}`);
        await tast('Escape', 'Escape', 27);
        await tast(' ', 'Space', 32, ' ');
        p = await kør(PANEL(navn));
        tjek(p && p.synlig, `${hvor}: mellemrum åbner ${navn}`);
        // Et klik uden for lukker: et tomt sted midt i bjælken, så klikket ikke rammer et link på siden.
        const tomt = await kør(`(() => { const r = document.querySelector('#topbjaelke nav').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
        await klikPå(tomt.x, tomt.y);
        p = await kør(PANEL(navn));
        const efter = await kør(BJÆLKEN);
        tjek(p && !p.synlig && efter.grupper.find((g) => g.panel === `tb-panel-${navn}`)?.udvidet === 'false' && (await fokusId()) === `tb-panel-${navn}`, `${hvor}: et klik uden for lukker ${navn}, og fokus går tilbage til knappen`, JSON.stringify([p?.synlig, await fokusId()]));
        // Et valg lukker (navigationen stoppes, så siden bliver stående).
        await klikPå(m.x, m.y);
        await kør(`window.__stop = (e) => e.preventDefault(); document.addEventListener('click', window.__stop); true`);
        const punkt = await midt(`#tb-panel-${navn} a`);
        if (punkt) await klikPå(punkt.x, punkt.y);
        p = await kør(PANEL(navn));
        tjek(p && !p.synlig && (await fokusId()) === `tb-panel-${navn}`, `${hvor}: et valg lukker ${navn}, og fokus går tilbage til knappen`, JSON.stringify([p?.synlig, await fokusId()]));
        await kør(`document.removeEventListener('click', window.__stop); true`);
      }
      // Kun ét panel ad gangen.
      const mt = await midt(gruppeKnap('traenere'));
      const mo = await midt(gruppeKnap('opslag'));
      await klikPå(mt.x, mt.y);
      await klikPå(mo.x, mo.y);
      const pt = await kør(PANEL('traenere'));
      const po = await kør(PANEL('opslag'));
      tjek(!!pt && !!po && !pt.synlig && po.synlig, `${hvor}: Opslag lukker Trænere (ét panel ad gangen)`, JSON.stringify([pt?.synlig, po?.synlig]));
      await tast('Escape', 'Escape', 27);
    }
  }

  // Punkt 3 og 4: burgeren under 1000 px.
  info('Punkt 3 og 4: burgeren');
  for (const side of SIDER) {
    for (const b of [999, 390, 320]) {
      for (const lang of side.sprog) {
        await åbn(side, b, `?lang=${lang}`);
        const f = forventet(lang);
        const a = aktiv(side);
        const hvor = `${side.navn} ved ${b} px på ${lang === 'da' ? 'dansk' : 'engelsk'}`;
        let m = await kør(MENUEN);
        tjek(m && !m.åben && m.udvidet === 'false', `${hvor}: menuen er lukket fra start`, JSON.stringify(m && [m.åben, m.udvidet]));
        await kør(`(() => { const k = document.querySelector('#topbjaelke button.tb-burger'); if (k) { k.focus(); k.click(); } return true; })()`);
        await vent(150);
        m = await kør(MENUEN);
        if (!m || !m.åben) { tjek(false, `${hvor}: ☰ åbner menuen`, JSON.stringify(m)); continue; }
        tjek(m.rolle === 'dialog' && m.modal === 'true' && m.udvidet === 'true' && m.mørk, `${hvor}: ☰ åbner menu-dialogen, aria-expanded er true, og resten af siden mørklægges`, JSON.stringify([m.rolle, m.modal, m.udvidet, m.mørk]));
        tjek(m.fokus === 'tb-luk', `${hvor}: fokus flytter til ✕`, m.fokus);
        tjek(JSON.stringify(m.titler) === JSON.stringify(f.grupper), `${hvor}: menuen har ${f.grupper.join(' og ')}`, JSON.stringify(m.titler));
        tjek(JSON.stringify(m.punkter) === JSON.stringify([f.traenere, f.opslag]), `${hvor}: menuen har punkterne fra kilden`, JSON.stringify(m.punkter));
        tjek(m.bund.length === 1 && m.bund[0][0] === f.om[0] && m.bund[0][1] === f.om[1], `${hvor}: kun ${f.om[0]} står nederst`, JSON.stringify(m.bund));
        // Sprogknappen står i øverste række lige til venstre for luk-knappen.
        const række = m.lang && m.luk && Math.abs(m.lang.mål.midt - m.luk.midt) <= 2 && m.lang.mål.right <= m.luk.left && m.top.at(-1) === 'luk' && m.top.at(-2) === 'sprog';
        if (side.engelsk) tjek(række && m.lang.tekst === f.sprog && m.lang.flag, `${hvor}: sprogknappen ${f.sprog} står i øverste række lige til venstre for ✕`, JSON.stringify([m.top, m.lang, m.luk]));
        if (side.engelsk) tjek(m.top[0] === 'logo' && m.top.length === 3, `${hvor}: øverste række har logoet, sprogknappen og ✕`, JSON.stringify(m.top));
        else tjek(!m.lang && JSON.stringify(m.top) === JSON.stringify(['logo', 'luk']), `${hvor}: øverste række har logoet og ✕ og ingen sprogknap`, JSON.stringify([m.top, m.lang]));
        if (b < 600) tjek(!m.navnSynligt, `${hvor}: under 600 px står kun logoet til venstre i øverste række`);
        // Punkt 4 i burgeren.
        const markeret = a.href && a.gruppe ? [a.href] : [];
        const current = a.href ? [a.href] : [];
        tjek(JSON.stringify(m.current) === JSON.stringify(current) && JSON.stringify(m.markeret) === JSON.stringify(markeret), `${hvor}: det aktive punkt i menuen er ${current[0] || 'intet'}`, JSON.stringify([m.current, m.markeret]));
        // Punkt 7 i menuen.
        tjek(m.små.length === 0, `${hvor}: knapper og links i menuen har mindst 44 px trykflade`, JSON.stringify(m.små));
        tjek(m.ud <= 0, `${hvor}: ingen vandret scroll med menuen åben`, `${m.ud} px`);
        if (BILLEDER && lang === 'da' && side === UNDERSIDE && b !== 999) await gem(`burger-${b}.png`);
        // Fokus bliver i menuen.
        for (let i = 0; i < 22; i++) await tast('Tab', 'Tab', 9);
        tjek(await kør(`!!document.getElementById('tb-menu')?.contains(document.activeElement)`), `${hvor}: Tab bliver i menuen`);
        await tast('Escape', 'Escape', 27);
        m = await kør(MENUEN);
        tjek(!!m && !m.åben && m.fokus === 'burger' && m.udvidet === 'false', `${hvor}: Esc lukker menuen, og fokus går tilbage til ☰`, JSON.stringify([m.åben, m.fokus, m.udvidet]));
        if (lang === 'da' && b === 390) {
          await kør(`(() => { const k = document.querySelector('#topbjaelke button.tb-burger'); if (k) { k.focus(); k.click(); } return true; })()`);
          await vent(150);
          await kør(`document.getElementById('tb-luk')?.click(); true`);
          await vent(150);
          m = await kør(MENUEN);
          tjek(!!m && !m.åben && m.fokus === 'burger', `${hvor}: ✕ lukker menuen, og fokus går tilbage til ☰`, JSON.stringify([m.åben, m.fokus]));
          await kør(`(() => { const k = document.querySelector('#topbjaelke button.tb-burger'); if (k) { k.focus(); k.click(); } return true; })()`);
          await vent(150);
          await kør(`document.querySelector('.tb-bag')?.click(); true`);
          await vent(150);
          m = await kør(MENUEN);
          tjek(!!m && !m.åben && m.fokus === 'burger', `${hvor}: et tryk uden for menuen lukker den`, JSON.stringify([m.åben, m.fokus]));
        }
      }
    }
  }

  // Punkt 5: menuen og sidefoden har den fælles liste på alle sider.
  info('Punkt 5: sidefoden');
  for (const side of SIDER) {
    for (const lang of side.sprog) {
      for (const b of [1280, 390]) {
        await åbn(side, b, `?lang=${lang}`);
        const fod = await kør(SIDEFODEN);
        tjek(JSON.stringify(fod) === JSON.stringify(forventet(lang).fod), `Sidefoden på ${side.navn} ved ${b} px på ${lang === 'da' ? 'dansk' : 'engelsk'}: den fælles liste uden undertitler`, JSON.stringify(fod));
      }
    }
  }

  // Punkt 6: sproget følger med på tværs af sitet (gemmes under lang).
  info('Punkt 6: sproget');
  const følgere = SIDER.filter((s) => s !== FORSIDE && s.engelsk);
  const følgerMed = async () => {
    for (const side of følgere) {
      await åbn(side, 1280);
      const s = await kør(BJÆLKEN);
      const lang = await kør('document.documentElement.lang');
      tjek(lang === 'en' && s && s.grupper[0]?.navn === 'Trainers' && s.lang?.tekst === 'Dansk', `${side.navn} følger med på engelsk`, JSON.stringify([lang, s?.grupper, s?.lang]));
    }
  };
  if (FORSIDE?.engelsk) {
    await åbn(FORSIDE, 1280);
    await kør(`localStorage.clear(); true`);
    await åbn(FORSIDE, 1280);
    const da = await kør(`({ lang: document.documentElement.lang, knap: document.getElementById('langBtn')?.textContent.trim() })`);
    tjek(da.lang === 'da' && da.knap === 'English', 'Forsiden er på dansk fra start', JSON.stringify(da));
    await kør(`document.getElementById('langBtn')?.click(); true`);
    await vent(900);
    await kør('document.fonts.ready.then(() => true)');
    const gemt = await kør(`({ lang: document.documentElement.lang, gemt: localStorage.getItem('lang') })`);
    tjek(gemt.lang === 'en' && gemt.gemt === 'en', 'English på forsiden gemmes under lang', JSON.stringify(gemt));
    await følgerMed();
    await kør(`document.getElementById('langBtn')?.click(); true`);
    await vent(900);
    await åbn(FORSIDE, 1280);
    const tilbage = await kør(`({ lang: document.documentElement.lang, gemt: localStorage.getItem('lang') })`);
    tjek(tilbage.lang === 'da' && tilbage.gemt === 'da', 'Dansk på en anden side følger med tilbage til forsiden', JSON.stringify(tilbage));
  } else if (følgere.length) {
    // Forsiden står ikke på listen (et andet repos sider fra dets egen server): English lægges under lang, som
    // forsidens sprogknap gør, og Dansk på den sidste side skal gemmes samme sted.
    await åbn(følgere[0], 1280);
    await kør(`localStorage.clear(); localStorage.setItem('lang', 'en'); true`);
    await følgerMed();
    await kør(`document.getElementById('langBtn')?.click(); true`);
    await vent(900);
    const gemt = await kør(`({ lang: document.documentElement.lang, gemt: localStorage.getItem('lang') })`);
    tjek(gemt.lang === 'da' && gemt.gemt === 'da', `Dansk på ${følgere.at(-1).navn} gemmes under lang`, JSON.stringify(gemt));
  }
  if (!SIDER.some((s) => s.sektion === 'konventionstraener' || s.sektion === 'traenere')) console.log('---- Konventionstræneren og Trænere læser lang fra 2b og 2c: ikke lavet endnu');

  // Punkt 7: ingen vandret scroll ved 320 px på hele siden.
  info('Punkt 7: 320 px');
  for (const side of SIDER) {
    for (const lang of side.sprog) {
      await åbn(side, 320, `?lang=${lang}`, 700);
      const ud = await kør('document.documentElement.scrollWidth - document.documentElement.clientWidth');
      tjek(ud <= 0, `${side.navn} ved 320 px på ${lang === 'da' ? 'dansk' : 'engelsk'}: ingen vandret scroll`, `${ud} px`);
    }
  }

  // Punkt 9: forsidens "Alle trænere" og topbåndets sætning.
  info(FORSIDE ? 'Punkt 9: forsiden' : 'Punkt 9: forsiden står ikke på listen');
  for (const lang of FORSIDE ? FORSIDE.sprog : []) {
    for (const b of [1280, 390]) {
      await åbn(FORSIDE, b, `?lang=${lang}`);
      const hvor = `Forsiden ved ${b} px på ${lang === 'da' ? 'dansk' : 'engelsk'}`;
      const k = await kør(`(() => {
        const synlige = (x) => [...document.querySelectorAll(x)].filter((e) => e.getClientRects().length);
        const tekst = (e) => e.textContent.replace(/\\s+/g, ' ').trim();
        return {
          kort: synlige('#traenere .card').map((c) => [tekst(c.querySelector('h3')), c.getAttribute('href')]),
          lead: [...document.querySelectorAll('#traenere .lead')].map(tekst),
          sætning: synlige('.hero-body > p').map(tekst),
          billeder: synlige('#traenere .card').map((c) => !!c.querySelector(innerWidth >= 1000 ? '.art' : '.art-lille')?.getClientRects().length),
          beskrivelser: ['meta[name="description"]', 'meta[property="og:description"]'].map((s) => document.querySelector(s)?.content ?? ''),
        };
      })()`);
      // Kortene er trænerne, Post Mortem og Analyse; Meldebordet og Systembygger kom med 15. december 2026 (SPEC-forside-aktiv-top.md).
      // Kampen om delkontrakten står i menuen, men har intet kort på forsiden (Franks valg 23. december 2026).
      const kort = [...DATA.traenere.filter((p) => p.id !== 'delkontrakten'), ...DATA.opslag.filter((p) => p.id === 'postmortem' || p.id === 'analyse')].map((p) => [t(p.navn, lang), p.href]);
      tjek(JSON.stringify([...k.kort].sort()) === JSON.stringify([...kort].sort()), `${hvor}: Find din træner har tretten kort: trænerne, Post Mortem og Analyse`, JSON.stringify(k.kort));
      tjek(k.billeder.length === 13 && k.billeder.every(Boolean), `${hvor}: hvert kort har et billede`, JSON.stringify(k.billeder));
      const lead = lang === 'da' ? 'Trænere, analyser og systembygger, samlet som ved bordet.' : 'Trainers, analyses and the system builder, grouped as at the table.';
      tjek(k.lead.length === 1 && k.lead[0] === lead, `${hvor}: teksten passer til tallet (trænere, analyser og systembygger)`, JSON.stringify(k.lead));
      const sæt = k.sætning.join(' ');
      if (lang === 'da') tjek(/modspil/.test(sæt) && /håndevaluering/.test(sæt) && !/håndvurdering/.test(sæt), `${hvor}: topbåndets sætning nævner modspil og håndevaluering`, sæt);
      else tjek(/defence/.test(sæt) && /hand evaluation/.test(sæt), `${hvor}: topbåndets sætning nævner defence og hand evaluation`, sæt);
      // Beskrivelserne til søgemaskiner og delte links er kun på dansk (siden har ingen engelsk udgave af dem).
      if (lang === 'da' && b === 1280) {
        for (const [navn, tekst] of [['<meta name="description">', k.beskrivelser[0]], ['og:description', k.beskrivelser[1]]]) {
          tjek(/modspil/.test(tekst) && /håndevaluering/.test(tekst) && !/håndvurdering/.test(tekst), `Forsiden: ${navn} nævner modspil og håndevaluering som topbåndets sætning`, tekst);
        }
      }
      if (BILLEDER && lang === 'da' && b === 1280) {
        // Spilplan står i anden række og Modspil i tredje; Modspils kort nederst i vinduet viser begge.
        await kør(`document.querySelector('#traenere .card[href$="#modspil"]').scrollIntoView({ block: 'end' }); scrollBy(0, 24); true`);
        await gem('nye-kort-1280.png');
      }
      if (BILLEDER && lang === 'da' && b === 390) {
        await kør(`document.querySelector('#traenere .card[href$="#spilplan"]').scrollIntoView({ block: 'center' }); true`);
        await gem('nye-kort-390.png');
      }
    }
  }
  if (BILLEDER && FORSIDE) {
    await åbn(FORSIDE, 320, '?lang=da', 700);
    await kør(`document.querySelector('#traenere .card[href$="#spilplan"]').scrollIntoView({ block: 'center' }); true`);
    await gem('nye-kort-320.png');
    for (const b of [1280, 390, 320]) {
      await åbn(FORSIDE, b, '?lang=da');
      await gem(`forside-${b}.png`);
    }
  }
} catch (e) {
  tjek(false, 'testen kørte færdig', e.stack || e.message);
} finally {
  proc.kill();
  server.s.close();
  try { rmSync(profil, { recursive: true, force: true }); } catch {}
}

// Punkt 10: repoets tjek med de nye forventninger (kun med forsidens egen liste).
if (!HURTIG && EGEN) {
  info('Punkt 10: repoets tjek');
  for (const [prg, args] of [['python', ['tools/tjek_fagord.py']], ['python', ['tools/tjek_bydeform.py']], ['node', ['tools/tjek_kun_siden.mjs']], ['node', ['tools/tjek_ny_forside.mjs']]]) {
    const r = spawnSync(prg, args, { cwd: ROD, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, env: { ...process.env, PYTHONIOENCODING: 'utf-8' } });
    const ud = `${r.stdout || ''}${r.stderr || ''}`.trim().split('\n');
    tjek(r.status === 0, `${prg} ${args.join(' ')} er grøn`, ud.filter((l) => /FEJL|Fejl|fejl|Error/.test(l)).slice(0, 6).join(' | ') || ud.slice(-3).join(' | '));
  }
}

console.log(fejl ? `\n${fejl} af ${antal} FEJL` : `\nAlt i orden (${antal} tjek)`);
process.exit(fejl ? 1 : 0);
