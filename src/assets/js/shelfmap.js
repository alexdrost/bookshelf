/* The shelf map (/map). HAND-MAINTAINED.
   Every read book drawn as its cover on one pan-and-zoom canvas, with four layouts:
   themes (islands by primary theme), authors (one cluster per author with 2+ books),
   web (force layout pulled together by the hand-made links) and years (a column a year).

   Data: /data/map.{hash}.json and /map/atlas.{hash}.webp, both written by tools/build.mjs.
   Full-size covers from /covers/{id}.jpg are fetched only for covers zoomed in large.
   Uses THEME_COLORS, tname() and YEAR_FLOOR from app.js, which loads first. */
(function () {
  const root = document.getElementById('smap');
  if (!root) return;
  const stage = document.getElementById('smapStage');
  const canvas = document.getElementById('smapCanvas');
  const ctx = canvas.getContext('2d');
  const tip = document.getElementById('smapTip');
  const panel = document.getElementById('smapPanel');
  const loading = document.getElementById('smapLoading');

  const BW = 40, BH = 60;          // a cover in world units
  const CW = 48, CH = 70;          // a grid cell (cover plus gutter)
  const FULL_AT = 48;              // CSS px wide before the full-size cover is fetched (atlas tiles are 64px)

  let DPR = 1, VW = 0, VH = 0;
  let D = null;                    // map data
  let nodes = [];                  // one per book
  let groups = [];                 // clusters of the current layout
  let links = [];                  // [i, j] once per pair
  let mode = 'themes';
  const layouts = {};              // cached { pos: [[x,y]], groups }
  const cam = { x: 0, y: 0, k: 1 };
  let camAnim = null, moveAnim = null;
  let hover = -1;                  // book index under the pointer
  let hoverGroup = null;
  let sel = null;                  // { kind: 'book', i } | { kind: 'group', g }
  const lit = new Set();           // theme chips switched on
  const showAll = false;          // the "All links" switch went 26 Dec 2026 (Alex); hover shows a book's links
  let labelBoxes = [];             // [{ x, y, w, h, g }] in CSS px, rebuilt each frame
  let atlas = null;
  const full = new Map();          // id -> Image (full-size cover)
  let fullPending = 0;
  let dirty = true;
  let pal = {};

  // ------------------------------------------------------------------ helpers
  const colorOf = (t) => (typeof THEME_COLORS !== 'undefined' && THEME_COLORS[t]) || '#9aa0a6';
  const nameOf = (t) => (typeof tname === 'function' ? tname(t) : t);
  const escH = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
  const now = () => performance.now();
  function readPalette() {
    const cs = getComputedStyle(document.documentElement);
    const v = (n, f) => (cs.getPropertyValue(n) || '').trim() || f;
    pal = { bg: v('--paper', '#f6f5f1'), card: v('--card', '#fff'), ink: v('--ink', '#1f2530'), muted: v('--muted', '#6b7480'), line: v('--line', '#e6e3da'), accent: v('--blue', '#3a6ea5') };
  }

  /** n grid cells filling a round blob centred on 0,0, nearest the centre first. */
  function blob(n) {
    const side = Math.ceil(Math.sqrt(n * 1.6)) + 3;
    const cells = [];
    for (let r = -side; r <= side; r++) for (let c = -side; c <= side; c++) {
      const x = c * CW, y = r * CH;
      cells.push([x, y, x * x + y * y * 0.92 + (c * 7 + r * 3) * 0.001]);
    }
    cells.sort((a, b) => a[2] - b[2]);
    const out = cells.slice(0, n).map(([x, y]) => [x, y]);
    let rad = 0;
    for (const [x, y] of out) rad = Math.max(rad, Math.hypot(x, y));
    return { cells: out, r: rad + 46 };
  }

  /** Greedy circle packing: biggest first, each one as close to the centre as it fits. */
  function pack(items, gap) {
    const placed = [];
    const sorted = items.slice().sort((a, b) => b.r - a.r);
    for (const it of sorted) {
      if (!placed.length) { it.cx = 0; it.cy = 0; placed.push(it); continue; }
      let best = null, bestD = Infinity;
      for (const p of placed) {
        const d = p.r + it.r + gap;
        for (let s = 0; s < 48; s++) {
          const a = (s / 48) * Math.PI * 2;
          const x = p.cx + Math.cos(a) * d, y = p.cy + Math.sin(a) * d;
          let ok = true;
          for (const q of placed) if (Math.hypot(q.cx - x, q.cy - y) < q.r + it.r + gap - 0.5) { ok = false; break; }
          if (!ok) continue;
          const dd = x * x + y * y * Math.max(0.35, Math.min(1.6, VW / VH * 0.9));
          if (dd < bestD) { bestD = dd; best = [x, y]; }
        }
      }
      it.cx = best[0]; it.cy = best[1];
      placed.push(it);
    }
    return items;
  }

  // ------------------------------------------------------------------ data
  const themeOrder = () => D.themes.map((t) => t.source);
  const primary = (b) => (b.th && b.th[0]) || 'Other';

  function prepare(data) {
    D = data;
    const idx = new Map(D.books.map((b, i) => [b.id, i]));
    nodes = D.books.map((b, i) => ({ i, b, x: 0, y: 0, sx: 0, sy: 0, tx: 0, ty: 0, nb: [] }));
    const seen = new Set();
    D.books.forEach((b, i) => {
      for (const id of b.k) {
        const j = idx.get(id);
        if (j === undefined || j === i) continue;
        if (!nodes[i].nb.includes(j)) nodes[i].nb.push(j);
        if (!nodes[j].nb.includes(i)) nodes[j].nb.push(i);
        const key = i < j ? i + ':' + j : j + ':' + i;
        if (!seen.has(key)) { seen.add(key); links.push([Math.min(i, j), Math.max(i, j)]); }
      }
    });
    // authors
    const byAuthor = new Map();
    nodes.forEach((n) => { const a = n.b.a; if (!byAuthor.has(a)) byAuthor.set(a, []); byAuthor.get(a).push(n.i); });
    D.authors = byAuthor;
  }

  function groupLinks(gs) {
    // aggregate book-to-book links into group-to-group counts for the current layout
    const gi = new Array(nodes.length).fill(-1);
    gs.forEach((g, k) => g.members.forEach((i) => { gi[i] = k; }));
    const m = new Map();
    for (const [i, j] of links) {
      const a = gi[i], b = gi[j];
      if (a < 0 || b < 0 || a === b) continue;
      const key = a < b ? a + ':' + b : b + ':' + a;
      m.set(key, (m.get(key) || 0) + 1);
    }
    return [...m.entries()].map(([k, n]) => { const [a, b] = k.split(':').map(Number); return { a, b, n }; });
  }

  // ------------------------------------------------------------------ layouts
  function layoutThemes() {
    const order = themeOrder();
    const gs = order.map((t) => ({ kind: 'theme', key: t, label: nameOf(t), color: colorOf(t), members: [] }))
      .concat([{ kind: 'theme', key: 'Other', label: 'Other', color: colorOf('Other'), members: [] }]);
    const gk = new Map(gs.map((g) => [g.key, g]));
    nodes.forEach((n) => (gk.get(primary(n.b)) || gk.get('Other')).members.push(n.i));
    const live = gs.filter((g) => g.members.length);
    live.forEach((g) => {
      g.members.sort((a, b) => nodes[b].nb.length - nodes[a].nb.length || a - b);
      const bl = blob(g.members.length); g.cells = bl.cells; g.r = bl.r;
    });
    pack(live, 70);
    return finish(live);
  }

  function layoutAuthors() {
    const multi = [], singles = [];
    for (const [a, list] of D.authors) (list.length > 1 ? multi : singles).push([a, list]);
    multi.sort((x, y) => y[1].length - x[1].length || x[0].localeCompare(y[0]));
    const gs = multi.map(([a, list]) => ({ kind: 'author', key: a, label: a, sub: list.length + ' books', color: colorOf(primary(nodes[list[0]].b)), members: list.slice() }));
    gs.forEach((g) => {
      g.members.sort((x, y) => String(nodes[x].b.y).localeCompare(String(nodes[y].b.y)) || x - y);
      const bl = blob(g.members.length); g.cells = bl.cells; g.r = bl.r;
    });
    pack(gs, 40);
    // everyone with one book on the shelf: one field to the right, banded by theme
    const ord = themeOrder();
    const rank = (n) => { const k = ord.indexOf(primary(n.b)); return k < 0 ? 99 : k; };
    const sm = singles.map(([, l]) => l[0]).sort((x, y) => rank(nodes[x]) - rank(nodes[y]) || nodes[y].nb.length - nodes[x].nb.length);
    let maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    gs.forEach((g) => { maxX = Math.max(maxX, g.cx + g.r); minY = Math.min(minY, g.cy - g.r); maxY = Math.max(maxY, g.cy + g.r); });
    const cols = Math.max(8, Math.ceil(Math.sqrt(sm.length * 1.1)));
    // 26 Dec 2026 (Alex): say plainly what this block is rather than "One book each".
    const field = { kind: 'field', key: '_singles', label: 'Authors I\u2019ve read once', sub: sm.length + ' books, by theme', color: pal.muted, members: sm, square: true };
    field.cells = sm.map((_, k) => [(k % cols) * CW, Math.floor(k / cols) * CH]);
    const fw = cols * CW, fh = Math.ceil(sm.length / cols) * CH;
    field.cells = field.cells.map(([x, y]) => [x - fw / 2 + CW / 2, y - fh / 2 + CH / 2]);
    field.cx = maxX + 160 + fw / 2; field.cy = (minY + maxY) / 2; field.r = Math.hypot(fw, fh) / 2;
    field.box = [fw, fh];
    return finish(gs.concat([field]));
  }

  function layoutYears() {
    const ys = new Map();
    nodes.forEach((n) => { const y = n.b.y || 'Undated'; if (!ys.has(y)) ys.set(y, []); ys.get(y).push(n.i); });
    const keys = [...ys.keys()].sort((a, b) => (a === 'Undated') - (b === 'Undated') || a.localeCompare(b));
    const COLS = 4, colW = COLS * CW + 70;
    const gs = keys.map((y, k) => {
      const m = ys.get(y); // already newest-first (books arrive in catalogue order)
      const g = { kind: 'year', key: y, label: y, sub: m.length + ' books', color: pal.muted, members: m, square: true };
      g.cells = m.map((_, j) => [(j % COLS) * CW - (COLS - 1) * CW / 2, Math.floor(j / COLS) * CH]);
      g.cx = k * colW; g.cy = 0; g.top = true;
      g.box = [COLS * CW, Math.ceil(m.length / COLS) * CH];
      g.r = Math.hypot(g.box[0], g.box[1]) / 2;
      return g;
    });
    return finish(gs);
  }

  // The web layout is a force simulation, run in slices so it can be built in idle time
  // without one long freeze. webSim.step(n) runs n more iterations; layoutWeb() finishes it.
  const WEB_ITERS = 360;
  let webSim = null;
  function webStart() {
    // start from the theme islands, shrunk, so related themes begin near each other
    const start = layouts.themes || (layouts.themes = layoutThemes());
    const P = start.pos.map(([x, y]) => [x * 0.55, y * 0.55]);
    return { start, P, V: P.map(() => [0, 0]), it: 0 };
  }
  function webStep(n) {
    if (!webSim) webSim = webStart();
    const { P, V } = webSim, N = P.length;
    for (let end = Math.min(WEB_ITERS, webSim.it + n); webSim.it < end; webSim.it++) {
      const it = webSim.it;
      const temp = 1 - it / WEB_ITERS;
      for (let i = 0; i < N; i++) {
        const a = P[i];
        V[i][0] -= a[0] * 0.0009; V[i][1] -= a[1] * 0.0011;
        for (let j = i + 1; j < N; j++) {
          const b = P[j];
          let dx = a[0] - b[0], dy = a[1] - b[1];
          const d2 = dx * dx + dy * dy + 0.01;
          if (d2 > 90000) continue;
          const d = Math.sqrt(d2);
          let f = 1400 / d2;
          if (d < 74) f += (74 - d) * 0.16;          // keep covers from stacking
          dx /= d; dy /= d;
          V[i][0] += dx * f; V[i][1] += dy * f; V[j][0] -= dx * f; V[j][1] -= dy * f;
        }
      }
      for (const [i, j] of links) {
        const a = P[i], b = P[j];
        const dx = b[0] - a[0], dy = b[1] - a[1];
        const d = Math.hypot(dx, dy) || 1;
        const f = (d - 105) * 0.006;
        V[i][0] += dx / d * f; V[i][1] += dy / d * f; V[j][0] -= dx / d * f; V[j][1] -= dy / d * f;
      }
      for (let i = 0; i < N; i++) {
        const cap = 18 * temp + 1;
        V[i][0] = Math.max(-cap, Math.min(cap, V[i][0])); V[i][1] = Math.max(-cap, Math.min(cap, V[i][1]));
        P[i][0] += V[i][0]; P[i][1] += V[i][1];
        V[i][0] *= 0.55; V[i][1] *= 0.55;
      }
    }
    return webSim.it >= WEB_ITERS;
  }
  function layoutWeb() {
    webStep(WEB_ITERS);
    const { start, P } = webSim;
    // theme labels sit at the middle of each theme's books; no outline in this view
    const gs = start.groups.filter((g) => g.kind === 'theme').map((g) => {
      let sx = 0, sy = 0;
      g.members.forEach((i) => { sx += P[i][0]; sy += P[i][1]; });
      return { kind: 'theme', key: g.key, label: g.label, color: g.color, members: g.members.slice(), cx: sx / g.members.length, cy: sy / g.members.length, r: 0, floating: true };
    });
    return { pos: P, groups: gs, glinks: [] };
  }

  function finish(gs) {
    const pos = new Array(nodes.length);
    gs.forEach((g) => g.members.forEach((i, k) => { pos[i] = [g.cx + g.cells[k][0], g.cy + g.cells[k][1]]; }));
    return { pos, groups: gs, glinks: groupLinks(gs) };
  }

  const builders = { themes: layoutThemes, authors: layoutAuthors, web: layoutWeb, years: layoutYears };
  function getLayout(m) { if (!layouts[m]) layouts[m] = builders[m](); return layouts[m]; }

  function setMode(m, { animate = true, keepCam = false } = {}) {
    mode = m;
    root.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-selected', b.dataset.mode === m ? 'true' : 'false'));
    const L = getLayout(m);
    groups = L.groups;
    const t0 = now();
    nodes.forEach((n, i) => { n.sx = n.x; n.sy = n.y; n.tx = L.pos[i][0]; n.ty = L.pos[i][1]; });
    if (!animate) { nodes.forEach((n) => { n.x = n.tx; n.y = n.ty; }); moveAnim = null; }
    else moveAnim = { t0, dur: 750 };
    if (sel && sel.kind === 'group') {
      // keep a selection that still exists in the new layout, drop one that does not
      const g = groups.find((x) => x.kind === sel.g.kind && x.key === sel.g.key);
      if (g) sel = { kind: 'group', g }; else { sel = null; renderPanel(); }
    }
    if (!keepCam) {
      if (sel && sel.kind === 'book') flyTo(L.pos[sel.i][0], L.pos[sel.i][1], Math.max(cam.k, 1.4));
      else fit(animate);
    }
    writeHash();
    renderKey();
    dirty = true;
  }

  // ------------------------------------------------------------------ camera
  function bounds(list) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [x, y] of list) { x0 = Math.min(x0, x - BW); y0 = Math.min(y0, y - BH); x1 = Math.max(x1, x + BW); y1 = Math.max(y1, y + BH); }
    return [x0, y0, x1, y1];
  }
  function fitBox([x0, y0, x1, y1], animate, maxK = 2.2) {
    const pad = VW > 760 ? 40 : 16, free = sel && VW > 760 ? VW - 350 : VW, freeH = sel && VW <= 760 ? VH * 0.5 : VH;
    const k = Math.min((free - pad * 2) / (x1 - x0), (freeH - pad * 2 - 30) / (y1 - y0), maxK);
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2 - 12 / k;
    if (animate) flyTo(cx, cy, k); else { cam.x = cx + (sel && VW > 760 ? 175 / k : 0); cam.y = cy + (sel && VW <= 760 ? VH * 0.24 / k : 0); cam.k = k; dirty = true; }
  }
  function fit(animate = true) { fitBox(bounds(getLayout(mode).pos), animate); }
  function flyTo(x, y, k, shift = true) {
    k = clampK(k);
    // keep the target clear of the panel: ~350px on the right on desktop, the bottom half on a phone
    const offX = shift && sel && VW > 760 ? 175 / k : 0;
    const offY = shift && sel && VW <= 760 ? VH * 0.24 / k : 0;
    camAnim = { t0: now(), dur: 650, from: { ...cam }, to: { x: x + offX, y: y + offY, k } }; dirty = true;
  }
  const clampK = (k) => Math.max(0.04, Math.min(7, k));
  const toWorld = (px, py) => [(px - VW / 2) / cam.k + cam.x, (py - VH / 2) / cam.k + cam.y];
  const toScreen = (x, y) => [(x - cam.x) * cam.k + VW / 2, (y - cam.y) * cam.k + VH / 2];
  function zoomAt(px, py, f) {
    const [wx, wy] = toWorld(px, py);
    const k = clampK(cam.k * f);
    cam.k = k; cam.x = wx - (px - VW / 2) / k; cam.y = wy - (py - VH / 2) / k;
    camAnim = null; dirty = true;
  }

  // ------------------------------------------------------------------ focus
  /** Which books are lit right now, or null for all of them. */
  function litSet() {
    const f = focusBook();
    if (f >= 0) return new Set([f, ...nodes[f].nb]);
    if (hoverGroup || (sel && sel.kind === 'group')) return new Set((hoverGroup || sel.g).members);
    if (lit.size) {
      const s = new Set();
      nodes.forEach((n) => { if (n.b.th.some((t) => lit.has(t))) s.add(n.i); });
      return s;
    }
    return null;
  }
  const focusBook = () => (hover >= 0 ? hover : sel && sel.kind === 'book' ? sel.i : -1);

  // ------------------------------------------------------------------ drawing
  function resize() {
    const r = stage.getBoundingClientRect();
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    VW = Math.max(1, r.width); VH = Math.max(1, r.height);
    canvas.width = Math.round(VW * DPR); canvas.height = Math.round(VH * DPR);
    canvas.style.width = VW + 'px'; canvas.style.height = VH + 'px';
    dirty = true;
  }

  function wantFull(n) {
    if (n.b.c < 0 || full.has(n.b.id) || fullPending >= 6) return;
    const img = new Image();
    img.decoding = 'async';
    fullPending++;
    img.onload = () => { fullPending--; img._ok = true; dirty = true; };
    img.onerror = () => { fullPending--; };
    img.src = '/covers/' + n.b.id + '.jpg';
    full.set(n.b.id, img);
  }

  function drawCover(n, alpha) {
    const k = cam.k, w = BW * k;
    const x = n.x - BW / 2, y = n.y - BH / 2;
    ctx.globalAlpha = alpha;
    const col = colorOf(primary(n.b));
    if (w < 5) { ctx.fillStyle = col; ctx.fillRect(x, y, BW, BH); return; }
    const big = full.get(n.b.id);
    if (w > FULL_AT) wantFull(n);
    if (big && big._ok) ctx.drawImage(big, x, y, BW, BH);
    else if (atlas && n.b.c >= 0) {
      const A = D.atlas, c = n.b.c;
      ctx.drawImage(atlas, (c % A.cols) * A.w, Math.floor(c / A.cols) * A.h, A.w, A.h, x, y, BW, BH);
    } else {
      ctx.fillStyle = col; ctx.fillRect(x, y, BW, BH);
      if (w > 34) {
        ctx.fillStyle = '#fff'; ctx.font = '600 5.2px Inter, system-ui, sans-serif'; ctx.textBaseline = 'top';
        wrap(n.b.t, x + 3, y + 4, BW - 6, 6.4, 6);
      }
    }
    // a theme stripe under every cover, so colour still reads in the author and year views
    ctx.fillStyle = col; ctx.fillRect(x, y + BH + 1.5, BW, 2.6);
  }
  function wrap(text, x, y, maxW, lh, maxLines) {
    const words = String(text).split(/\s+/); let line = '', n = 0;
    for (const w of words) {
      const t = line ? line + ' ' + w : w;
      if (ctx.measureText(t).width > maxW && line) { ctx.fillText(line, x, y + n * lh); line = w; if (++n >= maxLines) return; } else line = t;
    }
    if (line) ctx.fillText(line, x, y + n * lh);
  }

  function curve(a, b, bend) {
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    const dx = b.x - a.x, dy = b.y - a.y;
    ctx.moveTo(a.x, a.y);
    ctx.quadraticCurveTo(mx - dy * bend, my + dx * bend, b.x, b.y);
  }

  function draw() {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.fillStyle = pal.card; ctx.fillRect(0, 0, VW, VH);
    if (!D) return;
    const k = cam.k;
    ctx.setTransform(DPR * k, 0, 0, DPR * k, DPR * (VW / 2 - cam.x * k), DPR * (VH / 2 - cam.y * k));
    const L = litSet();
    const selG = hoverGroup || (sel && sel.kind === 'group' ? sel.g : null);

    // cluster grounds
    for (const g of groups) {
      if (g.floating) continue;
      const on = !selG || selG === g;
      ctx.globalAlpha = on ? (selG === g ? 0.16 : 0.07) : 0.03;
      ctx.fillStyle = g.kind === 'theme' ? g.color : pal.muted;
      ctx.beginPath();
      if (g.box) { const [w, h] = g.box; roundRect(g.cx - w / 2 - 14, (g.top ? g.cy - CH / 2 : g.cy - h / 2) - 14, w + 28, h + 28, 18); }
      else ctx.arc(g.cx, g.cy, g.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // group-to-group threads: how the themes (or authors) lean on each other
    const L0 = getLayout(mode);
    if (!showAll && focusBook() < 0 && L0.glinks.length && (mode === 'themes' || mode === 'authors')) {
      const max = Math.max(...L0.glinks.map((l) => l.n));
      for (const l of L0.glinks) {
        const a = groups[l.a], b = groups[l.b];
        if (!a || !b || a.kind === 'field' || b.kind === 'field') continue;
        const touches = selG && (selG === a || selG === b);
        if (selG && !touches) continue;
        if (!selG && mode === 'authors' && l.n < 1) continue;
        ctx.globalAlpha = touches ? 0.55 : 0.13;
        ctx.strokeStyle = touches ? (selG === a ? b.color : a.color) : pal.ink;
        ctx.lineWidth = (1.5 + 16 * (l.n / max)) / (mode === 'themes' ? 1 : 1.6);
        ctx.beginPath(); curve({ x: a.cx, y: a.cy }, { x: b.cx, y: b.cy }, 0.12); ctx.stroke();
      }
    }

    // book-to-book links
    const fb = focusBook();
    if (showAll || mode === 'web') {
      ctx.globalAlpha = showAll ? 0.14 : 0.07; ctx.strokeStyle = pal.ink; ctx.lineWidth = 0.7 / Math.max(0.6, k);
      ctx.beginPath();
      for (const [i, j] of links) { if (L && !(L.has(i) && L.has(j))) continue; ctx.moveTo(nodes[i].x, nodes[i].y); ctx.lineTo(nodes[j].x, nodes[j].y); }
      ctx.stroke();
    }
    if (fb >= 0) {
      const a = nodes[fb];
      ctx.lineWidth = 2.2 / Math.max(0.5, k);
      for (const j of a.nb) {
        ctx.globalAlpha = 0.75; ctx.strokeStyle = colorOf(primary(nodes[j].b));
        ctx.beginPath(); curve(a, nodes[j], 0.18); ctx.stroke();
      }
    }

    // covers (culled to the viewport)
    const [vx0, vy0] = toWorld(-BW * k, -BH * k), [vx1, vy1] = toWorld(VW + BW * k, VH + BH * k);
    const order = [];
    for (const n of nodes) {
      if (n.x < vx0 || n.x > vx1 || n.y < vy0 || n.y > vy1) continue;
      if (L && L.has(n.i)) order.push(n); else drawCover(n, L ? 0.14 : 1);
    }
    for (const n of order) drawCover(n, 1);
    // outline the focus
    const outline = (i, w) => { const n = nodes[i]; ctx.globalAlpha = 1; ctx.strokeStyle = pal.accent; ctx.lineWidth = w / k; ctx.strokeRect(n.x - BW / 2 - 2 / k, n.y - BH / 2 - 2 / k, BW + 4 / k, BH + 4 / k); };
    if (sel && sel.kind === 'book') outline(sel.i, 3);
    if (hover >= 0 && !(sel && sel.kind === 'book' && sel.i === hover)) outline(hover, 2);
    ctx.globalAlpha = 1;

    // labels, in screen space so they stay readable at any zoom
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    labelBoxes = [];
    const taken = [];
    const sorted = groups.slice().sort((a, b) => b.members.length - a.members.length);
    for (const g of sorted) {
      const sr = (g.box ? Math.max(g.box[0], g.box[1]) / 2 : g.r) * k;
      if (g.kind === 'author' && sr < 34 && g.members.length < 4 && selG !== g) continue;
      let lx, ly;
      if (g.floating) [lx, ly] = toScreen(g.cx, g.cy);
      else if (g.top || g.box) [lx, ly] = toScreen(g.cx, (g.top ? g.cy - CH / 2 : g.cy - g.box[1] / 2) - 14);
      else [lx, ly] = toScreen(g.cx, g.cy - g.r);
      if (lx < -200 || lx > VW + 200 || ly < -40 || ly > VH + 40) continue;
      const big = g.kind === 'theme' || g.kind === 'year' || g.kind === 'field';
      const label = g.label + (g.sub && (big || sr > 60) ? '  ' + g.sub : '');
      const narrow = VW <= 760;
      ctx.font = (big ? (narrow ? '700 11.5px' : '700 13px') : (narrow ? '600 10.5px' : '600 11.5px')) + ' Inter, system-ui, sans-serif';
      const tw = ctx.measureText(label).width, h = big ? (narrow ? 21 : 24) : (narrow ? 19 : 21), w = tw + (narrow ? 14 : 20);
      lx = Math.max(w / 2 + 4, Math.min(VW - w / 2 - 4, lx));   // keep the pill on screen
      const hits = (bx) => taken.some((b) => b.x < bx.x + bx.w && bx.x < b.x + b.w && b.y < bx.y + bx.h && bx.y < b.y + b.h);
      let box = { x: lx - w / 2, y: ly - h / 2, w, h, g };
      if (hits(box) && !g.box && !g.floating) {
        // top slot taken: try the bottom edge of the cluster before giving up on the label
        const [, by] = toScreen(g.cx, g.cy + g.r);
        ly = by; box = { x: lx - w / 2, y: ly - h / 2, w, h, g };
      }
      if (hits(box)) continue;
      taken.push(box);
      const on = !selG || selG === g || (L && g.members.some((i) => L.has(i)));
      ctx.globalAlpha = on ? 1 : 0.45;
      ctx.fillStyle = selG === g ? g.color : pal.card;
      ctx.strokeStyle = g.kind === 'theme' ? g.color : pal.line;
      ctx.lineWidth = 1.5;
      ctx.beginPath(); roundRect(box.x, box.y, w, h, h / 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = selG === g ? '#fff' : pal.ink; ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
      ctx.fillText(label, lx, ly + 0.5);
      ctx.textAlign = 'left';
      labelBoxes.push(box);
    }
    ctx.globalAlpha = 1;
  }
  function roundRect(x, y, w, h, r) {
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  function frame() {
    const t = now();
    if (moveAnim) {
      const p = Math.min(1, (t - moveAnim.t0) / moveAnim.dur), e = ease(p);
      nodes.forEach((n) => { n.x = n.sx + (n.tx - n.sx) * e; n.y = n.sy + (n.ty - n.sy) * e; });
      if (p >= 1) moveAnim = null;
      dirty = true;
    }
    if (camAnim) {
      const p = Math.min(1, (t - camAnim.t0) / camAnim.dur), e = ease(p);
      const { from, to } = camAnim;
      // zoom in log space so the fly feels even
      cam.k = Math.exp(Math.log(from.k) + (Math.log(to.k) - Math.log(from.k)) * e);
      cam.x = from.x + (to.x - from.x) * e; cam.y = from.y + (to.y - from.y) * e;
      if (p >= 1) camAnim = null;
      dirty = true;
    }
    if (dirty) { dirty = false; draw(); }
    requestAnimationFrame(frame);
  }

  // ------------------------------------------------------------------ hit testing
  function bookAt(px, py) {
    const [x, y] = toWorld(px, py);
    const L = litSet();
    let best = -1;
    for (const n of nodes) {
      if (Math.abs(x - n.x) <= BW / 2 + 1 && Math.abs(y - n.y) <= BH / 2 + 1) {
        best = n.i;
        if (!L || L.has(n.i)) return n.i;   // prefer a lit cover over a dimmed one beneath it
      }
    }
    return best;
  }
  const labelAt = (px, py) => { for (let i = labelBoxes.length - 1; i >= 0; i--) { const b = labelBoxes[i]; if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) return b.g; } return null; };

  // ------------------------------------------------------------------ selection + panel
  function selectBook(i, fly) {
    sel = { kind: 'book', i }; hoverGroup = null;
    if (fly) { const n = nodes[i]; flyTo(n.tx, n.ty, Math.max(cam.k, 1.6)); }
    renderPanel(); writeHash(); dirty = true;
  }
  function selectGroup(g, fly) {
    sel = { kind: 'group', g }; hoverGroup = null;
    if (fly) fitBox(bounds(g.members.map((i) => [nodes[i].tx, nodes[i].ty])), true, 1.8);
    renderPanel(); writeHash(); dirty = true;
  }
  function clearSel() { sel = null; renderPanel(); writeHash(); dirty = true; }

  function bookBtn(i, sub) {
    const b = nodes[i].b;
    return `<button type="button" class="smap-li" data-book="${i}"><i style="background:${colorOf(primary(b))}"></i><span>${escH(b.t)}</span><em>${escH(sub ? sub(b) : b.aa || b.a)}</em></button>`;
  }
  function countList(entries, attr, label) {
    return entries.map(([key, n, color]) => `<button type="button" class="smap-li" data-${attr}="${escH(key)}"><i style="background:${color}"></i><span>${escH(label(key))}</span><em>${n}</em></button>`).join('');
  }
  function linkedBy(members, keyOf, exclude) {
    const m = new Map(), set = new Set(members);
    for (const i of members) for (const j of nodes[i].nb) {
      if (set.has(j)) continue;
      const key = keyOf(nodes[j].b);
      if (key === exclude) continue;
      m.set(key, (m.get(key) || 0) + 1);
    }
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }

  function renderPanel() {
    if (!sel) { panel.hidden = true; panel.innerHTML = ''; return; }
    let h = '<button type="button" class="smap-x" data-close aria-label="Close">&times;</button>';
    if (sel.kind === 'book') {
      const n = nodes[sel.i], b = n.b;
      const cover = b.c >= 0 ? `<img class="smap-cover" src="/covers/${encodeURIComponent(b.id)}.jpg" alt="" loading="lazy">` : '';
      const authorCount = D.authors.get(b.a).length;
      h += `<div class="smap-book">${cover}<div><h3>${escH(b.t)}</h3>
        <p class="smap-by">${authorCount > 1 ? `<button type="button" class="smap-link" data-author="${escH(b.a)}">${escH(b.a)}</button> <span>&middot; ${authorCount} on the shelf</span>` : escH(b.aa || b.a)}</p>
        <p class="smap-tags">${b.th.map((t) => `<button type="button" class="smap-tag" data-theme="${escH(t)}" style="--tc:${colorOf(t)}">${escH(nameOf(t))}</button>`).join('')}${b.y ? `<span class="smap-yr">Read ${escH(b.y)}</span>` : ''}</p>
        <a class="smap-open" href="/book/${encodeURIComponent(b.s)}">Open the book page &rarr;</a></div></div>`;
      const nb = n.nb.slice().sort((x, y) => nodes[y].nb.length - nodes[x].nb.length);
      h += `<h4>${nb.length ? nb.length + ' connection' + (nb.length === 1 ? '' : 's') : 'No connections yet'}</h4><div class="smap-list">${nb.map((i) => bookBtn(i)).join('')}</div>`;
    } else {
      const g = sel.g, m = g.members;
      const themeCounts = () => { const c = new Map(); m.forEach((i) => nodes[i].b.th.forEach((t) => c.set(t, (c.get(t) || 0) + 1))); return [...c.entries()].sort((a, b) => b[1] - a[1]); };
      if (g.kind === 'theme') {
        const meta = D.themes.find((t) => t.source === g.key);
        h += `<div class="smap-ghead" style="--tc:${g.color}"><h3>${escH(g.label)}</h3><p>${m.length} books${mode === 'web' ? '' : ' with this as their main theme'}</p>${meta ? `<a class="smap-open" href="/themes/${meta.slug}">Theme page &rarr;</a>` : ''}</div>`;
        const lt = linkedBy(m, primary, g.key).slice(0, 8);
        if (lt.length) h += `<h4>Links out to</h4><div class="smap-list">${countList(lt.map(([t, n]) => [t, n, colorOf(t)]), 'theme', nameOf)}</div>`;
        const au = new Map(); m.forEach((i) => { const a = nodes[i].b.a; if (D.authors.get(a).length > 1) au.set(a, (au.get(a) || 0) + 1); });
        const top = [...au.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
        if (top.length) h += `<h4>Authors read more than once</h4><div class="smap-list">${countList(top.map(([a, n]) => [a, n, g.color]), 'author', (x) => x)}</div>`;
      } else if (g.kind === 'author') {
        const ap = D.authorPages && D.authorPages[g.key];
        h += `<div class="smap-ghead" style="--tc:${g.color}"><h3>${escH(g.label)}</h3><p>${m.length} books on the shelf</p>${ap ? `<a class="smap-open" href="${escH(ap)}">Author page &rarr;</a>` : ''}</div>`;
        h += `<div class="smap-list">${m.map((i) => bookBtn(i, (b) => b.y)).join('')}</div>`;
        h += `<h4>Themes</h4><p class="smap-tags">${themeCounts().map(([t, n]) => `<button type="button" class="smap-tag" data-theme="${escH(t)}" style="--tc:${colorOf(t)}">${escH(nameOf(t))} ${n}</button>`).join('')}</p>`;
        const la = linkedBy(m, (b) => b.a, g.key).slice(0, 8);
        if (la.length) h += `<h4>Linked to books by</h4><div class="smap-list">${countList(la.map(([a, n]) => [a, n, pal.muted]), 'author', (x) => x + (D.authors.get(x).length > 1 ? '' : ''))}</div>`;
      } else {
        const yr = g.kind === 'year' && /^\d{4}$/.test(g.key) && typeof YEAR_FLOOR !== 'undefined' && g.key >= YEAR_FLOOR;
        h += `<div class="smap-ghead"><h3>${escH(g.label)}</h3><p>${escH(g.sub || m.length + ' books')}</p>${yr ? `<a class="smap-open" href="/${g.key}">The ${g.key} page &rarr;</a>` : ''}</div>`;
        h += `<h4>Themes</h4><p class="smap-tags">${themeCounts().map(([t, n]) => `<button type="button" class="smap-tag" data-theme="${escH(t)}" style="--tc:${colorOf(t)}">${escH(nameOf(t))} ${n}</button>`).join('')}</p>`;
        if (m.length <= 60) h += `<div class="smap-list">${m.map((i) => bookBtn(i)).join('')}</div>`;
      }
    }
    panel.innerHTML = h;
    panel.hidden = false;
    panel.scrollTop = 0;
  }

  panel.addEventListener('click', (e) => {
    const t = e.target.closest('button'); if (!t) return;
    if (t.hasAttribute('data-close')) return clearSel();
    if (t.dataset.book !== undefined) return selectBook(+t.dataset.book, true);
    if (t.dataset.author !== undefined) return goAuthor(t.dataset.author);
    if (t.dataset.theme !== undefined) return goTheme(t.dataset.theme);
  });
  function goAuthor(a) {
    if ((D.authors.get(a) || []).length < 2) { selectBook(D.authors.get(a)[0], true); return; }
    if (mode !== 'authors') setMode('authors', { keepCam: true });
    const g = groups.find((x) => x.kind === 'author' && x.key === a);
    if (g) selectGroup(g, true);
  }
  function goTheme(t) {
    if (mode !== 'themes' && mode !== 'web') setMode('themes', { keepCam: true });
    const g = groups.find((x) => x.kind === 'theme' && x.key === t);
    if (g) selectGroup(g, true);
  }

  // ------------------------------------------------------------------ URL state
  function writeHash() {
    const p = new URLSearchParams();
    if (mode !== 'themes') p.set('by', mode === 'web' ? 'links' : mode);
    if (sel && sel.kind === 'book') p.set('book', nodes[sel.i].b.s);
    else if (sel && sel.kind === 'group' && sel.g.kind === 'author') p.set('author', sel.g.key);
    else if (sel && sel.kind === 'group' && sel.g.kind === 'theme') { const m = D.themes.find((t) => t.source === sel.g.key); if (m) p.set('theme', m.slug); }
    const s = p.toString();
    history.replaceState(null, '', s ? '#' + s : location.pathname);
  }
  function readHash() {
    const p = new URLSearchParams(location.hash.slice(1));
    const by = p.get('by') === 'links' ? 'web' : p.get('by');
    setMode(builders[by] ? by : 'themes', { animate: false });
    const slug = p.get('book'), author = p.get('author'), theme = p.get('theme');
    if (slug) { const n = nodes.find((x) => x.b.s === slug); if (n) { selectBook(n.i, false); cam.x = n.tx; cam.y = n.ty; cam.k = 1.6; } }
    else if (author) goAuthor(author);
    else if (theme) { const t = D.themes.find((x) => x.slug === theme); if (t) goTheme(t.source); }
  }

  // ------------------------------------------------------------------ input
  const ptrs = new Map();
  let drag = null, pinch = null;
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    ptrs.set(e.pointerId, [e.offsetX, e.offsetY]);
    if (ptrs.size === 1) drag = { x: e.offsetX, y: e.offsetY, cx: cam.x, cy: cam.y, moved: false };
    if (ptrs.size === 2) {
      const [a, b] = [...ptrs.values()];
      pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), k: cam.k };
      drag = null;
    }
    camAnim = null;
  });
  canvas.addEventListener('pointermove', (e) => {
    if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, [e.offsetX, e.offsetY]);
    if (pinch && ptrs.size === 2) {
      const [a, b] = [...ptrs.values()];
      const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      zoomAt((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (pinch.k * d / pinch.d) / cam.k);
      return;
    }
    if (drag) {
      const dx = e.offsetX - drag.x, dy = e.offsetY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) > 4) { drag.moved = true; stage.classList.add('grabbing'); hideTip(); }
      if (drag.moved) { cam.x = drag.cx - dx / cam.k; cam.y = drag.cy - dy / cam.k; dirty = true; }
      return;
    }
    if (e.pointerType !== 'mouse') return;
    const g = labelAt(e.offsetX, e.offsetY);
    const i = g ? -1 : bookAt(e.offsetX, e.offsetY);
    if (i !== hover || g !== hoverGroup) { hover = i; hoverGroup = g; dirty = true; }
    canvas.style.cursor = g || i >= 0 ? 'pointer' : 'grab';
    if (i >= 0) showTip(i, e.offsetX, e.offsetY); else hideTip();
  });
  function endPtr(e) {
    ptrs.delete(e.pointerId);
    if (ptrs.size < 2) pinch = null;
    if (drag && !drag.moved && e.type === 'pointerup') {
      const g = labelAt(e.offsetX, e.offsetY);
      if (g) selectGroup(g, true);
      else {
        const i = bookAt(e.offsetX, e.offsetY);
        if (i >= 0) selectBook(i, e.pointerType !== 'mouse'); else if (sel) clearSel();
      }
    }
    drag = null; stage.classList.remove('grabbing');
  }
  canvas.addEventListener('pointerup', endPtr);
  canvas.addEventListener('pointercancel', endPtr);
  canvas.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && !drag) { hover = -1; hoverGroup = null; hideTip(); dirty = true; } });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
    zoomAt(e.offsetX, e.offsetY, Math.exp(-dy * (e.ctrlKey ? 0.01 : 0.0016)));
  }, { passive: false });
  canvas.addEventListener('dblclick', (e) => { const [x, y] = toWorld(e.offsetX, e.offsetY); flyTo(x, y, cam.k * 2.2, false); });
  canvas.tabIndex = 0;
  canvas.addEventListener('keydown', (e) => {
    const step = 80 / cam.k;
    const act = { ArrowLeft: () => (cam.x -= step), ArrowRight: () => (cam.x += step), ArrowUp: () => (cam.y -= step), ArrowDown: () => (cam.y += step),
      '+': () => zoomAt(VW / 2, VH / 2, 1.3), '=': () => zoomAt(VW / 2, VH / 2, 1.3), '-': () => zoomAt(VW / 2, VH / 2, 1 / 1.3), Escape: clearSel }[e.key];
    if (act) { e.preventDefault(); act(); dirty = true; }
  });

  function showTip(i, x, y) {
    const b = nodes[i].b, nb = nodes[i].nb.length;
    tip.innerHTML = `<strong>${escH(b.t)}</strong><span>${escH(b.aa || b.a)}</span><span class="smap-tip-k">${b.th.map((t) => escH(nameOf(t))).join(' &middot; ')}${nb ? ` &middot; ${nb} link${nb === 1 ? '' : 's'}` : ''}</span>`;
    tip.hidden = false;
    const r = tip.getBoundingClientRect();
    tip.style.left = Math.min(VW - r.width - 8, x + 14) + 'px';
    tip.style.top = Math.min(VH - r.height - 8, y + 14) + 'px';
  }
  function hideTip() { tip.hidden = true; }

  root.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => { if (D && b.dataset.mode !== mode) setMode(b.dataset.mode); }));
  document.getElementById('smapFit').addEventListener('click', () => fit(true));
  document.getElementById('smapIn').addEventListener('click', () => { const s = { ...cam }; flyTo(s.x, s.y, s.k * 1.6, false); });
  document.getElementById('smapOut').addEventListener('click', () => { const s = { ...cam }; flyTo(s.x, s.y, s.k / 1.6, false); });
  // The chips under the map and the line above them follow the grouping (26 Dec 2026, Alex):
  // themes light up in Themes, authors in Authors, the most-linked books in Links, years in Years.
  const keyEl = document.getElementById('smapKey'), hintEl = document.getElementById('smapHint');
  const HINTS = {
    themes: '<b>Each island is a theme.</b> Hover a cover to see what it links to, or pick a theme below to light it up.',
    authors: '<b>Each cluster is one author</b>, in the order I read them. Writers I\u2019ve read once share the block on the right, grouped by theme. Pick an author below to jump there.',
    web: '<b>Books sit near the books they link to.</b> The tighter the knot, the more the ideas overlap. Pick one of the most-linked books below to see its links.',
    years: '<b>One column per year</b>, latest finish at the top. Pick a year below to jump there.',
  };
  const chip = (attrs, color, label, n) => `<button type="button" class="smap-chip" ${attrs} style="--tc:${color}"><i aria-hidden="true"></i>${escH(label)}${n != null ? ` <small>${n}</small>` : ''}</button>`;
  function renderKey() {
    if (!keyEl || !D) return;
    lit.clear(); root.classList.remove('filtering');
    let h = '';
    if (mode === 'themes') {
      h = D.themes.map((t) => chip(`data-theme="${escH(t.source)}"`, colorOf(t.source), nameOf(t.source))).join('');
    } else if (mode === 'authors') {
      h = [...D.authors].filter(([, l]) => l.length > 1).sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0])).slice(0, 14)
        .map(([a, l]) => chip(`data-author="${escH(a)}"`, colorOf(primary(nodes[l[0]].b)), a, l.length)).join('');
    } else if (mode === 'web') {
      h = nodes.slice().sort((a, b) => b.nb.length - a.nb.length).slice(0, 12)
        .map((n) => chip(`data-book="${n.i}"`, colorOf(primary(n.b)), n.b.t, n.nb.length)).join('');
    } else {
      h = groups.filter((g) => g.kind === 'year').slice().sort((a, b) => String(b.key).localeCompare(String(a.key)))
        .map((g) => chip(`data-year="${escH(g.key)}"`, 'var(--accent)', g.label, g.members.length)).join('');
    }
    keyEl.innerHTML = h;
    if (hintEl) hintEl.innerHTML = HINTS[mode] || '';
  }
  keyEl && keyEl.addEventListener('click', (e) => {
    const c = e.target.closest('.smap-chip'); if (!c) return;
    if (c.dataset.theme !== undefined) {
      const t = c.dataset.theme;
      if (lit.has(t)) lit.delete(t); else lit.add(t);
      c.classList.toggle('on', lit.has(t));
      root.classList.toggle('filtering', lit.size > 0);
      dirty = true;
    } else if (c.dataset.author !== undefined) goAuthor(c.dataset.author);
    else if (c.dataset.book !== undefined) selectBook(+c.dataset.book, true);
    else if (c.dataset.year !== undefined) { const g = groups.find((x) => x.kind === 'year' && String(x.key) === c.dataset.year); if (g) selectGroup(g, true); }
  });

  const search = document.getElementById('smapSearch');
  const choices = new Map();
  function fillSearch() {
    const dl = document.getElementById('smapList');
    const opts = [];
    for (const [a, list] of D.authors) if (list.length > 1) { const v = `${a} (author, ${list.length} books)`; choices.set(v, () => goAuthor(a)); opts.push(v); }
    nodes.forEach((n) => { const v = `${n.b.t} — ${n.b.aa || n.b.a}`; choices.set(v, () => selectBook(n.i, true)); opts.push(v); });
    opts.sort((a, b) => a.localeCompare(b));
    dl.innerHTML = opts.map((v) => `<option value="${escH(v)}"></option>`).join('');
  }
  function runSearch() {
    const v = search.value.trim(); if (!v) return;
    let f = choices.get(v);
    if (!f) {
      const q = v.toLowerCase();
      const hit = [...choices.keys()].find((k) => k.toLowerCase().startsWith(q)) || [...choices.keys()].find((k) => k.toLowerCase().includes(q));
      f = hit && choices.get(hit);
    }
    if (f) { f(); search.blur(); }
  }
  search.addEventListener('change', runSearch);
  search.addEventListener('keydown', (e) => { if (e.key === 'Enter') runSearch(); });

  window.addEventListener('resize', () => { resize(); });
  window.addEventListener('hashchange', () => { if (D) readHash(); });
  window.addEventListener('themechange', () => { readPalette(); dirty = true; });

  // ------------------------------------------------------------------ boot
  if (matchMedia('(pointer: coarse)').matches) {
    const ctl = document.getElementById('smapCtl');
    if (ctl) ctl.textContent = 'Drag to move · pinch to zoom · tap anything to open it';
  }
  readPalette();
  resize();
  requestAnimationFrame(frame);
  fetch(root.dataset.src).then((r) => r.json()).then((data) => {
    prepare(data);
    const img = new Image();
    img.onload = () => { atlas = img; dirty = true; };
    img.src = data.atlas.url;
    fillSearch();
    readHash();
    // The web layout is a force simulation (~0.1–0.4s on a phone). Build every layout in idle
    // time after first paint, one per idle slot, so tapping a mode button never stalls.
    const idle = window.requestIdleCallback || ((f) => setTimeout(f, 200));
    const queue = ['authors', 'years', 'web'].filter((m) => !layouts[m]);
    const next = () => {
      const m = queue[0]; if (!m) return;
      if (layouts[m]) queue.shift();
      else if (m !== 'web') { layouts[m] = builders[m](); queue.shift(); }
      else if (webStep(30)) { layouts.web = layoutWeb(); queue.shift(); }   // ~30 iterations a slice
      idle(next);
    };
    idle(next);
    loading.hidden = true;
  }).catch(() => { loading.textContent = 'The map could not load. Every book is in the library.'; });
})();
