import { GRAND } from './mode.js';
import { grandMats, grandLight, flow as drift } from './grandland.js';
import { armOf } from './growth.js';
import { asked, startHorde } from './hordetest.js';
import { flight } from './flight.js';
import { makeSiege } from './siege.js';
import { controls, setupQuality, smooth, effort } from './quality.js';
import { miniature, paintTown, siegeLight } from './miniature.js';
import { nameFor } from './brutes.js';
import * as D from './keep.js';
import * as W from './gate.js';
import { court, maxBarb } from './outer.js';
import { maxCity } from './city.js';
import { CODEX } from './codex.js';
import { OURS, THEIRS, shot, develop, caller } from './portrait.js';
import { keepFolk, buildKeepScar } from './donjon.js';
import { IN, where, covered, loopAt, levels } from './inside.js';
import * as U from './troops.js';
import { icon, badge } from './icons.js';
import * as BN from './boon.js';
import * as AR from './arms.js';
import { makeRack } from './armoury.js';
import { makeSettlers } from './settlers.js';
import * as RM from './realm.js';
import * as FD from './food.js';
import * as LT from './loot.js';
import * as RG from './range.js';
import { setupLedger } from './ledger.js';
// 畫面、鏡頭、輸入與介面。規則都在 game.js。
import * as T from '../lib/three.module.min.js';
import { materials } from './tex.js';
import { buildCastle, buildGate, updateGate, buildTerrain, buildScaffold, buildEngine, aimEngine, buildCrest, buildTrestle } from './castle.js';
import { setMoat, bend, straighten, pick, flow, settle } from './land.js';
import { makeVillage, buildVillage, SITE } from './village.js';
import { section, shown, bare, levelOf } from './section.js';
import { USES, GUESTS, choose, invite, guestFee, mercs, using, fedOnly } from './estate.js';
import { doorLv, sites } from './scars.js';
import { Crowd } from './people.js';
import { makeGrave } from './grave.js';
import { makeTrail } from './trail.js';
import { makeGear, fx, drawBits, stainMesh } from './props.js';
import { trebs } from './camp.js';
import { makeCamp, campTags } from './campview.js';
import { pose, HIT } from './pose.js';
import { PLOTS, PLOT_LIMIT, LAY, MACH, SLOTS, wallTop, applyStage, floors, stands, tiles } from './layout.js';
import * as X from './game.js';
import { start, inp } from './hero.js';
import { HEROES } from './party.js';
import * as GW from './growth.js';
import { peel, warm } from './peel.js';
import { makeWar } from './war.js';
import { play, unlock, toggle, snd, steps, mixer, setupMixer } from './sfx.js';
const { S, G, hooks } = X, $ = q => document.querySelector(q), { sin, cos, min, max, hypot, PI } = Math, V = (x, y, z) => new T.Vector3(x, y, z);

const R = new T.WebGLRenderer({ canvas: $('#c'), antialias: smooth(), powerPreference: 'high-performance' }), touchy = matchMedia('(pointer:coarse)').matches;
R.shadowMap.type = T.PCFSoftShadowMap; R.shadowMap.autoUpdate = false; let tick = 0; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.12;
const scene = new T.Scene(), cam = new T.PerspectiveCamera(24, 1, 5, 420), mats = materials(); if (GRAND) grandMats(mats); else if (miniature) paintTown(mats); scene.background = new T.Color(0xb7c6c4); scene.fog = new T.Fog(0xb7c6c4, 150, 330);
const sky = new T.HemisphereLight(0xcfe0f2, 0x9a8a66, 2.1), sun = new T.DirectionalLight(0xffe7bf, 2.9); if (miniature) {
  scene.fog.color.setHex(0xbadbd6); scene.background.copy(scene.fog.color);
  sky.color.setHex(0xc0ddff); sky.groundColor.setHex(0xb4907b);
}
if (GRAND) { scene.fog.color.setHex(0xa9b5b0); scene.background.copy(scene.fog.color); scene.fog.near = 190; scene.fog.far = 430; cam.far = 620; }
const sampleFPS = setupQuality(R,sun,scene);
sun.shadow.normalBias = .06; sun.shadow.bias = -.0004; Object.assign(sun.shadow.camera, { left: -58, right: 58, top: 52, bottom: -52, near: 10, far: 190 }); scene.add(sky, sun, sun.target); sun.target.position.set(0, 0, 9);
const cloth = document.createElement('canvas');
cloth.width = 512; cloth.height = 300;
mats.standard = mats.cloth.clone();
mats.standard.color.set(0xffffff);
mats.standard.map = new T.CanvasTexture(cloth);
mats.standard.map.colorSpace = T.SRGBColorSpace;
let currentBanner = -1;
function paintFlag() {
  if (currentBanner === S.banner) return;
  const b = X.banners[S.banner], ctx = cloth.getContext('2d');
  ctx.fillStyle = b.color; ctx.fillRect(0, 0, 512, 300);
  ctx.strokeStyle = ctx.fillStyle = '#ffda82'; ctx.lineWidth = 9;
  ctx.strokeRect(14, 14, 484, 272);
  ctx.font = '210px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(b.sign, 256, 154);
  mats.standard.map.needsUpdate = true;
  currentBanner = S.banner;
}
let terr = null, terrKey = null; const lands = {}, layLand = () => { const k = LAY.city ? 1 : LAY.barb ? 2 : 0; setMoat(LAY.city, LAY.barb); if (k === terrKey) return; if (terr) scene.remove(terr); terrKey = k; scene.add(terr = lands[k] ||= buildTerrain(mats)); }; layLand(); const vill = makeVillage(scene, mats); let gate = null; const crowd = new Crowd(scene, undefined, { fine: touchy ? 10 : 32 }), sight = new T.Frustum(), sightM = new T.Matrix4(), drawDead = makeGrave(scene, touchy ? 0 : 1);
R.localClippingEnabled = true; const drop = o => { if (!o) return; scene.remove(o); o.traverse(m => m.geometry && m.geometry.dispose()); }, ups = (n = S.stage) => ({ ...S.up, plots: S.plots, use: S.use, guest: S.guest, rooms: S.rooms, screen: X.pathLevel('gate'), volley: X.pathLevel('arrow'), trade: X.pathLevel('trade'), eng: S.eng, scars: S.scars.wall, live: n === S.stage, stage: min(n, 3), city: n > 3 ? 1 : 0 });
const scarKey = []; let castle = null, cut = false, engs = []; /** cut：false 合上，數字是打開第幾層，'keep' 是掀開主塔看房間。 */ 
/** 城門樓和外堡正面的透明度：敵人在裡面或看圖鑑時看穿。 */
let glass = -1; const veil = (list, thinner) => { const clear = new Map(), of = m => { if (!clear.has(m)) { const c = m.clone(); c.transparent = true; c.userData.base = m; clear.set(m, c); } return clear.get(m); }; let v = -1, seen = 0;
  return { reset() { v = -1; }, set(dt, busy, day) { // 敵人離開後再等三秒才恢復
    seen = busy ? 3 : max(0, seen - dt); const want = cut === false && !blue && !cine && (G.day ? day : seen > 0) ? 1 : 0, was = v > 0, old = v; v = v < 0 ? want : want ? min(1, v + dt * 2.5) : max(0, v - dt * 2.5);
    const thin = (.92 - .34 * min(1, max(0, (C.d - 50) / 50))) * thinner, on = v > 0; if (v !== old) for (const m of list()) { const base = m.material.userData.base || m.material; m.material = on ? of(base) : base; if (was !== on) m.castShadow = !on; } if (on) for (const m of clear.values()) m.opacity = 1 - thin * v; return v; } }; };
const shellVeil = veil(() => castle.shell, 1), frontVeil = veil(() => castle.front, .9);
/** 誰在室內要看得到：開戰時是選取中的英雄，白天是點選的守軍。回傳英雄所在的那一座。 */
const lamp = new T.PointLight(0xffb878, 0, 11, 1.4); scene.add(lamp); let inner = 0;
function enter(dt) {
  const who = cine || blue || cut !== false ? null : G.day ? sel && sel.zone === 'in' && !sel.dead ? sel : null : G.sel && covered(G.sel) ? G.sel : null, k = inner = peel(who, cam, [castle, gate && gate.g], dt);
  const lit = who; if (lit) bend(lamp.position.set(lit.x, lit.y + 2.3, lit.z)); lamp.intensity = 9 * k; if (keepScar && gate && gate.keep) keepScar.visible = G.day || gate.shut > .5; section(cine || blue ? false : k ? false : cut, cam, [castle, gate && gate.g, keepScar, ...engs], dt); return G.day || !G.sel ? null : where(G.sel);
}
function fade(dt) { enter(dt); const hall = !G.day && W.hall().length > 0, look = tab === 'codex' && page && page.inside; glass = shellVeil.set(dt, hall, S.stage && look); frontVeil.set(dt, hall || !G.day && court().length > 0, S.stage && look); }
function rebuild() { layLand(); terr.trample?.(S.wave); paintFlag(); drop(castle); if (gate) drop(gate.g); engs.forEach(drop); engs = G.eng.map(e => { const g = buildEngine(mats, e); g.e = e; scene.add(g); return g; }); castle = buildCastle(mats, ups()); gate = buildGate(mats, ups()); shellVeil.reset(); frontVeil.reset(); scarKey.length = 0; scene.add(castle, gate.g); for (const h of G.heroes) { h.gear = GW.me(h).gear; h.look = null; } vill.rebuild(ups()); }

// ---- 戰鬥痕跡：有變化才重建那一塊；白天有工人在修 ----
const masonry = new T.Color(0xaaa394), crew = new Map(); let keepScar = null, keepHurt = 0;
function scarTick(dt) {
  if (cine) { for (const [, c] of crew) drop(c.g); crew.clear(); return; } const lv = doorLv(), k = lv + '/' + S.scars.boards; if (k !== scarKey[0]) { scarKey[0] = k; gate.setDoor(lv, S.scars.boards); }
  [-1, 1].forEach((s, i) => { const k = S.scars.wall.filter(g => g.x * s > 0).map(g => `${g.x},${g.n},${g.fix * 12 | 0}`).join(); if (k === scarKey[i + 1]) return; scarKey[i + 1] = k; const o = castle[s]; castle.remove(o); o.traverse(m => m.geometry && m.geometry.dispose()); castle.add(castle[s] = buildCrest(mats, s, S.scars.wall, S.up.hoard)); });
  const kl = D.keepLv(); if (kl !== keepHurt) { keepHurt = kl; drop(keepScar); scene.add(keepScar = buildKeepScar(mats, S.stage, kl)); }
  const L = G.day && !blue && cut === false ? sites() : []; for (const [k, c] of crew) if (!L.includes(k)) { drop(c.g); crew.delete(k); }
  for (const k of L) { let c = crew.get(k); if (!c) { const door = k === 'door', pile = k.pile, g = door || pile ? null : buildTrestle(mats, k.x); if (g) scene.add(g); const m = (x, y, z, yaw, i) => ({ x, y, z, yaw, act: 'melee', mine: 1, folk: 1, repair: true, move:'chop', kind: 'archer', seed: (i * .37 + .11) % 1, t: i, swing: 0 }); c = { g, knock: 0, at: door ? [0, 1.5, LAY.doorZ] : pile ? [k.x + (k.fs || 0) * k.run, .5, k.z + (k.fs ? 0 : k.run)] : [k.x, wallTop() + .6, LAY.wallZ + .9], men: pile ? [-1, 1].map(e => m(k.x + (k.fs ? k.fs * (k.run + .7) : e), 0, k.z + (k.fs ? e : k.run + .7), k.fs ? -k.fs * PI / 2 : PI, e + 6)) : door ? [m(-1, 0, LAY.doorZ - 1, 0, 1), m(1, 0, LAY.doorZ - 1, 0, 2)] : [m(k.x - .6, g.y, g.z, PI, 3), m(k.x + .7, g.y, g.z, PI, 4)] }; crew.set(k, c); }
    if (c.g && LAY.stage > 2) {
      // 石牆修繕時，搬運工沿牆外走到梯腳，卸石後空手折返。
      const a=c.porter ??= {folk:1,mine:1,unarmed:1,kind:'archer',seed:.42,t:0,y:0,phase:0};
      a.t+=dt;
      const t=a.t%6, loaded=t<3;
      a.x=k.x+1.9; a.z=c.g.z+1.65+Math.abs(t-3)*1.35;
      a.yaw=loaded?PI:0; a.mv=.9; a.phase+=dt*4.6; a.act=loaded?'carry':'idle';
      pose(a); crowd.person(a);
      if (loaded) {
        const j=a.j;
        crowd.bit((j[21]+j[24])/2,(j[22]+j[25])/2-.08,(j[23]+j[26])/2,.52,masonry);
      }
    }
    c.knock -= dt;
    for (const m of c.men) {
      const prev=m.swing; m.t += dt; m.swing = m.t * 1.4 % 1; pose(m); crowd.person(m);
      if (prev < HIT && m.swing >= HIT && c.knock <= 0 && !document.hidden) { c.knock = 1.1; hooks.fx('chip', ...c.at); if (!tour) play('hammer'); }
    }
  }
}
hooks.mended = () => { X.save(); hooks.alert('城牆和城門都修好了'); };

