// 斷肢、腰斬、爆頭：決定死掉的敵人從哪裡斷開，斷下來的部位各自用關節物理飛出去。純規則，不碰畫面。
import { G, hooks } from './game.js';
import { ragdoll, tie } from './react.js';
import { r2 } from './util.js';
const { random, max, hypot } = Math, MAX = 70;
/** 每種斷法：piece 是斷下來的關節，lose 是身體少掉的關節，at 是斷口，from 指向斷口外側的參考點。 */
export const CUTS = {
  head: { piece: [1, 2], lose: [2], at: 1, from: 0 }, pop: { lose: [2], at: 1, from: 0 },
  armL: { piece: [3, 5, 7], lose: [5, 7], at: 3, from: 4 }, armR: { piece: [4, 6, 8], lose: [6, 8], at: 4, from: 3 },
  legL: { piece: [9, 11, 13], lose: [11, 13], at: 9, from: 1 }, legR: { piece: [10, 12, 14], lose: [12, 14], at: 10, from: 1 },
  half: { piece: [0, 9, 10, 11, 12, 13, 14], lose: [9, 10, 11, 12, 13, 14], at: 0, from: 1 },
};
const pick = L => L[random() * L.length | 0], limb = () => pick(['armL', 'armR', 'armL', 'armR', 'legL', 'legR']);
/** 刀砍死的：heavy 0 普通士兵、1 城主的快劍、2 重擊或戟。回傳斷法，可能沒斷。 */
export function slash(f, heavy, dx, dz, arm) {
  const r = random(); let c = null; const by = arm === 'hammer' ? r < (heavy > 1 ? .7 : .45) ? ['pop'] : 0 : arm === 'axe' ? r < .4 ? ['head'] : r < .8 ? [limb(), ...heavy > 1 ? [limb()] : []] : ['half'] : arm === 'great' ? r < (heavy > 1 ? .9 : .6) ? ['half'] : ['head'] : null; if (by !== null) return by && sever(f, [...new Set(by)], dx, dz, 1.4); // 鎚頭砸爆頭、斧頭卸手腳、大劍腰斬
  if (heavy > 1) c = r < .7 ? ['half'] : r < .85 ? ['head', limb()] : ['head']; else if (heavy) c = r < .38 ? ['head'] : r < .78 ? [limb()] : r < .93 ? ['half'] : null; else c = r < .2 ? ['head'] : r < .5 ? [limb()] : r < .56 ? ['half'] : null;
  return c && sever(f, c, dx, dz, heavy > 1 ? 1.3 : 1);
}
/** 被巨石、弩砲轟到：炸成好幾塊。 */
export function burst(f, dx, dz, k = 1.4) { const L = ['armL', 'armR', 'legL', 'legR'].filter(() => random() < .55); if (random() < .5) L.push('pop'); if (random() < .45) return sever(f, [...L.filter(c => c[0] !== 'l'), 'half'], dx, dz, k); return sever(f, L.length ? L : ['half'], dx, dz, k); }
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
export function gibsStep(dt) { if (!G.gibs) return; for (const B of G.gibs) { B.deadT += dt; ragdoll(B, dt); } G.gibs = G.gibs.filter(B => !(B.sink > 4)); }
/** 屍體躺多久才沉下去：人少就留久一點，戰場擠滿了就清快一點。 */
export function rot() { let n = 0; for (const f of G.foes) if (f.dead) n++; G.rot = n > 110 ? 8 : n > 60 ? 16 : 40; }
