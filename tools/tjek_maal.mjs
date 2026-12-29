// Måltjek: åbner siderne i en rigtig browser og fejler ved vandret rulning, trykflader under 44 × 44 px og
// ♥ eller ♦, der ikke er røde (docs/DESIGN.md, "Layout og tilgængelighed"). Ens i alle fire repoer; kilden er Forside.
// Forskellene mellem repoerne står i tools/maal-sider.json, og de kendte fejl i tools/maal-loft.json.
//
//   node tools/tjek_maal.mjs                  måler alt; slutter med kode 1 ved fejl
//   --side=<del af adressen eller navnet>     måler kun de sider og tilstande
//   --bredder=320,390                         måler kun de bredder
//   --vis                                     viser også stederne på loftet
//   --skriv                                   fjerner rettede steder fra loftet (tilføjer aldrig)
//   --billeder=mappe                          skærmbillede med rød ramme om hvert nyt fund
//   --ud=fil.json                             alle fund som JSON
//   --selvtest                                kører testen på en side med kendte fejl
//
// Chrome uden vindue styres over DevTools (ingen npm-pakker, Node 22+). Stien kan gives i CHROME. De tre trænerrepoer
// bruger Forsidens fælles filer (/assets, /fonts); mappen gives i FORSIDE (standard: ../frankpedersen.github.io).
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROD = fileURLToPath(new URL('..', import.meta.url));
const arg = (n) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3);
const har = (n) => process.argv.includes(`--${n}`);
const SELVTEST = har('selvtest');
const stop = (tekst) => { console.error(`FEJL ${tekst}`); process.exit(2); };
const json = (fil, ellers) => {
  try { return JSON.parse(fs.readFileSync(fil, 'utf8')); } catch (e) { if (e.code === 'ENOENT' && ellers !== undefined) return ellers; return stop(`${fil}: ${e.message}`); }
};

