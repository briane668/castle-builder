// 人海：上千個簡化的敵人。只記位置、死活和步伐，不找路、不算骨架；有人瞄準、箭飛到身邊或走到城牆附近，才由 host.js 換成完整的敵人（game.js 的 G.foes）。
// 純規則，不碰畫面。畫法在 hordeview.js。目前只有測試場景（網址加 ?horde=1500）會用。每個人都有兵種和長相（CAST），換成完整的敵人時帶著走。
const { min, max, abs, hypot, floor, round, random, PI } = Math;
/** cell 每人佔的格子、front 走到這條線就排隊等著換成完整的敵人、real 同時最多幾個完整的敵人。 */
export const HORDE = { cell: 1.05, front: 14, from: 36, half: 46, speed: 2.3, real: 120 };
/** 誰來了：[兵種, 幾種長相, 佔幾成]。每種長相是固定的種子，換成完整的敵人後還是同一張臉、同一把武器。 */
export const MIX = [['militia', 12, .66], ['shield', 5, .2], ['knight', 3, .07], ['bow', 2, .07]];
const CAST = MIX.flatMap(([kind, n, p], q) => Array.from({ length: n }, (_, i) => ({ kind, seed: (i + .5) / n * .96 + .013 * q + .01, spear: kind === 'militia' && i % 2 ? 1 : 0, p: p / n })));
/** 完整的敵人吼一聲幾秒，和 game.js 的 roar 一樣。 */
const ROAR = .75, EVERY = 11;

