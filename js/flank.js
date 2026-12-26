// 左右側牆的進攻：完整城堡起，雲梯隊和弓手會繞到城堡西側或東側。純規則，不碰畫面。
// 走側面的敵人都有 fs（-1 西、1 東），正面的規則不會碰他們；側牆頂的 zone 是 sL／sR，牆內木梯是 sdn。
import { S, G, hooks } from './game.js';
import { LAY, wallTop, SIDE } from './layout.js';
import { turn } from './util.js';
const { abs, hypot, min, max, sign, random, PI, round } = Math, rnd = (a, b) => a + random() * (b - a);

/** 側牆有沒有在打：只有完整城堡。王城的內牆外面是街道，之後再推到外城牆。 */
export const on = () => LAY.stage === 3 && !LAY.city;
export const zoneOf = s => s < 0 ? 'sL' : 'sR', isSide = z => z === 'sL' || z === 'sR';
export const nameOf = s => s < 0 ? '西' : '東';
/** 第 n 波（從 0 算）兩側各有幾架雲梯：平常一側，輪流換邊；後期或「搶攻城牆」時兩側都來。 */
export function sides(n, tactic) {
  if (S.stage !== 3 || n < 1) return null; const k = n > 8 ? 2 : 1, both = n > 9 || tactic === 'flank' && n > 4; return { L: both || n % 2 ? k : 0, R: both || !(n % 2) ? k : 0 };
}
export const tell = f => f ? ' ' + [['L', '西'], ['R', '東']].filter(([k]) => f[k]).map(([k, n]) => `${n}側 ${f[k]} 架`).join('、') + '雲梯會繞過來，側牆頂要有人。' : '';
/** 把一部分的人改派到側面，總人數不變；多出來的只有雲梯隊。 */
export function muster(q, f) {
  if (!f) return; const cut = (kind, n, s) => { const L = q.filter(o => o.kind === kind && !o.fs && !o.boss); for (let i = 0; i < n && L.length > 2; i++) { const o = L.splice(L.length * (i * .37 % 1) | 0, 1)[0]; o.fs = s; o.x = s * rnd(16, 27); } };
  const all = k => q.filter(o => o.kind === k).length, m = all('militia'), h = all('shield'), b = all('bow');
  for (const s of [-1, 1]) { const n = f[s < 0 ? 'L' : 'R']; if (!n) continue; for (let i = 0; i < n; i++) q.push({ t: 4 + i * 9 + random() * 3, team: 'ladder', fs: s, x: s * 25 }); cut('militia', min(m * .2, 5 + 5 * n) | 0, s); cut('shield', min(h * .2, 4 * n) | 0, s); cut('bow', min(b * .25, 1 + 2 * n) | 0, s); }
}
const live = f => !f.dead, crew = s => G.teams.filter(t => t.fs === s && (t.crew.length || !((t.idle || 0) > 15)));
const FOE = (s, lad) => G.foes.filter(o => live(o) && o.fs === s && o.zone === 'field' && !o.team && o.lad === lad);
export const alarmed = s => G.foes.some(f => live(f) && (f.fs === s || f.zone === zoneOf(s)));

