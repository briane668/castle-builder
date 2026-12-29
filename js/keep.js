// 主塔：每升一階多一層，每層二選一，選定後本局不能換。純規則，不碰畫面。
import { lives } from './realm.js';
import { S, G, lastWave, waveOf, save, load, shoot, aimFrom, hooks } from './game.js';
import { LAY, KEEPF } from './layout.js';
import { lv } from './boon.js';
import { BOWS } from './range.js';
import { woodMax } from './estate.js';
const { hypot, random } = Math;

// ---- 主塔的耐久：被攻破就落敗 ----
export const maxKeep = () => [180, 320, 460, 600, 700][S.stage] + 160 * S.up.kwall;
/** 塔門前擠得下幾個人同時砸門。 */
export const FRONT = 6, DOORZ = () => S.stage ? LAY.keep.front : LAY.keep.z + 4;
/** 破損 0～4，畫面和警示都讀這裡。 */
export const keepLv = () => { if (G.day) return 0; const p = G.keepHp / maxKeep(); return p > .9 ? 0 : p > .65 ? 1 : p > .4 ? 2 : p > .15 ? 3 : 4; };

// ---- 主塔的強化：石門起每升一階多開一級 ----
export const WORKS = ['kwall', 'kloop', 'karm', 'kmail', 'kbell'];
/** 守軍的攻擊、體力、出手速度倍率。 */
export const attack = () => (1 + .1 * S.up.karm) * (1 + .06 * lv('atk')), vigor = () => 1 + .1 * S.up.kmail, haste = () => (G.drumT > G.t ? 1.25 : 1) * (1 + .08 * S.up.kbell) * (1 + .05 * lv('quick')) * (lives('bard') ? 1.06 : 1);
/** 箭孔的位置，每級多兩個。 */
const LOOPS = [[-2.6, 3.6], [2.6, 3.6], [-4.6, 8], [4.6, 8], [-4.3, 12.2], [4.3, 12.2]];
export function garrison() { G.loops = LOOPS.slice(0, 2 * S.up.kloop).map(([x, y], i) => ({ x, y: y - 1.95, z: LAY.keep.front + .4, mine: 1, loop: 1, zone: 'top', kind: 'archer', cd: 1 + i * .5, kills: 0 })); }
/** 塔裡的僕役從箭孔射進了城的敵人。 */
export function loops(dt) {
  for (const o of G.loops) {
    if ((o.cd -= dt) > 0) continue; let b = null, d = 24;
    for (const f of G.foes) if (!f.dead && f.zone !== 'field' && f.zone !== 'climb') { const q = hypot(f.x - o.x, f.z - o.z); if (q < d && f.z > o.z + .6) { d = q; b = f; } }
    if (!b) { o.cd = .4; continue; } o.cd = 2.2 + random() * .6; const a = aimFrom(o, b, 'torso', BOWS.archer.v); a.yaw += (random() - .5) * .05; shoot(o, a, BOWS.archer.v, 26, { bow: 'archer' }); hooks.sfx('bow', o);
  }
}

/** 由下往上。st 是蓋好這一層的階段，rooms 的鍵存在 S.rooms。 */
export const FLOORS = [
  { k: 'base', n: '底層', st: 1, rooms: {
    cellar: { n: '地窖', d: '主塔被攻破、回到開戰前時，地窖裡藏的錢讓你重整旗鼓。每一波限一次，越後面藏得越多。' },
    armory: { n: '軍械庫', d: '之後新來的守軍都有好裝備和訓練，一來就是老兵，打得更準更穩。' } } },
  { k: 'hall', n: '大廳', st: 2, rooms: {
    feast: { n: '宴會廳', d: '每守住一波就設宴。兵額有空時，有四成機會吸引一人免費投奔。' },
    council: { n: '議事廳', d: '斥候回報到這裡。軍情多看後面兩波，能提早安排專長和人手。' } } },
  { k: 'lord', n: '領主房間', st: 3, rooms: {
    chamber: { n: '寢室', d: '英雄養足了精神。倒地後三秒就起身，而且體力全滿。' },
    study: { n: '書房', d: '多任命一位隊長，讓兩位隊長分守兩處，各自掩護身邊的人。' } } },
];
export const freshRooms = () => ({ base: null, hall: null, lord: null });
export const has = r => S.rooms && Object.values(S.rooms).includes(r);
export const openFloors = () => FLOORS.filter(f => f.st <= S.stage && !S.rooms[f.k]);
export function choose(k, r) {
  const f = FLOORS.find(f => f.k === k);
  if (!G.day || !f || f.st > S.stage || S.rooms[k] || !Object.hasOwn(f.rooms, r)) return false;
  S.rooms[k] = r; save(); return true;
}
/** 戰鬥中英雄走進房間能做的事。cd 是幾秒後才能再做，need 是現在用不用得上。 */
export const USES = {
  cellar: { t: '搬出備用木料', cd: 60, need: () => G.wood < woodMax(), go() { G.wood = Math.min(woodMax(), G.wood + woodMax() * .4); } },
  armory: { t: '拿六支重箭', cd: 40, need: h => !(h.heavies > 0), go(h) { h.heavies = 6; } },
  feast: { t: '吃飽喝足', cd: 25, need: h => h.hp < 100, go(h) { h.hp = 100; } },
  council: { t: '擂鼓激勵守軍', cd: 45, need: () => true, go() { G.drumT = G.t + 15; } },
  chamber: { t: '躺下休息', cd: 25, need: h => h.hp < 100, go(h) { h.hp = 100; } },
  study: { t: '翻城防圖調度', cd: 60, need: () => true, go() { G.murderCd = 0; G.bayCd = {}; for (const e of G.eng) e.load = 1; } },
};
/** o 站在哪個房間的家具旁，回傳房間代號。 */
export function useBy(o) { for (let i = 0; i < 3; i++) if (Math.abs(o.y - KEEPF[i]) < .7 && hypot(o.x - 1, o.z + 23.5) < .85) return Object.values(S.rooms)[i] || null; return null; }
export const useLeft = r => Math.max(0, (G.used[r] ?? -1e9) + USES[r].cd - G.t);
export function use(r, h) { if (useLeft(r) > 0 || !USES[r].need(h)) return false; G.used[r] = G.t; USES[r].go(h); hooks.say(h, USES[r].t, 'hot'); hooks.sfx(r === 'council' ? 'horn' : 'build', h); return true; }
/** 地窖這一波能拿出多少錢，已經用過就是 0。 */
export const hoard = () => has('cellar') && S.dug !== S.wave ? 60 + 15 * S.wave : 0;
/** 落敗後回到開戰前，回傳地窖拿出來的錢。 */
export function retry() {
  const lost = G.over; load(); const n = lost ? hoard() : 0;
  if (n) { S.gold += n; S.dug = S.wave; save(); } return n;
}
/** 議事廳多看到的兩波。 */
export const forecast = () => has('council') ? [1, 2].map(i => S.wave + i).filter(n => n < lastWave()).map(n => ({ n, ...waveOf(n) })) : [];
export const FEAST = .4;
/** 英雄倒地幾秒、起身時的體力。 */
export const rest = () => has('chamber') ? { t: 3, hp: 100 } : { t: 6, hp: 70 };
