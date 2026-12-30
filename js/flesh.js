// 模型真的會破：傷口把衣服、皮膚、盔甲挖掉一塊，露出裡面的肌肉、肋骨、頭骨。傷口的資料在 gore.js 的 hole()，這裡只管畫。
import { WEAPON } from './weapon.js';
import * as T from '../lib/three.module.min.js';
import { HEADS } from './horrors.js';
import { HELM_NAME } from './helms.js';
/** meat 是裡面的部位；unit 是三個方向同尺度的部件（頭、手上的東西），其餘的 y 是沿著骨頭 0～1。 */
export const LAYER = { meat: new Set(['mbody', 'mribs', 'mskull', 'mbrain', 'mflesh', 'mbone', 'mstump', 'mwaist']), unit: new Set(['head', 'hair', 'kettle', 'great', 'hood', 'scrap', 'foot', 'sabaton', 'bascinet', 'visored', 'sallet', 'armet', 'aventail', 'ostrich', 'couter', 'poleyn', 'band', 'mskull', 'mbrain', 'mstump', 'mwaist', 'quiver', 'arrow', 'bolt', 'scrapBucket', 'scrapCage', 'scrapSkull', 'scrapMaw', ...Object.keys(HELM_NAME), ...Object.keys(WEAPON), ...HEADS]) };
const hash = (x, y, z) => { const q = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5; return q - Math.floor(q); };
export function fleshParts({ merge, lathe, at, tint, box, paint }) {
  const C = (h, k = 1) => new T.Color(h).multiplyScalar(k), RED = 0x9a1a16, FAT = 0xd9a77a, BONE = 0xe3d6b8;
  const muscle = (g, f = 60) => paint(g, (x, y, z) => { const a = Math.atan2(x, z), s = .5 + .5 * Math.sin(a * 14 + y * 7 + Math.sin(y * 23) * .8); return C(s > .82 ? 0xc9685a : RED, .55 + s * .55 + hash(x, y, z) * .18); });
  const tube = (P, r, n = 8, m = 5) => new T.TubeGeometry(new T.CatmullRomCurve3(P.map(p => new T.Vector3(...p))), n, r, m);
  const body = lathe([[.001, 0], [.116, .0], [.128, .1], [.125, .3], [.152, .68], [.16, .84], [.1, .97], [.045, 1.04], [.001, 1.05]], 14); body.scale(1, 1, .72);
  const ribs = [tint(at(new T.CylinderGeometry(.02, .024, .98, 6), 0, .5, -.062), BONE), tint(box(.036, .34, .016, 0, .68, .092), BONE)]; // 脊椎、胸骨
  for (let i = 0; i < 7; i++) { const y = .47 + i * .066, w = .118 + Math.sin(i / 6 * 2.4) * .022, g = new T.TorusGeometry(1, .066, 3, 14).rotateX(Math.PI / 2); g.scale(w, .15, w * .7); ribs.push(paint(g.rotateX(.1).translate(0, y, 0), (x, y2, z) => C(hash(x, y2, z) > .72 ? 0xa84a38 : BONE, .92))); }
  ribs.push(tint(at(new T.SphereGeometry(.06, 6, 4).scale(1, 1.5, .8), -.045, .66, .015), 0x7d2a30), tint(at(new T.SphereGeometry(.06, 6, 4).scale(1, 1.5, .8), .05, .66, .015), 0x8a3238)); // 肺
  for (let i = 0; i < 4; i++) ribs.push(tint(tube([[-.085, .12 + i * .075, .02], [-.03, .15 + i * .075, .07], [.03, .1 + i * .075, .062], [.09, .15 + i * .075, .01]], .026), [0xb5625a, 0xa24d4a, 0xc07468, 0x98423f][i])); // 腸子
  const lump = (r, q) => { const g = new T.IcosahedronGeometry(r, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + (hash(...[0, 1, 2].map(a => Math.round(p.array[i * 3 + a] * 300))) - .5) * q; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } g.computeVertexNormals(); return g; };
  const skull = paint(new T.SphereGeometry(.094, 16, 12).scale(.9, 1.13, .99), (x, y, z) => Math.hypot(Math.abs(x) - .036, y - .012) < .02 && z > 0 ? C(0x1a0706) : y < -.045 && z > .03 ? (Math.abs(Math.sin(x * 170)) > .35 ? C(0xe8dcc0) : C(0x4a0f0c)) : C(hash(Math.round(x * 40), Math.round(y * 40), Math.round(z * 40)) > .5 ? 0xd8c8a6 : 0xb0483a, .95));
  // 斷口：外圈是皮和脂肪，裡面是肉，中間斷掉的骨頭。y 往斷口外面，半徑 1
  const ragged = (n, depth) => { const g = new T.CylinderGeometry(.96, 1.02, depth, n, 1, true), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setY(i, depth / 2 + (hash(Math.round(p.getX(i) * 50), 3, Math.round(p.getZ(i) * 50)) - .35) * .75); g.computeVertexNormals(); return paint(g, (x, y) => C(y > depth * .3 ? 0x8c1512 : FAT, y > depth * .3 ? 1 : .7)); };
  const face = (s, seed) => { const g = new T.SphereGeometry(.93, 16, 6, 0, 6.29, 0, 1.4), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, (p.getY(i) - .25) * s + (hash(Math.round(x * 30), seed, Math.round(z * 30)) - .5) * .32); } g.computeVertexNormals(); return paint(g, (x, y, z) => { const r = Math.hypot(x, z); return r > .8 ? C(FAT, .8) : C(hash(x, y, z) > .7 ? 0xc25a4c : RED, .6 + hash(z, x, y) * .55); }); };
  const stump = merge([ragged(14, .5), face(.4, 1), tint(at(new T.CylinderGeometry(.22, .28, 1.1, 7), 0, .45, 0), BONE), tint(at(new T.ConeGeometry(.2, .5, 4), .07, 1.1, .02, .2, 0, -.3), BONE), tint(at(new T.CylinderGeometry(.1, .1, .1, 6), 0, 1.0, 0), 0x6a1512)]);
  const waist = merge([ragged(18, .3), face(.22, 5), tint(at(new T.CylinderGeometry(.15, .17, .7, 7), 0, .25, -.45), BONE), tint(at(new T.SphereGeometry(.2, 7, 5), 0, .6, -.45), BONE),
    ...[[[-.6, .1, .1], [-.3, .42, .35], [.1, .3, .5], [.35, .5, .2], [.62, .1, .1]], [[-.3, .1, -.1], [0, .5, .05], [.4, .3, .4], [.5, .75, .7], [.3, .7, 1.1]], [[.1, .1, .3], [-.3, .5, .5], [-.55, .55, .85], [-.5, 1, 1.15]]].map((P, i) => tint(tube(P, .115, 11, 5), [0xb5625a, 0xc07468, 0xa04b48][i]))]);
  const limb = lathe([[.001, 0], [.044, .0], [.049, .2], [.039, .85], [.034, 1], [.001, 1.01]], 10);
  return { mbody: muscle(body), mribs: merge(ribs), mskull: skull, mbrain: paint(lump(.074, .3), (x, y, z) => C(hash(Math.round(x * 90), Math.round(y * 90), Math.round(z * 90)) > .5 ? 0xb8625e : 0x7a201c)), mflesh: muscle(limb), mbone: paint(lathe([[.001, -.01], [.026, 0], [.026, .06], [.014, .14], [.013, .86], [.024, .94], [.022, 1.02], [.001, 1.03]], 7), (x, y) => C(BONE, .85 + .15 * Math.sin(y * 40))), mstump: stump, mwaist: waist };
}
/** 髒汙：泥、乾掉的血、磨痕。gK 是 0 就乾淨，過半是獸人，髒得多；gS 讓每個人髒的地方不一樣。 */
const GRIME = `if(gK>.04){float gT=gK>.45?1.:.5,d1=gn(vRaw*10.+gS)*.62+gn(vRaw*29.+gS)*.38,d2=gn(vRaw*vec3(13.,5.,13.)+gS*1.7)*.7+gn(vRaw*vec3(47.,17.,47.)+gS)*.3,d3=gn(vRaw*vec3(95.,8.,95.)+gS);
diffuseColor.rgb*=1.-gT*.3*smoothstep(.38,.72,d1);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.03,.022,.013),gT*.5*smoothstep(.55,.8,d1));
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.055,.011,.006),gT*.85*smoothstep(.62,.74,d2));diffuseColor.rgb*=1.-gT*.4*smoothstep(.66,.8,d3);}
`;
/** 表面的凹凸：布的織紋和皺褶、皮膚的毛孔、金屬的凹痕。單位是公尺，拉遠到看不清楚就自動淡掉，不會閃。 */
const GRAIN = {
  cloth: 'gn(vRaw*vec3(13.,38.,13.))*.0042+gn(vRaw*vec3(60.,24.,60.))*.0014*bF(60.)+sin((vRaw.x+vRaw.z)*560.)*sin(vRaw.y*560.)*.0005*bF(260.)',
  skin: 'gn(vRaw*60.)*.0005+gn(vRaw*210.)*.00042*bF(210.)+gn(vRaw*480.)*.00028*bF(480.)',
  hair: 'gn(vec3(atan(vRaw.x,vRaw.z)*22.,vRaw.y*9.,3.))*.0042+gn(vec3(atan(vRaw.x,vRaw.z)*70.,vRaw.y*14.,7.))*.0016*bF(140.)',
  metal: 'gn(vRaw*17.)*.006+gn(vRaw*vec3(18.,210.,18.))*.0006*bF(210.)',
};
/** 讓材質會破。layer 是這一層挖掉的範圍：越裡面越小，所以破口邊緣看得出一層一層。 */
export function torn(m, wounds, layer, meat = 0, rag = 0, grain = '') {
  const was = m.onBeforeCompile, key = was.toString().length;
  m.onBeforeCompile = (s, r) => {
    was.call(m, s, r); s.uniforms.tWound = wounds; s.uniforms.uLayer = { value: layer };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 gash;varying vec3 vRaw;varying vec3 vAxis;flat varying vec2 vGash;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAxis=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));vRaw=position*vAxis;vGash=gash;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vRaw;varying vec3 vAxis;flat varying vec2 vGash;uniform highp sampler2D tWound;uniform float uLayer;
