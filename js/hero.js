// 英雄的身手：走路、揮砍、射箭、推梯、修門、操作器具，四位共用。照 h.order 行動；要去哪裡由 party.js 決定。不碰畫面，能在 Node 直接跑。
import { slash } from './gore.js';
import { rest, maxKeep } from './keep.js';
import { woodMax } from './estate.js';
import { CITY, SIDE, spurY, BARB, LAY, MACH, floors, wallTop } from './layout.js';
import { clamp, turn } from './util.js';
import { HIT, pose } from './pose.js';
import * as AR from './arms.js';
import { has } from './loot.js';
import * as RG from './range.js';
import * as X from './game.js';
import { loopBy, liftBy, board, ride } from './inside.js';
import { USES, useBy, useLeft, use } from './keep.js';
import { maxBarb } from './outer.js';
import { maxCity } from './city.js';
import { trebZ } from './camp.js';
import { bayFor, ready, toss } from './wall.js';
import { splitShield, shove, gash } from './react.js';
import { lv } from './boon.js';
import { above, key, digging, hurl } from './brutes.js';
import { isSide, inTown } from './flank.js';
import { heave, stuck, topMan, riders, beat, lid } from './ladder.js';
import { HEROES } from './roster.js';
import * as GW from './growth.js';
import { armOf } from './growth.js';
import { think, homeOf } from './party.js';
import { rungTop, operate, crewStart, helper, travel, nearNode, route, regOf, N } from './crew.js';
const { G, S, hooks } = X, { min, max, abs, hypot, atan2, PI, sin, cos } = Math;

let team = true;
/** 四位英雄。只有一位的時候給 tools/check.js 檢查身手用，不會自己判斷。 */
export function assemble() { G.heroes = Object.keys(HEROES).slice(0, team ? 4 : 1).map((k, i) => ({ ...homeOf({ hero: k }), hero: k, name: HEROES[k].n, auto: team, mine: 1, act: 'bow', yaw: .25, pitch: 0, draw: 0, raise: 0, reach: 0, hp: 100, seed: [.3, .62, .11, .84][i], t: i, cool: 0, down: 0, skillAt: 0, gear: S.heroes[k].gear, kills: 0 })); G.hero = G.heroes[0]; G.sel = null; for (const h of G.heroes) pose(h); }
G.assemble = assemble;
export const start = (crew = true, party = true) => { G.fight = fight; team = party; if (G.heroes) assemble(); crewStart(crew); };
function fight(dt) { if (team) think(dt); for (const h of G.heroes) { const o = h.order; step(h, dt); if (o && o.sent && !h.order) h.post = o.k === 'go' && hypot(h.x - o.p.x, h.z - o.p.z) < 1 ? o.p : { x: h.x, y: h.gy ?? h.y, z: h.z }; } spread(dt); GW.tend(dt); } // 玩家叫他去的地方，到了就守著
/** 兩位英雄不要疊在同一個位置。 */
function spread(dt) { const L = G.heroes; for (let i = 0; i < L.length; i++) for (let k = i + 1; k < L.length; k++) { const a = L[i], b = L[k], d = hypot(a.x - b.x, a.z - b.z); if (d > .7 || abs(a.y - b.y) > .8 || a.lift || b.lift || a.zone === 'in' || b.zone === 'in' || a.down > 0 || b.down > 0) continue; const ux = d > .01 ? (b.x - a.x) / d : 1, uz = d > .01 ? (b.z - a.z) / d : 0, v = min(.7 - d, dt * 1.5) / 2; for (const [o, s] of [[a, -1], [b, 1]]) { const f = floorAt(o.x + ux * v * s, o.z + uz * v * s, o.gy ?? o.y); if (f && abs(f[0] - (o.gy ?? o.y)) < .05) { o.x += ux * v * s; o.z += uz * v * s; } } } }

function floorAt(x, z, y) { let b = null; for (const f of floors(x, z)) if (abs(f[0] - y) < .62 && (!b || f[0] > b[0])) b = f; return b; }

/** 直接操控第一位英雄。遊戲裡沒有人按，給 tools/check.js 檢查每塊地走不走得到、每個動作做不做得到。hit：這次按下還沒被用掉。 */
export const inp = { x: 0, z: 0, act: false, hit: false }; const pad = inp;
const alive = f => !f.dead, dist = (h, f) => hypot(f.x - h.x, (f.y - h.y) * .8, f.z - h.z);
export const near = (h, r) => { let b = null, d = r; for (const f of G.foes) if (alive(f) && !f.team && h.zone !== 'in' && (abs(f.y - h.y) < 1.7)) { const q = dist(h, f); if (q < d) { d = q; b = f; } } return b; };
const at = (h, m) => m && abs(h.y - m.y) < 1 && hypot(h.x - m.x, h.z - m.z) < m.r;
const inGate = f => alive(f) && f.zone === 'field' && abs(f.x) < 2.2 && f.z < .4;

