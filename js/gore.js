// 斷肢、腰斬、爆頭：決定死掉的敵人從哪裡斷開，斷下來的部位各自用關節物理飛出去。純規則，不碰畫面。
import { G, hooks, solid } from './game.js';
import { ragdoll, tie, floorY } from './react.js';
import { PARTS } from './pose.js';
import { MOVES } from './moves.js';
import { r2 } from './util.js';
const { random, max, hypot } = Math, MAX = 160, KEEP = 2400, { sin, cos, atan2, abs, min } = Math;
/** 每種斷法：piece 是斷下來的關節，lose 是身體少掉的關節，at 是斷口，from 指向斷口外側的參考點。 */
export const CUTS = {
  head: { piece: [1, 2], lose: [2], at: 1, from: 0 }, pop: { lose: [2], at: 1, from: 0 },
  armL: { piece: [3, 5, 7], lose: [5, 7], at: 3, from: 4 }, armR: { piece: [4, 6, 8], lose: [6, 8], at: 4, from: 3 },
  legL: { piece: [9, 11, 13], lose: [11, 13], at: 9, from: 1 }, legR: { piece: [10, 12, 14], lose: [12, 14], at: 10, from: 1 },
  half: { piece: [0, 9, 10, 11, 12, 13, 14], lose: [9, 10, 11, 12, 13, 14], at: 0, from: 1 },
};
const pick = L => L[random() * L.length | 0], limb = () => pick(['armL', 'armR', 'armL', 'armR', 'legL', 'legR']);
/** 刀砍死的：heavy 0 普通士兵、1 英雄的快劍、2 重擊或戟。回傳斷法，可能沒斷。 */
export function slash(f, heavy, dx, dz, arm) {
  const r = random(); let c = null; const by = arm === 'mace' ? r < .2 ? ['pop'] : 0 : arm === 'hammer' ? r < (heavy > 1 ? .7 : .45) ? ['pop'] : 0 : arm === 'axe' ? r < .4 ? ['head'] : r < .8 ? [limb(), ...heavy > 1 ? [limb()] : []] : ['half'] : arm === 'great' ? r < (heavy > 1 ? .9 : .6) ? ['half'] : ['head'] : null; if (by !== null) return by && sever(f, [...new Set(by)], dx, dz, 1.4); // 鎚頭砸爆頭、斧頭卸手腳、大劍腰斬
  if (heavy > 1) c = r < .7 ? ['half'] : r < .85 ? ['head', limb()] : ['head']; else if (heavy) c = r < .38 ? ['head'] : r < .78 ? [limb()] : r < .93 ? ['half'] : null; else c = r < .2 ? ['head'] : r < .5 ? [limb()] : r < .56 ? ['half'] : null;
  return c && sever(f, c, dx, dz, heavy > 1 ? 1.3 : 1);
}
/** 被巨石、弩砲轟到：炸成好幾塊。 */
export function burst(f, dx, dz, k = 1.4) { if (!f.rag) for (const g of [1, 1, 1, 2, 5, 6, 11, 12]) if (random() < .7) hole(f, g, .2 + random() * .65, random() * 6.3, .03 + random() * .1, .09 + random() * .07, r2(1.5)); const L = ['armL', 'armR', 'legL', 'legR'].filter(() => random() < .55); if (random() < .5) L.push('pop'); if (random() < .45) return sever(f, [...L.filter(c => c[0] !== 'l'), 'half'], dx, dz, k); return sever(f, L.length ? L : ['half'], dx, dz, k); }
/** 記下要斷的地方。真正分開是在關節物理開始的那一刻，這樣才會帶著原本的速度。 */
export function sever(f, cuts, dx = 0, dz = 0, k = 1) {
  if (!f.dead || f.rag || !f.j || f.cuts) return null; f.cuts = cuts; f.cutBy = [dx * k, dz * k];
  const has = c => cuts.includes(c), j = CUTS[cuts[0]].at * 3; if (has('pop')) { hooks.fx('pop', f.j[6], f.j[7], f.j[8], dx, dz); hooks.sfx('squelch', f); } else hooks.sfx('slice', f);
  hooks.fx('gore', f.j[j], f.j[j + 1], f.j[j + 2], dx, dz); return cuts[cuts.length - 1] === 'half' ? 'half' : cuts[0];
}
/** ragdoll 開始時呼叫：把身體拆成幾副各自獨立的關節。 */
export function split(A) {
  const R = A.rag, [dx, dz] = A.cutBy, H = 1 / 60, live = new Uint8Array(15).fill(1); A.stumps = [];
  for (const c of A.cuts) {
    const C = CUTS[c]; A.stumps.push([C.at, C.from]); for (const i of C.lose) live[i] = 0; if (!C.piece) continue;
    const B = { ...A, piece: c, cuts: null, live: new Uint8Array(15), j: Float32Array.from(A.j), arrows: A.arrows, stumps: [[C.at, C.piece[C.piece.length - (c === 'half' ? 2 : 1)]]], rag: { ...R, p: Float32Array.from(R.p), q: Float32Array.from(R.q), hit: new Set() }, unarmed: 1, shield: 0, team: null, boss: null };
    for (const i of C.piece) B.live[i] = 1; const v = c === 'half' ? [dx * .4, .3, dz * .4] : c === 'head' ? [dx * 2.4 + r2(1), 4.2 + random() * 2, dz * 2.4 + r2(1)] : [dx * 2.6 + r2(1.6), 2.4 + random() * 2.4, dz * 2.6 + r2(1.6)];
    C.piece.forEach((i, n) => { const w = 1 + n * .35 * (c === 'half' ? 0 : 1); for (let a = 0; a < 3; a++) B.rag.q[i * 3 + a] -= v[a] * w * H; });
    if (c === 'half') B.rag.limp = .55; else B.rag.limp = 0; tie(B); (G.gibs ||= []).push(B); // 下半身會先站一下才倒
  }
  if (A.cuts.includes('half')) { R.limp = 0; for (let i = 0; i < 9; i++) { const w = i ? 1.25 : .5; R.q[i * 3] -= dx * 2.6 * w * H; R.q[i * 3 + 1] -= 2.4 * H; R.q[i * 3 + 2] -= dz * 2.6 * w * H; } } // 上半身翻出去
  A.live = live; tie(A); while (G.gibs && G.gibs.length > MAX) G.gibs.shift();
}
/** 斷口噴血，越噴越弱。 */
export function bleed(A, dt) {
  if (!A.stumps || A.deadT > 1.8) return; A.jet = (A.jet || 0) - dt; if (A.jet > 0) return; A.jet = .05 + A.deadT * .07;
  for (const [a, b] of A.stumps) { const p = A.j, i = a * 3, k = b * 3, x = p[i] - p[k], y = p[i + 1] - p[k + 1], z = p[i + 2] - p[k + 2], l = max(.1, hypot(x, y, z)); hooks.fx(A.piece && A.piece !== 'half' ? 'drip' : 'spurt', p[i], p[i + 1], p[i + 2], x / l, z / l); }
}
export function gibsStep(dt) { if (!G.gibs) return; for (const B of G.gibs) { B.deadT += dt; ragdoll(B, dt); } }

