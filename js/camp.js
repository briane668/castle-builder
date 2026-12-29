// 敵軍營地：白天看得到下一波會來什麼人、帶什麼器具；開戰後他們從營地走出來。敵方投石車也在這裡。純規則，模型在 campview.js。
import { LAY, GAPS, wallTop } from './layout.js';
import { S, G, hooks, waveOf, lastWave, hurtMan, bornFoe, GRAV } from './game.js';
import { breach } from './scars.js';
import { crown } from './warlord.js';
import { sapSides } from './brutes.js';
const { abs, min, max, hypot, sin, cos, ceil, round, random, PI, atan2 } = Math;

const TREB = true; // 敵方投石車的總開關
/** 第 n 波（從 0 算）有幾台投石車。石牆蓋好、第九波起才有。 */
export const trebs = n => TREB && S.stage > 2 && n > 7 ? n > 11 ? 2 : 1 : 0;
/** 帳篷的位置和大小，相對於出兵線。前幾頂先搭，波次越後面越多，最大的是主帥帳。 */
const TENTS = [[-17, 11, 1.2], [9, 15, 1.2], [-8, 17, 1], [19, 10, 1], [0, 24, 1.7], [-25, 14, 1.1], [26, 15, 1.1], [-15, 20, 1.2], [16, 20, 1.2], [-28, 6, 1], [29, 7, 1], [-22, 23, 1], [23, 24, 1], [-9, 25, 1.1], [9, 25, 1.1]];
const FIRES = [[-11, 10], [13, 8], [-21, 5], [5, 19], [23, 4]];
/** 各兵種在營地裡站哪一塊：中心和間隔。 */
const SQUAD = { shield: [-15, 0, 1.5], militia: [13, 3, 2], bow: [21, -2, 1.7], knight: [-6, 12, 1.7], berserk: [0, 3.5, 1.7], brute: [.5, 8.5, 3], goblin: [-22, 5, 1.2], warg: [24, 9, 2.6], drum: [6.5, -3, 2.4], flayed: [-26, 0, 1.4], boar: [30, 4, 3], iron: [-1, 14, 2] }, SHOW = { shield: 10, militia: 12, bow: 8, knight: 8, berserk: 10, brute: 3, goblin: 12, warg: 6, drum: 3, flayed: 8, boar: 3, iron: 4 };

/** 依照下一波的軍情布置營地。回到白天、切換敵軍時重擺。 */
export function pitch() {
  const n = S.wave, on = n < lastWave(), Z = LAY.spawnZ, w = waveOf(n), gear = [], men = [];
  G.camp = { key: [n, S.stage, on, w.tactic, S.orcs, LAY.spawnZ].join(), n, on, w, gear, men, tents: TENTS.slice(0, on ? min(TENTS.length, 4 + round(n * .75)) : 0).map(([x, z, s]) => [x, z + Z, s]), fires: FIRES.slice(0, on ? 1 + min(4, n >> 1) : 0).map(([x, z]) => [x, z + Z]), fence: on && n > 3, boss: on && n > 5 };
  if (!on) return; const put = (kind, x, z, yaw = 0) => gear.push({ kind, x, z: Z + z, yaw });
  for (let i = 0; i < trebs(n); i++) put('treb', i ? -25 : 25, -2, PI);
  for (let i = 0; i < (w.r || 0); i++) put('ram', [6, -6, 11, -11, 16][i % 5], 5);
  for (let i = 0; i < w.ladders; i++) put('ladder', (i % 2 ? -1 : 1) * (8 + (i >> 1) * 1.15), -6);
  sapSides(w).forEach((fs, i) => { put('sap', fs ? fs * 26 : [9.5, -9.5, 4.4][i % 3], fs ? -1 : -.5); if (fs) gear[gear.length - 1].fs = fs; });
  for (const [k, s] of [['L', -1], ['R', 1]]) for (let i = 0; i < (w.flank ? w.flank[k] : 0); i++) { put('ladder', s * (28.5 + i * 1.15), -6); gear[gear.length - 1].fs = s; } // 要繞去側牆的梯子放在兩邊
  const add = (kind, x, z, yaw, o = {}) => men.push(bornFoe(kind, x, z, { roar: 0, yaw, camp: 1, idle: 'idle', ...o }));
  const count = { shield: w.shields, militia: w.militia, bow: w.bows, knight: w.knights, berserk: w.berserks, brute: w.brutes, goblin: w.goblins, warg: w.wargs, drum: w.drums, flayed: w.flayed, boar: w.boars, iron: w.irons };
  for (const kind in SQUAD) { const [cx, cz, gap] = SQUAD[kind], k = min(SHOW[kind], ceil((count[kind] || 0) * ('berserk brute warg drum flayed boar iron'.includes(kind) ? 1 : .35))), row = kind === 'militia' ? 4 : kind === 'brute' ? 3 : 5; for (let i = 0; i < k; i++) add(kind, cx + (i % row - (row - 1) / 2) * gap + random() * .4, Z + cz + (i / row | 0) * gap + random() * .4, PI + (random() - .5) * .5, { idle: kind === 'bow' ? 'aim' : 'idle' }); }
  if (w.chief) { add(w.chief.kind, 0, Z - 4, PI); crown(men[men.length - 1], w.chief); } // 敵將站在營地最前面
  const M = men.filter(m => m.kind === 'militia'); // 幾個步卒去敲攻城器具，幾個坐在火堆邊
  gear.filter(g => g.kind !== 'ladder').forEach((g, i) => { const m = M[i]; if (m) { const s = i % 2 ? -1 : 1; Object.assign(m, { x: g.x + s * 1.9, z: g.z + .6, yaw: -s * PI / 2, idle: 'work', spear: 0 }); } });
  M.slice(-min(4, max(0, M.length - gear.length))).forEach((m, i) => { const [x, z] = G.camp.fires[i % G.camp.fires.length], a = i * 2.3; Object.assign(m, { x: x + sin(a) * 1.5, z: z + cos(a) * 1.5, yaw: a + PI, idle: 'sit' }); });
}
/** 開戰：把出兵名單的前幾個人換成營地裡的人，器具也從原地出發。 */
export function depart(q) {
  const c = G.camp; if (!c) return; for (const m of c.men) { const s = q.find(s => s.kind === m.kind && !s.who && !s.boss === !m.boss); if (s) { s.who = m; s.x = m.x; s.z = m.z; m.s = s; } }
  for (const g of c.gear) { const s = q.find(s => s.team === g.kind && !s.gear && (s.fs || 0) === (g.fs || 0)); if (s) { s.gear = g; s.x = g.x; s.z = g.z; g.s = s; if (g.kind === 'ladder') s.t += 2.7; } }
  q.sort((a, b) => a.t - b.t); // 雲梯擺在營地前緣，少走一段，所以晚一點出發
}
/** 還在營地裡，沒有出發。 */
export const waiting = o => G.day || !!o.s && G.spawn.includes(o.s);

