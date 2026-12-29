// 雲梯的物理：推不推得動看梯上的人有多重、爬多高；倒了不會壞，躺在地上等人撿起來重架。純規則。
import { LAY } from './layout.js';
import { G } from './game.js';
import { slant } from './city.js';
const { max, min } = Math;

/** 一個人推得動多少。一個人掛在梯頂是 1，重甲兵 1.4，越靠近梯腳力矩越小；SELF 是梯子自己的重量，靠著牆要先撐離才翻得過去。 */
const LIFT = 1.3, SELF = .25;
/** 雲梯的編號：正面用 x，側牆用哪一面加 z。 */
export const lid = l => l.fs ? (l.fs < 0 ? 'L' : 'R') + l.z : l.x;
export const riders = l => G.foes.filter(f => !f.dead && f.zone === 'climb' && f.lad === l);
/** 站在梯腳扶著的人，最多算四個。 */
const brace = l => { const z = l.fs ? l.z : l.foot ?? LAY.ladderFoot; let n = 0; for (const f of G.foes) if (!f.dead && !f.team && f.zone === 'field' && f.goal === (l.fs ? 'flank' : 'climb') && Math.hypot(f.x - l.x, f.z - z) < 4) n++; return min(4, n) * .2; };
export const load = l => brace(l) + riders(l).reduce((a, f) => a + (f.armor ? 1.4 : 1) * max(.1, f.s), 0);
const hands = (l, not) => { let n = 0; if (l.hands) for (const [m, [t, k]] of l.hands) if (m !== not && G.t - t < .15) n += k; return n; };
const spare = (l, n) => l.rubble ? 0 : max(0, 1 - (SELF + load(l)) / (LIFT * (l.city ? slant() : 1) * n));
/** by 用力氣 k 推這一格，回傳推的速度倍率。大家的力氣加在一起，0 代表推不動。 */
export function heave(l, by, k = 1) { (l.hands ||= new Map()).set(by, [G.t, k]); return spare(l, hands(l)) * (l.city ? slant() : 1); }
/** by 加進去之後還是推不動。 */
export const stuck = (l, by, k = 1) => spare(l, hands(l, by) + k) <= 0;
/** 最靠近牆頂、砍得到的那個人。 */
export const topMan = l => riders(l).filter(f => (1 - f.s) * l.h < 1.6).sort((a, b) => b.s - a.s)[0];
/** 牆頂的人居高臨下，打中就把他逼退一截，底下的人也跟著卡住。 */
export const beat = (f, k = .16) => { if (f.zone === 'climb' && !f.dead) f.s = max(.05, f.s - (f.armor ? k * .6 : k)); };
/** 沒人推就慢慢靠回牆上。 */
export const settle = (l, dt) => { if (!l.gone && !hands(l)) l.push = max(0, l.push - dt * .3); };

/** 倒在地上的梯子變回一支沒有人的隊伍，附近的敵人會過來扛。 */
export function drop(l) {
  if (l.fs) return void G.teams.push({ kind: 'ladder', st: 'march', down: 1, fs: l.fs, wz: l.z, yaw: -l.fs * Math.PI / 2, len: l.len, x: l.x + l.fs * l.len / 2, z: l.z, hp: 260, tm: 0, crew: [], swing: 0, need: 5 });
  const foot = l.foot ?? LAY.ladderFoot, wx = l.wx ?? l.x; G.teams.push({ kind: 'ladder', st: 'march', down: 1, side: wx < 0 ? 'L' : 'R', wx, cx: l.city ? l.x : 0, wp: l.city ? 0 : 1, len: l.len, x: l.x, z: foot + l.len / 2, hp: 260, tm: 0, crew: [], swing: 0, need: 5 });
}
/** 地上的梯子還有沒有人會來扛。等太久沒人來，排隊的人就改攻城門。 */
export const usable = t => t.kind === 'ladder' && !t.fs && (t.crew.length > 0 || !((t.idle || 0) > 15));
export const carriers = t => f => !f.dead && !f.team && !f.boss && f.zone === 'field' && f.goal !== 'flee' && !f.way && (f.fs || 0) === (t.fs || 0) && !f.ret && (f.kind === 'militia' || t.kind === 'ladder' && f.kind !== 'bow' && f.kind !== 'berserk' && f.kind !== 'goblin' && f.kind !== 'drum' && !f.beast && !f.huge);