// ---- 升階演出：新城牆由下往上取代舊的，工人在鷹架上施工，鏡頭環繞 ----
const PL = { up: new T.Plane(new T.Vector3(0, -1, 0), 0), old: new T.Plane(new T.Vector3(0, 1, 0), 0) }, clipCache = {};
const clipTo = (g, k) => g.traverse(m => { if (!m.isMesh) return; const id = k + m.material.uuid, c = clipCache[id] || (() => { const q = m.material.clone(); q.onBeforeCompile = m.material.onBeforeCompile; q.clippingPlanes = [PL[k]]; return clipCache[id] = q; })(); m.material = c; });
let cine = null; const CINE = 8.5;
function ascend() { wipe();
  const was = castle, wasGate = gate; if (!X.ascend()) return; closeBlue(); castle = gate = null; rebuild(); clipTo(was, 'old'); clipTo(wasGate.g, 'old'); clipTo(castle, 'up'); clipTo(gate.g, 'up'); scene.add(was, wasGate.g);
  const sc = buildScaffold(mats, S.stage > 3 ? 6 : S.stage > 1 ? 11 : 8); if (S.stage > 3) { sc.position.z = 19.6; sc.spots.forEach(p => p[2] += 19.6); } scene.add(sc); cine = { t: 0, was, wasGate, sc, a: .1, knock: 0, men: sc.spots.map(([x, y, z], i) => ({ x, y, z, yaw: PI, act: 'melee', mine: 1, kind: 'archer', seed: (i * .37 + .11) % 1, t: i, swing: 0 })) };
  sel = tab = null; panel(); document.body.classList.add('cine'); play('horn');
}
function cineTick(dt) {
  const c = cine; c.t += dt; const k = min(1, max(0, (c.t - 1) / 5.6)), h = -3 + k * k * (3 - 2 * k) * 21; PL.up.constant = h; PL.old.constant = -h;
  Object.assign(to, { x: 0, y: 4 + k * 2, z: -4, d: (S.stage > 3 ? 104 : 62) + 14 * k, a: -.35 + c.t * .13, e: .42 + .1 * k }); if (c.t < .1) Object.assign(C, to);
  c.knock -= dt; if (c.knock < 0 && c.t < 6.6) { c.knock = .24; play('build'); if (h > 0) for (let i = 0; i < 3; i++) hooks.fx('dust', (Math.random() - .5) * LAY.gateHalf * 2, h, .8); }
  c.sc.visible = c.t < 7; for (const m of c.men) { m.t += dt; m.swing = c.t < 6.8 ? (m.t * 1.6) % 1 : 0; pose(m); if (c.sc.visible) crowd.person(m); } if (c.t > 7 && !c.done) { c.done = 1; play('crash'); hooks.fx('chips', -4, 3, 3); hooks.fx('chips', 4, 3, 3); for (let i = -10; i <= 10; i += 2) hooks.fx('dust', i, .3, 2.5); shakeT = .4; play('horn'); play('upgrade'); $('#ttl').innerHTML = `<button id="book" aria-label="城誌與守軍名冊" style="background:${X.banners[S.banner].color}">${X.banners[S.banner].sign} ${escapeText(S.castleName)} · 城誌</button><b>${X.STAGES[S.stage].n}</b><span>落成</span>`; $('#ttl').style.opacity = 1; }
  if (c.t > CINE + 1.5) endCine();
}
function endCine() { const c = cine; if (!c) return; cine = null; drop(c.was); drop(c.wasGate.g); drop(c.sc); rebuild(); $('#ttl').style.opacity = 0; document.body.classList.remove('cine'); Object.assign(to, VIEW.day()); panel(); hud(); hooks.alert(S.stage > 3 ? '王城落成。外城牆多了守備位置，百姓搬進城郊' : S.stage > 2 ? '石牆圍起來了。角塔和內院多了三個器具槽位' : '新的城門蓋好了，換上新裝備的守軍已經就位'); }

// ---- 藍圖：先看到下一階段的樣子 ----
let blue = null; const inkFill = new T.MeshStandardMaterial({ color: 0x5b93d8, emissive: 0x16407c, transparent: true, opacity: .62, roughness: 1, side: T.DoubleSide }), inkLine = new T.LineBasicMaterial({ color: 0xe6f1ff, transparent: true, opacity: .55 });
function openBlue() { wipe();
  if (blue) return closeBlue(); const n = S.stage + 1, d = X.STAGES[n]; if (!d) return; cut = false; applyStage(n); const g = buildCastle(mats, ups(n)); if (n > 3) g.position.y = .01; applyStage(S.stage); g.children.slice().forEach(m => { m.material = inkFill; m.castShadow = false; g.add(new T.LineSegments(new T.EdgesGeometry(m.geometry, 32), inkLine)); });
  blue = { g }; engs.forEach(g => g.visible = false); scene.add(g); castle.visible = gate.g.visible = false; sel = tab = null; Object.assign(to, { x: 0, y: 4, z: -8, d: n > 3 ? 150 : n > 2 ? 108 : 78, a: .6, e: .58 }); document.body.classList.add('blue');
  const c = d.cost && X.stagePrice(n), p = $('#plan'); p.innerHTML = `<h2>藍圖：${d.n}</h2><p>${d.d} ${PLOT_LIMIT[n] > PLOT_LIMIT[n - 1] ? `內院地塊增至 ${PLOT_LIMIT[n]} 格。` : ''}</p>${d.gain ? '<ul>' + d.gain.map(t => `<li>${t}</li>`).join('') + '</ul>' : ''}<button id="bx">返回城堡</button>${c ? `<button id="bb" class="pri" ${S.gold < c ? 'disabled' : ''}>${S.gold < c ? `還差 ${c - S.gold} 金` : `動工，${c} 金`}</button>` : ''}`; panel(); hud();
}
function closeBlue() { if (!blue) return; drop(blue.g); blue = null; castle.visible = gate.g.visible = true; engs.forEach(g => g.visible = true); document.body.classList.remove('blue'); Object.assign(to, VIEW.day()); panel(); hud(); }
$('#plan').addEventListener('click', e => { if (e.target.id === 'bx') closeBlue(); if (e.target.id === 'bb') ascend(); });
// ---- 強化預覽：游標移到項目上，把會多出來的東西用藍圖畫在城堡上 ----
let pv = null, pvT; const ghostFill = inkFill.clone(), ghostLine = new T.LineBasicMaterial({ color: 0xf2f8ff, transparent: true, opacity: .8, depthTest: false }); Object.assign(ghostFill, { opacity: .72, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
/** 每個三角形一個鍵（材質加世界座標），拿來找出強化前後不同的地方。 */
function tris(g, fn) { g.updateMatrixWorld(true); const v = V(0, 0, 0); g.traverse(m => { if (!m.isMesh || m.material === mats.cloth || m.material === mats.standard) return; const p = m.geometry.attributes.position, ix = m.geometry.index, n = ix ? ix.count : p.count; for (let i = 0; i < n; i += 3) { const q = []; for (let k = 0; k < 3; k++) { v.fromBufferAttribute(p, ix ? ix.getX(i + k) : i + k).applyMatrix4(m.matrixWorld); q.push(v.x, v.y, v.z); } fn(m.material.uuid + q.map(x => Math.round(x * 50)).join(), q); } }); }
function ghost(k, eng) { // 回傳只有新東西的模型
  if (eng) { const a = SLOTS[k].at, e = { id: k, kind: eng, x: a[0], y: a[1], z: a[2], yaw: 0, pitch: 0, load: 1, swing: 0 }, g = buildEngine(mats, e); aimEngine(g.head, e); const P = []; tris(g, (_, q) => P.push(...q)); drop(g); return P; }
  const old0 = up => buildVillage(mats, up, true).B.build(mats), both = (up, bare) => { const c = buildCastle(mats, up, false), d = buildGate(mats, up); updateGate(d, { ...G, port: k === 'port' ? 1 : G.port, day: k !== 'door' && G.day }, 0); if (bare) d.doors.forEach(o => o.removeFromParent()); c.add(d.g); return c; }, mk = X.UP[k].home ? old0 : both, a = mk(ups(), k === 'door'), b = mk({ ...ups(), plots: S.plots.map((key,i) => X.UP[k].home && !S.up[k] && i === plot ? k : key), [k]: S.up[k] + 1 }), old = new Set(), P = []; tris(a, key => old.add(key)); tris(b, (key, q) => { if (!old.has(key)) P.push(...q); }); drop(a); drop(b); return P;
}
function preview(k, eng) {
  const id = k && k + (eng || ''); if (pv && pv.id === id) return; const home = pv ? pv.home : { ...to }; if (pv) unghost(); if (!k) { if (pv) { Object.assign(to, pv.home); pv = null; hud(); } return; } clearTimeout(admire.t);
  const full = !eng && S.up[k] >= X.UP[k].max, n = eng ? X.ENG[eng].n : X.nameOf(k); pv = { id, home, t: full ? `已經蓋好：${n}` : `預覽：${n}${!eng && X.UP[k].max > 1 ? ` 第 ${S.up[k] + 1} 級` : ''}` };
  if (!full && S.stage >= (eng ? 3 : X.needOf(k))) { const P = ghost(k, eng); if (P.length) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); pv.g = new T.Group(); pv.g.add(new T.Mesh(g, ghostFill), new T.LineSegments(new T.EdgesGeometry(g, 32), ghostLine)); pv.g.children[1].renderOrder = 4; scene.add(pv.g); if (eng) engs.forEach(e => { if (e.e.id === k) e.visible = false; }); } }
  else if (!full) { pv.t = `${n}：升到「${X.STAGES[X.needOf(k)].n}」後開放`; Object.assign(to, home); return hud(); }
  look(k, 1.3); if (k === 'door') Object.assign(to, { a: 0, e: S.stage ? .1 : .4, d: 46 }); const w = $('#pan').offsetWidth; if (w < innerWidth * .6) pan(-w / 2, 0); hud();
}
function unghost() { if (pv.g) drop(pv.g); engs.forEach(e => e.visible = true); }
const wipe = () => { clearTimeout(pvT); if (pv) { unghost(); pv = null; } }; // 收掉預覽，鏡頭留在原地
$('#pan').addEventListener('pointerover', e => { if (e.pointerType !== 'mouse') return; const t = e.target.closest('[data-pv]'); if (!t) return; clearTimeout(pvT); pvT = setTimeout(() => preview(...t.dataset.pv.split(':')), 90); }); $('#pan').addEventListener('pointerleave', e => { if (e.pointerType !== 'mouse') return; clearTimeout(pvT); pvT = setTimeout(() => preview(), 160); });
$('#pan').addEventListener('focusin', e => { const t = e.target.closest('[data-pv]'); if (t && e.target.matches(':focus-visible')) preview(...t.dataset.pv.split(':')); });

let tour = false; const setTour = v => { tour = v; document.body.classList.toggle('cine', v); if (v) { sel = tab = null; panel(); Object.assign(to, { x: 0, y: 4, z: -9, d: 74, e: .36 }); hooks.alert('點一下畫面結束欣賞'); } else Object.assign(to, VIEW.day()); };

const drawRack = makeRack(scene, mats), drawSettlers = makeSettlers(scene, mats), drawGear = makeGear(scene, mats), foeCamp = makeCamp(scene, mats); hooks.fx = fx; stainMesh(scene); const drawTrail = makeTrail(scene), GLOW = { gold: [1, .8, .35], me: [1, .97, .86], our: [.9, .95, 1], foe: [1, .82, .72] };

// ---- 飄字 ----
const floats = []; hooks.say = (o, text, cls = '') => { const e = document.createElement('div'); e.className = 'fl ' + cls; e.textContent = text; $('#pins').append(e); floats.push({ e, x: o.x, y: (o.y || 0) + 2.9, z: o.z, t: 0 }); if (floats.length > 26) floats.shift().e.remove(); };
const sideOf = o => { const p = o && o.x !== undefined && proj(o.x, o.y || 0, o.z ?? 0); return p ? max(-.85, min(.85, (p[0] / innerWidth * 2 - 1) * .8)) : 0; }; hooks.sfx = (k, o) => play(k, sideOf(o)); // 聲音從畫面上發生的那一側傳來
 let alT; hooks.alert = t => { const a = $('#al'); a.textContent = t; a.style.opacity = 1; clearTimeout(alT); alT = setTimeout(() => a.style.opacity = 0, 2600); };

// ---- 鏡頭 ----
/** 剖面的鏡頭：低樓層看整座城，三樓只剩主塔。 */
const cutView = () => cut > 1 ? { x: 0, y: 11, z: -24, d: 40, a: .5, e: .8 } : !S.stage ? { x: 0, y: 1, z: -25, d: 30, a: .5, e: .9 } : { x: 0, y: cut * 4, z: S.stage > 2 ? -11 : -9, d: S.stage > 2 ? 90 : 70, a: .4, e: .98 };
const VIEW = { home: () => ({ x: 0, y: 2, z: -23, d: 76, a: .02, e: 1.14 }), war: () => ({ x: 0, y: S.stage > 2 ? 4 : 1, z: S.stage > 3 ? 5 : S.stage > 2 ? -6 : -2, d: [106, 106, 118, 126, 158][S.stage || 0], a: .5, e: .88, ...GRAND ? { x: 0, y: 3, z: 12, d: 150, a: -.36, e: .6 } : {} }), day: () => ({ x: 1, y: S.stage > 2 ? 6 : 3, z: [-9, -9, -9, -11, -6][S.stage || 0], d: [90, 90, 94, 108, 146][S.stage || 0], a: miniature ? .56 : .72, e: miniature ? .76 : .66, ...GRAND ? { x: -3, y: 7, z: 0, d: 152, a: -.42, e: .46 } : {} }) }, C = VIEW.day(), to = VIEW.day(); let shakeT = 0;
const fit = () => max(1, 1.5 / cam.aspect) ** .8;
const calm = matchMedia('(prefers-reduced-motion: reduce)'); // 系統設定減少動態的人，畫面不晃
function camera(dt) { const k = 1 - Math.exp(-dt * (G.day ? 7 : war.fresh() ? 2.6 : 6)); if (G.shakeHit) { shakeT = G.shakeHit; G.shakeHit = 0; } for (const q in C) C[q] += (to[q] - C[q]) * k; const d = C.d * fit(), s = shakeT > 0 ? (shakeT -= dt, calm.matches ? 0 : max(0, min(.45, shakeT)) * d * .011) : 0, sx = (Math.random() - .5) * s; let X0 = C.x + cos(C.a) * sx, Y0 = C.y + (Math.random() - .5) * s, Z0 = C.z - sin(C.a) * sx; const look = bend(v4.set(C.x, 0, C.z), true); X0 += look.x - C.x; Y0 += look.y; Z0 += look.z - C.z; cam.position.set(X0 + sin(C.a) * cos(C.e) * d, Y0 + sin(C.e) * d, Z0 + cos(C.a) * cos(C.e) * d); cam.lookAt(X0, Y0, Z0); cam.updateMatrixWorld(); }
const far = () => C.d * fit(); // 畫面上的東西大概離鏡頭多遠
const clampCam = () => { to.d = min(S.stage > 3 ? 190 : 130, max(24, to.d)); to.e = min(1.35, max(.32, to.e)); to.x = min(G.day ? 74 : 34, max(-34, to.x)); to.z = min(G.day ? 108 : 56, max(to.x > 24 ? -62 : -34, to.z)); };
const pan = (dx, dy) => { const k = to.d * fit() * .00085; to.x -= (cos(to.a) * dx + sin(to.a) * dy / sin(to.e)) * k; to.z -= (-sin(to.a) * dx + cos(to.a) * dy / sin(to.e)) * k; clampCam(); };
function resize() { const w = innerWidth, h = innerHeight; R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); } addEventListener('resize', resize); resize();

const v4 = V(0, 0, 0), ray = new T.Raycaster(), ndc = new T.Vector2();

