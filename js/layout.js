// 城堡尺寸與站位。模型、遊戲規則都從這裡取數字。
import { GRAND } from './mode.js';
import { clamp } from './util.js';
import { IN, LEVEL, furnish, rooms, indoor, loopAt } from './inside.js';
/** 內院地塊 [x, z, 朝向]。房子靠著城牆，各自轉向通往主塔的路，不排成行列。最後一格只安置舊檔的第七種建築。 */
export const PLOTS = [[-11.5,-20.6,.35],[10.2,-21.8,-.5],[-17.6,-20.8,1.25],[17.2,-23.4,-1.2],[-10.2,-27.4,1],[10,-28,-1],[-17.4,-28,.75]];
/** 每塊地門口踩出來的路，最後都接到城門通往主塔的大路。 */
export const TRAILS = [[[-8,-17]],[[6.6,-18.2]],[[-14.2,-17.8],[-9,-16.7]],[[13.5,-19.6],[9.5,-18.2]],[[-6.7,-23.4],[-6.4,-18.6]],[[5.9,-23.8],[5.9,-18.6]],[[-14,-24.1],[-7.4,-23.6],[-6.3,-18.4]]].map((L, i) => { const [x, z, a] = PLOTS[i]; return [[x + Math.sin(a) * 2.5, z + Math.cos(a) * 2.5], ...L, [x < 0 ? -2 : 2, -17.2 + i * .13]]; });
/** 這一點在不在已開放地塊的房子腳下。 */
const onLot = (x, z) => PLOTS.some(([a, b, r], i) => { if (i >= PLOT_LIMIT[LAY.city ? 4 : LAY.stage]) return false; const u = x - a, v = z - b, c = Math.cos(r), s = Math.sin(r); return Math.abs(u * c - v * s) < 2.4 && Math.abs(u * s + v * c) < 2.4; });
/** 側牆的尺寸，完整城堡是城堡的側牆，王城換成外城的側牆。x 牆中心、t 半厚、h 牆頂高、walk 走道的 x、foe 梯腳和梯頂的 x；lad 敵人架梯的 z。
 *  dz 是牆內木梯的 z（西、東），foot／top 是它的梯腳和牆頂的 x；way 是下了梯子往裡走的路。off 是城外的路線比完整城堡遠多少，cz／cr 是轉角的塔。 */
export const INSIDE = { lad: [-13, -17.5, -22.5], z: -10.2, foot: 21.85, top: 22.9, way: [[[-21.2, -10.2], [-21.2, -14.45], [-12.4, -14.45], [-11.4, -16.4], [-6, -17.4]], [[20.5, -10.2], [13.85, -10.2], [13.8, -13], [6, -17.4]]] };
export const SIDES = [{ ...INSIDE, x: 23.5, t: 1.15, h: 6.2, walk: 23.3, foe: [26.7, 24.55], dz: [-10.2, -10.2], off: 0, turn: [[29, 14.6, 15.5], [31, -4, -3.5]], cz: -4, cr: [5.5, 28], back: 13, near: 17, seen: 16 },
  { x: 38, t: .95, h: 4.8, walk: 37.85, foe: [41, 38.9], lad: [-9.5, -13.5, -17, 11.5], dz: [-9.8, -14], foot: 36.4, top: 37.4, off: 14, turn: [[44, 22.5, 23.5]], cz: 20, cr: [3.6, 42], back: 23, near: 34, seen: 28, arch: [24.9, 8.2],
    way: [[[-30.2, -9.8], [-30.2, 3.5], [-28.4, 7.8], [-24.9, 8.2], [-21.2, 8.2], [-18.5, 12.8]], [[30.2, -14], [30.2, 3], [28.2, 7.8], [24.9, 8.2], [21.2, 8.2], [18.5, 12.8]]] }];
