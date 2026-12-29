// 人物骨架。繪製和命中共用這一副，純數學、不依賴 Three.js。
// 局部座標：+z 是正面，+x 是人物的左手邊，單位公尺（之後乘 SCALE）。
import { span, heavy, REST, NUT, TAIL } from './span.js';
import { moveAt, grip, HIT, WIND, THRU, MOVES } from './moves.js';
export { HIT };
export const SCALE = 1.3;
// 關節編號：0 骨盆 1 頸 2 頭 3/4 肩 5/6 肘 7/8 手 9/10 髖 11/12 膝 13/14 腳，成對的先左後右
export const PARTS = [ // 名稱、骨頭起訖、半徑
  ['head', 2, 2, .122], ['torso', 0, 1, .2], ['arm', 3, 5, .075], ['arm', 4, 6, .075], ['arm', 5, 7, .065], ['arm', 6, 8, .065],
  ['leg', 9, 11, .1], ['leg', 10, 12, .1], ['leg', 11, 13, .08], ['leg', 12, 14, .08]];
const { sin, cos, max } = Math, mix = (a, b, t) => a + (b - a) * t, L = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

function ik(a, b, l, px, py, pz) { // 兩段等長的關節，彎向 (px,py,pz)
  let dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], d = Math.hypot(dx, dy, dz) || .001;
  if (d > l * 1.98) { const k = l * 1.98 / d; b[0] = a[0] + dx * k; b[1] = a[1] + dy * k; b[2] = a[2] + dz * k; dx *= k; dy *= k; dz *= k; d = l * 1.98; }
  const h = Math.sqrt(Math.max(0, l * l - d * d / 4)), t = (px * dx + py * dy + pz * dz) / (d * d);
  px -= dx * t; py -= dy * t; pz -= dz * t; const n = Math.hypot(px, py, pz) || 1;
  return [a[0] + dx / 2 + px / n * h, a[1] + dy / 2 + py / n * h, a[2] + dz / 2 + pz / n * h];
}

/** 四隻腳的座狼用同一副關節：手是前腳，腳是後腳，所以命中、傷口、倒地物理都共用。 */
function hound(A) {
  const Q = SCALE * (A.size || 1), mv = A.mv || 0, ph = (A.phase || 0) * 1.25, st = A.stag || 0, w = A.swing || 0, bite = w ? Math.sin(Math.PI * Math.min(1, w * 1.15)) : 0, br = Math.sin((A.t || 0) * 2.2 + (A.seed || 0) * 9) * .01, hop = Math.sin(ph) * .06 * mv, oh = A.ouch || 0;
  const py = .7 + hop - st * .06, ny = .74 - hop + bite * .1 + br, z0 = bite * .26 - st * .12, hy = .72 + .06 * (1 - mv) + br * 2 + bite * .16 - oh * .14, side = (A.jolt || 0) * Math.min(1, st * 2.5) * .16;
  const pel = [0, py, -.44], neck = [side * .5, ny, .34 + z0], head = [side + (mv ? 0 : Math.sin((A.t || 0) * .9 + (A.seed || 0) * 20) * .07), hy, .66 + z0 * 1.5];
  const paw = (x, z, p, lift) => [x, .05 + Math.max(0, Math.cos(p)) * .2 * mv + lift, z + Math.sin(p) * .36 * mv];
  const shL = [.12, ny - .06, .3 + z0], shR = [-.12, ny - .06, .3 + z0], hiL = [.1, py - .03, -.42], hiR = [-.1, py - .03, -.42];
  const haL = paw(.13, .34 + bite * .3, ph, bite * .26), haR = paw(-.13, .32 + bite * .26, ph + .55, bite * .2), foL = paw(.12, -.5, ph + 2.7, 0), foR = paw(-.12, -.48, ph + 3.2, 0);
  const pts = [pel, neck, head, shL, shR, ik(shL, haL, .35, 0, 0, -1), ik(shR, haR, .35, 0, 0, -1), haL, haR, hiL, hiR, ik(hiL, foL, .36, 0, 0, 1), ik(hiR, foR, .36, 0, 0, 1), foL, foR], j = A.j || (A.j = new Float32Array(45)), f = (A.fall || 0) * Math.PI / 2, sf = Math.sin(f), cf = Math.cos(f), sy = Math.sin(A.yaw), cy = Math.cos(A.yaw), tb = A.tumble || 0;
  pts.forEach(([x, y, z], i) => { if (f) { const x0 = x; x = x * cf + y * sf; y = Math.max(.06, y * cf - x0 * sf + .14 * sf); } if (tb) { const y0 = y - .5; y = .5 + y0 * Math.cos(tb) - z * Math.sin(tb); z = z * Math.cos(tb) + y0 * Math.sin(tb); } j[i * 3] = A.x + (x * cy + z * sy) * Q; j[i * 3 + 1] = A.y + y * Q; j[i * 3 + 2] = A.z + (-x * sy + z * cy) * Q; });
  return j;
}
/** 梯級的間距（公尺）。梯子的模型和爬的人都照這個數字。 */
export const RUNG = .5;
const STAY = .6, ease = t => t * t * (3 - 2 * t);
/**
 * 爬梯時一隻手或腳抓著的那一級，離自己腳底多高（公尺）。手腳踩住就不動，等身體上去了才換到更高的一級；
 * hi 是踩住那一刻離腳底多高，half 是左右錯開的半步。回傳 [高度, 正在換的程度 0～1]。
 */
