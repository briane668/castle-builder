// 四位英雄：名單、自己判斷該去哪裡、自己放招。玩家只能點選他們、叫他們移動。純規則，身手（走、打、射、推、修）在 hero.js。
import * as X from './game.js';
import * as RG from './range.js';
import * as D from './keep.js';
import { LAY, MACH, HERO } from './layout.js';
import { alarms, answer, near, shooting, stun } from './hero.js';
import { riders, shake } from './ladder.js';
import { woodMax } from './estate.js';
import { HEROES } from './roster.js';
import * as GW from './growth.js';
const { G, S, hooks } = X, { min, max, abs, hypot, random, ceil } = Math;
export { HEROES };

const alive = f => !f.dead, up = h => !(h.down > 0) && !h.lift, level = (a, b, r) => abs(a.y - b.y) < 1.8 && hypot(a.x - b.x, a.z - b.z) < r;

// ---- 招式：時機到了自己放 ----
const SKILL = {
  /** 重鎚砸地，周圍的敵人全部震倒。 */
  knight(h) {
    const L = G.foes.filter(f => alive(f) && !f.team && f.zone !== 'climb' && f.zone !== 'field' && level(f, h, GW.has(h, 'quake') ? 5.3 : 3.8)); if (L.length < 3) return false;
    for (const f of L) { X.hurtFoe(f, 60 * X.grown(h) * GW.force(h) * (GW.has(h, 'quake') ? 2 : 1), h); if (alive(f)) stun(f); } for (let i = 0; i < 8; i++) hooks.fx('dust', h.x + Math.sin(i * .785) * 2.6, h.y + .1, h.z + Math.cos(i * .785) * 2.6); hooks.sfx('impact', h); G.shakeHit = max(G.shakeHit || 0, .25); if (GW.has(h, 'rally')) { G.drumT = max(G.drumT || 0, G.t + 8); hooks.sfx('horn', h); } return true;
  },
  /** 一口氣射倒六個人，每支箭還能再穿一人。 */
  ranger(h) {
    if (!shooting(h) || h.shoot) return false; const L = X.prey(h).filter(f => alive(f) && RG.can(h, f) && f.z > .6).sort((a, b) => hypot(a.x - h.x, a.z - h.z) - hypot(b.x - h.x, b.z - h.z)); if (L.length < 5) return false;
    const yaw = h.yaw, shots = []; for (const f of L.slice(0, 20)) { if (shots.length >= (GW.has(h, 'hail') ? 10 : 6)) break; const a = X.heroAim({ f, part: f.shield || f.armor ? 'head' : 'torso' }, h), hit = X.foresee(a, h); if (hit && hit !== 'shield') shots.push(a); } if (shots.length < 4) return false;
    for (const a of shots) X.shoot(h, a, a.v, 50 * X.bowPower(h) * GW.force(h), { bow: 'hero', thru: 1 + (GW.has(h, 'thread') ? 1 : 0), gold: 1 }); h.yaw = shots[0].yaw ?? yaw; h.cool = .5; hooks.sfx('volley', h); return true;
  },
  /** 把面前梯子上的人全搖下去，或把破門當場補起來。 */
  smith(h) {
    const l = G.ladders.find(l => l.up >= 1 && !l.rubble && l.side === h.zone && abs(l.fs ? l.z - h.z : l.x - h.x) < 1.6 && riders(l).length > 1); if (l) { hooks.say(h, `搖下 ${shake(l, h)} 人！`, 'hot'); hooks.sfx('wood', h); G.shakeHit = .2; if (GW.has(h, 'stock')) G.wood = min(woodMax(), G.wood + woodMax() * .4); return true; }
    for (const [m, k, most] of [[MACH.door, 'doorHp', X.maxDoor()], [MACH.keep, 'keepHp', D.maxKeep()]]) if (level(h, m, m.r + .4) && G[k] > 0 && G[k] < most * .65) { G[k] = min(most, G[k] + most * (GW.has(h, 'patch') ? .4 : .25) * GW.force(h)); if (GW.has(h, 'stock')) G.wood = min(woodMax(), G.wood + woodMax() * .4); hooks.sfx('build', h); hooks.fx('chips', m.x, 1.4, m.z); return true; } return false;
  },
  /** 扶起倒下的英雄，幫附近的人包紮。 */
  healer(h) {
    const near = o => level(o, h, GW.has(h, 'wide') ? 10.5 : 7), part = min(1, (GW.has(h, 'salve') ? .7 : .45) * GW.force(h)), fallen = G.heroes.filter(o => o !== h && o.down > .5 && near(o)), hurt = [...G.heroes.filter(o => !(o.down > 0) && o.hp < 60 && near(o)), ...S.men.filter(m => m.hp < m.max * .6 && near(m))]; if (!fallen.length && hurt.length < 2 && h.hp > 40) return false;
    for (const o of fallen) o.down = .01; if (hurt.length + fallen.length) GW.earn(h, 2 * min(4, hurt.length + fallen.length)); for (const o of [...hurt, ...fallen, h]) { if (GW.has(h, 'ward')) o.ward = G.t + 8; const most = o.max || 100; if (!fallen.includes(o)) o.hp = min(most, o.hp + most * part); hooks.fx('spark', o.x, o.y + 1.8, o.z); } hooks.sfx('build', h); return true;
  },
};
function cast(h) { const K = HEROES[h.hero]; if (G.t < h.skillAt || !SKILL[h.hero](h)) return; h.skillAt = G.t + GW.cooldown(h); GW.earn(h, 3); h.casts = (h.casts || 0) + 1; hooks.say(h, K.skill + '！', 'combo'); }
/** 招式還要幾秒，0 是準備好了。 */
export const wait = h => max(0, ceil(h.skillAt - G.t));

