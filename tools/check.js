// 自動檢查：node tools/check.js。rules 規則、games 整局、idle 城主不動的整局、web 網頁，最多四個程序同時跑，也可以只跑一部分：node tools/check.js web
const http = require('http'), fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), part = process.argv[2];
const cp = require('child_process'), PARTS = ['rules', 'outer', 'web', 'touch', 'games', 'idle'], ARGS = process.argv.slice(3), NAME = ['木寨', '石門', '雙塔', '城堡'];
/** 開一個子程序跑一段，回傳 [失敗, 輸出]。整局很慢，所以每幾局一個程序，同時最多四個。 */
let busy = 0; const wait = []; const sub = (...a) => new Promise(done => { const go = () => { busy++; cp.execFile(process.execPath, [__filename, ...a], { timeout: 170000, maxBuffer: 1 << 24 }, (e, out, err) => { busy--; if (wait.length) wait.shift()(); done([e, out + err + (e && e.killed ? '\n超過時間上限' : '')]); }); }; busy < 4 ? go() : wait.push(go); });
if (!part) { Promise.all(PARTS.map(async p => { const [e, out] = p === 'rules' || p === 'outer' || p === 'web' || p === 'touch' ? await sub(p) : await games(p === 'idle'); console.log(`-- ${p}\n${out}`.trim()); if (e) console.log('FAIL', p); return e; })).then(E => process.exit(E.some(Boolean) ? 1 : 0)); return; }
if (part === 'games' || part === 'idle') { games(part === 'idle').then(([e, out]) => { console.log(out.trim()); process.exit(e ? 1 : 0); }); return; }
let bad = 0; const ok = (n, v, note = '') => { console.log(v ? 'PASS' : 'FAIL', n, note); if (!v) bad = 1; };
const parts = { rules, outer, web, touch: () => web('touch'), play }; (async () => { const X = await import('../js/game.js'), L = await import('../js/layout.js'), Q = await import('../js/lord.js'), K = await import('../js/crew.js'), E = await import('../js/estate.js'), D = await import('../js/keep.js'); await parts[part](X, L, Q, K, require('./bot.js')(X, Q, K, L, E, D), E, D); process.exit(bad); })().catch(e => { console.log('FAIL', e); process.exit(1); });

