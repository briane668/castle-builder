// 地形與城堡模型。城堡正面朝 +z，敵人從 +z 走過來。單位約為公尺。
import { setMoat, DEEP, bend, channel, shore, under, water, subdivide, shift, straighten, upright } from './land.js';
import { miniature, beacon } from './miniature.js';
import * as T from '../lib/three.module.min.js';
import { rand, noise } from './tex.js';
import { GRAND } from './mode.js';
import { buildGrand } from './grand.js';
import { grandLand } from './grandland.js';
import { gapW } from './scars.js';
import { toRoad } from './village.js';
import { wilds, ruined } from './wilds.js';
import { buildKeep } from './donjon.js';
import { hollow, leaf } from './hollow.js';
import { buildInside, buildOutside, buildCorner } from './gatehouse.js';
import { INNER } from './gate.js';
import { IN } from './inside.js';
import { buildBarbican, outerLeaf } from './barbican.js';
import { buildCity, sideGrille, GRILLES } from './cityview.js';
import { buildHoard } from './hoarding.js';
import { CITY, BARB, bayList, BAYW, LAY, TOWERH, CORNERH, WATCHH, MACH, SLOTS, wallTop, MED } from './layout.js';
import { RUNG } from './pose.js';

const V = (x, y, z) => new T.Vector3(x, y, z), smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** 依材質收集三角形，最後合併，減少繪製次數。 */
export class Batch {
  constructor() { this.m = {}; this.holes = []; }
  b(k) { return this.m[k] || (this.m[k] = { p: [], n: [], u: [] }); }
  quad(k, a, b, c, d, out, uv, ns) {
    const q = this.b(k), n = V(b.x - a.x, b.y - a.y, b.z - a.z).cross(V(c.x - a.x, c.y - a.y, c.z - a.z)); if (n.lengthSq() < 1e-9) n.set(d.x - a.x, d.y - a.y, d.z - a.z).cross(V(c.x - a.x, c.y - a.y, c.z - a.z)).negate(); n.normalize();
    let P = [a, b, c, d], N = ns || [n, n, n, n], U = uv; if (n.dot(out) < 0) { P = [a, d, c, b]; U = [uv[0], uv[3], uv[2], uv[1]]; n.negate(); if (ns) N = [ns[0], ns[3], ns[2], ns[1]]; }
    for (const i of [0, 1, 2, 0, 2, 3]) { q.p.push(P[i].x, P[i].y, P[i].z); q.n.push(N[i].x, N[i].y, N[i].z); q.u.push(U[i][0], U[i][1]); }
  }
  geo(k, g, m) {
    if (m) g.applyMatrix4(m); if (g.index) g = g.toNonIndexed(); const q = this.b(k), A = g.attributes;
    for (const [s, d] of [['position', q.p], ['normal', q.n], ['uv', q.u]]) { const a = A[s].array; for (let i = 0; i < a.length; i++) d.push(a[i]); }
  }
  /** 箱子：中心 (x,z)，底面 y。UV 以公尺計。 */
  box(k, x, y, z, w, h, d, ry = 0, rx = 0, rz = 0) {
    const g = new T.BoxGeometry(w, h, d), u = g.attributes.uv, s = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]], long = (k === 'wood' || k === 'dark') ;
    for (let i = 0; i < 24; i++) { const [a, b] = s[i / 4 | 0]; let p = u.getX(i) * a + x * .37, q = u.getY(i) * b + y; if (long && a > b) [p, q] = [q, p]; u.setXY(i, p, q); }
    this.geo(k, g, new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y + h / 2, z));
  }
  cyl(k, x, y, z, r0, r1, h, n = 10, m) { const g = new T.CylinderGeometry(r1, r0, h, n), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * r0 * 6.3, u.getY(i) * h); this.geo(k, g, m || new T.Matrix4().setPosition(x, y + h / 2, z)); }
  /** 兩點間的圓木。 */
  beam(k, a, b, r, n = 7) { const d = b.clone().sub(a), l = d.length(); this.cyl(k, 0, 0, 0, r, r, l, n, new T.Matrix4().compose(a.clone().add(b).multiplyScalar(.5), new T.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()), V(1, 1, 1))); }
  /** fn 裡蓋的東西整棟直立：先反算好，著色器扭曲之後剛好是直的。 */
  stand(x, z, fn) {
    if (this.up) return fn(); const was = {}; for (const k in this.m) was[k] = this.m[k].p.length; this.up = 1; const r = fn(); this.up = 0; const o = shift(x, 9, z), v = V(0, 0, 0);
    for (const k in this.m) { const m = this.m[k], w = was[k] || 0; if (m.p.length > w) { const cut = subdivide({ p: m.p.splice(w), n: m.n.splice(w), u: m.u.splice(w / 3 * 2) }, 1); for (const c of 'pnu') for (const q of cut[c]) m[c].push(q); } const p = m.p; /* 先切細再扶正，長屋頂才不會中間下垂 */ for (let i = w; i < p.length; i += 3) { straighten(v.set(p[i] + o[0], p[i + 1] + o[1], p[i + 2] + o[2])); p[i] = v.x; p[i + 1] = v.y; p[i + 2] = v.z; } } return r;
  }
  build(mats) {
    const G = new T.Group();
    for (const k in this.m) { const q = subdivide(this.m[k], k === 'grit' || k === 'dirt' ? 1 : 2.6), g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(q.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(q.n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(q.u, 2)); const m = new T.Mesh(g, mats[k]); m.castShadow = k !== 'glow'; m.receiveShadow = true; G.add(m); }
    return G;
  }
}

/** 圓環牆。angle 0 朝 +z；topFn(a) 給牆頂高度，剖面就是把某些角度的牆頂壓低。 */
export function ring(B, k, kin, cx, cz, r0, r1, y0, topFn, a0 = 0, a1 = Math.PI * 2, seg = 64) {
  const P = (a, r, y) => V(cx + Math.sin(a) * r, y, cz + Math.cos(a) * r), full = a1 - a0 > 6.28;
  for (let i = 0; i < seg; i++) {
    const a = a0 + (a1 - a0) * i / seg, b = a0 + (a1 - a0) * (i + 1) / seg, ta = topFn(a), tb = topFn(b); if (ta <= y0 && tb <= y0) continue; const na = V(Math.sin(a), 0, Math.cos(a)), nb = V(Math.sin(b), 0, Math.cos(b)), mid = na.clone().add(nb);
    B.quad(k, P(a, r1, y0), P(b, r1, y0), P(b, r1, tb), P(a, r1, ta), mid, [[a * r1, y0], [b * r1, y0], [b * r1, tb], [a * r1, ta]], [na, nb, nb, na]);
    const ma = na.clone().negate(), mb = nb.clone().negate();
    B.quad(kin, P(a, r0, y0), P(b, r0, y0), P(b, r0, tb), P(a, r0, ta), mid.negate(), [[a * r0, y0], [b * r0, y0], [b * r0, tb], [a * r0, ta]], [ma, mb, mb, ma]);
    B.quad('rubble', P(a, r0, ta), P(b, r0, tb), P(b, r1, tb), P(a, r1, ta), V(0, 1, 0), [[a * r0 + ta, r0], [b * r0 + tb, r0], [b * r0 + tb, r1], [a * r0 + ta, r1]]);
  }
  if (!full) for (const [a, s] of [[a0, -1], [a1, 1]]) { const t = topFn(a); B.quad('rubble', P(a, r0, y0), P(a, r1, y0), P(a, r1, t), P(a, r0, t), V(Math.cos(a) * s, 0, -Math.sin(a) * s), [[r0, y0], [r1, y0], [r1, t], [r0, t]]); }
}
/** 圓形樓板。 */
export function disc(B, k, cx, cz, r, y, th) {
  const n = 40, uv = p => [p.x, p.z], dn = p => V(p.x, y - th, p.z), hub = V(cx, y, cz), P = Array.from({ length: n + 1 }, (_, i) => V(cx + Math.sin(i / n * Math.PI * 2) * r, y, cz + Math.cos(i / n * Math.PI * 2) * r));
  for (let i = 0; i < n; i++) {
    const a = P[i], b = P[i + 1];
    B.quad(k, hub, a, b, hub, V(0, 1, 0), [uv(hub), uv(a), uv(b), uv(hub)]); B.quad('dark', dn(hub), dn(a), dn(b), dn(hub), V(0, -1, 0), [uv(hub), uv(a), uv(b), uv(hub)]);
    B.quad('rubble', a, b, dn(b), dn(a), a.clone().add(b).multiplyScalar(.5).sub(hub), [[i * .5, th], [i * .5 + .5, th], [i * .5 + .5, 0], [i * .5, 0]]);
  }
}
/** 直牆 p→q，外側在行進方向的右手邊（n）。 */
export function wall(B, k, kin, x0, z0, x1, z1, th, y0, topFn, step = 1) {
  const l = Math.hypot(x1 - x0, z1 - z0), dx = (x1 - x0) / l, dz = (z1 - z0) / l, n = V(-dz, 0, dx), N = Math.max(1, Math.round(l / step)), P = (s, o, y) => V(x0 + dx * s + n.x * o, y, z0 + dz * s + n.z * o), h = th / 2;
  for (let i = 0; i < N; i++) {
    const a = l * i / N, b = l * (i + 1) / N, ta = topFn(a), tb = topFn(b);
    B.quad(k, P(a, h, y0), P(b, h, y0), P(b, h, tb), P(a, h, ta), n, [[a, y0], [b, y0], [b, tb], [a, ta]]);
    B.quad(kin, P(a, -h, y0), P(b, -h, y0), P(b, -h, tb), P(a, -h, ta), n.clone().negate(), [[a, y0], [b, y0], [b, tb], [a, ta]]);
    B.quad(topFn.k || 'flag', P(a, -h, ta), P(b, -h, tb), P(b, h, tb), P(a, h, ta), V(0, 1, 0), [[a, 0], [b, 0], [b, th], [a, th]]);
  }
  for (const [s, d] of [[0, -1], [l, 1]]) { const t = topFn(s); B.quad('rubble', P(s, -h, y0), P(s, h, y0), P(s, h, t), P(s, -h, t), V(dx * d, 0, dz * d), [[0, y0], [th, y0], [th, t], [0, t]]); }
}
export const flat = (h, k) => { const f = () => h; f.k = k; return f; };

