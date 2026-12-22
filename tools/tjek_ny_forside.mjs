// Accepttest i en rigtig browser (SPEC-ny-forside.md): den nye forside og den kompakte sidefod på alle forsidens sider.
//
//   node tools/tjek_ny_forside.mjs                    tjekker
//   node tools/tjek_ny_forside.mjs --billeder=mappe   gemmer også skærmbillederne ved 1280 og 390 px, med menuen lukket og åben
//
// Kræver Node 22+ og Chrome eller Edge. Stien til browseren kan gives i CHROME.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROD = fileURLToPath(new URL('..', import.meta.url));
const BILLEDER = process.argv.find((a) => a.startsWith('--billeder='))?.slice('--billeder='.length);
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

// Forsidens fire tal står i tools/tal.json og tjekkes mod kilderne af tools/tjek_tal.py
const TAL = JSON.parse(readFileSync(join(ROD, 'tools', 'tal.json'), 'utf8'));
const TALLENE = [TAL.konventioner, TAL.farvekombinationer, TAL.moenstre, TAL.ord].map(String);
const SIDER = ['index.html', 'om-mig/index.html', 'ordbog/index.html', 'scoring/index.html'];
// Sidefodens højde før den nye forside (tagget v-foer-ny-forside).
const HØJDE_FØR = { 1280: 355, 390: 629 };
// Sidefodens højde før Modspil (tagget v-foer-sidefod-modspil): på dansk ens på alle fire sider, på engelsk højere ved 320 px.
// Den nye linje må gøre den højst én linje højere (SPEC-sidefod-modspil.md): 24 px fra 1000 px og 28 px under.
const FØR_MODSPIL = { da: { 1280: 249, 999: 313, 390: 329, 320: 345 }, en: { 1280: 249, 999: 313, 390: 329, 320: 365 } };
const LINJE = (bredde) => (bredde >= 1000 ? 24 : 28);
// Spilplan kom med i sidefoden med den fælles topbjælke (../SPEC-navigation-og-layout.md, del 2a): én linje mere i Trænere.
// Bridgelove: én linje mere i Trænere (SPEC-bridgelove-menu.md).
// Grundsystemer: én linje mere i Meldinger.
const NYE_LINJER = 5;

const vent = (ms) => new Promise((r) => setTimeout(r, ms));
let fejl = 0;
const tjek = (ok, navn, detalje = '') => {
  if (!ok) fejl++;
  console.log(`${ok ? 'ok  ' : 'FEJL'} ${navn}${!ok && detalje ? ` – ${detalje}` : ''}`);
};