float gh(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5);}
float gn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(gh(i),gh(i+vec3(1,0,0)),f.x),mix(gh(i+vec3(0,1,0)),gh(i+vec3(1,1,0)),f.x),f.y),mix(mix(gh(i+vec3(0,0,1)),gh(i+vec3(1,0,1)),f.x),mix(gh(i+vec3(0,1,1)),gh(i+vec3(1,1,1)),f.x),f.y),f.z);}`).replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
float gEdge=0.,gSoak=0.,gK=(vGash.y-floor(vGash.y+.5))/.4,gS=floor(gK*20.)*3.7;
${rag ? 'if(gK>.45&&vRaw.y>.1&&gn(vRaw*17.+gS)>.69)discard;' : ''}if(vGash.y>.5){float rag=(gn(vRaw*34.)-.5)*.62+(gn(vRaw*90.)-.5)*.3;int at=int(vGash.x+.5);
for(int i=0;i<5;i++){if(float(i)>vGash.y-.5)break;int a=at+i*2;vec4 A=texelFetch(tWound,ivec2(a%240,a/240),0),B=texelFetch(tWound,ivec2((a+1)%240,(a+1)/240),0);
vec3 q=vRaw-A.xyz*vAxis;float s=clamp(dot(q,B.xyz),-A.w,A.w),k=A.w>0.?s/A.w:0.,d=length(q-B.xyz*s),w=B.w*(1.-.78*k*k),e=d/(w*uLayer)+rag;
if(e<1.)discard;gEdge=max(gEdge,1.-smoothstep(1.,1.42,e));
float run=length(vec2(length(q.xz),q.y>0.?q.y*1.5:q.y*.5));gSoak=max(gSoak,(1.-smoothstep(w*.9,w*1.6+.13,min(d,run)))*(.5+.8*gn(vRaw*vec3(46.,9.,46.))));}}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
${meat ? 'diffuseColor.rgb*=mix(.72,1.12,gn(vRaw*70.));if(vGash.y>.5&&!gl_FrontFacing)diffuseColor.rgb=vec3(.12,.008,.008);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.2,.012,.01),gEdge*.7);' : `if(vGash.y>.5){if(!gl_FrontFacing)diffuseColor.rgb=vec3(.11,.01,.009);else{diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.2,.012,.009),clamp(gSoak,0.,1.)*.92);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.05,.035),gEdge*.85);}}`}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + (meat ? '' : GRIME) + 'roughnessFactor=mix(roughnessFactor,.24,clamp(max(gEdge,gSoak),0.,1.));').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor*=1.-clamp(max(gEdge,gSoak),0.,1.);');
    // 皮膚：血色不均，明暗交界透出一點紅，不然會像陶土
    if (grain === 'skin') s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', 'float bM=gn(vRaw*34.)-.5,bN=gn(vRaw*130.)-.5;diffuseColor.rgb*=vec3(1.+bM*.1+bN*.1,1.-bM*.09+bN*.12,1.-bM*.12+bN*.12);\n#include <roughnessmap_fragment>\nroughnessFactor*=.85+.4*gn(vRaw*90.);').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n{float q=dot(reflectedLight.directDiffuse,vec3(.33))/(dot(material.diffuseColor,vec3(.33))+.01);reflectedLight.directDiffuse*=mix(vec3(1.25,.92,.84),vec3(1.),smoothstep(.02,.5,q));}');
    if (grain === 'hair') s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', 'diffuseColor.rgb*=.55+.75*gn(vec3(atan(vRaw.x,vRaw.z)*46.,vRaw.y*10.,5.));\n#include <roughnessmap_fragment>');
    if (grain) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{
#define bF(f) (1.-smoothstep(.25,.9,length(fwidth(vRaw))*f))
float bH=${GRAIN[grain]};vec3 bX=dFdx(-vViewPosition),bY=dFdy(-vViewPosition),b1=cross(bY,normal),b2=cross(normal,bX);float bD=dot(bX,b1)*faceDirection;normal=normalize(abs(bD)*normal-sign(bD)*(dFdx(bH)*b1+dFdy(bH)*b2));}`);
  };
  m.customProgramCacheKey = () => 'torn' + key + meat + rag + grain; return m;
}
/** 簡化模型：把頂點吸到格子上，塌掉的三角形丟掉。很多屍體時才畫得動。 */
export function coarse(g, unit) {
  if (g.index) g = g.toNonIndexed(); g.computeBoundingBox(); const q = g.boundingBox, big = Math.max(q.max.x - q.min.x, q.max.z - q.min.z); const P = g.attributes.position, n = P.count / 3, cx = Math.max(.05, big * (unit && big < .6 ? .15 : .24)), cy = unit ? cx : .34, S = (v, c) => Math.round(v / c) * c, out = {}, seen = new Set(); for (const k in g.attributes) out[k] = [];
  const v = [new T.Vector3(), new T.Vector3(), new T.Vector3()], e = new T.Vector3(), f = new T.Vector3();
  for (let t = 0; t < n; t++) {
    for (let i = 0; i < 3; i++) v[i].set(S(P.getX(t * 3 + i), cx), S(P.getY(t * 3 + i), cy), S(P.getZ(t * 3 + i), cx)); e.subVectors(v[1], v[0]).cross(f.subVectors(v[2], v[0])); if (e.length() < 1e-6) continue; e.normalize();
    const id = v.map(q => q.toArray().map(a => Math.round(a * 1000)).join()).sort().join('|'); if (seen.has(id)) continue; seen.add(id);
    for (const k in out) { const a = g.attributes[k]; for (let i = 0; i < 3; i++) if (k === 'position') out[k].push(v[i].x, v[i].y, v[i].z); else if (k === 'normal') { const N = g.attributes.normal; out[k].push(N.getX(t * 3 + i), N.getY(t * 3 + i), N.getZ(t * 3 + i)); } else for (let c = 0; c < a.itemSize; c++) out[k].push(a.array[(t * 3 + i) * a.itemSize + c]); }
  }
  if (out.position.length < 72) return g; const o = new T.BufferGeometry(); for (const k in out) o.setAttribute(k, new T.Float32BufferAttribute(out[k], g.attributes[k].itemSize)); return o;
}
