// 人海：上千個簡化的敵人。只記位置、死活和步伐，不找路、不算骨架；走到城牆附近才換成完整的敵人（game.js 的 G.foes）。
// 純規則，不碰畫面。畫法在 hordeview.js。目前只有測試場景（網址加 ?horde=1500）會用。每個人都有兵種和長相（CAST），換成完整的敵人時帶著走。
const { min, max, abs, hypot, floor, round, random, PI } = Math;
/** cell 每人佔的格子、front 走到這條線就排隊等著換成完整的敵人、real 同時最多幾個完整的敵人。 */
export const HORDE = { cell: 1.05, front: 14, from: 36, half: 46, speed: 2.3, real: 120 };
/** 箭雨：每人幾支、落點散開多寬、命中半徑、射中就倒的機率、兩輪至少隔多久。 */
export const STORM = { arrows: 10, wide: 5.2, hit: .8, kill: .8, gap: 1.1, g: 11 };
/** 誰來了：[兵種, 幾種長相, 佔幾成]。每種長相是固定的種子，換成完整的敵人後還是同一張臉、同一把武器。 */
export const MIX = [['militia', 12, .66], ['shield', 5, .2], ['knight', 3, .07], ['bow', 2, .07]];
const CAST = MIX.flatMap(([kind, n, p], q) => Array.from({ length: n }, (_, i) => ({ kind, seed: (i + .5) / n * .96 + .013 * q + .01, spear: kind === 'militia' && i % 2 ? 1 : 0, p: p / n })));
/** 完整的敵人吼一聲幾秒，和 game.js 的 roar 一樣。 */
const ROAR = .75, EVERY = 11;
const gauss = () => (random() + random() + random() + random() - 2) * .87;

