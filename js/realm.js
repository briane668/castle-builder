// 淪陷的王國：每天早上的消息，和逃到城門口的倖存者。純規則，模型在 settlers.js。
import { S, G, hooks, enlist, force, cap, save, lastWave } from './game.js';
import { LAY, CITY } from './layout.js';
import { NAMES } from './troops.js';
import { pose } from './pose.js';
import { feed } from './estate.js';
const { random, hypot, atan2, min, max, PI, sin } = Math;

export const foe = () => S.orcs ? '獸人' : '敵軍';
/** 守住第幾波之後傳來的消息。先是一座座城失守，後來才有人跟著反抗。 */
const NEWS = [null, ['石橋鎮', () => `北方的石橋鎮昨夜失守。逃出來的人說，${foe()}一路往南。`], ['磨坊村', () => '磨坊村的煙燒了一整天，再也沒有人回信。'], ['灰石礦坑', () => `灰石礦坑被佔了，${foe()}正在那裡打造攻城器械。`],
  ['河灣渡口', () => '河灣渡口的船全被燒掉，東邊的路斷了。'], ['聖安修道院', () => '聖安修道院敲了一夜的鐘，天亮前停了。'], ['鹿角堡', () => '鹿角堡開門投降，裡面的人還是沒有活下來。'], ['白楊城', () => '白楊城陷落。整個北方只剩下你的燈火。'],
  ['王都', () => `王都淪陷，國王下落不明。${foe()}的主力轉向這裡。`], ['鹽灣', () => '鹽灣的漁民聽說你還在守，把船藏進了蘆葦裡。'], ['磨坊村', () => `磨坊村有人趁夜燒了${foe()}的糧車。他們說是學你的。`], ['灰石礦坑', () => '灰石礦坑的礦工造反了，拖住了一支大軍。'],
  ['鹿角堡', () => '鹿角堡的牆頭又升起王國的旗子。'], ['河灣渡口', () => '河灣渡口重新通了，南方的援糧正在路上。'], ['王都', () => `王都的街上響起戰鐘。${foe()}把最後的兵力全押在你這裡。`]];
export const news = (n = S.wave) => { const q = NEWS[min(n, NEWS.length - 1)]; return q ? q[1]() : ''; };
const townOf = n => (NEWS[max(1, min(n, NEWS.length - 1))])[0];

