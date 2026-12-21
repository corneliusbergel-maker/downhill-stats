// Builds site/assets/downhill.ttf: numerals and capitals drawn on the logo's geometry
// (straight lines only, chamfered corners, thick strokes, 8 degree slant).
import { writeFileSync } from 'node:fs';
const H = 720, SLANT = 23.8 / 170, SIDE = 26, UPM = 1000;
const R = (x0, y0, x1, y1) => [[x0, y0], [x0, y1], [x1, y1], [x1, y0]];
const P = (s) => s.trim().split(/\s+/).map((p) => p.split(',').map(Number));
// glyph: [outer contours, holes, width]
const ring = '110,720 370,720 480,610 480,110 370,0 110,0 0,110 0,610';
const G = {
  ' ': [[], [], 170],
  0: [[P(ring)], [R(150, 150, 330, 570)]],
  1: [[P('130,0 290,0 290,720 150,720 0,600 0,430 130,525')], []],
  2: [[P('0,720 370,720 480,610 480,395 205,150 480,150 480,0 0,0 0,165 330,455 330,570 0,570')], []],
  3: [[P('0,720 370,720 480,610 480,435 412,362 480,290 480,110 370,0 0,0 0,150 330,150 330,292 100,292 100,432 330,432 330,570 0,570')], []],
  4: [[P('0,720 150,720 150,300 310,300 310,720 460,720 460,0 310,0 310,150 0,150')], []],
  5: [[P('0,720 460,720 460,570 150,570 150,450 370,450 480,340 480,110 370,0 0,0 0,150 330,150 330,305 0,305')], []],
  6: [[P('110,720 440,720 440,570 150,570 150,445 370,445 480,335 480,110 370,0 110,0 0,110 0,610')], [R(150, 145, 330, 305)]],
  7: [[P('0,720 480,720 480,560 262,0 92,0 312,570 0,570')], []],
  8: [[P('110,720 370,720 480,610 480,435 412,362 480,290 480,110 370,0 110,0 0,110 0,290 68,362 0,435 0,610')], [R(150, 432, 330, 578), R(150, 142, 330, 292)]],
  9: [[P('370,0 40,0 40,150 330,150 330,275 110,275 0,385 0,610 110,720 370,720 480,610 480,110')], [R(150, 415, 330, 575)]],
  A: [[P('0,0 0,610 110,720 370,720 480,610 480,0 330,0 330,190 150,190 150,0')], [R(150, 335, 330, 570)]],
  B: [[P('0,0 0,720 370,720 480,610 480,435 412,362 480,290 480,110 370,0')], [R(150, 432, 330, 578), R(150, 142, 330, 292)]],
  C: [[P('110,720 460,720 460,570 150,570 150,150 460,150 460,0 110,0 0,110 0,610')], []],
  D: [[P('0,0 0,720 370,720 490,600 490,120 370,0')], [P('150,150 290,150 340,200 340,520 290,570 150,570')]],
  E: [[P('0,0 0,720 420,720 420,570 150,570 150,435 385,435 385,290 150,290 150,150 420,150 420,0')], []],
  F: [[P('0,0 0,720 420,720 420,570 150,570 150,420 385,420 385,270 150,270 150,0')], []],
  G: [[P('110,720 460,720 460,570 150,570 150,150 330,150 330,265 245,265 245,400 480,400 480,0 110,0 0,110 0,610')], []],
  H: [[P('0,0 0,720 150,720 150,435 330,435 330,720 480,720 480,0 330,0 330,285 150,285 150,0')], []],
  I: [[P('0,0 0,720 150,720 150,0')], []],
  J: [[P('260,720 410,720 410,110 300,0 0,0 0,150 260,150')], []],
  K: [[P('0,0 0,720 150,720 150,455 320,720 500,720 290,375 510,0 332,0 150,300 150,0')], []],
  L: [[P('0,0 0,720 150,720 150,150 410,150 410,0')], []],
  M: [[P('0,0 0,720 165,720 310,440 455,720 620,720 620,0 470,0 470,400 360,190 260,190 150,400 150,0')], []],
  N: [[P('0,0 0,720 160,720 340,300 340,720 490,720 490,0 330,0 150,420 150,0')], []],
  O: [[P(ring)], [R(150, 150, 330, 570)]],
  P: [[P('0,0 0,720 370,720 480,610 480,335 370,225 150,225 150,0')], [R(150, 365, 330, 570)]],
  Q: [[P(ring), P('250,210 390,210 520,-60 370,-60')], [R(150, 150, 330, 570)]],
  R: [[P('0,0 0,720 370,720 480,610 480,365 395,275 500,0 335,0 245,235 150,235 150,0')], [R(150, 375, 330, 570)]],
  S: [[P('110,720 460,720 460,570 150,570 150,445 370,445 480,335 480,110 370,0 0,0 0,150 330,150 330,295 110,295 0,405 0,610')], []],
  T: [[P('0,720 450,720 450,570 300,570 300,0 150,0 150,570 0,570')], []],
  U: [[P('0,720 150,720 150,150 330,150 330,720 480,720 480,110 370,0 110,0 0,110')], []],
  V: [[P('0,720 160,720 250,260 340,720 500,720 335,0 165,0')], []],
  W: [[P('0,720 150,720 150,320 260,530 360,530 470,320 470,720 620,720 620,0 455,0 310,280 165,0 0,0')], []],
  X: [[P('0,720 170,720 250,520 330,720 500,720 340,362 500,0 330,0 250,205 170,0 0,0 160,362')], []],
  Y: [[P('0,720 165,720 250,480 335,720 500,720 325,270 325,0 175,0 175,270')], []],
  Z: [[P('0,720 460,720 460,560 185,150 460,150 460,0 0,0 0,160 275,570 0,570')], []],
  '.': [[R(0, 0, 150, 150)], [], 150], ',': [[P('0,150 150,150 150,20 80,-110 -20,-110 30,0 0,0')], [], 150],
  ':': [[R(0, 60, 150, 210), R(0, 420, 150, 570)], [], 150],
  '+': [[P('145,570 285,570 285,430 430,430 430,290 285,290 285,150 145,150 145,290 0,290 0,430 145,430')], []],
  '\u2212': [[R(0, 290, 400, 430)], []], '-': [[R(0, 290, 260, 430)], []], '\u2013': [[R(0, 290, 400, 430)], []],
  '/': [[P('0,0 220,720 370,720 150,0')], []],
};
// gaps the slant opens up between these pairs, in font units
const KERN = [['.7', -110], ['7.', -130], ['.4', -40], ['4.', -10], ['.1', -40], ['0.', -20], ['.9', -30], ['.0', -30], ['.8', -30], ['.6', -30], ['.2', -20], ['74', -40], ['47', -40], ['+7', -60], ['LT', -90], ['AV', -40]];
const dots = (w) => [R(w / 2 - 170, 790, w / 2 - 40, 910), R(w / 2 + 40, 790, w / 2 + 170, 910)];
for (const [u, b] of [['Ä', 'A'], ['Ö', 'O'], ['Ü', 'U']]) G[u] = [[...G[b][0], ...dots(480)], G[b][1]];

