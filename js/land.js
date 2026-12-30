// 地勢：規則在方正平坦的座標裡算，畫面統一經過 bend()，城牆才會彎、城堡才會坐在山丘上、護城河才會陷下去。
// 頂點著色器和 JS 各有一份同樣的算式（SHAPE 只寫一次，兩邊共用），改形狀只改 SHAPE。城門前後（|x|<6、z -9～11）不變形。
import * as T from '../lib/three.module.min.js';
import { GRAND } from './mode.js';
/** 護城河狀態：[哪一條（0 沒有、1 內城、2 王城）, 橋的半寬, 0, 0]。所有材質共用同一個陣列。 */
export const MOAT = new Float32Array([0, 2.9, 0, 0]);
/** 依階段決定護城河走哪裡、橋多寬。有外堡就由外堡壓在河上。 */
export function setMoat(city, barb) { MOAT[0] = city ? 2 : 1; MOAT[1] = !city && barb ? 7.6 : 2.9; }
export const DEEP = 1.5, WATER = -.62;
// 只用兩邊都看得懂的寫法：F 是浮點變數，呼叫 abs、max、sin、length 和 sm。
/** 湖岸線：zs 大於 0 是水裡。 */
const SHORE = GRAND ? `
    F zs = -49.0 + max(-x - 30.0, 0.0) * 0.55 - max(x - 34.0, 0.0) * 0.25 + 2.2 * sin(x * 0.09) + 1.0 * sin(x * 0.27 + 1.0) - z;
` : `
    F zs = -53.0 + max(-x - 36.0, 0.0) * 0.9 - max(x - 4.0, 0.0) * 1.1 + 2.2 * sin(x * 0.16) + 1.2 * sin(x * 0.37 + 1.0) - z;
`;
/** 新城：內圈整個轉一個角度、右前角的圓堡和主塔放大、左前角往後收；外圈是歪一點的橢圓。T 是從內圈（0）走到外圈（1）。 */
const BETWEEN = `
    F t = max(0.0, min(1.0, max(max((abs(x) - 27.4) / 7.9, (z - 1.6) / 16.0), (-35.3 - z) / 1.9)));
`;
const NEW = {
  move: BETWEEN + `
    F a = abs(x); F side = x / max(a, 0.001);
    F m1 = 0.36 * (1.0 - sm(4.0, 15.0, length(vec2(x - 23.5, z + 4.0))));
    F m2 = 1.0 - sm(5.5, 20.0, length(vec2(x, z + 25.5)));
    F ix = x + (x - 23.5) * m1 + x * m2 * 0.36 + 2.0 * m2 - side * 1.2 * sm(2.5, 13.0, a) * sm(-16.0, -8.0, z);
    F iz = z + (z + 4.0) * m1 + (z + 25.5) * m2 * 0.28 - 3.0 * sm(11.5, 20.0, -x) * sm(-19.0, -8.5, z) + 17.0;
    F rx = (ix * 0.9171 - iz * 0.3986) * 0.94 - 2.0; F rz = (ix * 0.3986 + iz * 0.9171) * 0.94 - 19.0;
    F u = a / 38.0; F v = abs(z + 9.0) / 29.0; F o = 0.24 * (1.0 - sm(1.2, 2.7, max(u, v)));
    F ox = x - x * o * sm(0.25, 1.2, v) * sm(5.0, 20.0, a) + side * 9.0 * sm(0.0, 38.0, a);
    F oz = z - (z + 9.0) * o * sm(0.25, 1.2, u) + 8.0 * sm(0.0, 20.0, z) - 15.0 * sm(0.0, 38.0, -z);
    F mx = rx + (ox - rx) * t - x; F mz = rz + (oz - rz) * t - z;`,
  rise: BETWEEN + `
    F h = -6.5 * sm(0.0, 45.0, length(vec2((max(x - 56.0, 0.0) + max(-x - 56.0, 0.0)) * sm(2.0, 26.0, z), max(z - 33.0, 0.0)))) + 1.7 * (1.0 - sm(0.0, 1.0, t));`,
  ditch: `${SHORE}
    F m = sm(0.0, 6.0, zs) * (1.0 - sm(38.0, 48.0, zs + 5.0 * sin(x * 0.05)));`,
};
const SHAPE = GRAND ? NEW : {
  /** 水平位移：左右不對稱的輪廓，牆線帶一點歪。u、v 把方正的城角往內收，內外兩圈牆都變成不規則的橢圓；內牆和外牆之間再拉寬 5 公尺。 */
  move: `
    F a = abs(x); F e = sm(6.0, 23.0, a); F r = sm(-1.0, 1.0, x); F f = sm(-30.0, -4.0, z); F s = r * 2.0 - 1.0;
    F mx = s * e * (r * 3.4 * (1.0 - sm(-27.0, -9.0, z)) + (1.0 - r) * (3.0 * sm(-32.0, -18.0, z) * (1.0 - sm(-18.0, -3.0, z)) - 1.6 * (1.0 - sm(-33.0, -20.0, z))) + 0.4 * sin(z * 0.43));
    F mz = e * (f * (-1.8 - 2.6 * r) + (1.0 - f) * (3.4 - 2.4 * r) + 0.4 * sin(x * 0.44));
    F u = a / 38.0; F v = abs(z + 9.0) / 29.0; F o = (0.13 + 0.09 * r) * (1.0 - sm(1.2, 2.7, max(u, v)));
    mx = mx - x * o * sm(0.25, 1.2, v) * sm(5.0, 20.0, a) + x / max(a, 1.0) * 5.0 * sm(27.5, 35.2, a); mz = mz - (z + 9.0) * o * sm(0.25, 1.2, u);`,
  /** 高低：城堡和護城河坐在整平的台地上（牆、房子才會直），台地外才是下坡，背後和西側靠湖不下坡。k 是哪一條護城河；王城的主堡墊在土丘上，前面緩、背後陡。 */
  rise: `
    F w = sm(1.4, 1.6, k); F q = length(vec2(max(x - 43.0 - 13.0 * w, 0.0) + max(-x - 43.0 - 13.0 * w, 0.0) * sm(-20.0, 10.0, z), max(z - 11.0 - 22.0 * w, 0.0)));
    F b = length(vec2(max(abs(x) - 28.2, 0.0) / 7.2, max(z - 2.5, 0.0) / 11.0 + max(-35.2 - z, 0.0) / 1.4));
    F h = -7.5 * sm(0.0, 40.0, q) + w * 3.4 * (1.0 - sm(0.0, 1.0, b));`,
  /** 護城河和城堡背後的湖：0 是岸上，1 是河底。k 是哪一條，zs 是離湖岸多遠。 */
  ditch: `${SHORE}    F c = sm(1.4, 1.6, k); F za = -4.0 + 24.0 * c; F zb = -32.0 - 6.5 * c;
    F d = length(vec2(max(abs(x) - 30.0 - 13.0 * c, 0.0), max(z - za, 0.0) + max(zb - z, 0.0)));
    F m = sm(5.6, 7.4, d) * (1.0 - sm(10.8, 12.8, d)) * sm(0.4, 0.6, k);
    F t = max(0.0, min(1.0, ((x - 32.0) * 11.0 - (z - 5.0) * 9.0) / 202.0));
    m = m * (1.0 - (1.0 - c) * (1.0 - sm(1.8, 3.4, length(vec2(x - 32.0 - 11.0 * t, z - 5.0 + 9.0 * t)))));
    m = m * (1.0 - sm(9.0, 14.0, x) * (1.0 - sm(-37.0, -31.0, z))) * (1.0 - c * sm(37.0, 42.0, x));
    m = max(m, sm(0.0, 5.0, zs) * (1.0 - sm(66.0, 78.0, zs + 5.0 * sin(x * 0.07))) * sm(0.4, 0.6, k));`,
};
const sm = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const js = (args, body, out) => new Function('sm', 'abs', 'max', 'min', 'sin', 'length', 'vec2', `return (${args}) => { ${body.replace(/\bF /g, 'let ')} return ${out}; }`)(sm, Math.abs, Math.max, Math.min, Math.sin, v => Math.hypot(v[0], v[1]), (a, b) => [a, b]);
const move = js('x, z', SHAPE.move, '[mx, mz]'), apart = GRAND ? js('x, z', BETWEEN, 't') : () => 0, lift = js('x, z, k', SHAPE.rise, 'h'), rise = (x, z) => lift(x, z, MOAT[0]), ditch = js('x, z, k', SHAPE.ditch, 'm');
/** 離湖岸多遠，水裡是正的。 */
export const shore = js('x, z', SHORE, 'zs');
const G = s => s.replace(/\bF /g, 'float ');
/** 新城：0 在主堡腳下，1 在外圈牆邊。 */
export const ring01 = apart;
/** 沒有橋時河床的深度 0～1。 */
export const channel = (x, z) => MOAT[0] ? ditch(x, z, MOAT[0]) : 0;
const bridge = (x, z) => !GRAND && z > -10 ? 1 - sm(MOAT[1], MOAT[1] + .9, Math.abs(x)) : 0;
/** 橋下還要再挖多深，地形專用。 */
export const under = (x, z) => MOAT[1] < 4 ? bridge(x, z) * channel(x, z) : 0;
/** 人踩在這裡會陷多深 0～1，橋上是 0。 */
export const wade = (x, z) => channel(x, z) * (1 - bridge(x, z));
const sink = (x, y, z) => { const k = 1 - sm(2, 6, y); return k > 0 ? wade(x, z) * DEEP * k : 0; };
/** 規則座標換成畫面座標，直接改 v。dry 是不跟著河床下陷（水面、鏡頭）。 */
export function bend(v, dry) { const { x, y, z } = v, [mx, mz] = move(x, z); return v.set(x + mx, y + rise(x, z) - (dry ? 0 : sink(x, y, z)), z + mz); }
/** 地勢把這一點推了多少：直立的東西整個照腳下的位移搬，才不會跟著坡歪掉。 */
export const shift = (x, y, z) => { const [mx, mz] = move(x, z); return [mx, rise(x, z) - sink(x, y, z), mz]; };
/** 畫面座標換回規則座標，直接改 v。 */
export function straighten(v) {
  const { x: X, y: Y, z: Z } = v; let x = X, y = Y, z = Z; if (GRAND) [x, z] = undo(X, Z); else for (let i = 0; i < 24; i++) { const [mx, mz] = move(x, z); x += (X - mx - x) * .8; z += (Z - mz - z) * .8; }
  const h = rise(x, z); y = Y - h; for (let i = 0; i < 12; i++) y = Y - h + sink(x, y, z); return v.set(x, y, z);
}
/** 新城的扭曲很大，用查表找起點再逼近。near 是附近已經算好的答案。 */
let table = null; const cell = v => Math.floor(v / 4);
export function undo(X, Z, near) {
  const run = (x, z) => { let r = 1e9; for (let i = 0; i < 16; i++) { const [mx, mz] = move(x, z), ex = X - x - mx, ez = Z - z - mz; r = Math.abs(ex) + Math.abs(ez); if (r < 1e-5) break; const h = .01, [ax, az] = move(x + h, z), [bx, bz] = move(x, z + h), p = 1 + (ax - mx) / h, q = (bx - mx) / h, s = (az - mz) / h, t = 1 + (bz - mz) / h, D = p * t - q * s || 1e-6; let dx = (ex * t - ez * q) / D, dz = (ez * p - ex * s) / D; const l = Math.hypot(dx, dz), k = l > 3 ? 3 / l : 1; x += dx * k; z += dz * k; } return [x, z, r]; };
  if (near) { const o = run(...near); if (o[2] < .01) return o; }
  if (!table) { table = new Map(); const put = (x, z) => { const [mx, mz] = move(x, z), k = cell(x + mx) + ',' + cell(z + mz); (table.get(k) || table.set(k, []).get(k)).push([x, z, x + mx, z + mz]); }; for (let x = -70; x <= 70; x += 1.5) for (let z = -60; z <= 40; z += z < -35 && z > -37.4 ? .15 : 1.2) put(x, z); }
  const L = []; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const q of table.get(cell(X) + i + ',' + (cell(Z) + j)) || []) L.push([Math.hypot(q[2] - X, q[3] - Z), q]); L.sort((a, b) => a[0] - b[0]);
  let best = null; for (const [, q] of [...L.slice(0, 6), [0, [X, Z]]]) { const o = run(q[0], q[1]); if (o[2] < .001) return o; if (!best || o[2] < best[2]) best = o; } return best;
}
/** 這裡的方向被轉了多少：規則裡朝 +z 的人，在畫面上要多轉這個角度。 */
export const spin = (x, z) => { if (!GRAND) return 0; const a = move(x, z - .3), b = move(x, z + .3); return Math.atan2(b[0] - a[0], .6 + b[1] - a[1]); };
/** 把畫面上的射線換成規則座標裡的直線，在 t 附近最準。 */
export function aimRay(ray, t, out) {
  const a = ray.origin.clone().addScaledVector(ray.direction, t - 3), b = ray.origin.clone().addScaledVector(ray.direction, t + 3); straighten(a); straighten(b);
  out.direction.copy(b).sub(a).normalize(); out.origin.copy(a).addScaledVector(out.direction, 3 - t); return out;
}
/** 畫面上的射線打到哪個模型。先用直線猜，再照碰到的地方修兩次。 */
export function pick(rc, list) {
  const R = rc.ray.clone(), v = new T.Vector3(); let t = R.direction.y < -.05 ? R.origin.y / -R.direction.y : 60, hit = null;
  for (let i = 0; i < 3; i++) { aimRay(R, t, rc.ray); const h = rc.intersectObjects(list, true)[0]; if (!h) break; hit = h; t = bend(v.copy(h.point)).sub(R.origin).dot(R.direction); }
  rc.ray.copy(R); return hit;
}

