/* Brand book The Cat & Gun · von Hand, abgeleitet aus tide.js des Markenbuchs TIDE (05.12.2026), dort aus kinilaw.js
   Robert 03.12.2026: «Den Streifen oben braucht man nicht, wenn man den Streifen unten sehen kann.»
   Die Kapitel-Links in der Leiste oben sind ausgeblendet, solange die Kapitelleiste unten im Titel zu sehen ist. */
(function () {
  'use strict';
  var index = document.querySelector('.titel .index'), wurzel = document.documentElement;
  if (!index || !('IntersectionObserver' in window)) { wurzel.classList.remove('index-da'); return; }
  new IntersectionObserver(function (es) { wurzel.classList.toggle('index-da', es[0].isIntersecting); }, { rootMargin: '-72px 0px 0px 0px' }).observe(index);
})();

/* Die Kapitel-Links sind breiter als in der Vorlage: passen sie nicht neben «Ihre Auswahl», bleiben sie weg,
   damit der Knopf oben rechts immer zu sehen ist. */
(function () {
  'use strict';
  var leiste = document.querySelector('.leiste'), k = document.querySelector('.leiste__k'), wurzel = document.documentElement;
  if (!leiste || !k) return;
  var pruefe = function () {
    wurzel.classList.remove('leiste-eng');
    if (getComputedStyle(k).display === 'none') return;
    var m = leiste.querySelector('.leiste__m').getBoundingClientRect(), g = leiste.querySelector('.glanz').getBoundingClientRect();
    var platz = g.left - m.right - 48;
    wurzel.classList.toggle('leiste-eng', k.scrollWidth > platz || g.right > innerWidth);
  };
  pruefe();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(pruefe);
  addEventListener('resize', pruefe, { passive: true });
})();

/* ---------- Ansehen und Bearbeiten (Robert 03.12.2026: «dass die Seite quasi einmal so als Markenbuch ersichtlich ist … und dann
   oben in so einen Bearbeitungsmodus gehen kann. Und da kann man wirklich alles bearbeiten … anpassen und kommentieren und ändern, vorschlagen.»)
   Ansehen: das Markenbuch ohne Werkzeuge, ein Klick auf eine Farbe kopiert ihren Wert.
   Bearbeiten: Farben ändern und vorschlagen, jeden Text ändern, Bilder abwählen und dazulegen, Anmerkungen zu jedem Kapitel,
   Schriftzug, Schrift und Bilder bestätigen, «Diese Seite» und «Ihre Auswahl» mit Senden. ---------- */
