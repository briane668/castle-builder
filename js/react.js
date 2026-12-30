// 命中反應：倒下的人用關節物理，頭盔、盾牌、武器會脫手飛出去。純規則，不碰畫面。
import { LAY, floors } from './layout.js';
import { r2 } from './util.js';
import { SCALE as K, HIT, shieldOf, tip } from './pose.js';
import { WEAPON, wield, howOf, MARKS } from './weapon.js';
import { G, hooks, solid, hurtFoe } from './game.js';
import { nextMove, MOVES } from './moves.js';
import { split, bleed, wound } from './gore.js';
const { hypot, min, max, abs, random, sin, cos, sqrt } = Math;
/** 戴什麼頭盔。畫面和規則都問這裡，兩邊才會一致。 */
export const helmOf = A => { if (A.bare) return null; if (A.mine) return A.kind === 'sword' ? 'metal' : null; return A.kind === 'knight' ? 'great' : A.kind === 'shield' ? 'bascinet' : A.kind === 'militia' && ((A.seed || .37) * 7919 * 6) % 1 > .6 ? 'kettle' : null; };
/** 腳下的高度：城牆、塔頂或地面。 */
export function floorY(x, y, z) {
  let g = 0; if (z < (LAY.city ? 22.5 : LAY.barb ? 11 : .6)) for (const f of floors(x, z)) if (f[0] <= y + .5 && f[0] > g) g = f[0]; return g;
}


