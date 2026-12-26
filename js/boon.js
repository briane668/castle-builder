// 城主升級：每守住一波，從三張卡挑一張（打倒敵將那一波給四張）。只有好處，沒有代價。純規則，畫面在 main.js。
import { healAll } from './medic.js';
import { S, G, cap, force, enlist, save, lastWave } from './game.js';
const { random, min } = Math;

/** who：hero 城主、men 守軍、loot 當場拿。max 是最多疊幾級，loot 不限次數。ok 不成立就不會抽到。 */
export const BOON = {
  pierce: { n: '貫穿箭', who: 'hero', icon: 'range', max: 2, d: '你的箭射穿敵人，再多打中一人' },
  twin: { n: '連珠箭', who: 'hero', icon: 'bows', max: 2, d: '每次放箭多射一支，傷害六成' },
  whirl: { n: '旋風斬', who: 'hero', icon: 'sword', max: 2, d: '第三劍掃過四周所有方向，打得更遠、更多人' },
  swift: { n: '飛毛腿', who: 'hero', icon: 'boot', max: 3, d: '跑得快 12%' },
  leech: { n: '越戰越勇', who: 'hero', icon: 'hp', max: 3, d: '你每擊倒一人，回復 8 點體力' },
  strong: { n: '神力', who: 'hero', icon: 'push', max: 3, d: '你推雲梯和修門快 35%' },
  skin: { n: '鐵骨', who: 'hero', icon: 'armor', max: 3, d: '你受到的傷害少 15%' },
  atk: { n: '磨刀霍霍', who: 'men', icon: 'dmg', max: 3, d: '全體守軍傷害多 6%' },
  quick: { n: '號令如山', who: 'men', icon: 'speed', max: 3, d: '全體守軍出手快 5%' },
  guard: { n: '盾牆', who: 'men', icon: 'shield', max: 3, d: '全體守軍受到的傷害少 8%' },
  stone: { n: '滾石備齊', who: 'men', icon: 'stone', max: 3, d: '殺人孔的石頭補得快 30%', ok: () => S.up.murder },
  purse: { n: '賞金', who: 'loot', icon: 'trade', max: 3, d: '之後每守住一波多 20 金' },
  gold: { n: '戰利品', who: 'loot', icon: 'coin', d: () => `立刻拿到 ${spoils()} 金`, now: () => { S.gold += spoils(); } },
  vet: { n: '老兵來投', who: 'loot', icon: 'hir', d: '一名老兵免費加入，在內院等你安排', ok: () => force() < cap(), now: () => enlist(['archer', 'sword'][random() * 2 | 0]) },
  drill: { n: '全軍操練', who: 'loot', icon: 'star', d: '每名守軍都多記 2 次擊倒，更快升老兵和晉階', ok: () => S.men.length > 2, now: () => S.men.forEach(m => { m.kills += 2; }) },
  heal: { n: '神醫路過', who: 'loot', icon: 'hurt', d: '休養中的傷兵立刻全部歸隊', ok: () => S.hurt.length, now: () => healAll() },
};
const spoils = () => 60 + S.wave * 15;
export const lv = k => S.boons[k] || 0;
export const level = () => 1 + S.taken;
export const text = k => typeof BOON[k].d === 'function' ? BOON[k].d() : BOON[k].d;
const open = k => { const b = BOON[k]; return (!b.max || lv(k) < b.max) && (!b.ok || b.ok()); };

/** 抽卡：城主、守軍、資源各一張，剩下的隨便抽，不會重複。 */
export function deal() {
  S.offer = []; const n = S.trophy ? 4 : 3; S.trophy = 0; if (S.wave >= lastWave()) return;
  for (const who of ['hero', 'men', 'loot', null]) {
    if (S.offer.length >= n) break; const all = Object.keys(BOON).filter(k => open(k) && !S.offer.includes(k)), L = all.filter(k => BOON[k].who === who), from = L.length ? L : all;
    if (from.length) S.offer.push(from[random() * from.length | 0]);
  }
}
export function take(k) {
  if (!G.day || !S.offer.includes(k)) return false; const b = BOON[k]; S.offer = []; S.taken++;
  if (b.max) S.boons[k] = min(b.max, lv(k) + 1); else if (open(k)) b.now(); G.hero.look = null; save(); return true;
}
