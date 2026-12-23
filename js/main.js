// 畫面、鏡頭、輸入與介面。規則都在 game.js。
import * as T from '../lib/three.module.min.js';
import { materials } from './tex.js';
import { buildCastle, buildGate, updateGate, buildTerrain, ladder, Batch, ground } from './castle.js';
import { Crowd } from './people.js';
import { pose, hitActor, PART_NAME } from './pose.js';
import { LAY, POSTS, postY } from './layout.js';
import * as X from './game.js';
import { play, unlock, music, toggle, snd } from './sfx.js';
const { S, G, hooks } = X, $ = q => document.querySelector(q), { sin, cos, min, max, hypot, PI } = Math, V = (x, y, z) => new T.Vector3(x, y, z);

const R = new T.WebGLRenderer({ canvas: $('#c'), antialias: true, powerPreference: 'high-performance' }), touchy = matchMedia('(pointer:coarse)').matches;
R.setPixelRatio(min(devicePixelRatio, touchy ? 1.75 : 2)); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.12;
const scene = new T.Scene(), cam = new T.PerspectiveCamera(24, 1, 5, 420), mats = materials(); scene.background = new T.Color(0xb7c6c4); scene.fog = new T.Fog(0xb7c6c4, 150, 330);
const sky = new T.HemisphereLight(0xcfe0f2, 0x9a8a66, 2.1), sun = new T.DirectionalLight(0xffe7bf, 2.9); sun.castShadow = true; sun.shadow.mapSize.set(touchy ? 2048 : 4096, touchy ? 2048 : 4096); sun.shadow.normalBias = .06; sun.shadow.bias = -.0004; Object.assign(sun.shadow.camera, { left: -52, right: 52, top: 48, bottom: -48, near: 10, far: 190 }); scene.add(sky, sun, sun.target); sun.target.position.set(0, 0, 9);
const terr = buildTerrain(mats); scene.add(terr); const gate = buildGate(mats); scene.add(gate.g); const crowd = new Crowd(scene);
let castle = null, cut = false; function rebuild() { if (castle) { scene.remove(castle); castle.traverse(o => o.geometry && o.geometry.dispose()); } castle = buildCastle(mats, S.up, cut); scene.add(castle); }

// ---- 攻城器具：梯子、木板、攻城槌、石塊 ----
const gearGeo = (() => { const mk = f => { const B = new Batch(); f(B); return B; }; return { ram: mk(B => { for (const s of [-1, 1]) { B.beam('log', V(s * 1.15, .5, -2.1), V(s * 1.15, .5, 2.1), .11); for (const z of [-1.9, 1.9]) { B.beam('log', V(s * 1.15, .5, z), V(s * 1.15, 2.2, z), .09); B.geo('wood', new T.CylinderGeometry(.5, .5, .16, 14).rotateZ(PI / 2).translate(s * 1.32, .5, z)); } B.box('dark', s * .72, 2.42, 0, 1.75, .1, 4.9, 0, 0, -s * .62); B.box('canvas', s * .74, 2.5, 0, 1.72, .05, 4.7, 0, 0, -s * .62); } B.beam('log', V(0, 2.8, -2.3), V(0, 2.8, 2.3), .08); }), log: mk(B => { B.beam('log', V(0, 1.45, -3.1), V(0, 1.45, 1.9), .27, 10); B.beam('iron', V(0, 1.45, -3.5), V(0, 1.45, -2.9), .3, 10); for (const z of [-1.4, 1.2]) for (const s of [-1, 1]) B.beam('dark', V(0, 1.45, z), V(s * .5, 2.5, z), .025, 4); }), plank: mk(B => { for (let i = 0; i < 4; i++) B.box('wood', -.68 + i * .45, 0, 0, .41, .1, 9.8, 0, 0, 0); for (const z of [-3.5, 0, 3.5]) B.box('dark', 0, .1, z, 1.8, .07, .2); }) };
})();
const gear = new Map(); let seen; function thing(key, make) { let o = gear.get(key); if (!o) { o = make(); o.traverse(m => m.isMesh && (m.renderOrder = 0)); gear.set(key, o); scene.add(o); } seen.add(key); return o; }
const ladMesh = len => { const B = new Batch(); ladder(B, V(0, 0, 0), V(0, len, 0), .38); return B.build(mats); };
const rockG = new T.DodecahedronGeometry(1, 0), rockM = new T.MeshStandardMaterial({ color: 0x8b8374, roughness: 1, flatShading: true });
function drawGear() {
  seen = new Set();
  for (const t of G.teams) if (t.kind === 'ram') { const o = thing(t, () => { const g = new T.Group(); g.add(gearGeo.ram.build(mats)); g.log = gearGeo.log.build(mats); g.add(g.log); return g; }); o.position.set(t.x, .05, t.z); o.log.position.z = t.swing < .75 ? t.swing * 1.1 : .82 - (t.swing - .75) * 6.2; }
    else if (!t.lad) { const o = thing(t, () => ladMesh(7)); o.rotation.x = -PI / 2; o.position.set(t.x, t.st === 'plank' ? .5 : 2.05, t.z + 3.5); }
  for (const l of G.ladders) { const o = thing(l, () => ladMesh(l.len)), th = Math.atan2(l.tz - LAY.ladderFoot, l.h), k = max(0, min(1, l.up)), e = l.gone ? k * k : k; o.position.set(l.x, .05, LAY.ladderFoot); o.rotation.x = 1.5 + (th - 1.5) * e; }
  for (const p of G.planks) { const o = thing(p, () => gearGeo.plank.build(mats)); o.position.set(p.x, .0, 6 + (1 - p.k) * 8.5); }
  for (const s of G.stones) { const o = thing(s, () => { const m = new T.Mesh(rockG, rockM); m.castShadow = true; m.scale.setScalar(s.r); return m; }); o.position.set(s.x, s.y, s.z); if (!s.done) o.rotation.x += .1; }
  for (const [k, o] of gear) if (!seen.has(k)) { scene.remove(o); o.traverse(m => m.geometry && m.geometry !== rockG && m.geometry.dispose()); gear.delete(k); }
}

