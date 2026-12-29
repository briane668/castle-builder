// 敵人的樣子：獸人的臉和身上的零碎、哥布林、座狼、戰鼓。髒汙和血跡由 flesh.js 的材質另外加上。
import * as T from '../lib/three.module.min.js';
/** 四種膚色：灰綠、屍灰、病黃、暗綠。 */
export const HIDE = [0x4d5638, 0x55534a, 0x625a3c, 0x38452f];
const { sin, cos, PI, abs } = Math, hash = (x, y = 0, z = 0) => { const q = sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5; return q - Math.floor(q); };
/** sculpt 給的話，臉用 figure.js 雕好的一整片皮，不用小零件拼。 */
export function horrorParts({ merge, lathe, at, tint, box, paint, sculpt }) {
  const C = (h, k = 1) => new T.Color(h).multiplyScalar(k), P = {}, ball = (r, x, y, z, sx = 1, sy = 1, sz = 1, a = 9, b = 7) => at(new T.SphereGeometry(r, a, b).scale(sx, sy, sz), x, y, z), cone = (r, h, x, y, z, rx = 0, rz = 0, n = 5) => at(new T.ConeGeometry(r, h, n), x, y, z, rx, 0, rz);
  const BONE = 0xb9a77c, OLD = 0x7d6c46, HOLE = 0x070505, EYE = new T.Color(4.1, .66, .045);
  // 皮膚：深淺不均，摺縫發黑，幾塊潰爛的地方
  const hide = c => g => paint(g, (x, y, z) => { const n = sin(x * 71 + y * 43) * sin(z * 67 - y * 29), q = hash(Math.round(x * 38), Math.round(y * 38), Math.round(z * 38)); return q > .93 ? C(0x5c2a22) : C(c, .72 + .26 * n + q * .24); });
  const carved = (g, c) => { if (g.index) g = g.toNonIndexed(); const k = g.attributes.color.array.slice(), o = hide(c)(g), a = o.attributes.color.array; for (let i = 0; i < a.length; i++) a[i] *= k[i]; return o; };
  const eye = (x, y, z, r = .012) => paint(ball(r, x, y, z, 1.25, .8, 1, 6, 4), () => EYE);
  /** 獸人的臉：眼窩深陷、下顎突出、一口爛牙。每張臉的傷不一樣。 */
  HIDE.forEach((c, i) => {
    const skin = hide(c), L = [...sculpt ? [carved(sculpt.orc(), c)] : [skin(ball(.116, 0, .012, -.006, .98, 1.14, 1)), skin(box(.2, .034, .07, 0, .052, .082)), skin(at(box(.186, .082, .15), 0, -.092, .06, .16)), skin(ball(.034, .078, -.03, .07)), skin(ball(.034, -.078, -.03, .07)), skin(at(box(.05, .062, .05), 0, -.002, .112, .3))], tint(box(.012, .014, .01, .012, -.022, .138), HOLE), tint(box(.012, .014, .01, -.012, -.022, .138), HOLE), tint(box(.156, .042, .03, 0, -.062, .122), 0x1a0605)];
    for (const s of [-1, 1]) {
      const blind = i === 3 && s > 0; L.push(tint(ball(sculpt ? .025 : .031, s * .05, .02, sculpt ? .09 : .088, 1.15, .8, .7), HOLE)); if (blind) for (const k of [-1, 0, 1]) L.push(tint(at(box(.006, .05, .008), .05 + k * .016, .02, .114, 0, 0, .3), 0x8c7a5a)); else L.push(eye(s * .048, .017, .106));
      L.push(skin(at(new T.ConeGeometry(.042, s > 0 && i % 2 ? .1 : .19, 4), s * .15, .02, -.03, -.5, 0, -s * 1.12)), ...sculpt ? [] : [skin(at(box(.1, .03, .05), s * .052, .046, .1, 0, 0, s * .42))]);
      L.push(tint(cone(.019, i === 1 && s > 0 ? .04 : .123, s * .066, -.04, .142, .1, s * .22, 6), BONE)); // 獠牙，有的斷了
    }
    for (let k = 0; k < 9; k++) { const x = (k - 4) * .0165, up = k % 2, h = .022 + hash(k, i) * .026; if (hash(k * 3, i + 5) > .18) L.push(tint(cone(.0075, h, x, up ? -.05 : -.074, .139, up ? PI : 0, (hash(k, i + 2) - .5) * .7, 4), [BONE, OLD, 0x4d3c22][k % 3])); }
    L.push(tint(at(box(.011, .15, .012), [-.05, .04, .062, -.03][i], .02, .113, -.1, 0, [.5, -.4, .2, -.7][i]), 0x5e1a14)); for (const k of [-1, 0, 1]) L.push(tint(at(box(.036, .005, .01), [-.05, .04, .062, -.03][i] + k * .012, .03 + k * .035, .117, 0, 0, .3), 0x14100c)); // 縫起來的刀疤
    if (i === 0) for (const k of [-1, 0, 1]) L.push(tint(at(new T.TorusGeometry(.014, .004, 4, 8), .03 + k * .001, -.105 - abs(k) * .008, .14), 0x3a3128), tint(cone(.02, .16, k * .035, .13, -.05, -.7, k * .3), 0x16120e));
    if (i === 1) L.push(tint(at(new T.CylinderGeometry(.008, .008, .13, 5), 0, -.03, .132, 0, 0, PI / 2), BONE)); // 穿過鼻子的骨頭
    if (i === 2) for (const x of [-.06, -.02, .02, .06]) L.push(tint(at(box(.02, .1, .008), x, .075, .1 - abs(x) * .25, -.35), 0xa9a38c)); // 骨灰抹的手印
    if (i === 3) for (let k = 0; k < 7; k++) L.push(tint(cone(.013, .2, (k - 3) * .03, -.02, -.115, PI - .25, (k - 3) * .12, 4), 0x120f0c)); // 糾結的長髮
    P['orc' + i] = merge(L);
  });
  // 哥布林：耳朵比臉寬，尖鼻、針一樣的牙。底色留白，依個體上色
  { const skin = hide(0xffffff), L = [...sculpt ? [carved(sculpt.gob(), 0xffffff)] : [skin(ball(.125, 0, .02, -.01, 1.08, .95, 1)), skin(at(box(.13, .05, .1), 0, -.075, .06, .2)), skin(box(.19, .026, .05, 0, .07, .09))], skin(at(new T.ConeGeometry(.032, .17, 5), 0, -.012, .165, 1.75)), tint(box(.15, .036, .03, 0, -.055, .105), 0x180505)];
    for (const s of [-1, 1]) { L.push(tint(ball(.036, s * .056, .035, .09), HOLE), eye(s * .056, .033, .114, .02), skin(at(new T.ConeGeometry(.055, .3, 4).scale(1, 1, .4), s * .235, .05, -.03, -.25, 0, -s * 1.3))); }
    for (let k = 0; k < 10; k++) L.push(tint(cone(.006, .034 + hash(k) * .014, (k - 4.5) * .0145, k % 2 ? -.045 : -.066, .122, k % 2 ? PI : 0, 0, 4), OLD)); P.gob = merge(L); }
  // 腰上和胸前掛的戰利品
  const skull = (x, y, z, k = 1) => [tint(ball(.044 * k, x, y, z, .92, 1.05, 1, 8, 6), 0xa39570), tint(box(.045 * k, .03 * k, .04 * k, x, y - .043 * k, z + .012 * k), 0x8f8160), tint(ball(.013 * k, x + .017 * k, y - .002, z + .037 * k, 1, 1, .6, 5, 4), HOLE), tint(ball(.013 * k, x - .017 * k, y - .002, z + .037 * k, 1, 1, .6, 5, 4), HOLE)];
  P.trophy = merge([...skull(.1, .06, .13, 1.05), ...skull(-.02, .0, .155, .9), ...skull(-.125, .1, .11), ...[-3, -2, -1, 0, 1, 2, 3].map(k => tint(at(new T.ConeGeometry(.012, .1, 4), k * .034, .74 - (3 - abs(k)) * .022, .135 - abs(k) * .006, PI, 0, k * .1), k % 2 ? BONE : 0x5e1f18)), tint(at(new T.TorusGeometry(.125, .007, 4, 12, PI), 0, .8, .06, .5, 0, PI), 0x1c140d)]);
  // 刺穿皮肉、固定在背上的骨刺
  P.spines = merge([-2, -1, 0, 1, 2].map(k => tint(cone(.022, .26 - abs(k) * .05, k * .062, .84 - abs(k) * .05, -.17, -.95, -k * .22), k % 2 ? OLD : BONE)));
  // 纏在手臂上的髒布條
  P.wrap = merge([0, 1, 2, 3, 4].map(k => paint(at(new T.CylinderGeometry(.056 - k * .003, .058 - k * .003, .13, 8, 1, true), 0, .2 + k * .13, 0, .16 * (k % 2 ? 1 : -1), 0, .12), (x, y, z) => hash(Math.round(x * 60), Math.round(y * 9), k) > .7 ? C(0x4a1712) : C(0x6e6247, .75 + hash(x, y, z) * .3))).concat([tint(at(box(.02, .32, .012), .045, .98, 0, 0, 0, .3), 0x5b5039)]));
  // ---- 座狼 ---- 身體 y 從骨盆到頸，z 是背脊
  const fur = (g, k = 1) => paint(g, (x, y, z) => { const q = hash(Math.round(x * 30), Math.round(y * 14), Math.round(z * 30)); return q > .87 ? C(0xb77f70, .8) : C(0xffffff, (.45 + .4 * q + .15 * sin(y * 40 + x * 30)) * k); });
  const body = lathe([[.001, -.14], [.09, -.11], [.135, 0], [.118, .2], [.112, .38], [.16, .6], [.178, .82], [.135, 1], [.085, 1.1], [.001, 1.12]], 12); body.scale(.86, 1, 1.05);
  P.wmane = merge(Array.from({ length: 17 }, (_, i) => fur(cone(.03 + .012 * sin(i), .13 + .09 * (i / 16) + hash(i) * .05, (hash(i, 3) - .5) * .06, i / 16 * 1.02, .15 + .03 * (i / 16), .85, (hash(i, 7) - .5) * .5, 4), .5)));
  P.wbody = merge([paint(body, (x, y, z) => { const rib = y > .44 && y < .86 && abs(x) > .06 && z < .1 && sin(y * 78) > .25, q = hash(Math.round(x * 22), Math.round(y * 12), Math.round(z * 22)); return rib ? C(0x3a302a) : q > .88 ? C(0xa86a5c) : C(0xffffff, .5 + .42 * q); })]);
  P.wneck = merge([fur(new T.CylinderGeometry(.085, .125, 1.1, 9).translate(0, .45, 0)), ...Array.from({ length: 14 }, (_, i) => fur(cone(.035, .2, .1 * cos(i * 2.4), .1 + i % 4 * .2, .1 * sin(i * 2.4), -sin(i * 2.4) * -2.2, -cos(i * 2.4) * 2.2, 4), .55))]);
  // 頭：y 朝前，z 朝上，嘴張開
  { const L = [fur(ball(.098, 0, 0, 0, 1, 1.12, .95)), fur(at(new T.CylinderGeometry(.042, .075, .2, 7), 0, .16, .008), .85), fur(at(new T.CylinderGeometry(.028, .05, .19, 6), 0, .13, -.085, -.42), .7), tint(ball(.024, 0, .262, .022, 1.1, .8, .8, 6, 5), HOLE), tint(at(box(.07, .17, .03), 0, .135, -.042, -.2), 0x4a0d0a), tint(at(box(.04, .15, .012), 0, .16, -.062, -.35), 0x8a2f2a)];
    for (const s of [-1, 1]) { L.push(tint(ball(.026, s * .056, .07, .045, 1, 1, .8, 6, 5), HOLE), eye(s * .062, .083, .05, .013), fur(at(new T.ConeGeometry(.036, .13, 4), s * .064, -.05, .1, 1.1, 0, -s * .3), .6)); for (let k = 0; k < 5; k++) L.push(tint(cone(k === 4 ? .011 : .007, k === 4 ? .062 : .032, s * (.05 - k * .006), .1 + k * .034, -.03, -PI / 2, 0, 4), BONE), tint(cone(.007, .03, s * (.038 - k * .004), .09 + k * .03, -.068 - k * .013, PI / 2 - .4, 0, 4), OLD)); }
    L.push(tint(at(box(.01, .15, .01), .035, .08, .083, .3, 0, .35), 0x5e1a14)); P.whead = merge(L); }
  // ---- 戰豬 ---- 粗壯的身子，背上一排硬鬃，頭上綁鐵板，四根獠牙
  { const b = lathe([[.001, -.2], [.12, -.16], [.185, 0], [.2, .25], [.215, .5], [.235, .75], [.2, .95], [.13, 1.08], [.001, 1.12]], 12); b.scale(.95, 1, 1.12); P.bbody = merge([paint(b, (x, y, z) => { const q = hash(Math.round(x * 24), Math.round(y * 14), Math.round(z * 24)); return q > .9 ? C(0xa0625a) : C(0xffffff, .5 + .4 * q); }), ...[.12, .5].flatMap(y => [tint(at(new T.TorusGeometry(.222, .016, 4, 14).scale(.95, 1.14, 1), 0, y + .12, 0, PI / 2), 0x2f2119)]), ...[-1, 1].flatMap(s => [0, 1, 2].map(i => paint(at(box(.016, .2, .2), s * (.2 + i * .006), .16 + i * .2, .02 + i * .02, 0, 0, -s * .06), (x, y, z) => hash(Math.round(y * 40), Math.round(z * 40)) > .6 ? C(0x5e3420) : C(0x37302d)))) ]);
    P.bmane = merge(Array.from({ length: 22 }, (_, i) => fur(cone(.028, .16 + .1 * (i / 21), (hash(i, 3) - .5) * .09, i / 21 * 1.08, .23 + .02 * (i / 21), .75, (hash(i, 7) - .5) * .7, 4), .35)));
    P.bneck = merge([fur(new T.CylinderGeometry(.13, .2, 1.1, 9).translate(0, .45, 0)), ...Array.from({ length: 14 }, (_, i) => fur(cone(.04, .2, .15 * cos(i * 2.4), .1 + i % 4 * .2, .15 * sin(i * 2.4), sin(i * 2.4) * 2.2, -cos(i * 2.4) * 2.2, 4), .4))]);
    const L = [fur(ball(.135, 0, 0, 0, 1, 1.1, 1)), fur(at(new T.CylinderGeometry(.07, .115, .26, 9), 0, .18, -.02), .85), tint(ball(.07, 0, .31, -.02, 1, .35, .95, 9, 6), 0x8a5a50), ...[-1, 1].map(s => tint(ball(.017, s * .028, .33, -.015, 1, .6, 1.3, 5, 4), HOLE)), fur(at(new T.CylinderGeometry(.04, .07, .2, 7), 0, .14, -.115, -.2), .6),
      paint(at(box(.17, .3, .02), 0, .1, .118, .16), (x, y) => hash(Math.round(x * 30), Math.round(y * 30)) > .6 ? C(0x6a3a22) : C(0x3d3835)), ...[-1, 0, 1].map(k => tint(cone(.022, .12, k * .055, .1 + (k ? 0 : .06), .185, PI / 2, 0, 5), 0x7a7068)), ...[[-.07, 0], [.07, 0], [-.07, .2], [.07, .2]].map(([x, y]) => tint(ball(.012, x, y, .135 - y * .15, 1, 1, 1, 5, 4), 0x9a8a70))];
    for (const s of [-1, 1]) L.push(tint(ball(.024, s * .098, .09, .05, 1, 1, .9, 6, 5), HOLE), eye(s * .108, .1, .055, .013), fur(at(new T.ConeGeometry(.05, .16, 4).scale(1, 1, .5), s * .125, -.06, .08, .9, 0, -s * .9), .55), tint(at(new T.TorusGeometry(.085, .017, 5, 8, 2), s * .075, .25, .0, 0, s * PI / 2 - .1 * s, -.3), BONE), tint(cone(.013, .07, s * .055, .24, .045, 0, -s * .5), OLD));
    P.bhead = merge(L); }
  P.wup = fur(lathe([[.001, -.06], [.075, .02], [.082, .25], [.05, .85], [.043, 1.02], [.001, 1.05]], 8)); P.wlow = merge([fur(lathe([[.001, -.03], [.045, .02], [.034, .4], [.027, .86], [.035, .98], [.001, 1.02]], 7), .8), fur(ball(.05, 0, 1, .03, 1, .5, 1.35, 7, 5), .6), ...[-1, 0, 1].map(k => tint(at(new T.ConeGeometry(.01, .07, 4), k * .026, 1.03, .105, PI / 2 + .3), 0x1a1510))]);
  P.wtail = merge([fur(lathe([[.001, 0], [.03, .05], [.045, .4], [.02, .85], [.001, 1]], 6), .6), ...[0, 1, 2, 3, 4].map(i => fur(cone(.025, .2, .02 * (i % 2 ? 1 : -1), .3 + i * .15, 0, .3, i % 2 ? .4 : -.4, 4), .5))]);
  P.wcollar = merge([tint(at(new T.TorusGeometry(.125, .02, 5, 12), 0, .4, 0, PI / 2), 0x3a3330), ...Array.from({ length: 8 }, (_, i) => tint(cone(.016, .09, .16 * cos(i * PI / 4), .4, .16 * sin(i * PI / 4), sin(i * PI / 4) * PI / 2, -cos(i * PI / 4) * PI / 2, 4), 0x7d7468))]);
  // ---- 戰鼓 ---- y 朝上，鼓面在上，掛在肚子前
  const drum = [paint(new T.CylinderGeometry(.23, .19, .34, 14, 1, true), (x, y, z) => C(0x4a1f16, .7 + .5 * hash(Math.round(x * 20), 0, Math.round(z * 20)))), paint(at(new T.CylinderGeometry(.232, .232, .012, 14), 0, .17, 0), (x, y, z) => hash(Math.round(x * 14), 1, Math.round(z * 14)) > .74 ? C(0x5a1a14) : C(0xa88f68)), tint(at(new T.TorusGeometry(.232, .016, 5, 14), 0, .165, 0, PI / 2), 0x2b1f16)];
  for (let i = 0; i < 7; i++) { const a = i * PI * 2 / 7; drum.push(tint(at(box(.01, .33, .01), .225 * sin(a), 0, .225 * cos(a), 0, 0, .25), OLD)); } P.wardrum = merge(drum); P.dskulls = merge([...skull(0, -.02, .23, 1.3), ...skull(.16, -.03, .16), ...skull(-.16, -.03, .16)]);
  // 光腳：趾爪張開，裹著髒布
  P.claw = merge([hide(0xffffff)(at(box(.085, .06, .17), 0, -.012, .05, .12)), ...[-1, 0, 1].flatMap(k => [hide(0xffffff)(at(box(.03, .034, .09), k * .034, -.026, .15, 0, k * .22)), tint(cone(.013, .06, k * .042, -.03, .215, PI / 2 + .25, 0, 4), 0x1a1510)]), tint(at(new T.CylinderGeometry(.05, .056, .06, 7), 0, .04, 0), 0x3f3322)]);
  P.stick = merge([tint(at(new T.CylinderGeometry(.013, .016, .42, 6), 0, .14, 0), BONE), tint(ball(.036, 0, .36, 0, 1, 1, 1, 6, 5), OLD)]);
  return P;
}
/** 這些零件三個方向同尺度，簡化時要特別處理。 */
export const HEADS = ['gob', 'whead', 'bhead', 'wardrum', 'dskulls', 'stick', 'claw'];