/** 木寨到雙塔的木造側牆：矮、薄，路線同完整城堡，只有木寨西側要從帳篷前面繞。 */
SIDES.push({ ...SIDES[0], x: 24.1, t: .5, h: 3.4, walk: 23.2, foe: [26.1, 24.6] });
const CAMP = [[-21.2, -10.2], [-12.4, -10.6], [-9.6, -13.4], [-4, -13.4], [-3.4, -17.4]];
/** 現在會被攻打的那道側牆，跟著階段換。 */
export const SIDE = { ...SIDES[0] };
export const PLOT_LIMIT = [2,4,5,6,6];
export const LAY = {
  gate: { tx: 6.9, tz: -3.6, r: 4.6, back: -8.6, roof: 9.4 }, wallZ: -4, wallIn: 11, wallOut: 23.5, cr: 3.7, back: -32,
  city: 0, screenZ: 9, screenHalf: 2,
  portZ: -.75, doorZ: -7.2, stairX: 12.6, flag: { x: 3.6, z: -15.5 }, ladderFoot: -.7, spawnZ: 66, bays: [], barb: 0,
};
/** 主塔：w 半寬，front／back 前後牆面。頂樓往前挑出一條木造走道，弓弩手站在上面。 */
LAY.keep = { x: 0, z: -25.5, w: 4.1, front: -21.1, back: -29.9, gal: -19.5 };
export const KEEPF = [.16, 5.2, 10.4], KEEPH = 15.6, KEEPTOP = [0, 5.2, 10.4, KEEPH];
export const WALLH = [3.4, 6.2], TOWERH = 11, CORNERH = 9, WATCHH = 6.8;
/** 城門外堡：h 牆頂高、x 側牆中心、gate 外門的 z、stair 院子梯子的 z、tx／tz／tr 轉角小塔。 */
export const BARB = { h: 3.6, x: 4.95, gate: 9.6, stair: 5.2, tx: 5.3, tz: 9.4, tr: 1.9 };
/** 王城的外城牆：z 正面中心、h 牆頂高（比內牆低）、x 側牆、back 後牆、spur 階梯牆的 x、lad 架梯位置、x0 牆內梯子的 x、street 街道的 x、haul 東西兩側百姓搬箭走的 x、nest 牆內箭塔的平台。 */
export const CITY = { z: 20, h: 4.8, x: 38, back: -38.5, spur: 23.5, lad: [9.2, 13, 17, 20.4], x0: 11.2, street: 30.2, haul: { '-1': -28.7, 1: 31.9 }, nest: { x: 15, y: 7.6, z: 17.5 } };
/** 階梯牆在 z 的高度：從角塔頂一路降到外城牆。 */
export const spurY = z => clamp(CORNERH - (CORNERH - CITY.h) * (z + 1.1) / 19.7, CITY.h, CORNERH);
/** 外堡通往城門塔的樓梯藏在塔裡，上面的地板在這裡有洞。 */
const well = (a, z) => LAY.barb > 0 && abs(a - 4.55) < .34 && z > -2.4 && z < .8;
/** 外挑棚：第二級木棚起才有，一間一間隔開，中間留給雲梯。回傳每間中心的 x。 */
export const BAYW = .75, GAPS = [16.5, 19.4, 13.6];
export const bayList = (lv, st) => lv > 1 ? [12.15, 15.05, 17.95, 20.85].slice(0, st > 2 ? 3 : 4).flatMap(x => [-x, x]) : [];
/** o 在哪一間外挑棚裡，不在就是 null。 */
export const bayOf = o => { if (!(o.z > -3.6) || abs(o.y - wallTop()) > 1.2) return null; for (const b of LAY.bays) if (abs(o.x - b) < BAYW) return b; return null; };
/** 進出外挑棚都要經過牆頂的缺口。回傳要先走到的點，可以直走就是 null。 */
export function viaBay(o, p) { const a = bayOf(o), b = bayOf(p); if (a === b) return null; if (a !== null) return { x: a, y: o.y, z: -4.3 }; return abs(o.x - b) < .22 ? null : { x: b, y: p.y, z: -4.3 }; }
export const wallTop = () => WALLH[LAY.stage >= 3 ? 1 : 0];

