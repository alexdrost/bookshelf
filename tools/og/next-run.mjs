// Renders the prototype cards for review: OG_NEXT=/abs/out node tools/og/next-build.mjs (see that file)
import fs from 'node:fs';
import path from 'node:path';
import { renderCard } from './lib.mjs';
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
  for (const tone of (process.env.TONES || 'solid,soft').split(',')) {
    const dir = path.join(out, tone); fs.mkdirSync(dir, { recursive: true });
    const jobs = [...sectionsNext(d, tone).filter(([n]) => !only || only.test(n)), ...books.map((b) => [`book-${b.slug}`, b.shortTitle, () => bookNext(b, tone)])];
    let i = 0;
    await Promise.all(Array.from({ length: 4 }, async () => { while (i < jobs.length) { const [n, l, f] = jobs[i++]; labels[n] = l; fs.writeFileSync(path.join(dir, `${n}.jpg`), await renderCard(await f(), { quality: 86 })); } }));
    console.log(tone, jobs.length);
  }
  fs.writeFileSync(path.join(out, 'labels.json'), JSON.stringify(labels));
}
