/* Book page behaviour (Dec 2026 redesign). Loaded on /book/* only.
   - Connection web: hovering or focusing a cover (or a card in the list below) shows why
     that book is connected in the bar under the web, highlights its line, and lists a few
     of that book's own links ("Also links to") in the same bar. On a phone, the first tap
     on a cover does this and the second opens the book.
     Covers can be dragged and spring home. No entrance animation (Alex, 22 Dec: too much).
   - 3 or fewer connections render as a plain list (book.njk), so none of this runs there.
   - Reading strip: on a narrow screen, scroll so the current book sits in the middle. */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const sec = $('#connections');
  const web = $('#bkWeb'), why = $('#bkWhy');
  if (sec && web && why) {
    const cards = $$('.bk-conn', sec);
    const show = (i) => {
      const c = cards[i];
      if (!c) return;
      const reasons = (c.dataset.why || '').split('|').filter(Boolean);
      $('.bk-why-t', why).innerHTML = `<b>${esc(c.dataset.t)}</b> &middot; ${esc(c.dataset.a)}`;
      $('.bk-why-c', why).innerHTML = reasons.length
        ? reasons.map((w) => `<span class="why">${esc(w)}</span>`).join('')
        : '<span class="why none">Linked by hand</span>';
      $$('.on', sec).forEach((x) => x.classList.remove('on'));
      $$(`[data-i="${i}"]`, sec).forEach((x) => x.classList.add('on'));
      showAlso(i);
    };
    // "Also links to" sits in the bar under the web and swaps with the reason. A floating
    // card over the web (tried 22 Dec) covered the middle book on desktop and half the
    // covers on a phone. It stays until another cover is hovered, like the reason does.
    let open = null;
    const showAlso = (i) => {
      const card = $(`.bk-also[data-for="${i}"]`, sec);
      if (card === open) return;
      if (open) { open.hidden = true; open.classList.remove('in'); }
      open = card || null;
      if (!card) return;
      card.classList.add('inline');
      why.appendChild(card);
      card.hidden = false;
      requestAnimationFrame(() => card.classList.add('in'));
    };
    $$('.bk-node, .bk-conn', sec).forEach((el) => {
      const i = +el.dataset.i;
      el.addEventListener('mouseenter', () => show(i));
      el.addEventListener('focus', () => show(i));
    });
    // Touch: the first tap on a cover in the web explains the link, the second opens the book.
    $$('.bk-node', sec).forEach((el) => el.addEventListener('click', (e) => {
      if (!window.matchMedia('(hover: none)').matches || el.dataset.tapped) return;
      e.preventDefault();
      $$('.bk-node', sec).forEach((x) => delete x.dataset.tapped);
      el.dataset.tapped = '1';
      show(+el.dataset.i);
      el.dispatchEvent(new Event('focus'));
    }));
    show(0);
    web.addEventListener('mouseenter', () => web.classList.add('hov'));
    web.addEventListener('mouseleave', () => web.classList.remove('hov'));
    dragWeb(web, show);
  }

  /* ---- drag the covers around. Each cover (and this book in the middle) can be picked up;
     its line follows, and on release it springs back home with a little overshoot. A press
     that moves under 5px is still a click, so covers open their book as before. */
  function dragWeb(web, show) {
    const svg = $('svg', web), vb = svg.viewBox.baseVal, W = vb.width, H = vb.height;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const edges = $$('.bk-edge', web);
    const me = $('.bk-web-me', web);
    const nodes = $$('.bk-node', web);
    const cx = +edges[0]?.getAttribute('x1') || W / 2, cy = +edges[0]?.getAttribute('y1') || H / 2;
    // each item: element, half-size in viewBox units, home centre, current centre, velocity
    const mk = (el, hw, hh, x, y) => ({ el, hw, hh, hx: x, hy: y, x, y, vx: 0, vy: 0 });
    const items = nodes.map((el, i) => mk(el, 28, 42, +edges[i].getAttribute('x2'), +edges[i].getAttribute('y2')));
    const mid = me ? mk(me, 44, 66, cx, cy) : null;
    const place = (it) => {
      it.el.style.left = (100 * (it.x - it.hw) / W) + '%';
      it.el.style.top = (100 * (it.y - it.hh) / H) + '%';
    };
    const lines = () => {
      edges.forEach((e, i) => {
        const it = items[i];
        if (mid) { e.setAttribute('x1', mid.x); e.setAttribute('y1', mid.y); }
        e.setAttribute('x2', it.x); e.setAttribute('y2', it.y);
      });
    };
    const all = mid ? [...items, mid] : items;
    let raf = 0, held = null;
    const tick = () => {
      let moving = false;
      all.forEach((it) => {
        if (it === held) return;
        const ax = (it.hx - it.x) * 0.09, ay = (it.hy - it.y) * 0.09;
        it.vx = (it.vx + ax) * 0.82; it.vy = (it.vy + ay) * 0.82;
        it.x += it.vx; it.y += it.vy;
        if (Math.abs(it.hx - it.x) + Math.abs(it.hy - it.y) + Math.abs(it.vx) + Math.abs(it.vy) > 0.15) moving = true;
        else { it.x = it.hx; it.y = it.hy; it.vx = it.vy = 0; }
        place(it);
      });
      lines();
      raf = moving || held ? requestAnimationFrame(tick) : 0;
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };
    const toVB = (e) => { const r = web.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H }; };
    all.forEach((it) => {
      let start = null, off = null, moved = false;
      it.el.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        start = { x: e.clientX, y: e.clientY }; moved = false;
        const p = toVB(e); off = { x: it.x - p.x, y: it.y - p.y };
        it.el.setPointerCapture(e.pointerId);
      });
      it.el.addEventListener('pointermove', (e) => {
        if (!start) return;
        if (!moved && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 5) return;
        if (!moved) { moved = true; held = it; it.el.classList.add('held'); web.classList.add('dragging'); const i = items.indexOf(it); if (i >= 0) show(i); }
        const p = toVB(e);
        const nx = p.x + off.x, ny = p.y + off.y;
        it.vx = nx - it.x; it.vy = ny - it.y; it.x = nx; it.y = ny;
        place(it); lines(); kick();
      });
      const end = () => {
        if (!start) return;
        start = null;
        if (moved) { held = null; it.el.classList.remove('held'); web.classList.remove('dragging'); kick(); }
      };
      it.el.addEventListener('pointerup', end);
      it.el.addEventListener('pointercancel', end);
      // a drag is not a click
      it.el.addEventListener('click', (e) => { if (moved) { e.preventDefault(); e.stopImmediatePropagation(); moved = false; } }, true);
      it.el.addEventListener('dragstart', (e) => e.preventDefault());
    });
  }
  const strip = $('#bkStrip');
  if (strip && strip.scrollWidth > strip.clientWidth) {
    const cur = $('.bk-col.cur', strip);
    if (cur) strip.scrollLeft = cur.offsetLeft - strip.offsetLeft - (strip.clientWidth - cur.offsetWidth) / 2;
  }
})();
