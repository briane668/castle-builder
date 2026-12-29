// 城門外堡：城門前的小院子、外門、門衛，和敵人在院子內外怎麼走。純規則，不碰畫面。
import { S, G, hooks, openPosts, postOf } from './game.js';
import { LAY, BARB, CITY } from './layout.js';
import { turn } from './util.js';
const { abs, hypot, atan2, min, max, sign, PI } = Math;

export const maxBarb = () => [0, 180, 380, 640][S.up.barb || 0];
/** 站在院子裡（外門和城門之間的地面）。 */
export const inCourt = f => LAY.barb > 0 && abs(f.x) < 4.3 && f.z > .3 && f.z < BARB.gate;
export const court = () => G.foes.filter(f => !f.dead && (f.zone === 'field' && inCourt(f) || 'B' === f.zone || f.zone === 'bup'));

// ---- 敵人的路 ----
/** 要從外門進來的人：在側邊就先繞到正面，再對準門口。回傳先走到的點，不用繞就是 null。 */
export function toGate(f) {
  if (!LAY.barb || f.z > 12.9 || abs(f.x) <= 1.7 || inCourt(f)) return null; if (f.z > 10.7) return { x: f.lane, z: 12.2 };
  return abs(f.x) < 7 ? { x: sign(f.x) * 7.6, z: max(f.z, 1.5) } : { x: f.x, z: 12.4 };
}
/** 要去 tx 那面牆的人：不能穿過外堡，從前面繞。 */
export function skirt(f, tx) {
  const s = sign(tx), a = abs(f.x); if (!LAY.barb || f.z > 15 || sign(f.x) === s && a > 6.4) return null;
  if (f.z >= 12.4) return { x: s * 7.8, z: 12.9 }; if (a > 6.4) return { x: f.x, z: 12.9 }; return leave(f) || { x: f.x, z: 12.9 };
}
/** 人擠人的時候，外門和外堡的牆擋得住，不會被擠穿。 */
export function keepOut(f) {
  if (!LAY.barb || f.z < .7 || f.z > 10.6) return; const s = sign(f.x) || 1, a = abs(f.x);
  if (a > 5) { if (a < 5.8) f.x = s * 5.8; } else if (G.barbHp > 0) f.z = 10.6;
  else if (f.z > 8.7 && a > 1.55) { if (f.z > 9.8) f.z = 10.6; else if (a < 2.1) f.x = s * 1.55; else f.z = 8.7; } else if (a > 4.15) f.x = s * 4.15;
}
/** 從院子裡走出外門。 */
export const leave = f => !LAY.barb || f.z > 11 || abs(f.x) > 4.4 ? null : abs(f.x) > 1.4 ? { x: f.lane, z: min(f.z, 8) } : { x: f.x, z: 12.9 };
/** 外堡牆頂是ㄇ字形，換邊要先走到轉角。 */
export function corner(o, p) {
  const at = q => q.z > 8.7 ? 0 : sign(q.x), a = at(o), b = at(p); if (a === b) return null;
  const s = a || b; return a === 0 && abs(o.x - s * BARB.x) < .35 ? null : { x: s * BARB.x, z: 9.3 };
}
/** 牆頂上有人（守軍或英雄），敵人才會想爬上去。 */
export const manned = () => S.men.some(m => m.zone === 'B') || G.heroes.some(h => h.zone === 'B' && !(h.down > 0));
const climbers = () => G.foes.filter(o => !o.dead && (o.zone === 'B' || o.zone === 'bup' || o.stair));
/** 外門破了之後，院子裡的人順著梯子爬上外堡牆頂，一次最多兩個，而且走同一邊。 */
export function scale(f) {
  if (!inCourt(f) || G.barbHp > 0 || !(f.seed < .6) || f.armor || f.z < 3.4 || !manned()) return false;
  const U = climbers(); if (U.length >= 2) return false; if (!U.length) G.barbSide = sign(f.x) || 1; f.stair = 1; return true;
}
/** 爬梯子的一格。up 是往上或往下，回傳 true 代表到了。 */
export function rungs(f, up, dt, cx, ch) { // 給了 cx、ch 就是外城牆內側的梯子
  if (cx) { f.s = min(1, max(0, f.s + (up ? dt : -dt) / 1.9)); f.act = 'climb'; f.mv = 0; f.yaw = 0; f.phase += dt * 5; f.x = (sign(f.x) || 1) * cx; f.z = CITY.z - 2.2 + 1.5 * f.s; f.y = ch * f.s; return up ? f.s >= 1 : f.s <= 0; }
  const s = sign(f.x) || 1; f.s = min(1, max(0, (f.s || 0) + (up ? dt : -dt) / 1.6)); f.act = 'climb'; f.mv = 0; f.yaw = s * PI / 2; f.phase += dt * 5; f.x = s * (3.45 + .85 * f.s); f.z = BARB.stair; f.y = BARB.h * f.s; return up ? f.s >= 1 : f.s <= 0;
}

