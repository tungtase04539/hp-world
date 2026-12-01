import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene} from 'three';
import {NumericLRU,numericKey} from '../../js/traffic_cache.js';
import {buildRoadGraph} from '../../js/roadgraph.js';
import {laneTurnPoint,lanePoint} from '../../js/traffic_path.js';
import {createMovementConflicts} from '../../js/traffic_movements.js';
import {createTraffic} from '../../js/traffic.js';
import {buildRoadNet} from '../../js/roadnet.js';
import {ROADS_DT} from '../../js/mapdata.js';
import {OSM_SIGNALS,OSM_CROSSINGS,ROAD_MARK_EVIDENCE} from '../../js/roadmarks.js';
import {setTrafficClock,vehicleOverlap} from '../../js/traffic_rules.js';
import {setup} from './traffic_fixture.mjs';

test('numeric geometry LRU refreshes recency and enforces both bounds',()=>{
 const cache=new NumericLRU(3,12);
 for(let i=0;i<3;i++)cache.set(i,{bytes:4,i});
 assert.equal(cache.get(0).i,0);cache.set(3,{bytes:4});assert.equal(cache.get(1),undefined);
 cache.set(4,{bytes:9});assert.equal(cache.size,1);assert.equal(cache.bytes,9);
 cache.clear();assert.equal(cache.bytes,0);assert.equal(cache.size,0);
 assert.equal(numericKey([1,.05,3]),numericKey(new Float64Array([1,.05,3])));
 assert.notEqual(numericKey([1,.05,3]),numericKey([1,.051,3]));
});

test('the wait graph finds mixed dependency cycles behind a lane front',()=>{
 const {jc,west,east,vehicle}=setup();
 const agents=Array.from({length:5},(_,i)=>Object.assign(vehicle(west^1,east,i+1),{s:10+i*4,v:0,lim:0}));
 const [a,b,c,d]=agents;a.leader=b;b.rollbackBlocker=c;c.slotBlocker=d;d.mergeBlocker=a;
 assert.deepEqual(jc.findWaitCycles(agents).map(c=>c.map(a=>a.audioId)),[[1,2,3,4]]);
 assert.equal(jc.waitGraph.get(agents[4]).size,0);
 d.mergeBlocker=null;assert.equal(jc.findWaitCycles(agents).length,0);
});

test('exact sweep geometry preserves shallow, sharp and U-turn paths for many lateral offsets',()=>{
 let fixtures=0;
 for(const angle of [0,.025,.1,.3,.7,1.3,2.2,Math.PI])for(const entryLat of [.731,1.5056,3.137])for(const radius of [2.373,4.137,5.83,7.2339,8.593]){
  const g=buildRoadGraph([{c:'s',hw:6,pts:[[-80,0],[0,0]],traffic:{lanes:2}},
   {c:'s',hw:6,pts:[[0,0],[Math.cos(angle)*80,Math.sin(angle)*80]],traffic:{lanes:2}}]);
  const ei=g.edges.findIndex(e=>e.xs[0]===-80),ni=angle===Math.PI?ei:g.edges.findIndex((e,i)=>i!==ei);
  if(ni<0)continue;
  const dir=angle===Math.PI?1:0,e=g.edges[ei],en=g.edges[ni],stop=e.L-15;
  const c=createMovementConflicts(g,new Map([[ei*2,{stop,j:{x:0,z:0,rad:12}}]]));
  const m={approach:ei*2,next:ni*2+dir,e:ei,dir:0,nextE:ni,nextDir:dir,entryLat,exitLat:1.0793,radius,type:'bike'};
  const sweep=c.sweep(m),p={};let maxError=0;
  for(const row of sweep.points){const u=row.pos+stop-e.L;if(Math.abs(u)>radius-.51)continue;
   laneTurnPoint(e,0,en,dir,u,radius,entryLat,m.exitLat,p);
   maxError=Math.max(maxError,Math.hypot(row.x-p.x,row.z-p.z));
  }
  assert.ok(maxError<1e-8,`angle=${angle}, lateral=${entryLat}, radius=${radius}, error=${maxError}`);fixtures++;
 }
 assert.ok(fixtures>=120);
});

