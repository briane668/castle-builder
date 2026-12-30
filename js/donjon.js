// 主塔的模型：方形石塔、外挑木桁架頂樓、陡屋頂。照一般中世紀居住塔的做法，由程式生成。
import * as T from '../lib/three.module.min.js';
import { Batch, barrel, slit } from './castle.js';
import { LAY, KEEPF, KEEPH, KEEPTOP } from './layout.js';
import { IN } from './inside.js';
import { GRAND } from './mode.js';
import { greatHall } from './grand.js';

const V = (x, y, z) => new T.Vector3(x, y, z), TH = .9;
/** 城裡的人，剖面打開時出現：[房間, x, 腳下加高, z, 面向, 動作, 兵種]。 */
const FOLK = [['armory', 1.2, 0, .4, -.6, 'idle', 'sword'], ['cellar', .9, 0, 1, 2.4, 'carry', 'archer'],
  ['feast', -1.2, 0, 1.25, Math.PI, 'sit', 'archer'], ['feast', .3, 0, 1.25, Math.PI, 'sit', 'xbow'], ['feast', -.6, 0, -1.45, 0, 'sit', 'archer'], ['feast', 1, 0, -1.45, 0, 'sit', 'archer'],
  ['council', -1.6, 0, .4, 1.7, 'idle', 'archer'], ['council', .2, 0, -1.6, .1, 'idle', 'sword'],
  ['chamber', 1.5, 0, .6, .5, 'idle', 'archer'], ['study', -.4, 0, -.9, 0, 'sit', 'archer'], ['study', 1.9, 0, .6, -1.2, 'idle', 'sword']];
export const keepFolk = rooms => { const L = Object.values(rooms); return FOLK.filter(f => L.includes(f[0])).map(([r, x, dy, z, yaw, act, kind], i) => ({ x: LAY.keep.x + x, z: LAY.keep.z + z, y: KEEPF[{ cellar: 0, armory: 0, feast: 1, council: 1 }[r] ?? 2] + dy - .02, yaw, act, mine: 1, kind, unarmed: act === 'sit' || act === 'carry' ? 1 : 0, seed: (.17 + i * .23) % 1, t: i, tier: 2 })); };

/** 斜腳屋頂：四面都斜，屋脊沿前後方向。 */
function roof(B, x, z, w, d, y, h, k) {
  const r = d - w * .62, P = (a, b) => V(x + a, y, z + b), t = [V(x, y + h, z - r), V(x, y + h, z + r)], l = Math.hypot(w, h);
  for (const s of [-1, 1]) {
    B.quad(k, P(s * w, -d), P(s * w, d), t[1], t[0], V(s, .6, 0), [[0, 0], [d * 2, 0], [d + r, l], [d - r, l]]);
    const e = t[s < 0 ? 0 : 1]; B.quad(k, P(-w, s * d), P(w, s * d), e, e, V(0, .6, s), [[0, 0], [w * 2, 0], [w, l], [w, l]]);
    B.beam('dark', P(s * w, -d), P(s * w, d), .1, 5); B.beam('dark', P(-w, s * d), P(w, s * d), .1, 5);
    for (const q of [-1, 1]) B.beam('dark', P(s * w, q * d), t[q < 0 ? 0 : 1], .1, 5);
    const c = V(x, y + h, z + s * r); B.beam('iron', c, V(c.x, c.y + 1.3, c.z), .05, 5); B.cyl('straw', c.x, c.y + .5, c.z, .15, .15, .22, 7);
  }
  B.beam('dark', t[0], t[1], .14, 6); B.quad('dark', P(-w, -d), P(w, -d), P(w, d), P(-w, d), V(0, -1, 0), [[0, 0], [w * 2, 0], [w * 2, d * 2], [0, d * 2]]);
}
/** 有石框和木遮板的窗。a 是牆面朝向。 */
function window(B, x, y, z, a, lit) {
  const c = Math.cos(a), s = Math.sin(a), at = (k, u, q, o, w, h, d) => B.box(k, x + u * c + o * s, y + q, z - u * s + o * c, w, h, d, a);
  at('flag', 0, -.2, .02, 1.5, .2, .3); at('flag', 0, 1.6, .02, 1.5, .24, .26); for (const q of [-1, 1]) { at('flag', q * .62, 0, .02, .22, 1.6, .2); at('wood', q * 1.02, .02, .06, .5, 1.5, .1); }
  B.holes.push([[x + s * .03, y, z + c * .03], [x - s * (TH + .1), y, z - c * (TH + .1)], .5, 1.6, { k: 'stone' }]); at('dark', 0, 0, .07, .09, 1.6, .07); at('dark', 0, .85, .07, 1.02, .09, .07);
}
/** 穿透主塔牆壁的窄窗。 */
function eye(B, x, y, z, a) { const s = Math.sin(a), c = Math.cos(a); B.box('flag', x + s * .01, y - .15, z + c * .01, .62, 1.9, .12, a); B.holes.push([[x + s * .2, y, z + c * .2], [x - s * (TH + .1), y, z - c * (TH + .1)], .1, 1.55, { k: 'stone' }]); }
const candle = (B, x, y, z) => { B.cyl('canvas', x, y, z, .05, .05, .22, 6); B.cyl('glow', x, y + .22, z, .05, .01, .16, 6); };
const chair = (B, x, y, z, a) => { const s = Math.sin(a), c = Math.cos(a); B.box('dark', x, y, z, .6, .5, .55, a); B.box('dark', x - s * .3, y + .4, z - c * .3, .6, .95, .1, a); };
function hearth(B, x, y, z) { for (const s of [-1, 1]) B.box('flag', x + s * .85, y, z, .35, 1.5, .8); B.box('flag', x, y + 1.5, z, 2.2, .3, .95); B.box('rubble', x, y + 1.8, z - .1, 1.5, 2.6, .6); B.box('black', x, y, z - .15, 1.4, 1.5, .4); for (const s of [-1, 1]) B.beam('log', V(x - s * .4, y + .12, z + .1), V(x + s * .35, y + .25, z + .25), .09, 6); B.cyl('glow', x, y + .15, z + .12, .3, .04, .75, 7); }

