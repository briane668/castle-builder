// 第一階段快速檢查，無須跑完戰役。
import assert from 'node:assert/strict';
import { pose, shieldOf } from '../js/pose.js';
import { WIND, HIT, THRU } from '../js/moves.js';
import { particleLimit } from '../js/quality.js';

const man = { x:0,y:0,z:0,yaw:0,kind:'sword',act:'melee',mine:1,shield:1,move:'chop' };
for (const spear of [0,1]) {
  const a = {...man,spear,move:spear?'over':'chop'};
  const at = swing => {
    a.swing = swing;
    pose(a);
    assert.ok(a.j.every(Number.isFinite));
    return shieldOf(a);
  };
  const start=at(0), wind=at(WIND);
  assert.ok(wind.y>start.y);
  at(HIT);
  assert.ok(at(THRU).x>start.x);
  assert.deepEqual(at(1),start);
}
const bow = {...man,kind:'archer',act:'bow',shield:0,raise:1,st:'follow',tm:.4};
pose(bow);
const hand=bow.j[26];
bow.tm=0;
pose(bow);
assert.ok(hand<bow.j[26]);
assert.ok(particleLimit(100)<particleLimit(10));
console.log('PASS 舉盾、踏步收勢、放箭後收手、大戰粒子上限');
for (const cls of ['knight','halberd','breaker']) {
  const unit={...man,cls,mv:1};
  for(let i=0;i<24;i++) {
    unit.phase=i*Math.PI/12;
    pose(unit);
    assert.ok(unit.j.every(Number.isFinite));
  }
}
import { equipment } from '../js/equipment.js';
import * as X from '../js/game.js';
let snapshot;
globalThis.localStorage={getItem:()=>snapshot,setItem:(_,v)=>{snapshot=v;}};
X.load(true);
for (const [tier,body] of ['mail','tabard','coat','plate','gothic'].entries()) {
  X.setStage(tier);
  X.save();
  X.load();
  for (const unit of X.S.men) assert.equal(equipment(unit).torso,body);
  for (const kind of ['archer','xbow','sword']) {
    const kit=equipment({tier,kind});
    assert.ok(kit.head && kit.arms && kit.legs);
    assert.equal(kit.torso,body);
    assert.equal(kit.legs==='plate',tier===4);
  }
}
console.log('PASS 五階守軍配甲與讀檔');
