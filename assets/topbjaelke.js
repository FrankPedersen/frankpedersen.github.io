/* Den fælles topbjælke på www.kontraktbridge.dk (../SPEC-navigation-og-layout.md, Topbjælken). Kilden er
   Forside/assets/topbjaelke.js; Konventionstræneren har en kopi byte for byte. Siden har et tomt element med
   id="topbjaelke" og henter scriptet lige efter det:
     data-sektion="ordbog"   sektionen i tools/topbjaelke.json (navnet efter "/", den aktive gruppe og det aktive punkt)
     data-under              siden er en underskærm: sektionen er et link i brødkrummen og siden selv det sidste led
     data-side               sidens navn på dansk (data-side-en på engelsk), det sidste led på en underskærm
     data-sprog              siden findes på engelsk: sprogknappen vises, og sproget læses under lang i localStorage
                             (?lang=en og ?lang=da går forud for det gemte valg, og window.LANG for begge, når
                             siden selv har sat det)
   Stilen står i topbjaelke.css. Forsiden har elementet inde i det mørke topbånd og giver det selv sin baggrund.
   Listerne står kun i tools/topbjaelke.json; node tools/tjek_topbjaelke.mjs --skriv lægger dem ind herunder. */
(function () {
  var DATA = /* topbjaelke.json START */{"om":"Kilden til den fælles topbjælke, menuen og sidefodens lister på hele www.kontraktbridge.dk (../SPEC-navigation-og-layout.md, Menuens og sidefodens indhold). Kopierne står i Konventionstræner/data/, Fordelingstræneren/src/ui/ og Postmortem/src/ og skal være byte for byte som denne fil; assets/topbjaelke.js har dataene indlejret. node tools/tjek_topbjaelke.mjs tjekker begge dele, og --skriv lægger filen ind i scriptet.","grupper":{"traenere":{"da":"Trænere","en":"Trainers"},"opslag":{"da":"Opslag","en":"Reference","fod":{"da":"Analyse og opslag","en":"Analysis and reference"}}},"omraader":[{"id":"meldinger","navn":{"da":"Meldinger","en":"Bidding"}},{"id":"spil","navn":{"da":"Spilføring og modspil","en":"Play and defence"}},{"id":"optaelling","navn":{"da":"Optælling og regler","en":"Counting and laws"}}],"traenere":[{"id":"konventionstraener","navn":{"da":"Konventionstræner","en":"Convention trainer"},"omraade":"meldinger","href":"/konventionstraener/"},{"id":"meldebord","navn":{"da":"Meldebordet","en":"The bidding table"},"omraade":"meldinger","href":"/konventionstraener/meldebord/"},{"id":"systembygger","navn":{"da":"Systembygger","en":"System builder"},"omraade":"meldinger","href":"/konventionstraener/systembygger/"},{"id":"haandevaluering","navn":{"da":"Håndevaluering","en":"Hand evaluation"},"omraade":"meldinger","href":"/fordelingstraeneren/#haandevaluering"},{"id":"grundsystemer","navn":{"da":"Grundsystemer","en":"Basic systems"},"omraade":"meldinger","href":"/konventionstraener/grundsystemer/"},{"id":"delkontrakten","navn":{"da":"Delkontrakten","en":"Part scores"},"omraade":"meldinger","href":"/konventionstraener/delkontrakten/"},{"id":"farvebehandling","navn":{"da":"Farvebehandling","en":"Suit combinations"},"omraade":"spil","href":"/fordelingstraeneren/#farvebehandling"},{"id":"spilplan","navn":{"da":"Spilplan","en":"Game plan"},"omraade":"spil","href":"/fordelingstraeneren/#spilplan"},{"id":"modspil","navn":{"da":"Modspil","en":"Defence"},"omraade":"spil","href":"/fordelingstraeneren/#modspil"},{"id":"fordeling","navn":{"da":"Fordeling","en":"Distribution"},"omraade":"optaelling","href":"/fordelingstraeneren/#fordeling"},{"id":"pointregnskab","navn":{"da":"Pointregnskab","en":"Point count"},"omraade":"optaelling","href":"/fordelingstraeneren/#pointregnskab"},{"id":"bridgelove","navn":{"da":"Bridgelove","en":"Laws of bridge"},"omraade":"optaelling","href":"/bridgelove/"}],"oversigt":{"id":"oversigt","navn":{"da":"Oversigt med dagens status →","en":"Overview with today's status →"},"href":"/fordelingstraeneren/"},"opslag":[{"id":"postmortem","navn":{"da":"Post Mortem","en":"Post Mortem"},"href":"/postmortem/"},{"id":"analyse","navn":{"da":"Farvebehandling – Analyse","en":"Suit analysis"},"href":"/fordelingstraeneren/#analyse"},{"id":"ordbog","navn":{"da":"Bridgeordbog","en":"Bridge dictionary"},"href":"/ordbog/"},{"id":"scoring","navn":{"da":"Scoring i bridge","en":"Scoring in bridge"},"href":"/scoring/"}],"omMig":{"id":"om-mig","navn":{"da":"Om mig og kontakt","en":"About me and contact"},"href":"/om-mig/"},"sektioner":{"forside":{"navn":null,"href":"/","gruppe":null,"punkt":null},"besoegstal":{"navn":{"da":"Besøgstal","en":"Visitor numbers"},"href":"/admin/","gruppe":null,"punkt":null},"om-mig":{"navn":{"da":"Om mig","en":"About me"},"href":"/om-mig/","gruppe":null,"punkt":"om-mig"},"ordbog":{"navn":{"da":"Bridgeordbog","en":"Bridge dictionary"},"href":"/ordbog/","gruppe":"opslag","punkt":"ordbog"},"scoring":{"navn":{"da":"Scoring i bridge","en":"Scoring in bridge"},"href":"/scoring/","gruppe":"opslag","punkt":"scoring"},"konventionstraener":{"navn":{"da":"Konventionstræner","en":"Convention trainer"},"href":"/konventionstraener/","gruppe":"traenere","punkt":"konventionstraener"},"traenere":{"navn":{"da":"Trænere","en":"Trainers"},"href":"/fordelingstraeneren/","gruppe":"traenere","punkt":"oversigt"},"fordeling":{"navn":{"da":"Fordeling","en":"Distribution"},"href":"/fordelingstraeneren/#fordeling","foraelder":"traenere","gruppe":"traenere","punkt":"fordeling"},"pointregnskab":{"navn":{"da":"Pointregnskab","en":"Point count"},"href":"/fordelingstraeneren/#pointregnskab","foraelder":"traenere","gruppe":"traenere","punkt":"pointregnskab"},"farvebehandling":{"navn":{"da":"Farvebehandling","en":"Suit combinations"},"href":"/fordelingstraeneren/#farvebehandling","foraelder":"traenere","gruppe":"traenere","punkt":"farvebehandling"},"spilplan":{"navn":{"da":"Spilplan","en":"Game plan"},"href":"/fordelingstraeneren/#spilplan","foraelder":"traenere","gruppe":"traenere","punkt":"spilplan"},"analyse":{"navn":{"da":"Farvebehandling – Analyse","en":"Suit analysis"},"href":"/fordelingstraeneren/#analyse","foraelder":"traenere","gruppe":"opslag","punkt":"analyse"},"modspil":{"navn":{"da":"Modspil","en":"Defence"},"href":"/fordelingstraeneren/#modspil","foraelder":"traenere","gruppe":"traenere","punkt":"modspil"},"haandevaluering":{"navn":{"da":"Håndevaluering","en":"Hand evaluation"},"href":"/fordelingstraeneren/#haandevaluering","foraelder":"traenere","gruppe":"traenere","punkt":"haandevaluering"},"postmortem":{"navn":{"da":"Post Mortem","en":"Post Mortem"},"href":"/postmortem/","gruppe":"opslag","punkt":"postmortem"},"meldebord":{"navn":{"da":"Meldebordet","en":"The bidding table"},"href":"/konventionstraener/meldebord/","foraelder":"konventionstraener","gruppe":"traenere","punkt":"meldebord"},"systembygger":{"navn":{"da":"Systembygger","en":"System builder"},"href":"/konventionstraener/systembygger/","foraelder":"konventionstraener","gruppe":"traenere","punkt":"systembygger"},"grundsystemer":{"navn":{"da":"Grundsystemer","en":"Basic systems"},"href":"/konventionstraener/grundsystemer/","foraelder":"konventionstraener","gruppe":"traenere","punkt":"grundsystemer"},"delkontrakten":{"navn":{"da":"Delkontrakten","en":"Part scores"},"href":"/konventionstraener/delkontrakten/","foraelder":"konventionstraener","gruppe":"traenere","punkt":"delkontrakten"},"bridgelove":{"navn":{"da":"Bridgelove","en":"Laws of bridge"},"href":"/bridgelove/","gruppe":"traenere","punkt":"bridgelove"}},"tekster":{"hovedmenu":{"da":"Hovedmenu","en":"Main menu"},"braedkrumme":{"da":"Brødkrumme","en":"Breadcrumb"},"aabnMenu":{"da":"Åbn menuen","en":"Open the menu"},"lukMenu":{"da":"Luk menuen","en":"Close the menu"},"menu":{"da":"Menu","en":"Menu"},"sprog":{"da":"English","en":"Dansk"}}}/* topbjaelke.json SLUT */;

  function start() {
    var rod = document.getElementById('topbjaelke');
    if (!rod || rod.getAttribute('data-tb') === 'klar') return;
    rod.setAttribute('data-tb', 'klar');

    var medSprog = rod.hasAttribute('data-sprog');
    var lang = 'da';
    if (medSprog) {
      if (window.LANG === 'en' || window.LANG === 'da') lang = window.LANG;
      else {
        try { if (localStorage.getItem('lang') === 'en') lang = 'en'; } catch (e) {}
        var q = new URLSearchParams(location.search).get('lang');
        if (q === 'en' || q === 'da') lang = q;
      }
    }
    function t(o) { return o ? o[lang] : ''; }
    function esc(s) {
      return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    var sektion = DATA.sektioner[rod.getAttribute('data-sektion')] || DATA.sektioner.forside;
    var under = rod.hasAttribute('data-under');
    var aktivGruppe = sektion.gruppe;
    var aktivPunkt = sektion.punkt;

    function current(punkt, vaerdi) { return punkt.id === aktivPunkt ? ' aria-current="' + vaerdi + '"' : ''; }
    function punktUdenUnder(p, klasse) {
      return '<a' + (klasse ? ' class="' + klasse + '"' : '') + ' href="' + esc(p.href) + '"' + current(p, 'page') + '>' + esc(t(p.navn)) + '</a>';
    }
    var BRAND = '<a class="tb-brand" href="/" aria-label="7NT Kontraktbridge"><span class="tb-logo" aria-hidden="true">7NT</span> '
      + '<span class="tb-navn">Kontraktbridge</span></a>';
    var BURGER = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#f2f3f4" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>';
    var KRYDS = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#1a1a1a" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
    // Flaget på sprogknappen viser det sprog, der skiftes til: et delt amerikansk og britisk flag ved English og Dannebrog
    // ved Dansk (Franks valg 30. december 2026). Tegnet som SVG, fordi flag-emojier vises som bogstaver i Windows.
    var FLAG_US = '<rect width="60" height="40" fill="#fff"/><path fill="#B22234" d="M0 0.00h60v3.08H0zM0 6.15h60v3.08H0zM0 12.31h60v3.08H0zM0 18.46h60v3.08H0zM0 24.62h60v3.08H0zM0 30.77h60v3.08H0zM0 36.92h60v3.08H0z"/><rect width="30" height="21.54" fill="#3C3B6E"/><path stroke="#fff" stroke-width="2.6" stroke-linecap="round" d="M3 3h0M9 3h0M15 3h0M21 3h0M27 3h0M6 8.2h0M12 8.2h0M18 8.2h0M24 8.2h0M30 8.2h0M3 13.4h0M9 13.4h0M15 13.4h0M21 13.4h0M27 13.4h0M6 18.6h0M12 18.6h0M18 18.6h0M24 18.6h0M30 18.6h0"/>';
    var FLAG_UK = '<rect width="60" height="40" fill="#012169"/><path d="M0 0L60 40M60 0L0 40" stroke="#fff" stroke-width="8"/><path d="M0 0L60 40M60 0L0 40" stroke="#C8102E" stroke-width="3"/><path d="M30 0V40M0 20H60" stroke="#fff" stroke-width="13"/><path d="M30 0V40M0 20H60" stroke="#C8102E" stroke-width="8"/>';
    var FLAG_DK = '<rect width="60" height="40" fill="#C8102E"/><path d="M22 0V40M0 20H60" stroke="#fff" stroke-width="7"/>';
    function flag(id) {
      var indhold = lang === 'en' ? FLAG_DK
        : FLAG_US + '<clipPath id="' + id + '-uk"><path d="M60 0V40H0z"/></clipPath><g clip-path="url(#' + id + '-uk)">' + FLAG_UK + '</g>'
          + '<path d="M60 0L0 40" stroke="#fff" stroke-width="2"/>';
      return '<svg class="tb-flag" viewBox="0 0 60 40" width="24" height="16" aria-hidden="true" focusable="false">' + indhold + '</svg>';
    }
    function sprogknap(id) {
      return medSprog ? '<button class="tb-lang" id="' + id + '" type="button" lang="' + (lang === 'en' ? 'da' : 'en') + '">' + flag(id) + '<span>' + esc(t(DATA.tekster.sprog)) + '</span></button>' : '';
    }
    function gruppe(id, indhold) {
      return '<div class="tb-gruppe"><button class="tb-knap" type="button" aria-expanded="false" aria-controls="tb-panel-' + id + '"'
        + (aktivGruppe === id ? ' aria-current="true"' : '') + '>' + esc(t(DATA.grupper[id])) + '<span class="tb-pil" aria-hidden="true">▾</span></button>'
        + '<div class="tb-panel tb-panel-' + id + '" id="tb-panel-' + id + '" hidden>' + indhold + '</div></div>';
    }

    // Brødkrummen i bjælken: logoet og Kontraktbridge, nærmeste forælder som link og den aktuelle side (aria-current="page").
    // På en underskærm er forælderen sektionen og den aktuelle side data-side (data-side-en på engelsk); ellers er den
    // aktuelle side sektionen selv, og forælderen står i sektionens foraelder (fx Trænere over Modspil).
    var sideNavn = lang === 'en' && rod.getAttribute('data-side-en') ? rod.getAttribute('data-side-en') : rod.getAttribute('data-side');
    var foraelder = null;
    var nu = sektion.navn ? t(sektion.navn) : '';
    if (under && sideNavn) { foraelder = sektion; nu = sideNavn; }
    else if (sektion.foraelder) foraelder = DATA.sektioner[sektion.foraelder];
    // ♥ og ♦ i sidens navn er røde, i den lyse røde fra mørk tilstand, så de kan læses på sort.
    function kulør(s) { return esc(s).replace(/[♥♦]/g, '<span class="tb-rod">$&</span>'); }
    var venstre = '<li class="tb-led">' + BRAND + '</li>';
    if (foraelder) {
      venstre += '<li class="tb-led tb-led-foraelder"><span class="tb-skille" aria-hidden="true">/</span>'
        + '<a class="tb-sektion" href="' + esc(foraelder.href) + '">' + kulør(t(foraelder.navn)) + '</a></li>';
    }
    if (nu) {
      venstre += '<li class="tb-led tb-led-nu"><span class="tb-skille" aria-hidden="true">/</span>'
        + '<span class="tb-sektion" aria-current="page">' + kulør(nu) + '</span></li>';
    }
    // Trænerne står efter emne (omraader i topbjaelke.json), hvert med sin overskrift.
    function iOmraade(o) { return DATA.traenere.filter(function (p) { return p.omraade === o.id; }); }
    var traenere = DATA.omraader.map(function (o) {
      return '<div class="tb-omraade" id="tb-omraade-' + o.id + '">' + esc(t(o.navn)) + '</div>'
        + '<ul class="tb-liste" aria-labelledby="tb-omraade-' + o.id + '">' + iOmraade(o).map(function (p) { return '<li>' + punktUdenUnder(p) + '</li>'; }).join('') + '</ul>';
    }).join('')
      + '<div class="tb-panel-fod">' + punktUdenUnder(DATA.oversigt, 'tb-oversigt') + '</div>';
    var opslag = '<ul class="tb-liste tb-lille">' + DATA.opslag.map(function (p) { return '<li>' + punktUdenUnder(p) + '</li>'; }).join('') + '</ul>';

    rod.innerHTML = '<nav class="tb-bar" aria-label="' + esc(t(DATA.tekster.hovedmenu)) + '">'
      + '<nav class="tb-venstre" aria-label="' + esc(t(DATA.tekster.braedkrumme)) + '"><ol class="tb-krumme">' + venstre + '</ol></nav>'
      + '<div class="tb-hoejre">' + gruppe('traenere', traenere) + gruppe('opslag', opslag)
      + punktUdenUnder(DATA.omMig, 'tb-om') + sprogknap('langBtn')
      + '<button class="tb-burger" type="button" aria-label="' + esc(t(DATA.tekster.aabnMenu)) + '" aria-expanded="false" aria-controls="tb-menu">' + BURGER + '</button>'
      + '</div></nav>';

    // Burgerens menu-dialog under 1000 px: begge grupper, Om mig og kontakt og sprogknappen øverst ved luk-knappen.
    var bag = document.createElement('div');
    bag.className = 'tb-bag';
    bag.hidden = true;
    var menu = document.createElement('div');
    menu.className = 'tb-menu';
    menu.id = 'tb-menu';
    menu.hidden = true;
    menu.setAttribute('role', 'dialog');
    menu.setAttribute('aria-modal', 'true');
    menu.setAttribute('aria-label', t(DATA.tekster.menu));
    menu.innerHTML = '<div class="tb-menu-top">' + BRAND + '<div class="tb-menu-knapper">' + sprogknap('langBtnMenu')
      + '<button class="tb-luk" id="tb-luk" type="button" aria-label="' + esc(t(DATA.tekster.lukMenu)) + '">' + KRYDS + '</button></div></div>'
      + '<nav class="tb-menu-gruppe" aria-labelledby="tb-menu-traenere"><div class="tb-menu-titel" id="tb-menu-traenere">' + esc(t(DATA.grupper.traenere)) + '</div>'
      + DATA.omraader.map(function (o) {
        return '<div class="tb-omraade">' + esc(t(o.navn)) + '</div>' + iOmraade(o).map(function (p) { return punktUdenUnder(p); }).join('');
      }).join('') + punktUdenUnder(DATA.oversigt, 'tb-oversigt') + '</nav>'
      + '<nav class="tb-menu-gruppe tb-lille" aria-labelledby="tb-menu-opslag"><div class="tb-menu-titel" id="tb-menu-opslag">' + esc(t(DATA.grupper.opslag)) + '</div>'
      + DATA.opslag.map(function (p) { return punktUdenUnder(p); }).join('') + '</nav>'
      + '<div class="tb-menu-bund">' + punktUdenUnder(DATA.omMig, 'tb-menu-om') + '</div>';
    document.body.appendChild(bag);
    document.body.appendChild(menu);

    // Sproget: valget gemmes under lang, så det følger med på hele sitet, og siden vises igen på det andet sprog.
    [document.getElementById('langBtn'), document.getElementById('langBtnMenu')].forEach(function (knap) {
      if (!knap) return;
      knap.addEventListener('click', function () {
        var ny = lang === 'en' ? 'da' : 'en';
        var u = new URL(location.href);
        u.searchParams.delete('lang');
        try { localStorage.setItem('lang', ny); } catch (e) { u.searchParams.set('lang', ny); }
        if (u.href === location.href) location.reload(); else location.href = u.href;
      });
    });

    // Panelerne Trænere og Opslag: klik, Enter og mellemrum åbner (knappens egen opførsel), aldrig hover alene. Esc, et
    // klik uden for og et valg lukker, og fokus går tilbage til knappen.
    var aabent = null;
    function lukPanel(fokus) {
      if (!aabent) return;
      var knap = aabent.knap;
      aabent.panel.hidden = true;
      knap.setAttribute('aria-expanded', 'false');
      aabent = null;
      if (fokus) knap.focus();
    }
    [].forEach.call(rod.querySelectorAll('.tb-knap'), function (knap) {
      var panel = document.getElementById(knap.getAttribute('aria-controls'));
      var g = knap.parentNode;
      knap.addEventListener('click', function () {
        if (aabent && aabent.knap === knap) { lukPanel(false); return; }
        lukPanel(false);
        panel.hidden = false;
        knap.setAttribute('aria-expanded', 'true');
        aabent = { knap: knap, panel: panel };
      });
      panel.addEventListener('click', function (e) { if (e.target.closest('a')) lukPanel(true); });
      // Flytter tastaturet fokus ud af gruppen, lukker panelet.
      g.addEventListener('focusout', function (e) {
        if (aabent && aabent.knap === knap && e.relatedTarget && !g.contains(e.relatedTarget)) lukPanel(false);
      });
    });
    document.addEventListener('click', function (e) {
      if (!aabent || aabent.knap.contains(e.target) || aabent.panel.contains(e.target)) return;
      var fokuserbar = e.target.closest && e.target.closest('a, button, input, select, textarea, summary, [tabindex]');
      lukPanel(!fokuserbar);
    });

    // Menu-dialogen: ☰ åbner, og ✕, Esc og et tryk uden for lukker. Fokus bliver i dialogen, mens den er åben.
    var burger = rod.querySelector('.tb-burger');
    var luk = menu.querySelector('.tb-luk');
    function saetMenu(aaben) {
      menu.hidden = !aaben;
      bag.hidden = !aaben;
      burger.setAttribute('aria-expanded', String(aaben));
      document.documentElement.style.overflow = aaben ? 'hidden' : '';
    }
    function lukMenu() { if (menu.hidden) return; saetMenu(false); burger.focus(); }
    burger.addEventListener('click', function () { lukPanel(false); saetMenu(true); luk.focus(); });
    luk.addEventListener('click', lukMenu);
    bag.addEventListener('click', lukMenu);
    menu.addEventListener('click', function (e) {
      var a = e.target.closest('a');
      if (a && (a.getAttribute('href') || '').indexOf('#') >= 0) lukMenu();
    });
    document.addEventListener('keydown', function (e) {
      if (!menu.hidden) {
        if (e.key === 'Escape') { e.preventDefault(); lukMenu(); return; }
        if (e.key !== 'Tab') return;
        var alle = [].filter.call(menu.querySelectorAll('a, button'), function (x) { return x.getClientRects().length > 0; });
        var foerst = alle[0], sidst = alle[alle.length - 1];
        if (!menu.contains(document.activeElement)) { e.preventDefault(); foerst.focus(); }
        else if (e.shiftKey && document.activeElement === foerst) { e.preventDefault(); sidst.focus(); }
        else if (!e.shiftKey && document.activeElement === sidst) { e.preventDefault(); foerst.focus(); }
        return;
      }
      if (e.key === 'Escape' && aabent) { e.preventDefault(); lukPanel(true); }
    });
    // Bliver vinduet bredt, er der ingen menu-dialog, og bliver det smalt, intet panel.
    if (window.matchMedia) {
      var bred = window.matchMedia('(min-width: 1000px)');
      var skift = function (m) { if (m.matches) { if (!menu.hidden) saetMenu(false); } else lukPanel(false); };
      if (bred.addEventListener) bred.addEventListener('change', skift); else if (bred.addListener) bred.addListener(skift);
    }
  }

  if (document.getElementById('topbjaelke')) start();
  else document.addEventListener('DOMContentLoaded', start);
})();

/* Besøgstal (SPEC-besoegstal.md): ét kort signal pr. side til sitets egen tæller i Azure, uden cookies. Kun sidens
   sti, hvilken træner (?k=) og henviserens værtsnavn sendes; resten af adressen kommer aldrig med. Vores egne
   automatiske tjek, andre værter, 404-siden og en browser med fravalget fra /admin/ tælles ikke.
   Fordelingstræneren og Post Mortem har samme regel i src/tael.ts. */
(function () {
  if (location.hostname !== 'www.kontraktbridge.dk' || navigator.webdriver || !navigator.sendBeacon) return;
  if (document.querySelector('[data-uden-tal]')) return;
  try { if (localStorage.getItem('tael:nej')) return; } catch (e) { /* ingen lagring: besøget tælles */ }
  var krop = { s: location.pathname, r: '' };
  var k = new URLSearchParams(location.search).get('k');
  if (k) krop.k = k;
  try { if (document.referrer) krop.r = new URL(document.referrer).hostname; } catch (e) { /* ugyldig henviser */ }
  navigator.sendBeacon('https://kontraktbridge-tal.azurewebsites.net/hit', JSON.stringify(krop));
})();
