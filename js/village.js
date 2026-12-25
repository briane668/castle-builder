// 家鄉：城堡東邊的村子。每一項經濟設施都是看得見的建築，等級越高蓋得越多，也有越多人在做事。
import * as T from '../lib/three.module.min.js';
import { rand, noise } from './tex.js';
import { Batch, house, barrel } from './castle.js';
import { pose } from './pose.js';

const V = (x, y, z) => new T.Vector3(x, y, z), { sin, cos, PI, hypot, atan2, max, min } = Math;
/** 每項設施的中心，鏡頭和點選都用這裡。[x, y, z, 鏡頭距離] */
export const SITE = { smithy: [36, 1, -5, 40], market: [59, 1, -4, 46], homes: [42, 1, -23, 60], farm: [64, 0, -27, 70], mill: [47, 4, -50, 50], lumber: [34, 1, -48, 46], quarry: [61, 2, -55, 52] };
/** 村路：從城門口繞到村子最裡面。 */
const ROAD = [[0, 9], [20, 9.5], [32, 5], [43, -4], [50, -14], [50.5, -30], [51, -44]];
/** 地面整平和鋪路時用：回傳到村路的距離。 */
export function toRoad(x, z) { let b = 1e9; for (let i = 1; i < ROAD.length; i++) { const [a, c] = ROAD[i - 1], [e, f] = ROAD[i], dx = e - a, dz = f - c, t = max(0, min(1, ((x - a) * dx + (z - c) * dz) / (dx * dx + dz * dz))); b = min(b, hypot(x - a - dx * t, z - c - dz * t)); } return b; }

const HOMES = [[[42, -15.5, 5, 6, PI / 2], [41.5, -25, 5, 6.5, PI / 2 + .12]], [[41, -34.5, 5.2, 6, PI / 2 - .1], [33, -20, 4.8, 5.6, .5]], [[32.5, -30, 5, 6, .35], [57.5, -13.5, 5.6, 6.4, -.12]]];
const FIELDS = [[65, -18.5], [65, -29], [65, -39.5]], FW = 14, FD = 8.6;

