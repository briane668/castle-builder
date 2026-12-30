// 大軍測試場景：網址加 ?horde=1500。完整城堡、上千獸人往前壓，由玩家招募的士兵一箭一箭射倒；點哪裡，全體就朝哪裡放箭雨。
// 不碰玩家的存檔（G.sandbox），城門和主塔不會破，只為了看氣勢和量效能。
import * as X from './game.js';
import * as T from '../lib/three.module.min.js';
import * as rain from './volley.js';
import { muster } from './host.js';
import { makeHordeView } from './hordeview.js';
import { straighten } from './land.js';
import { POSTS } from './layout.js';
import { icon } from './icons.js';
const { S, G, hooks } = X, { min, max } = Math;
export const asked = () => { const n = +new URLSearchParams(globalThis.location?.search).get('horde'); return n > 0 ? min(8000, max(50, n | 0)) : 0; };
/** 雲梯一開始就排在方陣的走道裡，go 是幾秒後出發。 */
const LEAD = [[-1, 0, 30, 3], [1, 0, 30, 3], [0, -1, 30, 8], [0, 1, 30, 8], [1, 0, 44, 16], [-1, 0, 44, 20]].map(([s, fs, z, go]) => ({ side: s < 0 ? 'L' : 'R', fs, x: (s || fs) * (fs ? 31.6 : 15.7), z, go }));
/** 玩家存檔裡招募的弓弩手。只讀不寫。 */
export function recruits() { try { const d = JSON.parse(localStorage.getItem('castle2')); return (d && d.v === 2 && d.men || []).filter(m => m.kind === 'archer' || m.kind === 'xbow'); } catch (_) { return []; } }

export function startHorde({ scene, cam, rebuild, view, unlock }) {
  let H, V, frames = [], shown = 0, lean = 0, leanAt = 0, won = 0; const el = document.createElement('div'); el.id = 'horde'; document.body.append(el); document.body.classList.add('hordeOn');
  const ring = new T.Mesh(new T.RingGeometry(rain.RAIN.near - .3, rain.RAIN.near, 40).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0xffd25a, transparent: true, depthTest: false })); ring.visible = false; ring.renderOrder = 5; ring.frustumCulled = false; scene.add(ring);
  function begin(n) {
    const mine = recruits(); if (V) V.drop(); G.horde = null; X.load(true); S.orcs = true; X.setStage(3); S.gold = 1e5; S.up.homes = 3; S.up.farm = 3; S.use.farm = 'store'; S.up.barracks = 1;
    for (const m of S.men) if (m.kind !== 'sword') m.aid = 1; const post = S.men.filter(m => m.aid); for (const p of POSTS) if (p.kind === 'bow') { const m = X.hire('archer', p.id); if (m) { m.aid = 1; post.push(m); } }
    post.forEach((m, i) => { const o = mine[i]; if (o) Object.assign(m, { aid: 0, look: null, kind: o.kind, cls: o.cls, name: o.name, kills: o.kills || 0, served: o.served, seed: o.seed }); }); // 自己的士兵先站，不夠的由援軍補
    S.wave = 8; rebuild(); X.startWave(); G.foes = []; G.teams = []; G.spawn = [{ t: 1e9, kind: 'militia', x: 0 }]; for (const h of G.heroes) h.k0 = h.kills || 0;
    H = muster(n, LEAD).H; V = makeHordeView(scene, H); won = 0; lean = 0; leanAt = 6; frames = []; view(); el.querySelectorAll('[data-n]').forEach(b => b.classList.toggle('on', +b.dataset.n === n));
  }
  /** 點的地方放箭雨。上一輪放完就能再點。 */
  function fire(x, z) { G.rainAt = 0; if (!rain.call({ x, z })) return false; ring.position.set(x, .3, z); ring.visible = true; ring.material.opacity = 1; return true; }
  el.innerHTML = `<b></b><span class="fps"></span><ol></ol><p>士兵會自己瞄準射箭。點敵人，全體就朝那裡放箭雨。拖曳移動，右鍵轉向，滾輪縮放。</p><div>${[500, 1500, 3000, 5000].map(n => `<button data-n="${n}">${icon('orc')}${n} 人</button>`).join('')}</div><button class="out">${icon('port')}回到遊戲</button>`;
  el.addEventListener('click', e => { unlock(); const b = e.target.closest('button'); if (!b) return; b.blur(); if (b.dataset.n) begin(+b.dataset.n); else location.search = 'old=1'; });
  const v = new T.Vector3(), ray = new T.Raycaster(), ndc = new T.Vector2();
  /** 畫面上的一點落在城外的哪裡。 */
  const ground = (px, py) => { ndc.set(px / innerWidth * 2 - 1, 1 - py / innerHeight * 2); ray.setFromCamera(ndc, cam); const o = ray.ray.origin, d = ray.ray.direction; if (d.y > -.02) return null; let t = o.y / -d.y; for (let i = 0; i < 8; i++) { straighten(v.copy(o).addScaledVector(d, t)); t += v.y / -d.y; } return v; };
  const api = {
    get H() { return H; }, get V() { return V; }, begin, fire,
    step(dt) {
      if (G.day || G.over) return; G.horde.step(dt); Object.assign(G, { doorHp: X.maxDoor(), portHp: X.maxPort(), keepHp: max(G.keepHp, 400) }); for (const m of [...G.heroes, ...S.men]) m.hp = max(m.hp, (m.max || 100) * .5); // 測試場景：守軍撐得住
      if (!won && !H.alive && !G.foes.some(f => !f.dead)) { won = 1; hooks.alert('全部射倒了！選人數再來一場'); }
    },
    draw(dt, now = performance.now()) {
      V.draw(H, cam); if (ring.visible) { ring.material.opacity -= dt * .6; ring.visible = ring.material.opacity > 0; }
      if (dt > 0) { frames.push(now); while (frames.length && now - frames[0] > 3000) frames.shift(); } if (now - shown < 300) return; shown = now; const gaps = frames.slice(1).map((t, i) => t - frames[i]).sort((a, b) => a - b), fps = gaps.length > 5 ? Math.round(1000 / (gaps.reduce((a, b) => a + b, 0) / gaps.length)) : '—', slow = gaps.length > 5 ? Math.round(1000 / gaps[gaps.length * .95 | 0]) : '—';
      if (fps < 40 && lean < 2 && frames.length > 60 && H.t > leanAt) { V.save(++lean); leanAt = H.t + 5; }
      el.querySelector('b').textContent = `還有 ${H.alive + G.foes.reduce((a, f) => a + !f.dead, 0)} 個獸人 · 打倒 ${S.kills}`; el.querySelector('.fps').textContent = `每秒 ${fps} 格，最慢時 ${slow} 格${['', '（已簡化近看的模型）', '（已簡化模型並拿掉影子）'][lean]}`;
      const best = [...G.heroes.map(h => [h.name, (h.kills || 0) - (h.k0 || 0), '英雄']), ...S.men.map(m => [m.name, m.kills - (m.beforeKills || 0), m.aid ? '援軍' : '你的士兵'])].sort((a, b) => b[1] - a[1]).slice(0, 6).filter(a => a[1] > 0); const ol = el.querySelector('ol'); ol.replaceChildren(...best.map(([n, k, w]) => { const li = document.createElement('li'), i = document.createElement('i'); i.textContent = w; li.append(n, i, `${k} 個`); return li; }));
    },
    click(x, y) { const p = ground(x, y); if (p && p.z > 3 && !fire(p.x, p.z)) hooks.alert('正在放箭'); },
  };
  G.sandbox = 1; begin(asked()); return api;
}