// ---- 粒子與飄字 ----
const bits = [], col = h => new T.Color(h), PC = { blood: [col(0x7d1712), col(0x5c0f0c)], chip: [col(0xb9a27c), col(0x8f8063)], chips: [col(0x7a5634), col(0x4a3220)], dust: [col(0xa8987a), col(0x94866a)], splash: [col(0xbfd8d6), col(0x8fb5b2)] };
hooks.fx = (k, x, y, z, dx = 0, dz = 0) => { const n = { blood: 7, chip: 4, chips: 26, dust: 6, splash: 12 }[k]; for (let i = 0; i < n && bits.length < 500; i++) { const s = k === 'chips' ? 5 : k === 'dust' ? 1.2 : 2.4; bits.push({ x, y, z, vx: (Math.random() - .5) * s + dx * 2, vy: Math.random() * s * (k === 'dust' ? .5 : 1), vz: (Math.random() - .5) * s + dz * 2, r: (k === 'dust' ? .16 : k === 'chips' ? .13 : .055) * (.6 + Math.random()), t: k === 'dust' ? .5 : .9, c: PC[k][i % 2] }); } };
const floats = []; hooks.say = (o, text, cls = '') => { const e = document.createElement('div'); e.className = 'fl ' + cls; e.textContent = text; $('#pins').append(e); floats.push({ e, x: o.x, y: (o.y || 0) + 2.9, z: o.z, t: 0 }); if (floats.length > 26) floats.shift().e.remove(); };
hooks.sfx = k => play(k); let alT; hooks.alert = t => { const a = $('#al'); a.textContent = t; a.style.opacity = 1; clearTimeout(alT); alT = setTimeout(() => a.style.opacity = 0, 2600); };