/** 規則檢查共用的小工具：put 擺好一場戰鬥，run 跑幾秒或到條件成立。 */
function kit(X, L, Q, B) {
  const db = {}; globalThis.localStorage = { getItem: k => db[k] ?? null, setItem: (k, v) => { db[k] = v; }, removeItem: k => { delete db[k]; } };
  const { S, G } = X, { LAY, MACH } = L, I = Q.inp, { press, rel, dt } = B, foe = [{ t: 9999, kind: 'militia', x: 0 }], on = (x, y, z, d = .5) => L.floors(x, z).some(f => Math.abs(f[0] - y) < d);
  const put = (st, o, spawn = [], crew = false, men = [], pre) => { X.load(true); X.setStage(st); S.gold = 9999; Q.start(crew); S.men.length = 0; if (pre) pre(); for (const [k, p] of men) { const m = X.hire(k, p); if (!m) throw Error('雇不到 ' + p); } X.startWave(); G.spawn = [...spawn, ...foe]; X.step(dt); Object.assign(G.hero, { hp: 100, down: 0, zone: 'top' }, L.HERO, o); G.hero.gy = G.hero.y; };
  const run = (s, f = () => { }) => { for (let i = 0; i < s / dt && !G.day && !G.over; i++) if (f() || (X.step(dt), 0)) return true; };
  return { db, S, G, LAY, MACH, I, press, rel, dt, foe, on, put, run };
}
async function rules(X, L, Q, K, B, E, D) {
  const { db, S, G, LAY, MACH, I, press, rel, dt, foe, on, put, run } = kit(X, L, Q, B);
  for (const st of [0, 1, 2, 3]) { // 走遍每個路點，亂跑不掉出去，站位和機械都在地面上
    put(st, { home: 1 }); K.nav(); const lost = []; for (const k in K.N) { const b = B.mk(), n = K.N[k]; let t = 0, got = 0; while (t < 40 && !got) { got = B.walk(b, n[0], n[1], n[2]) || (Math.hypot(G.hero.x - n[0], G.hero.z - n[2]) < .6 && Math.abs(G.hero.y - n[1]) < 1); X.step(dt); t += dt; } if (!got) lost.push(k); }
    let out = 0; for (let i = 0; i < 5000; i++) { if (i % 20 === 0) { const a = Math.random() * 6.3; I.x = Math.cos(a); I.z = Math.sin(a); } X.step(dt); if (!on(G.hero.x, G.hero.y, G.hero.z, 1)) out++; } rel();
    for (const k in MACH) if (!on(MACH[k].x, MACH[k].y, MACH[k].z, .3)) lost.push('機械' + k); for (const p of L.POSTS) if (X.postOpen(p) && !(p.id[0] === 'T' && st < 3) && p.id[0] !== 'K' && !on(p.x, p.side ? L.wallTop() : p.y, p.z, .3)) lost.push('站位' + p.id);
    ok(`${NAME[st]}：到處走得到，不會掉出去`, !lost.length && !out, lost.join(' ') + (out || ''));
    const W = L.wallTop(), LD = [{ t: 0, team: 'ladder', side: 'R', wx: 16.5 }]; put(st, { x: 16.5, y: W, z: -4.6 }, LD); run(80, () => { press(Q.can().k === 'push'); return G.hero.ladders; }); const push = G.hero.ladders; rel();
    put(st, { x: 16.5, y: W, z: -4.6 }, LD); run(90, () => { G.hero.hp = 100; press(Q.can().k === 'sword' && !I.act); return G.hero.kicks > 1; }); rel(); ok(`${NAME[st]}：推倒雲梯，把上牆的人踢下去`, push && G.hero.kicks > 1, `${push} ${G.hero.kicks}`);
    put(st, { home: 1 }, [{ t: 0, team: 'ram' }]); run(150, () => { G.hero.hp = 100; return G.doorHp <= 0; }); ok(`${NAME[st]}：攻城槌會撞開城門`, G.doorHp <= 0);
    put(st, { home: 1 }, [{ t: 0, kind: 'militia', x: 0 }]); run(30, () => { press(Q.can().k === 'shoot'); return S.kills; }); rel(); ok(`${NAME[st]}：按住會自動瞄準射箭`, S.kills === 1 && G.hero.shots < 9, G.hero.shots + ' 箭');
  }
  const col = [0, 1, 2, 3].map(i => ({ t: i * .3, kind: 'militia', x: 0 }));
  for (const st of [1, 3]) { put(st, { home: 1 }); S.up.murder = 1; Object.assign(G.hero, MACH.stone, { gy: MACH.stone.y }); G.spawn = [...col, ...foe]; run(60, () => { press(Q.can().k === 'stone' && G.foes.filter(f => !f.dead && f.z < -1).length > 1); return S.kills > 1; }); rel(); ok(`${NAME[st]}：投石口砸得到門洞`, S.kills > 1, S.kills); }
  for (const st of [1, 2]) { put(st, { home: 1 }); Object.assign(G.hero, MACH.winch, { gy: MACH.winch.y }); X.step(dt); const t0 = Q.can().t; press(true); run(1); rel(); run(.1); const down = G.portWant; press(true); run(1); rel(); ok(`${NAME[st]}：絞盤管閘門`, t0 === '放下閘門' && down === 1 && !G.portWant, `${t0} ${down}`); }
  { put(0, { x: 0, y: 0, z: -6.4 }); Object.assign(G.hero, MACH.door, { zone: 'yard', gy: 0 }); G.doorHp = 60; X.step(dt); press(Q.can().k === 'door'); run(3); rel(); ok('按住能修門', G.doorHp > 110, G.doorHp | 0); }
  for (const st of [0, 1, 2, 3]) { // 沒有護城河：雲梯隊直接衝到牆腳架梯，跟著的人爬得上去，不會穿過城門塔
    let clip = 0, up = 0, t0 = 0; put(st, { home: 1 }, [{ t: 0, team: 'ladder', side: 'R', wx: 16.5 }, { t: 0, team: 'ladder', side: 'L', wx: 14 }, ...[0, 1, 2, 3, 4, 5].map(i => ({ t: .5, kind: 'militia', x: i * 2 - 5 }))]); X.step(dt);
    run(75, () => { G.hero.hp = 100; if (!t0 && G.ladders.some(l => l.up >= 1)) t0 = G.t - G.t0; for (const f of G.foes) if (!f.dead) { if (f.goal === 'gate' && !f.team && f.z > 6 && f.z < 60) f.goal = 'climb'; if (['L', 'R', 'stairs', 'yard'].includes(f.zone) && !f.n1) { f.n1 = 1; up++; } if (f.zone === 'field' && st > 1 && Math.hypot(Math.abs(f.x) - LAY.gate.tx, f.z - LAY.gate.tz) < LAY.gate.r - .5) clip++; } });
    ok(`${NAME[st]}：敵人架梯攻上城牆`, up >= 8 && t0 > 10 && t0 < 50 && !clip, `${up} 人 ${t0.toFixed(0)}秒架好 穿模${clip}`); }
  // 槽位和器具
  { X.load(true); S.gold = 9999; X.setStage(2); const no = X.build('ER', 'bal'); X.setStage(3); const wrong = X.build('EY', 'bal'), g0 = S.gold, a = X.build('ER', 'bal'), g1 = S.gold, b = X.build('ER', 'cat'), g2 = S.gold; ok('器具要石牆的槽位，換裝退一半', !no && !wrong && a && b && g0 - g1 === X.ENG.bal.cost && g1 - g2 === X.ENG.cat.cost - X.ENG.bal.cost / 2 && G.eng.length === 1 && S.eng.ER === 'cat', `${g0 - g1} ${g1 - g2}`); X.load(); ok('器具會存檔', S.eng.ER === 'cat' && G.eng.length === 1); }
  const line = [0, 1, 2, 3, 4, 5].map(i => ({ t: i * .25, kind: 'militia', x: i % 2 }));
  const eng = (id, kind, spawn, crew, men) => put(3, { home: 1 }, spawn, crew, men, () => X.build(id, kind));
  for (const [id, kind] of [['ER', 'bal'], ['EL', 'cat'], ['EY', 'cat']]) { eng(id, kind, line); Object.assign(G.hero, MACH[id], { gy: MACH[id].y, zone: id === 'EY' ? 'yard' : 'top' }); X.step(dt); const c = Q.can().k; run(40, () => { G.hero.hp = 100; press(Q.can().k === 'eng'); return S.kills > 1; }); rel(); ok(`城主操作${L.SLOTS[id].n}的${X.ENG[kind].n}打得到人`, c === 'eng' && S.kills > 1, `${c} ${S.kills}`); }
  { eng('EY', 'cat', [{ t: 0, team: 'ram' }]); Object.assign(G.hero, MACH.EY, { gy: 0, zone: 'yard' }); const h0 = () => G.teams[0] && G.teams[0].hp; X.step(dt); const a = h0(); run(45, () => { press(Q.can().k === 'eng'); return h0() < a; }); rel(); ok('投石車砸得到攻城槌', !G.teams.length || h0() < a, `${a}>${h0()}`); }
  // 守軍分工
  const barks = []; X.hooks.bark = (m, t) => barks.push(t);
  for (const st of [0, 3]) { put(st, { home: 1 }, [{ t: 0, team: 'ladder', side: 'R', wx: 16.5 }], true, [['sword', 'Y1']]); const m = S.men[0]; m.hp = 900; run(80, () => G.crewDid.push); const did = G.crewDid.push; run(28); ok(`${NAME[st]}：步兵上牆推雲梯，做完回崗位`, did && !m.away && m.zone === 'yard' && barks.includes('我去推雲梯！'), `${did} ${m.zone}`); }
  { put(1, { home: 1, x: -4 }, col, true, [['archer', 'WL2']]); S.up.murder = 1; run(60, () => { G.doorHp = 200; return G.crewDid.stone; }); ok('守軍會丟石頭', G.crewDid.stone); }
  { put(2, { home: 1 }, [], true, [['sword', 'Y1']]); G.doorHp = 80; run(14); ok('守軍會修門', G.doorHp > 120, G.doorHp | 0); }
  { eng('EL', 'cat', line, true, [['archer', 'C1'], ['archer', 'WL2']]); let a = null, b = null; run(70, () => { const m = S.men.find(m => m.job && m.job.id === 'engEL'); if (m && !a) a = m; if (a && G.crewDid.cat && S.men.includes(a)) S.men.splice(S.men.indexOf(a), 1); if (a && m && m !== a) b = m; return b; }); ok('投石車手倒下，會有人接手', a && b, `${G.crewDid.cat} 發`); }
  { eng('ER', 'bal', line, true, [['archer', 'C1'], ['sword', 'Y1']]); Object.assign(G.hero, MACH.ER, { gy: 9 }); run(8); const free = !S.men.some(m => m.job && m.job.id === 'engER'); run(25, () => { press(true); return G.eng[0].load < .2 && G.t > 5; }); rel(); ok('城主站上器具，守軍會讓開', free); }
  // 戰鬥痕跡
  const C = await import('../js/scars.js');
  for (const st of [0, 3]) { put(st, { home: 1 }, [{ t: 0, team: 'ladder', side: 'R', wx: 16.5 }]); run(90, () => { G.hero.hp = 100; return S.scars.wall.length; }); const g = S.scars.wall[0], n0 = g && g.n; run(60, () => { G.hero.hp = 100; return g && g.n > n0; }); ok(`${NAME[st]}：雲梯砸出缺口，敵人翻過去會變大`, g && Math.abs(g.x - 16.5) < .5 && n0 === 1 && g.n > 1 && C.gapAt(16.5), g && `${n0}>${g.n}`); }
  { put(2, { home: 1 }, [{ t: 0, team: 'ram' }]); const seen = new Set(); run(200, () => { G.hero.hp = 100; seen.add(C.doorLv()); return G.doorHp <= 0 && seen.has(4); }); X.step(dt); ok('城門一級一級破', [0, 1, 2, 3, 4].every(l => seen.has(l)), [...seen].join('>')); }
  { put(1, { home: 1 }); C.breach(16.5); S.scars.door = 3; G.foes = []; G.spawn = []; G.doorHp = 60; for (let i = 0; i < 5 / dt && !G.day; i++) X.step(dt); X.save(); X.load(); const before = C.sites().length, d0 = C.doorLv(); let t = 0; while (C.sites().length && t < 60) { X.step(dt); t += dt; } ok('缺口和破門會存檔，白天修好，補丁留著', before === 2 && d0 === 3 && t < 25 && S.scars.boards > 0 && S.scars.wall.length === 1 && !C.gapAt(16.5) && C.doorLv() === 0, `${before} 處 ${t.toFixed(0)}秒 木板${S.scars.boards}`); X.startWave(); C.breach(16.4); ok('提早開戰會趕工完成，修過的地方可以再破', S.scars.wall.length === 1 && C.gapAt(16.5)); }
  { const shot = gap => { put(3, { home: 1 }); if (gap) C.breach(16.5); G.stuck = []; for (let i = 0; i < 30; i++) G.arrows.push({ x: 16.1 + i * .025, y: 6.5 + i % 5 * .1, z: 4, vx: 0, vy: 1, vz: -40, by: G.foes[0] || {}, dmg: 1, age: .2 }); run(2); return G.stuck.filter(a => a.wall); }; const a = shot(0), b = shot(1); ok('敵箭插在矮牆上，缺口擋不住箭', a.length > 8 && a.every(q => Math.abs(q.z - L.LAY.wallZ - 1.15) < .1) && b.length < a.length / 3, `${a.length} / ${b.length}`); }
  { X.load(true); S.gold = 999; C.breach(16.5); X.ascend(); ok('換新城門後痕跡歸零', !S.scars.wall.length && !G.stuck.length); }
  // 命中反應
  const PJ = await import('../js/pose.js'), RX = await import('../js/react.js');
  const foeAt = (kind, x, z, o = {}, st = 0) => { put(st, { home: 1 }, [{ t: 0, kind, x }]); run(.1); const f = G.foes[0]; Object.assign(f, { x, z, goal: 'gate', lane: x, wide: x, seed: .5, yaw: Math.PI, stand: 5 }, o); X.step(dt); return f; };
  const hitAt = (f, part, dmg, bone, by = {}) => { const [, a, b] = PJ.PARTS[bone], p = [0, 1, 2].map(i => (f.j[a * 3 + i] + f.j[b * 3 + i]) / 2), sh = f.shield; f.shield = 0; G.arrows.push({ x: p[0], y: p[1], z: p[2] - 1, vx: 0, vy: 0, vz: 45, by: { mine: 1, ...by }, dmg, age: .2 }); for (let i = 0; i < 3 && !f.arrows.length; i++) X.step(dt); f.shield = f.dead ? 0 : sh; };
  { let bad = 0, still = 0, n = 0, low = 0; for (let rep = 0; rep < 5; rep++) for (const [part, bone] of [['head', 0], ['torso', 1], ['arm', 2], ['leg', 7]]) for (const x of [8, -8]) { const f = foeAt('militia', x, 20); hitAt(f, part, 999, bone); n++; const len = PJ.PARTS.slice(1).map(([, a, b]) => Math.hypot(f.j[a * 3] - f.j[b * 3], f.j[a * 3 + 1] - f.j[b * 3 + 1], f.j[a * 3 + 2] - f.j[b * 3 + 2])); G.spawn = foe.slice(); run(5); PJ.PARTS.slice(1).forEach(([, a, b], i) => { const l = Math.hypot(f.j[a * 3] - f.j[b * 3], f.j[a * 3 + 1] - f.j[b * 3 + 1], f.j[a * 3 + 2] - f.j[b * 3 + 2]); if (!(Math.abs(l - len[i]) < .12)) bad++; }); if (f.rag && f.rag.sleep) still++; if (f.j[1] < .5 && f.j[7] < .6 && Math.min(...[...f.j].filter((_, i) => i % 3 === 1)) > -.1) low++; } ok('倒下是關節物理：骨頭不變形、會躺平、會停下', !bad && still >= n - 2 && low >= n - 2, `變形${bad} 停${still}/${n} 躺平${low}/${n}`); }
  { const f = foeAt('knight', 8, 20); hitAt(f, 'head', 10, 0); const h = G.props.some(p => p.k === 'helm'); run(3); ok('射頭會打飛頭盔，落地不消失', !f.dead && f.bare && h && G.props.every(p => p.rest && p.y > 0 && p.y < .5) && !RX.helmOf(f)); }
  { const f = foeAt('militia', 8, 20); hitAt(f, 'leg', 5, 7); run(.4); const z = f.z, k = f.knee; run(.6); const same = f.z === z; run(3); ok('射腿會跪倒，再跛著往前', k > .8 && same && f.z < z - .5 && !f.dead, `${k.toFixed(1)}`); }
  { const f = foeAt('militia', 8, 20); hitAt(f, 'arm', 5, 5); ok('射中右手，武器會脫手', f.unarmed && f.weak && G.props.some(p => p.k === 'arm')); }
  { const f = foeAt('shield', 8, 20); let n = 0, arrows = 0; while (f.shield && n < 12) { const s = PJ.shieldOf(f); f.guard = 1; G.arrows.push({ x: s.x, y: s.y, z: s.z - 1, vx: 0, vy: 0, vz: 45, by: { mine: 1 }, dmg: 25, age: .2 }); run(.15); n++; arrows = Math.max(arrows, (f.sa || []).length); } ok('箭會插在盾上，幾箭之後盾裂成兩半', !f.shield && !f.dead && n > 2 && n < 7 && arrows > 1 && G.props.filter(p => /half/.test(p.k)).length === 2, `${n} 箭`); }
  { eng('EY', 'cat', []); G.foes = []; G.spawn = [0, 1, 2, 3, 4, 5].map(i => ({ t: 0, kind: 'knight', x: i })).concat(foe); run(.1); G.foes.forEach((f, i) => Object.assign(f, { x: 6 + i * .8, z: 25, sp: 0, hp: 400 })); G.boulders.push({ x: 7, y: 1, z: 25, vx: 0, vy: -5, vz: 0, by: {}, r: .52 }); run(.7); const down = G.foes.filter(f => f.kd > 0).length; run(3); ok('落石旁邊的人被震倒，會再爬起來', down >= 3 && !G.foes.some(f => f.kd > 0 || f.fall), down + ' 人'); }
  { put(3, { home: 1 }, [{ t: 0, kind: 'militia', x: 16 }]); run(.1); const f = G.foes[0]; Object.assign(f, { x: 16.5, y: 6.2, z: -3.8, zone: 'R', hp: 1 }); X.step(dt); f.hp = 1; X.killFoe(f, G.hero); f.falling = 1; f.vy = 3.4; f.vz = 5.6; let up = 0; run(4, () => { up = Math.max(up, f.j[1]); }); ok('踢下城牆會摔到牆外', up > 7 && f.j[1] < 1 && f.j[2] > -2.8, `${up.toFixed(1)}>${f.j[1].toFixed(1)}`); }
  // 傷兵
  const MD = await import('../js/medic.js'), down = (m, x, y, z, zone) => { Object.assign(m, { x, y, z, zone }); X.step(dt); do { m.dead = false; m.wound = null; if (!S.men.includes(m)) S.men.push(m); G.bodies = G.bodies.filter(b => b !== m); X.hurtMan(m, 9999, null); } while (!m.wound); };
  for (const st of [0, 1, 2, 3]) for (const [n, x, y, z, zone] of [['牆上', 17, L.WALLH[st > 2 ? 1 : 0], -4.5, 'R'], ['城門頂', 0, [4.4, 8, 9.4, 9.4][st], -4.4, 'top'], ['內院', -5, 0, -11, 'yard']]) {
    put(st, { home: 1 }, [], true, [['archer', 'WL2'], ['sword', 'Y1'], ['archer', 'WR2']]); const p = S.men[0], o = S.men[1]; down(p, x, y, z, zone); let float = 0, pulled = 0, far = 0; run(54, () => { if (p.wound && p.wound.by && !p.wound.lay) { pulled++; const m = p.wound.by; if (m.act === 'drag') far = Math.max(far, Math.hypot(p.j[9] - m.x, p.j[11] - m.z)); if (p.j[1] < RX.floorY(p.j[0], p.j[1], p.j[2]) - .3) float++; } return !p.wound || p.wound.done; });
    ok(`${NAME[st]}：${n}的傷兵會被拖回帳篷包紮`, p.wound && p.wound.done && pulled > 30 && far < 2.2 && float < 3 && Math.abs(p.j[1] - .4) < .5, `剩${p.wound ? p.wound.t.toFixed(0) : 0}秒 離手${far.toFixed(1)}`); }
  { put(1, { home: 1 }, [], true, [['sword', 'Y1'], ['archer', 'WR2']]); const p = S.men[1], m = S.men[0]; m.hp = 9999; const enemy = () => { G.spawn = [{ t: 0, kind: 'militia', x: 0 }, ...foe]; X.step(dt); const f = G.foes[G.foes.length - 1]; Object.assign(f, { zone: 'yard', goal: 'gate', y: 0, sp: 0, dmg: 0, hp: 60 }); return f; };
    down(p, -4, 0, -11, 'yard'); let f = enemy(); f.hp = 9e9; f.x = -4; f.z = -13; run(6); const wait = !p.wound.by && !p.wound.lay; f.hp = 1; run(20, () => m.med && m.act === 'drag' && p.wound.by); run(1); const grab = p.wound.by === m; f = enemy(); f.x = m.x; f.z = m.z - 3; X.step(dt); X.step(dt); const drop = !p.wound.by && !m.med; run(15, () => f.dead); const won = f.dead; run(40, () => !p.wound || p.wound.done); ok('敵人在旁邊就先打，打完再回去拖', wait && grab && drop && won && p.wound && p.wound.done, [wait, grab, drop, won, p.wound && p.wound.done].join(' ')); }
  { put(1, { home: 1 }, [], true, [['archer', 'WR2'], ['sword', 'Y1']]); const p = S.men[0]; S.men.length = 1; down(p, 17, 3.4, -4.5, 'R'); run(MD.BLEED + 3); ok('沒人救會撐不住', !p.wound && p.rag.sleep && !S.hurt.length); }
  { put(1, { home: 1 }, [], false, [['archer', 'WR2'], ['sword', 'Y1']]); const p = S.men[0]; p.kills = 7; S.captain = p.seed; down(p, 17, 3.4, -4.5, 'R'); const end = () => { G.spawn = []; G.foes = []; for (let i = 0; i < 4 / dt && !G.day; i++) X.step(dt); }; end(); const a = S.hurt.length === 1 && G.ward.length === 1 && S.men.length === 1; X.load(); const b = S.hurt.length === 1; X.startWave(); end(); const q = S.men.find(m => m.name === p.name); ok('傷兵休養一波，存檔後照樣歸隊，戰績還在', a && b && !S.hurt.length && q && q.at.g === 'wR' && Math.hypot(q.x - p.at.x, q.z - p.at.z) < .1 && q.kills === 7);
    ok('隊長休養不列陣亡，歸隊仍保留職務與參戰紀錄', q && q.seed === S.captain && q.served === 1 && !S.memorial.length);
    const w = L.POSTS.find(p => p.id === 'WR2'), apart = () => S.men.every(m => S.men.every(o => o === m || Math.hypot(o.x - m.x, o.z - m.z) > .75 || Math.abs(o.y - m.y) > 1)); S.hurt.push({ at: { x: w.x, z: w.z, g: 'wR' }, kind: 'archer', name: '測試', kills: 0, seed: .4, n: 0 }); MD.rejoin(); const c = S.men.find(m => m.name === '測試'); ok('位置有人就站到旁邊', c && c.at.g === 'wR' && apart());
    // 擺人、集合、上限、升階、舊存檔
    X.load(true); S.gold = 9999; let n = 0; while (X.hire(n % 2 ? 'sword' : 'archer')) n++; const full = S.men.length === X.cap() && S.men.slice(2).every(m => m.zone === 'yard') && apart();
    const T = L.tiles(), bad = []; for (let i = 0; i < 300; i++) { const t = T[Math.random() * T.length | 0], m = S.men[i % S.men.length]; X.put(m, { x: t[0], z: t[2], g: t[3] }); if (!apart() || !L.standAt(m.at) || Math.abs(L.standAt(m.at)[0] - m.y) > .01) bad.push(t[3]); }
    const pos = S.men.map(m => [m.x, m.z] + ''); X.save(); X.load(); const kept = pos.join('|') === S.men.map(m => [m.x, m.z] + '').join('|'); for (let s = 1; s < 4; s++) { S.gold = 9999; X.buy('watchL'); X.ascend(); X.buy('barracks'); if (!apart() || S.men.some(m => !L.standAt(m.at))) bad.push('階' + s); }
    ok('雇來先集合，任意擺放、升階都站得住，位置會記住', full && !bad.length && kept, [n, full, kept, bad.slice(0, 5)].join(' ')); X.load(true); X.hire('archer'); X.hire('sword'); X.muster(); ok('自動就位', S.men.every(m => !m.raw) && S.men[2].zone === 'top' && S.men[3].zone !== 'yard', S.men.map(m => m.zone).join());
    localStorage.setItem('castle2', JSON.stringify({ v: 2, stage: 1, wave: 3, gold: 5, men: [{ post: 'WL2', kind: 'archer', name: '舊兵', kills: 3, seed: .2 }], hurt: [{ post: 'Y1', kind: 'sword', name: '舊傷', n: 1, seed: .3 }] })); X.load(); ok('舊存檔讀得進來', S.men.length === 1 && S.men[0].zone === 'L' && S.hurt.length === 1 && G.ward.length === 1); }
  for (const st of [0, 1, 2, 3]) { // 點擊命令
    put(st, { home: 1 }); const W = L.wallTop(), P = [[17, W, -4.4], [-17, W, -4.4], [6, 0, -11], [L.HERO.x, L.HERO.y, L.HERO.z], ...(st > 1 ? [[-7, 11, -2]] : []), ...(st > 2 ? [[23.5, 9, -6.2]] : [])], miss = [];
    for (const p of P) { Q.order({ k: 'go', p: { x: p[0], y: p[1], z: p[2] } }); run(25, () => !G.order); if (Math.hypot(G.hero.x - p[0], G.hero.z - p[2]) > .3 || Math.abs(G.hero.y - p[1]) > .3) miss.push(p); }
    put(st, { x: 0, y: 0, z: -11, zone: 'yard' }, [{ t: 0, team: 'ladder', side: 'R', wx: 16.5 }]); run(60, () => { G.hero.hp = 100; return G.ladders.some(l => l.up > .3); }); Q.answer('l16.5'); run(20, () => { G.hero.hp = 100; return G.hero.ladders; }); const lad = G.hero.ladders;
    put(st, { x: 0, y: 0, z: -11, zone: 'yard' }, [0, 1].map(i => ({ t: 0, kind: 'militia', x: i * 3 }))); run(3); Q.order({ k: 'foe', f: G.foes[1] }); run(60, () => { G.hero.hp = 100; return S.kills > 1; }); const kill = S.kills;
    put(st, { home: 1 }); G.doorHp = 60; Q.answer('d'); run(25, () => G.doorHp > 100); const door = G.doorHp > 100; let w = 1; if (st) { put(st, { home: 1 }); Q.order({ k: 'mach', id: 'winch' }); run(25, () => !G.order); w = G.portWant; }
    Q.order({ k: 'go', p: { x: 6, y: 0, z: -11 } }); run(.3); I.x = 1; run(.1); rel(); ok(`${NAME[st]}：點哪走哪，點梯子推、點敵人打、點機械操作，鍵盤可接手`, !miss.length && lad && kill > 1 && door && w === 1 && !G.order, [miss.join('/'), lad, kill, door, w].join(' ')); }
  for (const st of [0, 1, 2, 3]) { X.load(true); X.setStage(st); S.gold = 999; Q.start(true); S.men.length = 0; const y = X.hire('archer'); X.startWave(); G.spawn = [0, 1, 2, 3].map(i => ({ t: 0, kind: 'militia', x: i * 4 - 6, sp: .5 })).concat(foe); run(35, () => y.shots > 0); ok(`${NAME[st]}：沒排的弓箭手會自己上牆射箭`, y.shots > 0 && y.zone !== 'yard', y.zone); }
  for (const st of [0, 3]) { // 支援：雲梯還沒架好就過去等，多個敵人進城會各找各的打
    put(st, { home: 1 }, [{ t: 0, team: 'ladder', side: 'R', wx: 16.5 }], true, [['sword', 'Y1'], ['sword', 'Y2'], ['sword', 'SL1']]); const early = run(45, () => S.men.some(m => m.zone === 'R') && !G.ladders.some(l => l.up >= 1)) === true;
    put(st, { home: 1 }, [0, 1, 2, 3].map(i => ({ t: 0, kind: 'militia', x: i })), true, [['sword', 'SL1'], ['sword', 'SR1'], ['sword', 'SL2'], ['sword', 'SR2']]); run(.3); G.foes.forEach((f, i) => Object.assign(f, { zone: 'yard', goal: 'gate', x: [-12, 12, -6, 6][i], z: -10.5, y: 0, sp: 0, dmg: 0 })); run(1.2); const hunt = new Set(S.men.map(m => m.hunt).filter(Boolean)).size; run(35, () => S.kills > 3); ok(`${NAME[st]}：守軍會先去支援，也會下牆找敵人打`, early && hunt > 1 && S.kills > 3, `${early} ${hunt} ${S.kills}`); }
  { put(1, { home: 1 }, [{ t: 0, team: 'ladder', side: 'R', wx: 16.5 }, { t: 0, kind: 'knight', x: 16 }]); run(60, () => { for (const f of G.foes) if (!f.team) f.goal = 'climb'; return G.ladders.some(l => l.up > .3); }); G.foes.filter(f => f.team).forEach(f => X.killFoe(f)); S.men.length = 0; run(6); const f = G.foes.find(f => !f.dead); ok('架梯的人死光，排隊的敵人會改攻城門', !G.ladders.length && f && f.goal === 'gate', f && f.goal); }
  { X.load(true); S.gold = 9999; const c0 = X.cap(); ok('木寨限兩格，選址不可覆蓋或越界', X.plotLimit() === 2 && X.buy('farm',1) && !X.buy('homes',1) && !X.buy('homes',2) && X.buy('homes',0) && !X.buy('mill'));
    X.load(); ok('木寨民居增加兩名守軍上限', X.cap() === c0 + 2); ok('讀檔保留指定地塊', S.plots[1] === 'farm' && S.plots[0] === 'homes');
     ok('基地：沒升到石門就買不到採石場', !X.buy('quarry') && !X.buy('market'));
    X.setStage(1); X.buy('mill'); X.buy('lumber');
    ok('石門開四格，原地升級不需新地', X.freePlot() < 0 && X.buy('lumber') && S.plots.filter(Boolean).length === 4);
    ok('基地：麥田、民居、磨坊每波送錢', X.harvest().map(a => a[1]).join() === '39,20', X.harvest().join());
    const w = X.price('stakes'), g = S.gold; X.buy('stakes'); ok('基地：伐木場讓強化便宜', w < X.UP.stakes.cost[0] && g - S.gold === w, w);
    const money = S.gold; ok('拆木材坊退回原價一半並移除折扣', X.demolish(3) && S.gold === money + 62 && X.price('watchL') === X.UP.watchL.cost[0]);
    X.buy('quarry'); const p = X.stagePrice(2), q = S.gold; X.ascend(); ok('基地：採石場讓升階便宜', p < X.STAGES[2].cost && q - S.gold === p, p);
    let r = null; const d0 = X.hooks.dawn; X.hooks.dawn = x => r = x; X.buy('smithy'); X.startWave(); G.spawn.length = 0; G.waveKills = 20; const e = S.gold; run(4, () => G.day); X.hooks.dawn = d0; ok('基地：守住一波就收成，鐵匠鋪不再給錢', r && r.crop.length === 2 && S.gold - e === r.bonus + 59, r && r.crop.join(' ')); }
  { X.load(true); X.setStage(3); S.wave = 8; X.startWave(); G.hero.hp = 1e9; let two = 0, wide = 0, near = 0, all = 0; run(45, () => { G.hero.hp = 100; const t = G.teams.filter(t => t.kind === 'ladder'); if (new Set(t.map(t => t.wx)).size < t.length) two++; const F = G.foes.filter(f => !f.dead && !f.team && f.zone === 'field' && f.z > 20 && f.z < 50); if (F.length > 12) { all++; const x = F.map(f => f.x); if (Math.max(...x) - Math.min(...x) > 26) wide++; if (F.filter(f => F.some(o => o !== f && Math.hypot(o.x - f.x, o.z - f.z) < .6)).length > F.length * .15) near++; } }); ok('敵人散開前進，不疊在一起；每架雲梯各有位置', all > 50 && wide > all * .8 && near < all * .1 && !two, [all, wide, near, two].join(' ')); }
  {
    X.load(true); const plan = S.campaign.join(), hp = X.maxDoor();
    ok('每三波輪換三種戰術', [1, 4, 7].every(i => new Set(S.campaign.slice(i, i + 3)).size === 3));
    ok('木寨限一格，重門增耐久並扣款', X.specialize('gate') && G.doorHp === hp + 100 && S.gold === 90 && !X.specialize('arrow'));
    X.load(); ok('讀檔保留軍情與專長', S.campaign.join() === plan && X.pathLevel('gate') === 1 && G.doorHp === hp + 100);
    X.setStage(2); S.gold = 59;
    ok('不足款不能選', !X.specialize('trade'));
    S.gold = 200; ok('升階能混搭', X.specialize('trade') && X.specialize('arrow'));
    X.startWave(); G.spawn = []; const before = S.gold; run(4, () => G.day);
    ok('商路收入隨勝利發放', G.day && S.gold === before + 82);
    for (const tactic of ['rush', 'flank', 'bows']) {
      X.load(true); S.wave = 6; S.campaign[6] = tactic; const w = X.waveOf(6);
      X.startWave(); const count = k => G.spawn.filter(a => a.kind === k || a.team === k).length;
      ok('軍情符合出兵 ' + tactic, count('bow') === w.bows && count('ladder') === w.ladders && count('ram') === w.r &&
        (G.spawn.find(a => a.team === 'ram').t === 5) === (tactic === 'rush') &&
        (G.spawn.find(a => a.team === 'ladder').t < 4) === (tactic === 'flank') &&
        (w.bows > 14) === (tactic === 'bows') && !X.specialize('gate'));
    }
  }
  {
    X.load(true); X.setStage(1); S.gold = 500;
    X.specialize('gate'); X.specialize('gate');
    ok('堅壁木柵只減速城前敵人', X.slowAt(L.LAY.screenZ) === .7 && X.slowAt(20) === 1);
    X.load(true); X.setStage(1); S.gold = 500;
    X.specialize('trade'); X.specialize('trade');
    ok('商街折扣按實際成交價扣款', X.price('farm') === 34 && X.buy('farm') && S.gold === 346);
    X.load(true); X.setStage(1); S.gold = 500;
    X.specialize('arrow'); X.specialize('arrow'); X.load(); Q.start(false);
    S.men = []; const archer = X.hire('archer', 'TL1');
    ok('雙角箭塔讀檔後可駐兵', S.up.watchL && S.up.watchR && archer && archer.y === L.WATCHH);
    X.startWave(); G.spawn = [0,1,2].map(i => ({ kind: 'militia', t: 0, x: -24 + i, z: 41 }));
    const shots = []; run(17, () => { if (archer.shots > shots.length) shots.push(G.t); return shots.length === 2; });
    ok('駐塔射手連射', shots.length === 2 && shots[1] - shots[0] < .6, shots);
  }
  {
    X.load(true); const plan = S.campaign.join();
    ok('預設獸人，白天可切換人類', S.orcs && X.toggleEnemy());
    X.load(); X.startWave(); G.spawn = [{ t: 0, kind: 'militia', x: 0 }]; X.step(dt);
    ok('切換保留軍情及存檔，戰中鎖定陣營', !G.foes[0].orc && !X.toggleEnemy() && S.campaign.join() === plan);
    X.load(); X.toggleEnemy(); X.startWave();
    G.spawn = [{ t: 0, kind: 'knight', x: 5 }, { t: 0, kind: 'bow', x: -5 }, { t: 0, team: 'ram' }];
    X.step(dt);
    ok('獸人勇士比獵手寬壯，攻城隊也換裝', G.foes.every(f => f.orc) && G.foes[0].build > G.foes[1].build && G.teams[0].crew.length === 4);
    const crew = [...G.teams[0].crew]; G.teams[0].hp = 0; X.step(dt);
    ok('攻城槌破碎時震倒扛槌者', crew.every(f => f.kd > 0 && !f.team));
  }
  {
    X.load(true);
    ok('城名與旗幟驗證', !X.heraldry('  ', 1) && !X.heraldry('城', 9) && X.heraldry('松風堡', 2));
    const lead = S.men[0];
    ok('新兵不得任命', !X.appoint(lead));
    lead.kills = 5; X.appoint(lead); X.load();
    const [c, m] = S.men;
    ok('城名、旗幟、隊長存檔', S.banner === 2 && S.castleName === '松風堡' && S.captain === c.seed);
    X.startWave(); G.spawn = [];
    ok('戰鬥中不能換隊長或旗幟', !X.appoint(null) && !X.heraldry('改名', 0));
    Object.assign(m, {x:c.x, y:c.y, z:c.z});
    const hp = m.hp; X.hurtMan(m, 10);
    ok('隊長只掩護附近同袍', m.hp === hp - 8 && !X.protectedByCaptain(c) && !X.protectedByCaptain({...m, x:c.x+7}));
    X.hurtMan(c, 1000); c.wound = null;
    m.kills = 5;
    const dawn = X.hooks.dawn; let report;
    X.hooks.dawn = r => report = r; run(4, () => G.day); X.hooks.dawn = dawn;
    ok('戰報記錄晉升和犧牲', report?.promoted.length === 1 && report.lost[0] === c.name);
    X.load();
    ok('陣亡隊長留名、撤銷任命', S.captain === null && S.memorial[0]?.served === 1 && S.memorial[0].wave === 1 && S.men[0].served === 1);
    X.load(true); ok('新局清空紀錄', !S.memorial.length && !S.banner);
  }
  {
    X.load(true); S.gold = 9999; X.buy('homes'); X.buy('farm');
    while (X.hire('archer')) {}
    ok('民居拆除不得超額', !X.demolish(0));
    X.startWave(); ok('開戰後不得拆建', !X.demolish(1) && !X.buy('farm'));
    const old = JSON.parse(db.castle2); delete old.plots;
    for (const k of X.estates) old.up[k] = 1;
    old.stage = 3; db.castle2 = JSON.stringify(old); X.load();
    ok('舊存檔保留七座，拆除額外地塊後恢復上限', new Set(S.plots).size === 7 && X.demolish(6) && X.freePlot() === -1);
  }
  { // 內院房屋的用途
    const base = (st, ...L) => { X.load(true); X.setStage(st); S.gold = 9999; for (const k of L) X.buy(k); }, dawn = X.hooks.dawn; let rep; X.hooks.dawn = r => rep = r;
    base(1, 'farm', 'mill'); const m = S.men[0], hp = m.max; ok('留糧不賣錢，守軍體力更高，可以反悔', E.choose('farm', 'store') && !X.harvest().length && Math.abs(m.hp / hp - 1.15) < 1e-6 && E.choose('farm', 'sell') && Math.abs(m.hp - hp) < 1e-6 && X.harvest()[0][1] === 39);
    ok('沒蓋的房子和亂填的用途不能選', !E.choose('smithy', 'arrow') && !E.choose('farm', 'x'));
    E.choose('farm', 'store'); X.load(); ok('讀檔保留用途', E.using('farm', 'store')); for (const bread of [true, false]) { base(1, 'farm', 'mill'); E.choose('farm', bread ? 'store' : 'sell'); Q.start(false); X.startWave(); G.spawn = []; const w = S.men[0], name = w.name; w.hp = 0; X.hurtMan(w, 1); w.wound = { t: 50, by: null, bed: -1, lay: 0, tend: 0, done: 1 }; run(4, () => G.day); ok(bread ? '有麵包：傷兵當晚歸隊' : '沒麵包：傷兵休養一波', G.day && S.men.some(m => m.name === name) === bread && S.hurt.length === (bread ? 0 : 1) && rep.back.includes(name) === bread); }
    ok('戰鬥中不能改用途', (X.startWave(), !E.choose('farm', 'store')));
    base(1, 'smithy'); const hurt = kind => { const m = { ...X.S.men[0], kind, hp: 100, seed: 9 }; X.hurtMan(m, 10); return 100 - m.hp; }; const p0 = E.pierce(); E.choose('smithy', 'shield'); ok('鐵匠鋪：破甲箭打重甲更痛，加固盾牌只保護步兵', p0 > .5 && E.pierce() === .32 && Math.abs(hurt('sword') - 8.5) < 1e-6 && hurt('archer') === 10);
    base(1, 'lumber'); Q.start(false); X.startWave(); G.spawn = [...foe]; X.step(dt); ok('木材坊多備修門木料', G.wood === 240, G.wood);
    base(1, 'quarry', 'quarry', 'murder'); X.startWave(); X.dropStones(); ok('石料坊的石塊更大', G.stones.every(s => s.r >= .28) && E.stoneK() === 1.4);
    base(1, 'market', 'farm'); const n = S.men.length, g = S.gold; ok('傭兵付錢才來，一天只請一位', E.invite('merc') && S.gold === g - 40 && !E.invite('mason') && !X.canRemove(S.plots.indexOf('market'))); X.startWave(); G.spawn = []; const mc = S.men.filter(m => m.merc); mc[0].kills = 99; const more = S.men.length; X.hurtMan(mc[1], 9999); run(4, () => G.day); ok('傭兵只幫一波，不進名冊和帳篷', more === n + 2 && S.men.length === n && !S.memorial.length && !S.hurt.length && !S.guest);
    E.invite('mason'); const at = S.plots.indexOf('farm'), g1 = S.gold; X.demolish(at); const g2 = S.gold; X.buy('farm', at); const g3 = S.gold; X.demolish(at); ok('工匠只有第一次拆房全額退款', g2 - g1 === 40 && S.gold - g3 === 20 && !E.invite('merc'));
    base(3, 'market', 'farm'); S.paths = ['trade', 'trade', 'trade', 'trade']; E.invite('mason'); ok('有商路折扣時，拆建也賺不到錢', X.refund(S.plots.indexOf('farm')) <= X.UP.farm.cost[0] * .75);
    { const heard = [], sfx = X.hooks.sfx; X.hooks.sfx = (k, o) => heard.push([k, o]);
      base(1, 'smithy', 'homes', 'market', 'quarry'); E.choose('smithy', 'shield'); E.invite('merc'); Q.start(false); X.startWave(); G.spawn = []; X.hurtMan(S.men.find(m => m.kind === 'sword'), 40); S.men.find(m => m.merc).kills += 3; E.tally('aide', 2); E.tally('stone', 4); run(4, () => G.day);
      ok('戰報說出每棟房子的功勞，沒幫上忙的不提', rep.houses.map(h => h[0]).join() === 'homes,smithy,quarry,market' && /6 點/.test(rep.houses[1][1]) && /3 人/.test(rep.houses[3][1]), rep.houses.map(h => h[1]).join(' ')); X.startWave(); G.spawn = []; run(4, () => G.day); ok('隔天重新計算', !rep.houses.length);
      put(0, { home: 1 }, [0, 1, 2, 3, 4].map(i => ({ t: 0, kind: 'militia', x: 16 + i * .1 }))); G.ladders.push({ x: 16.5, side: 'R', up: 1, push: 0, h: 4.5, tz: -2.95, len: 5 }); run(.2); heard.length = 0; const F = G.foes.filter(f => !f.dead); F.forEach((f, i) => Object.assign(f, { zone: 'climb', goal: 'climb', lad: G.ladders[0], s: .9 - i * .31 })); run(5); const B0 = heard.filter(h => h[0] === 'bell'); ok('敵人上牆敲一次警鐘，聲音帶著位置', B0.length === 1 && B0[0][1].x > 10, B0.length); X.hooks.sfx = sfx; }
    X.hooks.dawn = dawn;
    for (const st of [0, 3]) { base(st, 'homes'); S.men.length = 0; const w = X.hire('sword', 'SL1'); Q.start(true); X.startWave(); G.spawn = [...foe]; X.hurtMan(w, 9999); w.wound = { t: 55, by: null, bed: -1, lay: 0, tend: 0, done: 0 }; run(54, () => (G.hero.hp = 100, w.wound && w.wound.done)); ok(`${NAME[st]}：沒有守軍時，村民會把牆上的傷兵抬回帳篷`, w.wound && w.wound.done && G.aides.length === 1, w.wound && w.wound.t | 0); }
  }
  // 牆頂木棚和外挑牆頂
  { const H = await import('../js/wall.js'), mob = (n, x) => Array.from({ length: n }, (_, i) => ({ t: i * .3, kind: 'militia', x: x + i % 4 - 1.5 })), rise = n => () => { S.up.hoard = n; X.setStage(S.stage); S.men.length = 0; };
    X.load(true); S.gold = 9999; const lv = []; for (const st of [0, 1, 2, 3]) { X.setStage(st); while (X.buy('hoard')); lv.push(S.up.hoard); } ok('木棚每一級要等對的階段', lv.join() === '1,2,2,3', lv.join());
    for (const [st, n] of [[1, 2], [3, 3]]) {
      put(st, { x: -15, y: L.wallTop(), z: -4.5, zone: 'L' }, [{ t: 0, team: 'ladder', side: 'R' }, { t: 0, team: 'ladder', side: 'R' }, { t: 9, team: 'ladder', side: 'R' }, ...mob(12, 16)], true, [['sword', 'SR1'], ['sword', 'SR2'], ['archer', 'WR2']], rise(n));
      const LX = new Set(); let through = 0, rock = 0, did = 0; run(100, () => { G.hero.hp = 100; for (const m of S.men) m.hp = m.max; did = Math.max(did, G.crewDid.drop || 0); for (const f of G.foes) if (!f.team && f.goal === 'gate') f.goal = 'climb'; for (const l of G.ladders) LX.add(Math.abs(l.x)); for (const m of [...S.men, ...G.foes]) if (!m.dead && (m.zone === 'L' || m.zone === 'R') && m.z > -3.5 && Math.abs(m.y - L.wallTop()) < .5 && !LX.has(Math.abs(m.x)) && !L.LAY.bays.some(b => Math.abs(b - m.x) < .76)) through++; if (S.men.some(m => m.rock && L.bayOf(m) !== null)) rock = 1; });
      ok(`${NAME[st]}：守軍會走進外挑棚搬石頭砸牆腳`, rock && did > 1, `丟 ${did} 次`); ok(`${NAME[st]}：雲梯只架在棚子之間，人不會穿過牆頂`, LX.size > 1 && [...LX].every(x => L.GAPS.includes(x)) && !through, `${[...LX]} ${through}`);
      put(st, { x: 15.05, y: L.wallTop(), z: -2.3, zone: 'R' }, mob(3, 15), false, [], rise(n)); run(.1); for (const f of G.foes) Object.assign(f, { x: 15, z: 1 }); const c = Q.can(), g0 = G.stones.length; press(true); X.step(dt); rel(); ok(`${NAME[st]}：城主站進棚裡能砸牆腳`, c.k === 'drop' && G.stones.length > g0, c.t);
      put(st, { x: -15, y: L.wallTop(), z: -4.5, zone: 'L' }, mob(1, 16.5), false, [], rise(n)); run(.1); const f = G.foes[0], l = { x: 16.5, side: 'R', up: 1, push: 0, h: L.wallTop() + 1.1, tz: -2.95, len: L.wallTop() + 1.7 }; G.ladders.push(l); Object.assign(f, { zone: 'climb', lad: l, s: .75, hp: 999 }); X.step(dt); H.toss(15.05, G.hero); let lo = 1; run(1.5, () => { lo = Math.min(lo, f.s); }); ok(`${NAME[st]}：石頭砸得到梯子上的人，會滑下一截`, lo < .6 && f.hp < 999, lo.toFixed(2));
      put(st, { x: 15.05, y: L.wallTop(), z: -2.3, zone: 'R' }, [], false, [], rise(n)); let out = 0, been = 0, left = 0; for (let i = 0; i < 6000; i++) { if (i % 20 === 0) { const a = Math.random() * 6.3; I.x = Math.cos(a); I.z = Math.sin(a) + (i % 40 ? .5 : 0); } X.step(dt); if (!on(G.hero.x, G.hero.y, G.hero.z, 1)) out++; if (L.bayOf(G.hero) !== null) been = 1; else left = 1; } rel(); ok(`${NAME[st]}：城主在棚子進出不會掉出去`, !out && been && left, `${out} ${been} ${left}`); } }
  // 城門樓的守門人
  { const W = await import('../js/gate.js'), rush = (up, n = 9) => { X.load(true); X.setStage(1); S.gold = 9999; for (const k of up) X.buy(k); Q.start(false); S.men.length = 0; Object.assign(G.hero, { x: -18, z: -12, y: 0, gy: 0, zone: 'yard' }); X.startWave(); G.spawn = Array.from({ length: n }, (_, i) => ({ t: i * .25, kind: i % 3 ? 'militia' : 'shield', x: i % 5 - 2 })); }, jobs = () => G.warders.map(o => o.job).join();
    rush(['inner', 'murder', 'gloop', 'gloop']); const inner = [], port = []; let caught = 0, up = 0, ks = 0, kl = 0, stray = 0, idle = G.warders.every(o => o.y < 5);
    run(150, () => { G.doorHp = 999; if (G.innerWant && !inner.length) inner.push(G.t); if (G.portWant && !port.length) port.push(G.t); if (port.length && !G.portWant && G.portHp > 0) up = 1; caught = Math.max(caught, G.trapped); ks = Math.max(ks, W.wardersKills('stone')); kl = Math.max(kl, W.wardersKills('loop')); for (const o of G.warders) if (Math.abs(o.x) > (o.y > 4 ? 2.2 : 5.3) || o.z > -.9 || o.z < -8.2) stray++; });
    ok('守門人先放內閘、再放外閘，把敵人困在通道裡', inner[0] < port[0] && caught > 0, `隔 ${(port[0] - inner[0]).toFixed(1)} 秒，困住 ${caught} 人`); ok('石工從殺人孔砸、弓弩手從兩側射，都有打倒人', ks > 0 && kl > 0, `${ks} ${kl}`); ok('通道清空後守門人把外閘絞上來', up === 1 || G.day); ok('守門人不會走出房間', !stray && idle, stray);
    const day = () => { X.load(true); X.setStage(1); S.gold = 9999; const n = [jobs()]; for (const k of ['murder', 'gloop', 'gloop']) { X.buy(k); n.push(jobs()); } return n; }; const L = day(); ok('買了殺人孔和箭孔才有石工和弓弩手，而且不佔兵額', L[0] === 'keeper' && L[1] === 'keeper,stone,stone' && L[3].split(',').length === 7 && X.force() === S.men.length, L.join(' '));
    rush([]); G.innerHp = 0; run(6); togg(); function togg() { Object.assign(G.hero, MACH.winch, { gy: MACH.winch.y }); } const p = G.portWant; press(true); run(.3); rel(); ok('城主親自操作絞盤時，守門人不搶', G.portWant !== p && !G.keeperPort); X.setStage(0); ok('木寨沒有城門樓，也沒有守門人', !G.warders.length); }
  // 外牆失守後退守主塔
  { put(1, { home: 1 }, [], false, [['sword', 'Y1']]); S.men[0].x = 15; S.men[0].hp = 1e6; G.doorHp = G.portHp = 0; Object.assign(G.hero, { x: -18, z: -12, y: 0, gy: 0, zone: 'yard', hp: 1e6 }); G.spawn = Array.from({ length: 12 }, (_, i) => ({ t: 0, kind: 'militia', x: i % 5 - 2 })); let most = 0, gone = 0, broke = 0;
    run(150, () => { for (const f of G.foes) f.hp = 1e6; S.men.length = 0; G.hero.hp = 1e6; G.hero.x = -18; G.hero.z = -12; most = Math.max(most, G.foes.filter(f => f.siege && Math.hypot(f.x, f.z - D.DOORZ()) < 3).length); if (G.fell && !G.over && G.keepHp < D.maxKeep()) gone = 1; if (G.keepHp > 0 && G.over) broke = 1; });
    ok('城門破了戰鬥繼續，主塔被攻破才落敗，塔門前最多六人', gone && !broke && G.over && G.keepHp <= 0 && most > 2 && most <= D.FRONT, `${most} 人`); }
  { put(1, { home: 1 }); Object.assign(G.hero, MACH.keep, { zone: 'yard', gy: 0 }); G.keepHp = 100; X.step(dt); const k = Q.can().k; press(k === 'keep'); run(3); rel(); ok('城主能修塔門，花共用的木料', k === 'keep' && G.keepHp > 140 && G.wood < 200, G.keepHp | 0); }
  { put(1, { home: 1 }, foe, true, [['sword', 'Y1']]); Object.assign(G.hero, { x: -18, z: -12, y: 0, gy: 0, zone: 'yard' }); G.keepHp = 100; run(25); ok('敵人不在時守軍會去補塔門', G.keepHp > 130, G.keepHp | 0); }
  { put(1, { home: 1 }, [{ t: 0, kind: 'militia', x: 0 }]); X.step(dt); S.up.kloop = 1; D.garrison(); const f = G.foes[0]; Object.assign(f, { zone: 'yard', x: 1, y: 0, z: -12 }); Object.assign(G.hero, { x: -18, z: -12, y: 0, gy: 0, zone: 'yard' }); run(40, () => f.dead); ok('塔身箭孔會射倒進城的敵人', f.dead && G.loops.length === 2 && G.loops.some(l => l.kills)); }
  { X.load(true); X.setStage(0); S.gold = 9999; const a = X.buy('kwall'); X.setStage(1); const b = X.buy('kwall'), c = X.buy('kwall'); X.setStage(2); const d = X.buy('kwall'); X.load(); ok('主塔強化每升一階多開一級，會存檔', !a && b && !c && d && S.up.kwall === 2); }
  { X.load(true); X.setStage(3); S.gold = 9999; S.men.length = 0; const m = X.hire('sword', 'Y1'), a = [m.max, D.attack(), D.haste(), D.maxKeep()]; for (const k of D.WORKS) X.buy(k); const z = [m.max, D.attack(), D.haste(), D.maxKeep()]; ok('主塔強化馬上提高守軍體力、攻擊、出手速度和主塔耐久', z.every((v, i) => v > a[i] * 1.05) && m.hp === m.max && G.keepHp === D.maxKeep(), z.map(v => +v.toFixed(2)).join(' ')); }
  // 主塔
  { const base = st => { X.load(true); X.setStage(st); S.gold = 999; }, end = () => { X.startWave(); G.spawn = []; run(4, () => G.day); };
    base(1); const a = D.choose('base', 'x') || D.choose('base', 'feast') || D.choose('hall', 'feast'), b = D.choose('base', 'cellar'), c = D.choose('base', 'armory'); X.load(); ok('主塔每層二選一，沒蓋好的不能選，選了不能換，會存檔', !a && b && !c && D.has('cellar') && !D.openFloors().length);
    { const d = JSON.parse(localStorage.getItem('castle2')); for (const k of ['rooms', 'captain2', 'dug']) delete d[k]; localStorage.setItem('castle2', JSON.stringify(d)); X.load(); ok('舊存檔也能補選主塔房間', D.openFloors().length === 1 && D.choose('base', 'cellar')); }
    S.wave = 2; X.save(); const g = S.gold; X.startWave(); const inWar = D.choose('base', 'armory'); G.over = true; const p1 = D.retry(), g1 = S.gold; X.startWave(); G.over = true; const p2 = D.retry(); ok('地窖：落敗重來時拿得到錢，同一波只有一次', !inWar && p1 === 90 && g1 === g + 90 && p2 === 0 && S.gold === g1 && D.retry() === 0, [p1, p2]);
    base(1); const old = X.hire('archer', 'WL1'); D.choose('base', 'armory'); const vet = X.hire('archer', 'WL2'); ok('軍械庫：新來的是老兵，原本的不變', !X.rank(old) && X.rank(vet) === 1 && X.appoint(vet)); X.load(); const v2 = S.men.find(m => m.name === vet.name); X.startWave(); G.spawn = []; X.hurtMan(v2, 9999); v2.wound = { t: 55, by: null, bed: -1, lay: 0, tend: 0, done: 0 }; run(4, () => G.day); X.load(); end(); const v3 = S.men.find(m => m.name === vet.name); ok('老兵存檔、休養後還是老兵', X.rank(v2) === 1 && v3 && X.rank(v3) === 1);
    base(2); D.choose('hall', 'feast'); const n = S.men.length; let joined, more = 0; const dawn = X.hooks.dawn; X.hooks.dawn = r => { joined = r.joined; }; const party = () => { S.wave = 0; end(); return joined; };
    for (let i = 0; i < 60 && !more; i++) if (party()) more = S.men.length === n + 1 && S.men[n].raw; while (X.force() < X.cap()) { S.gold = 999; X.hire('sword'); } const full = X.force(); let extra = 0; for (let i = 0; i < 12; i++) if (party()) extra++; ok('宴會廳會吸引人投奔，兵額滿了就不會', more && X.force() === full && !extra, `${n}>${S.men.length}`); X.hooks.dawn = dawn;
    base(2); const no = D.forecast().length; D.choose('hall', 'council'); const f = D.forecast(); S.wave = 11; ok('議事廳多看後面兩波，最後一波不會出錯', !no && f.length === 2 && f[0].n === 1 && f[1].name === X.waveOf(2).name && !D.forecast().length);
    const nap = room => { put(3, { home: 1 }); S.rooms.lord = room; X.hurtMan(G.hero, 9999); let t = 0; run(9, () => { t += dt; return !(G.hero.down > 0); }); return [t, G.hero.hp]; }, slow = nap(null), fast = nap('chamber'); ok('寢室：城主更快起身，體力全滿', slow[0] > 5.5 && slow[1] < 80 && fast[0] < 3.3 && fast[1] >= 99, `${slow.map(Math.round)} / ${fast.map(Math.round)}`);
    base(3); S.men.length = 0; const [p, q, r] = ['WL1', 'WR3', 'WR2'].map(k => X.hire('archer', k)); p.kills = q.kills = r.kills = 9; X.appoint(p); X.appoint(q); const one = S.captain === q.seed && !X.isCaptain(p); D.choose('lord', 'study'); X.appoint(p); const two = X.isCaptain(p) && X.isCaptain(q); r.x = q.x; r.z = q.z + 1; const safe = X.protectedByCaptain(r); X.load(); const kept = S.men.filter(X.isCaptain).length === 2; const w = S.men.find(m => m.name === q.name); X.relieve(w); ok('書房：兩位隊長都能掩護人，卸任只卸一位', one && two && safe && kept && S.men.filter(X.isCaptain).length === 1);
    put(3, { home: 1 }, [0, 1, 2, 3, 4].map(i => ({ t: 0, kind: 'militia', x: i })), false, [['xbow', 'K1'], ['archer', 'K2'], ['archer', 'K3']]); const K0 = [...S.men], y0 = K0.map(m => m.y); const max3 = (S.gold = 999, G.day = true, X.hire('archer')); X.put(max3, { x: 0, z: -20.2, g: 'donjon' }); const spill = max3.at.g; S.men.pop(); G.day = false; run(2); G.spawn = []; G.foes.forEach((f, i) => Object.assign(f, { x: 25 + i, z: 16, sp: 0, hp: 9e9, goal: 'gate' })); run(60, () => { Object.assign(G.hero, { hp: 100, down: 9 }); return K0.reduce((s, m) => s + (m.hits || 0), 0) > 2; }); ok('主塔頂站三個人，射得到城外', y0.every(y => y === L.KEEPH) && spill === 'yard' && K0.reduce((s, m) => s + (m.hits || 0), 0) > 2, K0.map(m => `${m.hits || 0}/${m.shots}`).join(' '));
    put(3, { home: 1 }, [], true, [['archer', 'K2'], ['sword', 'Y1']]); const top = S.men[0]; X.hurtMan(top, 9999); if (!S.men.length || !top.wound) top.wound = { t: 55, by: null, bed: -1, lay: 0, tend: 0, done: 0 }; const y1 = top.j[1]; run(54, () => top.wound && top.wound.done); ok('主塔頂的傷兵也救得回來', y1 > 15 && top.wound && top.wound.done, top.wound && top.wound.t | 0);
  }
  // 其他
  { X.load(true); S.gold = 100; const no = X.ascend(); S.gold = 300; const yes = X.ascend(), c1 = S.men[0]; ok('金幣夠才能升階，守軍跟著上城門，有人投奔', !no && yes && S.stage === 1 && S.men.length === 4 && S.gold === 80 && c1.y === 8); }
  { put(0, { home: 1 }, [0, 1].map(i => ({ t: 0, kind: 'militia', x: i })), false, [['archer', 'C1']]); const st = new Set(), m = S.men[0]; run(30, () => { st.add(m.st); }); ok('弓箭手會自己瞄準射箭', m.shots > 0 && ['nock', 'turn', 'draw', 'hold'].every(s => st.has(s)), [...st].join('>')); }
  { put(1, { home: 1 }, [0, 1].map(i => ({ t: 0, kind: 'militia', x: i }))); let fl = 0; run(70, () => { G.hero.hp = 100; fl ||= G.foes.some(f => f.goal === 'flee'); G.spawn = []; }); ok('剩兩三個敵人會潰逃，不會拖住戰鬥', fl && G.day); }
}