// ---- 游標指到哪塊地面 ----
/** 從鏡頭沿著游標往下找，第一塊碰到的地面就是看得到的那塊。list(x, z) 回傳 [[高度, …]]；點在牆面上就當成點牆頂。 */
function scan(px, py, list, ok = () => true) {
  ndc.set(px / innerWidth * 2 - 1, 1 - py / innerHeight * 2); ray.setFromCamera(ndc, cam); const o = ray.ray.origin, d = ray.ray.direction; if (d.y > -.05) return null; const near = y => { let t = (o.y - y) / -d.y; for (let i = 0; i < 5; i++) { straighten(v4.copy(o).addScaledVector(d, t)); t += (v4.y - y) / -d.y; } return t; }, rows = [], row = i => rows[i] ||= (near(i * 1.5), [v4.x, v4.z]), at = y => { const q = max(0, y / 1.5), i = Math.floor(q), k = q - i, a = row(i), b = row(i + 1); return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; }; let x, z, wall = false;
  for (let y = S.stage > 2 ? 18 : 14; y > -.1; y -= .08) { [x, z] = at(y); const f = list(x, z).find(f => f[0] <= y + .08 && f[0] > y && ok(f)); if (f) return { x, y: f[0], z, f }; if (X.solid(x, y, z)) { wall = true; break; } }
  let b = null, q0 = wall ? 6 : 4; for (const t of tiles()) { if (wall && !t[1]) continue; const f = list(t[0], t[2]).find(f => Math.abs(f[0] - t[1]) < .1 && ok(f)); if (!f) continue; const q = hypot(t[0] - x, t[2] - z); if (q < q0) { q0 = q; b = { x: t[0], y: t[1], z: t[2], f }; } } return b;
}
/** 剖面打開時，游標旁邊的箭孔。 */
const nook = (x, y) => { let b = null, r = touchy ? 40 : 30; for (const l of IN.loops) { if (l.g[0] === 'h' || !bare(l, cut)) continue; const p = proj(l.x, l.y + 1, l.z), d = p ? hypot(p[0] - x, p[1] - y) : 99; if (d < r) { r = d; b = l; } } return b; };
const manAt = (x, y, r = touchy ? 30 : 21) => { let b = null; for (const m of S.men) { if (!shown(m, cut)) continue; const p = proj(m.x, m.y + 1.3, m.z); if (!p) continue; const d = hypot(p[0] - x, p[1] - y); if (d < r) { r = d; b = m; } } return b; };

// ---- 輸入：拖曳移動、右鍵或雙指旋轉、滾輪縮放，白天和戰鬥都一樣。白天可以拖守軍，戰鬥時點擊下命令（war.js） ----
const cv = $('#c'), P = new Map(); let g2 = null, moved = 0, drag = null;
const free = () => G.day && !blue && cut !== 'keep' && !cine && !tour;
cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('pointerdown', e => { unlock(); if (cine) { if (cine.t > 1.5) endCine(); return; } if (tour) return setTour(false); cv.setPointerCapture(e.pointerId); P.set(e.pointerId, { x: e.clientX, y: e.clientY, b: e.button }); if (P.size === 1) moved = 0; else { g2 = null; moved = 99; if (drag) dropMan(true); }
  if (free() && P.size === 1 && e.button === 0) { const m = manAt(e.clientX, e.clientY); if (m) { const p = proj(m.x, m.y, m.z); drag = { m, dx: p[0] - e.clientX, dy: p[1] - e.clientY, at: m.at, go: 0 }; } } });
cv.addEventListener('pointermove', e => { const p = P.get(e.pointerId); if (!p) { if (!touchy) cv.style.cursor = free() ? manAt(e.clientX, e.clientY) ? 'grab' : '' : G.day ? '' : war.hover(e.clientX, e.clientY); return; } const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
  if (drag) { if (!drag.go && moved > 8) { drag.go = 1; sel = tab = null; panel(); cv.style.cursor = 'grabbing'; } if (drag.go && cut !== false) { const l = nook(e.clientX, e.clientY); if (l && drag.m.kind !== 'sword') { X.put(drag.m, { x: l.x, z: l.z, g: l.g }); return; } } if (drag.go) { const q = scan(e.clientX + drag.dx, e.clientY + drag.dy, stands); if (q && shown(q, cut)) X.put(drag.m, { x: q.x, z: q.z, g: q.f[1] }); } return; }
  if (P.size >= 2) { const [a, b] = [...P.values()], n = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: hypot(a.x - b.x, a.y - b.y), r: Math.atan2(b.y - a.y, b.x - a.x) }; if (g2) { pan(n.x - g2.x, n.y - g2.y); to.d *= g2.d / max(20, n.d); let q = n.r - g2.r; if (Math.abs(q) < 1) to.a += q; clampCam(); } g2 = n; return; }
  if (p.b === 2) { to.a -= dx * .006; to.e += dy * .005; clampCam(); } else pan(dx, dy); });
function dropMan(undo) { const d = drag; drag = null; cv.style.cursor = ''; if (!d.go) return false; if (undo) X.put(d.m, d.at); else play('build'); X.save(); hud(); return true; }
const up = e => { const p = P.get(e.pointerId); if (!p) return; const n = P.size; P.delete(e.pointerId); g2 = null; const m = drag && drag.m; if (drag && dropMan(e.type === 'pointercancel')) return; if (e.type === 'pointercancel' || n > 1 || moved > (touchy ? 14 : 8) || p.b !== 0 || blue) return; if (horde) horde.click(e.clientX, e.clientY); else if (!G.day) war.click(e.clientX, e.clientY); else if (m) { sel = { man: m }; tab = null; panel(); } else tap(e); };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('wheel', e => { e.preventDefault(); if (cine || tour) return; to.d *= 1 + Math.sign(e.deltaY) * .09; clampCam(); }, { passive: false });
const keys = {}; addEventListener('keydown', e => { if ($('#ledger').open || e.repeat) return; if (e.code === 'Escape') { if (cine) endCine(); else if (tour) setTour(false); else closeBlue(); } keys[e.code] = 1; }); addEventListener('keyup', e => keys[e.code] = 0); addEventListener('blur', () => { for (const k in keys) keys[k] = 0; });
function keyCam(dt) { if (keys.KeyQ) to.a += dt * 1.2; if (keys.KeyE) to.a -= dt * 1.2; const v = 620 * dt, x = (keys.KeyD || keys.ArrowRight || 0) - (keys.KeyA || keys.ArrowLeft || 0), y = (keys.KeyS || keys.ArrowDown || 0) - (keys.KeyW || keys.ArrowUp || 0); if (x || y) pan(-x * v, -y * v); }

// ---- 介面 ----
let sel = null, tab = null; const pins = new Map();
const near = (x, z) => { if (S.stage > 3 && Math.abs(x) < 39.5 && z > -40 && z < 23) { const a = Math.abs(x); if (z > 17.5) return a < 7 ? ['cgate', 'cwall'] : ['cwall', 'cgate']; if (a > 24.6) return ['ctown']; } if (x > 28.5 && z < 8 || x > 21 && z < -38) { let b = null, d = 13; for (const k in SITE) { if (!S.up[k]) continue; const q = hypot(SITE[k][0] - x, SITE[k][2] - z); if (q < d) { d = q; b = k; } } return b && [b]; } const s = x < 0 ? 'L' : 'R', a = Math.abs(x); if (LAY.barb && a < 6.8 && z > 1.5 && z < 11.5) return ['barb', 'stakes']; if (z > 11 && z < 19) return ['stakes']; if (a < LAY.gateHalf + .5 && z > -10 && z < 1.5) return ['door', 'port', 'barb', 'inner', 'murder', 'gloop', 'bow']; if (z > -8 && z < 1.5) return S.stage > 2 ? ['hoard'] : ['hoard', 'watch' + s]; if (z < -8 && z > -33 && a < 24) return ['barracks']; return null; };
function tap(e) { ndc.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(ndc, cam); const h = pick(ray, [castle, terr, vill.g]); if (h && cut === false) {
    const i = PLOTS.findIndex(([x,z],n) => (n < X.plotLimit() || S.plots[n]) && Math.abs(h.point.x-x)<2.95 && Math.abs(h.point.z-z)<2.95);
    if (i >= 0) return selectPlot(i);
  }
  if (h && S.wave < X.lastWave() && Math.abs(h.point.x) < 33 && h.point.z > LAY.spawnZ - 12 && h.point.z < LAY.spawnZ + 30) { sel = null; tab = 'scout'; panel(); return lookCamp(); }
  if (h && S.stage && Math.abs(h.point.x) < 5 && h.point.z < -20.6 && h.point.z > -31) return openKeep();
  if (cut !== false) { sel = tab = null; return panel(); }
  const l = h && near(h.point.x, h.point.z);
  if (l && X.UP[l[0]]?.home) return selectPlot(Math.max(0,S.plots.indexOf(l[0])));
  if (l) { sel = null; tab = l; } else { sel = null; tab = null; } panel(); }
/** 議事廳：後面兩波的軍情。 */
const ahead = w => `<p class="fore"><b>斥候回報 · 第 ${w.n + 1} 波 ${w.name}</b><br>${[['步卒', w.militia, 'militia'], ['盾兵', w.shields, 'shields'], ['重甲', w.knights, 'knights'], ['弓手', w.bows, 'bows'], ['狂戰士', w.berserks, 'berserk'], ['巨漢', w.brutes, 'brute'], [nameFor('goblin'), w.goblins, 'goblin'], [nameFor('warg'), w.wargs, 'warg'], [nameFor('drum'), w.drums, 'drum'], [nameFor('flayed'), w.flayed, 'flayed'], [nameFor('boar'), w.boars, 'boar'], [nameFor('iron'), w.irons, 'iron'], ['挖牆工兵', w.saps, 'sap'], ['雲梯', w.ladders + (w.flank ? w.flank.L + w.flank.R : 0), 'ladder'], ['攻城槌', w.r, 'ram'], ['投石車', trebs(w.n), 'treb']].filter(q => q[1]).map(q => `<span class="foe" title="${q[0]}">${badge(q[2])}<b>${q[1]}</b></span>`).join('')}</p>`;
function briefing() {
  const w = X.waveOf(S.wave), slots = S.stage + 1 - S.paths.length;
  const available = slots && S.gold >= X.pathCost;
  let h = `<h2>第 ${S.wave + 1} 波 · ${w.name}</h2>
    <div class="scout"><button id="enemy" aria-label="切換敵軍">${icon(S.orcs ? 'orc' : 'foe')}${S.orcs ? '獸人' : '人類'} ⇄</button>${[[S.orcs ? '掠奪者' : '民兵', w.militia, 'militia'], [S.orcs ? '盾衛' : '盾兵', w.shields, 'shields'], [S.orcs ? '勇士' : '重甲兵', w.knights, 'knights'], [S.orcs ? '獵手' : '弓手', w.bows, 'bows'], ['狂戰士', w.berserks, 'berserk'], ['巨漢', w.brutes, 'brute'], [nameFor('goblin'), w.goblins, 'goblin'], [nameFor('warg'), w.wargs, 'warg'], [nameFor('drum'), w.drums, 'drum'], [nameFor('flayed'), w.flayed, 'flayed'], [nameFor('boar'), w.boars, 'boar'], [nameFor('iron'), w.irons, 'iron'], ['挖牆工兵', w.saps, 'sap'], ['雲梯', w.ladders + (w.flank ? w.flank.L + w.flank.R : 0), 'ladder'], ['攻城槌', w.r, 'ram'], ['投石車', trebs(S.wave), 'treb']].filter(([, n]) => n).map(([label, n, k]) => `<span class="foe" title="${label}">${badge(k)}<b>${n}</b><small>${label}</small></span>`).join('')}<p>${w.tip}</p>${S.wave ? `<p class="rumor">${RM.news()}</p>` : ''}${D.forecast().map(ahead).join('')}</div>${w.chief ? `<div class="chief">${badge('chief')}<b>敵將 ${w.chief.name}</b><p>${w.chief.d}。打倒他，明天有四張卡可選。</p></div>` : ''}${S.taken ? `<h2>英雄 ${BN.level()} 級</h2><p class="own">${Object.keys(S.boons).map(k => `<span title="${BN.text(k)}">${icon(BN.BOON[k].icon)}${BN.BOON[k].n} ${pips(BN.lv(k), BN.BOON[k].max)}</span>`).join('') || '這幾天都挑了當場的好處。'}</p>` : ''}
    <h2>城堡專長 · 餘 ${slots} 格</h2>
    <p class="nt">每階一格，可混搭或累加，選定後本局不能更換。${slots ? '' : S.stage < 3 ? '升階後再選。' : '已選滿。'}</p>`;
  for (const [key, path] of Object.entries(X.paths)) {
    const level = X.pathLevel(key);
    const detail = level < 2 ? '二級 · ' + path.unlock : {
      gate: '木柵減速 ' + (10 + level * 10) + '%',
      arrow: '駐塔連射 · 間隔 ' + X.volleyDelay(level).toFixed(2) + ' 秒',
      trade: '商街 · 基地建設省 ' + X.tradeDiscount() + '%'
    }[key];
    h += `<div class="it">${badge(key)}<b>${path.name} ${pips(level, S.stage + 1)}</b><p>每格${path.effect}<br><span class="perk">${detail}</span></p>
      <button data-path="${key}" ${available ? '' : 'disabled'}>${slots ? gold(X.pathCost) : '已滿'}</button></div>`;
  }
  return h;
}
/** 這棟房子今天的選擇：穀倉、鐵匠鋪和市集。 */
function usesOf(k) {
  const row = (n, d, attr, on, off, label) => `<div class="it">${badge(/"(\w+)"/.exec(attr)[1])}<b>${n}</b><p>${d}</p><button ${attr} aria-pressed="${on}" class="${on ? 'pri' : ''}" ${off ? 'disabled' : ''}>${label}</button></div>`;
  if (USES[k]) return '<p class="nt">這一波要怎麼用？開戰前都能改。</p>' + Object.entries(USES[k]).map(([v, u]) => row(u.n, u.d, `data-use="${v}"`, using(k, v), using(k, v) || v === 'sell' && fedOnly(), using(k, v) ? '使用中' : v === 'sell' && fedOnly() ? '守軍要靠它吃飯' : '選這個')).join('');
  if (k !== 'market') return '';
  return '<p class="nt">今天的客人，只能請一位，請了不能換。</p>' + Object.entries(GUESTS).map(([v, u]) => { const on = S.guest === v || v === 'mason' && S.guest === 'done', fee = guestFee(v); return row(u.n + (v === 'merc' ? ` <small>${mercs()} 人</small>` : ''), u.d, `data-guest="${v}"`, on, S.guest || S.gold < fee, on ? (S.guest === 'done' ? '已完工' : '已請來') : fee ? gold(fee) : '免費'); }).join('');
}
let plot = 0, removing = false;
function estateSite(k) {
  if (k === 'ctown') return [-31, 2, 11, 43];
  const [x,z] = PLOTS[S.up[k] ? S.plots.indexOf(k) : plot];
  return [x,2,z,43];
}
/** 點到房子時聽得出是哪一棟。 */
const VOICE = { farm: 'dirt', mill: 'mill', homes: 'wood', smithy: 'anvil', lumber: 'saw', quarry: 'stone', market: 'coin' };
function selectPlot(i) {
  wipe(); clearTimeout(admire.t);
  plot = i; removing = false; tab = 'home'; sel = null;
  if (S.plots[i]) play(VOICE[S.plots[i]]);
  panel(); $('#pan').scrollTop = 0;
  Object.assign(to, homeView());
}
/** 糧食：養得起幾個人、從哪裡來。 */
function larder() { return `<div class="it">${badge('food')}<b>糧食養得起 ${X.cap()} 人</b><p>${FD.sources().map(([n, v]) => n + ' ' + v).join('、')}。現在有 ${X.force()} 名守軍。</p></div>`; }
function estateMenu() {
  const k = S.plots[plot], limit = X.plotLimit(), count = S.plots.filter(Boolean).length;
  const income = X.harvest().reduce((sum,[,gold]) => sum + gold,0);
  let h = `<h2>內院基地 · ${count}/${Math.max(limit,count)} 格</h2>
    <p class="nt">每波收入 ${income} 金 · ${S.stage < 3 ? '升階開放至 ' + PLOT_LIMIT[S.stage+1] + ' 格' : '已完全擴建'}</p>
    ${larder()}<div class="lots">`;
  S.plots.forEach((key,i) => {
    if (i >= limit && !key) return;
    h += `<button data-plot="${i}" aria-pressed="${i===plot}">${key ? icon(key) + X.UP[key].n : icon('plus') + '空地'}</button>`;
  });
  h += '</div>';
  if (!k) h += '<p class="nt">選一格空地再建造。同類限一座，升級不占新地。</p>';
  for (const id of k ? [k] : X.estates.filter(id => !S.up[id])) {
    const u = X.UP[id], level = S.up[id], lock = S.stage < u.st, full = level === u.max;
    h += `<div class="it${lock ? '' : ' pv'}" ${lock ? '' : 'data-pv="'+id+'"'}>
      ${badge(id)}<b>${u.n} ${pips(level, u.max)}</b><p>${u.d}</p>
      <button data-buy="${id}" ${lock || full || S.gold<X.price(id) ? 'disabled' : ''}>${lock ? icon('lock') + X.STAGES[u.st].n : full ? icon('ok') + '滿級' : (level ? icon('up') : '')+gold(X.price(id))}</button></div>`;
  }
  if (k) {
    h += usesOf(k);
    if (SITE[k]) h += '<button data-outside>查看城外產區</button> ';
    if (!X.canRemove(plot)) h += k === 'market' ? '<p>傭兵還在城裡，這一波打完才能拆除市集。</p>' : '<p>拆掉它，糧食就養不起現在的守軍，要先遣散幾個人。</p>';
    else if (removing) h += `<p>拆除整座${X.UP[k].n}及所有等級，退回 ${X.refund(plot)} 金。</p><button data-remove>確定拆除</button> <button data-cancel>取消</button>`;
    else h += '<button data-confirm>拆除</button>';
    if (plot < limit && X.canRemove(plot)) {
      const choices = X.estates.filter(id => !S.up[id] && X.UP[id].st <= S.stage);
      if (choices.length) h += `<p class="nt">拆除後可用 ${S.gold + X.refund(plot)} 金。可改建${choices.map(id => X.UP[id].n + ' ' + X.price(id) + ' 金').join('、')}。</p>`;
    } else if (plot >= limit) h += '<p class="nt">舊存檔保留地，拆除後將收回此格。</p>';
  }
  return h;
}

