// 英雄的武器：四把近戰武器加一張弓，各自越用越熟。純規則，模型在 armoury.js，揮砍在 hero.js。
import { S, G, hooks, save } from './game.js';
import { MACH } from './layout.js';
import { relic, has } from './loot.js';
import { lives } from './realm.js';
const { min } = Math;

/** 打倒幾個人升到 1、2、3 級，每一種武器各自算。遠遠射倒比較容易，弓要的人數多。 */
export const NEED = [0, 10, 30, 70], BOW = [0, 30, 110, 260], ROMAN = ['', 'Ⅰ', 'Ⅱ', 'Ⅲ'];
const POWER = [1, 1.15, 1.3, 1.5];
/** dmg 每一下的傷害、sp 揮多快、reach 打多遠、many 一次幾人、armor／wood 打重甲和盾牌剩幾成、push 打退多遠、chain 招式、verb 這一下叫什麼、perk 每一級學會什麼。最後一下是重擊。 */
export const ARMS = {
  sword: { n: '長劍', icon: 'sword', cost: 0, st: 0, verb: '揮劍', d: '出手最快，三劍連砍。', dmg: [30, 30, 52, 62], sp: [2.7, 2.7, 2.2, 2.4], reach: 2.5, many: 4, armor: .65, wood: .6, push: [.4, .6, 1.5, 1.8], chain: ['slash', 'back', 'reap', 'lunge'],
    perk: ['傷害多 15%', '追魂刺：第四劍往前衝，刺穿一整排人', '追魂刺衝得更遠，傷害多五成'], edge: [.42, .9] },
  axe: { n: '戰斧', icon: 'waraxe', cost: 70, st: 0, verb: '劈斧', d: '一斧很重，每一下都劈開盾牌，砍得進鐵甲。一次只打兩人。', dmg: [58, 58, 105], sp: [2.2, 2.2, 1.9], reach: 2.5, many: 2, armor: .95, wood: 1, push: [.7, .8, 1.8], chain: ['chop', 'slash', 'smash'],
    perk: ['傷害多 15%', '開山：砍倒人之後，下一斧更快、重五成', '開山能連續兩斧，傷害多五成'], edge: [.5, .95] },
  great: { n: '雙手大劍', icon: 'greatsword', cost: 110, st: 1, verb: '揮大劍', d: '又長又寬，一劍掃過一群人，最容易把人腰斬。出手慢。', dmg: [42, 42, 76], sp: [2, 2, 1.7], reach: 3.2, many: 7, armor: .75, wood: .8, push: [.8, .9, 1.9], chain: ['slash', 'back', 'reap'],
    perk: ['傷害多 15%', '旋風：第三劍掃過一整圈', '旋風掃得更遠，傷害多五成'], edge: [.5, 1.38] },
  hammer: { n: '戰鎚', icon: 'warhammer', cost: 150, st: 2, verb: '掄鎚', d: '專打重甲和巨漢，第三鎚把人震倒在地。出手最慢。', dmg: [48, 48, 88], sp: [1.9, 1.9, 1.6], reach: 2.7, many: 3, armor: 1.25, wood: 1, push: [1.3, 1.3, 2.6], chain: ['slash', 'back', 'smash'],
    perk: ['傷害多 15%', '震地：第三鎚震倒周圍一圈人', '震得更遠還會受傷，傷害多五成'], edge: [.62, 1.12] },
  bow: { n: '弓', icon: 'archer', bow: 1, d: '在牆上和箭孔用。', perk: ['傷害多 15%，拉弓快 15%', '重箭：每第四箭傷害加倍，多射穿一人', '每第三箭就是重箭，傷害多五成'] },
};
export const fresh = () => ({ own: ['sword'], hold: 'sword', xp: {} });
export const need = k => k === 'bow' ? BOW : NEED;
export const xp = k => S.arms.xp[k] || 0, rank = k => need(k).filter(n => xp(k) >= n).length - 1;
export const held = () => S.arms.hold, own = k => k === 'bow' || S.arms.own.includes(k), power = k => POWER[rank(k)] * (relic(k) ? 1.25 : 1);
/** 這把武器實際的數值，拿到名器會更強。 */
export const stat = k => { const r = relic(k); return r && r.plus ? { ...ARMS[k], ...r.plus } : ARMS[k]; };
/** 離下一級還差多少，0～1。 */
export const toward = k => { const r = rank(k); return r > 2 ? 1 : (xp(k) - need(k)[r]) / (need(k)[r + 1] - need(k)[r]); };
export const chain = k => ARMS[k].chain.slice(0, k === 'sword' && rank(k) > 1 ? 4 : 3);
export const canBuy = k => !!G.day && !own(k) && S.stage >= ARMS[k].st && S.gold >= ARMS[k].cost;
export function buy(k) { if (!canBuy(k)) return false; S.gold -= ARMS[k].cost; S.arms.own.push(k); hold(k); return true; }
export function hold(k) { if (k === 'bow' || !own(k)) return false; S.arms.hold = k; for (const h of G.heroes || []) { h.look = null; h.cut = h.combo = 0; h.fury = 0; } if (G.day) save(); return true; }
/** 架子上下一把：照買的順序輪流。 */
export const nextArm = () => { const L = S.arms.own; return L.length > 1 ? L[(L.indexOf(held()) + 1) % L.length] : null; };
export const atRack = h => { const m = MACH.rack; return !!m && h.zone === 'yard' && Math.hypot(h.x - m.x, h.z - m.z) < m.r; };
/** 親手打倒一個人。via 是用什麼打倒的，丟石頭、操作器具不算。 */
export function gain(k) {
  if (!k || !ARMS[k]) return; const r = rank(k); S.arms.xp[k] = xp(k) + (lives('smith') ? 1.5 : 1); const n = rank(k); if (n === r) return;
  for (const h of G.heroes) h.look = null; const h = G.hero; hooks.alert(`${ARMS[k].n}升到 ${n} 級・${ARMS[k].perk[n - 1]}`); hooks.sfx('heroCombo3', h); for (let i = 0; i < 3; i++) hooks.fx('spark', h.x, h.y + 1.4 + i * .5, h.z);
}
/** 這一箭是不是重箭。 */
export function heavy(h) { const r = rank('bow'); if (r < 2) return 0; h.nth = (h.nth || 0) + 1; if (h.nth < (r > 2 ? 3 : 4)) return 0; h.nth = 0; return 1; }
export const drawn = () => (rank('bow') ? 1.15 : 1) * (has('quiver') ? 1.2 : 1);
export const nextHeavy = h => { const r = rank('bow'); return r > 1 && (h.nth || 0) + 1 >= (r > 2 ? 3 : 4); };
