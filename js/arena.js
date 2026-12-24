// 城主試玩頁的畫面、鏡頭和操作。規則在 lord.js 和 game.js。
import * as T from '../lib/three.module.min.js';
import { materials } from './tex.js';
import { buildCastle, buildGate, updateGate, buildTerrain, buildWalk, buildBallista, aimBallista } from './castle.js';
import { Crowd } from './people.js';
import { makeGear, fx, drawBits } from './props.js';
import { LAY } from './layout.js';
import * as X from './game.js';
import { MACH, WAVES3, start, inp, can, alarms } from './lord.js';
import { play, unlock, music, toggle, snd } from './sfx.js';
const { S, G, hooks } = X, $ = q => document.querySelector(q), { sin, cos, min, max, hypot, PI, abs } = Math, touchy = matchMedia('(pointer:coarse)').matches;

const R = new T.WebGLRenderer({ canvas: $('#c'), antialias: true, powerPreference: 'high-performance' }); R.setPixelRatio(min(devicePixelRatio, touchy ? 1.5 : 2)); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.12;
const scene = new T.Scene(), cam = new T.PerspectiveCamera(24, 1, 5, 420), mats = materials(); scene.background = new T.Color(0xb7c6c4); scene.fog = new T.Fog(0xb7c6c4, 130, 300);
const sun = new T.DirectionalLight(0xffe3b8, 2.9); sun.castShadow = true; sun.shadow.mapSize.set(touchy ? 2048 : 4096, touchy ? 2048 : 4096); sun.shadow.normalBias = .06; sun.shadow.bias = -.0004; Object.assign(sun.shadow.camera, { left: -44, right: 44, top: 40, bottom: -40, near: 10, far: 190 }); sun.position.set(48, 74, -40); sun.target.position.set(0, 0, 6); scene.add(new T.HemisphereLight(0xcfe0f2, 0x9a8a66, 2.1), sun, sun.target);
const terr = buildTerrain(mats), crowd = new Crowd(scene), drawGear = makeGear(scene, mats); scene.add(terr);
start(); const ups = { ...S.up, stage: 1, walk: 1 }, gate = buildGate(mats, ups); const bal = buildBallista(mats); bal.position.set(MACH.bal.x, MACH.bal.y + 1.72, MACH.bal.z + 1.5); scene.add(bal, buildCastle(mats, ups, false), buildWalk(mats, MACH), gate.g);
const ringMesh = (r, c, o) => { const m = new T.Mesh(new T.RingGeometry(r * .82, r, 36).rotateX(-PI / 2), new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false })); m.renderOrder = 3; scene.add(m); return m; };
const me = ringMesh(.85, 0xffd97a, .9), spots = Object.fromEntries(Object.entries(MACH).map(([k, m]) => { const o = ringMesh(1.05, 0xffffff, .5); o.position.set(m.x, m.y + .06, m.z); return [k, o]; }));

