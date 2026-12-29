// 每位英雄自己的成長：等級、四項屬性、專長、盔甲和手上的武器。純規則，畫面在 main.js 的英雄頁，數值和名單在 roster.js。
import { S, G, hooks, save, grown } from './game.js';
import * as AR from './arms.js';
import { HEROES } from './roster.js';
const { max, min } = Math;

/** 升到第幾級總共要多少經驗。打倒敵人 1 點（重甲、巨漢 3，敵將 10），放招 3 點，救一人 2 點，修門每 40 點耐久 1 點，每守住一波 5 點。 */
export const TOP = 10, need = l => 6 * (l - 1) ** 2;
/** 屬性：每升一級分配一點，每項最多加五點，所以不可能全滿。 */
export const ATTR = {
  might: { n: '力量', icon: 'push', d: '近戰傷害多 8%，修門和操作器具快 6%' },
  aim: { n: '靈巧', icon: 'range', d: '射箭傷害多 8%，拉弓快 3%，跑得快 2%' },
  body: { n: '體魄', icon: 'hp', d: '更耐打 8%，體力回得快 10%' },
  will: { n: '心志', icon: 'star', d: '招式冷卻快 6%，威力多 8%' },
};
export const MOST = 5;
/** 專長：四級和八級各選一項，選定後本局不能換。 */
export const TIER = [4, 8];
export const TALENT = {
  knight: [{ wall: { n: '鐵壁', d: '守在你指定的地方時，受到的傷害少 35%' }, quake: { n: '裂地', d: '震地一擊的範圍大四成，傷害加倍' } }, { last: { n: '不屈', d: '每場戰鬥第一次該倒下時撐住，留四成體力' }, rally: { n: '戰吼', d: '震地一擊之後，全體守軍八秒內出手快四分之一' } }],
  ranger: [{ thread: { n: '穿楊', d: '每一箭多射穿一個人' }, quick: { n: '速射', d: '拉弓快三成' } }, { hail: { n: '十箭齊發', d: '六箭齊發變成一次十箭' }, hunt: { n: '獵首', d: '箭對重甲、巨漢和敵將的傷害多六成' } }],
  smith: [{ lever: { n: '長撬棍', d: '打梯上的敵人多痛五成' }, patch: { n: '巧匠', d: '搶修一次補回四成，不只四分之一' } }, { busy: { n: '手不停', d: '妙手搶修的冷卻少三分之一' }, stock: { n: '備料', d: '每次搶修再多出四成的修門木料' } }],
  healer: [{ wide: { n: '廣施援手', d: '急救的範圍大一半' }, salve: { n: '良藥', d: '急救一次回復七成體力' } }, { rounds: { n: '隨行照護', d: '身邊的守軍和英雄會一直慢慢回復體力' }, ward: { n: '護佑', d: '被急救的人八秒內受到的傷害少四成' } }],
};
/** 盔甲：每人各買各的。 */
export const COST = [20, 35, 55];
export const GEAR = { knight: ['罩袍', '鎖子甲', '布面鐵甲', '鑲金板甲'], ranger: ['獵裝', '輕鎖甲', '鐵片獵甲', '銀亮輕甲'], smith: ['皮圍裙', '鎖甲圍裙', '鐵匠重甲', '大師板甲'], healer: ['白袍', '白袍鎖甲', '護院鐵甲', '銀亮聖甲'] };

export const fresh = () => Object.fromEntries(Object.keys(HEROES).map(k => [k, { xp: 0, pts: { might: 0, aim: 0, body: 0, will: 0 }, tal: [null, null], gear: 0, arm: null }]));
/** 讀檔時補齊欄位。舊存檔的「英雄裝備」換成四個人各有一套。 */
export function mend(d) { const f = fresh(), old = d && d.up && d.up.bow || 0; for (const k in f) { const q = S.heroes && S.heroes[k] || {}; f[k] = { ...f[k], gear: min(3, old), ...q, pts: { ...f[k].pts, ...q.pts }, tal: q.tal ? [...q.tal] : f[k].tal }; } S.heroes = f; delete S.up.bow; }

const id = h => typeof h === 'string' ? h : h.hero;
export const me = h => S.heroes[id(h)];
export function level(h) { const x = me(h).xp; let l = 1; while (l < TOP && x >= need(l + 1)) l++; return l; }
/** 離下一級多近，0～1。 */
export const toward = h => { const l = level(h); return l >= TOP ? 1 : (me(h).xp - need(l)) / (need(l + 1) - need(l)); };
export const spare = h => level(h) - 1 - Object.values(me(h).pts).reduce((a, b) => a + b, 0);
/** 屬性顯示的數字：天生的加上後來分配的。 */
export const attr = (h, a) => HEROES[id(h)].base[a] + me(h).pts[a];
export const has = (h, t) => me(h).tal.includes(t);
/** 還沒選的專長是第幾階，沒有就是 -1。 */
export const pending = h => TIER.findIndex((l, i) => level(h) >= l && !me(h).tal[i]);
/** 有點數或專長等著選。 */
export const waiting = h => spare(h) > 0 || pending(h) >= 0;

