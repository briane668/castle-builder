// 城主模式：主角在石門城裡走動，一顆動作鍵依位置決定做什麼。不碰畫面，能在 Node 直接跑。
import { LAY, WALLH } from './layout.js';
import { pose } from './pose.js';
import * as X from './game.js';
const { G, S, hooks } = X, { min, max, abs, hypot, atan2, PI, sin, cos } = Math, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const turn = (a, b, k) => { let d = (b - a) % (2 * PI); if (d > PI) d -= 2 * PI; if (d < -PI) d += 2 * PI; return a + clamp(d, -k, k); };
const W = WALLH[0], ROOF = 8;

/** 三個機械：城門頂投石口、右牆絞盤、內院城門。 */
export const MACH = { stone: { x: 0, y: ROOF, z: -5.2, r: 1.9 }, winch: { x: -10.9, y: W, z: -4.7, r: 1.3 }, door: { x: 0, y: 0, z: -9.6, r: 2.2 } };
export const WAVES3 = [
  { m: 10, l: 1, tip: '雲梯會搭上木牆。跑過去推倒它。' },
  { m: 16, s: 4, b: 2, l: 2, tip: '敵人會同時攻城門和兩面牆。' },
  { m: 20, s: 8, b: 4, k: 4, l: 3, r: 1, tip: '攻城槌和重甲兵來了。先救最危急的地方。' }];
export const start = () => { X.trial({ stage: 1, up: { murder: 1 }, men: [['archer', 'C1'], ['archer', 'C2'], ['archer', 'WL2'], ['archer', 'WR2'], ['sword', 'Y1']], waves: WAVES3 }); keep = null; G.lord = step; G.day && step(G.hero, 1e-3); };

// ---- 走得到的地方：每塊是一個範圍加一個高度，靠近且高度接得上就能走過去 ----
const blocks = [[-17.5, -20, 3, 4], [0, -25.5, 4.4, 6.2], [15.5, -12.5, 2.8, 2.6], [15, -22, 2, 2.4], [7.5, -14, 1.3, 1.3], [LAY.flag.x, LAY.flag.z, 1.3, 1.3]];
const stairY = z => clamp(W * (1 + (z + 5.5) / 3.36), 0, W), rampY = a => W + (ROOF - W) * clamp((10.6 - a) / 5.2, 0, 1);
export function floors(x, z) { // 這一點上下有哪些地面
  const a = abs(x), o = [], onStair = abs(a - LAY.stairX) < .8 && z > -9 && z < -5.1;
  if (a > 5.75 && a < 22.6 && z > -5.25 && z < -3.95) o.push([W, x < 0 ? 'L' : 'R']);
  if (onStair) { const y = stairY(z); o.push([y, y > W - .1 ? (x < 0 ? 'L' : 'R') : y < .3 ? 'yard' : 'stairs']); }
  if (a > 4.6 && a < 11.2 && z > -6.55 && z < -5.2) o.push([rampY(a), 'top']);
  if (a < 4.75 && z > -7.8 && z < -.15) o.push([ROOF, 'top']);
  if (a < 22.3 && z > -19 && z < (a < 6 ? -9.3 : a < 11.5 ? -7.4 : -6.4) && !blocks.some(b => abs(x - b[0]) < b[2] && abs(z - b[1]) < b[3]) && !(onStair && stairY(z) > .55)) o.push([0, 'yard']);
  return o;
}
function floorAt(x, z, y) { let b = null; for (const f of floors(x, z)) if (abs(f[0] - y) < .62 && (!b || f[0] > b[0])) b = f; return b; }

export const WOOD = 170; // 每波能修回的耐久，不然修門可以無限拖下去
export const inp = { x: 0, z: 0, act: false, hit: false }; // hit：這次按下還沒被用掉
let keep = null;
const alive = f => !f.dead, dist = (h, f) => hypot(f.x - h.x, (f.y - h.y) * .8, f.z - h.z);
const near = (h, r) => { let b = null, d = r; for (const f of G.foes) if (alive(f) && !f.team && (abs(f.y - h.y) < 1.7)) { const q = dist(h, f); if (q < d) { d = q; b = f; } } return b; };
const at = (h, m) => abs(h.y - m.y) < 1 && hypot(h.x - m.x, h.z - m.z) < m.r;
const inGate = f => alive(f) && f.zone === 'field' && abs(f.x) < 2.2 && f.z < .4;

