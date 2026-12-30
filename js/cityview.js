// 王城外圈的模型：外城牆、外城門、階梯牆、圓頂塔，和牆內的民房、市集、教堂。位置讀 layout.js 的 CITY。
import * as T from '../lib/three.module.min.js';
import { CITY, SIDES, spurY } from './layout.js';
import { house, barrel, ladder, hood } from './castle.js';
import { noise } from './tex.js';
import { ctowers } from './inside.js';
const V = (x, y, z) => new T.Vector3(x, y, z), { h, x: X, z: Z, back: ZB } = CITY, GW = 1.75, PIN = Math.PI, ROADZ = 0, SPURZ = 8.2;

/** 圓錐屋頂，瓦片照實際大小鋪。 */
const cone = (r, h, ...a) => { const g = new T.ConeGeometry(r, h, ...a), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * Math.round(r * 6.3), u.getY(i) * Math.hypot(r, h)); return g; };
/** 一根削尖的木樁。 */
const pile = (B, x, z, y, r = .27) => { B.cyl('log', x, -2.6, z, r * 1.08, r, y + 2.6, 6); B.cyl('log', x, y, z, r, .02, .55, 6); };
/** 木柵牆：裡面是木箱狀的走廊，外面立一排削尖的木樁，每隔一段矮一截讓人射箭。 */
function fence(B, x0, z0, x1, z1, out) {
  const l = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(-(z1 - z0), x1 - x0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, nx = Math.abs(z1 - z0) > .1 ? out : 0, nz = nx ? 0 : out, n = Math.round(l / .5);
  B.box('dark', cx, -2.6, cz, l, h + 2.45, 1.7, a); B.box('wood', cx, h - .15, cz, l, .15, 1.9, a); B.box('dark', cx + nx * .62, h + .35, cz + nz * .62, l, .16, .12, a);
  for (let i = 0; i < n; i++) { const t = (i + .5) / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t, q = noise(x * 1.7 + 40, z * 1.7 + 40); pile(B, x + nx * (.86 + q * .06), z + nz * (.86 + q * .06), h + (i % 5 < 2 ? .75 : 1.35) + q * .4); }
  for (let t = 1; t < l; t += 3.2) { const x = x0 + (x1 - x0) * t / l, z = z0 + (z1 - z0) * t / l; B.beam('log', V(x - nx * 1.7, -.2, z - nz * 1.7), V(x - nx * .9, h - .5, z - nz * .9), .13, 6); }
}
/** 木造方塔：四根粗柱、木板牆，上面是有頂的瞭望台。 */
function lookout(B, x, z, r, roof = 1, tall = 2.75) {
  const n = Math.round(r * 2 / .5); B.box('dark', x, -2.6, z, r * 2 - .16, h + 2.45, r * 2 - .16); B.box('wood', x, h - .15, z, r * 2, .15, r * 2);
  for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const q = -r + (i + .5) * r * 2 / n, y = h + .95; for (const [a, b] of [[q, s * r], [s * r, q]]) B.box(i % 3 ? 'wood' : 'dark', x + a, -2.6, z + b, a === q ? r * 2 / n - .03 : .13, y + 2.6 + (i % 2) * .05, a === q ? .13 : r * 2 / n - .03); }
  for (const s of [-1, 1]) for (const q of [-1, 1]) { const y = h + (roof ? tall : 1.5); B.cyl('log', x + s * r, -2.6, z + q * r, .23, .19, y + 2.6, 7); if (roof) B.beam('dark', V(x + s * r, y - .9, z + q * r), V(x + s * (r - .8), y, z + q * r), .07, 5); }
  if (roof) B.stand(x, z, () => hood(B, x, h + tall, z, r + .6, r * 1.25 + .5));
}
/** 木造外城門：兩座瞭望塔夾著門洞，門上是木板棧道。 */
function timberGate(B, lv) {
  for (const q of [-1, 1]) { B.box('dark', q * (GW + .72), -2.6, Z, 1.44, h + 2.45, 1.7); for (let i = 0; i < 3; i++) pile(B, q * (GW + .25 + i * .5), Z + .9, h + .8 + i % 2 * .4); B.cyl('log', q * (GW + .1), -2.6, Z + 1, .3, .27, 6.6, 7); lookout(B, q * 4.5, Z + .7, 2.05, 1, 2.9); B.box('cloth', q * 4.5, 2.3, Z + 2.86, 1, 1.9, .05); B.box('straw', q * 4.5, 3.1, Z + 2.9, .36, .36, .04); }
  B.box('dark', 0, 3.35, Z, GW * 2, h - 3.5, 1.7); B.box('wood', 0, h - .15, Z, 6.4, .15, 1.9); B.beam('log', V(-2.4, 3.45, Z + .98), V(2.4, 3.45, Z + .98), .2, 7); for (let i = 0; i < 7; i++) pile2(B, -1.5 + i * .5, h - .9, Z + .92, h + .85 + i % 2 * .35);
}
const pile2 = (B, x, y0, z, y) => { B.cyl('log', x, y0, z, .25, .25, y - y0, 6); B.cyl('log', x, y, z, .25, .02, .5, 6); };
/** 一段牆頂的矮牆和垛口，中心線在 (x, z)，沿著角度 a 排 l 長。 */
function crown(B, x, z, l, a, y = h) { const n = Math.max(1, Math.round(l / 2)), dx = Math.cos(a), dz = -Math.sin(a); B.box('stone', x, y, z, l, 1.05, .5, a); B.box('flag', x, y - .35, z, l, .26, .74, a); for (let i = 0; i < n; i++) { const t = (i + .5) * l / n - l / 2; B.box('stone', x + dx * t, y + 1.05, z + dz * t, 1.05, .95, .56, a); B.box('flag', x + dx * t, y + 2, z + dz * t, 1.18, .13, .7, a); } }
function stoneRun(B, x0, z0, x1, z1, out) { // out 是牆外的方向，1 或 -1
  const l = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(-(z1 - z0), x1 - x0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, nx = Math.abs(z1 - z0) > .1 ? out : 0, nz = nx ? 0 : out;
  B.box('stone', cx, -2.6, cz, l, h + 2.5, 1.9, a); B.box('flag', cx, h - .1, cz, l, .1, 1.9, a); B.box('rubble', cx + nx * .3, -2.6, cz + nz * .3, l + .06, 3.1, 1.9, a); crown(B, cx + nx * .75, cz + nz * .75, l, a);
}
/** 圓塔。r 半徑、y 平台高、roof 有沒有尖頂。 */
function tower(B, x, z, r, y, roof, skip = () => false) {
  B.cyl('stone', x, -2.6, z, r + .22, r, y + 2.5, 26); B.cyl('flag', x, y - .1, z, r, r, .1, 26); B.cyl('flag', x, y - .45, z, r + .04, r + .2, .28, 26);
  if (roof) { B.cyl('stone', x, y, z, r - .06, r - .06, 3, 26); for (let i = 0; i < 6; i++) { const a = i * PIN / 3 + .5; const o = (q, d) => [x + Math.sin(a) * q, y + 1.3, z + Math.cos(a) * q]; B.holes.push([o(r + .1), o(r - .8), .28, .85, { k: 'stone' }]); } B.geo('shingle', cone(r + .5, r * 1.75, 24, 1, true), new T.Matrix4().setPosition(x, y + 2.95 + r * .875, z)); B.beam('log', V(x, y + 2.85 + r * 1.7, z), V(x, y + 4.9 + r * 1.75, z), .06, 5); }
  else for (let i = 0; i < 10; i++) { const a = (i + .5) * PIN / 5; if (skip(a)) continue; B.box('stone', x + Math.sin(a) * (r - .25), y, z + Math.cos(a) * (r - .25), r * .66, i % 2 ? 1 : 1.9, .46, a); }
}
function gatehouse(B, lv) {
  const s = new T.Shape(); s.moveTo(-3.2, -2.6); s.lineTo(-3.2, h - .1); s.lineTo(3.2, h - .1); s.lineTo(3.2, -2.6); s.lineTo(GW, -2.6); s.lineTo(GW, 1.55); s.absarc(0, 1.55, GW, 0, PIN, false); s.lineTo(-GW, -2.6); s.closePath();
  B.geo('stone', new T.ExtrudeGeometry(s, { depth: 1.9, bevelEnabled: false, curveSegments: 10 }), new T.Matrix4().setPosition(0, 0, Z - .95)); B.box('flag', 0, h - .1, Z, 6.4, .1, 1.9); crown(B, 0, Z + .75, 5.6, 0);
  for (let i = 0; i < 9; i++) { const a = PIN * (i + .5) / 9; B.box('flag', Math.cos(a) * 1.98, 1.55 + Math.sin(a) * 1.98 - .25, Z + .99, .7, .5, .14, 0, 0, a - PIN / 2); }
  for (const q of [-1, 1]) { tower(B, q * 4.5, Z + .7, 2.1, h, false, a => Math.cos(a) < -.2); B.box('cloth', q * 4.5, 2.9, Z + 2.86, 1, 1.7, .05); B.box('straw', q * 4.5, 3.6, Z + 2.9, .36, .36, .04); const H = lv > 2 ? h + 3.4 : h, D = lv > 2 ? Z + .7 : Z + 1.9; B.beam('log', V(q * 4.5, H, D), V(q * 4.5, H + 5.4, D), .07, 5); B.quad('cloth', V(q * 4.5, H + 5.3, D), V(q * 4.5 + 2.2, H + 4.9, D + .1), V(q * 4.5 + 2.2, H + 4.3, D + .1), V(q * 4.5, H + 3.9, D), V(0, 0, 1), [[0, 1], [1, 1], [1, 0], [0, 0]]); }
  if (lv) for (const q of [-1, 1]) { B.beam('iron', V(q * 2.35, 2.5, Z + 1), V(q * 2.35, 2.9, Z + 1.7), .05, 5); B.cyl('iron', q * 2.35, 2.85, Z + 1.7, .26, .16, .32, 8); B.cyl('glow', q * 2.35, 3.1, Z + 1.7, .2, .06, .4, 7); for (const y of [.35, 1.35]) B.box('iron', q * 1.86, y, Z + 1, .3, .22, .12); }
  if (lv > 1) { // 門上的外挑石棚：地板留兩個丟石頭的孔，不加屋頂才看得到石工
    const k = lv > 2 ? 'stone' : 'wood', c = lv > 2 ? 'flag' : 'dark', z0 = Z + .95, z1 = Z + 2.1; for (const [x, w] of [[-2.1, .7], [0, .9], [2.1, .7]]) B.box(c, x, h - .16, (z0 + z1) / 2, w, .16, z1 - z0); for (const [z, d] of [[z0 + .1, .3], [z1 - .1, .25]]) B.box(c, 0, h - .16, z, 4.9, .16, d);
    B.box(k, 0, h, z1, 4.9, .95, lv > 2 ? .3 : .14); for (const q of [-1, 1]) B.box(k, q * 2.42, h, (z0 + z1) / 2 + .1, .14, .95, 1.1); if (lv > 2) for (let i = 0; i < 4; i++) { B.box('stone', -1.95 + i * 1.3, h + .95, z1, .72, .6, .34); B.box('flag', -1.95 + i * 1.3, h + 1.55, z1, .82, .1, .42); } else for (let i = 0; i < 7; i++) B.box('dark', -2.3 + i * .77, h - .1, z1 + .09, .1, 1.1, .06);
    for (let i = 0; i < 4; i++) { const x = -2.25 + i * 1.5; if (lv > 2) { B.box('flag', x, h - .5, z0 + .5, .36, .36, 1); B.box('flag', x, h - .85, z0 + .25, .36, .36, .5); } else B.beam('dark', V(x, h - 1.2, z0), V(x, h - .16, z1 - .1), .08, 5); }
    for (const [x, y] of [[-.2, 0], [.2, 0], [0, .3]]) B.geo('rubble', new T.DodecahedronGeometry(.24, 0), new T.Matrix4().setPosition(x, h + .2 + y, Z + 1.3));
  }
  if (lv > 2) for (const q of [-1, 1]) { const x = q * 4.5, z = Z + .7; for (let i = 0; i < 6; i++) { const a = i * PIN / 3 + PIN / 6; B.beam('log', V(x + Math.sin(a) * 1.75, h + .9, z + Math.cos(a) * 1.75), V(x + Math.sin(a) * 1.75, h + 3.5, z + Math.cos(a) * 1.75), .09, 6); } B.cyl('dark', x, h + 3.35, z, 1.95, 1.95, .16, 20); B.geo('shingle', cone(2.5, 3.4, 24, 1, true), new T.Matrix4().setPosition(x, h + 5.1, z)); B.cyl('straw', x, h + 6.75, z, .14, .14, .3, 8); }
}
/** 外城牆的強化：垛口擋板和盾牌、石砌斜腳、牆內箭塔。 */
function ramparts(B, lv) {
  if (lv) for (const s of [-1, 1]) { const x0 = 3.1, l = X + .95 - 3.1, n = Math.round(l / 2), g = l / n; for (let i = 0; i < n; i++) { const x = s * (x0 + i * g), m = s * (x0 + (i + .5) * g), hid = Math.abs(Math.abs(x) - CITY.spur) < 2.6 || Math.abs(x) < 7 || Math.abs(x) > X - 2.4; if (!hid) { B.box('wood', x, h + 1.1, Z + 1.12, .92, .85, .07, 0, -.42); B.box('iron', x, h + 1.4, Z + 1.2, .94, .08, .07, 0, -.42); } if (i % 2 && Math.abs(Math.abs(m) - CITY.spur) > 2.6 && Math.abs(m) > 7 && Math.abs(m) < X - 2.8) { B.geo(i % 4 === 1 ? 'cloth' : 'canvas', new T.CylinderGeometry(.44, .44, .08, 14).rotateX(PIN / 2), new T.Matrix4().setPosition(m, h + .55, Z + 1.05)); B.geo('iron', new T.SphereGeometry(.13, 8, 6), new T.Matrix4().setPosition(m, h + .55, Z + 1.1)); } } }
  if (lv > 1) for (const s of [-1, 1]) for (const [a, b] of [[6.4, CITY.spur - 2.1], [CITY.spur + 2.1, X - 2.4]]) { const y = 2.6, z0 = Z + 1.2, z1 = Z + 2.65, l = b - a, P = (x, y, z) => V(s * x, y, z); B.quad('stone', P(a, -.1, z1), P(b, -.1, z1), P(b, y, z0), P(a, y, z0), V(0, .5, 1), [[0, 0], [l, 0], [l, 3], [0, 3]]); B.box('flag', s * (a + b) / 2, y - .06, z0 + .04, l, .16, .3); for (let i = 1; i < l / 3; i++) B.beam('flag', P(a + i * 3, -.1, z1), P(a + i * 3, y, z0), .16, 6); /* 石肋 */ for (const x of [a, b]) B.quad('stone', P(x, -.1, z1), P(x, -.1, z0), P(x, y, z0), P(x, y, z0), V(x === a ? -s : s, 0, 0), [[0, 0], [1.4, 0], [1.4, 2.7], [1.4, 2.7]]); }
  if (lv > 2) for (const s of [-1, 1]) { const { x: nx, y, z } = CITY.nest, x = s * nx, w = 1.25; for (const a of [-w, w]) for (const b of [-w, w]) B.beam('log', V(x + a * 1.15, 0, z + b * 1.05), V(x + a, y + 1.1, z + b), .13, 6); for (const b of [-w, w]) { B.beam('dark', V(x - w * 1.1, 1, z + b), V(x + w, y - .8, z + b), .07, 5); B.beam('dark', V(x + w * 1.1, 1, z + b), V(x - w, y - .8, z + b), .07, 5); }
    B.box('wood', x, y - .18, z, 2.9, .18, 2.9); for (const q of [-1, 1]) { B.box('wood', x, y + .1, z + q * 1.38, 2.9, .8, .1); B.box('wood', x + q * 1.38, y + .1, z, .1, .8, 2.7); } B.box('cloth', x, y - .35, z + 1.46, 1.1, 1.1, .05); ladder(B, V(x + s * .5, 0, z - 2.2), V(x + s * .5, y + .5, z - 1.45), .32); B.beam('log', V(x - 1.3, y + 1, z - 1.3), V(x - 1.3, y + 3.6, z - 1.3), .06, 5); B.quad('cloth', V(x - 1.3, y + 3.5, z - 1.3), V(x + .3, y + 3.2, z - 1.2), V(x + .3, y + 2.7, z - 1.2), V(x - 1.3, y + 2.5, z - 1.3), V(0, 0, 1), [[0, 1], [1, 1], [1, 0], [0, 0]]); }
}
/** 橫過街道的一串彩旗。 */
function bunting(B, x0, z0, x1, z1, y) { const n = 9; let p = null; for (let i = 0; i <= n; i++) { const t = i / n, q = V(x0 + (x1 - x0) * t, y - Math.sin(t * PIN) * .8, z0 + (z1 - z0) * t); if (p) { B.beam('dark', p, q, .025, 4); const m = p.clone().lerp(q, .5), d = q.clone().sub(p).multiplyScalar(.36), a = m.clone().sub(d), b = m.clone().add(d), c = m.clone().add(V(0, -.62, 0)); B.quad(['red', 'canvas', 'cloth'][i % 3], a, b, c, c, V(-d.z, 0, d.x), [[0, 1], [1, 1], [.5, 0], [.5, 0]]); B.quad(['red', 'canvas', 'cloth'][i % 3], a, b, c, c, V(d.z, 0, -d.x), [[0, 1], [1, 1], [.5, 0], [.5, 0]]); } p = q; } }
/** 階梯牆：從角塔一路往下走到外城牆，中間留拱門讓街道通過。 */
function spur(B, s, wood) { const K = wood ? 'dark' : 'stone', F = wood ? 'wood' : 'flag';
  const x = s * CITY.spur, n = 28, z0 = -.9, z1 = Z - .8, d = (z1 - z0) / n;
  for (let i = 0; i < n; i++) { const z = z0 + (i + .5) * d, y = spurY(z), gap = Math.abs(z - SPURZ) < 1.75, y0 = gap ? 3.1 - Math.abs(z - SPURZ) * .55 + .6 : -2.6; B.box(K, x, y0, z, 1.7, y - y0 - .08, d + .01); B.box(F, x, y - .1, z, 1.7, .1, d + .04); for (const q of [-1, 1]) { B.box(K, x + q * .8, y, z, .3, i % 2 ? .75 : 1.15, d + .01); if (i % 2 === 0) B.box(F, x + q * .8, y + 1.15, z, .42, .1, d + .05); } }
  for (const q of [-1, 1]) for (const e of [-1, 1]) B.box(F, x + q * .9, 0, SPURZ + e * 1.95, .14, 2.9, .4); wood ? lookout(B, x, Z + .7, 2.15) : tower(B, x, Z + .7, 2.2, h, false, a => Math.cos(a) < -.2 || Math.abs(Math.sin(a)) > .92);
}
function chapel(B, x, z) { // 教堂：城郊的最高點，每天敲鐘
  house(B, x, z, 5, 8.5, 5, 0, 'stone', 'shingle'); const tz = z + 5.3; B.box('stone', x, -.5, tz, 3, 10.5, 3); B.box('flag', x, 6.4, tz, 3.3, .25, 3.3); B.box('flag', x, 9.9, tz, 3.4, .3, 3.4); for (const a of [0, 1, 2, 3]) { const q = a * PIN / 2; B.box('black', x + Math.sin(q) * 1.5, 7.2, tz + Math.cos(q) * 1.5, 1, 1.9, .1, q); B.box('flag', x + Math.sin(q) * 1.53, 7, tz + Math.cos(q) * 1.53, 1.4, .18, .16, q); }
  hood(B, x, 10.2, tz, 1.9, 4.6); B.beam('iron', V(x, 15.3, tz), V(x, 16.2, tz), .1, 5); B.box('iron', x, 15.4, tz, .8, .12, .12); B.box('dark', x, 0, tz + 1.52, 1.2, 2.2, .1); B.cyl('glow', x, 3.8, tz + 1.5, .5, .5, .06, 12);
}
function stall(B, x, z, ry, k) { const c = Math.cos(ry), s = Math.sin(ry), P = (u, y, v) => V(x + u * c + v * s, y, z - u * s + v * c); for (const u of [-1.1, 1.1]) for (const v of [-.8, .8]) B.beam('log', P(u, 0, v), P(u, v > 0 ? 1.9 : 2.4, v), .05, 5); B.box('wood', x, .75, z, 2.2, .1, 1.1, ry); B.quad(k, P(-1.35, 1.85, 1.1), P(1.35, 1.85, 1.1), P(1.35, 2.5, -1), P(-1.35, 2.5, -1), V(0, 1, .3), [[0, 0], [1, 0], [1, 1], [0, 1]]); for (let i = 0; i < 4; i++) { const p = P(-.75 + i * .5, .85, 0); B.cyl(i % 2 ? 'straw' : 'red', p.x, .85, p.z, .19, .15, .24, 8); } }
/** 外圈的民居：[x, z, 寬, 長, 牆高, 轉向, 牆, 屋頂, 城下町第幾級才有]。長短、方向都不一樣，沿著小街兩旁散開。 */
const HOUSES = [[-34.2, -13.4, 3.7, 4.8, 2.4, .32, 'wood', 'thatch'], [-34.3, -22.2, 3.6, 4.7, 2.6, 1.3, 'plaster', 'thatch'], [-26.9, -16.4, 3.4, 5, 2.3, -.22, 'wood', 'thatch'], [-33.6, -29.8, 3.7, 5.2, 2.4, -.28, 'wood', 'thatch'], [-26.8, -26.2, 3.3, 5, 2.3, .1, 'plaster', 'thatch', 1],
  [-35.2, -36, 3.4, 4.6, 2.3, .5, 'wood', 'thatch'], [35.4, -35.6, 3.4, 4.8, 2.3, -.4, 'plaster', 'thatch'],
  [34, -6, 3.7, 5, 2.4, -.34, 'plaster', 'thatch'], [27, -8.2, 3.4, 4.6, 2.2, .24, 'wood', 'thatch'], [34.4, -15.8, 3.6, 4.6, 2.5, 1.25, 'wood', 'thatch'], [33.7, -25.4, 3.8, 5.6, 2.5, .3, 'plaster', 'thatch'], [27, -20.6, 3.3, 5.6, 2.3, -.1, 'wood', 'thatch', 1], [26.9, -28.4, 3.2, 4.6, 2.3, .16, 'plaster', 'thatch', 2]];
/** 有人住的屋子冒煙的位置，village.js 會畫。 */
export const hearths = lv => HOUSES.filter((q, i) => lv >= (q[8] || 0) && i % 3 !== 2).map(([x, z, w, d, y]) => [x, y + w * .55 + .3, z - d * .2, 2.1]).concat([[28.4, 5.2, 15.4, 2.4]]);
/** 屋子之間的東西：柴堆、草垛、菜畦、曬衣繩、羊欄。 */
function yardstuff(B, lv) {
  for (const [x, z, r] of [[-26.6, -10.6, 1.25], [27, -14.4, 1.3], [-27, -31.5, 1.1]]) B.stand(x, z, () => { B.cyl('straw', x, 0, z, r, r * 1.12, 1.3, 11); B.cyl('thatch', x, 1.3, z, r * 1.2, .08, 1.5, 11); });
  for (const [x, z, a] of [[-26.3, -21.2, .1], [35.4, -11.2, 1.5], [-35.4, -17.2, 1.5]]) for (let i = 0; i < 9; i++) { const q = i % 5 - (i > 4 ? 1.5 : 2), y = i > 4 ? .3 : 0; B.cyl('log', 0, 0, 0, .16, .16, 1.5, 6, new T.Matrix4().makeRotationX(PIN / 2).premultiply(new T.Matrix4().makeRotationY(a)).setPosition(x + Math.cos(a) * q * .34, y + .17, z - Math.sin(a) * q * .34)); }
  for (const [x, z] of [[34.8, -31.4], [-27.4, -35.4]]) { for (let i = 0; i < 4; i++) { B.box('soil', x - 1.8 + i * 1.2, 0, z, .8, .14, 3); for (let j = 0; j < 5; j++) B.geo('cabbage', new T.IcosahedronGeometry(.2, 0), new T.Matrix4().setPosition(x - 1.8 + i * 1.2, .24, z - 1.2 + j * .6)); } }
  for (let i = 0; i < 10; i++) { const a = i * PIN / 5 + .3, b = a + PIN / 5, P = (q, y) => V(35 + Math.sin(q) * 1.9, y, 1.2 + Math.cos(q) * 1.6); B.beam('log', P(a, 0), P(a, 1.05), .06, 5); if (i !== 7) for (const y of [.45, .85]) B.beam('log', P(a, y), P(b, y), .04, 5); }
  for (const [x, z] of [[-33, 5], [-34.6, 3.4]]) B.beam('log', V(x, 0, z), V(x, 2, z), .05, 5); B.beam('dark', V(-33, 1.9, 5), V(-34.6, 1.9, 3.4), .015, 3); for (const t of [.25, .55, .8]) B.box(t > .5 ? 'canvas' : 'cloth', -33 - 1.6 * t, 1.05, 5 - 1.6 * t, .5, .82, .03, -PIN / 4 + PIN / 2);
}
function town(B, lv) {
  B.stand(-34, -4.5, () => chapel(B, -34, -4.5));
  for (const [x, z, r, k] of [[-31, 16.4, PIN, 'red'], [-35, 14, 2, 'canvas'], [-35.2, 9.2, 1.4, 'cloth'], [-26.4, 14.4, -2, 'cloth'], [-26, 10.6, -1.5, 'red']]) stall(B, x, z, r, k);
  B.cyl('rubble', -31, 0, 11, .95, .9, .85, 14); B.cyl('black', -31, .82, 11, .66, .66, .05, 12); for (const q of [-1, 1]) B.beam('log', V(-31 + q * .85, .5, 11), V(-31 + q * .85, 2.2, 11), .07); B.beam('log', V(-32, 2.2, 11), V(-30, 2.2, 11), .09);
  for (const [x, z, w, d, y, a, k, roof, need = 0] of HOUSES) if (lv >= need) B.stand(x, z, () => house(B, x, z, w, d, y + (lv > 1 && need < 1 ? .5 : 0), a, k, roof)); for (const [x, z] of [[-34.6, -13.4], [28.6, -11.6], [35.6, -19.6], [-27.6, -21.5]]) barrel(B, x, 0, z);
  yardstuff(B, lv);
  house(B, 28.4, 15.4, 4.4, 6.4, 2.7, PIN / 2 + .14, 'wood', 'thatch'); if (lv < 3) house(B, 34.4, 13, 4, 6.4, 2.6, -.12, 'plaster', 'thatch'); else B.stand(33.7, 12, () => { house(B, 33.7, 13.4, 3.8, 8, 6.4, 0, 'stone', 'roof'); B.box('stone', 33.7, 0, 8.6, 1.9, 9.6, 1.9); B.box('flag', 33.7, 9.6, 8.6, 2.2, .2, 2.2); B.geo('shingle', cone(1.75, 3, 4, 1, true).rotateY(PIN / 4), new T.Matrix4().setPosition(33.7, 11.3, 8.6)); B.cyl('straw', 33.7, 12.7, 8.6, .16, .16, .3, 8); for (const [x, z, a] of [[33.7, 7.6, PIN], [32.7, 8.6, -PIN / 2]]) B.geo('canvas', new T.CylinderGeometry(.62, .62, .08, 16).rotateX(PIN / 2).rotateY(a), new T.Matrix4().setPosition(x, 8.4, z)); for (const z of [11, 13.4, 15.8]) { B.box('cloth', 31.7, 2.6, z, .06, 2.4, .9); B.box('glow', 31.74, 5.2, z, .06, .9, .6); } B.box('dark', 33.7, 0, 7.62, 1, 2.1, .1); }); house(B, 27.2, -1, 3.8, 5, 2.5, .1, 'wood', 'thatch'); if (lv < 3) B.box('wood', 33, 0, 8.4, 1.8, .7, 1.1, .2); if (lv < 3) B.cyl('straw', 35.4, 0, 8, .6, .5, .8, 9); barrel(B, 25.6, 0, 12.6);
  if (lv) { bunting(B, -36.9, 7, -24.5, 15.4, 5.2); bunting(B, -36.9, 15, -24.5, 6.4, 5.2); bunting(B, 24.6, 4, 36.8, 3.6, 4.6); for (const [x, z, r, k] of [[-27, 5, -1.2, 'canvas'], [-35.6, 5.6, 1.6, 'red'], [26.4, 3.1, 2.9, 'red'], [35.6, 4.8, -1.6, 'cloth']]) stall(B, x, z, r, k); for (const [x, z] of [[-29.2, 16.8], [-33.2, 16.6], [-36.2, 11.6], [25.6, 9.4]]) { barrel(B, x, 0, z); B.box('wood', x + .8, 0, z - .1, .7, .6, .6, .4); B.cyl('straw', x + .8, .6, z - .1, .24, .18, .22, 8); } }
  for (const s of lv > 2 ? [-1, 1] : lv > 1 ? [-1] : []) { for (const z of [4.6, 18.6]) { const x = CITY.haul[s] - s; B.box('wood', x, 0, z, .7, .6, .8); for (let i = 0; i < 5; i++) B.beam('log', V(x - .2 + i * .1, .5, z), V(x - .3 + i * .15, 1.4, z + .1), .025, 4); } B.beam('log', V(CITY.haul[s], h + 2.6, Z - 1.6), V(CITY.haul[s], h, Z - .6), .07, 5); B.beam('dark', V(CITY.haul[s], h + 2.6, Z - 1.6), V(CITY.haul[s], 1, Z - 1.6), .025, 4); B.box('wood', CITY.haul[s], .7, Z - 1.6, .6, .4, .6); }
  for (const [x, z] of [[-14, -35.4], [15, -35.4]]) B.box('green', x, 0, z, 12, .3, 1.6); // 後面的菜圃
}
/** up 帶著 cgate、cwall、ctown 三項的等級。 */
export function buildCity(B, up) {
  const wood = !up.cwall, run = wood ? fence : stoneRun; // 外圈一開始是木柵，城牆升級才換成石牆
  run(B, -X - .95, Z, -3.1, Z, 1); run(B, 3.1, Z, X + .95, Z, 1); up.cgate ? gatehouse(B, up.cgate) : timberGate(B); ramparts(B, up.cwall); for (const s of [-1, 1]) { spur(B, s, wood); ladder(B, V(s * CITY.x0, 0, Z - 2.3), V(s * CITY.x0, h + .7, Z - .85), .34); const z = SIDES[1].dz[s < 0 ? 0 : 1]; ladder(B, V(s * (SIDES[1].foot - .4), 0, z), V(s * (X - .85), h + .7, z), .34); }
  run(B, -X, Z, -X, ZB, -1); run(B, X, Z, X, ROADZ + 2, 1); run(B, X, ROADZ - 2, X, ZB, 1); if (wood) { B.box('dark', X, 3.3, ROADZ, 1.7, h - 3.45, 4); B.box('wood', X, h - .15, ROADZ, 1.9, .15, 4); for (let i = 0; i < 8; i++) pile2(B, X + .86, 3.2, ROADZ - 1.75 + i * .5, h + .8 + i % 2 * .4); } else { B.box('stone', X, 3.3, ROADZ, 1.9, h - 3.4, 4); B.box('flag', X, h - .1, ROADZ, 1.9, .1, 4); crown(B, X + .75, ROADZ, 4, PIN / 2); } run(B, -X - .95, ZB, X + .95, ZB, -1);
  for (const [, x, z, r, roof] of ctowers()) if (roof) wood ? lookout(B, x, z, r - .05) : tower(B, x, z, r, h, true);
  town(B, up.ctown);
}
/** 側門和階梯牆拱門的鐵柵，白天升起，開戰放下。 */
export function sideGrille(B, w) { for (let i = 0; i <= 8; i++) B.box('dark', 0, 0, -w + i * w / 4, .12, 3.2, .12); for (const y of [.4, 1.2, 2, 2.8]) B.box('iron', 0, y, 0, .14, .12, w * 2); }
export const GRILLES = [[X, ROADZ, 2], [CITY.spur, SPURZ, 1.7], [-CITY.spur, SPURZ, 1.7]];
