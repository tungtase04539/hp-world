import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene} from 'three';
import {buildRoadNet} from '../../js/roadnet.js';
import {ROADS_DT} from '../../js/mapdata.js';
import {OSM_SIGNALS,OSM_CROSSINGS,ROAD_MARK_EVIDENCE} from '../../js/roadmarks.js';
import {createTraffic} from '../../js/traffic.js';
import {edgePoint} from '../../js/roadgraph.js';
import {insideBox,compoundBoxes} from '../../js/traffic_boxes.js';
import {buildRoadGraph} from '../../js/roadgraph.js';
import {separateCarriageways,vehicleLeft,vehicleWidth} from '../../js/traffic_lanes.js';
import {setup as simulation} from './traffic_sim_fixture.mjs';
import {setTrafficClock,signalState} from '../../js/traffic_rules.js';
import {lanePoint} from '../../js/traffic_path.js';
import {buildSignalPlans} from '../../js/signal_plan.js';

function traffic(){
  const net=buildRoadNet(ROADS_DT,{groundHeightNoDeck:()=>2,isWater:()=>false,R:1600,OSM_SIGNALS,OSM_CROSSINGS,MARKS:ROAD_MARK_EVIDENCE});
  return createTraffic(new Scene(),{groundHeight:()=>2,footSurfaceY:()=>2,roadNet:net});
}

test('Cầu Đất unpainted compound approach keeps its line outside the local mouth',()=>{
  const t=traffic(),p={};
  const compound=[...t.junctionControl.state.keys()].find(j=>j.members?.some(m=>m.x===431&&m.z===585));
  assert.ok(compound?.members?.length>=2);
  const checked=[];
  let unpainted=0;
  for(const [ref,c] of t.junctionControl.controls){if(c.j!==compound||c.a.spec.stop)continue;unpainted++;const e=t.graph.edges[ref>>1];edgePoint(e,ref&1,c.stop,p);if(insideBox(c.j,p.x,p.z))checked.push({ref,x:p.x,z:p.z});}
  assert.ok(unpainted>0);
  assert.deepEqual(checked,[]);
});

test('a painted compound line follows its trimmed mouth rather than the enclosing disc',()=>{
  const t=traffic(),jc=t.junctionControl,p={},q={};let checked=0;
  for(const [ref,c]of jc.controls){
    if(c.j.members?.length<2||!c.a.spec.stop)continue;
    const e=t.graph.edges[ref>>1],a=c.a,trim=a.spec.trim??a.s??0;
    const x=a.O[0]+a.d[0]*(trim+4.9),z=a.O[1]+a.d[1]*(trim+4.9);
    edgePoint(e,ref&1,c.stop,p);
    let best=Infinity;
    for(let s=0;s<=e.L;s+=.25){edgePoint(e,ref&1,s,q);best=Math.min(best,Math.hypot(q.x-x,q.z-z));}
    assert.ok(Math.hypot(p.x-x,p.z-z)<=best+.26);
    checked++;
  }
  assert.ok(checked>=3);
});

test('overlapping unsignalised members extend a signal compound transitively in any input order',()=>{
  const arms=[{c:'s'},{c:'s'},{c:'s'}],a={x:0,z:0,rad:10,signal:true,arms},b={x:16,z:0,rad:10,signal:false,arms},c={x:32,z:0,rad:10,signal:false,arms};
  for(const js of [[a,b,c],[c,b,a],[b,c,a]]){
    const boxes=compoundBoxes(js);assert.equal(boxes.length,1);assert.equal(boxes[0].members.length,3);assert.ok(boxes[0].signal);
  }
  assert.equal(compoundBoxes([b,c]).length,2,'independent unsignalised areas retain their own election');
  assert.equal(compoundBoxes([a,{...b,h:12}]).length,2,'an elevated road has separate admission');
});

test('a compound signal serves external approaches without a phase for its internal carriageways',()=>{
  const t=traffic(),jc=t.junctionControl,compound=[...jc.state.keys()].find(j=>j.members?.some(m=>m.x===431&&m.z===585));
  assert.ok(compound.members.some(m=>m.x===478&&m.z===624));
  const controls=[...jc.controls.values()].filter(c=>c.j===compound);
  assert.equal(compound.plan.C,60);
  assert.equal(compound.plan.phases.length,2);
  for(let phase=0;phase<compound.plan.phases.length;phase++)assert.ok(controls.some(c=>c.phase===phase),'every green must have an external incoming movement');
  assert.ok(compound.arms.some(a=>a.inbound===false));
  assert.ok(compound.plan.phases.every(p=>p.arms.every(a=>!a.compoundInternal)));
});

