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
/** 自動省力的五級：[解析度倍率, 陰影隔幾格更新, 拿掉凹凸和髒汙, 不畫影子]。都不用重新編譯，切換時不會頓。 */
const STEPS = [[1,2,0,0],[.85,4,0,0],[.75,4,1,0],[.6,6,1,0],[.5,0,1,1]];
const CAP = {low:1.1e6, medium:2.1e6, high:8.3e6}; // 大螢幕的總像素上限
let step = 0;
try { step = Math.min(STEPS.length-1, Math.max(0, JSON.parse(localStorage.getItem(key))?.step|0)); } catch {}
const save = () => { try { localStorage.setItem(key,JSON.stringify({level,meter,step})); } catch {} };
/** 開畫布前先問：上次就跑不動的話不要反鋸齒，這個只能在一開始決定。 */
export const smooth = () => level==='high' || level==='medium' && step<2;
export const effort = () => ({ step, every:STEPS[step][1], lite:!!STEPS[step][2] });
/** 顯示卡沒有在用，全靠處理器硬畫。 */
export const software = name => /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name || '');
export function gpuName(renderer) {
  const gl = renderer.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info');
  return String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '');
}
export function setupQuality(renderer,sun,scene) {
  const badge = document.createElement('div'), gpu = gpuName(renderer), short = (gpu.match(/ANGLE \([^,]*, ([^,(]*)/)?.[1] || gpu).trim().slice(0,44);
  badge.id='frameRate';
  document.body.append(badge);
  if (software(gpu) && !navigator.webdriver) {
    const w=document.createElement('button'); w.id='noGpu'; w.textContent='瀏覽器沒有用到顯示卡，所以會非常卡。請到瀏覽器設定的「系統」打開「硬體加速」（圖形加速），再重新啟動瀏覽器。（點一下關閉）';
    w.onclick=()=>w.remove(); document.body.append(w);
  }
  let frames=0, start=0, last=0, slow=0, good=0, warm=0, busy=0, worn=0, hold=8, dressed=-1; // hold 是升回去之前要順幾秒
  function dress() { // 凹凸和影子直接改數值，不換材質
    if (dressed===step) return; dressed=step; const [,,lite,bare]=STEPS[step];
    scene.traverse(o=>{
      if (!o.isMesh) return;
      for (const m of [o.material].flat()) if (m.bumpMap) { m.userData.bump??=m.bumpScale; m.bumpScale=lite?0:m.userData.bump; }
      if (o.receiveShadow || o.userData.shade) { o.userData.shade=1; o.receiveShadow=!bare; }
    });
  }
  function apply() {
    const [,ratio,size] = levels[level], w=Math.max(1,innerWidth*innerHeight);
    renderer.setPixelRatio(Math.min(devicePixelRatio,ratio,Math.sqrt(CAP[level]/w))*STEPS[step][0]);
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
    frames=start=busy=0; dress();
  }
  apply(); addEventListener('resize',apply);
  document.querySelector('#dlg').addEventListener('change',({target})=>{
    if (target.id==='quality') { level=target.value; step=0; hold=8; }
    else if (target.id==='meter') meter=target.checked;
    else return;
    apply(); save();
  });
  /** 跑不順就省一級，很慢就一次省兩級；順了再試著升回去，升了又卡的話下次等更久。 */
  function adapt(now) {
    const dt=(now-last)/1000; last=now; if (!(dt>0 && dt<4) || document.hidden || (warm+=Math.min(dt,.5))<2.5) return; // 剛載入和切走分頁時不算
    if (dt>1/40) { slow+=dt; good=0; } else { slow=Math.max(0,slow-dt*2); good+=dt; }
    if (slow>1.2 && step<STEPS.length-1) { step=Math.min(STEPS.length-1,step+(dt>1/18?2:1)); hold=Math.min(240,hold*2); }
    else if (good>hold && step>0) step--;
    else return;
    slow=good=0; apply(); save();
  }
  /** ms 是上一格處理器花的時間。 */
  return (now,ms=0)=>{
    adapt(now); if (step>1 && now-worn>2000) { worn=now; dressed=-1; dress(); } // 新蓋的東西也要跟著省
    if (!meter) return;
    if (!start || document.hidden || now-start>6000) { start=now; frames=busy=0; return; }
    frames++; busy+=ms;
    if (now-start>=800) {
      badge.textContent=Math.round(frames*1000/(now-start))+' FPS · 處理器 '+(busy/frames).toFixed(0)+' ms · '+renderer.domElement.width+'×'+renderer.domElement.height+' · 省力 '+step+'/4 · '+short;
      frames=busy=0; start=now;
    }
  };
}
