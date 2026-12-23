// 城堡尺寸與站位。模型、遊戲規則都從這裡取數字。
export const LAY = {
  gate: { tx: 6.9, tz: -3.6, r: 4.6, back: -8.6, roof: 9.4 }, wallZ: -4, wallIn: 11, wallOut: 23.5, cr: 3.7, back: -32,
  portZ: -.75, doorZ: -7.2, bridge: { pier: 5.7, end: 11.2 }, stairX: 12.6, hall: { x: 0, z: -25.5 }, flag: { x: 3.6, z: -15.5 }, bankZ: 11.4, moatIn: 1.6, ladderFoot: -.7, spawnZ: 66,
};
export const WALLH = [3.4, 6.2], TOWERH = 11, CORNERH = 9;
export const wallTop = (up, s) => WALLH[up['wall' + s]];

const A = Math.PI / 6, G = LAY.gate, posts = [];
const add = (id, kind, x, y, z, face, o = {}) => posts.push({ id, kind, x, y, z, face, ...o });
const onRing = (id, cx, cz, r, h, k, o) => add(id, 'bow', cx + Math.sin(k * A) * (r - 1.15), h, cz + Math.cos(k * A) * (r - 1.15), k * A, o);
onRing('L1', -G.tx, G.tz, G.r, TOWERH, -1, { gate: 1 }); onRing('L2', -G.tx, G.tz, G.r, TOWERH, -2, { gate: 1 });
onRing('R1', G.tx, G.tz, G.r, TOWERH, 0, { gate: 1 }); onRing('R2', G.tx, G.tz, G.r, TOWERH, 1, { gate: 1 }); onRing('R3', G.tx, G.tz, G.r, TOWERH, -1, { gate: 1 });
add('C1', 'bow', -1.1, G.roof, -.6, 0, { gate: 1 }); add('C2', 'bow', 1.1, G.roof, -.6, 0, { gate: 1 });
for (const [s, k] of [[-1, 'L'], [1, 'R']]) {
  const w = i => { const x = LAY.wallIn + .5 + 1 + i * 2; return s * (s < 0 ? LAY.wallOut - (.5 + 1 + (5 - i) * 2) : x); };
  [1, 2, 3].forEach((i, n) => add('W' + k + (n + 1), 'bow', w(i), 0, LAY.wallZ + .15, 0, { side: k }));
  add('S' + k + '1', 'sword', w(4), 0, LAY.wallZ - .45, 0, { side: k }); add('S' + k + '2', 'sword', w(0) + s * .6, 0, LAY.wallZ - .45, 0, { side: k });
  [0, s, s * 2].forEach((q, n) => onRing('T' + k + (n + 1), s * LAY.wallOut, LAY.wallZ, LAY.cr, CORNERH, q, { need: 'tower' + k }));
}
[[-1.5, -11.6], [1.5, -11.6], [0, -12.8], [-3, -13], [3.2, -12.6], [0, -14.8]].forEach(([x, z], i) => add('Y' + (i + 1), 'sword', x, 0, z, 0, { yard: 1, need: i > 2 ? 'barracks' : null }));
export const POSTS = posts;
export const HERO = { x: -G.tx + Math.sin(0) * 3.4, y: TOWERH + .45, z: G.tz + 3.35 };
export const postY = (p, up) => p.side ? wallTop(up, p.side) : p.y;
