// 開場只跟拍已出發的前鋒，所有節拍使用模擬時間。
export function makeSiege({G,LAY,to,view,play,calm}) {
  let filming=false, next=0, beat=0, lead=null, greeted=false;
  function skip() {
    if (filming && !G.day) Object.assign(to,view());
    filming=false;
  }
  function begin() {
    filming=!calm.matches;
    next=.85; beat=0; lead=null; greeted=false;
    play('tocsin');
  }
  function tick() {
    if (G.day || G.over) { filming=false; return; }
    const t=G.t-G.t0;
    if (t>18 || G.endT>0) { skip(); return; }
    if (filming && !lead) lead=G.foes.find(f=>f.standard);
    if (filming && (t>=5.6 || calm.matches || lead?.dead)) skip();
    if (filming && lead && t>1.35) {
      const s=Math.min(1,(t-1.35)/1.55,(5.6-t)/1.55);
      const u=s*s*(3-2*s), home=view();
      const shot={x:lead.x,y:1.4,z:lead.z,d:27,a:1.97,e:.29};
      for (const k in shot) to[k]=home[k]+(shot[k]-home[k])*u;
    }
    if (!greeted && t>1.6) { greeted=true; play('waveStart'); }
    if (t<next) return;
    let front=Infinity;
    for (const f of G.foes) if (!f.dead && f.zone==='field') front=Math.min(front,f.z);
    if (!isFinite(front)) return;
    if (front<12) { next=Infinity; return; }
    const approach=Math.max(0,Math.min(1,(LAY.spawnZ-front)/(LAY.spawnZ-12)));
    play('march',0,.24+.76*approach);
    next=t+(++beat%4===3?.34:.81)*(1-.32*approach);
  }
  return {begin,skip,tick};
}