/** 不規則的泥地，蓋在草皮上。 */
function patch(B, k, x, z, rx, rz, y = .05) { const n = 26, P = []; for (let i = 0; i <= n; i++) { const a = i % n / n * PI * 2, q = .85 + noise(cos(a) * 2 + x + 90, sin(a) * 2 + z + 90) * .3; P.push(V(x + sin(a) * rx * q, y, z + cos(a) * rz * q)); } const c = V(x, y, z), uv = p => [p.x, p.z]; for (let i = 0; i < n; i++) B.quad(k, c, P[i], P[i + 1], P[i + 1], V(0, 1, 0), [uv(c), uv(P[i]), uv(P[i + 1]), uv(P[i + 1])]); }
function fence(B, L, h = .95) { for (let i = 1; i < L.length; i++) { const [a, b] = L[i - 1], [c, d] = L[i], n = max(1, Math.round(hypot(c - a, d - b) / 2.2)); for (let j = 0; j <= n; j++) { const x = a + (c - a) * j / n, z = b + (d - b) * j / n; B.beam('log', V(x, -.2, z), V(x, h, z), .07, 5); } for (const y of [.42, .8]) B.beam('log', V(a, y, b), V(c, y, d), .045, 5); } }
function cart(B, x, z, ry, load) { const M = (u, y, v) => V(x + u * cos(ry) + v * sin(ry), y, z - u * sin(ry) + v * cos(ry)), at = (k, u, y, v, w, h, d) => { const p = M(u, y, v); B.box(k, p.x, p.y, p.z, w, h, d, ry); }; at('wood', 0, .75, 0, 1.5, .12, 2.6); for (const s of [-1, 1]) { at('wood', s * .72, .85, 0, .08, .5, 2.6); B.beam('log', M(s * .5, .8, 1.2), M(s * .4, .35, 3), .06, 5); const p = M(s * .92, .6, 0); B.cyl('dark', 0, 0, 0, .6, .6, .1, 14, new T.Matrix4().makeRotationFromEuler(new T.Euler(0, ry, PI / 2, 'YXZ')).setPosition(p.x, p.y, p.z)); } if (load) load(at, M); }
const logs = (B, x, z, ry, n, len = 5, k = 'log') => { for (let r = 0; r < n; r++) for (let i = 0; i < n - r; i++) { const o = (i - (n - r - 1) / 2) * .62, y = .3 + r * .53, c = cos(ry), s = sin(ry), a = V(x + o * c - s * len / 2, y, z - o * s - c * len / 2), b = V(x + o * c + s * len / 2, y, z - o * s + c * len / 2); B.beam(k, a, b, .3, 8); const d = b.clone().sub(a).normalize().multiplyScalar(.02); B.beam('pale', b, b.clone().add(d), .25, 8); } };
/** 四根柱子撐起的棚子。 */
function shed(B, x, z, w, d, h, roof, open = true) { for (const s of [-1, 1]) for (const t of [-1, 0, 1]) B.beam('log', V(x + s * w / 2, -.2, z + t * d / 2), V(x + s * w / 2, h, z + t * d / 2), .13, 6); for (const s of [-1, 1]) { const a = s * (w / 2 + .6), e = h - .25, r = h + w * .34, o = d / 2 + .5; for (const [k, q] of [[roof, 0], ['dark', -.12]]) B.quad(k, V(x + a, e + q, z - o), V(x + a, e + q, z + o), V(x, r + q, z + o), V(x, r + q, z - o), V(q ? -s : s, q ? -1 : 1, 0), [[0, 0], [o * 2, 0], [o * 2, w * .7], [0, w * .7]]); B.beam('log', V(x + s * w / 2, h, z - d / 2), V(x + s * w / 2, h, z + d / 2), .1, 6); B.beam('log', V(x - w / 2, h, z + s * d / 2), V(x + w / 2, h, z + s * d / 2), .1, 6); } if (!open) B.box('wood', x, 0, z - d / 2, w, h, .12); }
function stall(B, x, z, ry, cloth, goods) { const c = cos(ry), s = sin(ry), P = (u, y, v) => V(x + u * c + v * s, y, z - u * s + v * c), w = 1.6; for (const a of [-1, 1]) { B.beam('log', P(a * w, -.1, .8), P(a * w, 2.2, .8), .06, 5); B.beam('log', P(a * w, -.1, -.9), P(a * w, 2.9, -.9), .06, 5); } for (let i = 0; i < 6; i++) { const a = -w - .15 + i * (w * 2 + .3) / 6, b = a + (w * 2 + .3) / 6; B.quad(i % 2 ? 'canvas' : cloth, P(a, 2.15, 1.25), P(b, 2.15, 1.25), P(b, 2.95, -1), P(a, 2.95, -1), V(0, 1, 0), [[0, 0], [1, 0], [1, 1], [0, 1]]); B.quad(i % 2 ? 'canvas' : cloth, P(a, 2.15, 1.25), P(b, 2.15, 1.25), P(b, 1.85, 1.27), P(a, 1.85, 1.27), V(s, 0, c), [[0, 0], [1, 0], [1, 1], [0, 1]]); }
  const p = P(0, 0, .3); B.box('wood', p.x, .85, p.z, w * 2, .1, 1.1, ry); B.box('dark', p.x, 0, p.z, w * 1.8, .85, .8, ry); for (let i = 0; i < 9; i++) { const q = P(-1.25 + (i % 5) * .62, 0, i < 5 ? .55 : .1); B.cyl(goods[i % goods.length], q.x, .95, q.z, .2, .15, .24, 7); } }
function chimney(B, x, z, h) { B.box('rubble', x, 0, z, .95, h, .95); B.box('flag', x, h, z, 1.15, .18, 1.15); return [x, h + .3, z]; }
const garden = (B, x, z, w, d, k = 'green') => { B.box('soil', x, 0, z, w, .1, d); for (let i = 0; i < w / .7 - 1; i++) for (let j = 0; j < d / .55 - 1; j++) B.cyl(k, x - w / 2 + .55 + i * .7, .08, z - d / 2 + .5 + j * .55, .2, .1, .24, 6); };

