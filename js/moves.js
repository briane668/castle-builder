// 揮砍的招式。純數學：每一招是幾個關鍵姿勢，pose.js 照它擺身體，trail.js 照它畫刀光。
// 位置以兩肩中間為原點，+z 正面、+x 人物的左手邊，單位公尺。
import { WEAPON, wield } from './weapon.js';
const { sin, PI, hypot, max, min } = Math;
/** 揮砍的節奏（swing 走 0～1）：WIND 蓄滿力，走到 HIT 才碰到人，THRU 帶過去，最後收回。傷害和畫面都用這個時間點。 */
export const HIT = .36, WIND = .2, THRU = .48;
const T = [0, WIND, HIT, THRU, .6, 1];
// 每個關鍵姿勢：h 右手、b 兵器指的方向、t 扭腰（正的是右肩往後拉）、l 前傾、q 蹲低、f 重心往前、s 整個人轉
const K = (h, b, t = 0, l = 0, q = 0, f = 0, s = 0) => ({ h, b, t, l, q, f, s });
const REST = K([-.28, -.3, .28], [-.12, .92, .38]), READY = K([-.2, -.2, .36], [.16, .8, .58], .22, .08, .07, .03), CARRY = K([-.2, -.24, .1], [.02, .86, .5]), LOW = K([-.29, -.46, .13], [-.06, -.5, .86]), GUARD = K([-.37, -.13, .2], [-.13, .95, .28], .24, .03, .025, .02), DRAG = K([-.4, -.42, .2], [-.12, -.42, .9]), RAISE = K([-.44, -.14, .24], [-.3, .9, .3], .2, .05, .04, .02), SHOULDER = K([-.44, -.12, .3], [-.22, .72, -.66]), LEVEL = K([-.22, -.3, .02], [.1, .1, 1], .5, .1, .08, .02);
/** 每一招：蓄力、命中、帶過。two 是左手握在離右手多遠的地方（沒有盾才會雙手握）。side 是把對方打歪的方向。 */
export const MOVES = {
  // 右上往左下斜劈
  slash: { k: [K([-.4, .3, -.2], [-.42, .62, -.66], .85, -.1, .03, -.08, .1), K([-.02, -.08, .56], [.2, .2, .96], -.3, .2, .1, .16, -.1), K([.3, -.5, .26], [.72, -.58, .38], -.95, .34, .14, .2, -.22)], side: 1 },
  // 反手，從左往右橫掃
  back: { k: [K([.32, .06, .16], [.8, .45, -.4], -1, .06, .08, .02, -.2), K([-.04, -.08, .58], [.05, .1, .99], -.05, .16, .1, .18, 0), K([-.58, .06, .14], [-.9, .22, -.36], .85, .08, .06, .2, .3)], side: -1 },
  // 雙手大橫斬，整個人跟著轉過去
  reap: { k: [K([-.46, -.12, -.24], [-.62, .12, -.78], 1.2, .1, .2, -.12, .7), K([-.02, -.2, .56], [-.04, -.02, 1], 0, .24, .2, .24, 0), K([.48, -.1, .1], [.86, .16, -.48], -1.2, .12, .12, .3, -.95)], two: -.17, side: 1 },
  // 高舉過頭，用全身的重量劈下
  smash: { k: [K([-.12, .5, -.14], [.04, .18, -.98], .3, -.28, -.05, -.1), K([-.02, -.12, .56], [.02, .12, .99], -.1, .34, .14, .2), K([.04, -.62, .4], [.06, -.72, .69], -.25, .62, .24, .26)], two: -.17, side: 0 },
  // 整個人往前衝，把劍送到底
  lunge: { k: [K([-.42, -.2, -.34], [.1, .1, .99], 1.1, .1, .2, -.2), K([-.02, -.06, .66], [.02, .04, 1], -.7, .42, .24, .46), K([0, -.04, .7], [.02, .02, 1], -.8, .46, .24, .5)], side: 0 },
  // 單手由上往下砍：斧頭、鐵鎚
  chop: { k: [K([-.32, .42, -.16], [-.12, .5, -.86], .6, -.14, 0, -.04), K([-.04, -.12, .54], [.08, .1, .99], -.3, .24, .08, .12), K([.08, -.5, .38], [.2, -.68, .7], -.55, .4, .14, .16)], side: 0 },
  // 低姿勢往前捅
  stab: { k: [K([-.34, -.26, -.18], [.12, .06, .99], .95, .04, .12, -.1), K([-.02, -.12, .58], [.02, .02, 1], -.55, .26, .16, .32), K([0, -.1, .6], [.02, .02, 1], -.65, .3, .17, .36)], side: 0 },
  // 雙手長槍突刺
  thrust: { k: [K([-.3, -.26, -.26], [.16, .04, .98], .9, .02, .12, -.14), K([-.12, -.2, .34], [.06, .02, 1], -.2, .28, .18, .3), K([-.1, -.18, .4], [.05, .02, 1], -.35, .34, .2, .36)], two: .42, level: 1, side: 0 },
  // 長槍從肩上往下扎：有盾的人單手用
  over: { k: [K([-.36, .22, -.14], [.08, -.06, 1], .8, -.08, .02, -.06), K([-.06, .12, .5], [.06, -.3, .95], -.5, .24, .08, .2), K([-.02, .02, .54], [.06, -.4, .92], -.65, .32, .1, .24)], level: 1, side: 0 },
};
const PARRY = K([-.02, .06, .4], [.94, .3, .14], -.25, -.16, .1, -.1);
const mix = (a, b, u) => a + (b - a) * u, mix3 = (a, b, u) => [mix(a[0], b[0], u), mix(a[1], b[1], u), mix(a[2], b[2], u)], unit = v => { const l = hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const blend = (a, b, u) => ({ h: mix3(a.h, b.h, u), b: unit(mix3(a.b, b.b, u)), t: mix(a.t, b.t, u), l: mix(a.l, b.l, u), q: mix(a.q, b.q, u), f: mix(a.f, b.f, u), s: mix(a.s, b.s, u) });
/** 沒在揮的時候怎麼拿：平常隨手提著，剛打過就擺出架勢，被擋的那一下橫起兵器。人類單手拿劍時，平常劍尖朝前下垂在身側，備戰時舉在右肩旁，不擋在胸前。獸人把斧頭垂在腿邊，要打才舉到肩外；巨漢把大錘扛在肩上。 */
function hold(A) { const one = !A.spear && !A.two && !A.huge && (A.orc || !A.fast), idle = A.spear && !A.shield ? CARRY : A.huge ? SHOULDER : one ? A.orc ? DRAG : LOW : REST; if (!A.poise && !A.parry) return idle; const p = A.poise || 0, base = blend(idle, A.spear ? LEVEL : A.huge ? SHOULDER : one ? A.orc ? RAISE : GUARD : READY, min(1, p * 2)); return A.parry && !A.shield ? blend(base, PARRY, min(1, A.parry * 2)) : base; }
/** A 揮到 w 時的樣子。 */
export function moveAt(A, w = A.swing) {
  const rest = hold(A); if (!w || w >= 1) return rest; if (A.balk && w > HIT) { const M = MOVES[A.move] || MOVES.chop, u = (w - HIT) / (1 - HIT), k = min(1, u * 5); return u < .2 ? blend(M.k[1], M.k[0], .42 * (1 - (1 - k) ** 2)) : blend(blend(M.k[1], M.k[0], .42), rest, (u - .2) / .8); } /* 被擋下：兵器彈回來，不會穿過去 */ const M = MOVES[A.move] || MOVES[A.spear ? A.shield ? 'over' : 'thrust' : 'chop'], [a, b, c] = M.k;
  if (w < WIND) { const u = w / WIND; return blend(rest, a, sin(u * PI / 2)); }
  if (w < HIT) { const u = (w - WIND) / (HIT - WIND); return blend(a, b, u ** 1.7); }
  if (w < THRU) { const u = (w - HIT) / (THRU - HIT); return blend(b, c, 1 - (1 - u) ** 2); }
  if (w < T[4]) return c; const u = (w - T[4]) / (1 - T[4]); return blend(c, rest, u * u * (3 - 2 * u));
}
/** 左手離右手多遠，null 代表單手。 */
export const grip = A => A.shield || !A.swing && !A.spear && !A.two ? null : (MOVES[A.move] || {}).two ?? (A.spear ? .42 : A.two ? -.17 : null);
/** 每種兵器會用的招，輪流出，不會一直重複同一招。 */
const SETS = { spear: ['thrust'], shieldSpear: ['over'], halberd: ['reap', 'smash', 'thrust'], heavy: ['smash', 'slash', 'back'], axe: ['chop', 'slash', 'back', 'smash'], shield: ['chop', 'slash', 'stab'], sword: ['slash', 'back', 'stab', 'chop'], tool: ['chop'], maul: ['smash', 'reap'], twin: ['slash', 'back', 'chop'] };
export function nextMove(A) {
  const w = !A.spear && !A.huge && !A.fast && WEAPON[wield(A)], L = w && w.set ? A.shield ? w.set.filter(k => !['reap', 'smash', 'lunge'].includes(k)) : A.armor && !A.mine ? [...w.set, 'smash'] : w.set : SETS[A.huge ? 'maul' : A.fast ? 'twin' : A.cls === 'halberd' ? 'halberd' : A.cls === 'spear' || A.spear ? A.shield ? 'shieldSpear' : 'spear' : A.mine && A.kind !== 'sword' ? 'tool' : A.shield ? 'shield' : A.armor ? 'heavy' : A.mine ? 'sword' : 'axe'];
  const i = L.indexOf(A.move), n = Math.floor(Math.random() * (L.length - (i >= 0 && L.length > 1 ? 1 : 0))); return A.move = L[i >= 0 && n >= i && L.length > 1 ? n + 1 : n];
}

