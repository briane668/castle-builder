// 遊戲規則：建造、雇兵、守軍 AI、敵軍、箭矢。不碰畫面，畫面由 main.js 讀這裡的狀態。
import { wade, setMoat } from './land.js';
import { GRAND } from './mode.js';
import { roundHut } from './layout.js';
import { tick as rain, draw as lob } from './volley.js';
import { duty } from './daylife.js';
import { GROW } from './roster.js';
import * as GW from './growth.js';
import { CITY, SIDE, spurY, BARB, GAPS, bayList, bayOf, viaBay, PLOTS, PLOT_LIMIT, LAY, TOWERH, WATCHH, CORNERH, KEEPTOP, wallTop, POSTS, HERO, MACH, SLOTS, applyStage, groupOf, standAt, fit } from './layout.js';
import { clamp, r2, turn } from './util.js';
import { pose, hitActor, shieldOf } from './pose.js';
import { nextMove, MOVES } from './moves.js';
import { slash, sever, burst, gibsStep, ruin, bury, deadStep, tidy } from './gore.js';
import { bites, howOf, stance } from './weapon.js';
import { helmOf, doff, disarm, splitShield, ragdoll, stepProps, blow, land, gash, shove, knockAside, bite, reel } from './react.js';
import { IN, indoor, loopAt } from './inside.js';
import * as M from './medic.js';
import * as E from './estate.js';
import * as D from './keep.js';
import * as W from './gate.js';
import * as H from './wall.js';
import * as O from './outer.js';
import * as C from './city.js';
import * as A from './camp.js';
import * as U from './troops.js';
import * as BN from './boon.js';
import * as WL from './warlord.js';
import * as BT from './brutes.js';
import * as LD from './ladder.js';
import { LOAD } from './span.js';
import * as F from './flank.js';
import * as AR from './arms.js';
import * as LT from './loot.js';
import * as RG from './range.js';
import * as FD from './food.js';
import * as R from './realm.js';
import { newScars, breach, gapAt, crest, lodge, stick, settle, recall, mend, finish, watchDoor } from './scars.js';

export const GRAV = 11;
const KEY = GRAND ? 'castle3' : 'castle2'; // 新城和原本的遊戲各存各的
export const KIND = {
  archer: { n: '弓箭手', cost: 35, hp: 55, d: '射得快，用短弓，敵人走近才有力。站得越高射得越遠。' },
  xbow: { n: '弩手', cost: 55, hp: 60, d: '上弦慢，射得比短弓遠，弩箭能打穿重甲和盾牌。' },
  sword: { n: '步兵', cost: 30, hp: 170, d: '擋住登牆和破門的敵人，也會守住梯口，不讓爬雲梯的人翻上牆。' },
};
/** 攻城器具，裝在槽位上。 */
export const ENG = {
  bal: { n: '弩砲', cost: 240, d: '射得快又直，一箭穿過一排人，連重甲都擋不住。' },
  cat: { n: '投石車', cost: 320, d: '上弦慢，拋出大石越過城牆，砸倒一整群人和攻城槌。' },
};
export const FOE = {
  militia: { n: '民兵', hp: 58, sp: 3, dmg: 11, gold: 4 }, shield: { n: '盾兵', hp: 84, sp: 2.6, dmg: 13, gold: 5, shield: 1 },
  knight: { n: '重甲兵', hp: 135, sp: 2.2, dmg: 24, gold: 7, armor: 1 }, bow: { n: '敵弓手', hp: 46, sp: 2.7, dmg: 8, gold: 5 },
  berserk: { n: '狂戰士', hp: 70, sp: 5.2, dmg: 13, gold: 7, fast: 2.7 }, brute: { n: '巨漢', hp: 640, sp: 1.8, dmg: 40, gold: 30, size: 1.5, huge: 1, two: 1 },
  goblin: { n: '哥布林', hp: 22, sp: 4.1, dmg: 7, gold: 3, fast: 2.4, size: .7 }, warg: { n: '座狼', hp: 64, sp: 6.4, dmg: 14, gold: 8, fast: 1.9, beast: 1, unarmed: 1 }, drum: { n: '戰鼓手', hp: 150, sp: 2.5, dmg: 8, gold: 15, unarmed: 1 },
  flayed: { n: '剝皮者', hp: 60, sp: 3.9, dmg: 10, gold: 6, fast: 2.3 }, boar: { n: '戰豬', hp: 300, sp: 4.6, dmg: 20, gold: 18, beast: 1, unarmed: 1, size: 1.32 }, iron: { n: '黑鐵衛', hp: 300, sp: 1.75, dmg: 32, gold: 22, armor: 1, two: 1, size: 1.12 },
};
/** 城堡階段。每一階都要換輪廓，也要給新的打法。 */
export const STAGES = [
  { n: '木寨', d: '木柵、木門和幾頂帳篷。' },
  { n: '石門', cost: 220, d: '第一座石造城門，裝上能放下的鐵閘門，守軍添上鎖甲袖與戰袍。', gain: ['兩名弓箭手前來投奔', '內院立起主塔，底層可選地窖或軍械庫', '西牆絞盤能放下閘門，壓住通道裡的人', '開放兵舍、殺人孔、鐵閘門'] },
  { n: '雙塔城門', cost: 460, d: '兩座圓塔夾住城門，主塔加高一層，守軍披上布面鐵甲。塔裡有樓梯通到塔頂。', gain: ['三名弓弩手前來投奔，駐守塔頂', '主塔多一層大廳，可選宴會廳或議事廳', '站得更高，看得更遠、射得更遠', '可以打開剖面，看塔內房間'] },
  { n: '完整城堡', cost: 700, d: '石牆圍起整座城，四角立起圓塔，守軍換上鋼製胸甲。城牆高了將近一倍，敵人要爬更久。', gain: ['三名守軍前來投奔，駐守角塔', '主塔蓋到頂：領主房間可選寢室或書房，塔頂能站弓弩手', '開放三個器具槽位：東西角塔和內院', '可以架設弩砲和投石車', '角塔有塔內樓梯，走得上去'] },
  { n: '王城', cost: 1600, d: '石牆外再圍一道外城牆，裡面住進百姓，守軍換上哥德式全身板甲。內牆高、外牆低，兩層守軍能同時射箭。敵軍主力也會傾巢而出，多打三波。', gain: ['四名守軍前來投奔，駐守外城牆，兵額再多 14 人', '外城牆多 12 個守備位置，外城門要先撞開才進得了城郊', '階梯牆連接角塔和外城牆，守不住時守軍會退回內牆', '牆內有街道、市集和教堂，巡牆的人日夜走動', '戰役延長到第十五波', '外城門樓、外城牆和城下町還能各自再升三級'] }];
export const UP = { // 每一項都要在城堡上看得見。st 是需要的階段
  watchL: { n: '西瞭望台', max: 1, cost: [65], st: 0, to: 2, d: '牆角立起木塔，上面站得下幾個人，看得遠、射得遠。' }, watchR: { n: '東瞭望台', max: 1, cost: [65], st: 0, to: 2, d: '牆角立起木塔，上面站得下幾個人，看得遠、射得遠。' },
  stakes: { n: '拒馬', max: 1, cost: [50], st: 0, d: '城前插滿尖樁，敵人走到這裡會慢下來。' }, hoard: { n: '牆頂木棚', max: 3, cost: [60, 110, 230], st: 0, at: [0, 1, 3], names: ['牆頂木棚', '外挑木棚', '石造外挑牆頂'],
    ds: ['牆上加蓋屋頂，替牆上守軍擋掉一半的箭。', '牆外掛出一間間木棚，守軍站進去，從地板的孔往牆腳和雲梯丟石頭。雲梯只能架在木棚之間。', '木棚換成石造外挑，石塊更大、丟得更快，擋掉四分之三的箭。'], d: '' },
  door: { n: '城門包鐵', max: 2, cost: [45, 80], st: 0, d: '門板釘上鐵條，再包滿鐵皮，每級更耐撞。' },
  barracks: { n: '兵舍', max: 1, cost: [80], st: 1, d: '內院蓋起兵舍，能多帶四個人，步兵更耐打。' }, port: { n: '全鐵閘門', max: 1, cost: [70], st: 1, d: '木柵閘門換成全鐵打造，耐久多 200。' }, murder: { n: '殺人孔', max: 1, cost: [75], st: 1, d: '通道天花板開孔。兩名石工搬石頭往下丟，英雄和守軍也能從上面推下整堆石頭。' },
  barb: { n: '城門外堡', max: 3, cost: [120, 210, 340], st: 1, at: [1, 2, 3], names: ['木柵外堡', '石造外堡', '雙塔外堡'],
    ds: ['城門前圍出小院子，多一道外門。敵人擠進院子，會被城門和外堡牆上兩面射擊。兵額多 2 人。', '木柵換成石牆，外門包鐵，更耐撞。兵額再多 2 人。', '兩角立起尖頂小塔，外門包滿鐵皮。兵額再多 2 人。'], d: '' },
  inner: { n: '內閘門', max: 1, cost: [90], st: 1, d: '通道深處再加一道閘。守門人先放內閘、再放外閘，把敵人困在中間。拱門包上鐵箍，掛起火籃。' },
  gloop: { n: '通道箭孔', max: 2, cost: [80, 150], st: 1, d: '通道兩側的射擊間。第一級兩名弓手，第二級再加兩名弩手，射擊困在裡面的敵人。城門正面多出木造箭窗。' },
};
/** 基地：每一類共用一格，升級不另占地。gold 是每守住一波的收成。 */
Object.assign(UP, {
  farm: { n: '穀倉', max: 3, cost: [40, 60, 90], st: 0, home: 1, d: '城外開墾麥田。每天選擇：賣糧每級收 26 金，或留糧，每級多養得起 3 名守軍。' }, homes: { n: '民居', max: 3, cost: [45, 65, 95], st: 0, home: 1, d: '每級多養得起兩個守軍，每波繳稅 20 金。開戰後還會多一位村民幫忙把傷兵抬回帳篷。' },
  mill: { n: '風車磨坊', max: 1, cost: [60], st: 0, home: 1, d: '賣糧時收成多一半，留糧時多養一半的人。要先有穀倉。' }, lumber: { n: '木材坊', max: 2, cost: [45, 80], st: 0, home: 1, d: '城堡強化和器具每級便宜 15%。每級也多備一批修門木料，城門撐得更久。' },
  quarry: { n: '石料坊', max: 2, cost: [60, 90], st: 1, home: 1, d: '城堡升階每級便宜 15%。投石口和投石車每級改用更大的石塊，砸得更痛、更廣。' }, smithy: { n: '鐵匠鋪', max: 2, cost: [70, 110], st: 1, home: 1, d: '用回收的兵器打造裝備，每天選一種：射穿重甲的破甲箭，或保護步兵的加固盾牌。' },
  market: { n: '市集', max: 2, cost: [80, 130], st: 1, home: 1, d: '賣糧和稅收每級多 25%。每天還能請一位客人：只幫一波的傭兵，或讓拆房全額退款的工匠。' },
});
/** 主塔的強化：級數不能超過城堡階段。前兩項保住塔，後三項提升所有守軍的戰力。 */
Object.assign(UP, {
  kwall: { n: '塔身加固', max: 3, cost: [70, 160, 320], st: 1, keep: 1, d: '每級讓主塔耐久多 160。依序加蓋石扶壁、塔門前的石門廊和高扶壁。' },
  kloop: { n: '塔身箭孔', max: 3, cost: [70, 170, 340], st: 1, keep: 1, d: '每級多兩個射擊孔，塔裡的僕役自動射進了城的敵人。' },
  karm: { n: '精兵武備', max: 3, cost: [90, 200, 400], st: 1, keep: 1, d: '所有守軍的攻擊每級多 10%。塔旁蓋起武備棚，兵器也換新。' },
  kmail: { n: '親衛盔甲', max: 3, cost: [90, 200, 400], st: 1, keep: 1, d: '所有守軍的體力每級多 10%。塔身掛滿盾牌，守軍穿上肩甲和胸甲。' },
  kbell: { n: '號令鐘樓', max: 3, cost: [80, 180, 360], st: 1, keep: 1, d: '所有守軍射箭和揮劍每級快 8%。塔頂立起鐘樓，越升越高大。' },
});
/** 王城的強化，三條線各三級。規則在 city.js，模型在 cityview.js。 */
Object.assign(UP, {
  cgate: { n: '外城門樓', max: 3, cost: [160, 280, 440], st: 4, city: 1, names: ['石造外城門', '投石門樓', '尖頂高門樓'], ds: ['木造門樓換成石造雙塔，外城門包上鐵皮和鐵箍，門邊掛起火籃。外城門耐久多 250。', '門上蓋起外挑石棚，兩名石工駐守，往撞門的人和攻城槌丟石頭。外城門耐久再多 150。', '兩座門塔加蓋尖頂，石棚換成石砌。石工丟得更快、石塊更重，外城門耐久再多 250。'], d: '' },
  cwall: { n: '外城牆', max: 3, cost: [140, 260, 420], st: 4, city: 1, names: ['石造外牆', '石砌斜腳', '牆內箭塔'], ds: ['外圈的木柵整圈換成石牆和圓塔，垛口裝上木擋板、掛滿盾牌，替外城牆上的守軍擋掉一半的箭。', '牆腳砌出斜坡，雲梯只能架得更斜，敵人爬得慢三分之一，掛在梯上挨箭更久。', '牆內立起兩座木造箭塔，四名弓手駐守，越過牆頭射箭。不佔兵額。'], d: '' },
  ctown: { n: '城下町', max: 3, cost: [120, 240, 400], st: 4, city: 1, names: ['大市集', '工匠街', '行會大廳'], ds: ['廣場掛起彩旗，兩側添了攤位，多三名百姓。每守住一波多收 40 金。', '臨街加蓋樓房和工匠鋪。開戰後兩名百姓把箭搬到外城牆，牆上弓弩手快兩成。收入再多 40 金，兵額多 2 人。', '東側蓋起行會大廳。四名百姓一起搬箭，牆上弓弩手快三成五。收入再多 40 金，兵額再多 2 人。'], d: '' },
});
/** 主塔這一項現在能蓋到第幾級。 */
export const keepCap = k => min(UP[k].max, S.stage);
/** 升級的下一級需要哪個階段，以及那一級的名字和說明。 */
export const needOf = k => { const u = UP[k]; return u.at ? u.at[min(S.up[k], u.max - 1)] : u.st; };
export const nameOf = k => { const u = UP[k]; return u.names ? u.names[min(S.up[k], u.max - 1)] : u.n; }, descOf = k => { const u = UP[k]; return u.ds ? u.ds[min(S.up[k], u.max - 1)] : u.d; };
/** 實際價格：採石場讓升階便宜，伐木場讓城堡強化和器具便宜。 */
export const price = k => { const u = UP[k]; return u ? u.home ? Math.round(u.cost[S.up[k]] * (100 - tradeDiscount()) / 100) : off(u.cost[S.up[k]]) : off(ENG[k].cost); }, stagePrice = n => Math.round(STAGES[n].cost * (1 - .15 * S.up.quarry));
const off = c => Math.round(c * (1 - .15 * S.up.lumber));
/** 家鄉每波的收成，留糧時穀倉不賣錢。回傳 [[設施, 金額], …]。 */
export function harvest() { const u = S.up, k = 1 + .25 * u.market; return [['farm', Math.round((S.use.farm === 'store' ? 0 : 26) * u.farm * (1 + .5 * u.mill) * k)], ['homes', Math.round(20 * u.homes * k)], ['ctown', 40 * u.ctown]].filter(a => a[1]); }
export const WAVES = [
  { m: 4, tip: '一小隊民兵盯上了你的木寨。' }, { m: 12, b: 2, l: 1, tip: '第一架雲梯。梯口要有人擋，弓箭手射梯上的人。' }, { m: 14, s: 4, b: 2, l: 1, tip: '敵弓手會在遠處壓制牆上的人。' },
  { m: 15, s: 5, b: 3, l: 2, tip: '雲梯會同時攻東西兩面牆。' }, { m: 16, s: 7, b: 4, l: 2, r: 1, tip: '攻城槌來了，直衝城門。' }, { m: 20, s: 8, b: 5, k: 2, l: 3, tip: '重甲兵混在人群裡，擋得住一般的箭。' },
  { m: 26, s: 14, b: 8, k: 5, l: 3, r: 1, tip: '城門和城牆會一起告急。' }, { m: 32, s: 18, b: 10, k: 10, l: 4, r: 1, tip: '敵軍的前鋒到了。' }, { m: 38, s: 24, b: 13, k: 16, l: 4, r: 2, tip: '兩台攻城槌。先砸掉第一台。' },
  { m: 44, s: 30, b: 16, k: 24, l: 6, r: 2, tip: '敵人在整面牆上同時架梯。' }, { m: 50, s: 34, b: 20, k: 34, l: 7, r: 3, tip: '最後的前哨戰。主力明天就到。' }, { m: 60, s: 44, b: 26, k: 48, l: 9, r: 4, tip: '最後一戰。敵軍主力全數壓上。' },
  { m: 56, s: 42, b: 26, k: 46, l: 9, r: 3, tip: '王城的消息傳開了，第一批大軍來試外城牆。' }, { m: 62, s: 48, b: 30, k: 54, l: 10, r: 4, tip: '敵人連夜趕造攻城槌，外城門首當其衝。' }, { m: 70, s: 54, b: 34, k: 64, l: 12, r: 5, tip: '王城之戰。守住這一天，再也沒有人敢來。' }];