// ---- 關節物理：15 個關節當質點，骨頭是固定長度的連桿 ----
const BONE = [[0, 1], [1, 2], [1, 3], [1, 4], [3, 4], [0, 9], [0, 10], [9, 10], [3, 9], [4, 10], [3, 10], [4, 9], [1, 9], [1, 10], [3, 5], [5, 7], [4, 6], [6, 8], [9, 11], [11, 13], [10, 12], [12, 14]];
const SOFT = [[2, 3, .25], [2, 4, .25]], APART = [[9, 13, .5], [10, 14, .5], [3, 7, .25], [4, 8, .25], [11, 12, .2], [13, 14, .16], [1, 11, .62], [1, 12, .62], [2, 0, .6], [5, 0, .28], [6, 0, .28]], RAD = [.13, .12, .14, .09, .09, .06, .06, .05, .05, .11, .11, .07, .07, .06, .06], H = 1 / 60;
function begin(A) {
  const p = Float32Array.from(A.j), q = Float32Array.from(p), R = A.rag = { p, q, t: 0, acc: 0, still: 0, len: BONE.map(([a, b]) => dist(p, a, b)), soft: SOFT.map(([a, b]) => dist(p, a, b)), leg: [dist(p, 9, 13), dist(p, 10, 14)], limp: 0, hit: new Set([A]) };
  const f = A.falling, bx = (A.vx || 0) * (f ? 1 : .8), by = f ? A.vy || 0 : 0, bz = f ? A.vz || 0 : (A.vz || 0) * .8, spin = f ? r2(2) : 0, I = A.imp;
  for (let i = 0; i < 15; i++) { const u = (p[i * 3 + 1] - A.y) / K / (A.size || 1) - .9; set(i, bx + r2(.25), by + r2(.2), bz + spin * u + r2(.25)); }
  if (I && I.push) { // 被箭帶倒：離中箭的地方越近推得越多，腳跟留在原地，所以人是往後翻而不是平移
    const c = { head: 1.75, torso: 1.3, arm: 1.3, leg: .35 }[I.part], s = I.part === 'arm' ? I.b === 3 || I.b === 5 ? 1 : -1 : 0;
    for (let i = 0; i < 15; i++) { const u = (p[i * 3 + 1] - A.y) / K / (A.size || 1), w = max(.22, 1.45 - abs(u - c) * .95), t = s && (i === (s > 0 ? 4 : 3) || i === (s > 0 ? 6 : 5) || i === (s > 0 ? 8 : 7)) ? 1.5 : s && i > 2 && i < 9 ? .35 : 1; add(i, I.x * w * t, I.y * min(1.3, u), I.z * w * t); }
  } else if (I) for (const [i, w] of { head: [[2, 1], [1, .45]], torso: [[1, .8], [3, .7], [4, .7], [0, .5]], arm: [[I.b > 0 && (I.b === 3 || I.b === 5) ? 4 : 3, 1.2], [1, .3]], leg: [[I.b > 0 && (I.b === 7 || I.b === 9) ? 12 : 11, 1.1], [13, .5], [0, .3]], all: [...Array(15)].map((_, i) => [i, 1]) }[I.part] || []) add(i, I.x * w, I.y * w, I.z * w);
  R.limp = I && I && I.push ? I.part === 'leg' ? .05 : .3 : I && I.part === 'head' ? .05 : f ? 0 : .4; A.falling = 0; // 被射頭會直接癱軟，其他人會先踉蹌
  if (!A.unarmed) toss(A, 'arm', 8, bx * .6 + r2(1), 1 + random() * 1.5, bz * .6 + r2(1)); if (A.shield) toss(A, 'kite', 7, bx + r2(.8), 1.2, bz + r2(.8)); A.shield = 0; A.unarmed = 1; if (helmOf(A) && random() < .35) doff(A, bx, 1.5, bz); if (A.cuts) split(A);
  function set(i, x, y, z) { q[i * 3] = p[i * 3] - x * H; q[i * 3 + 1] = p[i * 3 + 1] - y * H; q[i * 3 + 2] = p[i * 3 + 2] - z * H; } function add(i, x, y, z) { q[i * 3] -= x * H; q[i * 3 + 1] -= y * H; q[i * 3 + 2] -= z * H; }
}
const EVERY = [...Array(15).keys()];
/** 斷開之後，只有還連著的關節參與物理。A.live 是還在的關節。 */
export function tie(A) { const R = A.rag, on = ([a, b]) => A.live[a] && A.live[b]; R.on = EVERY.filter(i => A.live[i]); R.bones = BONE.map((b, i) => [...b, i]).filter(on); R.soft2 = SOFT.map((b, i) => [...b, i]).filter(on); R.apart = APART.filter(on); }
const dist = (p, a, b) => hypot(p[a * 3] - p[b * 3], p[a * 3 + 1] - p[b * 3 + 1], p[a * 3 + 2] - p[b * 3 + 2]);
function link(p, a, b, l, k, minOnly) { a *= 3; b *= 3; const x = p[b] - p[a], y = p[b + 1] - p[a + 1], z = p[b + 2] - p[a + 2], d = sqrt(x * x + y * y + z * z) || 1e-4; if (minOnly && d >= l) return; const s = (d - l) / d * .5 * k; p[a] += x * s; p[a + 1] += y * s; p[a + 2] += z * s; p[b] -= x * s; p[b + 1] -= y * s; p[b + 2] -= z * s; }
/** R.keep：守軍倒在牆上會被矮牆和護欄擋住，不會穿出去摔到城外。 */
function tick(A, R) {
  const { p, q } = R; R.keep = A.mine && A.y > 1 && !R.drag; let mv = 0, land = 0; R.t += H; const Q = K * (A.size || 1), drag = .995, on = R.on || EVERY, all = !R.on, o = on[0] * 3;
  for (const k of on) { const i = k * 3, x = p[i], y = p[i + 1], z = p[i + 2], c = v => max(-.45, min(.45, v)); p[i] += c((x - q[i]) * drag); p[i + 1] += c((y - q[i + 1]) * drag - 14 * H * H); p[i + 2] += c((z - q[i + 2]) * drag); q[i] = x; q[i + 1] = y; q[i + 2] = z; }
  for (let n = 0; n < 7; n++) {
    if (all) { BONE.forEach(([a, b], i) => link(p, a, b, R.len[i], 1)); SOFT.forEach(([a, b, k], i) => link(p, a, b, R.soft[i], k)); } else { for (const [a, b, i] of R.bones) link(p, a, b, R.len[i], 1); for (const [a, b, k, i] of R.soft2) link(p, a, b, R.soft[i], k); } for (const [a, b, l] of all ? APART : R.apart) link(p, a, b, l * Q, .8, 1); if (R.pins) for (const [k, x, y, z, s] of R.pins) { const i = k * 3; p[i] += (x - p[i]) * s; p[i + 1] += (y - p[i + 1]) * s; p[i + 2] += (z - p[i + 2]) * s; } // 被人抓著的關節
    if (R.t < R.limp) { if (all || A.live[13]) link(p, 9, 13, R.leg[0], .7); if (all || A.live[14]) link(p, 10, 14, R.leg[1], .7); }
    for (const k of on) { const i = k * 3, r = RAD[k] * Q; if (n === 0 && !R.drag && solid(p[i], p[i + 1], p[i + 2]) && !solid(q[i], q[i + 1], q[i + 2])) { p[i] = q[i]; p[i + 2] = q[i + 2] + .01; q[i + 2] = p[i + 2] - .012; }
      if (n === 0 || n === 6) R['g' + k] = floorY(p[i], q[i + 1], p[i + 2]); if (R.keep && (n === 0 || n === 6) && !floors(p[i], p[i + 2]).some(f => abs(f[0] - A.y) < 1.2)) { R['g' + k] = max(R['g' + k], A.y); p[i] += (p[0] - p[i]) * .06; p[i + 2] += (p[2] - p[i + 2]) * .06; if (k === 0) { p[0] = q[0]; p[2] = q[2]; } } const g = R['g' + k] + r; if (p[i + 1] < g) { const v = q[i + 1] - p[i + 1]; if (n === 0 && v > .06) land = max(land, v); p[i + 1] = g; if (n === 6) { q[i] += (p[i] - q[i]) * .38; q[i + 2] += (p[i + 2] - q[i + 2]) * .38; q[i + 1] = g + min(0, (p[i + 1] - q[i + 1]) * -.1); } } }
  }
  for (const k of on) for (let i = k * 3; i < k * 3 + 3; i++) mv = max(mv, abs(p[i] - q[i]));
  if (land && !R.thud) { R.thud = 1; hooks.fx('dust', p[o], p[o + 1] - .2, p[o + 2]); if (!A.mine) hooks.fx('pool', p[o], p[o + 1], p[o + 2], A.stumps ? 1.5 : .8); if (land > .12) { if (all) hooks.fx('dust', p[6], p[7], p[8]); hooks.sfx('dirt', A); } }
  R.still = mv < .006 ? R.still + 1 : 0; if (R.still > 15 || R.t > 7) R.sleep = A.wound ? 0 : 1;
}
/** 死掉的人每格呼叫一次。 */
export function ragdoll(A, dt) {
  if (!A.rag) { if (!A.j) return; begin(A); } const R = A.rag; bleed(A, dt); if (!R.sleep) { R.acc = min(.1, R.acc + dt); while (R.acc >= H && !R.sleep) { R.acc -= H; tick(A, R); } A.j.set(R.p); if (!A.piece) { A.x = R.p[0]; A.z = R.p[2]; } A.fall = 1;
    if (!A.mine && !A.piece && R.q[1] - R.p[1] > .05) for (const o of G.foes) if (!o.dead && o.zone === 'climb' && !R.hit.has(o) && hypot(o.x - R.p[0], o.y + 1.2 - R.p[1], o.z - R.p[2]) < 1) { R.hit.add(o); hurtFoe(o, 18, null); o.stag = max(o.stag, .7); hooks.sfx('hit', o); } } // 掉下來會撞到梯子上的人
}

