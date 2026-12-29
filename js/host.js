// 大軍：把人海（horde.js）接上戰鬥規則。後排每個人都是真的敵人，只是還沒輪到他時不必一直算；
// 有人瞄準他、箭飛到他身邊時才擺出完整的身體，射中了就和其他敵人一樣流血、倒下、算進射手的擊殺。純規則，不碰畫面。
import { S, G, FOE, bornFoe } from './game.js';
import { makeHorde, HORDE } from './horde.js';
import { pose, hitActor } from './pose.js';
import { reach, bowOf, can } from './range.js';
const { abs, hypot, min, max, random, floor } = Math;

/** 叫來 n 個人的大軍，接到 G.horde。lead 是一開始就排在走道裡的雲梯隊。 */
export function muster(n, lead = []) {
  const H = makeHorde(n), body = new Map(), due = [], marked = new WeakSet(); let ladder = 24;
  /** 照人海裡那個人的長相、姿勢、步伐生出完整的敵人，看不出換手。大軍的步兵和炮灰一樣，一箭就倒，盾兵和弓手也只有一半耐打。 */
  const wear = (f, o) => { Object.assign(f, bornFoe(o.kind, o.x, o.z, { yaw: o.yaw, phase: o.phase, mv: o.mv, roar: o.roar, t: o.t, seed: o.seed, spear: o.spear, size: (FOE[o.kind].size || 1) * o.size }), { look: null }); if (o.kind === 'militia') { f.hp = f.max = 12; f.gold = 1; f.dmg *= .5; } else if (o.kind !== 'knight') { f.hp = f.max *= .5; f.shHp *= .5; } return f; };
  /** 第 k 個人的身體，擺成他現在的樣子。同一格時間只擺一次。 */
  const at = k => { let f = body.get(k); const o = f && f.ht === H.t ? null : H.peek(k); if (!f) { body.set(k, f = wear({}, o)); f.hk = k; } else if (o) Object.assign(f, { x: o.x, z: o.z, yaw: o.yaw, phase: o.phase, mv: o.mv, roar: o.roar, t: o.t }); if (o) { f.ht = H.t; f.vx = Math.sin(o.yaw) * o.v; f.vz = Math.cos(o.yaw) * o.v; pose(f); } return f; };
  /** 離開人海，變成完整的敵人。 */
  const join = (f, o = {}) => { const k = f.hk; H.take(k); body.delete(k); delete f.hk; const side = abs(f.x) > 27 ? Math.sign(f.x) : 0; if (side) { f.fs = side; f.goal = f.kind === 'bow' ? 'shoot' : 'flank'; } else if (f.kind !== 'bow' && random() < .5) f.goal = 'climb'; Object.assign(f, o); G.foes.push(f); return f; };
  function teams() {
    for (const t of G.teams) { if (!marked.has(t)) { marked.add(t); const d = due.shift(); if (d) { t.go = d.go; if (d.crew) t.crew.forEach((f, i) => { if (!d.crew[i]) return; const k = { team: t, slot: f.slot, fs: f.fs, goal: f.goal, act: f.act }; wear(f, d.crew[i]); Object.assign(f, k); }); } else t.go = 0; }
      t.pace = H.t >= t.go ? 9 : t.z > HORDE.front + 4 ? HORDE.speed : 0; }
    H.teams = G.teams.filter(t => !t.lad && t.z > HORDE.front - 3);
  }
  /** 叫一隊人抬雲梯。crew 是從人海裡走出來的人。go 是幾秒後離開方陣往牆邊跑。 */
  function call({ side, fs, x, z, go = 0, crew = null }) { G.spawn.unshift({ t: 0, team: 'ladder', gear: 1, side, x, z, ...fs ? { fs } : {} }); due.push({ go: H.t + go, crew }); }
  const host = {
    H, wear, join, body: at,
    /** 射手 m 射得到的人裡隨手挑幾個，近的多挑一點。 */
    prey(m, want = 12) { const L = new Set(), far = reach(bowOf(m), m.y); for (let i = 0; i < want * 3 && L.size < want; i++) { const k = H.near(m.x + (random() - .5) * far * 1.4, max(HORDE.front, m.z) + random() ** 1.5 * far, 1.2); if (k >= 0 && hypot(H.x[k] - m.x, H.z[k] - m.z) < far) L.add(k); } return [...L].map(at).filter(f => can(m, f)); },
    /** (x, z) 附近隨手挑一個人。 */
    some(x, z, r) { for (let i = 0; i < 6; i++) { const a = random() * 6.3, d = Math.sqrt(random()) * r, k = H.near(x + Math.cos(a) * d, z + Math.sin(a) * d, 1.1); if (k >= 0) return at(k); } return null; },
    /** 箭從 p 飛到 q 這一小段碰到誰。big 是巨箭已經穿過的人。 */
    touch(x, y, z, X, Y, Z) { if (Y > 3.7 || Z < HORDE.front - 2) return null; let b = null; for (const k of H.around(X, Z, 1.3)) { const f = at(k), h = hitActor(f, x, y, z, X, Y, Z); if (h && (!b || h.s < b.h.s)) b = { f, h }; } return b; },
    /** 巨石落下：附近的人全部換成完整的敵人，才會被砸飛。 */
    wake(x, z, r) { for (const k of H.around(x, z, r)) join(at(k)); },
    /** 在隊伍裡受傷的人不會穿過前面的人，等前面空了才走。 */
    held(f) { if (!f.ranked) return false; if (f.z < HORDE.front + .4) { f.ranked = 0; return false; } return H.near(f.x, f.z - 1, .75) >= 0; },
    thick: H.thick,
    step(dt) {
      for (const f of G.foes) if (!f.dead && f.ranked === undefined) f.ranked = f.z > HORDE.front + .4 && !f.team ? 1 : 0;
      H.busy = G.foes.filter(f => f.ranked && !f.dead); H.step(dt); for (const m of [...S.men, ...G.heroes]) for (const f of [m.target, m.shoot && m.shoot.f]) if (f && f.hk !== undefined && !f.dead) at(f.hk);
      const real = G.foes.reduce((a, f) => a + (!f.dead && !f.ranked), 0); if (real < HORDE.real) for (const k of H.front(min(6, HORDE.real - real))) join(at(k), { ranked: 0 });
      if (H.alive > 60 && H.t > ladder) { ladder = H.t + 9; const k = random() * 4 | 0, x = (k & 1 ? 1 : -1) * (k > 1 ? 31.6 : 15.7), crew = H.rear(x, 4).map(k => { const o = H.peek(k); H.take(k); body.delete(k); return o; }); if (crew.length === 4) call({ side: k & 1 ? 'R' : 'L', fs: k > 1 ? (k & 1 ? 1 : -1) : 0, x, z: max(...crew.map(o => o.z)), crew }); }
      teams();
    },
  };
  G.horde = host; lead.forEach(call); return host;
}
