// 牆頂的外挑棚：守軍站到牆外，從地板的孔往牆腳丟石頭。木造和石造共用同一套規則，不碰畫面。
import { S, G, hooks } from './game.js';
import { LAY, bayOf, wallTop } from './layout.js';
import { stoneK, tally } from './estate.js';
const { abs, hypot, max, sqrt, random } = Math;

/** 站在牆頂，箭被擋下的機率：沒有、屋頂、外挑木棚、石造外挑。 */
export const COVER = [0, .5, .65, .75];
/** 每一級的石頭：半徑、傷害、同一間下一塊要等幾秒。 */
const ROCK = { 2: { r: .3, dmg: 55, cd: 4.2 }, 3: { r: .4, dmg: 85, cd: 3.2 } };
/** 守軍在外挑棚裡站的位置。 */
export const spotIn = b => ({ x: b, y: wallTop(), z: -2.3 });
export const ready = b => !(G.bayCd[b] > 0);
/** 這一間丟得到的敵人：牆腳等著的，和旁邊雲梯上的。 */
export const prey = b => G.foes.filter(f => !f.dead && !f.team && abs(f.x - b) < 2.9 && (f.zone === 'climb' && !(f.lad && f.lad.city) || f.zone === 'field' && f.z < 3.4));
/** o 站的地方是哪一間，不在裡面或下面沒人就是 null。 */
export function bayFor(o) { const b = bayOf(o); return b !== null && prey(b).length ? b : null; }
/** 丟一塊。先砸雲梯上的人，再砸人最擠的地方。 */
export function toss(b, by) {
  const L = prey(b), q = ROCK[S.up.hoard]; if (!q || !L.length || !ready(b)) return false;
  const crowd = f => L.filter(o => hypot(o.x - f.x, o.z - f.z) < 1.2).length + (f.zone === 'climb' ? 3 : 0), f = L.reduce((a, c) => crowd(c) > crowd(a) ? c : a), up = f.zone === 'climb';
  const W = wallTop(), x = b, y = up ? W + 1.5 : W - .15, z = up ? -1.4 : -1.75, t = max(.22, sqrt(2 * max(.3, y - f.y - 1) / 16)); // 雲梯上的人從窗口丟，地上的人從地板孔丟
  G.stones.push({ x, y, z, vx: (f.x + f.vx * t - x) / t, vz: (f.z + (up ? 0 : f.vz * t) - z) / t, vy: 0, r: q.r * stoneK(), dmg: q.dmg, by, wall: 1, hit: new Set() });
  G.bayCd[b] = q.cd * (by === G.hero ? .6 : 1) * (.9 + random() * .2); hooks.sfx('chain', by); return true;
}
/** 石頭砸中雲梯上的人：沒死也會滑下一截。回傳這一塊碰不碰得到 f。 */
export const strikes = (s, f, r) => f.zone === 'field' ? s.y < 2.4 && hypot(f.x - s.x, f.z - s.z) < r : !!s.wall && f.zone === 'climb' && hypot(f.x - s.x, f.y + 1.1 - s.y, f.z - s.z) < 1.15;
export function struck(s, f) { if (!s.wall) return; if (f.dead) tally('hoard'); else if (f.zone === 'climb') { f.s = max(0, f.s - .35); f.stag = .5; } else f.stag = .4; }
export function wallStep(dt) { for (const k in G.bayCd) G.bayCd[k] -= dt; }
/** 守軍丟石頭的節奏：彎腰抱石頭、站好、等人多就放手。 */
export function bombard(m, b, dt) {
  m.wait += dt; const n = prey(b).length;
  if (!m.rock) { m.act = 'drag'; if (m.wait > .9) { m.wait = 0; m.rock = 1; } return; }
  m.act = 'carry'; if (n && ready(b) && m.wait > .35 && toss(b, m)) { m.rock = 0; m.wait = -.3; G.crewDid.drop = (G.crewDid.drop || 0) + 1; }
}
