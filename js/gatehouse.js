// 城門樓的內部和強化外觀。內部平常看不到，城門樓變透明或打開剖面時才看得見。
import * as T from '../lib/three.module.min.js';
import { barrel } from './castle.js';
import { LAY } from './layout.js';
import { INNER, UPSTAIRS, HOLEX, HOLEZ } from './gate.js';
const V = (x, y, z) => new T.Vector3(x, y, z);
const rock = (B, x, y, z, r) => B.geo('rubble', new T.DodecahedronGeometry(r, 0), new T.Matrix4().setPosition(x, y + r * .8, z));

/** 絞盤：橫軸、把手和垂到閘門的鐵鍊。 */
function windlass(B, z, away) {
  const y = UPSTAIRS; for (const s of [-1, 1]) { B.box('dark', s * .75, y, z, .14, 1.15, .3); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 4; B.beam('dark', V(s * .9, y + 1 - Math.sin(a) * .5, z - Math.cos(a) * .5), V(s * .9, y + 1 + Math.sin(a) * .5, z + Math.cos(a) * .5), .035, 5); } }
  B.beam('log', V(-.95, y + 1, z), V(.95, y + 1, z), .17, 9); for (const s of [-1, 1]) { B.beam('iron', V(s * .45, y + 1, z), V(s * .45, y + 2.6, away), .035, 5); B.beam('iron', V(s * .45, y + 2.6, away), V(s * .45, y + .2, away), .035, 5); }
}
/** 樓裡的東西：樓上絞盤、石堆、火盆；樓下兩側的射擊間。 */
export function buildInside(B, up) {
  if (!up.stage) return; const y = UPSTAIRS, s2 = up.stage > 1;
  // 看穿時留下的骨架：通道兩側矮牆、樓板的梁和殺人孔的木框
  for (const s of [-1, 1]) { B.box('stone', s * 2.62, -.1, -4.05, .5, .75, 8.7); B.box('dark', s * 2.2, y - .3, -4.05, .2, .3, 8.6); if (up.gloop) for (const [w, x, z, d] of [[.3, 5.2, -4.6, 5.6], [2.4, 4.1, -1.85, .3], [2.4, 4.1, -7.35, .3]]) B.box('stone', s * x, -.1, z, w, .7, d); }
  for (const z of [-.95, -1.75, -3.34, -4.98, -6.6, -8]) B.box('dark', 0, y - .24, z, 4.4, .22, .16);
  if (up.murder) for (const s of [-1, 1]) for (const h of HOLEZ) for (const q of [-.42, .42]) B.box('wood', s * HOLEX + q, y - .1, h, .1, .12, .84);
  windlass(B, -1.35, LAY.portZ); if (up.inner) windlass(B, -5.75, INNER);
  B.cyl('iron', 1.95, y, -2.9, .2, .3, .5, 9); B.cyl('glow', 1.95, y + .5, -2.9, .24, .05, .4, 7); B.cyl('dark', 1.55, y, -3.5, .24, .24, .5, 9); // 火盆和凳子
  if (up.murder) { for (const s of [-1, 1]) { const z = s < 0 ? -3.4 : -5; for (let i = 0; i < 9; i++) rock(B, s * (2.02 - i % 3 * .12), y + (i / 3 | 0) * .3, z + (i % 3 - 1) * .42, .24); for (const h of HOLEZ) B.box('glow', s * HOLEX, 4.5, h, .7, .02, .72); } }
  for (let i = 0; i < (up.gloop || 0); i++) for (const s of [-1, 1]) { // 射擊間：箭孔、箭櫃、床
    const z = i ? -4.9 : -3.2, h = i ? .75 : 1.15; B.box('flag', s * 2.33, h - .2, z, .1, i ? 1.35 : 1.9, .8); B.box('black', s * 2.28, h, z, .08, i ? 1 : 1.5, .16); B.box('black', s * 2.28, h + .5, z, .08, .16, .5); B.box('black', s * 3.5, h, z, .06, i ? 1 : 1.5, .3);
    if (!i) { B.box('flag', s * 4.1, -.05, -4.6, 2.2, .12, 5.6); B.box('wood', s * 4.7, .05, -2.2, .5, 1, .5); for (let k = 0; k < 5; k++) B.beam('pale', V(s * 4.7 + (k - 2) * .08, .8, -2.2), V(s * 4.7 + (k - 2) * .1, 1.5, -2.2), .02, 4); B.cyl('dark', s * 4.1, .05, -2.6, .24, .24, .5, 9); }
    else { B.box('dark', s * 4.4, .05, -5.75, 1, .3, 2.7); B.box('straw', s * 4.4, .35, -5.75, .9, .1, 2.6); B.box('canvas', s * 4.4, .45, -4.7, .7, .12, .4); }
  }
  if (s2) barrel(B, -1.7, y, -7.4);
}
/** 外觀：內閘門的鐵箍拱門和火籃，通道箭孔的木造遮棚。 */
export function buildOutside(B, up) {
  const st = up.stage; if (!st) return; const zf = .55;
  if (up.inner) {
    for (const r of [2.08, 2.62]) for (let i = 0; i < 12; i++) { const a = Math.PI * (i + .5) / 12; B.box('iron', Math.cos(a) * r, 2.5 + Math.sin(a) * r - .08, zf + .16, .7 * r / 2.3, .16, .14, 0, 0, a - Math.PI / 2); }
    for (const s of [-1, 1]) { for (const y of [.5, 1.3, 2.1]) B.box('iron', s * 2.35, y, zf + .1, .7, .16, .14); const x = s * 2.72, z = zf + 1; B.beam('iron', V(x, 3.5, zf), V(x, 3.5, z), .06, 6); B.beam('iron', V(x, 2.8, zf), V(x, 3.5, z), .04, 5); B.cyl('iron', x, 3.4, z, .16, .34, .42, 8); B.cyl('glow', x, 3.8, z, .28, .04, .65, 7); }
  }
  for (let i = 0; i < (up.gloop || 0); i++) for (const s of [-1, 1]) {
    const x = s * (st > 1 ? LAY.gate.tx : up.barb ? 3.4 : 3.95), z = st > 1 ? LAY.gate.tz + LAY.gate.r - .12 : zf - .02, y = st > 1 ? (i ? 5.9 : 1.9) : (i ? 5.35 : 2.7), h = st > 1 ? 1.9 : 1.7;
    B.box('wood', x, y, z + .3, 1.5, h, .62); for (const q of [-.7, .7]) { B.box('dark', x + q, y - .1, z + .62, .15, h + .2, .12); B.beam('dark', V(x + q * .8, y - .7, z), V(x + q * .8, y, z + .5), .07, 5); } for (const q of [0, h - .12]) B.box('dark', x, y + q, z + .63, 1.5, .13, .1); B.box('black', x, y + .3, z + .63, .17, h - .55, .06); B.box('black', x, y + h * .55, z + .63, .62, .16, .06);
    B.quad('shingle', V(x - .95, y + h - .05, z + .95), V(x + .95, y + h - .05, z + .95), V(x + .95, y + h + .65, z), V(x - .95, y + h + .65, z), V(0, 1.2, 1), [[0, 0], [1.9, 0], [1.9, 1.1], [0, 1.1]]);
  }
}