// ---- 傷口：打中哪裡，模型的那裡就真的缺一塊 ----
/** 每個部位表面的半徑（寬、厚）。鍵是那根骨頭末端的關節，1 是軀幹、2 是頭。 */
const SKIN = { 1: [.175, .13], 2: [.1, .105], 5: [.052, .052], 6: [.052, .052], 7: [.042, .042], 8: [.042, .042], 11: [.075, .075], 12: [.075, .075], 13: [.056, .056], 14: [.056, .056] }, FULL = 5;
/** 各種兵器留下的傷口：[長度的一半, 寬度的一半]，單位公尺。 */
const MARK = { sword: [.24, .078], axe: [.15, .12], hammer: [.04, .19], great: [.3, .1], blade: [.2, .068], fist: [.05, .05], arrow: [0, .045], bolt: [0, .09], stone: [.06, .17] };
/** 在部位 k 挖一個洞。y 沿著骨頭 0～1（頭是離中心多高），ang 是繞著骨頭的角度（0 正面），tilt 是刀口的斜度。 */
export function hole(A, k, y, ang, L, w, tilt = 0) {
  const s = SKIN[k], Z = A.size || 1, W = A.wounds ||= {}, list = W[k] ||= []; if (list.length >= FULL) list.splice(list.reduce((b, q, i) => q[3] + q[7] < list[b][3] + list[b][7] ? i : b, 0), 1); // 太多了就把最小的換掉
  if (k === 1) w = min(w, .17); list.push([sin(ang) * s[0], y, cos(ang) * s[1], L * Z, cos(ang) * cos(tilt), sin(tilt), -sin(ang) * cos(tilt), w * Z]); A.raw = (A.raw || 0) + 1;
}
/** 命中時呼叫。how：arm 用什麼打的、by 出手的人（刀口順著他揮的方向）、b 和 t 是箭射中的部位。 */
export function wound(A, x, y, z, dx, dz, how = {}) {
  if (A.mine || A.rag) return; const s = sin(A.yaw), c = cos(A.yaw), d = hypot(dx, dz), ang = d ? atan2(-dx * c + dz * s, -dx * s - dz * c) : r2(1.2), arm = how.arm || 'blade', m = how.by && MOVES[how.by.move], big = how.big ? 1.35 : 1, hard = A.armor && arm !== 'hammer' && arm !== 'stone' && arm !== 'bolt' ? .75 : 1; let [L, w] = MARK[arm]; L *= big * (.85 + random() * .3); w *= big * hard * (.85 + random() * .3);
  if (how.b !== undefined) { const k = PARTS[how.b][2]; return hole(A, k, k === 2 ? max(-.08, min(.1, (y - A.j[7]) / 1.3)) : max(.1, min(.92, how.t)), ang, L, k > 2 ? min(w, .06) : w); }
  let tilt = r2(1.2); if (m) { const a = m.k[0].b, b = m.k[2].b; tilt = atan2(b[1] - a[1], a[0] - b[0]) + r2(.3); } // 對面的人，左右相反
  const r = random(), k = r < .66 ? 1 : r < .8 ? 2 : r < .9 ? 5 : 6; if (k === 1) hole(A, 1, .42 + random() * .42, ang + r2(.35), L, w, tilt); else if (k === 2) hole(A, 2, r2(.06), ang + r2(.3), min(L, .11), min(w, .085), tilt); else hole(A, k, .3 + random() * .5, ang + r2(.5), min(L, .07), min(w, .07), tilt * .4);
  if (w > .05) hooks.fx(A.armor && random() < .7 ? 'shard' : 'lump', x, y, z, dx, dz);
}
/** 致命的一下：最後那道傷口整個裂開。箭會從另一邊穿出來。 */
export function ruin(A) {
  if (A.rag || !A.j) return; let last = null, at = 1; for (const k in A.wounds) for (const q of A.wounds[k]) { last = q; at = +k; }
  if (!last) return hole(A, 1, .3 + random() * .5, random() * 6.3, .1, .09, r2(1.5)); if (last[3] < .01 && last[7] < .11) { hole(A, at, last[1], atan2(-last[0], -last[2]), .03, at > 2 ? .055 : at === 2 ? .085 : .095, r2(1)); last[7] *= 1.4; return; }
  last[3] *= 1.25; last[7] = min(at > 2 ? .075 : at === 2 ? .1 : .2, last[7] * 1.5);
  if (random() < .7) hole(A, at, last[1] + r2(.08), atan2(-last[0], -last[2]) + r2(.4), last[3] * .6, last[7] * .8, r2(1.2)); // 砍穿了，趴著也看得到
}
// ---- 屍體：躺平以後移到 G.dead，一直留在原地 ----
const bedded = f => { f.y = floorY(f.j[f.piece ? CUTS[f.piece].piece[0] * 3 : 0], f.j[f.piece ? CUTS[f.piece].piece[0] * 3 + 1 : 1] + .3, f.j[f.piece ? CUTS[f.piece].piece[0] * 3 + 2 : 2]); f.team = f.lad = f.target = null; f.flash = 0; return f; };
/** 倒好的人不再佔用戰鬥的計算。all 是天亮時全部移過去，還在倒的會繼續倒完。 */
export function bury(all) {
  const go = f => f.dead && !f.gone && f.j && (all || f.rag && f.rag.sleep && f.deadT > 1.3), D = G.dead ||= [];
  for (const k of ['foes', 'gibs']) { const L = G[k]; if (!L || !L.some(go)) continue; for (const f of L) if (go(f)) D.push(bedded(f)); G[k] = L.filter(f => !go(f)); }
  if (D.length > KEEP) { D.splice(0, D.length - KEEP + 200); G.deadV = (G.deadV || 0) + 1; } // 真的太多時，從最早的開始收
}
export function deadStep(dt) { if (G.dead) for (const f of G.dead) if (!(f.rag && f.rag.sleep)) { f.deadT += dt; ragdoll(f, dt); if (f.rag.sleep) bedded(f); } }
/** 城堡改建後，被新的牆或房子蓋住、腳下沒有地的屍體收掉。 */
export function tidy(all, at) { G.swept = (G.swept || 0) + 1; G.wiped = all; if (!G.dead || !G.dead.length) return; const n = G.dead.length; G.dead = all ? [] : G.dead.filter(f => { if (!(f.rag && f.rag.sleep)) return true; const i = f.piece ? CUTS[f.piece].piece[0] * 3 : 0, x = f.j[i], y = f.j[i + 1], z = f.j[i + 2]; return !(at && abs(x - at[0]) < 3.2 && abs(z - at[1]) < 3) && abs(floorY(x, y + .3, z) - f.y) < .4 && !solid(x, y + .1, z); }); if (G.dead.length !== n) G.deadV = (G.deadV || 0) + 1; }