/** 現在按下動作鍵會做什麼。介面的按鈕文字直接用這個，所以寫的一定和做的一樣。 */
export function can(h = G.hero) {
  if (h.down > 0) return { k: 'none', t: '倒地' };
  const onWall = G.foes.some(f => alive(f) && f.zone === h.zone && dist(h, f) < 2.3), l = G.ladders.find(l => !l.gone && l.up >= 1 && l.side === h.zone && abs(l.x - h.x) < 1.5);
  if (l && !onWall) return { k: 'push', t: '推倒雲梯', l }; if (near(h, 2.5)) return { k: 'sword', t: '揮劍' };
  if (at(h, MACH.stone) && !(G.murderCd > 0) && !G.day) return { k: 'stone', t: '丟石頭' };
  if (at(h, MACH.winch) && G.portHp > 0) return { k: 'winch', t: G.portWant ? '升起閘門' : '放下閘門' };
  if (at(h, MACH.door) && G.doorHp > 0 && G.doorHp < X.maxDoor() && G.wood > 0) return { k: 'door', t: `修城門・木料 ${Math.ceil(G.wood / WOOD * 100)}%` };
  return h.zone === 'yard' || h.zone === 'stairs' ? { k: 'sword', t: '揮劍' } : { k: 'shoot', t: '射箭' };
}

/** 哪裡需要你。畫面上的警示標記讀這裡。lv 2 是危急。 */
export function alarms() {
  const o = []; if (G.day) return o;
  for (const [z, s] of [['L', -1], ['R', 1]]) { const f = G.foes.filter(f => alive(f) && f.zone === z); if (f.length) o.push({ id: 'w' + z, x: f[0].x, y: W, z: -4.5, t: `敵人上牆 ${f.length}`, lv: 2 }); }
  G.ladders.forEach(l => { if (!l.gone) o.push({ id: 'l' + l.x, x: l.x, y: W, z: -4.5, t: l.up >= 1 ? '推倒雲梯' : '雲梯架起中', lv: l.up >= 1 ? 2 : 1 }); });
  for (const t of G.teams) if (t.kind === 'ladder' && (t.st === 'plank' || t.st === 'cross')) o.push({ id: 'l' + t.wx, x: t.wx, y: W, z: -4.5, t: '雲梯逼近', lv: 1 });
  const y = G.foes.filter(f => alive(f) && f.zone === 'yard'); if (y.length) o.push({ id: 'y', x: y[0].x, y: 0, z: y[0].z, t: `敵人進城 ${y.length}`, lv: 2 });
  const hall = G.foes.filter(inGate), ram = G.teams.some(t => t.kind === 'ram' && t.z < 1), p = G.doorHp / X.maxDoor();
  if ((hall.length > 1 || ram) && !(G.murderCd > 0)) o.push({ id: 's', ...MACH.stone, t: ram ? '砸攻城槌' : `門洞裡有 ${hall.length} 人`, lv: ram || hall.length > 3 ? 2 : 1 });
  if (G.doorHp > 0 && p < .7 && G.wood > 0) o.push({ id: 'd', ...MACH.door, t: `修門 ${Math.round(p * 100)}%`, lv: p < .4 ? 2 : 1 });
  return o;
}

