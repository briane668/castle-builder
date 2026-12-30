// 程式產生的材質：石磚、木板、地面、瓦片。不使用任何圖片檔。
import * as T from '../lib/three.module.min.js';

export const rand = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const hash = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const fade = t => t * t * (3 - 2 * t);
/** 週期為 p 的平滑雜訊；p 省略時不重複。 */
export function noise(x, y, p = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), u = fade(x - xi), v = fade(y - yi), w = n => p ? ((n % p) + p) % p : n;
  const a = hash(w(xi), w(yi)), b = hash(w(xi + 1), w(yi)), c = hash(w(xi), w(yi + 1)), d = hash(w(xi + 1), w(yi + 1));
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export const fbm = (x, y, p, o = 4) => { let s = 0, a = .5; for (let i = 0; i < o; i++) { s += a * noise(x, y, p); x *= 2; y *= 2; p *= 2; a *= .5; } return s; };

// 凹凸貼圖存的是兩個方向的坡度，不是高低：每個像素查一次就好，three.js 原本要查三次。所有 bumpMap 都要由 make() 產生。
{ const C = T.ShaderChunk, a = C.bumpmap_pars_fragment.indexOf('float Hll'), b = C.bumpmap_pars_fragment.indexOf('return vec2( dBx, dBy );'); if (a > 0 && b > a) C.bumpmap_pars_fragment = C.bumpmap_pars_fragment.slice(0, a) + 'if ( bumpScale == 0.0 ) return vec2( 0.0 );\n\t\tvec2 slope = ( texture2D( bumpMap, vBumpMapUv ).xy - 128.0 / 255.0 ) * bumpScale * vec2( textureSize( bumpMap, 0 ) );\n\t\treturn vec2( dot( slope, dSTdx ), dot( slope, dSTdy ) );' + C.bumpmap_pars_fragment.slice(b + 24); }
export function make(size, metres, fn) {
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = size; return c; };
  const c = mk(), b = mk(), cx = c.getContext('2d'), bx = b.getContext('2d');
  const ci = cx.createImageData(size, size), bi = bx.createImageData(size, size), H = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const [r, g, bl, h] = fn(x / size, 1 - y / size), i = (y * size + x) * 4;
    ci.data[i] = r; ci.data[i + 1] = g; ci.data[i + 2] = bl; H[y * size + x] = Math.max(0, Math.min(1, h)); ci.data[i + 3] = bi.data[i + 3] = 255;
  }
  { const at = (x, y) => H[(y + size) % size * size + (x + size) % size]; for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const i = (y * size + x) * 4; bi.data[i] = 128 + (at(x + 1, y) - at(x - 1, y)) * 127.5; bi.data[i + 1] = 128 + (at(x, y - 1) - at(x, y + 1)) * 127.5; } }
  cx.putImageData(ci, 0, 0); bx.putImageData(bi, 0, 0);
  const tex = (cv, srgb) => { const t = new T.CanvasTexture(cv); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(1 / metres, 1 / metres); t.anisotropy = srgb ? 8 : 2; if (srgb) t.colorSpace = T.SRGBColorSpace; return t; };
  return { map: tex(c, true), bumpMap: tex(b, false) };
}

function masonry(rows, base, vary, mortar, seed) {
  const R = rand(seed), lay = [];
  for (let i = 0; i < rows; i++) {
    const n = 4 + (R() * 3 | 0), w = Array.from({ length: n }, () => .7 + R() * .7), s = w.reduce((a, b) => a + b), off = R();
    let x = 0; lay.push({ off, b: w.map(v => { const o = { x0: x, x1: x += v / s, t: R(), h: R() }; return o; }) });
  }
  return (u, v) => {
    const wob = (fbm(u * 8, v * 8, 8) - .5) * .012, y = ((v + wob) % 1 + 1) % 1 * rows, row = lay[y | 0], fy = y % 1;
    const x = ((u + wob + row.off) % 1 + 1) % 1, b = row.b.find(b => x < b.x1) || row.b[row.b.length - 1];
    const e = Math.min(x - b.x0, b.x1 - x) * rows, d = Math.min(e, fy, 1 - fy), edge = Math.min(1, Math.max(0, (d - .025) / .07));
    const g = fbm(u * 32, v * 32, 32, 3), st = fbm(u * 5, v * 5, 5, 3), k = .8 + b.t * vary + (g - .45) * .34 + (st - .45) * .3;
    return [0, 1, 2].map(i => { const c = base[i] * k * (i == 2 ? 1 - b.h * .14 : 1); return mortar[i] + (c - mortar[i]) * edge; }).concat(edge * (.62 + b.h * .2) + g * .22);
  };
}