export function rung(A, hi, half) {
  const sp = A.rung || RUNG, q = A.size || 1, step = q < .85 ? 1 : 2, h = A.y / sp + hi * q / sp + half * step, v = h / step, n = Math.floor(v), f = v - n;
  let e = f < STAY ? 0 : ease((f - STAY) / (1 - STAY)); e = mix(e, e < .5 ? 0 : 1, A.cling || 0); // 停下來就把手腳放回梯級上
  const y = (n + e - half) * step * sp, top = A.rungs ? A.rungs * sp : 1e9; return [Math.min(top, Math.max(0, y)) - A.y, y >= top || y <= 0 ? 0 : Math.sin(Math.PI * e)];
}
/** 獸人弓著背。 */
const HUNCH = .23;
const still0 = mv => 1 - mv * .8;
/** 依 A 的動作欄位算出世界座標關節，寫入 A.j（45 個數）。 */
const pulse = (t,mid,end) => Math.max(0,Math.min(t/mid,(end-t)/(end-mid)));
export function pose(A) {
  if (A.rag) return A.j; // 倒下的人交給 react.js 的關節物理
  if (A.beast) return hound(A);
  const Q = SCALE * (A.size || 1), mv = A.mv || 0, ph = A.phase || 0, act = A.act, fall = A.fall || 0, st = A.stag || 0;
  const wind = act === 'xbow' && A.wind && !fall ? span(A.wind, heavy(A)) : null, knee = A.knee || 0, c = max(A.crouch || 0, wind ? wind.squat : 0), sit = act === 'sit', climb = act === 'climb';
  let lean = (A.orc ? HUNCH : 0) + (A.lean || 0) + mv * .08 - st * .35 * (A.stagDir || 1) + c * .35 + knee * .3, tw = (A.jolt || 0) * Math.min(1, st * 2.5);
  const oh = fall || sit ? 0 : A.ouch || 0, reel = oh > .85 ? (1 - oh) / .15 : oh / .85, ow = reel * reel * (3 - 2 * reel), od = A.stagDir || 1, op = A.ouchAt; // 中箭：一瞬間仰過去，再慢慢站直
  lean -= ow * od * (op === 'head' ? .42 : op === 'leg' ? -.3 : .58) * (A.armor ? .55 : 1); if (op === 'arm') tw += ow * (A.jolt > 0 ? 1 : -1) * .9;
  const M = act === 'melee' ? moveAt(A, fall ? 0 : A.swing) : null, still = 1 - mv * .7, lz = M ? M.f * still : 0, squat = M ? M.q : 0; if (M) { tw += M.t; lean += M.l; }
  // 舉盾蓄力、送矛、收勢都跟著同一個命中時間，受擊或倒地時讓位給物理反應。
  const attack = M && A.mine && A.kind === 'sword' && !fall && !st ? A.swing || 0 : 0;
  const brace = attack ? pulse(attack,WIND,HIT) : 0, thrust = attack && A.spear ? pulse(attack,HIT,.7) : 0;
  if (attack) lean += .085*thrust - .075*brace;
  const onLad = (climb || A.perch) && !fall && !A.team, slope = onLad ? A.slope || 0 : 0, off = (A.away ?? .34) / Q, lads = onLad ? [rung(A, .56, 0), rung(A, .56, .5), rung(A, 2.3, .5), rung(A, 2.3, 0)] : null; // 左腳、右腳、左手、右手
  if (climb && lads) { lean = Math.atan(slope) + .1 - ow * .3; tw += (lads[2][0] - lads[3][0]) * .3; } else if (lads) lean += Math.atan(slope) * .6 - .05;
  const limp = A.limp ? Math.max(0, Math.sin(ph)) * .1 : 0, breath = Math.sin((A.t || 0) * 1.7 + (A.seed || 0) * 9) * .006;
  if (wind) lean += wind.bend; if (act === 'push') lean += .4; if (act === 'drag') lean += .62; if (act === 'tend') lean += .25;
  const aim = act === 'bow' ? A.raise || 0 : 0;
  if (aim) tw = 1.3 * aim; // 側身對著目標
  const hold = act === 'xbow' ? A.raise || 0 : 0; if (hold) tw += .5 * hold;
  const man = !A.orc, guard = M && !A.dead ? Math.min(1, (A.poise || 0) * 2) * (1 - mv) : 0; // 備戰時左腳在前。人類站直；獸人弓背、兩腳張開、膝蓋朝外
  const lz2 = climb && lads ? .8 * slope - .04 : 0, sway = climb && lads ? (lads[1][1] - lads[0][1]) * .045 : 0, pel = [sway, climb && lads ? .84 + (lads[0][1] + lads[1][1]) * .035 : sit ? .5 : .93 - .042*brace - .032*thrust - c * .36 - limp - knee * .4 - ow * .1 - squat + Math.abs(Math.cos(ph)) * .025 * mv - (man ? (Math.sin(ph) ** 2 * .045 + .015) * mv + aim * .03 + hold * .02 : 0), lz + lz2], sl = Math.sin(lean), cl = Math.cos(lean);
  const at = (h, z = 0) => [sway * (1 - h), pel[1] + h * cl - z * sl, h * sl + z * cl + lz + lz2], neck = at(.5 + breath), head = at(.7 + breath, (A.orc ? .115 : .03) - ow * od * (op === 'head' ? .17 : -.07));
  const sc = at(.44 + breath), width = .2 * (A.build || 1), sx = Math.cos(tw) * width, sz = Math.sin(tw) * width, shL = [sx, sc[1], sc[2] + sz], shR = [-sx, sc[1], sc[2] - sz];
  const s = Math.sin(ph), k = Math.cos(ph), sp = aim * .2 + hold * .12 + guard * .13, reach = man ? .31 : .34, wide = man ? .11 : .11 + .065 * (1 - mv * .5) * (A.build || 1);
  let foL = [wide + sp * .2, .06 + Math.max(0, k) * .15 * mv, s * reach * mv + sp], foR = [-wide - sp * .2, .06 + Math.max(0, -k) * .15 * mv, -s * reach * mv - sp];
  if (M && lz) { const lead = M.f * still * 1.7, back = -M.f * still * .8, q = (MOVES[A.move] || {}).side < 0 && A.swing; foL[2] += q ? back : lead; foR[2] += q ? lead : back; foL[0] += Math.abs(lz) * .25; foR[0] -= Math.abs(lz) * .25; } // 踏步：重心和前腳一起往前
  if (ow && !climb && !A.perch && !A.team && od > 0) { const q = still0(mv) * ow; foR[2] -= .3 * q; foR[1] += .06 * q * (1 - reel); foL[2] += .06 * q; } // 被打得往後踩一步撐住
  if (attack) {
    foL[2] += .115*thrust*still;
    foR[0] -= .055*brace*still;
    foR[1] += .042*thrust*still;
  }
  if (knee) { foL = L(foL, [.14, .06, .3], knee); foR = L(foR, [-.12, .08, -.4], knee); }
  if (sit) { foL = [.12, .06, .45]; foR = [-.12, .06, .4]; }
  if (wind) { foL = L(foL, [.19, .06, -.06], wind.down); foR = L(foR, [-.05, .07, .33], wind.down); } // 右腳踩住弩頭的鐵環
  const hang = (l, x, back) => { const y = l[0] / Q; return [x, y, off + y * slope - back - l[1] * .1]; }; // 梯面上那一級的位置，換手換腳時離開梯子一點
  if (lads) { foL = hang(lads[0], .12, .05); foR = hang(lads[1], -.12, .05); foL[1] += .09; foR[1] += .09; }
  let haL = [.27, pel[1] + .03, .06 - s * .24 * mv], haR = [-.27, pel[1] + .03, .06 + s * .24 * mv], poleL = [.4, -.3, -1], poleR = [-.4, -.3, -1];
  if (!man) { const w = .17 + .19 * (A.build || 1); haL = [w, pel[1] + .02, lz + .2 - s * .22 * mv]; haR = [-w, pel[1] + .02, lz + .2 + s * .22 * mv]; poleL = [.9, 0, -.8]; poleR = [-.9, 0, -.8]; } // 獸人的手垂在身前兩側，手肘往外張
  if (act === 'bow') {
    const p = A.pitch || 0, d = [0, Math.sin(p), Math.cos(p)], dr = A.draw || 0, r = A.raise || 0;
    const up = [shL[0] - .19, shL[1] + .13 + d[1] * .5, shL[2] + d[2] * .5]; // 箭從臉旁過，不能穿過胸口
    haL = L([.24, pel[1] + .1, .26], up, r);
    const b = .17 + .45 * dr, str = [haL[0] - .02, haL[1] - d[1] * b, haL[2] - d[2] * b], q = A.reach || 0;
    haR = L(str, [-.2, sc[1] + .1, sc[2] - .2], q); if (!r && !q) haR = L(haR, [-.27, pel[1], .06 + s * .2 * mv], 1);
    if (A.st === 'follow' && A.mine && !fall) {
      const follow = Math.min(1,Math.max(0,(A.tm || 0)/.32));
      haR = L(haR,[-.21,sc[1]+.085,sc[2]-.19],follow);
    }
    poleR = [-.6, .22, -.8]; poleL = [.5, -1, 0]; // 拉弦的手停在下巴旁，手肘往後往外，和肩膀差不多高
  } else if (act === 'xbow') {
    const r = A.raise || 0, p = A.pitch || 0;
    haR = L([-.12, pel[1] + .16, .22], [-.13, shR[1] + .07, sc[2] + .16], r); haL = L([.08, pel[1] + .2, .42], [-.11, shR[1] + .05 + Math.sin(p) * .3, sc[2] + .46], r);
    if (wind) { // 弩的位置 o 和指的方向 d 先定，手再去找弦、絞盤和箭
      const w = wind, o = L([-.1, pel[1] + .2, .24], [.02, .76, .34], w.down), a = mix(-.3, -1.5, w.down), d = [0, sin(a), cos(a)], on = z => [o[0], o[1] + d[1] * z, o[2] + d[2] * z], h = w.crank ? on(TAIL) : on(mix(REST, NUT, w.pull)), k = w.crank ? .11 : 0, cy = -sin(w.turn) * k, cz = cos(w.turn) * k, wide = w.crank ? .17 : .08;
      haL = L(on(.3), [h[0] + wide, h[1] + cz, h[2] + cy], w.grab); haR = L(L(L(on(0), [-.25, pel[1] + .04, -.02], w.pick), on(.3), w.lay), [h[0] - wide, h[1] - cz, h[2] - cy], w.grab); if (w.lay > .99) haR = L(haR, on(0), 1);
      const y = Math.sin(A.yaw), z = Math.cos(A.yaw), W = p => [p[0] * z + p[2] * y, p[1], -p[0] * y + p[2] * z]; A.stock = [...W(o).map((v, i) => [A.x, A.y, A.z][i] + v * Q), ...W(d)];
    }
  } else if (act === 'melee') {
    haR = [M.h[0], sc[1] + M.h[1], sc[2] + M.h[2]]; const two = grip(A); if (two !== null) haL = [haR[0] + M.b[0] * two, haR[1] + M.b[1] * two, haR[2] + M.b[2] * two];
  } else if (act === 'carry') { haL = [.24, sc[1] + .16, .1]; haR = [-.24, sc[1] + .16, .1]; }
  else if (act === 'push') { haL = [.17, sc[1] - .12, sc[2] + .42]; haR = [-.17, sc[1] - .12, sc[2] + .42]; }
  else if (act === 'drag') { haL = [.17, .52, .5]; haR = [-.17, .52, .5]; }
  else if (act === 'tend') { const q = (A.t || 0) * 5; haL = [.13, .42 + sin(q) * .05, .5]; haR = [-.1 + cos(q) * .08, .45 + cos(q) * .07, .48 + sin(q) * .05]; }
  else if (act === 'drum') { const q = Math.sin((A.t || 0) * 8.8), u = A.mv ? .3 : 1; haL = [.17, pel[1] + .24 + Math.max(0, q) * .34 * u, .4]; haR = [-.17, pel[1] + .24 + Math.max(0, -q) * .34 * u, .4]; }
  else if (climb && lads) { haL = hang(lads[2], .16, 0); haR = hang(lads[3], -.16, 0); poleL = [.75, -.8, -.5]; poleR = [-.75, -.8, -.5]; }
  else if (sit) { haL = [.17, .86, .4]; haR = [-.17, .86, .38]; }
  if (A.roar > 0 && !A.swing && !A.stag && !A.team && act === 'melee' && !fall) {
    const lift = Math.sin(A.roar * Math.PI / .75);
    haR = L(haR, [-.42, sc[1] + .49, .08], lift);
    head[2] -= lift * .07;
  }
  if (ow && !climb && !A.team) { // 手臂甩開，接著按住傷口
    const late = oh < .6 ? (.6 - oh) / .6 * ow * 1.6 : 0, wound = op === 'head' ? [-.06, head[1], head[2] + .13] : op === 'leg' ? [.1, pel[1] - .3, .2] : [.04, sc[1] - .16, sc[2] + .17];
    haR = L(haR, [-.52, sc[1] + .16, sc[2] - .12], ow * .75); if (!A.shield) haL = L(L(haL, [.52, sc[1] + .2, sc[2] - .1], ow * .8), wound, Math.min(1, late));
  }
  if (knee && !A.shield && act !== 'tend') haL = L(haL, [.13, .55, .3], knee); // 一手撐著腿
  if (A.perch && !fall) { haL = hang(lads ? lads[2] : [1.6, 0], .16, 0); poleL = [.7, -.7, -.5]; } // 掛在梯上：一手抓著梯子，一手打
  if (A.shield && !climb && !A.perch && act !== 'carry' && act !== 'push' && act !== 'drag' && act !== 'tend') { const u = Math.min(1.25, (A.guard || 0) + (A.parry || 0) * 1.1); haL = L([.27, sc[1] - .3, .22], [.12, sc[1] - .06 + (A.pitchUp || 0) * .1, .38], u);
    if (attack) {
      const sweep = pulse(attack,THRU,.94);
      haL[1] += .12*brace - .035*sweep;
      haL[0] += .095*sweep;
      haL[2] += .075*brace;
    }
  }
  if (A.cheer && !fall) haR=L(haR,[-.34,sc[1]+.57,sc[2]+.12],A.cheer);
  if (A.salute && !fall) {
    haR=L(haR,[.08,sc[1]-.055,sc[2]+.2],A.salute);
    poleR=[-.65,-.48,0];
  }
  if (A.meal) haR=L(haR,[-.04,head[1]-.09,head[2]+.19],A.meal);
  if (act === 'lie') { const b = .05 * sin((A.t || 0) * 1.6); haL = [.16, 1.12, .2 + b]; haR = [-.3, .82, .08]; foL = [.13, .06, .04]; foR = [-.15, A.seed > .5 ? .2 : .06, .02]; }
  else if (fall) { const f = fall; haL = L(haL, [.5, sc[1] + .22, .1], f * .8); haR = L(haR, [-.42, sc[1] - .1, .16], f * .8); foL = L(foL, [.24, .1, .05], f); foR = L(foR, [-.13, .16, .12], f); }
  const hiL = [.1 + sway, pel[1], lz + lz2], hiR = [-.1 + sway, pel[1], lz + lz2], out = man ? .3 : .5, kn = s => sit ? [0, 1, .3] : lads ? [s * .5, .35, .8] : [s * out, .1, 1], leg = man ? .44 : .45; // 膝蓋跟著腳尖微微朝外
  const elL = ik(shL, haL, .29, ...poleL), elR = ik(shR, haR, .29, ...poleR), knL = ik(hiL, foL, leg, ...kn(1)), knR = ik(hiR, foR, leg, ...kn(-1));
  const pts = [pel, neck, head, shL, shR, elL, elR, haL, haR, hiL, hiR, knL, knR, foL, foR], j = A.j || (A.j = new Float32Array(45));
  const a = fall * Math.PI / 2, fd = A.fallDir || 1, sa = Math.sin(a), ca = Math.cos(a), spin = M ? M.s : 0, sy = Math.sin(A.yaw + spin), cy = Math.cos(A.yaw + spin), tb = A.tumble || 0, st2 = Math.sin(tb), ct2 = Math.cos(tb);
  for (let i = 0; i < 15; i++) {
    let [x, y, z] = pts[i];
    if (fall) { const y0 = y; y = y0 * ca + Math.abs(z) * sa * .5 + .1 * fall; z = z * ca + fd * y0 * sa; }
    if (tb) { const y0 = y - .9; y = .9 + y0 * ct2 - z * st2; z = z * ct2 + y0 * st2; }
    j[i * 3] = A.x + (x * cy + z * sy) * Q; j[i * 3 + 1] = A.y + y * Q; j[i * 3 + 2] = A.z + (-x * sy + z * cy) * Q;
  }
  if (M) { // 兵器指的方向和刃口的方向，畫的時候直接用
    const b = M.b, B = A.blade || (A.blade = new Float32Array(6)), n = A.swing ? moveAt(A, Math.min(.99, A.swing + .03)) : null, e = n ? [n.b[0] - b[0] + (n.h[0] - M.h[0]), n.b[1] - b[1] + (n.h[1] - M.h[1]), n.b[2] - b[2] + (n.h[2] - M.h[2])] : [0, -.3, 1]; if (Math.hypot(...e) < .02) e[1] = -1;
    B[0] = b[0] * cy + b[2] * sy; B[1] = b[1]; B[2] = -b[0] * sy + b[2] * cy; B[3] = e[0] * cy + e[2] * sy; B[4] = e[1]; B[5] = -e[0] * sy + e[2] * cy;
  }
  return j;
}

