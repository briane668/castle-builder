// 敵將的戰利品：打倒敵將會掉一件，走過去就撿起來換上。純規則，外觀在 people.js。
import { S, G, hooks } from './game.js';
import * as AR from './arms.js';
const { random, hypot, abs } = Math;
/** by 哪一位敵將掉的，arm 是哪一種武器（傷害多 25%，另外改 plus 那幾項），wear 是穿在身上的。hue 是外觀的顏色。 */
export const LOOT = {
  rift: { n: '裂門', by: 'ram', arm: 'hammer', hue: 0xffa27a, d: '戰鎚傷害多 25%，對重甲更痛', plus: { armor: 1.6 } },
  boots: { n: '破門者鐵靴', by: 'ram', wear: 'boots', icon: 'boot', hue: 0x8a5a48, d: '英雄修門快 40%，打梯上的敵人也多痛 40%' },
  climber: { n: '攀城者', by: 'wall', arm: 'axe', hue: 0xc6d0a8, d: '戰斧傷害多 25%，一斧能砍三個人', plus: { many: 3 } },
  mantle: { n: '戰旗披風', by: 'wall', wear: 'cape', icon: 'wave', hue: 0x8c1f24, d: '英雄跑得快 12%' },
  hawk: { n: '鷹眼', by: 'eye', arm: 'bow', hue: 0x3f5fa8, d: '弓的傷害多 25%，每箭多射穿一人' },
  quiver: { n: '鷹羽箭袋', by: 'eye', wear: 'quiver', icon: 'range', hue: 0x7fa0e8, d: '英雄拉弓快 20%' },
  count: { n: '鐵伯爵之劍', by: 'iron', arm: 'great', hue: 0x8f98b4, d: '大劍傷害多 25%，搆得更遠', plus: { reach: 3.7 } },
  plates: { n: '黑鐵護肩', by: 'iron', wear: 'plates', icon: 'armor', hue: 0x3a3d46, d: '英雄受到的傷害少 15%' },
};
export const has = k => S.loot.includes(k);
/** 這種武器的名器，沒有就是 undefined。 */
export const relic = arm => S.loot.map(k => LOOT[k]).find(o => o.arm === arm);
export const iconOf = k => LOOT[k].arm ? AR.ARMS[LOOT[k].arm].icon : LOOT[k].icon;
/** 敵將倒下的地方掉一件還沒有的。 */
export function drop(f) {
  const L = Object.keys(LOOT).filter(k => !has(k) && !G.loot.some(o => o.k === k)), mine = L.filter(k => LOOT[k].by === f.boss.k), k = (mine.length ? mine : L)[random() * (mine.length || L.length) | 0]; if (!k) return null;
  G.loot.push({ k, x: f.x, y: f.zone === 'climb' || f.zone === 'field' ? 0 : f.y, z: f.zone === 'climb' ? f.z + 1.6 : f.z, t: 0 }); return k;
}
/** 收下並馬上換上。 */
export function take(k) { if (has(k)) return false; S.loot.push(k); const o = LOOT[k]; if (o.arm && o.arm !== 'bow') { if (!AR.own(o.arm)) S.arms.own.push(o.arm); AR.hold(o.arm); } for (const h of G.heroes || []) h.look = null; return true; }
export function step(dt) {
  G.loot = G.loot.filter(o => {
    const was = o.t; o.t += dt; if ((was * 1.5 | 0) !== (o.t * 1.5 | 0)) hooks.fx('spark', o.x, o.y + .9, o.z); const h = o.t < .8 ? null : G.heroes.find(h => !(h.down > 0) && hypot(h.x - o.x, h.z - o.z) < 1.5 && abs(h.y - o.y) < 1.5); if (!h) return true;
    take(o.k); const q = LOOT[o.k]; hooks.alert(`撿到「${q.n}」・${q.d}`); hooks.say(h, q.n, 'hot'); hooks.sfx('victory'); for (let i = 0; i < 4; i++) hooks.fx('spark', h.x, h.y + 1 + i * .4, h.z); return false;
  });
}
/** 天亮：掉在城外的由守軍撿回來，不會白打。 */
export function gather() { const L = G.loot.map(o => o.k); L.forEach(take); G.loot = []; return L; }
