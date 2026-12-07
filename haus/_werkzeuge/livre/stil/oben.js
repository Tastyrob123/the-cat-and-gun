/* «To the top» je langem Bereich (Oberchat 07.12.2026, Robert: «… will ich einen Button haben, dass ich ganz oben rechts sagen kann, To-the-Top, und dann bin ich
   wieder ganz oben. Bei allen Sachen, überall in allen Tools, wo sowas ist.»). Kopie von Menus oben.js (Muster für alle Werkzeuge), Teil «Seite»:
   - Lange Bereiche im Brand book: die Seite jeder Ansicht (Overview, Photos, Colours, Logo & files) und der Style guide (eigene Seite, dieselbe Datei über stil_bau.py).
   - Oben rechts «To the top», sobald die Seite mehr als 400 px gescrollt ist; ein Klick bringt sie weich nach oben, wie der Eintrag unten links in der Seitenleiste
     (der bleibt, wie er ist, livre.js hochSieh).
   - Eigener Platz, nie über Inhalt oder einem anderen Knopf (wechsel/ZURUECK.md Regel 1, Prüfpunkt 47): Kopfleiste, die beim Scrollen oben stehen bleibt, deckend,
     über der Spalte des Inhalts neben der Seitenleiste; links der Name des Bereichs. Wo die Kopfleiste am Handy steht (#kopf, bis 900 px), bleibt der Knopf dort
     (livre.js kopf, li-mkopf__hoch). Offenes Fenster (Fotos): dort keine Leiste.
   - Am Handy nur der Pfeil (oben.css). */
(function () {
  var D = document, AB = 400, TITEL = (D.currentScript && D.currentScript.getAttribute('data-titel')) || '';
  var PFEIL = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg>';
  function sichtbar(e) { return !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden'; }
  function imBild(e) { if (!sichtbar(e)) return false; var r = e.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; }

  var leiste = D.createElement('div'), titel = D.createElement('span'), kn = D.createElement('button');
  leiste.className = 'cg-hochleiste'; leiste.setAttribute('role', 'region'); leiste.setAttribute('aria-label', 'To the top');
  titel.className = 'cg-hochleiste__t';
  kn.type = 'button'; kn.className = 'cg-oben-kn'; kn.title = 'To the top'; kn.setAttribute('aria-label', 'To the top'); kn.innerHTML = PFEIL + '<span>To the top</span>';
  leiste.appendChild(titel); leiste.appendChild(kn);
  kn.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); });

  function seite() {
    if (!leiste.isConnected) { if (!D.body) return; D.body.appendChild(leiste); }
    var m = D.getElementById('haupt') || D.querySelector('main');
    var an = window.scrollY > AB && !!m && !imBild(D.getElementById('kopf')) && ![].some.call(D.querySelectorAll('[aria-modal="true"]'), sichtbar);
    if (an) { var r = m.getBoundingClientRect(); leiste.style.left = Math.round(r.left) + 'px'; leiste.style.width = Math.round(r.width) + 'px';
      var a = D.querySelector('.dx-tabs .dx-an'), t = a ? a.textContent.replace(/\s+/g, ' ').trim() : TITEL; if (titel.textContent !== t) titel.textContent = t; }
    if (leiste.classList.contains('da') !== an) { leiste.classList.toggle('da', an); leiste.inert = !an; }
  }

  var rf = 0;
  function bald() { if (!rf) rf = requestAnimationFrame(function () { rf = 0; seite(); }); }
  addEventListener('scroll', bald, { passive: true });
  addEventListener('resize', bald); addEventListener('hashchange', bald); addEventListener('popstate', bald);
  D.addEventListener('click', function () { setTimeout(bald, 60); }, true);   /* Fenster auf und zu, Reiterwechsel ohne Scrollen */
  leiste.inert = true;
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', bald); else bald();
})();