// ---- 鏡頭 ----
const VIEW = { day: { x: 1, y: 3, z: -5, d: 88, a: .72, e: .66 }, war: { x: 0, y: 3, z: 17, d: 112, a: .66, e: .74 } }, C = { ...VIEW.day }, to = { ...VIEW.day }; let shakeT = 0;
const fit = () => max(1, 1.5 / cam.aspect) ** .8;
function camera(dt) { const k = 1 - Math.exp(-dt * 7); for (const q in C) C[q] += (to[q] - C[q]) * k; const d = C.d * fit(), s = shakeT > 0 ? (shakeT -= dt, shakeT * .5) : 0; cam.position.set(C.x + sin(C.a) * cos(C.e) * d, C.y + sin(C.e) * d + (Math.random() - .5) * s, C.z + cos(C.a) * cos(C.e) * d); cam.lookAt(C.x, C.y, C.z); cam.updateMatrixWorld(); }
const clampCam = () => { to.d = min(130, max(24, to.d)); to.e = min(1.35, max(.32, to.e)); to.x = min(34, max(-34, to.x)); to.z = min(56, max(-34, to.z)); };
const pan = (dx, dy) => { const k = to.d * fit() * .00085; to.x -= (cos(to.a) * dx + sin(to.a) * dy / sin(to.e)) * k; to.z -= (-sin(to.a) * dx + cos(to.a) * dy / sin(to.e)) * k; clampCam(); };
function resize() { const w = innerWidth, h = innerHeight; R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); } addEventListener('resize', resize); resize();

// ---- 瞄準：準星下的部位就是目標，再把整箭先飛一次確認會打到什麼 ----
const ray = new T.Raycaster(), ptr = { x: innerWidth / 2, y: innerHeight / 2, on: false }, ndc = new T.Vector2(); let shot = null;
function target() {
  ndc.set(ptr.x / innerWidth * 2 - 1, 1 - ptr.y / innerHeight * 2); ray.setFromCamera(ndc, cam); const o = ray.ray.origin, d = ray.ray.direction, L = 300, px = 2 * hypot(o.x - C.x, o.y, o.z - C.z) * Math.tan(cam.fov * PI / 360) / innerHeight, pad = px * (ptr.touch ? 20 : 9); let b = null, f0 = null;
  for (const f of G.foes) if (!f.dead) { const sh = f.shield; f.shield = 0; const h = hitActor(f, o.x, o.y, o.z, o.x + d.x * L, o.y + d.y * L, o.z + d.z * L, pad); f.shield = sh; if (h && (!b || h.d < b.d)) { b = h; f0 = f; } }
  if (f0) return { f: f0, part: b.part }; const t = (o.y - .05) / -d.y; return { x: o.x + d.x * t, y: 0, z: o.z + d.z * t };
}
function aimTick() {
  const r = $('#ret'), h = G.hero; if (G.day || G.over || !ptr.on || $('#dlg').style.display === 'flex') { r.style.display = 'none'; shot = null; h.aiming = 0; return; }
  const t = target(), a = X.heroAim(t, h.charging ? max(.15, h.draw) : 1), see = X.foresee(a); shot = a; h.aiming = 1; h.yaw += (((a.yaw - h.yaw) % (2 * PI) + 3 * PI) % (2 * PI) - PI) * .35; h.pitch += (a.pitch - h.pitch) * .35;
  const txt = h.down > 0 ? '倒地中' : see.k === 'foe' ? `${see.f.n}・${PART_NAME[see.part]}` : see.k === 'ram' ? '攻城槌頂棚' : see.k === 'wall' ? '被城牆擋住' : t.f ? (h.charging && h.draw < 1 ? '拉滿再放' : '射不到') : '';
  r.style.display = 'block'; r.style.transform = `translate(${ptr.x}px,${ptr.y}px)`; r.lastElementChild.textContent = txt; $('#arc').style.strokeDashoffset = 138 * (1 - h.draw); $('#dot').setAttribute('fill', see.k === 'foe' ? (see.part === 'head' ? '#ff6a3c' : see.part === 'shield' ? '#aab' : '#ffd97a') : '#fff');
}

