// 在牆上挖出真的洞：門、箭孔、窗、走廊都用這個，不貼黑色的板子。
// 一個洞是一段斜的方形通道：從 a 到 b，半寬 w，高 h，底面跟著 a、b 的高度傾斜。
import * as T from '../lib/three.module.min.js';
const V = (x, y, z) => new T.Vector3(x, y, z);

/** k 洞壁的材質（不給就只挖洞）；f 地面材質；c 兩端要不要封起來；cut 為 0 代表只砌內壁不挖。 */
export function vol(a, b, w, h, o = {}) {
  const L = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, dx = (b[0] - a[0]) / L, dz = (b[2] - a[2]) / L, s = (b[1] - a[1]) / L, ux = -dz, uz = dx;
  const at = (p, q, y) => V(p[0] + ux * w * q, p[1] + y, p[2] + uz * w * q), C = [a, b].map(p => [at(p, -1, 0), at(p, 1, 0), at(p, 1, h), at(p, -1, h)]);
  const P = [[-dx, 0, -dz, a], [dx, 0, dz, b], [-ux, 0, -uz, C[0][0].toArray()], [ux, 0, uz, C[0][1].toArray()], [s * dx, -1, s * dz, [a[0], a[1] + .001, a[2]]], [-s * dx, 1, -s * dz, [a[0], a[1] + h, a[2]]]].map(([x, y, z, p]) => [x, y, z, x * p[0] + y * p[1] + z * p[2]]);
  return box({ P, C, L, w, h, dir: [dx, dz], ...o }, C.flat());
}
const box = (v, pts) => { v.lo = [0, 1, 2].map(i => Math.min(...pts.map(p => p.getComponent(i)))); v.hi = [0, 1, 2].map(i => Math.max(...pts.map(p => p.getComponent(i)))); return v; };
/** 圓柱形的洞，用十二邊形代替。只挖不砌。 */
export function round(x, z, r, y0, y1) {
  const P = [[0, -1, 0, -y0], [0, 1, 0, y1]]; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, s = Math.sin(a), c = Math.cos(a); P.push([s, 0, c, s * x + c * z + r]); }
  return box({ P }, [V(x - r, y0, z - r), V(x + r, y1, z + r)]);
}
/** 砌洞的內壁：兩側、頂、地面，面都朝裡。 */
export function line(B, v) {
  if (!v.k) return; const wk = v.k === 'wood' ? 'wood' : 'r' + v.k, [A, C] = v.C, { L, w, h } = v, mid = A[0].clone().add(A[2]).add(C[0]).add(C[2]).multiplyScalar(.25), q = (k, a, b, c, d, l, m) => B.quad(k, a, b, c, d, mid.clone().sub(a.clone().add(c).multiplyScalar(.5)), [[0, 0], [l, 0], [l, m], [0, m]]);
  q(wk, A[0], C[0], C[3], A[3], L, h); q(wk, A[1], C[1], C[2], A[2], L, h); q(wk, A[3], C[3], C[2], A[2], L, w * 2); if (v.f !== 0) q(v.f || 'flag', A[0], C[0], C[1], A[1], L, w * 2);
  for (const [i, E] of [[1, A], [2, C]]) if ((v.c || 0) & i) q(wk, E[0], E[1], E[2], E[3], w * 2, h);
}
const wide = (a, b, c) => { const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], u = c[0] - a[0], v = c[1] - a[1], w = c[2] - a[2]; return (y * w - z * v) ** 2 + (z * u - x * w) ** 2 + (x * v - y * u) ** 2 > 1e-10; };
/** 把所有洞從一批三角形裡挖掉。 */
export function carve(B, cuts) {
  cuts = cuts.filter(v => v.cut !== 0); if (!cuts.length) return; const cl = (P, n, s) => { const o = []; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length], u = (n[0] * p[0] + n[1] * p[1] + n[2] * p[2] - n[3]) * s, v = (n[0] * q[0] + n[1] * q[1] + n[2] * q[2] - n[3]) * s; if (u >= -1e-6) o.push(p); if (u > 1e-6 && v < -1e-6 || u < -1e-6 && v > 1e-6) { const t = u / (u - v); o.push(p.map((c, j) => c + (q[j] - c) * t)); } } return o; };
  const C = 4, grid = new Map(), cell = (lo, hi, f) => { for (let i = Math.floor(lo[0] / C); i <= Math.floor(hi[0] / C); i++) for (let j = Math.floor(lo[2] / C); j <= Math.floor(hi[2] / C); j++) f(i * 1000 + j); }; cuts.forEach((v, i) => cell(v.lo, v.hi, k => { const L = grid.get(k); L ? L.push(i) : grid.set(k, [i]); }));
  const all = cuts, near = (x0, x1, z0, z1) => { const S = new Set(); cell([x0, 0, z0], [x1, 0, z1], k => { const L = grid.get(k); if (L) for (const i of L) S.add(i); }); return [...S].sort((a, b) => a - b).map(i => all[i]); };
  for (const k in B.m) {
    const m = B.m[k], N = { p: [], n: [], u: [] }, put = P => { for (let i = 1; i < P.length - 1; i++) if (wide(P[0], P[i], P[i + 1])) for (const q of [P[0], P[i], P[i + 1]]) { N.p.push(q[0], q[1], q[2]); N.n.push(q[3], q[4], q[5]); N.u.push(q[6], q[7]); } }; let hit = 0;
    const work = (P, from) => { // P 是凸多邊形，從第 from 個洞開始試
      for (let c = from; c < cuts.length; c++) { const v = cuts[c]; let out = 0; for (let a = 0; a < 3 && !out; a++) { let lo = 1e9, hi = -1e9; for (const p of P) { if (p[a] < lo) lo = p[a]; if (p[a] > hi) hi = p[a]; } if (hi <= v.lo[a] || lo >= v.hi[a]) out = 1; } if (out) continue;
        let rest = P; const keep = []; for (const n of v.P) { if (rest.every(p => n[0] * p[0] + n[1] * p[1] + n[2] * p[2] - n[3] > -1e-4)) { keep.push(rest); rest = []; break; } const o = cl(rest, n, 1); if (o.length > 2) keep.push(o); rest = cl(rest, n, -1); if (rest.length < 3) break; } if (rest.length < 3) continue; hit = 1; for (const o of keep) work(o, c + 1); return; }
      put(P);
    };
    const { p, n, u } = m; for (let i = 0, t = 0; i < p.length; i += 9, t += 6) {
      const x0 = Math.min(p[i], p[i + 3], p[i + 6]), x1 = Math.max(p[i], p[i + 3], p[i + 6]), y0 = Math.min(p[i + 1], p[i + 4], p[i + 7]), y1 = Math.max(p[i + 1], p[i + 4], p[i + 7]), z0 = Math.min(p[i + 2], p[i + 5], p[i + 8]), z1 = Math.max(p[i + 2], p[i + 5], p[i + 8]); cuts = near(x0, x1, z0, z1); let c = 0; for (; c < cuts.length; c++) { const v = cuts[c]; if (x1 > v.lo[0] && x0 < v.hi[0] && y1 > v.lo[1] && y0 < v.hi[1] && z1 > v.lo[2] && z0 < v.hi[2]) break; }
      if (c === cuts.length) { for (let j = 0; j < 9; j++) { N.p.push(p[i + j]); N.n.push(n[i + j]); } for (let j = 0; j < 6; j++) N.u.push(u[t + j]); continue; }
      work([0, 3, 6].map((d, j) => [p[i + d], p[i + d + 1], p[i + d + 2], n[i + d], n[i + d + 1], n[i + d + 2], u[t + j * 2], u[t + j * 2 + 1]]), c);
    }
    if (hit) B.m[k] = N;
  }
}
