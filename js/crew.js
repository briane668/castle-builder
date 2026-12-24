// 守軍自己找事做：城裡每件待辦是一張工作單，每隔一下分派給最適合的人。純規則，不用 LLM，也不碰畫面。
import { MACH, floors, WALLH } from './layout.js';
import * as X from './game.js';
const { G, S, hooks } = X, { hypot, atan2, PI, min, max, abs, sin } = Math, W = WALLH[0], ROOF = 8;
const turn = (a, b, k) => { let d = (b - a) % (2 * PI); if (d > PI) d -= 2 * PI; if (d < -PI) d += 2 * PI; return a + max(-k, min(k, d)); };

// ---- 路線：路點連成網，守軍和測試機器人共用 ----
export const N = { roof: [0, ROOF, -3], stone: [0, ROOF, -5.2], bal: [3.7, ROOF, -3.9], door: [0, 0, -9.7], yard: [0, 0, -11], flag: [3.6, 0, -13.6] }, LINK = {};
const link = (...L) => { for (const [a, b] of L) { (LINK[a] ||= []).push(b); (LINK[b] ||= []).push(a); } };
link(['roof', 'stone'], ['roof', 'bal'], ['stone', 'bal'], ['door', 'yard'], ['yard', 'flag']);
for (const [k, s] of [['L', -1], ['R', 1]]) {
  for (const [n, x, y, z] of [['a', 4.4, ROOF, -5.9], ['b', 10.85, W, -5.9], ['c', 10.9, W, -4.6], ['w', 7.4, W, -4.6], ['d', 12.6, W, -4.6], ['e', 12.6, 0, -9.5], ['f', 6, 0, -11], ['g', 14.2, W, -4.6], ['h', 17, W, -4.6], ['i', 20, W, -4.6]]) N[n + k] = [s * x, y, z];
  link(['stone', 'a' + k], ['roof', 'a' + k], ['a' + k, 'b' + k], ['b' + k, 'c' + k], ['c' + k, 'w' + k], ['c' + k, 'd' + k], ['d' + k, 'e' + k], ['e' + k, 'f' + k], ['f' + k, 'yard'], ['f' + k, 'door'], ['d' + k, 'g' + k], ['g' + k, 'h' + k], ['h' + k, 'i' + k]);
}
link(['bal', 'aR']);
const len = (a, b) => hypot(N[a][0] - N[b][0], N[a][1] - N[b][1], N[a][2] - N[b][2]);
export const nearNode = (x, y, z) => { let b = 'yard', d = 1e9; for (const k in N) { const q = hypot(N[k][0] - x, (N[k][1] - y) * 5, N[k][2] - z); if (q < d) { d = q; b = k; } } return b; };
const memo = {};
export function route(from, to) { // 最短路，結果記起來
  const id = from + '>' + to; if (memo[id]) return memo[id]; const D = { [from]: 0 }, P = {}, Q = new Set([from]), done = new Set();
  while (Q.size) { let u = null; for (const k of Q) if (!u || D[k] < D[u]) u = k; Q.delete(u); done.add(u); if (u === to) break; for (const v of LINK[u]) if (!done.has(v)) { const d = D[u] + len(u, v); if (d < (D[v] ?? 1e9)) { D[v] = d; P[v] = u; Q.add(v); } } }
  const path = [to]; while (path[0] !== from) path.unshift(P[path[0]]); return memo[id] = { path, d: D[to] };
}
const same = (m, p) => abs(m.y - p.y) < .7 && m.zone !== 'stairs' && (p.y !== W || m.x * p.x > 0) && (p.y === W || abs(m.x - p.x) < 9 || p.y < 1);
const from = m => m.zone === 'stairs' ? (m.y > W / 2 ? 'd' : 'e') + (m.x < 0 ? 'L' : 'R') : nearNode(m.x, m.y, m.z); // 在樓梯半路就先走完樓梯
const far = (m, p) => same(m, p) ? hypot(m.x - p.x, m.z - p.z) : route(from(m), nearNode(p.x, p.y, p.z)).d + 1;
function stride(m, x, z, sp, dt) { // 朝一點走，順著樓梯上下
  const dx = x - m.x, dz = z - m.z, d = hypot(dx, dz); if (d < .12) return true; const k = min(1, sp * dt / d); m.x += dx * k; m.z += dz * k; m.yaw = turn(m.yaw, atan2(dx, dz), dt * 10); m.mv = min(1, (m.mv || 0) + dt * 6); m.phase += dt * sp * 2.2;
  let b = null; for (const f of floors(m.x, min(m.z, -4))) if (abs(f[0] - m.y) < .8 && (!b || f[0] > b[0])) b = f; if (b) { m.y = b[0]; m.zone = b[1]; } return false;
}
function travel(m, p, dt, r = .15) {
  if (same(m, p)) { m.way = null; if (hypot(m.x - p.x, m.z - p.z) < r) { m.mv = max(0, (m.mv || 0) - dt * 6); return true; } stride(m, p.x, p.z, 3.9, dt); return false; }
  const to = nearNode(p.x, p.y, p.z); if (!m.way || m.wayTo !== to) { m.wayTo = to; m.way = route(from(m), to).path.slice(); const [a, b] = m.way; if (b && m.zone !== 'stairs' && abs(N[a][1] - N[b][1]) < .1 && hypot(m.x - N[b][0], m.z - N[b][2]) < len(a, b)) m.way.shift(); }
  if (!m.way.length) { m.way = null; stride(m, p.x, p.z, 3.9, dt); return false; } const n = N[m.way[0]]; if (stride(m, n[0], n[2], 3.9, dt)) m.way.shift(); return false;
}