// ---- 路線：先在正面外側往下走，離角塔夠遠再轉到側面 ----
const turnIn = (o, s, off = 0) => o.z > 15.5 ? [s * 29 + off, 14.6] : o.z > -3.5 ? [s * 31 + off, -4] : null;
/** 側面的人在城外的一格。 */
export function step(f, sp, dt, h) {
  const s = f.fs, a = abs(f.x), seed2 = f.seed * 53 % 1; f.y = 0; if (f.goal !== 'flank' && f.goal !== 'shoot') f.ret = 1; const stay = () => { f.mv = max(0, (f.mv || 0) - dt * 4); f.vx = f.vz = 0; f.yaw = turn(f.yaw, -s * PI / 2, dt * 4); };
  if (f.z < 1 && a < 28 && abs(f.z + 4) < 5.5) { h.go(f, s * 30, f.z, sp, dt); return; } // 被擠到角塔旁邊，先退開
  if (f.ret) { // 側面沒梯子可爬了，繞回正面
    f.guard = 0; if (f.z < 13) return void h.go(f, s * (a > 29.5 || f.z > 3 ? max(29.5, a - 2) : 31), a > 29 ? 14 : f.z, sp, dt); Object.assign(f, { fs: 0, ret: 0, goal: f.goal === 'shoot' ? 'shoot' : 'gate', wide: undefined, lad: null }); return; }
  const w = turnIn(f, s, f.lane * 1.4); if (w) { f.guard = 0; return void h.go(f, ...w, sp, dt); }
  if (f.goal === 'shoot') { const x = s * (35.5 + f.seed * 4), z = -9 - seed2 * 15; if (!f.set && !h.go(f, x, z, sp, dt)) return; f.set = 1; f.mv = 0; f.vx = f.vz = 0; return h.bow(f, dt); }
  const L = G.ladders.filter(l => l.fs === s && !l.gone); let l = L.includes(f.lad) ? f.lad : null;
  if (!l && L.length) l = f.lad = L.map(l => [FOE(s, l).length * 2 + abs(l.z - f.z) * .5, l]).sort((p, q) => p[0] - q[0])[0][1];
  f.guard = f.shield ? .9 : 0;
  if (!l) { f.lad = null; const T = crew(s); if (!T.length && !G.spawn.some(o => o.fs === s && o.team)) { if ((f.lost = (f.lost || 0) + dt) > 5) f.ret = 1; } else f.lost = 0; const x = s * (31.5 + f.seed * 4.5), z = (T[0]?.wz ?? -16) + (seed2 - .5) * 10; if (hypot(x - f.x, z - f.z) > .9) h.go(f, x, z, sp, dt); else stay(); return; }
  const me = hypot(f.x - l.x, f.z - l.z); let r = 0; for (const o of FOE(s, l)) if (o !== f && !(o.kd > 0) && hypot(o.x - l.x, o.z - l.z) < me) r++;
  if (r > 2) { if (r > 5 && L.length > 1 && random() < dt * .3) f.lad = null; const d = 3 + Math.sqrt(r - 2) * 1.3, u = (f.seed * 2 - 1) * 1.1, x = l.x + s * Math.cos(u) * d, z = l.z + Math.sin(u) * d; if (hypot(x - f.x, z - f.z) > 1) h.go(f, x, z, sp, dt); else stay(); return; } // 前幾個往前擠，其他人圍在後面等
  const x = l.x + s * (l.up < 1 ? 1.9 + r * 1.1 : r * 1.15); if (abs(f.z - l.z) > .7 && a < abs(l.x) + 1.6) return void h.go(f, l.x + s * 2.4, l.z, sp, dt);
  if (!h.go(f, x, l.z, sp, dt)) return; stay(); if (!r && l.up >= 1 && !G.foes.some(o => o !== f && live(o) && o.zone === 'climb' && o.lad === l && o.s < .2)) { f.zone = 'climb'; f.s = 0; }
}
/** 潰逃：先離開側面，回到正面的路。 */
export const leave = f => f.fs && f.z < 13.5 ? { x: f.fs * (abs(f.x) > 29 ? max(29.5, abs(f.x) - 2) : 31), z: abs(f.x) > 29 ? 14.5 : f.z } : null;
/** 爬梯的一格。回傳 true 代表翻上牆頂了。 */
export function climb(f, l) {
  f.yaw = -l.fs * PI / 2; f.x = l.x + l.fs * -.35 + (l.tx - l.x) * f.s; f.z = l.z; f.y = f.s * (l.h - .1); if (f.s < 1) return false;
  l.over = (l.over || 0) + 1; f.zone = l.side; f.y = wallTop(); f.x = l.fs * 23.4; if (l.over % 4 === 0) { hooks.fx('chip', l.tx, f.y + 1, l.z); hooks.sfx('stone', f); } return true;
}
/** 上了側牆：先打牆上的人，沒人了就從牆內的木梯下去。 */
export function onWall(f, sp, dt, h) {
  const s = f.zone === 'sdn' ? sign(f.x) : f.zone === 'sL' ? -1 : 1;
  if (f.zone === 'sdn') { f.s = max(0, f.s - dt / 2.1); f.act = 'climb'; f.mv = 0; f.yaw = s * PI / 2; f.phase += dt * 5; f.x = s * (SIDE.foot + (SIDE.top - SIDE.foot) * max(0, (f.s - .85) / .15)); f.z = SIDE.z; f.y = wallTop() * min(1, f.s / .92); if (f.s > 0) return; Object.assign(f, { zone: 'yard', y: 0, fs: 0, lad: null, way: SIDE.way[s < 0 ? 0 : 1].slice(), goal: 'gate' }); if (!G.fell) { G.fell = 1; hooks.alert('敵人翻進內院！守住主塔'); } return; }
  f.y = wallTop(); f.guard = f.shield ? .8 : 0; if (h.fightMan(f, h.guards(f.zone), 16, dt)) return;
  if (!h.go(f, s * SIDE.top, SIDE.z, sp, dt) || G.foes.some(o => o !== f && live(o) && o.zone === 'sdn' && sign(o.x) === s && o.s > .6)) return; f.zone = 'sdn'; f.s = 1;
}
/** 從木梯下來的人繞過房屋和上牆的樓梯，走到主塔前面。 */
export function inside(f, sp, dt, h) { if (!f.way || !f.way.length) return false; const [x, z] = f.way[0]; if (h.go(f, x, z, sp, dt) || hypot(f.x - x, f.z - z) < .4) f.way.shift(); return true; }

