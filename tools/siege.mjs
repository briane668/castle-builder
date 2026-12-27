import assert from 'node:assert/strict';
import {load,G,S,startWave,step} from '../js/game.js';
import {LAY} from '../js/layout.js';
import {makeSiege} from '../js/siege.js';
load(true);
const home={x:0,y:2,z:0,d:100,a:.5,e:.88}, to={...home}, sounds=[];
const scene=makeSiege({G,LAY,to,view:()=>home,play:(...a)=>sounds.push(a),calm:{matches:false}});
startWave(); scene.begin();
function advance(t) {
  for(let i=0;i<t*40;i++) { step(.025); scene.tick(); }
}
advance(4);
assert.equal(G.foes.filter(f=>f.standard).length,1);
assert(to.z>30);
scene.skip(); advance(2);
assert.deepEqual(to,home);
assert.equal(sounds[0][0],'tocsin');
const beats=sounds.filter(a=>a[0]==='march');
assert(beats.length>1 && beats.at(-1)[2]>beats[0][2]);
G.foes=[]; G.spawn=[]; advance(1);
assert(S.men.some(m=>m.cheer>0));
advance(2);
assert(G.day && !S.men.some(m=>m.cheer));
console.log('警鐘、前鋒、鏡頭接管、戰鼓、清場與天亮通過');
