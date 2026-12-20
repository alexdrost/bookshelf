// tools/audit-entries.mjs — check every published read book against the entry standard.
//
//   node tools/audit-entries.mjs              # summary by rule, then every flagged book
//   node tools/audit-entries.mjs --summary    # counts only
//   node tools/audit-entries.mjs --book slug  # one book, every check
//   node tools/audit-entries.mjs --json       # machine-readable
//
// The rules are the ones written in docs/project/ENTRY-STANDARD.md. This is advisory: it never
// fails the build and is not part of `npm run qa`, because QA guards the site and this guards
// the writing. It reads src/data/books.json, so it only sees PUBLIC READ books — TBR and
// unpublished rows are stripped from that file. Audit those in Notion with the SQL in
// ENTRY-STANDARD.md §7.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/books.json'), 'utf8'));
const books = data.books.filter((b) => b.shelf === 'read');
const ids = new Set(books.map((b) => b.id));
const byId = new Map(books.map((b) => [b.id, b]));

const args = process.argv.slice(2);
const asJson = args.includes('--json');
const summaryOnly = args.includes('--summary');
const one = args.includes('--book') ? args[args.indexOf('--book') + 1] : null;

const words = (s) => (s.match(/\S+/g) || []).length;
const sentences = (s) => (s.match(/[.!?](?=\s|$)/g) || []).length;
const unquote = (s) => s.replace(/"[^"]*"|“[^”]*”/g, '');
const tagList = (t) => (Array.isArray(t) ? t : String(t || '').split(',')).map((x) => x.trim()).filter(Boolean);

// A critic may appear as a stance ("critics say the evidence is thin"), but a trade review is
// never the source of a fact about the book. Flags trade-review names and "reviewer"; a human
// decides whether it's a legitimate concession or a sourcing leak.
const REVIEWER = /\b(Kirkus|Publishers Weekly|Booklist|Library Journal)\b|\breviewers?\b|\breview's\b|\breview singled\b/i;
const HYPE = /\b(must-read|masterful|masterpiece|brilliant|gripping|compelling|fascinating|riveting|page-turner|tour de force|delves?|explores)\b/i;
const LABEL = /^([^:]{2,48}):\s+(.+)$/;
const UK_ISBN = /^978(0241|0751|0007|0008|1784|1785|1786|1787|1788|1408|1471)/;

// [id, severity, test(book) -> message | null]. "fix" = breaks the standard; "look" = worth a human glance.
const RULES = [
  ['summary-length', 'fix', (b) => { const n = words(b.summary); return n < 38 || n > 62 ? `summary is ${n} words (target 40–60)` : null; }],
  ['summary-sentences', 'look', (b) => { const n = sentences(b.summary); return n < 2 || n > 3 ? `summary has ${n} sentences (target 2–3)` : null; }],
  ['summary-author', 'look', (b) => { const sur = b.author.split(/[ ,&]+/).filter(Boolean).pop(); return sur && !b.summary.includes(sur) ? `summary never names the author (${sur})` : null; }],
  ['em-dash', 'fix', (b) => (/—/.test(b.summary + b.core.join(' ')) ? 'em dash in summary or core ideas (en dash in a range is fine)' : null)],
  ['reviewer-cite', 'look', (b) => { const m = (b.summary + ' ' + b.core.join(' ')).match(REVIEWER); return m ? `leans on a review ("${m[0]}"): concession or sourcing leak?` : null; }],
  ['hype', 'fix', (b) => { const m = (b.summary + ' ' + b.core.join(' ')).match(HYPE); return m ? `blurb word "${m[0]}"` : null; }],
  ['first-person', 'fix', (b) => (/\b(I|my|me)\b/.test(unquote(b.summary + ' ' + b.core.join(' '))) ? 'first person (I/my/me) outside a quotation' : null)],
  ['core-count', 'fix', (b) => (b.core.length !== 3 ? `${b.core.length} core ideas (must be 3)` : null)],
  ['core-label', 'fix', (b) => { const bad = b.core.filter((c) => !LABEL.test(c)).length; return bad ? `${bad} core idea(s) without a "Label: claim" lead` : null; }],
  ['core-label-length', 'look', (b) => { const long = b.core.map((c) => LABEL.exec(c)).filter((m) => m && words(m[1]) > 5).length; return long ? `${long} label(s) over 5 words` : null; }],
  ['core-punctuation', 'fix', (b) => { const bad = b.core.filter((c) => !/[.?!]$/.test(c.trim())).length; return bad ? `${bad} core idea(s) not ending in a full stop` : null; }],
  ['core-length', 'look', (b) => { const bad = b.core.filter((c) => { const n = words(c); return n < 12 || n > 36; }).length; return bad ? `${bad} core idea(s) outside 12–36 words` : null; }],
  ['themes', 'look', (b) => (b.themes.length > 2 ? `${b.themes.length} themes (standard is 1–2)` : null)],
  ['tags-thin', 'look', (b) => (tagList(b.tags).length < 2 ? `${tagList(b.tags).length} tag (target 2–4)` : null)],
  ['tags-many', 'look', (b) => (tagList(b.tags).length > 5 ? `${tagList(b.tags).length} tags (target 2–4)` : null)],
  ['connections-few', 'look', (b) => (b.conn.length < 3 ? `${b.conn.length} connections (floor 3)` : null)],
  ['connections-many', 'look', (b) => (b.conn.length > 12 ? `${b.conn.length} connections (justify past 10; cap 20)` : null)],
  ['connections-oneway', 'look', (b) => { const n = b.conn.filter((c) => ids.has(c) && !byId.get(c).conn.includes(b.id)).length; return n ? `${n} one-way connection(s)` : null; }],
  ['date-read', 'fix', (b) => (!b.dateRead ? 'read book with no Date Read' : null)],
  ['isbn-missing', 'look', (b) => (!b.isbn && b.pages ? 'no ISBN but has pages (only Audible Originals should be blank)' : null)],
  ['isbn-uk', 'look', (b) => (UK_ISBN.test(b.isbn || '') ? `ISBN ${b.isbn} looks like a UK edition` : null)],
  ['audible-missing', 'look', (b) => (!b.audibleAsin ? 'no Audible ASIN (fine only if there is no US audiobook)' : null)],
];

