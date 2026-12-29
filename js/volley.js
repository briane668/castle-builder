// 箭雨：玩家下令「放箭」，所有弓弩手停下手邊的瞄準，朝敵人最密的地方一起拋射。純規則，不碰畫面。
import { S, G, GRAV, shoot, hooks } from './game.js';
import { reach, bowOf } from './range.js';
import { pose } from './pose.js';
const { hypot, atan2, asin, random } = Math, gauss = () => random() + random() + random() + random() - 2;
/** 冷卻秒數、齊射幾輪、每輪間隔、每人每輪幾支、散開多寬。 */
export const RAIN = { cd: 24, rounds: 4, gap: .95, arrows: 5, wide: 2.6, over: 14, dmg: 17 };
/** 現在射得出去的人：牆上、塔頂和院子裡沒倒下、沒去幫忙的弓弩手。 */
export const archers = () => S.men.filter(m => m.kind !== 'sword' && !m.dead && !m.away && !m.job && !m.nook && m.zone !== 'in' && m.hp > 0);
const far = m => reach(bowOf(m), m.y) + RAIN.over;
export const ready = () => !G.day && !G.over && !G.rain && G.t >= (G.rainAt || 0);
export const wait = () => Math.max(0, Math.ceil((G.rainAt || 0) - G.t));
/** 敵人最密的地方。只看城外的人，城裡的不射，免得砸到自己人。 */
function thick(m, L) {
  let b = null, n = 0; const F = L.filter(f => hypot(f.x - m.x, f.z - m.z) < far(m) && hypot(f.x - m.x, f.z - m.z) > 7); if (!F.length) return null;
  for (let i = 0; i < 6; i++) { const f = F[random() * F.length | 0]; let q = 0; for (const o of F) if (hypot(o.x - f.x, o.z - f.z) < 4) q++; if (q > n) { n = q; b = f; } } return b;
}
/** at 是玩家點的地方，省略就自己挑最密的一團。 */
export function call(at) {
  if (!ready() || !archers().length) return false; G.rain = { n: 0, t: .7, at: at ? { x: at.x, z: at.z } : null }; G.rainAt = G.t + RAIN.cd; hooks.sfx('horn', G.hero); hooks.say(G.hero, '放箭！', 'gold'); return true;
}
export function tick(dt) {
  const R = G.rain; if (!R || (R.t -= dt) > 0) return; const L = G.foes.filter(f => !f.dead && f.zone === 'field' && f.z > -30), men = archers(); let any = 0;
  for (const m of men) {
    const f = R.at ? hypot(R.at.x - m.x, R.at.z - m.z) < far(m) + 6 ? L.filter(f => hypot(f.x - R.at.x, f.z - R.at.z) < 5)[random() * 9 | 0] || R.at : null : thick(m, L); if (!f) continue; any = 1; m.st = 'look'; m.tm = .5 + random() * .6; m.target = null; m.act = m.kind === 'xbow' ? 'xbow' : 'bow'; m.raise = m.draw = 1;
    for (let i = 0; i < RAIN.arrows; i++) { // 固定飛行時間倒推角度，從天上落下來
      const T = 1.7 + random() * .5, x = f.x + (f.vx || 0) * T + gauss() * RAIN.wide, z = f.z + (f.vz || 0) * T + gauss() * RAIN.wide, dx = x - m.x, dz = z - m.z, d = hypot(dx, dz), vy = (.9 - m.y - 1.9 + .5 * GRAV * T * T) / T, v = hypot(d / T, vy);
      m.yaw = atan2(dx, dz); shoot(m, { yaw: m.yaw, pitch: asin(vy / v) }, v, RAIN.dmg, { rain: 1 });
    } pose(m);
  }
  if (any) { hooks.sfx('volley', men[0]); if (!R.n) hooks.alert('箭雨！'); } R.t = RAIN.gap; if (++R.n >= RAIN.rounds) G.rain = null;
}
