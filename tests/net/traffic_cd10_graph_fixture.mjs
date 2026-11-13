import {buildRoadNet} from '../../js/roadnet.js';
import {ROADS_DT} from '../../js/mapdata.js';
import {OSM_SIGNALS,OSM_CROSSINGS,ROAD_MARK_EVIDENCE} from '../../js/roadmarks.js';
import {buildRoadGraph,edgePoint} from '../../js/roadgraph.js';
import {separateCarriageways} from '../../js/traffic_lanes.js';
import {createJunctionControl} from '../../js/traffic_control.js';
export function setup(){
 // Historical CD10/CD12 fixture: retain the pre-TRSIG OSM/pano evidence.
 const net=buildRoadNet(ROADS_DT,{groundHeightNoDeck:()=>2,isWater:()=>false,R:1600,OWNER_SIGNALS:[],OSM_SIGNALS,OSM_CROSSINGS,MARKS:ROAD_MARK_EVIDENCE});
 const graph=buildRoadGraph(ROADS_DT,{radius:1588,margin:60,groundLevel:2.11,junctions:net.junctions});separateCarriageways(graph);
 const jc=createJunctionControl(graph,net);
 function vehicle(ref,next,id=1){
  const c=jc.controls.get(ref),e=graph.edges[ref>>1],p={};edgePoint(e,ref&1,c.stop-1.75,p);
  return {type:'bike',e:ref>>1,dir:ref&1,s:c.stop-1.75,x:p.x-p.tz*2,z:p.z+p.tx*2,h:Math.atan2(p.tx,p.tz),
   latCur:2,lat01:.5,lane:0,v:1,lim:8,rb:6,audioId:id,stationary:0,next:{e:next>>1,dir:next&1,cos:1}};
 }
 return {net,graph,jc,vehicle};
}