// ---- 主塔 ----
let asking = null, rooms = false; const kv = () => min(3, max(1, S.stage)); /* 王城的主塔和完整城堡同一座 */ const keepView = () => { const n = kv(); return { x: 0, y: [0, 3, 5.6, 8.6][n], z: -25, d: [0, 34, 40, 54][n], a: .95, e: .38 }; };
/** 主塔面板有兩頁：強化看外牆，房間掀開牆面。 */
const outView = () => ({ x: 1.5, y: [0, 5, 8.5, 13][kv()], z: -24, d: [0, 52, 68, 96][kv()], a: .82, e: .42 });
function openKeep(inside = D.openFloors().length > 0) {
  wipe(); clearTimeout(admire.t); sel = asking = null; tab = 'keep'; rooms = inside; cut = inside ? 'keep' : false;
  panel(); $('#pan').scrollTop = 0; Object.assign(to, inside ? keepView() : outView()); pan(-$('#pan').offsetWidth / 2, 0); hud();
}
function keepMenu() {
  let h = `<h2>主塔 <small>耐久 ${D.maxKeep()}</small></h2><p class="nt">外牆破了還能守，主塔被攻破才算輸。</p><div class="lots tabs"><button data-inside="0" aria-pressed="${!rooms}">強化</button><button data-inside="1" aria-pressed="${rooms}">房間${D.openFloors().length ? ' +' : ''}</button></div>`;
  if (!rooms) {
    h += '<p class="nt">強化主塔和所有守軍。每升一階多開放一級。</p>';
    for (const k of D.WORKS) { const u = X.UP[k], l = S.up[k], full = l >= u.max, wait = !full && l >= X.keepCap(k);
      h += `<div class="it${full || wait ? '' : ' pv'}" ${full || wait ? '' : `data-pv="${k}"`}>${badge(k)}<b>${u.n} ${pips(l, u.max)}</b><p>${u.d}</p><button data-buy="${k}" ${full || wait || S.gold < X.price(k) ? 'disabled' : ''}>${full ? icon('ok') + '完成' : wait ? icon('lock') + X.STAGES[l + 1].n : gold(X.price(k))}</button></div>`; }
    return h;
  }
  h += '<p class="nt">每升一階多一層，每層二選一。選定不用花錢，但本局不能換。</p>';
  for (const f of [...D.FLOORS].reverse()) {
    const now = S.rooms[f.k], lock = f.st > S.stage; h += `<h3 class="floor">${f.n}${lock ? ` <small>${X.STAGES[f.st].n}開放</small>` : ''}</h3>`; if (lock) { h += `<p class="nt">${Object.values(f.rooms).map(o => o.n).join('或')}</p>`; continue; }
    for (const [r, o] of Object.entries(f.rooms)) { if (now && now !== r) continue; const ask = asking === r;
      h += `<div class="it">${badge(r)}<b>${o.n}</b><p>${o.d}</p><button data-room="${f.k}:${r}" class="${ask ? 'pri' : ''}" ${now ? 'disabled' : ''}>${now ? '已選定' : ask ? '確定？' : '選這間'}</button></div>`; }
  }
  return h + `<p class="nt">${S.stage > 2 ? '塔頂走道有三個射擊位置，把弓箭手或弩手拖上去。敵弓手射不到他們，適合支援兩翼；正前方有城門塔擋著，他們也不會下來幫忙。' : '蓋成完整城堡後，塔頂能站三名弓弩手。'}</p>`;
}
// ---- 構造圖鑑 ----
let page = null, chapter = 'build'; const CHAPTERS = { build: ['構造', 'wall'], ours: ['守軍', 'sword'], foes: ['敵人', 'orc'] }; const GATEVIEW = () => ({ x: 0, y: 3, z: -3.5, d: 44, a: .72, e: .5 }), book = () => CODEX.filter(c => c.has());
function turnTo(k) {
  page = k && book().find(c => c.k === k) || null; panel(); if (page) { const [x, y, z] = page.at(); Object.assign(to, page.inside ? GATEVIEW() : { x, y: y - 2, z, d: k === 'keep' ? 70 : 46, a: .6, e: .55 }); } else Object.assign(to, VIEW.day()); if (page) pan(-$('#pan').offsetWidth / 2, 0); hud();
}
function openCodex() { const on = tab === 'codex'; chapter = 'build'; wipe(); cut = false; sel = null; tab = on ? null : 'codex'; turnTo(null); }
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
function codexMenu() {
  const tabs = `<h2>圖鑑</h2><div class="chaps">${Object.entries(CHAPTERS).map(([k, [n, i]]) => `<button data-chap="${k}" aria-pressed="${k === chapter}">${icon(i)}${n}</button>`).join('')}</div>`;
  if (chapter !== 'build') { // 每個人的正面和背面，一張張拍好就補上
    const L = chapter === 'ours' ? OURS : THEIRS; develop(L, (id, url) => { const e = $(`[data-shot="${id}"]`); if (e) e.src = url; });
    return tabs + `<p class="nt">${chapter === 'ours' ? '左邊正面，右邊背面。裝備會照你現在的強化顯示。' : '獸人和人類的能力一樣，只有外觀不同。'}</p><div class="folk">` + L.map(q => `<figure><img data-shot="${q.id}" alt="${q.n}${q.s ? '，' + q.s : ''}" src="${shot(q) || BLANK}"><figcaption><b>${q.n}</b>${q.s ? `<small>${q.s}</small>` : ''}<p>${q.d}</p></figcaption></figure>`).join('') + '</div>';
  }
  return tabs + `<p class="nt">你的城現在有這些構造。點名稱或畫面上的標籤，看它的真實用途。</p>` + book().map(c => `<div class="it codex${page === c ? ' on' : ''}"><button data-page="${c.k}" aria-expanded="${page === c}">${icon({ city: 'cgate', talus: 'cwall', crenel: 'wall', gallery: 'hoard', machic: 'hoard', tower: 'cgate', corner: 'kloop', camp: 'barracks' }[c.k] || c.k)}${c.n}</button>${page === c ? `<p>${c.use}</p>${c.myth ? `<p class="nt">${c.myth}</p>` : ''}<p class="perk">現在：${escapeText(c.now())}</p>` : ''}</div>`).join('');
}
/** 打開軍情，鏡頭從城牆上望向敵營。面板擋住的那一側讓開。 */
const lookCamp = () => { Object.assign(to, { x: 0, y: 2, z: LAY.spawnZ + 7, d: 104, a: PI + .25, e: .5 }); const w = $('#pan').offsetWidth; if (w < innerWidth * .6) pan(-w / 2, 0); else if (innerHeight > innerWidth) { to.d = 74; to.e = .9; to.a = PI; pan(0, innerHeight * .2); } }; // 直式手機：營地擺在面板下方
let gaze = 0; /** 手機的面板會蓋住營地：關掉後先看四秒，再飛回城。 */
function gazeCamp() { sel = tab = null; gaze = 1; Object.assign(to, { x: 0, y: 2, z: LAY.spawnZ + 5, d: innerHeight > innerWidth ? 74 : 104, a: PI, e: .6 }); clearTimeout(gazeCamp.t); gazeCamp.t = setTimeout(() => { if (gaze && free() && !tab && !sel && to.z > 58) Object.assign(to, VIEW.day()); gaze = 0; pinsUp(); }, 4000); }
function campPins() {
  for (const [id, e] of pins) if (id.startsWith('camp')) { e.remove(); pins.delete(id); } if (tab) gaze = 0; if (tab !== 'scout' && !gaze || !free()) return;
  for (const [i, [t, x, y, z]] of campTags().entries()) { const e = document.createElement('div'); e.className = 'mk'; e.textContent = t; e.p = { x, y, z }; $('#pins').append(e); pins.set('camp' + i, e); }
}
function codexPins() {
  for (const c of CODEX) { const id = 'cx' + c.k, on = tab === 'codex' && chapter === 'build' && free() && c.has(); let e = pins.get(id); if (!on) { if (e) e.style.display = 'none'; continue; } if (!e) { e = document.createElement('button'); e.textContent = c.n; e.onclick = () => turnTo(c.k); $('#pins').append(e); pins.set(id, e); } const [x, y, z] = c.at(); e.p = { x, y: y - 1.1, z }; e.style.display = !page || page === c || page.inside && c.inside ? '' : 'none'; e.className = 'pin tagged' + (page === c ? ' sel' : ''); }
}
// ---- 兵種：能力用圖示加格子表示，不用讀說明也比得出高下 ----
const gold = n => `<span class="g">${icon('coin')}${n}</span>`, pips = (n, max) => `<span class="pips" aria-label="${n}/${max}">${Array.from({ length: max }, (_, i) => `<i${i < n ? ' class="on"' : ''}></i>`).join('')}</span>`;
function stats(k) {
  const c = U.CLASS[k], v = (q, d = 1) => c[q] ?? d, bow = c.kind !== 'sword', base = { archer: [1, 2, 3], xbow: [1, 3, 1], sword: [3, 2, 2] }[c.kind], five = n => max(1, min(6, Math.round(n)));
  const L = [['hp', '耐打', five(base[0] * v('hp') / v('armor') + v('block', 0) * 3)], ['dmg', '傷害', five(base[1] * v('dmg'))], ['speed', '出手速度', five(base[2] / v('slow'))]]; if (bow) L.push(['range', '射程', five((RG.BOWS[k].far - 17) / 4)]); if (v('hits') > 1 || v('thru', 0)) L.push(['many', '一次打到幾人', bow ? v('thru', 0) + 1 : v('hits')]);
  return `<span class="stats">${L.map(([i, n, q]) => `<span title="${n}" aria-label="${n} ${q}">${icon(i)}${pips(q, q)}</span>`).join('')}</span>`;
}
function manCard(m) {
  const k = m.cls || m.kind, c = U.cls(m), r = X.rank(m), next = U.paths(m); let h = `<h2 class="who">${badge(k, c.lv)}<span>${m.name}<small>${X.isCaptain(m) ? icon('star') + '隊長・' : ''}${X.RANK[r]}${c.n}</small></span></h2>${stats(k)}<p class="tally"><span title="擊倒">${icon('foe')}${m.kills}</span><span title="守過幾波">${icon('wave')}${m.served || 0}</span>${m.kind !== 'sword' && m.shots ? `<span title="命中率">${icon('aim')}${Math.round(m.hits / m.shots * 100)}%</span>` : ''}</p>`;
  if (m.kind !== 'sword') { const w = RG.BOWS[RG.bowOf(m)], y = m.y; h += `<p class="nt">${w.n}：${Math.round(RG.near(k, y))} 公尺內最有力，最遠 ${Math.round(RG.reach(k, y))} 公尺。站得越高射得越遠，地上的兩個圈就是他的射程。</p>`; }
  if (next.length) h += `<h3 class="floor">晉階</h3>`; for (const n of next) { const q = U.CLASS[n], need = U.NEED[q.lv], ok = U.ripe(m, n, r); h += `<div class="it">${badge(n, q.lv)}<b>${q.n}</b><p>${q.d}${ok ? '' : `<br><span class="need">${icon('lock')}${S.stage < need.stage ? '城堡升到「' + X.STAGES[need.stage].n + '」' : need.n}</span>`}</p>${stats(n)}<button data-pro="${n}" ${X.canPromote(m, n) ? '' : 'disabled'}>${icon('up')}${gold(q.cost)}</button></div>`; }
  if (m.kind !== 'sword' && S.stage) { const l = loopAt(m.at); h += `<div class="it">${badge('gloop')}<b>${l ? l.n : '進塔守箭孔'}</b><p>從牆裡面往外射，敵人的箭打不到他，但只看得到孔前面。</p><button data-loop="1">${icon('enter')}${l ? '下一個箭孔' : '派進去'}</button></div>`; }
  return h + (next.length > 1 ? '<p class="nt">兩條路只能選一條，選定就不能換。</p>' : next.length ? '' : '<p class="nt">已經是最高階的兵種。</p>') + `<p class="nt">按住他拖曳就能換位置。</p><button data-fire="1">遣散，退回 ${gold(X.refundOf(m))}</button>`;
}
function hireMenu(full) {
  const ready = S.men.filter(m => X.nextOf(m).length), row = k => { const c = U.CLASS[k], q = X.KIND[k], cost = U.wage(k, X.KIND), n = S.men.filter(m => (m.cls || m.kind) === k).length; return `<div class="it">${badge(k, c.lv)}<b>${c.n}${n ? ` <small>× ${n}</small>` : ''}</b><p>${q ? q.d : c.d}</p>${stats(k)}<button data-hire="${k}" aria-label="雇用${c.n} ${cost} 金" ${full || S.gold < cost ? 'disabled' : ''}>${gold(cost)}</button></div>`; };
  const node = k => { const n = S.men.filter(m => (m.cls || m.kind) === k).length; return `<span class="node${n ? ' own' : ''}" title="${U.CLASS[k].d || ''}">${badge(k, U.CLASS[k].lv)}<small>${U.CLASS[k].n}</small></span>`; }, line = b => U.paths({ kind: b }).map(a => `<div class="path">${node(a)}<i>›</i>${node(U.paths({ kind: b, cls: a })[0])}</div>`).join('');
  return `<h2>守軍 <small>${icon('men')}${X.force()}/${X.cap()}</small></h2>${ready.length ? `<h3 class="floor">${icon('up')}可以晉階</h3><div class="ready">${ready.slice(0, 8).map(m => `<button data-man="${m.seed}">${badge(m.cls || m.kind, U.cls(m).lv)}<span>${m.name}</span></button>`).join('')}</div>` : ''}<h3 class="floor">雇用</h3>${Object.keys(U.CLASS).filter(U.open).map(row).join('')}<h3 class="floor">晉階路線</h3><div class="tree">${Object.keys(X.KIND).map(b => `<div class="root">${node(b)}<div>${line(b)}</div></div>`).join('')}</div><p class="nt">點城裡的守軍就能讓他晉階。城堡越大，越高階的兵種也能直接雇用，但比慢慢培養貴兩成。</p>`;
}
/** 四位英雄和他們的武器：買、換、看練到哪裡。 */
let whom = 0; // 英雄頁正在看第幾位
function armsMenu() {
  const h = G.heroes[whom], K = HEROES[h.hero], l = GW.level(h), me = GW.me(h), free = GW.spare(h), open = GW.pending(h), g = me.gear, cost = GW.price(h), mine = GW.armOf(h), pic = OURS.find(q => q.id === 'hero' + h.hero);
  const row = k => { const a = AR.ARMS[k], r = AR.rank(k), own = AR.own(k), has = own || GW.mayUse(h, k), now = mine === k, lock = S.stage < (a.st || 0); return `<div class="it">${badge(a.icon, r)}<b>${LT.relic(k) ? '「' + LT.relic(k).n + '」' : ''}${a.n} ${has ? pips(r, 3) : ''}</b><p>${lock && !has ? '升到「' + X.STAGES[a.st].n + '」後鐵匠才打得出來。' : a.d}${has ? `<span class="xpl"><i style="width:${AR.toward(k) * 100 | 0}%"></i></span>${r > 2 ? '練到頂了' : `再打倒 ${Math.ceil(AR.need(k)[r + 1] - AR.xp(k))} 人`}` : ''}</p>${has ? `<ol class="perks">${a.perk.map((t, i) => `<li class="${i < r ? 'on' : ''}">${icon(i < r ? 'ok' : 'lock')}${t}</li>`).join('')}</ol>` : ''}${a.bow ? '' : has ? `<button data-arm="${k}" ${now ? 'disabled' : ''}>${now ? '拿在手上' : '換這把'}</button>` : `<button data-forge="${k}" aria-label="打造${a.n} ${a.cost} 金" ${AR.canBuy(k) ? '' : 'disabled'}>${lock ? icon('lock') : gold(a.cost)}</button>`}</div>`; };
  const loot = S.loot.length ? `<h3 class="floor">敵將的戰利品</h3>${S.loot.map(k => { const o = LT.LOOT[k]; return `<div class="it">${badge(LT.iconOf(k))}<b>${o.n}</b><p>${o.d}。</p></div>`; }).join('')}` : `<p class="nt">打倒敵將會掉下有名字的武器或盔甲，英雄走過去就撿起來。</p>`;
  develop([pic], (id, url) => { const e = $(`[data-shot="${id}"]`); if (e) e.src = url; });
  return `<h2>英雄</h2><div class="who" role="group" aria-label="選英雄">${G.heroes.map((o, i) => `<button data-who="${i}" aria-pressed="${i === whom}" class="${GW.waiting(o) ? 'dot' : ''}">${icon(HEROES[o.hero].icon)}<span>${o.name}</span><small>${GW.level(o)} 級</small></button>`).join('')}</div>
    <figure class="bust"><img data-shot="${pic.id}" alt="${h.name}，${K.t}" src="${shot(pic) || BLANK}"><figcaption><b>${h.name}</b><small>${K.t}・${l} 級</small><span class="xpl"><i style="width:${GW.toward(h) * 100 | 0}%"></i></span><small>${l >= GW.TOP ? '已經升到頂' : `再 ${Math.ceil(GW.need(l + 1) - me.xp)} 點經驗升級`}</small></figcaption></figure><p>${K.d}</p><p><b>${K.skill}</b>（每 ${Math.round(GW.cooldown(h))} 秒）　${K.s}</p>
    <h3 class="floor">屬性${free > 0 ? `<em>還有 ${free} 點可以分配</em>` : ''}</h3>${Object.entries(GW.ATTR).map(([k, a]) => `<div class="it at">${badge(a.icon)}<b>${a.n} ${GW.attr(h, k)} ${pips(me.pts[k], GW.MOST)}</b><p>每點：${a.d}</p><button data-attr="${k}" aria-label="${a.n}加一點" ${free > 0 && me.pts[k] < GW.MOST ? '' : 'disabled'}>${me.pts[k] >= GW.MOST ? '滿' : '＋1'}</button></div>`).join('')}
    <h3 class="floor">專長<em>二選一，選了本局不能換</em></h3>${GW.TALENT[h.hero].map((T, i) => `<p class="nt">${GW.TIER[i]} 級選一項</p>` + Object.entries(T).map(([k, t]) => { const on = me.tal[i] === k, shut = me.tal[i] && !on, can = i === open || !me.tal[i] && l >= GW.TIER[i]; return `<div class="it${shut ? ' off' : ''}">${badge(on ? 'ok' : can ? 'star' : 'lock')}<b>${t.n}</b><p>${t.d}</p><button data-tal="${k}" ${can ? '' : 'disabled'}>${on ? '已選' : shut ? '沒選' : l < GW.TIER[i] ? GW.TIER[i] + ' 級' : asking === k ? '確定？' : '選這個'}</button></div>`; }).join('')).join('')}
    <h3 class="floor">盔甲</h3><div class="it">${badge('armor')}<b>${GW.GEAR[h.hero][g]} ${pips(g, 3)}</b><p>${cost ? `下一套：${GW.GEAR[h.hero][g + 1]}。近戰傷害多 20%，射箭傷害多 25%，拉弓更快，受傷少 8%。` : '已經是最好的一套。'}</p><button data-outfit="1" ${cost && S.gold >= cost ? '' : 'disabled'}>${cost ? gold(cost) : icon('ok') + '完成'}</button></div>
    <h3 class="floor">武器</h3><p class="nt">這裡換的是${h.name}手上的武器。買到的四個人都能用；同一種武器打倒越多人就越熟，四人一起練。戰鬥中選他再點內院的武器架也能換。</p>${Object.keys(AR.ARMS).map(row).join('')}${loot}`;
}
/** 鏡頭看選到的英雄，讓他把武器亮出來。 */
function showArm() { const h = G.heroes[whom]; Object.assign(to, { x: h.x, y: h.y + 1, z: h.z, d: 10, a: .35, e: .6 }); if (innerWidth > 700) pan(-$('#pan').offsetWidth / 2, 0); }
function panel() {
  if (G.day) { G.heroes.forEach((h, i) => { h.show = tab === 'arms' && i === whom; if (h.show) return; if (h.yaw0 !== undefined) { h.yaw = h.yaw0; delete h.yaw0; } h.act = 'bow'; h.poise = 0; }); }
  if (G.day && to.z > 58 && tab && tab !== 'scout' && tab !== 'codex') Object.assign(to, VIEW.day()); // 看完營地要買東西，鏡頭回城
  if (tab && tab !== 'keep' && tab !== 'hire' || !G.day || cut === 'keep' && (tab !== 'keep' || !rooms)) cut = false;
  const p = $('#pan'); if (pv && !tab && !(sel && sel.slot)) preview(); if (!G.day || blue || (!sel && !tab)) { p.style.display = 'none'; pinsUp(); return; } p.style.display = tab === 'scout' ? '' : 'block'; let h = '<button class="x" aria-label="關閉">✕</button>'; p.className = tab === 'all' || tab === 'home' || tab === 'keep' || tab === 'codex' ? '' : 'fit';
  if (sel && sel.slot) { const k0 = S.eng[sel.slot], s = SLOTS[sel.slot]; h += `<h2>${s.n}的器具槽位</h2>${k0 ? `<p>現在架著${X.ENG[k0].n}。換掉會退回一半的錢。</p>` : '<p>守軍會自己上去操作，英雄站上去會上弦更快。</p>'}`; for (const k in X.ENG) { if (s.only && s.only !== k) continue; const q = X.ENG[k]; h += `<div class="it pv" data-pv="${sel.slot}:${k}">${badge(k)}<b>${q.n}</b><p>${q.d}</p><button data-eng="${k}" ${k === k0 || S.gold < X.price(k) ? 'disabled' : ''}>${k === k0 ? '已架設' : gold(X.price(k))}</button></div>`; } }
  else if (sel) {
    h += manCard(sel.man);
  } else if (tab === 'scout') { h += briefing();
  } else if (tab === 'hire') {
    const full = X.force() >= X.cap(); h += hireMenu(full) + larder(); if (full) h += `<p>糧食只養得起這麼多人。${S.stage < 3 ? '升級城堡' : ''}${S.stage < 3 && S.stage && !S.up.barracks ? '或' : ''}${S.stage && !S.up.barracks ? '蓋兵舍' : ''}${S.up.homes < 3 ? (S.stage < 3 || !S.up.barracks ? '或' : '') + '在基地蓋民居' : ''}${S.stage < 3 || !S.up.barracks || S.up.homes < 3 ? '能帶更多人。' : ''}</p>`;
  } else if (tab === 'home') h += estateMenu();
  else if (tab === 'arms') h += armsMenu();
  else if (tab === 'keep') h += keepMenu();
  else if (tab === 'codex') h += codexMenu();
  else {
    const all = tab === 'all';
    h += `<h2>${all ? '建造與強化' : '強化這裡'}</h2><p class="nt">${touchy ? '點項目' : '游標移到項目上'}就能看到預覽。</p>`;
    for (const k of all ? Object.keys(X.UP).filter(k => !X.UP[k].home && !X.UP[k].keep).sort((a, b) => (X.UP[b].city || 0) - (X.UP[a].city || 0)) : tab) { if (S.stage > (X.UP[k].to ?? 9) || X.UP[k].city && S.stage < 4) continue; const u = X.UP[k], l = S.up[k], full = l >= u.max, lock = S.stage < X.needOf(k); h += `<div class="it pv" data-pv="${k}">${badge(k)}<b>${X.nameOf(k)} ${u.max > 1 ? pips(l, u.max) : ''}</b><p>${lock ? '升到「' + X.STAGES[X.needOf(k)].n + '」後開放。' : X.descOf(k)}</p><button data-buy="${k}" ${full || lock || S.gold < X.price(k) ? 'disabled' : ''}>${full ? icon('ok') + '完成' : lock ? icon('lock') : gold(X.price(k))}</button></div>`; } }
  if (tab === 'all') h += S.stage > 2 ? `<p>弩砲和投石車：點角塔和內院的 ${icon('eng')} 槽位架設。</p>` : '<p>弩砲和投石車：蓋好「完整城堡」的石牆後開放。</p>';
  p.classList.toggle('briefing', tab === 'scout');
  p.innerHTML = h; pinsUp();
}
function choosePath(key) {
  if (!X.specialize(key)) return;
  const path = X.paths[key], level = X.pathLevel(key);
  play('build');
  if (level >= 2) {
    rebuild();
    const focus = { gate: [0, LAY.screenZ, 92], arrow: [-18, -4, 60], trade: [55, 3, 52] };
    const [x, z, d] = focus[key];
    Object.assign(to, VIEW.day(), { x, z, d, a: .38 });
  }
  hooks.alert(path.name + ' · ' + (level === 2 ? path.unlock : path.effect));
}
$('#pan').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) { const t = e.target.closest('[data-pv]'); if (t) preview(...t.dataset.pv.split(':')); return; } const d = b.dataset;
  if (d.who) { whom = +d.who; asking = null; const p = $('#pan'); panel(); p.scrollTop = 0; showArm(); return; }
  if (d.attr || d.tal || d.outfit) { const u = G.heroes[whom], y = $('#pan').scrollTop; if (d.tal && asking !== d.tal) { asking = d.tal; panel(); $('#pan').scrollTop = y; return; } asking = null; if (d.attr ? GW.learn(u, d.attr) : d.tal ? GW.choose(u, d.tal) : GW.outfit(u)) { play(d.outfit ? 'buy' : 'heroPing'); hooks.fx('spark', u.x, u.y + 1.6, u.z); } panel(); $('#pan').scrollTop = y; hud(); return; }
  if (d.arm || d.forge) { const u = G.heroes[whom]; if (d.arm ? GW.wield(u, d.arm) : AR.buy(d.forge) && GW.wield(u, d.forge)) { play(d.arm ? 'heroPing' : 'buy'); X.save(); hooks.fx('spark', u.x, u.y + 1.6, u.z); panel(); showArm(); hud(); } return; }
  if (d.plot !== undefined) return selectPlot(Number(d.plot));
  if (d.confirm !== undefined || d.cancel !== undefined) { wipe(); removing = !removing; panel(); return; }
  if (d.remove !== undefined) {
    wipe(); if (removing && X.demolish(plot)) selectPlot(plot < X.plotLimit() ? plot : 0);
    hud(); return;
  }
  if (d.chap) { chapter = d.chap; turnTo(null); $('#pan').scrollTop = 0; return; }
  if (d.page) return turnTo(page && page.k === d.page ? null : d.page);
  if (d.inside !== undefined) return openKeep(d.inside === '1');
  if (d.room) {
    const [k, r] = d.room.split(':'); if (asking !== r) { asking = r; panel(); return; }
    asking = null; if (D.choose(k, r)) { play('build'); rebuild(); const o = D.FLOORS.find(f => f.k === k).rooms[r]; hooks.alert(o.n + '佈置好了'); } panel(); hud(); return;
  }
  if (d.outside !== undefined) { wipe(); clearTimeout(admire.t); const [x,y,z,distance] = SITE[S.plots[plot]]; Object.assign(to,{x,y,z,d:distance,a:.4,e:.86}); pan(-$('#pan').offsetWidth/2,0); return; }
  if (d.use || d.guest) {
    const k = S.plots[plot]; if (!(d.use ? choose(k, d.use) : invite(d.guest))) return;
    play(d.guest ? 'buy' : 'build'); vill.rebuild(ups()); for (const m of S.men) m.look = null;
    hooks.alert(d.guest ? (d.guest === 'merc' ? `${mercs()} 名傭兵答應幫這一波，開戰時上崗` : '工匠到了，今天第一次拆房全額退款') : using('farm', 'store') && k === 'farm' ? `留糧：多養得起 ${FD.grain()} 名守軍` : USES[k][d.use].n + '：' + USES[k][d.use].d);
    panel(); hud(); return;
  }
  if (d.buy || d.eng) wipe(); if (b.id === 'enemy') { if (X.toggleEnemy()) hooks.alert(S.orcs ? '獸人來襲' : '人類來襲'); } else if (d.path) choosePath(d.path); else if (d.hire) { if (X.hire(d.hire)) play('buy'); } else if (d.buy) { if (X.buy(d.buy, tab === 'home' ? plot : undefined)) { removing = false; admire(d.buy); } } else if (d.eng) { const id = sel.slot; if (X.build(id, d.eng)) { sel = null; admire(id); } } else if (d.loop) { const l = X.station(sel.man); if (l) { cut = levelOf(l); Object.assign(to, { x: l.x * .8, y: l.y + 1, z: l.z, d: 36, e: .9 }); play('build'); } } else if (d.pro) { const m = sel.man; if (X.promote(m, d.pro)) { play('upgrade'); play('buy'); hooks.fx('spark', m.x, m.y + 1.8, m.z); hooks.alert(`${m.name}晉階為${U.cls(m).n}`); Object.assign(to, { x: m.x, y: m.y + 1, z: m.z, d: 24 }); if (innerWidth > 700) pan(-$('#pan').offsetWidth / 2, 0); } } else if (d.man) { const m = S.men.find(m => String(m.seed) === d.man); if (m) { sel = { man: m }; tab = null; Object.assign(to, { x: m.x, y: m.y + 1, z: m.z, d: 30 }); } } else if (d.fire) { X.dismiss(sel.man); sel = null; } else if (tab === 'scout' && $('#pan').offsetWidth >= innerWidth * .6) gazeCamp(); else { if (tab === 'home' || tab === 'keep' || tab === 'codex' || tab === 'scout') Object.assign(to, VIEW.day()); sel = tab = null; } panel(); hud(); });
