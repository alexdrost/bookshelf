/* Theme page search, sort and filters (Dec 2026). Loaded on /themes/* only.
   The page ships with the default view (12 cards + cover grid, most recent first), which
   stays the crawlable index. The tool bar appears once JS runs; as soon as any search, sort
   or filter is set, the default view hides and one cover grid shows the matching books. */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const tools = $('#thTools'), pool = $('#themePool');
  if (!tools || !pool) return;
  let rows = [];
  try { rows = JSON.parse(pool.textContent); } catch (e) { return; }
  // rows: [title, author, href, id, hasCover, dateRead, pages, yearRead, otherThemes[]]
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const norm = (s) => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const surname = (a) => { const first = String(a).split(',')[0].trim().split(/\s+/); return norm(first[first.length - 1] || ''); };
  const state = { q: '', sort: 'recent', co: new Set(), yr: new Set() };
  const q = $('#thQ'), sort = $('#thSort'), res = $('#thResults'), def = $('#thDefault'), grid = $('#thGrid');
  tools.hidden = false;

  const card = (r) => `<a class="book" href="${esc(r[2])}"><div class="covwrap"><div class="cover">${r[4]
    ? `<img src="/covers/${esc(r[3])}.jpg" width="132" height="198" alt="${esc(r[0])} by ${esc(r[1])}" loading="lazy">`
    : `<div class="ph"><div class="t">${esc(r[0])}</div><div class="a">${esc(r[1])}</div></div>`}</div></div>
    <div class="meta"><div class="t">${esc(r[0])}</div><div class="a">${esc(r[1])}</div></div></a>`;

  const cmp = {
    recent: (a, b) => (b[5] || '').localeCompare(a[5] || ''),
    oldest: (a, b) => (a[5] || '9').localeCompare(b[5] || '9'),
    title: (a, b) => norm(a[0]).replace(/^(the|a|an) /, '').localeCompare(norm(b[0]).replace(/^(the|a|an) /, '')),
    author: (a, b) => surname(a[1]).localeCompare(surname(b[1])) || norm(a[0]).localeCompare(norm(b[0])),
    long: (a, b) => (b[6] || 0) - (a[6] || 0),
    short: (a, b) => (a[6] || 1e9) - (b[6] || 1e9),
  };

  function render() {
    const active = state.q || state.sort !== 'recent' || state.co.size || state.yr.size;
    res.hidden = !active; def.hidden = !!active;
    $$('.th-chip').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.co ? state.co.has(b.dataset.co) : state.yr.has(b.dataset.yr))));
    if (!active) return;
    const words = norm(state.q).split(/\s+/).filter(Boolean);
    const list = rows.filter((r) => {
      if (state.co.size && ![...state.co].every((c) => r[8].includes(c))) return false;
      if (state.yr.size && !state.yr.has(String(r[7]))) return false;
      const hay = norm(r[0] + ' ' + r[1]);
      return words.every((w) => hay.includes(w));
    }).sort(cmp[state.sort] || cmp.recent);
    grid.innerHTML = list.map(card).join('');
    $('#thNone').hidden = list.length > 0;
    $('#thCount').textContent = `${list.length} of ${rows.length} books`;
  }

  let t = 0;
  q.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { state.q = q.value.trim(); render(); }, 120); });
  sort.addEventListener('change', () => { state.sort = sort.value; render(); });
  tools.addEventListener('click', (e) => {
    const b = e.target.closest('.th-chip'); if (!b) return;
    const set = b.dataset.co ? state.co : state.yr, k = b.dataset.co || b.dataset.yr;
    set.has(k) ? set.delete(k) : set.add(k);
    render();
  });
  $('#thClear').addEventListener('click', () => {
    state.q = ''; state.sort = 'recent'; state.co.clear(); state.yr.clear(); q.value = ''; sort.value = 'recent'; render();
  });
})();
