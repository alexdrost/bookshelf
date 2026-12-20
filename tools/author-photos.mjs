// tools/author-photos.mjs — dev-only. Finds openly licensed headshots for the author pages.
//
//   node tools/author-photos.mjs            # every author with a page and no entry yet
//   node tools/author-photos.mjs --redo     # re-check everyone (keeps entries marked "approved")
//
// For each author: Wikidata search -> a human (P31=Q5) whose description reads like a writer
// and who has an image (P18) -> Commons licence check -> 400x400 crop into
// src/assets/authors/{slug}.jpg, credit and licence into src/data/authors.json.
// Only public domain, CC0, CC BY and CC BY-SA images are taken. Anything else, or no match,
// is left to the silhouette. Every entry it writes is `"review": "pending"`: a person looks
// at the result before it goes live and flips it to "approved" (or deletes the entry).
// Not run by the build; needs network access to www.wikidata.org, commons.wikimedia.org
// and upload.wikimedia.org. Node's fetch ignores HTTPS_PROXY: behind a proxy run it with
// NODE_USE_ENV_PROXY=1 (Node >= 22.21).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'src');
const CFG = path.join(SRC, 'data/authors.json');
const OUT = path.join(SRC, 'assets/authors');
const UA = 'bookshelf-static-site/1.0 (author headshot lookup; build tool)';
const AUTHOR_MIN = 2; // keep in step with tools/build.mjs
const REDO = process.argv.includes('--redo');

const norm = (s) => String(s || '').replace(/\s+/g, ' ').trim();
const slugOf = (n) => n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function getJson(url) {
  // Wikimedia rate-limits anonymous API use hard; back off on 429 and honour Retry-After.
  for (let i = 0; i < 5; i++) {
    const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' } });
    if (r.ok) return r.json();
    const wait = (+r.headers.get('retry-after') || 0) * 1000 || 4000 * 2 ** i;
    await sleep(Math.min(wait, 60000));
  }
  throw new Error(`GET failed: ${url}`);
}

const WRITERLY = /writer|author|journalist|historian|novelist|reporter|columnist|commentator|essayist|professor|academic|scholar|researcher|psychologist|economist|politician|political|lawyer|editor|podcaster|broadcaster|television|biographer|scientist|activist|entrepreneur|businessman|businesswoman|investor|speaker|executive|official|diplomat|strategist|analyst|physician|pastor|theologian/i;
const STRONG = /writer|author|journalist|historian|reporter|columnist|commentator|essayist|biographer|novelist/i;
const LICENCE_OK = /^(public domain|pd|cc0|cc[ -]by(-sa)?([ -][0-9.]+)?)/i;

async function findPerson(name) {
  const s = await getJson(`https://www.wikidata.org/w/api.php?action=wbsearchentities&format=json&language=en&type=item&limit=7&search=${encodeURIComponent(name)}`);
  const ids = (s.search || []).map((x) => x.id);
  if (!ids.length) return null;
  const e = await getJson(`https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=claims|descriptions|labels&languages=en&ids=${ids.join('|')}`);
  // Two passes: someone described as a writer/journalist/historian first, then anyone
  // with a plausibly bookish description. Matches are still reviewed by a person.
  const cands = ids.map((id) => e.entities[id]).filter(Boolean).map((ent) => ({
    id: ent.id,
    human: (ent.claims.P31 || []).some((c) => c.mainsnak.datavalue?.value?.id === 'Q5'),
    desc: ent.descriptions?.en?.value || '',
    img: ent.claims.P18?.[0]?.mainsnak?.datavalue?.value || null,
  })).filter((c) => c.human && !/actor|actress|film director|footballer|basketball|baseball|singer|musician|rapper/i.test(c.desc));
  const hit = cands.find((c) => STRONG.test(c.desc)) || cands.find((c) => WRITERLY.test(c.desc));
  return hit || null;
}

async function commonsInfo(file) {
  const q = await getJson(`https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo&iiprop=url|extmetadata&titles=${encodeURIComponent('File:' + file)}`);
  const page = Object.values(q.query.pages)[0];
  const ii = page?.imageinfo?.[0];
  if (!ii) return null;
  const m = ii.extmetadata || {};
  const strip = (h) => String(h || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
  return {
    // The original, not the thumbnail: thumbs can redirect to thumb.wikimedia.org.
    thumb: ii.url,
    page: ii.descriptionurl,
    license: strip(m.LicenseShortName?.value),
    artist: strip(m.Artist?.value) || strip(m.Credit?.value) || 'Unknown',
  };
}

// ---- authors with a page: same rule as build.mjs
const { books } = JSON.parse(fs.readFileSync(path.join(SRC, 'data/books.json'), 'utf8'));
const counts = new Map();
for (const b of books.filter((x) => x.shelf === 'read')) {
  for (const n of String(b.author || '').split(',').map(norm).filter(Boolean)) counts.set(n, (counts.get(n) || 0) + 1);
}
const authors = [...counts].filter(([, n]) => n >= AUTHOR_MIN).map(([name]) => name).sort();

const cfg = JSON.parse(fs.readFileSync(CFG, 'utf8'));
cfg.authors ||= {};
fs.mkdirSync(OUT, { recursive: true });
const report = { added: [], noMatch: [], noImage: [], badLicence: [], skipped: [] };

for (const name of authors) {
  const slug = slugOf(name);
  const have = cfg.authors[slug];
  if (have && (!REDO || have.review === 'approved')) { report.skipped.push(name); continue; }
  try {
    const p = await findPerson(name);
    if (!p) { report.noMatch.push(name); continue; }
    if (!p.img) { report.noImage.push(`${name} (${p.id}: ${p.desc})`); continue; }
    const info = await commonsInfo(p.img);
    if (!info || !LICENCE_OK.test(info.license)) { report.badLicence.push(`${name}: ${info ? info.license : 'no info'}`); continue; }
    const r = await fetch(info.thumb, { headers: { 'User-Agent': UA } });
    if (!r.ok) throw new Error(`image ${r.status}`);
    const buf = Buffer.from(await r.arrayBuffer());
    // Square crop biased to the top of the frame, where the face usually is.
    await sharp(buf).resize(400, 400, { fit: 'cover', position: 'north' }).jpeg({ quality: 82, mozjpeg: true })
      .toFile(path.join(OUT, `${slug}.jpg`));
    cfg.authors[slug] = {
      name, photo: `${slug}.jpg`, credit: info.artist.slice(0, 80), license: info.license,
      source: info.page, wikidata: `https://www.wikidata.org/wiki/${p.id}`, matched: p.desc, review: 'pending',
    };
    report.added.push(`${name} — ${info.license} — ${p.desc}`);
  } catch (err) {
    report.noMatch.push(`${name} (error: ${err.message})`);
  }
  await sleep(6000);
}

fs.writeFileSync(CFG, JSON.stringify(cfg, null, 2) + '\n');
for (const [k, v] of Object.entries(report)) {
  console.log(`\n${k} (${v.length})`);
  for (const line of v) console.log(`  ${line}`);
}