function ringMerlons(B, cx, cz, r, y, skip) { // 垛口在 30° 的倍數，人就站在那裡
  for (let i = 0; i < 12; i++) { const a = (i + .5) * Math.PI / 6; if (skip && skip(a)) continue; const w = r * .33; B.box('stone', cx + Math.sin(a) * (r - .28), y, cz + Math.cos(a) * (r - .28), w, 1.05, .6, a); B.box('flag', cx + Math.sin(a) * (r - .28), y + 1.05, cz + Math.cos(a) * (r - .28), w + .12, .14, .74, a); }
}
export function slit(B, x, y, z, a) { const dx = Math.sin(a), dz = Math.cos(a); B.box('flag', x + dx * .01, y - .15, z + dz * .01, .62, 1.9, .12, a); B.box('black', x + dx * .06, y, z + dz * .06, .16, 1.55, .1, a); B.box('black', x + dx * .06, y + .72, z + dz * .06, .44, .16, .1, a); }

export function drum(B, cx, cz, r, h, o = {}) { // 圓塔：厚牆、樓板、屋頂平台、垛口
  const ph = h + 1.1, r0 = r - 1.1;
  ring(B, 'stone', 'rplaster', cx, cz, r0, r, -2.6, () => h, 0, Math.PI * 2, 72);
  ring(B, 'stone', 'stone', cx, cz, r - .58, r + .08, h - .1, a => o.gap && Math.abs(Math.sin((a - o.gap) / 2)) < .085 ? h - .1 : ph, 0, Math.PI * 2, 72);
  ring(B, 'stone', 'stone', cx, cz, r - .1, r + .35, -2.6, a => .1 + .2 * noise(a * 4, 1), 0, Math.PI * 2, 48); // 斜腳
  ringMerlons(B, cx, cz, r + .08, ph);
  disc(B, 'wood', cx, cz, r0 + .1, .16, .1);
  disc(B, o.deck || 'flag', cx, cz, r - .5, h + .02, .36); // 比牆頂高一點，兩片石面才不會疊在一起閃爍
}
export function barrel(B, x, y, z) { B.cyl('wood', x, y, z, .36, .44, .5, 12); B.cyl('wood', x, y + .5, z, .44, .36, .5, 12); B.cyl('iron', x, y + .2, z, .425, .43, .07, 12); B.cyl('iron', x, y + .75, z, .43, .42, .07, 12); }
export function ladder(B, a, b, w = .4, k = 'log') {
  const d = b.clone().sub(a), side = V(d.z, 0, -d.x); if (side.lengthSq() < .01) side.set(1, 0, 0); side.normalize().multiplyScalar(w); const n = Math.round(d.length() / RUNG);
  B.beam(k, a.clone().add(side), b.clone().add(side), .07, 6); B.beam(k, a.clone().sub(side), b.clone().sub(side), .07, 6);
  for (let i = 1; i < n; i++) { const p = a.clone().lerp(b, i / n); B.beam(k, p.clone().add(side), p.clone().sub(side), .045, 5); }
}
export function house(B, x, z, w, d, h, ry, k = 'plaster', roof = 'roof', open = 0) {
  const M = new T.Matrix4().makeRotationY(ry).setPosition(x, 0, z), C = new Batch(), rh = w * .55;
  C.box('rubble', 0, -1.2, 0, w + .15, 1.9, d + .15); C.box(k, 0, .7, 0, w, h - .7, d);
  if (k === 'plaster') for (const sx of [-1, 1]) { for (let i = 0; i <= 3; i++) C.box('dark', sx * (w / 2 + .02), .7, -d / 2 + .1 + i * (d - .2) / 3, .12, h - .7, .2); C.box('dark', sx * (w / 2 + .02), h * .55, 0, .12, .18, d); for (const sz of [-1, 1]) { C.box('dark', sx * (w / 2 - .1), .7, sz * (d / 2 + .02), .2, h - .7, .12); } }
  for (const s of [-1, 1]) {
    C.box('dark', 0, h - .2, s * (d / 2 + .02), w, .2, .12); const f = s * d / 2;
    C.quad(k, V(-w / 2, h, f), V(w / 2, h, f), V(0, h + rh, f), V(0, h + rh, f), V(0, 0, s), [[0, 0], [w, 0], [w / 2, rh], [w / 2, rh]]);
    const e = .5, o = d / 2 + .4, ex = s * (w / 2 + e), ey = h - e * rh / (w / 2), l = Math.hypot(w / 2 + e, rh);
    C.quad(roof, V(ex, ey, -o), V(ex, ey, o), V(0, h + rh, o), V(0, h + rh, -o), V(s, 1, 0), [[0, 0], [o * 2, 0], [o * 2, l], [0, l]]); C.quad('dark', V(ex, ey - .14, -o), V(ex, ey - .14, o), V(0, h + rh - .14, o), V(0, h + rh - .14, -o), V(-s, -1, 0), [[0, 0], [o * 2, 0], [o * 2, l], [0, l]]);
  }
  C.box('dark', 0, 0, d / 2 + .06, open ? 1.6 : 1.3, open ? 2.4 : 2.3, .12); C.box('wood', w * .3, h * .5, d / 2 + .07, .7, .8, .1); for (const q of [-.2, .2]) C.box('dark', w * .3 + q, h * .5 - .03, d / 2 + .1, .08, .86, .1); // 窗板關著
  B.stand(x, z, () => { for (const q in C.m) { const a = C.m[q], g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(a.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(a.n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(a.u, 2)); B.geo(q, g, M); } });
}

/** 木造瞭望台：四腳斜撐、平台、護欄。 */
function timber(B, x, z, h, w = 1.75, rail = true) {
  for (const i of [-1, 1]) for (const j of [-1, 1]) B.beam('log', V(x + i * (w + .35), -.6, z + j * (w + .35)), V(x + i * w, h + (rail ? 1.15 : 0), z + j * w), .16);
  for (const j of [-1, 1]) { B.beam('log', V(x - w - .2, .5, z + j * (w + .2)), V(x + w, h - .5, z + j * w), .08); B.beam('log', V(x + j * (w + .2), .5, z - w - .2), V(x + j * w, h - .5, z + w), .08); }
  B.box('wood', x, h - .16, z, w * 2 + .5, .16, w * 2 + .5); if (!rail) return;
  for (const j of [-1, 1]) for (const y of [.35, .78]) { B.box('wood', x, h + y, z + j * w, w * 2 + .3, .26, .1); B.box('wood', x + j * w, h + y, z, .1, .26, w * 2 + .3); }
}
export function tent(B, x, z, r, ry) { const s = Math.sin(ry), c = Math.cos(ry), P = (u, y, v) => V(x + u * c + v * s, y, z - u * s + v * c), l = r * 1.3; for (const k of [-1, 1]) B.quad('canvas', P(k * r, 0, -l), P(k * r, 0, l), P(0, r * 1.35, l), P(0, r * 1.35, -l), V(k * c, 1, -k * s), [[0, 0], [1, 0], [1, 1], [0, 1]]); B.beam('log', P(0, r * 1.35, -l - .3), P(0, r * 1.35, l + .3), .06); }

/** 建出某一階段的城堡。up.stage 決定輪廓，其他升級加在上面。尺寸讀 LAY，要先 applyStage。 */
export function buildCastle(mats, up) {
  if (GRAND) return buildGrand(mats, up);
  const B = new Batch(), G = LAY.gate, st = up.stage, zf = .55, zb = G.back, w = 2.35, H = G.roof;
  const O = B, Q = new Batch(), Up = new Batch(), Co = new Batch(), In = new Batch(); { const B = Q; // 城門樓的外殼另外收，敵人進通道時會變半透明
  if (st >= 2) {
    drum(B, -G.tx, G.tz, G.r, TOWERH, { gap: Math.PI / 2 });
    drum(B, G.tx, G.tz, G.r, TOWERH, { gap: -Math.PI / 2 });
  }
  }
  buildWalk(B, up); if (LAY.city || !up.barb) buildBridge(B, st);
  if (miniature) {
    const [x,y,z] = beacon(st);
    for (const side of [-1,1]) {
      const a = side*x;
      B.beam('iron',V(a,y-.95,z-.85),V(a,y-.24,z),.09);
      B.cyl('iron',a,y-.41,z,.17,.38,.41,8);
      B.cyl('glow',a,y,z,.29,.028,.78,7);
      B.cyl('glow',a+.19,y,z,.15,.01,.47,5);
      B.cyl('glow',a-.19,y,z,.15,.01,.54,5);
    }
  }
  if (st === 0) {
    for (const s of [-1, 1]) { for (const z of [-3.1, -5]) B.beam('log', V(s * 2.3, -.8, z), V(s * 2.3, z > -4 ? 6 : 4.36, z), .26, 8); B.beam('log', V(s * 2.3, 2.8, -5), V(s * 1.2, 4.2, -5), .1); }
    B.box('wood', 0, 4.24, -4, 5.4, .16, 2.4); for (const y of [4.55, 4.95, 5.35]) B.box('wood', 0, y, -2.95, 5, .32, .12); B.beam('log', V(-2.6, 5.85, -3.1), V(2.6, 5.85, -3.1), .14); ladder(B, V(1.9, 0, -7), V(1.9, 5, -5.2), .35);
    B.box('cloth', 0, 4.4, -2.84, 1, 1.4, .05);
  } else {
    const B = Q, hw = st === 1 ? LAY.gateHalf : w + 1.1;
    if (st === 1) {
      for (const s of [-1, 1]) { B.box('stone', s * (w + hw) / 2, -2.6, (zf + zb) / 2, hw - w, H + 2.6, zf - zb - .8); for (const [a, b] of [[zb, -6.85], [-5.15, zf]]) B.box('stone', s * (hw - .25), H, (a + b) / 2, .5, 1.05, b - a); for (let i = 0; i < 4; i++) { if (i === 2) continue; B.box('stone', s * (hw - .25), H + 1.05, zf - .5 - i * 2.6, .56, 1, 1.1); B.box('flag', s * (hw - .25), H + 2.05, zf - .5 - i * 2.6, .7, .13, 1.2); } B.box('rubble', s * (hw - .5), -2.6, zf + .1, 1.4, 4, .5); }
      B.box('flag', 0, H - .55, (zf + zb) / 2, hw * 2 + .3, .25, zf - zb + .3);
    } else for (const s of [-1, 1]) { B.box('stone', s * (w + .6), -2.6, (zf + zb) / 2 - .1, 1.2, H + 2.6, zf - zb - .2); B.box('stone', s * 5.2, 0, zb + .45, 4.4, H - 1.5, 1); }
    const arch = (z, th, h) => {
      const s = new T.Shape(); s.moveTo(-hw, -2.6); s.lineTo(-hw, h);
      s.lineTo(hw, h); s.lineTo(hw, -2.6); s.lineTo(1.95, -2.6); s.lineTo(1.95, 2.5); s.absarc(0, 2.5, 1.95, 0, Math.PI, false); s.lineTo(-1.95, -2.6); s.closePath();
      B.geo('stone', new T.ExtrudeGeometry(s, { depth: th, bevelEnabled: false, curveSegments: 10 }), new T.Matrix4().setPosition(0, 0, z));
    };
    arch(zf - .8, .8, H); arch(zb, .8, H);
    for (let i = 0; i < 9; i++) { const a = Math.PI * (i + .5) / 9; B.box('flag', Math.cos(a) * 2.2, 2.5 + Math.sin(a) * 2.2 - .3, zf + .04, .8, .6, .16, 0, 0, a - Math.PI / 2); }
    O.box('wood', 0, -.12, (zf + zb) / 2, 4.6, .14, zf - zb - .1);
    for (let i = 0; i < 8; i++) { const z = -1.7 - i * .82; if (up.murder && (i === 1 || i === 3 || i === 5)) { for (const x of [-1.75, 0, 1.75]) B.box('flag', x, 4.55, z, x ? 1.2 : .9, .3, .82); } else B.box('flag', 0, 4.55, z, 4.7, .3, .82); }
    {
      B.box('flag', 0, H - .28, (zf + zb) / 2, st === 1 ? hw * 2 - .08 : 4.7, .3, zf - zb - .08); // 縮進牆面裡、比牆頂高一點，不和牆共用同一個平面
      B.box('stone', 0, H, zf - .25, st === 1 ? hw * 2 : 4.7, 1.1, .5);
      for (const [x, m] of st === 1 ? [[-4.95, .9], [-2.92, .95], [-.97, .95], [.97, .95], [2.92, .95], [4.95, .9]] : [[0, 1.1], [-2.15, .6], [2.15, .6]]) { B.box('stone', x, H + 1.1, zf - .25, m, 1.05, .6); B.box('flag', x, H + 2.15, zf - .25, m + .1, .13, .7); }
      if (up.murder) { // 殺人孔上方的投石間，從正面突出來
        const y = H - 2.7; B.box('wood', 0, y, zf + .55, 3.6, 1.5, 1.1); for (const s of [-1, 1]) { B.beam('log', V(s * 1.6, y - .9, zf), V(s * 1.6, y, zf + 1), .1); B.box('dark', s * 1.8, y, zf + 1.08, .16, 1.5, .1); } B.box('black', 0, y + .6, zf + 1.1, 1.6, .28, .04); B.quad('roof', V(-2.1, y + 1.4, zf + 1.5), V(2.1, y + 1.4, zf + 1.5), V(2.1, y + 2.1, zf), V(-2.1, y + 2.1, zf), V(0, 1, 1), [[0, 0], [4.2, 0], [4.2, 1.6], [0, 1.6]]);
      } else { const y = H - 3.5; B.box('cloth', 0, y, zf + .06, 1.5, 2.7, .06); B.box('straw', 0, y + 1.1, zf + .1, .24, 1.1, .05); B.box('straw', 0, y + 1.55, zf + .1, .8, .22, .05); }
    }
    B.box('stone', 0, H, zb + .25, st === 1 ? hw * 2 : 4.7, .9, .4);
    buildOutside(B, up); buildInside(O, Up, up);
  }
  if (st > 2) buildCorner(O, Up);
  const Fr = new Batch(); buildBarbican(B, Fr, up); if (up.city) buildCity(B, up);
  // 城牆
  const lv = st >= 3, h = wallTop();
  for (const s of [-1, 1]) {
    const z = LAY.wallZ, xi = LAY.gateHalf, xo = LAY.wallOut, zB = LAY.back, watch = up['watch' + (s < 0 ? 'L' : 'R')];
    const run = (x0, z0, x1, z1, front) => {
      const l = Math.hypot(x1 - x0, z1 - z0), dx = (x1 - x0) / l, dz = (z1 - z0) / l, nx = -dz, nz = dx, a = Math.atan2(nx, nz);
      if (lv) {
        wall(B, 'stone', 'stone', x0, z0, x1, z1, 2.4, -2.6, flat(h, 'flag'), 3); if (!front) wall(B, 'stone', 'stone', x0 + nx * .95, z0 + nz * .95, x1 + nx * .95, z1 + nz * .95, .5, h - .05, flat(h + 1.1, 'flag'), 4);
        wall(B, 'flag', 'flag', x0 + nx * 1.12, z0 + nz * 1.12, x1 + nx * 1.12, z1 + nz * 1.12, .3, h - .55, flat(h - .3, 'flag'), 6);
        const n = Math.round(l / 2); if (!front) for (let i = 0; i <= n; i++) { const t = Math.min(l - .4, Math.max(.4, i * l / n)); if (t > l - .3) continue; const x = x0 + dx * t + nx * .95, y = h + 1.1, q = z0 + dz * t + nz * .95; B.box('stone', x, y, q, 1.05, 1.05, .56, a); B.box('flag', x, y + 1.05, q, 1.16, .13, .7, a); }
      } else {
        const n = Math.round(l / .52), R = rand(l * 7 | 0); if (!front) for (let i = 0; i <= n; i++) { const t = l * i / n, x = x0 + dx * t + nx * .7, q = z0 + dz * t + nz * .7, g = h + 1.25 + R() * .35; B.cyl('log', x, -1.2, q, .28, .26, g + 1.2, 7); B.cyl('log', x, g, q, .26, .02, .55, 7); }
        B.box('wood', (x0 + x1) / 2 - nx * .35, h - .16, (z0 + z1) / 2 - nz * .35, l, .16, 1.7, a); for (let t = .6; t < l; t += 2.4) { B.beam('log', V(x0 + dx * t - nx * 1.05, 0, z0 + dz * t - nz * 1.05), V(x0 + dx * t - nx * 1.05, h - .1, z0 + dz * t - nz * 1.05), .12, 6); }
        if (!front) B.box('dark', (x0 + x1) / 2 + nx * .45, h + .5, (z0 + z1) / 2 + nz * .45, l, .16, .12, a);
      }
    };
    const xt = lv ? xo - 3.1 : xo, zt = lv ? z - 3.1 : z; // 石牆只接到角塔外緣，塔裡是空的房間
    s < 0 ? run(-xt, z, -xi, z, 1) : run(xi, z, xt, z, 1);
    const e = lv ? 2.85 : 0; s < 0 ? run(-xo, zB + e, -xo, zt) : run(xo, zt, xo, zB + e); s < 0 ? run(0, zB, -xo + e, zB) : run(xo - e, zB, 0, zB);
    if (lv) { drum(Co, s * xo, z, LAY.cr, CORNERH); drum(B, s * xo, zB, LAY.cr * .86, CORNERH * .92); }
    else { if (watch) timber(B, s * xo, z, WATCHH); else timber(B, s * xo, z, h, 1.2, false); timber(B, s * xo, zB, h + (st ? 2.3 : 0), 1.3, st > 0); }
    if (up.volley >= 2) {
      // 角塔外緣掛雙尾旗，旗杆旁放備用箭束。
      const y = lv ? CORNERH : WATCHH, x = s * (xo + (lv ? 2.5 : 1.65));
      B.beam('log', V(x, y, z), V(x, y + 5, z), .09);
      for (let i = 0; i < 2; i++) {
        const a = y + 4.8 - i * .85;
        B.quad(i ? 'canvas' : 'red', V(x, a, z), V(x + s * 2.6, a - .2, z + .3), V(x + s * 2.2, a - .7, z + .3), V(x, a - .65, z), V(0, 0, 1), [[0, 1], [1, 1], [1, 0], [0, 0]]);
      }
      B.cyl('wood', x, y, z - .7, .34, .28, 1, 10);
      for (let j = -2; j <= 2; j++) B.beam('log', V(x, y + .8, z - .7), V(x + j * .19, y + 1.8, z - .7), .035);
    }
    buildHoard(B, up, s);
    const sx = s * LAY.stairX, n = Math.round(h / .42); for (let i = 0; i < n; i++) B.box(lv ? 'flag' : 'wood', sx, 0, z - 1.5 - (i + .5) * .42, 1.9, h * (1 - (i + .5) / n), .43);
  }
  if (up.screen >= 2) {
    for (let x = -28; x <= 28; x += 4) {
      if (up.barb && Math.abs(x) < 9 || up.city && Math.abs(x) > 20) continue; const z = LAY.screenZ, h = .65 + up.screen * .18;
      for (const side of [-1, 1]) {
        const a = x + side * 1.35;
        for (const d of [-1, 1]) B.beam('log', V(a, 0, z - d * .85), V(a, h, z + d * .85), .13);
      }
      B.beam('log', V(x - 1.8, h / 2, z), V(x + 1.8, h / 2, z), .18);
      if (x % 8 === 0) B.box('red', x, h / 2, z, .5, .38, .39);
    }
  }
  if (up.stakes) for (let x = -30; x <= 30; x += 1.25) { if (Math.abs(x) < 2.6 || up.city && Math.abs(x) > 21 || [16.5, 19.5, 13.8].some(q => Math.abs(Math.abs(x) - q) < 1)) continue; for (const [z, o] of [[14.2, 0], [16, .4]]) for (const q of [-1, 1]) { const p = V(x + o + q * .42, 1.5, z + .35), f = V(x + o - q * .42, -.3, z); B.beam('log', f, p, .1, 6); B.geo('log', new T.ConeGeometry(.1, .4, 6), new T.Matrix4().compose(p.clone().add(p.clone().sub(f).normalize().multiplyScalar(.2)), new T.Quaternion().setFromUnitVectors(V(0, 1, 0), p.clone().sub(f).normalize()), V(1, 1, 1))); }; }
  // 內院：跟著階段從營地長成聚落
  { // 醫療帳篷：前面排著草墊，旁邊有水桶、布條和擔架
    tent(B, MED.x, MED.z, MED.r, 0); const f = MED.z + MED.r * 1.3; for (const s of [-1, 1]) { B.beam('log', V(MED.x + s * MED.r, 0, f), V(MED.x, MED.r * 1.35, f), .06); B.beam('dark', V(MED.x + s * MED.r, .9, f - .3), V(MED.x + s * (MED.r + 1), 0, f - .1), .02, 4); }
    for (const [x, z] of MED.beds) { B.box('wood', x, 0, z, 1.02, .16, 2.75); B.box('straw', x, .16, z, .94, .12, 2.65); B.box('canvas', x, .28, z + .05, .8, .03, 2.4); B.box('canvas', x, .28, z - 1.1, .7, .11, .36); }
    barrel(B, 13.7, 0, -17.4); B.box('wood', 13.6, 0, -16, .7, .55, .9, .1); for (let i = 0; i < 3; i++) B.cyl('canvas', 13.45 + i * .16, .55, -16.25 + i * .22, .07, .07, .2, 8);
  }
  if (st === 0) { house(B, LAY.keep.x, LAY.keep.z, 5.5, 8, 2.9, 0, 'wood', 'straw', 1); lodge(In); tent(B, -16.5, -16, 1.5, -.3); B.cyl('rubble', -6, 0, -17, .9, .8, .25, 9); B.cyl('glow', -6, .2, -17, .35, .05, .8, 6); }
  const Kp = new Batch(); buildKeep(Kp, st, up.rooms, up);
  if (lv0(st)) loft(B, -LAY.wallOut, LAY.back, CORNERH * .92);
  if (up.barracks) { const bx = LAY.barrX; house(B, bx, -11.3, 4.6, 6, 3.3, 1.55); B.box('dark', bx + 3.9, 0, -13.5, .12, 1.3, 2.4); for (let i = 0; i < 5; i++) B.box('dark', bx + 4.1, 0, -14.4 + i * .45, .05, 2.4, .05, 0, 0, .12); }
  ring(B, 'rubble', 'rubble', 7.5, -14, .8, 1.15, 0, () => .95, 0, Math.PI * 2, 20); disc(B, 'black', 7.5, -14, .85, .5, .1); for (const s of [-1, 1]) B.box('dark', 7.5 + s, .9, -14, .16, 1.6, .16); B.beam('log', V(6.3, 2.4, -14), V(8.7, 2.4, -14), .12);
  for (const [x, z, r] of [[10.5, -17, 1], [11.6, -16.3, .75]]) B.cyl('straw', x, 0, z, r, r * .55, r * 1.3, 10);
  for (const [x, z] of [[-8.6, -11.2], [-7.8, -11], [8.7, -14.9]]) barrel(B, x, 0, z);
  hollow({ O, Q, Co, Kp, Fr, Up, In }, up);
  const g = B.build(mats), shell = Q.build(mats).children.slice(); const front = Fr.build(mats).children.slice(); const extra = (q, k) => { const L = q.build(mats).children.slice(); if (L.length) g.add(...L); g[k] = L; }; extra(Up, 'high'); extra(In, 'in'); for (const m of g.in) m.userData.whole = 1; extra(Co, 'corner'); extra(Kp, 'keep'); if (shell.length) g.add(...shell); if (front.length) g.add(...front); g.shell = shell; g.front = front; for (const s of [-1, 1]) if (up.live) g.add(g[s] = buildCrest(mats, s, up.scars, up.hoard)); else g.add(...buildCrest(mats, s, [], up.hoard).children); return g;
}

const lv0 = st => st > 2;
/** 主堡西北角：圓塔上再加一層抹灰的方樓和高高的木瓦尖頂，全城的輪廓才有高低。 */
function loft(B, x, z, y) {
  const w = 2.75, h = 5.4, t = y + h; B.box('plaster', x, y - .4, z, w * 2, h + .4, w * 2); B.box('flag', x, y - .5, z, w * 2 + .5, .3, w * 2 + .5);
  for (const a of [-1, 1]) for (const b of [-1, 1]) B.box('dark', x + a * w, y - .2, z + b * w, .3, h + .2, .3); for (const q of [-1, 1]) { B.box('dark', x, y + 2.7, z + q * w, w * 2, .22, .16); B.box('dark', x + q * w, y + 2.7, z, .16, .22, w * 2); }
  for (const [a, u, v] of [[0, 0, 1], [Math.PI, 0, -1], [Math.PI / 2, 1, 0], [-Math.PI / 2, -1, 0]]) for (const q of [-1.1, 1.1]) { const X = x + u * (w + .04) + (v ? q : 0), Z = z + v * (w + .04) + (u ? q : 0); B.box('dark', X, y + 3.2, Z, .8, 1.25, .12, a); B.box('black', X + u * .05, y + 3.32, Z + v * .05, .5, 1, .1, a); }
  hood(B, x, t, z, w + .55, 5.6);
}
/** 四坡尖頂，底下出簷。 */
export function hood(B, x, y, z, w, h, k = 'shingle') { const P = [V(x - w, y, z - w), V(x + w, y, z - w), V(x + w, y, z + w), V(x - w, y, z + w)], t = V(x, y + h, z), l = Math.hypot(w, h); for (let i = 0; i < 4; i++) { const a = P[i], b = P[(i + 1) % 4], o = a.clone().add(b).multiplyScalar(.5).sub(V(x, y, z)), n = o.clone().setY(w * w / h * .9); B.quad(k, a, b, t, t, n, [[0, 0], [w * 2, 0], [w, l], [w, l]]); } B.quad('dark', ...P.map(p => p.clone().add(V(0, .02, 0))), V(0, -1, 0), [[0, 0], [w * 2, 0], [w * 2, w * 2], [0, w * 2]]); B.beam('dark', V(x, y + h - .3, z), V(x, y + h + .7, z), .06, 5); }

/** 領主木屋裡的東西：兩張床、火塘、桌椅。 */
function lodge(B) {
  const y = .06; for (const s of [-1, 1]) { B.box('dark', s * 1.75, y, -27.75, 1.2, .4, 2.3); B.box(s < 0 ? 'red' : 'canvas', s * 1.75, y + .4, -27.6, 1.1, .14, 1.9); B.box('canvas', s * 1.75, y + .42, -28.6, .9, .18, .4); }
  B.cyl('rubble', 0, y, -25.4, .7, .65, .22, 10); B.cyl('glow', 0, y + .2, -25.4, .32, .05, .6, 7); for (const a of [.4, 1.9, 3.3]) B.beam('log', V(Math.sin(a) * .5, y + .2, -25.4 + Math.cos(a) * .5), V(-Math.sin(a) * .15, y + .4, -25.4 - Math.cos(a) * .15), .08, 6);
  barrel(B, 2.1, y, -22.4); B.box('wood', -2.1, y, -22.5, .7, .6, 1, 0);
}
/** 正面牆頂（木樁尖或石垛），單獨成一塊，缺口和修補時只重建這塊。 */
export function buildCrest(mats, s, scars, hoard = 0) {
  const bays = bayList(hoard, LAY.stage), open = (x, w = BAYW - .1) => bays.some(b => Math.abs(b - x) < w); // 外挑棚的入口沒有牆頂
  const B = new Batch(), h = wallTop(), z = LAY.wallZ, xo = LAY.stage > 2 ? LAY.wallOut - 3.1 : LAY.wallOut, x0 = s < 0 ? -xo : LAY.gateHalf, x1 = s < 0 ? -LAY.gateHalf : xo, l = x1 - x0, L = scars.filter(g => g.x * s > 0);
  const at = x => { let b = null; for (const g of L) { const t = Math.abs(x - g.x) / gapW(g); if (t < 1 && (!b || t < b.t)) b = { g, t }; } return b; }; // 離缺口中心多遠，0～1
  const debris = k => { for (const g of L) if (g.fix < .8) { const r = rand(g.x * 97 | 0); for (let i = 0; i < 5 + g.n * 3; i++) { const q = i % 3 ? [g.x + (r() - .5) * 2.6, 0, z + 1.5 + r() * 1.3] : [g.x + (r() - .5) * 2, h, z - .2 + r() * .5], w = .13 + r() * .17; if (k === 'pale') B.box(i % 2 ? 'pale' : 'log', q[0], q[1] + .03, q[2], w * .7, .1, .5 + r() * .7, r() * 6); else B.geo('rubble', new T.DodecahedronGeometry(w, 0), new T.Matrix4().makeRotationY(r() * 6).setPosition(q[0], q[1] + w * .6, q[2])); } } };
  if (LAY.stage > 2) {
    const zc = z + .95, n = Math.round(l / .36), w = l / n; let a = null; const span = (p, q) => wall(B, 'stone', 'stone', p, zc, q, zc, .5, h - .05, flat(h + 1.1, 'flag'), 4);
    for (let i = 0; i <= n; i++) { const x = x0 + (i + .5) * w, hole = i < n && open(x), b = i < n && !hole && at(x); if (i < n && !b && !hole) { a ??= x0 + i * w; continue; } if (a !== null) { span(a, x0 + i * w); a = null; } if (!b) continue;
      const low = .08 + b.t * b.t * .75 + noise(i * 2.7, 3) * .3 - (b.g.n - 1) * .08, y = Math.max(low, Math.min(1.1, Math.floor((b.g.fix * 1.5 - b.t * .2) * 4) / 4 * 1.1)); B.box('stone', x, h - .05, zc, w + .01, Math.max(.06, low) + .05, .5); if (y > low) B.box('fresh', x, h + Math.max(.06, low), zc, w + .01, y - Math.max(.06, low), .52); else B.geo('rubble', new T.DodecahedronGeometry(.2 + noise(i, 8) * .09, 0), new T.Matrix4().makeRotationY(i).setPosition(x, h + low + .02, zc)); }
    B.box('flag', (x0 + x1) / 2, h - .55, z + 1.12, l, .25, .3);
    for (let i = 0; ; i++) { const t = Math.max(.4, i * 2 + .5); if (t > l - .3) break; const x = x0 + t, b = at(x), y = h + 1.1; if (open(x, BAYW + .45)) continue; if (b && b.g.fix < .72) { if (b.t > .75 && b.g.n < 3) B.box('stone', x + .1, y - .1, zc, .7, .45, .5, 0, 0, .16); continue; } B.box(b ? 'fresh' : 'stone', x, y, zc, 1.05, 1.05, .56); B.box('flag', x, y + 1.05, zc, 1.16, .13, .7); }
    debris('rubble');
  } else {
    const n = Math.round(l / .52), R = rand(l * 7 | 0); for (let i = 0; i <= n; i++) {
      const x = x0 + l * i / n, q = z + .7, g = h + 1.25 + R() * .35, b = at(x); if (open(x)) { B.cyl('log', x, -1.2, q, .28, .26, h + 1.02, 7); continue; } if (!b) { B.cyl('log', x, -1.2, q, .28, .26, g + 1.2, 7); B.cyl('log', x, g, q, .26, .02, .55, 7); continue; }
      const low = h + .1 + b.t * .55 + noise(i * 3.1, 5) * .4 - b.g.n * .06, done = b.g.fix > .25 + b.t * .55; B.cyl('log', x, -1.2, q, .28, .26, low + 1.2, 7);
      if (done) { B.cyl('pale', x, low, q, .27, .25, g - low, 7); B.cyl('pale', x, g, q, .25, .02, .5, 7); B.box('dark', x, low - .12, q + .26, .5, .2, .08); } else for (let k = 0; k < 4; k++) { const e = k * 1.7 + i; B.geo('pale', new T.ConeGeometry(.1, .25 + noise(i, k) * .45, 4), new T.Matrix4().makeRotationFromEuler(new T.Euler(Math.sin(e) * .25, 0, Math.cos(e) * .25)).setPosition(x + Math.cos(e) * .13, low + .16, q + Math.sin(e) * .13)); }
    }
    for (let i = 0, m = 14; i < m; i++) { const x = x0 + (i + .5) * l / m, b = at(x); if (open(x, BAYW + .3)) continue; if (!b || b.g.fix > .4) B.box(b ? 'pale' : 'dark', x, h + .5, z + .45, l / m, .16, .12); else B.box('dark', x, h + .15, z + .3, l / m * .8, .14, .11, .3, 0, .35); }
    debris('pale');
  }
  return B.build(mats);
}
/** 修牆的小鷹架，工人站在外側的平台上。 */
export function buildTrestle(mats, x) {
  const B = new Batch(), h = wallTop(), z0 = LAY.wallZ + 1.55, z1 = z0 + 1.2, y = h - .35; for (const s of [-1.5, 1.5]) for (const z of [z0, z1]) B.beam('log', V(x + s, -.6, z), V(x + s, h + 1, z), .08, 6);
  for (let k = 1.6; k < y; k += 1.9) for (const s of [-1.5, 1.5]) B.beam('log', V(x + s, k, z0), V(x + s, k, z1), .05, 5); B.beam('log', V(x - 1.5, .3, z1), V(x + 1.5, y - .3, z1), .05, 5); B.box('wood', x, y - .1, (z0 + z1) / 2, 3.5, .1, 1.3); B.beam('log', V(x - 1.5, y + 1, z1), V(x + 1.5, y + 1, z1), .05, 5); ladder(B, V(x + 1.9, 0, z1 + .5), V(x + 1.9, y + .7, z1), .28);
  const st = LAY.stage > 2; for (let i = 0; i < 6; i++) B.box(st ? 'fresh' : 'pale', x - 1.1 + (i % 3) * .4, y + (i > 2 ? .24 : 0), z1 - .3, st ? .34 : .16, .22, st ? .3 : .9); const g = B.build(mats); g.y = y; g.z = (z0 + z1) / 2; return g;
}

/** 會動的城門零件：鐵閘門、門板、城旗。 */
export function buildGate(mats, up) {
  const pk = up.port ? 'iron' : 'dark', dh = up.stage ? 4.1 : 4, g = new T.Group(), part = (f, x = 0, y = 0, z = 0) => { const B = new Batch(); f(B); const o = B.build(mats); o.position.set(x, y, z); g.add(o); return o; };
  const grille = hi => B => { for (let x = -1.8; x <= 1.81; x += .45) { B.box(pk, x, .25, 0, .16, hi - .2, .16); B.cyl('iron', x, 0, 0, .01, .1, .3, 5); } for (let y = .7; y < hi; y += .62) B.box(pk, 0, y, .02, 3.9, .15, .13); for (let x = -1.8; x <= 1.81; x += .45) for (let y = .7; y < hi; y += .62) B.box('iron', x, y + .03, .1, .08, .08, .06); }, port = part(grille(4.6), 0, 0, LAY.portZ), inner = up.inner ? part(grille(4.3), 0, 0, INNER) : null;
  const doors = [-1, 1].map(s => { const d = new T.Group(); d.position.set(s * 1.95, 0, LAY.doorZ); g.add(d); return d; });
  const setDoor = (lv, boards) => doors.forEach((d, i) => { d.children.slice().forEach(m => { d.remove(m); m.geometry.dispose(); }); const B = new Batch(); doorLeaf(B, i ? 1 : -1, up, dh, lv, boards); d.add(...B.build(mats).children); }); setDoor(0, 0);
  const F = LAY.flag; part(B => { B.cyl('rubble', F.x, 0, F.z, 1.5, 1.2, .6, 10); B.beam('log', V(F.x, .4, F.z), V(F.x, 10, F.z), .12); });
  const fg = new T.PlaneGeometry(3.4, 2, 12, 4); fg.translate(1.7, 0, 0); const flag = new T.Mesh(fg, mats.standard); flag.position.set(F.x, 8.9, F.z); flag.castShadow = true; g.add(flag);
  const outer = up.barb && up.stage ? [-1, 1].map(s => part(B => outerLeaf(B, s, up.barb), s * 1.7, 0, BARB.gate)) : [];
  const city = up.city ? [-1, 1].map(s => part(B => outerLeaf(B, s, up.cgate ? 3 : 1), s * 1.7, 0, CITY.z)) : [], grilles = up.city ? GRILLES.slice(0, GRAND ? 1 : 3).map(([x, z, w]) => part(B => sideGrille(B, w), x, 0, z)) : [];
  const kd = IN.doors.find(d => d.main), keep = kd ? [-1, 1].map(s => part(B => leaf(B, 0, 0, 0, s > 0 ? Math.PI : 0, kd.w - .01, kd.h - .06, up.kwall ? 2 : 1), kd.x + s * kd.w, up.stage ? .16 : .06, kd.z + (up.stage ? .1 : .2))) : []; // 主塔的門
  const posts = IN.doors.filter(d => d.post).map(d => ({ d, o: part(B => leaf(B, 0, 0, 0, 0, d.w * 2 - .06, d.h - .06, 1), d.x - d.w, d.y + .04, d.z + .12), shut: 0 })); // 角塔的小門
  return { g, port, inner, doors, flag, setDoor, outer, city, grilles, keep, kd, posts };
}
/** 一扇門板。lv 是破損 0～4：裂痕、斷板、破洞；boards 是釘上去的補丁。 */
function doorLeaf(B, s, up, dh, lv, boards) {
  const cx = i => -s * (.25 + i * .48), bite = (s > 0 ? [[0, 1.2, 2], [2, .6, 3], [1, 2.4, 3], [3, 0, 3]] : [[0, 1.5, 1], [1, .3, 2], [3, 2.6, 3], [2, 1.4, 3]]).filter(b => lv >= b[2]); // [第幾片, 高度, 幾級才破]
  for (let i = 0; i < 4; i++) { const h = bite.filter(b => b[0] === i).map(b => [b[1], b[1] + .75 + lv * .22]).sort((a, b) => a[0] - b[0]); let y = 0; for (const [a, b] of [...h, [dh, dh]]) { if (a - y > .05) B.box('dark', cx(i), y, 0, .45, a - y, .2); y = b; } for (const [a, b] of h) for (const [q, t] of [[a, 1], [b, -1]]) if (q > .1 && q < dh) for (let k = 0; k < 4; k++) { const v = noise(i * 5.3 + k * 2.1, q * 3 + t), L = .12 + v * v * .75; B.geo(v > .45 ? 'pale' : 'dark', new T.ConeGeometry(.05 + (k % 2) * .045, L, 4).translate(0, L / 2 - .04, 0), new T.Matrix4().makeRotationZ((t > 0 ? 0 : Math.PI) + (v - .5) * .7).setPosition(cx(i) - .17 + k * .115, q, (k % 2 - .5) * .08)); } }
  if (lv) for (let i = 0; i < 4 + lv * 2; i++) { const x = cx(i % 4) + (noise(i, 2) - .5) * .3, y = .4 + noise(i * 3.3, 7) * (dh - 1.3); if (!bite.some(b => b[0] === i % 4 && y + .8 > b[1] && y < b[1] + 1.6)) for (const f of [.105, -.105]) B.box(i % 3 ? 'black' : 'pale', x, y, f, .035, .45 + noise(i, 4) * .5, .02, 0, 0, (noise(i, 9) - .5) * .5); } // 裂痕
  for (const y of up.door > 1 ? [.05, .72, 1.39, 2.06, 2.73, 3.4] : up.door ? [.7, 2, 3.3] : []) { const bent = lv > 1 && noise(y * 9, s) > .5 ? .09 * (lv - 1) : 0; B.box('iron', -s * .95, y - bent, .12 + bent * .5, 1.88, up.door > 1 ? .62 : .24, .06, 0, 0, bent); if (up.door > 1) for (let i = 0; i < 4; i++) B.box('flag', -s * (.3 + i * .44), y + .27, .16, .09, .09, .05); }
  B.box('iron', -s * 1.7, 1.7, .16, .12, .4, .1);
  for (let i = 0; i < boards; i++) if (i % 2 === (s > 0 ? 0 : 1)) { const y = [1.5, 1.8, .7, 2.8, 2.5][i], r = [.2, -.25, -.1, .3, .12][i]; for (const f of [.17, -.15]) { B.box('pale', -s * .95, y, f, 1.75, .26, .07, 0, 0, r); for (const k of [-.7, .7]) B.box('iron', -s * .95 + k, y + .1 + k * r, f + Math.sign(f) * .04, .07, .07, .03); } }
}
export function updateGate(P, S, t, men = []) {
  P.port.visible = LAY.stage > 0 && S.portHp > 0; P.port.position.y = (1 - S.port) * 4.1; if (P.inner) { P.inner.visible = !(S.innerHp <= 0); P.inner.position.y = (1 - (S.inner || 0)) * 3.4; }
  P.doors.forEach((d, i) => { d.rotation.y = S.day ? (i ? 1 : -1) * 1.75 : S.shake > 0 ? Math.sin(t * 60) * .02 : 0; d.rotation.x = S.doorHp <= 0 ? -Math.PI / 2 * .97 : 0; if (S.doorHp <= 0) d.rotation.y = 0; });
  const open = S.day ? 1 : Math.max(0, 1 - Math.max(0, S.t - (S.t0 || 0) - 1.2)); P.outer.forEach((d, i) => { const out = S.barbHp <= 0; d.rotation.set(out ? -Math.PI / 2 * .97 : 0, out ? 0 : (i ? -1 : 1) * 1.6 * open, 0); });
  P.city.forEach((d, i) => { const out = S.cityHp <= 0; d.rotation.set(out ? -Math.PI / 2 * .97 : 0, out ? 0 : (i ? -1 : 1) * 1.6 * open, 0); }); P.grilles.forEach((o, i) => o.position.y = Math.max(open, i && S.arch ? S.arch[i === 1 ? 1 : 0] : 0) * 3.05);
  for (const p of P.posts) { const by = m => !(m.down > 0) && Math.abs(m.y - p.d.y) < 1.5 && Math.hypot(m.x - p.d.x, m.z - p.d.z) < 2.6, open = S.day || men.some(by) || (S.heroes || []).some(by); p.shut += ((open ? 0 : 1) - p.shut) * .15; p.o.rotation.y = -1.75 * (1 - p.shut); } // 自己人走近才打開
  if (P.kd) { const near = S.heroes && S.heroes.some(h => Math.hypot(h.x - P.kd.x, h.z - P.kd.z) < 3.2), shut = !S.day && !near && S.foes.some(f => !f.dead && f.zone === 'yard'); P.shut = (P.shut || 0) + ((shut ? 1 : 0) - (P.shut || 0)) * .12; P.keep.forEach((d, i) => { d.rotation.y = (i ? 1 : -1) * 1.75 * (1 - P.shut); }); } // 敵人進了內院就關上，英雄走近時打開
  const p = P.flag.geometry.attributes.position, k = Math.max(0, S.flag / 100); for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, Math.sin(x * 2.4 - t * 5) * .16 * x); } p.needsUpdate = true; P.flag.position.y = 2 + 6.9 * k;
}

