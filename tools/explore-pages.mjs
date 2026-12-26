// Explore pages added Dec 2026 (picked by Alex from the page wall, 22 Dec):
//   /paths    Reading paths: chains of linked books, oldest published to newest
//   /shelf    The shelf: every read book as a spine, coloured from its own cover
//   /topics   Topics: every tag as a bubble, sized by books
// plus the data for the redesigned /themes hub and /recommendations, which build.mjs
// emits with its own page objects. "Pick my next read" (/pick-draft) is parked as a
// future idea: it is only built with DRAFTS=1.
// Nothing here writes to src/; it only reads the data build.mjs has already prepared.
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const fmt = (n) => n.toLocaleString('en-US');
const J = (v) => JSON.stringify(v).replace(/</g, '\\u003c');
const namer = (THEME_DISPLAY) => (t) => THEME_DISPLAY.get(t) || t;
const colorer = (THEME_COLORS) => (t) => THEME_COLORS[t] || THEME_COLORS.Other;

/** /themes: one card per theme, ordered by recent reading (26 Dec 2026, Alex): books
 *  finished in the latest two years first, then size, then the editorial order of
 *  themes.json. QA holds the hub to the same rule. The share bar is sorted by size. */
export function themeHubData({ themeIndex, yearsPresent }) {
  const total = themeIndex.reduce((n, t) => n + t.books.length, 0) || 1;
  const cards = themeIndex.map((t) => {
    const perYear = yearsPresent.map((y) => t.books.filter((b) => b.yearRead === y).length);
    const max = Math.max(...perYear, 1);
    const authors = new Map();
    t.books.forEach((b) => String(b.author).split(',').map((s) => s.trim()).forEach((a) => authors.set(a, (authors.get(a) || 0) + 1)));
    const topAuthors = [...authors].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([a, n]) => ({ a, n }));
    const hub = t.books.slice().sort((a, b) => b.connections.length - a.connections.length)[0];
    return {
      ...t, n: t.books.length, pct: Math.round(100 * t.books.length / total), share: +(100 * t.books.length / total).toFixed(2),
      // A year with no books is drawn as a hollow mark on the baseline, not a missing bar.
      spark: perYear.map((v, i) => ({ y: yearsPresent[i], v, h: v ? Math.max(8, Math.round(100 * v / max)) : 0, lab: `'${String(yearsPresent[i]).slice(2)}` })),
      topAuthors, hub, covers: t.books.filter((b) => b.hasCover).slice(0, 6), standouts: t.books.filter((b) => b.standout).length,
    };
  });
  const recentYears = yearsPresent.filter((y) => /^\d{4}$/.test(String(y))).map(Number).sort((a, b) => b - a).slice(0, 2);
  cards.forEach((c, i) => { c.recent = c.books.filter((b) => recentYears.includes(+b.yearRead)).length; c.editorial = i; });
  const byRecent = cards.slice().sort((a, b) => b.recent - a.recent || b.n - a.n || a.editorial - b.editorial);
  const recentFrom = recentYears[recentYears.length - 1] || '';
  const recentSpan = recentYears.length > 1 ? `${recentFrom}–${String(recentYears[0]).slice(2)}` : String(recentFrom);
  return { tcards: byRecent, tbar: cards.slice().sort((a, b) => b.n - a.n), recentFrom, recentSpan };
}

/** /recommendations: the Notion Standout picks, nothing algorithmic. "If it lands, try
 *  next" uses Alex's own connections, preferring other standouts. */