/** 打到第幾波算贏。蓋了王城才有最後三波。 */
export const lastWave = () => S.stage > 3 ? WAVES.length : WAVES.length - 3;
// 每三波各出現一次，重試保留軍情。第一波固定教學。
function campaign() {
  const list = ['intro'];
  while (list.length < WAVES.length) {
    const bag = ['rush', 'bows', 'flank'];
    while (bag.length && list.length < WAVES.length) list.push(bag.splice(Math.floor(random() * bag.length), 1)[0]);
  }
  return list;
}
const many = n => Math.round((n || 0) * 2.6);
/** 戰場上同時最多幾個活著的敵人。滿了，後面的就在營地等，有人倒下才出發。 */
export const FIELD = 320;
export function waveOf(n) {
  n = min(n, WAVES.length - 1);
  const w = WAVES[n], tactic = S.campaign[n];
  const ladders = Math.ceil((w.l || 0) * min(2.4, 1.7 + n * .07));
  const extra = tactic === 'bows' ? Math.ceil(w.m / 8) : 0;
  const bows = many(w.b) + extra, militia = many(w.m) - extra;
  const [name, tip] = {
    intro: [S.orcs ? '掠奪者試探' : '民兵試探', '把弓手放上城牆，步兵守內院。'],
    rush: ['直搗城門', w.r ? '攻城槌提早出發，先守城門。' : '前鋒搶先衝鋒，集中火力守門。'],
    bows: ['弓手壓制', '弓手增援，把神射手擺到高處，先射倒敵弓手。'],
    flank: ['搶攻城牆', '雲梯提早抵達，兩翼都要留人。']
  }[tactic];
  const chief = WL.chiefOf(n), o = { ...w, militia, shields: many(w.s), knights: many(w.k), bows, ladders, tactic, name, chief, ...BT.mix(n) }; o.militia = Math.max(2, o.militia - (o.goblins * .6 + o.flayed * .9 | 0)); o.knights = Math.max(0, o.knights - o.irons); o.rabble = [0, 8, 20, 34, 50, 56, 48, 34, 20][n] || 0; o.flank = F.sides(n, tactic); o.tip = tip + F.tell(o.flank) + BT.news(n); if (chief) chief.more(o); if (n && o.ladders > 1 && R.lives('scout')) { o.ladders--; o.tip += '斥候昨夜鋸斷了一架雲梯。'; } return o;
}

export const paths = {
  gate: { name: '堅壁', effect: '城門耐久 +100', unlock: '城前木柵減速 30% 起' },
  arrow: { name: '強弓', effect: '守軍弓弩傷害 +12%', unlock: '兩角建塔，駐塔弓弩手連射' },
  trade: { name: '商路', effect: '每波勝利獎金 +22 金', unlock: '開商街，基地建設省 15% 起' }
};
export const pathLevel = key => S.paths.filter(k => k === key).length;
export const volleyDelay = level => (65 - level * 10) / 100;
export const tradeDiscount = () => [0, 0, 15, 20, 25][pathLevel('trade')];
export const pathCost = 60;
function equipTowers() {
  if (pathLevel('arrow') >= 2 && S.stage < 3) S.up.watchL = S.up.watchR = 1;
}
export function specialize(key) {
  if (!Object.hasOwn(paths, key) || !G.day || S.wave >= lastWave() ||
      S.paths.length > S.stage || S.gold < pathCost) return false;
  S.gold -= pathCost;
  S.paths.push(key);
  if (key === 'arrow' && pathLevel(key) === 2) { equipTowers(); arrange(); }
  G.doorHp = maxDoor();
  save();
  return true;
}


export const S = {}, G = {};
const newName = () => { const u = U.NAMES.filter(n => ![...(S.men || []), ...(G.bodies || [])].some(m => m.name === n)); return u[Math.random() * u.length | 0] || '無名氏'; };
const fresh = () => ({ v: 2, plots: [], use: E.freshUse(), guest: null, castleName: '晨曦堡', banner: 0, captain: null, captain2: null, rooms: D.freshRooms(), dug: null, orcs: true, campaign: campaign(), paths: [], stage: 0, wave: 0, gold: 150, up: Object.fromEntries(Object.keys(UP).map(k => [k, 0])), men: [], eng: {}, scars: newScars(), kills: 0, heads: 0, boons: {}, offer: [], taken: 0, arms: AR.fresh(), heroes: GW.fresh(), trophy: 0, loot: [], folks: [], callers: [], slain: 0, chiefs: WL.muster() });
export const hooks = { fx() { }, sfx() { }, say() { }, dawn() { }, over() { }, rebuild() { }, bark() { }, mended() { }, alert() { } };
const { random, hypot, sin, cos, atan2, min, max, abs, PI } = Math, rnd = (a, b) => a + random() * (b - a), gauss = () => (random() + random() + random() + random() - 2);
const angDiff = (a, b) => abs(((a - b) % (2 * PI) + 3 * PI) % (2 * PI) - PI);
/** 守軍現在的崗位。白天由玩家擺，戰鬥中找不到目標時會暫時換位置（spot）。 */
export const postOf = m => m.spot || m.pt;
const spotOf = (at, face = 0) => { const s = standAt(at), side = at.g[0] === 'w' ? at.g[1] : null, l = loopAt(at); return { x: at.x, y: s ? s[0] : 0, z: at.z, face: l ? l.face : F.sideOf(at.g) ? F.sideOf(at.g) * PI / 2 : face, side, yard: at.g === 'yard' ? 1 : 0, zone: l ? 'in' : at.g === 'yard' ? 'yard' : at.g[0] === 'b' ? 'B' : at.g === 'cF' ? 'C' : F.sideOf(at.g) ? F.zoneOf(F.sideOf(at.g)) : side || 'top' }; };
/** 瞭望台只能爬梯子，主塔樓梯在塔裡，上面的人整場待在那裡。 */
export const perch = m => m.at.g === 'donjon' || m.at.g[0] === 'k' && LAY.stage < 3;
/** 人數上限：糧食養得起多少人。算法在 food.js。 */
export const cap = () => FD.cap();
export const force = () => S.men.length;
const presetAt = p => ({ x: p.x, z: p.z, g: groupOf(p) }), hold = (at, r = .5) => S.men.some(m => m.at.g === at.g && hypot(m.at.x - at.x, m.at.z - at.z) < r);
export const openPosts = sword => POSTS.filter(p => postOpen(p) && (p.kind === 'sword') === sword && !hold(presetAt(p), .8)).map(p => spotOf(presetAt(p)));
/** 城堡變了，把站不住的人挪到最近的地方。升階時城門上的人搬到新城門的前緣。 */
function arrange(moved) { LAY.bays = bayList(S.up.hoard, S.stage); LAY.barb = S.stage ? S.up.barb : 0; LAY.inner = S.up.inner; LAY.murder = S.up.murder; LAY.barr = S.up.barracks; LAY.watch = { L: S.up.watchL, R: S.up.watchR }; const list = []; for (const m of S.men) { if (moved && 'tk'.includes(m.at.g[0])) { let b = null, d = 1e9; for (const p of POSTS) if (postOpen(p) && groupOf(p) === m.at.g) { const q = hypot(p.x - m.at.x, p.z - m.at.z); if (q < d && !list.some(o => o.g === m.at.g && hypot(o.x - p.x, o.z - p.z) < .8)) { d = q; b = p; } } if (b) m.at = presetAt(b); } m.at = fit(m.at, list); list.push(m.at); place(m); } }
/** 擺人。at 是 { x, z, g }，旁邊有人就擠到最近的空位。 */
export function put(m, at) { if (!G.day || m.kind === 'sword' && indoor(at.g)) return false; m.at = fit(at, S.men.filter(o => o !== m).map(o => o.at)); m.raw = 0; place(m); pose(m); return true; }
/** 把弓弩手派到下一個沒人的箭孔，回傳那個箭孔。 */
export function station(m) {
  const L = IN.loops.filter(l => !l.idle), i = L.indexOf(loopAt(m.at)); if (!G.day || m.kind === 'sword') return null;
  for (let k = 1; k <= L.length; k++) { const l = L[(i + k) % L.length]; if (!S.men.some(o => o !== m && loopAt(o.at) === l)) { put(m, { x: l.x, z: l.z, g: l.g }); return l; } } return null;
}
/** 還在內院集合的新兵，照預設陣形排好。 */
/** 站位都有人了，弓弩手就擠到附近人最少的牆頂站位旁邊。 */
const roomy = m => { let b = null, n = 1e9; for (const p of POSTS) if (p.kind !== 'sword' && !p.yard && postOpen(p)) { const g = groupOf(p), at = fit(presetAt(p), S.men.filter(o => o !== m).map(o => o.at)); if (at.g !== g) continue; const c = S.men.filter(o => o !== m && o.at.g === g && hypot(o.at.x - p.x, o.at.z - p.z) < 2).length; if (c < n) { n = c; b = p; } } return b; };
export function muster() { for (const m of S.men) if (m.raw) { const p = POSTS.find(p => postOpen(p) && (p.kind === 'sword') === (m.kind === 'sword') && !hold(presetAt(p), .8)); if (p) put(m, presetAt(p)); else if (m.kind !== 'sword') { const q = roomy(m); if (q) put(m, presetAt(q)); } m.raw = 0; } save(); }
export const maxPort = () => S.stage < 1 ? 0 : 200 + 200 * S.up.port, maxDoor = () => 150 + 60 * S.stage + 130 * S.up.door + 100 * pathLevel('gate') + (R.lives('mason') ? 120 : 0);
export const postOpen = p => (p.st || 0) <= S.stage && (!p.only || p.only === S.stage) && (!p.need || S.up[p.need] > 0 || (p.id[0] === 'T' && S.stage > 2));

export function save() { if (G.sandbox || G.trial) return; /* 測試場景不動玩家的存檔 */ try { localStorage.setItem(KEY, JSON.stringify({ ...S, men: S.men.map(m => ({ at: m.at, raw: m.raw, vet: m.vet, kind: m.kind, cls: m.cls, name: m.name, from: m.from, served: m.served, kills: m.kills, shots: m.shots, hits: m.hits, downs: m.downs, memories: m.memories, seed: m.seed })) })); } catch (_) { } }
/** 開局的六個人：城門兩名、東西牆各一名弓箭手，內院兩名步兵。 */
const START = ['C1', 'Y1', 'WL2', 'WR2', 'C2', 'Y2'];
export function load(reset) {
  if (reset) { tidy(true); G.props = []; G.foes = []; G.gibs = []; }
  let d = null; if (!reset) try { d = JSON.parse(localStorage.getItem(KEY)); } catch (_) { }
  const f = fresh(); if (GRAND) Object.assign(f, { stage: 4, wave: 5, gold: 2600, plots: ['homes', 'farm', 'mill', 'smithy', 'market'], up: { ...f.up, homes: 2, farm: 2, mill: 2, smithy: 2, market: 2, barracks: 1 }, use: { ...f.use, farm: 'store' } }); for (const k in S) delete S[k]; Object.assign(S, f, d && d.v === 2 ? d : {}); S.up = { ...f.up, ...S.up }; S.heroes = d && d.v === 2 ? d.heroes : null; GW.mend(d); S.use = { ...f.use, ...S.use }; S.rooms = { ...f.rooms, ...S.rooms }; equipTowers(); restorePlots(); S.eng = { ...S.eng }; S.scars = { ...newScars(), ...S.scars }; while (S.campaign.length < WAVES.length) S.campaign.push(['rush', 'bows', 'flank'][random() * 3 | 0]); recall(); applyStage(S.stage); LAY.barr = S.up.barracks; LAY.watch = { L: S.up.watchL, R: S.up.watchR };
  const old = m => { const p = !m.at && POSTS.find(p => p.id === m.post); if (p) m.at = presetAt(p); delete m.post; return m.at && KIND[m.kind]; }; // 舊存檔記的是站位編號
  S.men = [...S.men, ...(S.hurt || [])].filter(old); for (const k of ['hurt', 'memorial', 'food']) delete S[k]; S.men = S.men.map(m => mkMan(m.kind, m.at, U.rename(m))); if (!d) for (const id of START) { const p = POSTS.find(p => p.id === id); if (p) S.men.push(mkMan(id[0] === 'Y' ? 'sword' : 'archer', presetAt(p))); } arrange();
  day(); if (GRAND && !d) garrison();
}
/** 新城一開始就有一隊守軍，剩下的錢由玩家決定怎麼用。 */
function garrison() { const L = POSTS.filter(q => postOpen(q)); for (let i = 0, n = 0; i < 90 && n < 14 && S.gold > 500; i++) if (hire(['archer', 'xbow', 'archer', 'sword'][n % 4], L[i * 7 % L.length].id)) n++; S.gold = 1200; arrange(true); save(); }
/** 買了會影響守軍的東西，馬上換裝、補滿體力。 */
function refit() { for (const m of S.men) { m.hp = m.max = manHp(m); m.look = null; } }
const manHp = m => KIND[m.kind].hp * U.of(m, 'hp') * 1.15 * D.vigor() * (m.kind === 'sword' && S.up && S.up.barracks ? 1.3 : 1) * (1 + .2 * (S.stage || 0)); // 每升一階，守軍裝備更好
const arm = m => { m.shield = m.kind === 'sword' && m.cls !== 'halberd' ? 1 : 0; m.spear = m.cls === 'spear' ? 1 : 0; m.two = m.cls === 'halberd' ? 1 : 0; };
/** 晉階：老兵、精銳花錢換成更強的兵種。 */
export const canPromote = (m, k) => G.day && S.men.includes(m) && U.paths(m).includes(k) && U.ripe(m, k, rank(m)) && S.gold >= U.CLASS[k].cost;
export const nextOf = m => U.paths(m).filter(k => canPromote(m, k));
export function promote(m, k) {
  if (!canPromote(m, k)) return false; S.gold -= U.CLASS[k].cost; m.cls = k; if (k === 'knight') m.name += '爵士'; arm(m); m.hp = m.max = manHp(m); m.look = null; pose(m); save(); return true;
}
function mkMan(kind, at, o = {}) {
  const m = { kind, at, name: newName(), served: 0, kills: 0, shots: 0, hits: 0, seed: random(), ...o, mine: 1, act: kind === 'sword' ? 'melee' : kind === 'xbow' ? 'xbow' : 'bow', st: 'look', tm: random() * 2, t: random() * 9, bias: 0, cd: 0, phase: 0 }; arm(m);
  m.hp = m.max = manHp(m); m.tier = S.stage; place(m); pose(m); return m;
}
export function place(m) { if (m.onDuty) { m.onDuty=false; m.mv=m.salute=0; } m.spot = m.lift = m.arrive = null; m.rock = 0; const p = m.pt = spotOf(m.at); m.x = p.x; m.z = p.z; m.y = p.y; m.yaw = p.face; m.zone = p.zone; }
export const rank = m => m.kills >= 15 ? 2 : m.kills >= 5 || m.vet ? 1 : 0; // vet：軍械庫訓練出來的，一來就是老兵
export const RANK = ['新兵', '老兵', '精銳'];
export const banners = [
  { name: '蒼藍星', color: '#23467b', sign: '✦' },
  { name: '赤焰日', color: '#932d25', sign: '☀' },
  { name: '松林峰', color: '#205644', sign: '▲' },
  { name: '暮紫月', color: '#56375f', sign: '☾' }
];
export function heraldry(name, banner) {
  const clean = name.trim();
  if (!G.day || !clean || clean.length > 12 || !Number.isInteger(banner) || !banners[banner]) return false;
  S.castleName = clean; S.banner = banner; save(); return true;
}
export function appoint(m) {
  if (!G.day || (m && (!S.men.includes(m) || !rank(m)))) return false;
  if (m && isCaptain(m)) return true;
  if (m && D.has('study') && S.captain != null) S.captain2 = m.seed; else S.captain = m ? m.seed : null;
  save(); return true;
}
/** 有書房時可以有兩位隊長。 */
export const isCaptain = m => m.seed === S.captain || m.seed === S.captain2;
const unseat = m => { for (const k of ['captain', 'captain2']) if (S[k] === m.seed) S[k] = null; };
export function relieve(m) { if (!G.day || !isCaptain(m)) return false; unseat(m); save(); return true; }
export function protectedByCaptain(m) {
  if (m.hero || isCaptain(m)) return false;
  return S.men.some(c => isCaptain(c) && hypot(c.x - m.x, c.y - m.y, c.z - m.z) <= 6);
}
function rollCall() {
  const promoted = [], stories = [];
  for (const m of [...S.men, ...G.bodies]) {
    m.served = (m.served || 0) + 1;
    const kills = m.kills - m.beforeKills, fell = (m.downs || 0) - m.beforeDowns;
    const moments = [];
    if (kills && !m.beforeKills) moments.push('第一次擊倒敵人');
    else if (kills >= 3) moments.push('一戰擊倒 ' + kills + ' 人');
    if (fell) moments.push(fell > 1 ? '負傷倒下 ' + fell + ' 次' : '在崗位上負傷');
    if (rank(m) > m.beforeRank) moments.push('升為' + RANK[rank(m)]);
    if (!moments.length && m.served === 1) moments.push('第一次守住城牆');
    if (moments.length) {
      const note = moments.join('，');
      m.memories = [{ wave: S.wave, note }, ...(m.memories || [])].slice(0,3);
      stories.push({ name:m.name, note, weight:moments.length*10 + (fell ? 5 : 0) + kills });
    }
    if (rank(m) > m.beforeRank) promoted.push(m.name + '升為' + RANK[rank(m)]);
  }
  return { promoted, story: stories.sort((a,b)=>b.weight-a.weight)[0] };
}


