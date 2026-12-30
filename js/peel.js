// 走進室內不換場景：只把擋在鏡頭和人中間的那一小塊牆剖開，其他地方照舊，屋外的戰鬥也看得到。
import * as T from '../lib/three.module.min.js';
const U = { uAt: { value: new T.Vector3() }, uTo: { value: new T.Vector3(0, 0, 1) }, uR: { value: 0 }, uY: { value: 0 } };
/** 材質的剖面版。剖口露出來的牆心塗成深色，看起來是實心的。 */
function peeled(m) {
  const c = m.clone(), room = m.userData.room, was = m.onBeforeCompile; c.shadowSide = m.shadowSide ?? (m.side === T.DoubleSide ? T.DoubleSide : T.BackSide); const one = m.side !== T.DoubleSide && !m.userData.two; c.side = T.DoubleSide;
  c.onBeforeCompile = (s, r) => {
    was.call(m, s, r); Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPeel;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPeel=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPeel;uniform vec3 uAt,uTo;uniform float uR,uY;').replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
vec3 pq=vPeel-uAt;float pt=dot(pq,uTo),pd=length(pq-uTo*pt);bool pin=pd<uR;
if(pin&&pt>-.9&&vPeel.y>uY${room ? '&&!(gl_FrontFacing&&vPeel.y<uY+2.7)' : ''})discard;${one ? 'if(!pin&&!gl_FrontFacing)discard;' : ''}`).replace('#include <opaque_fragment>', `if(pin&&!gl_FrontFacing&&pt>-1.2&&vPeel.y<uY+4.)outgoingLight=vec3(.052,.043,.033);\n#include <opaque_fragment>`);
  };
  c.customProgramCacheKey = () => 'peel' + one + !!room + was; return c;
}
const made = new Map(), solid = new Map();
const of = m => { let c = made.get(m); if (!c) { made.set(m, c = peeled(m)); solid.set(c, m); } return c; };
/** 每格呼叫。who 是在室內的人（沒有就是 null），roots 是要剖開的模型。回傳 0～1 的打開程度。 */
export function peel(who, cam, roots, dt) {
  const R = 4.3; U.uR.value = who ? Math.min(R, U.uR.value + dt * 22) : Math.max(0, U.uR.value - dt * 22); const on = U.uR.value > 0;
  if (who) { const p = U.uAt.value; p.set(who.x, who.y + 1, who.z); U.uTo.value.copy(cam.position).sub(p).normalize(); U.uY.value = who.y + .55; }
  for (const g of roots) g && g.traverse(o => { const m = o.material; if (!m || !o.isMesh || o.userData.whole || Array.isArray(m) || m.isShaderMaterial) return; if (on) { if (!solid.has(m) && !m.transparent) o.material = of(m); } else if (solid.has(m)) o.material = solid.get(m); });
  return U.uR.value / R;
}
/** 先編譯好，第一次進門才不會頓一下。 */
export const warm = (mats, scene, cam, R) => { const g = new T.Group(), q = new T.BufferGeometry(); for (const k of ['position', 'normal']) q.setAttribute(k, new T.Float32BufferAttribute(9, 3)); q.setAttribute('uv', new T.Float32BufferAttribute(6, 2)); for (const k of ['stone', 'rstone', 'rplaster', 'wood', 'log', 'iron', 'glow']) { const m = new T.Mesh(q, of(mats[k])); m.receiveShadow = true; g.add(m); } R.compile(g, cam, scene); };
