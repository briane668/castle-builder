// 敵軍營地的模型：帳篷、柵欄、旗幟、營火和排在前面的攻城器具。擺什麼由 camp.js 決定。
import { nameFor } from './brutes.js';
import * as T from '../lib/three.module.min.js';
import { Batch, buildCatapult, ground, ladder } from './castle.js';
import { ramModel, shedModel } from './props.js';
import { S, G } from './game.js';
import { LAY } from './layout.js';
import { waiting } from './camp.js';
import { pose } from './pose.js';
const V = (x, y, z) => new T.Vector3(x, y, z), { sin, cos, PI, min, max } = Math;

function tent(B, x, z, s) { // 八角帳：布牆、尖頂、支柱、門縫和拉繩
  const y = ground(x, z) - .15, r = 2.4 * s, a0 = .4 + x * .3; B.cyl('canvas', x, y, z, r * 1.04, r, 1.5 * s, 9); B.cyl('canvas', x, y + 1.5 * s, z, r * 1.16, .06, 2.1 * s, 9); B.cyl('red', x, y + 1.38 * s, z, r * 1.17, r * 1.18, .2 * s, 9); B.beam('log', V(x, y + 3.4 * s, z), V(x, y + 4.4 * s, z), .06);
  B.box('dark', x, y, z - r * .97, .9 * s, 1.35 * s, .16); for (let i = 0; i < 6; i++) { const a = a0 + i * PI / 3, q = V(x + sin(a) * r * 1.75, y + .1, z + cos(a) * r * 1.75); B.beam('straw', V(x + sin(a) * r * 1.12, y + 1.5 * s, z + cos(a) * r * 1.12), q, .025, 4); B.beam('log', q, V(q.x, q.y + .3, q.z), .05, 5); }
}
function standard(B, x, z, h) { const y = ground(x, z); B.beam('log', V(x, y - .3, z), V(x, y + h, z), .08); B.beam('log', V(x - .8, y + h - .3, z), V(x + .8, y + h - .3, z), .05); B.box('red', x, y + h - 2.6, z, 1.4, 2.3, .06); B.box('dark', x, y + h - 1.9, z - .02, .22, 1.2, .1); B.box('dark', x, y + h - 1.45, z - .02, .8, .22, .1); }

