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
  let frames=0, start=0;
  function apply() {
    const [,ratio,size] = levels[level];
    renderer.setPixelRatio(Math.min(devicePixelRatio,ratio));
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
    if (target.id==='quality') level=target.value;
    else if (target.id==='meter') meter=target.checked;
    else return;
    apply();
    try { localStorage.setItem(key,JSON.stringify({level,meter})); } catch {}
  });
  return now=>{
    if (!meter) return;
    if (!start || document.hidden || now-start>3000) { start=now; frames=0; return; }
    frames++;
    if (now-start>=800) {
      badge.textContent=Math.round(frames*1000/(now-start))+' FPS';
      frames=0; start=now;
    }
  };
}
