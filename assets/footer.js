/* Sidefoden – den samme sorte sidefod på alle sider (med 7NT-logoet). Filen er ens i Forside (kilden) og Konventionstræner.
   Siden har et tomt <footer id="sidefod"> uden for <main> (så doc-export.js ikke tager den med i Word-filen)
   og henter dette script lige efter. Al tekst og stil står kun her.
   Om mig og kontakt har sin egen side på www.kontraktbridge.dk/om-mig/; sidefoden har kun knappen dertil (SPEC-om-mig.md).
   Den er ens med forsidens sidefod: logo, knappen, fire grupper efter emne og ©-linjen. Under 1000 px åbnes grupperne med et tryk.
   Sproget følger lang.js; sider uden lang.js (systemdokumenterne) er på dansk.
   Listerne er de fælles fra data/topbjaelke.json i samme rækkefølge (../SPEC-navigation-og-layout.md, Menuens og sidefodens
   indhold); adresserne skrives med / foran, fordi siderne ligger på www.kontraktbridge.dk. */
(function () {
  // Under 1000 px er grupperne foldet sammen; fra 1000 px står de åbne som kolonner. Uden JavaScript er alt åbent.
  function fold(rod) {
    var grupper = rod.querySelectorAll('details');
    if (!grupper.length || !window.matchMedia) return;
    var bred = window.matchMedia('(min-width:1000px)');
    function saet() {
      grupper.forEach(function (d) { d.open = bred.matches; d.querySelector('summary').tabIndex = bred.matches ? -1 : 0; });
    }
    saet();
    bred.addEventListener('change', saet);
  }
  // ©-linjens år: udgivelsesåret 2026 til og med i år, så linjen ikke skal rettes ved nytår.
  var nu = new Date().getFullYear();
  var AAR = nu > 2026 ? '2026–' + nu : '2026';
  // Forsiden, Bridgeordbog og Scoring har sidefoden i siden selv og bruger kun foldningen og årstallet herfra.
  var fast = document.querySelector('footer.footer');
  if (fast) {
    fold(fast);
    var linje = fast.querySelector('.legal');
    if (linje) linje.firstChild.nodeValue = '© ' + AAR + ' Frank Pedersen';
  }
  var el = document.getElementById('sidefod');
  if (!el) return;
  var EN = window.LANG === 'en';
  function t(da, en) { return EN ? en : da; }

  // Reglerne har #sidefod foran, så systemdokumenternes egne regler for h2, p, ul, li og a ikke slår igennem.
  // Målene følger skalaen i docs/DESIGN.md; grænsen er 1000 px. Værdierne efter kommaet er til sider uden tokens.css.
  var css = ''
    + '#sidefod{box-sizing:border-box;max-width:var(--sg-side-bred,1200px);margin:var(--sg-space-3xl,48px) auto var(--sg-space-xl,24px);padding:0 var(--sg-space-xl,24px);'
    + 'font-family:var(--sg-sans,Inter,system-ui,sans-serif);font-size:14px;line-height:20px;letter-spacing:normal;text-align:left}'
    + '#sidefod .sf{display:flex;flex-direction:column;gap:var(--sg-space-xl,24px);padding:var(--sg-space-xl,24px);background:var(--sg-ink,#1a1a1a);color:var(--sg-canvas-soft,#f2f3f4);border-radius:var(--sg-radius-xl,24px)}'
    + '#sidefod .sf-top{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-start;gap:var(--sg-space-xl,24px)}'
    + '#sidefod .sf-om{display:flex;flex-direction:column;align-items:flex-start;gap:var(--sg-space-md,12px)}'
    + '#sidefod .sf-navn{display:inline-flex;align-items:center;gap:var(--sg-space-sm,8px);min-height:44px;font-family:var(--sg-display,Manrope,Inter,system-ui,sans-serif);font-weight:800;font-size:18px;line-height:1;letter-spacing:-.01em;color:#fff;text-decoration:none}'
    + '#sidefod .sf-logo{display:inline-flex;align-items:center;justify-content:center;flex:none;width:32px;height:32px;border-radius:var(--sg-radius-sm,8px);background:var(--sg-primary,#ff9f4a);color:var(--sg-ink,#1a1a1a);font-size:12px;line-height:1;letter-spacing:-.02em}'
    + '#sidefod .sf-kolonner{display:flex;flex-wrap:wrap;gap:var(--sg-space-xl,24px) var(--sg-space-2xl,32px)}'
    + '#sidefod details{margin:0;padding:0;border:0;background:none}'
    + '#sidefod summary{margin:0 0 var(--sg-space-xs,4px);padding:0;font-size:14px;list-style:none;pointer-events:none}'
    + '#sidefod summary::-webkit-details-marker{display:none}'
    + '#sidefod h2.kb-foot-title{margin:0;padding:0;border:0;font-family:inherit;font-size:14px;line-height:20px;font-weight:600;letter-spacing:normal;text-transform:none;color:#c9cdd2}'
    + '#sidefod h2::before,#sidefod h2::after,#sidefod li::before,#sidefod li::after{content:none}'
    + '#sidefod ul{margin:0;padding:0;list-style:none}'
    + '#sidefod li{margin:0;padding:0;font-size:14px;line-height:20px}'
    + '#sidefod a{color:#fff;font-weight:400;text-decoration:underline;text-decoration-color:rgba(255,255,255,.35);text-underline-offset:4px}'
    + '#sidefod li a{display:flex;align-items:center;min-height:44px}'
    + '#sidefod a:hover{color:var(--sg-primary-active,#ffc48f);text-decoration-color:currentColor}'
    + '#sidefod a.sf-navn{text-decoration:none;font-weight:800}'
    + '#sidefod a.sf-knap{display:inline-flex;align-items:center;min-height:44px;padding:0 var(--sg-space-lg,16px);border-radius:var(--sg-radius-pill,9999px);background:var(--sg-primary,#ff9f4a);color:var(--sg-ink,#1a1a1a);font-weight:600;text-decoration:none;white-space:nowrap}'
    + '#sidefod a.sf-knap:hover{background:#ffb46e;color:var(--sg-ink,#1a1a1a)}'
    + '#sidefod a:focus-visible,#sidefod summary:focus-visible{outline:2px solid var(--sg-primary,#ff9f4a);outline-offset:2px;border-radius:4px}'
    + '#sidefod .sf-legal{padding-top:var(--sg-space-lg,16px);border-top:1px solid var(--sg-body,#4a4a4a);font-size:12px;line-height:16px;color:#c9cdd2}'
    + '@media (max-width:999px){#sidefod{padding:0 var(--sg-space-lg,16px)}'
    + '#sidefod .sf{gap:var(--sg-space-lg,16px);padding:var(--sg-space-lg,16px)}'
    + '#sidefod .sf-top{flex-direction:column;align-items:stretch;gap:var(--sg-space-lg,16px)}'
    + '#sidefod .sf-om{flex-direction:row;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:var(--sg-space-sm,8px) var(--sg-space-md,12px)}'
    + '#sidefod .sf-navn{font-size:16px}'
    + '#sidefod a.sf-knap{padding:0 var(--sg-space-md,12px)}'
    + '#sidefod .sf-kolonner{flex-direction:column;gap:0}'
    + '#sidefod .sf-kol{border-top:1px solid var(--sg-body,#4a4a4a)}'
    + '#sidefod summary{display:flex;align-items:center;justify-content:space-between;min-height:48px;margin:0;cursor:pointer;pointer-events:auto}'
    + '#sidefod summary::after{content:"";box-sizing:border-box;width:8px;height:8px;margin-right:var(--sg-space-xs,4px);border:solid currentColor;border-width:0 2px 2px 0;transform:translateY(-2px) rotate(45deg)}'
    + '#sidefod details[open] summary::after{transform:translateY(2px) rotate(225deg)}'
    + '#sidefod h2.kb-foot-title{font-size:16px;line-height:24px;color:var(--sg-canvas-soft,#f2f3f4)}'
    + '#sidefod ul{padding-bottom:var(--sg-space-sm,8px)}'
    + '}'
    + '@media print{#sidefod{display:none}}';
  var style = document.createElement('style');
  style.id = 'sidefod-stil';
  style.textContent = css;
  document.head.appendChild(style);

  function link(href, da, en) { return '<li><a href="' + href + '">' + t(da, en) + '</a></li>'; }
  function kolonne(id, da, en, links) {
    return '<nav class="sf-kol" aria-labelledby="sf-' + id + '"><details open><summary><h2 class="kb-foot-title" id="sf-' + id + '">' + t(da, en) + '</h2></summary>'
      + '<ul>' + links + '</ul></details></nav>';
  }
  el.innerHTML = '<div class="sf"><div class="sf-top">'
    + '<div class="sf-om">'
    +   '<a class="sf-navn" href="https://www.kontraktbridge.dk/"><span class="sf-logo" aria-hidden="true">7NT</span>Kontraktbridge</a>'
    +   '<a class="sf-knap" href="https://www.kontraktbridge.dk/om-mig/">' + t('Om mig og kontakt', 'About me and contact') + '</a>'
    + '</div>'
    + '<div class="sf-kolonner">'
    +   kolonne('meldinger', 'Meldinger', 'Bidding',
          link('/konventionstraener/', 'Konventionstræner', 'Convention trainer')
        + link('/konventionstraener/meldebord/', 'Meldebordet', 'The bidding table')
        + link('/konventionstraener/systembygger/', 'Systembygger', 'System builder')
        + link('/fordelingstraeneren/#haandevaluering', 'Håndevaluering', 'Hand evaluation')
        + link('/konventionstraener/grundsystemer/', 'Grundsystemer', 'Basic systems')
        + link('/konventionstraener/delkontrakten/', 'Delkontrakten', 'Part scores'))
    +   kolonne('spil', 'Spilføring og modspil', 'Play and defence',
          link('/fordelingstraeneren/#farvebehandling', 'Farvebehandling', 'Suit combinations')
        + link('/fordelingstraeneren/#spilplan', 'Spilplan', 'Game plan')
        + link('/fordelingstraeneren/#modspil', 'Modspil', 'Defence'))
    +   kolonne('optaelling', 'Optælling og regler', 'Counting and laws',
          link('/fordelingstraeneren/#fordeling', 'Fordeling', 'Distribution')
        + link('/fordelingstraeneren/#pointregnskab', 'Pointregnskab', 'Point count')
        + link('/bridgelove/', 'Bridgelove', 'Laws of bridge'))
    +   kolonne('opslag', 'Analyse og opslag', 'Analysis and reference',
          link('/postmortem/', 'Post Mortem', 'Post Mortem')
        + link('/fordelingstraeneren/#analyse', 'Farvebehandling – Analyse', 'Suit analysis')
        + link('/ordbog/', 'Bridgeordbog', 'Bridge dictionary')
        + link('/scoring/', 'Scoring i bridge', 'Scoring in bridge'))
    + '</div></div>'
    + '<div class="sf-legal">© ' + AAR + ' Frank Pedersen. ' + t('Alle rettigheder forbeholdes', 'All rights reserved') + '</div></div>';
  fold(el);
})();