function day() { // 回到白天：整補、修門
  bury(true);   Object.assign(G, { day: true, endT: 0, nextBreachCall: 0, over: false, foes: [], arrows: [], teams: [], ladders: [], stones: [], spawn: [], stuck: G.stuck || [], bodies: [], gibs: [], props: G.props || [], t: G.t || 0, port: 0, portWant: 0, portHp: maxPort(), doorHp: maxDoor(), keepHp: D.maxKeep(), inner: 0, innerWant: 0, innerHp: W.maxInner(), trapped: 0, used: {}, drumT: 0, fell: 0, shake: 0, murderCd: 0, bayCd: {}, slow: 0, rout: 0, lull: 0, shots: [] });
  LAY.bays = bayList(S.up.hoard, S.stage); LAY.barb = S.stage ? S.up.barb : 0; LAY.inner = S.up.inner; LAY.murder = S.up.murder; G.barbHp = O.maxBarb(); O.porters(); G.cityHp = LAY.city ? C.maxCity() : 0; G.arch = GRAND ? [1, 1] : [0, 0]; C.townsfolk(); G.aides = []; D.garrison(); W.warders(); G.deeds = {}; G.risen = 0; G.rung = {}; G.haul = 0; if (S.men.length) arrange(); G.boulders = []; G.crewDid = {}; for (const m of S.men) m.rock = 0; engines();
  for (const m of S.men) { m.cheer = 0; m.job = null; m.away = 0; m.med = null; m.knee = 0; m.door = null; m.hp = m.max = manHp(m); if (m.tier !== S.stage) { m.tier = S.stage; m.look = null; } m.st = 'look'; m.target = null; m.crouch = 0; m.blind = 0; place(m); pose(m); }
  G.assemble(); A.pitch(); R.settle(); G.loot = [];
}
export const estates = Object.keys(UP).filter(k => UP[k].home);
export const plotLimit = () => PLOT_LIMIT[S.stage];
export const freePlot = () => PLOTS.findIndex((_, i) => i < plotLimit() && !S.plots[i]);
function restorePlots() {
  const old = Array.isArray(S.plots) ? S.plots : [];
  S.plots = PLOTS.map((_, i) => {
    const k = old[i];
    return estates.includes(k) && S.up[k] && old.indexOf(k) === i ? k : null;
  });
  for (const k of estates) if (S.up[k] && !S.plots.includes(k)) S.plots[S.plots.indexOf(null)] = k;
}
export function canRemove(i) {
  const k = S.plots[i];
  if (!G.day || !k || k === 'market' && S.guest === 'merc') return false; const n = S.up[k]; S.up[k] = 0; const c = cap(); S.up[k] = n; return force() <= c; // 拆了就養不起現在的守軍，不能拆
}
export function refund(i) {
  const k = S.plots[i];
  return k ? E.refundOf(k) : 0;
}
export function demolish(i) {
  if (!canRemove(i)) return false;
  const k = S.plots[i];
  S.gold += refund(i); S.up[k] = 0; S.plots[i] = null; if (S.guest === 'mason') S.guest = 'done';
  hooks.rebuild(k); save(); return true;
}
export function buy(k, plot) { const u = UP[k], l = S.up[k]; if (!G.day || l >= u.max || S.gold < price(k) || S.stage < needOf(k) || S.stage > (u.to ?? 9) || u.keep && l >= keepCap(k)) return false;
  if (u.home) {
    const i = plot ?? (l ? S.plots.indexOf(k) : freePlot());
    if (!Number.isInteger(i) || i < 0 || (l ? S.plots[i] !== k : i >= plotLimit() || S.plots[i])) return false;
    S.plots[i] = k;
  }
  S.gold -= price(k); S.up[k]++; if (u.home) { tidy(false, PLOTS[S.plots.indexOf(k)]); hooks.rebuild(k); save(); return true; } if (k === 'door') S.scars.door = S.scars.boards = 0; arrange(); refit(); G.portHp = maxPort(); G.doorHp = maxDoor(); G.keepHp = D.maxKeep(); G.innerHp = W.maxInner(); W.warders(); G.barbHp = O.maxBarb(); O.porters(); tidy(); if (u.city) { G.cityHp = C.maxCity(); C.townsfolk(); } hooks.rebuild(k); save(); return true; }
export function ascend() { // 升階：城堡整座換樣
  const n = STAGES[S.stage + 1]; if (!G.day || !n || !n.cost || S.gold < stagePrice(S.stage + 1)) return false; S.gold -= stagePrice(S.stage + 1); setStage(S.stage + 1); arrange(true);
  for (const p of [0, ['L1', 'R1'], ['L2', 'R2', 'R3'], ['TL1', 'TR1', 'TR2'], ['O1', 'O2', 'O3', 'O4']][S.stage]) if (force() < cap()) S.men.push(mkMan(p === 'R2' || p === 'TR2' ? 'xbow' : 'archer', fit(presetAt(POSTS.find(q => q.id === p)), S.men.map(m => m.at)), { vet: drilled() })); // 新城落成，有人來投奔
  save(); return true;
}
M.setup(mkMan, place, h => fit(h.at, S.men.map(m => m.at)));
export function build(slot, kind) { // 在槽位架設或換掉器具
  const s = SLOTS[slot]; if (!G.day || !MACH[slot] || !s || S.gold < price(kind) || S.eng[slot] === kind || (s.only && s.only !== kind)) return false; if (S.eng[slot]) S.gold += ENG[S.eng[slot]].cost >> 1; S.gold -= price(kind); S.eng[slot] = kind; engines(); hooks.rebuild(slot); save(); return true;
}
const drilled = () => D.has('armory') ? 1 : 0;
/** 宴會廳：兵額有空時，可能有人來投奔。 */
function guestsAtFeast() {
  if (!D.has('feast') || force() >= cap() || random() >= D.FEAST) return null;
  const kind = S.men.filter(m => m.kind === 'sword').length * 2 < S.men.length ? 'sword' : random() < .4 ? 'xbow' : 'archer';
  const m = mkMan(kind, fit({ x: 0, z: -11, g: 'yard' }, S.men.map(m => m.at)), { raw: 1, vet: drilled() }); S.men.push(m); return m.name + '（' + KIND[kind].n + '）';
}
function engines() { G.eng = Object.keys(S.eng).filter(k => MACH[k]).map(id => ({ id, kind: S.eng[id], x: SLOTS[id].at[0], y: SLOTS[id].at[1], z: SLOTS[id].at[2], yaw: 0, pitch: 0, load: 0, swing: 0 })); }
export function setStage(n) { S.stage = n; S.scars = newScars(); G.stuck = []; G.props = []; applyStage(n); day(); tidy(); }
/** 雇人。post 是預設站位編號（測試和機器人用），省略就到內院集合，等玩家擺。 */
/** 直接看大城堡：王城、蓋滿的內院、一隊守軍。G.trial 期間不寫存檔，回去後原本的進度還在。 */
export function showcase() {
  load(true); setStage(4); G.trial = 1; S.plots = ['homes', 'farm', 'mill', 'smithy', 'market']; Object.assign(S.up, { homes: 2, farm: 2, mill: 2, smithy: 2, market: 2, barracks: 1 }); S.use.farm = 'store'; S.wave = 12; S.gold = 2500;
  for (let i = 0; i < 40 && S.gold > 1500; i++) { const p = POSTS.filter(q => !S.men.some(m => m.at === q.id)); if (!p.length || !hire(i % 3 === 2 ? 'xbow' : 'archer', p[i % p.length].id)) break; } S.gold = 1500; arrange(true);
}
export function hire(kind, post) {
  const p = post && POSTS.find(p => p.id === post); const c = U.CLASS[kind], cost = U.wage(kind, KIND); if (!G.day || !U.open(kind) || S.gold < cost || force() >= cap() || (post && (!p || !postOpen(p) || hold(presetAt(p))))) return null;
  S.gold -= cost; const m = mkMan(c.kind, fit(p ? presetAt(p) : { x: 0, z: -11, g: 'yard' }, S.men.map(m => m.at)), { vet: drilled(), ...c.lv ? { cls: kind, served: U.NEED[c.lv].served } : {} }); if (kind === 'knight') m.name += '爵士'; m.raw = p ? 0 : 1; S.men.push(m); save(); return m;
}
/** 老兵免費加入，在內院集合。 */
export function enlist(kind, o = {}) { const m = mkMan(kind, fit({ x: 0, z: -11, g: 'yard' }, S.men.map(m => m.at)), { kills: 5, ...o }); m.raw = 1; S.men.push(m); return m; }
export const refundOf = m => U.total(m.cls || m.kind, KIND) >> 1;
export function dismiss(m) { if (!G.day || !S.men.includes(m)) return; unseat(m); S.men.splice(S.men.indexOf(m), 1); S.gold += refundOf(m); save(); }

const WIDE = 25, RUNGS = [16.5, 19.6, 14, 18.1, 15.2]; // 敵人散開的寬度、每面牆架梯的位置
/** 找一個沒有人在用的架梯位置，這面牆滿了就換另一面。 */
function rung(side) { for (const s of [side, side === 'L' ? 'R' : 'L']) for (const a of LAY.bays.length ? GAPS : RUNGS) { const x = s === 'L' ? -a : a; if (!G.ladders.some(l => !l.gone && l.x === x) && !G.teams.some(t => t.wx === x)) return { side: s, wx: a }; } return null; }
export function startWave() {
  if (!G.day || S.wave >= lastWave()) return; finish(); save(); hireMercs(); E.muster(); D.garrison(); G.innerHp = W.maxInner(); G.barbHp = O.maxBarb(); G.cityHp = LAY.city ? C.maxCity() : 0; G.arch = GRAND ? [1, 1] : [0, 0]; G.towned = 0; G.trapped = 0; { const at = G.warders; W.warders(); G.warders.forEach((o, i) => at[i] && Object.assign(o, { x: at[i].x, z: at[i].z, yaw: at[i].yaw })); } for (const m of S.men) { if (m.arrive || m.onDuty) { place(m); pose(m); } m.band = 0; m.beforeRank = rank(m); m.beforeKills = m.kills; m.beforeDowns = m.downs || 0; m.swing = 0; } G.day = false; const w = waveOf(S.wave), q = G.spawn, rush = w.tactic === 'rush', flank = w.tactic === 'flank'; G.t0 = G.t; G.waveKills = 0; G.rain = null; G.rainAt = G.t + 4; setMoat(LAY.city, LAY.barb);
  const put = (kind, n, t0, gap) => { for (let i = 0; i < n; i++) q.push({ t: max(.5, t0 + (i / 4 + rnd(-.9, .9)) * gap * max(.2, .5 - S.wave * .0275)), kind, x: rnd(-WIDE, WIDE), z: LAY.spawnZ + rnd(-3, 7) }); };
  for (let i = 0; i < w.rabble; i++) q.push({ t: 2 + (i / 8 | 0) * 5 + random() * 1.5, kind: 'militia', rabble: 1, x: ((i / 8 | 0) % 3 - 1) * 13 + rnd(-4, 4), z: LAY.spawnZ + rnd(-3, 4) }); // 炮灰：一群一群密集衝過來，一箭就倒
  put('shield', w.shields, 1, 5); put('militia', w.militia, rush || !w.s ? 1 : 4, rush ? 3 : 5.5); put('bow', w.bows, 3, 5); put('knight', w.knights, 13, 6);
  if (w.chief) q.push({ t: 12, kind: w.chief.kind, boss: w.chief, x: rnd(-6, 6), z: LAY.spawnZ }); // 等第一架雲梯先走，登城者才有梯子可爬
  for (let i = 0; i < w.ladders; i++) q.push({ t: (flank ? 1 : 5) + (i >> 1) * (flank ? 7 : 9) + random() * 3, team: 'ladder', side: (i + S.wave) % 2 ? 'R' : 'L' });
  for (let i = 0; i < (w.r || 0); i++) q.push({ t: (rush ? 5 : 11) + i * 22, team: 'ram' });
  for (let i = 0; i < A.trebs(S.wave); i++) q.push({ t: 14 + i * 25, team: 'treb', side: (i + S.wave) % 2 ? 'R' : 'L', wx: A.TREBX });
  BT.muster(q, w); G.cried = {}; F.muster(q, w.flank); q.sort((a, b) => a.t - b.t); A.depart(q);
  const vanguard=q.find(s=>!s.team && !s.fs && ['militia','shield','knight'].includes(s.kind) && !s.boss);
  if (vanguard) vanguard.standard=true;
  if (S.orcs) hooks.sfx('horde');
}
/** 傭兵只在這一波出現，不存檔，也不列入名冊。 */
function hireMercs() {
  if (S.guest !== 'merc') return;
  for (let i = 0; i < E.mercs(); i++) {
    const kind = ['xbow', 'sword', 'xbow'][i], p = POSTS.find(p => postOpen(p) && (p.kind === 'sword') === (kind === 'sword') && !hold(presetAt(p), .8));
    S.men.push(mkMan(kind, fit(p ? presetAt(p) : { x: 0, z: -11, g: 'yard' }, S.men.map(m => m.at)), { merc: 1, kills: 5 }));
  }
}
const tough = () => 1 + max(0, S.wave - 3) * .03 + max(0, S.wave - 6) * .08; // 越後面的敵人越精銳
export function toggleEnemy() {
  if (!G.day || G.over) return false;
  S.orcs = !S.orcs; A.pitch();
  save();
  return true;
}
const mkFoe = (...a) => { const f = bornFoe(...a); G.foes.push(f); return f; };
/** 敵弓手最近能站到哪。他們的弓不遠，要走到牆前面才射得到人。 */
const front = () => LAY.city ? CITY.z + 7 : LAY.barb ? 15 : 9;
export function bornFoe(kind, x, z, o = {}) {
  const d = FOE[kind], k = tough(), f = { kind, orc: S.orcs, ...d, dmg: d.dmg * (1 + (k - 1) * .6), max: d.hp * k, hp: d.hp * k, gold: Math.ceil(d.gold / k), x, z, y: 0, yaw: PI, zone: 'field', goal: kind === 'bow' || kind === 'drum' ? 'shoot' : 'gate', lane: rnd(-1.25, 1.25), act: kind === 'bow' ? 'bow' : kind === 'drum' ? 'drum' : 'melee', spear: kind === 'militia' && random() < .5 ? 1 : 0, phase: random() * 6, t: random() * 9, seed: random(), cd: 0, st: 'look', tm: 1, vx: 0, vz: 0, vy: 0, shHp: 95 * k, arrows: [], stand: front() + (kind === 'drum' ? rnd(8, 11) : rnd(1, 7)), ...o };
  if (f.orc) {
    f.build = (f.huge ? 1.42 : f.armor ? 1.28 : f.team ? 1.19 : kind === 'bow' ? .95 : kind === 'goblin' ? .82 : kind === 'flayed' ? .8 : 1.08) + .12 * f.seed;
    if (!f.team && kind === 'militia' && f.seed > .5) f.roar = .75;
  }
  f.sp *= rnd(.92, 1.1); pose(f); return f;
}

// ---- 彈道 ----
/** 用速度 v 從 p 打到 q 的低弧角度；打不到就用 45 度。 */
function solve(px, py, pz, qx, qy, qz, v) { const dx = qx - px, dz = qz - pz, d = hypot(dx, dz) || .01, h = qy - py, v2 = v * v, k = v2 * v2 - GRAV * (GRAV * d * d + 2 * h * v2), p = k < 0 ? PI / 4 : Math.atan2(v2 - Math.sqrt(k), GRAV * d); return { yaw: atan2(dx, dz), pitch: p, t: d / (v * cos(p)), ok: k >= 0 }; }
function lead(px, py, pz, f, part, v) { const at = PT[part] || PT.torso, j = f.j; let x = j[at * 3], y = j[at * 3 + 1] - (part === 'torso' ? .25 : 0), z = j[at * 3 + 2], a; if (part === 'leg') { x = (x + j[27]) / 2; y = (y + j[28]) / 2; z = (z + j[29]) / 2; } // 瞄大腿中段，走路時擺動最小
  const X = x, Y = y, Z = z; for (let i = 0; i < 3; i++) { a = solve(px, py, pz, x, y, z, v); x = X + f.vx * a.t; y = Y + f.vy * a.t; z = Z + f.vz * a.t; } return a; }
