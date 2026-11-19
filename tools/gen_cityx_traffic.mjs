// Offline CITYX traffic database. No world boot, downloads, or cell generation.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {gzipSync, gunzipSync} from 'node:zlib';
import {roadDeps} from './gen_cityx.mjs';
import {buildRoadGraph, deckRoads, edgePoint, edgeY} from '../js/roadgraph.js';
import {buildRoadNet} from '../js/roadnet.js';
import {separateCarriageways} from '../js/traffic_lanes.js';
import {buildSignalPlans} from '../js/signal_plan.js';
import {compoundBoxes} from '../js/traffic_boxes.js';
import {createJunctionControl} from '../js/traffic_control.js';
import {directionAllowed} from '../js/traffic_rules.js';
import {turnAllowed} from '../js/traffic_rules.js';
import {BRIDGE_WAYS} from '../js/mapdata.js';
import {HVT_TURN_ID} from '../js/hvt_turnaround.js'; // HVT1
import {OSM_SIGNALS, OSM_CROSSINGS} from '../js/roadmarks.js';
import {CITYX_TILE} from '../js/cityx_policy.js';

export const CITYX_TRAFFIC_SCHEMA = 'hp.cityx.traffic/1';
const ROOT = fileURLToPath(new URL('../', import.meta.url));
// The adopted attachment is pinned independently of the implementation source.
const SCHEMA_SHA = '2be74096a16db82bb9eedbd57aed44666de8cf5a03903c7bce0cbd3400f04ed0';
const SOURCE_FILES = Object.freeze([
  'tools/gen_cityx.mjs', 'tools/cityx_node_loader.mjs', 'tools/data/cityx_osm.mjs',
  'js/mapdata.js', 'js/terrain.js', 'js/bridges.js', 'js/sidewalks.js',
  'js/roadgraph.js', 'js/xsection.js', 'js/roadnet.js', 'js/roadmarks.js',
  'js/hvt_turnaround.js', // HVT1: authored return edge is part of traffic provenance.
  'js/signal_plan.js', 'js/signal_corridors.js', 'js/traffic_boxes.js',
  'js/signal_display.js', 'js/traffic_control.js', 'js/traffic_rules.js',
  'js/traffic_movements.js', 'js/traffic_lanes.js', 'js/traffic_path.js',
  'js/traffic_cache.js', 'js/cityx_policy.js',
].sort());
const ARRAY_TYPES = Object.freeze({xs:'Float32Array', zs:'Float32Array', cum:'Float32Array', ys:'Float32Array|null'});
const TRAFFIC_FIELDS = ['oneway','explicit','roundabout','lanes','forward','backward','turns','turnsForward','turnsBackward'];
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
// Native libm can differ by one binary64 ulp (ARM/x64). Quantize geometric
// metadata at the wire boundary, before hashing. Keep graph storage, Float32
// bytes and authoritative plan timings exact; those have their own contracts.
const wireNumber = value => Math.fround(value)===value ? value : +value.toFixed(10);
export function cityxTrafficJSON(value) {
  function wire(v,key='') {
    if(typeof v==='number')return wireNumber(v);
    if(!v||typeof v!=='object')return v;
    if(key==='plan')return {...v,...(v.coordination?{coordination:wire(v.coordination)}:{}),
      ...(v.corridor?{corridor:{...v.corridor,from:wire(v.corridor.from)}}:{})};
    if(Array.isArray(v))return v.map(q=>wire(q));
    if(Array.isArray(v.nodes)&&Array.isArray(v.edges))return {...v,nodes:v.nodes,edges:v.edges.map(e=>({...e,
      sourceInterval:wire(e.sourceInterval),sourceArclength:wire(e.sourceArclength)}))};
    return Object.fromEntries(Object.entries(v).map(([k,q])=>[k,wire(q,k)]));
  }
  return JSON.stringify(wire(value));
}
const jsonSha = value => sha(cityxTrafficJSON(value));
const lf = text => text.replace(/\r\n?/g, '\n');
const fileBytes = file => fs.readFileSync(path.join(ROOT, file));
const sourceSha = file => sha(lf(fileBytes(file).toString('utf8')));
const cmp = (a,b) => a < b ? -1 : a > b ? 1 : 0;
const finite = x => typeof x === 'number' && Number.isFinite(x);
const check = (condition, message) => { if (!condition) throw new Error(`CITYX traffic: ${message}`); };
const same = (a,b,message) => check(cityxTrafficJSON(a) === cityxTrafficJSON(b), message);
const cloneDeps = deps => Object.fromEntries(Object.entries(deps).map(([k,v]) => [k,Array.isArray(v)?structuredClone(v):v]));
const inBounds = (x,z,b) => x>=b.minX && x<b.maxX && z>=b.minZ && z<b.maxZ;
const inArea = (x,z,p) => Math.hypot(x,z)>p.coreRadius && inBounds(x,z,p.bounds);
const legal = (e,dir) => directionAllowed(e,dir);
const wayKey = e => `osm:${e.osmId??'none'}:ri:${e.ri}:`;
const arcKey = n => n.toFixed(6);
const junctionKey = j => `j:${arcKey(j.x)},${arcKey(j.z)}:${arcKey(j.h??2)}`;
function trafficTags(tags) {
  if (!tags) return null;
  return Object.fromEntries(TRAFFIC_FIELDS.filter(k=>tags[k]!==undefined).map(k=>[k,tags[k]]));
}
function position(e,dir,s) {
  const p=edgePoint(e,dir,s,{});
  return [p.x,edgeY(e,dir,s)??2.11,p.z];
}
const dist3 = (a,b) => Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
function cumulative(points) {
  const a=[0];for(let k=1;k<points.length;k++)a.push(a[k-1]+Math.hypot(points[k][0]-points[k-1][0],points[k][1]-points[k-1][1]));return a;
}
// Projection associates graph geometry with an upstream way; it does not snap,
// merge, or create graph nodes. Only buildRoadGraph owns those operations.
function projectPoints(points,cum,x,z,minS=-Infinity) {
  let best=null;
  for(let k=0;k<points.length-1;k++) {
    const a=points[k],b=points[k+1],dx=b[0]-a[0],dz=b[1]-a[1],L2=dx*dx+dz*dz;if(L2<1e-12)continue;
    const t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/L2));
    const px=a[0]+t*dx,pz=a[1]+t*dz,distance=Math.hypot(px-x,pz-z),s=cum[k]+t*(cum[k+1]-cum[k]);
    if(s<minS-1e-5)continue;
    if(!best||distance<best.distance-1e-10||Math.abs(distance-best.distance)<=1e-10&&s<best.s)best={s,distance,k,t,x:px,z:pz,tx:dx/Math.sqrt(L2),tz:dz/Math.sqrt(L2)};
  }return best;
}
function projectEdge(e,x,z) {
  let best=null;
  for(let k=0;k<e.xs.length-1;k++) {
    const dx=e.xs[k+1]-e.xs[k],dz=e.zs[k+1]-e.zs[k],L2=dx*dx+dz*dz;if(L2<1e-12)continue;
    const t=Math.max(0,Math.min(1,((x-e.xs[k])*dx+(z-e.zs[k])*dz)/L2)),px=e.xs[k]+t*dx,pz=e.zs[k]+t*dz;
    const distance=Math.hypot(px-x,pz-z),s=e.cum[k]+t*(e.cum[k+1]-e.cum[k]);
    if(!best||distance<best.distance-1e-10||Math.abs(distance-best.distance)<=1e-10&&s<best.s)best={s,distance,k,t,x:px,z:pz,tx:dx/Math.sqrt(L2),tz:dz/Math.sqrt(L2)};
  }return best;
}
function serialGraph(graph,roads) {
  const original=roads.map(r=>({pts:r.pts,cum:cumulative(r.pts)}));
  return {
    arrayTypes:{...ARRAY_TYPES},
    nodes:graph.nodes.map((n,id)=>({id,x:n.x,z:n.z,y:n.y,out:[...n.out]})),
    edges:graph.edges.map((e,id)=>{
      const r=original[e.ri],sourceArclength=[];
      for(let k=0;k<e.xs.length;k++)sourceArclength.push((projectPoints(r.pts,r.cum,e.xs[k],e.zs[k],sourceArclength.at(-1)??-Infinity)??projectPoints(r.pts,r.cum,e.xs[k],e.zs[k])).s);
      const sourceInterval=[sourceArclength[0],sourceArclength.at(-1)];
      const rawID=e.osmId==null?null:/^(\d+)(?::([a-z]+))?$/.exec(String(e.osmId));
      check(e.osmId==null||rawID,`non-numeric source way identity ri ${e.ri}`);
      const osmId=rawID?Number(rawID[1]):null,osmPart=rawID?.[2]??null;
      return {id,key:`${wayKey({...e,osmId})}arc:${arcKey(sourceInterval[0])}..${arcKey(sourceInterval[1])}`,a:e.a,b:e.b,
        xs:Array.from(e.xs),zs:Array.from(e.zs),cum:Array.from(e.cum),ys:e.ys?Array.from(e.ys):null,
        L:e.L,c:e.c,hw:e.hw,sw:e.sw,mx:e.mx,mz:e.mz,ri:e.ri,osmId,osmPart,
        kind:e.kind,lv:e.lv,traffic:trafficTags(e.traffic),oneway:e.oneway,partner:e.partner,
        vehicleLeft:e.vehicleLeft??null,sourceInterval,sourceArclength};
    }),
  };
}
function typedGraph(graph) {
  return {nodes:graph.nodes,edges:graph.edges.map(e=>({...e,xs:Float32Array.from(e.xs),zs:Float32Array.from(e.zs),cum:Float32Array.from(e.cum),ys:e.ys===null?null:Float32Array.from(e.ys)}))};
}
function arrayBytesSha(graph) {
  const h=createHash('sha256');
  for(const e of graph.edges)for(const k of ['xs','zs','cum','ys']) {
    const a=e[k],header=Buffer.alloc(4);header.writeUInt32LE(a?.length??0);h.update(header);
    if(a){const b=Buffer.alloc(a.length*4);a.forEach((v,i)=>b.writeFloatLE(v,i*4));h.update(b);}
  }return h.digest('hex');
}
// Keep public coordinates verbatim. Plans use numeric global arm IDs, including
// compound members; no internal arm/node/spec object reaches JSON.
function publicRecords(junctions,regionOf) {
  let armID=0;
  const records=junctions.map(j=>({key:junctionKey(j),region:regionOf(j),x:j.x,z:j.z,h:j.h,rad:j.rad,
    signal:!!j.signal,zebra:!!j.zebra,authorization:[],
    arms:j.arms.map(a=>({id:armID++,...a})),plan:null}));
  function armRef(a) {
    const d=a.d??[a.dx,a.dz],o=a.O??[a.ox,a.oz];let best=null;
    for(const j of records)for(const b of j.arms) {
      const score=Math.hypot(o[0]-b.ox,o[1]-b.oz)+10*Math.hypot(d[0]-b.dx,d[1]-b.dz);
      if(!best||score<best.score)best={id:b.id,score};
    }
    check(best&&best.score<1e-5,'core plan arm has no public geometry');return best.id;
  }
  const plans=new Map();
  junctions.forEach((j,i)=>{if(j.plan){if(!plans.has(j.plan))plans.set(j.plan,packPlan(j.plan,armRef));records[i].plan=plans.get(j.plan);}});
  return records;
}
function packPlan(plan,armRef) {
  const out={C:plan.C,off:plan.off,phases:plan.phases.map(p=>({g0:p.g0,g:p.g,arms:p.arms.map(a=>typeof a==='number'?a:armRef(a))})),amber:plan.amber,allRed:plan.allRed,walk:plan.walk.map(a=>[...a])};
  for(const k of ['coordination','corridor'])if(plan[k])out[k]=structuredClone(plan[k]);return out;
}
function coreControls(graph,junctions) {
  const jc=createJunctionControl(graph,{junctions});
  return [...jc.controls].sort((a,b)=>a[0]-b[0]).map(([ref,c])=>({ref,stop:c.stop,phase:c.phase,jx:c.jx,jz:c.jz,
    signal:!!c.j.signal,virtual:!!c.j.virtual,
    box:{x:c.j.x,z:c.j.z,h:c.j.h??2,rad:c.j.rad,members:(c.j.members??[c.j]).map(m=>({x:m.x,z:m.z,h:m.h??2,rad:m.rad}))},
    arm:{c:c.a.c,d:[...c.a.d],O:[...c.a.O],trim:c.a.spec?.trim??c.a.s??0,hw:c.a.hw,sw:c.a.sw??0,inbound:c.a.inbound!==false},
    plan:c.plan?{C:c.plan.C,off:c.plan.off,phases:c.plan.phases.map(p=>({g0:p.g0,g:p.g})),amber:c.plan.amber,allRed:c.plan.allRed,walk:c.plan.walk}:null}));
}
function discCuts(ax,az,dx,dz,r) {
  const A=dx*dx+dz*dz,B=2*(ax*dx+az*dz),D=B*B-4*A*(ax*ax+az*az-r*r);
  if(A<1e-15||D<0)return [];
  return [(-B-Math.sqrt(D))/(2*A),(-B+Math.sqrt(D))/(2*A)].filter(t=>t>0&&t<1);
}
function bandIntervals(e,p) {
  const out=[];
  for(let k=0;k<e.xs.length-1;k++) {
    const x=e.xs[k],z=e.zs[k],dx=e.xs[k+1]-x,dz=e.zs[k+1]-z;
    const cuts=[0,1,...discCuts(x,z,dx,dz,p.playRadius),...discCuts(x,z,dx,dz,p.roadSeam)].sort((a,b)=>a-b);
    for(let j=1;j<cuts.length;j++) {
      const a=cuts[j-1],b=cuts[j],m=(a+b)/2,r=Math.hypot(x+m*dx,z+m*dz);
      if(b-a<1e-12||r<p.playRadius-1e-8||r>p.roadSeam+1e-8)continue;
      const lo=e.cum[k]+a*(e.cum[k+1]-e.cum[k]),hi=e.cum[k]+b*(e.cum[k+1]-e.cum[k]);
      if(out.length&&Math.abs(out.at(-1)[1]-lo)<1e-6)out.at(-1)[1]=hi;else out.push([lo,hi]);
    }
    // A true tangent to a closed band remains eligible, even with zero length.
    for(const t of cuts){const r=Math.hypot(x+t*dx,z+t*dz);if(r>=p.playRadius-1e-8&&r<=p.roadSeam+1e-8){const s=e.cum[k]+t*(e.cum[k+1]-e.cum[k]);if(!out.some(([a,b])=>s>=a-1e-6&&s<=b+1e-6))out.push([s,s]);}}
  }return out.sort((a,b)=>a[0]-b[0]);
}
function sampleInterval(e,dir,from,to,f,fd,a,b) {
  // Polyline breakpoints in either geometry plus 2 m samples prove each linear
  // correspondence, rather than relying on just endpoints or a midpoint.
  const ts=new Set([0,1]);
  for(const v of e.cum){const s=dir?e.L-v:v;if(s>from&&s<to)ts.add((s-from)/(to-from));}
  for(const v of f.cum){const s=fd?f.L-v:v;if(s>a&&s<b)ts.add((s-a)/(b-a));}
  const n=Math.max(1,Math.ceil((to-from)/2));for(let k=1;k<n;k++)ts.add(k/n);
  return [...ts].sort((a,b)=>a-b).map(t=>{const coreS=from+t*(to-from),s=a+t*(b-a),core=position(e,dir,coreS),extended=position(f,fd,s);return {coreS,s,core,extended,distance:dist3(core,extended)};});
}
function sourceAt(e,dir,s) {
  const u=dir?e.L-s:s;let k=0;
  while(k<e.cum.length-2&&e.cum[k+1]<u)k++;
  const t=(u-e.cum[k])/(e.cum[k+1]-e.cum[k]);
  return e.sourceArclength[k]+t*(e.sourceArclength[k+1]-e.sourceArclength[k]);
}
function portKey(e,dir,from,to) {
  return `${wayKey(e)}dir:${dir}:arc:${arcKey(sourceAt(e,dir,from))}..${arcKey(sourceAt(e,dir,to))}`;
}
function sameWay(e,f,dir) {
  return legal(f,dir)&&f.ri===e.ri&&f.osmId===e.osmId&&f.osmPart===e.osmPart&&f.oneway===e.oneway&&
    f.c===e.c&&f.hw===e.hw&&f.sw===e.sw&&f.kind===e.kind;
}
function seamCandidates(e,extended,group,dir) {
  const candidates=[];
  for(const [f,edge]of group??[]) {
    if(!sameWay(e,f,dir))continue;
    if(Math.min(e.sourceInterval[1],f.sourceInterval[1])<Math.max(e.sourceInterval[0],f.sourceInterval[0])-1e-4)continue;
    const a=projectEdge(e,f.xs[0],f.zs[0]),b=projectEdge(e,f.xs.at(-1),f.zs.at(-1));
    if(b.s<a.s)continue;
    const ea=f.sourceInterval[0]<e.sourceInterval[0]-1e-4?0:a.s;
    const eb=f.sourceInterval[1]>e.sourceInterval[1]+1e-4?e.L:b.s;
    candidates.push({edge,dir,start:dir?e.L-eb:ea,end:dir?e.L-ea:eb});
  }
  return candidates.sort((a,b)=>a.start-b.start||a.end-b.end||cmp(extended.edges[a.edge].key,extended.edges[b.edge].key));
}
function sharedBreakpoints(e,extended,candidates,dir) {
  const points=[];
  function add(coreS,f,s,kind,node,coreVertex,extendedVertex) {
    const core=position(e,dir,coreS),other=position(f,dir,s),distance=dist3(core,other);
    if(distance<=.5+1e-9)points.push({kind,coreS,edge:f.id,dir,s,node,coreVertex,extendedVertex,core,extended:other,distance});
  }
  for(const m of candidates) {
    const f=extended.edges[m.edge];
    for(let k=0;k<f.cum.length;k++) {
      const q=projectEdge(e,f.xs[k],f.zs[k]),coreS=dir?e.L-q.s:q.s;
      const coreVertex=e.cum.findIndex(s=>Math.abs(s-q.s)<1e-5),node=k===0?f.a:k===f.cum.length-1?f.b:null;
      if(node!==null||coreVertex>=0)add(coreS,f,dir?f.L-f.cum[k]:f.cum[k],node===null?'sharedBreakpoint':'extendedNode',node,coreVertex<0?null:coreVertex,k);
    }
    // A retained core endpoint is also a source-interval breakpoint on the
    // extended polyline, even if that graph no longer splits at this point.
    for(const k of [0,e.cum.length-1]) {
      const q=projectEdge(f,e.xs[k],e.zs[k]);
      add(dir?e.L-e.cum[k]:e.cum[k],f,dir?f.L-q.s:q.s,'sharedBreakpoint',null,k,null);
    }
  }
  return points.sort((a,b)=>a.coreS-b.coreS||cmp(a.kind,b.kind)||cmp(extended.edges[a.edge].key,extended.edges[b.edge].key)||a.s-b.s);
}
function seamPorts(core,extended,p) {
  const groups=new Map();extended.edges.forEach((e,i)=>{if(!groups.has(e.ri))groups.set(e.ri,[]);groups.get(e.ri).push([e,i]);});
  const ports=[];
  core.edges.forEach((e,coreEdge)=>{
    const band=bandIntervals(e,p);if(!band.length)return;
    for(const dir of [0,1]) {
      if(!legal(e,dir))continue;
      const candidates=seamCandidates(e,extended,groups.get(e.ri),dir),points=sharedBreakpoints(e,extended,candidates,dir);
      const directedBand=(dir?band.toReversed():band).map(([a,b])=>({from:dir?e.L-b:a,to:dir?e.L-a:b}));
      const handoffs=directedBand.map(range=>{
        const before=points.filter(q=>q.coreS<=range.from+1e-7).at(-1),after=points.find(q=>q.coreS>=range.to-1e-7);
        check(before&&after,`missing shared seam breakpoint ${wayKey(e)}dir:${dir} core arc ${range.from}..${range.to}`);
        return {bandFrom:range.from,bandTo:range.to,entry:before,exit:after};
      });
      // Continue through the extended edge that contains each band boundary.
      // The remaining r>roadSeam geometry is measured in tailBeyondSeam, never
      // silently discarded or treated as a <=0.5 m legacy-mesh obligation.
      const from=handoffs[0].entry.coreS,to=handoffs.at(-1).exit.coreS,clipped=[];
      for(const m of candidates) {
        const {start,end}=m;let ca=Math.max(from,start),cb=Math.min(to,end);
        // Endpoint contraction in the upstream graph can leave a short source
        // interval residue. Include it only with the same 0.5 m geometric
        // proof below; graph coordinates and legal connectivity stay intact.
        if(Math.abs(start-from)<=.5)ca=from;if(Math.abs(end-to)<=.5)cb=to;
        if(cb<ca-1e-9||cb-ca<1e-8&&to-from>1e-8)continue;
        clipped.push({...m,coreFrom:ca,coreTo:cb});
      }
      clipped.sort((a,b)=>a.coreFrom-b.coreFrom||a.coreTo-b.coreTo||cmp(extended.edges[a.edge].key,extended.edges[b.edge].key));
      const intervals=[];let cursor=from;
      for(const m of clipped) {
        if(m.coreTo<cursor+1e-7&&to>from+1e-7)continue;
        check(m.coreFrom<=cursor+1e-5,`unmatched seam ${wayKey(e)}dir:${dir} core arc ${cursor}..${m.coreFrom}`);
        if(m.coreFrom<cursor-1e-4) {
          const prev=intervals.at(-1),a=prev&&extended.edges[prev.edge],b=extended.edges[m.edge];
          check(prev&&cursor-m.coreFrom<=.5&&(prev.dir?a.a:a.b)===(dir?b.b:b.a),`ambiguous seam ${wayKey(e)}dir:${dir} core arc ${m.coreFrom}..${cursor}`);
        }
        m.coreFrom=cursor;
        const f=extended.edges[m.edge],a=position(e,dir,m.coreFrom),b=position(e,dir,m.coreTo);
        const pa=projectEdge(f,a[0],a[2]),pb=projectEdge(f,b[0],b[2]);
        let fa=dir?f.L-pa.s:pa.s,fb=dir?f.L-pb.s:pb.s;
        if(Math.abs(m.coreFrom-m.start)<1e-7&&dist3(a,position(f,dir,0))<=.5)fa=0;
        if(Math.abs(m.coreTo-m.end)<1e-7&&dist3(b,position(f,dir,f.L))<=.5)fb=f.L;
        check(fb>=fa-1e-5,`reversed seam projection ${wayKey(e)}`);
        const samples=sampleInterval(e,dir,m.coreFrom,m.coreTo,f,dir,fa,fb);
        const maxError=Math.max(...samples.map(s=>s.distance));
        check(maxError<=.5+1e-9,`seam >0.5 m ${wayKey(e)}dir:${dir} core arc ${m.coreFrom}..${m.coreTo}: ${maxError}`);
        intervals.push({edge:m.edge,dir,from:fa,to:fb,coreFrom:m.coreFrom,coreTo:m.coreTo,maxError,samples});cursor=m.coreTo;
      }
      check(intervals.length&&Math.abs(cursor-to)<=1e-5,`missing seam ${wayKey(e)}dir:${dir} core arc ${cursor}..${to}`);
      const breakpoints=intervals.slice(1).map((m,i)=>{
        const prev=intervals[i],a=extended.edges[prev.edge],b=extended.edges[m.edge],node=dir?a.a:a.b;
        check(node===(dir?b.b:b.a),`disconnected seam intervals ${wayKey(e)}dir:${dir} core arc ${m.coreFrom}`);
        const left=position(a,dir,prev.to),right=position(b,dir,m.from),distance=dist3(left,right);
        check(distance<=.5+1e-9,`seam breakpoint >0.5 m ${wayKey(e)}dir:${dir} core arc ${m.coreFrom}: ${distance}`);
        return {coreS:m.coreFrom,node,left:{edge:prev.edge,dir,s:prev.to,position:left},right:{edge:m.edge,dir,s:m.from,position:right},distance};
      });
      const sourceInterval=[sourceAt(e,dir,0),sourceAt(e,dir,e.L)];
      ports.push({key:portKey(e,dir,0,e.L),
        coreEdge,osmId:e.osmId,ri:e.ri,dir,from,to,sourceInterval,oneway:e.oneway,kind:e.kind,
        band:directedBand,handoffs,intervals,breakpoints,continuation:continuation(extended,intervals.at(-1),p)});
    }
  });return ports;
}
function beyondSeamRanges(e,dir,p) {
  const ranges=[];
  for(let k=0;k<e.cum.length-1;k++) {
    const x=e.xs[k],z=e.zs[k],dx=e.xs[k+1]-x,dz=e.zs[k+1]-z;
    const cuts=[0,...discCuts(x,z,dx,dz,p.roadSeam),1].sort((a,b)=>a-b);
    for(let i=1;i<cuts.length;i++) {
      const a=cuts[i-1],b=cuts[i],t=(a+b)/2;
      if(b-a<1e-12||Math.hypot(x+t*dx,z+t*dz)<=p.roadSeam+1e-8)continue;
      const from=e.cum[k]+a*(e.cum[k+1]-e.cum[k]),to=e.cum[k]+b*(e.cum[k+1]-e.cum[k]);
      if(ranges.length&&Math.abs(ranges.at(-1)[1]-from)<1e-6)ranges.at(-1)[1]=to;else ranges.push([from,to]);
    }
  }
  return (dir?ranges.toReversed():ranges).map(([a,b])=>({from:dir?e.L-b:a,to:dir?e.L-a:b}));
}
function tailBeyondSeam(core,extended,ports,p) {
  const rows=[];
  for(const port of ports) {
    const e=core.edges[port.coreEdge],dir=port.dir,ranges=beyondSeamRanges(e,dir,p);if(!ranges.length)continue;
    const way=extended.edges.filter(f=>sameWay(e,f,dir));check(way.length,`no extended way for tail ${port.key}`);
    const segments=[];
    for(const range of ranges) {
      const cuts=[range.from,range.to,...e.cum.map(s=>dir?e.L-s:s)];
      for(const f of way)for(let k=0;k<f.cum.length;k++) {
        const q=projectEdge(e,f.xs[k],f.zs[k]);cuts.push(dir?e.L-q.s:q.s);
      }
      const ordered=cuts.filter(s=>s>=range.from&&s<=range.to).sort((a,b)=>a-b).filter((s,i,a)=>!i||s-a[i-1]>1e-7);
      for(let i=1;i<ordered.length;i++) {
        const coreFrom=ordered[i-1],coreTo=ordered[i],samples=[],n=Math.max(1,Math.ceil((coreTo-coreFrom)/2));
        for(let k=0;k<=n;k++) {
          const coreS=coreFrom+(coreTo-coreFrom)*k/n,point=position(e,dir,coreS);let best=null;
          for(const f of way) {
            const q=projectEdge(f,point[0],point[2]),s=dir?f.L-q.s:q.s,extendedPoint=position(f,dir,s),distance=dist3(point,extendedPoint);
            if(!best||distance<best.distance-1e-10||Math.abs(distance-best.distance)<=1e-10&&cmp(f.key,extended.edges[best.edge].key)<0)
              best={coreS,core:point,edge:f.id,dir,s,extended:extendedPoint,distance};
          }
          samples.push(best);
        }
        segments.push({key:portKey(e,dir,coreFrom,coreTo),coreFrom,coreTo,sourceInterval:[sourceAt(e,dir,coreFrom),sourceAt(e,dir,coreTo)],
          maxDeviation:Math.max(...samples.map(s=>s.distance)),samples});
      }
    }
    // One counted row per eligible directed port. The row identifies the worst
    // measured sub-interval; ranges/segments account for its ENTIRE outer tail.
    const worst=segments.reduce((a,b)=>b.maxDeviation>a.maxDeviation?b:a);
    rows.push({kind:'tailBeyondSeam',key:worst.key,port:port.key,coreEdge:port.coreEdge,osmId:e.osmId,ri:e.ri,dir,
      coreFrom:worst.coreFrom,coreTo:worst.coreTo,sourceInterval:worst.sourceInterval,maxDeviation:worst.maxDeviation,ranges,segments,
      note:'r > roadSeam belongs to the extended graph; measured against the same legal extended way, without a legacy 0.5 m limit. All outer ranges are recorded; coreFrom/coreTo identify the maximum-deviation sub-interval.'});
  }
  return rows.sort((a,b)=>cmp(a.key,b.key));
}
function continuation(graph,m,p) {
  const e=graph.edges[m.edge],end=m.dir?e.a:e.b,node=graph.nodes[end],s=e.L-m.to;
  const outgoing=node.out.filter(ref=>(ref>>1)!==m.edge&&legal(graph.edges[ref>>1],ref&1));
  if(s>1e-4)return {disposition:'continuesOnEdge',edge:m.edge,dir:m.dir,remaining:s};
  if(outgoing.length)return {disposition:'continuesAtNode',node:end,outgoing:[...outgoing]};
  return {disposition:'terminal',node:end,position:[node.x,node.y,node.z],reason:'upstream graph has no other legal outgoing edge',incident:[...node.out],outsideBounds:!inBounds(node.x,node.z,p.bounds)};
}
function cellIndex(graph,p) {
  const cells=new Map(),add=(key,row)=>{if(!cells.has(key))cells.set(key,[]);const list=cells.get(key),prev=list.at(-1);if(prev&&prev.edge===row.edge&&prev.dir===row.dir&&prev.owner===row.owner&&Math.abs(prev.to-row.from)<1e-6)prev.to=row.to;else list.push(row);};
  graph.edges.forEach((e,edge)=>{
    const pieces=[];
    for(let k=0;k<e.xs.length-1;k++) {
      const x=e.xs[k],z=e.zs[k],dx=e.xs[k+1]-x,dz=e.zs[k+1]-z,cuts=[0,1,...discCuts(x,z,dx,dz,p.coreRadius)];
      for(const [a,d]of [[x,dx],[z,dz]])if(Math.abs(d)>1e-12) {
        const min=Math.min(a,a+d),max=Math.max(a,a+d);
        for(let line=Math.floor(min/p.tileSize)+1;line*p.tileSize<max;line++)cuts.push((line*p.tileSize-a)/d);
      }
      const ts=[...new Set(cuts)].sort((a,b)=>a-b);
      for(let j=1;j<ts.length;j++) {
        const a=ts[j-1],b=ts[j];if(b-a<1e-12)continue;const t=(a+b)/2,px=x+t*dx,pz=z+t*dz;
        const owner=!inBounds(px,pz,p.bounds)?'outOfBounds':Math.hypot(px,pz)<=p.coreRadius?'coreOnly':'cityx';
        pieces.push({key:`${Math.floor(px/p.tileSize)},${Math.floor(pz/p.tileSize)}`,owner,
          from:e.cum[k]+a*(e.cum[k+1]-e.cum[k]),to:e.cum[k]+b*(e.cum[k+1]-e.cum[k])});
      }
    }
    for(const dir of [0,1])if(legal(e,dir))for(const r of dir?pieces.toReversed():pieces)add(r.key,{edge,dir,from:dir?e.L-r.to:r.from,to:dir?e.L-r.from:r.to,owner:r.owner});
  });
  return Object.fromEntries([...cells].sort(([a],[b])=>{const x=a.split(',').map(Number),y=b.split(',').map(Number);return x[0]-y[0]||x[1]-y[1];}));
}

