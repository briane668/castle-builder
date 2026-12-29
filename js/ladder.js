// 雲梯：架好就一直靠在牆上。梯口有守軍擋著，敵人要先打倒他才翻得過去，後面的人只能掛在梯上挨箭。純規則。
import { LAY, SIDE, CITY, wallTop } from './layout.js';
import { S, G, hurtFoe, killFoe } from './game.js';
import { RUNG } from './pose.js';
import { slant } from './city.js';
const { abs, hypot, max, min } = Math;

/** 守這架雲梯的梯口要站在哪裡。 */
export const rungTop = (l, dx = 0) => l.fs ? { x: l.fs * SIDE.walk, y: SIDE.h, z: (l.wz ?? l.z) + dx } : ({ x: l.x + dx, y: l.city ? CITY.h : wallTop(), z: l.city ? CITY.z - .5 : -4.55 });
/** 雲梯的編號：正面用 x，側牆用哪一面加 z。 */
export const lid = l => l.fs ? (l.fs < 0 ? 'L' : 'R') + l.z : l.x;
export const riders = l => G.foes.filter(f => !f.dead && f.zone === 'climb' && f.lad === l);
/** 爬到這裡就是梯頂：上面有人擋著就過不去。 */
export const HALT = .93;
/** 最靠近牆頂、砍得到的那個人。同一格時間只算一次。 */
export function topMan(l) { if (l.topT !== G.t || l.top && l.top.dead) { l.topT = G.t; l.top = riders(l).filter(f => (1 - f.s) * l.h < 1.6).sort((a, b) => b.s - a.s)[0] || null; } return l.top; }
const by = (m, l) => { const p = rungTop(l); return abs(m.y - p.y) < 1 && m.zone !== 'in' ? hypot(m.x - p.x, m.z - p.z) : 9; };
/** 擋在梯口的守軍或英雄，最近的那個。他們都倒下，敵人才翻得過牆。 */
export function doorman(l) { let b = null, d = 1.15; for (const m of [...S.men, ...G.heroes]) { if (m.dead || m.down > 0 || m.lift) continue; const q = by(m, l); if (q < d) { d = q; b = m; } } return b; }
/** m 剛好站在哪架梯子的梯口，而且有敵人爬到面前：回傳那個敵人。 */
export function facing(m) { for (const l of G.ladders) if (l.up >= 1 && !l.rubble && by(m, l) < 1.15) { const f = topMan(l); if (f) return f; } return null; }
/** 爬多快。外城牆的斜腳讓梯子架得更斜，爬起來更遠。 */
export const pace = l => 1 / (l.city ? slant() : 1);
/** 手腳要對準這架梯子的梯級：間距、斜度，還有停下來時把手腳收回梯級上。 */
export function cling(f, l, dt) { const n = Math.round(l.len / RUNG); f.rung = l.h / n; f.rungs = n - 1; f.slope = abs(l.fs ? l.tx - l.x : l.tz - (l.foot ?? LAY.ladderFoot)) / l.h; f.away = .35; f.cling = f.vy ? max(0, (f.cling || 0) - dt * 6) : min(1, (f.cling || 0) + dt * 5); }
/** 把梯上的人全部搖下去，梯子還在。梯腳的人摔得輕，爬起來再上。回傳搖下幾個。 */
export function shake(l, who) { const L = riders(l); for (const f of L) if (f.s < .4 || f.boss) { Object.assign(f, { zone: 'field', y: 0, x: f.x + (l.fs || 0) * 1.5, z: f.z + (l.fs ? 0 : 1.5), lad: null, goal: l.fs ? 'flank' : 'climb', kd: 2.2, perch: 0 }); hurtFoe(f, f.boss ? 60 : 15, who); } else killFoe(f, who); return L.length; }

/** 還沒架好、扛的人就死光的梯子會倒回地上，變回一支沒有人的隊伍，附近的敵人會過來扛。 */
export function drop(l) {
  if (l.fs) return void G.teams.push({ kind: 'ladder', st: 'march', down: 1, fs: l.fs, wz: l.z, yaw: -l.fs * Math.PI / 2, len: l.len, x: l.x + l.fs * l.len / 2, z: l.z, hp: 260, tm: 0, crew: [], swing: 0, need: 5 });
  const foot = l.foot ?? LAY.ladderFoot, wx = l.wx ?? l.x; G.teams.push({ kind: 'ladder', st: 'march', down: 1, side: wx < 0 ? 'L' : 'R', wx, cx: l.city ? l.x : 0, wp: l.city ? 0 : 1, len: l.len, x: l.x, z: foot + l.len / 2, hp: 260, tm: 0, crew: [], swing: 0, need: 5 });
}
/** 地上的梯子還有沒有人會來扛。等太久沒人來，排隊的人就改攻城門。 */
export const usable = t => t.kind === 'ladder' && !t.fs && (t.crew.length > 0 || !((t.idle || 0) > 15));
export const carriers = t => f => !f.dead && !f.team && !f.boss && f.zone === 'field' && f.goal !== 'flee' && !f.way && (f.fs || 0) === (t.fs || 0) && !f.ret && (f.kind === 'militia' || t.kind === 'ladder' && f.kind !== 'bow' && f.kind !== 'berserk' && f.kind !== 'goblin' && f.kind !== 'flayed' && f.kind !== 'iron' && f.kind !== 'drum' && !f.beast && !f.huge);
