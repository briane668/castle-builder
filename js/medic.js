// 傷兵：守軍不會死。倒地的人等同伴拖回帳篷包紮，歇一下就回到同一場仗；沒救到的人天亮歸隊。純規則，不碰畫面。
// 倒地的人留在 G.bodies，m.wound = { by 誰在救, bed 床位, lay 抬上床 0～1, tend 包紮秒數, done, rest 包紮後歇了幾秒 }。
import { LAY, MED, floors, wallTop } from './layout.js';
import { S, G, hooks, perch } from './game.js';
import { floorY } from './react.js';
import { pose } from './pose.js';
import { lives } from './realm.js';
import * as BN from './boon.js';
const { hypot, atan2, min, max, abs, sin, cos, PI } = Math;
export const REST = 6; // 包紮完歇幾秒
const TEND = () => 4.5 / ((lives('healer') ? 2 : 1) * (1 + .3 * BN.lv('heal'))); // 包紮幾秒
/** 重新站起來時剩幾成體力。 */
export const spirit = () => min(1, .55 + .15 * BN.lv('heal') + (lives('healer') ? .2 : 0));
const near = (o, y, r) => { let b = null, d = r; for (const f of G.foes) if (!f.dead && f.zone !== 'field' && f.zone !== 'climb' && abs(f.y - y) < 1.8) { const q = hypot(f.x - o.x, f.z - o.z); if (q < d) { d = q; b = f; } } return b; };
export function wound(m) { m.wound = { by: null, bed: -1, lay: 0, tend: 0, done: 0, rest: 0 }; m.downs = (m.downs || 0) + 1; }

// ---- 誰去救 ----
/** 走得到、離傷兵肩膀最近的地方。 */
function spot(p) {
  if (p.at.g === 'donjon' && p.y > 5) return { x: max(-3, min(3, p.x)), y: 0, z: -18.3 }; // 主塔頂的人，由塔裡的樓梯背到門口
  if (p.at.g[0] === 'k' && LAY.stage < 3 && p.y > wallTop() + 2) return { x: Math.sign(p.x) * 22.2, y: wallTop(), z: -4.4 }; // 瞭望台上的人，從牆上伸手拉下來
  const x = p.j[3], z = p.j[5], y = p.y, ramp = floors(x, z).some(f => abs(f[0] - y) < .8 && f[2].includes('>'));
  for (let r = 0; r < (ramp ? 7.5 : 2.6); r += .5) for (let i = 0; i < (r ? 10 : 1); i++) { const a = i * PI / 5, X = x + cos(a) * r, Z = z + sin(a) * r; for (const f of floors(X, Z)) if (!f[2].includes('>') && abs(f[0] - y) < .7 + (ramp ? r * 1.05 : 0)) return { x: X, y: f[0], z: Z }; } return null;
}
/** 再往前半步還有沒有地方踩。沒有就站在原地伸手。 */
const firm = (m, x, z) => { const d = hypot(x - m.x, z - m.z) || 1; return floors(m.x + (x - m.x) / d * .4, m.z + (z - m.z) / d * .4).some(f => abs(f[0] - m.y) < .8); };
/** 這個傷兵現在能不能救、該走到哪裡。旁邊有敵人就先不救。 */
export function reach(p) {
  const w = p.wound; if (!w || w.done || !p.j || !w.by && !w.lay && (!p.rag || p.rag.t < .8 || near(p, p.y, 6))) return null;
  return w.lay ? side(w.bed) : w.by ? w.by : spot(p);
}
export function rescues(add) {
  let n = max(1, S.men.length / 3 | 0); for (const p of G.bodies) { const w = p.wound; if (n <= 0 || w && w.aide) continue; const at = reach(p); if (!at) continue; n--; add('med' + p.name, 'med', at, 72, 1, { p, shout: w.lay ? '我來包紮！' : `我去救${p.name}！` }); }
}
export function letGo(m) { const p = m.med; m.med = null; if (p && p.wound && p.wound.by === m) { p.wound.by = null; if (!p.wound.lay) p.wound.bed = -1; if (p.rag) p.rag.drag = 0; } }
const bedAt = i => MED.beds[i] || MED.beds[MED.beds.length - 1], side = i => { const [x, z] = bedAt(i); return { x: x - .78, y: 0, z: z - .35 }; };
function freeBed() { const u = new Set(G.bodies.map(b => b.wound ? b.wound.bed : -1)); let i = 0; while (u.has(i)) i++; return i; }
/** 塔內的樓梯看不到，直接把傷兵放到門口的人身旁。 */
function carryDown(p, m) { const d = [m.x - p.j[0], .35 - p.j[1], m.z - .7 - p.j[2]]; for (const a of [p.j, p.rag && p.rag.p, p.rag && p.rag.q]) if (a) for (let i = 0; i < 45; i++) a[i] += d[i % 3]; p.x += d[0]; p.z += d[2]; p.y = 0; }
/** 救人的動作。回傳敵人代表要先放手去打，回傳 true 代表做完了。 */
export function rescue(m, j, dt, travel, stride, turn) {
  const p = j.p, w = p.wound; if (!w || w.done || (w.by && w.by !== m)) return true;
  const f = near(m, m.y, 5); if (f) { if (m.med) hooks.bark(m, '先擋住他們！'); letGo(m); return f; }
  if (!w.lay) {
    if (m.med !== p) {
      if (hypot(p.j[3] - m.x, p.j[5] - m.z) > 1 || abs(p.y - m.y) > 1) { if (hypot(p.j[3] - m.x, p.j[5] - m.z) < 3.2) m.wait += dt; if (m.wait < 2.5 && (!travel(m, j, dt, .5) || firm(m, p.j[3], p.j[5]) && !stride(m, p.j[3], p.j[5], 2.5, dt) && hypot(p.j[3] - m.x, p.j[5] - m.z) > .7)) return false; } // 隔著樓梯口繞不過去，就伸手把人拉過來
      if (p.at.g === 'donjon' && p.y > 5) carryDown(p, m);
      m.med = p; w.by = m; w.bed = freeBed(); m.way = null; m.back = m.yaw; hooks.bark(m, '撐住，我拖你回去！');
    }
    const [x, z] = bedAt(w.bed), end = travel(m, { x, y: 0, z: z - 1.45 }, dt, .3, 2.1), dx = p.j[0] - m.x, dz = p.j[2] - m.z; // 面向傷兵，倒退著拖
    m.back = m.yaw = turn(m.back, hypot(dx, dz) > .25 ? atan2(dx, dz) : m.back, dt * 5); m.act = 'drag'; if (end) { w.lay = .001; w.from = Float32Array.from(p.j); m.med = null; p.rag = null; } return false;
  }
  w.by = m; m.med = p; if (!travel(m, side(w.bed), dt, .2)) return false; m.yaw = turn(m.yaw, PI / 2, dt * 8); m.act = 'tend'; m.knee = min(1, (m.knee || 0) + dt * 4); w.tend += dt;
  if (w.tend < TEND()) return false; w.done = 1; p.band = 1; letGo(m); hooks.say(p, p.name + ' 包紮好了', 'gold'); hooks.sfx('build', p); G.crewDid.med = (G.crewDid.med || 0) + 1; return true;
}

