// 王城的外城：低一截的外城牆、外城門、連到角塔的階梯牆，和住在牆內的人。純規則，不碰畫面。
// 敵人在外城牆外面時由 approach() 帶路，進了城郊就交回 game.js 原本的走法。
import { can, BOWS } from './range.js';
import { S, G, hooks, openPosts, postOf, aimFrom, shoot } from './game.js';
import { stoneK } from './estate.js';
import { LAY, CITY } from './layout.js';
import { GRAND } from './mode.js';
import { rungs } from './outer.js';
import { usable } from './ladder.js';
import { sideOf, watch, isSide } from './flank.js';
import { turn } from './util.js';
const { abs, hypot, atan2, min, max, sign, sin, PI, random } = Math;

/** 三條強化的效果：外城門耐久、垛口擋板擋箭的機率、斜腳讓雲梯多難爬、百姓搬箭讓弓弩手多快。 */
export const maxCity = () => 750 + [0, 250, 400, 650][S.up.cgate], cover = () => S.up.cwall ? .5 : 0, slant = () => S.up.cwall > 1 ? 1.5 : 1;
export const supplied = m => LAY.city && m.zone === 'C' && G.cityHp > 0 ? [1, 1, 1.2, 1.35][S.up.ctown] : 1;
export const open = () => !LAY.city || G.cityHp <= 0, outside = f => LAY.city > 0 && f.z > CITY.z - 1.1;
const live = f => !f.dead;
/** 外城牆前面的人要不要先打外城門。 */
export const cityGate = z => LAY.city && G.cityHp > 0 && z > CITY.z ? { z: CITY.z + 1.35, k: 'city' } : null;
export function smashCity(d) { if (G.cityHp <= 0) return; G.cityHp -= d; if (G.cityHp > 0) return; hooks.alert('外城門破了！守軍退回內牆'); hooks.fx('chips', 0, 1.8, CITY.z); hooks.sfx('gateBreak'); hooks.sfx('alarm', { x: 0, y: 2, z: CITY.z }); G.shakeHit = .3; }