const A = Math.PI / 6, G = LAY.gate, posts = [];
const add = (id, kind, x, y, z, face, o = {}) => posts.push({ id, kind, x, y, z, face, ...o });
const ringAt = (cx, k) => ({ x: cx + Math.sin(k * A) * (G.r - 1.15), y: TOWERH, z: G.tz + Math.cos(k * A) * (G.r - 1.15), face: k * A });
// 城門上的站位會隨階段搬家：at[階段]，st 是開放的階段
const gatePost = (id, st, ...at) => add(id, 'bow', 0, 0, 0, 0, { gate: 1, st, at });
const flatAt = (x, y, z) => ({ x, y, z, face: 0 });
gatePost('C1', 0, flatAt(-1.2, 4.4, -3.75), flatAt(-1.95, 8, -.6), flatAt(-1.1, 9.4, -.6)); gatePost('C2', 0, flatAt(1.2, 4.4, -3.75), flatAt(1.95, 8, -.6), flatAt(1.1, 9.4, -.6));
gatePost('L1', 1, 0, flatAt(-3.9, 8, -.6), ringAt(-G.tx, -1)); gatePost('R1', 1, 0, flatAt(3.9, 8, -.6), ringAt(G.tx, 0));
gatePost('L2', 2, 0, 0, ringAt(-G.tx, -2)); gatePost('R2', 2, 0, 0, ringAt(G.tx, 1)); gatePost('R3', 2, 0, 0, ringAt(G.tx, -1));
[[-3.2, 9.6], [3.2, 9.6], [-1, 9.6], [1, 9.6], [-4.95, 6.8], [4.95, 6.8]].forEach(([x, z], i) => add('B' + (i + 1), i < 4 ? 'bow' : 'sword', x, BARB.h, z, 0, { st: 1, need: 'barb' }));
for (const [s, k] of [[-1, 'L'], [1, 'R']]) {
  const w = i => { const x = LAY.wallIn + .5 + 1 + i * 2; return s * (s < 0 ? LAY.wallOut - (.5 + 1 + (5 - i) * 2) : x); };
  [1, 2, 3].forEach((i, n) => add('W' + k + (n + 1), 'bow', w(i), 0, LAY.wallZ + .15, 0, { side: k }));
  add('S' + k + '1', 'sword', w(4), 0, LAY.wallZ - .45, 0, { side: k }); add('S' + k + '2', 'sword', w(0) + s * .6, 0, LAY.wallZ - .45, 0, { side: k });
  [-.8, .8].forEach((q, n) => add('T' + k + (n + 1), 'bow', s * LAY.wallOut + q, WATCHH, LAY.wallZ + .55, 0, { need: 'watch' + k }));
}
for (const [s, k] of [[-1, 'L'], [1, 'R']]) for (const [i, z] of [-12.4, -15.3, -20, -25].entries()) add('V' + k + (i + 1), i === 1 ? 'sword' : 'bow', s * 23.55, 6.2, z, s * Math.PI / 2, { only: 3 }); // 側牆頂，王城之前都用得到
for (const [s, k] of [[-1, 'L'], [1, 'R']]) for (const [i, z] of [-11.4, -8, -15.4, 13.6, 9.6].entries()) add('U' + k + (i + 1), i % 3 === 1 ? 'sword' : 'bow', s * 37.95, 4.8, z, s * Math.PI / 2, { st: 4, only: 4 }); // 外城側牆頂
[[-1.5, -11.6], [1.5, -11.6], [0, -12.8], [-3, -13], [3.2, -12.6], [0, -14.8]].forEach(([x, z], i) => add('Y' + (i + 1), 'sword', x, 0, z, 0, { yard: 1, need: i > 2 ? 'barracks' : null }));
[-2, 0, 2].forEach((x, i) => add('K' + (i + 1), 'bow', x, KEEPH, -20.2, 0, { st: 3 })); // 主塔頂，全城最高
[-3, 3, -7.2, 7.2, -15, 15, -18.7, 18.7].forEach((x, i) => add('O' + (i + 1), 'bow', x, CITY.h, CITY.z + .25, 0, { st: 4 })); [-10.4, 10.4, -21.6, 21.6].forEach((x, i) => add('O' + (i + 9), 'sword', x, CITY.h, CITY.z - .1, 0, { st: 4 })); // 外城牆
export const POSTS = posts;
export const HERO = { x: 0, y: 0, z: 0 };
const { abs, hypot, min, round } = Math;
/** 機械：操作的人站的地方，r 是伸手範圍。隨階段搬家，還沒有的就不在裡面。 */
export const MACH = {};
/** 攻城器具槽位：石牆蓋好才有。at 是器具中心，only 限制能放哪種。 */
export const SLOTS = { EL: { n: '西角塔', at: [-23.5, CORNERH, -4.1] }, ER: { n: '東角塔', at: [23.5, CORNERH, -4.1] }, EY: { n: '內院空地', at: [-9.2, 0, -13.8], only: 'cat' } };
/** 醫療帳篷：beds 是每張床的中心，床頭朝帳篷。後兩張在帳篷裡面。 */
export const MED = { x: 16.7, z: -16.2, r: 2.1, h: .3, beds: [[14.6, -12.1], [16, -12.1], [17.4, -12.1], [18.8, -12.1], [16, -16], [17.4, -16]] };
for (const p of posts) p.x0 = p.x;
/** 切換階段：城門尺寸、門的位置、主角、守軍站位、機械和可走的地方一起換。 */
export function applyStage(n) {
  LAY.city = n > 3 ? 1 : 0; Object.assign(SIDE, SIDES[LAY.city ? 1 : n > 2 ? 0 : 2]); if (!n) SIDE.way = [CAMP, SIDE.way[1]]; n = min(n, 3); LAY.spawnZ = LAY.city ? 76 : 66; LAY.stage = n; const i = min(n, 2), W = wallTop(); [G.back, G.roof, LAY.doorZ, LAY.gateHalf] = [[-5.2, 4.4, -4, 2.6], [-8.6, 8, -7.2, 5.4], [-8.6, 9.4, -7.2, 11]][i];
  Object.assign(HERO, [{ x: 0, y: 4.4, z: -4.5 }, { x: 0, y: 8, z: -2.8 }, { x: 0, y: 9.4, z: -2 }][i]); for (const p of posts) { if (p.at && p.at[i]) Object.assign(p, p.at[i]); if (p.id[0] === 'V') { p.y = W; p.only = LAY.city ? 3 : n; } if (p.side) p.x = n > 2 ? clamp(p.x0, -19.2, 19.2) : p.x0; if (p.id[0] === 'T') { const q = p.x0 - Math.sign(p.x0) * LAY.wallOut; Object.assign(p, n > 2 ? { x: p.x0 + q * 1.3, y: CORNERH, z: -1.9 } : { x: p.x0, y: WATCHH, z: LAY.wallZ + .55 }); } }
  LAY.run = round(W / .42) * .42; LAY.barrX = n > 2 ? -17 : -15.5; // 上牆樓梯的長度、兵舍位置
  for (const k in MACH) delete MACH[k]; MACH.door = { x: 0, y: 0, z: LAY.doorZ - 2.4, r: 2.2 }; MACH.keep = { x: 0, y: 0, z: -19.7, r: 1.9 }; // 塔門前
  MACH.rack = { x: 9.6, y: 0, z: [-7.15, -8.05, -10.05][i], r: 1.25, back: [.95, .95, 1][i] }; // 武器架：人站的地方，架子在他身後 back 公尺、靠著牆
  if (n) Object.assign(MACH, { winch: { x: .9, y: LEVEL, z: -2, r: .95 }, inner: { x: .9, y: LEVEL, z: -5.1, r: .8 }, stone: { x: 0, y: LEVEL, z: -3.7, r: 1.1 } }); // 都在城門樓樓上
  furnish(n); if (n > 2) for (const k in SLOTS) { const [x, y, z] = SLOTS[k].at; MACH[k] = { x, y, z: z - (k === 'EY' ? 2.6 : 2), r: 1.5 }; }
}
/** 站位屬於哪一片：donjon 主塔頂、top 城門和塔頂、wL／wR 城牆、kL／kR 瞭望台或角塔、yard 內院。 */
export const groupOf = p => p.id[0] === 'V' ? 's' + p.id[1] : p.id[0] === 'U' ? 'cS' + p.id[1] : p.id[0] === 'O' ? 'cF' : p.id[0] === 'B' ? p.z > 8.7 ? 'bF' : p.x < 0 ? 'bL' : 'bR' : p.id[0] === 'K' ? 'donjon' : p.yard ? 'yard' : p.side ? 'w' + p.side : p.id[0] === 'T' ? 'k' + p.id[1] : 'top';

