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
