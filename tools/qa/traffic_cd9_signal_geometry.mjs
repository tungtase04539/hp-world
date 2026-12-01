// Pure geometry evidence; no fleet or simulation frames.
import {pathToFileURL} from 'node:url';
import {writeGzip} from './traffic_cd8_stream.mjs';
const [root,out]=process.argv.slice(2),R=pathToFileURL(root+'/js/').href;
const {buildRoadNet}=await import(R+'roadnet.js'),{ROADS_DT}=await import(R+'mapdata.js');
const {OSM_SIGNALS,OSM_CROSSINGS,ROAD_MARK_EVIDENCE}=await import(R+'roadmarks.js');
const {buildRoadGraph,edgePoint}=await import(R+'roadgraph.js'),{separateCarriageways}=await import(R+'traffic_lanes.js');
const {createJunctionControl}=await import(R+'traffic_control.js');
const net=buildRoadNet(ROADS_DT,{groundHeightNoDeck:()=>2,isWater:()=>false,R:1600,OSM_SIGNALS,OSM_CROSSINGS,MARKS:ROAD_MARK_EVIDENCE});
const g=buildRoadGraph(ROADS_DT,{radius:1588,margin:60,groundLevel:2.11,junctions:net.junctions});separateCarriageways(g,net.junctions);
const jc=createJunctionControl(g,net),plans=[...new Set(net.signals.map(s=>s.plan))];
const poles=net.signals.map((s,id)=>({id,x:s.x,z:s.z,dx:s.dx,dz:s.dz,phase:s.phase,plan:plans.indexOf(s.plan)}));
const entries=[];
for(const [ref,c] of jc.controls){if(!c.j.signal)continue;const p={};edgePoint(g.edges[ref>>1],ref&1,c.stop,p);
  const matching=poles.filter(s=>s.plan===plans.indexOf(c.plan)&&s.phase===c.phase&&s.dx*c.a.d[0]+s.dz*c.a.d[1]>.999);
  const nearest=matching.map(s=>({id:s.id,distance:Math.hypot(s.x-p.x,s.z-p.z)})).sort((a,b)=>a.distance-b.distance)[0];
  entries.push({ref,junction:[c.j.x,c.j.z],signal:[c.jx,c.jz],stop:c.stop,point:p,phase:c.phase,plan:plans.indexOf(c.plan),paintFlag:!!c.a.spec.stop,painted:net.signalLines?net.signalLines.some(line=>line.ref===ref):!!c.a.spec.stop,nearest:nearest||null});
}
const result={root,poles,entries,missing:entries.filter(c=>!c.nearest||c.nearest.distance>15)};
await writeGzip(out,result);console.log(JSON.stringify({poles:poles.length,entries:entries.length,missing:result.missing.map(c=>c.ref)}));