// ---- 判斷：沒有命令時去最需要自己的地方 ----
/** 警示的種類（alarms 的代號第一個字）對誰比較對味。沒寫的是 0。 */
const TASTE = { knight: { w: 14, y: 14, a: 8, k: 6, d: -12, s: -12 }, ranger: { w: -24, y: -20, l: -24, a: -20, p: -16, d: -40, s: -30, k: -30 }, smith: { l: 10, d: 24, k: 18, p: 12, s: 14, w: -6 }, healer: { w: -20, y: -18, l: -20, d: -6, a: -20, p: -20, k: -20 } };
const LATER = ['雲梯靠在牆上', '雲梯架起中', '雲梯逼近', '雲梯繞到側面'];
function worth(h, a) {
  if (a.id[0] === 't' || a.id[0] === 'c' || a.id[0] === 'b' || LATER.includes(a.t) || a.who && a.lv < 2) return -1;
  const others = G.heroes.filter(o => o !== h && up(o) && o.task === a.id).length; if (others > ('wy'.includes(a.id[0]) ? 1 : 0)) return -1;
  return a.lv * 15 + (TASTE[h.hero][a.id[0]] || 0) + (h.task === a.id ? 8 : 0) - hypot(a.x - h.x, (a.y - h.y) * 2, a.z - h.z) * .55;
}
const order = (h, o) => { h.order = { ...o, soft: 1 }; h.way = h.goal = null; };
/** 玩家叫他守的地方：不離開，只對付身邊的敵人。 */
function hold(h) {
  const p = h.post, f = near(h, 5); if (f && f.zone !== 'climb' && f.zone !== 'field') { if (level(f, p, 7)) return order(h, { k: 'foe', f }); }
  if (hypot(h.x - p.x, h.z - p.z) > .7 || abs(h.y - p.y) > 1) order(h, { k: 'go', p });
}
function free(h, A) {
  let b = null, s = 0; for (const a of A) { const v = worth(h, a); if (v > s) { s = v; b = a; } }
  if (b) { if (h.task !== b.id || !h.order) { h.task = b.id; answer(b.id, h); if (h.order) h.order.soft = 1; } return; } if (h.task) { h.task = null; if (h.order && h.order.soft) h.order = null; } if (h.order) return;
  if (h.hero === 'healer' && G.t >= h.skillAt) { const o = [...G.heroes.filter(o => o !== h && (o.down > 2 || o.hp < 45)), ...S.men.filter(m => m.hp < m.max * .5)].filter(o => o.zone !== 'in' && !o.lift).sort((a, b) => hypot(a.x - h.x, a.z - h.z) - hypot(b.x - h.x, b.z - h.z))[0]; if (o && !level(o, h, 5)) return order(h, { k: 'go', p: { x: o.x, y: o.y, z: o.z }, near: 3 }); }
  const loot = G.loot.find(o => o.z < -5 && o.t > 1); if (loot && h.hero === 'knight') return order(h, { k: 'go', p: { x: loot.x, y: loot.y, z: loot.z } });
  const p = homeOf(h); if (hypot(h.x - p.x, h.z - p.z) > .8 || abs(h.y - p.y) > 1) order(h, { k: 'go', p });
}
/** 開戰時和沒事做的時候站的地方：城門頂上並排。 */
export const homeOf = h => ({ ...HERO, x: HERO.x + HEROES[h.hero].dx });

export function think(dt) {
  if ((G.thinkT = (G.thinkT || 0) - dt) > 0) return; G.thinkT = .3; const A = alarms();
  for (const h of G.heroes) { if (!h.auto || !up(h)) continue; cast(h); if (h.order && !h.order.soft) continue; if (h.post) hold(h); else free(h, A); }
}

// ---- 玩家的命令 ----
/** 叫英雄過去：先聽命令，到了就守在那裡。o 的格式和 hero.js 的 order 相同。 */
export function send(h, o) { if (G.day || G.over) return false; h.task = h.post = null; h.order = { ...o, sent: 1 }; h.way = h.goal = null; h.shoot = null; return true; }
/** 點警示標記：選取中的英雄過去，沒選就派最近又最拿手的。回傳派了誰。 */
export function dispatch(id) {
  const a = alarms().find(a => a.id === id), h = G.sel && up(G.sel) ? G.sel : a && G.heroes.filter(up).sort((p, q) => hypot(p.x - a.x, (p.y - a.y) * 2, p.z - a.z) - hypot(q.x - a.x, (q.y - a.y) * 2, q.z - a.z) - (TASTE[p.hero][id[0]] || 0) + (TASTE[q.hero][id[0]] || 0))[0]; if (!h) return null;
  h.post = null; answer(id, h); if (h.order) { h.order.sent = 1; h.task = id; } return h;
}
/** 讓他自由行動。 */
export function release(h) { h.post = h.task = h.order = null; h.way = h.goal = null; }
export const pick = h => { G.sel = h && G.sel !== h ? h : null; return G.sel; };
/** 他現在在做什麼，給介面用。 */
export function doing(h) {
  if (h.down > 0) return `倒下，${ceil(h.down)} 秒後起身`; const o = h.order; if (o && !o.soft) return '趕過去'; if (h.post) return '守在這裡'; if (!o) return '自由行動';
  return { ladder: '去守梯口', sap: '去砸木棚', mach: '去操作', foe: '去迎敵', go: '走動中' }[o.k] || '自由行動';
}
