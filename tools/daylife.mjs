import assert from 'node:assert/strict';
import {load,S,G,startWave,step} from '../js/game.js';
load(true);
const posts=S.men.map(m=>[m.x,m.y,m.z]);
const left=S.men.find(m=>m.at.g==='wL'), right=S.men.find(m=>m.at.g==='wR');
function advance(seconds) {
  for(let i=0;i<seconds*40;i++) step(.025);
}
advance(2);
assert(left.x<left.pt.x && right.x===right.pt.x);
assert(S.men.some(m=>m.salute===1));
advance(8);
assert(right.x>right.pt.x && left.x===left.pt.x);
startWave();
assert(!G.day);
assert.deepEqual(S.men.map(m=>[m.x,m.y,m.z]),posts);
assert(S.men.every(m=>!m.salute && !m.onDuty));
console.log('巡邏、敬禮、輪班及開戰歸位通過');