function strikeFoes(h) { // 一劍掃過面前的人；連續第三劍會把人踢開
  h.combo = G.t - (h.lastHit ?? -9) < 1.2 ? (h.combo || 0) % 3 + 1 : 1; h.lastHit = G.t; const big = h.combo === 3; let n = 0;
  for (const f of G.foes) {
    if (!alive(f) || f.team || dist(h, f) > 2.5 || abs(f.y - h.y) > 1.8 || n > 3) continue; const dx = f.x - h.x, dz = f.z - h.z, d = hypot(dx, dz) || 1; if (d > .7 && (dx * sin(h.yaw) + dz * cos(h.yaw)) / d < .1) continue; n++;
    hooks.fx('blood', f.x, f.y + 1.6, f.z, dx / d, dz / d); hooks.sfx(f.armor || f.shield ? 'metal' : 'hit'); const wall = f.zone === 'L' || f.zone === 'R' || f.zone === 'climb';
    X.hurtFoe(f, (big ? 52 : 30) * (f.armor ? .65 : f.shield && !big ? .6 : 1), h);
    if (wall && (f.dead || (big && (!f.armor || f.hp < 70)))) { if (!f.dead) X.killFoe(f, h); f.falling = 1; f.vy = 3.4; f.vz = 5.6; f.fallDir = -1; f.y += .3; hooks.say(f, '踢下城牆', 'hot'); h.kicks = (h.kicks || 0) + 1; }
    else if (!f.dead && f.zone !== 'climb') { const k = big ? 1.1 : .35; f.stag = big ? .7 : .35; if (f.zone === 'yard') { f.x += dx / d * k; f.z += dz / d * k; } else f.x += Math.sign(dx || 1) * k; }
  }
  if (n) { G.slow = big ? .14 : .05; G.shakeHit = big ? .25 : .1; }
}
function aimAt(h) { // 自動挑最近、而且城牆沒有擋住的敵人
  const L = G.foes.filter(f => alive(f) && f.z > .6 && f.z < 48).map(f => [hypot(f.x - h.x, f.z - h.z) - (f.team ? 5 : 0) - (f.kind === 'bow' ? 4 : 0), f]).sort((a, b) => a[0] - b[0]).slice(0, 7);
  for (const [, f] of L) for (const part of f.armor || f.shield ? ['head', 'leg'] : ['torso', 'head']) { const a = X.heroAim({ f, part }, 1), s = X.foresee(a); if (s.k === 'foe' && s.part !== 'shield') return { f, part }; } return null;
}

