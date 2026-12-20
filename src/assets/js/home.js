/* Home page behaviour (Dec 2026 redesign). Loaded after app.js on / only.
   - Books/Pages toggle on the stats card
   - Hero search hands off to the site search modal; "/" focuses it
   - Books by theme: weighted reshuffle on every load, Religion & Faith pinned last
   - More from my library: a truly random shelf from every read book with a cover; Shuffle re-picks
   - Surprise me: a random book, picked at click time
   - A year ago today: the read closest to exactly one year before the visitor's today
   - Phone rails loop endlessly (clones either side, scroll position wraps) */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const phone = window.matchMedia('(max-width: 640px)');
  let pool = [];
  try { pool = JSON.parse($('#homePool').textContent); } catch (e) { pool = []; }
  // rows: [id, title, author, href, dateRead, hasCover]
  const withCover = pool.filter((r) => r[5] && r[3]);
  const featured = ($('.hm-recent-cov') || {}).getAttribute ? $('.hm-recent-cov').getAttribute('href') : '';
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const readDate = (d) => { const m = /^(\d{4})\/(\d{2})\/(\d{2})/.exec(d || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3], 12) : null; };
  const pick = (arr, n) => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a.slice(0, n);
  };

  /* ---- stats toggle */
  const stats = $('#hmStats');
  if (stats) {
    $$('.hm-toggle button', stats).forEach((b) => b.addEventListener('click', () => {
      const m = b.dataset.set;
      stats.dataset.mode = m;
      $$('.hm-toggle button', stats).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      $$('[data-books][data-pages]', stats).forEach((el) => { el.textContent = el.dataset[m]; });
      const bars = $('.hm-bars', stats);
      if (bars) bars.setAttribute('aria-label', bars.getAttribute('aria-label').replace(/^\w+/, m === 'pages' ? 'Pages' : 'Books'));
    }));
  }

  /* ---- hero search -> site search modal */
  const hs = $('#hmSearch');
  if (hs && typeof openSearch === 'function') {
    const hand = () => {
      const v = hs.value;
      openSearch();
      const si = $('#searchInput');
      if (si) { si.value = v; si.dispatchEvent(new Event('input')); }
      hs.value = '';
      hs.blur();
    };
    hs.addEventListener('input', hand);
    hs.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); hand(); } });
    hs.addEventListener('focus', () => { if (window.matchMedia('(pointer:coarse)').matches) hand(); });
  }
  document.addEventListener('keydown', (e) => {
    if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
    const t = e.target;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    e.preventDefault();
    if (typeof openSearch === 'function') openSearch();
  });

  /* ---- books by theme: key = random^(1/n^1.3), sort desc; pinned stays last */
  const themes = $('#hmThemes');
  if (themes) {
    const tiles = $$('.ttile', themes);
    const pinned = tiles.filter((t) => t.dataset.pin === 'last');
    const rest = tiles.filter((t) => t.dataset.pin !== 'last')
      .map((t) => ({ t, k: Math.pow(Math.random(), 1 / Math.pow(+t.dataset.n || 1, 1.3)) }))
      .sort((a, b) => b.k - a.k).map((x) => x.t);
    rest.concat(pinned).forEach((t) => themes.appendChild(t));
  }

  /* ---- random shelf + shuffle */
  const shelf = $('#randomShelf');
  const N = 16;
  const cand = withCover.filter((r) => r[3] !== featured);
  const card = (r) => `<a class="hm-book" href="${esc(r[3])}"><img src="/covers/${esc(r[0])}.jpg" width="132" height="198" alt="${esc(r[1])} by ${esc(r[2])}" loading="lazy"><span class="t clamp2">${esc(r[1])}</span><span class="a">${esc(r[2])}</span></a>`;
  function fillShelf() {
    if (!shelf || !cand.length) return;
    shelf.innerHTML = pick(cand, N).map(card).join('');
    loopRail(shelf, true);
  }
  fillShelf();
  const sh = $('#hmShuffle');
  if (sh) sh.addEventListener('click', fillShelf);

  /* ---- surprise me: a random read book, chosen at click time */
  $$('.hm-surprise').forEach((a) => a.addEventListener('click', (e) => {
    const all = pool.filter((r) => r[3]);
    if (!all.length) return;
    e.preventDefault();
    location.href = pick(all, 1)[0][3];
  }));

  /* ---- a year ago today: closest dateRead to today minus one year */
  const ya = $('#hmYago');
  if (ya) {
    const t = new Date(); t.setFullYear(t.getFullYear() - 1);
    let best = null, bd = Infinity;
    for (const r of pool) {
      const rd = readDate(r[4]);
      if (!rd || !r[3]) continue;
      const d = Math.abs(rd - t);
      if (d < bd) { bd = d; best = r; }
    }
    if (best) {
      const when = readDate(best[4]).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
      const cov = best[5] ? `<img src="/covers/${esc(best[0])}.jpg" width="88" height="132" alt="${esc(best[1])} by ${esc(best[2])}" loading="lazy">`
        : `<span class="hm-ph"><b>${esc(best[1])}</b>${esc(best[2])}</span>`;
      $('.hm-yago-in', ya).outerHTML = `<a class="hm-yago-in" href="${esc(best[3])}"><span class="hm-yago-cov">${cov}</span><span class="hm-yago-t"><span class="hm-yago-d">On ${esc(when)} I finished</span><b>${esc(best[1])}</b><span class="hm-yago-a">${esc(best[2])}</span></span></a>`;
    }
  }

  /* ---- endless rails on phones.
     A rail holds its items once. When it is a scrolling rail (phone layout), copies go on
     either side and the scroll position starts on the middle set; whenever it drifts into a
     copy, it jumps by one set width, which looks identical, so the rail never ends. */
  function loopRail(rail, fresh) {
    if (!rail) return;
    if (fresh) delete rail.dataset.looped;
    if (rail.dataset.looped) return;
    const items = Array.from(rail.children).filter((c) => !c.hasAttribute('data-clone'));
    if (!phone.matches || items.length < 3) return;
    rail.dataset.looped = '1';
    const mk = () => items.map((n) => { const c = n.cloneNode(true); c.setAttribute('data-clone', ''); c.setAttribute('aria-hidden', 'true'); c.tabIndex = -1; $$('a,button', c).forEach((x) => { x.tabIndex = -1; }); if (c.tagName === 'A') c.tabIndex = -1; return c; });
    const before = mk(), after = mk();
    before.forEach((c) => rail.insertBefore(c, items[0]));
    after.forEach((c) => rail.appendChild(c));
    requestAnimationFrame(() => {
      const setW = items[0].offsetLeft - before[0].offsetLeft;
      rail.scrollLeft = setW;
      if (rail._loopHandler) rail.removeEventListener('scroll', rail._loopHandler);
      let busy = false;
      rail._loopHandler = () => {
        if (busy) return;
        const w = items[0].offsetLeft - before[0].offsetLeft;
        if (!w) return;
        if (rail.scrollLeft < w * 0.5) { busy = true; rail.style.scrollSnapType = 'none'; rail.scrollLeft += w; rail.style.scrollSnapType = ''; busy = false; }
        else if (rail.scrollLeft > w * 1.5) { busy = true; rail.style.scrollSnapType = 'none'; rail.scrollLeft -= w; rail.style.scrollSnapType = ''; busy = false; }
      };
      rail.addEventListener('scroll', rail._loopHandler, { passive: true });
    });
  }
  const rails = () => $$('.rail[data-loop], .hm-themes');
  rails().forEach((r) => loopRail(r));
  phone.addEventListener('change', () => { if (phone.matches) rails().forEach((r) => { loopRail(r); cueRail(r); }); });

  /* ---- scroll cues on phone rails: a fade on the edge, a track line that shows where you
     are in the loop, < > buttons that page by one screen, and a one-time nudge the first time
     each rail comes into view so it's obvious it moves. */
  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  function cueRail(rail) {
    if (!phone.matches || rail._cue) return;
    const items = () => Array.from(rail.children).filter((c) => !c.hasAttribute('data-clone'));
    if (items().length < 3) return;
    const cue = document.createElement('div');
    cue.className = 'rail-cue';
    cue.innerHTML = '<button type="button" class="rail-btn" data-d="-1" aria-label="Scroll back"><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>'
      + '<span class="rail-track" aria-hidden="true"><i></i></span>'
      + '<button type="button" class="rail-btn" data-d="1" aria-label="Scroll forward"><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>';
    rail.after(cue);
    rail._cue = cue;
    rail.classList.add('has-cue');
    const thumb = cue.querySelector('i');
    const update = () => {
      const its = items(), first = its[0], clone = rail.querySelector('[data-clone]');
      const setW = clone && first ? Math.abs(first.offsetLeft - clone.offsetLeft) : rail.scrollWidth;
      if (!setW) return;
      const frac = Math.min(1, rail.clientWidth / setW);
      const pos = (((rail.scrollLeft - (clone ? setW : 0)) % setW) + setW) % setW / setW;
      thumb.style.width = (frac * 100) + '%';
      thumb.style.transform = `translateX(${(pos / frac) * 100}%)`;
    };
    rail.addEventListener('scroll', () => requestAnimationFrame(update), { passive: true });
    setTimeout(update, 60);
    cue.addEventListener('click', (e) => {
      const b = e.target.closest('.rail-btn'); if (!b) return;
      rail.scrollBy({ left: +b.dataset.d * rail.clientWidth * 0.8, behavior: still.matches ? 'auto' : 'smooth' });
    });
    if (!still.matches && 'IntersectionObserver' in window) {
      const io = new IntersectionObserver((ents) => {
        if (!ents.some((x) => x.isIntersecting)) return;
        io.disconnect();
        setTimeout(() => {
          rail.classList.add('nudge');
          rail.scrollBy({ left: 70, behavior: 'smooth' });
          setTimeout(() => { rail.scrollBy({ left: -70, behavior: 'smooth' }); rail.classList.remove('nudge'); }, 650);
        }, 400);
      }, { threshold: 0.6 });
      io.observe(rail);
    }
  }
  rails().forEach(cueRail);
})();
