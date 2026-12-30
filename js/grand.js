// 新城：照參考圖從頭蓋的雙層大城堡。外圈是平頂木板牆和開闊的草院，裡面是深色粗石的主堡、白牆塔、寬圓堡和半木造的大廳。
// 模型在規則座標裡蓋，經過 land.js 的新地勢轉成斜的主堡和橢圓外圈；地形、河和樹直接用畫面座標（grandland.js）。站位、門和房間沿用 layout.js、inside.js。
import * as T from '../lib/three.module.min.js';
import { Batch, disc, ladder, barrel, drum, wall, flat, buildCrest, buildWalk, tent } from './castle.js';
import { LAY, CITY, SIDES, KEEPF, KEEPH, TOWERH, CORNERH, wallTop, spurY, MED } from './layout.js';
import { buildKeep } from './donjon.js';
import { hollow } from './hollow.js';
import { buildInside, buildCorner } from './gatehouse.js';
import { noise, rand } from './tex.js';
import { buildHoard } from './hoarding.js';
/** 城門兩座方塔的正面比拱門突出多少。 */
import { FRONT } from './mode.js';
const V = (x, y, z) => new T.Vector3(x, y, z), { h, x: X, z: Z, back: ZB } = CITY, PI = Math.PI, SPURZ = 8.2;

