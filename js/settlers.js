// 倖存者幹活用的東西、糧食堆，和敵將掉在地上的戰利品。規則在 realm.js、food.js、loot.js。
import * as T from '../lib/three.module.min.js';
import { S, G } from './game.js';
import { ROLE } from './realm.js';
import { LOOT } from './loot.js';
import { partOf } from './armoury.js';
import { Batch, barrel } from './castle.js';
const V = (x, y, z) => new T.Vector3(x, y, z), SACKS = [0xcbb88c, 0xbfa878, 0xd6c69c].map(c => new T.Color(c));
/** 每樣東西都放在人的正前方（z 往外）。 */
const GEAR = {
  smith(B, x, z) { B.cyl('log', x, 0, z + .95, .3, .34, .55, 10); B.box('iron', x, .55, z + .95, .62, .2, .28); B.box('iron', x + .36, .62, z + .95, .22, .12, .16); B.cyl('rubble', x - 1.2, 0, z + .5, .5, .55, .6, 9); B.cyl('glow', x - 1.2, .55, z + .5, .3, .38, .12, 8); barrel(B, x + 1.1, 0, z + .3); },
  healer(B, x, z) { for (const s of [-1, 1]) B.beam('log', V(x + s * .55, 0, z + .95), V(x + s * .1, 1.35, z + .95), .05); B.cyl('iron', x, .3, z + .95, .34, .24, .36, 10); B.cyl('glow', x, 0, z + .95, .2, .3, .2, 7); B.box('wood', x - 1, 0, z + .3, .6, .45, .4); for (let i = 0; i < 3; i++) B.cyl('canvas', x - 1.18 + i * .18, .45, z + .3, .06, .07, .18, 7); },
  farmer(B, x, z) { for (let r = 0; r < 3; r++) { B.box('soil', x, 0, z + .8 + r * .55, 2.1, .1, .3); for (let i = 0; i < 6; i++) B.cyl('straw', x - .9 + i * .36, .08, z + .8 + r * .55, .02, .1, .2 + (i % 3) * .05, 5); } for (const s of [-1, 1]) B.beam('log', V(x + s * 1.15, .3, z + .5), V(x + s * 1.15, .3, z + 2.2), .04); B.cyl('straw', x + .9, 0, z + .2, .24, .18, .26, 9); },
  mason(B, x, z) { B.box('stone', x, 0, z + .95, .95, .6, .55); B.box('stone', x + 1.05, 0, z + .7, .6, .4, .5, .3); B.box('stone', x - 1, 0, z + .8, .55, .35, .45, -.4); for (let i = 0; i < 5; i++) B.box('rubble', x - .5 + i * .25, 0, z + .5 + (i % 2) * .1, .1, .06, .1, i); },
  trader(B, x, z) { B.box('wood', x + 1.35, .5, z + .1, 1.1, .1, 1.6); for (const s of [-1, 1]) { B.box('wood', x + 1.35 + s * .55, .6, z + .1, .06, .35, 1.6); B.beam('log', V(x + 1.35 + s * .45, .55, z + .9), V(x + 1.35 + s * .4, .75, z + 1.9), .04); } for (const s of [-1, 1]) B.beam('dark', V(x + 1.35 + s * .62, .42, z + .1), V(x + 1.35 + s * .7, .42, z + .1), .42); B.box('canvas', x + 1.2, .6, z - .2, .5, .4, .5, .2); B.box('wood', x + 1.55, .6, z + .4, .4, .3, .4, .5); },
  scout(B, x, z) { for (const [a, b] of [[-.5, -.25], [.5, -.25], [-.5, .25], [.5, .25]]) B.beam('log', V(x + a, 0, z + .95 + b), V(x + a, .72, z + .95 + b), .04); B.box('wood', x, .72, z + .95, 1.25, .07, .75); B.box('canvas', x, .79, z + .95, .95, .015, .55, .06); B.box('iron', x + .3, .81, z + .85, .05, .02, .28, .7); },
  bard(B, x, z) { B.cyl('log', x, 0, z - .05, .28, .3, .42, 9); B.cyl('rubble', x + .1, 0, z + 1.5, .5, .55, .16, 9); B.cyl('glow', x + .1, .14, z + 1.5, .04, .24, .5, 6); },
};
export function makeSettlers(scene, mats) {
  let g = null, key = null; const M4 = new T.Matrix4(), sack = new T.InstancedMesh(new T.LatheGeometry([[0, 0], [.24, .02], [.33, .16], [.31, .36], [.2, .5], [.08, .55], [.14, .66], [.02, .62]].map(p => new T.Vector2(...p)), 12), new T.MeshStandardMaterial({ roughness: 1 }), 18); sack.castShadow = sack.receiveShadow = true; sack.frustumCulled = false; scene.add(sack);
  for (let i = 0; i < 18; i++) { const r = i < 8 ? 0 : i < 14 ? 1 : 2, c = i - [0, 8, 14][r], w = [4, 3, 2][r]; sack.setMatrixAt(i, M4.makeRotationY(i * 1.7).setPosition(2.7 + (c % w) * .66 + r * .33, r * .5, -18.9 + (c / w | 0) * .62 + r * .2)); sack.setColorAt(i, SACKS[i % 3]); } // 糧食堆：一袋約八份，看得出還剩多少
  return (crowd, shown, day) => {
    const k = S.folks.map(c => c.r).join(); if (k !== key) { key = k; if (g) { scene.remove(g); g.traverse(m => m.geometry && m.geometry.dispose()); } g = null; if (k) { const B = new Batch(); for (const c of S.folks) GEAR[c.r](B, ...ROLE[c.r].at); g = B.build(mats); scene.add(g); } }
    if (g) g.visible = shown; sack.visible = shown; sack.count = Math.min(18, Math.ceil(Math.max(0, S.food) / 8)); if (!shown) return;
    if (day) for (const m of [...G.folks, ...G.comers]) crowd.person(m);
    for (const o of G.loot) { const q = LOOT[o.k], c = new T.Color(q.hue), y = o.y + .02; if (q.arm === 'bow') crowd.seg('bow', o.x, y + .85, o.z, o.x + .25, y + 1.85, o.z, 0, 0, 1, c, 1.25, .2, 1.5); else if (q.arm === 'axe' || q.arm === 'hammer') crowd.seg(partOf(q.arm), o.x, y + .3, o.z, o.x + .12, y + 1.3, o.z, 1, 0, 0, c, 1.25, 1.25, 1); else if (q.arm) crowd.seg(partOf(q.arm), o.x, y + 1.35, o.z, o.x + .18, y + .37, o.z, 0, 0, 1, c, 1.25, 1.25, 1); else if (q.wear === 'boots') for (const s of [-1, 1]) crowd.seg('sabaton', o.x + s * .18, y + .12, o.z, o.x + s * .18, y + .22, o.z, s * .2, 0, 1, c, 1.7, 1.7, 1.7); else if (q.wear === 'cape') crowd.seg('cape', o.x, y + .25, o.z, o.x, y + 1.25, o.z, 0, 0, -1, c, 1.4); else if (q.wear === 'quiver') crowd.seg('quiver', o.x, y + .45, o.z, o.x + .3, y + 1.4, o.z, 0, 0, 1, c, 1.7, 1.7, 1.7); else crowd.seg('pauldron', o.x, y - .5, o.z, o.x, y + .5, o.z, 0, 0, 1, c, 1.5); }
  };
}
