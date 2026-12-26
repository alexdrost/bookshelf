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
    drillIn(sec, web, why);
  }

  /* ---- one more layer (Alex, 26 Dec 2026). Clicking a cover in the web no longer leaves the
     page: the web re-centres on that book and shows ITS connections, with a trail back to
     where you started and an "Open … →" link for the book in the middle. Clicking a cover
     again goes a layer further; a trail step goes back. On a phone the first tap still
     explains the link and the second drills in. The original web is kept and simply shown
     again at the root, so its drag and hover behaviour are untouched. Book data comes from
     /books.json through app.js's loadBooks() (read books only, edges remapped there). */
  function drillIn(sec, web, why) {
    const card = web.closest('.bk-webcard');
    if (!card || typeof window.loadBooks !== 'function') return;
    const rootId = card.dataset.root, conns = $('.bk-conns', sec), whyHome = why.innerHTML;
    const short = (t) => String(t || '').split(':')[0];
    const tagsOf = (b) => String(b.tags || '').split(',').map((t) => t.trim()).filter(Boolean);
    const tn = (t) => (window.tname ? window.tname(t) : t);
    const href = (id) => (window.bookHref ? window.bookHref(id) : '/library');
    const cover = (b, w, h) => `<img src="/covers/${esc(b.id)}.jpg" alt="" width="${w}" height="${h}" loading="lazy" onerror="this.outerHTML='<span class=&quot;hm-ph&quot;><b>${esc(short(b.title)).replace(/'/g, '&#39;')}</b></span>'">`;
    const trail = document.createElement('div');
    trail.className = 'bk-trail'; trail.hidden = true;
    card.insertBefore(trail, web);
    let view = null, path = [rootId];

    function neighbours(id) {
      const i = ID2I[id]; if (i == null) return [];
      const out = [];
      for (const [a, b] of EDGES) { if (a === i) out.push(b); else if (b === i) out.push(a); }
      return [...new Set(out)].map((k) => BOOKS[k]);
    }
    function reasons(a, b) {
      const at = tagsOf(a);
      return [...(a.themes || []).filter((t) => (b.themes || []).includes(t)).map((t) => `Both ${tn(t)}`),
        ...tagsOf(b).filter((t) => at.includes(t)).map((t) => `Both tagged ${t}`)];
    }
    function renderTrail() {
      if (path.length < 2) { trail.hidden = true; trail.innerHTML = ''; return; }
      const steps = path.map((id, k) => {
        const b = BOOKS[ID2I[id]]; const t = esc(short(b && b.title));
        return k === path.length - 1 ? `<b aria-current="step">${t}</b>` : `<button type="button" data-k="${k}">${k === 0 ? '&larr; ' : ''}${t}</button>`;
      }).join('<span class="sep" aria-hidden="true">&rsaquo;</span>');
      const here = path[path.length - 1], hb = BOOKS[ID2I[here]];
      trail.innerHTML = `<span class="bk-trail-steps">${steps}</span><a class="bk-trail-open" href="${href(here)}">Open ${esc(short(hb && hb.title))} <span aria-hidden="true">&rarr;</span></a>`;
      trail.hidden = false;
      $$('button', trail).forEach((b) => b.addEventListener('click', () => go(path.slice(0, +b.dataset.k + 1))));
    }
    function go(newPath) {
      path = newPath;
      const here = path[path.length - 1];
      renderTrail();
      if (view) { view.remove(); view = null; }
      if (here === rootId) { web.hidden = false; if (conns) conns.hidden = false; why.innerHTML = whyHome; return; }
      web.hidden = true; if (conns) conns.hidden = true;
      const me = BOOKS[ID2I[here]];
      const prev = path.length > 1 ? path[path.length - 2] : null;
      let ns = neighbours(here);
      // the book we came from goes first (top), then the best-linked
      ns.sort((x, y) => (y.id === prev) - (x.id === prev) || neighbours(y.id).length - neighbours(x.id).length);
      const all = ns.length; ns = ns.slice(0, 16);
      const N = ns.length, W = Math.max(560, Math.min(1080, 400 + N * 42)), H = 400, CX = W / 2, CY = 200, RX = CX - 60, RY = 150;
      const pos = ns.map((b, i) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / Math.max(N, 1); return { b, x: CX + RX * Math.cos(a), y: CY + RY * Math.sin(a) }; });
      view = document.createElement('div');
      view.className = 'bk-web bk-web-x'; view.style.cssText = `--ww:${W}px;aspect-ratio:${W}/${H}`;
      view.innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><ellipse cx="${CX}" cy="${CY}" rx="${RX}" ry="${RY}" fill="none" class="bk-ring"/>`
        + pos.map((p, i) => `<line x1="${CX}" y1="${CY}" x2="${p.x.toFixed(0)}" y2="${p.y.toFixed(0)}" class="bk-edge${p.b.id === prev ? ' back' : ''}" data-i="${i}"/>`).join('') + '</svg>'
        + `<a class="bk-web-me" href="${href(here)}" title="Open ${esc(short(me.title))}" style="left:${(100 * (CX - 44) / W).toFixed(2)}%;width:${(100 * 88 / W).toFixed(2)}%">${cover(me, 88, 132)}</a>`
        + pos.map((p, i) => `<a class="bk-node${p.b.id === prev ? ' back' : ''}" href="${href(p.b.id)}" data-i="${i}" data-id="${esc(p.b.id)}" style="left:${(100 * (p.x - 28) / W).toFixed(2)}%;top:${(100 * (p.y - 42) / H).toFixed(2)}%;width:${(100 * 56 / W).toFixed(2)}%" aria-label="${esc(short(p.b.title))} by ${esc(p.b.author)}">${cover(p.b, 56, 84)}</a>`).join('');
      card.insertBefore(view, web);
      const say = (i) => {
        const b = pos[i].b, rs = reasons(me, b);
        why.innerHTML = `<span class="bk-why-t"><b>${esc(short(b.title))}</b> &middot; ${esc(b.author)}${b.id === prev ? ' <span class="bk-back">where you came from</span>' : ''}</span>`
          + `<span class="bk-why-c">${rs.length ? rs.map((w) => `<span class="why">${esc(w)}</span>`).join('') : '<span class="why none">Linked by hand</span>'}</span>`
          + `<span class="bk-why-hint">${esc(short(me.title))} links to ${all} book${all === 1 ? '' : 's'}${all > N ? ` (showing ${N})` : ''}. Click a cover to go one layer further.</span>`;
        $$('.on', view).forEach((x) => x.classList.remove('on'));
        $$(`[data-i="${i}"]`, view).forEach((x) => x.classList.add('on'));
      };
      $$('.bk-node', view).forEach((el) => {
        const i = +el.dataset.i;
        el.addEventListener('mouseenter', () => say(i)); el.addEventListener('focus', () => say(i));
        el.addEventListener('click', (e) => clickNode(e, el));
      });
      view.addEventListener('mouseenter', () => view.classList.add('hov'));
      view.addEventListener('mouseleave', () => view.classList.remove('hov'));
      if (N) say(0); else why.innerHTML = '<span class="bk-why-hint">No other links from this book yet.</span>';
    }
    function clickNode(e, el, root) {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return; // new tab still opens the book
      if (!root && window.matchMedia('(hover: none)').matches && !el.dataset.tapped2) {
        $$('.bk-node', el.parentNode).forEach((x) => delete x.dataset.tapped2);
        el.dataset.tapped2 = '1'; e.preventDefault(); e.stopImmediatePropagation(); el.dispatchEvent(new Event('focus')); return;
      }
      e.preventDefault(); e.stopImmediatePropagation();
      const id = el.dataset.id;
      window.loadBooks().then(() => {
        if (ID2I[id] == null) { location.href = el.href; return; }
        const k = path.indexOf(id);
        go(k >= 0 ? path.slice(0, k + 1) : path.concat(id));
        card.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      });
    }
    // Original web: capture phase so this runs before the drag and tap handlers' own clicks.
    $$('.bk-node', web).forEach((el) => el.addEventListener('click', (e) => {
      if (e.defaultPrevented) return; // first tap on a phone only explains the link (handled above)
      clickNode(e, el, true);
    }));
    // Warm the data once someone shows interest, so the first click is instant without
    // making every book page download the whole catalogue.
    const warm = () => window.loadBooks();
    web.addEventListener('pointerenter', warm, { once: true });
    web.addEventListener('focusin', warm, { once: true });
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
