// 剖面：把真正的城堡一層一層切開，不另外做模型。切面以上的像素直接不畫，露出來的牆心塗成切口的顏色。
// 每座建築照自己的樓層切，靠鏡頭那一側切得比較低，才看得到房間裡面。主塔的房間面板改成拿掉朝鏡頭的兩面牆，一次看三層。
import * as T from '../lib/three.module.min.js';
import { LAY, KEEPTOP } from './layout.js';
import { storeys, floorAt, within } from './inside.js';
const N = 40, HI = 34, TALL = 2.7, NEAR = 1; // 最多幾座建築、完全合上的高度、遠側和近側的牆留多高
const U = { uBox: { value: Array.from({ length: N }, () => new T.Vector4()) }, uTop: { value: new Float32Array(N) }, uLow: { value: new Float32Array(N) }, uCount: { value: 0 }, uEye: { value: new T.Vector2(0, 1) }, uMin: { value: 0 }, uFace: { value: new T.Vector4(99, 99, 0, 0) } };
const HEAD = `varying vec3 vSec;uniform vec4 uBox[${N}];uniform float uTop[${N}],uLow[${N}];uniform int uCount;uniform float uMin;uniform vec2 uEye;uniform vec4 uFace;
bool secOut(vec3 p){
if(uFace.z>.5)return abs(p.x)<7.&&p.z<-18.6&&p.z>-31.&&p.y<uFace.w&&(p.x>uFace.x||p.z>uFace.y);
if(p.y<uMin)return false;
for(int i=0;i<${N};i++){if(i>=uCount)break;vec4 b=uBox[i];vec2 d=p.xz-b.xy;float r=b.w>0.?max(b.z,b.w):b.z;
if(b.w>0.?(abs(d.x)<b.z&&abs(d.y)<b.w):(length(d)<b.z)){float n=min(b.z,b.w>0.?b.w:b.z)<1.8?0.:smoothstep(.15,.6,dot(d,uEye)/r);return p.y>uTop[i]-uLow[i]*n;}}
return false;}
`;
const vert = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSec;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSec=(modelMatrix*vec4(position,1.)).xyz;'); };
function sliced(m) {
  const c = m.clone(), was = m.onBeforeCompile, one = m.side !== T.DoubleSide && !m.userData.two; c.shadowSide = m.shadowSide ?? (one ? T.BackSide : T.DoubleSide); c.side = T.DoubleSide;
  c.onBeforeCompile = (s, r) => {
    was.call(m, s, r); Object.assign(s.uniforms, U); vert(s);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + HEAD).replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif(secOut(vSec))discard;')
      .replace('#include <opaque_fragment>', `${one ? 'if(!gl_FrontFacing)outgoingLight=vec3(.115,.098,.08);' : ''}\n#include <opaque_fragment>`);
  };
  c.customProgramCacheKey = () => 'section' + one + was; return c;
}
const depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide });
depth.onBeforeCompile = s => { Object.assign(s.uniforms, U); vert(s); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + HEAD).replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif(secOut(vSec))discard;'); };
const made = new Map(), solid = new Map(); let rooms = [], key = '', on = false;
const of = m => { let c = made.get(m); if (!c) { made.set(m, c = sliced(m)); solid.set(c, m); } return c; };
/** 每格呼叫。mode：false 合上、數字是第幾層、'keep' 掀開主塔的兩面牆。roots 是要剖開的模型。 */
export function section(mode, cam, roots, dt) {
  if (mode === false && !on) return; const F = U.uFace.value, K = LAY.keep, k = [LAY.stage, LAY.city, LAY.barb].join();
  if (k !== key || !on && mode !== false) { key = k; rooms = storeys(); rooms.forEach((r, i) => { U.uBox.value[i].set(...r); U.uTop.value[i] = HI; U.uLow.value[i] = 0; }); U.uCount.value = rooms.length; }
  const face = mode === 'keep' && LAY.stage > 0; F.set(K.x + K.w - .95, K.front - .95, face ? 1 : 0, KEEPTOP[Math.min(3, LAY.stage)] + (LAY.stage > 2 ? 0 : 9));
  { const x = cam.position.x, z = cam.position.z + 12, l = Math.hypot(x, z) || 1; U.uEye.value.set(x / l, z / l); }
  let open = face; const q = 1 - Math.exp(-dt * 6); rooms.forEach((r, i) => { const f = mode === false || mode === 'keep' ? null : floorAt(r, mode), y = f === null ? HI : f + TALL; let v = U.uTop.value[i]; if (y < v && v > 20) v = 20; v += (y - v) * q; if (y === HI && v > 20) v = HI; U.uTop.value[i] = v; U.uLow.value[i] = v < 20 ? TALL - NEAR : 0; if (v < HI) open = true; });
  U.uMin.value = Math.min(HI, ...rooms.map((r, i) => U.uTop.value[i] - U.uLow.value[i])); on = mode !== false || open;
  for (const g of roots) g && g.traverse(o => { const m = o.material; if (!m || !o.isMesh || Array.isArray(m) || m.isShaderMaterial) return; if (on) { if (!solid.has(m) && !m.transparent) { o.material = of(m); o.customDepthMaterial = depth; } } else if (solid.has(m)) { o.material = solid.get(m); o.customDepthMaterial = undefined; } });
}
/** 站在這裡的人有沒有露出來：高過切面就跟著樓上一起藏起來。 */
export function shown(o, mode) { if (typeof mode !== 'number') return true; const r = within(rooms, o.x, o.z); if (!r) return true; const f = floorAt(r, mode); return f === null || o.y < f + TALL - 1; }
/** 切面剛好打開這一層：游標只抓得到看得見的箭孔。 */
export const bare = (o, mode) => { const r = within(rooms, o.x, o.z), f = r && floorAt(r, mode); return !!r && (f === null || Math.abs(o.y - f) < 1.6); };
/** 要看到站在 o 的人，該打開第幾層。 */
export function levelOf(o) { const r = within(storeys(), o.x, o.z); if (!r) return 0; let n = 0; r.slice(4).forEach((f, i) => { if (f !== null && o.y > f - .8) n = i; }); return n; }
