// tools/og/next.mjs — PROTOTYPE of the next link-preview cards (Dec 2026), for review only.
//
// Nothing in the production build imports this. tools/og/next-run.mjs renders it with the
// same data the real cards get. One idea for every card: words on white, and one panel of
// colour that carries whole covers (never cropped). Panel colour = the page's theme colour,
// or the site accent. `tone` is the one open choice: 'solid' (full colour) or 'soft' (tint).
import path from 'node:path';
import fs from 'node:fs';
import sharp from 'sharp';
import { h, C, W, H, SRC, THEME_COLORS, loadCover, shade, splitTitle, readLine } from './lib.mjs';
import { ACCENT, LOGO } from '../accent.mjs';

const PAD = 60;
const LOCK = 44;                 // lockup height
export const curl = (s) => String(s || '').replace(/[\u2015\u2012]/g, '—').replace(/\u2011/g, '-').replace(/[\u200b-\u200f\u2028\u2029]/g, '').replace(/(\w)'(\w)/g, '$1’$2').replace(/(\w)'/g, '$1’').replace(/'/g, '‘').replace(/"([^"]*)"/g, '“$1”');
const mix = (hex, p) => shade(hex, p);          // p% toward white
const themeColor = (b) => THEME_COLORS[(b.themes || [])[0]] || THEME_COLORS.Other;

/** Colours for a panel in the chosen tone. */
function panelColours(color, tone) {
  return tone === 'solid'
    ? { bg: color, fg: '#ffffff', line: 'rgba(255,255,255,.55)', chip: '#ffffff' }
    : { bg: mix(color, 86), fg: C.ink, line: color, chip: '#ffffff' };
}

const lockup = () => h('div', { style: { display: 'flex', alignItems: 'center' } },
  h('svg', { width: LOCK, height: LOCK, viewBox: '6 6 30 28' },
    h('rect', { x: 8, y: 9, width: 9, height: 23, rx: 1.5, fill: LOGO.light[0] }),
    h('rect', { x: 17.5, y: 11, width: 8, height: 21, rx: 1.5, fill: LOGO.light[1] }),
    h('rect', { x: 25, y: 8, width: 8, height: 24, rx: 1.5, transform: 'rotate(7 29 20)', fill: LOGO.light[2] })),
  h('div', { style: { display: 'flex', marginLeft: 12, fontFamily: 'Archivo', fontWeight: 800, fontSize: 30, letterSpacing: '-0.02em', color: C.ink } }, 'Alex’s Bookshelf'));

/** The shared frame: words left on white, art on a full-height panel at the right. */
function frame({ panelW, color, tone, words, art, panelBg }) {
  const p = panelColours(color, tone);
  return h('div', { style: { display: 'flex', width: W, height: H, backgroundColor: '#ffffff', fontFamily: 'Inter' } },
    h('div', { style: { display: 'flex', flexDirection: 'column', width: W - panelW, height: H, paddingTop: 48, paddingBottom: 44, paddingLeft: PAD, paddingRight: 40 } },
      lockup(),
      h('div', { style: { display: 'flex', flexDirection: 'column', flex: 1, justifyContent: 'center' } }, ...words),
      h('div', { style: { display: 'flex', fontFamily: 'Archivo', fontWeight: 600, fontSize: 24, color: C.muted } }, 'bookshelf.drost.us')),
    h('div', { style: { position: 'relative', display: 'flex', width: panelW, height: H, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', backgroundColor: panelBg || p.bg } }, art));
}

const txt = (s, st) => h('div', { style: { display: 'block', ...st } }, s);

/** Biggest size at which the longest word fits the column. */
const fitSize = (title, width, max) => Math.min(max, Math.floor(width / (Math.max(...title.split(/\s+/).map((w) => w.length)) * 0.6)));

// ------------------------------------------------------------------ covers
function coverImg(book, cover, w, hgt, big = false) {
  const sh = big ? '0 18px 44px rgba(0,0,0,.34)' : w > 80 ? '0 8px 20px rgba(0,0,0,.26)' : w > 40 ? '0 3px 8px rgba(0,0,0,.24)' : 'none';
  const r = big ? 8 : w > 80 ? 5 : w > 40 ? 3 : 1;
  if (!cover) {
    const c = themeColor(book);
    return h('div', { style: { display: 'flex', width: w, height: hgt, borderRadius: r, backgroundColor: shade(c, -12), alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: w * 0.08, color: '#fff', fontFamily: 'Archivo', fontWeight: 700, fontSize: Math.max(4, w * 0.11), boxShadow: sh } }, w > 60 ? curl(book.shortTitle || book.title) : '');
  }
  return h('img', { src: cover.uri, width: cover.width, height: cover.height, style: { borderRadius: r, boxShadow: sh, ...(w > 40 ? { border: '1px solid rgba(255,255,255,.38)' } : {}) } });
}

/** A grid of whole covers that fills boxW x boxH as well as n 2:3 cells can. */
async function grid(books, boxW, boxH, gap, under) {
  const n = books.length, lab = under ? 46 : 0;
  let best = { w: 0 };
  for (let cols = 1; cols <= n; cols++) {
    const rows = Math.ceil(n / cols);
    const w = Math.min((boxW - gap * (cols - 1)) / cols, ((boxH - gap * (rows - 1)) / rows - lab) / 1.5);
    // a nearly empty last row looks unfinished, so a fuller one wins even at a slightly smaller size
    const last = (n - 1) % cols + 1, score = w * (last / cols >= 0.7 || n < 6 ? 1 : 0.86);
    if (score > (best.score || 0)) best = { w, cols, rows, score };
  }
  const w = Math.floor(best.w), hh = Math.floor(w * 1.5);
  const cells = await Promise.all(books.map(async (b, i) => h('div', { style: { display: 'flex', flexDirection: 'column', alignItems: 'center', width: w } },
    h('div', { style: { display: 'flex', width: w, height: hh, alignItems: 'center', justifyContent: 'center' } }, coverImg(b, b.hasCover === false ? null : await loadCover(b.id, w, hh), w, hh)),
    under ? under(b, i) : null)));
  const rowsOut = [];
  for (let i = 0; i < n; i += best.cols) rowsOut.push(cells.slice(i, i + best.cols));
  return h('div', { style: { display: 'flex', flexDirection: 'column', alignItems: 'center' } },
    ...rowsOut.map((r, ri) => h('div', { style: { display: 'flex', justifyContent: 'center', marginTop: ri ? gap : 0 } },
      ...r.map((c, i) => h('div', { style: { display: 'flex', marginLeft: i ? gap : 0 } }, c)))));
}

// ------------------------------------------------------------------ book
export async function bookNext(b, tone) {
  const panelW = 450, colW = W - panelW - PAD - 40;
  const color = themeColor(b);
  const { main, sub } = splitTitle(b.title);
  const n = main.length;
  const base = n <= 14 ? 88 : n <= 26 ? 76 : n <= 40 ? 64 : n <= 70 ? 52 : 44;
  const size = Math.min(fitSize(main, colW, base), sub.length > 110 ? 60 : 88);
  const subSize = sub.length > 130 ? 27 : sub.length > 80 ? 30 : 34;
  const cover = b.hasCover === false ? null : await loadCover(b.id, 366, 534);
  const when = readLine(b.dateRead), links = (b.connections || b.conn || []).length;
  const meta = [when, links > 1 ? `linked to ${links} other books` : ''].filter(Boolean).join(' · ');
  return frame({ panelW, color, tone,
    words: [
      txt(curl(main), { fontFamily: 'Archivo', fontWeight: 800, fontSize: size, lineHeight: 1.03, letterSpacing: '-0.028em', color: C.ink, lineClamp: 4 }),
      sub ? txt(curl(sub), { fontFamily: 'Archivo', fontWeight: 600, fontSize: subSize, lineHeight: 1.22, letterSpacing: '-0.01em', color: C.ink2, marginTop: 14, lineClamp: 4 }) : null,
      txt(b.author || '', { fontWeight: 600, fontSize: 29, color: C.ink, marginTop: 22, lineClamp: 2 }),
      meta ? txt(meta, { fontSize: 24, color: C.muted, marginTop: 8 }) : null,
    ],
    art: coverImg(b, cover, 356, 534, true) });
}

// ------------------------------------------------------------------ everything else
const PW = 690, COL = W - PW - PAD - 40, BOX = [PW - 84, H - 84];
const words = (title, sub, lead) => {
  const size = fitSize(title, COL, title.length > 24 || (lead && title.split(' ').length > 2) ? 58 : 72);
  return [lead || null,
    txt(title, { fontFamily: 'Archivo', fontWeight: 800, fontSize: size, lineHeight: 1.03, letterSpacing: '-0.03em', color: C.ink, marginTop: lead ? 24 : 0 }),
    sub ? txt(sub, { fontSize: 29, lineHeight: 1.35, color: C.ink2, marginTop: 18 }) : null];
};
const section = async ({ title, sub, lead, color = ACCENT.bright, art, tone, panelBg }) =>
  frame({ panelW: PW, color, tone, words: words(title, sub, lead), art: await art(panelColours(color, tone)), panelBg });

const covers = (books, gap = 22) => () => grid(books, BOX[0], BOX[1], gap);
const abs = (x, y, w, hh, child) => h('div', { style: { position: 'absolute', left: x - w / 2, top: y - hh / 2, width: w, height: hh, display: 'flex', alignItems: 'center', justifyContent: 'center' } }, child);
const svgLayer = (...kids) => h('svg', { width: PW, height: H, viewBox: `0 0 ${PW} ${H}`, style: { position: 'absolute', left: 0, top: 0 } }, ...kids);
const layer = (...kids) => h('div', { style: { position: 'relative', display: 'flex', width: PW, height: H } }, ...kids);

async function face(slug, d, ring) {
  const f = path.join(SRC, 'assets/authors', `${slug}.jpg`);
  if (!fs.existsSync(f)) return null;
  const buf = await sharp(f).resize(d * 2, d * 2, { fit: 'cover' }).jpeg({ quality: 88 }).toBuffer();
  return h('img', { src: `data:image/jpeg;base64,${buf.toString('base64')}`, width: d, height: d, style: { borderRadius: d, border: ring } });
}

const fmt = (n) => n.toLocaleString('en-US');
const plural = (n, w) => `${fmt(n)} ${w}${n === 1 ? '' : 's'}`;

/** Every non-book card, as [name, page label, () => tree]. */
export function sectionsNext(d, tone) {
  const { orderedRead, themeIndex, yearIndex, authorIndex, currentlyReading, tbr, site, picks, drafts } = d;
  const has = (b) => b.hasCover;
  const out = [];
  const add = (name, label, o) => out.push([name, label, () => section({ ...o, tone })]);
  const read = orderedRead.filter(has);

  add('home', 'Home', { title: 'Alex Drost’s Bookshelf', sub: `${fmt(site.readCount)} books read, summarised and linked by hand.`, art: covers(read.slice(0, 6)) });

  const step = Math.floor(read.length / 15);
  add('library', 'Library', { title: 'The full library', sub: `${fmt(site.readCount)} books read`, art: covers(Array.from({ length: 15 }, (_, i) => read[i * step + 7]), 18) });

  add('themes', 'Themes', { title: 'Ten themes', sub: `${fmt(site.readCount)} books, sorted by what they’re about`, art: async () => {
    const used = new Set();
    const tiles = await Promise.all(themeIndex.map((t) => { const b = t.books.find((x) => x.hasCover && !used.has(x.id)); used.add(b.id); return [t, b]; })
      .map(async ([t, b]) => h('div', { style: { display: 'flex', width: PW / 5, height: H / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: panelColours(THEME_COLORS[t.source], tone).bg } },
        coverImg(b, await loadCover(b.id, 106, 159), 106, 159))));
    return h('div', { style: { display: 'flex', flexWrap: 'wrap', width: PW, height: H } }, ...tiles);
  } });

  for (const t of themeIndex) add(`theme-${t.slug}`, t.name, { title: t.name, sub: plural(t.books.length, 'book'), color: THEME_COLORS[t.source], art: covers(t.books.filter(has).slice(0, 6)) });

  const faces = authorIndex.filter((a) => fs.existsSync(path.join(SRC, 'assets/authors', `${a.slug}.jpg`))).slice().sort((a, b) => b.books.length - a.books.length);
  add('authors', 'Authors', { title: 'The authors I keep coming back to', sub: `${authorIndex.length} writers with two or more books here`, art: async () => {
    const imgs = await Promise.all(faces.slice(0, 12).map((a) => face(a.slug, 136, '5px solid #ffffff')));
    return h('div', { style: { display: 'flex', flexWrap: 'wrap', width: 4 * 158, justifyContent: 'center' } }, ...imgs.map((i) => h('div', { style: { display: 'flex', margin: 11 } }, i)));
  } });
  for (const a of authorIndex) {
    out.push([`author-${a.slug}`, a.name, async () => section({ tone, title: a.name, sub: plural(a.books.length, 'book') + ' read', color: THEME_COLORS[(a.themes[0] || {}).source] || THEME_COLORS.Other,
      lead: await face(a.slug, a.name.split(' ').length > 2 ? 124 : 148, '1px solid #e7e6e2'), art: covers(a.books.filter(has).slice(0, 6)) })]);
  }

  for (const y of yearIndex) {
    const pages = y.books.reduce((n, b) => n + (b.pagesNum || 0), 0);
    out.push([`year-${y.year}`, String(y.year), () => section({ tone, title: String(y.year), sub: `${plural(y.books.length, 'book')}, ${fmt(pages)} pages`, art: covers(y.books, y.books.length > 30 ? 9 : 18) })]);
  }

  // one standout (or the most linked book) per year, with the year under it
  add('timeline', 'Timeline', { title: 'Reading over time', sub: `${yearIndex[0].year} to ${yearIndex[yearIndex.length - 1].year}, year by year`, art: (p) => {
    const best = yearIndex.slice(-6).map((y) => y.books.filter(has).slice().sort((a, b) => (b.standout - a.standout) || (b.connections.length - a.connections.length))[0]);
    return grid(best, BOX[0], BOX[1], 22, (b) => h('div', { style: { display: 'flex', marginTop: 8, fontFamily: 'Archivo', fontWeight: 800, fontSize: 30, color: p.fg } }, String(b.yearRead)));
  } });

  add('analytics', 'Analytics', { title: 'Reading analytics', sub: `${fmt(site.readCount)} books and ${fmt(site.totalPages)} pages`, art: (p) => {
    const ys = yearIndex.filter((y) => +y.year >= 2022), max = Math.max(...ys.map((y) => y.books.length));
    const col = tone === 'solid' ? '#ffffff' : ACCENT.bright;
    return h('div', { style: { display: 'flex', alignItems: 'flex-end', height: 530 } }, ...ys.map((y, i) => h('div', { style: { display: 'flex', flexDirection: 'column', alignItems: 'center', marginLeft: i ? 22 : 0 } },
      h('div', { style: { display: 'flex', fontFamily: 'Archivo', fontWeight: 800, fontSize: 38, color: p.fg } }, String(y.books.length)),
      h('div', { style: { display: 'flex', width: 100, height: Math.round(400 * y.books.length / max), marginTop: 8, borderRadius: 8, backgroundColor: col } }),
      h('div', { style: { display: 'flex', marginTop: 10, fontFamily: 'Archivo', fontWeight: 700, fontSize: 28, color: p.fg } }, String(y.year)))));
  } });

  add('connections', 'Connections', { title: 'The web of connections', sub: `${fmt(site.uniqueConnections)} links between books, each one made by hand`, art: async (p) => {
    const hub = read.slice().sort((a, b) => b.connections.length - a.connections.length || String(a.id).localeCompare(String(b.id)))[0];
    const sats = hub.connections.map((c) => c.book).filter(has).sort((a, b) => b.connections.length - a.connections.length).slice(0, 8);
    const pos = sats.map((_, i) => { const t = -Math.PI / 2 + (i * 2 * Math.PI) / sats.length; return [PW / 2 + 268 * Math.cos(t), H / 2 + 226 * Math.sin(t)]; });
    return layer(svgLayer(...pos.map(([x, y]) => h('line', { x1: PW / 2, y1: H / 2, x2: x, y2: y, stroke: p.line, strokeWidth: 4 }))),
      ...await Promise.all(sats.map(async (b, i) => abs(...pos[i], 92, 138, coverImg(b, await loadCover(b.id, 92, 138), 92, 138)))),
      abs(PW / 2, H / 2, 168, 252, coverImg(hub, await loadCover(hub.id, 152, 228), 152, 228)));
  } });

  add('map', 'Shelf map', { title: 'The shelf map', sub: `All ${fmt(site.readCount)} covers on one map you can move around`, art: () => grid(orderedRead, PW - 48, H - 48, 5) });

  add('up-next', 'Up next', { title: 'Up next', sub: `${currentlyReading.length} on the go, ${tbr.length} waiting`, art: covers([...currentlyReading, ...tbr].filter(has).slice(0, 6)) });
  add('recommendations', 'Recommendations', { title: 'Books I’d actually recommend', sub: `${picks.length} standouts from ${fmt(site.readCount)} books`, art: covers(picks.filter(has).slice(0, 6)) });

  if (drafts['/topics-draft']) {
    const topics = JSON.parse(drafts['/topics-draft'].topicRows);
    add('topics', 'Topics', { title: 'Topics', sub: `${topics.length} subjects, sized by how much I’ve read`, art: () => {
      const T = topics.filter((t) => t.t.length < 26).slice(0, 13), k = 100 / Math.sqrt(T[0].n), placed = [];
      for (const t of T) {                       // greedy spiral packing, deterministic
        const r = Math.max(50, k * Math.sqrt(t.n));
        for (let a = 0; a < 4000; a++) {
          const q = a * 0.11, x = PW / 2 + q * 1.25 * Math.cos(q), y = H / 2 + q * 1.1 * Math.sin(q);
          if (x - r < 14 || x + r > PW - 14 || y - r < 14 || y + r > H - 14) continue;
          if (placed.every((o) => Math.hypot(o.x - x, o.y - y) > o.r + r + 8)) { placed.push({ ...t, x, y, r }); break; }
        }
      }
      return layer(...placed.map((t) => abs(t.x, t.y, t.r * 2, t.r * 2, h('div', { style: { display: 'flex', width: t.r * 2, height: t.r * 2, borderRadius: t.r, alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: t.r * 0.12, backgroundColor: '#ffffff', color: tone === 'solid' ? ACCENT.deep : t.c, fontFamily: 'Archivo', fontWeight: 700, lineHeight: 1.1,
        fontSize: Math.min(34, (t.r * 1.72) / (Math.max(...t.t.split(' ').map((w) => w.length)) * 0.6)) } }, t.t))));
    } });
  }
  if (drafts['/paths-draft']) {
    const trails = drafts['/paths-draft'].trails;
    const t = trails.find((x) => x.steps.every((s) => s.book.hasCover)) || trails[0];
    add('paths', 'Reading paths', { title: 'Reading paths', sub: `${trails.length} trails, each book linked to the next`, art: async (p) => {
      const n = t.steps.length, cw = n > 6 ? 138 : 150, ch = cw * 1.5, x0 = 42 + cw / 2, dx = (PW - 84 - cw) / (n - 1);
      const pos = t.steps.map((_, i) => [x0 + i * dx, i % 2 ? H / 2 + 134 : H / 2 - 134]);
      return layer(svgLayer(h('polyline', { points: pos.map((q) => q.join(',')).join(' '), fill: 'none', stroke: p.line, strokeWidth: 7, strokeLinejoin: 'round' })),
        ...await Promise.all(t.steps.map(async (s, i) => abs(...pos[i], cw, ch, coverImg(s.book, await loadCover(s.book.id, cw, ch), cw, ch)))));
    } });
  }
  if (drafts['/shelf-draft']) {
    const rows = JSON.parse(drafts['/shelf-draft'].spineRows);
    add('shelf', 'The shelf', { title: 'The shelf', sub: `${fmt(site.readCount)} spines, colored from their covers`, art: (p) => {
      let i = 0; const shelves = [];
      for (let s = 0; s < 3; s++) {
        const sp = []; let w = 0;
        while (i < rows.length) { const pg = rows[i][5] || 280, sw = Math.round(Math.max(13, Math.min(34, pg / 17))); if (w + sw + 2 > BOX[0]) break; sp.push(h('div', { style: { display: 'flex', width: sw, height: 118 + ((i * 37) % 38), marginRight: 2, borderRadius: 2, backgroundColor: rows[i][6] } })); w += sw + 2; i++; }
        shelves.push(h('div', { style: { display: 'flex', flexDirection: 'column', width: BOX[0], marginTop: s ? 26 : 0 } }, h('div', { style: { display: 'flex', alignItems: 'flex-end', justifyContent: 'center' } }, ...sp), h('div', { style: { display: 'flex', height: 8, width: BOX[0], borderRadius: 3, backgroundColor: tone === 'solid' ? '#ffffff' : C.ink } })));
      }
      return h('div', { style: { display: 'flex', flexDirection: 'column' } }, ...shelves);
    } });
  }
  return out;
}