// ---- 工作單 ----
const alive = f => !f.dead, inGate = f => alive(f) && f.zone === 'field' && abs(f.x) < 2.2 && f.z < -1.5, ramIn = () => G.teams.some(t => t.kind === 'ram' && t.z < -.8), mine = p => { const h = G.hero; return !(h.down > 0) && abs(h.y - p.y) < 1 && hypot(h.x - p.x, h.z - p.z) < 1.9; }; // 城主在那裡，就讓給城主
const SHOUT = { push: '我去推雲梯！', fight: '擋住他們！', stone: '丟石頭！', door: '我去修門！', winch: '放閘門！', bal: '弩砲交給我！' };
export const DOING = { push: '推雲梯', fight: '迎敵', stone: '投石', door: '修門', winch: '放閘門', bal: '操作弩砲' };
function jobs() {
  const o = [], add = (id, k, p, u, n = 1, x = {}) => o.push({ id, k, x: p.x, y: p.y, z: p.z, u, n, ...x });
  for (const l of G.ladders) if (!l.gone && l.up > .35) { const p = { x: l.x, y: W, z: -4.55 }; if (!mine(p)) add('push' + l.x, 'push', p, 100, 1, { l }); }
  for (const z of ['L', 'R', 'yard']) { const F = G.foes.filter(f => alive(f) && f.zone === z || z === 'yard' && alive(f) && f.zone === 'stairs'); if (F.length) add('fight' + z, 'fight', { x: F[0].x, y: z === 'yard' ? 0 : W, z: min(F[0].z, -4.4) }, 95, min(4, F.length + 1), { zone: z, f: F[0] }); }
  const n = G.foes.filter(inGate).length, d = G.doorHp / X.maxDoor(); if ((n > 1 || ramIn()) && G.murderCd < 3 && !mine(MACH.stone)) add('stone', 'stone', MACH.stone, 80);
  if (G.doorHp > 0 && d < .8 && G.wood > 0 && !mine(MACH.door)) add('door', 'door', { ...MACH.door, x: .9 }, d < .4 ? 85 : 65);
  if (d < .45 && G.doorHp > 0 && !G.portWant && G.portHp > 0 && !ramIn() && G.t - (G.winchT ?? -99) > 20 && !mine(MACH.winch)) add('winch', 'winch', MACH.winch, 75);
  if (!mine(MACH.bal) && G.foes.some(f => alive(f) && f.z > 9)) add('bal', 'bal', MACH.bal, 45); return o;
}
const SKILL = { sword: { push: 18, fight: 40, door: 14, stone: 0, winch: 6, bal: -20 }, archer: { push: 0, fight: -90, door: -6, stone: 10, winch: 0, bal: 14 } };
function dispatch() {
  const L = jobs().sort((a, b) => b.u - a.u), by = Object.fromEntries(L.map(j => [j.id, j]));
  for (const m of S.men) if (m.job) { const j = by[m.job.id]; if (j) Object.assign(m.job, j); else done(m); }
  for (const j of L) for (let c = S.men.filter(m => m.job && m.job.id === j.id).length; c < j.n; c++) {
    let b = null, bs = 0; for (const m of S.men) { if (m.job && (m.job.id === j.id || m.job.u + (far(m, j) < 6 ? 0 : 25) >= j.u)) continue; const s = j.u + (SKILL[m.kind] || SKILL.archer)[j.k] - far(m, j) * 1.7; if (s > bs) { bs = s; b = m; } } if (!b) break;
    if (!b.job) Object.assign(b, { st: 'look', tm: .3, target: null, draw: 0, raise: 0, reach: 0, wind: 0, crouch: 0 }); b.job = { ...j }; b.away = 1; b.way = null; b.wait = 0; if (j.k !== 'fight' || c === 0) hooks.bark(b, SHOUT[j.k]);
  }
}
const done = m => { m.job = null; m.way = null; m.act = m.kind === 'sword' ? 'melee' : 'bow'; m.swing = 0; };
export const helper = id => { const m = S.men.find(m => m.job && m.job.id === id); return m ? m.name : null; };