// ---- 輸入：電腦左鍵射箭、右鍵轉鏡頭；手機單指射箭、雙指移動縮放 ----
const cv = $('#c'), P = new Map(); let g2 = null, moved = 0; const LIFT = 64;
const setPtr = e => { ptr.touch = e.pointerType === 'touch'; ptr.x = e.clientX; ptr.y = e.clientY - (ptr.touch && !G.day ? LIFT : 0); ptr.on = true; };
cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('pointerdown', e => { unlock(); cv.setPointerCapture(e.pointerId); P.set(e.pointerId, { x: e.clientX, y: e.clientY, b: e.button }); moved = 0; setPtr(e); if (P.size === 2) { G.hero.charging = false; G.hero.draw = 0; g2 = null; } else if (!G.day && e.button === 0 && G.hero.cool <= .2 && !(G.hero.down > 0)) { G.hero.charging = true; G.hero.hold = 0; } });
cv.addEventListener('pointermove', e => { const p = P.get(e.pointerId); if (!p) { if (e.pointerType !== 'touch') setPtr(e); return; } const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
  if (P.size >= 2) { const [a, b] = [...P.values()], n = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: hypot(a.x - b.x, a.y - b.y), r: Math.atan2(b.y - a.y, b.x - a.x) }; if (g2) { pan(n.x - g2.x, n.y - g2.y); to.d *= g2.d / max(20, n.d); let q = n.r - g2.r; if (Math.abs(q) < 1) to.a += q; clampCam(); } g2 = n; return; }
  if (p.b === 2) { to.a -= dx * .006; to.e += dy * .005; clampCam(); } else if (p.b === 1 || (G.day && !e.shiftKey)) pan(dx, dy); setPtr(e); });
const up = e => { const p = P.get(e.pointerId); if (!p) return; const n = P.size; P.delete(e.pointerId); g2 = null; if (e.type === 'pointercancel') { G.hero.charging = false; G.hero.draw = 0; return; } if (n > 1) return; if (!G.day && p.b === 0) { if (G.hero.charging) { aimTick(); if (shot) X.heroRelease(X.heroAim(target(), max(.15, G.hero.draw))); } if (ptr.touch) ptr.on = false; } else if (G.day && moved < 8 && p.b === 0) tap(e); };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('wheel', e => { e.preventDefault(); to.d *= 1 + Math.sign(e.deltaY) * .09; clampCam(); }, { passive: false });
const keys = {}; addEventListener('keydown', e => { if (e.repeat) return; keys[e.code] = 1; if (G.day) return; ({ Digit1: X.toggleBridge, Digit2: X.togglePort, Digit3: X.dropStones })[e.code]?.(); }); addEventListener('keyup', e => keys[e.code] = 0); addEventListener('blur', () => { for (const k in keys) keys[k] = 0; });
function keyCam(dt) { const v = 620 * dt; const x = (keys.KeyD || 0) - (keys.KeyA || 0), y = (keys.KeyS || 0) - (keys.KeyW || 0); if (x || y) pan(-x * v, -y * v); if (keys.KeyQ) to.a += dt * 1.2; if (keys.KeyE) to.a -= dt * 1.2; }

