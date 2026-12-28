// 聲音引擎：預載素材、分類音量、隨機變體和音高、同時發聲上限、環境音循環。哪個遊戲事件用哪個聲音寫在 sfx.js。
const ROOT = new URL('../assets/audio/', import.meta.url), KEY = 'castle.audio.1', MUTE = 'fortressMute';
/** 分類：[名稱, 素材包建議的混音量]。玩家的滑桿 100% 就是這個音量。 */
export const CATS = { weapons: ['武器與打鬥', .75], orc: ['獸人', .65], buildings: ['城牆與建造', .8], ui: ['介面', .6], battle: ['警報與號角', .8], ambience: ['環境風聲', .25] };
const BACK = .6; // 其他人的打鬥退在城主後面
const read = k => { try { return localStorage.getItem(k); } catch (_) { return null; } }, write = (k, v) => { try { localStorage.setItem(k, v); } catch (_) { } };

export class AudioManager {
  constructor() {
    this.ctx = null; this.on = read(MUTE) !== '1'; this.groups = {}; this.live = {}; this.last = {}; this.prev = {}; this.buses = {}; this.air = null; this.ready = null;
    this.vol = { master: 1 }; for (const c in CATS) this.vol[c] = 1;
    try { const s = JSON.parse(read(KEY)); for (const k in this.vol) if (Number.isFinite(s?.[k])) this.vol[k] = Math.max(0, Math.min(1.5, s[k])); } catch (_) { }
  }
  /** 開網頁就下載並解碼，不必等玩家點擊。短音效先載，最大的環境音最後載。壞掉的檔案略過，那個聲音就不響。 */
  preload() {
    return this.ready ||= (async () => {
      const Off = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext, dec = new Off(2, 1, 48000), list = (await (await fetch(new URL('sfx_manifest.json', ROOT))).json()).assets;
      const load = async a => { try { const r = await fetch(new URL(a.file, ROOT)); if (!r.ok) return; const raw = await r.arrayBuffer(), buf = await new Promise((yes, no) => dec.decodeAudioData(raw, yes, no)); (this.groups[a.variant_group] ||= []).push({ id: a.id, cat: a.category, loop: a.loop, buf }); } catch (_) { } };
      await Promise.all(list.filter(a => !a.loop).map(load)); for (const a of list.filter(a => a.loop)) await load(a); this.ambience();
    })().catch(() => { });
  }
  /** 瀏覽器要玩家碰過畫面才准出聲，所以每次點擊都呼叫。 */
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended' && !globalThis.document?.hidden) this.ctx.resume(); return; }
    let C; try { C = new (window.AudioContext || window.webkitAudioContext)(); } catch (_) { return; } this.ctx = C;
    const gain = (v, to) => { const g = C.createGain(); g.gain.value = v; g.connect(to); return g; };
    this.master = gain(this.on ? this.vol.master : 0, C.destination);
    // 三條聲道：城主的打擊走 hero，最厚最響；其他人的打鬥走 crowd，城主打中人時再讓一下；警報、機械和介面走 out
    const out = C.createDynamicsCompressor(); out.connect(gain(.55, this.master)); const hero = C.createDynamicsCompressor(); hero.threshold.value = -9; hero.ratio.value = 5; hero.attack.value = .002; hero.connect(gain(.6, this.master));
    this.lanes = { out, hero, crowd: gain(BACK, out), air: gain(1, this.master) };
    globalThis.document?.addEventListener('visibilitychange', () => document.hidden ? C.suspend() : C.resume()); this.ambience();
  }
  /** 每個分類在每條聲道各有一個音量，調滑桿時正在響的聲音也跟著變。 */
  bus(cat, lane = 'out') { const k = cat + ' ' + lane; if (!this.buses[k]) { const g = this.ctx.createGain(); g.gain.value = this.vol[cat]; g.connect(this.lanes[lane]); this.buses[k] = g; } return this.buses[k]; }
  /** 聲音從哪一側來：-1 在畫面左邊，1 在右邊。回傳接上去的節點。 */
  at(cat, lane, pan) { const bus = this.bus(cat, lane); if (!pan || !this.ctx.createStereoPanner) return bus; const p = this.ctx.createStereoPanner(); p.pan.value = pan; p.connect(bus); setTimeout(() => p.disconnect(), 6000); return p; }
  duck() { const g = this.lanes.crowd.gain, t = this.ctx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(BACK * .35, t, .008); g.setTargetAtTime(BACK, t + .16, .09); }
  has(group) { return !!this.groups[group]?.length; }
  /** 同一個名稱在 gap 毫秒內只准響一次。 */
  gate(k, gap) { const n = performance.now(); if (n - (this.last[k] ?? -Infinity) < gap) return false; this.last[k] = n; return true; }
  /** 放一個素材。as 是另外計數的名稱（警鐘不和刀劍搶名額），cap 是同一名稱最多同時幾個，滿了就不放；變體不連續重複；音高隨機差 spread；len 秒後收掉；cat 是歸哪個音量滑桿。 */
  sample(group, { vol = 1, pan = 0, lane = 'out', delay = 0, rate = 1, spread = .04, cap = 4, as = group, len = 0, cat } = {}) {
    const L = this.groups[group]; if (!this.ctx || !this.on || !L?.length || (this.live[as] || 0) >= cap) return false;
    let i = Math.random() * L.length | 0; if (L.length > 1 && i === this.prev[as]) i = (i + 1) % L.length; this.prev[as] = i;
    const a = L[i], C = this.ctx, s = C.createBufferSource(), g = C.createGain(), t = C.currentTime + delay, v = vol * CATS[a.cat][1]; s.buffer = a.buf; s.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * spread); g.gain.value = v; s.connect(g).connect(this.at(cat || a.cat, lane, pan));
    this.live[as] = (this.live[as] || 0) + 1; s.onended = () => { this.live[as]--; g.disconnect(); }; s.start(t); if (len) { g.gain.setTargetAtTime(0, t + len * .6, len * .13); s.stop(t + len * 1.4); } return true;
  }
  ambience() { const L = this.groups.forest_wind; if (this.air || !this.ctx || !L) return; const C = this.ctx, s = this.air = C.createBufferSource(), g = C.createGain(); s.buffer = L[0].buf; s.loop = true; g.gain.setValueAtTime(0, C.currentTime); g.gain.linearRampToValueAtTime(CATS.ambience[1], C.currentTime + 2); s.connect(g).connect(this.bus('ambience', 'air')); s.start(); }
  ease(p, v) { p.cancelScheduledValues(this.ctx.currentTime); p.setTargetAtTime(v, this.ctx.currentTime, .03); }
  setVolume(k, v) { this.vol[k] = v; write(KEY, JSON.stringify(this.vol)); if (!this.ctx) return; if (k === 'master') this.ease(this.master.gain, this.on ? v : 0); else for (const b in this.buses) if (b.startsWith(k + ' ')) this.ease(this.buses[b].gain, v); }
  toggle() { this.on = !this.on; write(MUTE, this.on ? '0' : '1'); if (this.ctx) this.ease(this.master.gain, this.on ? this.vol.master : 0); return this.on; }
}
