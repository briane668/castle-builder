// 近看用的精細人體：有肌肉和衣摺的四肢、有五官的臉、有手指的手、有鞋型的靴子。遠處仍用 people.js 的簡單零件。
// 名稱是「f_」加上原零件名，結尾的 _b 是光著皮膚的版本。外形不能比原零件大太多，不然會穿出盔甲；也不能小於 flesh.js 的肌肉。
import * as T from '../lib/three.module.min.js';
import { horrorParts } from './horrors.js';
const { sin, cos, PI, exp, sqrt, abs, max, min, hypot } = Math, C = (h, k = 1) => new T.Color(h).multiplyScalar(k), SKIN = 0xd2a07a;
/** 一圈一圈往上長的曲面，接縫是平滑的。fn(角度, 第幾列) 回傳 [x, y, z, 明暗, 顏色]，角度 0 是正面。 */
function skinOf(nu, rows, fn, front = 0) {
  const P = [], K = [], I = []; rows.forEach((y, r) => { for (let i = 0; i < nu; i++) { const t = i / nu * 2 * PI, a = t - front * sin(t), q = fn(a, y, r); P.push(q[0], q[1], q[2]); const c = C(q[4] ?? 0xffffff, q[3] ?? 1); K.push(c.r, c.g, c.b); } });
  for (let r = 0; r < rows.length - 1; r++) for (let i = 0; i < nu; i++) { const a = r * nu + i, b = r * nu + (i + 1) % nu; I.push(a, b, a + nu, b, b + nu, a + nu); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(K, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
/** 照控制點平滑內插。 */
const curve = P => y => { if (y <= P[0][0]) return P[0][1]; for (let i = 1; i < P.length; i++) if (y <= P[i][0]) { const [a, u] = P[i - 1], [b, v] = P[i], t = (y - a) / (b - a); return u + (v - u) * t * t * (3 - 2 * t); } return P[P.length - 1][1]; };
const range = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n), near = (d, s) => exp(-d * d / (s * s)), step = (a, b, v) => { const t = max(0, min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** 四肢：兩端是半球，彎起來手肘和膝蓋才接得順。len 是這一節的長度，extra(角度, y) 回傳 [鼓起多少, 明暗, 顏色]。 */
function limb(nu, n, len, prof, extra) {
  const R = curve(prof), r0 = R(0), r1 = R(1), caps = [1, .82, .45], ys = [...caps.map(k => -k * r0 / len), ...range(0, 1, n), ...caps.slice().reverse().map(k => 1 + k * r1 / len)];
  return skinOf(nu, ys, (a, y) => { const e = extra(a, max(0, min(1, y))), cap = y < 0 ? sqrt(max(0, 1 - (y * len / r0) ** 2)) : y > 1 ? sqrt(max(0, 1 - ((y - 1) * len / r1) ** 2)) : 1, r = (R(y) + e[0]) * cap; return [sin(a) * r, y, cos(a) * r, e[1], e[2]]; });
}
/** 頭：橢球加上一個個鼓起和凹陷。B 是 [x, y, z, 高度, 範圍]，x 不是 0 就左右各一個，最後多一個 1 代表只有單邊。 */
function skull(nu, nv, [ax, ay, az, cy = 0], B, shape, tone) {
  const all = B.flatMap(b => b[0] && !b[5] ? [b, [-b[0], ...b.slice(1)]] : [b]);
  return skinOf(nu, (Array.isArray(nv) ? nv.slice() : range(.02, PI - .02, nv)).reverse(), (a, th) => {
    let x = sin(th) * sin(a) * ax, y = cos(th) * ay, z = sin(th) * cos(a) * az; const k = shape(y / ay, z / az); x *= k[0]; z *= k[1]; const l = hypot(x, y, z) || 1, n = [x / l, y / l, z / l]; let d = 0, sh = 1; for (const [bx, by, bz, h, s] of all) { const q = near(hypot(x - bx, y - by, z - bz), s); d += h * q; if (h < 0 && s < .018) sh *= 1 - min(.6, -h * 32) * q; }
    x += n[0] * d; y += n[1] * d; z += n[2] * d; const t = tone(x, y, z, a); return [x, y + cy, z, sh * t[0], t[1]];
  }, .62);
}
export function figureParts({ merge, lathe, at, tint, box, paint }) {
  // 脖子跟著頭畫，才會是皮膚的顏色。兩側各一條肌腱
  const neck = (r, hex) => skinOf(18, [-.215, -.19, -.15, -.11, -.075, -.05], (a, y, i) => { const w = r * [r > .06 ? 1.02 : 1.3, 1.08, 1, .98, 1, .9][i], t = near(abs(a > PI ? a - 2 * PI : a) - .75 + (y + .15) * 3, .22); return [sin(a) * (w + t * .004), y, cos(a) * (w * .96 + t * .004) - .008, (y > -.12 ? .66 : .84) + t * .1, hex]; });
  const F = {}, ball = (r, x, y, z, sx = 1, sy = 1, sz = 1, a = 10, b = 7) => at(new T.SphereGeometry(r, a, b).scale(sx, sy, sz), x, y, z), leather = 0x4a3322;
  // ---- 手臂 ---- 袖子有皺褶，手肘內側擠得最多
  const crease = (a, y, at0, s, f = 58) => near(y - at0, s) * sin(y * f + sin(a * 2 + 1) * 1.6);
  F.f_arm = limb(16, 12, .29, [[0, .054], [.2, .059], [.6, .05], [1, .043]], (a, y) => { const q = crease(a, y, .92, .24, 52) + .55 * crease(a, y, .06, .16, 44) + .35 * sin(a * 5 + y * 6); return [q * .0032, .92 + q * .13]; });
  F.f_fore = merge([limb(16, 12, .29, [[0, .045], [.2, .046], [.7, .037], [1, .034]], (a, y) => { const q = crease(a, y, .08, .2, 50) + .8 * crease(a, y, .84, .14, 66), cuff = step(.9, .93, y); return [q * .0028 + cuff * .005, (.92 + q * .13) * (1 - .3 * cuff)]; })]);
  // 光著的手臂：三角肌、二頭肌、三頭肌、前臂的肌腱
  F.f_arm_b = limb(18, 14, .29, [[0, .055], [.18, .06], [.45, .048], [.7, .049], [1, .041]], (a, y) => { const bi = near(y - .62, .22) * max(0, cos(a)) ** 1.5, tri = near(y - .5, .25) * max(0, -cos(a)) ** 1.5, cut = near(y - .36, .06) * (.6 + .4 * cos(a * 2)); return [bi * .011 + tri * .008 - cut * .004, 1 - cut * .3 + bi * .08 - near(y - 1, .12) * max(0, cos(a)) * .22]; });
  F.f_fore_b = limb(18, 14, .29, [[0, .042], [.22, .049], [.6, .039], [1, .032]], (a, y) => { const m = near(y - .25, .22) * (.5 + .5 * cos(a * 2 + 1)), ten = near(y - .85, .16) * cos(a * 6); return [m * .008 + ten * .0018, .97 + m * .07 + ten * .08 - near(y, .1) * max(0, cos(a)) * .2]; });
  // ---- 手 ---- 握拳，四根手指繞著 z 軸，武器的柄就從中間穿過。底色留白，依膚色或手套上色
  const hand = () => merge([paint(ball(1, .017, -.004, 0, .019, .038, .043, 10, 8), () => C(0xffffff, .95)), at(new T.CylinderGeometry(.031, .03, .05, 10, 1, true).scale(.85, 1, 1), .004, -.036, 0),
    ...[-1.5, -.5, .5, 1.5].flatMap((k, i) => [paint(new T.TorusGeometry(.026, .0108 - (i === 3 ? .0016 : 0), 6, 10, 4.1).rotateZ(-.5).translate(-.002, .012, k * .0205), (x, y) => C(0xffffff, x < -.012 && y < .012 ? .62 : .96)), paint(ball(.0118, .02, .026, k * .0205, 1, 1, .9, 7, 5), () => C(0xffffff, 1.04))]),
    paint(at(new T.CapsuleGeometry(.0112, .036, 3, 8), -.021, .012, .04, .5, 0, .35), () => C(0xffffff, .98))]);
  F.f_handL = hand(); F.f_handR = hand().rotateY(PI);
  // ---- 腿 ----
  F.f_thigh = limb(18, 12, .46, [[0, .083], [.18, .087], [.55, .074], [.88, .06], [1, .057]], (a, y) => { const q = .7 * crease(a, y, .1, .16, 48) + crease(a, y, .92, .14, 62) + .3 * sin(a * 4 - y * 5); return [q * .0035 + near(y - .97, .07) * max(0, cos(a)) * .006, .92 + q * .12]; });
  // 小腿：褲管塞進靴筒，靴口翻邊，兩條皮帶
  F.f_shin = limb(20, 26, .46, [[0, .056], [.2, .06], [.6, .049], [.86, .043], [1, .046]], (a, y) => { const boot = step(.3, .33, y), cuff = near(y - .345, .028), strap = max(near(y - .53, .018), near(y - .74, .018)), q = boot ? .8 * crease(a, y, .9, .13, 60) : crease(a, y, .2, .14, 60), calf = near(y - .24, .2) * max(0, -cos(a)); return [calf * .011 + boot * .003 + cuff * .007 + strap * .0035 + q * .0025, (.94 + q * .13) * (1 - .35 * strap) * (y < .3 && y > .24 ? .7 : 1), boot ? leather : undefined]; });
  F.f_foot = merge([skinOf(20, [-.047, -.0465, -.034, -.033, -.02, 0, .018, .036, .052, .07], (a, y, r) => { const t = (y + .047) / .117, u = cos(a), v = sin(a), toe = .182 - .128 * t ** 1.25, heel = -.06 + .012 * t, m = (toe + heel) / 2, half = (toe - heel) / 2, sole = r < 3, w = (.047 - .008 * t) * (1 + .14 * max(0, u) - .1 * max(0, -u)) * (sole ? 1.06 : 1), k = r ? 1 : .01, fold = near(m + u * half - .075, .02) * sin(y * 260); return [v * w * k * (abs(u) > .75 ? .96 : 1), y, m + u * half * k * (sole ? 1.03 : 1) + fold * .002, sole ? .5 : .95 + fold * .16, 0x3c2918]; }), tint(at(box(.094, .013, .02), 0, .012, .048, -.55), 0x241710), tint(at(box(.026, .02, .006), .03, .021, .062, -.55), 0x8d7a48)]);
  // 獸人的光腳：腳背有筋，三根粗腳趾帶爪子
  F.f_claw = merge([skinOf(18, [-.042, -.04, -.02, 0, .025, .05, .065], (a, y, r) => { const t = (y + .042) / .107, front = .125 - .1 * t ** 1.3, back = -.06 + .015 * t, m = (front + back) / 2, half = (front - back) / 2, k = r ? 1 : .01, v = sin(a), u = cos(a); return [v * (.046 - .006 * t) * (1 + .15 * max(0, u)) * k, y + near(v, .3) * max(0, u) * .004, m + u * half * k, .92 + .1 * sin(v * 9) * max(0, u)]; }),
    ...[-1, 0, 1].flatMap(k => [ball(1, k * .036, -.02, .128, .019, .021, .042, 9, 7), tint(at(new T.ConeGeometry(.012, .062, 7), k * .043, -.026, .19, PI / 2 + .3), 0x1a1510)]), ball(1, 0, -.016, -.05, .032, .026, .026, 8, 6), ...[0, 1].map(k => tint(at(new T.TorusGeometry(.046, .009, 5, 12), 0, .042 + k * .017, 0, PI / 2 + .12 * (k ? 1 : -1)), 0x3f3322))]);
  // ---- 身體 ---- y 是骨盆到頸根，長 .5
  const W = curve([[-.06, .13], [.1, .147], [.3, .142], [.5, .156], [.7, .177], [.88, .19], [.965, .164], [1.02, .096], [1.07, .054], [1.2, .049]]), D = curve([[-.06, .095], [.1, .106], [.3, .101], [.5, .112], [.7, .127], [.86, .129], [.965, .096], [1.02, .076], [1.07, .053], [1.2, .049]]), rows = [...range(-.06, .9, 20), .94, .97, 1, 1.03, 1.07, 1.13, 1.2], squash = a => { const c = abs(cos(a)), s = abs(sin(a)); return (c ** 2.5 + s ** 2.5) ** (-1 / 2.5); }; // 比橢圓方一點，胸膛才不像水管
  const trunk = (extra, R = rows) => skinOf(30, R, (a, y) => { const k = min(1, max(0, (1 - y) * 5)), q = 1 + (squash(a) - 1) * .5 * k, e = extra(a, y); return [sin(a) * (W(y) * q + e[0]), y, cos(a) * (D(y) * q + e[0]), e[1], e[2]]; });
  const belt = [skinOf(30, [.066, .07, .12, .17, .174], (a, y, r) => { const k = r === 0 || r === 4 ? -.004 : .001, q = 1 + (squash(a) - 1) * .5; return [sin(a) * (.156 * q + k), y, cos(a) * (.115 * q + k), .85 + .15 * (r === 2), 0x3d2a1a]; }), ...[[.05, .011, 0, .036], [.05, .011, 0, -.036], [.011, .1, .023, 0], [.011, .1, -.023, 0]].map(([w, h, x, y]) => tint(box(w, h, .012, x, .12 + y, .12), 0xb79a55)), tint(at(box(.05, .13, .036), .112, .02, .078, 0, .7), 0x4c3320), tint(at(box(.054, .05, .04), .114, .07, .08, 0, .7), 0x35230f), tint(at(box(.03, .24, .008), -.03, -.03, .119, .03, 0, .12), 0x3d2a1a)];
  F.f_torso = merge([trunk((a, y) => { const f = cos(a), pull = near(y - .24, .1) * sin(y * 85 + sin(a * 3) * 1.5), hang = (1 - near(y - .95, .25)) * sin(a * 9 + sin(y * 9) * 1.4) * step(.95, .7, y), pit = near(y - .66, .16) * near(abs(abs(a > PI ? a - 2 * PI : a) - 1.25), .4), slit = f > .99 && y > .74 && y < .98; return [pull * .0045 + hang * .0032, (.93 + pull * .11 + hang * .1) * (1 - pit * .32) * (slit ? .45 : 1)]; }, rows.slice(0, -3)),
    skinOf(24, [1, 1.03, 1.075, 1.08, 1.04], (a, y, r) => { const k = [.09, .074, .064, .058, .058][r]; return [sin(a) * k, y - max(0, cos(a)) * .035, cos(a) * k * .96 + .003, r > 2 ? .5 : .8]; }), ...belt]);
  // 光著的上身：胸肌、腹肌、肋骨、背脊
  F.f_torso_b = merge([trunk((a, y) => { const x = sin(a) * W(y), f = cos(a) > 0, yy = y * .5, g = (bx, by, s) => near(hypot(abs(x) - bx, yy - by), s); let d = 0, k = 1;
    if (f) { const pec = g(.068, .375, .055), under = near(yy - .325, .012) * near(abs(x) - .065, .05), mid = near(x, .012) * step(.08, .2, yy) * step(.46, .4, yy), abd = near(abs(x) - .03, .026) * step(.3, .26, yy) * step(.07, .1, yy) * (.5 + .5 * cos((yy - .105) * 2 * PI / .062)), rib = near(abs(x) - .115, .03) * near(yy - .27, .06) * sin(yy * 190); d = pec * .013 - under * .006 - mid * .006 + abd * .007 + rib * .002; k = 1 + pec * .06 - under * .42 - mid * .28 + abd * .1 + rib * .1; }
    else { const spine = near(x, .014) * step(.5, .42, yy), blade = g(.085, .37, .045), lat = g(.12, .27, .05), er = near(abs(x) - .035, .02) * step(.3, .15, yy); d = -spine * .009 + blade * .009 + lat * .006 + er * .005; k = 1 - spine * .4 + blade * .08 - near(yy - .315, .012) * near(abs(x) - .085, .035) * .25; }
    return [d + near(yy - .47, .03) * near(abs(x) - .06, .03) * .008, k]; }), ...belt]);
  // 下襬：一褶一褶垂下來，邊緣有滾邊
  const pleat = (nu, extra) => skinOf(nu, [0, .08, .2, .36, .54, .72, .86, .94, .97, 1], (a, y) => { const q = sin(a * 9 + sin(a * 3) * 1.1 + y * 1.2), r = .149 + .086 * y + q * .013 * y; return extra(a, y, q, r); });
  F.f_skirt = pleat(54, (a, y, q, r) => [sin(a) * (r + (y > .95 ? .004 : 0)), y, cos(a) * (r + (y > .95 ? .004 : 0)), (.86 + q * .2 * y) * (y > .93 && y < .96 ? .55 : 1)]);
  F.f_tatters = pleat(66, (a, y, q, r) => { const n = a * 9 / PI, e = .8 + .3 * cos(n * 2.7) + .1 * sin(n * 6.1), yy = y > .5 ? .5 + (y - .5) * 2 * (e - .5) : y; return [sin(a) * (r + .012), yy, cos(a) * (r + .012), (1 - .5 * y) * (.86 + q * .24)]; });
  // ---- 臉 ---- 沒有鬍子
  // 眼睛在頭的正中間，鼻底和嘴往下排，成年人的比例。四張臉：方正、瘦長帶疤、歪鼻樑、年長
  const mix = (a, b, t) => C(a).lerp(C(b), max(0, min(1, t))), line = (x, y, x0, y0, x1, y1, w) => { const dx = x1 - x0, dy = y1 - y0, t = max(0, min(1, ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy))); return near(hypot(x - x0 - dx * t, y - y0 - dy * t), w * (1.15 - t * .5)); };
  const FACE = [{ w: .09, jaw: .008, chin: .017, hollow: .005, nose: 1, bend: 0, brow: 1, age: .45, hair: 0x33231a }, { w: .084, jaw: .003, chin: .02, hollow: .011, nose: 1.12, bend: 0, brow: 1.1, age: .75, scar: 1, hair: 0x2a1e18 }, { w: .093, jaw: .011, chin: .014, hollow: .004, nose: 1.18, bend: .006, brow: 1.3, age: .6, hair: 0x3a281a }, { w: .087, jaw: .005, chin: .016, hollow: .01, nose: 1.1, bend: -.002, brow: 1.05, age: 1.25, hair: 0x5a5048 }];
  const browY = x => .026 + .15*(x-.012) - 11*max(0,x-.032)**2;
  FACE.forEach((q, i) => {
    const N = q.nose, b = q.bend, rows = [.02, .25, .5, .72, .9, 1.04, 1.14, ...range(1.2, 1.96, 23), ...range(1.98, 2.16, 10), ...range(2.19, 2.32, 4), 2.42, 2.54, 2.7, 2.9, PI - .02];
    const sk = skull(56, rows, [q.w, [.126, .131, .123, .129][i], .1], [
      [.031, .01, .094, -.0085, .0155], [.026, .029, .096, .005 * q.brow, .012], [.044, .027, .084, .004 * q.brow, .014], [0, .026, .099, .004, .012], [.076, .042, .045, -.007, .028],
      [b * .3, .013, .1, .012 * N, .0085, 1], [b, .001, .106, .013 * N, .008, 1], [b, -.01, .112, .0165 * N, .008, 1], [b * .8, -.0205, .117, .0205 * N, .0082, 1], [b * .4, -.0305, .12, .0205 * N, .0092, 1], [.0115, -.0335, .1, .0085 * N, .0068], [.0065, -.041, .108, -.005, .0046],
      [.055, -.008, .068, .004, .023], [.049, -.05, .068, -q.hollow * .32, .023], [.061, -.07, .03, q.jaw, .028], [0, -.104, .076, q.chin * .55, .028], [.024, -.1, .068, q.chin * .52, .026], [0, -.082, .088, -.0055, .0085],
      [0, -.057, .094, .0026, .01], [.013, -.0585, .091, .002, .009], [0, -.069, .092, .0034, .009], [.012, -.0685, .089, .002, .009], [.03, -.07, .082, -.0035, .008], [0, -.05, .1, -.0018, .005],
      [.021, -.043, .096, -.0028 * q.age, .006], [.0275, -.054, .089, -.0034 * q.age, .007], [.031, -.0065, .089, .0028 * q.age, .007], [.031, -.0145, .087, -.003 * q.age, .006]], (y, z) => [y < 0 ? 1 - .18 * (-y) ** 1.9 : 1 - .03 * y, y < -.35 && z < 0 ? 1 - .3 * (-y - .35) : 1 + .3 * step(.45, .92, -y)], (x, y, z) => {
      const m = abs(x), F = step(.045, .07, z); let k = 1, c = C(SKIN); const a = q.age;
      c = mix(c, 0xb9705a, F * (.5 * near(hypot(x - b * .5, (y + .029)), .014) + .16 * near(hypot(m - .05, y + .02), .022))); c = mix(c, 0x8a5c4a, F * (.42 + .2 * a) * near(hypot((m - .031) / 1.5, y - .004), .0125)); // 鼻頭泛紅、眼周暗沉
      c = mix(c, 0x9c7a62, .28 * step(-.045, -.085, y) * step(.0, .05, z)); // 下巴比額頭暗
      const lip = y + .062 - m * m * 2.1 + .0006 * cos(x * 150), half = .026; if (m < half + .004 && F) { c = mix(c, 0x9c6351, .75 * step(half + .003, half - .008, m) * step(.0125, .0085, abs(lip) + m * .16)); c = mix(c, 0x35160f, .92 * near(lip, .002) * step(half + .004, half - .002, m)); }
      k -= F * a * (.34 * line(m, y, .0165, -.036, .0335, -.066, .0032) + .26 * line(m, y, .021, -.0125, .043, -.011, .0028)); if (y > .046 && y < .085) k -= F * a * .17 * step(.06, .035, m) * max(0, sin((y - .046 + x * x * 1.5) * 2 * PI / .0125)) ** 3; // 法令紋、眼袋、抬頭紋
      k -= F * (.2 * line(m - b * .5, y, .0125, -.002, .0185, -.036, .004) + .7 * near(hypot(m - .0075, y + .0405), .0036)); // 鼻翼和鼻孔
      k -= F * .3 * a * line(m, y, .004, .024, .0065, .037, .0024); if (m > .047 && m < .068) k -= a * .22 * max(0, cos((y - .009) / (m - .036) * 11)) ** 4 * near(y - .009, .014); // 眉間、魚尾紋
      const eb = y - browY(m), th = .0058 * (1 - .55 * step(.03, .056, m)); if (F && m > .009 && m < .058) c = mix(c, q.hair, .42 * step(th + .002, th - .0016, abs(eb)) * step(.009, .014, m) * (.82 + .18 * sin(x * 2600 + y * 1500))); // 眉毛
      if (q.scar) { const e = line(x, y, .058, -.004, .03, -.06, .0032); c = mix(c, 0xc98a78, e * .9); k += e * .06 - .25 * line(x, y, .0605, -.005, .0325, -.061, .0016); }
      k -= .15 * step(-.097, -.12, y); return [k, c]; });
    // 放寬下顎，減少橢球底部在正面形成的尖角。
    const jaw = sk.attributes.position;
    for (let j=0;j<jaw.count;j++) {
      const y = jaw.getY(j);
      jaw.setY(j,y + .014*step(-.093,-.13,y));
    }
    sk.computeVertexNormals();
    // 眼白與眼皮連成一張曲面，兩端收尖並向眼窩內側退，虹膜朝正前方。
    const surface = new T.Mesh(sk);
    const ray = new T.Raycaster();
    const eye = s => {
      const positions = [], colors = [], indices = [], cols = 26;
      const iris = [0x694322, 0x466478, 0x60452b, 0x68796e][i];
      const bands = [-2.6,-1.6,-1.15,...range(-1,1,10),1.15,1.55,2.6];
      bands.forEach((v,row) => {
        for (let j=0;j<=cols;j++) {
          const u = j*2/cols-1, dx = .016*u, arch = 1-u*u;
          const dy = .001*u + arch*(v>0 ? .0053 : .0043)*v;
          const depth = .093 - dx*.39 + .002*arch - .004*u*u - .006*max(0,abs(v)-1)*arch;
          let col;
          if (abs(v)>=1) {
            col = C(v===1 ? 0x251710 : v===-1 ? 0x86503c : SKIN, v>1 ? .7 : .88);
          } else {
            const d = hypot(dx,dy-.00045);
            col = d<.0034 ? C(0x181113) : d<.0062 ? C(iris,1-v*.55) : d<.007 ? C(0x342620) : C(0xe4d5bf,.75-.28*v-.38*u*u);
            if (hypot(dx*s+.002,dy-.002)<.00125) col=C(0xfff2cd);
          }
          positions.push(s*(.031+dx),.009+dy,depth);
          colors.push(col.r,col.g,col.b);
          if (row && j) {
            const a = row*(cols+1)+j, b = a-cols-1;
            indices.push(...(s>0 ? [b-1,b,a,a,a-1,b-1] : [b-1,a,b,a,b-1,a-1]));
          }
        }
      });
      const g = new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
      g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      g.setIndex(indices); g.computeVertexNormals();
      // 在眉骨上取樣，讓眉尾順著每種臉型往後收。
      const path = range(.012,.058,16).map(x => {
        const y = browY(x);
        ray.set(new T.Vector3(s*x,y,.16),new T.Vector3(0,0,-1));
        return ray.intersectObject(surface,false)[0].point;
      });
      const brow = skinOf(6,path,(angle,p,j) => {
        const t = j/(path.length-1), h = .0046*q.brow*(1-.75*t)*min(1,.25+j*.6)*(.95+.09*cos(j*4));
        return [p.x,p.y+h*sin(angle),p.z+.0015*cos(angle)*s,.85+.45*t,q.hair];
      });
      return [g,brow];
    };
    const ear = s => [skinOf(14, [0, .25, .5, .75, 1], (a, v) => { const w = [.0165, .018, .0145, .009, .001][v * 4], h = [.026, .0275, .023, .015, .001][v * 4], d = [0, .0075, .009, .0035, .002][v * 4], low = sin(a) < 0 ? .8 : 1; return [s * (d + .003), sin(a) * h * low, cos(a) * w * (sin(a) < -.3 ? .8 : 1), [.8, 1, .98, .78, .66][v * 4], 0xc98d70]; }).rotateX(-.16).rotateY(-s * .32).translate(s * (q.w - .003), -.008, -.006)];
    F['f_head' + (i || '')] = merge([neck(.054, SKIN), sk, ...eye(1), ...eye(-1), ...ear(1), ...ear(-1)]);
  });
  // 頭髮：一綹一綹，前短後長
  F.f_hair = skinOf(56, [1, .985, .93, .86, .76, .64, .5, .35, .18, .02], (a, v, r) => { const f = cos(a), edge = f > .2 ? 1.03 + .57 * (1 - f) + .068 * sin(a * 5 + 1) + .028 * sin(a * 12) + .07 * sin(a) : 1.48 - .75 * min(0, f) + .06 * sin(a * 13), th = edge * v, q = sin(a * 17 + sin(th * 5 + a * 3) * 1.6) * .7 + .3 * sin(a * 31), k = 1 + (r ? .02 + .036 * q * min(1, v * 2) : -.06); return [sin(th) * sin(a) * .1 * k, cos(th) * .134 * k, sin(th) * f * .108 * k - .006, .82 + q * .24]; });
  // 兜帽：連著披肩的一整片布，前面留出臉
  { const R = curve([[-.29, .215], [-.2, .165], [-.12, .112], [-.05, .118], [.0, .1]]);
    F.f_hood = merge([skinOf(36, [-.29, -.282, -.25, -.2, -.16, -.12, -.09, -.06], (a, y) => { const f = near(y + .13, .05) * sin(y * 170 + sin(a * 3) * 2), h = step(-.12, -.27, y) * sin(a * 8 + sin(a * 3)), r = R(y) + f * .004 + h * .009; return [sin(a) * r, y - max(0, cos(a)) * .012 * (y > -.1), cos(a) * r * .97 - .01, .88 + f * .14 + h * .1]; }),
      skinOf(36, [.7, .74, .78, .83, .92, 1.05, 1.25, 1.5, 1.8, 2.1, 2.45, 2.8, 3.1], (a, t, r) => { const k = r < 2 ? .93 + r * .04 : 1, f = sin(t * 13 + a * 2) * step(1, 1.4, t), up = max(0, cos(a)); return [sin(t) * sin(a) * (.13 + f * .003) * k, sin(t) * cos(a) * (.142 + up * .012 + f * .003) * k + .006, cos(t) * .148 - .014 + (r < 2 ? .004 : 0) - (t > 2 ? 0 : (1 - up) * .012 * (cos(a) < 0)), (r < 2 ? .6 : .9) + f * .07]; })]); }
  // ---- 劍和斧 ----
  const blade = new T.BufferGeometry(); { const V = [], cr = [[-.024, 0, .5], [-.013, .0065, 1], [-.005, .003, .72], [.005, .003, .72], [.013, .0065, 1], [.024, 0, .5], [.013, -.0065, 1], [.005, -.003, .72], [-.005, -.003, .72], [-.013, -.0065, 1]], ys = [[.14, 1], [.7, .82], [.82, .68], [.905, .02]], K = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 10; j++) { const a = cr[j], b = cr[(j + 1) % 10], [y0, k0] = ys[i], [y1, k1] = ys[i + 1], v = (q, y, k) => [[q[0] * k, y, q[1] * k], q[2]], Q = [v(a, y0, k0), v(b, y0, k0), v(a, y1, k1), v(b, y1, k1)]; for (const n of [0, 2, 1, 1, 2, 3]) { V.push(...Q[n][0]); const c = C(0xc3c7ca, .75 + Q[n][1] * .3); K.push(c.r, c.g, c.b); } } blade.setAttribute('position', new T.Float32BufferAttribute(V, 3)); blade.setAttribute('color', new T.Float32BufferAttribute(K, 3)); blade.computeVertexNormals(); }
  F.f_sword = merge([blade, tint(at(new T.CapsuleGeometry(.0125, .17, 3, 8), 0, .125, 0, 0, 0, PI / 2), 0x6b5524), tint(ball(.019, .1, .125, 0), 0x6b5524), tint(ball(.019, -.1, .125, 0), 0x6b5524), tint(box(.05, .035, .024, 0, .13, 0), 0x57441c), ...range(-.05, .1, 8).map((y, i) => tint(at(new T.CylinderGeometry(.0165, .0165, .017, 8), 0, y, 0, 0, 0, .18), i % 2 ? 0x3a2618 : 0x4b3322)), tint(at(new T.CylinderGeometry(.03, .03, .022, 12), 0, -.085, 0, PI / 2), 0x6b5524)]);
  const head = (() => { const s = new T.Shape(); s.moveTo(-.03, -.045); s.lineTo(.03, -.04); s.quadraticCurveTo(.08, -.06, .135, -.14); s.quadraticCurveTo(.185, -.01, .15, .115); s.quadraticCurveTo(.09, .05, .03, .042); s.lineTo(-.03, .045); const g = new T.ExtrudeGeometry(s, { depth: .026, bevelEnabled: false, curveSegments: 8 }).translate(0, 0, -.013), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * (1 - .9 * step(.05, .145, p.getX(i)))); g.computeVertexNormals(); return paint(g.rotateY(-PI / 2).translate(0, .6, 0), (x, y, z) => C(z > .115 ? 0xcfd3d6 : 0x75777a, .9 + .1 * sin(y * 90 + z * 50))); })();
  F.f_axe = merge([head, paint(skinOf(9, [-.12, -.11, .05, .3, .52, .68, .7], (a, y, r) => { const k = r === 0 || r === 6 ? .008 : .0185 + .002 * sin(y * 9); return [sin(a) * k * .85, y, cos(a) * k + .006 * sin(y * 5)]; }), (x, y, z) => C(0x7a5533, .8 + .2 * sin(x * 420 + z * 380))), ...range(-.07, .09, 6).map((y, i) => tint(at(new T.CylinderGeometry(.0205, .0205, .016, 8).scale(.9, 1, 1), 0, y, .002, .15), i % 2 ? 0x33221a : 0x46301f))]);
  // ---- 獸人和哥布林的臉 ---- 傷疤、牙齒和眼睛沿用 horrors.js，只把臉換成連成一片的皮
  const orc = () => merge([neck(.062), skull(42, 34, [.107, .131, .11, .004], [[0, .054, .1, .013, .028], [.034, .038, .102, .024, .02], [.066, .056, .08, .024, .024], [.05, .013, .1, -.024, .021], [.079, -.03, .066, .024, .028], [0, .002, .112, .016, .02], [.018, -.016, .112, .01, .013], [0, -.062, .102, .012, .045], [.064, -.1, .052, .034, .04], [0, -.112, .07, .034, .038], [.09, .045, .035, -.01, .03], [.05, -.03, .1, -.006, .014], [.03, .09, .06, .006, .03]], y => [y < 0 ? 1 + .06 * -y : 1 - .04 * y, 1], (x, y, z) => [1 - (z > .07 && y > -.01 && y < .06 && abs(x) < .03 ? .2 * (.5 + .5 * sin(y * 330)) : 0) - (z > .05 && y > .06 ? .16 * (.5 + .5 * sin(y * 260 + x * 9)) : 0)])]);
  const gob = () => merge([neck(.045), skull(38, 30, [.128, .118, .118, .016], [[.056, .02, .1, -.016, .024], [.05, .05, .095, .014, .022], [.075, -.02, .08, .012, .025], [0, -.075, .085, .02, .03], [0, .0, .118, .012, .018], [.06, -.08, .03, -.012, .04]], y => [y < 0 ? 1 - .32 * y * y : 1, 1], (x, y, z) => [1 - (z > .05 && y > .06 ? .16 * (.5 + .5 * sin(y * 280)) : 0)])]);
  const H = horrorParts({ merge, lathe, at, tint, box, paint, sculpt: { orc, gob } }); for (const k of ['orc0', 'orc1', 'orc2', 'orc3', 'gob']) F['f_' + k] = H[k];
  return F;
}
/** 哪些零件每個人有兩個，容量要加倍。 */
export const PAIR = /arm|fore|hand|thigh|shin|foot|claw|axe/;