function matchSignals(junctions,p) {
  return OSM_SIGNALS.map((source,sourceIndex)=>{
    const scope=inArea(...source,p)?'cityx':Math.hypot(...source)<=p.coreRadius?'core':'outside';
    const row={id:`osm-signal:${sourceIndex}`,sourceIndex,source:[...source],scope,disposition:'outside-cityx',junction:null,distance:null,tolerance:null};
    if(scope!=='cityx')return row;
    const candidates=junctions.filter(j=>j.region!=='core'&&inArea(j.x,j.z,p)&&j.arms.filter(a=>['p','s','t','r'].includes(a.c)).length>=3)
      .map(j=>({j,d:Math.hypot(j.x-source[0],j.z-source[1])})).filter(q=>q.d<=q.j.rad+p.signalMatchMarginM)
      .sort((a,b)=>a.d-b.d||cmp(a.j.key,b.j.key));
    if(!candidates.length)return {...row,disposition:'unmatched',reason:'no eligible public junction within rad + 3 m'};
    const {j,d}=candidates[0];return {...row,disposition:'matched',junction:j.key,distance:d,tolerance:j.rad+p.signalMatchMarginM};
  });
}
function roadProjectionIndex(roads,deps) {
  const grid=new Map(),ways=roads.map((r,ri)=>({ri,pts:r.pts,cum:cumulative(r.pts),c:r.c}));
  for(const w of ways) {
    if(deps.skipWay(w.ri))continue;
    for(let k=0;k<w.pts.length-1;k++) {
      const a=w.pts[k],b=w.pts[k+1],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);if(len<1e-6)continue;
      const seg={ri:w.ri,k,a,b,dx,dz,len,s0:w.cum[k],c:w.c};
      for(let x=Math.floor(Math.min(a[0],b[0])/64);x<=Math.floor(Math.max(a[0],b[0])/64);x++)for(let z=Math.floor(Math.min(a[1],b[1])/64);z<=Math.floor(Math.max(a[1],b[1])/64);z++) {
        const key=`${x},${z}`;if(!grid.has(key))grid.set(key,[]);grid.get(key).push(seg);
      }
    }
  }
  return {ways,query(x,z){const out=new Set();for(let a=Math.floor((x-7)/64);a<=Math.floor((x+7)/64);a++)for(let b=Math.floor((z-7)/64);b<=Math.floor((z+7)/64);b++)for(const s of grid.get(`${a},${b}`)??[])out.add(s);return [...out];}};
}
function associateArms(junctions,roads,deps) {
  const index=roadProjectionIndex(roads,deps),audit=[];
  for(const j of junctions)for(const a of j.arms) {
    const along=Math.max(8,Math.min(16,a.trim+5)),x=a.ox+a.dx*along,z=a.oz+a.dz*along,choices=new Map();
    for(const seg of index.query(x,z)) {
      if(seg.c!==a.c)continue;
      const dot=(a.dx*seg.dx+a.dz*seg.dz)/seg.len;if(Math.abs(dot)<.75)continue;
      const t=Math.max(0,Math.min(1,((x-seg.a[0])*seg.dx+(z-seg.a[1])*seg.dz)/(seg.len*seg.len)));
      const distance=Math.hypot(seg.a[0]+t*seg.dx-x,seg.a[1]+t*seg.dz-z);
      if(distance>6.75)continue;
      const score=distance+2*(1-Math.abs(dot)),old=choices.get(seg.ri);
      const origin=projectPoints(index.ways[seg.ri].pts,index.ways[seg.ri].cum,a.ox,a.oz);
      const q={ri:seg.ri,dir:dot>0?1:-1,distance,score,sourceS:origin.s,originDistance:origin.distance,k:origin.k};
      if(!old||score<old.score)choices.set(seg.ri,q);
    }
    const ordered=[...choices.values()].sort((a,b)=>a.score-b.score||a.ri-b.ri),first=ordered[0];
    let disposition='matched',reason=null;
    const ties=ordered.filter(q=>first&&q.score-first.score<.025);
    if(!first){disposition='unmatched';reason='no same-class source segment within 6.75 m and tangent cosine >= 0.75';}
    else if(ties.length>1){
      const semantics=q=>JSON.stringify([trafficTags(roads[q.ri].traffic),q.dir]);
      if(ties.some(q=>semantics(q)!==semantics(first))){disposition='ambiguous';reason='indistinguishable geometry with different legal traffic metadata';}
      else {disposition='equivalent';reason='equivalent legal metadata; deterministic smallest-score/ri projection';}
    }
    a.ri=first?.ri??-1;a.dir=first?.dir??0;
    a.association={disposition,distance:first?.distance??null,tolerance:6.75,originDistance:first?.originDistance??null,
      sourceS:first?.sourceS??null,candidates:ties.map(q=>({ri:q.ri,dir:q.dir,distance:q.distance,score:q.score})),...(reason?{reason}:{})};
    if(disposition!=='matched')audit.push({junction:j.key,arm:a.id,...a.association});
  }
  return audit;
}
function unresolvedArms(junctions) {
  return junctions.flatMap(j=>j.arms.filter(a=>a.association&&['unmatched','ambiguous'].includes(a.association.disposition)).map(a=>{
    const along=Math.max(8,Math.min(16,a.trim+5));
    return {kind:'unresolvedArm',key:`${j.key}:arm:${a.id}`,sourceId:`arm:${a.id}`,junction:j.key,arm:a.id,
      source:[a.ox,a.oz],probe:[a.ox+a.dx*along,a.oz+a.dz*along],disposition:a.association.disposition,reason:a.association.reason};
  })).sort((a,b)=>cmp(a.key,b.key));
}
function planExtension(junctions,roads,evidence) {
  const ext=junctions.filter(j=>j.region!=='core'),authorizations=new Map();
  for(const s of evidence)if(s.disposition==='matched') {
    if(!authorizations.has(s.junction))authorizations.set(s.junction,[]);authorizations.get(s.junction).push(s.id);
  }
  const sourceCum=roads.map(r=>cumulative(r.pts));
  const ways=roads.map((r,ri)=>({ri,traffic:r.traffic,pts:r.pts.map(p=>[p[0],p[1]]),cum:sourceCum[ri]}));
  // Add projected arm origins only to the metadata view used by signal_plan.
  // Drive graph coordinates and the source roads remain unchanged.
  for(const [ri,w]of ways.entries()) {
    const values=new Set(w.cum);for(const j of ext)for(const a of j.arms)if(a.ri===ri)values.add(a.association.sourceS);
    const arcs=[...values].sort((a,b)=>a-b),r=roads[ri],pseudo={xs:r.pts.map(p=>p[0]),zs:r.pts.map(p=>p[1]),cum:w.cum,L:w.cum.at(-1)};
    w.pts=r.pts.length<2?r.pts.map(p=>[p[0],p[1]]):arcs.map(s=>{const p=edgePoint(pseudo,0,s,{});return [p.x,p.z];});w.arcs=arcs;
  }
  const internal=ext.map(j=>({...j,signal:authorizations.has(j.key),plan:null,arms:j.arms.map(a=>{
    const w=ways[a.ri],k=w?w.arcs.indexOf(a.association.sourceS):-1;
    return {...a,wi:a.ri,k,dir:a.dir,d:[a.dx,a.dz],O:[a.ox,a.oz],s:a.setback,spec:{trim:a.trim,zebra:a.zebra,stop:a.stop}};
  })}));
  const groups=compoundBoxes(internal);
  for(const box of groups)if(box.signal)for(const a of box.arms)if(['p','s','t','r'].includes(a.c)) {
    check(a.ri>=0&&!['unmatched','ambiguous'].includes(a.association.disposition),`unresolved signal arm ${a.id} at ${box.key}`);
  }
  buildSignalPlans(internal,ways,roads);
  const byKey=new Map(junctions.map(j=>[j.key,j]));
  for(const box of groups) {
    const authorization=box.members.flatMap(j=>authorizations.get(j.key)??[]),compound=box.members.map(j=>j.key);
    for(const member of box.members) {
      const target=byKey.get(member.key),plan=member.plan;
      target.signal=authorizations.has(member.key);target.authorization=[...authorization];target.compound=compound;
      if(plan)target.plan=packPlan(plan,a=>a.id);
      target.arms.forEach((a,i)=>{
        const b=member.arms[i];
        for(const k of ['inbound','ph','lanesIn','compoundInternal'])if(b[k]!==undefined)a[k]=b[k];
      });
    }
  }
  return junctions;
}
function matchCrossings(graph,p) {
  const rows=[];
  OSM_CROSSINGS.forEach((source,sourceIndex)=>{
    if(!inArea(...source,p))return;
    const candidates=[];
    graph.edges.forEach((e,edge)=>{
      const q=projectEdge(e,...source),tolerance=e.hw+3;
      if(q&&q.distance<=tolerance)candidates.push({edge,s:q.s,distance:q.distance,tolerance});
    });
    candidates.sort((a,b)=>a.distance-b.distance||cmp(graph.edges[a.edge].key,graph.edges[b.edge].key));
    const near=candidates.filter(c=>c.distance<=candidates[0].distance+.25),locations=[];
    for(const q of near)for(const dir of [0,1])if(legal(graph.edges[q.edge],dir))locations.push({edge:q.edge,dir,s:dir?graph.edges[q.edge].L-q.s:q.s,distance:q.distance,tolerance:q.tolerance,position:position(graph.edges[q.edge],dir,dir?graph.edges[q.edge].L-q.s:q.s)});
    const disposition=!near.length?'unmatched':near.length===1?'matched':'ambiguous';
    rows.push({id:`osm-crossing:${sourceIndex}`,sourceIndex,source:[...source],disposition,locations,
      ...(disposition==='matched'?{}:{reason:disposition==='unmatched'?'no drive edge within half-width + 3 m':'multiple edge projections within 0.25 m of nearest distance'})});
  });return rows;
}
function renderRecords(graph,junctions) {
  const jc=createJunctionControl(graph,{junctions}),rows=[];
  for(const [ref,c]of jc.controls) {
    if(!c.j.signal||!(c.j.members??[c.j]).some(m=>m.region&&m.region!=='core'&&m.authorization?.length))continue;
    const e=graph.edges[ref>>1],p=edgePoint(e,ref&1,c.stop,{}),members=(c.j.members??[c.j]).map(m=>m.key).filter(Boolean);
    const source=members.find(key=>{const j=junctions.find(j=>j.key===key);return j?.signal&&j.authorization?.length;});
    rows.push({ref,edge:ref>>1,dir:ref&1,s:c.stop,x:p.x,z:p.z,y:edgeY(e,ref&1,c.stop)??2.11,
      tx:p.tx,tz:p.tz,hw:e.hw,sw:c.a.sw??2,phase:c.phase,junction:source,members});
  }return rows.sort((a,b)=>a.ref-b.ref);
}
function corridors(graph,p) {
  // Reversible paths are a strict subset of legal paths; this gives three
  // concrete bidirectional routes without inventing opposite-way connectors.
  const starts=graph.nodes.map((n,i)=>({n,i,r:Math.hypot(n.x,n.z)})).filter(q=>q.r<1600&&q.r>1400&&inBounds(q.n.x,q.n.z,p.bounds))
    .sort((a,b)=>Math.atan2(a.n.z,a.n.x)-Math.atan2(b.n.z,b.n.x)||a.i-b.i);
  const found=[];
  for(const start of starts) {
    if(found.some(c=>Math.hypot(c.start[0]-start.n.x,c.start[2]-start.n.z)<300))continue;
    const queue=[start.i],prev=new Map([[start.i,null]]);let goal=null;
    for(let k=0;k<queue.length;k++) {
      const node=queue[k],n=graph.nodes[node];
      if(Math.hypot(n.x,n.z)>p.roadSeam+50&&inBounds(n.x,n.z,p.bounds)){goal=node;break;}
      for(const ref of n.out) {
        const e=graph.edges[ref>>1];if(e.oneway)continue;
        const before=prev.get(node)?.ref;
        if(before!==undefined&&(!routeTurnAllowed(graph,before,ref)||!routeTurnAllowed(graph,ref^1,before^1)))continue;
        const next=(ref&1)?e.a:e.b;if(prev.has(next))continue;
        prev.set(next,{node,ref});queue.push(next);
      }
    }
    if(goal===null)continue;
    const outbound=[];for(let n=goal;prev.get(n);n=prev.get(n).node)outbound.push(prev.get(n).ref);outbound.reverse();
    const end=graph.nodes[goal];
    if(found.some(c=>Math.hypot(c.end[0]-end.x,c.end[2]-end.z)<300))continue;
    found.push({key:`corridor:${found.length}`,start:[start.n.x,start.n.y,start.n.z],end:[end.x,end.y,end.z],outbound,inbound:outbound.toReversed().map(ref=>ref^1),ways:[...new Set(outbound.map(ref=>graph.edges[ref>>1].ri))]});
    if(found.length===3)break;
  }
  check(found.length===3,'fewer than three real bidirectional seam corridors');return found;
}
function routeTurnAllowed(graph,from,to) {
  const e=graph.edges[from>>1],f=graph.edges[to>>1],dir=from&1,next=to&1;
  const a=edgePoint(e,dir,e.L,{}),b=edgePoint(f,next,0,{}),dot=a.tx*b.tx+a.tz*b.tz,cross=a.tx*b.tz-a.tz*b.tx;
  const turn=dot<-.8?'reverse':Math.abs(cross)<.25?'through':cross>0?'right':'left';
  const count=Math.max(1,Math.min(6,(dir?e.traffic?.backward:e.traffic?.forward)||(e.oneway?e.traffic?.lanes:dir?Math.floor((e.traffic?.lanes||2)/2):Math.ceil((e.traffic?.lanes||2)/2))||1));
  return Array.from({length:count},(_,lane)=>lane).some(lane=>turnAllowed(e,dir,lane,turn));
}
function rawInputs(manifest) {
  const files=['content/cityx/manifest.json','content/cityx/LICENSE.txt','content/cityx/OSM_SOURCE.json','content/cityx/OVERTURE_SOURCE.json',...manifest.tiles.map(t=>`content/cityx/${t.file}`)].sort();
  return files.map(file=>{const bytes=fileBytes(file);return {file,encoding:'raw bytes',sha256:sha(bytes),bytes:bytes.length};});
}
function parameters(manifest) {
  const q=/const Q\s*=\s*([\d.]+)\s*;/.exec(fileBytes('js/roadgraph.js').toString());check(q,'upstream graph quantisation contract missing');
  return {playRadius:1588,graphMargin:60,groundLevel:2.11,roadTop:.11,coreRadius:manifest.coreRadius,roadSeam:manifest.roadAudit.roadSeam,
    bounds:manifest.bounds,tileSize:manifest.tileSize,quantisation:Number(q[1]),levelTolerance:1,signalMatchMarginM:3,
    extendedRadius:Math.hypot(Math.max(Math.abs(manifest.bounds.minX),Math.abs(manifest.bounds.maxX)),Math.max(Math.abs(manifest.bounds.minZ),Math.abs(manifest.bounds.maxZ))),
    seamCoverage:'closed playRadius..roadSeam sub-intervals in every legal direction, continued to the first shared breakpoint or extended node on both sides; outer tails explicitly audited by directed port',
    cellOwnership:'complete directed arclength partition; cityx outside coreRadius and inside bounds; coreOnly inside coreRadius; outOfBounds otherwise'};
}
function surfaceAudit(coreNet,junctions,manifest) {
  const grid=new Map();let triangles=0;
  function append(g,source) {
    for(let k=0;k<g.index.length;k+=3) {
      const v=[0,1,2].map(i=>{const n=g.index[k+i]*3;return [g.position[n],g.position[n+1],g.position[n+2]];});
      const radii=v.map(p=>Math.hypot(p[0],p[2]));if(Math.min(...radii)>1900||Math.max(...radii)<1550)continue;
      const den=(v[1][2]-v[2][2])*(v[0][0]-v[2][0])+(v[2][0]-v[1][0])*(v[0][2]-v[2][2]);if(Math.abs(den)<1e-8)continue;
      const t={v,den,source};triangles++;
      const xs=v.map(p=>p[0]),zs=v.map(p=>p[2]);
      for(let x=Math.floor(Math.min(...xs)/32);x<=Math.floor(Math.max(...xs)/32);x++)for(let z=Math.floor(Math.min(...zs)/32);z<=Math.floor(Math.max(...zs)/32);z++){
        const key=`${x},${z}`;if(!grid.has(key))grid.set(key,[]);grid.get(key).push(t);
      }
    }
  }
  for(const [key,t]of coreNet.tiles)if(t.roads)append(t.roads,`core:${key}`);
  for(const tile of manifest.tiles) {
    const cell=JSON.parse(gunzipSync(fileBytes(`content/cityx/${tile.file}`)));
    for(const kind of ['roadsBand','roads'])if(cell.meshes[kind]) {
      const encoded=cell.meshes[kind],g=Object.fromEntries(['position','index'].map(k=>{const a=encoded[k],b=Uint8Array.from(Buffer.from(a.data,'base64'));return [k,new globalThis[a.type](b.buffer)];}));
      append(g,`${tile.key}:${kind}`);
    }
  }
  const samples=[];
  for(const j of junctions)if(j.region==='legacyBand')for(const a of j.arms)if(['p','s','t','r'].includes(a.c)) {
    const along=a.trim+2.3,x=a.ox+a.dx*along,z=a.oz+a.dz*along,r=Math.hypot(x,z);
    if(r<1600||r>1849||!inBounds(x,z,manifest.bounds))continue;
    const hits=[];
    for(const t of grid.get(`${Math.floor(x/32)},${Math.floor(z/32)}`)??[]) {
      const [A,B,C]=t.v,u=((B[2]-C[2])*(x-C[0])+(C[0]-B[0])*(z-C[2]))/t.den,v=((C[2]-A[2])*(x-C[0])+(A[0]-C[0])*(z-C[2]))/t.den,w=1-u-v;
      if(u>=-1e-6&&v>=-1e-6&&w>=-1e-6)hits.push({source:t.source,y:u*A[1]+v*B[1]+w*C[1]});
    }
    hits.sort((a,b)=>cmp(a.source,b.source)||a.y-b.y);
    samples.push({junction:j.key,arm:a.id,x,z,hits,disposition:hits.length?'onExistingSurface':'unmatched'});
  }
  return {triangles,samples,unmatched:samples.filter(s=>!s.hits.length).map(s=>({kind:'unmatchedSurfaceProbe',key:`${s.junction}:arm:${s.arm}`,
    sourceId:`arm:${s.arm}`,junction:s.junction,arm:s.arm,source:[s.x,s.z],reason:'probe has no containing triangle in the existing core roads or manifest-listed cell roads/roadsBand'})).sort((a,b)=>cmp(a.key,b.key))};
}

