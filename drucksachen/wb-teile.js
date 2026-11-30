/* Kapitel der Werkbank in «All pieces» (30.11.2026): Hereinkommen und die Website in Handy und Laptop, aus werkbank/werkbank.js übernommen.
   «The tools» bringt sein Skript im Block selbst mit. */
(function () {
  var $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var ziele = $$('.wbt [data-a]');
  if (ruhig || !('IntersectionObserver' in window)) ziele.forEach(function (z) { z.classList.add('da'); });
  else {
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (!e.isIntersecting) return; io.unobserve(e.target); e.target.classList.add('da'); }); }, { rootMargin: '0px 0px -8% 0px' });
    ziele.forEach(function (z) { io.observe(z); });
  }
  addEventListener('pageshow', function (ev) { if (ev.persisted) ziele.forEach(function (z) { z.classList.add('da'); }); });
  var ws = document.querySelector('.wbt .ws');
  if (!ws || !ws.querySelector('.ws__fs') || !ws.querySelector('.ws__hdy .hdy__s')) return;
  var R = ws.querySelector('.ws__fs'), H = ws.querySelector('.ws__hdy .hdy__s');
  var reiter = $$('.ws-r', ws), still = null;
  function hole(j) { $$('.ws-bl[data-j="' + j + '"] img', ws).forEach(function (i) { i.loading = 'eager'; if (i.decode) i.decode().catch(function () {}); }); }
  function zeig(j) {
    still = null; hole(j);
    reiter.forEach(function (b) { var an = +b.dataset.j === j; b.classList.toggle('an', an); b.setAttribute('aria-pressed', an); });
    $$('.ws-satz', ws).forEach(function (el) { el.classList.toggle('an', +el.dataset.j === j); });
    $$('.ws-bl', ws).forEach(function (b) { b.classList.toggle('an', +b.dataset.j === j); });
    still = { el: H, bis: performance.now() + 300 }; R.scrollTop = 0; H.scrollTop = 0;
  }
  reiter.forEach(function (b) { b.addEventListener('click', function () { zeig(+b.dataset.j); }); b.addEventListener('pointerenter', function () { hole(+b.dataset.j); }); });
  function stellen() { try { return JSON.parse(R.querySelector('.ws-bl.an').dataset.st); } catch (e) { return {}; } }
  function breite(box) { var i = box.querySelector('.ws-bl.an img'); return i ? +i.getAttribute('width') : 0; }
  function um(y, von, nach, hv, hn) { var a = von.concat([hv]), b = nach.concat([hn]), i = 0; while (i < a.length - 2 && y >= a[i + 1]) i++;
    var f = (y - a[i]) / Math.max(1, a[i + 1] - a[i]); return b[i] + Math.max(0, Math.min(1, f)) * (b[i + 1] - b[i]); }
  function lauf(quelle, ziel, art) {
    if (still && still.el === quelle && performance.now() < still.bis) return;
    if (!R.offsetParent) return;
    var st = stellen(); if (!st.rh) return;
    var bq = breite(quelle), bz = breite(ziel); if (!bq || !bz) return;
    var y = quelle.scrollTop * bq / quelle.clientWidth;
    var t = art === 'r' ? um(y, st.r, st.h, st.rh, st.hh) : um(y, st.h, st.r, st.hh, st.rh);
    still = { el: ziel, bis: performance.now() + 160 }; ziel.scrollTop = t * ziel.clientWidth / bz;
  }
  [[R, H, 'r'], [H, R, 'h']].forEach(function (x) { var uhr = 0;
    x[0].addEventListener('scroll', function () { if (uhr) return; uhr = requestAnimationFrame(function () { uhr = 0; lauf(x[0], x[1], x[2]); }); }, { passive: true }); });
  if ('IntersectionObserver' in window) { var wio = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { wio.disconnect(); hole(0); } }, { rootMargin: '900px 0px' }); wio.observe(ws); }
  else hole(0);
})();
