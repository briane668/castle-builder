// 城門外堡的模型：木柵、石造、雙塔三級。B 是側牆和院子，F 是正面（敵人進院子時會變半透明）。
import * as T from '../lib/three.module.min.js';
import { LAY, BARB } from './layout.js';
import { ladder, barrel, slit } from './castle.js';
const V = (x, y, z) => new T.Vector3(x, y, z), h = BARB.h, W = BARB.x + .7, ZF = 10.2, GW = 1.75;

function furnish(B) { // 院子：火盆、長凳、兵器架、木桶和上牆的梯子
  B.cyl('iron', 2.5, 0, 5, .24, .36, .6, 9); B.cyl('glow', 2.5, .6, 5, .28, .05, .5, 7); B.box('wood', 2.5, 0, 6.15, 1.1, .45, .4);
  for (const z of [2, 3.2]) B.box('dark', -3.7, 0, z, .12, 1.3, .12); B.box('dark', -3.7, 1.15, 2.6, .12, .1, 1.4); for (let i = 0; i < 5; i++) B.box('dark', -3.55, 0, 2.15 + i * .24, .05, 2.3, .05, 0, 0, .09);
  barrel(B, 3.6, 0, 2.1); barrel(B, 3.7, 0, 3); B.box('wood', -3.5, 0, 7.6, .9, .7, .8, .3); B.cyl('straw', 3.4, 0, 7.7, .5, .4, .6, 9);
  for (const s of [-1, 1]) ladder(B, V(s * 3.55, 0, BARB.stair), V(s * 4.2, h + .75, BARB.stair), .32);
}
function timber(B, F) {
  const log = (C, x, z, i) => { const g = h + 1.2 + (i * 7 % 5) * .07; C.cyl('log', x, -1, z, .28, .26, g + 1, 7); C.cyl('log', x, g, z, .26, .02, .5, 7); };
  for (const s of [-1, 1]) {
    for (let i = 0, z = 1.2; z < ZF; z += .52, i++) log(B, s * W, z, i); B.box('wood', s * BARB.x, h - .16, 4.7, 1.25, .16, 8.2); B.box('dark', s * (W - .3), h + .5, 5.4, .12, .16, 9);
    for (const z of [1.4, 3.6, 7, 8.6]) { B.beam('log', V(s * 4.35, 0, z), V(s * 4.35, h - .1, z), .12, 6); B.beam('log', V(s * 4.35, h - 1, z), V(s * 5.1, h - .1, z), .07, 5); }
    for (let i = 0, x = GW + .5; x < W + .1; x += .52, i++) log(F, s * x, ZF, i); F.box('dark', s * (W + GW) / 2, h + .5, ZF - .3, W - GW, .16, .12);
    F.beam('log', V(s * (GW + .12), -1, ZF - .1), V(s * (GW + .12), h + 2.5, ZF - .1), .26, 8);
  }
  F.box('wood', 0, h - .16, 9.35, W * 2 - .3, .16, 1.35); for (const y of [.12, .5, .88]) F.box('wood', 0, h + y, ZF, GW * 2, .32, .12); F.beam('log', V(-GW - .4, h + 2.35, ZF - .1), V(GW + .4, h + 2.35, ZF - .1), .16, 7); F.box('cloth', 0, h - .2, ZF + .1, 1.1, 1.35, .05); F.box('straw', 0, h + .25, ZF + .14, .4, .4, .04);
}
function crown(C, x, z, l, a) { const n = Math.max(1, Math.round(l / 1.5)), dx = Math.cos(a), dz = -Math.sin(a); C.box('stone', x, h, z, l, .95, .42, a); C.box('flag', x, h - .28, z, l, .24, .62, a); for (let i = 0; i < n; i++) { const t = (i + .5) * l / n - l / 2; C.box('stone', x + dx * t, h + .95, z + dz * t, .8, .85, .46, a); C.box('flag', x + dx * t, h + 1.8, z + dz * t, .92, .12, .6, a); } }
function masonry(B, F, lv) {
  const zf = ZF + .15, front = lv > 2 ? 8 : 10.2;
  for (const s of [-1, 1]) {
    B.box('stone', s * BARB.x, -2, 5, 1.4, h + 1.9, 8.6); B.box('flag', s * BARB.x, h - .1, 5, 1.4, .1, 8.6); crown(B, s * (W - .12), (.9 + front) / 2, front - .9, Math.PI / 2); for (const z of [3, 6.4]) slit(B, s * (W + .02), 1.5, z, s * Math.PI / 2);
    const x1 = lv > 2 ? 3.5 : W; crown(F, s * (GW + x1) / 2, zf - .22, x1 - GW, 0); if (lv < 3) slit(F, s * 3.7, 1.5, zf, 0);
  }
  const s = new T.Shape(); s.moveTo(-W, -2); s.lineTo(-W, h - .1); s.lineTo(W, h - .1); s.lineTo(W, -2); s.lineTo(GW, -2); s.lineTo(GW, 1.55); s.absarc(0, 1.55, GW, 0, Math.PI, false); s.lineTo(-GW, -2); s.closePath();
  F.geo('stone', new T.ExtrudeGeometry(s, { depth: 1.55, bevelEnabled: false, curveSegments: 10 }), new T.Matrix4().setPosition(0, 0, zf - 1.55)); F.box('flag', 0, h - .1, zf - .8, W * 2, .1, 1.5);
  for (let i = 0; i < 9; i++) { const a = Math.PI * (i + .5) / 9; F.box('flag', Math.cos(a) * 1.98, 1.55 + Math.sin(a) * 1.98 - .25, zf + .04, .7, .5, .14, 0, 0, a - Math.PI / 2); }
  crown(F, 0, zf - .22, GW * 2, 0); for (const q of [-1, 1]) { F.box('cloth', q * 2.75, 1.2, zf + .04, .8, 2, .05); F.box('straw', q * 2.75, 2.1, zf + .08, .34, .34, .04); }
}
function turrets(F) { // 轉角小塔：和牆頂同高的平台，圓錐屋頂蓋在柱子上，看得到裡面的人
  for (const s of [-1, 1]) {
    const x = s * BARB.tx, z = BARB.tz, r = BARB.tr; F.cyl('stone', x, -2, z, r + .25, r, h + 1.9, 28); F.cyl('flag', x, h - .1, z, r, r, .1, 28); F.cyl('flag', x, h - .35, z, r + .02, r + .16, .22, 28);
    for (let i = 0; i < 12; i++) { const a = (i + .5) * Math.PI / 6, dx = Math.sin(a), dz = Math.cos(a); if (dz < -.2 && dx * s < .75 || dx * s < -.6 && dz < .75) continue; F.box('stone', x + dx * (r - .2), h, z + dz * (r - .2), r * .53, i % 2 ? .95 : 1.45, .4, a); }
    for (const a of [.8, 2.35, -2.35, -.8]) F.beam('log', V(x + Math.sin(a) * (r - .3), h, z + Math.cos(a) * (r - .3)), V(x + Math.sin(a) * (r - .3), h + 2.75, z + Math.cos(a) * (r - .3)), .1, 6);
    F.geo('roof', new T.ConeGeometry(r + .35, 2.5, 24, 1, true), new T.Matrix4().setPosition(x, h + 3.95, z)); F.beam('log', V(x, h + 5, z), V(x, h + 7, z), .06, 5); F.quad('cloth', V(x, h + 6.9, z), V(x + 1.5, h + 6.6, z + .1), V(x + 1.5, h + 6.1, z + .1), V(x, h + 5.9, z), V(0, 0, 1), [[0, 1], [1, 1], [1, 0], [0, 0]]); slit(F, x + s * .3 * r, 1.4, z + r * .97, s * .3); slit(F, x + s * (r + .06), 1.4, z, s * Math.PI / 2);
  }
  const zf = ZF + .15; for (const q of [-1.5, -.5, .5, 1.5]) for (let i = 0; i < 3; i++) F.box('flag', q, h - .5 - i * .28, zf + .3 - i * .1, .24, .28, .6 - i * .2); F.box('stone', 0, h - .25, zf + .45, 3.5, 1.35, .3); for (const q of [-1.35, 0, 1.35]) F.box('flag', q, h + 1.1, zf + .45, .7, .5, .36); // 門楣上的石造突廊
}
export function buildBarbican(B, F, up) {
  const lv = up.barb; if (!lv || up.stage < 1) return; furnish(B); if (lv < 2) timber(B, F); else masonry(B, F, lv); if (lv > 2) turrets(F);
  const top = LAY.gate.roof, tower = up.stage > 1; for (const s of [-1, 1]) { // 通往城門塔的門，和樓上的出口
    const x = s * 4.6, z = tower ? .42 : .6; B.box('flag', x, h - .05, z, 1.15, 2.6, .2); B.box('black', x, h, z + .06, .8, 2.2, .16); if (lv < 2) continue; B.box('dark', x, h + 2.3, z + .4, 1.3, .1, .8);
  }
  for (const s of [-1, 1]) { const y = tower ? 11 : top; B.box('black', s * 4.55, y + .01, -1.9, .66, .03, 1); for (const q of [-1, 1]) B.box('wood', s * 4.55 + q * .38, y, -1.75, .08, .7, 1.2); B.box('wood', s * 4.55, y, -1.15, .84, .7, .08); }
}
/** 外門的一扇門板，s 是左右。 */
export function outerLeaf(B, s, lv) {
  const w = GW - .06, hi = lv > 1 ? 3.25 : 3.3; for (let i = 0; i < 4; i++) B.box('dark', -s * (i + .5) * w / 4, .05, 0, w / 4 - .03, hi - (lv > 1 ? .1 + i * 0 : i % 2 * .12), .16);
  for (const y of lv > 1 ? [.4, 1.3, 2.2, 2.9] : [.6, 2.4]) B.box(lv > 1 ? 'iron' : 'log', -s * w / 2, y, .1, w - .08, lv > 2 ? .42 : .2, .07); if (lv > 1) for (const y of [.5, 1.4, 2.3]) for (let i = 0; i < 3; i++) B.box('flag', -s * (.35 + i * .5), y, .15, .09, .09, .05);
}
