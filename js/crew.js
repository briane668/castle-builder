// 守軍自己找事做：城裡每件待辦是一張工作單，每隔一下分派給最適合的人。純規則，不用 LLM，也不碰畫面。
import * as RG from './range.js';
import { slash, burst } from './gore.js';
import * as D from './keep.js';
import { viaHole, SIDE, CITY, BARB, LAY, MACH, WATCHH, KEEPH, floors, navOf, wallTop, bayOf, viaBay } from './layout.js';
import { liftOn, board, ride } from './inside.js';
import { fallBack } from './city.js';
import { load, riders, beat, heave, topMan, lid } from './ladder.js';
import { retreat } from './outer.js';
import { alarmed, isSide, zoneOf } from './flank.js';
import { spotIn, prey, bombard } from './wall.js';
import { above, key, digging, pelt } from './brutes.js';
import * as X from './game.js';
import { turn } from './util.js';
import { rescues, rescue, reach, letGo } from './medic.js';
import { stoneK, tally } from './estate.js';
import { pose } from './pose.js';
import { blow, gash } from './react.js';
const { G, S, hooks } = X, { hypot, atan2, min, max, abs, sin, cos, random, ceil, round } = Math;

// ---- 路線：路點連成網，守軍和測試機器人共用。換階段就重建 ----
export const N = {}; let LINK = {}, memo = {}, built = '';
export function nav() { const key = LAY.stage + ':' + LAY.barb + ':' + LAY.city + ':' + (LAY.watch ? [LAY.watch.L, LAY.watch.R] : ''); if (built === key) return; built = key; for (const k in N) delete N[k]; LINK = {}; memo = {}; const m = navOf(); Object.assign(N, m.N); for (const [a, b] of m.E) { (LINK[a] ||= []).push(b); (LINK[b] ||= []).push(a); } }
export { liftOn as ladderTo } from './inside.js';
const len = (a, b) => hypot(N[a][0] - N[b][0], N[a][1] - N[b][1], N[a][2] - N[b][2]);
/** 站在哪個分區。斜坡回傳「低>高」。 */
export function regOf(o) { nav(); let b = null, d = .95; for (const f of floors(o.x, o.z)) { const q = abs(f[0] - o.y); if (q < d) { d = q; b = f[2]; } } return b || N[nearNode(o.x, o.y, o.z)][3]; }
export const nearNode = (x, y, z, reg) => { nav(); let b = 'yard', d = 1e9; for (const k in N) { if (reg && N[k][3] !== reg) continue; const q = hypot(N[k][0] - x, (N[k][1] - y) * 5, N[k][2] - z); if (q < d) { d = q; b = k; } } return b; };
export function route(from, to) { // 最短路，結果記起來
  nav(); const x = G.shun ? 'x' + G.shun + 'y' + G.shun : '', id = from + '>' + to + x; if (memo[id]) return memo[id]; const D = { [from]: 0 }, P = {}, Q = new Set([from]), end = new Set();
  while (Q.size) { let u = null; for (const k of Q) if (!u || D[k] < D[u]) u = k; Q.delete(u); end.add(u); if (u === to) break; for (const v of LINK[u]) if (!end.has(v) && !(x && (u + v === x || v + u === x))) { const d = D[u] + len(u, v); if (d < (D[v] ?? 1e9)) { D[v] = d; P[v] = u; Q.add(v); } } }
  const path = [to]; while (path[0] !== from) { if (!P[path[0]]) return { path: [from], d: 999 }; path.unshift(P[path[0]]); } return memo[id] = { path, d: D[to] };
}
const from = m => { const r = regOf(m); if (!r.includes('>')) return nearNode(m.x, m.y, m.z, r); const [a, b] = r.split('>'); return abs(N[a][1] - m.y) < abs(N[b][1] - m.y) ? a : b; }; // 在樓梯半路就先走完樓梯
const same = (m, p) => { const r = regOf(m); return !r.includes('>') && r === regOf(p); };
const far = (m, p) => same(m, p) ? hypot(m.x - p.x, m.z - p.z) : route(from(m), nearNode(p.x, p.y, p.z, regOf(p))).d + 1;
function stride(m, x, z, sp, dt) { // 朝一點走，順著樓梯上下
  const w = viaHole(m, { x, z }); if (w) { x = w.x; z = w.z; }
  const dx = x - m.x, dz = z - m.z, d = hypot(dx, dz); if (d < .12) return true; const k = min(1, sp / (m.steep || 1) * dt / d), mx = dx * k, mz = dz * k; m.x += mx; m.z += mz; m.yaw = turn(m.yaw, atan2(dx, dz), dt * 10); m.mv = min(1, (m.mv || 0) + dt * 6); m.phase += dt * sp * 2.2;
  let b = null; for (const f of floors(m.x, m.z)) if (abs(f[0] - m.y) < .8 && (!b || f[0] > b[0])) b = f; if (b) { m.steep = 1 + abs(b[0] - m.y) / (hypot(mx, mz) || 1) * .55; m.y = b[0]; m.zone = b[1]; } return false;
}
/** 同一片地面上直線走不通時，用小格子找路：繞開水井、房子、樓梯腳和牆頂內緣。腳下最高的那片地面要還是同一片，才算走得過去。 */
const CELL = .4, seen = new Map(); let seenKey = '';
const on = (r, y, x, z) => { let b = null; for (const f of floors(x, z)) if (abs(f[0] - y) < .8 && (!b || f[0] > b[0])) b = f; return !!b && b[2] === r; };
const open = (r, y, i, j) => { const k = r + i + ',' + j; let v = seen.get(k); if (v === undefined) seen.set(k, v = [[0, 0], [.18, 0], [-.18, 0], [0, .18], [0, -.18]].every(o => on(r, y, i * CELL + o[0], j * CELL + o[1]))); return v; };
const direct = (r, y, ax, az, bx, bz) => { // 中段左右各留出肩膀的寬度
  const d = hypot(bx - ax, bz - az), n = ceil(d / .1), sx = (bz - az) / d * .15, sz = (ax - bx) / d * .15; for (let i = 1; i < n; i++) { const x = ax + (bx - ax) * i / n, z = az + (bz - az) * i / n, e = min(i, n - i) * d / n; if (!on(r, y, x, z) || e > .4 && !(on(r, y, x + sx, z + sz) && on(r, y, x - sx, z - sz))) return false; } return true;
};
export function gridWay(m, p) {
  if (m.y > 7.5 && LAY.stage) return null; // 塔頂有樓梯口，由 viaHole 繞
  const r = regOf(m), y = m.y, key = [built, LAY.barr, LAY.bays.length, LAY.inner, LAY.murder].join(); if (key !== seenKey) { seen.clear(); seenKey = key; } if (direct(r, y, m.x, m.z, p.x, p.z)) return null;
  const cell = q => { const a = round(q.x / CELL), b = round(q.z / CELL); let o = null, d = 1e9; for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) if (open(r, y, a + i, b + j)) { const e = hypot((a + i) * CELL - q.x, (b + j) * CELL - q.z); if (e < d) { d = e; o = [a + i, b + j]; } } return o; };
  const a = cell(m), b = cell(p); if (!a || !b) return null; const from = new Map([[b + '', null]]), Q = [b]; // 從終點往回找，每格就知道下一步
  for (let h = 0; h < Q.length && !from.has(a + ''); h++) { const [i, j] = Q[h]; for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const n = [i + u, j + v]; if (!from.has(n + '') && open(r, y, ...n) && (!u || !v || open(r, y, i + u, j) && open(r, y, i, j + v))) { from.set(n + '', Q[h]); Q.push(n); } } }
  if (!from.has(a + '')) return null; const way = []; for (let c = a; c; c = from.get(c + '')) way.push([c[0] * CELL, 0, c[1] * CELL]);
  const out = [way[0]]; for (let i = 0; i < way.length - 1;) { let k = way.length - 1; while (k > i + 1 && !direct(r, y, way[i][0], way[i][2], way[k][0], way[k][2])) k--; out.push(way[i = k]); } if (out[1] && direct(r, y, m.x, m.z, out[1][0], out[1][2])) out.shift(); return out; // 拉直，不走鋸齒
}
/** 外城牆：直線會越過垛口時，先回到牆頂中線再走。 */
function viaLane(m, p) {
  if (m.zone !== 'C') return null; const dx = p.x - m.x, dz = p.z - m.z, n = hypot(dx, dz) / .3 | 0; let i = 1; while (i <= n && floors(m.x + dx * i / (n + 1), m.z + dz * i / (n + 1)).some(f => abs(f[0] - CITY.h) < .5)) i++;
  return i > n ? null : abs(m.z - CITY.z) > .3 ? { x: m.x, z: CITY.z } : { x: p.x, z: CITY.z };
}
export function travel(m, p, dt, r = .15, sp = 3.9) {
  if (m.lift) { ride(m, dt); return false; } // 爬到一半先爬完
  if (LAY.bays.length) { const v = viaBay(m, p); if (v && (bayOf(m) !== null || same(m, p))) { m.goal = null; m.way = null; stride(m, v.x, v.z, sp, dt); return false; } }
  if (same(m, p)) { const v = viaLane(m, p); if (v) { stride(m, v.x, v.z, sp, dt); return false; } const g = (p.x | 0) + ',' + (p.z | 0); if (m.goal !== g || !m.way) { m.goal = g; m.way = gridWay(m, p) || []; } // way 被清成 null 代表中途換過工作，要重新找路
    if (m.way.length) { const n = m.way[0]; if (stride(m, n[0], n[2], sp, dt)) m.way.shift(); return false; } if (hypot(m.x - p.x, m.z - p.z) < r) { m.mv = max(0, (m.mv || 0) - dt * 6); return true; } stride(m, p.x, p.z, sp, dt); return false; }
  if (m.goal) { m.goal = null; m.way = null; } const to = nearNode(p.x, p.y, p.z, regOf(p)); if (!m.way || m.wayTo !== to) { m.wayTo = to; m.way = route(from(m), to).path.slice(); const [a, b] = m.way; if (b && !regOf(m).includes('>') && N[a][3] === N[b][3] && hypot(m.x - N[b][0], m.z - N[b][2]) < len(a, b)) m.way.shift();
    const t = N[m.way[0]]; if (t && regOf(m) === t[3]) m.way.unshift(...gridWay(m, { x: t[0], y: t[1], z: t[2] }) || []); }
  if (!m.way.length) { m.way = null; stride(m, p.x, p.z, sp, dt); return false; } const w = m.way[0], n = N[w] || w; if (stride(m, n[0], n[2], sp, dt)) { m.way.shift(); const nx = m.way[0], l = N[w] && N[nx] && liftOn(w, nx); if (l) board(m, l); else if (N[nx] && (nx.startsWith('cy') || String(w).startsWith('cy')) && N[nx][3] === regOf(m)) m.way.unshift(...gridWay(m, { x: N[nx][0], y: N[nx][1], z: N[nx][2] }) || []); } return false;
}