/** 每個房間的家具。座標以房間中心為準，y 是地板；後牆在 -z，左牆在 -x。 */
const ROOM = {
  cellar(B, x, y, z) {
    for (let r = 0; r < 2; r++) for (let i = 0; i < 4 - r; i++) barrel(B, x - 2.6 + i * .95 + r * .47, y + r * .98, z - 2.9);
    for (const [u, v] of [[-2.6, -1.6], [-2.6, .1]]) { B.box('dark', x + u, y, z + v, .9, .55, 1.2); B.box('straw', x + u, y + .5, z + v, .72, .16, 1); B.box('dark', x + u - .5, y + .5, z + v, .12, .8, 1.2); }
    for (const [u, v, h] of [[1.7, -2.7, .8], [2.5, -2.6, .7], [2.1, -1.9, .75]]) B.cyl('canvas', x + u, y, z + v, .45, .3, h, 9);
    B.box('wood', x - .4, y, z + .2, 1, .8, 1, .3); B.box('wood', x - .4, y + .8, z + .2, .7, .5, .7, -.2);
  },
  armory(B, x, y, z) {
    B.box('dark', x - .4, y + 1.1, z - 3.2, 4.6, .14, .3); B.box('dark', x - .4, y + .2, z - 3.1, 4.6, .14, .4); for (let i = 0; i < 9; i++) { B.beam('log', V(x - 2.5 + i * .52, y + .2, z - 2.95), V(x - 2.5 + i * .52, y + 2.9, z - 3.2), .04, 5); B.cyl('iron', x - 2.5 + i * .52, y + 2.85, z - 3.2, .08, .01, .4, 4); }
    for (let i = 0; i < 3; i++) { B.box(['cloth', 'red', 'cloth'][i], x - 3.02, y + 1.7, z - 1.9 + i * 1.35, .14, 1.1, .85); B.cyl('iron', x - 2.96, y + 2.15, z - 1.9 + i * 1.35, .16, .16, .1, 8, new T.Matrix4().makeRotationZ(Math.PI / 2).setPosition(x - 2.93, y + 2.25, z - 1.9 + i * 1.35)); }
    B.box('wood', x - 2.3, y, z + .6, 1, .9, 2.4); for (let i = 0; i < 4; i++) B.cyl('iron', x - 2.3, y + .9, z - .3 + i * .6, .2, .05, .32, 9);
    for (const u of [1.9, 2.7]) { B.cyl('dark', x + u, y, z - 2.4, .3, .1, .3, 8); B.beam('log', V(x + u, y, z - 2.4), V(x + u, y + 1.7, z - 2.4), .06, 5); B.cyl('iron', x + u, y + .8, z - 2.4, .26, .36, .8, 9); B.cyl('iron', x + u, y + 1.7, z - 2.4, .2, .05, .34, 9); }
  },
  feast(B, x, y, z) {
    B.box('wood', x - .1, y + .82, z - .1, 4.6, .14, 1.2); for (const u of [-1.9, 1.7]) B.box('dark', x + u, y, z - .1, .16, .82, 1); for (const v of [-1.5, 1.3]) B.box('dark', x - .1, y + .28, z + v, 4.2, .2, .42);
    for (const u of [-1.6, 0, 1.6]) candle(B, x + u, y + .96, z - .1); for (let i = 0; i < 6; i++) { const u = -1.9 + i * .72, v = i % 2 ? .28 : -.4; B.cyl(i % 3 ? 'straw' : 'red', x + u, y + .96, z + v, .2, .16, .1, 9); B.cyl('iron', x + u + .3, y + .96, z + v, .07, .08, .2, 7); }
    hearth(B, x - 1.6, y, z - 3.05); for (const u of [.6, 2.2]) B.box('red', x + u, y + 1.7, z - 3.3, .9, 2.5, .06);
  },
  council(B, x, y, z) {
    B.cyl('wood', x, y + .82, z - .3, 1.35, 1.35, .12, 18); B.cyl('dark', x, y, z - .3, .22, .3, .82, 8); B.box('canvas', x, y + .95, z - .3, 1.7, .03, 1.15, .25); for (const [u, v, k] of [[-.4, -.2, 'red'], [.35, .1, 'cloth'], [.1, -.4, 'red'], [-.2, .25, 'cloth']]) B.cyl(k, x + u, y + .98, z - .3 + v, .08, .02, .24, 5);
    B.box('dark', x - .1, y + 1.4, z - 3.32, 3.9, 2.4, .08); B.box('canvas', x - .1, y + 1.5, z - 3.27, 3.6, 2.2, .06); for (const [u, h, w, q, k] of [[-.9, 2.3, 1.4, .5, 'green'], [.7, 1.9, 1.1, -.4, 'green'], [0, 2.4, 3.2, -.25, 'cloth']]) B.box(k, x + u, y + h, z - 3.23, w, .12, .04, 0, 0, q); B.box('red', x + .2, y + 2.7, z - 3.22, .3, .3, .05, 0, 0, .78);
    chair(B, x + 1.9, y, z - .4, -Math.PI / 2); chair(B, x - .2, y, z + 1.8, Math.PI); candle(B, x + .9, y + .94, z - .9);
  },
  chamber(B, x, y, z) {
    B.box('red', x + .4, y + .01, z + .7, 3.4, .04, 2.2); B.box('dark', x - 1.7, y, z - 2, 2.1, .5, 2.7); B.box('canvas', x - 1.7, y + .5, z - 2, 1.9, .22, 2.5); B.box('red', x - 1.7, y + .7, z - 1.6, 1.96, .07, 1.8); B.box('canvas', x - 1.7, y + .72, z - 2.9, 1.3, .18, .5);
    for (const u of [-1, 1]) for (const v of [-1, 1]) B.beam('dark', V(x - 1.7 + u, y, z - 2 + v * 1.3), V(x - 1.7 + u, y + 2.7, z - 2 + v * 1.3), .07, 6); B.box('red', x - 1.7, y + 2.65, z - 2, 2.3, .12, 2.9); for (const v of [-1.35, 1.35]) B.box('red', x - 2.6, y + .6, z - 2 + v, .5, 2.1, .1);
    hearth(B, x + 1.6, y, z - 3.05); B.box('dark', x - 2.6, y, z + .9, .8, .6, 1.4); chair(B, x + 1.9, y, z - .8, Math.PI);
  },
  study(B, x, y, z) {
    for (const u of [-2.1, .1]) { B.box('dark', x + u, y, z - 3.2, 2, 3.1, .5); for (let r = 0; r < 4; r++) { B.box('black', x + u, y + .15 + r * .74, z - 2.97, 1.8, .6, .08); for (let i = 0; i < 9; i++) B.box(['red', 'cloth', 'green', 'straw'][(i * 3 + r) % 4], x + u - .78 + i * .195, y + .15 + r * .74, z - 2.93, .14, .38 + (i * 7 + r) % 3 * .07, .16); } }
    B.box('wood', x - .4, y + .82, z + .1, 2.4, .12, 1.1); for (const u of [-1.4, .6]) B.box('dark', x + u, y, z + .1, .2, .82, .9); B.box('canvas', x - .3, y + .94, z + .1, .8, .03, .55, .2); candle(B, x - 1.2, y + .94, z - .1); candle(B, x + .5, y + .94, z + .2);
    for (const [v, k] of [[-1.4, 'cloth'], [.3, 'red']]) { B.box(k, x - 3.12, y + 1.3, z + v, .06, 2.5, 1); B.box('straw', x - 3.08, y + 2.4, z + v, .05, .6, .22, 0); } B.box('dark', x - .4, y, z - .9, .6, .5, .5);
  },
  empty(B, x, y, z) { B.box('wood', x - 2.2, y, z - 2.4, 1.2, .9, 1, .2); B.box('wood', x - 1, y, z - 2.6, .9, .7, .8, -.3); for (let i = 0; i < 4; i++) B.box('pale', x + 1.2, y + i * .13, z - 2.4, 2.4, .11, .3, .15 + i * .06); B.beam('log', V(x - 2.9, y, z + .6), V(x - 3, y + 3.4, z - .4), .07, 6); },
};
/** 從外面也看得出選了哪個房間。f 是正面牆的 z。 */
const SIGN = {
  cellar(B, x, f) { barrel(B, x + 1.9, 0, f + .6); barrel(B, x + 2.8, 0, f + .6); barrel(B, x + 2.35, 1, f + .6); B.box('wood', x + 3.1, 0, f + 1.3, .8, .7, .8, .3); },
  armory(B, x, f) { for (const [u, k] of [[1.7, 'cloth'], [2.8, 'red']]) { B.box(k, x + u, 1.7, f + .1, .8, 1.1, .12); B.box('iron', x + u, 2.15, f + .18, .22, .22, .1, 0, 0, .78); } B.box('dark', x + 2.3, .9, f + .5, 2.2, .1, .12); for (let i = 0; i < 5; i++) { B.beam('log', V(x + 1.4 + i * .45, 0, f + .75), V(x + 1.4 + i * .45, 2.3, f + .4), .035, 5); B.cyl('iron', x + 1.4 + i * .45, 2.25, f + .4, .07, .01, .32, 4); } },
  feast(B, x, f) { for (const u of [-3.1, 3.1]) { B.beam('dark', V(x + u - .6, 9.7, f + .25), V(x + u + .6, 9.7, f + .25), .06, 5); B.box('red', x + u, 6, f + .2, 1, 3.7, .05); B.box('straw', x + u, 7.4, f + .24, .5, .5, .04, 0, 0, .78); } },
  council(B, x, f) { B.box('wood', x, 6, f + .45, 2.6, 2.2, .9); B.quad('shingle', V(x - 1.6, 8.1, f + 1.2), V(x + 1.6, 8.1, f + 1.2), V(x + 1.6, 9, f), V(x - 1.6, 9, f), V(0, 1, 1), [[0, 0], [3, 0], [3, 1.4], [0, 1.4]]); for (const u of [-1.2, 1.2]) B.beam('dark', V(x + u, 5, f), V(x + u, 6, f + .8), .1, 6); for (const u of [-.75, 0, .75]) B.box('glow', x + u, 6.75, f + .9, .5, 1, .05); for (const u of [-1.25, -.38, .38, 1.25]) B.box('dark', x + u, 6, f + .92, .12, 2.2, .08); },
  chamber(B, x, f) { B.box('wood', x, 10.9, f + .55, 3.4, .16, 1.1); for (const u of [-1.4, 1.4]) B.beam('dark', V(x + u, 9.7, f), V(x + u, 10.9, f + .9), .1, 6); B.box('dark', x, 11.7, f + 1.05, 3.4, .1, .1); for (let i = 0; i < 8; i++) { B.box('dark', x - 1.6 + i * .457, 11.05, f + 1.05, .07, .7, .07); B.box(i % 2 ? 'red' : 'green', x - 1.6 + i * .457, 11.05, f + 1.18, .4, .34, .24, i); } },
  study(B, x, f) { for (const [u, k] of [[-3, 'cloth'], [3, 'red']]) { B.beam('dark', V(x + u - .5, 14.8, f + .25), V(x + u + .5, 14.8, f + .25), .05, 5); B.box(k, x + u, 11.7, f + .2, .85, 3.1, .05); B.box('straw', x + u, 13.2, f + .24, .16, .9, .04); B.box('straw', x + u, 13.55, f + .24, .55, .16, .04); } },
};

