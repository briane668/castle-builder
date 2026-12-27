// 音效：遊戲事件對到哪個聲音。有素材就放素材，素材還沒載好或沒有對應素材時用合成音。引擎在 audio.js。
import { AudioManager, CATS } from './audio.js';
export const audio = new AudioManager(), snd = audio; audio.preload();
let C = null, dst, nb;
export function unlock() { audio.unlock(); if (C || !audio.ctx) return; C = audio.ctx; nb = C.createBuffer(1, C.sampleRate, C.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
export const toggle = () => audio.toggle();
const env = (v, a, d, t) => { const g = C.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); g.connect(dst); return g; };
const noise = (v, d, f, q = 1, type = 'bandpass', at = 0, f2) => { const t = C.currentTime + at, s = C.createBufferSource(), b = C.createBiquadFilter(); s.buffer = nb; b.type = type; b.frequency.setValueAtTime(f, t); if (f2) b.frequency.exponentialRampToValueAtTime(f2, t + d); b.Q.value = q; s.connect(b).connect(env(v, .003, d, t)); s.start(t, Math.random() * .5, d + .1); };
const tone = (v, d, f, f2 = f, type = 'sine', at = 0, a = .004) => { const t = C.currentTime + at, o = C.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + d); o.connect(env(v, a, d, t)); o.start(t); o.stop(t + a + d + .05); };
/** 人聲：聲帶的鋸齒波經過兩個共鳴腔，嘴型由「呃」張成「啊」。f 是起音、最高音、收尾的音高。 */
const voice = (v, d, f, m1, m2, at = 0) => { const t = C.currentTime + at, o = C.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f[0], t); o.frequency.exponentialRampToValueAtTime(f[1], t + d * .25); o.frequency.exponentialRampToValueAtTime(f[2], t + d); for (const [a, b, q, g] of [[...m1, 5, 1], [...m2, 7, .6]]) { const w = C.createBiquadFilter(); w.type = 'bandpass'; w.Q.value = q; w.frequency.setValueAtTime(a, t); w.frequency.exponentialRampToValueAtTime(b, t + d * .4); o.connect(w).connect(env(v * g, .015, d, t)); } o.start(t); o.stop(t + d + .1); };
const FIGHT = new Set(['sword', 'swing', 'step', 'hit', 'metal', 'shield', 'clang', 'pierce', 'bow', 'xbow', 'die', 'groan', 'dirt', 'splinter', 'heavy', 'ouch', 'orcOuch', 'slay', 'slice', 'squelch']);
/** 合成音屬於哪個音量分類，沒列的算武器。 */
const CAT = {}; for (const [c, L] of Object.entries({ orc: 'orcOuch groan horde snarl step', buildings: 'wood crash impact chain build ladder stone hammer splinter anvil saw mill gateHit gateBreak wallHit wallFall upgrade', ui: 'coin buy poor click', battle: 'tocsin march bell breach alarm cry horn waveStart victory waveWon defeat' })) for (const k of L.split(' ')) CAT[k] = c;
/** 事件對素材：[素材組, 音量, 其他設定]。too 代表和合成音一起放；sub 是素材沒載好時改用哪個合成音。 */
export const BIND = {
  bow: { s: [['bow_release', 1.3], ['arrow_whoosh', .4, { delay: .05 }]] }, xbow: { too: 1, s: [['arrow_whoosh', .4, { delay: .04 }]] }, ballista: { too: 1, s: [['arrow_whoosh', .8, { rate: .75 }]] },
  hit: { s: [['arrow_flesh_impact', .8]] }, shield: { s: [['arrow_shield_impact', .9]] }, swing: { s: [['sword_swing', .4]] }, sword: { s: [['metal_clash', .6]] }, clang: { s: [['metal_clash', .8]] },
  // 城主的打擊保留自己的合成音，素材疊在上面，才不會和守軍一樣
  heroBow: { too: 1, s: [['bow_release', 1.8, { rate: .9 }], ['arrow_whoosh', .8, { delay: .04 }]] }, heroArrow: { too: 1, s: [['arrow_flesh_impact', 1]] }, heroThud: { too: 1, s: [['arrow_shield_impact', 1]] }, heroMetal: { too: 1, s: [['metal_clash', .8]] }, heroSwing: { too: 1, s: [['sword_swing', .8]] },
  orcSwing: { s: [['orc_attack', .7], ['sword_swing', .4]] }, orcOuch: { s: [['orc_hurt', .9]] }, groan: { s: [['orc_death', .9]] }, step: { s: [['orc_footstep', 1, { spread: .08 }]] },
  horde: { s: [['orc_roar', 1, { delay: .88, rate: .92 }], ['orc_roar', .7, { delay: 1.15, rate: 1.06 }]] }, orcRoar: { sub: 'snarl', s: [['orc_roar', .8]] },
  gateHit: { sub: 'wood', s: [['gate_hit', 1, { cap: 3 }]] }, gateBreak: { sub: 'crash', s: [['gate_break', 1.2]] }, wallHit: { sub: 'impact', s: [['wall_hit', 1.3]] }, wallFall: { sub: 'crash', s: [['wall_collapse', 1.2, { cap: 2 }]] }, upgrade: { sub: 'build', s: [['building_upgrade', 1, { cap: 2 }]] },
  coin: { s: [['coin_pickup', 1.4]] }, buy: { sub: 'coin', s: [['purchase_success', 1]] }, poor: { s: [['insufficient_resources', .8]] }, click: { s: [['button_click', .6]] },
  waveStart: { sub: 'horn', s: [['wave_start', 1, { spread: 0, cap: 1 }]] }, waveWon: { sub: 'victory', s: [['victory', .9, { spread: 0, cap: 1 }]] }, defeat: { sub: 'breach', s: [['defeat', 1, { spread: 0, cap: 1 }]] },
};
for (const k of ['orcSwing', 'orcRoar']) CAT[k] = 'orc'; FIGHT.add('orcSwing').add('orcRoar');
const GAP = { groan: 240, ouch: 130, orcOuch: 130, snarl: 1300, orcRoar: 1300, orcSwing: 160, swing: 70, step: 130, gateHit: 90 };
/** pan 是聲音的方位：-1 在畫面左邊，1 在右邊。 */
export function play(k, pan = 0, power = 1) { // 名稱尾巴的 1～3 是城主第幾劍，越大越重
  const w = +(/^hero\D+(\d)$/.exec(k) || [0, 1])[1], own = k.startsWith('hero') || k === 'head'; k = k.replace(/\d$/, '');
  if (!C || !audio.on || !audio.gate(k, GAP[k] || 45)) return; const r = .9 + Math.random() * .2, lane = own ? 'hero' : FIGHT.has(k) ? 'crowd' : 'out', b = BIND[k];
  if (own && k !== 'heroSwing' && k !== 'heroBow') audio.duck();
  if (b && b.s.every(q => audio.has(q[0]))) { for (const [g, v, o] of b.s) audio.sample(g, { ...o, vol: v * power * (own ? .8 + w * .2 : 1), pan, lane }); if (!b.too) return; }
  dst = audio.at(CAT[k] || 'weapons', lane, pan); const q = b?.sub || k;
  ({
    // 警報各有各的聲音：雲梯是木頭撞牆，敵人上牆是急促小鐘，進城是低沉大鐘
    tocsin() {
      for (const at of [0,.58,1.16]) {
        for (const [f,v,d] of [[328,.32,1.7],[664,.16,1.1],[895,.09,.72],[1430,.06,.39]])
          tone(v,d,f,f*.996,'sine',at);
        noise(.13,.055,1900,2,'bandpass',at);
      }
    },
    march() {
      tone(.57*power,.42,130,49,'sine');
      tone(.25*power,.25,188,92,'triangle');
      noise(.35*power,.15,840,.85,'lowpass',0,180);
    },
    ladder() { noise(.5, .2, 480, .8, 'lowpass', 0, 160); tone(.4, .2, 120, 60, 'triangle'); for (const t of [.22, .36, .47]) noise(.2, .07, 1300 * r, 5, 'bandpass', t); },
    bell() { for (const at of [0, .17, .34, .51]) { tone(.2, .4, 1175, 1170, 'triangle', at); tone(.08, .3, 2790, 2780, 'sine', at); } },
    breach() { for (const at of [0, .5, 1]) { tone(.42, 1.1, 262, 259, 'triangle', at); tone(.2, .8, 627, 622, 'sine', at); noise(.12, .05, 1800, 2, 'bandpass', at); } },
    cry() { tone(.16, .42, 330 * r, 190, 'sawtooth', 0, .05); noise(.16, .36, 900, 3, 'bandpass', 0, 480); },
    pierce() { tone(.2, .1, 900 * r, 300, 'triangle'); noise(.42, .08, 3200, 1.6, 'bandpass', 0, 900); tone(.26, .1, 150, 60, 'sine', .03); },
    clang() { tone(.17, .3, 640 * r, 610, 'triangle'); tone(.08, .24, 1510 * r, 1480, 'sine'); noise(.18, .05, 2400, 2); },
    anvil() { for (const at of [0, .28, .42]) { tone(.14, .34, 1480 * r, 1450, 'triangle', at); noise(.16, .04, 4000, 3, 'bandpass', at); } },
    saw() { for (const at of [0, .24, .48]) noise(.24, .2, 900, 2, 'bandpass', at, 1700); },
    mill() { for (const at of [0, .35]) { noise(.3, .32, 260, 1.5, 'lowpass', at, 140); tone(.05, .3, 210, 260, 'sawtooth', at, .08); } },
    horde() {
      for (let i = 0; i < 6; i++) {
        const at = .88 + i * .11, f = 63 + Math.random() * 36;
        tone(.045, .98, f, f * 1.55, 'sawtooth', at, .16);
        noise(.23, .85, 360 + i * 50, 3, 'bandpass', at, 910);
      }
    },
    snarl() { tone(.14, .55, 86, 140, 'sawtooth', 0, .09); noise(.36, .52, 330, 2, 'bandpass', .02, 850); },
    ouch() { const p = 150 * r * (.85 + Math.random() * .4); voice(.95, .3, [p, p * 1.5, p * .75], [480, 780], [1100, 1300]); noise(.1, .16, 1500, 1.5, 'bandpass', .02); },
    orcOuch() { const p = 82 * r * (.85 + Math.random() * .4); voice(1.1, .36, [p, p * 1.6, p * .7], [380, 640], [850, 1050]); noise(.2, .26, 500, 2, 'bandpass', .02, 260); },
    slay() { tone(.6, .2, 120 * r, 38); noise(.55, .13, 900 * r, .7, 'bandpass', 0, 220); noise(.3, .22, 2600, 1.2, 'bandpass', .03, 700); },
    heroCombo() { tone(.26, .22, 392 * 1.19 ** w, 392 * 1.19 ** w, 'triangle'); tone(.12, .3, 784 * 1.19 ** w, 784 * 1.19 ** w, 'sine', .04); },
    groan() { tone(.1, .38, 112*r, 43, 'sawtooth', 0, .03); noise(.34, .34, 540, 2, 'bandpass', 0, 130); },
    slice() { noise(.42, .07, 3200 * r, 1.1, 'bandpass', 0, 900); noise(.5, .16, 620 * r, .8, 'lowpass', .04, 140); tone(.3, .12, 130 * r, 48, 'sine', .04); },
    squelch() { noise(.7, .05, 1900 * r, .7, 'bandpass', 0, 300); tone(.6, .14, 210 * r, 40, 'sine'); for (const t of [.05, .1, .17]) noise(.34, .09, 520 * r, 1.6, 'bandpass', t, 170); },
    splinter() { for (const t of [0, .04, .12]) noise(.32, .14, 1500*r, .9, 'bandpass', t, 290); },
    impact() { tone(.64, .46, 103, 32, 'triangle'); noise(.65, .32, 860, .8, 'lowpass', 0, 110); noise(.28, .14, 2100, 2, 'bandpass', .08); },
    alarm() { for (const at of [0, .32]) { tone(.24, .56, 520, 510, 'triangle', at); tone(.09, .36, 1120, 1110, 'sine', at); } },
    heavy() { noise(.36, .16, 1600, .6, 'bandpass', 0, 230); tone(.46, .19, 145, 48); },
    victory() { [294, 370, 440, 587].forEach((f, i) => tone(.22, .58, f, f, 'triangle', i * .14, .03)); },
    heroSwing() { noise(.5 + w * .14, .12 + w * .04, 620 - w * 90, 1.1, 'bandpass', 0, 2300 - w * 350); },
    heroFlesh() { noise(.6, .07, 1500 * r, .7, 'bandpass', 0, 320); noise(.5, .1 + w * .03, 300, .8, 'lowpass'); tone(.5 + w * .12, .1 + w * .05, (165 - w * 18) * r, 42); if (w > 2) { tone(.6, .32, 74, 30, 'sine', .01); noise(.4, .12, 900, .6, 'bandpass', .02, 180); } },
    heroMetal() { for (const [f, v] of [[830, .2], [1390, .13], [2240, .08]]) tone(v + w * .03, .2 + w * .07, f * r, f * r * .985, 'triangle'); noise(.45, .05, 3600, 1.2); tone(.45 + w * .12, .1 + w * .04, 140 * r, 48); if (w > 2) { tone(.55, .3, 72, 30, 'sine', .01); noise(.4, .16, 1300, .7, 'bandpass', .01, 260); } },
    heroShield() { tone(.5 + w * .08, .12 + w * .03, 215 * r, 85, 'triangle'); noise(.55, .08, 820 * r, 1, 'bandpass', 0, 380); if (w > 2) { tone(.55, .28, 78, 32, 'sine', .01); for (const t of [.03, .08, .15]) noise(.4, .12, 1500 * r, .9, 'bandpass', t, 300); } },
    heroArrow() { noise(.55, .06, 2100 * r, .9, 'bandpass', 0, 420); tone(.55, .12, 175 * r, 52); }, heroPing() { tone(.2, .24, 1180 * r, 1150, 'triangle'); tone(.1, .16, 2650 * r, 2600); noise(.4, .05, 3200, 1.4); tone(.35, .08, 150, 60); }, heroThud() { tone(.5, .12, 230 * r, 110, 'triangle'); noise(.45, .07, 950, 1.2); },
    heroKill() { tone(.6, .3, 92 * r, 33, 'sine', .035); noise(.4, .2, 240, .8, 'lowpass', .035, 90); }, heroHurt() { tone(.55, .18, 125, 46); noise(.5, .14, 520, .8, 'lowpass', 0, 160); tone(.13, .24, 158 * r, 92, 'sawtooth', .03, .02); },
    heroBow() { tone(.5, .16, 190 * r, 80, 'triangle'); noise(.35, .16, 2600, .7, 'bandpass', 0, 900); }, bow() { tone(.12, .1, 210 * r, 100, 'triangle'); noise(.09, .12, 2300, .8); }, hammer() { noise(.06, .07, 1500 * r, 2, 'bandpass'); tone(.05, .05, 320 * r, 190, 'triangle'); }, catapult() { tone(.45, .3, 80 * r, 45, 'triangle'); noise(.35, .35, 500, .7, 'bandpass', .05, 1400); noise(.4, .1, 700, 1, 'lowpass', .16); }, ballista() { tone(.5, .22, 95 * r, 40, 'square'); noise(.45, .16, 1100, .8, 'bandpass', 0, 300); noise(.2, .06, 2600, 3, 'bandpass', .02); }, xbow() { tone(.2, .08, 130 * r, 60, 'square'); noise(.18, .07, 1500); }, hit() { noise(.4, .09, 420 * r, .9, 'lowpass'); tone(.3, .08, 130 * r, 60); }, head() { tone(.5, .16, 95, 45); noise(.45, .12, 1700, 2); }, metal() { tone(.12, .22, 1650 * r, 1500, 'triangle'); noise(.2, .05, 4200, 3); }, shield() { tone(.3, .1, 240 * r, 150, 'triangle'); noise(.35, .07, 900, 1.5); }, sword() { tone(.05, .25, 2300 * r, 2150, 'triangle'); noise(.13, .05, 5200, 3); }, stone() { noise(.14, .05, 2600 * r, 2); }, dirt() { noise(.12, .06, 500, 1, 'lowpass'); }, wood() { tone(.35, .14, 105 * r, 58, 'triangle'); noise(.3, .09, 600); }, crash() { noise(.8, .6, 700, .5, 'lowpass', 0, 90); tone(.6, .4, 70, 32); }, die() { tone(.09, .28, 210 * r, 95, 'sawtooth', .03, .03); noise(.2, .14, 260, 1, 'lowpass', .28); }, chain() { for (let i = 0; i < 7; i++) noise(.16, .04, 3000 + Math.random() * 1500, 5, 'bandpass', i * .075); }, build() { for (const i of [0, .13, .3]) { tone(.3, .09, 180 * r, 120, 'triangle', i); noise(.3, .05, 1800, 2, 'bandpass', i); } }, coin() { tone(.12, .18, 1900, 1900, 'triangle'); tone(.12, .25, 2500, 2500, 'triangle', .07); }, horn() { for (const [f, a] of [[147, 0], [220, .55]]) { tone(.22, .9, f, f, 'sawtooth', a, .12); tone(.12, .9, f * 2, f * 2, 'triangle', a, .12); } } }[q] || (() => { }))();
}
/** 獸人的腳步：跟著走路的姿勢落地，離鏡頭越近越清楚。只聽，不改人。 */
const feet = new WeakMap();
export function steps(foes, eye, side) {
  if (!C || !audio.on) return; let best = null, near = 1e9;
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
