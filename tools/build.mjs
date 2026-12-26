// tools/build.mjs — SESSIONS 1–3.
// npm run build -> validate, write slugs, render 359 routes, emit sitemap, print report.

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import nunjucks from 'nunjucks';
import sharp from 'sharp';
import { assignSlugs } from './slugify.mjs';
import { validate, proseWords, LAUNCH_THRESHOLD, TARGET_THRESHOLD } from './validate.mjs';
import {
  connectionMap, uniquePairs, bridgeBooks, themeMatrix, matrixPairs,
  publicationLag, streaksAndGaps, cumulativePages,
} from './derive.mjs';
import { storeLinks } from './store-links.mjs';
import { emitExplorePages, themeHubData, recommendationsData } from './explore-pages.mjs';
import { buildOgManifest, renderOgImages } from './og/og.mjs';
import { ACCENT, LOGO, logoSvg, faviconHref, writeAccentCss } from './accent.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'src');
const DIST = path.join(ROOT, 'dist');
const ORIGIN = 'https://bookshelf.drost.us';
const PER_PAGE = 24;            // SESSION 2 Step 2 — divides by 2, 3, 4 and 6. Do not change.
const YEAR_FLOOR = 2021;        // Floor fixed, ceiling computed. Raised from 2020 to 2021
                                // on 17 Sep 2026: Goodreads use before then was patchy and
                                // Alex is unsharing some of the older reads. Books below the
                                // floor keep their library entry, theme pages and connection
                                // map edges — they just stop getting a year page of their own,
                                // and the timeline reports them as one grouped count.
                                // The client-side twin of this number is YEAR_FLOOR in
                                // src/assets/js/app.js. Change both together.

const read = (p) => fs.readFileSync(p, 'utf8');
const readJson = (p) => JSON.parse(read(p));
const exists = (p) => fs.existsSync(p);

// ---------------------------------------------------------------- text helpers
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const plain = (s) => String(s ?? '').replace(/\*\*([^*]+?)\*\*/g, '$1').replace(/\*([^*]+?)\*/g, '$1');

