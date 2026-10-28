import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene, PerspectiveCamera } from 'three';
import { createTraffic } from '../../js/traffic.js';
import { setTrafficClock, signalPhase, signalState, vehicleOverlap, DEFAULT_PLAN } from '../../js/traffic_rules.js';

function setup(type, fourWay=false) {
  const roads=[{c:'s',pts:[[-100,72],[0,72]],traffic:{lanes:4}},
    {c:'s',pts:[[0,72],[0,-28]],traffic:{lanes:4}}];
  if(type==='walk')roads.splice(1,0,{c:'s',pts:[[0,72],[100,72]]});
  if(fourWay)roads.push({c:'s',pts:[[0,72],[0,172]]});
  const traffic=createTraffic(new Scene(),{groundHeight:()=>2,footSurfaceY:()=>2,trafficRoads:()=>roads});
  const player={x:-60,z:80,y:100};
  traffic.update(.05,0,player);
  const a=traffic.agents.find(a=>a.type===type);assert.ok(a);
  Object.assign(a,{e:0,dir:0,s:40,next:null,prev:null,lat01:.4,latCur:5,lane:1,lanes:2,
    x:-60,z:77,h:Math.PI/2,kill:false,v:3,lim:8,pk:0,avoid:0,avT:0,
    routeLane:null,progressAt:0,progressS:40,progressEdge:0,progressDir:0,stopAt:Infinity});
  const step=(camera,extra=[])=>{
    // Agents dropped from the list must be retired like removeAgent() does (kill=true): the spatial hash is only
    // rebuilt every 100 ms, so a dropped-but-live spawn near the fixture would otherwise block it as a ghost collider.
    const keep=new Set([a,...extra]);
    for(const other of traffic.agents)if(!keep.has(other))other.kill=true;
    traffic.agents.splice(0,traffic.agents.length,a,...extra);
    traffic.update(.05,0,player,camera?.position,camera);
  };
  return {traffic,a,step,player};
}

for(const fourWay of [false,true])for(const lat01 of [.4,.7])test(`straight sidewalk mouth obeys red then clears on green (${fourWay?'X':'T'}, ${lat01})`,()=>{
  const {traffic,a,step}=setup('walk',fourWay);
  const j={signal:true,rad:12,x:0,z:72};
  const c={j,stop:89.1,jx:0,jz:72,phase:0,plan:{...DEFAULT_PLAN,walk:[[30,55],[0,25]]},a:{spec:{zebra:true}}};
  const state={owners:new Set(),pedestrians:new Map(),movements:new Map(),approaching:[]};
  traffic.junctionControl.controls.set(0,c);traffic.junctionControl.state.set(j,state);
  Object.assign(a,{s:95,x:-5,z:65,side:-1,latCur:-7,lat01,walkV:1.4,v:1.4,lim:1.4,rb:3.5,next:{e:1,dir:0,cos:1}});
  let now=0;while(signalPhase(c,now).pedestrian)now++;
  setTrafficClock(()=>now*1000);
  try {
    for(let i=0;i<110;i++)step();
    assert.equal(a.e,0);assert.equal(a.s,95);assert.equal(state.pedestrians.size,0);
    now=30;assert.ok(signalState(c,now).walkRemaining>20);
    step();assert.ok(state.pedestrians.has(a));
    for(let i=0;i<240;i++)step();
    assert.equal(a.e,1);assert.ok(a.s>8);assert.equal(state.pedestrians.size,0);
  } finally {setTrafficClock(()=>Date.now());}
});

test('right-lane bike plans a left-only exit, changes lane and remains present',()=>{
  const {traffic,a,step}=setup('bike');
  step();assert.ok(traffic.agents.includes(a));assert.equal(a.kill,false);
  assert.equal(a.next.e,1);assert.equal(a.routeLane,0);
  let previous=a.latCur;
  for(let i=0;i<600 && a.e===0;i++) {
    step();assert.ok(traffic.agents.includes(a));assert.equal(a.kill,false);
    if(a.e===0)assert.ok(Math.abs(a.latCur-previous)<=.041);
    previous=a.latCur;
  }
  assert.equal(a.e,1);
});