(function () {
  'use strict';
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return [].slice.call((c || document).querySelectorAll(s)); };
  var W = document.documentElement;
  var LS = window.TS_SICHER ? TS_SICHER.speicher('catgun-markenbuch:') : { getItem: function () { return null; }, setItem: function () {}, removeItem: function () {} };
  var KEY = 'catgun-markenbuch:texte';
  var T = {};
  try { T = JSON.parse(LS.getItem(KEY) || '{}') || {}; } catch (e) { T = {}; }
  var esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var norm = function (t) { return String(t || '').replace(/\s+/g, ' ').trim(); };

  /* ---------- Texte, die sich ändern lassen ---------- */
  var SEL = '.titel__lead, .mk__t, .mk__lead, .k3__n b, .k3__n p, .gr__s, .her__x, .regel h3, .regel p, .satz3 h3, .satz3 p, .bau h3, .bau p, ' +
    '.fenster__s, .fenster__u, .kerbe, .pa figcaption, .sch__k dd, .rang__k h3, .rang__k p, .kontrast__k h3, .kontrast__k p, .laden small, .ende__s';
  var texte = $$(SEL).filter(function (el) { return !el.closest('#ablauf, #auswahl, .wahl, .eig, button, a'); });
  texte.forEach(function (el, i) {
    var k = 't' + i, sec = el.closest('section[id]');
    el.setAttribute('data-text', k);
    el.__alt = norm(el.textContent);
    el.__wo = sec ? ((($('.mk__kap b', sec) || {}).textContent) || sec.id) : 'Title';
    el.__sec = sec ? sec.id : 'oben';
    if (T[k] && T[k].alt === el.__alt) { el.textContent = T[k].neu; el.classList.add('geaendert'); }
    else if (T[k]) delete T[k];
    el.addEventListener('input', function () {
      var v = norm(el.textContent);
      if (v && v !== el.__alt) T[k] = { wo: el.__wo, sec: el.__sec, alt: el.__alt, neu: v }; else delete T[k];
      el.classList.toggle('geaendert', !!T[k]);
      try { LS.setItem(KEY, JSON.stringify(T)); } catch (e) {}
      liste();
    });
    el.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); el.blur(); } });
  });
  var editierbar = function (an) {
    texte.forEach(function (el) {
      if (an) { el.setAttribute('contenteditable', 'plaintext-only'); if (el.contentEditable !== 'plaintext-only') el.setAttribute('contenteditable', 'true'); el.setAttribute('spellcheck', 'false'); }
      else el.removeAttribute('contenteditable');
    });
  };
  /* Eingefügter Text kommt ohne Formatierung */
  document.addEventListener('paste', function (e) {
    var el = e.target.closest && e.target.closest('[data-text]'); if (!el || !e.clipboardData) return;
    e.preventDefault(); document.execCommand('insertText', false, e.clipboardData.getData('text/plain'));
  });

  /* ---------- Geänderte Texte unter «Ihre Auswahl» und im Zähler ---------- */
  var ul = $('[data-liste]'), z = $('[data-zaehl]'), beob = null;
  function liste() {
    if (!ul) return;
    if (beob) beob.disconnect();
    $$('.kt', ul).forEach(function (li) { li.remove(); });
    var ks = Object.keys(T);
    if (ks.length) { var leer = $('.ue__nichts', ul); if (leer) leer.remove(); }
    ks.forEach(function (k) {
      var t = T[k], li = document.createElement('li'); li.className = 'kt';
      li.innerHTML = '<span class="ue__wo">Text</span><span class="ue__was">' + esc(t.wo) + '<small>' + esc(t.neu) + '</small><small class="kt__alt">Before: ' + esc(t.alt) + '</small></span><a class="ue__hin" href="#' + esc(t.sec) + '">View</a>';
      ul.appendChild(li);
    });
    if (z) {
      var basis = parseInt(z.getAttribute('data-basis') || '0', 10) || 0, n = basis + ks.length;
      z.textContent = n; z.hidden = !n;
    }
    if (beob) beob.observe(ul, { childList: true });
  }
  if (ul && 'MutationObserver' in window) {
    beob = new MutationObserver(function () {
      if (z) z.setAttribute('data-basis', z.hidden ? '0' : (parseInt(z.textContent, 10) || 0));
      liste();
    });
    if (z) z.setAttribute('data-basis', z.hidden ? '0' : (parseInt(z.textContent, 10) || 0));
    liste();
  }
  /* «Alles zurücksetzen» nimmt auch die Texte zurück */
  document.addEventListener('click', function (e) {
    if (!e.target.closest || !e.target.closest('[data-zuruecksetzen]')) return;
    var orig = window.confirm;
    window.confirm = function (m) { var r = orig.call(window, m); if (r) { try { LS.removeItem(KEY); } catch (x) {} } window.confirm = orig; return r; };
  }, true);

  /* ---------- Beim Ansehen: ein Klick auf eine Farbe kopiert ihren Wert, der Farbwähler bleibt zu ---------- */
  document.addEventListener('click', function (e) {
    if (W.classList.contains('bearbeiten')) return;
    var f = e.target.closest && e.target.closest('.fz[data-wert]'); if (!f) return;
    e.stopPropagation(); e.preventDefault();
    var v = f.getAttribute('data-wert').toUpperCase();
    if (navigator.clipboard) navigator.clipboard.writeText(v).catch(function () {});
    f.classList.add('kopiert'); clearTimeout(f.__uhr); f.__uhr = setTimeout(function () { f.classList.remove('kopiert'); }, 1400);
  }, true);

  /* ---------- Umschalten, ohne dass die Seite springt ---------- */
  var knoepfe = $$('[data-modus]');
  var anker = function () {
    var s = $$('main > section, main > .fenster');
    for (var i = 0; i < s.length; i++) {
      if (getComputedStyle(s[i]).display === 'none') continue;
      var r = s[i].getBoundingClientRect(); if (r.bottom > 90) return { el: s[i], top: r.top };
    }
    return null;
  };
  var setze = function (an) {
    var a = anker();
    W.classList.toggle('bearbeiten', an);
    knoepfe.forEach(function (b) {
      b.setAttribute('aria-pressed', String(an));
      var sp = $('span', b);
      var ziel = sp || [].slice.call(b.childNodes).filter(function (n) { return n.nodeType === 3 && n.nodeValue.trim(); })[0];
      if (ziel) ziel.textContent = an ? 'View' : 'Edit';
    });
    editierbar(an);
    if (a) { var d = a.el.getBoundingClientRect().top - a.top; if (Math.abs(d) > 1) window.scrollTo({ top: window.scrollY + d, behavior: 'instant' }); }
    try { sessionStorage.setItem('catgun-modus', an ? '1' : ''); } catch (e) {}
    dispatchEvent(new Event('resize'));
  };
  /* Robert 05.12.2026: wer auf «Edit» klickt (auch ganz unten), kommt nach oben zur kurzen Einführung «This page», wie man das Buch bedient */
  knoepfe.forEach(function (b) { b.addEventListener('click', function () {
    var an = !W.classList.contains('bearbeiten');
    setze(an);
    var intro = document.getElementById('ablauf');
    if (an && intro) requestAnimationFrame(function () {
      window.scrollTo({ top: intro.getBoundingClientRect().top + window.scrollY, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    });
  }); });
  var war = false; try { war = sessionStorage.getItem('catgun-modus') === '1'; } catch (e) {}
  setze(war);
})();