// ---- 小零件 ----
/** 四個角點圍出的斜頂，往下彎一截的簷口。w、d 是半寬半深，r 是屋脊半長（沿 x）。 */
function hip(B, k, x, y, z, w, d, hh, r = 0, kick = .22, turn = 0) {
  const c = Math.cos(turn), s = Math.sin(turn), P = (a, b, q) => V(x + a * c + b * s, y + q, z - a * s + b * c), ky = hh * kick * .5, f = 1 - kick * 1.25, L = [[w, d, 0], [r + (w - r) * f, d * f, ky], [r, 0, hh]];
  for (let i = 0; i < 2; i++) { const [w0, d0, y0] = L[i], [w1, d1, y1] = L[i + 1]; for (const q of [-1, 1]) {
    const l = Math.hypot(d0 - d1, y1 - y0), m = Math.hypot(w0 - w1, y1 - y0), n = V(q * s, (d0 - d1) / (y1 - y0 || 1), q * c).normalize(), e = V(q * c, (w0 - w1) / (y1 - y0 || 1), -q * s).normalize();
    B.quad(k, P(-w0, q * d0, y0), P(w0, q * d0, y0), P(w1, q * d1, y1), P(-w1, q * d1, y1), n, [[0, y0], [w0 * 2, y0], [w0 + w1, y0 + l], [w0 - w1, y0 + l]]); B.quad(k, P(q * w0, -d0, y0), P(q * w0, d0, y0), P(q * w1, d1, y1), P(q * w1, -d1, y1), e, [[0, y0], [d0 * 2, y0], [d0 + d1, y0 + m], [d0 - d1, y0 + m]]); } }
  B.quad('dark', P(-w, -d, .02), P(w, -d, .02), P(w, d, .02), P(-w, d, .02), V(0, -1, 0), [[0, 0], [w * 2, 0], [w * 2, d * 2], [0, d * 2]]);
  if (r) B.beam('board', P(-r, 0, hh), P(r, 0, hh), .13, 6);
}
/** 朝 a 方向的木桁架牆面：柱、橫木、斜撐。中心在 (x,z)，寬 w、高 t。 */
function frame(B, x, y, z, w, t, a, n, open = []) {
  const c = Math.cos(a), s = Math.sin(a), P = (u, q) => V(x + u * c + s * .05, y + q, z - u * s + c * .05), bar = (u, q, ww, hh) => { const p = P(u, q); B.box('beam', p.x, p.y, p.z, ww, hh, .16, a); }, g = w / n;
  for (const q of [0, t * .5, t - .2]) bar(0, q, w, .2); for (let i = 0; i <= n; i++) bar(-w / 2 + i * g + (i ? i === n ? -.1 : 0 : .1), 0, .2, t);
  for (let i = 0; i < n; i++) { if (open.includes(i)) continue; const u = -w / 2 + i * g, k = i % 2 ? [u + g, u] : [u, u + g]; B.beam('beam', P(k[0], .1), P(k[1], t * .5), .075, 4); }
}
/** 一段平頂木板牆：外面一整排高低交錯的木板，裡面是架在柱子上的走道。out 是牆外（1 或 -1）。 */
function palisade(B, x0, z0, x1, z1, out, low = 0) {
  const l = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(-(z1 - z0), x1 - x0), nx = Math.abs(z1 - z0) > .1 ? out : 0, nz = nx ? 0 : out, n = Math.round(l / .36), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  for (let i = 0; i < n; i++) { const t = (i + .5) / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t, q = noise(x * 2.3 + 50, z * 2.3 + 50), g = Math.floor((i + .5) / 3.2) % 2, y = h + (g ? 1.42 : .66) + (q - .5) * .16; B.box('board', x + nx * (.9 + q * .09), -1.2, z + nz * (.9 + q * .09), l / n + .03, y + 1.2, .15, a, 0, (q - .5) * .025); }
  for (const y of [1.2, 3.6]) B.box('beam', cx + nx * .76, y, cz + nz * .76, l, .16, .12, a);
  if (low) return; const m = Math.round(l / .55); for (let i = 0; i < m; i++) { const t = (i + .5) / m; B.box('board', x0 + (x1 - x0) * t - nx * .1, h - .14 + (i % 3) * .008, z0 + (z1 - z0) * t - nz * .1, l / m - .03, .13, 1.75, a); }
  for (const q of [.55, -.8]) B.box('beam', cx + nx * q, h - .34, cz + nz * q, l, .2, .16, a);
  for (let t = 1; t < l; t += 3) { const x = x0 + (x1 - x0) * t / l, z = z0 + (z1 - z0) * t / l; B.cyl('log', x - nx * .85, -.6, z - nz * .85, .13, .11, h + .3, 7); B.beam('log', V(x - nx * .85, 2.6, z - nz * .85), V(x + nx * .5, h - .3, z + nz * .5), .07, 5); }
}
/** 方形木瞭望塔：木板圍起來的塔身、四根柱子、外撇的尖木瓦頂。skip 是走道穿過去的方向。 */
function lookout(B, x, z, r, tall = 2.9, skip = []) {
  const n = Math.round(r * 2 / .4), g = r * 2 / n; B.box('board', x, h - .15, z, r * 2, .14, r * 2);
  for (const [dx, dz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) for (let i = 0; i < n; i++) { const u = -r + (i + .5) * g, q = noise(x + u * 3 + 60, z + dx * 5 + dz * 9 + 60), way = skip.some(([a, b]) => a === dx && b === dz), y = way ? h - .15 : h + 1.02 + (q - .5) * .06; B.box('board', x + dx * r + (dz ? u : 0), -1.2, z + dz * r + (dx ? u : 0), dz ? g + .02 : .14, y + 1.2, dx ? g + .02 : .14); if (way) B.box('board', x + dx * r + (dz ? u : 0), h + 2.15, z + dz * r + (dx ? u : 0), dz ? g + .02 : .14, tall - 2.15, dx ? g + .02 : .14); }
  for (const s of [-1, 1]) for (const q of [-1, 1]) { B.cyl('log', x + s * r, -1.2, z + q * r, .19, .16, h + tall + 1.2, 7); B.beam('beam', V(x + s * r, h + tall - .8, z + q * r), V(x + s * (r - .8), h + tall, z + q * r), .07, 4); }
  for (const s of [-1, 1]) { B.box('beam', x, h + tall - .2, z + s * r, r * 2 + .3, .2, .2); B.box('beam', x + s * r, h + tall - .2, z, .2, .2, r * 2 + .3); }
  B.stand(x, z, () => hip(B, 'shingle', x, h + tall, z, r + .65, r + .65, r * 1.35 + .7));
}
/** 茅草或木瓦的長屋：矮牆、厚屋頂，o.lean 是側面的斜棚（材質），朝 +x。 */
function longhouse(B, x, z, w, l, hh, ry, o = {}) {
  B.stand(x, z, () => {
    const c = Math.cos(ry), s = Math.sin(ry), P = (a, y, b) => V(x + a * c + b * s, y, z - a * s + b * c), box = (k, a, y, b, ww, t, d, rx = 0, rz = 0) => { const p = P(a, y, b); B.box(k, p.x, y, p.z, ww, t, d, ry, rx, rz); }, k = o.k || 'board', R = o.roof || 'thatch', rh = w * (o.steep || .62), e = .6, ey = hh - e * rh / (w / 2), ov = l / 2 + .45, th = R === 'thatch' ? .32 : .14, n3 = (a, b) => V(a * c + b * s, 0, -a * s + b * c);
    box('rubble', 0, -1.2, 0, w + .12, 1.65, l + .12); box(k, 0, .45, 0, w, hh - .45, l);
    if (k === 'plaster') { for (const q of [-1, 1]) { const p = P(0, .45, q * l / 2), g = P(q * w / 2, .45, 0); frame(B, p.x, p.y, p.z, w, hh - .45, ry + (q > 0 ? 0 : PI), 3); frame(B, g.x, g.y, g.z, l, hh - .45, ry + q * PI / 2, 4); } }
    else for (const a of [-1, 1]) for (const b of [-1, 0, 1]) box('beam', a * w / 2, 0, b * (l / 2 - .1), .2, hh, .2);
    for (const q of [-1, 1]) { const f = q * l / 2; B.quad(k, P(-w / 2, hh, f), P(w / 2, hh, f), P(0, hh + rh, f), P(0, hh + rh, f), n3(0, q), [[0, 0], [w, 0], [w / 2, rh], [w / 2, rh]]); if (k === 'plaster') { B.beam('beam', P(-w / 2, hh, f + q * .06), P(0, hh + rh, f + q * .06), .09, 4); B.beam('beam', P(w / 2, hh, f + q * .06), P(0, hh + rh, f + q * .06), .09, 4); box('beam', 0, hh, f + q * .06, .18, rh, .12); }
      const a = q * (w / 2 + e), L = Math.hypot(w / 2 + e, rh + hh - ey), N = 9; for (let i = 0; i < N; i++) { const z0 = -ov + i * ov * 2 / N, z1 = z0 + ov * 2 / N, d = R === 'thatch' ? (noise(i * 3.1 + x, q * 4 + 9) - .5) * .16 : 0; /* 每一段厚薄不同，屋簷才不會像直尺 */ B.quad(R, P(a, ey + d, z0), P(a, ey + d, z1), P(0, hh + rh + th + d * .5, z1), P(0, hh + rh + th + d * .5, z0), V(n3(q, 0).x, 1, n3(q, 0).z), [[z0 + ov, 0], [z1 + ov, 0], [z1 + ov, L], [z0 + ov, L]]); B.quad(R, P(a, ey + d, z0), P(a, ey + d, z1), P(a * .97, ey - th, z1), P(a * .97, ey - th, z0), n3(q, 0), [[z0, .3], [z1, .3], [z1, 0], [z0, 0]]); }
      B.quad('dark', P(a * .97, ey - th, -ov), P(a * .97, ey - th, ov), P(0, hh + rh - .05, ov), P(0, hh + rh - .05, -ov), V(-n3(q, 0).x, -1, -n3(q, 0).z), [[0, 0], [ov * 2, 0], [ov * 2, L], [0, L]]);
      for (const b of [-1, 1]) B.quad(R, P(a, ey, b * ov), P(a * .97, ey - th, b * ov), P(0, hh + rh - .05, b * ov), P(0, hh + rh + th, b * ov), n3(0, b), [[0, 0], [0, .3], [L, .3], [L, 0]]); }
    for (let i = 0; i < 8; i++) { const b = -ov + (i + .5) * ov / 4; for (const q of [-1, 1]) B.beam('log', P(q * .55, hh + rh + th - .62 * .5 - .02, b), P(-q * .12, hh + rh + th + .2, b), .045, 4); } // 壓屋脊的木條
    if (o.lean) { const a0 = w / 2 + .05, a1 = w / 2 + 2.5, y0 = hh + .35, y1 = hh - .55, b = l * .36, len = 2.6; B.quad(o.lean, P(a1 + .25, y1 - .1, -b), P(a1 + .25, y1 - .1, b), P(a0 - .3, y0 + .12, b), P(a0 - .3, y0 + .12, -b), V(n3(1, 0).x, 2, n3(1, 0).z), [[0, 0], [b * 2, 0], [b * 2, len], [0, len]]); B.quad('dark', P(a1 + .25, y1 - .2, -b), P(a1 + .25, y1 - .2, b), P(a0 - .3, y0 + .02, b), P(a0 - .3, y0 + .02, -b), V(0, -1, 0), [[0, 0], [b * 2, 0], [b * 2, len], [0, len]]); for (const q of [-1, 0, 1]) B.beam('log', P(a1, -.3, q * (b - .2)), P(a1, y1 - .15, q * (b - .2)), .1, 6);
      box('wood', a0 + .9, .7, b * .3, .9, .1, 2.2); for (const q of [-.8, .8]) box('dark', a0 + .9, 0, b * .3 + q, .7, .7, .12); { const p = P(a1 - .6, 0, -b * .6); barrel(B, p.x, 0, p.z); } box('wood', a0 + .6, 0, -b * .5, .8, .7, .8, 0, 0); }
    const f = l / 2 + .05; box('dark', w * .12, 0, f, 1.25, Math.min(2.05, hh - .1), .12); box('beam', w * .12, Math.min(2.05, hh - .1), f + .02, 1.6, .16, .16); if (hh > 2.2) { box('dark', -w * .3, 1.2, f, .7, .7, .1); }
    box('rubble', -.2, hh + rh * .72, -l * .22, .75, rh * .28 + .85, .75); box('flag', -.2, hh + rh + .85, -l * .22, .9, .1, .9);
  });
}

// ---- 外圈 ----
/** 木柵塔：[名字, x, z, 半徑, 走道穿過的方向]。只有城門兩旁、左前角和右前角。 */
const TOWERS = [['gL', -4.5, Z + .7, 2.1, []], ['gR', 4.5, Z + .7, 2.1, []], ['vL', -X, Z, 2.3, [[1, 0], [0, -1]]], ['vR', X, Z, 2.1, [[-1, 0], [0, -1]]]];
/** 草院裡的長屋：[x, z, 寬, 長, 牆高, 轉向, 選項]。前兩棟擋路，敵人和守軍會繞開（layout.js 的 HUTS）。 */
export const HOUSES = [
  [-10.6, 11.6, 5.2, 8.6, 2.1, .95, {}], [9.4, 11.2, 5, 8, 2.2, 1.45, { lean: 'board' }],
  [30.6, 11.5, 5.4, 9, 2.4, 1.15, { lean: 'rust' }], [32.6, -4.6, 5.2, 6.6, 3.2, .25, { k: 'plaster', steep: .8 }],
  [33.4, -18, 5, 7.6, 2.2, -.2, {}], [-33.2, -27, 4.8, 7.4, 2.2, .3, {}],
];
/** 冒煙的煙囪，village.js 會畫。 */
export const smokes = () => HOUSES.map(([x, z, w, l, y, a, o]) => [x - Math.sin(a) * l * .22, y + w * (o.steep || .62) + 1.2, z - Math.cos(a) * l * .22, 1.25]).concat([[-5.6, KEEPH + 6.2, -27.2, 1.15], [-23.5, CORNERH + 8.2, -4, .9]]);
function outer(B, up) {
  const lv = up.cwall || 0, gate = up.cgate || 0;
  palisade(B, -X - .9, Z, -2.4, Z, 1); palisade(B, 2.4, Z, X + .9, Z, 1); palisade(B, -X, Z, -X, ZB, -1); palisade(B, X, Z, X, 2, 1); palisade(B, X, -2, X, ZB, 1); palisade(B, -X - .9, ZB, X + .9, ZB, -1);
  { B.box('board', X, h - .15, 0, 1.75, .14, 4.1); for (let i = 0; i < 10; i++) B.box('board', X + .92, 3.2, -1.85 + i * .41, .15, h - 2.6 + (i % 6 < 3 ? .78 : 0), .43); for (const q of [-1, 1]) B.cyl('log', X + .8, -1, q * 2.05, .2, .18, 6.2, 7); } // 側門
  for (const [, x, z, r, skip] of TOWERS) lookout(B, x, z, r, 2.95, skip);
  { // 外城門：木板門樓騎在門洞上，走道從兩側的門穿過去
    const w = 2.35, z0 = Z - 1.9, z1 = Z + 2.3, zm = (z0 + z1) / 2, d = z1 - z0, y1 = h + 3.1, plank = (x, y, z, ww, t, dd) => B.box('board', x, y, z, ww, t, dd);
    for (const s of [-1, 1]) { for (let i = 0; i < 10; i++) { const z = z0 + (i + .5) * d / 10, way = Math.abs(z - Z) < .75; plank(s * w, -1.2, z, .16, (way ? h - .1 : y1) + 1.2, d / 10 + .02); if (way) plank(s * w, h + 2.1, z, .16, y1 - h - 2.1, d / 10 + .02); } for (const z of [z0, z1]) B.cyl('log', s * w, -1.2, z, .22, .19, y1 + 1.2, 8); ladder(B, V(s * 2.8, 0, z1 + .9), V(s * 2.62, h + .1, z1 + .25), .3); }
    for (const [z, q] of [[z1, 1], [z0, -1]]) { for (let i = 0; i < 12; i++) { const x = -w + (i + .5) * w / 6, a = Math.abs(x), top = y1 + (1 - a / w) * w * 1.05; if (a > 1.76) plank(x, -1.2, z, w / 6 + .02, top + 1.2, .15); else if (q > 0 && a < .8) { plank(x, 3.4, z, w / 6 + .02, h + .95 - 3.4, .15); plank(x, h + 2, z, w / 6 + .02, top - h - 2, .15); } else plank(x, 3.4, z, w / 6 + .02, top - 3.4, .15); } B.box('beam', 0, 3.3, z + q * .1, w * 2, .28, .2); B.box('beam', 0, h + .85, z + q * .1, w * 2, .16, .14); }
    B.box('board', 0, h - .15, zm, w * 2, .14, d); const e = .55, rh = w * 1.15, L = Math.hypot(w + e, rh * (w + e) / w); B.stand(0, zm, () => { for (const s of [-1, 1]) for (const [k, t, q] of [['rust', .12, 1], ['dark', 0, -1]]) { const a = s * (w + e), y = y1 - e * rh / w + t, o = d / 2 + .5; B.quad(k, V(a, y, zm - o), V(a, y, zm + o), V(0, y1 + rh + t, zm + o), V(0, y1 + rh + t, zm - o), V(s * q, q, 0), [[0, 0], [o * 2, 0], [o * 2, L], [0, L]]); } B.beam('beam', V(0, y1 + rh + .12, zm - d / 2 - .5), V(0, y1 + rh + .12, zm + d / 2 + .5), .1, 5); });
    if (gate) for (const s of [-1, 1]) { B.beam('iron', V(s * 2.4, 2.9, z1), V(s * 2.4, 3.2, z1 + .8), .05, 5); B.cyl('iron', s * 2.4, 3.1, z1 + .8, .26, .16, .32, 8); B.cyl('glow', s * 2.4, 3.35, z1 + .8, .2, .05, .4, 7); }
    if (gate > 1) { B.box('board', 0, h - .2, z1 + .75, 4.2, .14, 1.4); for (let i = 0; i < 10; i++) plank(-1.9 + i * .42, h - .2, z1 + 1.42, .44, i % 4 < 2 ? 1.3 : .9, .13); for (const s of [-1, 1]) B.beam('beam', V(s * 1.9, 3.2, z1), V(s * 1.9, h - .2, z1 + 1.3), .1, 5); }
    if (gate > 2) for (const s of [-1, 1]) { B.box('cloth', s * 4.5, 1.9, Z + 2.92, 1.1, 2.4, .05); B.box('straw', s * 4.5, 2.9, Z + 2.96, .4, .4, .04); }
  }
  for (const s of [-1, 1]) { ladder(B, V(s * CITY.x0, 0, Z - 2.3), V(s * CITY.x0, h + .7, Z - .85), .34); const z = SIDES[1].dz[s < 0 ? 0 : 1]; ladder(B, V(s * (SIDES[1].foot - .4), 0, z), V(s * (X - .85), h + .7, z), .34); gangway(B, s); }
  // 外牆升級：牆腳堆土石、掛盾牌、加一道上斜的遮棚
  if (lv) for (const s of [-1, 1]) for (let x = 8; x < X - 2; x += 1.15) if (Math.abs(x - CITY.spur) > .2) B.geo('rubble', new T.DodecahedronGeometry(.55 + noise(x, s + 9) * .3, 0), new T.Matrix4().setPosition(s * x, .15, Z + 1.35));
  if (lv > 1) for (const s of [-1, 1]) for (let x = 9; x < X - 2; x += 2.3) { B.geo(((x * 10 | 0) % 3) ? 'cloth' : 'red', new T.CylinderGeometry(.46, .46, .09, 14).rotateX(PI / 2), new T.Matrix4().setPosition(s * x, h + .1, Z + 1.12)); B.geo('iron', new T.SphereGeometry(.13, 8, 6), new T.Matrix4().setPosition(s * x, h + .1, Z + 1.18)); }
  if (lv > 2) for (const s of [-1, 1]) { const { x: nx, y, z } = CITY.nest, x = s * nx, w = 1.25; for (const a of [-w, w]) for (const b of [-w, w]) B.beam('log', V(x + a * 1.15, 0, z + b * 1.05), V(x + a, y + 1.1, z + b), .13, 6); B.box('board', x, y - .18, z, 2.9, .18, 2.9); for (const q of [-1, 1]) { B.box('board', x, y + .1, z + q * 1.38, 2.9, .8, .1); B.box('board', x + q * 1.38, y + .1, z, .1, .8, 2.7); } ladder(B, V(x + s * .5, 0, z - 2.2), V(x + s * .5, y + .5, z - 1.45), .32); }
  if ((up.ctown || 0) > 0) longhouse(B, -31.5, 9.5, 4.8, 7.6, 2.2, .5, {}); if (up.ctown > 1) longhouse(B, 33, -30, 4.6, 7, 2.2, .15, { lean: 'board' }); if (up.ctown > 2) longhouse(B, -33, -14, 5, 7, 3, .2, { k: 'plaster', steep: .75 });
  for (const q of HOUSES) longhouse(B, ...q);
  for (const [x, z] of [[-6.4, 13.6], [28, 7.6], [30, -8.8], [-30.6, -22.6]]) { barrel(B, x, 0, z); B.box('wood', x + .9, 0, z + .2, .8, .65, .7, .4); }
  for (const [x, z, a] of [[-14.8, 13.4, .4], [35, -12.6, 1.2]]) for (let i = 0; i < 9; i++) { const q = i % 5 - (i > 4 ? 1.5 : 2), y = i > 4 ? .3 : 0; B.cyl('log', 0, 0, 0, .16, .16, 1.7, 6, new T.Matrix4().makeRotationX(PI / 2).premultiply(new T.Matrix4().makeRotationY(a)).setPosition(x + Math.cos(a) * q * .34, y + .17, z - Math.sin(a) * q * .34)); }
}
/** 從角塔走下來的木棧道。下面用木板圍起來，中間留一個門（規則裡開戰會關上）。 */
function gangway(B, s) {
  const x = s * CITY.spur, z0 = -.9, z1 = Z - .8, n = Math.round((z1 - z0) / .55), d = (z1 - z0) / n;
  for (let i = 0; i < n; i++) { const z = z0 + (i + .5) * d, y = spurY(z); B.box('board', x, y - .14, z, 1.75, .13, d - .03); const gap = Math.abs(z - SPURZ) < 1.8; for (const e of [-.25, .25]) { const q = noise(z * 3 + e, s + 20); if (!gap) B.box('board', x + s * .7, -1, z + e * d, .12, 1 + Math.min(y - .3, 2.5 + (i % 5 < 3 ? .35 : 0) + q * .2), d / 2 + .02); } }
  for (let z = z0 + .5; z < z1; z += 3) { const y = spurY(z); for (const q of [-1, 1]) { B.cyl('log', x + q * .78, -.6, z, .14, .12, y + 1.6, 7); } B.beam('log', V(x - .78, .6, z), V(x + .78, y - .4, z), .06, 5); }
  for (const q of [-1, 1]) { for (const t of [-.3, .5, .95]) for (let i = 0; i < 6; i++) { const a = z0 + i * (z1 - z0) / 6, b = a + (z1 - z0) / 6; B.beam(t < 0 ? 'beam' : 'log', V(x + q * .78, spurY(a) + t, a), V(x + q * .78, spurY(b) + t, b), t < 0 ? .1 : .05, 5); } B.cyl('log', x + s * .7, -.8, SPURZ + q * 1.85, .17, .15, 4.1, 7); } B.box('beam', x + s * .7, 3.15, SPURZ, .2, .22, 3.9);
}

// ---- 內堡 ----
/** 方形石塔：外面是方的，裡面照舊是圓房間。q = [x0, x1, z0, z1]，gap 是女兒牆的缺口 [哪一面, 位置, 半寬]。 */
function square(B, k, [x0, x1, z0, z1], top, room, gaps = [], cap = 'flag') {
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, E = [[V(x0, 0, z1), V(x1, 0, z1), V(0, 0, 1)], [V(x1, 0, z1), V(x1, 0, z0), V(1, 0, 0)], [V(x1, 0, z0), V(x0, 0, z0), V(0, 0, -1)], [V(x0, 0, z0), V(x0, 0, z1), V(-1, 0, 0)]];
  E.forEach(([a, b, n], i) => { const l = a.distanceTo(b), N = Math.max(1, Math.round(l / 1.6)), rows = [-2.6, -.4, ...Array.from({ length: Math.ceil(top / 3) - 1 }, (_, j) => (j + 1) * 3).filter(y => y < top - .5), top], P = (t, y) => { const o = y < 0 ? .32 : 0; return V(a.x + (b.x - a.x) * t + n.x * o, y, a.z + (b.z - a.z) * t + n.z * o); };
    for (let j = 1; j < rows.length; j++) for (let q = 0; q < N; q++) B.quad(k, P(q / N, rows[j - 1]), P((q + 1) / N, rows[j - 1]), P((q + 1) / N, rows[j]), P(q / N, rows[j]), n, [[q * l / N, rows[j - 1]], [(q + 1) * l / N, rows[j - 1]], [(q + 1) * l / N, rows[j]], [q * l / N, rows[j]]]);
    const ry = Math.atan2(n.x, n.z), M = Math.max(3, Math.round(l / 1.75)), g = gaps.find(q => q[0] === i); if (top < 0) return;
    const at = (u, y, w, t, d, kk, inn = .28) => { const c = V((a.x + b.x) / 2, 0, (a.z + b.z) / 2), dx = (b.x - a.x) / l, dz = (b.z - a.z) / l; B.box(kk, c.x + dx * u - n.x * inn, y, c.z + dz * u - n.z * inn, w, t, d, ry); };
    if (cap === 'none') return; if (g) { const [, u, w] = g, L = u - w + l / 2, R = l / 2 - u - w; if (L > .2) at(-l / 2 + L / 2, top - .06, L, 1.12, .5, k); if (R > .2) at(l / 2 - R / 2, top - .06, R, 1.12, .5, k); } else at(0, top - .06, l, 1.12, .5, k);
    for (let q = 0; q <= M; q += 1) { const u = -l / 2 + .42 + q * (l - .84) / M; if (q % 2 && M % 2 === 0 || M % 2 && q % 2 && q !== M || g && Math.abs(u - g[1]) < g[2] + .5) continue; at(u, top + 1.06, .95, .95, .54, k); at(u, top + 2.01, 1.05, .1, .64, 'flag'); } });
  B.quad(cap === 'none' ? 'board' : cap, V(x0 + .02, top + .02, z0 + .02), V(x1 - .02, top + .02, z0 + .02), V(x1 - .02, top + .02, z1 - .02), V(x0 + .02, top + .02, z1 - .02), V(0, 1, 0), [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]);
  if (room) { const [rx, rz, r] = room, n = 32, P = (i, y) => V(rx + Math.sin(i * 2 * PI / n) * r, y, rz + Math.cos(i * 2 * PI / n) * r); for (let i = 0; i < n; i++) { const o = V(rx, 0, rz).sub(P(i + .5, 0)), a = r * i * 2 * PI / n, b = r * (i + 1) * 2 * PI / n; B.quad('rplaster', P(i, 0), P(i + 1, 0), P(i + 1, top - .3), P(i, top - .3), o, [[a, 0], [b, 0], [b, top - .3], [a, top - .3]]); B.quad('dark', V(rx, top - .3, rz), P(i, top - .3), P(i + 1, top - .3), V(rx, top - .3, rz), V(0, -1, 0), [[0, 0], [1, 0], [1, 1], [0, 0]]); } disc(B, 'wood', rx, rz, r + .1, .16, .1); }
  return [cx, cz];
}
function gateTowers(O, Q, Up, up) {
  const G = LAY.gate, zf = .55, zb = G.back, H = G.roof, w = 2.35, hw = w + 1.1; let B = Q;
  for (const s of [-1, 1]) { const a = s < 0 ? [-G.tx - G.r, -3, G.tz - G.r, G.tz + G.r + FRONT] : [3, G.tx + G.r, G.tz - G.r, G.tz + G.r + FRONT]; square(B, 'stone', a, TOWERH, [s * G.tx, G.tz, G.r - 1.1], [[s < 0 ? 1 : 3, FRONT / 2 * -s, .95]]); }
  for (const s of [-1, 1]) { B.box('stone', s * (w + .6), -2.6, (zf + zb) / 2 - .1, 1.2, H + 2.6, zf - zb - .2); B.box('stone', s * 5.2, 0, zb + .45, 4.4, H - 1.5, 1); }
  const arch = (z, th, t) => { const s = new T.Shape(); s.moveTo(-hw, -2.6); s.lineTo(-hw, t); s.lineTo(hw, t); s.lineTo(hw, -2.6); s.lineTo(1.95, -2.6); s.lineTo(1.95, 2.5); s.absarc(0, 2.5, 1.95, 0, PI, false); s.lineTo(-1.95, -2.6); s.closePath(); B.geo('stone', new T.ExtrudeGeometry(s, { depth: th, bevelEnabled: false, curveSegments: 10 }), new T.Matrix4().setPosition(0, 0, z)); };
  arch(zf - .8, .8, H); arch(zb, .8, H); for (let i = 0; i < 11; i++) { const a = PI * (i + .5) / 11; B.box('flag', Math.cos(a) * 2.2, 2.5 + Math.sin(a) * 2.2 - .28, zf + .04, .62, .56, .14, 0, 0, a - PI / 2); }
  O.box('flag', 0, -.12, (zf + zb) / 2, 4.6, .14, zf - zb - .1); for (let i = 0; i < 8; i++) { const z = -1.7 - i * .82; if (up.murder && (i === 1 || i === 3 || i === 5)) { for (const x of [-1.75, 0, 1.75]) B.box('flag', x, 4.55, z, x ? 1.2 : .9, .3, .82); } else B.box('flag', 0, 4.55, z, 4.7, .3, .82); }
  B.box('flag', 0, H - .28, (zf + zb) / 2, 4.7, .3, zf - zb - .08); B.box('stone', 0, H, zf - .25, 5.4, 1.1, .5); for (const [x, m] of [[0, 1.1], [-2.15, .6], [2.15, .6]]) { B.box('stone', x, H + 1.1, zf - .25, m, .9, .56); B.box('flag', x, H + 2, zf - .25, m + .1, .1, .66); } B.box('stone', 0, H, zb + .25, 4.7, .9, .4);
  if (up.murder) { const y = H - 2.7; B.box('board', 0, y, zf + .55, 3.6, 1.5, 1.1); for (const s of [-1, 1]) B.beam('log', V(s * 1.6, y - .9, zf), V(s * 1.6, y, zf + 1), .1); B.box('black', 0, y + .6, zf + 1.1, 1.6, .28, .04); B.quad('shingle', V(-2.1, y + 1.4, zf + 1.5), V(2.1, y + 1.4, zf + 1.5), V(2.1, y + 2.1, zf), V(-2.1, y + 2.1, zf), V(0, 1, 1), [[0, 0], [4.2, 0], [4.2, 1.6], [0, 1.6]]); }
  if (up.inner) for (const s of [-1, 1]) for (const y of [.5, 1.3, 2.1]) B.box('iron', s * 2.35, y, zf + .1, .7, .16, .14);
  { const x = -G.tx + 3.6, z = G.tz - 3.6; B.cyl('iron', x, TOWERH, z, .12, .42, .75, 8); B.cyl('glow', x, TOWERH + .7, z, .38, .04, 1.1, 8); B.cyl('glow', x + .2, TOWERH + .7, z, .2, .02, .7, 6); } // 塔頂的火籃，夜裡看得到城門
  buildInside(O, Up, up); buildCorner(O, Up);
}
/** 左前角的白牆塔：塔頂是木板圍欄和四面開敞的平台，上面一頂簷口外撇的高尖頂。 */
function whiteTower(Co, B) {
  const x = -LAY.wallOut, z = LAY.wallZ, r = LAY.cr, H = CORNERH, w = r + .35; square(Co, 'plaster', [x - r - .02, x + r + .02, z - r - .02, z + r + .02], H, [x, z, r - 1.1], [], 'none');
  for (const a of [-1, 1]) for (const b of [-1, 1]) for (let y = 0, i = 0; y < H - .6; y += .6, i++) { Co.box('flag', x + a * (r - .2 - i % 2 * .14), y, z + b * (r + .02), .62 + i % 2 * .28, .5, .1); Co.box('flag', x + a * (r + .02), y, z + b * (r - .2 - (i + 1) % 2 * .14), .1, .5, .62 + (i + 1) % 2 * .28); } // 牆角石
  const n = 18, g = w * 2 / n; for (const [dx, dz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) for (let i = 0; i < n; i++) { const u = -w + (i + .5) * g; B.box('board', x + dx * w + (dz ? u : 0), H - .75, z + dz * w + (dx ? u : 0), dz ? g + .01 : .13, 1.78 + (i % 2) * .05, dx ? g + .01 : .13); }
  for (const s of [-1, 1]) { B.box('beam', x, H + 1.05, z + s * w, w * 2 + .2, .12, .24); B.box('beam', x + s * w, H + 1.05, z, .24, .12, w * 2 + .2); B.box('board', x + s * (r + .17), H - .1, z, .4, .1, w * 2); B.box('board', x, H - .1, z + s * (r + .17), w * 2, .1, .4); for (const q of [-1, 0, 1]) for (const [a, b] of q ? [[s, q]] : [[s, 0], [0, s]]) B.box('beam', x + a * w, H, z + b * w, .24, 2.75, .24); }
  for (const s of [-1, 1]) { B.box('beam', x, H + 2.6, z + s * w, w * 2 + .3, .24, .26); B.box('beam', x + s * w, H + 2.6, z, .26, .24, w * 2 + .3); }
  B.stand(x, z, () => { hip(B, 'shingle', x, H + 2.75, z, w + .75, w + .75, 8, 0, .34); B.box('stone', x + 2.6, H + 3.6, z - 1.9, .8, 3.2, .8); B.box('flag', x + 2.6, H + 6.8, z - 1.9, .96, .12, .96); });
}
/** 大廳主塔：下面三層粗石，上面外挑一層白牆木桁架，再蓋一頂很高的木瓦斜頂和白色老虎窗。 */
export function greatHall(B, up) {
  const K = LAY.keep, { x, w, front: f, back: b } = K, gal = K.gal, J = 1.05, y0 = 13.2, y1 = 18.3, za = b - J, zb = gal + .12, zm = (za + zb) / 2, dl = zb - za, ww = w + J;
  // 走道前面的木桁架牆：三個射擊窗正對站位
  B.box('plaster', x - w - J / 2, y0, zm, J, y1 - y0, dl); B.box('plaster', x + w + J / 2, y0, zm, J, y1 - y0, dl); B.box('plaster', x, y0, b - J / 2, w * 2, y1 - y0, J);
  B.box('plaster', x, y0, gal + .02, w * 2, KEEPH + .92 - y0, .2); B.box('plaster', x, KEEPH + 2.25, gal + .02, w * 2, y1 - KEEPH - 2.25, .2); for (const u of [-3.4, -1, 1, 3.4]) B.box('plaster', x + u, KEEPH + .92, gal + .02, Math.abs(u) > 2 ? 1.4 : .9, 1.33, .2);
  for (const u of [-2.05, 0, 2.05]) { const o = u ? .72 : .55; for (const q of [-1, 1]) { B.box('beam', x + u + q * o, KEEPH + .86, zb + .04, .13, 1.45, .2); B.box('dark', x + u + q * (o + .24), KEEPH + .92, zb + .06, .36, 1.32, .06); } for (const q of [.82, 2.24]) B.box('beam', x + u, KEEPH + q, zb + .05, o * 2 + .3, .12, .24); }
  B.box('dark', x, KEEPH - .2, (f + gal) / 2 - .5, w * 2, .19, gal - f + 1); B.box('dark', x, y0 - .02, (f + gal) / 2, w * 2, .16, gal - f); B.box('plaster', x, KEEPH, (za + f + .15) / 2, w * 2, 2.7, f + .15 - za);
  frame(B, x, y0, zb, ww * 2, y1 - y0, 0, 6); frame(B, x, y0, za, ww * 2, y1 - y0, PI, 6); for (const s of [-1, 1]) frame(B, x + s * ww, y0, zm, dl, y1 - y0, s * PI / 2, 7, [2, 5]);
  for (const s of [-1, 1]) for (const i of [-3.5, .4]) { const z = zm + i, p = x + s * ww; B.holes.push([[p + s * .03, KEEPH + .75, z], [p - s * 1.2, KEEPH + .75, z], .42, 1.05, { k: 'dark' }]); B.box('beam', p, KEEPH + .6, z, .2, .14, 1.15); B.box('beam', p, KEEPH + 1.8, z, .2, .14, 1.15); for (const q of [-1, 1]) B.box('wood', p + s * .06, KEEPH + .74, z + q * .72, .06, 1.06, .5); }
  for (let i = 0; i <= 6; i++) { const q = x - w + .2 + i * (w * 2 - .4) / 6; B.beam('beam', V(q, y0 - 1.5, f), V(q, y0 - .1, gal - .1), .12, 5); B.beam('beam', V(q, y0 - .9, b), V(q, y0, za + .1), .1, 5); } for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const q = b + .5 + i * (f - b - 1) / 5; B.beam('beam', V(x + s * w, y0 - .9, q), V(x + s * (ww - .1), y0, q), .1, 5); }
  const rise = 8.2, rw = ww + .55, rd = dl / 2 + .55, ridge = 2.7; hip(B, 'shingle', x, y1 - .05, zm, rw, rd, rise, ridge, .24);
  { // 老虎窗：正面一座，兩側各一座小的
    const dormer = (cx, cz, a, dw, dh, y, deep) => { const c = Math.cos(a), s = Math.sin(a), P = (u, q, o) => V(cx + u * c + o * s, y + q, cz - u * s + o * c), n = V(s, 0, c), box = (k, u, q, o, wd, t, d) => { const p = P(u, q, o); B.box(k, p.x, p.y, p.z, wd, t, d, a); }; box('plaster', 0, 0, -deep / 2, dw * 2 - .05, dh, deep); B.quad('plaster', P(-dw, dh, 0), P(dw, dh, 0), P(0, dh + dw * .85, 0), P(0, dh + dw * .85, 0), n, [[0, 0], [dw * 2, 0], [dw, dw], [dw, dw]]); frame(B, P(0, 0, 0).x, y, P(0, 0, 0).z, dw * 2, dh, a, 2, [0, 1]); box('black', 0, dh * .3, .05, .62, dh * .5, .06); for (const q of [-1, 1]) { box('beam', q * .36, dh * .26, .08, .1, dh * .58, .08); const e = dw + .3, yy = dh - .3 * .85; for (const [k, t, d] of [['shingle', .1, 1], ['dark', 0, -1]]) B.quad(k, P(q * e, yy + t, .3), P(0, dh + dw * .85 + t, .3), P(0, dh + dw * .85 + t, -deep - .8), P(q * e, yy + t, -deep - .8), V(q * c * d, d, -q * s * d), [[0, 0], [0, 1.8], [deep, 1.8], [deep, 0]]); } };
    dormer(x + .3, zm + rd * .7, 0, 1.55, 2.3, y1 + 1.1, 3); dormer(x + rw * .72, zm - .4, PI / 2, .85, 1.3, y1 + 1.6, 1.9); }
  { const cx = x - w - .55, cz = b + 2.7; B.box('stone', cx, -.6, cz, 1.25, KEEPH + 6.1, 1.25); B.box('flag', cx, KEEPH + 5.5, cz, 1.45, .18, 1.45); } // 貼著西牆的大煙囪，各層火爐共用
  // 主塔升級：鐘亭、盾牌、扶壁
  if (up.kwall) for (const s of [-1, 1]) { const t = up.kwall > 2 ? 9 : up.kwall > 1 ? 6.5 : 4; B.box('stone', x + s * (w - .5), -.6, f + .4, 1, t, .9); B.box('flag', x + s * (w - .5), t - .6, f + .42, 1.12, .18, 1.02); }
  if (up.kmail) for (let i = 0; i < up.kmail * 3; i++) { const q = x - 3.4 + (i % 5) * 1.7, y = KEEPH - .7 - (i / 5 | 0) * 1.05; B.geo(i % 2 ? 'red' : 'cloth', new T.CylinderGeometry(.42, .42, .1, 14).rotateX(PI / 2), new T.Matrix4().setPosition(q, y, zb + .18)); B.geo('iron', new T.SphereGeometry(.12, 8, 6), new T.Matrix4().setPosition(q, y, zb + .25)); }
  if (up.kbell) { const y = y1 + rise - .4, q = .75 + .1 * up.kbell; for (const i of [-1, 1]) for (const j of [-1, 1]) B.box('beam', x + i * q * .8, y - .6, zm + j * q * .8, .15, 2.4, .15); B.cyl('straw', x, y + .5, zm, .46 * q, .26 * q, .7, 12); hip(B, 'shingle', x, y + 1.8, zm, q * 1.5, q * 1.5, 1.8); if (up.kbell > 1) { B.beam('beam', V(x, y + 3.4, zm), V(x, y + 6, zm), .06, 5); B.quad('red', V(x, y + 5.9, zm), V(x + 2.4, y + 5.5, zm + .3), V(x + 2.4, y + 4.9, zm + .3), V(x, y + 4.5, zm), V(0, 0, 1), [[0, 1], [1, 1], [1, 0], [0, 0]]); } }
  if (up.kloop) for (const s of [-1, 1]) { const px = x + s * 2.6, y = 3; B.box('board', px, y, f + .4, 1.4, 1.4, .8); B.box('black', px, y + .4, f + .82, .16, .75, .05); B.quad('shingle', V(px - .85, y + 1.35, f + 1), V(px + .85, y + 1.35, f + 1), V(px + .85, y + 2, f), V(px - .85, y + 2, f), V(0, 1, 1), [[0, 0], [1.7, 0], [1.7, 1.1], [0, 1.1]]); }
  if (up.karm) { const e = x + w, z0 = b + 1.5, z1 = f - 2, l = z1 - z0; for (const z of [z0, (z0 + z1) / 2, z1]) B.beam('log', V(e + 2.3, 0, z), V(e + 2.3, 2.5, z), .11, 6); B.quad('board', V(e + 2.65, 2.4, z0 - .3), V(e + 2.65, 2.4, z1 + .3), V(e, 3.5, z1 + .3), V(e, 3.5, z0 - .3), V(1, 2, 0), [[0, 0], [l, 0], [l, 2.8], [0, 2.8]]); if (up.karm > 1) { B.box('rubble', e + .6, 0, z0 + .5, 1.2, 1.1, 1.2); B.box('glow', e + .75, 1.1, z0 + .5, .8, .16, .8); } for (let i = 0; i < up.karm * 2; i++) B.beam('log', V(e + 2.6, 0, z0 + .5 + i * .5), V(e + 2.3, 2.3, z0 + .5 + i * .5), .035, 5); }
}
/** 建出新城。回傳的分組和 buildCastle 一樣，剖面、透視和修牆照常運作。 */
export function buildGrand(mats, up) {
  const O = new Batch(), Q = new Batch(), Up = new Batch(), Co = new Batch(), In = new Batch(), Kp = new Batch(), Fr = new Batch(), B = O, t = wallTop(), z = LAY.wallZ, xo = LAY.wallOut, zB = LAY.back;
  gateTowers(O, Q, Up, up); buildWalk(B, up); buildKeep(Kp, 3, up.rooms, up); outer(B, up);
  whiteTower(Co, B); drum(Co, xo, z, LAY.cr, CORNERH, { deck: 'wood' });
  { const r = LAY.cr * .86, H = CORNERH * .92; for (const s of [-1, 1]) square(B, 'stone', [s * xo - r, s * xo + r, zB - r, zB + r], H, [s * xo, zB, r - 1.1], [[2, -9, 0]].slice(1)); } // 後方兩座方塔
  for (const s of [-1, 1]) {
    const run = (x0, z0, x1, z1, front) => { const l = Math.hypot(x1 - x0, z1 - z0), dx = (x1 - x0) / l, dz = (z1 - z0) / l, nx = -dz, nz = dx, a = Math.atan2(nx, nz); wall(B, 'stone', 'stone', x0, z0, x1, z1, 2.4, -2.6, flat(t, 'flag'), 3); if (front) return; wall(B, 'stone', 'stone', x0 + nx * .95, z0 + nz * .95, x1 + nx * .95, z1 + nz * .95, .5, t - .05, flat(t + 1.1, 'flag'), 4); const n = Math.round(l / 2); for (let i = 0; i <= n; i++) { const q = Math.min(l - .4, Math.max(.4, i * l / n)); if (q > l - .3) continue; const x = x0 + dx * q + nx * .95, c = z0 + dz * q + nz * .95; B.box('stone', x, t + 1.1, c, 1.05, .95, .54, a); B.box('flag', x, t + 2.05, c, 1.14, .1, .64, a); } };
    const xt = xo - 3.1, zt = z - 3.1, e = 2.85; s < 0 ? run(-xt, z, -LAY.gateHalf, z, 1) : run(LAY.gateHalf, z, xt, z, 1); s < 0 ? run(-xo, zB + e, -xo, zt) : run(xo, zt, xo, zB + e); s < 0 ? run(0, zB, -xo + e, zB) : run(xo - e, zB, 0, zB);
    buildHoard(B, up, s); const n = Math.round(t / .42); for (let i = 0; i < n; i++) B.box('flag', s * LAY.stairX, 0, z - 1.5 - (i + .5) * .42, 1.9, t * (1 - (i + .5) / n), .43);
    if (up.volley >= 2) { B.cyl('wood', s * xo, CORNERH, z - .7, .34, .28, 1, 10); for (let j = -2; j <= 2; j++) B.beam('log', V(s * xo, CORNERH + .8, z - .7), V(s * xo + j * .19, CORNERH + 1.8, z - .7), .035); }
  }
  if (up.stakes) for (let x = -30; x <= 30; x += 1.25) { if (Math.abs(x) < 2.6 || Math.abs(x) > 21 || [16.5, 19.5, 13.8].some(q => Math.abs(Math.abs(x) - q) < 1)) continue; for (const [q0, o] of [[14.2, 0]]) for (const q of [-1, 1]) B.beam('log', V(x + o - q * .42, -.3, q0), V(x + o + q * .42, 1.5, q0 + .35), .1, 6); }
  { tent(B, MED.x, MED.z, MED.r, 0); const f = MED.z + MED.r * 1.3; for (const s of [-1, 1]) B.beam('log', V(MED.x + s * MED.r, 0, f), V(MED.x, MED.r * 1.35, f), .06); for (const [x, q] of MED.beds) { B.box('wood', x, 0, q, 1.02, .16, 2.75); B.box('straw', x, .16, q, .94, .12, 2.65); B.box('canvas', x, .28, q + .05, .8, .03, 2.4); B.box('canvas', x, .28, q - 1.1, .7, .11, .36); } barrel(B, 13.7, 0, -17.4); }
  if (up.barracks) longhouse(B, LAY.barrX, -11.3, 4.6, 6, 3, 1.55, { k: 'stone', roof: 'roof' });
  B.cyl('rubble', 7.5, 0, -14, 1.15, 1.1, .95, 16); B.cyl('black', 7.5, .9, -14, .8, .8, .07, 14); for (const s of [-1, 1]) B.box('dark', 7.5 + s, .9, -14, .16, 1.6, .16); B.beam('log', V(6.3, 2.4, -14), V(8.7, 2.4, -14), .12); for (const [x, q] of [[-8.6, -11.2], [-7.8, -11], [8.7, -14.9]]) barrel(B, x, 0, q);
  hollow({ O, Q, Co, Kp, Fr, Up, In }, up);
  const g = B.build(mats), shell = Q.build(mats).children.slice(), extra = (q, k) => { const L = q.build(mats).children.slice(); if (L.length) g.add(...L); g[k] = L; }; extra(Up, 'high'); extra(In, 'in'); for (const m of g.in) m.userData.whole = 1; extra(Co, 'corner'); extra(Kp, 'keep'); if (shell.length) g.add(...shell); g.shell = shell; g.front = []; for (const s of [-1, 1]) if (up.live) g.add(g[s] = buildCrest(mats, s, up.scars, up.hoard)); else g.add(...buildCrest(mats, s, [], up.hoard).children); return g;
}
