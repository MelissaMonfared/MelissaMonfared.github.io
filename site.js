/* Upgrades: light and dark theme, reading progress, read more, pointer light */
(function () {
  'use strict';
  var doc = document, win = window, root = doc.documentElement, KEY = 'mm-theme';
  var REDUCED = !!(win.matchMedia && win.matchMedia('(prefers-reduced-motion: reduce)').matches);
  function stored() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function current() { return root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'; }

  // The drawings use dark ink for lines and labels; on a dark page that ink turns light
  var MAP = { '75,92,114': [176, 191, 210], '30,78,121': [143, 191, 234], '188,201,212': [80, 99, 125], '43,58,79': [210, 220, 232], '22,35,58': [230, 237, 246] };
  var RX = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+)\s*)?\)$/;
  function remap(v) {
    if (typeof v !== 'string' || root.getAttribute('data-theme') !== 'dark') return v;
    var s = v.trim(), r, g, b, a = null, m;
    if (s.charAt(0) === '#' && s.length === 7) { r = parseInt(s.slice(1, 3), 16); g = parseInt(s.slice(3, 5), 16); b = parseInt(s.slice(5, 7), 16); }
    else if ((m = s.match(RX))) { r = +m[1]; g = +m[2]; b = +m[3]; if (m[4] != null) a = m[4]; }
    else return v;
    var t = MAP[r + ',' + g + ',' + b];
    if (!t) return v;
    return a == null ? 'rgb(' + t.join(',') + ')' : 'rgba(' + t.join(',') + ',' + a + ')';
  }
  var C2D = win.CanvasRenderingContext2D;
  if (C2D) {
    ['fillStyle', 'strokeStyle', 'shadowColor'].forEach(function (p) {
      var d = Object.getOwnPropertyDescriptor(C2D.prototype, p);
      if (!d || !d.set) return;
      Object.defineProperty(C2D.prototype, p, { configurable: true, enumerable: d.enumerable, get: d.get,
        set: function (v) { d.set.call(this, remap(v)); } });
    });
  }
  if (win.CanvasGradient) {
    var addStop = CanvasGradient.prototype.addColorStop;
    CanvasGradient.prototype.addColorStop = function (o, c) { return addStop.call(this, o, remap(c)); };
  }

  function apply(t, save) {
    root.setAttribute('data-theme', t);
    if (save) { try { localStorage.setItem(KEY, t); } catch (e) { /* private browsing */ } }
    var label = t === 'dark' ? 'Switch to light theme' : 'Switch to dark theme';
    var btns = doc.querySelectorAll('.theme-toggle');
    for (var i = 0; i < btns.length; i++) {
      btns[i].setAttribute('aria-pressed', t === 'dark' ? 'true' : 'false');
      btns[i].setAttribute('aria-label', label); btns[i].title = label;
    }
    var meta = doc.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', t === 'dark' ? '#0f1828' : '#f7fafd');
    try { win.dispatchEvent(new CustomEvent('mm-themechange', { detail: t })); } catch (e) { /* very old browsers */ }
  }
  // The new theme spreads from the button in a circle where the browser supports it
  function toggleTheme(btn) {
    var next = current() === 'dark' ? 'light' : 'dark';
    if (REDUCED || !doc.startViewTransition) { apply(next, true); return; }
    var r = btn.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    var end = Math.sqrt(Math.pow(Math.max(x, win.innerWidth - x), 2) + Math.pow(Math.max(y, win.innerHeight - y), 2));
    var vt = doc.startViewTransition(function () { apply(next, true); });
    vt.ready.then(function () {
      root.animate({ clipPath: ['circle(0px at ' + x + 'px ' + y + 'px)', 'circle(' + end + 'px at ' + x + 'px ' + y + 'px)'] },
        { duration: 720, easing: 'cubic-bezier(.65,0,.35,1)', pseudoElement: '::view-transition-new(root)' });
    }).catch(function () { /* the switch already happened */ });
  }
  doc.addEventListener('click', function (e) {
    var el = e.target && e.target.closest ? e.target.closest('.theme-toggle') : null;
    if (el) toggleTheme(el);
  });
  if (win.matchMedia) {
    var mq = win.matchMedia('(prefers-color-scheme: dark)');
    var follow = function (e) { if (!stored()) apply(e.matches ? 'dark' : 'light', false); };
    if (mq.addEventListener) mq.addEventListener('change', follow); else if (mq.addListener) mq.addListener(follow);
  }

  // Long CV entries open with a few lines and a Read more link
  var CHEV = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 8 L10 13 L15 8"/></svg>';
  var LINES = [[/experience/i, 3], [/volunteering|teaching/i, 2]];
  function readMore() {
    var sections = doc.querySelectorAll('#cv section'), n = 0;
    for (var s = 0; s < sections.length; s++) {
      var h = sections[s].querySelector('h2'), name = h ? h.textContent : '', lines = 0;
      for (var q = 0; q < LINES.length; q++) if (LINES[q][0].test(name)) { lines = LINES[q][1]; break; }
      if (!lines) continue;
      var entries = sections[s].querySelectorAll('.entry');
      for (var i = 0; i < entries.length; i++) (function (entry) {
        var descs = entry.querySelectorAll('.entry-desc');
        if (!descs.length) return;
        var wrap = doc.createElement('div');
        wrap.className = 'more-wrap'; wrap.id = 'more-' + (n++);
        wrap.style.setProperty('--lines', lines);
        descs[0].parentNode.insertBefore(wrap, descs[0]);
        for (var k = 0; k < descs.length; k++) wrap.appendChild(descs[k]);
        if (wrap.scrollHeight <= wrap.clientHeight + 4) { wrap.classList.add('is-open'); wrap.style.maxHeight = 'none'; return; }
        var btn = doc.createElement('button');
        btn.type = 'button'; btn.className = 'more-btn';
        btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-controls', wrap.id);
        btn.innerHTML = '<span>Read more</span>' + CHEV;
        wrap.parentNode.insertBefore(btn, wrap.nextSibling);
        btn.addEventListener('click', function () {
          var open = btn.getAttribute('aria-expanded') !== 'true';
          if (open) {
            wrap.classList.add('is-open');
            wrap.style.maxHeight = wrap.scrollHeight + 'px';
            setTimeout(function () { if (wrap.classList.contains('is-open')) wrap.style.maxHeight = 'none'; }, REDUCED ? 0 : 480);
          } else {
            wrap.style.maxHeight = wrap.scrollHeight + 'px';
            void wrap.offsetHeight;
            wrap.style.maxHeight = '';
            wrap.classList.remove('is-open');
          }
          btn.setAttribute('aria-expanded', open ? 'true' : 'false');
          btn.firstChild.textContent = open ? 'Show less' : 'Read more';
        });
      })(entries[i]);
    }
  }

  // A thin bar at the top shows how far down the page you are
  function progress() {
    var bar = doc.querySelector('.progress span');
    if (!bar) return;
    var ticking = false;
    function update() {
      ticking = false;
      var max = root.scrollHeight - win.innerHeight;
      bar.style.setProperty('--p', max > 0 ? Math.min(1, win.scrollY / max).toFixed(4) : 0);
    }
    win.addEventListener('scroll', function () { if (!ticking) { ticking = true; win.requestAnimationFrame(update); } }, { passive: true });
    win.addEventListener('resize', update);
    update();
  }

  // A soft light follows the pointer across cards
  function pointerLight() {
    if (REDUCED || !(win.matchMedia && win.matchMedia('(hover: hover) and (pointer: fine)').matches)) return;
    var SEL = '.project-card, .about-main .bio-row, .skill-card', pending = null;
    doc.addEventListener('pointermove', function (e) {
      pending = e;
      if (pending.__queued) return;
      pending.__queued = true;
      win.requestAnimationFrame(function () {
        var ev = pending, el = ev.target && ev.target.closest ? ev.target.closest(SEL) : null;
        if (!el) return;
        var r = el.getBoundingClientRect();
        el.style.setProperty('--mx', (ev.clientX - r.left) + 'px');
        el.style.setProperty('--my', (ev.clientY - r.top) + 'px');
      });
    }, { passive: true });
  }

  // Skills read as a tidy list; long rows show two lines until "Show all skills"
  // Skills as an atlas: a bar showing how they split across areas, and a card per area with every skill visible
  function skillsList() {
    var grid = doc.querySelector('.skill-grid');
    if (!grid) return;
    grid.classList.remove('is-collapsed');
    grid.classList.add('is-atlas');
    var cards = Array.prototype.slice.call(grid.querySelectorAll('.skill-card')), data = [], max = 1;
    cards.forEach(function (card) {
      var n = card.querySelectorAll('.chip').length, t = card.querySelector('.skill-title');
      data.push({ card: card, n: n, title: t ? t.textContent : '' });
      if (n > max) max = n;
    });
    data.forEach(function (d) {
      var head = d.card.querySelector('.skill-head'), num = head && head.querySelector('.skill-n');
      if (!head) return;
      var ring = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
      ring.setAttribute('class', 'skill-ring'); ring.setAttribute('viewBox', '0 0 36 36'); ring.setAttribute('aria-hidden', 'true');
      ring.innerHTML = '<circle class="sr-track" cx="18" cy="18" r="15"/><circle class="sr-val" cx="18" cy="18" r="15" style="--p:' + (d.n / max).toFixed(3) + '"/><text x="18" y="18.6">' + d.n + '</text>';
      if (num) num.classList.add('sr-only-n');
      head.appendChild(ring);
    });
    var bar = doc.createElement('ul');
    bar.className = 'skill-dist'; bar.setAttribute('aria-hidden', 'true');
    data.forEach(function (d, k) {
      var li = doc.createElement('li');
      li.style.setProperty('--n', d.n); li.style.setProperty('--i', k); li.style.setProperty('--hc', d.card.style.getPropertyValue('--hc'));
      li.setAttribute('data-label', d.title + ', ' + d.n);
      li.addEventListener('pointerenter', function () { d.card.classList.add('is-lit'); });
      li.addEventListener('pointerleave', function () { d.card.classList.remove('is-lit'); });
      li.addEventListener('click', function () {
        d.card.scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth', block: 'center' });
        d.card.classList.remove('is-flash'); void d.card.offsetWidth; d.card.classList.add('is-flash');
      });
      d.card.addEventListener('pointerenter', function () { li.classList.add('is-lit'); });
      d.card.addEventListener('pointerleave', function () { li.classList.remove('is-lit'); });
      bar.appendChild(li);
    });
    grid.parentNode.insertBefore(bar, grid);
    var targets = [bar].concat(cards);
    if ('IntersectionObserver' in win && !REDUCED) {
      var io = new IntersectionObserver(function (ents) {
        ents.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); } });
      }, { threshold: 0.1 });
      targets.forEach(function (el) { io.observe(el); });
    } else targets.forEach(function (el) { el.classList.add('is-in'); });
  }

  // The first few 3D toys you point at tell you they can be spun
  function dragHint() {
    if (!(win.matchMedia && win.matchMedia('(hover: hover) and (pointer: fine)').matches)) return;
    var shown = 0, tip = null, timer = null;
    doc.addEventListener('pointerover', function (e) {
      var c = e.target && e.target.closest ? e.target.closest('canvas.viz3d') : null;
      if (!c || c.__hinted || shown >= 3) return;
      c.__hinted = true; shown++;
      if (!tip) { tip = doc.createElement('div'); tip.className = 'drag-hint'; tip.setAttribute('aria-hidden', 'true'); tip.textContent = 'Drag to spin'; doc.body.appendChild(tip); }
      tip.style.left = (e.clientX + 16) + 'px'; tip.style.top = (e.clientY + 18) + 'px';
      tip.classList.add('is-on');
      clearTimeout(timer); timer = setTimeout(function () { tip.classList.remove('is-on'); }, 1600);
    });
    doc.addEventListener('pointermove', function (e) {
      if (tip && tip.classList.contains('is-on')) { tip.style.left = (e.clientX + 16) + 'px'; tip.style.top = (e.clientY + 18) + 'px'; }
    }, { passive: true });
  }

  // The Newcomer scene shifts a little with the pointer, and Moti's eyes follow it around the page
  function showcaseParallax() {
    if (REDUCED) return;
    var scenes3 = doc.querySelectorAll('.m3');
    for (var i = 0; i < scenes3.length; i++) (function (svg) {
      var w = svg.closest('.nm-wrap') || svg.parentNode;
      w.addEventListener('pointermove', function (e) {
        var r = w.getBoundingClientRect();
        svg.style.setProperty('--px', ((e.clientX - r.left) / r.width * 2 - 1).toFixed(3));
        svg.style.setProperty('--py', ((e.clientY - r.top) / r.height * 2 - 1).toFixed(3));
      });
      w.addEventListener('pointerleave', function () { svg.style.setProperty('--px', 0); svg.style.setProperty('--py', 0); });
    })(scenes3[i]);
    if (!scenes3.length) return;
    var pending = null;
    doc.addEventListener('pointermove', function (e) {
      if (pending) { pending = e; return; }
      pending = e;
      win.requestAnimationFrame(function () {
        var ev = pending; pending = null;
        for (var k = 0; k < scenes3.length; k++) {
          var svg = scenes3[k], look = svg.querySelector('.m3-look');
          if (!look) continue;
          var r = look.getBoundingClientRect();
          if (!r.width || r.bottom < -200 || r.top > win.innerHeight + 200) continue;
          var dx = ev.clientX - (r.left + r.width / 2), dy = ev.clientY - (r.top + r.height / 2), d = Math.sqrt(dx * dx + dy * dy) || 1, f = Math.min(1, d / 240);
          svg.style.setProperty('--ex', (dx / d * f).toFixed(3));
          svg.style.setProperty('--ey', (dy / d * f).toFixed(3));
        }
      });
    }, { passive: true });
  }


  // Buttons and menu items lean gently towards the pointer
  function magnetic() {
    if (REDUCED || !(win.matchMedia && win.matchMedia('(hover: hover) and (pointer: fine)').matches)) return;
    var groups = [['.hero-link', 0.3], ['.topbar .pill, .brand', 0.14], ['.theme-toggle', 0.34], ['.fchip, .more-btn', 0.22]];
    groups.forEach(function (g) {
      var els = doc.querySelectorAll(g[0]);
      for (var i = 0; i < els.length; i++) (function (el, k) {
        if (el.__mag) return; el.__mag = true;
        var t = getComputedStyle(el).transition || '';
        el.style.transition = (t && t.indexOf('all 0s') !== 0 ? t + ', ' : '') + 'translate .35s cubic-bezier(.2,.8,.2,1)';
        el.addEventListener('pointermove', function (e) {
          var r = el.getBoundingClientRect();
          var x = Math.max(-7, Math.min(7, (e.clientX - (r.left + r.width / 2)) * k));
          var y = Math.max(-5, Math.min(5, (e.clientY - (r.top + r.height / 2)) * k));
          el.style.translate = x.toFixed(1) + 'px ' + y.toFixed(1) + 'px';
        });
        el.addEventListener('pointerleave', function () { el.style.translate = '0px 0px'; });
      })(els[i], g[1]);
    });
  }

  // First visit in a session: the planet gathers itself and the name arrives letter by letter
  function intro() {
    if (!root.classList.contains('is-intro')) return;
    var t = doc.querySelector('.site-header .hl-text');
    if (t && !t.classList.contains('is-split')) {
      var txt = t.textContent, html = '', n = 0;
      txt.split(' ').forEach(function (word, wi) {
        if (wi) html += ' ';
        html += '<span class="w">';
        for (var i = 0; i < word.length; i++) html += '<span class="ch" style="--i:' + (n++) + '">' + word.charAt(i).replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</span>';
        html += '</span>';
        n++;
      });
      var a = t.closest('a');
      if (a && !a.getAttribute('aria-label')) a.setAttribute('aria-label', txt);
      t.innerHTML = html; t.classList.add('is-split');
    }
    setTimeout(function () { root.classList.remove('is-intro'); }, 1900);
  }

  function start() {
    skillsList(); intro(); magnetic(); showcaseParallax();
    apply(current(), false); progress(); pointerLight();
    if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(readMore, readMore); else readMore();
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', start); else start();
})();

/* Melissa Monfared, site interactions */
(function () {
  'use strict';

  var doc = document, win = window, root = doc.documentElement;
  function mq(q) { return !!(win.matchMedia && win.matchMedia(q).matches); }
  var REDUCED = mq('(prefers-reduced-motion: reduce)');
  var DPR = Math.min(win.devicePixelRatio || 1, 2);
  function now() { return win.performance && win.performance.now ? win.performance.now() : Date.now(); }

  /* ------------------------------------------------------------------ helpers */
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function lerp3(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }
  function ease(t) { t = clamp(t, 0, 1); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function backOut(t) { t = clamp(t, 0, 1); var c = 1.6; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); }
  function rng(seed) {
    var s = seed >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0;
      var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function gauss(r) { var u = 1 - r(), v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.283185307 * v); }
  function hex(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
  function mix(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }
  function rgba(c, a) {
    return 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' +
      (a == null ? 1 : Math.round(clamp(a, 0, 1) * 1000) / 1000) + ')';
  }
  function hsl(h, s, l) {
    h = (((h % 360) + 360) % 360) / 360;
    var q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
    function f(t) { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 0.5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; }
    return [f(h + 1 / 3) * 255, f(h) * 255, f(h - 1 / 3) * 255];
  }
  function cmap(stops, x) {
    x = clamp(x, 0, 1) * (stops.length - 1);
    var i = Math.min(stops.length - 2, Math.floor(x));
    return mix(stops[i], stops[i + 1], x - i);
  }
  var SHADE = [22, 30, 46];
  function palFrom(c) { return { base: c, edge: mix(c, SHADE, 0.3), deep: mix(c, SHADE, 0.5) }; }
  var palCache = {};
  function P3(h) { return palCache[h] || (palCache[h] = palFrom(hex(h))); }
  function ring(c, r, n, plane) {
    var pts = [];
    for (var i = 0; i < n; i++) {
      var a = i / n * 6.2832;
      pts.push(plane === 'xy' ? [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r, c[2]] : [c[0] + Math.cos(a) * r, c[1], c[2] + Math.sin(a) * r]);
    }
    return pts;
  }
  function each(sel, fn, ctx) { Array.prototype.forEach.call((ctx || doc).querySelectorAll(sel), fn); }
  function safe(fn, arg) { try { fn(arg); } catch (e) { if (win.console) console.warn('[site]', e); } }

  var WHITE = [255, 255, 255];
  var INK_SOFT = hex('#4b5c72'), NAVY = hex('#1e4e79'), LINE = hex('#bcc9d4');
  var PAL = {
    mint:  { base: hex('#c9ddd5'), edge: hex('#8fb5a6'), deep: hex('#6f9a8a') },
    blue:  { base: hex('#bcd6f0'), edge: hex('#6f9fd2'), deep: hex('#3f72a8') },
    sky:   { base: hex('#b8e0e6'), edge: hex('#80bec8'), deep: hex('#4a98a6') },
    navy:  { base: hex('#4a7aa3'), edge: hex('#1e4e79'), deep: hex('#16233a') },
    teal:  { base: hex('#a9dfd6'), edge: hex('#4fb3a7'), deep: hex('#2c7f77') },
    amber: { base: hex('#f2e4bd'), edge: hex('#cdb06c'), deep: hex('#9b7d3b') },
    coral: { base: hex('#ffc9ad'), edge: hex('#f08c62'), deep: hex('#c25a33') },
    green: { base: hex('#cfe8b8'), edge: hex('#82bd5c'), deep: hex('#4f8a35') }
  };
  var CYCLE = ['blue', 'amber', 'teal', 'sky'];
  function CYC(i) { var n = CYCLE.length; return CYCLE[((i % n) + n) % n]; }
  var LIGHT = (function () { var v = [-0.35, 0.85, 0.45], m = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]); return [v[0] / m, v[1] / m, v[2] / m]; })();
  var HALF = (function () { var v = [LIGHT[0], LIGHT[1], LIGHT[2] + 1], m = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]); return [v[0] / m, v[1] / m, v[2] / m]; })();

  /* ------------------------------------------------------------------ tooltip */
  var tipEl = null;
  function tip(label, x, y) {
    if (!tipEl) {
      tipEl = doc.createElement('div');
      tipEl.className = 'viz-tip';
      doc.body.appendChild(tipEl);
    }
    var key = Array.isArray(label) ? label.join('|') : String(label);
    if (tipEl._key !== key) {
      tipEl._key = key;
      tipEl.textContent = '';
      if (Array.isArray(label)) {
        var b = doc.createElement('b'); b.textContent = label[0]; tipEl.appendChild(b);
        tipEl.appendChild(doc.createTextNode(label[1]));
      } else {
        tipEl.textContent = label;
      }
    }
    var w = tipEl.offsetWidth, h = tipEl.offsetHeight, vw = win.innerWidth;
    var left = x + 14; if (left + w > vw - 8) left = x - w - 14;
    var top = y - h - 12; if (top < 8) top = y + 18;
    tipEl.style.transform = 'translate(' + Math.round(Math.max(8, left)) + 'px,' + Math.round(top) + 'px)';
    tipEl.classList.add('is-on');
  }
  function untip() { if (tipEl) tipEl.classList.remove('is-on'); }

  /* ------------------------------------------------------------------ tiny 3D engine */
  var FACES = [
    { n: [0, 0, 1], v: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]] },
    { n: [0, 0, -1], v: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]] },
    { n: [1, 0, 0], v: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]] },
    { n: [-1, 0, 0], v: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]] },
    { n: [0, 1, 0], v: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]] },
    { n: [0, -1, 0], v: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] }
  ];

  function Viz3D(canvas, def) {
    this.c = canvas;
    this.ctx = canvas.getContext('2d');
    this.def = def;
    this.s = {};
    this.yaw0 = 0;
    this.pitch0 = def.pitch != null ? def.pitch : 0.35;
    this.dYaw = 0; this.dPitch = 0; this.vYaw = 0;
    this.hx = 0; this.hy = 0; this.ax = 0; this.ay = 0;
    this.w = 0; this.h = 0;
    this.visible = false; this.intro = null; this.until = 0;
    this.hover = null; this.hits = []; this.inside = false; this.lastShow = -1e9;
    this.drag = null; this.dirty = true;
    this.phase = Math.random() * 10000; this.swayA = 0;
    if (def.init) def.init(this.s, this);
    this.bind();
  }

  Viz3D.prototype.resize = function () {
    var w = this.c.clientWidth, h = this.c.clientHeight;
    if (!w || !h) return false;
    if (w !== this.w || h !== this.h) {
      this.w = w; this.h = h;
      this.c.width = Math.round(w * DPR);
      this.c.height = Math.round(h * DPR);
      this.dirty = true;
    }
    return true;
  };

  Viz3D.prototype.camera = function (t) {
    var d = this.def;
    if (!this.drag && Math.abs(this.vYaw) > 0.0002) { this.dYaw += this.vYaw; this.vYaw *= 0.93; this.dirty = true; }
    // every toy rests straight; once a drag is over and the pointer has left, it eases back to the front
    if (!this.drag && !this.inside && Math.abs(this.vYaw) <= 0.0002 && (this.dYaw || this.dPitch)) {
      var TW = 6.2832, k = REDUCED ? 1 : 0.12;
      this.dYaw = ((this.dYaw % TW) + TW * 1.5) % TW - TW / 2;
      this.dYaw -= this.dYaw * k; this.dPitch -= this.dPitch * k;
      if (Math.abs(this.dYaw) < 0.0005) this.dYaw = 0;
      if (Math.abs(this.dPitch) < 0.0005) this.dPitch = 0;
      this.dirty = true;
    }
    var yaw = this.yaw0 + this.dYaw;
    var pitch = clamp(this.pitch0 + this.dPitch, -1.2, 1.3);
    this.cyw = Math.cos(yaw); this.syw = Math.sin(yaw);
    this.cpt = Math.cos(pitch); this.spt = Math.sin(pitch);
    this.D = d.dist || 5.5;
    var u0 = Math.min(this.w / (d.spanX || 2.8), this.h / (d.spanY || 2.2));
    if (d.ext) {
      var E = d.ext, f = Math.min(0.95 * this.w / (u0 * (E[1] - E[0])), 0.9 * this.h / (u0 * (E[3] - E[2])), d.maxFit || 1.45);
      this.u = u0 * f; this.ox = this.w * 0.5 - f * u0 * (E[0] + E[1]) / 2; this.oy = this.h * 0.5 - f * u0 * (E[2] + E[3]) / 2;
    } else {
      this.u = u0 * (d.fit || 1);
      this.ox = this.w * (0.5 + (d.offX || 0));
      this.oy = this.h * (0.5 + (d.offY || 0));
    }
  };

  Viz3D.prototype.P = function (p) {
    var x = p[0] * this.cyw + p[2] * this.syw;
    var z = -p[0] * this.syw + p[2] * this.cyw;
    var y = p[1] * this.cpt - z * this.spt;
    var z2 = p[1] * this.spt + z * this.cpt;
    var k = this.D / (this.D - z2);
    return [this.ox + x * k * this.u, this.oy - y * k * this.u, z2, k];
  };

  Viz3D.prototype.N = function (n) {
    var x = n[0] * this.cyw + n[2] * this.syw;
    var z = -n[0] * this.syw + n[2] * this.cyw;
    return [x, n[1] * this.cpt - z * this.spt, n[1] * this.spt + z * this.cpt];
  };

  Viz3D.prototype.frame = function (t) {
    if (!this.resize()) return;
    if (this.intro == null) {
      var vr = this.c.getBoundingClientRect(), vh = win.innerHeight || 800;
      if (vr.bottom < 24 || vr.top > vh - 24) return;
      this.intro = t; this.until = t + 2500; this.dirty = true;
    }
    this.lastT = t;
    if (REDUCED && !this.dirty && !this.drag && t > this.until) return;
    this.dirty = false;
    var ctx = this.ctx;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, this.w, this.h);
    this.camera(t);
    var items = this.def.build(this.s, { t: t, age: t - this.intro, hover: this.hover, hovering: this.inside, v: this }) || [];
    this.draw(items, t);
    this.overlay();
  };

  // a soft ring where a toy was tapped
  Viz3D.prototype.overlay = function () {
    var rp = this.rip;
    if (!rp) return;
    var e = (now() - rp.t) / 650;
    if (e >= 1) { this.rip = null; return; }
    var ctx = this.ctx, k = 1 - Math.pow(1 - e, 3);
    ctx.beginPath(); ctx.arc(rp.x, rp.y, 5 + 28 * k, 0, 6.2832);
    ctx.strokeStyle = 'rgba(79,163,224,' + (0.5 * (1 - e)).toFixed(3) + ')'; ctx.lineWidth = 1.6; ctx.stroke();
    this.dirty = true;
  };

  // how far each shape has grown in, sweeping from left to right when a toy first appears
  Viz3D.prototype.growK = function (it, age) {
    var x = it.k === 'box' ? (it.min[0] + it.max[0]) / 2 : it.k === 'cyl' ? it.b[0] : it.k === 'ln' ? it.a[0] :
      (it.k === 'poly' || it.k === 'pl') ? (it.pts && it.pts[0] ? it.pts[0][0] : 0) : (it.p ? it.p[0] : 0);
    var u = clamp(x / (this.def.spanX || 3) + 0.5, 0, 1);
    return clamp((age - u * 420) / 700, 0, 1);
  };

  Viz3D.prototype.prepBox = function (b) {
    var mn = b.min, mx = b.max, faces = [], cache = {};
    if (b._k < 1 && mx[1] - mn[1] > 0.06) mx = [mx[0], mn[1] + (mx[1] - mn[1]) * Math.max(0.02, 1 - Math.pow(1 - b._k, 3)), mx[2]];
    for (var f = 0; f < 6; f++) {
      var F = FACES[f], qs = [];
      for (var v = 0; v < 4; v++) {
        var c = F.v[v], key = '' + c[0] + c[1] + c[2];
        if (!cache[key]) cache[key] = this.P([c[0] ? mx[0] : mn[0], c[1] ? mx[1] : mn[1], c[2] ? mx[2] : mn[2]]);
        qs.push(cache[key]);
      }
      var area = 0;
      for (var k = 0; k < 4; k++) { var a = qs[k], q = qs[(k + 1) % 4]; area += a[0] * q[1] - q[0] * a[1]; }
      if (area < 0) faces.push({ qs: qs, n: this.N(F.n) });
    }
    b.faces = faces;
    b.z = this.P([(mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2, (mn[2] + mx[2]) / 2])[2];
    b.qtop = this.P([(mn[0] + mx[0]) / 2, mx[1], (mn[2] + mx[2]) / 2]);
  };

  Viz3D.prototype.prepCyl = function (it) {
    var n = it.n || 16, b = it.b, r = it.r, h = it.h * (it._k < 1 ? Math.max(0.02, 1 - Math.pow(1 - it._k, 3)) : 1), ax = it.axis || 'y', rb = [], rt = [], i;
    function at(a, off) {
      var c = Math.cos(a) * r, s2 = Math.sin(a) * r;
      if (ax === 'z') return [b[0] + c, b[1] + s2, b[2] + off];
      if (ax === 'x') return [b[0] + off, b[1] + c, b[2] + s2];
      return [b[0] + c, b[1] + off, b[2] + s2];
    }
    function nrm(a) {
      var c = Math.cos(a), s2 = Math.sin(a);
      return ax === 'z' ? [c, s2, 0] : (ax === 'x' ? [0, c, s2] : [c, 0, s2]);
    }
    for (i = 0; i < n; i++) { var a = i / n * 6.2832; rb.push(this.P(at(a, 0))); rt.push(this.P(at(a, h))); }
    var sides = [];
    for (i = 0; i < n; i++) {
      var j = (i + 1) % n, q = [rb[j], rb[i], rt[i], rt[j]], nn = this.N(nrm((i + 0.5) / n * 6.2832));
      if (nn[2] > -0.08) sides.push({ qs: q, n: nn, z: (q[0][2] + q[1][2] + q[2][2] + q[3][2]) / 4 });
    }
    sides.sort(function (p, q) { return p.z - q.z; });
    var capN = ax === 'z' ? [0, 0, 1] : (ax === 'x' ? [1, 0, 0] : [0, 1, 0]);
    it.sides = sides; it.top = rt; it.topVis = this.N(capN)[2] > 0;
    var mid = ax === 'z' ? [b[0], b[1], b[2] + h / 2] : (ax === 'x' ? [b[0] + h / 2, b[1], b[2]] : [b[0], b[1] + h / 2, b[2]]);
    it.z = this.P(mid)[2];
    it.qtop = this.P(ax === 'y' ? [b[0], b[1] + h, b[2]] : mid);
  };

  Viz3D.prototype.draw = function (items, t) {
    var list = [], hits = [], i, it, j, zz, zmin = 1e9, zmax = -1e9;
    var age = t != null && this.intro != null ? t - this.intro : 1e9, building = !REDUCED && age < 1300;
    for (i = 0; i < items.length; i++) {
      it = items[i];
      if (!it) continue;
      if (it.layer == null) it.layer = 1;
      it._k = building ? this.growK(it, age) : 1;
      if (it._k <= 0) continue;
      if (it.k === 'pt' || it.k === 'txt' || it.k === 'sprite') { it.q = this.P(it.p); it.z = it.q[2]; }
      else if (it.k === 'ln') { it.qa = this.P(it.a); it.qb = this.P(it.b); it.z = (it.qa[2] + it.qb[2]) / 2; }
      else if (it.k === 'poly' || it.k === 'pl') {
        it.qs = []; zz = 0;
        for (j = 0; j < it.pts.length; j++) { var q = this.P(it.pts[j]); it.qs.push(q); zz += q[2]; }
        it.z = zz / it.pts.length;
      }
      else if (it.k === 'box') this.prepBox(it);
      else if (it.k === 'cyl') this.prepCyl(it);
      if (it.zb) it.z += it.zb;
      if ((it.k === 'pt' || it.k === 'box' || it.k === 'cyl') && isFinite(it.z)) { if (it.z < zmin) zmin = it.z; if (it.z > zmax) zmax = it.z; }
      list.push(it);
    }
    this.zr = zmax - zmin > 0.05 ? [zmin, zmax - zmin] : null;
    list.sort(function (a, b) { return (a.layer - b.layer) || (a.z - b.z); });
    if (win.__EXT) this.measure(list);
    for (i = 0; i < list.length; i++) this.paint(list[i], hits);
    this.hits = hits;
  };

  function shadeFace(pal, n, hov) {
    var lum = clamp(0.5 + 0.5 * (n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]), 0, 1);
    var col = mix(mix(pal.base, pal.edge, 0.6), mix(pal.base, WHITE, 0.5), lum);
    var sp = Math.max(0, n[0] * HALF[0] + n[1] * HALF[1] + n[2] * HALF[2]); sp *= sp; sp *= sp; sp *= sp;
    col = mix(col, WHITE, sp * 0.3);
    return hov ? mix(col, NAVY, 0.22) : col;
  }

  Viz3D.prototype.paint = function (it, hits) {
    var ctx = this.ctx, ga = 1, kk = it._k == null ? 1 : it._k;
    if (kk < 1) ga = it.k === 'box' || it.k === 'cyl' ? Math.min(1, kk * 3) : it.k === 'pt' ? Math.min(1, kk * 2.5) : ease(kk);
    if (this.zr && (it.k === 'pt' || it.k === 'box' || it.k === 'cyl') && it.layer >= 1) ga *= 1 - 0.1 * clamp((this.zr[0] + this.zr[1] - it.z) / this.zr[1], 0, 1);
    ctx.globalAlpha = ga;
    this.paint0(it, hits, ga, kk);
    ctx.globalAlpha = 1;
  };

  Viz3D.prototype.paint0 = function (it, hits, ga, kk) {
    var ctx = this.ctx, pal = it.pal || PAL[it.c] || PAL.blue, a = it.a == null ? 1 : it.a;
    var hov = it.id != null && this.hover === it.id;
    var hl = it.hl || 0, q, r, i, j;
    if (it.k === 'ln') {
      ctx.beginPath();
      ctx.moveTo(it.qa[0], it.qa[1]);
      ctx.lineTo(it.qb[0], it.qb[1]);
      if (!it.dash && it.col && (it.w || 1) >= 1.4 && (it.w || 1) <= 3) {
        ctx.strokeStyle = it.col; ctx.lineCap = 'round'; ctx.lineWidth = (it.w || 1) + 4;
        ctx.globalAlpha = ga * 0.16; ctx.stroke(); ctx.globalAlpha = ga;
      }
      ctx.strokeStyle = it.col || rgba(LINE, a);
      ctx.lineWidth = it.w || 1;
      ctx.lineCap = 'round';
      if (it.dash) ctx.setLineDash(it.dash);
      ctx.stroke();
      if (it.dash) ctx.setLineDash([]);
    } else if (it.k === 'pt') {
      q = it.q;
      r = (it.r || 4) * q[3] * (hov ? 1.35 : 1) * (1 + hl * 0.25) * (kk < 1 ? backOut(kk) : 1);
      if (!(r >= 0.3) || a <= 0.01 || !isFinite(q[0]) || !isFinite(q[1])) return;
      if (it.flat) {
        ctx.beginPath(); ctx.arc(q[0], q[1], r, 0, 6.2832);
        ctx.fillStyle = rgba(pal.edge, a); ctx.fill();
        return;
      }
      var base = hl ? mix(pal.base, pal.deep, 0.5 * hl) : pal.base;
      if (hl > 0.03) {
        ctx.beginPath(); ctx.arc(q[0], q[1], r * (1.45 + hl * 0.7), 0, 6.2832);
        ctx.strokeStyle = rgba(PAL.sky.deep, 0.45 * hl); ctx.lineWidth = 1; ctx.stroke();
      }
      var g = ctx.createRadialGradient(q[0] - r * 0.35, q[1] - r * 0.4, r * 0.1, q[0], q[1], r);
      g.addColorStop(0, rgba(mix(base, WHITE, 0.75), a));
      g.addColorStop(0.55, rgba(base, a));
      g.addColorStop(1, rgba(mix(base, pal.edge, 0.7), a));
      if (hov) { ctx.shadowColor = 'rgba(79,163,224,0.65)'; ctx.shadowBlur = 14; }
      ctx.beginPath(); ctx.arc(q[0], q[1], r, 0, 6.2832);
      ctx.fillStyle = g; ctx.fill();
      if (hov) { ctx.shadowBlur = 0; ctx.shadowColor = 'rgba(0,0,0,0)'; }
      if (it.style) this.decorate(it, q[0], q[1], r, a);
      if (r >= 3 && it.style !== 'face') {
        ctx.beginPath(); ctx.ellipse(q[0] - r * 0.34, q[1] - r * 0.4, r * 0.3, r * 0.18, -0.6, 0, 6.2832);
        ctx.fillStyle = rgba(WHITE, 0.6 * a); ctx.fill();
      }
      ctx.lineWidth = hov ? 1.6 : 1;
      ctx.strokeStyle = hov ? rgba(NAVY, 0.85) : rgba(pal.edge, Math.min(1, a + 0.15));
      ctx.beginPath(); ctx.arc(q[0], q[1], r, 0, 6.2832); ctx.stroke();
      if (it.id != null) hits.push({ id: it.id, x: q[0], y: q[1], r: r + 7, label: it.label });
    } else if (it.k === 'poly' || it.k === 'pl') {
      var qs = it.qs;
      if (qs.length < 2) return;
      ctx.beginPath(); ctx.moveTo(qs[0][0], qs[0][1]);
      for (i = 1; i < qs.length; i++) ctx.lineTo(qs[i][0], qs[i][1]);
      if (it.k === 'poly' || it.closed) ctx.closePath();
      if (it.fill) { ctx.fillStyle = it.fill; ctx.fill(); }
      else if (it.k === 'poly') { ctx.fillStyle = rgba(pal.base, a); ctx.fill(); }
      var sc = it.k === 'poly' ? it.stroke : it.col;
      if (sc && it.k === 'pl' && !it.closed && !it.dash && (it.sw || it.w || 1) >= 1.4 && (it.sw || it.w || 1) <= 3) {
        ctx.strokeStyle = sc; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.lineWidth = (it.sw || it.w || 1) + 4;
        ctx.globalAlpha = ga * 0.16; ctx.stroke(); ctx.globalAlpha = ga;
      }
      if (sc) {
        ctx.strokeStyle = sc; ctx.lineWidth = it.sw || it.w || 1; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
        if (it.dash) ctx.setLineDash(it.dash);
        ctx.stroke();
        if (it.dash) ctx.setLineDash([]);
      }
    } else if (it.k === 'box') {
      for (var f = 0; f < it.faces.length; f++) {
        var F = it.faces[f], fq = F.qs;
        ctx.beginPath(); ctx.moveTo(fq[0][0], fq[0][1]);
        for (j = 1; j < 4; j++) ctx.lineTo(fq[j][0], fq[j][1]);
        ctx.closePath();
        var fc = shadeFace(pal, F.n, hov), top = F.n[1] > 0.5;
        var fy0 = Math.min(fq[0][1], fq[1][1], fq[2][1], fq[3][1]), fy1 = Math.max(fq[0][1], fq[1][1], fq[2][1], fq[3][1]);
        if (fy1 - fy0 > 8) {
          var fx = (fq[0][0] + fq[1][0] + fq[2][0] + fq[3][0]) / 4, fg = ctx.createLinearGradient(fx, fy0, fx, fy1);
          fg.addColorStop(0, rgba(mix(fc, WHITE, top ? 0.24 : 0.16), a));
          fg.addColorStop(1, rgba(top ? fc : mix(fc, pal.edge, 0.16), a));
          ctx.fillStyle = fg;
        } else ctx.fillStyle = rgba(fc, a);
        ctx.fill();
        ctx.lineWidth = 0.8; ctx.strokeStyle = top ? rgba(mix(fc, WHITE, 0.6), 0.75 * a) : rgba(pal.edge, 0.5 * a + 0.25); ctx.stroke();
      }
      if (it.id != null) hits.push({ id: it.id, x: it.qtop[0], y: it.qtop[1], r: 15, label: it.label });
    } else if (it.k === 'cyl') {
      for (i = 0; i < it.sides.length; i++) {
        var S = it.sides[i], sq = S.qs;
        ctx.beginPath(); ctx.moveTo(sq[0][0], sq[0][1]);
        for (j = 1; j < 4; j++) ctx.lineTo(sq[j][0], sq[j][1]);
        ctx.closePath();
        var sc2 = rgba(shadeFace(pal, S.n, hov), a);
        ctx.fillStyle = sc2; ctx.fill();
        ctx.lineWidth = 0.6; ctx.strokeStyle = sc2; ctx.stroke();
      }
      if (it.topVis) {
        var tp = it.top;
        ctx.beginPath(); ctx.moveTo(tp[0][0], tp[0][1]);
        for (i = 1; i < tp.length; i++) ctx.lineTo(tp[i][0], tp[i][1]);
        ctx.closePath();
        ctx.fillStyle = rgba(mix(pal.base, WHITE, 0.35), a); ctx.fill();
        ctx.lineWidth = 0.8; ctx.strokeStyle = rgba(pal.edge, 0.6); ctx.stroke();
      }
    } else if (it.k === 'sprite') {
      if (isFinite(it.q[0]) && isFinite(it.q[1]) && isFinite(it.q[3])) it.draw(ctx, it.q[0], it.q[1], it.q[3], it);
    } else if (it.k === 'txt') {
      if (!isFinite(it.q[0]) || !isFinite(it.q[1])) return;
      ctx.save();
      ctx.translate(it.q[0], it.q[1]);
      if (it.sx != null) ctx.scale(it.sx, 1);
      if (it.rot) ctx.rotate(it.rot);
      ctx.globalAlpha = ga * (it.alpha == null ? 1 : clamp(it.alpha, 0, 1));
      ctx.font = (it.weight || 500) + ' ' + (it.size || 11) + 'px ' + (it.family || '"IBM Plex Sans", system-ui, sans-serif');
      ctx.fillStyle = it.col || rgba(INK_SOFT, a);
      ctx.textAlign = it.align || 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(it.text, 0, 0);
      ctx.restore();
    }
  };

  Viz3D.prototype.decorate = function (it, x, y, r, a) {
    var ctx = this.ctx;
    ctx.save();
    ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.clip();
    ctx.translate(x, y); ctx.rotate(it.rot || 0);
    if (it.style === 'basket') {
      ctx.strokeStyle = 'rgba(70,32,10,' + (0.75 * a) + ')';
      ctx.lineWidth = Math.max(0.8, r * 0.09);
      ctx.beginPath();
      ctx.moveTo(-r, 0); ctx.lineTo(r, 0);
      ctx.moveTo(0, -r); ctx.lineTo(0, r);
      ctx.moveTo(-r * 0.62, -r); ctx.quadraticCurveTo(-r * 0.15, 0, -r * 0.62, r);
      ctx.moveTo(r * 0.62, -r); ctx.quadraticCurveTo(r * 0.15, 0, r * 0.62, r);
      ctx.stroke();
    } else if (it.style === 'face') {
      if (r >= 4) {
        ctx.fillStyle = 'rgba(59,47,42,' + (0.9 * a) + ')';
        ctx.beginPath(); ctx.arc(-r * 0.33, -r * 0.06, Math.max(0.7, r * 0.11), 0, 6.2832); ctx.arc(r * 0.33, -r * 0.06, Math.max(0.7, r * 0.11), 0, 6.2832); ctx.fill();
        ctx.strokeStyle = 'rgba(59,47,42,' + (0.8 * a) + ')'; ctx.lineWidth = Math.max(0.7, r * 0.09); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(0, r * 0.12, r * 0.36, 0.55, 2.6); ctx.stroke();
        ctx.fillStyle = 'rgba(255,170,120,' + (0.4 * a) + ')';
        ctx.beginPath(); ctx.arc(-r * 0.55, r * 0.22, r * 0.14, 0, 6.2832); ctx.arc(r * 0.55, r * 0.22, r * 0.14, 0, 6.2832); ctx.fill();
      }
    } else if (it.style === 'soccer') {
      ctx.fillStyle = 'rgba(30,34,42,' + (0.9 * a) + ')';
      function pent(cx, cy, s) {
        ctx.beginPath();
        for (var k = 0; k < 5; k++) { var an = k / 5 * 6.2832 - Math.PI / 2; ctx.lineTo(cx + Math.cos(an) * s, cy + Math.sin(an) * s); }
        ctx.closePath(); ctx.fill();
      }
      pent(0, 0, r * 0.36);
      for (var k = 0; k < 5; k++) { var an = k / 5 * 6.2832 + Math.PI / 2; pent(Math.cos(an) * r * 0.98, Math.sin(an) * r * 0.98, r * 0.3); }
    }
    ctx.restore();
  };

  Viz3D.prototype.measure = function (list) {
    var e = this._ext || (this._ext = { x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9 }), i, j, f;
    e.w = this.w; e.h = this.h; e.ox = this.ox; e.oy = this.oy;
    function add(q, rx, ry) {
      if (!q || !isFinite(q[0]) || !isFinite(q[1])) return;
      rx = rx || 0; ry = ry == null ? rx : ry;
      if (q[0] - rx < e.x0) e.x0 = q[0] - rx; if (q[0] + rx > e.x1) e.x1 = q[0] + rx;
      if (q[1] - ry < e.y0) e.y0 = q[1] - ry; if (q[1] + ry > e.y1) e.y1 = q[1] + ry;
    }
    for (i = 0; i < list.length; i++) {
      var it = list[i];
      if (it.a === 0 || it.alpha === 0) continue;
      if (it.k === 'pt') add(it.q, (it.r || 4) * it.q[3] * (1.45 + (it.hl || 0) * 1.3));
      else if (it.k === 'txt') add(it.q, String(it.text).length * (it.size || 11) * 0.32, (it.size || 11) * 0.6);
      else if (it.k === 'sprite') add(it.q, it.text ? String(it.text).length * (it.fs || 9) * 0.33 + (it.fs || 9) * 0.85 : it.size * it.q[3] * 1.3, it.text ? (it.fs || 9) * 1.05 : null);
      else if (it.k === 'ln') { add(it.qa, 1); add(it.qb, 1); }
      else if (it.qs) for (j = 0; j < it.qs.length; j++) add(it.qs[j], 1);
      else if (it.k === 'box') for (f = 0; f < it.faces.length; f++) for (j = 0; j < 4; j++) add(it.faces[f].qs[j], 1);
      else if (it.k === 'cyl') { for (f = 0; f < it.sides.length; f++) for (j = 0; j < 4; j++) add(it.sides[f].qs[j], 1); for (j = 0; j < it.top.length; j++) add(it.top[j], 1); }
    }
  };

  Viz3D.prototype.pick = function (x, y) {
    var best = null, bd = 1e9;
    for (var i = 0; i < this.hits.length; i++) {
      var h = this.hits[i], dx = x - h.x, dy = y - h.y, d = Math.sqrt(dx * dx + dy * dy);
      if (d < h.r && d < bd) { bd = d; best = h; }
    }
    return best;
  };

  Viz3D.prototype.show = function (hit) {
    var fn = this.def.show || this.def.click;
    if (!fn) return;
    var t = this.lastT != null ? this.lastT : now();
    this.lastShow = now();
    fn(this.s, { t: t, hit: hit });
    this.until = t + 3500;
    this.dirty = true;
  };

  Viz3D.prototype.bind = function () {
    var self = this, c = this.c, d0 = this.def;
    c.addEventListener('pointerenter', function () {
      self.inside = true; self.dirty = true;
      if (now() - self.lastShow > 1400) self.show(null);
    });
    c.addEventListener('pointerdown', function (e) {
      if (e.button) return;
      self.drag = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: now(), moved: false };
      self.vYaw = 0;
      try { c.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      c.classList.add('is-grabbing');
      untip();
    });
    c.addEventListener('pointermove', function (e) {
      var d = self.drag, r = c.getBoundingClientRect();
      if (d) {
        var dx = e.clientX - d.x, dy = e.clientY - d.y;
        d.x = e.clientX; d.y = e.clientY;
        if (Math.abs(e.clientX - d.x0) + Math.abs(e.clientY - d.y0) > 4) d.moved = true;
        self.dYaw += dx * 0.011;
        self.vYaw = dx * 0.011;
        if (e.pointerType !== 'touch') self.dPitch = clamp(self.dPitch + dy * 0.008, -1.4, 1.1);
        self.dirty = true;
        return;
      }
      var h = self.pick(e.clientX - r.left, e.clientY - r.top);
      var id = h ? h.id : null;
      if (id !== self.hover) { self.hover = id; self.dirty = true; try { c.dispatchEvent(new CustomEvent('vizhover', { detail: id })); } catch (er) { /* ignore */ } }
      if (h && h.label) tip(h.label, e.clientX, e.clientY); else untip();
    });
    function end(e) {
      var d = self.drag;
      if (!d) return;
      self.drag = null;
      c.classList.remove('is-grabbing');
      try { c.releasePointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      if (e.type === 'pointerup' && !d.moved && now() - d.t < 450) {
        var r = c.getBoundingClientRect(), h = self.pick(e.clientX - r.left, e.clientY - r.top);
        if (!REDUCED) { self.rip = { x: e.clientX - r.left, y: e.clientY - r.top, t: now() }; self.dirty = true; }
        if (d0.tap) { d0.tap(self.s, { t: self.lastT || now() }); self.dirty = true; self.until = now() + 1500; }
        else if (now() - self.lastShow > 350) self.show(h ? h.id : null);
        if (h) { try { c.dispatchEvent(new CustomEvent('vizpick', { detail: h.id })); } catch (er) { /* ignore */ } }
      }
    }
    c.addEventListener('pointerup', end);
    c.addEventListener('pointercancel', end);
    c.addEventListener('pointerleave', function () {
      self.inside = false; self.hx = 0; self.hy = 0; self.dirty = true;
      if (!self.drag) { self.hover = null; untip(); try { c.dispatchEvent(new CustomEvent('vizhover', { detail: null })); } catch (er) { /* ignore */ } }
    });
  };

  function pulse(api, i, lo) {
    if (REDUCED) return 0.9;
    lo = lo == null ? 0.5 : lo;
    return lo + (1 - lo) * (0.5 + 0.5 * Math.sin(api.t * 0.0018 - i * 0.55));
  }
  function tweenK(s, t, dur) { return s.t0 == null ? 1 : ease((t - s.t0) / (dur || 900)); }
  function startPlay(s, api) { if (s.p0 == null) s.p0 = api.t; return Math.max(0, api.t - s.p0); }

  /* ------------------------------------------------------------------ kit for the project toys */
  function kLoop(s, api, L, still) { if (REDUCED) return still; if (s.l0 == null) s.l0 = api.t; return (api.t - s.l0) % L; }
  function kPh(el, a, b) { return clamp((el - a) / (b - a), 0, 1); }
  function kDark() { return root.getAttribute('data-theme') === 'dark'; }
  function kStage(it, x0, x1, z0, z1, y, th) {
    var dk = kDark();
    it.push({ k: 'box', layer: 0, zb: -40, min: [x0, y - (th || 0.07), z0], max: [x1, y, z1], pal: palFrom(hex(dk ? '#1c2b44' : '#dfe7f1')) });
    it.push({ k: 'pl', layer: 0, zb: -39, pts: [[x0, y + 0.0005, z0], [x1, y + 0.0005, z0], [x1, y + 0.0005, z1], [x0, y + 0.0005, z1]], closed: true,
      fill: dk ? '#22344f' : '#eef3f9', col: dk ? 'rgba(140,170,210,0.22)' : 'rgba(150,170,200,0.4)', w: 1 });
  }
  function kArc(A, B, h, n) {
    var pts = [];
    for (var i = 0; i <= n; i++) { var u = i / n; pts.push([lerp(A[0], B[0], u), lerp(A[1], B[1], u) + h * Math.sin(Math.PI * u), lerp(A[2], B[2], u)]); }
    return pts;
  }
  function kPart(pts, f) {
    if (f >= 1) return pts;
    var n = pts.length - 1, x = f * n, i = Math.floor(x), out = pts.slice(0, i + 1);
    if (i < n) out.push(lerp3(pts[i], pts[i + 1], x - i));
    return out;
  }
  function kBeam(it, pts, col, a, w, layer) {
    if (!(a > 0.01) || pts.length < 2) return;
    var c = typeof col === 'string' ? hex(col) : col;
    it.push({ k: 'pl', layer: layer || 3, pts: pts, col: rgba(c, 0.17 * a), w: (w || 1.6) + 4.5 });
    it.push({ k: 'pl', layer: layer || 3, zb: 0.01, pts: pts, col: rgba(c, 0.95 * a), w: w || 1.6 });
  }
  function kRoundRect(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function kChip(it, p, text, bg, a, fs, fg, bd) {
    if (!(a > 0.01)) return;
    it.push({ k: 'sprite', layer: 7, p: p, size: 1, text: text, bg: bg, al: a, fs: fs || 9, fg: fg, bd: bd, draw: kDrawChip });
  }
  function kDrawChip(ctx, x, y, kq, o) {
    ctx.save(); ctx.globalAlpha *= Math.min(1, o.al);
    ctx.font = '700 ' + o.fs + 'px "IBM Plex Sans", system-ui, sans-serif';
    var w = ctx.measureText(o.text).width + o.fs * 1.6, h = o.fs * 1.9, sc = 0.84 + 0.16 * Math.min(1, o.al);
    ctx.translate(x, y); ctx.scale(sc, sc);
    ctx.shadowColor = 'rgba(19,41,75,0.22)'; ctx.shadowBlur = 9; ctx.shadowOffsetY = 2;
    ctx.fillStyle = o.bg; kRoundRect(ctx, -w / 2, -h / 2, w, h, h / 2); ctx.fill();
    ctx.shadowColor = 'rgba(0,0,0,0)'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    if (o.bd) { ctx.strokeStyle = o.bd; ctx.lineWidth = 1.4; kRoundRect(ctx, -w / 2, -h / 2, w, h, h / 2); ctx.stroke(); }
    ctx.fillStyle = o.fg || '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(o.text, 0, 0.5);
    ctx.restore();
  }
  function kBadge(it, p, bg, sym, a, R) {
    if (!(a > 0.01)) return;
    it.push({ k: 'sprite', layer: 7, p: p, size: R || 6, bg: bg, sym: sym, al: a, draw: kDrawBadge });
  }
  function kDrawBadge(ctx, x, y, kq, o) {
    var R = o.size;
    if (!(R > 0.5)) return;
    ctx.save(); ctx.globalAlpha *= Math.min(1, o.al);
    ctx.shadowColor = 'rgba(19,41,75,0.2)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 1;
    ctx.fillStyle = o.bg; ctx.beginPath(); ctx.arc(x, y, R, 0, 6.2832); ctx.fill();
    ctx.shadowColor = 'rgba(0,0,0,0)'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    ctx.strokeStyle = '#ffffff'; ctx.fillStyle = '#ffffff'; ctx.lineWidth = Math.max(1.1, R * 0.26); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (o.sym === 'tick') { ctx.beginPath(); ctx.moveTo(x - R * 0.45, y + R * 0.02); ctx.lineTo(x - R * 0.1, y + R * 0.36); ctx.lineTo(x + R * 0.48, y - R * 0.3); ctx.stroke(); }
    else if (o.sym === 'cross') { ctx.beginPath(); ctx.moveTo(x - R * 0.34, y - R * 0.34); ctx.lineTo(x + R * 0.34, y + R * 0.34); ctx.moveTo(x + R * 0.34, y - R * 0.34); ctx.lineTo(x - R * 0.34, y + R * 0.34); ctx.stroke(); }
    else { ctx.font = '700 ' + Math.round(R * 1.05) + 'px "IBM Plex Sans", system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(o.sym, x, y + 0.5); }
    ctx.restore();
  }
  function kRing(it, p, frac, label, col, R) {
    it.push({ k: 'sprite', layer: 7, p: p, size: R || 10, pr: frac, lab: label, c: col || '#e76f51', draw: kDrawRing });
  }
  function kDrawRing(ctx, x, y, kq, o) {
    var R = o.size;
    ctx.save(); ctx.translate(x, y);
    ctx.lineWidth = Math.max(1.6, R * 0.2); ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(43,58,79,0.16)'; ctx.beginPath(); ctx.arc(0, 0, R, 0, 6.2832); ctx.stroke();
    ctx.strokeStyle = o.c; ctx.beginPath(); ctx.arc(0, 0, R, -Math.PI / 2, -Math.PI / 2 + 6.2832 * clamp(o.pr, 0, 1)); ctx.stroke();
    ctx.fillStyle = '#2b3a4f'; ctx.font = '700 ' + Math.max(7, Math.round(R * 0.62)) + 'px "IBM Plex Sans", system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(o.lab, 0, 0.5);
    ctx.restore();
  }
  function kPulse(it, c, r, col, a, plane) {
    if (!(a > 0.01)) return;
    it.push({ k: 'pl', layer: 4, pts: ring(c, r, 28, plane || 'xz'), closed: true, col: rgba(hex(col), a), w: 1.6 });
  }

  function kDrawBubble(ctx, x, y, kq, o) {
    if (!(o.al > 0.01)) return;
    var ga = ctx.globalAlpha, fs = o.fs || 8, sc = 0.6 + 0.4 * Math.min(1, o.al);
    ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc); ctx.globalAlpha = ga * Math.min(1, o.al);
    ctx.font = '700 ' + fs + 'px "IBM Plex Sans", system-ui, sans-serif';
    var ic = o.st ? fs * 1.1 : 0, w = ctx.measureText(o.text).width + fs * 1.5 + ic, h = fs * 2, bg = o.st === 1 ? '#22a06b' : o.st === 2 ? '#d64545' : '#ffffff';
    ctx.shadowColor = 'rgba(19,41,75,0.2)'; ctx.shadowBlur = 7; ctx.shadowOffsetY = 2;
    ctx.fillStyle = bg; kRoundRect(ctx, -w / 2, -h / 2, w, h, h * 0.42); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-w / 2 + h * 0.45, h / 2 - 1); ctx.lineTo(-w / 2 + h * 0.3, h / 2 + fs * 0.55); ctx.lineTo(-w / 2 + h * 0.85, h / 2 - 1); ctx.closePath(); ctx.fill();
    ctx.shadowColor = 'rgba(0,0,0,0)'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    if (!o.st) { ctx.strokeStyle = '#b8c6d6'; ctx.lineWidth = 1; kRoundRect(ctx, -w / 2, -h / 2, w, h, h * 0.42); ctx.stroke(); }
    var tx = -w / 2 + fs * 0.75 + ic;
    if (o.st) {
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(1.2, fs * 0.17); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath();
      var ix = -w / 2 + fs * 0.75 + fs * 0.4, r = fs * 0.32;
      if (o.st === 1) { ctx.moveTo(ix - r, 0); ctx.lineTo(ix - r * 0.2, r * 0.8); ctx.lineTo(ix + r, -r * 0.8); }
      else { ctx.moveTo(ix - r * 0.75, -r * 0.75); ctx.lineTo(ix + r * 0.75, r * 0.75); ctx.moveTo(ix + r * 0.75, -r * 0.75); ctx.lineTo(ix - r * 0.75, r * 0.75); }
      ctx.stroke();
    }
    ctx.fillStyle = o.st ? '#ffffff' : '#44546a'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(o.text, tx, 0.5);
    ctx.restore();
  }
  function kDrawCard(ctx, x, y, kq, o) {
    var ga = ctx.globalAlpha, W = o.w, H = o.h, g = o.g || 0, fs = o.fs;
    ctx.save(); ctx.translate(x, y); ctx.scale(1 + 0.07 * g, 1 + 0.07 * g);
    if (g > 0.02) { ctx.shadowColor = o.c; ctx.shadowBlur = 18 * g; } else { ctx.shadowColor = 'rgba(19,41,75,0.16)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 1; }
    ctx.fillStyle = '#ffffff'; kRoundRect(ctx, -W / 2, -H / 2, W, H, Math.min(W, H) * 0.22); ctx.fill();
    ctx.shadowColor = 'rgba(0,0,0,0)'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    ctx.globalAlpha = ga * (0.45 + 0.55 * Math.max(g, 0.25)); ctx.lineWidth = 1.2 + 1.3 * g; ctx.strokeStyle = o.c;
    kRoundRect(ctx, -W / 2, -H / 2, W, H, Math.min(W, H) * 0.22); ctx.stroke(); ctx.globalAlpha = ga;
    var r = H * 0.2, cy = -H / 2 + H * 0.08 + r;
    ctx.fillStyle = o.c; ctx.beginPath(); ctx.arc(0, cy, r, 0, 6.2832); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(1, r * 0.22); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (o.ic === 0) { [[-0.42, 0.12], [0, -0.22], [0.42, 0.12]].forEach(function (d) { ctx.beginPath(); ctx.arc(d[0] * r, cy + d[1] * r, r * 0.22, 0, 6.2832); ctx.fill(); }); }
    else if (o.ic === 1) { ctx.beginPath(); for (var k = 0; k < 10; k++) { var an = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? r * 0.27 : r * 0.62; ctx.lineTo(Math.cos(an) * rr, cy + Math.sin(an) * rr); } ctx.closePath(); ctx.fill(); }
    else if (o.ic === 2) { ctx.beginPath(); ctx.arc(0, cy, r * 0.5, 0.6, 5.2); ctx.stroke(); ctx.beginPath(); ctx.moveTo(r * 0.62, cy - r * 0.62); ctx.lineTo(r * 0.36, cy - r * 0.3); ctx.lineTo(r * 0.72, cy - r * 0.18); ctx.stroke(); }
    else { ctx.beginPath(); ctx.moveTo(0, cy - r * 0.62); ctx.quadraticCurveTo(r * 0.55, cy + r * 0.05, r * 0.42, cy + r * 0.28); ctx.arc(0, cy + r * 0.28, r * 0.42, 0, Math.PI); ctx.quadraticCurveTo(-r * 0.55, cy + r * 0.05, 0, cy - r * 0.62); ctx.fill(); }
    ctx.font = '700 ' + fs + 'px "IBM Plex Sans", system-ui, sans-serif'; ctx.fillStyle = '#1f2d3d'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    var words = o.name.split(' '), ty = cy + r + fs * 0.95;
    if (words.length > 1 && ctx.measureText(o.name).width > W - 6) { ctx.fillText(words[0], 0, ty); ctx.fillText(words.slice(1).join(' '), 0, ty + fs * 1.05); }
    else ctx.fillText(o.name, 0, ty + fs * 0.45);
    if (o.n > 0) {
      var br = Math.max(5.5, fs * 0.8), bx = W / 2 - br * 0.55, by = -H / 2 + br * 0.55;
      ctx.fillStyle = o.c; ctx.beginPath(); ctx.arc(bx, by, br, 0, 6.2832); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.font = '700 ' + Math.round(br * 1.05) + 'px "IBM Plex Sans", system-ui, sans-serif'; ctx.fillText(o.n > 99 ? '99+' : String(o.n), bx, by + 0.5);
    }
    ctx.restore();
  }

  // hair falling over the forehead, drawn over a face of radius size; v picks the fringe
  function kDrawFringe(ctx, x, y, kq, o) {
    var R = o.size * kq, v = o.v || 0;
    if (!(R > 1)) return;
    ctx.save(); ctx.translate(x, y);
    ctx.beginPath(); ctx.arc(0, 0, R * 1.04, 0, 6.2832); ctx.clip();
    ctx.fillStyle = o.c || '#14151a';
    ctx.beginPath();
    if (v === 1) {
      // straight, blunt bangs
      ctx.moveTo(-R * 1.1, R * 0.25); ctx.lineTo(-R * 1.1, -R * 1.2); ctx.lineTo(R * 1.1, -R * 1.2); ctx.lineTo(R * 1.1, R * 0.25);
      ctx.lineTo(R * 0.86, R * 0.25); ctx.lineTo(R * 0.8, -R * 0.24); ctx.lineTo(-R * 0.8, -R * 0.24); ctx.lineTo(-R * 0.86, R * 0.25);
    } else if (v === 2) {
      // side-swept across the forehead
      ctx.moveTo(-R * 1.1, R * 0.0); ctx.lineTo(-R * 1.1, -R * 1.2); ctx.lineTo(R * 1.1, -R * 1.2); ctx.lineTo(R * 1.1, -R * 0.05);
      ctx.quadraticCurveTo(R * 0.6, -R * 0.2, R * 0.2, -R * 0.12); ctx.quadraticCurveTo(-R * 0.35, -R * 0.02, -R * 0.78, -R * 0.42); ctx.lineTo(-R * 0.92, R * 0.05);
    } else if (v === 3) {
      // curtain bangs parted in the middle
      ctx.moveTo(-R * 1.1, R * 0.3); ctx.lineTo(-R * 1.1, -R * 1.2); ctx.lineTo(R * 1.1, -R * 1.2); ctx.lineTo(R * 1.1, R * 0.3);
      ctx.lineTo(R * 0.9, R * 0.28); ctx.quadraticCurveTo(R * 0.72, -R * 0.2, R * 0.06, -R * 0.52); ctx.lineTo(-R * 0.06, -R * 0.52);
      ctx.quadraticCurveTo(-R * 0.72, -R * 0.2, -R * 0.9, R * 0.28);
    } else {
      // short and choppy
      ctx.moveTo(-R * 1.1, R * 0.05); ctx.lineTo(-R * 1.1, -R * 1.2); ctx.lineTo(R * 1.1, -R * 1.2); ctx.lineTo(R * 1.1, -R * 0.12);
      ctx.lineTo(R * 0.76, -R * 0.4); ctx.lineTo(R * 0.52, -R * 0.2); ctx.lineTo(R * 0.3, -R * 0.46); ctx.lineTo(R * 0.06, -R * 0.12);
      ctx.lineTo(-R * 0.2, -R * 0.42); ctx.lineTo(-R * 0.46, -R * 0.02); ctx.lineTo(-R * 0.7, -R * 0.26); ctx.lineTo(-R * 0.88, R * 0.14);
    }
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.2)'; ctx.lineWidth = Math.max(0.8, R * 0.1); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(-R * 0.05, -R * 0.1, R * 0.8, 3.8, 4.55); ctx.stroke();
    ctx.restore();
  }
  // a headscarf that frames the face and drapes over the shoulders, drawn just behind a face of radius size
  function kDrawScarf(ctx, x, y, kq, o) {
    var R = o.size * kq;
    if (!(R > 1)) return;
    ctx.save(); ctx.translate(x, y); ctx.fillStyle = o.c;
    ctx.beginPath(); ctx.arc(0, -R * 0.08, R * 1.32, 0, 6.2832); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-R * 1.05, R * 0.55); ctx.quadraticCurveTo(0, R * 1.95, R * 1.05, R * 0.55); ctx.lineTo(R * 0.6, R * 1.25); ctx.lineTo(-R * 0.6, R * 1.25); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = Math.max(0.7, R * 0.12);
    ctx.beginPath(); ctx.arc(0, -R * 0.08, R * 1.12, 3.6, 5.8); ctx.stroke();
    ctx.restore();
  }
  // a head of short curls
  function kCurls(it, p, R, col, zb) {
    var off = [[0, 0.045, 0], [-0.03, 0.035, 0], [0.03, 0.035, 0], [-0.045, 0.012, -0.01], [0.045, 0.012, -0.01], [0, 0.03, -0.02]];
    for (var i = 0; i < off.length; i++) it.push({ k: 'pt', zb: (zb || -0.05) - i * 0.001, p: [p[0] + off[i][0] * R / 5, p[1] + off[i][1] * R / 5, p[2] + off[i][2] - 0.012], r: R * 0.46, pal: P3(col) });
  }
  function kDrawMeter(ctx, x, y, kq, o) {
    var W = o.w || 36, H = o.h || 7;
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = 'rgba(140,160,190,0.3)'; kRoundRect(ctx, -W / 2, -H / 2, W, H, H / 2); ctx.fill();
    ctx.fillStyle = o.c; kRoundRect(ctx, -W / 2, -H / 2, Math.max(H, W * clamp(o.v, 0, 1)), H, H / 2); ctx.fill();
    if (o.best) {
      var R = H * 0.95, bx = W / 2 + R + 3;
      ctx.fillStyle = o.c; ctx.beginPath(); ctx.arc(bx, 0, R, 0, 6.2832); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(1.1, R * 0.26); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(bx - R * 0.45, 0); ctx.lineTo(bx - R * 0.1, R * 0.36); ctx.lineTo(bx + R * 0.48, -R * 0.32); ctx.stroke();
    }
    ctx.restore();
  }
  function kDrawHeart(ctx, x, y, kq, o) {
    var s = o.size;
    if (!(o.al > 0.01) || !(s > 0.5)) return;
    ctx.save(); ctx.globalAlpha *= Math.min(1, o.al); ctx.translate(x, y); ctx.fillStyle = o.c;
    ctx.beginPath(); ctx.moveTo(0, s * 0.38);
    ctx.bezierCurveTo(-s * 1.15, -s * 0.35, -s * 0.45, -s * 1.08, 0, -s * 0.42);
    ctx.bezierCurveTo(s * 0.45, -s * 1.08, s * 1.15, -s * 0.35, 0, s * 0.38);
    ctx.fill(); ctx.restore();
  }
  // a small mortarboard sitting on a head of radius size
  function kDrawCap(ctx, x, y, kq, o) {
    var R = o.size * kq;
    if (!(R > 1)) return;
    ctx.save(); ctx.translate(x, y - R * 0.98);
    ctx.fillStyle = '#1f2633';
    ctx.fillRect(-R * 0.55, -R * 0.05, R * 1.1, R * 0.42);
    ctx.beginPath(); ctx.moveTo(-R * 1.3, 0); ctx.lineTo(0, -R * 0.44); ctx.lineTo(R * 1.3, 0); ctx.lineTo(0, R * 0.44); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = o.c || '#e9a23b'; ctx.lineWidth = Math.max(0.8, R * 0.16); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(R * 1.0, R * 0.12); ctx.lineTo(R * 1.0, R * 0.72); ctx.stroke();
    ctx.restore();
  }

  // a head with a hairstyle: short, long, bun, curly or a headscarf, plus a fringe
  function kHead(it, p, R, P, extra) {
    var Rw = R / 90, look = P.look || 'short', hair = P.hair || '#2a2320';
    if (look === 'scarf') it.push({ k: 'sprite', zb: -0.06, p: p, size: R, c: P.scarf || '#7a4fb0', draw: kDrawScarf });
    else if (look === 'curly') kCurls(it, p, R, hair, -0.05);
    else {
      if (look === 'long') it.push({ k: 'pt', zb: -0.06, p: [p[0], p[1] - 0.25 * Rw, p[2] - 0.02], r: R * 1.32, pal: P3(hair) });
      it.push({ k: 'pt', zb: -0.055, p: [p[0], p[1] + 0.4 * Rw, p[2] - 0.015], r: R * 1.06, pal: P3(hair) });
      if (look === 'bun') it.push({ k: 'pt', zb: -0.07, p: [p[0], p[1] + 1.5 * Rw, p[2] - 0.02], r: R * 0.52, pal: P3(hair) });
    }
    var face = { k: 'pt', p: p, r: R, pal: P3(P.skin || '#eac1a0'), style: 'face' };
    if (extra) { face.id = extra.id; face.label = extra.label; }
    it.push(face);
    if (look !== 'scarf' && look !== 'curly') it.push({ k: 'sprite', zb: 0.01, p: p, size: R, c: hair, v: P.fringe || 0, draw: kDrawFringe });
  }

  /* ------------------------------------------------------------------ scenes, About */
  function scatterSample(r) {
    var a = (r() - 0.5) * 0.9, b = (r() - 0.5) * 0.7, c = (r() - 0.5) * 0.2, pts = [];
    for (var i = 0; i < 22; i++) {
      var x = r() * 1.8 - 0.9, z = r() * 1.8 - 0.9;
      pts.push([x, clamp(a * x + b * z + c + gauss(r) * 0.18, -0.9, 0.9), z]);
    }
    return { pts: pts, coef: [a, b, c] };
  }
  function scatterNow(s, t) {
    var k = tweenK(s, t);
    return {
      pts: s.p1.map(function (p, i) { var q = s.p0[i]; return [lerp(q[0], p[0], k), lerp(q[1], p[1], k), lerp(q[2], p[2], k)]; }),
      coef: [lerp(s.c0[0], s.c1[0], k), lerp(s.c0[1], s.c1[1], k), lerp(s.c0[2], s.c1[2], k)]
    };
  }
  function histSample(r) {
    var rows = [];
    for (var k = 0; k < 2; k++) {
      var bins = [0, 0, 0, 0, 0, 0, 0], mu = (r() - 0.5) * 1.3, sd = 0.75 + r() * 0.5;
      for (var i = 0; i < 90; i++) {
        var b = Math.floor((mu + gauss(r) * sd + 3) / 6 * 7);
        if (b >= 0 && b < 7) bins[b]++;
      }
      var mx = Math.max.apply(null, bins) || 1;
      rows.push(bins.map(function (n) { return 0.08 + 1.25 * n / mx; }));
    }
    return rows;
  }
  function histNow(s, t) {
    var k = tweenK(s, t);
    return s.h1.map(function (row, i) { return row.map(function (h, j) { return lerp(s.h0[i][j], h, k); }); });
  }
  function boxSample(r) {
    var out = [];
    for (var k = 0; k < 3; k++) {
      var mu = (r() - 0.5) * 0.4, sd = 0.26 + r() * 0.16, v = [];
      for (var i = 0; i < 40; i++) v.push(mu + gauss(r) * sd);
      v.sort(function (a, b) { return a - b; });
      var q = function (p) { var x = (v.length - 1) * p, lo = Math.floor(x); return lerp(v[lo], v[Math.ceil(x)], x - lo); };
      var q1 = q(0.25), q2 = q(0.5), q3 = q(0.75), iqr = q3 - q1;
      var lo = Math.max(v[0], q1 - 1.5 * iqr), hi = Math.min(v[v.length - 1], q3 + 1.5 * iqr);
      out.push({
        v: [clamp(lo, -0.95, 0.95), q1, q2, q3, clamp(hi, -0.95, 0.95)],
        o: v.filter(function (x) { return (x < lo || x > hi) && Math.abs(x) < 0.98; }).slice(0, 2)
      });
    }
    return out;
  }
  function boxNow(s, t) {
    var k = tweenK(s, t);
    return s.b1.map(function (b, i) { return b.v.map(function (x, j) { return lerp(s.b0[i].v[j], x, k); }); });
  }
  function fib(n, R) {
    var pts = [], g = Math.PI * (3 - Math.sqrt(5));
    for (var i = 0; i < n; i++) {
      var y = 1 - (i / (n - 1)) * 2, rad = Math.sqrt(1 - y * y), th = g * i;
      pts.push([Math.cos(th) * rad * R, y * R * 0.85, Math.sin(th) * rad * R]);
    }
    return pts;
  }
  function waveFrom(s, start, t) {
    var lv = {}, q = [start];
    lv[start] = 0;
    while (q.length) {
      var u = q.shift();
      for (var k = 0; k < s.adj[u].length; k++) { var v = s.adj[u][k]; if (lv[v] == null) { lv[v] = lv[u] + 1; q.push(v); } }
    }
    s.wave = { t0: t, lv: lv };
  }
  function treePath(s, t) {
    var n = 0, nodes = [0];
    while (s.kids[n] && s.kids[n].length) { n = s.kids[n][Math.floor(Math.random() * s.kids[n].length)]; nodes.push(n); }
    s.path = { t0: t, nodes: nodes };
  }

  /* ------------------------------------------------------------------ data from the CV */
  var MILESTONES = [
    ['2017', 'High school, mathematics and physics'],
    ['2020', 'BSc Industrial Engineering, Amirkabir'],
    ['2023', 'Data analyst at Tanin Print'],
    ['2024', 'BSc thesis on customer satisfaction in skincare, with LSTM and BERT sentiment models on Sephora reviews'],
    ['2025', 'MSc Data Science at LSE'],
    ['2025', 'Teaching assistant at K. N. Toosi'],
    ['2025', 'Data science researcher at Trilemma, my MSc capstone project run jointly with LSE'],
    ['2026', 'Research assistant, LSE Statistics'],
    ['2026', 'Graduated from the LSE MSc with Distinction']
  ];
  var ROLES = [
    ['2023 to 2025', 'Data analyst, Tanin Print'],
    ['2025 to 2026', 'Data science researcher, Trilemma (MSc capstone with LSE)'],
    ['2026 onwards', 'Research assistant, LSE Statistics']
  ];
  var TEAMS = [
    ['Team 1', 'Reddit sentiment and stock prediction'],
    ['Team 2', 'Market efficiency in sports betting'],
    ['Team 3', 'Market reaction to central bank announcements']
  ];
  var STEP_LABELS = { 1: ['Sep 2025', 'TA, Entrepreneurship and Business Planning'], 3: ['Jan 2026', 'TA, Stochastic Processes (graduate)'] };
  var SKILLS = ['Statistical methods', 'Programming', 'Modelling and machine learning', 'Model evaluation',
    'Analytics and reporting', 'Data engineering', 'Big data and cloud', 'Visualisation and communication',
    'Soft skills', 'Certifications', 'AI products and design'];
  var SKILL_C = ['#3a9aa8', '#4f86d1', '#d9822b', '#2f9a6f', '#c98f12', '#d0694f', '#3d93c9', '#0f8b8d', '#5f9a3f', '#c4454f', '#7a5fd0'];
  var SKILL_N = [12, 6, 13, 10, 9, 7, 5, 10, 14, 10, 8];

  /* ------------------------------------------------------------------ scene definitions */
  var SCENES = {
    scatter: {
      yaw: -0.7, pitch: 0.36, sway: 0.28, spanX: 3.15, spanY: 3.05,
      init: function (s) {
        s.r = rng(7);
        var f = scatterSample(s.r);
        s.p0 = s.p1 = f.pts; s.c0 = s.c1 = f.coef; s.t0 = null;
      },
      click: function (s, e) {
        var cur = scatterNow(s, e.t), nx = scatterSample(s.r);
        s.p0 = cur.pts; s.c0 = cur.coef; s.p1 = nx.pts; s.c1 = nx.coef; s.t0 = e.t;
      },
      build: function (s, api) {
        var cur = scatterNow(s, api.t), cf = cur.coef, it = [], g, i;
        function Y(x, z) { return cf[0] * x + cf[1] * z + cf[2]; }
        var up = api.v.N([-cf[0], 1, -cf[1]])[2] > 0;
        var o = [-1.05, -1.0, -1.05];
        it.push({ k: 'ln', layer: 0, a: o, b: [1.05, -1.0, -1.05], col: rgba(LINE, 0.85) });
        it.push({ k: 'ln', layer: 0, a: o, b: [-1.05, 1.0, -1.05], col: rgba(LINE, 0.85) });
        it.push({ k: 'ln', layer: 0, a: o, b: [-1.05, -1.0, 1.05], col: rgba(LINE, 0.85) });
        it.push({ k: 'poly', layer: 2, pts: [[-1, Y(-1, -1), -1], [1, Y(1, -1), -1], [1, Y(1, 1), 1], [-1, Y(-1, 1), 1]], fill: 'rgba(184,224,230,0.32)', stroke: 'rgba(90,163,174,0.5)' });
        for (g = -0.5; g < 0.6; g += 0.5) {
          it.push({ k: 'ln', layer: 2, a: [g, Y(g, -1), -1], b: [g, Y(g, 1), 1], col: 'rgba(90,163,174,0.3)' });
          it.push({ k: 'ln', layer: 2, a: [-1, Y(-1, g), g], b: [1, Y(1, g), g], col: 'rgba(90,163,174,0.3)' });
        }
        for (i = 0; i < cur.pts.length; i++) {
          var p = cur.pts[i], py = Y(p[0], p[2]), L = ((p[1] >= py) === up) ? 3 : 1;
          it.push({ k: 'ln', layer: L, a: p, b: [p[0], py, p[2]], col: 'rgba(104,144,170,0.42)' });
          it.push({ k: 'pt', layer: L, p: p, r: 3.6, c: CYC(i), a: pulse(api, i, 0.55) });
        }
        return it;
      }
    },

    hist: {
      yaw: -0.62, pitch: 0.4, sway: 0.28, phase: 1.1, spanX: 2.95, spanY: 2.75, offY: 0.02,
      init: function (s) { s.r = rng(11); s.h1 = histSample(s.r); s.h0 = s.h1; s.t0 = null; },
      click: function (s, e) { s.h0 = histNow(s, e.t); s.h1 = histSample(s.r); s.t0 = e.t; },
      build: function (s, api) {
        var H = histNow(s, api.t), it = [], floor = -0.72;
        for (var k = 0; k < 2; k++) {
          var z0 = k === 0 ? -0.42 : 0.06;
          for (var i = 0; i < 7; i++) {
            var g = REDUCED ? 1 : backOut((api.age - i * 70 - k * 140) / 900);
            var x0 = -1.12 + i * 0.32, h = Math.max(0.015, H[k][i] * g);
            it.push({ k: 'box', min: [x0, floor, z0], max: [x0 + 0.26, floor + h, z0 + 0.32], c: CYC(i + k * 3), a: REDUCED ? 0.95 : 0.82 + 0.18 * pulse(api, i + k * 3, 0) });
          }
        }
        it.push({ k: 'ln', layer: 0, a: [-1.25, floor, -0.5], b: [1.15, floor, -0.5], col: rgba(LINE, 0.9) });
        it.push({ k: 'ln', layer: 0, a: [-1.25, floor, 0.46], b: [1.15, floor, 0.46], col: rgba(LINE, 0.9) });
        return it;
      }
    },

    network: {
      yaw: 0, pitch: 0.3, spin: 0.00022, sway: 0, spanX: 2.45, spanY: 2.3,
      init: function (s) {
        s.n = fib(12, 0.95); s.e = [];
        var seen = {}, i, k;
        for (i = 0; i < 12; i++) {
          var near = [];
          for (var j = 0; j < 12; j++) {
            if (j === i) continue;
            var dx = s.n[j][0] - s.n[i][0], dy = s.n[j][1] - s.n[i][1], dz = s.n[j][2] - s.n[i][2];
            near.push({ j: j, d: dx * dx + dy * dy + dz * dz });
          }
          near.sort(function (a, b) { return a.d - b.d; });
          for (k = 0; k < 2; k++) {
            var key = Math.min(i, near[k].j) + '-' + Math.max(i, near[k].j);
            if (!seen[key]) { seen[key] = 1; s.e.push([i, near[k].j]); }
          }
        }
        s.adj = s.n.map(function () { return []; });
        s.e.forEach(function (e) { s.adj[e[0]].push(e[1]); s.adj[e[1]].push(e[0]); });
        s.wave = null;
      },
      click: function (s, e) { waveFrom(s, e.hit != null ? e.hit : Math.floor(Math.random() * 12), e.t); },
      build: function (s, api) {
        if (!REDUCED && api.age > 1600 && (!s.wave || api.t - s.wave.t0 > 4600)) waveFrom(s, Math.floor(Math.random() * 12), api.t);
        var it = [], lv = s.wave ? s.wave.lv : null, el = s.wave ? (api.t - s.wave.t0) / 260 : -99;
        function glow(i) { if (!lv || lv[i] == null) return 0; var d = el - lv[i]; return Math.exp(-d * d * 1.1); }
        for (var k = 0; k < s.e.length; k++) {
          var a = s.e[k][0], b = s.e[k][1], g = Math.min(glow(a), glow(b));
          it.push({ k: 'ln', a: s.n[a], b: s.n[b], col: rgba(mix(LINE, NAVY, g * 0.55), 0.75 + 0.2 * g), w: 1 + g * 0.6 });
        }
        for (var i = 0; i < s.n.length; i++) {
          it.push({ k: 'pt', p: s.n[i], r: 4.4, c: CYC(i), a: pulse(api, i, 0.6), hl: glow(i), id: i });
        }
        return it;
      }
    },

    box: {
      yaw: -0.5, pitch: 0.3, sway: 0.3, phase: 2.2, spanX: 2.25, spanY: 2.2,
      init: function (s) { s.r = rng(19); s.b1 = boxSample(s.r); s.b0 = s.b1; s.t0 = null; },
      click: function (s, e) {
        var cur = boxNow(s, e.t);
        s.b0 = cur.map(function (v) { return { v: v }; });
        s.b1 = boxSample(s.r); s.t0 = e.t;
      },
      build: function (s, api) {
        var B = boxNow(s, api.t), it = [];
        for (var k = 0; k < 3; k++) {
          var x = -0.78 + k * 0.78, w = 0.19, v = B[k], col = CYC(k), dp = PAL[col].deep;
          var g = REDUCED ? 1 : backOut((api.age - k * 150) / 900), m = v[2];
          var sc = function (y) { return lerp(m, y, g); };
          it.push({ k: 'box', min: [x - w, sc(v[1]), -w], max: [x + w, m, w], c: col, a: 0.95 });
          it.push({ k: 'box', min: [x - w, m, -w], max: [x + w, sc(v[3]), w], c: col, a: 0.72 });
          it.push({ k: 'ln', a: [x, sc(v[0]), 0], b: [x, sc(v[1]), 0], col: rgba(dp, 0.75) });
          it.push({ k: 'ln', a: [x, sc(v[3]), 0], b: [x, sc(v[4]), 0], col: rgba(dp, 0.75) });
          it.push({ k: 'ln', a: [x - 0.1, sc(v[0]), 0], b: [x + 0.1, sc(v[0]), 0], col: rgba(dp, 0.75) });
          it.push({ k: 'ln', a: [x - 0.1, sc(v[4]), 0], b: [x + 0.1, sc(v[4]), 0], col: rgba(dp, 0.75) });
          var outl = s.b1[k].o || [];
          for (var j = 0; j < outl.length; j++) it.push({ k: 'pt', p: [x + (j ? 0.06 : -0.06), outl[j], 0], r: 2.4, c: col, a: 0.9 * tweenK(s, api.t) });
        }
        return it;
      }
    },

    tree: {
      yaw: 0.3, pitch: 0.26, spin: 0.00018, sway: 0, spanX: 2.75, spanY: 2.8, offY: -0.02,
      init: function (s) {
        var N = [[0, 0.85, 0]], E = [], kids = [[]];
        for (var i = 0; i < 3; i++) {
          var th = i * 2.0944, id = N.length;
          N.push([Math.cos(th) * 0.6, 0.05, Math.sin(th) * 0.6]); E.push([0, id]); kids[0].push(id); kids[id] = [];
          for (var j = 0; j < 2; j++) {
            var t2 = th + (j ? 0.55 : -0.55), lid = N.length;
            N.push([Math.cos(t2) * 1.0, -0.78, Math.sin(t2) * 1.0]); E.push([id, lid]); kids[id].push(lid); kids[lid] = [];
          }
        }
        s.N = N; s.E = E; s.kids = kids; s.path = null;
      },
      click: function (s, e) { treePath(s, e.t); },
      build: function (s, api) {
        if (!REDUCED && api.age > 1200 && (!s.path || api.t - s.path.t0 > 3600)) treePath(s, api.t);
        var it = [], P = s.path, el = P ? api.t - P.t0 : -1;
        function on(node) {
          if (!P) return 0;
          var k = P.nodes.indexOf(node);
          if (k < 0) return 0;
          var d = el - k * 260;
          return d < 0 ? 0 : (d < 1900 ? Math.min(1, d / 160) : Math.max(0, 1 - (d - 1900) / 600));
        }
        for (var k = 0; k < s.E.length; k++) {
          var a = s.E[k][0], b = s.E[k][1], g = Math.min(on(a), on(b));
          it.push({ k: 'ln', a: s.N[a], b: s.N[b], col: rgba(mix(LINE, NAVY, g * 0.55), 0.85 + 0.1 * g), w: 1 + g * 0.7 });
        }
        for (var i = 0; i < s.N.length; i++) {
          it.push({ k: 'pt', p: s.N[i], r: i === 0 ? 5.6 : (i % 3 === 1 ? 4.8 : 4.2), c: CYC(i), a: pulse(api, i, 0.6), hl: on(i), id: i });
        }
        return it;
      }
    },

    /* ---------------------------------------------------------------- CV */
    timeline: {
      yaw: -0.12, pitch: 0.38, sway: 0.035, swaySpeed: 0.00028, spanX: 5.7, spanY: 1.32, offY: 0.08, dist: 7, hoverYaw: 0.1, hoverPitch: 0.06,
      build: function (s, api) {
        var it = [], N = 96, W = 0.16, i;
        function C(u) { return [lerp(-2.6, 2.6, u), 0.2 * Math.sin(u * Math.PI * 4.5 + 0.4), 0]; }
        var reveal = REDUCED ? 1 : ease(api.age / 1500);
        for (i = 0; i < N; i++) {
          var u0 = i / N, u1 = Math.min((i + 1) / N, reveal);
          if (u0 >= reveal) break;
          var a = C(u0), b = C(u1);
          var col = cmap([PAL.teal.base, PAL.sky.base, PAL.blue.base, PAL.amber.base], u0);
          it.push({ k: 'poly', pts: [[a[0], a[1], -W], [b[0], b[1], -W], [b[0], b[1], W], [a[0], a[1], W]], fill: rgba(col, 0.92), stroke: rgba(mix(col, INK_SOFT, 0.3), 0.25), sw: 0.6 });
        }
        for (var gx = -2.5; gx < 2.55; gx += 0.25) {
          for (var gz = -0.2; gz < 0.25; gz += 0.2) it.push({ k: 'pt', layer: 0, p: [gx, -0.46, gz], r: 1.1, c: 'blue', a: 0.5, flat: true });
        }
        var active = REDUCED ? -1 : Math.floor(api.t / 1500) % MILESTONES.length;
        for (var m = 0; m < MILESTONES.length; m++) {
          var u = 0.04 + m * (0.92 / (MILESTONES.length - 1));
          if (u > reveal + 0.001) continue;
          var c = C(u), p = [c[0], c[1] + 0.03, c[2]];
          it.push({ k: 'pt', layer: 3, p: [p[0], p[1] + 0.04, p[2]], r: 5.2, c: CYC(m), a: 0.97, id: m, label: MILESTONES[m], hl: m === active ? 1 : 0 });
          if (m === 0 || MILESTONES[m][0] !== MILESTONES[m - 1][0]) {
            it.push({ k: 'txt', layer: 4, p: [p[0], p[1] + 0.27, p[2]], text: MILESTONES[m][0], a: 0.9 });
          }
        }
        return it;
      }
    },

    experience: {
      pitch: 0.72, spanX: 3.0, spanY: 2.6,
      init: function (s) { s.t0 = null; s.l0 = null; },
      click: function (s, e) { s.t0 = e.t; },
      build: function (s, api) {
        var it = [], base = s.t0 != null ? api.t - s.t0 : api.age, floor = -0.62, t = REDUCED ? 0 : api.t, r, i;
        kStage(it, -1.2, 1.15, -0.82, 0.74, floor);
        // a little skyline, one street per role, with windows that light up
        for (r = 0; r < 3; r++) {
          for (i = 0; i < 4; i++) {
            var h = 0.3 + 0.2 * r + 0.16 * i, g = REDUCED ? 1 : backOut((base - (r * 4 + i) * 60) / 800), x0 = -0.95 + i * 0.5, z0 = 0.24 - r * 0.42, hh = Math.max(0.01, h * g);
            it.push({ k: 'box', min: [x0, floor, z0], max: [x0 + 0.34, floor + hh, z0 + 0.3], c: CYC(r), a: 0.97, id: 'r' + r, label: ROLES[r] });
            if (g > 0.95) for (var wy = floor + 0.1; wy < floor + hh - 0.06; wy += 0.13) {
              for (var wx = 0; wx < 2; wx++) {
                var tw = REDUCED ? 0.8 : 0.35 + 0.65 * Math.max(0, Math.sin(t * 0.002 + r * 2.1 + i * 1.3 + wy * 9 + wx * 2.7));
                it.push({ k: 'pt', layer: 2, p: [x0 + 0.1 + wx * 0.14, wy, z0 + 0.302], r: 1.6, pal: P3('#fff1b8'), a: tw, flat: true });
              }
            }
          }
        }
        // and a spark that walks through them, from the first role to the latest
        if (!REDUCED) {
          var P = [[-1.08, floor + 0.02, -0.66], [1.02, floor + 0.02, -0.66], [1.02, floor + 0.02, -0.24], [-1.08, floor + 0.02, -0.24], [-1.08, floor + 0.02, 0.18], [1.02, floor + 0.02, 0.18], [1.02, floor + 0.02, 0.64]];
          var u = (api.t * 0.00012) % 1, seg = u * (P.length - 1), si = Math.floor(seg), head = lerp3(P[si], P[si + 1], seg - si), trail = [];
          for (var q = 0; q <= 10; q++) { var uq = Math.max(0, u - 0.08 * (1 - q / 10)), sq = uq * (P.length - 1), sqi = Math.floor(sq); trail.push(lerp3(P[sqi], P[Math.min(P.length - 1, sqi + 1)], sq - sqi)); }
          kBeam(it, trail, '#7fd1ff', 0.8, 1.6, 3);
          it.push({ k: 'pt', layer: 4, p: head, r: 3.2, pal: P3('#bfe7ff'), hl: 0.8 });
        }
        return it;
      }
    },

    volunteer: {
      yaw: 0, pitch: 0.36, spin: 0.00016, sway: 0, spanX: 2.7, spanY: 1.75,
      init: function (s) {
        var N = [[0, 0, 0]], E = [], r = rng(5);
        s.hubs = [];
        for (var k = 0; k < 3; k++) {
          var th = k * 2.0944 + 0.3, hub = [Math.cos(th) * 0.72, [0.18, -0.12, 0.06][k], Math.sin(th) * 0.72], hid = N.length;
          N.push(hub); E.push([0, hid, 1]); s.hubs.push(hid);
          for (var j = 0; j < 3; j++) {
            var a = th + (j - 1) * 0.75, sid = N.length;
            N.push([hub[0] + Math.cos(a) * 0.36, hub[1] + (r() - 0.5) * 0.3, hub[2] + Math.sin(a) * 0.36]);
            E.push([hid, sid, 0]);
          }
        }
        s.N = N; s.E = E; s.wave = null;
      },
      click: function (s, e) { s.wave = { t0: e.t }; },
      build: function (s, api) {
        if (!REDUCED && api.age > 1500 && (!s.wave || api.t - s.wave.t0 > 5200)) s.wave = { t0: api.t };
        var el = s.wave ? (api.t - s.wave.t0) / 420 : -9, it = [];
        function lvl(i) { return i === 0 ? 0 : (s.hubs.indexOf(i) >= 0 ? 1 : 2); }
        function glow(i) { var d = el - lvl(i); return Math.exp(-d * d * 1.4); }
        for (var k = 0; k < s.E.length; k++) {
          var e = s.E[k], g = glow(e[1]);
          it.push({ k: 'ln', a: s.N[e[0]], b: s.N[e[1]], col: rgba(mix(LINE, NAVY, g * 0.5), 0.7 + 0.25 * g), w: (e[2] ? 1.4 : 1) + g * 0.6 });
        }
        for (var i = 0; i < s.N.length; i++) {
          var L = lvl(i), hubIx = s.hubs.indexOf(i);
          var lab = i === 0 ? ['LSESU Data Science Society', 'Technical consultant, three teams and nine students'] : (L === 1 ? TEAMS[hubIx] : null);
          var col = L === 0 ? 'navy' : CYC((L === 1 ? hubIx : Math.floor((i - 1) / 4)));
          it.push({ k: 'pt', p: s.N[i], r: L === 0 ? 6.5 : (L === 1 ? 5 : 3.6), c: col, a: L === 2 ? pulse(api, i, 0.55) : 0.96, hl: glow(i), id: lab ? i : null, label: lab });
        }
        return it;
      }
    },

    teaching: {
      yaw: -0.5, pitch: 0.38, sway: 0.16, spanX: 3.75, spanY: 2.7, offY: -0.02, hoverYaw: 0.55, hoverPitch: 0.22,
      init: function (s) { s.b0 = null; },
      show: function (s, e) { s.b0 = e.t; },
      build: function (s, api) {
        var it = [], floor = -0.7, top = [], cx = [], i;
        it.push({ k: 'poly', layer: 0, pts: [[-1.7, floor, -0.45], [1.68, floor, -0.45], [1.68, floor, 0.45], [-1.7, floor, 0.45]], fill: 'rgba(217,227,238,0.35)', stroke: rgba(LINE, 0.8) });
        for (i = 0; i < 5; i++) {
          var x0 = -1.55 + i * 0.62, h = 0.22 * (i + 1);
          cx.push(x0 + 0.29); top.push(floor + h);
          var g = REDUCED ? 1 : backOut((api.age - i * 90) / 700);
          it.push({ k: 'box', min: [x0, floor, -0.32], max: [x0 + 0.58, floor + Math.max(0.01, h * g), 0.32], c: CYC(i), a: 0.96, id: STEP_LABELS[i] ? 's' + i : null, label: STEP_LABELS[i] || null });
          if (STEP_LABELS[i] && g > 0.97) {
            var fx = x0 + 0.1, fy = floor + h, fz = -0.2, col = PAL[CYC(i)].deep, wv = REDUCED ? 0 : Math.sin(api.t * 0.006 + i) * 0.02;
            it.push({ k: 'ln', layer: 2, a: [fx, fy, fz], b: [fx, fy + 0.34, fz], col: rgba(INK_SOFT, 0.85), w: 1.2 });
            it.push({ k: 'poly', layer: 2, pts: [[fx, fy + 0.34, fz], [fx + 0.21, fy + 0.29 + wv, fz], [fx, fy + 0.22, fz]], fill: rgba(col, 0.95), stroke: rgba(col, 1), sw: 0.6 });
            it.push({ k: 'txt', layer: 5, p: [fx + 0.1, fy + 0.46, fz], text: STEP_LABELS[i][0], size: 9.5, weight: 600, col: '#4b5c72' });
          }
        }
        if (!REDUCED && api.age > 900) {
          var T = (Math.max(0, api.t - (s.b0 || 0)) / 620) % 7, k = Math.floor(T), f = T - k, x, y, a = 1, R = 0.075;
          if (k < 4) { x = lerp(cx[k], cx[k + 1], f); y = lerp(top[k], top[k + 1], f) + 0.4 * 4 * f * (1 - f) + R; }
          else if (k < 6) { x = cx[4]; y = top[4] + R + 0.15 * Math.abs(Math.sin(f * Math.PI)); }
          else { x = cx[4]; y = top[4] + R; a = 1 - f; }
          it.push({ k: 'pt', layer: 3, p: [x, y, 0.05], r: 5.4, c: 'navy', a: a });
        }
        return it;
      }
    },

    publication: {
      yaw: 0, pitch: 0.42, spin: 0.0001, sway: 0, spanX: 3.0, spanY: 1.8,
      init: function (s) {
        var r = rng(42);
        s.m = [];
        for (var i = 0; i < 22; i++) {
          var rad = 0.4 + r() * 0.62;
          s.m.push({ inc: (r() - 0.5) * 0.9, node: r() * 6.283, rad: rad, sp: (0.00035 + r() * 0.0004) * (r() < 0.5 ? -1 : 1) / Math.sqrt(rad), ph: r() * 6.283, life: 2600 + r() * 3200, off: r() * 6000, c: CYC(i) });
        }
        s.recall = -1e9;
      },
      click: function (s, e) { s.recall = e.t; },
      build: function (s, api) {
        var it = [], t = api.t, rec = Math.exp(-Math.max(0, t - s.recall) / 900), center = [0, 0, 0];
        it.push({ k: 'pt', p: center, r: 7.5, c: 'navy', a: 0.96, id: 'calm', label: ['Jun 2026', 'CALM, presented at IEEE QPAIN'] });
        for (var i = 0; i < s.m.length; i++) {
          var m = s.m[i], th = m.ph + (REDUCED ? 0 : t * m.sp);
          var x = Math.cos(th) * m.rad, z = Math.sin(th) * m.rad;
          var y1 = -z * Math.sin(m.inc), z1 = z * Math.cos(m.inc);
          var cn = Math.cos(m.node), sn = Math.sin(m.node);
          var p = [x * cn + z1 * sn, y1 * 0.8, -x * sn + z1 * cn];
          var f = REDUCED ? 0.3 : ((t + m.off) % m.life) / m.life;
          var a = clamp(Math.exp(-3.2 * f) * 0.85 + 0.18 + rec * 0.85, 0, 1);
          it.push({ k: 'ln', a: center, b: p, col: rgba(LINE, a * 0.6) });
          it.push({ k: 'pt', p: p, r: 3 + 2.2 * a, c: m.c, a: a });
        }
        return it;
      }
    },

    skills: {
      pitch: 0.3, spanX: 3.2, spanY: 1.8,
      init: function (s) {
        var r = rng(9), n = SKILLS.length;
        s.H = []; s.S = []; s.dust = [];
        for (var i = 0; i < n; i++) {
          var th = i / n * 6.2832 - Math.PI / 2 + (r() - 0.5) * 0.25, rx = 1.02 + r() * 0.2, rz = 0.5 + r() * 0.12;
          s.H.push({ p: [Math.cos(th) * rx, (r() - 0.5) * 0.46, Math.sin(th) * rz], ph: r() * 6.28, c: SKILL_C[i] });
          for (var k = 0; k < SKILL_N[i]; k++) s.S.push({ h: i, rad: 0.1 + r() * 0.12, inc: (r() - 0.5) * 1.5, node: r() * 6.28, ph: r() * 6.28, sp: (0.0006 + r() * 0.0008) * (r() < 0.5 ? -1 : 1) });
        }
        for (var d = 0; d < 30; d++) s.dust.push({ p: [(r() - 0.5) * 2.8, (r() - 0.5) * 1.2, (r() - 0.5) * 1.4], sp: 0.00004 + r() * 0.00006, ph: r() });
        s.d0 = null;
      },
      click: function (s, e) { s.d0 = e.t; },
      build: function (s, api) {
        var it = [], t = REDUCED ? 0 : api.t, hv = api.hover, i, n = s.H.length;
        var burst = s.d0 != null && !REDUCED ? Math.exp(-Math.max(0, api.t - s.d0) / 700) : 0;
        var HP = s.H.map(function (h) { return [h.p[0], h.p[1] + (REDUCED ? 0 : Math.sin(t * 0.0012 + h.ph) * 0.06), h.p[2]]; });
        // the areas form a ring, with sparks running between neighbours
        for (i = 0; i < n; i++) {
          var A = HP[i], B = HP[(i + 1) % n], on = hv === i || hv === (i + 1) % n;
          it.push({ k: 'ln', a: A, b: B, col: on ? 'rgba(120,170,230,0.9)' : 'rgba(120,160,210,0.42)', w: on ? 1.6 : 1 });
          if (!REDUCED) { var f = (t * 0.00045 + i * 0.37) % 1; it.push({ k: 'pt', layer: 3, p: lerp3(A, B, f), r: 1.9, pal: palFrom(mix(hex(s.H[i].c), WHITE, 0.55)), a: Math.sin(f * Math.PI) }); }
        }
        // each skill is a small moon orbiting its area
        for (i = 0; i < s.S.length; i++) {
          var S = s.S[i], H = HP[S.h], hot = hv === S.h, R = S.rad * (1 + (hot ? 0.6 : 0) + 1.1 * burst), th = S.ph + t * S.sp * (hot ? 1.8 : 1);
          var x = Math.cos(th) * R, z = Math.sin(th) * R, y1 = -z * Math.sin(S.inc), z1 = z * Math.cos(S.inc), cn = Math.cos(S.node), sn = Math.sin(S.node);
          it.push({ k: 'pt', layer: 2, p: [H[0] + x * cn + z1 * sn, H[1] + y1, H[2] - x * sn + z1 * cn], r: hot ? 2.3 : 1.7, pal: palFrom(mix(hex(s.H[S.h].c), WHITE, 0.3)), a: hot ? 1 : 0.85 });
        }
        for (i = 0; i < n; i++) it.push({ k: 'pt', layer: 2, p: HP[i], r: 5.2 + (hv === i ? 1.6 : 0), pal: P3(s.H[i].c), hl: hv === i ? 0.8 : 0, id: i, label: SKILLS[i] });
        for (i = 0; i < s.dust.length; i++) {
          var dd = s.dust[i], yy = dd.p[1] + (REDUCED ? 0 : ((t * dd.sp + dd.ph) % 1) * 1.2);
          if (yy > 0.6) yy -= 1.2;
          it.push({ k: 'pt', layer: 0, p: [dd.p[0], yy, dd.p[2]], r: 1, pal: P3('#9fb3c8'), a: 0.35, flat: true });
        }
        return it;
      }
    },

    /* ---------------------------------------------------------------- Projects header chart */
    surface: {
      pitch: 0.5, spanX: 3.6, spanY: 2.6, offY: 0, hoverYaw: 0.5, hoverPitch: 0.16,
      init: function (s) { s.rhos = [0.6, -0.5, 0.15]; s.ri = 0; s.r0 = s.r1 = 0.6; s.t0 = null; s.drops = []; s.hit = {}; s.last = 0; s.rng = rng(5); },
      click: function (s, e) { s.r0 = lerp(s.r0, s.r1, tweenK(s, e.t)); s.ri = (s.ri + 1) % 3; s.r1 = s.rhos[s.ri]; s.t0 = e.t; },
      build: function (s, api) {
        var it = [], rho = lerp(s.r0, s.r1, tweenK(s, api.t)), n = 11, c = 0.24, half = (n - 1) / 2, floor = -0.62, H = [], mx = 0, i, j, t = api.t, SD = 0.55;
        var RAMP = ['#2b7a9e', '#2a9d8f', '#8ecae6', '#e6d6a6'].map(hex), sq = Math.sqrt(1 - rho * rho);
        for (i = 0; i < n; i++) {
          for (j = 0; j < n; j++) {
            var x = (i - half) * c / SD, z = (j - half) * c / SD, d = Math.exp(-(x * x - 2 * rho * x * z + z * z) / (1 - rho * rho) / 2);
            H.push(d); if (d > mx) mx = d;
          }
        }
        it.push({ k: 'pl', layer: 0, pts: [[-1.45, floor, -1.45], [1.45, floor, -1.45], [1.45, floor, 1.45], [-1.45, floor, 1.45]], closed: true, fill: 'rgba(236,243,249,0.95)', col: 'rgba(180,195,215,0.8)', w: 1 });
        [1, 2].forEach(function (kk, ki) {
          var pts = [];
          for (var a = 0; a <= 48; a++) { var th = a / 48 * 6.2832; pts.push([Math.cos(th) * kk * SD, floor, (rho * Math.cos(th) + sq * Math.sin(th)) * kk * SD]); }
          it.push({ k: 'pl', layer: 0, zb: 5 + ki, pts: pts, closed: true, col: ki ? 'rgba(42,157,143,0.45)' : 'rgba(42,157,143,0.8)', w: 1.2, dash: [4, 3] });
        });
        var mxs = [], mzs = [];
        for (i = 0; i <= 40; i++) { var u2 = -1.4 + i * 0.07, ph = Math.exp(-Math.pow(u2 / SD, 2) / 2); mxs.push([u2, floor + 0.85 * ph, -1.45]); mzs.push([-1.45, floor + 0.85 * ph, u2]); }
        it.push({ k: 'pl', layer: 0, zb: 8, pts: mxs, col: '#f4a261', w: 2 });
        if (!REDUCED && t - s.last > (api.hovering ? 45 : 110) && s.drops.length < 30) {
          s.last = t;
          var g1 = gauss(s.rng), g2 = gauss(s.rng), ci = Math.round(g1 * SD / c + half), cj = Math.round((rho * g1 + sq * g2) * SD / c + half);
          if (ci >= 0 && ci < n && cj >= 0 && cj < n) s.drops.push({ i: ci, j: cj, t: t });
        }
        s.drops = s.drops.filter(function (dp) { if (t - dp.t > 520) { s.hit[dp.i * n + dp.j] = t; return false; } return true; });
        var xc = (7.5 - half) * c;
        it.push({ k: 'poly', layer: 0, zb: 9, pts: [[xc, floor, -1.45], [xc, floor, 1.45], [xc, floor + 0.95, 1.45], [xc, floor + 0.95, -1.45]], fill: 'rgba(124,196,232,0.14)', stroke: 'rgba(60,140,190,0.45)', sw: 1 });
        for (i = 0; i < n; i++) {
          for (j = 0; j < n; j++) {
            var hgt = 1.25 * H[i * n + j] / mx + 0.03, ht = s.hit[i * n + j], bump = ht ? 0.09 * Math.exp(-(t - ht) / 240) : 0;
            var dist = Math.sqrt((i - half) * (i - half) + (j - half) * (j - half)), gr = REDUCED ? 1 : backOut((api.age - dist * 90) / 900);
            var col = cmap(RAMP, hgt / 1.28);
            if (i >= 8) col = mix(col, hex('#7cc4e8'), 0.55);
            var x0 = (i - half) * c - 0.1, z0 = (j - half) * c - 0.1;
            it.push({ k: 'box', min: [x0, floor, z0], max: [x0 + 0.2, floor + Math.max(0.01, (hgt + bump) * gr), z0 + 0.2], pal: palFrom(col), a: 0.97 });
          }
        }
        s.drops.forEach(function (dp) {
          var f = (t - dp.t) / 520, top = floor + 1.25 * H[dp.i * n + dp.j] / mx + 0.06;
          it.push({ k: 'pt', layer: 3, p: [(dp.i - half) * c, lerp(1.05, top, f * f), (dp.j - half) * c], r: 3.2, pal: P3('#ffffff'), a: 0.95 });
        });
        it.push({ k: 'txt', layer: 6, p: [xc + 0.4, floor + 1.02, -1.3], text: 'tail', size: 10, weight: 600, col: '#2b7a9e' });
        it.push({ k: 'txt', layer: 6, p: [-1.0, floor + 1.12, -1.35], text: '\u03C1 = ' + rho.toFixed(2), size: 11, weight: 700, col: '#1e4e79' });
        return it;
      }
    }
  };

  /* ------------------------------------------------------------------ one small 3D toy per project */
  function show0(s, e) { s.p0 = e.t; }
  function ecgY(q) {
    if (q < 0.38) return 0;
    if (q < 0.42) return 0.04 * Math.sin((q - 0.38) / 0.04 * Math.PI);
    if (q < 0.46) return 0;
    if (q < 0.48) return -0.05 * (q - 0.46) / 0.02;
    if (q < 0.5) return -0.05 + 0.37 * (q - 0.48) / 0.02;
    if (q < 0.53) return 0.32 - 0.44 * (q - 0.5) / 0.03;
    if (q < 0.56) return -0.12 + 0.12 * (q - 0.53) / 0.03;
    if (q < 0.62) return 0;
    if (q < 0.72) return 0.07 * Math.sin((q - 0.62) / 0.1 * Math.PI);
    return 0;
  }
  /* ------------------------------------------------------------------ little drawings used by the project toys */
  function v3norm(v) { var m = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]) || 1; return [v[0] / m, v[1] / m, v[2] / m]; }
  function v3cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function airplane(pos, dir, s, tail, alpha) {
    var f = v3norm(dir), r = v3cross(f, [0, 1, 0]);
    if (Math.abs(r[0]) + Math.abs(r[1]) + Math.abs(r[2]) < 1e-6) r = [0, 0, 1];
    r = v3norm(r);
    var u = v3cross(r, f), a = alpha == null ? 1 : alpha;
    function W(x, y, z) { return [pos[0] + (f[0] * x + r[0] * y + u[0] * z) * s, pos[1] + (f[1] * x + r[1] * y + u[1] * z) * s, pos[2] + (f[2] * x + r[2] * y + u[2] * z) * s]; }
    var edge = 'rgba(120,132,148,' + (0.8 * a) + ')', wing = rgba(hex('#dfe5ee'), a), body = rgba(hex('#ffffff'), a), side = rgba(hex('#f1f4f8'), a), tc = rgba(hex(tail), a);
    return [
      { k: 'poly', pts: [W(0.18, 0.08, -0.03), W(-0.22, 1.0, -0.03), W(-0.42, 1.0, -0.03), W(-0.25, 0.08, -0.03)], fill: wing, stroke: edge, sw: 0.6 },
      { k: 'poly', pts: [W(0.18, -0.08, -0.03), W(-0.22, -1.0, -0.03), W(-0.42, -1.0, -0.03), W(-0.25, -0.08, -0.03)], fill: wing, stroke: edge, sw: 0.6 },
      { k: 'poly', pts: [W(-0.7, 0.06, 0), W(-0.92, 0.42, 0), W(-1.02, 0.42, 0), W(-0.92, 0.06, 0)], fill: wing, stroke: edge, sw: 0.5 },
      { k: 'poly', pts: [W(-0.7, -0.06, 0), W(-0.92, -0.42, 0), W(-1.02, -0.42, 0), W(-0.92, -0.06, 0)], fill: wing, stroke: edge, sw: 0.5 },
      { k: 'poly', pts: [W(1.0, 0, 0), W(0.72, 0.12, 0), W(-0.85, 0.1, 0), W(-1.04, 0, 0), W(-0.85, -0.1, 0), W(0.72, -0.12, 0)], fill: body, stroke: edge, sw: 0.6 },
      { k: 'poly', pts: [W(1.0, 0, 0), W(0.74, 0, 0.12), W(-0.8, 0, 0.11), W(-1.04, 0, 0.04), W(-0.96, 0, -0.07), W(0.7, 0, -0.12)], fill: side, stroke: edge, sw: 0.6 },
      { k: 'poly', pts: [W(-0.6, 0, 0.1), W(-0.94, 0, 0.62), W(-1.07, 0, 0.62), W(-1.0, 0, 0.05)], fill: tc, stroke: edge, sw: 0.5 },
      { k: 'poly', pts: [W(0.86, 0, 0.05), W(0.7, 0, 0.1), W(0.62, 0, 0.06), W(0.78, 0, 0.02)], fill: rgba(hex('#3b4a5e'), a) }
    ];
  }
  function drawLens(ctx, x, y, k, it) {
    var R = it.size * k, rim = ['#2b3a4f', '#2a9d8f', '#16a34a', '#dc2626', '#d99a1e'][it.st || 0];
    ctx.save(); ctx.translate(x, y); ctx.lineCap = 'round';
    ctx.strokeStyle = rim; ctx.lineWidth = Math.max(2.2, R * 0.3);
    ctx.beginPath(); ctx.moveTo(R * 0.7, -R * 0.7); ctx.lineTo(R * 1.55, -R * 1.55); ctx.stroke();
    ctx.fillStyle = 'rgba(226,244,252,0.9)'; ctx.lineWidth = Math.max(1.8, R * 0.22);
    ctx.beginPath(); ctx.arc(0, 0, R, 0, 6.2832); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = Math.max(1, R * 0.13);
    ctx.beginPath(); ctx.arc(0, 0, R * 0.62, 3.5, 4.5); ctx.stroke();
    if (it.st >= 2) {
      ctx.fillStyle = rim; ctx.font = '700 ' + Math.round(R * 1.15) + 'px "IBM Plex Sans", system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(it.st === 2 ? '\u2713' : (it.st === 4 ? '\u2726' : '?'), 0, R * 0.06);
    }
    ctx.restore();
  }
  function drawLock(ctx, x, y, k, it) {
    var R = it.size * k;
    ctx.save(); ctx.translate(x, y);
    ctx.strokeStyle = '#2b3a4f'; ctx.lineWidth = Math.max(1.6, R * 0.3);
    ctx.beginPath(); ctx.arc(0, -R * 0.3, R * 0.55, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = '#e9a23b'; ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(-R * 0.85, -R * 0.35, R * 1.7, R * 1.3, R * 0.28); else ctx.rect(-R * 0.85, -R * 0.35, R * 1.7, R * 1.3);
    ctx.fill();
    ctx.fillStyle = '#2b3a4f'; ctx.beginPath(); ctx.arc(0, R * 0.2, R * 0.2, 0, 6.2832); ctx.fill();
    ctx.fillRect(-R * 0.07, R * 0.2, R * 0.14, R * 0.42);
    ctx.restore();
  }

  function drawClock(ctx, x, y, k, it) {
    var R = it.size * k, t = it.t || 0;
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath(); ctx.arc(0, 0, R, 0, 6.2832);
    ctx.fillStyle = '#ffffff'; ctx.fill();
    ctx.lineWidth = 1.6; ctx.strokeStyle = '#e5534b'; ctx.stroke();
    ctx.strokeStyle = '#3b4a5e'; ctx.lineWidth = 1.2; ctx.lineCap = 'round';
    var a1 = t * 0.004, a2 = t * 0.0006;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a1) * R * 0.7, Math.sin(a1) * R * 0.7);
    ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a2) * R * 0.45, Math.sin(a2) * R * 0.45); ctx.stroke();
    ctx.restore();
  }
  function drawBrain(ctx, x, y, k, it) {
    var R = it.size * k * (1 + 0.05 * (it.glow || 0)), gl = it.glow || 0, t = it.t || 0, i;
    ctx.save();
    ctx.translate(x, y);
    var halo = ctx.createRadialGradient(0, 0, R * 0.5, 0, 0, R * 2.1);
    halo.addColorStop(0, 'rgba(255,160,205,' + (0.25 + 0.4 * gl) + ')');
    halo.addColorStop(1, 'rgba(255,160,205,0)');
    ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(0, 0, R * 2.1, 0, 6.2832); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-R * 0.62, R * 0.52, R * 0.42, R * 0.28, 0.15, 0, 6.2832);
    ctx.fillStyle = '#e48db3'; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = '#b84f7e'; ctx.stroke();
    ctx.strokeStyle = 'rgba(184,79,126,0.7)';
    for (i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(-R * 0.62, R * 0.52, R * (0.34 - i * 0.1), R * (0.2 - i * 0.06), 0.15, 0.2, 2.9); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(-R * 0.2, R * 0.55); ctx.quadraticCurveTo(-R * 0.15, R * 0.95, -R * 0.02, R * 1.05); ctx.lineTo(R * 0.14, R * 1.0); ctx.quadraticCurveTo(R * 0.05, R * 0.75, R * 0.12, R * 0.5);
    ctx.closePath(); ctx.fillStyle = '#e9a0c1'; ctx.fill(); ctx.strokeStyle = '#b84f7e'; ctx.stroke();
    var pts = [];
    for (i = 0; i < 52; i++) {
      var a = i / 52 * 6.2832, rr = 1 + 0.06 * Math.sin(a * 9 + 0.6) + 0.03 * Math.sin(a * 14 + 1.3);
      var px = Math.cos(a) * R * 1.12 * rr, py = Math.sin(a) * R * 0.8 * rr;
      if (py > R * 0.38) py = R * 0.38 + (py - R * 0.38) * 0.35;
      pts.push([px, py]);
    }
    ctx.beginPath();
    ctx.moveTo((pts[51][0] + pts[0][0]) / 2, (pts[51][1] + pts[0][1]) / 2);
    for (i = 0; i < 52; i++) { var p = pts[i], q = pts[(i + 1) % 52]; ctx.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2); }
    var gb = ctx.createRadialGradient(-R * 0.35, -R * 0.45, R * 0.1, 0, 0, R * 1.25);
    gb.addColorStop(0, '#ffe6f0'); gb.addColorStop(0.55, '#f7a8c8'); gb.addColorStop(1, '#d66d9c');
    ctx.fillStyle = gb; ctx.fill();
    ctx.lineWidth = 1.3; ctx.strokeStyle = '#b84f7e'; ctx.stroke();
    ctx.strokeStyle = 'rgba(176,72,120,0.75)'; ctx.lineWidth = 1.15; ctx.lineCap = 'round';
    function sq(x0, y0, x1, y1, n, amp) {
      ctx.beginPath(); ctx.moveTo(x0, y0);
      for (var j = 1; j <= n; j++) {
        var u = j / n, xm = lerp(x0, x1, u - 0.5 / n), ym = lerp(y0, y1, u - 0.5 / n), nx = -(y1 - y0), ny = x1 - x0, nm = Math.sqrt(nx * nx + ny * ny) || 1;
        ctx.quadraticCurveTo(xm + nx / nm * amp * (j % 2 ? 1 : -1), ym + ny / nm * amp * (j % 2 ? 1 : -1), lerp(x0, x1, u), lerp(y0, y1, u));
      }
      ctx.stroke();
    }
    sq(R * 0.05, -R * 0.78, -R * 0.12, R * 0.3, 4, R * 0.1);
    sq(-R * 0.85, R * 0.12, R * 0.15, R * 0.05, 4, R * 0.09);
    sq(R * 0.35, -R * 0.6, R * 0.75, R * 0.1, 3, R * 0.1);
    sq(-R * 0.55, -R * 0.55, -R * 0.3, -R * 0.05, 3, R * 0.09);
    sq(-R * 0.95, -R * 0.2, -R * 0.55, -R * 0.35, 2, R * 0.08);
    sq(R * 0.45, R * 0.25, R * 0.95, R * 0.05, 2, R * 0.08);
    var spots = [[-0.45, -0.3], [0.25, -0.45], [0.6, -0.15], [-0.2, 0.2], [0.35, 0.15], [-0.7, 0.0]];
    for (i = 0; i < spots.length; i++) {
      var on = (0.5 + 0.5 * Math.sin(t * 0.006 + i * 1.7)) * (0.35 + 0.65 * gl);
      if (on < 0.15) continue;
      var sx = spots[i][0] * R, sy = spots[i][1] * R, sg = ctx.createRadialGradient(sx, sy, 0, sx, sy, R * 0.28);
      sg.addColorStop(0, 'rgba(255,240,130,' + on + ')'); sg.addColorStop(1, 'rgba(255,240,130,0)');
      ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(sx, sy, R * 0.28, 0, 6.2832); ctx.fill();
    }
    ctx.beginPath(); ctx.ellipse(-R * 0.35, -R * 0.42, R * 0.32, R * 0.14, -0.4, 0, 6.2832);
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fill();
    ctx.lineCap = 'round'; ctx.strokeStyle = '#2b3a4f'; ctx.lineWidth = Math.max(2, R * 0.16);
    ctx.beginPath(); ctx.arc(0, R * 0.05, R * 1.22, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
    [[-1.18, '#d9b26a'], [1.18, '#2a9d8f']].forEach(function (cup) {
      ctx.fillStyle = cup[1]; ctx.strokeStyle = '#2b3a4f'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.ellipse(cup[0] * R, R * 0.12, R * 0.22, R * 0.36, 0, 0, 6.2832); ctx.fill(); ctx.stroke();
    });
    ctx.restore();
  }



  // a game-style progress bar; above it the current step, which turns into an achievement as each step lands
  function kDrawHUD(ctx, x, y, kq, o) {
    var sc = o.sc || 1, W = 200 * sc, H = 9 * sc, n = o.n, f = clamp(o.f, 0, 1), aa = clamp(o.achA || 0, 0, 1);
    ctx.save(); ctx.translate(x, y); ctx.globalAlpha *= o.al;
    var base = ctx.globalAlpha;
    ctx.fillStyle = 'rgba(19,33,58,0.82)'; kRoundRect(ctx, -W / 2 - 4 * sc, -H / 2 - 4 * sc, W + 8 * sc, H + 8 * sc, (H + 8 * sc) / 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; kRoundRect(ctx, -W / 2, -H / 2, W, H, H / 2); ctx.fill();
    var g = ctx.createLinearGradient(-W / 2, 0, W / 2, 0); g.addColorStop(0, '#38e1ff'); g.addColorStop(0.55, '#8b7bff'); g.addColorStop(1, '#ff5fa2');
    if (f > 0.001) {
      ctx.fillStyle = g; kRoundRect(ctx, -W / 2, -H / 2, Math.max(H, W * f), H, H / 2); ctx.fill();
      ctx.shadowColor = '#8fe9ff'; ctx.shadowBlur = 10 * sc; ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(-W / 2 + Math.max(H / 2, W * f - H / 2), 0, H * 0.42, 0, 6.2832); ctx.fill(); ctx.shadowBlur = 0;
    }
    for (var i = 1; i < n; i++) { var sx = -W / 2 + W * i / n; ctx.fillStyle = i / n <= f ? 'rgba(255,255,255,0.85)' : 'rgba(255,255,255,0.28)'; ctx.beginPath(); ctx.arc(sx, 0, 1.6 * sc, 0, 6.2832); ctx.fill(); }
    // the step label
    if (aa < 0.99) {
      ctx.globalAlpha = base * (1 - aa);
      ctx.font = '700 ' + Math.round(9.5 * sc) + 'px "IBM Plex Sans", system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      var tw = ctx.measureText(o.label).width + 16 * sc;
      ctx.fillStyle = 'rgba(19,33,58,0.82)'; kRoundRect(ctx, -tw / 2, -H / 2 - 25 * sc, tw, 17 * sc, 8.5 * sc); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.fillText(o.label, 0, -H / 2 - 16.5 * sc);
    }
    // or the achievement that just unlocked
    if (aa > 0.01) {
      ctx.globalAlpha = base * aa;
      var AW = 150 * sc, AH = 30 * sc, ay = -H / 2 - 9 * sc - AH / 2 - (1 - aa) * 6 * sc;
      ctx.shadowColor = 'rgba(10,20,40,0.35)'; ctx.shadowBlur = 10 * sc; ctx.shadowOffsetY = 2 * sc;
      ctx.fillStyle = 'rgba(19,33,58,0.94)'; kRoundRect(ctx, -AW / 2, ay - AH / 2, AW, AH, 9 * sc); ctx.fill();
      ctx.shadowColor = 'rgba(0,0,0,0)'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
      ctx.strokeStyle = 'rgba(255,209,102,0.8)'; ctx.lineWidth = 1.2; kRoundRect(ctx, -AW / 2, ay - AH / 2, AW, AH, 9 * sc); ctx.stroke();
      var cx = -AW / 2 + 16 * sc;
      ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(cx, ay, 10 * sc, 0, 6.2832); ctx.fill();
      ctx.fillStyle = '#7a5300'; ctx.beginPath();
      ctx.moveTo(cx - 4.6 * sc, ay - 4.6 * sc); ctx.lineTo(cx + 4.6 * sc, ay - 4.6 * sc); ctx.quadraticCurveTo(cx + 4.6 * sc, ay + 2.6 * sc, cx, ay + 2.6 * sc); ctx.quadraticCurveTo(cx - 4.6 * sc, ay + 2.6 * sc, cx - 4.6 * sc, ay - 4.6 * sc); ctx.fill();
      ctx.fillRect(cx - 1.1 * sc, ay + 2.6 * sc, 2.2 * sc, 2.3 * sc); ctx.fillRect(cx - 3.2 * sc, ay + 4.7 * sc, 6.4 * sc, 1.7 * sc);
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(255,255,255,0.62)'; ctx.font = '600 ' + Math.round(7.2 * sc) + 'px "IBM Plex Sans", system-ui, sans-serif'; ctx.fillText('Achievement unlocked', cx + 15 * sc, ay - 6 * sc);
      ctx.fillStyle = '#ffffff'; ctx.font = '700 ' + Math.round(9.2 * sc) + 'px "IBM Plex Sans", system-ui, sans-serif'; ctx.fillText(o.ach || '', cx + 15 * sc, ay + 6 * sc);
    }
    ctx.restore();
  }
  // an image the site owner supplies, drawn at a fixed height if it loaded
  function kDrawImg(ctx, x, y, kq, o) {
    var im = o.img;
    if (!im || !im.complete || !im.naturalWidth) return;
    var h = o.h, w = h * im.naturalWidth / im.naturalHeight;
    ctx.save(); ctx.globalAlpha *= o.al == null ? 1 : o.al; ctx.drawImage(im, x - w / 2, y - h / 2, w, h); ctx.restore();
  }
  // lock-on brackets around a point
  function kDrawReticle(ctx, x, y, kq, o) {
    if (!(o.al > 0.01)) return;
    var R = o.size, a = o.rot || 0;
    ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.globalAlpha *= Math.min(1, o.al);
    ctx.strokeStyle = o.c || '#ff4d5e'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
    for (var q = 0; q < 4; q++) { ctx.rotate(Math.PI / 2); ctx.beginPath(); ctx.moveTo(R, R * 0.45); ctx.lineTo(R, R); ctx.lineTo(R * 0.45, R); ctx.stroke(); }
    ctx.restore();
  }

  // a generic game controller, drawn flat
  function kDrawPad(ctx, x, y, kq, o) {
    var R = o.size;
    ctx.save(); ctx.translate(x, y);
    ctx.shadowColor = 'rgba(19,41,75,0.25)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 2;
    ctx.fillStyle = '#2b3a52';
    ctx.beginPath();
    ctx.moveTo(-R * 1.2, -R * 0.45); ctx.quadraticCurveTo(0, -R * 0.62, R * 1.2, -R * 0.45);
    ctx.quadraticCurveTo(R * 1.75, -R * 0.3, R * 1.65, R * 0.55); ctx.quadraticCurveTo(R * 1.55, R * 0.95, R * 1.2, R * 0.75);
    ctx.quadraticCurveTo(R * 0.85, R * 0.4, R * 0.45, R * 0.4); ctx.lineTo(-R * 0.45, R * 0.4);
    ctx.quadraticCurveTo(-R * 0.85, R * 0.4, -R * 1.2, R * 0.75); ctx.quadraticCurveTo(-R * 1.55, R * 0.95, -R * 1.65, R * 0.55);
    ctx.quadraticCurveTo(-R * 1.75, -R * 0.3, -R * 1.2, -R * 0.45); ctx.closePath(); ctx.fill();
    ctx.shadowColor = 'rgba(0,0,0,0)'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    ctx.fillStyle = '#dbe4ef';
    ctx.fillRect(-R * 1.08, -R * 0.12, R * 0.5, R * 0.16); ctx.fillRect(-R * 0.91, -R * 0.29, R * 0.16, R * 0.5);
    [['#4f86d1', 0.95, -0.27], ['#e9a23b', 1.22, -0.02], ['#2a9d8f', 0.68, -0.02], ['#e5484d', 0.95, 0.23]].forEach(function (b, bi) {
      var lit = o.flash != null && o.flash % 4 === bi;
      if (lit) { ctx.shadowColor = b[0]; ctx.shadowBlur = R * 0.9; }
      ctx.fillStyle = b[0]; ctx.beginPath(); ctx.arc(R * b[1], R * b[2], R * (lit ? 0.17 : 0.13), 0, 6.2832); ctx.fill();
      ctx.shadowBlur = 0; ctx.shadowColor = 'rgba(0,0,0,0)';
    });
    ctx.fillStyle = '#4b5c72'; [[-0.35, 0.18], [0.35, 0.18]].forEach(function (s) { ctx.beginPath(); ctx.arc(R * s[0], R * s[1], R * 0.17, 0, 6.2832); ctx.fill(); });
    ctx.restore();
  }

  var PROJECT_SCENES = {
    playerlab: {
      pitch: 0.4, spanX: 3.6, spanY: 2.1,
      init: function (s) {
        var r = rng(29), i;
        s.l0 = null; s.P = []; s.CF = [];
        for (i = 0; i < 64; i++) {
          var out = i < 6, a = (r() - 0.5) * 2.2, b = (r() - 0.5) * 0.7, c = (r() - 0.5) * 0.35;
          if (out) { var ang = r() * 6.2832; a = Math.cos(ang) * (1.3 + r() * 0.25); b = Math.sin(ang) * (0.8 + r() * 0.2); c = (r() - 0.5) * 0.6; }
          s.P.push({ pc: [a, b, c], out: out, cls: a + 0.6 * b > 0.1 ? 1 : 0, ph: r() * 6.28 });
        }
        for (i = 0; i < 26; i++) s.CF.push({ x: 1.06 + r() * 0.72, z: -0.3 + r() * 0.5, v: 0.35 + r() * 0.5, d: r() * 0.25, c: ['#38e1ff', '#ff5fa2', '#ffd166', '#8b7bff', '#2a9d8f'][i % 5] });
        s.BARS = [0.55, 0.82, 0.42, 0.95];
        try { s.logo = new Image(); s.logo.src = 'rockstar-logo.png'; } catch (e) { s.logo = null; }
      },
      tap: function (s, e) { s.l0 = e.t; },
      build: function (s, api) {
        var it = [], floor = -0.55, t = REDUCED ? 0 : api.t, LOOP = 13000, el = kLoop(s, api, LOOP, 10400), i, j, rr;
        var vis = 1 - (!REDUCED && el > 12100 ? kPh(el, 12100, LOOP) : 0), cw = api.v && api.v.w ? api.v.w : 474, ts = clamp(cw / 474, 0.66, 1);
        kStage(it, -1.92, 1.92, -0.52, 0.44, floor);
        // a neon edge and a faint grid turn the stage into an arena
        var glow = REDUCED ? 0.7 : 0.55 + 0.25 * Math.sin(t * 0.003);
        var EDGE = [[-1.92, floor + 0.002, 0.44], [1.92, floor + 0.002, 0.44], [1.92, floor + 0.002, -0.52], [-1.92, floor + 0.002, -0.52], [-1.92, floor + 0.002, 0.44]];
        it.push({ k: 'pl', layer: 0, zb: 2, pts: EDGE, col: 'rgba(56,225,255,' + (0.18 * glow).toFixed(3) + ')', w: 6 });
        it.push({ k: 'pl', layer: 0, zb: 2.01, pts: EDGE, col: 'rgba(56,225,255,' + (0.9 * glow).toFixed(3) + ')', w: 1.4 });
        for (i = 1; i < 12; i++) it.push({ k: 'ln', layer: 0, zb: 1, a: [-1.92 + i * 0.32, floor + 0.002, -0.52], b: [-1.92 + i * 0.32, floor + 0.002, 0.44], col: 'rgba(56,225,255,0.13)', w: 1 });
        for (i = 1; i < 4; i++) it.push({ k: 'ln', layer: 0, zb: 1, a: [-1.92, floor + 0.002, -0.52 + i * 0.24], b: [1.92, floor + 0.002, -0.52 + i * 0.24], col: 'rgba(56,225,255,0.13)', w: 1 });
        // three tables slide together and join on their shared keys
        var TCOL = ['#4f86d1', '#e9a23b', '#2a9d8f'], TW = 0.42, TH = 0.36, tz = -0.25, jk = REDUCED ? 1 : ease(kPh(el, 600, 1800));
        var START = [[-1.74, 0.3], [-1.56, 0.0], [-1.38, -0.2]], JOIN = [[-1.74, 0.14], [-1.32, 0.14], [-0.9, 0.14]];
        for (j = 0; j < 3; j++) {
          var x0 = lerp(START[j][0], JOIN[j][0], jk), yT = lerp(START[j][1], JOIN[j][1], jk), x1 = x0 + TW, y0 = yT - TH, zj = tz + j * 0.004;
          it.push({ k: 'poly', layer: 1, zb: j * 0.01, pts: [[x0, y0, zj], [x1, y0, zj], [x1, yT, zj], [x0, yT, zj]], fill: 'rgba(255,255,255,0.97)', stroke: 'rgba(56,225,255,0.65)', sw: 1.2 });
          it.push({ k: 'poly', layer: 1, zb: j * 0.01 + 0.002, pts: [[x0, yT - 0.075, zj + 0.002], [x1, yT - 0.075, zj + 0.002], [x1, yT, zj + 0.002], [x0, yT, zj + 0.002]], fill: TCOL[j] });
          for (rr = 1; rr <= 4; rr++) {
            var ry = yT - 0.075 - rr * 0.0625;
            it.push({ k: 'ln', layer: 1, zb: j * 0.01 + 0.003, a: [x0 + 0.03, ry, zj + 0.003], b: [x1 - 0.03, ry, zj + 0.003], col: 'rgba(150,172,200,0.45)', w: 0.8 });
            it.push({ k: 'ln', layer: 1, zb: j * 0.01 + 0.004, a: [x0 + 0.05, ry + 0.031, zj + 0.004], b: [x0 + 0.13 + ((rr * 7 + j * 3) % 5) * 0.045, ry + 0.031, zj + 0.004], col: rgba(hex(TCOL[j]), 0.6), w: 2.4 });
          }
        }
        if (!REDUCED && el > 400 && el < 1900) {
          var shx = lerp(-1.8, -0.4, kPh(el, 400, 1900));
          it.push({ k: 'poly', layer: 1, zb: 0.05, pts: [[shx - 0.05, -0.25, tz + 0.02], [shx + 0.05, -0.25, tz + 0.02], [shx + 0.13, 0.35, tz + 0.02], [shx + 0.03, 0.35, tz + 0.02]], fill: 'rgba(255,255,255,0.45)' });
        }
        if (!REDUCED && jk > 0.95 && el < 2700) {
          var kl = kPh(el, 1800, 2100) * (1 - kPh(el, 2400, 2700));
          for (rr = 1; rr <= 4; rr++) { var ky = JOIN[0][1] - 0.075 - rr * 0.0625 + 0.031; kBeam(it, [[JOIN[0][0] + 0.03, ky, tz + 0.02], [JOIN[2][0] + TW - 0.03, ky, tz + 0.02]], '#f5b700', kl * 0.85, 1.2, 2); }
        }
        // the data turns into a glowing cloud, PCA lines it up and the outliers get locked on
        var CX = 0.26, CY = -0.02, CZ = 0.05, SC = 0.36, SRC = [JOIN[2][0] + TW, -0.04, tz];
        var fly = REDUCED ? 1 : kPh(el, 2000, 3300), rot = (1 - (REDUCED ? 1 : ease(kPh(el, 3500, 4600)))) * 0.75, cr = Math.cos(rot), sr = Math.sin(rot);
        var outl = REDUCED ? 1 : kPh(el, 4700, 5300), mlk = REDUCED ? 1 : ease(kPh(el, 5600, 6800));
        s.P.forEach(function (p, pi) {
          var a = p.pc[0], b = p.pc[1], c = p.pc[2], x = (a * cr - b * sr) * SC, y = (a * sr + b * cr) * SC * 0.9, z = c * SC;
          var tgt = [CX + x, CY + y + (REDUCED ? 0 : Math.sin(t * 0.0015 + p.ph) * 0.008), CZ + z], fk = clamp(fly * 1.6 - (pi / 64) * 0.6, 0, 1);
          if (fk <= 0) return;
          var col = p.out && outl > 0 ? hex('#ff4d5e') : mix(hex('#7fb2e6'), hex(p.cls ? '#22c3a6' : '#9b7bff'), mlk), pos;
          if (fk >= 1) pos = tgt;
          else { var path = kArc(SRC, tgt, 0.25, 14), part = kPart(path, ease(fk)); pos = part[part.length - 1]; kBeam(it, part.slice(Math.max(0, part.length - 5)), col, 0.45, 1, 2); }
          it.push({ k: 'pt', layer: 3, p: pos, r: p.out ? 3.4 : 2.8, pal: palFrom(col), hl: 0.35, a: vis });
          if (p.out && outl > 0) {
            it.push({ k: 'sprite', layer: 6, p: pos, size: 7 + (1 - outl) * 8, c: '#ff4d5e', al: outl * vis, rot: REDUCED ? 0 : t * 0.002 + p.ph, draw: kDrawReticle });
            if (!REDUCED) { var pz = (t * 0.001 + p.ph) % 1; kPulse(it, pos, 0.04 + 0.06 * pz, '#ff4d5e', outl * 0.6 * (1 - pz) * vis, 'xy'); }
          }
        });
        var ax = (REDUCED ? 1 : kPh(el, 4000, 4700)) * vis;
        if (ax > 0.01) {
          kBeam(it, [[CX - 1.2 * SC, CY, CZ], [CX + 1.2 * SC, CY, CZ]], '#38e1ff', ax, 1.7, 2);
          kBeam(it, [[CX, CY - 0.68 * SC, CZ], [CX, CY + 0.68 * SC, CZ]], '#ffb347', ax, 1.7, 2);
          it.push({ k: 'txt', layer: 6, p: [CX + 1.2 * SC + 0.13, CY, CZ], text: 'PC1', size: 8, weight: 700, col: '#1fa9c9', alpha: ax });
          it.push({ k: 'txt', layer: 6, p: [CX - 0.13, CY + 0.68 * SC + 0.02, CZ], text: 'PC2', size: 8, weight: 700, col: '#d9821b', alpha: ax });
        }
        if (mlk > 0.01) {
          var A0 = [CX + 0.7 * SC, CY - 1.0 * SC * 0.9], A1 = [CX - 0.5 * SC, CY + 1.0 * SC * 0.9];
          it.push({ k: 'poly', layer: 2, pts: [[A0[0], A0[1], CZ - 0.22], [A1[0], A1[1], CZ - 0.22], [A1[0], A1[1], CZ + 0.22], [A0[0], A0[1], CZ + 0.22]],
            fill: 'rgba(155,123,255,' + (0.16 * mlk * vis).toFixed(3) + ')', stroke: 'rgba(155,123,255,' + (0.6 * mlk * vis).toFixed(3) + ')', sw: 1 });
          if (!REDUCED) { var sh = (t * 0.0007) % 1; kBeam(it, [[lerp(A0[0], A1[0], sh), lerp(A0[1], A1[1], sh), CZ - 0.22], [lerp(A0[0], A1[0], sh), lerp(A0[1], A1[1], sh), CZ + 0.22]], '#c4b5ff', 0.8 * mlk * vis, 1.4, 3); }
        }
        // the big screen shows a different chart at every step, and the insights at the end
        var SX0 = 1.04, SX1 = 1.8, SY0 = floor + 0.38, SY1 = floor + 0.94, SZ = -0.32, pk = REDUCED ? 1 : kPh(el, 7200, 8600);
        it.push({ k: 'box', min: [1.4, floor, SZ - 0.05], max: [1.44, SY0, SZ - 0.01], pal: P3('#8b95a7') });
        it.push({ k: 'box', min: [SX0 - 0.03, SY0 - 0.03, SZ - 0.06], max: [SX1 + 0.03, SY1 + 0.03, SZ - 0.02], pal: P3('#22314a') });
        it.push({ k: 'poly', layer: 1, pts: [[SX0, SY0, SZ], [SX1, SY0, SZ], [SX1, SY1, SZ], [SX0, SY1, SZ]], fill: '#f7fafc', stroke: 'rgba(56,225,255,0.6)', sw: 1.6 });
        var GX0 = SX0 + 0.07, GX1 = SX1 - 0.07, GY0 = SY0 + 0.06, GY1 = SY1 - 0.13, Z1 = SZ + 0.004, Z2 = SZ + 0.006;
        function gx(u) { return lerp(GX0, GX1, u); }
        function gy(v) { return lerp(GY0, GY1, v); }
        function bar(u0, u1, v, col, a2) { if (v > 0.002) it.push({ k: 'poly', layer: 2, pts: [[gx(u0), gy(0), Z1], [gx(u1), gy(0), Z1], [gx(u1), gy(v), Z1], [gx(u0), gy(v), Z1]], fill: rgba(hex(col), a2 == null ? 1 : a2) }); }
        var CH = [['raw data', 0, 2000], ['distribution', 2000, 3500], ['scree plot', 3500, 4700], ['outliers', 4700, 5600], ['ROC curve', 5600, 7200], ['insights', 7200, 99999]];
        var ci = 0;
        for (i = 0; i < CH.length; i++) if (el >= CH[i][1]) ci = i;
        if (REDUCED) ci = 5;
        var cin = REDUCED ? 1 : clamp((el - CH[ci][1]) / 450, 0, 1), ca = REDUCED ? 1 : Math.min(1, cin * 2);
        it.push({ k: 'txt', layer: 3, p: [SX0 + 0.08, SY1 - 0.06, Z2], text: CH[ci][0], size: 7.5, weight: 700, col: '#44546a', align: 'left', alpha: ca });
        it.push({ k: 'ln', layer: 2, a: [gx(0), gy(0), Z1], b: [gx(1), gy(0), Z1], col: 'rgba(120,135,155,0.6)', w: 1 });
        if (ci === 0) {
          var lp = [];
          for (i = 0; i <= 14; i++) { var u = i / 14; if (u <= cin * 1.05) lp.push([gx(u), gy(0.25 + 0.5 * (0.5 + 0.3 * Math.sin(i * 1.3) + 0.15 * Math.sin(i * 3.1 + 1))), Z2]); }
          if (lp.length > 1) kBeam(it, lp, '#38b2e6', ca, 1.6, 2);
        } else if (ci === 1) {
          [0.12, 0.3, 0.55, 0.85, 0.95, 0.7, 0.42, 0.2, 0.08].forEach(function (v, bi) { bar(bi / 9 + 0.01, (bi + 1) / 9 - 0.01, v * ease(clamp(cin * 1.8 - bi * 0.08, 0, 1)), '#22c3a6'); });
          var kd = [];
          for (i = 0; i <= 20; i++) { var u2 = i / 20; kd.push([gx(u2), gy(0.02 + 0.93 * Math.exp(-Math.pow((u2 - 0.47) / 0.2, 2))), Z2]); }
          kBeam(it, kPart(kd, cin), '#ff8a3d', ca, 1.5, 2);
        } else if (ci === 2) {
          var SV = [0.95, 0.52, 0.26, 0.14, 0.08, 0.05], tops = [];
          SV.forEach(function (v, bi) { var u0 = bi / 6 + 0.03, u1 = (bi + 1) / 6 - 0.03, hv = v * ease(clamp(cin * 1.8 - bi * 0.1, 0, 1)); bar(u0, u1, hv, bi < 2 ? '#38b2e6' : '#9fb3c8'); tops.push([gx((u0 + u1) / 2), gy(hv) + 0.01, Z2]); });
          kBeam(it, tops, '#ffb347', ca, 1.4, 2);
          it.push({ k: 'pt', layer: 3, p: tops[1], r: 3, pal: P3('#ffb347'), a: ca });
        } else if (ci === 3) {
          [[0.2, 0.32, 0.5, 0.66], [0.5, 0.22, 0.42, 0.6], [0.8, 0.36, 0.52, 0.7]].forEach(function (bx2, bi) {
            var cu = bx2[0], g2 = ease(clamp(cin * 1.8 - bi * 0.12, 0, 1)), mid = bx2[2];
            var q1 = lerp(mid, bx2[1], g2), q3 = lerp(mid, bx2[3], g2);
            it.push({ k: 'poly', layer: 2, pts: [[gx(cu - 0.08), gy(q1), Z1], [gx(cu + 0.08), gy(q1), Z1], [gx(cu + 0.08), gy(q3), Z1], [gx(cu - 0.08), gy(q3), Z1]], fill: 'rgba(56,178,230,0.3)', stroke: '#38b2e6', sw: 1.2 });
            it.push({ k: 'ln', layer: 2, a: [gx(cu - 0.08), gy(mid), Z2], b: [gx(cu + 0.08), gy(mid), Z2], col: '#1f6f9f', w: 1.6 });
            it.push({ k: 'ln', layer: 2, a: [gx(cu), gy(q1), Z2], b: [gx(cu), gy(lerp(mid, 0.08, g2)), Z2], col: '#38b2e6', w: 1 });
            it.push({ k: 'ln', layer: 2, a: [gx(cu), gy(q3), Z2], b: [gx(cu), gy(lerp(mid, 0.86, g2)), Z2], col: '#38b2e6', w: 1 });
            if (g2 > 0.8) it.push({ k: 'pt', layer: 3, p: [gx(cu + (bi - 1) * 0.02), gy(bi === 1 ? 0.97 : 0.95), Z2], r: 2.6, pal: P3('#ff4d5e'), a: ca });
          });
        } else if (ci === 4) {
          it.push({ k: 'ln', layer: 2, a: [gx(0), gy(0), Z2], b: [gx(1), gy(1), Z2], col: 'rgba(120,135,155,0.7)', w: 1, dash: [3, 3] });
          var roc = [], fillp = [[gx(0), gy(0), Z1]];
          for (i = 0; i <= 18; i++) { var u3 = i / 18; roc.push([gx(u3), gy(Math.pow(u3, 0.32)), Z2]); }
          var rp = kPart(roc, ease(cin));
          rp.forEach(function (q) { fillp.push([q[0], q[1], Z1]); });
          fillp.push([rp[rp.length - 1][0], gy(0), Z1]);
          if (rp.length > 1) { it.push({ k: 'pl', layer: 2, pts: fillp, closed: true, fill: 'rgba(155,123,255,' + (0.18 * ca).toFixed(3) + ')' }); kBeam(it, rp, '#9b7bff', ca, 1.6, 2); }
        } else {
          s.BARS.forEach(function (bv, bi) { bar(0.05 + bi * 0.24, 0.05 + bi * 0.24 + 0.16, bv * 0.85 * ease(clamp(pk * 1.6 - bi * 0.15, 0, 1)), ['#38b2e6', '#22c3a6', '#ffb347', '#9b7bff'][bi]); });
          if (pk >= 1) kBadge(it, [SX1 - 0.07, SY1 - 0.07, SZ + 0.01], '#22a06b', 'tick', vis, 5);
        }
        var cf = REDUCED ? 0 : kPh(el, 8600, 10800);
        if (cf > 0 && cf < 1) s.CF.forEach(function (q, qi) {
          var u = clamp((cf - q.d) / 0.75, 0, 1);
          if (u <= 0 || u >= 1) return;
          it.push({ k: 'pt', layer: 5, p: [q.x + Math.sin(u * 8 + qi) * 0.03, SY1 + 0.18 - u * q.v * 1.2, q.z], r: 2.2, pal: P3(q.c), a: 1 - u, flat: qi % 2 === 0 });
        });
        var hop = REDUCED ? 0 : Math.max(0, Math.sin(kPh(el, 8600, 9600) * Math.PI * 2)) * 0.07;
        it.push({ k: 'pl', layer: 0, zb: 5, pts: ring([0.9, floor + 0.003, 0.12], 0.07 - hop * 0.2, 12, 'xz'), closed: true, fill: 'rgba(20,30,50,0.16)' });
        it.push({ k: 'cyl', b: [0.9, floor + hop, 0.12], r: 0.055, h: 0.22, n: 12, pal: P3('#3d93c9') });
        kHead(it, [0.9, floor + 0.3 + hop, 0.12], 6, { look: 'long', fringe: 1, hair: '#17181d', skin: '#efc9a3' });
        var point = REDUCED ? 1 : kPh(el, 7600, 8000) * (1 - kPh(el, 11600, 12000));
        it.push({ k: 'ln', layer: 2, a: [0.95, floor + 0.19 + hop, 0.12], b: [lerp(0.98, 1.1, point), lerp(floor + 0.12, floor + 0.36, point) + hop, lerp(0.12, -0.14, point)], col: '#efc9a3', w: 3 });
        // a controller whose buttons flash as each step lands, a progress bar and achievements
        var STEP = [['joining the tables', 500, 2000, 'Tables joined'], ['visualising', 2000, 3500, 'Data visualised'], ['running PCA', 3500, 4700, 'PCA aligned'], ['spotting outliers', 4700, 5600, 'Outliers spotted'], ['training a model', 5600, 7200, 'Model trained'], ['presenting insights', 7200, 12100, 'Insights presented']];
        var cur = 0;
        for (i = 0; i < STEP.length; i++) if (el >= STEP[i][1]) cur = i;
        var prog = REDUCED ? 1 : clamp((el - 500) / (9000 - 500), 0, 1), kick = REDUCED ? 0 : Math.max(0, 1 - (el - STEP[cur][1]) / 260);
        it.push({ k: 'sprite', layer: 6, p: [-1.31 + kick * 0.012 * Math.sin(api.t * 0.09), 0.56 + (REDUCED ? 0 : Math.sin(api.t * 0.002) * 0.03), -0.25], size: 12, flash: cur, draw: kDrawPad });
        var achA = 0, achN = '';
        if (!REDUCED) STEP.forEach(function (st, si) {
          var done = si === STEP.length - 1 ? 9000 : st[2], ta = kPh(el, done, done + 220) * (1 - kPh(el, done + 1300, done + 1550));
          if (ta > achA) { achA = ta; achN = st[3]; }
        });
        it.push({ k: 'sprite', layer: 7, p: [0.0, 0.84, -0.3], size: 1, text: 'xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx', fs: 9, sc: ts, n: STEP.length, f: prog, label: STEP[cur][0], ach: achN, achA: achA, al: vis, draw: kDrawHUD });
        if (s.logo) it.push({ k: 'sprite', layer: 6, p: [-1.74, 0.56 + (REDUCED ? 0 : Math.sin(api.t * 0.002) * 0.03), -0.25], size: 1, text: 'xxxxxx', fs: 9, img: s.logo, h: 30 * ts, draw: kDrawImg });
        return it;
      }
    },

    mule: {
      pitch: 0.5, spanX: 3.5, spanY: 1.6,
      init: function (s) {
        s.r = rng(21); s.p0 = null; s.lx = null;
        // the exam mixes 50% fan-out, 25% peel chain and 25% structuring; the starter model never saw a peel chain
        s.PAT = ['fan-out', 'peel chain', 'structuring'];
        s.CATCH = [[0.95, 0, 0.6], [0.95, 1, 0.75]];
        // the wallet flow: one victim, eight exam wallets in a crowd of other receivers, three ways out
        var g = rng(5), a, b;
        s.V = [-0.97, 0, -0.08];
        s.EXIT = [[1.0, -0.62, 'swap'], [1.08, -0.1, 'off-ramp'], [1.0, 0.42, 'bridge']];
        s.NODE = [];
        var cols = [-0.46, -0.16, 0.14, 0.44], rows = [-0.48, 0.3];
        for (a = 0; a < 2; a++) for (b = 0; b < 4; b++) s.NODE.push([cols[b] + (g() - 0.5) * 0.1, rows[a] + (g() - 0.5) * 0.12 + (b % 2 ? 0.07 : -0.05)]);
        s.CROWD = [];
        for (a = 0; a < 30; a++) { var an = g() * 6.2832, rr = 0.2 + g() * 0.5; s.CROWD.push([Math.cos(an) * rr * 1.05, -0.09 + Math.sin(an) * rr * 0.78]); }
        s.fresh = function () {
          s.ex = [0, 1].map(function (rd) {
            var order = [0, 0, 0, 0, 1, 1, 2, 2], slots = [0, 1, 2, 3, 4, 5, 6, 7], q, sw, tmp;
            for (q = 7; q > 0; q--) { sw = Math.floor(s.r() * (q + 1)); tmp = order[q]; order[q] = order[sw]; order[sw] = tmp; }
            for (q = 7; q > 0; q--) { sw = Math.floor(s.r() * (q + 1)); tmp = slots[q]; slots[q] = slots[sw]; slots[sw] = tmp; }
            return order.map(function (pi, i) { return { pi: pi, caught: s.r() < s.CATCH[rd][pi], node: slots[i], exit: Math.floor(s.r() * 3) }; });
          });
          if (s.ex[0].filter(function (m) { return !m.caught; }).length < 2) s.ex[0][0].pi = 1, s.ex[0][0].caught = false;
        };
        s.fresh();
      },
      show: show0,
      tap: function (s, e) { s.fresh(); s.p0 = e.t; },
      build: function (s, api) {
        var it = [], floor = -0.42, t = api.t, el = startPlay(s, api), i, k, GAP = 1500, N = 8, S = 1.05;
        var EXAM = (N - 1) * GAP + 3800 + 700, RET = 1900, LOOP = EXAM * 2 + RET + 1600;
        if (REDUCED) el = EXAM + RET + 5600;
        else if (el > LOOP) { s.fresh(); s.p0 = t; el = 0; }
        var rd = el < EXAM ? 0 : (el < EXAM + RET ? -1 : 1);
        var ex = s.ex[rd === 1 ? 1 : 0], u0 = rd === 1 ? el - EXAM - RET : (rd === 0 ? el : EXAM);
        function NP(n) { return [s.NODE[n][0], floor, s.NODE[n][1]]; }
        function XP(x) { return [s.EXIT[x][0], floor, s.EXIT[x][1]]; }
        var V = [s.V[0], floor, s.V[2]];
        // state of every exam wallet so far
        var flagged = {}, escaped = {}, scanNode = -1, flash = 0;
        for (i = 0; i < N; i++) {
          var uu = u0 - i * GAP;
          if (uu >= 1600 && uu < 2200) scanNode = ex[i].node;
          if (uu >= 2200 && uu < 2800) flash = ex[i].caught ? 2 : 3;
          if (uu >= 2200) { if (ex[i].caught) flagged[ex[i].node] = true; else escaped[ex[i].node] = ex[i].exit; }
        }
        if (rd === -1) { flagged = {}; escaped = {}; s.ex[0].forEach(function (m) { if (m.caught) flagged[m.node] = true; else escaped[m.node] = m.exit; }); }
        var retr = rd === -1 ? (el - EXAM) / RET : -1;
        if (retr >= 0) flash = 4;
        // the crowd of other receiving wallets, faint, all fed by the victim
        s.CROWD.forEach(function (c, ci) {
          var p = [c[0], floor, c[1]];
          it.push({ k: 'ln', layer: 0, a: V, b: p, col: 'rgba(95,175,200,0.16)', w: 0.8 });
          it.push({ k: 'pt', layer: 1, p: p, r: 2.1, pal: P3(ci % 3 ? '#b9e3ec' : '#cfe0f5') });
        });
        // victim and exits
        it.push({ k: 'pt', layer: 2, p: V, r: 9.5, pal: P3('#d4ecfb'), hl: 0.5 + (REDUCED ? 0 : 0.3 * Math.sin(t * 0.004)) });
        it.push({ k: 'txt', layer: 6, p: [V[0] - 0.15, floor + 0.01, V[2]], text: 'victim', size: 8.5, weight: 600, col: '#4b5c72', align: 'right' });
        s.EXIT.forEach(function (x, xi) {
          var hit = 0;
          for (var key in escaped) if (escaped.hasOwnProperty(key) && escaped[key] === xi) hit++;
          it.push({ k: 'pt', layer: 2, p: XP(xi), r: 7, pal: P3(hit ? '#f6b3a6' : '#bcd7f3'), hl: hit ? 0.6 : 0.2 });
          it.push({ k: 'txt', layer: 6, p: [x[0] + 0.12, floor + 0.01, x[1]], text: x[2], size: 8, weight: 600, col: hit ? '#c2410c' : '#4b5c72', align: 'left' });
        });
        // the eight exam wallets, their flows in and out
        for (k = 0; k < N; k++) {
          var np = NP(k), fl = flagged[k], es = escaped.hasOwnProperty(k);
          it.push({ k: 'ln', layer: 0, a: V, b: np, col: fl ? 'rgba(220,60,60,0.55)' : 'rgba(42,157,170,0.45)', w: 1.3 });
          s.EXIT.forEach(function (x, xi) {
            var hot = es && escaped[k] === xi;
            it.push({ k: 'ln', layer: 0, a: np, b: XP(xi), col: hot ? 'rgba(234,88,12,0.85)' : 'rgba(120,150,185,0.12)', w: hot ? 1.8 : 0.8 });
          });
          if (fl) it.push({ k: 'pl', layer: 1, pts: ring([np[0], floor + 0.002, np[2]], 0.075, 14, 'xz'), closed: true, fill: 'rgba(229,72,77,0.18)', col: 'rgba(229,72,77,0.7)', w: 1.2 });
          it.push({ k: 'pt', layer: 2, p: np, r: fl ? 5.2 : 4.4, pal: P3(fl ? '#e5484d' : (es ? '#f2a65a' : '#5ccfd8')), hl: k === scanNode ? 0.8 : 0.25 });
        }
        it.push({ k: 'txt', layer: 6, p: [0, floor - 0.2, 0.62], text: 'wallet flow on Solana', size: 8.5, weight: 600, col: '#4b5c72' });
        // the hidden exam, sealed so the coding agent cannot read it
        var exX = -1.66, ez = -0.66, eh = 0.42;
        it.push({ k: 'poly', layer: 2, pts: [[exX - 0.15, floor + 0.02, ez], [exX + 0.15, floor + 0.02, ez], [exX + 0.15, floor + 0.02 + eh, ez], [exX - 0.15, floor + 0.02 + eh, ez]], fill: '#ffffff', stroke: '#c9d8e6', sw: 1.2 });
        for (k = 0; k < 3; k++) it.push({ k: 'ln', layer: 3, a: [exX - 0.1, floor + eh - 0.06 - k * 0.07, ez + 0.005], b: [exX + (k === 2 ? 0.0 : 0.1), floor + eh - 0.06 - k * 0.07, ez + 0.005], col: 'rgba(120,140,165,0.6)', w: 1.3 });
        it.push({ k: 'sprite', layer: 4, p: [exX, floor + 0.14, ez + 0.01], size: 7, draw: drawLock });
        it.push({ k: 'txt', layer: 6, p: [exX, floor - 0.12, ez], text: 'hidden exam', size: 8.5, weight: 600, col: '#4b5c72' });
        // the detector glides to whichever wallet is being scored
        var tgt = scanNode >= 0 ? NP(scanNode) : [0, floor, -0.1];
        if (s.lx == null || REDUCED) s.lx = [tgt[0], tgt[2]];
        s.lx[0] += (tgt[0] - s.lx[0]) * 0.16; s.lx[1] += (tgt[2] - s.lx[1]) * 0.16;
        var lensY = floor + 0.66 + (REDUCED ? 0 : 0.02 * Math.sin(t * 0.003)), LX = s.lx[0], LZ = s.lx[1];
        var beamCol = flash === 2 ? '22,163,74' : (flash === 3 ? '220,38,38' : (flash === 4 ? '217,154,30' : '42,157,143'));
        var beamA = flash ? 0.2 : (scanNode >= 0 ? 0.24 : 0.08);
        it.push({ k: 'poly', layer: 1, zb: -0.3, pts: [[LX - 0.05, lensY - 0.08, LZ], [LX + 0.05, lensY - 0.08, LZ], [LX + 0.15, floor + 0.01, LZ], [LX - 0.15, floor + 0.01, LZ]], fill: 'rgba(' + beamCol + ',' + beamA + ')', stroke: 'rgba(' + beamCol + ',0.28)', sw: 1 });
        it.push({ k: 'sprite', layer: 5, p: [LX, lensY, LZ], size: 10, st: flash || (scanNode >= 0 ? 1 : 0), draw: drawLens });
        it.push({ k: 'txt', layer: 6, p: [LX - 0.03, lensY + 0.26, LZ], text: retr >= 0 ? 'retraining' : (rd === 1 ? 'retrained detector' : 'starter detector'), size: 8.5, weight: 600, col: retr >= 0 ? '#b7791f' : '#4b5c72' });
        // little red money mules carrying the coins out of the victim's wallet
        function mule(x, y, z, ph, a) {
          var c = '#e0584c', dk = '#a8352c', by = y + 0.075 * S, sw = REDUCED ? 0 : 0.02 * S * Math.sin(ph);
          [[0.045, 0.022, 1], [0.045, -0.022, -1], [-0.045, 0.022, -1], [-0.045, -0.022, 1]].forEach(function (L) {
            it.push({ k: 'ln', a: [x + L[0] * S, by - 0.01, z + L[1] * S], b: [x + L[0] * S + sw * L[2], y, z + L[1] * S], col: rgba(hex(dk), a), w: 2.3 });
          });
          it.push({ k: 'cyl', axis: 'x', b: [x - 0.066 * S, by + 0.02 * S, z], r: 0.042 * S, h: 0.132 * S, n: 12, pal: P3(c), a: a });
          it.push({ k: 'ln', a: [x + 0.058 * S, by + 0.035 * S, z], b: [x + 0.088 * S, by + 0.08 * S, z], col: rgba(hex(c), a), w: 3.8 });
          it.push({ k: 'pt', p: [x + 0.1 * S, by + 0.09 * S, z], r: 4.4 * S, pal: P3(c), a: a });
          it.push({ k: 'pt', p: [x + 0.128 * S, by + 0.077 * S, z + 0.005], r: 2.6 * S, pal: P3('#f3c8a4'), a: a });
          it.push({ k: 'ln', a: [x + 0.093 * S, by + 0.12 * S, z - 0.012 * S], b: [x + 0.08 * S, by + 0.19 * S, z - 0.02 * S], col: rgba(hex(dk), a), w: 2.5 });
          it.push({ k: 'ln', a: [x + 0.106 * S, by + 0.12 * S, z + 0.012 * S], b: [x + 0.118 * S, by + 0.19 * S, z + 0.02 * S], col: rgba(hex(c), a), w: 2.5 });
          it.push({ k: 'pt', layer: 3, p: [x + 0.112 * S, by + 0.1 * S, z + 0.034 * S], r: 1.3, pal: P3('#1f2937'), a: a });
          it.push({ k: 'ln', a: [x - 0.066 * S, by + 0.03 * S, z], b: [x - 0.1 * S, by - 0.005 * S + (REDUCED ? 0 : 0.015 * Math.sin(ph * 1.3)), z], col: rgba(hex(dk), a), w: 1.8 });
          it.push({ k: 'pt', p: [x - 0.008 * S, by + 0.03 * S, z + 0.052 * S], r: 3.4 * S, pal: P3('#f2b84b'), a: a });
        }
        var scanned = 0, caught = 0, gaps = [], stack = 0, sx = 1.62, sz = 0.46;
        for (i = 0; i < N; i++) {
          var m = ex[i], u = u0 - i * GAP, name = s.PAT[m.pi], np2 = NP(m.node), xp = XP(m.exit);
          if (u >= 2200) { scanned++; if (m.caught) caught++; else if (gaps.indexOf(name) < 0) gaps.push(name); }
          if (!m.caught && u >= 3800) stack++;
          if (rd === -1 || u < 0) continue;
          var P = np2, al = 1, ph = u * 0.018, tag = name, tcol = '#4b5c72', yb = 0;
          if (u < 1600) { var w0 = ease(u / 1600); P = lerp3(V, np2, w0); al = Math.min(1, u / 250); yb = 0.012 * Math.abs(Math.sin(ph)); }
          else if (u < 2200) { ph = 0; }
          else if (m.caught) {
            var c2 = Math.min(1, (u - 2200) / 800); ph = u * 0.03; al = Math.max(0, 1 - c2 * c2); yb = 0.12 * Math.sin(Math.PI * Math.min(1, c2 * 1.4));
            tag = '\u2713 caught'; tcol = '#15803d';
          } else if (u < 3300) {
            var w1 = (u - 2200) / 1100; P = lerp3(np2, xp, w1); yb = 0.06 * Math.abs(Math.sin(w1 * Math.PI * 3));
            tag = '\u2717 missed'; tcol = '#dc2626';
          } else {
            var w2 = Math.min(1, (u - 3300) / 500); P = xp; al = 1 - w2; tag = '\u2717 missed'; tcol = '#dc2626';
            if (w2 < 1) {
              var cp = lerp3([xp[0], floor + 0.2, xp[2]], [sx, floor + 0.02 + stack * 0.022, sz], ease(w2));
              cp[1] += 0.15 * Math.sin(Math.PI * w2);
              it.push({ k: 'box', layer: 4, min: [cp[0] - 0.08, cp[1], cp[2] - 0.055], max: [cp[0] + 0.08, cp[1] + 0.018, cp[2] + 0.055], pal: P3('#fde68a') });
            }
          }
          if (al <= 0) continue;
          var X = P[0] - 0.04 * S, Z = P[2];
          it.push({ k: 'pl', layer: 1, zb: 0.02, pts: ring([X, floor + 0.003, Z], 0.075, 12, 'xz'), closed: true, fill: 'rgba(40,50,70,' + (0.12 * al) + ')' });
          mule(X, floor + yb, Z, ph, al);
          it.push({ k: 'txt', layer: 6, p: [X + 0.03, floor + yb + 0.34, Z], text: tag, size: 7.5, weight: 600, col: tcol, alpha: al });
        }
        // the targeted training data: missed patterns pile up, then feed the retrain
        var shown = stack;
        if (retr >= 0) {
          var n0 = s.ex[0].filter(function (mm) { return !mm.caught; }).length, gone = 0;
          for (k = 0; k < n0; k++) {
            var fk = clamp((retr * 1.25 - k * 0.12) / 0.45, 0, 1);
            if (fk >= 1) { gone++; continue; }
            if (fk <= 0) continue;
            gone++;
            var fp = lerp3([sx, floor + (n0 - 1 - k) * 0.022, sz], [LX, lensY - 0.06, LZ], ease(fk));
            fp[1] += 0.2 * Math.sin(Math.PI * fk);
            it.push({ k: 'box', layer: 4, min: [fp[0] - 0.07, fp[1], fp[2] - 0.05], max: [fp[0] + 0.07, fp[1] + 0.016, fp[2] + 0.05], pal: P3(k % 2 ? '#c7f0dc' : '#fde68a'), a: 1 - fk * 0.5 });
          }
          shown = Math.max(0, n0 - gone);
        }
        for (k = 0; k < shown; k++) it.push({ k: 'box', layer: 2, min: [sx - 0.08, floor + k * 0.022, sz - 0.055], max: [sx + 0.08, floor + 0.018 + k * 0.022, sz + 0.055], pal: P3(k % 2 ? '#c7f0dc' : '#fde68a') });
        it.push({ k: 'txt', layer: 6, p: [sx, floor - 0.13, sz], text: 'training data', size: 8.5, weight: 600, col: '#4b5c72' });
        if (shown) it.push({ k: 'txt', layer: 6, p: [sx, floor + 0.09 + shown * 0.022, sz], text: '+' + shown, size: 9, weight: 700, col: '#b7791f' });
        // the report card
        var gcx = 1.66, gz = -0.6, g0 = floor - 0.04, g1 = floor + 0.86, gw = 0.28;
        it.push({ k: 'poly', layer: 2, pts: [[gcx - gw, g0, gz], [gcx + gw, g0, gz], [gcx + gw, g1, gz], [gcx - gw, g1, gz]], fill: '#ffffff', stroke: '#c9d8e6', sw: 1.2 });
        var first = s.ex[0].filter(function (mm) { return mm.caught; }).length;
        if (rd === -1) { scanned = N; caught = first; gaps = []; s.ex[0].forEach(function (mm) { var nm = s.PAT[mm.pi]; if (!mm.caught && gaps.indexOf(nm) < 0) gaps.push(nm); }); }
        it.push({ k: 'txt', layer: 6, p: [gcx, g1 - 0.07, gz + 0.01], text: rd === 1 ? 'exam 2' : 'exam 1', size: 8, weight: 600, col: '#6b7a90' });
        var ratio = scanned ? caught / scanned : 1;
        it.push({ k: 'txt', layer: 6, p: [gcx, g1 - 0.23, gz + 0.01], text: caught + '/' + scanned, size: 14, weight: 700, col: !scanned ? '#94a3b8' : (ratio >= 0.8 ? '#15803d' : '#b45309') });
        if (rd === 1) it.push({ k: 'txt', layer: 6, p: [gcx, g1 - 0.36, gz + 0.01], text: 'was ' + first + '/' + N, size: 7.5, weight: 600, col: '#94a3b8' });
        it.push({ k: 'txt', layer: 6, p: [gcx, g1 - 0.48, gz + 0.01], text: 'gaps', size: 8, weight: 600, col: '#6b7a90' });
        if (!gaps.length && scanned) it.push({ k: 'txt', layer: 6, p: [gcx, g1 - 0.59, gz + 0.01], text: 'none yet', size: 8, weight: 600, col: '#15803d' });
        gaps.slice(0, 2).forEach(function (gn, gi) { it.push({ k: 'txt', layer: 6, p: [gcx, g1 - 0.59 - gi * 0.1, gz + 0.01], text: gn, size: 8, weight: 700, col: '#dc2626' }); });
        var cw = api.v && api.v.w ? api.v.w : 516, ts = clamp(cw / 516, 0.78, 1);
        if (cw < 420) it = it.filter(function (o) { return !(o.k === 'txt' && o.text === 'wallet flow on Solana'); });
        if (ts < 1) it.forEach(function (o) { if (o.k === 'txt') o.size = o.size * ts; });
        return it;
      }
    },

    lean: {
      pitch: 0.16, spanX: 3.5, spanY: 2.1,
      init: function (s) {
        s.code = ['theorem bellman_opt', '  (M : MDP S A) :', '  M.V\u22C6 = M.T M.V\u22C6 := by', '  apply fixed_pt_unique', '  exact M.contraction', '  simp [pg_theorem]'];
        s.lc = ['#7cc4ff', '#a9b8cc', '#7ee2b8', '#ffd479', '#ffd479', '#ffd479'];
        s.N = [[0.35, 0.1, 0], [0.9, 0.42, -0.15], [1.45, 0.04, 0], [0.9, -0.36, 0.12]];
        s.E = [[0, 1], [1, 2], [2, 3], [3, 0], [0, 2], [1, 3]];
        var R = [0.1, 0.5, 1.0, 0.2], V = [0, 0, 0, 0], succ = [[], [], [], []], k, a;
        s.E.forEach(function (e) { succ[e[0]].push(e[1]); });
        s.V = [V.slice()];
        for (k = 0; k < 8; k++) { var nv = []; for (a = 0; a < 4; a++) nv.push(R[a] + 0.8 * Math.max.apply(null, succ[a].map(function (b) { return s.V[k][b]; }))); s.V.push(nv); }
        var top = Math.max.apply(null, s.V[8]);
        s.V = s.V.map(function (row) { return row.map(function (v) { return v / top; }); });
        s.pol = succ.map(function (list) { return list.reduce(function (best, b) { return s.V[8][b] > s.V[8][best] ? b : best; }, list[0]); });
        s.p0 = null; s.l0 = null;
      },
      tap: function (s, e) { s.l0 = e.t; },
      build: function (s, api) {
        var LT = 560, nL = s.code.length, total = nL * LT + 3600, LOOP = total + 900, fl = -0.62, i;
        var el = kLoop(s, api, LOOP, total - 300), it = [], out = !REDUCED && el > total ? kPh(el, total, LOOP) : 0, vis = 1 - out;
        kStage(it, -1.92, 1.86, -0.44, 0.54, fl);
        // a dark editor window standing on the stage
        var x0 = -1.76, x1 = -0.06, y0 = fl + 0.1, y1 = 0.58, MONO = '"IBM Plex Mono", ui-monospace, Menlo, Consolas, monospace';
        it.push({ k: 'box', min: [x0 + 0.5, fl, -0.12], max: [x1 - 0.5, y0, -0.04], pal: P3('#2b3a52') });
        it.push({ k: 'box', min: [x0, y0, -0.06], max: [x1, y1, -0.02], pal: P3('#1a2942') });
        it.push({ k: 'poly', layer: 1, pts: [[x0, y0, -0.019], [x1, y0, -0.019], [x1, y1, -0.019], [x0, y1, -0.019]], fill: '#13213a', stroke: 'rgba(124,196,255,0.35)', sw: 1 });
        it.push({ k: 'poly', layer: 1, zb: 0.001, pts: [[x0, y1 - 0.12, -0.018], [x1, y1 - 0.12, -0.018], [x1, y1, -0.018], [x0, y1, -0.018]], fill: '#1d3050' });
        ['#ff8a80', '#ffd166', '#7bd389'].forEach(function (c, k) { it.push({ k: 'pt', layer: 2, p: [x0 + 0.08 + k * 0.08, y1 - 0.06, -0.01], r: 2.6, pal: P3(c), flat: true }); });
        it.push({ k: 'poly', layer: 2, pts: [[x1 - 0.72, y1 - 0.105, -0.012], [x1 - 0.05, y1 - 0.105, -0.012], [x1 - 0.05, y1 - 0.015, -0.012], [x1 - 0.72, y1 - 0.015, -0.012]], fill: '#2f6db0' });
        it.push({ k: 'txt', layer: 3, p: [x1 - 0.385, y1 - 0.06, -0.01], text: 'MDP.lean', size: 7, weight: 700, col: '#ffffff' });
        var hub = [0.9, 0.03, 0];
        for (i = 0; i < nL; i++) {
          var f = REDUCED ? 1 : clamp((el - i * LT) / (LT * 0.75), 0, 1);
          if (f <= 0) continue;
          var ly = y1 - 0.2 - i * 0.118, chars = Math.max(1, Math.round(s.code[i].length * f)), txt = s.code[i].slice(0, chars);
          it.push({ k: 'txt', layer: 3, p: [x0 + 0.07, ly, -0.01], text: txt, size: 8, weight: 500, col: s.lc[i], align: 'left', family: MONO, alpha: vis });
          if (!REDUCED && f < 1 && Math.floor(api.t / 260) % 2 === 0) {
            var cx = x0 + 0.075 + chars * 0.054;
            it.push({ k: 'ln', layer: 3, a: [cx, ly - 0.045, -0.01], b: [cx, ly + 0.045, -0.01], col: '#e6f2ff', w: 1.3 });
          }
          var ck = REDUCED ? 1 : clamp((el - i * LT - LT * 0.8) / 240, 0, 1);
          if (ck > 0) {
            var tp = [x1 - 0.1, ly, -0.01];
            kBadge(it, tp, '#22a06b', 'tick', ck * vis, 4.8 * (0.6 + 0.4 * backOut(ck)));
            var sp = REDUCED ? 1 : clamp((el - i * LT - LT * 0.8) / 700, 0, 1);
            if (sp > 0 && sp < 1) {
              var path = kArc(tp, hub, 0.28, 16), part = kPart(path, ease(sp));
              kBeam(it, part, '#22a06b', (1 - sp) * 0.9, 1.3, 4);
              it.push({ k: 'pt', layer: 5, p: part[part.length - 1], r: 2.6, pal: P3('#7ee2b8'), a: 1 - sp * 0.5 });
            }
          }
        }
        var qed = REDUCED ? 1 : clamp((el - nL * LT) / 400, 0, 1) * vis;
        kChip(it, [x1 - 0.34, y0 + 0.11, 0], 'QED \u220E', '#22a06b', qed, 8.5);
        // the MDP the proof is about, with values filling in and the best policy lighting up
        var sweep = REDUCED ? 8 : Math.min(8, Math.floor(el / 450)), Vs = s.V[sweep], conv = sweep >= 8;
        for (i = 0; i < s.E.length; i++) {
          var A = s.N[s.E[i][0]], B = s.N[s.E[i][1]], best = s.pol[s.E[i][0]] === s.E[i][1] && conv;
          var dx = B[0] - A[0], dy = B[1] - A[1], L = Math.sqrt(dx * dx + dy * dy) || 1, nx = -dy / L, ny = dx / L, pts = [];
          for (var k = 0; k <= 12; k++) { var u = 0.14 + 0.72 * k / 12, bow = Math.sin(Math.PI * u) * 0.1; pts.push([A[0] + dx * u + nx * bow, A[1] + dy * u + ny * bow, lerp(A[2], B[2], u)]); }
          if (best) kBeam(it, pts, '#16a3a3', 1, 2, 2); else it.push({ k: 'pl', pts: pts, col: 'rgba(140,165,200,0.6)', w: 1.2 });
          var e2 = pts[12], e1 = pts[10], ux = e2[0] - e1[0], uy = e2[1] - e1[1], ul = Math.sqrt(ux * ux + uy * uy) || 1;
          ux /= ul; uy /= ul;
          it.push({ k: 'poly', layer: 2, pts: [[e2[0] + ux * 0.05, e2[1] + uy * 0.05, e2[2]], [e2[0] - uy * 0.035, e2[1] + ux * 0.035, e2[2]], [e2[0] + uy * 0.035, e2[1] - ux * 0.035, e2[2]]], fill: best ? '#16a3a3' : 'rgba(140,165,200,0.7)' });
        }
        var RW = ['', '+\u00BD', '+1', ''], wave = REDUCED ? 1 : ((el % 450) / 450);
        for (i = 0; i < 4; i++) {
          it.push({ k: 'pt', layer: 2, p: s.N[i], r: 7 + 4 * Vs[i], pal: palFrom(mix(hex('#e3f2fd'), hex('#2a9d8f'), Vs[i])), hl: conv ? 0.5 : 0 });
          if (!conv && !REDUCED) kPulse(it, s.N[i], 0.05 + 0.1 * wave, '#2a9d8f', (1 - wave) * 0.8, 'xy');
          if (RW[i]) it.push({ k: 'txt', layer: 5, p: [s.N[i][0] + 0.17, s.N[i][1] + 0.15, s.N[i][2]], text: RW[i], size: 9, weight: 700, col: '#e9a23b' });
        }
        it.push({ k: 'txt', layer: 5, p: [0.9, 0.72, 0], text: '\u03B8 \u2190 \u03B8 + \u03B1\u2207J(\u03B8)', size: 9.5, weight: 600, col: '#3d93c9', family: MONO });
        if (!REDUCED && conv) {
          var ph = (el - 8 * 450) / 650, step = Math.floor(ph), fr = ph - step, cur = 0;
          for (var h = 0; h < step; h++) cur = s.pol[cur];
          var P0 = s.N[cur], P1 = s.N[s.pol[cur]], ag = lerp3(P0, P1, ease(fr));
          ag[1] += 0.2 + 0.18 * Math.sin(Math.PI * fr);
          it.push({ k: 'pt', layer: 4, p: ag, r: 6.5, pal: P3('#ffd166'), style: 'face', a: vis });
        }
        it.push({ k: 'txt', layer: 6, p: [(x0 + x1) / 2, fl + 0.004, 0.36], text: '32 machine-checked lemmas and theorems', size: 8.5, weight: 700, col: '#2f9e62' });
        it.push({ k: 'txt', layer: 6, p: [0.9, fl + 0.004, 0.36], text: 'Bellman updates', size: 8.5, weight: 600, col: '#4b5c72' });
        return it;
      }
    },

    dca: {
      pitch: 0.26, spanX: 3.5, spanY: 2.2,
      init: function (s) {
        var r = rng(33), v = 0, raw = [], i;
        for (i = 0; i < 24; i++) { v += (r() - 0.5) * 0.2 + 0.05 * Math.sin(i * 0.6); raw.push(v); }
        var lo = Math.min.apply(null, raw), hi = Math.max.apply(null, raw);
        s.price = raw.map(function (p) { return (p - lo) / (hi - lo); });
        s.cum = [[0, 0]];
        for (i = 0; i < 24; i++) { var buy = clamp(1.7 - s.price[i] * 1.6, 0.25, 1.7); s.cum.push([s.cum[i][0] + 1, s.cum[i][1] + buy]); }
        s.p0 = null; s.l0 = null;
      },
      tap: function (s, e) { s.l0 = e.t; },
      build: function (s, api) {
        var n = 24, stepT = 150, intro = 1500, done = intro + n * stepT, total = done + 3400, LOOP = total + 800, floor = -0.58, i;
        var el = kLoop(s, api, LOOP, total - 100), it = [], vis = 1 - (!REDUCED && el > total ? kPh(el, total, LOOP) : 0);
        var run = Math.max(0, el - intro), k = REDUCED ? n : Math.min(n, Math.floor(run / stepT)), fr = REDUCED ? 1 : clamp((run - k * stepT) / stepT, 0, 1);
        kStage(it, -1.8, 1.94, -0.5, 0.58, floor);
        function X(j) { return -1.55 + j * 0.088; }
        function Y(j) { return -0.22 + s.price[j] * 0.72; }
        var px0 = -1.64, px1 = 0.56, py0 = -0.4, py1 = 0.62, pz = -0.3;
        it.push({ k: 'box', min: [px0 + 0.8, floor, pz - 0.06], max: [px1 - 0.8, py0, pz - 0.02], pal: P3('#c9d6e4') });
        it.push({ k: 'poly', layer: 0, pts: [[px0, py0, pz], [px1, py0, pz], [px1, py1, pz], [px0, py1, pz]], fill: 'rgba(255,255,255,0.95)', stroke: 'rgba(190,205,222,0.95)', sw: 1 });
        for (i = 1; i < 4; i++) it.push({ k: 'ln', layer: 0, zb: 1, a: [px0 + 0.04, py0 + i * 0.255, pz + 0.004], b: [px1 - 0.04, py0 + i * 0.255, pz + 0.004], col: 'rgba(190,205,222,0.55)' });
        var all = [], seen = [], area = [];
        for (i = 0; i < n; i++) { all.push([X(i), Y(i), pz + 0.02]); if (i <= k) seen.push([X(i), Y(i), pz + 0.02]); }
        it.push({ k: 'pl', layer: 1, pts: all, col: 'rgba(247,147,26,0.2)', w: 1.4 });
        if (seen.length > 1 && el > intro) {
          area = seen.slice(); area.push([seen[seen.length - 1][0], py0 + 0.02, pz + 0.01]); area.push([seen[0][0], py0 + 0.02, pz + 0.01]);
          it.push({ k: 'pl', layer: 1, pts: area, closed: true, fill: 'rgba(247,147,26,0.12)' });
          kBeam(it, seen, '#f7931a', vis, 2, 2);
        }
        if (el > intro) for (i = 0; i <= Math.min(k, n - 1); i++) {
          if (s.price[i] < 0.3) it.push({ k: 'pt', layer: 3, p: [X(i), Y(i), pz + 0.03], r: 3.2, pal: P3('#22c55e'), hl: i === k ? 0.8 : 0 });
          else if (s.price[i] > 0.8) it.push({ k: 'pt', layer: 3, p: [X(i), Y(i), pz + 0.03], r: 3.2, pal: P3('#ef4444'), hl: i === k ? 0.8 : 0 });
        }
        if (k < n && el > intro) kBeam(it, [[X(k), py0 + 0.02, pz + 0.025], [X(k), py1 - 0.02, pz + 0.025]], '#4fa3e0', 0.6, 1, 3);
        [['on-chain', '#2f7fb8', -1.3], ['institutional', '#a87412', -0.6], ['prediction markets', '#1f8a7a', 0.22]].forEach(function (src, si) {
          kChip(it, [src[2], py1 + 0.13, pz], src[0], src[1], (REDUCED ? 1 : clamp((el - si * 180) / 300, 0, 1)) * vis, 7.5);
        });
        // a look-ahead bug gets caught early on
        if (!REDUCED && el < intro + 400) {
          var bf = clamp(el / 1100, 0, 1), bxy = [lerp(X(0), X(7), bf), lerp(Y(0), Y(7), bf) + 0.06, pz + 0.04];
          var caught = el > 1100, fade = caught ? clamp(1 - (el - 1100) / 700, 0, 1) : 1;
          it.push({ k: 'sprite', layer: 5, p: bxy, size: 5.5, a: fade, draw: function (ctx, x, y, kk, o) {
            var R2 = o.size * kk; ctx.save(); ctx.globalAlpha *= o.a; ctx.translate(x, y);
            ctx.fillStyle = '#1f1a17'; ctx.beginPath(); ctx.arc(R2 * 0.9, 0, R2 * 0.45, 0, 6.2832); ctx.fill();
            ctx.fillStyle = '#e63946'; ctx.beginPath(); ctx.arc(0, 0, R2, 0, 6.2832); ctx.fill();
            ctx.strokeStyle = '#1f1a17'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-R2, 0); ctx.lineTo(R2, 0); ctx.stroke();
            ctx.fillStyle = '#1f1a17'; [[-0.45, -0.45], [0.35, -0.5], [-0.4, 0.45], [0.4, 0.45]].forEach(function (d) { ctx.beginPath(); ctx.arc(d[0] * R2, d[1] * R2, R2 * 0.18, 0, 6.2832); ctx.fill(); });
            ctx.restore();
          } });
          if (caught) {
            kPulse(it, bxy, 0.06 + 0.1 * (1 - fade), '#4fa3e0', fade, 'xy');
            kChip(it, [bxy[0] + 0.45, bxy[1] + 0.16, bxy[2]], 'look-ahead bias fixed', '#22a06b', fade, 7.5);
          }
        }
        // two jars fill up, plain DCA and the strategy
        var JARS = [{ x: 0.86, lab: 'DCA', idx: 0, score: '39.73%', bg: '#6b7a90' }, { x: 1.56, lab: 'strategy', idx: 1, score: '70.71%', bg: '#b4690e' }];
        JARS.forEach(function (J) {
          var amt = lerp(s.cum[k][J.idx], s.cum[Math.min(n, k + 1)][J.idx], k < n ? fr : 0), h = el <= intro ? 0 : amt * 0.021 * vis;
          it.push({ k: 'pl', layer: 0, zb: 4, pts: ring([J.x, floor + 0.003, 0], 0.24, 20, 'xz'), closed: true, fill: 'rgba(20,30,50,0.16)' });
          if (h > 0.004) it.push({ k: 'cyl', b: [J.x, floor + 0.01, 0], r: 0.16, h: h, n: 18, pal: P3(J.idx ? '#f5b301' : '#cbd5e1') });
          if (k < n && el > intro && !REDUCED) {
            var yy = lerp(0.55, floor + 0.01 + h, fr * fr), rr = J.idx ? 0.06 + 0.04 * (1.7 - s.price[k] * 1.6) / 1.7 : 0.07;
            it.push({ k: 'cyl', layer: 2, b: [J.x, yy, 0], r: rr, h: 0.018, n: 14, pal: P3(J.idx ? '#f5b301' : '#cbd5e1') });
          }
          it.push({ k: 'cyl', layer: 3, b: [J.x, floor, 0], r: 0.2, h: 0.62, n: 22, pal: P3('#cfe8f5'), a: 0.22 });
          it.push({ k: 'pl', layer: 3, zb: 1, pts: ring([J.x, floor + 0.62, 0], 0.2, 22, 'xz'), closed: true, col: 'rgba(120,170,200,0.8)', w: 1.2 });
          it.push({ k: 'txt', layer: 6, p: [J.x, floor + 0.004, 0.4], text: J.lab, size: 9.5, weight: 700, col: '#4b5c72' });
          if (k >= n) {
            var pop = REDUCED ? 1 : clamp((el - done - (J.idx ? 300 : 0)) / 500, 0, 1);
            kChip(it, [J.x, floor + 0.78, 0], J.score, J.bg, pop * vis, 9.5);
            if (J.idx) kChip(it, [J.x - 0.3, floor + 1.02, 0], 'won 63.6% of windows', '#21867a', clamp(pop * 2 - 1, 0, 1) * vis, 8);
          }
        });
        return it;
      }
    },

    press: {
      pitch: 0.32, spanX: 3.4, spanY: 2.0, offY: 0.0, hoverYaw: 0.34, hoverPitch: 0.1,
      init: function (s) { s.p0 = null; },
      build: function (s, api) {
        var it = [], floor = -0.55, t = REDUCED ? 0 : api.t, sp = 1, i, k;
        kStage(it, -1.72, 1.62, -0.66, 0.86, floor);
        var DB = [{ z: -0.34, c: '#5b8fd6' }, { z: 0.02, c: '#3fa7b5' }, { z: 0.38, c: '#e9a23b' }];
        DB.forEach(function (d, di) {
          for (k = 0; k < 3; k++) it.push({ k: 'cyl', b: [-1.38, floor + k * 0.09, d.z], r: 0.13, h: 0.075, n: 16, pal: P3(d.c) });
          var pts = [];
          for (k = 0; k <= 14; k++) { var u = k / 14; pts.push([lerp(-1.25, -0.5, u), floor + 0.22 + Math.sin(u * Math.PI) * 0.12, lerp(d.z, 0, u * u)]); }
          kBeam(it, pts, d.c, 0.55, 1.6, 1);
          for (k = 0; k < 3; k++) {
            var f = REDUCED ? (k + 1) / 4 : ((t * 0.0006 * sp + k / 3 + di * 0.21) % 1), q = pts[Math.min(14, Math.floor(f * 14))];
            it.push({ k: 'pt', layer: 2, p: q, r: 3.2, pal: palFrom(mix(hex(d.c), WHITE, 0.25)), hl: 0.4 });
          }
        });
        var cycle = 900 / sp, ph = REDUCED ? 0.5 : (t % cycle) / cycle, squash = Math.sin(ph * Math.PI * 2) * 0.012;
        it.push({ k: 'box', min: [-0.5, floor, -0.32], max: [0.25, floor + 0.36 + squash, 0.32], pal: P3('#a9c7e8') });
        it.push({ k: 'box', min: [-0.42, floor + 0.36 + squash, -0.24], max: [0.17, floor + 0.44 + squash, 0.24], pal: P3('#cfe7f5') });
        var fz = 0.322, fyb = floor + 0.2 + squash * 0.5;
        it.push({ k: 'pt', layer: 2, p: [-0.24, fyb + 0.04, fz], r: 2.6, pal: P3('#3b2f2a') });
        it.push({ k: 'pt', layer: 2, p: [-0.02, fyb + 0.04, fz], r: 2.6, pal: P3('#3b2f2a') });
        var smile = [];
        for (var sm = 0; sm <= 8; sm++) { var su = sm / 8; smile.push([-0.21 + su * 0.16, fyb - 0.05 - Math.sin(su * Math.PI) * 0.04, fz]); }
        it.push({ k: 'pl', layer: 2, pts: smile, col: '#3b2f2a', w: 1.4 });
        it.push({ k: 'pt', layer: 2, p: [-0.31, fyb - 0.03, fz], r: 2.4, pal: P3('#ffcfa8'), a: 0.8 });
        it.push({ k: 'pt', layer: 2, p: [0.07, fyb - 0.03, fz], r: 2.4, pal: P3('#ffcfa8'), a: 0.8 });
        it.push({ k: 'pt', layer: 2, p: [-0.12, floor + 0.47 + squash, 0], r: 3.2, pal: P3(ph < 0.5 ? '#22c55e' : '#a7f3d0'), hl: ph < 0.5 ? 0.9 : 0.2 });
        if (!REDUCED) kPulse(it, [-0.12, floor + 0.47 + squash, 0], 0.03 + 0.07 * ph, '#22c55e', (1 - ph) * 0.7, 'xy');
        it.push({ k: 'cyl', axis: 'z', b: [0.3, floor + 0.2, -0.26], r: 0.06, h: 0.52, n: 14, pal: P3('#5d6675') });
        it.push({ k: 'cyl', axis: 'z', b: [0.3, floor + 0.07, -0.26], r: 0.06, h: 0.52, n: 14, pal: P3('#5d6675') });
        var sheetCols = [['#5b8fd6', '#3fa7b5', '#f59e0b'], ['#2a9d8f', '#22c55e', '#ef4444'], ['#3fa7b5', '#f59e0b', '#5b8fd6']];
        function sheet(cx, cy, cz, rot, idx, al) {
          var w = 0.26, d = 0.2, cs = Math.cos(rot), sn = Math.sin(rot);
          function P(x, z) { return [cx + x * cs - z * sn, cy, cz + x * sn + z * cs]; }
          it.push({ k: 'poly', layer: 2, zb: cy, pts: [P(-w, -d), P(w, -d), P(w, d), P(-w, d)], fill: 'rgba(255,255,255,' + al + ')', stroke: 'rgba(170,185,205,' + al + ')', sw: 0.8 });
          var cols = sheetCols[idx % 3];
          for (var b = 0; b < 3; b++) {
            var bx = -0.16 + b * 0.1, bh = 0.05 + 0.04 * ((idx + b) % 3);
            it.push({ k: 'poly', layer: 2, zb: cy + 0.001, pts: [P(bx, 0.12), P(bx + 0.06, 0.12), P(bx + 0.06, 0.12 - bh * 2), P(bx, 0.12 - bh * 2)], fill: rgba(hex(cols[b]), al) });
          }
          it.push({ k: 'pl', layer: 2, zb: cy + 0.002, pts: [P(0.05, 0.08), P(0.1, 0.0), P(0.15, 0.04), P(0.21, -0.1)], col: rgba(hex('#1f6f9f'), al), w: 1.2 });
        }
        var made = REDUCED ? 6 : Math.floor(t * sp / 900), pile = Math.min(6, made);
        for (i = 0; i < pile; i++) sheet(1.05, floor + 0.01 + i * 0.012, 0.02, (i % 3 - 1) * 0.12, made - pile + i, 1);
        if (!REDUCED) {
          var fly = ph, sx = lerp(0.38, 1.05, ease(fly)), sy = lerp(floor + 0.14, floor + 0.02 + pile * 0.012, ease(fly)) + 0.18 * Math.sin(Math.PI * fly);
          sheet(sx, sy, 0.02, fly * 0.3, made + 1, 1);
          var badge = made % 4;
          if (badge === 1 || badge === 3) {
            var bf = ph;
            kChip(it, [1.05, floor + 0.42 + bf * 0.2, 0.05], badge === 1 ? '+10% efficiency' : '+20% retention', badge === 1 ? '#22a06b' : '#1c7c91', Math.sin(Math.PI * bf), 8.5);
          }
        }
        it.push({ k: 'txt', layer: 6, p: [-1.38, floor + 0.004, 0.72], text: 'SQL sources', size: 9, weight: 700, col: '#4b5c72' });
        it.push({ k: 'txt', layer: 6, p: [1.05, floor + 0.004, 0.62], text: 'KPI reports', size: 9, weight: 700, col: '#4b5c72' });
        return it;
      }
    },

    hoop: {
      pitch: 0.26, spanX: 3.4, spanY: 1.95, offY: 0.0, hoverYaw: 0.4, hoverPitch: 0.14,
      init: function (s) { s.p0 = null; s.l0 = null; s.shots = []; s.hist = []; s.makes = 0; s.att = 0; s.streak = 0; s.r = rng(12); s.cur = null; },
      tap: function (s, e) { s.l0 = e.t - 6200; },
      build: function (s, api) {
        var it = [], floor = -0.62, rim = [0.75, 0.44, -0.28], el = startPlay(s, api), i;
        if (el > 2700) { s.p0 = api.t; el = 0; s.cur = null; }
        if (!s.cur) {
          var ang = 0.12 * Math.PI + s.r() * 0.76 * Math.PI, rr = 0.34 + s.r() * 0.66;
          var sx0 = clamp(rim[0] + Math.cos(ang) * rr, -0.06, 1.56), sz0 = clamp(rim[2] + Math.sin(ang) * rr, -0.6, 0.54);
          var dd = Math.sqrt((sx0 - rim[0]) * (sx0 - rim[0]) + (sz0 - rim[2]) * (sz0 - rim[2])), three = dd > 0.77 || (Math.abs(sx0 - rim[0]) > 0.754 && sz0 < -0.124);
          s.cur = { x: sx0, z: sz0, three: three, make: s.r() < clamp((three ? 0.36 : 0.48) + 0.06 * s.streak, 0.25, 0.75), logged: false };
        }
        var start = [s.cur.x, 0.05, s.cur.z], shot = 1100, fall = 420, ball, rot = el * 0.012, alpha = 1, msg = null, wig = 0;
        // a half court drawn to scale around the basket, with the three-point line centred on it
        kStage(it, -1.86, 1.8, -0.86, 0.76, floor);
        var CX0 = -0.15, CX1 = 1.65, BZ = -0.7, FZ = 0.62, W = 'rgba(255,255,255,0.95)';
        it.push({ k: 'pl', layer: 0, pts: [[CX0, floor, BZ], [CX1, floor, BZ], [CX1, floor, FZ], [CX0, floor, FZ]], closed: true, fill: 'rgba(241,213,166,0.92)', col: W, w: 1.4 });
        for (i = 1; i < 9; i++) it.push({ k: 'ln', layer: 0, zb: 1, a: [CX0 + i * 0.2, floor, BZ], b: [CX0 + i * 0.2, floor, FZ], col: 'rgba(196,150,90,0.2)' });
        it.push({ k: 'pl', layer: 0, zb: 2, pts: [[0.47, floor, BZ], [1.03, floor, BZ], [1.03, floor, -0.02], [0.47, floor, -0.02]], closed: true, fill: 'rgba(235,130,60,0.3)', col: W, w: 1.2 });
        it.push({ k: 'pl', layer: 0, zb: 3, pts: ring([0.75, floor, -0.02], 0.2, 24, 'xz'), closed: true, col: W, w: 1.2 });
        var rest = [];
        for (i = 0; i <= 12; i++) { var a4 = i / 12 * Math.PI; rest.push([rim[0] + Math.cos(a4) * 0.14, floor, rim[2] + Math.sin(a4) * 0.14]); }
        it.push({ k: 'pl', layer: 0, zb: 3, pts: rest, col: W, w: 1.1 });
        var R3 = 0.77, C3 = 0.754, zm = rim[2] + Math.sqrt(R3 * R3 - C3 * C3), th1 = Math.atan2(zm - rim[2], C3), line3 = [[rim[0] + C3, floor, BZ]];
        for (i = 0; i <= 36; i++) { var a3 = th1 + i / 36 * (Math.PI - 2 * th1); line3.push([rim[0] + Math.cos(a3) * R3, floor, rim[2] + Math.sin(a3) * R3]); }
        line3.push([rim[0] - C3, floor, BZ]);
        it.push({ k: 'pl', layer: 0, zb: 3, pts: line3, col: W, w: 1.3 });
        s.shots.forEach(function (sh) {
          if (sh.make) it.push({ k: 'pl', layer: 0, zb: 6, pts: ring([sh.x, floor, sh.z], 0.05, 12, 'xz'), closed: true, col: '#16a34a', w: 1.8 });
          else {
            it.push({ k: 'ln', layer: 0, zb: 6, a: [sh.x - 0.04, floor, sh.z - 0.04], b: [sh.x + 0.04, floor, sh.z + 0.04], col: '#dc2626', w: 1.8 });
            it.push({ k: 'ln', layer: 0, zb: 6, a: [sh.x - 0.04, floor, sh.z + 0.04], b: [sh.x + 0.04, floor, sh.z - 0.04], col: '#dc2626', w: 1.8 });
          }
        });
        it.push({ k: 'box', min: [rim[0] - 0.03, floor, -0.81], max: [rim[0] + 0.03, 0.6, -0.75], pal: P3('#8b95a7') });
        it.push({ k: 'box', min: [rim[0] - 0.02, 0.52, -0.75], max: [rim[0] + 0.02, 0.56, -0.5], pal: P3('#8b95a7') });
        it.push({ k: 'box', min: [rim[0] - 0.36, 0.32, -0.52], max: [rim[0] + 0.36, 0.86, -0.48], pal: P3('#f3f6f9'), a: 0.97 });
        it.push({ k: 'pl', zb: 0.05, pts: [[rim[0] - 0.36, 0.32, -0.475], [rim[0] + 0.36, 0.32, -0.475], [rim[0] + 0.36, 0.86, -0.475], [rim[0] - 0.36, 0.86, -0.475]], closed: true, col: '#e04a3a', w: 1.4 });
        it.push({ k: 'pl', zb: 0.05, pts: [[rim[0] - 0.12, 0.42, -0.475], [rim[0] + 0.12, 0.42, -0.475], [rim[0] + 0.12, 0.6, -0.475], [rim[0] - 0.12, 0.6, -0.475]], closed: true, col: '#e04a3a', w: 1.6 });
        if (el < shot) {
          var u = el / shot;
          ball = lerp3(start, [rim[0], rim[1] + 0.1, rim[2]], u); ball[1] += 0.55 * 4 * u * (1 - u);
        } else if (s.cur.make) {
          var v = (el - shot) / fall;
          if (v < 1) { ball = [rim[0], lerp(rim[1] + 0.1, 0.04, ease(v)), rim[2]]; wig = Math.sin(v * Math.PI) * 0.07; }
          else { var w2 = clamp((el - shot - fall) / 700, 0, 1); ball = [rim[0] - w2 * 0.25, floor + 0.11 + 0.32 * Math.abs(Math.sin(w2 * Math.PI * 1.5)) * (1 - w2), rim[2] + w2 * 0.2]; }
          msg = { text: s.cur.three ? '+3' : '+2', col: '#e4572e' };
        } else {
          var m = clamp((el - shot) / 800, 0, 1);
          ball = lerp3([rim[0] - 0.12, rim[1] + 0.12, rim[2]], [rim[0] - 0.6, floor + 0.11, 0.25], m); ball[1] += 0.4 * 4 * m * (1 - m);
          msg = { text: 'miss', col: '#8a94a6' };
        }
        if (el > shot + 60 && !s.cur.logged) {
          s.cur.logged = true; s.att++;
          if (s.cur.make) { s.makes++; s.streak++; } else s.streak = 0;
          s.shots.push({ x: s.cur.x, z: s.cur.z, make: s.cur.make }); s.hist.push(s.cur.make ? 1 : 0);
          if (s.shots.length > 14) s.shots.shift();
        }
        if (el > 2100) alpha = clamp(1 - (el - 2100) / 500, 0, 1);
        if (el > 2600) { ball = start.slice(); alpha = 1; msg = null; }
        if (msg && el > shot && el < 2300) {
          var mf = (el - shot) / 1200;
          it.push({ k: 'txt', layer: 6, p: [rim[0] - 0.5, 0.6 + mf * 0.15, rim[2]], text: msg.text, size: 15, weight: 700, col: msg.col, alpha: 1 - mf });
        }
        it.push({ k: 'pl', pts: ring(rim, 0.17, 24, 'xz'), closed: true, col: '#e4572e', w: 2.6 });
        var low = [];
        for (i = 0; i < 12; i++) {
          var an = i / 12 * 6.2832, tp = [rim[0] + Math.cos(an) * 0.17, rim[1], rim[2] + Math.sin(an) * 0.17];
          var bt = [rim[0] + Math.cos(an + 0.3) * (0.1 - wig * 0.3), 0.2 - wig, rim[2] + Math.sin(an + 0.3) * (0.1 - wig * 0.3)];
          low.push(bt);
          it.push({ k: 'ln', a: tp, b: bt, col: 'rgba(120,128,140,0.75)', w: 1 });
        }
        it.push({ k: 'pl', pts: low, closed: true, col: 'rgba(120,128,140,0.75)', w: 1 });
        var px = s.cur.x, pz = s.cur.z + 0.05, jump = el < 520 ? 0.09 * Math.sin(el / 520 * Math.PI) : 0, up = el < 420;
        it.push({ k: 'pl', layer: 0, zb: 9, pts: ring([px, floor, pz], 0.1, 14, 'xz'), closed: true, fill: 'rgba(60,40,20,0.15)' });
        it.push({ k: 'box', min: [px - 0.055, floor + jump, pz - 0.025], max: [px - 0.015, floor + 0.22 + jump, pz + 0.025], pal: P3('#2b3a4f') });
        it.push({ k: 'box', min: [px + 0.015, floor + jump, pz - 0.025], max: [px + 0.055, floor + 0.22 + jump, pz + 0.025], pal: P3('#2b3a4f') });
        it.push({ k: 'cyl', b: [px, floor + 0.22 + jump, pz], r: 0.075, h: 0.22, n: 14, pal: P3('#1f6f9f') });
        it.push({ k: 'txt', layer: 3, p: [px, floor + 0.33 + jump, pz + 0.08], text: '23', size: 8, weight: 700, col: '#ffffff' });
        // short black hair with a fringe falling over her forehead
        it.push({ k: 'pt', zb: -0.05, p: [px, floor + 0.548 + jump, pz - 0.02], r: 7.2, pal: P3('#17181d') });
        it.push({ k: 'pt', p: [px, floor + 0.52 + jump, pz], r: 6.5, pal: P3('#efc9a3'), style: 'face' });
        it.push({ k: 'sprite', zb: 0.01, p: [px, floor + 0.52 + jump, pz], size: 6.5, c: '#17181d', draw: kDrawFringe });
        [-1, 1].forEach(function (sd) {
          var sh = [px + sd * 0.07, floor + 0.42 + jump, pz], hd = up ? [px + sd * 0.04, floor + 0.64 + jump, pz] : [px + sd * 0.11, floor + 0.26 + jump, pz + 0.02];
          it.push({ k: 'ln', a: sh, b: hd, col: '#efc9a3', w: 3 });
        });
        var hot = s.streak >= 3;
        if (hot && el < shot && !REDUCED) {
          for (var fk = 1; fk <= 7; fk++) {
            var uf = Math.max(0, (el - fk * 32) / shot), fp = lerp3(start, [rim[0], rim[1] + 0.1, rim[2]], uf);
            fp[1] += 0.55 * 4 * uf * (1 - uf);
            it.push({ k: 'pt', layer: 2, p: fp, r: 5.2 - fk * 0.5, pal: P3(fk % 2 ? '#ff9f43' : '#ffd166'), a: 0.75 - fk * 0.09 });
          }
        }
        if (s.cur.make && el > shot + 180 && el < shot + 1100 && !REDUCED) {
          var cf = (el - shot - 180) / 920, CC = ['#ff9f43', '#ffffff', '#3d93c9', '#2a9d8f', '#ffd166'];
          for (var ck = 0; ck < 10; ck++) {
            var ca = ck / 10 * 6.2832 + 0.3, cd = 0.1 + cf * 0.45;
            it.push({ k: 'pt', layer: 4, p: [rim[0] + Math.cos(ca) * cd, rim[1] + 0.1 + cf * 0.25 - cf * cf * 0.7, rim[2] + Math.sin(ca) * cd * 0.6], r: 2.6, pal: P3(CC[ck % 5]), a: 1 - cf });
          }
        }
        if (hot && alpha > 0.1) it.push({ k: 'sprite', p: ball, zb: -0.01, size: 16, draw: function (ctx, x, y, k) { var g = ctx.createRadialGradient(x, y, 2, x, y, 16 * k); g.addColorStop(0, 'rgba(255,160,40,0.55)'); g.addColorStop(1, 'rgba(255,120,20,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 16 * k, 0, 6.2832); ctx.fill(); } });
        var hgt = clamp((ball[1] - floor) / 1.6, 0, 0.75);
        it.push({ k: 'pl', layer: 0, zb: 10, pts: ring([ball[0], floor, ball[2]], 0.1 * (1 - hgt), 16, 'xz'), closed: true, fill: 'rgba(80,50,20,' + (0.2 * alpha) + ')' });
        it.push({ k: 'pt', p: ball, r: 8.5, pal: P3('#ee7b30'), a: alpha, style: 'basket', rot: rot });
        // the story: raw split after a make and after a miss, then the Bayesian correction
        var am = 0, an = 0, bm = 0, bn = 0;
        for (var hi2 = 1; hi2 < s.hist.length; hi2++) { if (s.hist[hi2 - 1]) { an++; am += s.hist[hi2]; } else { bn++; bm += s.hist[hi2]; } }
        var pA = (am + 1) / (an + 2), pB = (bm + 1) / (bn + 2), pc = (s.makes + 1) / (s.att + 2);
        var cyc = kLoop(s, api, 12000, 9000), corr = ease(kPh(cyc, 7000, 7900)) * (1 - ease(kPh(cyc, 11000, 11900)));
        var vA = lerp(pA, pc + 0.012, corr), vB = lerp(pB, pc - 0.012, corr);
        it.push({ k: 'box', min: [-1.78, floor, -0.7], max: [-0.52, floor + 0.07, -0.44], pal: P3('#dfe6ee') });
        [[vA, '#ee7b30', -1.5, 'after make'], [vB, '#2a9d8f', -0.8, 'after miss']].forEach(function (b) {
          var h = 0.05 + 0.85 * b[0], x = b[2];
          it.push({ k: 'box', min: [x - 0.11, floor + 0.07, -0.64], max: [x + 0.11, floor + 0.07 + h, -0.5], pal: P3(b[1]) });
          it.push({ k: 'txt', layer: 6, p: [x, floor + 0.14 + h, -0.57], text: Math.round(b[0] * 100) + '%', size: 9, weight: 700, col: b[1] });
          it.push({ k: 'txt', layer: 6, p: [x, floor - 0.07, -0.42], text: b[3], size: 7, weight: 600, col: '#4b5c72' });
        });
        var last = s.hist.slice(-10), off = 10 - last.length, run = 0;
        for (i = last.length - 1; i >= 0 && last[i]; i--) run++;
        for (i = 0; i < 10; i++) {
          var hv = i >= off ? last[i - off] : -1, rx = -1.6 + i * 0.094;
          it.push({ k: 'box', layer: 2, min: [rx, 0.56, -0.66], max: [rx + 0.074, 0.63, -0.6], pal: P3(hv === 1 ? '#ee7b30' : hv === 0 ? '#c9d2dc' : '#eef2f6'), a: hv === -1 ? 0.55 : 1 });
        }
        if (run >= 3) kBeam(it, [[-1.6 + (10 - run) * 0.094, 0.665, -0.6], [-1.6 + 9 * 0.094 + 0.074, 0.665, -0.6]], '#ff9f43', 0.85, 2.2, 3);
        it.push({ k: 'txt', layer: 6, p: [-1.13, 0.75, -0.6], text: run >= 3 ? 'streak of ' + run : 'last 10 shots', size: 7.5, weight: 600, col: run >= 3 ? '#e4572e' : '#4b5c72' });
        var swp = kPh(cyc, 6300, 7300);
        if (swp > 0 && swp < 1) {
          var sx = lerp(-1.84, -0.46, ease(swp));
          it.push({ k: 'poly', layer: 5, pts: [[sx - 0.06, floor + 0.07, -0.44], [sx + 0.06, floor + 0.07, -0.44], [sx + 0.06, 0.4, -0.44], [sx - 0.06, 0.4, -0.44]], fill: 'rgba(79,163,224,0.2)' });
          kBeam(it, [[sx, floor + 0.07, -0.43], [sx, 0.4, -0.43]], '#4fa3e0', 1, 1.4, 5);
        }
        kChip(it, [-1.13, 0.97, -0.6], 'Bayesian correction', '#24517f', kPh(cyc, 6100, 6400) * (1 - kPh(cyc, 7700, 8000)));
        kChip(it, [-1.13, 0.97, -0.6], 'cold hand mostly disappears', '#21867a', kPh(cyc, 7900, 8300) * (1 - kPh(cyc, 10900, 11300)));
        return it;
      }
    },

    pitch: {
      pitch: 0.72, spanX: 3.8, spanY: 2.5, offY: 0.0, hoverYaw: 0.4, hoverPitch: 0.14,
      init: function (s) {
        s.A = [[-1.38, 0], [-0.9, -0.45], [-0.95, 0.42], [-0.38, -0.12], [-0.22, 0.5], [0.42, -0.36], [0.62, 0.3]];
        s.B = [[1.38, 0], [0.95, -0.2], [0.9, 0.45], [0.25, 0.05]];
        s.E = [[0, 1, 0.5], [0, 2, 0.4], [1, 3, 0.9], [2, 4, 0.8], [3, 4, 0.6], [3, 5, 0.9], [4, 6, 0.7], [5, 6, 0.5], [1, 2, 0.3], [3, 6, 0.6]];
        s.deg = s.A.map(function () { return 0; });
        s.E.forEach(function (e) { s.deg[e[0]] += e[2]; s.deg[e[1]] += e[2]; });
        s.seq = [0, 1, 3, 5, 6, 4, 3, 6, 5]; s.p0 = null; s.fans = true; s.fanT = -1e9;
        var r = rng(3), cols = ['#2f6fd6', '#e2524a', '#f2c94c', '#ffffff', '#2f6fd6', '#e2524a'];
        s.crowd = [];
        for (var i = 0; i < 26; i++) for (var row = 0; row < 2; row++) s.crowd.push({ p: [-1.7 + i * 0.136, -0.33 + row * 0.08, -1.0 - row * 0.09], c: cols[Math.floor(r() * 6)], ph: r() * 6.28 });
        for (var sd = -1; sd <= 1; sd += 2) for (i = 0; i < 11; i++) for (row = 0; row < 2; row++) s.crowd.push({ p: [sd * (1.85 + row * 0.09), -0.33 + row * 0.08, -0.85 + i * 0.17], c: cols[Math.floor(r() * 6)], ph: r() * 6.28 });
      },
      tap: function (s, e) { s.fans = !s.fans; s.fanT = e.t; s.p0 = e.t; },
      build: function (s, api) {
        var it = [], g = -0.4, el = startPlay(s, api), i, step = 560, n = s.seq.length - 1, t = api.t;
        if (el > n * step + 900) { s.p0 = api.t; el = 0; }
        var cyc = kLoop(s, api, 12000, 4000), Lf = cyc / 3000, L = Math.floor(Lf) % 4, lu = ease(kPh(Lf - Math.floor(Lf), 0.8, 1));
        var HZ = [[[0.35, -0.3, 0.42, 0.3], [-0.2, 0.35, 0.36, 0.22], [0.9, 0.05, 0.3, 0.32]], [[-0.6, -0.25, 0.42, 0.28], [0.3, 0.42, 0.36, 0.2], [-1.05, 0.12, 0.3, 0.3]],
          [[0.0, 0.0, 0.5, 0.34], [1.0, -0.42, 0.3, 0.22], [-0.95, -0.45, 0.3, 0.22]], [[0.62, 0.45, 0.42, 0.25], [-0.42, -0.42, 0.4, 0.24], [1.1, -0.1, 0.26, 0.3]]];
        var zones = HZ[L].map(function (z, zi) { var z2 = HZ[(L + 1) % 4][zi]; return [lerp(z[0], z2[0], lu), lerp(z[1], z2[1], lu), lerp(z[2], z2[2], lu), lerp(z[3], z2[3], lu)]; });
        kStage(it, -2.12, 2.12, -1.34, 1.02, g - 0.02);
        for (i = 0; i < 8; i++) {
          var x0 = -1.6 + i * 0.4;
          it.push({ k: 'pl', layer: 0, pts: [[x0, g, -0.8], [x0 + 0.4, g, -0.8], [x0 + 0.4, g, 0.8], [x0, g, 0.8]], closed: true, fill: i % 2 ? '#43a047' : '#4caf50' });
        }
        zones.forEach(function (hz, hi) {
          var pts = [];
          for (var a = 0; a < 24; a++) { var th = a / 24 * 6.2832; pts.push([hz[0] + Math.cos(th) * hz[2], g, hz[1] + Math.sin(th) * hz[3]]); }
          it.push({ k: 'pl', layer: 0, zb: 2 + hi, pts: pts, closed: true, fill: ['rgba(255,214,90,0.28)', 'rgba(255,160,60,0.24)', 'rgba(255,214,90,0.2)'][hi] });
        });
        var W = 'rgba(255,255,255,0.92)';
        it.push({ k: 'pl', layer: 1, pts: [[-1.6, g, -0.8], [1.6, g, -0.8], [1.6, g, 0.8], [-1.6, g, 0.8]], closed: true, col: W, w: 1.3 });
        it.push({ k: 'ln', layer: 1, a: [0, g, -0.8], b: [0, g, 0.8], col: W, w: 1.2 });
        it.push({ k: 'pl', layer: 1, pts: ring([0, g, 0], 0.25, 28, 'xz'), closed: true, col: W, w: 1.2 });
        [-1, 1].forEach(function (sd) {
          it.push({ k: 'pl', layer: 1, pts: [[1.6 * sd, g, -0.42], [1.22 * sd, g, -0.42], [1.22 * sd, g, 0.42], [1.6 * sd, g, 0.42]], col: W, w: 1.2 });
          it.push({ k: 'pl', layer: 2, pts: [[1.6 * sd, g, -0.17], [1.6 * sd, g + 0.16, -0.17], [1.6 * sd, g + 0.16, 0.17], [1.6 * sd, g, 0.17]], col: W, w: 1.6 });
          it.push({ k: 'pl', layer: 2, pts: [[1.6 * sd, g + 0.16, -0.17], [1.7 * sd, g + 0.12, -0.17], [1.7 * sd, g + 0.12, 0.17], [1.6 * sd, g + 0.16, 0.17]], closed: true, fill: 'rgba(255,255,255,0.35)', col: 'rgba(255,255,255,0.6)', w: 0.8 });
        });
        it.push({ k: 'box', layer: 0, zb: -2, min: [-1.8, g - 0.02, -1.25], max: [1.8, -0.28, -0.9], pal: P3('#cfd8e3') });
        it.push({ k: 'box', layer: 0, zb: -2, min: [-2.02, g - 0.02, -0.95], max: [-1.78, -0.28, 0.95], pal: P3('#cfd8e3') });
        it.push({ k: 'box', layer: 0, zb: -2, min: [1.78, g - 0.02, -0.95], max: [2.02, -0.28, 0.95], pal: P3('#cfd8e3') });
        var auto = clamp(1 - kPh(cyc, 9000, 9500) + kPh(cyc, 11300, 11800), 0, 1);
        var fanA = (s.fans ? clamp((t - s.fanT) / 500, 0, 1) : clamp(1 - (t - s.fanT) / 500, 0, 1)) * auto;
        if (fanA > 0.02) s.crowd.forEach(function (f) { var jump = REDUCED ? 0 : Math.max(0, Math.sin(t * 0.008 + f.ph)) * 0.03; it.push({ k: 'pt', layer: 1, p: [f.p[0], f.p[1] + 0.05 + jump, f.p[2]], r: 2.6, pal: P3(f.c), a: fanA }); });
        var k = el < n * step ? Math.floor(el / step) : n - 1, u = el < n * step ? (el % step) / step : 1;
        var from = s.A[s.seq[k]], to = s.A[s.seq[k + 1]];
        for (i = 0; i < s.E.length; i++) {
          var e = s.E[i], A = s.A[e[0]], B = s.A[e[1]];
          var act = (e[0] === s.seq[k] && e[1] === s.seq[k + 1]) || (e[1] === s.seq[k] && e[0] === s.seq[k + 1]);
          it.push({ k: 'ln', layer: 2, a: [A[0], g + 0.03, A[1]], b: [B[0], g + 0.03, B[1]], col: act ? 'rgba(255,255,255,0.95)' : 'rgba(255,213,74,' + (0.45 + 0.4 * e[2]) + ')', w: 1 + 2.2 * e[2] });
        }
        for (i = 0; i < s.A.length; i++) it.push({ k: 'pt', layer: 2, p: [s.A[i][0], g + 0.07, s.A[i][1]], r: 4.2 + 1.3 * s.deg[i], pal: P3('#2f6fd6') });
        for (i = 0; i < s.B.length; i++) it.push({ k: 'pt', layer: 2, p: [s.B[i][0], g + 0.07, s.B[i][1]], r: 4.6, pal: P3('#e2524a') });
        function bpos(q) { return [lerp(from[0], to[0], q), g + 0.08 + 0.18 * 4 * q * (1 - q), lerp(from[1], to[1], q)]; }
        var trail = [];
        for (i = 6; i >= 0; i--) trail.push(bpos(clamp(u - i * 0.05, 0, 1)));
        it.push({ k: 'pl', layer: 3, pts: trail, col: 'rgba(255,255,255,0.55)', w: 2 });
        it.push({ k: 'pt', layer: 3, p: bpos(u), r: 4.6, pal: P3('#fbfcfd'), style: 'soccer', rot: el * 0.01 });
        kChip(it, [-1.42, 0.06, -1.08], 'league ' + 'ABCD'.charAt(L) + ' of 4', '#24517f', 1, 8.5);
        kChip(it, [1.36, 0.06, -1.08], 'no spectators', '#6b7a90', s.fans ? 1 - auto : 1, 8.5);
        var rc = clamp(1 - kPh(cyc, 5700, 6100) + kPh(cyc, 11600, 12000), 0, 1);
        kChip(it, [0, g, 1.14], 'similar network structure', '#21867a', rc, 9);
        kChip(it, [0, g, 1.14], 'different territory', '#c2611f', 1 - rc, 9);
        return it;
      }
    },

    weather: {
      pitch: 0.5, spanX: 3.6, spanY: 2.2, offY: 0.0, hoverYaw: 0.4, hoverPitch: 0.14,
      init: function (s) {
        var r = rng(77), i;
        s.bars = [];
        for (i = 0; i < 26; i++) { var tt = i / 25; s.bars.push({ h: 0.12 + 0.5 * tt * tt + (r() - 0.5) * 0.12, a: clamp(tt * 1.1 - 0.1 + (r() - 0.5) * 0.25, 0, 1) }); }
        var GB = [[0.05, 0.05], [0.25, 0.12], [0.45, 0.08], [0.7, 0.1], [0.82, 0.18], [0.8, 0.28], [0.9, 0.36], [0.78, 0.42], [0.7, 0.5], [0.66, 0.6], [0.6, 0.7], [0.55, 0.76], [0.52, 0.82], [0.6, 0.9], [0.52, 0.98], [0.38, 0.99], [0.26, 0.95], [0.3, 0.86], [0.22, 0.8], [0.3, 0.74], [0.34, 0.66], [0.4, 0.6], [0.38, 0.5], [0.3, 0.44], [0.22, 0.4], [0.26, 0.3], [0.36, 0.26], [0.2, 0.2]];
        function W(p) { return [-1.55 + p[0] * 0.95, -0.5 + p[1] * 1.15, -0.3]; }
        s.map = GB.map(W);
        function inside(x, y) { var c = false; for (var a = 0, b = GB.length - 1; a < GB.length; b = a++) { if ((GB[a][1] > y) !== (GB[b][1] > y) && x < (GB[b][0] - GB[a][0]) * (y - GB[a][1]) / (GB[b][1] - GB[a][1]) + GB[a][0]) c = !c; } return c; }
        s.cities = [];
        while (s.cities.length < 26) { var x = r(), y = r(); if (inside(x, y)) s.cities.push({ p: W([x, y]), temp: clamp(1 - y * 0.9 + (r() - 0.5) * 0.25, 0, 1), ph: r() * 6.28 }); }
        s.drops = [];
        for (i = 0; i < 16; i++) s.drops.push([-0.85 + r() * 0.5, r(), 0.0 + r() * 0.15]);
        s.p0 = null;
      },
      build: function (s, api) {
        var it = [], floor = -0.55, i, t = api.t, cyc = kLoop(s, api, 12000, 9000);
        kStage(it, -1.82, 1.68, -0.5, 0.54, floor);
        var STR = ['#08306b', '#2171b5', '#6baed6', '#c6dbef', '#fee0d2', '#fc9272', '#de2d26', '#67000d'].map(hex);
        var TMP = ['#2b6cb0', '#63b3ed', '#9ae6b4', '#f6e05e', '#f6ad55'].map(hex);
        it.push({ k: 'pl', layer: 0, pts: [[-1.7, -0.58, -0.32], [-0.48, -0.58, -0.32], [-0.48, 0.72, -0.32], [-1.7, 0.72, -0.32]], closed: true, fill: 'rgba(196,226,244,0.85)', col: 'rgba(150,190,220,0.9)', w: 1 });
        it.push({ k: 'pl', layer: 0, zb: 2, pts: s.map, closed: true, fill: '#e3f1d9', col: '#7fb276', w: 1.2 });
        // each city is a pin standing out of the map, taller where it is warmer
        s.cities.forEach(function (c, ci) {
          var g = REDUCED ? 1 : ease(kPh(cyc, 200 + ci * 45, 900 + ci * 45)) * (1 - kPh(cyc, 11300, 11800)), L = (0.04 + c.temp * 0.2) * g, col = cmap(TMP, c.temp);
          if (g <= 0.01) return;
          it.push({ k: 'cyl', layer: 1, b: [c.p[0], c.p[1], -0.31], axis: 'z', r: 0.012, h: L, n: 8, pal: palFrom(mix(col, hex('#8a9bb0'), 0.35)) });
          it.push({ k: 'pt', layer: 2, p: [c.p[0], c.p[1], -0.31 + L], r: 3.1, pal: palFrom(col) });
        });
        for (i = 0; i < s.bars.length; i++) {
          var b = s.bars[i], gr = REDUCED ? 1 : backOut(kPh(cyc, 1600 + i * 95, 2300 + i * 95)) * (1 - kPh(cyc, 11300, 11800)), x0 = -0.12 + i * 0.064;
          if (gr <= 0.005) continue;
          it.push({ k: 'box', min: [x0, floor, -0.15], max: [x0 + 0.055, floor + Math.max(0.01, b.h * gr), 0.15], pal: palFrom(cmap(STR, b.a)) });
        }
        var trend = [];
        var rv = REDUCED ? 1 : kPh(cyc, 4300, 6300) * (1 - kPh(cyc, 11300, 11800));
        for (i = 0; i <= 25; i++) { var tt = i / 25; trend.push([-0.09 + i * 0.064, floor + 0.2 + 0.5 * tt * tt + 0.06, 0.16]); }
        kBeam(it, kPart(trend.slice(0, 18), clamp(rv / 0.68, 0, 1)), '#d4793a', 0.9, 1.8, 3);
        if (rv > 0.68) kBeam(it, kPart(trend.slice(17), (rv - 0.68) / 0.32), '#c0392b', 1, 2.6, 3);
        kChip(it, [0.7, 0.72, 0.1], 'warming has picked up speed', '#b23a2e', kPh(cyc, 6300, 6700) * (1 - kPh(cyc, 11000, 11400)), 8.5);
        kChip(it, [0.7, 0.72, 0.1], '142 years of records', '#24517f', kPh(cyc, 1500, 1900) * (1 - kPh(cyc, 6100, 6400)), 8.5);
        kChip(it, [-1.09, 0.86, -0.3], '76 UK cities', '#21867a', kPh(cyc, 300, 700) * (1 - kPh(cyc, 11000, 11400)), 8.5);
        var sun = [1.35, 0.42, 0];
        it.push({ k: 'pt', layer: 3, p: sun, r: 12, pal: P3('#ffc83d') });
        for (var k = 0; k < 8; k++) {
          var an = k / 8 * 6.2832 + (REDUCED ? 0 : t * 0.0006);
          it.push({ k: 'ln', layer: 3, a: [sun[0] + Math.cos(an) * 0.21, sun[1] + Math.sin(an) * 0.21, 0], b: [sun[0] + Math.cos(an) * 0.3, sun[1] + Math.sin(an) * 0.3, 0], col: '#ffa41b', w: 1.6 });
        }
        it.push({ k: 'txt', layer: 6, p: [-1.09, floor + 0.004, 0.22], text: 'spatial snapshot', size: 9, weight: 600, col: '#4b5c72' });
        it.push({ k: 'txt', layer: 6, p: [0.7, floor + 0.004, 0.36], text: 'century-long trend', size: 9, weight: 600, col: '#4b5c72' });
        return it;
      }
    },

    equalizer: {
      pitch: 0.42, spanX: 3.5, spanY: 2.1, offY: 0.0,
      init: function (s) { s.p0 = null; s.l0 = null; },
      tap: function (s, e) { s.l0 = e.t - 3900; },
      build: function (s, api) {
        var it = [], floor = -0.55, t = api.t, cyc = kLoop(s, api, 11500, 7600), i, k, n = 20, cx = -0.85, R = 0.55;
        kStage(it, -1.78, 1.78, -0.78, 0.78, floor);
        var surv = REDUCED ? 1 : kPh(cyc, 5000, 5800) * (1 - kPh(cyc, 10600, 11300));
        var rock = { 18: 1, 19: 1, 0: 1, 1: 1, 2: 1 };
        it.push({ k: 'pl', layer: 0, pts: ring([cx, floor + 0.002, 0], R + 0.1, 48, 'xz'), closed: true, col: 'rgba(42,157,143,0.35)', w: 1.2 });
        for (i = 0; i < n; i++) {
          var a = i / n * 6.2832, x = cx + Math.cos(a) * R, z = Math.sin(a) * R, isR = !!rock[i];
          var h = REDUCED ? 0.25 : 0.07 + 0.42 * Math.pow(Math.abs(Math.sin(t * 0.0042 + i * 0.9) * Math.sin(t * 0.0017 + i * 0.35)), 0.8) + (isR ? 0.12 * surv : 0);
          var col = isR ? mix(hex('#e4572e'), hex('#f2a541'), (i + 2) % 20 / 5) : hsl(185 - i * 4, 0.55, 0.62);
          it.push({ k: 'box', min: [x - 0.042, floor, z - 0.042], max: [x + 0.042, floor + h, z + 0.042], pal: palFrom(isR ? col : mix(col, WHITE, 0.15 * surv)) });
        }
        var beat = REDUCED ? 0.4 : 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 0.0084)) * (0.6 + 0.4 * surv), bob = REDUCED ? 0 : Math.sin(t * 0.003) * 0.035;
        it.push({ k: 'sprite', layer: 3, p: [cx, 0.3 + bob, 0], size: 16, glow: beat, t: t, draw: drawBrain });
        var TB = [['anxiety', '#e9a23b'], ['depression', '#3d93c9'], ['insomnia', '#2a9d8f'], ['OCD', '#8f6bc9']], tx = [0.42, 0.78, 1.14, 1.5];
        TB.forEach(function (tb, j) {
          var lvl = REDUCED ? 0.45 : 0.32 + 0.1 * Math.sin(t * 0.0021 + j * 1.7) + (j === 1 ? 0.28 * surv : 0);
          it.push({ k: 'pl', layer: 0, zb: 4, pts: ring([tx[j], floor + 0.003, 0], 0.11, 18, 'xz'), closed: true, fill: 'rgba(40,50,70,0.12)' });
          it.push({ k: 'cyl', b: [tx[j], floor, 0], r: 0.072, h: lvl * 0.7, n: 16, pal: P3(tb[1]) });
          it.push({ k: 'cyl', layer: 2, b: [tx[j], floor, 0], r: 0.085, h: 0.72, n: 16, pal: P3('#dbe9f4'), a: 0.22 });
          it.push({ k: 'txt', layer: 6, p: [tx[j], j % 2 ? floor - 0.27 : floor - 0.08, 0.14], text: tb[0], size: 8, weight: j === 1 && surv > 0.5 ? 700 : 500, col: j === 1 && surv > 0.5 ? '#2b6cb0' : '#4b5c72' });
        });
        function segP(idx) { var a = idx / n * 6.2832; return [cx + Math.cos(a) * R, floor + 0.3, Math.sin(a) * R]; }
        function tubeP(j) { return [tx[j], floor + 0.74, 0]; }
        // 64 tests flicker between genres and conditions, then FDR control clears all but one
        var tests = REDUCED ? 64 : Math.round(64 * kPh(cyc, 300, 4200)), clear = REDUCED ? 1 : kPh(cyc, 4200, 5000);
        if (!REDUCED && cyc < 5000) {
          var kn = Math.floor(cyc / 90);
          for (k = Math.max(0, kn - 5); k <= kn; k++) {
            var age = (cyc - k * 90) / 450, al = (1 - age) * (1 - clear);
            if (al <= 0.02 || age < 0) continue;
            var sg = (k * 7 + 3) % n, tj = (k * 3 + 1) % 4;
            kBeam(it, kArc(segP(sg), tubeP(tj), 0.32, 16), TB[tj][1], 0.55 * al, 1.1, 3);
          }
        }
        if (surv > 0.01) {
          var path = kArc(segP(0), tubeP(1), 0.42, 22);
          kBeam(it, kPart(path, REDUCED ? 1 : kPh(cyc, 5000, 5700)), '#e4572e', surv, 2.2, 4);
          if (!REDUCED) {
            var fl = ((cyc - 5000) % 1300) / 1300;
            it.push({ k: 'pt', layer: 5, p: kPart(path, fl)[kPart(path, fl).length - 1], r: 3, pal: palFrom(mix(hex('#e4572e'), WHITE, 0.6)), a: surv });
          }
          kPulse(it, [tx[1], floor + 0.003, 0], 0.12 + 0.08 * ((t * 0.001) % 1), '#3d93c9', 0.6 * surv * (1 - (t * 0.001) % 1));
        }
        kChip(it, [-0.85, 0.86, 0], 'tests run ' + tests + ' of 64', '#24517f', 1 - kPh(cyc, 4300, 4700), 8.5);
        kChip(it, [-0.85, 0.86, 0], 'FDR control', '#6b7a90', kPh(cyc, 4300, 4700) * (1 - kPh(cyc, 5500, 5900)), 8.5);
        kChip(it, [-0.85, 0.86, 0], 'one link survives every check', '#b5452c', kPh(cyc, 5600, 6000) * (1 - kPh(cyc, 10400, 10900)), 8.5);
        kChip(it, [0.96, 0.86, 0], 'rock and metal \u2194 depression', '#b5452c', kPh(cyc, 6000, 6400) * (1 - kPh(cyc, 10400, 10900)), 8.5);
        kChip(it, [0.96, 0.62, 0], 'direction unknown', '#6b7a90', kPh(cyc, 7200, 7600) * (1 - kPh(cyc, 10400, 10900)), 8);
        return it;
      }
    },

    piano: {
      pitch: 0.3, spanX: 3.3, spanY: 2.1, offY: 0.0, hoverYaw: 0.4, hoverPitch: 0.12,
      init: function (s) {
        s.p0 = null;
        s.songs = [
          { name: 'Bach', mode: 'major', col: '#3d93c9', notes: [[0, 0, 1], [2, 1, 1], [4, 2, 1], [5, 3, 1], [7, 4, 2], [5, 6, 1], [4, 7, 1], [2, 8, 2], [0, 10, 2], [7, 12, 1], [9, 13, 1], [7, 14, 2]] },
          { name: 'Chopin', mode: 'minor', col: '#2a9d8f', notes: [[9, 0, 2], [7, 2, 1], [8, 3, 1], [5, 4, 2], [4, 6, 1], [2, 7, 1], [4, 8, 2], [9, 10, 1], [11, 11, 1], [12, 12, 3]] },
          { name: 'Mozart', mode: 'major', col: '#c9a24a', notes: [[0, 0, 1], [0, 1, 1], [7, 2, 1], [7, 3, 1], [9, 4, 1], [9, 5, 1], [7, 6, 2], [5, 8, 1], [5, 9, 1], [4, 10, 1], [4, 11, 1], [2, 12, 1], [2, 13, 1], [0, 14, 2]] }
        ];
        var r = rng(61), C = [[0.86, 0.52], [1.06, 0.38], [1.24, 0.53]];
        s.space = C.map(function (c) { var pts = []; for (var k = 0; k < 7; k++) pts.push([c[0] + gauss(r) * 0.045, c[1] + gauss(r) * 0.035]); return pts; });
      },
      build: function (s, api) {
        var el = startPlay(s, api), it = [], kw = 0.2, x0 = -1.4, i, BEAT = 250, PH = 17 * BEAT;
        var keyTop = -0.44, sp = 0.0011, ix = Math.floor(el / PH) % s.songs.length, song = s.songs[ix], tl = el % PH;
        it.push({ k: 'poly', layer: 0, pts: [[-1.5, -0.34, -0.42], [1.42, -0.34, -0.42], [1.42, 0.78, -0.42], [-1.5, 0.78, -0.42]], fill: '#eef4f9', stroke: '#c9d8e6', sw: 1 });
        for (i = 0; i <= 14; i++) it.push({ k: 'ln', layer: 0, zb: 1, a: [x0 + i * kw, -0.34, -0.41], b: [x0 + i * kw, 0.78, -0.41], col: 'rgba(160,185,210,0.35)' });
        it.push({ k: 'txt', layer: 6, p: [-1.38, 0.68, -0.4], text: song.name, size: 10.5, weight: 700, col: song.col, align: 'left' });
        var mj = song.mode === 'major', mx0 = -1.32 + song.name.length * 0.12;
        it.push({ k: 'poly', layer: 5, pts: [[mx0, 0.63, -0.39], [mx0 + 0.36, 0.63, -0.39], [mx0 + 0.36, 0.73, -0.39], [mx0, 0.73, -0.39]], fill: mj ? '#f2e4bd' : '#d6e8f5', stroke: mj ? '#cdb06c' : '#9cc3e0', sw: 1 });
        it.push({ k: 'txt', layer: 6, p: [mx0 + 0.18, 0.68, -0.385], text: song.mode, size: 8, weight: 700, col: mj ? '#9b7d3b' : '#2b6cb0' });
        it.push({ k: 'poly', layer: 1, pts: [[0.72, 0.27, -0.36], [1.36, 0.27, -0.36], [1.36, 0.63, -0.36], [0.72, 0.63, -0.36]], fill: 'rgba(255,255,255,0.92)', stroke: '#c9d8e6', sw: 1 });
        s.space.forEach(function (pts, ci) {
          var cur = ci === ix, cc = s.songs[ci].col, pul = REDUCED ? 0 : 0.5 + 0.5 * Math.sin(api.t * 0.006);
          pts.forEach(function (q) { it.push({ k: 'pt', layer: 2, p: [q[0], q[1], -0.35], r: cur ? 2.8 : 2.2, pal: P3(cc), a: cur ? 1 : 0.45 }); });
          if (cur) it.push({ k: 'pt', layer: 3, p: [pts[0][0], pts[0][1], -0.34], r: 4.2, pal: P3('#ffffff'), hl: 0.6 + 0.4 * pul });
        });
        it.push({ k: 'txt', layer: 6, p: [1.04, 0.22, -0.35], text: 'style space', size: 7.5, weight: 600, col: '#44546a' });
        kStage(it, -1.64, 1.56, -0.58, 0.52, -0.64);
        it.push({ k: 'box', layer: 0, min: [-1.5, -0.64, -0.42], max: [1.42, -0.555, 0.38], pal: P3('#2b2f3a') });
        it.push({ k: 'box', layer: 0, zb: 1, min: [-1.5, -0.555, -0.44], max: [1.42, -0.32, -0.36], pal: P3('#2b2f3a') });
        var lit = {}, sparks = [];
        song.notes.forEach(function (n) {
          var start = n[1] * BEAT, end = (n[1] + n[2]) * BEAT, xc = x0 + n[0] * kw + kw / 2;
          if (REDUCED) { lit[n[0]] = 0; return; }
          if (tl > end) return;
          var bottom = keyTop + 0.02 + Math.max(0, start - tl) * sp, top = keyTop + 0.02 + Math.max(0, end - tl) * sp;
          if (bottom > 0.76) return;
          top = Math.min(top, 0.76);
          if (top - bottom > 0.005) it.push({ k: 'box', layer: 1, min: [xc - 0.07, bottom, -0.2], max: [xc + 0.07, top, -0.12], pal: P3(song.col), a: 0.95 });
          if (tl >= start && tl <= end) { lit[n[0]] = 1; if (tl - start < 160) sparks.push([xc, (tl - start) / 160]); }
        });
        for (i = 0; i < 14; i++) {
          var on = lit[i] != null, down = on ? 0.045 : 0, x = x0 + i * kw;
          it.push({ k: 'box', min: [x, -0.55 - down, -0.32], max: [x + kw - 0.012, -0.44 - down, 0.32], pal: on ? palFrom(mix(hex(song.col), WHITE, 0.25)) : P3('#fbfbfd') });
        }
        [0, 1, 3, 4, 5, 7, 8, 10, 11, 12].forEach(function (b) {
          var x = x0 + b * kw + kw * 0.68;
          it.push({ k: 'box', layer: 2, min: [x, -0.44, -0.32], max: [x + kw * 0.6, -0.36, 0.06], pal: P3('#23262f') });
        });
        sparks.forEach(function (sp2) { [-0.06, 0, 0.06].forEach(function (dx, di) { it.push({ k: 'txt', layer: 6, p: [sp2[0] + dx * (1 + sp2[1]), -0.3 + sp2[1] * (0.12 + di * 0.05), -0.15], text: '\u2726', size: 8 + di * 2, col: song.col, alpha: 1 - sp2[1] }); }); });
        it.push({ k: 'txt', layer: 6, p: [-1.28, 0.53, -0.4], text: 'generated \u2726', size: 8, align: 'left', weight: 600, col: '#44546a', alpha: 0.85 });
        // each finished piece flies into style space and lands with its composer, whatever its mode
        var fl = REDUCED ? 0 : kPh(tl, PH - 1500, PH - 600), land = REDUCED ? 0 : kPh(tl, PH - 600, PH - 80);
        var cl = s.space[ix], ccx = 0, ccy = 0;
        cl.forEach(function (q) { ccx += q[0] / cl.length; ccy += q[1] / cl.length; });
        var orbA = [-0.05, -0.28, -0.1], orbB = [ccx, ccy, -0.33], path = kArc(orbA, orbB, 0.42, 24);
        if (fl > 0 && fl < 1) {
          var part = kPart(path, ease(fl)), head = part[part.length - 1];
          kBeam(it, part, song.col, 0.9, 1.6, 4);
          it.push({ k: 'pt', layer: 5, p: head, r: 5, pal: P3(song.col), hl: 0.6 });
          kChip(it, [head[0], head[1] + 0.14, head[2]], song.mode, mj ? '#a37f2c' : '#2b6cb0', 1, 7.5);
        }
        if (land > 0 && land < 1) kPulse(it, orbB, 0.03 + 0.13 * land, song.col, 1 - land, 'xy');
        var fa = REDUCED ? 0 : Math.min(kPh(tl, PH - 1650, PH - 1400), 1 - kPh(tl, PH - 350, PH - 100));
        kChip(it, [0.86, 0.83, -0.36], 'composer explains about 1/5', '#24517f', 1 - fa, 8);
        kChip(it, [0.86, 0.83, -0.36], 'mode barely changes it', '#7a6a3a', fa, 8);
        return it;
      }
    },

    eu: {
      pitch: 0.42, spanX: 3.5, spanY: 2.2, offY: 0.0, hoverYaw: 0.4, hoverPitch: 0.14,
      init: function (s) { s.p0 = null; },
      build: function (s, api) {
        var it = [], floor = -0.55, t = REDUCED ? 0 : api.t, sp = api.hovering ? 1.8 : 1, i, k;
        kStage(it, -1.74, 1.68, -0.92, 0.92, floor);
        var arr = [0, 0, 0];
        it.push({ k: 'pl', layer: 0, pts: [[-1.65, floor, -0.82], [1.55, floor, -0.82], [1.55, floor, 0.82], [-1.65, floor, 0.82]], closed: true, fill: '#e8f3e6', col: '#c5dcc2', w: 1 });
        var ROADS = [{ z: -0.58, col: '#e9a23b', lab: 'DiD' }, { z: 0, col: '#2a9d8f', lab: 'IV' }, { z: 0.58, col: '#e76f51', lab: 'RDD' }], end = [0.8, 0];
        function road(z0, u) { var a = [-1.3, z0], b = [-0.15, z0], m = 1 - u; return [m * m * a[0] + 2 * m * u * b[0] + u * u * end[0], m * m * a[1] + 2 * m * u * b[1] + u * u * end[1]]; }
        ROADS.forEach(function (R, ri) {
          var left = [], right = [], mid = [];
          for (k = 0; k <= 24; k++) {
            var u = k / 24, p = road(R.z, u), q = road(R.z, Math.min(1, u + 0.01)), dx = q[0] - p[0], dz = q[1] - p[1], L = Math.sqrt(dx * dx + dz * dz) || 1, w = 0.08 * (1 - u * 0.45);
            left.push([p[0] - dz / L * w, floor, p[1] + dx / L * w]); right.unshift([p[0] + dz / L * w, floor, p[1] - dx / L * w]); mid.push([p[0], floor, p[1]]);
          }
          it.push({ k: 'pl', layer: 0, zb: 3 + ri, pts: left.concat(right), closed: true, fill: '#6b7280' });
          it.push({ k: 'pl', layer: 0, zb: 6 + ri, pts: mid, col: rgba(hex(R.col), 0.95), w: 1.6, dash: [5, 4] });
          var sp0 = road(R.z, ri * 0.09);
          it.push({ k: 'cyl', b: [sp0[0] - 0.12, floor, sp0[1] - 0.12], r: 0.012, h: 0.32, n: 6, pal: P3('#8b95a7') });
          it.push({ k: 'poly', layer: 2, pts: [[sp0[0] - 0.3, floor + 0.2, sp0[1] - 0.12], [sp0[0] + 0.06, floor + 0.2, sp0[1] - 0.12], [sp0[0] + 0.1, floor + 0.26, sp0[1] - 0.12], [sp0[0] + 0.06, floor + 0.32, sp0[1] - 0.12], [sp0[0] - 0.3, floor + 0.32, sp0[1] - 0.12]], fill: R.col, stroke: 'rgba(0,0,0,0.25)', sw: 0.8 });
          it.push({ k: 'txt', layer: 5, p: [sp0[0] - 0.11, floor + 0.26, sp0[1] - 0.11], text: R.lab, size: 9.5, weight: 700, col: '#ffffff' });
          for (var c = 0; c < 3; c++) {
            var f = REDUCED ? (c + 1) / 4 : ((t * 0.00026 * sp + c / 3 + ri * 0.17) % 1), pp = road(R.z, f), al = f > 0.88 ? (1 - f) / 0.12 : 1;
            if (f > 0.84) arr[ri] = Math.max(arr[ri], Math.sin((f - 0.84) / 0.16 * Math.PI));
            it.push({ k: 'box', layer: 2, min: [pp[0] - 0.07, floor + 0.015, pp[1] - 0.035], max: [pp[0] + 0.07, floor + 0.065, pp[1] + 0.035], pal: P3(R.col), a: al });
            it.push({ k: 'box', layer: 2, min: [pp[0] - 0.035, floor + 0.065, pp[1] - 0.028], max: [pp[0] + 0.035, floor + 0.1, pp[1] + 0.028], pal: P3('#e6f4fb'), a: al });
          }
          [0.2, 0.45, 0.7].forEach(function (tu, ti) {
            var tp = road(R.z, tu), side = (ti % 2 ? 1 : -1) * 0.17;
            it.push({ k: 'cyl', b: [tp[0], floor, tp[1] + side], r: 0.012, h: 0.1, n: 6, pal: P3('#8d6e4f') });
            it.push({ k: 'pt', p: [tp[0], floor + 0.15, tp[1] + side], r: 5.5, pal: P3(['#52b788', '#76c893', '#40916c'][ti]) });
          });
        });
        var pole = [end[0] + 0.1, floor, end[1] - 0.04];
        it.push({ k: 'pl', layer: 0, zb: 9, pts: ring([pole[0], floor, pole[2]], 0.09, 16, 'xz'), closed: true, fill: 'rgba(60,70,90,0.15)' });
        it.push({ k: 'cyl', b: pole, r: 0.018, h: 1.0, n: 8, pal: P3('#9aa6b5') });
        it.push({ k: 'pt', p: [pole[0], floor + 1.02, pole[2]], r: 3.6, pal: P3('#e0b100') });
        var W = 0.6, H = 0.4, nx = 8, ny = 5, top = floor + 0.96, amp = api.hovering ? 0.09 : 0.06, G = [];
        function wave(u2) { return amp * u2 * Math.sin(u2 * 5.5 - t * 0.004 * sp); }
        for (i = 0; i <= nx; i++) { G.push([]); for (k = 0; k <= ny; k++) G[i].push([pole[0] + i / nx * W, top - k / ny * H, pole[2] + wave(i / nx)]); }
        for (i = 0; i < nx; i++) {
          for (k = 0; k < ny; k++) {
            var A = G[i][k], B = G[i + 1][k], Cc = G[i + 1][k + 1], D = G[i][k + 1];
            var lum = clamp(0.55 - (B[2] - A[2]) / (W / nx) * 1.4, 0.12, 0.9), fc = mix(hex('#173f9e'), hex('#4a78e6'), lum);
            it.push({ k: 'poly', pts: [A, B, Cc, D], fill: rgba(fc, 1), stroke: rgba(fc, 1), sw: 0.6 });
          }
        }
        for (i = 0; i < 12; i++) {
          var an = i / 12 * 6.2832, su = 0.5 + Math.cos(an) * 0.3 * (H / W), sv = 0.5 + Math.sin(an) * 0.3;
          it.push({ k: 'txt', layer: 4, p: [pole[0] + su * W, top - sv * H, pole[2] + wave(su) + 0.01], text: '\u2605', size: 7.5, col: '#ffcc00' });
        }
        var el = startPlay(s, api), px0 = 1.05, px1 = 1.6, py0 = floor + 0.04, py1 = floor + 0.52, pz = 0.5, zy = (py0 + py1) / 2;
        it.push({ k: 'poly', layer: 2, pts: [[px0, py0, pz], [px1, py0, pz], [px1, py1, pz], [px0, py1, pz]], fill: 'rgba(255,255,255,0.95)', stroke: '#c9d8e6', sw: 1 });
        it.push({ k: 'ln', layer: 3, a: [px0 + 0.03, zy, pz + 0.01], b: [px1 - 0.03, zy, pz + 0.01], col: 'rgba(75,92,114,0.7)', w: 1, dash: [3, 2] });
        kBeam(it, [[px0 + 0.03, zy, pz + 0.012], [px1 - 0.03, zy, pz + 0.012]], '#8a9bb0', 0.55, 1, 3);
        [['#e9a23b', -0.05, 0.05], ['#2a9d8f', 0.02, 0.17], ['#e76f51', 0.0, 0.05]].forEach(function (e, ei) {
          var ex = px0 + 0.12 + ei * 0.155, gg = REDUCED ? 1 : clamp((el - 300 - ei * 200) / 600, 0, 1), pul = arr[ei];
          kBeam(it, kArc([0.82, floor + 0.04, 0], [ex, zy + e[1] * gg, pz + 0.03], 0.22, 16), e[0], 0.16 + 0.8 * pul, 1.1, 2);
          it.push({ k: 'ln', layer: 3, a: [ex, zy + (e[1] - e[2]) * gg, pz + 0.02], b: [ex, zy + (e[1] + e[2]) * gg, pz + 0.02], col: e[0], w: 2 });
          it.push({ k: 'pt', layer: 4, p: [ex, zy + e[1] * gg, pz + 0.03], r: 2.6 * (1 + 0.3 * pul), pal: P3(e[0]), hl: 0.5 * pul });
        });
        var cyc = kLoop(s, api, 9000, 2000), ca = 1 - kPh(cyc, 4300, 4700) + kPh(cyc, 8600, 9000);
        kChip(it, [0.62, floor - 0.14, pz], 'average effect \u2248 0', '#24517f', clamp(ca, 0, 1), 8.5);
        kChip(it, [0.62, floor - 0.14, pz], 'varies with distance from the core', '#21867a', clamp(1 - ca, 0, 1), 8.5);
        return it;
      }
    },

    orderbook: {
      pitch: 0.42, spanX: 3.7, spanY: 2.2, offY: 0.02,
      init: function (s) { s.p0 = null; s.l0 = null; },
      build: function (s, api) {
        var it = [], floor = -0.62, t = api.t, tick = REDUCED ? 0.3 : t * 0.00026, shift = tick % 1, base = Math.floor(tick), N = 4, step = 0.44, i, j, r;
        kStage(it, -1.86, 1.86, -0.98, 0.86, floor);
        function X(x) { return -0.98 + x * 0.55; }
        // the limit order book, newest snapshot in front and older ones fading behind it
        var mids = [];
        for (r = 0; r < N; r++) {
          var zc = -0.72 + (r + shift) * step;
          if (zc > 0.62) continue;
          var age = clamp((zc + 0.72) / 1.34, 0, 1), fade = Math.min(1, 0.18 + 0.82 * Math.pow(age, 1.4)) * clamp((0.62 - zc) / 0.12, 0, 1), seed = r - base;
          var n1 = Math.sin(seed * 12.9898) * 43758.5453; n1 -= Math.floor(n1);
          var mid = (n1 - 0.5) * 0.2, bid = [[X(mid - 0.04), floor, zc]], ask = [[X(mid + 0.04), floor, zc]];
          mids.push([X(mid), floor + 0.004, zc]);
          for (i = 0; i <= 12; i++) {
            var d = i / 12, nb = Math.sin(seed * 7.1 + i * 3.7) * 0.5 + 0.5, na = Math.sin(seed * 5.3 + i * 2.9 + 1) * 0.5 + 0.5;
            bid.push([X(mid - 0.04 - d * 1.25), floor + 0.06 + 0.5 * Math.pow(d, 0.8) + 0.06 * nb, zc]);
            ask.push([X(mid + 0.04 + d * 1.25), floor + 0.06 + 0.47 * Math.pow(d, 0.85) + 0.06 * na, zc]);
          }
          bid.push([X(mid - 1.29), floor, zc]); ask.push([X(mid + 1.29), floor, zc]);
          it.push({ k: 'pl', pts: bid, closed: true, fill: 'rgba(34,176,125,' + (0.5 * fade).toFixed(3) + ')', col: 'rgba(21,128,90,' + (0.9 * fade).toFixed(3) + ')', w: 1.1 });
          it.push({ k: 'pl', pts: ask, closed: true, fill: 'rgba(239,90,90,' + (0.5 * fade).toFixed(3) + ')', col: 'rgba(185,40,40,' + (0.9 * fade).toFixed(3) + ')', w: 1.1 });
        }
        mids.sort(function (a, b) { return a[2] - b[2]; });
        if (mids.length > 1) kBeam(it, mids, '#f5b700', 0.9, 1.8, 2);
        // the pipeline: a conveyor through three workers
        var NX = [0.2, 0.75, 1.3], NZ = 0.05, NAMES = ['stream', 'features', 'forecast'], LED = ['#38bdf8', '#34d399', '#facc15'], cy = floor + 0.24;
        kBeam(it, [[-0.25, cy, NZ], [NX[2] + 0.2, cy, NZ]], '#7fb6e6', 0.35, 1, 2);
        NX.forEach(function (nx, ni) {
          it.push({ k: 'pl', layer: 0, zb: 4, pts: ring([nx, floor + 0.003, NZ], 0.2, 18, 'xz'), closed: true, fill: 'rgba(20,30,50,0.16)' });
          it.push({ k: 'box', min: [nx - 0.13, floor, NZ - 0.11], max: [nx + 0.13, floor + 0.46, NZ + 0.11], pal: P3('#34465f') });
          for (j = 0; j < 3; j++) {
            var on = REDUCED ? 1 : 0.35 + 0.65 * Math.max(0, Math.sin(t * 0.012 + ni * 2 + j * 1.3));
            it.push({ k: 'box', layer: 2, min: [nx - 0.1, floor + 0.08 + j * 0.12, NZ + 0.111], max: [nx + 0.1, floor + 0.13 + j * 0.12, NZ + 0.116], pal: P3('#22303f') });
            it.push({ k: 'pt', layer: 3, p: [nx + 0.065, floor + 0.105 + j * 0.12, NZ + 0.12], r: 1.9, pal: P3(LED[ni]), a: on, flat: true });
          }
          it.push({ k: 'txt', layer: 6, p: [nx, floor + 0.004, NZ + 0.3], text: NAMES[ni], size: 8.5, weight: 600, col: '#4b5c72' });
        });
        for (i = 0; i < 8; i++) {
          var f = REDUCED ? i / 8 : ((t * 0.0004 + i / 8) % 1), x = lerp(-0.25, NX[2], f), col = x < NX[0] ? LED[0] : x < NX[1] ? LED[1] : x < NX[2] ? LED[1] : LED[2];
          if (x > NX[2] - 0.02) col = LED[2];
          var inside = NX.some(function (nx) { return Math.abs(x - nx) < 0.12; });
          if (inside) continue;
          it.push({ k: 'box', layer: 4, min: [x - 0.028, cy - 0.028, NZ - 0.028], max: [x + 0.028, cy + 0.028, NZ + 0.028], pal: P3(col), a: Math.min(1, Math.sin(f * Math.PI) * 4) });
        }
        // the forecast, fed from the last worker
        var px0 = 0.12, px1 = 1.48, py0 = floor + 0.8, py1 = floor + 1.3, pz = -0.72;
        var up0 = [NX[2], floor + 0.47, NZ], up1 = [NX[2], py0 - 0.01, pz], fl = REDUCED ? 0.5 : (t * 0.0011) % 1;
        kBeam(it, [up0, up1], '#facc15', 0.45, 1, 2);
        it.push({ k: 'pt', layer: 4, p: lerp3(up0, up1, fl), r: 2.4, pal: P3('#facc15'), a: Math.sin(fl * Math.PI) });
        it.push({ k: 'poly', layer: 1, pts: [[px0, py0, pz], [px1, py0, pz], [px1, py1, pz], [px0, py1, pz]], fill: 'rgba(255,255,255,0.96)', stroke: '#c9d8e6', sw: 1 });
        var hist = [], fut = [], upb = [], dnb = [], now = 0.64, ph = REDUCED ? 0 : t * 0.0009;
        for (i = 0; i <= 30; i++) {
          var u2 = i / 30, x2 = px0 + 0.07 + u2 * (px1 - px0 - 0.14), v = 0.5 + 0.22 * Math.sin(u2 * 7 + ph) * Math.cos(u2 * 3.1 - ph * 0.7) + 0.08 * Math.sin(u2 * 19 + ph * 2.3);
          var y2 = py0 + 0.06 + v * (py1 - py0 - 0.12);
          if (u2 <= now) hist.push([x2, y2, pz + 0.01]);
          if (u2 >= now) { fut.push([x2, y2, pz + 0.012]); var bw = 0.025 + (u2 - now) * 0.2; upb.push([x2, y2 + bw, pz + 0.008]); dnb.unshift([x2, y2 - bw, pz + 0.008]); }
        }
        it.push({ k: 'pl', layer: 2, pts: upb.concat(dnb), closed: true, fill: 'rgba(245,158,11,0.18)' });
        it.push({ k: 'pl', layer: 2, zb: 0.01, pts: hist, col: '#5a7ba6', w: 1.5 });
        kBeam(it, fut, '#f59e0b', 1, 1.8, 3);
        var nx2 = px0 + 0.07 + now * (px1 - px0 - 0.14);
        it.push({ k: 'ln', layer: 3, a: [nx2, py0 + 0.03, pz + 0.014], b: [nx2, py1 - 0.03, pz + 0.014], col: 'rgba(68,84,106,0.5)', w: 1, dash: [3, 3] });
        kChip(it, [X(0), floor + 0.98, -0.5], 'FI-2010 limit order book', '#24517f', 1, 8.5);
        kChip(it, [(px0 + px1) / 2, py1 + 0.13, pz], 'short-term volatility forecast', '#b4690e', 1, 8.5);
        return it;
      }
    },

    volsurface: {
      pitch: 0.48, spanX: 3.4, spanY: 2.1, offY: 0.04,
      init: function (s) { s.p0 = null; s.l0 = null; },
      build: function (s, api) {
        var it = [], nx = 15, nz = 9, i, j, base = -0.45, t = REDUCED ? 0 : api.t * 0.0011, cyc = kLoop(s, api, 12000, 2000);
        var PL = ['#0b3d6b', '#1f6f9f', '#2a9d8f', '#76c893', '#e9c46a', '#f4a261'].map(hex);
        var fA = kPh(cyc, 300, 900) * (1 - kPh(cyc, 3700, 4200)), fB = kPh(cyc, 4300, 4900) * (1 - kPh(cyc, 7700, 8200)), fC = kPh(cyc, 8300, 8900) * (1 - kPh(cyc, 11500, 12000)), amp = 1 - 0.7 * fA;
        kStage(it, -1.5, 1.5, -0.84, 1.0, base - 0.02);
        function Hh(a, b) { var m = (a / (nx - 1) - 0.5) * 2.6, T = b / (nz - 1); return -0.32 + 0.2 * m * m * Math.exp(-T * 1.4) + 0.13 * T + 0.05 * amp * Math.sin(m * 2.2 + t) * Math.cos(T * 3 - t * 0.7); }
        var G = [], lo = 1e9, hi = -1e9;
        for (i = 0; i < nx; i++) { G.push([]); for (j = 0; j < nz; j++) { var y = Hh(i, j); lo = Math.min(lo, y); hi = Math.max(hi, y); G[i].push([(i / (nx - 1) - 0.5) * 2.5, y, (j / (nz - 1) - 0.5) * 1.2]); } }
        for (i = 0; i < nx - 1; i++) for (j = 0; j < nz - 1; j++) {
          var a = G[i][j], b = G[i + 1][j], c = G[i + 1][j + 1], d = G[i][j + 1];
          var ux = b[0] - a[0], uy = b[1] - a[1], vy = d[1] - a[1], vz = d[2] - a[2], nrm = v3norm([uy * vz, -ux * vz, ux * vy]);
          if (nrm[1] < 0) nrm = [-nrm[0], -nrm[1], -nrm[2]];
          var lam = clamp(0.58 + 0.42 * (nrm[0] * LIGHT[0] + nrm[1] * LIGHT[1] + nrm[2] * LIGHT[2]), 0.45, 1), col = cmap(PL, ((a[1] + b[1] + c[1] + d[1]) / 4 - lo) / (hi - lo + 1e-6));
          it.push({ k: 'poly', pts: [a, b, c, d], fill: rgba(mix(col, [12, 8, 40], (1 - lam) * 0.75), 0.97), stroke: 'rgba(255,255,255,' + (0.14 + 0.55 * fB).toFixed(3) + ')', sw: 0.4 + 0.5 * fB });
        }
        // today's smile scans across maturities; the forecasts float above it, one per horizon
        var scan = REDUCED ? 3 : Math.floor(((api.t * 0.0004) % 1) * nz), slice = [];
        for (i = 0; i < nx; i++) slice.push([G[i][scan][0], G[i][scan][1] + 0.012, G[i][scan][2]]);
        kBeam(it, slice, '#ffffff', 0.95, 1.8, 2);
        var HZ = [['1 day', '#e9a23b', 0.3], ['1 week', '#2a9d8f', 0.5], ['1 month', '#4f8fd0', 0.7]], mid = slice[Math.floor(nx / 2)];
        it.push({ k: 'ln', layer: 2, a: [mid[0], mid[1] + 0.02, mid[2]], b: [mid[0], mid[1] + 0.7, mid[2]], col: 'rgba(160,180,205,0.6)', w: 1, dash: [2, 3] });
        HZ.forEach(function (hz, hi2) {
          var fut = [];
          for (i = 0; i < nx; i++) fut.push([slice[i][0], slice[i][1] + hz[2] + 0.03 * Math.sin(i * 0.7 + t * (1 + hi2 * 0.4)) * (1 - 0.6 * fA), slice[i][2]]);
          kBeam(it, fut, hz[1], 1, 1.7, 3);
          it.push({ k: 'pt', layer: 4, p: fut[Math.floor(nx / 2)], r: 2.6, pal: P3(hz[1]) });
          kChip(it, [fut[nx - 1][0] + 0.32, fut[nx - 1][1], fut[nx - 1][2]], hz[0], hz[1], 1, 7.5);
        });
        it.push({ k: 'pt', layer: 4, p: [mid[0], mid[1] + 0.02, mid[2]], r: 3.4, pal: P3('#ffffff') });
        if (fC > 0.01) {
          var tl = [];
          for (i = 0; i <= 20; i++) tl.push([-1.36, base + 0.004, 0.66 - i / 20 * 1.32]);
          kBeam(it, tl, '#8f6bc9', fC, 2, 3);
          if (!REDUCED) it.push({ k: 'pt', layer: 4, p: tl[Math.floor((api.t * 0.01) % 21)], r: 3.2, pal: P3('#b79be6'), a: fC });
        }
        it.push({ k: 'txt', layer: 6, p: [0, base + 0.004, 0.86], text: 'strike', size: 8.5, weight: 600, col: '#4b5c72' });
        it.push({ k: 'txt', layer: 6, p: [-1.36, base + 0.004, 0.86], text: 'maturity', size: 8.5, weight: 600, col: '#4b5c72' });
        kChip(it, [0, 0.98, -0.3], 'mean-reversion', '#21867a', fA, 8.5);
        kChip(it, [0, 0.98, -0.3], 'surface geometry', '#24517f', fB, 8.5);
        kChip(it, [0, 0.98, -0.3], 'temporal context', '#6f4fb0', fC, 8.5);
        return it;
      }
    },

    flights: {
      yaw: -0.32, pitch: 0.5, sway: 0.06, spanX: 3.55, spanY: 2.05, offY: 0.08, hoverYaw: 0.36, hoverPitch: 0.12,
      init: function (s) {
        s.AP = [{ c: [-1.15, -0.28], a: 0.3 }, { c: [-0.25, 0.36], a: -0.25 }, { c: [0.72, -0.36], a: 0.45 }, { c: [1.22, 0.32], a: -0.4 }];
        s.R = [[0, 3, 0, 0], [1, 2, 1, 1700], [2, 0, 0, 3300], [3, 1, 1, 900], [0, 2, 0, 2500]];
        s.p0 = null;
      },
      build: function (s, api) {
        var it = [], g = -0.55, L = 0.5, sp = 1, i, cyc = kLoop(s, api, 11000, 7000);
        kStage(it, -1.68, 1.68, -0.76, 0.74, g);
        it.push({ k: 'pl', layer: 0, pts: [[-1.6, g, -0.68], [1.6, g, -0.68], [1.6, g, 0.66], [-1.6, g, 0.66]], closed: true, fill: '#e2f1e5', col: '#b9d3c0', w: 1 });
        it.push({ k: 'pl', layer: 0, zb: 2, pts: [[-1.55, g, 0.08], [-0.9, g, 0.05], [-0.95, g, 0.62], [-1.55, g, 0.62]], closed: true, fill: '#edf5d8' });
        it.push({ k: 'pl', layer: 0, zb: 2, pts: [[0.15, g, -0.64], [0.55, g, -0.64], [0.5, g, -0.1], [0.12, g, -0.05]], closed: true, fill: '#f4ecd8' });
        var river = [];
        for (i = 0; i <= 24; i++) { var u = i / 24; river.push([-1.58 + u * 3.16, g, 0.52 - u * 0.98 + Math.sin(u * 9) * 0.1]); }
        it.push({ k: 'pl', layer: 0, zb: 3, pts: river, col: '#9fd3f0', w: 3 });
        function rw(ap) { var d = [Math.cos(ap.a), Math.sin(ap.a)], c = ap.c; return { d: d, s: [c[0] - d[0] * L / 2, c[1] - d[1] * L / 2], e: [c[0] + d[0] * L / 2, c[1] + d[1] * L / 2] }; }
        for (i = 0; i < s.AP.length; i++) {
          var ap = s.AP[i], R = rw(ap), pr = [-R.d[1], R.d[0]], w = 0.045;
          it.push({ k: 'pl', layer: 0, zb: 4, pts: [[R.s[0] + pr[0] * w, g, R.s[1] + pr[1] * w], [R.e[0] + pr[0] * w, g, R.e[1] + pr[1] * w], [R.e[0] - pr[0] * w, g, R.e[1] - pr[1] * w], [R.s[0] - pr[0] * w, g, R.s[1] - pr[1] * w]], closed: true, fill: '#5d6675' });
          it.push({ k: 'ln', layer: 0, zb: 5, a: [R.s[0], g, R.s[1]], b: [R.e[0], g, R.e[1]], col: 'rgba(255,255,255,0.85)', w: 1, dash: [3, 3] });
          var tc = [ap.c[0] + pr[0] * 0.17, ap.c[1] + pr[1] * 0.17];
          it.push({ k: 'box', min: [tc[0] - 0.07, g, tc[1] - 0.04], max: [tc[0] + 0.07, g + 0.07, tc[1] + 0.04], pal: P3('#cfd9e6') });
          var tw = [tc[0] - R.d[0] * 0.13, tc[1] - R.d[1] * 0.13];
          it.push({ k: 'cyl', b: [tw[0], g, tw[1]], r: 0.02, h: 0.2, n: 8, pal: P3('#c3ccd8') });
          it.push({ k: 'cyl', b: [tw[0], g + 0.2, tw[1]], r: 0.048, h: 0.045, n: 12, pal: P3('#8fc9ea') });
          it.push({ k: 'pt', layer: 2, p: [tw[0], g + 0.265, tw[1]], r: 1.9, pal: P3('#ef4444'), a: REDUCED ? 1 : 0.35 + 0.65 * Math.max(0, Math.sin(api.t * 0.006 + i * 1.7)), flat: true });
          for (var lk = 0; lk < 6; lk++) {
            var lu = lk / 5, chase = REDUCED ? 0.6 : Math.max(0, 1 - (((api.t * 0.0025 + i * 0.3 - lu) % 1) + 1) % 1 * 3);
            for (var sd = -1; sd <= 1; sd += 2) it.push({ k: 'pt', layer: 1, p: [lerp(R.s[0], R.e[0], lu) + pr[0] * w * 1.25 * sd, g + 0.004, lerp(R.s[1], R.e[1], lu) + pr[1] * w * 1.25 * sd], r: 1.3, pal: P3('#ffd166'), a: 0.35 + 0.65 * chase, flat: true });
          }
          var park = [ap.c[0] + pr[0] * 0.17 + R.d[0] * 0.16, ap.c[1] + pr[1] * 0.17 + R.d[1] * 0.16];
          Array.prototype.push.apply(it, airplane([park[0], g + 0.03, park[1]], [-pr[0], 0, -pr[1]], 0.1, ['#14b8a6', '#ef4444', '#f59e0b', '#3b82f6'][i], 1));
        }
        for (var r = 0; r < s.R.length; r++) {
          var rt = s.R[r], A = rw(s.AP[rt[0]]), B = rw(s.AP[rt[1]]), dl = rt[2], col = dl ? '#e5534b' : '#22a06b';
          var dx = B.s[0] - A.e[0], dz = B.s[1] - A.e[1], H = 0.22 + Math.sqrt(dx * dx + dz * dz) * 0.11;
          var arc = [];
          for (var k = 0; k <= 22; k++) { var v = k / 22; arc.push([A.e[0] + dx * v, g + 0.03 + H * Math.sin(Math.PI * v), A.e[1] + dz * v]); }
          it.push({ k: 'pl', pts: arc, col: rgba(hex(col), 0.4), w: 1.2, dash: dl ? [4, 4] : [1, 4] });
          var hold = dl ? 1900 : 0, P = 6200, total = hold + P;
          var ph = REDUCED ? hold + P * 0.45 : ((api.t * sp + rt[3]) % total);
          var u2 = ph < hold ? 0 : (ph - hold) / P;
          var pos = function (u) {
            if (u <= 0.13) { var q = Math.pow(u / 0.13, 2); return [lerp(A.s[0], A.e[0], q), g + 0.03, lerp(A.s[1], A.e[1], q)]; }
            if (u <= 0.87) { var v2 = (u - 0.13) / 0.74; return [A.e[0] + dx * v2, g + 0.03 + H * Math.sin(Math.PI * v2), A.e[1] + dz * v2]; }
            var q2 = 1 - Math.pow(1 - (u - 0.87) / 0.13, 2); return [lerp(B.s[0], B.s[0] + B.d[0] * L * 0.7, q2), g + 0.03, lerp(B.s[1], B.s[1] + B.d[1] * L * 0.7, q2)];
          };
          var p0 = pos(Math.min(u2, 0.995)), p1 = pos(Math.min(u2 + 0.005, 1));
          var dir = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]];
          if (Math.abs(dir[0]) + Math.abs(dir[2]) < 1e-6) dir = [A.d[0], 0, A.d[1]];
          var fadeA = u2 > 0.96 ? clamp((1 - u2) / 0.04, 0, 1) : 1;
          var alt = p0[1] - (g + 0.03);
          if (alt > 0.01) it.push({ k: 'pl', layer: 0, zb: 8, pts: ring([p0[0], g, p0[2]], 0.07 * (1 - clamp(alt / 0.9, 0, 0.6)), 12, 'xz'), closed: true, fill: 'rgba(40,60,80,' + (0.16 * fadeA) + ')' });
          if (u2 > 0.13 && u2 < 0.9) {
            var trail = [];
            for (var tq = 0; tq <= 10; tq++) trail.push(pos(Math.max(0.13, u2 - 0.24 * (1 - tq / 10))));
            kBeam(it, trail, mix(hex(col), WHITE, 0.35), 0.5 * fadeA, 1.6, 2);
          }
          if (dl && ph < hold && !REDUCED) { var pz2 = (api.t % 1200) / 1200; kPulse(it, [p0[0], g + 0.004, p0[2]], 0.07 + 0.12 * pz2, '#e5534b', 1 - pz2); }
          Array.prototype.push.apply(it, airplane(p0, dir, 0.13, col, fadeA));
          if (dl && ph < hold) it.push({ k: 'sprite', layer: 5, p: [p0[0], p0[1] + 0.2, p0[2]], size: 6.5, t: api.t, draw: drawClock });
        }
        // a radar sweeping around the busiest airport
        var hub = s.AP[1].c, rs = REDUCED ? 0.6 : (api.t * 0.0016) % 6.2832;
        it.push({ k: 'pl', layer: 0, zb: 6, pts: ring([hub[0], g + 0.002, hub[1]], 0.34, 40, 'xz'), closed: true, col: 'rgba(34,160,107,0.35)', w: 1 });
        it.push({ k: 'pl', layer: 0, zb: 6, pts: ring([hub[0], g + 0.002, hub[1]], 0.22, 32, 'xz'), closed: true, col: 'rgba(34,160,107,0.22)', w: 1 });
        for (var wv = 0; wv < 4; wv++) {
          var wa = rs - wv * 0.14, wb = rs - (wv + 1) * 0.14, wedge = [[hub[0], g + 0.003, hub[1]]];
          for (var q = 0; q <= 3; q++) { var aw = wa + (wb - wa) * q / 3; wedge.push([hub[0] + Math.cos(aw) * 0.34, g + 0.003, hub[1] + Math.sin(aw) * 0.34]); }
          it.push({ k: 'pl', layer: 0, zb: 7, pts: wedge, closed: true, fill: 'rgba(34,160,107,' + (0.2 * (1 - wv / 4)).toFixed(3) + ')' });
        }
        kChip(it, [-1.22, 0.36, 0.2], '29M US flights', '#21867a', 1, 8.5);
        kChip(it, [1.2, 0.36, -0.2], '8 models compared', '#24517f', 1, 8.5);
        return it;
      }
    },

    bandit: {
      pitch: 0.44, spanX: 3.4, spanY: 2.1, offY: 0.0, hoverYaw: 0.36, hoverPitch: 0.12,
      init: function (s) {
        s.r = rng(8);
        s.p = [[0.85, 0.3, 0.35], [0.3, 0.85, 0.35], [0.35, 0.3, 0.85]];
        s.q = [[0.5, 0.5, 0.5], [0.5, 0.5, 0.5], [0.5, 0.5, 0.5]]; s.n = [[1, 1, 1], [1, 1, 1], [1, 1, 1]];
        s.won = [0, 0, 0]; s.got = [0, 0, 0]; s.orders = []; s.pops = []; s.last = 0; s.hopT = [-1e9, -1e9, -1e9]; s.curve = []; s.total = 0; s.bell = -1e9;
      },
      build: function (s, api) {
        var it = [], floor = -0.6, t = api.t, i, j;
        var STAFF = [-0.2, 0.45, 1.1], APRON = ['#e8590c', '#2f9e44', '#f59f00'];
        var busy = REDUCED ? 0.5 : 0.5 + 0.47 * Math.sin(t * 0.00055), lvl = busy < 0.34 ? 0 : busy < 0.67 ? 1 : 2;
        kStage(it, -1.68, 1.68, -1.32, 0.62, floor);
        for (i = 0; i < 8; i++) for (j = 0; j < 6; j++) {
          var x0 = -1.6 + i * 0.4, z0 = -1.2 + j * 0.3;
          it.push({ k: 'pl', layer: 0, pts: [[x0, floor, z0], [x0 + 0.4, floor, z0], [x0 + 0.4, floor, z0 + 0.3], [x0, floor, z0 + 0.3]], closed: true, fill: (i + j) % 2 ? '#efe2cf' : '#f8f1e6' });
        }
        it.push({ k: 'box', min: [-1.55, floor, -0.35], max: [-1.0, floor + 0.32, 0.35], pal: P3('#c8935f') });
        it.push({ k: 'box', min: [-1.58, floor + 0.32, -0.38], max: [-0.97, floor + 0.36, 0.38], pal: P3('#f4f1ea') });
        var bj = t - s.bell, bh = bj >= 0 && bj < 300 ? 0.04 * Math.sin(bj / 300 * Math.PI) : 0;
        it.push({ k: 'pt', p: [-1.42, floor + 0.41 + bh, 0.22], r: 5, pal: P3('#f2c94c') });
        it.push({ k: 'ln', a: [-1.55, floor + 0.62, -0.36], b: [-1.0, floor + 0.62, -0.36], col: '#8b95a7', w: 1.4 });
        for (i = 0; i < 4; i++) {
          var tx = -1.5 + i * 0.13;
          it.push({ k: 'poly', pts: [[tx, floor + 0.62, -0.36], [tx + 0.1, floor + 0.62, -0.36], [tx + 0.1, floor + 0.48, -0.36], [tx, floor + 0.48, -0.36]], fill: '#ffffff', stroke: 'rgba(0,0,0,0.15)', sw: 0.6 });
          it.push({ k: 'ln', a: [tx + 0.015, floor + 0.585, -0.358], b: [tx + 0.085, floor + 0.585, -0.358], col: APRON[i % 3], w: 2 });
        }
        // two tables of diners sitting behind the team, girls and boys with different hair
        var TB = [[0.125, -0.95], [0.775, -0.95]];
        TB.forEach(function (tb) {
          it.push({ k: 'cyl', b: [tb[0], floor, tb[1]], r: 0.02, h: 0.2, n: 6, pal: P3('#8d6e4f') });
          it.push({ k: 'cyl', b: [tb[0], floor + 0.2, tb[1]], r: 0.2, h: 0.03, n: 18, pal: P3('#fdfaf3') });
          it.push({ k: 'cyl', b: [tb[0] - 0.07, floor + 0.23, tb[1] + 0.03], r: 0.065, h: 0.008, n: 14, pal: P3('#ffffff') });
          it.push({ k: 'cyl', b: [tb[0] + 0.07, floor + 0.23, tb[1] - 0.02], r: 0.024, h: 0.045, n: 10, pal: P3('#e07a5f') });
        });
        [{ t: 0, dx: -0.1, skin: '#f1cfae', hair: '#2a2320', look: 'long', fringe: 1, shirt: '#5b8fd6' },
         { t: 0, dx: 0.1, skin: '#8d5a3b', hair: '#17181d', look: 'short', fringe: 2, shirt: '#2a9d8f' },
         { t: 1, dx: -0.1, skin: '#d9a57c', hair: '#3b2a20', look: 'curly', shirt: '#e9a23b' },
         { t: 1, dx: 0.1, skin: '#eac1a0', hair: '#6b4a2b', look: 'bun', fringe: 3, shirt: '#52b788' }].forEach(function (d, di) {
          var tx = TB[d.t][0] + d.dx, dz = TB[d.t][1] - 0.22, bob = REDUCED ? 0 : Math.max(0, Math.sin(t * 0.004 + di * 1.7)) * 0.014;
          it.push({ k: 'cyl', b: [tx, floor, dz], r: 0.055, h: 0.27, n: 10, pal: P3(d.shirt) });
          kHead(it, [tx, floor + 0.34 + bob, dz], 5.6, d);
        });
        if (!REDUCED && t - s.last > 900) {
          s.last = t; s.bell = t;
          var cx = lvl, qs = s.q[cx], best = qs.indexOf(Math.max.apply(null, qs));
          var a = s.r() < 0.15 ? Math.floor(s.r() * 3) : best, rew = s.r() < s.p[cx][a] ? 1 : 0;
          s.n[cx][a]++; s.q[cx][a] += (rew - s.q[cx][a]) / s.n[cx][a];
          s.orders.push({ ctx: cx, to: a, t: t, rew: rew, done: false });
          s.total += rew; s.curve.push(s.total / (s.curve.length + 1)); if (s.curve.length > 24) s.curve.shift();
        }
        s.orders = s.orders.filter(function (o) { return t - o.t < 1000; });
        s.orders.forEach(function (o) {
          var f = clamp((t - o.t) / 700, 0, 1), e = ease(f);
          var p = lerp3([-1.27, floor + 0.38, 0], [STAFF[o.to] - 0.16, floor + 0.34, 0.12], e);
          p[1] += 0.35 * 4 * e * (1 - e);
          if (f >= 1 && !o.done) { o.done = true; s.got[o.to]++; s.hopT[o.to] = t; if (o.rew) { s.won[o.to]++; s.pops.push({ x: STAFF[o.to], t: t }); } }
          var al = f < 1 ? 1 : clamp(1 - (t - o.t - 700) / 300, 0, 1);
          if (f < 1) {
            var trail = [];
            for (var tk = 0; tk <= 12; tk++) { var ee = ease(f * tk / 12), tp = lerp3([-1.27, floor + 0.38, 0], [STAFF[o.to] - 0.16, floor + 0.34, 0.12], ee); tp[1] += 0.35 * 4 * ee * (1 - ee); trail.push(tp); }
            kBeam(it, trail, APRON[o.to], 0.75, 1.4, 3);
          }
          it.push({ k: 'cyl', b: p, r: 0.075, h: 0.015, n: 14, pal: P3('#ffffff'), a: al });
          it.push({ k: 'pt', p: [p[0], p[1] + 0.045, p[2]], r: 4.2, pal: P3(APRON[o.ctx]), a: al });
        });
        for (i = 0; i < 3; i++) {
          var hp = t - s.hopT[i], jump = hp >= 0 && hp < 420 ? 0.12 * Math.sin(hp / 420 * Math.PI) : 0, x = STAFF[i], by = floor + jump;
          it.push({ k: 'pl', layer: 0, zb: 5, pts: ring([x, floor, 0], 0.15, 16, 'xz'), closed: true, fill: 'rgba(60,40,20,0.12)' });
          it.push({ k: 'cyl', b: [x, by, 0], r: 0.13, h: 0.3, n: 16, pal: P3(APRON[i]) });
          it.push({ k: 'pt', p: [x, by + 0.42, 0], r: 10, pal: P3('#f6d2b8'), style: 'face' });
          it.push({ k: 'cyl', b: [x, by + 0.52, 0], r: 0.07, h: 0.08, n: 12, pal: P3('#ffffff') });
          it.push({ k: 'pt', p: [x, by + 0.64, 0], r: 7, pal: P3('#ffffff') });
          var rate = s.got[i] ? s.won[i] / s.got[i] : 0, filled = Math.round(rate * 5);
          for (j = 0; j < 5; j++) it.push({ k: 'txt', layer: 5, p: [x - 0.2 + j * 0.1, floor - 0.1, 0.28], text: '\u2605', size: 10, col: j < filled ? '#f5b301' : '#d5dbe3' });
        }
        s.pops = s.pops.filter(function (q) { return t - q.t < 900; });
        s.pops.forEach(function (q) { var f = (t - q.t) / 900; it.push({ k: 'txt', layer: 6, p: [q.x + 0.14, floor + 0.8 + f * 0.22, 0], text: '\u2605', size: 16, weight: 700, col: '#f5b301', alpha: 1 - f }); });
        // what the bandit currently expects from each person in this context
        var bestI = s.q[lvl].indexOf(Math.max.apply(null, s.q[lvl]));
        for (i = 0; i < 3; i++) it.push({ k: 'sprite', layer: 7, p: [STAFF[i], floor + 1.0, 0], size: 1, w: 34, h: 7, v: s.q[lvl][i], c: APRON[i], best: i === bestI, draw: kDrawMeter });
        var LV = [['floor quiet', '#21867a'], ['floor steady', '#24517f'], ['floor in a rush', '#b5452c']];
        kChip(it, [-1.27, floor + 0.84, -0.36], LV[lvl][0], LV[lvl][1], 1, 8.5);
        kChip(it, [0.45, floor + 1.3, 0], 'learns who takes the next task', '#24517f', 1, 8.5);
        return it;
      }
    },

    clusters: {
      pitch: 0.6, spanX: 3.45, spanY: 2.1, offY: 0.03,
      init: function (s) {
        var r = rng(13), HAIR = ['#17181d', '#2a2320', '#3b2a20', '#6b4a2b', '#a8743b', '#d9a441'];
        var SKIN = ['#f6d7c3', '#eac1a0', '#d9a57c', '#b97d56', '#8d5a3b', '#5e3a26'], SCARF = ['#7a4fb0', '#2a9d8f', '#c2611f'];
        // mentors: men and women, each with their own hair
        var ML = [{ look: 'short', fringe: 2 }, { look: 'long', fringe: 3 }, { look: 'scarf' }, { look: 'curly' }, { look: 'bun', fringe: 1 }, { look: 'short', fringe: 0 }];
        var SL = ['short', 'long', 'bun', 'curly', 'long', 'short'];
        s.C = ['#4f86d1', '#e9a23b', '#2a9d8f', '#e76f51', '#52b788', '#4fb3d9'];
        s.m = []; s.e = [];
        for (var g = 0; g < 6; g++) {
          var a = g * Math.PI / 3, ra = 0.35 + r() * 0.8, ta = r() * 6.2832;
          s.m.push({ g: g, a: a, look: ML[g].look, fringe: ML[g].fringe, hair: HAIR[(g * 2 + 1) % 6], skin: SKIN[(g * 5 + 2) % 6], scarf: SCARF[g % 3],
            ph: r() * 6.28, home: [Math.cos(a) * 1.03, 0, Math.sin(a) * 1.03], from: [Math.cos(ta) * ra, 0, Math.sin(ta) * ra] });
          for (var q = 0; q < 3; q++) {
            var aq = a + (q - 1) * 0.3, rr = q === 1 ? 0.47 : 0.61, n = g * 3 + q, look = n === 7 || n === 14 ? 'scarf' : SL[(n * 5) % 6];
            ra = 0.2 + r() * 0.95; ta = r() * 6.2832;
            s.e.push({ g: g, a: a, look: look, fringe: n % 4, hair: HAIR[(n * 7 + 2) % 6], skin: SKIN[(g * 3 + q * 2 + Math.floor(r() * 2)) % 6], scarf: SCARF[n % 3],
              ph: r() * 6.28, home: [Math.cos(aq) * rr, 0, Math.sin(aq) * rr], from: [Math.cos(ta) * ra, 0, Math.sin(ta) * ra] });
          }
        }
        s.p0 = null;
      },
      tap: function (s, e) { s.p0 = e.t; },
      build: function (s, api) {
        var LOOP = 12500, el = REDUCED ? 8200 : startPlay(s, api) % LOOP, t = api.t, it = [], floor = -0.5, i, g;
        var GREY = hex('#a9b4c2'), TAU = 6.2832, S0 = 900, SW = 1700, th0 = -Math.PI / 2;
        var out = !REDUCED && el > 10600 ? ease((el - 10600) / 1100) : 0;
        function actT(a) { return S0 + (((a - th0) % TAU + TAU) % TAU) / TAU * SW; }
        function arcPts(B, A, u) { return [lerp(B[0], A[0], u), floor + 0.18 + 0.24 * Math.sin(Math.PI * u), lerp(B[2], A[2], u)]; }
        // the stage
        it.push({ k: 'cyl', layer: 0, zb: -9, b: [0, floor - 0.08, 0], r: 1.36, h: 0.08, n: 56, pal: palFrom(hex('#e6edf6')) });
        it.push({ k: 'pl', layer: 0, zb: -8, pts: ring([0, floor + 0.001, 0], 1.3, 64, 'xz'), closed: true, col: 'rgba(43,58,79,0.10)', w: 1 });
        for (g = 0; g < 6; g++) {
          var a = g * Math.PI / 3, col = hex(s.C[g]), kg = REDUCED ? 1 : ease((el - actT(a)) / 450) * (1 - out);
          [[0.82, 1.24, 0.55], [0.3, 0.8, 0.38]].forEach(function (zone, zi) {
            var pad = [];
            for (i = 0; i <= 12; i++) { var aa = a - 0.5 + i / 12; pad.push([Math.cos(aa) * zone[1], floor + 0.004, Math.sin(aa) * zone[1]]); }
            for (i = 12; i >= 0; i--) { var ab = a - 0.5 + i / 12; pad.push([Math.cos(ab) * zone[0], floor + 0.004, Math.sin(ab) * zone[0]]); }
            var c2 = mix(mix(GREY, WHITE, 0.55), mix(col, WHITE, zone[2]), kg);
            it.push({ k: 'pl', layer: 0, zb: 2 + zi, pts: pad, closed: true, fill: rgba(c2, 0.55 + 0.35 * kg), col: 'rgba(255,255,255,0.95)', w: 1.4 });
          });
          if (kg > 0.05) it.push({ k: 'txt', layer: 6, p: [Math.cos(a) * 1.48, floor + 0.02, Math.sin(a) * 1.48], text: 'ABCDEF'.charAt(g), size: 10, weight: 700, col: s.C[g], alpha: kg });
        }
        if (!REDUCED && el > S0 - 120 && el < S0 + SW + 320) {
          var sk = clamp((el - S0) / SW, 0, 1), th = th0 + sk * TAU, fade = el > S0 + SW ? 1 - (el - S0 - SW) / 320 : Math.min(1, (el - S0 + 120) / 220);
          for (var w = 0; w < 5; w++) {
            var wa = th - w * 0.12, wb = th - (w + 1) * 0.12, wedge = [[0, floor + 0.006, 0]];
            for (i = 0; i <= 4; i++) { var aw = wa + (wb - wa) * i / 4; wedge.push([Math.cos(aw) * 1.3, floor + 0.006, Math.sin(aw) * 1.3]); }
            it.push({ k: 'pl', layer: 0, zb: 6, pts: wedge, closed: true, fill: 'rgba(79,134,209,' + (0.2 * (1 - w / 5) * fade).toFixed(3) + ')' });
          }
          it.push({ k: 'ln', layer: 2, a: [0, floor + 0.008, 0], b: [Math.cos(th) * 1.3, floor + 0.008, Math.sin(th) * 1.3], col: 'rgba(79,134,209,' + (0.8 * fade).toFixed(3) + ')', w: 1.6 });
        }
        var pul = REDUCED ? 0.5 : 0.5 + 0.5 * Math.sin(t * 0.004);
        it.push({ k: 'cyl', layer: 0, zb: 7, b: [0, floor, 0], r: 0.25, h: 0.05, n: 32, pal: palFrom(hex('#ffffff')) });
        it.push({ k: 'pl', layer: 0, zb: 8, pts: ring([0, floor + 0.052, 0], 0.25 + 0.02 * pul, 32, 'xz'), closed: true, col: 'rgba(79,134,209,0.55)', w: 1.3 });
        // mentors stand on the outer ring, students find their segment and are matched to its mentor
        function person(pp, c, light, hv, P, id, label, student) {
          var body = light ? palFrom(mix(c, WHITE, 0.45)) : palFrom(c), hr = student ? 3.7 : 4.3, hy = floor + (student ? 0.15 : 0.17) + hv;
          it.push({ k: 'pl', layer: 0, zb: 9, pts: ring([pp[0], floor + 0.006, pp[2]], student ? 0.045 : 0.055, 12, 'xz'), closed: true, fill: 'rgba(20,30,50,0.16)' });
          it.push({ k: 'cyl', b: [pp[0], floor + hv, pp[2]], r: student ? 0.035 : 0.042, h: student ? 0.1 : 0.115, n: 12, pal: body });
          kHead(it, [pp[0], hy, pp[2]], hr, P, { id: id, label: label });
          if (student) it.push({ k: 'sprite', zb: 0.02, p: [pp[0], hy, pp[2]], size: hr, c: rgba(c, 1), draw: kDrawCap });
        }
        var matched = 0, perMentor = [0, 0, 0, 0, 0, 0], A6 = [];
        for (g = 0; g < 6; g++) {
          var M = s.m[g], kM = REDUCED ? 1 : ease((el - actT(M.a) - 120) / 750) * (1 - out), jM = REDUCED ? 0 : (1 - kM) * 0.035;
          A6.push(lerp3([M.from[0] + Math.sin(t * 0.0021 + M.ph) * jM, 0, M.from[2] + Math.cos(t * 0.0017 + M.ph) * jM], M.home, kM));
        }
        for (i = 0; i < s.e.length; i++) {
          var E = s.e[i], cg = hex(s.C[E.g]), kk = REDUCED ? 1 : ease((el - actT(E.a) - 160 - (i % 3) * 60) / 750) * (1 - out), jit = REDUCED ? 0 : (1 - kk) * 0.035;
          var B = lerp3([E.from[0] + Math.sin(t * 0.0019 + E.ph) * jit, 0, E.from[2] + Math.cos(t * 0.0023 + E.ph) * jit], E.home, kk), A = A6[E.g];
          var m0 = 3000 + i * 115, f = REDUCED ? 1 : clamp((el - m0) / 520, 0, 1), since = el - m0 - 520, fadeA = 1 - out;
          if (f > 0 && fadeA > 0.01) {
            var pts = [];
            for (var k2 = 0; k2 <= 14; k2++) pts.push(arcPts(B, A, k2 / 14 * f));
            kBeam(it, pts, cg, 0.85 * fadeA, 1.3, 3);
            if (f < 1) it.push({ k: 'pt', layer: 4, p: pts[pts.length - 1], r: 2.8, pal: palFrom(mix(cg, WHITE, 0.6)) });
            else {
              matched++; perMentor[E.g]++;
              if (!REDUCED && since < 1000) {
                var hk = since / 1000;
                it.push({ k: 'sprite', layer: 7, p: [B[0], floor + 0.27 + 0.2 * hk, B[2]], size: 4.6 * (0.7 + 0.3 * backOut(Math.min(1, hk * 3))), c: '#e4577e', al: 1 - hk, draw: kDrawHeart });
              }
              if (!REDUCED) {
                var pu = ((el - m0 + i * 170) % 2300) / 2300;
                if (pu < 0.8) it.push({ k: 'pt', layer: 4, p: arcPts(B, A, pu / 0.8), r: 1.8, pal: palFrom(mix(cg, WHITE, 0.75)), a: 0.9 * fadeA });
              }
            }
          }
          var L = 'ABCDEF'.charAt(E.g);
          person(B, mix(GREY, cg, kk), true, 0, E, 'e' + i, 'Student, segment ' + L, true);
        }
        for (g = 0; g < 6; g++) {
          var Mg = s.m[g], cM = mix(GREY, hex(s.C[g]), REDUCED ? 1 : ease((el - actT(Mg.a) - 120) / 750) * (1 - out));
          person(A6[g], cM, false, 0, Mg, 'm' + g, 'Mentor, segment ' + 'ABCDEF'.charAt(g), false);
          if (perMentor[g] === 3) kBadge(it, [A6[g][0], floor + 0.34, A6[g][2]], s.C[g], 'tick', 1 - out, 5);
        }
        it.push({ k: 'txt', layer: 6, p: [0, floor + 0.06, 0.03], text: 'k = 6', size: 10, weight: 700, col: '#22324a' });
        // captions: who is where, how many are matched, and what the matching rests on
        var c1 = el < 3000 ? 1 : 0, c3 = kPh(el, 5600, 6000) * (1 - out);
        kChip(it, [0, floor - 0.13, 1.52], 'mentors outside, students inside', '#24517f', REDUCED ? 0 : c1, 8.5);
        kChip(it, [0, floor - 0.13, 1.52], 'each student matched to a mentor', '#24517f', REDUCED ? 0 : (el >= 3000 ? 1 - c3 : 0) * (1 - out), 8.5);
        kChip(it, [0, floor - 0.13, 1.52], 'matched on shared interests and goals', '#21867a', REDUCED ? 1 : c3, 8.5);
        kChip(it, [-0.75, 0.32, -1.05], 'JPMorgan Chase \u00d7 Article1', '#ffffff', 1, 9, '#1f2d3d', '#9fb3c8');
        kRing(it, [1.52, 0.08, -0.92], REDUCED ? 1 : el / LOOP, '12h', '#e76f51', 10);
        return it;
      }
    },

    bitcoin: {
      yaw: -0.2, pitch: 0.2, sway: 0.12, spanX: 3.5, spanY: 1.9, offY: 0.0, hoverYaw: 0.4, hoverPitch: 0.12,
      init: function (s) {
        var r = rng(21), v = 0;
        s.c = [];
        for (var i = 0; i < 16; i++) { var o = v, cl = v + (r() - 0.42) * 0.2; s.c.push([o, cl, Math.max(o, cl) + r() * 0.06, Math.min(o, cl) - r() * 0.06]); v = cl; }
        s.p0 = null;
      },
      build: function (s, api) {
        var it = [], el = startPlay(s, api), base = -0.32, sc = 0.85, n = s.c.length, dx = 0.12, x0 = -1.45, i, k;
        kStage(it, -1.62, 1.86, -0.36, 0.36, base - 0.58);
        function X(j) { return x0 + j * dx; }
        for (i = 0; i < n; i++) {
          var c = s.c[i], x = X(i), col = c[1] >= c[0] ? '#16a34a' : '#dc2626', g = REDUCED ? 1 : clamp((el - i * 35) / 400, 0, 1);
          var y0 = base + Math.min(c[0], c[1]) * sc, y1 = base + Math.max(c[0], c[1]) * sc;
          y1 = y0 + Math.max(0.012, (y1 - y0) * g);
          it.push({ k: 'ln', a: [x + 0.04, base + c[3] * sc, 0], b: [x + 0.04, base + c[2] * sc, 0], col: col, w: 1 });
          it.push({ k: 'box', min: [x, y0, -0.035], max: [x + 0.08, y1, 0.035], pal: P3(col) });
        }
        var rev = REDUCED ? 1 : clamp((el - 500) / 700, 0, 1), m = Math.max(4, Math.round(4 + (n - 4) * rev)), sma = [], up = [], dn = [];
        for (i = 3; i < m; i++) {
          var w = s.c.slice(i - 3, i + 1).map(function (q) { return q[1]; });
          var mu = w.reduce(function (a, b) { return a + b; }, 0) / w.length;
          var sd = Math.sqrt(w.reduce(function (a, b) { return a + (b - mu) * (b - mu); }, 0) / w.length) + 0.025;
          var xx = X(i) + 0.04;
          sma.push([xx, base + mu * sc, -0.06]); up.push([xx, base + (mu + 2 * sd) * sc, -0.06]); dn.unshift([xx, base + (mu - 2 * sd) * sc, -0.06]);
        }
        if (sma.length > 1) {
          it.push({ k: 'pl', layer: 0, pts: up.concat(dn), closed: true, fill: 'rgba(15,139,141,0.12)' });
          it.push({ k: 'pl', layer: 0, zb: 2, pts: up, col: 'rgba(15,139,141,0.5)', w: 1, dash: [3, 3] });
          it.push({ k: 'pl', layer: 0, zb: 2, pts: dn.slice().reverse(), col: 'rgba(15,139,141,0.5)', w: 1, dash: [3, 3] });
          it.push({ k: 'pl', layer: 2, pts: sma, col: '#0f8b8d', w: 1.6 });
        }
        var last = base + s.c[n - 1][1] * sc, xs = X(n - 1) + 0.04, cyc = kLoop(s, api, 9000, 6000), reach = REDUCED ? 1 : ease(kPh(cyc, 900, 2600)) * (1 - kPh(cyc, 8300, 8900)), ar = [], ls = [];
        for (k = 0; k <= 12; k++) {
          var u = k / 12 * reach, x2 = xs + u * 0.75;
          ar.push([x2, last + 0.06 * Math.sin(u * 3) * (1 - u) - 0.06 * u, 0]);
          ls.push([x2, last + 0.2 * u + 0.05 * Math.sin(u * 9) * u, 0]);
        }
        if (reach > 0.02) {
          kBeam(it, ar, '#3b82f6', 1, 1.8, 2);
          kBeam(it, ls, '#f97316', 1, 1.8, 2);
          it.push({ k: 'pt', layer: 4, p: ar[ar.length - 1], r: 3, pal: P3('#3b82f6') });
          it.push({ k: 'pt', layer: 4, p: ls[ls.length - 1], r: 3, pal: P3('#f97316') });
          if (reach > 0.9) {
            it.push({ k: 'txt', layer: 5, p: [ar[12][0] + 0.2, ar[12][1] - 0.03, 0], text: 'ARIMA', size: 9.5, weight: 600, col: '#3b82f6', alpha: (reach - 0.9) * 10 });
            it.push({ k: 'txt', layer: 5, p: [ls[12][0] + 0.17, ls[12][1] + 0.04, 0], text: 'LSTM', size: 9.5, weight: 600, col: '#f97316', alpha: (reach - 0.9) * 10 });
          }
        }
        var sx = X(11) + 0.1;
        it.push({ k: 'poly', layer: 3, pts: [[sx, base - 0.46, -0.22], [sx, base - 0.46, 0.22], [sx, base + 0.62, 0.22], [sx, base + 0.62, -0.22]], fill: 'rgba(120,170,230,0.14)', stroke: 'rgba(79,163,224,0.55)', sw: 1 });
        kChip(it, [sx - 0.26, base + 0.74, 0.02], 'train', '#6b7a90', 1, 8);
        kChip(it, [sx + 0.24, base + 0.74, 0.02], 'test', '#24517f', 1, 8);
        kChip(it, [0.36, base + 1.0, 0], 'out-of-sample, RMSE and MAE', '#b4690e', kPh(cyc, 2600, 3000) * (1 - kPh(cyc, 8100, 8500)), 8);
        var mb = REDUCED ? 1 : clamp((el - 300) / 600, 0, 1);
        for (i = 1; i < n; i++) {
          var mom = (s.c[i][1] - s.c[Math.max(0, i - 3)][1]) * 1.4 * mb, mx = X(i) + 0.012;
          it.push({ k: 'box', min: [mx, base - 0.5 + Math.min(0, mom), -0.02], max: [mx + 0.056, base - 0.5 + Math.max(0, mom) + 0.004, 0.02], pal: P3(mom >= 0 ? '#5cc98a' : '#ef7b7b') });
        }
        it.push({ k: 'ln', layer: 0, a: [X(0), base - 0.5, 0], b: [X(n - 1) + 0.1, base - 0.5, 0], col: 'rgba(120,135,150,0.5)' });
        it.push({ k: 'txt', layer: 6, p: [X(0) + 0.14, base - 0.36, 0], text: 'MACD', size: 8, weight: 700, col: '#4b5c72' });
        [['GOOG', '#3d93c9', -1.55], ['BTC', '#f7931a', -0.98]].forEach(function (tk, ti) {
          it.push({ k: 'poly', layer: 5, pts: [[tk[2], 0.72, 0.02], [tk[2] + 0.4, 0.72, 0.02], [tk[2] + 0.4, 0.84, 0.02], [tk[2], 0.84, 0.02]], fill: '#ffffff', stroke: tk[1], sw: 1.2 });
          it.push({ k: 'txt', layer: 6, p: [tk[2] + 0.2, 0.78, 0.03], text: tk[0], size: 8, weight: 700, col: tk[1] });
        });
        it.push({ k: 'txt', layer: 6, p: [-1.065, 0.78, 0.03], text: '\u2192', size: 10, weight: 700, col: '#4b5c72' });
        var spin = REDUCED ? 0.35 : api.t * 0.0018 * (api.hovering ? 3 : 1), C = [1.62, 0.8, -0.3], R = 0.2;
        var ux = Math.cos(spin), uz = Math.sin(spin), nx = -uz, nz = ux, th = 0.028, front = [], back = [], inner = [];
        for (var j = 0; j < 28; j++) {
          var an = j / 28 * 6.2832, px = Math.cos(an) * R, py = Math.sin(an) * R;
          front.push([C[0] + px * ux + nx * th, C[1] + py, C[2] + px * uz + nz * th]);
          back.push([C[0] + px * ux - nx * th, C[1] + py, C[2] + px * uz - nz * th]);
          inner.push([C[0] + px * 0.78 * ux + nx * (th + 0.004), C[1] + py * 0.78, C[2] + px * 0.78 * uz + nz * (th + 0.004)]);
        }
        for (j = 0; j < 28; j++) { var j2 = (j + 1) % 28; it.push({ k: 'poly', pts: [front[j], front[j2], back[j2], back[j]], fill: '#c97a0a' }); }
        it.push({ k: 'poly', pts: back, fill: '#d98a12', stroke: 'rgba(150,80,0,0.6)', sw: 0.8 });
        it.push({ k: 'poly', pts: front, fill: '#f7931a', stroke: 'rgba(150,80,0,0.6)', sw: 0.8 });
        it.push({ k: 'poly', pts: inner, fill: '#ffb547', zb: 0.01 });
        var facing = api.v.N([nx, 0, nz])[2];
        if (Math.abs(facing) > 0.25) it.push({ k: 'txt', layer: 4, p: [C[0] + nx * th * Math.sign(facing), C[1], C[2] + nz * th * Math.sign(facing)], text: '\u20BF', size: 19, weight: 700, col: '#ffffff', sx: Math.abs(facing) });
        return it;
      }
    },

    health: {
      pitch: 0.12, spanX: 3.5, spanY: 2.1, offY: 0.0, hoverYaw: 0.4, hoverPitch: 0.1,
      init: function (s) {
        var r = rng(41);
        s.pts = [];
        for (var i = 0; i < 30; i++) { var age = r(), smoker = r() < 0.3; s.pts.push({ a: age, y: smoker ? 0.52 + age * 0.34 + (r() - 0.5) * 0.1 : 0.06 + age * 0.3 + (r() - 0.5) * 0.07, sm: smoker }); }
        s.p0 = null;
      },
      build: function (s, api) {
        var it = [], el = startPlay(s, api), per = api.hovering ? 620 : 950, ph = REDUCED ? 0.5 : (api.t % per) / per, i;
        kStage(it, -1.8, 1.65, -0.4, 0.3, -0.62);
        var beat = REDUCED ? 0 : Math.max(Math.exp(-Math.pow((ph - 0.1) / 0.05, 2)), 0.6 * Math.exp(-Math.pow((ph - 0.28) / 0.05, 2)));
        var sc = 0.02 * (1 + 0.12 * beat), hc = [-1.22, 0.22, 0];
        function heart(z) {
          var pts = [];
          for (var k = 0; k < 40; k++) { var t = k / 40 * 6.2832, x = 16 * Math.pow(Math.sin(t), 3), y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t); pts.push([hc[0] + x * sc, hc[1] + y * sc, z]); }
          return pts;
        }
        it.push({ k: 'poly', pts: heart(-0.06), fill: '#9d1c27' });
        it.push({ k: 'poly', pts: heart(0.06), fill: '#e63946', stroke: 'rgba(120,20,30,0.5)', sw: 0.8 });
        var off = REDUCED ? 0 : (api.t / per) % 1, ecg = [];
        for (i = 0; i <= 50; i++) { var u = i / 50, q = (u * 1.2 + 1 - off) % 1; ecg.push([-1.72 + u * 1.0, -0.4 + ecgY(q) * 0.55, 0]); }
        it.push({ k: 'pl', pts: ecg, col: '#16a34a', w: 1.8 });
        var X0 = -0.3, X1 = 1.55, Y0 = -0.5, Y1 = 0.55, Z = -0.1;
        function at(a, y) { return [X0 + 0.08 + a * (X1 - X0 - 0.16), Y0 + 0.06 + y * (Y1 - Y0 - 0.12), Z + 0.02]; }
        it.push({ k: 'poly', layer: 0, pts: [[X0, Y0, Z], [X1, Y0, Z], [X1, Y1, Z], [X0, Y1, Z]], fill: 'rgba(255,255,255,0.95)', stroke: 'rgba(190,205,222,0.9)', sw: 1 });
        for (i = 1; i < 4; i++) it.push({ k: 'ln', layer: 0, zb: 1, a: [X0, Y0 + i * 0.2625, Z + 0.005], b: [X1, Y0 + i * 0.2625, Z + 0.005], col: 'rgba(190,205,222,0.5)' });
        it.push({ k: 'ln', layer: 0, zb: 2, a: [X0 + 0.04, Y0 + 0.04, Z + 0.01], b: [X1 - 0.02, Y0 + 0.04, Z + 0.01], col: 'rgba(90,110,135,0.7)', w: 1.2 });
        it.push({ k: 'ln', layer: 0, zb: 2, a: [X0 + 0.04, Y0 + 0.04, Z + 0.01], b: [X0 + 0.04, Y1 - 0.02, Z + 0.01], col: 'rgba(90,110,135,0.7)', w: 1.2 });
        var rev = REDUCED ? 1 : clamp(el / 900, 0, 1);
        s.pts.forEach(function (p, pi) { if (pi / s.pts.length <= rev) it.push({ k: 'pt', layer: 2, p: at(p.a, p.y), r: 2.7, pal: P3(p.sm ? '#f08c62' : '#2a9d8f') }); });
        // three models take turns fitting the same points, then the jump smoking adds is drawn in
        var cyc = kLoop(s, api, 12000, 9500), m1 = kPh(cyc, 900, 1700) * (1 - kPh(cyc, 3600, 4000)), m2 = kPh(cyc, 4000, 4800) * (1 - kPh(cyc, 6800, 7200)), m3 = REDUCED ? 1 : kPh(cyc, 7200, 8000) * (1 - kPh(cyc, 11400, 11900));
        function fitLine(y0, sl, k, col, a, w) { var pts = []; for (var q = 0; q <= 16; q++) { var u = q / 16 * k; pts.push(at(u, y0 + sl * u)); } kBeam(it, pts, col, a, w || 1.8, 3); }
        if (m1 > 0.01) { fitLine(0.52, 0.34, m1, '#e76f51', m1); fitLine(0.06, 0.3, m1, '#2a9d8f', m1); }
        if (m2 > 0.01) { fitLine(0.56, 0.27, m2, '#e76f51', m2); fitLine(0.08, 0.26, m2, '#2a9d8f', m2); }
        if (m3 > 0.01) {
          [[0.52, '#e76f51', [0, 0.04, 0.1, 0.14, 0.22, 0.27, 0.33]], [0.06, '#2a9d8f', [0, 0.03, 0.08, 0.12, 0.18, 0.23, 0.29]]].forEach(function (gp) {
            var pts = [], steps = gp[2];
            for (var q = 0; q < steps.length; q++) { var u0 = q / steps.length, u1 = (q + 1) / steps.length; if (u0 > m3) break; pts.push(at(u0, gp[0] + steps[q])); pts.push(at(Math.min(u1, m3), gp[0] + steps[q])); }
            kBeam(it, pts, gp[1], m3, 1.8, 3);
          });
          var ja = kPh(cyc, 8200, 8900) * (1 - kPh(cyc, 11400, 11900)), jb = at(0.72, 0.06 + 0.22), jt = at(0.72, 0.06 + 0.22 + (0.46 + 0.02) * ease(kPh(cyc, 8200, 8900)));
          if (ja > 0.01) {
            kBeam(it, [jb, jt], '#b5452c', ja, 2.2, 4);
            it.push({ k: 'pt', layer: 5, p: jt, r: 3.4, pal: P3('#e4572e'), a: ja });
            kChip(it, [jt[0] + 0.3, jt[1] - 0.12, jt[2]], 'smoking', '#b5452c', ja, 8);
          }
        }
        kChip(it, [(X0 + X1) / 2, Y1 + 0.12, Z], 'linear', '#24517f', m1, 8.5);
        kChip(it, [(X0 + X1) / 2, Y1 + 0.12, Z], 'ridge', '#21867a', m2, 8.5);
        kChip(it, [(X0 + X1) / 2, Y1 + 0.12, Z], 'gradient boosting', '#b4690e', m3, 8.5);
        it.push({ k: 'pt', layer: 4, p: [X0 + 0.16, Y1 - 0.11, Z + 0.03], r: 3, pal: P3('#f08c62') });
        it.push({ k: 'txt', layer: 5, p: [X0 + 0.22, Y1 - 0.11, Z + 0.03], text: 'smokers', size: 8.5, weight: 600, col: '#44546a', align: 'left' });
        it.push({ k: 'pt', layer: 4, p: [X0 + 0.16, Y1 - 0.23, Z + 0.03], r: 3, pal: P3('#2a9d8f') });
        it.push({ k: 'txt', layer: 5, p: [X0 + 0.22, Y1 - 0.23, Z + 0.03], text: 'non-smokers', size: 8.5, weight: 600, col: '#44546a', align: 'left' });
        it.push({ k: 'txt', layer: 6, p: [(X0 + X1) / 2, Y0 - 0.11, Z], text: 'age', size: 9.5, col: '#4b5c72' });
        it.push({ k: 'txt', layer: 6, p: [X0 - 0.1, (Y0 + Y1) / 2, Z], text: 'charges', size: 9.5, col: '#4b5c72', rot: -Math.PI / 2 });
        return it;
      }
    },

    skincare: {
      pitch: 0.34, spanX: 3.8, spanY: 2.0, offY: 0.0,
      init: function (s) {
        s.r = rng(4); s.p0 = null; s.cyc = -1; s.cur = null; s.count = [0, 0]; s.ac = [0, 0, 0, 0]; s.arch = -1; s.archT = -1e9;
        s.PW = ['hydrating', 'glow', 'gentle', 'smooth', 'calm']; s.NW = ['breakout', 'sticky', 'dry', 'itchy', 'greasy'];
        s.ARCH = [['tribe', '#2a9d8f'], ['snow leopard', '#3d93c9'], ['churner', '#e07a3f'], ['vampire', '#a12a3a']];
      },
      tap: function (s, e) { s.p0 = e.t; s.cyc = -1; },
      build: function (s, api) {
        var it = [], floor = -0.6, t = api.t, el = startPlay(s, api), i, j, per = 1900, u = api.v.u || 80;
        kStage(it, -1.94, 1.98, -0.52, 0.5, floor);
        // a small display of products
        it.push({ k: 'box', min: [-1.84, floor, -0.24], max: [-0.88, floor + 0.05, 0.24], pal: P3('#e9dcc7') });
        it.push({ k: 'cyl', b: [-1.65, floor + 0.05, 0], r: 0.11, h: 0.44, n: 18, pal: P3('#a8dcc8') });
        it.push({ k: 'cyl', b: [-1.65, floor + 0.49, 0], r: 0.035, h: 0.07, n: 10, pal: P3('#e6eef0') });
        it.push({ k: 'box', min: [-1.68, floor + 0.56, -0.025], max: [-1.57, floor + 0.6, 0.025], pal: P3('#e6eef0') });
        it.push({ k: 'cyl', b: [-1.35, floor + 0.05, 0.02], r: 0.085, h: 0.32, n: 16, pal: P3('#bfe0f2') });
        it.push({ k: 'cyl', b: [-1.35, floor + 0.37, 0.02], r: 0.03, h: 0.08, n: 10, pal: P3('#3d93c9') });
        it.push({ k: 'pt', p: [-1.35, floor + 0.49, 0.02], r: 4.4, pal: P3('#3d93c9') });
        it.push({ k: 'cyl', b: [-1.07, floor + 0.05, 0], r: 0.15, h: 0.15, n: 20, pal: P3('#f6e7c8') });
        it.push({ k: 'cyl', b: [-1.07, floor + 0.2, 0], r: 0.155, h: 0.05, n: 20, pal: P3('#d9b26a') });
        var PROD = [[-1.65, floor + 0.72], [-1.35, floor + 0.62], [-1.07, floor + 0.38]];
        // the model, a glass case with a small network inside
        var MX0 = -0.7, MX1 = -0.06, MH = 0.64, MC = (MX0 + MX1) / 2;
        it.push({ k: 'pl', layer: 0, zb: 4, pts: [[MX0 - 0.03, floor + 0.003, -0.23], [MX1 + 0.03, floor + 0.003, -0.23], [MX1 + 0.03, floor + 0.003, 0.23], [MX0 - 0.03, floor + 0.003, 0.23]], closed: true, fill: 'rgba(40,50,70,0.12)' });
        it.push({ k: 'box', layer: 1, min: [MX0, floor, -0.2], max: [MX1, floor + MH, 0.2], pal: P3('#d4efe8'), a: 0.32 });
        var cyc = REDUCED ? 3 : Math.floor(el / per), f = REDUCED ? 0.68 : (el % per) / per;
        if (cyc !== s.cyc) {
          s.cyc = cyc;
          var pos = s.r() < 0.64, words = pos ? s.PW : s.NW;
          s.cur = { pos: pos, word: words[Math.floor(s.r() * words.length)], pi: Math.floor(s.r() * 3), arch: pos ? (s.r() < 0.7 ? 0 : 1) : (s.r() < 0.6 ? 2 : 3), counted: false, assigned: false };
        }
        var c = s.cur, fp = REDUCED ? 1 : kPh(f, 0.4, 0.6);
        var LX = [MX0 + 0.12, MC, MX1 - 0.12], NY = [0.13, 0.26, 0.39, 0.52];
        for (i = 0; i < 2; i++) {
          var lit = REDUCED ? 0.4 : (i === 0 ? clamp(Math.min(fp * 3, (0.6 - fp) * 4), 0, 1) : clamp(Math.min((fp - 0.4) * 3, (1 - fp) * 4), 0, 1));
          for (j = 0; j < 4; j++) for (var k = 0; k < 4; k++) {
            it.push({ k: 'ln', layer: 2, a: [LX[i], floor + NY[j], 0], b: [LX[i + 1], floor + NY[k], 0], col: 'rgba(42,157,143,' + (0.14 + 0.6 * lit * ((j + k) % 3 === 0 ? 1 : 0.55)).toFixed(3) + ')', w: 1 });
          }
        }
        for (i = 0; i < 3; i++) for (j = 0; j < 4; j++) {
          var on = REDUCED ? 0.4 : clamp(1 - Math.abs(fp * 2.6 - i * 1.1 - 0.15) * 1.6, 0, 1);
          it.push({ k: 'pt', layer: 3, p: [LX[i], floor + NY[j], 0], r: 2.7 + 1.3 * on, pal: P3(on > 0.3 ? '#2a9d8f' : '#9fd3c8'), hl: on });
        }
        if (!REDUCED && fp > 0 && fp < 1) {
          var scx = lerp(MX0 + 0.03, MX1 - 0.03, fp);
          kBeam(it, [[scx, floor + 0.04, 0.21], [scx, floor + MH - 0.04, 0.21]], '#2a9d8f', 0.85, 1.4, 4);
        }
        kChip(it, [MC, floor + MH + 0.17, 0], 'LSTM and BERT', '#21867a', 1, 8.5);
        // positive and negative stacks
        var BIN = [[0.2, '#2f9e5f', '+', '#a8e0bf', '#5cc98a'], [0.5, '#c0392b', '\u2212', '#f1b6b6', '#e87d7d']];
        BIN.forEach(function (bn, bi) {
          it.push({ k: 'box', min: [bn[0] - 0.11, floor, -0.11], max: [bn[0] + 0.11, floor + 0.06, 0.11], pal: P3(bn[3]) });
          var n = Math.min(8, s.count[bi]);
          for (var q = 0; q < n; q++) it.push({ k: 'box', layer: 2, min: [bn[0] - 0.085, floor + 0.065 + q * 0.034, -0.085], max: [bn[0] + 0.085, floor + 0.09 + q * 0.034, 0.085], pal: P3(bn[4]) });
          it.push({ k: 'txt', layer: 6, p: [bn[0], floor + 0.42, 0], text: bn[2] + ' ' + s.count[bi], size: 10, weight: 700, col: bn[1] });
        });
        // the review travels from a product through the model to its verdict
        var P0 = [PROD[c.pi][0], PROD[c.pi][1], 0.05], E = [MX0 - 0.02, floor + 0.36, 0.05], X = [MX1 + 0.02, floor + 0.36, 0.05];
        var ti = c.pos ? 0 : 1, T = [BIN[ti][0], floor + 0.52, 0.02], bp = null, st = 0, bal = 0;
        if (f < 0.18) { bp = [P0[0], P0[1] + 0.06 * f / 0.18, P0[2]]; bal = backOut(f / 0.18); }
        else if (f < 0.4) { var path1 = kArc([P0[0], P0[1] + 0.06, P0[2]], E, 0.2, 16), part1 = kPart(path1, ease((f - 0.18) / 0.22)); kBeam(it, part1, '#9aa9bc', 0.35, 1, 4); bp = part1[part1.length - 1]; bal = 1; }
        else if (f >= 0.6 && f < 0.78) { var path2 = kArc(X, T, 0.22, 16), part2 = kPart(path2, ease((f - 0.6) / 0.18)); kBeam(it, part2, c.pos ? '#22a06b' : '#d64545', 0.55, 1.2, 4); bp = part2[part2.length - 1]; st = c.pos ? 1 : 2; bal = 1 - kPh(f, 0.74, 0.78); }
        if (bp) it.push({ k: 'sprite', layer: 7, p: bp, size: 1, text: c.word, st: st, al: bal, fs: 8, draw: kDrawBubble });
        if (!REDUCED && f >= 0.74 && !c.counted) { c.counted = true; s.count[ti]++; }
        // then the customer is sorted onto an archetype card
        var BX0 = 0.78, BX1 = 1.92, BZ = -0.3, CP = [[1.07, floor + 0.76], [1.63, floor + 0.76], [1.07, floor + 0.3], [1.63, floor + 0.3]];
        it.push({ k: 'box', min: [BX0 - 0.02, floor, BZ - 0.07], max: [BX1 + 0.02, floor + 0.05, BZ + 0.07], pal: P3('#dfe6ee') });
        it.push({ k: 'poly', layer: 1, pts: [[BX0, floor + 0.05, BZ], [BX1, floor + 0.05, BZ], [BX1, floor + 1.02, BZ], [BX0, floor + 1.02, BZ]], fill: 'rgba(255,255,255,0.9)', stroke: '#c9d8e6', sw: 1 });
        if (!REDUCED && f >= 0.78 && f < 0.98) {
          var dest = [CP[c.arch][0], CP[c.arch][1], BZ + 0.06], path3 = kArc([T[0], floor + 0.4, 0], dest, 0.3, 18), part3 = kPart(path3, ease((f - 0.78) / 0.2));
          kBeam(it, part3, s.ARCH[c.arch][1], 0.85, 1.6, 5);
          it.push({ k: 'pt', layer: 6, p: part3[part3.length - 1], r: 4.4, pal: P3(s.ARCH[c.arch][1]), hl: 0.7 });
        }
        if (!REDUCED && f >= 0.97 && !c.assigned) { c.assigned = true; s.ac[c.arch]++; s.arch = c.arch; s.archT = t; }
        var cw = clamp(0.5 * u, 34, 58), ch = clamp(0.4 * u, 28, 46), cfs = clamp(0.082 * u, 6.5, 8.8);
        s.ARCH.forEach(function (a, ai) {
          var g = s.arch === ai ? Math.exp(-(t - s.archT) / 900) : 0;
          it.push({ k: 'sprite', layer: 7, p: [CP[ai][0], CP[ai][1], BZ + 0.02], size: 1, w: cw, h: ch, fs: cfs, name: a[0], c: a[1], n: s.ac[ai], g: g, ic: ai, draw: kDrawCard });
        });
        kChip(it, [(BX0 + BX1) / 2, floor + 1.16, BZ], 'customer archetypes', '#24517f', 1, 8.5);
        kChip(it, [-1.36, floor + 1.16, 0], '285k Sephora reviews', '#24517f', 1, 8.5);
        return it;
      }
    }
  };
  for (var key in PROJECT_SCENES) if (PROJECT_SCENES.hasOwnProperty(key)) SCENES[key] = PROJECT_SCENES[key];

  /* scale and centring per chart, measured across every hover angle and animation so nothing is cut off */
  var FIT = {
    lean: [1.197, 0.057, 0.016],
    dca: [1.104, -0.026, 0.01],
    press: [1.2, 0.015, -0.271],
    scatter: [0.834, 0.006, -0.055],
    hist: [1.178, 0.014, -0.056],
    network: [0.887, 0.011, 0.012],
    box: [0.893, -0.001, 0.007],
    tree: [0.778, 0.002, -0.035],
    timeline: [1.002, -0.001, 0.003],
    experience: [1.083, 0.003, -0.014],
    volunteer: [1.049, -0.006, -0.071],
    teaching: [1.132, 0.001, -0.038],
    publication: [1.132, 0.002, -0.053],
    skills: [1.013, -0.009, -0.092],
    surface: [0.704, 0.0, -0.045],
    hoop: [0.823, 0.024, 0.028],
    pitch: [1.008, -0.0, -0.127],
    weather: [0.999, 0.006, 0.005],
    equalizer: [0.924, -0.045, -0.013],
    piano: [1.007, 0.018, 0.004],
    eu: [1.096, -0.015, -0.147],
    orderbook: [1.065, 0.003, -0.161],
    volsurface: [0.863, 0.005, -0.024],
    flights: [1.01, 0.0, -0.085],
    bandit: [1.133, -0.01, -0.123],
    clusters: [0.732, -0.0, -0.156],
    bitcoin: [0.924, -0.017, -0.006],
    health: [1.2, 0.016, -0.024],
    skincare: [1.2, -0.014, -0.232]
  };
  for (var fk in FIT) {
    if (FIT.hasOwnProperty(fk) && SCENES[fk]) { SCENES[fk].fit = FIT[fk][0]; SCENES[fk].offX = FIT[fk][1]; SCENES[fk].offY = FIT[fk][2]; }
  }

  /* measured extents of the rebuilt toys, so each one fills its canvas at any width */
  var EXT = {
    hoop: [-2.088, 2.021, -1.134, 0.97],
    piano: [-1.749, 1.776, -0.984, 0.89],
    eu: [-1.972, 1.923, -0.526, 1.066],
    pitch: [-2.342, 2.342, -0.791, 1.314],
    weather: [-1.905, 1.797, -1.035, 0.842],
    equalizer: [-1.965, 2.015, -0.945, 0.977],
    orderbook: [-2.072, 2.072, -1.087, 1.092],
    volsurface: [-1.773, 2.128, -1.15, 1.076],
    flights: [-1.844, 1.839, -0.516, 0.972],
    bandit: [-1.809, 1.791, -0.776, 0.928],
    bitcoin: [-1.684, 1.932, -1.033, 1.064],
    health: [-1.888, 1.732, -0.781, 0.762],
    skincare: [-2.127, 2.094, -0.719, 0.847],
    clusters: [-1.644, 1.483, -0.875, 1.754],
    skills: [-1.298, 1.365, -0.631, 0.733],
    lean: [-2.43, 2.032, -0.797, 0.844],
    dca: [-1.959, 2.11, -0.891, 0.85],
    press: [-1.96, 1.847, -0.156, 0.98],
    experience: [-1.25, 1.199, -0.822, 1.043],
    mule: [-1.73, 2.0, -0.75, 0.95],
    playerlab: [-2.019, 2.019, -1.305, 0.774]
  };
  for (var ek in EXT) if (EXT.hasOwnProperty(ek) && SCENES[ek]) SCENES[ek].ext = EXT[ek];

  /* ------------------------------------------------------------------ particle disk in the About header */
  var VX_BANDS = [
    { c: hex('#1e4e79'), a: 0.62, w: 1.3 },
    { c: hex('#3f6fb0'), a: 0.52, w: 1.2 },
    { c: hex('#6a7fd0'), a: 0.46, w: 1.1 },
    { c: hex('#9b8ae0'), a: 0.4, w: 1.05 },
    { c: hex('#d99ac0'), a: 0.34, w: 1 },
    { c: hex('#f0b98a'), a: 0.32, w: 0.95 },
    { c: hex('#7cbfe6'), a: 0.3, w: 0.95 }
  ];

  function HeaderDisk(header) {
    this.h = header;
    this.c = header.querySelector('.vx-layer');
    this.ctx = this.c.getContext('2d');
    var small = win.innerWidth < 700, n = small ? 560 : 1040, r = rng(31), i;
    this.unit = small ? 17 : 23;
    this.groups = VX_BANDS.map(function () { return []; });
    for (i = 0; i < n; i++) {
      var u = Math.pow(r(), 1.45), rad = 1.7 + u * 4.6;
      this.groups[Math.min(5, Math.floor(u * 6))].push({ rad: rad, th: r() * 6.2832, y: gauss(r) * (0.05 + 0.12 * u), w: Math.pow(rad / 1.7, -1.5), len: 0.07 + r() * 0.09 });
    }
    for (i = 0; i < (small ? 160 : 300); i++) {
      var ro = 6.4 + Math.pow(r(), 0.8) * 1.8;
      this.groups[6].push({ rad: ro, th: r() * 6.2832, y: gauss(r) * 0.2, w: Math.pow(ro / 1.7, -1.5), len: 0.06 + r() * 0.08 });
    }
    this.pos = null;
    this.tx = 0; this.ty = 0; this.ax = 0; this.ay = 0;
    this.dYaw = 0; this.dPitch = 0; this.vYaw = 0; this.grab = null;
    this.ripple = -1e9; this.near = false; this.nearK = 0;
    this.W = 0; this.H = 0; this.t0 = null; this.last = null; this.visible = true;
    // a quick gathering entrance, a little more dramatic on the first visit of a session
    this.big = root.classList.contains('is-intro');
    this.spread = this.big ? 1.6 : 0.6; this.swirl = this.big ? 2.4 : 0.7; this.dur = this.big ? 1100 : 900;
    this.bind();
  }

  HeaderDisk.prototype.computeRest = function () {
    var hr = this.c.getBoundingClientRect(), x = hr.width * 0.6, y = hr.height * 0.45;
    var spot = this.h.querySelector('.orb-spot');
    if (spot && spot.offsetWidth) {
      var sr = spot.getBoundingClientRect();
      this.pos = [sr.left + sr.width / 2 - hr.left, sr.top + sr.height / 2 - hr.top];
      return;
    }
    var name = this.h.querySelector('.hl-text'), tag = this.h.querySelector('.site-tagline'), photo = this.h.querySelector('.profile-photo');
    if (name) {
      var nr = name.getBoundingClientRect(), right = nr.right;
      if (tag && tag.firstChild) {
        var rg = doc.createRange(); rg.selectNodeContents(tag);
        var tr = rg.getBoundingClientRect(); if (tr.width) right = Math.max(right, tr.right);
      }
      y = nr.top + nr.height / 2 - hr.top;
      if (photo) {
        var pr = photo.getBoundingClientRect();
        if (pr.left > right + this.unit * 9) { x = (right + pr.left) / 2 - hr.left; y = pr.top + pr.height * 0.42 - hr.top; }
        else if (pr.bottom <= nr.top + 4) { x = (pr.right + hr.right) / 2 - hr.left; y = pr.top + pr.height / 2 - hr.top; }
        else x = hr.width * 0.7;
      }
    }
    this.pos = [x, y];
  };

  HeaderDisk.prototype.frame = function (t) {
    var W = this.c.clientWidth, H = this.c.clientHeight;
    if (!W || !H) return;
    if (W !== this.W || H !== this.H || !this.pos) {
      this.W = W; this.H = H;
      this.c.width = Math.round(W * DPR); this.c.height = Math.round(H * DPR);
      this.computeRest();
    }
    if (this.t0 == null) this.t0 = t;
    var dt = this.last == null ? 16.7 : Math.min(50, t - this.last);
    this.last = t;
    if (REDUCED && this.drawn && !this.grab && t - this.ripple > 1200) return;
    this.drawn = true;

    this.ax += (this.tx - this.ax) * 0.06;
    this.ay += (this.ty - this.ay) * 0.06;
    if (!this.grab) { this.dYaw += this.vYaw; this.vYaw *= 0.95; this.dPitch *= 0.96; }
    this.nearK += ((this.near || this.grab ? 1 : 0) - this.nearK) * 0.08;

    var R = this.unit, cx = this.pos[0], cy = this.pos[1];
    var yaw = this.ax + this.dYaw, pitch = clamp(0.24 + this.ay + this.dPitch, 0.08, 1.0);
    var cyw = Math.cos(yaw), syw = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), D = 20;
    var intro = REDUCED ? 1 : ease((t - this.t0) / this.dur);
    var boost = 1 + this.nearK * 1.3 + clamp(Math.abs(this.vYaw) * 25, 0, 2.2);
    var spd = REDUCED ? 0 : 0.0008 * boost * dt;
    var since = t - this.ripple, ripR = 1.6 + since * 0.006, ripOn = since >= 0 && since < 1100;
    var ctx = this.ctx;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);

    var halo = ctx.createRadialGradient(cx, cy, R * 0.6, cx, cy, R * 5.6);
    halo.addColorStop(0, 'rgba(184,224,230,' + (0.42 * intro) + ')');
    halo.addColorStop(1, 'rgba(184,224,230,0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(cx, cy, R * 5.6, 0, 6.2832); ctx.fill();

    if (!this.stars) {
      var rs = rng(77), SC = ['255,214,120', '190,170,255', '150,210,235', '255,255,255'];
      this.stars = [];
      for (var si = 0; si < 18; si++) { var sa = rs() * 6.2832, srr = R * (6.4 + rs() * 2.6); this.stars.push({ dx: Math.max(-R * 6.8, Math.cos(sa) * srr * 1.05), dy: Math.sin(sa) * srr * 0.5, ph: rs() * 6.28, s: 1.3 + rs() * 1.7, c: SC[si % 4] }); }
    }
    for (var sj = 0; sj < this.stars.length; sj++) {
      var st = this.stars[sj], tw = REDUCED ? 0.6 : 0.5 + 0.5 * Math.sin(t * 0.0032 + st.ph), ss = st.s * (0.55 + 0.75 * tw), qx = cx + st.dx, qy = cy + st.dy;
      ctx.fillStyle = 'rgba(' + st.c + ',' + ((0.3 + 0.6 * tw) * intro) + ')';
      ctx.beginPath(); ctx.moveTo(qx, qy - ss * 2.2);
      ctx.quadraticCurveTo(qx, qy, qx + ss * 2.2, qy); ctx.quadraticCurveTo(qx, qy, qx, qy + ss * 2.2);
      ctx.quadraticCurveTo(qx, qy, qx - ss * 2.2, qy); ctx.quadraticCurveTo(qx, qy, qx, qy - ss * 2.2);
      ctx.fill();
    }
    if (!REDUCED) {
      var cyc = (t % 7000) / 900;
      if (cyc < 1) {
        var ax0 = cx + R * 9, ay0 = cy - R * 4.2, bx0 = cx - R * 7, by0 = cy + R * 1.4, hx2 = lerp(ax0, bx0, cyc), hy2 = lerp(ay0, by0, cyc);
        var dxs = ax0 - bx0, dys = ay0 - by0, dl = Math.sqrt(dxs * dxs + dys * dys), tl = Math.min(1, cyc * 4) * R * 4.5;
        var tx2 = hx2 + dxs / dl * tl, ty2 = hy2 + dys / dl * tl, sgr = ctx.createLinearGradient(hx2, hy2, tx2, ty2);
        sgr.addColorStop(0, 'rgba(255,236,190,' + (0.95 * (1 - cyc)) + ')'); sgr.addColorStop(1, 'rgba(255,236,190,0)');
        ctx.strokeStyle = sgr; ctx.lineWidth = 2; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(hx2, hy2); ctx.lineTo(tx2, ty2); ctx.stroke();
        ctx.fillStyle = 'rgba(255,250,232,' + (1 - cyc) + ')'; ctx.beginPath(); ctx.arc(hx2, hy2, 1.9, 0, 6.2832); ctx.fill();
      }
    }

    var fronts = [], lit = new Path2D(), litFront = new Path2D(), stretch = Math.pow(boost, 0.6);
    for (var b = 0; b < this.groups.length; b++) {
      var G = this.groups[b], back = new Path2D(), front = new Path2D();
      for (var i = 0; i < G.length; i++) {
        var p = G[i];
        p.th += p.w * spd;
        var sw = (1 - intro) * this.swirl, rad = p.rad * (1 + (1 - intro) * this.spread), th2 = p.th + sw - p.len * (0.6 + 1.6 * p.w) * stretch;
        var x = rad * Math.cos(p.th + sw), z = rad * Math.sin(p.th + sw);
        var x1 = x * cyw + z * syw, z1 = -x * syw + z * cyw;
        var y2 = p.y * cp - z1 * sp, zh = p.y * sp + z1 * cp, kk = D / (D - zh);
        var hx = cx + x1 * kk * R, hy = cy - y2 * kk * R;
        x = rad * Math.cos(th2); z = rad * Math.sin(th2);
        x1 = x * cyw + z * syw; z1 = -x * syw + z * cyw;
        y2 = p.y * cp - z1 * sp; var zt = p.y * sp + z1 * cp; kk = D / (D - zt);
        var path = (ripOn && Math.abs(p.rad - ripR) < 0.3) ? (zh > 0 ? litFront : lit) : (zh > 0 ? front : back);
        path.moveTo(hx, hy);
        path.lineTo(cx + x1 * kk * R, cy - y2 * kk * R);
      }
      ctx.strokeStyle = rgba(VX_BANDS[b].c, VX_BANDS[b].a * intro);
      ctx.lineWidth = VX_BANDS[b].w; ctx.lineCap = 'round';
      ctx.stroke(back);
      ctx.stroke(front);
      fronts.push(front);
    }
    ctx.strokeStyle = 'rgba(255,196,110,0.95)'; ctx.lineWidth = 1.8; ctx.stroke(lit); ctx.stroke(litFront);

    var pul = REDUCED ? 0.5 : 0.5 + 0.5 * Math.sin(t * 0.0026);
    var flash = ripOn ? 1 - since / 1100 : 0, Rp = R * 1.7;
    var glowR = R * (2.9 + 0.5 * pul + 0.9 * this.nearK + 1.6 * flash);
    var gl = ctx.createRadialGradient(cx, cy, Rp * 0.8, cx, cy, glowR);
    gl.addColorStop(0, 'rgba(208,194,255,' + ((0.5 + 0.2 * this.nearK) * intro) + ')');
    gl.addColorStop(0.45, 'rgba(255,214,170,' + ((0.28 + 0.14 * this.nearK) * intro) + ')');
    gl.addColorStop(1, 'rgba(255,214,170,0)');
    ctx.fillStyle = gl;
    ctx.beginPath(); ctx.arc(cx, cy, glowR, 0, 6.2832); ctx.fill();

    var self = this, tilt = this.ax * 0.6 + clamp(this.dYaw * 0.05, -0.4, 0.4);
    var rx = Rp * 2.1, ry = Rp * clamp(0.62 + 0.3 * (this.dPitch + this.ay), 0.35, 0.95), bw = Rp * 0.5;
    var RING = ['255,224,150', '214,200,255', '190,236,222', '255,200,176'];
    function ringHalf(front) {
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(tilt); ctx.lineCap = 'butt';
      for (var rk = 0; rk < 4; rk++) {
        var f2 = rk / 3, rxx = rx - bw * 0.5 + bw * f2, ryy = ry - bw * 0.12 + bw * 0.24 * f2;
        ctx.beginPath(); ctx.ellipse(0, 0, rxx, ryy, 0, front ? 0 : Math.PI, front ? Math.PI : 6.2832);
        ctx.strokeStyle = 'rgba(' + RING[rk] + ',' + ((0.6 + 0.3 * self.nearK + 0.3 * flash) * intro) + ')';
        ctx.lineWidth = bw / 4 * 0.86; ctx.stroke();
      }
      ctx.restore();
    }

    var mAng = this.moonA = (this.moonA || 0) + (REDUCED ? 0 : 0.0009 * dt * (1 + this.nearK * 1.5 + clamp(Math.abs(this.vYaw) * 25, 0, 2)));
    var mx = cx + Math.cos(mAng) * R * 3.7, my = cy + Math.sin(mAng) * R * 1.05 - R * 0.25, mFront = Math.sin(mAng) > 0, mr = R * 0.34;
    function moon() {
      var mg = ctx.createRadialGradient(mx - mr * 0.35, my - mr * 0.4, mr * 0.1, mx, my, mr);
      mg.addColorStop(0, '#f6fdfb'); mg.addColorStop(0.55, '#a9dccd'); mg.addColorStop(1, '#5aa3ae');
      ctx.globalAlpha = intro;
      ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(mx, my, mr, 0, 6.2832); ctx.fill();
      ctx.globalAlpha = 1;
    }
    if (!mFront) moon();
    ringHalf(false);

    ctx.save();
    ctx.globalAlpha = intro;
    ctx.beginPath(); ctx.arc(cx, cy, Rp, 0, 6.2832); ctx.clip();
    var base = ctx.createLinearGradient(cx, cy - Rp, cx, cy + Rp);
    base.addColorStop(0, '#ece6ff'); base.addColorStop(1, '#cdeaf7');
    ctx.fillStyle = base; ctx.fillRect(cx - Rp, cy - Rp, Rp * 2, Rp * 2);
    var spinP = this.bandP = (this.bandP || 0) + (REDUCED ? 0 : 0.0016 * dt * boost);
    var BANDS = [[-0.9, 0.18, '#ffe3a3'], [-0.62, 0.16, '#cfe6fb'], [-0.38, 0.22, '#ffd1bf'], [-0.1, 0.18, '#d8cffa'], [0.12, 0.24, '#ffe3a3'], [0.4, 0.16, '#bfeedd'], [0.6, 0.24, '#ffd1bf']];
    for (var k = 0; k < BANDS.length; k++) {
      var bd = BANDS[k], y0 = cy + bd[0] * Rp, hh = bd[1] * Rp, amp = Rp * 0.045, fq = 3.4 / Rp;
      ctx.beginPath();
      for (var xs = -Rp; xs <= Rp + 0.5; xs += 2) ctx.lineTo(cx + xs, y0 + Math.sin(xs * fq + spinP + k * 1.7) * amp);
      for (xs = Rp; xs >= -Rp - 0.5; xs -= 2) ctx.lineTo(cx + xs, y0 + hh + Math.sin(xs * fq * 1.3 + spinP * 1.2 + k) * amp);
      ctx.closePath(); ctx.fillStyle = bd[2]; ctx.fill();
    }
    for (k = 0; k < 4; k++) {
      var cxk = cx + ((((spinP * 0.35 + k * 0.29) % 1) + 1) % 1 * 2.6 - 1.3) * Rp, cyk = cy + (-0.55 + k * 0.36) * Rp;
      ctx.fillStyle = 'rgba(255,255,255,0.38)';
      ctx.beginPath(); ctx.ellipse(cxk, cyk, Rp * 0.34, Rp * 0.07, 0, 0, 6.2832); ctx.fill();
    }
    var spot = spinP * 0.55, sxp = cx + Math.sin(spot) * Rp * 0.55, syp = cy + Rp * 0.28, vis = Math.cos(spot);
    if (vis > -0.2) {
      ctx.globalAlpha = intro * clamp(vis + 0.2, 0, 1);
      ctx.fillStyle = '#f7a98b'; ctx.beginPath(); ctx.ellipse(sxp, syp, Rp * 0.22 * Math.max(0.3, vis), Rp * 0.11, 0, 0, 6.2832); ctx.fill();
      ctx.fillStyle = '#ffd9c7'; ctx.beginPath(); ctx.ellipse(sxp, syp, Rp * 0.1 * Math.max(0.3, vis), Rp * 0.05, 0, 0, 6.2832); ctx.fill();
      ctx.globalAlpha = intro;
    }
    var sh = ctx.createRadialGradient(cx - Rp * 0.38, cy - Rp * 0.42, Rp * 0.05, cx, cy, Rp * 1.05);
    sh.addColorStop(0, 'rgba(255,255,255,0.8)'); sh.addColorStop(0.35, 'rgba(255,255,255,0.1)');
    sh.addColorStop(0.75, 'rgba(60,50,120,0.06)'); sh.addColorStop(1, 'rgba(60,50,120,0.34)');
    ctx.fillStyle = sh; ctx.fillRect(cx - Rp, cy - Rp, Rp * 2, Rp * 2);
    ctx.restore();
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255,255,255,' + (0.75 * intro) + ')'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(cx, cy, Rp - 0.8, 3.5, 5.3); ctx.stroke();
    ctx.strokeStyle = 'rgba(180,160,240,' + (0.6 * intro) + ')'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(cx, cy, Rp, 0, 6.2832); ctx.stroke();
    ringHalf(true);

    if (mFront) moon();
  };

  HeaderDisk.prototype.bind = function () {
    var self = this, h = this.h;
    function local(e) { var r = self.c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
    function busy(el) { return el && el.closest && el.closest('a, button, input, textarea, .springy'); }
    function dist(p) { return self.pos ? Math.sqrt((p[0] - self.pos[0]) * (p[0] - self.pos[0]) + (p[1] - self.pos[1]) * (p[1] - self.pos[1])) : 1e9; }
    h.addEventListener('pointermove', function (e) {
      var p = local(e), g = self.grab;
      if (g) {
        var dx = p[0] - g.lx, dy = p[1] - g.ly;
        g.lx = p[0]; g.ly = p[1];
        if (Math.abs(p[0] - g.x0) + Math.abs(p[1] - g.y0) > 4) g.moved = true;
        self.dYaw += dx * 0.012; self.vYaw = dx * 0.012;
        self.dPitch = clamp(self.dPitch + dy * 0.006, -0.3, 0.55);
        return;
      }
      if (!self.pos || REDUCED) return;
      self.tx = clamp((p[0] - self.pos[0]) / 420, -0.45, 0.45);
      self.ty = clamp((p[1] - self.pos[1]) / 520, -0.18, 0.18);
      var near = dist(p) < self.unit * 3.2 && !busy(e.target);
      if (near !== self.near) { self.near = near; h.classList.toggle('vx-near', near); }
    });
    h.addEventListener('pointerleave', function () {
      if (self.grab) return;
      self.tx = 0; self.ty = 0; self.near = false; h.classList.remove('vx-near');
    });
    h.addEventListener('pointerdown', function (e) {
      if (e.button || busy(e.target)) return;
      var p = local(e);
      if (dist(p) > self.unit * 3.2) return;
      e.preventDefault();
      self.grab = { lx: p[0], ly: p[1], x0: p[0], y0: p[1], moved: false };
      self.vYaw = 0;
      try { h.setPointerCapture(e.pointerId); } catch (er) { /* ignore */ }
      h.classList.add('vx-grab');
    });
    function up(e) {
      var g = self.grab;
      if (!g) return;
      self.grab = null;
      h.classList.remove('vx-grab');
      try { h.releasePointerCapture(e.pointerId); } catch (er) { /* ignore */ }
      if (!g.moved && e.type === 'pointerup') {
        self.ripple = self.last || now(); burst(e.clientX, e.clientY, '#c9b8ff');
        var tn = now();
        self.taps = (self.taps || []).filter(function (x) { return tn - x < 2400; }); self.taps.push(tn);
        if (self.taps.length >= 5) {
          self.taps = [];
          var hr = self.c.getBoundingClientRect();
          supernova(self.pos ? hr.left + self.pos[0] : e.clientX, self.pos ? hr.top + self.pos[1] : e.clientY);
        }
      }
    }
    h.addEventListener('pointerup', up);
    h.addEventListener('pointercancel', up);
    win.addEventListener('resize', function () { self.W = 0; });
  };

  /* ------------------------------------------------------------------ render loop */
  var scenes = [];
  win.addEventListener('mm-themechange', function () {
    for (var i = 0; i < scenes.length; i++) {
      var sc = scenes[i]; sc.dirty = true; sc.drawn = false;
      if (sc.visible && !sc.dead) { try { sc.frame(now()); } catch (e) { /* the loop will retry */ } }
    }
  });
  function loop(t) {
    if (!doc.hidden) {
      for (var i = 0; i < scenes.length; i++) {
        var s = scenes[i];
        if (!s.visible) continue;
        try { s.frame(t); }
        catch (e) {
          s.visible = false; s.dead = true;
          if (s.c && s.c.closest) {
            var holder = s.c.closest('.mini-viz');
            if (holder) holder.classList.remove('is-3d');
            if (s.c.classList) s.c.classList.add('is-dead');
          }
          if (win.console) console.warn('[site] scene stopped', e);
        }
      }
    }
    win.requestAnimationFrame(loop);
  }

  function watch(el, obj) {
    if ('IntersectionObserver' in win) {
      var io = new IntersectionObserver(function (ents) {
        ents.forEach(function (en) { if (!obj.dead) { obj.visible = en.isIntersecting; obj.dirty = true; } });
      }, { rootMargin: '120px' });
      io.observe(el);
      obj.visible = false;
    } else {
      obj.visible = true;
    }
    if ('ResizeObserver' in win) new ResizeObserver(function () { obj.dirty = true; obj.drawn = false; }).observe(el);
  }

  function initViz() {
    each('canvas.viz3d', function (c) {
      var def = SCENES[c.getAttribute('data-scene')];
      if (!def || !c.getContext) return;
      var v = new Viz3D(c, def);
      c.__viz = v;
      scenes.push(v);
      var holder = c.closest('.mini-viz');
      if (holder) holder.classList.add('is-3d');
      watch(c, v);
    });
    each('.site-header', function (h) {
      if (!h.querySelector('.vx-layer') || !win.Path2D) return;
      var d = new HeaderDisk(h);
      scenes.push(d);
      h.classList.add('has-disk');
      watch(h, d);
    });
  }

  /* ------------------------------------------------------------------ springy toys: hobbies, interests, nav */
  function hop(el) {
    if (REDUCED) return;
    el.classList.remove('is-hop'); void el.offsetWidth; el.classList.add('is-hop');
  }
  function springy(el, onTap) {
    var st = null;
    el.classList.add('springy');
    el.setAttribute('draggable', 'false');
    el.addEventListener('dragstart', function (e) { e.preventDefault(); });
    el.addEventListener('pointerdown', function (e) {
      if (e.button) return;
      if (e.pointerType === 'mouse') e.preventDefault();
      st = { x: e.clientX, y: e.clientY, lx: e.clientX, moved: false };
      try { el.setPointerCapture(e.pointerId); } catch (er) { /* ignore */ }
      el.classList.add('is-drag');
    });
    el.addEventListener('pointermove', function (e) {
      if (!st) return;
      var dx = e.clientX - st.x, dy = e.clientY - st.y, vx = e.clientX - st.lx;
      st.lx = e.clientX;
      if (!st.moved && Math.abs(dx) + Math.abs(dy) > 5) st.moved = true;
      if (!st.moved) return;
      el.style.setProperty('--dx', dx + 'px');
      el.style.setProperty('--dy', dy + 'px');
      el.style.setProperty('--dr', clamp(vx * 1.2, -14, 14) + 'deg');
    });
    function up(e) {
      if (!st) return;
      var moved = st.moved;
      st = null;
      el.classList.remove('is-drag');
      el.style.setProperty('--dx', '0px');
      el.style.setProperty('--dy', '0px');
      el.style.setProperty('--dr', '0deg');
      try { el.releasePointerCapture(e.pointerId); } catch (er) { /* ignore */ }
      if (moved) { el._dragged = now(); return; }
      if (e.type === 'pointerup') { hop(el); if (onTap) onTap(e); }
    }
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('animationend', function (e) { if (e.animationName === 'hop') el.classList.remove('is-hop'); });
  }

  function initToys() {
    each('.hob, .interests .it', function (el) { el.addEventListener('click', function () { hop(el); }); });
  }

  /* ------------------------------------------------------------------ navigation blob */
  function initNav() {
    each('.pill-nav', function (nav) {
      var blob = nav.querySelector('.pill-blob');
      if (!blob) return;
      function place(el, instant) {
        if (!el || !el.offsetWidth) return;
        if (instant) blob.style.transition = 'none';
        blob.style.width = el.offsetWidth + 'px';
        blob.style.transform = 'translateX(' + el.offsetLeft + 'px)';
        if (instant) { void blob.offsetWidth; blob.style.transition = ''; }
      }
      nav._place = function (instant) { place(nav.querySelector('.pill.is-active'), instant); };
      nav._place(true);
      nav.classList.add('is-ready');
      each('.pill', function (p) {
        p.addEventListener('pointerenter', function () { place(p); });
        p.addEventListener('focus', function () { place(p); });
      }, nav);
      nav.addEventListener('pointerleave', function () { nav._place(); });
      nav.addEventListener('focusout', function () { setTimeout(function () { if (!nav.contains(doc.activeElement)) nav._place(); }, 0); });
    });
  }
  function refreshNavs() { each('.pill-nav', function (n) { if (n._place) n._place(true); }); }

  /* ------------------------------------------------------------------ research interests on two lines */
  function fitInterests() {
    var list = doc.querySelector('.about-tags .interests');
    if (!list) return;
    var items = list.querySelectorAll('.it');
    function lines() {
      var tops = {};
      Array.prototype.forEach.call(items, function (el) { tops[Math.round(el.offsetTop / 4)] = 1; });
      return Object.keys(tops).length;
    }
    var all = doc.querySelectorAll('.about-tags .interests'), s = 1;
    function set(v) { Array.prototype.forEach.call(all, function (l) { l.style.setProperty('--its', v); }); }
    set('1');
    if (win.innerWidth < 860 || !list.offsetWidth) return;
    while (lines() > 2 && s > 0.78) { s -= 0.02; set(s.toFixed(2)); }
  }

  /* ------------------------------------------------------------------ skills: search, chips, constellation */
  function initSkills() {
    var grid = doc.querySelector('.skill-grid');
    if (!grid) return;
    var tools = doc.querySelector('.skill-tools'), input = tools && tools.querySelector('input'), count = tools && tools.querySelector('.skill-count');
    var cards = Array.prototype.slice.call(grid.querySelectorAll('.skill-card'));
    var total = grid.querySelectorAll('.chip').length, idle = count ? count.textContent : '';
    if (tools) tools.hidden = false;
    function search() {
      var q = (input.value || '').trim().toLowerCase(), hits = 0;
      grid.classList.toggle('is-searching', !!q);
      cards.forEach(function (card) {
        var inCard = 0, title = card.querySelector('.skill-title').textContent.toLowerCase(), titleHit = q && title.indexOf(q) > -1;
        Array.prototype.forEach.call(card.querySelectorAll('.chip'), function (ch) {
          var on = !!q && (titleHit || ch.textContent.toLowerCase().indexOf(q) > -1);
          ch.classList.toggle('is-match', on);
          if (on) { inCard++; hits++; }
        });
        card.classList.toggle('is-empty', !!q && !inCard);
      });
      if (count) count.textContent = q ? (hits ? hits + (hits === 1 ? ' match' : ' matches') : 'No match yet') : idle;
    }
    if (input) {
      input.addEventListener('input', search);
      input.addEventListener('keydown', function (e) { if (e.key === 'Escape') { input.value = ''; search(); } });
    }
    var canvas = doc.querySelector('canvas[data-scene="skills"]');
    function viz() { return canvas && canvas.__viz; }
    cards.forEach(function (card) {
      var i = +card.getAttribute('data-i');
      card.addEventListener('pointerenter', function () { var v = viz(); if (v && !v.inside) { v.hover = i; v.dirty = true; } });
      card.addEventListener('pointerleave', function () { var v = viz(); if (v && !v.inside) { v.hover = null; v.dirty = true; } });
    });
    each('.chip', function (ch) {
      ch.addEventListener('click', function (e) {
        hop(ch);
        var r = ch.getBoundingClientRect();
        burst(e.clientX || r.left + r.width / 2, e.clientY || r.top + r.height / 2, getComputedStyle(ch.closest('.skill-card')).getPropertyValue('--hc').trim());
      });
    }, grid);
    if (canvas) {
      canvas.addEventListener('vizhover', function (e) {
        cards.forEach(function (card) { card.classList.toggle('is-lit', +card.getAttribute('data-i') === e.detail); });
      });
      canvas.addEventListener('vizpick', function (e) {
        var card = cards[e.detail];
        if (!card) return;
        card.scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth', block: 'center' });
        card.classList.remove('is-flash'); void card.offsetWidth; card.classList.add('is-flash');
      });
    }
  }

  /* ------------------------------------------------------------------ page change */
  // Five quick taps on the orb and it goes off like a little supernova
  function supernova(x, y) {
    if (REDUCED || !doc.body.animate) return;
    var cols = ['#fdc100', '#73c2fb', '#8f7cf0', '#3fa7b5', '#f08c62', '#5b8fd6', '#ffd166', '#7fcfae'];
    var flash = doc.createElement('span');
    flash.className = 'nova-flash'; flash.style.left = x + 'px'; flash.style.top = y + 'px';
    doc.body.appendChild(flash);
    flash.animate([{ transform: 'translate(-50%,-50%) scale(.2)', opacity: 1 }, { transform: 'translate(-50%,-50%) scale(2.6)', opacity: 0 }],
      { duration: 750, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'both' }).onfinish = function () { if (flash.parentNode) flash.parentNode.removeChild(flash); };
    for (var k = 0; k < 2; k++) (function (k) {
      var ring = doc.createElement('span');
      ring.className = 'nova-ring'; ring.style.left = x + 'px'; ring.style.top = y + 'px';
      doc.body.appendChild(ring);
      ring.animate([{ transform: 'translate(-50%,-50%) scale(.2)', opacity: .9 }, { transform: 'translate(-50%,-50%) scale(' + (k ? 6 : 10) + ')', opacity: 0 }],
        { duration: k ? 700 : 1000, delay: k * 120, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'both' }).onfinish = function () { if (ring.parentNode) ring.parentNode.removeChild(ring); };
    })(k);
    for (var i = 0; i < 130; i++) {
      var d = doc.createElement('span'), size = 5 + Math.random() * 8;
      d.className = 'nova-dot';
      d.style.width = size + 'px'; d.style.height = size + 'px';
      if (i % 5 === 0) d.style.borderRadius = '2px';
      d.style.left = x + 'px'; d.style.top = y + 'px'; d.style.background = cols[i % cols.length];
      doc.body.appendChild(d);
      var a = Math.random() * 6.2832, sp = 110 + Math.random() * 320, dx = Math.cos(a) * sp, dy = Math.sin(a) * sp, fall = 60 + Math.random() * 140;
      var an = d.animate([
        { transform: 'translate(-50%,-50%) translate(0px,0px) scale(1)', opacity: 1 },
        { transform: 'translate(-50%,-50%) translate(' + (dx * 0.7).toFixed(1) + 'px,' + (dy * 0.7).toFixed(1) + 'px) scale(1)', opacity: 1, offset: 0.45 },
        { transform: 'translate(-50%,-50%) translate(' + dx.toFixed(1) + 'px,' + (dy + fall).toFixed(1) + 'px) scale(.3) rotate(' + Math.round(Math.random() * 360) + 'deg)', opacity: 0 }
      ], { duration: 1100 + Math.random() * 700, easing: 'cubic-bezier(.15,.7,.3,1)' });
      an.onfinish = (function (el) { return function () { if (el.parentNode) el.parentNode.removeChild(el); }; })(d);
    }
  }

  function burst(x, y, tint) {
    if (REDUCED || !doc.body.animate) return;
    var cols = ['#bfe6dc', '#bfdcf2', '#ffe7a3', '#ffd2b0', tint || '#9fd3e0'];
    for (var i = 0; i < 10; i++) {
      var d = doc.createElement('span');
      d.className = 'burst-dot';
      d.style.left = x + 'px'; d.style.top = y + 'px';
      d.style.background = cols[i % cols.length];
      doc.body.appendChild(d);
      var a = (i / 10) * 6.2832 + Math.random() * 0.5, dist = 24 + Math.random() * 22;
      var an = d.animate([
        { transform: 'translate(0,0) scale(1)', opacity: 1 },
        { transform: 'translate(' + (Math.cos(a) * dist).toFixed(1) + 'px,' + (Math.sin(a) * dist).toFixed(1) + 'px) scale(0.2)', opacity: 0 }
      ], { duration: 540, easing: 'cubic-bezier(.2,.7,.2,1)' });
      an.onfinish = (function (el) { return function () { if (el.parentNode) el.parentNode.removeChild(el); }; })(d);
    }
  }

  function showView(name, animate) {
    var views = doc.querySelectorAll('.view');
    if (!views.length) return false;
    var target = doc.querySelector('.view[data-view="' + name + '"]');
    if (!target) return false;
    var current = doc.querySelector('.view.is-current');
    if (current === target) return true;
    function swap() {
      Array.prototype.forEach.call(views, function (v) { v.classList.toggle('is-current', v === target); });
      root.classList.remove('is-leaving');
      refreshNavs(); fitInterests();
      win.scrollTo(0, 0);
      untip();
      try { history.replaceState(null, '', '#' + name); } catch (er) { /* ignore */ }
    }
    if (animate && current && !REDUCED) { root.classList.add('is-leaving'); setTimeout(swap, 320); }
    else swap();
    return true;
  }

  function initViews() {
    if (!doc.querySelector('.view')) return;
    var h = (win.location.hash || '').replace('#', '');
    if (!showView(h, false) && !showView('about', false)) { var first = doc.querySelector('.view'); if (first) showView(first.getAttribute('data-view'), false); }
  }

  function initTransitions() {
    doc.addEventListener('click', function (e) {
      if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var a = e.target.closest ? e.target.closest('a.pill, a[data-view]') : null;
      if (!a) return;
      var x = e.clientX, y = e.clientY;
      if (!x && !y) { var r = a.getBoundingClientRect(); x = r.left + r.width / 2; y = r.top + r.height / 2; }
      if (a.classList.contains('pill')) {
        burst(x, y, getComputedStyle(a).getPropertyValue('--pc').trim());
        a.classList.add('is-press');
        setTimeout(function () { a.classList.remove('is-press'); }, 160);
      }
      var hash = a.getAttribute('href');
      if (hash && hash.charAt(0) === '#' && hash.length > 1 && doc.getElementById(hash.slice(1))) {
        e.preventDefault();
        doc.getElementById(hash.slice(1)).scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth', block: 'start' });
        try { history.replaceState(null, '', hash); } catch (er) {}
        return;
      }
      var wait = REDUCED ? 0 : 170;
      var view = a.getAttribute('data-view');
      if (view && doc.querySelector('.view')) { e.preventDefault(); setTimeout(function () { showView(view, true); }, wait * 0.6); return; }
      if (a.classList.contains('is-active')) { e.preventDefault(); return; }
      var href = a.getAttribute('href');
      if (!href || href.charAt(0) === '#') return;
      e.preventDefault();
      setTimeout(function () { root.classList.add('is-leaving'); }, wait * 0.4);
      setTimeout(function () { win.location.href = href; }, wait + 220);
    });
    win.addEventListener('pageshow', function () { root.classList.remove('is-leaving'); });
  }

  /* ------------------------------------------------------------------ small things */
  function initClock() {
    var els = doc.querySelectorAll('.clock-time');
    if (!els.length) return;
    var fmt = null;
    try { fmt = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Europe/London' }); } catch (e) { fmt = null; }
    function tick() {
      var d = new Date();
      var s = fmt ? fmt.format(d) : (('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2));
      Array.prototype.forEach.call(els, function (el) { if (el.textContent !== s) { el.textContent = s; el.setAttribute('datetime', s); } });
    }
    tick();
    setInterval(tick, 5000);
  }

  function initHighlighter() {
    if (REDUCED) return;
    each('.hl-wrap', function (w) {
      var path = w.querySelector('.hl path');
      if (!path || !path.animate) return;
      var busy = false;
      w.addEventListener('pointerenter', function () {
        if (busy) return;
        busy = true;
        var an = path.animate([{ strokeDashoffset: 100 }, { strokeDashoffset: 0 }], { duration: 850, easing: 'cubic-bezier(.65,0,.35,1)', fill: 'forwards' });
        an.onfinish = function () { busy = false; };
      });
    });
  }

  function initFilter() {
    var bar = doc.querySelector('.filter-bar'), list = doc.querySelector('.project-list:not(.hack-list)');
    if (!bar || !list) return;
    var entries = Array.prototype.slice.call(list.querySelectorAll('.entry[data-tags]'));
    var counts = { all: entries.length };
    entries.forEach(function (el) {
      el.getAttribute('data-tags').split(/\s+/).forEach(function (t) { if (t) counts[t] = (counts[t] || 0) + 1; });
    });
    each('.fchip', function (b) {
      var n = b.querySelector('.fcount');
      if (n) n.textContent = counts[b.getAttribute('data-f')] || 0;
    }, bar);
    bar.hidden = false;
    bar.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('.fchip') : null;
      if (!b) return;
      var f = b.getAttribute('data-f'), shown = 0;
      hop(b);
      each('.fchip', function (x) { var on = x === b; x.classList.toggle('is-on', on); x.setAttribute('aria-pressed', on ? 'true' : 'false'); }, bar);
      entries.forEach(function (el) {
        var show = f === 'all' || (' ' + el.getAttribute('data-tags') + ' ').indexOf(' ' + f + ' ') > -1;
        var token = el._ft = (el._ft || 0) + 1;
        if (show) {
          if (el.hidden) { el.classList.add('is-out'); el.hidden = false; void el.offsetWidth; }
          var delay = REDUCED ? 0 : 30 + shown++ * 35;
          setTimeout(function () { if (el._ft === token) el.classList.remove('is-out'); }, delay);
        } else {
          el.classList.add('is-out');
          setTimeout(function () { if (el._ft === token) el.hidden = true; }, REDUCED ? 0 : 230);
        }
      });
    });
  }

  /* one page: the menu follows the reader and lights the part in view */
  function initScrollSpy() {
    var parts = ['about', 'cv', 'projects'].map(function (id) { return doc.getElementById(id); }).filter(Boolean);
    var nav = doc.querySelector('.nav-wrap .pill-nav'), wrap = doc.querySelector('.nav-wrap');
    if (parts.length < 2 || !nav) return;
    var pills = nav.querySelectorAll('.pill'), current = null, busy = false;
    function update() {
      busy = false;
      var line = win.innerHeight * 0.35, id = parts[0].id;
      parts.forEach(function (p) { if (p.getBoundingClientRect().top <= line) id = p.id; });
      if (win.innerHeight + win.pageYOffset >= doc.documentElement.scrollHeight - 4) id = parts[parts.length - 1].id;
      if (wrap) wrap.classList.toggle('is-stuck', wrap.getBoundingClientRect().top < 14 && win.pageYOffset > 40);
      if (id === current) return;
      current = id;
      Array.prototype.forEach.call(pills, function (pl) {
        var on = pl.getAttribute('href') === '#' + id;
        pl.classList.toggle('is-active', on);
        if (on) pl.setAttribute('aria-current', 'true'); else pl.removeAttribute('aria-current');
      });
      if (nav._place && !(nav.matches && nav.matches(':hover'))) nav._place();
    }
    win.addEventListener('scroll', function () { if (!busy) { busy = true; win.requestAnimationFrame(update); } }, { passive: true });
    win.addEventListener('resize', update);
    update();
  }

  /* ------------------------------------------------------------------ boot */
  function boot() {
    root.classList.add('js-ready');
    safe(initViews);
    safe(initNav);
    safe(fitInterests);
    safe(initSkills);
    safe(initToys);
    safe(initTransitions);
    safe(initClock);
    safe(initHighlighter);
    safe(initFilter);
    safe(initViz);
    safe(initScrollSpy);
    var rz = null;
    win.addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(function () { refreshNavs(); fitInterests(); }, 120); });
    if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(function () { refreshNavs(); fitInterests(); });
    win.addEventListener('load', function () { refreshNavs(); fitInterests(); });
    win.requestAnimationFrame(loop);
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
