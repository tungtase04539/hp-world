import test from 'node:test';
import assert from 'node:assert/strict';
import {buildRoadGraph,edgePoint} from '../js/roadgraph.js';
import {createJunctionControl} from '../js/traffic_control.js';
import {DEFAULT_PLAN,signalState,vehicleHalfLength} from '../js/traffic_rules.js';
import {buildSignalPlans,corridorPass} from '../js/signal_plan.js';
function fixture(){
  const g=buildRoadGraph([{c:'r',pts:[[-100,0],[0,0],[100,0]]},{c:'r',pts:[[0,-100],[0,0],[0,100]]}]);
  const arms=[[1,0],[-1,0],[0,1],[0,-1]].map(d=>({c:'r',d,O:[0,0],hw:4,inbound:true,ph:d[0]?0:1,spec:{trim:6,zebra:true}}));
  const c=createJunctionControl(g,{junctions:[{x:0,z:0,h:2,rad:14,nSt:4,signal:true,plan:DEFAULT_PLAN,arms}]});
  function ref(x,z,start=false){for(let i=0;i<g.edges.length;i++)for(const dir of [0,1]){const p=edgePoint(g.edges[i],dir,start?0:g.edges[i].L,{});if(Math.hypot(p.x,p.z)<.1&&p.tx*x+p.tz*z>.99)return i*2+dir;}throw Error('missing ref');}
  const agent=(x,z,ex,ez,id=1)=>{const key=ref(x,z),next=ref(ex,ez,true),ctl=c.controls.get(key);return {type:'bike',audioId:id,e:key>>1,dir:key&1,s:ctl.stop-vehicleHalfLength({type:'bike'})-1.7,x:-x*14,z:-z*14,v:2,lim:8,rb:6,stationary:0,next:{e:next>>1,dir:next&1,cos:x*ex+z*ez,turn:x*ez-z*ex}};};
  return {g,c,agent};
}
test('movement paths: crossing and merging conflict; same approach and opposite through share',()=>{
  const {c,agent}=fixture(),a=agent(1,0,1,0),b=agent(-1,0,-1,0),left=agent(1,0,0,-1),right=agent(0,-1,1,0);
  const m=a=>({approach:a.e*2+a.dir,next:a.next.e*2+a.next.dir,e:a.e,dir:a.dir,nextE:a.next.e,nextDir:a.next.dir,stop:c.controls.get(a.e*2+a.dir).stop});
  assert.equal(c.movementConflict(m(a),m(b)),false);
  assert.equal(c.movementConflict(m(left),m(b)),true);
  assert.equal(c.movementConflict(m(a),m(right)),true);
  assert.equal(c.movementConflict(m(a),m(left)),false);
});
test('spillback uses exit tail, includes reservations and never expires with stationary time',()=>{
  const {c,g,agent}=fixture(),a=agent(1,0,1,0),ctl=c.controls.get(a.e*2+a.dir),tail={...a,e:a.next.e,dir:a.next.dir,s:3,v:0,stationary:100};
  c.prepare([a,tail],0);assert.equal(c.exitRoom(a,ctl),false);
  tail.s=g.edges[tail.e].L-2;c.prepare([a,tail],0);assert.equal(c.exitRoom(a,ctl),true);
  tail.s=13;c.prepare([a,tail],0);assert.equal(c.exitRoom(a,ctl),true);
  const owner={...a,audioId:2};const s=c.state.get(ctl.j);s.owners.add(owner);s.movements.set(owner,{e:a.e,next:a.next.e*2+a.next.dir});
  assert.equal(c.exitRoom(a,ctl),false);
});
test('permissive turn obtains a protected gap after 12 seconds, without changing lamps',()=>{
  const {c,agent}=fixture(),left=agent(1,0,0,-1),opposite=agent(-1,0,-1,0,2);
  opposite.s-=3;c.prepare([left,opposite],0);
  for(let frame=0;frame<=121;frame++)c.limit(left,frame*.1);
  const ctl=c.controls.get(left.e*2+left.dir),s=c.state.get(ctl.j);
  assert.ok(s.owners.has(left)||s.forced===left,'turn receives protected reservation/gap');
  assert.equal(signalState(ctl,12).vehicle,2);
  assert.ok(Number.isFinite(c.limit(opposite,12.1)),'conflicting new entry waits');
});
test('blocked route never reserves even after stop-line overshoot',()=>{
  const {c,agent}=fixture(),a=agent(1,0,1,0),ctl=c.controls.get(a.e*2+a.dir);a.next.blocked=true;a.s=ctl.stop;
  assert.ok(Number.isFinite(c.limit(a,0)));assert.equal(a.holdReason,'noExit');assert.equal(c.state.get(ctl.j).owners.size,0);
});
test('breaker handles a reset clock and requests routes without releasing physical owners',()=>{
  const {c,agent}=fixture(),a=agent(1,0,1,0);Object.assign(a,{v:0,stationary:40,holdReason:'exitFull'});
  c.prepare([a],0);c.prepare([a],16);assert.equal(a.replanRequest,true);assert.equal(c.state.values().next().value.deadlocks,1);
});
test('opposite arms use an undirected axis and corridor offsets are static and bidirectional',()=>{
  const make=()=>[0,150,300].map(x=>({x,z:0,signal:true,arms:[{c:'s',ri:0,dir:1,d:[1,0]},{c:'s',ri:0,dir:-1,d:[-1,0]},{c:'r',ri:1,dir:1,d:[0,1]},{c:'r',ri:1,dir:-1,d:[0,-1]}]}));
  const roads=[{name:'Corridor',traffic:{lanes:2}},{name:'Side',traffic:{lanes:2}}],one=make(),two=make();
  buildSignalPlans(one,[],roads);buildSignalPlans(two,[],roads);assert.deepEqual(one,two);
  assert.equal(one[0].arms[0].ph,one[0].arms[1].ph);assert.notEqual(one[0].arms[0].ph,one[0].arms[2].ph);
  for(const j of one.filter(j=>j.plan.coordination)){const link=j.plan.coordination,p=one.find(p=>p.x===link.x);assert.ok(corridorPass(p.plan,link.parentPhase,j.plan,link.phase,150)>=.25);assert.ok(corridorPass(j.plan,link.phase,p.plan,link.parentPhase,150)>=.25);}
});


test('a legal U-turn on the same edge releases ownership after its opposite direction clears',()=>{
 const {c,agent}=fixture(),a=agent(1,0,-1,0),ctl=c.controls.get(a.e*2+a.dir);
 c.limit(a,0);assert.ok(c.state.get(ctl.j).owners.has(a));
 Object.assign(a,{dir:a.dir^1,s:20,x:-20,z:2,controlPassed:null});
 const follower=agent(1,0,1,0,2);c.limit(follower,0);
 assert.equal(c.state.get(ctl.j).owners.has(a),false);
});
