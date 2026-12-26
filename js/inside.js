// 城堡裡面走得進去的地方：房間的地板、爬梯、箭孔和門。純規則，不碰畫面，模型照這裡的位置蓋。
// 分區名稱：n0 城門樓底層、n1 城門樓樓上、n2／n3 正面角塔的底層和樓上、h0～h2 主塔各層、hT 主塔頂走道。
import { LAY, KEEPF, KEEPH, TOWERH, CORNERH } from './layout.js';
const { abs, hypot, sin, cos, PI } = Math;

/** 城門樓和角塔樓上的地板高度；圓塔底層的地板高度。 */
export const LEVEL = 4.85, BASE = .2;
/** 房間的淨半徑：城門塔、角塔。 */
const RG = 3.3, RC = 2.4;
/** loops 箭孔 {g 分區, x y z 站的地方, face 面向, nx nz 出箭的地方, wx wz 牆面}；lifts 爬梯 {a, b, up, down}；doors 門；N／E 路點和連線。 */
export const IN = { loops: [], lifts: [], doors: [], N: {}, E: [] };

/** 換階段時重排。 */
export function furnish(st) {
  const L = [], U = [], D = [], N = {}, E = [], G = LAY.gate; Object.assign(IN, { loops: L, lifts: U, doors: D, N, E }); if (st < 1) return;
  const loop = (g, n, x, y, z, face, nx, nz, wx, wz) => L.push({ g, n, x, y, z, face, nx, nz, wx, wz });
  const round = (g, n, cx, cz, r, a, y) => { const at = q => [cx + sin(a) * q, cz + cos(a) * q], p = at(r - (r > 4 ? 1.9 : 1.75)), q = at(r - .2), w = at(r); loop(g, n, p[0], y, p[1], a, ...q, ...w); };
  const lift = (id, ga, a, gb, b, up, down, o) => { N[id + 'a'] = [...a, ga]; N[id + 'b'] = [...b, gb]; E.push([id + 'a', id + 'b']); U.push({ id, a, b, up, down, ...o }); };
  N.gm = [0, LEVEL, -3, 'n1'];
  for (const [k, s] of [['L', -1], ['R', 1]]) {
    const n = (id, a, y, z, r) => { N[id + k] = [s * a, y, z, r]; }, g0 = 'n0' + k, da = st > 1 ? 6 : 4, y0 = st > 1 ? BASE : 0, side = s < 0 ? '西' : '東';
    n('gy', da, 0, -9.7, 'yard'); n('gi', da, y0, st > 1 ? -6.5 : -7.2, g0); D.push({ x: s * da, y: 0, z: -9.5, t: '進城門樓', p: { x: s * da, y: y0, z: st > 1 ? -5.6 : -6.6 } });
    if (st === 1) {
      lift('u' + k, g0, [s * 4.6, 0, -6.9], 'n1', [s * 4.6, LEVEL, -6.9], '上絞盤間', '下樓'); lift('v' + k, 'n1', [s * 4.5, LEVEL, -5.5], 'roof', [s * 4.3, 8, -5.5], '上城門頂', '下絞盤間'); n('gc', 2.9, LEVEL, -2.6, 'n1'); E.push(['v' + k + 'b', 'roof'], ['v' + k + 'b', 'a' + k], ['gc' + k, 'gm']);
      loop(g0, side + '側通道箭孔', s * 3.2, 0, -4.05, -s * PI / 2, s * 2.5, -4.05, s * 2.35, -4.05);
      loop(g0, side + '側底層箭孔', s * 3.5, 0, -.8, 0, s * 3.5, .3, s * 3.5, .55); loop('n1', side + '側樓上箭孔', s * 3.5, LEVEL, -.8, 0, s * 3.5, .3, s * 3.5, .55);
    } else {
      lift('u' + k, g0, [s * 8.5, BASE, -5.7], 'n1' + k, [s * 8.5, LEVEL, -5.7], '上樓', '下樓'); lift('v' + k, 'n1' + k, [s * 6.9, LEVEL, -6.2], 't' + k, [s * 6.9, TOWERH, -6.2], '上塔頂', '下樓'); n('gc', 4.9, LEVEL, -2.6, 'n1' + k); n('gd', 1.8, LEVEL, -2.6, 'n1'); E.push(['v' + k + 'b', 'm' + k], ['gc' + k, 'gd' + k], ['gd' + k, 'gm']);
      loop(g0, side + '側通道箭孔', s * 4.1, BASE, -4.05, -s * PI / 2, s * 2.5, -4.05, s * 2.35, -4.05);
      for (const [g, y, t] of [[g0, BASE, '底層'], ['n1' + k, LEVEL, '樓上']]) for (const [a, q] of [[0, '正面'], [.8, '側面']]) round(g, `${side}塔${t}${q}箭孔`, s * G.tx, G.tz, G.r, s * a, y);
    }
    loop('n1', side + '側後窗', s * 1.5, LEVEL, -7.25, PI, s * 1.5, G.back + .2, s * 1.5, G.back);
    E.push(['gy' + k, 'f' + k], ['gy' + k, 'door'], ['gy' + k, 'gi' + k], ['gi' + k, 'u' + k + 'a'], ['u' + k + 'b', 'v' + k + 'a'], ['u' + k + 'b', 'gc' + k], ['v' + k + 'a', 'gc' + k]);
    if (st > 2) {
      const cx = LAY.wallOut, cz = LAY.wallZ; n('cy', 21.5, 0, -7.4, 'yard'); n('ci', 22.3, BASE, -5.2, 'n2' + k); D.push({ x: s * 21.5, y: 0, z: -7.2, t: '進角塔', p: { x: s * 22.6, y: BASE, z: -4.6 } });
      lift('p' + k, 'n2' + k, [s * 23.2, BASE, -6], 'n3' + k, [s * 23.2, LEVEL, -6], '上樓', '下樓'); lift('q' + k, 'n3' + k, [s * 25, LEVEL, -5.3], 'k' + k, [s * 25.4, CORNERH, -5.6], '上塔頂', '下樓');
      E.push(['cy' + k, 'e' + k], ['cy' + k, 'ci' + k], ['ci' + k, 'p' + k + 'a'], ['p' + k + 'b', 'q' + k + 'a'], ['q' + k + 'b', 'k' + k]);
      for (const [g, y, t] of [['n2' + k, BASE, '底層'], ['n3' + k, LEVEL, '樓上']]) for (const [a, q] of [[-.6, '內側'], [1.3, '外側']]) round(g, `${side}角塔${t}${q}箭孔`, s * cx, cz, LAY.cr, s * a, y);
    }
  }
  // 主塔：樓梯在西南角的圓塔裡，上下樓時看不到人
  const K = LAY.keep; N.kq = [0, 0, -20.7, 'yard']; N.ki = [0, KEEPF[0], -22.8, 'h0']; E.push(['keep', 'kq'], ['kq', 'ki']); D.push({ x: 0, y: 0, z: -20.3, t: '進主塔', p: { x: 0, y: KEEPF[0], z: -23 } });
  const name = ['底層', '大廳', '領主房間']; for (let i = 0; i < st; i++) {
    const y = KEEPF[i]; if (i) N['kc' + i] = [0, y, -23, 'h' + i]; const c = i ? 'kc' + i : 'ki';
    if (i + 1 < st) { lift('k' + i, 'h' + i, [-2.7, y, -23.7], 'h' + (i + 1), [-2.7, KEEPF[i + 1], -22.5], '上樓・' + name[i + 1], '下樓・' + name[i], { hide: 1 }); E.push([c, `k${i}a`], [`k${i}b`, 'kc' + (i + 1)]); }
    else if (st > 2) { lift('k' + i, 'h' + i, [-2.7, y, -23.7], 'hT', [1, KEEPH, -20.3], '上塔頂', '下樓・' + name[i], { hide: 1 }); E.push([c, `k${i}a`]); }
    for (const s of i ? [-1, 1] : [-1]) loop('h' + i, `主塔${name[i]}${s < 0 ? '西' : '東'}側箭孔`, s * 2.1, y, -22.4, 0, s * 2.1, K.front + .2, s * 2.1, K.front);
  }
}
const rect = (x, z, x0, x1, z0, z1) => x > x0 && x < x1 && z > z0 && z < z1;
/** 這裡有哪些室內地板，加進 o。格式和 layout.js 的 floors() 一樣。 */
export function rooms(x, z, o) {
  const st = LAY.stage, a = abs(x), k = x < 0 ? 'L' : 'R'; if (st < 1) return;
  if (z < 0 && z > -9.4 && a < 11) {
    const da = st > 1 ? 6 : 4, r = hypot(a - LAY.gate.tx, z - LAY.gate.tz), hall = rect(a, z, da - .6, da + .6, -9.35, st > 1 ? -6 : -7.6);
    if (hall || (st > 1 ? r < RG && !rect(a, z, 8.6, 9.9, -4.4, -1.8) : rect(a, z, 2.8, 5.05, -7.7, -.5) && !(a > 4.15 && z > -5.9 && z < -3.2))) o.push([st > 1 && z > -8.2 ? BASE : 0, z < -8.6 ? 'yard' : 'in', 'n0' + k]);
    const core = rect(a, z, -1, st > 1 ? 2.2 : 5, -7.65, -.5) && !(a < 1.05 && (abs(z + 1.35) < .28 || LAY.inner && abs(z + 5.75) < .28)) && !(LAY.murder && rect(a, z, 1.75, 2.35, -4.95, -3.65));
    if (core) o.push([LEVEL, 'in', 'n1']); else if (st > 1 && (r < RG || rect(a, z, 2.15, 4.4, -3.15, -2.05))) o.push([LEVEL, 'in', 'n1' + k]);
  }
  if (st > 2 && a > 20.5 && z > -7 && z < 0) {
    const r = hypot(a - LAY.wallOut, z - LAY.wallZ); if (r < RC || rect(a, z, 21.1, 22.6, -6.9, -4.9)) o.push([r < 3.4 ? BASE : 0, r > 3.4 ? 'yard' : 'in', 'n2' + k]); if (r < RC) o.push([LEVEL, 'in', 'n3' + k]);
  }
  if (z < -19.7 && a < 4.4) {
    if (a < .7 && z > -22.15 && z <= -20.35) o.push(z < -21 ? [KEEPF[0], 'in', 'h0'] : [0, 'yard', 'yard']); if (a < 3.1 && z > -24 && z <= -22.15) for (let i = 0; i < st; i++) o.push([KEEPF[i], 'in', 'h' + i]);
    if (st > 2 && z > -20.75 && z < -19.75) o.push([KEEPH, 'top', 'hT']);
  }
}
/** 分區是不是室內。 */
export const indoor = g => g[0] === 'n' || g[0] === 'h';
/** 守軍的站位 p 是哪個箭孔。 */
export const loopAt = p => indoor(p.g) ? IN.loops.find(l => l.g === p.g && hypot(l.x - p.x, l.z - p.z) < .5) : undefined;
/** 人就站在哪個箭孔旁邊。 */
export const loopBy = (o, r = .75) => IN.loops.find(l => abs(l.y - o.y) < .7 && hypot(l.x - o.x, l.z - o.z) < r);
/** 人站在哪座爬梯旁邊，回傳 [爬梯, 往上嗎]。 */
export function liftBy(o, r = .5) { let b = null, d = r; for (const l of IN.lifts) for (const [p, up] of [[l.a, 1], [l.b, 0]]) { if (abs(p[1] - o.y) > .7) continue; const q = hypot(p[0] - o.x, p[2] - o.z); if (q < d) { d = q; b = [l, up]; } } return b; }
/** 從路點 a 到 b 是不是要爬梯子。 */
export const liftOn = (a, b) => { const l = a && b && a.slice(0, -1) === b.slice(0, -1) && IN.lifts.find(l => l.id === a.slice(0, -1)); return l ? [l, a.endsWith('a') ? 1 : 0] : null; };
export function board(o, [l, up]) { o.lift = { l, up, t: 0, len: abs(l.b[1] - l.a[1]) / (l.hide ? 3 : 3.4) }; }
/** 爬一格，到了回傳 true。 */
export function ride(o, dt) {
  const { l, up } = o.lift, q = o.lift, A = up ? l.a : l.b, B = up ? l.b : l.a; q.t = Math.min(1, q.t + dt / q.len); const k = Math.max(0, (q.t - .85) / .15), h = Math.min(1, q.t / .92);
  o.x = A[0] + (B[0] - A[0]) * k; o.z = A[2] + (B[2] - A[2]) * k; o.y = A[1] + (B[1] - A[1]) * h; o.act = 'climb'; o.phase = (o.phase || 0) + dt * 9; o.mv = 1; o.yaw = up || !l.hide ? PI : o.yaw; o.zone = 'in'; if (q.t < 1) return false; o.lift = null; o.act = 'idle'; o.y = B[1]; o.mv = 0; return true;
}
/** 人在哪一座：gate 城門樓、corner 角塔、keep 主塔，不在室內就是 null。 */
export const where = o => o.zone !== 'in' ? null : o.z < -20 ? 'keep' : abs(o.x) > 19 ? 'corner' : 'gate';