export const aimFrom = (o, f, part, v) => { const p = o.nook ? { x: o.nook.nx, z: o.nook.nz } : o, a = solve(p.x, o.y + 1.95, p.z, f.x, f.y + 1, f.z, v), [x, y, z] = muzzle(o, a.yaw); return lead(x, y, z, f, part, v); };
const PT = { head: 2, torso: 1, arm: 7, leg: 11 };
export function solid(x, y, z) { // 城堡擋箭的部分
  if (y > 0 && y < SIDE.h - .1 && abs(abs(x) - SIDE.x) < SIDE.t && z < (LAY.city ? CITY.z : LAY.wallZ) && z > (LAY.city ? CITY.back : LAY.back)) return true;
  if (LAY.city && y > 0 && z > -.4) { const a = abs(x); // 外城牆、塔和階梯牆
    if (y < CITY.h - .1 && (abs(z - CITY.z) < .95 && a < CITY.x + .9 || hypot(a - 4.5, z - CITY.z - .7) < 2 || !GRAND && hypot(a - CITY.spur, z - CITY.z - .7) < 2.1)) return a > 1.75 || y > 3.2 || G.cityHp > 0 && abs(z - CITY.z) < .2;
    if (!GRAND && abs(a - CITY.spur) < .85 && z < CITY.z && y < spurY(z) - .1) return true; }
  if (LAY.barb && z > .6 && z < 10.4 && y > 0 && y < BARB.h - .1) { const a = abs(x); if (a > 4.35 && a < 5.6) return true; if (z > 9 && a < 5.6) return a > 1.75 || y > 3.2 || G.barbHp > 0 && abs(z - BARB.gate) < .2; }
  if (z > .6 || y < 0) return false; const g = LAY.gate, r2 = (cx, cz) => hypot(x - cx, z - cz);
  if (LAY.stage >= 2 && y < TOWERH - .1 && (r2(-g.tx, g.tz) < g.r || r2(g.tx, g.tz) < g.r)) return true;
  if (LAY.stage === 0) { if (abs(x) < 2 && y < 4.2) return G.doorHp > 0 && abs(z - LAY.doorZ) < .2; }
  else if (abs(x) < (LAY.stage === 1 ? LAY.gateHalf : 3) && z > g.back && z < .5 && y < g.roof - .1) return y > 4.4 || abs(x) > 1.95 || (G.portHp > 0 && G.port > .5 && abs(z - LAY.portZ) < .2) || (G.doorHp > 0 && abs(z - LAY.doorZ) < .2);
  if (LAY.stage && abs(x) < LAY.keep.w && z < LAY.keep.front && z > LAY.keep.back) return y < KEEPTOP[LAY.stage] - .1;
  const a = abs(x); if (a > LAY.gateHalf && a < LAY.wallOut && abs(z - LAY.wallZ) < 1.15 && y < wallTop() - .1) return true;
  return false;
}
/** 箭一離弦就會撞上自己的城牆嗎？ */
export function walled(o, a, v, far = 1e9) { const c = cos(a.pitch) * v, dt = .5 / v; let [x, y, z] = muzzle(o, a.yaw), vy = sin(a.pitch) * v; const x0 = x, z0 = z; for (let i = 0; i < 130 && z < (LAY.city ? 22.2 : LAY.barb ? 10.6 : .6) && hypot(x - x0, z - z0) < far; i++) { x += sin(a.yaw) * c * dt; z += cos(a.yaw) * c * dt; vy -= GRAV * dt; y += vy * dt; if (solid(x, y, z)) return true; } return false; }
export function shoot(o, a, v, dmg, x) { const c = cos(a.pitch), [mx, my, mz] = muzzle(o, a.yaw); G.arrows.push({ x: mx, y: my, z: mz, vx: sin(a.yaw) * c * v, vy: sin(a.pitch) * v, vz: cos(a.yaw) * c * v, by: o, dmg, age: 0, from: { x: o.x, y: o.y, z: o.z }, ...x }); }
/** 箭射中時，依飛了多遠、高低差算剩下的力道。弩砲的巨箭（沒有 bow）不受影響。 */
function spend(a, m) { if (!a.bow || a.far) return; a.far = RG.force(a.bow, hypot(m.x - a.from.x, m.z - a.from.z), a.from.y - m.y); a.dmg *= a.far; }
/** 箭離手的位置。站在箭孔後面的人（nook），箭從牆外的孔口飛出去。 */
const muzzle = (o, yaw) => o.nook ? [o.nook.nx + sin(yaw) * .8, o.y + 1.95, o.nook.nz + cos(yaw) * .8] : [o.x + sin(yaw) * .8, o.y + 1.95, o.z + cos(yaw) * .8];
/** 從箭孔 l 看得到 f 嗎：要在孔的左右範圍內，中間沒有牆。 */
export const ARC = 1.05;
export function through(o, l, f, v) {
  const d = hypot(f.x - l.nx, f.z - l.nz); if (f.dead || d < .8 || !RG.can(o, f) || angDiff(atan2(f.x - l.nx, f.z - l.nz), l.face) > ARC) return false;
  const was = o.nook; o.nook = l; const a = aimFrom(o, f, 'torso', v), ok = a.ok && angDiff(a.yaw, l.face) < ARC + .1 && !walled(o, a, v, d - .9); o.nook = was; return ok;
}

function stepArrow(a, dt) {
  const v = hypot(a.vx, a.vy, a.vz), n = max(1, Math.ceil(dt * v / .6)), h = dt / n; // 一小步最多 .6 公尺，再快也不會穿過門板
  for (let i = 0; i < n; i++) {
    const x = a.x, y = a.y, z = a.z; a.vy -= (a.g || GRAV) * h; a.x += a.vx * h; a.y += a.vy * h; a.z += a.vz * h; a.age += h;
    if (a.by.mine) {
      let best = null, bf; for (const f of G.foes) { if (f.dead || (a.past && a.past === f) || (a.big && a.hits.has(f))) continue; const r = hitActor(f, x, y, z, a.x, a.y, a.z); if (r && (!best || r.s < best.s)) { best = r; bf = f; } }
      if (G.horde) { const o = G.horde.touch(x, y, z, a.x, a.y, a.z); if (o && (!best || o.h.s < best.s)) { best = o.h; bf = G.horde.join(o.f); } }
      const tm = ramHit(x, y, z, a.x, a.y, a.z); if (tm) { tm.hp -= a.dmg * (a.big ? .8 : tm.kind === 'sap' ? 0 : .12); hooks.sfx('wood', a); return true; }
      if (best) { a.x = x + (a.x - x) * best.s; a.y = y + (a.y - y) * best.s; a.z = z + (a.z - z) * best.s; spend(a, bf); const end = hitFoe(bf, best, a); if (a.big) { a.hits.add(bf); if (a.hits.size > 5) return true; } else { if (end && !(best.part !== 'shield' && a.thru-- > 0)) return true; if (end) a.dmg *= .75; a.past = bf; } }
    } else for (const m of [...G.heroes, ...S.men]) {
      if (m.dead || m.down > 0) continue; const r = hitActor(m, x, y, z, a.x, a.y, a.z); if (!r) continue;
      if (m.zone !== 'yard' && (a.y < m.y + 1.2 && !((m.zone === 'L' || m.zone === 'R') && bayOf(m) === null && gapAt(m.x)) || (m.crouch || 0) > .55) || r.part === 'shield' || ((m.zone === 'L' || m.zone === 'R') && random() < H.COVER[S.up.hoard]) || (m.zone === 'C' && random() < C.cover())) { hooks.sfx('stone', a); m.scare = 1; return true; }
      if (random() < U.of(m, 'block', 0)) { hooks.sfx('shield', a); hooks.fx('chip', a.x, a.y, a.z); return true; } // 背著的大盾擋下
      spend(a, m); hurtMan(m, a.dmg * (r.part === 'head' ? 2 : 1), a.by, r.part === 'head'); hooks.fx('blood', a.x, a.y, a.z); hooks.sfx('hit', a); return true;
    }
    const hit = a.by.mine ? solid : (x, y, z) => solid(x, y, z) || crest(x, y, z);
    if (a.age * v > 4 && hit(a.x, a.y, a.z)) { hooks.sfx('stone', a); hooks.fx('chip', a.x, a.y, a.z); if (!a.by.mine) scare(a); lodge(a, x, y, z, hit); return true; }
    if (a.y < 0) { a.y = 0; hooks.sfx('dirt', a); hooks.fx('dust', a.x, 0, a.z); stick(a); if (!a.by.mine) scare(a); return true; }
  }
  return a.age > 7;
}
const scare = a => { for (const m of S.men) if (!m.dead && hypot(m.x - a.x, m.z - a.z) < 3) m.scare = 1; };

function ramHit(x, y, z, X, Y, Z_) { for (const t of G.teams) if (t.kind === 'ram' && t.hp > 0) { if (y > 2.75 && Y <= 2.75 || (Y < 2.75 && Y > 1.9 && abs(x - t.x) >= 1.3)) if (abs(X - t.x) < 1.35 && abs(Z_ - t.z) < 2.3) return t; } else if (BT.covers(t, x, y, z, X, Y, Z_)) return t; return null; }

/** 射中身體時剛好穿進心肺的機會；BLEED 是每點箭傷每秒再流多少血，沒當場倒下的人也撐不久。 */
export const VITAL = .1, BLEED = .07;
function bleed(f, dt) { if (f.hp < f.max * .85) f.hp -= f.bleed * dt; if (f.hp <= 0) { f.fallDir = f.seed < .5 ? 1 : -1; f.imp = null; killFoe(f, f.bledBy, 'torso'); } }
/** 射死人的那一箭把整個人往箭飛的方向帶：弓推倒，弩和神射手的箭掀翻，重甲和巨漢推不太動。放開手腳前先算好，react.js 的 begin() 用。 */
function carry(f, h, a, bolt, hero) {
  const l = hypot(a.vx, a.vz) || 1, m = (a.big ? 7.5 : bolt ? 5.6 : hero ? 5.2 : 4.6) * (f.huge ? .3 : f.beast ? .5 : f.armor ? .62 : 1) * (.75 + random() * .55);
  return { part: h.part, b: h.bone, push: 1, x: a.vx / l * m, y: m * (bolt || a.big ? .3 : .16), z: a.vz / l * m };
}
/** 命中敵人。回傳 true 代表箭停在這裡。 */
function hitFoe(f, h, a) {
  const hero = !!a.by.hero, bolt = a.pierce, l = hypot(a.vx, a.vy, a.vz), dir = (a.vx * sin(f.yaw) + a.vz * cos(f.yaw)) / l;
  if (hero) a.by.via = a.big ? null : 'bow'; if (!hero) a.by.hits = (a.by.hits || 0) + (h.part !== 'shield');
  const kick = (part, v) => { f.imp = { part, b: h.bone, x: a.vx / l * v, y: max(0, a.vy / l) * v + v * .15, z: a.vz / l * v }; }, F = a.big ? 3 : bolt ? 1.7 : hero ? 1.5 : 1;
  if (h.part === 'shield') { hooks.sfx(hero ? 'heroThud' : 'shield', a); gash(f, a.x, a.y, a.z, 0, 0, 1); f.stag = max(f.stag || 0, a.dmg > 40 ? .45 : .25); f.stagDir = 1; const s = shieldOf(f), dx = a.x - s.x, dz = a.z - s.z; (f.sa ||= []).push({ x: dx * cos(f.yaw) - dz * sin(f.yaw), y: a.y - s.y, d: boneDir(f, a, l) }); if (f.sa.length > 5) f.sa.shift(); f.shHp -= a.dmg; if (f.shHp <= 0) { splitShield(f, a.vx / l * 3, a.vz / l * 3); f.stag = .7; hooks.fx('chips', s.x, s.y, s.z); hooks.sfx('splinter'); hooks.say(f, '盾牌裂開！', hero ? 'hot' : 'dim'); } else if (hero) hooks.say(f, '盾牌擋下', 'dim'); if (!bolt && a.dmg < 60) return true; a.dmg *= .55; return false; }
  const helm = !f.armor && helmOf(f); let k = { head: helm ? hero ? 1.6 : .8 : 2.6, torso: !hero && !f.armor && !f.huge && !f.boss && random() < VITAL ? 3 : 1, arm: .55, leg: .55 }[h.part]; /* 頭盔擋得住一箭，飛掉之後才致命 */ if (f.armor && !bolt) { k *= h.part === 'head' ? f.bare ? 1 : .55 : E.pierce(); const sharp = h.part !== 'head' && E.using('smithy', 'arrow'); if (sharp) E.tally('pierce'); hooks.sfx(sharp ? 'pierce' : hero ? 'heroPing' : 'metal', a); } if (!bolt) { const q = BT.shell(f, a, h.part); k *= q; if (q < .2) { hooks.sfx('metal', a); hooks.fx('spark', a.x, a.y, a.z, 0, 1); } }
  f.arrows.push({ b: h.bone, t: h.t, d: boneDir(f, a, l), bolt: bolt || a.big ? 1 : 0, big: a.big ? 1 : 0 }); if (f.arrows.length > 6) f.arrows.shift();
  if (f.zone === 'climb') k *= 2.2; /* 掛在梯上躲不開 */ if (hero && GW.has(a.by, 'hunt') && (f.armor || f.huge || f.boss)) a.dmg *= 1.6; f.hp -= a.dmg * k; if (!f.armor && !f.huge && !f.boss) { f.bleed = (f.bleed || 0) + a.dmg * k * BLEED; f.bledBy = a.by; } gash(f, a.x, a.y, a.z, a.vx / l, a.vz / l, 0, { arm: a.big ? 'bolt' : 'arrow', b: h.bone, t: h.t }); if (hero) { if (f.hp <= 0) hooks.sfx('heroKill', a); } if (!hero) hooks.sfx('hit', a); else if (!f.armor || bolt) hooks.sfx('heroArrow', a);
  f.stag = max(f.stag || 0, h.part === 'head' ? .5 : f.armor ? .12 : .3); f.stagDir = dir > 0 ? -1 : 1; f.jolt = h.part === 'arm' ? (h.bone === 3 || h.bone === 5 ? 1 : -1) * .7 : r2(.25); kick(h.part, 2.6 * F * (f.hp <= 0 ? 1.7 : 1)); flinch(f, h.part, a.vx / l, a.vz / l); const bits = []; if (h.part === 'head' && helmOf(f)) { doff(f, a.vx / l * 4.5, 3.6, a.vz / l * 4.5); bits.push('頭盔飛了！'); hooks.sfx('metal', a); }
  if (h.part === 'leg') { f.limp = 1; if (!f.team && f.zone !== 'climb' && !(f.kneelCd > G.t)) { f.kneel = f.armor || f.huge ? .8 : 1.5; f.kneelCd = G.t + 5; bits.push('腿部：跪倒'); } } if (h.part === 'arm') { f.weak = 1; if (f.zone === 'climb' && !f.boss && random() < .2) { f.hp = 0; bits.push('鬆手墜落！'); } else if (f.act === 'melee' && !f.unarmed && !f.team && !f.boss && !f.huge && (h.bone === 3 || h.bone === 5)) { disarm(f, a.vx / l * 2, a.vz / l * 2); bits.push('武器脫手'); } }
  if (f.hp <= 0) { f.fallDir = dir > 0 ? 1 : -1; f.imp = carry(f, h, a, bolt, hero); killFoe(f, a.by, h.part);
    // 力道夠大：一箭的傷害遠超過滿血，頭就直接爆開。弩砲的巨箭會把身體打斷
    const ux = a.vx / l, uz = a.vz / l; if (h.part === 'head' && (a.dmg * k >= f.max * 1.55 || f.huge)) { sever(f, ['pop'], ux, uz); if (hero) hooks.say({ x: f.x, y: f.y + .5, z: f.z }, '頭顱爆開！', 'hot'); } else if (a.big) h.part === 'arm' || h.part === 'leg' ? sever(f, [h.part + (h.bone % 2 ? 'R' : 'L')], ux, uz, 1.4) : sever(f, ['half'], ux, uz, 1.4);
    if (a.big && f.zone === 'field') {
      const speed = f.armor ? 2.6 : 5;
      f.falling = 1; f.vx = speed * a.vx / l; f.vz = speed * a.vz / l; f.vy = 2;
      hooks.sfx('heavy');
    }
    if (hero && h.part === 'head') { S.heads++; hooks.sfx('head', a); } } else if (hero && (a.by === G.sel || !a.by.auto)) hooks.say(f, bits[0] || (a.far < .6 ? '太遠了，力道不足' : null) || { head: '頭部！', torso: '命中', arm: '手臂：攻擊變弱', leg: '腿部：走不快' }[h.part], h.part === 'head' ? 'hot' : '');
  return true;
}
/** 中箭的反應：身體猛然一仰、叫一聲、沒穿重甲的退半步。ouch 由 1 退到 0，pose.js 依它擺動作。 */
function flinch(f, part, dx, dz) {
  if (f.hp <= 0) { hooks.fx('gore', f.x, f.y + 1.6, f.z, dx, dz); hooks.sfx('slay', f); return; }
  f.ouch = 1; f.ouchAt = part; if (f.armor && random() < .5 || random() < .25) { /* 悶不吭聲 */ } else hooks.sfx(f.orc ? 'orcOuch' : 'ouch', f);
  if (!f.team && f.zone === 'field' && !f.armor && !f.huge) f.shove = { x: dx * 2.2, z: dz * 2.2 };
}
const boneDir = (f, a, l) => { const s = sin(-f.yaw), c = cos(-f.yaw), x = a.vx / l, z = a.vz / l; return [x * c + z * s, a.vy / l, -x * s + z * c]; };
export function killFoe(f, by, part) {
  if (f.dead) return; f.how = part ? by && by.hero ? 'heroBow' : 'bow' : by && by.hero ? 'heroHit' : by && by.kind ? 'melee' : 'other'; f.dead = true; ruin(f); f.hp = 0; f.fall = 0.01; f.deadT = 0; f.target = null; S.gold += f.gold; S.kills++; G.waveKills++; if (f.boss) { const k = LT.drop(f); WL.slain(f, k && LT.LOOT[k].n); } if (by && by.hero && !(by.down > 0)) by.hp = min(100, by.hp + 8 * BN.lv('leech')); if (by && by.mine) by.kills = (by.kills || 0) + 1;
  if (by && by.hero && f.zone === 'climb') by.rungs = (by.rungs || 0) + 1; if (by && by.hero) { AR.gain(by.via); GW.earn(by, GW.worth(f)); const n = by.streak = G.t - (by.streakT ?? -9) < 4 ? (by.streak || 0) + 1 : 1; by.streakT = G.t; if (n > 1 && (n > 2 || !by.auto)) { hooks.say({ x: f.x, y: (f.y || 0) + .9, z: f.z }, n + ' 連殺！', 'combo'); hooks.sfx('heroCombo' + min(3, n - 1), f); } }
  if (f.zone === 'field' && O.inCourt(f)) E.tally('barb'); hooks.say(f, (by && by.hero && part === 'head' ? '爆頭 ' : '') + '+' + f.gold, 'gold'); hooks.sfx(f.orc ? 'groan' : 'die', f); if (f.team) f.team.crew = f.team.crew.filter(c => c !== f); f.team = null; if (f.zone === 'climb') { f.vy = 0; f.falling = 1; if (f.lad && f.lad.fs) f.vx = f.lad.fs * 1.6; else f.vz = 1.6; }
}
export const hurtFoe = (f, d, by) => { if (f.dead) return; f.hp -= d; f.stag = max(f.stag || 0, .3); f.stagDir = 1; f.ouch = 1; f.ouchAt = 'torso'; if (f.hp > 0) hooks.sfx(f.orc ? 'orcOuch' : 'ouch', f); else hooks.fx('gore', f.x, f.y + 1.6, f.z, 0, 0); if (by) knockAside(f, by); if (by && !f.team) { const dx = f.x - by.x, dz = f.z - by.z, q = hypot(dx, dz); if (q < 3) { const s = by.swing && MOVES[by.move] ? MOVES[by.move].side * 2 : 0, ux = dx / (q || 1), uz = dz / (q || 1); f.imp = { part: 'torso', b: 1, x: ux * 3.4 + uz * s, y: .8, z: uz * 3.4 - ux * s }; } /* 順著刀走的方向倒 */ } if (f.hp <= 0) { f.fallDir = -1; killFoe(f, by); } };
export function hurtMan(m, d, by, head) { if (m.dead) return; m.ouch = 1; m.ouchAt = head ? 'head' : 'torso'; const raw = (protectedByCaptain(m) ? d * .8 : d) * U.of(m, 'armor') * (m.hero ? GW.hurt(m) * (1 - .15 * BN.lv('skin')) * (LT.has('plates') ? .85 : 1) : 1 - .08 * BN.lv('guard')), k = E.toughShield(m) * (m.ward > G.t ? .6 : 1); m.hp -= raw * k; m.flash = 1; if (k < 1) { E.tally('shield', raw * (1 - k)); hooks.sfx('clang', m); } m.stag = .35; m.stagDir = 1; if (m.hero) { if (m === G.sel || !m.auto) hooks.say(m, by ? '中箭！' : '受傷！', 'hot'); if (m === G.sel) G.heroHurt = 1; hooks.sfx('heroHurt', m); if (m.hp <= 0 && !GW.holds(m)) { m.down = D.rest().t; m.hp = 60; m.draw = 0; hooks.say(m, m.name + '倒地，稍候起身', 'hot'); } } else if (m.hp <= 0) { m.dead = true; m.fall = .01; m.fallDir = -1; m.deadT = 0; G.bodies.push(m); S.men.splice(S.men.indexOf(m), 1); M.letGo(m); M.wound(m); ring('cry', m, 3); hooks.say(m, m.name + ' 倒下了', 'hot'); hooks.sfx('die', m); } else m.scare = .7; }

