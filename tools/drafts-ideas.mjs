// Draft pages for review on the page wall (Dec 2026). Built only when DRAFTS=1, never in
// the production build, all noindex and out of the sitemap. Four new pages and two
// overhauls of existing ones:
//   /paths-draft       Reading paths: trails of 4–7 books, each linked to the next
//   /shelf-draft       The Shelf: every read book as a spine, coloured from its own cover
//   /pick-draft        Pick my next read: three taps, then the shelf spins
//   /topics-draft      Topics: every tag as a bubble, sized by books
//   /themes-draft      Themes hub overhaul
//   /up-next-draft     Up Next overhaul
//   /recommendations-draft  Recommendations overhaul
// Nothing here writes to src/; it only reads the data build.mjs has already prepared.
import path from 'node:path';
import fs from 'node:fs';
import sharp from 'sharp';

export default async function emitIdeaDrafts(ctx) {
  const { emit, orderedRead, themeIndex, tbr, currentlyReading, THEME_COLORS, THEME_DISPLAY, tagList, readDate, coversDir, yearsPresent, standoutYears, site } = ctx;
  const J = (v) => JSON.stringify(v).replace(/</g, '\\u003c');
  const themeName = (t) => THEME_DISPLAY.get(t) || t;
  const themeColor = (t) => THEME_COLORS[t] || THEME_COLORS.Other;
  const draftPage = (p, crumb, h1) => ({ path: p, noindex: true, crumb, title: `${h1} (draft)`, description: 'Draft', h1Plain: h1 });
  const fmt = (n) => n.toLocaleString('en-US');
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
      const f = pool.map((b) => Array(MAXLEN + 1).fill(null));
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
      if (chain.length < 4) continue;
      trails.push({ tag, books: chain });
    }
    // keep the strongest, least-overlapping trails
    trails.sort((a, b) => b.books.length - a.books.length || b.books.filter((x) => x.standout).length - a.books.filter((x) => x.standout).length);
    const chosen = [];
    for (const t of trails) {
      const overlap = Math.max(0, ...chosen.map((c) => t.books.filter((b) => c.books.includes(b)).length));
      if (overlap <= 1) chosen.push(t);
      if (chosen.length >= 6) break;
    }
    const pathsOut = chosen.map((t) => {
      const pages = t.books.reduce((n, b) => n + (b.pagesNum || 0), 0);
      const yrs = t.books.map((b) => +b.yearPub).filter(Boolean);
      return {
        name: t.tag.charAt(0).toUpperCase() + t.tag.slice(1), tag: t.tag, n: t.books.length, pages: fmt(pages),
        span: yrs.length ? `${Math.min(...yrs)}–${Math.max(...yrs)}` : '',
        color: themeColor((t.books[0].themes || [])[0]),
        steps: t.books.map((b, i) => ({ book: b, why: i < t.books.length - 1 ? (reasons(b, t.books[i + 1], t.tag)[0] || `Both tagged ${t.tag}`) : null })),
      };
    });
    emit('/paths-draft', 'ideas/paths.njk', { page: draftPage('/paths-draft', 'Reading paths', 'Reading paths'), trails: pathsOut }, { indexable: false, priority: 0 });
  }

  // ------------------------------------------------------------------ The Shelf (spines)
  {
    const hex = (r, g, b) => '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
    const rows = [];
    for (const b of orderedRead) {
      let col = themeColor((b.themes || [])[0]);
      if (b.hasCover) {
        try {
          const s = await sharp(path.join(coversDir, `${b.id}.jpg`)).resize(40, 60, { fit: 'fill' }).stats();
          // the cover's dominant colour, unless it is near-white/near-black paper, then the mean
          const d = s.dominant, lum = 0.2126 * d.r + 0.7152 * d.g + 0.0722 * d.b;
          col = lum > 232 || lum < 18 ? hex(s.channels[0].mean, s.channels[1].mean, s.channels[2].mean) : hex(d.r, d.g, d.b);
        } catch (e) { /* keep the theme colour */ }
      }
      const d = readDate(b.dateRead);
      rows.push([b.shortTitle, b.author, b.href, b.id, b.hasCover ? 1 : 0, b.pagesNum || 0, col,
        themeName((b.themes || [])[0] || 'Other'), themeColor((b.themes || [])[0]), d ? d.getUTCFullYear() : 0, b.dateRead || '', b.standout ? 1 : 0]);
    }
    emit('/shelf-draft', 'ideas/shelf.njk', { page: draftPage('/shelf-draft', 'The shelf', 'The shelf'), spineRows: J(rows), spineCount: rows.length }, { indexable: false, priority: 0 });
  }

  // ------------------------------------------------------------------ Pick my next read
  {
    const rows = orderedRead.map((b) => [b.shortTitle, b.author, b.href, b.id, b.hasCover ? 1 : 0, b.pagesNum || 0, +b.yearPub || 0,
      (b.themes || []).map(themeName), b.standout ? 1 : 0, b.connections.length, b.teaser || '']);
    emit('/pick-draft', 'ideas/pick.njk', {
      page: draftPage('/pick-draft', 'Pick a book', 'Pick my next read'), pickRows: J(rows),
      pickThemes: themeIndex.map((t) => ({ name: t.name, color: t.color, n: t.books.length })),
    }, { indexable: false, priority: 0 });
  }

  // ------------------------------------------------------------------ Topics
  {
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
      return { t: e.tag, n: e.books.length, c: top ? themeColor(top[0]) : THEME_COLORS.Other, th: top ? themeName(top[0]) : '',
        b: e.books.map((x) => [x.shortTitle, x.author, x.href, x.id, x.hasCover ? 1 : 0]),
        rel: [...co].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([t]) => t) };
    }).sort((a, b) => b.n - a.n);
    emit('/topics-draft', 'ideas/topics.njk', { page: draftPage('/topics-draft', 'Topics', 'Topics'), topicRows: J(topics), topicCount: topics.length }, { indexable: false, priority: 0 });
  }

  // ------------------------------------------------------------------ Themes hub overhaul
  {
    const total = themeIndex.reduce((n, t) => n + t.books.length, 0);
    const cards = themeIndex.slice().sort((a, b) => b.books.length - a.books.length).map((t) => {
      const perYear = yearsPresent.map((y) => t.books.filter((b) => b.yearRead === y).length);
      const max = Math.max(...perYear, 1);
      const authors = new Map();
      t.books.forEach((b) => String(b.author).split(',').map((s) => s.trim()).forEach((a) => authors.set(a, (authors.get(a) || 0) + 1)));
      const topAuthors = [...authors].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([a, n]) => ({ a, n }));
      const hub = t.books.slice().sort((a, b) => b.connections.length - a.connections.length)[0];
      const covers = t.books.filter((b) => b.hasCover).slice(0, 7);
      return { ...t, n: t.books.length, pct: Math.round(100 * t.books.length / total), share: +(100 * t.books.length / total).toFixed(2),
        spark: perYear.map((v, i) => ({ y: yearsPresent[i], v, h: v ? Math.max(6, Math.round(100 * v / max)) : 2, lab: `'${String(yearsPresent[i]).slice(2)}` })), topAuthors, hub, covers,
        standouts: t.books.filter((b) => b.standout).length };
    });
    emit('/themes-draft', 'ideas/themes.njk', { page: draftPage('/themes-draft', 'Themes', 'What the library is about'), tcards: cards }, { indexable: false, priority: 0 });
  }

  // ------------------------------------------------------------------ Recommendations overhaul
  {
    // Same source as the live page: the Notion Standout checkbox, nothing algorithmic.
    // "Linked on the shelf" uses Alex's own connections, preferring other standouts.
    const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const years = standoutYears.filter((y) => y.year).map((y) => ({ year: y.year, books: y.books }));
    const all = years.flatMap((y) => y.books);
    const recs = all.map((b) => {
      const d = readDate(b.dateRead);
      const linked = b.connections.map((c) => c.book).filter((o) => o.href)
        .sort((x, y) => (y.standout - x.standout) || (y.connections.length - x.connections.length)).slice(0, 2);
      return { book: b, read: d ? `${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}` : '', year: b.yearRead, links: b.connections.length,
        themes: (b.themes || []).map((t) => ({ name: themeName(t), color: themeColor(t) })), linked };
    });
    const tCount = new Map();
    recs.forEach((r) => r.themes.forEach((t) => tCount.set(t.name, { ...t, n: ((tCount.get(t.name) || {}).n || 0) + 1 })));
    const recThemes = [...tCount.values()].sort((a, b) => b.n - a.n);
    const hubs = recs.slice().sort((a, b) => b.links - a.links).slice(0, 3);
    emit('/recommendations-draft', 'ideas/recommendations.njk', {
      page: draftPage('/recommendations-draft', 'Recommendations', 'Books I’d actually recommend'),
      recs, recYears: years.map((y) => ({ year: y.year, recs: recs.filter((r) => r.year === y.year) })), recThemes, hubs,
      oneIn: Math.round(site.readCount / Math.max(all.length, 1)),
    }, { indexable: false, priority: 0 });
  }

  // ------------------------------------------------------------------ Up Next overhaul
  {
    // "Pairs with": read books that share the most tags (then themes) with a queued book.
    // Derived, not hand-made links, and labelled that way on the page.
    const pairsFor = (q) => orderedRead.map((r) => {
      const tags = tagList(q).filter((t) => tagList(r).includes(t));
      const ths = (q.themes || []).filter((t) => (r.themes || []).includes(t));
      return { r, tags, s: tags.length * 3 + ths.length + (r.standout ? 0.5 : 0) };
    }).filter((x) => x.tags.length).sort((a, b) => b.s - a.s).slice(0, 3);
    const queue = tbr.map((q) => ({ book: q, pairs: pairsFor(q), themes: (q.themes || []).map((t) => ({ name: themeName(t), color: themeColor(t) })) }));
    const qThemes = [...new Set(tbr.flatMap((q) => (q.themes || []).map(themeName)))].sort();
    const pagesQueued = tbr.reduce((n, b) => n + (b.pagesNum || 0), 0);
    emit('/up-next-draft', 'ideas/up-next.njk', {
      page: draftPage('/up-next-draft', 'Up Next', 'Up next'), queue, qThemes, nowReading: currentlyReading.map((b) => ({ book: b, pairs: pairsFor(b) })),
      pagesQueued: fmt(pagesQueued),
    }, { indexable: false, priority: 0 });
  }
}
