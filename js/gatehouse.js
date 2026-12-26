// 城門樓的內部和強化外觀。內部平常看不到，城門樓變透明或打開剖面時才看得見。
import * as T from '../lib/three.module.min.js';
import { barrel, disc, ring, ladder } from './castle.js';
import { LAY, TOWERH, CORNERH } from './layout.js';
import { IN, LEVEL, BASE } from './inside.js';
import { INNER, UPSTAIRS, HOLEX, HOLEZ, bedAt } from './gate.js';
const V = (x, y, z) => new T.Vector3(x, y, z);
const rock = (B, x, y, z, r) => B.geo('rubble', new T.DodecahedronGeometry(r, 0), new T.Matrix4().setPosition(x, y + r * .8, z));

/** 絞盤：橫軸、把手和垂到閘門的鐵鍊。 */
function windlass(B, z, away) {
  const y = UPSTAIRS; for (const s of [-1, 1]) { B.box('dark', s * .75, y, z, .14, 1.15, .3); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 4; B.beam('dark', V(s * .9, y + 1 - Math.sin(a) * .5, z - Math.cos(a) * .5), V(s * .9, y + 1 + Math.sin(a) * .5, z + Math.cos(a) * .5), .035, 5); } }
  B.beam('log', V(-.95, y + 1, z), V(.95, y + 1, z), .17, 9); for (const s of [-1, 1]) { B.beam('iron', V(s * .45, y + 1, z), V(s * .45, y + 2.6, away), .035, 5); B.beam('iron', V(s * .45, y + 2.6, away), V(s * .45, y + .2, away), .035, 5); }
}
/** 每個箭孔旁邊的箭桶，爬梯和樓上的活板門。own 挑要畫哪些。 */
function fittings(L, H, own) {
  for (const l of IN.loops) if (own(l.g)) { const B = l.y > 2 ? H : L, s = Math.sin(l.face), c = Math.cos(l.face), x = l.x + c * .75 + s * .35, z = l.z - s * .75 + c * .35; B.cyl('wood', x, l.y, z, .2, .24, .7, 9); for (let k = 0; k < 5; k++) B.beam('pale', V(x, l.y + .5, z), V(x + (k - 2) * .07, l.y + 1.25, z + (k % 2 - .5) * .12), .018, 4); }
  for (const { id, a, b, hide } of IN.lifts) if (!hide && own(IN.N[id + 'a'][3])) {
    ladder(a[1] > 2 ? H : L, V(a[0], a[1], a[2] - .3), V(b[0], b[1] + .5, b[2] - .34), .3); const B = H, y = b[1] + .03; B.box('black', b[0], y, b[2] - .3, .8, .02, .75); for (const q of [-1, 1]) B.box('wood', b[0] + q * .45, y - .03, b[2] - .3, .1, .14, .9); B.box('wood', b[0], y - .03, b[2] - .72, 1, .14, .1); B.box('dark', b[0], y - .03, b[2] - .8, .8, .75, .08, 0, -.25); }
}
/** 樓裡的東西。L 是底層，H 是樓上（城主在底層時會藏起來）。樓上絞盤、石堆、火盆；樓下兩側的射擊間。 */
export function buildInside(L, H, up, cut) {
  if (!up.stage) return; const y = UPSTAIRS, s2 = up.stage > 1, G = LAY.gate; let B = L;
  // 看穿時留下的骨架：通道兩側矮牆、樓板的梁和殺人孔的木框
  for (const s of [-1, 1]) {
    B = L; B.box('stone', s * 2.62, -.1, -4.05, .5, .75, 8.7); const [bx, bz] = bedAt(s); B.box('dark', bx, .05, bz + 1.15, 1, .3, 2.5); B.box('straw', bx, .35, bz + 1.15, .9, .1, 2.4); B.box('canvas', bx, .45, bz + 2.1, .7, .12, .4);
    if (!cut) if (s2) { for (const [q, f] of [[L, BASE], [H, LEVEL]]) { if (f === LEVEL) disc(q, 'wood', s * G.tx, G.tz, 3.45, f - .01, .14); else disc(q, 'flag', s * G.tx, G.tz, 3.45, f - .01, .1); ring(q, 'stone', 'plaster', s * G.tx, G.tz, 3.42, 3.75, f - .1, a => f + (Math.cos(a - (f === LEVEL ? -s * 1.25 : Math.PI + .28 * s)) > .93 ? 0 : .55), 0, Math.PI * 2, 48); } H.box('wood', s * 3, y - .13, -2.6, 1.9, .14, 1.15); }
    else { L.box('flag', s * 3.95, -.1, -4.1, 2.5, .11, 7.6); H.box('wood', s * 3.75, y - .13, -4.1, 2.8, .14, 7.5); for (const [q, f] of [[L, 0], [H, y]]) { q.box('stone', s * 5.25, f, -4.1, .3, .6, 7.8); q.box('stone', s * 4, f, -.3, 2.6, .6, .25); q.box('stone', s * (f ? 4 : 4.85), f, -7.9, f ? 2.6 : .7, .6, .25); } }
    B = H; B.box('dark', s * 2.2, y - .3, -4.05, .2, .3, 8.6); // 樓板的梁
  }
  B = H; for (const z of [-.95, -1.75, -3.34, -4.98, -6.6, -8]) B.box('dark', 0, y - .24, z, 4.4, .22, .16);
  const plank = (z0, z1, x0 = -2.35, x1 = 2.35) => B.box('wood', (x0 + x1) / 2, y - .07, (z0 + z1) / 2, x1 - x0, .09, z1 - z0); // 絞盤間的木地板，殺人孔的地方留洞、蓋鐵柵
  if (!up.murder) plank(-7.75, -.3); else { const E = [-.3, ...HOLEZ.flatMap(h => [h + .36, h - .36]), -7.75]; for (let i = 0; i < E.length; i += 2) plank(E[i + 1], E[i]); for (const h of HOLEZ) { plank(h - .36, h + .36, -HOLEX + .36, HOLEX - .36); for (const s of [-1, 1]) { plank(h - .36, h + .36, s > 0 ? HOLEX + .36 : -2.35, s > 0 ? 2.35 : -HOLEX - .36); for (const q of [-.18, 0, .18]) B.box('iron', s * HOLEX + q, y - .04, h, .04, .05, .74); } } }
  if (up.murder) for (const s of [-1, 1]) for (const h of HOLEZ) for (const q of [-.42, .42]) B.box('wood', s * HOLEX + q, y - .1, h, .1, .14, .84);
  windlass(B, -1.35, LAY.portZ); if (up.inner) windlass(B, -5.75, INNER);
  B.cyl('iron', 2, y, -6.9, .2, .3, .5, 9); B.cyl('glow', 2, y + .5, -6.9, .24, .05, .4, 7); B.cyl('dark', 1.35, y, -6.9, .24, .24, .5, 9); // 火盆和凳子
  if (up.murder) { for (const s of [-1, 1]) { for (let i = 0; i < 9; i++) rock(B, s * (2.05 - i % 3 * .1), y + (i / 3 | 0) * .3, -4.3 + (i % 3 - 1) * .42, .24); for (const h of HOLEZ) B.box('glow', s * HOLEX, 4.5, h, .7, .02, .72); } }
  B = L; for (let i = 0; i < (up.gloop || 0); i++) for (const s of [-1, 1]) { // 守門人的通道箭孔
    const z = i ? -4.9 : -3.2, h = i ? .75 : 1.15; B.box('flag', s * 2.33, h - .2, z, .1, i ? 1.35 : 1.9, .8); B.box('black', s * 2.28, h, z, .08, i ? 1 : 1.5, .16); B.box('black', s * 2.28, h + .5, z, .08, .16, .5);
    if (!i) { const x = s2 ? 6.2 : 4, q = s2 ? -2.2 : -2.3; B.cyl('dark', s * x, s2 ? BASE : 0, q, .24, .24, .5, 9); }
  }
  if (!cut) fittings(L, H, g => g[0] === 'n' && g[1] < '2');
}
/** 正面角塔的兩層房間。 */
export function buildCorner(L, H) {
  for (const s of [-1, 1]) for (const [B, f] of [[L, BASE], [H, LEVEL]]) { const cx = s * LAY.wallOut, cz = LAY.wallZ; disc(B, f > 2 ? 'wood' : 'flag', cx, cz, 2.6, f - .01, .12); ring(B, 'stone', 'plaster', cx, cz, 2.56, 2.85, f - .1, a => f + (f < 2 && Math.cos(a - Math.atan2(-s * 1.9, -2.6)) > .9 ? 0 : .5), 0, Math.PI * 2, 40); }
  fittings(L, H, g => g[0] === 'n' && g[1] > '1');
}
/** 外觀：內閘門的鐵箍拱門和火籃，通道箭孔的木造遮棚。 */
export function buildOutside(B, up) {
  const st = up.stage; if (!st) return; const zf = .55;
  if (up.inner) {
    for (const r of [2.08, 2.62]) for (let i = 0; i < 12; i++) { const a = Math.PI * (i + .5) / 12; B.box('iron', Math.cos(a) * r, 2.5 + Math.sin(a) * r - .08, zf + .16, .7 * r / 2.3, .16, .14, 0, 0, a - Math.PI / 2); }
    for (const s of [-1, 1]) { for (const y of [.5, 1.3, 2.1]) B.box('iron', s * 2.35, y, zf + .1, .7, .16, .14); const x = s * 2.72, z = zf + 1; B.beam('iron', V(x, 3.5, zf), V(x, 3.5, z), .06, 6); B.beam('iron', V(x, 2.8, zf), V(x, 3.5, z), .04, 5); B.cyl('iron', x, 3.4, z, .16, .34, .42, 8); B.cyl('glow', x, 3.8, z, .28, .04, .65, 7); }
  }
  for (let i = 0; i < (up.gloop || 0); i++) for (const s of [-1, 1]) {
    const x = s * (st > 1 ? LAY.gate.tx : 3.5), z = st > 1 ? LAY.gate.tz + LAY.gate.r - .12 : zf - .02, y = (i ? LEVEL : st > 1 ? BASE : 0) + .8, h = st > 1 ? 1.9 : 1.7;
    B.box('wood', x, y, z + .3, 1.5, h, .62); for (const q of [-.7, .7]) { B.box('dark', x + q, y - .1, z + .62, .15, h + .2, .12); B.beam('dark', V(x + q * .8, y - .7, z), V(x + q * .8, y, z + .5), .07, 5); } for (const q of [0, h - .12]) B.box('dark', x, y + q, z + .63, 1.5, .13, .1); B.box('black', x, y + .3, z + .63, .17, h - .55, .06); B.box('black', x, y + h * .55, z + .63, .62, .16, .06);
    B.quad('shingle', V(x - .95, y + h - .05, z + .95), V(x + .95, y + h - .05, z + .95), V(x + .95, y + h + .65, z), V(x - .95, y + h + .65, z), V(0, 1.2, 1), [[0, 0], [1.9, 0], [1.9, 1.1], [0, 1.1]]);
  }
}