// ---------------------------------------------------------------- reglerne (kører inde i siden)
function MAAL(godkendtRoed) {
  const d = document.documentElement, fund = [], steder = [];
  // Også indholdet i åbne shadow roots (konventionskortet) måles.
  const rødder = [document.body];
  for (let i = 0; i < rødder.length; i++) for (const x of rødder[i].querySelectorAll('*')) if (x.shadowRoot) rødder.push(x.shadowRoot);
  const alle = (v) => rødder.flatMap((r) => [...r.querySelectorAll(v)]);
  const vis = (e) => e.getClientRects().length > 0 && e.checkVisibility({ visibilityProperty: true, opacityProperty: true });
  const led = (e) => e.tagName.toLowerCase() + (e.classList[0] ? `.${e.classList[0]}` : '');
  // Kendetegn: nærmeste forælder med klasse eller id og elementet selv. Tal i id'er bliver til N.
  const kende = (e) => {
    const op = (x) => x.parentElement ?? x.getRootNode().host ?? null;
    let p = op(e);
    while (p && p !== document.body && !p.classList[0] && !p.id) p = op(p);
    const forælder = p && p !== document.body ? (p.classList[0] ? led(p) : `${p.tagName.toLowerCase()}#${p.id.replace(/\d+/g, 'N')}`) : 'body';
    return `${forælder} > ${led(e)}`;
  };
  const navn = (e) => (e.getAttribute('aria-label') || e.innerText || e.name || e.type || '').trim().replace(/\s+/g, ' ').slice(0, 40);
  const ny = (regel, e, tekst, maal) => { fund.push({ regel, element: kende(e), tekst, maal }); steder.push(e); };

  if (d.scrollWidth > d.clientWidth) {
    const ud = alle('*').filter((e) => vis(e) && e.getBoundingClientRect().right > d.clientWidth + 0.5);
    ny('rulning', ud.at(-1) ?? document.body, navn(ud.at(-1) ?? document.body), `${d.scrollWidth - d.clientWidth} px for bred`);
  }

  // Det felt, der faktisk kan rammes, så et usynligt større felt (::before eller ::after) tæller med.
  const ramt = (e, r) => {
    e.scrollIntoView({ block: 'center', inline: 'nearest' });
    const q = e.getBoundingClientRect(), cx = q.left + q.width / 2, cy = q.top + q.height / 2;
    const hit = (x, y) => { const t = e.getRootNode().elementFromPoint(x, y); return !!t && (t === e || e.contains(t)); };
    if (!hit(cx, cy)) return r;
    const gaa = (dx, dy) => { let n = 0; while (n < 22 && hit(cx + dx * (n + 1), cy + dy * (n + 1))) n++; return n; };
    return { width: Math.max(r.width, gaa(-1, 0) + gaa(1, 0) + 1), height: Math.max(r.height, gaa(0, -1) + gaa(0, 1) + 1) };
  };
  for (const e of alle('a[href],button,summary,select,textarea,input:not([type=hidden]),[role=button]')) {
    if (!vis(e) || e.disabled || e.closest('[aria-hidden=true],[inert]') || getComputedStyle(e).pointerEvents === 'none') continue;
    let r = e.getBoundingClientRect();
    if (r.width <= 1 || r.height <= 1 || r.right < 0) continue;
    if (/^(checkbox|radio)$/.test(e.type) && e.labels?.[0]) {
      const l = e.labels[0].getBoundingClientRect();
      r = { width: Math.max(r.width, l.width), height: Math.max(r.height, l.height) };
    }
    // Et link midt i en sætning er undtaget (WCAG 2.5.5).
    if (e.tagName === 'A' && getComputedStyle(e).display === 'inline' && [...e.parentElement.childNodes].some((n) => n !== e && n.nodeType === 3 && /\p{L}{2}/u.test(n.data))) continue;
    if (r.width >= 43 && r.height >= 43) continue;
    r = ramt(e, r);
    if (r.width < 43 || r.height < 43) ny('trykflade', e, navn(e), `${Math.round(r.width)} × ${Math.round(r.height)} px`);
  }
  scrollTo(0, 0);

  const prøve = document.createElement('i');
  prøve.style.setProperty('transition', 'none', 'important'); // ellers kan siden give den forrige farve tilbage
  document.body.append(prøve);
  const farve = (v) => { prøve.style.color = ''; prøve.style.color = v; return getComputedStyle(prøve).color; };
  // Kun de fælles kulørfarver og dem, maal-sider.json godkender, tæller som rød.
  const røde = new Set(['--suit-red', '--card-red', '--sg-suit-red'].map((v) => farve(`var(${v}, transparent)`)).filter((c) => !/, 0\)$/.test(c)));
  if (!røde.size) røde.add('rgb(198, 40, 40)');
  for (const v of godkendtRoed) røde.add(farve(v));
  prøve.remove();
  const tekster = rødder.flatMap((r) => { const w = document.createTreeWalker(r, NodeFilter.SHOW_TEXT), l = []; while (w.nextNode()) l.push(w.currentNode); return l; });
  for (const n of tekster) {
    const p = n.parentElement;
    if (!p || !/[♠♥♦♣]/.test(n.data) || p.closest('script,style,option,noscript,template,[data-maal-ren-tekst]') || !vis(p)) continue;
    const c = getComputedStyle(p).color, t = n.data.trim().replace(/\s+/g, ' ').slice(0, 40);
    if (/[♥♦]/.test(n.data) && !røde.has(c)) ny('rød kulør', p, t, c);
    if (/[♠♣]/.test(n.data) && røde.has(c)) ny('sort kulør', p, t, c);
  }
  window.__maalSteder = steder;
  return fund;
}

// ---------------------------------------------------------------- opsætning
const opsaetning = SELVTEST ? {} : json(path.join(ROD, 'tools', 'maal-sider.json'), {});
const liste = SELVTEST ? { rod: '/', sider: [] } : json(path.join(ROD, 'tools', 'topbjaelke-sider.json'));
const BASISSTI = liste.rod ?? '/';
const APP = path.join(ROD, opsaetning.mappe ?? '.');
const ER_FORSIDE = BASISSTI === '/';
const FORSIDE = ER_FORSIDE ? APP : path.resolve(process.env.FORSIDE ?? path.join(ROD, '..', 'frankpedersen.github.io'));
if (!SELVTEST) {
  if (!fs.existsSync(path.join(FORSIDE, 'assets', 'topbjaelke.js'))) stop(`Forsidens fælles filer findes ikke i ${FORSIDE}. Sæt FORSIDE til Forsidens mappe.`);
  if (!fs.existsSync(path.join(APP, 'index.html'))) stop(`${APP}/index.html findes ikke. Byg appen først (npx vite build --base=${BASISSTI}).`);
}