/** 掛在牆上的盾牌。a 是牆面朝向。 */
function shield(B, x, y, z, a, k, s = 1) { const c = Math.cos(a), n = Math.sin(a), o = .08; B.box(k, x + n * o, y + .25 * s, z + c * o, .62 * s, .6 * s, .1, a); B.box(k, x + n * o, y, z + c * o, .36 * s, .3 * s, .1, a); B.box('iron', x + n * (o + .07), y + .42 * s, z + c * (o + .07), .2 * s, .2 * s, .1, a, 0, .78); B.box('straw', x + n * (o + .05), y + .8 * s, z + c * (o + .05), .62 * s, .07, .06, a); }
/** 突出牆面的木造射擊間，正面有箭孔。 */
function bay(B, x, y, z, a) {
  const c = Math.cos(a), s = Math.sin(a), P = (u, q, o) => V(x + u * c + o * s, y + q, z - u * s + o * c), at = (k, u, q, o, w, h, d) => { const p = P(u, q, o); B.box(k, p.x, p.y, p.z, w, h, d, a); };
  at('wood', 0, 0, .35, 1.4, 1.4, .8); for (const u of [-.68, .68]) at('dark', u, 0, .74, .13, 1.4, .12); for (const q of [0, 1.28]) at('dark', 0, q, .76, 1.4, .13, .12); at('black', 0, .45, .77, .16, .72, .06); at('black', 0, .7, .77, .6, .16, .06);
  for (const u of [-.5, .5]) B.beam('dark', P(u, -.75, 0), P(u, .02, .6), .09, 5); B.quad('shingle', P(-.85, 1.35, .95), P(.85, 1.35, .95), P(.85, 2, 0), P(-.85, 2, 0), V(s, 1.2, c), [[0, 0], [1.7, 0], [1.7, 1.1], [0, 1.1]]);
}
/** 五項強化的外觀，每一級都多一樣東西。top 是石牆頂，ridge 是 [屋脊高度, 屋脊中心 z, 半長]。 */
function works(B, st, up, top, ridge) {
  const { x, w, front: f, back: b } = LAY.keep, e = x + w, { kwall = 0, kloop = 0, karm = 0, kmail = 0, kbell = 0 } = up;
  // 塔身加固：扶壁、石門廊、升高的扶壁
  if (kwall) {
    const h = kwall > 2 ? 9.4 : 3.5, butt = (cx, cz, sx, sz) => { for (const [k, y0, y1, t] of h > 5 ? [['rubble', -.6, 3, 1.1], ['stone', 3, 6.4, .85], ['stone', 6.4, h, .6]] : [['rubble', -.6, h, .85]]) { B.box(k, cx + sx * t / 2, y0, cz + sz * t / 2, sx ? t : .95, y1 - y0, sz ? t : .95); B.box('flag', cx + sx * t / 2, y1, cz + sz * t / 2, (sx ? t : .95) + .14, .2, (sz ? t : .95) + .14); } };
    for (const s of [-1, 1]) butt(x + s * (w - .4), f, 0, 1); butt(e, f - .9, 1, 0); butt(e, b + .6, 1, 0); butt(x - w, f - .9, -1, 0); // 門板加寬鐵箍在 castle.js 的主塔門
  }
  if (kwall > 1) { // 門廊：兩根石柱撐起小城垛
    for (const s of [-1, 1]) { B.box('stone', x + s * 1.4, -.3, f + .5, .62, 3.4, 1); B.box('flag', x + s * 1.4, 3.05, f + .5, .76, .16, 1.14); } B.box('stone', x, 3.15, f + .5, 3.5, .7, 1.05); B.box('flag', x, 3.8, f + .55, 3.7, .14, 1.2);
    for (const u of [-1.4, -.47, .47, 1.4]) B.box('stone', x + u, 3.9, f + .85, .6, .6, .36); for (let i = -2; i <= 2; i++) B.box('iron', x + i * .42, 2.2, f + .9, .08, .95, .08); B.box('iron', x, 2.75, f + .9, 2.1, .09, .1);
  }
  // 箭孔：門兩側的射擊間、側牆的射擊間、兩座角樓
  if (kloop) for (const s of [-1, 1]) bay(B, x + s * 2.6, st > 1 || top > 5 ? 3 : 2.8, f, 0);
  if (kloop > 1) for (const s of [-1, 1]) bay(B, x + s * w, 7.4, s < 0 ? f - 5 : f - 1.5, s * Math.PI / 2);
  if (kloop > 2) for (const s of [-1, 1]) { const cx = x + s * w, cz = f - .05; B.cyl('flag', cx, 10, cz, .15, 1, 1.1, 12); B.cyl('stone', cx, 11.1, cz, .98, .98, 2.5, 12); B.cyl('flag', cx, 13.5, cz, 1.08, 1.08, .16, 12); B.cyl('shingle', cx, 13.65, cz, 1.2, .03, 1.65, 12); for (const a of [0, s * .8, s * 1.6]) slit(B, cx + Math.sin(a) * .97, 11.7, cz + Math.cos(a) * .97, a); }
  // 武備棚：東側的棚子、爐灶、金色徽記
  if (karm) {
    const z0 = b + 1.5, z1 = f - 2, zm = (z0 + z1) / 2, l = z1 - z0; for (const z of [z0, zm, z1]) B.beam('log', V(e + 2.3, 0, z), V(e + 2.3, 2.5, z), .11, 6); B.quad('shingle', V(e + 2.65, 2.4, z0 - .3), V(e + 2.65, 2.4, z1 + .3), V(e, 3.5, z1 + .3), V(e, 3.5, z0 - .3), V(1, 2, 0), [[0, 0], [l, 0], [l, 2.8], [0, 2.8]]); B.quad('dark', V(e + 2.65, 2.3, z0 - .3), V(e + 2.65, 2.3, z1 + .3), V(e, 3.4, z1 + .3), V(e, 3.4, z0 - .3), V(-1, -2, 0), [[0, 0], [l, 0], [l, 2.8], [0, 2.8]]);
    B.cyl('rubble', 0, 0, 0, .5, .5, .18, 14, new T.Matrix4().makeRotationZ(Math.PI / 2).setPosition(e + 1.5, .85, z1 - .6)); for (const s of [-.25, .25]) B.beam('log', V(e + 1.5 + s, 0, z1 - .6), V(e + 1.5 + s, 1, z1 - .6), .06, 5); // 磨刀石
    B.box('dark', e + 2.3, 1.1, zm + .7, .1, .12, 2); for (let i = 0; i < 6; i++) { const q = zm - .1 + i * .32; B.beam('log', V(e + 2.6, 0, q), V(e + 2.3, 2.2, q), .035, 5); B.cyl(karm > 2 ? 'straw' : 'iron', e + 2.29, 2.15, q, .08, .01, .36, 4); }
    if (karm > 1) { B.box('rubble', e + .6, 0, z0 + .5, 1.2, 1.1, 1.2); B.box('glow', e + .75, 1.1, z0 + .5, .8, .16, .8); B.box('rubble', e + .45, 1.1, z0 + .5, .85, 4, .85); B.box('flag', e + .45, 5.1, z0 + .5, 1.05, .2, 1.05); B.cyl('dark', e + 1.6, 0, zm - .9, .3, .26, .6, 9); B.box('iron', e + 1.6, .6, zm - .9, .4, .3, .85); }
    if (karm > 2) { B.box('dark', e + .1, 10.7, (f + b) / 2 - 1.6, .1, 2.9, 2.5); B.box('red', e + .15, 10.85, (f + b) / 2 - 1.6, .1, 2.6, 2.2); }
    if (karm > 2) for (const s of [-1, 1]) { const at = (k, r, ww, hh, dd) => B.box(k, e + .2, 12.1 + r * Math.cos(.7), (f + b) / 2 - 1.6 + s * r * Math.sin(.7), dd, hh, ww, 0, s * .7, 0); at('pale', -.9, .24, 2.6, .1); at('straw', -1.15, .95, .16, .16); at('straw', -1.6, .16, .5, .16); }
  }
  // 盔甲：盾牌一排排掛上牆和走道
  if (kmail) for (let i = 0; i < 6; i++) shield(B, e, st > 1 ? 3.85 : 3.7, b + 1.6 + i * 1.12, Math.PI / 2, i % 2 ? 'red' : 'cloth');
  if (kmail > 1) for (let i = 0; i < 5; i++) shield(B, e, 8.9, b + 1.2 + i * 1.12, Math.PI / 2, i % 2 ? 'cloth' : 'red');
  if (kmail > 2) { for (let i = 0; i < 9; i++) shield(B, x - 4.2 + i * 1.05, KEEPH - .02, LAY.keep.gal + .02, 0, i % 2 ? 'red' : 'cloth', 1.05); for (let i = 0; i < 7; i++) shield(B, x + w + .62, KEEPH - .3, b + .6 + i * 1.25, Math.PI / 2, i % 2 ? 'red' : 'cloth', .95); }
  // 鐘樓：屋脊上的鐘、兩端長旗、加大鍍金
  if (kbell) {
    const [y, z, r] = ridge, q = kbell > 2 ? 1 : .72, t = y + 2 * q + .5; for (const i of [-1, 1]) for (const j of [-1, 1]) B.box('dark', x + i * q * .8, y - 1.3, z + j * q * .8, .16, t - y + 1.3, .16); B.box('wood', x, y - .35, z, q * 2, .7, q * 2); B.box('dark', x, t - .14, z, q * 2.1, .16, q * 2.1);
    B.cyl('straw', x, y + .75 * q, z, .5 * q, .3 * q, .75 * q, 12); B.cyl('straw', x, y + 1.5 * q, z, .3 * q, .06, .2, 12); B.cyl('iron', x, y + .6 * q, z, .09, .09, .2, 7);
    B.cyl(kbell > 2 ? 'straw' : 'shingle', x, t, z, q * 1.65, .03, 1.7 * q, 4, new T.Matrix4().makeRotationY(Math.PI / 4).setPosition(x, t + .85 * q, z)); B.beam('iron', V(x, t + 1.6 * q, z), V(x, t + 2.5 * q, z), .05, 5);
    if (kbell > 1) for (const s of [-1, 1]) { const l = kbell > 2 ? 3.4 : 2.2, pz = z + s * r, k = s > 0 ? 'red' : 'cloth'; B.beam('dark', V(x, y - .2, pz), V(x, y + 3, pz), .06, 5); B.quad(k, V(x, y + 2.9, pz), V(x + l, y + 2.5, pz + .4), V(x + l, y + 2.35, pz + .4), V(x, y + 1.9, pz), V(0, 0, 1), [[0, 1], [1, 1], [1, 0], [0, 0]]); }
  }
}
/** 塔門的破損，lv 1～4。戰鬥中一級一級加上去，天亮修好。 */
export function buildKeepScar(mats, st, lv) {
  const B = new Batch(), f = st ? LAY.keep.front + .17 : LAY.keep.z + 4.16, x = LAY.keep.x; if (!lv) return B.build(mats);
  const gash = [[-.3, 1.1, .5, 1], [.35, .5, .4, 1], [.3, 1.7, .55, 2], [-.4, .3, .5, 2], [0, 1.2, .8, 3], [-.1, .2, 1, 4], [.1, 1.8, .9, 4]];
  for (const [u, y, s, n] of gash) if (lv >= n) { B.box('black', x + u, y, f + .02, s * .6, s * .75, .06, 0, 0, u * 2); for (let i = 0; i < 3; i++) B.box('pale', x + u + (i - 1) * s * .28, y + s * .1 * i, f + .05, .06, s * .5, .05, 0, 0, i - 1); }
  for (let i = 0; i < lv * 4; i++) { const u = Math.sin(i * 7.3) * 2.2, z = f + .3 + (i * .37) % 1.1; if (i % 3) B.box(i % 2 ? 'pale' : 'dark', x + u, .03, z, .14, .08, .5 + i % 4 * .15, i * 1.7); else B.geo('rubble', new T.DodecahedronGeometry(.14 + i % 5 * .04, 0), new T.Matrix4().setPosition(x + u, .12, z)); }
  if (lv > 2) for (const s of [-1, 1]) { B.beam('log', V(x + s * .9, 0, f + .5), V(x - s * .3, 2.3, f + .1), .09, 6); B.box('black', x + s * 1.5, .9, f - .02, .8, 1.6 + s * .4, .05); }
  return B.build(mats);
}

