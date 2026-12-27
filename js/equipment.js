// 目前各部位取自城堡階段。日後可個別改讀鐵匠鋪或部位升級。
export const eras = [
  ['木寨','鎖甲衫與皮靴，四肢仍以布衣為主。'],
  ['石門','鎖甲袖與護頸，外罩兵種色戰袍。'],
  ['雙塔城門','鉚釘布面鐵甲，搭配鎖甲與鋼製護臂。'],
  ['完整城堡','整片胸甲、分層肩甲與護臂，腿部仍穿鎖甲。'],
  ['王城','哥德式脊紋胸甲、腿甲、護膝與鋼靴。']
];
export function equipment(a) {
  const squire = a.cls==='squire'; // 武裝侍從至少穿布面鐵甲，一直戴打孔面甲，才和同階步兵分得開
  const t = Math.min(4,Math.max(squire ? 2 : 0,a.tier ?? 0));
  const heavy = a.kind==='sword', bow = a.kind==='archer';
  const heads = heavy ? ['kettle','bascinet','visored','sallet','armet']
    : bow ? ['hood','kettle','bascinet','bascinet','sallet']
    : ['kettle','bascinet','kettle','sallet','sallet'];
  return {
    head: squire ? 'visored' : heads[t],
    torso: ['mail','tabard','coat','plate','gothic'][t],
    arms: ['cloth','mail',bow?'mail':'plate','plate','plate'][t],
    legs: ['cloth','cloth','mail','mail','plate'][t]
  };
}
