// 左右側牆的進攻：王城以前打城堡的側牆，王城打外城的側牆，尺寸都讀 layout.js 的 SIDE。純規則，不碰畫面。
// 走側面的敵人都有 fs（-1 西、1 東），正面的規則不會碰他們；側牆頂的 zone 是 sL／sR，牆內木梯是 sdn。
import { S, G, hooks } from './game.js';
import { LAY, SIDE } from './layout.js';
import { turn } from './util.js';
const { abs, hypot, min, max, sign, random, PI, round } = Math, rnd = (a, b) => a + random() * (b - a);

/** 這一片牆頂（分區名）朝哪一側挨打，-1 西、1 東、0 不會。王城的內側牆外面是街道，不算。 */
export const sideOf = g => g === (LAY.city ? 'cSL' : 'sL') ? -1 : g === (LAY.city ? 'cSR' : 'sR') ? 1 : 0;
/** 已經翻過外城側牆、走在城郊街上的人。 */
export const inTown = f => LAY.city > 0 && !!f.fs && !!f.way;
export const zoneOf = s => s < 0 ? 'sL' : 'sR', isSide = z => z === 'sL' || z === 'sR';
export const nameOf = s => s < 0 ? '西' : '東';
/** 第 n 波（從 0 算）兩側各有幾架雲梯：第一波只打正面，第二波先來一側，第三波起三面都來。 */
export function sides(n, tactic) {
  if (n < 1) return null; if (n < 2) return { L: 0, R: 1 }; const k = n > 9 || tactic === 'flank' && n > 6 ? 2 : 1; return { L: k, R: k };
}
export const tell = f => f ? ' ' + [['L', '西'], ['R', '東']].filter(([k]) => f[k]).map(([k, n]) => `${n}側 ${f[k]} 架`).join('、') + '雲梯會繞過來，' + (S.stage > 3 ? '外城' : '') + '側牆頂要有人。' : '';
/** 把一部分的人改派到側面，總人數不變；多出來的只有雲梯隊。 */
export function muster(q, f) {
  if (!f) return; const cut = (kind, n, s) => { const L = q.filter(o => o.kind === kind && !o.fs && !o.boss); for (let i = 0; i < n && L.length > 2; i++) { const o = L.splice(L.length * (i * .37 % 1) | 0, 1)[0]; o.fs = s; o.x = s * rnd(16, 27); } };
  const all = k => q.filter(o => o.kind === k).length, m = all('militia'), h = all('shield'), b = all('bow');
  for (const s of [-1, 1]) { const n = f[s < 0 ? 'L' : 'R']; if (!n) continue; for (let i = 0; i < n; i++) q.push({ t: 4 + i * 9 + random() * 3, team: 'ladder', fs: s, x: s * 25 }); cut('militia', min(m * .2, 5 + 5 * n) | 0, s); cut('shield', min(h * .2, 4 * n) | 0, s); cut('bow', min(b * .25, 1 + 2 * n) | 0, s); cut('berserk', all('berserk') * .2 | 0, s); cut('goblin', all('goblin') * .25 | 0, s); cut('flayed', all('flayed') * .2 | 0, s); }
}
const live = f => !f.dead, crew = s => G.teams.filter(t => t.fs === s && (t.crew.length || !((t.idle || 0) > 15)));
const FOE = (s, lad) => G.foes.filter(o => live(o) && o.fs === s && o.zone === 'field' && !o.team && o.lad === lad);
export const alarmed = s => G.foes.some(f => live(f) && (f.fs === s && !inTown(f) || f.zone === zoneOf(s)));

