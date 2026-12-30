// 把城堡挖空：依 inside.js 的位置在牆上開門、開箭孔、挖出走廊和塔裡的房間，再放上門扇、樓梯、爬梯和地板。
// 門口都是真的洞，從外面就看得到裡面。
import * as T from '../lib/three.module.min.js';
import { LAY, CITY, BARB, TOWERH, CORNERH, floors } from './layout.js';
import { IN, BASE, CLOW, SHELL, ctowers } from './inside.js';
import { vol, round, line, carve } from './carve.js';
import { Batch, disc, ladder } from './castle.js';
import { GRAND } from './mode.js';
import { FRONT } from './mode.js';
const V = (x, y, z) => new T.Vector3(x, y, z), { sin, cos, abs, hypot, atan2, round: near, PI } = Math;

/** 圓塔房間的內壁和天花板。 */
function well(B, x, z, r, y0, y1, ceil) {
  const n = 20, P = (i, y) => V(x + sin(i * 2 * PI / n) * r, y, z + cos(i * 2 * PI / n) * r), c = V(x, y1, z);
  for (let i = 0; i < n; i++) { const a = r * i * 2 * PI / n, b = r * (i + 1) * 2 * PI / n, o = V(x, 0, z).sub(P(i + .5, 0)); B.quad('rstone', P(i, y0), P(i + 1, y0), P(i + 1, y1), P(i, y1), o, [[a, y0], [b, y0], [b, y1], [a, y1]]); if (ceil) B.quad('flag', c, P(i, y1), P(i + 1, y1), c, V(0, -1, 0), [[x, z], [P(i, 0).x, P(i, 0).z], [P(i + 1, 0).x, P(i + 1, 0).z], [x, z]]); }
}
/** 牆面上的箱子：u 沿牆、d 朝外。 */
const at = (B, o, a) => (k, u, y, d, w, h, t) => B.box(k, o.x + u * cos(a) + d * sin(a), o.y + y, o.z - u * sin(a) + d * cos(a), w, h, t, a);
/** 一扇木門，鉸鏈在原點，門板往 +x 伸出去。 */
export function leaf(B, x, y, z, a, w, h, iron = 1) {
  const c = cos(a), s = sin(a), p = (k, u, q, o, l, t, d) => B.box(k, x + u * c + o * s, y + q, z - u * s + o * c, l, t, d, a), n = Math.max(2, near(w / .28));
  for (let i = 0; i < n; i++) p('dark', (i + .5) * w / n, .02 + i % 2 * .015, 0, w / n - .015, h - .06, .09); for (const q of iron > 1 ? [.18, .5, .82] : [.22, .76]) p('iron', w * .46, h * q, 0, w * .9, iron > 1 ? .2 : .1, .13); p('iron', w * .84, h * .48, 0, .07, .2, .17);
}
/** 石階，從 a 到 b，半寬 w。兩側伸進牆裡，才不會漏縫。 */
function steps(B, { a, b, w }) {
  const up = a[1] < b[1] ? [a, b] : [b, a], [p, q] = up, l = hypot(q[0] - p[0], q[2] - p[2]), h = q[1] - p[1], n = Math.max(2, near(h / .28)), r = atan2(q[0] - p[0], q[2] - p[2]);
  for (let i = 0; i < n; i++) { const t = (i + .5) / n; B.box('flag', p[0] + (q[0] - p[0]) * t, p[1] + h * i / n - .16, p[2] + (q[2] - p[2]) * t, w * 2 + .22, h / n + .15, l / n + .02, r); }
}
/** 圓房間通到方塔外面的門洞：斜著開在牆角的要挖長一點，才穿得出去。 */
function through(c) {
  const G = LAY.gate, W = LAY.wallOut; for (const [x, z, r] of [[-W, LAY.wallZ, LAY.cr], [-W, LAY.back, LAY.cr * .86], [W, LAY.back, LAY.cr * .86], [-G.tx, G.tz, G.r], [G.tx, G.tz, G.r]]) for (const [p, q] of [['a', 'b'], ['b', 'a']]) {
    const I = c[p], O = c[q], d = hypot(O[0] - I[0], O[2] - I[2]); if (hypot(I[0] - x, I[2] - z) > r - .3 || hypot(O[0] - x, O[2] - z) < r - .4 || abs(O[0] - x) > r + .6 || abs(O[2] - z) > r + .6 || d < .1) continue;
    const u = (O[0] - I[0]) / d, v = (O[2] - I[2]) / d; let k = 0; while (k < 3 && abs(O[0] + u * k - x) < r + .22 && abs(O[2] + v * k - z) < r + .22) k += .05; if (k) return { ...c, [q]: [O[0] + u * k, O[1], O[2] + v * k] }; }
  return c;
}
/** 新城有些塔外面是方的、主塔頂層往外挑：箭孔要開到真正的牆面上。 */
function proud(l) {
  const G = LAY.gate, s = sin(l.face), c = cos(l.face), box = (cx, cz, r, k = 0) => { const tx = s ? (r - (l.wx - cx) * Math.sign(s)) / abs(s) : 9, tz = c ? (r + (c > 0 ? k : 0) - (l.wz - cz) * Math.sign(c)) / abs(c) : 9; return Math.max(0, Math.min(tx, tz)); }; let e = 0;
  if (hypot(abs(l.wx) - G.tx, l.wz - G.tz) < G.r + .2) e = box(Math.sign(l.wx) * G.tx, G.tz, G.r, FRONT); else if (l.wx < 0 && hypot(l.wx + LAY.wallOut, l.wz - LAY.wallZ) < LAY.cr + .2) e = box(-LAY.wallOut, LAY.wallZ, LAY.cr); else if (hypot(abs(l.wx) - LAY.wallOut, l.wz - LAY.back) < LAY.cr * .86 + .2) e = box(Math.sign(l.wx) * LAY.wallOut, LAY.back, LAY.cr * .86);
  return e > .02 && e < 3 ? { ...l, wx: l.wx + s * e, wz: l.wz + c * e, t: l.t + e } : l;
}
/** P 裡面是各批三角形：O 主體、Q 城門樓、Co 角塔、Kp 主塔、Fr 外堡正面、Up 樓板、In 不挖洞的東西。 */
export function hollow(P, up) {
  floors(0, 0); const st = LAY.stage, { O, Q, Co, Kp, Fr, Up, In } = P, cuts = [], W = new Batch(), big = up.city && LAY.city, barb = up.barb >= 2 && LAY.barb >= 2;
  const home = (x, y, z) => z < -20.8 && z > -30.6 && abs(x) < 6 ? Kp : st && abs(x) < 11.7 && z > -9.2 && z < .62 ? Q : st > 2 && hypot(abs(x) - LAY.wallOut, z - LAY.wallZ) < 3.9 ? Co : O, add = (v, b) => { cuts.push(v); if (b) line(b.lining ||= new Batch(), v); };
  const timber = big && !up.cwall, tim = (x, z) => timber && (z > 15 || abs(x) > 30 || z < -36.5); // 外圈還是木柵時，洞口用木框，瞭望台也沒有石壁
  for (let c of IN.cuts) { if (GRAND) c = through(c); if (!barb && c.a[2] > .8 && c.a[2] < 12 && abs(c.a[0]) < 6 || !big && (abs(c.a[0]) > 30 || c.a[2] > 15)) continue; if (tim(c.a[0], c.a[2])) { if (c.a[1] >= CITY.h) { cuts.push(vol(c.a, c.b, c.w, c.h)); continue; } add(vol(c.a, c.b, c.w, c.h, { ...c, k: 'wood', f: c.f === 0 ? 0 : 'wood' }), O); continue; } add(vol(c.a, c.b, c.w, c.h, c), home((c.a[0] + c.b[0]) / 2, c.a[1], (c.a[2] + c.b[2]) / 2)); }
  for (let l of IN.loops) { // 外窄內寬的箭孔
    if (GRAND) l = proud(l); const s = sin(l.face), c = cos(l.face), p = (d, y) => [l.wx + s * d, l.y + y, l.wz + c * d], b = home(l.wx - s * .3, l.y, l.wz - c * .3), n = Math.min(.3, l.t * .5); const tw = tim(l.wx, l.wz), sk = tw ? 'wood' : 'stone', fk = tw ? 'dark' : 'flag'; b.box(fk, l.wx + s * .01, l.y + .85, l.wz + c * .01, .62, 1.9, .12, l.face);
    add(vol(p(.2, 1), p(-n - .02, 1), .1, 1.55, { k: sk }), b); add(vol(p(-n, .8), p(-l.t - .1, .8), .34, 1.85, { k: sk, f: fk }), b);
  }
  for (const d of IN.doors) { // 石框、門檻、打開靠在牆邊的木門
    const o = at(home(d.x - sin(d.a) * .3, 0, d.z - cos(d.a) * .3), d, d.a); if (!d.bare) { o('flag', 0, -.02, .02, d.w * 2 + .5, d.h + .32, .34); o('flag', 0, -.05, .5, d.w * 2 + .7, .1, .7); }
    if (!d.main && !d.post) for (const q of d.two ? [-1, 1] : [1]) { const u = q * (d.w + .02), g = d.a + (q > 0 ? -.62 : PI + .62), w = d.two ? d.w : d.w * 2 - .06; leaf(In, d.x + u * cos(d.a) + .2 * sin(d.a), d.y, d.z - u * sin(d.a) + .2 * cos(d.a), g, w, d.h - .05); }
  }
  for (const f of IN.flats) if (f.slab && (big || f.g[1] !== 'T' && !(f.g[0] === 'c'))) if (barb || f.g[1] !== 'W') disc(Up, f.slab[0], f.x, f.z, f.slab[1], f.y - .005, .1);
  if (barb && LAY.barb > 2 && up.barb > 2) for (const s of [-1, 1]) { const r = BARB.tr - SHELL, y = st > 1 ? BASE : 0; cuts.push(round(s * BARB.tx, BARB.tz, r, y - .1, BARB.h - .35)); well(W, s * BARB.tx, BARB.tz, r, y - .1, BARB.h - .35, 1); }
  if (big) for (const [, x, z, r, roof] of ctowers()) { const q = r - SHELL, h = CITY.h; cuts.push(round(x, z, q, CLOW - .1, h - .3)); well(W, x, z, q, CLOW - .1, h - .3, 1); if (roof) { cuts.push(round(x, z, q, h + .01, h + 3.2)); if (up.cwall) well(W, x, z, q, h, h + 3); } }
  for (const l of IN.lifts) { if (!big && (abs(l.a[0]) > 30 || l.a[2] > 15) || !barb && l.a[2] > 5 && l.a[2] < 12) continue; // 爬梯、樓板上的洞和掀開的木蓋
    if (l.wall) { const s = l.wall, x = s * 22.24, H = l.b[1] + .9; ladder(In, V(x - s * .1, 0, l.a[2]), V(x, H, l.a[2]), .3); cuts.push(vol([s * 22.2, l.b[1] + .02, l.b[2]], [l.b[0], l.b[1] + .02, l.b[2]], .42, 1.5)); continue; } // 靠在側牆內側的木梯
    const { a, b } = l, y = b[1], d = l.yaw === 0 ? 1 : -1, x = a[0], z = a[2]; ladder(In, V(x, a[1], z + d * .3), V(x, y + .85, z + d * .4), .3);
    if (l.open) { cuts.push(vol([x, y + .02, z], [b[0], y + .02, b[2]], .42, 1.5)); continue; }
    cuts.push(vol([x, y - .66, z - d * .32], [x, y - .66, z + d * .5], .4, .76)); for (const q of [-1, 1]) In.box('wood', x + q * .45, y - .02, z + d * .09, .1, .1, .98); In.box('wood', x, y - .02, z + d * .57, 1, .1, .1); In.box('wood', x, y - .02, z - d * .39, 1, .1, .1);
  }
  for (const b of [O, Q, Co, Kp, Fr]) { for (const h of b.holes || []) add(vol(...h), b); }
  // 圓塔本來就是空心的：伸進房間裡的洞壁要修掉
  const rooms = []; if (st > 1) for (const s of [-1, 1]) { const G = LAY.gate, r = (x, z, q, h) => rooms.push(round(s * x, z, (q - 1.1) * .966, -.2, h - .4)); r(G.tx, G.tz, G.r, TOWERH); if (st > 2) { r(LAY.wallOut, LAY.wallZ, LAY.cr, CORNERH); r(LAY.wallOut, LAY.back, LAY.cr * .86, CORNERH * .92); } }
  for (const b of new Set([O, Q, Co, Kp, Fr])) { carve(b, cuts); const L = b.lining; if (!L) continue; carve(L, [...cuts, ...rooms]); for (const k in L.m) { const q = b.b(k), m = L.m[k]; for (const c of ['p', 'n', 'u']) for (let i = 0; i < m[c].length; i++) q[c].push(m[c][i]); } }
  carve(W, cuts.filter(v => v.P.length === 6).map(v => ({ ...v, lo: [v.lo[0], v.lo[1] - .1, v.lo[2]], P: v.P.map(n => n[1] === -1 ? [n[0], n[1], n[2], n[3] + .1] : n) }))); /* 往下多挖一點，門口地上才不會留一條門檻 */ for (const k in W.m) { const q = O.b(k); for (const c of ['p', 'n', 'u']) for (let i = 0; i < W.m[k][c].length; i++) q[c].push(W.m[k][c][i]); } // 圓房間的內壁最後才放，不然會被房間自己挖掉
  carve(Up, cuts.filter(v => v.P.length === 6 && !v.k));
  for (const s of IN.steps) if (s.ladder) up.barb && ladder(In, V(...s.a), V(...s.b).add(V(0, .3, 0)), s.w - .02); else steps(Up, s);
}
