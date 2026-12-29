// 四位英雄的資料。GROW 是城堡五階各自的倍率，乘在傷害、耐打和修門的力氣上：城堡不升級，英雄也撐不住。
export const GROW = [.4, .6, .8, .92, 1];
// melee、bow 是近戰和射箭的傷害倍率，tough 是受傷倍率（越小越耐打），arm 是修門和操作器具的力氣，sp 是跑速，cd 是招式冷卻秒數，weapon 是自己帶來的武器，base 是天生的四項屬性（給玩家看長處，倍率已經算在前面幾項），dx 是站位。
export const HEROES = {
  knight: { base: { might: 5, aim: 2, body: 6, will: 3 }, n: '葛里芬', t: '重甲騎士', icon: 'sword', dx: 0, melee: 1, bow: .55, tough: .6, arm: 1, sp: 1, skill: '震地一擊', cd: 18, d: '一個人擋住一群。敵人上牆或進城時，他會第一個趕過去。', s: '身邊有三個以上敵人時砸地，把周圍的人全部震倒。' },
  ranger: { base: { might: 2, aim: 7, body: 3, will: 4 }, n: '薇拉', t: '神射手', icon: 'archer', dx: -1.2, melee: .6, bow: 1, tough: 1, arm: .8, sp: 1.08, weapon: 'sword', skill: '六箭齊發', cd: 14, d: '箭又遠又準，專挑頭和沒有盾的地方射。放在高處最有用。', s: '射程內敵人多的時候，一口氣射出六支箭，每支再穿一人。' },
  smith: { base: { might: 6, aim: 2, body: 4, will: 4 }, n: '布洛克', t: '工匠', icon: 'warhammer', dx: 1, melee: .8, bow: .45, tough: .8, arm: 1.6, sp: 1, weapon: 'hammer', skill: '妙手搶修', cd: 22, d: '修門、砸木棚都比別人快，也會操作器具。', s: '把面前雲梯上的人全部搖下去，或把城門、塔門補回四分之一。' },
  healer: { base: { might: 2, aim: 3, body: 4, will: 7 }, n: '莉安娜', t: '醫者', icon: 'hurt', dx: 2, melee: .55, bow: .45, tough: .9, arm: .8, sp: 1.05, weapon: 'sword', skill: '戰地急救', cd: 18, d: '跟著傷得重的人走，讓大家撐得更久。', s: '扶起倒下的英雄，附近受傷的人回復四成多的體力。' },
};