export { armOf };
/** 推梯的力氣，守軍一個人是 1。 */
const off = (a, b) => abs(atan2(sin(a - b), cos(a - b)));
export const might = h => 1.3 * GW.arm(h) * (GW.has(h, 'lever') ? 1.5 : 1) * (1 + .35 * lv('strong')) * (has('boots') ? 1.4 : 1);
/** 在房間裡：離哪樣東西最近，就用哪樣。 */
function within(h) {
  const L = [], add = (m, r, o) => { const d = abs(h.y - m.y) < 1 ? hypot(h.x - m.x, h.z - m.z) : 9; if (d < r) L.push([d / r, o]); }, l = loopBy(h); if (l) add(l, .75, l.idle && !G.foes.some(f => alive(f) && X.through(h, l, f, 50)) ? { k: 'none', t: '外面沒有敵人' } : { k: 'shoot', t: l.face === PI ? '從後窗射箭' : '從箭孔射箭', loop: l });
  const v = liftBy(h); if (v) { const p = v[1] ? v[0].a : v[0].b; add({ x: p[0], y: p[1], z: p[2] }, .5, { k: 'lift', t: v[1] ? v[0].up : v[0].down, l: v }); }
  if (G.portHp > 0) add(MACH.winch, MACH.winch.r, { k: 'winch', t: G.portWant ? '升起閘門' : '放下閘門' }); if (S.up.inner && G.innerHp > 0) add(MACH.inner, MACH.inner.r, { k: 'inner', t: G.innerWant ? '升起內閘' : '放下內閘' });
  if (S.up.murder) add(MACH.stone, MACH.stone.r, G.murderCd > 0 ? { k: 'none', t: `石頭搬運中・${Math.ceil(G.murderCd)} 秒` } : { k: 'stone', t: '丟石頭' });
  const u = useBy(h); if (u) { const s = useLeft(u); add({ x: 1, y: h.y, z: -23.5 }, .85, s > 0 ? { k: 'none', t: `${USES[u].t}・${Math.ceil(s)} 秒` } : USES[u].need(h) ? { k: 'use', t: USES[u].t, u } : { k: 'none', t: '現在用不上' }); }
  return L.length ? L.sort((a, b) => a[0] - b[0])[0][1] : { k: 'none', t: h.hp < 99 ? '休息中' : '室內' };
}
/** 站在這裡現在能做什麼。 */
export function can(h = G.hero) {
  if (h.down > 0) return { k: 'none', t: '倒地' };
  if (h.lift) return { k: 'none', t: '爬梯中' };
  if (h.zone === 'in') return within(h); { const l = liftBy(h, .45); if (l && !near(h, 2.5)) return { k: 'lift', t: l[1] ? l[0].up : l[0].down, l }; }
  const onWall = G.foes.some(f => alive(f) && f.zone === h.zone && dist(h, f) < 2.3), l = G.ladders.find(l => !l.gone && !l.rubble && l.up >= 1 && l.side === h.zone && abs(l.fs ? l.z - h.z : l.x - h.x) < 1.5);
  if (l && !onWall) { if (!stuck(l, h, might(h))) return { k: 'push', t: '推倒雲梯', l }; const f = topMan(l); return f ? { k: 'sword', t: '砍梯上的人', f } : { k: 'push', t: '太重，推不動', l }; } if (near(h, 2.5)) return { k: 'sword', t: AR.ARMS[armOf(h)].verb };
  if (AR.atRack(h) && GW.nextOf(h)) return { k: 'rack', t: '換成' + AR.ARMS[GW.nextOf(h)].n };
  { const t = !onWall && G.teams.find(t => digging(t) && at(h, { ...above(t), r: 1.5 })); if (t) return h.rock > G.t ? { k: 'none', t: '搬石頭中', sap: t } : { k: 'sap', t: '砸木棚', sap: t }; }
  const b = bayFor(h); if (b !== null && ready(b)) return { k: 'drop', t: '砸牆腳', b };
  for (const e of G.eng) if (at(h, MACH[e.id])) { const n = X.ENG[e.kind].n; return { k: 'eng', t: e.load < 1 ? n + '・上弦中' : '發射' + n, e }; }
  if (at(h, MACH.door) && G.doorHp > 0 && G.doorHp < X.maxDoor() && G.wood > 0) return { k: 'door', t: `修城門・木料 ${Math.ceil(G.wood / woodMax() * 100)}%` };
  if (at(h, MACH.keep) && G.keepHp < maxKeep() && G.wood > 0) return { k: 'keep', t: `修塔門・木料 ${Math.ceil(G.wood / woodMax() * 100)}%` };
  return h.zone === 'yard' || h.zone === 'stairs' ? { k: 'sword', t: AR.ARMS[armOf(h)].verb } : { k: 'shoot', t: !G.day && G.foes.some(alive) && !G.foes.some(f => alive(f) && RG.can(h, f)) ? '敵人還太遠' : AR.nextHeavy(h) ? '射重箭' : '射箭' };
}

