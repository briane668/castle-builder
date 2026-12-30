// 戰場上的屍體和碎肉：不會再動的只寫進顯示卡一次，躺再多也不用每格重算。
import { Crowd } from './people.js';
import { G } from './game.js';
import { shown } from './section.js';
/** 每一級留幾具：最近倒下的用精細模型，滿兩倍就把較早的往下一級搬。最後一級是簡化模型，不限數量。 */
const FINE = 12, NEAR = 45;
export function makeGrave(scene, fine = 0) {
  const near = new Crowd(scene, 128, { still: true }), far = new Crowd(scene, 256, { still: true, far: true }), tiers = [{ c: near, keep: NEAR, L: [] }, { c: far, keep: Infinity, L: [] }]; if (fine) tiers.unshift({ c: new Crowd(scene, 48, { still: true, fine }), keep: FINE, L: [] });
  for (const { c } of tiers) for (const k in c.p) c.p[k].m.castShadow = false; for (const k of ['mbrain', 'mbone', 'mflesh', 'harness']) far.p[k].skip = 1; far.lite = true;
  let key = '', wait = 0;
  const ok = (f, cut) => cut === false || cut !== 'keep' && shown(laidAt(f), cut);
  const laidAt = f => { const k = f.live ? f.live.indexOf(1) : 0; return { x: f.j[k * 3], y: f.y, z: f.j[k * 3 + 2] }; };
  return (crowd, dt, cut, hide) => {
    for (const { c } of tiers) for (const k in c.p) c.p[k].m.visible = !hide && c.p[k].n > 0; const D = G.dead || [], now = (G.deadV || 0) + '/' + cut; if (now !== key) { for (const t of tiers) { t.c.begin(); t.c.end(); t.L = []; } for (const f of D) f.laid = 0; key = now; wait = 9; }
    wait += dt; let L = []; for (const f of D) if (!f.laid) { if (f.rag && f.rag.sleep) L.push(f); if (!hide && ok(f, cut) && f.y > -3) crowd.person(f); }
    if (!L.length || wait < .8) return; wait = 0; for (const f of L) f.laid = 1;
    for (const t of tiers) { if (!L.length) break; t.L.push(...L); let down = []; if (t.L.length > t.keep * 2) { down = t.L.splice(0, t.L.length - t.keep); t.c.begin(); L = t.L; } for (const f of L) if (ok(f, cut)) t.c.person(f); t.c.end(); L = down; }
  };
}