// ---- 工作單 ----
const alive = f => !f.dead, inGate = f => alive(f) && f.zone === 'field' && abs(f.x) < 2.2 && f.z < -1.5, ramIn = () => G.teams.some(t => t.kind === 'ram' && t.z < -.8), mine = p => { return G.heroes.some(h => !(h.down > 0) && !h.stag && abs(h.y - p.y) < 1 && hypot(h.x - p.x, h.z - p.z) < 1.9); }; // 英雄在那裡，就讓給英雄
const SHOUT = { push: '我去推雲梯！', fight: '擋住他們！', stone: '丟石頭！', drop: '砸他們！', sap: '他們在挖牆，砸爛那座木棚！', door: '我去修門！', keep: '我去補塔門！', winch: '放閘門！', bal: '弩砲交給我！', cat: '投石車交給我！' };
/** 要攔住 f，該站到哪裡。 */
const meet = f => ({ x: f.x, y: f.zone === 'yard' || f.zone === 'stairs' ? 0 : f.zone === 'B' ? BARB.h : f.zone === 'C' ? CITY.h : isSide(f.zone) ? SIDE.h : wallTop(), z: f.zone === 'stairs' ? min(f.z, -6 - LAY.run) : f.zone === 'yard' || f.zone === 'B' || f.zone === 'C' || isSide(f.zone) || bayOf(f) !== null ? f.z : min(f.z, -4.4) });
/** 推這架雲梯要站在哪裡。 */
export const rungTop = (l, dx = 0) => l.fs ? { x: l.fs * SIDE.walk, y: SIDE.h, z: (l.wz ?? l.z) + dx } : ({ x: l.x + dx, y: l.city ? CITY.h : wallTop(), z: l.city ? CITY.z - .5 : -4.55 });
function jobs() {
  const W = wallTop(), o = [], add = (id, k, p, u, n = 1, x = {}) => o.push({ id, k, x: p.x, y: p.y, z: p.z, u, n, ...x });
  for (const l of G.ladders) if (!l.gone && l.up > .35) { const p = rungTop(l); if (!mine(p)) add('push' + lid(l), 'push', p, 100, l.rubble ? 3 : min(3, 1 + (load(l) > .4) + (load(l) > 1.4)), { l, ...l.rubble ? { shout: '守住缺口！' } : {} }); }
  for (const z of ['L', 'R', 'sL', 'sR', 'B', 'C', 'yard']) { const F = G.foes.filter(f => alive(f) && f.zone === z || z === 'yard' && alive(f) && f.zone === 'stairs'); if (F.length) add('fight' + z, 'fight', meet(F[0]), 95, z === 'B' ? 2 : z === 'C' ? min(5, F.length + 1) : min(8, F.length + 2), { zone: z, f: F[0] }); }
  // 還沒打起來就先過去等：雲梯要架的牆段、快被撞開的城門
  for (const t of G.teams) if (t.fs) { if (t.crew.length && t.z < SIDE.seen - 2) add('wait' + zoneOf(t.fs) + t.wz, 'wait', rungTop(t, 1), 42, 2, { shout: '他們繞到側面了，過去支援！' }); } else if (t.kind === 'ladder' && LAY.city && t.z > CITY.z) { if (t.cx && t.crew.length && t.z < 46 && G.cityHp > 0) add('wait' + t.cx, 'wait', rungTop({ x: t.cx, city: 1 }, -.9 * Math.sign(t.cx)), 42, 1, { shout: '他們要爬這裡，過去支援！' }); } else if (t.kind === 'ladder' && t.crew.length && t.z < 20) add('wait' + t.wx, 'wait', { x: t.wx - .9 * Math.sign(t.wx), y: W, z: -4.55 }, 42, 2, { shout: '他們要爬這裡，過去支援！' });
  for (const t of G.teams) if (digging(t)) { const p = above(t); add('sap' + key(t), 'sap', p, 99, mine(p) ? 1 : 2, { t }); }
  for (const l of G.ladders) if (!l.gone && riders(l).length) add('wait' + (l.fs ? l.side + l.z : l.x), 'wait', rungTop(l, l.fs ? 1.2 : -1.2 * Math.sign(l.x)), 60, l.city ? 2 : 3, { shout: '我去支援！' });
  if (G.doorHp / X.maxDoor() < .5 && G.foes.some(inGate)) add('waitG', 'wait', { x: 0, y: 0, z: LAY.doorZ - 3.6 }, 55, 4, { shout: '城門快破了，過來擋！' });
  for (const b of LAY.bays) { const n = prey(b).length, p = spotIn(b); if (n && !mine(p)) add('drop' + b, 'drop', p, G.ladders.some(l => !l.gone && abs(l.x - b) < 2 && riders(l).length > 1) ? 101 : 56 + min(12, n * 3), 1, { b }); }
  const n = G.foes.filter(inGate).length, d = G.doorHp / X.maxDoor(); if (S.up.murder && MACH.stone && (n > 1 || ramIn()) && G.murderCd < 3 && !mine(MACH.stone)) add('stone', 'stone', MACH.stone, 80);
  if (G.doorHp > 0 && d < .8 && G.wood > 0 && !mine(MACH.door)) add('door', 'door', { ...MACH.door, x: .9 }, d < .4 ? 85 : 65);
  if (G.keepHp < D.maxKeep() * .8 && G.wood > 0 && !G.foes.some(f => alive(f) && f.zone === 'yard') && !mine(MACH.keep)) add('keep', 'keep', { ...MACH.keep, x: .9 }, 70);
  if (d < .45 && MACH.winch && G.doorHp > 0 && !G.portWant && G.portHp > 0 && !ramIn() && G.t - (G.winchT ?? -99) > 20 && !mine(MACH.winch)) add('winch', 'winch', MACH.winch, 75);
  rescues(add); if (G.foes.some(f => alive(f) && f.z > 9)) for (const e of G.eng) if (!mine(MACH[e.id])) add('eng' + e.id, e.kind, MACH[e.id], 45, 1, { e }); return o;
}
const SKILL = { sword: { wait: 20, push: 18, fight: 40, med: 4, door: 14, keep: 14, stone: 0, drop: 24, sap: 24, winch: 6, bal: -20, cat: -5 }, archer: { wait: -90, push: 0, fight: -90, med: 0, door: -6, keep: -6, stone: 10, drop: 0, sap: -4, winch: 0, bal: 14, cat: 8 } };
/** 內外牆的守軍各顧各的，不會丟下自己的牆跑去另一邊。 */
const inCity = o => LAY.city && (abs(o.x) > 30 || o.z > 9 && !(LAY.barb && abs(o.x) < 8 && o.z < 12)) ? 1 : 0;
function dispatch() {
  const L = jobs().sort((a, b) => b.u - a.u), by = Object.fromEntries(L.map(j => [j.id, j]));
  for (const m of S.men) if (m.job) { const j = by[m.job.id]; if (j) Object.assign(m.job, j); else done(m); }
  for (const j of L) for (let c = S.men.filter(m => m.job && m.job.id === j.id).length; c < j.n; c++) {
    let b = null, bs = 0; for (const m of S.men) { if (X.perch(m) || m.med && !(j.k === 'fight' && far(m, j) < 9)) continue; if ((j.zone === 'B' || j.zone === 'C') && m.kind !== 'sword') continue; if (inCity(j) !== inCity(X.postOf(m)) && inCity(j) + inCity(X.postOf(m)) > 0 && (j.k !== 'med' || inCity(j))) continue; if (j.k === 'sap' && m.kind !== 'sword' && far(m, j) > 14) continue; if (j.k === 'drop' && (m.job && m.job.k === 'drop' || m.kind !== 'sword' && far(m, j) > 6)) continue; if (m.job && (m.job.id === j.id || m.job.u + (far(m, j) < 6 ? 0 : 25) >= j.u)) continue; const s = j.u + (SKILL[m.kind] || SKILL.archer)[j.k] - far(m, j) * 1.7; if (s > bs) { bs = s; b = m; } } if (!b) break;
    letGo(b); b.rock = 0; if (!b.job) Object.assign(b, { st: 'look', tm: .3, target: null, draw: 0, raise: 0, reach: 0, wind: 0, crouch: 0 }); b.job = { ...j }; b.away = 1; b.way = null; b.wait = 0; if (j.k !== 'fight' || c === 0) hooks.bark(b, j.shout || SHOUT[j.k]);
  }
}
const done = m => { letGo(m); m.job = m.hunt = null; m.way = null; m.act = m.kind === 'sword' ? 'melee' : 'bow'; m.swing = m.rock = 0; };
export const helper = id => { const m = S.men.find(m => m.job && m.job.id === id); return m ? m.name : null; };

