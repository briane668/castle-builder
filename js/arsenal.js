// 士兵和敵人兵器的模型。握把在原點，y 朝兵器尖端；刀劍的刃口在 -x，斧和鉤的刃口在 +z。規則在 weapon.js。
import * as T from '../lib/three.module.min.js';
const STEEL = 0xc3c7ca, DULL = 0x9aa0a4, IRON = 0x767a7d, BRASS = 0xb08a3c, LEATHER = 0x3a2618, OXBLOOD = 0x5a2018, WOOD = 0x7a5533, ASH = 0x94714a, DARKWOOD = 0x49311d;
const { sin, PI } = Math, hash = n => { const q = sin(n * 127.1) * 43758.5; return q - Math.floor(q); };
export const POLISHED = ['swordLong', 'swordEstoc', 'swordBasel', 'maceFlange', 'pick', 'bill', 'poleaxe', 'partisan'];
export function arsenalParts({ merge, at, tint, box, paint }) {
  const C = h => new T.Color(h), P = {};
  /** 照輪廓切出一片，P 是 [x, y]，兩面磨薄。 */
  const plate = (pts, d, color, plane = 'x') => { const s = new T.Shape(); pts.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); const g = new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2); if (plane === 'z') g.rotateY(-PI / 2); return typeof color === 'function' ? paint(g, color) : tint(g, color); };
  const rusty = (a = 0x6b3a22, b = 0x34302e) => (x, y, z) => C(sin(92 * x + 31 * y + 60 * z) > .25 ? a : b);
  const rod = (r0, r1, y0, y1, h, n = 7) => tint(at(new T.CylinderGeometry(r1, r0, y1 - y0, n), 0, (y0 + y1) / 2, 0), h), ball = (r, y, h, sx = 1, sy = 1, sz = 1) => tint(at(new T.SphereGeometry(r, 8, 6).scale(sx, sy, sz), 0, y, 0), h), cone = (r, h, x, y, z, rx, rz, c, n = 5) => tint(at(new T.ConeGeometry(r, h, n), x, y, z, rx, 0, rz), c);
  /** 劍：w0 劍根寬、w1 劍尖前的寬、y1 刃長到哪裡、g 護手長、pom 柄頭。 */
  const sword = ({ w0 = .05, w1 = .032, y1 = .84, g = .2, bend = 0, grip = .16, wrap = LEATHER, guard = BRASS, pom, steel = STEEL, fuller = .6 }) => {
    const y0 = .1, a = w0 / 2, b = w1 / 2, o = [plate([[-a, y0], [-b, y1 - .1], [0, y1], [b, y1 - .1], [a, y0]], .013, steel)];
    if (fuller) o.push(tint(box(w0 * .22, (y1 - y0) * fuller, .017, 0, y0 + (y1 - y0) * fuller / 2, 0), 0x7f878d));
    for (const s of [-1, 1]) o.push(tint(at(box(g / 2, .03, .036), s * g / 4, .095 + bend * .5, 0, 0, 0, s * bend * 6), guard));
    o.push(rod(.015, .016, .085 - grip, .085, wrap), pom(.085 - grip - .02)); return merge(o);
  };
  const wheel = c => y => tint(at(new T.CylinderGeometry(.032, .032, .024, 10), 0, y, 0, PI / 2), c), nut = c => y => ball(.026, y, c), pear = c => y => ball(.024, y, c, 1, 1.5, 1), lobes = c => y => merge([ball(.024, y - .004, c), ...[-1, 1].map(s => tint(at(new T.SphereGeometry(.018, 7, 5), s * .028, y + .004, 0), c))]);
  P.sword = sword({ pom: wheel(BRASS) });
  P.swordBroad = sword({ w0: .066, w1: .05, y1: .76, g: .13, guard: IRON, wrap: OXBLOOD, pom: lobes(IRON), fuller: .8, steel: DULL });
  P.swordLong = sword({ w0: .052, w1: .024, y1: 1.02, g: .27, bend: .02, grip: .25, guard: DULL, wrap: 0x26323f, pom: pear(DULL), fuller: .42, steel: 0xd4d9dd });
  P.swordEstoc = sword({ w0: .03, w1: .016, y1: 1.06, g: .24, bend: .03, grip: .22, guard: BRASS, wrap: OXBLOOD, pom: nut(BRASS), fuller: 0, steel: 0xd4d9dd });
  // 單刃短刀：刀背直、刀尖斜切，沒有護手
  P.swordSeax = merge([plate([[-.024, .07], [-.027, .36], [.014, .5], [.017, .34], [.014, .07]], .014, DULL), rod(.016, .018, -.08, .075, WOOD), tint(box(.045, .02, .032, 0, .07, 0), IRON)]);
  // 五指短劍：米蘭、佛羅倫斯一帶的闊身短劍，劍根有五指寬
  P.swordBasel = merge([plate([[-.048, .08], [-.014, .44], [0, .5], [.014, .44], [.048, .08]], .013, 0xd4d9dd), ...[-.018, 0, .018].map(x => tint(box(.006, .16, .018, x, .19, 0), 0x7f878d)), ...[-1, 1].map(s => tint(at(box(.07, .028, .03), s * .038, .075, 0, 0, 0, -s * .3), BRASS)), rod(.015, .019, -.07, .07, 0xe0d6bd), tint(at(box(.075, .026, .032), 0, -.075, 0), BRASS)]);
  // 闊刃彎刀：越往前越寬，尖端往刀背收
  P.swordFalchion = merge([plate([[-.022, .1], [-.03, .4], [-.06, .62], [-.05, .7], [.022, .78], [.02, .5], [.018, .1]], .014, STEEL), tint(box(.16, .028, .034, 0, .095, 0), IRON), tint(box(.022, .12, .022, -.075, .04, 0), IRON), rod(.015, .016, -.07, .09, LEATHER), ball(.024, -.085, IRON)]);
  const haft = (y1, c = WOOD, r = .017) => rod(r + .002, r, -.12, y1, c), bit = (lo, hi, out, y, d, col) => plate([[0, y - .035], [out * .55, y - lo * .6], [out, y - lo], [out * 1.1, y + (hi - lo) * .3], [out, y + hi], [out * .5, y + hi * .55], [0, y + .035]], d, col, 'z');
  P.axe = merge([haft(.68), bit(.1, .1, .15, .6, .02, STEEL), tint(box(.045, .09, .05, 0, .6, -.005), IRON)]);
  P.axeBeard = merge([haft(.74, ASH), bit(.19, .11, .17, .64, .018, STEEL), tint(box(.045, .08, .06, 0, .64, -.01), IRON), ...[.02, .08].map(y => tint(box(.044, .02, .044, 0, y, 0), OXBLOOD))]);
  const spikes = (y, r, h, c, n = 8) => Array.from({ length: n }, (_, i) => { const a = i * 2.4; return tint(at(new T.ConeGeometry(.012, h, 4), 0, 0, 0, PI / 2).translate(0, 0, r).rotateY(a).translate(0, y + (i % 3) * .055, 0), c); });
  P.maceClub = merge([rod(.017, .024, -.12, .4, DARKWOOD), rod(.026, .05, .38, .66, WOOD), ball(.05, .66, WOOD, 1, .5, 1), tint(at(new T.CylinderGeometry(.049, .043, .03, 9), 0, .5, 0), IRON), tint(at(new T.CylinderGeometry(.053, .05, .03, 9), 0, .63, 0), IRON), ...spikes(.45, .06, .07, DULL, 9)]);
  P.maceFlange = merge([rod(.015, .015, -.12, .52, DULL), rod(.02, .019, -.1, .06, LEATHER), tint(at(new T.CylinderGeometry(.034, .034, .012, 10), 0, .07, 0), DULL), ...[0, 1, 2, 3, 4, 5].map(i => plate([[.01, .48], [.06, .55], [.066, .6], [.05, .66], [.01, .69]], .012, STEEL).rotateY(i * PI / 3)), cone(.018, .07, 0, .72, 0, 0, 0, BRASS, 6), ball(.022, -.13, DULL)]);
  P.pick = merge([haft(.62, ASH, .016), tint(box(.05, .055, .1, 0, .6, .045), STEEL), tint(box(.062, .068, .024, 0, .6, .1), DULL), at(tint(new T.ConeGeometry(.026, .22, 4), STEEL), 0, .585, -.12, -PI / 2 - .22), cone(.018, .13, 0, .71, 0, 0, 0, STEEL, 4), ...[-1, 1].map(s => tint(box(.008, .26, .024, s * .02, .46, 0), IRON))]);
  const shaft = (y1, c = WOOD) => rod(.02, .017, -.7, y1, c, 6);
  P.spear = merge([shaft(1.4), plate([[-.03, 1.42], [-.04, 1.5], [0, 1.72], [.04, 1.5], [.03, 1.42]], .014, DULL), rod(.022, .02, 1.3, 1.44, IRON, 6)]);
  P.partisan = merge([shaft(1.36, 0x6a2c22), plate([[-.03, 1.36], [-.13, 1.44], [-.06, 1.46], [-.045, 1.56], [0, 1.82], [.045, 1.56], [.06, 1.46], [.13, 1.44], [.03, 1.36]], .014, STEEL), rod(.024, .021, 1.26, 1.38, BRASS, 6), rod(.045, .03, 1.16, 1.25, 0xa8342a, 8)]);
  P.winged = merge([shaft(1.38, ASH), plate([[-.026, 1.4], [-.034, 1.52], [0, 1.78], [.034, 1.52], [.026, 1.4]], .014, STEEL), ...[-1, 1].map(s => cone(.018, .13, s * .06, 1.36, 0, 0, -s * 1.35, DULL, 4)), rod(.024, .02, 1.26, 1.42, IRON, 6)]);
  P.fork = merge([shaft(1.36, ASH), tint(box(.18, .022, .022, 0, 1.38, 0), IRON), ...[-1, 0, 1].map(s => cone(.012, .34, s * .08, 1.54, 0, 0, 0, IRON, 4))]);
  P.halberd = merge([shaft(1.36), plate([[0, 1.0], [.1, 1.02], [.23, .95], [.25, 1.12], [.22, 1.3], [.1, 1.22], [0, 1.26]], .02, STEEL, 'z'), plate([[0, 1.1], [-.16, 1.08], [-.2, .99], [-.12, 1.17], [0, 1.2]], .016, DULL, 'z'), cone(.03, .34, 0, 1.52, 0, 0, 0, STEEL, 4), ...[-1, 1].map(s => tint(box(.008, .5, .026, s * .021, .82, 0), IRON))]);
  // 鉤鐮：農具改的長兵器，前面一把鉤，背後一根刺
  P.bill = merge([shaft(1.3, ASH), plate([[-.02, 1.06], [.03, 1.02], [.07, 1.2], [.09, 1.42], [.2, 1.45], [.24, 1.36], [.25, 1.5], [.12, 1.58], [.03, 1.54], [0, 1.76], [-.03, 1.5]], .018, STEEL, 'z'), cone(.018, .2, 0, 1.24, -.1, -PI / 2, 0, DULL, 4), rod(.024, .021, .96, 1.1, IRON, 6)]);
  P.poleaxe = merge([shaft(1.26, 0x5a3a22), bit(.13, .12, .17, 1.16, .02, STEEL), tint(box(.07, .08, .1, 0, 1.16, -.07), DULL), ...[-1, 1].flatMap(s => [-1, 1].map(q => cone(.014, .035, s * .02, 1.16 + q * .022, -.13, -PI / 2, 0, STEEL, 4))), cone(.026, .3, 0, 1.4, 0, 0, 0, STEEL, 4), ...[-1, 1].map(s => tint(box(.008, .56, .028, s * .02, .84, 0), IRON)), tint(at(new T.CylinderGeometry(.045, .045, .012, 10), 0, .3, 0), DULL)]);

  // ---- 獸人的 ----
  const wrap = [0, .06, .12].map(y => tint(at(box(.05, .034, .05), 0, y - .04, 0, 0, y * 5, .12), 0x5b4a34));
  // 鋸齒彎刀：刀背有鉤，刃口崩了好幾處
  P.swordJag = merge([plate([[-.024, .1], [-.04, .24], [-.028, .27], [-.058, .4], [-.044, .43], [-.082, .56], [-.07, .6], [-.1, .8], [-.02, .66], [.03, .7], [.018, .58], [.026, .4], [.022, .1]], .018, rusty(0x7a4a30, 0x4c4a48)), tint(at(box(.17, .035, .04), 0, .09, 0, 0, 0, .14), 0x3b3430), rod(.018, .02, -.1, .09, DARKWOOD), ...wrap]);
  P.axeOrc = merge([rod(.021, .024, -.14, .82, DARKWOOD), plate([[0, .52], [.1, .5], [.2, .4], [.255, .5], [.235, .56], [.27, .64], [.24, .7], [.25, .78], [.17, .88], [.08, .74], [0, .74]], .026, rusty(0x6b3a22, 0x45423f), 'z'), at(tint(new T.ConeGeometry(.028, .15, 4), 0x59544e), 0, .64, -.09, -PI / 2), ...[.5, .74].map(y => tint(box(.055, .03, .055, 0, y, 0), 0x2b201a)), ...wrap]);
  // 大腿骨綁上碎鐵和獠牙
  P.maceBone = merge([rod(.02, .026, -.12, .56, 0xb3a27c), ...[-1, 1].map(s => tint(at(new T.SphereGeometry(.05, 7, 5), s * .034, .62, 0), 0xbfae86)), ...spikes(.42, .045, .11, 0x8b7d5c, 7), paint(at(new T.CylinderGeometry(.038, .036, .09, 7), 0, .46, 0), rusty()), ...wrap]);
  P.hook = merge([rod(.018, .021, -.12, .44, DARKWOOD), plate([[-.02, .4], [.03, .42], [.07, .6], [.17, .7], [.25, .6], [.235, .75], [.13, .83], [.02, .74], [-.02, .58]], .02, rusty(0x70402a, 0x55514d), 'z'), tint(box(.05, .06, .05, 0, .43, 0), 0x2b201a), ...wrap]);
  P.spearOrc = merge([rod(.022, .018, -.7, 1.32, DARKWOOD, 6), plate([[-.02, 1.3], [-.1, 1.34], [-.035, 1.46], [-.075, 1.5], [0, 1.76], [.075, 1.5], [.035, 1.46], [.1, 1.34], [.02, 1.3]], .016, rusty(0x6b3a22, 0x4a4745)), ...[0, 1, 2].map(i => tint(at(box(.016, .2, .01), (i - 1) * .03, 1.14 - hash(i) * .05, .024, 0, 0, (i - 1) * .3), i % 2 ? 0x5e1f18 : 0x3a3024)), tint(box(.05, .07, .05, 0, 1.27, 0), 0x2b201a)]);
  return P;
}