/** 城門外堡：走得到、外門擋得住、院子兩面射擊、守軍退回城門。 */
async function outer(X, L, Q, K, B) {
  const { S, G, LAY, I, press, rel, dt, on, put, run } = kit(X, L, Q, B), O = await import('../js/outer.js'), buy = n => () => { for (let i = 0; i < n; i++) X.buy('barb'); LAY.barb = S.up.barb; }, mob = (n, o = {}) => Array.from({ length: n }, (_, i) => ({ t: i * .15, kind: i % 4 ? 'militia' : 'shield', x: i % 9 * 3 - 12, ...o }));
  const inWall = f => { const a = Math.abs(f.x); return a > 4.45 && a < 5.5 && f.z > .8 && f.z < 10 || a > 1.9 && a < 5.5 && f.z > 9.1 && f.z < 10; }, away = { x: -18, z: -12, y: 0, gy: 0, zone: 'yard' };
  { const lim = []; for (const st of [0, 1, 2, 3]) { X.load(true); X.setStage(st); S.gold = 9999; const c = X.cap(); let n = 0; while (X.buy('barb') && n < 9) n++; lim.push(n, X.cap() - c); } ok('外堡隨城堡階段解鎖，每級多兩名兵額', lim.join() === '0,0,1,2,2,4,3,6', lim.join()); }
  for (const lv of [1, 2, 3]) {
    put(lv, { home: 1 }, [], false, [], buy(lv)); K.nav(); const lost = []; for (const k in K.N) { const b = B.mk(), n = K.N[k]; let t = 0, got = 0; while (t < 40 && !got) { got = B.walk(b, n[0], n[1], n[2]) || (Math.hypot(G.hero.x - n[0], G.hero.z - n[2]) < .6 && Math.abs(G.hero.y - n[1]) < 1); X.step(dt); t += dt; } if (!got) lost.push(k); }
    Object.assign(G.hero, { x: 0, y: L.BARB.h, gy: L.BARB.h, z: 9.4 }); let out = 0; for (let i = 0; i < 5000; i++) { if (i % 20 === 0) { const a = Math.random() * 6.3; I.x = Math.cos(a); I.z = Math.sin(a); } X.step(dt); if (!on(G.hero.x, G.hero.y, G.hero.z, 1)) out++; } rel();
    for (const p of L.POSTS) if (X.postOpen(p) && p.id[0] !== 'K' && !(p.id[0] === 'T' && lv < 3) && !on(p.x, p.side ? L.wallTop() : p.y, p.z, .3)) lost.push('站位' + p.id); ok(`外堡第 ${lv} 級：每個地方都走得到，不會掉出去`, !lost.length && !out, lost.join(' ') + out);
    put(lv, away, [...mob(14), { t: 0, kind: 'knight', x: 6 }, { t: 1, team: 'ladder', side: 'R', wx: 16.5 }], true, [], buy(lv)); let early = 0, thru = 0, inside = 0, door = 0; const d0 = G.doorHp + G.portHp;
    run(170, () => { Object.assign(G.hero, away, { hp: 1e6 }); for (const f of G.foes) if (!f.dead) { f.hp = 1e6; if (f.zone !== 'field') continue; if (inWall(f)) thru++; if (O.inCourt(f)) { inside++; if (G.barbHp > 0) early++; } } if (G.doorHp + G.portHp < d0) door = 1; return door && inside > 200; });
    ok(`外堡第 ${lv} 級：外門破了敵人才進得來，不穿牆，接著打城門`, !early && !thru && inside && door, `早 ${early} 穿 ${thru} 院內 ${inside} 城門 ${door}`);
    put(lv, away, [{ t: 0, team: 'ram' }], false, [], buy(lv)); let first = 0; run(190, () => { G.hero.hp = 1e6; for (const t of G.teams) t.hp = 1e6; for (const f of G.foes) f.hp = 1e6; if (G.barbHp > 0 && G.portHp < X.maxPort()) first = 1; return G.doorHp <= 0; }); ok(`外堡第 ${lv} 級：攻城槌先撞外門，再撞城門`, !first && G.barbHp <= 0 && G.doorHp <= 0, `${G.barbHp | 0} ${G.doorHp | 0}`);
    put(lv, away, mob(6, { x: 0 }), false, [], buy(lv)); G.barbHp = 0; run(60, () => { for (const f of G.foes) f.hp = 1e6; return G.foes.some(O.inCourt); }); run(1); let bad = 0; for (const f of G.foes) f.goal = 'flee'; const n = G.foes.length; run(40, () => { for (const f of G.foes) if (f.zone === 'field' && inWall(f)) bad++; return !G.foes.some(O.inCourt); }); ok(`外堡第 ${lv} 級：潰逃的人從外門出去`, n > 3 && !bad && !G.foes.some(O.inCourt), bad);
  }
  for (const st of [1, 2, 3]) { put(st, away, [], false, [], buy(st)); K.nav(); const P = L.POSTS.filter(p => X.postOpen(p) && p.id[0] !== 'K' && !p.side && Math.abs(p.x) < 11.5), m = { x: 0, y: L.BARB.h, z: 9.4, yaw: 0, phase: 0, mv: 0, zone: 'B' }, miss = new Set(); let air = 0, where = '';
    for (let n = 0; n < 400; n++) { const p = P[Math.random() * P.length | 0]; G.shun = ['', 'L', 'R'][n % 3]; let k = 0; while (k++ < 1200 && !K.travel(m, p, dt)) if (![0, -.9, .9].some(a => on(m.x + a, m.y, m.z, .8) || on(m.x, m.y, m.z + a, .8))) { air++; where ||= [m.x, m.y, m.z].map(v => v.toFixed(2)) + '→' + p.id; } if (k > 1200) miss.add(p.id); } G.shun = ''; ok(`外堡第 ${st} 級：守軍在外堡和城門各站位之間走得通，不浮空`, !miss.size && !air, `${[...miss]} ${air} ${where}`); }
  { put(2, away, mob(12, { x: 0 }), false, [['archer', 'B3'], ['archer', 'B4'], ['archer', 'C1'], ['archer', 'C2']], buy(2)); G.barbHp = 1; const W = S.men.map(m => m.zone); let hit = [0, 0], shot = null; const h0 = S.men.map(m => m.hits || 0);
    run(70, () => { for (const m of S.men) m.hp = m.max; for (const f of G.foes) { f.hp = 1e6; f.seed = .9; } if (!G.foes.some(O.inCourt)) { S.men.forEach((m, i) => h0[i] = m.hits || 0); return; } S.men.forEach((m, i) => { if ((m.hits || 0) > h0[i]) { hit[W[i] === 'B' ? 1 : 0]++; h0[i] = m.hits; } }); return hit[0] > 1 && hit[1] > 1; }); ok('敵人擠進院子，城門上和外堡牆上兩面都射得到', hit[0] > 1 && hit[1] > 1, hit.join(' ')); }
  { put(2, away, mob(12, { x: 0 }), true, [['archer', 'B3'], ['archer', 'B1'], ['sword', 'B5']], buy(2)); G.barbHp = 1; const [a, b, s] = S.men; let most = 0, air = 0, back = 0, stay = 0, top = 0; run(110, () => { for (const m of S.men) m.hp = m.max; for (const f of G.foes) f.hp = 1e6; const U = G.foes.filter(f => f.zone === 'B' || f.zone === 'bup'); most = Math.max(most, U.length); if (U.length && s.zone === 'B') stay = 1; for (const m of [a, b]) if (!on(m.x, m.y, m.z, 1.2)) air++; if (a.zone !== 'B' && b.zone !== 'B') { back = 1; top = Math.max(top, a.y, b.y); } return back && a.y > 8 && b.y > 8; });
    ok('敵人爬上外堡，弓手由塔裡退回城門，步兵留下來打', back && stay && !air && top > 8, `退 ${back} 留 ${stay} 浮空 ${air} 高 ${top}`); ok('一次最多兩人爬上外堡牆頂', most > 0 && most <= 2, most); }
  { put(1, away, mob(10, { x: 0 }), false, [], buy(1)); const w = S.men.length; run(4); const two = O.braced() === 2 && G.porters.length === 2; let left = 0; run(120, () => { for (const f of G.foes) f.hp = 1e6; if (G.porters.every(o => o.gone)) left = 1; return left; }); ok('兩名門衛頂住外門，快破時爬梯撤進城門樓，不佔兵額', two && left && w === 0, `${two} ${left}`); G.foes.length = G.teams.length = G.spawn.length = 0; run(20); ok('打完外門就修好，門衛回到崗位', G.day && G.barbHp === O.maxBarb() && G.porters.every(o => !o.leg && !o.gone)); }
  { put(2, { x: 0, y: L.BARB.h, z: 9.4, zone: 'B' }, mob(1, { x: 0 }), false, [], buy(2)); run(.2); const f = G.foes[0]; Object.assign(f, { zone: 'B', x: 1.1, y: L.BARB.h, z: 9.4, hp: 60, max: 60 }); G.barbHp = 0; const c = Q.can().k; run(20, () => { G.hero.hp = 100; press(Q.can().k === 'sword' && !I.act); return f.dead; }); rel(); ok('城主在外堡牆頂能和爬上來的敵人近戰', c === 'sword' && f.dead, c); }
  { put(2, { x: 0, y: L.BARB.h, z: 9.4, zone: 'top' }, mob(4, { x: 0 }), false, [], buy(2)); run(60, () => { press(true); G.hero.hp = 100; return G.hero.shots > 0; }); rel(); const s = X.solid; ok('外堡擋箭：牆和關著的外門會擋，外門破了就射得穿', s(4.9, 2, 5) && s(0, 1, 9.6) && s(3, 1, 9.6) && !s(0, 1, 5) && (G.barbHp = 0, !s(0, 1, 9.6)) && s(3, 1, 9.6)); }
}

