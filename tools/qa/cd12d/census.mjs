// Read-only physical-arm census. Does not query runtime conflict caches.
import {Scene} from 'three';
import {buildRoadNet} from '../../../js/roadnet.js';
import {ROADS_DT} from '../../../js/mapdata.js';
import {OSM_SIGNALS,OSM_CROSSINGS,ROAD_MARK_EVIDENCE} from '../../../js/roadmarks.js';
import {createTraffic} from '../../../js/traffic.js';
import {edgePoint} from '../../../js/roadgraph.js';
import {insideBox,boxDistance} from '../../../js/traffic_boxes.js';
import {writeGzip} from '../traffic_cd8_stream.mjs';
const net=buildRoadNet(ROADS_DT,{groundHeightNoDeck:()=>2,isWater:()=>false,R:1600,OSM_SIGNALS,OSM_CROSSINGS,MARKS:ROAD_MARK_EVIDENCE});
const t=createTraffic(new Scene(),{groundHeight:()=>2,footSurfaceY:()=>2,roadNet:net}),jc=t.junctionControl,p={};
const centers=[[-5,72],[150,-455],[260,450]],arm=a=>a&&({O:a.O,d:a.d,hw:a.hw,trim:a.spec?.trim,source:a.source&&[a.source.x,a.source.z]});
const boxes=[...jc.state.keys()].map(j=>({center:[j.x,j.z],members:(j.members||[j]).length,headlineAreas:centers.flatMap(([x,z],i)=>Math.hypot(j.x-x,j.z-z)<=240?[i]:[]),differences:[],ambiguous:[]}));
let considered=0;
for(let ei=0;ei<t.graph.edges.length;ei++)for(const dir of [0,1]){
 const e=t.graph.edges[ei];edgePoint(e,dir,0,p);let j=null,score=Infinity;
 for(const b of jc.state.keys()){const d=boxDistance(b,p.x,p.z);if(insideBox(b,p.x,p.z,2)&&d<score){j=b;score=d;}}
 if(!j)continue;considered++;
 const options=j.arms.filter(a=>p.tx*a.d[0]+p.tz*a.d[1]>.85).map(a=>{const dx=p.x-a.O[0],dz=p.z-a.O[1],source=a.source||(j.members||[j]).find(m=>(m.arms||[]).includes(a))||(j.members||[j]).find(m=>Math.hypot(m.x-a.O[0],m.z-a.O[1])<.1);return {a,originDistance:Math.hypot(dx,dz),lateral:Math.abs(dx*a.d[1]-dz*a.d[0]),contains:source?Math.hypot(p.x-source.x,p.z-source.z)<=source.rad+2:Math.hypot(dx,dz)<=j.rad+2};}).filter(v=>v.contains&&v.lateral<=(v.a.hw??e.hw)+1).sort((a,b)=>a.originDistance-b.originDistance||a.lateral-b.lateral);
 if(!options.length)continue;const physical=options[0].a,stored=jc.exitArm.get(ei*2+dir),row=boxes[[...jc.state.keys()].indexOf(j)];
 if(options.length>1&&Math.abs(options[0].originDistance-options[1].originDistance)<1e-6&&Math.abs(options[0].lateral-options[1].lateral)<1e-6)row.ambiguous.push({ref:ei*2+dir,start:[p.x,p.z],arms:options.map(v=>arm(v.a))});
 if(stored!==physical)row.differences.push({ref:ei*2+dir,osmId:e.osmId,start:[p.x,p.z],heading:[p.tx,p.tz],stored:arm(stored),physical:arm(physical)});
}
const result={method:'Same-direction dot > .85; originating member contains start at margin 2; lateral within half-width+1; minimum origin distance, then lateral. Ties reported, not silently resolved as proof. Headline membership is geometric radius 240 m, not actual population coverage.',considered,boxes,totals:{boxes:boxes.length,affectedBoxes:boxes.filter(b=>b.differences.length).length,differingRefs:boxes.reduce((n,b)=>n+b.differences.length,0),ambiguousRefs:boxes.reduce((n,b)=>n+b.ambiguous.length,0)}};
await writeGzip('/work/evidence/e2b/census.json.gz',result);console.log(JSON.stringify(result.totals));
