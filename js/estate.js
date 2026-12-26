// 內院房屋的用途：白天的選擇，和它們對下一場仗的影響。純規則，不碰畫面。
import { S, G, UP, save, tradeDiscount } from './game.js';
import { fit } from './layout.js';
import { wardersKills } from './gate.js';
import { pose } from './pose.js';
import { vigor } from './food.js';
import { helpers } from './realm.js';

/** 每棟房子最多一個選擇，寫在它的面板裡，每個白天都能改。第一項是預設。 */
export const USES = {
  farm: {
    sell: { n: '賣糧', d: '守住這一波後收成換成金幣。' },
    store: { n: '留糧', d: '這一波不賣糧。每級多存 10 份糧，守軍吃飽上陣，體力每級多 10%。' }
  },
  smithy: {
    arrow: { n: '破甲箭', d: '你和弓箭手的箭更能射穿重甲，每級都更痛。' },
    shield: { n: '加固盾牌', d: '步兵受到的傷害每級少 15%。' }
  }
};
/** 市集的客人。一天只能請一位，請了就不能換。 */
export const GUESTS = {
  merc: { n: '傭兵', d: '只幫這一波，不占兵額，打完就走。' },
  mason: { n: '改建工匠', d: '今天第一次拆房，按現在的房價全額退回。' }
};
export const freshUse = () => ({ farm: 'sell', smithy: 'arrow' });
export const using = (k, v) => S.up[k] > 0 && S.use[k] === v;
const manFresh = m => { const hp = foodHp(); m.max = m.max / (m.fed || 1) * hp; m.hp = m.max; m.fed = hp; };

export function choose(k, v) {
  if (!G.day || !S.up[k] || !USES[k] || !Object.hasOwn(USES[k], v)) return false;
  S.use[k] = v; feed(); save(); return true;
}
/** 糧食改變守軍的體力。拆穀倉、換選擇和開戰前都重算一次。 */
export const feed = () => S.men.forEach(manFresh);

/** 留糧時的體力倍率。磨坊把麥子磨成麵包，效果多一半。 */
export const foodHp = () => vigor() * (using('farm', 'store') ? 1 + .1 * S.up.farm * (S.up.mill ? 1.5 : 1) : 1);
/** 有麵包吃的傷兵當晚就能歸隊。 */
export const bread = () => using('farm', 'store') && S.up.mill > 0;
/** 弓箭射中重甲時留下的傷害比例，沒有破甲箭是 0.32。 */
export const pierce = () => .32 + (using('smithy', 'arrow') ? .2 * S.up.smithy : 0);
/** 步兵受傷的倍率。 */
export const toughShield = m => m.kind === 'sword' && using('smithy', 'shield') ? 1 - .15 * S.up.smithy : 1;
/** 每波能修回的城門耐久，不然修門可以無限拖下去。 */
export const woodMax = () => 170 + 70 * S.up.lumber;
/** 石塊的大小與威力：投石口和投石車共用。 */
export const stoneK = () => 1 + .2 * S.up.quarry;

// ---- 戰報：這一波每棟房子幫了什麼忙 ----
/** 戰鬥中累計，天亮時由 deeds() 整理成句子。 */
export const tally = (k, n = 1) => { G.deeds[k] = (G.deeds[k] || 0) + n; };
export function deeds() {
  const d = G.deeds, o = [], add = (k, n, t) => { if (S.up[k] && n >= 1) o.push([k, t(Math.floor(n))]); };
  if (using('farm', 'store')) add('farm', S.men.filter(m => !m.merc && m.max - m.hp >= m.max / m.fed).length, n => `${n} 人靠吃飽多出的體力撐了下來`);
  if (bread()) add('mill', G.bodies.filter(m => m.wound && !m.merc).length, n => `麵包讓 ${n} 名傷兵當晚歸隊`);
  add('homes', d.aide, n => `村民抬回 ${n} 名傷兵`);
  add('smithy', d.pierce, n => `破甲箭射中重甲 ${n} 次`); add('smithy', d.shield, n => `加固盾牌擋下 ${n} 點傷害`);
  add('lumber', woodMax() - (G.wood ?? woodMax()) - 170, n => `多備的木料替城門補回 ${n} 點耐久`);
  add('quarry', d.stone, n => `大石砸倒 ${n} 人`);
  add('market', S.men.concat(G.bodies).filter(m => m.merc).reduce((a, m) => a + m.kills - 5, 0), n => `傭兵擊倒 ${n} 人`);
  add('barb', d.barb, n => `${n} 名敵人倒在院子裡`); add('hoard', d.hoard, n => `從牆頂砸倒 ${n} 人`); add('murder', wardersKills('stone'), n => `石工從殺人孔砸倒 ${n} 人`); add('gloop', wardersKills('loop'), n => `通道兩側射倒 ${n} 人`); add('inner', G.trapped, n => `守門人關門困住 ${n} 人次`);
  const K = L => (L || []).reduce((a, o) => a + o.kills, 0); add('cgate', K(G.masons), n => `石工從門樓砸倒 ${n} 人`); add('cwall', K(G.bowmen), n => `箭塔射倒 ${n} 人`); add('ctown', G.haul || 0, n => `百姓往外城牆送了 ${n} 趟箭`);
  add('kloop', G.loops.reduce((a, l) => a + l.kills, 0), n => `塔裡的僕役擊倒 ${n} 人`);
  return o;
}

// ---- 市集 ----
export const mercs = () => S.up.market ? 1 + S.up.market : 0;
export const guestFee = k => k === 'merc' ? 20 * mercs() : 0;
export function invite(k) {
  if (!G.day || !S.up.market || S.guest || !Object.hasOwn(GUESTS, k) || S.gold < guestFee(k)) return false;
  S.gold -= guestFee(k); S.guest = k; save(); return true;
}
/** 拆房退款。工匠退全額，但不會高於現在的房價，免得靠拆建賺錢。 */
export function refundOf(k) {
  const paid = UP[k].cost.slice(0, S.up[k]).reduce((a, b) => a + b, 0);
  return Math.floor(S.guest === 'mason' ? paid * (100 - tradeDiscount()) / 100 : paid / 2);
}

// ---- 村民：把傷兵抬回帳篷 ----
/** 開戰時每級民居出一位村民。他們不打仗，看到敵人就放手躲開。 */
export function muster() {
  G.aides = Array.from({ length: S.up.homes }, (_, i) => {
    const at = fit({ x: 12.6 - i * 1.3, z: -13, g: 'yard' }, []);
    const m = { x: at.x, y: 0, z: at.z, home: { x: at.x, y: 0, z: at.z }, name: '村民', kind: 'archer', act: 'idle', zone: 'yard', yaw: 0, mine: 1, folk: 1, unarmed: 1, seed: (i * .37 + .2) % 1, t: i, phase: 0, mv: 0, wait: 0 };
    pose(m); return m;
  }).concat(helpers());
}