export function makeHorde(n) {
  const { cell, front, half } = HORDE, W = floor(half * 2 / cell), D = Math.ceil(n / W * 1.25) + 60;
  const H = { n, x: new Float32Array(n), z: new Float32Array(n), yaw: new Float32Array(n), seed: new Float32Array(n), phase: new Float32Array(n), walk: new Float32Array(n), pace: new Float32Array(n), size: new Float32Array(n), kind: new Uint8Array(n), cast: CAST,
    /** 抬雲梯的隊伍 { x, z }：人群會往兩旁讓開。 */ teams: [],
    /** 1 是已經離開人海、換成完整的敵人（射中、走到前線或去抬雲梯）。 */
    gone: new Uint8Array(n), cx: new Int16Array(n), cz: new Int16Array(n), grid: new Int32Array(W * D).fill(-1), alive: n, sent: 0, t: 0, order: new Uint32Array(n), /** 隊伍裡受傷還沒倒的人，別人不會走進他站的地方。 */ busy: [], W, D };
  const at = (i, j) => j * W + i, X = i => (i + .5) * cell - half, Z = j => front + j * cell, j0 = round((HORDE.from - front) / cell);
  for (let k = 0, i = 0, j = j0; k < n; i++) { // 一塊一塊的方陣，中間留走道
    if (i >= W) { i = 0; j++; } if (i % 15 > 12 || (j - j0) % 9 > 7) continue;
    { let q = random(), v = 0; while (v < CAST.length - 1 && (q -= CAST[v].p) > 0) v++; H.kind[k] = v; H.size[k] = .95 + random() * .12; } H.seed[k] = random(); H.phase[k] = random() * 6.3; H.cx[k] = i; H.cz[k] = j; H.x[k] = X(i) + (H.seed[k] - .5) * .6; H.z[k] = Z(j) + (H.seed[k] * 7 % 1 - .5) * .6; H.yaw[k] = PI; H.order[k] = k; H.grid[at(i, j)] = k; k++;
  }
  const live = k => !H.gone[k]; H.live = live;
  /** 這個人離開人海。 */
  H.take = k => { if (!live(k)) return; H.grid[at(H.cx[k], H.cz[k])] = -1; H.alive--; H.gone[k] = 1; H.sent++; };
  /** 這個人現在的長相、位置、姿勢，完整的敵人照著接下去演。v 是走多快。 */
  H.peek = k => { const c = CAST[H.kind[k]]; return { x: H.x[k], z: H.z[k], yaw: H.yaw[k], phase: H.phase[k], mv: H.walk[k], roar: H.roar(k), kind: c.kind, seed: c.seed, spear: c.spear, size: H.size[k], v: H.pace[k], t: H.t + H.seed[k] * .99 * Math.PI * 2 / 1.7 }; };
  /** 站著等的人偶爾吼一聲，回傳還剩幾秒。走路和拿弓的不吼。 */
  H.roar = k => { if (H.gone[k] || H.walk[k] > .02 || CAST[H.kind[k]].kind === 'bow') return 0; const q = H.t + H.seed[k] * 97 * EVERY; return max(0, ROAR - q % EVERY); };
  /** 站在最前面、輪到往前衝的幾個人。 */
  H.front = want => { const out = []; for (let j = 0; j < 3 && out.length < want; j++) for (let q = 0, i = random() * W | 0; q < W && out.length < want; q++, i = (i + 7) % W) { const k = H.grid[at(i, j)]; if (k >= 0) out.push(k); } return out; };
  /** 從隊伍最後面找幾個步兵去抬雲梯，挑離 x 最近的。 */
  H.rear = (x, want) => { const L = []; let z = 0; for (let k = 0; k < n; k++) if (live(k)) z = max(z, H.z[k]); for (let k = 0; k < n; k++) if (live(k) && CAST[H.kind[k]].kind === 'militia' && H.z[k] > z - 6) L.push(k); return L.sort((a, b) => abs(H.x[a] - x) - abs(H.x[b] - x)).slice(0, want); };
  /** 雲梯過來時往旁邊讓多少。越近讓越多，外圈只擠一點，不會兩排疊在一起。 */
  const aside = (x, z) => { let s = 0; for (const t of H.teams) { const d = x - t.x, a = abs(d); if (a > 3.2 || z < t.z - 5.5 || z > t.z + 4.5) continue; s += (d < 0 ? -1 : 1) * 1.15 * (1 - a / 3.2); } return s; };
  /** 離 (x, z) 最近、r 以內的活人，沒有就 -1。 */
  H.near = (x, z, r) => { const i0 = floor((x + half) / cell), j0 = round((z - front) / cell); let b = -1, d = r; for (let j = max(0, j0 - 1); j <= min(D - 1, j0 + 1); j++) for (let i = max(0, i0 - 1); i <= min(W - 1, i0 + 1); i++) { const k = H.grid[at(i, j)]; if (k < 0) continue; const q = hypot(H.x[k] - x, H.z[k] - z); if (q < d) { d = q; b = k; } } return b; };
  /** (x, z) 附近 r 以內的所有人。 */
  H.around = (x, z, r) => { const out = [], c = Math.ceil(r / cell) + 1, i0 = floor((x + half) / cell), j0 = round((z - front) / cell); for (let j = max(0, j0 - c); j <= min(D - 1, j0 + c); j++) for (let i = max(0, i0 - c); i <= min(W - 1, i0 + c); i++) { const k = H.grid[at(i, j)]; if (k >= 0 && hypot(H.x[k] - x, H.z[k] - z) < r) out.push(k); } return out; };
  /** 人最密的地方，自動挑箭雨落點用。 */
  H.thick = () => { let b = null, m = 0; for (let t = 0; t < 40; t++) { const k = random() * n | 0; if (!live(k)) continue; let q = 0; for (let j = max(0, H.cz[k] - 4); j <= min(D - 1, H.cz[k] + 4); j++) for (let i = max(0, H.cx[k] - 4); i <= min(W - 1, H.cx[k] + 4); i++) if (H.grid[at(i, j)] >= 0) q++; q -= H.z[k] * .15; if (!b || q > m) { m = q; b = { x: H.x[k], z: H.z[k] }; } } return b; };
  H.step = dt => {
    H.t += dt; const v = HORDE.speed, ease = min(1, dt * 6), full = new Set(H.busy.map(f => at(floor((f.x + half) / cell), round((f.z - front) / cell))));
    for (let q = 0; q < n; q++) {
      const k = q; if (H.gone[k]) continue;
      const tx = X(H.cx[k]) + (H.seed[k] - .5) * .6 + aside(H.x[k], H.z[k]), tz = Z(H.cz[k]) + (H.seed[k] * 7 % 1 - .5) * .6; let dx = tx - H.x[k], dz = tz - H.z[k], d = hypot(dx, dz);
      if (d < .35 && H.cz[k] > 0) { // 前面空了就往前一格；前面有人就斜著鑽
        const i = H.cx[k], j = H.cz[k], s = H.seed[k] * 13 + H.t * .2 & 1 ? 1 : -1; for (const o of [0, s, -s]) { const a = i + o; if (a < 0 || a >= W || H.grid[at(a, j - 1)] >= 0 || full.has(at(a, j - 1))) continue; H.grid[at(i, j)] = -1; H.cx[k] = a; H.cz[k] = j - 1; H.grid[at(a, j - 1)] = k; break; } }
      const go = d > .12 ? min(d, v * (.85 + H.seed[k] * .3) * dt) : 0; if (go) { H.x[k] += dx / d * go; H.z[k] += dz / d * go; H.phase[k] += go * 2.5; } H.pace[k] = go / dt; H.walk[k] += ((go ? 1 : 0) - H.walk[k]) * ease; const y = d > .2 ? Math.atan2(dx, dz) : PI, a = Math.atan2(Math.sin(y - H.yaw[k]), Math.cos(y - H.yaw[k])); H.yaw[k] += a * ease * .5;
    }
  };
  return H;
}
