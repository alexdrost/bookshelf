#!/usr/bin/env node
// Printed size of each read book, for the spines on /shelf (26 Dec 2026).
//
// Looks each book up by the ISBN already in Notion (books.json) and records the edition's
// height and thickness in centimetres. Nothing is guessed: a book with no ISBN, or whose
// ISBN has no size on record, is simply left out, and /shelf draws it at a standard height.
//
// Sources, in order:
//   1. Google Books  volumeInfo.dimensions  ("24.00 cm" height / "3.00 cm" thickness)
//      Set GOOGLE_BOOKS_KEY for a reliable quota; the anonymous quota is shared and often
//      exhausted from cloud machines.
//   2. Open Library  physical_dimensions    ("9.3 x 6.2 x 1.1 inches", height x width x depth)
//
// Usage:  node tools/book-dimensions.mjs            (only books not yet in the file)
//         node tools/book-dimensions.mjs --all      (look everything up again)
// Writes src/data/book-dimensions.json. Safe to re-run; it keeps what it already has.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'src/data/book-dimensions.json');
const books = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/books.json'), 'utf8')).books;
const prev = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : { books: {} };
const all = process.argv.includes('--all');
const KEY = process.env.GOOGLE_BOOKS_KEY || '';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const cm = (v) => { const m = /([\d.]+)\s*cm/i.exec(String(v || '')); return m ? +m[1] : 0; };
async function google(isbn) {
  // country=US: without it Google refuses cloud machines ("Cannot determine user location").
  const url = `https://www.googleapis.com/books/v1/volumes?q=isbn:${isbn}&country=US${KEY ? `&key=${KEY}` : ''}`;
  const r = await fetch(url);
  if (r.status === 429) throw new Error('google quota');
  if (!r.ok) return null;
  const j = await r.json();
  for (const it of j.items || []) {
    let d = it.volumeInfo && it.volumeInfo.dimensions;
    if (!d && it.selfLink) {   // the search result often omits dimensions; the volume record has them
      const v = await fetch(it.selfLink + '?country=US' + (KEY ? `&key=${KEY}` : '')).then((x) => (x.ok ? x.json() : null)).catch(() => null);
      d = v && v.volumeInfo && v.volumeInfo.dimensions;
    }
    if (d && cm(d.height)) return { h: cm(d.height), t: cm(d.thickness), src: 'google' };
  }
  return null;
}
async function openLibrary(isbn) {
  const r = await fetch(`https://openlibrary.org/isbn/${isbn}.json`);
  if (!r.ok) return null;
  const j = await r.json();
  const m = /([\d.]+)\s*x\s*([\d.]+)\s*x\s*([\d.]+)\s*(inches|in|centimeters|cm)/i.exec(j.physical_dimensions || '');
  if (!m) return null;
  const k = /^c/i.test(m[4]) ? 1 : 2.54;
  const [a, , c] = [+m[1], +m[2], +m[3]];
  return { h: +(a * k).toFixed(1), t: +(c * k).toFixed(1), src: 'openlibrary' };
}

const todo = books.filter((b) => b.dateRead && b.isbn && (all || !prev.books[b.id]));
console.log(`${todo.length} books to look up`);
let found = 0, googleOff = false;
for (const b of todo) {
  const isbn = String(b.isbn).replace(/[^0-9X]/gi, '');
  let d = null;
  if (!googleOff) {
    try { d = await google(isbn); } catch (e) { googleOff = true; console.warn('Google Books quota hit: using Open Library only from here.'); }
  }
  if (!d) d = await openLibrary(isbn).catch(() => null);
  // A height outside 10–35 cm or a thickness outside 0.4–8 cm is a data error on the
  // source's side, not a book (Open Library lists one at 301 cm thick).
  if (d && d.h >= 10 && d.h <= 35 && (!d.t || (d.t >= 0.4 && d.t <= 8))) { prev.books[b.id] = { ...d, isbn }; found++; }
  await sleep(350);
}
prev._note = 'Printed height (h) and thickness (t) in cm per book id, from the ISBN in Notion. Written by tools/book-dimensions.mjs; read by tools/explore-pages.mjs for /shelf.';
prev.updated = new Date().toISOString().slice(0, 10);
fs.writeFileSync(OUT, JSON.stringify(prev, null, 1) + '\n');
console.log(`found ${found} of ${todo.length}; ${Object.keys(prev.books).length} books on file`);
