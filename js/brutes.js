// 三種特別的敵人：狂戰士（跑得快、連砍）、巨漢（大錘、打飛人、倒下壓死自己人）、挖牆工兵（躲在木棚下把牆挖塌）。純規則，不碰畫面。
import { S, G, hooks, hurtMan, hurtFoe } from './game.js';
import { LAY, CITY, SIDE, wallTop } from './layout.js';
import { stoneK, tally } from './estate.js';
import { shove, gash } from './react.js';
import { cave } from './scars.js';
import { turnIn, zoneOf, nameOf } from './flank.js';
import { carry } from './city.js';
import { turn } from './util.js';
const { abs, hypot, min, max, sin, cos, sqrt, random, PI } = Math;

/** 每一波有幾個，從 0 算。工兵是幾座木棚。 */
const COUNT = { berserks: [0, 0, 0, 4, 5, 6, 8, 10, 12, 14, 16, 20, 20, 24, 30], brutes: [0, 0, 0, 0, 0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 6], saps: [0, 0, 0, 0, 0, 0, 0, 1, 1, 2, 2, 2, 2, 3, 3] };
const FIRST = { berserks: '狂戰士第一次出現：跑得快，沒穿盔甲，趁還沒靠近就射倒。', brutes: '巨漢第一次出現：很耐射，瞄準頭，或用石頭和弩砲。', saps: '挖牆工兵第一次出現：箭射不穿木棚，要從牆上丟石頭砸。' };
export const mix = n => Object.fromEntries(Object.keys(COUNT).map(k => [k, COUNT[k][n] || 0]));
export const news = n => Object.keys(COUNT).filter(k => COUNT[k].findIndex(v => v) === n).map(k => ' ' + FIRST[k]).join('');
/** 每座木棚去哪一面：後期有一座繞到側牆，0 是正面。 */
export const sapSides = w => Array.from({ length: w.saps }, (_, i) => w.flank && i === 1 ? w.flank.L >= w.flank.R ? -1 : 1 : 0);
export function muster(q, w) {
  for (let i = 0; i < w.berserks; i++) q.push({ t: 1 + i * .5, kind: 'berserk', x: (random() - .5) * 30, z: LAY.spawnZ - 3 + random() * 4 });
  for (let i = 0; i < w.brutes; i++) q.push({ t: 9 + i * 7, kind: 'brute', x: (random() - .5) * 16, z: LAY.spawnZ });
  sapSides(w).forEach((fs, i) => q.push({ t: 4 + i * 11, team: 'sap', side: i % 2 ? 'L' : 'R', ...fs ? { fs, x: fs * 25 } : {} }));
}
/** 剛上場時提醒一次。 */
export function cry(f) { const k = f.kind; if (k !== 'berserk' && k !== 'brute' || G.cried === undefined || G.cried[k]) return; G.cried[k] = 1; hooks.alert(k === 'brute' ? '巨漢上陣！瞄準他的頭' : '狂戰士衝過來了！趁還沒靠近射倒他們'); hooks.sfx(f.orc ? 'horde' : 'horn'); }

// ---- 巨漢 ----
/** 大錘橫掃：面前的人全部挨打，被打飛出去。 */
export function sweep(f, list, d) {
  const s = sin(f.yaw), c = cos(f.yaw); let n = 0; hooks.sfx('heavy', f); hooks.fx('dust', f.x + s * 1.6, f.y + .1, f.z + c * 1.6); G.shakeHit = max(G.shakeHit || 0, .14);
  for (const m of [...list]) { const dx = m.x - f.x, dz = m.z - f.z, q = hypot(dx, dz) || .01; if (m.dead || m.down > 0 || q > 2.9 || abs(m.y - f.y) > 1.8 || (dx * s + dz * c) / q < .2) continue; n++; const ux = dx / q, uz = dz / q; gash(m, m.x, m.y + 1.6, m.z, ux, uz); hurtMan(m, d * (n > 1 ? .6 : 1), f);
    if (m.dead) Object.assign(m, { falling: 1, vx: ux * 6, vz: uz * 6, vy: 3.6 }); else { shove(m, ux, uz, 2.4); m.stag = .7; hooks.say(m, '被打飛！', 'hot'); } }
  return n;
}
/** 倒下的那一刻壓到旁邊的人。每一格對倒地的巨漢呼叫。 */
export function topple(f) {
  if (f.crushed || f.deadT < .6) return; f.crushed = 1; const p = f.j; let n = 0; hooks.sfx('heavy', f); G.shakeHit = max(G.shakeHit || 0, .26); for (const i of [0, 1]) hooks.fx('dust', p[i * 3], .1, p[i * 3 + 2]);
  for (const o of G.foes) { if (o === f || o.dead || o.team || abs(o.y - f.y) > 1.5) continue; const d = min(...[0, 2, 11].map(i => hypot(o.x - p[i * 3], o.z - p[i * 3 + 2]))); if (d > 1.5) continue; n++; hurtFoe(o, 90, null); if (!o.dead && !o.size) { o.kd = 1.8; o.stag = 0; o.fallDir = -1; } }
  if (n) hooks.say(f, `壓倒 ${n} 人`, 'hot');
}