test('translated compound connectors cannot create a green phase or an inbound movement',()=>{
  for(const [x,z]of [[100,200],[-700,400]]){
    const ways=[{c:'s',traffic:{lanes:2},pts:[[x-50,z],[x,z],[x+16,z],[x+70,z]]},
      {c:'s',traffic:{lanes:2},pts:[[x,z-50],[x,z],[x,z+50]]},
      {c:'r',traffic:{lanes:2},pts:[[x+16,z],[x+16,z+50]]}];
    const arm=(wi,k,dir,dx,dz)=>({wi,k,dir,c:ways[wi].c,d:[dx,dz]});
    const internal=[arm(0,1,1,1,0),arm(0,2,-1,-1,0)];
    const junctions=[{x,z,rad:10,signal:true,arms:[arm(0,1,-1,-1,0),internal[0],arm(1,1,-1,0,-1),arm(1,1,1,0,1)]},
      {x:x+16,z,rad:10,signal:false,arms:[internal[1],arm(0,2,1,1,0),arm(2,0,1,0,1)]}];
    buildSignalPlans(junctions,ways,ways);
    assert.equal(junctions[0].plan,junctions[1].plan);
    assert.equal(junctions[0].plan.phases.length,2);
    for(const a of internal){
      assert.equal(a.compoundInternal,true);
      assert.equal(a.inbound,false);
      assert.ok(junctions[0].plan.phases.every(p=>!p.arms.includes(a)));
    }
  }
});

test('offset lanes stay continuous and move forward at an interior polyline bend in either direction',()=>{
  const graph=buildRoadGraph([{c:'s',traffic:{oneway:1,lanes:2},pts:[[100,200],[120,197],[142,205]],cut:[true,true]}]),e=graph.edges[0],p={},q={};
  assert.equal(e.xs.length,3);
  for(const dir of [0,1])for(const lat of [-6,0,6]){
    const at=dir?e.L-e.cum[1]:e.cum[1];
    lanePoint(e,dir,at-.0001,lat,p);lanePoint(e,dir,at+.0001,lat,q);
    assert.ok(Math.hypot(q.x-p.x,q.z-p.z)<.001,'a segment normal change cannot jump a body into its neighbour');
    lanePoint(e,dir,at-1,lat,p);
    for(let s=at-.95;s<at+1;s+=.05){
      lanePoint(e,dir,s,lat,q);
      assert.ok((q.x-p.x)*(dir?-1:1)>0,'a legal lane cannot reverse at an ordinary bend');
      Object.assign(p,q);
    }
  }
});

test('an internal connector keeps its downstream pedestrian crossing instead of a clipped vehicle line',()=>{
  const t=traffic(),jc=t.junctionControl;
  const edge=t.graph.edges.find(e=>Math.hypot(t.graph.nodes[e.a].x+35,t.graph.nodes[e.a].z-79)<.1&&e.L>25&&e.L<35);
  assert.ok(edge);const ref=t.graph.edges.indexOf(edge)*2,c=jc.walkControls.get(ref);
  assert.ok(jc.internal(ref));assert.equal(jc.controls.has(ref),false);
  assert.ok(c.stop>edge.L/2,'the local crossing remains downstream of the compound entrance');
  assert.ok(2*(edge.L-c.stop)/1.2<Math.max(...c.plan.walk.map(([a,b])=>(b-a+c.plan.C)%c.plan.C)),'the crossing fits a real walk interval');
});

test('Cầu Đất close one-way pair derives an interior carriageway boundary',()=>{
  const t=traffic(),edges=t.graph.edges.filter(e=>e.oneway&&e.mx>250&&e.mx<500&&e.mz>550&&e.mz<650&&e.vehicleLeft!=null);
  assert.ok(edges.length>=4);
  for(const e of edges){assert.ok(e.vehicleLeft>-e.hw);assert.ok(e.vehicleLeft<0);assert.ok(e.hw-e.vehicleLeft>e.hw);assert.equal(e.partner,e.oneway===2?1:-1);}
});

