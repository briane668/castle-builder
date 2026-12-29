// 城門樓的守門人：住在樓裡，不佔兵額。落閘、搬石頭、從通道兩側射箭。純規則，不碰畫面。
import { S, G, hooks, togglePort, aimFrom, shoot } from './game.js';
import { LAY } from './layout.js';
import { turn } from './util.js';
import { BOWS } from './range.js';
const { abs, hypot, atan2, min, max, sign, PI, random } = Math;

/** 內閘的位置和耐久；樓上房間的地板高度；殺人孔的 x 和 z。 */
export const INNER = -6.35, maxInner = () => S.up.inner ? 320 : 0, UPSTAIRS = 4.85, HOLEX = .8, HOLEZ = [-2.52, -4.16, -5.8];
/** 絞盤旁站的地方：外閘、內閘。 */
const WINCH = { port: -2, inner: -5.1 }, PILE = -4.3, SLIT = { x: 3.9, z: [-3.2, -4.9] };
/** 弩手的床：床尾的 x、z。 */
export const bedAt = s => S.stage > 1 ? [s * 9.25, -3.9] : [s * 4.6, -5.75];
/** 通道裡的敵人。 */
export const inHall = f => !f.dead && f.zone === 'field' && abs(f.x) < 2.3 && f.z < -1.2 && f.z > LAY.gate.back;
export const hall = () => G.foes.filter(inHall);
export const hasHall = () => S.stage > 0;

/** 依目前的升級排出守門人。白天和開戰都會呼叫。 */
export function warders() {
  const L = [], add = (job, kind, x, y, z, home) => L.push({ job, x: home[0], y, z: home[1], yaw: home[2], home, post: [x, z], kind, act: 'idle', mine: 1, tier: S.stage, warder: 1, seed: (.13 + L.length * .29) % 1, t: L.length * 1.3, phase: 0, mv: 0, cd: 1, kills: 0, ready: 0 });
  G.trap = null; G.trapT = -99; G.manualT = -99; G.keeperPort = 0; G.warders = L; if (!hasHall()) return;
  add('keeper', 'sword', 0, UPSTAIRS, WINCH.port, [1.35, -6.9, PI / 2]);
  if (S.up.murder) for (const s of [-1, 1]) add('stone', 'archer', s * 1.45, UPSTAIRS, HOLEZ[1], [s * 1.45, s < 0 ? -4.4 : -4.1, s * .6]);
  for (let i = 0; i < S.up.gloop; i++) for (const s of [-1, 1]) add('loop', i ? 'xbow' : 'archer', s * SLIT.x, 0, SLIT.z[i], i ? [...bedAt(s), 0] : S.stage > 1 ? [s * 6.2, -2.2, -s * PI / 2] : [s * 4, -2.3, -s * PI / 2]);
}
/** 走過去，到了回傳 true。房間不大，直走就行。 */
function to(o, x, z, dt, sp = 3.2) { const dx = x - o.x, dz = z - o.z, d = hypot(dx, dz); if (d < .08) { o.mv = max(0, o.mv - dt * 6); return true; } const q = min(d, sp * dt); o.x += dx / d * q; o.z += dz / d * q; o.phase += q * 2.6; o.mv = 1; o.yaw = turn(o.yaw, atan2(dx, dz), dt * 10); return false; }

