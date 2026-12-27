// 戰場上的屍體和碎肉：不會再動的只寫進顯示卡一次，躺再多也不用每格重算。
import { Crowd } from './people.js';
import { G } from './game.js';
import { shown } from './section.js';
const NEAR = 45;
/** 最近倒下的用完整模型，更早的換成簡化模型。 */
export function makeGrave(scene) {
  const near = new Crowd(scene, 128, { still: true }), far = new Crowd(scene, 256, { still: true, far: true }); for (const c of [near, far]) for (const k in c.p) c.p[k].m.castShadow = false; for (const k of ['mbrain', 'mbone', 'mflesh', 'harness']) far.p[k].skip = 1; far.lite = true;
  let laid = [], back = 0, key = '', wait = 0;
  const show = (c, v) => { for (const k in c.p) c.p[k].m.visible = v; }, ok = (f, cut) => cut === false || cut !== 'keep' && shown(laidAt(f), cut);
  const laidAt = f => { const k = f.live ? f.live.indexOf(1) : 0; return { x: f.j[k * 3], y: f.y, z: f.j[k * 3 + 2] }; };
  return (crowd, dt, cut, hide) => {
    show(near, !hide); show(far, !hide); const D = G.dead || [], now = (G.deadV || 0) + '/' + cut; if (now !== key) { near.begin(); far.begin(); near.end(); far.end(); laid = []; back = 0; for (const f of D) f.laid = 0; key = now; wait = 9; }
    wait += dt; const L = []; for (const f of D) if (!f.laid) { if (f.rag && f.rag.sleep) L.push(f); if (!hide && ok(f, cut) && f.y > -3) crowd.person(f); }
    if (!L.length || wait < .8) return; wait = 0; for (const f of L) { f.laid = 1; laid.push(f); }
    const n = laid.length; if (n - back > NEAR * 2) { const to = n - NEAR; for (; back < to; back++) if (ok(laid[back], cut)) far.person(laid[back]); far.end(); near.begin(); for (let i = back; i < n; i++) if (ok(laid[i], cut)) near.person(laid[i]); } else for (const f of L) if (ok(f, cut)) near.person(f); near.end();
  };
}
