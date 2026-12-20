/* STYLE EXPLORATION BRANCH ONLY — floating picker for the alternative styles in explore.css.
   The pick is stored per browser (localStorage "styleopt") and mirrored into ?style= so a link
   opens the same option. Nothing else on the page changes. */
(function () {
  const OPTS = [
    { n: '1', id: 'tan-persimmon', name: 'Persimmon (#4)', note: 'Your pick: redder orange on the new look', sw: ['#16161a', '#ec4b2e', '#f6ab9b'] },
    { n: '2', id: 'tan-sitegreen', name: 'New look, current green', note: 'The live site\'s green (#2f9e6b) on the new look', sw: ['#16161a', '#2f9e6b', '#a9dcc1'] },
    { n: '3', id: '', name: 'Current build', note: 'The live site as it is today', sw: ['#f6f5f1', '#3a6ea5', '#2f9e6b'] },
    { n: '4', id: 'tan-tangerine', name: 'Tangerine', note: 'Burnt orange on the new look', sw: ['#16161a', '#ec6a2c', '#f7b896'] },
    { n: '2', id: 'tan-saffron', name: 'Saffron', note: 'Amber-orange, between tangerine and yellow', sw: ['#16161a', '#f28c0f', '#ffcf8f'] },
    { n: '3', id: 'tan-marigold', name: 'Marigold', note: 'Golden yellow; links in a darker gold so they stay readable', sw: ['#16161a', '#f2b705', '#ffe17d'] },
    { n: '5', id: 'tan-cobalt', name: 'Cobalt', note: 'Bright blue', sw: ['#16161a', '#3563f0', '#a9bcf7'] },
    { n: '6', id: 'tan-teal', name: 'Teal', note: 'Blue-green', sw: ['#16161a', '#12a3a5', '#94d9d6'] },
    { n: '7', id: 'tan-emerald', name: 'Emerald', note: 'Fresh green', sw: ['#16161a', '#22a861', '#9ddbb5'] },
    { n: '8', id: 'tan-violet', name: 'Violet', note: 'Blue-purple', sw: ['#16161a', '#7b57f0', '#c6b6fa'] },
    { n: '9', id: 'tan-berry', name: 'Berry', note: 'Deep pink-red', sw: ['#16161a', '#e0236d', '#f5a9c6'] },
    { n: 'A', id: 'tangerine', name: 'Tangerine', note: 'Current fonts and shapes; white, black buttons, faint grey band behind covers', sw: ['#ffffff', '#16161a', '#d9541e'] },
    { n: 'B', id: 'tangerine-bold', name: 'Tangerine · Orange buttons', note: 'Same, but orange buttons and no band at all behind covers', sw: ['#ffffff', '#d9541e', '#16161a'] },
    { n: 'C', id: 'tangerine-warm', name: 'Tangerine · Warm white', note: 'Warm off-white paper, softer orange, faint warm band', sw: ['#fcfaf6', '#16161a', '#d35a22'] },
    { n: '1', id: 'editorial', name: 'Editorial', note: 'Black ink, one vermilion accent, Newsreader throughout', sw: ['#fbfaf7', '#111111', '#c8362a'] },
    { n: '1a', id: 'editorial-oxblood', name: 'Editorial · Oxblood', note: 'Warmer paper, deep oxblood red', sw: ['#f8f5ef', '#16110f', '#8c1c24'] },
    { n: '1b', id: 'editorial-tangerine', name: 'Editorial · Tangerine', note: 'Pure white, burnt-orange accent', sw: ['#ffffff', '#111111', '#d9541e'] },
    { n: '3', id: 'broadsheet', name: 'Broadsheet', note: 'Newspaper black, heavy serif, highlighter yellow', sw: ['#f8f7f3', '#0a0a0a', '#f2c200'] },
    { n: '3a', id: 'broadsheet-salmon', name: 'Broadsheet · Salmon', note: 'Pink newsprint, orange highlighter', sw: ['#fbeee2', '#0a0a0a', '#ff9e1b'] },
    { n: '3b', id: 'broadsheet-bluepencil', name: 'Broadsheet · Blue Pencil', note: 'Cool grey paper, blue-pencil highlighter', sw: ['#f6f7f8', '#0a0a0a', '#7cc4ff'] },
    { n: '6', id: 'reading-room', name: 'Reading Room', note: 'Bottle green and brass, Fraunces serif heads', sw: ['#f3efe4', '#2d6a4f', '#b08a2e'] },
    { n: '6a', id: 'reading-room-navy', name: 'Reading Room · Navy', note: 'Deep navy and brass on cream', sw: ['#f3efe4', '#2b4568', '#b08a2e'] },
    { n: '6b', id: 'reading-room-olive', name: 'Reading Room · Olive', note: 'Olive green and copper on cream', sw: ['#f4f0e3', '#5b6b2f', '#b86b3a'] },
    { n: '2', id: 'editorial-blue', name: 'Editorial Blue', note: 'Editorial on pure white with Riso cobalt; sans body text', sw: ['#ffffff', '#0d0f14', '#2f55e4'] },
    { n: '4', id: 'swiss', name: 'Swiss', note: 'Pure white, Space Grotesk, red, flat square grid', sw: ['#ffffff', '#000000', '#e2231a'] },
    { n: '5', id: 'riso', name: 'Riso Pop', note: 'Cobalt and tangerine, Space Grotesk, ink outlines', sw: ['#fbf7ef', '#2f55e4', '#ff6b35'] },
    { n: '7', id: 'midnight', name: 'Midnight Study', note: 'Dark-first navy with amber lamp light', sw: ['#0e1320', '#e8a93a', '#4fa8a2'] },
    { n: '8', id: 'sunbaked', name: 'Sunbaked', note: 'Terracotta and sage, Source Serif heads', sw: ['#f5ede1', '#b8502c', '#6f8f68'] },
  ];
  const SHORT = 4; // the four colour options first; the rest sit behind "More".
  const d = document.documentElement;
  const cur = () => d.getAttribute('data-style') || '';

  function setStyle(id) {
    const wasMidnight = cur() === 'midnight';
    if (id) d.setAttribute('data-style', id); else d.removeAttribute('data-style');
    let stored = null;
    try { localStorage.setItem('styleopt', id); stored = localStorage.getItem('theme'); } catch (e) {}
    if (!stored) {
      if (id === 'midnight') d.setAttribute('data-theme', 'dark');
      else if (wasMidnight) d.removeAttribute('data-theme');
    }
    const u = new URL(location.href);
    if (id) u.searchParams.set('style', id); else u.searchParams.delete('style');
    history.replaceState(null, '', u);
    if (typeof applyPalette === 'function') applyPalette();
    window.dispatchEvent(new Event('themechange'));
    render();
  }

  const box = document.createElement('div');
  box.id = 'stylepick';
  box.innerHTML = `<style>
#stylepick{position:fixed;left:16px;bottom:16px;z-index:500;font:13px/1.35 system-ui,-apple-system,sans-serif;color:#1b1b1f}
#stylepick .sp-card{background:#fff;border:1px solid rgba(0,0,0,.14);border-radius:14px;box-shadow:0 12px 36px rgba(0,0,0,.22);padding:10px;width:280px}
#stylepick .sp-h{display:flex;align-items:center;justify-content:space-between;font-weight:700;font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:#555;padding:2px 4px 8px}
#stylepick button{font:inherit;color:inherit;cursor:pointer}
#stylepick .sp-x{border:0;background:none;font-size:18px;line-height:1;color:#777;padding:0 4px}
#stylepick .sp-o{display:flex;gap:10px;align-items:center;width:100%;text-align:left;border:1px solid transparent;background:none;border-radius:9px;padding:5px 8px}
#stylepick .sp-o:hover{background:#f3f3f5}
#stylepick .sp-o.on{border-color:#1b1b1f;background:#f6f6f8}
#stylepick .sp-sw{display:flex;flex:none;border-radius:6px;overflow:hidden;box-shadow:0 0 0 1px rgba(0,0,0,.15)}
#stylepick .sp-sw i{display:block;width:10px;height:20px}
#stylepick .sp-n{font-weight:700}
#stylepick .sp-sep{font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#888;padding:8px 8px 2px;border-top:1px solid #eee;margin-top:4px}
#stylepick .sp-old{opacity:.75}
#stylepick .sp-card{max-height:calc(100vh - 32px);overflow:auto}
#stylepick .sp-d{font-size:11.5px;color:#666}
#stylepick .sp-f{display:flex;gap:6px;margin-top:8px}
#stylepick .sp-f button{flex:1;border:1px solid rgba(0,0,0,.15);background:#fafafa;border-radius:8px;padding:7px 6px;font-weight:600}
#stylepick .sp-f button:hover{background:#eee}
#stylepick .sp-pill{border:1px solid rgba(0,0,0,.15);background:#fff;border-radius:999px;padding:9px 14px;font-weight:700;box-shadow:0 8px 24px rgba(0,0,0,.2);display:flex;gap:8px;align-items:center}
@media(max-width:640px){#stylepick{left:10px;right:10px;bottom:10px}#stylepick .sp-card{width:auto}}
</style><div class="sp-body"></div>`;
  let open = true, showOld = false;
  const cyc = () => showOld ? OPTS : OPTS.slice(0, SHORT); // Next / [ ] stay within the visible list
  try { open = sessionStorage.getItem('stylepick-min') !== '1'; } catch (e) {}

  function render() {
    const body = box.querySelector('.sp-body');
    const c = OPTS.find(o => o.id === cur()) || OPTS[0];
    if (!open) {
      body.innerHTML = `<button class="sp-pill" type="button"><span class="sp-sw">${c.sw.map(x => `<i style="background:${x};height:16px;width:8px"></i>`).join('')}</span>Style: ${c.name}</button>`;
      body.querySelector('.sp-pill').onclick = () => { open = true; try { sessionStorage.removeItem('stylepick-min'); } catch (e) {} render(); };
      return;
    }
    body.innerHTML = `<div class="sp-card"><div class="sp-h">Style preview<button class="sp-x" type="button" aria-label="Minimise">&minus;</button></div>
${OPTS.map((o, i) => (i >= SHORT && !showOld && o.id !== c.id) ? (i === SHORT ? `<button type="button" class="sp-sep sp-more" style="display:block;width:100%;text-align:left;background:none;border-left:0;border-right:0;border-bottom:0">+ Show earlier options (${OPTS.length - SHORT})</button>` : '') : (i === 0 ? `<div class="sp-sep" style="border:0;margin:0;padding-top:0">Final four</div>` : i === SHORT ? `<button type="button" class="sp-sep sp-more" style="display:block;width:100%;text-align:left;background:none;border-left:0;border-right:0;border-bottom:0">${showOld ? '&minus; Hide' : '+ Show'} earlier options (${OPTS.length - SHORT})</button>` : '') + (i >= SHORT && !showOld && o.id !== c.id ? '' : '') + `<button class="sp-o${o.id === c.id ? ' on' : ''}${i >= SHORT ? ' sp-old' : ''}" type="button" data-id="${o.id}"><span class="sp-sw">${o.sw.map(x => `<i style="background:${x}"></i>`).join('')}</span><span><span class="sp-n">${i < SHORT ? o.n + '. ' : ''}${o.name}</span>${o.id === c.id ? `<br><span class="sp-d">${o.note}</span>` : ''}</span></button>`).join('')}
<div class="sp-f"><button type="button" data-a="dark">Light / dark</button><button type="button" data-a="next">Next &rarr;</button></div></div>`;
    body.querySelectorAll('.sp-more').forEach(b => b.onclick = () => { showOld = !showOld; render(); });
    body.querySelectorAll('.sp-o').forEach(b => b.onclick = () => setStyle(b.dataset.id));
    body.querySelector('.sp-x').onclick = () => { open = false; try { sessionStorage.setItem('stylepick-min', '1'); } catch (e) {} render(); };
    body.querySelector('[data-a="dark"]').onclick = () => { if (typeof toggleTheme === 'function') toggleTheme(); };
    body.querySelector('[data-a="next"]').onclick = () => { const L = cyc(), i = L.findIndex(o => o.id === cur()); setStyle(L[(i + 1) % L.length].id); };
  }
  // Keyboard: [ and ] cycle styles, unless typing in a field.
  document.addEventListener('keydown', e => {
    if (e.target.closest('input,textarea,select,[contenteditable]') || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key !== '[' && e.key !== ']') return;
    const L = cyc(), i = L.findIndex(o => o.id === cur());
    setStyle(L[(i + (e.key === ']' ? 1 : L.length - 1)) % L.length].id);
  });
  // Favicon follows the logo: same three books, coloured from the active style's tokens.
  const ORIG_ICON = (document.querySelector('link[rel="icon"]') || {}).href;
  function syncIcon() {
    const link = document.querySelector('link[rel="icon"]'); if (!link) return;
    const rects = document.querySelectorAll('.brand .logo rect');
    if (!cur() || rects.length < 3) { if (ORIG_ICON) link.href = ORIG_ICON; return; }
    const f = [...rects].map(r => getComputedStyle(r).fill);
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 40'><rect x='8' y='9' width='9' height='23' rx='1.5' fill='${f[0]}'/><rect x='17.5' y='11' width='8' height='21' rx='1.5' fill='${f[1]}'/><rect x='25' y='8' width='8' height='24' rx='1.5' transform='rotate(7 29 20)' fill='${f[2]}'/></svg>`;
    link.href = 'data:image/svg+xml,' + encodeURIComponent(svg);
  }
  window.addEventListener('themechange', syncIcon);
  render();
  document.body.appendChild(box);
  syncIcon();
})();