// ---- 敵人 ----
/** 外城牆外的敵人怎麼走。回傳 true 代表這一格已經處理完。 */
export function approach(f, sp, dt, h) {
  if (!outside(f) || f.goal === 'shoot') return false; const { go, blocked, loiter, strike, smash } = h; let F = CITY.z + 3.3; f.y = 0;
  if (f.goal === 'climb') {
    const L = G.ladders.filter(l => l.city && !l.gone); let l = f.lad && L.includes(f.lad) ? f.lad : null; if (!l) { let d = 1e9; for (const q of L) { const e = abs(f.x - q.x) + (q.wait || 0) * 2.5; if (e < d) { d = e; l = q; } } if (l) { l.wait = (l.wait || 0) + 1; f.lad = l; } }
    if (l) { f.guard = 0; if (l.rubble) F = l.foot; if (f.rank > 2 && f.z < F + 12) { loiter(f, l.x, F + 2.2, f.rank - 3, 0, sp, dt); return true; } if (blocked(f)) return true;
      if (abs(f.x - l.x) > .5 || f.z > F + 3) { go(f, l.x + f.lane * .2, max(F + 2, f.z - 6), sp, dt); if (abs(f.x - l.x) > .5) return true; }
      if (l.up < 1) { if (f.z > F + 1.9) go(f, l.x, F + 1.9, sp, dt); else { f.mv = 0; f.vx = f.vz = 0; } return true; }
      if (go(f, l.x, F, sp, dt) && !G.foes.some(o => o !== f && live(o) && o.zone === 'climb' && o.lad === l && o.s < .2)) { f.zone = 'climb'; f.s = 0; } return true; }
    const T = G.teams.filter(t => usable(t) && t.z > CITY.z); if (T.length && G.cityHp > 0) { const t = T[f.seed * T.length | 0], x = t.x + f.lane * 5, z = t.z + 3 + f.seed * 97 % 1 * 7; f.guard = f.shield ? .9 : 0; if (hypot(f.x - x, f.z - z) > 1) go(f, x, z, sp, dt); else { f.mv = 0; f.vx = f.vz = 0; } return true; }
    if (G.cityHp > 0) f.goal = 'gate';
  }
  const b = cityGate(f.z); f.guard = f.shield ? .95 : 0; if (b && f.rank > 13 && f.z > F - 1 && f.z < F + 9) { loiter(f, 0, F, f.rank - 13, .42, sp, dt); return true; } if (blocked(f)) return true;
  if (b && f.z <= b.z + .1 && abs(f.x) < 2.2) { f.mv = 0; f.vx = f.vz = 0; f.yaw = turn(f.yaw, PI, dt * 6); strike(f, dt, d => smash('city', d * .55)); return true; }
  if (f.z > CITY.z + 14) { if (f.wide === undefined) f.wide = f.x; const k = min(1, max(0, (f.z - CITY.z - 12) / 26)), dz = min(6, f.z - CITY.z - 13), x = f.lane + (f.wide - f.lane) * k + sin(f.z * .22 + f.seed * 40) * 2 * k; go(f, max(f.x - dz * .9, min(f.x + dz * .9, x)), f.z - dz, sp, dt); }
  else if (abs(f.x - f.lane) > .35 && f.z < CITY.z + 14) go(f, f.lane, CITY.z + 1.9, sp, dt); else go(f, f.lane, b ? b.z : CITY.z - 2.5, sp, dt); return true;
}
/** 被擠到的人不能穿過外城牆和階梯牆。 */
export function hold(f) {
  if (!LAY.city) return; const a = abs(f.x), z = f.z - CITY.z; f.ward = f.z < CITY.z ? 1 : 0;
  if (S.up.cwall > 1 && z > 0 && z < 2.7 && a > 7 && a < 36 && f.zone === 'field') f.z = CITY.z + 2.75; // 斜腳占住的地方
  if (abs(z) < 1.15 && !(G.cityHp <= 0 && a < 1.55)) { if (G.cityHp <= 0 && a < 2.2) f.x = sign(f.x) * 1.5; else f.z = CITY.z + (z > -.6 ? 1.2 : -1.2); } else if (!GRAND && z < 0 && f.z > .6 && a > CITY.spur - 1.5) f.x = sign(f.x) * (CITY.spur - 1.5);
}
/** 潰逃的人從外城門出去；門還沒破就沒有路，只好繼續打。 */
export function flee(f) { if (!LAY.city || f.z > CITY.z + 1.2) return null; if (G.cityHp > 0) { f.goal = 'gate'; return null; } return abs(f.x) > 1.2 ? { x: max(-1.1, min(1.1, f.lane)), z: min(f.z + 3, CITY.z - 2.2) } : { x: f.x, z: CITY.z + 3 }; }
const wallMen = () => { const L = S.men.filter(m => m.zone === 'C'), H = G.heroes.filter(h => h.zone === 'C' && !(h.down > 0)); return L.concat(H).filter(m => m.z > CITY.z - 1.2); };
/** 爬上外城牆的敵人：先打牆上的人，沒人了就從牆內的梯子下去。 */
export function onWall(f, sp, dt, h) {
  if (f.zone === 'cdn') { if (rungs(f, false, dt, CITY.x0, CITY.h)) { f.zone = 'field'; f.goal = 'gate'; f.y = 0; f.z = CITY.z - 2.4; f.lad = null; } return; }
  f.y = CITY.h; f.guard = f.shield ? .8 : 0; if (h.fightMan(f, wallMen(), 18, dt)) return; const x = sign(f.x) * CITY.x0; if (h.go(f, x, CITY.z - .5, sp, dt)) { f.zone = 'cdn'; f.s = 1; }
}
/** 扛雲梯的隊伍要先去哪。還在外面就架外城牆，外城門破了就扛進去架內牆。回傳 null 代表照原本的走。 */
export function carry(t, move) {
  if (!LAY.city) return null; if (t.z > CITY.z && G.cityHp > 0) {
    t.cx ||= CITY.lad.map(a => sign(t.wx) * a).concat(CITY.lad.map(a => -sign(t.wx) * a)).find(x => !G.teams.some(o => o.cx === x) && !G.ladders.some(l => l.city && !l.gone && l.x === x)); if (!t.cx) return move(sign(t.wx) * 14, CITY.z + 13) ? 'full' : 'wait'; return move(t.cx, CITY.z + 6.4) ? 'raise' : 'wait'; }
  if (t.z > CITY.z - 4.5) { if (abs(t.x) > .3 && t.z > CITY.z + 3) move(0, max(CITY.z + 5, t.z - 5)) && move(0, CITY.z); else move(0, CITY.z - 5); return 'wait'; }
  if (!t.wp) { if (move(t.wx, 12.8)) t.wp = 1; return 'wait'; } return null;
}

