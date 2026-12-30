// 構造圖鑑：真實用途、常見誤會、現在誰在用。史實參考維基百科 Castle、Murder hole、Portcullis、Arrowslit、Hoarding 等條目。
import { GRAND } from './mode.js';
import { S, G, isCaptain } from './game.js';
import { CITY, BARB, LAY, wallTop, bayOf } from './layout.js';
const who = (f, none) => { const L = S.men.filter(f); return L.length ? `${L.slice(0, 3).map(m => m.name).join('、')}${L.length > 3 ? ` 等 ${L.length} 人` : ''}` : none; };
const dropping = () => who(m => bayOf(m.at.g[0] === 'w' ? m : { z: -9 }) !== null, '開戰後，牆邊的守軍會自己進去丟石頭');
/** at 是標記位置，inside 代表要看穿城門樓。has 決定這座城現在有沒有。 */
export const CODEX = [
  { k: 'port', n: '閘門', inside: 1, has: () => S.stage > 0, at: () => [0, 3, LAY.portZ + 1], use: '木格包鐵的重門，沿石槽上下滑動。平時用絞盤吊著，危急時一個守衛就能立刻放下。', myth: '常見做法是裝兩道，先關裡面、再關外面，把敵人困在中間。', now: () => '守門人住在樓上，看著絞盤' },
  { k: 'inner', n: '內閘門', inside: 1, has: () => S.up.inner > 0, at: () => [-1.8, 1.6, -7.4], use: '通道深處的第二道閘。外門失守時擋住去路，也和外閘一起把敵人關在通道裡。', now: () => '守門人會先放內閘，再跑去放外閘' },
  { k: 'murder', n: '殺人孔', inside: 1, has: () => S.up.murder > 0, at: () => [1.2, 5, -4.2], use: '通道天花板上的洞。守軍從上面往下丟石頭，也能倒水澆熄敵人放的火。', myth: '電影裡常倒滾油，但油很貴，多數歐洲城堡不會這樣用。', now: () => '兩名石工，一開戰就抱著石頭守在孔邊' },
  { k: 'gloop', n: '通道箭孔', inside: 1, has: () => S.up.gloop > 0, at: () => [2.4, 1.6, -3.2], use: '外窄內寬的直縫，裡面的人看得廣，外面的人很難射進來。弓手站著射高的孔，弩手跪著射低的孔。', now: () => `${2 * S.up.gloop} 名弓弩手，白天在旁邊補箭羽和睡覺` },
  { k: 'barb', n: '外堡', has: () => S.stage > 0 && S.up.barb > 0, at: () => [0, BARB.h + 1.6, 10], use: '城門前多圍一圈的小院子。敵人攻破外門，只是擠進另一個四面都是守軍的地方。', myth: '外堡朝城門的一側通常不設防，被佔了也不能拿來躲城裡射出的箭。', now: () => who(m => m.zone === 'B', '兩名門衛在站崗，牆頂還沒有人駐守') },
  { k: 'city', n: '雙層城牆', has: () => S.stage > 3, at: () => [-14, CITY.h + 1.4, CITY.z], use: '內牆蓋得比外牆高，兩層守軍能同時射箭，敵人就算攻下外牆，也只是站在內牆的箭下。', myth: '外牆矮不是省錢。蓋得太高反而會擋住內牆的箭，還會變成敵人的掩護。', now: () => who(m => m.zone === 'C', '外城牆上還沒有人駐守') },
  { k: 'talus', n: '斜腳', has: () => S.up.cwall > 1, at: () => [14, 1.6, CITY.z + 2.4], use: '牆腳往外斜出一截。雲梯只能架得更斜，敵人要爬更久；從牆上丟下的石頭還會彈向前面的人。', myth: '斜坡不是給人爬的，史實上它主要用來對付挖牆腳和攻城器具。', now: () => '外城牆的雲梯爬起來慢三分之一' },
  { k: 'spur', n: '階梯牆', has: () => S.stage > 3 && !GRAND, at: () => [CITY.spur, 8.6, 5], use: '外城牆和角塔之間的通道。外城守不住時，守軍不用下到地面就能退回內牆。底下的拱門開戰就放下鐵柵，敵人翻過側牆後會來搶它。', now: () => `${G.watch.length} 名巡牆人日夜繞著外城走，側牆告急時會往梯上丟石頭` },
  { k: 'postern', n: '小門', has: () => S.stage > 3 && GRAND, at: () => [CITY.spur, 1.8, .4], use: '角塔正面給自己人走的窄門。外牆守不住時，守軍從牆內的梯子下來，跑過草院，從這裡退回主堡。開戰後平常關著，自己人走近才打開。', now: () => `${G.watch.length} 名巡牆人日夜繞著外城走，側牆告急時會往梯上丟石頭` },
  { k: 'crenel', n: '垛口', has: () => true, at: () => [LAY.stage > 2 ? 16 : 15, wallTop() + 1.4, LAY.wallZ + .8], use: '牆頂一高一低的矮牆。躲在高的後面，從低的缺口往外射。', now: () => who(m => m.at.g[0] === 'w', '還沒有人駐守城牆') },
  { k: 'hoard', n: '牆頂木棚', has: () => S.up.hoard === 1, at: () => [-16, wallTop() + 2.6, LAY.wallZ], use: '圍城時臨時搭在牆頂的屋頂，讓守軍有掩護。', now: () => '牆上的人躲在下面，少挨一半的箭' },
  { k: 'gallery', n: '外挑木棚', has: () => S.up.hoard === 2, at: () => [-15.05, wallTop() + 1.2, -1.6], use: '掛在牆外的木造棚子，地板留孔。站在牆頂看不到自己的牆腳，走進棚裡就能直接往下砸。', myth: '多半是圍城時才搭，木料可能事先做好存著。木頭怕火，後來才改用石頭。', now: () => dropping() },
  { k: 'machic', n: '石造外挑牆頂', has: () => S.up.hoard > 2, at: () => [-15.05, wallTop() + 1.2, -1.6], use: '用一排托石把牆頂撐出去，托石之間的空隙就是丟石頭的孔。不怕火，也不必每次圍城重搭。', myth: '和殺人孔的差別在位置：殺人孔在通道的天花板，外挑牆頂在牆的外側。', now: () => dropping() },
  { k: 'tower', n: '雙塔城門', has: () => S.stage > 1, at: () => [-LAY.gate.tx, 12.6, LAY.gate.tz], use: '城門正前方原本是死角。兩座塔往前突出，就能從側面射擊撞門的人。', now: () => who(m => m.at.g === 'top', '塔頂還沒有人') },
  { k: 'corner', n: '角塔', has: () => S.stage > 2, at: () => [LAY.wallOut, 10.6, LAY.wallZ], use: '突出牆外的塔，能沿著牆面掃射，爬牆的敵人兩側都會中箭。', now: () => who(m => m.at.g[0] === 'k', '還沒有人駐守角塔') },
  { k: 'keep', n: '主塔', has: () => S.stage > 0, at: () => [0, [0, 6, 10, 15, 15][S.stage], LAY.keep.front + 1], use: '領主的家，也是外圍失守後的最後據點。大廳用來宴客、議事和審判。', myth: '中世紀的人叫它 donjon，「keep」是十六世紀才有的說法。', now: () => who(m => isCaptain(m), '這座城由你指揮。還沒任命隊長') },
  { k: 'camp', n: '攻城營地', has: () => !!G.camp && G.camp.on, at: () => [0, 4, LAY.spawnZ + 6], use: '圍城的人住在射程外，雲梯、攻城槌和投石車多半在現場組裝。守軍從牆頭數帳篷和器具，就猜得出對方要怎麼打。', myth: '電影常演成一到就衝，真正的圍城更多是在等，有時等上好幾個月。', now: () => G.camp.gear.length ? `他們備好了 ${G.camp.gear.length} 件器具，出發前還在敲敲打打` : '還沒有攻城器具，只有幾頂帳篷' },
  { k: 'well', n: '水井', has: () => true, at: () => [7.5, 2.6, -14], use: '圍城比的常是誰先撐不住。有水有糧，小小一支守軍也能撐上好幾個月。', now: () => '村民每天來打水' },
];
