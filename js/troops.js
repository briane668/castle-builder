// 守軍的兵種：三個基本兵種各有兩條晉階路線，每條兩級。kind 決定身手（弓、弩、近戰），cls 決定兵種。純資料，不碰畫面。
import { S } from './game.js';
/** hp、dmg、slow（出手間隔）、sg（準頭誤差）都是相對基本兵種的倍率；armor 是受傷倍率，block 是擋箭機率。 */
export const CLASS = {
  archer: { n: '弓箭手', kind: 'archer' }, xbow: { n: '弩手', kind: 'xbow' }, sword: { n: '步兵', kind: 'sword' },
  longbow: { n: '長弓手', kind: 'archer', from: 'archer', lv: 1, cost: 45, d: '長弓射得遠，一箭更痛。', dmg: 1.4, range: 8 },
  royal: { n: '王家弓衛', kind: 'archer', from: 'longbow', lv: 2, cost: 110, d: '披鎖子甲的御用弓手。射得最遠，箭能穿過一人再射中後面的人。', dmg: 1.8, range: 14, hp: 1.5, thru: 1 },
  hunter: { n: '獵兵', kind: 'archer', from: 'archer', lv: 1, cost: 45, d: '山林裡長大的獵人，搭箭快得多。', slow: .62, sg: .9 },
  sniper: { n: '神射手', kind: 'archer', from: 'hunter', lv: 2, cost: 110, d: '專挑頭部，很少失手。', slow: .62, sg: .4, dmg: 1.25, head: .6 },
  arbalest: { n: '重弩手', kind: 'xbow', from: 'xbow', lv: 1, cost: 55, d: '鋼弩上弦更慢，一箭能穿過兩個人。', dmg: 1.45, slow: 1.12, thru: 1 },
  breaker: { n: '破甲弩師', kind: 'xbow', from: 'arbalest', lv: 2, cost: 130, d: '最重的鋼弩，一箭貫穿三個人。', dmg: 1.9, slow: 1.05, thru: 2, hp: 1.3 },
  pavise: { n: '盾弩手', kind: 'xbow', from: 'xbow', lv: 1, cost: 55, d: '背著大盾上弦，擋得掉一半的箭。', block: .5, hp: 1.3, dmg: 1.1 },
  bulwark: { n: '鐵壁弩衛', kind: 'xbow', from: 'pavise', lv: 2, cost: 130, d: '鐵皮大盾幾乎不怕箭，上弦也更快。', block: .75, hp: 1.7, dmg: 1.25, slow: .75, armor: .85 },
  spear: { n: '長槍兵', kind: 'sword', from: 'sword', lv: 1, cost: 40, d: '長槍搆得遠，一次能刺中兩個人。', reach: .9, hits: 2, dmg: 1.1 },
  halberd: { n: '戟兵', kind: 'sword', from: 'spear', lv: 2, cost: 120, d: '長戟橫掃，把一排敵人打退。', reach: .9, hits: 4, dmg: 1.45, hp: 1.35, push: .7 },
  squire: { n: '武裝侍從', kind: 'sword', from: 'sword', lv: 1, cost: 50, d: '跟著騎士學藝的重裝步兵，耐打得多。', hp: 1.35, armor: .82, dmg: 1.25 },
  knight: { n: '騎士', kind: 'sword', from: 'squire', lv: 2, cost: 150, d: '全身板甲的精銳，受封後改稱爵士。一劍劈倒兩人，還把人打退。', hp: 1.9, armor: .62, dmg: 1.9, hits: 2, push: .5 },
};
export const cls = m => CLASS[m.cls] || CLASS[m.kind] || {};
/** 某個兵種的某項倍率，沒寫就是 d。 */
export const of = (m, k, d = 1) => cls(m)[k] ?? d;
/** 他接下來能晉階成什麼。 */
export const paths = m => Object.keys(CLASS).filter(k => CLASS[k].from === (m.cls || m.kind));
/** 晉階的條件：第一級要石門和老兵，第二級要雙塔城門和精銳。守過三波、六波也算，讓不常殺敵的人也升得上去。 */
export const NEED = [null, { stage: 1, rank: 1, served: 3, n: '老兵或守過 3 波' }, { stage: 2, rank: 2, served: 6, n: '精銳或守過 6 波' }];
export const ripe = (m, k, rank) => { const q = NEED[CLASS[k].lv]; return S.stage >= q.stage && (rank >= q.rank || (m.served || 0) >= q.served); };
/** 直接雇用晉階過的兵：城堡到了雙塔才請得到第一級，完整城堡才請得到第二級，要多付兩成。 */
export const open = k => { const c = CLASS[k]; return !c.lv || S.stage > c.lv; };
export const total = (k, base) => { const c = CLASS[k]; return c.from ? total(c.from, base) + c.cost : base[c.kind].cost; };
export const wage = (k, base) => CLASS[k].lv ? Math.round(total(k, base) * 1.2 / 5) * 5 : total(k, base);

const OLD = '老周 阿福 石頭 小林 趙四 馬奎 陳九 大牛 柳青 丁山 賀勇 孫七 阿虎 田光 羅成 魏五 杜鐵 何平 沈舟 關寧 高遠 許田 江浩 蕭木 常勝 段石 雷小 方正 宋明 秦川 鄭開 韓松 盧九 周山 吳大 鐵柱 潘安平 蔡文 余力 江河 '.trim().split(' ');
export const NAMES = '威廉 羅伯特 休伊 艾德蒙 奧斯溫 傑佛瑞 沃爾特 貝特朗 洛塔爾 康拉德 奧托 羅蘭 高文 艾德里克 戈弗雷 雷蒙德 蓋伊 菲利普 亨利 史蒂芬 湯瑪士 拉爾夫 馬丁 西蒙 尼古拉斯 賽門德 鮑德溫 坦克雷德 雷納德 吉爾伯特 羅傑 哈羅德 列奧弗里克 沃夫斯坦 安瑟姆 班奈特 布萊斯 克萊門特 杜蘭德 艾默里 法蘭西斯 加雷思 赫伯特 伊沃 朱利安 蘭伯特 邁爾斯 諾里斯 奧德里克 皮爾斯 昆丁 盧帕特 塞巴斯丁 提奧巴德 烏爾里希 維克多 溫斯坦 奧布里 德雷克 芬恩 亞倫 阿爾弗雷德 安德魯 巴拿巴 本篤 布魯諾 卡爾 塞德里克 丹尼爾 大衛 愛德華 埃利亞斯 尤斯塔斯 費倫克 弗雷德里克 加布里埃爾 喬治 傑拉德 格雷戈里 古斯塔夫 哈洛德 雨果 以撒 雅各 約翰 約瑟夫 朱利葉斯 肯尼斯 勞倫斯 利奧波德 路加 馬庫斯 馬修 奧利佛 帕斯卡 保羅 彼得 昆廷 理查 魯道夫 撒母耳 西奧多 托比亞斯 文森 沃納'.split(' ');
/** 舊存檔的中文名字換成西式名字，同一個人每次都換到同一個。 */
export const rename = m => { const i = OLD.indexOf(m.name); if (i >= 0) m.name = NAMES[i]; else if (m.name === '新丁') m.name = NAMES[59]; return m; };