// ---- 雲梯隊 ----
const SLOT = [-2.5, -.9, .8, 2.5];
const freeZ = s => SIDE.lad.filter(z => !G.ladders.some(l => l.fs === s && !l.gone && l.z === z) && !G.teams.some(t => t.fs === s && t.wz === z));
/** 分到一個架梯的位置，滿了回傳 null。 */
export function berth(s) { const L = freeZ(s); return L.length ? L[random() * L.length | 0] : null; }
/** 搬梯子和架梯子的一格。回傳 true 代表這隊解散了。 */
export function team(t, n, dt, move, h) {
  const s = t.fs, want = -s * PI / 2;
  if (t.st === 'march' && n > 1) {
    const w = turnIn(t, s), px = t.x, pz = t.z, near = abs(t.z - t.wz) < .15 && abs(t.x) < 32.5; if (w) move(...w); else if (!near) move(s * 32, t.wz);
    if (!w && near && move(s * 29.2, t.wz) && abs(((t.yaw - want + 3 * PI) % (2 * PI)) - PI) < .1) { const e = wallTop() + 1.1; t.st = 'raise'; t.lad = { fs: s, side: zoneOf(s), x: s * 26.7, z: t.wz, tx: s * 24.55, up: 0, push: 0, h: e, len: e + .6 }; G.ladders.push(t.lad); }
    t.yaw = turn(t.yaw, near ? want : hypot(t.x - px, t.z - pz) > .001 ? Math.atan2(t.x - px, t.z - pz) : t.yaw, dt * 1.6);
  } else if (t.st === 'raise') { t.lad.up = min(1, t.lad.up + (n > 1 ? dt * n / 16 : 0)); if (t.lad.up >= 1) { for (const f of t.crew) { f.team = null; f.goal = 'flank'; f.lad = t.lad; } t.crew = []; hooks.alert(`雲梯架上${nameOf(s)}側牆！`); h.ring('ladder', t.lad, 2); return true; } }
  for (const f of t.crew) { const o = SLOT[f.slot], x = t.x - Math.sin(t.yaw) * o, z = t.z - Math.cos(t.yaw) * o, d = hypot(x - f.x, z - f.z); if (d > .5) h.go(f, x, z, 3.4, dt); else { f.vx = (x - f.x) / dt; f.vz = (z - f.z) / dt; f.x = x; f.z = z; const v = min(3, d / dt); f.mv = v > .1 ? 1 : 0; f.phase += dt * v * 2.5; f.yaw = turn(f.yaw, t.yaw, dt * 5); } f.act = t.st === 'raise' ? 'push' : 'carry'; }
  return false;
}