/** 子程序：跑 n 局，結果印成一行 JSON。mode：hero 城主參戰、crew 城主不動、alone 守軍也不分工。 */
async function play(X, L, Q, K, B) {
  const { S, G } = X, { LAY } = L, [mode, n] = ARGS; X.hooks.say = X.hooks.bark = () => { }; let air = 0, wet = 0;
  const watch = () => { for (const f of G.foes) if (!f.dead && f.zone === 'field' && f.z < 0 && Math.abs(f.x) > 2.6 && f.z < LAY.wallZ + .6) wet++; for (const m of [...S.men, ...G.aides]) if (!isFinite(m.x + m.y + m.z) || ((m.away || m.folk) && !(m.y < .3 && Math.abs(m.x - L.MED.x) < 3.5 && Math.abs(m.z - L.MED.z) < 3.5) && ![0, -.9, .9].some(o => [0, -.9, .9].some(q => L.floors(m.x + o, m.z + q).some(f => Math.abs(f[0] - m.y) < .8))))) air++; };
  const runs = Array.from({ length: +n }, () => B.campaign(mode === 'hero', mode !== 'alone', watch)); console.log(JSON.stringify({ runs, air, wet }));
}
async function games(still) {
  let bad = 0; const log = [], say = (n, v, note = '') => { log.push(`${v ? 'PASS' : 'FAIL'} ${n} ${note}`); if (!v) bad = 1; }, fail = [], all = async (mode, n, k) => (await Promise.all(Array.from({ length: k }, () => sub('play', mode, String(n))))).flatMap(([e, out]) => { try { if (e) throw 0; const r = JSON.parse(out); air += r.air; wet += r.wet; return r.runs; } catch (_) { fail.push(out.trim() || '子程序中斷'); return []; } });
  let air = 0, wet = 0; const [A, Z, O] = await Promise.all(still ? [[], all('crew', 4, 2), all('alone', 6, 2)] : [all('hero', 1, 4), [], []]), sum = R => R.reduce((s, r) => s + r.wave, 0) / R.length, show = R => R.map(r => `${r.win ? '贏' : '輸在' + (r.wave + 1)}/${NAME[r.stage]}/${r.time / 60 | 0}分`).join('  ');
  if (process.env.V) for (const r of [...A, ...Z]) log.push(r.notes.join('\n'));
  say('整局都有跑完', !fail.length, fail.join('\n')); if (!still) say('城主參戰打得完十二波，蓋到完整城堡', A.filter(r => r.win && r.stage === 3).length >= 3, show(A));
  say('沒有卡死的局', ![...A, ...Z, ...O].some(r => r.stuck)); if (still) say('城主不動守不完，但會分工的守軍 > 沒有分工', sum(Z) < 12 && sum(Z) > sum(O), `${sum(Z).toFixed(1)} / ${sum(O).toFixed(1)}`);
  say('守軍和村民走路不會浮空', !air, air); say('敵人不會穿牆', !wet, wet); return [bad, log.join('\n')];
}