const homeView = () => {
  const v = VIEW.home(), width = $('#pan').getBoundingClientRect().left;
  // 以面板左側的可見寬度框住整排地塊。
  const scale = Math.max(46 / Math.max(1, width), 28 / innerHeight);
  v.d = Math.min(130, scale * innerHeight / (2 * Math.tan(cam.fov * PI / 360) * fit()));
  v.x = (innerWidth - width) * scale / 2;
  v.e = 1.26;
  return v;
};
const SPOT = { cgate: [0, 3, 21], cwall: [13, 3, 20], ctown: [-29, 2, 6], watchL: [-23, 6, -4], watchR: [23, 6, -4], stakes: [8, 1, 14], hoard: [16, 5, -4], door: [0, 2, -3], port: [0, 2, 0], murder: [0, 6, 1], inner: [0, 3, 1], barb: [0, 3, 8], gloop: [0, 3, 1], kwall: [0, 3, -21], kloop: [0, 5, -21], karm: [6, 3, -24], kmail: [4, 5, -24], kbell: [0, 12, -25], barracks: [-15, 2, -11] }; for (const k in SLOTS) SPOT[k] = SLOTS[k].at;
const look = (k, far = 1) => { if (X.UP[k]?.keep) { Object.assign(to, outView()); return SPOT[k]; } const p = X.UP[k]?.home ? estateSite(k) : SPOT[k]; Object.assign(to, { x: p[0], y: p[1], z: p[2], d: X.UP[k]?.home ? p[3] : (k === 'ctown' ? 62 : 42) * far, a: k === 'barracks' ? -.5 : k === 'EY' ? 2.7 : .45, e: .5 }); return p; };
function admire(k) { // 買完把鏡頭帶過去看成果
  play('buy'); play('upgrade');
  const p = look(k); if (tab === 'home' || tab === 'keep') pan(-$('#pan').offsetWidth/2,0); for (let i = 0; i < 6; i++) hooks.fx('dust', p[0] + (Math.random() - .5) * 5, p[1], p[2] + 1); clearTimeout(admire.t); admire.t = setTimeout(() => { if (G.day && !cine && !blue && !tour && !pv && tab !== 'keep') Object.assign(to, tab === 'home' ? homeView() : VIEW.day()); }, 2400);
}
hooks.rebuild = () => { play('build'); rebuild(); };
const PINS = [...Object.keys(SLOTS).map(k => ({ id: k, slot: k, kind: 'eng', x: SLOTS[k].at[0], y: SLOTS[k].at[1] + .6, z: SLOTS[k].at[2] }))];
const lotPins = PLOTS.map(([x,z],i) => {
  const e = document.createElement('button');
  e.className = 'pin lot'; e.style.display = 'none'; e.textContent = i+1;
  e.onclick = () => selectPlot(i); e.p = {x,z,y:0};
  $('#pins').append(e); pins.set('lot'+i,e); return e;
});
function pinsUp() {
  codexPins(); campPins();
  lotPins.forEach((e,i) => {
    const key = S.plots[i];
    e.style.display = free() && tab === 'home' && (i < X.plotLimit() || key) ? '' : 'none';
    e.p.y = key ? 3.3 : 0; e.innerHTML = key ? `${icon(key)} <b>${X.UP[key].n}</b>` : icon('plus'); e.classList.toggle('named', !!key);
    e.classList.toggle('chosen', plot === i);
    e.setAttribute('aria-label', (i+1)+'號地 '+(key ? X.UP[key].n : '空地'));
  });
   for (const p of PINS) { let e = pins.get(p.id); if (!free() || tab === 'home' || tab === 'codex' || !MACH[p.slot]) { if (e) e.style.display = 'none'; continue; } if (!e) { e = document.createElement('button'); e.onclick = () => { unlock(); sel = p; tab = null; panel(); }; e.setAttribute('aria-label', SLOTS[p.slot].n + '器具槽位'); $('#pins').append(e); pins.set(p.id, e); } e.style.display = ''; e.className = 'pin eng' + (S.eng[p.slot] ? ' on' : '') + (sel === p ? ' sel' : ''); const ek = S.eng[p.slot] || 'eng'; if (e.k !== ek) e.innerHTML = icon(e.k = ek); e.p = p; } }

