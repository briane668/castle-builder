// 糧食：城裡養得起多少人，就是守軍的人數上限。純規則，畫面在 main.js 和 settlers.js。
import { S } from './game.js';
import { using } from './estate.js';
import { lives } from './realm.js';
const { max, round } = Math;
export const GRAIN = 3, GARDEN = 4;
/** 穀倉留糧多養幾個人。磨坊把麥子磨成麵包，多養一半。 */
export const grain = () => using('farm', 'store') ? round(GRAIN * S.up.farm * (S.up.mill ? 1.5 : 1)) : 0;
/** 每一處供得起幾個人：[[名稱, 人數], …]。 */
export const sources = () => [['城裡的存糧', [22, 30, 38, 46, 60][S.stage]], ['穀倉留糧', grain()], ['農婦的菜園', lives('farmer') ? GARDEN : 0], ['民居', 2 * S.up.homes], ['兵舍', S.up.barracks ? 4 : 0], ['外堡', 2 * S.up.barb], ['城下町', 2 * max(0, S.up.ctown - 1)]].filter(a => a[1]);
export const cap = () => sources().reduce((a, b) => a + b[1], 0);
