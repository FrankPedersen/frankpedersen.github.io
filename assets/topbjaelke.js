/* Den fælles topbjælke på www.kontraktbridge.dk (../SPEC-navigation-og-layout.md, Topbjælken). Kilden er
   Forside/assets/topbjaelke.js; Konventionstræneren har en kopi byte for byte. Siden har et tomt element med
   id="topbjaelke" og henter scriptet lige efter det:
     data-sektion="ordbog"   sektionen i tools/topbjaelke.json (navnet efter "/", den aktive gruppe og det aktive punkt)
     data-under              siden er en underskærm: sektionsnavnet er et link til sektionens forside
     data-sprog              siden findes på engelsk: sprogknappen vises, og sproget læses under lang i localStorage
                             (?lang=en og ?lang=da går forud for det gemte valg, og window.LANG for begge, når
                             siden selv har sat det)
   Stilen står i topbjaelke.css. Forsiden har elementet inde i det mørke topbånd og giver det selv sin baggrund.
   Listerne står kun i tools/topbjaelke.json; node tools/tjek_topbjaelke.mjs --skriv lægger dem ind herunder. */
(function () {
  var DATA = /* topbjaelke.json START */{"om":"Kilden til den fælles topbjælke, menuen og sidefodens lister på hele www.kontraktbridge.dk (../SPEC-navigation-og-layout.md, Menuens og sidefodens indhold). Kopierne står i Konventionstræner/data/, Fordelingstræneren/src/ui/ og Postmortem/src/ og skal være byte for byte som denne fil; assets/topbjaelke.js har dataene indlejret. node tools/tjek_topbjaelke.mjs tjekker begge dele, og --skriv lægger filen ind i scriptet.","grupper":{"traenere":{"da":"Trænere","en":"Trainers"},"opslag":{"da":"Opslag","en":"Reference"}},"traenere":[{"id":"konventionstraener","navn":{"da":"Konventionstræner","en":"Convention trainer"},"under":{"da":"Meldinger","en":"Bidding"},"href":"/konventionstraener/"},{"id":"fordeling","navn":{"da":"Fordeling","en":"Distribution"},"under":{"da":"Optælling","en":"Counting"},"href":"/fordelingstraeneren/#fordeling"},{"id":"pointregnskab","navn":{"da":"Pointregnskab","en":"Point count"},"under":{"da":"Optælling","en":"Counting"},"href":"/fordelingstraeneren/#pointregnskab"},{"id":"farvebehandling","navn":{"da":"Farvebehandling","en":"Suit combinations"},"under":{"da":"Spilføring","en":"Declarer play"},"href":"/fordelingstraeneren/#farvebehandling"},{"id":"spilplan","navn":{"da":"Spilplan","en":"Game plan"},"under":{"da":"Spilføring","en":"Declarer play"},"href":"/fordelingstraeneren/#spilplan"},{"id":"haandevaluering","navn":{"da":"Håndevaluering","en":"Hand evaluation"},"under":{"da":"Vurdering","en":"Hand evaluation"},"href":"/fordelingstraeneren/#haandevaluering"},{"id":"modspil","navn":{"da":"Modspil","en":"Defence"},"under":{"da":"Udspil og markeringer","en":"Leads and signals"},"href":"/fordelingstraeneren/#modspil"},{"id":"postmortem","navn":{"da":"Post Mortem","en":"Post Mortem"},"under":{"da":"Analyse","en":"Analysis"},"href":"/postmortem/"},{"id":"bridgelove","navn":{"da":"Bridgelove","en":"Laws of bridge"},"under":{"da":"Lovene","en":"The laws"},"href":"/konventionstraener/bridgelove/"}],"oversigt":{"id":"oversigt","navn":{"da":"Oversigt med dagens status →","en":"Overview with today's status →"},"href":"/fordelingstraeneren/"},"opslag":[{"id":"analyse","navn":{"da":"Analyse","en":"Analysis"},"href":"/fordelingstraeneren/#analyse"},{"id":"ordbog","navn":{"da":"Bridgeordbog","en":"Bridge dictionary"},"href":"/ordbog/"},{"id":"scoring","navn":{"da":"Scoring i bridge","en":"Scoring in bridge"},"href":"/scoring/"},{"id":"lovene","navn":{"da":"Bridgelove","en":"Laws of bridge"},"href":"/konventionstraener/bridgelove/"}],"omMig":{"id":"om-mig","navn":{"da":"Om mig og kontakt","en":"About me and contact"},"href":"/om-mig/"},"sektioner":{"forside":{"navn":null,"href":"/","gruppe":null,"punkt":null},"om-mig":{"navn":{"da":"Om mig","en":"About me"},"href":"/om-mig/","gruppe":null,"punkt":"om-mig"},"ordbog":{"navn":{"da":"Bridgeordbog","en":"Bridge dictionary"},"href":"/ordbog/","gruppe":"opslag","punkt":"ordbog"},"scoring":{"navn":{"da":"Scoring i bridge","en":"Scoring in bridge"},"href":"/scoring/","gruppe":"opslag","punkt":"scoring"},"konventionstraener":{"navn":{"da":"Konventionstræner","en":"Convention trainer"},"href":"/konventionstraener/","gruppe":"traenere","punkt":"konventionstraener"},"traenere":{"navn":{"da":"Trænere","en":"Trainers"},"href":"/fordelingstraeneren/","gruppe":"traenere","punkt":"oversigt"},"fordeling":{"navn":{"da":"Fordeling","en":"Distribution"},"href":"/fordelingstraeneren/#fordeling","gruppe":"traenere","punkt":"fordeling"},"pointregnskab":{"navn":{"da":"Pointregnskab","en":"Point count"},"href":"/fordelingstraeneren/#pointregnskab","gruppe":"traenere","punkt":"pointregnskab"},"farvebehandling":{"navn":{"da":"Farvebehandling","en":"Suit combinations"},"href":"/fordelingstraeneren/#farvebehandling","gruppe":"traenere","punkt":"farvebehandling"},"spilplan":{"navn":{"da":"Spilplan","en":"Game plan"},"href":"/fordelingstraeneren/#spilplan","gruppe":"traenere","punkt":"spilplan"},"analyse":{"navn":{"da":"Analyse","en":"Analysis"},"href":"/fordelingstraeneren/#analyse","gruppe":"opslag","punkt":"analyse"},"modspil":{"navn":{"da":"Modspil","en":"Defence"},"href":"/fordelingstraeneren/#modspil","gruppe":"traenere","punkt":"modspil"},"haandevaluering":{"navn":{"da":"Håndevaluering","en":"Hand evaluation"},"href":"/fordelingstraeneren/#haandevaluering","gruppe":"traenere","punkt":"haandevaluering"},"postmortem":{"navn":{"da":"Post Mortem","en":"Post Mortem"},"href":"/postmortem/","gruppe":"traenere","punkt":"postmortem"},"bridgelove":{"navn":{"da":"Bridgelove","en":"Laws of bridge"},"href":"/konventionstraener/bridgelove/","gruppe":"traenere","punkt":"bridgelove"}},"tekster":{"hovedmenu":{"da":"Hovedmenu","en":"Main menu"},"aabnMenu":{"da":"Åbn menuen","en":"Open the menu"},"lukMenu":{"da":"Luk menuen","en":"Close the menu"},"menu":{"da":"Menu","en":"Menu"},"sprog":{"da":"English","en":"Dansk"}}}/* topbjaelke.json SLUT */;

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
    function punktMedUnder(p) {
      return '<a href="' + esc(p.href) + '"' + current(p, 'page') + '><b>' + esc(t(p.navn)) + '</b><span>' + esc(t(p.under)) + '</span></a>';
    }
    function punktUdenUnder(p, klasse) {
      return '<a' + (klasse ? ' class="' + klasse + '"' : '') + ' href="' + esc(p.href) + '"' + current(p, 'page') + '>' + esc(t(p.navn)) + '</a>';
    }
    var BRAND = '<a class="tb-brand" href="/" aria-label="Kontraktbridge"><span class="tb-logo" aria-hidden="true">7NT</span>'
      + '<span class="tb-navn">Kontraktbridge</span></a>';
    var BURGER = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#f2f3f4" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>';
    var KRYDS = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#1a1a1a" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
    function sprogknap(id) {
      return medSprog ? '<button class="tb-lang" id="' + id + '" type="button" lang="' + (lang === 'en' ? 'da' : 'en') + '">' + esc(t(DATA.tekster.sprog)) + '</button>' : '';
    }
    function gruppe(id, indhold) {
      return '<div class="tb-gruppe"><button class="tb-knap" type="button" aria-expanded="false" aria-controls="tb-panel-' + id + '"'
        + (aktivGruppe === id ? ' aria-current="true"' : '') + '>' + esc(t(DATA.grupper[id])) + '<span class="tb-pil" aria-hidden="true">▾</span></button>'
        + '<div class="tb-panel tb-panel-' + id + '" id="tb-panel-' + id + '" hidden>' + indhold + '</div></div>';
    }

    var venstre = BRAND;
    if (sektion.navn) {
      venstre += '<span class="tb-skille" aria-hidden="true">/</span>'
        + (under ? '<a class="tb-sektion" href="' + esc(sektion.href) + '">' + esc(t(sektion.navn)) + '</a>'
                 : '<span class="tb-sektion" aria-current="page">' + esc(t(sektion.navn)) + '</span>');
    }
    var traenere = '<ul class="tb-liste">' + DATA.traenere.map(function (p) { return '<li>' + punktMedUnder(p) + '</li>'; }).join('') + '</ul>'
      + '<div class="tb-panel-fod">' + punktUdenUnder(DATA.oversigt, 'tb-oversigt') + '</div>';
    var opslag = '<ul class="tb-liste tb-lille">' + DATA.opslag.map(function (p) { return '<li>' + punktUdenUnder(p) + '</li>'; }).join('') + '</ul>';

    rod.innerHTML = '<nav class="tb-bar" aria-label="' + esc(t(DATA.tekster.hovedmenu)) + '">'
      + '<div class="tb-venstre">' + venstre + '</div>'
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
      + DATA.traenere.map(punktMedUnder).join('') + punktUdenUnder(DATA.oversigt, 'tb-oversigt') + '</nav>'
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
