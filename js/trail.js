// 刀光：兵器掃過的地方留下一片很快消失的薄光。形狀直接從招式算，畫面再慢也是平滑的弧。
import * as T from '../lib/three.module.min.js';
import { tip } from './pose.js';
import { ARMS } from './arms.js';
import { WEAPON, wield } from './weapon.js';
import { armOf } from './growth.js';
import { HIT, WIND, THRU, MOVES } from './moves.js';
const MAX = 900, N = 9, SPAN = .17, P = new Float32Array(MAX * 18), C = new Float32Array(MAX * 24);
export function makeTrail(scene) {
  const g = new T.BufferGeometry(), p = new T.BufferAttribute(P, 3), c = new T.BufferAttribute(C, 4); g.setAttribute('position', p); g.setAttribute('color', c); g.setDrawRange(0, 0);
  const m = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide, fog: false })); m.frustumCulled = false; m.renderOrder = 4; scene.add(m); let n = 0;
  const put = (v, a, k) => { P.set(v, n * 3); C[n * 4] = k[0]; C[n * 4 + 1] = k[1]; C[n * 4 + 2] = k[2]; C[n * 4 + 3] = a; n++; };
  /** 每格呼叫：L 是 [人物, 濃度, 顏色]。 */
  return L => {
    n = 0; for (const [A, k, col] of L) {
      const w = A.swing; if (!w || w < WIND + .03 || w > THRU + SPAN || A.unarmed || A.dead || A.act !== 'melee' || A.spear || (MOVES[A.move] || {}).level || n > MAX * 6 - N * 6) continue;
      const end = Math.min(w, THRU + .02), from = Math.max(WIND + .02, w - SPAN); if (end <= from) continue; const R = A.hero ? ARMS[armOf(A)].edge : (WEAPON[wield(A)] || {}).edge || [.42, .8], fade = w > HIT + .06 ? Math.max(0, 1 - (w - HIT - .06) / (THRU + SPAN - HIT - .06)) : 1;
      let a = tip(A, from, R[0]), b = tip(A, from, R[1]); for (let i = 1; i <= N; i++) { const u = i / N, q = from + (end - from) * u, c = tip(A, q, R[0]), d = tip(A, q, R[1]), f0 = k * fade * ((i - 1) / N) ** 1.6, f1 = k * fade * u ** 1.6; put(a, 0, col); put(b, f0, col); put(d, f1, col); put(a, 0, col); put(d, f1, col); put(c, f1 * .15, col); a = c; b = d; }
    }
    g.setDrawRange(0, n); p.needsUpdate = c.needsUpdate = true;
  };
}