// ---- 守軍：弓箭手與弩手 ----
const canSee = f => !f.dead && !(LAY.stage > 0 && abs(f.x) < 2.3 && f.z < .5 && f.z > LAY.gate.back) && f.z < 72;
/** 射手看得到的敵人：場上的，加上大軍裡射得到的幾個。 */
export const prey = m => G.horde ? G.foes.concat(G.horde.prey(m)) : G.foes;
/** 這個人射一支箭的力道。 */
export const power = m => (m.kind === 'xbow' ? 46 : 16) * (1 + .12 * pathLevel('arrow')) * (1 + rank(m) * .15 + S.stage * .1) * D.attack() * U.of(m, 'dmg');
function pick(m) {
  const FOES = prey(m);
  if (m.nook) { let b = null, s = 1e9; const v = RG.BOWS[RG.bowOf(m)].v, L = FOES.filter(f => !f.dead).map(f => [hypot(f.x - m.x, f.z - m.z) - (f.zone === 'climb' ? 12 : 0) - (f.kind === 'bow' ? 5 : 0) + S.men.filter(o => o !== m && o.target === f).length * 5, f]).sort((a, b) => a[0] - b[0]).slice(0, 14); for (const [q, f] of L) if (q < s && through(m, m.nook, f, v)) { s = q; b = f; } return b; }
  const top = m.at.g === 'donjon', v = RG.BOWS[RG.bowOf(m)].v; let best = null, bs = 1e9;
  for (const f of FOES) {
    if (!canSee(f) || f === m.skip || (m.zone === 'yard' && (f.zone === 'field' || f.zone === 'climb'))) continue; const d = hypot(f.x - m.x, f.z - m.z); if (d < 2 || !RG.can(m, f)) continue; const a = atan2(f.x - m.x, f.z - m.z); if (m.zone !== 'yard' && m.zone !== 'B' && m.zone !== 'C' && f.zone !== 'yard' && angDiff(a, postOf(m).face) > 1.75 && !(f.fs && m.x * f.fs > 20)) continue; /* 角塔頂也顧得到自己那一側 */
    let s = d + ((f.seed * 97 + m.seed * 31) % 1) * 14; if (f.zone === 'climb' || f.zone === m.zone) s -= 16; else if (f.zone !== 'field') s -= 22; if (f.kind === 'bow') s -= 5; if (f.kind === 'drum') s -= 12; if (m.kind === 'xbow') s -= f.armor ? 18 : f.shield ? 9 : 0; else s += f.armor ? 16 : f.shield ? 6 : 0;
    for (const o of S.men) if (o !== m && o.target === f) s += 6; if (s < bs && !((top || m.blind || LAY.city && f.fs && !F.isSide(m.zone) || LAY.city && f.z > 0 && (f.z > 12) !== (m.zone === 'C') || LAY.barb && f.z > 0 && f.z < 14 && abs(f.x) < 9) && walled(m, aimFrom(m, f, 'torso', v), v))) { // 主塔頂常被城門塔擋住視線，只挑射得到的人
      bs = s; best = f; }
  }
  return best;
}
function shooter(m, dt) {
  if (m.st !== 'hold') m.volley = false; m.nook = !m.spot && m.at.g !== 'yard' && loopAt(m.at) || null; if (m.nook) m.scare = 0; const see = f => m.nook ? !f.dead : canSee(f);
  const xb = m.kind === 'xbow', sk = rank(m), foeHere = G.foes.find(f => !f.dead && f.zone === m.zone && hypot(f.x - m.x, f.z - m.z) < 2);
  m.tm -= dt; if (m.scare) { if (m.st !== 'duck' && random() < .75 - sk * .2) { m.st = 'duck'; m.tm = rnd(.5, 1.3); } m.scare = 0; }
  m.crouch += ((m.st === 'duck' ? 1 : m.st === 'nock' && G.foes.some(f => f.kind === 'bow' && !f.dead) ? .3 : 0) - m.crouch) * min(1, dt * 9);
  if (foeHere) { m.yaw = turn(m.yaw, atan2(foeHere.x - m.x, foeHere.z - m.z), dt * 7); m.raise = max(0, m.raise - dt * 4); m.draw = 0; m.act = 'melee'; m.cd -= dt; if (m.cd < 0) { m.cd = 1.3; blow(m, 2, () => { if (!inReach(m, foeHere)) return; bite(m, foeHere); hurtFoe(foeHere, 9 * bites(m, foeHere), m); }); } return; }
  { const g = LD.facing(m); if (g && LD.doorman(g.lad) === m) { m.yaw = turn(m.yaw, atan2(g.x - m.x, g.z - m.z), dt * 7); m.raise = max(0, m.raise - dt * 4); m.draw = m.wind = 0; m.act = 'melee'; m.cd -= dt; if (m.cd < 0) { m.cd = 1.3; fend(m, g); } return; } } // 剛好站在梯口，只好拔刀擋
  if (m.rain && lob(m, dt)) return;
  m.act = xb ? 'xbow' : 'bow'; const T = m.target; if (T && (!see(T))) { m.target = null; if (m.st === 'draw' || m.st === 'hold') { m.st = 'look'; m.tm = rnd(.3, .7); } }
  const bow = RG.bowOf(m), v = RG.BOWS[bow].v, aim = () => { const f = m.target, [x, y, z] = muzzle(m, m.yaw), a = lead(x, y, z, f, m.part, v); return a; };
  switch (m.st) {
    case 'duck': m.draw = max(0, m.draw - dt * 3); if (m.tm < 0) { m.st = m.loaded ? 'look' : 'nock'; m.tm = rnd(.4, .8); } break; // 弩手蹲下躲箭時停住，起來接著上弦
    case 'look': // 掃視戰場，看到人才轉身
      m.raise = max(0, (m.raise || 0) - dt * 2); m.draw = 0; m.reach = 0; m.yaw = turn(m.yaw, postOf(m).face + sin(m.t * .5 + m.seed * 20) * .7, dt * 1.2);
      if (m.tm < 0) { if (G.day) { m.tm = 1; break; } m.target = pick(m); if (m.target) { m.idle = 0; m.st = m.loaded ? 'turn' : 'nock'; m.tm = (rnd(.55, .85) - sk * .1) * U.of(m, 'slow'); m.part = random() < (sk > 1 ? .12 : 0) + U.of(m, 'head', 0) ? 'head' : m.target.shield && !xb && random() < .35 ? 'leg' : 'torso'; /* 一般人只瞄身體，老練的才挑頭 */ } else { m.idle = (m.idle || 0) + 1; m.tm = rnd(.3, .8); } } break;
    case 'nock': m.raise = max(0, (m.raise || 0) - dt * 3); if (xb) { const was = m.wind || 0; m.wind = min(1, was + dt / ((LOAD - sk * .45) * U.of(m, 'slow'))); if (was < .52 && m.wind >= .52) hooks.sfx('latch', m); if (m.wind < 1) break; m.tm = -1; } else m.reach = clamp(sin(clamp(m.tm / .7, 0, 1) * PI) * 1.3, 0, 1); if (m.tm < 0) { m.wind = 0; m.reach = 0; m.loaded = 1; m.st = 'turn'; if (!m.target) { m.st = 'look'; m.tm = .2; } } break;
    case 'turn': case 'draw': case 'hold': {
      if (!m.target) { m.st = 'look'; m.tm = .3; break; } const a = aim(), sway = (m.st === 'hold' ? .01 : .03) * (1.4 - sk * .35);
      m.yaw = turn(m.yaw, a.yaw + sin(m.t * 2.3 + m.seed * 9) * sway, dt * (m.st === 'turn' ? 4 : 2.6)); m.pitch = (m.pitch || 0) + (a.pitch + sin(m.t * 1.9) * sway - (m.pitch || 0)) * min(1, dt * 7);
      m.raise = min(1, (m.raise || 0) + dt * 3.2);
      if (m.volley) m.draw = min(1, m.draw + dt * 5);
      if (m.st === 'turn') { if (angDiff(m.yaw, a.yaw) < .12 && m.raise > .8) { m.st = 'draw'; m.draw = 0; } }
      else if (m.st === 'draw') { m.draw = min(1, m.draw + dt * (xb ? 3 : 1.5 + sk * .25) / U.of(m, 'slow')); if (m.draw >= 1) { m.st = 'hold'; m.tm = rnd(.2, .75) + (xb ? .25 : 0) + m.seed * .3; } }
      else if (m.tm < 0) {
        if (!a.ok || (m.nook ? !through(m, m.nook, m.target, v) : walled(m, a, v))) { if (a.ok) { const z = m.target.zone; if (z === 'field' || z === 'climb') m.blind = (m.blind || 0) + 1; else m.skip = m.target; } m.target = null; m.st = 'look'; m.tm = .3; break; } m.blind = 0;
        const sg = (.036 - sk * .008) * (xb ? .75 : 1) * U.of(m, 'sg') * (1 - min(.45, m.bias)); const e = RG.drift(bow, hypot(m.target.x - m.x, m.target.z - m.z), m.y - m.target.y); a.yaw += gauss() * sg * e; a.pitch += gauss() * sg * .8 * e; // 誤差來自手抖和提前量，連射同一人會修正
        shoot(m, a, v, power(m), { at: m.target, bow, pierce: xb, thru: U.of(m, 'thru', 0) }); m.shots++; m.bias = m.last === m.target ? m.bias + .15 : 0; m.last = m.target; m.loaded = 0; m.draw = 0; hooks.sfx(xb ? 'xbow' : 'bow', m);
        const level = pathLevel('arrow');
        const tower = abs(m.y - (S.stage > 2 ? CORNERH : WATCHH)) < .1 && hypot(abs(m.x) - LAY.wallOut, m.z - LAY.wallZ) < 3;
        // 保留目標，下一箭仍須通過視線、遮擋與存活檢查。
        if (tower && level >= 2 && !m.volley) {
          m.volley = true; m.tm = volleyDelay(level);
        } else {
          m.volley = false; m.st = 'follow'; m.tm = rnd(.35, .7);
        }
      } break;
    }
    case 'follow': if (m.tm < 0) { m.st = xb ? 'nock' : 'look'; m.tm = rnd(.05, .35); } break; // 放箭後停一下，看箭落在哪
    default: m.st = 'look';
  }
}