// ---- 守軍 ----
/** 外城牆守不住就退回內牆：門破了全退，爬上來的敵人太多時弓弩手先退。 */
export function fallBack(shift) {
  if (!LAY.city) return; const all = G.cityHp <= 0; if (!all && G.foes.filter(f => live(f) && (f.zone === 'C' || f.zone === 'cdn')).length < 4) return; const used = [];
  for (const m of S.men) if ((postOf(m).zone === 'C' || all && sideOf(m.at.g)) && (all || m.kind !== 'sword')) {
    const p = openPosts(m.kind === 'sword').filter(p => p.zone !== 'C' && !isSide(p.zone) && p.zone !== 'B' && p.y < 15 && !used.some(u => hypot(u.x - p.x, u.z - p.z) < .8) && !S.men.some(o => o.spot && hypot(o.spot.x - p.x, o.spot.z - p.z) < .8)).sort((a, b) => hypot(a.x - m.x, a.z - m.z) - hypot(b.x - m.x, b.z - m.z))[0] || { x: used.length % 7 * .9 - 2.7, y: 0, z: -11.6 - (used.length / 7 | 0), face: 0, yard: 1, zone: 'yard' };
    used.push(p); shift(m, p, used.length === 1 ? '退回內牆！' : GRAND ? '快，從小門進去！' : '快，走階梯牆！');
  }
}

