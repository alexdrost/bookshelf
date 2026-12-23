// tools/og/next.mjs — PROTOTYPE of the next link-preview cards (Dec 2026), for review only.
//
// Nothing in the production build imports this. tools/og/next-run.mjs renders it with the
// same data the real cards get. One idea for every card: words on white, and one panel of
// background that carries whole covers (never cropped). Theme colours are never used behind
// covers (Alex, 22 Dec 2026); they appear only as a small mark on theme cards. The
// background is one light stone grey on every card; the site blue is for small accents only.
import path from 'node:path';
import fs from 'node:fs';
import sharp from 'sharp';
import { h, C, W, H, SRC, THEME_COLORS, loadCover, shade, splitTitle, readLine } from './lib.mjs';
import { ACCENT, LOGO } from '../accent.mjs';

const PAD = 60;
const LOCK = 44;                 // lockup height
export const curl = (s) => String(s || '').replace(/[\u2015\u2012]/g, '—').replace(/\u2011/g, '-').replace(/[\u200b-\u200f\u2028\u2029]/g, '').replace(/(\w)'(\w)/g, '$1’$2').replace(/(\w)'/g, '$1’').replace(/'/g, '‘').replace(/"([^"]*)"/g, '“$1”');
const themeColor = (b) => THEME_COLORS[(b.themes || [])[0]] || THEME_COLORS.Other;

const STONE = '#eeece7';

const lockup = () => h('div', { style: { display: 'flex', alignItems: 'center' } },
  h('svg', { width: LOCK, height: LOCK, viewBox: '6 6 30 28' },
    h('rect', { x: 8, y: 9, width: 9, height: 23, rx: 1.5, fill: LOGO.light[0] }),
    h('rect', { x: 17.5, y: 11, width: 8, height: 21, rx: 1.5, fill: LOGO.light[1] }),
    h('rect', { x: 25, y: 8, width: 8, height: 24, rx: 1.5, transform: 'rotate(7 29 20)', fill: LOGO.light[2] })),
  h('div', { style: { display: 'flex', marginLeft: 12, fontFamily: 'Archivo', fontWeight: 800, fontSize: 30, letterSpacing: '-0.02em', color: C.ink } }, 'Alex’s Bookshelf'));

/** The shared frame: words left on white, art on a full-height panel at the right. */
function frame({ panelW, words, art }) {
  return h('div', { style: { display: 'flex', width: W, height: H, backgroundColor: '#ffffff', fontFamily: 'Inter' } },
    h('div', { style: { display: 'flex', flexDirection: 'column', width: W - panelW, height: H, paddingTop: 48, paddingBottom: 44, paddingLeft: PAD, paddingRight: 40 } },
      lockup(),
      h('div', { style: { display: 'flex', flexDirection: 'column', flex: 1, justifyContent: 'center' } }, ...words),
      h('div', { style: { display: 'flex', fontFamily: 'Archivo', fontWeight: 600, fontSize: 24, color: C.muted } }, 'bookshelf.drost.us')),
    h('div', { style: { position: 'relative', display: 'flex', width: panelW, height: H, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', backgroundColor: STONE } }, art));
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
export async function bookNext(b, alt = 'a') {
  const panelW = 450, colW = W - panelW - PAD - 40;
  const { main, sub } = splitTitle(b.title);
  const n = main.length;
  const base = n <= 14 ? 88 : n <= 26 ? 76 : n <= 40 ? 64 : n <= 70 ? 52 : 44;
  const size = Math.min(fitSize(main, colW, base), sub.length > 110 ? 60 : 88);
  const subSize = sub.length > 130 ? 27 : sub.length > 80 ? 30 : 34;
  const cover = b.hasCover === false ? null : await loadCover(b.id, 366, 534);
  const meta = readLine(b.dateRead);
  const words = [
      txt(curl(main), { fontFamily: 'Archivo', fontWeight: 800, fontSize: size, lineHeight: 1.03, letterSpacing: '-0.028em', color: C.ink, lineClamp: 4 }),
      sub ? txt(curl(sub), { fontFamily: 'Archivo', fontWeight: 600, fontSize: subSize, lineHeight: 1.22, letterSpacing: '-0.01em', color: C.ink2, marginTop: 14, lineClamp: 4 }) : null,
      txt(b.author || '', { fontWeight: 600, fontSize: 29, color: C.ink, marginTop: 22, lineClamp: 2 }),
      meta ? txt(meta, { fontSize: 24, color: C.muted, marginTop: 8 }) : null,
    ];
  const art = coverImg(b, cover, 356, 534, true);
  if (alt === 'a') return frame({ panelW, words, art });
  const column = (bg) => h('div', { style: { display: 'flex', flexDirection: 'column', width: W - panelW, height: H, paddingTop: 48, paddingBottom: 44, paddingLeft: alt === 'b' ? 52 : 16, paddingRight: 48, backgroundColor: bg } },
    lockup(), h('div', { style: { display: 'flex', flexDirection: 'column', flex: 1, justifyContent: 'center' } }, ...words), domain());
  // b: cover first, as on today's card. c: no split, everything on one stone ground.
  return h('div', { style: { display: 'flex', width: W, height: H, backgroundColor: STONE, fontFamily: 'Inter' } },
    h('div', { style: { display: 'flex', width: panelW, height: H, alignItems: 'center', justifyContent: 'center' } }, art), column(alt === 'b' ? '#ffffff' : STONE));
}

// ------------------------------------------------------------------ everything else
const PW = 690, COL = W - PW - PAD - 40, BOX = [PW - 84, H - 84];
const words = (title, sub, lead) => {
  const size = fitSize(title, COL, title.length > 24 || (lead && title.split(' ').length > 2) ? 58 : 72);
  return [lead || null,
    txt(title, { fontFamily: 'Archivo', fontWeight: 800, fontSize: size, lineHeight: 1.03, letterSpacing: '-0.03em', color: C.ink, marginTop: lead ? 24 : 0 }),
    sub ? txt(sub, { fontSize: 29, lineHeight: 1.35, color: C.ink2, marginTop: 18 }) : null];
};
const section = async ({ title, sub, lead, art, custom }) =>
  frame({ panelW: PW, words: custom || words(title, sub, lead), art: await art() });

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

const domain = () => h('div', { style: { display: 'flex', fontFamily: 'Archivo', fontWeight: 600, fontSize: 24, color: C.muted } }, 'bookshelf.drost.us');

/** The second layout: title across the top, one row of art on a stone band beneath. */
function rowFrame({ title, sub, lead, art, subStyle = {}, band = 344 }) {
  const parts = Array.isArray(title) ? title : [[title, C.ink]];
  const len = parts.map((x) => x[0]).join('').length;
  return h('div', { style: { display: 'flex', flexDirection: 'column', width: W, height: H, backgroundColor: '#ffffff', fontFamily: 'Inter' } },
    h('div', { style: { display: 'flex', flexDirection: 'column', height: H - band, paddingTop: 40, paddingLeft: PAD, paddingRight: PAD } },
      h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' } }, lockup(), domain()),
      h('div', { style: { display: 'flex', alignItems: 'center', marginTop: 34 } },
        lead ? h('div', { style: { display: 'flex', marginRight: 28 } }, lead) : null,
        h('div', { style: { display: 'flex', flexDirection: 'column' } },
          h('div', { style: { display: 'flex', fontFamily: 'Archivo', fontWeight: 800, fontSize: len > 27 ? 60 : len > 18 ? 68 : 80, lineHeight: 1, letterSpacing: '-0.03em', color: C.ink } }, ...parts.map(([t, c]) => h('div', { style: { display: 'flex', color: c, whiteSpace: 'pre' } }, t))),
          sub ? h('div', { style: { display: 'flex', fontSize: 30, color: C.ink2, marginTop: 14, ...subStyle } }, sub) : null))),
    h('div', { style: { position: 'relative', display: 'flex', width: W, height: band, alignItems: 'center', justifyContent: 'center', backgroundColor: STONE } }, art));
}

/** One centred row of whole covers, as tall as the band allows. `under` adds a label. */
async function coverRow(books, { gap = 26, maxH = 300, under } = {}) {
  const n = books.length;
  const hh = Math.min(maxH - (under ? 46 : 0), Math.floor(((W - PAD * 2 - gap * (n - 1)) / n) * 1.5)), cw = Math.floor(hh / 1.5);
  const cells = await Promise.all(books.map(async (b, i) => h('div', { style: { display: 'flex', flexDirection: 'column', alignItems: 'center', marginLeft: i ? gap : 0 } },
    h('div', { style: { display: 'flex', width: cw, height: hh, alignItems: 'center', justifyContent: 'center' } }, coverImg(b, b.hasCover ? await loadCover(b.id, cw, hh) : null, cw, hh)),
    under ? under(b, i) : null)));
  return h('div', { style: { display: 'flex', alignItems: 'center' } }, ...cells);
}

/** Columns stacked from tiny covers: groups = [{ top, bottom, color, books }]. */
async function coverBars(groups, { per, cw, g = 3, gap = 14, topSize = 38, botSize = 27 }) {
  const ch = Math.round(cw * 1.5);
  const cols = await Promise.all(groups.map(async (q) => {
    const cells = await Promise.all(q.books.map(async (b) => coverImg(b, b.hasCover ? await loadCover(b.id, cw, ch) : null, cw, ch)));
    const rows = []; for (let i = 0; i < cells.length; i += per) rows.unshift(cells.slice(i, i + per));
    return rows;
  }));
  const colW = per * cw + (per - 1) * g;
  return h('div', { style: { display: 'flex', alignItems: 'flex-end' } }, ...groups.map((q, i) => h('div', { style: { display: 'flex', flexDirection: 'column', alignItems: 'center', width: colW, marginLeft: i ? gap : 0 } },
    q.top !== undefined ? h('div', { style: { display: 'flex', fontFamily: 'Archivo', fontWeight: 800, fontSize: topSize, color: ACCENT.accent, marginBottom: 6 } }, String(q.top)) : null,
    ...cols[i].map((rw) => h('div', { style: { display: 'flex', width: colW, marginTop: g } }, ...rw.map((c, k) => h('div', { style: { display: 'flex', width: cw, height: ch, marginLeft: k ? g : 0, alignItems: 'center', justifyContent: 'center' } }, c)))),
    q.color ? h('div', { style: { display: 'flex', width: colW, height: 10, borderRadius: 5, marginTop: 10, backgroundColor: q.color } }) : null,
    q.bottom ? h('div', { style: { display: 'flex', marginTop: 10, fontFamily: 'Archivo', fontWeight: 700, fontSize: botSize, color: C.ink } }, q.bottom) : null)));
}

const label = (t, size = 26) => h('div', { style: { display: 'flex', marginTop: 10, fontFamily: 'Archivo', fontWeight: 800, fontSize: size, color: C.ink } }, t);

/** Every non-book card, as [name, page label, () => tree]. */
export function sectionsNext(d) {
  const { orderedRead, themeIndex, yearIndex, authorIndex, currentlyReading, tbr, site, picks, drafts } = d;
  const has = (b) => b.hasCover;
  const out = [];
  const add = (name, label, o) => out.push([name, label, () => section(o)]);
  const row = (name, o) => out.push([name, name, async () => rowFrame({ ...o, art: await o.art() })]);
  const side = (name, o) => out.push([name, name, () => section(o)]);
  const read = orderedRead.filter(has);

  add('home', 'Home', { art: covers(read.slice(0, 6)), custom: [
    h('div', { style: { display: 'flex', flexDirection: 'column', fontFamily: 'Archivo', fontWeight: 800, fontSize: 80, lineHeight: 1, letterSpacing: '-0.035em', color: C.ink } },
      txt('What I’ve', {}), txt('been', {}), txt('reading.', { color: ACCENT.accent })),
    txt('A small history of the books that have informed my thinking.', { fontStyle: 'italic', fontSize: 28, lineHeight: 1.4, color: C.ink2, marginTop: 24 })] });

  const step = Math.floor(read.length / 15);
  add('library', 'Library', { title: 'The full library', sub: `${fmt(site.readCount)} books read`, art: covers(Array.from({ length: 15 }, (_, i) => read[i * step + 7]), 18) });

  add('themes', 'Themes', { title: 'Ten themes', sub: `${fmt(site.readCount)} books, sorted by what they’re about`, art: async () => {
    const used = new Set();
    const tiles = await Promise.all(themeIndex.map((t) => { const b = t.books.find((x) => x.hasCover && !used.has(x.id)); used.add(b.id); return [t, b]; })
      .map(async ([t, b]) => h('div', { style: { display: 'flex', flexDirection: 'column', width: 122, height: 270, alignItems: 'center', justifyContent: 'center' } },
        h('div', { style: { display: 'flex', width: 106, height: 159, alignItems: 'flex-end', justifyContent: 'center' } }, coverImg(b, await loadCover(b.id, 106, 159), 106, 159)),
        h('div', { style: { display: 'flex', width: 106, height: 12, marginTop: 20, borderRadius: 6, backgroundColor: THEME_COLORS[t.source] } }))));
    return h('div', { style: { display: 'flex', flexWrap: 'wrap', width: 5 * 122 } }, ...tiles);
  } });

  for (const t of themeIndex) add(`theme-${t.slug}`, t.name, { title: t.name, sub: plural(t.books.length, 'book'), lead: h('div', { style: { display: 'flex', width: 72, height: 12, borderRadius: 6, backgroundColor: THEME_COLORS[t.source] } }), art: covers(t.books.filter(has).slice(0, 6)) });

  const faces = authorIndex.filter((a) => fs.existsSync(path.join(SRC, 'assets/authors', `${a.slug}.jpg`))).slice().sort((a, b) => b.books.length - a.books.length);
  add('authors', 'Authors', { title: 'The authors I keep coming back to', sub: `${authorIndex.length} writers with two or more books here`, art: async () => {
    const imgs = await Promise.all(faces.slice(0, 12).map((a) => face(a.slug, 136, '5px solid #ffffff')));
    return h('div', { style: { display: 'flex', flexWrap: 'wrap', width: 4 * 158, justifyContent: 'center' } }, ...imgs.map((i) => h('div', { style: { display: 'flex', margin: 11 } }, i)));
  } });
  for (const a of authorIndex) {
    out.push([`author-${a.slug}`, a.name, async () => rowFrame({ title: a.name, sub: `${plural(a.books.length, 'book')} read`, lead: await face(a.slug, 132, '1px solid #e7e6e2'), art: await coverRow(a.books.filter(has).slice(0, 6)) })]);
  }

  for (const y of yearIndex) {
    const pages = y.books.reduce((n, b) => n + (b.pagesNum || 0), 0);
    out.push([`year-${y.year}`, String(y.year), () => section({ title: String(y.year), sub: `${plural(y.books.length, 'book')}, ${fmt(pages)} pages`, art: covers(y.books, y.books.length > 30 ? 9 : 18) })]);
  }

  // one standout (or the most linked book) per year, with the year under it
  add('timeline', 'Timeline', { title: 'Reading over time', sub: `${yearIndex[0].year} to ${yearIndex[yearIndex.length - 1].year}, year by year`, art: () => {
    const best = yearIndex.slice(-6).map((y) => y.books.filter(has).slice().sort((a, b) => (b.standout - a.standout) || (b.connections.length - a.connections.length))[0]);
    return grid(best, BOX[0], BOX[1], 22, (b) => h('div', { style: { display: 'flex', marginTop: 8, fontFamily: 'Archivo', fontWeight: 800, fontSize: 30, color: C.ink } }, String(b.yearRead)));
  } });

  add('analytics', 'Analytics', { title: 'Reading analytics', sub: `${fmt(site.readCount)} books and ${fmt(site.totalPages)} pages`, art: async () => {
    // the bars are the books: each year's column is stacked from that year's covers
    return coverBars(yearIndex.filter((y) => +y.year >= 2022).map((y) => ({ top: y.books.length, bottom: String(y.year), books: y.books })), { per: 5, cw: 21, gap: 17 });
  } });

  add('connections', 'Connections', { title: 'The web of connections', sub: `${fmt(site.uniqueConnections)} links between books, each one made by hand`, art: async () => {
    const hub = read.slice().sort((a, b) => b.connections.length - a.connections.length || String(a.id).localeCompare(String(b.id)))[0];
    const sats = hub.connections.map((c) => c.book).filter(has).sort((a, b) => b.connections.length - a.connections.length).slice(0, 8);
    const pos = sats.map((_, i) => { const t = -Math.PI / 2 + (i * 2 * Math.PI) / sats.length; return [PW / 2 + 268 * Math.cos(t), H / 2 + 226 * Math.sin(t)]; });
    return layer(svgLayer(...pos.map(([x, y]) => h('line', { x1: PW / 2, y1: H / 2, x2: x, y2: y, stroke: ACCENT.accent, strokeWidth: 4 }))),
      ...await Promise.all(sats.map(async (b, i) => abs(...pos[i], 92, 138, coverImg(b, await loadCover(b.id, 92, 138), 92, 138)))),
      abs(PW / 2, H / 2, 168, 252, coverImg(hub, await loadCover(hub.id, 152, 228), 152, 228)));
  } });

  add('map', 'Shelf map', { title: 'The shelf map', sub: `All ${fmt(site.readCount)} covers on one map you can move around`, art: () => grid(orderedRead, PW - 48, H - 48, 5) });

  const next6 = [...currentlyReading, ...tbr].filter(has).slice(0, 6), recs = picks.filter(has);
  const upSub = `${currentlyReading.length} on the go, ${tbr.length} waiting`, recSub = `${picks.length} standouts from ${fmt(site.readCount)} books`;
  row('up-next', { title: 'Up next', sub: upSub, art: () => coverRow(next6) });
  row('recommendations', { title: 'Books I’d actually recommend', sub: recSub, art: () => coverRow(recs.slice(0, 6)) });

  if (drafts['/topics']) {
    const topics = JSON.parse(drafts['/topics'].topicRows);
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
      return layer(...placed.map((t) => abs(t.x, t.y, t.r * 2, t.r * 2, h('div', { style: { display: 'flex', width: t.r * 2, height: t.r * 2, borderRadius: t.r, alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: t.r * 0.12, backgroundColor: '#ffffff', color: C.ink, fontFamily: 'Archivo', fontWeight: 700, lineHeight: 1.1,
        fontSize: Math.min(34, (t.r * 1.72) / (Math.max(...t.t.split(' ').map((w) => w.length)) * 0.6)) } }, t.t))));
    } });
  }
  if (drafts['/paths']) {
    const trails = drafts['/paths'].trails;
    const t = trails.find((x) => x.steps.every((s) => s.book.hasCover)) || trails[0];
    add('paths', 'Reading paths', { title: 'Reading paths', sub: `${trails.length} trails, each book linked to the next`, art: async () => {
      const n = t.steps.length, cw = n > 6 ? 138 : 150, ch = cw * 1.5, x0 = 42 + cw / 2, dx = (PW - 84 - cw) / (n - 1);
      const pos = t.steps.map((_, i) => [x0 + i * dx, i % 2 ? H / 2 + 134 : H / 2 - 134]);
      return layer(svgLayer(h('polyline', { points: pos.map((q) => q.join(',')).join(' '), fill: 'none', stroke: ACCENT.accent, strokeWidth: 7, strokeLinejoin: 'round' })),
        ...await Promise.all(t.steps.map(async (s, i) => abs(...pos[i], cw, ch, coverImg(s.book, await loadCover(s.book.id, cw, ch), cw, ch)))));
    } });
  }
  if (drafts['/shelf']) {
    const rows = JSON.parse(drafts['/shelf'].spineRows);
    add('shelf', 'The shelf', { title: 'The shelf', sub: `${fmt(site.readCount)} spines, colored from their covers`, art: () => {
      let i = 0; const shelves = [];
      for (let s = 0; s < 3; s++) {
        const sp = []; let w = 0;
        while (i < rows.length) { const pg = rows[i][5] || 280, sw = Math.round(Math.max(13, Math.min(34, pg / 17))); if (w + sw + 2 > BOX[0]) break; sp.push(h('div', { style: { display: 'flex', width: sw, height: 118 + ((i * 37) % 38), marginRight: 2, borderRadius: 2, backgroundColor: rows[i][6] } })); w += sw + 2; i++; }
        shelves.push(h('div', { style: { display: 'flex', flexDirection: 'column', width: BOX[0], marginTop: s ? 26 : 0 } }, h('div', { style: { display: 'flex', alignItems: 'flex-end', justifyContent: 'center' } }, ...sp), h('div', { style: { display: 'flex', height: 8, width: BOX[0], borderRadius: 3, backgroundColor: C.ink } })));
      }
      return h('div', { style: { display: 'flex', flexDirection: 'column' } }, ...shelves);
    } });
  }

  // ================================================================ alternates (name~b, name~c)
  const ital = { fontStyle: 'italic', fontSize: 28 };
  const tagline = 'A small history of the books that have informed my thinking.';
  const reading = [['What I’ve been ', C.ink], ['reading.', ACCENT.accent]];
  row('home~b', { title: reading, sub: tagline, subStyle: ital, art: () => coverRow(read.slice(0, 6)) });
  side('home~c', { custom: [
    h('div', { style: { display: 'flex', flexDirection: 'column', fontFamily: 'Archivo', fontWeight: 800, fontSize: 80, lineHeight: 1, letterSpacing: '-0.035em', color: C.ink } }, txt('What I’ve', {}), txt('been', {}), txt('reading.', { color: ACCENT.accent })),
    txt(tagline, { ...ital, lineHeight: 1.4, color: C.ink2, marginTop: 24 })],
    art: async () => h('div', { style: { display: 'flex', alignItems: 'center' } }, coverImg(read[0], await loadCover(read[0].id, 330, 495), 330, 495, true),
      h('div', { style: { display: 'flex', flexDirection: 'column', marginLeft: 28 } }, ...await Promise.all(read.slice(1, 4).map(async (b, i) => h('div', { style: { display: 'flex', width: 100, height: 150, marginTop: i ? 22 : 0, alignItems: 'center', justifyContent: 'center' } }, coverImg(b, await loadCover(b.id, 100, 150), 100, 150)))))) });

  row('library~b', { title: 'The full library', sub: `${fmt(site.readCount)} books read`, art: () => coverRow(Array.from({ length: 8 }, (_, i) => read[Math.floor((i + 0.5) * read.length / 8)]), { gap: 20 }) });
  side('library~c', { title: 'The full library', sub: `${fmt(site.readCount)} books read`, art: covers(Array.from({ length: 40 }, (_, i) => read[Math.floor((i + 0.5) * read.length / 40)]), 10) });

  const byCount = themeIndex.slice().sort((a, b) => b.books.length - a.books.length), tMax = byCount[0].books.length;
  side('themes~b', { title: 'Ten themes', sub: `${fmt(site.readCount)} books, sorted by what they’re about`, art: () => h('div', { style: { display: 'flex', flexDirection: 'column', width: PW - 84 } }, ...byCount.map((t, i) => h('div', { style: { display: 'flex', alignItems: 'center', height: 42, marginTop: i ? 11 : 0 } },
    h('div', { style: { display: 'flex', width: 338, fontFamily: 'Archivo', fontWeight: 700, fontSize: 22, color: C.ink } }, t.name),
    h('div', { style: { display: 'flex', height: 30, width: Math.round(200 * t.books.length / tMax), borderRadius: 6, backgroundColor: THEME_COLORS[t.source] } }),
    h('div', { style: { display: 'flex', marginLeft: 12, fontFamily: 'Archivo', fontWeight: 800, fontSize: 24, color: C.ink } }, String(t.books.length))))) });
  for (const t of themeIndex) row(`theme-${t.slug}~b`, { title: t.name, sub: plural(t.books.length, 'book'), lead: h('div', { style: { display: 'flex', width: 14, height: 112, borderRadius: 7, backgroundColor: THEME_COLORS[t.source] } }), art: () => coverRow(t.books.filter(has).slice(0, 6)) });

  row('authors~b', { title: 'The authors I keep coming back to', sub: `${authorIndex.length} writers with two or more books here`, art: async () => h('div', { style: { display: 'flex' } }, ...await Promise.all(faces.slice(0, 6).map(async (a, i) => h('div', { style: { display: 'flex', flexDirection: 'column', alignItems: 'center', width: 172, marginLeft: i ? 12 : 0 } }, await face(a.slug, 152, '5px solid #ffffff'), h('div', { style: { display: 'block', marginTop: 14, textAlign: 'center', fontFamily: 'Archivo', fontWeight: 700, fontSize: 24, lineHeight: 1.12, color: C.ink } }, a.name))))) });
  for (const a of authorIndex) {
    const bs = a.books.filter(has).slice(0, 6), sub = `${plural(a.books.length, 'book')} read`;
    out.push([`author-${a.slug}~b`, a.name, async () => section({ title: a.name, sub, lead: await face(a.slug, a.name.split(' ').length > 2 ? 124 : 148, '1px solid #e7e6e2'), art: covers(bs) })]);
    out.push([`author-${a.slug}~c`, a.name, async () => {
      const f = await face(a.slug, 300, '8px solid #ffffff');
      return h('div', { style: { display: 'flex', width: W, height: H, backgroundColor: '#ffffff', fontFamily: 'Inter' } },
        h('div', { style: { display: 'flex', width: 400, height: H, alignItems: 'center', justifyContent: 'center', backgroundColor: STONE } }, f || coverImg(bs[0], await loadCover(bs[0].id, 280, 420), 280, 420, true)),
        h('div', { style: { display: 'flex', flexDirection: 'column', justifyContent: 'space-between', width: 800, paddingTop: 48, paddingBottom: 44, paddingLeft: 56, paddingRight: 48 } },
          lockup(),
          h('div', { style: { display: 'flex', flexDirection: 'column' } },
            txt(a.name, { fontFamily: 'Archivo', fontWeight: 800, fontSize: fitSize(a.name, 690, a.name.length > 16 ? 62 : 76), lineHeight: 1.02, letterSpacing: '-0.03em', color: C.ink }),
            txt(sub, { fontSize: 29, color: C.ink2, marginTop: 12 }),
            h('div', { style: { display: 'flex', marginTop: 30, alignItems: 'flex-end' } }, ...await Promise.all(bs.map(async (b, i) => h('div', { style: { display: 'flex', marginLeft: i ? 14 : 0 } }, coverImg(b, await loadCover(b.id, 102, 153), 102, 153)))))),
          domain()));
    }]);
  }

  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  for (const y of yearIndex) {
    const pages = y.books.reduce((n, b) => n + (b.pagesNum || 0), 0), sub = `${plural(y.books.length, 'book')}, ${fmt(pages)} pages`;
    const mo = MON.map((m, i) => ({ bottom: m[0], books: y.books.filter((b) => +String(b.dateRead || '').slice(5, 7) === i + 1) }));
    const most = Math.max(...mo.map((m) => m.books.length));
    side(`year-${y.year}~b`, { title: String(y.year), sub: `${sub}, month by month`, art: () => coverBars(mo.map((m) => ({ ...m, top: m.books.length || '' })), { per: 1, cw: Math.min(44, Math.floor((470 / most - 4) / 1.5)), g: 4, gap: Math.floor((606 - 12 * Math.min(44, Math.floor((470 / most - 4) / 1.5))) / 11), topSize: 24, botSize: 24 }) });
    const lead6 = y.books.filter(has).slice().sort((a, b) => (b.standout - a.standout) || (b.connections.length - a.connections.length)).slice(0, 6);
    row(`year-${y.year}~c`, { title: String(y.year), sub, art: () => coverRow(lead6) });
  }

  const bestOf = yearIndex.slice(-6).map((y) => y.books.filter(has).slice().sort((a, b) => (b.standout - a.standout) || (b.connections.length - a.connections.length))[0]);
  row('timeline~b', { title: 'Reading over time', sub: `${yearIndex[0].year} to ${yearIndex[yearIndex.length - 1].year}, year by year`, art: () => coverRow(bestOf, { maxH: 312, under: (b) => label(String(b.yearRead)) }) });

  // analytics: B = theme mix per year, C = the headline numbers
  const years5 = yearIndex.filter((y) => +y.year >= 2022);
  side('analytics~b', { title: 'Reading analytics', sub: 'What I read each year, by theme', art: () => {
    const max = Math.max(...years5.map((y) => y.books.length));
    return h('div', { style: { display: 'flex', alignItems: 'flex-end' } }, ...years5.map((y, i) => {
      const n = byCount.map((t) => [t, y.books.filter((b) => (b.themes || [])[0] === t.source).length]).filter((x) => x[1]);
      return h('div', { style: { display: 'flex', flexDirection: 'column', alignItems: 'center', marginLeft: i ? 24 : 0 } },
        h('div', { style: { display: 'flex', fontFamily: 'Archivo', fontWeight: 800, fontSize: 38, color: C.ink } }, String(y.books.length)),
        h('div', { style: { display: 'flex', flexDirection: 'column-reverse', width: 98, marginTop: 8, borderRadius: 10, overflow: 'hidden' } }, ...n.map(([t, c]) => h('div', { style: { display: 'flex', width: 98, height: Math.round(420 * c / max), backgroundColor: THEME_COLORS[t.source], borderTop: '3px solid ' + STONE } }))),
        label(String(y.year), 27));
    }));
  } });
  side('analytics~c', { title: 'Reading analytics', sub: 'The shelf in numbers', art: () => h('div', { style: { display: 'flex', flexDirection: 'column', width: PW - 130 } }, ...[[fmt(site.readCount), 'books read'], [fmt(site.totalPages), 'pages'], [String(years5[years5.length - 1].books.length), `books in ${years5[years5.length - 1].year}`]].map(([n, l], i) => h('div', { style: { display: 'flex', flexDirection: 'column', paddingTop: i ? 20 : 0, marginTop: i ? 20 : 0, borderTop: i ? '2px solid #d5d2ca' : 'none' } },
    h('div', { style: { display: 'flex', fontFamily: 'Archivo', fontWeight: 800, fontSize: 112, lineHeight: 0.95, letterSpacing: '-0.04em', color: i === 0 ? ACCENT.accent : C.ink } }, n), h('div', { style: { display: 'flex', fontSize: 30, color: C.ink2, marginTop: 6 } }, l)))) });

  // connections: every link on the shelf, books placed round a ring grouped by theme
  side('connections~b', { title: 'The web of connections', sub: `All ${fmt(site.uniqueConnections)} links between books, grouped by theme`, art: () => {
    const ring = themeIndex.flatMap((t) => orderedRead.filter((b) => (b.themes || [])[0] === t.source));
    const pos = new Map(ring.map((b, i) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / ring.length; return [b.id, [PW / 2 + 276 * Math.cos(a), H / 2 + 276 * Math.sin(a), THEME_COLORS[b.themes[0]]]]; }));
    const lines = [];
    for (const b of ring) for (const c of b.connections) { const p = pos.get(b.id), q = pos.get(c.book.id); if (q && String(b.id) < String(c.book.id)) lines.push(h('path', { d: `M${p[0].toFixed(1)} ${p[1].toFixed(1)}Q${PW / 2} ${H / 2} ${q[0].toFixed(1)} ${q[1].toFixed(1)}`, fill: 'none', stroke: p[2], strokeOpacity: 0.3, strokeWidth: 1.3 })); }
    return layer(svgLayer(...lines, ...[...pos.values()].map(([x, y, c]) => h('circle', { cx: x, cy: y, r: 3.6, fill: c }))));
  } });
  {
    const hub = read.slice().sort((a, b) => b.connections.length - a.connections.length || String(a.id).localeCompare(String(b.id)))[0];
    row('connections~c', { title: 'The web of connections', sub: `${fmt(site.uniqueConnections)} links between books, each one made by hand`, art: async () => {
      const bs = [hub, ...hub.connections.map((c) => c.book).filter(has).sort((a, b) => b.connections.length - a.connections.length).slice(0, 5)];
      return h('div', { style: { position: 'relative', display: 'flex', width: W, height: 344, alignItems: 'center', justifyContent: 'center' } }, h('div', { style: { display: 'flex', position: 'absolute', left: 110, top: 169, width: W - 220, height: 6, backgroundColor: ACCENT.accent } }), await coverRow(bs, { gap: 40, maxH: 250 }));
    } });
  }

  row('map~b', { title: 'The shelf map', sub: `All ${fmt(site.readCount)} covers on one map you can move around`, art: () => grid(orderedRead, W - 90, 316, 4) });
  side('map~c', { title: 'The shelf map', sub: `All ${fmt(site.readCount)} covers, grouped by theme`, art: () => coverBars(byCount.map((t) => ({ color: THEME_COLORS[t.source], books: orderedRead.filter((b) => (b.themes || [])[0] === t.source) })).sort((a, b) => b.books.length - a.books.length), { per: 4, cw: 13, g: 2, gap: 8 }) });

  side('up-next~b', { title: 'Up next', sub: upSub, art: covers(next6) });
  side('up-next~c', { title: 'Up next', sub: upSub, art: async () => h('div', { style: { display: 'flex', flexDirection: 'column', alignItems: 'center' } },
    label('Reading now', 24), h('div', { style: { display: 'flex', marginTop: 14 } }, await grid(currentlyReading.filter(has).slice(0, 6), PW - 70, 300, 14)),
    h('div', { style: { display: 'flex', height: 18 } }), label('Waiting', 24), h('div', { style: { display: 'flex', marginTop: 14 } }, await grid(tbr.filter(has).slice(0, 20), PW - 70, 190, 8))) });
  side('recommendations~b', { title: 'Books I’d actually recommend', sub: recSub, art: covers(recs.slice(0, 6)) });
  side('recommendations~c', { title: 'Books I’d actually recommend', sub: recSub, art: covers(recs, 12) });

  if (drafts['/topics']) {
    const T = JSON.parse(drafts['/topics'].topicRows);
    side('topics~b', { title: 'Topics', sub: `${T.length} subjects, sized by how much I’ve read`, art: () => h('div', { style: { display: 'flex', flexWrap: 'wrap', width: PW - 84, justifyContent: 'center' } }, ...T.slice(0, 14).map((t) => h('div', { style: { display: 'flex', alignItems: 'center', margin: 6, paddingTop: 10, paddingBottom: 10, paddingLeft: 20, paddingRight: 20, borderRadius: 40, backgroundColor: '#ffffff', fontFamily: 'Archivo', fontWeight: 700, fontSize: 25, color: C.ink } }, t.t, h('div', { style: { display: 'flex', marginLeft: 10, color: ACCENT.accent, fontWeight: 800 } }, String(t.n))))) });
  }
  if (drafts['/paths']) {
    const trails = drafts['/paths'].trails, t = trails.find((x) => x.steps.every((q) => q.book.hasCover)) || trails[0];
    row('paths~b', { title: 'Reading paths', sub: `${trails.length} trails, each book linked to the next`, art: async () => h('div', { style: { position: 'relative', display: 'flex', width: W, height: 344, alignItems: 'center', justifyContent: 'center' } },
      h('div', { style: { display: 'flex', position: 'absolute', left: 90, top: 169, width: W - 180, height: 6, backgroundColor: ACCENT.accent } }), await coverRow(t.steps.map((q) => q.book), { gap: 30, maxH: 260 })) });
  }
  if (drafts['/shelf']) {
    const R = JSON.parse(drafts['/shelf'].spineRows);
    row('shelf~b', { title: 'The shelf', sub: `${fmt(site.readCount)} spines, colored from their covers`, art: () => {
      const sp = []; let w = 0;
      for (const q of R) { const sw = Math.round(Math.max(13, Math.min(34, (q[5] || 280) / 17))); if (w + sw + 3 > W - 120) break; sp.push(h('div', { style: { display: 'flex', width: sw, height: 200 + ((sp.length * 37) % 62), marginRight: 3, borderRadius: 3, backgroundColor: q[6] } })); w += sw + 3; }
      return h('div', { style: { display: 'flex', flexDirection: 'column', alignItems: 'center' } }, h('div', { style: { display: 'flex', alignItems: 'flex-end' } }, ...sp), h('div', { style: { display: 'flex', width: W - 100, height: 10, borderRadius: 4, backgroundColor: C.ink } }));
    } });
  }
  return out;
}
