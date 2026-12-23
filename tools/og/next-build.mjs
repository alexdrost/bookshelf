// Review renderer for the prototype cards in next.mjs. Not part of the production build.
//   OG_NEXT=/abs/out BOOKS=chip-war,dark-money node tools/og/next-build.mjs
// TODAY=<regex> also writes the CURRENT cards whose file matches, for comparison.
// CHECK=1 lays every card out and writes the problems it finds to check.json instead.
// BOOKS=all renders every book card; ONLY=<regex> filters the other cards.
// It runs a throwaway copy of build.mjs (output in /tmp/dist-next) so the prototypes get
// exactly the data the real cards get. Afterwards: git checkout src/data/slugs.json
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const TOOLS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tmp = path.join(TOOLS, 'build-next.tmp.mjs');
let s = fs.readFileSync(path.join(TOOLS, 'build.mjs'), 'utf8');
const swap = (a, b) => { if (!s.includes(a)) throw new Error(`build.mjs changed, update next-build.mjs: ${a}`); s = s.replace(a, () => b); };
swap("const DIST = path.join(ROOT, 'dist')", "const DIST = '/tmp/dist-next'");
swap('  writtenRoutes.push({ path: routePath,', '  (globalThis.__cap ||= {})[routePath] = ctx;\n  writtenRoutes.push({ path: routePath,');
swap('const ogResult = await renderOgImages(OG, DIST);', `await (await import('./og/next-run.mjs')).default({ orderedRead, themeIndex, yearIndex, authorIndex, currentlyReading, tbr, site, picks, jobs: OG.jobs, drafts: globalThis.__cap }, process.env.OG_NEXT);
await (await import('node:fs')).promises.unlink(new URL(import.meta.url));
process.exit(0);
const ogResult = await renderOgImages(OG, DIST);`);
fs.writeFileSync(tmp, s);
await import(tmp);
