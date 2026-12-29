// 箭雨：玩家下令「放箭」，所有弓弩手一起朝天拋射。每個人自己抽箭、拉弓、放箭，一次一支；射倒的人算在他名下。純規則，不碰畫面。
import { S, G, shoot, hooks, power, rank } from './game.js';
import { reach, bowOf } from './range.js';
import { turn } from './util.js';
const { hypot, atan2, asin, random, min, max, sin, PI } = Math, gauss = () => random() + random() + random() + random() - 2;
/** 冷卻秒數、放箭多久、弓和弩射一支要幾秒、手不穩時散開多寬、點的地方多遠以內的敵人都可以瞄、從天上落下來力道重幾倍、落得多快（比平射的箭快，才不會慢慢飄過去）。 */
export const RAIN = { cd: 24, last: 12, bow: 1.4, xbow: 3.6, wide: 1, near: 5, over: 14, fall: 1.2, g: 44 };
/** 現在射得出去的人：牆上、塔頂和院子裡沒倒下、沒去幫忙的弓弩手。 */
export const archers = () => S.men.filter(m => m.kind !== 'sword' && !m.dead && !m.away && !m.job && !m.nook && m.zone !== 'in' && m.hp > 0);
const far = m => reach(bowOf(m), m.y) + RAIN.over, open = f => !f.dead && f.zone === 'field' && f.z > -30;
export const ready = () => !G.day && !G.over && !G.rain && G.t >= (G.rainAt || 0);
export const wait = () => Math.max(0, Math.ceil((G.rainAt || 0) - G.t));
/** 敵人最密的地方。只看城外的人，城裡的不射，免得砸到自己人。 */
function thick(m) {
  let b = null, n = 0; const F = G.foes.filter(f => { const d = hypot(f.x - m.x, f.z - m.z); return open(f) && d < far(m) && d > 7; }), p = G.horde && G.horde.thick(); if (p && hypot(p.x - m.x, p.z - m.z) < far(m)) return p; if (!F.length) return null;
  for (let i = 0; i < 6; i++) { const f = F[random() * F.length | 0]; let q = 0; for (const o of F) if (hypot(o.x - f.x, o.z - f.z) < 4) q++; if (q > n) { n = q; b = f; } } return b && { x: b.x, z: b.z };
}
/** 點的地方附近挑一個人瞄，沒人就射那塊地。 */
function mark(m) {
  const p = G.rain.at || thick(m); if (!p || hypot(p.x - m.x, p.z - m.z) > far(m) + 6) return null; const L = G.foes.filter(f => open(f) && hypot(f.x - p.x, f.z - p.z) < RAIN.near); return G.horde && G.horde.some(p.x, p.z, RAIN.near) || L[random() * L.length | 0] || { x: p.x, z: p.z };
}
/** at 是玩家點的地方，省略就自己挑最密的一團。 */
export function call(at) {
  if (!ready() || !archers().length) return false; G.rain = { t: RAIN.last, at: at ? { x: at.x, z: at.z } : null }; for (const m of archers()) m.rain = { t: -random() * .4, f: null }; G.rainAt = G.t + RAIN.cd; hooks.sfx('horn', G.hero); hooks.say(G.hero, '放箭！', 'gold'); hooks.alert('箭雨！'); return true;
}
export function tick(dt) { if (G.rain && (G.rain.t -= dt) <= 0) G.rain = null; }
/** 一個人在箭雨裡的動作：抽箭（弩要絞弦）、舉弓、朝天拉滿、放。回傳 true 代表他正忙著。 */
export function draw(m, dt) {
  const R = m.rain; if (!R) return false; if (!G.rain && !R.f) { m.rain = null; m.st = 'look'; m.tm = .3; m.loaded = 0; return false; }
  const xb = m.kind === 'xbow', T = RAIN[xb ? 'xbow' : 'bow'], q = (R.t += dt) / T; m.act = xb ? 'xbow' : 'bow'; m.st = 'look'; m.target = null; m.volley = false; m.crouch = 0;
  if (!R.f) { if (q < 0) return true; R.f = mark(m); if (!R.f) { m.rain = null; return false; } R.fly = .95 + random() * .18; }
  const f = R.f, t = R.fly, x = f.x + (f.vx || 0) * t, z = f.z + (f.vz || 0) * t, dx = x - m.x, dz = z - m.z, vy = (1.2 - m.y - 1.95 + .5 * RAIN.g * t * t) / t, yaw = atan2(dx, dz), pitch = atan2(vy, hypot(dx, dz) / t);
  m.yaw = turn(m.yaw, yaw, dt * 8); if (q < (xb ? .64 : .35)) { m.draw = 0; m.loaded = 0; m.raise = max(0, (m.raise || 0) - dt * 3); if (xb) m.wind = max(.001, min(1, q / .64)); else m.reach = sin(q / .35 * PI); return true; }
  m.wind = 0; m.reach = 0; m.loaded = 1; m.raise = min(1, (m.raise || 0) + dt * 5); m.pitch = (m.pitch || 0) + (pitch - (m.pitch || 0)) * min(1, dt * 9); if (q > (xb ? .7 : .55)) m.draw = min(1, m.draw + dt * (xb ? 4 : 2.4)); if (q < 1) return true;
  const w = RAIN.wide * (1.2 - rank(m) * .15), X = dx + gauss() * w, Z = dz + gauss() * w, v = hypot((hypot(X, Z) - .8) / t, vy); // 固定飛行時間倒推角度，從天上落下來。箭離手時已經在身前 .8 公尺
  m.yaw = atan2(X, Z); m.pitch = asin(vy / v); shoot(m, { yaw: m.yaw, pitch: m.pitch }, v, power(m) * RAIN.fall, { rain: 1, g: RAIN.g, pierce: xb }); m.shots++; hooks.sfx(xb ? 'xbow' : 'bow', m); m.draw = 0; m.loaded = 0; R.t = -random() * .15; R.f = null; return true;
}
