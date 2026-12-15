/* Bridgelove-træner: indlæser emnerne, trækker seks opgaver, drejer bordet og viser meldeforløb, hænder og strafkort. */
(function () {
  'use strict';
  const SÆDER = ['N', 'Ø', 'S', 'V'];
  const NAVN = { N: 'Nord', Ø: 'Øst', S: 'Syd', V: 'Vest' };
  const NAVNE = ['Nord', 'Øst', 'Syd', 'Vest'];
  const SÆDE_NØGLER = new Set(['s', 'fra', 'perspektiv', 'giver', 'iTur', "klik"]);
  const LAGER = 'bridgelove.fremdrift';
  const ANTAL = 6;
  const BOGSTAV = ['A', 'B', 'C'];
  const $ = id => document.getElementById(id);

  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  /* Tekst med røde ♥ og ♦ (kun symbolerne, aldrig bogstaver og tal) */
  const tx = t => esc(t).replace(/[♥♦]/g, m => `<span class="su r">${m}</span>`);
  const rødt = k => k === '♥' || k === '♦';
  const blandet = a => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

  /* ---------- fremdrift ---------- */
  function hentFremdrift() { try { return JSON.parse(localStorage.getItem(LAGER)) || {}; } catch (e) { return {}; } }
  function gemFremdrift(f) { try { localStorage.setItem(LAGER, JSON.stringify(f)); } catch (e) { /* privat tilstand */ } }

  /* ---------- drejning af bordet ---------- */
  const drejSæde = (s, k) => SÆDER[(SÆDER.indexOf(s) + k) % 4];
  const NAVNEMØNSTER = /(?<![A-Za-zÆØÅæøå])(Nord-Syd|Øst-Vest|Nord|Øst|Syd|Vest)(?![A-Za-zÆØÅæøå-])/g;
  function drejTekst(t, k) {
    if (!k) return t;
    return t.replace(NAVNEMØNSTER, (m) => {
      if (m === 'Nord-Syd') return k % 2 ? 'Øst-Vest' : m;
      if (m === 'Øst-Vest') return k % 2 ? 'Nord-Syd' : m;
      return NAVNE[(NAVNE.indexOf(m) + k) % 4];
    });
  }
  /* Genitiv ("Nords") tages først, fordi navnemønsteret kræver et ikke-bogstav bagefter */
  const GENITIV = /(?<![A-Za-zÆØÅæøå])(Nord|Øst|Syd|Vest)s(?![A-Za-zÆØÅæøå])/g;
  function drejStreng(t, k) {
    if (!k) return t;
    /* "Nord-Syds" er et parnavn i genitiv: det lægges til side, så "Syds" ikke drejes alene */
    const par = [];
    const uden = t.replace(/(Nord-Syd|Øst-Vest)s(?![A-Za-zÆØÅæøå])/g, (m, p) => { par.push(drejTekst(p, k) + 's'); return '\u0001'; });
    const trin1 = uden.replace(GENITIV, (m, n) => NAVNE[(NAVNE.indexOf(n) + k) % 4] + 's');
    let nr = 0;
    return drejTekst(trin1, k).replace(/\u0001/g, () => par[nr++]);
  }
  function drej(v, k, nøgle) {
    if (k === 0) return v;
    if (Array.isArray(v)) return v.map(x => drej(x, k, nøgle));
    if (v && typeof v === 'object') {
      const ud = {};
      for (const n of Object.keys(v)) {
        const nytNavn = (nøgle === 'hander' || nøgle === 'noter') ? drejSæde(n, k) : n;
        ud[nytNavn] = drej(v[n], k, n);
      }
      return ud;
    }
    if (typeof v === 'string') {
      if (SÆDE_NØGLER.has(nøgle) && SÆDER.includes(v)) return drejSæde(v, k);
      if (nøgle === 'zone') return k % 2 ? ({ NS: 'ØV', ØV: 'NS' }[v] || v) : v;
      if (nøgle === 'par' || nøgle === 'id' || nøgle === 'type' || nøgle === 'bud' || nøgle === 'kort') return v;
      return drejStreng(v, k);
    }
    return v;
  }

  /* ---------- tegning af bordet ---------- */
  function budKort(b, runde, ekstra) {
    const t = b.bud;
    let cls = 'mk', indhold;
    if (t === 'Pas') { cls += ' pas'; indhold = 'Pas'; }
    else if (t === 'X') { cls += ' dbl'; indhold = 'X'; }
    else if (t === 'XX') { cls += ' rdbl'; indhold = 'XX'; }
    else {
      const m = /^([1-7])(♣|♦|♥|♠|NT)$/.exec(t);
      indhold = m
        ? `<span class="niv">${m[1]}</span><span class="kul${rødt(m[2]) ? ' r' : ''}">${m[2] === 'NT' ? 'NT' : m[2]}</span>`
        : esc(t);
    }
    if (b.fejl) cls += ' ude';
    let mærker = '';
    if (b.fejl) mærker += `<span class="badge">${tx(b.fejl)}</span>`;
    else if (b.info) mærker += `<span class="badge info">${tx(b.info)}</span>`;
    if (b.boble) mærker += `<span class="boble">${tx(b.boble)}</span>`;
    return `<div class="${cls}">${mærker}${indhold}<span class="runde">${runde}</span></div>`
      + (b.alert ? `<div class="mk alert">Alert</div>` : '');
  }

  function kortHtml(k) {
    const m = /^([♠♥♦♣])(.+)$/.exec(k);
    return m ? `<span><span class="su${rødt(m[1]) ? ' r' : ''}">${m[1]}</span>${esc(m[2])}</span>` : esc(k);
  }
  function spilKort(k, lille, ekstra) {
    const cls = 'sp' + (k.ryg ? ' ryg' : '') + (ekstra || '');
    return `<div class="${cls}">${lille ? `<small>${tx(lille)}</small>` : ''}${k.ryg ? '' : kortHtml(k.kort)}</div>`;
  }
  function handHtml(h) {
    const del = [['S', '♠'], ['H', '♥'], ['R', '♦'], ['K', '♣']]
      .map(([n, s]) => `<span><span class="su${rødt(s) ? ' r' : ''}">${s}</span> ${esc(h[n] || '–')}</span>`).join('');
    const hp = h.hp != null ? `<span class="hp">${h.hp} hp${h.form ? ' · ' + esc(h.form) : ''}</span>` : '';
    return `<div class="hand">${del}${hp}</div>`;
  }

  /* Tilstanden ved et givet trin: meldinger, tur, kort på bordet og strafkort bygges op trin for trin */
  function tilstand(sc, upTo) {
    const mel = sc.mel.slice();
    let iTur = sc.iTur || null, midt = sc.midt || [], straf = sc.straf || [];
    for (let i = 0; i <= upTo; i++) {
      const t = sc.trin[i];
      if (t.tilfoej) mel.push(...t.tilfoej);
      if ('iTur' in t) iTur = t.iTur;
      if ('midt' in t) midt = t.midt;
      if ('straf' in t) straf = t.straf;
    }
    return { mel, iTur, midt, straf };
  }

  /* Når meldeforløbet er slut, ligger meldekortene ikke længere på bordet: det vises som skema i midten,
     så kortene ved sæderne kun er dem, der er spillet, eller strafkort */
  const iSpil = st => !st.iTur && st.mel.length > 0 && !st.mel.some(b => b.fejl || b.boble);
  const budTekst = b => (b === 'Pas' ? 'Pas' : tx(b));
  function kontrakt(mel) {
    let sidst = -1, dbl = '';
    mel.forEach((b, i) => { if (/^[1-7]/.test(b.bud)) { sidst = i; dbl = ''; } else if (b.bud === 'X' || b.bud === 'XX') dbl = ' ' + b.bud; });
    if (sidst < 0) return '';
    const bud = mel[sidst];
    const par = s => (s === 'N' || s === 'S' ? 'NS' : 'ØV');
    const farve = b => b.replace(/^\d/, '');
    const fører = mel.find(b => /^[1-7]/.test(b.bud) && par(b.s) === par(bud.s) && farve(b.bud) === farve(bud.bud)).s;
    return `<div class="kontrakt">Kontrakt <b>${tx(bud.bud + dbl)}</b> · spilfører ${NAVN[fører]}</div>`;
  }
  function skema(mel, giver) {
    const kolonner = ['V', 'N', 'Ø', 'S'];
    const celler = Array(kolonner.indexOf(giver)).fill('<span></span>')
      .concat(mel.map(b => `<span${b.alert ? ' class="al" title="Alert"' : ''}>${budTekst(b.bud)}</span>`));
    return `<div class="skema">${kolonner.map(s => `<b>${NAVN[s]}</b>`).join('')}${celler.join('')}</div>`;
  }

  function tegnBord(sc, trinNr, valgt) {
    const st = tilstand(sc, trinNr);
    const trin = sc.trin[trinNr];
    const klik = trin.klik && !valgt ? trin.klik : null;
    const klikSvar = trin.klik || null;
    const tæller = { N: 0, Ø: 0, S: 0, V: 0 };
    const bakker = { N: '', Ø: '', S: '', V: '' };
    const spil = iSpil(st);
    const mærkeNiv = { N: 0, Ø: 0, S: 0, V: 0 };
    if (!spil) st.mel.forEach(b => {
      tæller[b.s]++; bakker[b.s] += budKort(b, tæller[b.s]);
      mærkeNiv[b.s] = Math.max(mærkeNiv[b.s], (b.fejl || b.info ? 1 : 0) + (b.boble ? 1 : 0));
    });
    st.midt.forEach(k => { bakker[k.fra] += spilKort(k, k.tekst); });
    if (st.iTur) bakker[st.iTur] += '<div class="mk spoerg" aria-label="I tur">?</div>';
    const sæder = SÆDER.map(s => {
      const dig = sc.perspektiv === s;
      const mærker = (s === sc.giver ? '<span class="mærke giver">Giver</span>' : '')
        + (dig ? '<span class="mærke dig">Dig</span>' : '')
        + (st.iTur === s ? '<span class="mærke tur">I tur</span>' : '')
        + (sc.noter && sc.noter[s] ? `<span class="mærke">${tx(sc.noter[s])}</span>` : '');
      const straf = st.straf.filter(x => x.s === s);
      const strafHtml = straf.length ? `<div class="strafrække">${straf.map(x => spilKort({ kort: x.kort }, x.type, ' straf')).join('')}</div>` : '';
      const hånd = sc.hander && sc.hander[s] ? handHtml(sc.hander[s]) : '';
      let facitCls = '';
      if (valgt && valgt.type === 'saede') {
        if (s === klikSvar) facitCls = ' rigtig';
        else if (s === valgt.sæde) facitCls = ' forkert';
      }
      const attrs = klik ? ` role="button" tabindex="0" aria-label="${NAVN[s]}" data-saede="${s}"` : '';
      return `<div class="saede ${s}${klik ? ' valgbar' : ''}${facitCls}"${attrs}><div class="hoved"><b>${NAVN[s]}</b>${mærker}</div>`
        + `<div class="bakke m${mærkeNiv[s]}">${bakker[s]}</div>${hånd}${strafHtml}</div>`;
    }).join('');
    const nsVul = sc.zone === 'NS' || sc.zone === 'Alle', øvVul = sc.zone === 'ØV' || sc.zone === 'Alle';
    const melding = spil ? skema(st.mel, sc.giver) + kontrakt(st.mel) : '';
    const rolle = sc.perspektiv === 'TL' ? 'Du er turneringsleder' : `Du sidder ${NAVN[sc.perspektiv]}`;
    const midte = `<div class="midte"><div class="info-linje"><span class="mærke">Giver ${NAVN[sc.giver]}</span></div>`
      + `<div class="zone" aria-label="Zone"><div class="${nsVul ? 'vul' : ''}">Nord-Syd</div><div class="${øvVul ? 'vul' : ''}">Øst-Vest</div></div>`
      + `<div class="rolle-linje">${esc(rolle)}</div>${melding}</div>`;
    $('bordet').innerHTML = `<div class="bord" id="bordflade">${sæder}${midte}</div>`;
  }

  /* ---------- opgaven ---------- */
  const S = { emner: [], data: {}, register: {}, dbf: {}, fremdrift: hentFremdrift() };
  let rd = null;   /* den aktuelle runde */

  function lovLinje(par) {
    const rødder = [...new Set([...par.matchAll(/(?<!DBf )§\s*(\d+)/g)].map(m => m[1]))];
    const dbf = [...new Set([...par.matchAll(/DBf §\s*(\d+)/g)].map(m => m[1]))];
    const dele = rødder.map(r => {
      const p = S.register[r];
      return p ? `§ ${r} ${esc(p.titel)}${p.side ? ` (lovbogens side ${p.side})` : ""}` : null;
    }).filter(Boolean);
    const dbfDele = dbf.map(r => {
      const p = S.dbf[r];
      return p ? `§ ${r} ${esc(p.titel)} (spillerhåndbogens side ${p.side})` : null;
    }).filter(Boolean);
    return (dele.length ? `<p class="lov">Lov 2017: ${dele.join(' · ')}</p>` : '')
      + (dbfDele.length ? `<p class="lov">DBf's spillerhåndbog: ${dbfDele.join(' · ')}</p>` : '');
  }

  function trækOpgaver(emneId) {
    const alle = emneId === 'blandet'
      ? S.emner.flatMap(e => S.data[e.id].scenarier.map(sc => ({ sc, emne: e.id })))
      : S.data[emneId].scenarier.map(sc => ({ sc, emne: emneId }));
    const vægt = x => { const f = S.fremdrift[x.sc.id]; return !f ? 3 : (f.ok ? 1 : 4); };
    let valgte = [];
    if (emneId === 'blandet') {
      /* Klubaften: én opgave fra hvert af seks tilfældige emner */
      blandet(S.emner.map(e => e.id)).slice(0, ANTAL).forEach(id => {
        const pulje = alle.filter(x => x.emne === id);
        valgte.push(vægtet(pulje, 1, vægt)[0]);
      });
      valgte = blandet(valgte);
    } else valgte = vægtet(alle, Math.min(ANTAL, alle.length), vægt);
    return valgte.map(x => {
      const k = Math.floor(Math.random() * 4);
      const sc = drej(x.sc, k);
      sc.trin.forEach(t => {
        if (t.valg) {
          const rækkefølge = blandet(t.valg.map((v, i) => i));
          t.valgRæk = rækkefølge.map(i => t.valg[i]);
          t.rigtigNy = rækkefølge.indexOf(t.rigtig);
        }
      });
      return { sc, emne: x.emne, svar: [] };
    });
  }
  function vægtet(pulje, n, vægt) {
    const rest = pulje.slice(), ud = [];
    while (ud.length < n && rest.length) {
      const sum = rest.reduce((a, x) => a + vægt(x), 0);
      let r = Math.random() * sum, i = 0;
      for (; i < rest.length - 1; i++) { r -= vægt(rest[i]); if (r <= 0) break; }
      ud.push(rest.splice(i, 1)[0]);
    }
    return ud;
  }

  function startRunde(emneId) {
    rd = { emneId, opg: trækOpgaver(emneId), nr: 0, trin: 0, ok: [] };
    $('vaelg').hidden = true; $('runde').hidden = false; document.body.classList.add('igang');
    visOpgave();
    window.scrollTo({ top: 0 });
  }

  function prikker() {
    return rd.opg.map((_, i) => `<i class="${i < rd.ok.length ? (rd.ok[i] ? 'ok' : 'fejl') : (i === rd.nr ? 'nu' : '')}"></i>`).join('');
  }

  function visOpgave() {
    const o = rd.opg[rd.nr], sc = o.sc;
    const emne = S.emner.find(e => e.id === o.emne);
    $('meta').innerHTML = `<span class="pille${sc.type === 'D' ? ' sag' : ''}">${sc.type === 'D' ? 'Sag' : esc(emne.titel)}</span>`
      + `<span class="pille rolle">${sc.perspektiv === 'TL' ? 'Turneringsleder' : 'Du sidder ' + NAVN[sc.perspektiv]}</span>`
      + `<span class="fremgang">Opgave ${rd.nr + 1} af ${rd.opg.length}<span class="prikker" aria-hidden="true">${prikker()}</span></span>`;
    $('legende').innerHTML = '<span>Rødt kort med udråbstegn: fejlen ved bordet.</span><span>Hvid taleboble: tænketid.</span><span>Gult kort: alert.</span>';
    o.trinSvar = [];
    o.delOk = true;
    $('panel').innerHTML = `<h2>${tx(sc.titel)}</h2><div id="trinliste"></div>`;
    visTrin(0);
  }

  function visTrin(i) {
    const o = rd.opg[rd.nr], sc = o.sc, t = sc.trin[i];
    rd.trin = i;
    tegnBord(sc, i, null);
    const blok = document.createElement('div');
    blok.className = i ? 'trin2' : '';
    blok.id = 'trin' + i;
    const flere = sc.trin.length > 1;
    let html = `<p class="trin-hoved">${flere ? `<span class="nr">${i + 1}</span>` : ''}${tx(t.navn || '')}</p><p class="spm">${tx(t.sp)}</p>`;
    if (t.klik) html += '<p class="klikhint">Svaret gives ved at klikke på det sæde ved bordet, spørgsmålet drejer sig om.</p>';
    else html += '<div class="valg">' + t.valgRæk.map((v, j) => `<button type="button" data-v="${j}"><span class="bogstav">${BOGSTAV[j]}</span><span>${tx(v)}</span></button>`).join('') + '</div>';
    html += '<div class="facitrum"></div><div class="knapper"></div>';
    blok.innerHTML = html;
    $('trinliste').appendChild(blok);
    if (i) blok.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    if (t.klik) {
      document.querySelectorAll('.saede.valgbar').forEach(el => {
        const vælg = () => besvarKlik(el.dataset.saede);
        el.addEventListener('click', vælg);
        el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); vælg(); } });
      });
    } else {
      blok.querySelectorAll('.valg button').forEach(b => b.addEventListener('click', () => besvarValg(+b.dataset.v)));
    }
  }

  function afslutTrin(ok, t) {
    const o = rd.opg[rd.nr], sc = o.sc, i = rd.trin;
    o.trinSvar[i] = { ok, par: t.par };
    if (!ok) o.delOk = false;
    const blok = $('trin' + i);
    blok.querySelector('.facitrum').innerHTML = `<div class="facit${ok ? '' : ' fejl'}"><b>${ok ? 'Rigtigt.' : 'Ikke helt.'}</b> <span class="par">${esc(t.par)}</span>${tx(t.forklaring)}${lovLinje(t.par)}</div>`;
    const knapper = blok.querySelector('.knapper');
    const sidste = i === sc.trin.length - 1;
    const knap = document.createElement('button');
    knap.type = 'button'; knap.className = 'knap2';
    knap.textContent = !sidste ? 'Næste trin' : (rd.nr === rd.opg.length - 1 ? 'Se resultat' : 'Næste opgave');
    knap.addEventListener('click', () => {
      if (!sidste) return visTrin(i + 1);
      rd.ok.push(o.delOk);
      noterFremdrift(o);
      if (rd.nr === rd.opg.length - 1) visResultat(); else { rd.nr++; visOpgave(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
    });
    knapper.appendChild(knap);
    knap.focus({ preventScroll: true });
  }

  function besvarValg(j) {
    const o = rd.opg[rd.nr], t = o.sc.trin[rd.trin], blok = $('trin' + rd.trin);
    if (o.trinSvar[rd.trin]) return;
    const knapper = blok.querySelectorAll('.valg button');
    knapper.forEach((b, n) => { b.disabled = true; if (n === t.rigtigNy) b.classList.add('rigtig'); else if (n === j) b.classList.add('forkert'); });
    afslutTrin(j === t.rigtigNy, t);
  }

  function besvarKlik(sæde) {
    const o = rd.opg[rd.nr], t = o.sc.trin[rd.trin];
    if (o.trinSvar[rd.trin]) return;
    const ok = sæde === t.klik;
    tegnBord(o.sc, rd.trin, { type: 'saede', sæde });
    afslutTrin(ok, t);
  }

  function noterFremdrift(o) {
    S.fremdrift[o.sc.id] = { ok: o.delOk, n: ((S.fremdrift[o.sc.id] || {}).n || 0) + 1 };
    gemFremdrift(S.fremdrift);
  }

  function visResultat() {
    const rigtige = rd.ok.filter(Boolean).length;
    const liste = rd.opg.map((o, i) => {
      const fejlPar = o.trinSvar.filter(x => !x.ok).map(x => x.par);
      return `<li class="${rd.ok[i] ? 'ok' : 'fejl'}"><b>${rd.ok[i] ? '✓' : '✗'}</b><span>${tx(o.sc.titel)}</span><span class="par">${esc(rd.ok[i] ? o.sc.par : fejlPar.join(' · '))}</span></li>`;
    }).join('');
    const mangler = rd.opg.filter((_, i) => !rd.ok[i]).length;
    $('bordet').innerHTML = ''; $('legende').innerHTML = '';
    $('meta').innerHTML = '<span class="pille">Resultat</span>';
    $('panel').className = 'panel resultat';
    $('panel').innerHTML = `<h2>${rigtige} af ${rd.opg.length} opgaver helt rigtige</h2>`
      + (mangler ? '<p>Paragrafferne ved de forkerte svar står til højre. De opgaver trækkes oftere ved næste runde.</p>' : '<p>Alle opgaver rigtige. Opgaver, der er svaret rigtigt på, trækkes sjældnere.</p>')
      + `<ul class="rliste">${liste}</ul><div class="knapper"><button type="button" class="knap2" id="igen">Ny runde</button><button type="button" class="knap2 sek" id="emnevalg">Vælg andet emne</button></div>`;
    $('igen').addEventListener('click', () => { $('panel').className = 'panel'; startRunde(rd.emneId); });
    $('emnevalg').addEventListener('click', () => { $('panel').className = 'panel'; $('runde').hidden = true; $('vaelg').hidden = false; document.body.classList.remove('igang'); tegnEmner(); window.scrollTo({ top: 0 }); });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /* ---------- forside med emnerne ---------- */
  function tegnEmner() {
    const f = S.fremdrift;
    const kort = S.emner.map(e => {
      const ids = S.data[e.id].scenarier.map(s => s.id);
      const set = ids.filter(id => f[id]), ok = ids.filter(id => f[id] && f[id].ok);
      return `<button type="button" class="emnekort" data-emne="${e.id}"><span class="t">${esc(e.titel)}</span><span class="b">${esc(e.beskrivelse)}</span><span class="n">${ids.length} opgaver${set.length ? ` · ${ok.length} af ${set.length} sidst rigtige` : ''}</span></button>`;
    }).join('');
    const antalI = S.emner.reduce((a, e) => a + S.data[e.id].scenarier.length, 0);
    $('emner').innerHTML = `<button type="button" class="emnekort klub" data-emne="blandet"><span class="t">Blandet (Klubaften)</span><span class="b">Én opgave fra hvert af seks emner, som ved et klubbord, hvor alt kan dukke op.</span><span class="n">${antalI} opgaver i alt</span></button>` + kort;
    $('emner').querySelectorAll('.emnekort').forEach(b => b.addEventListener('click', () => startRunde(b.dataset.emne)));
    const set = Object.keys(f).length;
    $('fremdrift').textContent = set ? `Fremdriften gemmes i denne browser. ${set} af ${antalI} opgaver er besvaret mindst én gang.` : 'Fremdriften gemmes i denne browser.';
  }

  /* ---------- start ---------- */
  async function start() {
    try {
      const hent = async u => { const r = await fetch(u); if (!r.ok) throw new Error(u); return r.json(); };
      const [em, reg] = await Promise.all([hent('data/emner.json'), hent('data/lovregister.json')]);
      S.emner = em.emner; S.register = reg.paragraffer; S.dbf = (reg.dbf || {}).paragraffer || {};
      await Promise.all(S.emner.map(async e => { S.data[e.id] = await hent('data/' + e.fil); }));
      tegnEmner();
    } catch (e) {
      $('emner').innerHTML = '<p>Opgaverne kunne ikke indlæses. Siden skal åbnes via GitHub Pages eller en lokal webserver.</p>';
    }
  }
  start();
})();