/** 每一格時間先呼叫一次，分派工作。 */
export function plan(dt) { if (G.day) return; G.planT = (G.planT || 0) - dt; if (G.planT < 0) { G.planT = .35; dispatch(); } }
/** 讓 m 做事。回傳 false 代表沒有工作而且人在崗位上，照原本的守軍規則行動。 */
export function work(m, dt) {
  if (G.day) { if (m.job || m.away) { done(m); m.away = 0; } return false; } if (!m.job && !m.away) return false;
  if (m.stag > .15) { m.mv = 0; return true; } m.cd -= dt; m.guard = 0; m.scare = 0; const sword = m.kind === 'sword'; m.act = sword ? 'melee' : 'bow'; m.raise = max(0, (m.raise || 0) - dt * 4); if (m.swing) { m.swing += dt * 2; if (m.swing > 1) m.swing = 0; }
  let f = null, fd = sword ? 1.9 : 1.4; for (const q of G.foes) if (alive(q) && !q.team && abs(q.y - m.y) < 1.2) { const d = hypot(q.x - m.x, q.z - m.z); if (d < fd) { fd = d; f = q; } } // 有人擋路先打
  if (f && f.zone !== 'climb' && f.zone !== 'field') { m.mv = 0; m.act = 'melee'; m.guard = sword ? .9 : 0; m.yaw = turn(m.yaw, atan2(f.x - m.x, f.z - m.z), dt * 9); if (m.cd < 0) { m.cd = 1; m.swing = .01; hooks.sfx('sword'); hooks.fx('blood', f.x, f.y + 1.6, f.z); X.hurtFoe(f, (sword ? 21 : 9) * (f.armor ? .6 : 1), m); } return true; }
  const j = m.job; if (!j) { const p = X.postOf(m), y = p.side ? W : p.y; if (travel(m, { x: p.x, y, z: p.z }, dt)) { m.away = 0; m.y = y; m.zone = p.yard ? 'yard' : p.side || 'top'; } return true; }
  if (!travel(m, j, dt, j.k === 'fight' ? 1.2 : j.k === 'push' ? .5 : .15)) return true;
  if (j.k !== 'fight') m.yaw = turn(m.yaw, 0, dt * 9);
  if (j.k === 'push') { if (j.l.up < 1) return true; m.act = 'push'; j.l.push += dt * .5; if (j.l.push >= 1 && !j.l.gone) { j.l.gone = 1; j.l.pusher = m; hooks.sfx('wood'); hooks.say(m, '推倒雲梯！', 'hot'); G.crewDid.push = (G.crewDid.push || 0) + 1; done(m); } }
  else if (j.k === 'stone') { m.act = 'push'; m.wait += dt; const n = G.foes.filter(inGate).length; if (!(G.murderCd > 0) && (n > 2 || ramIn() || (n > 1 && m.wait > 1.5))) { X.dropStones(); G.murderCd = 10; G.crewDid.stone = (G.crewDid.stone || 0) + 1; done(m); } }
  else if (j.k === 'door') { const q = min(dt * 12, G.wood, X.maxDoor() - G.doorHp); G.doorHp += q; G.wood -= q; m.act = 'melee'; m.shieldOff = 1; if (!m.swing) { m.swing = .01; hooks.sfx('build'); } G.crewDid.door = (G.crewDid.door || 0) + q; }
  else if (j.k === 'winch') { m.act = 'push'; m.wait += dt; if (m.wait > .7) { if (!G.portWant) X.togglePort(); G.winchT = G.t; G.crewDid.winch = 1; done(m); } }
  else if (j.k === 'bal') { m.act = 'push'; ballista(m, dt, 3.4); }
  return true;
}

// ---- 弩砲：一箭能穿過好幾個人 ----
const AT = { x: MACH.bal.x, y: ROOF, z: -2.4 }, V = 58;
export function ballista(o, dt, reload) {
  const b = G.bal; b.load = min(1, b.load + dt / reload); b.pick = (b.pick || 0) - dt; const ok = f => alive(f) && f.z > 9 && f.z < 52;
  if (!b.f || !ok(b.f) || b.pick < 0) { b.pick = 1; let s0 = 0; b.f = null; for (const f of G.foes) if (ok(f)) { const dx = f.x - AT.x, dz = f.z - AT.z, d = hypot(dx, dz); let s = 1 + (f.armor ? 1.5 : 0) + (f.team ? 1 : 0) - d * .01; for (const q of G.foes) if (q !== f && ok(q)) { const u = (q.x - AT.x) * dx / d + (q.z - AT.z) * dz / d, v = abs((q.x - AT.x) * dz / d - (q.z - AT.z) * dx / d); if (v < .7 && abs(u - d) < 6) s++; } if (s > s0) { s0 = s; b.f = f; } } }
  if (!b.f) return; const a = X.aimFrom(AT, b.f, 'torso', V); b.yaw = turn(b.yaw, a.yaw, dt * 1.8); b.pitch += (a.pitch - b.pitch) * min(1, dt * 8);
  if (b.load >= 1 && abs(b.yaw - a.yaw) < .02) { b.load = 0; b.kick = 1; X.shoot(AT, a, V, 95, { by: o, big: 1, pierce: 1, hits: new Set() }); hooks.sfx('ballista'); if (o === G.hero) G.shakeHit = .12; else G.crewDid.bal = (G.crewDid.bal || 0) + 1; }
}
export function crewStart(on = true) { G.bal = { yaw: 0, pitch: 0, load: 0, f: null }; G.crewDid = {}; G.winchT = -99; G.plan = on ? plan : null; G.crew = on ? work : null; }