/** 建出村子。up 是升級等級。回傳 { g, smoke, men, sails, wheat }。 */
export function buildVillage(mats, up) {
  const B = new Batch(), smoke = [], men = [], R = rand(77), man = (x, z, yaw, act, o = {}) => men.push({ x, z, yaw, act, ...o });
  // 民居
  for (let l = 0; l < up.homes; l++) HOMES[l].forEach(([x, z, w, d, ry], i) => { const n = l * 2 + i, h = 3 + (n % 3) * .25; house(B, x, z, w, d, h, ry, 'plaster', n % 3 === 1 ? 'roof' : 'thatch'); patch(B, 'dirt', x + sin(ry) * 4.4, z + cos(ry) * 4.4, 2.6, 2.4); smoke.push(chimney(B, x - sin(ry) * (d / 2 + .3), z - cos(ry) * (d / 2 + .3), h + w * .55 + .5));
    const u = (a, b) => [x + a * cos(ry) + b * sin(ry), z - a * sin(ry) + b * cos(ry)], g = u(-w / 2 - 1.9, .3); if (n !== 5) garden(B, ...g, 2.4, 3, n % 2 ? 'green' : 'cabbage'); const b = u(1.6, d / 2 + .7); barrel(B, b[0], 0, b[1]); const [lx, lz] = u(w / 2 + .75, -.4); logs(B, lx, lz, ry, 3, 1.3); const p = u(-.4, d / 2 + 2.6); man(p[0], p[1], ry + (n % 2 ? .8 : -.7), n % 3 === 2 ? 'tend' : 'idle'); if (n % 2 === 0) man(g[0] + 1.9, g[1], -PI / 2, 'tend'); });
  if (up.homes) { const x = 47, z = -20; B.cyl('rubble', x, 0, z, 1.05, 1, .85, 14); B.cyl('black', x, .86, z, .78, .78, .02, 14); for (const s of [-1, 1]) B.beam('log', V(x, .5, z + s), V(x, 2.4, z + s), .08, 6); B.beam('log', V(x, 2.1, z - 1.1), V(x, 2.1, z + 1.1), .09, 6); for (const s of [-1, 1]) B.quad('wood', V(x, 2.95, z - 1.4), V(x, 2.95, z + 1.4), V(x + s * 1.1, 2.3, z + 1.4), V(x + s * 1.1, 2.3, z - 1.4), V(s, 1, 0), [[0, 0], [2.8, 0], [2.8, 1.3], [0, 1.3]]); patch(B, 'dirt', x, z, 2.4, 2.3); man(x + 1.6, z + .6, -1.9, 'tend'); }
  // 麥田
  const wheat = []; for (let l = 0; l < up.farm; l++) { const [x, z] = FIELDS[l]; B.box('soil', x, 0, z, FW, .08, FD); const cut = l % 2 ? .3 : .22; for (let i = 0; i < 15; i++) { const q = z - FD / 2 + .45 + i * .55, w = FW * (1 - cut) - .4, a = x + FW / 2 - w / 2 - .2; B.box('stubble', a, .06, q, w, .3, .3); for (let j = 0; j < w / .3; j++) wheat.push([a - w / 2 + j * .3 + R() * .12, .05, q + (R() - .5) * .22, R() * 6, .8 + R() * .35]); }
    for (let i = 0; i < 4; i++) { const sx = x - FW / 2 + 1.3 + (i % 2) * 1.3, sz = z - 3 + i * 1.8; B.cyl('straw', sx, .05, sz, .42, .2, .75, 9); B.cyl('straw', sx, .8, sz, .2, .42, .4, 9); }
    fence(B, [[x - FW / 2 - .4, z - FD / 2 - .4], [x + FW / 2 + .4, z - FD / 2 - .4], [x + FW / 2 + .4, z + FD / 2 + .4], [x - FW / 2 - .4, z + FD / 2 + .4]]); man(x - FW / 2 + FW * cut + .1, z - 2 + l, PI / 2, 'tend', { hat: 1 }); man(x - FW / 2 + FW * cut + .1, z + 2.2 - l * .5, PI / 2, 'tend', { hat: 1 }); if (l) man(x - 5.8, z + 3, 2, 'idle', { hat: 1 }); }
  if (up.farm) { cart(B, 55, -20, .2, (at) => { at('straw', 0, .95, 0, 1.3, .75, 2.3); at('straw', 0, 1.7, 0, .9, .4, 1.7); }); }
  if (up.farm > 1) { house(B, 55, -28.5, 5, 6.5, 3.6, -PI / 2, 'wood', 'thatch'); patch(B, 'dirt', 51.8, -28.5, 2.4, 3.4); }
  if (up.farm > 2) for (const [x, z, r] of [[55.3, -36, 1.6], [54.8, -40.3, 1.35]]) { B.cyl('straw', x, 0, z, r, r * 1.15, 1.7, 14); B.cyl('straw', x, 1.7, z, r * 1.2, .1, 1.7, 14); B.beam('log', V(x, 3, z), V(x, 4, z), .06, 5); }
  // 風車磨坊
  let sails = null; if (up.mill) { const x = 47, z = -51, a = .72; patch(B, 'dirt', x + 1.5, z + 3, 5, 4.4); B.cyl('rubble', x, 0, z, 3, 2.75, 1.6, 20); B.cyl('plaster', x, 1.6, z, 2.7, 2, 6.2, 20); for (const y of [1.55, 4.6, 7.7]) B.cyl('dark', x, y, z, 2.82 - (y - 1.5) * .11, 2.8 - (y - 1.5) * .11, .16, 20); B.cyl('thatch', x, 7.85, z, 2.45, .15, 2.5, 20); B.box('dark', x + sin(a) * 2.75, 0, z + cos(a) * 2.75, 1.3, 2.4, .5, a); B.box('black', x + sin(a) * 2.35, 5.3, z + cos(a) * 2.35, .6, .85, .2, a); B.beam('log', V(x, 8.4, z), V(x + sin(a) * 3.2, 8.3, z + cos(a) * 3.2), .2, 8);
    const S = new Batch(); for (let i = 0; i < 4; i++) { const q = i * PI / 2, P = (u, v) => V(u * cos(q) - v * sin(q), u * sin(q) + v * cos(q), 0); S.beam('log', P(0, 0), P(0, 6.1), .1, 6); for (let k = 0; k < 8; k++) S.beam('wood', P(-.1, 1.4 + k * .65), P(1.25, 1.4 + k * .65), .035, 4); S.beam('wood', P(1.25, 1.3), P(1.25, 6), .04, 4); S.quad('canvas', P(.05, 1.4), P(1.2, 1.4), P(1.2, 5.9), P(.05, 5.9), V(0, 0, 1), [[0, 0], [1, 0], [1, 1], [0, 1]]); } S.cyl('iron', 0, 0, 0, .3, .3, .3, 10, new T.Matrix4().makeRotationX(PI / 2)); sails = S; sails.at = [x + sin(a) * 3.15, 8.3, z + cos(a) * 3.15, a];
    for (let i = 0; i < 7; i++) { B.cyl('canvas', x + 4 + (i % 3) * .7, i > 5 ? .6 : 0, z + 1.6 + (i / 3 | 0) * .75, .34, .22, .7, 8); } man(x + 3.1, z + 3.8, 2.2, 'carry', { sack: 1 }); man(x + 5.6, z + 2.3, -1.5, 'tend'); }
  // 伐木場
  if (up.lumber) { patch(B, 'dirt', 34, -48, 7.6, 6); shed(B, 31.5, -50, 4.6, 5.6, 2.8, 'wood'); logs(B, 37.8, -51.5, .3, 5); logs(B, 28.4, -44.8, 1.3, 3, 4); for (const s of [-1, 1]) for (const t of [-1, 1]) B.beam('log', V(34.5 + s * 1.5 - t * .5, 0, -46), V(34.5 + s * 1.5 + t * .5, 1.35, -46), .07, 5); B.beam('log', V(32, 1.25, -46), V(37, 1.25, -46), .28, 9); for (let i = 0; i < 6; i++) B.box('pale', 31.5, .2 + i * .13, -50.5, 1.7, .09, 4, .02 * (i % 3)); man(33.6, -44.9, PI, 'melee', { axe: 1 }); man(35.8, -44.9, PI, 'melee', { axe: 1 });
    for (let i = 0; i < 11; i++) { const x = 25.5 + R() * 15, z = -61 + R() * 6; B.cyl('log', x, -.2, z, .36, .3, .62, 8); B.cyl('pale', x, .42, z, .27, .27, .02, 8); } }
  if (up.lumber > 1) { shed(B, 25, -51, 5, 6.6, 3.2, 'roof', false); for (let k = 0; k < 2; k++) for (let i = 0; i < 9; i++) B.box('pale', 23.9 + k * 2.1, .2 + i * .13, -50.6, 1.7, .09, 4.6, .015 * (i % 3)); logs(B, 41.6, -47, .25, 4); cart(B, 39.6, -42.2, 1.9, (at) => { for (let i = 0; i < 4; i++) at('pale', -.4 + (i % 2) * .7, .9 + (i >> 1) * .3, 0, .6, .26, 3.4); }); man(27.9, -46.6, .6, 'melee', { axe: 1 }); man(37.6, -44, 1.2, 'tend'); }
  // 採石場：一塊露頭的岩壁，切成階梯
  if (up.quarry) { const x = 61, z = -58; patch(B, 'grit', 61, -53, 9, 5.4); for (let i = 0; i < 30; i++) { const a = i / 29, w = 1.9 + R() * 1.6, d = 2 + R() * 2.2, px = x - 9 + a * 18; B.box('rock', px, -.5, z - 1.5 - R() * 1.4, w, 2.4 + sin(a * PI) * 3.8 + R() * 1.1, d, R() * .6 - .3); if (i % 2 && a > .12 && a < .88) B.box('rock', px, -.5, z + 1.2 + R() * .7, w, 1.2 + sin(a * PI) * 1.7 + R() * .5, 2.2, R() * .3 - .15); }
    for (let i = 0; i < 9; i++) B.box('stone', 56.5 + (i % 3) * 1.25, i > 5 ? .7 : 0, -52.6 + (i / 3 | 0) % 2 * 1.05, 1.1, .68, .85, R() * .2 - .1); man(59.6, -55, PI, 'melee', { axe: 1 }); man(63, -54.9, PI, 'melee', { axe: 1 }); man(57.8, -50.3, 2.8, 'tend'); }
  if (up.quarry > 1) { const x = 66.5, z = -53.5; for (const s of [-1, 1]) { B.beam('log', V(x + s * 1.3, 0, z - 1.2), V(x, 6, z), .13, 6); B.beam('log', V(x + s * 1.3, 0, z + 1.2), V(x, 6, z), .13, 6); } B.beam('log', V(x + 1.4, 4.9, z - .5), V(x - 4.2, 7, z + .9), .15, 7); B.beam('canvas', V(x - 4.1, 6.9, z + .9), V(x - 4.1, 2.5, z + .9), .035, 5); B.box('stone', x - 4.1, 1.7, z + .9, 1.2, .8, .9, .3); for (const s of [-1, 1]) B.cyl('wood', 0, 0, 0, .95, .95, .12, 14, new T.Matrix4().makeRotationZ(PI / 2).setPosition(x + s * .55, 1.25, z + 1)); cart(B, 54, -48.6, 1.3, at => { at('stone', -.1, .87, -.5, 1, .6, .8); at('stone', .1, .87, .6, .9, .6, .8); }); for (let i = 0; i < 8; i++) B.box('stone', 64.5 + (i % 4) * 1.25, i > 3 ? .7 : 0, -49.6, 1.1, .68, .85, R() * .2 - .1); man(68, -51.6, -2.4, 'push'); man(65.4, -55.6, PI, 'melee', { axe: 1 }); }
  // 鐵匠鋪
  if (up.smithy) { patch(B, 'dirt', 36, -4.4, 5.4, 4.4); shed(B, 36, -6, 5.6, 5, 3, 'roof', false); smoke.push([...chimney(B, 34.3, -7.5, 5.6), 1.6]); B.box('rubble', 34.6, 0, -6, 1.9, 1.05, 1.8); B.box('glow', 34.6, 1.04, -6, 1.1, .06, 1); B.cyl('log', 36.7, 0, -5.2, .4, .36, .75, 10); B.box('iron', 36.7, .75, -5.2, .34, .32, .95, .5); barrel(B, 38.2, 0, -7.3); man(37.6, -4.4, -2.5, 'melee', { axe: 1 }); for (let i = 0; i < 8; i++) B.beam('iron', V(38.75, .1, -7.6 + i * .5), V(38.95, 1.7, -7.55 + i * .5), .035, 4); }
  if (up.smithy > 1) { house(B, 30.8, -8.5, 4.6, 5.6, 3.2, .15, 'plaster', 'roof'); for (let i = 0; i < 12; i++) B.cyl(i % 3 ? 'iron' : 'dark', 31 + R() * 2.2, .02 + (i >> 2) * .16, -3.7 + R() * 1.6, .3, .1, .26, 9); cart(B, 40.8, -1.6, 2.3, at => { for (let i = 0; i < 6; i++) at('iron', -.5 + (i % 3) * .5, .9 + (i > 2 ? .22 : 0), .2 * (i % 2), .16, .16, 2.2); }); man(35.3, -4.3, 2.7, 'push'); man(32.2, -1.8, 2.9, 'tend'); }
  // 市集
  // 商街沿著市集南緣向東延伸，保留中央市集用地。
  if (up.trade >= 2) {
    patch(B, 'grit', 50 + (up.trade - 1) * 2.6, 4, up.trade * 2.8, 3);
    for (let i = 0; i < up.trade; i++) {
      const x = 50 + i * 5.2;
      stall(B, x, 5, PI, ['green', 'red', 'cloth', 'canvas'][i], ['wood', 'straw']);
      man(x, 5.9, PI, 'idle'); man(x + 1, 2.9, 0, 'idle');
    }
    cart(B, 46, 3, .2, at => at('straw', 0, .95, 0, 1.3, .75, 2.3));
  }
  if (up.market) { patch(B, 'grit', 59, -4, 8.4, 6.4); const x = 59, z = -4; for (let i = 0; i < 3; i++) B.cyl('flag', x, i * .28, z, 1.7 - i * .45, 1.7 - i * .45, .28, 8); B.box('stone', x, .84, z, .42, 3.1, .42); B.box('stone', x, 3, z, 1.5, .34, .34); [[54.6, -7, .7, 'red', ['straw', 'cabbage']], [59.6, -9.2, 0, 'cloth', ['wood', 'canvas']], [64.6, -7.2, -.7, 'red', ['cabbage', 'soil']]].forEach(([a, b, r, c, g]) => { stall(B, a, b, r, c, g); man(a - sin(r) * .9, b - cos(r) * .9, r, 'idle'); }); man(55.9, -4.6, -2.4, 'idle'); man(60, -6.6, PI, 'idle'); man(62.6, -4.6, 2.4, 'idle', { sack: 1 }); }
  if (up.market > 1) { [[53.6, -.8, 1.6, 'cloth', ['canvas', 'straw']], [65.2, -1, -1.6, 'green', ['wood', 'red']]].forEach(([a, b, r, c, g]) => { stall(B, a, b, r, c, g); man(a - sin(r) * .9, b - cos(r) * .9, r, 'idle'); }); cart(B, 59.6, 2.2, 1.45, at => { at('cloth', 0, .87, -.4, 1.2, .8, 1.5); }); house(B, 74, -6.5, 6, 7.4, 4.6, -.4, 'plaster', 'roof'); smoke.push(chimney(B, 75.6, -10.3, 8.6)); for (let i = 0; i < 4; i++) barrel(B, 57 + (i % 2) * 1, i > 3 ? 1 : 0, -.4 + (i >> 1)); man(61.8, .4, 3, 'idle'); man(56.2, -1.5, -1.5, 'idle'); man(58.2, .6, 2, 'tend'); }
  return { B, smoke, men, sails, wheat };
}

