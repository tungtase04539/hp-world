import test from 'node:test';
import assert from 'node:assert/strict';
import {planWalkingRoute,touchControlPoints,withinInteractionRadius} from '../tools/qa/tour_navigation.mjs';
import {throttleFromSlider,joyVector} from '../js/ui/touchmath.js';
function world(blocked){return {pState:{pos:{x:0,z:0}},gh:()=>2,footprints:{blocked},world:{resolveCollisions(){}}};}
test('arrived rider uses the authored interaction radius without forcing travel into an NPC hull',()=>{
 const point={x:-1059,z:210};
 assert.equal(withinInteractionRadius({x:-1056.8726010547189,z:210.5337703179316},point,4),true);
 assert.equal(withinInteractionRadius({x:-1054.9,z:210},point,4),false);
 assert.equal(withinInteractionRadius({x:-1055,z:210},point,4),true);
 for(const radius of [undefined,NaN,Infinity,0,-1])assert.equal(withinInteractionRadius(point,point,radius),false);
});
function verify(path,blocked){let previous={x:0,z:0};for(const point of path){const n=Math.ceil(Math.hypot(point.x-previous.x,point.z-previous.z)/.1);for(let i=1;i<=n;i++)assert.equal(blocked(previous.x+(point.x-previous.x)*i/n,previous.z+(point.z-previous.z)*i/n),false,JSON.stringify({previous,point,i}));previous=point;}}
test('replay walks around a roadside obstacle without cutting a corner',()=>{const blocked=(x,z)=>x>3&&x<7&&Math.abs(z)<2;const hp=world(blocked),before=structuredClone(hp.pState);const path=planWalkingRoute([{x:10,z:0}],hp);verify(path,blocked);assert.ok(Math.hypot(path.at(-1).x-10,path.at(-1).z)<1.5);assert.deepEqual(hp.pState,before);});
test('replay finds a sub-two-metre doorway instead of falling back through a wall',()=>{const blocked=(x,z)=>Math.abs(z)>8||x< -1||x>12||(x>4&&x<6&&Math.abs(z-2.25)>.5);const path=planWalkingRoute([{x:10,z:0}],world(blocked));verify(path,blocked);assert.ok(path.some(p=>p.z>1.7));});
test('replay refuses an enclosed destination even on a short route',()=>{const blocked=(x,z)=>Math.abs(z)>5||x< -1||x>12||(x>4&&x<6);assert.throws(()=>planWalkingRoute([{x:10,z:0}],world(blocked)),/No collision-free/);});
test('preview route endpoint plus appended NPC destination produces one arrival waypoint',()=>{
 const path=planWalkingRoute([{x:10,z:0},{x:10,z:0},{x:10,z:0}],world(()=>false));
 assert.deepEqual(path,[{x:10,z:0}]);
});
test('route clearance uses the actual mounted collision radius',()=>{
 for(const mounted of [{land:true},{land:true,r:1.1},{land:false}]){
  const hp=world(()=>false),radii=[];hp.pState.mounted=mounted;
  hp.world.resolveCollisions=(_p,r)=>radii.push(r);
  planWalkingRoute([{x:4,z:0}],hp);
  assert.ok(radii.length);assert.ok(radii.every(r=>r===(mounted.r||(mounted.land?.8:1.6))));
 }
});
test('walking routes avoid visible named NPC collision hulls as well as static walls',()=>{
 const hp=world(()=>false);hp.npc4={actors:[{namedRef:{data:{x:5,z:0},rig:{group:{visible:true}}}}]};
 const path=planWalkingRoute([{x:10,z:0}],hp);
 verify(path,(x,z)=>Math.hypot(x-5,z)<1.4);
});
test('traffic route probes snapshot car hulls without invoking collision side effects',()=>{
 const hp=world(()=>false);hp.pState.pos.y=2;
 hp.traffic={agents:[{type:'car',x:5,z:0,y:2,h:0}],pushOut(){throw Error('must not emit collision audio');}};
 const before=structuredClone(hp.traffic.agents),path=planWalkingRoute([{x:10,z:0}],hp);
 verify(path,(x,z)=>[-1.5,0,1.5].some(o=>Math.hypot(x-5,z-o)<1.7));
 assert.deepEqual(hp.traffic.agents,before);
});
test('an authorized arrival inside a conservative NPC margin can leave without cutting through the NPC',()=>{
 const hp=world(()=>false);hp.pState.pos={x:1.2,z:0};
 hp.npc4={actors:[{namedRef:{data:{x:0,z:0},rig:{group:{visible:true}}}}]};
 const before=structuredClone(hp.pState),path=planWalkingRoute([{x:5,z:0}],hp);
 assert.ok(path.length);assert.deepEqual(path.at(-1),{x:5,z:0});assert.deepEqual(hp.pState,before);
 assert.ok(path.every(p=>Math.hypot(p.x,p.z)>=1.2));
});
test('replanning uses the current actual pose and a fresh traffic snapshot without moving either',()=>{
 const hp=world(()=>false);hp.pState.mounted={land:true,r:.8};hp.pState.pos={x:2,z:0,y:2};
 hp.traffic={agents:[]};assert.deepEqual(planWalkingRoute([{x:10,z:0}],hp),[{x:10,z:0}]);
 hp.traffic.agents.push({type:'car',x:5,z:0,y:2,h:0});
 const before=structuredClone({pose:hp.pState,agents:hp.traffic.agents}),path=planWalkingRoute([{x:10,z:0}],hp);
 let previous=hp.pState.pos;
 for(const point of path){const steps=Math.ceil(Math.hypot(point.x-previous.x,point.z-previous.z)/.1);for(let i=1;i<=steps;i++)for(const offset of [-1.5,0,1.5])assert.ok(Math.hypot(previous.x+(point.x-previous.x)*i/steps-5,previous.z+(point.z-previous.z)*i/steps-offset)>=1.84);previous=point;}
 assert.deepEqual({pose:hp.pState,agents:hp.traffic.agents},before);
});
test('mounted touch input drags throttle relative to touchdown while steering with another finger',()=>{
 const throttle={x:300,y:400,width:60,height:300};
 for(const forward of [-1,1]){
  const {start,move}=touchControlPoints({right:1,forward,scale:40,mounted:true,throttle});
  assert.equal(start.length,2);assert.equal(move.length,2);
  assert.equal(Math.sign(throttleFromSlider(move[1].y-start[1].y,throttle.height)),forward);
  assert.equal(joyVector(start[0].x,start[0].y,move[0].x,move[0].y).x,1);assert.equal(move[0].y,start[0].y);
 }
 assert.throws(()=>touchControlPoints({mounted:true}),/throttle is not visible/);
});
