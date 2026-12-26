// 糧食：每天早上全城吃一頓。守軍、傷兵和住進來的人每人一份。純規則，畫面在 main.js 和 settlers.js。
import { S, G, save } from './game.js';
import { feed, using } from './estate.js';
import { lives } from './realm.js';
const { max, min, round } = Math;
export const START = 30, GATHER = 12, SACK = 30, DEBT = 25;
/** 每天的進帳：[[名稱, 份數], …]。 */
export const sources = () => [['城外採集', GATHER], ['穀倉留糧', using('farm', 'store') ? round(10 * S.up.farm * (S.up.mill ? 1.5 : 1)) : 0], ['城下町', 10 * S.up.ctown], ['農婦的菜園', lives('farmer') ? 8 : 0]].filter(a => a[1]);
export const income = () => sources().reduce((a, b) => a + b[1], 0);
export const mouths = () => S.men.filter(m => !m.merc).length + S.hurt.length + S.folks.length;
/** 明天早上吃完還剩多少。負的就是不夠吃。 */
export const tomorrow = () => S.food + income() - mouths();
/** 餓肚子：體力少一成五。補到不欠糧就立刻恢復，不會有人因此離開。 */
export const hungry = () => S.food < 0;
export const vigor = () => hungry() ? .85 : 1;
export const fee = () => 30 - 5 * S.up.market;
export function buyFood() { if (!G.day || S.gold < fee()) return false; S.gold -= fee(); S.food += SACK; feed(); save(); return true; }
/** 天亮開飯。回傳戰報要寫的數字。 */
export function dawn() { const got = income(), ate = mouths(); S.food = max(-DEBT, min(999, S.food + got - ate)); return { got, ate, left: S.food }; }
