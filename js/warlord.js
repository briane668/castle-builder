// 敵將：每三波有一位帶隊。只用現有的兵種和攻城方式，差別在更耐打、更痛，隊伍也偏向他擅長的那一招。純規則。
import { S, hooks } from './game.js';
const { round, random } = Math;

/** more：這一波加強什麼，直接改 waveOf 的數量。 */
export const CHIEF = {
  ram: { t: '破門者', kind: 'knight', goal: 'gate', orc: '格羅克', man: '羅德里克', flag: 0x7a2a18, d: '直衝城門，手下帶的步卒更多', more: w => { w.militia = round(w.militia * 1.2); if (w.r) w.r++; } },
  wall: { t: '登城者', kind: 'shield', goal: 'climb', orc: '史卡格', man: '蓋洛德', flag: 0x3d5a2c, d: '親自爬雲梯，多帶一架梯子。在梯口攔住他，讓弓箭手射', more: w => { w.ladders++; } },
  eye: { t: '鷹眼', kind: 'bow', goal: 'shoot', orc: '納茲古', man: '弗爾克', flag: 0x3b4a78, d: '躲在人群後面放冷箭，弓手更多。用你的弓對付他', more: w => { w.bows = round(w.bows * 1.3); } },
  iron: { t: '鐵伯爵', kind: 'knight', goal: 'gate', orc: '摩格達', man: '康拉德', flag: 0x23262c, d: '最耐打的一位，身邊的重甲護衛更多', hp: 1.3, more: w => { w.knights = round(w.knights * 1.3) + 1; } },
};
/** 四位的出場順序每局洗牌，王城最後一戰再隨機來一位。 */
export function muster() { const L = Object.keys(CHIEF); for (let i = L.length - 1; i; i--) { const j = random() * (i + 1) | 0; [L[i], L[j]] = [L[j], L[i]]; } return [...L, L[random() * 3 | 0]]; }
/** 第 n 波（從 0 算）由誰帶隊，沒有就是 null。 */
export function chiefOf(n) { const k = n % 3 === 2 && S.chiefs[(n / 3) | 0], c = k && CHIEF[k]; return c ? { ...c, k, n, name: c.t + '・' + (S.orcs ? c.orc : c.man) } : null; }
/** 把一個普通敵人變成敵將。 */
export function crown(f, c) {
  const hp = (180 + 60 * c.n) * (c.hp || 1) * (f.armor ? .75 : c.kind === 'bow' ? .7 : 1);
  return Object.assign(f, { boss: c, hp, max: hp, dmg: f.dmg * 1.5, gold: 30 + 6 * c.n, goal: c.goal, spear: 0, roar: 0, build: f.build ? 1.45 : f.build, look: null, shHp: (f.shHp || 95) * 2 });
}
export function slain(f, item) { S.trophy = 1; S.slain++; hooks.alert(`敵將「${f.boss.name}」倒下！${item ? `掉下「${item}」，走過去撿` : '明天多一張卡可選'}`); hooks.sfx('victory'); }