/** 哪裡需要你。畫面上的警示標記讀這裡。lv 2 是危急。 */
export function alarms() {
  const o = [], W = wallTop(); if (G.day) return o;
  for (const z of ['L', 'R', 'sL', 'sR']) { const f = G.foes.filter(f => alive(f) && f.zone === z); if (f.length) o.push({ id: 'w' + z, x: f[0].x, y: isSide(z) ? SIDE.h : W, z: isSide(z) ? f[0].z : -4.5, t: `敵人上牆 ${f.length}`, lv: 2 }); }
  for (const s of [-1, 1]) if (LAY.city && G.arch[s < 0 ? 0 : 1] < 1) { const n = G.foes.filter(f => alive(f) && f.fs === s && inTown(f)).length; if (n) o.push({ id: 'a' + s, x: s * CITY.spur, y: 6.5, z: 8.2, t: `敵人搶拱門 ${n}`, lv: 2 }); }
  if (LAY.city) { const f = G.foes.filter(f => alive(f) && f.zone === 'C'), p = G.cityHp / maxCity(); if (f.length) o.push({ id: 'wC', x: f[0].x, y: f[0].y, z: f[0].z, t: `敵人上外城 ${f.length}`, lv: 2 }); if (p > 0 && p < .6) o.push({ id: 'c', x: 0, y: CITY.h, z: CITY.z, t: `外城門 ${Math.round(p * 100)}%`, lv: 1 }); }
  if (LAY.barb) { const f = G.foes.filter(f => alive(f) && f.zone === 'B'), p = G.barbHp / maxBarb(); if (f.length) o.push({ id: 'wB', x: f[0].x, y: f[0].y, z: f[0].z, t: `敵人上外堡 ${f.length}`, lv: 2 }); else if (p > 0 && p < .6) o.push({ id: 'b', x: 0, y: BARB.h, z: 9.3, t: `外門 ${Math.round(p * 100)}%`, lv: 1 }); }
  G.ladders.forEach(l => { if (!l.gone) o.push({ id: 'l' + lid(l), ...rungTop(l), t: l.rubble ? riders(l).length ? `缺口衝上 ${riders(l).length} 人` : '牆塌了一個缺口' : l.up >= 1 ? riders(l).length ? `雲梯上有 ${riders(l).length} 人` : '推倒雲梯' : '雲梯架起中', lv: l.up >= 1 ? 2 : 1 }); });
  for (const t of G.teams) if (digging(t)) o.push({ id: 'p' + key(t), ...above(t), t: `工兵挖牆 ${Math.round(t.dig * 100)}%`, lv: t.dig > .4 ? 2 : 1 });
  for (const t of G.teams) if (t.kind === 'sap') continue; else if (t.fs) { if (t.st === 'march' && t.crew.length && t.z < SIDE.seen) o.push({ id: 'l' + lid({ fs: t.fs, z: t.wz }), ...rungTop(t), t: '雲梯繞到側面', lv: 1 }); } else if (t.kind === 'ladder' && t.st === 'march' && LAY.city && t.z > CITY.z) { if (t.cx && t.crew.length && t.z < 40) o.push({ id: 'l' + t.cx, ...rungTop({ x: t.cx, city: 1 }), t: '雲梯逼近', lv: 1 }); } else if (t.kind === 'ladder' && t.crew.length && t.z < 16) o.push({ id: 'l' + t.wx, x: t.wx, y: W, z: -4.5, t: '雲梯逼近', lv: 1 });
  for (const t of G.teams) if (t.kind === 'treb' && t.st === 'fire' && t.crew.length) o.push({ id: 't' + t.wx, x: t.x, y: 0, z: t.z, t: `敵方投石車 ${t.crew.length} 人`, lv: 1 });
  const y = G.foes.filter(f => alive(f) && f.zone === 'yard'); if (y.length) o.push({ id: 'y', x: y[0].x, y: 0, z: y[0].z, t: `敵人進城 ${y.length}`, lv: 2 });
  const hall = G.foes.filter(inGate), ram = G.teams.some(t => t.kind === 'ram' && t.z < 1), p = G.doorHp / X.maxDoor();
  if (S.up.murder && MACH.stone && (hall.length > 1 || ram) && !(G.murderCd > 0)) o.push({ id: 's', ...MACH.stone, t: ram ? '砸攻城槌' : `門洞裡有 ${hall.length} 人`, lv: ram || hall.length > 3 ? 2 : 1 });
  if (G.doorHp > 0 && p < .7 && G.wood > 0) o.push({ id: 'd', ...MACH.door, t: `修門 ${Math.round(p * 100)}%`, lv: p < .4 ? 2 : 1 });
  const kp = G.keepHp / maxKeep(), hit = G.foes.some(f => alive(f) && f.siege); if (hit || kp < .7 && G.wood > 0 && !y.length) o.push({ id: 'k', ...MACH.keep, t: `${hit ? '主塔被圍攻' : '修塔門'} ${Math.round(kp * 100)}%`, lv: hit ? 2 : 1 });
  for (const a of o) { const w = helper({ l: 'push' + a.id.slice(1), s: 'stone', d: 'door', k: 'keep', p: 'sap' + a.id.slice(1), y: 'fightyard', w: 'fight' + a.id.slice(1) }[a.id[0]]); if (w) { a.lv = 1; a.who = w; } } // 有守軍去處理了
  return o;
}