const results = books.map((b) => ({
  title: b.title, slug: b.slug, dateRead: b.dateRead,
  issues: RULES.map(([id, sev, t]) => { const msg = t(b); return msg ? { id, sev, msg } : null; }).filter(Boolean),
}));

// Catalog-level tics: fine once, a tell when they are everywhere.
const TICS = [
  ['"That said"', /\bThat said\b/],
  ['"In X\'s telling/account/view"', /\bin (his|her|their|[A-Z][\w-]+'s) (telling|account|view|framing)\b/i],
  ['"X\'s argument is that"', /argument is that/],
  ['"the book" as subject', /\b[Tt]he book\b/],
];
const tics = TICS.map(([name, re]) => [name, books.filter((b) => re.test(b.summary + ' ' + b.core.join(' '))).length]);

// Write through stdout and let Node exit on its own: process.exit() truncates piped output.
function report() {
if (asJson) { console.log(JSON.stringify({ books: books.length, results: results.filter((r) => r.issues.length), tics }, null, 2)); return; }

if (one) {
  const r = results.find((x) => x.slug === one);
  if (!r) { console.error(`no published read book with slug "${one}"`); process.exitCode = 1; return; }
  console.log(`${r.title}\n`);
  console.log(r.issues.length ? r.issues.map((i) => `  [${i.sev}] ${i.id}: ${i.msg}`).join('\n') : '  passes every check');
  return;
}

const count = (id) => results.filter((r) => r.issues.some((i) => i.id === id)).length;
const clean = results.filter((r) => !r.issues.some((i) => i.sev === 'fix')).length;
console.log(`ENTRY AUDIT — ${books.length} published read books\n`);
console.log(`  Meet the writing standard (no "fix" issues): ${clean} of ${books.length}\n`);
for (const [id, sev] of RULES) { const n = count(id); if (n) console.log(`  ${String(n).padStart(4)}  [${sev}] ${id}`); }
console.log('\n  Catalog tics (books using each — fine sparingly, a tell when common):');
for (const [name, n] of tics) console.log(`  ${String(n).padStart(4)}  ${name}`);
if (summaryOnly) return;

console.log('\nBOOKS WITH "fix" ISSUES (newest read first)\n');
results.filter((r) => r.issues.some((i) => i.sev === 'fix'))
  .sort((a, b) => (b.dateRead || '').localeCompare(a.dateRead || ''))
  .forEach((r) => {
    console.log(`${r.dateRead || 'no date'}  ${r.title}  (/book/${r.slug})`);
    r.issues.forEach((i) => console.log(`    [${i.sev}] ${i.msg}`));
  });
}

report();