// ---- 傷兵自己 ----
const lie = (a, i) => { const [x, z] = bedAt(i); Object.assign(a, { x, y: MED.h, z: z + 1.05, yaw: 0, act: 'lie', fall: 1, fallDir: -1, stag: 0, mv: 0, crouch: 0, lean: 0, knee: 0, tumble: 0, jolt: 0 }); };
/** 每格更新一個傷兵。回傳 true 代表已經躺在床上，不用再算關節物理。 */
export function patient(p, dt) {
  const w = p.wound; if (!w) return false; if (w.by && (!S.men.includes(w.by) && !G.aides.includes(w.by) || (!w.by.job || w.by.job.p !== p))) letGo(w.by);
  if (w.done && (w.rest += dt) > REST) { rise(p); return true; }
  if (w.lay) { p.t += dt; w.lay = min(1, w.lay + dt * 1.1); lie(p, w.bed); pose(p); if (w.lay < 1) { const k = w.lay * w.lay * (3 - 2 * w.lay); for (let i = 0; i < 45; i++) p.j[i] = w.from[i] + (p.j[i] - w.from[i]) * k; } return true; }
  const R = p.rag; if (!R) return false; R.sleep = 0; R.pins = null; const b = w.by, t = G.t + p.seed * 9;
  if (b && b.med === p && b.j) { R.drag = 1; p.y = max(b.y, floorY(R.p[3], R.p[4] - .3, R.p[5])); R.pins = [[3, 7], [4, 8]].map(([k, h]) => [k, b.j[h * 3], b.j[h * 3 + 1], b.j[h * 3 + 2], .5]); }
  else if (R.t > 1.6 && sin(t * .9) > -.3) R.pins = [[7, R.p[9] + sin(t * 2.3) * .22, R.p[10] + .62, R.p[11] + cos(t * 1.7) * .15, .1]]; // 還活著：舉手求救
  return p.act === 'lie';
}

// ---- 重新上場 ----
let make, place, open; export const setup = (a, b, c) => { make = a; place = b; open = c; };
/** 倒下的人帶著原本的名字、戰績和兵種重新站起來。 */
const again = (p, at) => { const m = make(p.kind, at, { at, cls: p.cls, name: p.name, from: p.from, vet: p.vet, served: p.served, kills: p.kills, shots: p.shots, hits: p.hits, downs: p.downs, seed: p.seed, ...p.merc ? { merc: 1 } : {} }); m.beforeRank = p.beforeRank; m.band = 1; S.men.push(m); return m; };
/** 包紮完歇口氣，同一場仗就從床邊走回崗位。塔頂的人從塔門的樓梯上去。 */
function rise(p) {
  const foot = spot(p), b = side(p.wound.bed); G.bodies = G.bodies.filter(b => b !== p); const m = again(p, p.at); m.hp = m.max * spirit(); G.risen++;
  if (perch(m)) m.door = foot; Object.assign(m, b, { zone: 'yard', away: 1, way: null, goal: null, yaw: 0 }); pose(m); hooks.bark(m, '我還能打！'); hooks.sfx('build', m);
}
/** 天亮：還倒著的人全部養好歸隊，纏著繃帶過一天。回傳名字。 */
export function dayBreak() { const L = G.bodies.filter(b => b.wound); G.bodies = G.bodies.filter(b => !b.wound); for (const p of L) again(p, open(p)); return { hurt: L.map(p => p.name), risen: G.risen }; }