/** 守門人正要落閘，其他人先忍住，門關上再一起動手。最多等四秒。 */
const hush = () => G.trap && !G.portWant && G.t - G.trapT < 4;
const JOB = {
  /** 敵人擠進通道就關門打狗：先放內閘，再跑去放外閘。清乾淨了再把外閘絞上來，等下一批。 */
  keeper(o, dt) {
    const L = hall(), ram = G.teams.some(t => t.kind === 'ram' && t.z < 3), free = G.t - G.manualT > 12;
    if (!G.trap && L.length > 1 && !ram && free && G.portHp > 0 && !G.portWant && G.t - G.trapT > 6) { G.trap = S.up.inner && G.innerHp > 0 && !G.innerWant ? 'inner' : 'port'; G.trapT = G.t; hooks.bark(o, '關門，把他們困在裡面！'); }
    if (S.up.inner && G.innerHp > 0 && !G.innerWant && !G.trap && L.some(f => f.z < -3)) { G.trap = 'inner'; G.trapT = G.t; }
    if (G.trap) {
      o.act = 'idle'; if (!to(o, 0, WINCH[G.trap], dt, 4.4)) return; o.yaw = turn(o.yaw, G.trap === 'inner' ? PI : 0, dt * 12); o.act = 'push'; o.wait = (o.wait || 0) + dt; if (o.wait < .25) return; o.wait = 0;
      if (G.trap === 'inner') { G.innerWant = 1; hooks.sfx('chain'); G.trap = L.length > 1 && !ram && free && !G.portWant ? 'port' : null; }
      else { if (!G.portWant && G.portHp > 0 && L.length) { togglePort(); if (G.portWant) { G.keeperPort = 1; G.trapped = (G.trapped || 0) + L.length; hooks.say({ x: 0, y: 5, z: 0 }, `困住 ${L.length} 人！`, 'hot'); } } G.trap = null; G.trapT = G.t; }
      return;
    }
    const open = G.keeperPort && G.portWant && G.portHp > 0 && !L.length && free && G.t - G.trapT > 3 && (S.up.murder || S.up.gloop);
    if (!to(o, 0, WINCH.port, dt)) { o.act = 'idle'; return; } o.yaw = turn(o.yaw, 0, dt * 8);
    if (open) { togglePort(); G.keeperPort = 0; } o.act = G.port > 0 && !G.portWant ? 'push' : 'idle'; o.crank = o.act === 'push' ? 1 : 0;
  },
  /** 先抱好一顆石頭，等人走到孔下面才放手。 */
  stone(o, dt) {
    const s = sign(o.post[0]), x = s * 1.45;
    if (!o.rock) { o.act = 'idle'; if (!to(o, s * 1.5, PILE, dt)) return; o.act = 'drag'; o.yaw = turn(o.yaw, s * PI / 2, dt * 10); o.wait = (o.wait || 0) + dt; if (o.wait > .8) { o.wait = 0; o.rock = 1; } return; }
    let hole = HOLEZ[1], prey = null, d = 9; for (const f of hall()) for (const h of HOLEZ) { const q = abs(f.z - h) + abs(f.x - s * HOLEX) * .5; if (q < d) { d = q; hole = h; prey = f; } }
    o.act = 'carry'; if (!to(o, x, hole, dt, 2.6)) return; o.yaw = turn(o.yaw, -s * PI / 2, dt * 9);
    const ram = G.teams.some(t => t.kind === 'ram' && abs(t.z - hole) < 2.2); if (hush() || !(prey && abs(prey.z - hole) < .7 && abs(prey.x - s * HOLEX) < 1) && !ram) return;
    G.stones.push({ x: s * HOLEX, y: UPSTAIRS - .2, z: hole, vy: 0, r: .3, by: o, hit: new Set() }); o.rock = 0; o.act = 'push'; o.wait = -.5; hooks.sfx('chain', o);
  },
  /** 弓手站著射高窄的箭孔，弩手跪著射，上弦比較久。 */
  loop(o, dt) {
    const s = sign(o.post[0]), bow = o.kind === 'archer'; o.knee = 0; o.act = bow ? 'bow' : 'xbow'; if (!to(o, ...o.post, dt)) { o.raise = o.draw = o.wind = 0; return; }
    if (!bow) o.knee = 1; o.cd -= dt; let b = null, d = 2.4; for (const f of hall()) { const q = abs(f.z - o.z); if (q < d) { d = q; b = f; } }
    o.wind = !bow && o.cd > 0 ? max(.001, 1 - o.cd / 3.2) : 0; o.loaded = o.cd <= 0;
    if (!b || o.cd > 0 || hush()) { o.draw = 0; o.raise = max(0, (o.raise || 0) - dt * 3); o.yaw = turn(o.yaw, -s * PI / 2, dt * 6); return; }
    const muz = { ...o, x: s * 2.5, y: bow ? 0 : -.7 }, v = BOWS[bow ? 'archer' : 'xbow'].v, a = aimFrom(muz, b, 'torso', v); o.yaw = turn(o.yaw, a.yaw, dt * 10); o.pitch = a.pitch; o.raise = min(1, (o.raise || 0) + dt * 4); o.draw = min(1, (o.draw || 0) + dt * (bow ? 1.3 : 3)); if (o.draw < 1 || o.raise < 1) return;
    shoot(o.muz = Object.assign(o.muz || { mine: 1, kind: o.kind, warder: 1 }, muz, { j: null }), a, v, bow ? 26 : 46, { by: o }); hooks.sfx('bow', o); o.draw = 0; o.cd = bow ? .7 + random() * .4 : 3.2;
  },
};
/** 白天的生活：烤火、補箭羽、睡覺、把石頭堆好。 */
function rest(o, dt) {
  o.raise = o.draw = o.wind = o.knee = 0; o.loaded = false; o.rock = 0; if (!to(o, o.home[0], o.home[1], dt, 2)) { o.act = 'idle'; o.fall = 0; return; }
  o.yaw = turn(o.yaw, o.home[2], dt * 6); const lie = o.job === 'loop' && o.kind === 'xbow'; o.y = lie ? .42 : o.job === 'loop' ? 0 : UPSTAIRS;
  o.fall = lie ? 1 : 0; o.unarmed = 1; o.act = o.job === 'stone' ? (Math.floor(o.t / 6) + (o.x > 0 ? 1 : 0)) % 2 ? 'tend' : 'idle' : 'sit';
}
export function wardersStep(dt) {
  const p0 = G.inner; G.inner = min(1, max(0, G.inner + (G.innerWant ? dt / .32 : -dt / 2.6)));
  if (p0 < 1 && G.inner >= 1 && G.innerHp > 0) { hooks.sfx('crash'); hooks.fx('dust', 0, .1, INNER); }
  for (const o of G.warders) { o.t += dt; if (G.day) { rest(o, dt); continue; } o.fall = 0; o.unarmed = o.job === 'stone' || o.job === 'keeper' ? 1 : 0; o.y = o.job === 'loop' ? 0 : UPSTAIRS; JOB[o.job](o, dt); }
}
export const wardersKills = job => G.warders.filter(o => o.job === job).reduce((a, o) => a + o.kills, 0);
