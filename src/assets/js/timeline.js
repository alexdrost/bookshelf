/* Timeline draft behaviour (Dec 2026). Loaded on /timeline-draft only.
   - Each year's covers deal in, staggered, the first time the year scrolls into view; the
     theme-mix bar grows at the same moment.
   - The year rail (desktop, left; phone, a sticky strip) highlights the year on screen.
   - Hovering a cover shows its title and read date. The hero counter counts up.
   With reduced motion, or without JS, everything is simply visible. */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const years = $$('.tl-year');
  if (!years.length) return;

  if (!still && 'IntersectionObserver' in window) {
    document.documentElement.classList.add('tl-anim');
    const io = new IntersectionObserver((ents) => ents.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add('in');
      io.unobserve(e.target);
    }), { rootMargin: '0px 0px -12% 0px', threshold: 0.05 });
    years.forEach((y) => io.observe(y));
    const c = $('.tl-count');
    if (c) {
      const to = +c.dataset.to, t0 = performance.now();
      const step = (t) => { const k = Math.min(1, (t - t0) / 1100); c.textContent = Math.round(to * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    }
  }

  const links = $$('.tl-rail a');
  const mark = (y) => links.forEach((a) => a.classList.toggle('on', a.dataset.y === y));
  if ('IntersectionObserver' in window) {
    const spy = new IntersectionObserver((ents) => {
      const vis = ents.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
      if (!vis[0]) return;
      mark(vis[0].target.dataset.y);
      const on = $('.tl-rail a.on');
      if (on && window.matchMedia('(max-width: 900px)').matches) on.parentNode.scrollTo({ left: on.offsetLeft - 40, behavior: still ? 'auto' : 'smooth' });
    }, { rootMargin: '-30% 0px -60% 0px' });
    years.forEach((y) => spy.observe(y));
  }

  const tip = $('#tlTip');
  if (tip && window.matchMedia('(hover: hover)').matches) {
    document.addEventListener('mouseover', (e) => {
      const b = e.target.closest('.tl-b');
      if (!b) { tip.hidden = true; return; }
      tip.innerHTML = '<b></b><span></span>';
      tip.firstChild.textContent = b.dataset.t;
      tip.lastChild.textContent = 'Finished ' + b.dataset.d;
      const r = b.getBoundingClientRect();
      tip.hidden = false;
      tip.style.left = Math.max(8, Math.min(window.innerWidth - tip.offsetWidth - 8, r.left + r.width / 2 - tip.offsetWidth / 2)) + 'px';
      tip.style.top = (r.top - tip.offsetHeight - 10) + 'px';
    });
    window.addEventListener('scroll', () => { tip.hidden = true; }, { passive: true });
  }
})();
