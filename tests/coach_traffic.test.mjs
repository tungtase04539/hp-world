import test from 'node:test';
import assert from 'node:assert/strict';
import {stopTargets,legalStop} from '../js/coach/traffic.js';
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
