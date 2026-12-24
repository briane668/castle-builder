// 測試用的城主機器人：會走路、救火、買東西。check.js 用它玩整局。
module.exports = (X, Q, K, LAY) => {
  const { S, G } = X, I = Q.inp, dt = 1 / 30, press = v => { if (v && !I.act) I.hit = true; I.act = v; }, rel = () => { I.x = I.z = 0; I.act = I.hit = false; };
  const mk = () => ({ plan: [], goal: null, stuck: 0 });
  /** 用真正的搖桿輸入走到一點，到了回傳 true。 */
  function walk(B, x, y, z, r = .4) {
    const h = G.hero, p = { x, y, z }, a = K.regOf(h), to = (X, Z) => { const d = Math.hypot(X - h.x, Z - h.z); if (d < r) { I.x = I.z = 0; return true; } I.x = (X - h.x) / d; I.z = (Z - h.z) / d;
      B.still = Math.hypot(h.x - (B.px ?? 99), h.z - (B.pz ?? 99)) < .02 ? (B.still || 0) + 1 : 0; B.px = h.x; B.pz = h.z; if (B.still > 8) B.side = 14; if (B.side > 0) { B.side--; [I.x, I.z] = h.zone === 'yard' ? [I.x * .5, -.9] : [I.z, -I.x]; } return false; }; // 卡住就往旁邊繞
    if (!a.includes('>') && a === K.regOf(p)) { B.plan = []; return to(x, z); }
    const g = K.nearNode(x, y, z, K.regOf(p)); if (B.goal !== g || !B.plan.length) { B.goal = g; const from = a.includes('>') ? a.split('>')[Math.abs(K.N[a.split('>')[0]][1] - h.y) < Math.abs(K.N[a.split('>')[1]][1] - h.y) ? 0 : 1] : K.nearNode(h.x, h.y, h.z, a); B.plan = K.route(from, g).path.slice(); }
    const n = K.N[B.plan[0]]; if (to(n[0], n[2])) B.plan.shift(); return false;
  }
  function fight(B) { K.nav(); // 一格的決定：先顧眼前，再跑去最急的地方
    const h = G.hero, c = Q.can(); if (c.k === 'push' || (c.k === 'sword' && G.foes.some(f => !f.dead && Math.hypot(f.x - h.x, f.y - h.y, f.z - h.z) < 2.6))) { press(c.k === 'push' ? true : !I.act); I.x = I.z = 0; return; }
    const A = Q.alarms().filter(a => !a.who && a.t !== '雲梯架起中' && a.t !== '雲梯逼近'), d = a => Math.hypot(a.x - h.x, (a.y - h.y) * 2, a.z - h.z) - a.lv * 14, a = A.sort((p, q) => d(p) - d(q))[0]; press(false);
    if (a) { if (walk(B, a.x, a.y, a.z) && (c.k === 'stone' || c.k === 'door')) press(true); return; } const e = G.eng[0], m = e && LAY.MACH[e.id]; if (m ? walk(B, m.x, m.y, m.z) : walk(B, ...K.N.roof.slice(0, 3))) press(true);
  }
  const ORDER = [['C2 SR1 SL1 WL2 WR2', 'stakes watchL watchR hoard'], ['C2 SR1 SL1 WL2 WR2 Y2', 'murder door bow WL1 WR1 barracks port'], ['C2 SR1 SL1 WL2 WR2 Y2 Y3', 'murder door bow barracks port Y4 WL1 WR1 bow door SL2 SR2 bow'], ['C2 SR1 SL1 WL2 WR2 Y2 Y3', 'murder ER:bal EL:cat EY:cat door bow WL1 WR1 bow barracks SL2 SR2 Y4 TL2 port door Y5 Y6 bow WL3 WR3']];
  const kind = p => p[0] === 'S' || p[0] === 'Y' ? 'sword' : /[12]$/.test(p) && S.stage > 1 && p[0] !== 'C' ? 'xbow' : 'archer';
  function shop(save = true) {
    for (let i = 0; i < 3; i++) { const [a, b] = ORDER[S.stage]; for (const p of a.split(' ')) X.hire(kind(p), p); if (save && S.stage < 3 && X.ascend()) continue; const next = X.STAGES[S.stage + 1]; if (save && next && S.wave >= [1, 3, 6][S.stage] && S.gold > next.cost * .35) return; for (const k of b.split(' ')) k.includes(':') ? X.build(...k.split(':')) : X.UP[k] ? X.buy(k) : X.hire(kind(k), k); return; }
  }
  /** 玩整局。smart：城主會救火；否則站著不動。 */
  function campaign(smart, crew = true, onStep) {
    X.load(true); Q.start(crew); const notes = []; let time = 0, stuck = false;
    while (S.wave < X.WAVES.length) {
      const g0 = S.gold; shop(); const n = S.men.length, w = S.wave, B = mk(); let t = 0; X.startWave();
      for (; !G.day && !G.over; t++) { if (t > 30 * 420) { stuck = true; break; } if (smart) fight(B); X.step(dt); if (onStep) onStep(); }
      rel(); time += t / 30; notes.push(`  波${w + 1} 階${S.stage} 金${g0}>${S.gold} 人${n}>${S.men.length} ${t / 30 | 0}秒 門${G.doorHp | 0} 旗${G.flag | 0}${G.over ? ' 輸' : ''}`); if (G.over || stuck) break;
    } return { win: S.wave >= X.WAVES.length, wave: S.wave, stage: S.stage, time, stuck, notes };
  }
  return { walk, press, rel, mk, fight, shop, campaign, dt, I };
};
