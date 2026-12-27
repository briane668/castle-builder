// 甲冑的模型，參考真實的鎧甲演進：鎖子甲（約 1100）→ 布面鐵甲配尖嘴面甲（約 1400）→ 哥德式全身板甲（約 1480）→ 帶羽飾的華麗甲。
// 部件的座標和 people.js 相同：y 沿骨頭 0～1，z 是正面，頭盔以頭的中心為原點。
import * as T from '../lib/three.module.min.js';
const { sin, cos, abs, max, min, PI, atan2, hypot, exp } = Math;
export const STEEL_PARTS = ['bascinet', 'visored', 'sallet', 'armet', 'gothic', 'cuirass', 'fauld', 'gpaul', 'rarm', 'rfore', 'rthigh', 'rshin', 'couter', 'poleyn', 'sabaton'], MAIL_PARTS = ['mtorso', 'mskirt', 'mlimb', 'aventail'];

export function armourParts({ merge, lathe, at, tint, box, paint }) {
  const C = h => new T.Color(h), W = C(0xffffff), BRASS = C(0xc79a45), DARK = C(0x14120f), STRAP = 0x8a5230;
  /** 旋轉體，再逐點推拉出稜線和凸起；color 依位置上色。 */
  const form = (P, n, move, color = () => W, a0 = 0, a1 = PI * 2) => {
    const g = new T.LatheGeometry(P.map(([r, y]) => new T.Vector2(r, y)), n, a0, a1), p = g.attributes.position, raw = p.array.slice();
    if (move) for (let i = 0; i < p.count; i++) p.setXYZ(i, ...move(p.getX(i), p.getY(i), p.getZ(i))); g.computeVertexNormals();
    const c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const q = color(raw[i * 3], raw[i * 3 + 1], raw[i * 3 + 2]); c.set([q.r, q.g, q.b], i * 3); } g.setAttribute('color', new T.BufferAttribute(c, 3)); return g;
  };
  const bump = (v, c, w) => exp(-(((v - c) / w) ** 2)), shade = k => W.clone().multiplyScalar(k);
  /** 一片疊一片的甲片：半徑像屋瓦一樣一階一階。 */
  const lames = (y0, y1, r0, r1, n, step = .008) => { const L = []; for (let i = 0; i < n; i++) { const a = y0 + (y1 - y0) * i / n, b = y0 + (y1 - y0) * (i + 1) / n, r = r0 + (r1 - r0) * i / n, q = r0 + (r1 - r0) * (i + 1) / n; L.push([r, a], [q + step, b]); } return L; };
  /** 鎖環：把環的座標記在頂點上，圖案由著色器畫。最下緣剪成鋸齒。 */
  const mail = (P, n, turns, rows, dag = 0, squash = 1, face = 0) => {
    const low = dag < 0 ? max(...P.map(p => p[1])) : min(...P.map(p => p[1])); let g = new T.LatheGeometry(P.map(([r, y]) => new T.Vector2(r, y)), n); const p = g.attributes.position, uv = g.attributes.uv, k = P.length, rg = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) { const col = i / k | 0, y = p.getY(i); rg.set([uv.getX(i) * turns, y * rows], i * 2); if (dag && abs(y - low) < 1e-6 && col % 2) p.setY(i, y + dag); }
    if (face) for (let i = 0; i < p.count; i++) if (p.getZ(i) > .035 && p.getY(i) > -.112) p.setY(i, -.112); // 露出臉
    g.scale(1, 1, squash); g.computeVertexNormals(); g.setAttribute('rg', new T.BufferAttribute(rg, 2)); g.setAttribute('color', new T.BufferAttribute(new Float32Array(p.count * 3).fill(1), 3)); return g.toNonIndexed();
  };

  // ---- 頭盔：盔頂一律是圓的，作者不喜歡尖頂 ----
  const skull = (peak, back) => form([[.128, -.1], [.13, .0], [.127, .06], [.115, .105], [.09, .143], [.05, .17], [.001, peak]], 16, (x, y, z) => [x, y - (z > .03 && y < .02 ? -.1 * min(1, (z - .03) / .04) : 0), z * (z < 0 ? 1.08 : .97) - (y > .1 ? (y - .1) * back : 0)]);
  const rim = (r, y, h, sq = 1) => tint(at(new T.CylinderGeometry(r, r, h, 16, 1, true), 0, y, 0).scale(1, 1, sq), 0xc79a45);
  const faceAt = (a, y, snout) => { const r = .14 + snout * bump(y, -.035, .06) * max(0, cos(a)) ** 6; return [sin(a) * .137, y, cos(a) * r]; };
  /** 面甲：中線往前凸，一條細縫看路，下半面打滿透氣孔。 */
  const visor = (snout, holes) => {
    const g = form([[.1, -.155], [.134, -.13], [.14, -.09], [.14, -.05], [.14, -.02], [.14, .02], [.139, .05], [.134, .078]], 18, (x, y, z) => { const q = faceAt(atan2(x, z), y, snout), r = hypot(x, z) / .14; return [q[0] * r, y, q[2] * r]; }, (x, y) => y < -.125 || y > .07 ? BRASS : W, -1.5, 3), L = [g];
    for (const s of [-1, 1]) { const q = faceAt(s * .42, .035, snout); L.push(tint(at(box(.1, .013, .02), 0, 0, 0, 0, s * .42, 0).translate(q[0], .035, q[2] - .003), 0x100e0c)); L.push(tint(at(new T.CylinderGeometry(.02, .02, .02, 8), s * .14, .045, .012, 0, 0, PI / 2), 0xc79a45)); }
    for (let i = 0; i < holes; i++) { const s = i % 2 ? 1 : -1, k = i >> 1, a = s * (.16 + (k % 3) * .17), y = -.005 - (k / 3 | 0) * .03, q = faceAt(a, y, snout); L.push(tint(at(new T.CircleGeometry(.0068, 5), 0, 0, 0, 0, a * .8, 0).translate(q[0] * 1.02, y, q[2] + .005), 0x100e0c)); }
    return merge(L);
  };
  const bascinet = merge([skull(.18, .12), rim(.1315, .066, .014, 1.02)]);
  const visored = merge([skull(.18, .12), visor(.075, 24)]);
  // 薩萊盔：後緣拖出長尾，前面一條窄縫，下巴另有一片護喉
  const sallet = merge([
    form([[.146, -.085], [.139, -.05], [.137, .0], [.137, .035], [.13, .08], [.105, .13], [.06, .165], [.001, .178]], 20, (x, y, z) => { const low = max(0, min(1, (.02 - y) / .1)), b = max(0, -z / .14); return [x * (1 - .1 * low * b), y - low * b * b * .06 + bump(x, 0, .012) * (y > .04 ? .008 : 0), z - low * b * b * .14 + (z > 0 ? low * .03 * (z / .14) ** 2 : 0)]; }, (x, y, z) => z > .06 && y > .02 && y < .04 ? shade(.8) : W),
    tint(box(.17, .013, .03, 0, .02, .133), 0x0c0a09), ...[-1, 1].flatMap(s => [tint(at(new T.SphereGeometry(.009, 6, 4), s * .132, .03, .04), 0xc79a45), tint(at(new T.SphereGeometry(.009, 6, 4), s * .125, .03, -.06), 0xc79a45)]),
    form([[.17, -.23], [.12, -.19], [.112, -.13], [.124, -.06], [.12, -.045]], 14, (x, y, z) => [x, y, z + bump(x, 0, .03) * .028], undefined, -1.7, 3.4)
  ]);
  // 閉面盔：尖面甲開兩道橫縫，冠上有稜，後頸插羽飾
  // 閉面盔。眼縫和通氣孔沿面甲弧度分布，左右以鉸釘固定。
  const closeVisor = (a,y) => {
    const r = .145 - .018*(y/.12)**2;
    return [r*sin(a),y,r*cos(a)+.058*max(0,cos(a))**5*bump(y,-.026,.065)];
  };
  const armet = merge([
    form([[.093,-.126],[.126,-.065],[.135,.025],[.124,.082],[.095,.122],[.05,.144],[.001,.15]],24,
      (x,y,z)=>[x,y+.012*bump(x,0,.012)*max(0,y/.15),z*1.04]),
    form([[.13,-.111],[.14,-.073],[.145,-.026],[.145,.012],[.142,.027],[.14,.046],[.133,.069]],24,
      (x,y,z)=>closeVisor(atan2(x,z),y), (x,y)=>y<-.1?BRASS:W,-1.42,2.84),
    ...[-1,1].flatMap(s=>[
      tint(at(new T.CylinderGeometry(.02,.02,.02,10),s*.14,.026,0,0,0,PI/2),0xc79a45),
      tint(form([[1,.014],[1,.029]],12,(x,y,z)=>{
        const [u,v,w]=closeVisor(atan2(x,z),y); return [u,v,w+.003];
      },()=>W,s>0?.022:-.89,.868),0x080b10),
      ...Array.from({length:9},(_,i)=>{
        const a=s*(.19+.164*(i%3)), y=-.022-.021*Math.floor(i/3);
        return tint(at(new T.SphereGeometry(.0068,6,4),...closeVisor(a,y)),0x101316);
      })
    ])
  ]);
  /** 鴕鳥羽：一根根往上翹、向後彎下來。 */
  const feather = (x0, len, h, hue, k) => { const c = C(hue), n = 20, P = Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [.001 + .042 * sin(PI * min(1, t * .85 + .12)) ** .7 * (i % 2 ? 1 : .8), t]; }); return form(P, 6, (x, t, z) => { const a = t * 3.1, y = .14 + h * sin(a) + (t > .7 ? (t - .7) * -.1 : 0), q = -.1 - len * (1 - cos(a)) / 2; return [x0 * (.15 + t * 1.5) + x, y + z * .45 * sin(a), q + z * .45 * cos(a)]; }, (x, t) => c.clone().multiplyScalar(.72 + .4 * sin(PI * t) + ((t * n + k) % 2 < 1 ? .07 : -.07)), 0, PI * 2); };
  const ostrich = merge([[-.05, .3, .22, 0x2a4f9e, 0], [.05, .3, .22, 0x2a4f9e, 1], [0, .37, .27, 0xd9848c, 0], [-.085, .24, .15, 0xf0dcb4, 1], [.085, .24, .15, 0xd9848c, 0]].map(q => feather(...q)));

  // ---- 身體 ----
  const FACE = (x, z) => max(0, z / max(.001, hypot(x, z)));
  /** 胸甲：中線一道稜，胸前扇形放射的凹槽，腰部另一片往上疊成尖角。 */
  // 胸甲中央折脊，下胸覆板向中央挑起，護頸在頭盔下緣收口。
  const cuirass = merge([
    form([[.158,-.04],[.159,.21],[.176,.38],[.198,.57],[.207,.71],[.199,.82],[.163,.94],[.112,1.02]],24,
      (x,y,z)=>[x,y,z*.86+FACE(x,z)*(.024*bump(y,.63,.28)+.021*bump(x,0,.025))]),
    form([[.167,.035],[.17,.18],[.18,.33],[.196,.46],[.198,.475]],24,
      (x,y,z)=>[x,y+.16*FACE(x,z)*bump(x,0,.081)*y/.475,z*.88+FACE(x,z)*(.019+.041*bump(x,0,.035))],
      (x,y)=>y>.47?shade(.46):W),
    form(lames(.89,1.22,.158,.096,3,.012),20,(x,y,z)=>[x,y,z*.92],(x,y)=>y>1.2?BRASS:shade(.83)),
    tint(at(new T.CylinderGeometry(.174,.175,.066,18),0,.09,0).scale(1,1,.94),0x51331c),
    tint(box(.052,.066,.024,0,.09,.208),0xc79a45)
  ]);
  // 王城胸甲。沿胸弧壓出扇形脊紋，腰側往肩窩展開。
  const gothic = cuirass.clone(), gp = gothic.attributes.position;
  for (let i=0;i<gp.count;i++) {
    const x=gp.getX(i), y=gp.getY(i), z=gp.getZ(i);
    if (z<.07 || y<.22 || y>.94) continue;
    const wave=cos(atan2(x,z)*16);
    gp.setZ(i,z+.017*wave*bump(y,.62,.27));
  }
  const gn = gothic.attributes.normal;
  for (let i=0;i<gp.count;i++) {
    const x=gp.getX(i), y=gp.getY(i), z=gp.getZ(i);
    if (z>.07 && y>.22 && y<.94) gn.setX(i,gn.getX(i)+.55*sin(atan2(x,z)*16)*bump(y,.62,.27));
  }
  gothic.normalizeNormals();
  // 四層腰甲向下覆住胯部，腿裙在中間留出跨步空間。
  const fauld = merge([
    form(lames(-.18,.59,.172,.229,4,.013),20,(x,y,z)=>[x,y,z*.91],(x,y)=>shade(.68+.42*((y+.18)/.1925%1))),
    ...[-1,1].flatMap(s=>[
      form(lames(.32,1.29,.232,.25,5,.009),10,(x,y,z)=>[x,y-.13*(atan2(x,z)-s*.54)**2,z*.98],
        (x,y)=>y>1.28?BRASS:W,s>0?.065:-1.12,1.055),
      ...[1,2,3,4].map(i=>{
        const y=.32+.194*i, r=.242+.0036*i;
        return form([[r,y-.026],[r,y]],10,(x,v,z)=>[x,v-.13*(atan2(x,z)-s*.54)**2,z*.98],()=>DARK,s>0?.065:-1.12,1.055);
      }),
      ...[.27,.81].flatMap(a=>[
        tint(at(box(.019,.3,.018),s*.248*sin(a),.4,.248*cos(a),0,s*a),0x50301a),
        tint(at(new T.SphereGeometry(.01,6,4),s*.26*sin(a),.47,.26*cos(a)),0xd4ae62)
      ])
    ])
  ]);
  /** 護肩：層層甲片，腋下前方一枚放射紋圓盤。 */
  const gpaul = merge([1, -1].flatMap(s => [form([[.001, .125], [.055, .112], [.088, .07], [.1, .04], [.096, .038], [.104, 0], [.099, -.002], [.107, -.045], [.101, -.047], [.108, -.09]], 14, (x, y, z) => { const c = cos(-s * .32), q = sin(-s * .32), Y = y * 2.65; return [s * .204 + x * c - y * q, .77 + x * q + Y * c, z * 1.38]; }, (x, y) => y < -.08 ? BRASS : y===.038 || y===-.002 || y===-.047 ? shade(.34) : W),
    at(form([[.001, .018], [.03, .014], [.06, .008], [.062, 0]], 24, (x, y, z) => { const k = 1 + .1 * cos(atan2(x, z) * 8); return [x * k, y + .007 * cos(atan2(x, z) * 8), z * k]; }), s * .15, .72, .175, PI / 2, s * .3, 0), tint(at(new T.SphereGeometry(.013, 6, 5), s * .155, .72, .195), 0xc79a45)]));
  // 布面鐵甲：絨布底下鉚著鐵片，看得到一排排銅鉚釘和前襟皮帶
  const rivets = []; for (let r = 0; r < 6; r++) for (let i = 0; i < 14; i++) { const a = (i + (r % 2) / 2) / 14 * PI * 2, y = .14 + r * .125, R = [.168, .172, .18, .19, .196, .19][r]; rivets.push(tint(at(new T.OctahedronGeometry(.0085), sin(a) * R, y, cos(a) * R * .8), 0xd9b25c)); }
  const coatFar = form([[.163, .02], [.166, .1], [.17, .2], [.177, .36], [.188, .56], [.195, .7], [.188, .82], [.14, .95]], 16, (x, y, z) => [x, y, z * .8 + FACE(x, z) * .02 * bump(y, .6, .2)], (x, y, z) => shade(.86 + .16 * sin(x * 90 + y * 9) * sin(y * 31 + z * 40))), coat = merge([coatFar, ...rivets, ...[.26, .46, .66].flatMap(y => [tint(box(.11, .03, .014, .005, y, .15 + bump(y, .6, .2) * .02), STRAP), tint(box(.018, .034, .02, .05, y, .152 + bump(y, .6, .2) * .02), 0xd9b25c)]), tint(at(new T.CylinderGeometry(.175, .175, .05, 16), 0, .11, 0).scale(1, 1, .83), 0x9a7440)]);

  // ---- 四肢 ----
  const rarm = form([[.05, .06], ...lames(.1, .55, .078, .066, 4), [.06, .6], [.058, .88], [.05, .9]], 10, null, (x, y) => y > .1 && y < .55 ? shade(.72 + .45 * (((y - .1) / .1125) % 1)) : W);
  const rfore = merge([form([[.05, .02], [.06, .12], [.06, .3], [.05, .56], [.047, .7], [.052, .72], [.075, .62], [.078, .6], [.05, .8], [.052, .86]], 12, (x, y, z) => [x, y, z], (x, y) => y < .625 && y > .595 ? BRASS : W), ...[0, 1, 2].map(i => at(new T.SphereGeometry(1, 8, 5).scale(.05 - i * .005, .055, .044), 0, .94 + i * .085, .004))]);
  const rthigh = form([[.07, .02], [.094, .06], [.093, .3], [.082, .6], [.071, .84], [.062, .87]], 12, (x, y, z) => [x, y, z + bump(x, 0, .02) * (z > 0 ? .012 : 0)], (x, y) => y < .1 ? BRASS : W);
  const rshin = form([[.055, .06], [.064, .1], [.071, .26], [.068, .42], [.054, .7], [.05, .86], [.06, 1]], 12, (x, y, z) => [x, y, z * (z < 0 ? 1.15 : 1) + bump(x, 0, .016) * (z > 0 ? .012 : 0)], (x, y) => y > .97 ? BRASS : W);
  const fan = (r, n) => form([[.001, .012], [r * .55, .014], [r, .002], [r * .96, -.004]], 14, (x, y, z) => { const a = atan2(x, z), k = .78 + .24 * abs(cos(a * n / 2)); return [x * k, y + .008 * cos(a * n), z * k]; });
  const couter = merge([at(new T.SphereGeometry(.068, 9, 7).scale(1, 1.15, 1), 0, 0, 0), at(new T.ConeGeometry(.034, .06, 7), -0, -.01, .085, PI / 2), at(fan(.088, 4), 0, .005, .072, PI / 2)]);
  const poleyn = merge([at(new T.SphereGeometry(.073, 10, 7).scale(1, 1.1, 1.05), 0, 0, .012), tint(at(new T.TorusGeometry(.069, .007, 4, 12), 0, -.055, .006, PI / 2), 0xc79a45), tint(at(new T.TorusGeometry(.069, .007, 4, 12), 0, .055, .006, PI / 2), 0xc79a45), ...[-1, 1].map(s => at(fan(.062, 4), s * .076, 0, -.006, 0, 0, -s * PI / 2))]);
  /** 尖頭鐵靴：甲片往前收成長尖。 */
  const sabaton = at(form([...lames(-.09, .13, .052, .047, 5, .006), [.03, .2], [.012, .27], [.001, .32]], 10, (x, y, z) => [x, y, z * .82]), 0, -.006, .02, PI / 2);

  return {
    bascinet, visored, sallet, armet, ostrich, gothic, cuirass, fauld, gpaul, coat, coatFar, rarm, rfore, rthigh, rshin, couter, poleyn, sabaton,
    aventail: mail([[.215, -.265], [.2, -.2], [.15, -.15], [.124, -.1], [.126, .01]], 24, 44, 62, .035, 1, 1), mtorso: mail([[.158, -.03], [.156, .1], [.16, .3], [.187, .66], [.196, .84], [.13, .98]], 16, 52, 40, 0, .76), mskirt: mail([[.158, 0], [.21, .5], [.245, 1]], 24, 56, 30, -.09), mlimb: mail([[.05, 0], [.062, .1], [.056, .6], [.048, .94]], 10, 20, 26),
  };
}
/** 鎖環的圖案。拉遠時收成平均的灰，才不會閃爍。 */
export function mailMaterial(env) {
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .55, side: T.DoubleSide, envMap: env, envMapIntensity: 1 });
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 rg; varying vec2 vRg;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRg = rg;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vRg;').replace('#include <color_fragment>', `#include <color_fragment>
      { vec2 q = vRg; float row = floor(q.y); q.x += .5 * mod(row, 2.); vec2 f = fract(q) - .5; f.y *= .85; float d = length(f), r = smoothstep(.5, .42, d) * smoothstep(.17, .27, d), w = max(fwidth(vRg.x), fwidth(vRg.y));
        diffuseColor.rgb *= mix(mix(.22, 1.15 + f.y * .7, r), .68, smoothstep(.35, .95, w)); }`);
  };
  return m;
}
/** 讓鋼鐵有東西可以反射：一張程式算出來的天空和地面。 */
export function skyEnv() {
  const w = 128, h = 64, d = new Uint8Array(w * h * 4), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = y / (h - 1), a = x / w * PI * 2, sun = exp(-(((v - .72) / .09) ** 2) - (((1 - cos(a - 2.4)) / .09) ** 2)) + .6 * exp(-(((v - .62) / .12) ** 2) - (((1 - cos(a + .9)) / .05) ** 2)); let c = v < .47 ? mix([38, 33, 24], [70, 66, 48], v / .47) : v < .53 ? [58, 62, 52] : mix([176, 190, 204], [58, 84, 122], (v - .53) / .47); c = mix(c, [255, 250, 236], min(1, sun)); d.set([...c, 255], (y * w + x) * 4); }
  const t = new T.DataTexture(d, w, h); t.mapping = T.EquirectangularReflectionMapping; t.colorSpace = T.SRGBColorSpace; t.magFilter = t.minFilter = T.LinearFilter; t.needsUpdate = true; return t;
}