test('real compound approach 326 has a committed route and zero-delta updates stay finite',()=>{
 // The authored ref/route fixture predates TRSIG's three Opera signals.
 const net=buildRoadNet(ROADS_DT,{groundHeightNoDeck:()=>2,isWater:()=>false,R:1600,OWNER_SIGNALS:[],OSM_SIGNALS,OSM_CROSSINGS,MARKS:ROAD_MARK_EVIDENCE});
 let now=0;setTrafficClock(()=>now*1000);
 try{
  const t=createTraffic(new Scene(),{groundHeight:()=>2,footSurfaceY:()=>2,roadNet:net}),jc=t.junctionControl;
  const a={type:'bike',e:163,dir:0,latCur:1,lane:0,lanes:1,rb:6,next:{e:422,dir:0,lane:0,cos:1}};
  const chain=jc.routeFor(a);assert.ok(chain);assert.equal(chain[0].ref,844);assert.equal(chain[0].lane,1);
  assert.ok(chain.some(v=>v.ref===1194));assert.equal(jc.movementOf(a,jc.controls.get(326)).exitLane,chain[0].lane);
  for(const dt of [.05,0,.05,0,.05]){now+=dt;t.update(dt,now,{x:-5,z:72,y:100});
   for(const a of t.agents)for(const k of ['v','s','x','z'])assert.ok(Number.isFinite(a[k]),`${a.audioId}.${k}`);
  }
 }finally{setTrafficClock(()=>Date.now());}
});

for(const bikeFirst of [false,true])test(`a dead-end U-turn reserves its bulb across lateral slots (${bikeFirst?'bike':'car'} first)`,()=>{
 const roads=[{c:'s',hw:4.5,traffic:{lanes:2},pts:[[-100,72],[0,72],[80,72]]}];
 let now=0;setTrafficClock(()=>now*1000);
 try{
  const t=createTraffic(new Scene(),{groundHeight:()=>2,footSurfaceY:()=>2,trafficRoads:()=>roads});t.update(.05,0,{x:0,z:72,y:100});
  const entry=t.graph.edges.findIndex(e=>e.xs.at(-1)===80),e=t.graph.edges[entry];
  const car=t.agents.find(a=>a.type==='car'),bike=t.agents.find(a=>a.type==='bike');assert.ok(car&&bike);
  const pair=bikeFirst?[bike,car]:[car,bike],cleared=new Set();
  for(const [i,a]of pair.entries()){
   const lat=a.type==='car'?2.25:3.7,p={};
   Object.assign(a,{e:entry,dir:0,s:e.L-25-i*6,next:{e:entry,dir:1,cos:-1,turn:0,side:0},prev:null,rb:7.7,prevRb:0,lane:0,lanes:1,routeLane:null,laneCarry:0,latCur:lat,pk:0,avoid:0,avT:0,kill:false,v:3,lim:8,vmax:8,controlPassed:null,controlMovement:null,movement:null,exitSlot:null,stationary:0,progressAt:0,progressS:0,signalWaiting:false,frozenAt:null,rollbackBlocker:null,mergeOrders:[]});
   lanePoint(e,0,a.s,lat,p);a.x=p.x;a.z=p.z;a.h=Math.atan2(p.tx,p.tz);
  }
  for(let f=0;f<1200;f++){
   now=f*.05;for(const a of t.agents)if(!pair.includes(a))a.kill=true;t.agents.splice(0,t.agents.length,...pair);
   t.update(.05,now,{x:0,z:72,y:100});assert.equal(vehicleOverlap(car,bike),false);
   assert.equal(t.junctionControl.findWaitCycles(pair).length,0);
   for(const a of pair)if(a.e===entry&&a.dir===1&&a.s>15)cleared.add(a);
   if(cleared.size===2)break;
  }
  assert.equal(cleared.size,2);assert.equal(t.stats().recovered,0);
 }finally{setTrafficClock(()=>Date.now());}
});