const SELV = `<!doctype html><html lang="da"><meta name="viewport" content="width=device-width"><style>:root{--suit-red:#c62828}body{margin:0}button,a.k{min-width:44px;min-height:44px}.r{color:var(--suit-red)}.lille{min-height:30px;height:30px}.i{position:relative;min-width:20px;min-height:20px;width:20px;height:20px;padding:0;margin:30px}.i::before{content:"";position:absolute;inset:-14px}</style>
<body><button class="god">Gem</button><button class="lille">For lav</button><button class="i" aria-label="Hjælp"></button><p>Læs <a href="#x">reglen her</a> først.</p><ul><li><a href="#y">Listelink</a></li></ul>
<p>1<span class="r">♥</span> og 1♠</p><p class="fejl">2♦ er grå</p><p class="r fejl2">♠ er rød</p><div class="bred" style="width:2000px;height:5px"></div></body></html>`;

// ---------------------------------------------------------------- server
const TYPER = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.wasm': 'application/wasm' };
const mangler = new Set();
const server = http.createServer((q, r) => {
  const u = path.posix.normalize(decodeURIComponent(q.url.split('?')[0]));
  if (u === '/selvtest') { r.writeHead(200, { 'content-type': TYPER['.html'] }); return r.end(SELV); }
  const egen = u.startsWith(BASISSTI);
  let fil = path.join(egen ? APP : FORSIDE, egen ? u.slice(BASISSTI.length) : u);
  try {
    if (fs.statSync(fil).isDirectory()) fil = path.join(fil, 'index.html');
    const data = fs.readFileSync(fil);
    r.writeHead(200, { 'content-type': TYPER[path.extname(fil)] ?? 'application/octet-stream' });
    r.end(data);
  } catch {
    // Et stilark eller script, der mangler, ville give en forkert måling uden at nogen så det.
    if (/\.(css|m?js|html)$/.test(u)) mangler.add(u);
    r.writeHead(404);
    r.end();
  }
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const BASE = `http://127.0.0.1:${server.address().port}`;

// ---------------------------------------------------------------- browser
const vent = (ms) => new Promise((r) => setTimeout(r, ms));
const CHROME = [process.env.CHROME, '/usr/bin/google-chrome', '/usr/bin/chromium', 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']
  .filter(Boolean).find((p) => fs.existsSync(p)) ?? stop('Fandt hverken Chrome eller Edge; sæt CHROME til stien.');
const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'maal-'));
const proces = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profil}`, '--no-first-run', '--hide-scrollbars', '--force-color-profile=srgb', '--lang=da-DK',
  '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows',
  // Intet hentes udefra.
  '--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1', '--disable-background-networking',
  ...(process.getuid?.() === 0 ? ['--no-sandbox'] : []), 'about:blank'], { stdio: 'ignore' });
const luk = async () => {
  server.close();
  server.closeAllConnections();
  const slut = new Promise((ok) => proces.once('exit', ok));
  proces.kill();
  await Promise.race([slut, vent(3000)]);
  try { fs.rmSync(profil, { recursive: true, force: true, maxRetries: 3 }); } catch { /* profilen ligger i tmp */ }
};

let endpoint;
for (let i = 0; i < 150 && !endpoint; i++) {
  try {
    const [port, sti] = fs.readFileSync(path.join(profil, 'DevToolsActivePort'), 'utf8').split('\n');
    if (sti) endpoint = `ws://127.0.0.1:${port}${sti}`;
  } catch { /* ikke klar endnu */ }
  if (!endpoint) await vent(100);
}
if (!endpoint) stop('Chrome startede ikke.');
const ws = new WebSocket(endpoint);
await new Promise((ok, nej) => { ws.onopen = ok; ws.onerror = nej; });
let nummer = 0;
const venter = new Map();
ws.onmessage = (m) => {
  const d = JSON.parse(m.data);
  const v = venter.get(d.id);
  if (!v) return;
  venter.delete(d.id);
  if (d.error) v.nej(new Error(`${v.metode}: ${d.error.message}`)); else v.ok(d.result);
};
const send = (metode, params = {}, sessionId) => new Promise((ok, nej) => {
  const id = ++nummer;
  const ur = setTimeout(() => { venter.delete(id); nej(new Error(`${metode}: intet svar efter 60 s`)); }, 60000);
  venter.set(id, { metode, ok: (x) => { clearTimeout(ur); ok(x); }, nej: (e) => { clearTimeout(ur); nej(e); } });
  ws.send(JSON.stringify({ id, method: metode, params, sessionId }));
});