// ---- 走得到的地方 ----
// 每塊地面是 [高度, 區域 zone, 分區 reg]。zone 給戰鬥判定用，reg 相同代表可以直線走過去；reg 是「低>高」時代表斜坡，兩端是路點名稱。
const HOLE = [8.4, 9.9], CH = [21, 21.7], stairY = z => { const W = wallTop(); return clamp(W * (1 + (z + 5.5) / LAY.run), 0, W); };
const box = (B, x, z) => B.some(b => abs(x - b[0]) < b[2] && abs(z - b[1]) < b[3]);
const YARD = [[MED.x, MED.z, MED.r, MED.r * 1.3], [7.5, -14, 1.3, 1.3], [LAY.flag.x, LAY.flag.z, 1.3, 1.3]], BLOCK = [[[0, -25.5, 3.4, 5], [-16.5, -16, 2, 2.4], [-6, -17, 1.2, 1.2]], [[0, -25.5, 5, 5]], [[0, -25.5, 5, 5]]].map(b => [...b, ...YARD]);
/** 在塔頂走直線會踩進樓梯口的話，回傳要先繞到的轉角。 */
export function viaHole(o, p) {
  if (o.y < 7.5 || LAY.stage < 1) return null; const top = (x, z) => floors(x, z).find(f => f[0] > 7.5 && abs(f[0] - o.y) < .3 && !f[2].includes('>') && f[2][0] !== 'k'), A = top(o.x, o.z), B = A && top(p.x, p.z); if (!B || A[2] !== B[2] || floors(p.x, p.z).some(f => f[2].includes('>'))) return null;
  const s = Math.sign(p.x) || 1, H = [...LAY.barb ? [[4.21, 4.89, -2.4, .3]] : [], ...LAY.stage > 1 ? [[HOLE[0], HOLE[1], -5.05, -3.75]] : []].map(([a, b, c, d]) => s > 0 ? [a, b, c, d] : [-b, -a, c, d]);
  const hit = (a, b, h) => { for (let i = 0; i <= 30; i++) { const x = a.x + (b.x - a.x) * i / 30, z = a.z + (b.z - a.z) * i / 30; if (x > h[0] - .02 && x < h[1] + .02 && z > h[2] - .02 && z < h[3] + .02) return true; } return false; }, h = H.find(h => hit(o, p, h)); if (!h) return null;
  let b = null, d = 1e9; for (const x of [h[0] - .2, h[1] + .2]) for (const z of [h[2] - .2, h[3] + .2]) { const c = { x, z }, near = hypot(x - o.x, z - o.z); if (near < .14 || !top(x, z) || H.some(q => hit(o, c, q))) continue; const q = near + hypot(x - p.x, z - p.z) + (hit(c, p, h) ? 1 : 0); if (q < d) { d = q; b = c; } } return b;
}
export function floors(x, z) {
  const st = LAY.stage, a = abs(x), s = x < 0 ? 'L' : 'R', o = [], W = wallTop(), foot = -5.5 - LAY.run, onStair = abs(a - LAY.stairX) < .8 && z > foot - .15 && z < -5.1, wide = z > -5.05 && z < -3.75;
  if (a > [2.7, 5.75, 11.1, 11.1][st] && a < (st > 2 ? 20 : 22.85) && z > -5.25 && z < -3.65) o.push([W, s, 'w' + s]);
  if (z > -3.7 && z < -1.85) for (const b of LAY.bays) if (abs(x - b) < (z > -3 ? .5 : .32)) o.push([W, s, 'w' + s]);
  if (onStair) { const y = stairY(z); o.push(y > W - .1 ? [y, s, 'w' + s] : y < .3 ? [y, 'yard', 'yard'] : [y, 'stairs', `e${s}>d${s}`]); }
  if (st === 0) { if (a < 2.6 && z > -5.1 && z < -3.2) o.push([4.4, 'top', 'roof']); else if (a >= 2.5 && a < 3.9 && z > -5.1 && z < -3.65) o.push([W + clamp((3.9 - a) / 1.3, 0, 1), 'top', `c${s}>a${s}`]); }
  if (st === 1) { if (a > 4.6 && a < 11.2 && z > -6.55 && z < -5.2) o.push([W + (8 - W) * clamp((10.6 - a) / 5.2, 0, 1), 'top', a > 10.6 ? 'w' + s : a < 5.4 ? 'roof' : `b${s}>a${s}`]); if (a < 4.75 && z > -7.8 && z < -.15 && !well(a, z)) o.push([8, 'top', 'roof']); }
  if (st > 1) {
    if (a < 2.2 && z > -7.9 && z < -.2) o.push([9.4, 'top', 'roof']); if (a > 1.2 && a < 3.4 && z > -4.2 && z < -3) o.push([9.4 + 1.6 * clamp((a - 1.4) / 1.6, 0, 1), 'top', a > 3 ? 't' + s : `r${s}>q${s}`]);
    if (hypot(a - G.tx, z - G.tz) < 3.75 && !(wide && a > HOLE[0] && a < HOLE[1]) && !well(a, z)) o.push([TOWERH, 'top', 't' + s]);
    if (wide && a > HOLE[0] - .1 && a < 11.6) o.push([W + (TOWERH - W) * clamp((11.5 - a) / 3, 0, 1), 'top', `b${s}>u${s}`]); // 塔內樓梯
  }
  if (LAY.barb && z > -2.6 && st) { // 外堡：兩側、正面、轉角小塔、塔裡的樓梯
    const top = st > 1 ? TOWERH : 8; if (well(a, z)) o.push([BARB.h + (top - BARB.h) * clamp((.6 - z) / 2.9, 0, 1), z > .6 ? 'B' : 'top', z > .6 ? 'b' + s : `x${s}>v${s}`]);
    else if (abs(a - 4.9) < .6 && z > .6 && z < 8.7) o.push([BARB.h, 'B', 'b' + s]); else if (a < 5.5 && z >= 8.7 && z < 10 || LAY.barb > 2 && z >= 8.7 && hypot(a - BARB.tx, z - BARB.tz) < BARB.tr - .45) o.push([BARB.h, 'B', 'bF']);
  }
  if (st > 2) { const c = hypot(a - LAY.wallOut, z - LAY.wallZ) < 2.95; if (c && !(wide && a > CH[0] && a < CH[1])) o.push([CORNERH, 'top', 'k' + s]); if (wide && a > 19.5 && a < CH[1] + .1) o.push([W + (CORNERH - W) * clamp((a - 19.6) / 2.1, 0, 1), 'top', `i${s}>j${s}`]); }
  if (LAY.city && z > -1.2) { // 外城牆和階梯牆
    if (a < CITY.x - .9 && z > CITY.z - .8 && z < CITY.z + .55 || hypot(a - 4.5, z - CITY.z - .7) < 1.6 || !GRAND && hypot(a - CITY.spur, z - CITY.z - .7) < 1.7) o.push([CITY.h, 'C', 'cF']);
    else if (!GRAND && abs(a - CITY.spur) < .6 && z > -1.1 && z <= CITY.z - .8) o.push([spurY(z), z > 9 ? 'C' : 'top', `pp${s}>oo${s}`]);
  }
  rooms(x, z, o); if (st > 2 && a > 20.7 && a < 22.1 && z <= -19 && z > -28.65) o.push([0, 'yard', 'yard']); // 沿著側牆走到後方角塔
  const yz = st === 0 ? (a < 2.9 ? -6.1 : -6.4) : a < (st === 1 ? 6 : 11.7) ? -9.3 : a < 11.5 ? -7.4 : -6.4;
  if (a < 22.3 && z > (a < 5 ? -20.4 : -19) && z < yz && !box(BLOCK[min(st, 2)], x, z) && !onLot(x, z) && !(st > 0 && LAY.barr && box([[LAY.barrX, -11.3, 3.2, 2.6]], x, z)) && !(st > 2 && box([[-9.2, -13.8, 1.3, 1.9]], x, z)) && !(onStair && stairY(z) > .55)) o.push([0, 'yard', 'yard']);
  return o;
}

