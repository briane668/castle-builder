// 人海測試場景：網址加 ?horde=1500。完整城堡、全部弓箭手、上千獸人往前壓，點哪裡箭雨就落在哪裡。
// 不碰玩家的存檔（G.sandbox），城門和主塔不會破，只為了看氣勢和量效能。
import * as X from './game.js';
import * as T from '../lib/three.module.min.js';
import { makeHorde, HORDE, STORM } from './horde.js';
import { makeHordeView } from './hordeview.js';
import { bend, straighten } from './land.js';
import { POSTS } from './layout.js';
import { icon } from './icons.js';
const { S, G, hooks } = X, { min, max, hypot, random } = Math;
export const asked = () => { const n = +new URLSearchParams(globalThis.location?.search).get('horde'); return n > 0 ? min(8000, max(50, n | 0)) : 0; };

export function startHorde({ scene, cam, rebuild, view, unlock }) {
  let H, V, next = 0, ladder = 6, frames = [], shown = 0, wait = 0, queued = null; const el = document.createElement('div'); el.id = 'horde'; document.body.append(el); document.body.classList.add('hordeOn');
  const ring = new T.Mesh(new T.RingGeometry(STORM.wide - .3, STORM.wide, 40).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0xffd25a, transparent: true, depthTest: false })); ring.visible = false; ring.renderOrder = 5; ring.frustumCulled = false; scene.add(ring);
  function begin(n) {
    if (V) V.drop(); X.load(true); S.orcs = true; X.setStage(3); S.gold = 1e5; S.up.homes = 3; S.up.farm = 3; S.use.farm = 'store'; S.up.barracks = 1; S.up.bow = 0;
    for (const p of POSTS) if (p.kind === 'bow') X.hire('archer', p.id); S.wave = 8; rebuild(); X.startWave(); G.foes = []; G.teams = []; G.spawn = [{ t: 1e9, kind: 'militia', x: 0 }];
    H = makeHorde(n); V = makeHordeView(scene, n); next = 2; ladder = 6; frames = []; view(); el.querySelectorAll('[data-n]').forEach(b => b.classList.toggle('on', +b.dataset.n === n));
  }
  const bows = () => S.men.filter(m => m.kind !== 'sword' && m.hp > 0 && m.y > 1);
  function fire(x, z, mine = false) { if (wait > 0) { if (mine) queued = { x, z }; return; } const L = bows(); if (!L.length) return; wait = STORM.gap; next = H.t + 5; for (const m of L) m.yaw = Math.atan2(x - m.x, z - m.z); V.fire(H.volley(L, x, z)); ring.position.set(x, .3, z); ring.visible = mine; ring.material.opacity = 1; hooks.sfx('volley', L[0]); }
  el.innerHTML = `<b></b><span class="fps"></span><p>點敵人就放箭雨。拖曳移動，右鍵轉向，滾輪縮放。</p><div>${[500, 1500, 3000, 5000].map(n => `<button data-n="${n}">${icon('orc')}${n} 人</button>`).join('')}</div><button class="out">${icon('port')}回到遊戲</button>`;
  el.addEventListener('click', e => { unlock(); const b = e.target.closest('button'); if (!b) return; b.blur(); if (b.dataset.n) begin(+b.dataset.n); else location.search = ''; });
  const v = new T.Vector3(), ray = new T.Raycaster(), ndc = new T.Vector2();
  /** 畫面上的一點落在城外的哪裡。 */
  const ground = (px, py) => { ndc.set(px / innerWidth * 2 - 1, 1 - py / innerHeight * 2); ray.setFromCamera(ndc, cam); const o = ray.ray.origin, d = ray.ray.direction; if (d.y > -.02) return null; let t = o.y / -d.y; for (let i = 0; i < 8; i++) { straighten(v.copy(o).addScaledVector(d, t)); t += v.y / -d.y; } return v; };
  const api = {
    get H() { return H; }, begin, fire,
    step(dt) {
      if (G.day || G.over) return; wait -= dt; if (queued && wait <= 0) { const q = queued; queued = null; fire(q.x, q.z, true); } H.step(dt); Object.assign(G, { doorHp: X.maxDoor(), portHp: X.maxPort(), keepHp: max(G.keepHp, 400) }); G.hero.hp = 100; for (const m of S.men) m.hp = max(m.hp, m.max * .5); // 測試場景：守軍撐得住
      const real = G.foes.reduce((a, f) => a + !f.dead, 0); if (real < HORDE.real) for (const o of H.promote(min(6, HORDE.real - real))) { const side = Math.abs(o.x) > 27 ? Math.sign(o.x) : 0, f = X.bornFoe(random() < .25 ? 'shield' : 'militia', o.x, o.z, { ...side ? { fs: side, goal: 'flank' } : {} }); if (!side && random() < .5) f.goal = 'climb'; G.foes.push(f); }
      if (H.alive > 60 && H.t > ladder) { ladder = H.t + 9; const k = random() * 4 | 0; G.spawn.unshift(k < 2 ? { t: 0, team: 'ladder', side: k ? 'R' : 'L', gear: 1, x: (k ? 1 : -1) * 17, z: 24 } : { t: 0, team: 'ladder', fs: k > 2 ? 1 : -1, x: (k > 2 ? 1 : -1) * 26, gear: 1, z: 26 }); }
      const hits = H.land((x, z) => { const f = G.foes.find(f => !f.dead && f.zone === 'field' && hypot(f.x - x, f.z - z) < .8); if (f) X.hurtFoe(f, 40, null); }); if (hits > 2) hooks.sfx('orcOuch', { x: ring.position.x, y: 0, z: ring.position.z });
      if (H.t > next && H.alive) { const p = H.thick(); if (p) fire(p.x, p.z); next = H.t + 5; } if (!H.alive && G.spawn[0]?.t === 1e9 && !G.foes.some(f => !f.dead)) { hooks.alert('全部射倒了！選人數再來一場'); G.spawn[0].t = 2e9; }
    },
    draw(dt, now = performance.now()) {
      V.draw(H); if (ring.visible) { ring.material.opacity -= dt * .6; ring.visible = ring.material.opacity > 0; }
      if (dt > 0) { frames.push(now); while (frames.length && now - frames[0] > 3000) frames.shift(); } if (now - shown < 300) return; shown = now; const gaps = frames.slice(1).map((t, i) => t - frames[i]).sort((a, b) => a - b), fps = gaps.length > 5 ? Math.round(1000 / (gaps.reduce((a, b) => a + b, 0) / gaps.length)) : '—', slow = gaps.length > 5 ? Math.round(1000 / gaps[gaps.length * .95 | 0]) : '—';
      el.querySelector('b').textContent = `還有 ${H.alive + G.foes.reduce((a, f) => a + !f.dead, 0)} 個獸人 · 射倒 ${S.kills + H.killed}`; el.querySelector('.fps').textContent = `每秒 ${fps} 格，最慢時 ${slow} 格`;
    },
    click(x, y) { const p = ground(x, y); if (p && p.z > 3) fire(p.x, p.z, true); },
  };
  G.sandbox = 1; begin(asked()); return api;
}
