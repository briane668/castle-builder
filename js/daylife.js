// 白天的勤務不寫回部署點。兩翼輪流巡視，遇到相鄰哨位、斷牆或落差就停。
import { standAt } from './layout.js';
const routes = new WeakMap();
function reach(m,men,gaps,side) {
  const p=m.pt, prior=routes.get(m);
  if (!gaps.length && prior && prior.p===p && prior.n===men.length && prior.side===side && prior.gaps===gaps.length) return prior.length;
  let length=0;
  for(let i=1;i<=9;i++){
    const x=p.x+side*i*.36;
    const surface=standAt({x,z:p.z,g:m.at.g});
    if (!surface || Math.abs(surface[0]-p.y)>.08 || gaps.some(g=>g.fix<1 && Math.abs(g.x-x)<2)) break;
    length=i*.36;
  }
  if (!gaps.length) routes.set(m,{p,n:men.length,side,gaps:gaps.length,length});
  return length;
}
export function duty(m,men,h,time,dt,gaps) {
  const p=m.pt;
  if (!p || m.raw || m.kind==='sword') return;
  const side=m.at.g==='wL'?-1:m.at.g==='wR'?1:0;
  const clock=(time+(side===1?8:0))%16;
  const near=Math.hypot(m.x-h.x,m.y-h.y,m.z-h.z)<2.8;
  const greet=near && clock>1 && clock<3.4;
  if (!side && !greet && !m.onDuty) return;
  m.onDuty=true;
  m.salute=greet ? Math.min(1,(clock-1)*4,(3.4-clock)*4) : 0;
  let goal=p.x;
  if (side && clock<8 && !near) {
    let span=reach(m,men,gaps,side);
    for(const other of men) {
      if (other===m || other.at.g!==m.at.g) continue;
      const dist=(other.at.x-p.x)*side;
      if(dist>0) span=Math.min(span,Math.max(0,dist-1.2));
    }
    goal+=span*side*Math.max(0,Math.min(1,clock/2.8,(8-clock)/2.8));
  }
  const dx=goal-m.x, step=Math.sign(dx)*Math.min(Math.abs(dx),1.5*dt);
  m.x+=step;
  m.mv=dt>0?Math.abs(step)/dt/1.5:0;
  m.phase+=Math.abs(step)*3.6;
  const face=greet?Math.atan2(h.x-m.x,h.z-m.z):m.mv>.02?Math.sign(dx)*Math.PI/2:p.face;
  const angle=face-m.yaw;
  m.yaw+=Math.atan2(Math.sin(angle),Math.cos(angle))*Math.min(1,dt*8);
  m.act=m.kind==='xbow'?'xbow':'bow';
  m.raise=m.draw=m.reach=m.crouch=0;
}