// ---- 牆內的人 ----
// 居民白天在市集和街上走動，開戰就跑回家；巡牆的人日夜都在外圈的牆上走。都不佔兵額。
const ST = CITY.street, SQUARE = [[-33.6, 13.2], [-28.8, 13.6], [-28.4, 9], [-33.4, 8.2]], EAST = [[30.6, 11], [26.8, 11.4], [34, 3.6], [30.6, 6]], STREET = s => [[s * ST, 4], [s * ST, -6], [s * ST, -16], [s * ST, -25], [s * ST, -34]];
export function townsfolk() {
  G.towners = []; G.watch = []; G.masons = []; G.bowmen = []; if (!LAY.city) return; const base = i => ({ y: 0, yaw: 0, act: 'idle', mine: 1, folk: 1, kind: 'archer', unarmed: 1, seed: (i * .618 + .21) % 1, t: i * 1.9, phase: 0, mv: 0, wait: i % 4 });
  for (let i = 0; i < 12 + 3 * S.up.ctown; i++) { const s = i % 3 === 2 ? 1 : -1, way = i < 4 ? SQUARE : i === 5 || i === 8 ? EAST : STREET(s), [x, z] = way[i % way.length]; G.towners.push({ ...base(i), x, z, way, at: i % way.length, dir: i % 2 ? 1 : -1, home: [s * (ST - 1.2), -7.5 - i % 4 * 8] }); }
  for (let i = 0; i < [0, 0, 2, 4][S.up.ctown]; i++) { const o = G.towners[i], s = i > 1 ? 1 : -1; Object.assign(o, { haul: i % 2 + 1, from: [CITY.haul[s], 5.4], to: [CITY.haul[s], 18.2] }); if (s > 0) Object.assign(o, { way: EAST, at: i, x: EAST[i][0], z: EAST[i][1], home: [ST - 1.2, -7.5 - i * 8] }); }
  if (S.up.cgate > 1) for (const s of [-1, 1]) G.masons.push({ ...base(30 + s), folk: 0, unarmed: 0, warder: 1, tier: S.stage, s, y: CITY.h, x: s * 1.05, z: CITY.z + 1.45, wait: .3 + s * .3, kills: 0 });
  if (S.up.cwall > 2) for (const s of [-1, 1]) for (const q of [-1, 1]) G.bowmen.push({ ...base(40 + s * 2 + q), cls: 'longbow', folk: 0, unarmed: 0, act: 'bow', tier: S.stage, zone: 'top', y: CITY.nest.y, x: s * CITY.nest.x + q * .62, z: CITY.nest.z + .35, cd: 1 + (s + q) * .4, kills: 0, raise: 0, draw: 0, pitch: 0 });
  for (let i = 0; i < 4; i++) { const s = i % 2 ? 1 : -1; G.watch.push({ ...base(20 + i), folk: 0, unarmed: 0, act: 'melee', kind: 'sword', tier: S.stage, y: CITY.h, x: s * (CITY.x + .1), z: i < 2 ? 12 : -14, a: i < 2 ? 16.5 : -8, b: i < 2 ? 8.4 : -18, dir: 1 }); }
}
export function townStep(dt) {
  const walk = (o, x, z, sp) => { const dx = x - o.x, dz = z - o.z, d = hypot(dx, dz); if (d < .1) { o.mv = max(0, o.mv - dt * 5); return true; } const q = min(d, sp * dt); o.x += dx / d * q; o.z += dz / d * q; o.phase += q * 2.5; o.mv = min(1, o.mv + dt * 5); o.yaw = turn(o.yaw, atan2(dx, dz), dt * 7); return false; };
  for (const o of G.towners || []) { o.t += dt;
    if (!G.day && o.haul && G.cityHp > 0) { // 開戰後在攤位和牆腳之間來回搬箭
      if (o.wait > 0 && o.haul < 9) { o.wait -= dt; o.mv = max(0, o.mv - dt * 5); continue; } const p = o.load ? o.to : o.from; if (abs(o.x - p[0]) > .3 ? walk(o, p[0], max(5.4, min(12, o.z)), 3.4) : walk(o, p[0], p[1], 3)) { if (abs(o.z - p[1]) < .3) { o.load = o.load ? 0 : 1; o.act = o.load ? 'carry' : 'idle'; if (!o.load) G.haul = (G.haul || 0) + 1; o.wait = .5 + o.haul * .3; } } continue; }
    if (!G.day) { o.act = 'idle'; if (o.gone) continue; const x = sign(o.x) * ST; if (!o.run) { if (walk(o, x, min(4, o.z), 4)) o.run = 1; } else if (o.run < 2) { if (walk(o, x, o.home[1], 4)) o.run = 2; } else if (walk(o, ...o.home, 4)) o.gone = 1; continue; }
    if (o.wait > 0) { o.wait -= dt; o.mv = max(0, o.mv - dt * 5); continue; } const [x, z] = o.way[o.at]; if (walk(o, x, z, 1.15)) { o.wait = 1 + random() * 5; if (o.at + o.dir < 0 || o.at + o.dir >= o.way.length) o.dir *= -1; o.at += o.dir; } }
  for (const o of G.watch || []) { o.t += dt; if (watch(o, dt, walk)) continue; o.act = 'melee'; if (o.wait > 0) { o.wait -= dt; o.mv = max(0, o.mv - dt * 5); o.yaw = turn(o.yaw, sign(o.x) * PI / 2, dt * 3); continue; } if (walk(o, o.x, o.dir > 0 ? o.b : o.a, 1.3)) { o.dir *= -1; o.wait = 3 + random() * 3; } }
  for (const o of G.masons || []) mason(o, dt); for (const o of G.bowmen || []) bowman(o, dt);
}
/** 門樓石工：抱好石頭等著，有人在門前撞就往下丟。 */
function mason(o, dt) {
  o.t += dt; o.wait -= dt; if (G.day) { o.act = 'idle'; o.rock = 0; o.yaw = turn(o.yaw, sin(o.t * .3 + o.s) * .7, dt * 2); return; } o.yaw = turn(o.yaw, 0, dt * 6);
  if (!o.rock) { o.act = o.wait < .6 ? 'drag' : 'idle'; if (o.wait < 0) { o.rock = 1; o.wait = .3; } return; } o.act = 'carry'; if (o.wait > 0) return;
  const z = CITY.z + 1.75, f = G.foes.filter(f => live(f) && f.zone === 'field' && abs(f.z - z) < 1.3 && abs(f.x - o.s * .9) < 1.5).sort((a, b) => abs(a.x - o.x) - abs(b.x - o.x))[0], ram = G.teams.some(t => t.kind === 'ram' && abs(t.x) < 2 && abs(t.z - z) < 2.5); if (!f && !ram) return;
  const big = S.up.cgate > 2; G.stones.push({ x: f ? max(-1.6, min(1.6, f.x)) : o.x, y: CITY.h - .3, z: f ? max(z - .4, min(z + .5, f.z)) : z, vy: 0, r: (big ? .42 : .32) * stoneK(), dmg: big ? 95 : 65, by: o, hit: new Set() }); o.rock = 0; o.act = 'push'; o.wait = big ? 1.7 : 2.6; hooks.sfx('chain', o);
}
/** 箭塔弓手：只射越過牆頭看得到的人，和已經上牆或進城的人。 */
function bowman(o, dt) {
  o.t += dt; o.cd -= dt; if (G.day) { o.raise = o.draw = 0; o.yaw = turn(o.yaw, sin(o.t * .25 + o.seed * 9) * .8, dt * 2); return; }
  if (!o.f || o.f.dead) { o.f = null; let d = 60; if (o.cd < .3) for (const f of G.foes) { if (!live(f) || f.y < -1 || !can(o, f) || !(f.zone === 'C' || f.zone === 'field' && (f.z > CITY.z + 5.3 || f.z < CITY.z - 5 && f.z > 2))) continue; const q = hypot(f.x - o.x, f.z - o.z) + random() * 5; if (q < d) { d = q; o.f = f; } } }
  if (!o.f) { o.draw = 0; o.raise = max(0, o.raise - dt * 3); return; }
  const a = aimFrom(o, o.f, 'torso', BOWS.longbow.v); o.yaw = turn(o.yaw, a.yaw, dt * 8); o.pitch = a.pitch; o.raise = min(1, o.raise + dt * 4); if (o.cd > 0 || o.raise < 1) return; o.draw = min(1, o.draw + dt * 1.4); if (o.draw < 1) return;
  a.yaw += (random() - .5) * .05; a.pitch += (random() - .5) * .02; shoot(o, a, BOWS.longbow.v, 28, { bow: 'longbow' }); hooks.sfx('bow', o); o.draw = 0; o.cd = 1.2 + random() * .6; o.f = null;
}