async function web(only) {
  const { chromium } = require('playwright'), type = { '.html': 'text/html', '.js': 'text/javascript', '.mp3': 'audio/mpeg' };
  const srv = http.createServer((q, r) => fs.readFile(path.join(root, q.url.split('?')[0]), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': type[path.extname(q.url)] || 'text/plain' }); r.end(d); })); await new Promise(r => srv.listen(0, r));
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), errs = [], url = `http://localhost:${srv.address().port}/index.html`;
  const open = async o => { const c = await b.newContext(o), pg = await c.newPage(); pg.setDefaultTimeout(12000); pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => m.type() === 'error' && !/404/.test(m.text()) && errs.push(m.text().slice(0, 300))); await pg.goto(url); await pg.waitForFunction('window.FORT'); await pg.evaluate('FORT.hold=1'); await pg.click('#dlg button'); return pg; };
  const pg = await open({ viewport: { width: 640, height: 400 } }), ev = c => pg.evaluate(c);
  const end = async () => { ok('頁面沒有錯誤', !errs.length, errs.join(' | ')); await b.close(); srv.close(); }; if (only === 'touch') { await touch(pg, ev, open); return end(); }
  await pg.click('#book'); await pg.fill('#castle-name', '松風堡'); await pg.click('.flags label:nth-child(3)'); await pg.click('#ledger .pri');
  ok('城誌保存城名和旗幟', await ev('FORT.S.castleName === "松風堡" && JSON.parse(localStorage.castle2).banner === 2'));
  await ev('FORT.view({ x:1,y:3,z:-9,d:90,a:.72,e:.66 });FORT.frame(.01,false)');
  await pg.click('#scout'); await pg.click('#enemy');
  ok('軍情面板切換敵軍', await ev('!FORT.S.orcs'));
  await pg.click('#enemy'); await pg.click('[data-path=gate]');
  ok('軍情面板能選堅壁', await ev('FORT.S.paths[0] === "gate" && FORT.G.doorHp === 250'));
  await pg.click('#pan .x');
  const at = (x, y, z) => ev(`(FORT.view(FORT.to), FORT.frame(.0001, false), FORT.proj(${x}, ${y}, ${z}))`), man = i => ev(`(m => ({ x: m.x, y: m.y, z: m.z, zone: m.zone, raw: m.raw }))(FORT.S.men[${i}])`);
  await pg.waitForSelector('#hir'); await pg.click('#hir'); await pg.click('[data-hire=archer]'); await pg.click('#pan .x'); const n0 = await man(2); let a = await at(n0.x, n0.y + 1.2, n0.z), b0 = await at(n0.x, n0.y, n0.z), c0 = await at(-15, 3.4, -4.4); await pg.mouse.move(...a); await pg.mouse.down(); await pg.mouse.move(a[0] - 20, a[1]); await pg.mouse.move(c0[0] + a[0] - b0[0], c0[1] + a[1] - b0[1]); await ev('FORT.frame(.0001,false)'); await pg.mouse.up(); const n1 = await man(2); ok('雇用後把人拖上城牆', n0.raw && n0.zone === 'yard' && n1.zone === 'L' && Math.hypot(n1.x + 15, n1.z + 4.4) < 1 && !n1.raw, JSON.stringify(n1));
  a = await at(n1.x, n1.y + 1.2, n1.z); await pg.mouse.click(...a); ok('點人看資料', await pg.isVisible('[data-fire]')); await pg.click('#pan .x');
  const seen = []; await ev('FORT.S.gold=2000;FORT.frame(.02)'); await pg.click('#all'); for (const k of ['stakes', 'watchR', 'hoard', 'door']) { await pg.hover(`[data-pv=${k}]`); await pg.waitForFunction(k => FORT.pv && FORT.pv.id === k, k); if (!await ev('FORT.pv.g && FORT.pv.g.children[0].geometry.attributes.position.count > 100')) seen.push(k); } await pg.mouse.move(40, 200); await pg.waitForFunction('!FORT.pv'); await pg.click('[data-buy=stakes]'); ok('游標移到項目看得到預覽，移開就收掉，按下才會買', !seen.length && await ev('FORT.S.up.stakes === 1 && !FORT.S.up.watchR && !FORT.pv'), seen.join()); await pg.click('#pan .x');
  await pg.click('#hom'); await pg.click('[data-plot="1"]'); await pg.hover('[data-pv=farm]'); await pg.waitForFunction('FORT.pv && FORT.pv.id === "farm"'); const gh = await ev('FORT.pv.g.children[0].geometry.attributes.position.count'); await pg.click('[data-buy=farm]'); await ev('FORT.frame(.02)'); ok('基地看得到預覽，買了就長出建築和村民', gh > 100 && await ev('FORT.S.plots[1] === "farm" && FORT.S.up.farm === 1 && FORT.vill.g.children.length > 3 && FORT.vill.folk.length > 2'), gh); await pg.click('#pan .x');
  await pg.click('#hom'); await pg.click('[data-plot="1"]'); await pg.click('[data-use=store]'); ok('穀倉面板能改成留糧，院子開伙', await ev('FORT.S.use.farm') === 'store' && await pg.isDisabled('[data-use=store]')); await pg.click('[data-use=sell]'); await pg.click('#pan .x');
  for (let s = 1; s < 4; s++) { await ev('FORT.S.gold=2000;FORT.frame(.02)'); await pg.click('#blu'); await ev('FORT.frame(.02)'); const plan = await pg.isVisible('#plan'); await pg.click('#bb'); await ev('for (let i = 0; i < 40 && FORT.cine; i++) FORT.frame(.4);clearTimeout(0)'); ok(`看藍圖，升到${NAME[s]}`, plan && await ev('!FORT.cine && FORT.S.stage') === s); }
  await pg.waitForSelector('#kee'); await pg.click('#kee'); await pg.click('[data-inside="0"]');
  { const r = await ev(`(async () => { const { Batch } = await import('./js/castle.js'), { buildKeep } = await import('./js/donjon.js'), keep = Object.keys(FORT.S.up).filter(k => /^k(wall|loop|arm|mail|bell)$/.test(k)), none = keep.reduce((o, k) => ({ ...o, [k]: 0 }), {}), size = (st, up) => { const mats = new Proxy({}, { get: () => null }), B = new Batch(); buildKeep(B, st, { base: null, hall: null, lord: null }, false, up); const n = new Set(), g = B.build(mats); g.traverse(m => { if (m.geometry) { const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) n.add([p.getX(i), p.getY(i), p.getZ(i)].map(v => v.toFixed(2)).join()); m.geometry.dispose(); } }); return n; }, bad = []; for (let st = 1; st < 4; st++) for (const k of keep) for (let l = 1; l <= st; l++) { const old = size(st, { ...none, [k]: l - 1 }); if ([...size(st, { ...none, [k]: l })].filter(p => !old.has(p)).length < 24) bad.push(st + k + l); } return keep.length + ' ' + bad.join(' '); })()`); ok('主塔五項強化每一級外觀都不同', r === '5 ', r); }
  { const r = await ev(`(async () => { const { Batch } = await import('./js/castle.js'), { buildOutside } = await import('./js/gatehouse.js'), size = (st, up) => { const B = new Batch(); buildOutside(B, { stage: st, ...up }); return Object.values(B.m).reduce((a, q) => a + q.p.length, 0); }, o = []; for (const st of [1, 2, 3]) o.push(size(st, {}) === 0, size(st, { inner: 1 }) > 500, size(st, { gloop: 1 }) > 500, size(st, { gloop: 2 }) > size(st, { gloop: 1 }) + 500); return o.every(Boolean); })()`); ok('內閘門和通道箭孔從城外就看得出來', r); }
  { const r = await ev(`(async () => { const { Batch } = await import('./js/castle.js'), { buildBarbican } = await import('./js/barbican.js'), size = n => { const B = new Batch(), F = new Batch(); buildBarbican(B, F, { stage: n, barb: n }); return new Set([B, F].flatMap(b => Object.entries(b.m).flatMap(([k, q]) => { const o = []; for (let i = 0; i < q.p.length; i += 9) o.push(k + q.p.slice(i, i + 3).map(v => v.toFixed(2))); return o; }))); }, L = [0, 1, 2, 3].map(size); return [1, 2, 3].map(i => [...L[i]].filter(k => !L[i - 1].has(k)).length); })()`); ok('外堡每一級都長得不一樣', r.every(n => n > 200), r.join(' ')); }
  { const r = await ev(`(async () => { const { Batch } = await import('./js/castle.js'), { buildHoard } = await import('./js/hoarding.js'), keys = n => { const B = new Batch(); buildHoard(B, { hoard: n }, 1); return new Set(Object.entries(B.m).flatMap(([k, q]) => { const o = []; for (let i = 0; i < q.p.length; i += 3) o.push(k + q.p.slice(i, i + 3).map(v => v.toFixed(2))); return o; })); }, L = [0, 1, 2, 3].map(keys); return [1, 2, 3].map(i => [...L[i]].filter(k => !L[i - 1].has(k)).length); })()`); ok('木棚每一級外觀都不同', r.every(n => n > 200), r.join()); }
  await pg.click('[data-inside="1"]'); await pg.click('[data-room="lord:study"]'); const ask = await ev('FORT.S.rooms.lord'); await pg.click('[data-room="lord:study"]'); await ev('FORT.frame(.02)'); ok('主塔面板按兩次才選定房間', ask === null && await ev('FORT.S.rooms.lord') === 'study' && await pg.isDisabled('[data-room="lord:study"]')); await pg.click('#pan .x');
  await ev('FORT.S.gold=2000;FORT.view(FORT.to);FORT.frame(.02);document.querySelector(\'.pin[aria-label="東角塔器具槽位"]\').click()'); await pg.click('[data-eng=cat]'); ok('點槽位架投石車', await ev('FORT.S.eng.ER') === 'cat' && await ev('FORT.G.eng.length') === 1);
  await ev('FORT.S.scars.wall=[{x:16.5,n:2,fix:0}];FORT.S.scars.door=2;for(let i=0;i<80;i++)FORT.frame(.05)'); const mid = await ev('FORT.S.scars.wall[0].fix'); await ev('for(let i=0;i<500;i++)FORT.X.step(.05);FORT.frame(.02)'); ok('白天畫面會跑修補', mid > .1 && mid < 1 && await ev('FORT.S.scars.wall[0].fix') === 1, mid);
  await ev('FORT.frame(.02)'); await pg.click('#go'); const x0 = await ev('FORT.G.hero.x'); await pg.keyboard.down('KeyD'); await ev('for (let i = 0; i < 4; i++) FORT.frame(.1)'); await pg.keyboard.up('KeyD'); await pg.keyboard.down('Space'); const act = await ev('FORT.inp.act'); await pg.keyboard.up('Space'); const r = await ev('({x:FORT.G.hero.x,act:FORT.inp.act})'); ok('鍵盤：能走能出手', Math.abs(r.x - x0) > .8 && act && !r.act, JSON.stringify([x0, r, act]));
  await ev('FORT.G.foes=[];FORT.G.teams=[];FORT.G.spawn=[{t:9999,kind:"militia",x:0}];FORT.X.step(.03)'); const sim = n => ev(`FORT.inp.x = FORT.inp.z = 0; for (let i = 0; i < ${n * 3}; i++) FORT.X.step(1 / 30)`), hero = () => ev('({x:FORT.G.hero.x,y:FORT.G.hero.y,z:FORT.G.hero.z})'), miss = []; for (const p of [[14.5, 6.2, -4.4], [6, 0, -11.6], [-7, 11, -2]]) { await ev(`FORT.to.a = ${p[1] ? .5 : 3}`); a = await at(...p); await pg.mouse.click(...a); await sim(120); const h = await hero(); if (Math.hypot(h.x - p[0], h.y - p[1], h.z - p[2]) > 1) miss.push([p, Object.values(h).map(v => v.toFixed(1))].join('>')); } ok('滑鼠：點地面走過去，會上下樓', !miss.length, miss.join(' | '));
  const cx = await ev('FORT.to.x'); await pg.mouse.move(300, 200); await pg.mouse.down(); await pg.mouse.move(380, 200, { steps: 4 }); await pg.mouse.up(); ok('戰鬥中拖曳移動鏡頭，不會誤下命令', Math.abs(await ev('FORT.to.x') - cx) > 2 && await ev('!FORT.G.order'));
  await ev('FORT.G.spawn=[];FORT.G.foes=[];FORT.G.teams=[];for(let i=0;i<60&&!FORT.G.day;i++)FORT.frame(.1)'); ok('打完回到白天，存檔留著', await ev('FORT.G.day && !document.body.classList.contains("war") && JSON.parse(localStorage.castle2).stage') === 3); await end();
}
/** 圖鑑和手機觸控，和 web 分開同時跑。 */
async function touch(pg, ev, open) {
  { await ev('FORT.X.setStage(1); FORT.S.gold = 999; FORT.X.buy("murder"); FORT.frame(.02)'); await pg.click('#codex'); const n = await pg.locator('[data-page]').count(); await pg.click('[data-page="murder"]'); for (let i = 0; i < 8; i++) await ev('FORT.frame(.1)'); const g1 = await ev('FORT.glass'), txt = await pg.locator('.codex.on').innerText(); await pg.click('#pan .x'); for (let i = 0; i < 8; i++) await ev('FORT.frame(.1)'); ok('圖鑑點殺人孔會看穿城門樓，關掉就恢復', n > 4 && g1 === 1 && txt.includes('現在：') && await ev('FORT.glass') === 0, `${n} 項 ${g1}`); }
  { const b = await ev('FORT.S.gold = 999, FORT.X.buy("barb")'); await ev('FORT.frame(.02)'); await pg.click('#go'); await ev('FORT.G.spawn = [{ t: 0, kind: "militia", x: 0 }, { t: 9999, kind: "militia", x: 0 }]; FORT.X.step(.05); FORT.G.barbHp = 0; Object.assign(FORT.G.foes[0], { x: 0, z: 6, hp: 1e6 }); for (let i = 0; i < 8; i++) FORT.frame(.05)'); const thin = await ev('(() => FORT.front.length > 0 && FORT.front.every(m => m.material.transparent))()'), bar = (await pg.locator('body').innerText()).includes('外門'); ok('敵人進了外堡，正面會變透明，並顯示外門血條', b && thin && bar, `${b} ${thin} ${bar}`); }
  await pg.context().close();
  const m = await open({ viewport: { width: 740, height: 340 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 }); await m.evaluate('FORT.frame(.02)'); await m.click('#go'); const cd = await m.context().newCDPSession(m), T = (type, p) => cd.send('Input.dispatchTouchEvent', { type, touchPoints: p }), act2 = await m.locator('#act').boundingBox(); const g = await m.evaluate('(FORT.view(FORT.to), FORT.frame(.0001, false), FORT.proj(5, 0, -12))'), L1 = { x: g[0], y: g[1], id: 1 }, A1 = { x: act2.x + 50, y: act2.y + 50, id: 2 };
  await T('touchStart', [L1]); await T('touchEnd', []); await m.evaluate('for (let i = 0; i < 270; i++) FORT.X.step(1 / 30)'); const q = await m.evaluate('({x:FORT.G.hero.x,z:FORT.G.hero.z})'); await T('touchStart', [A1]); const on = await m.evaluate('FORT.inp.act'); await T('touchEnd', []); const e = await m.evaluate('FORT.inp.act'), z0 = await m.evaluate('FORT.to.d'); await T('touchStart', [{ x: 250, y: 150, id: 1 }, { x: 350, y: 150, id: 2 }]); for (const k of [10, 25, 40]) await T('touchMove', [{ x: 250 - k, y: 150, id: 1 }, { x: 350 + k, y: 150, id: 2 }]); await T('touchEnd', []); const z1 = await m.evaluate('FORT.to.d');
  ok('觸控：點地面走、按鈕出手、雙指縮放', Math.hypot(q.x - 5, q.z + 12) < 1 && on && !e && z1 < z0 * .9, JSON.stringify([q, on, e, z0, z1]));
}