export function recommendationsData({ standoutYears, readDate, site, THEME_DISPLAY, THEME_COLORS }) {
  const themeName = namer(THEME_DISPLAY), themeColor = colorer(THEME_COLORS);
  const years = standoutYears.map((y) => ({ year: y.year, books: y.books }));
  const all = years.flatMap((y) => y.books);
  const recs = all.map((b) => {
    const d = readDate(b.dateRead);
    const linked = b.connections.map((c) => c.book).filter((o) => o.href)
      .sort((x, y) => (y.standout - x.standout) || (y.connections.length - x.connections.length)).slice(0, 2);
    return { book: b, read: d ? `${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}` : '', year: b.yearRead || '', links: b.connections.length,
      themes: (b.themes || []).map((t) => ({ name: themeName(t), color: themeColor(t) })), linked };
  });
  const tCount = new Map();
  recs.forEach((r) => r.themes.forEach((t) => tCount.set(t.name, { ...t, n: ((tCount.get(t.name) || {}).n || 0) + 1 })));
  return {
    recs, recYears: years.map((y) => ({ year: y.year, recs: recs.filter((r) => r.year === (y.year || '')) })),
    recThemes: [...tCount.values()].sort((a, b) => b.n - a.n), hubs: recs.slice().sort((a, b) => b.links - a.links).slice(0, 3),
    oneIn: Math.round(site.readCount / Math.max(all.length, 1)),
  };
}