/** 揮到 w 時，兵器上離手 r 的那一點在世界的哪裡。畫刀光用。 */
export function tip(A, w, r) {
  const M = moveAt(A, w), lz = M.f * (1 - (A.mv || 0) * .7), l = (A.orc ? HUNCH : 0) + (A.lean || 0) + M.l, y = .93 - M.q + .44 * Math.cos(l) + M.h[1] + M.b[1] * r, z = .44 * Math.sin(l) + lz + M.h[2] + M.b[2] * r, x = M.h[0] + M.b[0] * r, a = A.yaw + M.s, s = Math.sin(a), c = Math.cos(a), Q = SCALE * (A.size || 1);
  return [A.x + (x * c + z * s) * Q, A.y + y * Q, A.z + (-x * s + z * c) * Q];
}
/** 兩線段最短距離，回傳 [距離平方, 第一段參數, 第二段參數]。 */
function segSeg(px, py, pz, qx, qy, qz, ax, ay, az, bx, by, bz) {
  const ux = qx - px, uy = qy - py, uz = qz - pz, vx = bx - ax, vy = by - ay, vz = bz - az, wx = px - ax, wy = py - ay, wz = pz - az;
  const a = ux * ux + uy * uy + uz * uz, b = ux * vx + uy * vy + uz * vz, c = vx * vx + vy * vy + vz * vz, d = ux * wx + uy * wy + uz * wz, e = vx * wx + vy * wy + vz * wz, D = a * c - b * b;
  const cl = v => v < 0 ? 0 : v > 1 ? 1 : v;
  let s = D > 1e-7 ? cl((b * e - c * d) / D) : 0, t = c > 1e-7 ? cl((b * s + e) / c) : 0; s = a > 1e-7 ? cl((b * t - d) / a) : 0;
  const x = wx + ux * s - vx * t, y = wy + uy * s - vy * t, z = wz + uz * s - vz * t;
  return [x * x + y * y + z * z, s, t];
}

