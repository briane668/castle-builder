import { span, heavy, REST, NUT, TOE, TIP, TAIL } from './span.js';
import { bend, shift, upright, spin } from './land.js';
import { GRAND } from './mode.js';
import { equipment } from './equipment.js';
// 把骨架畫成人。每種部件一個 InstancedMesh，百人同場也只有二十幾次繪製。
import { miniature, carveMen } from './miniature.js';
import { heroParts, lordParts, partOf } from './armoury.js';
import { rank } from './arms.js';
import { armOf, level, TIER } from './growth.js';
import { relic, has, LOOT } from './loot.js';
import * as T from '../lib/three.module.min.js';
import { SCALE, shieldOf, PARTS } from './pose.js';
import { armourParts, STEEL_PARTS, MAIL_PARTS, mailMaterial, skyEnv } from './armour.js';
import { using } from './estate.js';
import { rank as veteranRank, S as SAVE } from './game.js';
import { fleshParts, torn, coarse, LAYER } from './flesh.js';
import { helmParts, HELM_STEEL } from './helms.js';
import { arsenalParts, POLISHED } from './arsenal.js';
import { sideArm, pole } from './weapon.js';
import { horrorParts, HIDE } from './horrors.js';
import { figureParts, PAIR } from './figure.js';

const CAP = 700, C = (h, g, b) => g === undefined ? new T.Color(h) : new T.Color(h, g, b);
function paint(g, fn) { g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const q = fn(p.getX(i), p.getY(i), p.getZ(i)); c.set([q.r, q.g, q.b], i * 3); } g.setAttribute('color', new T.BufferAttribute(c, 3)); return g; }
const standardColor = C(0x9d241a);
function merge(L) { const n = { position: [], normal: [], color: [] }; for (let g of L) { if (!g.attributes.color) g = paint(g, () => C(0xffffff)); if (g.index) g = g.toNonIndexed(); for (const k in n) for (const v of g.attributes[k].array) n[k].push(v); } const o = new T.BufferGeometry(); for (const k in n) o.setAttribute(k, new T.Float32BufferAttribute(n[k], 3)); return o; }
const lathe = (P, n = 10) => new T.LatheGeometry(P.map(([r, y]) => new T.Vector2(r, y)), n), at = (g, x, y, z, rx = 0, ry = 0, rz = 0) => { g.rotateX(rx); g.rotateY(ry); g.rotateZ(rz); return g.translate(x, y, z); }, tint = (g, h) => paint(g, () => C(h));
const box = (w, h, d, x = 0, y = 0, z = 0) => new T.BoxGeometry(w, h, d).translate(x, y, z);

// 所有獸人共用幾何。臉部零件保留固定色，皮膚與衣料再依個體選色。
function orcParts() {
  const spike = (r, h, x, y, z, tilt, color) => tint(at(new T.ConeGeometry(r, h, 6), x, y, z, .12, 0, tilt), color);
  const rust = g => paint(g, (x, y, z) => C(Math.sin(92*x + 31*y + 60*z) > .32 ? 0x6b3a22 : 0x2f2b2a));
  const parts = {};
  const harness = [
    tint(at(box(.058,.96,.036),0,.54,.124,0,0,-.29),0x372517),
    rust(box(.075,.105,.036,.034,.63,.15)),
    rust(at(new T.SphereGeometry(.126,8,5,0,6.29,0,1.86),-.192,.84,0)),
    spike(.035,.19,-.278,.969,0,.62,0x988267),
    spike(.031,.153,-.195,1,0,.22,0x786855)
  ];
  for (let i=0;i<5;i++) {
    const x=(i-2)*.066;
    harness.push(tint(at(box(.068,.54+(i*3%5)*.08,.025),x,-.12,.152-Math.abs(x)*.27,0,0,x*.6),i%2?0x3d1a13:0x28221b));
  }
  parts.harness = merge(harness);
  parts.scrap = merge([rust(at(new T.SphereGeometry(.15,10,6,0,6.29,0,1.68),0,.034,0)),
    rust(box(.038,.112,.03,0,.036,.152)),
    ...[-1,1].map(s=>spike(.039,.164,s*.116,.147,0,-s*.53,0x827568))]);
  parts.maul = merge([tint(at(new T.CylinderGeometry(.026,.032,1.55,7),0,.42,0),0x49311d), tint(box(.19,.19,.34,0,1.12,0),0x4c4a49), ...[-1,1].map(s=>rust(box(.22,.22,.05,0,1.12,s*.155))), rust(box(.2,.05,.24,0,1.12,0)), tint(box(.06,.12,.06,0,1.3,0),0x827568)]);
  parts.cleaver = merge([tint(box(.038,.81,.038,0,.26,0),0x49311d),
    rust(box(.068,.34,.138,0,.53,.055)),rust(at(box(.043,.244,.062),0,.55,.143,.19)),
    spike(.038,.147,0,.711,0,.04,0xb39971)]);
  // 缺角的木盾，鐵箍橫跨五片不同長度的木板。
  const boards = [];
  for (let i=-2;i<=2;i++) {
    const h = [.64,.86,.96,.81,.72][i+2];
    boards.push(tint(box(.119,h,.06,i*.123,.37-h/2-(i===1?.08:0),0), [0x3a2519,0x55301f,0x43221a,0x4a2b1c,0x352019][i+2]));
    boards.push(tint(at(box(.035,.44-i*.04,.012),i*.077,.06,.038,0,0,-.28),0xc2a779));
  }
  for (const y of [-.24,.24]) {
    boards.push(rust(box(.64,.059,.09,0,y,0)));
    for(const x of [-.25,.25]) boards.push(tint(box(.036,.036,.03,x,y,.051),0xa09883));
  }
  boards.push(rust(at(new T.ConeGeometry(.1,.19,7),0,0,.11,Math.PI/2)));
  parts.boards = merge(boards);
  const plates = [rust(at(new T.SphereGeometry(.14,8,6,0,6.29,0,1.95),.18,.85,0))];
  for (let i=0;i<3;i++) {
    plates.push(rust(at(box(.31+i*.018,.17,.055),0,.35+i*.17,.142,0,0,(i-1)*.09)));
    plates.push(spike(.035,.17,.14+i*.06,1.01,0,-.22*i,0xaea086));
  }
  parts.plates = merge(plates);
  const tatters = lathe([[.15,0],[.193,.45],[.22,1]], 18), pos = tatters.attributes.position;
  for (let i=0;i<pos.count;i++) if (pos.getY(i)>.9) {
    const n = Math.round(Math.atan2(pos.getX(i),pos.getZ(i))*9/Math.PI);
    pos.setY(i,.81 + .31*Math.cos(n*2.7) + .11*Math.sin(n*1.6));
  }
  tatters.computeVertexNormals();
  parts.tatters = paint(tatters, (x,y,z) => C(0xffffff).multiplyScalar((1-.55*y)*(.85+.15*Math.sin(x*62+z*34))));
  return parts;
}