export function makeHorde(n) {
  const { cell, front, half } = HORDE, W = floor(half * 2 / cell), D = Math.ceil(n / W * 1.25) + 60;
  const H = { n, x: new Float32Array(n), z: new Float32Array(n), yaw: new Float32Array(n), seed: new Float32Array(n), phase: new Float32Array(n), walk: new Float32Array(n), size: new Float32Array(n), kind: new Uint8Array(n), back: new Uint8Array(n), cast: CAST,
    /** 抬雲梯的隊伍 { x, z }：人群會往兩旁讓開。 */ teams: [],
    /** 0 活著、大於 0 是倒下的程度、-1 已經換成完整的敵人。 */
    fall: new Float32Array(n), cx: new Int16Array(n), cz: new Int16Array(n), grid: new Int32Array(W * D).fill(-1), alive: n, killed: 0, sent: 0, t: 0, order: new Uint32Array(n), shots: [], W, D };
  const at = (i, j) => j * W + i, X = i => (i + .5) * cell - half, Z = j => front + j * cell, j0 = round((HORDE.from - front) / cell);
  for (let k = 0, i = 0, j = j0; k < n; i++) { // 一塊一塊的方陣，中間留走道
    if (i >= W) { i = 0; j++; } if (i % 15 > 12 || (j - j0) % 9 > 7) continue;
    { let q = random(), v = 0; while (v < CAST.length - 1 && (q -= CAST[v].p) > 0) v++; H.kind[k] = v; H.size[k] = .95 + random() * .12; H.back[k] = random() < .6 ? 1 : 0; } H.seed[k] = random(); H.phase[k] = random() * 6.3; H.cx[k] = i; H.cz[k] = j; H.x[k] = X(i) + (H.seed[k] - .5) * .6; H.z[k] = Z(j) + (H.seed[k] * 7 % 1 - .5) * .6; H.yaw[k] = PI; H.order[k] = k; H.grid[at(i, j)] = k; k++;
  }
  const live = k => H.fall[k] === 0, leave = k => { H.grid[at(H.cx[k], H.cz[k])] = -1; H.alive--; };
  H.live = live; H.kill = k => { if (!live(k)) return false; leave(k); H.fall[k] = .01; H.killed++; return true; };
  const hand = k => { const c = CAST[H.kind[k]], o = { x: H.x[k], z: H.z[k], yaw: H.yaw[k], phase: H.phase[k], mv: H.walk[k], roar: H.roar(k), kind: c.kind, seed: c.seed, spear: c.spear, size: H.size[k], t: H.t + H.seed[k] * .99 * Math.PI * 2 / 1.7 }; leave(k); H.fall[k] = -1; H.sent++; return o; };
  /** 站著等的人偶爾吼一聲，回傳還剩幾秒。走路和拿弓的不吼。 */
  H.roar = k => { if (H.fall[k] || H.walk[k] > .02 || CAST[H.kind[k]].kind === 'bow') return 0; const q = H.t + H.seed[k] * 97 * EVERY; return max(0, ROAR - q % EVERY); };
  /** 換成完整的敵人：把最前面幾個人從人海拿掉，回傳他們的長相、位置、步伐，接手的人從同一個姿勢動起來。 */
  H.promote = want => { const out = []; for (let j = 0; j < 3 && out.length < want; j++) for (let q = 0, i = random() * W | 0; q < W && out.length < want; q++, i = (i + 7) % W) { const k = H.grid[at(i, j)]; if (k >= 0) out.push(hand(k)); } return out; };
  /** 從隊伍最後面找幾個步兵去抬雲梯，挑離 x 最近的。 */
  H.rear = (x, want) => { const L = []; let z = 0; for (let k = 0; k < n; k++) if (live(k)) z = max(z, H.z[k]); for (let k = 0; k < n; k++) if (live(k) && CAST[H.kind[k]].kind === 'militia' && H.z[k] > z - 6) L.push(k); return L.sort((a, b) => abs(H.x[a] - x) - abs(H.x[b] - x)).slice(0, want).map(hand); };
  /** 雲梯過來時往旁邊讓多少。越近讓越多，外圈只擠一點，不會兩排疊在一起。 */
  const aside = (x, z) => { let s = 0; for (const t of H.teams) { const d = x - t.x, a = abs(d); if (a > 3.2 || z < t.z - 5.5 || z > t.z + 4.5) continue; s += (d < 0 ? -1 : 1) * 1.15 * (1 - a / 3.2); } return s; };
  /** 離 (x, z) 最近、r 以內的活人，沒有就 -1。 */
  H.near = (x, z, r) => { const i0 = floor((x + half) / cell), j0 = round((z - front) / cell); let b = -1, d = r; for (let j = max(0, j0 - 1); j <= min(D - 1, j0 + 1); j++) for (let i = max(0, i0 - 1); i <= min(W - 1, i0 + 1); i++) { const k = H.grid[at(i, j)]; if (k < 0) continue; const q = hypot(H.x[k] - x, H.z[k] - z); if (q < d) { d = q; b = k; } } return b; };
  /** 人最密的地方，給自動放箭用。 */
  H.thick = () => { let b = null, m = 0; for (let t = 0; t < 40; t++) { const k = random() * n | 0; if (!live(k)) continue; let q = 0; for (let j = max(0, H.cz[k] - 4); j <= min(D - 1, H.cz[k] + 4); j++) for (let i = max(0, H.cx[k] - 4); i <= min(W - 1, H.cx[k] + 4); i++) if (H.grid[at(i, j)] >= 0) q++; q -= H.z[k] * .15; if (!b || q > m) { m = q; b = { x: H.x[k], z: H.z[k] }; } } return b; };
  H.step = dt => {
    H.t += dt; const v = HORDE.speed, ease = min(1, dt * 6);
    for (let q = 0; q < n; q++) {
      const k = q; if (H.fall[k] < 0 || H.fall[k] >= 1) continue; if (H.fall[k] > 0) { H.fall[k] = min(1, H.fall[k] + dt / 1.6); continue; }
      const tx = X(H.cx[k]) + (H.seed[k] - .5) * .6 + aside(H.x[k], H.z[k]), tz = Z(H.cz[k]) + (H.seed[k] * 7 % 1 - .5) * .6; let dx = tx - H.x[k], dz = tz - H.z[k], d = hypot(dx, dz);
      if (d < .35 && H.cz[k] > 0) { // 前面空了就往前一格；前面有人就斜著鑽
        const i = H.cx[k], j = H.cz[k], s = H.seed[k] * 13 + H.t * .2 & 1 ? 1 : -1; for (const o of [0, s, -s]) { const a = i + o; if (a < 0 || a >= W || H.grid[at(a, j - 1)] >= 0) continue; H.grid[at(i, j)] = -1; H.cx[k] = a; H.cz[k] = j - 1; H.grid[at(a, j - 1)] = k; break; } }
      const go = d > .12 ? min(d, v * (.85 + H.seed[k] * .3) * dt) : 0; if (go) { H.x[k] += dx / d * go; H.z[k] += dz / d * go; H.phase[k] += go * 2.5; } H.walk[k] += ((go ? 1 : 0) - H.walk[k]) * ease; const y = d > .2 ? Math.atan2(dx, dz) : PI, a = Math.atan2(Math.sin(y - H.yaw[k]), Math.cos(y - H.yaw[k])); H.yaw[k] += a * ease * .5;
    }
  };
  /** 一輪齊射：從每位射手的位置拋射到 (x, z) 附近。回傳每支箭 { x0,y0,z0, x,z, t0, T }，落地時才判定。 */
  H.volley = (from, x, z) => { const out = []; for (const m of from) for (let i = 0; i < STORM.arrows; i++) { const a = x + gauss() * STORM.wide, b = z + gauss() * STORM.wide, d = hypot(a - m.x, b - m.z); out.push({ x0: m.x, y0: m.y + 1.9, z0: m.z, x: a, z: b, t0: H.t + random() * .5, T: 1.3 + d / 38 }); } H.shots.push(...out); return out; };
  /** 落地的箭。other(x, z) 讓完整的敵人也會中箭。 */
  H.land = other => { let hits = 0; H.shots = H.shots.filter(a => { if (H.t < a.t0 + a.T) return true; const k = H.near(a.x, a.z, STORM.hit); if (k >= 0) { if (random() < STORM.kill && H.kill(k)) hits++; } else if (other) other(a.x, a.z); return false; }); return hits; };
  return H;
}
