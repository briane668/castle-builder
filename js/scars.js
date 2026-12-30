// 戰鬥痕跡：城門的裂損、牆頂的缺口、插著的箭，以及白天的修補。純規則，模型在 castle.js。
// S.scars = { wall: [{ x, n, fix }], door, boards, arrows }。n 是缺口大小 1～3，fix 是修補進度 0～1，修好的痕跡會留著。
import { LAY, wallTop } from './layout.js';
import { S, G, hooks, maxDoor } from './game.js';
const { abs, min, max, ceil } = Math;
export const newScars = () => ({ wall: [], piles: [], door: 0, boards: 0, arrows: [] });
export const gapW = g => .55 + g.n * .4; // 缺口的半寬
/** 城門破損 0～4：完好、裂開、掉木板、破大洞、撞倒。白天看還沒修完的部分。 */
export const doorLv = () => { if (G.day) return ceil(S.scars.door); const p = G.doorHp / maxDoor(); return p > .85 ? 0 : p > .6 ? 1 : p > .35 ? 2 : p > 0 ? 3 : 4; };
export function watchDoor() { const l = doorLv(), c = S.scars; if (l < c.door) c.boards = min(5, c.boards + 1); if (l !== c.door) { if (l === 4) unstick(a => atDoor(a)); c.door = l; } } // 戰鬥中修門也會釘上木板
const atDoor = a => abs(a.x) < 2 && a.z < 6 && a.z > LAY.gate.back - 1, unstick = f => { G.stuck = G.stuck.filter(a => !f(a)); };
/** 雲梯砸上來、敵人翻過去，牆頂就缺一塊；同一處會越來越大。 */
export function breach(x) {
  const w = S.scars.wall, W = wallTop(); let g = w.find(g => abs(g.x - x) < 1.3); if (g) { g.n = g.fix < 1 ? min(3, g.n + 1) : max(1, g.n - 1); g.fix = 0; } else w.push(g = { x, n: 1, fix: 0 });
  if (!G.day && G.t >= (G.nextBreachCall || 0)) {
    const guard=S.men.filter(m=>m.y>1 && !m.dead && !m.down && Math.hypot(m.x-x,m.z-LAY.wallZ)<9)
      .sort((a,b)=>abs(a.x-x)-abs(b.x-x))[0];
    if (guard) { hooks.bark?.(guard,x<0?'左牆有缺口！來人！':'右牆有缺口！來人！'); G.nextBreachCall=G.t+5; }
  }
  unstick(a => a.wall && a.y > W && abs(a.x - g.x) < gapW(g) + .2); const k = LAY.stage > 2 ? 'dust' : 'chips'; for (const d of [-.5, .5]) { hooks.fx(k, x + d, W + 1, LAY.wallZ + .9); hooks.fx('chip', x + d, W + 1, LAY.wallZ + .9); } hooks.sfx(LAY.stage > 2 ? 'wallHit' : 'wood');
}
/** 牆被挖塌：牆頂直接缺到最大。 */
export function cave(x) { breach(x); const g = S.scars.wall.find(g => abs(g.x - x) < 1.3); if (g) g.n = 3; }
/** 這個位置的牆頂有沒有掩護。 */
export const gapAt = x => S.scars.wall.some(g => g.fix < .6 && abs(g.x - x) < gapW(g));
/** 敵人的箭打在矮牆上。 */
export const crest = (x, y, z) => { const a = abs(x), W = wallTop(); return a > LAY.gateHalf && a < LAY.wallOut && z > LAY.wallZ + .5 && z < LAY.wallZ + 1.15 && y >= W - .1 && y < W + 1.1 && !gapAt(x); };
/** 箭插在牆或門上：往回退到表面。 */
export function lodge(a, x, y, z, hit) {
  if (LAY.stage > 0 && !(abs(a.x) < 2) && ((a.x * 57.3 + a.y * 31.7) % 1 + 1) % 1 > .6) return; // 石牆有些箭會彈開
  let u = 0, v = 1; for (let i = 0; i < 6; i++) { const m = (u + v) / 2; hit(x + (a.x - x) * m, y + (a.y - y) * m, z + (a.z - z) * m) ? v = m : u = m; } a.x = x + (a.x - x) * u; a.y = y + (a.y - y) * u; a.z = z + (a.z - z) * u; stick(a, 1);
}
export function stick(a, wall = 0) { const l = Math.hypot(a.vx, a.vy, a.vz); G.stuck.push({ x: a.x, y: a.y, z: a.z, dx: a.vx / l, dy: a.vy / l, dz: a.vz / l, big: a.big, bolt: a.pierce ? 1 : 0, wall }); const n = G.stuck.filter(q => !!q.wall === !!wall); if (n.length > 90) G.stuck.splice(G.stuck.indexOf(n[0]), 1); }
/** 打完收工：門板和橋上的箭拔掉，其他留著。 */
export function settle() { unstick(atDoor); keep(); }
export function keep() { const r = v => +v.toFixed(2); S.scars.arrows = G.stuck.map(a => [a.x, a.y, a.z, a.dx, a.dy, a.dz].map(r).concat(a.big ? 1 : 0, a.wall ? 1 : 0, a.bolt ? 1 : 0)); }
export function recall() { G.stuck = S.scars.arrows.map(([x, y, z, dx, dy, dz, big, wall, bolt]) => ({ x, y, z, dx, dy, dz, big, wall, bolt })); }

// ---- 白天修補：城門一組，牆頂同時最多兩處 ----
export const sites = () => { const c = S.scars, o = c.wall.filter(g => g.fix < 1).slice(0, 2).concat(c.piles.slice(0, 2)); if (c.door > 0) o.unshift('door'); return o; };
export function mend(dt) {
  const c = S.scars, L = sites(); if (!L.length) return;
  for (const g of L) if (g === 'door') { const l = ceil(c.door); c.door = max(0, c.door - dt / 3); if (ceil(c.door) < l) c.boards = min(5, c.boards + 1); } else g.fix = min(1, g.fix + dt / (6 + g.n * 3)); c.piles = c.piles.filter(g => g.fix < 1); if (!sites().length) hooks.mended();
}
export function finish() { const c = S.scars; if (c.door > 0) c.boards = min(5, c.boards + 1); c.door = 0; c.piles = []; for (const g of c.wall) g.fix = 1; } // 提早開戰就當作趕工完成