test('compound boundary margin cannot become final reserved storage on an internal link',()=>{
  const t=traffic(),jc=t.junctionControl;
  const e=t.graph.edges.find(e=>e.mx>330&&e.mx<390&&e.mz>595&&e.mz<615&&e.L>55&&e.L<70);
  assert.ok(e);const ei=t.graph.edges.indexOf(e),out=t.graph.nodes[e.b].out.find(r=>(r>>1)!==ei);
  const a={audioId:1,type:'bike',e:ei,dir:0,s:50,lane:0,latCur:1,lat01:.5,v:1,lim:8,rb:4.47,next:{e:out>>1,dir:out&1,cos:1}};
  const chain=jc.routeFor(a);assert.ok(chain.length>1);
  assert.equal(jc.internal(chain.at(-1).ref),null);
  const first=out,base={approach:ei*2,next:first,e:ei,dir:0,nextE:first>>1,nextDir:first&1,entryLane:0,exitLane:0,entryLat:1,exitLat:1,chain};
  const outer={...base,entryLane:1,exitLane:1,entryLat:5,exitLat:5,chain:chain.map((c,i)=>({...c,lane:i===chain.length-1?0:1}))};
  assert.ok(jc.movementConflict(base,outer),'different entry lanes must serialize before their internal lane reduction');
  const last=chain.at(-1),owner={e:last.ref>>1,dir:last.ref&1,s:5};
  const expected=e.L-jc.controls.get(ei*2).stop+chain.slice(0,-1).reduce((s,c)=>s+t.graph.edges[c.ref>>1].L,0)+5;
  assert.ok(Math.abs(jc.movementPosition(owner,base)-expected)<1e-8,'a first query after several internal links must include every link');
  assert.equal(jc.movementPosition({e:ei,dir:0,s:50},base),50-jc.controls.get(ei*2).stop);
  assert.ok(Math.abs(jc.movementPosition(owner,base)-expected)<1e-8,'query order cannot change route progress');
});

test('median rule generalises to a translated opposing pair and preserves unrelated road widths',()=>{
  const roads=[{c:'s',traffic:{oneway:1,lanes:2},pts:[[120,220],[220,220]]},
    {c:'s',traffic:{oneway:1,lanes:2},pts:[[220,215],[120,215]]},
    {c:'s',traffic:{oneway:1,lanes:2},pts:[[400,400],[500,400]]}];
  const graph=buildRoadGraph(roads.map(r=>({...r,cut:[true,true]})));
  separateCarriageways(graph);
  const pair=graph.edges.filter(e=>e.mx<250),far=graph.edges.find(e=>e.mx>400);
  assert.equal(pair.length,2);for(const e of pair){assert.ok(vehicleLeft(e)>-2.5);assert.ok(vehicleWidth(e)>e.hw);}
  assert.equal(vehicleLeft(far),-far.hw);assert.equal(vehicleWidth(far),2*far.hw);
});

test('a parallel overpass cannot narrow the ground carriageway or remove its inner sidewalk',()=>{
  const graph=buildRoadGraph([
    {c:'s',traffic:{oneway:1,lanes:2},pts:[[120,220],[220,220]],cut:[true,true]},
    {c:'s',traffic:{oneway:1,lanes:2},pts:[[220,215,12],[120,215,12]],cut:[true,true]},
  ]);
  separateCarriageways(graph);
  assert.equal(graph.edges.length,2);
  for(const e of graph.edges){assert.equal(vehicleLeft(e),-e.hw);assert.equal(e.partner||0,0);}
});

test('a compound sidewalk waits before the trimmed mouth, then physically clears during its walk window',()=>{
  const {traffic,a,step}=simulation('walk',true);
  const j={signal:true,rad:24,x:0,z:72,members:[{x:0,z:72,rad:24},{x:5,z:77,rad:12}]};
  const arm={spec:{zebra:false}},c={j,stop:80,jx:0,jz:72,phase:0,a:arm,
    plan:{C:72,off:0,phases:[{g0:0,g:23},{g0:28,g:17},{g0:50,g:17}],amber:3,allRed:2,walk:[[28,67],[50,23],[0,45]]}};
  const state={owners:new Set(),pedestrians:new Map(),movements:new Map(),approaching:[]};
  traffic.junctionControl.controls.set(0,c);traffic.junctionControl.state.set(j,state);
  Object.assign(a,{s:80,x:-20,z:65,side:-1,latCur:-7,lat01:.4,walkV:1.4,v:1.4,lim:1.4,rb:3.5,next:{e:1,dir:0,cos:1}});
  let now=0;setTrafficClock(()=>now*1000);
  try{
    for(let i=0;i<20;i++){step();now+=.05;}
    assert.equal(a.s,80,'waiting on the mouth would block a vehicle already clearing the box');
    assert.equal(state.pedestrians.size,0);
    now=28;assert.ok(signalState(c,now).walkRemaining>2*20/a.walkV+1);
    step();assert.ok(state.pedestrians.has(a));
    for(let i=0;i<650;i++){now+=.05;step();}
    assert.equal(a.e,1);assert.ok(a.s>20);assert.equal(state.pedestrians.size,0);
  }finally{setTrafficClock(()=>Date.now());}
});