const ROCK = new T.Color(0x8d887c), held = ({ j }) => crowd.bit((j[21] + j[24]) / 2, (j[22] + j[25]) / 2, (j[23] + j[26]) / 2, .42, ROCK), STEEL = new T.Color(0xb9c0c8);
// ---- 擺人的提示：腳下的圈，拖曳時亮出所有站得了的地方 ----
const flat = (g, n, o) => { const m = new T.InstancedMesh(g.rotateX(-PI / 2), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: o, depthWrite: false }), n); m.frustumCulled = false; m.renderOrder = 3; m.count = 0; m.setColorAt(0, new T.Color()); scene.add(m); return m; };
const discs = flat(new T.RingGeometry(.5, .68, 28), 120, .85), area = flat(new T.PlaneGeometry(.36, .36), 9000, .5), M4 = new T.Matrix4(), COL = { set: new T.Color(0x9cc4ff), raw: new T.Color(0xffc53d), sel: new T.Color(0xffffff), tile: new T.Color(0x5ea2ff) };
/** 選到或拖著弓弩手時，在地上畫出有效射程（黃）和最遠射程（白）。 */
const rings = flat(new T.RingGeometry(.985, 1, 120), 2, .8);
function markRange() { const m = G.day && !cine && !blue && (drag && drag.m || sel && sel.man), k = m && m.kind !== 'sword' && RG.bowOf(m); rings.visible = !!k; rings.count = 2; if (k) [RG.near(k, m.y), RG.reach(k, m.y)].forEach((r, i) => { rings.setMatrixAt(i, M4.makeScale(r, 1, r).setPosition(m.x, .35, m.z)); rings.setColorAt(i, i ? COL.sel : COL.raw); rings.instanceMatrix.needsUpdate = rings.instanceColor.needsUpdate = true; }); }
function markMen() {
  markRange();
  discs.count = 0; if (free()) for (const m of S.men) if (shown(m, cut)) { const i = discs.count++, k = m.raw ? 1 + .14 * sin(performance.now() / 160) : 1; discs.setMatrixAt(i, M4.makeScale(k, 1, k).setPosition(m.x, m.y + .06, m.z)); discs.setColorAt(i, drag && drag.m === m || sel && sel.man === m ? COL.sel : m.raw ? COL.raw : COL.set); } discs.instanceMatrix.needsUpdate = discs.instanceColor.needsUpdate = true;
  area.visible = !!(drag && drag.go); if (area.visible && (area.list !== tiles() || area.cut !== cut)) { area.list = tiles(); area.cut = cut; const L = area.list.filter(([x, y, z]) => shown({ x, y, z }, cut)); area.count = min(L.length, 9000); L.slice(0, 9000).forEach(([x, y, z], i) => { area.setMatrixAt(i, M4.makeTranslation(x, y + .05, z)); area.setColorAt(i, COL.tile); }); area.instanceMatrix.needsUpdate = area.instanceColor.needsUpdate = true; }
}
const btn = (id, t, c = '', dis = false) => `<button id="${id}" class="${c}" ${dis ? 'disabled' : ''}>${icon(id)}<span>${t}</span></button>`, bar = (n, v, c, k) => `<span class="bar" title="${n}">${icon(k)}<small>${n}</small><i style="--v:${max(0, min(100, v)) | 0}%;--c:${c}"></i></span>`;
const chip = (k, t, n) => `<span class="chip" title="${n}" aria-label="${n} ${String(t).replace(/<[^>]*>/g, ' ')}">${icon(k)}${t}</span>`;
const escapeText = s => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const openBook = setupLedger(() => {
  paintFlag(); hud(); play('build');
  Object.assign(to, VIEW.day(), { x: LAY.flag.x, y: 6, z: LAY.flag.z, d: 36 });
}, m => {
  sel = { man: m }; panel();
  Object.assign(to, VIEW.day(), { x: m.x, y: m.y + 1, z: m.z, d: 39 });
});
$('#top').onclick = e => {
  if (!e.target.closest('#book') || !G.day || cine || blue || tour) return;
  wipe(); sel = tab = null; cut = false; panel(); openBook();
};
let hudKey = '', botKey = ''; function hud() {
  const nx = X.STAGES[S.stage + 1], cost = nx && X.stagePrice(S.stage + 1), last = X.lastWave(), t = (G.day ? `<button id="book" aria-label="城誌與守軍名冊" style="background:${X.banners[S.banner].color}">${X.banners[S.banner].sign} ${escapeText(S.castleName)} · 城誌</button><b>${X.STAGES[S.stage].n}</b>` : '') + chip('wave', `${min(last, S.wave + 1)}/${last}`, '第幾波') + (G.day ? (nx ? bar(nx.n, S.gold / cost * 100, '#c8922e', 'blu') : '') + chip('coin', S.gold, '金幣') + chip('men', X.force(), '守軍') + chip('food', X.cap(), '糧食養得起幾個人') : chip('men', S.men.length, '守軍') + (G.bodies.some(b => b.wound) ? chip('hurt', G.bodies.filter(b => b.wound).length, '倒下的守軍，拖回帳篷就能再上場') : '')) + (G.day ? '' : chip(S.orcs ? 'orc' : 'foe', G.foes.filter(f => !f.dead).length + G.spawn.reduce((a, s) => a + (s.team ? 4 : 1), 0), '剩下的敵人') + (S.stage ? bar('閘門', G.portHp / X.maxPort() * 100, '#77797c', 'port') : '') + (G.inner > 0 && G.innerHp > 0 ? bar('內閘', G.innerHp / W.maxInner() * 100, '#5d5f63', 'inner') : '') + (LAY.city ? bar('外城門', G.cityHp / maxCity() * 100, '#b58a4a', 'cgate') : '') + (LAY.barb && !(G.cityHp > 0) ? bar('外門', G.barbHp / maxBarb() * 100, '#a2703a', 'barb') : '') + bar('城門', G.doorHp / X.maxDoor() * 100, '#8a5a2c', 'door') + bar('主塔', G.keepHp / D.maxKeep() * 100, '#27477c', 'kee')); if (t !== hudKey) $('#top').innerHTML = hudKey = t;
  const b = typeof cut === 'number' ? Array.from({ length: levels() }, (_, i) => btn('fl' + i, '一二三'[i] + '樓', cut === i ? 'gold' : '')).join('') + btn('hir', '守軍') + btn('cut', '合上城堡', 'pri') : G.day ? (S.wave < last ? btn('scout', '軍情・專長', 'scout' + (S.paths.length <= S.stage ? ' dot' : '')) : '') + btn('hir', '守軍', S.men.some(m => X.nextOf(m).length) ? 'dot' : '') + (S.men.some(m => m.raw) ? btn('aut', '新兵自動就位') : '') + btn('all', '建造') + btn('arm', '英雄', G.heroes.some(GW.waiting) || Object.keys(AR.ARMS).some(AR.canBuy) && S.arms.own.length < 2 ? 'dot' : '') + btn('hom', '基地') + (S.stage ? btn('kee', '主塔', D.openFloors().length ? 'dot' : '') : '') + (nx ? btn('blu', nx.n, S.gold >= cost ? 'gold' : '') : '') + btn('cut', '剖面') + btn('tou', '欣賞') + (S.wave < last ? btn('go', '敵襲，開戰', 'pri') : btn('fin', '重新建一座', 'pri')) : ''; if (b !== botKey) { $('#bot').innerHTML = botKey = b; }
  $('#tip').textContent = G.day ? (pv ? pv.t : cut !== false ? IN.loops.length ? '這就是城堡裡面真正的樣子。弓弩手可以直接拖進箭孔。' : '這就是木屋裡面真正的樣子。' : S.men.some(m => m.raw) ? '把黃圈的新兵拖到城牆、塔頂或城門上。' : S.wave < last ? X.waveOf(S.wave).name + '｜' + X.waveOf(S.wave).tip : '城堡已經守住，可以繼續建造和欣賞。') : ''; $('#tip').style.display = G.day && tab !== 'scout' && tab !== 'home' && tab !== 'keep' && tab !== 'codex' ? '' : 'none';
  if (G.day) $('#tip').style.bottom = (innerHeight - $('#bot').getBoundingClientRect().top + 9) + 'px';
}
$('#bot').addEventListener('click', e => { unlock(); const id = e.target.closest('button')?.id; if (id === 'scout') { wipe(); sel = null; tab = tab === 'scout' ? null : 'scout'; if (tab && cut) { cut = false; rebuild(); } if (!tab) Object.assign(to, VIEW.day()); panel(); if (tab) lookCamp(); } if (id === 'all') { sel = null; tab = tab === 'all' ? null : 'all'; panel(); } if (id === 'arm') { sel = null; cut = false; tab = tab === 'arms' ? null : 'arms'; panel(); if (tab) showArm(); else Object.assign(to, VIEW.day()); } if (id === 'hir') { sel = null; tab = tab === 'hire' ? null : 'hire'; panel(); } if (id === 'hom') { sel = null; const on = tab === 'home'; wipe(); cut = false; if (!on) return selectPlot(Math.max(0, X.freePlot())); tab = null; panel(); Object.assign(to, on ? VIEW.day() : homeView()); } if (id === 'kee') { if (tab === 'keep') { tab = null; panel(); Object.assign(to, VIEW.day()); } else openKeep(); } if (id === 'aut') { X.muster(); play('build'); } if (id === 'cut') { wipe(); sel = tab = null; panel(); cut = cut === false ? 0 : false; Object.assign(to, cut === false ? VIEW.day() : cutView()); } if (id && /^fl\d$/.test(id)) { cut = +id[2]; sel = tab = null; panel(); Object.assign(to, cutView()); } if (id === 'go') battle(); if (id === 'blu') openBlue(); if (id === 'tou') { wipe(); cut = false; setTour(true); } if (id === 'fin') { X.load(true); back(); } hud(); });
const siege=makeSiege({G,LAY,to,view:VIEW.war,play,calm});
for (const ev of ['pointerdown','wheel','keydown']) window.addEventListener(ev,siege.skip,{capture:true,passive:true});
function battle() { wipe(); clearTimeout(admire.t); cut = false; sel = tab = null; X.startWave(); panel(); Object.assign(to, VIEW.war()); war.begin(); siege.begin(); vill.evacuate(); hooks.alert(X.waveOf(S.wave).tip); hud(); }
/** 英雄升級：挑一張卡才會關掉。 */
const WHO = { hero: '英雄', men: '守軍', loot: '資源' };
function offer() { dialog(`<h1>英雄升到 ${BN.level() + 1} 級</h1><p>挑一張，馬上生效。</p><div class="cards">${S.offer.map(k => { const b = BN.BOON[k]; return `<button class="card ${b.who}" data-boon="${k}"><small>${WHO[b.who]}</small>${icon(b.icon)}<b>${b.n}</b>${b.max ? pips(BN.lv(k) + 1, b.max) : ''}<span>${BN.text(k)}</span></button>`; }).join('')}</div>`, 1); }
/** 倖存者來敲門：三個人只收得下一個。 */
function knock() { dialog(`<h1>有人敲門</h1><p>三個人逃到城門口。你的城只收得下一位，其他人會領一袋乾糧，繼續往南走。</p><div class="cards">${S.callers.map((c, i) => { const q = RM.ROLE[c.r]; return `<button class="card guest ${q.cls ? 'men' : 'loot'}" data-guest="${i}"><img alt="" data-shot="c${c.seed}" src="${shot(caller(c))}"><b>${c.name}</b><small>${icon(q.icon)}${c.from}的${q.n}</small><span>${q.d}</span></button>`; }).join('')}</div>`, 1); develop(S.callers.map(caller), (id, url) => { const e = $(`[data-shot="${id}"]`); if (e) e.src = url; }); }
/** 還沒選的事一件一件問：先挑升級，再開城門。 */
const asks = () => { if (!G.day) return; if (S.offer.length) offer(); else if (S.callers.length) knock(); };
let follow = null; const chase = () => { const f = follow; if (!f) return; if (!G.day || tab || sel || tour || cut !== false || blue || to.x !== f.x || to.z !== f.z || !f.m.arrive) { follow = null; return; } to.x = f.x += (f.m.x - f.x) * .1; to.z = f.z += (f.m.z - 2 - f.z) * .1; };
function dialog(h, wide) { const d = $('#dlg'); d.firstElementChild.className = wide ? 'wide' : ''; d.firstElementChild.innerHTML = h; d.style.display = 'flex'; } $('#dlg').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; unlock(); $('#dlg').style.display = 'none'; if (b.id === 'retry') { const n = D.retry(); back(); if (n) { play('coin'); hooks.alert(`地窖裡藏著 ${n} 金，重整旗鼓`); } } if (b.id === 'reset') { X.load(true); back(); } if (b.id === 'next') openBlue(); if (b.id === 'tour') setTour(true); if (b.dataset.boon && BN.take(b.dataset.boon)) { play('coin'); hooks.alert(`${BN.BOON[b.dataset.boon].n}！`); panel(); hud(); } if (b.dataset.guest) { const r = RM.admit(+b.dataset.guest); if (r) { play('build'); hooks.alert(`${r.c.name}進城了，${RM.ROLE[r.c.r].cls ? '在內院等你安排位置' : '正在找地方安頓'}`); hud(); Object.assign(to, { x: r.m.x, z: r.m.z - 2, y: 1.5, d: 30, a: .5, e: .62 }); follow = { m: r.m, x: to.x, z: to.z }; } } asks(); });
function back() { wipe(); cut = false; drag = null; sel = tab = null; war.end(); rebuild(); Object.assign(to, VIEW.day()); panel(); hud(); }
const hurtText = () => { const n = S.scars.wall.filter(g => g.fix < 1).length, d = ['', '門板裂開', '門板被撞斷幾片', '門板破了大洞', '城門被撞倒'][doorLv()], t = [n && `牆頂 ${n} 處缺口`, d].filter(Boolean).join('，'); return t ? `<p>${t}。工人已經開始修補。</p>` : ''; };
hooks.dawn = r => { const c = r.did; r.did = c.rung || c.sap || c.stone || c.drop || c.bal || c.cat || c.med || c.treb ? `<p>守軍${[c.rung && `在梯口砍倒 ${c.rung} 人`, c.stone && `丟石頭 ${c.stone} 次`, c.drop && `從牆頂丟石頭 ${c.drop} 次`, c.sap && `砸挖牆木棚 ${c.sap} 次`, c.bal && `弩砲發射 ${c.bal} 次`, c.cat && `投石車發射 ${c.cat} 次`, c.treb && `打垮敵方投石車 ${c.treb} 台`, c.med && `救回傷兵 ${c.med} 人`].filter(Boolean).join('、')}。</p>` : ''; r.did += `<p>英雄：${G.heroes.map(h => `${h.name} ${GW.level(h)} 級`).join('、')}。${G.heroes.some(GW.waiting) ? '有屬性點或專長可以分配，按「英雄」。' : ''}</p>`; back(); play('waveWon'); const end = S.wave >= X.lastWave(), nx = X.STAGES[S.stage + 1], can = nx && S.gold >= X.stagePrice(S.stage + 1), crop = r.crop.reduce((a, c) => a + c[1], 0); r.crop.forEach(([k, n]) => hooks.say({ x: estateSite(k)[0], y: 4, z: estateSite(k)[2] }, '+' + n, 'gold'));
  const memory = r.story ? `<p class="helped"><b>${icon('book')} 守城手記</b>　${escapeText(r.story.name)}${escapeText(r.story.note)}。</p>` : '';
  const news = memory + (r.promoted.length ? `<p>晉升 · ${r.promoted.join('、')}</p>` : '');
  const best = end ? S.men.filter(m => m.kills).sort((a,b) => b.kills - a.kills).slice(0,3) : [];
  const helped = r.houses.length ? `<p class="helped"><b>建築的功勞</b>　${r.houses.map(([k, t]) => `${X.UP[k].n}：${t}`).join('。')}。</p>` : '';
  dialog(end ? `<h1>${escapeText(S.castleName)}守住了</h1>${news}${best.length ? `<p>守城功臣 · ${best.map(m => m.name + '（擊倒 ' + m.kills + ' 人）').join('、')}</p>` : ''}<p>你從一圈木柵開始，帶著守軍把它蓋成了「${X.STAGES[S.stage].n}」。一共擊倒 ${S.kills} 人。</p>${nx && S.stage === 3 ? `<p><b>${can ? '金幣夠把它擴建成「王城」。敵軍主力還會再來三波。' : `再有 ${X.stagePrice(4) - S.gold} 金，就能擴建成「王城」。`}</b></p>` : ''}<button id="tour" class="pri">欣賞我的城堡</button>${nx ? '<button id="next">看看下一座城</button>' : ''}` : `<h1>第 ${S.wave} 波守住了</h1><p><span class="sum">${chip(S.orcs ? 'orc' : 'foe', r.kills, '擊倒')}${chip('coin', '+' + (r.bonus + crop), '收入')}${r.hurt.length + r.risen ? chip('hurt', r.hurt.length + r.risen, '倒下過的人次') : ''}</span>獎金 ${r.bonus} 金。${crop ? `基地送來 ${crop} 金（${r.crop.map(([k, n]) => X.UP[k].n + ' ' + n).join('、')}）。` : ''}${r.risen ? `${r.risen} 人次包紮後又回到牆上。` : ''}${r.hurt.length ? `${r.hurt.join('、')}倒在崗位上，天亮前都救回來了。` : ''}守軍一個都沒少。${r.joined ? `${r.joined}在宴會上決定留下，正在內院等你安排。` : ''}</p><p class="rumor">${r.news}</p>${r.loot.length ? `<p>守軍從城外撿回「${r.loot.map(k => LT.LOOT[k].n).join('」「')}」，已經替你換上。</p>` : ''}${news}${r.did}${helped}${hurtText()}${nx ? `<p><b>${can ? `金幣夠了，可以蓋「${nx.n}」。` : `距離「${nx.n}」還差 ${X.stagePrice(S.stage + 1) - S.gold} 金。`}</b></p>` : ''}<button class="pri">回到城堡</button>`); };