// ---- 挖牆工兵：木棚隊 t.kind === 'sap'，走的路和雲梯隊相同，貼到牆腳就開挖 ----
/** 四個人一起挖要幾秒，和木棚的耐久。 */
export const DIG = 26, SHED = 300; const ROCK = 78, W2 = 1.3, L2 = 2.1, TOP = 3;
const SLOT = [[-.62, -1.2], [.62, -1.2], [-.62, .7], [.62, .7]];
/** 守軍和城主丟石頭的位置：木棚正上方的牆頂。 */
export const above = t => t.fs ? { x: t.fs * SIDE.walk, y: SIDE.h, z: t.wz } : t.atCity ? { x: t.cx, y: CITY.h, z: CITY.z - .5 } : { x: t.wx, y: wallTop(), z: -4.55 };
export const key = t => t.fs ? (t.fs < 0 ? 'L' : 'R') + t.wz : 'x' + (t.atCity ? t.cx : t.wx);
export const digging = t => t.kind === 'sap' && t.st === 'dig' && t.hp > 0;
export const where = t => t.fs ? (LAY.city ? '外城' : '') + nameOf(t.fs) + '側牆' : (t.atCity ? '外城' : (t.wx < 0 ? '西' : '東')) + '牆';
const local = (t, x, z) => { const a = (t.yaw ?? PI) - PI, dx = x - t.x, dz = z - t.z; return [dx * cos(a) - dz * sin(a), dx * sin(a) + dz * cos(a)]; };
/** 箭從 (x,y,z) 飛到 (X,Y,Z) 會不會被木棚擋下。只有後面是開的。 */
export function covers(t, x, y, z, X, Y, Z) { if (t.kind !== 'sap' || t.hp <= 0 || Y > TOP) return false; const [a, b] = local(t, X, Z); if (abs(a) > W2 || abs(b) > L2) return false; return local(t, x, z)[1] <= L2 || y > TOP; }
/** 一格。回傳 true 代表這隊解散了。 */
export function dig(t, n, dt, mvTo, h) {
  const face = t.fs ? SIDE.x + SIDE.t + .1 : 0;
  if (t.st === 'march' && n) {
    if (t.fs) { const s = t.fs, D = SIDE.off, w = turnIn(t, s), px = t.x, pz = t.z, near = abs(t.z - t.wz) < .15 && abs(t.x) < 32.5 + D; if (w) mvTo(...w); else if (!near) mvTo(s * (32 + D), t.wz); else if (mvTo(s * (face + L2 + .1), t.wz)) begin(t); t.yaw = turn(t.yaw, near ? -s * PI / 2 : hypot(t.x - px, t.z - pz) > .001 ? Math.atan2(t.x - px, t.z - pz) : t.yaw, dt * 1.6); }
    else if (t.atCity) { if (mvTo(t.cx, CITY.z + (S.up.cwall > 1 ? 2.8 : 1.1) + L2)) begin(t); }
    else { const c = carry(t, mvTo); if (c === 'raise') t.atCity = 1; else if (!c && (t.lined ||= mvTo(t.wx, 2.6)) && mvTo(t.wx, LAY.wallZ + 1.3 + L2)) begin(t); }
  } else if (t.st === 'dig' && n) {
    t.dig = min(1, t.dig + dt * n / 4 / DIG); t.pick = (t.pick || 0) - dt; if (t.pick < 0) { t.pick = .55; const p = above(t), x = t.x + (t.fs ? -t.fs * L2 : 0), z = t.z - (t.fs ? 0 : L2); hooks.sfx('stone', t); hooks.fx('chip', x, .9, z); if (t.dig > .6) hooks.fx('dust', x, p.y * .5, z); }
    if (t.dig > .6 && !t.warned) { t.warned = 1; hooks.alert(where(t) + '快被挖塌了！'); h.ring('alarm', t, 3); }
    if (t.dig >= 1) { collapse(t); return true; }
  }
  const a = (t.yaw ?? PI) - PI, on = t.st === 'dig';
  for (const f of t.crew) { f.spear = 0; const [u, v] = SLOT[f.slot], x = t.x + u * cos(a) + v * sin(a), z = t.z - u * sin(a) + v * cos(a), d = hypot(x - f.x, z - f.z); if (d > .5) h.go(f, x, z, 3.4, dt); else { const m = min(3, d / dt); f.vx = (x - f.x) / dt; f.vz = (z - f.z) / dt; f.x = x; f.z = z; f.mv = m > .1 ? 1 : 0; f.phase += dt * m * 2.5; f.yaw = turn(f.yaw, PI + a, dt * 5); }
    const p = (f.t * .9 + f.slot * .4) % 1.2; f.act = !on ? 'push' : f.slot < 2 ? 'melee' : 'drag'; f.move = 'stab'; f.swing = on && f.slot < 2 && p < 1 ? p : 0; }
  return false;
}
function begin(t) { t.st = 'dig'; t.dig = 0; hooks.alert(`敵方工兵在挖${where(t)}！從牆上丟石頭砸木棚`); hooks.sfx('alarm', t); }
/** 牆塌了：碎石堆成一道斜坡，敵人直接跑上牆頂。它當成一架推不倒的雲梯。 */
export function collapse(t) {
  const s = t.fs || 0, city = t.atCity ? 1 : 0, W = s ? SIDE.h : city ? CITY.h : wallTop(), H = s || city ? W + 1 : W, run = 2 + W * .42, p = above(t);
  const l = { rubble: 1, up: 1, push: 0, h: H + .1, len: hypot(H, run) + .2, ...s ? { fs: s, side: zoneOf(s), x: s * (SIDE.x + SIDE.t + run), z: t.wz, tx: s * SIDE.foe[1] } : city ? { city: 1, wx: t.wx, x: t.cx, side: 'C', foot: CITY.z + 1 + run, tz: CITY.z + .3 } : { wx: t.wx, x: t.wx, side: t.wx < 0 ? 'L' : 'R', foot: LAY.wallZ + 1.1 + run, tz: LAY.wallZ + .6 } };
  G.ladders.push(l); S.scars.piles.push({ pile: 1, n: 2, fix: 0, x: s ? s * (SIDE.x + SIDE.t) : l.x, z: s ? t.wz : city ? CITY.z + 1 : LAY.wallZ + 1.1, fs: s, h: H, run, wood: !city && LAY.stage < 3 ? 1 : 0 }); if (!s && !city) cave(l.x);
  hooks.alert(where(t) + '塌了！敵人從缺口衝上來'); hooks.sfx('crash', t); hooks.sfx('impact', t); G.shakeHit = .45; for (let i = 0; i < 7; i++) hooks.fx('dust', t.x + (random() - .5) * 4, i * W / 6, t.z + (random() - .5) * 3); hooks.fx('chips', p.x, W, p.z); hooks.fx('chips', t.x, 1.5, t.z);
  for (const m of [...S.men, G.hero]) if (!m.dead && !(m.down > 0) && abs(m.y - W) < 1 && hypot(m.x - p.x, m.z - p.z) < 2.2) { hurtMan(m, 24); if (!m.dead) m.stag = .9; }
  for (const f of t.crew) { f.team = null; f.goal = s ? 'flank' : 'climb'; f.lad = l; f.swing = 0; f.act = 'melee'; } t.crew = [];
  for (const f of G.foes) if (!f.dead && !f.team && !f.size && f.zone === 'field' && !f.fs && !s && f.goal === 'gate' && hypot(f.x - l.x, f.z - l.foot) < 24 && random() < .6) { f.goal = 'climb'; f.lad = l; }
}
/** 從牆頂往木棚丟一塊石頭。 */
export function hurl(t, by) {
  const p = above(t), out = t.fs || 0, x = p.x + out * 1.3, z = p.z + (out ? 0 : 1.6), y = p.y + 1.5, T = max(.25, sqrt(2 * max(.4, y - TOP) / 16)); G.stones.push({ x, y, z, vx: (t.x - x) / T, vz: (t.z - z) / T, vy: 0, r: .36 * stoneK(), dmg: 55, by, wall: 1, hit: new Set() }); hooks.sfx('chain', by);
}
/** 石頭砸到木棚。回傳 true 代表被屋頂擋下，砸不到底下的人。 */
export function dent(s) {
  if (s.done || s.y > TOP + .35) return false; const t = G.teams.find(t => t.kind === 'sap' && t.hp > 0 && (([a, b]) => abs(a) < W2 + s.r && abs(b) < L2 + s.r)(local(t, s.x, s.z))); if (!t) return false;
  t.hp -= ROCK * stoneK(); t.hitT = G.t; tally('stone'); hooks.sfx('wood', s); hooks.fx('chips', s.x, TOP, s.z); if (t.hp > 0) hooks.say({ x: t.x, y: 2, z: t.z }, '木棚裂了', 'dim'); const a = (t.yaw ?? PI) - PI, e = random() < .5 ? -1.8 : 1.8; Object.assign(s, { done: .01, x: t.x + e * cos(a), z: t.z - e * sin(a), vy: 0 }); return true;
}
/** 守軍丟石頭的節奏，和外挑棚相同。 */
export function pelt(m, t, dt) { m.wait += dt; if (!m.rock) { m.act = 'drag'; if (m.wait > .9) { m.wait = 0; m.rock = 1; } return; } m.act = 'carry'; if (m.wait > .7) { hurl(t, m); m.rock = 0; m.wait = -.9; G.crewDid.sap = (G.crewDid.sap || 0) + 1; } }