export function step(h, dt) {
  if (G.woodWave !== S.wave || G.day) { G.woodWave = S.wave; G.wood = WOOD; }
  if (!h.lord) { Object.assign(h, { lord: 1, mv: 0, phase: 0, swing: 0, stam: 0, zone: 'yard', gear: 3, look: null }, keep || { x: 0, y: ROOF, z: -3.2, yaw: 0, zone: 'top' }); keep = null; }
  h.t += dt; h.stag = max(0, (h.stag || 0) - dt); h.cool = max(0, h.cool - dt); h.reach = h.cool > 0 ? clamp(sin(h.cool / .42 * PI) * 1.2, 0, 1) : 0;
  keep = { x: h.x, y: h.y, z: h.z, yaw: h.yaw, zone: h.zone };
  if (h.down > 0) { h.down -= dt; h.fall = min(1, (h.fall || 0) + dt * 3); h.mv = 0; h.draw = 0; h.shoot = null; if (h.down <= 0) { h.fall = 0; h.hp = 70; } inp.hit = false; return void pose(h); }
  h.hp = min(100, h.hp + dt * 3); const c = h.can = can(h), press = inp.act || inp.hit, inl = min(1, hypot(inp.x, inp.z)); let busy = null, sp = 5.6;

  // 動作
  if (h.swing) { const w = h.swing; h.swing += dt * 2.5; if (w < .32 && h.swing >= .32) strikeFoes(h); if (h.swing > 1) h.swing = 0; sp *= .45; }
  else if (h.shoot && c.k !== 'shoot') { h.shoot = null; h.draw = 0; }
  if (press && !h.swing && !h.shoot) {
    if (c.k === 'sword') { const f = near(h, 3.2); h.swing = .01; hooks.sfx('sword'); if (f) h.yaw = atan2(f.x - h.x, f.z - h.z); inp.hit = false; }
    else if (c.k === 'push') { busy = 'push'; h.yaw = turn(h.yaw, 0, dt * 14); if (!inl) h.x += (c.l.x - h.x) * min(1, dt * 6); c.l.push += dt * .95; if (c.l.push >= 1) { c.l.gone = 1; c.l.pusher = h; hooks.sfx('wood'); hooks.say(h, '推倒雲梯！', 'hot'); G.shakeHit = .25; h.ladders = (h.ladders || 0) + 1; inp.hit = false; } }
    else if (c.k === 'door') { busy = 'door'; const q = min(dt * 20, G.wood, X.maxDoor() - G.doorHp); G.doorHp += q; G.wood -= q; h.yaw = turn(h.yaw, 0, dt * 14); h.knock = (h.knock || 0) - dt; if (h.knock < 0) { h.knock = .42; hooks.sfx('build'); } }
    else if (c.k === 'stone' && inp.hit) { X.dropStones(); h.yaw = 0; h.push = .5; inp.hit = false; G.murderCd = 9; }
    else if (c.k === 'winch' && inp.hit) { X.togglePort(); h.yaw = 0; h.push = .5; inp.hit = false; }
    else if (c.k === 'shoot' && h.cool <= 0 && !G.day) { const t = aimAt(h); if (t) h.shoot = { ...t, t: 0 }; inp.hit = false; }
  }
  if (c.k !== 'push' && c.k !== 'door' || !inp.act) inp.hit = inp.hit && (h.swing > 0 || !!h.shoot) && c.k !== 'shoot';
  if (h.shoot) {
    const s = h.shoot; s.t += dt; sp *= .5; if (s.f.dead || s.f.z < .5 || s.t > 2.5) { h.shoot = null; h.draw = 0; }
    else { const a = X.heroAim(s, 1); h.yaw = turn(h.yaw, a.yaw, dt * 14); h.pitch += (a.pitch - h.pitch) * min(1, dt * 14); h.draw = min(1, h.draw + dt * 1.9); if (h.draw >= 1 && abs(h.yaw - a.yaw) % (2 * PI) < .12) { h.hold = 0; X.heroRelease(a); h.shoot = null; } }
  }
  h.raise = clamp((h.raise || 0) + (h.shoot || h.cool > 0 ? dt * 8 : -dt * 4), 0, 1); h.push = max(0, (h.push || 0) - dt);
  h.act = h.swing || busy === 'door' || (c.k === 'sword' && near(h, 6)) ? 'melee' : busy === 'push' || h.push ? 'push' : 'bow'; if (busy === 'door') h.work = ((h.work || 0) + dt * 2.4) % 1;
  // 移動
  if (busy) sp = 0; if (h.stag > .2) sp *= .5; const v = sp * inl; h.vx = h.vz = 0;
  if (v > .1) {
    const ux = inp.x / inl, uz = inp.z / inl, go = (dx, dz) => { const f = floorAt(h.x + dx, h.z + dz, h.gy ?? h.y); if (!f) return false; h.x += dx; h.z += dz; h.gy = f[0]; h.zone = f[1]; return true; }, dx = ux * v * dt, dz = uz * v * dt; const ok = go(dx, dz) || (abs(ux) > .2 && go(dx, 0)) || (abs(uz) > .2 && go(0, dz));
    if (!h.shoot && !h.swing) h.yaw = turn(h.yaw, atan2(ux, uz), dt * 13); h.mv = min(1, h.mv + dt * 8); if (ok) { h.phase += dt * v * 2.1; h.vx = ux * v; h.vz = uz * v; }
  } else h.mv = max(0, h.mv - dt * 8);
  const g = floorAt(h.x, h.z, h.gy ?? h.y); if (g) { h.gy = g[0]; h.zone = g[1]; } h.y += ((h.gy ?? h.y) - h.y) * min(1, dt * 18);
  const sw = h.swing; if (busy === 'door') h.swing = h.work; pose(h); h.swing = sw; h.drawSwing = busy === 'door' ? h.work : sw;
}