// ---- 飄字與提示 ----
const floats = []; hooks.fx = fx; hooks.sfx = k => play(k);
hooks.say = (o, text, cls = '') => { if (cls === 'gold') text = text.replace(/\s*\+\d+$/, ''); if (!text) return; const e = document.createElement('div'); e.className = 'fl ' + cls; e.textContent = text; $('#pins').append(e); floats.push({ e, x: o.x, y: (o.y || 0) + 3, z: o.z, t: 0 }); if (floats.length > 20) floats.shift().e.remove(); };
const v3 = new T.Vector3(), proj = (x, y, z) => { v3.set(x, y, z).project(cam); return [(v3.x + 1) / 2 * innerWidth, (1 - v3.y) / 2 * innerHeight, v3.z]; };
const tags = new Map(); function tag(id, cls, html) { let e = tags.get(id); if (!e) { e = document.createElement('div'); $('#pins').append(e); tags.set(id, e); } e.live = 1; const c = cls + html; if (e.c !== c) { e.c = c; e.className = cls; e.innerHTML = html; e.w = e.offsetWidth; } return e; }
function drawTags() {
  for (const e of tags.values()) e.live = 0; const W = innerWidth, H = innerHeight, used = [];
  if (!G.over) for (const a of alarms().sort((p, q) => q.lv - p.lv)) { // 畫面外的警示貼在邊緣，箭頭指方向
    const p = proj(a.x, a.y + 5, a.z), off = p[0] < 60 || p[0] > W - 60 || p[1] < 70 || p[1] > H - 30; let ar = '▼'; if (off) { const dx = p[0] - W / 2, dy = p[1] - H / 2; ar = abs(dx) / W > abs(dy) / H ? (dx > 0 ? '▶' : '◀') : dy > 0 ? '▼' : '▲'; }
    const e = tag('a' + a.id, 'al' + (a.lv > 1 ? ' h' : ''), `<b>${ar}</b>${a.t}${a.who ? `<i>${a.who}去了</i>` : ''}`), w = e.w / 2 + 8, x = min(W - w, max(w, p[0])); let y = min(H - (off ? 170 : 40), max(76, p[1])); for (const u of used) if (abs(u[0] - x) < u[2] + w && abs(u[1] - y) < 28) y = u[1] + 28; used.push([x, y, w]); e.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`;
  }
  const h = G.hero; for (const [k, t] of [['stone', G.murderCd > 0 ? `石頭 ${Math.ceil(G.murderCd)} 秒` : '投石口'], ['winch', G.portHp <= 0 ? '閘門已毀' : G.portWant ? '絞盤・閘門已放下' : '絞盤・閘門開著'], ['bal', G.bal.load < 1 ? '弩砲・上弦中' : '弩砲'], ['door', '城門']]) { const m = MACH[k], p = proj(m.x, m.y + .2, m.z - .9); if (hypot(h.x - m.x, h.z - m.z) > 20 || used.some(u => abs(u[0] - p[0]) < 70 && abs(u[1] - p[1]) < 26)) continue; tag('m' + k, 'mk', t).style.transform = `translate(${p[0]}px,${p[1]}px) translate(-50%,0)`; }
  for (const [k, e] of tags) if (!e.live) { e.remove(); tags.delete(k); }
  const s = h.shoot, q = $('#aim'); if (s) { const j = s.f.j, i = { head: 6, torso: 3, leg: 33 }[s.part], p = proj(j[i], j[i + 1], j[i + 2]); q.style.display = 'block'; q.style.transform = `translate(${p[0]}px,${p[1]}px) scale(${1.5 - .7 * h.draw})`; } else q.style.display = 'none';
}

// 守軍要去做事時會喊一聲，話跟著人走
const talk = []; hooks.bark = (m, t) => { for (const b of talk) if (b.m === m) b.t = 0; const e = document.createElement('div'); e.className = 'say'; e.textContent = t; $('#pins').append(e); talk.push({ m, e, t: 2.4 }); };
function drawTalk(dt) { for (let i = talk.length - 1; i >= 0; i--) { const b = talk[i]; b.t -= dt; if (b.t <= 0 || b.m.dead) { b.e.remove(); talk.splice(i, 1); continue; } const p = proj(b.m.x, b.m.y + 2.9, b.m.z); b.e.style.transform = `translate(${p[0]}px,${p[1]}px) translate(-50%,-100%)`; b.e.style.opacity = min(1, b.t * 3); } }

// ---- 鏡頭：從城內往外看，上就是朝敵人 ----
const ANG = PI - .16, EL = .93, C = { x: 0, y: 6, z: 2 }; let shake = 0;
function camera(dt) {
  const h = G.hero, k = 1 - Math.exp(-dt * 5), top = h.z > -8; C.x += (h.x * .94 + (h.vx || 0) * .35 - C.x) * k; C.y += (h.y * .8 - C.y) * k; C.z += (h.z + (top ? 5.5 : 2.5) - C.z) * k; if (G.shakeHit) { shake = G.shakeHit; G.shakeHit = 0; } if (G.shake > .2) shake = max(shake, .1);
  shake = max(0, shake - dt); const d = 47 * max(1, 1.35 / cam.aspect) ** .75, s = shake * .9; cam.position.set(C.x + sin(ANG) * cos(EL) * d + (Math.random() - .5) * s, C.y + sin(EL) * d + (Math.random() - .5) * s, C.z + cos(ANG) * cos(EL) * d); cam.lookAt(C.x, C.y, C.z); cam.updateMatrixWorld();
}
function resize() { R.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); } addEventListener('resize', resize); resize();

// ---- 操作：電腦 WASD／方向鍵加空白鍵；手機左邊搖桿、右邊一顆鍵 ----
const keys = {}, stick = { id: null, x: 0, y: 0 }, open = () => $('#dlg').style.display === 'flex', ACT = ['Space', 'KeyJ', 'Enter'];
const press = () => { unlock(); if (!inp.act) inp.hit = true; inp.act = true; $('#act').classList.add('on'); }, release = () => { inp.act = false; $('#act').classList.remove('on'); };
addEventListener('keydown', e => { if (open()) return; if (ACT.includes(e.code) || e.code.startsWith('Arrow')) e.preventDefault(); if (e.repeat) return; keys[e.code] = 1; if (ACT.includes(e.code)) press(); }); addEventListener('keyup', e => { keys[e.code] = 0; if (ACT.includes(e.code)) release(); });
const letGo = () => { for (const k in keys) keys[k] = 0; stick.id = null; stick.x = stick.y = 0; $('#stk').style.display = 'none'; release(); inp.hit = false; }; addEventListener('blur', letGo); document.addEventListener('visibilitychange', letGo); addEventListener('contextmenu', e => e.preventDefault());
const ab = $('#act'); ab.addEventListener('pointerdown', e => { e.preventDefault(); ab.setPointerCapture(e.pointerId); press(); }); for (const k of ['pointerup', 'pointercancel']) ab.addEventListener(k, release);
const cv = $('#c'), sk = $('#stk');
cv.addEventListener('pointerdown', e => { unlock(); if (e.pointerType === 'mouse') { if (e.button === 0) press(); return; } if (e.clientX > innerWidth * .6) { stick.act = e.pointerId; cv.setPointerCapture(e.pointerId); press(); return; } if (stick.id !== null) return; stick.id = e.pointerId; cv.setPointerCapture(e.pointerId); stick.ox = max(66, e.clientX); stick.oy = min(innerHeight - 66, e.clientY); sk.style.cssText = `display:block;left:${stick.ox}px;top:${stick.oy}px`; mv(e); });
function mv(e) { if (e.pointerId !== stick.id) return; let x = (e.clientX - stick.ox) / 50, y = (e.clientY - stick.oy) / 50; const l = hypot(x, y); if (l > 1) { x /= l; y /= l; } sk.firstElementChild.style.transform = `translate(${x * 44}px,${y * 44}px)`; stick.x = l < .22 ? 0 : x; stick.y = l < .22 ? 0 : y; }
cv.addEventListener('pointermove', mv); for (const k of ['pointerup', 'pointercancel']) cv.addEventListener(k, e => { if (e.pointerType === 'mouse' || e.pointerId === stick.act) { stick.act = null; release(); } if (e.pointerId === stick.id) { stick.id = null; stick.x = stick.y = 0; sk.style.display = 'none'; } });
function input() { let x = (keys.KeyD || keys.ArrowRight || 0) - (keys.KeyA || keys.ArrowLeft || 0) + stick.x, y = (keys.KeyS || keys.ArrowDown || 0) - (keys.KeyW || keys.ArrowUp || 0) + stick.y; const l = hypot(x, y); if (l > 1) { x /= l; y /= l; } inp.x = cos(ANG) * x + sin(ANG) * y; inp.z = -sin(ANG) * x + cos(ANG) * y; }

// ---- 介面 ----
const bar = (n, v, c) => `<span class="bar">${n}<i style="--v:${max(0, min(100, v)) | 0}%;--c:${c}"></i></span>`; let hk = '', ak = '';
function hud() {
  const t = `<b>第 ${min(3, S.wave + 1)}/3 波</b>` + (G.day ? '' : `<span>敵 ${G.foes.filter(f => !f.dead).length + G.spawn.reduce((a, s) => a + (s.team ? 4 : 1), 0)}</span>`) + bar('你', G.hero.hp, '#3f7a3c') + bar('城門', G.doorHp / X.maxDoor() * 100, '#8a5a2c') + bar('閘門', G.portHp / X.maxPort() * 100, '#77797c') + bar('城旗', G.flag, '#27477c'); if (t !== hk) $('#top').innerHTML = hk = t;
  const c = can(), [a, b] = c.t.split('・'), q = a + (b ? `<small>${b}</small>` : !touchy ? '<small>空白鍵</small>' : ''); if (q !== ak) { ab.innerHTML = ak = q; ab.classList.toggle('m', ['stone', 'winch', 'door', 'bal'].includes(c.k)); ab.classList.toggle('r', c.k === 'push'); }
}
function dialog(h) { letGo(); const d = $('#dlg'); d.firstElementChild.innerHTML = h; d.style.display = 'flex'; }
$('#dlg').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; unlock(); $('#dlg').style.display = 'none'; if (b.id === 'again') { start(); } if (b.id !== 'ok' && G.day) { X.startWave(); music('war'); } });
const howTo = `<p><b>移動</b>　${touchy ? '左手拇指按住畫面拖曳。' : 'WASD 或方向鍵。'}樓梯走過去就會上下。</p><p><b>動作</b>　${touchy ? '右下的大按鈕。' : '空白鍵或滑鼠左鍵。'}會做什麼看你站在哪裡：敵人旁邊揮劍，雲梯旁邊推倒它，機械旁邊操作，其他地方射箭。射箭、推梯、修門和弩砲都可以按住。</p>`;
const intro = () => dialog(`<h1>你是城主</h1><p>守軍會自己分工：推雲梯、丟石頭、修門、放閘門、操作弩砲。你站到哪個位置，那裡就由你接手，而且做得比他們快。守住三波。</p>${howTo}<p>敵人砍倒內院的城旗就輸了。</p><button class="pri">${G.day ? '敵人來了' : '繼續'}</button>`);
hooks.dawn = r => { G.lord(G.hero, 1e-3); play('coin'); music('day'); const h = G.hero; dialog(S.wave >= 3 ? `<h1>石門守住了</h1><p>三波都撐過去了，城旗還有 ${Math.round(flag)}%。</p><p>你推倒雲梯 ${tot.ladders} 架，踢下城牆 ${tot.kicks} 人。守軍推倒雲梯 ${G.crewDid.push || 0} 架，丟石頭 ${G.crewDid.stone || 0} 次，弩砲發射 ${G.crewDid.bal || 0} 次。全城擊倒 ${S.kills} 人。</p><button id="again" class="pri">再玩一次</button>` : `<h1>第 ${S.wave} 波守住了</h1><p>擊倒 ${r.kills} 人。${r.fallen ? `陣亡 ${r.fallen} 人，他們的位置空出來了。` : '守軍全員平安。'}</p><p>下一波：${WAVES3[S.wave].tip}</p><button class="pri">準備好了</button>`); };
hooks.over = () => { play('crash'); setTimeout(() => dialog(`<h1>城旗倒下了</h1><p>撐到第 ${S.wave + 1} 波。</p><button id="again" class="pri">重新來過</button>`), 1000); };
$('#help').onclick = () => intro(); const sb = () => $('#snd').textContent = snd.on ? '聲音 開' : '聲音 關'; $('#snd').onclick = () => { unlock(); toggle(); sb(); }; sb();

// ---- 主迴圈 ----
let flag = 100, tot = { ladders: 0, kicks: 0 }, seenHero = null; const BLUE = new T.Color(.6, 14, 34), HOT = new T.Color(4, 5, 5);
function frame(dt) {
  if (!open()) { input(); let q = dt; if (G.slow > 0) { G.slow -= dt; q *= .25; } while (q > 1e-4 && !open()) { const s = min(q, 1 / 40); X.step(s); q -= s; } }
  if (!G.day) flag = G.flag; const h = G.hero; if (S.wave === 0 && !S.kills) tot = { ladders: 0, kicks: 0 }; if (seenHero !== h) { seenHero = h; h.c0 = 1; } for (const k of ['ladders', 'kicks']) if (h[k]) { tot[k] += h[k]; h[k] = 0; }
  camera(dt); if (G.heroHurt) { G.heroHurt = 0; shake = .3; const e = $('#hurt'); e.style.opacity = 1; setTimeout(() => e.style.opacity = 0, 120); }
  mats.water.userData.t.value = G.t; updateGate(gate, G, G.t); drawGear(); crowd.begin(); for (const m of S.men) crowd.person(m); for (const m of G.bodies) crowd.person(m);
  const sw = h.swing; h.swing = h.drawSwing || 0; crowd.person(h); h.swing = sw; crowd.xray(h, BLUE); me.position.set(h.x, h.y + .07, h.z); const c = can(); for (const k in spots) { const on = c.k === k; spots[k].material.opacity = on ? .95 : .4; spots[k].material.color.set(on ? 0xffb347 : 0xffffff); spots[k].scale.setScalar(on ? 1.1 + sin(G.t * 7) * .06 : 1); }
  for (const f of G.foes) if (f.y > -3) { crowd.person(f); if (!f.dead && f.z < 10) crowd.xray(f, abs(f.x) < 2.3 && f.z < 1 ? HOT : undefined); }
  for (const a of G.arrows) { const l = hypot(a.vx, a.vy, a.vz); crowd.arrow(a.x, a.y, a.z, a.vx / l, a.vy / l, a.vz / l, a.big ? 2.1 : 1); } for (const a of G.stuck) crowd.arrow(a.x + a.dx * .15, a.y + a.dy * .15, a.z + a.dz * .15, a.dx, a.dy, a.dz, a.big ? 2.1 : 1);
  drawBits(crowd, dt); crowd.end(); drawTags(); drawTalk(dt); hud(); aimBallista(bal, G.bal);
  for (let i = floats.length - 1; i >= 0; i--) { const f = floats[i]; f.t += dt; if (f.t > 1.15) { f.e.remove(); floats.splice(i, 1); continue; } const p = proj(f.x, f.y + f.t * 1.3, f.z); f.e.style.transform = `translate(${p[0]}px,${p[1]}px) translateX(-50%)`; f.e.style.opacity = min(1, (1.15 - f.t) * 3); }
  R.render(scene, cam);
}
let last = performance.now(); const loop = n => { const dt = min(.1, (n - last) / 1000); last = n; if (!window.ARENA.hold) frame(dt); requestAnimationFrame(loop); };
window.ARENA = { X, S, G, inp, can, alarms, start, frame, C, R }; intro(); requestAnimationFrame(loop);