function geos() {
  const skin = 0xd2a07a, W = 0xffffff, iron = 0x9a9c9e, wood = 0x7a5533;
  const torso = lathe([[.001, -.06], [.135, -.05], [.15, .1], [.145, .3], [.175, .68], [.185, .84], [.12, .99], [.055, 1.06], [.05, 1.2]], 12); torso.scale(1, 1, .72);
  const belt = tint(at(new T.CylinderGeometry(.158, .158, .09, 12), 0, .12, 0), 0x3d2a1a); belt.scale(1, 1, .76);
  const head = merge([tint(at(new T.SphereGeometry(.105, 12, 9).scale(.9, 1.14, 1), 0, 0, 0), skin), tint(box(.028, .045, .04, 0, -.005, .108), 0xc08c68), tint(box(.1, .012, .02, 0, .032, .093), 0x3a2a1c), tint(box(.018, .016, .012, .037, .014, .098), 0x1c1712), tint(box(.018, .016, .012, -.037, .014, .098), 0x1c1712)]);
  const limb = (a, b, c) => { const g = lathe([[.001, -.03], [a * .9, 0], [a, .2], [b, .85], [c, 1.02], [.001, 1.04]], 8); return g; };
  const glove = tint(new T.SphereGeometry(.047, 7, 6).scale(1, .7 / .29 * .5, 1).translate(0, 1.05, 0), skin);
  const bow = new T.TubeGeometry(new T.CatmullRomCurve3([[-.02, -.5], [.03, -.42], [.02, -.25], [0, 0], [.02, .25], [.03, .42], [-.02, .5]].map(([z, y]) => new T.Vector3(0, y, z > .01 ? -z * 9 : z < -.01 ? -.36 : -z * 9)).map((v, i) => { v.z = [-1, -.72, -.22, 0, -.22, -.72, -1][i]; return v; })), 18, .013, 5); // z 方向 -1..0，繪製時縮放成弓臂深度
  return {
    ...fleshParts({ merge, lathe, at, tint, box, paint }), ...orcParts(), ...horrorParts({ merge, at, tint, box, paint, lathe }), ...heroParts({ merge, at, tint, box }), ...lordParts({ merge, at, tint, box }), ...armourParts({ merge, lathe, at, tint, box, paint }), ...arsenalParts({ merge, at, tint, box, paint }), ...helmParts({ merge, at, tint, box, paint }), head, torso: merge([torso, belt]), skirt: lathe([[.15, 0], [.2, .5], [.235, 1]], 12), arm: limb(.058, .046, .04), fore: merge([limb(.047, .036, .033), glove]), thigh: limb(.085, .06, .055),
    shin: paint(limb(.06, .043, .046), (x, y) => C(y > .3 ? 0x4a3322 : W)), foot: tint(box(.09, .075, .25, 0, 0, .06), 0x3c2918),
    hair: tint(at(new T.SphereGeometry(.115, 10, 6, 0, 6.3, 0, 1.75), 0, .012, -.012, -.25), W),
    kettle: merge([at(new T.SphereGeometry(.122, 12, 6, 0, 6.3, 0, 1.6), 0, .035, 0), at(new T.CylinderGeometry(.115, .2, .045, 14), 0, .04, 0)]),
    great: merge([at(new T.CylinderGeometry(.12, .132, .27, 12), 0, .015, 0), at(new T.SphereGeometry(.12, 12, 5, 0, 6.3, 0, 1.57).scale(1, .5, 1), 0, .15, 0), tint(box(.19, .022, .02, 0, .03, .12), 0x080808), tint(box(.02, .2, .02, 0, -.01, .128), 0xb99a4a)]), hood: merge([at(new T.SphereGeometry(.142, 12, 8, 0, 6.3, 0, 2.05), 0, .02, -.022, -.42), at(new T.ConeGeometry(.21, .2, 12, 1, true), 0, -.17, -.02)]),
    ...Object.fromEntries([['halfL', 1], ['halfR', -1]].map(([k, e]) => { const q = new T.Shape(); q.moveTo(0, -.55); q.quadraticCurveTo(.33 * e, -.12, .3 * e, .3); q.quadraticCurveTo(.15 * e, .4, .03 * e, .4); for (const [x, y] of [[.07, .2], [-.04, .08], [.06, -.1], [-.03, -.28]]) q.lineTo(x, y); q.lineTo(0, -.55); return [k, merge([new T.ExtrudeGeometry(q, { depth: .045, bevelEnabled: false, curveSegments: 5 }), tint(new T.ExtrudeGeometry(q, { depth: .03, bevelEnabled: false, curveSegments: 5 }).scale(1.06, 1.05, 1).translate(0, 0, -.006), 0xc9a878)])]; })),
    kite: (() => { const s = new T.Shape(); s.moveTo(0, -.55); s.quadraticCurveTo(-.33, -.12, -.3, .3); s.quadraticCurveTo(0, .5, .3, .3); s.quadraticCurveTo(.33, -.12, 0, -.55); const g = new T.ExtrudeGeometry(s, { depth: .045, bevelEnabled: false, curveSegments: 5 }), e = new T.ExtrudeGeometry(s, { depth: .03, bevelEnabled: false, curveSegments: 5 }).scale(1.09, 1.07, 1); return merge([g, tint(e, 0x5b4a38), tint(at(new T.SphereGeometry(.07, 8, 5), 0, .06, .05), iron), tint(box(.07, .72, .02, 0, .0, .045), 0xe4d9bd), tint(box(.44, .07, .02, 0, .12, .046), 0xe4d9bd)]); })(),
    hammer: merge([tint(at(new T.CylinderGeometry(.018,.021,.68,7),0,.23,0),0x664427),tint(box(.105,.12,.25,0,.53,0),0x626775)]),
    bow: tint(bow, W), xbow: merge([tint(box(.055, .07, .72, 0, 0, .3), wood), tint(new T.TorusGeometry(.5, .02, 5, 12, 1.5).rotateZ(Math.PI / 2 - .75).rotateX(Math.PI / 2).translate(0, .02, .1), 0x55585a), tint(new T.TorusGeometry(.062, .012, 5, 10).rotateX(Math.PI / 2).translate(0, 0, TOE + .01), iron), tint(box(.07, .03, .05, 0, .045, NUT), 0xb09a70), tint(box(.018, .018, .26, 0, -.075, .02), iron)]),
    crank: merge([tint(at(new T.CylinderGeometry(.03, .03, .22, 8), 0, 0, 0, 0, 0, Math.PI / 2), wood), ...[-1, 1].flatMap(s => [tint(box(.02, .13, .025, s * .12, s * .055, 0), iron), tint(at(new T.CylinderGeometry(.014, .014, .1, 6), s * .17, s * .11, 0, 0, 0, Math.PI / 2), wood)])]),
    pauldron: merge([1, -1].map(s => at(new T.SphereGeometry(.1, 9, 6, 0, 6.3, 0, 1.9).scale(1.05, 1.5, 1.15), s * .185, .8, 0, 0, 0, -s * .35))), chest: (() => { const g = lathe([[.155, .22], [.17, .4], [.198, .68], [.2, .84], [.13, .97]], 14); g.scale(1, 1, .8); return g; })(),
    pavise: merge([box(.5, 1, .05, 0, 0, 0), tint(box(.09, 1.02, .05, 0, 0, .025), 0xe4d9bd), tint(box(.54, .05, .07, 0, .5, 0), iron), tint(box(.54, .05, .07, 0, -.5, 0), iron)]),
    warflag: merge([tint(at(new T.CylinderGeometry(.016, .02, 1.7, 6), 0, .85, 0), wood), box(.52, .62, .02, .28, 1.32, 0), tint(box(.6, .03, .03, .28, 1.64, 0), wood), tint(at(new T.ConeGeometry(.045, .16, 6), 0, 1.78, 0), 0xd8b04a)]),
    band: at(new T.CylinderGeometry(.118, .121, .055, 14), 0, .062, -.004, -.12), sash: at(new T.CylinderGeometry(.185, .18, .17, 14), 0, .62, 0).scale(1, 1, .74),
    quiver: merge([tint(at(new T.CylinderGeometry(.065, .05, .5, 8), 0, 0, 0), 0x6a4527), ...[-.03, 0, .03].map(x => tint(box(.014, .16, .05, x, .31, x), 0x6f675a))]), arrow: missile(), bolt: missile(1),
    cape: (() => { const g = new T.CylinderGeometry(.14, .3, 1, 10, 3, true, Math.PI * .6, Math.PI * .8 + .6); return g.rotateY(-.3).translate(0, .5, 0); })(), string: new T.CylinderGeometry(.006, .006, 1, 4).translate(0, .5, 0), bit: new T.IcosahedronGeometry(1, 0), xr: new T.CapsuleGeometry(.09, .9, 3, 6).translate(0, .5, 0),
  };
}

