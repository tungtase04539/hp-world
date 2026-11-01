import test from 'node:test';
import assert from 'node:assert/strict';
import {stopTargets,legalStop} from '../js/coach/traffic.js';

test('coach follows the final compound stripe and omits obsolete internal anchors',()=>{
 const plan={C:60,off:0,phases:[{g0:0,g:24}],amber:3,allRed:2,walk:[]};
 const line={ref:42,x:12,z:20,tx:1,tz:0,dx:-1,dz:0,hw:4,phase:0,plan,jx:40,jz:20};
 const net={signalLines:[line],junctions:[{signal:true,h:2,plan,arms:[
  {stop:true,c:'s',ox:100,oz:100,dx:1,dz:0,hw:4,trim:6}]}]};
 const targets=stopTargets(net);assert.equal(targets.length,1);
 assert.deepEqual(targets[0],{x:10,z:22,y:2.1,dx:-1,dz:0,jx:40,jz:20,phase:0,plan,entry:42});
 assert.equal(legalStop(targets[0],{pos:{x:10,z:22,y:2.1},yaw:Math.PI/2,speed:0,mounted:true},40),true);
 assert.deepEqual(stopTargets({...net,signalLines:[]}),[]);
});
import {signalPhase} from '../js/traffic_rules.js';
test('stop lesson uses a real signal stripe, red phase, incoming direction, elevation and a stopped vehicle',()=>{
 const net={junctions:[{x:0,z:0,h:2,signal:true,arms:[{c:'s',stop:true,ox:0,oz:0,dx:0,dz:1,hw:5,trim:4}]}]};
 const [target]=stopTargets(net);assert.ok(target);const state={pos:{...target},yaw:Math.PI,speed:0,mounted:true};
 const red=Array.from({length:102},(_,s)=>s).find(s=>signalPhase(target,s).vehicle===0);
 const green=Array.from({length:102},(_,s)=>s).find(s=>signalPhase(target,s).vehicle===2);
 assert.equal(legalStop(target,state,red),true);assert.equal(legalStop(target,state,green),false);
 for(const change of [{mounted:false},{speed:1},{yaw:0},{pos:{...target,y:8}},{pos:{...target,z:target.z-5}}])assert.equal(legalStop(target,{...state,...change},red),false);
 assert.deepEqual(stopTargets({junctions:[{...net.junctions[0],signal:false}]}),[]);
});