// ---- 守軍可以擺在哪裡 ----
// 位置存成 { x, z, g }，g 是 groupOf 的那幾片。瞭望台走不上去，所以不在 floors() 裡，另外算。
const KEEP = ['roof', 'tL', 'tR'];
export function stands(x, z) {
  const o = [], st = LAY.stage, s = x < 0 ? 'L' : 'R', a = abs(x), F = floors(x, z); for (const l of IN.loops) if (hypot(l.x - x, l.z - z) < .45) o.push([l.y, l.g]); if (a < .8 && z < -20.3) return o;
  for (const [y, , r] of F) { if (F.some(f => f[0] > y && f[0] - y < .8)) continue; /* 樓梯腳疊著的地方，站了會被墊高 */ if (r.includes('>') || r[0] === 'g' || indoor(r) || r[0] === 'k' && abs(a - LAY.wallOut) < 1.6 && abs(z + 4.1) < 1.8 || r === 'hT') continue; o.push([y, KEEP.includes(r) ? 'top' : r]); }
  if (st < 3 && LAY.watch && LAY.watch[s] && abs(a - LAY.wallOut) < 1.15 && abs(z - LAY.wallZ - .2) < .75) o.push([WATCHH, 'k' + s]);
  if (st > 2 && z > -20.5 && z < -19.9 && [-2, 0, 2].some(p => abs(x - p) < .3)) o.push([KEEPH, 'donjon']); return o;
}
/** 太近就算擠到。相鄰兩區接在一起、高度一樣時也要互相讓位。 */
const GAP = .8, clash = (x, z, g, list) => list.some(q => hypot(q.x - x, q.z - z) < GAP && (q.g === g || !indoor(g) && !indoor(q.g) && abs((standAt(q) || [99])[0] - (standAt({ x, z, g }) || [-99])[0]) < 1));
export const standAt = p => stands(p.x, p.z).find(s => s[1] === p.g);
let tileKey = '', tileList = [];
/** 每一格站得了人的地方 [x, y, z, g]，擺人時畫出來，也用來找最近的空位。 */
export function tiles() {
  const k = [LAY.stage, LAY.barr, LAY.bays.length, LAY.barb, LAY.city, LAY.watch && LAY.watch.L, LAY.watch && LAY.watch.R].join(); if (k === tileKey) return tileList; tileKey = k; tileList = [];
  for (let x = LAY.city ? -38.4 : -26; x <= (LAY.city ? 38.4 : 26); x += .4) for (let z = LAY.city ? -39 : -33; z < (LAY.city ? 21.8 : LAY.barb ? 10.2 : 0); z += .4) for (const [y, g] of stands(x, z)) tileList.push([x, y, z, g]); tileList = tileList.filter(t => !indoor(t[3])); for (const l of IN.loops) tileList.push([l.x, l.y, l.z, l.g]); return tileList;
}
/** 把位置修正到同一片裡最近的空位。整片都滿了就退到內院。 */
export function fit(p, list) {
  { const l = loopAt(p); if (l) p = { x: l.x, z: l.z, g: l.g }; else if (indoor(p.g)) { const [b] = IN.loops.filter(l => l.g.slice(0, 2) === p.g.slice(0, 2) && !clash(l.x, l.z, l.g, list)).sort((a, b) => hypot(a.x - p.x, a.z - p.z) - hypot(b.x - p.x, b.z - p.z)); if (b) return { x: b.x, z: b.z, g: b.g }; } } // 箭孔後面只站得下一個人，站正
  if (standAt(p) && !clash(p.x, p.z, p.g, list)) return { x: p.x, z: p.z, g: p.g };
  for (const g of [p.g, 'yard']) { let b = null, d = 1e9; for (const [x, , z, t] of tiles()) if (t === g) { const q = hypot(x - p.x, z - p.z); if (q < d && !clash(x, z, g, list)) { d = q; b = { x, z, g }; } } if (b) return b; } return { x: 0, z: -11, g: 'yard' };
}
/** 路點網：[名稱, x, y, z, 分區]，左右對稱的寫一次。 */
export function navOf() {
  floors(0, 0); // 外堡或瞭望台有變時，先把室內重排
  const st = LAY.stage, W = wallTop(), N = { door: [0, 0, LAY.doorZ - 2.5, 'yard'], yard: [0, 0, -11, 'yard'], flag: [3.6, 0, -13.6, 'yard'], keep: [0, 0, -18.4, 'yard'], med: [13.85, 0, -12.6, 'yard'] }, E = [['door', 'yard'], ['yard', 'flag'], ['yard', 'keep'], ['med', 'fR'], ['med', 'eR']], foot = -5.5 - LAY.run - .5;
  const both = (P, L) => { for (const [k, s] of [['L', -1], ['R', 1]]) { for (const [n, a, y, z, r] of P) N[n + k] = [s * a, y, z, r === 'roof' || r === 'yard' ? r : r + k]; for (const [a, b] of L) E.push([N[a] ? a : a + k, N[b] ? b : b + k]); } };
  const R = [[0, 4.4, -4.4], [0, 8, -2.6], [0, 9.4, -1.8]][min(st, 2)]; N.roof = [...R, 'roof'];
  both([['d', 12.6, W, -4.6, 'w'], ['e', 12.6, 0, foot, 'yard'], ['f', 6, 0, -11, 'yard'], ['g', 15.5, W, -4.6, 'w'], ['h', 17.5, W, -4.6, 'w'], ['i', 19.3, W, -4.6, 'w']], [['d', 'e'], ['e', 'f'], ['f', 'yard'], ['f', 'door'], ['d', 'g'], ['g', 'h'], ['h', 'i']]);
  if (st === 0) both([['a', 2.3, 4.4, -4.4, 'roof'], ['c', 4.1, W, -4.4, 'w']], [['roof', 'a'], ['a', 'c'], ['c', 'd']]);
  if (st > 0) { N.stone = st > 1 ? [0, 9.4, -6.9, 'roof'] : [0, 8, -5.2, 'roof']; E.push(['roof', 'stone']); }
  if (st === 1) both([['a', 4.4, 8, -5.9, 'roof'], ['b', 10.85, W, -5.9, 'w'], ['c', 10.9, W, -4.6, 'w'], ['w', 7.4, W, -4.6, 'w']], [['stone', 'a'], ['roof', 'a'], ['a', 'b'], ['b', 'c'], ['c', 'w'], ['c', 'd']]);
  if (st > 1) both([['r', 1.1, 9.4, -3.6, 'roof'], ['q', 3.5, 11, -3.6, 't'], ['t', 6.9, 11, -3, 't'], ['m', 6.9, 11, -6, 't'], ['u', 8.2, 11, -4.4, 't'], ['b', 11.8, W, -4.4, 'w']], [['roof', 'r'], ['stone', 'r'], ['r', 'q'], ['q', 't'], ['t', 'm'], ['q', 'm'], ['t', 'u'], ['m', 'u'], ['u', 'b'], ['b', 'd']]);
  if (LAY.barb && st) { both([['v', 4.55, st > 1 ? TOWERH : 8, -2.75, st > 1 ? 't' : 'roof'], ['x', 4.6, BARB.h, .95, 'b'], ['y', 4.95, BARB.h, 8.3, 'b']], [['v', 'x'], ['x', 'y'], ['v', st > 1 ? 't' : 'roof'], ['v', st > 1 ? 'q' : 'a']]); for (const [k, s] of [['L', -1], ['R', 1]]) { N['z' + k] = [s * 4.95, BARB.h, 9.3, 'bF']; E.push(['y' + k, 'z' + k]); } E.push(['zL', 'zR']); }
  if (st > 2) { both([['j', 22, CORNERH, -4.4, 'k'], ['k', 23.5, CORNERH, -6.1, 'k'], ['l', 22.3, CORNERH, -2.6, 'k']], [['i', 'j'], ['j', 'k'], ['j', 'l']]); N.EY = [-9.2, 0, -16.4, 'yard']; N.y2 = [-11.7, 0, -11, 'yard']; N.y3 = [-11.7, 0, -16.4, 'yard']; E.push(['fL', 'y2'], ['eL', 'y2'], ['y2', 'y3'], ['y3', 'EY']); }
  if (LAY.city) { both([['ss', 13, CITY.h, CITY.z, 'c'], ['pp', CITY.spur, CITY.h, CITY.z - .6, 'c']], [['pp', 'ss']]); if (!GRAND) both([['oo', CITY.spur, CORNERH, -1.45, 'k']], [['oo', 'l'], ['oo', 'pp']]); for (const k of ['ssL', 'ssR', 'ppL', 'ppR']) N[k][3] = 'cF'; N.cc = [0, CITY.h, CITY.z, 'cF']; E.push(['ssL', 'cc'], ['cc', 'ssR']); }
  Object.assign(N, IN.N); E.push(...IN.E); return { N, E };
}
applyStage(0);

