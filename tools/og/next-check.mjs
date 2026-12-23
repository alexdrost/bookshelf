// Layout checks for the prototype cards (CHECK=1 with next-build.mjs). Lays every card out
// and reports: text or art outside the card, text boxes that collide, words wider than their
// column, titles cut short, characters the card fonts don't have, and covers not shown whole.
import { createRequire } from 'node:module';
import satori from 'satori';
import sharp from 'sharp';
import { fonts, W, H } from './lib.mjs';
const opentype = createRequire(createRequire(import.meta.url).resolve('satori'))('@shuding/opentype.js');

const F = fonts().map((f) => ({ ...f, ot: opentype.parse(f.data.buffer.slice(f.data.byteOffset, f.data.byteOffset + f.data.byteLength)) }));
const pick = (s) => F.filter((f) => f.name === (s.fontFamily || 'Inter') && f.style === (s.fontStyle || 'normal')).sort((a, b) => Math.abs(a.weight - (s.fontWeight || 400)) - Math.abs(b.weight - (s.fontWeight || 400)))[0];
const INHERIT = ['fontFamily', 'fontWeight', 'fontSize', 'fontStyle', 'letterSpacing', 'lineHeight'];
const ratio = new Map();

export async function checkCard(tree) {
  const out = [], texts = [];
  let id = 0;
  // tag every node, remember inherited type styles, and lift line clamps so cut text shows up
  const walk = async (n, st) => {
    if (!n || typeof n !== 'object') return n;
    const s = { ...st }; for (const k of INHERIT) if (n.props.style?.[k] !== undefined) s[k] = n.props.style[k];
    const kids = [n.props.children].flat(9).filter((c) => c !== null && c !== undefined && c !== false && c !== '');
    const key = String(id++), style = { ...n.props.style };
    const clamp = style.lineClamp; delete style.lineClamp;
    if (n.type === 'svg') return n;
    const str = kids.filter((c) => typeof c !== 'object').join('');
    if (str) texts.push({ key, str, s, clamp, wrap: style.whiteSpace !== 'pre' });
    if (n.type === 'img') {
      const src = n.props.src;
      if (!ratio.has(src)) { const m = await sharp(Buffer.from(src.split(',')[1], 'base64')).metadata(); ratio.set(src, m.width / m.height); }
      const r = n.props.width / n.props.height;
      if (Math.abs(r / ratio.get(src) - 1) > 0.06) out.push(`image stretched ${r.toFixed(2)} vs ${ratio.get(src).toFixed(2)}`);
    }
    const kidsOut = await Promise.all(kids.map((c) => walk(c, s)));
    return { ...n, key, props: { ...n.props, style, children: kidsOut.length === 1 ? kidsOut[0] : kidsOut } };
  };
  const t2 = await walk(tree, { fontFamily: 'Inter' });
  const box = new Map();
  await satori(t2, { width: W, height: H, fonts: fonts(), onNodeDetected: (n) => { if (n.key !== null && n.key !== undefined) box.set(String(n.key), n); } });
  const boxes = [];
  for (const t of texts) {
    const b = box.get(t.key), f = pick(t.s), size = t.s.fontSize || 16;
    if (!b) { out.push(`no box: ${t.str}`); continue; }
    for (const c of new Set(t.str)) if (!F.some((x) => (x === f || x.name === `${f.name} Ext`) && x.ot.charToGlyphIndex(c))) out.push(`NO GLYPH "${c}" U+${c.codePointAt(0).toString(16)} in "${t.str}"`);
    const ls = parseFloat(t.s.letterSpacing || 0) * size;
    const wide = Math.max(...(t.wrap ? t.str.split(/\s+/) : [t.str]).map((w) => f.ot.getAdvanceWidth(w, size) + ls * w.length));
    if (wide > b.width + 2) out.push(`word too wide (${Math.round(wide)} in ${Math.round(b.width)}): ${t.str}`);
    const lh = typeof t.s.lineHeight === 'number' ? t.s.lineHeight : 1.2;
    if (t.clamp && Math.round(b.height / (size * lh)) > t.clamp) out.push(`cut after ${t.clamp} lines: ${t.str}`);
    boxes.push({ n: t.str, l: b.left, t: b.top, r: b.left + b.width, b: b.top + b.height });
  }
  for (const [, n] of box) if (n.type === 'img') boxes.push({ n: 'image', l: n.left, t: n.top, r: n.left + n.width, b: n.top + n.height });
  for (const x of boxes) if (x.l < 8 || x.t < 8 || x.r > W - 8 || x.b > H - 8) out.push(`outside or at the edge: ${x.n} [${[x.l, x.t, x.r, x.b].map(Math.round)}]`);
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const a = boxes[i], b = boxes[j];
    if (Math.min(a.r, b.r) - Math.max(a.l, b.l) > 1.5 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 1.5) out.push(`overlap: ${a.n} / ${b.n}`);
  }
  // breathing room: words must stay clear of the lockup and the domain line
  const lock = boxes.find((x) => x.n === 'Alex’s Bookshelf'), dom = boxes.find((x) => x.n === 'bookshelf.drost.us');
  for (const x of boxes) if (x !== lock && x !== dom && x.n !== 'image') for (const [o, w] of [[lock, 'logo'], [dom, 'address']]) if (o && x.l < o.r && x.r > o.l && Math.max(x.t - o.b, o.t - x.b) < 14) out.push(`tight against the ${w} (${Math.round(Math.max(x.t - o.b, o.t - x.b))}px): ${x.n}`);
  return [...new Set(out)];
}