// ---- 地形 ----
const sd = (x, z) => { const cx = Math.abs(x) - 22.5, cz = Math.abs(z + 17) - 12.5; return Math.hypot(Math.max(cx, 0), Math.max(cz, 0)) + Math.min(Math.max(cx, cz), 0) - 5; };
/** 家鄉那塊地是平的。1 是村子裡，0 是村外。 */
const home = (x, z) => 1 - smooth(0, 16, Math.hypot(Math.max(24 - x, x - 76, 0), Math.max(-64 - z, z - 8, 0)));
/** 王城的外城範圍：裡面是平地，沒有樹。e 是往外多留多少。 */
const town = (x, z, e = 0) => LAY.city ? 1 - smooth(e - 1, e + 5, Math.max(Math.abs(x) - CITY.x, z - CITY.z, CITY.back - z)) : 0;
export function ground(x, z) {
  const d = sd(x, z); let h = 0;
  const far = smooth(34, 90, Math.max(Math.abs(x) * 1.05, z < 0 ? -z - 8 : z - 42)); h += far * (noise(x * .028 + 5, z * .028 + 9) * 15 - 4.5) + smooth(11, 26, d) * (noise(x * .16, z * .16) - .5) * .5; return h * (1 - Math.max(home(x, z), town(x, z, 9), smooth(-18, 2, shore(x, z)) * (1 - smooth(66, 90, shore(x, z)))));
}
/** 過河的橋：木寨是木橋，石門以後換成石拱橋。 */
function buildBridge(B, st) {
  const z0 = LAY.city ? 25 : 1.2, z1 = LAY.city ? 33.4 : 9.4, w = 2.85, m = (z0 + z1) / 2, l = z1 - z0;
  for (let i = 0, n = Math.round(l / .42); i < n; i++) B.box(st ? 'flag' : 'wood', 0, -.13, z0 + (i + .5) * l / n, w * 2, .2 + (i % 3) * .012, l / n - .03);
  for (const s of [-1, 1]) {
    if (!st) { B.beam('log', V(s * w, .95, z0), V(s * w, .95, z1), .09); for (let i = 0; i < 5; i++) { const z = z0 + .5 + i * (l - 1) / 4; B.beam('log', V(s * w, -2, z), V(s * w, 1.1, z), .14); } B.beam('log', V(s * w * .8, -.3, z0), V(s * w * .8, -.3, z1), .17); }
    else { B.box('stone', s * w, -.4, m, .42, 1.2, l); B.box('flag', s * w, .8, m, .56, .12, l + .1); for (const z of [m - 1.6, m + 1.6]) { B.box('rubble', s * 1.6, -2, z, 2.9, 1.85, .9); B.cyl('rubble', s * 3.05, -2, z, .62, .5, 1.5, 8); } }
  }
}
export function buildTerrain(mats) {
  setMoat(LAY.city, LAY.barb); if (GRAND) return grandLand(mats); const G = new T.Group(), n = 230, geo = new T.PlaneGeometry(2, 2, n, n), p = geo.attributes.position, uv = geo.attributes.uv, col = new Float32Array(p.count * 3), c = new T.Color(), m = v => Math.sign(v) * (Math.abs(v) * 78 + Math.abs(v) ** 5 * 130);
  for (let i = 0; i < p.count; i++) {
    const x = m(p.getX(i)), z = m(p.getY(i)) + 6, y = ground(x, z) - under(x, z) * DEEP, d = sd(x, z), a = noise(x * .11, z * .11), b = noise(x * .5 + 7, z * .5); p.setXYZ(i, x, y, z); uv.setXY(i, x, z);
    const road = 1 - smooth(1.9, 3.8, Math.abs(x - Math.sin(Math.max(0, z - 20) * .06) * 2.4) + (b - .5) * 1.6), yard = 1 - smooth(-2, 1.4, d + b * 1.2), worn = (1 - smooth(1, LAY.city ? 4 : 7, d + a * 3)) * (LAY.city ? .55 : .75); // 牆腳被踩禿的泥地
    c.setRGB(.2 + a * .13, .29 + a * .1, .085 + b * .04); const mud = new T.Color(.33 + b * .07, .25 + b * .05, .15); c.lerp(mud, worn); if (z > -2) c.lerp(mud, road * .9); c.lerp(mud, (1 - smooth(1, 2.6, toRoad(x, z) + (b - .5) * 1.4)) * .85); if (LAY.city) { const q = Math.min(z < 8 ? Math.abs(Math.abs(x) - CITY.street) - .1 : 9, Math.hypot(x + 31, z - 11) - 4.4, z < CITY.z && z > 0 ? Math.abs(x) - 4 : 9); c.lerp(mud, Math.max(.1 * town(x, z, -4), (1 - smooth(0, 1.8, q + (b - .5) * 1.6)) * .95)); } c.lerp(new T.Color(.37 + b * .08, .31 + b * .06, .21), yard); if (miniature) {
      // 院子裡留一條通往主塔的路，兩側磨出的支路連到工坊。
      const lane = Math.min(Math.abs(x)-1.2, Math.abs(z+10), Math.abs(z+21), Math.abs(d+3));
      const lawn = smooth(.65,2.2,lane+.8*b) * smooth(1,4,-d);
      const outside = smooth(.5,3,d) * smooth(-.02,.06,c.g-c.r);
      const turf = Math.max(lawn*.86, outside);
      const grass = Math.round(a*6)/6;
      const rut = Math.abs(Math.abs(x)-1.25);
      const scar = (z>0 && rut<.5 ? .68 : 1) * (.82+.32*b);
      c.setRGB(.29+.07*b,.173+.05*b,.085+.035*b);
      c.lerp(new T.Color(.064+grass*.14,.094+grass*.165,.041+.04*b),turf).multiplyScalar(scar);
    }
    { const w = channel(x, z); if (w > .01) c.lerp(new T.Color(.12, .1, .06), Math.min(1, w * 1.6)); }
    col.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new T.BufferAttribute(col, 3)); const ix = geo.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } { const flat = p.array.slice(), v = V(0, 0, 0); for (let i = 0; i < p.count; i++) { bend(v.fromBufferAttribute(p, i)); p.setXYZ(i, v.x, v.y, v.z); } geo.computeVertexNormals(); p.array.set(flat); } // 光影照變形後的坡度算
  const mesh = new T.Mesh(geo, mats.ground); mesh.receiveShadow = true; G.add(mesh); const wet = water(); if (wet) G.add(wet); const damp = (x, z) => channel(x, z) > .03;
  const R = rand(5), M = new T.Matrix4(), Q = new T.Quaternion(), inst = (g, mat, list, sh = true, lay = false) => { const I = new T.InstancedMesh(g, mat, list.length); if (!lay) I.customDepthMaterial = upright(mat, 'STAND'); list.forEach((o, i) => { I.setMatrixAt(i, M.compose(V(o.x, o.y, o.z), Q.setFromEuler(new T.Euler(0, o.r, 0)), V(o.s, o.s * (o.h || 1), o.s))); if (o.c) I.setColorAt(i, o.c); }); I.castShadow = sh; I.receiveShadow = true; G.add(I); return I; };
  if (miniature) {
    const dice = rand(19), stones = [];
    for (let z=-25;z<21;z+=.95) for (let j=-1;j<=1;j++) {
      if (dice()<.28) continue;
      const x = j*1.16 + dice()*.38-.19; if (damp(x, z)) continue;
      stones.push({x,y:ground(x,z)+.01,z,r:dice()*.35,s:.65+dice()*.35,
        c:new T.Color().setHSL(.085,.17,.18+dice()*.16)});
    }
    inst(new T.CylinderGeometry(.53,.57,.055,7).scale(1.14,1,.79),
      new T.MeshLambertMaterial({flatShading:true}),stones,false,true);
  }
  // 草叢、石頭
  const bl = [];  for (let k = 0; k < 6; k++) { const a = k * 1.05, r = .16, x = Math.cos(a) * r, z = Math.sin(a) * r, w = .05; { const A = [x - w * Math.sin(a), 0, z + w * Math.cos(a)], B = [x + w * Math.sin(a), 0, z - w * Math.cos(a)], T3 = [x * 2.6, .42 + (k % 3) * .1, z * 2.6]; bl.push(...A, ...B, ...T3, ...B, ...A, ...T3); } }
  const gg = new T.BufferGeometry(); gg.setAttribute('position', new T.Float32BufferAttribute(bl, 3)); gg.setAttribute('normal', new T.Float32BufferAttribute(bl.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); const tufts = []; while (tufts.length < 2600) { const x = (R() - .5) * 120, z = R() * 110 - 48; if (damp(x, z) || sd(x, z) < 1.5 + noise(x * .3, z * .3) * 4 || Math.abs(x) < 3.6 || noise(x * .13, z * .13) < .38 || toRoad(x, z) < 2.4 || town(x, z, -4) > .3 && R() > .25) continue; tufts.push({ x, y: ground(x, z), z, r: R() * 6, s: .7 + R() * .9, c: new T.Color(.27 + R() * .14, .36 + R() * .12, .1) }); }
  const weeds = inst(gg, new T.MeshLambertMaterial({ side: T.FrontSide }), tufts, false);
  if (miniature) {
    // 每波結束時從原色重算，讀檔後留下車轍，重開則恢復草地。
    const color = geo.attributes.color, original = color.array.slice();
    const tracks = (x,z) => {
      if (z<1 || z>64 || Math.abs(x)>24) return 0;
      const a = noise(x*.35,z*.14);
      return (1-smooth(3,18,Math.abs(x)+a*4)) * smooth(0,5,z) * (1-smooth(38,64,z)) * (.45+a);
    };
    let last = -1;
    G.trample = wave => {
      const wear = Math.min(1,wave/9);
      if (last===wear) return;
      last=wear;
      for(let i=0;i<p.count;i++) {
        const t=Math.min(.94,wear*tracks(p.getX(i),p.getZ(i)));
        color.setXYZ(i,original[3*i]*(1-t)+.135*t,original[3*i+1]*(1-t)+.078*t,original[3*i+2]*(1-t)+.042*t);
      }
      color.needsUpdate=true;
      tufts.forEach(({x,z,s},i)=>{
        weeds.instanceMatrix.array[16*i+5]=s*Math.max(.06,1-wear*tracks(x,z)*1.6);
      });
      weeds.instanceMatrix.needsUpdate=true;
    };
  }
  const rocks = []; for (let i = 0; i < 90; i++) { const x = (R() - .5) * 110, z = R() * 95 - 40; if (damp(x, z) || sd(x, z) < 6 || Math.abs(x) < 4 || home(x, z) > .9 || town(x, z, 2) > .1) continue; rocks.push({ x, y: ground(x, z) - .1, z, r: R() * 6, s: .2 + R() ** 3 * 1.1, h: .7 }); } inst(new T.DodecahedronGeometry(1, 0), new T.MeshStandardMaterial({ color: 0x837d70, roughness: 1, flatShading: true }), rocks);
  // 樹：樹幹加幾團葉子
  const tr = [], ev = []; for (let i = 0; i < 1500 && tr.length + ev.length < 330; i++) { const x = (R() - .5) * 230, z = R() * 220 - 115, d = sd(x, z); if (damp(x, z) || ruined(x, z) || d < (miniature ? 11 : 17) || town(x, z, 4) > .1 || (Math.abs(x) < 31 && z > 0 && z < 96) || noise(x * .05 + 3, z * .05) < .42 || (home(x, z) > .6 && !(z < -57 && x < 50))) continue; (noise(x * .03, z * .03 + 40) > .5 ? ev : tr).push({ x, y: ground(x, z) - .2, z, r: R() * 6, s: .8 + R() * .7, c: new T.Color().setHSL((miniature ? .30 : .21) + R() * .07, (miniature ? .52 : .34) + R() * .1, (miniature ? .115 : .29) + R() * .1) }); }
  const blob = B => { const g = []; for (const [x, y, z, r] of B) { const q = new T.IcosahedronGeometry(r, miniature ? 0 : 2), a = q.attributes.position; for (let i = 0; i < a.count; i++) { const k = .78 + noise(a.getX(i) * 2.6 + x * 9 + 40, a.getY(i) * 2.6 + a.getZ(i) * 2.1 + 40) * .5; a.setXYZ(i, a.getX(i) * k + x, a.getY(i) * k + y, a.getZ(i) * k + z); } q.computeVertexNormals(); g.push(q); } return g; };
  const join = L => { const C = new Batch(); for (const q of L) C.geo('a', q); const a = C.m.a, g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(a.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(a.n, 3)); return g; };
  const leaf = new T.MeshStandardMaterial({ roughness: 1, flatShading: true }), bark = new T.MeshStandardMaterial({ color: 0x5b4632, roughness: 1 }), trunk = new T.CylinderGeometry(.14, .3, 3, 7); trunk.translate(0, 1.5, 0);
  inst(join(blob([[0, 4.2, 0, 1.9], [1.1, 3.5, .5, 1.3], [-1.1, 3.6, .3, 1.35], [.1, 3.4, -1.1, 1.3], [.2, 5.3, .1, 1.2]])), leaf, tr); inst(trunk, bark, [...tr, ...ev].map(o => ({ ...o, c: null })));
  const cones = [0, 1, 2, 3].map(i => { const g = new T.ConeGeometry(1.75 - i * .38, 2.3, 9); g.translate(0, 2.3 + i * 1.25, 0); return g; }); inst(join(cones), leaf, ev.map(o => ({ ...o, c: o.c.clone().offsetHSL(.06, 0, -.06) })));
  wilds({ G, inst, ground, sd, damp, home, town, channel, noise, toRoad, rand });
  return G;
}

