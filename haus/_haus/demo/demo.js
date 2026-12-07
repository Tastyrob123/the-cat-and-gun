/* _haus/demo/demo.js · Demo-Modus der Werkzeuge (Vorlage, 29.11.2026).
   Gilt, wenn die Hausdatei "demo": true trägt: jeder Server und der statische Bau (_haus/demo/bauen.py) setzen dieses Skript als erstes in jede Seite.
   Statt an den Server-Teil gehen Speichern, Veröffentlichen, Hochladen und Anfragen an den Speicher des Browsers (localStorage, Schlüssel «demo:<haus>:…»).
   Nach dem Neuladen zeigt jedes Werkzeug den gespeicherten Stand; «Demo zurücksetzen» löscht ihn. Nichts geht an einen Server, nichts wird verschickt.
   Art wie der Vorführ-Schutz der alten Demo-Werkzeuge (werkzeuge/_kleid/demo.js der Agentur-Seite): kein Netz nach aussen, Hinweis statt Senden. */
(function () {
  'use strict';
  if (window.HAUS_DEMO && window.HAUS_DEMO.aktiv) return;
  var KURZ = 'catgun', SPRACHE = 'en';
  var VORSILBE = 'demo:' + KURZ + ':';
  var echtFetch = window.fetch ? window.fetch.bind(window) : null;

  // Wurzel des Hauses: wo dieses Skript liegt, ohne /_haus/demo/demo.js (lokal «», statisch z. B. «/tastystudios/werkzeuge»)
  var skript = document.currentScript && document.currentScript.src || '';
  var BASIS = '';
  try { BASIS = new URL(skript, location.href).pathname.replace(/\/_haus\/demo\/demo\.js$/, ''); } catch (e) {}

  // ------------------------------------------------------------------ Speicher (localStorage, sonst nur für diese Sitzung)
  var fluechtig = {};
  function speicherDa() { try { var k = VORSILBE + '_probe'; localStorage.setItem(k, '1'); localStorage.removeItem(k); return true; } catch (e) { return false; } }
  var DA = speicherDa();
  function lies(k) {
    var v = null;
    try { v = DA ? localStorage.getItem(VORSILBE + k) : null; } catch (e) {}
    if (v == null && Object.prototype.hasOwnProperty.call(fluechtig, k)) v = fluechtig[k];
    if (v == null) return undefined;
    try { return JSON.parse(v); } catch (e) { return undefined; }
  }
  function schreib(k, wert) {
    var s = JSON.stringify(wert);
    try { if (DA) { localStorage.setItem(VORSILBE + k, s); delete fluechtig[k]; return true; } } catch (e) { voll(); }
    fluechtig[k] = s; return false;
  }
  function weg(k) { try { if (DA) localStorage.removeItem(VORSILBE + k); } catch (e) {} delete fluechtig[k]; }
  function alleSchluessel() {
    var l = [];
    try { if (DA) for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k && k.indexOf(VORSILBE) === 0) l.push(k.slice(VORSILBE.length)); } } catch (e) {}
    Object.keys(fluechtig).forEach(function (k) { if (l.indexOf(k) < 0) l.push(k); });
    return l;
  }
  /* Zurücksetzen: der Demo-Speicher, die Dateien im Cache und was die Werkzeuge selbst im Browser ablegen (Schlüssel mit dem Hauskürzel und die
     festen Schlüssel der Vorlage), die Fotos von Print & feed (IndexedDB) und der Sitzungsspeicher. */
  var WERKZEUG_SCHLUESSEL = /^(lc-|ws-|ds-|cg-|reception-|rundgang-|werkzeuge-welt$)/;
  function zuruecksetzen() {
    alleSchluessel().forEach(weg);
    fluechtig = {}; dateienFluechtig = {};
    try { var raus = []; for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k && (k.indexOf(KURZ) >= 0 || WERKZEUG_SCHLUESSEL.test(k))) raus.push(k); } raus.forEach(function (k) { localStorage.removeItem(k); }); } catch (e) {}
    try { sessionStorage.clear(); } catch (e) {}
    var fertig = [];
    try { if (window.caches) fertig.push(caches.delete(CACHE)); } catch (e) {}
    try { if (window.indexedDB) fertig.push(new Promise(function (ok) { var q = indexedDB.deleteDatabase('ds-' + KURZ + '-fotos'); q.onsuccess = q.onerror = q.onblocked = function () { ok(); }; })); } catch (e) {}
    return Promise.all(fertig).catch(function () {});
  }
  var vollGemeldet = false;
  function voll() { if (!vollGemeldet) { vollGemeldet = true; hinweis(T('Der Speicher dieses Browsers ist voll. Diese Änderung gilt nur, bis du die Seite neu lädst.', 'This browser’s storage is full. This change only lasts until you reload the page.')); } }

  // ------------------------------------------------------------------ Texte (Sprache des Hauses)
  function T(de, en) { return SPRACHE === 'de' ? de : en; }

  // ------------------------------------------------------------------ Wege
  function relativ(url) {   // Pfad ab der Wurzel des Hauses, ohne Abfrage
    var p = url.pathname;
    try { p = decodeURIComponent(p); } catch (e) {}
    if (BASIS && p.indexOf(BASIS + '/') === 0) p = p.slice(BASIS.length);
    return p;
  }
  function absolut(rel) { return BASIS + rel; }
  var routen = [];
  /* Weg anmelden: methode 'GET' | 'POST' | 'PUT' | 'DELETE' | '*', muster RegExp auf den relativen Pfad, fn(anfrage) → Antwort oder Promise.
     anfrage: { methode, pfad, url, suche (URLSearchParams), rumpf (Text), json (gelesen oder null), treffer (RegExp-Ergebnis), formular (FormData|null), blob } */
  function route(methode, muster, fn) { routen.push({ m: methode, re: muster, fn: fn }); }

  // ------------------------------------------------------------------ Antworten
  function antwort(daten, status, art) {
    status = status || 200;
    if (status === 204) return new Response(null, { status: 204 });
    if (daten instanceof Blob) return new Response(daten, { status: status, headers: { 'Content-Type': daten.type || art || 'application/octet-stream' } });
    if (typeof daten === 'string') return new Response(daten, { status: status, headers: { 'Content-Type': art || 'text/plain; charset=utf-8' } });
    return new Response(JSON.stringify(daten == null ? {} : daten), { status: status, headers: { 'Content-Type': 'application/json; charset=utf-8' } });
  }
  function fehler(status, stichwort, text, mehr) {
    var d = { ok: false, fehler: text, stichwort: stichwort };
    for (var k in mehr || {}) d[k] = mehr[k];
    return antwort(d, status);
  }

  // ------------------------------------------------------------------ Stände: gespeicherter Stand eines GET-Wegs, sonst die ausgelieferte Datei
  /* stand(rel) liest den Stand eines Wegs (z. B. '/_werkzeuge/carte/api/stand'): zuerst aus dem Speicher, sonst die statische Datei.
     setzeStand(rel, daten) legt ihn ab; danach liefert jeder GET auf diesen Weg den gespeicherten Stand. */
  var holend = {};
  function stand(rel, ersatz) {
    var s = lies('stand:' + rel);
    if (s !== undefined) return Promise.resolve(kopie(s));
    if (!holend[rel]) holend[rel] = echtFetch(absolut(rel), { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.text();
    }).then(function (t) { delete holend[rel]; return JSON.parse(t); }, function (e) { delete holend[rel]; if (ersatz !== undefined) return kopie(ersatz); throw e; });
    return holend[rel].then(kopie);
  }
  function setzeStand(rel, daten) { schreib('stand:' + rel, daten); }
  function kopie(x) { return x == null ? x : JSON.parse(JSON.stringify(x)); }
  function sortiert(x) { if (Array.isArray(x)) return x.map(sortiert); if (x && typeof x === 'object') { var o = {}; Object.keys(x).sort().forEach(function (k) { o[k] = sortiert(x[k]); }); return o; } return x; }
  /* Fingerabdruck eines Stands (statt sha1/sha256 des Servers; die Werkzeuge vergleichen ihn nur), Länge wie beim Server */
  function kennung(d, laenge) {
    var s = JSON.stringify(sortiert(d === undefined ? null : d)), h1 = 0x811c9dc5, h2 = 0x01000193, h3 = 0x2545f491, h4 = 0x9e3779b9;
    for (var i = 0; i < s.length; i++) { var c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 16777619); h2 = Math.imul(h2 ^ c, 2246822507); h3 = Math.imul(h3 ^ c, 3266489909); h4 = Math.imul(h4 ^ c, 668265263); }
    var hex = [h1, h2, h3, h4].map(function (h) { return ('0000000' + (h >>> 0).toString(16)).slice(-8); }).join('');
    return hex.slice(0, laenge || 16);
  }
  function hashBytes(blob, laenge) {   // Fingerabdruck von Dateiinhalt (SHA-1, wenn der Browser es kann)
    return blob.arrayBuffer().then(function (buf) {
      if (window.crypto && crypto.subtle) return crypto.subtle.digest('SHA-1', buf).then(function (d) { return Array.prototype.map.call(new Uint8Array(d), function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); });
      var a = new Uint8Array(buf), h = 0x811c9dc5, g = 0x01000193, t = '';
      for (var i = 0; i < a.length; i++) { h = Math.imul(h ^ a[i], 16777619); g = Math.imul(g ^ a[i], 2246822507); }
      t = ('0000000' + (h >>> 0).toString(16)).slice(-8) + ('0000000' + (g >>> 0).toString(16)).slice(-8);
      return (t + t + t).slice(0, 40);
    }).then(function (h) { return h.slice(0, laenge || 40); });
  }
  function z2(n) { return ('0' + n).slice(-2); }
  function jetzt() { var d = new Date(); return d.getFullYear() + '-' + z2(d.getMonth() + 1) + '-' + z2(d.getDate()) + 'T' + z2(d.getHours()) + ':' + z2(d.getMinutes()) + ':' + z2(d.getSeconds()); }
  function heute() { return jetzt().slice(0, 10); }

  // ------------------------------------------------------------------ Dateien, die im Browser entstehen (hochgeladene Bilder u. a.)
  /* Hochgeladene Fotos, Schriften, PDFs: im Cache des Browsers (Cache Storage «haus-demo-<haus>») unter dem Weg, unter dem der Server sie
     ausliefern würde. fetch holt sie von dort; <img>, @font-face und Links bekommen sie über den Service Worker (demo-sw.js in der Wurzel). */
  var CACHE = 'haus-demo-' + KURZ;
  function cacheOffen() { try { return window.caches ? caches.open(CACHE) : Promise.reject(new Error('kein Cache')); } catch (e) { return Promise.reject(e); } }
  var dateienFluechtig = {};
  function dateiIndex() { return lies('dateien') || []; }
  function dateiAblegen(rel, blob, art) {
    var ix = dateiIndex(); if (ix.indexOf(rel) < 0) { ix.push(rel); schreib('dateien', ix); }
    if (!(blob instanceof Blob)) blob = typeof blob === 'string' && /^data:/.test(blob) ? dataZuBlob(blob) : new Blob([blob], { type: art || 'application/octet-stream' });
    dateienFluechtig[rel] = blob;
    return cacheOffen().then(function (c) {
      return c.put(new Request(absolut(rel)), new Response(blob, { headers: { 'Content-Type': art || blob.type || 'application/octet-stream', 'Content-Length': String(blob.size) } }));
    }).then(function () { return true; }, function () { return false; });
  }
  function dateiHolen(rel) {
    if (dateienFluechtig[rel]) return Promise.resolve(dateienFluechtig[rel]);
    return cacheOffen().then(function (c) { return c.match(new Request(absolut(rel))); }).then(function (r) { return r ? r.blob() : null; }, function () { return null; });
  }
  function dateiWeg(rel) { delete dateienFluechtig[rel]; schreib('dateien', dateiIndex().filter(function (x) { return x !== rel; })); return cacheOffen().then(function (c) { return c.delete(new Request(absolut(rel))); }, function () { return false; }); }
  function alsDataUrl(blob) { return new Promise(function (ok, nein) { var r = new FileReader(); r.onload = function () { ok(r.result); }; r.onerror = nein; r.readAsDataURL(blob); }); }
  function dataZuBlob(d) {
    var m = /^data:([^;,]*)(;base64)?,(.*)$/.exec(d || ''); if (!m) return new Blob([]);
    var roh = m[2] ? atob(m[3]) : decodeURIComponent(m[3]), a = new Uint8Array(roh.length);
    for (var i = 0; i < roh.length; i++) a[i] = roh.charCodeAt(i);
    return new Blob([a], { type: m[1] || 'application/octet-stream' });
  }

  // ------------------------------------------------------------------ fetch im Demo-Modus
  /* Ausnahme: der Besuchs-Melder der Website (assets/besuch.js → ntfy.sh) meldet weiter, ob jemand die Demo öffnet (Robert 12.11.2026: Melder auf jeder Seite eines Kunden). */
  var MELDER = /^https:\/\/(ntfy\.sh|catgun-melder\.melder\.workers\.dev)\//;   // seit 07.12.2026 über den Weiterleiter des Hauses
  function lokaleAdresse(u) { return /^(127\.0\.0\.1|localhost|\[::1\]|0\.0\.0\.0)$/.test(u.hostname) && u.origin !== location.origin; }
  var unbekannt = window.HAUS_DEMO_UNBEKANNT = [];

  function demoFetch(eingabe, optionen) {
    var anf;
    try { anf = (typeof Request !== 'undefined' && eingabe instanceof Request) ? eingabe : new Request(eingabe, optionen); }
    catch (e) { return echtFetch(eingabe, optionen); }
    var url = new URL(anf.url, location.href);
    var methode = (anf.method || 'GET').toUpperCase();
    if (lokaleAdresse(url)) return Promise.resolve(new Response(null, { status: 204, headers: { 'X-Werkzeug': 'aus' } }));   // kein Abruf an diesen Rechner
    if (url.origin !== location.origin) {
      if (methode === 'GET' || methode === 'HEAD' || MELDER.test(url.href)) return echtFetch(eingabe, optionen);
      return Promise.resolve(antwort({ ok: true, demo: true }, 200));   // nichts nach aussen senden
    }
    var rel = relativ(url);
    var r = null, treffer = null;
    for (var i = 0; i < routen.length; i++) {
      var x = routen[i];
      if ((x.m === '*' || x.m === methode || (x.m === 'GET' && methode === 'HEAD')) && (treffer = x.re.exec(rel))) { r = x; break; }
    }
    if (!r && methode === 'GET') {
      var gespeichert = lies('stand:' + rel);
      if (gespeichert !== undefined) return Promise.resolve(antwort(gespeichert));
      return dateiHolen(rel).then(function (b) { return b ? antwort(b) : echtFetch(eingabe, optionen); });
    }
    if (!r && methode === 'HEAD') return echtFetch(eingabe, optionen);
    var kopf = anf.headers.get('Content-Type') || '';
    var lesen = methode === 'GET' || methode === 'HEAD' ? Promise.resolve(null)
      : /multipart\/form-data/i.test(kopf) ? anf.formData().then(function (f) { return { formular: f }; }, function () { return {}; })
      : /^(image|application\/octet-stream|application\/pdf|font|video|audio)/i.test(kopf) ? anf.blob().then(function (b) { return { blob: b }; })
      : anf.text().then(function (t) { return { text: t }; });
    return lesen.then(function (inhalt) {
      inhalt = inhalt || {};
      var json = null;
      if (inhalt.text) { try { json = JSON.parse(inhalt.text); } catch (e) {} }
      var a = { methode: methode, pfad: rel, url: url, suche: url.searchParams, rumpf: inhalt.text || '', json: json, formular: inhalt.formular || null, blob: inhalt.blob || null, treffer: treffer, kopf: anf.headers };
      if (!r) {
        unbekannt.push(methode + ' ' + rel);
        return antwort({ ok: true, demo: true });
      }
      return Promise.resolve().then(function () { return r.fn(a); }).then(function (x) {
        if (x instanceof Response) return x;
        return antwort(x);
      }, function (e) {
        if (e instanceof Response) return e;
        console.warn('[Demo]', methode, rel, e);
        return fehler(500, 'DEMO', String(e && e.message || e));
      });
    });
  }
  if (echtFetch) window.fetch = demoFetch;

  /* Links auf Dateien, die die Demo abgelegt hat (PDFs, Fotos): Browser holen <a href download> und neue Tabs nicht immer über den Service Worker.
     Ein Klick gibt die Datei darum als blob:-Adresse weiter (Herunterladen bzw. Öffnen). */
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest && e.target.closest('a[href]');
    if (!a || e.defaultPrevented) return;
    var u; try { u = new URL(a.href, location.href); } catch (x) { return; }
    if (u.origin !== location.origin) return;
    var rel = relativ(u), ix = dateiIndex();
    if (ix.indexOf(rel) < 0 && ix.indexOf(rel + u.search) < 0) return;
    e.preventDefault(); e.stopPropagation();
    var neuerTab = !a.hasAttribute('download') && (a.target === '_blank' || e.metaKey || e.ctrlKey);
    var fenster = neuerTab ? window.open('', '_blank') : null;
    dateiHolen(ix.indexOf(rel + u.search) >= 0 ? rel + u.search : rel).then(function (b) {
      if (!b) { if (fenster) fenster.close(); location.href = a.href; return; }
      var url = URL.createObjectURL(b);
      if (fenster) { fenster.location.href = url; return; }
      var l = document.createElement('a'); l.href = url; l.download = a.getAttribute('download') || rel.split('/').pop() || 'file'; l.style.display = 'none';
      document.body.appendChild(l); l.click(); setTimeout(function () { URL.revokeObjectURL(url); l.remove(); }, 4000);
    });
  }, true);

  // Beacons an den eigenen Server (Fehlermeldungen, Zählung) laufen ins Leere, ausser dem Besuchs-Melder
  try {
    var echtBeacon = navigator.sendBeacon && navigator.sendBeacon.bind(navigator);
    if (echtBeacon) navigator.sendBeacon = function (u) { try { if (MELDER.test(new URL(u, location.href).href)) return echtBeacon.apply(navigator, arguments); } catch (e) {} return true; };
  } catch (e) {}

  // ------------------------------------------------------------------ Hinweis und Knopf «Demo zurücksetzen»
  var hinweisZeit;
  function hinweis(text) {
    var el = document.querySelector('.haus-demo-hinweis');
    if (!el) { el = document.createElement('div'); el.className = 'haus-demo-hinweis'; el.setAttribute('role', 'status'); el.setAttribute('data-haus-demo', ''); (document.body || document.documentElement).appendChild(el); }
    el.textContent = text;
    requestAnimationFrame(function () { el.classList.add('da'); });
    clearTimeout(hinweisZeit); hinweisZeit = setTimeout(function () { el.classList.remove('da'); }, 3800);
  }
  function fragenUndZuruecksetzen() {
    if (!window.confirm(T('Alle Änderungen dieser Demo löschen und neu beginnen?', 'Delete all changes in this demo and start over?'))) return;
    zuruecksetzen().then(function () { location.reload(); });
  }
  function stil() {
    if (document.querySelector('style[data-haus-demo]')) return;
    var st = document.createElement('style');
    st.setAttribute('data-haus-demo', '');
    st.textContent = '.haus-demo-knopf{position:fixed;right:16px;bottom:16px;z-index:2147483000;display:inline-flex;align-items:center;gap:8px;min-height:36px;padding:0 14px;border-radius:18px;border:1px solid rgba(255,255,255,.25);background:#1d1d1b;color:#fff;font:500 13px/1 system-ui,-apple-system,"Segoe UI",sans-serif;letter-spacing:.01em;cursor:pointer;box-shadow:0 6px 18px -8px rgba(0,0,0,.45)}'
      + '.haus-demo-knopf:hover{background:#000}.haus-demo-knopf:focus-visible{outline:2px solid #fff;outline-offset:2px}'
      + '.haus-demo-knopf b{font-weight:600;opacity:.65;text-transform:uppercase;letter-spacing:.08em;font-size:13px}'
      + '.haus-demo-hinweis{position:fixed;left:50%;bottom:64px;z-index:2147483001;max-width:min(560px,calc(100vw - 32px));transform:translate(-50%,12px);opacity:0;pointer-events:none;padding:12px 16px;border-radius:10px;background:#1d1d1b;color:#fff;font:400 14px/1.4 system-ui,-apple-system,"Segoe UI",sans-serif;transition:opacity .2s,transform .2s;box-shadow:0 10px 30px -12px rgba(0,0,0,.5)}'
      + '.haus-demo-hinweis.da{opacity:1;transform:translate(-50%,0)}'
      + '@media print{.haus-demo-knopf,.haus-demo-hinweis{display:none}}';
    document.head.appendChild(st);
  }
  /* «Demo zurücksetzen» steht als letzter Eintrag im Fuss der Seitenleiste der Werkzeuge (.rfuss / .dx-rfuss, wie «Short tour»), im Aufbau des Eintrags davor.
     Wo es keine Seitenleiste gibt (Website), steht ein kleiner Knopf in einer freien Ecke. */
  var FUSS = '.rfuss, .dx-rfuss, .nl-rfuss, .ms-fuss';
  function eintrag(fuss) {
    if (fuss.querySelector('[data-haus-demo]')) return true;
    var vorbild = [].slice.call(fuss.children).filter(function (x) { return (x.tagName === 'A' || x.tagName === 'BUTTON') && x.textContent.trim(); }).pop();
    if (!vorbild) return false;
    var a = vorbild.cloneNode(true);
    a.removeAttribute('target'); a.removeAttribute('rel'); a.removeAttribute('data-akt'); a.removeAttribute('aria-current'); a.removeAttribute('id');
    a.className = String(vorbild.className || '').replace(/\b(jetzt|zustand|rot|an|aktiv)\b/g, '').trim();
    if (a.tagName === 'A') { a.setAttribute('href', '#demo'); a.setAttribute('role', 'button'); } a.setAttribute('data-haus-demo', '');
    var b = a.querySelector('b'), i = a.querySelector('i'), sp = [].slice.call(a.querySelectorAll('span')).filter(function (x) { return !x.querySelector('span'); }).pop();
    if (b) b.textContent = T('Demo zurücksetzen', 'Reset demo'); else if (sp) sp.textContent = T('Demo zurücksetzen', 'Reset demo'); else a.appendChild(document.createTextNode(T('Demo zurücksetzen', 'Reset demo')));
    if (i) i.textContent = T('Alle Änderungen löschen', 'Delete all changes');
    if (a.tagName === 'BUTTON') a.type = 'button';
    var svg = a.querySelector('svg');
    if (svg) svg.innerHTML = '<path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4.3h4.3" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>';
    a.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); fragenUndZuruecksetzen(); });
    fuss.appendChild(a);
    return true;
  }
  function knopf() {
    if (window.top !== window) return;   // nicht in eingebetteten Ansichten
    stil();
    var ecke = null, versuche = 0;
    function pruefen() {
      var fuesse = [].slice.call(document.querySelectorAll(FUSS));
      fuesse.forEach(eintrag);
      /* erreichbar: sichtbar oder durch Scrollen der Seite erreichbar (die Leisten fahren mit); in Werkzeugen, deren Seite nicht scrollt
         (Print & feed), liegt der Fuss der Leiste sonst unter dem Fensterrand */
      var scrollt = document.documentElement.scrollHeight > innerHeight + 4;
      var drin = [].slice.call(document.querySelectorAll('a[data-haus-demo], button[data-haus-demo]:not(.haus-demo-knopf)')).some(function (el) {
        var r = el.getBoundingClientRect(); if (!r.height || !el.offsetParent) return false;
        return r.bottom <= innerHeight && r.top >= 0 || scrollt;
      });
      if (drin && ecke) { ecke.remove(); ecke = null; }
      if (!drin && !ecke && ++versuche > 6) ecke = eckknopf();
    }
    pruefen();
    var t = setInterval(pruefen, 700);
    setTimeout(function () { clearInterval(t); }, 6000);
    var rz; addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(function () { versuche = 99; pruefen(); }, 300); });
    try { new MutationObserver(function () { if (document.querySelector('.rfuss, .dx-rfuss, .nl-rfuss, .ms-fuss') && !document.querySelector('.rfuss [data-haus-demo], .dx-rfuss [data-haus-demo]')) pruefen(); }).observe(document.body, { childList: true, subtree: true }); } catch (e) {}
  }
  function eckknopf() {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'haus-demo-knopf'; b.setAttribute('data-haus-demo', '');
    b.innerHTML = '<b>Demo</b><span></span>';
    b.querySelector('span').textContent = T('Demo zurücksetzen', 'Reset demo');
    b.title = T('Alle Änderungen dieser Demo in diesem Browser löschen', 'Delete all changes made in this demo in this browser');
    b.addEventListener('click', fragenUndZuruecksetzen);
    document.body.appendChild(b);
    platz(b);
    var warte;
    var spaeter = function () { clearTimeout(warte); warte = setTimeout(function () { platz(b); }, 250); };
    addEventListener('resize', spaeter); addEventListener('scroll', spaeter, true);
    setTimeout(function () { platz(b); }, 1500);
    return b;
  }
  /* Der Knopf sucht sich eine Ecke, in der unter ihm nichts zum Anklicken liegt (Knöpfe, Links, Eingaben der Werkzeuge):
     unten rechts, unten links, oben rechts, oben links, unten Mitte. */
  var ECKEN = [{ right: '16px', bottom: '16px' }, { left: '16px', bottom: '16px' }, { right: '16px', top: '16px' }, { left: '16px', top: '16px' }, { left: '50%', bottom: '16px', transform: 'translateX(-50%)' }];
  var BEDIENBAR = 'a,button,input,select,textarea,label,summary,[role="button"],[role="tab"],[onclick],[tabindex]:not([tabindex="-1"]),[contenteditable="true"]';
  function frei(b) {
    var r = b.getBoundingClientRect(), punkte = [[r.left + 2, r.top + 2], [r.right - 2, r.top + 2], [r.left + 2, r.bottom - 2], [r.right - 2, r.bottom - 2], [(r.left + r.right) / 2, (r.top + r.bottom) / 2]];
    for (var i = 0; i < punkte.length; i++) {
      var l = document.elementsFromPoint(punkte[i][0], punkte[i][1]) || [];
      for (var j = 0; j < l.length; j++) {
        var el = l[j]; if (el === b || b.contains(el) || el === document.documentElement || el === document.body) continue;
        var t = el.closest && el.closest(BEDIENBAR); if (!t || t.closest('[data-haus-demo]')) continue;
        var q = t.getBoundingClientRect(); if (q.width * q.height > 0.4 * innerWidth * innerHeight) continue;   // ganze Flächen (Hauptbereich mit tabindex) zählen nicht
        return false;
      }
    }
    return true;
  }
  function platz(b) {
    var alt = b.style.cssText;
    b.style.pointerEvents = 'none';
    for (var i = 0; i < ECKEN.length; i++) {
      b.style.left = b.style.right = b.style.top = b.style.bottom = 'auto'; b.style.transform = 'none';
      Object.keys(ECKEN[i]).forEach(function (k) { b.style[k] = ECKEN[i][k]; });
      if (frei(b)) { b.style.pointerEvents = ''; return; }
    }
    b.style.cssText = alt; b.style.pointerEvents = '';
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', knopf); else knopf();

  /* Statisch liegt das Haus unter einem Präfix (D.basis). Bildwege, die ein Werkzeug erst im Browser mit «/» am Anfang zusammensetzt
     (z. B. Visitors: src="/assets/bild/…"), erreicht der Bau nicht; sie bekommen hier das Präfix. */
  if (BASIS) {
    /* Links ebenso; «/website/…» (so liefern die Server lokal die Website aus) liegt statisch in der Wurzel des Hauses (z. B. Knopf «Website» im Sticker editor). */
    var praefix = function (el) {
      var tag = (el.tagName || '').toUpperCase();
      if (!/^(IMG|SOURCE|IMAGE|A)$/.test(tag)) return;
      ['src', 'href', 'xlink:href'].forEach(function (at) {
        var v = el.getAttribute && el.getAttribute(at);
        if (!v || v.charAt(0) !== '/' || v.charAt(1) === '/' || v === BASIS || v.indexOf(BASIS + '/') === 0) return;
        if (tag === 'A' && /^\/website(\/|$)/.test(v)) v = v.replace(/^\/website/, '') || '/';
        el.setAttribute(at, BASIS + v);
      });
    };
    var bilderSuchen = function (wurzel) { if (!wurzel.querySelectorAll) return; praefix(wurzel); wurzel.querySelectorAll('img, source, image, a[href]').forEach(praefix); };
    try {
      new MutationObserver(function (liste) {
        liste.forEach(function (m) { if (m.type === 'attributes') praefix(m.target); else m.addedNodes.forEach(function (n) { if (n.nodeType === 1) bilderSuchen(n); }); });
      }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['src', 'href'] });
    } catch (e) {}
  }

  // Service Worker: liefert Dateien aus dem Demo-Cache auch an <img>, @font-face und Links (nur wo es ihn gibt: https, localhost)
  try {
    if ('serviceWorker' in navigator && window.top === window) navigator.serviceWorker.register(BASIS + '/' + 'demo-sw.js?haus=' + encodeURIComponent(KURZ), { scope: BASIS + '/' }).catch(function () {});
  } catch (e) {}

  /* Brand book editor meldet «Entwurf gespeichert» an die anderen offenen Werkzeuge (BroadcastChannel). Lokal kommt das nie an (je Werkzeug ein Port);
     in der Demo liegen alle Werkzeuge auf einer Adresse. Damit Brand book und Sticker editor wie lokal den veröffentlichten Stand zeigen, geht nur «stand» weiter. */
  try {
    if (window.BroadcastChannel) {
      var echtPost = BroadcastChannel.prototype.postMessage;
      BroadcastChannel.prototype.postMessage = function (m) { if (m && typeof m === 'object' && m.art === 'entwurf') return; return echtPost.apply(this, arguments); };
    }
  } catch (e) {}

  window.HAUS_DEMO = {
    aktiv: true, kurz: KURZ, basis: BASIS, speicher: DA,
    route: route, antwort: antwort, fehler: fehler, stand: stand, setzeStand: setzeStand,
    lies: lies, schreib: schreib, weg: weg, kopie: kopie, hinweis: hinweis, T: T,
    dateiAblegen: dateiAblegen, dateiHolen: dateiHolen, dateiWeg: dateiWeg, alsDataUrl: alsDataUrl, dataZuBlob: dataZuBlob,
    kennung: kennung, hashBytes: hashBytes, jetzt: jetzt, heute: heute, sortiert: sortiert,
    absolut: absolut, relativ: relativ, echtFetch: echtFetch, zuruecksetzen: zuruecksetzen, schluessel: alleSchluessel
  };

  /* ================================================================== Wege der Werkzeuge
     Je Werkzeug die Schreibwege des Servers, im Browser nachgebildet. GET-Wege ohne Eintrag liefern den gespeicherten Stand
     (setzeStand) oder die ausgelieferte Datei. */
  var D = window.HAUS_DEMO;
  
  /* ---- wege/00-allgemein.js ---- */
  /* Allgemein: Fehlermelder der Werkzeuge (api/fehler, /studio/api/fehler) nehmen an und verwerfen, wie ein Server, der nur mitschreibt. */
  D.route('POST', /^\/studio\/api\/fehler$/, function () { return D.antwort(null, 204); });
  D.route('POST', /^\/_werkzeuge\/[a-z-]+\/api\/(fehler|fehler_leeren)$/, function () { return { ok: true }; });
  D.route('POST', /^\/api\/fehler$/, function () { return { ok: true }; });


  /* ---- wege/bureau.js ---- */
  /* Edit website (bureau): der Server der Vorlage (bureau/stamm/werkzeuge/website/api.py mit schicht.py, unterbau/speicher.py), nachgebaut im Browser.
     Art wie die alte Vorführung «Ihr Haus» (werkzeuge/kontor/vorfuehrung.js der Agentur-Seite), übertragen auf die heutige API (englische Meldungen,
     Angaben, Hinweis, Fotos hochladen, Fassungen). Seiten, Stellen und Fotos kommen aus _haus/demo/bureau-daten.json (aufnahme/bureau.py, mit dem
     Code der Vorlage aufgenommen). Speicher: D.lies/D.schreib «bureau:speicher» (live, entwurf, verlauf, protokoll), eigene Fotos «bureau:fotos»
     (Dateien im Demo-Cache unter assets/bild/…), Online-Seiten nach «Publish» im Demo-Cache unter ihrem Weg in der Wurzel des Hauses
     (dort liegt statisch die Website; der Service Worker liefert sie, «View website» zeigt so den veröffentlichten Stand). */
  (function () {
    var DATEN = null, laden = null, KLEIN = null, kleinLaden = null, ZEIT = '';
    function daten() {
      if (DATEN) return Promise.resolve(DATEN);
      if (!laden) laden = D.echtFetch(D.absolut('/_haus/demo/bureau-daten.json'), { cache: 'no-store' }).then(function (r) {
        if (!r.ok) throw new Error('bureau-daten.json ' + r.status);
        return r.json();
      }).then(function (d) { DATEN = d; ZEIT = d.zeit; return d; }, function (e) { laden = null; throw e; });
      return laden;
    }
    function mit(fn) { return function (a) { return daten().then(function () { return fn(a); }); }; }

    var SK = 'bureau:speicher', FK = 'bureau:fotos', OK = 'bureau:online';
    var FEST_NAME = { header: 'Header and menu', nav: 'Menu', footer: 'Page footer' };
    var FELD = { texte: 'h', bilder: 'b', links: 'h', aus: 'h', seo: 'h' };
    var ARTEN = ['texte', 'bilder', 'links', 'aus', 'seo'];
    var PROTOKOLL_WAS = { grundstand: 'first version', entwurf: 'draft saved', veroeffentlicht: 'published', verworfen: 'draft discarded', zurueckgeholt: 'earlier version restored', 'aus-sicherung': 'taken from the backup' };
    var MONATE = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
    var W_ = '[\\p{L}\\p{N}_]', D_ = '\\p{Nd}';   // \w und \d wie in Python (Unicode)

    function F(status, stichwort, text, mehr) { return D.fehler(status, stichwort, text, mehr); }
    function kopie(x) { return D.kopie(x); }
    function gleichD(a, b) { return JSON.stringify(D.sortiert(a === undefined ? null : a)) === JSON.stringify(D.sortiert(b === undefined ? null : b)); }
    function kennung(d) { return D.kennung(d, 16); }
    function leer() { return { texte: [], bilder: [], links: [], aus: [], hinweis: {}, seo: [], angaben: {} }; }
    function istLeer(c) { c = c || {}; return !ARTEN.some(function (k) { return (c[k] || []).length; }) && !Object.keys(c.hinweis || {}).length && !Object.keys(c.angaben || {}).length; }
    function schicht(d) {
      var c = leer();
      if (d && typeof d === 'object' && !Array.isArray(d)) Object.keys(c).forEach(function (k) { if (Array.isArray(c[k]) ? Array.isArray(d[k]) : (d[k] && typeof d[k] === 'object' && !Array.isArray(d[k]))) c[k] = d[k]; });
      return c;
    }
    var ent = null;
    function unesc(s) { if (!ent) ent = document.createElement('textarea'); ent.innerHTML = String(s); return ent.value; }
    function klar(s) { return unesc(String(s == null ? '' : s).replace(/<[^>]*>/g, ' ')).replace(/­/g, '').replace(/\s+/g, ' ').trim(); }
    function esc(s, quote) { s = String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); return quote ? s.replace(/"/g, '&quot;').replace(/'/g, '&#x27;') : s; }
    function reEsc(s) { return String(s).replace(/[.*+?^${}()|[\]\\\/-]/g, '\\$&'); }
    function zs(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }

    // ------------------------------------------------------------------ Speicher (wie unterbau/speicher.py)
    function sp() {
      var s = D.lies(SK);
      if (!s || typeof s !== 'object') s = { live: leer(), entwurf: null, verlauf: [], protokoll: [{ zeit: ZEIT, was: 'grundstand', wer: 'werkzeug', kennung: kennung(leer()) }] };
      return s;
    }
    function spSchreib(s) { D.schreib(SK, s); }
    function lesen(s) {
      var kl = s.live != null ? kennung(s.live) : null, ke = s.entwurf != null ? kennung(s.entwurf) : null;
      return { live: s.live, entwurf: s.entwurf, kennung_live: kl, kennung_entwurf: ke, offen: s.entwurf != null && (s.live == null || ke !== kl) };
    }
    function vermerk(s, was, wer, mehr) {
      var z = { zeit: D.jetzt(), was: was, wer: wer || '' };
      for (var k in mehr || {}) z[k] = mehr[k];
      s.protokoll.unshift(z);
      if (s.protokoll.length > 300) s.protokoll.length = 300;
    }
    function arbeits(s) { return schicht(s.entwurf != null ? s.entwurf : s.live); }
    function konflikt(text) { return F(409, 'konflikt', text || 'Someone else changed this in another window.'); }
    function fassungLesen(s, name) {
      var f = /^[0-9]{8}-[0-9]{6}-[0-9a-f]{16}$/.test(name || '') ? s.verlauf.filter(function (v) { return v.fassung === name; })[0] : null;
      if (!f) throw F(404, 'unbekannt', 'Unknown version');
      return f;
    }

    // ------------------------------------------------------------------ Seiten, Stellen, Fotos der Website
    function seiten() { return Object.keys(DATEN.seiten); }
    function seite(n) { var p = DATEN.seiten[n]; if (!p) throw F(404, 'seite-unbekannt', '“' + n + '” is not a page of this website.'); return p; }
    function name(n) { return DATEN.namen[n] || n; }
    function stelleVon(n, h, nr) { return seite(n).texte.filter(function (t) { return t.h === h && t.n === nr; })[0] || null; }
    function html(n, st) { return seite(n).src.slice(st.s, st.e); }
    function regel(c, art, s, a, n) { var f = FELD[art]; return (c[art] || []).filter(function (x) { return x.seite === s && x[f] === a && +(x.n || 0) === n; })[0] || null; }
    function wegR(c, art, s, a, n) { var f = FELD[art]; c[art] = (c[art] || []).filter(function (x) { return !(x.seite === s && x[f] === a && +(x.n || 0) === n); }); }
    function schluessel(art, s, a, n) { return art + '|' + s + '|' + a + '|' + n; }
    function kontext(n, st) { return seite(n).kontext[st.h + '|' + st.n] || ['', '', '', 0]; }
    function gleiche(n, st) {
      var kx = JSON.stringify(kontext(n, st)), aus = [];
      seiten().forEach(function (m) {
        var p = seite(m);
        Object.keys(p.kontext).forEach(function (key) {
          var i = key.lastIndexOf('|'), h = key.slice(0, i), nr = +key.slice(i + 1);
          if (h === st.h && JSON.stringify(p.kontext[key]) === kx && !(stelleVon(m, h, nr) || {}).zu) aus.push({ seite: m, n: nr });
        });
      });
      return aus;
    }
    function ahnen(n, blk, c) {
      var p = seite(n), aus = [];
      while (blk != null) {
        var b = p.bloecke[blk];
        if (!b.fest && !b.zu) aus.push({ h: b.h, n: b.n, tag: b.tag, t: b.t.slice(0, 90), aus: !!regel(c, 'aus', n, b.h, b.n) });
        blk = b.eltern;
      }
      return aus;
    }
    // Eigene Fotos (wie api._hochgeladen, _spender_eigene): {schlüssel: {w, h, alt, breiten, name, zeit}}
    function eigene() { var e = D.lies(FK); return e && typeof e === 'object' ? e : {}; }
    function eigenTag(k, m) {
      var o = DATEN.foto_ziel, br = m.breiten, mitte = br.filter(function (w) { return w >= 900; })[0] || br[br.length - 1];
      return '<img src="' + o + '/' + k + '-' + mitte + '.webp" srcset="' + br.map(function (w) { return o + '/' + k + '-' + w + '.webp ' + w + 'w'; }).join(', ') + '" width="' + m.w + '" height="' + m.h + '" alt="' + esc(m.alt || '', true) + '">';
    }
    function spender() {
      var aus = {}; Object.keys(DATEN.spender).forEach(function (k) { aus[k] = DATEN.spender[k]; });
      if (DATEN.hochladen) { var e = eigene(); Object.keys(e).sort().forEach(function (k) { aus[k] = eigenTag(k, e[k]); }); }
      return aus;
    }
    function rohAttr(tag, n) { var m = new RegExp('\\s' + reEsc(n) + '="([^"]*)"').exec(tag); return m ? m[1] : null; }
    function kurz(b) {
      if (Object.prototype.hasOwnProperty.call(DATEN.kurz_bild, b)) return DATEN.kurz_bild[b];
      var t = spender()[b]; if (!t) return '';
      var satz = rohAttr(t, 'data-srcset') || rohAttr(t, 'srcset');
      return satz ? satz.split(',')[0].trim().split(' ')[0] : (rohAttr(t, 'data-src') || rohAttr(t, 'src') || '');
    }

    // ------------------------------------------------------------------ Was offen ist (wie api.aenderungen)
    function paar(art, c, s) {
      var f = FELD[art], a = {}, b = {}, keys = [];
      (s[art] || []).forEach(function (x) { var k = x.seite + '\u0001' + x[f] + '\u0001' + (+(x.n || 0)); a[k] = x; if (keys.indexOf(k) < 0) keys.push(k); });
      (c[art] || []).forEach(function (x) { var k = x.seite + '\u0001' + x[f] + '\u0001' + (+(x.n || 0)); b[k] = x; if (keys.indexOf(k) < 0) keys.push(k); });
      return keys.filter(function (k) { return !gleichD(a[k], b[k]); }).map(function (k) { var t = k.split('\u0001'); return [[t[0], t[1], +t[2]], a[k], b[k]]; });
    }
    function aenderungen(c, s) {
      var aus = [];
      paar('texte', c, s).forEach(function (p) {
        var k = p[0], a = p[1], b = p[2], x = b || a;
        var e = { key: schluessel('text', k[0], k[1], k[2]), art: 'text', seite: k[0], h: k[1], n: k[2], wo: name(k[0]), was: 'Text',
          vorher: a ? klar(a.neu) : (x.alt || ''), nachher: b ? klar(b.neu) : (x.alt || ''), zurueck: !b };
        if (b && b.nur_sprachen) { e.was = 'Translation'; e.nur = true; e.nachher = Object.keys(b.sprachen || {}).map(function (q) { return q + ': ' + klar(b.sprachen[q]); }).join(' · '); }
        aus.push(e);
      });
      paar('bilder', c, s).forEach(function (p) {
        var k = p[0], a = p[1] || {}, b = p[2] || {}, x = p[2] || p[1];
        aus.push({ key: schluessel('bild', k[0], k[1], k[2]), art: 'bild', seite: k[0], b: k[1], n: k[2], wo: name(k[0]), was: 'Photo',
          vorher: a.neu || k[1], nachher: b.neu || k[1], vorher_bild: kurz(a.neu || k[1]), nachher_bild: kurz(b.neu || k[1]), alt: b.alt || x.alt_alt || '', zurueck: !p[2] });
      });
      paar('links', c, s).forEach(function (p) {
        var k = p[0], a = p[1], b = p[2], x = b || a;
        aus.push({ key: schluessel('link', k[0], k[1], k[2]), art: 'link', seite: k[0], h: k[1], n: k[2], wo: name(k[0]), was: 'Link “' + (x.t || '') + '”',
          vorher: a ? a.neu : (x.alt || ''), nachher: b ? b.neu : (x.alt || ''), zurueck: !b });
      });
      paar('aus', c, s).forEach(function (p) {
        var k = p[0], b = p[2], x = p[2] || p[1];
        aus.push({ key: schluessel('aus', k[0], k[1], k[2]), art: 'aus', seite: k[0], h: k[1], n: k[2], wo: name(k[0]),
          was: b ? 'Section hidden' : 'Section shown again', vorher: b ? (x.t || '') : '', nachher: b ? '' : (x.t || ''), zurueck: !b });
      });
      var aS = {}, bS = {}, ks = [];
      (s.seo || []).forEach(function (x) { aS[x.seite] = x; if (ks.indexOf(x.seite) < 0) ks.push(x.seite); });
      (c.seo || []).forEach(function (x) { bS[x.seite] = x; if (ks.indexOf(x.seite) < 0) ks.push(x.seite); });
      ks.forEach(function (n) {
        var a = aS[n], b = bS[n];
        if (gleichD(a, b)) return;
        var x = b || a, alt = [x.alt_titel || '', x.alt_beschreibung || ''].filter(Boolean).join(' · ');
        var t = function (y) { return [(y || {}).titel || '', (y || {}).beschreibung || ''].filter(Boolean).join(' · '); };
        aus.push({ key: schluessel('seo', n, 'kopf', 0), art: 'seo', seite: n, h: 'kopf', n: 0, wo: name(n), was: 'Google texts', vorher: t(a) || alt, nachher: t(b) || alt, zurueck: !b });
      });
      if (!gleichD(s.hinweis || {}, c.hinweis || {})) {
        var ha = s.hinweis || {}, hb = c.hinweis || {};
        aus.push({ key: 'hinweis', art: 'hinweis', seite: '', wo: 'All pages', was: 'Notice for guests', vorher: ha.an ? (ha.text || '') : '', nachher: hb.an ? (hb.text || '') : '', zurueck: false });
      }
      return aus;
    }
    function zahlAenderungen(c, s) {   // nur die Zahl (Control panel), ohne die Daten der Seiten
      var n = 0;
      ['texte', 'bilder', 'links', 'aus'].forEach(function (art) { n += paar(art, c, s).length; });
      var aS = {}, bS = {}, ks = [];
      (s.seo || []).forEach(function (x) { aS[x.seite] = x; if (ks.indexOf(x.seite) < 0) ks.push(x.seite); });
      (c.seo || []).forEach(function (x) { bS[x.seite] = x; if (ks.indexOf(x.seite) < 0) ks.push(x.seite); });
      ks.forEach(function (k) { if (!gleichD(aS[k], bS[k])) n++; });
      if (!gleichD(s.hinweis || {}, c.hinweis || {})) n++;
      return n;
    }
    function zuletztVon(s) { return s.protokoll.filter(function (z) { return z.was === 'veroeffentlicht'; })[0] || null; }
    function stand(s) {
      s = s || sp();
      var l = lesen(s), live = schicht(s.live), c = arbeits(s), ae = l.offen ? aenderungen(c, live) : [];
      return { kennung: l.kennung_entwurf || l.kennung_live, kennung_live: l.kennung_live, offen: l.offen, aenderungen: ae, zuletzt: zuletztVon(s), fehlt: 0, daten: c, angaben_neu: angabenGruppen(c, live, ae) };
    }

    // ------------------------------------------------------------------ Angaben des Hauses (wie api._muster, _angabe_orte, _op_angabe, _angaben_gruppen)
    var ZEIT_FORM = /^(\d{1,2}(?:[:.]\d{2})?)\s*([A-Za-z]{1,4})$/;
    function muster(wert, g) {
      var teile = String(wert).split(/\s+/).filter(Boolean).map(function (t) { return reEsc(esc(t)).replace(/&amp;/g, '(?:&|&amp;)'); });
      var rechts = new RegExp('^' + W_ + '$', 'u').test(String(wert).slice(-1)) ? '(?!' + W_ + ')' : '';
      return new RegExp('(?<![' + D_ + '\\p{L}\\p{N}_])' + teile.join('(?:\\s|&nbsp;|&#160;|\\u00a0)+') + rechts, 'u' + (g ? 'g' : ''));
    }
    function musterGeteilt(wert, g) {
      var m = ZEIT_FORM.exec(String(wert).trim());
      if (!m) return null;
      return new RegExp('(?<![' + D_ + '\\p{L}\\p{N}_:.])' + reEsc(m[1]) + '((?:\\s|&nbsp;)*<(?:small|span|sup|sub|b|i|em|strong)\\b[^>]*>(?:\\s|&nbsp;)*)' + reEsc(m[2]) + '(?!' + W_ + ')', 'u' + (g ? 'g' : ''));
    }
    function geteiltErsetzen(h, wert, neu) {
      var mu = musterGeteilt(wert, true);
      if (!mu) return h;
      var n = ZEIT_FORM.exec(String(neu).trim());
      return h.replace(mu, function (m, g1) { return n ? esc(n[1]) + g1 + esc(n[2]) : esc(neu) + g1; });
    }
    function trifft(w, h) { var g = musterGeteilt(w); return muster(w).test(h) || (!!g && g.test(h)); }
    function telLink(w) {
      var z = String(w).replace(/\D/g, '');
      if (String(w).trim().charAt(0) === '+') return 'tel:+' + z;
      return z.charAt(0) === '0' ? 'tel:' + (DATEN.vorwahl || '+') + z.slice(1) : 'tel:' + z;
    }
    function angabeDef(key) { var a = (DATEN.angaben_def || []).filter(function (x) { return x.key === key; })[0]; if (!a) throw F(404, 'angabe-unbekannt', 'The tool does not know this detail.'); return a; }
    function angabeOrte(c, a) {
      var jetzt = (c.angaben || {})[a.key] || a.wert, werte = [jetzt, a.wert].filter(function (w, i, l) { return w && l.indexOf(w) === i; });
      var hrefAlt = {};
      hrefAlt[a.wert] = a.link || (a.art === 'mail' ? 'mailto:' + a.wert : a.art === 'link' ? a.wert : a.art === 'telefon' ? telLink(a.wert) : null);
      var hrefOrig = hrefAlt[a.wert];
      hrefAlt[jetzt] = a.art === 'telefon' ? telLink(jetzt) : a.art === 'mail' ? 'mailto:' + jetzt : a.art === 'link' ? jetzt : null;
      var hrefs = Object.keys(hrefAlt).map(function (k) { return hrefAlt[k]; }).filter(Boolean), texte = [], links = [];
      seiten().forEach(function (n) {
        var p = seite(n);
        if (a.art !== 'link') p.texte.forEach(function (st) {
          if (st.zu) return;
          var quelle = html(n, st);
          if (!trifft(a.wert, quelle)) return;
          var r = regel(c, 'texte', n, st.h, st.n), h = r ? r.neu : quelle;
          if (werte.some(function (w) { return trifft(w, h); })) texte.push({ seite: n, h: st.h, n: st.n, html: h, t: klar(h) });
        });
        p.links.forEach(function (x) {
          if (x.zu) return;
          var r = regel(c, 'links', n, x.h, x.n), href = unesc(r ? r.neu : x.href);
          if (hrefs.indexOf(href) >= 0 && unesc(x.href) === hrefOrig) links.push({ seite: n, h: x.h, n: x.n, href: href, t: x.t });
        });
      });
      return [jetzt, texte, links];
    }
    function kurzSatz(t, n) { n = n || 110; return t.length <= n ? t : t.slice(0, n - 1) + '…'; }
    function angaben(c) {
      return { angaben: (DATEN.angaben_def || []).map(function (a) {
        var o = angabeOrte(c, a), sz = {};
        o[1].concat(o[2]).forEach(function (x) { sz[x.seite] = 1; });
        return { key: a.key, label: a.label, art: a.art, wert: o[0], original: a.wert, geaendert: o[0] !== a.wert, stellen: o[1].length, links: o[2].length, seiten: Object.keys(sz).length,
          beispiel: o[1].map(function (x) { return { seite: x.seite, name: name(x.seite), t: kurzSatz(x.t) }; }) };
      }) };
    }
    function angabenGruppen(c, live, ae) {
      var gew = [];
      (DATEN.angaben_def || []).forEach(function (a) {
        var alt = (live.angaben || {})[a.key] || a.wert, neu = (c.angaben || {})[a.key] || a.wert;
        if (alt !== neu) gew.push([a, alt, neu]);
      });
      if (!gew.length) return [];
      var ziel = function (a, wert) {
        if (a.art === 'telefon') { var z = [telLink(wert)]; if (a.link && wert === a.wert) z.push(a.link); return z; }
        return a.art === 'mail' ? ['mailto:' + wert] : a.art === 'link' ? [wert] : [];
      };
      var nachgezogen = function (t, a, alt, neu) {
        if (a.art === 'link') return t;
        var z = ZEIT_FORM.exec(alt.trim()), zn = ZEIT_FORM.exec(neu.trim());
        if (z) return t.replace(new RegExp('(?<![' + D_ + '\\p{L}\\p{N}_:.])' + reEsc(z[1]) + '(\\s*)' + reEsc(z[2]) + '(?!' + W_ + ')', 'gu'), function (m, g1) { return zn ? zn[1] + g1 + zn[2] : neu; });
        return t.replace(muster(alt, true), function () { return neu; });
      };
      var gruppen = {}, reihe = [];
      gew.forEach(function (x) { gruppen[x[0].key] = { key: x[0].key, label: x[0].label, vorher: x[1], nachher: x[2], stellen: 0, seiten: {} }; reihe.push(x[0].key); });
      ae.forEach(function (e) {
        var dabei = [];
        if (e.art === 'text' && !e.nur) {
          var t = e.vorher;
          gew.forEach(function (x) { var t2 = nachgezogen(t, x[0], x[1], x[2]); if (t2 !== t) dabei.push(x[0].key); t = t2; });
          if (t !== e.nachher) dabei = [];
        } else if (e.art === 'link') {
          dabei = gew.filter(function (x) { return ziel(x[0], x[1]).indexOf(unesc(e.vorher)) >= 0 && ziel(x[0], x[2]).indexOf(unesc(e.nachher)) >= 0; }).map(function (x) { return x[0].key; });
        }
        if (dabei.length) {
          e.angabe = dabei;
          dabei.forEach(function (k) { gruppen[k].stellen += 1; gruppen[k].seiten[e.seite] = 1; });
        }
      });
      return reihe.map(function (k) { var g = gruppen[k]; return { key: g.key, label: g.label, vorher: g.vorher, nachher: g.nachher, stellen: g.stellen, seiten: Object.keys(g.seiten).length }; }).filter(function (g) { return g.stellen; });
    }

    // ------------------------------------------------------------------ Verzeichnis, Stelle, Foto, Fotos
    function verzeichnis(n, c) {
      var p = seite(n);
      return { seite: n, name: name(n), gruppen: p.gruppen.map(function (g) {
        var ng = { h: g.h, n: g.n, titel: g.titel, tag: g.tag, fest: g.fest, zu: g.zu };
        ng.aus = g.h ? !!regel(c, 'aus', n, g.h, g.n) : false;
        ng.stellen = g.stellen.map(function (st) {
          var r = regel(c, 'texte', n, st.h, st.n), x = Object.assign({}, st, { gleich: p.mal[st.h] || 1 });
          if (r) { x.neu = klar(r.neu); x.nur = !!r.nur_sprachen; }
          return x;
        });
        ng.fotos = g.fotos.map(function (f) {
          var r = regel(c, 'bilder', n, f.b, f.n), hier = p.fotos.filter(function (x) { return x.b === f.b && x.n === f.n; })[0];
          return Object.assign({}, f, { klein: kurz((r || {}).neu || f.b) || (hier ? hier.klein_hier : ''), neu: !!r });
        });
        return ng;
      }), ausgeblendet: (c.aus || []).filter(function (a) { return a.seite === n; }).map(function (a) { return { h: a.h, n: +(a.n || 0), t: a.t || '' }; }) };
    }
    function stelle(n, h, nr, c, live) {
      var st = stelleVon(n, h, nr);
      if (!st) throw F(404, 'stelle-fehlt', 'This spot is no longer on the page.');
      var r = regel(c, 'texte', n, h, nr), rl = regel(live, 'texte', n, h, nr), original = html(n, st), kx = kontext(n, st);
      return { seite: n, seite_name: name(n), h: h, n: nr, tag: st.tag, art: st.art, zu: st.zu || '', original: original, original_text: st.t, wert: r ? r.neu : original, stand: rl ? rl.neu : original,
        geaendert: !!r, nur: !!(r && r.nur_sprachen), abschnitt: FEST_NAME[kx[0]] || kx[0], ober: kx[1] !== kx[2] ? kx[1] : '', vor: kx[2], zahl: !!st.zahl, gleiche: gleiche(n, st), sprachen: [],
        bloecke: ahnen(n, st.blk, c) };
    }
    function foto(n, b, nr, c) {
      var f = seite(n).fotos.filter(function (x) { return x.b === b && x.n === nr; })[0];
      if (!f) throw F(404, 'stelle-fehlt', 'This photo is no longer on the page.');
      var r = regel(c, 'bilder', n, b, nr), j = (r || {}).neu || b;
      return { seite: n, seite_name: name(n), b: b, n: nr, zu: f.zu || '', original: b, wert: j, klein: kurz(j), klein_original: kurz(b), alt_original: f.alt, alt: (r || {}).alt || f.alt,
        geaendert: !!r, sprachen: [], bloecke: ahnen(n, f.blk, c) };
    }
    function fotos() {
      var e = DATEN.hochladen ? eigene() : {};
      var eigen = Object.keys(e).sort().map(function (k) { return { b: k, klein: kurz(k), alt: e[k].alt || '', w: e[k].w, h: e[k].h, eigen: true }; });
      return { basis: D.absolut('/'), fotos: eigen.concat(kopie(DATEN.fotos)) };
    }

    // ------------------------------------------------------------------ Zeiten, Bereiche, Google, Sprachen
    function zahlen(c) {
      var d = kopie(DATEN.zahlen);
      d.gruppen.forEach(function (g) {
        g.zeilen.forEach(function (z) {
          var werte = {}, alle = true;
          z.orte.forEach(function (o) { var r = regel(c, 'texte', o.seite, z.h, o.n); if (r) werte[klar(r.neu)] = 1; else alle = false; });
          var w = Object.keys(werte);
          z.neu = w.length === 1 && alle ? w[0] : '';
          z.teils = w.length > 0 && !z.neu;
        });
      });
      return d;
    }
    function bereich(key, c) {
      var d = kopie((DATEN.bereiche || {})[key]);
      if (!d) throw F(404, 'bereich-aus', 'The house does not have this section.');
      d.eintraege.forEach(function (e) {
        if (e.blk) e.aus = !!regel(c, 'aus', e.seite, e.blk.h, e.blk.n);
        e.felder.forEach(function (f) {
          f.teile.forEach(function (x) {
            if ('b' in x) { var rb = regel(c, 'bilder', e.seite, x.b, x.n); x.klein = kurz((rb || {}).neu || x.b); x.alt = (rb || {}).alt || x.alt; x.neu = !!rb; }
            else if ('wert' in x) { var rl = regel(c, 'links', e.seite, x.h, x.n); x.wert = rl ? rl.neu : x.original; x.neu = !!rl; }
            else if ('original' in x) { var r = regel(c, 'texte', e.seite, x.h, x.n); x.t = r ? klar(r.neu) : x.original; x.neu = !!r; }
          });
        });
        var tf = e.felder.filter(function (f) { return f.teile.length && 't' in f.teile[0] && !('wert' in f.teile[0]); })[0];
        if (tf) e.titel = tf.teile.map(function (x) { return x.t; }).join(' ').slice(0, 120);
      });
      return d;
    }
    function google(c) {
      if (!DATEN.google) throw F(404, 'weg-unbekannt', 'Google texts are not switched on for this house.');
      var d = kopie(DATEN.google);
      d.seiten.forEach(function (x) {
        var r = regel(c, 'seo', x.seite, 'kopf', 0) || {};
        x.titel = r.titel || x.original_titel; x.beschreibung = r.beschreibung || x.original_beschreibung; x.geaendert = !!regel(c, 'seo', x.seite, 'kopf', 0);
      });
      return d;
    }
    function sprachenListe(c, live) {
      var aus = [];
      aenderungen(c, live).forEach(function (a) {
        if (a.art === 'text' && !a.zurueck) {
          var r = regel(c, 'texte', a.seite, a.h, a.n);
          if (!stelleVon(a.seite, a.h, a.n)) return;
          aus.push({ key: a.key, art: 'text', wo: a.wo, seite: a.seite, h: a.h, n: a.n, vorher: r.alt || '', nachher: klar(r.neu), nur: !!r.nur_sprachen, sp: {} });
        } else if (a.art === 'hinweis' && (c.hinweis || {}).an) {
          aus.push({ key: 'hinweis', art: 'hinweis', wo: 'All pages', vorher: a.vorher, nachher: c.hinweis.text || '', sp: {} });
        }
      });
      return { sprachen: [], zeilen: aus };
    }

    // ------------------------------------------------------------------ Eingaben säubern (wie schicht.sauber, schicht.link_gut)
    function linkGut(l) { return /^(https?:\/\/[^\s"<>]+|mailto:[^\s"<>]+|tel:[+\d][\d ]*|#[\w-]*|[\w\-./]+\.(?:html|pdf)(?:#[\w-]*)?)$/.test(l || '') && !/[\s"'<>`]/.test(l); }
    function klassenIn(h) { var k = {}; String(h || '').replace(/class="([^"]*)"/g, function (m, g) { g.split(/\s+/).forEach(function (x) { if (x) k[x] = 1; }); }); return k; }
    var ERLAUBT = { b: 1, strong: 1, i: 1, em: 1, span: 1, small: 1, a: 1, br: 1, sup: 1, sub: 1 };
    function sauber(h, klassen) {
      var tpl = document.createElement('template'); tpl.innerHTML = String(h == null ? '' : h);
      var aus = [];
      (function gang(k) {
        k.childNodes.forEach(function (x) {
          if (x.nodeType === 3) { aus.push(x.nodeValue.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/ /g, '&nbsp;')); return; }
          if (x.nodeType !== 1) return;
          var t = x.tagName.toLowerCase();
          if ((t === 'div' || t === 'p') && aus.length && aus[aus.length - 1] !== '<br>') aus.push('<br>');
          if (!ERLAUBT[t]) { gang(x.content || x); return; }
          var o = '', kl = (x.getAttribute('class') || '').split(/\s+/).filter(function (z) { return z && klassen[z]; }).join(' ');
          if (kl) o += ' class="' + kl + '"';
          if (t === 'br') { aus.push('<br' + o + '>'); return; }
          if (t === 'a') { var hr = x.getAttribute('href') || ''; if (!linkGut(hr)) { gang(x); return; } o += ' href="' + esc(hr, true) + '"' + (/^http/.test(hr) ? ' target="_blank" rel="noopener"' : ''); }
          aus.push('<' + t + o + '>'); gang(x); aus.push('</' + t + '>');
        });
      })(tpl.content);
      return aus.join('').replace(/(<br>\s*)+$/, '').replace(/[ \t\r\n]+/g, ' ').trim();
    }
    function datum(t) {
      t = String(t == null ? '' : t).trim();
      if (!t) return '';
      var m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(t);
      if (m) t = m[3] + '-' + ('0' + +m[2]).slice(-2) + '-' + ('0' + +m[1]).slice(-2);
      m = /^(\d{1,2})\.?\s+([A-Za-z]{3,9})\.?,?\s+(\d{4})$/.exec(t);
      if (m && MONATE.indexOf(m[2].slice(0, 3).toLowerCase()) >= 0) t = m[3] + '-' + ('0' + (MONATE.indexOf(m[2].slice(0, 3).toLowerCase()) + 1)).slice(-2) + '-' + ('0' + +m[1]).slice(-2);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(t)) throw F(422, 'datum', 'Write a date like this: 24 Dec 2026');
      var d = new Date(Date.UTC(+t.slice(0, 4), +t.slice(5, 7) - 1, +t.slice(8, 10)));
      if (isNaN(d) || d.toISOString().slice(0, 10) !== t) throw F(422, 'datum', 'This date does not exist.');
      return t;
    }

    // ------------------------------------------------------------------ Speichern in den Entwurf (wie api._op, _op_seo, _op_angabe, aendern)
    function op_(c, live, op, quittung) {
      var art = op.art, s = op.seite || '';
      if (['text', 'bild', 'link', 'aus'].indexOf(art) >= 0 && !DATEN.seiten[s]) throw F(404, 'seite-unbekannt', 'This page is not part of the website.');
      if (art === 'text') {
        var orte = op.orte || [{ seite: s, n: +(op.n || 0) }], erste = stelleVon(s, op.h, +(op.n || 0));
        if (!erste) throw F(404, 'stelle-fehlt', 'This spot is no longer on the page. Please reload the page.');
        var erlaubt = {}; (op.orte ? gleiche(s, erste) : []).forEach(function (o) { erlaubt[o.seite + '|' + o.n] = 1; }); erlaubt[s + '|' + erste.n] = 1;
        orte.forEach(function (o) {
          if (!erlaubt[o.seite + '|' + (+(o.n || 0))]) throw F(422, 'stelle-fehlt', 'One of the spots does not match this detail.');
          var st = stelleVon(o.seite, op.h, +o.n);
          if (st.zu) throw F(423, 'gesperrt', 'Another tool looks after this spot.', { werkzeug: st.zu });
          var original = html(o.seite, st), neu = sauber(op.neu == null ? '' : op.neu, klassenIn(original));
          if (!klar(neu)) throw F(422, 'leer', 'An empty text leaves a gap. To remove something, use “Hide section”.');
          if (neu.length > 6000) throw F(422, 'zu-lang', 'This text is too long for one spot.');
          var vor = regel(c, 'texte', o.seite, st.h, st.n), ue = Object.assign({}, (vor || {}).sprachen || {});
          wegR(c, 'texte', o.seite, st.h, st.n);
          var form = function (x) { return x.replace(/<[^>]*>/g, '<>').replace(/\s+/g, ' '); };
          var gleich = klar(neu) === st.t && form(neu) === form(sauber(original, klassenIn(original)));
          if (!gleich) c.texte.push({ seite: o.seite, h: st.h, n: st.n, neu: neu, alt: st.t, sprachen: ue });
          else if (Object.keys(ue).length) c.texte.push({ seite: o.seite, h: st.h, n: st.n, neu: original, alt: st.t, sprachen: ue, nur_sprachen: true });
          var rl = regel(live, 'texte', o.seite, st.h, st.n);
          quittung.push({ key: schluessel('text', o.seite, st.h, st.n), wo: name(o.seite), was: 'Text', vorher: vor ? klar(vor.neu) : st.t, nachher: klar(neu), stand: rl ? klar(rl.neu) : st.t });
        });
      } else if (art === 'bild') {
        var f = seite(s).fotos.filter(function (x) { return x.b === op.b && x.n === +(op.n || 0); })[0];
        if (!f) throw F(404, 'stelle-fehlt', 'This photo is no longer on the page.');
        if (f.zu) throw F(423, 'gesperrt', 'Another tool looks after this photo.', { werkzeug: f.zu });
        var ziel = op.neu || f.b;
        if (!spender()[ziel]) throw F(422, 'foto-unbekannt', 'This photo is not on the website.');
        var alt = zs(op.alt != null ? op.alt : f.alt).slice(0, 400), vb = regel(c, 'bilder', s, f.b, f.n), ueb = Object.assign({}, (vb || {}).alt_sprachen || {});
        wegR(c, 'bilder', s, f.b, f.n);
        if (ziel !== f.b || alt !== f.alt) c.bilder.push({ seite: s, b: f.b, n: f.n, neu: ziel, alt: alt, alt_alt: f.alt, alt_sprachen: ueb });
        quittung.push({ key: schluessel('bild', s, f.b, f.n), wo: name(s), was: 'Photo', vorher: (vb || {}).neu || f.b, nachher: ziel, vorher_bild: kurz((vb || {}).neu || f.b), nachher_bild: kurz(ziel) });
      } else if (art === 'link') {
        var x = seite(s).links.filter(function (l) { return l.h === op.h && l.n === +(op.n || 0); })[0];
        if (!x) throw F(404, 'stelle-fehlt', 'This link is no longer on the page.');
        if (x.zu) throw F(423, 'gesperrt', 'Another tool looks after this link.', { werkzeug: x.zu });
        var zl = String(op.neu || '').trim();
        if (!linkGut(zl)) throw F(422, 'link', 'An address starts with https://, mailto: or tel:, or it names a page or a PDF of the website.');
        var vl = regel(c, 'links', s, x.h, x.n);
        wegR(c, 'links', s, x.h, x.n);
        if (zl !== x.href) c.links.push({ seite: s, h: x.h, n: x.n, neu: zl, alt: x.href, t: x.t });
        quittung.push({ key: schluessel('link', s, x.h, x.n), wo: name(s), was: 'Link “' + x.t + '”', vorher: vl ? vl.neu : x.href, nachher: zl });
      } else if (art === 'aus') {
        var blk = seite(s).bloecke.filter(function (b) { return b.h === op.h && b.n === +(op.n || 0); })[0];
        if (!blk) throw F(404, 'stelle-fehlt', 'This section is no longer on the page.');
        if (blk.fest || blk.zu) throw F(423, 'gesperrt', 'This section cannot be hidden here.', { werkzeug: blk.zu || '' });
        var war = !!regel(c, 'aus', s, blk.h, blk.n);
        wegR(c, 'aus', s, blk.h, blk.n);
        if (op.an) c.aus.push({ seite: s, h: blk.h, n: blk.n, t: blk.t.slice(0, 120) });
        quittung.push({ key: schluessel('aus', s, blk.h, blk.n), wo: name(s), was: 'Section', vorher: war ? 'hidden' : 'shown', nachher: op.an ? 'hidden' : 'shown' });
      } else if (art === 'hinweis') {
        var ha = c.hinweis || {}, text = zs(op.text).slice(0, 300), link = String(op.link || '').trim();
        if (link && !linkGut(link)) throw F(422, 'link', 'An address starts with https://, mailto: or tel:, or it names a page or a PDF of the website.');
        var von = datum(op.von), bis = datum(op.bis);
        if (von && bis && von > bis) throw F(422, 'datum', '“Until” is before “From”.');
        if (op.an && !text) throw F(422, 'leer', 'A notice without text stays invisible. Write a sentence or switch the notice off.');
        var nh = { an: !!op.an, text: text, von: von, bis: bis, link: link, linktext: zs(op.linktext).slice(0, 60), sprachen: {} };
        c.hinweis = (nh.an || text) ? nh : {};
        quittung.push({ key: 'hinweis', wo: 'All pages', was: 'Notice for guests', vorher: ha.an ? (ha.text || '') : 'off', nachher: nh.an ? text : 'off' });
      } else if (art === 'wort') {
        throw F(404, 'sprache-unbekannt', 'The house does not have this language.');
      } else if (art === 'weg') {
        var key = String(op.key || '');
        if (key === 'hinweis') { c.hinweis = kopie(live.hinweis || {}); quittung.push({ key: key, wo: 'All pages', was: 'Notice for guests', vorher: 'changed', nachher: 'as published' }); }
        else {
          var t = key.split('|');
          if (t.length !== 4 || ['text', 'bild', 'link', 'aus', 'seo'].indexOf(t[0]) < 0) throw F(422, 'stelle-fehlt', 'This change does not exist.');
          var fe = { text: 'texte', bild: 'bilder', link: 'links', aus: 'aus', seo: 'seo' }[t[0]], nn = parseInt(t[3], 10), alt_ = regel(live, fe, t[1], t[2], nn);
          wegR(c, fe, t[1], t[2], nn);
          if (alt_) c[fe].push(kopie(alt_));
          quittung.push({ key: key, wo: name(t[1]), was: 'Change undone', vorher: 'changed', nachher: 'as published' });
        }
      } else if (art === 'seo') {
        if (!DATEN.seiten[s]) throw F(404, 'seite-unbekannt', 'This page is not part of the website.');
        var o0 = seite(s).seo, titel = zs(klar(String(op.titel || ''))), be = zs(klar(String(op.beschreibung || '')));
        if (!titel) throw F(422, 'leer', 'Without a title, Google shows the page with its address. Please write a title.');
        if (titel.length > 120 || be.length > 320) throw F(422, 'zu-lang', 'Google cuts off texts this long. Title at most 120 characters, description at most 320.');
        if (be && !o0[2]) throw F(422, 'stelle-fehlt', 'This page has no Google description that could be changed.');
        var vs = regel(c, 'seo', s, 'kopf', 0);
        wegR(c, 'seo', s, 'kopf', 0);
        if (titel !== o0[0] || (be && be !== o0[1])) c.seo.push({ seite: s, h: 'kopf', n: 0, titel: titel, beschreibung: be !== o0[1] ? be : '', alt_titel: o0[0], alt_beschreibung: o0[1] });
        quittung.push({ key: schluessel('seo', s, 'kopf', 0), wo: name(s), was: 'Google texts', vorher: (vs || {}).titel || o0[0], nachher: titel });
      } else if (art === 'angabe') {
        var a = angabeDef(op.key), neuW = zs(op.neu);
        if (!neuW) throw F(422, 'leer', 'A detail without a value leaves a gap on the website.');
        if (a.art === 'telefon' && !/^\+?[\d ]{8,20}$/.test(neuW)) throw F(422, 'angabe-telefon', 'A phone number has only digits and spaces, with at most one ‘+’ at the start.');
        if (a.art === 'mail' && !/^[^@\s<>"]+@[^@\s<>"]+\.[a-z]{2,}$/i.test(neuW)) throw F(422, 'angabe-mail', 'An email address looks like this: name@example.com');
        if (a.art === 'link' && !/^https:\/\/[^\s"<>]+$/.test(neuW)) throw F(422, 'link', 'An address starts with https://');
        if (neuW.length > 200) throw F(422, 'zu-lang', 'This detail is too long.');
        var or = angabeOrte(c, a), jw = or[0];
        if (neuW === jw) return;
        if (!or[1].length && !or[2].length) throw F(422, 'stelle-fehlt', 'This detail is no longer on any page.');
        var ersatz = esc(neuW);
        or[1].forEach(function (y) {
          var hh = y.html;
          [jw, a.wert].filter(function (w, i, l) { return l.indexOf(w) === i; }).forEach(function (w) { hh = geteiltErsetzen(hh.replace(muster(w, true), function () { return ersatz; }), w, neuW); });
          op_(c, live, { art: 'text', seite: y.seite, h: y.h, n: y.n, neu: hh }, []);
        });
        var zg = a.art === 'telefon' ? telLink(neuW) : a.art === 'mail' ? 'mailto:' + neuW : a.art === 'link' ? neuW : null;
        if (zg) or[2].forEach(function (y) { op_(c, live, { art: 'link', seite: y.seite, h: y.h, n: y.n, neu: zg }, []); });
        c.angaben = c.angaben || {}; c.angaben[a.key] = neuW;
        if (neuW === a.wert) delete c.angaben[a.key];
        var sz = {}; or[1].concat(or[2]).forEach(function (y) { sz[y.seite] = 1; });
        var ns = Object.keys(sz).length;
        quittung.push({ key: 'angabe|' + a.key, wo: (or[1].length === 1 ? '1 spot' : or[1].length + ' spots') + (ns === 1 ? ' on 1 page' : ' on ' + ns + ' pages'), was: a.label, vorher: jw, nachher: neuW });
      } else throw F(400, 'anfrage', 'The tool does not know this kind of change.');
    }
    function vergleiche(a, b) {   // wie Python (seite, str(h oder b), n)
      var x = [a.seite || '', String(a.h || a.b), +(a.n || 0)], y = [b.seite || '', String(b.h || b.b), +(b.n || 0)];
      for (var i = 0; i < 3; i++) { if (x[i] < y[i]) return -1; if (x[i] > y[i]) return 1; }
      return 0;
    }
    function aendern(d) {
      d = d || {};
      var ops = d.ops;
      if (!Array.isArray(ops) || !ops.length || ops.length > 400) throw F(400, 'anfrage', 'What should be changed is missing.');
      var s = sp(), l = lesen(s), jetzt = l.kennung_entwurf || l.kennung_live;
      if (d.erwartet !== jetzt) throw konflikt('Someone else changed this in another window.');
      var live = schicht(s.live), c = kopie(arbeits(s)), vorher = kopie(c), quittung = [];
      ops.forEach(function (o) { op_(c, live, o || {}, quittung); });
      ['texte', 'bilder', 'links', 'aus', 'seo'].forEach(function (k) { c[k].sort(vergleiche); });
      if (kennung(c) === kennung(vorher)) return { nichts: true, meldung: 'Nothing changed, nothing saved.', stand: stand(s) };
      s.entwurf = c; vermerk(s, 'entwurf', d.wer, { kennung: kennung(c) }); spSchreib(s);
      return { nichts: false, quittung: quittung, vorher_daten: vorher, stand: stand(s) };
    }

    // ------------------------------------------------------------------ Die Schicht über eine Seite legen (wie schicht.anwenden, _schnitte, bild_tag, hinweis_html)
    function setzeRoh(tag, n, roh) {
      var mu = new RegExp('(\\s)' + reEsc(n) + '="[^"]*"');
      if (roh == null) return tag.replace(mu, '');
      if (mu.test(tag)) return tag.replace(mu, function (m, g) { return g + n + '="' + roh + '"'; });
      var e = tag.length - (/\/>$/.test(tag) ? 2 : 1);
      return tag.slice(0, e).replace(/\s+$/, '') + ' ' + n + '="' + roh + '"' + tag.slice(e);
    }
    function attr(tag, n, wert) {
      var mu = new RegExp('(\\s)' + reEsc(n) + '(?:=(?:"[^"]*"|\'[^\']*\'|[^\\s>]+))?(?=[\\s/>])');
      if (wert == null) return tag.replace(mu, '');
      var neu = n + '="' + esc(wert, true) + '"';
      if (mu.test(tag)) return tag.replace(mu, function (m, g) { return g + neu; });
      var e = tag.length - (/\/>$/.test(tag) ? 2 : 1);
      return tag.slice(0, e).replace(/\s+$/, '') + ' ' + neu + tag.slice(e);
    }
    var HG = /background:[^;"]*url\([^)]*\)[^;"]*;?/g, HG1 = /background:[^;"]*url\([^)]*\)[^;"]*;?/, OP = /object-position:[^;"]*;?/g;
    function bildTag(tag, sp_, alt) {
      var quelle = rohAttr(sp_, 'data-src') || rohAttr(sp_, 'src') || '', satz = rohAttr(sp_, 'data-srcset') || rohAttr(sp_, 'srcset'), spaet = rohAttr(tag, 'data-src') != null;
      tag = setzeRoh(tag, spaet ? 'data-src' : 'src', quelle.trim());
      tag = setzeRoh(tag, spaet ? 'data-srcset' : 'srcset', satz ? satz.split(',').map(function (t) { return t.trim(); }).join(', ') : null);
      var w = rohAttr(sp_, 'width'), h = rohAttr(sp_, 'height');
      if (w && h) {
        tag = setzeRoh(setzeRoh(tag, 'width', w), 'height', h);
        if (spaet) tag = setzeRoh(tag, 'src', (rohAttr(tag, 'src') || '').replace(/width='\d+' height='\d+'/g, "width='" + w + "' height='" + h + "'"));
      }
      var stil = rohAttr(tag, 'style');
      if (stil != null) {
        var neu = stil.replace(HG, '').replace(OP, '').trim().replace(/;+$/, '');
        var vorab = HG1.exec(rohAttr(sp_, 'style') || '');
        if (vorab) neu = (neu ? neu + ';' : '') + vorab[0].replace(/;+$/, '');
        tag = setzeRoh(tag, 'style', neu || null);
      }
      if (alt != null) tag = attr(tag, 'alt', alt);
      return tag;
    }
    function hinweisHtml(h) {
      if (!h || !h.an || !String(h.text || '').trim()) return '';
      var text = String(h.text).trim(), von = /^\d{4}-\d{2}-\d{2}$/.test(String(h.von || '')) ? String(h.von) : '', bis = /^\d{4}-\d{2}-\d{2}$/.test(String(h.bis || '')) ? String(h.bis) : '', link = String(h.link || '').trim(), knopf = '';
      if (link && linkGut(link)) knopf = ' <a href="' + esc(link, true) + '" style="color:inherit;text-decoration:underline;text-underline-offset:3px;white-space:nowrap">' + esc(String(h.linktext || 'Read more')) + '</a>';
      var zeit = (von ? ' data-von="' + von + '"' : '') + (bis ? ' data-bis="' + bis + '"' : '');
      var selbst = zeit ? '<script>(function(b){var d=new Date(),h=d.getFullYear()+"-"+("0"+(d.getMonth()+1)).slice(-2)+"-"+("0"+d.getDate()).slice(-2),v=b.getAttribute("data-von"),e=b.getAttribute("data-bis");b.hidden=!!(v&&h<v||e&&h>e)})(document.currentScript.previousElementSibling)<\/script>' : '';
      return '<div class="ws-hinweis" role="status"' + zeit + ' style="position:relative;z-index:5;padding:14px max(20px,4vw);text-align:center;border-bottom:1px solid currentColor;font:inherit;line-height:1.5"><p style="margin:0 auto;max-width:72ch">' + esc(text) + knopf + '</p></div>' + selbst;
    }
    function regelnVon(c, n) {
      var nach = function (feld, was) { var m = {}; (c[feld] || []).forEach(function (x, i) { if (x.seite === n) m[x[was] + '\u0001' + (+(x.n || 0))] = [i, x]; }); return m; };
      return { text: nach('texte', 'h'), aus: nach('aus', 'h'), bild: nach('bilder', 'b'), link: nach('links', 'h') };
    }
    function anwenden(n, c, marken, benutzt, nurNeu) {
      var p = seite(n), src = p.src;
      if (istLeer(c) && !marken) return src;
      var r = regelnVon(c, n), sd = spender(), schnitte = [], wegs = [], ersetzt = [];
      var nk = function (h, nr) { return h + '\u0001' + nr; };
      var neuMarke = function (key, rg) { return (nurNeu == null ? !!rg : !!nurNeu[key]) ? ' data-ws-neu' : ''; };
      var bn = function (art, i) { if (benutzt) benutzt[art + '|' + i] = 1; };
      p.bloecke.forEach(function (b) {
        var rg = r.aus[nk(b.h, b.n)];
        if (rg && !b.fest && !b.zu) { wegs.push([b.s, b.ee]); bn('aus', rg[0]); }
        else if (marken) schnitte.push([b.se - 1, b.se - 1, ' data-ws-blk="' + b.h + '" data-ws-bln="' + b.n + '"' + (b.zu ? ' data-ws-zu="' + b.zu + '"' : '') + (nurNeu && nurNeu[schluessel('aus', n, b.h, b.n)] ? ' data-ws-neu' : '')]);
      });
      var drin = function (s) { return wegs.some(function (w) { return w[0] <= s && s < w[1]; }); };
      p.texte.forEach(function (st) {
        if (drin(st.s)) return;
        var rg = st.zu ? null : r.text[nk(st.h, st.n)], key = schluessel('text', n, st.h, st.n), neu = null;
        if (rg) { neu = rg[1].neu || ''; bn('text', rg[0]); }
        var at = ' data-ws-e="' + st.h + '" data-ws-n="' + st.n + '"' + (st.zu ? ' data-ws-zu="' + st.zu + '"' : '') + neuMarke(key, rg);
        if (st.art === 'el') {
          if (neu != null) { ersetzt.push([st.s, st.e, schnitte.length]); schnitte.push([st.s, st.e, neu]); }
          if (marken) schnitte.push([st.ein, st.ein, at]);
        } else {
          var text = neu != null ? neu : src.slice(st.s, st.e);
          if (marken) schnitte.push([st.s, st.e, '<span' + at + ' data-ws-lauf>' + text + '</span>']);
          else if (neu != null) schnitte.push([st.s, st.e, text]);
        }
      });
      p.fotos.forEach(function (f) {
        if (drin(f.s)) return;
        var rg = f.zu ? null : r.bild[nk(f.b, f.n)], tag = src.slice(f.s, f.se), key = schluessel('bild', n, f.b, f.n);
        if (rg) {
          var x = rg[1], alt = String(x.alt || '').trim() ? x.alt : null, ziel = x.neu || f.b;
          if (ziel !== f.b && sd[ziel]) tag = bildTag(tag, sd[ziel], alt); else if (alt != null) tag = attr(tag, 'alt', alt);
          bn('bild', rg[0]);
        }
        if (marken) {
          var e = tag.length - (/\/>$/.test(tag) ? 2 : 1);
          tag = tag.slice(0, e).replace(/\s+$/, '') + ' data-ws-b="' + f.b + '" data-ws-bn="' + f.n + '"' + (f.zu ? ' data-ws-zu="' + f.zu + '"' : '') + neuMarke(key, rg) + tag.slice(e);
        }
        if (rg || marken) schnitte.push([f.s, f.se, tag]);
      });
      p.links.forEach(function (x) {
        if (drin(x.s)) return;
        var rg = x.zu ? null : r.link[nk(x.h, x.n)];
        var innen = ersetzt.filter(function (y) { return y[0] <= x.s && x.s < y[1]; })[0];
        if (innen) {   // der Link steht in einem Text, den eine Regel ganz ersetzt: sein neues Ziel kommt in den neuen Text (Abnahme 28.11.2026)
          if (rg) {
            var z0 = String(rg[1].neu || '');
            bn('link', rg[0]);
            if (linkGut(z0)) { var sn = schnitte[innen[2]]; schnitte[innen[2]] = [sn[0], sn[1], sn[2].replace('href="' + esc(x.href, true) + '"', 'href="' + esc(z0, true) + '"')]; }
          }
          return;
        }
        var marke = marken ? neuMarke(schluessel('link', n, x.h, x.n), rg) : '', tag = src.slice(x.s, x.se);
        if (rg) {
          var ziel = String(rg[1].neu || '');
          bn('link', rg[0]);
          if (linkGut(ziel)) tag = attr(tag, 'href', ziel);
        }
        if (marke) tag = tag.slice(0, -1) + marke + '>';
        if (tag !== src.slice(x.s, x.se)) schnitte.push([x.s, x.se, tag]);
      });
      wegs.forEach(function (w) { schnitte.push([w[0], w[1], '']); });
      schnitte.sort(function (a, b) { return b[0] - a[0] || b[1] - a[1]; });
      schnitte.forEach(function (sn) {
        var s = sn[0], e = sn[1];
        if (wegs.some(function (w) { return !(w[0] === s && w[1] === e) && ((w[0] < s && s < w[1]) || (w[0] < e && e < w[1])); })) return;
        src = src.slice(0, s) + sn[2] + src.slice(e);
      });
      var band = hinweisHtml(c.hinweis || {});
      if (band) {
        if (marken && nurNeu && nurNeu.hinweis) band = band.replace('<div class="ws-hinweis"', '<div class="ws-hinweis" data-ws-neu');
        src = /<main\b[^>]*>/.test(src) ? src.replace(/<main\b[^>]*>/, function (m) { return m + band; }) : src.replace(/<body\b[^>]*>/, function (m) { return m + band; });
      }
      (c.seo || []).forEach(function (x, i) {
        if (x.seite !== n) return;
        var neu = src, TI = /(<title\b[^>]*>)([\s\S]*?)(<\/title>)/, BE = /(<meta\b[^>]*\bname="description"[^>]*\bcontent=")([^"]*)(")/;
        if (String(x.titel || '').trim()) neu = neu.replace(TI, function (m, a, b, d) { return a + esc(x.titel) + d; });
        if (String(x.beschreibung || '').trim()) neu = neu.replace(BE, function (m, a, b, d) { return a + esc(x.beschreibung, true) + d; });
        if (TI.test(src) && (!String(x.beschreibung || '').trim() || BE.test(src))) bn('seo', i);
        src = neu;
      });
      return src;
    }
    /* Jede Seite, wie sie mit der Schicht online stehen muss, und welche Regel keinen Platz fand (wie api.soll) */
    function soll(c) {
      var aus = {}, benutzt = {}, ohne = [];
      seiten().forEach(function (n) { aus[n] = anwenden(n, c, false, benutzt, null); });
      [['text', 'texte'], ['bild', 'bilder'], ['link', 'links'], ['aus', 'aus'], ['seo', 'seo']].forEach(function (af) {
        (c[af[1]] || []).forEach(function (r, i) {
          if (!benutzt[af[0] + '|' + i]) ohne.push({ art: af[0], seite: r.seite, was: r.alt || r.b || r.t || '', key: schluessel(af[0], r.seite, r.h || r.b, +(r.n || 0)) });
        });
      });
      return [aus, ohne];
    }

    // ------------------------------------------------------------------ Adressen im statischen Stand: die Website liegt in der Wurzel des Hauses (D.basis)
    function praefix(h) {   // Wege mit «/» am Anfang (z. B. /_werkzeuge/reception/chat/chat.js) bekommen das Präfix des Hauses, wie im statischen Bau
      if (!D.basis) return h;
      return h.replace(/(\s(?:src|href|poster)=")\/(?!\/)([^"]*)"/g, function (m, a, rest) { return ('/' + rest).indexOf(D.basis + '/') === 0 ? m : a + D.basis + '/' + rest + '"'; });
    }
    function normpath(p) {
      var aus = [];
      p.split('/').forEach(function (t, i) { if (t === '..') { if (aus.length > 1) aus.pop(); } else if (t !== '.' && (t !== '' || i === 0)) aus.push(t); });
      return aus.join('/') || '/';
    }
    function festeAdressen(h, basis) {   // wie api._feste_adressen
      var REL = '(?!https?:|//|/|#|data:|blob:|mailto:|tel:|javascript:|about:)';
      var fest = function (u) { return /^(https?:|\/\/|\/|#|data:|blob:)/.test(u) ? u : normpath(basis + u.split('?')[0]) + (u.indexOf('?') >= 0 ? '?' + u.split('?').slice(1).join('?') : ''); };
      h = h.replace(new RegExp('(<(?:img|script|source|video|audio|iframe|embed|track|input)\\b[^>]*?\\s(?:src|poster)=")' + REL + '([^"]+)"', 'g'), function (m, a, u) { return a + fest(u) + '"'; });
      h = h.replace(new RegExp('(<link\\b[^>]*?\\shref=")' + REL + '([^"]+)"', 'g'), function (m, a, u) { return a + fest(u) + '"'; });
      return h.replace(/(<(?:img|source|link)\b[^>]*?\s(?:srcset|imagesrcset)=")([^"]+)"/g, function (m, a, satz) {
        return a + satz.split(',').map(function (t) { var w = t.trim().split(' '); return [fest(w[0])].concat(w.slice(1)).join(' '); }).join(', ') + '"';
      });
    }
    function demoSkript() { return '<script src="' + D.absolut('/_haus/demo/demo.js') + '"><\/script>'; }
    function ruhig(t) { return t.replace(/\(\s*prefers-reduced-motion\s*:\s*reduce\s*\)/g, '(min-width:0)').replace(/\(\s*prefers-reduced-motion\s*:\s*no-preference\s*\)/g, '(max-width:0)'); }
    function vorschau(zustand, sprache, n) {
      if (['entwurf', 'stand', 'vorher', 'nachher'].indexOf(zustand) < 0) throw F(404, 'weg-unbekannt', 'This preview does not exist.');
      seite(n);
      var s = sp(), live = schicht(s.live), c = arbeits(s), nur = null;
      if (zustand === 'vorher' || zustand === 'nachher') { nur = {}; aenderungen(c, live).forEach(function (a) { nur[a.key] = 1; }); }
      var h = anwenden(n, zustand === 'stand' || zustand === 'vorher' ? live : c, true, null, nur);
      h = h.replace(/<link\b[^>]*rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g, function (m, href) { var css = DATEN.css[href]; return css == null ? m : '<style data-ws-von="' + href.split('?')[0] + '">' + css + '</style>'; });
      h = ruhig(h);
      if ((DATEN.ohne_skripte || []).length) h = h.replace(/<script\b[^>]*\bsrc="([^"]+)"[^>]*><\/script>/g, function (m, u) { return DATEN.ohne_skripte.some(function (o) { return u.indexOf(o) >= 0; }) ? '' : m; });
      var basis = D.absolut('/');
      h = festeAdressen(praefix(h), basis);
      var kopf = '<base href="' + basis + '">' + demoSkript() + DATEN.ruhig_js + (DATEN.zusatz_css ? '<style>' + DATEN.zusatz_css + '</style>' : '');
      h = h.replace(/<head\b[^>]*>/, function (m) { return m + kopf; });
      var skript = DATEN.vorschau_js.replace('<script>', '<script data-modus="' + (nur ? 'vgl' : 'an') + '">');
      return { html: h.indexOf('</body>') >= 0 ? h.replace('</body>', skript + '</body>') : h + skript, seite: n, sprache: 'de', zustand: zustand, marken: nur ? Object.keys(nur).length : null };
    }
    /* Online-Seiten: statt Dateien zu schreiben (ausgabe.schreibe) liegen sie im Demo-Cache unter ihrem Weg in der Wurzel des Hauses.
       Was der Website wie gebaut gleicht, wird dort entfernt (dann gilt die ausgelieferte Datei). Antwort: die geänderten Seiten. */
    function online() { var o = D.lies(OK); return o && typeof o === 'object' ? o : {}; }
    function schreibe(seitenNeu) {
      var o = online(), geschrieben = [], warte = [];
      Object.keys(seitenNeu).forEach(function (n) {
        var h = seitenNeu[n], k = kennung(h), war = o[n] || kennung(seite(n).src);
        if (k === war) return;
        geschrieben.push(n);
        var wege = ['/' + n].concat(n === DATEN.start ? ['/'] : []);
        if (h === seite(n).src) { delete o[n]; wege.forEach(function (w) { warte.push(D.dateiWeg(w)); }); }
        else {
          o[n] = k;
          var m = /<head\b[^>]*>/i.exec(h), roh = praefix(m ? h.slice(0, m.index + m[0].length) + demoSkript() + h.slice(m.index + m[0].length) : h);
          wege.forEach(function (w) { warte.push(D.dateiAblegen(w, new Blob([roh], { type: 'text/html; charset=utf-8' }), 'text/html; charset=utf-8')); });
        }
      });
      D.schreib(OK, o);
      return Promise.all(warte).then(function () { return geschrieben; });
    }

    // ------------------------------------------------------------------ Veröffentlichen, Verlauf, Zurückholen, Entwurf (wie api.veroeffentlichen, speicher.*)
    function veroeffentlichen(d) {
      d = d || {};
      var s = sp(), l = lesen(s);
      if (!l.offen) throw F(409, 'nichts-offen', 'Nothing changed, nothing published.');
      if (d.erwartet && d.erwartet !== l.kennung_entwurf) throw konflikt('Someone else changed the draft in another window.');
      var c = schicht(s.entwurf), so = soll(c), ohne = so[1];
      if (ohne.length) throw F(422, 'stelle-fehlt', (ohne.length === 1 ? '1 change can no longer find its spot' : ohne.length + ' changes can no longer find their spot') + ' on the website. Nothing was published.', { ohne: ohne });
      var nAend = aenderungen(c, schicht(s.live)).length, z = D.jetzt(), notiz = String(d.notiz || '').slice(0, 300);
      if (s.live != null) {
        var name_ = z.replace(/[-:]/g, '').replace('T', '-') + '-' + l.kennung_live;
        s.verlauf = s.verlauf.filter(function (v) { return v.fassung !== name_; });
        s.verlauf.unshift({ fassung: name_, abgeloest: z, wer: d.wer || '', notiz: notiz, daten: s.live });
        s.verlauf.sort(function (a, b) { return a.fassung < b.fassung ? 1 : a.fassung > b.fassung ? -1 : 0; });
      }
      s.live = s.entwurf; s.entwurf = null;
      vermerk(s, 'veroeffentlicht', d.wer, { kennung: l.kennung_entwurf, notiz: notiz });
      spSchreib(s);
      return schreibe(so[0]).then(function (geschrieben) {
        return { geschrieben: geschrieben, aenderungen: nAend, fehlt: {}, online: D.absolut('/'), stand: stand(s) };
      });
    }
    function verlauf() {
      var s = sp(), live = schicht(s.live);
      var aus = s.verlauf.map(function (v) { return { fassung: v.fassung, abgeloest: v.abgeloest, wer: v.wer, notiz: v.notiz, unterschiede: aenderungen(schicht(v.daten), live).length, ursprung: false }; });
      if (aus.length && istLeer(schicht(s.verlauf[s.verlauf.length - 1].daten))) aus[aus.length - 1].ursprung = true;
      return { verlauf: aus, protokoll: s.protokoll.slice(0, 30) };
    }
    function pruefung() {
      var s = sp(), l = lesen(s), d = kopie(DATEN.pruefung), live = schicht(s.live), c = arbeits(s);
      d.punkte.forEach(function (p) {
        if (p.id === 'speicher') p.text = 'The published version can be read' + (l.offen ? ', a draft is open.' : ', no draft is open.');
        if (p.id === 'online') { p.gut = true; p.lex = ''; p.text = seiten().length + ' files compared.'; }
        if (p.id.indexOf('platz-') === 0) {
          var ohne = soll(p.id === 'platz-entwurf' ? c : live)[1];
          p.gut = !ohne.length; p.lex = ohne.length ? 'stelle-fehlt' : '';
          p.text = !ohne.length ? 'Every change has its spot.' : ohne.length + ' without a spot: ' + ohne.slice(0, 4).map(function (o) { return o.seite + ' “' + String(o.was).slice(0, 40) + '”'; }).join('; ');
        }
        if (p.id === 'protokoll') { var pr = s.protokoll; p.text = (pr.length === 1 ? '1 entry' : pr.length + ' entries') + ', last: ' + (PROTOKOLL_WAS[pr[0].was] || pr[0].was) + ' ' + String(pr[0].zeit).replace('T', ' '); }
      });
      d.verlauf = s.verlauf.length;
      return d;
    }

    // ------------------------------------------------------------------ Eigene Fotos hochladen (wie api.hochladen): im Browser neu gesetzt als WebP in vier Grössen
    var FOTO_BREITEN = [480, 900, 1400, 2000], FOTO_MIN = 900, FOTO_MAX = 25 * 1024 * 1024;
    function bildLesen(blob) {
      if (window.createImageBitmap) return createImageBitmap(blob, { imageOrientation: 'from-image' }).catch(function () { return createImageBitmap(blob); });
      return new Promise(function (ok, nein) { var u = URL.createObjectURL(blob), i = new Image(); i.onload = function () { ok(i); }; i.onerror = nein; i.src = u; });
    }
    function verkleinern(bild, w, h, x) {
      var hh = Math.round(h * x / w), cv = document.createElement('canvas');
      cv.width = x; cv.height = hh;
      var g = cv.getContext('2d');
      g.fillStyle = '#fff'; g.fillRect(0, 0, x, hh);   // durchsichtige Flächen auf Weiss, wie der Server
      g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
      g.drawImage(bild, 0, 0, x, hh);
      return new Promise(function (ok) { cv.toBlob(function (b) { ok(b); }, 'image/webp', 0.82); });
    }
    function hochladen(d) {
      d = d || {};
      if (!DATEN.hochladen) throw F(404, 'weg-unbekannt', 'Upload is not switched on for this house.');
      var roh = String(d.daten || ''), blob;
      if (roh.slice(0, 100).indexOf(',') >= 0) roh = roh.slice(roh.indexOf(',') + 1);
      try {
        if (!/^[A-Za-z0-9+/]*={0,2}$/.test(roh)) throw new Error('base64');
        blob = D.dataZuBlob('data:application/octet-stream;base64,' + roh);
      } catch (e) { throw F(400, 'bild-kaputt', 'The file did not arrive completely. Please pick it again.'); }
      if (blob.size > FOTO_MAX) throw F(413, 'bild-gross', 'The photo is larger than 25 MB. Please pick a smaller version.');
      return bildLesen(blob).then(null, function () { throw F(422, 'bild-art', 'This file is not a photo. You can use JPG, PNG or WebP. Export iPhone photos (HEIC) as JPG first.'); }).then(function (bild) {
        var w = bild.width, h = bild.height;
        if (!w || !h) throw F(422, 'bild-art', 'This file is not a photo. You can use JPG, PNG or WebP. Export iPhone photos (HEIC) as JPG first.');
        if (w < FOTO_MIN) throw F(422, 'bild-klein', 'The photo is only ' + w + ' pixels wide. The website needs at least ' + FOTO_MIN + ' pixels, or it looks blurry.');
        var breiten = FOTO_BREITEN.filter(function (x) { return x <= w; });
        if (!breiten.length) breiten = [w];
        if (breiten.indexOf(w) < 0 && w < FOTO_BREITEN[FOTO_BREITEN.length - 1] && w > breiten[breiten.length - 1]) breiten.push(w);
        return D.hashBytes(blob, 12).then(function (hash) {
          var k = 'u-' + hash, o = DATEN.foto_ziel;
          return breiten.reduce(function (kette, x) {
            return kette.then(function () { return verkleinern(bild, w, h, x); }).then(function (b) { return D.dateiAblegen('/' + o + '/' + k + '-' + x + '.webp', b, b.type || 'image/webp'); });
          }, Promise.resolve()).then(function () {
            if (bild.close) try { bild.close(); } catch (e) { /* schon frei */ }
            var alt = zs(d.alt).slice(0, 400), nm = String(d.name || '').replace(/[^\w .\-äöüÄÖÜ]/g, '').slice(0, 80), e = eigene();
            e[k] = { w: w, h: h, alt: alt, breiten: breiten, name: nm, zeit: D.jetzt() };
            D.schreib(FK, e);
            return { b: k, klein: o + '/' + k + '-' + breiten[0] + '.webp', w: w, h: h, alt: alt, meldung: 'Photo added (' + w + ' × ' + h + ' pixels), in ' + breiten.length + ' sizes for the website.' };
          });
        });
      });
    }

    // ------------------------------------------------------------------ Wege (wie api.bearbeite, unterbau/serve.py, bureau/serve.py)
    function info() {
      var i = kopie(DATEN.info), wurzel = D.absolut('/');
      i.online = wurzel;   // statisch liegt die Website (Grundlage und veröffentlichter Stand) in der Wurzel des Hauses
      if (i.anleitung && i.anleitung.charAt(0) === '/') i.anleitung = D.absolut(i.anleitung);
      ['zeichen', 'tapete'].forEach(function (k) { if (i.kleid && i.kleid[k] && !/^(\/|https?:)/.test(i.kleid[k])) i.kleid[k] = wurzel + i.kleid[k]; });
      if (i.kleid && i.kleid.stil) i.kleid.stil = i.kleid.stil.map(function (u) { return u.charAt(0) === '/' ? D.absolut(u) : u; });
      return i;
    }
    function hausPruefen(h) { if (h !== DATEN.kurz) throw F(404, 'haus-unbekannt', 'There is no description for this house (“' + h + '”).'); }
    D.route('GET', /^\/api\/x\/website\/(.+)$/, mit(function (a) {
      var t = a.treffer[1].split('/'), was = t[0], h = t[1], mehr = t.slice(2);
      if (t.length < 2) throw F(404, 'weg-unbekannt', 'Unknown route.');
      hausPruefen(h);
      if (was === 'haus') return info();
      if (was === 'stand') return stand();
      if (was === 'pruefung') return pruefung();
      if (was === 'ueberblick') return ueberblick();
      var s = sp(), live = schicht(s.live), c = arbeits(s);
      if (was === 'seite' && mehr.length === 1) return verzeichnis(mehr[0], c);
      if (was === 'stelle' && mehr.length === 3) { seite(mehr[0]); return stelle(mehr[0], mehr[1], parseInt(mehr[2], 10), c, live); }
      if (was === 'foto' && mehr.length === 3) { seite(mehr[0]); return foto(mehr[0], mehr[1], parseInt(mehr[2], 10), c); }
      if (was === 'fotos') return fotos();
      if (was === 'google') return google(c);
      if (was === 'angaben') return angaben(c);
      if (was === 'vorschau' && mehr.length === 3) return vorschau(mehr[0], mehr[1], mehr[2]);
      if (was === 'zahlen') return zahlen(c);
      if (was === 'bereich' && mehr.length === 1) return bereich(mehr[0], c);
      if (was === 'sprachen') return sprachenListe(c, live);
      if (was === 'verlauf') return verlauf();
      if (was === 'fassung' && mehr.length === 1) { var f = fassungLesen(s, mehr[0]); return { fassung: f.fassung, abgeloest: f.abgeloest, wer: f.wer, notiz: f.notiz, aenderungen: aenderungen(schicht(f.daten), live) }; }
      throw F(404, 'weg-unbekannt', 'Unknown route.');
    }));
    D.route('POST', /^\/api\/x\/website\/(.+)$/, mit(function (a) {
      var t = a.treffer[1].split('/'), was = t[0];
      if (t.length < 2) throw F(404, 'weg-unbekannt', 'Unknown route.');
      hausPruefen(t[1]);
      if (was === 'aendern') return aendern(a.json);
      if (was === 'veroeffentlichen') return veroeffentlichen(a.json);
      if (was === 'hochladen') return hochladen(a.json);
      if (was === 'reparieren') return reparieren(a.json || {});
      throw F(404, 'weg-unbekannt', 'Unknown route.');
    }));
    function reparieren(d) {
      var s = sp();
      if (d.was === 'ausgeben') return schreibe(soll(schicht(s.live))[0]).then(function (g) { return { meldung: g.length ? (g.length === 1 ? '1 page' : g.length + ' pages') + ' written again.' : 'All pages were already correct.', geschrieben: g }; });
      if (d.was === 'ohne-platz') {
        var c = arbeits(s), ohne = soll(c)[1];
        if (!ohne.length) return { meldung: 'Every change has its spot. Nothing removed.' };
        ohne.forEach(function (o) { var t = o.key.split('|'); wegR(c, { text: 'texte', bild: 'bilder', link: 'links', aus: 'aus', seo: 'seo' }[o.art], t[1], t[2], parseInt(t[3], 10)); });
        s.entwurf = c; vermerk(s, 'entwurf', d.wer, { kennung: kennung(c) }); spSchreib(s);
        return { meldung: (ohne.length === 1 ? '1 change' : ohne.length + ' changes') + ' without a spot removed from the draft. The published version stays as it is.' };
      }
      throw F(400, 'anfrage', 'This repair does not exist.');
    }
    // Speicher-Wege des Stamms für das Werkzeug «website» (Rückgängig, Verwerfen, Zurückholen)
    D.route('PUT', /^\/api\/entwurf\/([^/]+)\/website$/, mit(function (a) {
      hausPruefen(a.treffer[1]);
      var k = a.json || {};
      if (!('daten' in k)) throw F(400, 'anfrage-unvollstaendig', 'data is missing');
      var s = sp(), l = lesen(s), jetzt = l.kennung_entwurf || l.kennung_live;
      if (jetzt != null && k.erwartet !== jetzt) throw konflikt('Someone else changed this in another window.');
      s.entwurf = k.daten; vermerk(s, 'entwurf', k.wer, { kennung: kennung(k.daten) }); spSchreib(s);
      return lesen(s);
    }));
    D.route('DELETE', /^\/api\/entwurf\/([^/]+)\/website$/, mit(function (a) {
      hausPruefen(a.treffer[1]);
      var s = sp();
      s.entwurf = null; vermerk(s, 'verworfen', (a.json || {}).wer); spSchreib(s);
      return lesen(s);
    }));
    D.route('POST', /^\/api\/zurueckholen\/([^/]+)\/website$/, mit(function (a) {
      hausPruefen(a.treffer[1]);
      var k = a.json || {}, s = sp(), f = fassungLesen(s, k.fassung || '');
      s.entwurf = kopie(f.daten); vermerk(s, 'zurueckgeholt', k.wer, { fassung: k.fassung }); spSchreib(s);
      return lesen(s);
    }));
    /* Stand-Weg für das Control panel (bureau/serve.py _ueberblick): ohne die Daten der Seiten (kleine Datei der Aufnahme) */
    function ueberblick() {
      var s = sp(), l = lesen(s), z = zuletztVon(s), k = DATEN ? DATEN.ueberblick : KLEIN;
      return { aenderungen: l.offen ? zahlAenderungen(arbeits(s), schicht(s.live)) : 0, zuletzt: z ? { zeit: z.zeit } : null, bereiche: k.bereiche, seiten: k.seiten };
    }
    D.route('GET', /^\/_werkzeuge\/bureau\/api\/ueberblick$/, function () {
      if (!kleinLaden) kleinLaden = D.echtFetch(D.absolut('/_haus/demo/bureau-kurz.json'), { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
      return kleinLaden.then(function (k) { KLEIN = k.ueberblick; if (!ZEIT) ZEIT = k.zeit; return ueberblick(); }, function (e) { kleinLaden = null; throw e; });
    });
    D.route('GET', /^\/_werkzeuge\/bureau\/api\/fehler$/, function () { return { fehler: [] }; });
  })();


  /* ---- wege/carte.js ---- */
  /* Menus & price lists (carte): die Wege von carte/serve.py und carte/carte.py im Browser (29.11.2026).
     Ausgangsdaten: _haus/demo/carte-daten.json (aufnahme/carte.py: je Karte Stand, Grundstand, Verlauf; Abschnitte der Menüseite aus web.py).
     Je Karte steht der Zustand nach der ersten Änderung im Speicher («carte:k:<karte>»: stand, entwurf, neue Verlaufseinträge, PDF-Stand), das Protokoll
     unter «carte:protokoll». Prüfung des Entwurfs wie pruefe() (Bausteine aus dem Grundstand), Konflikt über den Zeitstempel «erwartet».
     Ohne Server: Veröffentlichen ist sofort fertig (status.bau in der Form des Servers, ohne Druck und PDF-Vergleich), Probe und «Published PDF» nach dem
     Veröffentlichen öffnen die Druckansicht satz/blatt.html?druck=1, «Published PDF» vorher die PDF von heute. Die Menüseite (webseite) baut der Browser
     wie web.py (menue/abschnitte/bau) aus menu.html von heute. */
  (function () {
    var API = '/_werkzeuge/carte/api/';
    var weg = function (w) { return new RegExp('^\\/_werkzeuge\\/carte\\/api\\/(?:' + w + ')$'); };
    var START = Date.now();
    var SCHRITTE = ['Checking the draft', 'Setting and printing the menu', 'Comparing PDF and data', 'Building the menu page of the website', 'Switching to the new version'];
    var BAU = { laeuft: false, ziel: '', schritt: '', schritte: [], fehler: '', fertig: '', start: 0, ende: 0, bericht: {} };

    // ---------------------------------------------------------------- Ausgangsdaten
    var DATEN = null;
    function daten() {
      if (!DATEN) {
        DATEN = D.echtFetch(D.absolut('/_haus/demo/carte-daten.json'), { cache: 'no-store' }).then(function (r) {
          if (!r.ok) throw new Error('carte-daten.json ' + r.status);
          return r.json();
        });
        DATEN.catch(function () { DATEN = null; });
      }
      return DATEN;
    }
    function zustand(z) {
      return daten().then(function (dd) {
        var s = D.lies('carte:k:' + z);
        if (s) return s;
        var k = dd.karten[z];
        return { stand: D.kopie(k.stand), entwurf: D.kopie(k.entwurf || null), extra: [], live: null };
      });
    }
    function sichern(z, s) { D.schreib('carte:k:' + z, s); setTimeout(webLinksNeu, 0); }
    function alle() {
      return daten().then(function (dd) {
        return Promise.all(dd.ziele.map(zustand)).then(function (l) { var o = {}; dd.ziele.forEach(function (z, i) { o[z] = l[i]; }); return { dd: dd, k: o }; });
      });
    }

    // ---------------------------------------------------------------- Hilfen wie carte.py
    function jetzt() { return D.jetzt().replace('T', ' '); }
    function zeitDatei() { return D.jetzt().replace(/-/g, '').replace('T', '-').replace(/:/g, ''); }
    function pdfZeit() { var j = D.jetzt(); return j.slice(8, 10) + '.' + j.slice(5, 7) + '.' + j.slice(0, 4) + ' ' + j.slice(11, 16); }
    function fehler(stichwort, text, status) { return D.antwort({ fehler: text, stichwort: stichwort }, status || 400); }   // Fehlerform von serve.py
    function inhalt(d) { return JSON.stringify(D.sortiert({ seiten: d.seiten === undefined ? null : d.seiten, css: d.css === undefined ? null : d.css })); }
    function gleich(a, b) { return JSON.stringify(D.sortiert(a === undefined ? null : a)) === JSON.stringify(D.sortiert(b === undefined ? null : b)); }
    function ziel(dd, z) { if (dd.ziele.indexOf(z) < 0) throw fehler('ZIEL', 'This menu does not exist.', 404); return z; }
    function wer(a) {
      var w = a.kopf.get('X-Carte-Wer') || '';
      try { w = decodeURIComponent(w); } catch (e) { /* roh */ }
      return { wer: w.trim().slice(0, 60), rolle: (a.kopf.get('X-Carte-Rolle') || '').trim().slice(0, 20) };
    }
    function recht(dd, rolle, was) {
      if (!Object.prototype.hasOwnProperty.call(dd.rollen, rolle)) throw fehler('ROLLE', 'Please say first who you are and in which role you work.', 403);
      if ((dd.rechte[was] || []).indexOf(rolle) < 0) throw fehler('RECHT', 'The role «' + dd.rollen[rolle] + '» cannot do this. Please ask the manager.', 403);
    }
    function protokoll(w, was, z, mehr) {
      var l = D.lies('carte:protokoll') || [];
      var e = { zeit: jetzt(), wer: w.wer || 'unbekannt', rolle: w.rolle || '', was: was, karte: z || '' };
      for (var k in mehr || {}) e[k] = mehr[k];
      l.push(e);
      if (l.length > 400) l = l.slice(-400);
      D.schreib('carte:protokoll', l);
    }
    function protokollLesen(n, z) {
      var l = D.lies('carte:protokoll') || [];
      if (z) l = l.filter(function (x) { return x.karte === z; });
      return l.slice(-n).reverse();
    }
    function verlaufAlle(dd, z, s) {
      var l = dd.karten[z].verlauf.concat(s.extra || []);
      var schl = function (x) { return x.datei.replace(/\D/g, '').slice(0, 14); };
      return l.slice().sort(function (a, b) { return schl(a) < schl(b) ? 1 : schl(a) > schl(b) ? -1 : 0; });
    }
    function verlaufListe(dd, z, s) { return verlaufAlle(dd, z, s).map(function (x) { return { datei: x.datei, art: x.art, zeit: x.zeit, wer: x.wer, pdf: x.pdf }; }); }
    function sichtbar(d) { return (d.seiten || []).filter(function (x) { return !(x && x.aus); }).length; }
    function liveDa(dd, z, s) { return !!(s.live || dd.pdf_zeit[z]); }

    // ---------------------------------------------------------------- Prüfen wie pruefe() (carte.py)
    var TAGE_OK = 'section div header footer main article p h1 h2 h3 h4 h5 span b i em strong small sup sub br img ul ol li table thead tbody tr td th col colgroup figure figcaption'.split(' ');
    var LAGE_ZAHL = { x: [-400, 400], y: [-400, 400], s: [0.2, 5], t: [0.2, 6], z: [0.5, 4], mt: [-40, 100], mb: [-40, 100], b: [0.5, 450], d: [0.05, 5], h: [3, 150] };
    var LAGE_WAHL = { f: ['titel', 'instrument', 'mono'], c: ['tinte', 'text', 'grau', 'holz', 'holzt', 'holzh', 'filz', 'putz', 'weiss'], a: ['normal', 'versal'], al: ['links', 'mitte', 'rechts'] };
    var istObj = function (x) { return !!x && typeof x === 'object' && !Array.isArray(x); };
    var BAUSTEINE = {};
    function bausteine(dd, z) {
      if (BAUSTEINE[z]) return BAUSTEINE[z];
      var g = dd.karten[z].grundstand;
      if (!g) return null;
      var el = {}, roh = {}, seite = {};
      (function geh(x) {
        if (!istObj(x)) return;
        if (x.fn === 'el') { el[JSON.stringify([x.a[0], x.a[1]])] = 1; x.a.slice(2).forEach(geh); }
        else if (x.fn === 'roh') roh[JSON.stringify(x.a[0])] = 1;
        else if (x.fn === 'seite') { seite[JSON.stringify(x.a[0])] = 1; x.a.slice(1).forEach(geh); }
      })({ fn: 'seite', a: [null].concat(g.seiten || []) });
      delete seite['null'];
      return (BAUSTEINE[z] = { el: el, roh: roh, seite: seite, teile: g.teile || [], kopf: g.kopf, fuss: g.fuss });
    }
    function textOk(x, wo) {
      if (typeof x === 'string') {
        if (Array.from(x).length > 4000) return wo + ': The text is too long.';
        if (/<\s*\/?\s*(script|iframe|object|embed|style|link|meta)\b|javascript:|\bon\w+\s*=/i.test(x)) return wo + ': The text contains something that looks like program code.';
      }
      return '';
    }
    function knotenOk(n, wo, B, tiefe) {
      tiefe = tiefe || 0;
      if (tiefe > 40) return 'The menu is nested too deep.';
      if (typeof n === 'string') return textOk(n, wo);
      if (!istObj(n) || !Array.isArray(n.a)) return wo + ': data in the wrong form.';
      var erlaubt = ['fn', 'a', 'aus', 'leer', 'lage', 'id'];
      if (Object.keys(n).some(function (k) { return erlaubt.indexOf(k) < 0; })) return wo + ': unknown field.';
      if ('id' in n && !(typeof n.id === 'string' && /^[a-z]{1,4}[0-9]{1,5}$/.test(n.id))) return wo + ': unknown id.';
      var a = n.a, kinder;
      if (n.fn === 'roh') return a.length === 1 && B.roh[JSON.stringify(a[0])] ? '' : wo + ': a fixed part this menu does not have.';
      if (n.fn === 'el') {
        if (a.length < 2 || !B.el[JSON.stringify([a[0], a[1]])] || TAGE_OK.indexOf(a[0]) < 0) return wo + ': a building block this menu does not have.';
        kinder = a.slice(2);
      } else if (n.fn === 'seite') {
        if (!a.length || !B.seite[JSON.stringify(a[0])]) return wo + ': a page this menu does not have.';
        kinder = a.slice(1);
      } else return wo + ': unknown building block «' + n.fn + '».';
      if (kinder.length > 2000) return wo + ': too many parts.';
      for (var i = 0; i < kinder.length; i++) { var f = knotenOk(kinder[i], wo, B, tiefe + 1); if (f) return f; }
      return '';
    }
    function lageOk(v, tiefe) {
      tiefe = tiefe || 0;
      if (tiefe > 4 || !istObj(v)) return 'A design setting has an unknown form.';
      for (var k in v) {
        var w = v[k];
        if (LAGE_ZAHL[k]) { if (typeof w !== 'number' || !(LAGE_ZAHL[k][0] <= w && w <= LAGE_ZAHL[k][1])) return 'A design setting is out of range (' + k + ').'; }
        else if (LAGE_WAHL[k]) { if (LAGE_WAHL[k].indexOf(w) < 0) return 'A design setting has an unknown choice (' + k + ').'; }
        else if (k === 'aus') { if (typeof w !== 'boolean') return 'A design setting has an unknown field.'; }
        else if (istObj(w)) { var f = lageOk(w, tiefe + 1); if (f) return f; }
        else return 'A design setting has an unknown field.';
      }
      return '';
    }
    function gestaltOk(x, tiefe) {
      tiefe = tiefe || 0;
      if (tiefe > 16) return '';
      var f;
      if (Array.isArray(x)) { for (var i = 0; i < x.length; i++) { f = gestaltOk(x[i], tiefe + 1); if (f) return f; } }
      else if (istObj(x)) { for (var k in x) { f = k === 'lage' ? lageOk(x[k]) : gestaltOk(x[k], tiefe + 1); if (f) return f; } }
      return '';
    }
    function pruefe(dd, d, z) {
      if (!istObj(d)) return 'The menu has no data.';
      if (d.ziel !== z) return 'The data belongs to another menu.';
      var f = gestaltOk({ seiten: d.seiten });
      if (f) return f;
      if (d.art !== 'satz') return 'Unknown kind of menu.';
      if (!Array.isArray(d.seiten) || !d.seiten.length) return 'The menu has no pages.';
      if (d.seiten.length > 60) return 'The menu has too many pages.';
      var B = bausteine(dd, z);
      if (!B) return 'The original menu is missing (python3 _werkzeuge/carte/einlesen.py --grund).';
      if (!gleich(d.teile, B.teile) || !gleich(d.kopf, B.kopf) || !gleich(d.fuss, B.fuss)) return 'The fixed parts of the menu (logo, pictures, file head) cannot be changed.';
      for (var i = 0; i < d.seiten.length; i++) {
        var s = d.seiten[i];
        if (!istObj(s) || s.fn !== 'seite') return 'Page ' + (i + 1) + ' is not a page.';
        f = knotenOk(s, 'Page ' + (i + 1), B);
        if (f) return f;
      }
      if (!d.seiten.some(function (s) { return !s.aus; })) return 'No page is left on the menu.';
      return '';
    }

    // ---------------------------------------------------------------- Wörter der Karte (texte(), _woerter() in carte.py) für den Bericht
    var LEISE = /^[\s·*|–\-]*$/;
    function entities(t) { var x = document.createElement('textarea'); x.innerHTML = t; return x.value; }
    function texte(d) {
      var aus = [];
      (function geh(x) {
        if (typeof x === 'string') { if (x.trim() && !LEISE.test(x)) aus.push(x); return; }
        if (!istObj(x) || x.aus) return;
        if (x.fn === 'roh') {
          var t = entities(String(x.a[0]).replace(/<svg\b[\s\S]*?<\/svg>|<[^>]+>|\d+/g, ' '));
          if (t.trim() && !LEISE.test(t)) aus.push(t);
          return;
        }
        if (x.fn === 'el' && (x.a[0] === 'img' || x.a[0] === 'svg')) return;
        (x.fn === 'el' ? x.a.slice(2) : x.a.slice(1)).forEach(geh);
      })({ fn: 'seite', a: [null].concat(d.seiten || []) });
      return aus;
    }
    function woerter(t) {
      t = t.replace(/[-]\p{Nd}*[-]?/gu, ' ');
      t = t.replace(/\xad/g, '').replace(/ﬁ/g, 'fi').replace(/ﬂ/g, 'fl').replace(/ﬀ/g, 'ff').replace(/ﬃ/g, 'ffi').replace(/œ/g, 'oe').replace(/Œ/g, 'OE');
      t = t.replace(/([\p{L}\p{N}\p{M}_])-\s*\n\s*(?=[a-zäöü])/gu, '$1');
      return t.toLowerCase().match(/[0-9a-zäöüéèêëàâîïôùûçœß]+/g) || [];
    }
    function wortzahl(d) { return texte(d).reduce(function (n, x) { return n + woerter(x).length; }, 0); }

    // ---------------------------------------------------------------- Menüseite wie web.py (menue, abschnitte, bau)
    var esc = function (s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#x27;'); };
    var LEER = '[\\t\\n\\x0b\\x0c\\r\\x1c-\\x1f \\x85\\xa0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000]';
    var STRIP = new RegExp('^' + LEER + '+|' + LEER + '+$', 'g'), SPLIT = new RegExp(LEER + '+');
    var strip = function (s) { return String(s).replace(STRIP, ''); };   // wie str.strip()
    var teile = function (s) { return String(s).split(SPLIT).filter(Boolean); };   // wie str.split()
    function klasse(n) { var m = /\sclass="([^"]*)"/.exec(n.a[1] || ''); return m ? teile(m[1]) : []; }
    function text(x) {
      if (typeof x === 'string') return x;
      if (istObj(x) && x.fn === 'el' && !x.aus) return x.a.slice(2).map(text).join('');
      return '';
    }
    function alleKl(n, kl) {
      var aus = [];
      (function geh(x) {
        if (!istObj(x) || x.fn !== 'el' || x.aus) return;
        if (klasse(x).indexOf(kl) >= 0) { aus.push(x); return; }
        x.a.slice(2).forEach(geh);
      })(n);
      return aus;
    }
    function eins(n, kl) { var r = alleKl(n, kl); return r.length ? strip(text(r[0])) : ''; }
    function posten(n) {
      var zeile = alleKl(n, 'sb-zeile')[0] || n;
      var vari = alleKl(n, 'sb-var').map(function (v) { return [eins(v, 'sb-vn'), eins(v, 'sb-preis')]; });
      return { name: eins(zeile, 'sb-pn'), marken: teile(eins(zeile, 'sb-k')), preis: eins(zeile, 'sb-preis'), varianten: vari.filter(function (x) { return x[0] || x[1]; }), beschreibung: eins(n, 'sb-t') };
    }
    function lis(x) {
      var aus = [];
      alleKl(x, 'sb-al').forEach(function (ul) { ul.a.slice(2).forEach(function (li) { if (istObj(li) && li.fn === 'el' && !li.aus) aus.push(li); }); });
      return aus;
    }
    function karteLesen(d) {
      var rub = [], leg = [];
      var neu = function (name) { rub.push({ name: name, teile: [] }); };
      (function geh(x) {
        if (!istObj(x) || x.aus) return;
        if (x.fn === 'seite') { x.a.slice(1).forEach(geh); return; }
        if (x.fn !== 'el') return;
        var kl = klasse(x), t = strip(text(x)), has = function (k) { return kl.indexOf(k) >= 0; };
        if (has('sb-h')) neu(t);
        else if (has('sb-fuss') || has('sb-logo')) return;
        else if (has('sb-legende')) { if (t) leg.push(x); }
        else if (kl.length && ['sb-zw', 'sb-g', 'sb-hinweis', 'sb-addon'].indexOf(kl[0]) >= 0) {
          if (!rub.length) neu('');
          var r = rub[rub.length - 1];
          if (has('sb-zw') && t) r.teile.push(['uh', t]);
          else if (has('sb-g')) { var p = posten(x); if (p.name || p.preis || p.varianten.length || p.beschreibung) r.teile.push(['p', p]); }
          else if (has('sb-hinweis') && t) r.teile.push(['hinweis', t]);
          else if (has('sb-addon')) {
            var items = lis(x).map(function (li) { return [eins(li, 'sb-an'), eins(li, 'sb-ap')]; });
            r.teile.push(['addons', eins(x, 'sb-at'), items.filter(function (i) { return i[0] || i[1]; })]);
          }
        } else x.a.slice(2).forEach(geh);
      })({ fn: 'seite', a: [null].concat(d.seiten || []) });
      var legende = leg.map(function (p) {
        var tl = [];
        p.a.slice(2).forEach(function (y) {
          if (typeof y === 'string') tl.push(['t', y]);
          else if (istObj(y) && y.fn === 'el' && !y.aus) tl.push([klasse(y).indexOf('sb-k') >= 0 ? 'k' : 'b', text(y)]);
        });
        return tl;
      });
      return { rubriken: rub.filter(function (r) { return r.name || r.teile.length; }), legende: legende };
    }
    function menue(dd, karten) {
      return { karten: dd.web.gruppen.filter(function (g) { return karten[g[0]]; }).map(function (g) {
        var k = karteLesen(karten[g[0]]);
        return { kennung: g[0], name: karten[g[0]].name || g[0], rubriken: k.rubriken, legende: k.legende };
      }) };
    }
    function slug(t) { return t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''); }
    function figuren(h) {
      var aus = {}, re = /<figure class="rahmen[^"]*"[^>]*>[\s\S]*?<\/figure>/g, m;
      while ((m = re.exec(h))) {
        var k = /assets\/bild\/(b\d+)-480\.webp/.exec(m[0]);
        if (k && !(k[1] in aus)) aus[k[1]] = m[0].replace(/ sizes="[^"]*"/, ' sizes="(min-width:900px) 31vw, 33vw"');
      }
      return aus;
    }
    function rubrik(dd, r, ids) {
      var rid = slug(r.name) || 'menu';
      while (ids[rid]) rid += '-2';
      ids[rid] = 1;
      var aus = ['<div class="rubrik" id="' + rid + '"><h3>' + esc(r.name) + '</h3>'], ul = [];
      var zu = function () { if (ul.length) { aus.push('<ul class="posten">' + ul.join('') + '</ul>'); ul = []; } };
      r.teile.forEach(function (t) {
        if (t[0] === 'p') {
          var p = t[1];
          var mk = p.marken.map(function (m) { return ' <abbr class="pm" title="' + esc(dd.web.marke[m] !== undefined ? dd.web.marke[m] : m) + '">' + esc(m) + '</abbr>'; }).join('');
          var pr = p.varianten.length ? p.varianten.map(function (v) { return esc(v.filter(Boolean).join(' ')); }).join('<br>') : esc(p.preis);
          ul.push('<li><span class="pn">' + esc(p.name) + mk + '</span><span class="pp">' + pr + '</span>' + (p.beschreibung ? '<span class="pd">' + esc(p.beschreibung) + '</span>' : '') + '</li>');
        } else if (t[0] === 'uh') { zu(); aus.push('<p class="r-notiz r-unter"><b>' + esc(t[1]) + '</b></p>'); }
        else if (t[0] === 'hinweis') { zu(); aus.push('<p class="r-notiz">' + esc(t[1]) + '</p>'); }
        else if (t[0] === 'addons') { zu(); aus.push('<p class="r-notiz"><b>' + esc(t[1]) + '</b> ' + t[2].map(function (i) { return esc(strip(i[0] + ' ' + i[1])); }).join(' · ') + '</p>'); }
      });
      zu();
      return [aus.join('') + '</div>', rid];
    }
    function abschnitte(dd, m, h) {
      var fig = figuren(h), nav = [], tl = [], ids = {}, karten = {};
      m.karten.forEach(function (k) { karten[k.kennung] = k; });
      dd.web.gruppen.forEach(function (g) {
        var k = karten[g[0]];
        if (!k) return;
        var rb = '';
        k.rubriken.forEach(function (r) { var x = rubrik(dd, r, ids); rb += x[0]; nav.push('<a href="#' + x[1] + '">' + esc(r.name) + '</a>'); });
        if (k.legende.length) rb += '<p class="r-legende">' + k.legende.map(function (teil) { return teil.map(function (x) { return x[0] === 'k' ? '<abbr class="pm">' + esc(x[1]) + '</abbr>' : esc(x[1]); }).join(''); }).join(' · ') + '</p>';
        var band = g[4].filter(function (b) { return b in fig; }).map(function (b) { return fig[b]; }).join('');
        var unter = k.rubriken.filter(function (r) { return r.name; }).map(function (r) { return esc(r.name); }).join(' · ');
        tl.push('<section class="' + g[3] + ' gruppe-s" id="' + g[1] + '"><div class="in"><div class="g-kopf"><h2 class="t-gross">' + g[2] + '.</h2><p class="tx">' + unter + '</p></div>'
          + '<div class="g-band">' + band + '</div><div class="rubriken">' + rb + '</div></div></section>');
      });
      return '<nav class="rubriknav" aria-label="Menu sections"><div class="rn">' + nav.join('') + '</div></nav>' + tl.join('');
    }
    function sectionEnde(h, start) { var i = h.indexOf('</section>', start); if (i < 0) throw new Error('substring not found'); return i + 10; }
    function bau(dd, m, h) {
      var a = h.indexOf('<nav class="rubriknav"'), re = /<section class="[^"]*\bgruppe-s\b[^"]*"/g, x, letzte = -1;
      while ((x = re.exec(h))) letzte = x.index;
      if (a < 0 || letzte < 0) throw new Error('website build stopped: the menu page of the website has changed its layout');
      var neu = h.slice(0, a) + abschnitte(dd, m, h) + h.slice(sectionEnde(h, letzte));
      var k = neu.indexOf('<section class="f-tinte dunkel" id="brekky">');
      if (k >= 0) neu = neu.slice(0, k) + neu.slice(sectionEnde(neu, k));
      return neu.split(dd.web.kopf_alt).join(dd.web.kopf_neu);
    }
    /* menu.html von heute: hat Edit website (Demo) die Seite geändert, liegt sie in der Dateiablage, sonst die ausgelieferte Datei */
    var HEUTE = null;
    function heute() {
      return D.dateiHolen('/menu.html').then(function (b) {
        if (b) return b.text();
        if (!HEUTE) { HEUTE = D.echtFetch(D.absolut('/menu.html'), { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error('menu.html ' + r.status); return r.text(); }); HEUTE.catch(function () { HEUTE = null; }); }
        return HEUTE;
      });
    }
    /* Seite der Website mit allen Entwürfen (je Karte Entwurf, sonst Stand), wie serve.py _webseite(); mit = {z: Daten} ersetzt einzelne Karten */
    function menuSeite(mit) {
      return Promise.all([alle(), heute()]).then(function (r) {
        var dd = r[0].dd, karten = {};
        dd.ziele.forEach(function (z) { var s = r[0].k[z]; karten[z] = mit && mit[z] || (s.entwurf && inhalt(s.entwurf) !== inhalt(s.stand) ? s.entwurf : s.stand); });
        return { heute: r[1], neu: bau(dd, menue(dd, karten), r[1]) };
      });
    }
    function vorschauHtml(h) { return h.replace('<head>', '<head><base href="' + location.origin + D.absolut('/') + '">').replace('<html', '<html data-carte-entwurf="1"'); }

    // ---------------------------------------------------------------- GET
    function status() {
      return alle().then(function (x) {
        var dd = x.dd;
        return {
          karten: dd.ziele.map(function (z) {
            var s = x.k[z].stand, e = x.k[z].entwurf;
            return { live: liveDa(dd, z, x.k[z]), ziel: z, name: s.name || z, unter: s.unter || '', gruppe: s.gruppe || '', art: s.art, format: s.format, seiten: sichtbar(s),
              entwurf: !!e && inhalt(e) !== inhalt(s), entwurf_zeit: e ? (e.gespeichert || '') : '', entwurf_wer: e ? (e.wer || '') : '',
              pdf_zeit: x.k[z].live ? x.k[z].live.zeit : (dd.pdf_zeit[z] || ''), stand_zeit: s.veroeffentlicht || '', stand_wer: s.wer || '', verlauf: verlaufAlle(dd, z, x.k[z]).length };
          }),
          bau: D.kopie(BAU), einstellungen: D.kopie(dd.einstellungen), rollen: dd.rollen, rechte: dd.rechte, website: dd.website
        };
      });
    }
    function karte(z) {
      return daten().then(function (dd) {
        ziel(dd, z);
        return zustand(z).then(function (s) {
          var e = s.entwurf;
          return { stand: s.stand, entwurf: e && inhalt(e) !== inhalt(s.stand) ? e : null, entwurf_zeit: e ? (e.gespeichert || '') : '', entwurf_wer: e ? (e.wer || '') : '' };
        });
      });
    }
    function version(dd, z, s, datei) {
      ziel(dd, z);
      if (datei === 'grundstand') return D.kopie(dd.karten[z].grundstand);
      if (!/^[\w.-]+\.json$/.test(datei || '') || datei.indexOf('..') >= 0) throw fehler('DATEI', 'This version does not exist.', 404);
      var v = verlaufAlle(dd, z, s).filter(function (x) { return x.datei === datei; })[0];
      if (!v) throw fehler('DATEI', 'This version does not exist.', 404);
      return D.kopie(v.daten);
    }
    function gesund() {
      return Promise.all([daten(), D.stand('/_werkzeuge/carte/api/gesund', {})]).then(function (r) {
        var dd = r[0], karten = {}, bytes = 0;
        dd.ziele.forEach(function (z) { karten[z] = true; });
        D.schluessel().forEach(function (k) { if (k.indexOf('carte:') === 0) bytes += JSON.stringify(D.lies(k) || '').length; });
        return { ok: true, karten: karten, werkzeug: { node: true, pdftotext: true, playwright: true }, speicher_mb: Math.round(((r[1].speicher_mb || 0) + bytes / 1e6) * 10) / 10,
          seit: Math.floor((Date.now() - START) / 1000), fehler: [], browserfehler: [] };
      });
    }
    function exportDaten() {
      return alle().then(function (x) {
        var dd = x.dd, karten = {};
        dd.ziele.forEach(function (z) {
          var s = x.k[z], v = {};
          verlaufAlle(dd, z, s).forEach(function (e) { v[e.datei] = e.daten; });
          karten[z] = { stand: s.stand, entwurf: s.entwurf, ursprung: dd.karten[z].grundstand, verlauf: v };
        });
        return { werkzeug: dd.werkzeugname + ' · ' + dd.haus, zeit: jetzt(), schema: 1, karten: karten, einstellungen: dd.einstellungen, protokoll: protokollLesen(10000) };
      });
    }
    var druckAnsicht = function (z, q) { return D.absolut('/_werkzeuge/carte/satz/blatt.html?druck=1&z=' + encodeURIComponent(z) + '&q=' + encodeURIComponent(q)); };
    var livePdf = function (z) { return D.absolut('/_haus/demo/carte/live/' + z + '.pdf'); };

    D.route('GET', weg('status'), status);
    D.route('GET', weg('karte'), function (a) { return karte(a.suche.get('z') || ''); });
    D.route('GET', weg('grundstand'), function (a) { return daten().then(function (dd) { var z = ziel(dd, a.suche.get('z') || ''); return D.kopie(dd.karten[z].grundstand); }); });
    D.route('GET', weg('verlauf'), function (a) {
      var z = a.suche.get('z') || '';
      return daten().then(function (dd) { ziel(dd, z); return zustand(z).then(function (s) { return { liste: verlaufListe(dd, z, s) }; }); });
    });
    D.route('GET', weg('version'), function (a) {
      var z = a.suche.get('z') || '';
      return daten().then(function (dd) { ziel(dd, z); return zustand(z).then(function (s) { return version(dd, z, s, a.suche.get('datei') || ''); }); });
    });
    D.route('GET', weg('protokoll'), function (a) { return { liste: protokollLesen(80, a.suche.get('z') || '') }; });
    D.route('GET', weg('gesund'), gesund);
    D.route('GET', weg('pruefung'), function () {
      return Promise.all([gesund(), alle(), D.stand('/_werkzeuge/carte/api/pruefung', {})]).then(function (r) {
        var g = r[0], dd = r[1].dd, k = r[1].k, aus = D.kopie(g);
        aus.sicherungen = r[2].sicherungen || [];
        aus.kartenliste = dd.ziele.map(function (z) {
          var s = k[z].stand, e = k[z].entwurf;
          return { ziel: z, name: s.name || z, lesbar: true, entwurf: !!e && inhalt(e) !== inhalt(s), stand: s.veroeffentlicht || '', verlauf: verlaufAlle(dd, z, k[z]).length, grundstand: !!dd.karten[z].grundstand };
        });
        aus.probe_pdfs = (D.lies('carte:proben') || []).length;
        aus.bau = D.kopie(BAU);
        return aus;
      });
    });
    D.route('GET', weg('export'), exportDaten);
    D.route('GET', weg('druckdaten'), function (a) {
      var z = a.suche.get('z') || '', q = a.suche.get('q') || 'stand';
      return daten().then(function (dd) {
        ziel(dd, z);
        return zustand(z).then(function (s) {
          if (q === 'entwurf') return s.entwurf && inhalt(s.entwurf) !== inhalt(s.stand) ? s.entwurf : s.stand;
          if (q === 'grundstand') return dd.karten[z].grundstand;
          if (q.indexOf('verlauf:') === 0) return version(dd, z, s, q.slice(8));
          return s.stand;
        });
      });
    });
    D.route('GET', weg('webseite'), function (a) {
      var z = a.suche.get('z') || '', seite = a.suche.get('seite') || '';
      return daten().then(function (dd) {
        ziel(dd, z);
        if (dd.web.seiten.indexOf(seite) < 0) return Response.redirect(D.absolut('/' + (/^[\w-]+\.html$/.test(seite) ? seite : '')), 302);
        return menuSeite().then(function (x) { return D.antwort(vorschauHtml(x.neu), 200, 'text/html; charset=utf-8'); },
          function () { return Response.redirect(D.absolut('/menu.html'), 302); });
      });
    });
    D.route('GET', weg('pdf'), function (a) {
      var z = a.suche.get('z') || '', q = a.suche.get('q') || 'live';
      return daten().then(function (dd) {
        ziel(dd, z);
        if (q !== 'live' && q !== 'probe') throw fehler('DATEI', 'This PDF does not exist.', 404);
        return zustand(z).then(function (s) {
          if (q === 'probe') {
            if ((D.lies('carte:proben') || []).indexOf(z) < 0) throw fehler('DATEI', 'No test PDF printed yet.', 404);
            return Response.redirect(new URL(druckAnsicht(z, s.entwurf ? 'entwurf' : 'stand'), location.href).href, 302);
          }
          if (s.live) return Response.redirect(new URL(druckAnsicht(z, 'stand'), location.href).href, 302);
          if (!dd.pdf_zeit[z]) throw fehler('DATEI', 'This PDF does not exist yet. It is made the first time you publish.', 404);
          return D.echtFetch(livePdf(z)).then(function (r) { return r.blob(); }).then(function (b) { return D.antwort(b, 200, 'application/pdf'); });
        });
      });
    });

    // ---------------------------------------------------------------- POST
    function entwurf(dd, z, d, was, w, erwartet) {
      ziel(dd, z);
      recht(dd, w.rolle, 'entwurf');
      var f = pruefe(dd, d, z);
      if (f) throw fehler('PRUEF', f);
      return zustand(z).then(function (s) {
        var alt = s.entwurf || s.stand;
        if (erwartet !== undefined && erwartet !== null && alt && (alt.gespeichert || alt.veroeffentlicht || '') !== (erwartet || ''))
          throw fehler('CONFLICT', (alt.wer || 'Someone') + ' changed this menu in the meantime (' + (alt.gespeichert || alt.veroeffentlicht) + '). Please reload. Your input waits in the tool, marked yellow.', 409);
        if (alt && inhalt(alt) === inhalt(d)) return { ok: true, geaendert: false, zeit: 'gespeichert' in alt ? alt.gespeichert : (alt.veroeffentlicht || '') };
        var neu = D.kopie(d);
        neu.schema = 1; neu.gespeichert = jetzt(); neu.wer = w.wer;
        delete neu.veroeffentlicht;
        s.entwurf = neu;
        sichern(z, s);
        protokoll(w, 'entwurf', z, { text: String(was).slice(0, 200) });
        return { ok: true, geaendert: true, zeit: neu.gespeichert };
      });
    }
    D.route('POST', weg('entwurf|verwerfen|probe|veroeffentlichen|zurueckholen|einstellungen|reparatur'), function (a) {
      var was = a.pfad.slice(API.length), d = a.json, w = wer(a);
      if (!istObj(d)) return fehler('FORM', 'The request is not valid JSON.');
      var z = d.z || '';
      return daten().then(function (dd) {
        if (was === 'entwurf') return entwurf(dd, z, d.daten, d.was === undefined ? '' : d.was, w, d.erwartet);

        if (was === 'verwerfen') {
          ziel(dd, z); recht(dd, w.rolle, 'verwerfen');
          return zustand(z).then(function (s) {
            if (s.entwurf) {
              var datei = 'verworfen-' + zeitDatei() + '.json', e = s.entwurf;
              s.extra = (s.extra || []).filter(function (x) { return x.datei !== datei; });
              s.extra.push({ datei: datei, art: 'verworfen', zeit: e.veroeffentlicht || e.gespeichert || '', wer: e.wer || '', pdf: false, daten: e });
              s.entwurf = null;
              sichern(z, s);
              protokoll(w, 'verworfen', z, { aufbewahrt: datei });
            }
            return { ok: true };
          });
        }

        if (was === 'zurueckholen') {
          recht(dd, w.rolle, 'zurueckholen');
          ziel(dd, z);
          return zustand(z).then(function (s) {
            var v = version(dd, z, s, d.datei || '');
            delete v.veroeffentlicht; delete v.gespeichert; delete v.wer;
            return entwurf(dd, z, v, 'Fassung ' + (d.datei || '') + ' in den Entwurf geholt', w);
          });
        }

        if (was === 'probe') {
          ziel(dd, z); recht(dd, w.rolle, 'probe');
          return zustand(z).then(function (s) {
            var art = s.entwurf ? 'entwurf' : 'stand', n = sichtbar(art === 'entwurf' ? s.entwurf : s.stand), pr = D.lies('carte:proben') || [];
            if (pr.indexOf(z) < 0) { pr.push(z); D.schreib('carte:proben', pr); }
            protokoll(w, 'probe', z, { seiten: n, art: art });
            /* ohne Server kein Druck: die Probe ist die Druckansicht der Karte (dieselbe Seite, aus der der Server die PDF druckt) */
            return { ok: true, url: druckAnsicht(z, art), seiten: n, art: art, mass: null, warn: [] };
          });
        }

        if (was === 'veroeffentlichen') {
          ziel(dd, z); recht(dd, w.rolle, 'veroeffentlichen');
          if (BAU.laeuft) throw fehler('BAU', 'A menu is being published right now. Please wait a moment.', 409);
          return zustand(z).then(function (s) {
            var e = s.entwurf, alt = s.stand;
            if (!e || inhalt(e) === inhalt(alt)) return { ok: true, geaendert: false };
            var f = pruefe(dd, e, z);
            if (f) throw fehler('PRUEF', f);
            BAU = { laeuft: true, ziel: z, schritt: SCHRITTE[0], schritte: SCHRITTE, fehler: '', fertig: '', start: Date.now() / 1000, ende: 0, bericht: {} };
            var mit = {}; mit[z] = e;
            return menuSeite(mit).then(function (x) {
              var zeit = zeitDatei(), n = sichtbar(e), wz = wortzahl(e);
              s.extra = (s.extra || []).filter(function (v) { return v.datei !== zeit + '.json'; });
              s.extra.push({ datei: zeit + '.json', art: 'stand', zeit: alt.veroeffentlicht || alt.gespeichert || '', wer: alt.wer || '', pdf: liveDa(dd, z, s), daten: alt });
              var neu = D.kopie(e); neu.veroeffentlicht = jetzt(); neu.wer = w.wer;
              delete neu.gespeichert;
              s.stand = neu; s.entwurf = null; s.live = { zeit: pdfZeit() };
              sichern(z, s);
              var seiten = x.neu !== x.heute ? ['menu.html'] : [];
              var anschluss = 'demo · website: ' + (seiten.join(', ') || 'no page changes');
              BAU.laeuft = false; BAU.schritt = ''; BAU.ende = Date.now() / 1000;
              BAU.bericht = { woerter: wz, mass: null, warn: [], anschluss: anschluss };
              BAU.fertig = n + ' page' + (n === 1 ? '' : 's') + ', ' + wz + ' words checked';
              protokoll(w, 'veroeffentlicht', z, { seiten: n, woerter: wz, voriger: 'verlauf/' + z + '/' + zeit + '.json', anschluss: anschluss });
              return { ok: true, gestartet: true };
            }, function () {
              var text = 'The website page could not be built with this menu. Nothing was changed. The reason is in the log.';
              BAU.laeuft = false; BAU.schritt = ''; BAU.fehler = text; BAU.ende = Date.now() / 1000;
              protokoll(w, 'veroeffentlichen-abgebrochen', z, { grund: text.slice(0, 200) });
              return { ok: true, gestartet: true };
            });
          });
        }

        if (was === 'einstellungen') {
          recht(dd, w.rolle, 'einstellungen');
          if (dd.einstellungen.demo && d.anschluss_pdf) throw fehler('DEMO', 'Demo: the website link is switched on only when the website goes online. The website stays as it is.', 409);
          var e2 = { anschluss_pdf: false };
          protokoll(w, 'einstellungen', '', e2);
          return e2;
        }

        // reparatur (Prüfseite)
        recht(dd, w.rolle, 'reparatur');
        var art = d.art, aus;
        if (art === 'sicherung') aus = { ok: true, text: 'Backup made: ' + D.heute() + '.tar.gz' };
        else if (art === 'probe') { var n = (D.lies('carte:proben') || []).length; D.weg('carte:proben'); aus = { ok: true, text: n + ' test PDF removed.' }; }
        else if (art === 'fehler') aus = { ok: true, text: 'Error lists cleared (the old ones are kept next to them).' };
        else throw fehler('ROUTE', 'This repair does not exist.', 404);
        protokoll(w, 'reparatur', '', { art: art });
        return aus;
      });
    });

    // ---------------------------------------------------------------- Was nicht über fetch geht: Rahmen «Website», Links auf PDF, Menüseite und Export
    /* Ansicht «Website»: carte.js setzt <iframe src=".../api/webseite?z=…&t=…">. Die Seite wird hier gebaut und unter genau dieser Adresse (mit Abfrage)
       in der Dateiablage abgelegt; der Service Worker liefert sie dem Rahmen. Ohne Service Worker (z. B. privates Fenster in Firefox) bekommt der Rahmen
       dieselbe Seite als blob:-Adresse. Lässt sie sich nicht bauen: menu.html von heute (wie serve.py mit 302), das Werkzeug zeigt dann «as it is today». */
    var blobs = new WeakMap(), abgelegt = new WeakMap(), nr = 0;
    function webseiteLaden(el, u, setzen) {
      var meins = ++nr; el.__carteNr = meins;
      var z = u.searchParams.get('z') || '', seite = u.searchParams.get('seite') || '';
      var heuteZeigen = function () { if (el.__carteNr === meins) setzen.call(el, D.absolut('/menu.html')); };
      daten().then(function (dd) {
        if (dd.ziele.indexOf(z) < 0 || dd.web.seiten.indexOf(seite) < 0) return heuteZeigen();
        return menuSeite().then(function (x) {
          if (el.__carteNr !== meins) return;
          var blob = new Blob([vorschauHtml(x.neu)], { type: 'text/html; charset=utf-8' });
          var sw = navigator.serviceWorker && navigator.serviceWorker.controller;
          var rel = D.relativ(u) + u.search;
          return (sw ? D.dateiAblegen(rel, blob, 'text/html; charset=utf-8') : Promise.resolve(false)).then(function (ok) {
            if (el.__carteNr !== meins) return;
            var alt = abgelegt.get(el);
            if (ok) {
              abgelegt.set(el, rel);
              setzen.call(el, u.href);
            } else {
              abgelegt.delete(el);
              var b = URL.createObjectURL(blob), vorher = blobs.get(el);
              blobs.set(el, b);
              setzen.call(el, b + u.hash);
              if (vorher) setTimeout(function () { URL.revokeObjectURL(vorher); }, 5000);
            }
            if (alt && alt !== rel) setTimeout(function () { D.dateiWeg(alt); }, 5000);
          });
        }, heuteZeigen);
      }).catch(heuteZeigen);
    }
    try {
      var srcDesk = Object.getOwnPropertyDescriptor(HTMLIFrameElement.prototype, 'src');
      if (srcDesk && srcDesk.set && srcDesk.configurable) {
        Object.defineProperty(HTMLIFrameElement.prototype, 'src', {
          configurable: true, enumerable: srcDesk.enumerable, get: srcDesk.get,
          set: function (v) {
            var u = null;
            try { u = new URL(String(v), location.href); } catch (e) { u = null; }
            if (!u || u.origin !== location.origin || D.relativ(u) !== API + 'webseite') return srcDesk.set.call(this, v);
            webseiteLaden(this, u, srcDesk.set);
          }
        });
      }
    } catch (e) { /* ohne Abfang zeigt der Rahmen die Fehlerseite */ }

    /* Links: «Published PDF» und «Open PDF» (api/pdf?q=live) → die PDF von heute, nach einem Veröffentlichen in der Demo die Druckansicht des neuen
       Stands; «Menu on the website» (api/webseite) → die gebaute Menüseite als blob:-Adresse; «Download» auf der Prüfseite (api/export) → die Datei. */
    var LINK = /^\/_werkzeuge\/carte\/api\/(pdf|webseite|export)$/;
    function pdfZiel(u) {
      var z = u.searchParams.get('z') || '', q = u.searchParams.get('q') || 'live', s = D.lies('carte:k:' + z);
      if (q === 'probe') return druckAnsicht(z, s && s.entwurf ? 'entwurf' : 'stand');
      return s && s.live ? druckAnsicht(z, 'stand') : livePdf(z);
    }
    function webLink(a) {
      var u; try { u = new URL(a.getAttribute('data-carte-web'), location.href); } catch (e) { return; }
      menuSeite().then(function (x) {
        var b = URL.createObjectURL(new Blob([vorschauHtml(x.neu)], { type: 'text/html; charset=utf-8' })), vorher = a.__carteBlob;
        a.__carteBlob = b; a.setAttribute('href', b + u.hash);
        if (vorher) setTimeout(function () { URL.revokeObjectURL(vorher); }, 5000);
      }, function () { a.setAttribute('href', D.absolut('/menu.html')); });
    }
    function webLinksNeu() { try { document.querySelectorAll('a[data-carte-web]').forEach(function (a) { if (a.isConnected) webLink(a); }); } catch (e) { /* egal */ } }
    function exportLink(a) {
      exportDaten().then(function (d) {
        var b = URL.createObjectURL(new Blob([JSON.stringify(d, null, 1)], { type: 'application/json' }));
        a.setAttribute('href', b);
        return daten().then(function (dd) { a.setAttribute('download', 'menus-' + dd.datei + '-' + D.heute() + '.json'); });
      }).catch(function () { /* bleibt */ });
    }
    function linkPruefen(a) {
      var v = a.getAttribute('href');
      if (!v || /^(blob|data):/.test(v)) return;
      var u; try { u = new URL(v, location.href); } catch (e) { return; }
      if (u.origin !== location.origin) return;
      var m = LINK.exec(D.relativ(u));
      if (!m) return;
      if (m[1] === 'pdf') a.setAttribute('href', pdfZiel(u));
      else if (m[1] === 'webseite') { a.setAttribute('data-carte-web', u.href); webLink(a); }
      else exportLink(a);
    }
    function linksSuchen(w) {
      if (!w || w.nodeType !== 1) return;
      if (w.tagName === 'A' && w.hasAttribute('href')) linkPruefen(w);
      if (w.querySelectorAll) w.querySelectorAll('a[href*="carte/api/"]').forEach(linkPruefen);
    }
    try {
      new MutationObserver(function (liste) {
        liste.forEach(function (m) { if (m.type === 'attributes') { if (m.target.tagName === 'A') linkPruefen(m.target); } else m.addedNodes.forEach(linksSuchen); });
      }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['href'] });
      var los = function () { linksSuchen(document.body); };
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', los); else los();
    } catch (e) { /* ohne Beobachter bleiben die Links, wie sie sind */ }
  })();


  /* ---- wege/imprimerie.js ---- */
  /* Print & feed (imprimerie): speichert Entwürfe und eigene Fotos schon selbst im Browser (localStorage «ds-<haus>-…», IndexedDB «ds-<haus>-fotos»).
     Einziger Server-Weg ist api/vorschau (Vorschaubilder der Galerie ablegen). Lesen: die ausgelieferte Liste; Ablegen: 404, dann schickt
     Print & feed keine weiteren und setzt die Karten im Browser (vorschaubild.js). */
  D.route('POST', /^\/_werkzeuge\/imprimerie\/api\/vorschau$/, function () { return D.fehler(404, 'weg', 'ROUTE · Unknown request.'); });


  /* ---- wege/livre.js ---- */
  /* Brand book (livre): api/stand meldet ohne Server 404; dann schneidet das Brand book die Grössen im Browser aus der Website-Fassung (browserBild)
     und sagt das im Fotofenster. Der Rest (ZIP, Farben, Zeichen, Style guide) entsteht ohnehin im Browser. */
  D.route('GET', /^\/(_werkzeuge\/livre|marke)\/api\/(stand|bild)$/, function () { return D.fehler(404, 'weg', 'ROUTE · Unknown request.'); });


  /* ---- wege/markenbuch-editor.js ---- */
  /* Brand book editor (markenbuch-editor) und Markenfundus (fundus): Nachbau von markenbuch-editor/markenbuch.py und server.py im Browser.
     Zustand wie _daten/markenbuch.json: { entwurf, stand, verlauf (≤ 80), protokoll (≤ 400), online }; Ursprung = ausgelieferte fundus/fundus.json.
     Entwurf und Stand liegen im Demo-Speicher (localStorage «markenbuch:zustand»), die Daten der Verlauf-Einträge als Dateien im Demo-Cache
     (je Fassung 37 KB, 80 Fassungen sprengten sonst den localStorage, den alle Werkzeuge teilen). Hochgeladene Fotos und Schriften liegen unter
     /_werkzeuge/fundus/dateien/<name>, wo der Server sie ausliefert; fetch und der Service Worker holen sie von dort.
     Eine Kennung für alles (D.kennung, 12 Zeichen) statt sha1: lage(), stand.json und entwurf.json rechnen sie gleich, die Werkzeuge vergleichen sie nur.
     Meldungen im Wortlaut von markenbuch.py. Nicht nachgebaut: Grenzen je Minute (429), Sicherung .gut, Fehlerbuch (00-allgemein.js). */
  (function () {
    var API = '/_werkzeuge/markenbuch-editor/api/';
    var DATEIEN = '/_werkzeuge/fundus/dateien/';
    var FASSUNG = '/_werkzeuge/markenbuch-editor/_demo/fassung/';
    var WER = 'Julie';
    var HOECHSTENS = { farben: 240, welten: 40, schriften: 30, fotos: 400, texte: 200, elemente: 200 };
    var VERLAUF_MAX = 80, FOTO_MAX = 25 * 1024 * 1024, FOTO_MIN_PX = 900, SCHRIFT_MAX = 6 * 1024 * 1024;
    var LISTEN = ['farben', 'welten', 'schriften', 'elemente', 'fotos', 'texte', 'rollen'];

    function Fehler(status, stichwort, text) { this.status = status; this.stichwort = stichwort; this.text = text; }
    function wirf(status, stichwort, text) { throw new Fehler(status, stichwort, text); }
    function antwortFehler(e) {
      if (e instanceof Fehler) return D.antwort({ fehler: e.text, stichwort: e.stichwort }, e.status);
      console.warn('[Demo] markenbuch-editor', e);
      return D.antwort({ fehler: 'SERVER · ' + (e && e.name || 'Error'), stichwort: 'server' }, 500);
    }
    // ein Schreibweg nach dem anderen (wie _SCHLOSS im Server)
    var kette = Promise.resolve();
    function nacheinander(fn) { var p = kette.then(fn, fn); kette = p.then(function () {}, function () {}); return p; }

    // ------------------------------------------------------------ Ursprung und Kennung
    var urCache = null;
    function ursprung() {
      if (!urCache) urCache = D.stand('/_werkzeuge/fundus/fundus.json').then(function (d) {
        if (!d || typeof d !== 'object') throw new Error('Form');
        return d;
      }, function (e) { urCache = null; throw e; });
      return urCache.then(D.kopie, function () { wirf(503, 'fundus-quelle', 'BRAND · The brand collection (fundus/fundus.json) cannot be read.'); });
    }
    function fingerabdruck(d) {
      var x = {};
      Object.keys(d).forEach(function (k) { if (k !== 'kennung' && k !== 'gebaut' && k !== 'veroeffentlicht') x[k] = d[k]; });
      return D.kennung(x, 12);
    }
    function mitKennung(f) { f = D.kopie(f); f.kennung = fingerabdruck(f); return f; }
    function ohneKennung(f) { var o = D.kopie(f); delete o.kennung; return o; }
    function gleich(a, b) { return JSON.stringify(D.sortiert(a)) === JSON.stringify(D.sortiert(b)); }

    // ------------------------------------------------------------ Prüfen und Reinigen (pruefe() in markenbuch.py)
    var STEUER = /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f​-‏‪-‮⁦-⁩]/g;
    var KENNUNG = /^[a-z0-9][a-z0-9-]{0,47}$/;
    var HEX = /^#[0-9a-f]{6}$/;
    var LEER = /^[\s\u0085]+|[\s\u0085]+$/g;
    function zeichen(s) { return Array.from(s).length; }
    function ja(x) { return Array.isArray(x) ? x.length > 0 : (x && typeof x === 'object') ? Object.keys(x).length > 0 : !!x; }
    function text(x, feld, hoechstens, leerOk, mehrzeilig) {
      if (x === null || x === undefined) x = '';
      if (typeof x !== 'string') wirf(400, 'eingabe', 'INPUT · «' + feld + '» is not text.');
      var s = x.replace(/\r\n/g, '\n').replace(STEUER, '');
      if (!mehrzeilig) s = s.replace(/[\s\u0085]+/g, ' ');
      s = s.replace(LEER, '');
      if (!s && !leerOk) wirf(400, 'leer', 'EMPTY · «' + feld + '» is empty. Please write at least one character.');
      var n = zeichen(s);
      if (n > hoechstens) wirf(400, 'zu-lang', 'TOO LONG · «' + feld + '» has ' + n + ' characters. ' + hoechstens + ' is the most.');
      return s;
    }
    function kennung(x, feld) {
      if (typeof x !== 'string' || !KENNUNG.test(x)) wirf(400, 'eingabe', 'INPUT · A ' + feld.toLowerCase() + ' has no valid key.');
      return x;
    }
    function dateiDa(z, p) { return typeof p === 'string' && /^dateien\/[0-9a-f]{20}(-k)?\.(webp|woff2|woff|ttf|otf)$/.test(p) && z.dateien.indexOf(p) >= 0; }
    function eintrag(x) { return x && typeof x === 'object' && !Array.isArray(x) ? x : {}; }
    function str(x) { return x === null || x === undefined ? '' : String(x); }
    function pyName(x) { return x === undefined || x === null ? 'None' : String(x); }

    function pruefe(d, u, z) {
      if (!d || typeof d !== 'object' || Array.isArray(d)) wirf(400, 'eingabe', 'INPUT · The request holds no brand data.');
      var U = {};
      ['farben', 'welten', 'schriften', 'elemente', 'fotos', 'texte'].forEach(function (k) { U[k] = {}; (u[k] || []).forEach(function (x) { U[k][x.id] = x; }); });
      var aus = { format: u.format, haus: u.haus, ort: u.ort };
      LISTEN.forEach(function (k) {
        if (!Array.isArray(d[k])) wirf(400, 'eingabe', 'INPUT · The list «' + k + '» is missing.');
        if (HOECHSTENS[k] && d[k].length > HOECHSTENS[k]) wirf(400, 'zu-viele', 'TOO MANY · ' + HOECHSTENS[k] + ' entries in «' + k + '» is the most.');
      });
      function eindeutig(liste, was) {
        var ids = liste.map(function (x) { return x.id; }), s = {};
        ids.forEach(function (i) { s[i] = 1; });
        if (Object.keys(s).length !== ids.length) wirf(400, 'doppelt', 'DOUBLE · Two ' + was + ' have the same key.');
        return s;
      }
      var farben = d.farben.map(function (f) {
        if (!f || typeof f !== 'object' || Array.isArray(f)) wirf(400, 'eingabe', 'INPUT · A colour is not an entry.');
        var w = str(f.wert || '').replace(LEER, '').toLowerCase();
        if (!HEX.test(w)) wirf(400, 'farbe', 'COLOUR · «' + (w || 'empty') + '» is not a colour value. Use HEX like #a8232a.');
        var fid = kennung(f.id, 'Colour'), o = U.farben[fid] || {};
        var name = text(f.name, 'Colour name', 80), welt = kennung(f.welt || 'eigene', 'Palette');
        var quelle = o.quelle || text(f.quelle, 'Source', 200, true) || 'Brand book editor';
        return { id: fid, name: name, wert: w, welt: welt, quelle: quelle, notiz: text(f.notiz, 'Note', 400, true), aus: ja(f.aus) };
      });
      var fids = eindeutig(farben, 'colours');
      var welten = d.welten.map(function (w0) {
        var w = eintrag(w0), wid = kennung(w.id, 'Palette'), o = U.welten[wid] || {};
        var liste = (Array.isArray(w.farben) ? w.farben : []).filter(function (x) { return typeof x === 'string'; });
        if (liste.some(function (x) { return !fids[x]; })) wirf(400, 'farbe-fehlt', 'COLOUR MISSING · The palette «' + pyName(w.name) + '» names a colour that does not exist.');
        var name = text(w.name, 'Palette name', 80), satz = text(w.satz, 'Palette line', 400, true);
        return { id: wid, name: name, satz: satz, farben: liste.filter(function (x, i) { return liste.indexOf(x) === i; }), quelle: o.quelle || 'Brand book editor', aus: ja(w.aus) };
      });
      eindeutig(welten, 'palettes');
      var schriften = d.schriften.map(function (s0) {
        var s = eintrag(s0), sid = kennung(s.id, 'Font'), o = U.schriften[sid];
        var datei = o ? o.datei : s.datei;
        if (!o && !dateiDa(z, datei)) wirf(400, 'schrift', 'FONT · The file of a new font is missing. Please upload the font again.');
        var schnitte = o ? o.schnitte : ((Array.isArray(s.schnitte) && s.schnitte.length ? s.schnitte : [400]).filter(function (x) { return Number.isInteger(x) && x >= 100 && x <= 900; }).slice(0, 9));
        if (!schnitte.length) schnitte = [400];
        var erlaubt = (Array.isArray(s.erlaubt) && s.erlaubt.length ? s.erlaubt : schnitte).filter(function (x) { return schnitte.indexOf(x) >= 0; });
        if (!erlaubt.length) erlaubt = schnitte.slice(0, 1);
        var name = text(s.name, 'Font name', 60);
        var probe = text(s.probe, 'Sample', 200, true) || (o || {}).probe || '';
        var wo = text(s.wo, 'Use', 200, true);
        return { id: sid, name: name, datei: datei, familie: o ? o.familie : 'Own ' + sid, schnitte: schnitte, erlaubt: erlaubt,
          rolle: o ? o.rolle : '', probe: probe, wo: wo, quelle: o ? o.quelle : 'Uploaded in the Brand book editor', aus: ja(s.aus) };
      });
      var sids = eindeutig(schriften, 'fonts');
      var rollen = (u.rollen || []).map(function (r) {
        var neu = d.rollen.filter(function (x) { return x && typeof x === 'object' && x.id === r.id; })[0] || r;
        return { id: r.id, name: r.name, schrift: sids[neu.schrift] ? neu.schrift : r.schrift };
      });
      var elemente = d.elemente.map(function (e0) {
        var e = eintrag(e0), eid = kennung(e.id, 'Element'), o = U.elemente[eid];
        if (!o) wirf(400, 'element', 'ELEMENT · Elements come from the print pieces. A new element cannot be added here.');
        var teile = (o.teile || []).map(function (t0) {
          var t = (Array.isArray(e.teile) ? e.teile : []).filter(function (x) { return x && typeof x === 'object' && x.id === t0.id; })[0] || t0;
          var fa = fids[t.farbe] ? t.farbe : t0.farbe, tw = str(t.wert || '').toLowerCase();
          var teil = { id: t0.id, name: t0.name, farbe: fa };
          if (HEX.test(tw)) teil.wert = tw;
          return teil;
        });
        var n = D.kopie(o);
        n.name = text(e.name, 'Element name', 80); n.teile = teile; n.aus = ja(e.aus);
        return n;
      });
      eindeutig(elemente, 'elements');
      var fotos = d.fotos.map(function (f0) {
        var f = eintrag(f0), fid = kennung(f.id, 'Photo'), o = U.fotos[fid], neu;
        if (o) neu = D.kopie(o);
        else {
          if (!(dateiDa(z, f.klein) && dateiDa(z, f.gross))) wirf(400, 'bild', 'PHOTO · A new photo did not upload completely. Please choose it again.');
          neu = { id: fid, klein: f.klein, gross: f.gross, w: parseInt(f.w || 0, 10) || 0, h: parseInt(f.h || 0, 10) || 0, quelle: 'Uploaded in the Brand book editor', herkunft: 'hochgeladen' };
        }
        neu.titel = text(f.titel, 'Photo title', 200, true);
        neu.aus = ja(f.aus);
        return neu;
      });
      eindeutig(fotos, 'photos');
      var texte = d.texte.map(function (t0) {
        var t = eintrag(t0), tid = kennung(t.id, 'Line'), o = U.texte[tid] || {};
        var titel = text(t.titel, 'Line title', 80);
        return { id: tid, titel: titel, text: text(t.text, 'Line', 5000, ja(t.aus), true), quelle: o.quelle || 'Brand book editor', aus: ja(t.aus) };
      });
      eindeutig(texte, 'lines');
      aus.farben = farben; aus.welten = welten; aus.schriften = schriften; aus.rollen = rollen; aus.elemente = elemente; aus.fotos = fotos; aus.texte = texte;
      return aus;
    }

    // ------------------------------------------------------------ Speicher
    function lade() {
      var z = D.lies('markenbuch:zustand');
      if (!z || typeof z !== 'object' || !Array.isArray(z.verlauf)) z = { entwurf: null, stand: null, verlauf: [], protokoll: [], online: [], dateien: [] };
      z.online = z.online || []; z.dateien = z.dateien || []; z.protokoll = z.protokoll || [];
      return z;
    }
    function schreib(z) { D.schreib('markenbuch:zustand', z); }
    function jetzt() { return D.jetzt(); }
    function protokoll(z, was) { z.protokoll = z.protokoll.concat([{ zeit: jetzt(), wer: WER, was: was }]).slice(-400); }
    /* Verlauf: Kopf im Zustand, die Daten als Datei im Demo-Cache (Name = Kennung der Daten, gleiche Daten teilen sich eine Datei) */
    function verlauf(z, art, daten, notiz, zahl) {
      var fp = fingerabdruck(daten);
      z.verlauf = z.verlauf.concat([{ zeit: jetzt(), art: art, notiz: String(notiz || '').slice(0, 200), zahl: zahl || 0, fp: fp }]);
      var raus = z.verlauf.length > VERLAUF_MAX ? z.verlauf.slice(0, z.verlauf.length - VERLAUF_MAX) : [];
      z.verlauf = z.verlauf.slice(-VERLAUF_MAX);
      var bleibt = {}; z.verlauf.forEach(function (v) { bleibt[v.fp] = 1; });
      raus.forEach(function (v) { if (!bleibt[v.fp]) D.dateiWeg(FASSUNG + v.fp + '.json'); });
      return D.dateiAblegen(FASSUNG + fp + '.json', new Blob([JSON.stringify(daten)], { type: 'application/json' }), 'application/json');
    }
    function fassungLesen(v) {
      return D.dateiHolen(FASSUNG + v.fp + '.json').then(function (b) { return b ? b.text().then(JSON.parse) : null; });
    }

    function lage(z, u) {
      var stand = z.stand !== null && z.stand !== undefined ? z.stand : u;
      var entwurf = z.entwurf !== undefined ? z.entwurf : null;
      var zuletzt = null;
      for (var i = z.verlauf.length - 1; i >= 0; i--) if (z.verlauf[i].art === 'veroeffentlicht') { var v = z.verlauf[i]; zuletzt = { zeit: v.zeit, art: v.art, notiz: v.notiz, zahl: v.zahl }; break; }
      return {
        ursprung: mitKennung(u), stand: mitKennung(stand), entwurf: entwurf !== null ? mitKennung(entwurf) : null,
        wartet: entwurf !== null && fingerabdruck(entwurf) !== fingerabdruck(stand),
        kennung: fingerabdruck(entwurf !== null ? entwurf : stand),
        zuletzt: zuletzt,
        verlauf: z.verlauf.map(function (v, i) { return { nr: i, zeit: v.zeit, art: v.art, notiz: v.notiz || '', zahl: v.zahl || 0 }; }).reverse()
      };
    }
    function mit(kopf, l) { Object.keys(l).forEach(function (k) { kopf[k] = l[k]; }); return kopf; }
    function bewache(z, u, erwartet) {
      var l = lage(z, u);
      if (erwartet !== l.kennung) wirf(409, 'konflikt', 'CONFLICT · Someone saved in another window in the meantime. Your changes are still here. Nothing was overwritten.');
      return l;
    }
    function zaehle(alt, neu) {
      var n = 0;
      LISTEN.forEach(function (k) {
        var a = {}, b = {};
        (alt[k] || []).forEach(function (x) { a[x.id] = x; });
        (neu[k] || []).forEach(function (x) { b[x.id] = x; });
        Object.keys(b).forEach(function (i) { if (!(i in a) || !gleich(a[i], b[i])) n++; });
        Object.keys(a).forEach(function (i) { if (!(i in b)) n++; });
      });
      return n;
    }
    function dateienVon(f) {
      var s = {};
      (f.fotos || []).forEach(function (x) { ['klein', 'gross'].forEach(function (k) { if (str(x[k]).indexOf('dateien/') === 0) s[x[k]] = 1; }); });
      (f.schriften || []).forEach(function (x) { if (str(x.datei).indexOf('dateien/') === 0) s[x.datei] = 1; });
      return Object.keys(s);
    }

    // ------------------------------------------------------------ Schreibwege (markenbuch.py)
    function speichern(daten, erwartet) {
      return ursprung().then(function (u) {
        var z = lade(), l = bewache(z, u, erwartet);
        var neu = pruefe(daten, u, z);
        var alt = ohneKennung(l.entwurf || l.stand);
        if (fingerabdruck(neu) === fingerabdruck(alt)) return mit({ nichts: true, meldung: 'NOTHING · Nothing changed, nothing saved.' }, lage(z, u));
        var stand = z.stand !== null ? z.stand : u;
        var n = zaehle(alt, neu);
        z.entwurf = fingerabdruck(neu) === fingerabdruck(stand) ? null : neu;
        return verlauf(z, 'gespeichert', neu, '', n).then(function () {
          protokoll(z, 'Fundus im Entwurf gespeichert (' + n + ' Änderungen)');
          schreib(z);
          return mit({ vorher: alt, zahl: n }, lage(z, u));
        });
      });
    }
    function veroeffentlichen(erwartet, notiz) {
      return ursprung().then(function (u) {
        var z = lade(), l = bewache(z, u, erwartet);
        if (!l.wartet) return mit({ nichts: true, meldung: 'NOTHING · Nothing changed, nothing published.' }, l);
        var neu = z.entwurf;
        var neuDateien = dateienVon(neu).filter(function (x) { return z.online.indexOf(x) < 0; }).sort();
        if (neuDateien.some(function (x) { return !dateiDa(z, x); })) wirf(500, 'datei-fehlt', 'FILE MISSING · An uploaded file is gone. Nothing was published.');
        var n = zaehle(ohneKennung(l.stand), neu);
        z.stand = neu;
        z.entwurf = null;
        z.online = z.online.concat(neuDateien).filter(function (x, i, a) { return a.indexOf(x) === i; }).sort();
        return verlauf(z, 'veroeffentlicht', neu, notiz, n).then(function () {
          protokoll(z, 'Fundus veröffentlicht (' + n + ' Änderungen)');
          schreib(z);
          return mit({ geschrieben: ['fundus/stand.json'].concat(neuDateien.map(function (x) { return 'fundus/' + x; })), zahl: n }, lage(z, u));
        });
      });
    }
    function verwerfen(erwartet) {
      return ursprung().then(function (u) {
        var z = lade();
        bewache(z, u, erwartet);
        var vorher = z.entwurf;
        if (vorher === null || vorher === undefined) return mit({ nichts: true, meldung: 'NOTHING · No draft is waiting.' }, lage(z, u));
        z.entwurf = null;
        return verlauf(z, 'verworfen', z.stand !== null ? z.stand : u).then(function () {
          protokoll(z, 'Entwurf verworfen');
          schreib(z);
          return mit({ vorher: vorher }, lage(z, u));
        });
      });
    }
    function zurueckholen(nr, erwartet) {
      return ursprung().then(function (u) {
        var z = lade(), l = bewache(z, u, erwartet);
        var holen;
        if (nr === 'ursprung') {
          var t = D.kopie(u); delete t.kennung; delete t.gebaut;
          holen = Promise.resolve(t);
        } else {
          var i = typeof nr === 'number' ? nr : (typeof nr === 'string' && /^\s*[+-]?\d+\s*$/.test(nr)) ? parseInt(nr, 10) : NaN;
          var v = Number.isInteger(i) ? z.verlauf[i < 0 ? z.verlauf.length + i : i] : undefined;
          if (!v) wirf(404, 'fassung', 'VERSION · This earlier version does not exist.');
          holen = fassungLesen(v).then(function (d) { if (!d) wirf(404, 'fassung', 'VERSION · This earlier version does not exist.'); return d; });
        }
        return holen.then(function (t) {
          t = pruefe(t, u, z);
          var stand = l.stand;
          z.entwurf = fingerabdruck(t) === fingerabdruck(stand) ? null : t;
          return verlauf(z, 'zurueckgeholt', t, '', zaehle(ohneKennung(stand), t)).then(function () {
            protokoll(z, 'Frühere Fassung in den Entwurf geholt');
            schreib(z);
            return lage(z, u);
          });
        });
      });
    }

    // ------------------------------------------------------------ Hochladen (Foto im Browser über Canvas statt Pillow)
    function b64(daten) {
      if (typeof daten !== 'string' || !daten) wirf(400, 'datei', 'FILE · No file arrived.');
      if (daten.indexOf('data:') === 0) daten = daten.split(',').slice(1).join(',');
      var roh;
      try { roh = atob(daten.replace(/[^A-Za-z0-9+/=]/g, '')); } catch (e) { wirf(400, 'datei', 'FILE · The file arrived damaged. Please choose it again.'); }
      var a = new Uint8Array(roh.length);
      for (var i = 0; i < roh.length; i++) a[i] = roh.charCodeAt(i);
      return a;
    }
    function bildLesen(blob) {
      if (window.createImageBitmap) return createImageBitmap(blob, { imageOrientation: 'from-image' }).catch(function () { return createImageBitmap(blob); });
      return new Promise(function (ok, nein) {
        var url = URL.createObjectURL(blob), im = new Image();
        im.onload = function () { URL.revokeObjectURL(url); ok(im); };
        im.onerror = function () { URL.revokeObjectURL(url); nein(new Error('bild')); };
        im.src = url;
      });
    }
    function verkleinert(bild, w, h, max, guete) {
      var f = Math.min(1, max / Math.max(w, h)), b = Math.max(1, Math.round(w * f)), hh = Math.max(1, Math.round(h * f));
      var c = document.createElement('canvas'); c.width = b; c.height = hh;
      var x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(bild, 0, 0, b, hh);
      return new Promise(function (ok, nein) { c.toBlob(function (bl) { bl ? ok(bl) : nein(new Error('toBlob')); }, 'image/webp', guete); });
    }
    function merkeDatei(name) {   // läuft schon in nacheinander()
      var z = lade(); if (z.dateien.indexOf(name) < 0) { z.dateien.push(name); schreib(z); }
      return Promise.resolve();
    }
    function hochladen(art, name, daten) {
      var roh = b64(daten), blob = new Blob([roh]);
      return D.hashBytes(blob, 20).then(function (h) {
        if (art === 'foto') {
          if (roh.length > FOTO_MAX) wirf(400, 'bild-gross', 'PHOTO · The photo has ' + Math.round(roh.length / 1048576) + ' MB. 25 MB is the most.');
          return bildLesen(blob).then(null, function () { wirf(400, 'bild-art', 'PHOTO · This file is not a photo. JPG, PNG and WebP work.'); }).then(function (bild) {
            var w = bild.width || bild.naturalWidth, hh = bild.height || bild.naturalHeight;
            if (!w || !hh) wirf(400, 'bild-art', 'PHOTO · This file is not a photo. JPG, PNG and WebP work.');
            if (Math.max(w, hh) < FOTO_MIN_PX) wirf(400, 'bild-klein', 'PHOTO · The photo is only ' + w + ' by ' + hh + ' pixels. Print and website need at least ' + FOTO_MIN_PX + ' pixels on the long side.');
            return Promise.all([verkleinert(bild, w, hh, 2400, 0.84), verkleinert(bild, w, hh, 640, 0.8)]).then(function (b) {
              if (bild.close) bild.close();
              return Promise.all([D.dateiAblegen(DATEIEN + h + '.webp', b[0], b[0].type), D.dateiAblegen(DATEIEN + h + '-k.webp', b[1], b[1].type)]);
            }).then(function () {
              return merkeDatei('dateien/' + h + '.webp').then(function () { return merkeDatei('dateien/' + h + '-k.webp'); });
            }).then(function () {
              return { klein: 'dateien/' + h + '-k.webp', gross: 'dateien/' + h + '.webp', w: w, h: hh, id: 'f' + h.slice(0, 10) };
            });
          });
        }
        if (art === 'schrift') {
          if (roh.length > SCHRIFT_MAX) wirf(400, 'schrift-gross', 'FONT · The font file is larger than 6 MB.');
          var kopf = String.fromCharCode.apply(null, Array.prototype.slice.call(roh, 0, 4));
          var endung = { 'wOF2': 'woff2', 'wOFF': 'woff', '\x00\x01\x00\x00': 'ttf', 'true': 'ttf', 'OTTO': 'otf' }[kopf];
          if (!endung) wirf(400, 'schrift-art', 'FONT · This file is not a font. WOFF2, WOFF, TTF and OTF work.');
          var typ = { woff2: 'font/woff2', woff: 'font/woff', ttf: 'font/ttf', otf: 'font/otf' }[endung];
          return D.dateiAblegen(DATEIEN + h + '.' + endung, new Blob([roh], { type: typ }), typ).then(function () {
            return merkeDatei('dateien/' + h + '.' + endung);
          }).then(function () { return { datei: 'dateien/' + h + '.' + endung, id: 's' + h.slice(0, 10) }; });
        }
        wirf(400, 'datei', 'FILE · Unknown kind.');
      });
    }

    // ------------------------------------------------------------ Lesewege
    function standDaten() { return ursprung().then(function (u) { var z = lade(); return mitKennung(z.stand !== null ? z.stand : u); }); }
    function entwurfDaten() { return ursprung().then(function (u) { var z = lade(); return mitKennung(z.entwurf !== null ? z.entwurf : (z.stand !== null ? z.stand : u)); }); }
    function zahlen() {
      return ursprung().then(function (u) {
        var z = lade(), l = lage(z, u), s = l.stand;
        var sicht = function (k) { return (s[k] || []).filter(function (x) { return !x.aus; }).length; };
        return { farben: sicht('farben'), welten: sicht('welten'), schriften: sicht('schriften'), elemente: sicht('elemente'), fotos: sicht('fotos'),
          texte: sicht('texte'), wartet: l.wartet ? zaehle(s, l.entwurf) : 0, zuletzt: l.zuletzt };
      });
    }
    function lies(fn) { return function () { return Promise.resolve().then(fn).then(null, antwortFehler); }; }
    D.route('GET', /^\/_werkzeuge\/fundus\/stand\.json$/, lies(standDaten));
    D.route('GET', /^\/_werkzeuge\/fundus\/entwurf\.json$/, lies(entwurfDaten));
    D.route('GET', /^\/_werkzeuge\/fundus\/dateien\/([^/]+)$/, function (a) {
      return D.dateiHolen(DATEIEN + a.treffer[1]).then(function (b) { return b ? D.antwort(b) : D.antwort('File not found', 404, 'text/plain; charset=utf-8'); });
    });
    D.route('GET', /^\/_werkzeuge\/markenbuch-editor\/api\/fundus\/?$/, lies(function () { return ursprung().then(function (u) { return lage(lade(), u); }); }));
    D.route('GET', /^\/_werkzeuge\/markenbuch-editor\/api\/stand\/?$/, lies(zahlen));
    D.route('GET', /^\/_werkzeuge\/markenbuch-editor\/api\//, function () { return D.antwort({ fehler: 'ROUTE · Unknown request.' }, 404); });

    // ------------------------------------------------------------ Schreibwege (Annahme wie do_POST im Server)
    var SCHREIBEN = { 'fundus/speichern': 1, 'fundus/veroeffentlichen': 1, 'fundus/verwerfen': 1, 'fundus/zurueckholen': 1 };
    D.route('POST', /^\/_werkzeuge\/markenbuch-editor\/api\/(.*)$/, function (a) {
      var was = a.treffer[1].replace(/^\/+|\/+$/g, '');
      var art = was === 'hochladen' ? 'hochladen' : SCHREIBEN[was] ? 'schreiben' : null;
      if (!art) return D.antwort({ fehler: 'ROUTE · Unknown request.' }, 404);
      if (!/json/.test(a.kopf.get('Content-Type') || '')) return D.antwort({ fehler: 'INPUT · JSON expected.', stichwort: 'eingabe' }, 415);
      var groesse = art === 'hochladen' ? a.rumpf.length : new Blob([a.rumpf]).size;
      if (groesse > (art === 'hochladen' ? 36 : 3) * 1024 * 1024) return D.antwort({ fehler: art === 'hochladen' ? 'SIZE · The file is too large (25 MB is the most).' : 'SIZE · Too large.', stichwort: 'groesse' }, 413);
      var d = a.rumpf ? a.json : {};
      if (!d || typeof d !== 'object' || Array.isArray(d)) return D.antwort({ fehler: 'INPUT · The request is not readable JSON.' }, 400);
      return nacheinander(function () {
        if (was === 'hochladen') return hochladen(d.art, String(d.name || '').slice(0, 200), d.daten);
        if (was === 'fundus/speichern') return speichern(d.daten, d.erwartet);
        if (was === 'fundus/veroeffentlichen') return veroeffentlichen(d.erwartet, String(d.notiz || '').slice(0, 200));
        if (was === 'fundus/verwerfen') return verwerfen(d.erwartet);
        return zurueckholen(d.nr, d.erwartet);
      }).then(null, antwortFehler);
    });
  })();


  /* ---- wege/reception.js ---- */
  /* Inquiries & chat (reception) und der Chat der Gäste auf der Website: reception.py im Browser nachgebaut (29.11.2026).
     Ein Speicher für Werkzeug und Website (gleiche Adresse): Fragen aus dem Website-Chat (POST /reception/api/formular, Standard-ZIEL von chat.js)
     liegen unter «reception:fragen» / «reception:anfragen» und erscheinen im Werkzeug. «Publish» legt chat/antworten.json mit D.setzeStand ab;
     der Website-Chat liest ab dann diesen Stand. Fotos liegen im Demo-Cache unter api/bild?id=<id> (Vorschau) und nach «Publish» unter
     chat/bilder/<id>.jpg (Website-Chat). Kein Versand: der Antworttext an einen Gast wird nur gespeichert, wie am Server.
     Ausgangsdaten: steckbrief.json und daten/wissen/stand.json des statischen Stands (Ersatz: api/wissen und api/ueberblick). */
  (function () {
    var R = '/_werkzeuge/reception/';
    var NAME = 'The Cat & Gun', PERSON = 'Julie', ZONE = 'Asia/Manila' || 'Asia/Manila';
    var JULIE = 'Answered by ' + PERSON;
    var THEMEN = [['Opening hours', /\b(open|opening|close|closing|closed|hours?|time|today|tonight|late)\b/],
      ['Breakfast', /breakfast|brekk|brunch|eggs?\b|bagel|pancake/],
      ['Food & menu', /\b(food|menu|eat|dish|vegan|vegetarian|gluten|allerg|burger|curry|pita|dessert|cake|kids? menu|halal|spicy)/],
      ['Coffee & juices', /coffee|latte|espresso|juice|smoothie|matcha|coconut|kombucha|tea\b/],
      ['Beer & bar', /beer|draught|draft|cocktail|martini|wine|alcohol|\bbar\b|happy hour|byo/],
      ['Pool & playground', /pool|billiard|cue|playground|slide|kids|children|family|baby|high chair/],
      ['Events', /event|market|screening|party|live|music|football|sport|game|watch/],
      ['Finding us', /where|address|location|direction|map|parking|park\b|motor|scooter|tricycle|walk/],
      ['Contact & booking', /phone|call|number|book|reserv|table for|whatsapp|contact|email/],
      ['Delivery', /deliver|takeaway|take away|travelgo|grab|foodpanda|order/],
      ['Wifi & payment', /wi-?fi|internet|password|card|cash|gcash|pay|payment|laptop|work/]];

    function Fehler(m) { this.m = m; }
    function raus(m) { throw new Fehler(m); }

    // ---------------------------------------------------------------- Zeit wie der Server (Zeitzone des Hauses, ISO mit Versatz)
    function z2(n) { return ('0' + n).slice(-2); }
    function teile(ms) {
      var d = new Date(ms);
      try {
        var p = {}; new Intl.DateTimeFormat('en-GB', { timeZone: ZONE, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' })
          .formatToParts(d).forEach(function (x) { p[x.type] = x.value; });
        var t = { j: +p.year, m: +p.month, t: +p.day, h: +p.hour % 24, mi: +p.minute, s: +p.second };
        t.versatz = Math.round((Date.UTC(t.j, t.m - 1, t.t, t.h, t.mi, t.s) - Math.floor(ms / 1000) * 1000) / 60000);
        return t;
      } catch (e) {
        return { j: d.getFullYear(), m: d.getMonth() + 1, t: d.getDate(), h: d.getHours(), mi: d.getMinutes(), s: d.getSeconds(), versatz: -d.getTimezoneOffset() };
      }
    }
    function iso(t) {
      var v = Math.abs(t.versatz);
      return t.j + '-' + z2(t.m) + '-' + z2(t.t) + 'T' + z2(t.h) + ':' + z2(t.mi) + ':' + z2(t.s) + (t.versatz < 0 ? '-' : '+') + z2(Math.floor(v / 60)) + ':' + z2(v % 60);
    }
    function zeit() { return iso(teile(Date.now())); }
    function heute() { return zeit().slice(0, 10); }
    function zeitVor(tage, h, m) {   // _zeit_vor: vor «tage» Tagen um h:m, nie in der Zukunft
      var jetzt = teile(Date.now()), t = teile(Date.now() - tage * 864e5);
      t.h = h; t.mi = m; t.s = 0; t.versatz = jetzt.versatz;
      if (iso(t) > iso(jetzt)) { t = teile(Date.now() - (tage + 1) * 864e5); t.h = h; t.mi = m; t.s = 0; t.versatz = jetzt.versatz; }
      return iso(t);
    }
    function hex(n) { var s = ''; while (s.length < n) s += Math.floor(Math.random() * 16).toString(16); return s; }
    function tag(d) {
      var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d || ''));
      return m ? (+m[3]) + ' ' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][+m[2] - 1] + ' ' + m[1] : String(d);
    }

    // ---------------------------------------------------------------- Eingaben wie reception.py
    function text(x, n) { return String(x == null ? '' : x).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, '').trim().slice(0, n); }
    function datum(x) {
      x = String(x == null ? '' : x).trim();
      if (!x) return null;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(x)) raus('DATE · Please pick a date from the calendar.');
      var j = +x.slice(0, 4), m = +x.slice(5, 7), t = +x.slice(8, 10), d = new Date(Date.UTC(j, m - 1, t));
      if (!j || d.getUTCFullYear() !== j || d.getUTCMonth() !== m - 1 || d.getUTCDate() !== t) raus('DATE · This date does not exist.');
      return x;
    }
    function woerter(x) {
      if (typeof x === 'string') x = x.split(/[,;\n]+/);
      if (!Array.isArray(x)) return [];
      return x.slice(0, 40).map(function (w) { return text(w, 40).toLowerCase(); }).filter(Boolean);
    }
    function fassungVon(d) { return typeof d.fassung === 'number' && Math.floor(d.fassung) === d.fassung ? d.fassung : null; }
    function themaVon(t) {
      t = String(t || '').toLowerCase();
      for (var i = 0; i < THEMEN.length; i++) if (THEMEN[i][1].test(t)) return THEMEN[i][0];
      return 'Other questions';
    }

    // ---------------------------------------------------------------- Ausgangsdaten (einmal je Seite)
    var basisLaden = null, SB = null, STAND0 = null;
    function holeJson(rel) { return D.echtFetch(D.absolut(rel), { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); }
    function basis() {
      if (!basisLaden) basisLaden = Promise.all([
        holeJson(R + 'steckbrief.json').catch(function () { return holeJson(R + 'api/wissen').then(function (w) { return { bereiche: w.steckbrief || [], kontakt: w.kontakt || {} }; }); }),
        holeJson(R + 'daten/wissen/stand.json').catch(function () {
          return Promise.all([holeJson(R + 'api/wissen'), holeJson(R + 'api/ueberblick').catch(function () { return {}; })]).then(function (x) {
            return x[1].stand_zeit ? { zeit: x[1].stand_zeit, notiz: '', daten: { team: x[0].team || {}, eintraege: x[0].eintraege || [], nachgetragen: x[0].nachgetragen || [] } } : null;
          }).catch(function () { return null; });
        })
      ]).then(function (x) { SB = x[0] || { bereiche: [], kontakt: {} }; SB.bereiche = SB.bereiche || []; SB.kontakt = SB.kontakt || {}; STAND0 = x[1]; },
        function (e) { basisLaden = null; throw e; });
      return basisLaden;
    }

    // ---------------------------------------------------------------- Ablage (Demo-Speicher)
    function lies(k, std) { var v = D.lies('reception:' + k); return v === undefined ? std : v; }
    function schreib(k, v) { D.schreib('reception:' + k, v); }
    function sammlung(art) { return lies(art, {}); }
    function gueltig(id, art) { return new RegExp('^' + art + '/\\d{4}-\\d{2}-\\d{2}/[\\w.-]+\\.json$').test(id || '') && Object.prototype.hasOwnProperty.call(sammlung(art), id); }
    function alle(art) {
      var s = sammlung(art);
      return Object.keys(s).sort().reverse().map(function (id) { var d = D.kopie(s[id]); d.id = id; return d; });
    }
    function setze(id, d) { var art = id.split('/')[0], s = sammlung(art); var x = D.kopie(d); delete x.id; s[id] = x; schreib(art, s); }
    function loesche(id) { var art = id.split('/')[0], s = sammlung(art); delete s[id]; schreib(art, s); }
    function status() { return lies('status', {}); }

    function beispiele() {   // wie reception.py beispiele(): einmal anlegen, Marke «reception:beispiele»
      if ((lies('beispiele', {}) || {}).stand === 1) return;
      [[[0, 9, 12], 'Is there wifi? Can I work on my laptop?', '', 'guest@example.com'],
       [[0, 7, 40], 'Do you have vegan options?', '', ''],
       [[1, 18, 5], 'Can we bring our dog?', '', '+63 900 000 0000'],
       [[1, 12, 30], 'Do you take credit cards?', '', ''],
       [[2, 16, 45], 'Is there parking for scooters?', '', ''],
       [[3, 10, 15], 'Do you show the football on weekends?', '', 'guest@example.com']].forEach(function (b) {
        var z = zeitVor(b[0][0], b[0][1], b[0][2]), stamm = z.slice(0, 10) + '/' + z.slice(11, 19).replace(/:/g, '-') + '-beispiel.json';
        var fid = 'fragen/' + stamm;
        var f = { zeit: z, frage: b[1], thema: themaVon(b[1]), name: b[2], kontakt: b[3], seite: '/index.html', beispiel: true, anfrage: '' };
        if (b[3]) {
          var aid = 'anfragen/' + stamm;
          setze(aid, { zeit: z, art: 'frage', frage: b[1], name: b[2], kontakt: b[3], seite: '/index.html', status: b[0][0] === 0 ? 'neu' : 'gelesen', antwort: { text: '', fassung: 0 }, frage_id: fid, beispiel: true });
          f.anfrage = aid;
        }
        setze(fid, f);
      });
      schreib('beispiele', { stand: 1, zeit: zeit() });
    }

    // ---------------------------------------------------------------- Wissen: Entwurf, Stand, Verlauf
    function leer() { return { fassung: 0, team: {}, eintraege: [], nachgetragen: [], aenderungen: [] }; }
    function stand() { var s = lies('stand', undefined); return s === undefined ? D.kopie(STAND0) : s; }
    function entwurf() {
      var e = lies('entwurf', null);
      if (!e) { e = leer(); var st = stand(); if (st) { var d = D.kopie(st.daten || {}); for (var k in d) e[k] = d[k]; } }
      var l = leer(); for (var k2 in l) if (e[k2] === undefined || e[k2] === null) e[k2] = l[k2];
      return e;
    }
    function inhalt(e) { return { team: e.team, eintraege: e.eintraege, nachgetragen: e.nachgetragen }; }
    function merke(e, art, titel, bereich) { e.aenderungen = [{ zeit: zeit(), art: art, titel: String(titel).slice(0, 160), bereich: bereich || '' }].concat(e.aenderungen || []).slice(0, 80); }
    function speichere(e, fassung, art, titel, bereich) {
      if (fassung !== null && fassung !== (e.fassung || 0)) raus('CONFLICT · Someone changed the answers in another window. Your text is still here. Copy it, reload and add it again.');
      e.fassung = (e.fassung || 0) + 1;
      merke(e, art, titel, bereich);
      schreib('entwurf', e);
      return e.fassung;
    }
    function zeilen() { var l = []; SB.bereiche.forEach(function (b) { (b.gruppen || []).forEach(function (g) { (g.zeilen || []).forEach(function (z) { l.push({ b: b, z: z }); }); }); }); return l; }
    function flach(daten) {
      daten = daten || {};
      var team = daten.team || {}, aus = [];
      zeilen().forEach(function (x) {
        var z = x.z, t = team[z.fid] || {};
        var a = { id: 'f:' + z.fid, bereich: x.b.bereich, frage: z.was, antwort: t.angabe || z.angabe, woerter: z.woerter || [], bis: t.bis || null, aus: !!t.aus };
        if (z.link) a.link = z.link;
        if (z.braucht) a.braucht = z.braucht;
        aus.push(a);
      });
      (daten.eintraege || []).forEach(function (x) {
        var a = { id: 'e:' + x.wid, bereich: x.bereich || NAME, frage: x.titel || '', antwort: x.text || '', woerter: x.woerter || [], bis: x.bis || null, aus: !!x.aus };
        if (x.bild) a.bild = 'bilder/' + x.bild + '.jpg';
        aus.push(a);
      });
      (daten.nachgetragen || []).forEach(function (x) {
        aus.push({ id: 'n:' + x.nid, bereich: JULIE, frage: x.frage || '', antwort: x.antwort || '', woerter: x.woerter || [], bis: x.bis || null, aus: !!x.aus });
      });
      return aus.filter(function (a) { return !a.aus; }).map(function (a) { delete a.aus; if (!a.bis) delete a.bis; return a; });
    }
    function gleich(a, b) { return JSON.stringify(D.sortiert(a)) === JSON.stringify(D.sortiert(b)); }
    function unterschiede() {
      var alt = {}, neu = {}, l = [];
      flach((stand() || {}).daten || leer()).forEach(function (a) { alt[a.id] = a; });
      var neuListe = flach(entwurf());
      neuListe.forEach(function (a) { neu[a.id] = a; });
      neuListe.forEach(function (a) {
        var v = alt[a.id];
        if (!v) l.push({ id: a.id, art: 'neu', frage: a.frage, nachher: a.antwort, vorher: '' });
        else if (!gleich(a, v)) l.push({ id: a.id, art: 'geaendert', frage: a.frage, nachher: a.antwort + (a.bis ? ' (valid until ' + tag(a.bis) + ')' : ''), vorher: v.antwort + (v.bis ? ' (valid until ' + tag(v.bis) + ')' : '') });
      });
      Object.keys(alt).forEach(function (i) { if (!neu[i]) l.push({ id: i, art: 'weg', frage: alt[i].frage, vorher: alt[i].antwort, nachher: '' }); });
      return l;
    }
    function wissen() {
      var e = entwurf(), h = heute();
      e.eintraege.forEach(function (x) { x.abgelaufen = !!(x.bis && x.bis < h); });
      return { steckbrief: SB.bereiche, kontakt: SB.kontakt, team: e.team, eintraege: e.eintraege, nachgetragen: e.nachgetragen, verlauf: (e.aenderungen || []).slice(0, 20),
        fassung: e.fassung, heute: h, bereiche: SB.bereiche.map(function (b) { return b.bereich; }) };
    }
    function verlaufListe() {
      var v = lies('verlauf', {}), s = stand();
      return { stand: s ? { zeit: s.zeit, notiz: s.notiz || '', zahl: flach(s.daten).length } : null,
        verlauf: Object.keys(v).sort().reverse().slice(0, 30).map(function (vid) { return { vid: vid, zeit: v[vid].zeit, notiz: v[vid].notiz || '', zahl: flach(v[vid].daten || {}).length }; }),
        ursprung: flach(leer()).length };
    }
    function ueberblick() {
      var an = alle('anfragen'), fr = alle('fragen'), erl = status().fragen_erledigt || [], e = entwurf(), s = stand();
      return { anfragen_neu: an.filter(function (a) { return a.status === 'neu'; }).length, anfragen_offen: an.filter(function (a) { return a.status !== 'erledigt'; }).length,
        anfragen_gesamt: an.length, fragen_gesamt: fr.length, ohne_antwort: fr.filter(function (f) { return erl.indexOf(f.id) < 0; }).length,
        letzte_frage: fr.length ? fr[0].zeit : '', nachgetragen_gesamt: e.nachgetragen.length,
        entwurf: unterschiede().length, stand_zeit: s ? s.zeit : '', fassung: e.fassung, antworten: flach(e).length };
    }
    function mit(a, b) { for (var k in b) a[k] = b[k]; return a; }

    // ---------------------------------------------------------------- Fotos
    function bildWeg(bid) { return R + 'api/bild?id=' + bid; }
    function bildDa(bid) { return /^[0-9a-f]{16}$/.test(bid || '') ? D.dateiHolen(bildWeg(bid)) : Promise.resolve(null); }
    function bild(d) {
      var roh = String(d.daten || ''), m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=\s]+)$/.exec(roh);
      if (!m) raus('PHOTO · This file is not a photo. Please choose a JPG, PNG or WebP photo.');
      var b;
      try { var s = atob(m[2].replace(/\s+/g, '')); b = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); }
      catch (e) { raus('PHOTO · This photo could not be read.'); }
      if (b.length > 6 * 1024 * 1024) raus('PHOTO · This photo is too large, even after making it smaller.');
      var sig = function (o, t) { for (var j = 0; j < t.length; j++) if (b[o + j] !== t.charCodeAt(j)) return false; return true; };
      if (!((b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) || (b[0] === 0x89 && sig(1, 'PNG\r\n\x1a\n')) || (sig(0, 'RIFF') && sig(8, 'WEBP')))) raus('PHOTO · This file is not a photo. Please choose a JPG, PNG or WebP photo.');
      var blob = new Blob([b], { type: 'image/' + m[1] });
      return D.hashBytes(blob, 16).then(function (bid) { return D.dateiAblegen(bildWeg(bid), blob, 'image/jpeg').then(function () { return { bild: bid }; }); });
    }

    // ---------------------------------------------------------------- Veröffentlichen und Zurückholen
    var laeuft = false;
    function veroeffentlichen(notiz) {
      if (laeuft) raus('BUSY · Publishing is already running. Please wait a moment.');
      laeuft = true;
      return Promise.resolve().then(function () {
        var e = entwurf();
        if (!unterschiede().length && stand()) raus('NOTHING · Nothing changed, nothing published.');
        var liste = flach(e), z = zeit();
        var daten = { haus: NAME, stand: z, kontakt: SB.kontakt, antworten: liste };
        var fotos = liste.filter(function (a) { return a.bild; });
        return Promise.all(fotos.map(function (a) { return bildDa(a.bild.slice(7, -4)); })).then(function (bl) {
          if (bl.some(function (x) { return !x; })) raus('PHOTO · A photo of an answer is missing. Please add it again.');
          return Promise.all(fotos.map(function (a, i) { return D.dateiAblegen(R + 'chat/' + a.bild, bl[i], 'image/jpeg'); }));
        }).then(function () {
          D.setzeStand(R + 'chat/antworten.json', daten);   // liest der Website-Chat (chat.js) ab jetzt
          var alt = stand();
          if (alt) { var v = lies('verlauf', {}); v[String(alt.zeit).replace(/:/g, '-').slice(0, 19)] = alt; schreib('verlauf', v); }
          schreib('stand', { zeit: z, notiz: text(notiz, 300), daten: D.kopie(inhalt(e)) });
          return { ok: true, zahl: liste.length, zeit: z };
        });
      }).then(function (x) { laeuft = false; return x; }, function (f) { laeuft = false; throw f; });
    }
    function zurueckholen(vid, fassung) {
      var e = entwurf(), daten, titel;
      if (vid === 'ursprung') { daten = leer(); titel = 'Original state'; }
      else if (vid === 'stand') { var s = stand(); if (!s) raus('HISTORY · Nothing has been published yet.'); daten = s.daten; titel = 'Published state'; }
      else {
        if (!/^[\dT-]{19}$/.test(vid || '')) raus('HISTORY · This version does not exist.');
        var v = lies('verlauf', {})[vid];
        if (!v) raus('HISTORY · This version does not exist.');
        daten = v.daten; titel = 'Version of ' + String(v.zeit).slice(0, 16).replace('T', ' ');
      }
      ['team', 'eintraege', 'nachgetragen'].forEach(function (k) { e[k] = D.kopie(daten[k] || leer()[k]); });
      speichere(e, fassung, 'zurueck', titel);
      return { ok: true, fassung: e.fassung };
    }

    // ---------------------------------------------------------------- GET
    function get(was) {
      beispiele();
      if (was === 'ueberblick') return ueberblick();
      if (was === 'anfragen') return mit({ anfragen: alle('anfragen') }, ueberblick());
      if (was === 'fragen') {
        var erl = status().fragen_erledigt || [];
        var fr = alle('fragen').map(function (f) { f.erledigt = erl.indexOf(f.id) >= 0; f.belegt = false; f.gruppe = themaVon(f.frage); return f; });
        return mit({ fragen: fr, nachgetragen: entwurf().nachgetragen }, ueberblick());
      }
      if (was === 'wissen') return wissen();
      if (was === 'entwurf_antworten') return { antworten: flach(entwurf()), kontakt: SB.kontakt };
      if (was === 'unterschiede') return { liste: unterschiede(), stand_zeit: (stand() || {}).zeit || '' };
      if (was === 'verlauf') return verlaufListe();
      raus('REQUEST · Unknown view.');
    }

    // ---------------------------------------------------------------- POST
    function formular(d) {   // die Frage eines Gastes aus dem Chat der Website (chat/chat.js) oder aus «Try the chat»
      if (d.website) return { ok: true };
      var frage = text(d.frage, 1200);
      if (frage.length < 2) raus('FORM · Please write your question.');
      var name = text(d.name, 120), kontakt = text(d.kontakt, 160);
      if (kontakt && !/^(?:[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}|\+?[\d\s/().-]{7,24}|@?[A-Za-z0-9._]{2,40})$/.test(kontakt)) raus('FORM · Please check your phone number, email or Instagram name.');
      var seite = String(d.seite || '').slice(0, 160);
      seite = seite.charAt(0) === '/' ? seite.replace(/[^\w./?#=&%-]/g, '') : '';
      var z = zeit(), fid = 'fragen/' + z.slice(0, 10) + '/' + z.slice(11, 19).replace(/:/g, '-') + '-' + ('00000' + Math.floor(Math.random() * Math.pow(36, 6)).toString(16)).slice(-6) + '.json';
      var f = { zeit: z, frage: frage, thema: themaVon(frage), name: name, kontakt: kontakt, seite: seite, anfrage: '' };
      if (d.probe === true) { f.probe = true; f.beispiel = true; }
      if (name || kontakt) {
        var aid = fid.replace('fragen/', 'anfragen/');
        var a = { zeit: z, art: 'frage', frage: frage, name: name, kontakt: kontakt, seite: seite, status: 'neu', antwort: { text: '', fassung: 0 }, frage_id: fid };
        if (f.probe) { a.probe = true; a.beispiel = true; }
        setze(aid, a);
        f.anfrage = aid;
      }
      setze(fid, f);
      return { ok: true };
    }
    function post(was, d) {
      beispiele();
      var e, x, f, neu, id, st;
      if (was === 'formular') return formular(d);
      if (was === 'anfrage') {
        id = d.id;
        if (!gueltig(id, 'anfragen')) raus('REQUEST · This inquiry no longer exists.');
        var a = sammlung('anfragen')[id];
        a.antwort = a.antwort || { text: '', fassung: 0 };
        if (typeof d.antwort_text === 'string') {
          if (typeof d.fassung === 'number' && Math.floor(d.fassung) === d.fassung && d.fassung !== (a.antwort.fassung || 0)) raus('CONFLICT · This reply was changed in another window. Your text is still here. Copy it, reload and add it again.');
          a.antwort = { text: text(d.antwort_text, 5000), fassung: (a.antwort.fassung || 0) + 1, geaendert: zeit() };
        }
        if (['neu', 'gelesen', 'erledigt'].indexOf(d.status) >= 0) a.status = d.status;
        setze(id, a);
        return mit(ueberblick(), { ok: true, antwort_fassung: a.antwort.fassung || 0 });
      }
      if (was === 'weg') {
        id = String(d.id || '');
        var art = id.split('/')[0];
        if ((art !== 'anfragen' && art !== 'fragen') || !gueltig(id, art)) raus('REQUEST · This entry no longer exists.');
        x = sammlung(art)[id];
        loesche(id);
        var partner = art === 'anfragen' ? x.frage_id : x.anfrage;
        if (partner && gueltig(partner, art === 'anfragen' ? 'fragen' : 'anfragen') && d.beide === true) loesche(partner);
        return mit({ ok: true }, ueberblick());
      }
      if (was === 'frage') {
        id = String(d.id || '');
        if (!gueltig(id, 'fragen')) raus('REQUEST · This question no longer exists.');
        st = status();
        var l = (st.fragen_erledigt || []).filter(function (y) { return y !== id; });
        if (d.erledigt === undefined || d.erledigt) l.push(id);
        st.fragen_erledigt = l.sort();
        schreib('status', st);
        return mit({ ok: true }, ueberblick());
      }
      if (was === 'nachtragen') {
        var frage = text(d.frage, 300), antwort = text(d.antwort, 5000);
        if (frage.length < 2) raus('INPUT · Please write the question.');
        if (antwort.length < 2) raus('INPUT · Please write the answer.');
        e = entwurf();
        x = d.nid ? e.nachgetragen.filter(function (y) { return y.nid === d.nid; })[0] : null;
        neu = !x;
        if (neu) { x = { nid: hex(10), zeit: zeit() }; e.nachgetragen.push(x); }
        mit(x, { frage: frage, antwort: antwort, woerter: woerter(d.woerter), bis: datum(d.bis), geaendert: zeit() });
        if ('aus' in d) x.aus = d.aus === true;
        if (d.quelle && gueltig(d.quelle, 'fragen')) {
          x.quelle = d.quelle;
          st = status();
          var s2 = (st.fragen_erledigt || []).slice(); if (s2.indexOf(d.quelle) < 0) s2.push(d.quelle);
          st.fragen_erledigt = s2.sort();
          schreib('status', st);
        }
        f = speichere(e, fassungVon(d), neu ? 'nachgetragen' : 'geaendert', frage, JULIE);
        return mit({ ok: true, nid: x.nid, fassung: f }, ueberblick());
      }
      if (was === 'nachtragen_weg') {
        e = entwurf();
        x = e.nachgetragen.filter(function (y) { return y.nid === d.nid; })[0];
        if (!x) raus('INPUT · This answer no longer exists.');
        e.nachgetragen.splice(e.nachgetragen.indexOf(x), 1);
        f = speichere(e, fassungVon(d), 'entfernt', x.frage, JULIE);
        return mit({ ok: true, fassung: f }, ueberblick());
      }
      if (was === 'wissen_fakt') {
        var fid = d.fid, z = (zeilen().filter(function (y) { return y.z.fid === fid; })[0] || {}).z, artW;
        if (!z) raus('INPUT · This line no longer exists.');
        e = entwurf();
        if (d.zurueck) { delete e.team[fid]; artW = 'zurueck'; }
        else {
          var t = D.kopie(e.team[fid] || {}), warAus = !!t.aus;
          if (typeof d.angabe === 'string') {
            var ang = text(d.angabe, 5000);
            if (ang.length < 2) raus('INPUT · Please write what the chat should say, or choose «Hide».');
            if (ang === z.angabe) delete t.angabe; else t.angabe = ang;
          }
          if ('bis' in d) t.bis = datum(d.bis);
          if ('aus' in d) t.aus = d.aus === true;
          Object.keys(t).forEach(function (k) { if (t[k] === null || t[k] === undefined || t[k] === false || t[k] === '' || t[k] === 0) delete t[k]; });
          artW = t.aus && !warAus ? 'aus' : warAus && !t.aus ? 'an' : 'geaendert';
          if (Object.keys(t).length) { t.zeit = zeit(); e.team[fid] = t; } else delete e.team[fid];
        }
        f = speichere(e, fassungVon(d), artW, z.was);
        return mit({ ok: true, fassung: f }, ueberblick());
      }
      if (was === 'wissen_eintrag') {
        var titel = text(d.titel, 200), inhaltT = text(d.text, 5000);
        if (titel.length < 2) raus('INPUT · Please write a title, the way a guest would ask.');
        if (inhaltT.length < 2) raus('INPUT · Please write what the chat should know.');
        var bereich = text(d.bereich, 60) || NAME;
        if (SB.bereiche.map(function (b) { return b.bereich; }).indexOf(bereich) < 0) bereich = NAME;
        var bid = d.bild;
        return (bid ? bildDa(bid) : Promise.resolve(true)).then(function (da) {
          if (bid && !da) raus('PHOTO · This photo is missing. Please add it again.');
          var e2 = entwurf();
          var y = d.wid ? e2.eintraege.filter(function (q) { return q.wid === d.wid; })[0] : null, ist = !y;
          if (ist) { y = { wid: hex(10), zeit: zeit() }; e2.eintraege.push(y); }
          mit(y, { bereich: bereich, titel: titel, text: inhaltT, woerter: woerter(d.woerter), bis: datum(d.bis), bild: bid || null, geaendert: zeit() });
          if ('aus' in d) y.aus = d.aus === true;
          var f2 = speichere(e2, fassungVon(d), ist ? 'neu' : 'geaendert', titel, bereich);
          return mit({ ok: true, wid: y.wid, fassung: f2 }, ueberblick());
        });
      }
      if (was === 'wissen_eintrag_weg') {
        e = entwurf();
        x = e.eintraege.filter(function (y) { return y.wid === d.wid; })[0];
        if (!x) raus('INPUT · This entry no longer exists.');
        e.eintraege.splice(e.eintraege.indexOf(x), 1);
        f = speichere(e, fassungVon(d), 'entfernt', x.titel, x.bereich || '');
        return mit({ ok: true, fassung: f }, ueberblick());
      }
      if (was === 'bild') return bild(d);
      if (was === 'veroeffentlichen') return veroeffentlichen(d.notiz || '').then(function (r) { return mit(r, ueberblick()); });
      if (was === 'zurueckholen') return mit(zurueckholen(String(d.vid || ''), fassungVon(d)), ueberblick());
      raus('REQUEST · Unknown action.');
    }

    // ---------------------------------------------------------------- «Download all data» (pruefung.html, api/export): ZIP wie export_zip() des Servers, im Browser gebaut
    var CRC = (function () { var t = [], c; for (var n = 0; n < 256; n++) { c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
    function crc32(a) { var c = 0xffffffff; for (var i = 0; i < a.length; i++) c = CRC[(c ^ a[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
    function zip(dateien) {   // [{name, daten: Uint8Array}] → Blob, ungepackt (ZIP «stored»)
      var teile = [], verz = [], ort = 0, d = new Date();
      var zt = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), dt = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
      function kopf(len) { var b = new DataView(new ArrayBuffer(len)); return b; }
      dateien.forEach(function (f) {
        var name = new TextEncoder().encode(f.name), c = crc32(f.daten), n = f.daten.length;
        var l = kopf(30); l.setUint32(0, 0x04034b50, true); l.setUint16(4, 20, true); l.setUint16(6, 0x0800, true); l.setUint16(8, 0, true); l.setUint16(10, zt, true); l.setUint16(12, dt, true);
        l.setUint32(14, c, true); l.setUint32(18, n, true); l.setUint32(22, n, true); l.setUint16(26, name.length, true); l.setUint16(28, 0, true);
        teile.push(l.buffer, name, f.daten);
        var z = kopf(46); z.setUint32(0, 0x02014b50, true); z.setUint16(4, 20, true); z.setUint16(6, 20, true); z.setUint16(8, 0x0800, true); z.setUint16(10, 0, true); z.setUint16(12, zt, true); z.setUint16(14, dt, true);
        z.setUint32(16, c, true); z.setUint32(20, n, true); z.setUint32(24, n, true); z.setUint16(28, name.length, true); z.setUint32(42, ort, true);
        verz.push(z.buffer, name);
        ort += 30 + name.length + n;
      });
      var groesse = verz.reduce(function (s, x) { return s + (x.byteLength || x.length); }, 0);
      var e = kopf(22); e.setUint32(0, 0x06054b50, true); e.setUint16(8, dateien.length, true); e.setUint16(10, dateien.length, true); e.setUint32(12, groesse, true); e.setUint32(16, ort, true);
      return new Blob(teile.concat(verz, [e.buffer]), { type: 'application/zip' });
    }
    function exportZip() {
      return basis().then(function () {
        beispiele();
        var T = function (x) { return new TextEncoder().encode(typeof x === 'string' ? x : JSON.stringify(x, null, 1)); }, l = [], bilder = {};
        var dazu = function (name, x) { l.push({ name: 'inquiries-and-chat/' + name, daten: T(x) }); };
        var fotos = function (daten) { ((daten || {}).eintraege || []).forEach(function (x) { if (x.bild) bilder[x.bild] = 1; }); };
        ['anfragen', 'fragen'].forEach(function (art) { var s = sammlung(art); Object.keys(s).sort().forEach(function (id) { dazu(id, s[id]); }); });
        dazu('beispiele.json', lies('beispiele', {}));
        if (lies('status', null)) dazu('status.json', status());
        var e = lies('entwurf', null); if (e) { dazu('wissen/entwurf.json', e); fotos(e); }
        var s = stand(); if (s) { dazu('wissen/stand.json', s); fotos(s.daten); }
        var v = lies('verlauf', {}); Object.keys(v).sort().forEach(function (vid) { dazu('wissen/verlauf/' + vid + '.json', v[vid]); fotos(v[vid].daten); });
        return Promise.all(Object.keys(bilder).sort().map(function (bid) {
          return bildDa(bid).then(function (b) { return b ? b.arrayBuffer().then(function (a) { l.push({ name: 'inquiries-and-chat/wissen/bilder/' + bid + '.jpg', daten: new Uint8Array(a) }); }) : null; });
        })).then(function () {
          var d = new Date(), M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
          dazu('README.txt', 'Inquiries & chat · ' + NAME + ': all data, ' + z2(d.getDate()) + ' ' + M[d.getMonth()] + ' ' + d.getFullYear() + ' ' + z2(d.getHours()) + ':' + z2(d.getMinutes()) +
            '.\nanfragen/: inquiries with your replies · fragen/: questions guests sent from the chat (12 months) · wissen/: answers (draft, published state, earlier versions, photos).\n');
          return zip(l);
        });
      });
    }
    function exportName() { return 'Inquiries-and-chat-' + NAME.replace(/&/g, 'and').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + D.heute() + '.zip'; }
    // Der Link ist ein <a href="api/export" download>: kein fetch, also hier abfangen und die Datei im Browser übergeben
    document.addEventListener('click', function (ev) {
      var a = ev.target && ev.target.closest && ev.target.closest('a[href]');
      if (!a || ev.defaultPrevented) return;
      var u; try { u = new URL(a.href, location.href); } catch (x) { return; }
      if (u.origin !== location.origin || D.relativ(u) !== R + 'api/export') return;
      ev.preventDefault();
      exportZip().then(function (blob) {
        var link = document.createElement('a'), url = URL.createObjectURL(blob);
        link.href = url; link.download = exportName(); link.setAttribute('data-haus-demo', ''); document.body.appendChild(link); link.click();
        setTimeout(function () { URL.revokeObjectURL(url); link.remove(); }, 4000);
      }, function (x) { console.warn('[Demo] export', x); });
    }, true);

    // Fehler in der Form des Servers: {fehler: 'STICHWORT · Text'}, 409 bei CONFLICT, sonst 422
    function antwortAus(fn) {
      return basis().then(fn).catch(function (e) {
        if (!(e instanceof Fehler)) throw e;
        var st = (/^([A-ZÄÖÜ-]+) · /.exec(e.m) || [])[1] || '';
        return D.fehler(e.m.indexOf('CONFLICT') === 0 ? 409 : 422, st, e.m);
      });
    }

    D.route('GET', /^\/_werkzeuge\/reception\/api\/export$/, function () {
      return exportZip().then(function (blob) { return new Response(blob, { status: 200, headers: { 'Content-Type': 'application/zip', 'Content-Disposition': 'attachment; filename="' + exportName() + '"' } }); });
    });
    D.route('GET', /^\/_werkzeuge\/reception\/api\/bild$/, function (a) {
      return bildDa(a.suche.get('id') || '').then(function (b) { return b ? D.antwort(b, 200, 'image/jpeg') : D.antwort('Not found', 404); });
    });
    D.route('GET', /^\/_werkzeuge\/reception\/api\/(ueberblick|anfragen|fragen|wissen|entwurf_antworten|unterschiede|verlauf)$/, function (a) {
      return antwortAus(function () { return get(a.treffer[1]); });
    });
    // Fragen an das Haus: Weg des Werkzeugs, Standard-ZIEL des Website-Chats (/reception/api/formular) und die Online-Wege (api/frage, api/anfrage)
    D.route('POST', /^\/(_werkzeuge\/reception\/api\/formular|reception\/api\/formular|api\/frage|api\/anfrage)$/, function (a) {
      return antwortAus(function () {
        var d = !a.rumpf ? {} : a.json && typeof a.json === 'object' && !Array.isArray(a.json) ? a.json : raus('INPUT · The request is not valid JSON.');
        d.probe = d.probe === true || /(^|[?&])probe=1(&|$)/.test(location.search.slice(1));
        return formular(d);
      });
    });
    D.route('POST', /^\/_werkzeuge\/reception\/api\/([a-z_]+)$/, function (a) {
      return antwortAus(function () {
        var d = !a.rumpf ? {} : a.json && typeof a.json === 'object' && !Array.isArray(a.json) ? a.json : raus(a.json === null ? 'INPUT · The request is not valid JSON.' : 'INPUT · Not an object.');
        return post(a.treffer[1], d);
      });
    });
  })();


  /* ---- wege/registre.js ---- */
  /* Visitors (registre): Ohne Server gibt es keine gezählten Besuche. Die Demo antwortet wie der Online-Teil, solange die Zählung nicht
     angeschlossen ist (503 EINRICHTUNG): Visitors öffnet mit seinen Testdaten (beispiel/<tage>.json) und beschriftet sie als Testdaten
     (Robert 28.11.2026, Abnahme Visitors, Frage 3). Die Tabelle speichert Visitors bei Testdaten selbst im Browser. */
  D.route('GET', /^\/api\/registre$/, function () {
    return D.fehler(503, 'einrichtung', 'EINRICHTUNG · No visits are counted in the demo.');
  });
  D.route('POST', /^\/api\/registre$/, function () { return D.antwort(null, 204); });


  /* ---- wege/sticker.js ---- */
  /* Sticker editor (sticker): Wege von sticker/server.py und sticker/speicher.py im Browser.
     Speicher wie speicher.py: live, entwurf, verlauf (frühere veröffentlichte Fassungen), protokoll; Kennung D.kennung(…, 16) statt sha256[:16].
     Ausgangsstand ist der statisch ausgelieferte /api/stand/<kurz>/sticker (ohne live baut der Browser den Grundstand und schickt ihn).
     Veröffentlichen legt die im Browser gebauten PDFs unter /drucksachen/sticker/editor/ ab (Cache, Service Worker für die Links «Download PDF»),
     index.json als Stand. Hochgeladene Fotos liegen unter /_werkzeuge/api/foto/<b>. Meldungen im Wortlaut des Servers. */
  (function () {
    var K = D.kurz, WZ = 'sticker';
    var ERLAUBT = /^drucksachen\/sticker\/editor\/[a-z0-9][a-z0-9-]{0,80}\.(pdf|json)$/;
    var LISTE = 'drucksachen/sticker/editor/index.json';
    var MB = 1024 * 1024, laeuft = false;
    function weg(was) { return new RegExp('^/api/' + was + '/' + K + '/' + WZ + '$'); }
    function warf(status, stichwort, text) { return D.fehler(status, stichwort, text); }

    /* ---------- Speicher (Schlüssel «sticker:…») ---------- */
    function ladeZustand() {
      if (D.lies('sticker:da')) return Promise.resolve({ live: D.lies('sticker:live') || null, entwurf: D.lies('sticker:entwurf') || null });
      return D.stand('/api/stand/' + K + '/' + WZ, { live: null, entwurf: null }).then(function (s) {
        return { live: s && s.live || null, entwurf: s && s.entwurf || null };
      }, function () { return { live: null, entwurf: null }; });
    }
    function zustandSchreiben(z) {
      D.schreib('sticker:live', z.live == null ? null : z.live);
      D.schreib('sticker:entwurf', z.entwurf == null ? null : z.entwurf);
      D.schreib('sticker:da', true);
    }
    function standAus(z) {
      var kl = z.live != null ? D.kennung(z.live, 16) : null, ke = z.entwurf != null ? D.kennung(z.entwurf, 16) : null;
      return { live: z.live == null ? null : z.live, entwurf: z.entwurf == null ? null : z.entwurf, kennung_live: kl, kennung_entwurf: ke,
        offen: z.entwurf != null && (z.live == null || ke !== kl) };
    }
    function ausgeliefert(rel) { return D.lies('sticker:da') ? Promise.resolve(null) : D.stand(rel, []).catch(function () { return []; }); }
    function protokollLesen() {
      var p = D.lies('sticker:protokoll');
      if (p !== undefined) return Promise.resolve(p);
      return ausgeliefert('/api/protokoll/' + K + '/' + WZ).then(function (l) { return (l || []).slice().reverse(); });
    }
    function verlaufLesen() {
      var v = D.lies('sticker:verlauf');
      if (v !== undefined) return Promise.resolve(v);
      return ausgeliefert('/api/verlauf/' + K + '/' + WZ).then(function (l) { return l || []; });
    }
    function vermerk(liste, was, wer, mehr) {
      var z = { zeit: D.jetzt(), was: was, wer: wer || '' };
      for (var k in mehr || {}) z[k] = mehr[k];
      liste.push(z);
      if (liste.length > 400) liste.splice(0, liste.length - 400);
      return liste;
    }
    /* Ein Schritt wie in speicher.py: Zustand lesen, ändern, alles zusammen ablegen */
    function schritt(fn) {
      return Promise.all([ladeZustand(), protokollLesen(), verlaufLesen()]).then(function (r) {
        var z = r[0], pr = r[1], vl = r[2];
        return Promise.resolve(fn(z, pr, vl)).then(function (x) {
          if (x instanceof Response) return x;
          zustandSchreiben(z); D.schreib('sticker:protokoll', pr); D.schreib('sticker:verlauf', vl);
          return x;
        });
      });
    }
    /* Daten früherer Fassungen liegen im Cache (sie sind so gross wie ein ganzer Stand, localStorage hat nur rund 5 MB) */
    function fassungWeg(f) { return '/_haus/demo/sticker/verlauf/' + f + '.json'; }

    /* ---------- Rumpf und Bereinigung (server.py _koerper, sauber) ---------- */
    function koerper(a, grenzeBytes) {
      var n = a.rumpf ? new Blob([a.rumpf]).size : 0;
      if (n > grenzeBytes) throw warf(413, 'groesse', 'SIZE · The request is too large.');
      if (!n) return {};
      if (a.json == null) throw warf(400, 'anfrage-unlesbar', 'INPUT · The request is not valid JSON.');
      if (typeof a.json !== 'object' || Array.isArray(a.json)) throw warf(400, 'anfrage-unlesbar', 'INPUT · The request is not an object.');
      return a.json;
    }
    var STEUER = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F]/g;
    function kuerzen(s, n) { var z = Array.from(s); return z.length > n ? z.slice(0, n).join('') : s; }
    function sauber(o, t) {
      t = t || 0;
      if (t > 40) throw warf(400, 'eingabe', 'INPUT · The data is nested too deeply.');
      if (typeof o === 'string') return kuerzen(o.normalize('NFC').replace(STEUER, ''), 20000);
      if (Array.isArray(o)) {
        if (o.length > 5000) throw warf(400, 'eingabe', 'INPUT · Too many entries in one list.');
        return o.map(function (x) { return sauber(x, t + 1); });
      }
      if (o && typeof o === 'object') {
        var r = {};
        Object.keys(o).forEach(function (k) { r[kuerzen(sauber(String(k), t + 1), 200)] = sauber(o[k], t + 1); });
        return r;
      }
      return o;
    }
    var KONFLIKT = 'CONFLICT · This was changed in the meantime. Nothing is overwritten.';

    /* ---------- Lesen ---------- */
    D.route('GET', weg('stand'), function () { return ladeZustand().then(standAus); });
    D.route('GET', weg('verlauf'), function () {
      return verlaufLesen().then(function (l) {
        return l.slice().sort(function (a, b) { return a.fassung < b.fassung ? 1 : a.fassung > b.fassung ? -1 : 0; })
          .map(function (f) { return { fassung: f.fassung, abgeloest: f.abgeloest, wer: f.wer, notiz: f.notiz }; });
      });
    });
    D.route('GET', weg('protokoll'), function () { return protokollLesen().then(function (l) { return l.slice(-80).reverse(); }); });
    function fassungLesen(f) {
      var nicht = warf(404, 'unbekannt', 'VERSION · This earlier version is not there.');
      if (!/^[0-9]{8}-[0-9]{6}-[0-9a-f]{16}$/.test(f || '')) return Promise.reject(nicht);
      return verlaufLesen().then(function (l) {
        var m = l.filter(function (x) { return x.fassung === f; })[0];
        if (!m) return Promise.reject(nicht);
        return D.dateiHolen(fassungWeg(f)).then(function (b) { return b ? b.text().then(JSON.parse) : null; }).then(function (d) {
          if (d) return d;
          return D.stand('/api/fassung/' + K + '/' + WZ + '/' + f).catch(function () { return Promise.reject(nicht); });
        });
      });
    }
    D.route('GET', new RegExp('^/api/fassung/' + K + '/' + WZ + '/([^/]+)$'), function (a) { return fassungLesen(a.treffer[1]); });

    /* ---------- Grundstand, Entwurf, Verwerfen, Zurückholen (speicher.py) ---------- */
    D.route('POST', weg('grundstand'), function (a) {
      var k = sauber(koerper(a, 3 * MB));
      if (!('daten' in k)) return warf(400, 'anfrage-unvollstaendig', 'INPUT · «daten» is missing.');
      return schritt(function (z, pr) {
        if (z.live != null || z.entwurf != null) return warf(409, 'konflikt', 'CONFLICT · There is already a published version. Nothing is overwritten.');
        z.live = k.daten;
        vermerk(pr, 'grundstand', k.wer, { kennung: D.kennung(k.daten, 16) });
        return standAus(z);
      });
    });
    D.route('PUT', weg('entwurf'), function (a) {
      var k = sauber(koerper(a, 3 * MB));
      if (!('daten' in k)) return warf(400, 'anfrage-unvollstaendig', 'INPUT · «daten» is missing.');
      var im = String(a.kopf.get('If-Match') || '').replace(/^"+|"+$/g, '');
      var erwartet = 'erwartet' in k ? k.erwartet : (im || null);
      return schritt(function (z, pr) {
        var s = standAus(z), jetzt = s.kennung_entwurf || s.kennung_live;
        if (jetzt != null && erwartet !== jetzt) return warf(409, 'konflikt', KONFLIKT);
        z.entwurf = k.daten;
        vermerk(pr, 'entwurf', k.wer, { kennung: D.kennung(k.daten, 16) });
        return standAus(z);
      });
    });
    D.route('DELETE', weg('entwurf'), function (a) {
      var k = sauber(koerper(a, 3 * MB));
      return schritt(function (z, pr) { z.entwurf = null; vermerk(pr, 'verworfen', k.wer); return standAus(z); });
    });
    D.route('POST', weg('zurueckholen'), function (a) {
      var k = sauber(koerper(a, 3 * MB)), f = String(k.fassung || '');
      return fassungLesen(f).then(function (fa) {
        return schritt(function (z, pr) { z.entwurf = fa.daten; vermerk(pr, 'zurueckgeholt', k.wer, { fassung: f }); return standAus(z); });
      });
    });

    /* ---------- Veröffentlichen (server.py veroeffentlichen + speicher.veroeffentlichen) ---------- */
    function bytesAus(d) {
      if (d.kodierung === 'base64') {
        var roh;
        try { roh = atob(String(d.inhalt || '').replace(/[^A-Za-z0-9+/=]/g, '')); } catch (e) { throw warf(422, 'datei', 'FILE · A file cannot be read.'); }
        var u = new Uint8Array(roh.length);
        for (var i = 0; i < roh.length; i++) u[i] = roh.charCodeAt(i);
        return u;
      }
      return new TextEncoder().encode(String(d.inhalt || ''));
    }
    function gleicheBytes(a, b) { if (!a || !b || a.length !== b.length) return false; for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; }
    function zeitstempel() { return D.jetzt().replace(/-/g, '').replace('T', '-').replace(/:/g, ''); }
    D.route('POST', weg('veroeffentlichen'), function (a) {
      if (laeuft) return warf(409, 'laeuft', 'BUSY · Publishing is already running. Wait a moment.');
      laeuft = true;
      return Promise.resolve().then(function () {
        var k = koerper(a, 40 * MB), roheDateien = k.dateien;
        delete k.dateien;
        k = sauber(k);
        if (Array.isArray(roheDateien) && roheDateien.length > 5000) throw warf(400, 'eingabe', 'INPUT · Too many entries in one list.');
        var dateien = (Array.isArray(roheDateien) ? roheDateien : []).filter(function (d) { return d && typeof d === 'object'; }).map(function (d) {
          return { pfad: kuerzen(sauber(String(d.pfad || '')), 200), kodierung: d.kodierung === 'base64' ? 'base64' : 'text', inhalt: String(d.inhalt || '') };
        });
        return ladeZustand().then(function (z0) {
          var s = standAus(z0);
          if (!s.offen) throw warf(409, 'nichts-offen', 'Nothing changed, nothing published.');
          if (k.erwartet != null && k.erwartet !== (s.kennung_entwurf || s.kennung_live)) throw warf(409, 'konflikt', KONFLIKT);
          var neu = {}, reihe = [];
          dateien.forEach(function (d) {
            var pfad = d.pfad.replace(/^\/+/, '');
            if (!ERLAUBT.test(pfad)) throw warf(422, 'datei', 'FILE · This path is not allowed: ' + pfad.slice(0, 80));
            var b = bytesAus(d);
            if (b.length > 25 * MB) throw warf(422, 'datei', 'FILE · A file is larger than 25 MB.');
            if (/\.pdf$/.test(pfad) && String.fromCharCode.apply(null, b.subarray(0, 5)) !== '%PDF-') throw warf(422, 'datei', 'FILE · A print file is not a PDF.');
            if (!(pfad in neu)) reihe.push(pfad);
            neu[pfad] = b;
          });
          var vorhanden = (D.lies('sticker:dateien') || []).slice(), liste = null, behalten = null;
          if (LISTE in neu) {
            try { liste = JSON.parse(new TextDecoder().decode(neu[LISTE])); } catch (e) { throw warf(422, 'datei', 'FILE · The list of print files cannot be read.'); }
            behalten = [LISTE].concat(((liste && liste.sticker) || []).map(function (x) { return 'drucksachen/sticker/editor/' + String(x.pdf || ''); }));
            var fehlt = behalten.filter(function (p) { return p !== LISTE && !(p in neu) && vorhanden.indexOf(p) < 0; });
            if (fehlt.length) throw warf(422, 'datei', 'FILE · Print files are missing: ' + fehlt.sort().join(', ').slice(0, 200));
          }
          var geschrieben = [], gleich = 0, altIndex = D.lies('sticker:index-text');
          // nur Geändertes schreiben (Byte für Byte), dann nicht mehr Genanntes entfernen
          return reihe.reduce(function (p, pfad) {
            return p.then(function () {
              if (pfad === LISTE) {
                var t = new TextDecoder().decode(neu[pfad]);
                if (altIndex === t) { gleich++; return; }
                geschrieben.push(pfad); return;
              }
              return D.dateiHolen('/' + pfad).then(function (alt) { return alt ? alt.arrayBuffer() : null; }).then(function (buf) {
                if (buf && gleicheBytes(new Uint8Array(buf), neu[pfad])) { gleich++; return; }
                geschrieben.push(pfad);
              });
            });
          }, Promise.resolve()).then(function () {
            var raus = behalten ? vorhanden.filter(function (p) { return behalten.indexOf(p) < 0; }) : [];
            return schritt(function (z, pr, vl) {
              var st = standAus(z);
              if (st.entwurf == null || !st.offen) return warf(409, 'nichts-offen', 'Nothing changed, nothing published.');
              var ts = zeitstempel(), notiz = kuerzen(String(k.notiz || ''), 300), ablage = Promise.resolve();
              if (st.live != null) {
                var fassung = ts + '-' + st.kennung_live, eintrag = { fassung: fassung, abgeloest: D.jetzt(), wer: k.wer || '', notiz: notiz };
                for (var i = vl.length - 1; i >= 0; i--) if (vl[i].fassung === fassung) vl.splice(i, 1);
                vl.push(eintrag);
                ablage = D.dateiAblegen(fassungWeg(fassung), new Blob([JSON.stringify(Object.assign({}, eintrag, { daten: st.live }))], { type: 'application/json' }), 'application/json');
              }
              // Dateien der Website (Cache; Service Worker liefert sie an die Links)
              var schreiben = geschrieben.map(function (pfad) {
                if (pfad === LISTE) { D.schreib('sticker:index', liste); D.schreib('sticker:index-text', new TextDecoder().decode(neu[pfad])); return null; }
                return D.dateiAblegen('/' + pfad, new Blob([neu[pfad]], { type: 'application/pdf' }), 'application/pdf');
              });
              raus.forEach(function (pfad) { schreiben.push(D.dateiWeg('/' + pfad)); geschrieben.push(pfad); });
              var jetzt = vorhanden.filter(function (p) { return raus.indexOf(p) < 0; });
              Object.keys(neu).forEach(function (p) { if (p !== LISTE && jetzt.indexOf(p) < 0) jetzt.push(p); });
              D.schreib('sticker:dateien', jetzt);
              z.live = z.entwurf; z.entwurf = null;
              vermerk(pr, 'veroeffentlicht', k.wer, { kennung: st.kennung_entwurf, notiz: notiz });
              return Promise.all(schreiben.concat([ablage])).then(function () {
                var antwort = standAus(z);
                antwort.website = { geschrieben: geschrieben, gleich: gleich, fassung: ts, adresse: '/drucksachen/sticker/editor/' };
                return antwort;
              });
            });
          });
        });
      }).then(function (x) { laeuft = false; return x; }, function (e) { laeuft = false; throw e; });
    });

    /* Veröffentlichte Druckdateien: index.json (Stand) und PDFs (Cache). Auch HEAD (Prüfseite) */
    D.route('GET', /^\/drucksachen\/sticker\/editor\/([^/]+)$/, function (a) {
      var nicht = D.antwort({ fehler: 'Not found', stichwort: 'nicht-gefunden' }, 404);
      if (a.treffer[1] === 'index.json') { var i = D.lies('sticker:index'); return i ? i : nicht; }
      return D.dateiHolen(a.pfad).then(function (b) { return b ? D.antwort(b, 200, 'application/pdf') : nicht; });
    });

    /* Links «Download PDF» (<a href download>): der Download-Manager des Browsers holt die Adresse selbst beim Server, am Service Worker vorbei
       (Prüfung 29.11.2026: Chromium fragt /drucksachen/sticker/editor/<id>.pdf beim statischen Server an, 404, Download abgebrochen).
       Darum gibt die Demo abgelegte Druckdateien beim Klick als blob:-Adresse weiter, mit dem Dateinamen aus download="…". */
    document.addEventListener('click', function (e) {
      var a = e.target && e.target.closest && e.target.closest('a[href][download]');
      if (!a || a.hasAttribute('data-haus-demo-dl') || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var u; try { u = new URL(a.getAttribute('href'), location.href); } catch (x) { return; }
      if (u.origin !== location.origin) return;
      var rel = D.relativ(u);
      if (!/^\/drucksachen\/sticker\/editor\/[^/]+\.pdf$/.test(rel)) return;
      e.preventDefault();
      D.dateiHolen(rel).then(function (b) {
        var t = document.createElement('a'), url = b ? URL.createObjectURL(b) : a.href;
        t.href = url; t.download = a.getAttribute('download') || rel.split('/').pop(); t.setAttribute('data-haus-demo-dl', ''); t.hidden = true;
        document.body.appendChild(t); t.click(); t.remove();
        if (b) setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
      });
    }, true);

    /* ---------- Foto hochladen (server.py hochladen) ---------- */
    function artAus(u) {
      if (u[0] === 0xFF && u[1] === 0xD8) return 'jpg';
      if (u[0] === 0x89 && u[1] === 0x50 && u[2] === 0x4E && u[3] === 0x47) return 'png';
      if (String.fromCharCode.apply(null, u.subarray(0, 4)) === 'RIFF' && String.fromCharCode.apply(null, u.subarray(8, 12)) === 'WEBP') return 'webp';
      return null;
    }
    function sha256(blob) {
      return blob.arrayBuffer().then(function (buf) {
        if (!(window.crypto && crypto.subtle)) throw new Error('kein crypto');
        return crypto.subtle.digest('SHA-256', buf);
      }).then(function (d) { return Array.prototype.map.call(new Uint8Array(d), function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); },
        function () { return D.hashBytes(blob, 40); });
    }
    var TYP = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
    D.route('POST', new RegExp('^/api/x/sticker/hochladen/' + K + '$'), function (a) {
      var k = koerper(a, Math.floor(25 * MB * 1.4) + 4096);
      var roh = String(k.daten || ''), m = /^data:(image\/(?:jpeg|png|webp));base64,([\s\S]+)$/.exec(roh);
      if (!m) return warf(422, 'bild-art', 'PHOTO · That is not a photo (JPG, PNG or WebP).');
      var u;
      try { var s = atob(m[2].replace(/[^A-Za-z0-9+/=]/g, '')); u = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); }
      catch (e) { return warf(400, 'bild-kaputt', 'PHOTO · This photo cannot be read.'); }
      if (u.length > 25 * MB) return warf(413, 'bild-gross', 'PHOTO · The photo is larger than 25 MB.');
      var art = artAus(u);
      var blob = new Blob([u], { type: art ? TYP[art] : m[1] });
      return createImageBitmap(blob).then(function (bild) { var g = [bild.width, bild.height]; try { bild.close(); } catch (e) {} return g; }, function () { return null; }).then(function (g) {
        if (!g) return warf(400, 'bild-kaputt', 'PHOTO · This photo cannot be read.');
        if (!art) return warf(422, 'bild-art', 'PHOTO · That is not a photo (JPG, PNG or WebP).');
        var w = g[0], h = g[1];
        if (Math.max(w, h) < 900) return warf(422, 'bild-klein', 'PHOTO · The photo is only ' + Math.max(w, h) + ' pixels wide. It needs at least 900.');
        return sha256(blob).then(function (hex) {
          var b = 'u-' + hex.slice(0, 12);
          return D.dateiHolen('/_werkzeuge/api/foto/' + b).then(function (schon) {
            return schon ? true : D.dateiAblegen('/_werkzeuge/api/foto/' + b, blob, TYP[art]);
          }).then(function () {
            var alt = kuerzen(sauber(String(k.alt || k.name || '')), 200);
            // Adresse mit dem Präfix des Hauses, damit <img src>, SVG <image href> und die PDF-Bilder sie finden
            return { b: b, w: w, h: h, alt: alt, art: art, groesse: u.length, adresse: D.absolut('/_werkzeuge/api/foto/' + b) };
          });
        });
      });
    });
    D.route('GET', /^\/_werkzeuge\/api\/foto\/(u-[0-9a-f]{12})$/, function (a) {
      return D.dateiHolen(a.pfad).then(function (b) { return b ? D.antwort(b) : D.antwort({ fehler: 'Not found', stichwort: 'nicht-gefunden' }, 404); });
    });

    /* ---------- Seitenleiste «Published <Datum>», Prüfseite ---------- */
    D.route('GET', /^\/_werkzeuge\/sticker\/api\/website$/, function () {
      return window.fetch(D.absolut('/_werkzeuge/bureau/api/ueberblick'), { cache: 'no-store' }).then(function (r) {
        if (!r.ok) throw new Error(r.status);
        return r.json();
      }).then(function (o) {
        var z = o.zuletzt || {};
        if (typeof z !== 'object') throw new Error('form');
        return { zuletzt: z.zeit || '', aenderungen: o.aenderungen || 0 };
      }).catch(function () { return { zuletzt: '', aenderungen: 0 }; });
    });
    D.route('GET', /^\/_werkzeuge\/sticker\/api\/fehler$/, function () { return { fehler: [] }; });
    D.route('GET', /^\/_werkzeuge\/api\/zustand$/, function () {
      return { ok: true, ort: 'demo', ziel: 'demo', speicher: 'browser', besucher: false, grenzen: { lesen: 900, schreiben: 60, veroeffentlichen: 8 } };
    });
  })();


})();