// ---- 介面 ----
let sel = null, tab = null, speed = 1; const pins = new Map();
const near = (x, z) => { if (Math.abs(x) < 12 && z > -10 && z < 1.5) return ['murder', 'port', 'door', 'bow']; if (z > 1.5 && z < 11) return ['water']; const s = x < 0 ? 'L' : 'R'; if (Math.abs(x) > 10 && z > -8 && z < 1.5) return ['wall' + s, 'tower' + s]; if (z < -8 && z > -33 && Math.abs(x) < 24) return ['barracks']; return null; };
function tap(e) { ndc.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(ndc, cam); const h = ray.intersectObjects([castle, terr], true)[0]; const l = h && near(h.point.x, h.point.z); if (l) { sel = null; tab = l; } else { sel = null; tab = null; } panel(); }
function panel() {
  const p = $('#pan'); if (!G.day || (!sel && !tab)) { p.style.display = 'none'; pinsUp(); return; } p.style.display = 'block'; let h = '<button class="x" aria-label="關閉">✕</button>'; p.className = tab === 'all' ? '' : 'fit';
  if (sel) {
    const m = S.men.find(m => m.post === sel.id); if (m) { const k = X.KIND[m.kind]; h += `<h2>${m.name}</h2><p>${X.RANK[X.rank(m)]}${k.n}</p><p>擊倒 ${m.kills} 人${m.kind !== 'sword' && m.shots ? `，${m.shots} 箭命中 ${Math.round(m.hits / m.shots * 100)}%` : ''}</p><p style="font-size:13px;color:#5d4a35">擊倒 5 人升老兵，15 人升精銳，會更準更穩。</p><button data-fire="1">遣散，退回 ${k.cost >> 1} 金</button>`; }
    else { h += `<h2>雇用守軍</h2>`; for (const k of sel.kind === 'sword' ? ['sword'] : ['archer', 'xbow']) { const q = X.KIND[k]; h += `<div class="it"><b>${q.n}</b><p>${q.d}</p><button data-hire="${k}" ${S.gold < q.cost ? 'disabled' : ''}>${q.cost} 金</button></div>`; } }
  } else { h += `<h2>${tab === 'all' ? '建造與強化' : '強化這裡'}</h2>`; for (const k of tab === 'all' ? Object.keys(X.UP) : tab) { const u = X.UP[k], l = S.up[k], full = l >= u.max, lock = u.req && !S.up[u.req]; h += `<div class="it"><b>${u.n} <small>${u.max > 1 ? l + '/' + u.max : ''}</small></b><p>${lock ? '需要先蓋' + X.UP[u.req].n + '。' : u.d}</p><button data-buy="${k}" ${full || lock || S.gold < u.cost[l] ? 'disabled' : ''}>${full ? '完成' : u.cost[l] + ' 金'}</button></div>`; } }
  p.innerHTML = h; pinsUp();
}
$('#pan').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset; if (d.hire) { if (X.hire(d.hire, sel.id)) { play('coin'); sel = null; } } else if (d.buy) { X.buy(d.buy); } else if (d.fire) { X.dismiss(S.men.find(m => m.post === sel.id)); sel = null; } else { sel = tab = null; } panel(); hud(); });
hooks.rebuild = () => { play('build'); rebuild(); };
function pinsUp() { for (const p of POSTS) { let e = pins.get(p.id); const show = G.day && !cut && X.postOpen(p); if (!show) { if (e) e.style.display = 'none'; continue; } if (!e) { e = document.createElement('button'); e.onclick = () => { unlock(); sel = p; tab = null; panel(); }; $('#pins').append(e); pins.set(p.id, e); } const m = S.men.find(m => m.post === p.id); e.style.display = ''; e.className = 'pin' + (m ? ' on' : '') + (sel === p ? ' sel' : ''); e.textContent = m ? '' : p.kind === 'sword' ? '⚔' : '➶'; e.setAttribute('aria-label', m ? `${m.name}，${X.KIND[m.kind].n}` : p.kind === 'sword' ? '雇用步兵站位' : '雇用弓弩手站位'); e.p = p; } }
const btn = (id, t, c = '', dis = false) => `<button id="${id}" class="${c}" ${dis ? 'disabled' : ''}>${t}</button>`, bar = (n, v, c) => `<span class="bar">${n}<i style="--v:${max(0, min(100, v)) | 0}%;--c:${c}"></i></span>`;
let hudKey = '', botKey = ''; function hud() {
  const t = `<b>第 ${S.wave + 1} 波</b><span>金 ${S.gold}</span><span>守軍 ${S.men.length}</span>` + (G.day ? '' : `<span>敵 ${G.foes.filter(f => !f.dead).length + G.spawn.reduce((a, s) => a + (s.team ? 4 : 1), 0)}</span>` + bar('閘門', G.portHp / X.maxPort() * 100, '#77797c') + bar('城門', G.doorHp / X.maxDoor() * 100, '#8a5a2c') + bar('城旗', G.flag, '#27477c') + bar('你', G.hero.hp, '#3f7a3c')); if (t !== hudKey) $('#top').innerHTML = hudKey = t;
  const b = G.day ? btn('all', '建造') + btn('cut', cut ? '合上城堡' : '剖面') + btn('go', '敵襲，開戰', 'pri') : btn('br', G.bridgeWant ? '放下吊橋' : '拉起吊橋') + btn('po', G.portWant ? '升起閘門' : '落下閘門', '', G.portHp <= 0) + (S.up.murder ? btn('mu', G.murderCd > 0 ? `落石 ${Math.ceil(G.murderCd)}` : '落石', '', G.murderCd > 0) : '') + btn('sp', speed + ' 倍速'); if (b !== botKey) { $('#bot').innerHTML = botKey = b; }
  $('#tip').textContent = G.day ? (cut ? '拖曳移動，右鍵或雙指旋轉，滾輪或雙指縮放。' : '下一波：' + X.waveOf(S.wave).tip) : ''; $('#tip').style.display = G.day ? '' : 'none';
}
$('#bot').addEventListener('click', e => { unlock(); const id = e.target.id; if (id === 'all') { sel = null; tab = tab === 'all' ? null : 'all'; panel(); } if (id === 'cut') { cut = !cut; sel = tab = null; Object.assign(to, cut ? { x: 1, z: -4, d: 47, a: .72, e: .72 } : VIEW.day); rebuild(); panel(); } if (id === 'go') war(); if (id === 'br') X.toggleBridge(); if (id === 'po') X.togglePort(); if (id === 'mu') X.dropStones(); if (id === 'sp') speed = speed === 1 ? 2 : 1; hud(); });
function war() { if (cut) { cut = false; rebuild(); } sel = tab = null; X.startWave(); panel(); Object.assign(to, VIEW.war); ptr.on = false; music('war'); hooks.alert(X.waveOf(S.wave).tip); hud(); }
function dialog(h) { const d = $('#dlg'); d.firstElementChild.innerHTML = h; d.style.display = 'flex'; } $('#dlg').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; unlock(); $('#dlg').style.display = 'none'; if (b.id === 'retry') { X.load(); back(); } if (b.id === 'reset') { X.load(true); back(); } });
function back() { cut = false; rebuild(); Object.assign(to, VIEW.day); music('day'); panel(); hud(); }
hooks.dawn = r => { back(); play('coin'); dialog(`<h1>${S.wave === 8 ? '城堡守住了' : `第 ${S.wave} 波守住了`}</h1><p>擊倒 ${r.kills} 人，獎金 ${r.bonus} 金。${r.fallen ? `陣亡 ${r.fallen} 人，站位已空出。` : '守軍全員平安。'}</p>${S.wave === 8 ? '<p>敵軍主力已退。之後的波次會越來越強，可以一直守下去。</p>' : ''}<button class="pri">回到城堡</button>`); };
hooks.over = () => { hooks.alert('城旗倒下'); setTimeout(() => dialog(`<h1>城旗倒下了</h1><p>撐到第 ${S.wave + 1} 波。可以回到這一波開戰前，調整守軍再試一次。</p><button id="retry" class="pri">回到開戰前</button><button id="reset">重新開始</button>`), 1200); };
const helpT = `<h1>築城</h1><p>你站在左邊的城門塔上，親手射箭。白天蓋城、雇兵，敵襲時守住內院的城旗。</p><p><b>射箭</b>　${touchy ? '單指按住拉弓，準星在手指上方，放開射出。雙指移動、縮放、旋轉鏡頭。' : '按住左鍵拉弓，放開射出。右鍵拖曳旋轉，滾輪縮放，WASD 移動鏡頭。'}準星旁的字就是這一箭會打到的部位，會自動算好提前量。</p><p><b>守軍</b>　點城牆上的圓鈕雇人。弓箭手和弩手固定站位，自己找目標、拉弓、瞄準，也會躲箭。</p><p><b>城門</b>　拉起吊橋能擋住敵人，但更多人會改爬雲梯。落下閘門可以壓住底下的人，也能把衝進通道的敵人關在殺人孔下。${touchy ? '' : '快捷鍵 1、2、3。'}</p>`;
$('#help').onclick = () => dialog(helpT + '<button class="pri">知道了</button><button id="reset">重新開始</button>'); const sb = () => $('#snd').textContent = snd.on ? '聲音 開' : '聲音 關'; $('#snd').onclick = () => { unlock(); toggle(); sb(); }; sb();