const nextCut = h => G.t - (h.lastHit ?? -9) < 1.2 ? (h.combo || 0) % AR.chain(armOf(h)).length + 1 : 1;
function strikeFoes(h) { // 一劍掃過面前的人，一劍比一劍重；連續第三劍會把人打飛。每種武器的差別都寫在 arms.js
  const K = armOf(h), W = AR.stat(K), rk = AR.rank(K), fury = h.fury > 0 ? 1.5 : 1; h.via = K; h.fury = max(0, (h.fury || 0) - 1);
  h.combo = h.cut || nextCut(h); h.lastHit = G.t; const big = h.combo > 2, w = min(2, h.combo - 1), i = h.combo - 1, stab = h.combo > 3; const spin = K === 'great' && big && rk > 1 ? rk - 1 : 0, wh = big && !stab ? lv('whirl') + spin : 0, R = stab ? 3.4 + (rk > 2 ? .8 : 0) : W.reach + wh * .5, many = (stab ? 6 : W.many) + wh * 2; let n = 0, dead = 0, off = null, offs = 0, hard = 0, wood = 0, cut = 0;
  for (const f of G.foes) {
    if (!alive(f) || f.team || dist(h, f) > R || abs(f.y - h.y) > 1.8 || n >= many) continue; const dx = f.x - h.x, dz = f.z - h.z, d = hypot(dx, dz) || 1; if (!wh && d > .7 && (dx * sin(h.yaw) + dz * cos(h.yaw)) / d < .1) continue; if (stab && abs(dx * cos(h.yaw) - dz * sin(h.yaw)) > 1.1) continue; n++;
    const split = big || K === 'axe', block = f.shield && !split; gash(f, f.x - (block ? dx / d * .4 : 0), f.y + 1.6, f.z - (block ? dz / d * .4 : 0), dx / d * (1 + w * .6), dz / d * (1 + w * .6), block, { by: h, arm: K, big }); if (big && f.armor) hooks.fx('blood', f.x, f.y + 1.6, f.z, dx / d, dz / d); if (f.armor) hard = 1; else if (f.shield) wood = 1; const wall = f.zone === 'L' || f.zone === 'R' || isSide(f.zone) || f.zone === 'climb', out = isSide(f.zone) ? (f.zone === 'sL' ? -1 : 1) : f.zone === 'climb' && f.lad ? f.lad.fs || 0 : 0;
    // 只在第一個接觸點迸出碎片，橫掃不重複堆疊粒子。
    if (n === 1) {
      if (block || f.armor) hooks.fx(block ? 'chip' : 'spark', f.x-dx/d*.36, f.y+1.55, f.z-dz/d*.36, -dx/d, -dz/d);
      if (big && f.zone !== 'climb') hooks.fx('dust', f.x, f.y+.07, f.z, dx/d, dz/d);
    }
    X.hurtFoe(f, W.dmg[i] * GW.melee(h) * AR.power(K) * fury * (f.armor ? W.armor : f.shield && !split ? W.wood : 1), h); if (f.dead) { dead++; const c = slash(f, big ? 2 : 1, dx / d, dz / d, K); if (c === 'half' || c === 'head' || c === 'pop') { if (!cut++) hooks.say({ x: f.x, y: f.y + .5, z: f.z }, { half: '腰斬！', head: '斬首！', pop: '砸爆！' }[c], 'hot'); } } else beat(f, .2);
    if (wall && (f.dead || (big && !f.boss && (!f.armor || f.hp < 70)))) { if (!f.dead) X.killFoe(f, h); f.falling = 1; f.vy = 3.4; if (out) f.vx = out * 5.6; else f.vz = 5.6; f.fallDir = -1; f.y += .3; off ||= f; offs++; h.kicks = (h.kicks || 0) + 1; }
    else if (split && f.shield && !f.dead) { splitShield(f, dx / d * 3, dz / d * 3); f.stag = .7; hooks.say(f, '盾牌劈開！', 'hot'); }
    else if (f.dead) { if (f.zone !== 'climb') { const v = [2.4, 3.4, 6][w] * (K === 'hammer' ? 1.4 : 1); f.falling = 1; f.vx = dx / d * v; f.vz = dz / d * v; f.vy = [1, 1.6, 3.4][w]; } }
    if (!f.dead && f.zone !== 'climb') { f.stag = max(f.stag, [.35, .45, .7][w]); f.stagDir = dx * sin(f.yaw) + dz * cos(f.yaw) > 0 ? -1 : 1; shove(f, dx / d, dz / d, (f.armor ? .7 : 1) * W.push[i]); if (K === 'hammer' && big) floor(f); }
  }
  if (K === 'hammer' && big && rk > 1) { const r = rk > 2 ? 4.8 : 3.6; let k = 0; for (const f of G.foes) if (alive(f) && !f.team && abs(f.y - h.y) < 1.2 && f.zone !== 'climb' && hypot(f.x - h.x, f.z - h.z) < r) { if (rk > 2) X.hurtFoe(f, 25, h); if (alive(f)) { floor(f); k++; } } for (let q = 0; q < 8; q++) hooks.fx('dust', h.x + sin(q * .785) * r * .7, h.y + .1, h.z + cos(q * .785) * r * .7); hooks.sfx('impact', h); G.shakeHit = .3; if (k) hooks.say(h, `震倒 ${k} 人`, 'hot'); }
  if (K === 'axe' && dead && rk > 1) { h.fury = rk > 2 ? 2 : 1; hooks.say(h, '開山！', 'hot'); } h.via = null;
  if (off) hooks.say(off, offs > 1 ? `踢下城牆 ×${offs}` : '踢下城牆', 'hot');
  if (n) { hooks.sfx((hard ? 'heroMetal' : wood ? 'heroShield' : 'heroFlesh') + min(3, h.combo + (K === 'hammer' || K === 'great' ? 1 : 0)), h); if (dead) hooks.sfx('heroKill', h); if (h === G.sel || !h.auto) G.shakeHit = [.1, .14, .28][w] + (dead ? .06 : 0); } // 只有選取中的英雄會震動畫面
}
/** 震倒在地，過一會兒才爬起來。巨漢和敵將站得穩。 */
export const stun = f => floor(f), topple = (l, h) => { l.gone = 1; l.pusher = h; hooks.sfx('wood', h); hooks.say(h, '推倒雲梯！', 'hot'); G.shakeHit = max(G.shakeHit || 0, .2); h.ladders = (h.ladders || 0) + 1; GW.earn(h, 3); };
const floor = f => { if (f.huge || f.boss) return; f.kd = 1.8; f.stag = 0; f.fallDir = -1; };
function aimAt(h, want) { // 自動挑最近、而且城牆沒有擋住的敵人；want 是玩家點的那個，射得到就先射他
  if (h.nook) { const L = X.prey(h).filter(f => alive(f)).map(f => [f === want ? -99 : hypot(f.x - h.x, f.z - h.z) - (f.zone === 'climb' ? 8 : 0), f]).sort((a, b) => a[0] - b[0]).slice(0, 16); for (const [, f] of L) if (X.through(h, h.nook, f, 50)) for (const part of f.armor || f.shield ? ['head', 'leg'] : ['torso', 'head']) { const hit = X.foresee(X.heroAim({ f, part }, h), h); if (hit && hit !== 'shield') return { f, part }; } return null; }
  if (want && alive(want) && !RG.can(h, want) && G.t - (h.tooFar ?? -9) > 4) { h.tooFar = G.t; hooks.say(h, '太遠了，射不到', 'dim'); } const L = [...(want && alive(want) && RG.can(h, want) && want.z < trebZ() + 5 ? [[-99, want]] : []), ...X.prey(h).filter(f => alive(f) && RG.can(h, f) && (f.z > .6 || f.fs) && f.z < (LAY.city ? 60 : 48)).map(f => [hypot(f.x - h.x, f.z - h.z) - (f.team ? 5 : 0) - (f.kind === 'bow' ? 4 : 0), f])].sort((a, b) => a[0] - b[0]).slice(0, 7);
  for (const [, f] of L) for (const part of f.armor || f.shield ? ['head', 'leg'] : ['torso', 'head']) { const hit = X.foresee(X.heroAim({ f, part }, h), h); if (hit && hit !== 'shield') return { f, part }; } return null;
}