hooks.over = () => { play('defeat'); hooks.alert('主塔被攻破'); setTimeout(() => dialog(`<h1>主塔被攻破了</h1><p>撐到第 ${S.wave + 1} 波。可以回到這一波開戰前，調整守軍再試一次。${D.hoard() ? `地窖裡還藏著 ${D.hoard()} 金。` : ''}</p><button id="retry" class="pri">回到開戰前</button><button id="reset">重新開始</button>`), 1200); };
const tourB = `<button data-tour>${icon('keep')} ${GRAND ? '回到原本的遊戲（從木寨蓋起）' : '去新的大城堡'}</button>`;
const helpT = `<h1>築城 · ${miniature ? '烽火王國' : '經典版'}</h1><p>獸人從北方來，王國的城一座接一座熄了燈。${GRAND ? '河灣上這座雙層大城堡還亮著：外圈木牆、草院、石造主堡和大廳都有守軍。外圈失守就退回主堡，主塔被攻破才算輸。' : '你的木寨裡只有一圈木柵和六個人，卻是這條路上最後亮著的地方。守住每一波，把賺來的錢蓋成真正的城堡，讓逃出來的人有地方可去。'}</p><p><b>城誌</b>　白天按左上城名改旗、查名冊、任命隊長。每個人會記下最近三次守城經歷。金色腰帶代表隊長。</p><p><b>敵軍</b>　白天在「軍情・專長」按「獸人 ⇄」可切換成人類，保留進度。</p><p><b>白天</b>　按「守軍」雇人，再把人拖到你要的位置，城牆、塔頂、城門上都可以。守軍升到老兵或守過 3 波，點他就能晉階成長弓手、武裝侍從等兵種，再往上是騎士、戟兵、神射手。${GRAND ? '' : '點「藍圖」看下一座城的樣子。'}${touchy ? '單指拖曳移動，雙指縮放旋轉。' : '拖曳移動，右鍵旋轉，滾輪縮放。'}</p><p><b>基地</b>　到內院選地蓋房。從兩格擴建到六格，升級不占新地。可拆除改建，退回各級原價總和的一半。${GRAND ? '' : '穀倉、木材坊和石料坊會在城外開闢產區。'}</p><p><b>倖存者</b>　每隔一天有人逃到城門口，三個裡面收一個。戰士直接加入守軍，手藝人會住進內院幹活，每種都幫得上忙。</p><p><b>箭雨</b>　戰鬥時點城外的敵人，全城弓弩手一起朝那裡拋射。按 R 或右下角的「箭雨」會自己挑最密的地方。之後要等一會兒才能再放。</p>${GRAND ? '' : '<p><b>護城河</b>　敵人涉水會變慢，正是放箭的時候。橋上走得快。</p>'}<p><b>糧食</b>　糧食養得起多少人，就能帶多少守軍。升級城堡、蓋民居，或讓穀倉留糧不賣，都能多養幾個人。</p><p><b>戰利品</b>　每三波有一位敵將。打倒他會掉下有名字的武器或盔甲，英雄走過去就換上。</p><p><b>主塔</b>　外牆破了還沒輸，主塔被攻破才算輸。石門起按「主塔」強化塔身、守軍的攻擊、體力和出手速度，每升一階多開一級；「房間」每層二選一，選定後本局不能換。</p><p><b>戰鬥</b>　鏡頭照樣能拖曳、旋轉和縮放${touchy ? '' : '，也能用 WASD 平移'}。四位英雄會自己迎敵、守梯口、修門和放招。想叫誰去哪裡，就點他本人、名牌或下方的頭像${touchy ? '' : '（也可以按 1 到 4）'}，再點地方：他會先走過去，到了就守在那裡，怎麼打由他自己決定。按「自由行動」他就不再守著。點警示標記會派最近的英雄去處理。${touchy ? '很快點兩下頭像，' : '按 F 或很快點兩下頭像，'}鏡頭會移到他身上。</p><p><b>英雄成長</b>　打倒敵人、修門、救人都會讓那位英雄升級。白天按「英雄」，替每個人分配屬性、選專長、買盔甲和換武器。</p><p><b>守軍</b>　照你擺的位置守著，也會自己分工守梯口、丟石頭、修門和操作器具。守軍不會死：有人倒下，等附近沒有敵人，同伴會把他拖回帳篷包紮，歇一下就能再上場。先清掉旁邊的敵人，他就更快回來。沒救到的人天亮也會歸隊。英雄站上去就由英雄接手，而且做得比他們快。外牆和城門破了，戰鬥還會繼續：敵人會圍攻主塔，守軍和英雄還能在塔前擋住他們，塔門被攻破才算輸。</p>`;
$('#codex').innerHTML = icon('book') + '<span>圖鑑</span>'; $('#help').innerHTML = icon('help'); $('#codex').onclick = () => { unlock(); if (G.day && !cine && !blue && !tour) openCodex(); }; $('#help').onclick = () => dialog(tourB + controls(icon) + mixer(icon) + helpT + (G.day ? `<button id="styleSwap">${icon('eye')} 切換至${miniature ? '經典版' : '烽火王國'}</button>` : '') + '<button class="pri">知道了</button><button id="reset">重新開始</button>'); $('#dlg').addEventListener('click', e => {
  if (e.target.closest('[data-tour]')) { X.save(); location.search = GRAND ? 'old=1' : ''; return; }
  if (!G.day || !e.target.closest('#styleSwap')) return;
  X.save();
  const url = new URL(location.href);
  url.searchParams.set('classic',miniature ? '1' : '0');
  location.assign(url);
},true);
const sb = () => { $('#snd').innerHTML = icon(snd.on ? 'snd' : 'mute'); $('#snd').title = snd.on ? '聲音：開' : '聲音：關'; }; $('#snd').onclick = () => { unlock(); toggle(); sb(); }; sb(); setupMixer($('#dlg'));
// 按鈕的聲音。買東西、開戰這些有自己聲音的按鈕也會有一聲輕輕的喀。按不下去又是因為錢不夠時，換成悶悶的一聲
addEventListener('click', e => { if (e.target.closest?.('button')) play('click'); });
addEventListener('pointerdown', e => { const b = document.elementFromPoint(e.clientX, e.clientY)?.closest('button:disabled'); if (b && (Number(b.querySelector('.g')?.textContent) > S.gold || b.textContent.includes('還差'))) { unlock(); play('poor'); } }, true);