export function wear(m) { // 用世界座標加入大塊色差、牆腳潮濕與青苔，打散重複感
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vWP;float hh(vec3 p){return fract(sin(dot(p,vec3(12.98,78.23,37.71)))*43758.5);}
float nn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hh(i),hh(i+vec3(1,0,0)),f.x),mix(hh(i+vec3(0,1,0)),hh(i+vec3(1,1,0)),f.x),f.y),mix(mix(hh(i+vec3(0,0,1)),hh(i+vec3(1,0,1)),f.x),mix(hh(i+vec3(0,1,1)),hh(i+1.),f.x),f.y),f.z);}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
#ifdef USE_BUMPMAP
if(bumpScale>0.)
#endif
{float w1=nn(vWP*vec3(.45,.22,.45)),w2=nn(vWP*1.7);diffuseColor.rgb*=.8+.34*w1+.1*w2;
float damp=smoothstep(2.6,-.6,vWP.y+w2*1.6-.8);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.5,.56,.42),damp*.75);}`);
  };
  return m;
}

export function materials() {
  const std = (t, o = {}) => new T.MeshStandardMaterial({ ...t, roughness: .92, metalness: 0, bumpScale: 1.3, ...o });
  const plank = (base, n) => (u, v) => {
    const i = Math.floor(u * n), f = u * n % 1, g = noise(u * n * 9, v * 5 + i * 7, 0) * .5 + noise(u * n * 22, v * 9 + i * 3, 0) * .5, k = .72 + hash(i, 5) * .3 + (g - .5) * .4, e = Math.min(1, Math.min(f, 1 - f) / .06);
    return [...base.map(c => c * k * (.35 + .65 * e)), e * .7 + g * .3];
  };
  const M = {
    stone: wear(std(make(512, 4, masonry(9, [214, 189, 146], .24, [150, 130, 100], 7)), { side: T.DoubleSide })),
    rubble: wear(std(make(256, 2.6, masonry(7, [186, 174, 150], .34, [130, 119, 100], 11)), { side: T.DoubleSide })),
    flag: wear(std(make(512, 5, masonry(6, [164, 158, 142], .26, [118, 111, 97], 3)), { side: T.DoubleSide })),
    fresh: std(make(512, 4, masonry(9, [238, 224, 196], .12, [196, 180, 150], 7)), { side: T.DoubleSide }), // 剛補好的石頭
    plaster: std(make(256, 4, (u, v) => { const g = fbm(u * 10, v * 10, 10), k = .84 + g * .26; return [214 * k, 200 * k, 170 * k, g]; }), { side: T.DoubleSide }),
    wood: std(make(256, 2, plank([172, 130, 86], 6)), { side: T.DoubleSide }),
    dark: std(make(256, 2, plank([124, 92, 62], 6)), { side: T.DoubleSide }),
    pale: std(make(256, 2, plank([226, 188, 132], 6)), { side: T.DoubleSide }), // 新木料、斷口
    log: std(make(256, 1.4, plank([158, 124, 86], 5)), {}),
    roof: std(make(256, 2.2, (u, v) => {
      const y = v * 8, r = y | 0, x = (u * 7 + (r % 2) * .5) % 7, i = x | 0, fx = x % 1, fy = y % 1, k = .7 + hash(i, r) * .45 + fbm(u * 16, v * 16, 16, 2) * .2 - (fy > .86 ? .3 : 0), e = Math.min(1, Math.min(fx, 1 - fx) / .08);
      return [158 * k * (.6 + .4 * e), 84 * k * (.6 + .4 * e), 56 * k * (.6 + .4 * e), (1 - fy) * .8 * e];
    }), { side: T.DoubleSide }),
    shingle: std(make(256, 2.2, (u, v) => {
      const y = v * 8, r = y | 0, x = (u * 7 + (r % 2) * .5) % 7, i = x | 0, fx = x % 1, fy = y % 1, k = .7 + hash(i, r) * .45 + fbm(u * 16, v * 16, 16, 2) * .2 - (fy > .86 ? .3 : 0), e = Math.min(1, Math.min(fx, 1 - fx) / .08);
      return [112 * k * (.6 + .4 * e), 88 * k * (.6 + .4 * e), 66 * k * (.6 + .4 * e), (1 - fy) * .8 * e];
    }), { side: T.DoubleSide }),
    ground: std(make(512, 7, (u, v) => { const a = fbm(u * 8, v * 8, 8, 5), b = noise(u * 96, v * 96, 96), k = 150 + a * 110 + (b - .5) * 58; return [k, k, k * .96, a * .6 + b * .4]; }), { vertexColors: true, roughness: 1 }),
    thatch: std(make(256, 2.4, (u, v) => { const n = noise(u * 60, v * 9, 60), r = (v * 4) % 1, k = .62 + n * .5 - (r > .9 ? .22 : 0); return [196 * k, 160 * k, 96 * k, n * .7 + (1 - r) * .3]; }), { side: T.DoubleSide }),
    dirt: std(make(256, 5, (u, v) => { const a = fbm(u * 8, v * 8, 8), k = .72 + a * .5; return [138 * k, 112 * k, 76 * k, a]; }), { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
    grit: std(make(256, 4, (u, v) => { const a = fbm(u * 24, v * 24, 24), k = .7 + a * .55; return [162 * k, 150 * k, 124 * k, a]; }), { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
    rock: std(make(256, 5, (u, v) => { const a = fbm(u * 6, v * 12, 6), k = .6 + a * .75; return [156 * k, 148 * k, 130 * k, a]; }), {}),
    slate: std(make(256, 2, (u, v) => { const r = v * 6, o = (r | 0) % 2 * .5, e = r % 1, s = (u * 6 + o) % 1, k = .7 + noise(((u * 6 + o) | 0) * 7 + 3, (r | 0) * 5, 60) * .5 - (e > .9 || s < .06 ? .28 : 0); return [84 * k, 96 * k, 116 * k, .5 + (1 - e) * .4]; }), { side: T.DoubleSide }),
    soil: new T.MeshStandardMaterial({ color: 0x5c4229, roughness: 1 }), stubble: new T.MeshStandardMaterial({ color: 0xa9853c, roughness: 1 }), wheat: new T.MeshLambertMaterial({ side: T.DoubleSide }), green: new T.MeshStandardMaterial({ color: 0x4f6b2c, roughness: 1, flatShading: true }), cabbage: new T.MeshStandardMaterial({ color: 0x7d9a4c, roughness: 1, flatShading: true }), red: new T.MeshStandardMaterial({ color: 0x96382a, roughness: .95, side: T.DoubleSide }),
    iron: new T.MeshStandardMaterial({ color: 0x3a3b3d, roughness: .55, metalness: .6 }),
    black: new T.MeshStandardMaterial({ color: 0x0f0c09, roughness: 1 }),
    cloth: new T.MeshStandardMaterial({ color: 0x27477c, roughness: .95, side: T.DoubleSide }),
    canvas: new T.MeshStandardMaterial({ color: 0xcfc2a2, roughness: 1, side: T.DoubleSide, flatShading: true }),
    straw: new T.MeshStandardMaterial({ color: 0xb99b52, roughness: 1 }),
    glow: new T.MeshBasicMaterial({ color: 0xffb347 }),
  };
  for (const k of ['stone', 'plaster', 'wood', 'dark']) { const m = M['r' + k] = M[k].clone(); m.onBeforeCompile = M[k].onBeforeCompile; m.userData.room = 1; } // 房間的內牆：剖開城堡時留著不剖
  return M;
}
