// 新城的地形、河流、樹和材質。全部用畫面座標（不經過 bend），高低和規則的地勢對齊，所以人站得準。
import * as T from '../lib/three.module.min.js';
import { straighten, undo, bend, shore, channel, ring01, shift, upright, DEEP, WATER } from './land.js';
import { make, noise, fbm, rand, wear } from './tex.js';
import { HOUSES } from './grand.js';
import { CITY } from './layout.js';
const { sin, cos, max, min, abs, hypot, floor, PI } = Math, V = (x, y, z) => new T.Vector3(x, y, z), smooth = (a, b, v) => { const t = max(0, min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;

// ---- 材質：深色粗石、風化灰木、灰褐木瓦、茅草、斑駁的白灰泥 ----
/** 大小不一的野石砌牆：在長寬不等的格子裡撒點，離兩個最近點一樣遠的地方就是灰縫。 */
function fieldstone(cols, rows, base, vary, mortar, seed) {
  const R = rand(seed), S = Array.from({ length: cols * rows }, () => [R(), R(), R(), R()]);
  return (u, v) => {
    const w = (fbm(u * 6, v * 6, 6) - .5) * .5, x = u * cols + w, y = v * rows + w * .5, i0 = floor(x), j0 = floor(y); let a = 9, b = 9, s = S[0];
    for (let j = j0 - 1; j <= j0 + 1; j++) for (let i = i0 - 2; i <= i0 + 2; i++) { const jj = (j % rows + rows) % rows, q = S[jj * cols + (i % cols + cols) % cols], dx = (i + .5 + jj % 2 * .5 + (q[0] - .5) * .75 - x) * .82, dy = j + .5 + (q[1] - .5) * .42 - y, d = max(abs(dx) * .85 + abs(dy) * .3, abs(dy)) * .6 + hypot(dx, dy) * .4; if (d < a) { b = a; a = d; s = q; } else if (d < b) b = d; }
    const e = smooth(.02, .17, b - a), g = fbm(u * 40, v * 40, 40, 3), k = .72 + s[2] * vary + (g - .45) * .5, warm = (s[3] - .5) * .16; return [0, 1, 2].map(i => mix(mortar[i] * (.8 + g * .4), base[i] * k * (1 + (i === 0 ? warm : i === 2 ? -warm : 0)), e)).concat(e * (.55 + s[3] * .3) + g * .18);
  };
}
const boards = (n, base, gap = .07) => (u, v) => { const i = floor(u * n), f = u * n % 1, t = noise(i * 7 + 3, 5), g = noise(u * n * 8, v * 4 + i * 7, 0) * .5 + noise(u * n * 21, v * 7 + i * 3, 0) * .5, st = fbm(u * 4 + 9, v * 3, 4, 3), k = .66 + t * .4 + (g - .5) * .55 + (st - .45) * .5, e = min(1, min(f, 1 - f) / gap); return [...base.map((c, j) => c * k * (.3 + .7 * e) * (j === 2 ? 1 + (t - .5) * .12 : 1)), e * .6 + g * .4]; };
const shakes = (rows, n, base, vary) => (u, v) => { const r = v * rows, j = floor(r), f = r % 1, o = noise(j * 3 + 2, 7) * 3, x = u * n + o, i = floor(x) % n, q = x % 1, t = noise(i * 5 + 1, j * 9 + 4), h = noise(i * 3 + 8, j * 5 + 2) * .16, low = f < h + .06 ? .5 : 1, e = min(1, min(q, 1 - q) / .08), g = noise(u * n * 6, v * 22, 0), k = (.6 + t * vary + (g - .5) * .4) * (.45 + .55 * e) * low * (.8 + (1 - f) * .3); return [...base.map(c => c * k), (1 - f) * .6 * e + g * .25]; };
export function grandMats(M) {
  const set = (k, size, metres, fn, o = {}) => { const t = make(size, metres, fn), m = M[k] || (M[k] = new T.MeshStandardMaterial({ side: T.DoubleSide })); Object.assign(m, { ...t, roughness: .95, metalness: 0, bumpScale: 2.2, flatShading: false, ...o }); m.color.setHex(0xffffff); m.needsUpdate = true; return m; };
  set('stone', 512, 5.2, fieldstone(11, 18, [124, 117, 106], .5, [80, 75, 67], 7)); set('rubble', 512, 4, fieldstone(9, 13, [116, 110, 100], .5, [72, 67, 59], 11)); set('flag', 256, 3, fieldstone(5, 6, [134, 127, 114], .35, [70, 65, 57], 3)); set('fresh', 256, 4, fieldstone(7, 11, [176, 166, 148], .3, [96, 90, 80], 7));
  set('plaster', 512, 5, (u, v) => { const a = fbm(u * 5, v * 5, 5), b = fbm(u * 20, v * 20, 20, 3), c = fbm(u * 14 + 3, v * 3, 3, 3), k = .8 + a * .3 + (b - .45) * .2 - smooth(.5, .75, c) * .2; return [206 * k, 200 * k, 184 * k, b]; }, { bumpScale: .8 });
  set('board', 512, 2.4, boards(6, [150, 138, 121])); set('beam', 256, 1.6, boards(4, [74, 62, 50])); set('wood', 256, 2, boards(6, [146, 118, 86])); set('dark', 256, 2, boards(6, [86, 70, 54])); set('log', 256, 1.6, boards(5, [112, 98, 80]));
  set('shingle', 512, 3.2, shakes(12, 14, [134, 122, 102], .62)); set('roof', 512, 3.2, shakes(12, 14, [140, 98, 72], .5)); set('rust', 512, 3, (u, v) => { const [r, g, b, h] = boards(5, [138, 92, 62])(u, v), s = fbm(u * 6, v * 6, 6, 3), k = .8 + s * .5; return [r * k, g * k * .96, b * k * .92, h]; });
  set('thatch', 512, 2.8, (u, v) => { const j = v * 5 + (fbm(u * 9, v * 5, 5, 3) - .45) * .9 + 5, f = j % 1, g = noise(u * 70, v * 9, 0) * .6 + noise(u * 150, v * 16, 0) * .4, p = fbm(u * 5, v * 5, 5, 3), k = (.52 + g * .5) * (.74 + .34 * (1 - f)) * (.72 + p * .6); return [172 * k, 148 * k, 112 * k, g * .7 + (1 - f) * .3]; }, { bumpScale: 3 });
  for (const k of ['stone', 'rubble', 'flag']) wear(M[k]); for (const k of ['stone', 'plaster', 'wood', 'dark']) { const r = M['r' + k]; r.map = M[k].map; r.bumpMap = M[k].bumpMap; r.color.setHex(k === 'stone' || k === 'plaster' ? 0xffffff : 0xffffff); r.needsUpdate = true; }
  for (const k of ['stone', 'rubble', 'plaster', 'board', 'beam', 'wood', 'dark', 'log', 'shingle', 'roof', 'rust', 'thatch', 'flag']) if (M[k].side === T.DoubleSide) { M[k].side = T.FrontSide; M[k].shadowSide = T.DoubleSide; M[k].userData.two = 1; } // 牆的背面看不到，不要畫
  M.glow.color.setRGB(4, 1.35, .13); M.cloth.color.setHex(0x2c4468); M.red.color.setHex(0x8a3328); M.canvas.color.setHex(0xbdb39c); M.grit.map = M.dirt.map = null; M.grit.color.setHex(0x6d5a43); M.dirt.color.setHex(0x5e4c38); M.slate.color?.setHex(0x7f8790);
  return M;
}

// ---- 地形 ----
/** 對岸的山丘，只有遠景用，沒有人走得到。 */
const hills = (X, Z) => { const far = smooth(-108, -175, Z) + smooth(-95, -190, X) * .8 * smooth(40, -60, Z); return far > 0 ? min(1.3, far) * (7 + 13 * fbm(X * .012 + 40, Z * .012 + 40, 0, 3) + 16 * smooth(-150, -300, Z)) : 0; };
let last = [0, 0];
/** 畫面上 (X,Z) 的地面：高度和規則座標。 */
export function lie(X, Z) { const [x, z] = last = undo(X, Z, last), s = shift(x, 9, z); return { y: s[1] - channel(x, z) * DEEP * 1.5 + hills(X, Z), x, z }; }
/** 有沒有太靠近院子裡的房子。 */
const hut = (x, z) => HOUSES.reduce((d, [a, b, w, l, , r]) => { const c = cos(r), s = sin(r), u = (x - a) * c - (z - b) * s, v = (x - a) * s + (z - b) * c; return min(d, hypot(max(0, abs(u) - w / 2), max(0, abs(v) - l / 2))); }, 9);
function ground() {
  const n = 240, P = new Float32Array((n + 1) ** 2 * 3), C = new Float32Array((n + 1) ** 2 * 3), U = new Float32Array((n + 1) ** 2 * 2), I = [], m = t => Math.sign(t) * (abs(t) * 88 + abs(t) ** 5 * 260);
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
    const X = m(i / n * 2 - 1), Z = m(j / n * 2 - 1) - 14, k = j * (n + 1) + i; if (!i) last = [X, Z]; const { x, y, z } = lie(X, Z), a = noise(X * .07 + 90, Z * .07 + 90), b = noise(X * .42 + 90, Z * .42 + 90), c = fbm(X * .02 + 40, Z * .02 + 40, 0, 3), inn = abs(x) < CITY.x && z < CITY.z && z > CITY.back, t = ring01(x, z);
    P[k * 3] = X; P[k * 3 + 1] = y + (inn ? 0 : (b - .5) * .12); P[k * 3 + 2] = Z; U[k * 2] = X; U[k * 2 + 1] = Z;
    let r = .115 + a * .05 + b * .022, g = .16 + a * .052 + b * .024, l = .055 + a * .02; const lerp = (R, G, B, q) => { r = mix(r, R, q); g = mix(g, G, q); l = mix(l, B, q); }, mud = q => lerp(.165 + b * .05, .125 + b * .036, .085 + b * .022, q);
    if (inn && t <= .02) mud(.94); else if (inn) { // 主堡腳下和左後院是踩禿的黑土，門口的路和屋前也是
      const lane = abs(x + (b - .5) * 1.5) - 1.8, w = max(1 - smooth(.08, .3, t + (b - .5) * .2), x < -6 && z < 9 ? smooth(-6, -13, x) * (1 - smooth(5, 11, z)) : 0, 1 - smooth(0, 2, lane), (1 - smooth(.4, 2.6, hut(x, z) + (b - .5) * 1.8)) * .75, (x < 0 || x > 24) && (1 - smooth(.8, 2.6, abs(abs(x) - 30.2) + (b - .5))) ? .55 : 0); mud(min(.95, w));
    } else if (z > CITY.z) mud(max((1 - smooth(1.6, 4.4, abs(x - sin((z - 20) * .05) * 3) + (b - .5) * 2)), (1 - smooth(.3, 1.6, z - CITY.z - .9)) * .5) * .9);
    const zs = shore(x, z), sand = smooth(-15, -7, zs + (a - .5) * 9 + (b - .5) * 2) * (1 - smooth(60, 78, zs + a * 14)), dry = smooth(.58, .72, c) * (inn ? 0 : .5); lerp(.2, .19, .09, dry); lerp(.34 + b * .06, .285 + b * .05, .2 + b * .035, sand); const wet = smooth(-1.6, 1, zs) * (1 - smooth(43, 48, zs)); lerp(.12, .12, .1, wet * .8); if (zs > 80) lerp(.11 + a * .04, .165 + a * .04, .06, .7);
    C[k * 3] = r; C[k * 3 + 1] = g; C[k * 3 + 2] = l; if (i < n && j < n) I.push(k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2);
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('color', new T.BufferAttribute(C, 3)); g.setAttribute('uv', new T.BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
  const t = make(512, 7, (u, v) => { const a = fbm(u * 60, v * 60, 60, 2), b = fbm(u * 9, v * 9, 9, 4), s = noise(u * 190, v * 95, 0), k = .62 + a * .4 + (b - .45) * .35 + (s - .5) * .3; return [236 * k, 240 * k, 228 * k, a * .6 + s * .4]; });
  const mat = new T.MeshLambertMaterial({ ...t, vertexColors: true, bumpScale: 2.4 }); mat.color.setScalar(1.5); const o = new T.Mesh(g, mat); o.customDepthMaterial = upright(mat, 'PLAIN'); o.receiveShadow = true; o.renderOrder = 1; /* 等城堡畫完再畫，被擋住的草地就不用算 */ return { o, g };
}
let ripple = null;
function river(G) {
  const m = new T.MeshPhongMaterial({ color: 0x27404f, specular: 0x9fb2ba, shininess: 60 }); { const n = 256, D = new Uint8Array(n * n * 4), w = 2 * PI / n, h = (x, y) => sin((2 * x + 7 * y) * w) + .8 * sin((11 * y - 3 * x) * w + 1) + .5 * sin((5 * x + 17 * y) * w + 2) + .4 * sin((19 * x - 13 * y) * w + 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4; D[i] = 128 + (h(x + 1, y) - h(x - 1, y)) * 70; D[i + 1] = 128 + (h(x, y + 1) - h(x, y - 1)) * 70; D[i + 2] = 255; D[i + 3] = 255; } const t = new T.DataTexture(D, n, n); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(17, 13); t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; m.normalMap = t; m.normalScale.set(.13, .13); ripple = t; }
  upright(m, 'PLAIN'); const o = new T.Mesh(new T.PlaneGeometry(900, 440).rotateX(-PI / 2), m); o.renderOrder = 1; o.position.set(0, WATER - .35, -220); o.receiveShadow = true; o.raycast = () => { }; G.add(o); // 低於岸邊，只有河道露得出來
  const p = [], u = [], v = V(0, 0, 0); let q = null; for (let x = -118; x <= 120; x += .8) { let z = -52; for (let i = 0; i < 12; i++) z += shore(x, z) - 2.2 - .5 * noise(x * .5 + 200, 3); bend(v.set(x, 9, z)); const w = .5 + noise(x * .7 + 200, 8) * .9, y = WATER - .3, c = [v.x, y, v.z - w, v.x, y, v.z + .3]; if (q) { p.push(q[0], q[1], q[2], q[3], q[4], q[5], c[0], c[1], c[2], c[0], c[1], c[2], q[3], q[4], q[5], c[3], c[4], c[5]); } q = c; } // 岸邊的白浪
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); const f = new T.MeshBasicMaterial({ color: 0xe9ece6, transparent: true, opacity: .8, side: T.DoubleSide, depthWrite: false }); upright(f, 'PLAIN'); G.add(new T.Mesh(g, f));
}
export const flow = t => { if (ripple) ripple.offset.set(t * .004, t * .009); };

// ---- 樹：葉片畫在貼圖上，一棵樹由幾十張葉叢拼成 ----
function leafMap(needle) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const q = c.getContext('2d'), R = rand(needle ? 5 : 9);
  if (needle) { for (let i = 0; i < 46; i++) { const y = 14 + i * 5.1, w = 6 + (i / 46) ** .9 * 112 * (.8 + R() * .3); for (let j = 0; j < 40; j++) { const x = 128 + (R() * 2 - 1) * w, k = 34 + R() * 60 + (1 - abs(x - 128) / w) * -18; q.strokeStyle = `rgb(${k * .72},${k},${k * .62})`; q.lineWidth = 2 + R() * 2; q.beginPath(); q.moveTo(x, y); q.lineTo(x + (x - 128) * .1, y + 9 + R() * 12); q.stroke(); } } }
  else for (let i = 0; i < 430; i++) { const a = R() * 7, r = Math.sqrt(R()) * 108, x = 128 + cos(a) * r, y = 128 + sin(a) * r, k = 60 + R() * 95 - r * .1; q.save(); q.translate(x, y); q.rotate(R() * 7); q.fillStyle = `rgb(${k * .74},${k},${k * .42})`; q.beginPath(); q.ellipse(0, 0, 9 + R() * 5, 4 + R() * 3, 0, 0, 7); q.fill(); q.restore(); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}
function cards(L) { const p = [], n = [], u = []; for (const { at: [x, y, z], a, e, w, h, out } of L) { const c = cos(a), s = sin(a), U = V(c, 0, -s), W = V(s * sin(e), cos(e), c * sin(e)), P = (i, j) => [x + U.x * i * w + W.x * j * h, y + W.y * j * h, z + U.z * i * w + W.z * j * h]; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { p.push(...P(i, j)); n.push(...out); u.push((i + 1) / 2, (j + 1) / 2); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); return g; }
function trees(G) {
  const R = rand(31), oak = [], fir = [], far = [], put = (L, X, Z, s, tone) => { last = [X, Z]; const q = lie(X, Z); L.push({ X, Z, y: q.y - .15, s, r: R() * 7, tone }); }, ok = (X, Z) => { last = [X, Z]; const { x, z } = lie(X, Z); return shore(x, z) < -9 && (abs(x) > CITY.x + 5 || z > CITY.z + 7 || z < CITY.back - 6) && !(abs(x) < 27 && z > 0 && z < 92); };
  for (const [X, Z, s] of [[37, 47, 1.25], [55, 41, 1], [58, 30, .8], [-57, 26, 1.15], [-64, 12, .9], [-60, 38, 1.05], [66, 6, 1.1]]) put(oak, X, Z, s, .9 + R() * .2);
  for (let i = 0; i < 900 && oak.length < 60; i++) { const X = (R() - .5) * 230, Z = R() * 170 - 60; if (ok(X, Z) && noise(X * .04 + 60, Z * .04 + 60) > .55 && hypot(X, Z + 10) > 62) put(oak, X, Z, .75 + R() * .7, .8 + R() * .35); }
  for (let i = 0; i < 900 && fir.length < 70; i++) { const X = (R() - .5) * 260, Z = R() * 200 - 70; if (ok(X, Z) && noise(X * .03 + 9, Z * .03 + 70) > .56 && hypot(X, Z + 10) > 66) put(fir, X, Z, .8 + R() * .7, .75 + R() * .4); }
  for (let i = 0; i < 6000 && far.length < 1700; i++) { const X = (R() - .5) * 620, Z = -119 - R() ** 1.4 * 190, d = noise(X * .02 + 90, Z * .02 + 90); if (d < .52 - smooth(-150, -200, Z) * .52) continue; put(far, X, Z, .9 + R() * .9, .7 + R() * .4); }
  const M = new T.Matrix4(), Q = new T.Quaternion(), UP = V(0, 1, 0), c = new T.Color(), lay = (g, mat, L, deep, shade = true) => { const o = new T.InstancedMesh(g, mat, L.length); L.forEach((t, i) => { o.setMatrixAt(i, M.compose(V(t.X, t.y, t.Z), Q.setFromAxisAngle(UP, t.r), V(t.s, t.s, t.s))); o.setColorAt(i, c.setScalar(t.tone)); }); o.castShadow = shade; o.receiveShadow = shade; if (deep) o.customDepthMaterial = deep; o.frustumCulled = false; G.add(o); };
  const leafy = map => { const m = new T.MeshLambertMaterial({ map, alphaTest: .45, side: T.DoubleSide }), d = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map, alphaTest: .45, side: T.DoubleSide }); upright(m, 'PLAIN'); d.defines = { PLAIN: 1 }; return [m, d]; };
  const [lm, ld] = leafy(leafMap(0)), [nm, nd] = leafy(leafMap(1)), bark = new T.MeshStandardMaterial({ color: 0x4d4033, roughness: 1 }), bd = upright(bark, 'PLAIN'), L = [];
  for (const [bx, by, bz, br] of [[0, 5.2, 0, 2.2], [1.5, 4.2, .6, 1.6], [-1.5, 4.3, .4, 1.7], [.2, 4, -1.5, 1.6], [.2, 6.8, .1, 1.5], [-.3, 3.6, 1.4, 1.4]]) for (let i = 0; i < 15; i++) { const y = 1 - (i + .5) / 15 * 2, r = Math.sqrt(1 - y * y), a = i * 2.4, o = [cos(a) * r, y * .8 + .25, sin(a) * r]; L.push({ at: [bx + cos(a) * r * br * .75, by + y * br * .7, bz + sin(a) * r * br * .75], a: R() * 7, e: (R() - .5) * 1.4, w: 1.05, h: 1.05, out: o }); }
  lay(cards(L), lm, oak, ld); lay(new T.CylinderGeometry(.14, .34, 4.4, 7).translate(0, 2.2, 0), bark, oak, bd);
  const F = []; for (let i = 0; i < 5; i++) { const a = i * PI / 5; F.push({ at: [0, 4.6, 0], a, e: 0, w: 2.6, h: 4.6, out: [sin(a) * .6, .8, cos(a) * .6] }); } lay(cards(F), nm, fir, nd); lay(cards(F.filter((_, i) => i % 2 === 0)), nm, far, null, false);
}
/** 建出新城的地面。trample 讓敵人走過的草地越來越禿。 */
export function grandLand() {
  const G = new T.Group(), { o, g } = ground(); G.add(o); river(G); trees(G); return G;
}
/** 新城的光：右邊斜照的柔和陽光、灰綠的霧，對岸看得到但不搶眼。開戰時變陰。 */
const DAWN = new T.Color(0xa7b3ad), GLOOM = new T.Color(0x6d7779);
export function grandLight(scene, sky, sun, R, night, far) {
  scene.fog.color.copy(DAWN).lerp(GLOOM, night); scene.background.copy(scene.fog.color); scene.fog.near = far * .72; scene.fog.far = far + 290 - 70 * night;
  sun.target.position.set(-2, 0, -13); sun.position.set(50, 62, 14); sun.color.setRGB(1, .95, .85); sun.intensity = 3.1 - 1.2 * night; sky.color.setHex(0xc6d2d6); sky.groundColor.setHex(0x565443); sky.intensity = 2.15; R.toneMappingExposure = 1.04 - .08 * night;
  const c = sun.shadow.camera; if (c.right !== 76) { Object.assign(c, { left: -76, right: 76, top: 66, bottom: -66, near: 5, far: 190 }); c.updateProjectionMatrix(); }
}