const shift = (m, p, t) => { m.spot = p; m.away = 1; m.way = null; Object.assign(m, { st: 'look', tm: .3, target: null, draw: 0, raise: 0 }); hooks.bark(m, t); };
/** 弓弩手在現在的位置沒得射（人在內院，或箭會撞到自己的城牆），就近換到空的前緣。 */
const safe = p => (p.zone !== 'B' || G.barbHp > 0) && p.zone !== 'C' && (!isSide(p.zone) || !LAY.city && alarmed(Math.sign(p.x))); // 外門破了就不再往外堡派人
/** 站到 p 真的射得到人：在射程內，箭也不會撞到自己的城牆。 */
const clear = (m, p) => { const o = { ...m, x: p.x, y: p.y, z: p.z, nook: null }, v = RG.BOWS[RG.bowOf(m)].v; return X.prey(o).some((f, i) => i < 24 && alive(f) && f.zone !== 'yard' && RG.can(o, f) && !X.walled(o, X.aimFrom(o, f, 'torso', v), v)); };
function seek() {
  if (!G.foes.some(f => alive(f) && f.zone === 'field' && f.z < 50)) return; let free = null;
  // 一邊的牆被大批敵人爬上來，另一邊閒著的弓弩手過來幫忙射
  const hot = s => G.foes.filter(f => alive(f) && f.x * s > 5 && (f.zone === 'climb' || f.zone === 'L' || f.zone === 'R' || isSide(f.zone))).length, w = hot(-1), e = hot(1), s = max(w, e) > 3 && max(w, e) > 2 * min(w, e) ? (w > e ? -1 : 1) : 0;
  if (s && G.t - (G.aidT ?? -9) > 3) { G.aidT = G.t; const P = X.openPosts(false).filter(p => safe(p) && p.x * s > 0 && p.y !== KEEPH && (LAY.stage > 2 || p.y !== WATCHH) && !S.men.some(o => o.spot && hypot(o.spot.x - p.x, o.spot.z - p.z) < .8)); let b = null, d = 1e9; for (const m of S.men) if (m.kind !== 'sword' && !m.job && !m.away && !X.perch(m) && m.x * s < -5) for (const p of P) { const q = far(m, p); if (q < d) { d = q; b = [m, p]; } } if (b) shift(...b, '我去支援那邊！'); }
  for (const m of S.men) { if (m.kind === 'sword' || m.job || m.away || X.perch(m) || !(m.zone === 'yard' ? m.idle > 2 : m.blind > 1 || m.blind && m.idle > 2)) continue; m.idle = m.blind = 0;
    free ||= X.openPosts(false).filter(p => safe(p) && p.y !== KEEPH && (LAY.stage > 2 || p.y !== WATCHH)); const L = free.filter(p => !S.men.some(o => o.spot && hypot(o.spot.x - p.x, o.spot.z - p.z) < .8)).map(p => [far(m, p), p]).filter(q => q[0] < 60).sort((a, b) => a[0] - b[0]); if (L.length) shift(m, (L.find(q => clear(m, q[1])) || L[0])[1], '我換個位置射！'); }
}
/** 民居的村民：不打仗，專門把傷兵抬回帳篷，讓守軍留在崗位上。 */
function aides(dt) {
  if (G.day) return;
  for (const m of G.aides) {
    m.t += dt; m.knee = max(0, (m.knee || 0) - dt * 2); m.rest = max(0, (m.rest || 0) - dt);
    const drop = () => { const p = m.job.p; letGo(m); if (p.wound && p.wound.aide === m) p.wound.aide = null; m.job = null; m.way = null; m.act = 'idle'; };
    if (!m.job && !m.rest) {
      let b = null, d = 1e9;
      for (const p of G.bodies) { if (!p.wound || p.wound.aide || p.wound.by || S.men.some(o => o.job && o.job.p === p)) continue; const at = reach(p), q = at ? far(m, at) : 1e9; if (q < d) { d = q; b = p; } }
      if (b) { b.wound.aide = m; m.job = { p: b }; m.way = null; m.wait = 0; }
    }
    if (m.job) {
      const at = reach(m.job.p);
      if (!at) drop(); else { Object.assign(m.job, { x: at.x, y: at.y, z: at.z }); if (m.med !== m.job.p) m.act = 'idle'; const r = rescue(m, m.job, dt, travel, stride, turn); if (r) { const w = m.job.p.wound; if (r === true && w && w.done) { tally('aide'); G.crewDid.med--; } drop(); if (r !== true) m.rest = 3; } }
    } else if (travel(m, m.home, dt)) m.yaw = turn(m.yaw, 0, dt * 3);
    pose(m);
  }
}
/** 每一格時間先呼叫一次，分派工作。 */
export function plan(dt) { if (G.day) return; G.planT = (G.planT || 0) - dt; if (G.planT < 0) { G.planT = .35; dispatch(); seek(); retreat(shift); fallBack(shift); } }
/** 讓 m 做事。回傳 false 代表沒有工作而且人在崗位上，照原本的守軍規則行動。 */
export function work(m, dt) {
  if (G.day) { if (m.job || m.away) { done(m); m.away = 0; } return false; } if (!m.job && !m.away) return false;
  if (m.stag > .15) { m.mv = 0; return true; } m.cd -= dt; m.knee = max(0, (m.knee || 0) - dt * 2); m.guard = 0; m.scare = 0; const sword = m.kind === 'sword'; m.act = sword ? 'melee' : 'bow'; m.raise = max(0, (m.raise || 0) - dt * 4); if (m.swing) { m.swing += dt * 2; if (m.swing > 1) m.swing = 0; }
  if (m.job && m.job.k === 'med') { const f = rescue(m, m.job, dt, travel, stride, turn); if (f === true) done(m); else if (f) { const z = f.zone === 'stairs' ? 'yard' : f.zone; done(m); m.job = { id: 'fight' + z, k: 'fight', x: f.x, y: z === 'yard' ? 0 : f.y, z: f.zone === 'stairs' ? min(f.z, -6 - LAY.run) : f.z, u: 95, n: 1, zone: z, f }; } if (!m.job || m.job.k === 'med') return true; }
  let f = null, fd = sword ? 1.9 : 1.4; for (const q of G.foes) if (alive(q) && !q.team && abs(q.y - m.y) < 1.2) { const d = hypot(q.x - m.x, q.z - m.z); if (d < fd) { fd = d; f = q; } } // 有人擋路先打
  if (f && f.zone !== 'climb' && f.zone !== 'field' && !(m.zone === 'B' && !sword && !m.job)) { // 正在撤出外堡的弓弩手不停下來打
    m.mv = 0; m.act = 'melee'; m.guard = sword ? .9 : 0; m.yaw = turn(m.yaw, atan2(f.x - m.x, f.z - m.z), dt * 9); if (m.cd < 0) { m.cd = 1; blow(m, 2, () => { if (!alive(f) || hypot(f.x - m.x, f.z - m.z) > 2.3) return; hooks.sfx('sword', m); if (sword && m.cls) return X.cleave(m, f); gash(f, f.x, f.y + 1.6, f.z, sin(m.yaw), cos(m.yaw), 0, { by: m, arm: sword ? 'blade' : 'fist' }); X.hurtFoe(f, (sword ? 21 : 9) * (f.armor ? .6 : 1), m); if (f.dead && sword) slash(f, 0, sin(m.yaw), cos(m.yaw)); }); } return true; }
  const j = m.job; if (!j) { const p = m.door || X.postOf(m); if (travel(m, p, dt)) { m.away = 0; if (m.door) { m.door = null; X.place(m); return true; } m.y = p.y; m.zone = p.zone; } return true; }
  if (j.k === 'fight') { let b = null, d = 1e9; for (const q of G.foes) if (alive(q) && (q.zone === j.zone || j.zone === 'yard' && q.zone === 'stairs')) { const s = hypot(q.x - m.x, q.z - m.z) + (S.men.some(o => o !== m && o.hunt === q) ? 4 : 0); if (s < d) { d = s; b = q; } } m.hunt = b; if (b) Object.assign(j, meet(b)); } // 各找各的對手，不全擠在同一個人身上
  if (!travel(m, j, dt, j.k === 'fight' ? 1.2 : j.k === 'push' ? .5 : .15)) return true;
  if (j.k !== 'fight') m.yaw = turn(m.yaw, isSide(m.zone) ? Math.sign(m.x) * Math.PI / 2 : 0, dt * 9);
  if (j.k === 'push') { if (j.l.up < 1) return true; const go = heave(j.l, m), f = go ? null : topMan(j.l); if (f) { m.act = 'melee'; if (m.cd < 0) { m.cd = 1.1; blow(m, 2, () => { if (!alive(f) || f.zone !== 'climb') return; hooks.sfx('sword', m); gash(f, f.x, f.y + 1.6, f.z, sin(m.yaw), cos(m.yaw), 0, { by: m, arm: sword ? 'blade' : 'fist' }); X.hurtFoe(f, (sword ? 21 : 9) * (f.armor ? .6 : 1), m); beat(f); }); } return true; } // 推不動就先砍最上面的人
    m.act = 'push'; j.l.push += dt * .15 * go; if (j.l.push >= 1 && !j.l.gone) { j.l.gone = 1; j.l.pusher = m; hooks.sfx('wood', m); hooks.say(m, '推倒雲梯！', 'hot'); G.crewDid.push = (G.crewDid.push || 0) + 1; done(m); } }
  else if (j.k === 'stone') { m.act = 'push'; m.wait += dt; const n = G.foes.filter(inGate).length; if (!(G.murderCd > 0) && (n > 2 || ramIn() || (n > 1 && m.wait > 1.5))) { X.dropStones(); G.murderCd = 10; G.crewDid.stone = (G.crewDid.stone || 0) + 1; done(m); } }
  else if (j.k === 'drop') bombard(m, j.b, dt);
  else if (j.k === 'sap') { if (digging(j.t)) pelt(m, j.t, dt); else done(m); }
  else if (j.k === 'keep') { const q = min(dt * 12, G.wood, D.maxKeep() - G.keepHp); G.keepHp += q; G.wood -= q; m.act = 'melee'; if (!m.swing) { m.swing = .01; m.move = 'chop'; hooks.sfx('build'); } }
  else if (j.k === 'door') { const q = min(dt * 12, G.wood, X.maxDoor() - G.doorHp); G.doorHp += q; G.wood -= q; m.act = 'melee'; if (!m.swing) { m.swing = .01; m.move = 'chop'; hooks.sfx('build'); } G.crewDid.door = (G.crewDid.door || 0) + q; }
  else if (j.k === 'winch') { m.act = 'push'; m.wait += dt; if (m.wait > .7) { if (!G.portWant) X.togglePort(); G.winchT = G.t; G.crewDid.winch = 1; done(m); } }
  else if (j.e) { m.act = 'push'; operate(j.e, m, dt, 1); }
  return true;
}

