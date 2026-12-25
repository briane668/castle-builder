// 主塔：每升一階多一層，每層二選一，選定後本局不能換。純規則，不碰畫面。
import { S, G, WAVES, waveOf, save, load } from './game.js';

/** 由下往上。st 是蓋好這一層的階段，rooms 的鍵存在 S.rooms。 */
export const FLOORS = [
  { k: 'base', n: '底層', st: 1, rooms: {
    cellar: { n: '地窖', d: '城旗倒下、回到開戰前時，地窖裡藏的錢讓你重整旗鼓。每一波限一次，越後面藏得越多。' },
    armory: { n: '軍械庫', d: '之後新來的守軍都有好裝備和訓練，一來就是老兵，打得更準更穩。' } } },
  { k: 'hall', n: '大廳', st: 2, rooms: {
    feast: { n: '宴會廳', d: '每守住一波就設宴。兵額有空時，有四成機會吸引一人免費投奔。' },
    council: { n: '議事廳', d: '斥候回報到這裡。軍情多看後面兩波，能提早安排專長和人手。' } } },
  { k: 'lord', n: '領主房間', st: 3, rooms: {
    chamber: { n: '寢室', d: '你養足了精神。倒地後三秒就起身，而且體力全滿。' },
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
/** 地窖這一波能拿出多少錢，已經用過就是 0。 */
export const hoard = () => has('cellar') && S.dug !== S.wave ? 60 + 15 * S.wave : 0;
/** 落敗後回到開戰前，回傳地窖拿出來的錢。 */
export function retry() {
  const lost = G.over; load(); const n = lost ? hoard() : 0;
  if (n) { S.gold += n; S.dug = S.wave; save(); } return n;
}
/** 議事廳多看到的兩波。 */
export const forecast = () => has('council') ? [1, 2].map(i => S.wave + i).filter(n => n < WAVES.length).map(n => ({ n, ...waveOf(n) })) : [];
export const FEAST = .4;
/** 城主倒地幾秒、起身時的體力。 */
export const rest = () => has('chamber') ? { t: 3, hp: 100 } : { t: 6, hp: 70 };
