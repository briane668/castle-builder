// 目前各部位取自城堡階段。日後可個別改讀鐵匠鋪或部位升級。
export const eras = [
  ['木寨','鎖甲衫或縫線襯墊甲，配皮靴；頭上是鐵帽、護鼻盔或鐵便帽。'],
  ['石門','鎖甲袖與護頸，外罩兵種色戰袍。'],
  ['雙塔城門','鉚釘布面鐵甲或鱗甲，搭配鎖甲與鋼製護臂。開始有人戴米蘭的巴布塔。'],
  ['完整城堡','整片胸甲、分層肩甲與護臂，腿部仍穿鎖甲。有德式脊紋甲，也有米蘭的光面甲。'],
  ['王城','全身板甲：哥德式脊紋甲，或米蘭式圓胸大肩甲，配阿爾梅特頭盔。']
];
/** 每一階各有幾種頭盔，同一個人每次都挑到同一頂；第一頂是代表。模型在 armour.js 和 helms.js。 */
const HEADS = {
  sword: [['kettle','nasal','cerv'], ['bascinet','kettleRim','nasal','celata'], ['visored','bascinet','barbuta','celata'], ['sallet','barbuta','salletUp','celata','barbutaG'], ['armet','armetM','barbutaG','armetM','sallet']],
  archer: [['hood','cerv','hood'], ['kettle','cerv','kettleRim'], ['bascinet','celata','kettleRim'], ['bascinet','celata','salletUp'], ['sallet','celata','barbuta','salletUp']],
  xbow: [['kettle','cerv','kettleRim'], ['bascinet','kettleRim','nasal'], ['kettle','kettleRim','barbuta'], ['sallet','salletUp','celata'], ['sallet','barbuta','salletUp']]
};
/** 身甲的樣式。空字串是這一階的代表甲。 */
const STYLES = [['','jack','jack'], [''], ['','','scale'], ['','milan'], ['','milan']];
export function equipment(a) {
  const squire = a.cls==='squire', knight = a.cls==='knight'; // 武裝侍從至少穿布面鐵甲，一直戴打孔面甲，才和同階步兵分得開
  const t = Math.min(4,Math.max(squire ? 2 : 0,a.tier ?? 0));
  const heavy = a.kind==='sword', bow = a.kind==='archer';
  const of = (list, n) => list[a.seed === undefined ? 0 : (a.seed*7919*n)%1*list.length|0];
  return {
    head: squire ? 'visored' : knight && t>2 ? of(['armet','armetM'],41) : of(HEADS[bow ? 'archer' : heavy ? 'sword' : 'xbow'][t],41),
    torso: ['mail','tabard','coat','plate','gothic'][t],
    arms: ['cloth','mail',bow?'mail':'plate','plate','plate'][t],
    legs: ['cloth','cloth','mail','mail','plate'][t],
    style: squire ? '' : of(STYLES[t],43)
  };
}