// ---- 接進 three.js 的內建材質：所有網格、陰影都走同一段 ----
const C = T.ShaderChunk;
if (!C.common.includes('landBend')) {
  C.common += `
#ifndef LAND_BEND
#define LAND_BEND
uniform float uMoat[4];
float sm(float a, float b, float v){ float t = clamp((v - a) / (b - a), 0.0, 1.0); return t * t * (3.0 - 2.0 * t); }
vec3 landBend(vec3 p){
  float x = p.x, z = p.z, k = uMoat[0];
  vec2 mv; { ${G(SHAPE.move)} mv = vec2(mx, mz); }
  float up; { ${G(SHAPE.rise)} up = h; }
  #ifndef DRY
  if (k > 0.5 && p.y < 6.0) { ${G(SHAPE.ditch)} up -= m * ${DEEP.toFixed(2)} * (1.0 - sm(2.0, 6.0, p.y)) * (z > -10.0 ? sm(uMoat[1], uMoat[1] + 0.9, abs(x)) : 1.0); }
  #endif
  return vec3(x + mv.x, p.y + up, z + mv.y);
}
vec3 landAt = vec3(1e9), landTo; // 扭曲很貴，同一個頂點只算一次，法線、位置、陰影共用
vec3 landOnce(vec3 p){ if (p != landAt) { landAt = p; landTo = landBend(p); } return landTo; }
#endif
`;
  // 不會動的模型由 settle() 先算好位置和法線；沒有這兩個屬性時，顯示卡給的預設值 w 是 1，就照舊現算。
  C.batching_pars_vertex += '\n#if !defined(USE_INSTANCING) && !defined(PLAIN) && !defined(STAND) && !defined(ROOTED)\n#define LAND_BAKED\nattribute vec4 landPos;\nattribute vec3 landNor;\n#endif\n';
  // 直立的東西不逐點扭曲，只照腳下位移：STAND 是每個 instance 的原點，ROOTED 是人海的 iPos，PLAIN 是 JS 已經算好的。
  const SET = v => `
#if defined(STAND) && defined(USE_INSTANCING)
  { vec3 root = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; ${v}.xyz += landOnce(root) - root; }
#elif defined(ROOTED)
  { vec3 root = vec3(iPos.x, 0.0, iPos.y); ${v}.xyz += landOnce(root) - root; }
#elif !defined(PLAIN)
#ifdef LAND_BAKED
  if (landPos.w > 1.5) ${v}.xyz = landPos.xyz; else
#endif
  ${v}.xyz = landOnce(${v}.xyz);
#endif
`;
  C.project_vertex = C.project_vertex.replace('mvPosition = modelViewMatrix * mvPosition;', 'mvPosition = modelMatrix * mvPosition;' + SET('mvPosition') + 'mvPosition = viewMatrix * mvPosition;');
  if (GRAND) C.defaultnormal_vertex = C.defaultnormal_vertex.replace('transformedNormal = normalMatrix * transformedNormal;', `
#if defined(PLAIN) || defined(STAND) || defined(ROOTED) || defined(USE_INSTANCING) // 人物的矩陣已經轉過向
  transformedNormal = normalMatrix * transformedNormal;
#else
#ifdef LAND_BAKED
  if (landPos.w > 1.5) transformedNormal = mat3(viewMatrix) * landNor; else
#endif
  { vec3 at = (modelMatrix * vec4(position, 1.0)).xyz, o = landOnce(at), bx = landBend(at + vec3(0.1, 0.0, 0.0)) - o, bz = landBend(at + vec3(0.0, 0.0, 0.1)) - o, n = mat3(modelMatrix) * transformedNormal; bx *= 10.0; bz *= 10.0;
    transformedNormal = mat3(viewMatrix) * normalize(vec3(bz.z * n.x - bx.z * n.z, n.y * (bx.x * bz.z - bx.z * bz.x), bx.x * n.z - bz.x * n.x)); }
#endif`);
  C.worldpos_vertex = C.worldpos_vertex.replace('worldPosition = modelMatrix * worldPosition;', 'worldPosition = modelMatrix * worldPosition;' + SET('worldPosition'));
  for (const k of ['basic', 'lambert', 'phong', 'standard', 'physical', 'depth', 'distanceRGBA', 'sprite']) if (T.ShaderLib[k]) T.ShaderLib[k].uniforms.uMoat = { value: MOAT };
  const S = new T.Sphere(); T.Frustum.prototype.intersectsObject = function (o) { // 變形後會離開原本的外框，剔除時放寬
    if (o.boundingSphere !== undefined) { if (o.boundingSphere === null) o.computeBoundingSphere(); S.copy(o.boundingSphere); } else { if (o.geometry.boundingSphere === null) o.geometry.computeBoundingSphere(); S.copy(o.geometry.boundingSphere); }
    S.applyMatrix4(o.matrixWorld); S.radius += 13; return this.intersectsSphere(S);
  };
}
/** 讓材質用 kind（STAND、ROOTED、PLAIN）的畫法，回傳配套的影子材質。 */
export function upright(mat, kind) { mat.defines = { ...mat.defines, [kind]: 1 }; return DARK[kind] ||= Object.assign(new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }), { defines: { [kind]: 1 } }); }
const DARK = {};
// ---- 不會動的模型先把扭曲算好，顯示卡就不用每格重算 ----
const seen = new Map(), SPAN = 2500; let ticks = 0, wet = '', work = null;
const loose = (o, s) => { if (s.on) { s.on = false; o.geometry.deleteAttribute('landPos'); o.geometry.deleteAttribute('landNor'); } };
const same = (a, b) => { for (let i = 0; i < 16; i++) if (Math.abs(a[i] - b[i]) > 1e-6) return false; return true; };
/** 每格呼叫一次：放著不動的模型每次算一小段，算完才換上；動過的（門、風車）馬上改回現算，之後不再試。 */
export function settle(scene) {
  const now = [...MOAT].join(); if (now !== wet) { wet = now; work = null; for (const [o, s] of seen) loose(o, s); }
  if (ticks++ % 40 === 0) {
    const live = new Set(), uses = new Map(); scene.traverse(o => { if (!o.isMesh || o.isInstancedMesh || Array.isArray(o.material) || o.material.isShaderMaterial || !o.geometry.attributes.normal) return; const d = o.material.defines; if (d && (d.PLAIN || d.STAND || d.ROOTED || d.DRY)) return; live.add(o); uses.set(o.geometry, (uses.get(o.geometry) || 0) + 1); });
    for (const o of seen.keys()) if (!live.has(o)) seen.delete(o); if (work && !live.has(work.o)) work = null;
    for (const o of live) { let s = seen.get(o); if (!s) seen.set(o, s = { at: o.matrixWorld.elements.slice(), calm: 0, on: false }); s.calm++; s.v ??= o.geometry.attributes.position.version; s.one = uses.get(o.geometry) === 1; s.geo ??= o.geometry; if (s.geo !== o.geometry) { s.geo = o.geometry; s.v = o.geometry.attributes.position.version; s.on = false; s.calm = 0; } }
  }
  for (const [o, s] of seen) if (!same(s.at, o.matrixWorld.elements) || s.v !== undefined && s.v !== o.geometry.attributes.position.version) { loose(o, s); s.at = o.matrixWorld.elements.slice(); s.v = o.geometry.attributes.position.version; s.calm = -1e9; if (work && work.o === o) work = null; }
  if (!work) for (const [o, s] of seen) if (!s.on && s.one && s.calm > 1) { const n = o.geometry.attributes.position.count; work = { o, s, g: o.geometry, i: 0, n, P: new Float32Array(n * 4), N: new Float32Array(n * 3), m: new T.Matrix3().setFromMatrix4(o.matrixWorld) }; break; }
  if (!work) return; const { o, s, g, n, P, N, m } = work; if (g !== o.geometry) { work = null; return; }
  const p = g.attributes.position, q = g.attributes.normal, v = new T.Vector3(), w = new T.Vector3(), end = Math.min(n, work.i + SPAN), h = .1;
  for (let i = work.i; i < end; i++) {
    v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); w.fromBufferAttribute(q, i).applyMatrix3(m); const { x, y, z } = v, [a, b] = move(x, z), [c, d] = move(x + h, z), [e, f] = move(x, z + h), xx = 1 + (c - a) / h, xz = (d - b) / h, zx = (e - a) / h, zz = 1 + (f - b) / h;
    P[i * 4] = x + a; P[i * 4 + 1] = y + rise(x, z) - sink(x, y, z); P[i * 4 + 2] = z + b; P[i * 4 + 3] = 2; w.set(zz * w.x - xz * w.z, w.y * (xx * zz - xz * zx), xx * w.z - zx * w.x).normalize(); N[i * 3] = w.x; N[i * 3 + 1] = w.y; N[i * 3 + 2] = w.z;
  }
  work.i = end; if (end === n) { g.setAttribute('landPos', new T.BufferAttribute(P, 4)); g.setAttribute('landNor', new T.BufferAttribute(N, 3)); s.on = true; work = null; }
}
/** 給檢查用：算好了幾個、總共幾個。 */
export const settled = () => [[...seen.values()].filter(s => s.on).length, seen.size];
/** 太長的三角形切開，牆和路才彎得過去。只看邊長決定怎麼切，相鄰的面不會裂開。q 是 { p, n, u }。 */
export function subdivide(q, max) {
  const P = [], N = [], U = [], M2 = max * max, d2 = (a, b) => (a[0] - b[0]) ** 2 + (a[2] - b[2]) ** 2, mid = (a, b) => a.map((v, i) => (v + b[i]) / 2);
  const out = v => { P.push(v[0], v[1], v[2]); N.push(v[3], v[4], v[5]); U.push(v[6], v[7]); };
  const cut = (a, b, c, n) => { const x = d2(a, b), y = d2(b, c), z = d2(c, a), m = Math.max(x, y, z); if (m <= M2 || n > 12) { out(a); out(b); out(c); return; } if (m === x) { const o = mid(a, b); cut(a, o, c, n + 1); cut(o, b, c, n + 1); } else if (m === y) { const o = mid(b, c); cut(a, b, o, n + 1); cut(a, o, c, n + 1); } else { const o = mid(c, a); cut(a, b, o, n + 1); cut(o, b, c, n + 1); } };
  const at = i => [q.p[i * 3], q.p[i * 3 + 1], q.p[i * 3 + 2], q.n[i * 3], q.n[i * 3 + 1], q.n[i * 3 + 2], q.u[i * 2], q.u[i * 2 + 1]];
  for (let i = 0; i < q.p.length / 3; i += 3) cut(at(i), at(i + 1), at(i + 2), 0); return { p: P, n: N, u: U };
}
/** 水面：只鋪有河的地方。 */
export function water() {
  const p = [], uv = [], on = (x, z) => channel(x, z) > .02, lay = (x0, x1, z0, z1, s, skip) => { for (let x = x0; x < x1; x += s) for (let z = z0; z < z1; z += s) { if (skip && skip(x, z) || !on(x, z) && !on(x + s, z) && !on(x, z + s) && !on(x + s, z + s)) continue; if (skip) { const side = [[[0, 0], [0, 1], x === 64 && z >= -60 && z < 40], [[0, 1], [1, 1], z === -64 && x >= -64 && x < 64], [[1, 1], [1, 0], x === -68 && z >= -60 && z < 40], [[1, 0], [0, 0], z === 40 && x >= -64 && x < 64]]; if (side.some(q => q[2])) { /* 靠著細格子的那一邊也切細，接縫才不會裂開 */ for (const [A, C, fine] of side) for (let i = 0, n = fine ? s : 1; i < n; i++) for (const [a, b] of [[.5, .5], [A[0] + (C[0] - A[0]) * i / n, A[1] + (C[1] - A[1]) * i / n], [A[0] + (C[0] - A[0]) * (i + 1) / n, A[1] + (C[1] - A[1]) * (i + 1) / n]]) { p.push(x + a * s, WATER, z + b * s); uv.push((x + a * s) / 7, (z + b * s) / 7); } continue; } } for (const [a, b] of [[0, 0], [0, 1], [1, 0], [1, 0], [0, 1], [1, 1]]) { p.push(x + a * s, WATER, z + b * s); uv.push((x + a * s) / 7, (z + b * s) / 7); } } };
  lay(-64, 64, -60, 40, 1); lay(-208, 208, -180, 44, 4, (x, z) => x >= -64 && x < 64 && z >= -60 && z < 40); // 近的切細，湖面切粗
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); if (!p.length) return null;
  const m = new T.Mesh(g, look ||= surface()); m.receiveShadow = true; m.renderOrder = 1; m.raycast = () => { }; return m;
}
let look = null;
function surface() {
  const n = 128, D = new Uint8Array(n * n * 4), w = 2 * Math.PI / n, h = (x, y) => Math.sin((3 * x + 2 * y) * w) + .7 * Math.sin((5 * y - 2 * x) * w + 1) + .45 * Math.sin((9 * x + 7 * y) * w + 2) + .35 * Math.sin((11 * x - 8 * y) * w + 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4; D[i] = 128 + (h(x + 1, y) - h(x - 1, y)) * 60; D[i + 1] = 128 + (h(x, y + 1) - h(x, y - 1)) * 60; D[i + 2] = 255; D[i + 3] = 255; }
  const map = new T.DataTexture(D, n, n); map.wrapS = map.wrapT = T.RepeatWrapping; map.magFilter = T.LinearFilter; map.minFilter = T.LinearMipmapLinearFilter; map.generateMipmaps = true; map.needsUpdate = true;
  const m = new T.MeshPhongMaterial({ color: 0x587580, specular: 0x8a9aa0, shininess: 30, normalMap: map, normalScale: new T.Vector2(.28, .28), transparent: true, opacity: .84, depthWrite: false }); m.defines = { DRY: 1 }; return m;
}
export const flow = t => { if (look) look.normalMap.offset.set(t * .012, t * .008); };
