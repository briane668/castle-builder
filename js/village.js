// 內院與城外生產區
import { PLOTS, PLOT_LIMIT, TRAILS } from './layout.js';
import * as T from '../lib/three.module.min.js';
import { rand, noise } from './tex.js';
import { Batch, house, barrel } from './castle.js';
import { pose, HIT } from './pose.js';
import { hearths } from './cityview.js';
import { GRAND } from './mode.js';
import { smokes } from './grand.js';
import { shift, upright } from './land.js';

const V = (x, y, z) => new T.Vector3(x, y, z), { sin, cos, PI, hypot, atan2, max, min } = Math;
/** 每項設施的中心，鏡頭和點選都用這裡。[x, y, z, 鏡頭距離] */
export const SITE = { farm: [64, 0, -27, 70], lumber: [34, 1, -48, 46], quarry: [61, 2, -55, 52] };
/** 村路：從城門口繞到村子最裡面。 */
const ROAD = [[0, 9], [20, 9.5], [32, 5], [43, -4], [50, -14], [50.5, -30], [51, -44]];
/** 地面整平和鋪路時用：回傳到村路的距離。 */
export function toRoad(x, z) { let b = 1e9; for (let i = 1; i < ROAD.length; i++) { const [a, c] = ROAD[i - 1], [e, f] = ROAD[i], dx = e - a, dz = f - c, t = max(0, min(1, ((x - a) * dx + (z - c) * dz) / (dx * dx + dz * dz))); b = min(b, hypot(x - a - dx * t, z - c - dz * t)); } return b; }

const FIELDS = [[65, -18.5], [65, -29], [65, -39.5]], FW = 14, FD = 8.6;

/** 不規則的泥地，蓋在草皮上。 */
function patch(B, k, x, z, rx, rz, y = .05) { const n = 26, P = []; for (let i = 0; i <= n; i++) { const a = i % n / n * PI * 2, q = .85 + noise(cos(a) * 2 + x + 90, sin(a) * 2 + z + 90) * .3; P.push(V(x + sin(a) * rx * q, y, z + cos(a) * rz * q)); } const c = V(x, y, z), uv = p => [p.x, p.z]; for (let i = 0; i < n; i++) B.quad(k, c, P[i], P[i + 1], P[i + 1], V(0, 1, 0), [uv(c), uv(P[i]), uv(P[i + 1]), uv(P[i + 1])]); }
function fence(B, L, h = .95) { for (let i = 1; i < L.length; i++) { const [a, b] = L[i - 1], [c, d] = L[i], n = max(1, Math.round(hypot(c - a, d - b) / 2.2)); for (let j = 0; j <= n; j++) { const x = a + (c - a) * j / n, z = b + (d - b) * j / n; B.beam('log', V(x, -.2, z), V(x, h, z), .07, 5); } for (const y of [.42, .8]) B.beam('log', V(a, y, b), V(c, y, d), .045, 5); } }
function cart(B, x, z, ry, load) { const M = (u, y, v) => V(x + u * cos(ry) + v * sin(ry), y, z - u * sin(ry) + v * cos(ry)), at = (k, u, y, v, w, h, d) => { const p = M(u, y, v); B.box(k, p.x, p.y, p.z, w, h, d, ry); }; at('wood', 0, .75, 0, 1.5, .12, 2.6); for (const s of [-1, 1]) { at('wood', s * .72, .85, 0, .08, .5, 2.6); B.beam('log', M(s * .5, .8, 1.2), M(s * .4, .35, 3), .06, 5); const p = M(s * .92, .6, 0); B.cyl('dark', 0, 0, 0, .6, .6, .1, 14, new T.Matrix4().makeRotationFromEuler(new T.Euler(0, ry, PI / 2, 'YXZ')).setPosition(p.x, p.y, p.z)); } if (load) load(at, M); }
const logs = (B, x, z, ry, n, len = 5, k = 'log') => { for (let r = 0; r < n; r++) for (let i = 0; i < n - r; i++) { const o = (i - (n - r - 1) / 2) * .62, y = .3 + r * .53, c = cos(ry), s = sin(ry), a = V(x + o * c - s * len / 2, y, z - o * s - c * len / 2), b = V(x + o * c + s * len / 2, y, z - o * s + c * len / 2); B.beam(k, a, b, .3, 8); const d = b.clone().sub(a).normalize().multiplyScalar(.02); B.beam('pale', b, b.clone().add(d), .25, 8); } };
/** 四根柱子撐起的棚子。 */
function shed0(B, x, z, w, d, h, roof, open = true) { for (const s of [-1, 1]) for (const t of [-1, 0, 1]) B.beam('log', V(x + s * w / 2, -.2, z + t * d / 2), V(x + s * w / 2, h, z + t * d / 2), .13, 6); for (const s of [-1, 1]) { const a = s * (w / 2 + .6), e = h - .25, r = h + w * .34, o = d / 2 + .5; for (const [k, q] of [[roof, 0], ['dark', -.12]]) B.quad(k, V(x + a, e + q, z - o), V(x + a, e + q, z + o), V(x, r + q, z + o), V(x, r + q, z - o), V(q ? -s : s, q ? -1 : 1, 0), [[0, 0], [o * 2, 0], [o * 2, w * .7], [0, w * .7]]); B.beam('log', V(x + s * w / 2, h, z - d / 2), V(x + s * w / 2, h, z + d / 2), .1, 6); B.beam('log', V(x - w / 2, h, z + s * d / 2), V(x + w / 2, h, z + s * d / 2), .1, 6); } if (!open) B.box('wood', x, 0, z - d / 2, w, h, .12); }
const stall = (B, x, z, ...o) => B.stand(x, z, () => stall0(B, x, z, ...o)), shed = (B, x, z, ...o) => B.stand(x, z, () => shed0(B, x, z, ...o));
function stall0(B, x, z, ry, cloth, goods) { const c = cos(ry), s = sin(ry), P = (u, y, v) => V(x + u * c + v * s, y, z - u * s + v * c), w = 1.6; for (const a of [-1, 1]) { B.beam('log', P(a * w, -.1, .8), P(a * w, 2.2, .8), .06, 5); B.beam('log', P(a * w, -.1, -.9), P(a * w, 2.9, -.9), .06, 5); } for (let i = 0; i < 6; i++) { const a = -w - .15 + i * (w * 2 + .3) / 6, b = a + (w * 2 + .3) / 6; B.quad(i % 2 ? 'canvas' : cloth, P(a, 2.15, 1.25), P(b, 2.15, 1.25), P(b, 2.95, -1), P(a, 2.95, -1), V(0, 1, 0), [[0, 0], [1, 0], [1, 1], [0, 1]]); B.quad(i % 2 ? 'canvas' : cloth, P(a, 2.15, 1.25), P(b, 2.15, 1.25), P(b, 1.85, 1.27), P(a, 1.85, 1.27), V(s, 0, c), [[0, 0], [1, 0], [1, 1], [0, 1]]); }
  const p = P(0, 0, .3); B.box('wood', p.x, .85, p.z, w * 2, .1, 1.1, ry); B.box('dark', p.x, 0, p.z, w * 1.8, .85, .8, ry); for (let i = 0; i < 9; i++) { const q = P(-1.25 + (i % 5) * .62, 0, i < 5 ? .55 : .1); B.cyl(goods[i % goods.length], q.x, .95, q.z, .2, .15, .24, 7); } }
