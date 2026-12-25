// 各處共用的小工具，純數學。
const { random, PI } = Math;
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
/** 正負 v 之間的亂數。 */
export const r2 = v => (random() - .5) * 2 * v;
/** 從角度 a 轉向 b，最多轉 k，走近的那一邊。 */
export const turn = (a, b, k) => { let d = (b - a) % (2 * PI); if (d > PI) d -= 2 * PI; if (d < -PI) d += 2 * PI; return a + clamp(d, -k, k); };
