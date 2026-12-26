/* Analytics explorer (Dec 2026), the top of /analytics.
   26 Dec 2026 (Alex): by-year views start at YEAR_FLOOR (2021) like the rest of the site;
   "Time between finishes" is now "Reading velocity"; each card's h3 states its finding.
   One filter state (theme + year) drives four views: KPI cards, a scatter of every book
   (read date × length, or × age of the book when read), theme mix by year, and the
   distribution of days between finishes. Hover shows a cover card; click opens the book.
   Plain SVG, no library. */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const el = $('#axRows');
  if (!el) return;
  let rows;
  try { rows = JSON.parse(el.textContent); } catch (e) { return; }
  // [title, author, href, id, hasCover, dateRead, pages, theme, colour, yearPub, themes[]]
  const D = (s) => { const m = /^(\d{4})\/(\d{2})\/(\d{2})/.exec(s); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };
  const books = rows.map((r) => ({ t: r[0], a: r[1], href: r[2], id: r[3], cov: r[4], d: D(r[5]), ds: r[5], p: r[6], th: r[7], c: r[8], yp: r[9], ths: r[10] }))
    .filter((b) => b.d && b.d.getFullYear() >= +(typeof YEAR_FLOOR !== 'undefined' ? YEAR_FLOOR : 2021)).sort((a, b) => a.d - b.d);
  const years = [...new Set(books.map((b) => b.d.getFullYear()))].sort();
  const state = { th: '', yr: '', y: 'pages' };
  const NS = 'http://www.w3.org/2000/svg';
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const fmt = (n) => n.toLocaleString('en-US');
  const find = (id, html) => { const e = document.getElementById(id); if (e) e.innerHTML = html; };
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();

  const sel = $('#axYear');
  years.slice().reverse().forEach((y) => { const o = document.createElement('option'); o.value = y; o.textContent = y; sel.appendChild(o); });
  sel.addEventListener('change', () => { state.yr = sel.value; render(); });
  $('.ax-filters').addEventListener('click', (e) => {
    const b = e.target.closest('.ax-chip'); if (!b) return;
    state.th = state.th === b.dataset.th ? '' : b.dataset.th; render();
  });
  $('#axY').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    state.y = b.dataset.v; $$('#axY button').forEach((x) => x.classList.toggle('on', x === b)); render();
  });

  const inYear = (b) => !state.yr || b.d.getFullYear() === +state.yr;
  const inTheme = (b) => !state.th || b.ths.includes(state.th);

  /* tooltip */
  const tip = $('#axTip');
  const showTip = (b, x, y) => {
    tip.innerHTML = `${b.cov ? `<img src="/covers/${esc(b.id)}.jpg" alt="" width="46" height="69">` : ''}<span><b>${esc(b.t)}</b><em>${esc(b.a)}</em><small>Finished ${MON[b.d.getMonth()]} ${b.d.getDate()}, ${b.d.getFullYear()}${b.p ? ` · ${fmt(b.p)} pages` : ''}${b.yp ? ` · published ${b.yp}` : ''}</small></span>`;
    tip.hidden = false;
    const w = tip.offsetWidth, h = tip.offsetHeight;
    tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, x + 14)) + 'px';
    tip.style.top = Math.max(8, y - h - 12) + 'px';
  };
  const hideTip = () => { tip.hidden = true; };
  const txtTip = (html, x, y) => { tip.innerHTML = `<span>${html}</span>`; tip.hidden = false; tip.style.left = Math.min(innerWidth - tip.offsetWidth - 8, x + 14) + 'px'; tip.style.top = (y - tip.offsetHeight - 12) + 'px'; };
  addEventListener('scroll', hideTip, { passive: true });

  const svg = (w, h) => { const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', `0 0 ${w} ${h}`); s.setAttribute('width', '100%'); return s; };
  const node = (tag, attrs, parent) => { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); if (parent) parent.appendChild(n); return n; };

  function kpis(list) {
    const pages = list.reduce((n, b) => n + b.p, 0);
    const span = list.length > 1 ? (list[list.length - 1].d - list[0].d) / 864e5 : 0;
    const gaps = list.slice(1).map((b, i) => (b.d - list[i].d) / 864e5).sort((a, b) => a - b);
    const med = gaps.length ? gaps[Math.floor(gaps.length / 2)] : 0;
    const withP = list.filter((b) => b.p);
    const avgP = withP.length ? Math.round(withP.reduce((n, b) => n + b.p, 0) / withP.length) : 0;
    const ages = list.filter((b) => b.yp).map((b) => b.d.getFullYear() - b.yp).sort((a, b) => a - b);
    const medAge = ages.length ? ages[Math.floor(ages.length / 2)] : 0;
    const perMonth = span ? (list.length / (span / 30.44)).toFixed(1) : list.length;
    const card = (v, l) => `<div><b>${v}</b><span>${l}</span></div>`;
    find('axScatterFind', list.length ? `${fmt(list.length)} books ${state.th ? 'in ' + esc(state.th) + ' ' : ''}${state.yr ? 'in ' + state.yr : 'since ' + years[0]}, averaging ${avgP ? fmt(avgP) : '–'} pages and ${medAge} years old when read` : 'No books in this selection');
    $('#axKpis').innerHTML = card(fmt(list.length), 'books') + card(fmt(pages), 'pages') + card(perMonth, 'books a month')
      + card(med ? Math.round(med) + 'd' : '–', 'reading velocity: days per book') + card(avgP ? fmt(avgP) : '–', 'average length') + card(medAge + 'y', 'typical age of a book when I read it');
  }

  function scatter(list, all) {
    const box = $('#axScatter'); box.innerHTML = '';
    const W = 1000, H = 340, L = 48, R = 12, T = 12, B = 28;
    const s = svg(W, H); box.appendChild(s);
    const pool = all.filter(inYear);
    if (!pool.length) return;
    const t0 = +pool[0].d, t1 = +pool[pool.length - 1].d || t0 + 1;
    const yv = (b) => (state.y === 'pages' ? b.p : b.yp ? b.d.getFullYear() - b.yp : null);
    const vals = pool.map(yv).filter((v) => v != null && v > 0);
    const ymax = Math.min(Math.max(...vals, 1), state.y === 'pages' ? 1000 : 80);
    const X = (d) => L + (W - L - R) * ((+d - t0) / Math.max(1, t1 - t0));
    const Y = (v) => H - B - (H - B - T) * (Math.min(v, ymax) / ymax);
    const ink = css('--line') || '#ddd', mut = css('--muted') || '#888';
    for (let k = 0; k <= 4; k++) {
      const v = Math.round(ymax * k / 4), y = Y(v);
      node('line', { x1: L, x2: W - R, y1: y, y2: y, stroke: ink, 'stroke-width': 1 }, s);
      const t = node('text', { x: L - 8, y: y + 4, 'text-anchor': 'end', 'font-size': 11, fill: mut }, s); t.textContent = state.y === 'pages' ? fmt(v) : v + 'y';
    }
    const ys = [...new Set(pool.map((b) => b.d.getFullYear()))];
    const showMonths = ys.length === 1;
    if (showMonths) { for (let m = 0; m < 12; m++) { const d = new Date(ys[0], m, 1); if (+d < t0 - 2e9) continue; const t = node('text', { x: X(Math.max(+d, t0)), y: H - 8, 'font-size': 11, fill: mut }, s); t.textContent = MON[m]; } } else ys.forEach((y) => { const d = new Date(y, 0, 1); const x = X(Math.max(+d, t0)); node('line', { x1: x, x2: x, y1: T, y2: H - B, stroke: ink, 'stroke-dasharray': '2 4' }, s); const t = node('text', { x: x + 4, y: H - 8, 'font-size': 11, fill: mut }, s); t.textContent = y; });
    const g = node('g', {}, s);
    pool.forEach((b, i) => {
      const v = yv(b); if (v == null || v <= 0) return;
      const on = inTheme(b);
      const c = node('circle', { cx: X(b.d), cy: Y(v), r: on ? 5.5 : 3.5, fill: on ? b.c : mut, 'fill-opacity': on ? 0.9 : 0.18, stroke: on ? '#fff' : 'none', 'stroke-width': 1, class: 'ax-dot' }, g);
      c.style.animationDelay = (i * 3) + 'ms';
      c.addEventListener('mouseenter', (e) => { c.setAttribute('r', 9); showTip(b, e.clientX, e.clientY); });
      c.addEventListener('mousemove', (e) => showTip(b, e.clientX, e.clientY));
      c.addEventListener('mouseleave', () => { c.setAttribute('r', on ? 5.5 : 3.5); hideTip(); });
      c.addEventListener('click', () => { location.href = b.href; });
      if (on) g.appendChild(c);
    });
  }

  function mix(all) {
    const box = $('#axMix'); box.innerHTML = '';
    const W = 520, H = 260, L = 40, T = 8, B = 24, bw = (W - L - 10) / years.length;
    const s = svg(W, H); box.appendChild(s);
    const mut = css('--muted') || '#888';
    years.forEach((y, i) => {
      const list = all.filter((b) => b.d.getFullYear() === y);
      const counts = new Map();
      list.forEach((b) => counts.set(b.th, { n: (counts.get(b.th)?.n || 0) + 1, c: b.c }));
      let acc = 0; const tot = list.length || 1;
      [...counts].sort((a, b) => b[1].n - a[1].n).forEach(([th, v]) => {
        const h = (H - T - B) * v.n / tot, x = L + i * bw + 4, yy = T + (H - T - B) * acc / tot;
        acc += v.n;
        const dim = (state.th && state.th !== th) || (state.yr && +state.yr !== y);
        const r = node('rect', { x, y: yy, width: bw - 8, height: Math.max(0, h - 1), fill: v.c, 'fill-opacity': dim ? 0.18 : 0.95, rx: 2, class: 'ax-band' }, s);
        r.addEventListener('mousemove', (e) => txtTip(`<b>${esc(th)}</b><small>${v.n} of ${list.length} books in ${y} (${Math.round(100 * v.n / tot)}%)</small>`, e.clientX, e.clientY));
        r.addEventListener('mouseleave', hideTip);
        r.addEventListener('click', () => { state.th = state.th === th ? '' : th; render(); });
      });
      const t = node('text', { x: L + i * bw + bw / 2, y: H - 6, 'text-anchor': 'middle', 'font-size': 11, fill: mut }, s); t.textContent = y;
    });
    {
      const share = (y, th) => { const l = all.filter((b) => b.d.getFullYear() === y); return l.length ? l.filter((b) => b.th === th).length / l.length : 0; };
      const a = years[0], z = years[years.length - 1];
      const ths = [...new Set(all.map((b) => b.th))];
      if (state.th) find('axMixFind', `${esc(state.th)}: ${Math.round(100 * share(a, state.th))}% of ${a}&rsquo;s books, ${Math.round(100 * share(z, state.th))}% of ${z}&rsquo;s`);
      else {
        const lead = ths.map((t) => [t, share(z, t)]).sort((p, q) => q[1] - p[1])[0];
        const mv = ths.map((t) => [t, share(z, t) - share(a, t)]).sort((p, q) => q[1] - p[1])[0];
        find('axMixFind', lead[0] === mv[0] ? `${esc(lead[0])} leads ${z} with ${Math.round(100 * lead[1])}%, and has grown the most since ${a}` : `${esc(lead[0])} leads ${z} with ${Math.round(100 * lead[1])}%; ${esc(mv[0])} grew most since ${a}`);
      }
    }
    ['100%', '50%', '0%'].forEach((l, k) => { const t = node('text', { x: L - 6, y: T + (H - T - B) * k / 2 + 4, 'text-anchor': 'end', 'font-size': 10, fill: mut }, s); t.textContent = l; });
  }

  function pace(list) {
    const box = $('#axPace'); box.innerHTML = '';
    const gaps = list.slice(1).map((b, i) => Math.round((b.d - list[i].d) / 864e5));
    const bins = [[0, 0, 'Same day'], [1, 3, '1–3'], [4, 7, '4–7'], [8, 14, '8–14'], [15, 30, '15–30'], [31, 60, '31–60'], [61, 1e9, '60+']];
    const counts = bins.map(([a, b]) => gaps.filter((g) => g >= a && g <= b).length);
    const W = 520, H = 260, T = 18, B = 40, max = Math.max(...counts, 1), bw = (W - 20) / bins.length;
    const s = svg(W, H); box.appendChild(s);
    const mut = css('--muted') || '#888';
    // fast (left) to slow (right): green, teal, blue, then amber for the long waits
    const VEL = ['#0f8f6b', '#1fa37a', '#3bb3a0', '#3a9ad0', '#3a6ea5', '#c98a1b', '#d0662a'];
    const n = gaps.length, wk = gaps.filter((g) => g <= 7).length, md = n ? gaps.slice().sort((p, q) => p - q)[Math.floor(n / 2)] : 0;
    find('axPaceFind', n ? `A book every ${md} day${md === 1 ? '' : 's'} at the median; ${Math.round(100 * wk / n)}% of finishes came within a week of the last` : 'Reading velocity');
    bins.forEach((bn, i) => {
      const h = (H - T - B) * counts[i] / max, x = 10 + i * bw;
      const r = node('rect', { x: x + 6, y: H - B - h, width: bw - 12, height: h, rx: 4, fill: VEL[i], 'fill-opacity': 0.92, class: 'ax-bar' }, s);
      r.style.animationDelay = (i * 60) + 'ms';
      r.addEventListener('mousemove', (e) => txtTip(`<b>${counts[i]} gap${counts[i] === 1 ? '' : 's'}</b><small>${bn[2]} ${i ? 'days' : ''} between finishes</small>`, e.clientX, e.clientY));
      r.addEventListener('mouseleave', hideTip);
      const n = node('text', { x: x + bw / 2, y: H - B - h - 6, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 700, fill: css('--ink') || '#111' }, s); n.textContent = counts[i] || '';
      const t = node('text', { x: x + bw / 2, y: H - B + 16, 'text-anchor': 'middle', 'font-size': 11, fill: mut }, s); t.textContent = bn[2];
    });
    const t = node('text', { x: W / 2, y: H - 6, 'text-anchor': 'middle', 'font-size': 11, fill: mut }, s); t.textContent = 'days';
  }

  function render() {
    $$('.ax-chip').forEach((b) => b.classList.toggle('on', b.dataset.th === state.th));
    sel.value = state.yr;
    const list = books.filter((b) => inYear(b) && inTheme(b));
    kpis(list);
    scatter(list, books);
    mix(books.filter(inTheme).length ? books : books);
    pace(list);
  }
  render();
  addEventListener('themechange', render);
})();