const redo = h => { for (const o of G.heroes || []) if (o.hero === id(h)) { o.look = null; o.gear = me(h).gear; } };
export function learn(h, a) { if (!G.day || !ATTR[a] || spare(h) < 1 || me(h).pts[a] >= MOST) return false; me(h).pts[a]++; save(); return true; }
export function choose(h, t) { const i = TALENT[id(h)].findIndex(o => o[t]); if (!G.day || i < 0 || level(h) < TIER[i] || me(h).tal[i]) return false; me(h).tal[i] = t; save(); return true; }
export const price = h => COST[me(h).gear];
export function outfit(h) { const c = price(h); if (!G.day || !c || S.gold < c) return false; S.gold -= c; me(h).gear++; redo(h); save(); return true; }

// ---- 武器 ----
/** 他拿哪把武器。騎士用 arms.js 記的那把，其他人各記各的，沒換過就是自己帶來的。 */
export const armOf = h => id(h) === 'knight' ? AR.held() : me(h).arm || HEROES[id(h)].weapon;
export const mayUse = (h, k) => AR.own(k) && k !== 'bow' || HEROES[id(h)].weapon === k;
export function wield(h, k) { if (!mayUse(h, k)) return false; if (id(h) === 'knight') return AR.hold(k); me(h).arm = k; for (const o of G.heroes || []) if (o.hero === id(h)) { o.look = null; o.cut = o.combo = 0; o.fury = 0; } if (G.day) save(); return true; }
/** 架子上輪到的下一把。 */
export const nextOf = h => { const L = Object.keys(AR.ARMS).filter(k => mayUse(h, k)); return L.length > 1 ? L[(L.indexOf(armOf(h)) + 1) % L.length] : null; };

// ---- 經驗 ----
/** 只在四位英雄一起上場時計算。升級當場生效的只有等級，屬性等白天再分配。 */
export function earn(h, n) {
  if (!h.auto || level(h) >= TOP) return; const l = level(h); me(h).xp += n; const q = level(h); if (q === l) return; h.look = null;
  hooks.alert(`${h.name}升到 ${q} 級`); hooks.say(h, `${q} 級！`, 'gold'); hooks.sfx('heroCombo3', h); for (let i = 0; i < 3; i++) hooks.fx('spark', h.x, h.y + 1.4 + i * .5, h.z);
}
export const worth = f => f.boss ? 10 : f.huge || f.armor || f.kind === 'boar' ? 3 : 1;
/** 修好的耐久湊滿 40 點換 1 點經驗。 */
export function mended(h, q) { h.mendN = (h.mendN || 0) + q; if (h.mendN >= 40) { h.mendN -= 40; earn(h, 1); } }
/** 守住一波：四個人都有。 */
export function dawn() { for (const h of G.heroes) earn(h, 5); }

// ---- 換算成倍率 ----
const up = (h, a, k) => 1 + k * me(h).pts[a], hero = h => HEROES[h.hero];
export const melee = h => hero(h).melee * grown(h) * up(h, 'might', .08) * (1 + .2 * me(h).gear);
export const bow = h => hero(h).bow * grown(h) * up(h, 'aim', .08) * (1 + .25 * me(h).gear);
export const arm = h => hero(h).arm * grown(h) * up(h, 'might', .06);
export const drawing = h => (1.8 + .25 * me(h).gear) * up(h, 'aim', .03) * (has(h, 'quick') ? 1.3 : 1);
export const speed = h => hero(h).sp * up(h, 'aim', .02);
export const regen = h => up(h, 'body', .1);
export const cooldown = h => hero(h).cd / up(h, 'will', .06) * (has(h, 'busy') ? 2 / 3 : 1);
export const force = h => up(h, 'will', .08);
/** 受傷倍率，越小越耐打。 */
export const hurt = h => hero(h).tough / grown(h) / up(h, 'body', .08) * (1 - .08 * me(h).gear) * (has(h, 'wall') && h.post && Math.hypot(h.x - h.post.x, h.z - h.post.z) < 7 ? .65 : 1);
/** 體力歸零時能不能撐住。 */
export function holds(h) { if (!has(h, 'last') || h.stood) return false; h.stood = 1; h.hp = 40; hooks.say(h, '不屈！', 'combo'); return true; }
/** 醫者隨行照護：身邊的人每秒回復百分之三。 */
export function tend(dt) { for (const h of G.heroes) if (h.auto && has(h, 'rounds') && !(h.down > 0)) for (const o of [...G.heroes, ...S.men]) if (!(o.down > 0) && Math.abs(o.y - h.y) < 1.8 && Math.hypot(o.x - h.x, o.z - h.z) < 7) { const m = o.max || 100; o.hp = max(o.hp, min(m, o.hp + m * .03 * dt)); } }
