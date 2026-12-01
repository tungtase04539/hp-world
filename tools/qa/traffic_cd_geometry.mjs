// Offline geometry export: no renderer, camera fixture or traffic mutation.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {Scene} from 'three';
const root=path.resolve(process.env.ROOT||process.cwd()),U=f=>pathToFileURL(path.join(root,'js',f));
const {buildRoadNet}=await import(U('roadnet.js')),{ROADS_DT}=await import(U('mapdata.js'));
const {OSM_SIGNALS,OSM_CROSSINGS,ROAD_MARK_EVIDENCE}=await import(U('roadmarks.js')),{createTraffic}=await import(U('traffic.js'));
const {edgePoint}=await import(U('roadgraph.js')),{directionAllowed,turnAllowed}=await import(U('traffic_rules.js'));
const {lanePoint=normalPoint}=await import(U('traffic_path.js'));
const vehicleLeft=e=>e.vehicleLeft??(e.oneway?-e.hw:0),vehicleWidth=e=>e.hw-vehicleLeft(e);
function normalPoint(e,dir,s,lat,p){edgePoint(e,dir,s,p);p.x-=p.tz*lat;p.z+=p.tx*lat;return p;}
const laneCount=(e,d)=>Math.max(1,Math.min(6,(d?e.traffic?.backward:e.traffic?.forward)||(e.oneway?e.traffic?.lanes:(d?Math.floor((e.traffic?.lanes||2)/2):Math.ceil((e.traffic?.lanes||2)/2)))||1));
const net=buildRoadNet(ROADS_DT,{groundHeightNoDeck:()=>2,isWater:()=>false,R:1600,OSM_SIGNALS,OSM_CROSSINGS,MARKS:ROAD_MARK_EVIDENCE});
const traffic=createTraffic(new Scene(),{groundHeight:()=>2,footSurfaceY:()=>2,roadNet:net}),{graph,junctionControl:jc}=traffic;
const p={},near=(x,z)=>Math.hypot(x-340,z-580)<220;
const edges=graph.edges.flatMap((e,id)=>{
 if(!near(e.mx,e.mz)&&!near(graph.nodes[e.a].x,graph.nodes[e.a].z)&&!near(graph.nodes[e.b].x,graph.nodes[e.b].z))return [];
 const lanes=[];
 for(let dir=0;dir<2;dir++){if(!directionAllowed(e,dir))continue;
  const n=laneCount(e,dir);
  for(let lane=0;lane<n;lane++){
   const lat=vehicleLeft(e)+(lane+.5)*vehicleWidth(e)/n,points=[];
   for(let s=0;s<e.L+1;s+=1){lanePoint(e,dir,Math.min(e.L,s),lat,p);points.push([p.x,p.z]);}
   lanes.push({ref:id*2+dir,lane,points});
  }
 }
 return [{id,a:e.a,b:e.b,L:e.L,c:e.c,hw:e.hw,vehicleLeft:vehicleLeft(e),vehicleWidth:vehicleWidth(e),oneway:e.oneway,traffic:e.traffic,xs:[...e.xs],zs:[...e.zs],lanes}];
});
const controls=[...jc.controls].flatMap(([ref,c])=>{if(!near(c.j.x,c.j.z))return [];const e=graph.edges[ref>>1];edgePoint(e,ref&1,c.stop,p);return [{ref,stop:c.stop,x:p.x,z:p.z,tx:p.tx,tz:p.tz,hw:e.hw,left:vehicleLeft(e),oneway:e.oneway,phase:c.phase,j:[c.j.x,c.j.z],signal:!!c.j.signal}];});
const boxes=[...jc.state].filter(([j])=>near(j.x,j.z)).map(([j])=>({x:j.x,z:j.z,rad:j.rad,signal:j.signal,merge:!!j.merge,members:j.members?.map(m=>({x:m.x,z:m.z,rad:m.rad})),plan:j.plan&&{C:j.plan.C,off:j.plan.off,phases:j.plan.phases.map(p=>({g0:p.g0,g:p.g,arms:p.arms.map(a=>({d:a.d,inbound:a.inbound}))}))}}));
const routes=[],storage=new Map(),byBox=new Map(),q={};
if(jc.routeFor&&jc.conflicts)for(const [ref,c]of jc.controls){
 if(!near(c.j.x,c.j.z))continue;
 const e=graph.edges[ref>>1],dir=ref&1,node=graph.nodes[dir?e.a:e.b],count=laneCount(e,dir);
 edgePoint(e,dir,e.L,p);const tx=p.tx,tz=p.tz;
 for(const next of node.out){const ne=graph.edges[next>>1],nd=next&1;if((next>>1)===(ref>>1)||!directionAllowed(ne,nd))continue;
  edgePoint(ne,nd,0,q);const cos=tx*q.tx+tz*q.tz,turn=tx*q.tz-tz*q.tx;
  for(let lane=0;lane<count;lane++){
   if(cos<-.8||!turnAllowed(e,dir,lane,cos>.7?'through':turn>0?'right':'left')||count>1&&cos<.7&&(turn>0?lane!==count-1:lane!==0))continue;
   const lat=vehicleLeft(e)+(lane+.5)*vehicleWidth(e)/count,a={type:'bike',e:ref>>1,dir,lane,latCur:lat,lat01:.5,next:{e:next>>1,dir:nd,cos,turn}};
   const chain=jc.routeFor(a);if(!chain)continue;
   const m={approach:ref,e:ref>>1,dir,next,nextE:next>>1,nextDir:nd,entryLane:lane,exitLane:chain[0].lane,chain};
   if(!byBox.has(c.j))byBox.set(c.j,[]);byBox.get(c.j).push(m);
   routes.push({approach:ref,phase:c.phase,entryLane:lane,chain});
   const last=chain.at(-1),se=graph.edges[last.ref>>1],sd=last.ref&1,end=jc.controls.get(last.ref)?.stop??se.L,sl=vehicleLeft(se)+(last.lane+.5)*vehicleWidth(se)/laneCount(se,sd),points=[];
   for(let s=0;s<=end;s+=1){lanePoint(se,sd,s,sl,p);points.push([p.x,p.z]);}
   storage.set(last.ref+':'+last.lane,{...last,length:end,points});
  }
 }
}
for(const movements of byBox.values())for(let i=0;i<movements.length;i++)for(let k=i+1;k<movements.length;k++)jc.conflicts.conflict(movements[i],movements[k]);
const paths=[...(jc.conflicts?.paths||[])].filter(([key])=>controls.some(c=>c.ref===+key.split(':')[0]));
const pairs=[...(jc.conflicts?.pairs||[])].filter(([key])=>controls.some(c=>c.ref===+key.split(':')[0])).map(([key,v])=>[key,[...v]]);
const nodes=graph.nodes.map((n,id)=>({id,x:n.x,z:n.z,out:n.out})).filter(n=>near(n.x,n.z));
const out=process.argv[process.argv.indexOf('--out')+1];fs.writeFileSync(out,JSON.stringify({root,edges,controls,boxes,paths,pairs,nodes,routes,storage:[...storage.values()]},null,1));
