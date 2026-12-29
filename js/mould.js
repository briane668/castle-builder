// 人海用的「翻模」：拿真正的敵人（同一副模型、骨架和倒地物理）各演一遍走路、站著、吼叫和中箭倒下，把每個部件每一格的位置錄進一張貼圖。
// 所以後排每個人和爬上牆的人長得一樣、動得一樣。改了敵人的模型或姿勢，這裡會自動跟著變。
import * as T from '../lib/three.module.min.js';
import { Crowd } from './people.js';
import { pose, PARTS } from './pose.js';
import { ragdoll, stepProps } from './react.js';
import { bornFoe, G, hooks } from './game.js';
/** 每段動作在貼圖裡從第幾格開始、有幾格。走路和站著會循環。 */
export const CLIP = { walk: [0, 16], idle: [16, 8], roar: [24, 8], die: [32, 16], drop: [48, 16] }, FRAMES = 64;
/** 站著呼吸一次幾秒、吼一聲幾秒、倒下錄幾秒。 */
export const BREATH = Math.PI * 2 / 1.7, ROAR = .75, FALL = 1.6;
const SHINY = /^(scrap|cleaver|axe|spear|plates|kettle|great|sword|cuirass|fauld|bascinet)/, RAGS = /^tatters/;

/** cast：[{ kind, seed, spear }]。回傳每個人的遠近兩種模型，和共用的動作貼圖。 */
export function castMoulds(cast) {
  const near = new Crowd(new T.Scene(), 8), far = new Crowd(new T.Scene(), 8, { far: true }), rows = [], out = [], Z = 50, was = { fx: hooks.fx, sfx: hooks.sfx, props: G.props }; hooks.fx = hooks.sfx = () => { };
  for (const c of cast) {
    const at = new Map(), first = rows.length, actor = () => bornFoe(c.kind, 0, Z, { seed: c.seed, spear: c.spear, yaw: 0, roar: 0 });
    const shoot = (f, col) => { near.begin(); near.person(f); for (const p of G.props) near.drop1(p); for (const k in near.p) { const q = near.p[k]; for (let i = 0; i < q.n; i++) { const id = k + i; let r = at.get(id); if (!r) { at.set(id, r = { k, row: rows.length, col: [...q.c.slice(i * 3, i * 3 + 3)], m: new Float32Array(FRAMES * 12) }); rows.push(r); } const a = q.a, o = i * 16, w = col * 12; for (let y = 0; y < 3; y++) { r.m[w + y * 4] = a[o + y]; r.m[w + y * 4 + 1] = a[o + 4 + y]; r.m[w + y * 4 + 2] = a[o + 8 + y]; r.m[w + y * 4 + 3] = a[o + 12 + y] - (y === 2 ? Z : 0); } } } };
    G.props = []; const f = actor(); let dirt = 0;
    for (let i = 0; i < 16; i++) { Object.assign(f, { mv: 1, phase: i / 16 * Math.PI * 2, t: 0 }); pose(f); shoot(f, i); }
    for (let i = 0; i < 8; i++) { Object.assign(f, { mv: 0, phase: 0, t: i / 8 * BREATH }); pose(f); shoot(f, 16 + i); }
    for (let i = 0; i < 8; i++) { Object.assign(f, { t: 0, roar: ROAR * (1 - i / 7) }); pose(f); shoot(f, 24 + i); }
    for (const [col, hit] of [[32, { part: 'head', b: 0, x: .6, y: .5, z: -3.4 }], [48, { part: 'torso', b: 1, x: -.8, y: .2, z: 2.2 }]]) { // 中箭往後仰倒、往前撲倒
      const d = actor(); G.props = []; Object.assign(d, { mv: 1, phase: 1, t: 0, vz: col > 40 ? 1.6 : .6 }); pose(d); d.dead = true; d.imp = hit; const b = PARTS.findIndex(p => p[0] === hit.part); d.arrows = [{ b, t: .6, d: [.1, .45, .9] }];
      for (let i = 0; i < 16; i++) { shoot(d, col + i); for (let q = 0; q < 6; q++) { ragdoll(d, FALL / 15 / 6); stepProps(FALL / 15 / 6); } }
    }
    { const s = (c.seed || .3) * 37 % 1; dirt = f.orc ? .2 + s * .18 : .03 + s * .13; } // 和 people.js 的 filth() 一樣髒
    out.push({ ...c, dirt, rows: [first, rows.length], near: body(near, at, dirt), far: body(far, at, dirt) });
  }
  Object.assign(hooks, { fx: was.fx, sfx: was.sfx }); G.props = was.props;
  const data = new Float32Array(FRAMES * rows.length * 3 * 4); rows.forEach((r, i) => { for (let c = 0; c < FRAMES; c++) for (let y = 0; y < 3; y++) data.set(r.m.subarray(c * 12 + y * 4, c * 12 + y * 4 + 4), ((i * 3 + y) * FRAMES + c) * 4); });
  const map = new T.DataTexture(data, FRAMES, rows.length * 3, T.RGBAFormat, T.FloatType); map.needsUpdate = true;
  for (const c of [near, far]) for (const k in c.p) { c.p[k].m.dispose(); }
  return { cast: out, map };
}
/** 把一個人的所有部件併成一個模型，每個頂點記得自己是第幾列動作。 */
function body(C, at, dirt) {
  const P = [], N = [], K = [], B = [];
  for (const r of at.values()) { let g = C.p[r.k].m.geometry; if (g.index) g = g.toNonIndexed(); const p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color; for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); K.push(c.getX(i) * r.col[0], c.getY(i) * r.col[1], c.getZ(i) * r.col[2]); B.push(r.row * 3, SHINY.test(r.k) ? 1 : 0, RAGS.test(r.k) ? 1 : 0, dirt); } }
  for (let i = 0; i < 9; i++) for (const q of [0, i + 1, i]) { const a = q * Math.PI * 2 / 9, w = q === 0 && i !== q ? 0 : .62 + .2 * Math.sin((q % 9) * 5.1); P.push(Math.sin(a) * w, .06, Math.cos(a) * w); N.push(0, 1, 0); K.push(.13, .008, .006); B.push(-1, 0, 0, 0); } // 倒下後身下的血
  const g = new T.InstancedBufferGeometry(); for (const [k, L, s] of [['position', P, 3], ['normal', N, 3], ['color', K, 3], ['aP', B, 4]]) g.setAttribute(k, new T.Float32BufferAttribute(L, s)); return g;
}
