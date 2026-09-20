/* Lamar Haye, portfolio.
 *
 * Three things live here: the contour map behind the hero, the project
 * explorer (grid, filters, detail panel, hash routing), and the skills
 * section, which is computed from the project data so it cannot drift.
 * No dependencies.
 */
(function () {
  'use strict';

  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $ = function (id) { return document.getElementById(id); };

  /* ── theme ─────────────────────────────────────────────────────── */
  var root = document.documentElement;
  try {
    var saved = localStorage.getItem('theme');
    if (saved) root.setAttribute('data-theme', saved);
  } catch (e) {}
  $('themeBtn').addEventListener('click', function () {
    var dark = root.getAttribute('data-theme') === 'dark' ||
      (!root.getAttribute('data-theme') && window.matchMedia('(prefers-color-scheme: dark)').matches);
    var next = dark ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    try { localStorage.setItem('theme', next); } catch (e) {}
    drawContours(true);
  });

  /* ── mobile nav ────────────────────────────────────────────────── */
  var toggle = $('navToggle'), links = $('navLinks');
  function setMenu(open) {
    links.classList.toggle('open', open);
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  }
  toggle.addEventListener('click', function () { setMenu(!links.classList.contains('open')); });
  links.querySelectorAll('a').forEach(function (a) { a.addEventListener('click', function () { setMenu(false); }); });

  $('year').textContent = new Date().getFullYear();

  /* ── contour map ───────────────────────────────────────────────────
     Value noise with three octaves, then marching squares at a dozen
     iso-levels. Drawn at half resolution and drifted slowly. It is the
     one decorative thing on the page, so it gets done properly. */
  var canvas = $('contours'), ctx = canvas.getContext('2d');
  var perm = [];
  (function () {
    var seed = 18240078;                                  // the coordinates, of course
    for (var i = 0; i < 256; i++) perm[i] = i;
    for (var j = 255; j > 0; j--) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      var k = seed % (j + 1), t = perm[j]; perm[j] = perm[k]; perm[k] = t;
    }
    for (var m = 0; m < 256; m++) perm[256 + m] = perm[m];
  })();
  function hash(x, y) { return perm[(perm[x & 255] + y) & 255] / 255; }
  function smooth(t) { return t * t * (3 - 2 * t); }
  function noise(x, y) {
    var xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    var a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
    var u = smooth(xf), v = smooth(yf);
    return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
  }
  function field(x, y, t) {
    return noise(x * 1.0 + t, y * 1.0) * 0.6 + noise(x * 2.1 + t * 0.6, y * 2.1 + 7) * 0.28 + noise(x * 4.3, y * 4.3 - t) * 0.12;
  }
  var W, H, cols, rows, cell = 14, grid;
  function size() {
    var r = canvas.getBoundingClientRect();
    W = canvas.width = Math.max(1, Math.round(r.width / 2));
    H = canvas.height = Math.max(1, Math.round(r.height / 2));
    cols = Math.ceil(W / cell) + 1; rows = Math.ceil(H / cell) + 1;
    grid = new Float32Array(cols * rows);
  }
  var LEVELS = 11, t0 = 0;
  function drawContours(force) {
    if (!W) size();
    var styles = getComputedStyle(root);
    var faint = styles.getPropertyValue('--contour').trim(), strong = styles.getPropertyValue('--contour-strong').trim();
    var t = reduced ? 0 : t0;
    var sx = 3.2 / cols, sy = 3.2 / rows * (H / W) * (cols / rows);
    for (var y = 0; y < rows; y++) for (var x = 0; x < cols; x++) grid[y * cols + x] = field(x * sx, y * sy, t);
    ctx.clearRect(0, 0, W, H);
    ctx.lineWidth = 1;
    for (var l = 1; l <= LEVELS; l++) {
      var iso = l / (LEVELS + 1);
      ctx.strokeStyle = (l % 4 === 0) ? strong : faint;
      ctx.beginPath();
      for (var gy = 0; gy < rows - 1; gy++) for (var gx = 0; gx < cols - 1; gx++) {
        var v0 = grid[gy * cols + gx], v1 = grid[gy * cols + gx + 1], v2 = grid[(gy + 1) * cols + gx + 1], v3 = grid[(gy + 1) * cols + gx];
        var idx = (v0 > iso ? 1 : 0) | (v1 > iso ? 2 : 0) | (v2 > iso ? 4 : 0) | (v3 > iso ? 8 : 0);
        if (idx === 0 || idx === 15) continue;
        var px = gx * cell, py = gy * cell;
        var top = [px + cell * lerp(v0, v1, iso), py], right = [px + cell, py + cell * lerp(v1, v2, iso)];
        var bottom = [px + cell * lerp(v3, v2, iso), py + cell], left = [px, py + cell * lerp(v0, v3, iso)];
        segs(idx, top, right, bottom, left);
      }
      ctx.stroke();
    }
  }
  function lerp(a, b, iso) { return (b - a) === 0 ? 0.5 : (iso - a) / (b - a); }
  function seg(a, b) { ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); }
  function segs(i, t, r, b, l) {
    switch (i) {
      case 1: case 14: seg(l, t); break;   case 2: case 13: seg(t, r); break;
      case 3: case 12: seg(l, r); break;   case 4: case 11: seg(r, b); break;
      case 5: seg(l, t); seg(r, b); break; case 6: case 9: seg(t, b); break;
      case 7: case 8: seg(l, b); break;    case 10: seg(t, r); seg(l, b); break;
    }
  }
  var last = 0;
  function tick(now) {
    if (now - last > 66) { t0 += 0.0025; last = now; drawContours(); }
    requestAnimationFrame(tick);
  }
  size(); drawContours();
  if (!reduced) requestAnimationFrame(tick);
  window.addEventListener('resize', function () { size(); drawContours(); });

  /* ── data ──────────────────────────────────────────────────────── */
  var PROJECTS = [], byId = {}, order = [];
  var CAT_LABEL = { mobile: 'Mobile', web: 'Web app', backend: 'Backend', desktop: 'Desktop', tooling: 'Tooling', language: 'Language' };

  fetch('projects.json?v=1').then(function (r) { return r.json(); }).then(function (data) {
    PROJECTS = data.projects;
    PROJECTS.forEach(function (p) { byId[p.id] = p; });
    order = PROJECTS.map(function (p) { return p.id; });
    renderGrid(); renderSkills(); openFromHash();
    $('statShipped').textContent = PROJECTS.length + ' projects';
  });

  /* ── topology diagram ──────────────────────────────────────────────
     Nodes laid out in columns by kind (clients, services, data and
     external), joined by curved paths. Same visual language as the
     contour map: a chart, not an org chart. */
  var KIND_COL = { client: 0, service: 1, data: 2, external: 2 };
  function topologySVG(topo, w, h) {
    var colsN = 3, colW = w / colsN, byCol = [[], [], []];
    topo.nodes.forEach(function (n) { byCol[KIND_COL[n.kind] || 1].push(n); });
    var pos = {};
    byCol.forEach(function (list, c) {
      var gap = h / (list.length + 1);
      list.forEach(function (n, i) { pos[n.id] = { x: colW * c + colW / 2, y: gap * (i + 1) }; });
    });
    var bw = Math.min(colW - 24, 190), bh = 40, out = [];
    out.push('<svg viewBox="0 0 ' + w + ' ' + h + '" class="topo" role="img" aria-label="Architecture diagram">');
    out.push('<defs><marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5 0 10z" fill="var(--amber)"/></marker></defs>');
    topo.edges.forEach(function (e) {
      var a = pos[e[0]], b = pos[e[1]]; if (!a || !b) return;
      var x1 = a.x + (b.x > a.x ? bw / 2 : b.x < a.x ? -bw / 2 : 0), x2 = b.x + (b.x > a.x ? -bw / 2 : b.x < a.x ? bw / 2 : 0);
      var y1 = a.y, y2 = b.y;
      if (a.x === b.x) { y1 = a.y + (b.y > a.y ? bh / 2 : -bh / 2); y2 = b.y + (b.y > a.y ? -bh / 2 : bh / 2); }
      var mx = (x1 + x2) / 2;
      out.push('<path d="M' + x1 + ' ' + y1 + ' C' + mx + ' ' + y1 + ' ' + mx + ' ' + y2 + ' ' + x2 + ' ' + y2 + '" fill="none" stroke="var(--amber-line)" stroke-width="1.5" marker-end="url(#arr)"/>');
    });
    topo.nodes.forEach(function (n) {
      var p = pos[n.id], kind = n.kind;
      var fill = kind === 'client' ? 'var(--ink-3)' : kind === 'service' ? 'var(--amber-soft)' : 'var(--ink-2)';
      var dash = kind === 'external' ? ' stroke-dasharray="4 3"' : '';
      out.push('<g transform="translate(' + (p.x - bw / 2) + ',' + (p.y - bh / 2) + ')">');
      out.push('<rect width="' + bw + '" height="' + bh + '" rx="9" fill="' + fill + '" stroke="var(--amber-line)"' + dash + '/>');
      out.push('<text x="' + bw / 2 + '" y="' + (bh / 2 + 4) + '" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="11.5" fill="var(--paper)">' + esc(n.label) + '</text>');
      out.push('</g>');
    });
    out.push('</svg>');
    return out.join('');
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* ── grid ──────────────────────────────────────────────────────── */
  var filter = 'all';
  function renderGrid() {
    var grid = $('grid'); grid.innerHTML = '';
    var n = 0;
    PROJECTS.forEach(function (p, i) {
      var show = filter === 'all' || p.category === filter;
      if (show) n++;
      var tile = document.createElement('button');
      tile.className = 'tile reveal' + (p.featured ? ' featured' : '') + (show ? '' : ' hidden');
      tile.setAttribute('data-id', p.id);
      tile.setAttribute('aria-label', p.name + ': ' + p.tagline);
      var img = p.images && p.images[0];
      var media = img
        ? '<div class="tile-img"><img src="' + img.src + '" alt="" loading="lazy" decoding="async"><span class="idx">' + pad(i + 1) + '</span></div>'
        : '<div class="tile-img none">' + topologySVG(p.topology, 420, p.featured ? 260 : 200) + '<span class="idx">' + pad(i + 1) + '</span></div>';
      tile.innerHTML = media +
        '<div class="tile-body">' +
        '<span class="mono status ' + p.statusKind + '">' + esc(CAT_LABEL[p.category]) + ' · ' + esc(p.status) + '</span>' +
        '<h3>' + esc(p.name) + '</h3><p>' + esc(p.tagline) + '</p>' +
        '<div class="tags">' + p.stack.slice(0, 4).map(function (s) { return '<span class="tag">' + esc(s) + '</span>'; }).join('') + '</div>' +
        '</div>';
      tile.addEventListener('click', function () { openProject(p.id); });
      grid.appendChild(tile);
    });
    $('count').textContent = n + ' of ' + PROJECTS.length;
    observeReveals();
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }

  $('filters').addEventListener('click', function (e) {
    var b = e.target.closest('.chip'); if (!b) return;
    filter = b.getAttribute('data-filter');
    $('filters').querySelectorAll('.chip').forEach(function (c) { c.setAttribute('aria-pressed', c === b ? 'true' : 'false'); });
    renderGrid();
  });

  /* ── reveal on scroll, with the failsafe ───────────────────────── */
  var io = null, anyRevealed = false;
  function observeReveals() {
    var els = document.querySelectorAll('.reveal:not(.in)');
    if (!els.length || reduced || !('IntersectionObserver' in window)) return;
    document.body.classList.add('reveal-ready');
    if (!io) {
      io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en, i) {
          if (!en.isIntersecting) return;
          anyRevealed = true;
          setTimeout(function () { en.target.classList.add('in'); }, Math.min(i, 6) * 60);
          io.unobserve(en.target);
        });
      }, { rootMargin: '0px 0px -6% 0px', threshold: 0.05 });
      setTimeout(function () { if (!anyRevealed) document.body.classList.remove('reveal-ready'); }, 2000);
    }
    els.forEach(function (el) { io.observe(el); });
  }
  document.querySelectorAll('.skill, .tl').forEach(function (el) { el.classList.add('reveal'); });

  /* ── skills, computed ──────────────────────────────────────────── */
  var GROUPS = [
    { title: 'Mobile', icon: '<rect x="7" y="2" width="10" height="20" rx="2.5"/><path d="M11 18.5h2"/>', items: ['React Native', 'Expo', 'TypeScript', 'Zustand', 'WebSockets', 'Expo SDK'] },
    { title: 'Web', icon: '<rect x="3" y="4" width="18" height="14" rx="2"/><path d="M3 8h18M7 21h10"/>', items: ['Next.js', 'React', 'Tailwind', 'SWR', 'Streamlit', 'Tkinter'] },
    { title: 'Backend', icon: '<path d="M4 6h16M4 12h16M4 18h9"/><circle cx="18" cy="18" r="3"/>', items: ['Python', 'FastAPI', 'Flask', 'Node.js', 'Express', 'Celery', 'Java 21', 'Swing'] },
    { title: 'Data', icon: '<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>', items: ['MongoDB', 'Redis', 'MySQL', 'SQLAlchemy', 'Mongoose'] },
    { title: 'Payments and identity', icon: '<rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M2.5 9.5h19M6 15h4"/>', items: ['WiPay', 'Stripe Checkout', 'Stripe Connect', 'JWT (RS256)', 'JWT', 'bcrypt'] },
    { title: 'Infrastructure and APIs', icon: '<path d="M4 8.5L12 4l8 4.5v7L12 20l-8-4.5v-7z"/><path d="M12 12l8-3.5M12 12v8M12 12L4 8.5"/>', items: ['Railway', 'Cloudflare', 'Cloudflare R2', 'Docker', 'Google OR-Tools', 'Google Maps APIs', 'Daily.co', 'Pusher', 'Socket.io', 'Gemini', 'Claude', 'Vertex AI (Gemini)'] }
  ];
  function renderSkills() {
    var counts = {};
    PROJECTS.forEach(function (p) { p.stack.forEach(function (s) { counts[s] = (counts[s] || 0) + 1; }); });
    var max = Math.max.apply(null, Object.keys(counts).map(function (k) { return counts[k]; }));
    var host = $('skills'); host.innerHTML = '';
    GROUPS.forEach(function (g) {
      var rows = g.items.map(function (name) { return { name: name, n: counts[name] || 0 }; })
        .filter(function (r) { return r.n > 0; })
        .sort(function (a, b) { return b.n - a.n; }).slice(0, 6);
      if (!rows.length) return;
      var card = document.createElement('div'); card.className = 'skill reveal';
      card.innerHTML = '<h3><svg viewBox="0 0 24 24" aria-hidden="true">' + g.icon + '</svg>' + esc(g.title) + '</h3><ul>' +
        rows.map(function (r) {
          return '<li>' + esc(r.name) + '<span class="bar" aria-hidden="true"><i style="--w:' + Math.round(r.n / max * 100) + '%"></i></span><span>' + r.n + (r.n === 1 ? ' project' : ' projects') + '</span></li>';
        }).join('') + '</ul>';
      host.appendChild(card);
    });
    observeReveals();
  }

  /* ── panel ─────────────────────────────────────────────────────── */
  var panelRoot = $('panelRoot'), panelBody = $('panelBody'), current = null, lastFocus = null;
  function openProject(id, fromHash) {
    var p = byId[id]; if (!p) return;
    current = id; lastFocus = document.activeElement;
    var idx = order.indexOf(id);
    $('panelCrumb').textContent = pad(idx + 1) + ' / ' + pad(order.length) + ' · ' + CAT_LABEL[p.category];
    var img0 = p.images && p.images[0];
    panelBody.innerHTML =
      '<div class="panel-head"><h2 id="panelTitle">' + esc(p.name) + '</h2><p class="tagline">' + esc(p.tagline) + '</p>' +
      '<div class="panel-facts mono"><span class="status ' + p.statusKind + '">' + esc(p.status) + '</span><span>' + esc(p.years) + '</span><span>' + esc(p.role) + '</span></div></div>' +
      '<div class="gallery">' +
        (img0
          ? '<div class="gallery-main' + (img0.phone ? ' phone' : '') + '"><img id="galMain" src="' + img0.src + '" alt="' + esc(img0.alt) + '"></div>' +
            (p.images.length > 1 ? '<div class="thumbs">' + p.images.map(function (im, i) {
              return '<button type="button" data-i="' + i + '" aria-current="' + (i === 0) + '" aria-label="Screenshot ' + (i + 1) + '"><img src="' + im.src + '" alt="" loading="lazy"></button>';
            }).join('') + '</div>' : '')
          : '<div class="gallery-main">' + topologySVG(p.topology, 760, 400) + '</div>') +
      '</div>' +
      '<div class="panel-cols"><div>' +
        '<h3>What it is</h3><div class="prose">' + p.summary.map(function (s) { return '<p>' + esc(s) + '</p>'; }).join('') + '</div>' +
        '<h3 style="margin-top:28px">What was hard</h3><ul class="eng">' + p.engineering.map(function (e) { return '<li>' + esc(e) + '</li>'; }).join('') + '</ul>' +
        (img0 ? '<h3 style="margin-top:28px">Architecture</h3><div class="gallery-main" style="aspect-ratio:auto">' + topologySVG(p.topology, 760, 360) + '</div>' : '') +
      '</div><div>' +
        '<h3>Stack</h3><div class="stack">' + p.stack.map(function (s) { return '<span class="tag">' + esc(s) + '</span>'; }).join('') + '</div>' +
        '<h3 style="margin-top:28px">Scale</h3><p class="prose">' + esc(p.scale) + '</p>' +
        '<h3 style="margin-top:28px">Links</h3><div class="links">' + p.links.map(function (l) {
          return l.url
            ? '<a href="' + esc(l.url) + '" target="_blank" rel="noopener">' + esc(l.label) + '<span>' + esc(l.note) + '</span></a>'
            : '<a role="text" aria-disabled="true" style="cursor:default">' + esc(l.label) + '<span>' + esc(l.note) + '</span></a>';
        }).join('') + '</div>' +
      '</div></div>';
    panelRoot.hidden = false; document.body.classList.add('locked');
    $('panel').scrollTop = 0;
    if (!fromHash) history.pushState({ p: id }, '', '#p=' + id);
    document.title = p.name + ' | Lamar Haye';
    var closeBtn = panelRoot.querySelector('[data-close].icon-btn'); if (closeBtn) closeBtn.focus();
    var thumbs = panelBody.querySelector('.thumbs');
    if (thumbs) thumbs.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      var im = p.images[+b.getAttribute('data-i')];
      var main = $('galMain'); main.src = im.src; main.alt = im.alt;
      thumbs.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-current', x === b ? 'true' : 'false'); });
    });
  }
  function closePanel(fromHash) {
    if (panelRoot.hidden) return;
    panelRoot.hidden = true; document.body.classList.remove('locked'); current = null;
    document.title = 'Lamar Haye | Full-stack developer, Jamaica';
    if (!fromHash) history.pushState({}, '', location.pathname);
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  function step(d) {
    if (!current) return;
    var i = (order.indexOf(current) + d + order.length) % order.length;
    openProject(order[i]);
  }
  panelRoot.querySelectorAll('[data-close]').forEach(function (el) { el.addEventListener('click', function () { closePanel(); }); });
  $('prevBtn').addEventListener('click', function () { step(-1); });
  $('nextBtn').addEventListener('click', function () { step(1); });
  document.addEventListener('keydown', function (e) {
    if (panelRoot.hidden) return;
    if (e.key === 'Escape') closePanel();
    else if (e.key === 'ArrowLeft') step(-1);
    else if (e.key === 'ArrowRight') step(1);
    else if (e.key === 'Tab') trapFocus(e);
  });
  function trapFocus(e) {
    var f = $('panel').querySelectorAll('button, a[href], [tabindex]:not([tabindex="-1"])');
    if (!f.length) return;
    var first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
  function openFromHash() {
    var m = location.hash.match(/^#p=([\w-]+)$/);
    if (m && byId[m[1]]) openProject(m[1], true); else closePanel(true);
  }
  window.addEventListener('popstate', openFromHash);
  window.addEventListener('hashchange', openFromHash);
})();