/** 施工鷹架：升階動畫用，圍在城門四周。 */
export function buildScaffold(mats, top) {
  const B = new Batch(), X0 = LAY.gateHalf + 1.2, L = []; for (const z of [2.2, 3.4]) for (let x = -X0; x <= X0 + .1; x += X0 / 4) B.beam('log', V(x, -1, z), V(x, top + 1, z), .08, 6);
  for (let y = 2.4; y < top; y += 2.6) { B.box('wood', 0, y, 2.8, X0 * 2, .1, 1.2); B.beam('log', V(-X0, y + 1, 3.4), V(X0, y + 1, 3.4), .05, 5); for (let i = 0; i < 4; i++) L.push([-X0 * .75 + i * X0 * .5 + (y % 1), y + .1, 2.7]); }
  for (const s of [-1, 1]) { B.beam('log', V(s * X0, 0, 3.4), V(s * X0 * .5, top, 3.4), .07); ladder(B, V(s * X0 * .9, 0, 3.6), V(s * X0 * .9, top, 3.5), .3); } const g = B.build(mats); g.spots = L; return g;
}

/** 戰鬥時走得到的樓梯、機械和器具槽位。位置讀 LAY 和 MACH，要和 layout.js 的 floors() 一致。 */
export function buildWalk(B, up) {
  const st = up.stage, M = MACH, W = wallTop(), H = LAY.gate.roof;
  if (st === 0) for (const s of [-1, 1]) for (let i = 0; i < 4; i++) B.box('wood', s * (3.75 - i * .33), W + (i + 1) * .24 - .12, -4.35, .36, .12, 1.4);
  if (st === 1) for (const s of [-1, 1]) {
    const n = 12; for (let i = 0; i < n; i++) B.box('wood', s * (10.6 - (i + .5) * 5.2 / n), W + (H - W) * (i + 1) / n - .17, -5.97, 5.2 / n + .06, .14, 1.4);
    for (const z of [-6.68, -5.27]) { B.beam('log', V(s * 10.7, W - .1, z), V(s * 5.3, H - .2, z), .1); if (z < -6) { B.beam('log', V(s * 10.7, W + .95, z), V(s * 5.4, H + .95, z), .05); for (const k of [0, .33, .66, 1]) { const x = s * (10.6 - 5.1 * k), y = W + (H - W) * k; B.beam('log', V(x, 0, z), V(x, y + 1, z), .1); } } }
    B.box('wood', s * 10.9, W - .15, -5.9, .9, .15, 1.6);
  }
  const door = (x, y, s) => { B.box('flag', x, y - .02, -4.4, .5, 2.75, 1.75); }, hatch = (x, y, w) => { for (const z of [-5.12, -3.68]) { B.box('dark', x, y, z, w + .2, .1, .14); B.box('wood', x, y + .75, z, w + .2, .1, .1); for (const q of [-1, 1]) B.box('wood', x + q * w / 2, y, z, .12, .85, .12); } }; // 塔內樓梯的門和出口
  if (st > 1) for (const s of [-1, 1]) {
    door(s * 11.36, W, s); hatch(s * 9.15, TOWERH, 1.4); for (let i = 0; i < 5; i++) B.box('flag', s * (1.45 + i * .33), H, -3.6, .36, .32 * (i + 1) - .02, 1.2);
  }
  if (st > 2) for (const s of [-1, 1]) { door(s * 19.95, W, -s); hatch(s * 21.35, CORNERH, .8); }
  const D = M.door, q = st ? 2.9 : 3.4; for (const s of [-1, 1]) { B.box('wood', D.x + s * q, 0, D.z + .5, 1.3, .8, .7, s * .2); for (let i = 0; i < 4; i++) B.box('wood', D.x + s * (q - .2 + i * .16), .8 + i * .06, D.z + .5, .14, .08, 1.7, s * .2); }
  for (const id in SLOTS) if (M[id]) { const [x, y, z] = SLOTS[id].at; if (id === 'EY') B.box('rubble', x, 0, z, 3.6, .14, 4.6); const e = (up.eng || {})[id]; if (!e) { for (const s of [-1, 1]) { B.box('wood', x + s * .7, y + .02, z, .2, .16, 2.4); B.box('wood', x, y + .02, z + s * 1.1, 1.6, .14, .2); } } } // 空槽位先放木座
}
/** 弩砲會轉動的上半部，朝 +z。string 和 bolt 依上弦程度移動。 */
function buildBallista(mats) {
  const part = f => { const B = new Batch(); f(B); return B.build(mats); }, g = part(B => { B.box('wood', 0, -.12, .1, .34, .24, 2.9); B.box('dark', 0, -.3, 1.2, 1.1, .6, .26); for (const s of [-1, 1]) { B.cyl('straw', s * .42, -.36, 1.2, .13, .13, .72, 8); B.beam('dark', V(s * .42, 0, 1.2), V(s * 1.5, 0, .75), .075); B.box('iron', s * .42, .34, 1.2, .3, .06, .3); } B.beam('iron', V(-.45, -.02, -1.2), V(.45, -.02, -1.2), .05, 6); });
  g.string = [-1, 1].map(() => { const m = new T.Mesh(new T.CylinderGeometry(.025, .025, 1, 5), mats.straw); g.add(m); return m; }); g.bolt = part(B => { B.beam('log', V(0, .2, -.2), V(0, .2, 1.9), .05, 6); B.geo('iron', new T.ConeGeometry(.12, .4, 6).rotateX(Math.PI / 2).translate(0, .2, 2.05)); }); g.add(g.bolt); return g;
}
function aimBallista(g, b) {
  g.rotation.set(-b.pitch, b.yaw, 0, 'YXZ'); const z = .75 - b.load * 1.6; g.string.forEach((m, i) => { const p = V((i ? 1 : -1) * 1.5, .04, .75), q = V(0, .14, z), d = q.clone().sub(p); m.position.copy(p).add(q).multiplyScalar(.5); m.scale.y = d.length(); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); }); g.bolt.visible = b.load > .35; g.bolt.position.z = z + .2;
}
/** 投石車：木架固定，拋臂繞橫軸甩動。整台朝 +z。 */
export function buildCatapult(mats) {
  const part = f => { const B = new Batch(); f(B); return B.build(mats); }, g = part(B => { for (const s of [-1, 1]) { B.box('dark', s * .75, .1, 0, .26, .34, 3.6); B.beam('log', V(s * .75, .4, -1), V(s * .75, 2.35, .25), .11); B.beam('log', V(s * .75, .4, 1.4), V(s * .75, 2.35, .25), .11); for (const z of [-1.3, 1.3]) B.geo('wood', new T.CylinderGeometry(.42, .42, .16, 14).rotateZ(Math.PI / 2).translate(s * .98, .42, z)); } for (const z of [-1.6, 1.6]) B.box('dark', 0, .1, z, 1.7, .3, .24); B.beam('dark', V(-.95, 2.3, .25), V(.95, 2.3, .25), .16, 9); B.beam('straw', V(-.6, .5, .3), V(.6, .5, .3), .22, 10); });
  g.arm = part(B => { B.beam('log', V(0, -1, 0), V(0, 3.1, 0), .12, 8); B.cyl('dark', 0, 3.1, .12, .3, .42, .22, 10); B.box('rubble', 0, -1.7, 0, 1.1, 1, .9); for (const s of [-1, 1]) B.box('dark', s * .58, -1.75, 0, .08, 1.1, 1); }); g.arm.position.set(0, 2.3, .25); g.add(g.arm); g.rock = new T.Mesh(new T.DodecahedronGeometry(.44, 0), mats.rubble); g.rock.position.set(0, 3.45, .12); g.rock.castShadow = true; g.arm.add(g.rock); return g;
}
export function aimEngine(g, e) {
  if (e.kind === 'bal') return aimBallista(g, e); g.rotation.y = e.yaw; const back = -1.95, up = .45; g.arm.rotation.x = e.swing > .55 ? back + (up - back) * Math.min(1, (1 - e.swing) / .16) : up + (back - up) * Math.min(1, e.load * 1.3); g.rock.visible = e.load > .75; // 甩出去、慢慢拉回來
}
/** 器具模型，含固定的底座。 */
export function buildEngine(mats, e) {
  const g = new T.Group(); if (e.kind === 'bal') { const B = new Batch(); for (const [x, z] of [[-.8, -.8], [.8, -.8], [-.8, .8], [.8, .8]]) B.beam('dark', V(x, 0, z), V(0, 1.6, 0), .1); B.box('wood', 0, .3, 0, 1.7, .1, 1.7); g.add(B.build(mats)); g.head = buildBallista(mats); g.head.position.y = 1.72; } else g.head = buildCatapult(mats); g.add(g.head); g.position.set(e.x, e.y, e.z); return g;
}
