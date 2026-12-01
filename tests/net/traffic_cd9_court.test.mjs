import test from 'node:test';
import assert from 'node:assert/strict';
import {setTrafficClock} from '../../js/traffic_rules.js';
import {setup} from './traffic_cd9_ped_fixture.mjs';
function fixture(eligible=true){
 const {traffic,a,step}=setup('walk',true),j={signal:false,rad:24,x:0,z:72};
 const arm={spec:{zebra:false}},c={j,stop:80,jx:0,jz:72,phase:0,a:arm};
 const state={owners:new Set(),pedestrians:new Map(),movements:new Map(),approaching:[]};
 traffic.junctionControl.controls.set(0,c);traffic.junctionControl.state.set(j,state);
 traffic.junctionControl.safeToCross=()=>false;
 if(eligible)traffic.junctionControl.walkTurnbackBoxes.add(j);
 Object.assign(a,{s:95,x:-5,z:65,side:-1,latCur:-7,lat01:.4,walkV:1.1,v:1.1,lim:1.1,rb:9,next:{e:1,dir:0,cos:1}});
 return {traffic,a,step,c,state};
}
test('a waiting walker in a short turning court turns on the same pavement after one cycle',()=>{
 const {a,step,state}=fixture();let now=0;setTrafficClock(()=>now*1000);
 try{step();now=59.95;step();assert.equal(a.dir,0);assert.equal(a.s,95);
  now=60;step();assert.equal(a.dir,1);assert.equal(a.s,5);assert.equal(a.latCur,7);
  assert.equal(a.x,-5);assert.equal(a.z,65);assert.equal(a.next,null);assert.equal(state.pedestrians.size,0);
 }finally{setTrafficClock(()=>Date.now());}
});
test('ordinary unsignalised crossings retain their existing wait policy',()=>{
 const {a,step}=fixture(false);let now=0;setTrafficClock(()=>now*1000);
 try{step();now=120;step();assert.equal(a.dir,0);assert.equal(a.s,95);}
 finally{setTrafficClock(()=>Date.now());}
});
test('a court zebra timeout skips the optional crossing without entering it',()=>{
 const {a,c,step,state}=fixture();c.a.spec.zebra=true;
 Object.assign(a,{s:82.6,x:-17.4,lat01:.7,next:{e:2,dir:0,cos:0},crossDone:false});
 let now=0;setTrafficClock(()=>now*1000);
 try{step();now=60;step();assert.equal(a.crossDone,true);assert.ok(a.s>82.6);assert.equal(a.latCur,-7);assert.equal(state.pedestrians.size,0);}
 finally{setTrafficClock(()=>Date.now());}
});
