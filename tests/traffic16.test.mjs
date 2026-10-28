import test from 'node:test';
import assert from 'node:assert/strict';
import { buildRoadGraph, edgePoint } from '../js/roadgraph.js';
import { osmTraffic, directionAllowed, signalPhase, mustStop, followingSpeed, yieldsTo, turnAllowed, vehicleOverlap, CYCLE } from '../js/traffic_rules.js';
import { createJunctionControl } from '../js/traffic_control.js';
import { laneTurnPoint } from '../js/traffic_path.js';

test('OSM yes, -1, no and implicit roundabout survive graph construction',()=>{
  for(const [tags,expected] of [[{oneway:'yes'},1],[{oneway:'-1'},2],[{oneway:'no'},0],[{junction:'roundabout'},1]]) {
    const g=buildRoadGraph([{c:'s',pts:[[0,0],[0,-100]],traffic:osmTraffic(tags)}]);
    assert.equal(g.edges[0].oneway,expected);
    assert.equal(directionAllowed(g.edges[0],0),expected!==2);
    assert.equal(directionAllowed(g.edges[0],1),expected!==1);
  }
});
test('right normal puts northbound vehicles east, southbound west',()=>{
  const e=buildRoadGraph([{c:'s',pts:[[0,0],[0,-100]]}]).edges[0];
  for(const dir of [0,1]){const p=edgePoint(e,dir,20,{});assert.equal(Math.sign(-p.tz*2),dir?-1:1);}
});
test('an isolated roundabout remains a routable counterclockwise directed ring',()=>{
  const pts=[[20,0],[0,-20],[-20,0],[0,20],[20,0]];
  const g=buildRoadGraph([{c:'r',pts,traffic:osmTraffic({junction:'roundabout'})}]);
  assert.equal(g.edges.length,2);
  assert.ok(g.edges.every(e=>e.oneway===1));
  assert.equal(g.edges[0].b,g.edges[1].a);assert.equal(g.edges[1].b,g.edges[0].a);
});
test('all phases agree for two clients; no conflicting greens or pedestrian green',()=>{
  for(let time=-200;time<600;time+=.125){
    const a=signalPhase({jx:100,jz:-200,phase:0},time),b=signalPhase({jx:100,jz:-200,phase:1},time);
    assert.deepEqual(a,signalPhase({jx:100,jz:-200,phase:0},time));
    assert.ok(!(a.vehicle>0&&b.vehicle>0));
    if(a.pedestrian)assert.ok(a.vehicle===0&&b.vehicle===0);
  }
});
test('nearby signal nodes use a tier-independent coordinated clock',()=>{
  for(let t=-100;t<500;t+=.5) {
    assert.deepEqual(signalPhase({jx:-35,jz:79,phase:0},t),signalPhase({jx:41,jz:59,phase:0},t));
  }
});
test('amber stops when safe, commits within braking distance; red always stops',()=>{
  assert.equal(mustStop(1,10,25),true);assert.equal(mustStop(1,10,5),false);
  assert.equal(mustStop(0,10,5),true);assert.equal(mustStop(2,10,25),false);
});
test('following reacts to speed and closing gap, permits smooth departure',()=>{
  assert.ok(followingSpeed(10,12,0,6)<10);
  assert.equal(followingSpeed(10,12,0,.1),0);
  assert.ok(followingSpeed(0,12,5,10)>0);
});
test('side-by-side bike bodies remain separate while car bumpers cannot overlap',()=>{
  const bike={type:'bike',x:0,z:0,h:0},other={type:'bike',x:1.2,z:0,h:0};
  assert.equal(vehicleOverlap(bike,other),false);other.x=.6;assert.equal(vehicleOverlap(bike,other),true);
  const car={type:'car',x:0,z:0,h:0};
  assert.equal(vehicleOverlap(car,{type:'car',x:0,z:4,h:Math.PI}),true);
  assert.equal(vehicleOverlap(car,{type:'car',x:0,z:5,h:Math.PI}),false);
  assert.equal(vehicleOverlap(car,{type:'bike',x:1.6,z:0,h:0}),false);
  assert.equal(vehicleOverlap(car,{type:'bike',x:1.3,z:0,h:0}),true);
});
test('corner paths preserve parallel lane spacing and meet both endpoint tangents',()=>{
  const {edges}=buildRoadGraph([{c:'r',pts:[[-30,0],[0,0]]},{c:'r',pts:[[0,0],[0,30]]}]);
  const p={},q={};
  for(let u=-10;u<=10;u+=.25){
    laneTurnPoint(edges[0],0,edges[1],0,u,10,1,1,p);
    laneTurnPoint(edges[0],0,edges[1],0,u,10,2,2,q);
    assert.ok(Math.hypot(p.x-q.x,p.z-q.z)>=.99);
  }
  laneTurnPoint(edges[0],0,edges[1],0,-10,10,1,1,p);assert.deepEqual(p,{x:-10,z:1});
  laneTurnPoint(edges[0],0,edges[1],0,10,10,1,1,p);assert.deepEqual(p,{x:-1,z:10});
});
test('walking back at a dead end keeps the same physical sidewalk without a lateral jump',()=>{
  const e=buildRoadGraph([{c:'r',pts:[[-30,0],[0,0]]}]).edges[0],p={};
  for(let u=-10;u<=10;u+=.5){laneTurnPoint(e,0,e,1,u,10,3.5,-3.5,p);assert.ok(Math.abs(p.z-3.5)<1e-9);}
});
test('major road, right approach and vehicles already on roundabout have priority',()=>{
  const a={x:0,z:0,h:0,audioId:1},b={x:-3,z:4,h:1,audioId:2};
  assert.ok(yieldsTo(a,b,{c:'r'},{c:'p'}));
  assert.ok(yieldsTo(a,b,{c:'r'},{c:'r'}));
  assert.ok(yieldsTo(a,b,{c:'p'},{c:'r',traffic:{roundabout:true}}));
  assert.ok(turnAllowed({oneway:1,traffic:{turns:'left|through|right'}},0,2,'right'));
  assert.ok(!turnAllowed({oneway:1,traffic:{turns:'left|through|right'}},0,2,'left'));
});
function fixture(){
  const g=buildRoadGraph([{c:'s',pts:[[0,0],[0,-100]]}]);
  const arm={c:'s',O:[0,-100],d:[0,1],ang:Math.PI/2,s:6,spec:{trim:6,zebra:true}};
  const j={x:0,z:-100,rad:12,nSt:3,signal:true,arms:[arm]};
  return {g,j,c:createJunctionControl(g,{junctions:[j]})};
}
test('stop line follows painted stripe and holds pedestrians clear',()=>{
  const {c,j}=fixture(),control=c.controls.get(0);assert.ok(control);assert.ok(Math.abs(control.stop-89.1)<.01);
  const a={e:0,dir:0,s:80,v:5,type:'car',x:0,z:-80};
  let red=0;while(signalPhase(control,red).vehicle!==0)red++;
  assert.ok(Number.isFinite(c.limit(a,red)));
  let green=red;while(signalPhase(control,green).vehicle!==2)green++;
  c.state.get(control.j).pedestrians.add({});assert.ok(Number.isFinite(c.limit(a,green)));
});
test('public roadnet arm fields are sufficient to locate painted stop lines',()=>{
  const {g}=fixture();
  const c=createJunctionControl(g,{junctions:[{x:0,z:-100,rad:12,signal:true,arms:[
    {c:'s',dx:0,dz:1,ox:0,oz:-100,setback:6,trim:6,zebra:true},
    {c:'s',dx:0,dz:-1,ox:0,oz:-100,setback:6,trim:6,zebra:true},
    {c:'r',dx:1,dz:0,ox:0,oz:-100,setback:6,trim:6,zebra:true}]}]});
  assert.ok(Math.abs(c.controls.get(0).stop-89.1)<.01);
});
test('bridge approaches obey ground-level lights but elevated spans ignore lights below them',()=>{
  const {g,j}=fixture();j.h=2;
  g.edges[0].ys=new Float32Array([15,15]);
  assert.ok(!createJunctionControl(g,{junctions:[j]}).controls.has(0));
  g.edges[0].ys=new Float32Array([2.11,2.11]);
  assert.ok(createJunctionControl(g,{junctions:[j]}).controls.has(0));
});
test('starvation recovery grants right-of-way instead of creating a circular wait',()=>{
  const {g,c}=fixture(),control=c.controls.get(0);control.j.signal=false;
  g.edges.push({...g.edges[0]});c.controls.set(2,{...control});
  const oldest={e:0,dir:0,s:86.1,v:0,lim:5,type:'car',x:0,z:-86.1,h:Math.PI,audioId:1,stationary:100};
  const right={e:1,dir:0,s:85,v:0,lim:5,type:'car',x:3,z:-86.1,h:0,audioId:2,stationary:1};
  c.prepare([oldest,right]);
  assert.equal(c.limit(oldest,0),Infinity);
  assert.ok(Number.isFinite(c.limit(right,0)));
});
test('a later junction cannot overwrite the movement needed to release an earlier junction',()=>{
  const {g,c}=fixture(),control=c.controls.get(0);g.edges.push({...g.edges[0]});
  let green=0;while(signalPhase(control,green).vehicle!==2)green++;
  const owner={e:0,dir:0,s:86.1,v:2,lim:5,type:'car',x:0,z:-86.1,next:{e:1,dir:0,cos:1}};
  c.limit(owner,green);assert.ok(c.state.get(control.j).owners.has(owner));
  owner.e=1;owner.s=20;owner.x=0;owner.z=-130;owner.controlPassed=null;
  const newer={active:true,e:1,junction:{}};owner.movement=newer;
  c.limit({e:0,dir:0,s:80,v:2,lim:5,type:'car',x:0,z:-80},green);
  assert.ok(!c.state.get(control.j).owners.has(owner));
  assert.equal(newer.active,true);
});
test('crossing straight movements serialize while reciprocal through traffic shares',()=>{
  const {c}=fixture();
  const eastWest={approach:0,e:0,next:2,nextE:1,inX:1,inZ:0,straight:true};
  const northSouth={approach:4,e:4,next:6,nextE:3,inX:0,inZ:1,straight:true};
  const westEast={approach:1,e:1,next:0,nextE:0,inX:-1,inZ:0,straight:true};
  assert.equal(c.movementConflict(eastWest,northSouth),true);
  assert.equal(c.movementConflict(eastWest,westEast),false);
});
test('parallel lanes through a gentle road bend clear together, while a sharp turn waits',()=>{
  const {g,c}=fixture(),control=c.controls.get(0);g.edges.push({...g.edges[0]});
  let green=0;while(signalPhase(control,green).vehicle!==2)green++;
  const owner={e:0,dir:0,s:86.1,v:2,lim:5,type:'car',x:0,z:-90,next:{e:1,dir:0,cos:.988}};
  c.limit(owner,green);
  const parallel={...owner,controlPassed:null,movement:null,x:3};
  assert.equal(c.limit(parallel,green),Infinity);
  const turn={...parallel,controlPassed:null,next:{e:1,dir:0,cos:.5}};
  assert.ok(Number.isFinite(c.limit(turn,green)));
});

test('ten simulated minutes: red line never crossed and each cycle makes progress',()=>{
  const {c}=fixture(),control=c.controls.get(0);
  let traversals=0;
  const a={e:0,dir:0,s:0,v:0,type:'car',x:0,z:0};
  for(let t=0;t<600;t+=.05){
    const limit=c.limit(a,t);a.v=Math.min(10,a.v+.1,limit);a.s+=a.v*.05;a.z=-a.s;
    if(a.s>=100){traversals++;a.s=0;a.z=0;a.controlPassed=null;}
    if(signalPhase(control,t).vehicle===0 && !a.controlPassed)assert.ok(a.s<=control.stop-3+.1);
  }
  assert.ok(traversals>=Math.floor(600/CYCLE)-1,`${traversals} traversals`);
});