async function buildData() {
  const manifest=JSON.parse(fileBytes('content/cityx/manifest.json'));
  const sources=SOURCE_FILES.map(file=>({file,encoding:'UTF-8; CRLF and CR normalized to LF',sha256:sourceSha(file)}));
  const generator={file:'tools/gen_cityx_traffic.mjs',encoding:'UTF-8 LF',sha256:sourceSha('tools/gen_cityx_traffic.mjs')};
  const raw=rawInputs(manifest),p=parameters(manifest);
  check(CITYX_TILE===450&&p.tileSize===450&&p.coreRadius===1600,'manifest/policy grid contract drift');
  const base=roadDeps(),extension=roadDeps(true),snapshot=JSON.stringify([base.roads,extension.roads,base.deps.MARKS,OSM_SIGNALS,OSM_CROSSINGS]);
  const coreRoads=deckRoads(base.roads,BRIDGE_WAYS,{roadTop:.11}),roads=deckRoads(extension.roads,BRIDGE_WAYS,{roadTop:.11});
  // HVT1: the authored return appends after surveyed roads, preserving their ri.
  const isReturn=r=>[HVT_TURN_ID,'738297304:pocket','930885732:pocket'].includes(r.id);
  const surveyed=rs=>rs.filter(r=>!isReturn(r)),authored=rs=>rs.filter(isReturn);
  same(surveyed(roads).slice(0,surveyed(coreRoads).length),surveyed(coreRoads),'deck overlay changed ordered core roads');
  same(authored(roads),authored(coreRoads),'authored return differs between core and extension');
  const net=buildRoadNet(base.roads,{...cloneDeps(base.deps),trafficRoads:coreRoads});
  const band=buildRoadNet(base.roads,{...cloneDeps(base.deps),emitRadius:5100});
  const full=buildRoadNet(extension.roads,{...cloneDeps(extension.deps),emitRadius:5100});
  const cg=buildRoadGraph(coreRoads,{radius:p.playRadius,margin:p.graphMargin,groundLevel:p.groundLevel,junctions:net.junctions});separateCarriageways(cg);
  const coreGraph=JSON.parse(cityxTrafficJSON(serialGraph(cg,coreRoads))),coreJunctions=publicRecords(net.junctions,()=> 'core'),controls=coreControls(cg,net.junctions);
  const core={serialisation:{version:2,json:'ECMAScript JSON.stringify; explicit field insertion order; ordered arrays; no timing fields',
    floats:'geometric metadata: ten decimal places, exact Float32 values retained; graph storage and plan timings unchanged',
    arrays:'JSON numbers -> Float32Array; arraysSha256 hashes xs,zs,cum,ys per edge in order; uint32LE element count then IEEE754 float32LE values, zero count for null',
    digest:'SHA-256(JSON.stringify({graph,junctions,controls,parameters:{playRadius,graphMargin,groundLevel}}))'},
    graph:coreGraph,junctions:coreJunctions,controls,arraysSha256:arrayBytesSha(coreGraph),parameters:{playRadius:p.playRadius,graphMargin:p.graphMargin,groundLevel:p.groundLevel}};
  core.semanticSha256=jsonSha({graph:core.graph,junctions:core.junctions,controls:core.controls,parameters:core.parameters});
  const retained=band.junctions.filter(j=>Math.hypot(j.x,j.z)-j.rad<=p.roadSeam);
  const suppressed=full.junctions.filter(j=>Math.hypot(j.x,j.z)-j.rad<=p.roadSeam&&Math.hypot(j.x,j.z)>p.coreRadius&&inBounds(j.x,j.z,p.bounds));
  const appended=full.junctions.filter(j=>Math.hypot(j.x,j.z)-j.rad>p.roadSeam&&inBounds(j.x,j.z,p.bounds));
  const junctions=JSON.parse(cityxTrafficJSON(publicRecords([...retained,...appended],j=>Math.hypot(j.x,j.z)<=p.coreRadius||!inBounds(j.x,j.z,p.bounds)?'core':Math.hypot(j.x,j.z)-j.rad<=p.roadSeam?'legacyBand':'cityx')));
  check(new Set(junctions.map(j=>j.key)).size===junctions.length,'duplicate stable junction key');
  const armAudit=associateArms(junctions.filter(j=>j.region!=='core'),extension.roads,extension.deps);
  const evidence=matchSignals(junctions,p);planExtension(junctions,extension.roads,evidence);
  const eg=buildRoadGraph(roads,{radius:p.extendedRadius,margin:p.graphMargin,groundLevel:p.groundLevel,junctions});separateCarriageways(eg);
  const graph=JSON.parse(cityxTrafficJSON(serialGraph(eg,roads))),ports=seamPorts(coreGraph,graph,p),cells=cellIndex(graph,p),crossings=matchCrossings(graph,p);
  const tails=tailBeyondSeam(coreGraph,graph,ports,p),unresolved=unresolvedArms(junctions);
  const renderers=renderRecords(typedGraph(graph),junctions),surface=surfaceAudit(net,junctions,manifest);
  const data={schema:CITYX_TRAFFIC_SCHEMA,
    provenance:{license:'ODbL 1.0',attribution:'OpenStreetMap contributors; https://www.openstreetmap.org/copyright',licenseReference:'content/cityx/LICENSE.txt',
      sourceReference:'content/cityx/OSM_SOURCE.json',sources,rawInputs:raw,generator,schema:{id:CITYX_TRAFFIC_SCHEMA,document:'E5a-in/SCHEMA.md',sha256:SCHEMA_SHA},parametersSha256:jsonSha(p)},
    parameters:p,core,graph,junctions,signals:{evidence,renderers},crossings,seamPorts:ports,cellEdges:cells,
    audit:{counts:{coreNodes:coreGraph.nodes.length,coreEdges:coreGraph.edges.length,nodes:graph.nodes.length,edges:graph.edges.length,junctions:junctions.length,
      coreJunctions:coreJunctions.length,osmSignals:OSM_SIGNALS.length,cityxSignalEvidence:evidence.filter(s=>s.scope==='cityx').length,
      matchedSignalEvidence:evidence.filter(s=>s.disposition==='matched').length,signalJunctions:junctions.filter(j=>j.region!=='core'&&j.signal).length,
      plannedJunctions:junctions.filter(j=>j.region!=='core'&&j.plan).length,renderers:renderers.length,crossings:crossings.length,
      matchedCrossings:crossings.filter(c=>c.disposition==='matched').length,ambiguousCrossings:crossings.filter(c=>c.disposition==='ambiguous').length,
      unmatchedCrossings:crossings.filter(c=>c.disposition==='unmatched').length,seamEdges:new Set(ports.map(p=>p.coreEdge)).size,seamPorts:ports.length,
      tailBeyondSeam:tails.length,unresolvedArms:unresolved.length,unmatchedSurfaceProbes:surface.unmatched.length,
      splitPorts:ports.filter(p=>p.intervals.length>1).length,cellKeys:Object.keys(cells).length,cellIntervals:Object.values(cells).reduce((n,a)=>n+a.length,0),originalCells:manifest.tiles.length},
      unmatchedSignals:evidence.filter(s=>s.scope==='cityx'&&s.disposition==='unmatched'),unresolvedCrossings:crossings.filter(c=>c.disposition!=='matched'),
      armAssociations:armAudit,unresolvedArms:unresolved,tailBeyondSeam:tails,terminals:ports.filter(p=>p.continuation.disposition==='terminal').map(p=>({key:p.key,...p.continuation})),
      suppressedExtendedJunctions:suppressed.map(j=>({key:junctionKey(j),x:j.x,z:j.z,rad:j.rad,reason:'legacy geometry owns every junction disc intersecting roadSeam'})),
      surface, corridors:corridors(graph,p),seamMaxError:Math.max(...ports.flatMap(p=>p.intervals.map(m=>m.maxError))),
      graphSha256:jsonSha(graph),cellEdgesSha256:jsonSha(cells)}};
  same(JSON.stringify([base.roads,extension.roads,base.deps.MARKS,OSM_SIGNALS,OSM_CROSSINGS]),snapshot,'imported numeric roads/evidence mutated');
  for(const s of [...sources,generator])check(sourceSha(s.file)===s.sha256,`source changed during generation: ${s.file}`);
  for(const r of raw)check(sha(fileBytes(r.file))===r.sha256,`existing content changed during generation: ${r.file}`);
  return JSON.parse(cityxTrafficJSON(data));
}