// ---- 點擊命令：走過去，到了自己動手 ----
/** o.k：go 走到 p；foe 對付 f；ladder 推倒 l；mach 操作機械 id。 */
export function order(o, h = G.hero) { h.order = G.day || G.over ? null : o; h.way = h.goal = null; }
/** 點危急標記：直接去處理那件事。 */
export function answer(id, h = G.hero) {
  const k = id[0], order = o => { h.order = G.day || G.over ? null : o; h.way = h.goal = null; }; if (k === 'p') { const t = G.teams.find(t => digging(t) && 'p' + key(t) === id); return order(t ? { k: 'sap', t } : null); } if (k === 't') { const t = G.teams.find(t => t.kind === 'treb' && 't' + t.wx === id), f = t && t.crew.find(alive); return order(f ? { k: 'foe', f, t } : null); } if (k === 'c') return order({ k: 'go', p: { x: 0, y: CITY.h, z: CITY.z } }); if (k === 'a') return order({ k: 'go', p: { x: +id.slice(1) * CITY.spur, y: spurY(7), z: 7 } }); if (k === 'b') return order({ k: 'go', p: { x: 0, y: BARB.h, z: 9.3 } }); if (k === 's') return order({ k: 'mach', id: 'stone' }); if (k === 'd') return order({ k: 'mach', id: 'door' }); if (k === 'k') { const f = G.foes.find(f => alive(f) && f.siege); return order(f ? { k: 'foe', f } : { k: 'mach', id: 'keep' }); }
  if (k === 'l' && 'LR'.includes(id[1])) { const l = G.ladders.find(l => !l.gone && 'l' + lid(l) === id); return order(l ? { k: 'ladder', l } : { k: 'go', p: rungTop({ fs: id[1] === 'L' ? -1 : 1, z: +id.slice(2) }) }); }
  if (k === 'l') { const x = +id.slice(1), l = G.ladders.find(l => !l.gone && l.x === x); return order(l ? { k: 'ladder', l } : { k: 'go', p: rungTop({ x, city: LAY.city && !!CITY.lad.includes(abs(x)) }) }); }
  const z = k === 'y' ? 'yard' : id.slice(1), f = G.foes.filter(f => alive(f) && f.zone === z).sort((a, b) => dist(h, a) - dist(h, b))[0]; if (f) order({ k: 'foe', f });
}
export const shooting = h => canShoot(h);
const canShoot = h => h.zone === 'in' ? !!loopBy(h) : h.zone !== 'yard' && h.zone !== 'stairs';
function perchFor(h) { let b = null, d = 1e9; const at = nearNode(h.x, h.gy ?? h.y, h.z, regOf({ x: h.x, y: h.gy ?? h.y, z: h.z }).split('>')[0]); for (const k of ['roof', 'gL', 'gR', ...LAY.city && h.zone === 'C' ? ['cc', 'ssL', 'ssR'] : []]) { const q = route(at, k).d; if (q < d) { d = q; b = N[k]; } } return { x: b[0], y: b[1], z: b[2] }; }
/** 把命令變成這一格的動作：to 要走去哪，press 要不要出手，hit 是單次按下。 */
function follow(h, o) {
  if (o.k === 'foe' && o.f.team && digging(o.f.team)) { o.k = 'sap'; o.t = o.f.team; } // 躲在木棚下的人射不到，改成去砸木棚
  if (o.k === 'go' && !o.soft) return { to: o.p, r: .15, end: 1 };
  const block = near(h, 2.3); if (block && block.zone !== 'field' && block.zone !== 'climb') return { press: 1 }; // 路上有人擋著先打
  if (o.k === 'go') return o.near && hypot(h.x - o.p.x, h.z - o.p.z) < o.near && abs(h.y - o.p.y) < 1 ? { done: 1 } : { to: o.p, r: .15, end: 1 };
  if (o.k === 'ladder') { if (o.l.gone) return { done: 1 }; const p = rungTop(o.l); return at(h, { ...p, r: .9 }) ? { press: o.l.up >= 1 } : { to: p, r: .3 }; }
  if (o.k === 'sap') { if (!digging(o.t)) return { done: 1 }; const p = above(o.t); return at(h, { ...p, r: .9 }) ? { press: 1 } : { to: p, r: .3 }; }
  if (o.k === 'mach') { const m = MACH[o.id]; if (!m) return { done: 1 }; if (!at(h, { ...m, r: m.r * .6 })) return { to: m, r: .4 }; const k = can(h).k, own = { stone: 'stone', winch: 'winch', inner: 'inner', door: 'door', keep: 'keep', rack: 'rack' }[o.id] || 'eng'; if (k !== own) return o.id === 'stone' && G.murderCd > 0 ? {} : k === 'sword' && block ? { press: 1 } : { done: 1 }; return own === 'winch' || own === 'rack' || own === 'inner' ? { hit: 1, press: 1, done: 1 } : { hit: 1, press: 1 }; }
  let f = o.f; if (h.auto && !alive(f) && !(o.t && o.t.crew.some(alive))) return { done: 1 }; if (!alive(f) && o.t) f = o.f = o.t.crew.find(alive) || f; if (!alive(f) && !canShoot(h)) f = o.f = G.foes.filter(q => alive(q) && (q.zone === 'yard' || q.zone === 'stairs')).sort((a, b) => dist(h, a) - dist(h, b))[0] || f;
  if (alive(f)) { if (f.zone === 'climb') { const l = f.lad && !f.lad.gone ? f.lad : null; if (l) { o.k = 'ladder'; o.l = l; return {}; } }
    else if (f.zone !== 'field') return dist(h, f) < 2.2 ? { press: 1 } : { to: { x: f.x, y: f.zone === 'yard' || f.zone === 'stairs' ? 0 : f.y, z: f.zone === 'stairs' ? min(f.z, -5.8 - LAY.run) : min(f.z, f.zone === 'yard' || f.zone === 'B' || f.zone === 'C' || isSide(f.zone) ? f.z : -4.4) }, r: .6 }; }
  if (alive(f) && f.zone === 'field' && !f.fs && f.z < 3 && canShoot(h) && !h.shoot && !aimAt(h, f)) { hooks.say(h, '他躲在牆腳下，射不到', 'dim'); return { done: 1 }; } // 不要站著乾等
  if (canShoot(h) && !h.shoot && alive(f) && f.zone === 'field' && !f.fs && h.zone !== 'in' && G.t - (h.wall ?? -99) < 6) { const p = perchFor(h); if (!at(h, { ...p, r: .8 })) return { to: p, r: .5 }; } // 被自己的塔擋住，換到城門頂
  return canShoot(h) && can(h).k !== 'lift' ? { press: 1 } : { to: alive(f) && f.fs ? rungTop({ fs: f.fs, z: max(LAY.city ? -18 : -26, min(LAY.city ? 15 : -9, f.z)) }) : perchFor(h), r: .5 }; // 目標倒下後，繼續射附近的人
}

