// 人海的畫法：一個合併的低面數獸人，用一次繪圖畫完所有人。走路、倒下、血泊都在頂點著色器裡算；箭雨也是。
import * as T from '../lib/three.module.min.js';
const C = v => new T.Color(v), PI = Math.PI;
/** 每塊帶一個 limb 編號：0 身體 1 左腿 2 右腿 3 左臂 4 右臂 5 地上的影子 6 長矛 7 刀 8 盾 9 火把。 */
function orc() {
  const P = [], N = [], K = [], L = [], put = (g, limb, col, tint = 0) => { g = g.index ? g.toNonIndexed() : g; g.computeVertexNormals(); const p = g.attributes.position, n = g.attributes.normal, c = C(col); for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); K.push(c.r, c.g, c.b); L.push(limb, tint); } };
  const cyl = (a, b, h, x, y, z, s = 6, rx = 0) => new T.CylinderGeometry(a, b, h, s, 1).rotateX(rx).translate(x, y, z), box = (w, h, d, x, y, z) => new T.BoxGeometry(w, h, d).translate(x, y, z);
  put(cyl(.36, .27, .74, 0, 1.42, 0, 7), 0, 0x6e5238, 1); put(cyl(.27, .33, .34, 0, .94, 0, 7), 0, 0x54402c, 1); put(box(.8, .2, .4, 0, 1.72, -.03), 0, 0x7a746a); // 破皮甲和鐵肩
  put(new T.IcosahedronGeometry(.2, 0).scale(1, 1.1, 1.05).translate(0, 1.96, .08), 0, 0x6f7a4c, 2); put(new T.SphereGeometry(.225, 7, 3, 0, PI * 2, 0, PI / 2).scale(1, .8, 1.05).translate(0, 2.0, .04), 0, 0x6d665c); // 圓鐵盔
  for (const s of [-1, 1]) { const l = s < 0 ? 1 : 2, a = s < 0 ? 3 : 4; put(cyl(.15, .1, .86, s * .17, .45, 0), l, 0x5a4832, 1); put(box(.17, .12, .34, s * .17, .06, .06), l, 0x37291c); put(cyl(.12, .09, .74, s * .45, 1.36, .04), a, 0x6f7a4c, 2); }
  put(new T.CircleGeometry(.62, 8).rotateX(-PI / 2).translate(0, .05, 0), 5, 0x14100b);
  put(cyl(.022, .022, 2.7, .5, 1.55, .22, 4), 6, 0x4b3823); put(new T.ConeGeometry(.06, .26, 4).translate(.5, 3.0, .22), 6, 0x8a8a86);
  put(box(.04, .95, .1, .5, 1.5, .3), 7, 0x82817c); put(new T.CylinderGeometry(.4, .4, .07, 8).rotateX(PI / 2).translate(-.5, 1.25, .32), 8, 0x4a2c1c, 1);
  put(cyl(.03, .03, .9, .5, 1.5, .25, 4), 9, 0x3d2a1a); put(new T.ConeGeometry(.13, .42, 5).translate(.5, 2.12, .25), 9, 0xff8a2a, 3);
  const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(K, 3)); g.setAttribute('limb', new T.Float32BufferAttribute(L, 2)); return g;
}
const HEAD = `
attribute vec2 limb; attribute vec4 iPos; attribute vec4 iAct; varying float vGlow;
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
/* 骨架：先擺動四肢，再倒下，最後轉向 */
vec3 hPose(vec3 p, float n){
  float L = limb.x, sd = iAct.w, w = iAct.y, f = max(0.0, iAct.z), sw = sin(iAct.x) * w * 0.62, ease = f * f * (3.0 - 2.0 * f);
  if (L < 0.5 || L > 2.5 && L < 4.5 || L > 5.5) p.y += n * abs(cos(iAct.x)) * 0.06 * w;
  float a = 0.0, h = 0.86; if (L > 0.5 && L < 1.5) a = sw; else if (L > 1.5 && L < 2.5) a = -sw; else if (L > 2.5 && L < 3.5 || L > 7.5 && L < 8.5) { a = -sw * 0.7 - 0.25; h = 1.7; } else if (L > 3.5 && L < 4.5 || L > 6.5 && L < 7.5) { a = sw * 0.7 - 0.45; h = 1.7; }
  if (L > 0.5 && (L < 4.5 || L > 6.5 && L < 8.5)) { a = mix(a, (sd - 0.5) * 1.6, ease); p.y -= h * n; p.yz = rot(a) * p.yz; p.y += h * n; }
  if (L > 4.5 && L < 5.5) { p.xz *= mix(1.0, 1.5, ease * n); }
  else { float dir = fract(sd * 9.0) > 0.45 ? -1.0 : 1.0; p.yz = rot(dir * ease * 1.5) * p.yz; p.y += n * ease * 0.2; }
  p.xz = rot(-iPos.z) * p.xz; return p; }
`;
export function makeHordeView(scene, n) {
  const g = orc(), pos = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4), act = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4); pos.setUsage(T.DynamicDrawUsage); act.setUsage(T.DynamicDrawUsage); g.setAttribute('iPos', pos); g.setAttribute('iAct', act); g.instanceCount = 0;
  const m = new T.MeshLambertMaterial({ vertexColors: true, flatShading: false });
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + HEAD)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = hPose(normal, 0.0);')
      .replace('#include <begin_vertex>', `float sc = iPos.w, sd = iAct.w, L = limb.x; vec3 transformed = position;
        float kind = fract(sd * 17.0); bool show = L < 5.5 || (L < 6.5 ? kind < 0.45 : L < 8.5 ? kind >= 0.45 && kind < 0.9 : kind >= 0.9); if (!show) transformed = vec3(0.0, 1.0, 0.0);
        transformed = hPose(transformed, 1.0) * sc; if (!show) transformed *= 0.0; transformed.xz += iPos.xy; vGlow = limb.y > 2.5 && iAct.z == 0.0 ? 1.0 : 0.0;
        #ifdef USE_COLOR
        if (limb.y > 0.5 && limb.y < 1.5) vColor.rgb *= mix(vec3(0.75, 0.7, 0.65), vec3(1.5, 1.25, 1.05), fract(sd * 31.0)); else if (limb.y > 1.5 && limb.y < 2.5) vColor.rgb *= mix(vec3(0.7, 0.72, 0.75), vec3(1.25, 1.1, 0.95), fract(sd * 23.0));
        if (L > 4.5 && L < 5.5) vColor.rgb = mix(vColor.rgb, vec3(0.16, 0.012, 0.008), max(0.0, iAct.z));
        #endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGlow;').replace('#include <opaque_fragment>', 'outgoingLight += vGlow * vec3(1.6, 0.6, 0.12);\n#include <opaque_fragment>');
  };
  const mesh = new T.Mesh(g, m); mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.raycast = () => { }; scene.add(mesh);
  // 箭：位置由發射點、落點和時間在顯示卡上算出來，落地後插著
  const A = 3000, ag = new T.InstancedBufferGeometry(), v = [], c = []; for (const [x, y] of [[1, 0], [0, 1]]) for (const [w, a, b, col] of [[.014, -1.1, 0, C(0x8a6a40)], [.05, -1.1, -.82, C(0xc9bca4)]]) for (const [s, t] of [[-1, a], [1, a], [1, b], [-1, a], [1, b], [-1, b]]) { v.push(x * s * w, y * s * w, t); c.push(col.r, col.g, col.b); }
  ag.setAttribute('position', new T.Float32BufferAttribute(v, 3)); ag.setAttribute('color', new T.Float32BufferAttribute(c, 3)); const a0 = new T.InstancedBufferAttribute(new Float32Array(A * 4), 4), a1 = new T.InstancedBufferAttribute(new Float32Array(A * 3), 3); a0.array.fill(-999); ag.setAttribute('a0', a0); ag.setAttribute('a1', a1); ag.instanceCount = A;
  const time = { value: 0 }, am = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }); am.onBeforeCompile = s => { s.uniforms.uT = time; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 a0; attribute vec3 a1; uniform float uT;').replace('#include <begin_vertex>', `
    float t = uT - a0.w, D = a1.z, q = clamp(t, 0.0, D); vec3 v0 = vec3((a1.x - a0.x) / D, (0.12 - a0.y) / D + ${(11 / 2).toFixed(1)} * D, (a1.y - a0.z) / D);
    vec3 tip = a0.xyz + v0 * q; tip.y -= 5.5 * q * q; vec3 dir = normalize(vec3(v0.x, v0.y - 11.0 * q, v0.z)); vec3 sx = normalize(cross(vec3(0.0, 1.0, 0.001), dir)), sy = cross(dir, sx);
    vec3 transformed = t < 0.0 || a0.w < -900.0 ? vec3(0.0, -99.0, 0.0) : tip + sx * position.x * 1.3 + sy * position.y * 1.3 + dir * position.z * 1.3;`); };
  const arrows = new T.Mesh(ag, am); arrows.frustumCulled = false; arrows.raycast = () => { }; scene.add(arrows); let head = 0;
  return {
    mesh, arrows, tris: g.attributes.position.count / 3,
    fire(L) { for (const a of L) { a0.array.set([a.x0, a.y0, a.z0, a.t0], head * 4); a1.array.set([a.x, a.z, a.T], head * 3); head = (head + 1) % A; } a0.needsUpdate = a1.needsUpdate = true; },
    draw(H) { let q = 0; for (let k = 0; k < H.n; k++) { if (H.fall[k] < 0) continue; const i = q++ * 4; pos.array[i] = H.x[k]; pos.array[i + 1] = H.z[k]; pos.array[i + 2] = H.yaw[k]; pos.array[i + 3] = .98 + H.seed[k] * .2; act.array[i] = H.phase[k]; act.array[i + 1] = H.walk[k]; act.array[i + 2] = H.fall[k]; act.array[i + 3] = H.seed[k]; } g.instanceCount = q; for (const b of [pos, act]) { b.clearUpdateRanges(); b.addUpdateRange(0, q * 4); b.needsUpdate = true; } time.value = H.t; },
    drop() { scene.remove(mesh, arrows); g.dispose(); ag.dispose(); m.dispose(); am.dispose(); },
  };
}