const go = (o, x, z, sp, dt, tr = 6) => { const dx = x - o.x, dz = z - o.z, d = hypot(dx, dz); if (d < .08) { o.mv = max(0, (o.mv || 0) - dt * 6); o.vx = o.vz = 0; return true; } const k = min(1, sp * dt / d); o.x += dx * k; o.z += dz * k; o.vx = dx / d * sp; o.vz = dz / d * sp; o.yaw = turn(o.yaw, atan2(dx, dz), dt * tr); o.mv = min(1, (o.mv || 0) + dt * 5); o.phase += dt * sp * 2.5; return false; };
/** 武器落下時，對方還活著而且沒跑掉才算打中。 */
const inReach = (m, f) => !f.dead && !(f.down > 0) && hypot(f.x - m.x, f.z - m.z) < 2.3 + (m.mine ? U.of(m, 'reach', 0) : 0) && abs(f.y - m.y) < 1.8;
/** 守軍的一擊。長槍和戟一次打到好幾個人，騎士和戟兵還會把人打退。 */
export function cleave(m, f, k = 1) {
  const dx = sin(m.yaw), dz = cos(m.yaw), R = 1.9 + U.of(m, 'reach', 0), more = G.foes.filter(o => o !== f && !o.dead && !o.team && o.zone === f.zone && abs(o.y - m.y) < 1 && hypot(o.x - m.x, o.z - m.z) < R && (o.x - m.x) * dx + (o.z - m.z) * dz > .5).slice(0, U.of(m, 'hits') - 1);
  [f, ...more].forEach((f, i) => { const how = howOf(m); if (random() > (f.shield ? how === 'chop' ? .32 : .4 : .2)) { const [ux, uz] = bite(m, f); hurtFoe(f, rnd(24, 34) * bites(m, f) * (1 + rank(m) * .15 + S.stage * .12) * D.attack() * U.of(m, 'dmg') * k * (i ? .7 : 1), m); if (U.of(m, 'push', 0) && !f.dead && !f.team) shove(f, dx, dz, U.of(m, 'push')); else reel(f, ux, uz, how === 'bash' ? .4 : .22); if (f.dead) slash(f, m.cls ? U.of(m, 'hits') > 1 ? 2 : 1 : 0, dx, dz, how === 'bash' ? 'mace' : null); } else if (f.shield) { bite(m, f, 'shield'); reel(f, dx, dz, .12); } else if (!i && !f.unarmed) bite(m, f, 'parry'); });
}
/** 在梯口打爬到面前的敵人。 */
export function fend(m, f) { blow(m, 2, () => { if (f.dead || f.zone !== 'climb') return; if (m.kind === 'sword') cleave(m, f, .55); /* 隔著垛口往下砍，使不上全力 */ else { bite(m, f); hurtFoe(f, 10 * bites(m, f), m); } if (f.dead) G.crewDid.rung = (G.crewDid.rung || 0) + 1; }); }
function footman(m, dt) {
  m.cd -= dt * D.haste(); const p = postOf(m), near = (list, r) => { let b = null, bd = r; for (const f of list) { const d = hypot(f.x - m.x, f.z - m.z); if (d < bd) { bd = d; b = f; } } return b; };
  const f = near(G.foes.filter(f => !f.dead && (f.zone === m.zone || (m.zone === 'yard' && f.zone === 'yard'))), m.zone === 'yard' ? 26 : 14);
  const g = f ? null : LD.facing(m); m.guard = f || g ? .9 : 0; if (m.swing) { m.swing += dt * 1.9 * D.haste(); if (m.swing > 1) m.swing = 0; }
  if (f) { const d = hypot(f.x - m.x, f.z - m.z); if (d > (m.cls === 'halberd' ? 1.35 : stance(m)) + U.of(m, 'reach', 0)) { const v = m.zone === 'B' ? O.corner(m, f) || f : m.side ? viaBay(m, f) || f : f; go(m, v.x, v.z, 2.9, dt); } else { m.mv = 0; m.yaw = turn(m.yaw, atan2(f.x - m.x, f.z - m.z), dt * 8); if (m.cd < 0) { m.cd = rnd(.9, 1.3); blow(m, 1.9 * D.haste(), () => { if (inReach(m, f)) cleave(m, f); }); } } return; }
  if (g) { m.mv = 0; m.act = 'melee'; m.yaw = turn(m.yaw, atan2(g.x - m.x, g.z - m.z), dt * 8); if (m.cd < 0) { m.cd = rnd(.9, 1.3); fend(m, g); } return; }
  m.act = 'melee'; const v = m.zone === 'B' ? O.corner(m, p) : p.side && viaBay(m, p); if (v) go(m, v.x, v.z, 2, dt); else if (go(m, p.x, p.z, 2, dt)) m.yaw = turn(m.yaw, p.face, dt * 3);
}

