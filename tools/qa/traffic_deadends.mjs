// Spatial coverage of every node enumerated by the independent deadends.mjs.
// Each selected bubble runs the production T1/T3 fleet for the full 30 minutes.
import fs from 'node:fs';import zlib from 'node:zlib';import {pathToFileURL} from 'node:url';
import {Scene,PerspectiveCamera} from 'three';
const [root,out,planOnly]=process.argv.slice(2),R=pathToFileURL(root+'/js/').href;
if(!root||!out)throw Error('Usage: HP_TIER=1|3 node --import ./tests/net/register.mjs tools/qa/traffic_deadends.mjs <source-root> <out.json.gz> [plan]');
const {createTraffic}=await import(R+'traffic.js'),{buildRoadNet}=await import(R+'roadnet.js'),{ROADS_DT}=await import(R+'mapdata.js');
const {OSM_SIGNALS,OSM_CROSSINGS,ROAD_MARK_EVIDENCE}=await import(R+'roadmarks.js'),{setTrafficClock,vehicleOverlap}=await import(R+'traffic_rules.js');
const net=buildRoadNet(ROADS_DT,{groundHeightNoDeck:()=>2,isWater:()=>false,R:1600,OSM_SIGNALS,OSM_CROSSINGS,MARKS:ROAD_MARK_EVIDENCE});
let now=0;setTrafficClock(()=>now*1000);
const initial=createTraffic(new Scene(),{groundHeight:()=>2,footSurfaceY:()=>2,roadNet:net}),G=initial.graph;
const nodes=G.nodes.map((n,i)=>({id:i,x:n.x,z:n.z,edge:n.out[0]>>1})).filter(n=>G.nodes[n.id].out.length===1&&Math.hypot(n.x,n.z)<1588);
const left=new Set(nodes),plan=[];
while(left.size){
 let best=null,covered=[];
 for(const center of nodes){const near=[...left].filter(n=>Math.hypot(n.x-center.x,n.z-center.z)<=180);
  if(near.length>covered.length){best=center;covered=near;}}
 plan.push({center:[best.x,best.z],nodes:covered});for(const n of covered)left.delete(n);
}
const result={source:root,tier:Number(process.env.HP_TIER),minutes:30,coverageRadius:180,totalDeadEndNodes:nodes.length,enumeration:nodes,plan,cells:[]};
const save=()=>fs.writeFileSync(out,zlib.gzipSync(JSON.stringify(result)));
if(planOnly){save();console.log(JSON.stringify(result));process.exit(0);}
for(const [index,site]of plan.entries()){
 now=0;const t=createTraffic(new Scene(),{groundHeight:()=>2,footSurfaceY:()=>2,roadNet:net}),jc=t.junctionControl;
 const [x,z]=site.center,player={x,z,y:100},camera=new PerspectiveCamera(70,16/9,.1,2000);
 camera.position.set(x,170,z+20);camera.lookAt(x,2,z);
 const spurs=new Set(site.nodes.map(n=>n.edge)),rows=new Map([...spurs].map(edge=>[edge,{edge,visitors:new Set(),maxStationary:0,over120:new Set()}]));
 const row={index,center:site.center,nodes:site.nodes.map(n=>n.id),edges:[...spurs],frames:36000,maxStationaryAnywhere:0,cycles:0,cycleExamples:[],aiOverlapSamples:0,episodes:[],recovered:0,spurs:[]},active=new Map();
 for(let f=0;f<36000;f++){
  now=f*.05;t.update(.05,now,player,camera.position,camera);const live=new Set(t.agents);
  for(const [a,e]of active)if(!live.has(a)){e.end=now;e.ended=a.kill?'removed':'left bubble';row.episodes.push(e);active.delete(a);}
  for(const a of t.agents){if(a.type==='walk')continue;const st=a.stationary||0;row.maxStationaryAnywhere=Math.max(row.maxStationaryAnywhere,st);
   let episode=active.get(a);if(episode&&st<episode.last-1){episode.end=now;episode.ended='made >=1 m progress';row.episodes.push(episode);active.delete(a);}
   const r=rows.get(a.e);if(!r)continue;r.visitors.add(a.audioId);r.maxStationary=Math.max(r.maxStationary,st);if(st>120)r.over120.add(a.audioId);
   if(st>60&&!active.has(a))active.set(a,{id:a.audioId,edge:a.e,location:[a.x,a.z],start:now-st,max:st,last:st,causes:{},end:now,ended:'still stopped at end'});
   episode=active.get(a);if(episode){episode.max=Math.max(episode.max,st);episode.last=st;episode.end=now;const cause=a.holdReason||(a.rollbackBlocker?'rollback':a.leader?'leader':a.mergeBlocker?'merge':a.slotBlocker?'slot':'unknown');episode.causes[cause]=(episode.causes[cause]||0)+.05;}
   if(f%20===0)for(const b of t.agents)if(b!==a&&b.type!=='walk'&&vehicleOverlap(a,b))row.aiOverlapSamples++;
  }
  const cycles=jc.findWaitCycles(t.agents);row.cycles+=cycles.length;
  if(cycles.length&&row.cycleExamples.length<10)row.cycleExamples.push({t:now,cycles:cycles.map(c=>c.map(a=>({id:a.audioId,e:a.e,leader:a.leader?.audioId,rollback:a.rollbackBlocker?.audioId,merge:a.mergeBlocker?.audioId,hold:a.holdReason})))});
 }
 row.recovered=t.stats().recovered;row.episodes.push(...active.values());
 row.spurs=[...rows.values()].map(r=>({...r,visitors:r.visitors.size,over120:[...r.over120]}));result.cells.push(row);save();
 console.log(JSON.stringify({tier:result.tier,index,center:row.center,spurs:row.spurs,recovered:row.recovered,cycles:row.cycles}));
}
result.pass=result.cells.every(r=>r.aiOverlapSamples===0&&r.spurs.every(s=>s.over120.length===0));save();
if(!result.pass)process.exitCode=1;
