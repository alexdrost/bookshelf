/* Book page behaviour (Dec 2026 redesign). Loaded on /book/* only.
   - Connection web: hovering or focusing a cover (or a card in the list below) shows why
     that book is connected in the bar under the web and highlights its line.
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
    };
    $$('.bk-node, .bk-conn', sec).forEach((el) => {
      const i = +el.dataset.i;
      el.addEventListener('mouseenter', () => show(i));
      el.addEventListener('focus', () => show(i));
    });
    // Touch: the first tap on a cover in the web explains the link, the second opens the book.
    $$('.bk-node', sec).forEach((el) => el.addEventListener('click', (e) => {
      if (!window.matchMedia('(hover: none)').matches || el.classList.contains('on')) return;
      e.preventDefault();
      show(+el.dataset.i);
    }));
    show(0);
  }
  const strip = $('#bkStrip');
  if (strip && strip.scrollWidth > strip.clientWidth) {
    const cur = $('.bk-col.cur', strip);
    if (cur) strip.scrollLeft = cur.offsetLeft - strip.offsetLeft - (strip.clientWidth - cur.offsetWidth) / 2;
  }
})();
