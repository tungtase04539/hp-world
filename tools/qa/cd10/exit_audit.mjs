// Pure graph audit: identify old directional exclusions and actual exit stripes.
import {pathToFileURL} from 'node:url';
import {writeGzip} from '../traffic_cd8_stream.mjs';
const [root,out]=process.argv.slice(2),R=pathToFileURL(root+'/js/').href;
const {buildRoadNet}=await import(R+'roadnet.js'),{ROADS_DT}=await import(R+'mapdata.js');
const {OSM_SIGNALS,OSM_CROSSINGS,ROAD_MARK_EVIDENCE}=await import(R+'roadmarks.js');
const {buildRoadGraph,edgePoint}=await import(R+'roadgraph.js'),{separateCarriageways}=await import(R+'traffic_lanes.js');
const {createJunctionControl}=await import(R+'traffic_control.js'),{directionAllowed}=await import(R+'traffic_rules.js');
const net=buildRoadNet(ROADS_DT,{groundHeightNoDeck:()=>2,isWater:()=>false,R:1600,OSM_SIGNALS,OSM_CROSSINGS,MARKS:ROAD_MARK_EVIDENCE});
const graph=buildRoadGraph(ROADS_DT,{radius:1588,margin:60,groundLevel:2.11,junctions:net.junctions});separateCarriageways(graph,net.junctions);
const jc=createJunctionControl(graph,net),rows=[],exits=[];
const arm=a=>a&&({O:a.O,d:a.d,hw:a.hw,trim:a.spec?.trim??a.trim,zebra:a.spec?.zebra,phase:a.ph});
for(const [ref,old]of jc.exitArm){const physical=jc.walkControls.get(ref^1);if(!physical||old===physical.a)continue;
 exits.push({ref,junction:[physical.j.x,physical.j.z],members:physical.j.members?.length,old:arm(old),physical:arm(physical.a)});
}
for(const [ref,c]of jc.controls){
 const e=graph.edges[ref>>1],node=graph.nodes[ref&1?e.a:e.b];
 for(const nr of node.out){
  if((nr>>1)===(ref>>1)||!directionAllowed(graph.edges[nr>>1],nr&1))continue;
  for(const type of ['bike','car'])for(let lane=0;lane<3;lane++){
   const a={type,e:ref>>1,dir:ref&1,lane,latCur:2,next:{e:nr>>1,dir:nr&1,lane}},chain=jc.routeFor(a);
   if(!chain)continue;
   const final=chain.at(-1).ref,physical=jc.walkControls.get(final^1);
   if(!physical||physical.j!==c.j)continue;
   const old=jc.exitArm.get(nr);if(old===physical.a)continue;
   const p={};edgePoint(graph.edges[final>>1],final&1,graph.edges[final>>1].L-physical.stop,p);
   rows.push({junction:[c.j.x,c.j.z],members:c.j.members?.length,approach:ref,next:nr,final,type,lane,chain,old:arm(old),physical:arm(physical.a),stripe:p,exitHW:graph.edges[final>>1].hw});
  }
 }
}
await writeGzip(out,{root,exits,movements:rows});
console.log(JSON.stringify({wrongExitRefs:exits.length,movements:rows.length,unique:[...new Set(rows.map(r=>[r.approach,r.next,r.final].join('/')))]}));
