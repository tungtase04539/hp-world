// Independent read-only geometry; never consumes the production conflict budget.
import fs from 'node:fs';
import zlib from 'node:zlib';
import {lanePoint,laneTurnPoint} from '../../../js/traffic_path.js';
import {edgePoint} from '../../../js/roadgraph.js';
import {insideBox,boxDistance} from '../../../js/traffic_boxes.js';
export function areas(file='/work/evidence/base-repro/matrix-15/t3-s3.json.gz') {
 const raw=JSON.parse(zlib.gunzipSync(fs.readFileSync(file)));
 return raw.results.map((r,index)=>({index,center:r.center,radius:r.junctionDetail.radius}));
}
export const armRecord=a=>a&&({O:a.O,d:a.d,hw:a.hw,trim:a.spec?.trim??a.trim??a.s,source:a.source&&[a.source.x,a.source.z]});
export function physicalArm(j,e,dir){
 const p={};edgePoint(e,dir,0,p);
 const options=j.arms.filter(a=>p.tx*a.d[0]+p.tz*a.d[1]>.85).map(a=>{
  const dx=p.x-a.O[0],dz=p.z-a.O[1],source=a.source||(j.members||[j]).find(m=>(m.arms||[]).includes(a))||(j.members||[j]).find(m=>Math.hypot(m.x-a.O[0],m.z-a.O[1])<.1);
  return {a,heading:p.tx*a.d[0]+p.tz*a.d[1],distance:Math.hypot(dx,dz),lateral:Math.abs(dx*a.d[1]-dz*a.d[0]),contains:source?insideBox(source,p.x,p.z,2):Math.hypot(dx,dz)<.1};
 }).filter(v=>v.contains&&v.lateral<=(v.a.hw??e.hw)+1).sort((a,b)=>a.distance-b.distance||b.heading-a.heading||a.lateral-b.lateral);
 if(!options.length)return {arm:null,reason:'no containing origin',options};
 const ties=options.filter(v=>Math.abs(v.distance-options[0].distance)<1e-6&&Math.abs(v.lateral-options[0].lateral)<1e-6&&Math.abs(v.heading-options[0].heading)<1e-6);
 const key=a=>JSON.stringify(armRecord(a));
 const ambiguous=new Set(ties.map(v=>key(v.a))).size>1;
 return {arm:ambiguous?null:options[0].a,ambiguous,ties,options};
}
export function startBox(jc,e,dir){const p={};edgePoint(e,dir,0,p);let best=null,d=Infinity;for(const j of jc.state.keys()){const v=boxDistance(j,p.x,p.z);if(insideBox(j,p.x,p.z,2)&&v<d){best=j;d=v;}}return best;}
export function armSegment(arm){
 if(!arm)return null;
 const trim=arm.spec?.trim??arm.trim??arm.s??8,at=trim+2.3,hw=(arm.hw??4)+.8;
 const x=arm.O[0]+arm.d[0]*at,z=arm.O[1]+arm.d[1]*at;
 return [{x:x-arm.d[1]*hw,z:z+arm.d[0]*hw},{x:x+arm.d[1]*hw,z:z-arm.d[0]*hw}];
}
export function walkerSegment(w,arm,G){
 if(w.crossing){const p={},q={};lanePoint(G.edges[w.e],w.dir,w.s,w.crossing.start,p);lanePoint(G.edges[w.e],w.dir,w.s,w.crossing.end,q);return [p,q];}
 if(w.mouthCross){
  const cr=w.mouthCross,e=G.edges[cr.e],dir=w.e===cr.e?w.dir:(w.prev?.dir??w.dir),p={},q={};
  lanePoint(e,dir,Math.max(0,e.L-cr.margin),w.e===cr.e?w.latCur:(w.prevLat??w.latCur),p);
  const next=w.e===cr.e?w.next:{e:w.e,dir:w.dir};
  if(next&&G.edges[next.e]){lanePoint(G.edges[next.e],next.dir,cr.margin,w.latCur,q);return [p,q];}
 }
 return armSegment(arm);
}
// Resolve the crossing a waiting walker is actually about to request. A mouth
// registration may carry the wrong array-first arm on base, so do not use that
// value as the diagnostic ground truth.
export function requestedCrossing(w,c,arm,G,jc){
 const e=G.edges[w.e],p={},q={};
 if(!w.crossing&&w.next?.cos>.7){
  edgePoint(e,w.dir,e.L,p);const node=G.nodes[w.dir?e.a:e.b];let margin=0;
  for(const ref of node.out){const branch=G.edges[ref>>1];if(branch===e||(ref>>1)===w.next.e)continue;
   edgePoint(branch,ref&1,0,q);const cross=p.tx*q.tz-p.tz*q.tx,dot=p.tx*q.tx+p.tz*q.tz;
   if(cross*w.side>.5)margin=Math.max(margin,branch.hw+1,w.rb+1,(branch.hw+1.2-dot*w.latCur*Math.sign(cross))/Math.abs(cross));
  }
  if(margin&&c.j.members?.length>1)margin=Math.max(margin,e.L-c.stop);
  if(margin&&w.s>=e.L-margin-.2){
   lanePoint(e,w.dir,Math.max(0,e.L-margin),w.latCur,p);
   lanePoint(G.edges[w.next.e],w.next.dir,margin,w.latCur,q);return [{...p},{...q}];
  }
 }
 if(c.a.spec?.zebra){lanePoint(e,w.dir,c.stop+2.6,w.latCur,p);lanePoint(e,w.dir,c.stop+2.6,-w.latCur,q);return [p,q];}
 return armSegment(arm);
}
export function remainingTime(w,G){if(w.crossing)return Math.max(0,(1-w.crossing.t)*w.crossing.duration);if(w.mouthCross){const c=w.mouthCross;return Math.max(0,(w.e===c.e?G.edges[w.e].L-w.s+c.margin:c.margin-w.s)/(w.walkV||1));}return Infinity;}
function pointDistance(p,a,b){const dx=b.x-a.x,dz=b.z-a.z,u=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz||1)));return Math.hypot(p.x-a.x-u*dx,p.z-a.z-u*dz);}
export function segmentDistance(a,b,c,d){const ux=b.x-a.x,uz=b.z-a.z,vx=d.x-c.x,vz=d.z-c.z,det=ux*vz-uz*vx;if(Math.abs(det)>1e-10){const dx=c.x-a.x,dz=c.z-a.z,t=(dx*vz-dz*vx)/det,u=(dx*uz-dz*ux)/det;if(t>=0&&t<=1&&u>=0&&u<=1)return 0;}return Math.min(pointDistance(a,c,d),pointDistance(b,c,d),pointDistance(c,a,b),pointDistance(d,a,b));}
export function makeGeometry(G,jc){
 const cache=new WeakMap();
 function path(m){
  const old=cache.get(m);if(old&&old.profile===m.profile&&old.entryLat===m.entryLat&&old.approach===m.approach&&old.next===m.next)return old.points;
  if(!m.profile?.length||!jc.controls.has(m.approach))return [];
  const legs=[{ref:m.approach,lat:m.entryLat},...m.profile],points=[],c=jc.controls.get(m.approach);let offset=-c.stop;
  for(let i=0;i<legs.length;i++){
   const l=legs[i],e=G.edges[l.ref>>1],prev=legs[i-1],next=legs[i+1];
   const start=i===0?Math.max(0,c.stop-8):0,end=e.L;
   for(let s=start;s<end+.499;s+=.5){const at=Math.min(s,end),p={};
    if(next&&at>e.L-next.radius)laneTurnPoint(e,l.ref&1,G.edges[next.ref>>1],next.ref&1,at-e.L,next.radius,l.lat,next.lat,p);
    else if(prev&&at<l.radius)laneTurnPoint(G.edges[prev.ref>>1],prev.ref&1,e,l.ref&1,at,l.radius,prev.lat,l.lat,p);
    else lanePoint(e,l.ref&1,at,l.lat,p);
    points.push({...p,pos:offset+at,link:i-1});
   }offset+=e.L;
  }
  cache.set(m,{profile:m.profile,entryLat:m.entryLat,approach:m.approach,next:m.next,points});return points;
 }
 function position(a,m){const ref=a.e*2+a.dir,c=jc.controls.get(m.approach);let off=-(c?.stop??0);for(const l of [{ref:m.approach},...(m.chain||[])]){if(l.ref===ref)return off+a.s;off+=G.edges[l.ref>>1].L;}return null;}
 function hits(a,m,segment){
  if(!segment)return {unknown:true,hits:[]};const pos=position(a,m);if(pos==null)return {unknown:true,hits:[]};
  const pts=path(m),half=m.halfLength??(a.type==='car'?2.9:1.05),width=(m.halfWidth??(a.type==='car'?1:.48))+.3,hits=[];
  for(let i=1;i<pts.length;i++){const p=pts[i-1],q=pts[i];if(q.pos<pos-half-.3)continue;if(segmentDistance(p,q,...segment)<=width)hits.push({pos:p.pos,link:q.link,distance:Math.max(0,p.pos-pos-half)});}
  return {unknown:false,hits};
 }
 return {path,position,hits};
}
