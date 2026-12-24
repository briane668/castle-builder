// 自動檢查：node tools/check.js（約一分鐘內完成）
// 規則部分直接跑 game.js；畫面部分用 Chromium 實際點擊、拉弓、放箭。
const http = require('http'), fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
let bad = 0; const ok = (n, v, note = '') => { console.log(v ? 'PASS' : 'FAIL', n, note); if (!v) bad = 1; };
(async () => {
  const X = await import(path.join(root, 'js/game.js')), { S, G } = X, L = (await import(path.join(root, 'js/layout.js'))).LAY;
  const run = (sec, f = () => { }) => { for (let i = 0; i < sec * 30 && !G.day && !G.over; i++) { f(); X.step(1 / 30); } };
  const field = (kind, z, x = 0, st = 2) => { X.load(true); X.setStage(st); S.men.length = 0; X.startWave(); G.spawn = [{ t: 0, kind, x }]; X.step(1 / 60); const f = G.foes[0]; f.z = z; f.x = x; X.step(1 / 60); return f; };
  // 準星說中的部位要真的命中
  let hit = 0, n = 0; for (const part of ['head', 'torso', 'leg']) for (const z of [18, 30, 42]) { const f = field('militia', z); let got = null; hooksSay(X, (o, t) => { if (o === f) got = got || t; }); G.hero.draw = 1; G.hero.charging = true; G.hero.yaw = 0; const a = X.heroAim({ f, part }, 1), see = X.foresee(a); X.heroRelease(a); run(3); n++; const word = { head: /頭/, torso: /命中|^\+/, leg: /腿|^\+/ }[part]; if (see.part === part && got && word.test(got)) hit++; else console.log('  ', part, z, see.k, see.part, got); }
  ok('準星與命中一致', hit === n, `${hit}/${n}`);
  { const f = field('shield', 20); f.guard = 1; G.hero.draw = 1; run(.2); const see = X.foresee(X.heroAim({ f, part: 'torso' }, 1)); ok('盾牌會擋身體', see.part === 'shield', see.part); }
  { const f = field('militia', 40); X.toggleBridge(); run(25); ok('吊橋拉起時過不來', f.z > 6, f.z.toFixed(1)); }
  { const f = field('militia', 4); X.togglePort(); run(6); ok('閘門擋住通道', f.z > L.portZ, f.z.toFixed(1)); }
  { X.load(true); X.setStage(1); S.gold = 999; X.buy('murder'); S.men.length = 0; X.startWave(); G.spawn = [{ t: 0, kind: 'militia', x: 0 }]; X.step(.02); G.foes[0].z = -5; G.foes[0].x = 0; X.dropStones(); run(2); ok('殺人孔砸得到通道', S.kills > 0 || G.day); }
  for (const st of [0, 1, 2]) { X.load(true); X.setStage(st); S.men.length = 0; X.startWave(); G.spawn = [{ t: 0, team: 'ram' }]; run(120); ok('攻城槌會撞開城門，階段 ' + st, G.doorHp <= 0 || G.over); }
  for (const st of [0, 1]) { const f = field('militia', 25, 0, st); let got = ''; hooksSay(X, (o, t) => { if (o === f) got = got || t; }); const a = X.heroAim({ f, part: 'torso' }, 1); G.hero.draw = 1; X.heroRelease(a); run(3); ok('主角射得到人，階段 ' + st, got); }
  { X.load(true); S.gold = 100; const no = X.ascend(); S.gold = 300; const yes = X.ascend(), c1 = S.men[0]; ok('金幣夠才能升階，守軍跟著上城門，有人投奔', !no && yes && S.stage === 1 && S.men.length === 4 && S.gold === 80 && c1.y === 8); }
  { X.load(true); S.men.length = 0; X.startWave(); G.spawn = [{ t: 0, team: 'ladder', side: 'R', wx: 16.5 }]; let top = 0; run(90, () => { top ||= G.foes.some(f => f.zone === 'R'); }); ok('雲梯能登牆', top); }
  { X.load(true); S.men.length = 0; S.gold = 999; X.hire('sword', 'SR1'); X.startWave(); G.spawn = [{ t: 0, team: 'ladder', side: 'R', wx: 16.5 }]; let mt = 0; run(90, () => { mt ||= G.ladders.some(l => l.gone); }); ok('步兵會推倒雲梯', mt || G.day); }
  { X.load(true); S.men.length = 0; S.gold = 999; const m = X.hire('archer', 'C1'); X.startWave(); G.spawn = [{ t: 0, kind: 'militia', x: 0 }]; const st = new Set(); run(30, () => st.add(m.st)); ok('弓箭手會自己瞄準射箭', m.shots > 0 && ['nock', 'turn', 'draw', 'hold'].every(s => st.has(s)), [...st].join('>')); }
  { // 整場八波，機器人會買會雇
    let won = 0, log = []; for (let game = 0; game < 3; game++) { const r = campaign(X); log.push(`${r.wave}波${r.stage}階${(r.time / 60).toFixed(0)}分${r.stuck ? '卡住' : ''}`); won += r.wave >= 9 && !r.stuck; if (process.env.V) console.log(r.notes.join('\n')); }
    ok('三局戰役至少過兩局，升到雙塔', won >= 2, log.join('、'));
  }
  const { chromium } = require('playwright'), type = { '.html': 'text/html', '.js': 'text/javascript', '.mp3': 'audio/mpeg' };
  const srv = http.createServer((q, r) => fs.readFile(path.join(root, q.url.split('?')[0]), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': type[path.extname(q.url)] || 'text/plain' }); r.end(d); })); await new Promise(r => srv.listen(0, r));
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), pg = await b.newPage({ viewport: { width: 640, height: 400 } }), errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => m.type() === 'error' && !/404/.test(m.text()) && errs.push(m.text().slice(0, 300)));
  await pg.goto(`http://localhost:${srv.address().port}/index.html`); await pg.click('#dlg button'); await pg.waitForTimeout(300);
  const pin = await pg.evaluate(() => { FORT.hold = 1; FORT.view(FORT.to); FORT.frame(.02); return document.querySelector('.pin[aria-label="雇用弓弩手站位"]') && 1; }); await pg.evaluate(() => [...document.querySelectorAll('.pin')].find(e => e.textContent === '➶').click()); await pg.click('[data-hire=archer]'); ok('點站位雇兵', pin && await pg.evaluate('FORT.S.men.length') === 3);
  await pg.click('#blu'); await pg.evaluate('FORT.frame(.02)'); ok('藍圖打得開', await pg.isVisible('#plan')); await pg.evaluate('FORT.S.gold=900'); await pg.click('#bx'); await pg.click('#blu'); await pg.click('#bb'); await pg.evaluate(() => { for (let i = 0; i < 30 && FORT.cine; i++) FORT.frame(.4); }); ok('升階演出會結束', await pg.evaluate('!FORT.cine && FORT.S.stage') === 1); ok('階段會存檔', await pg.evaluate('FORT.X.load(), FORT.S.stage') === 1); await pg.evaluate('FORT.rebuild()'); await pg.waitForTimeout(300); await pg.click('#go');
  const at = await pg.evaluate(() => { const F = FORT; for (let i = 0; i < 300; i++) F.X.step(1 / 30); F.view(F.to); F.frame(.001, false); return [innerWidth * .4, innerHeight * .6]; });
  await pg.mouse.move(...at); await pg.mouse.down(); await pg.evaluate(() => { for (let i = 0; i < 40; i++) FORT.frame(1 / 40); }); await pg.mouse.up(); ok('按住拉弓、放開射箭', await pg.evaluate('FORT.G.hero.shots') === 1); ok('頁面沒有錯誤', !errs.length, errs.join(' | '));
  await b.close(); srv.close(); process.exit(bad);
})();
function hooksSay(X, f) { X.hooks.say = f; }