// Post Mortems testsvar lægges i sessionStorage som efter en analyse.
function testsvar(adresse, gemtEkstra = {}) {
  const navn = adresse.match(/[?&]testsvar=([\w-]+)/)?.[1];
  if (!navn || !opsaetning.testsvar) return '';
  const data = (n) => json(path.join(ROD, opsaetning.testsvar, `${n}.json`), null);
  const eget = data(navn) ?? stop(`testsvaret ${navn} findes ikke i ${opsaetning.testsvar}`);
  const url = 'https://resultater.bridge.dk/';
  const gemt = navn.endsWith('-vaelg') ? { url, vaelg: eget } : { url, svar: eget, vaelg: data(`${navn}-vaelg`) ?? undefined };
  // En tilstand kan lægge mere i det gemte, fx { "kort": "src/test/data/kort-452.json" }.
  for (const [n, fil] of Object.entries(gemtEkstra)) gemt[n] = json(path.join(ROD, fil));
  return `sessionStorage.setItem('postmortem', ${JSON.stringify(JSON.stringify(gemt))});`;
}

// Faste svar på kald til Azure-funktionen, så intet hentes udefra: { "<del af adressen>": { "fil": …, "noegle": … } }.
function faste() {
  const svar = Object.entries(opsaetning.api ?? {}).map(([del, { fil, noegle }]) => {
    const data = json(path.join(ROD, fil));
    return [del, JSON.stringify(noegle === undefined ? data : data[noegle])];
  });
  if (!svar.length) return '';
  return `{ const faste = ${JSON.stringify(svar)}, ægte = window.fetch.bind(window);
    window.fetch = (u, o) => { const f = faste.find(([del]) => String(u.url ?? u).includes(del));
      return f ? Promise.resolve(new Response(f[1], { status: 200, headers: { 'Content-Type': 'application/json' } })) : ægte(u, o); }; }`;
}

