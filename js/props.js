// 攻城器具、落石與粒子。主遊戲和英雄試玩頁共用。
import { particleLimit } from './quality.js';
import * as T from '../lib/three.module.min.js';
import { Batch, aimEngine, buildCatapult, ladder } from './castle.js';
import { LAY } from './layout.js';
import { S, G } from './game.js';
import { floorY } from './react.js';
const { max, min, PI } = Math, V = (x, y, z) => new T.Vector3(x, y, z);
const gearGeo = (() => { const mk = f => { const B = new Batch(); f(B); return B; }; return { ram: mk(B => { for (const s of [-1, 1]) { B.beam('log', V(s * 1.15, .5, -2.1), V(s * 1.15, .5, 2.1), .11); for (const z of [-1.9, 1.9]) { B.beam('log', V(s * 1.15, .5, z), V(s * 1.15, 2.2, z), .09); B.geo('wood', new T.CylinderGeometry(.5, .5, .16, 14).rotateZ(PI / 2).translate(s * 1.32, .5, z)); } B.box('dark', s * .72, 2.42, 0, 1.75, .1, 4.9, 0, 0, -s * .62); B.box('canvas', s * .74, 2.5, 0, 1.72, .05, 4.7, 0, 0, -s * .62); } B.beam('log', V(0, 2.8, -2.3), V(0, 2.8, 2.3), .08); }), log: mk(B => { B.beam('log', V(0, 1.45, -3.1), V(0, 1.45, 1.9), .27, 10); B.beam('iron', V(0, 1.45, -3.5), V(0, 1.45, -2.9), .3, 10); for (const z of [-1.4, 1.2]) for (const s of [-1, 1]) B.beam('dark', V(0, 1.45, z), V(s * .5, 2.5, z), .025, 4); }) };
})();
export const ramModel = mats => { const g = new T.Group(); g.add(gearGeo.ram.build(mats)); g.log = gearGeo.log.build(mats); g.add(g.log); return g; };
// 挖牆工兵的木棚：兩層木板蓋著濕牛皮的斜頂，前面一片擋板，後面是開的
const shedGeo = (() => { const B = new Batch(); for (const s of [-1, 1]) { B.beam('log', V(s * 1.15, .42, -2), V(s * 1.15, .42, 2), .1); for (const z of [-1.8, 0, 1.8]) B.beam('log', V(s * 1.15, .4, z), V(s * 1.15, 2.3, z), .08); for (const z of [-1.4, 1.4]) B.geo('wood', new T.CylinderGeometry(.42, .42, .14, 14).rotateZ(PI / 2).translate(s * 1.3, .42, z)); for (let i = 0; i < 5; i++) B.box('dark', s * 1.17, .72 + i * .34, 0, .07, .3, 4.1); B.box('dark', s * .64, 2.55, 0, 1.5, .1, 4.3, 0, 0, -s * .5); B.box('canvas', s * .66, 2.63, .05, 1.46, .05, 3.9, 0, 0, -s * .5); } B.beam('log', V(0, 2.95, -2.2), V(0, 2.95, 2.2), .08); for (let i = 0; i < 5; i++) B.box('wood', -.92 + i * .46, .95 + (i % 2) * .06, -2.12, .42, 1.95, .08); return B; })();
export const shedModel = mats => shedGeo.build(mats);
/** 牆塌下來的碎石坡：貼著牆，往外斜下去。局部座標 +z 朝城外。 */
function moundModel(mats, p) {
  const B = new Batch(), n = 14, L = 2.7, back = p.fs || p.h < 6 && !p.wood ? -.8 : -.3, v = [], uv = [], ix = [], hash = (i, j) => { const q = Math.sin(i * 127.1 + j * 311.7 + p.x) * 43758.5; return q - Math.floor(q); };
  const top = (x, z) => { const k = max(0, 1 - max(0, z) / p.run), e = max(0, Math.abs(x) - 1.25 - .35 * (1 - k)) / 1.1; return max(-.2, p.h * k * (1 - e * e * .9 - e * .25)); };
  for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) { const x = (i / n * 2 - 1) * L, z = back + (p.run + .6 - back) * j / n, y = top(x, z) + (hash(i, j) - .55) * .32; v.push(x, j && i && i < n ? y : -.2, z); uv.push(x, y - z); if (i < n && j < n) { const a = i * (n + 1) + j; ix.push(a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); B.geo(p.wood ? 'dirt' : 'rubble', g);
  for (let i = 0; i < (p.wood ? 60 : 120); i++) { const x = (hash(i, 1) * 2 - 1) * L * .9, z = hash(i, 2) * (p.run + 1), y = max(0, top(x, z)), s = .16 + hash(i, 3) * .3; if (p.wood) B.box(i % 3 ? 'log' : 'pale', x, y, z, .2, .2, .7 + hash(i, 4) * 1.3, hash(i, 5) * 6, (hash(i, 6) - .5) * .8, 0); else if (i % 2) B.box('stone', x, y - s * .3, z, s * 2, s * 1.1, s * 1.4, hash(i, 5) * 6, (hash(i, 6) - .5) * .9, (hash(i, 7) - .5) * .6); else B.geo('rubble', new T.DodecahedronGeometry(s, 0).translate(x, y, z)); }
  return B.build(mats);
}
export function makeGear(scene, mats) {
const gear = new Map(); let seen; function thing(key, make) { let o = gear.get(key); if (!o) { o = make(); o.traverse(m => m.isMesh && (m.renderOrder = 0)); gear.set(key, o); scene.add(o); } seen.add(key); return o; }
const ladMesh = len => { const B = new Batch(); ladder(B, V(0, 0, 0), V(0, len, 0), .38); return B.build(mats); };
const rockG = new T.DodecahedronGeometry(1, 0), rockM = new T.MeshStandardMaterial({ color: 0x8b8374, roughness: 1, flatShading: true });
function drawGear() {
  seen = new Set();
  for (const t of G.teams) if (t.kind === 'ram') { const o = thing(t, () => ramModel(mats)); o.position.set(t.x, .05, t.z); o.log.position.z = t.swing < .75 ? t.swing * 1.1 : .82 - (t.swing - .75) * 6.2; }
    else if (t.kind === 'treb') { const o = thing(t, () => { const g = buildCatapult(mats); g.scale.setScalar(1.45); return g; }); o.position.set(t.x, .05, t.z); aimEngine(o, { kind: 'cat', yaw: PI, swing: t.swing || 0, load: t.load || 0 }); }
    else if (t.kind === 'sap') { const o = thing(t, () => shedModel(mats)), k = max(0, 1 - (G.t - (t.hitT ?? -9)) * 4); o.position.set(t.x, .03 - k * .12, t.z); o.rotation.set(0, (t.yaw ?? PI) - PI, k * .05); }
    else if (!t.lad) { const o = thing(t, () => ladMesh(t.len || 7)); o.rotation.set(-PI / 2, t.fs ? t.yaw - PI : 0, 0, 'YXZ'); o.lift = (o.lift ?? (t.down ? 0 : 1)) + ((t.crew.length > 1 ? 1 : 0) - (o.lift ?? (t.down ? 0 : 1))) * .08; const e = (t.len || 7) / 2, y = t.fs ? t.yaw - PI : 0; o.position.set(t.x + Math.sin(y) * e, .15 + 1.9 * o.lift, t.z + Math.cos(y) * e); }
  for (const p of S.scars.piles) { const o = thing(p, () => moundModel(mats, p)); o.position.set(p.x, -p.fix * p.h * .5, p.z); o.rotation.y = p.fs * PI / 2; o.scale.set(1, max(.02, 1 - p.fix), 1 - p.fix * .5); } // 白天工人清掉一點就矮一點
  for (const l of G.ladders) { if (l.rubble) continue; const z0 = l.foot ?? LAY.ladderFoot, o = thing(l, () => ladMesh(l.len)), th = Math.atan2(l.fs ? -Math.abs(l.tx - l.x) : l.tz - z0, l.h), k = max(0, min(1, l.up)), e = l.gone ? k * k : k; o.position.set(l.x, .05, l.fs ? l.z : z0); o.rotation.set(1.5 + (th - 1.5) * e, (l.fs || 0) * PI / 2, 0, 'YXZ'); }
  for (const s of G.stones) { const o = thing(s, () => { const m = new T.Mesh(rockG, rockM); m.castShadow = true; m.scale.setScalar(s.r); return m; }); o.position.set(s.x, s.y, s.z); if (!s.done) o.rotation.x += .1; }
  for (const b of G.boulders) { const o = thing(b, () => { const m = new T.Mesh(rockG, rockM); m.castShadow = true; m.scale.setScalar(b.r); return m; }); o.position.set(b.x, b.y, b.z); if (b.done === undefined) o.rotation.x += .12; }
  for (const b of G.shots) { const o = thing(b, () => { const g = new T.Group(); g.rock = new T.Mesh(rockG, rockM); g.rock.castShadow = true; g.rock.scale.setScalar(b.r); g.ring = new T.Mesh(new T.RingGeometry(1.9, 2.3, 32).rotateX(-PI / 2), new T.MeshBasicMaterial({ color: 0xff4a2a, transparent: true, opacity: .9, depthWrite: false })); g.ring.position.set(b.at[0], b.at[1] + .06, b.at[2]); g.add(g.rock, g.ring); return g; }); o.rock.position.set(b.x, b.y, b.z); o.ring.visible = !b.done; if (!b.done) { o.rock.rotation.x += .15; const k = 1 + max(0, b.t) * .35; o.ring.scale.set(k, 1, k); } } // 紅圈縮小到底就是落點
  for (const [k, o] of gear) if (!seen.has(k)) { scene.remove(o); o.traverse(m => m.geometry && m.geometry !== rockG && m.geometry.dispose()); gear.delete(k); }
}
return drawGear;
}

// ---- 粒子 ----
const bits = [], col = h => new T.Color(h), RED = [col(0xb3201a), col(0x7d120f), col(0x5c0b0a)], PC = { cut: RED, gore: RED, blood: RED, spurt: RED, drip: RED, meat: [col(0x5e0e0b), col(0x480a08), col(0x7a261f)], bone: [col(0xe6dcc4), col(0xd2c3a0)], lump: [col(0x5e0e0b), col(0x480a08), col(0x7a261f)], shard: [col(0x9aa0a6), col(0x6d7278), col(0x7d120f), col(0xb4babf)], chip: [col(0xb9a27c), col(0x8f8063)], chips: [col(0x7a5634), col(0x4a3220)], dust: [col(0xa8987a), col(0x94866a)], spark: [new T.Color(5, 3.6, 1.4), new T.Color(4, 2, .5)] };
let zoom = 1; /** 鏡頭拉遠時，血花和火花跟著放大，才看得見。 */
const N = { cut: 22, gore: 58, blood: 24, spurt: 8, drip: 2, meat: 10, bone: 5, lump: 4, shard: 6, chip: 6, chips: 26, dust: 6, spark: 9 }, SPD = { cut: 1.7, chips: 5, dust: 1.2, spark: 4, gore: 4.6, spurt: 1.5, drip: 1, meat: 5, bone: 5.5, lump: 3, shard: 4.4 }, BIG = { cut: .03, dust: .16, chips: .13, spark: .045, gore: .03, spurt: .026, meat: .07, bone: .05, lump: .05, shard: .036 }, LIFE = { dust: .5, spark: .38, meat: 14, bone: 14, lump: 14, shard: 14, gore: 1.6, blood: 1.6, spurt: 1.6, drip: 1.4 }, WET = new Set(['cut', 'gore', 'blood', 'spurt', 'drip', 'meat', 'lump']);
export const fx = (k, x, y, z, dx = 0, dz = 0) => {
  if (k === 'pool') return void splat(x, floorY(x, y + .3, z), z, .55 * dx + Math.random() * .3, 1); if (k === 'pop') { fx('gore', x, y, z, dx, dz); fx('gore', x, y, z, 0, 0); fx('meat', x, y, z, dx, dz); return fx('bone', x, y, z, dx, dz); }
  const near = LIFE[k] > 9 || k === 'dust' || k === 'chips' ? 1 : zoom, far = Math.sqrt(near), wet = WET.has(k), up = k === 'spurt' ? 2.6 : k === 'cut' ? .7 : LIFE[k] > 9 ? 1.5 : 0, s = (SPD[k] || 2.6) * far, push = k === 'spurt' ? 1.5 : k === 'cut' ? 3.8 : 2.4;
  const limit = particleLimit(G.foes?.length || 0);
  for (let i = 0; i < N[k] && bits.length < limit; i++) bits.push({ x, y, z, g: y, wet, solid: LIFE[k] > 9, vx: (Math.random() - .5) * s + dx * push * far, vy: up + Math.random() * s * (k === 'dust' ? .5 : 1), vz: (Math.random() - .5) * s + dz * push * far, r: (BIG[k] || .024) * near * (.6 + Math.random()), t: LIFE[k] || .8, c: PC[k][i % PC[k].length] });
};
// 血跡：血滴落地和屍體躺下的地方各留一塊，和屍體一樣一直留著
const STAINS = 3000, stains = []; let mesh = null, next = 0, swept = 0, fresh = 0; const M = new T.Matrix4(), Q = new T.Quaternion(), UP = new T.Vector3(0, 1, 0), TINT = [col(0x560b08), col(0x6b100b), col(0x420806)];
function splat(x, y, z, r, grow = 0) { stains[next] = { x, y: y + .03 + (next % 40) * .0006, g: y, z, r, k: grow ? .25 : 1, a: Math.random() * 6.3, e: .65 + Math.random() * .5, c: TINT[next % 3], n: 1 }; next = (next + 1) % STAINS; }
export function stainMesh(scene) {
  // 四種噴濺圖樣畫在一張圖上：中間一灘，外圍甩出去的小點
  const c = document.createElement('canvas'), n = 256; c.width = c.height = n * 2; const x = c.getContext('2d'); let seed = 7; const R = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const dot = (a, b, r, q = 1) => { x.beginPath(); x.ellipse(a, b, r, r * q, R() * 6, 0, 7); x.fill(); };
  for (let k = 0; k < 4; k++) { const cx = (k % 2 + .5) * n, cy = ((k >> 1) + .5) * n; x.save(); x.beginPath(); x.rect(cx - n / 2 + 2, cy - n / 2 + 2, n - 4, n - 4); x.clip(); x.fillStyle = '#fff'; x.filter = 'blur(1.6px)'; dot(cx, cy, 48, .85); for (let i = 0; i < 22; i++) { const a = R() * 6.3, d = 26 + R() * 34; dot(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 9 + R() * 17, .6 + R() * .4); } for (let i = 0; i < 46; i++) { const a = R() * 6.3, d = 70 + R() * R() * 52; dot(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 1.5 + R() * 5 * (1.2 - d / 125), .5 + R() * .5); } x.restore(); }
  const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; const g = new T.PlaneGeometry(2.6, 2.6).rotateX(-PI / 2), kind = new Float32Array(STAINS * 2); for (let i = 0; i < STAINS; i++) { kind[i * 2] = i % 2 * .5; kind[i * 2 + 1] = (i >> 1) % 2 * .5; } g.setAttribute('kind', new T.InstancedBufferAttribute(kind, 2));
  const mat = new T.MeshStandardMaterial({ map, roughness: .5, transparent: true, opacity: .84, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); mat.onBeforeCompile = q => { q.vertexShader = 'attribute vec2 kind;\n' + q.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n vMapUv = uv * .5 + kind;'); };
  mesh = new T.InstancedMesh(g, mat, STAINS); mesh.setColorAt(0, TINT[0]); mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.renderOrder = 1; mesh.count = 0; scene.add(mesh); pile = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), new T.MeshStandardMaterial({ roughness: .55 }), LUMPS); pile.setColorAt(0, TINT[0]); pile.frustumCulled = false; pile.receiveShadow = true; pile.count = 0; scene.add(pile);
}
// 落地的碎肉、碎骨、甲片：留在原地，只在新增時上傳
const LUMPS = 1600, lumps = []; let pile = null, nl = 0, lumpN = 0;
function settle(b) { if (!pile) return; lumps[nl] = { x: b.x, y: b.y, z: b.z, g: b.y - .04 }; put(nl, b.x, b.y, b.z, b.r, b.c); nl = (nl + 1) % LUMPS; }
function put(i, x, y, z, r, c) { M.compose(new T.Vector3(x, y - r * .2, z), Q.setFromAxisAngle(UP, i * 2.4), new T.Vector3(r * (1 + i % 3 * .3), r * .6, r * (1 + i % 2 * .5))); pile.setMatrixAt(i, M); pile.setColorAt(i, c); lumpN = 1; }
/** 城堡改建後，懸空的血跡和碎塊收掉；重新開始就全部清空。 */
function sweep() { const gone = o => G.wiped || Math.abs(floorY(o.x, o.g + .3, o.z) - o.g) > .3; const keep = stains.filter(s => !gone(s)); keep.forEach(s => s.n = 1); stains.length = 0; stains.push(...keep); next = keep.length % STAINS; fresh = -1; lumps.forEach((o, i) => { if (gone(o)) { M.makeScale(0, 0, 0); pile.setMatrixAt(i, M); lumpN = 1; } }); if (G.wiped) { lumps.length = nl = 0; lumpN = 1; bits.length = 0; } }
function drawStains(dt) {
  if (pile && lumpN) { lumpN = 0; pile.count = lumps.length; pile.instanceMatrix.needsUpdate = pile.instanceColor.needsUpdate = true; }
  if (!mesh) return; if ((G.swept || 0) !== swept) { swept = G.swept; sweep(); } let dirty = fresh !== stains.length; fresh = stains.length; mesh.count = stains.length;
  stains.forEach((s, i) => { if (s.k < 1) { s.k = min(1, s.k + dt * .28); s.n = 1; } if (!s.n) return; s.n = 0; dirty = true; M.compose(new T.Vector3(s.x, s.y, s.z), Q.setFromAxisAngle(UP, s.a), new T.Vector3(s.r * s.k, 1, s.r * s.k * s.e)); mesh.setMatrixAt(i, M); mesh.setColorAt(i, s.c); }); if (dirty) mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
}
export function drawBits(crowd, dt, dist = 40) {
  zoom = min(3, Math.max(1, dist / 45)); drawStains(dt); const thin = min(1, max(.34, dist / 66)); // 近看血滴要細，遠看才看得見
  for (let i = bits.length - 1; i >= 0; i--) {
    const b = bits[i]; b.t -= dt; if (b.t < 0) { bits.splice(i, 1); continue; }
    if (!b.lie) { b.vy -= 9 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      if (b.vy < 0 && b.y < b.g + .04) { const g = floorY(b.x, b.y + .3, b.z); if (g < b.g - .3) b.g = g; else if (b.y < g + .04) { b.y = g + .04; if (b.wet && Math.random() < .34) splat(b.x, g, b.z, b.solid ? .16 + Math.random() * .14 : .08 + Math.random() * .16); if (b.solid) settle(b); if (b.wet || b.solid) { bits.splice(i, 1); continue; } b.lie = 1; } else b.g = g; } }
    if (b.wet && !b.lie && !b.solid) crowd.drop(b, thin); else crowd.bit(b.x, b.y, b.z, b.r * min(1, b.t * 4), b.c); }
}
