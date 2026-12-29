// 弩的上弦動作。純數學：q 從 0 走到 1，姿勢、弩弦、絞盤和聲音都看同一份進度。
const { min, max, PI } = Math;
const lin = (q, a, b) => max(0, min(1, (q - a) / (b - a))), S = (q, a, b) => { const t = lin(q, a, b); return t * t * (3 - 2 * t); };
/** 弩身上的位置（弩的長度單位）：弦放鬆時在 REST，扣在 NUT，踩腳的鐵環在 TOE，弓臂末端離中線 TIP。 */
export const REST = .466, NUT = .16, TOE = .7, TIP = .34, TAIL = -.09;
/** 鋼弩臂太硬，用手拉不動，要絞盤。 */
export const heavy = A => /^(arbalest|breaker|bulwark)$/.test(A.cls || '');
/** 上弦要幾秒，之後還要乘上兵種的快慢。 */
export const LOAD = 3.6;
/**
 * 輕弩：弩頭朝下、腳踩鐵環、蹲下抓弦、用腿站起來把弦拉上弩機。重弩：踩住後套上絞盤，兩手搖到弦扣住。最後都從腰間抽箭放進箭槽。
 * down 弩頭朝下，squat 蹲多低，bend 彎腰，pull 弦拉了多少，grab 手有沒有在弦或絞盤上，turn 絞盤轉角，pick 手伸到箭袋，lay 把箭放進槽，bolt 0 沒箭、1 在手上、2 在槽裡。
 */
export function span(q, big) {
  const up = big ? S(q, .68, .78) : S(q, .56, .7), down = S(q, 0, .12) - up, bolt = q > .95 ? 2 : q > .84 ? 1 : 0, pick = S(q, .74, .84), lay = S(q, .85, .95);
  if (big) { const pull = lin(q, .17, .64); return { down, squat: .22 * down, bend: .34 * down, pull, grab: S(q, .1, .16) - S(q, .65, .7), turn: pull * PI * 8, pick, lay, bolt, crank: q > .1 && q < .7 }; }
  const pull = S(q, .3, .52); return { down, squat: (S(q, .06, .22) - S(q, .3, .54)) * .75 + .25 * down, bend: down * (.5 - .12 * pull), pull, grab: S(q, .12, .24) - S(q, .54, .6), turn: 0, pick, lay, bolt, crank: false };
}