// ---- 敵方投石車：推到射程內停下，四個人上石頭，砸牆頂 ----
export const TREBX = 14, trebZ = () => LAY.city ? 51 : 43, FLY = 3.1;
export function trebStep(t, n, dt, mvTo) {
  if (t.st === 'march') { if (n && mvTo(t.wx, trebZ())) { t.st = 'fire'; t.load = .3; hooks.alert('敵方投石車架好了！射倒操作的人'); hooks.sfx('wood', t); } return; }
  const idle = !G.spawn.length && !S.men.some(m => !m.dead && !(m.down > 0)); t.lone = idle ? (t.lone || 0) + dt : 0; if (n && t.lone > 12) { hooks.alert('敵軍丟下投石車，衝過來了！'); return true; } // 守軍都倒了，牆上沒有目標，就跟著衝進城
  for (const f of G.foes) if (!f.dead && !f.team && f.zone === 'field' && abs(f.x - t.x) < 2.4 && abs(f.z - t.z) < 3) f.x += (f.x < t.x ? -1 : 1) * 3 * dt; // 後面的人從兩旁繞過去
  t.swing = max(0, (t.swing || 0) - dt * 1.1); t.load = min(1, t.load + dt * n / 4 / 16); if (t.load < 1 || !n) return;
  t.load = 0; t.swing = 1; const s = t.wx < 0 ? -1 : 1, W = wallTop() + .1, men = x => S.men.concat(G.heroes).filter(m => abs(m.x - x) < 2 && abs(m.y - W) < 1).length, X = GAPS.map(a => a * s).sort((a, b) => men(b) - men(a) + random() - .5)[random() < .6 ? 0 : 1];
  const x = X + (random() - .5) * 1.2, z = LAY.wallZ + .3, y0 = 5; G.shots.push({ x: t.x, y: y0, z: t.z, vx: (x - t.x) / FLY, vz: (z - t.z) / FLY, vy: (W - y0) / FLY + GRAV * FLY / 2, t: FLY, at: [x, W, z], bx: X, r: .6 }); hooks.sfx('catapult', t);
}
/** 飛過來的石頭：落在牆頂，砸出缺口，震傷附近的人。落點先標出來，玩家來得及把英雄調開。 */
export function shotsStep(dt) {
  G.shots = G.shots.filter(b => {
    if (b.done) { b.done += dt; return b.done < 5; }
    b.t -= dt; b.vy -= GRAV * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.t > 0) return true;
    const [x, y, z] = b.at; Object.assign(b, { x, y: y + b.r * .5, z, done: .01 }); breach(b.bx); G.shakeHit = max(G.shakeHit || 0, .3); hooks.sfx('wallHit', b); hooks.fx('dust', x, y, z); hooks.fx('chips', x, y + .5, z);
    for (const m of [...S.men, ...G.heroes]) { if (m.dead || m.down > 0 || abs(m.y - y) > 1.4) continue; const d = hypot(m.x - x, m.z - z); if (d < 2.3) { hurtMan(m, d < 1.1 ? 30 : 15); m.yaw = atan2(b.vx, b.vz) + PI; } }
    return true;
  });
}
