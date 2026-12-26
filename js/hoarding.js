// 牆頂木棚、外挑木棚和石造外挑牆頂的模型。規則在 wall.js，位置讀 layout.js 的 bayList。
import * as T from '../lib/three.module.min.js';
import { LAY, wallTop, bayList, BAYW } from './layout.js';
const V = (x, y, z) => new T.Vector3(x, y, z), w = BAYW, { max } = Math;
const rock = (B, x, y, z, r, a) => B.geo('rubble', new T.DodecahedronGeometry(r, 0), new T.Matrix4().makeRotationY(a).setPosition(x, y + r * .8, z));

/** 走道上的屋頂。後排柱子撐著，前緣低、後緣高。 */
function roof(B, s, h, x1, k) {
  const z = LAY.wallZ, a = s * 11.4, b = s * x1, l = Math.abs(b - a), m = (a + b) / 2, y = h + 3.35;
  for (let i = 0; i <= 4; i++) { const x = a + (b - a) * i / 4; B.beam('log', V(x, h, z - 1.05), V(x, y, z - 1.05), .11); }
  if (k !== 'straw') { B.quad(k, V(m - l / 2 - .3, y - .45, z - .05), V(m + l / 2 + .3, y - .45, z - .05), V(m + l / 2 + .3, y + .45, z - 1.75), V(m - l / 2 - .3, y + .45, z - 1.75), V(0, 1, 1), [[0, 0], [l, 0], [l, 1.9], [0, 1.9]]); return; }
  const n = 26, step = (l + .6) / n, at = (i, t) => [m - l / 2 - .3 + (i + .5) * step, y - .45 + .9 * t, z - .05 - 1.7 * t]; // 茅草：三排疊著的草束，壓上木條
  for (let r = 0; r < 3; r++) for (let i = 0; i < n; i++) { const c = (i * 7 + r * 5) % 4 * .025, [x, y0, z0] = at(i, r / 3 - .05 - c), [, y1, z1] = at(i, r / 3 + .4); B.beam('straw', V(x, y0 - .02 + c, z0), V(x, y1 - .1, z1), step * .56, 5); }
  for (const t of [.2, .55, .88]) { const [p, py, pz] = at(-.6, t), [q] = at(n - .4, t); B.beam('log', V(p, py + .17, pz), V(q, py + .17, pz), .045, 5); }
}
/** 地板：中間走人，前緣留一條往下看得到地面的孔。 */
function floor(B, x, h, k, zi) {
  B.box(k, x, h - .16, (zi - 2.05) / 2, w * 2, .16, -2.05 - zi); B.box(k, x, h - .16, -1.42, w * 2, .16, .16);
  for (const q of [-1, 1]) B.box(k, x + q * (w - .1), h - .16, -1.77, .2, .16, .56); B.box('black', x, h - .3, -1.77, w * 2 - .4, .03, .54);
}
function stones(B, x, h, r, n) { for (let i = 0; i < n; i++) rock(B, x + .42 - i % 3 * .3 * (i < 3 ? 1 : .8), h + (i / 3 | 0) * r * 1.4, -4.98 + i % 2 * .1, r, i); }

/** 外挑木棚：斜撐架在牆面上，三面木板，前面開窗。 */
function timber(B, x, h, zi) {
  floor(B, x, h, 'wood', zi);
  for (const q of [-1, 1]) {
    const p = x + q * (w - .06); B.beam('log', V(p, h - .24, zi - .2), V(p, h - .24, -1.25), .11, 6); B.beam('log', V(p, h - 1.75, zi + .05), V(p, h - .3, -1.45), .1, 6);
    for (const [z, y] of [[-1.42, 2.35], [zi, 2.75]]) B.box('dark', p, h, z, .14, y, .14); B.box('wood', p, h, (zi - 1.42) / 2, .07, 1.05, -1.42 - zi); B.box('dark', p, h + 1.05, (zi - 1.42) / 2, .12, .1, -1.42 - zi);
  }
  for (let i = 0; i < 5; i++) B.box('wood', x + (i - 2) * w * .4, h - .05, -1.38, w * .4 - .03, .98 + i % 2 * .05, .08); B.box('dark', x, h + .98, -1.36, w * 2, .12, .16); B.box('dark', x, h + 2.25, -1.42, w * 2 + .1, .14, .14);
  B.quad('shingle', V(x - w - .2, h + 2.3, -1.12), V(x + w + .2, h + 2.3, -1.12), V(x + w + .2, h + 3, zi - .35), V(x - w - .2, h + 3, zi - .35), V(0, 1.6, 1), [[0, 0], [w * 2 + .4, 0], [w * 2 + .4, 1.8], [0, 1.8]]);
  stones(B, x, h, .19, 7);
}
/** 石造外挑：一層層往外疊的托石，中間就是丟石頭的孔。 */
function masonry(B, x, h, zi) {
  floor(B, x, h, 'flag', zi);
  for (const q of [-1, 0, 1]) for (let i = 0; i < 4; i++) B.box('flag', x + q * (w - .14), h - .5 - i * .36, (zi - 1.34 - i * .36) / 2, .3, .36, max(.2, -1.38 - i * .36 - zi));
  B.box('stone', x, h - .16, -1.36, w * 2 + .1, 1.2, .34); B.box('flag', x, h - .22, -1.3, w * 2 + .2, .14, .46);
  for (const q of [-1, 1]) { B.box('stone', x + q * (w - .1), h - .16, (zi - 1.4) / 2, .3, 1.85, -1.44 - zi); B.box('flag', x + q * (w - .1), h + 1.69, (zi - 1.4) / 2, .4, .12, -1.3 - zi); B.box('stone', x + q * (w - .22), h + 1.04, -1.36, .54, .95, .36); B.box('flag', x + q * (w - .22), h + 1.99, -1.36, .64, .13, .48); }
  B.box('flag', x, h + 1.04, -1.36, w * 2 - .9, .1, .42); B.box('cloth', x, h - .1, -1.16, .7, .95, .04); B.box('straw', x, h + .2, -1.13, .3, .3, .04); stones(B, x, h, .24, 9);
}
export function buildHoard(B, up, s) {
  if (!up.hoard) return; const h = wallTop(), lv = LAY.stage > 2, zi = lv ? -2.8 : -3.05;
  roof(B, s, h, lv ? 19.6 : 21.4, up.hoard > 2 ? 'shingle' : 'straw');
  for (const x of bayList(up.hoard, LAY.stage)) if (x * s > 0) (up.hoard > 2 ? masonry : timber)(B, x, h, zi);
}
