// 音效：遊戲事件對到哪個素材。全部是真實素材，沒有合成音；沒有專屬素材的事件用現有素材變調、截短、疊放。引擎在 audio.js。
import { AudioManager, CATS } from './audio.js';
export const audio = new AudioManager(), snd = audio; audio.preload();
export const unlock = () => audio.unlock(), toggle = () => audio.toggle();
const FIGHT = new Set(['sword', 'swing', 'step', 'hit', 'metal', 'shield', 'clang', 'pierce', 'bow', 'xbow', 'die', 'groan', 'dirt', 'splinter', 'heavy', 'ouch', 'orcOuch', 'slay', 'slice', 'squelch', 'cut', 'stab', 'bash', 'cutPlate', 'cutShield']);
/** 事件歸哪個音量滑桿，沒列的算武器。 */
const CAT = {}; for (const [c, L] of Object.entries({ orc: 'orcOuch groan horde snarl step', buildings: 'wood crash impact chain latch build ladder stone hammer splinter anvil saw mill gateHit gateBreak wallHit wallFall upgrade', ui: 'coin buy poor click', battle: 'tocsin march bell breach alarm cry horn waveStart victory waveWon defeat' })) for (const k of L.split(' ')) CAT[k] = c;
/** 同一個素材在幾個時間點各敲一下。 */
const beat = (times, g, v, o) => times.map(delay => [g, v, { ...o, delay }]);
/** 鐘聲：兵器相擊放慢成金屬長鳴。自己算同時幾個，混戰再吵也不會被擠掉。 */
const bell = (times, v, rate) => beat(times, 'metal_clash', v, { rate, spread: .01, as: 'bell' + rate, cap: 8 });
/** 事件對素材：[素材組, 音量, 其他設定]，設定見 audio.js 的 sample()。 */
export const BIND = {
  // 武器與打鬥
  bow: [['bow_release', 1.3], ['arrow_whoosh', .4, { delay: .05 }]], xbow: [['bow_release', 1.2, { rate: .72 }], ['arrow_shield_impact', .3, { rate: 1.5 }], ['arrow_whoosh', .4, { delay: .04 }]],
  volley: [...beat([0, .05, .11, .18], 'bow_release', 1, { as: 'volley', cap: 8 }), ...beat([.08, .16, .3, .45], 'arrow_whoosh', .6, { rate: .85, as: 'volleyAir', cap: 8 })],
  hit: [['arrow_flesh_impact', .8]], pierce: [['arrow_flesh_impact', .8, { rate: .9 }], ['metal_clash', .4, { rate: 1.25, len: .14 }]], metal: [['metal_clash', .4, { rate: 1.3, len: .16 }]], shield: [['arrow_shield_impact', .9]],
  swing: [['sword_swing', .4]], sword: [['metal_clash', .7]],
  // 近戰命中：砍進肉裡、砍在鐵甲上、砸中、捅進去、劈在木盾上，各有各的聲音
  cut: [['arrow_flesh_impact', 1.15, { rate: .78 }], ['sword_swing', .5, { rate: 1.35, len: .16 }], ['orc_footstep', .45, { rate: 1.1 }]], stab: [['arrow_flesh_impact', 1.2, { rate: .92 }], ['arrow_flesh_impact', .6, { rate: .6, delay: .05 }]],
  bash: [['orc_footstep', .95, { rate: .82 }], ['arrow_flesh_impact', .9, { rate: .6 }], ['arrow_shield_impact', .3, { rate: .7 }]], cutPlate: [['metal_clash', .55, { rate: .86, len: .3 }], ['arrow_shield_impact', .6, { rate: .72 }], ['arrow_flesh_impact', .4, { rate: .7 }]],
  cutShield: [['arrow_shield_impact', 1, { rate: .74 }], ['gate_hit', .22, { rate: 1.9, len: .16 }]], clang: [['metal_clash', .8]], heavy: [['orc_footstep', .9, { rate: .72 }]], dirt: [['orc_footstep', .3, { rate: 1.5 }]], splinter: [['arrow_shield_impact', .9, { rate: .8 }], ['arrow_shield_impact', .6, { rate: 1.3, delay: .07 }]],
  slay: [['arrow_flesh_impact', 1.2, { rate: .7 }], ['sword_swing', .5, { rate: .85 }]], slice: [['sword_swing', .8, { rate: 1.3 }], ['arrow_flesh_impact', .9, { rate: .85, delay: .04 }]], squelch: [['arrow_flesh_impact', 1.2, { rate: .6 }], ['orc_footstep', .5, { rate: 1.3, delay: .06 }]], head: [['arrow_flesh_impact', 1.1, { rate: .8 }], ['arrow_shield_impact', .7, { rate: 1.2 }]],
  ballista: [['bow_release', 1.8, { rate: .5 }], ['arrow_shield_impact', 1, { rate: .6 }], ['arrow_whoosh', .8, { rate: .75 }]], catapult: [['gate_hit', .6, { rate: .85, len: .3 }], ['sword_swing', 1.2, { rate: .6, delay: .06 }]],
  // 人聲：獸人的悶哼升高，像一般人
  ouch: [['orc_hurt', .7, { rate: 1.4 }]], die: [['orc_hurt', .7, { rate: 1.22 }], ['orc_footstep', .5, { delay: .28 }]], cry: [['orc_attack', .8, { rate: 1.35 }]],
  // 英雄：疊兩層，比守軍厚；砍到人時混戰會退後
  heroBow: [['bow_release', 1.8, { rate: .9 }], ['arrow_whoosh', .8, { delay: .04 }]], heroSwing: [['sword_swing', 1.3, { rate: 1.1 }]], heroFlesh: [['arrow_flesh_impact', 1.4, { rate: .8 }], ['orc_footstep', .8, { rate: .9 }]], heroMetal: [['metal_clash', 1.2, { rate: .9 }], ['arrow_shield_impact', .7, { rate: .7 }]], heroShield: [['arrow_shield_impact', 1.5, { rate: .75 }], ['orc_footstep', .6, { rate: .9 }]],
  heroArrow: [['arrow_flesh_impact', 1.4, { rate: .9 }]], heroPing: [['metal_clash', .8, { rate: 1.15 }], ['arrow_shield_impact', .6]], heroThud: [['arrow_shield_impact', 1.4, { rate: .9 }]], heroKill: [['orc_footstep', 1.2, { rate: .6, delay: .03 }]], heroHurt: [['arrow_flesh_impact', 1.2, { rate: .7 }], ['orc_hurt', .8, { rate: 1.25, delay: .03 }]], heroCombo: [['coin_pickup', .5, { rate: .7 }]],
  // 獸人
  orcSwing: [['orc_attack', .7], ['sword_swing', .4]], orcOuch: [['orc_hurt', .9]], groan: [['orc_death', .9]], step: [['orc_footstep', 1, { spread: .08 }]], orcRoar: [['orc_roar', .8]], snarl: [['orc_attack', .8, { rate: .7 }]], horde: [['orc_roar', 1, { delay: .88, rate: .92 }], ['orc_roar', .7, { delay: 1.15, rate: 1.06 }]],
  // 城牆、建造和工坊
  gateHit: [['gate_hit', 1, { cap: 3 }]], gateBreak: [['gate_break', 1.2]], wallHit: [['wall_hit', 1.3]], wallFall: [['wall_collapse', 1.2, { cap: 2 }]], upgrade: [['building_upgrade', 1, { cap: 2 }]],
  wood: [['gate_hit', .5, { rate: 1.5, len: .22 }]], crash: [['gate_break', .9, { rate: 1.1 }]], impact: [['wall_hit', 1.2, { rate: .7 }], ['gate_hit', .5, { rate: .7 }]], stone: [['wall_hit', .5, { rate: 1.4 }]], ladder: [['gate_hit', .8, { rate: 1.2, len: .3 }], ...beat([.22, .36], 'arrow_shield_impact', .5, { rate: .9 })],
  latch: [['arrow_shield_impact', .28, { rate: 2.1, len: .12 }]], chain: beat([0, .11, .22, .33], 'purchase_success', .4, { rate: .55 }), build: beat([0, .16, .34], 'arrow_shield_impact', .7, { rate: 1.1 }), hammer: [['arrow_shield_impact', .3, { rate: 1.4 }]], anvil: beat([0, .3, .45], 'metal_clash', .45, { rate: .8, as: 'anvil', len: .3 }), saw: beat([0, .26, .52], 'sword_swing', .7, { rate: 1.6 }), mill: beat([0, .4], 'gate_hit', .4, { rate: .6, len: .35 }),
  // 介面
  coin: [['coin_pickup', 1.4]], buy: [['purchase_success', 1]], poor: [['insufficient_resources', .8]], click: [['button_click', .6]],
  // 警報各有各的節奏：警鐘慢敲三下，敵人上牆是急促小鐘，進城是低沉大鐘，告急是兩聲短號
  tocsin: bell([0, .58, 1.16], 1.5, .32), bell: bell([0, .17, .34, .51], 1.7, .55), breach: bell([0, .6, 1.2], 1.9, .2), alarm: beat([0, .42], 'wave_start', 1.7, { rate: 1.5, len: .34, spread: 0, as: 'alarm' }), march: [['orc_footstep', 1, { rate: .55 }]],
  horn: [['wave_start', .8, { rate: 1.12, spread: 0, as: 'horn', cap: 1 }]], waveStart: [['wave_start', 1, { spread: 0, cap: 1 }]], waveWon: [['victory', .9, { spread: 0, cap: 1 }]], victory: [['victory', .7, { len: 1.3, spread: 0, as: 'fanfare', cap: 1 }]], defeat: [['defeat', 1, { spread: 0, cap: 1 }]],
};
for (const k of ['orcSwing', 'orcRoar']) CAT[k] = 'orc'; FIGHT.add('orcSwing').add('orcRoar');
const GAP = { groan: 240, ouch: 130, orcOuch: 130, snarl: 1300, orcRoar: 1300, orcSwing: 160, swing: 70, cut: 55, bash: 70, cutPlate: 60, cutShield: 60, step: 130, gateHit: 90 };
/** pan 是聲音的方位：-1 在畫面左邊，1 在右邊。 */
export function play(k, pan = 0, power = 1) { // 名稱尾巴的 1～3 是英雄第幾劍，越大越重
  const w = +(/^hero\D+(\d)$/.exec(k) || [0, 1])[1], own = k.startsWith('hero') || k === 'head'; k = k.replace(/\d$/, ''); const b = BIND[k];
  if (!b || !audio.ctx || !audio.on || !audio.gate(k, GAP[k] || 45)) return; const lane = own ? 'hero' : FIGHT.has(k) ? 'crowd' : 'out', deep = k === 'heroCombo' ? 1.19 ** (w - 1) : .92 ** (w - 1);
  if (own && k !== 'heroSwing' && k !== 'heroBow') audio.duck();
  for (const [g, v, o] of b) audio.sample(g, { ...o, cat: CAT[k] || 'weapons', rate: (o?.rate || 1) * deep, vol: v * power * (own ? .8 + w * .2 : 1), pan, lane });
}
/** 獸人的腳步：跟著走路的姿勢落地，離鏡頭越近越清楚。只聽，不改人。 */
const feet = new WeakMap();
export function steps(foes, eye, side) {
  if (!audio.ctx || !audio.on) return; let best = null, near = 1e9;
  for (const f of foes) { if (!f.orc || f.dead || f.beast || !(f.mv > .3)) continue; const n = Math.floor((f.phase || 0) / Math.PI), was = feet.get(f); feet.set(f, n); if (was === undefined || was === n) continue; const d = Math.hypot(f.x - eye.x, f.y - eye.y, f.z - eye.z); if (d < near) { near = d; best = f; } }
  if (best) play('step', side(best), Math.max(.1, Math.min(.9, 22 / near)));
}
/** 「說明」裡的音量滑桿。 */
export const mixer = icon => `<div class="mixOpts"><b>${icon('snd')} 音量</b>${[['master', '全部'], ...Object.entries(CATS).map(([k, [n]]) => [k, n])].map(([k, n]) => `<label><span>${n}</span><input type="range" data-vol="${k}" min="0" max="150" step="5" value="${Math.round(audio.vol[k] * 100)}"><output>${Math.round(audio.vol[k] * 100)}%</output></label>`).join('')}</div>`;
const TRY = { master: 'sword', weapons: 'sword', orc: 'orcRoar', buildings: 'gateHit', ui: 'coin', battle: 'bell' };
export function setupMixer(root) {
  root.addEventListener('input', ({ target: t }) => { const k = t.dataset.vol; if (!k) return; audio.setVolume(k, t.value / 100); t.nextElementSibling.textContent = t.value + '%'; });
  root.addEventListener('change', ({ target: t }) => { const k = TRY[t.dataset.vol]; if (k) { unlock(); play(k); } });
}