test('raw 100 ms frames preserve vehicle distance with bounded 50 ms substeps',()=>{
  function run(rawDt){
    const {traffic,a,player}=setup('bike');
    Object.assign(a,{v:3,lim:8,vmax:8,next:{e:1,dir:0,cos:0,turn:-1},lane:0,routeLane:null,latCur:1.5,z:73.5});
    const start=a.s;
    for(let t=0;t<1-1e-6;t+=rawDt){traffic.agents.splice(0,traffic.agents.length,a);traffic.update(.05,t,player,undefined,undefined,rawDt);}
    assert.equal(a.kill,false);return a.s-start;
  }
  const normal=run(.05),slow=run(.1);
  assert.ok(normal>1);assert.ok(Math.abs(slow-normal)/normal<=.05,JSON.stringify({normal,slow}));
});

test('two parallel bikes retain their lateral separation through a real turn and edge transition',()=>{
  const {traffic,a,step}=setup('bike');
  Object.assign(a,{s:94,x:-6,z:73.5,latCur:1.5,lane:0,lanes:2,routeLane:0,v:3,lim:8,rb:6,audioId:1,
    progressAt:0,progressS:94,next:{e:1,dir:0,cos:0,turn:-1}});
  const b={...a,audioId:2,latCur:3,z:75,next:{...a.next},rollback:null};
  for(let i=0;i<60;i++){step(undefined,[b]);assert.ok(!vehicleOverlap(a,b));assert.ok(!a.kill&&!b.kill);}
  assert.ok(a.e!==0||a.s>95);assert.ok(b.e!==0||b.s>95);
});

test('a walker already on a zebra finishes when its walk window closes at an overlapping mouth',()=>{
  const {traffic,a,step}=setup('walk');
  const j={signal:true,rad:12,x:0,z:72},arm={spec:{zebra:true}};
  const c={j,stop:89.1,jx:0,jz:72,phase:0,plan:{...DEFAULT_PLAN,walk:[[30,55],[0,25]]},a:arm};
  const state={owners:new Set(),pedestrians:new Map([[a,arm]]),movements:new Map(),approaching:[]};
  traffic.junctionControl.controls.set(0,c);traffic.junctionControl.state.set(j,state);
  Object.assign(a,{s:91.7,side:-1,latCur:7,lat01:.7,walkV:1.4,rb:3.5,next:{e:1,dir:0,cos:1},crossDone:false,
    crossing:{start:7,end:-7,t:0,duration:10}});
  setTrafficClock(()=>0);
  try{for(let i=0;i<201;i++)step();assert.equal(a.crossing,null);assert.equal(state.pedestrians.size,0);assert.equal(a.side,1);}
  finally{setTrafficClock(()=>Date.now());}
});

test('lane change waits for an occupied target corridor without overlapping',()=>{
  const {traffic,a,step}=setup('bike');
  const blocker={...a,rollback:null,audioId:9999,latCur:1.5,z:73.5,v:0,lim:0,
    routeLane:null,next:{e:0,dir:0,cos:1,blocked:true},s:40,progressAt:0};
  for(let i=0;i<60;i++) {
    step(undefined,[blocker]);
    assert.equal(a.kill,false);assert.ok(!vehicleOverlap(a,blocker));
  }
  assert.ok(traffic.agents.includes(a));
});

test('no legal outgoing direction waits instead of deleting a visible agent',()=>{
  const {traffic,a,step}=setup('bike');
  traffic.graph.edges[1].oneway=2;traffic.graph.edges[0].oneway=1;
  for(let i=0;i<3;i++)step();assert.equal(a.next.blocked,true);assert.equal(a.kill,false);
  for(let i=0;i<200;i++)step();
  assert.ok(traffic.agents.includes(a));assert.equal(a.e,0);
});

test('stalled distant visible vehicle survives both recovery paths; outside view can retire',()=>{
  const {traffic,a,step,player}=setup('bike');
  player.x=-200;player.z=77;
  Object.assign(a,{v:0,lim:0,waitT:101,progressAt:-200000,stationary:200,
    next:{e:1,dir:0,cos:0,turn:-1},replanAt:1000});
  const camera=new PerspectiveCamera(55,16/9,.1,2000);
  camera.position.set(-200,8,77);camera.lookAt(-60,2,77);camera.updateMatrixWorld();
  step(camera);assert.ok(traffic.agents.includes(a));assert.equal(a.kill,false);
  camera.lookAt(-400,2,77);camera.updateMatrixWorld();a.recoveryAt=0;
  step(camera);assert.equal(a.kill,true);
});
