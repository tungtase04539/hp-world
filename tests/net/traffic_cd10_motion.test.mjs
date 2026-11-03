import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {Scene} from 'three';
import {createTraffic} from '../../js/traffic.js';
import {setup} from './traffic_cd10_graph_fixture.mjs';
const captures=JSON.parse(fs.readFileSync(new URL('./fixtures/traffic_cd10_motion.json',import.meta.url)));
const {net}=setup();
const traffic=createTraffic(new Scene(),{roadNet:net,groundHeight:()=>2,footSurfaceY:()=>2},{frozen:true});
const a=traffic.agents.find(a=>a.type==='bike');traffic.agents.splice(0,traffic.agents.length,a);
const physical=()=>JSON.stringify(['e','dir','s','x','z','h','v','latCur','prevLat','rb','prevRb','pk','avoid','avT','stationary','holdReason','next','prev','movement'].map(k=>a[k]));
function draw(p){
 Object.assign(a,p);const before=physical();traffic.update(.05,0,{x:a.x,z:a.z,y:100},{x:a.x,z:a.z,y:5});
 assert.equal(physical(),before,'rendering cannot mutate simulation state');
 const m=a.grp.arr;return {x:m[12],z:m[14],fx:m[8],fz:m[10]};
}
for(const [i,event]of captures.events.entries())test(`captured bike incident ${i+1} has no backwards drawn step or simulation mutation`,()=>{
 delete a.renderPose;
 const before=draw(event.before),after=draw(event.after),dot=(after.x-before.x)*after.fx+(after.z-before.z)*after.fz;
 assert.ok(dot>=-1e-8,`drawn step ${dot}m, original ${event.dot}m`);
});
test('a stopped bike applies a bounded lateral correction with a stable drawn heading',()=>{
 delete a.renderPose;const p={...captures.events[0].before,v:0,holdReason:'red',x:10,z:20,h:1.2};
 const before=draw(p),after=draw({...p,x:11,z:19,h:p.h+Math.PI});
 assert.ok(Math.hypot(after.x-before.x,after.z-before.z)<=.041,'maximum .8 m/s lateral draw correction');
 assert.ok(before.fx*after.fx+before.fz*after.fz>.999,'a held body does not flip on a tangent branch');
 assert.ok((after.x-before.x)*after.fx+(after.z-before.z)*after.fz>=-1e-8);
});

test('a converged held pose retains tiny progress changes and resumes from its last drawn position',()=>{
 delete a.renderPose;const p={...captures.events[0].before,v:0,holdReason:'red',x:10,z:20,h:1.2,s:20};
 for(let i=0;i<5;i++)draw(p);
 const before=draw({...p,s:20+1e-9});
 assert.equal(a.renderPose.s,20+1e-9,'the next frame compares against the actual last progress');
 const after=draw({...p,s:20.1,v:2,holdReason:null,x:10+Math.sin(1.2)*.1,z:20+Math.cos(1.2)*.1});
 assert.ok((after.x-before.x)*after.fx+(after.z-before.z)*after.fz>=0);
});
