// 城堡裡面走得進去的地方：房間、牆裡的走廊、爬梯、箭孔和門。純規則，不碰畫面，模型照這裡的位置挖洞和鋪地板。
// 分區 n 或 h 開頭是室內：n0／n1 城門樓上下層、n2／n3 正面角塔、n4／n5 後方角塔、nf／ns／nb 正面／側面／後面城牆裡的走廊、nV／nW 外堡的牆和小塔、nT／nG 王城外牆的塔和走廊、h0～h3 主塔各層。
// 室外的新分區：sL／sR 側牆頂、zz 後牆頂、qL／qR 後方塔頂、cSL／cSR／cBB 王城側牆和後牆頂、hT 主塔頂走道。
import { GRAND, FRONT } from './mode.js';
import { LAY, KEEPF, KEEPH, TOWERH, CORNERH, WATCHH, BARB, CITY, INSIDE as SIDE, wallTop } from './layout.js';
const { abs, hypot, sin, cos, atan2, sqrt, sign, floor, PI } = Math;

/** 城門樓和角塔樓上的地板高度；圓塔底層的地板高度；後方角塔的塔頂；王城外牆走廊的地板。 */
export const LEVEL = 4.85, BASE = .2, REARH = 8.28, CLOW = 2.2;
/** 房間的淨半徑：城門塔、角塔、後方角塔。 */
const RG = 3.3, RC = 2.4, RR = 1.9, REAR = 3.18;
/** loops 箭孔 {g 分區, x y z 站的地方, face 面向, nx nz 出箭的地方, wx wz 牆面, t 牆厚, idle 平常沒有敵人的方向}；lifts 爬梯；doors 門；steps 要畫的樓梯；
 *  flats 地板（圓形或長條）；cuts 牆上要挖的洞 {a, b, w 半寬, h, k 內壁材質}；N／E 路點和連線。 */
export const IN = { loops: [], lifts: [], doors: [], steps: [], flats: [], cuts: [], N: {}, E: [], key: '' };
let grid = new Map();
const keyNow = () => [LAY.stage, LAY.city, LAY.barb || 0, LAY.watch && LAY.watch.L ? 1 : 0, LAY.watch && LAY.watch.R ? 1 : 0].join();
/** 王城外牆的塔：[名字, x, z, 半徑, 有沒有屋頂]。模型也讀這裡。 */
export const ctowers = () => GRAND ? [] : [-1, 1].flatMap(s => { const k = s < 0 ? 'L' : 'R', X = CITY.x; return [['g' + k, s * 4.5, CITY.z + .7, 2.1, 0], ['u' + k, s * CITY.spur, CITY.z + .7, 2.2, 0], ['v' + k, s * X, CITY.z, 2.7, 1], ...(s < 0 ? [['wL', -X, -4, 2, 1]] : [['wR', X + .2, 4.4, 1.9, 1], ['mR', X + .2, -4.4, 1.9, 1]]), ['x' + k, s * X, -21, 2, 1], ['y' + k, s * X, CITY.back, 2.7, 1], ['z' + k, s * 11, CITY.back, 2, 1]]; });
/** 塔壁厚度。 */
export const SHELL = .7;