function chimney(B, x, z, h) { B.box('rubble', x, 0, z, .95, h, .95); B.box('flag', x, h, z, 1.15, .18, 1.15); return [x, h + .3, z]; }

const hue = new T.Color(), wp = new T.Vector3(), we = new T.Vector3(), wup = new T.Vector3(0, 1, 0);
/** 一團邊緣柔和的煙。 */
function wisp() { const n = 32, d = new Uint8Array(n * n * 4).fill(255); for (let i = 0; i < n * n; i++) { const r = Math.hypot(i % n - 15.5, (i / n | 0) - 15.5) / 15.5; d[i * 4 + 3] = 255 * Math.max(0, 1 - r) ** 1.5; } const t = new T.DataTexture(d, n, n); t.magFilter = T.LinearFilter; t.needsUpdate = true; return t; }
/** 建出村子。up 是升級等級。回傳 { g, smoke, men, sails, wheat }。 */
// 城內生產建築和空地共用配置。工人只在白天出現。
function courtyard(B, up, smoke, men) {
  let sails = null;
  for (let i = 0; i < PLOTS.length; i++) {
    const k = up.plots[i]; if (!k && i >= PLOT_LIMIT[up.stage]) continue;
    // 先朝 +z 蓋好，再整塊繞地塊中心轉向，連工人、煙和火花一起
    const [x, z, ry] = PLOTS[i], c = cos(ry), s = sin(ry), was = {}, turn = (a, b) => [x + (a - x) * c + (b - z) * s, z - (a - x) * s + (b - z) * c], n0 = smoke.length, m0 = men.length;
    let spin; B.stand(x, z, () => {
    for (const q in B.m) was[q] = B.m[q].p.length;
    spin = lot(B, up, i, smoke, (a, b, yaw, act, o = {}) => men.push({ x: a, z: b, yaw, act, ...o }), (a, b) => [x + (a - x) * c - (b - z) * s, z + (a - x) * s + (b - z) * c]);
    for (const q in B.m) { const { p, n } = B.m[q]; for (let j = was[q] || 0; j < p.length; j += 3) { [p[j], p[j + 2]] = turn(p[j], p[j + 2]); const a = n[j], b = n[j + 2]; n[j] = a * c + b * s; n[j + 2] = b * c - a * s; } }
    });
    for (const q of smoke.slice(n0)) [q[0], q[2]] = turn(q[0], q[2]);
    for (const m of men.slice(m0)) { [m.x, m.z] = turn(m.x, m.z); m.yaw += ry; if (m.forge) [m.forge[0], m.forge[2]] = turn(m.forge[0], m.forge[2]); }
    if (spin) { sails = spin; [sails.at[0], sails.at[2]] = turn(sails.at[0], sails.at[2]); sails.at[3] = ry; }
    if (k) trail(B, TRAILS[i], .024 + i * .003);
  }
  return sails;
}
/** 踩出來的小路：寬窄不一，轉彎處磨圓。 */
function trail(B, L, y) {
  const C = new T.CatmullRomCurve3(L.map(([x, z]) => V(x, y, z))), n = 22, P = [];
  for (let i = 0; i <= n; i++) { const p = C.getPoint(i / n), d = C.getTangent(i / n), w = .55 + noise(p.x + 70, p.z + 70) * .4; P.push([V(p.x - d.z * w, y, p.z + d.x * w), V(p.x + d.z * w, y, p.z - d.x * w)]); }
  for (let i = 0; i < n; i++) { const q = [P[i][0], P[i][1], P[i + 1][1], P[i + 1][0]]; B.quad('grit', ...q, V(0, 1, 0), q.map(p => [p.x, p.z])); }
}
/** 一塊地上的東西。away 把場地座標換成轉向前的座標，給不跟著房子轉的東西用。 */
function lot(B, up, i, smoke, man, away) {
  const [x, z] = PLOTS[i], k = up.plots[i], level = up[k], tight = i > 1; let sails = null;
  {
    patch(B, 'grit', x, z, 2.95, 2.8, .05 + i * .003);
    if (!k) {
      for (const s of [-1,1]) for (const t of [-1,1]) {
        B.cyl('log', x+s*2.15, 0, z+t*2, .12, .1, .65, 6);
        B.beam('wood', V(x+s*2.15,.39,z+t*2), V(x+s*1.3,.39,z+t*2), .06);
      }
      return null;
    }
    if (k === 'homes') {
      const h = 2.6 + (level-1)*1.3;
      house(B,x,z-.35,4,3.7,h,0,'plaster',level > 1 ? 'roof' : 'thatch');
      smoke.push(chimney(B,x+1.55,z-1.2,h+1.7));
      for (let j=0;j<level;j++) B.box('cloth',x-1.28,.95+j*1.26,z+1.54,.75,.8,.07);
      man(x+.7,z+2.25,-.6,'idle');
    } else if (k === 'farm') {
      house(B,x,z-.6,3.8,3.2,2.4+level*.55,0,'wood','thatch');
      for (let j=0;j<level*2;j++) B.cyl('straw',x-1.5+j%2*.72,Math.floor(j/2)*.65,z+1.65,.42,.36,.68,8);
      man(x+1.35,z+1.8,-.7,'carry',{sack:1});
      if (up.use.farm === 'store') { // 留糧：架起大鍋開伙。門前沒空地的，改到主塔前
        const [u,v] = tight ? away(-3.2,-15.4) : [x,z+3.5];
        B.box('glow',u,.05,v,.7,.14,.7); B.cyl('iron',u,.3,v,.62,.5,.6,12); B.cyl('straw',u,.86,v,.5,.5,.06,12);
        smoke.push([u,1.2,v,.7]);
        for(const s of [-1,1]) {
          B.box('wood',u+s*1.42,0,v+.28,.74,.53,.8);
          man(u+s*1.42,v+.28,-s*PI/2,'sit',{diner:true});
        } man(u+.1,v+1.3,PI,'idle');
      }
    } else if (k === 'market') {
      stall(B,x,z-.9,0,'red',['canvas','cabbage']);
      if (level > 1) stall(B,x,z+1.6,PI,'green',['wood','straw']);
      man(x,z-1.85,0,'idle'); man(x+.9,z+.36,PI,'idle');
      if (up.guest) { // 今天的客人駕車進城
        const [u,v] = tight ? away(-15,-16.6) : [x-.4,z+4.4];
        cart(B,u,v,1.4,at => at(up.guest === 'merc' ? 'cloth' : 'pale',0,.95,0,1.2,.6,2));
        man(u+2.1,v-.7,-.5,'idle'); if (up.guest !== 'merc') man(u+1.5,v-1.7,-.3,'melee',{axe:1});
      }
    } else if (k === 'mill') {
      B.cyl('rubble',x,0,z,1.78,1.54,1.25,16);
      B.cyl('plaster',x,1.2,z,1.54,1.16,3.6,16);
      B.cyl('thatch',x,4.8,z,1.6,.08,1.8,16);
      B.box('dark',x,0,z+1.56,.97,2,.18);
      B.beam('log',V(x,4.3,z),V(x,4.3,z+2),.17);
      sails = new Batch(); sails.at = [x,4.3,z+2,0];
      for (let j=0;j<4;j++) {
        const a=j*PI/2, p=(u,v)=>V(u*cos(a)-v*sin(a),u*sin(a)+v*cos(a),0);
        sails.beam('log',p(0,0),p(0,2.55),.07);
        sails.quad('canvas',p(0,.55),p(.53,.55),p(.53,2.45),p(0,2.45),V(0,0,1),[[0,0],[1,0],[1,1],[0,1]]);
      }
      man(x+1.4,z+1.6,-1,'carry',{sack:1});
    } else {
      shed(B,x,z-.74,3.9,3,2.65,k === 'lumber' ? 'wood' : k === 'smithy' ? 'slate' : 'canvas',false);
      if (k === 'smithy') {
        smoke.push([...chimney(B,x-1,z-1,5.6),1.5]); // 遠看靠石板瓦、高煙囪和爐火認
        B.box('glow',x-1.32,.25,z+.61,.64,.5,.04);
        B.box('stone',x-1,0,z,1.3,1,1.2);
        B.box('glow',x-1,1,z,.95,.1,.9);
        B.box('iron',x+.55,.7,z+.52,.85,.32,.43);
        B.cyl('log',x+.55,0,z+.52,.3,.28,.7,8);
        for (let j=0;j<level*3;j++) { // 打好的裝備擺在棚前
          const q=x-1.7+j*.55;
          if (up.use.smithy === 'shield') B.quad('iron',V(q,.1,z+2.35),V(q+.46,.1,z+2.35),V(q+.46,.95,z+2.1),V(q,.95,z+2.1),V(0,.3,1),[[0,0],[1,0],[1,1],[0,1]]);
          else for (let i=0;i<4;i++) B.beam('pale',V(q+i*.07,.05,z+2.3),V(q+i*.07,1.15,z+2.1),.022,4);
        }
      } else {
        for(let j=0;j<level*4;j++) {
          const y=.25+Math.floor(j/2)*.44, a=x-1.35+(j%2)*.52;
          if(k === 'lumber') B.beam('log',V(a,y,z-1.6),V(a,y,z+1.55),.22,8);
          else B.box('stone',a,y-.2,z+.4,.49,.4,1.65);
        }
      }
      if (k === 'quarry') { // 吊石頭的木架，高過城牆就看得到
        for (const s of [-1,1]) B.beam('log',V(x+1.5+s*.75,0,z+.9),V(x+1.5,5,z+.4),.1,6);
        B.beam('log',V(x+1.5,4.9,z-.6),V(x+1.5,5.5,z+2.6),.12,6);
        B.beam('canvas',V(x+1.5,5.4,z+2.4),V(x+1.5,2.1,z+2.4),.035,5);
        B.box('stone',x+1.5,1.3,z+2.4,.6+level*.2,.8,.7+level*.2,.3);
      }
      if (level > 1) barrel(B,x+1.55,0,z+1.5);
      man(x+.68,z+1.5,PI,'melee',{axe:1, forge:k==='smithy'?[x+.55,1.08,z+.52]:null,move:'chop'});
    }
  }
  return sails;
}