/** The SPA's fmtText, server-side: escape, then render *italic* / **bold**. */
function fmtText(s) {
  let t = esc(s);
  t = t.replace(/\*\*([^*]+?)\*\*/g, '<strong>$1</strong>');
  t = t.replace(/(^|[^*])\*([^*\n]+?)\*(?!\*)/g, '$1<em>$2</em>');
  return t;
}
function inline(s) {
  let t = esc(s);
  t = t.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_m, txt, href) => `<a href="${href}">${txt}</a>`);
  t = t.replace(/\*\*([^*]+?)\*\*/g, '<strong>$1</strong>');
  t = t.replace(/(^|[^*])\*([^*\n]+?)\*(?!\*)/g, '$1<em>$2</em>');
  return t;
}
function markdown(md) {
  const out = []; let list = null;
  for (const raw of md.split('\n')) {
    const line = raw.trimEnd();
    if (!line.trim()) { if (list) { out.push(`<ul>${list.join('')}</ul>`); list = null; } continue; }
    const h = /^(#{2,3})\s+(.*)$/.exec(line);
    if (h) { if (list) { out.push(`<ul>${list.join('')}</ul>`); list = null; } // Headings get a stable id from their text, so other pages can link straight to a section
    // (/connections links to /about#what-a-connection-actually-is).
    const hid = h[2].toLowerCase().replace(/<[^>]+>|[*_`]/g, '').replace(/&[a-z]+;/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    out.push(`<h${h[1].length} id="${hid}">${inline(h[2])}</h${h[1].length}>`); continue; }
    const li = /^-\s+(.*)$/.exec(line);
    if (li) { (list ??= []).push(`<li>${inline(li[1])}</li>`); continue; }
    if (list) { out.push(`<ul>${list.join('')}</ul>`); list = null; }
    out.push(`<p>${inline(line)}</p>`);
  }
  if (list) out.push(`<ul>${list.join('')}</ul>`);
  return out.join('\n');
}
function frontMatter(raw) {
  const m = /^---\n([\s\S]*?)\n---\n?/.exec(raw);
  if (!m) return { meta: {}, body: raw };
  const meta = {};
  for (const line of m[1].split('\n')) { const i = line.indexOf(':'); if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim(); }
  return { meta, body: raw.slice(m[0].length) };
}
/**
 * ONE teaser line (guardrail 5). Hard-capped so a hub can never reproduce a full
 * summary: several summaries are a single sentence, so "first sentence" alone would
 * republish them verbatim on the library, theme and year pages.
 */
// A period after an initial or a title is not a sentence end. Cutting at the first bare
// [.!?] turned nine teasers into "John T.", "Start with Gen." and "What blew apart
// Reactor No." (fixed 19 Dec 2026). Every sentence split in this file goes through here.
const ABBREV = new Set(['gen', 'lt', 'col', 'maj', 'capt', 'cpt', 'sgt', 'adm', 'cmdr', 'gov', 'sen', 'rep',
  'pres', 'amb', 'sec', 'atty', 'dr', 'mr', 'mrs', 'ms', 'st', 'mt', 'ft', 'jr', 'sr', 'no', 'nos', 'vs', 'v',
  'inc', 'co', 'corp', 'ltd', 'dept', 'univ', 'vol', 'ch', 'pp', 'approx', 'etc', 'e.g', 'i.e']);
function sentenceEnds(s) {
  const out = [];
  for (const m of String(s).matchAll(/[.!?](?=\s|$)/g)) {
    if (m[0] === '.') {
      const word = /([A-Za-z.]+)$/.exec(s.slice(0, m.index));
      const w = word ? word[1] : '';
      // Single-letter initials ("John T.") and dotted acronyms ("U.S.", "D.C.").
      if (/^[A-Z]$/.test(w) || /^(?:[A-Za-z]\.)+[A-Za-z]$/.test(w)) continue;
      if (ABBREV.has(w.toLowerCase())) continue;
    }
    out.push(m.index + 1);
  }
  return out;
}
function teaserOf(book, max = 130) {
  const s = plain(book.summary || '').trim();
  if (!s) return '';
  const stop = (sentenceEnds(s)[0] ?? 0) - 1;
  let t = stop > 0 ? s.slice(0, stop + 1) : s;
  if (t.length > max) {
    t = t.slice(0, max).replace(/\s+\S*$/, '');
    // Don't leave the ellipsis hanging off "Mrs." or "W." — drop a trailing title or initial.
    while (/\s(?:[A-Z]|[A-Za-z]+)\.$/.test(t) && !sentenceEnds(t).includes(t.length)) t = t.replace(/\s+\S+$/, '');
    t = t.replace(/[\s,;:–—-]+$/, '') + '…';
  }
  return t;
}
/** Descriptions must be unique and 140–160 chars (§12). */
function describe(...parts) {
  let d = parts.filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
  if (d.length > 158) d = d.slice(0, 158).replace(/\s+\S*$/, '') + '…';
  return d;
}
const fmtDate = (d) => {
  const m = /^(\d{4})\/(\d{2})/.exec(d || '');
  if (!m) return '';
  return ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][+m[2] - 1] + ' ' + m[1];
};

// Day-level dates for the Dec 2026 home and book page ("Feb 6, 2023"). dateRead is YYYY/MM/DD.
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const readDate = (d) => { const m = /^(\d{4})\/(\d{2})\/(\d{2})/.exec(d || ''); return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], 12)) : null; };
const fmtDay = (d) => { const t = readDate(d); return t ? `${MON[t.getUTCMonth()]} ${t.getUTCDate()}, ${t.getUTCFullYear()}` : ''; };

// ---------------------------------------------------------------- load
const data = readJson(path.join(SRC, 'data/books.json'));
const themesCfg = readJson(path.join(SRC, 'data/themes.json')).themes.slice().sort((a, b) => a.order - b.order);
const slugFile = readJson(path.join(SRC, 'data/slugs.json'));


const coversDir = path.join(SRC, 'covers');
const coversStaged = exists(coversDir) && fs.readdirSync(coversDir).some((f) => f.endsWith('.jpg'));

const books = data.books.map((b) => {
  const book = { ...b };
  // Goodreads imports carry runs of spaces inside author names ("John       Bolton"). HTML
  // collapses them on screen, but <title>, meta descriptions, OG cards and JSON-LD keep them
  // verbatim. Normalise here; the source fix is in Notion.
  if (typeof book.author === 'string') book.author = book.author.replace(/\s+/g, ' ').trim();
  book.public = book.public !== false;
  book.hasCover = exists(path.join(coversDir, `${book.id}.jpg`));
  book.teaser = teaserOf(book);
  book.shortTitle = String(book.title).split(':')[0];
  book.prose = proseWords(book);
  // Goodreads / Amazon / Audible. Any link that cannot be built from real data is
  // omitted rather than guessed; `storeNotes` carries the reason to the build report.
  const sl = storeLinks(book);
  book.links = sl.links;
  book.storeNotes = sl.notes;
  book.pagesNum = (() => { const n = parseInt(book.pages, 10); return isFinite(n) && n > 0 ? n : null; })();
  // Standouts live in Notion (the `Standout` checkbox), arriving as `standout` in
  // books.json. Only a READ book can be a standout; its year is its Date Read year.
  book.standout = book.standout === true && book.shelf === 'read';
  return book;
});

// ---------------------------------------------------------------- slugs + validate
// SLUG PRECEDENCE: Notion (arriving via books.json) > the local ledger > generated.
// Notion is now the system of record for slugs, which is strictly better than the ledger
// file: the value is editable by Alex, survives the nightly sync, and cannot be silently
// regenerated from a corrected title. slugs.json stays as a mirror and a backup, and as
// the drift detector below — a slug that changes is a live URL that moved.
const notionSlugs = new Map(
  data.books.filter((b) => String(b.slug || '').trim()).map((b) => [b.id, String(b.slug).trim()])
);
const slugDrift = [];
for (const [id, s] of notionSlugs) {
  const prev = (slugFile.slugs || {})[id];
  if (prev && prev !== s) slugDrift.push({ id, was: prev, now: s });
}
const seededLedger = { ...(slugFile.slugs || {}), ...Object.fromEntries(notionSlugs) };
const { ledger, written: slugsWritten, report: slugReport } = assignSlugs(books, seededLedger);
for (const b of books) {
  b.slug = ledger[b.id];
  // Unread books get no /book/{slug} page (SESSION 3), so they must not link to one.
  b.href = b.shelf === 'read' ? `/book/${b.slug}` : null;
}
const v = validate({ books, themes: themesCfg, ledger });

const byId = new Map(books.map((b) => [b.id, b]));
const publicBooks = books.filter((b) => b.public);
const readBooks = publicBooks.filter((b) => b.shelf === 'read');
// Shelf drives everything on /up-next. Notion's select now has three values, and the
// `currently-reading` -> `reading` rename is accepted either way so a sync during the
// rename can never produce an empty page.
const isReading = (b) => b.shelf === 'reading' || b.shelf === 'currently-reading';
const isTBR = (b) => String(b.shelf || '').toLowerCase() === 'tbr';
// Newest Notion edit first — the book most recently touched is the one on the desk.
// `lastEdited` is the page's last_edited_time, synced by the Worker. Title breaks ties
// and is the whole order for any book synced before the field existed.
const currentlyReading = publicBooks.filter(isReading)
  .sort((a, b) => String(b.lastEdited || '').localeCompare(String(a.lastEdited || ''))
    || a.title.localeCompare(b.title, 'en'));

/**
 * The two currently-reading books the home page shows: the first two in the /up-next
 * order, so the home page and /up-next never disagree about what is on the desk.
 */
const readingPicks = currentlyReading.slice(0, 2);
// To-be-read: no page, no connections, no summary — a cover, a title and a year.
const tbr = publicBooks.filter(isTBR)
  .sort((a, b) => a.title.localeCompare(b.title, 'en'));

// Canonical catalog order: dateRead desc, undated last, Goodreads ID as tiebreaker.
const catalogDesc = (a, b) => {
  const ad = a.dateRead || '', bd = b.dateRead || '';
  if (ad && bd && ad !== bd) return ad < bd ? 1 : -1;
  if (ad && !bd) return -1;
  if (!ad && bd) return 1;
  return String(a.id).localeCompare(String(b.id), 'en', { numeric: true });
};
const orderedRead = readBooks.slice().sort(catalogDesc);

// ---------------------------------------------------------------- derived
const cmap = connectionMap(books);
const pairs = uniquePairs(cmap);
const themeNames = themesCfg.map((t) => t.source);
// Themes shown on the /connections matrix, by Notion (source) name. Theology & Faith is the
// smallest theme and reads as a near-empty row; Alex 26 Dec: "not sure we even need to show
// this", so it stays off. Its links still count everywhere else.
const MATRIX_EXCLUDE = new Set(['Religion & Faith']);
const matrixThemes = themeNames.filter((t) => !MATRIX_EXCLUDE.has(t));
const matrixThemesCfg = themesCfg.filter((t) => !MATRIX_EXCLUDE.has(t.source));
const matrix = themeMatrix(books, cmap, matrixThemes);
// Peak off-diagonal value, so the heat shading in the matrix is scaled to real data
// rather than a hardcoded ceiling that goes wrong as the shelf grows.
const matrixMax = Math.max(1, ...matrix.flatMap((row, i) => row.filter((_, j) => i !== j)));
const crossPairs = matrixPairs(matrix, matrixThemes);
const bridges = bridgeBooks(books, cmap, 12);
const lag = publicationLag(readBooks);
const streaks = streaksAndGaps(readBooks);
const cumPages = cumulativePages(readBooks);

for (const b of books) {
  const ids = [...(cmap.get(b.id) || [])];
  b.connections = ids
    .map((id) => byId.get(id))
    .filter(Boolean)
    .map((o) => ({ book: o, shared: (b.themes || []).filter((t) => (o.themes || []).includes(t)) }))
    .sort((x, y) => y.shared.length - x.shared.length || catalogDesc(x.book, y.book));
}
const thinlyConnected = readBooks.filter((b) => b.connections.length < 3);

/**
 * Weighted sample without replacement, biased toward the front of the list.
 * `orderedRead` is newest-first, so weight 1/(rank+2) makes a recent read roughly
 * three times likelier than one from the back of the shelf — varied on every build,
 * but never a random grab from 2019 while this year's books sit unshown.
 */
function biasedSample(list, n) {
  const pool = list.map((b, i) => ({ b, w: 1 / (i + 2) }));
  const out = [];
  while (out.length < n && pool.length) {
    let total = 0;
    for (const p of pool) total += p.w;
    let r = Math.random() * total, k = 0;
    while (k < pool.length - 1 && (r -= pool[k].w) > 0) k++;
    out.push(pool.splice(k, 1)[0].b);
  }
  return out;
}

// The site palette, keyed on the Notion theme name (`source`). Re-picked Nov 2026 (Phase 2):
// ten clearly distinct hues, Politics staying blue as the anchor. KEY ORDER IS LOAD-BEARING —
// it is the stacking and legend order in every chart, and it was chosen so that every pair of
// neighbours passes the colour-blind (deutan/protan) and normal-vision separation checks
// (worst neighbouring pair: CVD ΔE 13.6, normal 18.5, OKLab×100). Validated against the
// white chart panels. Copies: tools/og/lib.mjs and src/assets/js/app.js — qa.mjs checks both.
const THEME_COLORS = {
  'Politics & Power': '#2f6db3',
  'Religion & Faith': '#d9582c',
  'Tech & Future': '#0f8fb8',
  'History & Foreign Affairs': '#9a5b22',
  'Psychology & Mind': '#c24f97',
  'Personal Growth & Leadership': '#7d9a12',
  'Crime & Justice': '#b92d58',
  'Business & Finance': '#c38a0e',
  'Memoir & Biography': '#9254c9',
  'Society & Culture': '#00927a',
  'Other': '#9aa0a6',
};

const THEME_TILES = 6;   // one row of six in a card that sits two-up on the page
const themeIndex = themesCfg.map((t) => {
  const books = orderedRead.filter((b) => (b.themes || []).includes(t.source));
  return { ...t, books, color: THEME_COLORS[t.source] || THEME_COLORS.Other,
    tiles: biasedSample(books.filter((b) => b.hasCover), THEME_TILES) };
}).filter((t) => t.books.length);

const yearsPresent = [...new Set(readBooks.map((b) => b.yearRead).filter(Boolean))]
  .filter((y) => +y >= YEAR_FLOOR).sort();
const yearIndex = yearsPresent.map((y) => ({ year: y, books: orderedRead.filter((b) => b.yearRead === y) }));
const preFloor = readBooks.filter((b) => b.yearRead && +b.yearRead < YEAR_FLOOR).length;
const undated = readBooks.filter((b) => !b.dateRead).length;

// ---------------------------------------------------------------- authors
// Author pages exist for every writer with AUTHOR_MIN or more READ books. 290 of the ~320
// authors on the shelf have exactly one book, and a page per one-book author would be a
// thin duplicate of the book page. Lowered from 3 to 2 on 20 Dec 2026 (Alex): 37 pages.
// Co-authors arrive comma-separated in one Notion field ("Bethany McLean, Peter Elkind"),
// so names are split before counting. Display of `book.author` is unchanged.
// Headshots: src/data/authors.json (hand-maintained, keyed by author slug) names a file in
// src/assets/authors/ plus its credit and licence. No entry, or a missing file, means the
// silhouette. Only openly licensed photos (Wikimedia Commons) go in, always with credit.
const AUTHOR_MIN = 2;
const authorName = (s) => String(s || '').replace(/\s+/g, ' ').trim();
const authorSlug = (n) => n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
for (const b of books) b.authorList = String(b.author || '').split(',').map(authorName).filter(Boolean);
const authorBooks = new Map();
for (const b of orderedRead) for (const n of b.authorList) {
  if (!authorBooks.has(n)) authorBooks.set(n, []);
  authorBooks.get(n).push(b);
}
const authorsCfg = exists(path.join(SRC, 'data/authors.json')) ? readJson(path.join(SRC, 'data/authors.json')).authors || {} : {};
// Headshots: drop a photo named {slug}.jpg / .jpeg / .png / .webp into src/assets/authors/
// (any size, any shape) and the build crops it to a 400x400 JPEG with a content hash in
// the name, so swapping a photo never serves a stale one from cache. authors.json is
// optional per author: `photo` (a different file name), `crop` (attention | entropy |
// north | center; default attention, which finds the face), credit/licence/source for
// openly licensed photos, `website`, `wikipedia`, and `review: "rejected"` to hide one.
const AUTHOR_PHOTO_EXT = ['jpg', 'jpeg', 'png', 'webp'];
const authorPhotoJobs = [];
function authorPhoto(slug) {
  const e = authorsCfg[slug] || {};
  if (e.review === 'rejected') return null;
  const dir = path.join(SRC, 'assets/authors');
  let file = e.photo && exists(path.join(dir, e.photo)) ? e.photo : null;
  if (e.photo && !file) console.warn(`authors.json: ${slug} names ${e.photo}, which is not in src/assets/authors/ — looking for ${slug}.* instead`);
  if (!file) file = AUTHOR_PHOTO_EXT.map((x) => `${slug}.${x}`).find((f) => exists(path.join(dir, f))) || null;
  if (!file) return null;
  const abs = path.join(dir, file);
  const crop = e.crop || 'attention';
  const v = crypto.createHash('sha256').update(fs.readFileSync(abs)).update(crop).digest('hex').slice(0, 10);
  const out = `assets/authors/${slug}.${v}.jpg`;
  authorPhotoJobs.push({ abs, out, crop });
  return { src: `/${out}`, credit: e.credit || '', license: e.license || '', source: e.source || '' };
}
const httpsOnly = (u) => (/^https:\/\/[^\s"<>]+$/.test(String(u || '')) ? String(u) : null);
function authorLinksOf(slug) {
  const e = authorsCfg[slug] || {};
  return { website: httpsOnly(e.website), wikipedia: httpsOnly(e.wikipedia) };
}
const authorHref = new Map();
// `"page": false` in authors.json keeps a name off the author pages entirely (a publisher or
// organisation credited as author, e.g. Harvard Business Review; Alex, 22 Dec 2026). Its
// books still show the name in the byline, just unlinked. If the page was ever live, add a
// redirect for it in src/_redirects.
const authorHasPage = (n) => (authorsCfg[authorSlug(n)] || {}).page !== false;
for (const [n, list] of authorBooks) if (list.length >= AUTHOR_MIN && authorHasPage(n)) authorHref.set(n, `/authors/${authorSlug(n)}`);
const authorIndex = [...authorHref].map(([name, href]) => {
  const list = authorBooks.get(name);
  const themeCount = new Map();
  for (const b of list) for (const t of b.themes || []) themeCount.set(t, (themeCount.get(t) || 0) + 1);
  const themes = [...themeCount].sort((a, b) => b[1] - a[1])
    .map(([source, n]) => ({ source, n, ...(themeIndex.find((x) => x.source === source) || {}) }))
    .filter((t) => t.slug);
  const themeTotal = themes.reduce((n, t) => n + t.n, 0) || 1;
  for (const t of themes) t.pct = Math.round((t.n / themeTotal) * 1000) / 10;
  // Other authors this writer's books are hand-connected to, strongest first.
  const linked = new Map();
  for (const b of list) for (const c of b.connections || []) {
    if (!c.book.href) continue;
    for (const o of c.book.authorList || []) {
      if (o === name) continue;
      if (!linked.has(o)) linked.set(o, { name: o, href: authorHref.get(o) || null, n: 0, books: new Set() });
      const e = linked.get(o); e.n++; e.books.add(c.book);
    }
  }
  // Only writers who have their own page (26 Dec 2026, Alex): every card links somewhere.
  const connected = [...linked.values()].filter((e) => e.href)
    .sort((a, b) => b.n - a.n || a.name.localeCompare(b.name, 'en'))
    .slice(0, 8).map((e) => ({ ...e, books: [...e.books].slice(0, 3) }));
  const years = list.map((b) => +b.yearRead).filter(Boolean);
  const pubYears = list.map((b) => +b.yearPub).filter(Boolean);
  return {
    name, href, slug: href.split('/').pop(), books: list,
    byPub: list.slice().sort((a, b) => (+a.yearPub || 9999) - (+b.yearPub || 9999)),
    themes, connected,
    pages: list.reduce((n, b) => n + (b.pagesNum || 0), 0),
    firstRead: years.length ? Math.min(...years) : null, lastRead: years.length ? Math.max(...years) : null,
    pubFrom: pubYears.length ? Math.min(...pubYears) : null, pubTo: pubYears.length ? Math.max(...pubYears) : null,
    tiles: list.filter((b) => b.hasCover).slice(0, 5),
    fan: list.filter((b) => b.hasCover).slice(0, 7),
    photo: authorPhoto(href.split('/').pop()),
    links: authorLinksOf(href.split('/').pop()),
    initials: name.split(/\s+/).filter((w) => /^[A-Z]/.test(w)).map((w) => w[0]).filter((_, k, arr) => k === 0 || k === arr.length - 1).join(''),
    latestRead: list.map((b) => b.dateRead || '').sort().pop() || '',
    standouts: list.filter((b) => b.standout).length,
    color: themes[0] ? themes[0].color : '#8a8f98',
  };
}).sort((a, b) => b.books.length - a.books.length || a.name.localeCompare(b.name, 'en'));
const authorByName = new Map(authorIndex.map((a) => [a.name, a]));
for (const a of authorIndex) for (const c of a.connected) c.author = authorByName.get(c.name) || null;
// Per-book extras the author page cards show: theme dots and the publish-to-read gap.
for (const b of orderedRead) {
  b.themeDots = (b.themes || []).map((t) => themeIndex.find((x) => x.source === t)).filter(Boolean)
    .map((t) => ({ name: t.name, slug: t.slug, color: t.color }));
  const lag = b.yearRead && b.yearPub ? +b.yearRead - +b.yearPub : null;
  b.readLag = lag === null || isNaN(lag) || lag < 0 ? null : lag;
}
// Two-book authors: listed on /authors, no page of their own.
const authorPairs = [...authorBooks].filter(([n, l]) => l.length === AUTHOR_MIN - 1 && authorHasPage(n))
  .map(([name, list]) => ({ name, books: list }))
  .sort((a, b) => a.name.split(' ').pop().localeCompare(b.name.split(' ').pop(), 'en'));
for (const b of books) b.authorLinks = b.authorList.map((n) => ({ name: n, href: authorHref.get(n) || null }));

const site = {
  origin: ORIGIN,
  publicCount: publicBooks.length,
  readCount: readBooks.length,
  uniqueConnections: pairs.size,
  themeCount: themeIndex.length,
  authorCount: authorIndex.length,
  // EVERY read book with a page count — the one page total the site quotes. The
  // cumulative chart can only plot dated reads, so it carries its own, smaller
  // figure (cumPages.total) and says so in its caption.
  totalPages: readBooks.reduce((n, b) => n + (b.pagesNum || 0), 0),
  medianLag: lag.median,
};
// The follow-along corner card shows the three latest finishes with covers (26 Dec 2026).
const followCovers = readBooks.filter((b) => b.hasCover && b.dateRead)
  .sort((a, b) => String(b.dateRead).localeCompare(String(a.dateRead))).slice(0, 3)
  .map((b) => ({ id: b.id, t: b.shortTitle || b.title }));

// ---------------------------------------------------------------- picks
// Standout reads, by the year they were read, newest year first. Source: the Notion
// `Standout` checkbox. A year with no picks is simply absent — no algorithmic stand-in.
const standoutYears = [...new Set(readBooks.filter((b) => b.standout).map((b) => b.yearRead || ''))]
  .sort((a, b) => (b || '0').localeCompare(a || '0'))
  .map((y) => ({
    year: y,
    books: orderedRead.filter((b) => b.standout && (b.yearRead || '') === y),
  }));
const picks = standoutYears.flatMap((y) => y.books);

// ---------------------------------------------------------------- schema
const PERSON = {
  '@context': 'https://schema.org', '@type': 'Person', '@id': `${ORIGIN}/#alexdrost`,
  name: 'Alex Drost', jobTitle: 'Advisor & Speaker', image: 'https://alexdrost.com/alex-drost.jpg',
  url: `${ORIGIN}/about`,
  address: { '@type': 'PostalAddress', addressLocality: 'Detroit', addressRegion: 'MI', addressCountry: 'US' },
  sameAs: ['https://alexdrost.com', 'https://drost.us', 'https://alex.drost.us', 'https://bookshelf.drost.us',
    'https://vibe.drost.us', 'https://thebusinessofaccounting.com', 'https://connection.builders',
    'https://www.linkedin.com/in/adrost/'],
};
const PERSON_ABOUT = {
  ...PERSON,
  jobTitle: 'VP of Finance & Growth',
  worksFor: { '@type': 'Organization', name: 'Hall CPA' },
  hasCredential: [{ '@type': 'EducationalOccupationalCredential', credentialCategory: 'license', name: 'Certified Public Accountant (CPA)', recognizedBy: { '@type': 'Organization', name: 'State of Michigan' } }],
  alumniOf: [{ '@type': 'CollegeOrUniversity', name: 'Northwood University' }, { '@type': 'CollegeOrUniversity', name: 'Walsh College' }],
};
/**
 * WebSite node, emitted alongside Person as a two-node @graph on every page.
 * `author`/`publisher` reference the Person by @id rather than repeating it — that shared
 * identifier is what resolves this site and the rest of the portfolio to one entity.
 * No SearchAction: Google deprecated the sitelinks searchbox.
 */
const WEBSITE = {
  '@type': 'WebSite', '@id': `${ORIGIN}/#website`, url: `${ORIGIN}/`,
  name: 'Alex Drost\u2019s Bookshelf',
  description: 'A personal library of annotated books, themed and mapped by the threads that run between them.',
  inLanguage: 'en-US',
  author: { '@id': `${ORIGIN}/#alexdrost` },
  publisher: { '@id': `${ORIGIN}/#alexdrost` },
};
/** Person + WebSite as one graph. The Person keeps its own @context at the graph level. */
const identityGraph = (person) => {
  const { '@context': _ctx, ...node } = person;
  return { '@context': 'https://schema.org', '@graph': [node, WEBSITE] };
};

const J = (o) => JSON.stringify(o, null, 2);

function breadcrumb(trail) {
  return J({
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: trail.map((t, i) => ({ '@type': 'ListItem', position: i + 1, name: t.name, item: `${ORIGIN}${t.path}` })),
  });
}
const articleSchema = (page) => J({
  '@context': 'https://schema.org', '@type': 'Article', headline: page.h1Plain, description: page.description,
  author: { '@id': `${ORIGIN}/#alexdrost` }, publisher: { '@id': `${ORIGIN}/#alexdrost` },
  mainEntityOfPage: `${ORIGIN}${page.path}`, image: `${ORIGIN}/share.png`,
});
function collectionSchema(page, list) {
  return J({
    '@context': 'https://schema.org', '@type': 'CollectionPage', name: page.h1Plain, description: page.description,
    url: `${ORIGIN}${page.path}`,
    mainEntity: {
      '@type': 'ItemList', numberOfItems: list.length,
      itemListElement: list.slice(0, 100).map((b, i) => ({
        '@type': 'ListItem', position: i + 1,
        item: { '@type': 'Book', name: b.title, author: { '@type': 'Person', name: b.author }, url: `${ORIGIN}${b.href}` },
      })),
    },
  });
}
function bookSchema(b) {
  const o = {
    '@context': 'https://schema.org', '@type': 'Book', name: b.title,
    author: { '@type': 'Person', name: b.author },
    url: `${ORIGIN}${b.href}`,
    description: plain(b.summary || ''),
  };
  // Only claim an image we actually ship — a 404 in JSON-LD costs the rich result.
  if (b.hasCover) o.image = `${ORIGIN}/covers/${b.id}.jpg`;
  if (b.isbn) o.isbn = b.isbn;
  if (b.pagesNum) o.numberOfPages = b.pagesNum;   // never emit a zero
  if (b.yearPub) o.datePublished = String(b.yearPub);
  return J(o);
}

// ---------------------------------------------------------------- render setup
const env = nunjucks.configure(path.join(SRC, 'templates'), { autoescape: true });
env.addFilter('fmt', (s) => fmtText(s));
env.addFilter('date', (s) => fmtDate(s));
env.addFilter('day', (s) => fmtDay(s));
env.addFilter('num', (n) => Number(n).toLocaleString('en-US'));
env.addFilter('take', (a, n) => (Array.isArray(a) ? a.slice(0, n) : a));
env.addFilter('startsWith', (s2, p2) => String(s2 ?? '').startsWith(p2));
// Notion (source) theme name -> the name the site shows. One mapping, from themes.json.
const THEME_DISPLAY = new Map(themesCfg.map((t) => [t.source, t.name]));
env.addFilter('themeName', (t) => THEME_DISPLAY.get(t) || t);
env.addFilter('themeColor', (t) => THEME_COLORS[t] || THEME_COLORS.Other);

// ---------------------------------------------------------------- asset()
// Content-hashed URLs for the JS and CSS.
//
// WHY: these filenames carry no hash, and _headers caches them for a day. A deploy that
// changes two of them can therefore hand one visitor the new file and the old one of its
// partner, straight from cache. That is not hypothetical — it happened on 11 Oct 2026:
// app.js gained yearOrder() and analytics.js started calling it, and every browser with a
// day-old app.js got `ReferenceError: yearOrder is not defined` on /timeline and
// /analytics while the rest of the site looked fine.
//
// Appending a hash of the file's own bytes makes a changed file a different URL, so the
// pair can never be mixed. Same mechanism as the ?v= on the OG cards.
// The accent stylesheet is generated from src/data/accent.json before anything hashes it.
writeAccentCss();
env.addGlobal('faviconHref', faviconHref());
env.addGlobal('accent', ACCENT);
env.addGlobal('followCovers', followCovers);
const _assetHash = new Map();
function assetUrl(p2) {
  const rel = String(p2).replace(/^\//, '');
  if (!_assetHash.has(rel)) {
    const f = path.join(SRC, rel);
    if (!exists(f)) throw new Error(`asset() called for a file that does not exist: ${rel}`);
    _assetHash.set(rel, crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex').slice(0, 10));
  }
  return `/${rel}?v=${_assetHash.get(rel)}`;
}
env.addGlobal('asset', assetUrl);

// Colour lab (26 Dec 2026, Alex): a floating panel for trying accents, theme colours and page
// tones on real pages. Dev builds only: Cloudflare Pages sets CF_PAGES_BRANCH on every build,
// and the production branch is main, so the live site never gets it. COLOUR_LAB=1 forces it
// on for a local build. Nothing it changes is saved anywhere but the visitor's own browser.
const COLOUR_LAB = process.env.COLOUR_LAB === '1' || (!!process.env.CF_PAGES_BRANCH && process.env.CF_PAGES_BRANCH !== 'main');
env.addGlobal('colourLab', COLOUR_LAB);

// Primary nav, in order. The `explore` entry is the Explore menu on desktop and a
// labelled group on mobile. Items marked `mobileOnly` appear only in the mobile group:
// Recommendations left the desktop bar and is reached from the home page, the footer,
// About, Up Next and the 404 instead.
const NAV = [
  { label: 'Library', path: '/library' },
  // Shown as "TBR" since 26 Dec 2026 (Alex); the URL stays /up-next, it is live and linked.
  { label: 'TBR', path: '/up-next' },
  // Themes and Timeline moved into Explore on 20 Dec 2026 (Alex): the bar is now the
  // four places people go first, and Explore holds the ways of slicing the shelf.
  { label: 'Explore', explore: true, items: [
    { label: 'Themes', path: '/themes' },
    { label: 'Timeline', path: '/timeline' },
    { label: 'Connections', path: '/connections' },
    { label: 'Authors', path: '/authors' },
    { label: 'Shelf Map', path: '/map' },
    { label: 'Analytics', path: '/analytics' },
    // Added 22 Dec 2026 from the page wall (Alex: "worth adding ... polish them up").
    { label: 'Topics', path: '/topics' },
    { label: 'Reading Paths', path: '/paths' },
    { label: 'The Shelf', path: '/shelf' },
    { label: 'Recommendations', path: '/recommendations', mobileOnly: true },
  ] },
  { label: 'About', path: '/about' },
];
/** Is `item` (or, for Explore, any of its children) the current page or its parent? */
// Explore lights up only for the pages it actually lists on desktop (not mobileOnly).
const navHere = (pagePath, item) => (item.explore ? item.items.filter((x) => !x.mobileOnly) : [item])
  .some((x) => x.path === pagePath || String(pagePath || '').startsWith(x.path + '/'));
env.addGlobal('navHere', navHere);
const GENERATED = (name) => `<!-- GENERATED — DO NOT EDIT. Source: src/templates/${name} -->\n`;

fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(DIST, { recursive: true });

const writtenRoutes = [];
let mapBytes = 0;
function emit(routePath, templateName, ctx, { indexable = true, priority = 0.5 } = {}) {
  const page = ctx.page;
  page.breadcrumbJson = breadcrumb(page.trail || [{ name: 'Bookshelf', path: '/' }, { name: page.crumb, path: page.path }]);
  // Every route gets its own card. Falling back to the home card means a route added
  // later still ships a valid og:image rather than none at all.
  page.og = OG.get(routePath) || OG.get('/');
  const html = GENERATED(templateName) + env.render(templateName, {
    site, nav: NAV, personJson: J(identityGraph(page.person || PERSON)), ...ctx,
  });
  // `/library` is written as library.html, not library/index.html. Cloudflare Pages serves
  // a directory index only at the slash URL and 308-redirects `/library` to `/library/`,
  // so with index.html files every canonical, sitemap entry and internal link (all
  // slashless) was a redirect. A `.html` file is served at the slashless URL directly,
  // and the slash form now redirects to it instead.
  const rel = routePath === '/' ? 'index.html' : `${routePath.replace(/^\//, '')}.html`;
  const abs = path.join(DIST, rel);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, html);
  writtenRoutes.push({ path: routePath, file: rel, indexable: indexable && !page.noindex, priority });
}

// {{COUNT}} is the READ shelf, not the public one. publicCount also counts `reading`
// and `TBR`, which is why the footer said 348 against the home page's 322. Every
// number the site says out loud is the number of books finished.
const tokens = { '{{COUNT}}': String(site.readCount), '{{READ}}': String(site.readCount), '{{CONNECTIONS}}': site.uniqueConnections.toLocaleString('en-US'), '{{PICKCOUNT}}': String(picks.length), '{{THEMES}}': String(site.themeCount) };
const fill = (s) => Object.entries(tokens).reduce((acc, [k, val]) => acc.split(k).join(val), String(s ?? ''));
const confirmMarkers = [];
const scanMarkers = (where, text) => { for (const m of String(text).matchAll(/\[CONFIRM[^\]]*\]/g)) confirmMarkers.push({ where, marker: m[0] }); };

function copyPage(file) {
  const { meta, body } = frontMatter(read(path.join(SRC, 'pages', file)));
  scanMarkers(file, body); scanMarkers(file, JSON.stringify(meta));
  return {
    meta,
    copy: { kicker: fill(meta.kicker), h1: fill(meta.h1), standfirst: fill(meta.standfirst), portrait: meta.portrait || '', bio: meta.bio ? inline(fill(meta.bio)) : '', html: markdown(fill(body)) },
  };
}

// ================================================================ OG IMAGES
// Built here, rendered at the very end. Describing every card up front is what lets
// emit() hang `page.og` off each route as the HTML is written, so the meta tags and the
// files that back them can never disagree about a path or a ?v=.
const OG = buildOgManifest({
  origin: ORIGIN, orderedRead, themeIndex, yearIndex, authorIndex, currentlyReading, tbr, site, picks,
  libraryPages: Math.max(1, Math.ceil(orderedRead.length / PER_PAGE)),
});

// ================================================================ ROUTES
// ---- / -----------------------------------------------------------------
{
  const featuredBook = orderedRead[0];
  // The home feature read as a stub at one sentence. Two sentences plus the first core
  // idea — still well short of the book page, so guardrail 5 holds.
  {
    const full = plain(featuredBook.summary || '').trim();
    const cut = (t, max) => (t.length > max ? t.slice(0, max).replace(/\s+\S*$/, '') + '\u2026' : t);
    // GUARDRAIL 5, THE HARD PART: the lead-in must be STRICTLY SHORTER than the summary.
    // Two sentences capped at 340 characters is not enough on its own — a summary that is
    // itself two sentences and under 340 comes back unchanged, and the home page then
    // carries the complete prose that is supposed to live on exactly one URL. Not
    // hypothetical: it went live on 13 September 2026 when Den of Thieves (319 characters,
    // two sentences) became the newest read, and `npm run qa` caught it. So try two
    // sentences, then one, then a forced truncation — first one that actually shortens.
    const ends = sentenceEnds(full);
    let lead = '';
    for (const n of [2, 1]) {
      if (ends.length >= n && ends[n - 1] < full.length) { lead = full.slice(0, ends[n - 1]); break; }
    }
    if (!lead) lead = cut(full, Math.max(1, Math.min(200, full.length - 1)));
    featuredBook.leadIn = fmtText(cut(lead, 340));
    featuredBook.coreLead = fmtText(cut(plain((featuredBook.core || [])[0] || ''), 190));
  }
  // 24 — three full rows of eight on desktop, and it divides by 2, 3, 4 and 6, so no
  // row is left with orphans at any breakpoint.
  // Starts at book 2: book 1 is the feature card directly above, and showing it twice
  // in one screen read as a bug.
  const recent = orderedRead.slice(1, 25);
  const page = {
    path: '/', crumb: 'Home',
    title: `Alex Drost’s Bookshelf — ${site.readCount} Books, Annotated and Connected`,
    description: describe(`A personal library of ${site.readCount} books — each with a summary, core ideas, and ${site.uniqueConnections.toLocaleString('en-US')} hand-made links between them.`),
    trail: [{ name: 'Bookshelf', path: '/' }],
  };
  page.extraJson = collectionSchema({ ...page, h1Plain: 'Alex Drost’s bookshelf' }, recent);
  // ---- Dec 2026 home redesign (handoff: project files homepage-bookpage/HANDOFF.md) ----
  // Stats card: books and pages per year from 2022, the current year highlighted.
  const statYears = yearsPresent.filter((y) => +y >= 2022).map((y) => {
    const bs = readBooks.filter((b) => b.yearRead === y);
    return { y, books: bs.length, pages: bs.reduce((n, b) => n + (b.pagesNum || 0), 0) };
  });
  const maxB = Math.max(1, ...statYears.map((y) => y.books)), maxP = Math.max(1, ...statYears.map((y) => y.pages));
  for (const y of statYears) { y.hb = Math.round(1000 * y.books / maxB) / 10; y.hp = Math.round(1000 * y.pages / maxP) / 10; }
  const thisYear = statYears[statYears.length - 1] || { y: '', books: 0, pages: 0 };
  // Books by theme: ten tiles, Religion & Faith pinned last. home.js reshuffles the rest
  // on every load (weighted by count); this server order is the no-JS fallback.
  const PINNED_LAST = 'Religion & Faith';
  const themeTiles = themeIndex.slice()
    .sort((a, b) => (a.source === PINNED_LAST) - (b.source === PINNED_LAST) || b.books.length - a.books.length)
    .map((t) => ({ name: t.name, source: t.source, href: `/themes/${t.slug}`, n: t.books.length, color: t.color,
      covers: t.books.filter((b) => b.hasCover).slice(0, 3) }));
  // Pool for the random shelf, Surprise me and A year ago (all client-side, so they change
  // per visit and per day without a rebuild). Compact rows: [id, title, author, href, dateRead, hasCover].
  const homePool = orderedRead.map((b) => [b.id, b.shortTitle, b.author, b.href, b.dateRead || '', b.hasCover ? 1 : 0]);
  // Server-side first paint for the random shelf: a random 16 with covers, never the feature.
  const shelfFirst = orderedRead.filter((b) => b.hasCover && b !== featuredBook)
    .map((b) => [Math.random(), b]).sort((x, y) => x[0] - y[0]).slice(0, 16).map((x) => x[1]);
  // A year ago: the dated read closest to exactly one year before the build. home.js redoes
  // this against the visitor's own date, so it moves daily even between builds.
  const yearAgo = (() => {
    const t = new Date(); t.setFullYear(t.getFullYear() - 1);
    let best = null, bd = Infinity;
    for (const b of orderedRead) {
      if (!b.dateRead) continue;
      const d = Math.abs(readDate(b.dateRead) - t);
      if (d < bd) { bd = d; best = b; }
    }
    return best;
  })();
  emit('/', 'home.njk', { page, featuredBook, recent, picks: picks.slice(0, 6), readingPicks, currentlyReading, themeIndex,
    statYears, thisYear, themeTiles, homePool: JSON.stringify(homePool).replace(/</g, '\\u003c'), shelfFirst, yearAgo }, { priority: 1.0 });
}

// ---- /about /recommendations /up-next ----------------------------------
for (const [route, tpl, file, schema, prio] of [
  ['/about', 'about.njk', 'about.md', null, 0.9],
  ['/recommendations', 'picks.njk', 'recommendations.md', 'article', 0.9],
  ['/up-next', 'up-next.njk', 'up-next.md', null, 0.7],
]) {
  const { meta, copy } = copyPage(file);
  const page = {
    path: route, crumb: meta.crumb, title: fill(meta.title), description: fill(meta.description),
    ogType: meta.ogType || 'website', h1Plain: plain(fill(meta.h1)).replace(/&rsquo;/g, '’'),
    person: route === '/about' ? PERSON_ABOUT : PERSON,
  };
  if (schema === 'article') page.extraJson = articleSchema(page);
  // /about and /recommendations are the Dec 2026 redesigns Alex picked on 22 Dec; their
  // meta still comes from about.md / recommendations.md, the body copy is in the template.
  const extra = route === '/about' ? aboutData() : route === '/recommendations'
    ? recommendationsData({ standoutYears, readDate, site, THEME_DISPLAY, THEME_COLORS }) : {};
  emit(route, tpl, { page, copy, picks, standoutYears, currentlyReading, tbr, ...extra }, { priority: prio });
}

/** The books and counts the About page names in its copy. */
function aboutData() {
  const by = (slug) => orderedRead.find((b) => b.slug === slug) || null;
  return {
    aboutConn: site.uniqueConnections.toLocaleString('en-US'),
    aboutBooks: { darkMoney: by('dark-money'), powerWorshippers: by('the-power-worshippers'), chipWar: by('chip-war'),
      appleInChina: by('apple-in-china'), empireOfPain: by('empire-of-pain'), badBlood: by('bad-blood') },
  };
}

// ---- /library + pagination ---------------------------------------------
const libraryPages = Math.max(1, Math.ceil(orderedRead.length / PER_PAGE));
for (let n = 1; n <= libraryPages; n++) {
  const slice = orderedRead.slice((n - 1) * PER_PAGE, n * PER_PAGE);
  const route = n === 1 ? '/library' : `/library/${n}`;
  const page = {
    path: route, crumb: n === 1 ? 'Library' : `Library, page ${n}`,
    title: n === 1
      ? `The Full Library — ${orderedRead.length} Books | Alex Drost’s Bookshelf`
      : `The Full Library, Page ${n} of ${libraryPages} | Alex Drost’s Bookshelf`,
    description: n === 1
      ? describe(`Every one of the ${orderedRead.length} books on the shelf, most recent read first — summaries, themes, and the connections between them.`)
      : describe(`Page ${n} of ${libraryPages} of the full library: books ${(n - 1) * PER_PAGE + 1}–${Math.min(n * PER_PAGE, orderedRead.length)} of ${orderedRead.length}, most recent read first.`),
    h1Plain: 'The full library',
    trail: [{ name: 'Bookshelf', path: '/' }, { name: 'Library', path: '/library' }].concat(n === 1 ? [] : [{ name: `Page ${n}`, path: route }]),
    prev: n === 2 ? '/library' : n > 2 ? `/library/${n - 1}` : null,
    next: n < libraryPages ? `/library/${n + 1}` : null,
  };
  page.extraJson = collectionSchema(page, slice);
  emit(route, 'library.njk', {
    page, books: slice, pageNum: n, totalPages: libraryPages, perPage: PER_PAGE,
    total: orderedRead.length, themeIndex,
  }, { priority: n === 1 ? 0.8 : 0.6 });
}

// ---- /themes + theme pages ---------------------------------------------
{
  const page = {
    path: '/themes', crumb: 'Themes', title: 'Themes — Alex Drost’s Bookshelf',
    description: describe(`The ${themeIndex.length} themes the shelf is organised around, from business and psychology through to politics and faith.`),
    h1Plain: 'What the library is about',
    trail: [{ name: 'Bookshelf', path: '/' }, { name: 'Themes', path: '/themes' }],
  };
  emit('/themes', 'themes-hub.njk', { page, themeIndex, ...themeHubData({ themeIndex, yearsPresent }) }, { priority: 0.8 });
}
const THEME_CARDS = 12;
for (const t of themeIndex) {
  const route = `/themes/${t.slug}`;
  const page = {
    path: route, crumb: t.name,
    title: `${t.name} — ${t.books.length} Books | Alex Drost’s Bookshelf`,
    description: describe(`${t.books.length} books on ${t.name.toLowerCase()}.`, t.intro),
    h1Plain: t.name,
    trail: [{ name: 'Bookshelf', path: '/' }, { name: 'Themes', path: '/themes' }, { name: t.name, path: route }],
  };
  page.showCrumbs = true;
  page.extraJson = collectionSchema(page, t.books);
  // The 12 most recent as full cards, the rest as the compact cover grid the library
  // uses. Politics & Power alone was 130 cards — ~11,000px on desktop, ~29,000px on a phone.
  // Rows for the search/sort/filter bar (theme.js): [title, author, href, id, hasCover,
  // dateRead, pages, yearRead, other themes (display names)].
  const others = new Map();
  const themePool = t.books.map((b) => {
    const o = (b.themes || []).filter((x) => x !== t.source).map((x) => THEME_DISPLAY.get(x) || x);
    o.forEach((x) => others.set(x, (others.get(x) || 0) + 1));
    return [b.shortTitle, b.author, b.href, b.id, b.hasCover ? 1 : 0, b.dateRead || '', b.pagesNum || 0, b.yearRead || '', o];
  });
  const coThemes = [...others].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([name, n]) => ({ name, n }));
  const readYears = [...new Set(t.books.map((b) => b.yearRead).filter(Boolean))].sort().reverse();
  emit(route, 'theme.njk', {
    page, theme: t, books: t.books, featured: t.books.slice(0, THEME_CARDS), rest: t.books.slice(THEME_CARDS),
    themePool: JSON.stringify(themePool).replace(/</g, '\\u003c'), coThemes, readYears,
  }, { priority: 0.7 });
}

// ---- /authors + author pages ---------------------------------------------
{
  const page = {
    path: '/authors', crumb: 'Authors', title: 'Authors — Alex Drost’s Bookshelf',
    description: describe(`The ${authorIndex.length} writers with ${AUTHOR_MIN} or more books on the shelf: what they write about, when I read them, and who they connect to.`),
    h1Plain: 'The authors I keep coming back to',
    trail: [{ name: 'Bookshelf', path: '/' }, { name: 'Authors', path: '/authors' }],
  };
  const authorThemes = themeIndex.filter((t) => authorIndex.some((a) => a.themes.some((x) => x.slug === t.slug)));
  emit('/authors', 'authors-hub.njk', { page, authorIndex, authorThemes, authorMin: AUTHOR_MIN }, { priority: 0.7 });
}
for (const a of authorIndex) {
  const span = a.firstRead && a.lastRead ? (a.firstRead === a.lastRead ? ` in ${a.firstRead}` : ` between ${a.firstRead} and ${a.lastRead}`) : '';
  const page = {
    path: a.href, crumb: a.name,
    title: `${a.name} — ${a.books.length} Books Read | Alex Drost’s Bookshelf`,
    description: describe(`${a.books.length} books by ${a.name} read${span}: ${a.books.slice(0, 3).map((b) => b.shortTitle).join(', ')}${a.books.length > 3 ? ' and more' : ''}, with summaries and connections.`),
    h1Plain: a.name,
    trail: [{ name: 'Bookshelf', path: '/' }, { name: 'Authors', path: '/authors' }, { name: a.name, path: a.href }],
  };
  page.showCrumbs = true;
  page.extraJson = collectionSchema(page, a.books);
  emit(a.href, 'author.njk', { page, author: a }, { priority: 0.6 });
}

// ---- /timeline + year pages --------------------------------------------
{
  const page = {
    path: '/timeline', crumb: 'Timeline', title: 'Reading Timeline — Alex Drost’s Bookshelf',
    description: describe(`Books finished each year from ${yearsPresent[0]} to ${yearsPresent[yearsPresent.length - 1]}, and how the mix of subjects has shifted.`),
    h1Plain: 'Reading over time',
    trail: [{ name: 'Bookshelf', path: '/' }, { name: 'Timeline', path: '/timeline' }],
  };
  // Redesign picked 22 Dec 2026: newest year first, and inside a year newest month and
  // newest finish first, so the page reads from now backwards.
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const tlYears = yearIndex.slice().reverse().map((y) => {
    const months = MON.map((m) => ({ m, books: [] }));
    for (const b of y.books) { const d = readDate(b.dateRead); if (d) months[d.getUTCMonth()].books.push(b); }
    months.forEach((mo) => mo.books.sort((a, b) => (b.dateRead || '').localeCompare(a.dateRead || '')));
    const mix = new Map();
    for (const b of y.books) for (const t of b.themes || []) mix.set(t, (mix.get(t) || 0) + 1);
    const total = [...mix.values()].reduce((a, n) => a + n, 0) || 1;
    const themes = [...mix].sort((a, b) => b[1] - a[1]).map(([t, n]) => ({ name: THEME_DISPLAY.get(t) || t, color: THEME_COLORS[t] || THEME_COLORS.Other, n, pct: +(100 * n / total).toFixed(1) }));
    const pages = y.books.reduce((n, b) => n + (b.pagesNum || 0), 0);
    const busiest = months.reduce((a, m) => (m.books.length > a.books.length ? m : a), months[0]);
    return { year: y.year, n: y.books.length, pages, pagesFmt: pages.toLocaleString('en-US'), themes, months: months.slice().reverse(),
      busiest: busiest.books.length ? busiest.m : null, standouts: y.books.filter((b) => b.standout).length };
  });
  emit('/timeline', 'timeline.njk', { page, tlYears, tlTotal: tlYears.reduce((a, y) => a + y.n, 0), undated, streaks }, { priority: 0.8 });
}
for (const y of yearIndex) {
  const route = `/${y.year}`;
  const pagesRead = y.books.reduce((n, b) => n + (b.pagesNum || 0), 0);
  const page = {
    path: route, crumb: y.year, title: `What I Read in ${y.year} — Alex Drost’s Bookshelf`,
    description: describe(`The ${y.books.length} books finished in ${y.year} — ${pagesRead.toLocaleString('en-US')} pages, most recent read first, with themes and connections.`),
    h1Plain: `What I read in ${y.year}`,
    trail: [{ name: 'Bookshelf', path: '/' }, { name: 'Timeline', path: '/timeline' }, { name: y.year, path: route }],
  };
  page.showCrumbs = true;
  page.extraJson = collectionSchema(page, y.books);

  // Group into months, newest first, skipping months with no finish. The /timeline month
  // bars link to /{year}#m-{MM}, so these ids are the landing points for that chart.
  const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'];
  const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const buckets = new Map();
  const undatedInYear = [];
  for (const b of y.books) {
    const mm = (b.dateRead || '').split('/')[1];
    if (!mm || !MONTHS_LONG[+mm - 1]) { undatedInYear.push(b); continue; }
    if (!buckets.has(mm)) buckets.set(mm, []);
    buckets.get(mm).push(b);
  }
  const months = [...buckets.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([mm, list]) => ({
      mm, name: `${MONTHS_LONG[+mm - 1]} ${y.year}`, short: MONTHS_SHORT[+mm - 1],
      books: list, pages: list.reduce((n, b) => n + (b.pagesNum || 0), 0),
    }));

  emit(route, 'year.njk', { page, year: y.year, books: y.books, pagesRead, months, undatedInYear }, { priority: 0.7 });
}

// ---- /connections -------------------------------------------------------
{
  const page = {
    path: '/connections', crumb: 'Connections', title: 'The Connection Map — Alex Drost’s Bookshelf',
    description: describe(`${site.uniqueConnections.toLocaleString('en-US')} hand-made links across ${site.readCount} books — what connects to what, and why it was worth recording.`),
    h1Plain: 'The web of connections',
    trail: [{ name: 'Bookshelf', path: '/' }, { name: 'Connections', path: '/connections' }],
  };
  page.extraJson = articleSchema(page);
  emit('/connections', 'connections.njk', {
    page, matrix, matrixMax, themeNames,
    themesCfg: matrixThemesCfg.map((t) => ({ ...t, color: THEME_COLORS[t.source] || THEME_COLORS.Other,
      short: t.name.startsWith('Personal Growth') ? 'Growth' : t.name.split(/[\s&]+/)[0] })),
    matrixCross: matrix.reduce((n, row, i) => n + row.reduce((m, v, j) => m + (j < i ? v : 0), 0), 0),
    crossPairs: crossPairs.slice(0, 12),
  }, { priority: 0.8 });
}

// ---- /map ---------------------------------------------------------------
// The shelf map: every read book as its cover on a pan-and-zoom canvas, regrouped by
// theme, author, connection web or year. Everything it needs ships in one small JSON file
// plus one cover atlas, so the page makes two requests instead of 300 cover fetches.
// Read books only — the same shelf gate as books.json, and no summaries or dates beyond
// the year read, which /timeline already publishes.
{
  const ATLAS_W = 64, ATLAS_H = 96, ATLAS_COLS = 20;
  // A co-written book sits in the cluster of whichever of its authors has the most books
  // on the shelf (Peril goes to Woodward, not Costa). `aa` keeps the full byline for display.
  const placeAuthor = (b) => (b.authorList || []).slice().sort((x, y) =>
    (authorBooks.get(y) || []).length - (authorBooks.get(x) || []).length)[0] || 'Unknown';
  const withCover = orderedRead.filter((b) => b.hasCover);
  const atlasIndex = new Map(withCover.map((b, i) => [b.id, i]));
  const rows = Math.max(1, Math.ceil(withCover.length / ATLAS_COLS));
  const tiles = await Promise.all(withCover.map(async (b, i) => ({
    input: await sharp(path.join(coversDir, `${b.id}.jpg`)).resize(ATLAS_W, ATLAS_H, { fit: 'cover' }).toBuffer(),
    left: (i % ATLAS_COLS) * ATLAS_W, top: Math.floor(i / ATLAS_COLS) * ATLAS_H,
  })));
  const atlasBuf = await sharp({ create: { width: ATLAS_COLS * ATLAS_W, height: rows * ATLAS_H, channels: 3, background: '#ffffff' } })
    .composite(tiles).webp({ quality: 68, effort: 6 }).toBuffer();
  const atlasName = `atlas.${crypto.createHash('sha256').update(atlasBuf).digest('hex').slice(0, 10)}.webp`;
  fs.mkdirSync(path.join(DIST, 'map'), { recursive: true });
  fs.writeFileSync(path.join(DIST, 'map', atlasName), atlasBuf);

  const mapData = {
    atlas: { url: `/map/${atlasName}`, w: ATLAS_W, h: ATLAS_H, cols: ATLAS_COLS },
    themes: themeIndex.map((t) => ({ source: t.source, name: t.name, slug: t.slug })),
    authorPages: Object.fromEntries(authorHref),
    books: orderedRead.map((b) => ({
      id: b.id, t: b.shortTitle, a: placeAuthor(b), aa: authorName(b.author), th: b.themes || [], y: b.yearRead || '',
      s: b.slug, c: atlasIndex.has(b.id) ? atlasIndex.get(b.id) : -1,
      k: [...(cmap.get(b.id) || [])].filter((id) => byId.get(id) && byId.get(id).shelf === 'read'),
    })),
  };
  const mapJson = JSON.stringify(mapData);
  const mapJsonName = `data/map.${crypto.createHash('sha256').update(mapJson).digest('hex').slice(0, 10)}.json`;
  fs.mkdirSync(path.join(DIST, 'data'), { recursive: true });
  fs.writeFileSync(path.join(DIST, mapJsonName), mapJson);
  mapBytes = atlasBuf.length + mapJson.length;

  const page = {
    path: '/map', crumb: 'Shelf map', title: 'The Shelf Map — Alex Drost’s Bookshelf',
    description: describe(`All ${site.readCount} books as covers on one map — grouped by theme, by author, by year, or pulled together by the ${site.uniqueConnections.toLocaleString('en-US')} links between them.`),
    h1Plain: 'The shelf map',
    trail: [{ name: 'Bookshelf', path: '/' }, { name: 'Shelf map', path: '/map' }],
  };
  emit('/map', 'map.njk', {
    page, mapDataUrl: `/${mapJsonName}`,
    themeKey: themeIndex.map((t) => ({ source: t.source, name: t.name, color: THEME_COLORS[t.source] || THEME_COLORS.Other })),
  }, { priority: 0.6 });
}

// ---- /analytics ---------------------------------------------------------
{
  const page = {
    path: '/analytics', crumb: 'Analytics', title: 'Reading Analytics — Alex Drost’s Bookshelf',
    description: describe(`${site.readCount} books, ${site.totalPages.toLocaleString('en-US')} pages, and what the numbers say about how the reading has changed.`),
    h1Plain: 'Reading analytics',
    trail: [{ name: 'Bookshelf', path: '/' }, { name: 'Analytics', path: '/analytics' }],
  };
  page.extraJson = articleSchema(page);
  // Explorer rows: [title, author, href, id, hasCover, dateRead, pages, theme (display), colour, yearPub, themes (display)[]]
  const rows = orderedRead.filter((b) => readDate(b.dateRead)).map((b) => {
    const t0 = (b.themes || [])[0];
    return [b.shortTitle, b.author, b.href, b.id, b.hasCover ? 1 : 0, b.dateRead, b.pagesNum || 0,
      t0 ? THEME_DISPLAY.get(t0) || t0 : 'Other', THEME_COLORS[t0] || THEME_COLORS.Other, +b.yearPub || 0,
      (b.themes || []).map((t) => THEME_DISPLAY.get(t) || t)];
  });
  // Headline takeaways and KPI strip (26 Dec 2026, Alex: "more management consultant").
  // All computed here from the read shelf, so the words can never drift from the charts.
  const exec = (() => {
    const dated = readBooks.filter((b) => readDate(b.dateRead) && +b.yearRead >= +YEAR_FLOOR);
    const yrs = [...new Set(dated.map((b) => +b.yearRead))].sort((a, b) => a - b);
    const per = new Map(yrs.map((y) => [y, dated.filter((b) => +b.yearRead === y)]));
    const latest = yrs[yrs.length - 1], first = yrs[0];
    const steady = yrs.filter((y) => y >= latest - 3);
    const avg = Math.round(steady.reduce((n, y) => n + per.get(y).length, 0) / steady.length);
    const prim = (b) => (b.themes || [])[0] || 'Other';
    const share = (list, t) => (list.length ? list.filter((b) => prim(b) === t).length / list.length : 0);
    const early = dated.filter((b) => +b.yearRead <= first + 2), late = dated.filter((b) => +b.yearRead >= latest - 1);
    const themesAll = themeIndex.map((t) => t.source);
    // the core = the theme the most books carry (any of their themes), as on /themes
    const carry = (t) => readBooks.filter((b) => (b.themes || []).includes(t)).length;
    const coreT = themesAll.slice().sort((a, b) => carry(b) - carry(a))[0];
    const core = [coreT, carry(coreT) / readBooks.length];
    const moves = themesAll.map((t) => [t, share(late, t) - share(early, t)]).sort((a, b) => b[1] - a[1]);
    const up = moves[0], down = moves[moves.length - 1];
    const disp = (t) => THEME_DISPLAY.get(t) || t;
    const days = (list) => {
      const ds = list.map((b) => +readDate(b.dateRead)).sort((a, b) => a - b);
      const g = ds.slice(1).map((d, i) => (d - ds[i]) / 864e5).sort((a, b) => a - b);
      return g.length ? Math.round(g[Math.floor(g.length / 2)]) : 0;
    };
    // Velocity is compared with the first year of steady records, not the first year on
    // file: before then many finish dates were entered in batches.
    const vNow = days(per.get(latest)), vFirst = days(per.get(steady[0]));
    const weekShare = (() => { const ds = per.get(latest).map((b) => +readDate(b.dateRead)).sort((a, b) => a - b); const g = ds.slice(1).map((d, i) => (d - ds[i]) / 864e5); return g.length ? Math.round(100 * g.filter((x) => x <= 7).length / g.length) : 0; })();
    const pp = (v) => `${v > 0 ? '+' : ''}${Math.round(v * 100)} pts`;
    return {
      latest, first, steadyFrom: steady[0], avg, latestN: per.get(latest).length, firstN: per.get(first).length,
      vNow, vFirst, weekShare, coreN: carry(coreT),
      core: { name: disp(core[0]), pct: Math.round(core[1] * 100), color: THEME_COLORS[core[0]] || THEME_COLORS.Other },
      up: { name: disp(up[0]), d: pp(up[1]), color: THEME_COLORS[up[0]] || THEME_COLORS.Other },
      down: { name: disp(down[0]), d: pp(down[1]), color: THEME_COLORS[down[0]] || THEME_COLORS.Other },
      earlySpan: `${first}–${String(first + 2).slice(2)}`, lateSpan: `${latest - 1}–${String(latest).slice(2)}`,
    };
  })();
  const themeKey = themeIndex.map((t) => ({ name: t.name, color: THEME_COLORS[t.source] || THEME_COLORS.Other }));
  emit('/analytics', 'analytics.njk', { page, lag, streaks, exec, cumPages, yearFloor: YEAR_FLOOR,
    axRows: JSON.stringify(rows).replace(/</g, '\\u003c'), axThemes: themeKey }, { priority: 0.8 });
}

// ---- book page helpers (Dec 2026) ----------------------------------------
const tagList = (b) => String(b.tags || '').split(',').map((t) => t.trim()).filter(Boolean);
/**
 * The "Connected to N other books" web: the book in the middle, its connections on an
 * ellipse. Width grows with N (max(560, min(1080, 400 + N*42))), height is fixed at 400.
 * Positions are returned as percentages so the web scales down on phones. Each link carries
 * the reasons it exists, derived at build: shared themes and shared tags. Edges have no
 * reason text of their own in Notion yet; a link with neither is drawn dashed.
 */
function connectionWeb(b) {
  const N = b.connections.length;
  if (!N) return null;
  const W = Math.max(560, Math.min(1080, 400 + N * 42)), H = 400, CX = W / 2, CY = 200, RX = CX - 60, RY = 150;
  const myTags = tagList(b);
  const nodes = b.connections.map((c, i) => {
    const ang = -Math.PI / 2 + (i * 2 * Math.PI) / N;
    const x = CX + RX * Math.cos(ang), y = CY + RY * Math.sin(ang);
    const sharedTags = tagList(c.book).filter((t) => myTags.includes(t));
    const why = [...c.shared.map((t) => `Both ${THEME_DISPLAY.get(t) || t}`), ...sharedTags.map((t) => `Both tagged ${t}`)];
    return { book: c.book, x: Math.round(x), y: Math.round(y), lx: +(100 * (x - 28) / W).toFixed(2), ly: +(100 * (y - 42) / H).toFixed(2), why };
  });
  // Hovering a cover shows a few of THAT book's own links: books one step further out.
  // Ones already in this web are skipped; standouts and well-linked books come first.
  const inWeb = new Set([b, ...nodes.map((n) => n.book)]);
  nodes.forEach((n) => {
    n.also = n.book.connections.map((c) => c.book).filter((o) => !inWeb.has(o) && o.href)
      .sort((x, y) => (y.standout - x.standout) || (y.connections.length - x.connections.length)).slice(0, 3);
  });
  return { W, H, CX, CY, RX, RY, nodes, cw: +(100 * 56 / W).toFixed(2), mw: +(100 * 88 / W).toFixed(2), ml: +(100 * (CX - 44) / W).toFixed(2) };
}
/** "Where this sits in my reading": 5 dated reads before and 5 after, oldest first. */
const datedAsc = orderedRead.filter((b) => readDate(b.dateRead)).slice().reverse();
function readingStrip(b) {
  const i = datedAsc.indexOf(b);
  if (i < 0) return null;
  const t0 = readDate(b.dateRead);
  return datedAsc.slice(Math.max(0, i - 5), i + 6).map((o) => {
    const t = readDate(o.dateRead), days = Math.round((t - t0) / 864e5);
    return { book: o, cur: o === b, weekday: WEEKDAY[t.getUTCDay()], date: fmtDay(o.dateRead),
      off: o === b ? 'Read this day' : days === 0 ? 'Same day' : `${days > 0 ? '+' : '\u2212'}${Math.abs(days)} day${Math.abs(days) === 1 ? '' : 's'}` };
  });
}

// ---- /book/{slug} × 318 -------------------------------------------------
const gated = [];
for (const b of orderedRead) {
  const noindex = b.prose < LAUNCH_THRESHOLD;
  if (noindex) gated.push(b);
  const themeLinks = (b.themes || []).map((t) => themeIndex.find((x) => x.source === t)).filter(Boolean);
  const yearLink = b.yearRead && yearsPresent.includes(b.yearRead) ? `/${b.yearRead}` : null;
  const page = {
    path: b.href, crumb: b.shortTitle, noindex,
    // These are articles about a book, not the site itself. og:type frames how LinkedIn and
    // Slack render the preview; "website" on 321 subpages is simply the wrong assertion.
    ogType: 'article',
    title: `${b.shortTitle} by ${b.author} — Summary & Key Ideas | Alex Drost’s Bookshelf`,
    description: describe(b.teaser || `${b.title} by ${b.author}.`),
    h1Plain: b.title,
    trail: [{ name: 'Bookshelf', path: '/' }, { name: 'Library', path: '/library' }, { name: b.shortTitle, path: b.href }],
    extraJson: bookSchema(b),
    showCrumbs: true,
  };
  // ---- Dec 2026 book page (handoff: project files homepage-bookpage/HANDOFF.md) ----
  const ci = String(b.title).indexOf(':');
  const subtitle = ci > 0 ? String(b.title).slice(ci + 1).trim() : '';
  const themeChips = themeLinks.map((t) => ({ ...t, color: t.color, n: t.books.length }));
  // Core ideas arrive as "Label: text"; the label becomes the card heading.
  const coreCards = (b.core || []).map((c) => {
    const i = String(c).indexOf(': ');
    return i > 0 && i < 70 ? { k: c.slice(0, i), v: c.slice(i + 2) } : { k: '', v: c };
  });
  const web = connectionWeb(b);
  const strip = readingStrip(b);
  emit(b.href, 'book.njk', { page, book: b, themeLinks, yearLink, connections: b.connections, subtitle, themeChips, coreCards, web, strip }, { priority: 0.5 });
}

// ---- /404 ---------------------------------------------------------------
{
  const page = { path: '/404', crumb: 'Not found', noindex: true, title: 'Page not found — Alex Drost’s Bookshelf', description: 'That page is not on the shelf. Browse the library, the standout reads, or the connection map instead.', h1Plain: 'Not found' };
  page.breadcrumbJson = breadcrumb([{ name: 'Bookshelf', path: '/' }]);
  // 404 writes its file directly instead of going through emit(), so it has to pick up
  // its og entry by hand. It borrows the home card rather than earning one of its own.
  page.og = OG.get('/404');
  // Eighteen random read books with covers; the page shows six of them at random per visit.
  const nfCovers = readBooks.filter((b) => b.hasCover).map((b) => [Math.random(), b]).sort((x, y) => x[0] - y[0]).slice(0, 18).map((x) => x[1]);
  fs.writeFileSync(path.join(DIST, '404.html'), GENERATED('404.njk') + env.render('404.njk', { site, nav: NAV, page, nfCovers, personJson: J(identityGraph(PERSON)) }));
}

// ---------------------------------------------------------------- assets
function copyDir(from, to) {
  if (!exists(from)) return 0;
  fs.mkdirSync(to, { recursive: true });
  let n = 0;
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    const s = path.join(from, e.name), d = path.join(to, e.name);
    if (e.isDirectory()) n += copyDir(s, d); else { fs.copyFileSync(s, d); n++; }
  }
  return n;
}
copyDir(path.join(SRC, 'styles'), path.join(DIST, 'styles'));
copyDir(path.join(SRC, 'assets'), path.join(DIST, 'assets'));
// Favicons in the logo's accent colours (src/data/accent.json): SVG for modern browsers,
// PNGs for /favicon.ico requests, search results and iOS home screens.
{
  const svg = logoSvg(LOGO.light);
  fs.writeFileSync(path.join(DIST, 'favicon.svg'), svg);
  const padded = (size, bg) => sharp(Buffer.from(svg.replace('<svg ', `<svg width="${size}" height="${size}" `))).flatten(bg ? { background: bg } : false).png().toBuffer();
  fs.writeFileSync(path.join(DIST, 'favicon.ico'), await sharp(Buffer.from(svg.replace('<svg ', '<svg width="48" height="48" '))).png().toBuffer());
  fs.writeFileSync(path.join(DIST, 'apple-touch-icon.png'), await padded(180, '#ffffff'));
}
// Author headshots: cropped and re-encoded from whatever was dropped into src/assets/authors/.
// The dropped-in originals are not served: only the cropped, hashed copies ship.
for (const f of fs.readdirSync(path.join(DIST, 'assets/authors'), { withFileTypes: true })) {
  if (f.isFile()) fs.unlinkSync(path.join(DIST, 'assets/authors', f.name));
}
for (const job of authorPhotoJobs) {
  const position = job.crop === 'attention' ? sharp.strategy.attention : job.crop === 'entropy' ? sharp.strategy.entropy : job.crop;
  await sharp(job.abs).rotate().resize(400, 400, { fit: 'cover', position })
    .jpeg({ quality: 82, mozjpeg: true }).toFile(path.join(DIST, job.out));
}
const coverCount = copyDir(path.join(SRC, 'covers'), path.join(DIST, 'covers'));
// Covers render at 170px wide at most (340px on a 2x screen), but a few arrive from the
// Worker as multi-megabyte print scans (up to 3.8 MB). Downscale anything wider than
// COVER_MAX_W in dist/ only — src/covers stays exactly what the Worker wrote, and the OG
// layer keeps reading the originals from src/.
const COVER_MAX_W = 600;
let coversResized = 0;
{
  const { default: sharp } = await import('sharp');
  const dir = path.join(DIST, 'covers');
  for (const f of exists(dir) ? fs.readdirSync(dir).filter((x) => x.endsWith('.jpg')) : []) {
    const file = path.join(dir, f);
    const { width } = await sharp(file).metadata();
    if (!width || width <= COVER_MAX_W) continue;
    const buf = await sharp(file).resize({ width: COVER_MAX_W }).jpeg({ quality: 82, mozjpeg: true }).toBuffer();
    fs.writeFileSync(file, buf);
    coversResized++;
  }
}
// The published books.json is a FILTERED copy, not a straight passthrough. A book can be
// fully enriched in Notion — summary, core ideas, tags, connections — while still sitting on
// the reading or TBR shelf. None of that renders anywhere until it is `read`, and it should
// not be downloadable either: dist/books.json is a public URL. Unread books keep only what
// /up-next actually shows.
{
  const published = {
    ...data,
    books: data.books.map((b) => {
      if (b.shelf === 'read') return b;
      const { summary, core, conn, tags, ...rest } = b;
      return { ...rest, summary: '', core: [], conn: [], tags: '' };
    }),
  };
  fs.writeFileSync(path.join(DIST, 'books.json'), JSON.stringify(published, null, 1) + '\n');
}
fs.mkdirSync(path.join(DIST, 'data'), { recursive: true });
// id -> slug, so client-side modules can link to book pages without duplicating books.json
fs.writeFileSync(path.join(DIST, 'data/slugs.json'), JSON.stringify(Object.fromEntries(readBooks.map((b) => [b.id, b.slug]))));
// /paths, /shelf, /topics (tools/explore-pages.mjs). The parked /pick-draft builds only with DRAFTS=1.
await emitExplorePages({ emit, orderedRead, themeIndex, THEME_COLORS, THEME_DISPLAY, tagList, readDate, coversDir });

// _headers is read by Cloudflare Pages from the deploy root — caching and security headers.
// share.png is NOT copied any more: the OG layer renders it from live data, to the same
// path and the same PNG format, so links shared before this change keep resolving.
for (const extra of ['_headers', '_redirects']) { const p = path.join(SRC, extra); if (exists(p)) fs.copyFileSync(p, path.join(DIST, extra)); }

// ---------------------------------------------------------------- robots + sitemap
fs.writeFileSync(path.join(DIST, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${ORIGIN}/sitemap.xml\n`);
const sitemapRoutes = writtenRoutes.filter((r) => r.indexable);
fs.writeFileSync(path.join(DIST, 'sitemap.xml'), [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...sitemapRoutes.map((r) => `  <url><loc>${ORIGIN}${r.path}</loc><priority>${r.priority.toFixed(1)}</priority></url>`),
  '</urlset>', '',
].join('\n'));
const sitemapMismatch = sitemapRoutes.filter((r) => !exists(path.join(DIST, r.file))).map((r) => `sitemap lists ${r.path} but ${r.file} was not written`);

// ---------------------------------------------------------------- slug ledger
fs.writeFileSync(path.join(SRC, 'data/slugs.json'),
  JSON.stringify({ _comment: slugFile._comment, slugs: Object.fromEntries(Object.entries(ledger).sort((a, b) => a[1].localeCompare(b[1]))) }, null, 2) + '\n');

// ---------------------------------------------------------------- OG images
// Last, because it is the slowest step and everything it needs is already on disk. A
// single bad cover warns and the build continues; a missing font throws, because that
// would silently ruin every card.
const ogResult = await renderOgImages(OG, DIST);

// ---------------------------------------------------------------- report
const B = (s) => `\x1b[1m${s}\x1b[0m`;
const line = (s = '') => console.log(s);
line();
line(B('BUILD REPORT — bookshelf.drost.us, SESSIONS 1–3'));
line('='.repeat(74));
line(`books ............... ${books.length} total · ${readBooks.length} read · ${currentlyReading.length} reading · ${tbr.length} to-be-read`);
line(`connections ......... ${pairs.size} unique undirected pairs (public + read)`);
line(`routes .............. ${writtenRoutes.length}  (${libraryPages} library · ${themeIndex.length} theme · ${yearIndex.length} year · ${orderedRead.length} book) + /404`);
line(`indexable in sitemap  ${sitemapRoutes.length}   (${gated.length} book pages gated to noindex,follow)`);
line();
if (v.failures.length) {
  line(B(`FAILURES (${v.failures.length}) — build aborted`));
  for (const f of v.failures.slice(0, 40)) line(`  ✗ ${f}`);
  line();
}
if (sitemapMismatch.length) { line(B('SITEMAP MISMATCH')); for (const m of sitemapMismatch) line(`  ✗ ${m}`); line(); }
line(B(`WARNINGS (${v.warnings.length})`));
for (const w of v.warnings) line(`  ! ${w}`);
line();
line(B('SLUG SOURCE'));
line(`  from Notion ......... ${notionSlugs.size}${notionSlugs.size ? '' : '   (add Slug to the Worker allowlist so it reaches books.json)'}`);
line(`  from local ledger ... ${Object.keys(ledger).length - notionSlugs.size - slugsWritten.length}`);
line(`  generated this run .. ${slugsWritten.length}`);
if (slugDrift.length) {
  line();
  line(B(`  !! ${slugDrift.length} SLUG(S) CHANGED IN NOTION — these are live URLs that just moved`));
  for (const d of slugDrift) line(`     ${d.id}  ${d.was}  ->  ${d.now}   (needs a 301 from the old path)`);
}
line();
line(B(`SLUGS WRITTEN THIS RUN (${slugsWritten.length})`));
line(slugsWritten.length ? '' : '  (none — every book already had a frozen slug)');
for (const s of slugsWritten.slice(0, 400)) line(`  ${s.slug.padEnd(60)} ${s.strategy === 'base' ? '' : '[' + s.strategy + '] '}${s.title.slice(0, 50)}`);
line();
line(B('ENRICHMENT WORKLIST — pages below the 100-word launch threshold (noindex,follow)'));
for (const b of gated.slice().sort((a, b) => a.prose - b.prose)) line(`  ${String(b.prose).padStart(3)}w  ${b.shortTitle.slice(0, 58).padEnd(60)} ${b.href}`);
line(`  ${gated.length} gated · ${v.belowTarget.length} more below the ${TARGET_THRESHOLD}-word target · ~${[...v.belowLaunch, ...v.belowTarget].reduce((n, b) => n + (TARGET_THRESHOLD - b.words), 0).toLocaleString('en-US')} words to close the gap`);
line();
line(B('CONNECTIONS'));
line(`  theme matrix top: ${crossPairs.slice(0, 3).map((p) => `${p.a.split(' ')[0]}↔${p.b.split(' ')[0]} ${p.n}`).join(' · ')}`);
line(`  bridge books: ${bridges.slice(0, 5).map((r) => `${r.book.author.split(' ').slice(-1)[0]} (${r.themeCount})`).join(', ')}`);
line(`  books with fewer than 3 connections: ${thinlyConnected.length}${thinlyConnected.length ? '  [' + thinlyConnected.map((b) => b.shortTitle.slice(0, 24)).join(' | ') + ']' : ''}`);
line();
line(B('ASSETS'));
if (!coversStaged) line('  ! src/covers/ is empty in this workspace — covers live in the GitHub repo.');
line(`  covers copied ....... ${coverCount}`);
line(`  covers downscaled ... ${coversResized}   (wider than ${COVER_MAX_W}px, dist/ only)`);
line(`  missing covers ...... ${books.filter((b) => !b.hasCover).length}${coversStaged ? '' : ' (expected: not staged here)'}`);
line(`  missing ISBN ........ ${v.missingIsbn.length}`);
line(`  pages "0" ........... ${v.zeroPages.length}`);
line();

// ---------------------------------------------------------------- store links
// Coverage, not just a count: an Audible link that silently never appears because the
// ASIN was never filled in should be visible here, otherwise "it's working" and
// "nobody has filled it in" look identical from the outside.
{
  const rb = orderedRead;
  const n = (k) => rb.filter((b) => b.links && b.links[k]).length;
  line(B('STORE LINKS'));
  line(`  Goodreads ........... ${n('goodreads')} of ${rb.length}`);
  line(`  Amazon .............. ${n('amazon')} of ${rb.length}`);
  line(`  Audible ............. ${n('audible')} of ${rb.length}`);
  const flagged = rb.filter((b) => (b.storeNotes || []).some((t) => t.includes('malformed') || t.includes('looks like')));
  if (flagged.length) {
    line(B(`  !! ${flagged.length} ASIN(S) LOOK WRONG — a bad id links to someone else's book`));
    for (const b of flagged.slice(0, 10)) line(`     ${b.title.slice(0, 54).padEnd(54)} ${b.storeNotes.join(' · ')}`);
  }
  const noAmazon = rb.filter((b) => !b.links.amazon);
  if (noAmazon.length) {
    line(`  no Amazon link: ${noAmazon.length} — fill Amazon ASIN on these`);
    for (const b of noAmazon.slice(0, 8)) line(`     ${b.title.slice(0, 54).padEnd(54)} ${(b.storeNotes[0] || '').replace('no amazon link: ', '')}`);
    if (noAmazon.length > 8) line(`     … and ${noAmazon.length - 8} more`);
  }
  line();
}
line(B('SHELF MAP'));
line(`  data + atlas ........ ${(mapBytes / 1024).toFixed(0)} kB`);
line();
line(B('OG IMAGES'));
line(`  cards rendered ...... ${ogResult.count}   (${OG.jobs.length - 1} jpeg + share.png)`);
line(`  render time ......... ${ogResult.seconds.toFixed(1)}s`);
line(`  total size .......... ${(ogResult.bytes / 1e6).toFixed(1)} MB   (largest ${(ogResult.largest.size / 1024).toFixed(0)} kB: /${ogResult.largest.file})`);
line(`  image origin ........ ${OG.origin}${OG.origin === ORIGIN ? '' : '  (Pages preview build)'}`);
line(`  warnings ............ ${ogResult.warnings.length}`);
for (const w of ogResult.warnings) line(`    ! ${w}`);
line();
line(B(`[CONFIRM] MARKERS (${confirmMarkers.length})`));
for (const c of confirmMarkers) line(`  ${c.where}  ${c.marker}`);
if (!confirmMarkers.length) line('  (none)');
line();
if (v.failures.length || sitemapMismatch.length) { line(B('BUILD FAILED')); process.exit(1); }
line(B('BUILD OK') + `  ->  dist/  (${writtenRoutes.length} routes + 404)`);