// ---- 近戰的打擊 ----
/** 出手：rate 是 swing 每秒走多快。武器真的揮到了才執行 fn。 */
export function blow(A, rate, fn) { A.swing = .01; A.poise = 1.6; A.balk = 0; nextMove(A); if (!A.beast) hooks.sfx(A.orc ? 'orcSwing' : 'swing', A); A.blow = { t: HIT / rate, fn }; }
/** 揮出去的武器落下、被打退的人滑行、命中的亮光退掉。每一格每人呼叫一次。 */
export function land(A, dt) {
  if (A.poise) A.poise = max(0, A.poise - dt * .5); if (A.parry) A.parry = max(0, A.parry - dt / .38);
  if (A.flash) A.flash = max(0, A.flash - dt / .13);
  if (A.stick > 0) { A.stick -= dt; if (A.held && A.swing) A.swing = A.held; if (A.stick > 0) return; A.held = 0; } // 砍中的一瞬間兩個人都頓住，才有砍進去的感覺
  const b = A.blow; if (b) { if (A.dead || A.kd > 0) A.blow = null; else if ((b.t -= dt) <= 0) { A.blow = null; b.fn(); } }
  const v = A.shove; if (!v) return; if (A.dead || hypot(v.x, v.z) < .4) { A.shove = null; return; }
  const x = A.x + v.x * dt, z = A.z + v.z * dt, k = 1 - min(1, dt * 10); v.x *= k; v.z *= k; if (A.zone === 'yard' || A.zone === 'field' ? !solid(x, A.y + 1, z) : floors(x, z).some(f => abs(f[0] - A.y) < .3)) { A.x = x; A.z = z; } else A.shove = null;
}
/** 打退一段距離（公尺）。在牆上只沿著牆退，才不會掉出去。 */
export function shove(A, dx, dz, m) { if (A.huge) m *= .25; A.shove = A.zone === 'yard' ? { x: dx * m * 10, z: dz * m * 10 } : { x: Math.sign(dx || 1) * m * 10, z: 0 }; A.blow = null; }
/** 打中的樣子：人閃一下；鐵甲冒火花，盾牌掉木屑，其他人噴血。 */
/** 依對方出的招，把人打得往那一邊歪。 */
export const knockAside = (f, by) => { const m = by.swing && MOVES[by.move]; if (m) f.jolt = m.side * .95; };
export function gash(A, x, y, z, dx = 0, dz = 0, block = 0, how) { if (!block) wound(A, x, y, z, dx, dz, how); A.flash = block ? .5 : 1; if (block) A.parry = 1; hooks.fx(block ? 'chip' : A.armor ? 'spark' : 'blood', x, y, z, dx, dz); }

