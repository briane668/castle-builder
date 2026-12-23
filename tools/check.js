// 自動檢查：node tools/check.js（約一分鐘內完成）
// 規則部分直接跑 game.js；畫面部分用 Chromium 實際點擊、拉弓、放箭。
const http = require('http'), fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
let bad = 0; const ok = (n, v, note = '') => { console.log(v ? 'PASS' : 'FAIL', n, note); if (!v) bad = 1; };
(async () => {
  const X = await import(path.join(root, 'js/game.js')), { S, G } = X, L = (await import(path.join(root, 'js/layout.js'))).LAY;
  const run = (sec, f = () => { }) => { for (let i = 0; i < sec * 30 && !G.day && !G.over; i++) { f(); X.step(1 / 30); } };
  const field = (kind, z, x = 0) => { X.load(true); S.men.length = 0; X.startWave(); G.spawn = [{ t: 0, kind, x }]; X.step(1 / 60); const f = G.foes[0]; f.z = z; f.x = x; X.step(1 / 60); return f; };
  // 準星說中的部位要真的命中
  let hit = 0, n = 0; for (const part of ['head', 'torso', 'leg']) for (const z of [18, 30, 42]) { const f = field('militia', z); let got = null; hooksSay(X, (o, t) => { if (o === f) got = got || t; }); G.hero.draw = 1; G.hero.charging = true; G.hero.yaw = 0; const a = X.heroAim({ f, part }, 1), see = X.foresee(a); X.heroRelease(a); run(3); n++; const word = { head: /頭/, torso: /命中|^\+/, leg: /腿|^\+/ }[part]; if (see.part === part && got && word.test(got)) hit++; else console.log('  ', part, z, see.k, see.part, got); }
  ok('準星與命中一致', hit === n, `${hit}/${n}`);
  { const f = field('shield', 20); f.guard = 1; G.hero.draw = 1; run(.2); const see = X.foresee(X.heroAim({ f, part: 'torso' }, 1)); ok('盾牌會擋身體', see.part === 'shield', see.part); }
  { const f = field('militia', 40); X.toggleBridge(); run(25); ok('吊橋拉起時過不來', f.z > 6, f.z.toFixed(1)); }
  { const f = field('militia', 4); X.togglePort(); run(6); ok('閘門擋住通道', f.z > L.portZ, f.z.toFixed(1)); }
  { X.load(true); S.gold = 999; X.buy('murder'); S.men.length = 0; X.startWave(); G.spawn = [{ t: 0, kind: 'militia', x: 0 }]; X.step(.02); G.foes[0].z = -5; G.foes[0].x = 0; X.dropStones(); run(2); ok('殺人孔砸得到通道', S.kills > 0 || G.day); }
  { X.load(true); S.men.length = 0; X.startWave(); G.spawn = [{ t: 0, team: 'ram' }]; run(120); ok('攻城槌會撞開城門', G.doorHp <= 0 || G.over); }
  { X.load(true); S.men.length = 0; X.startWave(); G.spawn = [{ t: 0, team: 'ladder', side: 'R', wx: 16.5 }]; let top = 0; run(90, () => { top ||= G.foes.some(f => f.zone === 'R'); }); ok('雲梯能登牆', top); }
  { X.load(true); S.men.length = 0; S.gold = 999; X.hire('sword', 'SR1'); X.startWave(); G.spawn = [{ t: 0, team: 'ladder', side: 'R', wx: 16.5 }]; let mt = 0; run(90, () => { mt ||= G.ladders.some(l => l.gone); }); ok('步兵會推倒雲梯', mt || G.day); }
  { X.load(true); S.men.length = 0; S.gold = 999; const m = X.hire('archer', 'C1'); X.startWave(); G.spawn = [{ t: 0, kind: 'militia', x: 0 }]; const st = new Set(); run(30, () => st.add(m.st)); ok('弓箭手會自己瞄準射箭', m.shots > 0 && ['nock', 'turn', 'draw', 'hold'].every(s => st.has(s)), [...st].join('>')); }
  { // 整場八波，機器人會買會雇
    X.load(true); hooksSay(X, () => { }); const hires = 'C1 SL1 SR1 R2 Y2 C2 WL1 WR1 SL2 SR2 L2 R3 L1 R1 Y1 Y3 WL2 WR2 WL3 WR3'.split(' '), ups = 'murder wallL wallR bow port door towerL barracks towerR bow port door bow'.split(' '); let stuck = 0;
    for (let w = 0; w < 8 && !stuck; w++) { for (let i = 0; i < 3; i++) { for (const p of hires) X.hire(p[0] === 'S' || p[0] === 'Y' ? 'sword' : /2/.test(p) ? 'xbow' : 'archer', p); if (S.gold > 150 || i) for (const u of ups) X.buy(u); } const h = G.hero; X.startWave(); for (let t = 0; !G.day && !G.over; t++) { if (t > 30 * 400) { stuck = w + 1; break; } h.charging = true; if (h.hold > .6) { const f = G.foes.filter(f => !f.dead && f.z < 50).sort((a, b) => a.z - b.z)[0]; if (f) X.heroRelease(X.heroAim({ f, part: 'torso' }, 1)); } if (G.foes.filter(f => !f.dead && f.z < -2 && f.zone === 'field').length > 1) X.dropStones(); X.step(1 / 30); } if (G.over) break; }
    ok('整場戰役不卡關', !stuck && S.wave >= 6, `守過 ${S.wave} 波${stuck ? '，第 ' + stuck + ' 波卡住' : ''}`);
  }
  const { chromium } = require('playwright'), type = { '.html': 'text/html', '.js': 'text/javascript', '.mp3': 'audio/mpeg' };
  const srv = http.createServer((q, r) => fs.readFile(path.join(root, q.url.split('?')[0]), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': type[path.extname(q.url)] || 'text/plain' }); r.end(d); })); await new Promise(r => srv.listen(0, r));
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), pg = await b.newPage({ viewport: { width: 640, height: 400 } }), errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => m.type() === 'error' && !/404/.test(m.text()) && errs.push(m.text().slice(0, 300)));
  await pg.goto(`http://localhost:${srv.address().port}/index.html`); await pg.click('#dlg button'); await pg.waitForTimeout(300);
  const pin = await pg.evaluate(() => { FORT.hold = 1; FORT.view(FORT.to); FORT.frame(.02); return document.querySelector('.pin[aria-label="雇用弓弩手站位"]') && 1; }); await pg.evaluate(() => [...document.querySelectorAll('.pin')].find(e => e.textContent === '➶').click()); await pg.click('[data-hire=archer]'); ok('點站位雇兵', pin && await pg.evaluate('FORT.S.men.length') === 4);
  await pg.click('#cut'); await pg.evaluate('FORT.frame(.02)'); await pg.click('#cut'); await pg.click('#go');
  const at = await pg.evaluate(() => { const F = FORT; for (let i = 0; i < 300; i++) F.X.step(1 / 30); F.view(F.to); F.frame(.001, false); return [innerWidth * .4, innerHeight * .6]; });
  await pg.mouse.move(...at); await pg.mouse.down(); await pg.evaluate(() => { for (let i = 0; i < 40; i++) FORT.frame(1 / 40); }); await pg.mouse.up(); ok('按住拉弓、放開射箭', await pg.evaluate('FORT.G.hero.shots') === 1); ok('頁面沒有錯誤', !errs.length, errs.join(' | '));
  await b.close(); srv.close(); process.exit(bad);
})();
function hooksSay(X, f) { X.hooks.say = f; }