/** 新城草院裡擋路的長屋：[x, z, 半寬, 半長, 轉向]。模型的位置在 grand.js 的 HOUSES，前兩棟要對得上。 */
export const HUTS = [[-10.6, 11.6, 3.5, 5.2, .95], [9.4, 11.2, 3.4, 4.9, 1.45]];
/** 走進長屋的人順著牆邊滑開，回傳有沒有被推。 */
export function roundHut(o) {
  let hit = false; if (o.z < 4 || o.z > 18) return hit; for (const [x, z, w, l, r] of HUTS) { const c = Math.cos(r), s = Math.sin(r), dx = o.x - x, dz = o.z - z, u = (dx * c - dz * s) / w, v = (dx * s + dz * c) / l, q = Math.hypot(u, v); if (q >= 1) continue; hit = true;
    const a = Math.atan2(u, v), far = (1 - q) * 3.4, k = (o.vx || 0) * (c * Math.cos(a) - s * Math.sin(a)) - (o.vz || 0) * (s * Math.cos(a) + c * Math.sin(a)) >= 0 ? 1 : -1, b = a + k * Math.min(.25, far * .16), U = Math.sin(b) * w * 1.001, W = Math.cos(b) * l * 1.001; o.x = x + U * c + W * s; o.z = z - U * s + W * c; }
  return hit;
}
