// 箭在畫面上的位置。地勢會把整個畫面照坡度扭曲（land.js），箭要是跟著扭，飛過護城河會下沉、過坡會抬起來，像追蹤飛彈。
// 所以只對準起點和落點，中間補上的差距隨時間平均分攤：拋物線加一條直線還是拋物線，看起來就是一箭直直飛過去。
import * as T from '../lib/three.module.min.js';
import { bend, straighten } from './land.js';
import { GRAV, solid } from './game.js';
const v = new T.Vector3(), gap = (x, y, z) => { bend(v.set(x, y, z)); return [v.x - x, v.y - y, v.z - z]; };
/** 從現在往後飛，會停在哪裡、還要幾秒：撞牆、落地，或是到了他瞄的人身邊。 */
function end(a) {
  let { x, y, z, vy } = a, t = 0; const V = Math.hypot(a.vx, a.vy, a.vz), h = .8 / V, g = a.g || GRAV, o = a.at, far = o && Math.hypot(o.x - x, o.z - z); let gone = 0;
  while (t < 6) { x += a.vx * h; z += a.vz * h; vy -= g * h; y += vy * h; t += h; gone += Math.hypot(a.vx, a.vz) * h; if (y < .02 || o && gone >= far && far > 1 || (a.age + t) * V > 5 && solid(x, y, z)) break; } return { t, o: gap(x, y, z) };
}
/** 箭 a 的箭尖在畫面上（扭曲之後）的位置。每支箭第一次畫的時候決定路線，飛過頭才重算。 */
export function seen(a) {
  let s = a.sight; if (!s || a.age > s.t1 + 1e-6 && a.age < 7) { const e = end(a), was = s ? s.o1 : gap(a.x, a.y, a.z); s = a.sight = { t0: a.age, t1: a.age + e.t, o0: was, o1: e.o }; }
  const k = Math.min(1, (a.age - s.t0) / (s.t1 - s.t0)); return [a.x + s.o0[0] + (s.o1[0] - s.o0[0]) * k, a.y + s.o0[1] + (s.o1[1] - s.o0[1]) * k, a.z + s.o0[2] + (s.o1[2] - s.o0[2]) * k];
}
/** 交給畫人的程式用的箭尖和方向：先換回規則座標，著色器扭曲之後剛好落在 seen() 的位置。 */
export function flight(a, len = 1.5) {
  const p = seen(a), s = a.sight, q = 1 / (s.t1 - s.t0), d = [0, 1, 2].map(i => [a.vx, a.vy, a.vz][i] + (s.o1[i] - s.o0[i]) * q), l = Math.hypot(...d) || 1;
  straighten(v.set(...p)); const tip = [v.x, v.y, v.z]; straighten(v.set(...p.map((c, i) => c - d[i] / l * len))); const u = [tip[0] - v.x, tip[1] - v.y, tip[2] - v.z], n = Math.hypot(...u) || 1; return [...tip, ...u.map(c => c / n)];
}
