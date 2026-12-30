// 微縮版沿用骨架與碰撞範圍；網址加 ?classic=1 可回到細節版。
import { bend } from './land.js';
import * as T from '../lib/three.module.min.js';
export const miniature = new URLSearchParams(globalThis.location?.search).get('classic') !== '1';

export function carveMen(parts, {merge, lathe, at, tint, box, paint}) {
  // 木雕的切面和顏色直接烘在共用幾何上。
  const carved = g => {
    if (g.index) g = g.toNonIndexed();
    g.computeVertexNormals();
    return g;
  };
  const bead = (w,h,d,x,y,z,color) => tint(at(new T.IcosahedronGeometry(1,1).scale(w,h,d),x,y,z),color);
  const face = lathe([[0,-.116],[.066,-.109],[.094,-.078],[.104,-.032],[.103,.048],[.082,.093],[0,.112]],12);
  parts.head = merge([
    paint(carved(face),(x,y)=>new T.Color(y<-.09?0xc68255:0xd8a177)),
    tint(at(new T.ConeGeometry(.014,.022,4),0,-.032,.108,Math.PI/2),0xd88f5e),
    ...[-1,1].flatMap(s=>[
      bead(.017,.026,.019,s*.1,-.032,0,0xdb925f),
      bead(.009,.018,.007,s*.042,-.017,.094,0x241822),
      tint(at(box(.034,.007,.006),s*.041,.009,.096,0,s*.4,s*.29),0x35211c)
    ])
  ]);
  const cap = lathe([[.09,-.015],[.113,.004],[.114,.054],[.088,.1],[.048,.12],[0,.125]],12);
  const p = cap.attributes.position;
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i), z=p.getZ(i), y=p.getY(i);
    p.setY(i,y+Math.min(1,Math.max(0,1-y/.09))*(.65*z-.017+.19*x));
  }
  parts.hair = merge([carved(cap),...[-1,1].map(s=>bead(.012,.034,.027,s*.098,.006,.038,0xece1ce))]);
  // 盾徽、肩披直接合入共用網格。銀邊老兵、金邊精銳，金色腰帶留給隊長。
  for(const [rank,trim] of [[1,0xbbcbd4],[2,0xf6c455]]) {
    const panel = new T.Shape();
    panel.moveTo(-.32,.32); panel.lineTo(0,.42); panel.lineTo(.32,.32);
    panel.lineTo(.27,-.19); panel.lineTo(0,-.56); panel.lineTo(-.27,-.19); panel.closePath();
    const face = new T.ExtrudeGeometry(panel,{depth:.038,bevelEnabled:false});
    const badge = [tint(face.clone(),trim),tint(face.scale(.9,.91,1).translate(0,0,.009),0x17396f),
      tint(box(.24,.16,.014,0,.01,.053),trim),tint(box(.06,.11,.016,0,-.02,.061),0x172437)];
    for(const x of [-.09,0,.09]) badge.push(tint(box(.06,.065,.014,x,.118,.053),trim));
    if(rank===2) for(const s of [-1,1]) badge.push(tint(at(box(.21,.036,.015),s*.084,-.19,.054,0,0,s*.48),trim));
    parts['guardShield'+rank]=merge(badge);
    const mantle = lathe([[.266,.68],[.267,.734],[.266,.748],[.24,.91],[.138,1.03],[.09,1.07]],12).scale(1,1,.81);
    parts['mantle'+rank] = merge([
      paint(carved(mantle),(x,y)=>new T.Color(y<.74 || y>1.04 ? trim : rank===2?0x163569:0x344a58)),
      tint(at(new T.OctahedronGeometry(.035),.104,.875,.183),trim)
    ]);
  }
  parts.foot = merge([tint(carved(lathe([[0,-.04],[.058,-.04],[.061,-.005],[.051,.026],[0,.043]],8).scale(1,1,2.16).translate(0,0,.06)),0x533226),
    tint(at(new T.CylinderGeometry(.059,.05,.096,8),0,.064,0),0x6c4028)]);
  // 布衣和獸人的皮甲加厚。金屬甲冑不能放大，會變成胖子（作者說很怪）；人類的身體由 people.js 的 KB、KS、KL 收回正常比例。
  for(const key of 'torso skirt cape lcape harness plates'.split(' '))
    parts[key]?.scale(1.23,1,1.24);
  for(const key of 'arm fore thigh shin'.split(' '))
    parts[key]?.scale(1.37,1,1.37);
  for(const key of ['torso','arm','thigh','skirt','shin']) parts[key]=carved(parts[key]);
  parts.skirt = paint(parts.skirt,(x,y)=>new T.Color(y>.96?0xc1ac91:0xffffff));
}