function validateFinite(value,trail='data') {
  if(typeof value==='number')check(Number.isFinite(value),`nonfinite value at ${trail}`);
  else if(Array.isArray(value))value.forEach((v,i)=>validateFinite(v,`${trail}[${i}]`));
  else if(value&&typeof value==='object')for(const [k,v]of Object.entries(value))validateFinite(v,`${trail}.${k}`);
}
function validateGraph(g,label) {
  check(g&&Array.isArray(g.nodes)&&Array.isArray(g.edges),`${label} missing graph arrays`);same(g.arrayTypes,ARRAY_TYPES,`${label} array type contract`);
  const ids=new Set(),keys=new Set();
  g.nodes.forEach((n,i)=>{
    check(n.id===i&&!ids.has(n.id),`${label} node ID ${i}`);ids.add(n.id);
    check([n.x,n.z,n.y].every(finite)&&Array.isArray(n.out),`${label} node ${i} coordinates/adjacency`);
    check(new Set(n.out).size===n.out.length,`${label} node ${i} duplicate adjacency`);
    for(const ref of n.out) {
      check(Number.isInteger(ref)&&ref>=0&&ref<g.edges.length*2,`${label} adjacency index`);
      const e=g.edges[ref>>1];check((ref&1?e.b:e.a)===i,`${label} adjacency endpoint mismatch`);
    }
  });
  g.edges.forEach((e,i)=>{
    check(e.id===i&&!keys.has(e.key),`${label} edge ID/key ${i}`);keys.add(e.key);
    check(Number.isInteger(e.a)&&e.a>=0&&e.a<g.nodes.length&&Number.isInteger(e.b)&&e.b>=0&&e.b<g.nodes.length&&e.a!==e.b,`${label} edge endpoints ${i}`);
    check(g.nodes[e.a].out.includes(i*2)&&g.nodes[e.b].out.includes(i*2+1),`${label} missing edge adjacency ${i}`);
    const n=e.xs?.length;check(n>=2&&e.zs?.length===n&&e.cum?.length===n&&(e.ys===null||e.ys?.length===n),`${label} polyline arrays ${i}`);
    for(const k of ['xs','zs','cum','ys'])if(e[k])for(const v of e[k])check(finite(v)&&Math.fround(v)===v,`${label} Float32 roundtrip ${i}.${k}`);
    check(e.cum[0]===0&&e.cum.at(-1)===e.L&&e.L>=1,`${label} arclength/length ${i}`);
    for(let k=1;k<n;k++) {
      check(e.cum[k]>e.cum[k-1],`${label} nonmonotone arclength ${i}`);
      const expected=Math.fround(e.cum[k-1]+Math.hypot(e.xs[k]-e.xs[k-1],e.zs[k]-e.zs[k-1]));
      check(expected===e.cum[k],`${label} invalid upstream arclength ${i}:${k}`);
    }
    check([0,1,2].includes(e.oneway)&&[-1,0,1].includes(e.partner),`${label} direction metadata ${i}`);
    if(e.traffic)check(e.oneway===e.traffic.oneway,`${label} one-way evidence ${i}`);
    check(Number.isInteger(e.ri)&&e.ri>=0&&(e.osmId===null||Number.isSafeInteger(e.osmId)),`${label} source identity ${i}`);
    check(e.hw>0&&e.sw>=0&&(e.vehicleLeft===null||e.vehicleLeft>=-e.hw&&e.vehicleLeft<e.hw),`${label} lane widths ${i}`);
    check(Array.isArray(e.sourceInterval)&&e.sourceInterval.length===2&&e.sourceInterval.every(finite),`${label} source arc interval ${i}`);
    check(e.key===`${wayKey(e)}arc:${arcKey(e.sourceInterval[0])}..${arcKey(e.sourceInterval[1])}`,`${label} stable edge key ${i}`);
    check(!Object.hasOwn(e,'name')&&!Object.hasOwn(e,'operator'),`${label} raw textual tags`);
  });
}
function checkPlan(j,allArms,label) {
  const p=j.plan;if(!p)return;
  check(p.C>0&&p.off>=0&&p.off<p.C&&p.amber===3&&p.allRed===2&&p.phases.length>0,`${label} plan numeric policy ${j.key}`);
  for(const [i,ph]of p.phases.entries()) {
    check(ph.g0>=0&&ph.g>0&&ph.g0+ph.g+p.amber+p.allRed<=p.C+1e-7,`${label} phase duration ${j.key}:${i}`);
    check(Array.isArray(ph.arms)&&ph.arms.every(id=>Number.isInteger(id)&&allArms.has(id)),`${label} phase arm reference ${j.key}:${i}`);
  }
  for(const a of j.arms)check(Number.isInteger(a.ph)&&a.ph>=0&&a.ph<p.phases.length,`${label} arm phase ${a.id}`);
  check(p.walk.length===p.phases.length&&p.walk.every(w=>w.length===2&&w.every(v=>v>=0&&v<=p.C)),`${label} walk windows`);
}
function checkJunctions(junctions,label) {
  const keys=new Set(),arms=new Set();
  for(const j of junctions) {
    check(j.key===junctionKey(j)&&!keys.has(j.key),`${label} stable junction key`);keys.add(j.key);
    check([j.x,j.z,j.h,j.rad].every(finite)&&j.rad>=0,`${label} geometry`);
    for(const a of j.arms) {
      check(Number.isInteger(a.id)&&!arms.has(a.id),`${label} arm ID ${a.id}`);arms.add(a.id);
      check([a.dx,a.dz,a.ox,a.oz,a.setback,a.trim,a.hw,a.sw].every(finite),`${label} arm geometry ${a.id}`);
      check(Math.abs(Math.hypot(a.dx,a.dz)-1)<1e-5&&a.hw>0&&a.sw>=0,`${label} arm tangent/width ${a.id}`);
    }
  }
  for(const j of junctions)checkPlan(j,arms,label);
}
function validateCorridors(data) {
  check(data.audit.corridors.length>=3,'missing bidirectional corridor audit');
  const g=data.graph,p=data.parameters;
  for(const c of data.audit.corridors)for(const [i,route]of [c.outbound,c.inbound].entries()) {
    check(route.length>0,`empty corridor ${c.key}`);
    let last=null,previous=null;
    for(const ref of route) {
      check(Number.isInteger(ref)&&ref>=0&&ref<g.edges.length*2,`corridor ref ${c.key}`);
      const e=g.edges[ref>>1],dir=ref&1;check(legal(e,dir),`corridor illegal direction ${c.key}`);
      if(previous!==null)check(routeTurnAllowed(g,previous,ref),`corridor forbidden turn ${c.key}`);previous=ref;
      const start=dir?e.b:e.a,end=dir?e.a:e.b;check(last===null||last===start,`disconnected corridor ${c.key}`);last=end;
    }
    const first=g.edges[route[0]>>1],fd=route[0]&1,e=g.edges[route.at(-1)>>1],dir=route.at(-1)&1;
    const a=position(first,fd,0),b=position(e,dir,e.L),r0=Math.hypot(a[0],a[2]),r1=Math.hypot(b[0],b[2]);
    check(i===0?r0<1600&&r1>p.roadSeam:r1<1600&&r0>p.roadSeam,`corridor does not traverse seam ${c.key}`);
  }
}
export function validateCityxTraffic(data) {
  check(data&&data.schema===CITYX_TRAFFIC_SCHEMA,'schema hp.cityx.traffic/1 required');
  for(const k of ['provenance','parameters','core','graph','junctions','signals','crossings','seamPorts','cellEdges','audit'])check(data[k]&&typeof data[k]==='object',`required field ${k}`);
  validateFinite(data);
  check(JSON.stringify(data)===cityxTrafficJSON(data),'noncanonical float serialization');
  const manifest=JSON.parse(fileBytes('content/cityx/manifest.json')),p=data.parameters;
  same(p,parameters(manifest),'graph/ownership parameter drift');
  const prov=data.provenance;
  same(prov.sources,SOURCE_FILES.map(file=>({file,encoding:'UTF-8; CRLF and CR normalized to LF',sha256:sourceSha(file)})),'source hash mismatch');
  same(prov.generator,{file:'tools/gen_cityx_traffic.mjs',encoding:'UTF-8 LF',sha256:sourceSha('tools/gen_cityx_traffic.mjs')},'generator source hash mismatch');
  same(prov.schema,{id:CITYX_TRAFFIC_SCHEMA,document:'E5a-in/SCHEMA.md',sha256:SCHEMA_SHA},'schema hash mismatch');
  check(prov.parametersSha256===jsonSha(p),'parameters hash mismatch');
  same(prov.rawInputs,rawInputs(manifest),'manifest/cell/license bytes changed');
  check(prov.license==='ODbL 1.0'&&prov.attribution==='OpenStreetMap contributors; https://www.openstreetmap.org/copyright'&&prov.licenseReference==='content/cityx/LICENSE.txt','ODbL attribution required');
  validateGraph(data.core.graph,'core');validateGraph(data.graph,'extension');
  const core=data.core;
  check(core.arraysSha256===arrayBytesSha(core.graph),'core Float32 byte digest mismatch');
  check(core.semanticSha256===jsonSha({graph:core.graph,junctions:core.junctions,controls:core.controls,parameters:core.parameters}),'semantic core digest mismatch');
  check(data.audit.graphSha256===jsonSha(data.graph),'extension graph digest mismatch');
  checkJunctions(core.junctions,'core');checkJunctions(data.junctions,'extension');
  const expectedPorts=seamPorts(core.graph,data.graph,p);
  same(data.seamPorts,expectedPorts,'seam ports incomplete, ambiguous, or geometrically displaced');
  check(data.seamPorts.length>=100&&new Set(data.seamPorts.map(p=>p.coreEdge)).size>=80,'insufficient seam evidence');
  const expectedTails=tailBeyondSeam(core.graph,data.graph,expectedPorts,p);
  same(data.audit.tailBeyondSeam,expectedTails,'tailBeyondSeam missing, unkeyed, unsorted, or incorrect measurement');
  const tailCount=expectedPorts.filter(port=>beyondSeamRanges(core.graph.edges[port.coreEdge],port.dir,p).length).length;
  check(data.audit.counts.tailBeyondSeam===tailCount&&expectedTails.length===tailCount,'tailBeyondSeam count must account for every eligible port with an outer tail');
  check(data.audit.counts.seamPorts===expectedPorts.length&&data.audit.counts.seamEdges===new Set(expectedPorts.map(q=>q.coreEdge)).size,'seam port audit counts');
  check(data.audit.seamMaxError===wireNumber(Math.max(...expectedPorts.flatMap(q=>q.intervals.map(m=>m.maxError)))),'seam maximum audit');
  same(data.cellEdges,cellIndex(data.graph,p),'cell intervals do not cover full edge arclength');
  check(data.audit.cellEdgesSha256===jsonSha(data.cellEdges),'cell index hash mismatch');
  same(data.signals.evidence,matchSignals(data.junctions,p),'OSM signal authorization/nearest-junction evidence mismatch');
  const authorized=new Map();for(const s of data.signals.evidence)if(s.disposition==='matched') {
    if(!authorized.has(s.junction))authorized.set(s.junction,[]);authorized.get(s.junction).push(s.id);
  }
  for(const j of data.junctions)if(j.region!=='core') {
    check(j.signal===authorized.has(j.key),`unauthorized CITYX signal ${j.key}`);
    if(j.plan)check(j.authorization.length>0&&j.authorization.every(id=>data.signals.evidence.some(s=>s.id===id&&s.disposition==='matched'&&j.compound.includes(s.junction))),`unauthorized compound plan ${j.key}`);
    for(const a of j.arms)if(j.plan) {
      check(a.ri>=0&&[-1,1].includes(a.dir)&&!['ambiguous','unmatched'].includes(a.association.disposition),`unresolved signal arm ${a.id}`);
      const road=data.graph.edges.find(e=>e.ri===a.ri),one=road?.traffic?.oneway??0;
      if(!a.compoundInternal)check(a.inbound===(!one||one===(a.dir>0?2:1)),`illegal inbound arm ${a.id}`);
    }
  }
  const original=roadDeps(true),projected=structuredClone(data.junctions);
  const armAudit=associateArms(projected.filter(j=>j.region!=='core'),original.roads,original.deps);
  same(data.audit.armAssociations,armAudit,'source arm association audit');
  same(data.audit.unresolvedArms,unresolvedArms(projected),'unresolvedArm missing, unkeyed, unsorted, or incorrect source/coordinate/reason');
  check(data.audit.counts.unresolvedArms===data.audit.unresolvedArms.length,'unresolvedArm count');
  for(let n=0;n<projected.length;n++)if(projected[n].region!=='core')projected[n].arms.forEach((a,i)=>{
    const stored=data.junctions[n].arms[i];same([stored.ri,stored.dir,stored.association],[a.ri,a.dir,a.association],`signal/source arm projection mismatch ${a.id}`);
  });
  planExtension(projected,original.roads,data.signals.evidence);
  projected.forEach((j,i)=>{if(j.region!=='core'){
    const q=data.junctions[i];same(q.plan,j.plan,`signal plan differs from buildSignalPlans ${j.key}`);
    same(q.authorization,j.authorization,`compound OSM authorization ${j.key}`);
    same(q.arms.map(a=>[a.inbound,a.ph,a.lanesIn,a.compoundInternal]),j.arms.map(a=>[a.inbound,a.ph,a.lanesIn,a.compoundInternal]),`signal inbound/phase metadata ${j.key}`);
  }});
  same(data.crossings,matchCrossings(data.graph,p),'crossing source/geometry evidence mismatch');
  const expectedCrossings=OSM_CROSSINGS.filter(q=>inArea(...q,p)).length;
  check(data.crossings.length===expectedCrossings&&expectedCrossings>=100,'crossing evidence coverage');
  check(authorized.size>=3&&data.signals.evidence.filter(s=>s.scope==='cityx').length>=20,'insufficient real OSM signals');
  const jkeys=new Map(data.junctions.map(j=>[j.key,j]));
  for(const r of data.signals.renderers) {
    const j=jkeys.get(r.junction),e=data.graph.edges[r.edge];
    check(j&&j.authorization.length&&e&&r.ref===r.edge*2+r.dir&&legal(e,r.dir),'renderer authorization/index');
    check(r.phase>=0&&r.phase<j.plan.phases.length,'renderer phase');
    check(r.s>=0&&r.s<=e.L&&dist3([r.x,r.y,r.z],position(e,r.dir,r.s))<1e-7,'renderer/control geometry mismatch');
  }
  same(data.signals.renderers,renderRecords(typedGraph(data.graph),data.junctions),'renderer controls differ from final control geometry');
  check(data.signals.renderers.length>=3,'no traversable CITYX signal approaches');
  same(data.audit.unmatchedSignals,data.signals.evidence.filter(s=>s.scope==='cityx'&&s.disposition==='unmatched'),'unmatched signal audit');
  same(data.audit.unresolvedCrossings,data.crossings.filter(c=>c.disposition!=='matched'),'unresolved crossing audit');
  same(data.audit.terminals,data.seamPorts.filter(p=>p.continuation.disposition==='terminal').map(p=>({key:p.key,...p.continuation})),'terminal evidence audit');
  // Re-read the actual legacy triangles and cells. An unmatched probe is valid
  // evidence, but deleting it or inventing a surface hit is not.
  const base=roadDeps(),trafficRoads=deckRoads(base.roads,BRIDGE_WAYS,{roadTop:p.roadTop});
  const net=buildRoadNet(base.roads,{...cloneDeps(base.deps),trafficRoads});
  same(data.audit.surface,surfaceAudit(net,data.junctions,manifest),'unmatchedSurfaceProbe or existing surface evidence mismatch');
  check(data.audit.counts.unmatchedSurfaceProbes===data.audit.surface.unmatched.length,'unmatchedSurfaceProbe count');
  validateCorridors(data);
  const json=JSON.stringify(data);
  check(!/"(?:name|operator|brand|timestamp|ms|rss|elapsed)"\s*:/.test(json),'raw source names or machine/clock field in artifact');
  check(!/\/work\/|\/home\/|[A-Z]:\\/.test(json),'machine path in artifact');
  return data;
}