/** 會來敲門的人。cls 是戰士，直接加入守軍；其他人住進內院，at 是他幹活的位置，每種只會有一位。 */
export const ROLE = {
  oldknight: { n: '老騎士', icon: 'knight', kind: 'sword', cls: () => S.wave > 6 ? 'knight' : 'squire', d: '打了一輩子的仗。直接加入守軍。' },
  hunter: { n: '獵戶', icon: 'hunter', kind: 'archer', cls: () => S.wave > 6 ? 'sniper' : 'hunter', d: '搭箭很快的弓手。直接加入守軍。' },
  guard: { n: '弩衛', icon: 'pavise', kind: 'xbow', cls: () => S.wave > 6 ? 'bulwark' : 'pavise', d: '背著大盾逃出來。直接加入守軍。' },
  smith: { n: '鐵匠', icon: 'smithy', at: [-5.2, -13.4], act: 'melee', d: '每天替你磨武器，你的武器熟得快一半。' },
  healer: { n: '醫婆', icon: 'hurt', w: 1, at: [12.6, -14.6], act: 'tend', d: '每守住一波，救回一名原本會陣亡的守軍。' },
  farmer: { n: '農婦和孩子', icon: 'farm', w: 1, at: [-13.3, -17.3], act: 'tend', d: '開一塊菜園，每天多 8 份糧。' },
  mason: { n: '石匠', icon: 'mason', at: [-6.2, -11], act: 'melee', d: '替你補強大門，城門耐久多 120。' },
  trader: { n: '行商', icon: 'trade', at: [6.6, -18], act: 'idle', d: '還知道哪條路走得通，每守住一波多 30 金。' },
  scout: { n: '斥候', icon: 'scout', at: [5, -11.4], act: 'idle', d: '夜裡摸進敵營動手腳，每波少一架雲梯。' },
  bard: { n: '吟遊詩人', icon: 'horn', at: [-3.2, -17.4], act: 'sit', d: '把你們的事寫成歌，守軍出手快 6%。' },
};
const WOMEN = '艾琳 瑪格麗特 伊莎貝 羅莎琳 葛妲 希爾妲 碧翠絲 愛格妮 瑪蒂妲 溫妮芙'.split(' ');
export const lives = r => S.folks.some(o => o.r === r);
const pick = L => L.splice(random() * L.length | 0, 1)[0];
/** 每隔一天有三個人來敲門：有兵額時一位戰士，其他是城裡還缺的手藝人。 */
export function knock() {
  S.callers = []; if (!(S.wave % 2) || S.wave >= lastWave()) return; const all = Object.keys(ROLE), war = all.filter(r => ROLE[r].cls), work = all.filter(r => !ROLE[r].cls && !lives(r)), L = [], room = force() < cap();
  if (room) L.push(pick(war)); while (L.length < 3 && work.length) L.push(pick(work)); while (room && L.length < 3) L.push(pick(war));
  const used = new Set([...S.men, ...S.hurt, ...S.folks].map(m => m.name)); for (const r of L) { const from = (ROLE[r].w ? WOMEN : NAMES).filter(n => !used.has(n)), name = pick(from) || '無名氏'; used.add(name); S.callers.push({ r, name, seed: random(), from: townOf(S.wave - (random() * 2 | 0)) }); }
}