/* ---------- Erster Blick: die Seite zeigt sich, sobald die Bilder im Titel geladen sind (höchstens 1,5 s) ---------- */
(function () {
  'use strict';
  var W = document.documentElement, bilder = [].slice.call(document.querySelectorAll('.titel img'));
  var fertig = function () { requestAnimationFrame(function () { requestAnimationFrame(function () { W.classList.remove('warte'); }); }); };
  var offen = bilder.filter(function (im) { return !im.complete; });
  if (!offen.length) return fertig();
  var n = offen.length;
  offen.forEach(function (im) { var f = function () { if (--n <= 0) fertig(); }; im.addEventListener('load', f); im.addEventListener('error', f); });
  setTimeout(fertig, 1500);
})();

/* ---------- Titel: Ebenen ziehen beim Scrollen gegeneinander (Karte langsam hoch, Bilder schneller hoch, Sticker nach unten) ---------- */
(function () {
  'use strict';
  var t = document.querySelector('.titel'); if (!t || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var uhr = 0, sichtbar = true;
  var setze = function () { uhr = 0; if (sichtbar) t.style.setProperty('--sy', Math.min(window.scrollY, t.offsetHeight)); };
  addEventListener('scroll', function () { if (!uhr) uhr = requestAnimationFrame(setze); }, { passive: true });
  if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { sichtbar = es[0].isIntersecting; }).observe(t);
  setze();
})();

/* ---------- Herkunft: Streifen einzeln, sobald sie ins Bild kommen ---------- */
(function () {
  'use strict';
  var st = [].slice.call(document.querySelectorAll('.her__st'));
  if (!('IntersectionObserver' in window)) { st.forEach(function (s) { s.classList.add('st-da'); }); return; }
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('st-da'); io.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -14% 0px' });
  st.forEach(function (s) { io.observe(s); });
})();

/* ---------- Abschluss: Ebenen ziehen beim Scrollen gegeneinander, Schweben nur, solange er zu sehen ist ---------- */
(function () {
  'use strict';
  var e = document.querySelector('.ende'); if (!e) return;
  var b = e.querySelector('.ende__buehne'); if (!b) return;
  if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { e.classList.toggle('laeuft', es[0].isIntersecting); }).observe(b);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var uhr = 0;
  var setze = function () { uhr = 0; var r = e.getBoundingClientRect(), d = r.top + r.height / 2 - innerHeight / 2; b.style.setProperty('--ey', Math.round(Math.max(-innerHeight, Math.min(innerHeight, d)))); };   /* höchstens eine Bildschirmhöhe, sonst rutschen die Ebenen weit weg */
  addEventListener('scroll', function () { if (!uhr) uhr = requestAnimationFrame(setze); }, { passive: true });
  setze();
})();

