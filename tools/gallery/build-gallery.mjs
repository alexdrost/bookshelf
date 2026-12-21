// tools/gallery/build-gallery.mjs — builds the "every page type" review gallery.
//
// Takes a built dist/ and writes a self-contained folder (default /tmp/gallery) that can be
// published as a claude.ai artifact: one copy of each page TYPE (not every book), with every
// root-absolute URL made relative so the pages work from a subfolder, every cover downscaled,
// and a small script injected into each page so the gallery can restyle it live (accent
// colour, light/dark) and size its frame. Internal links are disabled inside the frames.
//
//   npm run build && node tools/gallery/build-gallery.mjs [outDir]
//
// The viewer page itself is tools/gallery/index.html (copied in as-is).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const DIST = path.join(ROOT, 'dist');
const OUT = path.resolve(process.argv[2] || '/tmp/gallery');
const read = (f) => fs.readFileSync(path.join(DIST, f), 'utf8');
const exists = (f) => fs.existsSync(path.join(DIST, f));

// Pick example books: the richest (most connections), and a sparse one (fewest connections,
// still with a cover) so both ends of the book template are on the wall.
const bookFiles = fs.readdirSync(path.join(DIST, 'book')).filter((f) => f.endsWith('.html'));
const connCount = (f) => (read(`book/${f}`).match(/class="bk-conn"/g) || []).length;
const scored = bookFiles.map((f) => ({ f, n: connCount(f) }));
const rich = exists('book/stolen-focus.html') ? 'stolen-focus.html' : scored.sort((a, b) => b.n - a.n)[0].f;
const sparse = scored.filter((x) => x.n === 1 && /bk-cov"><img/.test(read(`book/${x.f}`))).map((x) => x.f)[0]
  || scored.sort((a, b) => a.n - b.n)[0].f;
const authorFiles = fs.readdirSync(path.join(DIST, 'authors')).filter((f) => f.endsWith('.html'));
const withPhoto = authorFiles.find((f) => /assets\/authors\/[^"]+\.jpg/.test(read(`authors/${f}`))) || authorFiles[0];
const noPhoto = authorFiles.find((f) => f !== withPhoto && !/assets\/authors\/[^"]+\.jpg/.test(read(`authors/${f}`))) || authorFiles[1];
const themeFile = exists('themes/politics-and-power.html') ? 'themes/politics-and-power.html' : `themes/${fs.readdirSync(path.join(DIST, 'themes'))[0]}`;
const years = fs.readdirSync(DIST).filter((f) => /^\d{4}\.html$/.test(f)).sort();
const yearFile = years[years.length - 2] || years[0];

const PAGES = [
  { id: 'home', label: 'Home', src: 'index.html', group: 'Core' },
  { id: 'library', label: 'Library', src: 'library.html', group: 'Core' },
  { id: 'book', label: 'Book page · many connections', src: `book/${rich}`, group: 'Core' },
  { id: 'book-sparse', label: 'Book page · one connection', src: `book/${sparse}`, group: 'Core' },
  { id: 'up-next', label: 'Up Next', src: 'up-next.html', group: 'Core' },
  ...(exists('up-next-draft.html') ? [{ id: 'up-next-draft', label: 'Up Next · OVERHAUL draft', src: 'up-next-draft.html', group: 'Core' }] : []),
  { id: 'about', label: 'About', src: 'about.html', group: 'Core' },
  ...(exists('about-draft.html') ? [{ id: 'about-draft', label: 'About · NEW draft', src: 'about-draft.html', group: 'Core' }] : []),
  { id: 'themes', label: 'Themes hub', src: 'themes.html', group: 'Explore' },
  ...(exists('themes-draft.html') ? [{ id: 'themes-draft', label: 'Themes hub · OVERHAUL draft', src: 'themes-draft.html', group: 'Explore' }] : []),
  { id: 'theme', label: 'Theme page', src: themeFile, group: 'Explore' },
  { id: 'timeline', label: 'Timeline', src: 'timeline.html', group: 'Explore' },
  ...(exists('timeline-draft.html') ? [{ id: 'timeline-draft', label: 'Timeline · NEW draft', src: 'timeline-draft.html', group: 'Explore' }] : []),
  { id: 'year', label: `Year page · ${yearFile.slice(0, 4)}`, src: yearFile, group: 'Explore' },
  { id: 'authors', label: 'Authors hub', src: 'authors.html', group: 'Explore' },
  { id: 'author', label: 'Author · with photo', src: `authors/${withPhoto}`, group: 'Explore' },
  { id: 'author-nophoto', label: 'Author · no photo', src: `authors/${noPhoto}`, group: 'Explore' },
  { id: 'connections', label: 'Connections', src: 'connections.html', group: 'Explore' },
  { id: 'map', label: 'Shelf map', src: 'map.html', group: 'Explore' },
  { id: 'analytics', label: 'Analytics', src: 'analytics.html', group: 'Explore' },
  ...(exists('analytics-draft.html') ? [{ id: 'analytics-draft', label: 'Analytics · NEW draft', src: 'analytics-draft.html', group: 'Explore' }] : []),
  { id: 'recommendations', label: 'Recommendations', src: 'recommendations.html', group: 'More' },
  ...(exists('recommendations-draft.html') ? [{ id: 'recommendations-draft', label: 'Recommendations · OVERHAUL draft', src: 'recommendations-draft.html', group: 'More' }] : []),
  { id: 'notfound', label: '404', src: '404.html', group: 'More' },
  // Brand-new page ideas (Dec 21), far right of the wall
  ...[['paths-draft', 'Reading paths · NEW page'], ['shelf-draft', 'The shelf · NEW page'], ['pick-draft', 'Pick my next read · NEW page'], ['topics-draft', 'Topics · NEW page']]
    .filter(([f]) => exists(`${f}.html`)).map(([f, label]) => ({ id: f, label, src: `${f}.html`, group: 'New' })),
];

// Root-absolute URLs -> relative to a file one folder deep (pages/, styles/, assets/js/ all
// resolve the same way for the folders we ship, because CSS/JS URLs resolve against the
// document for fetch() and against the stylesheet for url()).
const ROOTS = 'covers|assets|styles|data|map|books\\.json|favicon\\.svg|favicon\\.ico|apple-touch-icon\\.png';
const relink = (s, prefix) => s.replace(new RegExp(`(["'\`(=]\\s*)/(${ROOTS})`, 'g'), `$1${prefix}$2`);

const INJECT = `<script>(function(){
/* gallery bridge: restyle on request, report height, keep clicks inside the frame */
var R=document.documentElement;
addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a[href]');if(!a)return;var h=a.getAttribute('href')||'';if(h.charAt(0)==='#')return;e.preventDefault();},true);
addEventListener('message',function(e){var d=e.data||{};if(d.type!=='bs-style')return;var v=d.vars||{};for(var k in v)R.style.setProperty(k,v[k]);var A=d.attrs||{};for(var a in A){if(A[a])R.setAttribute(a,A[a]);else R.removeAttribute(a)}if(d.theme)R.setAttribute('data-theme',d.theme);else R.removeAttribute('data-theme');try{localStorage.setItem('theme',d.theme||'')}catch(x){}if(window.__bsRedraw)window.__bsRedraw();});
function h(){try{parent.postMessage({type:'bs-h',key:location.search.slice(1),h:Math.max(R.scrollHeight,document.body?document.body.scrollHeight:0)},'*')}catch(x){}}
addEventListener('load',function(){h();setTimeout(h,700);setTimeout(h,2000);setTimeout(h,5000)});
if(window.ResizeObserver)new ResizeObserver(h).observe(R);
parent.postMessage({type:'bs-ready',key:location.search.slice(1)},'*');
})();</script>`;

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, 'pages'), { recursive: true });

// pages
for (const p of PAGES) {
  let html = read(p.src);
  html = relink(html, '../');
  // the site's no-JS-flash theme script reads localStorage; the gallery drives theme itself
  html = html.replace('</body>', `${INJECT}\n</body>`);
  fs.writeFileSync(path.join(OUT, 'pages', `${p.id}.html`), html);
}

// text assets: CSS and JS with URLs relinked
for (const dir of ['styles', 'assets/js']) {
  fs.mkdirSync(path.join(OUT, dir), { recursive: true });
  for (const f of fs.readdirSync(path.join(DIST, dir))) {
    fs.writeFileSync(path.join(OUT, dir, f), relink(read(`${dir}/${f}`), '../'));
  }
}
// binary assets copied as-is
const copy = (rel) => { fs.mkdirSync(path.dirname(path.join(OUT, rel)), { recursive: true }); fs.copyFileSync(path.join(DIST, rel), path.join(OUT, rel)); };
for (const f of fs.readdirSync(path.join(DIST, 'assets/fonts'))) if (f.endsWith('.woff2')) copy(`assets/fonts/${f}`);
if (exists('assets/authors')) for (const f of fs.readdirSync(path.join(DIST, 'assets/authors'))) copy(`assets/authors/${f}`);
if (exists('assets/img')) for (const f of fs.readdirSync(path.join(DIST, 'assets/img'))) copy(`assets/img/${f}`);
for (const f of fs.readdirSync(path.join(DIST, 'map'))) copy(`map/${f}`);
for (const f of fs.readdirSync(path.join(DIST, 'data'))) fs.mkdirSync(path.join(OUT, 'data'), { recursive: true }), fs.writeFileSync(path.join(OUT, 'data', f), read(`data/${f}`));
fs.writeFileSync(path.join(OUT, 'books.json'), read('books.json'));
for (const f of ['favicon.svg']) copy(f);

// covers, downscaled: the frames are shown shrunk, so 260px wide is plenty
fs.mkdirSync(path.join(OUT, 'covers'), { recursive: true });
const covers = fs.readdirSync(path.join(DIST, 'covers')).filter((f) => f.endsWith('.jpg'));
await Promise.all(covers.map((f) => sharp(path.join(DIST, 'covers', f)).resize({ width: 260, withoutEnlargement: true })
  .jpeg({ quality: 70, mozjpeg: true }).toFile(path.join(OUT, 'covers', f))));

// accent presets for the viewer, straight from the site's own setting
const accent = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/accent.json'), 'utf8'));
fs.writeFileSync(path.join(OUT, 'pages.json'), JSON.stringify({ pages: PAGES.map(({ id, label, group }) => ({ id, label, group })), pick: accent.pick, hues: accent.hues }));
fs.copyFileSync(path.join(ROOT, 'tools/gallery/index.html'), path.join(OUT, 'index.html'));

const all = [];
const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else all.push(p); } };
walk(OUT);
const bytes = all.reduce((n, f) => n + fs.statSync(f).size, 0);
console.log(`gallery: ${PAGES.length} pages, ${all.length} files, ${(bytes / 1048576).toFixed(1)} MB -> ${OUT}`);
console.log(`  book examples: ${rich} (rich), ${sparse} (sparse); authors: ${withPhoto}, ${noPhoto}`);