export function paintTown(mats) {
  // 保留石牆原有的潮痕和苔蘚，讓屋瓦和木料帶出日曬色差。
  for(const m of Object.values(mats)) if(m?.bumpMap) m.bumpMap=null;
  for (const key of ['stone','flag','rubble']) {
    const m=mats[key];

    m.color.setHex(key==='flag' ? 0xb4bfcb : 0xaebccb); // 風化的灰石
  }
  for(const key of ['wood','dark','log','pale']) mats[key].color.setRGB(...{wood:[1.25,1.38,1.5],dark:[1.7,2,2.3],log:[1.25,1.42,1.6],pale:[.55,.48,.43]}[key]); // 曬久了的灰褐木頭
  mats.roof.map=mats.shingle.map;
  mats.glow.color.setRGB(4,1.35,.13);
  for(const [key,color] of Object.entries({
    roof:0x9e4640,shingle:0x844337,slate:0x314156,thatch:0xb18a4e,
    plaster:0xd7c39a,canvas:0xd9c49e,cloth:0x183669,green:0x445128,
    cabbage:0x75804a,dirt:0x775235,grit:0x978372
  })) {
    const m=mats[key]; if (key==='roof' || key==='shingle' || key==='thatch') {
      m.color.setRGB(...(key==='thatch'?[.72,.7,.66]:key==='roof'?[.8,.82,.8]:[.72,.78,.8]));
    } else { m.map=null; m.color.setHex(color); } m.flatShading=true;
  }
}

// 火盆位置同時供城門模型與光暈使用。
export function beacon(stage) {
  return stage ? [2.89, 3.9, .96] : [2.3, 3.1, -2.38];
}

// 共用柔邊貼圖，避免為每支火把加入逐像素光源。
export function siegeLight(scene, sky, sun, renderer) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 96;
  const ctx = canvas.getContext('2d'), brush = ctx.createRadialGradient(48,48,0,48,48,48);
  for (const [r,a] of [[0,1],[.1,.8],[.36,.32],[.68,.09],[1,0]])
    brush.addColorStop(r,'rgba(255,255,255,'+a+')');
  ctx.fillStyle = brush;
  ctx.fillRect(0,0,96,96);
  const map = new T.CanvasTexture(canvas);
  function halo(color, blend) {
    const sprite = new T.Sprite(new T.SpriteMaterial({map,color,blending:blend,depthWrite:false,toneMapped:false}));
    scene.add(sprite);
    return sprite;
  }
  const fires = [-1,1].map(sign=>({sign,glow:halo(0xff942b,T.AdditiveBlending)}));
  const smoke = Array.from({length:10},()=>halo(0x262729,T.NormalBlending));
  const dawn = new T.Color(0xb9c6cf), ash = new T.Color(0x687581);
  const gold = new T.Color(0xffecd0), steel = new T.Color(0xb9d4ff);
  const rim = new T.DirectionalLight(0xffddb5,.36);
  rim.position.set(5,2,-4);
  scene.add(rim);
  sky.color.setHex(0xb6cced);
  sky.groundColor.setHex(0x876c60);
  let time = 0;
  return (dt, battle, distance, stage, spawnZ, hidden) => {
    time += dt;
    const fog = scene.fog;
    fog.color.copy(dawn).lerp(ash,battle);
    scene.background.copy(fog.color);
    fog.near = Math.max(4,distance*(stage>3 ? 1.1-.22*battle : .88));
    fog.far = distance+(stage>3 ? 230-150*battle : 95-32*battle); // 王城白天要看得到湖的對岸
    sun.position.y = sun.target.position.y + 46 + 13*battle;
    sun.color.copy(gold).lerp(steel,battle);
    sun.intensity = 3.45 - 1.67*battle;
    rim.intensity = .36 + .56*battle;
    sky.intensity = 2.05 + .28*battle;
    renderer.toneMappingExposure = 1.06 - .1*battle;
    const [x,y,z] = beacon(stage);
    for (const {sign,glow} of fires) {
      const flicker = Math.sin(11*time+sign)*.11 + Math.sin(16*time)*.055;
      glow.visible = !hidden;
      bend(glow.position.set(sign*x,y+.27,z+.18));
      glow.scale.setScalar(3.7+flicker+1.4*battle);
      glow.material.opacity = .72 + .15*battle + flicker;
    }
    smoke.forEach((p,i)=>{
      p.visible = !hidden && battle>.04;
      if(!p.visible) return;
      const u = (time*.09+i*.2)%1;
      bend(p.position.set((i<5?-15:18)+u*8,1+u*17,spawnZ-5));
      p.scale.setScalar(9+u*19);
      p.material.opacity = battle*.62*Math.sin(u*Math.PI);
    });
  };
}
