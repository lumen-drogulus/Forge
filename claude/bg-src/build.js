// Draws the triangle background: img/facets-lit.png and img/facets-shade.png.
// Run: node claude/bg-src/build.js
//
// Cut metal: flat triangles, each turned a little toward or away from the
// light. The files hold no color, only how strong each triangle is, and
// css/styles.css (.app-bg) paints through them. That way the theme and the
// workout's color need no files of their own.
//   lit    triangles turned toward the light
//   shade  triangles turned away
// One tile is 336 CSS px and repeats without a seam; it is drawn at 3x.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const S = 336, SCALE = 3, W = S * SCALE, N = 6, CELL = S / N;
const rnd = seed => () => (seed = Math.imul(seed ^ seed >>> 15, seed | 1), seed ^= seed + Math.imul(seed ^ seed >>> 7, seed | 61), ((seed ^ seed >>> 14) >>> 0) / 4294967296);

// Corners: a 6 by 6 grid, each point pushed off its place. Tones: -1 to 1, one a triangle.
const r = rnd(31), P = [], tones = {};
for (let j = 0; j < N; j++) { P.push([]); for (let i = 0; i < N; i++) P[j].push([(i + .5 + (r() - .5) * .62) * CELL, (j + .5 + (r() - .5) * .62) * CELL]); }
const wrap = n => ((n % N) + N) % N;
const tone = (i, j, k) => tones[wrap(i) + ',' + wrap(j) + ',' + k] ??= r() * 2 - 1;
const at = (i, j) => { const p = P[wrap(j)][wrap(i)]; return [p[0] + Math.floor(i / N) * S, p[1] + Math.floor(j / N) * S]; };
const side = (p, a, b) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
const inside = (p, a, b, c) => { const u = side(p, a, b), v = side(p, b, c), w = side(p, c, a); return (u >= 0 && v >= 0 && w >= 0) || (u <= 0 && v <= 0 && w <= 0); };
function shadeAt(x, y) {
  const I = Math.floor(x / CELL), J = Math.floor(y / CELL), p = [x, y];
  for (let j = J - 2; j <= J + 1; j++) for (let i = I - 2; i <= I + 1; i++) {
    const a = at(i, j), b = at(i + 1, j), c = at(i, j + 1), d = at(i + 1, j + 1);
    if (inside(p, a, b, c)) return tone(i, j, 0);
    if (inside(p, b, d, c)) return tone(i, j, 1);
  }
  return 0;
}

// A small PNG: one byte a pixel, and a palette that is black with an alpha for each tone.
const CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = b => { let c = ~0; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data]), out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length); body.copy(out, 4); out.writeUInt32BE(crc(body), body.length + 4);
  return out;
}
function png(alpha) {
  const list = [...new Set(alpha)].sort((a, b) => a - b), spot = new Map(list.map((a, i) => [a, i]));
  const rows = Buffer.alloc((W + 1) * W);
  for (let y = 0; y < W; y++) {   // each row after the first as its difference from the one above: mostly zeros
    rows[y * (W + 1)] = y ? 2 : 0;
    for (let x = 0; x < W; x++) rows[y * (W + 1) + 1 + x] = spot.get(alpha[y * W + x]) - (y ? spot.get(alpha[(y - 1) * W + x]) : 0) & 255;
  }
  const head = Buffer.alloc(13);
  head.writeUInt32BE(W, 0); head.writeUInt32BE(W, 4); head[8] = 8; head[9] = 3;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('PLTE', Buffer.alloc(list.length * 3)),
    chunk('tRNS', Buffer.from(list)), chunk('IDAT', zlib.deflateSync(rows, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

const lit = new Uint8Array(W * W), shade = new Uint8Array(W * W);
for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
  const v = shadeAt(x / SCALE, y / SCALE);
  (v > 0 ? lit : shade)[y * W + x] = Math.round(Math.abs(v) * 255);
}
const out = path.join(__dirname, '..', '..', 'img');
fs.mkdirSync(out, { recursive: true });
for (const [name, a] of [['facets-lit', lit], ['facets-shade', shade]]) {
  const file = png(a);
  fs.writeFileSync(path.join(out, name + '.png'), file);
  console.log(name + '.png', file.length, 'bytes');
}