/** 兵器在 (dx, dz) 方向打到 A 的哪一點：照揮砍的高度和左右，貼在他身體的表面上。 */
function touch(by, A, dx, dz) {
  const w = by.hero ? null : WEAPON[wield(by)], r = w && w.edge ? w.edge[1] * .85 : w ? 1.2 : by.hero ? .75 : .4, Z = A.size || 1, q = by.beast ? [by.x + dx, by.y + .8, by.z + dz] : tip(by, HIT, r), side = max(-.22, min(.22, (q[0] - A.x) * dz - (q[2] - A.z) * dx));
  return [A.x - dx * .27 * Z + dz * side, max(A.y + (A.beast ? .5 : .95) * Z, min(A.y + (A.beast ? 1.1 : 2.15) * Z, q[1])), A.z - dz * .27 * Z - dx * side];
}
/** 穿著板甲或布面鐵甲，刀砍上去是金屬聲。 */
const plated = A => A.armor || A.mine && !A.bare && (A.hero ? A.gear > 1 : A.kind === 'sword' && (A.tier || 0) > 1);
/**
 * 近戰打中的那一刻。kind：hit 打進身體、shield 被盾擋下、parry 被兵器架開。
 * 兩個人都頓一下，血和火花從接觸的那一點、順著刀走的方向噴出去，聲音照兵器和對方的盔甲分開；沒打進去的兵器會彈回來。
 */