// ---- 敵軍 ----
function barrier(z) {
  { const b = C.cityGate(z); if (b) return b; }
  if (LAY.barb && G.barbHp > 0 && z > 10) return { z: BARB.gate + 1.35, k: 'barb' };
  if (z > LAY.portZ + .2 && G.port > .5 && G.portHp > 0) return { z: LAY.portZ + .85, k: 'port' }; if (z > W.INNER + .2 && G.inner > .5 && G.innerHp > 0) return { z: W.INNER + .85, k: 'inner' }; if (z > LAY.doorZ && G.doorHp > 0) return { z: LAY.doorZ + .95, k: 'door' }; return null;
}
function smash(k, d) {
  if (!(G[k + 'Hp'] > 0)) return; // 武器落下前，門已經被別人打破了
  if (k === 'door' && G.doorHp > maxDoor() / 3 && G.doorHp - d <= maxDoor() / 3 && G.doorHp > d) {
    hooks.alert(G.wood > 0 ? '城門告急！靠近門後修補' : '城門告急！木料用完，退守內院');
    hooks.sfx('alarm', { x: 0, y: 2, z: LAY.doorZ });
  }
  if (k === 'city') C.smashCity(d); else if (k === 'barb') { G.barbHp -= d * (1 - .15 * O.braced()); if (G.barbHp <= 0) { hooks.alert('外門破了！敵人擠進外堡'); hooks.fx('chips', 0, 1.8, BARB.gate); hooks.sfx('gateBreak'); hooks.sfx('alarm', { x: 0, y: 2, z: BARB.gate }); } }
  else if (k === 'inner') { G.innerHp -= d; if (G.innerHp <= 0) { hooks.say({ x: 0, y: 5, z: -4 }, '內閘被攻破！', 'hot'); hooks.fx('chips', 0, 2, W.INNER); hooks.sfx('gateBreak'); } } else if (k === 'port') { G.portHp -= d; if (G.portHp <= 0) { hooks.say({ x: 0, y: 5, z: 0 }, '閘門被攻破！', 'hot'); hooks.fx('chips', 0, 2, 0); } } else { G.doorHp -= d; G.shake = .25; if (G.doorHp <= 0) { hooks.say({ x: 0, y: 5, z: 0 }, '城門被攻破！', 'hot'); hooks.fx('chips', 0, 2, LAY.doorZ); hooks.sfx('gateBreak'); } }
  hooks.sfx('gateHit', { x: 0, y: 1, z: 0 });
}
/** 敵人 f 一下打在守軍 b 身上：步兵會用盾牌或兵器架開一部分。 */
function clash(f, b, d) { if (b.kind === 'sword' && random() < (howOf(f) === 'chop' ? .34 : .38)) return void bite(f, b, b.shield ? 'shield' : 'parry'); bite(f, b); BT.feast(f); knockAside(b, f); hurtMan(b, d * bites(f, b)); }
function strike(f, dt, fn) { f.cd -= dt * BT.roused(f); if (f.cd < 0) { f.cd = f.fast ? rnd(.45, .75) : f.huge ? rnd(1.7, 2.3) : rnd(1.1, 1.6); blow(f, f.fast || 1.8, () => fn(f.dmg * (f.weak ? .5 : 1))); } }
function fightMan(f, list, r, dt) { let b = null, bd = r; for (const m of list) { const d = hypot(m.x - f.x, m.z - f.z); if (d < bd) { bd = d; b = m; } } if (!b) return false; if (bd > (f.huge ? 1.9 : f.beast ? 1.3 : stance(f))) { const v = f.zone === 'B' ? O.corner(f, b) || b : f.zone === 'L' || f.zone === 'R' ? viaBay(f, b) || b : b; go(f, v.x, v.z, f.sp, dt); } else { f.mv = 0; f.yaw = turn(f.yaw, atan2(b.x - f.x, b.z - f.z), dt * 8); strike(f, dt, d => { if (f.huge) return void BT.sweep(f, list, d); if (!inReach(f, b)) return; if (f.beast) { hooks.sfx('snarl', f); BT.pounce(f, b); } clash(f, b, d); }); } return true; }
export function slowAt(z, x) {
  if (x !== undefined && wade(x, z) > .4) return .7; // 涉水過護城河
  if (S.up.stakes && z > 13 && z < 17.6) return .5;
  if (abs(z - LAY.screenZ) >= LAY.screenHalf) return 1;
  const level = pathLevel('gate');
  return level >= 2 ? .9 - level * .1 : 1;
}
/** 警報：同一種在 gap 秒內只響一次，才不會一直吵。 */
function ring(k, o, gap, id = '') { const n = k + id; if (G.t - (G.rung[n] ?? -99) < gap) return; G.rung[n] = G.t; hooks.sfx(k, o); }
const sideName = s => s === 'L' ? '西' : '東'; // 白天從城外看、戰鬥從城內看，左右會相反，所以用東西
const guards = z => { const L = S.men.filter(m => m.zone === z), H = G.heroes.filter(h => h.zone === z && !(h.down > 0)); return H.length ? L.concat(H) : L; };
/** 進城的敵人圍攻主塔。塔門前只擠得下幾個人，其他人在後面圍著等。 */
function siege(f, sp, dt) {
  const z = D.DOORZ() + 1.35; if (!f.siege && G.foes.filter(o => o.siege && !o.dead && o.zone === 'yard').length < D.FRONT) { const used = G.foes.filter(o => o.siege && !o.dead).map(o => o.slot); f.siege = 1; f.slot = [0, 1, 2, 3, 4, 5].find(i => !used.includes(i)) ?? 0; }
  if (!f.siege) { const a = (f.seed - .5) * 2.6, r = 4 + f.seed * 53 % 1 * 2.5, x = sin(a) * r, q = z + cos(a) * r; if (hypot(f.x - x, f.z - q) > .8) go(f, x, q, sp, dt); else { f.mv = 0; f.yaw = turn(f.yaw, PI, dt * 5); } return; }
  const x = (f.slot % 3 - 1) * .95 + (f.slot > 2 ? .4 : 0), q = z + (f.slot > 2 ? .75 : 0); if (hypot(f.x - x, f.z - q) > .35) return void go(f, x, q, sp, dt);
  f.mv = 0; f.yaw = turn(f.yaw, PI, dt * 8); strike(f, dt, () => {
    const p = G.keepHp / D.maxKeep(); G.keepHp = max(0, G.keepHp - (f.huge ? 10 : 3.5)); const now = G.keepHp / D.maxKeep(); hooks.sfx('gateHit', f); hooks.fx('chips', f.x, 1.6, D.DOORZ() + .1); G.shake = .12;
    if (p > .5 && now <= .5) { hooks.alert('主塔撐不住一半了！回來守塔門'); hooks.sfx('alarm', f); } if (p > .2 && now <= .2) { hooks.alert('塔門快破了！'); hooks.sfx('alarm', f); }
    if (G.keepHp <= 0 && !G.over) { hooks.sfx('gateBreak'); G.over = true; hooks.over(); }
  });
}
function foe(f, dt) {
  if (f.roar > 0) f.roar -= dt;
  f.t += dt; if (f.ouch > 0) f.ouch = max(0, f.ouch - dt / .55); if (f.stag > 0) f.stag = max(0, f.stag - dt); if (f.huge) f.stag = min(f.stag || 0, .14); if (f.swing && !f.team) { f.swing += dt * (f.fast || 1.8); if (f.swing > 1) f.swing = 0; }
  if (f.dead) { f.deadT += dt; f.mv = 0; if (!f.gone) ragdoll(f, dt); if (f.huge) BT.topple(f); return; } if (f.bleed) { bleed(f, dt); if (f.dead) return; }
  if (f.team) return; if (f.stag > .15) { f.mv = 0; f.vx = f.vz = f.vy = 0; return; }
  if (f.kd > 0) { f.kd -= dt; f.mv = 0; f.vx = f.vz = 0; f.guard = 0; f.raise = f.draw = 0; f.fall = f.kd > .8 ? min(1, (f.fall || 0) + dt * 4) : max(0, f.fall - dt / .8); if (f.kd <= 0) f.fall = 0; return; } // 被震倒，再爬起來
  if (f.kneel > 0) { f.kneel -= dt; f.knee = min(1, (f.knee || 0) + dt * 6); f.mv = 0; f.vx = f.vz = 0; f.guard = f.shield ? .35 : 0; f.raise = max(0, (f.raise || 0) - dt * 3); f.draw = 0; return; } f.knee = max(0, (f.knee || 0) - dt * 3);
  const sp = f.sp * (f.limp ? f.huge ? .75 : .5 : f.bleed && f.hp < f.max * .5 ? .75 : 1) * slowAt(f.z, f.x) * BT.roused(f); f.vy = 0; f.act = f.goal !== 'shoot' ? 'melee' : f.kind === 'drum' ? 'drum' : 'bow';
  if (f.goal === 'flee' && f.zone === 'field') { const q = F.leave(f) || O.leave(f) || C.flee(f); if (f.goal !== 'flee') return; if (q) return void go(f, q.x, q.z, sp * 1.7, dt); go(f, f.x, LAY.spawnZ - 2, sp * 1.7, dt); f.guard = 0; if (f.z > LAY.spawnZ - 8) { f.dead = true; f.gone = true; f.deadT = 99; f.y = -9; } return; }
  if (f.zone === 'C' || f.zone === 'cdn') return C.onWall(f, sp, dt, ACTS);
  if (F.isSide(f.zone) || f.zone === 'sdn') return F.onWall(f, sp, dt, ACTS);
  if (f.zone === 'field') {
    if (f.ranked && G.horde && G.horde.held(f)) { f.mv = max(0, (f.mv || 0) - dt * 4); f.vx = f.vz = 0; f.yaw = turn(f.yaw, PI, dt * 4); return; }
    if (GRAND && !f.huge && !f.beast && f.goal !== 'shoot') { const L = [...S.men, ...G.heroes].filter(m => m.zone === 'bail' && !m.lift && !(m.down > 0)); if (L.length && fightMan(f, L, 2.4, dt)) return; } // 撤退的人從身邊跑過就砍
    if (f.fs) return void F.step(f, sp, dt, ACTS);
    if (LAY.city && C.approach(f, sp, dt, ACTS)) return;
    if (f.goal === 'shoot') { if (f.z > f.stand) { go(f, f.x, f.stand - .1, sp, dt); f.guard = 0; return; } f.mv = 0; f.vx = f.vz = 0; return f.kind === 'drum' ? BT.beat(f, dt) : enemyBow(f, dt); }
    BT.scent(f); if (f.goal === 'climb') {
      const l = f.lad && !f.lad.gone ? f.lad : f.lad = pickLad(f); if (!l) { const Q = G.teams.filter(LD.usable); if (!Q.length) f.goal = 'gate'; const t = Q[f.seed * Q.length | 0], tx = t && t.x + f.lane * 5, tz = t && t.z + 3 + f.seed * 97 % 1 * 7; if (t && hypot(f.x - tx, f.z - tz) > 1) go(f, tx, tz, sp, dt); else { f.mv = 0; f.vx = f.vz = 0; } return; }
      { const q = O.skirt(f, l.x); if (q) return void go(f, q.x, q.z, sp, dt); }
      const Z0 = l.rubble ? l.foot : LAY.ladderFoot; if (f.rank > 2 && f.z > Z0 + 2.2) return loiter(f, l.x, Z0 + 2.2, f.rank - 3, 0, sp, dt); const dx = abs(f.x - l.x); if (f.z < .6 && abs(f.x) < 2.3) { f.goal = 'gate'; return; } if (blocked(f)) return;
      if (dx > .8) { go(f, f.z < 2.4 ? f.x : l.x + f.lane * .3, f.z < 2.4 ? 2.9 : 2.8, sp, dt); return; } // 先沿著牆外走到梯子前，再貼上去
      if (l.up < 1) { if (f.z > 1.2) go(f, l.x, 1.2, sp, dt); else { f.mv = 0; f.vx = f.vz = 0; } return; }
      if (go(f, l.x, Z0, sp, dt) && !G.foes.some(o => o !== f && o.zone === 'climb' && o.lad === l && o.s < (l.rubble ? .1 : .2))) { f.zone = 'climb'; f.s = 0; } return;
    }
    const b = barrier(f.z); f.guard = f.shield ? .95 : 0;
    if (LAY.barb) {
      if (f.stair || !f.huge && !f.beast && O.scale(f)) { if (!O.manned()) f.stair = 0; else { const s = G.barbSide; if (go(f, s * 3.45, BARB.stair, sp, dt)) { f.zone = 'bup'; f.s = f.stair = 0; } return; } }
      const q = O.toGate(f); if (q) return void go(f, q.x, q.z, sp, dt); if (b && f.rank > 13 && f.z > 11.8 && f.z < 17) return loiter(f, 0, 11.6, f.rank - 13, .42, sp, dt);
    } else if (b && f.rank > 13 && f.z > 2.5 && f.z < 14.5) return loiter(f, 0, 3, f.rank - 13, .42, sp, dt);
    if (blocked(f, 0)) { f.vx = f.vz = 0; return; }
    if (b && f.z <= b.z + .1) { f.mv = 0; f.vx = f.vz = 0; f.yaw = turn(f.yaw, PI, dt * 6); strike(f, dt, d => { smash(b.k, d * (f.kind === 'boar' ? .85 : .55)); if (f.huge) { hooks.sfx('heavy', f); hooks.fx('chips', f.x, 1.8, b.z - .6); G.shakeHit = max(G.shakeHit || 0, .16); } }); return; }
    if (f.z > 14.5) { if (f.wide === undefined) f.wide = f.x; const k = clamp((f.z - 12) / 26, 0, 1), dz = min(6, f.z - 13.6), aim = f.lane + (f.seed - .5) * 7, x = aim + (f.wide - aim) * k + sin(f.z * .22 + f.seed * 40) * 2.2 * k; go(f, clamp(x, f.x - dz * .9, f.x + dz * .9), f.z - dz, sp, dt); } else if ((f.z > .6 || abs(f.x) > 2.3) && abs(f.x - f.lane) > .4) go(f, f.z < 3 && !O.inCourt(f) ? f.x : f.lane, b && b.k === 'barb' ? b.z : LAY.barb && f.z < 3.6 ? 2 : 3.6, sp, dt); else go(f, f.lane, b ? b.z : LAY.gate.back - 1, sp, dt); // 圓塔凸在城門兩側，先到門前再進去
    f.y = 0; if (f.z < LAY.gate.back - .4) { f.zone = 'yard'; if (G.fell) hooks.alert('敵人攻進內院！'); else { G.fell = 1; hooks.alert('外牆失守！退守主塔，塔在城就在'); } ring('breach', f, 15); }
  } else if (f.zone === 'bup') { if (O.rungs(f, !f.dn, dt)) { if (f.dn) { f.zone = 'field'; f.y = 0; f.dn = 0; f.x *= .95; } else { f.zone = 'B'; ring('bell', f, 9, 'B'); } }
  } else if (f.zone === 'B') { f.y = BARB.h; f.guard = f.shield ? .8 : 0; if (fightMan(f, guards('B'), 18, dt)) return; const p = { x: (f.x < 0 ? -1 : 1) * 4.4, z: BARB.stair }, v = O.corner(f, p) || p; if (go(f, v.x, v.z, sp, dt) && v === p) { f.zone = 'bup'; f.s = 1; f.dn = 1; }
  } else if (f.zone === 'climb') {
    const l = f.lad, man = !l.rubble && f.s >= LD.HALT ? LD.doorman(l) : null; f.act = l.rubble || man ? 'melee' : 'climb'; f.perch = man ? 1 : 0; f.yaw = PI; f.mv = 0; f.guard = 0;
    if (man) strike(f, dt, d => { if (f.zone !== 'climb' || man.dead || man.down > 0) return; clash(f, man, d); }); // 梯口有人擋著：先打倒他
    else if (!G.foes.some(o => o !== f && o.lad === l && o.zone === 'climb' && !o.dead && o.s > f.s && o.s - f.s < (l.rubble ? .1 : .24))) { f.s += dt * LD.pace(l) * (l.rubble ? f.sp : f.fast ? 2.4 : f.armor ? 1.35 : 1.6) / l.len; f.vy = 1.1; if (l.rubble) { f.phase += dt * 6; f.mv = 1; } }
    if (!l.rubble) LD.cling(f, l, dt);
    if (l.fs) { if (F.climb(f, l)) { if (f.orc) { f.roar = .6; hooks.sfx(f.orc && !f.beast ? 'orcRoar' : 'snarl', f); } if (G.t - (G.sideCry ?? -99) > 6) { G.sideCry = G.t; hooks.alert('敵人登上' + (LAY.city ? '外城' : '') + F.nameOf(l.fs) + '側牆！'); } ring('bell', f, 12, l.side); } return; }
    f.x = l.x + (l.rubble ? f.lane * .9 : 0); f.y = f.s * (l.h - .1); { const z0 = l.foot ?? LAY.ladderFoot; f.z = z0 + .35 + (l.tz - z0) * f.s; } if (f.s >= 1) { if (l.city) { f.zone = 'C'; f.y = CITY.h; f.z = CITY.z + .2; if (f.orc) { f.roar = .6; hooks.sfx(f.orc && !f.beast ? 'orcRoar' : 'snarl', f); } if (G.t - (G.cityCry ?? -99) > 9) { G.cityCry = G.t; hooks.alert('敵人登上外城牆！'); } ring('bell', f, 12, 'C'); return; } if ((l.over = (l.over || 0) + 1) % 4 === 0) breach(l.x); f.zone = l.side; f.y = wallTop(S.up, l.side); f.z = LAY.wallZ + .2; if (f.orc) { f.roar = .6; hooks.sfx(f.orc && !f.beast ? 'orcRoar' : 'snarl', f); } hooks.alert('敵人登上' + sideName(l.side) + '牆！'); ring('bell', f, 12, l.side); }
  } else if (f.zone === 'L' || f.zone === 'R') {
    if (fightMan(f, guards(f.zone), 16, dt)) return; const v = viaBay(f, { x: 0, y: 0, z: -9 }); if (v) return void go(f, v.x, v.z, sp, dt); const s = f.zone === 'L' ? -1 : 1; if (go(f, s * LAY.stairX, LAY.wallZ - .9, sp, dt)) { f.from = f.zone; f.zone = 'stairs'; }
  } else if (f.zone === 'stairs') { const h = wallTop(S.up, f.from); f.act = 'melee'; if (fightMan(f, guards('stairs'), 1.3, dt)) return; go(f, f.x, LAY.wallZ - 2.2 - h, sp * .8, dt); f.y = clamp(h - (LAY.wallZ - 1.5 - f.z), 0, h); if (f.y <= .05) { f.y = 0; f.zone = 'yard'; if (!G.fell) { G.fell = 1; hooks.alert('敵人翻進內院！守住主塔'); } } }
  else { f.y = 0; f.guard = f.shield ? .8 : 0; if (fightMan(f, guards('yard'), f.siege ? 3 : f.fast ? 18 : 6, dt)) { f.siege = 0; return; } if (!F.inside(f, sp, dt, ACTS)) siege(f, sp, dt); }
}
const ACTS = { go, blocked: f => blocked(f), loiter: (...a) => loiter(...a), strike, smash, fightMan, ring, guards: z => guards(z), bow: (f, dt) => enemyBow(f, dt) };
/** 排隊的先後和站位：前幾個往前擠，其他人在梯子或城門前散成扇形等。 */
function queue(dt) {
  const gate = [], out = [], by = new Map(), walk = []; for (const l of G.ladders) by.set(l, []);
  for (const f of G.foes) { if (f.dead || f.team || f.zone !== 'field') continue; walk.push(f); f.rank = 0; if (f.goal === 'gate' && f.z < (LAY.city ? 60 : 40)) (C.outside(f) ? out : gate).push(f); else if (f.goal === 'climb' && f.lad && by.has(f.lad)) by.get(f.lad).push(f); }
  const near = (L, x, z) => { for (const f of L) f.qd = hypot(f.x - x, f.z - z); L.sort((a, b) => a.qd - b.qd).forEach((f, i) => f.rank = i); }; near(gate, 0, LAY.barb && G.barbHp > 0 ? 11 : 1); near(out, 0, CITY.z + 2); for (const [l, L] of by) { near(L, l.x, l.city ? CITY.z + 2 : 0); l.wait = L.length; for (const f of L) if (f.rank > 5 && G.ladders.length > 1 && random() < dt * .3) f.lad = null; }
  for (let i = 0; i < walk.length; i++) { const f = walk[i]; if (f.z < 4 && !f.fs) continue; for (let j = i + 1; j < walk.length; j++) { const o = walk[j], dx = f.x - o.x; if (dx > 1.3 || dx < -1.3 || o.z < 4 && !o.fs) continue; const dz = f.z - o.z, d = hypot(dx, dz); if (d > 1.3) continue; const k = (1.3 - d) * dt * 1.6 / (d || 1), px = dx * k || (random() - .5) * dt, pz = dz * k * .5; f.x += px; o.x -= px; f.z += pz; o.z -= pz; } } // 彼此保持距離，不疊在一起
  for (const f of walk) { if (F.hold(f)) continue; O.keepOut(f); C.hold(f); }
}
const pickLad = f => { let b = null, bd = 1e9; for (const l of G.ladders) if (!l.gone && !l.city && !l.fs) { const d = abs(f.x - l.x) + (l.wait || 0) * 2.5; if (d < bd) { bd = d; b = l; } } if (b) b.wait = (b.wait || 0) + 1; return b; };
/** 在 (x, z) 前面找自己的位置站著等，舉盾看著城牆。 */
function loiter(f, x, z, n, gap, sp, dt) { const s = f.seed * 2 - 1, a = Math.sign(s || 1) * (gap + abs(s) * (1.25 - gap)), r = 3 + Math.sqrt(max(0, n)) * 1.35, px = x + sin(a) * r, pz = z + cos(a) * r; if (hypot(px - f.x, pz - f.z) > 1.1) go(f, px, pz, sp, dt); else { f.mv = max(0, (f.mv || 0) - dt * 4); f.vx = f.vz = 0; f.yaw = turn(f.yaw, PI, dt * 4); } f.guard = f.shield ? .95 : 0; f.y = 0; }
function blocked(f) { // 前面有人就排隊
  for (const o of G.foes) if (o !== f && !o.dead && o.zone === 'field' && o.kind !== 'bow' && !(o.team && o.team.st === 'fire')) { const dz = f.z - o.z; if (dz > 0 && dz < 1.05 && abs(f.x - o.x) < .62 && (f.z < 16 || dz < .7)) { f.mv = max(0, (f.mv || 0) - .2); f.vx = f.vz = 0; return true; } }
  return false;
}
function enemyBow(f, dt) {
  f.tm -= dt; if (!f.target || f.target.dead || f.target.down > 0) { const near = f.fs ? [...S.men, ...G.heroes].filter(m => m.x * f.fs > SIDE.near && m.zone !== 'yard' && m.zone !== 'in' && !(m.down > 0)) : LAY.city && random() < .8 ? S.men.filter(m => m.zone === 'C') : [], L = (near.length ? near : [...S.men.filter(m => m.zone !== 'yard' && m.zone !== 'in' && m.at.g !== 'donjon'), ...G.heroes.filter(h => random() < .35 && !(h.down > 0) && h.zone !== 'yard' && h.zone !== 'stairs' && h.zone !== 'in')]).filter(m => RG.can(f, m)); f.target = L[random() * L.length | 0] || null; f.tm = rnd(.6, 1.8); f.st = 'nock'; }
  if (S.men.some(m => m.zone !== 'yard' && m.zone !== 'in' && !m.dead && !(m.down > 0))) f.lone = 0; else if ((f.lone = (f.lone || 0) + dt) > 12) { f.goal = 'gate'; return; } // 牆上的守軍都倒了，不會一直站在城外射英雄
  const m = f.target; if (!m) { f.raise = 0; f.bored = (f.bored || 0) + dt; if (f.bored > 2.5) { f.bored = 0; if (!f.fs && f.stand > front() + .5) f.stand = max(front(), f.stand - 3); else if ((f.shy = (f.shy || 0) + 1) > 2) { f.goal = 'gate'; if (f.fs) f.ret = 1; } } return; } f.bored = 0; // 沒有人可射，就跟著進攻
  const [x, y, z] = muzzle(f, f.yaw), a = solve(x, y, z, m.x, m.y + 2.05, m.z, RG.BOWS.foe.v); f.yaw = turn(f.yaw, a.yaw, dt * 4); f.pitch = a.pitch;
  if (f.st === 'nock') { f.raise = max(0, (f.raise || 0) - dt * 3); f.draw = 0; f.reach = clamp(f.tm, 0, 1); if (f.tm < 0) { f.st = 'draw'; f.reach = 0; } } else { f.raise = min(1, (f.raise || 0) + dt * 3); f.draw = min(1, (f.draw || 0) + dt * 1.1); if (f.draw >= 1) { const e = RG.drift('foe', hypot(m.x - f.x, m.z - f.z), f.y - m.y); a.yaw += gauss() * .02 * e; a.pitch += gauss() * .015 * e; shoot(f, a, RG.BOWS.foe.v, f.dmg * (f.weak ? .6 : 1) * 2, { bow: 'foe', at: f.target }); hooks.sfx('bow', f); f.st = 'nock'; f.tm = rnd(1.7, 3.2); f.draw = 0; if (random() < .35) f.target = null; } }
}
const SLOT = { ladder: [[0, -2.5], [0, -.9], [0, .8], [0, 2.5]], ram: [[-.85, -1.3], [.85, -1.3], [-.85, 1.4], [.85, 1.4]], treb: [[-1.5, 1.6], [1.5, 1.6], [-1.5, -.8], [1.5, -.8]] };
function mkTeam(s) { const t = { kind: s.team, side: s.side, wx: (s.side === 'L' ? -1 : 1) * (s.wx || 0), x: s.x ?? (s.team === 'ram' ? 0 : (s.side === 'L' ? -1 : 1) * rnd(8, 24)), z: s.gear ? s.z : LAY.spawnZ, hp: 260, st: 'march', tm: 0, crew: [], swing: 0, ...s.fs ? { fs: s.fs, wz: s.wz, yaw: PI } : {} }; for (let i = 0; i < 4; i++) { const f = mkFoe('militia', t.x, t.z, { team: t, slot: i, ...s.fs ? { fs: s.fs, goal: 'flank' } : {} }); t.crew.push(f); } G.teams.push(t); if (t.kind === 'ladder' && !t.fs) for (const f of G.foes) if (!f.team && !f.fs && f.kind !== 'bow' && !f.huge && !f.beast && f.goal === 'gate' && f.z > 24 && random() < .4) f.goal = 'climb'; if (t.kind === 'sap') t.hp = BT.SHED; hooks.alert(t.kind === 'sap' ? '挖牆工兵推著木棚出發了！' : t.kind === 'treb' ? '敵方投石車推出來了！' : t.kind === 'ram' ? '攻城槌出動！' : t.fs ? `雲梯隊繞向${F.nameOf(t.fs)}側牆！` : '雲梯隊朝' + sideName(t.side) + '牆前進！'); }
function team(t, dt) {
  if (t.left) return false; // 人都走了的投石車留在原地
  t.crew = t.crew.filter(f => !f.dead); const n = t.crew.length; if (t.hp <= 0) { hooks.fx('chips', t.x, 1.5, t.z); hooks.sfx('crash'); { const big = t.kind === 'treb', g = big ? 40 : 25; if (big && !t.mute) G.crewDid.treb = (G.crewDid.treb || 0) + 1; S.gold += g; hooks.say({ x: t.x, y: 3, z: t.z }, `${{ treb: '投石車', ram: '攻城槌', sap: '挖牆木棚' }[t.kind]}損毀 +${g}`, 'gold'); } if (t.kind === 'ram' || t.kind === 'sap') {
      G.shakeHit = .38;
      for (const f of t.crew) { f.kd = 1.6; f.stag = 0; f.fallDir = -1; f.yaw = atan2(t.x - f.x, t.z - f.z); }
    }
    release(t); return true; }
  // 補人時，已經走進城門通道的人不去扛梯子，不然會直線穿過塔樓
  t.need = (t.need || 0) - dt; if (t.kind === 'treb' && !n && !t.mute) { t.mute = 1; if (!G.rout) G.crewDid.treb = (G.crewDid.treb || 0) + 1; hooks.say({ x: t.x, y: 3, z: t.z }, '投石車沒人操作了', 'hot'); } if (n < 4 && t.need < 0 && t.kind !== 'treb') { t.need = t.down || t.lad ? 1.2 : 2.5; let b = null, d = t.down ? 20 : 14; for (const f of G.foes.filter(LD.carriers(t))) { const q = hypot(f.x - t.x, f.z - t.z) - (t.down && f.goal === 'climb' ? 5 : 0); if (q < d && (t.fs || t.kind !== 'ladder' || f.z > .6 || abs(f.x) > 2.6) && (t.fs || t.z > 3 || f.z > 3 || abs(f.x - t.x) < 2.3)) { d = q; b = f; } } if (b) { b.team = t; b.slot = [0, 1, 2, 3].find(i => !t.crew.some(c => c.slot === i)); t.crew.push(b); t.idle = 0; } else if (!n) { t.idle = (t.idle || 0) + t.need; if (t.kind === 'ladder') { if (t.lad) return true; t.down = 1; } else if (t.idle > 9 || !G.foes.some(f => !f.dead && f.kind === 'militia')) return true; } }
  if (t.kind === 'ladder') { // 一個人搬不動長梯，等不到幫手就放下，改攻城門
    if (n > 1) t.down = t.solo = 0; else if (n && (t.solo = (t.solo || 0) + dt) > 12) { t.crew[0].goal = 'gate'; release(t); t.solo = 0; t.down = 1; t.need = 8; return !!t.lad; }
  }
  let v = n > (t.kind === 'ladder') ? (t.kind === 'ram' ? 1.7 : t.kind === 'treb' ? 1.9 : t.kind === 'sap' ? 2 : 3.5) * (.5 + .125 * n) * slowAt(t.z, t.x) : 0; if (t.pace < v) v = t.pace; let vx = 0, vz = 0;
  const mvTo = (x, z) => { const dx = x - t.x, dz = z - t.z, d = hypot(dx, dz); if (d < .1) return true; const k = min(1, v * dt / d); t.x += dx * k; t.z += dz * k; if (GRAND) roundHut(t); if (d) { vx = dx / d * v; vz = dz / d * v; } return false; };
  if (t.kind === 'sap') return BT.dig(t, n, dt, mvTo, ACTS);
  if (t.fs) return F.team(t, n, dt, mvTo, ACTS);
  if (t.kind === 'treb') { if (A.trebStep(t, n, dt, mvTo)) { release(t); t.left = 1; return false; } }
  else if (t.kind === 'ram') {
    const b = barrier(t.z - 3), stop = b ? b.z + 2.6 : LAY.gate.back - 4; if (n && t.z > stop + .12) mvTo(0, t.z > 16 ? max(15, t.z - 5) : stop); else if (n && b) { t.swing += dt / 2.5; if (t.swing >= 1) { t.swing = 0; smash(b.k, 34); G.shakeHit = max(G.shakeHit || 0, .26); hooks.sfx('impact'); hooks.fx('dust', 0, .5, b.z); hooks.fx('chip', 0, 1.6, b.z - .8); } }
    if (!b && t.z <= stop + .15) { release(t); return true; }
  } else {
    const c = t.st === 'march' && n ? C.carry(t, mvTo) : null; if (c === 'full') { for (const f of t.crew) f.goal = 'climb'; release(t); t.idle = 99; t.need = 9; t.down = 1; return false; }
    if (c === 'raise') { t.st = 'raise'; t.lad = { city: 1, wx: t.wx, x: t.cx, side: 'C', up: 0, h: CITY.h + 1.1, foot: CITY.z + 3.3, tz: CITY.z + 1.05, len: CITY.h + 1.7 }; G.ladders.push(t.lad); }
    else if (!c && t.st === 'march') { if (n && mvTo(t.wx, 2.4)) { t.st = 'raise'; const h = wallTop(S.up, t.side) + 1.1; t.lad = { wx: t.wx, x: t.wx, side: t.side, up: 0, h, tz: LAY.wallZ + 1.05, len: h + .6 }; G.ladders.push(t.lad); } }
    else if (t.st === 'raise') { t.lad.up = min(1, t.lad.up + (n > 1 ? dt * (.1 + n * .11) : 0)); if (t.lad.up >= 1) { if (!t.lad.city) breach(t.lad.x); for (const f of t.crew) { f.goal = 'climb'; f.lad = t.lad; } release(t); hooks.alert('雲梯架上' + (t.lad.city ? '外城' : sideName(t.side)) + '牆！'); ring('ladder', t.lad, 2); return true; } }
  }
  for (const f of t.crew) { const o = SLOT[t.kind][f.slot], x = t.x + o[0], z = t.z + o[1], far = hypot(x - f.x, z - f.z) > .5; if (far) go(f, x, t.kind === 'ram' && z < 2.4 && f.z > 1 && abs(f.x - x) > .6 ? 2.6 : z, 3.2, dt); else { f.x = x; f.z = z; f.vx = vx; f.vz = vz; const m = hypot(vx, vz); f.mv = m > .1 ? 1 : 0; f.phase += dt * m * 2.5; f.yaw = turn(f.yaw, m > .1 ? atan2(vx, vz) : PI, dt * 5); } f.act = t.kind !== 'ladder' ? 'push' : t.st === 'raise' ? 'push' : 'carry'; }
  return false;
}
function release(t) { for (const f of t.crew) { f.team = null; f.swing = 0; if (t.kind !== 'ladder') f.goal = f.fs ? 'flank' : 'gate'; } t.crew = []; }

