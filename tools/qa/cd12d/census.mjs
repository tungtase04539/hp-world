// Physical-arm census on the sealed source, using frozen headline-area definitions.
import {Scene} from 'three';
import {pathToFileURL} from 'node:url';
import {areas,armRecord,physicalArm,startBox} from './geometry.mjs';
import {writeGzip} from '../traffic_cd8_stream.mjs';
const root=process.argv[2]||'/work/cd9-sources/base-repro',out=process.argv[3]||'/work/evidence/e2b/census.json.gz',R=pathToFileURL(root+'/js/').href;
const {buildRoadNet}=await import(R+'roadnet.js'),{ROADS_DT}=await import(R+'mapdata.js'),marks=await import(R+'roadmarks.js'),{createTraffic}=await import(R+'traffic.js'),{edgePoint}=await import(R+'roadgraph.js');
const net=buildRoadNet(ROADS_DT,{groundHeightNoDeck:()=>2,isWater:()=>false,R:1600,...marks,MARKS:marks.ROAD_MARK_EVIDENCE});
const t=createTraffic(new Scene(),{groundHeight:()=>2,footSurfaceY:()=>2,roadNet:net}),jc=t.junctionControl,A=areas(),p={};
const byJ=new Map([...jc.state.keys()].map(j=>[j,{center:[j.x,j.z],members:(j.members||[j]).length,headlineAreas:A.filter(a=>Math.hypot(j.x-a.center[0],j.z-a.center[1])<=a.radius).map(a=>a.index),differences:[],ambiguous:[],unresolved:[]}]));
let considered=0;
for(let ei=0;ei<t.graph.edges.length;ei++)for(const dir of [0,1]){
 const e=t.graph.edges[ei],j=startBox(jc,e,dir);if(!j)continue;considered++;
 edgePoint(e,dir,0,p);const found=physicalArm(j,e,dir),stored=jc.exitArm.get(ei*2+dir),row=byJ.get(j),entry={ref:ei*2+dir,osmId:e.osmId,start:[p.x,p.z],heading:[p.tx,p.tz],stored:armRecord(stored)};
 if(found.ambiguous){row.ambiguous.push({...entry,ties:found.ties.map(v=>armRecord(v.a))});continue;}
 if(!found.arm){row.unresolved.push(entry);continue;}
 if(stored!==found.arm&&JSON.stringify(armRecord(stored))!==JSON.stringify(armRecord(found.arm)))row.differences.push({...entry,physical:armRecord(found.arm)});
}
const boxes=[...byJ.values()],result={source:root,areas:A,method:'direction dot > .85; containing member at margin 2; lateral <= half-width+1; nearest origin then best tangent heading then lateral; geometrically distinct exact ties unresolved and excluded from proven mismatches',considered,boxes,totals:{boxes:boxes.length,affectedBoxes:boxes.filter(b=>b.differences.length).length,differingRefs:boxes.reduce((n,b)=>n+b.differences.length,0),ambiguousRefs:boxes.reduce((n,b)=>n+b.ambiguous.length,0),unresolvedRefs:boxes.reduce((n,b)=>n+b.unresolved.length,0)}};
await writeGzip(out,result);console.log(JSON.stringify(result.totals));