/** 階段、外堡、瞭望台有變就重排。 */
export function furnish(st = LAY.stage) {
  const loops = [], lifts = [], doors = [], steps = [], flats = [], cuts = [], N = {}, E = [], G = LAY.gate, W = wallTop(); Object.assign(IN, { loops, lifts, doors, steps, flats, cuts, N, E, key: keyNow() }); grid = new Map();
  const node = (id, x, y, z, g) => { N[id] = [x, y, z, g]; return id; }, link = (...p) => { for (let i = 1; i < p.length; i++) E.push([p[i - 1], p[i]]); };
  const loop = (g, n, x, y, z, face, nx, nz, wx, wz, t, o) => loops.push({ g, n, x, y, z, face, nx, nz, wx, wz, t, ...o });
  /** 牆裡的箭孔：站在 (x,z)，牆外的面在 out 那麼遠。 */
  const flatLoop = (g, n, x, y, z, face, out, t, o) => { const s = sin(face), c = cos(face); loop(g, n, x, y, z, face, x + s * (out - .2), z + c * (out - .2), x + s * out, z + c * out, t, o); };
  const round = (g, n, cx, cz, r, a, y, back, t, o) => { const at = q => [cx + sin(a) * q, cz + cos(a) * q], p = at(r - back), q = at(r - .2), w = at(r); loop(g, n, p[0], y, p[1], a, ...q, ...w, t, o); };
  const lift = (id, ga, a, gb, b, up, down, o) => { node(id + 'a', ...a, ga); node(id + 'b', ...b, gb); link(id + 'a', id + 'b'); lifts.push({ id, a, b, up, down, ...o }); return id; };
  const flat = f => { const m = f.r + .05, x0 = Math.min(f.x, f.u ?? f.x) - m, x1 = Math.max(f.x, f.u ?? f.x) + m, z0 = Math.min(f.z, f.v ?? f.z) - m, z1 = Math.max(f.z, f.v ?? f.z) + m; f.zone ||= 'in'; flats.push(f); for (let i = floor(x0 / 4); i <= floor(x1 / 4); i++) for (let j = floor(z0 / 4); j <= floor(z1 / 4); j++) { const k = i * 1000 + j; grid.get(k)?.push(f) || grid.set(k, [f]); } return f; };
  /** 圓形的房間。slab 是要畫的地板 [材質, 半徑]。 */
  const disc = (g, y, x, z, r, o) => flat({ g, y, x, z, r, ...o });
  /** 長條的走道，兩端各一個路點 id0、id1。 */
  const lane = (id, g, y, a, b, r, o) => { flat({ g, y, x: a[0], z: a[1], u: b[0], v: b[1], r, ...o }); node(id + '0', a[0], y, a[1], g); node(id + '1', b[0], y, b[1], g); link(id + '0', id + '1'); return id; };
  /** 室內樓梯：a、b 是 [x, y, z]，p、q 是兩端外面的路點，已經存在。 */
  const ramp = (p, q, a, b, r, zone = 'in') => { flat({ g: a[1] < b[1] ? p + '>' + q : q + '>' + p, y: a[1], y2: b[1], x: a[0], z: a[2], u: b[0], v: b[2], r, zone }); steps.push({ a, b, w: r + .1 }); link(p, q); };
  const cut = (a, b, w, h, k = 'stone', o) => cuts.push({ a, b, w, h, k, ...o });
  /** 牆上的門：(x,z) 是外牆面，a 朝外的方向，d 門洞深度。 */
  const door = (t, x, z, a, d, y0, y1, p, o = {}) => { const s = sin(a), c = cos(a), w = o.w || .6, h = o.h || 2.35; doors.push({ x, y: y0, z, a, t, p, w, h, d, ...o }); cut([x + s * .3, y0, z + c * .3], [x - s * d, y1, z - c * d], w, h, 'stone'); };

  // ---- 城牆頂：繞城一圈都走得到 ----
  for (const [k, s] of [['L', -1], ['R', 1]]) {
    if (st < 3) {
      lane('_s' + k, 's' + k, W, [s * 23.2, -4.65], [s * 23.2, -31.7], .6, { zone: 's' + k }); link('i' + k, `_s${k}0`); node('cy' + k, s * 21.5, 0, -7.4, 'yard'); link('cy' + k, 'e' + k); link(lift('_i' + k, 'yard', [s * SIDE.foot, 0, SIDE.z], 's' + k, [s * SIDE.top, W, SIDE.z], '上側牆', '下內院', { yaw: s * PI / 2, open: 1, wall: s }) + 'a', 'cy' + k); link(`_s${k}0`, `_i${k}b`, `_s${k}1`); link(`_s${k}1`, k === 'L' ? '_z0' : '_z1');
      if (LAY.watch && LAY.watch[k]) { disc('k' + k, WATCHH, s * 23.5, -4, 1.4, { zone: 'top' }); link(lift('_w' + k, 's' + k, [s * 22.65, W, -6.5], 'k' + k, [s * 22.65, WATCHH, -4.95], '上瞭望台', '下瞭望台', { yaw: 0, open: 1 }) + 'a', node('_v' + k, s * 23.2, W, -6.7, 's' + k)); link(`_s${k}0`, '_v' + k, `_s${k}1`); }
      if (st) { disc('q' + k, W + 2.3, s * 23.5, -32, 1.15, { zone: 'top' }); link(lift('_q' + k, 's' + k, [s * 23.2, W, -29.7], 'q' + k, [s * 23.2, W + 2.3, -31.1], '上瞭望台', '下瞭望台', { open: 1 }) + 'a', `_s${k}1`); link(`_q${k}a`, `_s${k}0`); }
    } else { lane('_s' + k, 's' + k, W, [s * 23.25, -7.9], [s * 23.25, -28.6], .62, { zone: LAY.city ? 'top' : 's' + k }); link(lift('_i' + k, 'yard', [s * SIDE.foot, 0, SIDE.z], 's' + k, [s * SIDE.top, W, SIDE.z], '上側牆', '下內院', { yaw: s * PI / 2, open: 1, wall: s }) + 'a', 'cy' + k); link(`_s${k}0`, `_i${k}b`, `_s${k}1`); }
  }
  if (st < 3) lane('_z', 'zz', W, [-22.9, -31.65], [22.9, -31.65], .6, { zone: 'top' }); else lane('_z', 'zz', W, [-20.1, -31.8], [20.1, -31.8], .62, { zone: 'top' });

  if (!st) { // 領主的木屋
    door('進領主木屋', 0, -21.5, 0, .25, 0, .06, { x: 0, y: .06, z: -23.5 }, { w: .62, h: 2.2, main: 1, bare: 1 }); node('kq', 0, 0, -20.7, 'yard'); node('ki', 0, .06, -23.4, 'h0'); link('keep', 'kq', 'ki'); cut([0, .06, -29.3], [0, .06, -21.68], 2.55, 2.75, 'wood', { c: 3, f: 'wood' }); return;
  }
  node('gm', 0, LEVEL, -3, 'n1'); cut([0, LEVEL, -7.72], [0, LEVEL, -.44], st > 1 ? 2.31 : 5.03, G.roof - .43 - LEVEL, 'plaster', { cut: st > 1 ? 0 : 1, c: 3, f: 0 });
  for (const [k, s] of [['L', -1], ['R', 1]]) {
    const n = (id, a, y, z, r) => node(id + k, s * a, y, z, r), g0 = 'n0' + k, da = st > 1 ? 6 : 4, y0 = st > 1 ? BASE : 0, side = s < 0 ? '西' : '東', hall = -s * PI / 2;
    n('gy', da, 0, -9.7, 'yard'); n('gi', da, y0, st > 1 ? -6.5 : -7.2, g0);
    if (st === 1) {
      door('進城門樓', s * 4, G.back, PI, .88, 0, 0, { x: s * 4, y: 0, z: -6.6 });
      lift('u' + k, g0, [s * 4.6, 0, -6.9], 'n1', [s * 4.6, LEVEL, -6.9], '上絞盤間', '下樓'); lift('v' + k, 'n1', [s * 4.5, LEVEL, -5.5], 'roof', [s * 4.3, 8, -5.5], '上城門頂', '下絞盤間', { yaw: 0 }); n('gc', 2.9, LEVEL, -2.6, 'n1'); n('gv', 3.5, LEVEL, -5.5, 'n1'); link(`v${k}a`, 'gv' + k, 'gc' + k); link(`v${k}b`, 'roof'); link(`v${k}b`, 'a' + k); link('gc' + k, 'gm');
      loop(g0, side + '側通道箭孔', s * 3.2, 0, -4.05, hall, s * 2.5, -4.05, s * 2.35, -4.05, .32);
      loop(g0, side + '側底層箭孔', s * 3.5, 0, -.8, 0, s * 3.5, .3, s * 3.5, .55, .85); loop('n1', side + '側樓上箭孔', s * 3.5, LEVEL, -.8, 0, s * 3.5, .3, s * 3.5, .55, 1);
      cut([s * 3.87, 0, -7.77], [s * 3.87, 0, -.28], 1.2, 4.4, 'plaster', { cut: 0, c: 3, f: 0 }); n('ge', 3.6, 0, -1.5, g0); link('gi' + k, 'ge' + k);
    } else {
      door('進城門樓', s * 6, G.back - .05, PI, 1.75, 0, BASE, { x: s * 6, y: y0, z: -5.6 });
      lift('u' + k, g0, [s * 8.5, BASE, -5.7], 'n1' + k, [s * 8.5, LEVEL, -5.7], '上樓', '下樓'); lift('v' + k, 'n1' + k, [s * 6.9, LEVEL, -6.2], 't' + k, [s * 6.9, TOWERH, -6.2], '上塔頂', '下樓'); n('gc', 4.9, LEVEL, -2.6, 'n1' + k); n('gd', 1.8, LEVEL, -2.6, 'n1'); link(`v${k}b`, 'm' + k); link('gc' + k, 'gd' + k, 'gm');
      loop(g0, side + '側通道箭孔', s * 4.1, BASE, -4.05, hall, s * 2.5, -4.05, s * 2.35, -4.05, 1.15);
      for (const [g, y, t] of [[g0, BASE, '底層'], ['n1' + k, LEVEL, '樓上']]) for (const [a, q] of [[0, '正面'], [y < 1 ? .45 : .8, '側面']]) round(g, `${side}塔${t}${q}箭孔`, s * G.tx, G.tz, G.r, s * a, y, 1.9, 1.1);
      cut([s * 2.28, LEVEL, -2.6], [s * 3.66, LEVEL, -2.6], .55, 2.1, 'plaster', { f: 0 });
      steps.push({ a: [s * 11.5, W, -4.4], b: [s * 8.5, TOWERH, -4.4], w: .6 }); // 塔裡通往牆頂的樓梯：門洞和塔頂的出口
      const y = a => W + (TOWERH - W) * (11.5 - a) / 3; cut([s * 11.66, y(11.66), -4.4], [s * 10.3, y(10.3), -4.4], .62, 2.15, 'stone', { f: 0 }); cut([s * 9.88, TOWERH - .75, -4.4], [s * 8.42, TOWERH - .75, -4.4], .62, .85, 'stone', { f: 0, c: 3 });
    }
    loop('n1', side + '側後窗', s * 1.5, LEVEL, -7.25, PI, s * 1.5, G.back + .2, s * 1.5, G.back, .85);
    link('gy' + k, 'f' + k); link('gy' + k, 'door'); link('gy' + k, 'gi' + k, `u${k}a`); link(`u${k}b`, `v${k}a`); link(`u${k}b`, 'gc' + k); if (st > 1) link(`v${k}a`, 'gc' + k);
    if (LAY.barb) { // 外堡上塔的樓梯：門和塔頂的出口
      const T = st > 1 ? TOWERH : 8, z0 = st > 1 ? .75 : .72; cut([s * 4.55, BARB.h, z0], [s * 4.55, BARB.h + (st > 1 ? 1.1 : 1), st > 1 ? -.66 : -.33], .4, 2.2, 'stone', { f: 0 }); cut([s * 4.55, T - .75, -2.36], [s * 4.55, T - .75, -.95], .33, .85, 'stone', { f: 0, c: 3 }); steps.push({ a: [s * 4.55, BARB.h, .6], b: [s * 4.55, T, -2.3], w: .34, ladder: 1 });
    }
    if (LAY.barb > 1) { // 石造外堡的側牆裡有走廊，從城門樓底層接過去
      const big = LAY.barb > 2, g = 'nV' + k, V = lane('_e' + k, g, y0, [s * 4.95, st > 1 ? -1 : -.75], [s * 4.95, big ? 8.5 : 8.4], .28); link(st > 1 ? 'gi' + k : 'ge' + k, V + '0'); cut([s * 4.95, y0, st > 1 ? -.75 : -.34], [s * 4.95, y0, big ? 8.65 : 9.3], .42, 2.05, 'stone', { c: big ? 0 : 2 });
      for (const z of [3, 6.4]) flatLoop(g, `${side}外堡牆${z < 4 ? '後' : '前'}箭孔`, s * 5.1, y0, z, s * PI / 2, .55, .32); flatLoop(g, side + '外堡院內箭孔', s * 4.8, y0, 4.7, hall, .55, .32);
      if (big) { const w = 'nW' + k, { tx, tz, tr } = BARB; disc(w, y0, s * tx, tz, 1.1, { slab: ['flag', 1.3] }); lift('_t' + k, w, [s * 5, y0, 9.25], 'bF', [s * 5, BARB.h, 9.25], '上小塔', '下樓', { yaw: 0 }); link(V + '1', `_t${k}a`); link(`_t${k}b`, 'z' + k); round(w, side + '外堡小塔箭孔', s * tx, tz, tr, s * .3, y0, 1.25, SHELL); }
      else { lift('_t' + k, g, [s * 4.95, y0, 8.4], 'b' + k, [s * 4.95, BARB.h, 8.4], '上外堡牆頂', '下走廊', { yaw: 0 }); link(V + '1', `_t${k}a`, V + '0'); link(`_t${k}b`, 'y' + k); }
    }
    if (st > 2) {
      const cx = LAY.wallOut, cz = LAY.wallZ, A = atan2(-s * 1.9, -2.6), bx = s * cx, bz = LAY.back, B = atan2(-s * .58, .81);
      // 正面角塔
      n('cy', 21.5, 0, -7.4, 'yard'); n('ci', 22.3, BASE, -5.2, 'n2' + k); door('進角塔', bx + sin(A) * LAY.cr, cz + cos(A) * LAY.cr, A, 1.2, 0, BASE, { x: s * 22.6, y: BASE, z: -4.6 });
      lift('p' + k, 'n2' + k, [s * 24.3, BASE, -2.15], 'n3' + k, [s * 24.3, LEVEL, -2.15], '上樓', '下樓', { yaw: 0 }); lift('q' + k, 'n3' + k, [s * 25, LEVEL, -5.3], 'k' + k, [s * 25, CORNERH, -5.3], '上塔頂', '下樓'); n('cu', 23.3, LEVEL, -4, 'n3' + k); n('cg', 23.3, BASE, -4.4, 'n2' + k);
      link('cy' + k, 'e' + k); link('cy' + k, 'ci' + k, 'cg' + k, `p${k}a`); link(`p${k}b`, 'cu' + k, `q${k}a`); link(`q${k}b`, 'k' + k); link(`q${k}b`, 'l' + k);
      for (const [g, y, t] of [['n2' + k, BASE, '底層'], ['n3' + k, LEVEL, '樓上']]) for (const [a, q] of [[-.6, '內側'], [1.3, '外側']]) round(g, `${side}角塔${t}${q}箭孔`, bx, cz, LAY.cr, s * a, y, 1.75, 1.1);
      const up = a => W + (CORNERH - W) * (a - 19.6) / 2.1; steps.push({ a: [s * 19.6, W, -4.4], b: [s * 21.7, CORNERH, -4.4], w: .6 }); cut([s * 19.7, up(19.7), -4.4], [s * 20.98, up(20.98), -4.4], .62, 2.15, 'stone', { f: 0 }); cut([s * 21.02, CORNERH - .75, -4.4], [s * 21.68, CORNERH - .75, -4.4], .62, .85, 'stone', { f: 0, c: 3 });
      // 後方角塔
      disc('n4' + k, BASE, bx, bz, RR, { slab: ['flag', 2.1] }); disc('n5' + k, LEVEL, bx, bz, RR, { slab: ['wood', 2.1] }); disc('q' + k, REARH, bx, bz, 2.3, { zone: 'top' });
      n('ry', 21.35, 0, -28.4, 'yard'); node('_r' + k, bx, BASE, bz, 'n4' + k); node('_R' + k, bx, LEVEL, bz, 'n5' + k); flat({ g: 'nD' + k, y: BASE, x: bx + sin(B) * 3.8, z: bz + cos(B) * 3.8, u: bx + sin(B) * 1.7, v: bz + cos(B) * 1.7, r: .42 }); node('_d' + k, bx + sin(B) * 2.6, BASE, bz + cos(B) * 2.6, 'nD' + k);
      door('進後角塔', bx + sin(B) * REAR, bz + cos(B) * REAR, B, 1.2, 0, BASE, { x: s * 22.9, y: BASE, z: -31.2 }); link('cy' + k, 'ry' + k, '_d' + k, '_r' + k);
      lift('_p' + k, 'n4' + k, [s * 24.3, BASE, -32.9], 'n5' + k, [s * 24.3, LEVEL, -32.9], '上樓', '下樓'); lift('_q' + k, 'n5' + k, [s * 22.4, LEVEL, -30.9], 'q' + k, [s * 22.4, REARH, -30.9], '上塔頂', '下樓', { yaw: 0 }); link('_r' + k, `_p${k}a`); link(`_p${k}b`, '_R' + k, `_q${k}a`);
      for (const [g, y, t] of [['n4' + k, BASE, '底層'], ['n5' + k, LEVEL, '樓上']]) for (const [a, q] of [[PI / 2, '外側'], [PI, '後面']]) if (!LAY.city || y > 1 || a > 2) round(g, `${side}後角塔${t}${q}箭孔`, bx, bz, REAR, s * a, y, 1.75, 1.1, LAY.city || a > 2 ? { idle: 1 } : {});
      // 牆頂進塔的門：幾級石階往下走到樓上房間
      n('_A', 23.25, W, -8, 's' + k); n('_B', 23.25, LEVEL, -5.8, 'n3' + k); ramp('_B' + k, '_A' + k, [s * 23.25, LEVEL, -6.1], [s * 23.25, W, -7.72], .5); link('_A' + k, `_s${k}0`); link('_B' + k, 'cu' + k); cut([s * 23.25, W, -7.76], [s * 23.25, LEVEL + .35, -6.45], .6, 2.15, 'stone', { f: 0 });
      n('_C', 23.25, W, -28.5, 's' + k); n('_D', 23.4, LEVEL, -30.5, 'n5' + k); ramp('_D' + k, '_C' + k, [s * 23.3, LEVEL, -30.2], [s * 23.3, W, -28.8], .5); link('_C' + k, `_s${k}1`); link('_D' + k, '_R' + k); cut([s * 23.3, W, -28.76], [s * 23.3, LEVEL + .3, -30], .6, 2.15, 'stone', { f: 0 });
      n('_F', 20, W, -31.8, 'zz'); n('_H', 22, LEVEL, -31.9, 'n5' + k); ramp('_H' + k, '_F' + k, [s * 21.75, LEVEL, -31.8], [s * 20.3, W, -31.8], .5); link('_F' + k, s < 0 ? '_z0' : '_z1'); link('_H' + k, '_R' + k); cut([s * 20.26, W, -31.8], [s * 21.5, LEVEL + .3, -31.8], .6, 2.15, 'stone', { f: 0 });
      // 城牆裡的走廊：正面、側面、後面
      const f = lane('_f' + k, 'nf' + k, BASE, [s * 10, -4.45], [s * 21.35, -4.45], .38); link('gi' + k, f + '0'); link(f + '1', 'cg' + k); cut([s * 10.25, BASE, -4.45], [s * 20.96, BASE, -4.45], .55, 2.2);
      [12.2, 15.05, 17.95].forEach((a, i) => loop('nf' + k, `${side}牆走廊箭孔 ${i + 1}`, s * a, BASE, -4.2, 0, s * a, -3, s * a, -2.8, 1.12));
      const e = lane('_n' + k, 'ns' + k, BASE, [s * 23.5, -6.2], [s * 23.5, -30.3], .42); link('cg' + k, e + '0'); link(e + '1', '_r' + k); cut([s * 23.5, BASE, -6.5], [s * 23.5, BASE, -30], .55, 2.2); [-10, -15, -20, -25].forEach((z, i) => LAY.city ? flatLoop('ns' + k, `${side}側牆走廊內院箭孔 ${i + 1}`, s * 23.4, BASE, z, hall, 1.1, .66) : flatLoop('ns' + k, `${side}側牆走廊箭孔 ${i + 1}`, s * 23.6, BASE, z, s * PI / 2, 1.1, .66));
    }
  }
  if (st > 2) { const b = lane('_b', 'nb', BASE, [-21.8, -32], [21.8, -32], .42); link('_rL', b + '0'); link(b + '1', '_rR'); cut([-21.5, BASE, -32], [21.5, BASE, -32], .55, 2.2); [-17, -10, -3.5, 3.5, 10, 17].forEach((x, i) => flatLoop('nb', `後牆走廊箭孔 ${i + 1}`, x, BASE, -32.1, PI, 1.1, .66, { idle: 1 })); }
  // ---- 主塔 ----
  const K = LAY.keep; node('kq', 0, 0, -20.7, 'yard'); node('ki', 0, KEEPF[0], -22.8, 'h0'); link('keep', 'kq', 'ki'); door('進主塔', 0, K.front, 0, .98, 0, KEEPF[0], { x: 0, y: KEEPF[0], z: -23 }, { w: .85, h: 2.5, main: 1, bare: 1 });
  const name = ['底層', '大廳', '領主房間']; for (let i = 0; i < st && i < 3; i++) {
    const y = KEEPF[i], x = i % 2 ? 2.75 : -2.75; if (i) node('kc' + i, 0, y, -23, 'h' + i); const c = i ? 'kc' + i : 'ki', last = i + 1 >= st || i === 2;
    if (!last) link(c, lift('k' + i, 'h' + i, [x, y, -23.6], 'h' + (i + 1), [x, KEEPF[i + 1], -23.6], '上樓・' + name[i + 1], '下樓・' + name[i]) + 'a'), link(`k${i}b`, 'kc' + (i + 1));
    else if (st > 2) { link(c, lift('k' + i, 'h' + i, [x, y, -23.6], 'h3', [x, KEEPH, -23.6], '上頂樓', '下樓・' + name[i]) + 'a'); node('kd', 0, KEEPH, -22, 'h3'); node('kt', 0, KEEPH, -20.25, 'hT'); link(`k${i}b`, 'kd', 'kt'); flat({ g: 'h3', y: KEEPH, x: 0, z: -22, u: 0, v: -20.6, r: .42 }); doors.push({ x: 0, y: KEEPH, z: -20.95, a: 0, t: '進頂樓', p: { x: 0, y: KEEPH, z: -22.5 }, w: .55, h: 2, d: .3, bare: 1, two: 1 }); cut([0, KEEPH, -20.7], [0, KEEPH, -21.2], .55, 2, 'dark', { f: 0 }); cut([0, KEEPH, -30.35], [0, KEEPH, -21.1], 4.5, 2.62, 'plaster', { cut: 0, c: 3, f: 0 }); }
    for (const s of i ? [-1, 1] : [-1]) loop('h' + i, `主塔${name[i]}${s < 0 ? '西' : '東'}側箭孔`, s * 2.1, y, -22.4, 0, s * 2.1, K.front + .2, s * 2.1, K.front, .92);
  }
  if (LAY.city) outwall({ node, link, lane, disc, lift, cut, round, loop, flatLoop, door });
}
/** 王城的外牆：牆頂繞一圈，牆裡有走廊，每座塔都有上下兩層。 */
function outwall({ node, link, lane, disc, lift, cut, round, flatLoop, door }) {
  if (GRAND) { // 新城的外圈是木板牆，只有牆頂走道，沒有牆裡的走廊
    const X = CITY.x, h = CITY.h, B = CITY.back, WX = X - .15, WZ = B + .15; for (const [k, s] of [['L', -1], ['R', 1]]) { disc('cF', h, s * (X - .3), CITY.z - .3, 1.4, { zone: 'C' }); disc('cBB', h, s * WX, WZ, 1.3, { zone: 'top' }); lane('_S' + k, 'cS' + k, h, [s * WX, CITY.z - 1.9], [s * WX, WZ + 1.6], .5, { zone: 's' + k }); node('_Y' + k, s * (X - .6), h, CITY.z - .2, 'cF'); link('pp' + k, '_Y' + k, `_S${k}0`); link(`_S${k}1`, '_Z' + (s < 0 ? 0 : 1));
      // 外牆回主堡的路：牆內的梯子、草院、角塔正面的小門
      const Z = CITY.z, bx = s * LAY.wallOut, o = { zone: 'bail' }; lift('_w' + k, 'g' + k, [s * CITY.x0, 0, Z - 2.3], 'cF', [s * CITY.x0, h, Z - .5], '上外牆', '下草院', { yaw: 0, lean: 1 }); lane('_g' + k, 'g' + k, 0, [s * CITY.x0, Z - 2.5], [s * 16.5, 15.5], .9, o); lane('_h' + k, 'g' + k, 0, [s * 16.5, 15.5], [bx, .9], .9, o);
      door('進小門', bx, LAY.wallZ + LAY.cr, 0, 1.2, 0, BASE, { x: bx, y: BASE, z: LAY.wallZ + 1.6 }, { post: 1 }); lane('_p' + k, 'n2' + k, BASE, [bx, LAY.wallZ + LAY.cr - .1], [bx, LAY.wallZ + 1.6], .42); /* 門檻到房間 */ link(`_w${k}b`, 'ss' + k); link(`_w${k}a`, `_g${k}0`); link(`_g${k}1`, `_h${k}0`); link(`_h${k}1`, `_p${k}0`); link(`_p${k}1`, 'cg' + k); }
    return lane('_Z', 'cBB', h, [-WX, WZ], [WX, WZ], .5, { zone: 'top' });
  }
  const T = {}, X = CITY.x, h = CITY.h, B = CITY.back, WX = X - .15, WZ = B + .15; for (const [id, x, z, r, roof] of ctowers()) {
    const R = r - SHELL - .15, s = sign(x), back = id[0] === 'y' || id[0] === 'z', front = 'guv'.includes(id[0]), g = 'nT' + id, ix = back || front ? 0 : -s, iz = front ? -1 : back ? 1 : 0, face = front ? 0 : back ? PI : s * PI / 2, nm = { g: '外城門塔', u: '階梯牆塔', v: '外城角塔', w: '外城前側塔', m: '側門塔', x: '外城後側塔', y: '外城後角塔', z: '外城後塔' }[id[0]], side = s < 0 ? '西' : '東'; T[id] = { x, z, r, R, g };
    disc(g, CLOW, x, z, R, { slab: ['flag', r - SHELL + .05] }); node('_o' + id, x, CLOW, z, g); const V = id[0] === 'v', Y = id[0] === 'y', lx = x + (V || Y ? s * R * .4 : ix * R * .45), lz = z + (V ? R * .4 : Y ? -R * .4 : iz * R * .45), reg = front ? 'cF' : id[0] === 'z' || id[0] === 'y' ? 'cBB' : 'cS' + (s < 0 ? 'L' : 'R'); link('_o' + id, lift('_l' + id, g, [lx, CLOW, lz], reg, [lx, h, lz], '上牆頂', '下塔裡', V || id[0] === 'z' ? { yaw: 0 } : {}) + 'a');
    round(g, `${side}${nm}箭孔`, x, z, r, face, CLOW, r - R * .5, SHELL, front || 'wmx'.includes(id[0]) ? {} : { idle: 1 }); if (id[0] === 'v' || id[0] === 'y') round(g, `${side}${nm}側面箭孔`, x, z, r, s * PI / 2, CLOW, r - R * .5, SHELL, id[0] === 'v' ? {} : { idle: 1 });
    if (roof) { disc(reg, h, x, z, R, { zone: front ? 'C' : back ? 'top' : 's' + (s < 0 ? 'L' : 'R'), slab: ['wood', r - SHELL + .05] }); const pass = (dx, dz) => { const px = dx ? x : WX * s, pz = dz ? z : front ? CITY.z : WZ, q = sqrt(Math.max(.04, (r - SHELL) ** 2 - (abs(dx ? pz - z : px - x) + .62) ** 2)) - .1; /* 圓牆在洞口兩側比較靠近塔心，要從那裡開始挖 */ cut([dx ? x + dx * q : px, h, dz ? z + dz * q : pz], [dx ? x + dx * (r + .2) : px, h, dz ? z + dz * (r + .2) : pz], .6, 2.15, 'stone', { f: 0 }); };
      if (id[0] === 'v') { pass(-s, 0); pass(0, -1); } else if (id[0] === 'y') { pass(-s, 0); pass(0, 1); } else if (id[0] === 'z') { pass(-1, 0); pass(1, 0); } else { pass(0, -1); pass(0, 1); } }
  }
  const hall = (id, g, p, q, x, n, face, ts, front) => { const A = T[p], C = T[q], c = x ? front ? CITY.z : B : sign(A.x) * X, k = t => sqrt(t * t - ((x ? A.z : A.x) - c) ** 2), kc = t => sqrt(t * t - ((x ? C.z : C.x) - c) ** 2), a0 = x ? A.x : A.z, c0 = x ? C.x : C.z, d = sign(c0 - a0), P = v => x ? [v, c] : [c, v], H = v => x ? [v, CLOW, c] : [c, CLOW, v];
    lane(id, g, CLOW, P(a0 + d * (k(A.R) - .1)), P(c0 - d * (kc(C.R) - .1)), .34); link('_o' + p, id + '0'); link(id + '1', '_o' + q); cut(H(a0 + d * (k(A.r - SHELL) - .3)), H(c0 - d * (kc(C.r - SHELL) - .3)), .48, 2, 'stone');
    ts.forEach((t, i) => flatLoop(g, `${n} ${i + 1}`, x ? t : c + sin(face) * .1, CLOW, x ? c + cos(face) * .1 : t, face, .85, .47, front ? {} : { idle: 1 })); };
  for (const [k, s] of [['L', -1], ['R', 1]]) {
    const n = s < 0 ? '西' : '東', F = s * PI / 2; hall('_ha' + k, 'nGa' + k, 'g' + k, 'u' + k, 1, n + '外牆走廊箭孔', 0, [11.1, 15, 18.7].map(a => s * a), 1); hall('_hb' + k, 'nGb' + k, 'u' + k, 'v' + k, 1, n + '外牆遠處箭孔', 0, [28, 32].map(a => s * a), 1);
    hall('_hc' + k, 'nGc' + k, 'v' + k, 'w' + k, 0, n + '外側牆前段箭孔', F, s < 0 ? [12, 4] : [11], 1); hall('_hd' + k, 'nGd' + k, s < 0 ? 'wL' : 'mR', 'x' + k, 0, n + '外側牆中段箭孔', F, [-10, -15], 1); hall('_he' + k, 'nGe' + k, 'x' + k, 'y' + k, 0, n + '外側牆後段箭孔', F, [-27, -32], 0); hall('_hf' + k, 'nGf' + k, 'y' + k, 'z' + k, 1, n + '外後牆箭孔', PI, [-29, -20].map(a => -s * a), 0);
    lane('_S' + k, 'cS' + k, h, [s * WX, CITY.z - 1.9], [s * WX, B + 1.6], .5, { zone: 's' + k }); node('_Y' + k, s * (X - .6), h, CITY.z - .2, 'cF'); link('pp' + k, '_Y' + k, `_S${k}0`); link(`_l${'v' + k}b`, '_Y' + k); link(`_l${'g' + k}b`, 'ss' + k); link(`_l${'g' + k}b`, 'cc'); link(`_l${'u' + k}b`, 'pp' + k); for (const t of s < 0 ? ['w', 'x'] : ['w', 'm', 'x']) link(`_S${k}0`, `_l${t + k}b`, `_S${k}1`); link(`_S${k}1`, `_l${'y' + k}b`, '_Z' + (s < 0 ? 0 : 1)); link('_Z0', `_l${'z' + k}b`, '_Z1');
  }
  hall('_hg', 'nGg', 'zL', 'zR', 1, '外後牆中段箭孔', PI, [-4, 4], 0); lane('_Z', 'cBB', h, [-X + 1.6, WZ], [X - 1.6, WZ], .5, { zone: 'top' });
}
const rect = (x, z, x0, x1, z0, z1) => x > x0 && x < x1 && z > z0 && z < z1;
/** 這裡有哪些室內地板和牆頂，加進 o。格式和 layout.js 的 floors() 一樣。 */
export function rooms(x, z, o) {
  if (IN.key !== keyNow()) furnish(); const st = LAY.stage, a = abs(x), k = x < 0 ? 'L' : 'R', L = grid.get(floor(x / 4) * 1000 + floor(z / 4));
  if (st > 0 && z < 0 && z > -9.4 && a < 11) {
    const da = st > 1 ? 6 : 4, r = hypot(a - LAY.gate.tx, z - LAY.gate.tz), hall = rect(a, z, da - .45, da + .45, -9.35, st > 1 ? -6 : -7.6);
    if (hall || (st > 1 ? r < RG && !rect(a, z, 8.6, 9.9, -4, -1.4) : rect(a, z, 2.8, 5.05, -7.7, -.5) && !(a > 4.15 && z > -5.9 && z < -3.2))) o.push([st > 1 && z > -8.2 ? BASE : 0, z < -8.6 ? 'yard' : 'in', 'n0' + k]);
    const core = rect(a, z, -1, st > 1 ? 2.2 : 5, -7.65, -.5) && !(a < 1.05 && (abs(z + 1.35) < .28 || LAY.inner && abs(z + 5.75) < .28)) && !(LAY.murder && rect(a, z, 1.75, 2.35, -4.95, -3.65));
    if (core) o.push([LEVEL, 'in', 'n1']); else if (st > 1 && (r < RG || rect(a, z, 2.15, 4.4, -3.15, -2.05))) o.push([LEVEL, 'in', 'n1' + k]);
  }
  if (st > 2 && a > 20.5 && z > -7 && z < 0) {
    const r = hypot(a - LAY.wallOut, z - LAY.wallZ); if (r < RC || rect(a, z, 21.1, 22.6, -6.9, -4.9)) o.push([r < 3.4 ? BASE : 0, r > 3.4 ? 'yard' : 'in', 'n2' + k]); if (r < RC) o.push([LEVEL, 'in', 'n3' + k]);
  }
  if (z < -19.7 && a < 4.6 && z > -30) {
    if (!st) { if (a < .55 && z > -22 && z <= -20.35) o.push(z < -21.4 ? [.06, 'in', 'h0'] : [0, 'yard', 'yard']); else if (a < 2.4 && z > -29.1 && z <= -22 && !(a > .9 && z < -26.4) && !(a < .7 && abs(z + 25.4) < .8)) o.push([.06, 'in', 'h0']); }
    else { if (a < .7 && z > -22.15 && z <= -20.35) o.push(z < -21 ? [KEEPF[0], 'in', 'h0'] : [0, 'yard', 'yard']); if (a < 3.1 && z > -24 && z <= -22.15) for (let i = 0; i < st; i++) o.push([KEEPF[i], 'in', 'h' + i]); }
    if (st > 2 && z > -20.75 && z < -19.75) o.push([KEEPH, 'top', 'hT']); if (st > 2 && a < 3.9 && z > -29.6 && z < -21.4) o.push([KEEPH, 'in', 'h3']);
  }
  if (L) for (const f of L) { let y = f.y; const dx = x - f.x, dz = z - f.z;
    if (f.u === undefined) { if (dx * dx + dz * dz > f.r * f.r) continue; } else { const ux = f.u - f.x, uz = f.v - f.z, l2 = ux * ux + uz * uz, t = (dx * ux + dz * uz) / l2, c = t < 0 ? 0 : t > 1 ? 1 : t, ex = dx - ux * c, ez = dz - uz * c; if (f.y2 !== undefined) { if (t < 0 || t > 1) continue; y += (f.y2 - f.y) * t; } if (ex * ex + ez * ez > f.r * f.r) continue; }
    if (f.y2 === undefined && o.some(q => abs(q[0] - y) < .15 && q[1] !== 'yard' && q[2] !== 'zz')) continue; o.push([y, f.zone, f.g]); }
}
/** 分區是不是室內。 */
export const indoor = g => g[0] === 'n' || g[0] === 'h' && g !== 'hT';
/** 守軍的站位 p 是哪個箭孔。 */
export const loopAt = p => indoor(p.g) ? IN.loops.find(l => l.g === p.g && hypot(l.x - p.x, l.z - p.z) < .5) : undefined;
/** 人就站在哪個箭孔旁邊。 */
export function loopBy(o, r = .75) { let b, d = r; for (const l of IN.loops) if (abs(l.y - o.y) < .7) { const q = hypot(l.x - o.x, l.z - o.z); if (q < d) { d = q; b = l; } } return b; }
/** 人站在哪座爬梯旁邊，回傳 [爬梯, 往上嗎]。 */
export function liftBy(o, r = .5) { let b = null, d = r; for (const l of IN.lifts) for (const [p, up] of [[l.a, 1], [l.b, 0]]) { if (abs(p[1] - o.y) > .7) continue; const q = hypot(p[0] - o.x, p[2] - o.z); if (q < d) { d = q; b = [l, up]; } } return b; }
/** 從路點 a 到 b 是不是要爬梯子。 */
export const liftOn = (a, b) => { const l = a && b && a.slice(0, -1) === b.slice(0, -1) && IN.lifts.find(l => l.id === a.slice(0, -1)); return l ? [l, a.endsWith('a') ? 1 : 0] : null; };
export function board(o, [l, up]) { o.lift = { l, up, t: 0, len: abs(l.b[1] - l.a[1]) / 3.4 }; }
/** 爬一格，到了回傳 true。 */
export function ride(o, dt) {
  const { l, up } = o.lift, q = o.lift, A = up ? l.a : l.b, B = up ? l.b : l.a; q.t = Math.min(1, q.t + dt / q.len); const h = up ? Math.min(1, q.t / .92) : Math.max(0, (q.t - .08) / .92), e = l.lean ? h : up ? Math.max(0, (q.t - .85) / .15) : Math.min(1, q.t / .15);
  o.x = A[0] + (B[0] - A[0]) * e; o.z = A[2] + (B[2] - A[2]) * e; o.y = A[1] + (B[1] - A[1]) * h; o.act = 'climb'; o.phase = (o.phase || 0) + dt * 9; o.mv = 1; o.yaw = l.yaw ?? PI; o.zone = 'in'; if (q.t < 1) return false; o.lift = null; o.act = 'idle'; o.y = B[1]; o.mv = 0; return true;
}
/** 人在哪一座：gate 城門樓、keep 主塔、corner 其他塔和牆裡的走廊，不在室內就是 null。 */
export const where = o => o.zone !== 'in' ? null : o.z < -20 && o.z > -30.6 && abs(o.x) < 5 ? 'keep' : abs(o.x) < 12 && o.z > -9.4 && o.z < .6 ? 'gate' : 'corner';
/** 走在塔裡的樓梯上：頭頂有石頭蓋著，畫面要一起看穿。 */
export const covered = o => o.zone === 'in' || LAY.city && abs(o.y - CITY.h) < .5 && ctowers().some(t => t[4] && hypot(o.x - t[1], o.z - t[2]) < t[3] - SHELL + .1) || !!o.lift && !o.lift.l.open || IN.steps.some(({ a, b }) => { const ux = b[0] - a[0], uz = b[2] - a[2], t = ((o.x - a[0]) * ux + (o.z - a[2]) * uz) / (ux * ux + uz * uz); return t > .1 && t < .95 && hypot(o.x - a[0] - ux * t, o.z - a[2] - uz * t) < .7 && abs(a[1] + (b[1] - a[1]) * t - o.y) < 1; });