async function maal(job) {
  const { browserContextId } = await send('Target.createBrowserContext');
  try {
    const { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId, newWindow: true });
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    const s = (metode, params) => send(metode, params, sessionId);
    const kør = async (udtryk) => {
      const d = await s('Runtime.evaluate', { expression: udtryk, awaitPromise: true, returnByValue: true });
      if (d.exceptionDetails) throw new Error(d.exceptionDetails.exception?.description ?? d.exceptionDetails.text);
      return d.result.value;
    };
    await s('Page.enable');
    await s('Network.enable');
    await s('Network.setBypassServiceWorker', { bypass: true });
    await s('Emulation.setDeviceMetricsOverride', { width: job.bredde, height: 900, deviceScaleFactor: 1, mobile: false });
    await s('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: job.tema }, { name: 'prefers-reduced-motion', value: 'reduce' }] });
    // Samme opgaver hver gang: låst tilfældighed og låst ur (dagens opgaver og sessioner vælges efter dato og klokkeslæt).
    await s('Page.addScriptToEvaluateOnNewDocument', { source: `{ let a = 1; const naeste = () => (a = (a * 16807) % 2147483647);
      Math.random = () => naeste() / 2147483647;
      crypto.getRandomValues = (l) => { for (let i = 0; i < l.length; i++) l[i] = naeste(); return l; }; }
      { const D = Date, t = D.UTC(2026, 11, 28, 11);
        globalThis.Date = class extends D { constructor(...x) { if (x.length) super(...x); else super(t); } static now() { return t; } }; }
      try { navigator.serviceWorker.register = () => new Promise(() => {}); ${testsvar(job.adresse, job.gemt)} } catch {}
      ${faste()}` });
    await s('Page.navigate', { url: BASE + job.adresse });
    const klar = async () => {
      for (let i = 0; i < 100; i++) {
        if (await kør(`document.readyState === 'complete' && location.href !== 'about:blank'`).catch(() => false)) break;
        await vent(100);
      }
      await kør('document.fonts.ready.then(() => true)');
    };
    await klar();
    // Vent, til siden har holdt sig i ro i 400 ms (scripts, der henter data, når at tegne).
    // Elementer, også i åbne shadow roots.
    const ALLE = `((v) => { const r = [document]; for (let i = 0; i < r.length; i++) for (const x of r[i].querySelectorAll('*')) if (x.shadowRoot) r.push(x.shadowRoot); return r.flatMap((y) => [...y.querySelectorAll(v)]); })`;
    const ro = () => kør(`new Promise((ok) => { let ur, loft; const slut = () => { m.disconnect(); clearTimeout(ur); clearTimeout(loft); ok(true); };
      const m = new MutationObserver(() => { clearTimeout(ur); ur = setTimeout(slut, 400); });
      const hvad = { subtree: true, childList: true, attributes: true, characterData: true };
      m.observe(document, hvad); for (const x of document.querySelectorAll('*')) if (x.shadowRoot) m.observe(x.shadowRoot, hvad); ur = setTimeout(slut, 400); loft = setTimeout(slut, 4000); })`);
    await ro();

    const findes = async (vaelger, tekst, hvad) => {
      const udtryk = `${ALLE}(${JSON.stringify(vaelger)}).find((e) => e.getClientRects().length && e.checkVisibility({ visibilityProperty: true })${tekst ? ` && e.textContent.trim().includes(${JSON.stringify(tekst)})` : ''})`;
      // Et vent må tage tid (beregninger); et klikmål skal findes med det samme.
      for (let i = 0; i < (hvad === 'vent' ? 400 : 100); i++) {
        if (await kør(`!!${udtryk}`)) return udtryk;
        await vent(100);
      }
      if (process.env.MAAL_DEBUG) console.log(await kør(`document.querySelector('main')?.innerText.slice(-500)`));
      throw new Error(`${hvad} findes ikke: ${vaelger}${tekst ? ` med teksten "${tekst}"` : ''}`);
    };
    // Et trin er en vælger (klik), { klik, tekst }, { skriv: vælger, vaerdi } (også en select) eller { vent: vælger }.
    // { klik, valgfri: true } springes over, hvis målet ikke findes.
    for (const trin of job.klik ?? []) {
      const t = typeof trin === 'string' ? { klik: trin } : trin;
      // Et valgfrit trin springes over, når målet ikke findes (fx en opgavetype uden linjevalg).
      if (t.valgfri && !(await kør(`${ALLE}(${JSON.stringify(t.klik)}).some((e) => e.getClientRects().length > 0 && e.textContent.includes(${JSON.stringify(t.tekst ?? '')}))`))) continue;
      if (t.vent) { await findes(t.vent, t.tekst, 'vent'); continue; }
      if (t.skriv) {
        const e = await findes(t.skriv, null, 'felt');
        await kør(`(() => { const e = ${e}; const p = Object.getPrototypeOf(e); Object.getOwnPropertyDescriptor(p, 'value').set.call(e, ${JSON.stringify(t.vaerdi)});
          e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
      } else {
        const e = await findes(t.klik, t.tekst, 'klikmål');
        await kør(`(() => { ${e}.click(); return true; })()`);
      }
      await ro();
    }
    if (job.vent) { await findes(job.vent, null, 'vent'); await ro(); }

    const fund = await kør(`(${MAAL})(${JSON.stringify(opsaetning.godkendtRoed ?? [])})`);
    const billeder = arg('billeder');
    if (billeder) {
      for (const [i, f] of fund.entries()) {
        if (kendt(job, f)) continue;
        const r = await kør(`(() => { const e = window.__maalSteder[${i}]; e.style.outline = '3px solid red'; e.scrollIntoView({ block: 'center' }); return true; })()`);
        if (!r) continue;
        const { data } = await s('Page.captureScreenshot', { format: 'png' });
        fs.mkdirSync(billeder, { recursive: true });
        fs.writeFileSync(path.join(billeder, `${`${job.side}-${job.bredde}-${i}`.replace(/[^\w-]+/g, '_')}.png`), Buffer.from(data, 'base64'));
        await kør(`window.__maalSteder[${i}].style.outline = ''`);
      }
    }
    return fund;
  } finally {
    await send('Target.disposeBrowserContext', { browserContextId });
  }
}

// ---------------------------------------------------------------- loft
const LOFTFIL = path.join(ROD, 'tools', 'maal-loft.json');
const loft = SELVTEST ? { trykflade: [], 'kulør': [] } : json(LOFTFIL, { trykflade: [], 'kulør': [] });
const gruppe = (regel) => (regel.endsWith('kulør') ? 'kulør' : regel);
const stedet = (job, f) => loft[gruppe(f.regel)]?.find((x) => x.side === job.side && x.element === f.element);
function kendt(job, f) {
  return f.regel !== 'rulning' && !!stedet(job, f)?.bredder.includes(job.bredde);
}

// ---------------------------------------------------------------- kørsel
async function selvtest() {
  const fund = (await maal({ adresse: '/selvtest', side: 'selvtest', bredde: 390, tema: 'light' })).map((x) => `${x.regel}: ${x.tekst}`).sort();
  const ventet = ['rulning: ', 'rød kulør: 2♦ er grå', 'sort kulør: ♠ er rød', 'trykflade: For lav', 'trykflade: Listelink'].sort();
  console.log(fund.join('\n'));
  const ok = JSON.stringify(fund) === JSON.stringify(ventet);
  console.log(ok ? 'ok   selvtest: de fem kendte fejl er fundet, og ingen andre' : `FEJL selvtest, ventede:\n${ventet.join('\n')}`);
  return ok;
}

async function alt() {
  const bredder = (arg('bredder') ?? '320,390,768,1280').split(',').map(Number);
  const adresse = (sti) => BASISSTI + sti;
  const sider = [
    ...liste.sider.filter((x) => !x.genereret).map((x) => ({ sti: x.sti })),
    ...(opsaetning.ekstra ?? []).map((sti) => ({ sti })),
    ...(opsaetning.tilstande ?? []),
  ].map((x) => ({ ...x, adresse: adresse(x.sti), side: x.navn ? `${adresse(x.sti)} (${x.navn})` : adresse(x.sti) }))
    .filter((x) => !arg('side') || x.side.includes(arg('side')));
  if (!sider.length) stop('ingen sider at måle');
  const jobs = [];
  for (const s of sider) {
    for (const bredde of s.bredder?.filter((b) => bredder.includes(b)) ?? bredder) jobs.push({ ...s, bredde, tema: 'light' });
    if (opsaetning.moerk && bredder.includes(390) && (!s.bredder || s.bredder.includes(390))) jobs.push({ ...s, bredde: 390, tema: 'dark' });
  }
  const t0 = Date.now(), alle = [], brud = [];
  let næste = 0;
  await Promise.all(Array.from({ length: Number(process.env.MAAL_FANER ?? 4) }, async () => {
    while (næste < jobs.length) {
      const job = jobs[næste++];
      try {
        for (const f of await maal(job)) alle.push({ job, ...f });
      } catch (e) {
        brud.push(`${job.side} ved ${job.bredde} px: ${e.message.split('\n')[0]}`);
      }
    }
  }));

  // Ét fund pr. sted og bredde i beskeden, også når mange elementer har samme kendetegn.
  const nye = new Map(), kendte = new Map(), set = new Set();
  for (const { job, ...f } of alle) {
    const nøgle = `${job.side}|${f.regel}|${f.element}|${job.bredde}`;
    set.add(`${gruppe(f.regel)}|${job.side}|${f.element}|${job.bredde}`);
    (kendt(job, f) ? kendte : nye).set(nøgle, { side: job.side, bredde: job.bredde, tema: job.tema, ...f });
  }
  const RETTE = {
    rulning: 'Siden må ikke kunne rulles vandret',
    trykflade: 'Trykflader er mindst 44 × 44 px',
    'rød kulør': '♥ og ♦ er røde (--suit-red)',
    'sort kulør': '♠ og ♣ er ikke kulørrøde',
  };
  const sted = (f) => `${f.side} ved ${f.bredde} px${f.tema === 'dark' ? ' (mørk)' : ''}`;
  const linje = (f) => (f.regel === 'rulning'
    ? `${sted(f)}: siden er ${f.maal}; "${f.tekst}" (${f.element}) stikker ud. ${RETTE[f.regel]} (docs/DESIGN.md).`
    : `${sted(f)}: "${f.tekst}" (${f.element}) ${f.regel === 'trykflade' ? 'er' : 'har farven'} ${f.maal}. ${RETTE[f.regel]} (docs/DESIGN.md).`);
  if (har('vis')) for (const f of kendte.values()) console.log(`loft ${linje(f)}`);
  for (const f of nye.values()) console.log(`FEJL ${linje(f)}`);
  for (const b of brud) console.log(`FEJL ${b}`);
  for (const m of mangler) console.log(`FEJL ${m} findes ikke, men en side henter den`);

  // Rettede steder: kun det, der rent faktisk er målt i denne kørsel, kan fjernes.
  const målt = new Set(jobs.map((j) => `${j.side}|${j.bredde}`));
  const alleSider = !arg('side') && !arg('bredder');
  const gyldige = new Set(sider.map((s) => s.side));
  let rettede = 0;
  for (const regel of ['trykflade', 'kulør']) {
    loft[regel] = (loft[regel] ?? []).flatMap((x) => {
      const tilbage = x.bredder.filter((b) => {
        if (alleSider && !gyldige.has(x.side)) return false;
        return !målt.has(`${x.side}|${b}`) || set.has(`${regel}|${x.side}|${x.element}|${b}`) || brud.length > 0;
      });
      rettede += x.bredder.length - tilbage.length;
      return tilbage.length ? [{ ...x, bredder: tilbage }] : [];
    });
  }
  if (rettede) {
    if (har('skriv')) {
      const linjer = (l) => (l.length ? `[\n${l.map((x) => `    ${JSON.stringify(x)}`).join(',\n')}\n  ]` : '[]');
      fs.writeFileSync(LOFTFIL, `{\n  "trykflade": ${linjer(loft.trykflade)},\n  "kulør": ${linjer(loft['kulør'])}\n}\n`);
      console.log(`Loftet er forkortet med ${rettede} rettede fund.`);
    } else console.log(`${rettede} fund på loftet findes ikke længere. Kør med --skriv for at forkorte tools/maal-loft.json.`);
  }
  if (arg('ud')) fs.writeFileSync(arg('ud'), JSON.stringify(alle.map(({ job, ...f }) => ({ side: job.side, bredde: job.bredde, tema: job.tema, ...f }))));
  const fejl = nye.size + brud.length + mangler.size;
  console.log(`${fejl ? 'FEJL' : 'ok  '} ${sider.length} sider og tilstande, ${jobs.length} målinger, ${fejl} nye fejl, ${kendte.size} fund på loftet, ${Math.round((Date.now() - t0) / 1000)} s`);
  return !fejl;
}

let ok = false;
try { ok = await (SELVTEST ? selvtest() : alt()); } catch (e) { console.error(`FEJL ${e.stack}`); }
await luk();
process.exit(ok ? 0 : 1);