// ---- 主迴圈 ----
const guests = [[.3 + 1.5 * sin(0), .4 + 1.5, PI], [.3 + 1.5 * sin(2.1), .4 + 1.5 * cos(2.1), -1.04], [.3 + 1.5 * sin(4.2), .4 + 1.5 * cos(4.2), 1.05]].map(([x, z, y], i) => ({ x: -LAY.gate.tx + x, z: LAY.gate.tz + z, y: 0, yaw: y, act: 'sit', mine: 1, kind: 'archer', seed: .21 + i * .27, t: i }));
guests.push({ x: LAY.gate.tx - 1, z: LAY.gate.tz - .6, y: 5.3, yaw: .9, act: 'idle', mine: 1, kind: 'sword', seed: .66, t: 0 }, { x: LAY.gate.tx + .9, z: LAY.gate.tz - .9, y: .16, yaw: .4, act: 'carry', mine: 1, kind: 'archer', seed: .83, t: 0 }, { x: -LAY.gate.tx + .5, z: LAY.gate.tz - 1.2, y: 5.3, yaw: .7, act: 'bow', mine: 1, kind: 'archer', seed: .43, t: 0 });
const v3 = V(0, 0, 0); const proj = (x, y, z) => { v3.set(x, y, z).project(cam); return v3.z > 1 ? null : [(v3.x + 1) / 2 * innerWidth, (1 - v3.y) / 2 * innerHeight]; };
let night = 0; function frame(dt, sim = true) {
  const paused = $('#dlg').style.display === 'flex'; if (sim && !paused) { let q = dt * (G.day ? 1 : speed); if (G.slow > 0) { G.slow -= dt; q *= .3; } while (q > 1e-4) { const s = min(q, 1 / 40); X.step(s); q -= s; } }
  keyCam(dt); camera(dt); aimTick(); if (G.heroHurt) { G.heroHurt = 0; shakeT = .5; const h = $('#hurt'); h.style.opacity = 1; setTimeout(() => h.style.opacity = 0, 120); }
  night += ((G.day ? 0 : 1) - night) * min(1, dt * .8); sun.position.set(-46 - night * 14, 74 - night * 24, 55); sun.color.setRGB(1, .9 - night * .1, .74 - night * .2); sky.intensity = 2.1 - night * .35;
  mats.water.userData.t.value = G.t; updateGate(gate, G, G.t); drawGear(); crowd.begin();
  for (const m of S.men) if (!(cut && POSTS.find(p => p.id === m.post).gate)) crowd.person(m); if (!cut) crowd.person(G.hero); else for (const g of guests) { g.t += dt; pose(g); crowd.person(g); } for (const m of G.bodies) crowd.person(m);
  for (const f of G.foes) if (f.y > -3) { crowd.person(f); if (!f.dead && (f.z < .5 && f.zone !== 'climb')) crowd.xray(f); }
  for (const a of G.arrows) { const l = hypot(a.vx, a.vy, a.vz); crowd.arrow(a.x, a.y, a.z, a.vx / l, a.vy / l, a.vz / l); } for (const a of G.stuck) crowd.arrow(a.x + a.dx * .15, a.y + a.dy * .15, a.z + a.dz * .15, a.dx, a.dy, a.dz);
  for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.t -= dt; b.vy -= 9 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.t < 0) { bits.splice(i, 1); continue; } if (b.y < .04 && b.y > -.5) { b.y = .04; b.vx = b.vz = b.vy = 0; } crowd.bit(b.x, b.y, b.z, b.r * min(1, b.t * 4), b.c); } crowd.end();
  for (let i = floats.length - 1; i >= 0; i--) { const f = floats[i]; f.t += dt; if (f.t > 1.15) { f.e.remove(); floats.splice(i, 1); continue; } const p = proj(f.x, f.y + f.t * 1.3, f.z); if (p) f.e.style.transform = `translate(${p[0]}px,${p[1]}px) translateX(-50%)`; f.e.style.opacity = min(1, (1.15 - f.t) * 3); }
  if (G.day && !cut) for (const e of pins.values()) if (e.style.display !== 'none') { const q = e.p, p = proj(q.x, postY(q, S.up) + (e.className.includes('on') ? 3 : 1.1), q.z); if (p) e.style.transform = `translate(${p[0]}px,${p[1]}px)`; }
  R.render(scene, cam);
}
X.load(); rebuild(); panel(); hud(); setInterval(hud, 200); let last = performance.now(); const loop = n => { const dt = min(.1, (n - last) / 1000); last = n; if (!window.FORT.hold) frame(dt); requestAnimationFrame(loop); };
window.FORT = { X, S, G, C, to, frame, war, target, ptr, R, view: o => { Object.assign(to, o); Object.assign(C, o); } }; requestAnimationFrame(loop);
let first = true; try { first = !localStorage.getItem('fortressSeen'); localStorage.setItem('fortressSeen', '1'); } catch (_) { } if (first) dialog(helpT + '<button class="pri">開始築城</button>');