// ---- 路線：先在正面外側往下走，離角塔夠遠再轉到側面 ----
export const turnIn = (o, s, off = 0) => { for (const [x, z, till] of SIDE.turn) if (o.z > till) return [s * x + off, z]; return null; };
/** 側面的人在城外的一格。 */
export function step(f, sp, dt, h) {
  if (inTown(f)) return void street(f, sp, dt, h);
  const s = f.fs, D = SIDE.off, a = abs(f.x), seed2 = f.seed * 53 % 1; f.y = 0; if (f.goal !== 'flank' && f.goal !== 'shoot') f.ret = 1; const stay = () => { f.mv = max(0, (f.mv || 0) - dt * 4); f.vx = f.vz = 0; f.yaw = turn(f.yaw, -s * PI / 2, dt * 4); };
  if (a < SIDE.cr[1] && abs(f.z - SIDE.cz) < SIDE.cr[0]) { h.go(f, s * (30 + D), f.z, sp, dt); return; } // 被擠到角塔旁邊，先退開
  if (f.ret) { // 側面沒梯子可爬了，繞回正面
    f.guard = 0; if (f.z < SIDE.back) return void h.go(f, s * (a > 29.5 + D || f.z > 3 && !D ? max(29.5 + D, a - 2) : 31 + D), a > 29 + D ? SIDE.back + 1 : f.z, sp, dt); Object.assign(f, { fs: 0, ret: 0, goal: f.goal === 'shoot' ? 'shoot' : 'gate', wide: undefined, lad: null }); return; }
  const w = turnIn(f, s, f.lane * 1.4); if (w) { f.guard = 0; return void h.go(f, ...w, sp, dt); }
  if (f.goal === 'shoot') { const x = s * (35.5 + D + f.seed * 4), z = -9 - seed2 * 15; if (!f.set && !h.go(f, x, z, sp, dt)) return; f.set = 1; f.mv = 0; f.vx = f.vz = 0; return h.bow(f, dt); }
  const L = G.ladders.filter(l => l.fs === s && !l.gone); let l = L.includes(f.lad) ? f.lad : null;
  if (!l && L.length) l = f.lad = L.map(l => [FOE(s, l).length * 2 + abs(l.z - f.z) * .5, l]).sort((p, q) => p[0] - q[0])[0][1];
  f.guard = f.shield ? .9 : 0;
  if (!l) { f.lad = null; const T = crew(s); if (!T.length && !G.spawn.some(o => o.fs === s && o.team)) { if ((f.lost = (f.lost || 0) + dt) > 5) f.ret = 1; } else f.lost = 0; const x = s * (31.5 + D + f.seed * 4.5), z = (T[0]?.wz ?? -16) + (seed2 - .5) * 10; if (hypot(x - f.x, z - f.z) > .9) h.go(f, x, z, sp, dt); else stay(); return; }
  const me = hypot(f.x - l.x, f.z - l.z); let r = 0; for (const o of FOE(s, l)) if (o !== f && !(o.kd > 0) && hypot(o.x - l.x, o.z - l.z) < me) r++;
  if (r > 2) { if (r > 5 && L.length > 1 && random() < dt * .3) f.lad = null; const d = 3 + Math.sqrt(r - 2) * 1.3, u = (f.seed * 2 - 1) * 1.1, x = l.x + s * Math.cos(u) * d, z = l.z + Math.sin(u) * d; if (hypot(x - f.x, z - f.z) > 1) h.go(f, x, z, sp, dt); else stay(); return; } // 前幾個往前擠，其他人圍在後面等
  const x = l.x + s * (l.up < 1 ? 1.9 + r * 1.1 : r * 1.15); if (abs(f.z - l.z) > .7 && a < abs(l.x) + 1.6) return void h.go(f, l.x + s * 2.4, l.z, sp, dt);
  if (!h.go(f, x, l.z, sp, dt)) return; stay(); if (!r && l.up >= 1 && !G.foes.some(o => o !== f && live(o) && o.zone === 'climb' && o.lad === l && o.s < .2)) { f.zone = 'climb'; f.s = 0; }
}
/** 潰逃：先離開側面，回到正面的路。 */
export function leave(f) {
  if (inTown(f)) { f.goal = 'town'; return null; } // 在城郊裡沒有退路，只好往前打
  const a = abs(f.x), D = SIDE.off; return f.fs && f.z < SIDE.back + .5 ? { x: f.fs * (a > 29 + D ? max(29.5 + D, a - 2) : 31 + D), z: a > 29 + D ? SIDE.back + 1.5 : f.z } : null;
}
/** 城郊的街：沿街走到階梯牆的拱門，把鐵柵絞起來，鑽進去打內牆，外城門等於被繞過。G.arch 是兩邊鐵柵升起的程度。 */
function street(f, sp, dt, h) {
  const s = f.fs, k = s < 0 ? 0 : 1, A = SIDE.arch; f.y = 0; f.guard = f.shield ? .8 : 0;
  if (!f.way.length) { Object.assign(f, { fs: 0, way: null, goal: 'gate', wide: undefined }); return; }
  const [x, z] = f.way[0], arch = abs(x) === A[0]; if (arch && G.arch[k] < 1) { // 最前面的人絞鐵柵，後面的人排隊
    const me = hypot(f.x - x, f.z - z); let r = 0; for (const o of G.foes) if (o !== f && live(o) && inTown(o) && o.fs === s && o.way.length && abs(o.way[0][0]) === A[0] && hypot(o.x - x, o.z - z) < me) r++;
    if (r > 1) { const d = s * (1.6 + (r - 1) * .9); if (h.go(f, x + d, z + (r % 2 ? .7 : -.7), sp, dt)) { f.mv = 0; f.vx = f.vz = 0; f.yaw = turn(f.yaw, -s * PI / 2, dt * 5); } return; }
    if (!h.go(f, x, z + (r ? .7 : -.7), sp, dt) && me > 1.2) return; f.mv = 0; f.vx = f.vz = 0; f.act = 'push'; f.yaw = turn(f.yaw, -s * PI / 2, dt * 6); if (r) return;
    if (!G.arch[k]) { hooks.alert(`敵人在絞${nameOf(s)}側拱門的鐵柵！`); hooks.sfx('chain', f); } G.arch[k] = min(1, G.arch[k] + dt / 7); if (G.arch[k] >= 1) hooks.alert(`${nameOf(s)}側拱門開了，敵人繞過外城門！`); return; }
  if (h.go(f, x, z, sp, dt) || hypot(f.x - x, f.z - z) < .5) f.way.shift();
}
/** 被擠到的人不能穿過外城的側牆。回傳 true 代表這個人歸側面管，不套用正面的限制。 */
export function hold(f) { if (!f.fs) return false; if (LAY.city && !f.way && f.z < SIDE.cz + 2.5) f.x = f.fs * max(abs(f.x), SIDE.x + SIDE.t + (f.lad ? .5 : 1.6)); else if (!LAY.city && !f.way && f.z < -5 && abs(f.x) > SIDE.x - 1.5) f.x = f.fs * max(abs(f.x), SIDE.foe[0] - .38); return true; }
/** 巡牆的人開戰後守自己那一側：一架梯子去一個人，從牆頂往梯上丟石頭；有人爬上來就躲進塔裡。回傳 true 代表這一格有事做。 */
export function watch(o, dt, walk) {
  const s = sign(o.x); if (G.day || !alarmed(s)) return false; if (G.foes.some(f => live(f) && f.zone === zoneOf(s))) o.hide = G.t + 6; const up = o.hide > G.t, /* 敵人一個接一個上來，別在空檔跑出去 */ go = z => walk(o, o.x, z, up ? 3.6 : 2.8), first = z => !G.watch.some(q => q !== o && sign(q.x) === s && abs(q.z - z) + (q.b > 0 ? 0 : .01) < abs(o.z - z)), rest = () => { o.act = 'melee'; o.yaw = turn(o.yaw, s * PI / 2, dt * 5); return true; };
  if (up) return go(o.b > 0 ? SIDE.cz : -21) ? rest() : true;
  const l = G.ladders.filter(l => l.fs === s && !l.gone && !l.rubble && l.up > .5 && first(l.z)).sort((a, b) => abs(a.z - o.z) - abs(b.z - o.z))[0]; const c = !l && G.teams.find(t => t.fs === s && t.crew.length && t.z < SIDE.seen && first(t.wz)); if (!l) return go((c ? c.wz : o.b > 0 ? 9 : -12) + (o.b > 0 ? .5 : -.5)) ? rest() : true;
  if (!go(l.z + (o.b > 0 ? .5 : -.5))) return true; rest(); o.act = 'carry'; const f = l.up >= 1 && G.foes.filter(f => live(f) && f.zone === 'climb' && f.lad === l).sort((a, b) => b.s - a.s)[0]; o.toss = max(0, (o.toss ?? 2) - dt); if (o.toss > 3.2) o.act = 'drag'; if (!f || o.toss) return true;
  o.toss = 4; const y = SIDE.h + 1.5, x = s * (abs(o.x) + .9), t = max(.22, Math.sqrt(2 * max(.3, y - f.y - 1) / 16)); G.stones.push({ x, y, z: o.z, vx: (f.x - x) / t, vz: (l.z - o.z) / t, vy: 0, r: .26, dmg: 45, by: o, wall: 1, hit: new Set() }); hooks.sfx('chain', o); return true;
}
/** 爬梯的一格。回傳 true 代表翻上牆頂了。 */
export function climb(f, l) {
  f.yaw = -l.fs * PI / 2; f.x = l.x + l.fs * (l.rubble ? -.35 : .35 - .7 * max(0, (f.s - .92) / .08)) /* 人在梯子外側，最後一步才跨進來 */ + (l.tx - l.x) * f.s; f.z = l.z; f.y = f.s * (l.h - .1); if (f.s < 1) return false;
  l.over = (l.over || 0) + 1; f.zone = l.side; f.y = SIDE.h; f.x = l.fs * (SIDE.walk + .1); if (l.over % 4 === 0) { hooks.fx('chip', l.tx, f.y + 1, l.z); hooks.sfx('stone', f); } return true;
}
/** 上了側牆：先打牆上的人，沒人了就從牆內的木梯下去。 */
export function onWall(f, sp, dt, h) {
  const s = f.zone === 'sdn' ? sign(f.x) : f.zone === 'sL' ? -1 : 1;
  if (f.zone === 'sdn') { f.s = max(0, f.s - dt / 2.1); f.act = 'climb'; f.mv = 0; f.yaw = s * PI / 2; f.phase += dt * 5; f.x = s * (SIDE.foot + (SIDE.top - SIDE.foot) * max(0, (f.s - .85) / .15)); f.z = SIDE.dz[s < 0 ? 0 : 1]; f.y = SIDE.h * min(1, f.s / .92); if (f.s > 0) return;
    if (LAY.city) { Object.assign(f, { zone: 'field', y: 0, fs: s, lad: null, way: SIDE.way[s < 0 ? 0 : 1].slice(), goal: 'town', set: 0, ret: 0 }); if (!G.towned) { G.towned = 1; hooks.alert('敵人翻進城郊，往拱門去了！'); } return; }
    Object.assign(f, { zone: 'yard', y: 0, fs: 0, lad: null, way: SIDE.way[s < 0 ? 0 : 1].slice(), goal: 'gate' }); if (!G.fell) { G.fell = 1; hooks.alert('敵人翻進內院！守住主塔'); } return; }
  f.y = SIDE.h; f.guard = f.shield ? .8 : 0; if (h.fightMan(f, h.guards(f.zone), 16, dt)) return;
  if (!h.go(f, s * SIDE.top, SIDE.dz[s < 0 ? 0 : 1], sp, dt) || G.foes.some(o => o !== f && live(o) && o.zone === 'sdn' && sign(o.x) === s && o.s > .6)) return; f.zone = 'sdn'; f.s = 1;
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
  const s = t.fs, D = SIDE.off, want = -s * PI / 2;
  if (t.st === 'march' && n > 1) {
    const w = turnIn(t, s), px = t.x, pz = t.z, near = abs(t.z - t.wz) < .15 && abs(t.x) < 32.5 + D; if (w) move(...w); else if (!near) move(s * (32 + D), t.wz);
    if (!w && near && move(s * (29.2 + D), t.wz) && abs(((t.yaw - want + 3 * PI) % (2 * PI)) - PI) < .1) { const e = SIDE.h + 1.1, [x0, x1] = SIDE.foe; t.st = 'raise'; t.lad = { fs: s, side: zoneOf(s), x: s * x0, z: t.wz, tx: s * x1, up: 0, push: 0, h: e, len: e + .6 }; G.ladders.push(t.lad); }
    t.yaw = turn(t.yaw, near ? want : hypot(t.x - px, t.z - pz) > .001 ? Math.atan2(t.x - px, t.z - pz) : t.yaw, dt * 1.6);
  } else if (t.st === 'raise') { t.lad.up = min(1, t.lad.up + (n > 1 ? dt * (.08 + n * .09) : 0)); if (t.lad.up >= 1) { for (const f of t.crew) { f.team = null; f.goal = 'flank'; f.lad = t.lad; } t.crew = []; hooks.alert(`雲梯架上${LAY.city ? '外城' : ''}${nameOf(s)}側牆！`); h.ring('ladder', t.lad, 2); return true; } }
  for (const f of t.crew) { const o = SLOT[f.slot], x = t.x - Math.sin(t.yaw) * o, z = t.z - Math.cos(t.yaw) * o, d = hypot(x - f.x, z - f.z); if (d > .5) h.go(f, x, z, 3.4, dt); else { f.vx = (x - f.x) / dt; f.vz = (z - f.z) / dt; f.x = x; f.z = z; const v = min(3, d / dt); f.mv = v > .1 ? 1 : 0; f.phase += dt * v * 2.5; f.yaw = turn(f.yaw, t.yaw, dt * 5); } f.act = t.st === 'raise' ? 'push' : 'carry'; }
  return false;
}
