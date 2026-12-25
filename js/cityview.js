// 王城外圈的模型：外城牆、外城門、階梯牆、圓頂塔，和牆內的民房、市集、教堂。位置讀 layout.js 的 CITY。
import * as T from '../lib/three.module.min.js';
import { CITY, CORNERH, spurY } from './layout.js';
import { house, barrel, ladder, slit } from './castle.js';
const V = (x, y, z) => new T.Vector3(x, y, z), { h, x: X, z: Z, back: ZB } = CITY, GW = 1.75, PIN = Math.PI, ROADZ = 0, SPURZ = 8.2;

/** 一段牆頂的矮牆和垛口，中心線在 (x, z)，沿著角度 a 排 l 長。 */
function crown(B, x, z, l, a, y = h) { const n = Math.max(1, Math.round(l / 2)), dx = Math.cos(a), dz = -Math.sin(a); B.box('stone', x, y, z, l, 1.05, .5, a); B.box('flag', x, y - .35, z, l, .26, .74, a); for (let i = 0; i < n; i++) { const t = (i + .5) * l / n - l / 2; B.box('stone', x + dx * t, y + 1.05, z + dz * t, 1.05, .95, .56, a); B.box('flag', x + dx * t, y + 2, z + dz * t, 1.18, .13, .7, a); } }
function run(B, x0, z0, x1, z1, out) { // out 是牆外的方向，1 或 -1
  const l = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(-(z1 - z0), x1 - x0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, nx = Math.abs(z1 - z0) > .1 ? out : 0, nz = nx ? 0 : out;
  B.box('stone', cx, -2.6, cz, l, h + 2.5, 1.9, a); B.box('flag', cx, h - .1, cz, l, .1, 1.9, a); B.box('rubble', cx + nx * .3, -2.6, cz + nz * .3, l, 3.1, 1.9, a); crown(B, cx + nx * .75, cz + nz * .75, l, a);
}
/** 圓塔。r 半徑、y 平台高、roof 有沒有尖頂。 */
function tower(B, x, z, r, y, roof, skip = () => false) {
  B.cyl('stone', x, -2.6, z, r + .22, r, y + 2.5, 26); B.cyl('flag', x, y - .1, z, r, r, .1, 26); B.cyl('flag', x, y - .45, z, r + .04, r + .2, .28, 26);
  if (roof) { B.cyl('stone', x, y, z, r - .12, r - .12, 1.7, 22); for (let i = 0; i < 6; i++) { const a = i * PIN / 3 + .5; B.box('black', x + Math.sin(a) * (r - .1), y + .45, z + Math.cos(a) * (r - .1), .6, .8, .12, a); } B.geo('roof', new T.ConeGeometry(r + .5, r * 1.75, 24, 1, true), new T.Matrix4().setPosition(x, y + 1.6 + r * .875, z)); B.beam('log', V(x, y + 1.5 + r * 1.7, z), V(x, y + 3.6 + r * 1.75, z), .06, 5); }
  else for (let i = 0; i < 10; i++) { const a = (i + .5) * PIN / 5; if (skip(a)) continue; B.box('stone', x + Math.sin(a) * (r - .25), y, z + Math.cos(a) * (r - .25), r * .66, i % 2 ? 1 : 1.9, .46, a); }
}
function gatehouse(B) {
  const s = new T.Shape(); s.moveTo(-3.2, -2.6); s.lineTo(-3.2, h - .1); s.lineTo(3.2, h - .1); s.lineTo(3.2, -2.6); s.lineTo(GW, -2.6); s.lineTo(GW, 1.55); s.absarc(0, 1.55, GW, 0, PIN, false); s.lineTo(-GW, -2.6); s.closePath();
  B.geo('stone', new T.ExtrudeGeometry(s, { depth: 1.9, bevelEnabled: false, curveSegments: 10 }), new T.Matrix4().setPosition(0, 0, Z - .95)); B.box('flag', 0, h - .1, Z, 6.4, .1, 1.9); crown(B, 0, Z + .75, 5.6, 0);
  for (let i = 0; i < 9; i++) { const a = PIN * (i + .5) / 9; B.box('flag', Math.cos(a) * 1.98, 1.55 + Math.sin(a) * 1.98 - .25, Z + .99, .7, .5, .14, 0, 0, a - PIN / 2); }
  for (const q of [-1, 1]) { tower(B, q * 4.5, Z + .7, 2.1, h, false, a => Math.cos(a) < -.2); slit(B, q * 4.5, 1.5, Z + 2.85, 0); B.box('cloth', q * 4.5, 2.9, Z + 2.86, 1, 1.7, .05); B.box('straw', q * 4.5, 3.6, Z + 2.9, .36, .36, .04); B.beam('log', V(q * 4.5, h, Z + 1.9), V(q * 4.5, h + 5.4, Z + 1.9), .07, 5); B.quad('cloth', V(q * 4.5, h + 5.3, Z + 1.9), V(q * 4.5 + 2.2, h + 4.9, Z + 2), V(q * 4.5 + 2.2, h + 4.3, Z + 2), V(q * 4.5, h + 3.9, Z + 1.9), V(0, 0, 1), [[0, 1], [1, 1], [1, 0], [0, 0]]); }
}
/** 階梯牆：從角塔一路往下走到外城牆，中間留拱門讓街道通過。 */
function spur(B, s) {
  const x = s * CITY.spur, n = 28, z0 = -.9, z1 = Z - .8, d = (z1 - z0) / n;
  for (let i = 0; i < n; i++) { const z = z0 + (i + .5) * d, y = spurY(z), gap = Math.abs(z - SPURZ) < 1.75, y0 = gap ? 3.1 - Math.abs(z - SPURZ) * .55 + .6 : -2.6; B.box('stone', x, y0, z, 1.7, y - y0 - .08, d + .01); B.box('flag', x, y - .1, z, 1.7, .1, d + .01); for (const q of [-1, 1]) { B.box('stone', x + q * .8, y, z, .3, i % 2 ? .75 : 1.15, d + .01); if (i % 2 === 0) B.box('flag', x + q * .8, y + 1.15, z, .42, .1, d); } }
  for (const q of [-1, 1]) for (const e of [-1, 1]) B.box('flag', x + q * .9, 0, SPURZ + e * 1.95, .14, 2.9, .4); tower(B, x, Z + .7, 2.2, h, false, a => Math.cos(a) < -.2 || Math.abs(Math.sin(a)) > .92);
}
function chapel(B, x, z) { // 教堂：城郊的最高點，每天敲鐘
  house(B, x, z, 5, 8.5, 5, 0, 'stone', 'shingle'); const tz = z + 5.3; B.box('stone', x, -.5, tz, 3, 10.5, 3); B.box('flag', x, 6.4, tz, 3.3, .25, 3.3); B.box('flag', x, 9.9, tz, 3.4, .3, 3.4); for (const a of [0, 1, 2, 3]) { const q = a * PIN / 2; B.box('black', x + Math.sin(q) * 1.5, 7.2, tz + Math.cos(q) * 1.5, 1, 1.9, .1, q); B.box('flag', x + Math.sin(q) * 1.53, 7, tz + Math.cos(q) * 1.53, 1.4, .18, .16, q); }
  B.geo('roof', new T.ConeGeometry(2.6, 4.6, 4, 1, true).rotateY(PIN / 4), new T.Matrix4().setPosition(x, 12.5, tz)); B.beam('iron', V(x, 14.6, tz), V(x, 16.2, tz), .06, 5); B.box('iron', x, 15.4, tz, .8, .12, .12); B.box('dark', x, 0, tz + 1.52, 1.2, 2.2, .1); B.cyl('glow', x, 3.8, tz + 1.5, .5, .5, .06, 12);
}
function stall(B, x, z, ry, k) { const c = Math.cos(ry), s = Math.sin(ry), P = (u, y, v) => V(x + u * c + v * s, y, z - u * s + v * c); for (const u of [-1.1, 1.1]) for (const v of [-.8, .8]) B.beam('log', P(u, 0, v), P(u, v > 0 ? 1.9 : 2.4, v), .05, 5); B.box('wood', x, .75, z, 2.2, .1, 1.1, ry); B.quad(k, P(-1.35, 1.85, 1.1), P(1.35, 1.85, 1.1), P(1.35, 2.5, -1), P(-1.35, 2.5, -1), V(0, 1, .3), [[0, 0], [1, 0], [1, 1], [0, 1]]); for (let i = 0; i < 4; i++) { const p = P(-.75 + i * .5, .85, 0); B.cyl(i % 2 ? 'straw' : 'red', p.x, .85, p.z, .19, .15, .24, 8); } }
function town(B) {
  chapel(B, -34, -4.5);
  for (const [x, z, r, k] of [[-31, 16.4, PIN, 'red'], [-35, 14, 2, 'canvas'], [-35.2, 9.2, 1.4, 'cloth'], [-26.4, 14.4, -2, 'cloth'], [-26, 10.6, -1.5, 'red']]) stall(B, x, z, r, k);
  B.cyl('rubble', -31, 0, 11, .95, .9, .85, 14); B.cyl('black', -31, .82, 11, .66, .66, .05, 12); for (const q of [-1, 1]) B.beam('log', V(-31 + q * .85, .5, 11), V(-31 + q * .85, 2.2, 11), .07); B.beam('log', V(-32, 2.2, 11), V(-30, 2.2, 11), .09);
  for (const s of [-1, 1]) for (const [x, d] of [[26.9, 0], [34.4, 1]]) for (let i = 0; i < 4; i++) { const z = -8 - i * 7.6 - d * (s < 0 ? 5.5 : 2.2); if (z < ZB + 4.6) continue; const t = (i + d + (s > 0)) % 3; house(B, s * x, z, 3.8, 5.4 - t * .5, 3 + t * .8, 0, t === 1 ? 'stone' : 'plaster', t === 2 ? 'shingle' : t ? 'thatch' : 'roof'); if (i % 2) barrel(B, s * (d ? 32 : 29.3), 0, z + 3.2); }
  house(B, 28.6, 15.6, 5, 5.2, 4.4, PIN / 2, 'plaster', 'roof'); house(B, 34.6, 14, 3.9, 6, 3.4, 0, 'plaster', 'shingle'); house(B, 27.2, -.8, 3.8, 5, 3, 0, 'plaster', 'thatch'); B.box('wood', 33, 0, 8.4, 1.8, .7, 1.1, .2); B.cyl('straw', 35.4, 0, 8, .6, .5, .8, 9); barrel(B, 25.6, 0, 12.6);
  for (const [x, z] of [[-14, -35.4], [15, -35.4]]) B.box('green', x, 0, z, 12, .3, 1.6); // 後面的菜圃
}
export function buildCity(B) {
  run(B, -X - .95, Z, -3.1, Z, 1); run(B, 3.1, Z, X + .95, Z, 1); gatehouse(B); for (const s of [-1, 1]) { spur(B, s); ladder(B, V(s * CITY.x0, 0, Z - 2.3), V(s * CITY.x0, h + .7, Z - .85), .34); }
  run(B, -X, Z, -X, ZB, -1); run(B, X, Z, X, ROADZ + 2, 1); run(B, X, ROADZ - 2, X, ZB, 1); B.box('stone', X, 3.3, ROADZ, 1.9, h - 3.4, 4); B.box('flag', X, h - .1, ROADZ, 1.9, .1, 4); crown(B, X + .75, ROADZ, 4, PIN / 2); run(B, -X - .95, ZB, X + .95, ZB, -1);
  for (const [x, z, r, y] of [[-X, Z, 2.7, 6.4], [X, Z, 2.7, 6.4], [-X, ZB, 2.7, 6.4], [X, ZB, 2.7, 6.4], [-X, -4, 2, 6], [X + .2, ROADZ - 4.4, 1.9, 6], [X + .2, ROADZ + 4.4, 1.9, 6], [-X, -21, 2, 6], [X, -21, 2, 6], [-11, ZB, 2, 6], [11, ZB, 2, 6]]) { tower(B, x, z, r, y, true); }
  for (const x of [-32, -28, -14, -10, 10, 14, 28, 32]) slit(B, x, 1.6, Z + 1.27, 0); town(B);
}
/** 側門和階梯牆拱門的鐵柵，白天升起，開戰放下。 */
export function sideGrille(B, w) { for (let i = 0; i <= 8; i++) B.box('dark', 0, 0, -w + i * w / 4, .12, 3.2, .12); for (const y of [.4, 1.2, 2, 2.8]) B.box('iron', 0, y, 0, .14, .12, w * 2); }
export const GRILLES = [[X, ROADZ, 2], [CITY.spur, SPURZ, 1.7], [-CITY.spur, SPURZ, 1.7]];
