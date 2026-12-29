// 弓弩的射程：每種弓有自己的有效射程和最遠射程，超過有效射程就越來越沒力、越射越歪。
// 從高處往下射比較遠也比較有力，從低處往高處射相反。純規則，不碰畫面。
import { S } from './game.js';
const { min, max, hypot } = Math;
/** v 是箭速（人物是真人的 1.3 倍大，換算後長弓約每秒 55 公尺，和真的戰弓一樣；弩故意再快一截）；near 以內力道完整，far 是最遠射程，單位都是公尺。 */
export const BOWS = {
  archer: { n: '短弓', v: 60, near: 13, far: 25 }, hunter: { n: '獵弓', v: 64, near: 14, far: 26 }, sniper: { n: '紫杉獵弓', v: 70, near: 21, far: 33 },
  longbow: { n: '長弓', v: 72, near: 21, far: 36 }, royal: { n: '王家長弓', v: 76, near: 25, far: 42 },
  xbow: { n: '弩', v: 88, near: 17, far: 29 }, pavise: { n: '弩', v: 88, near: 17, far: 29 }, bulwark: { n: '鋼弩', v: 94, near: 20, far: 32 }, arbalest: { n: '重弩', v: 102, near: 21, far: 34 }, breaker: { n: '絞盤重弩', v: 110, near: 24, far: 38 },
  foe: { n: '粗製短弓', v: 56, near: 14, far: 26 }, hero: { n: '英雄的弓', v: 80, near: 18, far: 34 },
};
export const bowOf = o => o.hero ? 'hero' : !o.mine ? 'foe' : BOWS[o.cls] ? o.cls : o.kind === 'xbow' ? 'xbow' : 'archer';
const more = k => k === 'hero' ? 2 * (S.heroes?.ranger.gear || 0) : 0;
/** 從高處往下射，每高一公尺多射 0.7；往高處射，每高一公尺少射 0.95。h 是射手比目標高多少。 */
const lift = h => h > 0 ? h * .7 : h * .95;
export const reach = (k, h = 0) => max(7, BOWS[k].far + more(k) + lift(h));
export const near = (k, h) => max(4, BOWS[k].near + more(k) + lift(h) * .7);
/** 水平距離 d、高低差 h 時剩下幾成力道。 */
export function force(k, d, h = 0) {
  const a = near(k, h), b = reach(k, h), q = d <= a ? 1 : max(.2, 1 - .6 * (d - a) / (b - a)); return q * (h > 0 ? 1 + min(.2, h * .02) : 1 - min(.35, -h * .035));
}
/** 準頭誤差的倍率：越遠越歪，往高處射更歪，居高臨下稍微準一點。 */
export const drift = (k, d, h = 0) => (1 + max(0, d - near(k, h)) / (reach(k, h) - near(k, h)) * .8) * (h > 0 ? 1 - min(.2, h * .02) : 1 + min(.5, -h * .05));
/** 射手 o 射不射得到 f。貼在自己牆腳下的人要探出身子才射得到，所以也不行。 */
export const can = (o, f) => { const d = hypot(f.x - o.x, f.z - o.z), h = o.y - f.y; return d <= reach(bowOf(o), h) && h < d * 1.7 + 1.5; };