export function buildKeep(B, st, rooms, up = {}) {
  if (!st) return; const K = LAY.keep, { x, w, front: f, back: b } = K, zc = (f + b) / 2, d = (f - b) / 2, top = KEEPTOP[st], stone = st > 1 ? 'stone' : 'rubble';
  const wall = (cx, cz, ww, dd) => B.box('stone', cx, -.6, cz, ww, top + .62, dd);
  wall(x, b + TH / 2, w * 2, TH); wall(x - w + TH / 2, zc, TH, d * 2 - TH * 2); wall(x + w - TH / 2, zc, TH, d * 2 - TH * 2); wall(x, f - TH / 2, w * 2, TH);
  B.box('rubble', x - w - .1, -.6, zc, .5, 1.3, d * 2 + .5); B.box('rubble', x, -.6, b - .1, w * 2, 1.3, .5); B.box('rubble', x + w + .1, -.6, zc, .5, 1.3, d * 2 + .5); for (const s of [-1, 1]) B.box('rubble', x + s * 2.7, -.6, f + .1, 2.9, 1.3, .5);
  for (let i = 0; i < st; i++) {
    const y = KEEPF[i], id = Object.values(rooms || {})[i]; B.box('wood', x, y - .16, zc, w * 2 - TH * 2 + .1, .16, d * 2 - TH * 2 + .1); if (i) for (let j = 0; j < 5; j++) B.box('dark', x, y - .5, zc - 3 + j * 1.5, w * 2 - TH * 2, .34, .24);
    { // 房間一直都在，走進門就看得到
      const hi = (KEEPF[i + 1] || KEEPH) - y - .5; if (i + 1 < st || st > 2) { B.box('rplaster', x, y, b + TH + .02, w * 2 - TH * 2, hi, .06); B.box('rplaster', x - w + TH + .02, y, zc, .06, hi, d * 2 - TH * 2); } (ROOM[id] || ROOM.empty)(B, x, y, zc);
      if (i) { B.box('flag', x, y - .3, zc, w * 2 + .24, .26, d * 2 + .24); const lit = !!id; if (GRAND && i > 1) { for (const s of [-1, 1]) for (const q of [-2.6, .8]) B.holes.push([[x + s * (w + .03), y + 1.2, zc + q], [x + s * (w - TH - .1), y + 1.2, zc + q], .36, 1.3, { k: 'stone' }]); continue; } if (id !== 'council' && id !== 'chamber') window(B, x, y + 1.5, f, 0, lit); else if (id === 'chamber') window(B, x, y + 1.1, f, 0, 1); for (const s of [-1, 1]) window(B, x + s * w, y + 1.5, s < 0 ? zc - 2.6 : zc + .8, s * Math.PI / 2, lit); eye(B, x + w, y + 1.6, zc - 2.7, Math.PI / 2); }
      else { eye(B, x + w, 2, zc, Math.PI / 2); eye(B, x - w, 2, zc, -Math.PI / 2); }
      if (SIGN[id] && !GRAND) SIGN[id](B, x, f);
    }
  }
  { // 大門：石階、拱形門框、包鐵門板
    for (const s of [-1, 1]) B.box('flag', x + s * .95, 0, f + .1, .3, 2.7, .34); B.box('flag', x, 2.7, f + .1, 2.3, .36, .4); B.box('flag', x, 0, f + .5, 2.4, .16, .9);
    for (const sx of [-1, 1]) for (const z of [f, b]) for (let y = .6, i = 0; y < top - .5; y += .62, i++) B.box('flag', x + sx * (w - .28 - i % 2 * .12), y, z, .6 + i % 2 * .24, .5, .16); // 牆角石
  }
  if (GRAND) { for (const l of IN.loops) if (l.g[0] === 'h') { B.box('flag', l.x, l.y - .02, f - .5, .8, .5, .7); B.cyl('wood', l.x + .75, l.y, l.z + .1, .2, .24, .7, 9); } return greatHall(B, up); }
  // 西南角的樓梯塔，比屋簷高一點
  const tx = x - w - .35, tz = f - 2.5, th = top + (st > 2 ? 3 : 1.6); B.cyl('stone', tx, -.6, tz, 1.35, 1.25, th + .6, 14); B.cyl('flag', tx, th, tz, 1.42, 1.42, .22, 14); B.cyl('shingle', tx, th + .2, tz, 1.65, .03, 3.1, 14); for (let y = 2.5; y < th - 1.5; y += 3.4) slit(B, tx - .9, y, tz + .92, -.75);
  for (const l of IN.loops) if (l.g[0] === 'h') { B.box('flag', l.x, l.y - .02, f - .5, .8, .5, .7); B.cyl('wood', l.x + .75, l.y, l.z + .1, .2, .24, .7, 9); }
  const rl = st < 3 ? d + .55 - (w + .55) * .62 : (f + .15 - b + .55) / 2 + .35 - (w + .95) * .62; works(B, st, up, top, st < 3 ? [top + 4.4, zc, rl] : [KEEPH + 8.7, (b - .55 + f + .15) / 2, rl]);
  if (st < 3) { roof(B, x, zc, w + .55, d + .55, top, 4.4, 'shingle'); return; }
  // 頂樓：外挑的木桁架樓層，正面是走道，三個人的射擊位置
  const J = .55, y = KEEPH, h = 2.7, ww = w + J, z1 = f + .15, z0 = b - J, zm = (z0 + z1) / 2, dl = (z1 - z0) / 2;
  B.box('wood', x, y - .26, (z0 + K.gal) / 2, ww * 2, .26, K.gal - z0);
  for (let i = 0; i <= 6; i++) { const q = x - ww + .15 + i * (ww * 2 - .3) / 6; B.beam('dark', V(q, y - 1.7, f), V(q, y - .2, K.gal - .15), .11, 6); B.box('dark', q, y - .5, (f + K.gal) / 2 - .2, .2, .26, K.gal - f + .5); } for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const q = b + .4 + i * (d * 2 - .8) / 5; B.beam('dark', V(x + s * w, y - 1.2, q), V(x + s * ww, y - .2, q), .1, 6); }
  B.box('plaster', x, y, zm, ww * 2, h, dl * 2);
  for (const s of [-1, 1]) { const px = x + s * (ww + .02); for (let i = 0; i <= 5; i++) { const q = z0 + .1 + i * (dl * 2 - .2) / 5; B.box('dark', px, y, q, .14, h, .2); if (i < 5) { const q2 = z0 + .1 + (i + 1) * (dl * 2 - .2) / 5; if (i % 2 === 0) B.beam('dark', V(px, y + .1, q), V(px, y + h - .1, q2), .07, 4); else { B.holes.push([[px + s * .03, y + 1.1, (q + q2) / 2], [px - s * .4, y + 1.1, (q + q2) / 2], .4, .9, { k: 'dark' }]); } } } for (const q of [0, h * .37, h - .2]) B.box('dark', px, y + q, zm, .13, .18, dl * 2); }
  for (const [z, s] of [[z1, 1], [z0, -1]]) { for (let i = 0; i <= 6; i++) B.box('dark', x - ww + .1 + i * (ww * 2 - .2) / 6, y, z + s * .02, .2, h, .14); for (const q of [0, h * .37, h - .2]) B.box('dark', x, y + q, z + s * .02, ww * 2, .18, .13); }
  for (const [k, q, t] of [['wood', .02, .3], ['wood', .36, .3], ['dark', .72, .14]]) { B.box(k, x, y + q, K.gal - .08, ww * 2, t, .12); for (const s of [-1, 1]) B.box(k, x + s * (ww - .06), y + q, (z1 + K.gal) / 2, .1, t, K.gal - z1); } for (let i = 0; i <= 6; i++) B.box('dark', x - ww + .1 + i * (ww * 2 - .2) / 6, y, K.gal - .05, .16, .95, .16);
  roof(B, x, zm, ww + .4, dl + .35, y + h, 6, 'shingle');
}
