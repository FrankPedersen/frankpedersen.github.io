/* Dagens blanding (docs/specs/SPEC-dagens-blanding.md): forsidens knap samler et kort pas på tværs af trænerne, fejl først.
   Planen for dagen gemmes under 'blanding:v1', når knappen trykkes; Konventionstræneren (traener.html) og appen
   (#blanding) skriver resultatet tilbage i den. Ulæselige data tæller som tomme. Testes af tools/blanding.test.mjs. */
(function (root) {
  var NOEGLE = 'blanding:v1';
  var IALT = 10, STOP = 3;
  var MAX = { konv: 4, modspil: 4, spilplan: 2, haand: 4, point: 4 };
  var IDS = ['konv', 'modspil', 'spilplan', 'haand', 'point'];
  // Kan passet fyldes op med nye opgaver? Konventionstræneren og Spilplan har kun gentagelser.
  var FYLD = ['haand', 'point', 'modspil'];
  var NAVN = {
    konv: ['Konventionstræner', 'Convention trainer'], modspil: ['Modspil', 'Defence'], spilplan: ['Spilplan', 'Game plan'],
    haand: ['Håndevaluering', 'Hand evaluation'], point: ['Pointregnskab', 'Point count']
  };
  var KONV_URL = '/konventionstraener/traener.html?k=fejl&blanding=1';
  var APP_URL = '/fordelingstraeneren/#blanding';
  var NOEGLER = { modspil: 'modspil:v1', spilplan: 'spilplan:v1', haand: 'haandevaluering:v1', point: 'pointregnskab:v1' };

  function to(n) { return (n < 10 ? '0' : '') + n; }
  // Den lokale dag; dagen skifter kl. 04 som i trænerne
  function dag(nu) {
    var d = new Date(nu);
    if (d.getHours() < 4) d.setDate(d.getDate() - 1);
    return d.getFullYear() + '-' + to(d.getMonth() + 1) + '-' + to(d.getDate());
  }
  function json(lager, noegle) {
    try { var v = JSON.parse(lager.getItem(noegle)); return v && typeof v === 'object' ? v : null; } catch (e) { return null; }
  }
  function poster(d) {
    var ud = [];
    if (d && d.items && typeof d.items === 'object') Object.keys(d.items).forEach(function (k) {
      var p = d.items[k];
      if (p && typeof p.due === 'string') ud.push([k, p]);
    });
    return ud;
  }
  var fejlet = function (p) { return Array.isArray(p.log) && p.log.length > 0 && p.log[p.log.length - 1].ok === false; };

  /* Pr. kilde: antal fejlede, der er klar, og hvornår den sidst er brugt ('' = aldrig; null = intet gemt). */
  function kilder(lager, nu) {
    var idag = dag(nu), ud = {};
    var konv = json(lager, 'fejl:v1'), profil = 'klub';
    try { var p = lager.getItem('profil'); if (p) profil = p; } catch (e) {}
    ud.konv = { f: poster(konv).filter(function (x) {
      return x[1].due <= idag && (!x[1].p || x[1].p.indexOf(profil) >= 0);
    }).length, sidst: '' };
    ['modspil', 'spilplan', 'haand', 'point'].forEach(function (id) {
      var d = json(lager, NOEGLER[id]);
      var alle = poster(d).filter(function (x) { return x[1].due <= idag; });
      if (id === 'spilplan') alle = alle.filter(function (x) { return /^[0-3]:/.test(x[0]); });
      if (id === 'modspil') alle = alle.filter(function (x) { return x[0] !== 'findUdspil' && fejlet(x[1]); });
      if (id === 'haand') {
        // Kun den valgte models kort; uden valg er modellen den normale.
        var p_model = d && d.settings && d.settings.model === 'p';
        alle = alle.filter(function (x) {
          var faelles = /^(korthed|moenster):/.test(x[0]), normal = x[0].indexOf('normal:') === 0;
          return faelles || (p_model ? !normal : normal);
        });
      }
      if (id === 'haand' || id === 'point') alle = alle.filter(function (x) { return fejlet(x[1]); });
      var sidst = d && d.streak && typeof d.streak.lastDay === 'string' ? d.streak.lastDay : '';
      ud[id] = { f: alle.length, sidst: d ? sidst : null, klar: poster(d).some(function (x) { return x[1].due <= idag; }) };
    });
    return ud;
  }

  /* Dagens pas: først kilderne med fejlede, flest først; så fyldes op til 10 opgaver på højst 3 stop. */
  function laeg(lager, nu) {
    var k = kilder(lager, nu), stop = [], ialt = 0;
    var tilfoej = function (id, n, f) {
      n = Math.min(n, MAX[id], IALT - ialt);
      if (n < 1 || stop.length >= STOP) return;
      stop.push({ id: id, n: n, fejl: Math.min(f, n) });
      ialt += n;
    };
    IDS.filter(function (id) { return k[id].f > 0; })
      .sort(function (a, b) { return k[b].f - k[a].f || IDS.indexOf(a) - IDS.indexOf(b); })
      .forEach(function (id) { tilfoej(id, k[id].f, k[id].f); });
    stop.forEach(function (s) {
      if (FYLD.indexOf(s.id) < 0) return;
      var mere = Math.min(MAX[s.id] - s.n, IALT - ialt);
      if (mere > 0) { s.n += mere; ialt += mere; }
    });
    var brugt = function (id) { return !!k[id].sidst; };
    FYLD.filter(function (id) { return !stop.some(function (s) { return s.id === id; }); })
      .sort(function (a, b) {
        // Forfaldne først, så de startede med længst siden, så de uprøvede i listens rækkefølge.
        if (!!k[a].klar !== !!k[b].klar) return k[a].klar ? -1 : 1;
        if (brugt(a) !== brugt(b)) return brugt(a) ? -1 : 1;
        if (brugt(a) && k[a].sidst !== k[b].sidst) return k[a].sidst < k[b].sidst ? -1 : 1;
        return FYLD.indexOf(a) - FYLD.indexOf(b);
      })
      .forEach(function (id) { tilfoej(id, MAX[id], 0); });
    return { v: 1, dag: dag(nu), stop: stop };
  }

  // Dagens gemte plan, eller null
  function gemt(lager, nu) {
    var p = json(lager, NOEGLE);
    if (!p || p.v !== 1 || p.dag !== dag(nu) || !Array.isArray(p.stop) || !p.stop.length) return null;
    var ok = p.stop.every(function (s) { return s && IDS.indexOf(s.id) >= 0 && s.n > 0; });
    return ok ? p : null;
  }
  var naeste = function (plan) {
    for (var i = 0; i < plan.stop.length; i++) if (typeof plan.stop[i].total !== 'number') return i;
    return -1;
  };
  var url = function (stop) { return stop.id === 'konv' ? KONV_URL : APP_URL; };

  /* Knappens tekst og linjen under den. */
  function visning(lager, nu, en) {
    var T = function (da, eng) { return en ? eng : da; };
    var navn = function (id) { return NAVN[id][en ? 1 : 0]; };
    var opg = function (n) { return n + ' ' + (n === 1 ? T('opgave', 'task') : T('opgaver', 'tasks')); };
    var plan = gemt(lager, nu) || laeg(lager, nu);
    var i = naeste(plan);
    if (i < 0) {
      var ok = 0, total = 0;
      plan.stop.forEach(function (s) { ok += s.ok || 0; total += s.total || 0; });
      var forkerte = total - ok;
      return { plan: plan, faerdig: true, knap: T('Blandingen er klaret ✓', 'The mix is done ✓'),
        linje: T(ok + ' af ' + total + ' rigtige i dag.', ok + ' of ' + total + ' correct today.') +
          (forkerte === 1 ? T(' Den forkerte kommer igen i morgen.', ' The wrong one comes back tomorrow.')
            : forkerte > 1 ? T(' De ' + forkerte + ' forkerte kommer igen i morgen.', ' The ' + forkerte + ' wrong ones come back tomorrow.') : '') };
    }
    var startet = plan.stop.some(function (s) { return typeof s.total === 'number'; });
    var linje;
    if (startet) {
      linje = T('Næste stop er ', 'Next stop is ') + navn(plan.stop[i].id) + T(' med ', ' with ') + opg(plan.stop[i].n) + '.';
    } else {
      var antal = 0, fejl = 0;
      plan.stop.forEach(function (s) { antal += s.n; fejl += s.fejl; });
      linje = opg(antal) + (fejl ? T(', ', ', ') + (fejl === 1 ? T('den fejlede først', 'the failed one first') : T('de ' + fejl + ' fejlede først', 'the ' + fejl + ' failed ones first')) : '') + ': ' +
        plan.stop.map(function (s) { return navn(s.id) + ' ' + s.n; }).join(' · ');
    }
    return { plan: plan, faerdig: false, href: url(plan.stop[i]),
      knap: startet ? T('Fortsæt dagens blanding\u00a0→', "Continue today's mix\u00a0→") : T('Dagens blanding\u00a0→', "Today's mix\u00a0→"), linje: linje };
  }

  /* Forsiden: knappen står i stedet for "Start med …" og "Fortsæt: …". */
  function vis(doc, lager, nu) {
    var knap = doc.getElementById('blanding-knap'), linje = doc.getElementById('blanding-linje');
    if (!knap || !linje) return;
    var v = visning(lager, nu, doc.documentElement.lang === 'en');
    ['start-knap', 'fortsaet-knap'].forEach(function (id) { var e = doc.getElementById(id); if (e) e.hidden = true; });
    knap.textContent = v.knap;
    linje.textContent = v.linje;
    linje.hidden = false;
    knap.hidden = false;
    knap.classList.toggle('klaret', v.faerdig);
    if (v.faerdig) knap.removeAttribute('href'); else knap.setAttribute('href', v.href);
    // Planen gemmes først, når der trykkes, så den ikke fryses af et besøg.
    // Også midterklik og genvejsmenuen (åbn i ny fane) skal gemme planen.
    knap.onclick = knap.onauxclick = knap.oncontextmenu = function () {
      if (v.faerdig) return;
      try { lager.setItem(NOEGLE, JSON.stringify(v.plan)); } catch (e) {}
    };
  }

  root.Blanding = { NOEGLE: NOEGLE, dag: dag, laeg: laeg, gemt: gemt, naeste: naeste, visning: visning, vis: vis };

  if (typeof document !== 'undefined' && document.getElementById('blanding-knap')) {
    var lager = null;
    try { lager = window.localStorage; lager.getItem(NOEGLE); } catch (e) { lager = null; }
    if (lager) {
      vis(document, lager, Date.now());
      // Med Tilbage fra en træner tegnes knappen igen.
      window.addEventListener('pageshow', function (e) { if (e.persisted) vis(document, lager, Date.now()); });
    }
  }
})(typeof window !== 'undefined' ? window : module.exports);
