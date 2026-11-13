import test from 'node:test';
import assert from 'node:assert/strict';
import {buildRoadNet} from '../../js/roadnet.js';
import {ROADS_DT} from '../../js/mapdata.js';
import {OSM_SIGNALS,OSM_CROSSINGS,ROAD_MARK_EVIDENCE} from '../../js/roadmarks.js';
import {buildRoadGraph,edgePoint} from '../../js/roadgraph.js';
import {directionAllowed} from '../../js/traffic_rules.js';
import {separateCarriageways} from '../../js/traffic_lanes.js';
import {createJunctionControl} from '../../js/traffic_control.js';
// The numeric turning-court fixture predates TRSIG's three Opera signals.
const net=buildRoadNet(ROADS_DT,{groundHeightNoDeck:()=>2,isWater:()=>false,R:1600,OWNER_SIGNALS:[],OSM_SIGNALS,OSM_CROSSINGS,MARKS:ROAD_MARK_EVIDENCE});
const graph=buildRoadGraph(ROADS_DT,{radius:1588,margin:60,groundLevel:2.11,junctions:net.junctions});separateCarriageways(graph);
const jc=createJunctionControl(graph,net),closed=[...jc.closedRoundabouts];
test('only a complete one-way ring within one controller gets the closed-ring policy',()=>{
 assert.equal(closed.length,1);
 const ring=graph.edges.map((e,i)=>({e,i})).filter(({e})=>e.traffic?.roundabout);
 assert.equal(ring.filter(({e,i})=>jc.closedRoundabouts.has(jc.internal(2*i+(e.oneway===2?1:0)))).length,2);
 assert.ok(ring.length>2,'other roundabouts retain their controllers');
});
test('an enclosed ring has a finite legal return path and forbids unowned interior spawns',()=>{
 const j=closed[0];let returns=0,spawns=0;
 for(const [ref,c]of jc.controls){
  if(c.j!==j)continue;
  const e=graph.edges[ref>>1],p={};edgePoint(e,ref&1,e.L,p);
  for(const nr of graph.nodes[ref&1?e.a:e.b].out){
   const ne=graph.edges[nr>>1];if(!ne.traffic?.roundabout||!directionAllowed(ne,nr&1))continue;
   const a={type:'bike',e:ref>>1,dir:ref&1,lane:0,latCur:2,next:{e:nr>>1,dir:nr&1}};
   const route=jc.routeFor(a);assert.ok(route?.length,'the ring cannot strand an admitted route');
   assert.equal(new Set(route.map(link=>link.ref)).size,route.length);
   if(route.at(-1).ref===(ref^1))returns++;
   assert.equal(jc.spawnAllowed({...a,e:nr>>1,dir:nr&1,s:ne.L/2}),false);spawns++;
  }
 }
 assert.ok(returns>0);assert.ok(spawns>0);
});

test('the short turning court is selected while its neighbouring ordinary T is not',()=>{
 const rows=[...jc.walkTurnbackBoxes].map(j=>({x:j.x,z:j.z,rad:j.rad}));
 assert.ok(rows.length>0);
 assert.ok(jc.walkTurnbackBoxes.has(jc.controls.get(672*2).j));
 assert.equal(jc.walkTurnbackBoxes.has(jc.controls.get(671*2+1).j),false);
});