const profil = mkdtempSync(join(tmpdir(), 'ny-forside-'));
const port = 9300 + Math.floor(Math.random() * 500);
const proc = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profil}`, '--no-first-run', '--hide-scrollbars', '--force-color-profile=srgb', '--lang=da-DK', 'about:blank'], { stdio: 'ignore' });

let targets;
for (let i = 0; i < 100 && !targets; i++) {
  try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); } catch { await vent(200); }
}
const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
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
const åbn = async (side, bredde, højde = 900, query = '') => {
  await send('Emulation.setDeviceMetricsOverride', { width: bredde, height: højde, deviceScaleFactor: 1, mobile: bredde < 600 });
  await send('Page.navigate', { url: pathToFileURL(join(ROD, side)).href + query });
  await vent(700);
  await kør('document.fonts.ready.then(() => true)');
};
const tast = async (key) => {
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key, code: key });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code: key });
  await vent(120);
};
const gem = async (fil, helSide) => {
  if (!BILLEDER) return;
  mkdirSync(BILLEDER, { recursive: true });
  await vent(250);
  const h = helSide ? await kør('Math.max(document.documentElement.scrollHeight, innerHeight)') : null;
  const bredde = await kør('innerWidth');
  const r = await send('Page.captureScreenshot', helSide ? { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width: bredde, height: h, scale: 1 } } : { format: 'png' });
  writeFileSync(join(BILLEDER, fil), Buffer.from(r.result.data, 'base64'));
};

try {
  // Topbåndet: tekst og eksempel side om side ved 1280 px, kun teksten ved 999 og 390 px.
  await åbn('index.html', 1280);
  const bred = await kør(`(() => {
    const k = (x) => { const e = document.querySelector(x); if (!e || !e.getClientRects().length) return null; const r = e.getBoundingClientRect(); return { top: r.top, left: r.left, right: r.right, bottom: r.bottom }; };
    return { tekst: k('.hero-body'), eksempel: k('.demo'), ud: document.documentElement.scrollWidth - document.documentElement.clientWidth, burger: k('#topbjaelke .tb-burger'), links: k('.hero #topbjaelke .tb-hoejre'), h1: document.querySelector('h1').textContent.trim() };
  })()`);
  tjek(bred.tekst && bred.eksempel && bred.tekst.right <= bred.eksempel.left, 'Ved 1280 px: teksten og eksemplet står side om side', JSON.stringify(bred));
  tjek(bred.h1 === 'Bedre bridge på 5 minutter om dagen', 'Overskriften er den nye', bred.h1);
  tjek(bred.links && !bred.burger, 'Ved 1280 px: menuen står i båndet, uden ☰', JSON.stringify({ links: bred.links, burger: bred.burger }));
  // Logo-animationen (opgave T): ingen animation ved reduceret bevægelse (emuleret ovenfor), og logoet er fuldt synligt.
  const logo = await kør(`(() => { const e = document.querySelector('.hero #topbjaelke .tb-logo'); const s = getComputedStyle(e); return { anim: s.animationName, op: s.opacity, tekst: e.textContent.trim() }; })()`);
  tjek(logo.anim === 'none' && logo.op === '1' && logo.tekst === '7NT', 'Logoet står stille og synligt ved reduceret bevægelse', JSON.stringify(logo));
  const kilde = readFileSync(join(ROD, 'index.html'), 'utf8');
  tjek(/@keyframes logo-vend/.test(kilde) && /prefers-reduced-motion:reduce\)\{[^\n]*\.hero #topbjaelke \.tb-logo\{ animation:none/.test(kilde), 'Logo-animationen og dens reduced-motion-regel står i index.html');
  await gem('1280-forside.png', true);
  for (const b of [999, 390]) {
    await åbn('index.html', b);
    const r = await kør(`(() => ({ eksempel: !!document.querySelector('.demo')?.getClientRects().length, tekst: !!document.querySelector('.hero-body')?.getClientRects().length, burger: !!document.querySelector('#topbjaelke .tb-burger')?.getClientRects().length, ud: document.documentElement.scrollWidth - document.documentElement.clientWidth }))()`);
    tjek(r.eksempel && r.tekst && r.burger && r.ud <= 0, `Ved ${b} px: teksten, opgaven i kompakt udgave og ☰`, JSON.stringify(r));
  }

  tjek(readFileSync(join(ROD, 'sitemap-sider.xml'), 'utf8').includes('<loc>https://www.kontraktbridge.dk/postmortem/</loc>'), 'Post Mortem står i sitemap-sider.xml');

  // Talkortene er links, og hele kortet kan trykkes (SPEC-talkort-links.md).
  for (const bredde of [1280, 390]) {
    await åbn('index.html', bredde);
    const kort = await kør(`[...document.querySelectorAll('.tal > *')].map((e) => {
      e.scrollIntoView({ block: 'center' });
      const r = e.getBoundingClientRect();
      const hjørner = [[r.left + 20, r.top + 6], [r.right - 20, r.top + 6], [r.left + 20, r.bottom - 6], [r.right - 20, r.bottom - 6]];
      return { href: e.getAttribute('href'), hele: hjørner.every(([x, y]) => document.elementFromPoint(x, y)?.closest('.tal > *') === e && !!document.elementFromPoint(x, y).closest('a')) };
    })`);
    tjek(JSON.stringify(kort.map((k) => k.href)) === JSON.stringify(['/konventionstraener/', '/fordelingstraeneren/#analyse', '/fordelingstraeneren/#fordeling', '/ordbog/']), `Ved ${bredde} px: talkortene linker til de fire sider`, JSON.stringify(kort.map((k) => k.href)));
    tjek(kort.every((k) => k.hele), `Ved ${bredde} px: hele talkortet kan trykkes`, JSON.stringify(kort));
    await tast('Shift'); // tastaturet bruges, så focus-visible gælder
    const fokus = await kør(`[...document.querySelectorAll('.tal > a')].map((e) => { const før = getComputedStyle(e).borderRadius; e.focus({ focusVisible: true }); const s = getComputedStyle(e); return { ramme: s.outlineStyle + ' ' + s.outlineWidth, radius: s.borderRadius === før, streg: s.textDecorationLine }; })`);
    tjek(fokus.length === 4 && fokus.every((f) => f.ramme === 'solid 2px' && f.radius && f.streg === 'none'), `Ved ${bredde} px: talkortene har fokusramme med kortets runding og ingen understregning`, JSON.stringify(fokus));
  }
  const talHover = await kør(`[...document.querySelectorAll('style')].map((s) => s.textContent).join(' ')`);
  tjek(/\.tal > a:hover[^{]*\{[^}]*translateY\(-3px\)/.test(talHover), 'Talkortene har samme hover som trænerkortene');

  // Indholdet: tal, kort og links.
  await åbn('index.html', 1280);
  const ind = await kør(`(() => {
    const tekst = (e) => e.textContent.replace(/\\s+/g, ' ').trim();
    const titel = (e) => tekst(e.querySelector('h3'));
    const synlige = (x) => [...document.querySelectorAll(x)].filter((e) => e.getClientRects().length);
    const a = (x) => synlige(x).map((e) => e.getAttribute('href'));
    return {
      tal: synlige('.tal-tal').map(tekst),
      trænere: synlige('#traenere .card').map(titel),
      opslag: synlige('#opslag .opslag').map(titel),
      grupper: synlige('#traenere .gruppe-titel').map(tekst),
      niveauer: synlige('#filt button').map(tekst),
      niveauMap: Object.fromEntries([...document.querySelectorAll('#traenere .card')].map((c) => [c.getAttribute('href'), c.getAttribute('data-niveau')])),
      rækkefølge: [...document.querySelectorAll('main, .page > *')].map((e) => e.id || e.className.split(' ')[0]),
      trænerHref: a('#traenere .card'),
      opslagHref: a('#opslag .opslag'),
      menu: synlige('#topbjaelke .tb-knap, #topbjaelke .tb-om').map((e) => tekst(e).replace(/\s*▾$/, '')),
      menuHref: synlige('#topbjaelke .tb-knap, #topbjaelke .tb-om').map((e) => e.getAttribute('href') || e.getAttribute('aria-controls')),
      knapper: synlige('.hero-btns a').map((e) => [tekst(e), e.getAttribute('href')]),
      punkter: synlige('.points li').map(tekst),
      eyebrow: tekst(document.querySelector('.eyebrow')),
      saadan: !!document.querySelector('#h-saadan'),
      mærkater: synlige('#traenere .badge').map(tekst),
      lead: tekst(document.querySelector('#traenere .lead')),
      pm: (() => { const k = [...document.querySelectorAll('#traenere .card')].find((c) => c.getAttribute('href') === '/postmortem/'); return k ? { kicker: synlige('#traenere .card[href="/postmortem/"] .kicker').map(tekst), tekst: synlige('#traenere .card[href="/postmortem/"] p').map(tekst), mærke: synlige('#traenere .card[href="/postmortem/"] .badge').map(tekst) } : null; })(),
    };
  })()`);
  tjek(JSON.stringify(ind.tal) === JSON.stringify(TALLENE), `Fire tal: ${TALLENE.join(', ')}`, ind.tal.join());
  // Find din træner (SPEC-forside-aktiv-top.md): ti kort i menuens grupper, med niveauer efter Franks valg 15. december 2026.
  tjek(JSON.stringify(ind.trænere) === JSON.stringify(['Konventionstræner', 'Meldebordet', 'Håndevaluering', 'Grundsystemer', 'Farvebehandling', 'Spilplan', 'Modspil', 'Fordeling', 'Pointregnskab', 'Bridgelove', 'Post Mortem', 'Farvebehandling – Analyse', 'Systembygger']), 'Tretten kort i menuens rækkefølge: ti trænere, to analyser og Systembygger', ind.trænere.join());
  tjek(ind.trænerHref.at(-3) === '/postmortem/' && ind.trænerHref.at(-2) === '/fordelingstraeneren/#analyse' && ind.trænerHref.at(-1) === '/konventionstraener/systembygger/' && ind.trænerHref.at(-4) === '/bridgelove/' && ind.trænerHref[1] === '/konventionstraener/meldebord/', 'Post Mortem-kortet fører til /postmortem/, Bridgelove til sin træner og Meldebordet til meldebordet', ind.trænerHref.join());
  tjek(JSON.stringify(ind.grupper) === JSON.stringify(['Meldinger', 'Spilføring og modspil', 'Optælling og regler', 'Analyse og system']), 'De fire grupper på siden; sidefoden har Analyse og opslag', ind.grupper.join());
  tjek(JSON.stringify(ind.niveauer) === JSON.stringify(['Ny i bridge', 'Klubspiller', 'Turneringsspiller', 'Vis alle']), 'Fire niveaupiller, med Vis alle sidst', ind.niveauer.join());
  const NIV = { '/fordelingstraeneren/#haandevaluering': 'ny', '/fordelingstraeneren/#pointregnskab': 'ny', '/fordelingstraeneren/#fordeling': 'ny', '/konventionstraener/': 'klub turn', '/konventionstraener/meldebord/': 'klub', '/fordelingstraeneren/#farvebehandling': 'klub turn', '/fordelingstraeneren/#spilplan': 'klub', '/fordelingstraeneren/#modspil': 'klub', '/bridgelove/': 'turn', '/postmortem/': 'turn', '/fordelingstraeneren/#analyse': 'klub turn', '/konventionstraener/systembygger/': 'klub turn', '/konventionstraener/grundsystemer/': 'klub' };
  tjek(JSON.stringify(ind.niveauMap) === JSON.stringify(Object.fromEntries(Object.keys(ind.niveauMap).map((h) => [h, NIV[h]]))) && Object.keys(ind.niveauMap).length === 13, 'Niveauerne på kortene som aftalt', JSON.stringify(ind.niveauMap));
  tjek(ind.opslag.join() === 'Konventionskortet,Bridgeordbog,Scoring i bridge', 'Opslag og værktøjer: Konventionskortet, Bridgeordbog og Scoring', ind.opslag.join());
  tjek(ind.trænerHref.at(-2) === '/fordelingstraeneren/#analyse' && ind.trænerHref.at(-1) === '/konventionstraener/systembygger/', 'Analyse (ved siden af Post Mortem) og Systembygger (under Bridgelove) står i gruppen Analyse og opslag', ind.opslagHref.join());
  tjek(ind.lead === 'Trænere, analyser og systembygger, samlet som ved bordet.', 'Ledeteksten over kortene', ind.lead);
  tjek(ind.rækkefølge.join().includes('hero,bruger,afsnit,afsnit,tal,footer') || ind.rækkefølge.join().includes('hero,traenere,opslag,omfang,footer') || /traenere,opslag,omfang,footer/.test(ind.rækkefølge.join()), 'Tallene står nederst lige over sidefoden', ind.rækkefølge.join());
  tjek(JSON.stringify(ind.menu) === JSON.stringify(['Trænere', 'Opslag', 'Om mig og kontakt']) && JSON.stringify(ind.menuHref) === JSON.stringify(['tb-panel-traenere', 'tb-panel-opslag', '/om-mig/']), 'Menuen: Trænere ▾ og Opslag ▾ med hvert sit panel og Om mig og kontakt', JSON.stringify([ind.menu, ind.menuHref]));
  tjek(JSON.stringify(ind.knapper) === JSON.stringify([['Start med Håndevaluering', '/fordelingstraeneren/#haandevaluering'], ['Se alle trænere', '#traenere']]), 'Knapperne i båndet: en start pr. niveau (som standard Håndevaluering) og Se alle trænere', JSON.stringify(ind.knapper));
  tjek(ind.punkter.length === 3 && ind.eyebrow === 'Gratis bridgetræning · ingen login', 'Mærkaten og de tre punkter i båndet', JSON.stringify([ind.eyebrow, ind.punkter]));
  tjek(!ind.saadan, 'Sådan virker det er væk som eget afsnit');
  tjek(JSON.stringify(ind.mærkater) === JSON.stringify([`${TAL.konventioner} konventioner`, 'Ny', 'God til begyndere', 'Ny', `${TAL.farvekombinationer} kombinationer`, '5 min om dagen', 'Ny', 'Ny', `${TAL.farvekombinationer} kombinationer`]), 'Mærkaterne på trænerkortene', ind.mærkater.join());
  const hover = await kør(`(() => { const kilde = [...document.querySelectorAll('style')].map((s) => s.textContent).join(' '); const m = kilde.match(/\\.card:hover\\{([^}]*)\\}/); return m ? m[1] : ''; })()`);
  tjek(/translateY\(-3px\)/.test(hover) && /inset 0 3px 0 0 var\(--primary\)|inset 0 3px 0 0 #ff9f4a/.test(hover), 'Ved hover løftes kortet 3 px, med skygge og en orange streg øverst', hover);
  await kør(`document.fonts.ready.then(() => true)`);

  // Niveaupiller, mini-øvelsen og fremgangen (SPEC-forside-aktiv-top.md).
  const synligeKort = () => kør(`[...document.querySelectorAll('#traenere .card')].filter((e) => e.getClientRects().length).map((e) => e.querySelector('h3').textContent.trim())`);
  await kør(`document.querySelector('#filt button[data-niveau="ny"]').click(); true`);
  tjek(JSON.stringify(await synligeKort()) === JSON.stringify(['Håndevaluering', 'Fordeling', 'Pointregnskab']), 'Pillen Ny i bridge viser Håndevaluering, Fordeling og Pointregnskab', JSON.stringify(await synligeKort()));
  tjek(await kør(`[...document.querySelectorAll('#traenere .gruppe-titel')].filter((e) => e.getClientRects().length).length`) === 2, 'Tomme grupper skjules ved filtret');
  await kør(`document.querySelector('#filt button[data-niveau="turn"]').click(); true`);
  tjek(JSON.stringify(await synligeKort()) === JSON.stringify(['Konventionstræner', 'Farvebehandling', 'Bridgelove', 'Post Mortem', 'Farvebehandling – Analyse', 'Systembygger']), 'Pillen Turneringsspiller viser de aftalte kort, Analyse og Systembygger', JSON.stringify(await synligeKort()));
  await kør(`document.querySelector('#filt button[data-niveau="alle"]').click(); true`);
  tjek((await synligeKort()).length === 13, 'Pillen Alle viser alle tretten kort');
  // Anbefalet start pr. niveau (Franks valg 22. december 2026, som niveaulisten: først i hver) og husket valg.
  const START = { ny: ['Håndevaluering', '/fordelingstraeneren/#haandevaluering'], klub: ['Konventionstræner', '/konventionstraener/'], turn: ['Bridgelove', '/bridgelove/'] };
  for (const [n, [navn, href]] of Object.entries(START)) {
    await kør(`document.querySelector('#filt button[data-niveau="${n}"]').click(); true`);
    const st = await kør(`({ navn: document.getElementById('an-navn').textContent, href: document.getElementById('an-knap').getAttribute('href'), hero: document.getElementById('start-knap').getAttribute('href'), besked: document.getElementById('antal').textContent, gemt: localStorage.getItem('niveau:v1') })`);
    tjek(st.navn === navn && st.href === href && st.hero === href && st.gemt === n && /^Viser \d+ af 13 trænere/.test(st.besked), `Niveauet ${n}: starten er ${navn}, hovedknappen følger, valget gemmes og antallet meldes`, JSON.stringify(st));
  }
  await åbn('index.html', 1280);
  tjek(await kør(`document.querySelector('#filt button[aria-pressed="true"]').getAttribute('data-niveau')`) === 'turn', 'Det gemte niveau huskes ved næste besøg');
  await kør(`localStorage.clear(); true`);
  await åbn('index.html', 1280);
  tjek(await kør(`document.getElementById('anbefal').hidden && document.querySelectorAll('#filt button[aria-pressed="true"]').length === 0`), 'Uden gemt niveau: ingen pille er valgt og alle kort vises');
  // Skriftstørrelser (gennemgang 22. december 2026): intet funktionelt mærke under 14 px på forsiden uden sidefoden.
  for (const b of [1280, 390]) {
    await åbn('index.html', b);
    const små = await kør(`[...document.querySelectorAll('.hero *, #start *, #traenere *, #opslag *, .tal *')].filter((e) => e.getClientRects().length && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && !e.closest('#topbjaelke, [aria-hidden="true"]') && parseFloat(getComputedStyle(e).fontSize) < 14).map((e) => e.className + ':' + getComputedStyle(e).fontSize)`);
    tjek(små.length === 0, `Ved ${b} px: ingen tekst under 14 px uden for topbjælken, sidefoden og illustrationerne`, små.slice(0, 8).join(', '));
  }
  // Kortene: tre kort i Meldinger er ikke ene på en række (2 × 2 ved 1280 px), og Åbn-linjen er skjult for skærmlæsere.
  await åbn('index.html', 1280);
  const m22 = await kør(`(() => { const t = [...document.querySelectorAll('#g-meldinger + .tre .card')].map((c) => Math.round(c.getBoundingClientRect().top)); return { t, aria: [...document.querySelectorAll('.card .videre')].every((e) => e.getAttribute('aria-hidden') === 'true') }; })()`);
  tjek(m22.t.length === 4 && m22.t[0] === m22.t[1] && m22.t[2] === m22.t[3] && m22.t[1] < m22.t[2] && m22.aria, 'Meldinger står 2 × 2, og Åbn-linjen er skjult for skærmlæsere', JSON.stringify(m22));
  const ov = await kør(`(() => { const svar = document.getElementById('oevelse-svar'); const før = !svar.hidden; document.querySelector('#oevelse .demo-linje[data-svar="forkert"]').click(); return { før, efter: !svar.hidden, titel: document.getElementById('oevelse-svar-titel').textContent, tekst: svar.textContent.replace(/\\s+/g, ' ').trim(), rigtig: document.querySelector('#oevelse .demo-linje.rigtig b')?.textContent, tryk: [...document.querySelectorAll('#oevelse .demo-linje')].map((b) => Math.round(b.getBoundingClientRect().height)) }; })()`);
  tjek(!ov.før && ov.efter && ov.titel === 'Ikke den bedste linje.' && /77 %/.test(ov.tekst) && /36 %/.test(ov.tekst) && /^Linje [AB]$/.test(ov.rigtig) && ov.tryk.every((h) => h >= 44), 'Mini-øvelsen: svaret vises med 77 % og 36 %, den rigtige linje er markeret, og knapperne er mindst 44 px', JSON.stringify(ov));
  const idag = await kør(`(() => { const d = new Date(); if (d.getHours() < 4) d.setDate(d.getDate() - 1); const p = (n) => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); })()`);
  const gemFremgang = (nøgle, dag, streak) => kør(`localStorage.setItem(${JSON.stringify(nøgle)}, JSON.stringify({ version: 1, settings: { dayStartsAtHour: 4 }, streak: { current: ${streak}, best: ${streak}, lastDay: ${JSON.stringify(dag)} }, sessions: [{ day: ${JSON.stringify(dag)} }], items: {} })); true`);
  await kør(`localStorage.clear(); true`);
  await åbn('index.html', 1280);
  tjek(await kør(`document.getElementById('bruger').hidden && document.getElementById('fortsaet-knap').hidden`), 'Uden gemt fremgang: ingen bjælke og ingen Fortsæt-knap');
  await gemFremgang('farvebehandling:v1', idag, 4);
  await gemFremgang('fordelingstraener:v1', '2026-01-02', 9);
  await åbn('index.html', 1280);
  const fr = await kør(`(() => { const t = (id) => document.getElementById(id).textContent.trim(); return { knap: t('fortsaet-knap'), href: document.getElementById('fortsaet-knap').getAttribute('href'), start: document.getElementById('start-knap').hidden, bjælke: !document.getElementById('bruger').hidden, streak: t('bruger-streak'), næste: t('bruger-naeste'), link: t('bruger-link'), prog: [...document.querySelectorAll('#traenere .prog')].filter((e) => !e.hidden).map((e) => e.closest('.card').querySelector('h3').textContent + ': ' + e.textContent), højde: Math.round(document.getElementById('bruger').getBoundingClientRect().height) }; })()`);
  tjek(fr.knap === 'Fortsæt: Farvebehandling →' && fr.href === '/fordelingstraeneren/#farvebehandling' && fr.start, 'Med fremgang: Fortsæt: Farvebehandling → fører til senest brugte træner', JSON.stringify(fr));
  tjek(fr.bjælke && /4 dage i træk i Farvebehandling/.test(fr.streak) && !/9 dage/.test(fr.streak) && fr.næste === 'Næste anbefalede øvelse: Fordeling', 'Bjælken viser kun en streak, der stadig er i live, og anbefaler det spor, der er ældst', JSON.stringify(fr));
  tjek(JSON.stringify(fr.prog) === JSON.stringify(['Farvebehandling: Gennemført i dag ✓', 'Fordeling: Senest 2. jan.']), 'Prøvede kort får en diskret markering', JSON.stringify(fr.prog));
  await kør(`localStorage.setItem('farvebehandling:v1', '{ikke json'); localStorage.setItem('fordelingstraener:v1', '{"x":1}'); true`);
  await åbn('index.html', 1280);
  tjek(await kør(`document.getElementById('bruger').hidden && document.getElementById('fortsaet-knap').hidden`), 'Ulæselige data giver ingen bjælke og ingen fejl');
  await kør(`localStorage.clear(); true`);
  await åbn('index.html', 1280);

  // Mobil: kompakte rækker og to og to tal.
  await åbn('index.html', 390, 844);
  const mob = await kør(`(() => {
    const k = (e) => e.getBoundingClientRect();
    const synlige = (x) => [...document.querySelectorAll(x)].filter((e) => e.getClientRects().length);
    const tal = synlige('.tal > a').map(k);
    const art = synlige('#traenere .art-lille').map(k);
    const kort = synlige('#traenere .card');
    return { tal: [tal[0].top === tal[1].top, tal[1].top < tal[2].top], art: art.map((a) => [Math.round(a.width), Math.round(a.height)]), række: kort.every((c) => { const b = c.querySelector('.card-tekst').getBoundingClientRect(); const a = c.querySelector('.art-lille').getBoundingClientRect(); return a.right <= b.left; }), knapper: synlige('.hero-btns a').map((e) => [e.textContent.trim(), Math.round(k(e).width)]), bånd: Math.round(k(document.querySelector('.hero-body')).width), burger: [Math.round(k(document.querySelector('#topbjaelke .tb-burger')).width), Math.round(k(document.querySelector('#topbjaelke .tb-burger')).height)] };
  })()`);
  tjek(mob.tal[0] && mob.tal[1], 'Ved 390 px: tallene står to og to');
  tjek(mob.art.length === 13 && mob.art.every(([b, h]) => b === 72 && h === 72) && mob.række, 'Ved 390 px: trænerne er rækker med et billede på 72 × 72 px til venstre', JSON.stringify(mob.art));
  tjek(mob.knapper.length === 2 && mob.knapper[0][0] === 'Start med Håndevaluering' && mob.knapper[0][1] + mob.knapper[1][1] + 12 <= mob.bånd + 1, 'Ved 390 px: Start med Håndevaluering og Se alle trænere ved siden af hinanden', JSON.stringify(mob));
  tjek(mob.burger[0] === 44 && mob.burger[1] === 44, 'Ved 390 px: ☰ er 44 × 44 px', mob.burger.join());
  await gem('390-forside-menu-lukket.png', true);
  const mobTal = await kør(`(() => { const s = (x) => [...document.querySelectorAll(x)].filter((e) => e.getClientRects().length).map((e) => e.textContent.trim()); return { tal: s('.tal-tal'), mærkat: s('#traenere .card[href="/konventionstraener/"] .kicker') }; })()`);
  tjek(JSON.stringify(mobTal) === JSON.stringify({ tal: TALLENE, mærkat: [`${TAL.konventioner} konventioner`] }), 'Ved 390 px: tallene og antal konventioner', JSON.stringify(mobTal));

  // Menuen.
  const menu = () => kør(`(() => {
    const m = document.querySelector('#tb-menu');
    const b = document.querySelector('#topbjaelke .tb-burger');
    const a = document.activeElement;
    return { åben: !!m && m.getClientRects().length > 0, udvidet: b.getAttribute('aria-expanded'), fokus: a === b ? 'burger' : a?.id || a?.getAttribute('aria-label') || a?.textContent?.trim() || '', mørk: !!document.querySelector('.tb-bag')?.getClientRects().length };
  })()`);
  const åbnMenu = async () => { await kør(`document.querySelector('#topbjaelke .tb-burger').focus(); document.querySelector('#topbjaelke .tb-burger').click(); true`); await vent(120); };
  let m = await menu();
  tjek(!m.åben && m.udvidet === 'false', 'Menuen er lukket fra start', JSON.stringify(m));
  await åbnMenu();
  m = await menu();
  tjek(m.åben && m.udvidet === 'true' && m.mørk, '☰ åbner menuen, og resten af siden mørklægges', JSON.stringify(m));
  tjek(m.fokus === 'tb-luk', 'Fokus flytter til ✕, når menuen åbner', m.fokus);
  const inMenu = await kør(`(() => {
    const t = (e) => e.textContent.replace(/\\s+/g, ' ').trim();
    const g = [...document.querySelectorAll('#tb-menu .tb-menu-gruppe')];
    return { titler: g.map((x) => t(x.querySelector('.tb-menu-titel'))), trænere: [...g[0].querySelectorAll('a')].map((a) => t(a)), trænerHref: [...g[0].querySelectorAll('a')].map((a) => a.getAttribute('href')), opslag: [...g[1].querySelectorAll('a')].map((a) => [t(a), a.getAttribute('href')]), bund: [...document.querySelectorAll('#tb-menu .tb-menu-bund a, #tb-menu .tb-menu-bund button')].map(t), top: [...document.querySelectorAll('#tb-menu .tb-menu-top button')].map((b) => t(b) || b.getAttribute('aria-label')) };
  })()`);
  tjek(JSON.stringify(inMenu.titler) === JSON.stringify(['Trænere', 'Opslag']), 'Menuen har Trænere og Opslag', inMenu.titler.join());
  tjek(JSON.stringify(inMenu.trænere) === JSON.stringify(['Konventionstræner', 'Meldebordet', 'Systembygger', 'Håndevaluering', 'Grundsystemer', 'Farvebehandling', 'Spilplan', 'Modspil', 'Fordeling', 'Pointregnskab', 'Bridgelove', 'Oversigt med dagens status →']), 'Trænerne i menuen efter emne, og Oversigt til sidst', inMenu.trænere.join());
  tjek(inMenu.trænerHref.includes('/fordelingstraeneren/#modspil') && inMenu.trænerHref.includes('/konventionstraener/meldebord/'), 'Modspil og Meldebordet i menuen fører til deres sider', inMenu.trænerHref.join());
  tjek(inMenu.opslag[0][1] === '/postmortem/' && !inMenu.trænerHref.includes('/postmortem/'), 'Post Mortem står under Opslag og fører til /postmortem/', JSON.stringify(inMenu.opslag));
  tjek(inMenu.trænerHref.at(-1) === '/fordelingstraeneren/', 'Oversigt med dagens status fører til /fordelingstraeneren/', inMenu.trænerHref.join());
  tjek(inMenu.opslag[1][0] === 'Farvebehandling – Analyse' && inMenu.opslag[1][1] === '/fordelingstraeneren/#analyse' && inMenu.opslag.length === 4 && !inMenu.opslag.some(([, h]) => h.includes('bridgelove')), 'Analyse står under Opslag, og Bridgelove står der ikke', JSON.stringify(inMenu.opslag));
  tjek(JSON.stringify(inMenu.bund) === JSON.stringify(['Om mig og kontakt']), 'Kun Om mig og kontakt nederst i menuen', inMenu.bund.join());
  tjek(JSON.stringify(inMenu.top) === JSON.stringify(['English', 'Luk menuen']), 'English øverst i menuen lige før ✕', inMenu.top.join());
  await gem('390-forside-menu-aaben.png', false);
  // Tab bliver i menuen.
  for (let i = 0; i < 14; i++) await tast('Tab');
  tjek(await kør(`document.querySelector('#tb-menu').contains(document.activeElement)`), 'Tab bliver i menuen');
  await kør(`document.querySelector('#tb-luk').click(); true`);
  await vent(120);
  m = await menu();
  tjek(!m.åben && m.fokus === 'burger' && m.udvidet === 'false', '✕ lukker menuen, og fokus går tilbage til ☰', JSON.stringify(m));
  await åbnMenu();
  await tast('Escape');
  m = await menu();
  tjek(!m.åben && m.fokus === 'burger', 'Esc lukker menuen, og fokus går tilbage til ☰', JSON.stringify(m));
  await åbnMenu();
  await kør(`document.querySelector('.tb-bag').click(); true`);
  await vent(120);
  m = await menu();
  tjek(!m.åben && m.fokus === 'burger', 'Et tryk uden for menuen lukker den', JSON.stringify(m));

  // Sidefoden på alle sider.
  const fod = () => kør(`(() => {
    const f = document.querySelector('footer');
    const t = (e) => e.textContent.replace(/\\s+/g, ' ').trim();
    const k = (e) => e.getBoundingClientRect();
    const synlig = (e) => e.getClientRects().length > 0;
    const kolonner = [...f.querySelectorAll('nav')].map((n) => ({ titel: t(n.querySelector('h2')), links: [...n.querySelectorAll('a')].map((a) => [t(a), a.getAttribute('href')]) }));
    const cs = getComputedStyle(f);
    const logo = f.querySelector('.logo');
    const links = [...f.querySelectorAll('nav a')];
    const cta = [...f.querySelectorAll('a')].find((a) => /Om mig og kontakt|About me and contact/.test(t(a)));
    const brand = f.querySelector('a.brand');
    return { højde: Math.round(k(f).height), kolonner, polstring: [cs.paddingTop, cs.paddingRight, cs.paddingBottom, cs.paddingLeft].join(' '), linjehøjde: cs.lineHeight, logo: [Math.round(k(logo).width), Math.round(k(logo).height)], rækker: links.map((a) => Math.round(k(a).height)), afstand: Math.round(k(links[1].closest('li')).top - k(links[0].closest('li')).bottom), samme: Math.abs((k(cta).top + k(cta).height / 2) - (k(brand).top + k(brand).height / 2)) < 2, ctaHøjde: Math.round(k(cta).height), om: /Jeg er bridgeentusiast/.test(f.textContent), legal: t(f.querySelector('.legal')), p: synlig(f.querySelector('p')), ud: document.documentElement.scrollWidth - document.documentElement.clientWidth };
  })()`);
  const KOLONNER = JSON.stringify([
    { titel: 'Meldinger', links: [['Konventionstræner', '/konventionstraener/'], ['Meldebordet', '/konventionstraener/meldebord/'], ['Systembygger', '/konventionstraener/systembygger/'], ['Håndevaluering', '/fordelingstraeneren/#haandevaluering'], ['Grundsystemer', '/konventionstraener/grundsystemer/']] },
    { titel: 'Spilføring og modspil', links: [['Farvebehandling', '/fordelingstraeneren/#farvebehandling'], ['Spilplan', '/fordelingstraeneren/#spilplan'], ['Modspil', '/fordelingstraeneren/#modspil']] },
    { titel: 'Optælling og regler', links: [['Fordeling', '/fordelingstraeneren/#fordeling'], ['Pointregnskab', '/fordelingstraeneren/#pointregnskab'], ['Bridgelove', '/bridgelove/']] },
    { titel: 'Analyse og opslag', links: [['Post Mortem', '/postmortem/'], ['Farvebehandling – Analyse', '/fordelingstraeneren/#analyse'], ['Bridgeordbog', '/ordbog/'], ['Scoring i bridge', '/scoring/']] },
  ]);
  const ens = {};
  for (const side of SIDER) {
    for (const bredde of [1280, 999, 390, 320]) {
      for (const lang of ['da', 'en']) {
        await åbn(side, bredde, 900, `?lang=${lang}`);
        const f = await fod();
        const hvor = `Sidefoden på ${side} ved ${bredde} px på ${lang === 'da' ? 'dansk' : 'engelsk'}`;
        const links = f.kolonner.flatMap((k) => k.links);
        tjek(links.length === 15 && new Set(links.map(([, h]) => h)).size === 15, `${hvor}: 15 links og ingen gentagelser`, JSON.stringify(links));
        // Ved 320 px brækker linket "Farvebehandling – Analyse" over to linjer på dansk (Franks navn, 22. december 2026).
        const højst = FØR_MODSPIL[lang][bredde] + NYE_LINJER * LINJE(bredde) + (bredde === 320 && lang === 'da' ? 20 : 0);
        tjek(f.højde <= højst, `${hvor}: højst fem linjer (Modspil, Spilplan, Bridgelove, Systembygger og Grundsystemer) højere end før Modspil (${højst} px)`, `${f.højde} px`);
        tjek(f.ud <= 0, `${hvor}: intet stikker ud`, `${f.ud} px`);
        (ens[`${bredde} ${lang}`] ??= new Set()).add(JSON.stringify([f.højde, f.kolonner, f.polstring, f.logo, f.rækker, f.legal]));
      }
    }
    for (const bredde of [1280, 390]) {
      await åbn(side, bredde, 900, '?lang=da');
      const f = await fod();
      const hvor = `Sidefoden på ${side} ved ${bredde} px`;
      tjek(f.højde < HØJDE_FØR[bredde], `${hvor}: lavere end i dag (${HØJDE_FØR[bredde]} px)`, `${f.højde} px`);
      tjek(JSON.stringify(f.kolonner) === KOLONNER, `${hvor}: Meldinger, Spilføring og modspil, Optælling og regler og Analyse og opslag`, JSON.stringify(f.kolonner));
      tjek(f.linjehøjde === '20px', `${hvor}: linjehøjde 20 px`, f.linjehøjde);
      if (bredde === 1280) {
        tjek(f.polstring === '24px 28px 18px 28px' && f.logo[0] === 32 && f.afstand === 4, `${hvor}: polstring 24/28 px, logo 32 px og 4 px mellem links`, JSON.stringify([f.polstring, f.logo, f.afstand]));
      } else {
        tjek(f.polstring === '18px 18px 14px 18px' && f.logo[0] === 30 && f.afstand === 2, `${hvor}: polstring 18 px, logo 30 px og 2 px mellem links`, JSON.stringify([f.polstring, f.logo, f.afstand]));
        tjek(f.rækker.every((h) => h >= 24), `${hvor}: alle links har mindst 24 px rækkehøjde`, f.rækker.join());
        tjek(f.samme && f.ctaHøjde >= 44, `${hvor}: logo og Om mig og kontakt på samme række, med en trykflade på 44 px`, JSON.stringify([f.samme, f.ctaHøjde]));
      }
      tjek(f.ud <= 0, `${hvor}: intet stikker ud`, `${f.ud} px`);
    }
  }
  for (const [hvor, set] of Object.entries(ens)) tjek(set.size === 1, `Sidefoden er ens på alle sider ved ${hvor.replace(' ', ' px, ')}`, [...set].join(' | '));

  // Ingen vandret scroll ved 320 px.
  for (const side of SIDER) {
    await åbn(side, 320, 700);
    const ud = await kør('document.documentElement.scrollWidth - document.documentElement.clientWidth');
    tjek(ud <= 0, `${side} ved 320 px: ingen vandret scroll`, `${ud} px`);
  }

  // Knappen står inden for sidefodens polstring ved de smalle bredder og på begge sprog; teksten må brække.
  // "Stikker ud" måles mod clientWidth: i mobilvisning vokser innerWidth med det, der stikker ud, så tjekket aldrig ville fejle.
  for (const [lang, sprog] of [['da', 'dansk'], ['en', 'engelsk']]) {
    for (const bredde of [390, 360, 320]) {
      await åbn('index.html', bredde, 900, `?lang=${lang}`);
      const ud = await kør(`(() => { const f = document.querySelector('.footer'); const r = f.getBoundingClientRect().right - parseFloat(getComputedStyle(f).paddingRight); return Math.round(f.querySelector('a.footer-cta').getBoundingClientRect().right - r); })()`);
      tjek(ud <= 0, `Knappen ved ${bredde} px på ${sprog}: inden for polstringen`, `${ud} px`);
    }
  }

  // Engelsk: ingen dansk tekst i det synlige ved 1280 og 390 px, heller ikke i menuen.
  for (const bredde of [1280, 390]) {
    await åbn('index.html', bredde, 900, '?lang=en');
    if (bredde === 390) await åbnMenu();
    const en = await kør(`(() => {
      const ud = [];
      const DANSK = /[æøåÆØÅ]|\\b(og|med|af|der|det|en|et|fra|til|som|eller|gratis|bordet|hånden|mål|stik|linje|lille|trænere|opslag)\\b/i;
      const gå = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let n = gå.nextNode(); n; n = gå.nextNode()) {
        const t = n.textContent.trim();
        if (!t || ['SCRIPT', 'STYLE'].includes(n.parentElement.tagName)) continue;
        if (n.parentElement.closest('[hidden]') || !n.parentElement.getClientRects().length) continue;
        if (/Kontraktbridge|Frank Pedersen/.test(t) && t.length < 40) continue;
        if (DANSK.test(t) && !/^(Suit combinations|In|Free|With)\\b/.test('') ) ud.push(t.slice(0, 50));
      }
      return { lang: document.documentElement.lang, h1: document.querySelector('h1').textContent.trim(), ud, knap: document.querySelector('#langBtn').textContent };
    })()`);
    tjek(en.lang === 'en' && en.h1 === 'Better bridge in 5 minutes a day', `Engelsk ved ${bredde} px: overskriften`, en.h1);
    tjek(en.ud.length === 0, `Engelsk ved ${bredde} px: ingen dansk tekst`, en.ud.slice(0, 6).join(' | '));
    tjek(en.knap === 'Dansk', `Engelsk ved ${bredde} px: knappen hedder Dansk`, en.knap);
    const tal = await kør(`(() => { const s = (x) => [...document.querySelectorAll(x)].filter((e) => e.getClientRects().length).map((e) => e.textContent.trim()); return { tal: s('.tal-tal'), mærkat: s('#traenere .card[href="/konventionstraener/"] ' + (innerWidth >= 1000 ? '.badge' : '.kicker')), menu: [...document.querySelectorAll('#tb-menu nav[aria-labelledby="tb-menu-traenere"] a')].map((a) => a.textContent.trim() + ' ' + a.getAttribute('href')) }; })()`);
    tjek(JSON.stringify(tal.tal) === JSON.stringify(TALLENE) && JSON.stringify(tal.mærkat) === JSON.stringify([bredde >= 1000 ? `${TAL.konventioner} conventions` : `${TAL.konventioner} conventions`]), `Engelsk ved ${bredde} px: tallene og ${TAL.konventioner} conventions`, JSON.stringify([tal.tal, tal.mærkat]));
    if (bredde === 390) {
      const i = tal.menu.indexOf('Defence /fordelingstraeneren/#modspil');
      tjek(i > 0 && tal.menu[i - 1].endsWith('/fordelingstraeneren/#spilplan'), 'Engelsk: Defence i menuen efter Game plan', JSON.stringify(tal.menu));
    }
  }
  await åbn('index.html', 1280, 900, '?lang=en');
  const startEn = await kør(`({ start: document.querySelector('#h-traenere').textContent.trim(), knap: document.querySelector('#start-knap').textContent.trim() })`);
  tjek(startEn.start === 'All trainers' && startEn.knap === 'Start with Hand evaluation', 'Engelsk: All trainers og Start with Hand evaluation', JSON.stringify(startEn));
  for (const side of SIDER.slice(1)) {
    await åbn(side, 390, 900, '?lang=en');
    const f = await fod();
    tjek(f.kolonner[0].titel === 'Bidding' && f.kolonner[3].titel === 'Analysis and reference' && f.kolonner[3].links[1][0] === 'Suit analysis', `Engelsk: sidefoden på ${side}`, JSON.stringify(f.kolonner));
  }
  await åbn('index.html', 390, 900, '?lang=da');
} catch (e) {
  tjek(false, 'testen kørte færdig', e.message);
} finally {
  proc.kill();
  try { rmSync(profil, { recursive: true, force: true }); } catch {}
}
console.log(fejl ? `\n${fejl} FEJL` : '\nAlt i orden');
process.exit(fejl ? 1 : 0);