// ---- 主迴圈 ----
let lodge = [], lodgeKey; const lodgers = () => { const k = Object.values(S.rooms).join(); if (k !== lodgeKey) { lodgeKey = k; lodge = keepFolk(S.rooms); } return lodge; };
const v3 = V(0, 0, 0); const proj = (x, y, z) => { bend(v3.set(x, y, z)).project(cam); return v3.z > 1 ? null : [(v3.x + 1) / 2 * innerWidth, (1 - v3.y) / 2 * innerHeight]; };
const lightSiege = miniature && siegeLight(scene,sky,sun,R);
const foeBounds = new T.Sphere();
const HOT = new T.Color(4, 5, 5), INNER = new T.Color(.6, 14, 34); let night = 0; function frame(dt, sim = true) {
  const paused = $('#dlg').style.display === 'flex'; if (sim && !paused && !cine) { const n = max(1, Math.ceil(dt * 27)), s = dt / n; /* 平均分，不要多算零碎的一小步 */ for (let i = 0; i < n; i++) { X.step(s); if (horde) horde.step(s); } }
  if (!paused && !cine) { siege.tick(); if (sim && !G.day) steps(G.foes, cam.position, sideOf); }
  chase(); if (tour) to.a += dt * .16; keyCam(dt); camera(dt); if (G.heroHurt) { G.heroHurt = 0; shakeT = .5; const h = $('#hurt'); h.style.opacity = 1; setTimeout(() => h.style.opacity = 0, 120); }
  night += ((G.day ? 0 : max(0,1-(G.endT || 0)*.65)) - night) * min(1, dt * .8); const sx = G.day ? min(48, max(0, Math.round(C.x / 12) * 12)) : 0, sz = G.day && sx ? 9 - Math.round(sx / 12) * 8 : 9; sun.target.position.set(sx, 0, sz); sun.position.set(sx - 46 - night * 12, 74 - night * 16, sz + 46); sun.color.setRGB(1, .9 - night * .08, .74 - night * .16); sky.intensity = 2.1;
  if (lightSiege) lightSiege(dt,night,C.d*fit(),S.stage,LAY.spawnZ,!!inner || cut!==false);
  if (GRAND) grandLight(scene, sky, sun, R, night, C.d * fit()); fade(dt); updateGate(gate, G, G.t, S.men); drawGear(); crowd.lite = far() > 62 || effort().lite; crowd.plain(far() > (effort().lite ? 45 : 70)); settle(scene); crowd.eye = cam.position; crowd.peek = cut !== false; crowd.view = sight.setFromProjectionMatrix(sightM.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); crowd.zoom = Math.tan(cam.fov * Math.PI / 360); crowd.begin(); drawRack(crowd); drawSettlers(crowd, !cine && !blue, G.day && cut !== 'keep'); /* 拉遠就省掉護肘、護膝這些小件 */ if (cine) cineTick(dt); scarTick(dt); vill.draw(dt, crowd, G.day && !cine && !blue, fx, !G.day && !cine && !blue ? G.t-G.t0 : -1); foeCamp.draw(dt, crowd, !cine && !blue && cut === false);
  for (const g of engs) aimEngine(g.head, g.e); if (!cine && !blue) { for (const m of S.men) if (shown(m, cut)) { crowd.person(m, X.isCaptain(m)); if (m.zone === 'in' && G.day && cut === false) crowd.xray(m, INNER); if (m.rock) held(m); } war.hero(crowd, h => cut === false || cut !== 'keep' && shown(h, cut)); for (const g of lodgers()) if (shown(g, cut)) { g.t += dt; pose(g); crowd.person(g); } } if (!cine && !blue && (glass > 0 || cut !== false)) for (const o of G.warders) if (shown(o, cut)) { pose(o); crowd.person(o); if (o.rock) held(o); } if (!cine && !blue && cut !== 'keep') for (const o of G.porters) if (!o.gone && shown(o, cut)) { pose(o); crowd.person(o); } if (!cine && !blue && cut !== 'keep') for (const o of [...G.towners, ...G.watch, ...G.masons, ...G.bowmen]) if (!o.gone && shown(o, cut)) { pose(o); crowd.person(o); if (o.rock) held(o); if (o.load) { const j = o.j, c = Math.cos(o.yaw), q = Math.sin(o.yaw); for (let i = 0; i < 5; i++) crowd.arrow((j[21] + j[24]) / 2 + c * .7, (j[22] + j[25]) / 2 + (i % 3) * .08, (j[23] + j[26]) / 2 - q * .7 + (i >> 1) * .07, c, .04 * (i - 2), -q, 1.7); } } for (const m of G.bodies) crowd.person(m); for (const m of G.aides) crowd.person(m);
  for (const f of G.foes) if (f.y > -3) {
    // 保留鏡頭邊界的長兵器、投影與城門透視。只略過畫面外的繪製，照常模擬。
    if (G.foes.length>40 && f.zone==='field' && f.z>3 && !f.team && !f.rag &&
        !sight.intersectsSphere(foeBounds.set(bend(foeBounds.center.set(f.x,f.y+1.5,f.z)),8*(f.size||1)))) continue;
    crowd.person(f); if (!f.dead && f.z < .5 && !(glass > .5 && W.inHall(f))) crowd.xray(f, Math.abs(f.x) < 2.3 && f.z < 1 ? HOT : undefined); }
  if (!blue) for (const f of G.gibs) if (f.y > -3) crowd.person(f); drawDead(crowd, dt, cut, !!blue);
for (const a of G.arrows) { const f = flight(a), d = hypot(f[0] - cam.position.x, f[1] - cam.position.y, f[2] - cam.position.z) * crowd.zoom; crowd.arrow(...f, a.big ? 2.8 : min(1.65, max(1, d / 30)), a.by.mine && !a.pierce && using('smithy', 'arrow') ? STEEL : undefined, a.pierce || a.big ? 1 : 0, a.big ? 1 : min(2.7, max(1, d / 14))); } /* 遠看稍微放大才看得到 */ for (const a of G.stuck) crowd.arrow(a.x + a.dx * .15, a.y + a.dy * .15, a.z + a.dz * .15, a.dx, a.dy, a.dz, a.big ? 2.1 : 1, undefined, a.bolt || a.big ? 1 : 0);
  if (!cine && !blue) drawTrail([...G.heroes.map(h => [h, .8, AR.rank(armOf(h)) > 2 ? GLOW.gold : GLOW.me]), ...S.men.map(m => [m, .3, GLOW.our]), ...G.foes.map(f => [f, .22, GLOW.foe])]);
  for (const p of G.props) crowd.prop(p); drawBits(crowd, dt, far()); crowd.end(); war.draw(dt); markMen();
  for (let i = floats.length - 1; i >= 0; i--) { const f = floats[i]; f.t += dt; if (f.t > 1.15) { f.e.remove(); floats.splice(i, 1); continue; } const p = proj(f.x, f.y + f.t * 1.3, f.z); if (p) f.e.style.transform = `translate(${p[0]}px,${p[1]}px) translateX(-50%)`; f.e.style.opacity = min(1, (1.15 - f.t) * 3); }
  if (G.day && cut === false && !blue && !cine) for (const e of pins.values()) if (e.style.display !== 'none') { const q = e.p, p = proj(q.x, q.y + (e.className.includes('on') ? 3 : 1.1), q.z); if (p) e.style.transform = `translate(${p[0]}px,${p[1]}px)`; }
  if (horde) horde.draw(dt); (GRAND ? drift : flow)(G.day ? performance.now() / 1000 : G.t); if (effort().every && ++tick % effort().every === 1) R.shadowMap.needsUpdate = true; /* 陰影要把整座城重畫一次，隔一格更新就好 */ R.render(scene, cam);
}
/** 畫面上的一點落在地面的哪裡，城外也算。 */
const gray = new T.Raycaster(), gndc = new T.Vector2(), gv = new T.Vector3();
function ground(x, y) { gndc.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2); gray.setFromCamera(gndc, cam); const o = gray.ray.origin, d = gray.ray.direction; if (d.y > -.02) return null; let t = o.y / -d.y; for (let i = 0; i < 8; i++) { straighten(gv.copy(o).addScaledVector(d, t)); t += gv.y / -d.y; } return { x: gv.x, y: 0, z: gv.z }; }
let horde = null; const war = makeWar({ scene, to, touchy, proj, unlock, ground, pick: (x, y) => { const h = G.sel || G.hero, at = where(h); return scan(x, y, floors, f => at ? f[0] < h.y + 1 && (f[1] === 'in' ? true : f[1] === 'yard') : f[1] !== 'in' && f[2] !== 'hT' && (f[2][0] !== 'k' || S.stage > 2)); } }); start(); X.load(); rebuild(); Object.assign(to, VIEW.day()); Object.assign(C, to); panel(); hud(); setInterval(hud, 200); let last = performance.now(), spent = 0; const loop = n => { const dt = max(0, min(.1, (n - last) / 1000)); /* 第一格的時間可能比載入完成還早 */ last = n; if (!window.FORT.hold) { sampleFPS(n, spent); /* 換解析度會清空畫布，要在畫之前 */ const t0 = performance.now(); frame(dt); spent = performance.now() - t0; } requestAnimationFrame(loop); };
// 給 tools/check.js 用
window.FORT = { R, scene, proj, cam, IN, X, S, G, to, frame, vill, inp, get pv() { return pv; }, get front() { return castle.front; }, get glass() { return glass; }, get cut() { return cut; }, get inner() { return inner; }, get castle() { return castle; }, get cine() { return cine; }, view: o => { Object.assign(to, o); Object.assign(C, o); } }; requestAnimationFrame(loop); setTimeout(() => warm(mats, scene, cam, R), 400);
let first = true; try { first = !localStorage.getItem(GRAND ? 'castle3Seen' : 'castle2Seen'); localStorage.setItem(GRAND ? 'castle3Seen' : 'castle2Seen', '1'); } catch (_) { } if (asked()) { horde = startHorde({ scene, cam, rebuild, unlock, view: () => { war.begin(); Object.assign(to, { x: 0, y: 2, z: 20, d: 128, a: .42, e: .5 }); Object.assign(C, to); panel(); hud(); } }); window.FORT.horde = horde; } else if (!GRAND && new URLSearchParams(location.search).has('castle')) { X.showcase(); rebuild(); panel(); hud(); Object.assign(to, outView(), { x: 0, z: -8, d: 165, a: .55, e: .55 }); Object.assign(C, to); } else if (first) dialog(helpT + `<button class="pri">${GRAND ? '看看我的城堡' : '守住木寨'}</button>` + tourB); else asks();
