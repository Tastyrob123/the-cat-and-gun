/* Markenbuch beim Erstkontakt · Skript (Tasty Studios, 03.12.2026)
   Texte rollen ein, Titel schreiben sich, Farben ändern, eigene Farben, Wahl-Tafeln, Fotos abwählen, Anmerkungen, Ihre Auswahl.
   Speicher nur über TS_SICHER (ts-sicher.js, Regel R25). Läuft nach marke.js. */
(function () {
  'use strict';
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return [].slice.call((c || document).querySelectorAll(s)); };
  var ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var MARKE = 'v1';
  var LS = window.TS_SICHER ? TS_SICHER.speicher('catgun-markenbuch:') : { getItem: function () { return null; }, setItem: function () {}, removeItem: function () {} };

  /* ---------- Stand ---------- */
  var leer = function () { return { marke: MARKE, farben: {}, eigene: [], notizen: {}, wahl: {}, bilder: {}, fotos: [], logo: null, wuensche: {}, kontakt: {}, gesendet: null }; };
  var S;
  try { S = JSON.parse(LS.getItem('catgun-markenbuch:stand') || 'null'); } catch (e) { S = null; }
  if (!S || S.marke !== MARKE) S = leer();
  var speichere = function () {
    try { LS.setItem('catgun-markenbuch:stand', JSON.stringify(S)); } catch (e) {}
    zeichneAuswahl();
  };
  var esc = function (t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var hell = function (hex) {
    var m = /^#?([0-9a-f]{6})$/i.exec(hex || ''); if (!m) return true;
    var n = parseInt(m[1], 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    return (r * 299 + g * 587 + b * 114) / 1000 > 150;
  };
  var normHex = function (v) {
    v = String(v || '').trim(); if (v[0] !== '#') v = '#' + v;
    return /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : (/^#[0-9a-f]{3}$/i.test(v) ? ('#' + v[1] + v[1] + v[2] + v[2] + v[3] + v[3]).toLowerCase() : null);
  };

  /* ---------- Texte rollen ein (Wort für Wort), Titel schreiben sich (Buchstabe für Buchstabe) ---------- */
  var textknoten = function (el) {
    var w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null), n, a = [];
    while ((n = w.nextNode())) if (n.nodeValue.trim()) a.push(n);
    return a;
  };
  var rollen = function (el) {
    if (el.__rollt) return; el.__rollt = true;
    var k = 0;
    textknoten(el).forEach(function (n) {
      var f = document.createDocumentFragment();
      n.nodeValue.split(/(\s+)/).forEach(function (t) {
        if (!t) return;
        if (/^\s+$/.test(t)) { f.appendChild(document.createTextNode(t)); return; }
        var o = document.createElement('span'), i = document.createElement('span');
        o.className = 'wo'; i.textContent = t; i.style.setProperty('--k', Math.min(k++, 90));
        o.appendChild(i); f.appendChild(o);
      });
      n.parentNode.replaceChild(f, n);
    });
  };
  var schreiben = function (el) {
    if (el.__schreibt) return; el.__schreibt = true;
    var k = 0;
    textknoten(el).forEach(function (n) {
      var f = document.createDocumentFragment();
      n.nodeValue.split(/(\s+)/).forEach(function (t) {
        if (!t) return;
        if (/^\s+$/.test(t)) { f.appendChild(document.createTextNode(' ')); return; }
        var w = document.createElement('span'); w.className = 'bw';
        Array.from(t).forEach(function (c) {
          var b = document.createElement('span'); b.className = 'bu'; b.textContent = c; b.style.setProperty('--k', Math.min(k++, 60)); w.appendChild(b);
        });
        f.appendChild(w);
      });
      n.parentNode.replaceChild(f, n);
    });
  };
  var bewegen = function (wurzel) {
    if (ruhig) return;
    $$('.mk__lead, .gr__s, .her__x, .regel p, .wahl__l, .sw__k p', wurzel).forEach(rollen);
    $$('.fz__n, .regel h3, .sw__k h3, .wahl__t, .zt__k b', wurzel).forEach(schreiben);
  };
  /* Elemente, die marke.js schon gezeigt hat, sollen nicht leer stehen bleiben */
  bewegen(document);

  /* Neue Elemente mit data-r / data-g bekommen ihren Auftritt (marke.js kennt sie nicht) */
  var zeige = function (el) { el.classList.add('da'); };
  var beobachte = function (wurzel) {
    var els = $$('[data-r], [data-g]', wurzel).filter(function (e) { return !e.__beob; });
    if (wurzel.hasAttribute && (wurzel.hasAttribute('data-r') || wurzel.hasAttribute('data-g')) && !wurzel.__beob) els.push(wurzel);
    if (ruhig || !('IntersectionObserver' in window)) { els.forEach(zeige); return; }
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); zeige(e.target); $$('[data-r]', e.target).forEach(zeige); } });
    }, { rootMargin: '0px 0px -6% 0px' });
    els.forEach(function (e) { e.__beob = true; io.observe(e); });
  };
  /* Kacheln in Gruppen: Farbleisten zeigen sich mit ihrer Gruppe */
  beobachte(document);

  /* ---------- Farben ändern ---------- */
  var tafel = document.createElement('div');
  tafel.className = 'ek'; tafel.setAttribute('role', 'dialog'); tafel.setAttribute('aria-modal', 'true'); tafel.setAttribute('aria-label', 'Change colour');
  tafel.innerHTML =
    '<div class="ek__hg" data-zu></div><div class="ek__t papier">' +
    '<button class="ek__zu" type="button" data-zu aria-label="Close"></button>' +
    '<p class="mk__kap"><b data-ek-kap>Change colour</b></p>' +
    '<h3 class="ek__n" data-ek-n></h3><p class="ek__r" data-ek-r></p>' +
    '<label class="ek__name" data-ek-namefeld hidden><span>Name of the colour</span><input type="text" data-ek-name placeholder="For example sea blue, coconut"></label>' +
    '<div class="ek__vg"><span data-ek-alt>Our proposal</span><span data-ek-neu>Your tone</span></div>' +
    '<div class="ek__w"><span class="ek__farbe"><input type="color" data-ek-farbe aria-label="Choose colour"></span><label><span>Colour value</span><input type="text" data-ek-hex maxlength="7" spellcheck="false"></label></div>' +
    '<label class="ek__notiz"><span>Note</span><textarea rows="3" data-ek-notiz placeholder="Where does the tone appear, what should it do?"></textarea></label>' +
    '<div class="ek__fuss"><button class="ek__kopie" type="button" data-ek-kopie>Copy value</button><button class="ek__weg" type="button" data-ek-weg hidden>Remove suggestion</button>' +
    '<div class="knr"><button class="kn kn--linie" type="button" data-ek-zurueck>Reset</button><button class="kn" type="button" data-ek-ok>Apply</button></div></div>' +
    '</div>';
  document.body.appendChild(tafel);
  var T = function (s) { return tafel.querySelector('[data-ek-' + s + ']'); };
  var offen = null; /* {art:'farbe', key, el} oder {art:'eigen', i} */
  var vorher = null;

  var setzeVorschau = function (alt, neu) {
    T('alt').style.background = alt; T('alt').style.color = hell(alt) ? 'var(--tinte)' : 'var(--weiss)';
    T('neu').style.background = neu || alt; T('neu').style.color = hell(neu || alt) ? 'var(--tinte)' : 'var(--weiss)';
  };
  var oeffne = function (o) {
    offen = o; vorher = document.activeElement;
    var alt, neu, notiz = '';
    if (o.art === 'farbe') {
      var el = o.el, f = S.farben[o.key] || {};
      alt = el.getAttribute('data-wert');
      neu = f.neu || (alt.indexOf('(') < 0 ? alt : '#8a5634');
      notiz = f.notiz || '';
      T('kap').textContent = 'Change colour';
      T('n').textContent = el.getAttribute('data-name');
      T('r').textContent = $('.fz__r', el).textContent;
      T('namefeld').hidden = true; T('weg').hidden = true; T('zurueck').hidden = false;
      T('alt').textContent = alt.indexOf('(') < 0 ? 'Our proposal ' + alt.toUpperCase() : 'Our proposal';
    } else {
      var e = S.eigene[o.i] || { name: '', hex: '#4a2f20', notiz: '' };
      alt = e.hex; neu = e.hex; notiz = e.notiz || '';
      T('kap').textContent = o.i < S.eigene.length ? 'Your colour' : 'Suggest a colour';
      T('n').textContent = e.name || 'New colour';
      T('r').textContent = 'A tone The Cat & Gun should use.';
      T('namefeld').hidden = false; T('name').value = e.name || '';
      T('weg').hidden = !(o.i < S.eigene.length); T('zurueck').hidden = true;
      T('alt').textContent = 'Your colour';
    }
    T('farbe').value = normHex(neu) || '#8a5634';
    T('hex').value = (normHex(neu) || '#8a5634').toUpperCase();
    T('notiz').value = notiz;
    setzeVorschau(o.art === 'farbe' ? alt : neu, neu);
    tafel.classList.add('auf');
    document.documentElement.style.overflow = 'hidden';
    setTimeout(function () { (o.art === 'eigen' && !T('name').value ? T('name') : T('farbe')).focus({ preventScroll: true }); }, 60);
  };
  var schliesse = function () {
    tafel.classList.remove('auf'); offen = null;
    document.documentElement.style.overflow = '';
    if (vorher && vorher.focus) vorher.focus({ preventScroll: true });
  };
  var wertAusTafel = function () { return normHex(T('hex').value) || T('farbe').value; };
  T('farbe').addEventListener('input', function () {
    T('hex').value = this.value.toUpperCase();
    setzeVorschau(offen && offen.art === 'farbe' ? offen.el.getAttribute('data-wert') : this.value, this.value);
  });
  T('hex').addEventListener('input', function () {
    var v = normHex(this.value); if (!v) return;
    T('farbe').value = v;
    setzeVorschau(offen && offen.art === 'farbe' ? offen.el.getAttribute('data-wert') : v, v);
  });
  T('name').addEventListener('input', function () { T('n').textContent = this.value || 'New colour'; });
  T('kopie').addEventListener('click', function () {
    var v = wertAusTafel().toUpperCase();
    if (navigator.clipboard) navigator.clipboard.writeText(v).catch(function () {});
    this.textContent = 'Copied: ' + v; var b = this; setTimeout(function () { b.textContent = 'Copy value'; }, 1600);
  });
  T('ok').addEventListener('click', function () {
    if (!offen) return;
    var v = wertAusTafel(), n = T('notiz').value.trim();
    if (offen.art === 'farbe') {
      var alt = offen.el.getAttribute('data-wert').toLowerCase();
      var geaendert = v.toLowerCase() !== alt;
      if (!geaendert && !n) delete S.farben[offen.key];
      else S.farben[offen.key] = { name: offen.el.getAttribute('data-name'), alt: alt, neu: geaendert ? v : null, notiz: n };
      zeichneFarbe(offen.el);
    } else {
      var e = { name: T('name').value.trim() || 'Ohne Namen', hex: v, notiz: n };
      if (offen.i < S.eigene.length) S.eigene[offen.i] = e; else S.eigene.push(e);
      zeichneEigene();
    }
    speichere(); schliesse();
  });
  T('zurueck').addEventListener('click', function () {
    if (!offen || offen.art !== 'farbe') return;
    delete S.farben[offen.key]; zeichneFarbe(offen.el); speichere(); schliesse();
  });
  T('weg').addEventListener('click', function () {
    if (!offen || offen.art !== 'eigen') return;
    S.eigene.splice(offen.i, 1); zeichneEigene(); speichere(); schliesse();
  });
  $$('[data-zu]', tafel).forEach(function (b) { b.addEventListener('click', schliesse); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && offen) schliesse(); });

  var zeichneFarbe = function (el) {
    var f = S.farben[el.getAttribute('data-farbe')], m = $('.fz__m', el);
    el.classList.toggle('neu', !!(f && f.neu));
    if (f && f.neu) { el.style.setProperty('--neu', f.neu); el.style.setProperty('--tneu', hell(f.neu) ? '#141210' : '#fbf8f3'); }
    else { el.style.removeProperty('--neu'); el.style.removeProperty('--tneu'); }
    var w = $('.fz__w', el);
    if (!w.__orig) w.__orig = w.textContent;
    w.textContent = f && f.neu ? 'Your tone ' + f.neu.toUpperCase() + ' · proposal ' + el.getAttribute('data-wert').toUpperCase() : w.__orig;
    var h = $('.fz__h', el);
    if (h) { var hx = (f && f.neu ? f.neu : el.getAttribute('data-wert')).match(/#[0-9a-f]{6}/gi) || ['']; h.textContent = (hx.length > 1 ? hx[0] + ' · ' + hx[hx.length - 1] : hx[0]).toUpperCase(); }
    m.textContent = f ? (f.neu && f.notiz ? 'Changed · note' : f.neu ? 'Changed' : 'Note') : '';
  };
  $$('.fz[data-farbe]').forEach(function (el) {
    zeichneFarbe(el);
    el.addEventListener('click', function () { oeffne({ art: 'farbe', key: el.getAttribute('data-farbe'), el: el }); });
  });

  var eigListe = $('[data-eigene-liste]');
  var zeichneEigene = function () {
    if (!eigListe) return;
    eigListe.style.setProperty('--n', Math.max(1, Math.min(S.eigene.length, 6)));
    eigListe.innerHTML = S.eigene.map(function (e, i) {
      return '<button class="fz da" type="button" data-eigen="' + i + '" style="--i:' + i + ';--c:' + esc(e.hex) + ';--t:' + (hell(e.hex) ? '#141210' : '#fbf8f3') + '">' +
        '<span class="fz__f"><span class="fz__tun">Change</span><span class="fz__h">' + esc(e.hex.toUpperCase()) + '</span></span><span class="fz__n">' + esc(e.name) + '</span>' +
        '<span class="fz__r">' + esc(e.notiz || 'Your suggestion') + '</span><span class="fz__w">' + esc(e.hex.toUpperCase()) + '</span><span class="fz__m">Your suggestion</span></button>';
    }).join('');
    $$('[data-eigen]', eigListe).forEach(function (b) {
      b.addEventListener('click', function () { oeffne({ art: 'eigen', i: +b.getAttribute('data-eigen') }); });
    });
  };
  zeichneEigene();
  var neuKnopf = $('[data-eigene-neu]');
  if (neuKnopf) neuKnopf.addEventListener('click', function () { oeffne({ art: 'eigen', i: S.eigene.length }); });

  /* ---------- Bilder verkleinern (für den Speicher) ---------- */
  var verkleinere = function (datei, max, fertig) {
    var r = new FileReader();
    r.onload = function () {
      if (/svg/.test(datei.type) || /pdf/.test(datei.type)) { fertig(r.result.length < 400000 ? r.result : null, datei.name); return; }
      var im = new Image();
      im.onload = function () {
        var s = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas');
        c.width = Math.round(im.width * s); c.height = Math.round(im.height * s);
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        try { fertig(c.toDataURL(/png/.test(datei.type) ? 'image/png' : 'image/jpeg', .82), datei.name); } catch (e) { fertig(null, datei.name); }
      };
      im.onerror = function () { fertig(null, datei.name); };
      im.src = r.result;
    };
    r.readAsDataURL(datei);
  };

  /* ---------- Wahl-Tafeln: Logo, Schrift, Fotos ---------- */
  $$('[data-wahl]').forEach(function (w) {
    var id = w.getAttribute('data-wahl'), os = $$('.wahl__o', w), feld = $('[data-feld]', w), text = $('[data-text]', w),
      datei = $('[data-datei]', w), input = $('[data-input]', w), vor = $('[data-vorschau]', w), ok = $('[data-ok]', w);
    if (id === 'logo' && vor) vor.classList.add('wahl__vor--logo');
    var stand = function () { return S.wahl[id] || (S.wahl[id] = { wert: null, text: '' }); };
    var zeigeVorschau = function () {
      if (!vor) return;
      var bilder = id === 'logo' ? (S.logo ? [S.logo] : []) : S.fotos;
      vor.innerHTML = bilder.map(function (b, i) {
        var bild = /^data:application\/pdf/.test(b.url) ? '<span style="display:grid;place-items:center;height:100%;font-family:var(--mono);font-size:11px">PDF</span>' : '<img src="' + b.url + '" alt="' + esc(b.name) + '">';
        return '<figure>' + bild + '<button type="button" data-weg="' + i + '" aria-label="Remove">×</button></figure>';
      }).join('');
      $$('[data-weg]', vor).forEach(function (b) {
        b.addEventListener('click', function () {
          if (id === 'logo') S.logo = null; else S.fotos.splice(+b.getAttribute('data-weg'), 1);
          zeigeVorschau(); speichere();
        });
      });
    };
    var zeige = function () {
      var s = S.wahl[id] || {};
      os.forEach(function (o) { o.setAttribute('aria-checked', String(o.getAttribute('data-wert') === s.wert)); });
      var braucht = s.wert && s.wert !== 'ja';
      if (feld) feld.hidden = !braucht;
      if (datei) datei.hidden = !(s.wert === 'neu' || s.wert === 'ergaenzen');
      if (text) text.value = s.text || '';
      ok.textContent = s.wert ? 'Saved' : '';
      zeigeVorschau();
    };
    os.forEach(function (o) {
      o.addEventListener('click', function () {
        var s = stand(); s.wert = s.wert === o.getAttribute('data-wert') ? null : o.getAttribute('data-wert');
        if (!s.wert && !s.text) delete S.wahl[id];
        zeige(); speichere();
      });
    });
    if (text) text.addEventListener('input', function () { stand().text = text.value; ok.textContent = 'Saved'; speichere(); });
    if (input) input.addEventListener('change', function () {
      [].slice.call(input.files || []).slice(0, id === 'logo' ? 1 : 12).forEach(function (d) {
        verkleinere(d, id === 'logo' ? 900 : 700, function (url, name) {
          if (!url) { ok.textContent = name + ' is too large for this page'; return; }
          if (id === 'logo') S.logo = { url: url, name: name }; else S.fotos.push({ url: url, name: name });
          zeigeVorschau(); speichere(); ok.textContent = 'Saved';
        });
      });
      input.value = '';
    });
    zeige();
  });

  /* ---------- Fotos abwählen ---------- */
  $$('.collage .bi').forEach(function (f) {
    var im = $('img', f); if (!im) return;
    var key = (im.getAttribute('src') || '').split('/').pop();
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'bi__aus'; f.appendChild(b);
    var zeige = function () {
      var aus = !!S.bilder[key];
      f.classList.toggle('aus', aus);
      b.innerHTML = '<i aria-hidden="true"></i>' + (aus ? 'Do not use' : 'Use');
      b.setAttribute('aria-pressed', String(aus));
      b.setAttribute('aria-label', (aus ? 'Use again: ' : 'Do not use: ') + (im.alt || key));
    };
    b.addEventListener('click', function (e) {
      e.stopPropagation();
      if (S.bilder[key]) delete S.bilder[key]; else S.bilder[key] = im.alt || key;
      zeige(); speichere();
    });
    zeige();
  });

  /* ---------- Anmerkung zu jedem Kapitel ---------- */
  $$('main section[id] header.mk').forEach(function (kopf) {
    var sec = kopf.closest('section'), id = sec.id;
    if (id === 'auswahl' || id === 'ablauf' || id === 'mitnehmen') return;
    var name = ($('.mk__kap b', kopf) || {}).textContent || id;
    var n = document.createElement('div');
    n.className = 'notiz';
    n.innerHTML = '<button class="notiz__k" type="button" aria-expanded="false"><i aria-hidden="true"></i>Note on this chapter <small data-st></small></button>' +
      '<div class="notiz__f"><div><textarea rows="3" placeholder="What should be different here, what is missing?" aria-label="Note on ' + esc(name) + '"></textarea></div></div>';
    kopf.insertAdjacentElement('afterend', n);
    var k = $('.notiz__k', n), t = $('textarea', n), st = $('[data-st]', n);
    var zeige = function () {
      var v = (S.notizen[id] || {}).text || '';
      t.value = v; st.textContent = v ? '· gespeichert' : '';
      if (v) { n.classList.add('auf'); k.setAttribute('aria-expanded', 'true'); }
    };
    k.addEventListener('click', function () {
      var auf = !n.classList.contains('auf');
      n.classList.toggle('auf', auf); k.setAttribute('aria-expanded', String(auf));
      if (auf) setTimeout(function () { t.focus({ preventScroll: true }); }, 250);
    });
    t.addEventListener('input', function () {
      if (t.value.trim()) S.notizen[id] = { kapitel: name, text: t.value }; else delete S.notizen[id];
      st.textContent = t.value.trim() ? '· gespeichert' : ''; speichere();
    });
    zeige();
  });

  /* ---------- Wünsche und Kontakt ---------- */
  $$('[data-wunsch]').forEach(function (t) {
    var k = t.getAttribute('data-wunsch'); t.value = S.wuensche[k] || '';
    t.addEventListener('input', function () { if (t.value.trim()) S.wuensche[k] = t.value; else delete S.wuensche[k]; speichere(); });
  });
  $$('[data-kontakt]').forEach(function (t) {
    var k = t.getAttribute('data-kontakt'); t.value = S.kontakt[k] || '';
    t.addEventListener('input', function () { S.kontakt[k] = t.value; speichere(); });
  });

  /* ---------- Ihre Auswahl ---------- */
  var liste = $('[data-liste]');
  var WAHL_TEXT = {
    logo: { name: 'Wordmark', ja: 'Use as it is', anpassen: 'Please adjust', neu: 'Another file' },
    schrift: { name: 'Type', ja: 'Use as it is', klassischer: 'More classic', moderner: 'More modern', eigene: 'Own typeface' },
    fotos: { name: 'Photos', ja: 'Use as they are', ergaenzen: 'Add own photos' }
  };
  var ziel = { logo: '#zeichen', schrift: '#schrift', fotos: '#bilder' };
  function zeichneAuswahl() {
    var zeilen = [];
    Object.keys(S.farben).forEach(function (k) {
      var f = S.farben[k];
      zeilen.push('<li><span class="ue__wo">Colour</span><span class="ue__was">' + esc(f.name) + (f.notiz ? '<small>' + esc(f.notiz) + '</small>' : '') + '</span>' +
        (f.neu ? '<span class="ue__vn"><i style="background:' + esc(f.alt) + '"></i>→<i style="background:' + esc(f.neu) + '"></i>' + esc(f.neu.toUpperCase()) + '</span>' : '<a class="ue__hin" href="#farben">Note</a>') + '</li>');
    });
    S.eigene.forEach(function (e) {
      zeilen.push('<li><span class="ue__wo">Your colour</span><span class="ue__was">' + esc(e.name) + (e.notiz ? '<small>' + esc(e.notiz) + '</small>' : '') + '</span><span class="ue__vn"><i style="background:' + esc(e.hex) + '"></i>' + esc(e.hex.toUpperCase()) + '</span></li>');
    });
    Object.keys(S.wahl).forEach(function (k) {
      var w = S.wahl[k], tx = WAHL_TEXT[k]; if (!tx || (!w.wert && !w.text)) return;
      var mehr = k === 'logo' && S.logo ? ' · file ' + esc(S.logo.name) : (k === 'fotos' && S.fotos.length ? ' · ' + S.fotos.length + ' own photos' : '');
      zeilen.push('<li><span class="ue__wo">' + tx.name + '</span><span class="ue__was">' + esc(tx[w.wert] || 'Note') + mehr + (w.text ? '<small>' + esc(w.text) + '</small>' : '') + '</span><a class="ue__hin" href="' + ziel[k] + '">View</a></li>');
    });
    var aus = Object.keys(S.bilder);
    if (aus.length) zeilen.push('<li><span class="ue__wo">Photos</span><span class="ue__was">Do not use<small>' + aus.map(function (k) { return esc(S.bilder[k]); }).join(' · ') + '</small></span><a class="ue__hin" href="#bilder">View</a></li>');
    Object.keys(S.notizen).forEach(function (k) {
      var n = S.notizen[k];
      zeilen.push('<li><span class="ue__wo">Note</span><span class="ue__was">' + esc(n.kapitel) + '<small>' + esc(n.text) + '</small></span><a class="ue__hin" href="#' + esc(k) + '">View</a></li>');
    });
    if (liste) liste.innerHTML = zeilen.length ? zeilen.join('') : '<li class="ue__nichts">No changes yet. Every colour, the wordmark, the typefaces and every photo can be changed further up.</li>';

    var nF = Object.keys(S.farben).filter(function (k) { return S.farben[k].neu; }).length;
    var nN = Object.keys(S.notizen).length + Object.keys(S.farben).filter(function (k) { return S.farben[k].notiz; }).length +
      Object.keys(S.wahl).filter(function (k) { return S.wahl[k].text; }).length;
    var setz = function (sel, v) { var el = $(sel); if (el) el.textContent = v; };
    setz('[data-zahl-farben]', nF); setz('[data-zahl-eigene]', S.eigene.length); setz('[data-zahl-notizen]', nN); setz('[data-zahl-bilder]', aus.length);
    var gesamt = nF + S.eigene.length + nN + aus.length + Object.keys(S.wahl).filter(function (k) { return S.wahl[k].wert; }).length + (S.logo ? 1 : 0) + S.fotos.length;
    var z = $('[data-zaehl]'); if (z) { z.textContent = gesamt; z.hidden = !gesamt; }
    var st = $('[data-sendestand]');
    if (st) st.textContent = S.gesendet ? 'Saved on ' + new Date(S.gesendet).toLocaleString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) + '.' : (gesamt ? gesamt + ' changes, not saved yet.' : 'Not saved yet.');
  }
  var sendeKnopf = $('[data-senden]');
  if (sendeKnopf) sendeKnopf.addEventListener('click', function () {
    S.gesendet = Date.now(); speichere();
  });
  var reset = $('[data-zuruecksetzen]');
  if (reset) reset.addEventListener('click', function () {
    if (!confirm('Reset all changes on this page?')) return;
    S = leer(); speichere(); location.reload();
  });
  zeichneAuswahl();
})();
