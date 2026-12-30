// 畫質跟著這台裝置，不跟著戰役存檔。
const key = 'castle.graphics.1';
const levels = {low:['低 · 省電',.8,0,420], medium:['中 · 均衡',1.25,2048,1000], high:['高 · 精細',2,4096,1600]};
let level = 'medium', meter = false;
try {
  const saved = JSON.parse(localStorage.getItem(key));
  if (typeof saved?.level === "string" && Object.hasOwn(levels,saved.level)) level = saved.level;
  meter = saved?.meter === true;
} catch {}
export function particleLimit(foes) {
  return levels[level][3] * (foes>80 && level!=='high' ? .6 : 1);
}
export function controls(icon) {
  return `<div class="displayOpts"><label>${icon('eye')} 畫質 <select id="quality">${Object.entries(levels).map(([k,[name]])=>`<option value="${k}" ${k===level?'selected':''}>${name}</option>`).join('')}</select></label>
    <label><input id="meter" type="checkbox" ${meter?'checked':''}> 顯示 FPS</label></div>`;
}
export function setupQuality(renderer,sun) {
  const badge = document.createElement('div');
  badge.id='frameRate';
  document.body.append(badge);
  let frames=0, start=0, last=0, slow=0, good=0, warm=0, k=1, hold=6; // k 是自動調低的解析度，hold 是再調高之前要順幾秒
  function apply() {
    const [,ratio,size] = levels[level];
    renderer.setPixelRatio(Math.min(devicePixelRatio,ratio)*k);
    renderer.shadowMap.needsUpdate = true;
    renderer.shadowMap.enabled = !!size;
    sun.castShadow = !!size;
    if (size && size!==sun.shadow.mapSize.x) {
      sun.shadow.map?.dispose();
      sun.shadow.map=null;
      sun.shadow.mapSize.set(size,size);
    }
    badge.hidden=!meter;
    badge.textContent='— FPS';
    frames=start=0;
  }
  apply();
  document.querySelector('#dlg').addEventListener('change',({target})=>{
    if (target.id==='quality') { level=target.value; k=1; hold=6; }
    else if (target.id==='meter') meter=target.checked;
    else return;
    apply();
    try { localStorage.setItem(key,JSON.stringify({level,meter})); } catch {}
  });
  /** 跑不順就自動降一點解析度，順了再慢慢調回來；調回來又卡的話，下次等更久。 */
  function adapt(now) {
    const dt=(now-last)/1000; last=now; if (!(dt>0 && dt<1) || (warm+=dt)<3) return; // 剛載入和切走分頁時不算
    if (dt>1/38) { slow+=dt; good=0; } else { slow=Math.max(0,slow-dt*2); good+=dt; }
    if (slow>1.5 && k>.6) { k=Math.max(.6,k*.85); hold=Math.min(120,hold*2); }
    else if (good>hold && k<1) k=Math.min(1,k/.85);
    else return;
    slow=good=0; apply();
  }
  return now=>{
    adapt(now);
    if (!meter) return;
    if (!start || document.hidden || now-start>3000) { start=now; frames=0; return; }
    frames++;
    if (now-start>=800) {
      badge.textContent=Math.round(frames*1000/(now-start))+' FPS';
      frames=0; start=now;
    }
  };
}
