import test from 'node:test';
import assert from 'node:assert/strict';
import {setup} from './traffic_cd9_ped_fixture.mjs';
test('leaving a walker edge clears a previous court wait clock',()=>{
 const {traffic,a,step}=setup('walk',true);
 Object.assign(a,{s:99.99,next:{e:2,dir:0,cos:0},walkV:1.1,v:1.1,lim:1.1,
   rb:6,roundWaitAt:12,side:1,latCur:5,crossDone:true});
 step();
 assert.notEqual(a.e,0,'fixture has left the old edge');
 assert.equal(a.roundWaitAt,null,'a later court gets its own full waiting allowance');
});