/* ---------- Lesbarkeit: jede Karte füllt sich von links nach rechts, sobald sie ins Bild kommt; die Zahl zählt im selben Takt hoch (Robert 05.12.2026) ---------- */
(function () {
  'use strict';
  var ko = [].slice.call(document.querySelectorAll('.ko'));
  var ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var schreib = function (z, v) { z.textContent = v.toFixed(1); };
  var los = function (k) {
    if (k.classList.contains('ko-da')) return;
    k.classList.add('ko-da');
    var z = k.querySelector('[data-ko-zahl]'); if (!z) return;
    var ziel = parseFloat(z.getAttribute('data-ko-zahl'));
    if (ruhig) return schreib(z, ziel);
    var i = parseInt(getComputedStyle(k).getPropertyValue('--i'), 10) || 0, dauer = 1400, t0 = 0;
    var schritt = function (t) {
      if (!t0) t0 = t;
      var p = Math.min(1, (t - t0) / dauer), w = p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
      schreib(z, ziel * w);
      if (p < 1) requestAnimationFrame(schritt);
    };
    setTimeout(function () { requestAnimationFrame(schritt); }, i * 110);
  };
  if (ruhig || !('IntersectionObserver' in window)) { ko.forEach(los); return; }
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { los(e.target); io.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -14% 0px' });
  ko.forEach(function (k) { io.observe(k); });
})();

/* ---------- Fenster: sobald die Zeilen oben sind, gibt die Zeilen-Maske den Schatten frei (Robert 05.12.2026) ---------- */
(function () {
  'use strict';
  var ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
  [].forEach.call(document.querySelectorAll('.fenster__t'), function (t) {
    if (ruhig || !('MutationObserver' in window)) { t.classList.add('frei'); return; }
    var los = function () { setTimeout(function () { t.classList.add('frei'); }, 1900); };
    if (t.classList.contains('da')) return los();
    var mo = new MutationObserver(function () { if (t.classList.contains('da')) { mo.disconnect(); los(); } });
    mo.observe(t, { attributes: true, attributeFilter: ['class'] });
  });
})();

/* ---------- Herkunft: Farbe im Streifen und Code darunter heben sich gegenseitig hervor (wie TIDE, Robert 05.12.2026) ---------- */
(function () {
  'use strict';
  [].forEach.call(document.querySelectorAll('.her'), function (her) {
    var teile = [].slice.call(her.querySelectorAll('.her__st i[data-ton], .her__c li[data-ton]'));
    if (!teile.length) return;
    var zeige = function (j) {
      her.classList.toggle('zeigt', j !== null);
      teile.forEach(function (t) { t.classList.toggle('an', j !== null && t.getAttribute('data-ton') === j); });
    };
    teile.forEach(function (t) {
      t.addEventListener('mouseenter', function () { zeige(t.getAttribute('data-ton')); });
      t.addEventListener('click', function () { zeige(t.classList.contains('an') ? null : t.getAttribute('data-ton')); });
    });
    her.querySelector('.her__st').addEventListener('mouseleave', function () { zeige(null); });
    her.querySelector('.her__c').addEventListener('mouseleave', function () { zeige(null); });
  });
})();

/* ---------- Leiste mittig oben (Robert 05.12.2026): erst nach dem Titel, kommt beim Hochscrollen, geht beim Runterscrollen;
   über hellem Abschnitt dunkel, über dunklem hell; ein Klick bringt an den Anfang ---------- */
(function () {
  'use strict';
  var z = document.querySelector('.zurueck'), titel = document.querySelector('.titel');
  if (!z || !titel) return;
  z.hidden = false;
  var letzt = window.scrollY, laeuft = false;
  function hellGrund(el) {   /* Abschnitt hell oder dunkel: an seiner Schriftfarbe (helle Schrift = dunkler Abschnitt) */
    var c = getComputedStyle(el).color.match(/[\d.]+/g);
    return !(c && (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) > 140);
  }
  function pruefe() {
    laeuft = false;
    var y = window.scrollY, ab = titel.getBoundingClientRect().bottom <= 0;
    var zeigen = ab && y < letzt - 2 ? true : (!ab || y > letzt + 2) ? false : z.classList.contains('da');
    letzt = y;
    z.classList.toggle('da', zeigen);
    if (zeigen || z.classList.contains('da')) {
      z.style.visibility = 'hidden';   /* Stelle der Leiste ohne die Verschiebung beim Einblenden */
      var unter = document.elementFromPoint(innerWidth / 2, z.offsetTop + z.offsetHeight / 2);
      z.style.visibility = '';
      var ab_ = unter && (unter.closest('main > section, main > .fenster, footer') || unter);
      z.classList.toggle('hell', ab_ ? !hellGrund(ab_) : false);
    }
  }
  window.addEventListener('scroll', function () { if (!laeuft) { laeuft = true; requestAnimationFrame(pruefe); } }, { passive: true });
  z.addEventListener('click', function (ev) {
    ev.preventDefault();
    z.classList.remove('da');
    window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  });
})();

/* ---------- Auftritte in beide Richtungen, immer wieder (Vorlage KINILAW kinilaw.js; Robert 06.12.2026: «Ich will, dass es in beide Richtungen immer wieder passiert.
   Egal wie oft ich hoch oder runter scrolle»): verlässt ein Stück den Bildschirm ganz, verliert es seinen Auftritt (da, st-da, ko-da, frei)
   und die Zahlen stehen wieder auf null; kommt es von oben oder unten zurück, läuft alles noch einmal. Der erste Auftritt bleibt bei
   marke.js, erstkontakt.js und den Teilen oben. ---------- */
(function () {
  'use strict';
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var $$ = function (s, c) { return [].slice.call((c || document).querySelectorAll(s)); };
  var KL = ['da', 'st-da', 'ko-da', 'frei'];
  var els = $$('main [data-r], main [data-g], .her__st, .ko').filter(function (el) { return !el.closest('.titel'); });   /* .fenster__t: eigener Block unten (07.12.2026) */
  var zahlen = function (el) { return $$('[data-zahl], [data-ko-zahl]', el).concat(el.matches('[data-zahl], [data-ko-zahl]') ? [el] : []); };
  var schreib = function (z, v) {
    /* Cat & Gun ist englisch: Kontrastzahlen mit Punkt wie im Zähler oben, data-komma wie in marke.js */
    z.textContent = z.hasAttribute('data-ko-zahl') ? v.toFixed(1) : z.hasAttribute('data-komma') ? v.toFixed(1).replace('.', ',') : String(Math.round(v));
  };
  var zaehle = function (z) {
    var ziel = parseFloat(z.getAttribute('data-ko-zahl') || z.getAttribute('data-zahl')), t0 = 0, dauer = 1500, lauf = z.__lauf = {};
    var k = z.closest('.ko'), i = k ? (parseInt(getComputedStyle(k).getPropertyValue('--i'), 10) || 0) : 0;
    var schritt = function (t) {
      if (z.__lauf !== lauf) return;   /* Stück ist inzwischen wieder weg */
      if (!t0) t0 = t;
      var p = Math.min(1, (t - t0) / dauer), w = 1 - Math.pow(1 - p, 3);
      schreib(z, ziel * w);
      if (p < 1) requestAnimationFrame(schritt);
    };
    setTimeout(function () { requestAnimationFrame(schritt); }, k ? i * 180 : 350);
  };
  var zeigen = function (el) {
    var kl = el.__wieder; if (!kl) return; el.__wieder = null;
    void el.offsetWidth;   /* Ausgangslage festhalten, damit der Übergang von vorn läuft */
    kl.filter(function (c) { return c !== 'frei'; }).forEach(function (c) { el.classList.add(c); });
    if (kl.indexOf('frei') > -1) setTimeout(function () { if (el.classList.contains('da')) el.classList.add('frei'); }, 1900);
    zahlen(el).forEach(zaehle);
  };
  /* Zurücksetzen erst kurz bevor ein Stück wieder ins Bild kommt (40 px davor): was weit weg ist, bleibt fertig stehen.
     Das Zurücksetzen springt ohne Übergang auf den Anfang, sonst läuft der Auftritt nicht von vorn */
  var css = document.createElement('style');
  css.textContent = '.auf-null,.auf-null *,.auf-null::before,.auf-null::after,.auf-null *::before,.auf-null *::after{transition:none!important;animation:none!important}';
  document.head.appendChild(css);
  /* Robert 06.12.2026: «Die Bilder flackern richtig krass beim Reinfliegen». Die Stücke starten verschoben oder verkleinert; ein Beobachter
     auf dem Stück selbst sah es dadurch abwechselnd drin und draussen. Deshalb zählt die feste Lage auf der Seite (ohne die Verschiebung
     des Auftritts), einmal gemessen und beim Scrollen nur verglichen. */
  var lage = [];
  var verschub = function (el) {   /* senkrechte Verschiebung durch transform am Stück und an seinen Eltern */
    var dy = 0;
    for (var n = el; n && n !== document.body; n = n.parentElement) {
      var tr = getComputedStyle(n).transform;
      if (tr && tr !== 'none') { try { dy += new DOMMatrix(tr).m42; } catch (_) {} }
    }
    return dy;
  };
  var messen = function () {
    var y = scrollY;
    lage = els.map(function (el) {
      var alt = el.__lage || { el: el, weg: null };
      var hafte = el.closest('.fenster__t, .gr__k, .kontrast__k, .rang__k');   /* klebende Teile: ganzer Bereich des Elternteils */
      if (!hafte && el.offsetParent === null) { alt.t = alt.b = -1e9; return (el.__lage = alt); }   /* ausgeblendet: zählt nie */
      if (!hafte && typeof el.offsetTop === 'number') {
        /* Cat & Gun 06.12.2026: Lage aus dem Seitenaufbau (offsetTop), ohne jede Verschiebung oder Verkleinerung des Auftritts.
           Vorher lag sie bei verkleinert startenden Bildern (scale .93) bis 57 px daneben; sie wurden im Bild zurückgesetzt und flackerten */
        var t = 0;
        for (var n = el; n; n = n.offsetParent) t += n.offsetTop;
        alt.t = t; alt.b = t + el.offsetHeight;
        return (el.__lage = alt);
      }
      var r = hafte ? hafte.parentElement.getBoundingClientRect() : el.getBoundingClientRect();
      var dy = hafte ? 0 : verschub(el);
      alt.t = r.top + y - dy; alt.b = r.bottom + y - dy;
      return (el.__lage = alt);
    });
  };
  var fertig = function (el) {   /* zurückgesetzt, aber nie gezeigt: ohne Bewegung auf den Endstand */
    var kl = el.__wieder; el.__wieder = null;
    el.classList.add('auf-null');
    kl.forEach(function (c) { el.classList.add(c); });
    zahlen(el).forEach(function (z) { z.__lauf = null; schreib(z, parseFloat(z.getAttribute('data-ko-zahl') || z.getAttribute('data-zahl'))); });
    void el.offsetWidth; el.classList.remove('auf-null');
  };
  /* Cat & Gun 06.12.2026 (Robert: «flackern, wenn ich wieder zurückscrolle»): 200 px Vorlauf über und unter dem Bild statt 40 px.
     Ein Mausrad springt 60 bis 120 px weit; mit 40 px wurde ein Stück zurückgesetzt, als sein Rand schon zu sehen war, und Bilder,
     die bis 140 px verschoben und voll deckend starten (k3, schirm), blitzten kurz auf */
  var RAND = 200;
  var lauf = function () {
    var H = innerHeight, y = scrollY, neu = [];
    lage.forEach(function (o) {
      var el = o.el, oben = o.t - y, unten = o.b - y;
      if (!(unten > -RAND && oben < H + RAND)) { if (o.weg !== true) { o.weg = true; if (el.__wieder) fertig(el); } return; }
      if (o.weg !== true) { o.weg = false; return; }
      o.weg = false;
      var hatte = KL.filter(function (c) { return el.classList.contains(c); });
      if (!hatte.length) return;
      el.__wieder = hatte;
      el.classList.add('auf-null');
      hatte.forEach(function (c) { el.classList.remove(c); });
      zahlen(el).forEach(function (z) { z.__lauf = null; schreib(z, 0); });
      neu.push(el);
    });
    if (neu.length) { void document.body.offsetWidth; neu.forEach(function (el) { el.classList.remove('auf-null'); }); }
    lage.forEach(function (o) { if (o.el.__wieder && o.t - y < H * .92 && o.b - y > 0) zeigen(o.el); });
  };
  var bald = 0;
  var tick = function () { if (bald) return; bald = requestAnimationFrame(function () { bald = 0; lauf(); }); };
  var neuMessen = 0;
  var spaeter = function () { clearTimeout(neuMessen); neuMessen = setTimeout(function () { messen(); tick(); }, 150); };
  addEventListener('scroll', tick, { passive: true });
  addEventListener('resize', spaeter);
  addEventListener('load', spaeter);
  if ('ResizeObserver' in window) new ResizeObserver(spaeter).observe(document.body);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(spaeter);
  messen(); lauf();
})();

/* ---------- Fenster: die Zeilen steigen erst auf, wenn das Fenster den Satz freigibt (Robert 07.12.2026: «die schriften da rollen nicht hoch») ----------
   Vorher lief der Aufstieg (marke.js, .da) schon, als das Fenster noch unter dem Bildschirmrand lag; wenn das Bild den Satz in der Mitte
   freigab, waren die Zeilen längst oben. Jetzt steuert .hoch die Zeilen: an, sobald die Fensterfläche den Satz überdeckt (von oben und von
   unten), weg ohne Übergang, sobald der ganze Textblock wieder verdeckt ist. .luft gibt den Schatten frei, wenn die Zeilen oben sind. */
(function () {
  'use strict';
  var fe = [].slice.call(document.querySelectorAll('.fenster')).map(function (f) {
    return { f: f, t: f.querySelector('.fenster__t'), s: f.querySelector('.fenster__s'), z: 0 };
  }).filter(function (o) { return o.t && o.s; });
  if (!fe.length) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { fe.forEach(function (o) { o.t.classList.add('hoch', 'luft'); }); return; }
  var css = document.createElement('style');
  css.textContent = '.fenster__t.still .z>span{transition:none!important}';
  document.head.appendChild(css);
  var lauf = function () {
    fe.forEach(function (o) {
      var w = o.f.getBoundingClientRect(), s = o.s.getBoundingClientRect(), t = o.t.getBoundingClientRect();
      var hoch = o.t.classList.contains('hoch');
      if (!hoch && w.top < s.bottom && w.bottom > s.top) {   /* Fenster gibt den Satz frei: Zeilen steigen auf */
        o.t.classList.add('hoch');
        clearTimeout(o.z); o.z = setTimeout(function () { if (o.t.classList.contains('hoch')) o.t.classList.add('luft'); }, 1900);
      } else if (hoch && !(w.top < t.bottom && w.bottom > t.top)) {   /* ganzer Textblock verdeckt: ohne Übergang zurück nach unten */
        clearTimeout(o.z);
        o.t.classList.add('still');
        o.t.classList.remove('hoch', 'luft');
        void o.t.offsetWidth;
        o.t.classList.remove('still');
      }
    });
  };
  var bald = 0;
  var tick = function () { if (bald) return; bald = requestAnimationFrame(function () { bald = 0; lauf(); }); };
  addEventListener('scroll', tick, { passive: true });
  addEventListener('resize', tick);
  addEventListener('load', tick);
  lauf();
})();

/* ---------- Farbkarten füllen sich einzeln (Robert 07.12.2026: «die farben füllen sich aber nicht auf !») ----------
   .voll an jeder Karte, sobald sie selbst ins Bild kommt (von unten: Oberkante über 92 % der Höhe, von oben: Unterkante unter 14 %); ohne Übergang zurück, wenn sie 200 px ausserhalb liegt, damit
   das Füllen bei jedem Hereinkommen wieder läuft, nach unten und nach oben. --i zählt innerhalb der Reihe, so beginnt jede Reihe vorn. */
(function () {
  'use strict';
  var karten = [].slice.call(document.querySelectorAll('.gr .fl .fz[data-r]'));
  if (!karten.length) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { karten.forEach(function (k) { k.classList.add('voll'); }); return; }
  var reihen = function () {
    [].forEach.call(document.querySelectorAll('.gr .fl'), function (fl) {
      var oben = null, j = 0;
      [].forEach.call(fl.querySelectorAll('.fz[data-r]'), function (k) {
        if (k.offsetTop !== oben) { oben = k.offsetTop; j = 0; }
        k.style.setProperty('--i', j++);
      });
    });
  };
  var RAND = 200;
  var lauf = function () {
    var H = innerHeight;
    karten.forEach(function (k) {
      var r = k.getBoundingClientRect();
      if (!r.height) return;
      var voll = k.classList.contains('voll');
      if (!voll && r.top < H * .92 && r.bottom > H * .14) k.classList.add('voll');   /* von oben: erst unter der Leiste «To the top» */
      else if (voll && (r.top > H + RAND || r.bottom < -RAND)) {
        k.classList.add('still'); k.classList.remove('voll'); void k.offsetWidth; k.classList.remove('still');
      }
    });
  };
  var bald = 0;
  var tick = function () { if (bald) return; bald = requestAnimationFrame(function () { bald = 0; lauf(); }); };
  addEventListener('scroll', tick, { passive: true });
  addEventListener('resize', function () { reihen(); tick(); });
  addEventListener('load', function () { reihen(); tick(); });
  reihen(); lauf();
})();
