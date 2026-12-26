// 攻城器具、落石與粒子。主遊戲和城主試玩頁共用。
import * as T from '../lib/three.module.min.js';
import { Batch, aimEngine, buildCatapult, ladder } from './castle.js';
import { LAY } from './layout.js';
import { G } from './game.js';
const { max, min, PI } = Math, V = (x, y, z) => new T.Vector3(x, y, z);
const gearGeo = (() => { const mk = f => { const B = new Batch(); f(B); return B; }; return { ram: mk(B => { for (const s of [-1, 1]) { B.beam('log', V(s * 1.15, .5, -2.1), V(s * 1.15, .5, 2.1), .11); for (const z of [-1.9, 1.9]) { B.beam('log', V(s * 1.15, .5, z), V(s * 1.15, 2.2, z), .09); B.geo('wood', new T.CylinderGeometry(.5, .5, .16, 14).rotateZ(PI / 2).translate(s * 1.32, .5, z)); } B.box('dark', s * .72, 2.42, 0, 1.75, .1, 4.9, 0, 0, -s * .62); B.box('canvas', s * .74, 2.5, 0, 1.72, .05, 4.7, 0, 0, -s * .62); } B.beam('log', V(0, 2.8, -2.3), V(0, 2.8, 2.3), .08); }), log: mk(B => { B.beam('log', V(0, 1.45, -3.1), V(0, 1.45, 1.9), .27, 10); B.beam('iron', V(0, 1.45, -3.5), V(0, 1.45, -2.9), .3, 10); for (const z of [-1.4, 1.2]) for (const s of [-1, 1]) B.beam('dark', V(0, 1.45, z), V(s * .5, 2.5, z), .025, 4); }) };
})();
export const ramModel = mats => { const g = new T.Group(); g.add(gearGeo.ram.build(mats)); g.log = gearGeo.log.build(mats); g.add(g.log); return g; };
export function makeGear(scene, mats) {
const gear = new Map(); let seen; function thing(key, make) { let o = gear.get(key); if (!o) { o = make(); o.traverse(m => m.isMesh && (m.renderOrder = 0)); gear.set(key, o); scene.add(o); } seen.add(key); return o; }
const ladMesh = len => { const B = new Batch(); ladder(B, V(0, 0, 0), V(0, len, 0), .38); return B.build(mats); };
const rockG = new T.DodecahedronGeometry(1, 0), rockM = new T.MeshStandardMaterial({ color: 0x8b8374, roughness: 1, flatShading: true });
function drawGear() {
  seen = new Set();
  for (const t of G.teams) if (t.kind === 'ram') { const o = thing(t, () => ramModel(mats)); o.position.set(t.x, .05, t.z); o.log.position.z = t.swing < .75 ? t.swing * 1.1 : .82 - (t.swing - .75) * 6.2; }
    else if (t.kind === 'treb') { const o = thing(t, () => { const g = buildCatapult(mats); g.scale.setScalar(1.45); return g; }); o.position.set(t.x, .05, t.z); aimEngine(o, { kind: 'cat', yaw: PI, swing: t.swing || 0, load: t.load || 0 }); }
    else if (!t.lad) { const o = thing(t, () => ladMesh(t.len || 7)); o.rotation.x = -PI / 2; o.lift = (o.lift ?? (t.down ? 0 : 1)) + ((t.crew.length > 1 ? 1 : 0) - (o.lift ?? (t.down ? 0 : 1))) * .08; o.position.set(t.x, .15 + 1.9 * o.lift, t.z + (t.len || 7) / 2); }
  for (const l of G.ladders) { const z0 = l.foot ?? LAY.ladderFoot, o = thing(l, () => ladMesh(l.len)), th = Math.atan2(l.tz - z0, l.h), k = max(0, min(1, l.up)), e = l.gone ? k * k : k; o.position.set(l.x, .05, z0); o.rotation.x = 1.5 + (th - 1.5) * e; }
  for (const s of G.stones) { const o = thing(s, () => { const m = new T.Mesh(rockG, rockM); m.castShadow = true; m.scale.setScalar(s.r); return m; }); o.position.set(s.x, s.y, s.z); if (!s.done) o.rotation.x += .1; }
  for (const b of G.boulders) { const o = thing(b, () => { const m = new T.Mesh(rockG, rockM); m.castShadow = true; m.scale.setScalar(b.r); return m; }); o.position.set(b.x, b.y, b.z); if (b.done === undefined) o.rotation.x += .12; }
  for (const b of G.shots) { const o = thing(b, () => { const g = new T.Group(); g.rock = new T.Mesh(rockG, rockM); g.rock.castShadow = true; g.rock.scale.setScalar(b.r); g.ring = new T.Mesh(new T.RingGeometry(1.9, 2.3, 32).rotateX(-PI / 2), new T.MeshBasicMaterial({ color: 0xff4a2a, transparent: true, opacity: .9, depthWrite: false })); g.ring.position.set(b.at[0], b.at[1] + .06, b.at[2]); g.add(g.rock, g.ring); return g; }); o.rock.position.set(b.x, b.y, b.z); o.ring.visible = !b.done; if (!b.done) { o.rock.rotation.x += .15; const k = 1 + max(0, b.t) * .35; o.ring.scale.set(k, 1, k); } } // 紅圈縮小到底就是落點
  for (const [k, o] of gear) if (!seen.has(k)) { scene.remove(o); o.traverse(m => m.geometry && m.geometry !== rockG && m.geometry.dispose()); gear.delete(k); }
}
return drawGear;
}

// ---- 粒子 ----
const bits = [], col = h => new T.Color(h), PC = { gore: [col(0xb3201a), col(0x7d120f)], blood: [col(0x9c1a15), col(0x74110e)], chip: [col(0xb9a27c), col(0x8f8063)], chips: [col(0x7a5634), col(0x4a3220)], dust: [col(0xa8987a), col(0x94866a)], spark: [new T.Color(5, 3.6, 1.4), new T.Color(4, 2, .5)] };
let zoom = 1; /** 鏡頭拉遠時，血花和火花跟著放大，才看得見。 */
export const fx = (k, x, y, z, dx = 0, dz = 0) => { const n = { gore: 26, blood: 13, chip: 6, chips: 26, dust: 6, spark: 9 }[k], near = k === 'dust' || k === 'chips' ? 1 : zoom, far = Math.sqrt(near); for (let i = 0; i < n && bits.length < 500; i++) { const s = (k === 'chips' ? 5 : k === 'dust' ? 1.2 : k === 'spark' ? 4 : k === 'gore' ? 4.2 : 2.6) * far; bits.push({ x, y, z, vx: (Math.random() - .5) * s + dx * 2.4 * far, vy: Math.random() * s * (k === 'dust' ? .5 : 1), vz: (Math.random() - .5) * s + dz * 2.4 * far, r: (k === 'dust' ? .16 : k === 'chips' ? .13 : (k === 'spark' ? .045 : k === 'gore' ? .055 : .042) * near) * (.6 + Math.random()), t: k === 'dust' ? .5 : k === 'spark' ? .38 : .8, c: PC[k][i % 2] }); } };
export function drawBits(crowd, dt, dist = 40) {
  zoom = min(3, Math.max(1, dist / 45));
  for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.t -= dt; b.vy -= 9 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.t < 0) { bits.splice(i, 1); continue; } if (b.y < .04 && b.y > -.5) { b.y = .04; b.vx = b.vz = b.vy = 0; } crowd.bit(b.x, b.y, b.z, b.r * min(1, b.t * 4), b.c); }
}