// ---- 城門機關 ----
export function togglePort() { if (G.portHp <= 0 || G.over) return; if (!G.portWant && G.teams.some(t => t.kind === 'ram' && abs(t.z - LAY.portZ) < 2.6)) return hooks.say({ x: 0, y: 5, z: 0 }, '攻城槌卡住閘門', 'hot'); G.portWant = G.portWant ? 0 : 1; hooks.sfx('chain'); }
export function dropStones() { if (!S.up.murder || G.murderCd > 0 || G.day) return false; G.murderCd = 13; const Z = [...W.HOLEZ, 1.1]; for (let i = 0; i < 12; i++) G.stones.push({ x: ((i >> 2) - 1) * 1.05 + rnd(-.15, .15), y: 4.6 + random() * 2.5, z: Z[i % 4] + rnd(-.12, .12), vy: 0, r: rnd(.2, .36) * E.stoneK() }); hooks.sfx('chain'); }
function gate(dt) {
  const p0 = G.port; G.port = clamp(G.port + (G.portWant ? dt / .32 : -dt / 2.6), 0, 1);
  if (p0 < 1 && G.port >= 1 && G.portHp > 0) { hooks.sfx('crash'); hooks.fx('dust', 0, .1, LAY.portZ); for (const f of G.foes) if (!f.dead && f.zone === 'field' && abs(f.z - LAY.portZ) < .75 && abs(f.x) < 2.2) { hooks.fx('blood', f.x, 1.4, f.z); hooks.say(f, '閘門壓中', 'hot'); hurtFoe(f, 160, null); } }
  G.murderCd = max(0, G.murderCd - dt * (1 + .3 * BN.lv('stone'))); G.shake = max(0, G.shake - dt);
  G.stones = G.stones.filter(s => { s.vy -= 16 * dt; s.y += s.vy * dt; if (s.vx !== undefined && !s.done) { s.x += s.vx * dt; s.z += s.vz * dt; } if (s.done) { s.done += dt; return s.done < 6; } if (BT.dent(s)) return true; for (const f of G.foes) if (!f.dead && H.strikes(s, f, .75 * E.stoneK())) { if (s.hit) { if (s.hit.has(f)) continue; s.hit.add(f); } gash(f, f.x, f.y + 1.6, f.z, 0, 0, 0, { arm: 'stone' }); hurtFoe(f, (s.dmg || 65) * E.stoneK() * (f.huge && s.hit ? 2.4 : 1), s.by || null); H.struck(s, f); if (f.dead) { f.how = 'stone'; burst(f, r2(.6), r2(.6), 1.1); E.tally('stone'); } } for (const t of G.teams) if (t.kind === 'ram' && abs(s.z - t.z) < 2.6 && s.y < 2.8 && !s.r2) { s.r2 = 1; t.hp -= 30; hooks.sfx('wood', s); } if (s.y < s.r) { s.y = s.r; s.vy = 0; s.done = .01; hooks.sfx('stone', s); hooks.fx('chip', s.x, .1, s.z); } return true; });
  for (const s of G.stones) if (s.done) { s.y = s.r; s.vy = 0; }
  G.ladders = G.ladders.filter(l => { if (l.gone) { l.up -= dt * 1.1; if (l.up < 0) { hooks.fx('dust', l.fs ? l.x + l.fs * 4 : l.x, 0, l.fs ? l.z : l.city ? 27 : 3); LD.drop(l); return false; } } else if (l.up < 1 && !G.teams.some(t => t.lad === l)) { l.gone = 1; } // 架梯的人死光了，梯子自己倒下
    return true; });
}

// ---- 英雄的弓 ----
/** 英雄拉滿弓射 f 的某個部位，要用什麼角度。 */
export function heroAim({ f, part }, h = G.hero) {
  const v = RG.BOWS.hero.v, from = yaw => lead(...muzzle(h, yaw), f, part, v); if (h.nook) { let a = from(atan2(f.x - h.nook.nx, f.z - h.nook.nz)); for (let i = 0; i < 4; i++) a = from(a.yaw); return { ...a, v }; } return { ...from(from(h.yaw).yaw), v }; // 轉身後手的位置會變，所以算兩次
}
export function foresee(a, h = G.hero) { // 先把這一箭飛完，回傳會射中敵人的哪個部位，射不到就是 null
  const c = cos(a.pitch); let [x, y, z] = muzzle(h, a.yaw), vx = sin(a.yaw) * c * a.v, vy = sin(a.pitch) * a.v, vz = cos(a.yaw) * c * a.v, t = 0; const dt = .8 / a.v;
  while (t < 4) { const X = x, Y = y, Z = z; vy -= GRAV * dt; x += vx * dt; y += vy * dt; z += vz * dt; let b = null; for (const f of G.foes) if (!f.dead) { const ox = f.vx * t, oy = f.vy * t, oz = f.vz * t, r = hitActor(f, X - ox, Y - oy, Z - oz, x - ox, y - oy, z - oz); if (r && (!b || r.s < b.s)) b = r; } if (!b && G.horde) b = G.horde.touch(X, Y, Z, x, y, z)?.h; if (ramHit(X, Y, Z, x, y, z)) return null; if (b) return b.part; if (y < 0 || solid(x, y, z)) return null; t += dt; }
  return null;
}
/** 四位英雄跟著城堡一起變強。 */
export const grown = h => h.auto ? GROW[S.stage] : 1;
export const bowPower = h => GW.bow(h) * AR.power('bow');
export function heroRelease(a, h = G.hero) { const hv = AR.heavy(h), P = bowPower(h), big = h.heavies > 0 || hv ? 2 : 1; if (h.heavies > 0) h.heavies--; shoot(h, a, a.v, 44 * big * P, { bow: 'hero', thru: BN.lv('pierce') + hv + (LT.has('hawk') ? 1 : 0) + (GW.has(h, 'thread') ? 1 : 0), ...hv ? { gold: 1 } : {} }); for (let i = 0; i < BN.lv('twin'); i++) shoot(h, { ...a, yaw: a.yaw + (i ? -.035 : .035) }, a.v, 26 * P, { bow: 'hero', thru: BN.lv('pierce') }); h.draw = 0; h.cool = .42; h.shots = (h.shots || 0) + 1; hooks.sfx('heroBow', h); }
function hero(h, dt) { h.t += dt; if (h.show) { h.yaw0 ??= h.yaw; h.yaw = .1; h.act = 'melee'; h.poise = 1; h.two = GW.armOf(h) !== 'sword'; } pose(h); } // 白天站著，戰鬥時由 hero.js 接手

/** 水井和旗座擋路，貼著邊繞過去。 */
const skirt = (o, r = 1.3) => { if (o.zone !== 'yard' || o.dead) return; for (const [x, z] of [[7.5, -14], [LAY.flag.x, LAY.flag.z]]) { const dx = o.x - x, dz = o.z - z, d = hypot(dx, dz) || .01; if (d < r) { o.x = x + dx / d * r + dz / d * .03; o.z = z + dz / d * r - dx / d * .03; } } };
/** 倖存者幹活的攤子也擋路。 */
const detour = f => { if (!f.dead) for (const [x, z] of R.props()) { const dx = f.x - x, dz = f.z - z - .9, d = hypot(dx, dz) || .01; if (d < 1) { f.x += dx / d * (1 - d) + dz / d * .03; f.z += dz / d * (1 - d) - dx / d * .03; } } };
export function step(dt) {
  G.t += dt; for (const h of G.heroes) land(h, dt); for (const m of S.men) { if (G.day) m.blow = null; land(m, dt); } for (const f of G.foes) land(f, dt); for (const m of G.bodies) land(m, dt); if (G.fight && !G.day) G.fight(dt); else for (const h of G.heroes) hero(h, dt); gate(dt); if (G.plan) G.plan(dt);
  for (const h of G.heroes) if (h.ouch > 0) h.ouch = max(0, h.ouch - dt / .55);
  R.step(dt); for (const m of [...S.men]) { m.t += dt; if (m.arrive) { R.walk(m, dt); if (!m.arrive) place(m); pose(m); continue; } if (m.ouch > 0) m.ouch = max(0, m.ouch - dt / .55); m.stag = max(0, (m.stag || 0) - dt); if (m.swing && m.kind !== 'sword' && !m.away) { m.swing += dt * 2; if (m.swing > 1) m.swing = 0; } if (G.crew && G.crew(m, dt)) { if (!G.day) skirt(m, m.job && m.job.k === 'med' ? 1 : 1.3); pose(m); continue; } if (G.day && m.kind === 'sword') {
      // 原地操練，不改站位或造成傷害。
      const phase = (m.t + m.seed * 7) % 9;
      const was = m.swing; m.swing = phase < 1.6 ? (phase % .8) / .8 : 0; if (m.swing < was || !m.move) nextMove(m); m.poise = phase < 3 ? 1 : 0; // 白天操練
    } else if (m.kind === 'sword') footman(m, dt);
    else shooter(m, dt * D.haste() * C.supplied(m));
    if (G.endT>0 && !m.dead && !m.job && !m.away && !m.swing && !m.med) {
      const t=G.endT-m.seed*.43;
      m.cheer=max(0,min(1,t*4,(1.85-t)*3))*(.88+.12*Math.sin(t*10));
    }
    if (!G.day) skirt(m); else duty(m,S.men,G.hero,G.t,dt,S.scars.wall); pose(m); }
  if (!G.day) D.loops(dt); W.wardersStep(dt); H.wallStep(dt); O.portersStep(dt); C.townStep(dt);
  for (const m of G.aides) skirt(m, 1); for (const m of [...G.bodies]) { m.deadT += dt; if (!M.patient(m, dt)) ragdoll(m, dt); } stepProps(dt); gibsStep(dt); deadStep(dt);
  if (G.day) return mend(dt); rain(dt); watchDoor(); const wt = G.t - G.t0;
  // 架位都有梯子了，後來的雲梯隊就空手去爬現成的
  let alive = 0; for (const f of G.foes) if (!f.dead && !f.ranked) alive++; // 大軍裡受傷還排在隊伍中的不佔名額
  while (G.spawn.length && G.spawn[0].t <= wt && alive < FIELD) { alive += G.spawn[0].team ? 4 : 1; const s = G.spawn.shift(); if ((s.team === 'ladder' || s.team === 'sap') && s.fs) { s.wz = F.berth(s.fs); if (s.wz === null) { for (let i = 0; i < 4; i++) mkFoe('militia', s.x + i, s.z || LAY.spawnZ, { fs: s.fs, goal: 'flank' }); continue; } } else if ((s.team === 'ladder' || s.team === 'sap') && !s.wx) { const r = rung(s.side); if (!r) { for (let i = 0; i < 4; i++) mkFoe('militia', (s.x ?? 0) + i, s.z || LAY.spawnZ).goal = 'climb'; continue; } Object.assign(s, r); } if (s.team) mkTeam(s); else { const f = mkFoe(s.kind, s.x, s.z || LAY.spawnZ, { ...s.who ? { seed: s.who.seed, spear: s.who.spear } : {}, ...s.fs ? { fs: s.fs, goal: s.kind === 'bow' ? 'shoot' : 'flank' } : {} }); if (s.standard) f.standard=true; if (s.rabble) { f.hp = f.max = 26; f.gold = 1; f.dmg *= .5; } BT.cry(f); if (f.goal === 'gate' && !f.huge && !f.beast && (f.fast || random() < .4) && (G.teams.some(LD.usable) || G.ladders.some(l => !l.gone && !l.fs))) f.goal = 'climb'; if (s.boss) { WL.crown(f, s.boss); hooks.alert(`敵將「${s.boss.name}」親自上陣！`); hooks.sfx('horn'); } } }
  LT.step(dt); BT.drums(); queue(dt); G.teams = G.teams.filter(t => !team(t, dt)); if (GRAND) for (const m of [...S.men, ...G.heroes]) if (m.y < .6 && !m.lift) roundHut(m); for (const f of G.foes) { foe(f, dt); if (GRAND && !f.dead && !f.team && f.y < .6) roundHut(f); if (f.zone === 'yard') { skirt(f); detour(f); } if (f.y > -4) pose(f); } G.foes = G.foes.filter(f => !(f.dead && f.gone)); bury();
  G.arrows = G.arrows.filter(a => !stepArrow(a, dt)); A.shotsStep(dt);
  if (!G.spawn.length || alive >= FIELD) { const L = G.foes.filter(f => !f.dead); const sig = L.length + '/' + S.men.length + '/' + (G.doorHp + G.portHp + G.keepHp + G.innerHp + G.barbHp + G.cityHp | 0); G.lull = sig === G.sig ? (G.lull || 0) + dt : 0; G.sig = sig; // 四十秒沒有進展就退兵
    G.rout = L.length && !L.some(f => f.boss) && (L.length < 4 || L.every(f => f.team && f.team.kind === 'treb')) && L.every(f => f.zone === 'field') ? (G.rout || 0) + dt : 0; if (G.rout > 7 || G.lull > 40) { G.rout = G.lull = 0; for (const f of L) { if (f.goal === 'flee' || f.zone !== 'field') continue; if (f.team) { f.team.crew = []; f.team = null; } if (!f.unarmed && f.act === 'melee') disarm(f, r2(2), -1); f.goal = 'flee'; hooks.say(f, '快逃！', 'dim'); } } } // 剩兩三個人就潰逃，不會一個人敲門敲到底
  if (!G.over && !G.spawn.length && !G.foes.some(f => !f.dead)) {
    if (!G.endT) {
      const guard=S.men.find(m=>!m.dead && !m.away && !m.job);
      if (guard) hooks.bark(guard,'守住了！');
    }
    G.endT = (G.endT || 0) + dt; if (G.endT > 2) { G.endT = 0; const b = 60 + S.wave * 14 + 22 * pathLevel('trade') + 20 * BN.lv('purse') + (R.lives('trader') ? 30 : 0), crop = harvest(); S.gold += b + crop.reduce((a, c) => a + c[1], 0); const houses = E.deeds(); GW.dawn(); S.wave++; S.guest = null; S.men = S.men.filter(m => !m.merc); G.bodies = G.bodies.filter(m => !m.merc); const loot = LT.gather(), report = rollCall(), k = G.waveKills, did = G.crewDid, med = M.dayBreak(); R.knock(); settle(); day(); const joined = guestsAtFeast(); BN.deal(); save(); hooks.dawn({ joined, bonus: b, crop, kills: k, did, houses, loot, news: R.news(), ...report, ...med }); } }
}
