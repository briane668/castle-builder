// 測試用的城主機器人：會走路、救火、買東西。check.js 用它玩整局。
let V = { ready: () => false }; import('../js/volley.js').then(m => { V = m; });
module.exports = (X, Q, K, LAY, E, D, BN, R, F) => {
  const { S, G } = X, I = Q.inp, dt = 1 / 30, press = v => { if (v && !I.act) I.hit = true; I.act = v; }, rel = () => { I.x = I.z = 0; I.act = I.hit = false; };
  const mk = () => ({ plan: [], goal: null, stuck: 0 });
  /** 用真正的搖桿輸入走到一點，到了回傳 true。 */
  function walk(B, x, y, z, r = .4) {
    const h = G.hero, p = { x, y, z }, a = K.regOf(h), near = (X, Y, Z) => { // 同一區裡有東西擋著就繞過去
      const key = (X | 0) + ',' + (Z | 0); if (B.gk !== key || B.ga !== a) { B.gk = key; B.ga = a; B.grid = (!a.includes('>') && K.gridWay(h, { x: X, y: Y, z: Z }) || []).slice(); } while (B.grid.length && Math.hypot(B.grid[0][0] - h.x, B.grid[0][2] - h.z) < .3) B.grid.shift(); if (B.grid.length) { to(B.grid[0][0], B.grid[0][2], .1); return false; } return to(X, Z); };
    const to = (X, Z, r0 = r) => { const d = Math.hypot(X - h.x, Z - h.z); if (d < r0) { I.x = I.z = 0; return true; } I.x = (X - h.x) / d; I.z = (Z - h.z) / d;
      B.still = Math.hypot(h.x - (B.px ?? 99), h.z - (B.pz ?? 99)) < .02 ? (B.still || 0) + 1 : 0; B.px = h.x; B.pz = h.z; if (B.still > 8) B.side = 14; if (B.side > 0) { B.side--; [I.x, I.z] = h.zone === 'yard' ? [I.x * .5, -.9] : [I.z, -I.x]; } return false; }; // 卡住就往旁邊繞
    if (h.lift) { B.still = B.side = 0; return false; }
    if (!a.includes('>') && a === K.regOf(p)) { B.plan = []; return near(x, y, z); }
    const g = K.nearNode(x, y, z, K.regOf(p)); if (B.goal !== g || !B.plan.length) { B.goal = g; const from = a.includes('>') ? a.split('>')[Math.abs(K.N[a.split('>')[0]][1] - h.y) < Math.abs(K.N[a.split('>')[1]][1] - h.y) ? 0 : 1] : K.nearNode(h.x, h.y, h.z, a); B.plan = K.route(from, g).path.slice(); }
    const n = K.N[B.plan[0]]; if (n[3] === a ? near(n[0], n[1], n[2]) : to(n[0], n[2])) { const was = B.plan.shift(); if (K.ladderTo(was, B.plan[0])) { if (Math.hypot(n[0] - h.x, n[2] - h.z) > .3) { B.plan.unshift(was); I.x = (n[0] - h.x) * 2; I.z = (n[2] - h.z) * 2; } else I.hit = true; } } return false; // 梯子要按動作鍵才會爬
  }
  function fight(B) { K.nav(); if (V.ready() && G.foes.filter(f => !f.dead && f.zone === 'field' && f.z < 40).length > 7) V.call(); // 一格的決定：先顧眼前，再跑去最急的地方
    const h = G.hero, c = Q.can(); if (c.k === 'push' || c.k === 'sap' || (c.k === 'sword' && G.foes.some(f => !f.dead && Math.hypot(f.x - h.x, f.y - h.y, f.z - h.z) < 2.6))) { press(c.k === 'push' || c.k === 'sap' ? true : !I.act); I.x = I.z = 0; return; }
    const A = Q.alarms().filter(a => !a.who && a.t !== '雲梯架起中' && a.t !== '雲梯逼近' && a.t !== '雲梯繞到側面' && a.id[0] !== 't'), d = a => Math.hypot(a.x - h.x, (a.y - h.y) * 2, a.z - h.z) - a.lv * 14, a = A.sort((p, q) => d(p) - d(q))[0]; press(false);
    if (a) { if (walk(B, a.x, a.y, a.z) && (c.k === 'stone' || c.k === 'door' || c.k === 'keep')) press(true); return; } const e = G.eng[0], m = e && LAY.MACH[e.id]; if (m ? walk(B, m.x, m.y, m.z) : walk(B, ...K.N.roof.slice(0, 3))) press(true);
  }
  const ORDER = [['C2 SR1 SL1 WL2 WR2', 'stakes watchL watchR hoard'], ['C2 SR1 SL1 WL2 WR2 Y2', 'murder barb inner hoard hoard gloop door bow WL1 WR1 barracks port'], ['C2 SR1 SL1 WL2 WR2 Y2 Y3', 'murder barb barb inner hoard hoard gloop door bow barracks B3 B4 port Y4 WL1 WR1 bow door SL2 SR2 bow'], ['C2 SR1 SL1 WL2 WR2 Y2 Y3', 'murder barb barb barb inner hoard hoard hoard gloop gloop ER:bal EL:cat EY:cat door bow WL1 WR1 bow barracks SL2 SR2 Y4 TL2 port door Y5 Y6 bow WL3 WR3'], ['O1 O2 O3 O4 O9 O10 C2 SR1 SL1 WL2 WR2 Y2 Y3', 'murder barb barb barb inner hoard hoard hoard gloop gloop ER:bal EL:cat EY:cat door bow O5 O6 O7 O8 O11 O12 WL1 WR1 bow barracks SL2 SR2 Y4 port door bow cgate ctown cwall cgate cwall ctown cwall cgate ctown']];
  const kind = p => p[0] === 'S' || p[0] === 'Y' ? 'sword' : /[12]$/.test(p) && S.stage > 1 && p[0] !== 'C' ? 'xbow' : 'archer';
  const LIST = 'farm homes quarry farm homes mill lumber smithy quarry farm market homes smithy market lumber'.split(' ');
  /** 每天的房屋選擇：錢夠用就留糧，請得起就請傭兵。pick 可固定某項選擇。 */
  function habits(pick = {}) {
    for (const [k, r] of Object.entries({ base: 'armory', hall: 'feast', lord: 'chamber', ...pick.rooms })) D.choose(k, r);
    if (S.callers.length) R.admit(Math.random() * S.callers.length | 0);
    const rich = S.stage > 2 || S.wave > 8; if (S.up.farm) E.choose('farm', pick.farm || (rich ? 'store' : 'sell'));
    if (S.up.smithy) E.choose('smithy', pick.smithy || (S.wave > 4 ? 'arrow' : 'shield')); if (S.up.market && S.gold > 200) E.invite('merc');
  }
  let list = null;
  function village() { const HOME = list || LIST;  let n = 0; const nx = S.stage < 3 && X.stagePrice(S.stage + 1); if (nx && S.gold >= nx) return; for (const k of HOME) { const u = X.UP[k]; if (S.wave < 9 && n < 1 + (S.wave > 2) && S.up[k] < u.max && S.stage >= u.st && HOME.slice(0, HOME.indexOf(k)).every(q => S.up[q] > 0 || S.stage < X.UP[q].st || X.freePlot() < 0) && X.buy(k)) n++; } }
  function shop(save = true, home = true) {
    for (let i = 0; i < 3; i++) { const [a, b] = ORDER[S.stage]; for (const p of a.split(' ')) X.hire(kind(p), p); if (!i && home) village(); if (save && S.stage < 4 && X.ascend()) continue; const next = X.STAGES[S.stage + 1]; if (save && next && S.wave >= [1, 3, 6, 10][S.stage] && S.gold > next.cost * .35) return; for (const k of b.split(' ')) k.includes(':') ? X.build(...k.split(':')) : X.UP[k] ? X.buy(k) : X.hire(kind(k), k); for (const k of ['karm', 'kwall', 'kmail', 'kbell', 'kloop', 'karm', 'kwall', 'kmail', 'kbell', 'kloop', 'karm', 'kwall', 'kmail', 'kbell', 'kloop']) if (S.gold > 220) X.buy(k); if (S.stage > 2) { for (const k of ['xbow', 'sword', 'xbow', 'xbow']) if (S.gold > 200) X.hire(k); X.muster(); } return; }
  }
  /** 照軍情擺人：哪一側有雲梯要來，就派一名步兵和幾名弓弩手上側牆，沒事就調回正面。 */
  function flanks() {
    const V = S.stage > 3 ? 'U' : 'V', side = g => g[0] === 's' || g.slice(0, 2) === 'cS', f = X.waveOf(S.wave).flank, post = p => LAY.POSTS.find(q => q.id === p), at = p => ({ x: p.x, z: p.z, g: LAY.groupOf(p) }); for (const m of S.men) if (side(m.at.g)) { m.at = { x: 0, z: -11, g: 'yard' }; m.raw = 1; } X.muster();
    for (const k of ['L', 'R']) if (f && f[k]) for (const [i, z] of [[2, 'sword'], [1, 0], [3, 0], [4, 0]].slice(0, S.men.length < 9 ? 1 : S.men.length < 13 ? 2 : 3 + (S.men.length > 14))) { const m = S.men.filter(m => (m.kind === 'sword') === !!z && !side(m.at.g) && (z ? m.at.g === 'yard' : m.at.g !== 'yard')).sort((a, b) => (b.at.x * (k === 'L' ? -1 : 1)) - (a.at.x * (k === 'L' ? -1 : 1)))[0]; if (m) X.put(m, at(post(V + k + i))); }
  }
  /** 玩整局。smart：城主會救火；否則站著不動。 */
  function campaign(smart, crew = true, onStep, home = true, pick) { list = pick && pick.list;
    X.load(true); Q.start(crew); const notes = []; let time = 0, stuck = false;
    while (S.wave < X.lastWave()) {
      if (S.offer.length) BN.take(S.offer[Math.random() * S.offer.length | 0]); const g0 = S.gold; if (!(pick && pick.freeze && S.wave)) shop(true, home); habits(pick); if (smart) flanks(); const n = S.men.length, w = S.wave, B = mk(); let t = 0, low = 1e9; X.startWave();
      for (; !G.day && !G.over; t++) { if (t > 30 * 420) { stuck = true; break; } if (smart) fight(B); X.step(dt); low = Math.min(low, G.keepHp); if (onStep) onStep(); }
      rel(); time += t / 30; notes.push(`  波${w + 1} 階${S.stage} 金${g0}>${S.gold} 人${n}>${S.men.length} ${t / 30 | 0}秒 門${G.doorHp | 0} 塔${G.keepHp | 0}/${low | 0}${G.over ? ' 輸' : ''}`); if (G.over || stuck) break;
    } return { win: S.wave >= X.lastWave(), wave: S.wave, stage: S.stage, time, stuck, notes };
  }
  return { flanks, habits, walk, press, rel, mk, fight, shop, campaign, dt, I };
};
