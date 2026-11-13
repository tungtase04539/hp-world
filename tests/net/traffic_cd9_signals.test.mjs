import assert from 'node:assert/strict';
import test from 'node:test';
import {buildRoadNet,MK} from '../../js/roadnet.js';
import {ROADS_DT} from '../../js/mapdata.js';
import {OSM_SIGNALS,OSM_CROSSINGS,ROAD_MARK_EVIDENCE} from '../../js/roadmarks.js';
import {buildRoadGraph,edgePoint,edgeY} from '../../js/roadgraph.js';
import {separateCarriageways} from '../../js/traffic_lanes.js';
import {createJunctionControl} from '../../js/traffic_control.js';
const net=buildRoadNet(ROADS_DT,{groundHeightNoDeck:()=>2,isWater:()=>false,R:1600,OSM_SIGNALS,OSM_CROSSINGS,MARKS:ROAD_MARK_EVIDENCE});
const graph=buildRoadGraph(ROADS_DT,{radius:1588,margin:60,groundLevel:2.11,junctions:net.junctions});separateCarriageways(graph);
const jc=createJunctionControl(graph,net);
test('every final signal entry has a matching head beside its actual stop stripe',()=>{
 const entries=[...jc.controls].filter(([,c])=>c.j.signal);
 assert.equal(entries.length,83); // TRSIG: seven inbound poles at the three owner-confirmed Opera junctions.
 assert.equal(net.signalLines?.length,entries.length);
 for(const [ref,c]of entries){
  const p={};edgePoint(graph.edges[ref>>1],ref&1,c.stop,p);
  const line=net.signalLines.find(l=>l.ref===ref),pole=net.signals.find(s=>s.entry===ref);
  assert.ok(line,`missing stripe ${ref}`);assert.equal(line.stop,c.stop);
  assert.ok(Math.hypot(line.x-p.x,line.z-p.z)<1e-7);
  assert.ok(pole,`missing pole ${ref}`);assert.equal(pole.plan,c.plan);assert.equal(pole.phase,c.phase);
  assert.ok(pole.dx*c.a.d[0]+pole.dz*c.a.d[1]>.999);
  const dx=pole.x-p.x,dz=pole.z-p.z;
  assert.ok(Math.abs(dx*p.tx+dz*p.tz)<=8.01,`pole too far along approach ${ref}`);
  // Overlapping carriageways can require the far pavement beyond one road width.
  assert.ok(Math.hypot(dx,dz)<=Math.max(15,2*graph.edges[ref>>1].hw+(c.a.sw??2)),`pole too far across approach ${ref}`);
 }
});
test('only the final external entries contribute painted stop stripe quads',()=>{
 let markedVertices=0;
 for(const tile of net.tiles.values()){
  const mesh=tile.roads;if(!mesh)continue;
  for(let i=0;i<mesh.aSurf.length;i+=4)if(mesh.aSurf[i+1]&(MK.STOP0|MK.STOP1))markedVertices++;
 }
 assert.equal(markedVertices,4*net.signalLines.length,'no internal or duplicate authored stripe remains');
});
test('Nguyễn Đức Cảnh retains its three exact CD8 stop coordinates with a visible pole for each',()=>{
 const entries=[...jc.controls].filter(([,c])=>c.j.signal&&Math.hypot(c.j.x+33.6,c.j.z-165.2)<1);
 assert.equal(entries.length,3);
 for(const [ref,c]of entries){const p={};edgePoint(graph.edges[ref>>1],ref&1,c.stop,p);
  const pole=net.signals.find(s=>s.entry===ref);assert.ok(pole);assert.ok(Math.hypot(pole.x-p.x,pole.z-p.z)<12);
 }
});

test('an elevated through road gets no phantom ground-level signal stripe',()=>{
 const roads=[{c:'s',pts:[[-60,0],[0,0],[60,0]]},{c:'r',pts:[[0,0],[0,60]]},
   {c:'s',pts:[[0,-60],[0,60]]}];
 const trafficRoads=roads.map((r,i)=>i===2?{...r,pts:r.pts.map(([x,z])=>[x,z,10])}:r);
 const n=buildRoadNet(roads,{groundHeightNoDeck:()=>2,isWater:()=>false,R:1600,
   OSM_SIGNALS:[[0,0]],skipWay:i=>i===2,trafficRoads});
 const g=buildRoadGraph(trafficRoads,{radius:1588,margin:60,groundLevel:2.11,junctions:n.junctions});
 assert.ok(n.signalLines.length>=3);
 for(const line of n.signalLines){
   const e=g.edges[line.ref>>1];assert.ok(Math.abs((edgeY(e,line.ref&1,line.stop)??2.11)-2.11)<1e-5,'bridge keeps its separate level');
 }
});
