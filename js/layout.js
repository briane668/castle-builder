// 城堡尺寸與站位。模型、遊戲規則都從這裡取數字。
export const LAY = {
  gate: { tx: 6.9, tz: -3.6, r: 4.6, back: -8.6, roof: 9.4 }, wallZ: -4, wallIn: 11, wallOut: 23.5, cr: 3.7, back: -32,
  portZ: -.75, doorZ: -7.2, bridge: { pier: 5.7, end: 11.2 }, stairX: 12.6, hall: { x: 0, z: -25.5 }, flag: { x: 3.6, z: -15.5 }, bankZ: 11.4, moatIn: 1.6, ladderFoot: -.7, spawnZ: 66,
};
export const WALLH = [3.4, 6.2], TOWERH = 11, CORNERH = 9, WATCHH = 6.8;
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
for (const [s, k] of [[-1, 'L'], [1, 'R']]) {
  const w = i => { const x = LAY.wallIn + .5 + 1 + i * 2; return s * (s < 0 ? LAY.wallOut - (.5 + 1 + (5 - i) * 2) : x); };
  [1, 2, 3].forEach((i, n) => add('W' + k + (n + 1), 'bow', w(i), 0, LAY.wallZ + .15, 0, { side: k }));
  add('S' + k + '1', 'sword', w(4), 0, LAY.wallZ - .45, 0, { side: k }); add('S' + k + '2', 'sword', w(0) + s * .6, 0, LAY.wallZ - .45, 0, { side: k });
  [-.8, .8].forEach((q, n) => add('T' + k + (n + 1), 'bow', s * LAY.wallOut + q, WATCHH, LAY.wallZ + .55, 0, { need: 'watch' + k }));
}
[[-1.5, -11.6], [1.5, -11.6], [0, -12.8], [-3, -13], [3.2, -12.6], [0, -14.8]].forEach(([x, z], i) => add('Y' + (i + 1), 'sword', x, 0, z, 0, { yard: 1, need: i > 2 ? 'barracks' : null }));
export const POSTS = posts;
export const HERO = { x: 0, y: 0, z: 0 };
/** 切換階段：城門尺寸、門的位置、主角和守軍站位一起換。 */
export function applyStage(n) {
  LAY.stage = n; const i = Math.min(n, 2); [G.back, G.roof, LAY.doorZ, LAY.gateHalf] = [[-5.2, 4.4, -4, 2.6], [-8.6, 8, -7.2, 5.4], [-8.6, 9.4, -7.2, 11]][i];
  Object.assign(HERO, [{ x: -5, y: WATCHH, z: -5.2 }, { x: 0, y: 8.45, z: -.75 }, { x: -G.tx, y: TOWERH + .45, z: G.tz + 3.35 }][i]); for (const p of posts) if (p.at && p.at[i]) Object.assign(p, p.at[i]);
}
export const postY = (p, up) => p.side ? wallTop(up, p.side) : p.y;
applyStage(0);

// ==== 城主試玩場（石門階段）====
const W = WALLH[0], ROOF = 8, { abs } = Math, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
/** 機械：城門頂投石口和弩砲、牆上絞盤、內院城門。z 是操作的人站的地方。 */
export const MACH = { stone: { x: 0, y: ROOF, z: -5.2, r: 1.9 }, bal: { x: 3.7, y: ROOF, z: -3.9, r: 1.3 }, winch: { x: -10.9, y: W, z: -4.7, r: 1.3 }, door: { x: 0, y: 0, z: -9.6, r: 2.2 } };
// ---- 走得到的地方：每塊是一個範圍加一個高度，靠近且高度接得上就能走過去 ----
const blocks = [[-17.5, -20, 3, 4], [0, -25.5, 4.4, 6.2], [15.5, -12.5, 2.8, 2.6], [15, -22, 2, 2.4], [7.5, -14, 1.3, 1.3], [LAY.flag.x, LAY.flag.z, 1.3, 1.3]];
const stairY = z => clamp(W * (1 + (z + 5.5) / 3.36), 0, W), rampY = a => W + (ROOF - W) * clamp((10.6 - a) / 5.2, 0, 1);
export function floors(x, z) { // 這一點上下有哪些地面
  const a = abs(x), o = [], onStair = abs(a - LAY.stairX) < .8 && z > -9 && z < -5.1;
  if (a > 5.75 && a < 22.6 && z > -5.25 && z < -3.95) o.push([W, x < 0 ? 'L' : 'R']);
  if (onStair) { const y = stairY(z); o.push([y, y > W - .1 ? (x < 0 ? 'L' : 'R') : y < .3 ? 'yard' : 'stairs']); }
  if (a > 4.6 && a < 11.2 && z > -6.55 && z < -5.2) o.push([rampY(a), 'top']);
  if (a < 4.75 && z > -7.8 && z < -.15) o.push([ROOF, 'top']);
  if (a < 22.3 && z > -19 && z < (a < 6 ? -9.3 : a < 11.5 ? -7.4 : -6.4) && !blocks.some(b => abs(x - b[0]) < b[2] && abs(z - b[1]) < b[3]) && !(onStair && stairY(z) > .55)) o.push([0, 'yard']);
  return o;
}
