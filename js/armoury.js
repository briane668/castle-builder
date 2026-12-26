// 城主武器的模型：四種武器各四個樣子（沒升級到三級），弓的配件，還有內院的武器架。
import * as T from '../lib/three.module.min.js';
import { S } from './game.js';
import { LAY, MACH } from './layout.js';
import { held, rank } from './arms.js';
import { Batch } from './castle.js';
const STEEL = [0xa9adb1, 0xc6ccd2, 0xd6e0ea, 0xf0f4f8], TRIM = [0x4a4038, 0xa87a34, 0xc49a44, 0xf0bc3c], GRIP = [0x3a2618, 0x5a3420, 0x7a1f22, 0x23356e];
/** 刀身：中間一道血槽，前端收尖。 */
const blade = (P, w, y0, y1, r, z = .016) => { const { tint, box, at } = P, len = y1 - y0, o = [tint(box(w, len, z, 0, y0 + len / 2, 0), STEEL[r]), tint(at(new T.ConeGeometry(w * .707, w * 2.2, 4).rotateY(Math.PI / 4).scale(1, 1, z / w), 0, y1 + w * 1.1, 0), STEEL[r])]; if (r > 1) o.push(tint(box(w * .26, len * .78, z + .006, 0, y0 + len * .42, 0), r > 2 ? 0xf0bc3c : 0x5a6e84)); return o; };
const make = {
  sword: (P, r) => { const { tint, box, at } = P; return [...blade(P, .046 + r * .005, .14, .82 + r * .04, r), tint(box(.2 + r * .03, .035, .04, 0, .12, 0), TRIM[r]), ...(r > 1 ? [-1, 1].map(s => tint(box(.03, .075, .04, s * (.1 + r * .015), .145, 0), TRIM[r])) : []), tint(box(.032, .17, .032, 0, .03, 0), GRIP[r]), tint(at(new T.SphereGeometry(.026 + r * .006, 8, 6), 0, -.07, 0), TRIM[r])]; },
  great: (P, r) => { const { tint, box, at } = P; return [...blade(P, .075 + r * .009, .2, 1.24 + r * .05, r, .02), tint(box(.34 + r * .04, .042, .05, 0, .17, 0), TRIM[r]), ...(r ? [-1, 1].map(s => tint(box(.026, .13, .026, s * .062, .27, 0), TRIM[r])) : []), tint(box(.036, .4, .036, 0, -.03, 0), GRIP[r]), tint(at(new T.SphereGeometry(.036 + r * .006, 8, 6), 0, -.25, 0), TRIM[r])]; },
  axe: (P, r) => { const { tint, box, at } = P, bit = s => { const q = new T.Shape(), k = 1 + r * .12; q.moveTo(0, -.05); q.quadraticCurveTo(.1, -.07, .19 * k, -.17 * k); q.quadraticCurveTo(.27 * k, 0, .19 * k, .17 * k); q.quadraticCurveTo(.1, .07, 0, .05); return new T.ExtrudeGeometry(q, { depth: .024, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, -.012).rotateY(s < 0 ? Math.PI / 2 : -Math.PI / 2).translate(0, .74, 0); };
    return [tint(at(new T.CylinderGeometry(.021, .025, 1.08, 7), 0, .36, 0), [0x6e4a2a, 0x7a4e2a, 0x4a2a1a, 0x2c1c16][r]), tint(bit(1), STEEL[r]), r > 1 ? tint(bit(-1), STEEL[r]) : tint(box(.03, .07, .1, 0, .74, -.06), STEEL[r]), tint(box(.055, .13, .06, 0, .74, 0), TRIM[r]), ...(r ? [tint(at(new T.ConeGeometry(.024, .16, 6), 0, .95, 0), STEEL[r])] : []), ...[.02, .1].map(y => tint(box(.054, .03, .054, 0, y, 0), r ? TRIM[r] : GRIP[0]))]; },
  hammer: (P, r) => { const { tint, box, at } = P, k = 1 + r * .09; return [tint(at(new T.CylinderGeometry(.022, .027, 1.12, 7), 0, .38, 0), [0x5a3c22, 0x6a4426, 0x3c2418, 0x26181a][r]), tint(box(.15 * k, .16 * k, .22 * k, 0, .9, .04), [0x6c6a68, 0x868c92, 0x98a2ac, 0xb8c2cc][r]), tint(box(.18 * k, .19 * k, .05, 0, .9, .16 * k), r > 1 ? TRIM[r] : 0x55534f), r ? tint(at(new T.ConeGeometry(.055 * k, .24 * k, 6), 0, .9, -.16 * k, -Math.PI / 2), STEEL[r]) : tint(box(.12, .13, .05, 0, .9, -.09), 0x55534f), tint(box(.06, .3, .06, 0, .72, 0), TRIM[r]), ...(r > 1 ? [tint(at(new T.ConeGeometry(.03, .17, 6), 0, 1.04 + (k - 1) * .08, 0), STEEL[r])] : []), ...[-.06, .1].map(y => tint(box(.058, .035, .058, 0, y, 0), GRIP[r]))]; },
};
/** 弓的配件：握把纏皮，弓梢包金屬。和弓用同一個變換，所以座標是弓的比例。 */
const fit = ({ tint, box }, r) => [tint(box(.05, .13 + r * .02, .3, 0, 0, 0), GRIP[r]), ...[-1, 1].flatMap(s => [tint(box(.045, .05 + r * .012, .34, 0, s * .475, -.93), TRIM[r]), ...(r > 1 ? [tint(box(.05, .025, .3, 0, s * .1, -.02), TRIM[r])] : [])])];
/** 給 people.js 併進人物零件。 */
export const heroParts = P => { const o = {}; for (const k in make) for (let r = 0; r < 4; r++) o[`h_${k}${r}`] = P.merge(make[k](P, r)); for (let r = 1; r < 4; r++) o['h_bow' + r] = P.merge(fit(P, r)); return o; };
/** 城主的行頭：金冠、胸前的城堡家徽和腰帶、白貂毛領、鑲金邊的長披風。人物座標和 people.js 相同。 */
export const lordParts = P => {
  const { tint, box, at, merge } = P, GOLD = 0xe6b23e, NAVY = 0x1d3f8f, ring = (r, y, h, sq = 1) => at(new T.CylinderGeometry(r, r, h, 20, 1, true), 0, y, 0).scale(1, 1, sq), around = (n, f) => Array.from({ length: n }, (_, i) => f(i / n * Math.PI * 2, i));
  const crown = (r, y, tall) => merge([tint(ring(r, y, .034, 1.04), GOLD), tint(ring(r + .003, y - .015, .008, 1.04), 0xb8862a), ...around(8, (a, i) => { const h = i % 2 ? tall * .6 : tall; return tint(at(new T.ConeGeometry(.021, h, 4).rotateY(Math.PI / 4), Math.sin(a) * r, y + .015 + h / 2, Math.cos(a) * r * 1.04), GOLD); }), ...around(8, (a, i) => tint(at(new T.OctahedronGeometry(.0105), Math.sin(a) * (r + .006), y, Math.cos(a) * (r + .006) * 1.04), i % 2 ? 0x9c1f1c : 0x2a5fc0))]);
  const q = new T.Shape(); q.moveTo(-.068, .07); q.lineTo(.068, .07); q.lineTo(.066, -.01); q.quadraticCurveTo(.05, -.075, 0, -.1); q.quadraticCurveTo(-.05, -.075, -.066, -.01); const shield = k => new T.ExtrudeGeometry(q, { depth: .008, bevelEnabled: false, curveSegments: 5 }).scale(k, k, 1);
  const crest = z => merge([tint(shield(1.14).translate(0, .66, z), GOLD), tint(shield(1).translate(0, .66, z + .004), NAVY), tint(box(.062, .05, .006, 0, .655, z + .014), GOLD), ...[-1, 0, 1].map(s => tint(box(.016, .02, .006, s * .023, .69, z + .014), GOLD)), tint(box(.018, .028, .004, 0, .644, z + .019), NAVY)]);
  const belt = merge([tint(ring(.182, .1, .045, .84), 0x4a2616), tint(box(.06, .06, .02, 0, .1, .155), GOLD), ...around(14, a => tint(at(new T.OctahedronGeometry(.011), Math.sin(a) * .184, .1, Math.cos(a) * .184 * .84), GOLD))]);
  const fur = new T.TorusGeometry(.17, .058, 7, 22).rotateX(Math.PI / 2).scale(1.12, 1, .92).translate(0, .9, -.01), mantle = merge([tint(fur, 0xf2ede2), ...around(13, (a, i) => tint(at(new T.ConeGeometry(.009, .034, 4), Math.sin(a) * .245, .885 + (i % 2) * .03, Math.cos(a) * .205 - .01, Math.PI), 0x1a1614))]);
  const drape = (r0, r1, y0, y1) => new T.CylinderGeometry(r1, r0, y1 - y0, 18, 2, true, Math.PI * .55, Math.PI * .9).translate(0, (y0 + y1) / 2, 0), cape = merge([tint(drape(.33, .15, -.12, 1), 0x3560c4), tint(drape(.337, .328, -.125, -.06), GOLD)]);
  return { h_circlet: crown(.146, .05, .05), h_crown: crown(.14, .085, .075), h_crest0: crest(.166), h_crest1: crest(.186), h_belt: belt, lmantle: mantle, lcape: cape };
};
export const partOf = k => `h_${k}${rank(k)}`;

/** 武器架：靠著城牆內側。買了武器就掛上去，拿在手上的那把位子是空的。 */
export function makeRack(scene, mats) {
  const B = new Batch(), V = (x, y, z) => new T.Vector3(x, y, z); for (const s of [-1, 1]) { B.beam('log', V(s * 1.05, 0, -.1), V(s * 1.05, 2.15, .12), .07); B.beam('log', V(s * 1.05, .06, -.55), V(s * 1.05, .06, .3), .06); B.beam('dark', V(s * 1.05, 1.1, 0), V(s * 1.05, .1, -.5), .04); }
  B.box('wood', 0, .42, -.08, 2.2, .1, .2); B.box('wood', 0, 1.66, .02, 2.2, .1, .14); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) B.box('dark', -.78 + i * .52 + s * .075, 1.68, -.1, .04, .07, .16);
  const g = B.build(mats); scene.add(g);
  return crowd => {
    const m = MACH.rack; if (!m) return; const z = m.z + m.back; g.position.set(m.x, 0, z);
    ['sword', 'axe', 'great', 'hammer'].forEach((k, i) => { if (!S.arms.own.includes(k) || k === held()) return; const x = m.x + .78 - i * .52, up = k === 'axe' || k === 'hammer', y = up ? .62 : 1.88, q = up ? 1 : -1; crowd.seg(partOf(k), x, y + (up ? .1 : 0), z - .16, x, y + (up ? .1 : 0) + q, z - .12, 0, 0, up ? -1 : 0, crowd.WHITE, 1.25, 1.25, 1); });
  };
}
