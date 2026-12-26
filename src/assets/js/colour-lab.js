/* Colour lab — DEV BUILDS ONLY (Alex, 26 Dec 2026). tools/build.mjs includes this file only when
   CF_PAGES_BRANCH is set and is not `main` (or COLOUR_LAB=1 locally), so the live site never
   loads it. A floating panel to try accents, theme colours, page tones and light/dark on the
   real pages. Picks live in this browser's localStorage only ("bs-colour-lab") and follow you
   from page to page; "Copy my picks" puts them on the clipboard to paste back to Claude.
   How it works: accent and page tone are CSS custom properties, so a <style> block overrides
   them. Theme colours are in two places: THEME_COLORS (app.js), which charts read when they
   draw, and colours the server wrote into inline styles and SVG attributes. The first is
   swapped in place followed by a `themechange` event; the second is rewritten in the DOM,
   including anything added later. Canvas maps redraw where they listen for themechange. */
(function () {
  'use strict';
  if (typeof THEME_COLORS === 'undefined') return;
  const KEY = 'bs-colour-lab';
  const PALETTES = {"current":{"label":"Current","note":"What the site uses today.","light":{"Politics & Power":"#2f6db3","History & Foreign Affairs":"#9a5b22","Society & Culture":"#00927a","Business & Finance":"#c38a0e","Psychology & Mind":"#c24f97","Personal Growth & Leadership":"#7d9a12","Memoir & Biography":"#9254c9","Tech & Future":"#0f8fb8","Crime & Justice":"#b92d58","Religion & Faith":"#d9582c"},"dark":{"Politics & Power":"#3d7bc4","History & Foreign Affairs":"#a5652a","Society & Culture":"#00927a","Business & Finance":"#b8820c","Psychology & Mind":"#c9559d","Personal Growth & Leadership":"#7d9a12","Memoir & Biography":"#9a5fd2","Tech & Future":"#0f8fb8","Crime & Justice":"#cc3a64","Religion & Faith":"#d9582c"},"group":"near"},"tuned":{"label":"Tuned","note":"Same feel, with the two clashes fixed: Tech pulled away from Politics, Theology away from Crime.","light":{"Politics & Power":"#415ead","History & Foreign Affairs":"#96551c","Society & Culture":"#47a77e","Business & Finance":"#bb9228","Psychology & Mind":"#b85098","Personal Growth & Leadership":"#738a10","Memoir & Biography":"#8855c3","Tech & Future":"#4397c9","Crime & Justice":"#af294b","Religion & Faith":"#e56146"},"dark":{"Politics & Power":"#5c7cce","History & Foreign Affairs":"#b16e38","Society & Culture":"#47a77e","Business & Finance":"#bb9228","Psychology & Mind":"#cc62ab","Personal Growth & Leadership":"#859d2d","Memoir & Biography":"#9a67d7","Tech & Future":"#4397c9","Crime & Justice":"#d14a66","Religion & Faith":"#e56146"},"group":"near"},"editorial":{"label":"Editorial","note":"Softer, dustier colours. Calmer pages; charts read more like a magazine.","light":{"Politics & Power":"#6b7fd0","History & Foreign Affairs":"#875714","Society & Culture":"#078879","Business & Finance":"#c49633","Psychology & Mind":"#af709f","Personal Growth & Leadership":"#7d954e","Memoir & Biography":"#865496","Tech & Future":"#23a6b5","Crime & Justice":"#a0435a","Religion & Faith":"#cd7053"},"dark":{"Politics & Power":"#6b7fd0","History & Foreign Affairs":"#a77537","Society & Culture":"#2c9a8b","Business & Finance":"#c49633","Psychology & Mind":"#af709f","Personal Growth & Leadership":"#7d954e","Memoir & Biography":"#9c69ad","Tech & Future":"#23a6b5","Crime & Justice":"#bd5d73","Religion & Faith":"#cd7053"},"group":"mood"},"vivid":{"label":"Vivid","note":"Brighter and punchier. More colour on Analytics, but busier everywhere else.","light":{"Politics & Power":"#2386dd","History & Foreign Affairs":"#c36002","Society & Culture":"#07b474","Business & Finance":"#dd8c11","Psychology & Mind":"#f058a1","Personal Growth & Leadership":"#51971b","Memoir & Biography":"#9e69dc","Tech & Future":"#03b2f4","Crime & Justice":"#dc3f60","Religion & Faith":"#ec5d12"},"dark":{"Politics & Power":"#2386dd","History & Foreign Affairs":"#d77326","Society & Culture":"#07b474","Business & Finance":"#dd8c11","Psychology & Mind":"#f058a1","Personal Growth & Leadership":"#51971b","Memoir & Biography":"#9e69dc","Tech & Future":"#03b2f4","Crime & Justice":"#dc3f60","Religion & Faith":"#ec5d12"},"group":"mood"},"jewel":{"label":"Jewel","note":"Deeper, richer tones. White text sits well on every colour.","light":{"Politics & Power":"#155dba","History & Foreign Affairs":"#993d00","Society & Culture":"#0b9272","Business & Finance":"#aa7305","Psychology & Mind":"#c15586","Personal Growth & Leadership":"#49700f","Memoir & Biography":"#7f48b5","Tech & Future":"#288ab8","Crime & Justice":"#a24a5b","Religion & Faith":"#d15134"},"dark":{"Politics & Power":"#3a7fdf","History & Foreign Affairs":"#c16132","Society & Culture":"#2fa584","Business & Finance":"#bd8527","Psychology & Mind":"#d66798","Personal Growth & Leadership":"#668f36","Memoir & Biography":"#9761d0","Tech & Future":"#3f9dcc","Crime & Justice":"#bb6070","Religion & Faith":"#d15134"},"group":"near"},"library":{"group":"mood","label":"Library cloth","note":"Old book bindings: navy, leather brown, bottle green, gilt, oxblood. Deep and quiet.","light":{"Politics & Power":"#1f3a68","History & Foreign Affairs":"#6b4226","Society & Culture":"#2f5d50","Business & Finance":"#a07a2c","Psychology & Mind":"#9a5b86","Personal Growth & Leadership":"#5f6b2a","Memoir & Biography":"#4b3a6b","Tech & Future":"#2d6a7a","Crime & Justice":"#8b1e2b","Religion & Faith":"#b0562a"},"dark":{"Politics & Power":"#6281b4","History & Foreign Affairs":"#a27558","Society & Culture":"#5d8b7d","Business & Finance":"#a07a2c","Psychology & Mind":"#ad6d98","Personal Growth & Leadership":"#7b8847","Memoir & Biography":"#8675ab","Tech & Future":"#4e8a9b","Crime & Justice":"#c7575c","Religion & Faith":"#c4683d"}},"retro":{"group":"mood","label":"70s paperback","note":"Denim, harvest gold, avocado, pumpkin, dusty rose. Warm and a bit playful.","light":{"Politics & Power":"#2e5e8c","History & Foreign Affairs":"#8a4b1f","Society & Culture":"#4f7d5c","Business & Finance":"#d49a1f","Psychology & Mind":"#c0567a","Personal Growth & Leadership":"#6b7f2a","Memoir & Biography":"#7a4e9a","Tech & Future":"#2a8a8a","Crime & Justice":"#c2421f","Religion & Faith":"#e07b2a"},"dark":{"Politics & Power":"#5484b5","History & Foreign Affairs":"#b06e43","Society & Culture":"#608f6d","Business & Finance":"#d49a1f","Psychology & Mind":"#d4688c","Personal Growth & Leadership":"#7c913e","Memoir & Biography":"#966ab8","Tech & Future":"#409c9c","Crime & Justice":"#d75634","Religion & Faith":"#e07b2a"}},"nordic":{"group":"mood","label":"Nordic","note":"Dusty, greyed colours: slate blue, sage, clay, heather. Calm and very low-key.","light":{"Politics & Power":"#4a6a8a","History & Foreign Affairs":"#8a6a52","Society & Culture":"#5f8a7a","Business & Finance":"#b09a5a","Psychology & Mind":"#a0708a","Personal Growth & Leadership":"#7a8a5a","Memoir & Biography":"#7a6a9a","Tech & Future":"#5a8aa0","Crime & Justice":"#9a5a5a","Religion & Faith":"#c08a6a"},"dark":{"Politics & Power":"#6384a5","History & Foreign Affairs":"#9c7c63","Society & Culture":"#719c8c","Business & Finance":"#b09a5a","Psychology & Mind":"#a0708a","Personal Growth & Leadership":"#7a8a5a","Memoir & Biography":"#8c7cad","Tech & Future":"#5a8aa0","Crime & Justice":"#ad6b6b","Religion & Faith":"#c08a6a"}},"electric":{"group":"mood","label":"Electric","note":"Saturated screen colours: hot pink, cyan, lime, ultraviolet. Loud and modern.","light":{"Politics & Power":"#3355ff","History & Foreign Affairs":"#ff6a00","Society & Culture":"#00b894","Business & Finance":"#f5b400","Psychology & Mind":"#ff2d95","Personal Growth & Leadership":"#7ac70c","Memoir & Biography":"#9b51e0","Tech & Future":"#00a8f0","Crime & Justice":"#e8202a","Religion & Faith":"#1de9b6"},"dark":{"Politics & Power":"#4a72fe","History & Foreign Affairs":"#ff6a00","Society & Culture":"#00b894","Business & Finance":"#f5b400","Psychology & Mind":"#ff2d95","Personal Growth & Leadership":"#7ac70c","Memoir & Biography":"#ad65f5","Tech & Future":"#00a8f0","Crime & Justice":"#fe3d3e","Religion & Faith":"#1de9b6"}},"twotone":{"group":"system","label":"Warm world, cool mind","note":"The outward themes (politics, history, society, crime, faith, memoir) in reds and oranges; the inward ones (psychology, growth, business, tech) in blues and greens.","light":{"Politics & Power":"#b8352a","History & Foreign Affairs":"#d0672a","Society & Culture":"#e09a2f","Business & Finance":"#3f86b8","Psychology & Mind":"#3e5fb0","Personal Growth & Leadership":"#2e8b6f","Memoir & Biography":"#c06a7a","Tech & Future":"#2a9bb5","Crime & Justice":"#8c2338","Religion & Faith":"#a5523a"},"dark":{"Politics & Power":"#d24e40","History & Foreign Affairs":"#d0672a","Society & Culture":"#e09a2f","Business & Finance":"#5298cc","Psychology & Mind":"#597cd0","Personal Growth & Leadership":"#439d81","Memoir & Biography":"#c06a7a","Tech & Future":"#2a9bb5","Crime & Justice":"#c55866","Religion & Faith":"#ba654c"}},"monoblue":{"group":"system","label":"One blue","note":"Every theme a shade of one blue, darkest for the biggest. Elegant, but small themes are hard to tell apart and the lightest labels get faint.","light":{"Politics & Power":"#0b2545","History & Foreign Affairs":"#173f6e","Society & Culture":"#1f5591","Business & Finance":"#2b6aaa","Psychology & Mind":"#3a7fc0","Personal Growth & Leadership":"#4a90c9","Memoir & Biography":"#5b9fd1","Tech & Future":"#6aaed8","Crime & Justice":"#7bbde0","Religion & Faith":"#8ccbe6"},"dark":{"Politics & Power":"#49658a","History & Foreign Affairs":"#507aad","Society & Culture":"#578dce","Business & Finance":"#62a1e5","Psychology & Mind":"#70b5fa","Personal Growth & Leadership":"#88c8ff","Memoir & Biography":"#a9d9fe","Tech & Future":"#bee4fd","Crime & Justice":"#b8e6ff","Religion & Faith":"#b5e7fd"}},"sunset":{"group":"system","label":"Sunset","note":"One run from deep purple to gold, biggest theme darkest. Reads like a gradient rather than ten separate colours.","light":{"Politics & Power":"#3d1c5c","History & Foreign Affairs":"#6a2463","Society & Culture":"#92296a","Business & Finance":"#b8336a","Psychology & Mind":"#d4485d","Personal Growth & Leadership":"#e5644f","Memoir & Biography":"#ee8640","Tech & Future":"#f2a93b","Crime & Justice":"#e0b43a","Religion & Faith":"#c9a227"},"dark":{"Politics & Power":"#715196","History & Foreign Affairs":"#a05797","Society & Culture":"#c85c9a","Business & Finance":"#ed6597","Psychology & Mind":"#fd828e","Personal Growth & Leadership":"#fea494","Memoir & Biography":"#fec4a1","Tech & Future":"#fed7a6","Crime & Justice":"#feda7f","Religion & Faith":"#feda79"}},"safe":{"group":"system","label":"Colour-blind safe","note":"Built on the Okabe-Ito and Tol sets, which stay distinct for the common kinds of colour blindness.","light":{"Politics & Power":"#0072b2","History & Foreign Affairs":"#d55e00","Society & Culture":"#009e73","Business & Finance":"#e69f00","Psychology & Mind":"#cc79a7","Personal Growth & Leadership":"#999933","Memoir & Biography":"#882255","Tech & Future":"#56b4e9","Crime & Justice":"#332288","Religion & Faith":"#44aa99"},"dark":{"Politics & Power":"#2887c8","History & Foreign Affairs":"#d55e00","Society & Culture":"#009e73","Business & Finance":"#e69f00","Psychology & Mind":"#cc79a7","Personal Growth & Leadership":"#999933","Memoir & Biography":"#c05685","Tech & Future":"#56b4e9","Crime & Justice":"#7370db","Religion & Faith":"#44aa99"}}};
  const ACCENTS = {
    classic: { label: 'Classic blue', l: ['#3a6ea5', '#2c5680', '#2e6fb5', '#5b97d4', '#e9f0f7'], d: ['#7fb0e6', '#9cc2ec'] },
    ink: { label: 'Ink', l: ['#16161a', '#000000', '#3a3a40', '#9a9aa0', '#f1f0ed'], d: ['#f2f1ee', '#ffffff'] },
    forest: { label: 'Forest', l: ['#1f6b4f', '#17533d', '#2f9e6b', '#8fcfb0', '#e8f2ed'], d: ['#6cc59d', '#94d8b8'] },
    oxblood: { label: 'Oxblood', l: ['#8e2a2a', '#6f1f1f', '#b23a32', '#e3a39c', '#f7ecea'], d: ['#e8857d', '#f1aaa3'] },
    persimmon: { label: 'Persimmon', l: ['#cc3b22', '#a82c16', '#ec4b2e', '#f6ab9b', '#fdeeea'], d: ['#ff7a5e', '#ffa590'] },
    plum: { label: 'Plum', l: ['#6b3a7a', '#522b5e', '#8e4fa3', '#c9a3d6', '#f3ecf6'], d: ['#c597d6', '#dab8e6'] },
  };
  const PAGES = {
    white: { label: 'White', l: null, d: null },
    paper: { label: 'Warm paper', l: { paper: '#fbf9f5', paper2: '#f3efe7', band: '#f4f0e8', card: '#ffffff', ink: '#1d1a16', ink2: '#3a352e', muted: '#6e675d', line: '#e8e2d7' }, d: { paper: '#141311', paper2: '#1e1c19', band: '#1a1916', card: '#211f1c', ink: '#f3efe7', ink2: '#d3cdc2', muted: '#9d978c', line: '#37332d' } },
    cool: { label: 'Cool grey', l: { paper: '#f5f6f8', paper2: '#eceef2', band: '#eef0f3', card: '#ffffff', ink: '#14171c', ink2: '#323842', muted: '#626a76', line: '#e1e4e9' }, d: { paper: '#101215', paper2: '#1a1d22', band: '#15181c', card: '#1c2026', ink: '#eef1f5', ink2: '#cbd1d9', muted: '#949ba6', line: '#30353d' } },
  };
  const NAMES = Object.keys(PALETTES.current.light);
  const nice = (t) => (window.tname ? window.tname(t) : t);
  const ORIG = { light: Object.assign({}, THEME_COLORS_LIGHT), dark: Object.assign({}, THEME_COLORS_DARK) };
  const DEF = { accent: 'classic', accentHex: '', palette: 'current', custom: {}, page: 'white', mode: 'auto', open: false };
  let st;
  try { st = Object.assign({}, DEF, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { st = Object.assign({}, DEF); }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* private mode */ } };

  // ---- colour maths (OKLab) for dark-mode lifts and the "hard to tell apart" check
  const toLin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const fromLin = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
  function oklab(hex) {
    const [r, g, b] = [1, 3, 5].map((i) => toLin(parseInt(hex.slice(i, i + 2), 16) / 255));
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
  }
  function fromOklab(L, a, b) {
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
    const rgb = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
    return '#' + rgb.map((v) => Math.round(Math.min(1, Math.max(0, fromLin(Math.min(1, Math.max(0, v))))) * 255).toString(16).padStart(2, '0')).join('');
  }
  function lift(hex) { const [L, a, b] = oklab(hex); return L >= 0.6 ? hex : fromOklab(Math.max(L + 0.06, 0.6), a, b); }
  const dE = (x, y) => { const p = oklab(x), q = oklab(y); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) * 100; };

  // ---- what the current picks mean
  function themeSet(mode) {
    const base = PALETTES[st.palette] || PALETTES.current;
    const out = Object.assign({}, base[mode]);
    for (const [t, hex] of Object.entries(st.custom || {})) out[t] = mode === 'dark' ? lift(hex) : hex;
    out.Other = ORIG[mode].Other;
    return out;
  }
  function accentSet() {
    const a = ACCENTS[st.accent] || ACCENTS.classic;
    if (!st.accentHex) return a;
    const h = st.accentHex, [L, x, y] = oklab(h);
    return { l: [h, fromOklab(L - 0.08, x, y), fromOklab(L + 0.06, x, y), fromOklab(Math.min(L + 0.2, 0.85), x * 0.7, y * 0.7), fromOklab(0.96, x * 0.15, y * 0.15)], d: [lift(fromOklab(Math.max(L, 0.7), x, y)), fromOklab(Math.max(L + 0.1, 0.8), x, y)] };
  }
  const isDark = () => (window.isDark ? window.isDark() : false);

  // ---- 1. CSS custom properties: accent + page tone
  const styleEl = document.createElement('style');
  styleEl.id = 'cl-style';
  document.head.appendChild(styleEl);
  function cssVars() {
    const a = accentSet(), p = PAGES[st.page] || PAGES.white;
    const L = `--accent:${a.l[0]};--accent-deep:${a.l[1]};--accent-bright:${a.l[2]};--accent-soft:${a.l[3]};--accent-tint:${a.l[4]};--logo-2:${a.l[2]};--logo-3:${a.l[3]};`;
    const D = `--accent:${a.d[0]};--accent-deep:${a.d[1]};--accent-bright:${a.l[2]};--logo-2:${a.d[0]};`;
    const pv = (o) => (o ? `--paper:${o.paper};--paper2:${o.paper2};--shelf-band:${o.band};--card:${o.card};--ink:${o.ink};--ink2:${o.ink2};--muted:${o.muted};--line:${o.line};--btn:${o.ink};--on-btn:${o.paper};--tip-bg:${o.ink};` : '');
    const dark = D + pv(p.d) + (p.d ? `--tip-bg:#26262b;` : '');
    styleEl.textContent = `html:root{${L}${pv(p.l)}}\nhtml:root[data-theme="dark"]{${dark}}\n@media (prefers-color-scheme: dark){html:root:not([data-theme="light"]){${dark}}}`;
  }

  // ---- 2. light / dark
  function applyMode() {
    const r = document.documentElement;
    if (st.mode === 'auto') { if (!/[?&]theme=/.test(location.search)) r.removeAttribute('data-theme'); } else r.setAttribute('data-theme', st.mode);
  }

  // ---- 3. theme colours: THEME_COLORS for charts, and colours already written into the page
  let shown = null; // theme -> list of colours that may be in the DOM for it right now
  function rgbOf(hex) { return `rgb(${parseInt(hex.slice(1, 3), 16)}, ${parseInt(hex.slice(3, 5), 16)}, ${parseInt(hex.slice(5, 7), 16)})`; }
  let swaps = [];
  function buildSwaps(target) {
    swaps = [];
    for (const t of NAMES) {
      const olds = new Set((shown && shown[t]) || [ORIG.light[t], ORIG.dark[t]]);
      olds.add(ORIG.light[t]); olds.add(ORIG.dark[t]);
      for (const o of olds) {
        if (!o || o.toLowerCase() === target[t].toLowerCase()) continue;
        swaps.push([new RegExp(o, 'gi'), target[t]], [new RegExp(rgbOf(o).replace(/[()]/g, '\\$&'), 'g'), target[t]]);
      }
    }
  }
  function rewrite(root) {
    if (!swaps.length || !root.querySelectorAll) return;
    const els = [root, ...root.querySelectorAll('[style],[fill],[stroke],[stop-color]')];
    for (const el of els) {
      if (el.closest && el.closest('#clPanel,#clBtn')) continue;
      for (const at of ['style', 'fill', 'stroke', 'stop-color']) {
        const v = el.getAttribute && el.getAttribute(at);
        if (!v || !/#|rgb/.test(v)) continue;
        let nv = v; for (const [re, to] of swaps) nv = nv.replace(re, to);
        if (nv !== v) el.setAttribute(at, nv);
      }
    }
  }
  function applyThemes() {
    const L = themeSet('light'), D = themeSet('dark');
    Object.assign(THEME_COLORS_LIGHT, L); Object.assign(THEME_COLORS_DARK, D);
    if (window.applyPalette) window.applyPalette();
    const target = isDark() ? D : L;
    buildSwaps(target);
    rewrite(document.body);
    shown = {}; for (const t of NAMES) shown[t] = [target[t]];
    window.dispatchEvent(new Event('themechange'));
  }
  new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1 && !n.closest('#clPanel')) rewrite(n); })
    .observe(document.body, { childList: true, subtree: true });

  function applyAll() { applyMode(); cssVars(); applyThemes(); save(); render(); }

  // ---- the panel
  const css = document.createElement('style');
  css.textContent = `
#clBtn{position:fixed;left:16px;bottom:16px;z-index:9998;border:0;border-radius:999px;padding:10px 16px 10px 12px;font:700 13px Inter,system-ui,sans-serif;background:#16161a;color:#fff;box-shadow:0 8px 24px rgba(0,0,0,.25);cursor:pointer;display:flex;gap:8px;align-items:center}
#clBtn i{display:inline-flex;gap:1px}#clBtn i b{width:5px;height:14px;border-radius:1px;display:block}
#clPanel{position:fixed;left:16px;bottom:66px;z-index:9999;width:340px;max-height:calc(100vh - 100px);overflow:auto;background:#fff;color:#16161a;border:1px solid #ddd;border-radius:16px;box-shadow:0 18px 50px rgba(0,0,0,.28);padding:16px 16px 14px;font:13px/1.4 Inter,system-ui,sans-serif}
#clPanel[hidden]{display:none}
#clPanel h4{margin:14px 0 6px;font:800 11px system-ui;letter-spacing:.1em;text-transform:uppercase;color:#777}
#clPanel h4:first-of-type{margin-top:0}
#clPanel .cl-top{display:flex;justify-content:space-between;align-items:center;margin-bottom:8px}
#clPanel .cl-top b{font:800 15px Archivo,system-ui,sans-serif}
#clPanel .cl-x{border:0;background:none;font-size:20px;cursor:pointer;color:#666}
#clPanel .cl-row{display:flex;flex-wrap:wrap;gap:6px}
#clPanel .cl-o{border:1px solid #d6d4cf;background:#fff;color:#16161a;border-radius:999px;padding:5px 10px 5px 6px;font:600 12px system-ui;cursor:pointer;display:inline-flex;gap:6px;align-items:center}
#clPanel .cl-o[aria-pressed="true"]{background:#16161a;color:#fff;border-color:#16161a}
#clPanel .cl-o .dot{width:14px;height:14px;border-radius:50%;border:1px solid rgba(0,0,0,.15)}
#clPanel .cl-o .sw{display:inline-flex;gap:1px}#clPanel .cl-o .sw i{width:6px;height:14px;border-radius:1px;display:block}
#clPanel .cl-sub{font:600 11px system-ui;color:#999;margin:8px 0 4px}
#clPanel .cl-pnote{margin:8px 0 0;font-size:12px;color:#555;background:#f5f4f1;border-radius:8px;padding:7px 9px}
#clPanel .cl-themes{display:grid;grid-template-columns:1fr 1fr;gap:4px 10px;margin-top:8px}
#clPanel .cl-t{display:flex;align-items:center;gap:6px;font-size:12px;min-width:0}
#clPanel .cl-t span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#clPanel input[type=color]{width:26px;height:22px;border:1px solid #ccc;border-radius:5px;padding:0;background:none;cursor:pointer;flex:none}
#clPanel .cl-warn{margin-top:8px;font-size:12px;padding:7px 9px;border-radius:8px}
#clPanel .cl-warn.ok{background:#e1f3ea;color:#16603f}#clPanel .cl-warn.meh{background:#fdf1dc;color:#7a4b00}
#clPanel .cl-acts{display:flex;gap:8px;margin-top:14px}
#clPanel .cl-acts button{flex:1;border:1px solid #16161a;border-radius:999px;padding:8px;font:700 12px system-ui;cursor:pointer;background:#fff;color:#16161a}
#clPanel .cl-acts button.pri{background:#16161a;color:#fff}
#clPanel .cl-note{color:#777;font-size:11.5px;margin-top:10px}
@media (max-width:640px){#clPanel{left:8px;right:8px;width:auto;bottom:62px}}`;
  document.head.appendChild(css);
  const btn = document.createElement('button');
  btn.id = 'clBtn'; btn.type = 'button'; btn.setAttribute('aria-controls', 'clPanel');
  const panel = document.createElement('div');
  panel.id = 'clPanel'; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Colour lab');
  document.body.appendChild(btn); document.body.appendChild(panel);
  btn.addEventListener('click', () => { st.open = !st.open; save(); render(); });

  function opt(group, key, label, sw, on) { return `<button type="button" class="cl-o" data-g="${group}" data-k="${key}" aria-pressed="${on}">${sw}${label}</button>`; }
  function closest() {
    const cur = themeSet('light'); let best = [99, '', ''];
    for (let i = 0; i < NAMES.length; i++) for (let j = i + 1; j < NAMES.length; j++) { const d = dE(cur[NAMES[i]], cur[NAMES[j]]); if (d < best[0]) best = [d, NAMES[i], NAMES[j]]; }
    return best;
  }
  function render() {
    const a = accentSet(), cur = themeSet('light');
    btn.innerHTML = `<i><b style="background:${a.l[0]}"></b>${NAMES.slice(0, 5).map((t) => `<b style="background:${cur[t]}"></b>`).join('')}</i>Colours`;
    panel.hidden = !st.open; btn.setAttribute('aria-expanded', String(!!st.open));
    if (!st.open) return;
    const [d, x, y] = closest();
    panel.innerHTML = `<div class="cl-top"><b>Colour lab</b><button type="button" class="cl-x" aria-label="Close">&times;</button></div>
<h4>Accent</h4><div class="cl-row">${Object.entries(ACCENTS).map(([k, o]) => opt('accent', k, o.label, `<span class="dot" style="background:${o.l[0]}"></span>`, !st.accentHex && st.accent === k)).join('')}
<label class="cl-o" aria-pressed="${!!st.accentHex}"><input type="color" id="clAccent" value="${st.accentHex || (ACCENTS[st.accent] || ACCENTS.classic).l[0]}">Custom</label></div>
<h4>Theme colours</h4>${[['near', 'Close to today'], ['mood', 'Moods'], ['system', 'Systems']].map(([g, gl]) => `<div class="cl-sub">${gl}</div><div class="cl-row">${Object.entries(PALETTES).filter(([, o]) => o.group === g).map(([k, o]) => opt('palette', k, o.label, `<span class="sw">${Object.values(o.light).map((c) => `<i style="background:${c}"></i>`).join('')}</span>`, st.palette === k)).join('')}</div>`).join('')}
<p class="cl-pnote">${(PALETTES[st.palette] || PALETTES.current).note}</p>
<div class="cl-themes">${NAMES.map((t) => `<label class="cl-t"><input type="color" data-t="${t}" value="${cur[t]}"><span>${nice(t)}</span></label>`).join('')}</div>
<div class="cl-warn ${d >= 11 ? 'ok' : 'meh'}">${d >= 11 ? 'Every pair of theme colours is easy to tell apart.' : `Closest pair: <b>${nice(x)}</b> and <b>${nice(y)}</b> (${d.toFixed(1)}; aim for 11+).`}</div>
<h4>Page</h4><div class="cl-row">${Object.entries(PAGES).map(([k, o]) => opt('page', k, o.label, `<span class="dot" style="background:${(o.l && o.l.paper) || '#fff'}"></span>`, st.page === k)).join('')}</div>
<h4>Mode</h4><div class="cl-row">${[['auto', 'Follow system'], ['light', 'Light'], ['dark', 'Dark']].map(([k, l]) => opt('mode', k, l, '', st.mode === k)).join('')}</div>
<div class="cl-acts"><button type="button" class="pri" id="clCopy">Copy my picks</button><button type="button" id="clReset">Reset</button></div>
<p class="cl-note">Dev site only. Picks stay in this browser and follow you page to page. Cover maps redraw on the next page load.</p>`;
    panel.querySelector('.cl-x').onclick = () => { st.open = false; save(); render(); };
    panel.querySelectorAll('.cl-o[data-g]').forEach((b) => b.addEventListener('click', () => {
      const g = b.dataset.g, k = b.dataset.k;
      if (g === 'accent') { st.accent = k; st.accentHex = ''; }
      else if (g === 'palette') { st.palette = k; st.custom = {}; }
      else st[g] = k;
      applyAll();
    }));
    panel.querySelector('#clAccent').addEventListener('input', (e) => { st.accentHex = e.target.value; cssVars(); save(); });
    panel.querySelector('#clAccent').addEventListener('change', () => render());
    panel.querySelectorAll('input[data-t]').forEach((inp) => {
      inp.addEventListener('input', () => { st.custom = Object.assign({}, st.custom, { [inp.dataset.t]: inp.value }); applyThemes(); save(); });
      inp.addEventListener('change', () => render());
    });
    panel.querySelector('#clCopy').onclick = (e) => {
      const L = themeSet('light'), A = accentSet();
      const txt = `Colour lab picks\nAccent: ${st.accentHex ? 'custom ' + st.accentHex : (ACCENTS[st.accent] || {}).label} (${A.l[0]})\nTheme colours: ${(PALETTES[st.palette] || {}).label}${Object.keys(st.custom || {}).length ? ' + edits' : ''}\n${NAMES.map((t) => `  ${nice(t)}: ${L[t]}`).join('\n')}\nPage: ${(PAGES[st.page] || {}).label}`;
      (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => { e.target.textContent = 'Copied'; setTimeout(() => { e.target.textContent = 'Copy my picks'; }, 1500); }, () => window.prompt('Copy this:', txt));
    };
    panel.querySelector('#clReset').onclick = () => { st = Object.assign({}, DEF, { open: true }); applyAll(); };
  }

  applyAll();
})();
