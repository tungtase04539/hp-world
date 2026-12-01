// Audit changed exit pairs against the actual sampled body sweep. No simulation.
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import {writeGzip} from '../traffic_cd8_stream.mjs';
const [root,auditPath,out]=process.argv.slice(2),R=pathToFileURL(root+'/js/').href;
const {buildRoadNet}=await import(R+'roadnet.js'),{ROADS_DT}=await import(R+'mapdata.js');
const marks=await import(R+'roadmarks.js'),{buildRoadGraph,edgePoint}=await import(R+'roadgraph.js');
const {separateCarriageways}=await import(R+'traffic_lanes.js'),{createJunctionControl}=await import(R+'traffic_control.js');
const {lanePoint}=await import(R+'traffic_path.js');
const net=buildRoadNet(ROADS_DT,{R:1600,isWater:()=>false,groundHeightNoDeck:()=>2,
  OSM_SIGNALS:marks.OSM_SIGNALS,OSM_CROSSINGS:marks.OSM_CROSSINGS,MARKS:marks.ROAD_MARK_EVIDENCE});
const graph=buildRoadGraph(ROADS_DT,{radius:1588,margin:60,groundLevel:2.11,junctions:net.junctions});
separateCarriageways(graph);const jc=createJunctionControl(graph,net);
const audit=JSON.parse(gunzipSync(fs.readFileSync(auditPath))),rows=[];
function crossing(ref,c){
  const e=graph.edges[ref>>1],p={};edgePoint(e,ref&1,c.stop+2.6,p);
  const width=e.hw+(c.a.sw??2);
  return {ref,center:[p.x,p.z],ends:[[p.x-p.tz*width,p.z+p.tx*width],[p.x+p.tz*width,p.z-p.tx*width]]};
}
function contact(sweep,m,line){
  const d=sweep.data;
  for(let i=0;i<d.length;i+=6){
    const x=d[i],z=d[i+1],tx=d[i+4],tz=d[i+5];
    const coords=line.ends.map(([px,pz])=>[(px-x)*tx+(pz-z)*tz,-(px-x)*tz+(pz-z)*tx]);
    // Half-metre sweep sampling: expand by .25m to cover the interval.
    const bounds=[m.halfLength+.25,m.halfWidth+.25];let lo=0,hi=1;
    for(let k=0;k<2;k++){
      const a=coords[0][k],v=coords[1][k]-a,b=bounds[k];
      if(Math.abs(v)<1e-9){if(Math.abs(a)>b){hi=-1;break;}continue;}
      const t0=(-b-a)/v,t1=(b-a)/v;lo=Math.max(lo,Math.min(t0,t1));hi=Math.min(hi,Math.max(t0,t1));
    }
    if(lo<=hi)return {x,z,routePosition:d[i+2]};
  }
  return null;
}
for(const row of audit.movements){
  const c=jc.controls.get(row.approach),a={type:row.type,e:row.approach>>1,dir:row.approach&1,
    lane:row.lane,latCur:2,rb:6,next:{e:row.next>>1,dir:row.next&1,lane:row.lane}},m=jc.movementOf(a,c);
  const baseSweep=jc.conflicts.sweep(m),final=m.chain.at(-1).ref,physical=jc.walkControls.get(final^1);
  // Admission's vehicle/vehicle cache ends shortly after the final turn.
  // A downstream zebra can be farther out: audit the committed lane through
  // that actual crossing too, without changing the runtime cache or its data.
  const e=graph.edges[final>>1],end=Math.min(e.L,e.L-physical.stop-2.6+m.halfLength+.5),data=Array.from(baseSweep.data),p={};
  for(let s=baseSweep.end+.5;s<=end+.49;s+=.5){
    const at=Math.min(s,end);lanePoint(e,final&1,at,m.profile.at(-1).lat,p);
    data.push(p.x,p.z,baseSweep.data.at(-4)+at-baseSweep.end,0,p.tx,p.tz);
  }
  const sweep={data},extension={from:baseSweep.end,to:Math.max(baseSweep.end,end)};
  const physicalLine=crossing(final^1,physical),old=jc.exitArm.get(row.next);
  const oldLines=[...jc.walkControls].filter(([ref,control])=>control.j===c.j&&control.a===old).map(([ref,control])=>crossing(ref,control));
  rows.push({approach:row.approach,next:row.next,final,type:row.type,lane:row.lane,
    physical:physicalLine,physicalContact:contact(sweep,m,physicalLine),oldIsEntry:old===c.a,extension,
    old:oldLines.map(line=>({...line,contact:contact(sweep,m,line)}))});
}
const counts={variants:rows.length,physicalContact:rows.filter(r=>r.physicalContact).length,
  oldAlsoContact:rows.filter(r=>r.old.some(x=>x.contact)).length,
  oldNonEntryContact:rows.filter(r=>!r.oldIsEntry&&r.old.some(x=>x.contact)).length,
  noOldCrossing:rows.filter(r=>!r.old.length).length};
await writeGzip(out,{root,auditPath,counts,rows});console.log(JSON.stringify(counts));