/** 場景裡的村子：重建模型、轉風車、冒煙、讓村民做事。 */
export function makeVillage(scene, mats) {
  let g = null, key = '', now = null, sails = null; const folk = [], M = new T.Matrix4(), Q = new T.Quaternion();
  const puff = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), new T.MeshBasicMaterial({ color: 0xe4e2dc, transparent: true, opacity: .2, depthWrite: false }), 60); puff.frustumCulled = false; puff.count = 0; scene.add(puff);
  const ear = new T.BufferGeometry(), P = [], N = []; for (let k = 0; k < 4; k++) { const a = k * 1.6 + .3, x = cos(a), z = sin(a); P.push(x * .1 - z * .05, 0, z * .1 + x * .05, x * .1 + z * .05, 0, z * .1 - x * .05, x * .26, .95 + k % 2 * .16, z * .26); N.push(.2, .9, .2, .2, .9, .2, .2, .9, .2); } ear.setAttribute('position', new T.Float32BufferAttribute(P, 3)); ear.setAttribute('normal', new T.Float32BufferAttribute(N, 3));
  const LV = ['homes', 'farm', 'mill', 'lumber', 'quarry', 'smithy', 'market'];
  const V2 = {
    rebuild(up) { const k = [...LV.map(q => up[q]), up.trade].join(); if (k === key) return; key = k; if (g) { scene.remove(g); g.traverse(m => m.geometry && m.geometry !== ear && m.geometry.dispose()); } now = buildVillage(mats, up); g = now.B.build(mats); sails = null;
      if (now.sails) { sails = now.sails.build(mats); const [x, y, z, a] = now.sails.at; sails.position.set(x, y, z); sails.rotation.set(0, a, 0, 'YXZ'); g.add(sails); }
      if (now.wheat.length) { const I = new T.InstancedMesh(ear, mats.wheat, now.wheat.length), c = new T.Color(); now.wheat.forEach(([x, y, z, r, s], i) => { I.setMatrixAt(i, M.compose(V(x, y, z), Q.setFromAxisAngle(V(0, 1, 0), r), V(s, s, s))); I.setColorAt(i, c.setHSL(.115 + r * .003, .62, .5 + s * .1)); }); I.receiveShadow = true; I.frustumCulled = false; g.add(I); }
      scene.add(g); folk.length = 0; now.men.forEach((m, i) => folk.push({ ...m, y: 0, x0: m.x, mine: 1, folk: 1, kind: 'archer', seed: (i * .618 + .13) % 1, t: i * 1.7, phase: 0, unarmed: m.axe ? 0 : 1, mv: 0 }));
      const L = LV.filter(q => up[q] && q !== 'homes'), T2 = { smithy: 2, market: 4, farm: 5, mill: 6, lumber: 6, quarry: 6 }; L.forEach((q, i) => { const s = SITE[q], w = [[0, -11], [0, 9], ...ROAD.slice(1, T2[q] + 1), [s[0] + (q === 'quarry' ? -3 : q === 'mill' ? 3 : q === 'farm' ? -8.2 : 0), s[2] + (q === 'mill' ? 5 : q === 'lumber' ? 6 : q === 'quarry' ? 6 : q === 'smithy' ? 5 : 0)]]; let n = 0; const D = [0]; for (let j = 1; j < w.length; j++) D.push(n += hypot(w[j][0] - w[j - 1][0], w[j][1] - w[j - 1][1])); folk.push({ way: w, D, len: n, at: (i * .37 % 1) * n * 2, side: (i % 3 - 1) * .5, x: 0, y: 0, z: 0, yaw: 0, act: 'carry', mine: 1, folk: 1, kind: 'archer', seed: (i * .41 + .27) % 1, t: i, phase: 0, unarmed: 1, mv: 1 }); });
    },
    get folk() { return folk; }, get g() { return g; },
    draw(dt, crowd, day) {
      if (!now) return; const t = performance.now() / 1000; if (sails) sails.rotation.z -= dt * .7;
      let n = 0; for (const [i, [x, y, z, k = 1]] of now.smoke.entries()) for (let j = 0; j < 6; j++) { const a = (t * .11 + j / 6 + i * .13) % 1, s = (.18 + a * .85) * k * min(1, a * 8) * (1 - a * a * a); puff.setMatrixAt(n++, M.makeScale(s, s, s).setPosition(x + a * 2.4 + sin(t + j + i) * .15, y + a * 4.5 * k, z - a * .8)); } puff.count = n; puff.instanceMatrix.needsUpdate = true;
      if (!day) return; // 開戰後村民都躲起來了
      for (const m of folk) { m.t += dt;
        if (m.way) { m.at = (m.at + dt * 1.7) % (m.len * 2); const back = m.at < m.len, d = back ? m.at : m.len * 2 - m.at; let j = 1; while (j < m.D.length - 1 && m.D[j] < d) j++; const [a, b] = m.way[j - 1], [c, e] = m.way[j], q = (d - m.D[j - 1]) / (m.D[j] - m.D[j - 1]), yaw = atan2(c - a, e - b) + (back ? 0 : PI); let w = (yaw - m.yaw) % (PI * 2); if (w > PI) w -= PI * 2; if (w < -PI) w += PI * 2; m.yaw += w * min(1, dt * 5); m.x = a + (c - a) * q + cos(m.yaw) * (.55 + m.side * .3); m.z = b + (e - b) * q - sin(m.yaw) * (.55 + m.side * .3); m.phase += dt * 4.4; m.act = back ? 'idle' : 'carry'; m.sack = !back; }
        else if (m.act === 'melee') m.swing = (m.t * .8) % 1.35 < 1 ? (m.t * .8) % 1.35 : 0;
        else if (m.act === 'idle' && !m.sack) m.yaw += sin(m.t * .5 + m.seed * 9) * dt * .12;
        pose(m); crowd.person(m); if (m.sack) { const h = m.j; crowd.bit((h[21] + h[24]) / 2, (h[22] + h[25]) / 2 - .05, (h[23] + h[26]) / 2, .62, SACK); } }
    },
  }; return V2;
}
const SACK = new T.Color(0xcbb88c);