// ---- 剖面：每座建築有哪幾層 ----
/** 會被剖開的建築：[中心 x, z, 半寬, 半深（0 代表圓形，半寬當半徑）, 各層地板…]。最後一個值是 null 代表再往上就完整保留。模型和人物都讀這裡。 */
export function storeys() {
  const st = LAY.stage, o = [], K = LAY.keep, G = LAY.gate; if (!st) return [[K.x, K.z, 3.6, 5.2, .06]];
  o.push([K.x, (K.back + K.gal) / 2, K.w + (GRAND ? 3.6 : 2.8), (K.gal - K.back) / 2 + (GRAND ? 2.8 : .9), ...KEEPF.slice(0, min3(st))]);
  if (GRAND) { // 新城的塔外面是方的：照外牆剖，白塔連外挑的屋簷一起
    const X = LAY.wallOut, r = LAY.cr, q = r * .86 + .75; for (const s of [-1, 1]) o.push([s * G.tx, G.tz + FRONT / 2, G.r + .5, G.r + FRONT / 2 + .5, BASE, LEVEL], [s * X, LAY.back, q, q, BASE, LEVEL]);
    o.push([-X, LAY.wallZ, r + 1.35, r + 1.35, BASE, LEVEL], [X, LAY.wallZ, r + 1.1, 0, BASE, LEVEL]);
  } else if (st > 1) for (const s of [-1, 1]) o.push([s * G.tx, G.tz, G.r + .3, 0, BASE, LEVEL]);
  if (LAY.barb >= 2) for (const s of [-1, 1]) { o.push([s * BARB.tx, BARB.tz, BARB.tr + .3, 0, BASE, null], [s * BARB.x, 4.6, 1.1, 3.6, BASE, null]); }
  o.push([0, -3.75, st > 1 ? 11.4 : 5.8, 5.85, 0, LEVEL]); // 圓塔和外堡先比，剩下的都算城門樓
  if (st < 3) return o; const X = LAY.wallOut, z = (LAY.wallZ + LAY.back) / 2, d = (LAY.wallZ - LAY.back) / 2;
  for (const s of [-1, 1]) o.push([s * X, LAY.wallZ, LAY.cr + .4, 0, BASE, LEVEL], [s * X, LAY.back, LAY.cr * .86 + .4, 0, BASE, LEVEL], [s * X, z, 1.7, d, BASE, null], [s * X / 2 + s * 5, LAY.wallZ, X / 2 - 5, 1.7, BASE, null]);
  o.push([0, LAY.back, X, 1.7, BASE, null]); if (!LAY.city) return o;
  const C = CITY, m = (C.z + C.back) / 2, q = (C.z - C.back) / 2; for (const [, x, z, r, roof] of ctowers()) o.push([x, z, r + .3, 0, CLOW, roof ? C.h : null]);
  for (const s of [-1, 1]) o.push([s * C.x, m, 1.3, q, CLOW, null], [s * C.x / 2, C.z, C.x / 2, 1.3, CLOW, null]); o.push([0, C.back, C.x, 1.3, CLOW, null]); return o;
}
const min3 = v => Math.min(3, v);
/** 剖面可以選幾層。 */
export const levels = () => storeys().reduce((a, r) => Math.max(a, r.slice(4).filter(v => v !== null).length), 1);
/** 這座建築打開第 n 層時的地板高度；null 是不剖。沒有那麼高就停在最高的房間。 */
export const floorAt = (r, n) => r[Math.min(r.length - 1, 4 + n)];
/** (x, z) 在哪座建築裡。 */
export const within = (L, x, z) => L.find(r => r[3] ? abs(x - r[0]) < r[2] && abs(z - r[1]) < r[3] : hypot(x - r[0], z - r[1]) < r[2]);