export async function emitExplorePages(ctx) {
  const { emit, orderedRead, themeIndex, THEME_COLORS, THEME_DISPLAY, tagList, readDate, coversDir } = ctx;
  const themeName = namer(THEME_DISPLAY), themeColor = colorer(THEME_COLORS);
  // Not in the sitemap until Alex has polished them (22 Dec: "worth adding ... polish up a bit").
  const page = (p, crumb, title, description, h1) => ({
    path: p, crumb, noindex: true, title: `${title} — Alex Drost’s Bookshelf`, description, h1Plain: h1,
    trail: [{ name: 'Bookshelf', path: '/' }, { name: crumb, path: p }],
  });
  const opts = { indexable: false, priority: 0.5 };
  const reasons = (a, b, skipTag) => {
    const th = (a.themes || []).filter((t) => (b.themes || []).includes(t)).map((t) => `Both ${themeName(t)}`);
    const tg = tagList(a).filter((t) => t !== skipTag && tagList(b).includes(t)).map((t) => `Both tagged ${t}`);
    return [...tg, ...th];
  };

  // ------------------------------------------------------------------ Reading paths
  {
    const tagCount = new Map();
    orderedRead.forEach((b) => tagList(b).forEach((t) => tagCount.set(t, (tagCount.get(t) || 0) + 1)));
    // Format and stance tags say how a book is written, not what it is about; a trail
    // called "Memoir" would be a list, not a thread.
    const FORMAT = new Set(['investigative journalism', 'memoir', 'foundational', 'narrative nonfiction', 'biography', 'journalism',
      'structural critique', 'insider critique', 'applied research', 'polemic', 'political journalism', 'self-help']);
    const candidates = [...tagCount].filter(([t, n]) => n >= 6 && !FORMAT.has(t)).map(([t]) => t);
    const trails = [];
    const MAXLEN = 7;
    for (const tag of candidates) {
      // Longest chain that moves forward in publication date, where each book is linked to
      // the next. A DAG once ordered by year, so a small DP over (book, length) finds it.
      const pool = orderedRead.filter((b) => tagList(b).includes(tag) && +b.yearPub)
        .sort((a, b) => (+a.yearPub - +b.yearPub) || String(a.id).localeCompare(String(b.id)));
      const pos = new Map(pool.map((b, i) => [b, i]));
      const f = pool.map(() => Array(MAXLEN + 1).fill(null));
      pool.forEach((b, i) => {
        const w = b.standout ? 3 : 0;
        f[i][1] = { s: 10 + w, prev: null };
        for (const c of b.connections) {
          const j = pos.get(c.book);
          if (j === undefined || j >= i) continue;
          for (let k = 1; k < MAXLEN; k++) {
            const pf = f[j][k]; if (!pf) continue;
            const s2 = pf.s + 10 + w;
            if (!f[i][k + 1] || s2 > f[i][k + 1].s) f[i][k + 1] = { s: s2, prev: [j, k] };
          }
        }
      });
      let best = null;
      pool.forEach((b, i) => f[i].forEach((e, k) => { if (e && (!best || e.s > best.s)) best = { s: e.s, at: [i, k] }; }));
      if (!best) continue;
      const chain = [];
      for (let at = best.at; at; at = f[at[0]][at[1]].prev) chain.unshift(pool[at[0]]);
      if (chain.length >= 4) trails.push({ tag, books: chain });
    }
    // keep the strongest, least-overlapping trails
    trails.sort((a, b) => b.books.length - a.books.length || b.books.filter((x) => x.standout).length - a.books.filter((x) => x.standout).length);
    const chosen = [];
    for (const t of trails) {
      const overlap = Math.max(0, ...chosen.map((c) => t.books.filter((b) => c.books.includes(b)).length));
      if (overlap <= 1) chosen.push(t);
      if (chosen.length >= 6) break;
    }
    const trailsOut = chosen.map((t) => {
      const yrs = t.books.map((b) => +b.yearPub).filter(Boolean);
      return {
        name: t.tag.charAt(0).toUpperCase() + t.tag.slice(1), tag: t.tag, n: t.books.length, pages: fmt(t.books.reduce((n, b) => n + (b.pagesNum || 0), 0)),
        span: yrs.length ? `${Math.min(...yrs)}–${Math.max(...yrs)}` : '', color: themeColor((t.books[0].themes || [])[0]),
        steps: t.books.map((b, i) => ({ book: b, why: i < t.books.length - 1 ? (reasons(b, t.books[i + 1], t.tag)[0] || `Both tagged ${t.tag}`) : null })),
      };
    });
    emit('/paths', 'paths.njk', { page: page('/paths', 'Reading paths', 'Reading Paths', 'Runs of books where each one links to the next, oldest published to newest.', 'Reading paths'), trails: trailsOut }, opts);
  }

  // ------------------------------------------------------------------ The shelf (spines)
  {
    const dimsFile = path.join(path.dirname(coversDir), 'data/book-dimensions.json');
    const DIMS = fs.existsSync(dimsFile) ? (JSON.parse(fs.readFileSync(dimsFile, 'utf8')).books || {}) : {};
    const hex = (r, g, b) => '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
    const rows = [];
    for (const b of orderedRead) {
      let col = themeColor((b.themes || [])[0]);
      if (b.hasCover) {
        try {
          // 26 Dec 2026: the colour comes from the cover's LEFT EDGE (the strip that wraps
          // onto the spine on most jackets), not the whole front. Dominant colour of that
          // strip, unless it is near-white/near-black paper, then the strip's mean.
          const file = path.join(coversDir, `${b.id}.jpg`);
          const meta = await sharp(file).metadata();
          const sw = Math.max(2, Math.round((meta.width || 40) * 0.12));
          const s = await sharp(file).extract({ left: 0, top: 0, width: sw, height: meta.height }).resize(8, 48, { fit: 'fill' }).stats();
          const d = s.dominant, lum = 0.2126 * d.r + 0.7152 * d.g + 0.0722 * d.b;
          col = lum > 232 || lum < 18 ? hex(s.channels[0].mean, s.channels[1].mean, s.channels[2].mean) : hex(d.r, d.g, d.b);
        } catch (e) { /* keep the theme colour */ }
      }
      const d = readDate(b.dateRead);
      // Real printed size where tools/book-dimensions.mjs found one (cm), else 0: the page
      // then uses one standard height rather than inventing one.
      // Same sanity bounds as tools/book-dimensions.mjs, in case the file was edited by hand.
      const d0 = DIMS[b.id] || {};
      const dim = d0.h >= 10 && d0.h <= 35 ? { h: d0.h, t: d0.t >= 0.4 && d0.t <= 8 ? d0.t : 0 } : {};
      // Last name on the spine; an organisation gets its initials (Harvard Business Review -> HBR).
      const lead = String(b.author || '').split(',')[0].trim();
      const surname = /\b(Review|Press|Institute|Magazine|Times)\b/.test(lead) ? lead.split(/\s+/).map((w) => w[0]).join('') : (lead.split(/\s+/).pop() || '');
      rows.push([b.shortTitle, b.author, b.href, b.id, b.hasCover ? 1 : 0, b.pagesNum || 0, col,
        themeName((b.themes || [])[0] || 'Other'), themeColor((b.themes || [])[0]), d ? d.getUTCFullYear() : 0, b.dateRead || '', b.standout ? 1 : 0,
        +dim.h || 0, +dim.t || 0, surname]);
    }
    emit('/shelf', 'shelf.njk', { page: page('/shelf', 'The shelf', 'The Shelf', 'Every book read, spine out, coloured from its own cover.', 'The shelf'), spineRows: J(rows), spineCount: rows.length }, opts);
  }

  // ------------------------------------------------------------------ Topics
  {
    const KINDS = new Set(JSON.parse(fs.readFileSync(path.join(path.dirname(coversDir), 'data/topic-kinds.json'), 'utf8')).kinds.map((k) => k.toLowerCase()));
    const yrsAll = orderedRead.map((b) => +b.yearRead).filter(Boolean);
    const recentFrom = Math.max(...yrsAll) - 1;
    const map = new Map();
    for (const b of orderedRead) for (const t of tagList(b)) {
      if (!map.has(t)) map.set(t, { tag: t, books: [], themes: new Map() });
      const e = map.get(t); e.books.push(b);
      for (const th of b.themes || []) e.themes.set(th, (e.themes.get(th) || 0) + 1);
    }
    const topics = [...map.values()].map((e) => {
      const top = [...e.themes].sort((a, b) => b[1] - a[1])[0];
      const co = new Map();
      e.books.forEach((b) => tagList(b).forEach((t) => { if (t !== e.tag) co.set(t, (co.get(t) || 0) + 1); }));
      const yrs = e.books.map((x) => +x.yearRead || 0);
      return { t: e.tag, n: e.books.length, c: top ? themeColor(top[0]) : THEME_COLORS.Other, th: top ? themeName(top[0]) : '',
        k: KINDS.has(e.tag.toLowerCase()) ? 1 : 0, r: yrs.filter((y) => y >= recentFrom).length,
        first: Math.min(...yrs.filter(Boolean), 9999), last: Math.max(...yrs, 0),
        b: e.books.map((x) => [x.shortTitle, x.author, x.href, x.id, x.hasCover ? 1 : 0, +x.yearRead || 0]),
        rel: [...co].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([t]) => t) };
    }).sort((a, b) => b.n - a.n);
    // More on the page (26 Dec 2026, Alex): kinds of book apart from subjects, the subjects
    // each theme leans on, and what has been rising in the latest two years.
    const subjects = topics.filter((t) => !t.k), kinds = topics.filter((t) => t.k);
    const byTheme = themeIndex.map((th) => ({ name: th.name, color: th.color, slug: th.slug,
      tags: subjects.filter((t) => t.th === th.name).slice(0, 6) })).filter((g) => g.tags.length)
      .sort((a, b) => b.tags.reduce((n, t) => n + t.n, 0) - a.tags.reduce((n, t) => n + t.n, 0));
    const rising = subjects.filter((t) => t.r >= 3 && t.r / t.n >= 0.5).sort((a, b) => b.r - a.r || b.r / b.n - a.r / a.n).slice(0, 8);
    emit('/topics', 'topics.njk', { page: page('/topics', 'Topics', 'Topics', 'Every topic tag on the shelf, sized by how many books carry it.', 'Topics'),
      topicRows: J(topics), topicCount: topics.length, subjectCount: subjects.length, kinds, byTheme, rising, recentFrom }, opts);
  }

  // ------------------------------------------------------------------ Pick my next read (parked)
  if (process.env.DRAFTS === '1') {
    const rows = orderedRead.map((b) => [b.shortTitle, b.author, b.href, b.id, b.hasCover ? 1 : 0, b.pagesNum || 0, +b.yearPub || 0,
      (b.themes || []).map(themeName), b.standout ? 1 : 0, b.connections.length, b.teaser || '']);
    emit('/pick-draft', 'ideas/pick.njk', {
      page: { path: '/pick-draft', noindex: true, crumb: 'Pick a book', title: 'Pick my next read (parked idea)', description: 'Draft', h1Plain: 'Pick my next read' },
      pickRows: J(rows), pickThemes: themeIndex.map((t) => ({ name: t.name, color: t.color, n: t.books.length })),
    }, { indexable: false, priority: 0 });
  }
}