/** 箭：細木桿、三片修過邊的灰鵝羽、纏線、鍛打的細長箭頭。弩箭短而粗，只有兩片短羽。總長 0.89，畫的時候再縮放。 */
function missile(bolt = 0) {
  const r = bolt ? .0135 : .0082, n = bolt ? 2 : 3, w = bolt ? .024 : .03, y0 = .035, l = bolt ? .2 : .155, wood = C(bolt ? 0x5d4229 : 0x8b6b46), dark = C(0x3a2a1c), L = [];
  L.push(paint(at(new T.CylinderGeometry(r * .92, r, .79, 6, 6), 0, .395, 0), (x, y) => wood.clone().lerp(dark, y > .74 ? .7 : y < .03 ? .55 : (Math.sin(y * 61) * .5 + .5) * .22)));
  for (const y of [y0 - .006, y0 + l]) L.push(tint(at(new T.CylinderGeometry(r * 1.35, r * 1.35, .014, 6), 0, y, 0), 0x4a3524)); // 纏線
  const P = [], S = 7, edge = u => w * Math.min(1, u * 5.5) * (1 - .82 * u ** 1.6) + r * .7; // u：0 在箭尾，1 在前端
  for (let k = 0; k < n; k++) { const a = k * 2 * Math.PI / n, c = Math.cos(a), s = Math.sin(a), q = (o, u) => [c * o, y0 + l * u, s * o]; for (let i = 0; i < S; i++) { const u = i / S, v = (i + 1) / S; P.push(...q(r * .7, u), ...q(edge(u), u), ...q(edge(v), v), ...q(r * .7, u), ...q(edge(v), v), ...q(r * .7, v)); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); const vane = C(0x7d7668), bar = C(0x4b443a);
  L.push(paint(g, (x, y, z) => vane.clone().lerp(bar, Math.min(1, Math.hypot(x, z) / w * .45 + (Math.sin(y * 150) > .3 ? .45 : 0)))));
  const steel = (g, h) => tint(g, h); L.push(steel(at(new T.CylinderGeometry(r * .9, r * 1.45, .045, 6), 0, .775, 0), 0x3b3d3e), steel(at(new T.ConeGeometry(bolt ? .021 : .0165, bolt ? .075 : .1, 4), 0, bolt ? .83 : .842, 0), 0x5b5e60)); return merge(L);
}

/** 還沒畫過傷口的人都指到這裡。 */
const FLAT = [0, 0, 0], NONE = [0, 0], WIDE = 240; let base = null, rough = null, fine = null; const HAND = C(0xd2a07a), GLOVE = C(0x5a4028), NEARBY = 13.5, BALL = new T.Sphere();
/** 敵人都髒，獸人更髒。數字的後半是種子，每個人髒的地方不同。 */
const filth = A => A.mine || A.folk ? 0 : (A.orc ? .2 : .03) + ((A.seed || .3) * 37 % 1) * (A.orc ? .18 : .13);
export class Crowd {
  /** fine：最多幾個人用精細的身體（figure.js），0 是都不用。
   *  still：畫不會再動的屍體，只往後加，不夠就變大。far：用簡化的模型。 */
  constructor(scene, cap = CAP, { still = false, far = false, fine: people = 0 } = {}) {
    this.scene = scene; this.dirt = 0; this.still = still; this.w = NONE; this.wn = 0; this.wounds = { value: null }; this.room(still ? 64 : 24); if (!base) { base = geos(); if (miniature) carveMen(base,{merge,lathe,at,tint,box,paint}); for (const k in base) if (k !== 'xr' && !base[k].attributes.color) base[k] = paint(base[k], () => C(0xffffff)); } if (!rough) { rough = {}; for (const k in base) rough[k] = coarse(base[k], LAYER.unit.has(k) || k.startsWith('orc')); }
    if (miniature) people = 0;
    if (people && !fine) fine = figureParts({ merge, lathe, at, tint, box, paint }); this.people = people; this.eye = null; this.fine = false;
    this.p = {}; const g = {}, all = people ? { ...base, ...fine } : base; for (const k in all) { const o = far ? rough[k] : all[k], c = g[k] = new T.BufferGeometry(); for (const a in o.attributes) c.setAttribute(a, o.attributes[a]); if (o.index) c.setIndex(o.index); }
    const std = new T.MeshStandardMaterial({ vertexColors: true, roughness: .85, side: T.DoubleSide }), env = skyEnv(), metal = new T.MeshStandardMaterial({ vertexColors: true, roughness: .42, metalness: .45 }), steel = new T.MeshStandardMaterial({ vertexColors: true, roughness: .27, metalness: .88, envMap: env, envMapIntensity: 1.25, side: T.DoubleSide }), rings = mailMaterial(env), rag = new T.MeshStandardMaterial({ vertexColors: true, roughness: .95, side: T.DoubleSide }), meat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .34, side: T.DoubleSide }); const cloth = std.clone(), skin = std.clone(), locks = std.clone(), rag2 = rag.clone(); skin.roughness = .56; torn(cloth, this.wounds, 1, 0, 0, 'cloth'); torn(skin, this.wounds, 1, 0, 0, 'skin'); torn(rag2, this.wounds, 1, 0, 1, 'cloth'); locks.roughness = .6; torn(locks, this.wounds, 1, 0, 0, 'hair'); const SKINNY = /_b$|head|orc|gob|hand|claw/; torn(std, this.wounds, 1); torn(rag, this.wounds, 1, 0, 1); torn(metal, this.wounds, .84, 0, 0, people ? 'metal' : ''); torn(steel, this.wounds, .84, 0, 0, people ? 'metal' : ''); torn(rings, this.wounds, .92); torn(meat, this.wounds, .6, 1);
    for (const k in g) { const xr = k === 'xr', m = new T.InstancedMesh(g[k], xr ? new T.MeshBasicMaterial({ color: 0x2e0906, blending: T.AdditiveBlending, depthFunc: T.GreaterDepth, depthWrite: false }) : k === 'tatters' ? rag : k === 'f_tatters' ? rag2 : k === 'f_hair' ? locks : k === 'f_sword' ? metal : k === 'f_axe' ? std : k.startsWith('f_') ? SKINNY.test(k) ? skin : cloth : LAYER.meat.has(k) ? meat : MAIL_PARTS.includes(k) ? rings : STEEL_PARTS.includes(k) || ['kettle', 'great', 'halberd', ...POLISHED, ...HELM_STEEL].includes(k) ? steel : k.startsWith('h_') || ['pauldron', 'chest', 'winged', 'spear'].includes(k) || k.startsWith('sword') && k !== 'swordJag' || k.startsWith('axe') && k !== 'axeOrc' ? metal : std, k === 'mlimb' ? cap * 8 : k === 'bit' ? 2200 : k === 'arrow' ? 900 : k === 'bolt' ? 260 : k.startsWith('h_') ? 6 : k.startsWith('f_') && !still ? people * (PAIR.test(k) ? 2 : 1) : cap); m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(m.instanceMatrix.count * 3).fill(1), 3); g[k].setAttribute('gash', new T.InstancedBufferAttribute(new Float32Array(m.instanceMatrix.count * 2), 2)); if (!still) for (const b of [m.instanceMatrix, m.instanceColor, g[k].attributes.gash]) b.setUsage(T.DynamicDrawUsage); m.customDepthMaterial = upright(m.material, 'PLAIN'); m.frustumCulled = false; m.castShadow = !xr && k !== 'string' && !/^f_hand|^f_hair/.test(k); m.receiveShadow = !xr; m.renderOrder = xr ? 1 : 2; m.count = 0; m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false; /* 零件都在原點 */ scene.add(m); this.p[k] = { k, m, a: m.instanceMatrix.array, c: m.instanceColor.array, g: g[k].attributes.gash.array, n: 0, was: 0, cap: m.instanceMatrix.count }; }
  }
  WHITE = WHITE;
  /** 遠看換成簡化的身體，近看換回來。只換模型，位置和顏色照舊。 */
  plain(on) {
    if (this.far === on) return; this.far = on;
    for (const k in this.p) { const q = this.p[k], o = rough[k]; if (!o || q.cap < 3) continue; if (!q.alt) { const g = new T.BufferGeometry(); for (const a in o.attributes) g.setAttribute(a, o.attributes[a]); if (o.index) g.setIndex(o.index); g.setAttribute('gash', q.m.geometry.attributes.gash); q.alt = [q.m.geometry, g]; } q.m.geometry = q.alt[+on]; }
  }
  begin() { for (const k in this.p) this.p[k].n = this.p[k].was = 0; this.wn = 0; this.wsent = 0; }
  /** 只上傳這次有寫到的那一段。 */
  end() {
    for (const k in this.p) { const q = this.p[k], a = this.still ? q.was : 0, n = q.n - a; q.m.count = q.n; if (!this.still) q.m.visible = q.n > 0; /* 沒人用的零件不送去畫 */ q.was = q.n; if (n <= 0) continue; for (const [b, s, d] of [[q.m.instanceMatrix, 16, 1], [q.m.instanceColor, 3, q.dc], [q.m.geometry.attributes.gash, 2, q.dg]]) { if (!d && !this.still) continue; /* 顏色和傷口沒變就不用再送 */ if (!this.still) b.clearUpdateRanges(); b.addUpdateRange(a * s, n * s); b.needsUpdate = true; } q.dc = q.dg = 0; }
    if (this.wn > (this.wsent || 0)) { this.wounds.value.needsUpdate = true; this.wsent = this.wn; }
  }
  room(rows) { const old = this.wounds.value, t = new T.DataTexture(new Float32Array(WIDE * rows * 4), WIDE, rows, T.RGBAFormat, T.FloatType); if (old) { t.image.data.set(old.image.data); old.dispose(); } t.needsUpdate = true; this.wounds.value = t; }
  /** 把一個部位的傷口寫進貼圖，回傳 [從第幾格開始, 幾道]。 */
  tear(L) { const at = this.wn; if (at + L.length * 2 > WIDE * this.wounds.value.image.height) this.room(this.wounds.value.image.height * 2); const d = this.wounds.value.image.data; L.forEach((q, i) => d.set(q, (at + i * 2) * 4)); this.wn += L.length * 2; return [at, L.length]; }
  grow(k) {
    const q = this.p[k], o = q.m, n = q.cap * 2, g = new T.BufferGeometry(); for (const a in o.geometry.attributes) if (a !== 'gash') g.setAttribute(a, o.geometry.attributes[a]); if (o.geometry.index) g.setIndex(o.geometry.index);
    const m = new T.InstancedMesh(g, o.material, n); m.instanceMatrix.array.set(q.a); m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); m.instanceColor.array.set(q.c); g.setAttribute('gash', new T.InstancedBufferAttribute(new Float32Array(n * 2), 2)); g.attributes.gash.array.set(q.g);
    for (const f of ['customDepthMaterial', 'frustumCulled', 'castShadow', 'receiveShadow', 'renderOrder', 'visible', 'matrixAutoUpdate', 'matrixWorldAutoUpdate']) m[f] = o[f]; this.scene.remove(o); o.geometry.setAttribute('position', new T.BufferAttribute(new Float32Array(3), 3)); o.dispose(); this.scene.add(m); Object.assign(q, { m, a: m.instanceMatrix.array, c: m.instanceColor.array, g: g.attributes.gash.array, cap: n, was: 0 });
  }
  /** 部件從 a 延伸到 b（y 軸），ref 決定正面。len 省略時用兩點距離。 */
  seg(k, ax, ay, az, bx, by, bz, rx, ry, rz, col, w = SCALE, d = w, len = 0) {
    let q = this.p[k]; if (this.fine) { if (k === 'head' && this.fv) { k = 'head' + this.fv; q = null; } const f = this.bare && this.p['f_' + k + '_b'] || this.p['f_' + k]; if (f && (this.still || f.n < f.cap)) q = this.p[k = f.k]; else if (!q) q = this.p[k = 'head']; } if (q.skip) return; if (q.n >= q.cap) { if (!this.still) return; this.grow(k); }
    if (this.root && this.turn) { const [c, w, X, Z] = this.turn, f = (x, z) => [X + (x - X) * c + (z - Z) * w, Z - (x - X) * w + (z - Z) * c]; [ax, az] = f(ax, az); [bx, bz] = f(bx, bz); [rx, rz] = [rx * c + rz * w, rz * c - rx * w]; } // 新城把內圈轉了角度，人也跟著轉
    // 站著的人整個照腳下位移，才不會跟著坡歪；倒下的人、四腳的獸和其他東西各點照自己腳下的地，貼著坡
    const s = this.root || (this.flat ? FLAT : shift(ax, this.low ?? ay, az)), t = this.root || (this.flat ? FLAT : shift(bx, this.low ?? by, bz)); ax += s[0]; ay += s[1]; az += s[2]; bx += t[0]; by += t[1]; bz += t[2]; let ux = bx - ax, uy = by - ay, uz = bz - az, l = Math.hypot(ux, uy, uz) || 1e-4; ux /= l; uy /= l; uz /= l; const h = len || l, o = rx * ux + ry * uy + rz * uz; rx -= ux * o; ry -= uy * o; rz -= uz * o; let n = Math.hypot(rx, ry, rz); if (n < 1e-3) { rx = -uy; ry = ux; rz = 0; n = Math.hypot(rx, ry) || 1; if (n < 1e-3) { rx = 1; n = 1; } } rx /= n; ry /= n; rz /= n;
    const e = q.a, i = q.n * 16; e[i] = (uy * rz - uz * ry) * w; e[i + 1] = (uz * rx - ux * rz) * w; e[i + 2] = (ux * ry - uy * rx) * w; e[i + 3] = 0; e[i + 4] = ux * h; e[i + 5] = uy * h; e[i + 6] = uz * h; e[i + 7] = 0; e[i + 8] = rx * d; e[i + 9] = ry * d; e[i + 10] = rz * d; e[i + 11] = 0; e[i + 12] = ax; e[i + 13] = ay; e[i + 14] = az; e[i + 15] = 1;
    const c = q.n * 3, y = q.n * 2, g = this.glow || 0, m = 1 + g * 1.6, p = g * .55, R = Math.fround(col.r * m + p), G = Math.fround(col.g * m + p * .9), B = Math.fround(col.b * m + p * .75), w0 = Math.fround(this.w[0]), w1 = Math.fround(this.w[1] + this.dirt); if (q.c[c] !== R || q.c[c + 1] !== G || q.c[c + 2] !== B) { q.c[c] = R; q.c[c + 1] = G; q.c[c + 2] = B; q.dc = 1; } if (q.g[y] !== w0 || q.g[y + 1] !== w1) { q.g[y] = w0; q.g[y + 1] = w1; q.dg = 1; } q.n++;
  }
  bit(x, y, z, r, col) { const s = r * .7; this.seg('bit', x, y, z, x + .01, y + s, z + .02, 1, 0, .3, col, s, s, s); }
  /** 飛在空中的血滴，順著飛的方向拉長。 */
  drop(b, w) { const v = Math.hypot(b.vx, b.vy, b.vz) || 1; this.seg('bit', b.x, b.y, b.z, b.x + b.vx / v, b.y + b.vy / v, b.z + b.vz / v, .3, 0, 1, b.c, b.r * w, b.r * w, b.r * w * (1.2 + Math.min(2.6, v * .4))); }
  /** (x,y,z) 是箭尖。thick 只加粗不加長，遠看才不會消失。 */
  arrow(x, y, z, dx, dy, dz, k = 1, col = WHITE, bolt = 0, thick = 1) { const l = (bolt ? .62 : 1.05) * k, w = 1.3 * k * thick; this.seg(bolt ? 'bolt' : 'arrow', x - dx * l * .92, y - dy * l * .92, z - dz * l * .92, x, y, z, .3, 1, .2, col, w, w, l * 1.1); }
  /** 掉在地上的頭盔、盾牌、武器。 */
  prop(p) { this.dirt = filth(p.src); this.drop1(p); this.dirt = 0; }
  drop1(p) {
    const A = p.src, L = A.look || (A.look = look(A)), Z = A.size || 1, S = SCALE * Z, at = [p.x, p.y, p.z], up = [p.x + p.u[0] * Z, p.y + p.u[1] * Z, p.z + p.u[2] * Z]; if (p.k === 'helm') { if (L.helm) this.seg(L.helm, ...at, ...up, ...p.r, L.hc, S, S, S); return; }
    if (p.k !== 'arm') return void this.seg(p.k, ...at, ...up, ...p.r, L.sh, S, S, S); if (A.act === 'bow') this.seg('bow', ...at, ...up, p.u[2], 0, -p.u[0], L.wood, 1.25, .17 * L.bow, 1.32 * L.bow); else this.seg(A.act === 'xbow' ? 'xbow' : A.spear ? L.pole || 'spear' : L.arm, ...at, ...up, ...p.r, WHITE, S, S, S);
  }
  xray(A, col = WHITE) { const j = A.j; for (const [a, b] of [[0, 2], [3, 7], [4, 8], [9, 13], [10, 14]]) this.seg('xr', j[a * 3], j[a * 3 + 1], j[a * 3 + 2], j[b * 3], j[b * 3 + 1], j[b * 3 + 2], 1, 0, .2, col, a ? .9 : 1.9); }
  /** 插在屍體上的箭跟著骨頭走。斷掉的部位只畫自己身上那幾支。 */
  stuckIn(A, fx, fy, fz, U, sx, sy, sz) { const j = A.j, lv = A.live, n = Math.hypot(sx, sy, sz) || 1; for (const q of A.arrows) { const [, a, b] = PARTS[q.b]; if (lv && !(lv[a] && lv[b])) continue; const v = [0, 1, 2].map(i => j[a * 3 + i] + (j[b * 3 + i] - j[a * 3 + i]) * q.t), d = [sx / n * q.d[0] + U[0] * q.d[1] + fx * q.d[2], sy / n * q.d[0] + U[1] * q.d[1] + fy * q.d[2], sz / n * q.d[0] + U[2] * q.d[1] + fz * q.d[2]]; this.arrow(v[0] + d[0] * .1, v[1] + d[1] * .1, v[2] + d[2] * .1, ...d, q.big ? 2 : 1, WHITE, q.bolt); } }
  /** 剛被打中的人會亮一下。 */
  person(A, captain = false) { this.fine = !!this.people && (!this.eye || Math.hypot(this.eye.x - A.x, this.eye.y - A.y, this.eye.z - A.z) * this.zoom < NEARBY && (!this.view || this.view.intersectsSphere(BALL.set(bend(BALL.center.set(A.x, A.y + 1.2, A.z)), 1.6 * (A.size || 1))))); this.glow = (A.flash || 0) * .08; this.dirt = filth(A); const lies = A.rag || A.dead || A.beast; this.root = lies ? this.flat ? FLAT : null : this.flat ? FLAT : shift(A.x, A.y, A.z); if (GRAND && this.root && !this.flat) { const q = spin(A.x, A.z); this.turn = [Math.cos(q), Math.sin(q), A.x, A.z]; } this.low = A.beast && !A.rag ? A.y : null; this.body(A, captain); this.turn = null; this.root = this.low = null; this.glow = this.dirt = 0; this.fine = false; }
  /** 斷口：一團紅肉，中間露出骨頭。 */
  stumps(A) { const j = A.j, S = SCALE * (A.size || 1); for (const [a, b] of A.stumps) { const i = a * 3, k = b * 3, dx = j[i] - j[k], dy = j[i + 1] - j[k + 1], dz = j[i + 2] - j[k + 2], l = Math.hypot(dx, dy, dz) || 1, r = a === 0 ? .2 : a > 8 ? .125 : .09, o = [dx / l, dy / l, dz / l], x = j[i], y = j[i + 1], z = j[i + 2]; this.seg(a === 0 ? 'mwaist' : 'mstump', x - o[0] * .06, y - o[1] * .06, z - o[2] * .06, x + o[0], y + o[1], z + o[2], o[2], 0, -o[0], WHITE, r * S, r * S * (a === 0 ? .74 : 1), r * S); } }
  /** 下半身自己躺著時，借髖和膝的方向補出看不見的上身，裙甲才有依據。 */
  prop0(j) { const m = k => [(j[27 + k] + j[30 + k]) / 2, (j[33 + k] + j[36 + k]) / 2], u = [0, 1, 2].map(k => m(k)[0] - m(k)[1]), n = Math.hypot(...u) || 1, h = [0, 1, 2].map(k => j[27 + k] - j[30 + k]), q = Math.hypot(...h) || 1; for (let k = 0; k < 3; k++) { j[3 + k] = j[k] + u[k] / n * .7; j[6 + k] = j[k] + u[k] / n; j[9 + k] = j[3 + k] + h[k] / q * .25; j[12 + k] = j[3 + k] - h[k] / q * .25; } }
  /** 皮開肉綻後看得到的裡面：肌肉、肋骨、內臟、頭骨。只畫有傷口的部位。 */
  inside(A, L, W, on, trunk, pel, nk, hd, tf, f, U, sg, cut) {
    const Z = A.size || 1, S = SCALE * Z; if (trunk && W[1]) { cut(1); this.seg('mbody', ...pel, ...nk, ...tf, WHITE, S * L.bulk); this.w = NONE; this.seg('mribs', ...pel, ...nk, ...tf, WHITE, S * L.bulk); }
    if (on(2) && W[2]) { const q = [hd[0] + U[0] * Z, hd[1] + U[1] * Z, hd[2] + U[2] * Z]; cut(2); this.seg('mskull', ...hd, ...q, ...f, WHITE, S, S, S); this.w = NONE; this.seg('mbrain', ...hd, ...q, ...f, WHITE, S, S, S); }
    const arm = A.orc ? L.bulk * 1.12 : 1; for (const [a, b, w] of [[3, 5, arm], [4, 6, arm], [5, 7, .82 * arm], [6, 8, .82 * arm], [9, 11, 1.42], [10, 12, 1.42], [11, 13, 1.02], [12, 14, 1.02]]) if (W[b]) { sg('mflesh', a, b, WHITE, S * w); const was = W[b]; W[b] = null; sg('mbone', a, b, WHITE, S); W[b] = was; }
  }
  /** 座狼：手是前腳，腳是後腳，身體橫著畫。 */
  hound(A) {
    const B = A.kind === 'boar' ? 'b' : 'w', lv = A.live, on = i => !lv || lv[i], j = A.j; if (A.stumps) { if (A.piece === 'half') this.prop0(j); this.stumps(A); } const L = A.look || (A.look = look(A)), S = SCALE * (A.size || 1), P = i => [j[i * 3], j[i * 3 + 1], j[i * 3 + 2]], n3 = v => { const l = Math.hypot(...v) || 1; return v.map(a => a / l); }, sub = (a, b) => a.map((v, i) => v - b[i]), X = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], W = A.wounds, hurt = {}, cut = k => { this.w = W && W[k] ? hurt[k] ||= this.tear(W[k]) : NONE; };
    const pel = P(0), nk = P(1), hd = P(2), U = n3(sub(nk, pel)), side = n3(on(3) && on(4) && !A.piece ? sub(P(3), P(4)) : sub(P(9), P(10))), back = n3(X(U, side)), D = A.piece === 'head' ? n3(sub(hd, nk)) : n3([0, 1, 2].map(i => (hd[i] - nk[i]) + U[i] * .5)), up = back, trunk = !A.piece, col = L.skin, sg = (k, a, b, ref, w = S) => { if (!on(a) || !on(b)) return; cut(b); this.seg(k, ...P(a), ...P(b), ...ref, col, w); this.w = NONE; };
    if (trunk) { cut(1); this.seg(B + 'body', ...pel, ...nk, ...back, col, S * 1.14); if (A.orc) this.seg(B + 'mane', ...pel, ...nk, ...back, col, S * 1.14); this.w = NONE; } if (W) this.inside({ ...A, orc: 0 }, { bulk: .92 }, W, on, trunk, pel, nk, hd, back, back, D, (k, a, b, c, w) => { if (on(a) && on(b)) { cut(b); this.seg(k, ...P(a), ...P(b), ...U, c, w); this.w = NONE; } }, cut);
    if (on(2) && on(1)) { this.seg(B + 'neck', ...nk, ...hd, ...up, col, S); if (B === 'w') this.seg('wcollar', ...nk, ...hd, ...up, WHITE, S); } if (on(2)) { cut(2); this.seg(B + 'head', ...hd, hd[0] + D[0], hd[1] + D[1], hd[2] + D[2], ...up, col, S * 1.12, S * 1.12, S * 1.12); this.w = NONE; }
    for (const [a, b, c] of [[3, 5, 7], [4, 6, 8], [9, 11, 13], [10, 12, 14]]) { sg('wup', a, b, U, a > 8 ? S * 1.15 : S); sg('wlow', b, c, U); }
    if (trunk && on(9) || A.piece === 'half') { const w = Math.sin((A.t || 0) * 3) * .12; this.seg('wtail', ...pel, ...[0, 1, 2].map(i => pel[i] - U[i] * .55 + side[i] * w - (A.rag ? 0 : i === 1 ? .32 : 0)), ...back, col, S); }
    if (A.arrows) this.stuckIn(A, ...U, back, ...side);
  }
  /** 手掌握住東西：指節的方向對準兵器的柄，空手時朝前。 */
  hands(A, L, on, s, c, gloved, w) {
    const j = A.j, col = A.orc ? L.foot || WHITE : gloved || A.armor ? GLOVE : L.hand, up = !A.dead && !A.rag; for (const [k, e, h] of [['f_handL', 5, 7], ['f_handR', 6, 8]]) {
      if (!on(e) || !on(h) || !this.still && this.p[k].n >= this.p[k].cap) continue; const x = j[h * 3], y = j[h * 3 + 1], z = j[h * 3 + 2], d = [x - j[e * 3], y - j[e * 3 + 1], z - j[e * 3 + 2]], l = Math.hypot(...d) || 1, b = A.blade; let r = [s, 0, c]; if (up && A.act === 'melee' && !A.unarmed) { if (h === 8 && b) r = [b[0], b[1], b[2]]; else if (h === 7 && L.twin) r = [s * .55, .83, c * .55]; } else if (up && A.act === 'bow' && h === 7) r = [0, 1, 0];
      this.seg(k, x, y, z, x + d[0] / l, y + d[1] / l, z + d[2] / l, ...r, col, w, w, w);
    }
  }
  body(A, captain) {
    if (A.beast) return this.hound(A); const lv = A.live, on = i => !lv || lv[i], trunk = !A.piece, hips = trunk ? on(9) && on(10) || on(9) !== on(10) : A.piece === 'half'; if (A.stumps) { if (A.piece === 'half') this.prop0(A.j); else if (A.piece) { const q = A.j, [a, b] = { head: [1, 2], armL: [7, 3], armR: [8, 4], legL: [13, 9], legR: [14, 10] }[A.piece]; for (let i = 0; i < 3; i++) if (a === 1) q[i] = 2 * q[3 + i] - q[6 + i]; else { q[i] = q[a * 3 + i]; q[3 + i] = q[b * 3 + i]; } } this.stumps(A); } // 斷肢自己的上下方向
    if (lv) { const q = A.j; for (const [k, h] of [[11, 9], [12, 10]]) if (!lv[k]) for (let i = 0; i < 3; i++) q[k * 3 + i] = q[h * 3 + i] - (q[3 + i] - q[i]) * .4; } // 斷腿那側的裙擺跟著身體
    const j = A.j, L = A.look || (A.look = look(A)), own = miniature && !A.orc, mailOut = L.mt && !L.tabard, KB = !own ? 1 : L.cuir ? .58 : mailOut || L.coat ? .68 : .84, KS = !own ? 1 : L.cuir ? .6 : L.ms || L.mt ? .66 : .84, KL = own ? .8 : 1, /* 微縮畫風的布衣照獸人的體格放大過，人類收回來；穿甲的再小一點才不會穿出來 */ s = Math.sin(A.yaw), c = Math.cos(A.yaw), Z = A.size || 1, S = SCALE * Z, P = i => [j[i * 3], j[i * 3 + 1], j[i * 3 + 2]], W = A.wounds, hurt = {}, cut = k => { this.w = W && W[k] ? hurt[k] ||= this.tear(W[k]) : NONE; }, sg = (k, a, b, col, w = S) => { if (!on(a) || !on(b)) return; cut(b); this.seg(k, j[a * 3], j[a * 3 + 1], j[a * 3 + 2], j[b * 3], j[b * 3 + 1], j[b * 3 + 2], s, 0, c, col, w); this.w = NONE; };
    const pel = P(0), nk = P(1), hd = P(2), ux = nk[0] - pel[0], uy = nk[1] - pel[1], uz = nk[2] - pel[2], ul = Math.hypot(ux, uy, uz) || 1, U = [ux / ul, uy / ul, uz / ul];
    let fx = s, fy = 0, fz = c; const dt = fx * U[0] + fz * U[2]; fx -= U[0] * dt; fy = -U[1] * dt; fz -= U[2] * dt; if (Math.hypot(fx, fy, fz) < .3) { fx = 0; fy = A.fallDir > 0 ? -1 : 1; fz = 0; }
    if (A.rag) { const a = j[9] - j[12], b = j[10] - j[13], e = j[11] - j[14]; fx = b * U[2] - e * U[1]; fy = e * U[0] - a * U[2]; fz = a * U[1] - b * U[0]; const n = Math.hypot(fx, fy, fz) || 1; fx /= n; fy /= n; fz /= n; } // 躺著時由肩線決定正面
    const sx = j[9] - j[12], sy = j[10] - j[13], sz = j[11] - j[14], tf = [sy * U[2] - sz * U[1], sz * U[0] - sx * U[2], sx * U[1] - sy * U[0]].map(v => -v); // 胸口跟著肩線轉
    if (tf[0] * fx + tf[1] * fy + tf[2] * fz < 0) for (let i = 0; i < 3; i++) tf[i] *= -1;
    const tor = (k, col, w) => { cut(1); this.seg(k, ...pel, ...nk, ...tf, col, w); this.w = NONE; };
    if (L.fv === undefined) { const d = (A.seed || 0) * 53.7 % 1; L.fv = A.hero ? 0 : d * 4 | 0; if (!A.orc && !A.hero && A.kind !== 'berserk') L.skin = TONE[d * 23 % 1 * 5 | 0]; L.hand = HAND.clone().multiply(L.skin || WHITE); } this.fv = L.fv; // 每個人固定一張臉、一種膚色
    if (this.fine && L.nude === undefined) { const h = v => HIDES.has(v.getHex()); L.nude = [A.kind === 'berserk' || !!A.orc && h(L.top), A.kind === 'berserk' || !!A.orc && h(L.sleeve)]; }
    if (trunk) { this.bare = this.fine && L.nude[0]; tor('torso', L.top, S * L.bulk * KB); this.bare = false; } if (W) this.inside(A, L, W, on, trunk, pel, nk, hd, tf, [fx, fy, fz], U, sg, cut); const kx = (j[33] + j[36]) / 2, ky = (j[34] + j[37]) / 2, kz = (j[35] + j[38]) / 2, m = own && L.cuir ? Math.min(.44, L.robe) : L.robe; if (hips) this.seg(A.orc ? 'tatters' : 'skirt', pel[0] + U[0] * .06, pel[1] + U[1] * .06, pel[2] + U[2] * .06, pel[0] + (kx - pel[0]) * m, pel[1] + (ky - pel[1]) * m, pel[2] + (kz - pel[2]) * m, fx, fy, fz, L.kilt || L.top, S * L.bulk * .95 * KS, S * KS * (.8 + (A.mv || 0) * .3));
    if (A.orc && trunk) { tor('harness', WHITE, S * L.bulk); if (L.trophy) tor('trophy', WHITE, S * L.bulk); if (L.spines) tor('spines', WHITE, S * L.bulk); }
    if (A.orc && A.armor && trunk && !L.cuir) tor('plates', WHITE, S * L.bulk);
    const arms = L.arms ?? L.limb, legs = L.legs ?? L.limb;
    const plated = arms === 'plate', greaves = legs === 'plate', mailed = arms === 'mail';
    if (!trunk) { /* 斷下來的部位沒有軀幹 */ } else if (L.mt && !L.tabard) tor('mtorso', LINK, S * L.bulk); if (L.coat && trunk) tor(this.lite ? 'coatFar' : L.weave || 'coat', L.coat, S * L.bulk); if (L.cuir && trunk) tor(L.milan ? 'milan' : L.gothic && !this.lite ? 'gothic' : 'cuirass', L.steel, S * L.bulk);
    if (hips && L.cuir) for (const [a, b] of [[9, 11], [10, 12]]) sg('tasset', a, b, L.steel);
    if (hips && (L.cuir || L.ms || L.mt)) { const n = L.cuir ? .64 : .66, d = [kx - pel[0], ky - pel[1], kz - pel[2]]; this.seg(L.cuir ? 'fauld' : 'mskirt', pel[0] + U[0] * .06, pel[1] + U[1] * .06, pel[2] + U[2] * .06, pel[0] + d[0] * n, pel[1] + d[1] * n, pel[2] + d[2] * n, fx, fy, fz, L.cuir ? L.steel : LINK, S * L.bulk * (L.tabard ? .9 : 1), S * (.86 + (A.mv || 0) * .3) * (L.tabard ? .9 : 1)); }
    if (plated || greaves) { const st = L.steel, joint = (k, i, to, ref) => { if (!on(to) || !on(i)) return; const a = P(i), b = P(to); let q = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; const n = Math.hypot(...q) || 1; this.seg(k, ...a, a[0] + q[0] / n, a[1] + q[1] / n, a[2] + q[2] / n, ...ref, st, S, S, S); };
      if (plated) {
        sg('rarm',3,5,st,S); sg('rarm',4,6,st,S); sg('rfore',5,7,st,S); sg('rfore',6,8,st,S);
        if (!this.lite) { joint('couter',5,7,[sx,sy,sz]); joint('couter',6,8,[-sx,-sy,-sz]); }
      }
      if (greaves) {
        sg('rthigh',9,11,st); sg('rthigh',10,12,st); sg('rshin',11,13,st); sg('rshin',12,14,st);
        if (!this.lite) { joint('poleyn',11,13,[fx,fy,fz]); joint('poleyn',12,14,[fx,fy,fz]); }
      }
    }
    if (mailed) for (const [a,b] of [[3,5],[4,6],[5,7],[6,8]]) sg('mlimb',a,b,LINK,S*1.06);
    if (legs==='mail') for (const [a,b,w] of [[9,11,1.42],[10,12,1.42],[11,13,1.12],[12,14,1.12]]) sg('mlimb',a,b,LINK,S*w);
    const armWidth = A.orc ? S * L.bulk * 1.12 : S * KL;
    if (!plated) { this.bare = this.fine && L.nude[1]; sg('arm', 3, 5, L.sleeve, armWidth); sg('arm', 4, 6, L.sleeve, armWidth); sg('fore', 5, 7, L.sleeve, armWidth); sg('fore', 6, 8, L.sleeve, armWidth); this.bare = false; if (this.fine) this.hands(A, L, on, s, c, mailed, armWidth); }
    if (!greaves) { const lw = S * (own && legs === 'mail' ? .66 : KL); sg('thigh', 9, 11, L.leg, lw); sg('thigh', 10, 12, L.leg, lw); sg('shin', 11, 13, L.leg, lw); sg('shin', 12, 14, L.leg, lw); }
    if (L.wrap) sg('wrap', L.wrap, L.wrap + 2, WHITE, armWidth * 1.02); if (L.drum && trunk && A.goal !== 'gate') { const q = [pel[0] + fx * .34 + U[0] * .14, pel[1] + fy * .34 + U[1] * .14, pel[2] + fz * .34 + U[2] * .14]; this.seg('wardrum', ...q, q[0] + U[0], q[1] + U[1], q[2] + U[2], fx, fy, fz, WHITE, S, S, S); if (A.orc) this.seg('dskulls', ...q, q[0] + U[0], q[1] + U[1], q[2] + U[2], fx, fy, fz, WHITE, S, S, S); if (!A.dead) for (const h of [7, 8]) { const v = P(h); this.seg('stick', ...v, v[0] + fx * .8, v[1] + .3, v[2] + fz * .8, 0, 1, 0, WHITE, S, S, S); } }
    const aim = A.act === 'bow' ? A.raise || 0 : 0; for (const i of [13, 14]) if (on(i)) { const o = own && !A.rag && !A.dead && A.act !== 'climb' ? i === 13 ? .28 - .5 * aim : -.28 - .8 * aim : A.orc && !A.rag && !A.dead && A.act !== 'climb' ? i === 13 ? .42 - .5 * aim : -.42 - .5 * aim : 0; // 腳尖微微朝外；拉弓時兩腳跟著側身
      const [x, y, z] = P(i); this.seg(L.boots || greaves && !this.lite ? 'sabaton' : A.orc && !L.plate ? 'claw' : 'foot', x, y, z, x + U[0] * .1 * Z, y + U[1] * .1 * Z, z + U[2] * .1 * Z, fx + c * o, fy, fz - s * o, L.boots || (greaves && !this.lite ? L.steel : A.orc && !L.plate ? L.foot || WHITE : WHITE), S, S, S); }
    const top = (k, col, q = S) => { if (miniature) q *= A.orc ? 1.29 : L.cuir ? 1 : 1.2; if (!on(2)) return; cut(2); this.seg(k, ...hd, hd[0] + U[0] * Z, hd[1] + U[1] * Z, hd[2] + U[2] * Z, fx, fy, fz, col, q, q, q); this.w = NONE; }; top(L.face || 'head', L.skin); if (L.helm && !A.bare) top(L.helm, L.hc); else if (!A.orc) top('hair', L.hair);
    if (L.av && !A.bare && !L.cuir) top('aventail', LINK, miniature ? S*.88 : S); if (L.ostrich && !A.bare) top('ostrich', WHITE, S);
    if (!trunk) { /* 肩甲留在身體上 */ } else if (L.cuir || L.coat && L.mail) tor(L.milan ? 'mpaul' : 'gpaul', L.mail && L.plate || L.steel, S * L.bulk * .97);
    else if (L.mail) { tor('pauldron', L.plate, S * L.bulk * 1.06); if (L.mail > 1) tor('chest', L.mail > 2 ? PLATE[2] : L.plate, S * L.bulk * 1.05); }
    if (A.piece) { if (A.arrows) this.stuckIn(A, fx, fy, fz, U, sx, sy, sz); return; }
    const honor = miniature && A.mine && !A.hero && !A.folk ? veteranRank(A) : 0;
    if (honor && trunk && !L.cuir) tor('mantle'+honor, WHITE, S * L.bulk * .84);
    if (captain && trunk) this.seg('sash', ...pel, ...nk, ...tf, GOLD, S * L.bulk * 1.14);
    if (L.band) top('band', L.band);
    if (A.band) { top('band', LINEN); this.seg('sash', ...pel, ...nk, ...tf, LINEN, S * L.bulk); }
    if (A.hero && !L.lord && trunk) { const w = S * L.bulk; if (L.fur) this.seg('lmantle', ...pel, ...nk, ...tf, WHITE, w); if (L.trim) this.seg('h_belt', ...pel, ...nk, ...tf, WHITE, w); } // 四級披上毛領，八級換成鑲金的護肩和腰帶
    if (L.lord && trunk) { const w = S * L.bulk; this.seg('h_belt', ...pel, ...nk, ...tf, WHITE, w); this.seg(L.lord > 2 ? 'h_crest1' : 'h_crest0', ...pel, ...nk, ...tf, WHITE, w); if (L.fur) this.seg('lmantle', ...pel, ...nk, ...tf, WHITE, w); }
    if (L.warcape) this.seg('cape', pel[0] - fx * .06 - U[0] * .62, pel[1] - .62 * U[1], pel[2] - fz * .06 - U[2] * .62, nk[0], nk[1], nk[2], fx, fy, fz, L.warcape, S * 1.16); else if (L.cape) this.seg(L.lord > 1 ? 'lcape' : 'cape', pel[0] - fx * .05 - U[0] * .55, pel[1] - .55 * U[1], pel[2] - fz * .05 - U[2] * .55, nk[0], nk[1], nk[2], fx, fy, fz, L.lord > 1 ? WHITE : L.cape, S * 1.05);
    if (L.back) { const q = [nk[0] - fx * .3, nk[1] - .55, nk[2] - fz * .3]; this.seg('pavise', ...q, q[0] + U[0], q[1] + U[1], q[2] + U[2], -fx, -fy, -fz, L.back, S * (L.backBig || 1), S * (L.backBig || 1), S * (L.backBig || 1)); }
    if ((L.boss || A.standard) && !(A.dead || (A.fall || 0) > .4)) { const q = [nk[0] - fx * .26, nk[1] - .5, nk[2] - fz * .26]; this.seg('warflag', ...q, q[0] + U[0], q[1] + U[1], q[2] + U[2], fx, fy, fz, L.boss || standardColor, S, S, S); }
    if (A.hero && L.quiver) { const q = [pel[0] - c * .24 - fx * .1, pel[1] - .3, pel[2] + s * .24 - fz * .1]; this.seg('quiver', ...q, q[0] - fx * .35, q[1] + 1, q[2] - fz * .35, -c, 0, s, L.qc || WHITE, S, S, S); } // 英雄的箭袋掛在腰間
    else if (L.quiver) { const q = [nk[0] - fx * .24 - c * .1, nk[1] - .28 - fy * .24, nk[2] - fz * .24 + s * .1]; this.seg('quiver', ...q, q[0] - c * .25, q[1] + 1, q[2] + s * .25, fx, fy, fz, WHITE, S, S, S); }
    const shield = A.orc ? L.hide ? 'hideShield' : 'boards' : honor ? 'guardShield'+honor : L.board || 'kite', shieldColor = honor ? WHITE : L.sh, down = A.dead || (A.fall || 0) > .4; if (A.shield) { if (down) { const h = P(7); this.seg(shield, ...h, h[0] + s, h[1] + .1, h[2] + c, 0, 1, 0, shieldColor, S, S, S); } else if (A.perch || ['climb', 'push', 'drag', 'tend'].includes(A.act)) this.seg(shield, nk[0] - s * .3, nk[1] - .35, nk[2] - c * .3, nk[0] - s * .3, nk[1] + 1, nk[2] - c * .3, -s, 0, -c, shieldColor, S, S, S); else { const h = shieldOf(A); this.seg(shield, h.x, h.y, h.z, h.x, h.y + 1, h.z, s, 0, c, shieldColor, S, S, S); if (A.sa) for (const q of A.sa) this.arrow(h.x + q.x * c - s * .05, h.y + q.y, h.z - q.x * s - c * .05, q.d[0] * c + q.d[2] * s, q.d[1], -q.d[0] * s + q.d[2] * c); } }
    const R = P(8), Lh = P(7);
    if (A.hero && !(A.act === 'melee') && !A.dead) { const w = armOf(A), f = w === 'sword' ? .2 : .27, o = [nk[0] - fx * f - c * .22, nk[1] + .12, nk[2] - fz * f + s * .22]; this.seg(partOf(w), ...o, o[0] + c * .5 - U[0], o[1] - U[1], o[2] - s * .5 - U[2], s, 0, c, L.edge || WHITE, S, S, w === 'sword' ? 1 : .92); } // 用弓的時候把武器揹在背上
    if (A.unarmed) { /* 武器已經脫手 */ } else if (A.act === 'melee') { const b = A.blade || [0, 1, 0, 0, 0, 1], big = L.big || 1, arm = A.spear ? L.pole || 'spear' : L.arm, e = /^(sword|h_sword|h_great)/.test(arm) ? [b[1] * b[5] - b[2] * b[4], b[2] * b[3] - b[0] * b[5], b[0] * b[4] - b[1] * b[3]] : [b[3], b[4], b[5]]; /* 劍的模型刃口朝左右，轉過來讓刃口和護手對著揮的方向 */ this.seg(arm, ...R, R[0] + b[0] * Z, R[1] + b[1] * Z, R[2] + b[2] * Z, ...e, L.edge || WHITE, S * big, S, S * big);
      if (L.twin && !down) { const u = A.orc && !A.swing ? Math.min(1, (A.poise || 0) * 2) : 1, f = .9 - .35 * u; this.seg(L.twin, ...Lh, Lh[0] + s * f, Lh[1] - .42 + 1.25 * u, Lh[2] + c * f, s, -.5, c, WHITE, S, S, S); } }
    else if (A.act === 'bow' && !A.dead) {
      const p = (A.pitch || 0) * (A.raise || 0) - (1 - (A.raise || 0)) * .5, cp = Math.cos(p), d = [s * cp, Math.sin(p), c * cp], up = [-s * Math.sin(p), cp, -c * Math.sin(p)], dr = A.draw || 0, hh = (1.32 - dr * .16) * L.bow, dp = (.17 + dr * .2) * L.bow;
      this.seg('bow', ...Lh, Lh[0] + up[0], Lh[1] + up[1], Lh[2] + up[2], ...d, L.wood, 1.25, dp, hh); if (A.hero && rank('bow')) this.seg(partOf('bow'), ...Lh, Lh[0] + up[0], Lh[1] + up[1], Lh[2] + up[2], ...d, WHITE, 1.25, dp, hh); const T1 = [0, 1, 2].map(i => Lh[i] + up[i] * hh * .5 - d[i] * dp), T2 = [0, 1, 2].map(i => Lh[i] - up[i] * hh * .5 - d[i] * dp), nock = dr > .02 ? R : [0, 1, 2].map(i => (T1[i] + T2[i]) / 2);
      this.seg('string', ...T1, ...nock, 1, 0, 0, STR, 1.5); this.seg('string', ...T2, ...nock, 1, 0, 0, STR, 1.5); if (dr > .02 || (A.raise > .5 && !(A.reach > .1) && A.st !== 'follow')) this.arrow(Lh[0] + d[0] * .14, Lh[1] + d[1] * .14, Lh[2] + d[2] * .14, ...d);
    } else if (A.act === 'xbow' && !A.dead) {
      const w = A.wind && A.stock ? span(A.wind, heavy(A)) : null, p = (A.pitch || 0) * (A.raise || 0) - (1 - (A.raise || 0)) * .35, cp = Math.cos(p), k = w ? A.stock : null, d = k ? k.slice(3) : [s * cp, Math.sin(p), c * cp], o = k || R, up = k ? [-s * d[1], Math.hypot(d[0], d[2]), -c * d[1]] : [-s * Math.sin(p), cp, -c * Math.sin(p)], big = S * (L.big || 1), on = (z, x = 0, y = .03) => [o[0] + d[0] * z * S + up[0] * y * S + c * x, o[1] + d[1] * z * S + up[1] * y * S, o[2] + d[2] * z * S + up[2] * y * S - s * x];
      this.seg('xbow', o[0], o[1], o[2], o[0] + up[0], o[1] + up[1], o[2] + up[2], ...d, L.edge || WHITE, big, S, S);
      const nock = on(w ? REST + (NUT - REST) * w.pull : A.loaded ? NUT : REST); for (const q of [-1, 1]) this.seg('string', ...on(REST, q * TIP * big), ...nock, 1, 0, 0, STR, 1.5); // 弦跟著上弦的進度走，放箭後彈回去
      if (w && w.crank) { const h = on(TAIL, 0, 0), a = w.turn, C1 = Math.cos(a), S1 = Math.sin(a), e = [0, 1, 2].map(i => d[i] * C1 + up[i] * S1); this.seg('crank', ...h, h[0] - e[0], h[1] - e[1], h[2] - e[2], ...[0, 1, 2].map(i => d[i] * -S1 + up[i] * C1), WHITE, S, S, S); for (const q of [-1, 1]) this.seg('string', ...on(TAIL, q * .04), ...nock, 1, 0, 0, STR, 1.2); }
      if (w ? w.bolt === 2 : A.loaded) this.arrow(...on(.6), ...d, 1, WHITE, 1); else if (w && w.bolt) this.arrow(R[0] + d[0] * .4, R[1] + d[1] * .4, R[2] + d[2] * .4, ...d, 1, WHITE, 1);
    }
    if (A.arrows && A.rag) this.stuckIn(A, fx, fy, fz, U, sx, sy, sz);
    else if (A.arrows) for (const q of A.arrows) { const [, a, b] = PARTS[q.b], x = j[a * 3] + (j[b * 3] - j[a * 3]) * q.t, y = j[a * 3 + 1] + (j[b * 3 + 1] - j[a * 3 + 1]) * q.t, z = j[a * 3 + 2] + (j[b * 3 + 2] - j[a * 3 + 2]) * q.t, dx = q.d[0] * c + q.d[2] * s, dz = -q.d[0] * s + q.d[2] * c, f = A.fall || 0, e = A.fallDir || 1; let dy = q.d[1] * (1 - f), fz2 = f * e * q.d[1]; this.arrow(x + dx * .1, y + dy * .1, z + dz * .1, dx + s * fz2, dy - f * Math.max(0, .5), dz + c * fz2, q.big ? 2 : 1, WHITE, q.bolt); }
  }
}
const TONE = [C(1, 1, 1), C(1.03, .95, .9), C(.9, .84, .78), C(.8, .7, .62), C(.96, .93, .86)];
const HIDES = new Set([...HIDE, 0x6f7340, 0x5a6238, 0x7d6f45, 0x525a44]);
const GOLD = C(0xffcb42), WHITE = C(0xffffff), STR = C(0xe9e0c8), LINEN = C(0xf1ead8);
/** 主塔的強化也看得到：兵器換新、肩甲和胸甲。 */
const EDGE = [null, C(0xd9e4ee), C(1.25, 1.3, 1.4), C(1.5, 1.32, .8)], BOW = [null, C(0x9a5a28), C(0x6e2a1c), C(0xe0b040)], PLATE = [null, C(0x9aa0a6), C(0xc4cad0), C(0xe2b64c)];
/** 晉階兵種的裝束，遠遠就認得出來。甲冑的模型在 armour.js。 */
const IRON = C(0xaab1b9), RED = C(0x9c1f1c), BRIGHT = C(0xc3cad2), DUSK = C(0x656c76), LINK = C(0x9ea3a8), VELVET = C(0x23479c);
/** 甲的層次：mt 鎖子甲身、av 鎖環護頸、limb 四肢（mail 鎖環／plate 板甲）、coat 布面鐵甲、cuir 全身胸甲。steel 是板甲的顏色。 */
const MAIL = { mt: 1, av: 1, limb: 'mail' }, COAT = { coat: VELVET, av: 1, mt: 0, tabard: 0, limb: 'plate', steel: IRON, helm: 'visored', hc: IRON, robe: .62, ms: 1, bulk: 1.03 }, FULL = { cuir: 1, av: 1, mt: 0, tabard: 0, limb: 'plate', bulk: 1, robe: .62 };
/** 英雄裝備的四套甲：布袍、鎖子甲、布面鐵甲、全身板甲。騎士照穿，其他三位各有自己的配色和頭套，遠遠就認得出來。 */
const IVORY = C(0xe6dcc2), LORD = [{ helm: 'bascinet', hc: IRON }, { ...MAIL, tabard: 1 }, { ...COAT, coat: IVORY, helm: 'bascinet', hc: BRIGHT, steel: BRIGHT, bulk: 1.02, robe: .8, mail: 1, plate: PLATE[2] }, { ...FULL, steel: C(0xdfe6ee), helm: 'bascinet', hc: C(0xdfe6ee), bulk: 1.02, robe: .8, mail: 1, plate: PLATE[3] }].map(o => ({ ...o }));
const PARTY = {
  ranger: { top: C(0x3f7a35), sleeve: C(0x7a5c38), leg: C(0x4a3b26), robe: .7, helm: 'hood', hc: C(0x2f6428), cape: C(0x2f6428), bulk: .96, hair: C(0x9a4a1c) },
  smith: { top: C(0x5a4636), sleeve: C(0xc89a72), leg: C(0x3a3230), robe: .9, kilt: C(0xb05a24), helm: 'kettle', hc: C(0xc98a3a), bulk: 1.22 },
  healer: { top: C(0xf0ece2), sleeve: C(0xd8d0c0), leg: C(0x6a5a50), robe: 1.2, helm: 'hood', hc: C(0xf4f0e6), cape: C(0xa8283a), bulk: .95 },
};
/** 住進城裡的倖存者，每一行一套衣服。 */
const GARB = Object.fromEntries(Object.entries({ smith: { top: 0x4a3a30, sleeve: 0xb98f6e, leg: 0x3a3230, robe: .9, bulk: 1.15, kilt: 0x6b4226 }, healer: { top: 0xd9d2c0, sleeve: 0xb9b2a0, leg: 0x6a5a50, robe: 1.25, helm: 'hood', hc: 0xe6e0d0 }, farmer: { top: 0x9a5a3a, sleeve: 0xd8cba8, leg: 0x6a5a44, robe: 1.25, helm: 'hood', hc: 0xc9a860 }, kid: { top: 0x5d7f8c, sleeve: 0xd8cba8, leg: 0x6a5a44, robe: .7 }, mason: { top: 0x8a857a, sleeve: 0xc9bd9c, leg: 0x4f4a42, robe: .7, helm: 'kettle', hc: 0xc9b070 }, trader: { top: 0x6d2f56, sleeve: 0xd0a84a, leg: 0x3e3044, robe: 1.05, cape: 0x3f2a4c, helm: 'hood', hc: 0x6d2f56 }, scout: { top: 0x55503a, sleeve: 0x6a5a40, leg: 0x3a342a, robe: .6, cape: 0x4a4630, helm: 'hood', hc: 0x4a4630, quiver: 1 }, bard: { top: 0xb8402e, sleeve: 0xe0b848, leg: 0x2f5a6a, robe: .6, cape: 0x2f5a6a } }).map(([k, g]) => [k, Object.fromEntries(Object.entries(g).map(([q, v]) => [q, q === 'robe' || q === 'bulk' || q === 'quiver' || typeof v !== 'number' ? v : C(v)]))]));
const DRESS = {
  longbow: { bow: 1.3, top: C(0x7a2f22), helm: 'kettle', hc: C(0x9a9da0), quiver: 1 }, royal: { ...MAIL, bow: 1.38, wood: C(0x5e2418), top: RED, tabard: 1, helm: 'bascinet', hc: IRON, cape: C(0xd0a63a), quiver: 1, robe: .95 },
  hunter: { top: C(0x3d5a2c), helm: 'hood', hc: C(0x34491f), sleeve: C(0x6a5532), leg: C(0x4a3b26), quiver: 1 }, sniper: { bow: 1.12, wood: C(0x3a2416), top: C(0x24381f), helm: 'hood', hc: C(0x1c2c18), sleeve: C(0x4a3b26), cape: C(0x2c4722), quiver: 1 },
  arbalest: { ...MAIL, big: 1.2, edge: C(1.15, 1.2, 1.3), top: C(0x4a4f57), tabard: 1, helm: 'bascinet', hc: IRON }, breaker: { ...FULL, big: 1.38, edge: C(1.35, 1.35, 1.4), top: C(0x33363c), steel: DUSK, helm: 'sallet', hc: DUSK },
  pavise: { ...MAIL, tabard: 1, back: C(0x2d5a86), helm: 'kettle', hc: IRON }, bulwark: { ...COAT, back: C(0xb9c0c6), backBig: 1.12, coat: C(0x1c3a66) },
  spear: { ...MAIL, top: C(0x2f6a5a), helm: 'bascinet', hc: IRON, robe: .8 }, halberd: { ...FULL, top: C(0x1d4a40), steel: IRON, helm: 'sallet', hc: IRON },
  squire: { ...COAT }, knight: { ...FULL, helm: 'armet', hc: BRIGHT, steel: BRIGHT, ostrich: 0, top: C(0x27498f), sh: C(0xe8c25a), big: 1.25, edge: C(1.2, 1.25, 1.35), bulk: 1.05 },
};
/** 從敵將身上拿到的東西：披風、護肩和鐵靴給騎士穿。 */
function spoils(A) { const r = relic(armOf(A)), o = {}, me = A.hero === 'knight'; if (r) o.edge = C(r.hue); if (me && has('plates')) Object.assign(o, { mail: 1, plate: C(LOOT.plates.hue) }); if (me && has('mantle')) o.warcape = C(LOOT.mantle.hue); if (has('quiver')) o.qc = C(LOOT.quiver.hue); if (me && has('boots')) o.boots = C(LOOT.boots.hue); return o; }
/** 同一兵種的人，盾牌、頭盔和甲也不會一模一樣。守軍的頭盔和身甲另外由 equipment.js 決定。 */
function vary(A, o) {
  const r = n => ((A.seed || .37) * 7919 * n) % 1, of = (L, n) => L[r(n) * L.length | 0];
  if (A.mine) { o.board = of((A.tier || 0) > 1 ? ['kite', 'heater', 'heater'] : A.tier ? ['kite', 'heater', 'round'] : ['round', 'kite', 'round'], 21); return; }
  if (A.orc) { if (o.helm === 'scrap') o.helm = of(A.armor ? ['scrapBucket', 'scrap', 'scrapSkull', 'scrapCage'] : ['scrap', 'scrapCage', 'scrapSkull', 'scrapBucket'], 22); o.hide = r(23) > .5; return; }
  o.board = of(['kite', 'round', 'heater'], 21);
  if (A.kind === 'militia' && o.helm === 'kettle') o.helm = of(['kettle', 'nasal', 'kettleRim'], 22); if (A.kind === 'shield') { o.helm = of(['bascinet', 'nasal', 'barbuta', 'kettleRim'], 22); if (r(24) > .5) Object.assign(o, { coat: C(of([0x6a5238, 0x7a2f22, 0x5c4a3a], 25)), weave: 'jack', av: 1 }); }
  if (A.kind === 'knight') { o.helm = of(['visored', 'barbuta', 'great', 'sallet', 'armetM'], 22); o.hc = DUSK.clone().multiplyScalar(1 + r(26) * .4); o.coat = C(of([0x9c211d, 0x3a2a2a, 0x5a3a1c, 0x6a1a3a], 25)); if (r(27) > .6) Object.assign(o, { weave: 'scale', coat: C(0x8f8578) }); }
  if (A.kind === 'militia' && r(28) > .55) Object.assign(o, { coat: C(of([0x8a7048, 0x6f5a40, 0x7a3428], 25)), weave: 'jack' });
}
function look(A) {
  const o = suit(A); if (!A.hero && !A.folk && !A.garb && !A.beast) { o.arm = sideArm(A); o.pole = pole(A); if (o.twin) o.twin = o.arm; vary(A, o); }
  if (miniature && A.mine && !A.folk && !A.hero && !A.merc) {
    o.top = C(({sword:0x1a386e, archer:0x1f5556, xbow:0x423661})[A.kind] || 0x315b91);
    if (!A.tier) o.sleeve = C(0xc0a377);
  }
   if (A.boss) { const c = C(A.boss.flag); return Object.assign(o, { boss: c, cape: c, big: 1.3, bulk: o.bulk * 1.12, sh: A.orc ? WHITE : c }, A.orc ? { helm: 'scrap' } : { helm: 'visored', hc: C(0xd8b04a), mail: 2, plate: C(0x656c76) }); }
  const D = A.mine && !A.hero && !A.folk && DRESS[A.cls]; if (D) { const sh = using('smithy', 'shield') ? o.sh : D.sh || o.sh; Object.assign(o, D, { sh }); } if (!A.mine || A.hero || A.folk || !SAVE.up) return o;
  if (!A.merc && ['archer','sword','xbow'].includes(A.kind)) {
    const kit = equipment(A), of = (L, n) => L[((A.seed || .37) * 7919 * n) % 1 * L.length | 0], plate = ['plate','gothic'].includes(kit.torso);
    const steel = (kit.torso==='gothic' ? BRIGHT : IRON).clone().multiplyScalar(of([1, .9, 1.06, .78], 31)); // 有人擦得亮，有人留著鍛黑
    Object.assign(o, { helm:kit.head, hc:kit.head==='hood'?o.top:steel, steel,
      mt:kit.torso==='mail'||kit.torso==='tabard', tabard:kit.torso==='tabard',
      coat:kit.torso==='coat'?(A.kind==='sword'&&A.cls!=='squire'?C(of([0x993522,0x23479c,0x2f5a3a,0x7a5a34],32)):o.top):null, weave:0, ms:kit.torso==='coat', av:!plate && A.tier>0,
      cuir:plate, gothic:kit.torso==='gothic', arms:kit.arms, legs:kit.legs, milan:kit.style==='milan',
      bulk:1, robe:plate ? .59 : .72 });
    if (kit.style==='jack') Object.assign(o, { mt:0, weave:'jack', coat:C(of(A.kind==='sword'?[0x9a8a64,0x6d7f9a,0x8a5a3a]:[0xa8946a,0x5f7a68,0x7a6a8a],33)) });
    if (kit.style==='scale') Object.assign(o, { weave:'scale', coat:C(of([0xa5abb2,0x8f8578],33)) });
  }
  const { karm = 0, kmail = 0 } = SAVE.up; if (karm) Object.assign(o, { edge: EDGE[karm], big: (o.big || 1) + karm * .1, wood: BOW[karm], bow: o.bow + karm * .05 });
  return Object.assign(o, { mail: Math.max(o.mail || 0, kmail), plate: kmail ? PLATE[kmail] : o.plate });
}
function suit(A) {
  const r = n => ((A.seed || .37) * 7919 * n) % 1, pick = (L, n) => C(L[r(n) * L.length | 0]), hair = pick([0x2a1c12, 0x4a3018, 0x6e4a24, 0x181412, 0x7d7568], 3), o = { skin: C(0xffffff).multiplyScalar(.82 + r(5) * .25), hair, bulk: 1, robe: .55, arm: 'sword', wood: C(0x8a5a2c), bow: 1, sh: C(0x27477c), hc: C(0xb4b7ba) };
  const tier = A.tier || 0, mail = C(0x8a8d91), plate = C(0xaeb3b8);
  if (A.garb) return { ...o, arm: 'axe', helm: null, robe: .7, ...GARB[A.garb] };
  if (A.folk) return { ...o, top: pick([0x7a6242, 0x5f6b46, 0x8c4a34, 0x8a7a58, 0x4f5f6e, 0xa08a5c], 2), sleeve: pick([0xc9bd9c, 0xb8a888, 0xd6ccb4], 3), leg: pick([0x5b4a36, 0x6a5a44, 0x4a4238], 4), helm: A.hat ? 'kettle' : r(6) > .55 ? 'hood' : null, hc: A.hat ? C(0xd8b868) : pick([0x6a5236, 0x54603c, 0x7a3f30], 8), arm: A.forge || A.repair ? 'hammer' : 'axe', robe: r(9) > .5 ? 1.05 : .7 };
  if (A.hero) { const g = A.gear || 0, n = SAVE.heroes ? level(A) : 1, rich = n < TIER[1] ? {} : { mail: Math.max(1, g), plate: PLATE[3], trim: 1 }, all = { ...o, bulk: 1.04, arm: partOf(armOf(A)), quiver: 1, bow: 1.05 + g * .08, wood: relic('bow') ? C(relic('bow').hue) : C([0x8a5a2c, 0xb07a35, 0x5a2a1a, 0xe0b040][g]) };
    if (A.hero === 'knight') return { ...all, top: IVORY, sleeve: C(0xa8895a), leg: C(0x3e3a44), robe: .82, cape: C(miniature ? 0x153d89 : 0x2a4f9e), ...LORD[g], ...rich, lord: g + 1, fur: g > 0 || n >= TIER[0], ...spoils(A) };
    return { ...all, ...PARTY[A.hero], ...g > 0 ? { ...MAIL, limb: 'mail' } : {}, ...g > 1 ? { mail: g - 1, plate: PLATE[g], limb: 'plate', steel: g > 2 ? BRIGHT : IRON } : {}, ...rich, fur: n >= TIER[0], ...spoils(A) }; }
  if (A.mine && !A.hero && (A.merc || using('smithy', 'shield') && A.kind === 'sword' && !A.iron)) { // 傭兵穿赭色皮衣；加固的盾牌釘滿鐵皮
    const L = suit({ ...A, merc: 0, iron: 1 }); if (A.merc) Object.assign(L, { top: C(0x8a4f1e), sleeve: C(0x5a4632), helm: 'kettle', hc: C(0x6d6a64), sh: C(0x8a4f1e) });
    if (A.kind === 'sword' && using('smithy', 'shield')) L.sh = C(0xc3c8cc); return L;
  }
  if (A.mine && !tier) return { ...o, top: C(A.kind === 'sword' ? 0x4c5f7a : 0x5a6a78), sleeve: pick([0xa89878, 0x8f7f60, 0xb8a888], 2), leg: pick([0x5b4a36, 0x6a5a44, 0x4a4238], 4), helm: A.kind === 'sword' ? 'kettle' : r(6) > .5 ? 'hood' : null, hc: A.kind === 'sword' ? C(0x7c7468) : C(0x5a4a34), sh: C(0x7a5a38), quiver: A.kind === 'archer', robe: .55 };
  if (A.mine && tier > 1) return { ...o, top: C(A.kind === 'sword' ? 0x1f3f86 : 0x2c5aa6), sleeve: A.kind === 'archer' ? mail : plate, leg: A.kind === 'archer' ? C(0x4a4238) : mail, ...A.kind === 'sword' ? { ...MAIL, tabard: 1, helm: 'great' } : A.kind === 'xbow' ? { helm: 'bascinet' } : { helm: 'kettle' }, hc: plate, quiver: A.kind === 'archer', bulk: 1.03, robe: .95, wood: C(0xb07a35) };
  if (A.mine) return { ...o, top: C(A.kind === 'sword' ? 0x274b8a : A.kind === 'xbow' ? 0x33598c : 0x3a68a8), sleeve: A.kind === 'sword' ? C(0x85888c) : pick([0xc9bd9c, 0xb8a888, 0xd6ccb4], 2), leg: pick([0x5b4a36, 0x6a5a44, 0x4a4238], 4), helm: A.kind === 'archer' ? (r(6) > .5 ? 'hood' : 'kettle') : A.kind === 'xbow' ? 'kettle' : 'bascinet', ...A.kind === 'sword' ? MAIL : {}, hc: A.kind === 'archer' && r(6) > .5 ? C(0x46505c) : C(0xb4b7ba), quiver: A.kind === 'archer', bulk: 1, robe: A.kind === 'sword' ? .9 : .6 };
  if (A.kind === 'boar') return { ...o, skin: pick([0x3f352e, 0x574436, 0x2f2b2a, 0x6b4f3c], 4) };
  if (A.beast) return { ...o, skin: A.orc ? pick([0x4a443c, 0x35312e, 0x5c4f40, 0x6a665e], 4) : pick([0x6b4a2c, 0x3c3128, 0x84673f], 4) };
  if (A.kind === 'flayed') { const red = pick([0x5a3029, 0x66392c, 0x4c2a25, 0x5c4034], 4), pale = pick([0xa89a80, 0x9a8f7a], 5); // 剝皮者：半身皮肉外露，纏著髒布，兩把鐵鉤
    return { ...o, ...A.orc ? { face: 'gob', skin: r(6) > .5 ? red : pale, foot: pale, bulk: A.build, wrap: 5, spines: 1, trophy: r(7) > .6 } : { bald: 1, bulk: 1, band: C(0x3a1512) }, top: A.orc ? red : C(0xb98a6c), sleeve: A.orc ? r(8) > .5 ? pale : red : C(0xb98a6c), kilt: C(0x2a1a14), leg: A.orc ? red : C(0x33281e), robe: .66, arm: 'hook', twin: 'hook' }; }
  if (A.kind === 'iron') { const face = r(4) * 4 | 0, black = C(0x3a3b42); // 黑鐵衛：全身黑鐵甲，扛長柄重兵器
    return { ...o, ...MAIL, mail: 1, plate: black, cuir: 1, gothic: r(6) > .5, limb: 'plate', steel: black, tabard: 0, ...A.orc ? { face: 'orc' + face, skin: WHITE, foot: C(HIDE[face]), bulk: 1.12, helm: 'scrapMaw', hc: WHITE, trophy: 1, spines: 1 } : { bulk: 1.04, helm: r(7) > .5 ? 'great' : 'barbuta', hc: black, cape: C(0x1c1a1e) }, top: C(0x1a1718), sleeve: black, kilt: C(A.orc ? 0x2a1512 : 0x3a1418), leg: black, robe: .62 }; }
  if (A.kind === 'goblin') { const g = pick([0x6f7340, 0x5a6238, 0x7d6f45, 0x525a44], 4); return { ...o, ...A.orc ? { face: 'gob', skin: g, foot: g, top: r(6) > .5 ? pick([0x4a3524, 0x3a3028, 0x5a2a1c], 3) : g, sleeve: g, bulk: A.build, wrap: r(9) > .5 ? 5 : 6 } : { top: pick([0x5c4a32, 0x4a4438], 3), sleeve: C(0x8f7f60), helm: 'hood', hc: C(0x3c3226), bulk: .92 }, leg: C(0x332a20), robe: .5, arm: A.orc ? 'cleaver' : 'axe', twin: A.orc ? 'cleaver' : 'axe', big: .8 }; }
  if (A.kind === 'drum') { const face = r(4) * 4 | 0; return { ...o, drum: 1, ...A.orc ? { face: 'orc' + face, skin: WHITE, foot: C(HIDE[face]), bulk: A.build, sleeve: C(HIDE[face]), top: C(0x33241c), trophy: 1, spines: 1 } : { top: C(0x7a2a20), sleeve: C(0x9a8a68), helm: 'hood', hc: C(0x4a2018), bulk: 1.08 }, leg: C(0x2f2720), robe: 1.1 }; }
  if (A.kind === 'berserk') { const face = r(4) * 4 | 0, hide = A.orc ? C(HIDE[face]) : C(0xcf9c76).multiplyScalar(.85 + r(5) * .2), red = C(A.orc ? 0x5a1410 : 0xa01a14); // 光著上身，兩把斧頭，頭上綁紅布
    return { ...o, ...A.orc ? { face: 'orc' + face, skin: WHITE, foot: C(HIDE[face]), bulk: A.build, trophy: 1, wrap: 5 } : { hair: pick([0x7a2f14, 0x9a4a1c, 0x2a1c12], 3), bulk: 1.12, cape: C(0x4a3524) }, top: hide, sleeve: hide, kilt: red, band: red, leg: C(0x3c2c20), robe: .62, arm: 'axe', twin: 'axe' }; }
  if (A.kind === 'brute') { const face = r(4) * 4 | 0, hide = C(HIDE[face]); // 比別人高出一截，扛著大錘
    return { ...o, ...A.orc ? { face: 'orc' + face, skin: WHITE, foot: C(HIDE[face]), bulk: A.build, top: hide, sleeve: hide, trophy: 1, spines: 1 } : { bulk: 1.36, top: C(0x6b4a30), sleeve: C(0xb98a66), hair: C(0x1c1512) }, kilt: C(0x4a2a1c), leg: C(0x3a2e24), robe: .8, arm: 'maul', mail: 1, plate: C(0x5c5650) }; }
  if (A.orc) {
    const hunter = A.kind === 'bow', heavy = A.kind === 'knight', guard = A.kind === 'shield';
    const face = r(4)*4 | 0;
    return { ...o, face: 'orc'+face, skin: WHITE, foot: C(HIDE[face]), bulk: A.build,
      helm: heavy || guard || (!hunter && r(6) > .6) ? 'scrap' : null, hc: WHITE,
      sleeve: heavy ? C(0x443a32) : C(HIDE[face]),
      top: heavy ? C(0x2e2825) : hunter ? C(0x453a24) : r(10) > .7 ? C(HIDE[face]) : pick([0x4a1f17,0x35211b,0x4d3320,0x3a3528],3), trophy: r(7) > .55, spines: !hunter && r(11) > .55, wrap: r(12) > .35 ? r(13) > .5 ? 5 : 6 : 0,
      sh: C(0xb0a090), leg: pick([0x2c2420, 0x382d22, 0x24221e], 14), robe: .7 + r(8)*.35,
      quiver: hunter, arm: heavy || r(9) > .42 ? 'cleaver' : 'axe' };
  }
  if (A.kind === 'knight') return { ...o, ...COAT, top: C(0x8e1f1c), coat: C(0x9c211d), bulk: 1.2, sh: C(0xa3261f) };
  if (A.kind === 'shield') return { ...o, top: C(0xa33a2a), sleeve: C(0x77706a), leg: C(0x4c4034), helm: 'bascinet', sh: C(0xa3261f), bulk: 1.08, av: 1 };
  if (A.kind === 'bow') return { ...o, top: C(0x7d5a2c), sleeve: C(0xa99878), leg: C(0x4e4030), helm: r(6) > .5 ? 'hood' : null, hc: C(0x5c4426), quiver: 1 };
  return { ...o, top: pick([0x9a4030, 0x8c5236, 0x7a3428, 0xa06a3c], 8), sleeve: pick([0xb09c78, 0x93805e, 0x7b4a38], 2), leg: pick([0x574430, 0x46392c, 0x6b5a40], 4), helm: r(6) > .6 ? 'kettle' : r(6) > .3 ? null : 'hood', hc: r(6) > .6 ? C(0x8d8f92) : C(0x5a4a34), arm: r(9) > .5 ? 'axe' : 'sword' };
}
