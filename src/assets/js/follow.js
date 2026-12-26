/* Follow-along prompts (Dec 2026). Markup: _partials/follow.njk.

   Two prompts, both posting to the Recommend form's Formspree endpoint with form=follow:
   - Soft corner card: once someone has settled in. Up to SOFT_MAX asks, SOFT_GAP_DAYS
     apart, then SOFT_QUIET_DAYS of silence before the count starts over.
   - Full pop-up: only for someone clearly into the site (a long visit, or a frequent
     returner). At most once every BIG_GAP_DAYS. Takes the place of a soft ask that visit.
   Never again after a signup. (The "Don't ask again" link was removed 26 Dec 2026; the
   NEVER_DAYS check stays so anyone who already clicked it stays quiet.)
   One prompt per visit at most. A visit is a new session after VISIT_GAP_MIN minutes away.

   State lives in this browser only (localStorage 'bs-follow'); no cookies, no tracking.
   Preview on any page: ?follow=soft | ?follow=big | ?follow=reset */
(function () {
  const RULES = {
    VISIT_GAP_MIN: 30,
    PAGE_SETTLE_S: 10,      // never in a page's first seconds
    FIRST_VISIT_S: 60,      // first visit: this long in view...
    FIRST_VISIT_PAGES: 2,   // ...and a second page,
    BOOK_DEPTH: 0.6,        // ...or most of a book page read
    RETURN_VISIT_S: 20,     // return visits: coming back is the signal
    SOFT_MAX: 3,
    SOFT_GAP_DAYS: 7,
    SOFT_QUIET_DAYS: 90,
    SOFT_TUCK_S: 20,        // ignored this long while they keep reading: tuck it away
    BIG_VISIT_S: 240,       // full pop-up: four minutes in view this visit,
    BIG_VISITS: 5,          // or a fifth visit or later...
    BIG_RETURN_S: 20,       // ...after this long in view (= RETURN_VISIT_S, so the pop-up wins)
    BIG_GAP_DAYS: 60,
    NEVER_DAYS: 365,
  };
  const KEY = 'bs-follow';
  const DAY = 864e5;
  const card = document.getElementById('followCard');
  const modal = document.getElementById('followModal');
  if (!card || !modal) return;

  let st;
  const load = () => { try { st = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (_) { st = null; } };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (_) {} };
  load();
  if (!st) return; // storage blocked: without memory the rules can't be kept, so never ask

  const now = Date.now();
  const days = (t) => (t ? (Date.now() - t) / DAY : Infinity);
  const q = new URLSearchParams(location.search);
  const force = q.get('follow');
  if (force === 'reset') { st = {}; save(); }

  // A visit is a new session after a gap. Pages and seconds are per visit.
  if (!st.last || now - st.last > RULES.VISIT_GAP_MIN * 6e4) {
    st.visits = (st.visits || 0) + 1;
    st.visitId = now; st.pages = 0; st.secs = 0;
  }
  st.pages = (st.pages || 0) + 1;
  st.last = now;
  if (q.get('utm_medium') === 'email') st.subscribed = now; // they came from the note itself
  save();

  const booksheet = document.querySelector('.booksheet');
  let depth = 0, pageSecs = 0, open = null, tuck = 0, touched = false;
  const measureDepth = () => {
    if (!booksheet) return;
    const h = document.documentElement.scrollHeight - innerHeight;
    if (h > 0) depth = Math.max(depth, scrollY / h);
  };
  addEventListener('scroll', measureDepth, { passive: true });

  function blocked() {
    if (st.subscribed) return true;
    if (days(st.never) < RULES.NEVER_DAYS) return true;
    if (st.askedVisit === st.visitId) return true;            // one prompt per visit
    if (document.querySelector('.modal.open')) return true;   // search, Recommend, etc.
    const a = document.activeElement;
    if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return true;
    const d = document.getElementById('exploreMenu');
    if (d && d.open) return true;
    return pageSecs < RULES.PAGE_SETTLE_S;
  }
  function bigDue() {
    if (days(st.bigLast) < RULES.BIG_GAP_DAYS) return false;
    return st.secs >= RULES.BIG_VISIT_S || (st.visits >= RULES.BIG_VISITS && st.secs >= RULES.BIG_RETURN_S);
  }
  function softDue() {
    if ((st.soft || 0) >= RULES.SOFT_MAX) {
      if (days(st.softLast) < RULES.SOFT_QUIET_DAYS) return false;
      st.soft = 0; save();                                   // quiet period over: start again
    }
    if (days(st.softLast) < RULES.SOFT_GAP_DAYS) return false;
    if (st.visits >= 2) return st.secs >= RULES.RETURN_VISIT_S;
    return st.secs >= RULES.FIRST_VISIT_S && (st.pages >= RULES.FIRST_VISIT_PAGES || depth >= RULES.BOOK_DEPTH);
  }

  function prep(root) {
    root.querySelectorAll('input[name=page]').forEach((i) => { i.value = location.pathname; });
  }
  function show(kind) {
    open = kind; st.askedVisit = st.visitId;
    if (kind === 'big') {
      st.bigLast = Date.now();
      st.softLast = Date.now();          // a soft ask waits its full gap after the big one
      prep(modal); modal.classList.add('open');
      // Focus the field with a mouse; on touch that would throw the keyboard up unasked.
      setTimeout(() => {
        const t = matchMedia('(pointer: fine)').matches ? modal.querySelector('input[type=email]') : modal.querySelector('.rec-close');
        if (t) t.focus({ preventScroll: true });
      }, 60);
    } else {
      st.soft = (st.soft || 0) + 1; st.softLast = Date.now();
      prep(card); card.hidden = false; tuck = 0; touched = false;
      requestAnimationFrame(() => card.classList.add('in'));
    }
    save();
  }
  function hide() {
    if (open === 'big') modal.classList.remove('open');
    if (open === 'soft') { card.classList.remove('in'); setTimeout(() => { card.hidden = true; }, 300); }
    open = null;
  }
  window.closeFollow = hide;

  document.addEventListener('click', (e) => {
    if (!open) return;
    if (e.target.closest('[data-follow-never]')) { st.never = Date.now(); save(); hide(); return; }
    if (e.target.closest('[data-follow-close]') || e.target === modal) hide();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && open) hide(); });
  card.addEventListener('pointerdown', () => { touched = true; });
  card.addEventListener('focusin', () => { touched = true; });

  document.querySelectorAll('.follow-form').forEach((form) => {
    const status = form.parentNode.querySelector('.follow-status');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = form.elements.email;
      const v = email.value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) {
        status.className = 'follow-status err'; status.textContent = 'That email doesn\u2019t look right.'; email.focus(); return;
      }
      const btn = form.querySelector('button[type=submit]');
      btn.disabled = true; status.className = 'follow-status'; status.textContent = 'Sending\u2026';
      try {
        const res = await fetch(form.action, { method: 'POST', headers: { Accept: 'application/json' }, body: new FormData(form) });
        if (!res.ok) throw new Error(String(res.status));
        st.subscribed = Date.now(); save();
        form.hidden = true;
        const fine = form.parentNode.querySelector('.follow-fine'); if (fine) fine.hidden = true;
        status.className = 'follow-status ok';
        status.textContent = 'You\u2019re on the list. Thanks for following along.';
        if (open === 'soft') setTimeout(hide, 4000);
      } catch (_) {
        btn.disabled = false;
        status.className = 'follow-status err'; status.textContent = 'That didn\u2019t go through. Please try again.';
      }
    });
  });

  if (force === 'soft' || force === 'big') {
    addEventListener('load', () => setTimeout(() => show(force), 400));
  }

  // Seconds count only while the tab is in view.
  setInterval(() => {
    if (document.visibilityState !== 'visible') return;
    pageSecs++; st.secs = (st.secs || 0) + 1; st.last = Date.now();
    if (open === 'soft' && !touched && !card.matches(':hover') && ++tuck >= RULES.SOFT_TUCK_S) hide();
    if (pageSecs % 5) return;
    save();
    if (open || force || blocked()) return;
    if (bigDue()) show('big');
    else if (softDue()) show('soft');
  }, 1000);
  addEventListener('pagehide', save);
})();