/** 沒有命令時站在原地能做的事：眼前的敵人、雲梯、破門、器具、箭。絞盤和換武器這種開關不亂按。 */
const HANDY = new Set(['push', 'sap', 'drop', 'shoot', 'door', 'keep', 'eng']);
function idle(h) { const c = can(h); return HANDY.has(c.k) || c.k === 'sword' && (c.f || near(h, 2.6)) ? { press: 1 } : c.k === 'use' || c.k === 'stone' && G.foes.filter(inGate).length > 1 ? { press: 1, hit: 1 } : {}; }
export function step(h, dt) {
  const inp = h === G.hero && !h.auto ? pad : { x: 0, z: 0, act: false, hit: false };
  if (!h.lord) { G.wood = woodMax(); Object.assign(h, { lord: 1, mv: 0, phase: 0, swing: 0, zone: 'top', yaw: 0 }); }
  h.t += dt; h.stag = max(0, (h.stag || 0) - dt); h.cool = max(0, h.cool - dt); h.reach = h.cool > 0 ? clamp(sin(h.cool / .42 * PI) * 1.2, 0, 1) : 0;
  if (h.down > 0) { h.down -= dt; h.fall = min(1, (h.fall || 0) + dt * 3); h.mv = 0; h.draw = 0; h.shoot = null; if (h.down <= 0) { h.fall = 0; h.hp = rest().hp; } inp.hit = false; return void pose(h); }
  if (h.lift) { inp.hit = false; h.shoot = h.nook = null; h.draw = h.raise = h.swing = 0; if (ride(h, dt)) { h.gy = h.y; const f = floorAt(h.x, h.z, h.y); if (f) h.zone = f[1]; } h.vx = h.vz = 0; h.gy = h.y; return void pose(h); }
  h.nook = h.zone === 'in' ? loopBy(h) || null : null; h.hp = min(100, h.hp + dt * (h.zone === 'in' ? 9 : 3) * GW.regen(h)); /* 屋裡安全，恢復得快 */ if (hypot(inp.x, inp.z) > .1 || inp.act || inp.hit) h.order = null; const od = h.order, au = od ? follow(h, od) : h.auto ? idle(h) : {}; if (au.done) h.order = null;
  const c = can(h), press = inp.act || inp.hit || au.press, hit = inp.hit || au.hit, inl = min(1, hypot(inp.x, inp.z)); let busy = null, sp = 5.6 * GW.speed(h) * (1 + .12 * lv('swift')) * (has('mantle') ? 1.12 : 1); const arm = GW.arm(h) * (1 + .35 * lv('strong')) * (has('boots') ? 1.4 : 1);

  // 動作
  if (h.swing) { const w = h.swing; h.swing += dt * AR.ARMS[armOf(h)].sp[(h.cut || 1) - 1] * (h.fury > 0 ? 1.4 : 1); if (h.cut === 4 && w > .16 && w < HIT + .06) { const v = dt * (AR.rank('sword') > 2 ? 15 : 11), f = floorAt(h.x + sin(h.yaw) * v, h.z + cos(h.yaw) * v, h.gy ?? h.y); if (f && abs(f[0] - (h.gy ?? h.y)) < .3) { h.x += sin(h.yaw) * v; h.z += cos(h.yaw) * v; } } if (w < HIT && h.swing >= HIT) strikeFoes(h); if (h.swing > 1) h.swing = h.heavy = 0; sp *= .45; }
  else if (h.shoot && c.k !== 'shoot') { h.shoot = null; h.draw = 0; }
  if (press && !h.swing && !h.shoot) {
    if (c.k !== 'sword' && c.k !== 'shoot') h.via = null;
    if (c.k === 'sword') { let f = c.f || near(h, 3.2); h.swing = .01; h.cut = nextCut(h); { const L = AR.chain(armOf(h)); h.heavy = h.cut > 2; h.move = L[h.cut - 1] || L[0]; h.two = armOf(h) !== 'sword'; } h.poise = 1.6; hooks.sfx('heroSwing' + min(3, h.cut + (h.two ? 1 : 0)), h); if (f) h.yaw = atan2(f.x - h.x, f.z - h.z); inp.hit = false; }
    else if (c.k === 'push') { busy = 'push'; h.yaw = turn(h.yaw, (c.l.fs || 0) * PI / 2, dt * 14); if (!inl) { if (c.l.fs) h.z += (c.l.z - h.z) * min(1, dt * 6); else h.x += (c.l.x - h.x) * min(1, dt * 6); } c.l.push += dt * .28 * arm * heave(c.l, h, might(h)); if (c.l.push >= 1) { topple(c.l, h); inp.hit = false; } }
    else if (c.k === 'keep') { busy = 'door'; const q = min(dt * 20 * arm, G.wood, maxKeep() - G.keepHp); G.keepHp += q; G.wood -= q; GW.mended(h, q); h.yaw = turn(h.yaw, PI, dt * 14); h.knock = (h.knock || 0) - dt; if (h.knock < 0) { h.knock = .42; hooks.sfx('build'); } }
    else if (c.k === 'door') { busy = 'door'; const q = min(dt * 20 * arm, G.wood, X.maxDoor() - G.doorHp); G.doorHp += q; G.wood -= q; GW.mended(h, q); h.yaw = turn(h.yaw, 0, dt * 14); h.knock = (h.knock || 0) - dt; if (h.knock < 0) { h.knock = .42; hooks.sfx('build'); } }
    else if (c.k === 'eng') { busy = 'eng'; h.yaw = turn(h.yaw, c.e.yaw, dt * 14); operate(c.e, h, dt, .5); }
    else if (c.k === 'stone' && hit) { X.dropStones(); h.yaw = 0; h.push = .5; inp.hit = false; G.murderCd = 9; }
    else if (c.k === 'inner' && hit) { G.innerWant = G.innerWant ? 0 : 1; G.manualT = G.t; hooks.sfx('chain'); h.yaw = PI; h.push = .5; inp.hit = false; }
    else if (c.k === 'lift' && hit) { board(h, c.l); inp.hit = false; }
    else if (c.k === 'rack' && hit) { GW.wield(h, GW.nextOf(h)); h.push = .35; h.poise = 1.2; hooks.sfx('heroPing', h); hooks.say(h, AR.ARMS[armOf(h)].n, 'hot'); inp.hit = false; }
    else if (c.k === 'use' && hit) { use(c.u, h); h.push = .4; inp.hit = false; }
    else if (c.k === 'sap') { hurl(c.sap, h); h.rock = G.t + 1.3; h.yaw = (c.sap.fs || 0) * PI / 2; h.push = .4; inp.hit = false; }
    else if (c.k === 'drop') { toss(c.b, h); h.yaw = 0; h.push = .4; inp.hit = false; }
    else if (c.k === 'winch' && hit) { X.togglePort(); G.manualT = G.t; G.keeperPort = 0; h.yaw = 0; h.push = .5; inp.hit = false; }
    else if (c.k === 'shoot' && h.cool <= 0 && !(h.auto && G.t < h.seekAt)) { const t = aimAt(h, od && od.k === 'foe' ? od.f : null); if (t && h.nook) { h.x = h.nook.x; h.z = h.nook.z; } if (!t) h.seekAt = G.t + .3; if (t) h.shoot = { ...t, t: 0 }; else if (od && od.k === 'foe' && alive(od.f) && RG.can(h, od.f)) h.wall = G.t; inp.hit = false; }
  }
  if (c.k !== 'push' && c.k !== 'door' && c.k !== 'keep' && c.k !== 'eng' || !inp.act) inp.hit = inp.hit && (h.swing > 0 || !!h.shoot) && c.k !== 'shoot';
  if (h.shoot) {
    const s = h.shoot; s.t += dt; sp *= .5; if (s.f.dead || !h.nook && s.f.z < .5 && !s.f.fs || s.t > 2.5) { h.shoot = null; h.draw = 0; }
    else { const a = X.heroAim(s, h); h.yaw = turn(h.yaw, a.yaw, dt * 14); h.pitch += (a.pitch - h.pitch) * min(1, dt * 14); h.draw = min(1, h.draw + dt * GW.drawing(h) * AR.drawn()); if (h.draw >= 1 && off(h.yaw, a.yaw) < .12 && !X.foresee(a, h)) { if (s.t > 1.2) { h.shoot = null; h.draw = 0; h.wall = G.t; } } /* 敵人走到自己的塔後面，不白射 */ else if (h.draw >= 1 && off(h.yaw, a.yaw) < .12) { X.heroRelease(a, h); h.shoot = null; } }
  }
  h.raise = clamp((h.raise || 0) + (h.shoot || h.cool > 0 ? dt * 8 : -dt * 4), 0, 1); h.push = max(0, (h.push || 0) - dt);
  h.act = h.swing || busy === 'door' || (c.k === 'sword' && near(h, 6)) ? 'melee' : busy === 'push' || busy === 'eng' || h.push ? 'push' : 'bow'; if (busy === 'door') h.work = ((h.work || 0) + dt * 2.4) % 1;
  // 移動
  if (busy) sp = 0; if (h.stag > .2) sp *= .5; if (h.steep) sp /= h.steep; const v = sp * inl; h.vx = h.vz = 0;
  if (v > .1) {
    const ux = inp.x / inl, uz = inp.z / inl, go = (dx, dz) => { const f = floorAt(h.x + dx, h.z + dz, h.gy ?? h.y); if (!f) return false; const g0 = h.gy ?? h.y; h.steep = 1 + abs(f[0] - g0) / (hypot(dx, dz) || 1) * .55; h.x += dx; h.z += dz; h.gy = f[0]; h.zone = f[1]; return true; }, dx = ux * v * dt, dz = uz * v * dt; const ok = go(dx, dz) || (abs(ux) > .2 && go(dx, 0)) || (abs(uz) > .2 && go(0, dz));
    if (!h.shoot && !h.swing) h.yaw = turn(h.yaw, atan2(ux, uz), dt * 13); h.mv = min(1, h.mv + dt * 8); if (ok) { h.phase += dt * v * 2.1; h.vx = ux * v; h.vz = uz * v; }
  } else if (au.to && sp > 0) { const x = h.x, z = h.z; h.y = h.gy ?? h.y; const end = travel(h, au.to, dt, au.r, sp); h.gy = h.y; h.vx = (h.x - x) / dt; h.vz = (h.z - z) / dt; if (end && au.end) h.order = null; h.lost = hypot(h.vx, h.vz) < .3 ? (h.lost || 0) + dt : 0; if (h.lost > 2) { h.order = null; h.lost = 0; } }
  else { h.mv = max(0, h.mv - dt * 8); }
  const g = floorAt(h.x, h.z, h.gy ?? h.y); if (g) { h.gy = g[0]; h.zone = g[1]; } h.y += ((h.gy ?? h.y) - h.y) * min(1, dt * 18);
  if (!busy && c.k === 'sword' && near(h, 6)) h.poise = max(h.poise || 0, .6); // 敵人近了就擺出架勢
  const sw = h.swing; if (busy === 'door') { h.swing = h.work; h.move = 'chop'; } pose(h); h.swing = sw; h.drawSwing = busy === 'door' ? h.work : sw;
}