// ---- 看得到的人 ----
const front = () => LAY.city ? CITY.z + 5 : LAY.barb ? 13.5 : 7;
const body = (c, o) => { const q = ROLE[c.r], m = { y: 0, yaw: PI, act: 'idle', mine: 1, t: c.seed * 9, phase: 0, mv: 0, seed: c.seed, name: c.name, r: c.r, ...q.cls ? { kind: q.kind, cls: q.cls(), tier: max(1, S.stage), act: q.kind === 'sword' ? 'melee' : q.kind === 'xbow' ? 'xbow' : 'bow', shield: q.kind === 'sword' ? 1 : 0 } : { folk: 1, kind: 'archer', unarmed: 1, garb: c.r }, ...o }; pose(m); return m; };
export const actor = (c, o = {}) => body(c, { x: 0, z: 0, yaw: 0, ...o });
/** 跟著媽媽的孩子。 */
const child = m => body({ r: 'farmer', seed: (m.seed * 7) % 1, name: '' }, { kid: m, size: .62, garb: 'kid', x: m.x + .8, z: m.z + .3 });
/** 白天開始時，把住在城裡和門口的人擺好。 */
export function settle() {
  G.folks = []; for (const c of S.folks) { const [x, z] = ROLE[c.r].at, m = body(c, { x, z, yaw: 0, home: { x, y: 0, z } }); G.folks.push(m); if (c.r === 'farmer') G.folks.push(child(m)); }
  G.comers = S.callers.map((c, i) => body(c, { x: (i - (S.callers.length - 1) / 2) * 1.7, z: front() + (i % 2) * .5 })); for (const m of [...G.comers]) if (m.r === 'farmer') G.comers.push(child(m));
}
/** 收留第 i 位，其他人帶著乾糧往南走。 */
export function admit(i) {
  const c = S.callers[i]; if (!G.day || !c) return null; const q = ROLE[c.r], g = G.comers.find(m => m.r === c.r && !m.kid && m.seed === c.seed) || { x: 0, z: front() }, rest = G.comers.filter(m => m !== g && m.kid !== g), kid = G.comers.find(m => m.kid === g); S.callers = []; let m;
  if (q.cls) { const cls = q.cls(); m = enlist(q.kind, { cls, name: c.name + (cls === 'knight' ? '爵士' : ''), seed: c.seed, served: 6, from: c.from }); m.arrive = [[0, g.z - 3], [0, -10.6], [m.x, m.z]]; m.x = g.x; m.z = g.z; m.y = 0; }
  else { S.folks.push({ ...c, wave: S.wave }); const [x, z] = q.at; m = Object.assign(g, { home: { x, y: 0, z }, arrive: [[0, g.z - 3], [0, -10.6], [x, z]] }); G.folks.push(m); if (kid) G.folks.push(kid); }
  rest.forEach(o => { if (!o.kid) o.arrive = [[o.x * 1.5, front() + 12], [o.x * 2, front() + 38]]; o.leave = 1; }); G.comers = rest; feed(); save(); return { c, m };
}
const turn = (a, b, k) => a + ((((b - a) % (2 * PI)) + 3 * PI) % (2 * PI) - PI) * min(1, k);
/** 沿著路點走，走完回傳 true。 */
export function walk(m, dt, sp = 3.4) {
  m.phase ||= 0; const p = m.arrive && m.arrive[0]; if (!p) { m.mv = max(0, (m.mv || 0) - dt * 5); return true; } const dx = p[0] - m.x, dz = p[1] - m.z, d = hypot(dx, dz), q = min(d, sp * dt); if (d < .12) { m.arrive.shift(); if (!m.arrive.length) m.arrive = null; return !m.arrive; }
  m.x += dx / d * q; m.z += dz / d * q; m.phase += q * 2.5; m.mv = min(1, (m.mv || 0) + dt * 5); m.yaw = turn(m.yaw, atan2(dx, dz), dt * 7); return false;
}
export function step(dt) {
  if (!G.day) return; for (const m of [...G.folks, ...G.comers]) {
    m.t += dt; if (m.kid) { const k = m.kid, a = k.yaw + 2.2, x = k.x + sin(a) * .95, z = k.z + Math.cos(a) * .95; if (hypot(x - m.x, z - m.z) > .5) m.arrive = [[x, z]]; walk(m, dt, 3.8); if (!m.arrive && !k.arrive) m.yaw = turn(m.yaw, k.yaw + sin(m.t * .7), dt * 3); m.gone = k.gone; }
    else if (walk(m, dt) && !m.leave && m.home) { const a = ROLE[m.r].act; if (m.act !== a && a === 'melee') m.unarmed = 0; m.act = a; m.yaw = turn(m.yaw, m.r === 'trader' || m.r === 'scout' || m.r === 'bard' ? sin(m.t * .25 + m.seed * 9) * .5 : 0, dt * 5); m.knee = a === 'tend' ? min(1, (m.knee || 0) + dt * 3) : 0; m.swing = a === 'melee' ? (m.t * .8) % 1.35 < 1 ? (m.t * .8) % 1.35 : 0 : 0; }
    else if (m.arrive) { m.act = m.cls ? m.act : 'idle'; m.knee = 0; m.swing = 0; } else if (m.leave) m.gone = 1;
    pose(m);
  }
  G.comers = G.comers.filter(m => !m.gone);
}
/** 開戰後住在城裡的大人都去抬傷兵。 */
export const helpers = () => G.folks.filter(m => !m.kid).map(m => body({ r: m.r, seed: m.seed, name: m.name }, { ...m.home, yaw: 0, home: m.home, zone: 'yard', wait: 0, folk: 1 }));
/** 醫婆：救回戰績最好的那一位。要在點名之前呼叫。 */
export function mercy() { if (!lives('healer')) return null; const m = G.bodies.filter(b => b.dead && !b.wound && !b.merc).sort((a, b) => b.kills - a.kills)[0]; if (!m) return null; m.wound = { t: 1, by: null, bed: -1, lay: 0, tend: 0, done: 1 }; return m.name; }
/** 敵人會繞開住戶幹活的地方。 */
export const props = () => S.folks.map(c => ROLE[c.r].at);