export function buildVillage(mats, up, onlyInside = false) {
  const B = new Batch(), smoke = [], men = [], R = rand(77), man = (x, z, yaw, act, o = {}) => men.push({ x, z, yaw, act, ...o });
  const sails = courtyard(B, up, smoke, men);
  if (onlyInside) return { B };
  if (GRAND) { smoke.push(...smokes()); return { B, smoke, men, sails, wheat: [] }; } // 新城四周是草地，不蓋城外的產區
  // 麥田
  const wheat = []; for (let l = 0; l < up.farm; l++) { const [x, z] = FIELDS[l]; B.box('soil', x, 0, z, FW, .08, FD); const cut = l % 2 ? .3 : .22; for (let i = 0; i < 15; i++) { const q = z - FD / 2 + .45 + i * .55, w = FW * (1 - cut) - .4, a = x + FW / 2 - w / 2 - .2; B.box('stubble', a, .06, q, w, .3, .3); for (let j = 0; j < w / .3; j++) wheat.push([a - w / 2 + j * .3 + R() * .12, .05, q + (R() - .5) * .22, R() * 6, .8 + R() * .35]); }
    for (let i = 0; i < 4; i++) { const sx = x - FW / 2 + 1.3 + (i % 2) * 1.3, sz = z - 3 + i * 1.8; B.cyl('straw', sx, .05, sz, .42, .2, .75, 9); B.cyl('straw', sx, .8, sz, .2, .42, .4, 9); }
    fence(B, [[x - FW / 2 - .4, z - FD / 2 - .4], [x + FW / 2 + .4, z - FD / 2 - .4], [x + FW / 2 + .4, z + FD / 2 + .4], [x - FW / 2 - .4, z + FD / 2 + .4]]); man(x - FW / 2 + FW * cut + .1, z - 2 + l, PI / 2, 'tend', { hat: 1 }); man(x - FW / 2 + FW * cut + .1, z + 2.2 - l * .5, PI / 2, 'tend', { hat: 1 }); if (l) man(x - 5.8, z + 3, 2, 'idle', { hat: 1 }); }

  if (up.farm > 1) { house(B, 55, -28.5, 5, 6.5, 3.6, -PI / 2, 'wood', 'thatch'); patch(B, 'dirt', 51.8, -28.5, 2.4, 3.4); }
  if (up.farm > 2) for (const [x, z, r] of [[55.3, -36, 1.6], [54.8, -40.3, 1.35]]) { B.cyl('straw', x, 0, z, r, r * 1.15, 1.7, 14); B.cyl('straw', x, 1.7, z, r * 1.2, .1, 1.7, 14); B.beam('log', V(x, 3, z), V(x, 4, z), .06, 5); }
  // 伐木場
  if (up.lumber) { patch(B, 'dirt', 34, -48, 7.6, 6); shed(B, 31.5, -50, 4.6, 5.6, 2.8, 'wood'); logs(B, 37.8, -51.5, .3, 5); logs(B, 28.4, -44.8, 1.3, 3, 4); for (const s of [-1, 1]) for (const t of [-1, 1]) B.beam('log', V(34.5 + s * 1.5 - t * .5, 0, -46), V(34.5 + s * 1.5 + t * .5, 1.35, -46), .07, 5); B.beam('log', V(32, 1.25, -46), V(37, 1.25, -46), .28, 9); for (let i = 0; i < 6; i++) B.box('pale', 31.5, .2 + i * .13, -50.5, 1.7, .09, 4, .02 * (i % 3)); man(33.6, -44.9, PI, 'melee', { axe: 1 }); man(35.8, -44.9, PI, 'melee', { axe: 1 });
    for (let i = 0; i < 11; i++) { const x = 25.5 + R() * 15, z = -61 + R() * 6; B.cyl('log', x, -.2, z, .36, .3, .62, 8); B.cyl('pale', x, .42, z, .27, .27, .02, 8); } }
  if (up.lumber > 1) { shed(B, 25, -51, 5, 6.6, 3.2, 'roof', false); for (let k = 0; k < 2; k++) for (let i = 0; i < 9; i++) B.box('pale', 23.9 + k * 2.1, .2 + i * .13, -50.6, 1.7, .09, 4.6, .015 * (i % 3)); logs(B, 41.6, -47, .25, 4); cart(B, 39.6, -42.2, 1.9, (at) => { for (let i = 0; i < 4; i++) at('pale', -.4 + (i % 2) * .7, .9 + (i >> 1) * .3, 0, .6, .26, 3.4); }); man(27.9, -46.6, .6, 'melee', { axe: 1 }); man(37.6, -44, 1.2, 'tend'); }
  // 採石場：一塊露頭的岩壁，切成階梯
  if (up.quarry) { const x = 61, z = -58; patch(B, 'grit', 61, -53, 9, 5.4); for (let i = 0; i < 30; i++) { const a = i / 29, w = 1.9 + R() * 1.6, d = 2 + R() * 2.2, px = x - 9 + a * 18; B.box('rock', px, -.5, z - 1.5 - R() * 1.4, w, 2.4 + sin(a * PI) * 3.8 + R() * 1.1, d, R() * .6 - .3); if (i % 2 && a > .12 && a < .88) B.box('rock', px, -.5, z + 1.2 + R() * .7, w, 1.2 + sin(a * PI) * 1.7 + R() * .5, 2.2, R() * .3 - .15); }
    for (let i = 0; i < 9; i++) B.box('stone', 56.5 + (i % 3) * 1.25, i > 5 ? .7 : 0, -52.6 + (i / 3 | 0) % 2 * 1.05, 1.1, .68, .85, R() * .2 - .1); man(59.6, -55, PI, 'melee', { axe: 1 }); man(63, -54.9, PI, 'melee', { axe: 1 }); man(57.8, -50.3, 2.8, 'tend'); }
  if (up.quarry > 1) { const x = 66.5, z = -53.5; for (const s of [-1, 1]) { B.beam('log', V(x + s * 1.3, 0, z - 1.2), V(x, 6, z), .13, 6); B.beam('log', V(x + s * 1.3, 0, z + 1.2), V(x, 6, z), .13, 6); } B.beam('log', V(x + 1.4, 4.9, z - .5), V(x - 4.2, 7, z + .9), .15, 7); B.beam('canvas', V(x - 4.1, 6.9, z + .9), V(x - 4.1, 2.5, z + .9), .035, 5); B.box('stone', x - 4.1, 1.7, z + .9, 1.2, .8, .9, .3); for (const s of [-1, 1]) B.cyl('wood', 0, 0, 0, .95, .95, .12, 14, new T.Matrix4().makeRotationZ(PI / 2).setPosition(x + s * .55, 1.25, z + 1)); cart(B, 54, -48.6, 1.3, at => { at('stone', -.1, .87, -.5, 1, .6, .8); at('stone', .1, .87, .6, .9, .6, .8); }); for (let i = 0; i < 8; i++) B.box('stone', 64.5 + (i % 4) * 1.25, i > 3 ? .7 : 0, -49.6, 1.1, .68, .85, R() * .2 - .1); man(68, -51.6, -2.4, 'push'); man(65.4, -55.6, PI, 'melee', { axe: 1 }); }
  // 商街沿城外道路向東延伸。
  if (up.trade >= 2) {
    patch(B, 'grit', 50 + (up.trade - 1) * 2.6, 4, up.trade * 2.8, 3);
    for (let i = 0; i < up.trade; i++) {
      const x = 50 + i * 5.2;
      stall(B, x, 5, PI, ['green', 'red', 'cloth', 'canvas'][i], ['wood', 'straw']);
      man(x, 5.9, PI, 'idle'); man(x + 1, 2.9, 0, 'idle');
    }
    cart(B, 46, 3, .2, at => at('straw', 0, .95, 0, 1.3, .75, 2.3));
  }
  if (up.city) smoke.push(...hearths(up.ctown));
  return { B, smoke, men, sails, wheat };
}