const area = (c) => c.reduce((a, [x, y], i) => { const [q, r] = c[(i + 1) % c.length]; return a + x * r - q * y; }, 0);
const wind = (c, cw) => ((area(c) < 0) === cw ? c : [...c].reverse());
const glyphs = [{ code: 0, adv: 500, c: [R(0, 0, 400, H)] }];
for (const [ch, [outer, holes, width]] of Object.entries(G)) {
  const w = width ?? Math.max(...outer.flat().map((p) => p[0]));
  const c = [...outer.map((o) => wind(o, true)), ...holes.map((h) => wind(h, false))].map((k) => k.map(([x, y]) => [Math.round(x + SIDE + y * SLANT), y]));
  glyphs.push({ code: ch.codePointAt(0), adv: Math.round(w + 2 * SIDE), c });
}
glyphs.sort((a, b) => a.code - b.code);

const u16 = (...v) => { const b = Buffer.alloc(v.length * 2); v.forEach((x, i) => b.writeUInt16BE(x & 0xffff, i * 2)); return b; };
const u32 = (...v) => { const b = Buffer.alloc(v.length * 4); v.forEach((x, i) => b.writeUInt32BE(x >>> 0, i * 4)); return b; };
const pad = (b) => Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4)]);
const box = (g) => { const p = g.c.flat(); return p.length ? [Math.min(...p.map((q) => q[0])), Math.min(...p.map((q) => q[1])), Math.max(...p.map((q) => q[0])), Math.max(...p.map((q) => q[1]))] : [0, 0, 0, 0]; };
const glyf = glyphs.map((g) => {
  if (!g.c.length) return Buffer.alloc(0);
  const pts = g.c.flat(); let n = -1; const ends = g.c.map((c) => (n += c.length));
  const d = (i) => pts.map((p, k) => p[i] - (k ? pts[k - 1][i] : 0));
  return pad(Buffer.concat([u16(g.c.length, ...box(g)), u16(...ends), u16(0), Buffer.alloc(pts.length, 1), u16(...d(0)), u16(...d(1))]));
});
let off = 0; const loca = [0, ...glyf.map((b) => (off += b.length))];
const boxes = glyphs.filter((g) => g.c.length).map(box);
const bb = [0, 1].map((i) => Math.min(...boxes.map((b) => b[i]))).concat([2, 3].map((i) => Math.max(...boxes.map((b) => b[i]))));
const N = glyphs.length, maxAdv = Math.max(...glyphs.map((g) => g.adv));
// cmap: capitals also answer to small letters
const pairs = []; glyphs.forEach((g, i) => { if (!g.code) return; pairs.push([g.code, i]); const l = String.fromCodePoint(g.code).toLowerCase().codePointAt(0); if (l !== g.code) pairs.push([l, i]); });
pairs.sort((a, b) => a[0] - b[0]);
const seg = [...pairs.map(([c, i]) => [c, c, (i - c) & 0xffff]), [0xffff, 0xffff, 1]];
const sc = seg.length, sr = 2 * 2 ** Math.floor(Math.log2(sc));
const sub = Buffer.concat([u16(sc * 2, sr, Math.log2(sr / 2), sc * 2 - sr), u16(...seg.map((s) => s[1])), u16(0), u16(...seg.map((s) => s[0])), u16(...seg.map((s) => s[2])), u16(...seg.map(() => 0))]);
const cmap = Buffer.concat([u16(0, 1, 3, 1), u32(12), u16(4, sub.length + 6, 0), sub]);
const names = [[1, 'Downhill'], [2, 'Regular'], [3, 'Downhill 1'], [4, 'Downhill'], [6, 'Downhill']];
let no = 0; const strings = names.map(([, s]) => { const b = Buffer.from(s, 'utf16le').swap16(); return b; });
const name = Buffer.concat([u16(0, names.length, 6 + names.length * 12), ...names.map(([id], i) => { const b = u16(3, 1, 0x409, id, strings[i].length, no); no += strings[i].length; return b; }), ...strings]);
const ASC = 930, DESC = -130;
const idx = (ch) => glyphs.findIndex((g) => g.code === ch.codePointAt(0));
const kp = KERN.map(([p, v]) => [idx(p[0]), idx(p[1]), v]).sort((a, b) => a[0] - b[0] || a[1] - b[1]), ks = 6 * 2 ** Math.floor(Math.log2(kp.length));
const kern = Buffer.concat([u16(0, 1, 0, 14 + kp.length * 6, 1, kp.length, ks, Math.log2(ks / 6), kp.length * 6 - ks), ...kp.map((k) => u16(...k))]);
const tables = {
  kern,
  'OS/2': Buffer.concat([u16(4, Math.round(glyphs.reduce((a, g) => a + g.adv, 0) / N), 900, 5, 0, 650, 600, 0, 75, 650, 600, 0, 350, 50, 300, 0), Buffer.alloc(10), u32(3, 0, 0, 0), Buffer.from('DWNH'), u16(0x40, pairs[0][0], pairs.at(-1)[0], ASC, DESC, 0, ASC, -DESC), u32(1, 0), u16(H, H, 0, 32, 1)]),
  cmap, glyf: Buffer.concat(glyf),
  head: Buffer.concat([u32(0x10000, 0x10000, 0, 0x5f0f3cf5), u16(3, UPM), u32(0, 3e9, 0, 3e9), u16(...bb, 0, 8, 2, 1, 0)]),
  hhea: Buffer.concat([u32(0x10000), u16(ASC, DESC, 0, maxAdv, 0, 0, bb[2], 1, 0, 0, 0, 0, 0, 0, 0, N)]),
  hmtx: Buffer.concat(glyphs.map((g) => u16(g.adv, box(g)[0]))),
  loca: u32(...loca),
  maxp: Buffer.concat([u32(0x10000), u16(N, Math.max(...glyphs.map((g) => g.c.flat().length)), Math.max(...glyphs.map((g) => g.c.length)), 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0)]),
  name, post: Buffer.concat([u32(0x30000, 0), u16(-100, 50), u32(0, 0, 0, 0, 0)]),
};
const sum = (b) => { b = pad(b); let s = 0; for (let i = 0; i < b.length; i += 4) s = (s + b.readUInt32BE(i)) >>> 0; return s; };
const tags = Object.keys(tables).sort(), nt = tags.length, es = 2 ** Math.floor(Math.log2(nt));
let pos = 12 + nt * 16; const dir = [], body = []; let headAt = 0;
for (const t of tags) { const b = tables[t]; if (t === 'head') headAt = pos; dir.push(Buffer.from(t), u32(sum(b), pos, b.length)); body.push(pad(b)); pos += pad(b).length; }
const out = Buffer.concat([u32(0x10000), u16(nt, es * 16, Math.log2(es), nt * 16 - es * 16), ...dir, ...body]);
out.writeUInt32BE((0xb1b0afba - sum(out)) >>> 0, headAt + 8);
writeFileSync(new URL('../site/assets/downhill.ttf', import.meta.url), out);
console.log(N, 'glyphs', out.length, 'bytes');
