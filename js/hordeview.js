// 人海的畫法：每種敵人翻一個模（mould.js），同一種人用一次繪圖畫完。動作從貼圖讀，走路、站著、吼叫都和真正的敵人一樣；射中後由完整的敵人接手，倒下和流血就是真的。
import * as T from '../lib/three.module.min.js';
import { castMoulds, CLIP, BREATH, ROAR, FRAMES } from './mould.js';
import { torn } from './flesh.js';
/** 這麼近（算進視角）就用和真正敵人相同的模型，再遠用簡化的；近的最多幾個。 */
const NEAR = 26, MOST = 420;
const HEAD = `
uniform sampler2D tMove; uniform float uT; attribute vec4 aP; attribute vec4 iPos; attribute vec4 iAct;
mat4 hAt(int c){ int r = int(aP.x + 0.5); vec4 a = texelFetch(tMove, ivec2(c, r), 0), b = texelFetch(tMove, ivec2(c, r + 1), 0), d = texelFetch(tMove, ivec2(c, r + 2), 0); return mat4(vec4(a.x, b.x, d.x, 0.0), vec4(a.y, b.y, d.y, 0.0), vec4(a.z, b.z, d.z, 0.0), vec4(a.w, b.w, d.w, 1.0)); }
mat4 hLoop(int at, int n, float u){ float f = fract(u) * float(n); int i = int(f); float k = fract(f); return hAt(at + i % n) * (1.0 - k) + hAt(at + (i + 1) % n) * k; }
mat4 hOnce(int at, int n, float u){ float f = clamp(u, 0.0, 1.0) * float(n - 1); int i = min(int(f), n - 2); float k = f - float(i); return hAt(at + i) * (1.0 - k) + hAt(at + i + 1) * k; }
/* iAct：步伐、走路的比例、吼叫、呼吸的先後 */
mat4 hMove(){
  if (iAct.z > 0.0) return hOnce(${CLIP.roar}, iAct.z);
  float w = iAct.y; if (w > 0.98) return hLoop(${CLIP.walk}, iAct.x / 6.2831853);
  mat4 s = hLoop(${CLIP.idle}, uT / ${BREATH.toFixed(4)} + iAct.w); return w < 0.02 ? s : s * (1.0 - w) + hLoop(${CLIP.walk}, iAct.x / 6.2831853) * w; }
vec3 hTurn(vec3 p){ float s = sin(iPos.z), c = cos(iPos.z); return vec3(p.x * c + p.z * s, p.y, p.z * c - p.x * s); }
`, MOVE = 'mat4 hM = hMove();', PUT = `vec3 transformed = (hM * vec4(position, 1.0)).xyz; transformed = hTurn(transformed) * iPos.w; transformed.xz += iPos.xy;`;
const swap = (s, U) => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + HEAD); };

export function makeHordeView(scene, H) {
  const { cast, map } = castMoulds(H.cast), time = { value: 0 }, U = { tMove: { value: map }, uT: time }, none = new T.DataTexture(new Float32Array(4), 1, 1, T.RGBAFormat, T.FloatType); none.needsUpdate = true;
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: .85, side: T.DoubleSide }); torn(m, { value: none }, 1, 0, 1); // 和真正的敵人用同一套髒汙
  const dirty = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { dirty(s, r); swap(s, U);
    s.vertexShader = s.vertexShader.replace('attribute vec2 gash;', 'flat varying vec2 vKind;').replace('#include <beginnormal_vertex>', MOVE + 'mat3 hN = mat3(hM); vec3 hS = vec3(length(hN[0]), length(hN[1]), length(hN[2])); vec3 objectNormal = hTurn(hN * (normal / max(hS * hS, vec3(1e-6))));').replace('#include <begin_vertex>', PUT).replace(/vAxis=vec3\([^;]*;/, 'vAxis=hS;').replace('vGash=gash;', 'vGash=vec2(0.0,aP.w);vKind=aP.yz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nflat varying vec2 vKind;').replace('if(gK>.45&&vRaw', 'if(vKind.y>.5&&gK>.45&&vRaw').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nif(vKind.x>.5){metalnessFactor=.3;roughnessFactor=min(roughnessFactor,.5);}'); };
  m.customProgramCacheKey = () => 'horde'; m.defines = { ...m.defines, ROOTED: 1 };
  const dark = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide }); dark.defines = { ROOTED: 1 }; dark.onBeforeCompile = s => { swap(s, U); s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', MOVE + PUT); };
  const size = cast.map((_, v) => H.kind.reduce((a, k) => a + (k === v), 0));
  const tier = (g, n) => { const b = ['iPos', 'iAct'].map(k => { const a = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4); a.setUsage(T.DynamicDrawUsage); g.setAttribute(k, a); return a; }), o = new T.Mesh(g, m); g.instanceCount = 0; o.frustumCulled = false; o.castShadow = o.receiveShadow = true; o.renderOrder = 2; o.customDepthMaterial = dark; o.raycast = () => { }; scene.add(o); return { o, g, a: b[0].array, c: b[1].array, b, n: 0 }; };
  const sets = cast.map((q, v) => [tier(q.near, Math.min(MOST, size[v]) || 1), tier(q.far, size[v] || 1)]), all = sets.flat();
  let most = MOST;
  return {
    /** 電腦跑不動時一級一級省：1 近看也用簡化模型，2 再拿掉人海的影子。 */
    save(n) { most = n > 0 ? 0 : MOST; for (const q of all) q.o.castShadow = n < 2; },
    cast, time, tris: () => all.reduce((s, q) => s + q.g.instanceCount * q.g.attributes.position.count / 3, 0),
    draw(H, cam) {
      for (const q of all) q.n = 0; let near = 0; const zoom = Math.tan(cam.fov * Math.PI / 360), { x: cx, y: cy, z: cz } = cam.position;
      for (let k = 0; k < H.n; k++) {
        if (H.gone[k]) continue; const S = sets[H.kind[k]]; let q = S[1]; if (near < most && Math.hypot(H.x[k] - cx, H.z[k] - cz, cy) * zoom < NEAR) { q = S[0]; near++; }
        const i = q.n++ * 4; q.a[i] = H.x[k]; q.a[i + 1] = H.z[k]; q.a[i + 2] = H.yaw[k]; q.a[i + 3] = H.size[k]; q.c[i] = H.phase[k]; q.c[i + 1] = H.walk[k]; q.c[i + 2] = H.roar(k) ? 1 - H.roar(k) / ROAR + 1e-3 : 0; q.c[i + 3] = H.seed[k] * .99;
      }
      for (const q of all) { q.g.instanceCount = q.n; q.o.visible = q.n > 0; if (q.n) for (const b of q.b) { b.clearUpdateRanges(); b.addUpdateRange(0, q.n * 4); b.needsUpdate = true; } } time.value = H.t;
    },
    drop() { scene.remove(...all.map(q => q.o)); for (const q of all) q.g.dispose(); for (const o of [m, dark, map, none]) o.dispose(); },
  };
}
