// Admin-siden. Navne på sider og henvisere er fremmede data: de skrives kun med textContent.
(function () {
  var SITE = 'https://www.kontraktbridge.dk';
  // Login-omdirigeringen kan efterlade en nøgle efter # i adressen; den skal ikke blive stående i historikken.
  if (location.hash.indexOf('#token=') === 0) history.replaceState(null, '', location.pathname + location.search);
  // Topbjælken og sidefoden peger på sitet med adresser fra roden; herfra skal de føre til kontraktbridge.dk.
  [].forEach.call(document.querySelectorAll('a[href^="/"]'), function (a) {
    var href = a.getAttribute('href');
    if (href.indexOf('/.auth/') !== 0 && href.indexOf('//') !== 0) a.href = SITE + href;
  });
  var status = document.getElementById('status');
  if (!status) return;

  var NAVNE = {
    '/': 'Forsiden', '/om-mig/': 'Om mig', '/ordbog/': 'Bridgeordbog', '/scoring/': 'Scoring i bridge', '/bridgelove/': 'Bridgelove',
    '/postmortem/': 'Post Mortem', '/konventionstraener/': 'Konventionstræner', '/fordelingstraeneren/': 'Trænere (oversigt)'
  };
  function sidenavn(s) {
    if (NAVNE[s]) return NAVNE[s];
    var m = /^\/konventionstraener\/traener\.html\?k=(.+)$/.exec(s);
    if (m) return 'Træner: ' + m[1];
    m = /^\/fordelingstraeneren\/#(.+)$/.exec(s);
    if (m) return 'Fordelingstræneren: ' + m[1];
    m = /^\/konventionstraener\/kort\/(.+)\.html$/.exec(s);
    if (m) return 'Kort: ' + m[1];
    return s.replace(/^\/konventionstraener\//, 'Konventionstræner: ').replace(/\/$/, '').replace(/\.html$/, '');
  }
  function tal(n) { return n === null ? '–' : n.toLocaleString('da-DK'); }
  function saet(id, t) { document.getElementById(id).textContent = t; }
  function datotekst(d) { return new Date(d + 'T12:00:00').toLocaleDateString('da-DK', { day: 'numeric', month: 'short' }); }
  function element(navn, tekst) { var e = document.createElement(navn); if (tekst !== undefined) e.textContent = tekst; return e; }

  function liste(id, raekker, navn) {
    var ul = document.getElementById(id);
    ul.textContent = '';
    if (!raekker.length) ul.appendChild(element('li', 'Ingen tal i perioden'));
    raekker.forEach(function (r) {
      var li = element('li'), streg = element('em');
      streg.style.width = Math.max(1, Math.round(r[1] * 100 / raekker[0][1])) + '%';
      li.appendChild(element('span', navn(r[0])));
      li.appendChild(element('b', tal(r[1])));
      li.appendChild(streg);
      ul.appendChild(li);
    });
  }

  function graf(d) {
    var punkter = d.prDag, maaneder = d.dage > 31;
    if (maaneder) {
      // 12 måneder vises som gennemsnit pr. dag i hver måned, fra den første dag med tal.
      var sum = {}, start = false, idag = d.prDag[d.prDag.length - 1][0];
      d.prDag.forEach(function (p) {
        start = start || p[1] > 0;
        if (!start || p[0] === idag) return;
        var m = p[0].slice(0, 7);
        (sum[m] = sum[m] || []).push(p[1]);
      });
      punkter = Object.keys(sum).map(function (m) {
        return [m + '-01', Math.round(sum[m].reduce(function (a, b) { return a + b; }, 0) / sum[m].length)];
      });
    }
    function tekst(p) {
      return (maaneder ? new Date(p[0] + 'T12:00:00').toLocaleDateString('da-DK', { month: 'long', year: 'numeric' }) : datotekst(p[0])) + ': ' + tal(p[1]) + ' personer';
    }
    var top = punkter.reduce(function (a, p) { return Math.max(a, p[1]); }, 0);
    var el = document.getElementById('graf');
    el.textContent = '';
    saet('graf-titel', maaneder ? 'Personer pr. dag, gennemsnit pr. måned' : 'Personer pr. dag');
    saet('graf-valg', '');
    punkter.forEach(function (p) {
      var i = element('i');
      i.style.height = (top ? p[1] / top * 90 : 0) + '%';
      i.title = tekst(p);
      i.addEventListener('click', function () { saet('graf-valg', tekst(p)); });
      el.appendChild(i);
    });
    el.setAttribute('aria-label', punkter.map(tekst).join(', ') || 'Ingen tal');
    saet('graf-fra', punkter.length ? datotekst(punkter[0][0]) : '');
    saet('graf-top', 'højeste: ' + tal(top));
    saet('graf-til', punkter.length ? datotekst(punkter[punkter.length - 1][0]) : '');
  }

  var senest = 0;
  function hent(dage) {
    var nr = ++senest;
    status.textContent = 'Tallene hentes …';
    status.hidden = false;
    fetch('/data?dage=' + dage).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.json();
    }).then(function (d) {
      if (nr !== senest) return;
      saet('visninger', tal(d.visninger));
      saet('gennemsnit', tal(d.personerPrDag));
      saet('igaar', tal(d.igaar));
      graf(d);
      liste('sider', d.sider, sidenavn);
      liste('fra', d.fra, function (n) { return n === 'direkte' ? 'Direkte eller ukendt' : n; });
      var i_alt = d.enhed.mobil + d.enhed.computer;
      var mobil = i_alt ? Math.round(d.enhed.mobil * 100 / i_alt) : 0;
      document.getElementById('bar-mobil').style.flex = String(mobil);
      document.getElementById('bar-computer').style.flex = String(i_alt ? 100 - mobil : 0);
      saet('mobil', 'Mobil og tablet ' + mobil + ' %');
      saet('computer', 'Computer ' + (i_alt ? 100 - mobil : 0) + ' %');
      document.getElementById('tal').hidden = false;
      status.hidden = true;
    }).catch(function () {
      if (nr !== senest) return;
      document.getElementById('tal').hidden = true;
      status.textContent = 'Tallene kunne ikke hentes. Siden kan genindlæses, hvis login er udløbet.';
    });
  }
  [].forEach.call(document.querySelectorAll('button[data-dage]'), function (knap) {
    knap.addEventListener('click', function () {
      [].forEach.call(document.querySelectorAll('button[data-dage]'), function (k) { k.setAttribute('aria-pressed', String(k === knap)); });
      hent(knap.getAttribute('data-dage'));
    });
  });
  hent(30);
})();
