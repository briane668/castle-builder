import { eras } from './equipment.js';
// 人物圖鑑的畫像：用遊戲裡同一套模型，在另一張小畫布上替每個兵種拍正面和背面。
import * as T from '../lib/three.module.min.js';
import { Crowd } from './people.js';
import { pose } from './pose.js';
import { S, G, FOE, bornFoe } from './game.js';
import { CLASS } from './troops.js';
import { CHIEF } from './warlord.js';
import { HEROES } from './roster.js';
import { armOf, level } from './growth.js';
import { actor } from './realm.js';
const W = 300, H = 250, base = { x: 0, z: 0, y: 0, phase: 0, mv: 0, t: 0, seed: .3, look: null, j: null, swing: 0, stag: 0, fall: 0, poise: 1 };
const man = (k, tier) => { const c = CLASS[k], kind = c.kind; return { ...base, mine: 1, kind, cls: k, tier, act: kind === 'sword' ? 'melee' : kind === 'xbow' ? 'xbow' : 'bow', raise: kind === 'xbow' ? 1 : 0, shield: kind === 'sword' && k !== 'halberd' ? 1 : 0, spear: k === 'spear' ? 1 : 0, two: k === 'halberd' ? 1 : 0 }; };
const foe = (k, orc, o = {}) => Object.assign(bornFoe(k, 0, 0, { orc, seed: k === 'militia' ? .9 : .3 }), { yaw: 0, spear: 0, roar: 0, phase: 0, poise: 1, look: null, j: null }, o);

/** 守軍那一頁：四位英雄、三個基本兵種在不同城堡階段的裝備、每一種晉階。 */
export const OURS = [
  ...Object.entries(HEROES).map(([k, q]) => ({ id: 'hero' + k, n: q.n, s: q.t, d: `${q.d}招式「${q.skill}」：${q.s}`, make: () => ({ ...base, hero: k, mine: 1, yaw: 0, act: k === 'ranger' ? 'bow' : 'melee', two: armOf(k) !== 'sword', raise: 0, draw: 0, gear: S.heroes[k].gear }) })),
  ...['archer', 'xbow', 'sword'].flatMap(k => [
    ...eras.map(([s,d], t) => ({ id: k + t, n: CLASS[k].n, s, d, make: () => man(k, t) })),
    ...Object.keys(CLASS).filter(q => CLASS[q].lv && CLASS[q].kind === k).map(q => ({ id: q, n: CLASS[q].n, s: `由${CLASS[CLASS[q].from].n}晉階`, d: CLASS[q].d, make: () => man(q, S.stage) }))]),
];
const USE = { militia: '人數最多，會架雲梯、扛攻城槌，也會躲在木棚下挖牆腳。', shield: '舉著大盾擋箭，盾牌中太多箭會裂開。', knight: '一身重甲，走得慢但打得痛。', bow: '停在城外往牆頭射箭。', berserk: '沒穿盔甲，跑得最快，兩把斧頭連砍。趁還沒靠近就射倒。', brute: '一錘把人打飛，砸門也最快。很耐射，頭是弱點，怕石頭和弩砲，倒下會壓到自己人。', goblin: '個子矮、一碰就死，六個一群衝過來，搶著爬雲梯上牆。', warg: '跑得最快，咬中會把守軍撲倒。牠不會爬牆，只能從城門進來。', drum: '停在後面打鼓，附近的敵人跑得更快、打得更急。先射倒他。', flayed: '兩把鐵鉤，爬雲梯最快，砍中人就越打越有精神。趁還在梯上射下來。', boar: '頭上綁著鐵板，箭射頭沒用。一頭把人撞飛，撞門也快。用弩、弩砲和石頭。', iron: '從頭包到腳的黑鐵甲，弓箭只剩四成力道。走得慢，用弩、石頭和鈍器對付。' };
/** 敵人那一頁：獸人和人類各一張，加上敵將。 */
export const THEIRS = [1, 0].flatMap(orc => [
  ...Object.keys(USE).map(k => ({ id: k + orc, n: !orc && { goblin: '輕步卒', warg: '戰犬', flayed: '亡命徒', iron: '黑騎士' }[k] || FOE[k].n, s: orc ? '獸人' : '人類', d: USE[k], make: () => foe(k, !!orc) })),
  { id: 'chief' + orc, n: '敵將', s: orc ? '獸人' : '人類', d: '每三波帶頭來攻，體型大一圈，披著自己旗色的披風。', make: () => { const f = foe('knight', !!orc, { boss: CHIEF.ram }); if (orc) f.build = 1.45; return f; } }]);
/** 門口的倖存者。 */
export const caller = c => ({ id: 'c' + c.seed, make: () => ({ ...base, ...actor(c), x: 0, yaw: 0, poise: 0, look: null, j: null }) });
const shots = new Map(), key = q => [q.id, S.stage, S.up.karm, S.up.kmail, q.id.slice(0, 4) === 'hero' ? [level(q.id.slice(4)), S.heroes[q.id.slice(4)].gear, armOf(q.id.slice(4))] : '', JSON.stringify(S.arms), S.loot].join(); let queue = [], studio = null, idle = 0;
/** 已經拍好的畫像，還沒拍就回傳空字串。 */
export const shot = q => shots.get(key(q)) || '';
function open() {
  const R = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); R.setPixelRatio(1); R.setSize(W * 2, H * 2, false); R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.15;
  const scene = new T.Scene(), sun = new T.DirectionalLight(0xffe7bf, 3), rim = new T.DirectionalLight(0xbfd4ff, 1.2), cam = new T.PerspectiveCamera(20, W / H, .1, 40); sun.position.set(-3, 5, 6); rim.position.set(4, 3, -4); cam.position.set(0, 2.1, 10.2); cam.lookAt(0, 1.42, 0); scene.add(new T.HemisphereLight(0xdfe9f5, 0x9a8a66, 2.2), sun, rim); return { R, scene, cam, crowd: new Crowd(scene, 8, { fine: 4 }) };
}
function snap(q) {
  const { R, scene, cam, crowd } = studio ||= open(), a = q.make(), w = a.huge || a.beast ? 1.35 : a.shield ? 1.05 : .85; cam.position.z = a.huge ? 16 : 10.2; cam.lookAt(0, a.huge ? 2.2 : 1.42, 0); // 鏡頭固定，體型大小才比得出來
  crowd.begin(); for (const [x, yaw] of [[-w, .35], [w, Math.PI + .5]]) { Object.assign(a, { x, yaw, j: null }); pose(a); crowd.person(a); } crowd.end(); R.render(scene, cam); return R.domElement.toDataURL('image/webp', .85);
}
function close() { if (!studio) return; studio.scene.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); studio.R.dispose(); studio.R.forceContextLoss(); studio = null; }
/** 一次拍一張，不卡住畫面。拍好就呼叫 done(id, 圖)。 */
export function develop(list, done) {
  queue = list.filter(q => !shot(q)); clearTimeout(idle); const next = () => { const q = queue.shift(); if (!q) { idle = setTimeout(close, 4000); return; } const url = snap(q); shots.set(key(q), url); done(q.id, url); idle = setTimeout(next, 16); }; idle = setTimeout(next, 16);
}