/** 場景裡的村子：重建模型、轉風車、冒煙、讓村民做事。 */
export function makeVillage(scene, mats) {
  let g = null, key = '', now = null, sails = null; const folk = [], M = new T.Matrix4(), Q = new T.Quaternion();
  const puff = new T.InstancedMesh(new T.PlaneGeometry(2.6, 2.6), new T.MeshBasicMaterial({ color: 0xeceae6, map: wisp(), transparent: true, opacity: .3, depthWrite: false }), GRAND ? 400 : 200); puff.frustumCulled = false; puff.count = 0; if (GRAND) { upright(puff.material, 'PLAIN'); puff.material.opacity = .72; puff.setColorAt(0, new T.Color(1, 1, 1)); /* 顏色的深淺當成濃淡用 */ puff.material.onBeforeCompile = s => s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.a *= vColor.r;'); } scene.add(puff);
  const ear = new T.BufferGeometry(), P = [], N = []; for (let k = 0; k < 4; k++) { const a = k * 1.6 + .3, x = cos(a), z = sin(a); P.push(x * .1 - z * .05, 0, z * .1 + x * .05, x * .1 + z * .05, 0, z * .1 - x * .05, x * .26, .95 + k % 2 * .16, z * .26); N.push(.2, .9, .2, .2, .9, .2, .2, .9, .2); } ear.setAttribute('position', new T.Float32BufferAttribute(P, 3)); ear.setAttribute('normal', new T.Float32BufferAttribute(N, 3));
  const LV = ['homes', 'farm', 'mill', 'lumber', 'quarry', 'smithy', 'market'];
  const V2 = {
    rebuild(up) { const k = [...LV.map(q => up[q]), up.trade,up.stage,up.city,up.ctown,up.use.farm,up.use.smithy,up.guest,...up.plots].join(); if (k === key) return; key = k; if (g) { scene.remove(g); g.traverse(m => m.geometry && m.geometry !== ear && m.geometry.dispose()); } now = buildVillage(mats, up); g = now.B.build(mats); sails = null;
      if (now.sails) { sails = now.sails.build(mats); const [x, y, z, a] = now.sails.at; sails.position.set(x, y, z); sails.rotation.set(0, a, 0, 'YXZ'); g.add(sails); }
      if (now.wheat.length) { const I = new T.InstancedMesh(ear, mats.wheat, now.wheat.length), c = new T.Color(); now.wheat.forEach(([x, y, z, r, s], i) => { I.setMatrixAt(i, M.compose(V(x, y, z), Q.setFromAxisAngle(V(0, 1, 0), r), V(s, s, s))); I.setColorAt(i, c.setHSL(.115 + r * .003, .62, .5 + s * .1)); }); I.receiveShadow = true; I.frustumCulled = false; g.add(I); }
      scene.add(g); folk.length = 0; now.men.forEach((m, i) => folk.push({ ...m, y: 0, x0: m.x, mine: 1, folk: 1, kind: 'archer', seed: (i * .618 + .13) % 1, t: i * 1.7, phase: 0, unarmed: m.axe ? 0 : 1, mv: 0 }));
      const L = ['farm','lumber','quarry'].filter(q => up[q]), T2 = { farm: 5, lumber: 6, quarry: 6 }; L.forEach((q, i) => { const s = SITE[q], w = [[0, -11], [0, 9], ...ROAD.slice(1, T2[q] + 1), [s[0] + (q === 'quarry' ? -3 : q === 'farm' ? -8.2 : 0), s[2] + (q === 'farm' ? 0 : 6)]]; let n = 0; const D = [0]; for (let j = 1; j < w.length; j++) D.push(n += hypot(w[j][0] - w[j - 1][0], w[j][1] - w[j - 1][1])); folk.push({ grain:q==='farm', way: w, D, len: n, at: q==='farm' ? n+1 : (i * .37 % 1) * n * 2, side: (i % 3 - 1) * .5, x: 0, y: 0, z: 0, yaw: 0, act: 'carry', mine: 1, folk: 1, kind: 'archer', seed: (i * .41 + .27) % 1, t: i, phase: 0, unarmed: 1, mv: 1 }); });
      up.plots.forEach((q, i) => { // 每棟房子有人沿著小路挑東西進出
        if (!q) return; const w = TRAILS[i].slice().reverse(); let n = 0; const D = [0]; for (let j = 1; j < w.length; j++) D.push(n += hypot(w[j][0] - w[j - 1][0], w[j][1] - w[j - 1][1]));
        folk.push({ inner: 1, way: w, D, len: n, at: (i * .43 % 1) * n * 2, side: -1.8, x: w[0][0], y: 0, z: w[0][1], yaw: 0, act: 'carry', mine: 1, folk: 1, kind: 'archer', seed: (i * .29 + .51) % 1, t: i, phase: 0, unarmed: 1, mv: 1 });
      });
      now.driver=folk.find(m=>m.grain);
      if (now.driver) {
        const body=new Batch(), hay=new Batch();
        cart(body,0,0,0);
        hay.box('straw',0,.88,0,1.29,.68,2.23);
        for(const z of [-.72,0,.72]) hay.cyl('straw',0,1.56,z,.45,.42,.52,8);
        now.wagon=body.build(mats); now.load=hay.build(mats);
        now.wagon.add(now.load); g.add(now.wagon);
      }
    },
    get folk() { return folk; }, get g() { return g; },
    evacuate() {
      // 複製姿勢資料，避難不改寫白天的工作及送貨進度。
      now.evac=[];
      for (const m of folk) {
        if (m.way && !m.inner || Math.abs(m.x)>23 || m.z>-11) continue;
        let point, dist=Infinity;
        for (const [x,z] of PLOTS) {
          const d=hypot(x-m.x,z+.65-m.z);
          if (d<dist) { dist=d; point=[x,z+.65]; }
        }
        if (dist>6 || dist<.2) continue;
        const yaw=atan2(point[0]-m.x,point[1]-m.z);
        now.evac.push({ ...m, j:undefined, x0:m.x,z0:m.z,dist,yaw,act:'idle',unarmed:1,
          mv:1,meal:0,swing:0,crouch:0,delay:m.seed*.42 });
      }
    },
    draw(dt, crowd, day, fx, alarm=-1) {
      if (!now) return; const t = performance.now() / 1000; if (sails) sails.rotation.z -= dt * .7;
      let n = 0; if (GRAND) puff.material.opacity += ((crowd.peek ? .1 : .72) - puff.material.opacity) * min(1, dt * 5); /* 打開城堡看房間時煙讓開 */ if (GRAND) for (const [i, [x, y, z, k = 1]] of now.smoke.entries()) { const o = shift(x, 9, z); for (let j = 0; j < 22 && n < 400; j++) { /* 又直又濃的煙柱，直接用畫面座標 */ const u = (t * .045 + j / 22 + i * .13) % 1, r = (.42 + u * 1.3) * k * min(1, u * 14), q = sin(j * 9.7 + i * 5); wp.set(x + o[0] + u * u * 2.6 + q * .22 * (.3 + u), y + o[1] + u * 12.5 * k, z + o[2] - u * .8 + cos(j * 7.3) * .2); if (crowd.eye) M.lookAt(crowd.eye, wp, wup); else M.identity(); puff.setMatrixAt(n, M.scale(we.set(r, r, r)).setPosition(wp)); puff.setColorAt(n++, hue.setScalar(max(0, min(1, (1 - u) * 1.7)))); } } else for (const [i, [x, y, z, k = 1]] of now.smoke.entries()) for (let j = 0; j < 8 && n < 200; j++) { const a = (t * .07 + j / 8 + i * .13) % 1, s = (.22 + a * .75) * k * min(1, a * 8) * (1 - a * a * a); wp.set(x + a * 2.4 + sin(t + j + i) * .15, y + a * 4.5 * k, z - a * .8); if (crowd.eye) { const o = shift(wp.x, wp.y, wp.z); M.lookAt(crowd.eye, we.set(wp.x + o[0], wp.y + o[1], wp.z + o[2]), wup); } else M.identity(); puff.setMatrixAt(n++, M.scale(we.setScalar(s)).setPosition(wp)); } puff.count = n; puff.instanceMatrix.needsUpdate = true; if (puff.instanceColor) puff.instanceColor.needsUpdate = true;
      if (now.wagon) now.wagon.visible=day;
      if (!day) {
        if (alarm>=0 && alarm<3) for (const a of now.evac || []) {
          const d=max(0,alarm-a.delay)*3.4;
          if (d>=a.dist) continue;
          a.x=a.x0+sin(a.yaw)*d; a.z=a.z0+cos(a.yaw)*d;
          a.phase=d*3.3; a.t=alarm;
          pose(a); crowd.person(a);
        }
        return;
      }
      for (const m of folk) { m.t += dt;
        if (m.way) { m.at = (m.at + dt * 1.7) % (m.len * 2); const back = m.at < m.len, d = back ? m.at : m.len * 2 - m.at; let j = 1; while (j < m.D.length - 1 && m.D[j] < d) j++; const [a, b] = m.way[j - 1], [c, e] = m.way[j], q = (d - m.D[j - 1]) / (m.D[j] - m.D[j - 1]), yaw = atan2(c - a, e - b) + (back ? 0 : PI); let w = (yaw - m.yaw) % (PI * 2); if (w > PI) w -= PI * 2; if (w < -PI) w += PI * 2; m.yaw += w * min(1, dt * 5); m.x = a + (c - a) * q + cos(m.yaw) * (.55 + m.side * .3); m.z = b + (e - b) * q - sin(m.yaw) * (.55 + m.side * .3); m.phase += dt * 4.4; m.act = back ? 'idle' : 'carry'; m.sack = !back && !m.grain;
          if (m.grain) {
            now.wagon.position.set(m.x-sin(m.yaw)*2.34,0,m.z-cos(m.yaw)*2.34);
            now.wagon.rotation.y=m.yaw;
            now.load.visible=!back;
            m.act='idle';
          }
        }
        else if (m.act === 'melee') {
          const prev=m.swing||0, w=m.t*.8%1.35;
          m.swing=w<1?w:0;
          if (m.forge && prev<HIT && m.swing>=HIT) fx?.('spark',...m.forge);
        }
        else if (m.act==='tend') { m.crouch=.32+.29*sin(m.t*2.5); m.yaw=PI/2+.35*cos(m.t*2.5); }
        else if (m.diner) m.meal=Math.max(0,sin(m.t*1.65))**2;
        else if (m.act === 'idle' && !m.sack) m.yaw += sin(m.t * .5 + m.seed * 9) * dt * .12;
        pose(m); crowd.person(m);
        if (m.diner) crowd.bit(m.j[24],m.j[25]+.055,m.j[26],.23,SACK);
        if (m.sack) { const h = m.j; crowd.bit((h[21] + h[24]) / 2, (h[22] + h[25]) / 2 - .05, (h[23] + h[26]) / 2, .62, SACK); } }
    },
  }; return V2;
}
const SACK = new T.Color(0xcbb88c);