// ---- 撤退 ----
/** 敵人往外堡牆頂爬，弓弩手就從塔裡的樓梯退回城門。step 是守軍換位置的函式。 */
export function retreat(shift) {
  G.shun = LAY.barb && climbers().length ? G.barbSide < 0 ? 'L' : 'R' : ''; if (!G.shun) return; const used = []; // 撤退不經過敵人那邊的梯口
  for (const m of S.men) if (m.kind !== 'sword' && postOf(m).zone === 'B') {
    const p = openPosts(false).filter(p => p.zone === 'top' && p.z > -6 && abs(p.x) < 11 && !S.men.some(o => o.spot && hypot(o.spot.x - p.x, o.spot.z - p.z) < .8)).sort((a, b) => hypot(a.x - m.x, a.z - m.z) - hypot(b.x - m.x, b.z - m.z))[0] || { x: used.length * .9 - 1.8, y: 0, z: -12.4, face: 0, yard: 1, zone: 'yard' };
    used.push(p); shift(m, p, '外堡守不住了，退回城門！');
  }
}

// ---- 門衛 ----
/** 兩名門衛不佔兵額：白天站崗、烤火，開戰頂住外門，快破時爬梯撤進塔裡。 */
export function porters() {
  G.shun = '';
  G.porters = LAY.barb ? [-1, 1].map(s => ({ s, x: s * 2.45, y: 0, z: 11.1, yaw: 0, act: 'idle', kind: 'sword', mine: 1, tier: S.stage, seed: s < 0 ? .31 : .77, t: s + 1, phase: 0, mv: 0, leg: 0 })) : [];
}
export const braced = () => (G.porters || []).filter(o => !o.leg && abs(o.x) < 1.2).length;
const WAY = s => [[s * 3.45, 5.2], [s * 4.3, 5.2], [s * 4.6, 1.2], [s * 4.55, .3]];
export function portersStep(dt) {
  for (const o of G.porters) {
    o.t += dt; o.unarmed = 0; const walk = (x, z, sp) => { const dx = x - o.x, dz = z - o.z, d = hypot(dx, dz); if (d < .08) { o.mv = max(0, o.mv - dt * 6); return true; } const q = min(d, sp * dt); o.x += dx / d * q; o.z += dz / d * q; o.phase += q * 2.6; o.mv = 1; o.yaw = turn(o.yaw, atan2(dx, dz), dt * 10); return false; };
    if (G.day) { o.act = 'idle'; if (o.t % 40 < 26 || o.s < 0) { if (o.x * o.s < 1.9 && o.z < 10.6 ? walk(o.s * 1.1, 10.8, 2) && walk(o.s * 2.45, 11.1, 2) : walk(o.s * 2.45, 11.1, 2)) o.yaw = turn(o.yaw, 0, dt * 5); } else if (o.z > 10.6 && o.x > 1.15 ? !walk(1.1, 10.5, 2) && 0 : walk(2.5, 6.1, 2)) { o.act = 'sit'; o.yaw = turn(o.yaw, PI, dt * 5); } continue; }
    if (!o.leg) { if (o.z > 10 && abs(o.x) > 1.15) { walk(o.s * 1.05, 10.5, 4); continue; } if (walk(o.s * .85, 8.75, 4)) { o.yaw = turn(o.yaw, 0, dt * 8); o.act = 'push'; o.unarmed = 1; } else o.act = 'idle'; if (G.barbHp < maxBarb() * .2) { o.leg = 1; if (o.s > 0) hooks.bark(o, '門要破了，快上梯子！'); } continue; }
    const w = WAY(o.s)[o.leg - 1]; if (!w) { o.gone = 1; continue; }
    if (o.leg === 2) { o.act = 'climb'; o.yaw = o.s * PI / 2; o.phase += dt * 6; o.y = min(BARB.h, o.y + dt * 3); o.x = o.s * (3.45 + .85 * o.y / BARB.h); if (o.y >= BARB.h) o.leg = 3; } else { o.act = 'idle'; if (walk(...w, 5)) o.leg++; }
  }
}