export async function generateCityxTraffic({out}={}) {
  check(typeof out==='string'&&out.length>0,'explicit --out <file> required');
  const destination=path.resolve(out),relative=path.relative(ROOT,destination);
  check(relative==='content/cityx/traffic.json.gz'||relative.startsWith('..'+path.sep),'scratch output must be outside the repository');
  const data=await buildData();validateCityxTraffic(data);
  const raw=Buffer.from(JSON.stringify(data)+'\n'),compressed=gzipSync(raw,{level:9,mtime:0});
  // zlib uses a fixed zero MTIME; explicitly pin OS to the portable unknown code.
  compressed[9]=255;
  fs.mkdirSync(path.dirname(destination),{recursive:true});fs.writeFileSync(destination,compressed);
  const audit={...data.audit,compressedBytes:compressed.length,inflatedBytes:raw.length,sha256:sha(compressed),inflatedSha256:sha(raw),
    coreSemanticSha256:data.core.semanticSha256,sourceHashes:data.provenance.sources,generatorSha256:data.provenance.generator.sha256,
    peakRssKiB:process.resourceUsage().maxRSS};
  return audit;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href) {
  try {
    const args=process.argv.slice(2);check(args.length===2&&args[0]==='--out'&&args[1],'usage: node tools/gen_cityx_traffic.mjs --out <file>');
    const audit=await generateCityxTraffic({out:args[1]});console.log(JSON.stringify(audit,null,2));
  } catch(error) { console.error(error.stack??String(error));process.exitCode=1; }
}
