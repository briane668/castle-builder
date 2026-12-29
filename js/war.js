// 戰鬥時的操作和提示：點選英雄、叫他移動、點敵人放箭雨、危急標記、守軍喊話。規則在 party.js、hero.js 和 crew.js。
import * as rain from './volley.js';
import * as T from '../lib/three.module.min.js';
import { MACH, LAY, wallTop } from './layout.js';
import { S, G, hooks, ENG } from './game.js';
import { prey, ready } from './wall.js';
import { icon } from './icons.js';
import { IN, where } from './inside.js';
import { rungTop } from './crew.js';
import { above } from './brutes.js';
import { LOOT, iconOf } from './loot.js';
import { nextArm } from './arms.js';
import { alarms } from './hero.js';
import { level } from './growth.js';
import { HEROES, pick as choose, send, release, dispatch, doing, wait } from './party.js';
const $ = q => document.querySelector(q), { sin, cos, min, max, hypot, PI, abs } = Math;

export function makeWar({ scene, to, touchy, proj, unlock, pick, ground }) {
const ring = (r, c, o) => { const m = new T.Mesh(new T.RingGeometry(r * .82, r, 36).rotateX(-PI / 2), new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false })); m.renderOrder = 3; m.visible = false; scene.add(m); return m; };
const feet = Array.from({ length: 4 }, () => ring(1.05, 0xffd23d, .95)), goal = ring(.8, 0xffffff, .9), spots = {}; for (const k of ['stone', 'winch', 'inner', 'door', 'keep', 'rack', 'EL', 'ER', 'EY']) spots[k] = ring(1.05, 0xffffff, .5);
const at = (x, y, z) => proj(x, y, z) || [-999, -999], bar = $('#party'), open = () => $('#dlg').style.display === 'flex';