/** 盾面：中心在左手前方，法線朝人物正面。 */
export function shieldOf(A) {
  const s = Math.sin(A.yaw), c = Math.cos(A.yaw), h = 21; return { x: A.j[h] + s * .1, y: A.j[h + 1] - .05, z: A.j[h + 2] + c * .1, nx: s, nz: c, r: .56 };
}

/** 線段 p→q 打到 A 的哪裡；pad 會放寬半徑（準星用）。 */
export function hitActor(A, px, py, pz, qx, qy, qz, pad = 0) {
  const Q = SCALE * (A.size || 1), cx = A.x, cy = A.y + 1.2 * (A.size || 1), cz = A.z, r = segSeg(px, py, pz, qx, qy, qz, cx, cy, cz, cx, cy, cz); if (r[0] > (2.3 * (A.size || 1) + pad) ** 2) return null;
  let best = null; const j = A.j;
  if (A.shield && !A.dead && A.zone !== 'climb') { // 爬梯時盾牌揹在背上
    const s = shieldOf(A), d0 = (px - s.x) * s.nx + (pz - s.z) * s.nz, d1 = (qx - s.x) * s.nx + (qz - s.z) * s.nz;
    if (d0 > 0 && d1 <= 0) { const t = d0 / (d0 - d1), x = px + (qx - px) * t - s.x, y = py + (qy - py) * t - s.y, z = pz + (qz - pz) * t - s.z; if (Math.hypot(x, z) < s.r * .78 && Math.abs(y) < s.r * 1.15) best = { part: 'shield', bone: -1, s: t, t: 0, d: 0 }; }
  }
  for (let i = 0; i < PARTS.length; i++) {
    const [part, a, b, rad] = PARTS[i], A3 = a * 3, B3 = b * 3, R = rad * Q + pad, h = segSeg(px, py, pz, qx, qy, qz, j[A3], j[A3 + 1], j[A3 + 2], j[B3], j[B3 + 1], j[B3 + 2]);
    if (h[0] < R * R) { const d = Math.sqrt(h[0]) - rad * Q; if (!best || (pad ? d < best.d - .01 : h[1] < best.s)) best = { part, bone: i, s: h[1], t: h[2], d }; }
  }
  return best;
}