// ---- 攻城器具：有人操作才會動。k 是上弦時間的倍率，英雄比較快 ----
const V = 58, inRange = f => alive(f) && f.z > 9 && f.z < 58;
export function operate(e, o, dt, k) { (e.kind === 'bal' ? ballista : catapult)(e, o, dt, k); }
const count = (o, big) => { if (o.hero) { if (o === G.sel || !o.auto) G.shakeHit = .12; } else G.crewDid[big] = (G.crewDid[big] || 0) + 1; };
function ballista(b, o, dt, k) { // 一箭穿過好幾個人，所以找排成一直線的
  b.load = min(1, b.load + dt / (3.4 * k)); b.pick = (b.pick || 0) - dt;
  if (!b.f || !inRange(b.f) || b.pick < 0) { b.pick = 1; let s0 = 0; b.f = null; for (const f of G.foes) if (inRange(f)) { const dx = f.x - b.x, dz = f.z - b.z, d = hypot(dx, dz); let s = 1 + (f.armor ? 1.5 : 0) + (f.team ? 1 : 0) - d * .01; for (const q of G.foes) if (q !== f && inRange(q)) { const u = (q.x - b.x) * dx / d + (q.z - b.z) * dz / d, v = abs((q.x - b.x) * dz / d - (q.z - b.z) * dx / d); if (v < .7 && abs(u - d) < 6) s++; } if (s > s0) { s0 = s; b.f = f; } } }
  if (!b.f) return; const a = X.aimFrom(b, b.f, 'torso', V); b.yaw = turn(b.yaw, a.yaw, dt * 1.8); b.pitch += (a.pitch - b.pitch) * min(1, dt * 8);
  if (b.load >= 1 && abs(b.yaw - a.yaw) < .02) { b.load = 0; X.shoot(b, a, V, 95, { by: o, big: 1, pierce: 1, hits: new Set() }); hooks.sfx('ballista'); count(o, 'bal'); }
}
const floor = (f, b) => { f.kd = 1.7 + random() * .8; f.yaw = atan2(b.x - f.x, b.z - f.z); f.fallDir = -1; f.stag = 0; }; // 震倒，往外摔
const BR0 = 3.1; // 落石波及的半徑，石料坊的大石更廣
function catapult(b, o, dt, k) { // 找人最多的一團，算好他們走到哪裡
  const BR = BR0 * (.5 + stoneK() / 2);
  b.load = min(1, b.load + dt / (6.5 * k)); b.pick = (b.pick || 0) - dt; const ok = f => alive(f) && f.z > 13 && f.z < 58;
  if (!b.f || !ok(b.f) || b.pick < 0) { b.pick = .8; let s0 = 0; b.f = null; for (const f of G.foes) if (ok(f)) { let s = f.team && f.team.kind === 'ram' ? 3 : f.team && f.team.kind === 'treb' ? 6 : 0; for (const q of G.foes) if (ok(q) && hypot(q.x - f.x, q.z - f.z) < BR) s += q.armor ? 1.6 : 1; if (s > s0) { s0 = s; b.f = f; } } }
  if (!b.f) return; const T = 2.6, x = b.f.x + b.f.vx * T, z = b.f.z + b.f.vz * T, yaw = atan2(x - b.x, z - b.z); b.yaw = turn(b.yaw, yaw, dt * 1.1);
  if (b.load >= 1 && abs(b.yaw - yaw) < .04) { b.load = 0; b.swing = 1; const y0 = b.y + 4, ox = b.x + sin(yaw), oz = b.z + cos(yaw), e = () => (random() + random() - 1) * (o.hero ? .5 : 1.1); G.boulders.push({ x: ox, y: y0, z: oz, vx: (x + e() - ox) / T, vz: (z + e() - oz) / T, vy: (X.GRAV * T * T / 2 - y0) / T, by: o, r: .52 * stoneK() }); hooks.sfx('catapult'); count(o, 'cat'); }
}
function boulders(dt) {
  const K = stoneK(), BR = BR0 * (.5 + K / 2);
  for (const e of G.eng) e.swing = max(0, e.swing - dt * 1.1);
  G.boulders = G.boulders.filter(b => {
    if (b.done) { b.done += dt; b.x += b.vx * dt; b.z += b.vz * dt; b.vx *= 1 - dt * 3; b.vz *= 1 - dt * 3; return b.done < 9; } b.vy -= X.GRAV * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.y > .5) return true;
    b.y = b.r * .8; b.done = .01; b.vx *= .12; b.vz *= .12; let n = 0; hooks.fx('dust', b.x, .2, b.z); hooks.fx('chips', b.x, .4, b.z); hooks.sfx('crash', b); G.shakeHit = max(G.shakeHit || 0, .16); if (G.horde) G.horde.wake(b.x, b.z, BR + 1);
    for (const f of G.foes) if (alive(f)) { const d = hypot(f.x - b.x, f.z - b.z); if (d > BR || f.y > 3) continue; X.hurtFoe(f, (d < 1.3 ? 150 : 82) * K * (f.armor && d > 1.3 ? .8 : 1), b.by); if (f.dead) { n++; tally('stone'); f.falling = 1; f.imp = null; f.vy = 3.5 + random() * 3; f.vx = (f.x - b.x) / (d || 1) * 3.5; f.vz = (f.z - b.z) / (d || 1) * 3.5 + 1.2; if (d < 2.6) burst(f, (f.x - b.x) / (d || 1), (f.z - b.z) / (d || 1)); } else if (!f.team) floor(f, b); else f.stag = .8; }
    for (const f of G.foes) if (alive(f) && !f.team && !f.kd && f.y < 3 && f.zone !== 'climb' && hypot(f.x - b.x, f.z - b.z) < BR + 1.6) floor(f, b); for (const t of G.teams) if (t.kind !== 'ladder' && hypot(t.x - b.x, t.z - b.z) < BR + 1) t.hp -= 130;
    if (n > 1) {
      G.shakeHit = max(G.shakeHit || 0, .38);
      hooks.sfx('impact', b);
      for (let i = 0; i < 7; i++) hooks.fx('dust', b.x + 2 * cos(i * .9), .1, b.z + 2 * sin(i * .9));
      for (const f of G.foes) if (alive(f) && f.zone === 'field' && !f.team && !f.kd && hypot(f.x - b.x, f.z - b.z) < BR + 3) {
        f.stag = max(f.stag || 0, .46); f.stagDir = 1;
      }
    }
    if (n > 2) hooks.say(b, `砸倒 ${n} 人`, 'hot'); return true;
  });
}
export function crewStart(on = true) { G.winchT = -99; G.plan = dt => { boulders(dt); if (on) { aides(dt); plan(dt); } }; G.crew = on ? work : null; }
