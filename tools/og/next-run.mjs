// Renders the prototype cards for review: OG_NEXT=/abs/out node tools/og/next-build.mjs (see that file)
import fs from 'node:fs';
import path from 'node:path';
import { renderCard } from './lib.mjs';
import { checkCard } from './next-check.mjs';
import { bookNext, sectionsNext } from './next.mjs';
export default async function run(d, out) {
  const only = process.env.ONLY ? new RegExp(process.env.ONLY) : null;
  const slugs = (process.env.BOOKS || '').split(',').filter(Boolean);
  const books = process.env.BOOKS === 'all' ? d.orderedRead : slugs.map((s) => d.orderedRead.find((b) => b.slug === s) || console.log('no', s)).filter(Boolean);
  const labels = {};
  for (const j of process.env.TODAY ? d.jobs.filter((x) => new RegExp(process.env.TODAY).test(x.file)) : []) {
    fs.mkdirSync(path.join(out, 'today'), { recursive: true });
    fs.writeFileSync(path.join(out, 'today', j.file.replace(/\//g, '_')), await j.render());
  }
  {
    const dir = path.join(out, 'next'); fs.mkdirSync(dir, { recursive: true });
    const jobs = [...sectionsNext(d).filter(([n]) => !only || only.test(n)), ...books.flatMap((b) => ['a', 'b', 'c'].map((v) => [`book-${b.slug}${v === 'a' ? '' : `~${v}`}`, b.shortTitle, () => bookNext(b, v)]))];
    let i = 0;
    if (process.env.CHECK) {
      const found = {};
      await Promise.all(Array.from({ length: 4 }, async () => { while (i < jobs.length) { const [n, , f] = jobs[i++]; const r = await checkCard(await f()); if (r.length) found[n] = r; } }));
      fs.writeFileSync(path.join(out, 'check.json'), JSON.stringify(found, null, 1));
      console.log('checked', jobs.length, 'cards;', Object.keys(found).length, 'with findings');
      return;
    }
    await Promise.all(Array.from({ length: 4 }, async () => { while (i < jobs.length) { const [n, l, f] = jobs[i++]; labels[n] = l; fs.writeFileSync(path.join(dir, `${n}.jpg`), await renderCard(await f(), { quality: 86 })); } }));
    console.log('cards', jobs.length);
  }
  fs.writeFileSync(path.join(out, 'labels.json'), JSON.stringify(labels));
}