/** 機器人玩完整一局：先補人，再存錢升階。 */
function campaign(X) {
  const { S, G } = X; X.load(true); X.hooks.say = () => { }; let stuck = 0, time = 0; const notes = [], plan = [['C2 SR1 SL1', 'stakes watchL watchR'], ['C2 SR1 SL1 WL1 WR1 L1 R1 Y2 TL1 TR1', 'murder barracks bow hoard door port'], ['C2 SR1 SL1 WL1 WR1 L1 R1 Y2 TL1 TR1 L2 R2 R3 SL2 SR2 Y1 Y3 WL2 WR2 TL2 TR2 WL3 WR3', 'murder bow door barracks port bow door hoard stakes watchL watchR bow']];
  const kind = p => p[0] === 'S' || p[0] === 'Y' ? 'sword' : /2/.test(p) && S.stage ? 'xbow' : 'archer';
  while (S.wave < 9) {
    const g0 = S.gold; for (let i = 0; i < 2; i++) { const [h, u] = plan[S.stage]; for (const p of h.split(' ')) X.hire(kind(p), p); if (S.stage < 2 && S.wave >= 2 + S.stage * 3) { if (X.ascend()) { i = -1; continue; } if (S.wave < 4 + S.stage * 3) break; } for (const k of u.split(' ')) X.buy(k); }
    const h = G.hero, n = S.men.length, w = S.wave; let t = 0; X.startWave(); for (; !G.day && !G.over; t++) { if (t > 30 * 400) { stuck = 1; break; } h.charging = true; if (h.hold > .6) { const f = G.foes.filter(f => !f.dead && f.z < 50).sort((a, b) => a.z - b.z)[0]; if (f) { const a = X.heroAim({ f, part: 'torso' }, 1); a.yaw += (Math.random() - .5) * .04; X.heroRelease(a); } } if (G.foes.filter(f => !f.dead && f.z < -2 && f.zone === 'field').length > 1) X.dropStones(); X.step(1 / 30); }
    time += t / 30; notes.push(`  波${w + 1} 階${S.stage} 金${g0} 人${n}>${S.men.length} ${t / 30 | 0}秒 旗${G.flag | 0} ${G.over ? '輸' : ''}`); if (G.over || stuck) break;
  } return { wave: S.wave, stage: S.stage, time, stuck, notes };
}