// ---- 標記與喊話 ----
const tags = new Map(); function tag(id, cls, html) { let e = tags.get(id); if (!e) { e = document.createElement('div'); $('#pins').append(e); tags.set(id, e); e.dataset.id = id; } e.live = 1; const c = cls + html; if (e.c !== c) { e.c = c; e.className = cls; e.innerHTML = html; e.w = e.offsetWidth; } return e; }
function drawTags() {
  for (const e of tags.values()) e.live = 0; const W = innerWidth, H = innerHeight, used = [];
  if (!G.over) for (const a of alarms().sort((p, q) => q.lv - p.lv)) { // 畫面外的警示貼在邊緣，箭頭指方向
    const p = proj(a.x, a.y + 5, a.z) || [-999, -999], off = p[0] < 60 || p[0] > W - 60 || p[1] < 70 || p[1] > H - 30; let ar = '▼'; if (off) { const dx = p[0] - W / 2, dy = p[1] - H / 2; ar = abs(dx) / W > abs(dy) / H ? (dx > 0 ? '▶' : '◀') : dy > 0 ? '▼' : '▲'; }
    const e = tag('a' + a.id, 'al' + (a.lv > 1 ? ' h' : ''), `<b>${ar}</b>${icon({ w: 'foe', l: 'ladder', c: 'cgate', b: 'barb', p: 'sap', t: 'treb', y: 'foe', s: 'stone', d: 'fix', k: 'kee' }[a.id[0]])}${a.t}${(who => who ? `<i>${who}去了</i>` : '')(G.heroes.find(h => h.task === a.id)?.name || a.who)}`), w = e.w / 2 + 8, x = min(W - w, max(w, p[0])); let y = min(H - (off ? 170 : 40), max(76, p[1])); for (const u of used) if (abs(u[0] - x) < u[2] + w && abs(u[1] - y) < 28) y = u[1] + 28; used.push([x, y, w]); e.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`;
  }
  const h = G.sel; if (h) { const L = []; if (MACH.stone && S.up.murder) L.push(['stone', G.murderCd > 0 ? `石頭 ${Math.ceil(G.murderCd)} 秒` : '投石口']); if (MACH.inner && S.up.inner && G.innerHp > 0) L.push(['inner', G.innerWant ? '內閘已放下' : '內閘絞盤']); if (MACH.winch) L.push(['winch', G.portHp <= 0 ? '閘門已毀' : G.portWant ? '閘門已放下' : '閘門絞盤']); for (const e of G.eng) L.push([e.id, ENG[e.kind].n + (e.load < 1 ? '・上弦中' : '')]); L.push(['door', G.doorHp > 0 ? '城門' : '城門破了']); L.push(['keep', '主塔']); if (nextArm()) L.push(['rack', '武器架']);
  for (const [k, t] of L) { const m = MACH[k], p = at(m.x, m.y + .2, m.z - .9); if (hypot(h.x - m.x, h.z - m.z) > 20 || p[0] < 50 || p[0] > W - 50 || used.some(u => abs(u[0] - p[0]) < 70 && abs(u[1] - p[1]) < 26)) continue; tag('m' + k, 'mk', icon({ stone: 'stone', winch: 'port', inner: 'inner', door: 'door', keep: 'kee', rack: 'arm' }[k] || G.eng.find(e => e.id === k)?.kind) + t).style.transform = `translate(${p[0]}px,${p[1]}px) translate(-50%,0)`; }
  const inn = where(h); // 在屋裡看得到爬梯和箭孔，在屋外看得到附近的門
  for (const [k, p, t, ic] of places(h, inn)) { const q = at(p.x, p.y + (inn ? .3 : 1.6), p.z); if (q[0] < 50 || q[0] > W - 50 || q[1] < 60 || used.some(u => abs(u[0] - q[0]) < 60 && abs(u[1] - q[1]) < 22)) continue; used.push([q[0], q[1], 30]); tag(k, 'mk', icon(ic) + t).style.transform = `translate(${q[0]}px,${q[1]}px) translate(-50%,0)`; }
  for (const b of LAY.bays) { const n = prey(b).length, p = at(b, wallTop() + .2, -3.9); if (!n || hypot(h.x - b, h.z + 4) > 14 || p[0] < 50 || p[0] > W - 50 || used.some(u => abs(u[0] - p[0]) < 70 && abs(u[1] - p[1]) < 26)) continue; tag('b' + b, 'mk', ready(b) ? `牆腳 ${n} 人` : '搬石頭中').style.transform = `translate(${p[0]}px,${p[1]}px) translate(-50%,0)`; }
  }
  { const f = G.foes.find(f => f.boss && !f.dead); if (f) { const p = at(f.x, f.y + 4.6, f.z); if (p[0] > 40 && p[0] < W - 40 && p[1] > 60 && p[1] < H - 20) tag('boss', 'mk boss', `${icon('chief')}${f.boss.name}<i><u style="width:${Math.ceil(max(0, f.hp) / f.max * 100)}%"></u></i>`).style.transform = `translate(${p[0]}px,${p[1]}px) translate(-50%,-100%)`; } }
  for (const o of G.loot) { const p = at(o.x, o.y + 2, o.z); if (p[0] > 40 && p[0] < W - 40 && p[1] > 60 && p[1] < H - 20) tag('lt' + o.k, 'mk loot', icon(iconOf(o.k)) + LOOT[o.k].n).style.transform = `translate(${p[0]}px,${p[1]}px) translate(-50%,-100%)`; }
  for (const b of G.bodies) { const w = b.wound; if (!w || w.done) continue; const p = at(b.j[0], b.j[1] + 1.5, b.j[2]); if (p[0] < 40 || p[0] > W - 40 || p[1] < 60 || p[1] > H - 20) continue; tag('w' + b.name, 'mk hurt', `${b.name}・${w.lay ? w.tend ? '包紮中' : '等人包紮' : w.by ? '拖回帳篷' : '倒下，等人來救'}`).style.transform = `translate(${p[0]}px,${p[1]}px) translate(-50%,-100%)`; }
  const named = []; G.heroes.forEach((h, i) => { // 名牌可以點，選取中的人跑出畫面時貼在邊緣
    const on = h === G.sel, p = at(h.x, h.y + 3.3, h.z), off = p[0] < 14 || p[0] > W - 14 || p[1] < 60 || p[1] > H - 14; if (off && !on) return; const dx = p[0] - W / 2, dy = p[1] - H / 2, ar = !off ? '' : abs(dx) / W > abs(dy) / H ? (dx > 0 ? '▶ ' : '◀ ') : dy > 0 ? '▼ ' : '▲ ';
    for (const q of named) if (abs(q[0] - p[0]) < 56 && abs(q[1] - p[1]) < 26) p[1] = q[1] - 27; named.push(p); // 擠在一起時往上疊，每個名字都點得到
    tag('h' + i, `hn${on ? ' on' : ''}${h.down > 0 ? ' down' : ''}`, `${ar}${h.name}<i><u style="width:${Math.ceil(max(0, h.down > 0 ? 0 : h.hp) / 5) * 5}%"></u></i>`).style.transform = `translate(${min(W - 50, max(50, p[0]))}px,${min(H - 40, max(80, p[1]))}px) translate(-50%,-${off ? 50 : 100}%)`; });
  for (const [k, e] of tags) if (!e.live) { e.remove(); tags.delete(k); }
}


/** 附近能去的地方：[代號, 位置, 名字, 圖示, 走過去的點]。 */
function places(h, inn) {
  const L = []; if (!inn) { if (h.zone === 'yard') IN.doors.forEach((d, i) => hypot(d.x - h.x, d.z - h.z) < 9 && L.push(['g' + i, d, d.t, 'enter', d.p])); return L; }
  for (const l of IN.lifts) for (const [p, t, k] of [[l.a, l.up, 'a'], [l.b, l.down, 'b']]) if (abs(p[1] - h.y) < 1 && hypot(p[0] - h.x, p[2] - h.z) < 9) { const o = { x: p[0], y: p[1], z: p[2] }; L.push(['v' + l.id + k, o, t, 'lift', o]); }
  IN.loops.forEach((l, i) => abs(l.y - h.y) < 1 && hypot(l.x - h.x, l.z - h.z) < 9 && L.push(['o' + i, l, '箭孔', 'archer', l])); return L;
}

const talk = []; hooks.bark = (m, t) => { for (const b of talk) if (b.m === m) b.t = 0; const e = document.createElement('div'); e.className = 'say'; e.textContent = t; $('#pins').append(e); talk.push({ m, e, t: 2.4 }); };
function drawTalk(dt) { for (let i = talk.length - 1; i >= 0; i--) { const b = talk[i]; b.t -= dt; if (b.t <= 0 || b.m.dead) { b.e.remove(); talk.splice(i, 1); continue; } const p = at(b.m.x, b.m.y + 2.9, b.m.z); b.e.style.transform = `translate(${p[0]}px,${p[1]}px) translate(-50%,-100%)`; b.e.style.opacity = min(1, b.t * 3); } }


// ---- 操作 ----
const find = h => Object.assign(to, { x: h.x, y: h.y * .8, z: h.z, d: min(to.d, 62) });
let last = [null, 0];
/** 點頭像、名牌或按 1～4：選取，再點一次取消。很快點兩下，鏡頭跟過去。 */
function take(h, toggle = true) { const t = performance.now(), twice = last[0] === h && t - last[1] < 380; last = [h, t]; if (twice) { G.sel = h; find(h); } else if (toggle || G.sel !== h) choose(h); }
addEventListener('keydown', e => { if (G.day || open() || G.sandbox) return; if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault(); if (e.repeat) return; const n = /^(Digit|Numpad)([1-4])$/.exec(e.code); if (n && G.heroes[n[2] - 1]) take(G.heroes[n[2] - 1]); else if (e.code === 'KeyF') find(G.sel || G.hero); else if (e.code === 'Escape') G.sel = null; else if (e.code === 'KeyG' && G.sel) release(G.sel); });
bar.addEventListener('click', e => { unlock(); const b = e.target.closest('button'); if (!b || G.day) return; b.blur(); const h = G.heroes[b.dataset.h ?? b.dataset.free]; if (!h) return; if (b.dataset.free) release(h); else take(h); });
$('#pins').addEventListener('click', e => { const t = e.target.closest('[data-id]'); if (!t || G.day) return; if (t.dataset.id[0] === 'h') take(G.heroes[+t.dataset.id[1]]); else if (t.dataset.id[0] === 'a') { const h = dispatch(t.dataset.id.slice(1)); if (h) hooks.bark(h, '我去！'); } });
/** 游標底下是什麼：敵人、雲梯、機械，都不是就是地面。回傳一張命令。 */
function under(x, y) {
  let r = touchy ? 34 : 24, b = null; for (const f of G.foes) { if (f.dead) continue; const p = at(f.x, f.y + 1.3, f.z), d = hypot(p[0] - x, p[1] - y); if (d < r) { r = d; b = { k: 'foe', f }; } } if (b && b.f.zone !== 'climb') return b;
  for (const l of G.ladders) { if (l.gone || l.up < .3) continue; for (let i = 0; i < 9; i++) { const k = i / 8, p = l.fs ? at(l.x + (l.tx - l.x) * k, (l.h - 1.1) * k, l.z) : at(l.x, (l.h - 1.1) * k, (l.foot ?? LAY.ladderFoot) + (l.rubble ? l.tz - l.foot : -2.4) * k); if (hypot(p[0] - x, p[1] - y) < (touchy ? 26 : 17)) return { k: 'ladder', l }; } } if (b) return b;
  const to0 = pick(x, y), close = (q, d) => d < (touchy ? 14 : 9) || !to0 || hypot(q.x - to0.x, q.y - to0.y, q.z - to0.z) < 3.2; /* 隔著牆的器具和門不搶點擊 */ r = touchy ? 30 : 24; for (const k in spots) { const m = MACH[k]; if (!m || (k === 'stone' && !S.up.murder) || (k === 'inner' && !S.up.inner) || (k === 'rack' && !nextArm()) || (k[0] === 'E' && !S.eng[k])) continue; const p = at(m.x, m.y + .4, m.z), d = hypot(p[0] - x, p[1] - y); if (d < r && close(m, d)) { r = d; b = { k: 'mach', id: k }; } } if (b) return b;
  for (const [, p, , , to] of places(G.sel, where(G.sel))) { const q = at(p.x, p.y + 1, p.z), d = hypot(q[0] - x, q[1] - y); if (d < r && close(p, d)) { r = d; b = { k: 'go', p: { x: to.x, y: to.y, z: to.z } }; } } return b;
}
const heroAt = (x, y) => { let r = touchy ? 34 : 24, b = null; for (const h of G.heroes) { const p = at(h.x, h.y + 1.3, h.z), d = hypot(p[0] - x, p[1] - y); if (d < r) { r = d; b = h; } } return b; };
const foeAt = (x, y) => { let r = touchy ? 34 : 24, b = null; for (const f of G.foes) { if (f.dead) continue; const p = at(f.x, f.y + 1.3, f.z), d = hypot(p[0] - x, p[1] - y); if (d < r) { r = d; b = f; } } return b; };
const outside = p => p.z > 1 || abs(p.x) > LAY.wallOut + 2;
/** 城外的落點：點到人就是他，不然就是地面。城裡不射。 */
const mark = (x, y) => { const f = foeAt(x, y), p = f || ground(x, y); return p && outside(p) && p.y < 3 ? p : null; };
/** 沒選英雄：點城外放箭雨。選了英雄：點哪裡就去哪裡，到了之後打誰、怎麼打由他自己決定。 */
function click(x, y) {
  if (open() || G.over) return; const h = heroAt(x, y), me = G.sel; if (h) return void take(h);
  if (!me) { const p = mark(x, y); if (!p) return hooks.alert('先點一位英雄，再點要他去的地方'); if (!rain.call(p)) return hooks.alert(rain.archers().length ? rain.wait() ? `箭雨還要 ${rain.wait()} 秒` : '正在放箭' : '沒有弓弩手能放箭'); goal.t = 1.6; goal.at = { x: p.x, y: max(0, p.y), z: p.z }; return; }
  if (me.down > 0) return hooks.alert(`${me.name}倒下了，等他起身`); let o = under(x, y); if (!o) { const p = pick(x, y); if (!p) return hooks.alert('走不到那裡'); o = { k: 'go', p: { x: p.x, y: p.y, z: p.z } }; } send(me, o); hooks.sfx('heroPing', me);
}
/** 頭像列：體力、招式冷卻、正在做什麼。 */
let shown = '';
function drawBar() {
  const q = G.heroes.map((h, i) => { const K = HEROES[h.hero], w = wait(h), down = h.down > 0; return `<div class="hc${h === G.sel ? ' on' : ''}${down ? ' down' : ''}"><button data-h="${i}" aria-pressed="${h === G.sel}" title="${K.t}：${K.d}&#10;${K.skill}：${K.s}">${icon(K.icon)}<b>${h.name}</b><small>${K.t}・${level(h)} 級</small><span class="hp"><u style="width:${down ? 0 : Math.ceil(h.hp / 4) * 4}%"></u></span><em><q>${K.skill}・</q>${w ? w + ' 秒' : '就緒'}</em><em>${doing(h)}</em></button>${h.post ? `<button class="free" data-free="${i}" title="讓他自由行動（G）">自由行動</button>` : ''}</div>`; }).join('');
  if (q !== shown) bar.innerHTML = shown = q;
}

addEventListener('keydown', e => { if (e.code === 'KeyR' && !e.repeat && !G.day && !open()) rain.call(); }); $('#rain').addEventListener('click', e => { unlock(); e.currentTarget.blur(); rain.call(); });
let t0 = 0; const BLUE = new T.Color(.6, 14, 34);
return {
  fresh: () => G.t - t0 < 1.6,
  begin() { t0 = G.t; G.sel = null; document.body.classList.add('war'); },
  end() { G.sel = null; document.body.classList.remove('war'); for (const [k, e] of tags) { e.remove(); tags.delete(k); } for (const b of talk) b.e.remove(); talk.length = 0; goal.visible = false; for (const r of feet) r.visible = false; for (const k in spots) spots[k].visible = false; },
  click, hover: (x, y) => heroAt(x, y) || G.sel && under(x, y) ? 'pointer' : !G.sel && mark(x, y) ? 'crosshair' : '',
  /** 畫四位英雄。see 是剖面時看不看得到這個人。 */
  hero(crowd, see) { for (const h of G.heroes) { if (!see(h)) continue; const sw = h.swing; if (!G.day) h.swing = h.drawSwing || 0; crowd.person(h); h.swing = sw; if (!G.day) crowd.xray(h, BLUE); } if (!G.day) { for (const m of S.men) if (m.away || m.zone === 'in' || m.zone === 'yard') crowd.xray(m, BLUE); for (const b of G.bodies) if (b.wound) crowd.xray(b, BLUE); for (const m of G.aides) crowd.xray(m, BLUE); } },
  draw(dt) {
    if (G.day) return; { const b = $('#rain'), n = rain.wait(), t = G.rain ? '放箭！' : n ? n + ' 秒' : '箭雨'; if (b.dataset.t !== t) { b.dataset.t = t; b.innerHTML = icon('archer') + t + '<small>R</small>'; b.disabled = !rain.ready(); } }
    const h = G.sel, o = h && h.order; feet.forEach((r, i) => { const m = G.heroes[i]; r.visible = !!m && !G.sandbox; if (!m) return; r.position.set(m.x, m.y + .07, m.z); r.material.color.set(m === h ? 0xffd23d : 0x7fb4ff); r.material.opacity = m === h ? .95 : .5; r.scale.setScalar(max(1, to.d / 70) * (m === h ? 1.15 : .8)); });
    const g = goal.t > 0 && !h ? goal.at : o && !o.soft ? o.k === 'go' ? o.p : o.k === 'foe' ? !o.f.dead && o.f : o.k === 'ladder' ? rungTop(o.l) : o.k === 'sap' ? above(o.t) : MACH[o.id] : h && h.post; goal.t = max(0, (goal.t || 0) - dt); goal.visible = !!g;
    if (g) { const rainy = g === goal.at && !h; goal.position.set(g.x, g.y + .09, g.z); goal.scale.setScalar((rainy ? 5 : 1) + sin(G.t * 9) * .12); goal.material.color.set(rainy || o && o.k !== 'go' && !o.soft ? 0xff5a3c : 0xffffff); }
    for (const k in spots) { const o = spots[k], m = MACH[k]; o.visible = !!h && !!m && (k !== 'stone' || !!S.up.murder) && (k !== 'inner' || !!S.up.inner) && (k !== 'rack' || !!nextArm()) && (k[0] !== 'E' || !!S.eng[k]); if (o.visible) { o.position.set(m.x, m.y + .06, m.z); o.material.opacity = .5; } }
    drawTags(); drawTalk(dt); if (!G.sandbox) drawBar();
  },
};
}