export function bite(by, A, kind = 'hit', o = {}) {
  const l = hypot(A.x - by.x, A.z - by.z), dx = l > .05 ? (A.x - by.x) / l : sin(by.yaw), dz = l > .05 ? (A.z - by.z) / l : cos(by.yaw), how = o.how || howOf(by), hard = plated(A), m = MOVES[by.move], side = m ? m.side : 0, fx = dx * .55 + dz * side * .8, fz = dz * .55 - dx * side * .8;
  let [x, y, z] = touch(by, A, dx, dz); if (kind === 'shield' && A.j) { const s = shieldOf(A); x = (x + s.x) / 2; y = (y + s.y) / 2; z = (z + s.z) / 2; }
  if (kind === 'hit') {
    gash(A, x, y, z, dx, dz, 0, { by, arm: o.arm || MARKS[how], big: o.big }); if (!hard || how === 'bash' || o.big) hooks.fx(A.beast || !hard ? 'cut' : 'spurt', x, y, z, fx, fz); if (hard) hooks.fx('spark', x, y, z, fx, fz);
    hooks.sfx(hard ? 'cutPlate' : how === 'bash' ? 'bash' : how === 'stab' ? 'stab' : 'cut', A);
  } else { gash(A, x, y, z, -dx, -dz, 1); if (kind === 'parry') hooks.fx('spark', x, y, z, -dx * .4 + dz * side * .5, -dz * .4 - dx * side * .5); hooks.sfx(kind === 'parry' ? 'sword' : 'cutShield', A); by.balk = 1; }
  const t = (kind === 'hit' ? how === 'bash' || by.huge ? .095 : how === 'chop' ? .085 : .07 : .05) + (o.big ? .03 : 0); if (by.swing) { by.stick = t; by.held = max(by.swing, HIT + .01); } if (!A.huge) { A.stick = max(A.stick || 0, t * .8); if (A.swing && !A.held) A.held = A.swing; }
  return [dx, dz];
}
/** 被打得往後踉蹌一步，出到一半的招不會因此取消。 */
export function reel(A, dx, dz, m) { if (A.dead || A.huge || A.team || A.zone !== 'yard' && A.zone !== 'field' && abs(dx) < .7) return; const b = A.blow; shove(A, dx, dz, m); A.blow = b; }

// ---- 脫手的裝備 ----
function toss(A, k, joint, vx, vy, vz, o = {}) { const j = joint * 3, s = sin(A.yaw), c = cos(A.yaw); G.props.push({ k, src: A, x: A.j[j], y: A.j[j + 1], z: A.j[j + 2], vx, vy, vz, u: [0, 1, 0], r: [s, 0, c], w: [r2(9), r2(5), r2(9)], ...o }); if (G.props.length > 260) G.props.shift(); }
export function doff(A, x, y, z) { toss(A, 'helm', 2, x + r2(.6), y, z + r2(.6)); A.bare = 1; }
export function disarm(A, x, z) { toss(A, 'arm', 8, x + r2(.8), 2.2, z + r2(.8)); A.unarmed = 1; A.weak = 1; }
export function splitShield(A, x, z) { const s = shieldOf(A), L = [cos(A.yaw), -sin(A.yaw)]; for (const [k, e] of [['halfL', 1], ['halfR', -1]]) toss(A, k, 7, x * .4 + L[0] * e * 2, 2.4 + random(), z * .4 + L[1] * e * 2, { x: s.x, y: s.y, z: s.z }); A.shield = 0; A.sa = null; hooks.fx('chips', s.x, s.y, s.z); hooks.sfx('wood', A); }
export function stepProps(dt) {
  for (const p of G.props) {
    if (p.rest) continue; p.vy -= 12 * dt; const x = p.x, z = p.z; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (solid(p.x, p.y, p.z)) { p.x = x; p.z = z; p.vx *= -.3; p.vz *= -.3; }
    for (const v of [p.u, p.r]) { const [a, b, c] = p.w; const n = [v[0] + (b * v[2] - c * v[1]) * dt, v[1] + (c * v[0] - a * v[2]) * dt, v[2] + (a * v[1] - b * v[0]) * dt], l = hypot(...n) || 1; for (let i = 0; i < 3; i++) v[i] = n[i] / l; }
    const g = floorY(p.x, p.y + .3, p.z) + .06; if (p.y > g) continue; p.y = g; if (abs(p.vy) > 2) hooks.sfx(p.k === 'helm' || p.k === 'arm' ? 'metal' : 'wood', p);
    p.vx *= .55; p.vz *= .55; p.w = p.w.map(v => v * .55); if (abs(p.vy) > 1.4) { p.vy *= -.38; continue; } p.rest = 1; const a = random() * 6.3, h = [sin(a), 0, cos(a)]; // 停下來時躺平
    if (p.k === 'helm') { p.u = [h[0], .45, h[2]]; p.r = [h[2], 0, -h[0]]; p.y = g + .1; } else { p.u = [h[0], .03, h[2]]; p.r = [0, 1, 0]; }
  }
}