export function makeCamp(scene, mats) {
  let key = '', g = null, gear = []; const M = new T.Matrix4(), puffs = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), new T.MeshBasicMaterial({ color: 0xd6d2c8, transparent: true, opacity: .2, depthWrite: false }), 40), flames = new T.InstancedMesh(new T.ConeGeometry(.3, 1, 6).translate(0, .5, 0), new T.MeshBasicMaterial({ color: 0xff9a2e, transparent: true, opacity: .85 }), 20); for (const m of [puffs, flames]) { m.frustumCulled = false; m.count = 0; scene.add(m); }
  function build() {
    const c = G.camp, B = new Batch(), Z = LAY.spawnZ; if (g) { scene.remove(g); g.traverse(m => m.geometry && m.geometry.dispose()); } gear = [];
    for (const [x, z, s] of c.tents) B.stand(x, z, () => tent(B, x, z, s));
    for (const [x, z] of c.fires) { const y = ground(x, z); for (let i = 0; i < 7; i++) { const a = i * .9; B.geo('rubble', new T.DodecahedronGeometry(.2, 0).translate(x + sin(a) * .75, y + .08, z + cos(a) * .75)); } for (let i = 0; i < 4; i++) { const a = i * .8; B.beam('log', V(x - sin(a) * .5, y + .08, z - cos(a) * .5), V(x + sin(a) * .5, y + .22, z + cos(a) * .5), .08, 6); } }
    if (c.fence) for (let x = -31; x <= 31; x += .85) { if (Math.abs(x) < 4 || Math.abs(Math.abs(x) - 14) < 2.6) continue; const z = Z - 10 + sin(x * .7) * .3, y = ground(x, z); B.beam('log', V(x, y - .3, z), V(x + sin(x * 9) * .08, y + 1.7 + sin(x * 5) * .2, z - .5), .11, 6); if (Math.abs(x) < 30) B.beam('log', V(x, y + .8, z - .2), V(x + .85, y + .8, z - .2), .06, 5); } // 朝城堡的尖木樁，留三個出口
    if (c.on) for (const s of [-1, 1]) standard(B, s * 4.6, Z - 9, 6); if (c.boss) for (const s of [-1, 1]) standard(B, s * 4, Z + 20, 7.5);
    if (c.w.bows && c.on) for (const x of [18, 21, 24]) { const z = Z - 8, y = ground(x, z); B.geo('straw', new T.CylinderGeometry(.62, .62, .3, 14).rotateX(PI / 2 - .2).translate(x, y + 1.15, z)); B.geo('red', new T.CylinderGeometry(.2, .2, .33, 10).rotateX(PI / 2 - .2).translate(x, y + 1.15, z)); for (const s of [-1, 1]) B.beam('log', V(x + s * .4, y, z - .4), V(x + s * .2, y + 1.7, z - .1), .05, 5); } // 弓手的靶
    g = B.build(mats); for (const o of c.gear) { const m = o.kind === 'ram' ? ramModel(mats) : o.kind === 'sap' ? shedModel(mats) : o.kind === 'treb' ? buildCatapult(mats) : (() => { const L = new Batch(); ladder(L, V(0, 0, -3), V(0, .25, 3), .38); return L.build(mats); })(); m.position.set(o.x, ground(o.x, o.z) + (o.kind === 'ladder' ? .2 : .05), o.z); m.rotation.y = o.yaw; if (o.kind === 'treb') m.scale.setScalar(1.45); if (m.rock) m.rock.visible = false; g.add(m); gear.push([o, m]); }
    scene.add(g);
  }
  return {
    get g() { return g; },
    draw(dt, crowd, people) {
      const c = G.camp; if (!c) return; if (c.key !== key) { key = c.key; build(); } for (const [o, m] of gear) m.visible = waiting(o); const t = performance.now() / 1000; let n = 0, k = 0;
      for (const [i, [x, z]] of c.fires.entries()) { const y = ground(x, z); for (let j = 0; j < 3; j++) { const s = .75 + .25 * sin(t * 9 + j * 2 + i); flames.setMatrixAt(k++, M.makeScale(s, s * (j ? .8 : 1.2), s).setPosition(x + sin(j * 2.1) * .2, y + .1, z + cos(j * 2.1) * .2)); } for (let j = 0; j < 6; j++) { const a = (t * .12 + j / 6 + i * .17) % 1, s = (.2 + a * .9) * min(1, a * 8) * (1 - a * a * a); puffs.setMatrixAt(n++, M.makeScale(s, s, s).setPosition(x + a * 2.6 + sin(t + j) * .15, y + .8 + a * 5.5, z - a)); } }
      puffs.count = n; flames.count = k; puffs.instanceMatrix.needsUpdate = flames.instanceMatrix.needsUpdate = true; if (!people) return;
      for (const m of c.men) { if (!waiting(m)) continue; m.t += dt; m.y = ground(m.x, m.z); const p = (m.t * .8 + m.seed) % 1.4;
        if (m.idle === 'work') { m.act = 'melee'; m.swing = p < 1 ? p : 0; } else if (m.idle === 'sit') m.act = 'sit';
        else if (m.idle === 'aim') { const q = (m.t * .35 + m.seed) % 1; m.act = 'bow'; m.raise = min(1, max(0, q < .75 ? q * 8 : (1 - q) * 6)); m.draw = q < .15 ? 0 : q < .6 ? (q - .15) / .45 : 0; m.pitch = .06; }
        else { m.act = m.kind === 'drum' ? 'drum' : 'melee'; m.yaw += sin(m.t * .5 + m.seed * 9) * dt * .1; }
        pose(m); crowd.person(m); }
    },
  };
}
/** 軍情面板打開時，在營地上標出有什麼。回傳 [[名稱, x, y, z], …]。 */
export function campTags() {
  const c = G.camp; if (!c || !c.on) return []; const o = [], Z = LAY.spawnZ, N = { ladder: '雲梯', ram: '攻城槌', treb: '投石車', sap: '挖牆木棚' };
  for (const k in N) { const L = c.gear.filter(q => q.kind === k); if (L.length) o.push([`${N[k]} ${L.length}`, L[0].x, 3.4, L[0].z]); }
  for (const [n, t, x, z] of [[c.w.shields, S.orcs ? '盾衛' : '盾兵', -15, 0], [c.w.bows, S.orcs ? '獵手' : '弓手', 21, 0], [c.w.knights, S.orcs ? '勇士' : '重甲兵', -6, 12], [c.w.berserks, '狂戰士', 0, 3.5], [c.w.brutes, '巨漢', .5, 8.5], [c.w.goblins, nameFor('goblin'), -22, 5], [c.w.wargs, nameFor('warg'), 24, 9], [c.w.drums, nameFor('drum'), 6.5, -3], [c.w.flayed, nameFor('flayed'), -26, 0], [c.w.boars, nameFor('boar'), 30, 4], [c.w.irons, nameFor('iron'), -1, 14]]) if (n) o.push([`${t} ${n}`, x, 3.2, Z + z]); if (c.w.chief) o.push(['敵將 ' + c.w.chief.name, 0, 4.2, Z - 4]); return o;
}
