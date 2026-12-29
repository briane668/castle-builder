// 士兵和敵人手上的兵器：誰拿哪一種、怎麼揮、砍在布衣和鐵甲上各有多痛。純規則，模型在 arsenal.js；英雄的武器在 arms.js。
/**
 * how 是傷口和聲音的種類（cut 砍、chop 劈、bash 砸、stab 捅），soft／hard 是打沒穿甲和穿重甲的人的倍率，
 * set 是輪流出的招（moves.js），edge 是刀光的內外緣（離手多遠）。
 */
const W = (n, how, soft, hard, set, edge) => ({ n, how, soft, hard, set, edge });
const SW = ['slash', 'back', 'stab', 'chop'], SH = ['chop', 'slash', 'stab'], AX = ['chop', 'slash', 'back'], POLE = ['reap', 'smash', 'thrust'];
export const WEAPON = {
  // 單手刀劍
  sword: W('直劍', 'cut', 1, .6, SW, [.4, .9]), swordBroad: W('闊劍', 'cut', 1.04, .55, SW, [.35, .82]), swordSeax: W('短刀', 'cut', .92, .5, ['stab', 'slash', 'back'], [.2, .55]), swordBasel: W('五指短劍', 'cut', .95, .6, ['stab', 'back', 'slash'], [.2, .55]),
  swordFalchion: W('闊刃彎刀', 'cut', 1.12, .5, ['slash', 'chop', 'back'], [.4, .82]), swordLong: W('手半劍', 'cut', 1.06, .65, [...SW, 'lunge'], [.45, 1.08]), swordEstoc: W('破甲刺劍', 'stab', .9, .85, ['stab', 'lunge', 'back'], [.5, 1.1]),
  // 斧、錘、鎬
  axe: W('手斧', 'chop', 1.05, .6, AX, [.42, .74]), axeBeard: W('鬍刃斧', 'chop', 1.1, .65, AX, [.42, .8]), maceClub: W('釘頭木棒', 'bash', .95, .75, AX, [.4, .72]), maceFlange: W('六葉錘', 'bash', .95, .9, AX, [.4, .72]), pick: W('鴉嘴鎚', 'bash', .92, .98, ['chop', 'slash'], [.45, .74]),
  // 長兵器
  spear: W('長槍', 'stab', 1, .65), partisan: W('闊頭槍', 'stab', 1.08, .6), winged: W('翼矛', 'stab', 1.02, .65), fork: W('草叉', 'stab', .95, .5),
  halberd: W('長戟', 'chop', 1, .7, POLE, [.95, 1.45]), bill: W('鉤鐮', 'chop', 1.06, .65, POLE, [.9, 1.45]), poleaxe: W('長柄鎚斧', 'bash', .95, .95, ['smash', 'reap', 'thrust'], [.85, 1.35]),
  // 獸人的：鏽蝕、缺口、拼湊出來的
  cleaver: W('剁刀', 'chop', 1, .6, AX, [.4, .72]), swordJag: W('鋸齒彎刀', 'cut', 1.05, .55, ['slash', 'back', 'chop'], [.3, .84]), axeOrc: W('缺口半月斧', 'chop', 1.1, .65, AX, [.45, .86]), maceBone: W('獸骨棒', 'bash', .95, .75, AX, [.4, .8]), hook: W('鉤刀', 'chop', 1, .6, ['slash', 'chop', 'back'], [.4, .8]),
  spearOrc: W('倒刺矛', 'stab', 1.05, .6), maul: W('大錘', 'bash', 1, 1, ['smash', 'reap'], [.85, 1.3]),
};
/** 同一個人每次都拿到同一把。 */
const pick = (A, L) => L[((A.seed || .37) * 7919 * 17) % 1 * L.length | 0];
/** 步兵隨城堡階段換兵器：木寨是農具和短刀，越後面越精良。 */
const FOOT = [['axe', 'swordSeax', 'maceClub', 'swordBroad'], ['swordBroad', 'sword', 'swordFalchion', 'axeBeard', 'maceClub'], ['sword', 'swordFalchion', 'axeBeard', 'maceFlange'], ['sword', 'swordLong', 'maceFlange', 'pick', 'swordFalchion'], ['swordLong', 'swordEstoc', 'pick', 'maceFlange', 'sword']];
const SIDE = [['swordSeax', 'axe'], ['swordSeax', 'swordBasel'], ['swordBasel', 'swordSeax', 'swordFalchion'], ['swordBasel', 'sword'], ['swordBasel', 'sword']];
export function sideArm(A) {
  const t = Math.min(4, Math.max(0, A.tier || 0));
  if (A.mine) return A.cls === 'halberd' ? pick(A, ['halberd', 'bill', 'poleaxe']) : A.cls === 'knight' ? pick(A, ['swordLong', 'swordLong', 'swordEstoc', 'pick']) : A.cls === 'squire' ? pick(A, ['swordLong', 'sword', 'maceFlange', 'axeBeard']) : pick(A, A.kind === 'sword' ? FOOT[t] : SIDE[t]);
  if (A.kind === 'flayed') return 'hook'; if (A.kind === 'iron') return pick(A, A.orc ? ['poleaxe', 'halberd', 'bill'] : ['poleaxe', 'halberd']);
  if (A.kind === 'brute') return 'maul'; if (A.kind === 'berserk') return A.orc ? pick(A, ['axe', 'axeOrc']) : 'axe';
  if (A.orc) return A.kind === 'goblin' ? pick(A, ['cleaver', 'hook', 'swordSeax']) : A.kind === 'knight' ? pick(A, ['axeOrc', 'swordJag', 'maceBone', 'cleaver']) : pick(A, ['cleaver', 'swordJag', 'axeOrc', 'maceBone', 'hook', 'axe']);
  return A.kind === 'goblin' ? pick(A, ['axe', 'swordSeax']) : A.kind === 'knight' ? pick(A, ['swordLong', 'maceFlange', 'axeBeard', 'pick']) : A.kind === 'shield' ? pick(A, ['sword', 'swordFalchion', 'maceClub', 'axe']) : pick(A, ['axe', 'swordFalchion', 'maceClub', 'swordBroad', 'swordSeax']);
}
export const pole = A => A.mine ? pick(A, ['spear', 'partisan', 'winged']) : A.orc ? pick(A, ['spearOrc', 'spearOrc', 'spear']) : pick(A, ['spear', 'fork', 'winged']);
/** 現在手上那一把。英雄、百姓和野獸另外算，回傳 null。 */
export const wield = A => A.hero || A.folk || A.garb || A.beast ? null : A.spear ? pole(A) : sideArm(A);
/** 這一下打在 f 身上的倍率。 */
export const bites = (A, f) => { const w = WEAPON[wield(A)]; return w ? f.armor ? w.hard : w.soft : f.armor ? .6 : 1; };
/** 站多近開打：兵器越長站得越開，刀身的前半段剛好落在對方身上。 */
export const stance = A => { const w = WEAPON[wield(A)]; return w && w.edge ? 1 + w.edge[1] * .65 : 1.35; };
/** 傷口的樣子（gore.js 的 MARK）。 */
export const MARKS = { cut: 'sword', chop: 'axe', bash: 'hammer', stab: 'blade' };
export const howOf = A => (WEAPON[wield(A)] || {}).how || (A.beast ? 'chop' : 'cut');
