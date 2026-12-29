// 多樣的頭盔、身甲和盾牌：義大利（米蘭）一系的巴布塔、沙萊特、阿爾梅特，各式鐵帽，襯墊甲和鱗甲，以及獸人拼湊的頭盔。
// 座標和 armour.js 相同；誰戴哪一頂在 equipment.js，盔頂一律是圓的。
import * as T from '../lib/three.module.min.js';
const { sin, cos, abs, max, min, PI, atan2, hypot, exp } = Math;
export const HELM_STEEL = ['barbuta', 'barbutaG', 'celata', 'salletUp', 'armetM', 'nasal', 'cerv', 'kettleRim', 'milan', 'mpaul', 'scale'];
/** 中文名字，圖鑑和提示用。 */
export const HELM_NAME = { hood: '布兜帽', cerv: '鐵便帽', nasal: '護鼻盔', kettle: '鐵帽', kettleRim: '鉚釘鐵帽', bascinet: '圓盔', visored: '尖嘴面甲盔', celata: '義式沙萊特', barbuta: '巴布塔', barbutaG: '鑲金巴布塔', sallet: '長尾薩萊盔', salletUp: '掀面薩萊盔', armet: '閉面盔', armetM: '米蘭式阿爾梅特' };
export function helmParts({ merge, at, tint, box, paint }) {
  const C = h => new T.Color(h), W = C(0xffffff), BRASS = C(0xc79a45), P = {}, bump = (v, c, w) => exp(-(((v - c) / w) ** 2)), shade = k => W.clone().multiplyScalar(k);
  const form = (P, n, move, color = () => W, a0 = 0, a1 = PI * 2) => {
    const g = new T.LatheGeometry(P.map(([r, y]) => new T.Vector2(r, y)), n, a0, a1), p = g.attributes.position, raw = p.array.slice();
    if (move) for (let i = 0; i < p.count; i++) p.setXYZ(i, ...move(p.getX(i), p.getY(i), p.getZ(i))); g.computeVertexNormals();
    const c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const q = color(raw[i * 3], raw[i * 3 + 1], raw[i * 3 + 2]); c.set([q.r, q.g, q.b], i * 3); } g.setAttribute('color', new T.BufferAttribute(c, 3)); return g;
  };
  const rivet = (a, y, r, h = 0xc79a45, s = .0085) => tint(at(new T.SphereGeometry(s, 6, 4), sin(a) * r, y, cos(a) * r), h), around = (n, y, r, h, off = 0) => Array.from({ length: n }, (_, i) => rivet((i + off) / n * PI * 2, y, r, h));
  /** 繞著臉的一段邊條，從角度 a 到 b，高度由 y(角度) 決定。 */
  const trim = (a, b, y, r, h, col, n = 8) => form([[1, 0], [1, 1]], n, (x, v, z) => { const t = atan2(x, z), q = r(t); return [sin(t) * q, y(t) + v * h, cos(t) * q]; }, () => col, a, b - a);
  const keel = (x, y) => bump(x, 0, .014) * max(0, y / .16) * .008;

  // ---- 巴布塔：米蘭最有名的頭盔，一整片鋼打到脖子，臉前只開一個 T 字 ----
  const barb = gold => {
    const R = .137, edge = gold ? BRASS : shade(.62), skin = (x, y, z) => [x, y + keel(x, y), z * (z < 0 ? 1.1 : 1) - (z < 0 ? .03 * max(0, -y / .18) : 0)], L = [
      form([[.136, .046], [.133, .08], [.117, .117], [.088, .146], [.048, .165], [.001, .17]], 24, skin),
      form([[.137, -.012], [.1375, .018], [.136, .046]], 20, skin, undefined, .68, PI * 2 - 1.36),
      form([[.146, -.2], [.134, -.165], [.131, -.12], [.134, -.06], [.137, -.012]], 24, skin, undefined, .17, PI * 2 - .34)];
    for (const s of [-1, 1]) { // T 字開口的邊
      L.push(trim(s > 0 ? .17 : -.68, s > 0 ? .68 : -.17, () => -.02, () => R + .003, .011, edge, 6), trim(s > 0 ? .02 : -.7, s > 0 ? .7 : -.02, () => .042, () => R + .003, .011, edge, 6));
      L.push(tint(at(box(.009, .18, .012), 0, 0, 0, 0, s * .17, 0).translate(sin(s * .17) * R, -.108, cos(s * .17) * (R + .001)), gold ? 0xc79a45 : 0x8d9297), tint(at(box(.009, .066, .012), 0, 0, 0, 0, s * .69, 0).translate(sin(s * .69) * R, .016, cos(s * .69) * R), gold ? 0xc79a45 : 0x8d9297));
    }
    L.push(tint(at(new T.ConeGeometry(.016, .05, 4), 0, .024, R - .002, PI), gold ? 0xc79a45 : 0xb9bec3)); // 眉心往下的一小片護鼻
    L.push(...around(12, -.186, .1455, gold ? 0xe0b450 : 0x8d8f92, .5).filter((_, i) => i > 0 && i < 11).map(g => g.translate(0, 0, -.012)));
    if (gold) L.push(tint(at(new T.TorusGeometry(.022, .006, 5, 10), .138, .03, -.01, 0, PI / 2), 0xe0b450), tint(at(new T.TorusGeometry(.022, .006, 5, 10), -.138, .03, -.01, 0, PI / 2), 0xe0b450));
    return merge(L);
  };
  P.barbuta = barb(0); P.barbutaG = barb(1);
  // ---- 義式沙萊特：臉全露出來，後緣往外翹成短尾 ----
  { const tail = (x, y, z) => { const low = max(0, min(1, (.0 - y) / .12)), b = max(0, -z / .137); return [x, y + keel(x, y), z * 1.05 - low * b * .075]; };
    P.celata = merge([form([[.137, .036], [.133, .08], [.116, .118], [.086, .148], [.046, .167], [.001, .172]], 24, tail), form([[.147, -.13], [.137, -.095], [.135, -.04], [.137, .036]], 22, tail, undefined, .82, PI * 2 - 1.64),
      trim(-.86, .86, () => .032, () => .14, .014, BRASS, 12), ...[-1, 1].map(s => tint(at(box(.011, .165, .014), 0, 0, 0, 0, s * .82, 0).translate(sin(s * .82) * .138, -.047, cos(s * .82) * .14), 0xc79a45)), ...around(14, .05, .1385, 0xd9b25c)]); }
  // ---- 掀面薩萊盔：面甲推到額頭上，看得到臉 ----
  { const tail = (x, y, z) => { const low = max(0, min(1, (.03 - y) / .11)), b = max(0, -z / .137); return [x * (1 - .08 * low * b), y - low * b * b * .05, z * 1.04 - low * b * b * .13]; };
    P.salletUp = merge([form([[.138, .03], [.131, .08], [.106, .13], [.06, .163], [.001, .175]], 24, tail), form([[.147, -.085], [.139, -.045], [.138, .03]], 18, tail, undefined, 1.0, PI * 2 - 2),
      form([[.139, .05], [.151, .085], [.149, .125], [.13, .16]], 16, (x, y, z) => [x * 1.02, y, z + .012 + bump(x, 0, .02) * .012], (x, y) => y < .06 || y > .155 ? shade(.55) : W, -1.15, 2.3),
      tint(at(box(.17, .011, .02), 0, .105, .156, -.12), 0x0c0a09), ...[-1, 1].map(s => tint(at(new T.CylinderGeometry(.018, .018, .02, 9), s * .142, .06, .03, 0, 0, PI / 2), 0xc79a45)), trim(-1.05, 1.05, () => .026, () => .1405, .01, shade(.6), 10)]); }
  // ---- 米蘭式阿爾梅特：圓頂、麻雀嘴一樣突出的面甲、一條眼縫、後頸一片圓盤 ----
  { const beak = (a, y) => { const u = max(0, cos(a)), t = max(0, 1 - abs(y + .018) / .085), r = .139 + .075 * u ** 5 * t; return [sin(a) * .1395, y, cos(a) * r]; };
    P.armetM = merge([form([[.129, .03], [.133, .056], [.126, .092], [.1, .13], [.056, .156], [.001, .164]], 24, (x, y, z) => [x, y + keel(x, y) * 1.5, z * 1.05]),
      form([[.12, -.2], [.104, -.17], [.112, -.13], [.13, -.07], [.133, .03]], 24, (x, y, z) => [x, y, z * 1.04 + (z > 0 ? .012 : 0)], (x, y) => y < -.19 ? BRASS : W),
      form([[1, -.1], [1, -.07], [1, -.045], [1, -.018], [1, .012], [1, .036]], 24, (x, y, z) => beak(atan2(x, z), y), (x, y) => y > .03 || y < -.09 ? shade(.72) : W, -1.3, 2.6),
      form([[.136, .058], [.14, .07], [.138, .1], [.124, .118]], 18, (x, y, z) => [x, y, z * 1.06], (x, y) => y < .06 ? BRASS : W, -1.2, 2.4), trim(-1.0, 1.0, () => .038, () => .139, .02, C(0x0b0908), 12),
      ...[-1, 1].flatMap(s => [tint(at(new T.CylinderGeometry(.023, .023, .018, 10), s * .14, .036, .0, 0, 0, PI / 2), 0xc79a45), ...[0, 1, 2].map(i => tint(at(box(.02, .005, .01), 0, 0, 0, 0, s * .5, 0).translate(...beak(s * .5, -.03 - i * .017)), 0x14100e))]),
      tint(at(new T.CylinderGeometry(.008, .008, .05, 6), 0, -.075, -.152, PI / 2), 0x8d9297), paint(at(new T.CylinderGeometry(.052, .052, .008, 14), 0, -.075, -.178, PI / 2), (x, y) => hypot(x, y + .075) < .02 ? BRASS : W)]); }
  // ---- 鐵便帽、護鼻盔、鉚釘鐵帽 ----
  P.cerv = merge([form([[.128, .02], [.126, .06], [.108, .108], [.075, .137], [.036, .15], [.001, .153]], 18, null, (x, y) => y < .03 ? shade(.55) : W)]);
  P.nasal = merge([form([[.132, .02], [.131, .055], [.114, .11], [.08, .146], [.04, .163], [.001, .168]], 20), tint(at(new T.CylinderGeometry(.1345, .1345, .026, 20, 1, true), 0, .034, 0), 0x8a6a3a), tint(at(box(.026, .11, .014), 0, -.012, .134, -.04), 0x9aa0a4), ...[0, 1].map(i => tint(at(new T.TorusGeometry(.134, .007, 4, 18, PI), 0, .03, 0, 0, i * PI / 2), 0x8a6a3a)), ...around(12, .034, .136, 0xd0b070)]);
  P.kettleRim = merge([form([[.128, .035], [.126, .075], [.108, .125], [.07, .156], [.03, .168], [.001, .17]], 20, (x, y, z) => [x, y + keel(x, y) * .7, z]), form([[.225, .002], [.222, .012], [.17, .036], [.128, .046]], 22, (x, y, z) => [x, y - .012 * abs(x) / .2, z * 1.06], (x, y) => y < .013 && y > .001 ? shade(.6) : W), tint(at(new T.CylinderGeometry(.1305, .1315, .02, 20, 1, true), 0, .055, 0), 0x6e6258), ...around(12, .055, .133, 0xb9a070), ...[-1, 1].map(s => tint(at(box(.012, .13, .02), s * .112, -.04, .03, .12), 0x4a3020))]);

  // ---- 獸人的頭盔：撿來的鐵桶、鐵籠和野獸的頭骨 ----
  const rust = g => paint(g, (x, y, z) => C(sin(92 * x + 31 * y + 60 * z) > .32 ? 0x6b3a22 : 0x2f2b2a)), spike = (r, h, x, y, z, rx, rz, c) => tint(at(new T.ConeGeometry(r, h, 5), x, y, z, rx, 0, rz), c);
  P.scrapBucket = merge([rust(new T.CylinderGeometry(.145, .158, .25, 9).translate(0, .015, 0)), tint(box(.23, .024, .02, 0, .02, .138), 0x050404), ...[-1, 0, 1].map(i => tint(box(.013, .06, .02, i * .04, -.05, .142), 0x050404)), tint(at(new T.TorusGeometry(.157, .01, 4, 9), 0, -.1, 0, PI / 2), 0x4a3a30), ...[0, 1, 2, 3, 4, 5].map(i => spike(.012, .075, sin(i * 1.05) * .165, .1, cos(i * 1.05) * .165, cos(i * 1.05) * 1.4, -sin(i * 1.05) * 1.4, 0x827568)), tint(at(box(.05, .15, .012), .07, .05, .13, 0, .45, .3), 0x5a4a40)]);
  P.scrapCage = merge([rust(at(new T.SphereGeometry(.152, 10, 6, 0, 6.29, 0, 1.6), 0, .03, 0)), rust(at(new T.TorusGeometry(.15, .012, 4, 14), 0, .035, 0, PI / 2)), ...[-2, -1, 0, 1, 2].map(i => tint(at(box(.013, .19, .013), sin(i * .3) * .17, -.055, cos(i * .3) * .17, 0, i * .3), 0x4c4540)), tint(at(new T.TorusGeometry(.172, .009, 4, 12, 1.5), 0, -.14, 0, PI / 2, 0, 0).rotateY(-.82), 0x4c4540), ...[-1, 0, 1].map(i => spike(.02, .13 - abs(i) * .03, i * .06, .19 - abs(i) * .02, -.01, -.1, -i * .45, 0x6d6358))]);
  { const BONE = 0xb5a47c, OLD = 0x85734c, bone = g => paint(g, (x, y, z) => C(sin(70 * x + 45 * y + 38 * z) > .55 ? OLD : BONE));
    P.scrapSkull = merge([bone(at(new T.SphereGeometry(.155, 10, 7, 0, 6.29, 0, 1.75).scale(1, .95, 1.08), 0, .035, -.005)), bone(at(box(.12, .055, .14), 0, .06, .16, .22)), ...[-1, 1].flatMap(s => [tint(at(new T.SphereGeometry(.03, 7, 5).scale(1, .8, .6), s * .062, .085, .135), 0x080605), bone(at(new T.ConeGeometry(.032, .2, 6), s * .175, .1, -.02, 0, 0, -s * 1.25)), spike(.022, .17, s * .275, .17, -.02, 0, -s * .25, 0x6b5c3e), spike(.012, .07, s * .045, .015, .215, PI, 0, BONE)]), ...[-1, 1].map(s => tint(box(.013, .012, .01, s * .02, .075, .232), 0x080605))]); }

  // 黑鐵衛的盔：壓低的黑鐵罩，嘴的地方焊了一排鐵牙，兩支角往前彎
  P.scrapMaw = merge([paint(form([[.15, -.12], [.158, -.02], [.15, .07], [.118, .135], [.066, .168], [.001, .178]], 14, (x, y, z) => [x, y, z * 1.08]), (x, y, z) => C(sin(80 * x + 50 * y) > .75 ? 0x5a3524 : 0x23242a)), tint(at(box(.1, .022, .03), .062, .028, .15, 0, .35, .28), 0xff5a1a), tint(at(box(.1, .022, .03), -.062, .028, .15, 0, -.35, -.28), 0xff5a1a), tint(at(box(.036, .2, .02), 0, .06, .168, -.2), 0x3a3b42), tint(at(new T.CylinderGeometry(.152, .13, .09, 12, 1, false, -1.3, 2.6), 0, -.135, .02), 0x2b2c32),
    ...[-3, -2, -1, 0, 1, 2, 3].flatMap(i => { const a = i * .24; return [tint(at(new T.ConeGeometry(.014, .07, 4), sin(a) * .166, -.055, .012 + cos(a) * .166, PI), 0x8f8d8a), tint(at(new T.ConeGeometry(.014, .06, 4), sin(a + .12) * .162, -.085, .016 + cos(a + .12) * .162), 0x77746f)]; }), ...[-1, 1].flatMap(s => [[0, .036, .17, .1, 0, -1.35], [1, .028, .275, .15, .03, -.75], [2, .018, .32, .235, .085, .1]].map(([k, q, x, y, z, a]) => tint(at(k < 2 ? new T.CylinderGeometry(q * .78, q, .13, 7) : new T.ConeGeometry(q, .13, 7), s * x, y, z, k * .35, 0, s * a), [0x3b3128, 0x54473a, 0x8a7a5c][k])))]);
  // ---- 身甲 ----
  const FACE = (x, z) => max(0, z / max(.001, hypot(x, z)));
  // 襯墊甲：一條條直縫的厚布，前襟綁帶
  P.jack = merge([form([[.164, -.08], [.158, .04], [.153, .16], [.16, .34], [.177, .56], [.186, .72], [.176, .85], [.13, .97], [.085, 1.05]], 40, (x, y, z) => { const k = 1 + .022 * cos(atan2(x, z) * 20); return [x * k, y, z * k * .8]; }, (x, y, z) => { const c = cos(atan2(x, z) * 20); return shade((c < -.4 ? .6 : 1) * (.9 + .1 * sin(y * 23 + x * 40))); }), ...[.2, .36, .52, .68, .82].map(y => tint(box(.055, .014, .014, 0, y, .13 + bump(y, .66, .3) * .022), 0x3f2a1a)), tint(at(new T.CylinderGeometry(.164, .166, .045, 16), 0, .1, 0).scale(1, 1, .83), 0x4a2e1c)]);
  // 鱗甲：一排排圓頭鐵片疊起來
  { const L = [form([[.155, 0], [.15, .12], [.152, .28], [.172, .56], [.182, .72], [.172, .86], [.12, .98]], 18, (x, y, z) => [x, y, z * .8], () => shade(.35))], prof = y => y < .28 ? .154 : .152 + (min(y, .72) - .28) * .072 - max(0, y - .76) * .13;
    for (let r = 0; r < 11; r++) for (let i = 0, n = 17; i < n; i++) { const a = (i + (r % 2) / 2) / n * PI * 2, y = .06 + r * .083, R = prof(y) + .004; L.push(paint(at(box(.053, .092, .008), 0, 0, 0, .14).rotateY(a).translate(sin(a) * R, y, cos(a) * R * .81), (x, v) => shade(v - y < -.02 ? 1.05 : .62))); }
    L.push(tint(at(new T.CylinderGeometry(.158, .16, .05, 16), 0, .07, 0).scale(1, 1, .83), 0x51331c)); P.scale = merge(L); }
  // 米蘭式胸甲：圓鼓光滑、沒有凹槽，腹甲往上疊到胸口，用一條皮帶扣住。
  P.milan = merge([form([[.152, -.05], [.138, .06], [.132, .17], [.141, .3], [.163, .46], [.181, .62], [.183, .73], [.171, .84], [.138, .94], [.1, 1.0]], 28, (x, y, z) => [x, y, z * .78 + FACE(x, z) * .042 * bump(y, .58, .27)]),
    form([[.14, .04], [.137, .17], [.147, .3], [.169, .46], [.181, .56]], 28, (x, y, z) => [x, y + .16 * FACE(x, z) ** 4 * y / .56, z * .8 + FACE(x, z) * (.008 + .046 * bump(y, .56, .27))], (x, y) => y > .55 ? shade(.5) : W, -1.75, 3.5),
    tint(at(box(.03, .2, .012), 0, .76, .192, -.1), 0x5a2a1a), tint(at(box(.042, .034, .018), 0, .71, .196, -.1), 0xc79a45), form([[.126, .92], [.135, .95], [.104, 1.02], [.093, 1.11], [.098, 1.125]], 20, (x, y, z) => [x, y, z * .92], (x, y) => y > 1.11 ? BRASS : W), tint(at(new T.CylinderGeometry(.142, .146, .045, 18), 0, .06, 0).scale(1, 1, .84), 0x51331c)]);
  // 米蘭式護肩：左肩一大片光滑的圓甲往前後包，右肩小一點好揮兵器
  P.mpaul = merge([[1, 1.12], [-1, .96]].flatMap(([s, k]) => [form([[.001, .072], [.042, .064], [.07, .036], [.083, -.004], [.086, -.045], [.079, -.082]], 18, (x, y, z) => { const c = cos(-s * .24), q = sin(-s * .24), Y = y * 1.9 * k, f = 1 + .2 * min(1, abs(z) / .06); return [s * .188 + (x * c - y * q) * k, .86 + x * q + Y * c, z * 1.18 * f * k]; }, (x, y) => y < -.075 ? BRASS : W), form([[.074, -.06], [.081, -.1], [.077, -.13]], 14, (x, y, z) => [s * .197 + x * k, .86 + y * 1.8, z * 1.15 * k], (x, y) => y > -.07 ? shade(.4) : W)]));

  // ---- 盾牌 ---- 和 kite 一樣掛在左手前面，正面朝 +z
  const slab = (s, d, z, k = 1) => new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 7 }).scale(k, k, 1).translate(0, 0, z);
  { const s = new T.Shape(); s.moveTo(-.29, .33); s.lineTo(.29, .33); s.lineTo(.285, .06); s.quadraticCurveTo(.24, -.26, 0, -.47); s.quadraticCurveTo(-.24, -.26, -.285, .06); s.closePath();
    const chev = new T.Shape(); chev.moveTo(-.27, -.1); chev.lineTo(0, .16); chev.lineTo(.27, -.1); chev.lineTo(.27, .04); chev.lineTo(0, .3); chev.lineTo(-.27, .04); chev.closePath();
    P.heater = merge([slab(s, .04, 0), tint(slab(s, .026, 0, 1.07), 0x4c3a2a), tint(slab(chev, .008, .038), 0xe4d9bd)]); }
  P.round = merge([at(new T.CylinderGeometry(.36, .36, .036, 20), 0, 0, .018, PI / 2), tint(at(new T.TorusGeometry(.362, .018, 5, 22), 0, 0, .02), 0x8d8f92), tint(at(new T.SphereGeometry(.09, 10, 6, 0, 6.3, 0, 1.57), 0, 0, .03, PI / 2), 0x9a9c9e), tint(at(new T.TorusGeometry(.1, .012, 4, 14), 0, 0, .04), 0x6e6a64), ...[-.2, -.07, .07, .2].map(x => tint(box(.008, 2 * Math.sqrt(.33 ** 2 - x * x), .006, x, 0, .038), 0x2c2018)), ...Array.from({ length: 8 }, (_, i) => rivet(0, 0, 0, 0xb9a070, .013).translate(sin(i * PI / 4) * .3, cos(i * PI / 4) * .3, .04))]);
  { const hide = (x, y, z) => C(sin(x * 31 + y * 17) * sin(y * 27 - x * 9) > .35 ? 0x5a3a24 : sin(x * 60) > .6 ? 0x3a2417 : 0x6e4c30), L = [paint(at(new T.CylinderGeometry(.37, .35, .05, 11), 0, .02, .02, PI / 2), hide), tint(at(new T.TorusGeometry(.355, .022, 5, 11), 0, .02, .03), 0x2f231a)];
    for (let i = 0; i < 11; i++) L.push(tint(at(box(.018, .09, .02), 0, .355, .045).rotateZ(i * PI * 2 / 11).translate(0, .02, 0), 0x9c8a62)); for (const s of [-1, 1]) L.push(tint(at(box(.045, .6, .03), 0, .02, .06, 0, 0, s * .75), 0xa6936a), tint(at(new T.ConeGeometry(.03, .16, 5), s * .22, .25, .11, 1.1, 0, -s * .4), 0xb5a47c)); L.push(tint(at(new T.SphereGeometry(.075, 8, 6), 0, .03, .085), 0xb5a47c), ...[-1, 1].map(s => tint(at(new T.SphereGeometry(.02, 6, 4), s * .03, .045, .15), 0x080605)));
    P.hideShield = merge(L); }
  return P;
}
