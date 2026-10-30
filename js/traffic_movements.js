import {vehicleLeft,vehicleWidth} from './traffic_lanes.js';
import { edgePoint } from './roadgraph.js';
import { laneTurnPoint as defaultTurnPoint, laneTurnMode, lanePoint as defaultLanePoint } from './traffic_path.js';
import { directionAllowed } from './traffic_rules.js';
import { insideBox } from './traffic_boxes.js';
import { NumericLRU, numericKey, sameSignature } from './traffic_cache.js';

export function createMovementConflicts(graph,controls,geometry={}) {
  const laneTurnPoint=geometry.laneTurnPoint||defaultTurnPoint,lanePoint=geometry.lanePoint||defaultLanePoint;
  const paths=new Map(),pairs=new Map(),p={};
  const count=(e,dir)=>Math.max(1,Math.min(6,(dir?e.traffic?.backward:e.traffic?.forward)||(e.oneway?e.traffic?.lanes:Math.floor((e.traffic?.lanes||2)/2))||1));
  const lat=(e,dir,lane)=>vehicleLeft(e)+(lane+.5)*vehicleWidth(e)/count(e,dir);
  const key=m=>m.approach+':'+(m.chain?.map(v=>v.ref).join(',')||m.next);
  function path(m) {
    const k=key(m);if(paths.has(k))return paths.get(k);
    const e=graph.edges[m.e],en=graph.edges[m.nextE],c=controls.get(m.approach),out=[];
    if(!en||!c){paths.set(k,out);return out;}
    // Sweep every legal lane rather than inflating the whole one-way carriageway.
    for(let li=0;li<count(e,m.dir);li++)for(let lo=0;lo<count(en,m.nextDir);lo++){
      const segments=[],r=Math.max(1.5,Math.min(6,e.L*.4,en.L*.4));
      const start=Math.min(c.stop,e.L-r),finish=Math.min(en.L,c.j.rad+3);
      let last=null;
      for(let s=start;s<=e.L+finish+.74;s+=.75){
        const at=Math.min(s,e.L+finish),u=at-e.L;
        if(Math.abs(u)<=r)laneTurnPoint(e,m.dir,en,m.nextDir,u,r,lat(e,m.dir,li),lat(en,m.nextDir,lo),p);
        else {const ee=u<0?e:en,d=u<0?m.dir:m.nextDir;lanePoint(ee,d,u<0?at:u,u<0?lat(e,m.dir,li):lat(en,m.nextDir,lo),p);}
        const pt={x:p.x,z:p.z,pos:at-c.stop};if(last)segments.push([last,pt]);last=pt;
      }
      // Continue only along the route committed at admission. Lane-count changes
      // retain the chosen slot; other possible exits do not occupy this path.
      let base=e.L-c.stop+en.L;
      for(let i=1;i<(m.chain?.length||0);i++){
        const prev=m.chain[i-1],cur=m.chain[i],pe=graph.edges[prev.ref>>1],ne=graph.edges[cur.ref>>1],nd=cur.ref&1;
        const pl=Math.min(lo,count(pe,prev.ref&1)-1),nl=Math.min(lo,count(ne,nd)-1),r=Math.max(1.5,Math.min(6,pe.L*.4,ne.L*.4));
        let last=null;
        for(let u=-r;u<=Math.min(ne.L,c.j.rad+3)+.74;u+=.75){
          const at=Math.min(u,Math.min(ne.L,c.j.rad+3));
          if(at<=r)laneTurnPoint(pe,prev.ref&1,ne,nd,at,r,lat(pe,prev.ref&1,pl),lat(ne,nd,nl),p);
          else lanePoint(ne,nd,at,lat(ne,nd,nl),p);
          const pt={x:p.x,z:p.z,pos:base+at};if(last)segments.push([last,pt]);last=pt;
        }
        base+=ne.L;
      }
      out.push({entryLane:li,exitLane:lo,segments});
    }
    paths.set(k,out);return out;
  }
  function close(A,B,margin=2) {
    const [a,b]=A,[c,d]=B,ux=b.x-a.x,uz=b.z-a.z,vx=d.x-c.x,vz=d.z-c.z,dx=c.x-a.x,dz=c.z-a.z;
    const det=ux*vz-uz*vx;
    if(Math.abs(det)>1e-8){const t=(dx*vz-dz*vx)/det,u=(dx*uz-dz*ux)/det;if(t>=0&&t<=1&&u>=0&&u<=1)return true;}
    const ds=(x,z,p,q)=>{const vx=q.x-p.x,vz=q.z-p.z,t=Math.max(0,Math.min(1,((x-p.x)*vx+(z-p.z)*vz)/(vx*vx+vz*vz||1)));return (x-p.x-t*vx)**2+(z-p.z-t*vz)**2;};
    return Math.min(ds(a.x,a.z,c,d),ds(b.x,b.z,c,d),ds(c.x,c.z,a,b),ds(d.x,d.z,a,b))<margin*margin;
  }
  function selected(pair,a,b){
    if(!pair)return null;
    if(a.entryLane==null||b.entryLane==null)return pair.hit;
    return pair.slots.get((a.entryLane*8+a.exitLane)*64+b.entryLane*8+b.exitLane)??null;
  }
  const swept=new NumericLRU(512,4*1048576),bodyPairs=new NumericLRU(2048,3*1048576);
  let sweepCache=new WeakMap(),sweepId=0,workLeft=Infinity,frame=0;
  const jobs=new Map(),PAIR_WORK=16000;
  const memo={swept,bodyPairs,sweepN:0,bodyN:0,sweepMs:0,bodyMs:0,frameBodyMs:0,
    get queued(){return jobs.size;},get bytes(){return swept.bytes+bodyPairs.bytes;}};
  const modeId=mode=>mode==='uturn'?1:mode==='quadratic'?2:mode==='cubic'?3:0;
  function sweep(m,exact=false){
    const cached=!exact&&m.profile&&sweepCache.get(m);
    if(cached&&cached.profile===m.profile&&cached.entryLat===m.entryLat&&cached.approach===m.approach&&cached.next===m.next)return cached.sweep;
    const remember=result=>{if(!exact&&m.profile)sweepCache.set(m,{profile:m.profile,entryLat:m.entryLat,approach:m.approach,next:m.next,sweep:result});return result;};
    // Admission uses the actual committed lateral offset. Binning the
    // control point moves shallow curves by metres and leaves the body guard
    // to repair geometry that should have been exact.
    const entry=m.entryLat;
    const e=graph.edges[m.approach>>1],en=graph.edges[m.next>>1],c=controls.get(m.approach);
    let fallback=m.profile;
    if(!fallback&&m.chain?.length){
      fallback=[];let pe=e,pd=m.approach&1,pl=m.entryLane??0,lat=m.entryLat;
      const half=m.type==='car'?1.05:.5;
      for(let i=0;i<m.chain.length;i++){
        const link=m.chain[i],ne=graph.edges[link.ref>>1],nd=link.ref&1,pw=vehicleWidth(pe)/count(pe,pd),nw=vehicleWidth(ne)/count(ne,nd),left=vehicleLeft(ne)+link.lane*nw;
        const nextLat=i===0?m.exitLat:Math.max(left+half+.15,Math.min(left+nw-half-.15,left+.5*nw+(lat-vehicleLeft(pe)-(pl+.5)*pw)*nw/pw));
        const radius=i===0?m.radius??Math.max(1.5,Math.min(6,pe.L*.4,ne.L*.4)):Math.max(1.5,Math.min(Math.max(6,Math.abs(lat)+4,Math.abs(nextLat)+4),pe.L*.4,ne.L*.4));
        fallback.push({ref:link.ref,lat:nextLat,radius});pe=ne;pd=nd;pl=link.lane;lat=nextLat;
      }
    }
    const profile=(fallback||[{ref:m.next,lat:m.exitLat,radius:m.radius??Math.max(1.5,Math.min(6,e.L*.4,en.L*.4))}]).map(v=>({...v}));
    let prev=e,prevDir=m.approach&1,prevLat=m.entryLat;
    const raw=fallback||[{ref:m.next,lat:m.exitLat,radius:m.radius??Math.max(1.5,Math.min(6,e.L*.4,en.L*.4))}];
    for(let i=0;i<profile.length;i++){
      const v=raw[i],ne=graph.edges[v.ref>>1];
      profile[i].mode=laneTurnMode(prev,prevDir,ne,v.ref&1,v.radius,prevLat,v.lat);
      prev=ne;prevDir=v.ref&1;prevLat=v.lat;
    }
    const signature=new Float64Array(3+profile.length*4);signature.set([m.approach,c.stop,entry]);
    for(let i=0;i<profile.length;i++){const v=profile[i];signature.set([v.ref,v.lat,v.radius,modeId(v.mode)],3+i*4);}
    const k=numericKey(signature),cachedSweep=swept.get(k);
    if(cachedSweep&&sameSignature(cachedSweep.signature,signature))return remember(cachedSweep);
    const started=performance.now();
    const legs=[{ref:m.approach,lat:entry},...profile],rows=[];
    const start=Math.min(c.stop-8,e.L-profile[0].radius),finish=Math.min(graph.edges[profile.at(-1).ref>>1].L,profile.at(-1).radius+8);
    let base=-c.stop,distance=0,lastX,lastZ;
    for(let i=0;i<legs.length;i++){
      const leg=legs[i],ee=graph.edges[leg.ref>>1],dir=leg.ref&1,prev=legs[i-1],next=legs[i+1];
      const stop=i===legs.length-1?finish:ee.L;
      for(let s=i===0?start:0;s<stop+.49;s+=.5){
        const at=Math.min(s,stop);
        if(next&&at>ee.L-next.radius)laneTurnPoint(ee,dir,graph.edges[next.ref>>1],next.ref&1,at-ee.L,next.radius,leg.lat,next.lat,p,next.mode);
        else if(prev&&at<leg.radius)laneTurnPoint(graph.edges[prev.ref>>1],prev.ref&1,ee,dir,at,leg.radius,prev.lat,leg.lat,p,leg.mode);
        else lanePoint(ee,dir,at,leg.lat,p);
        if(lastX!==undefined)distance+=Math.hypot(p.x-lastX,p.z-lastZ);
        rows.push(p.x,p.z,base+at,distance);lastX=p.x;lastZ=p.z;
      }
      base+=ee.L;
    }
    const n=rows.length/4,data=new Float64Array(n*6);for(let i=0;i<n;i++){
      data[i*6]=rows[i*4];data[i*6+1]=rows[i*4+1];data[i*6+2]=rows[i*4+2];data[i*6+3]=rows[i*4+3];
      const a=Math.max(0,i-1)*4,b=Math.min(n-1,i+1)*4,dx=rows[b]-rows[a],dz=rows[b+1]-rows[a+1],len=Math.hypot(dx,dz)||1;
      data[i*6+4]=dx/len;data[i*6+5]=dz/len;
    }
    let minX=Infinity,minZ=Infinity,maxX=-Infinity,maxZ=-Infinity;
    for(let i=0;i<n;i++){minX=Math.min(minX,data[i*6]);minZ=Math.min(minZ,data[i*6+1]);maxX=Math.max(maxX,data[i*6]);maxZ=Math.max(maxZ,data[i*6+1]);}
    const cell=Math.max(4,Math.sqrt((maxX-minX+4)*(maxZ-minZ+4)/4096)),cols=Math.floor((maxX-minX)/cell)+1,rowsN=Math.floor((maxZ-minZ)/cell)+1;
    const heads=new Int32Array(cols*rowsN),links=new Int32Array(n);heads.fill(-1);
    for(let i=0;i<n;i++){const bin=Math.floor((data[i*6]-minX)/cell)+cols*Math.floor((data[i*6+1]-minZ)/cell);links[i]=heads[bin];heads[bin]=i;}
    const grid={minX,minZ,maxX,maxZ,cell,cols,rows:rowsN,heads,links};
    const result={key:k,id:++sweepId,signature,data,grid,n,distance,end:finish,junction:c.j,bytes:data.byteLength+signature.byteLength+heads.byteLength+links.byteLength,
      // Compatibility view for geometry probes. Runtime uses only typed data.
      get points(){const points=[];for(let i=0;i<n;i++)points.push({x:data[i*6],z:data[i*6+1],pos:data[i*6+2],distance:data[i*6+3]});return points;}};
    swept.set(k,result);const elapsed=performance.now()-started;memo.sweepN++;memo.sweepMs+=elapsed;memo.frameBodyMs+=elapsed;return remember(result);
  }
  function bodyHit(a,b,A,B){
    const al=(a.halfLength??(a.type==='car'?2.9:1.05))+.25,bl=(b.halfLength??(b.type==='car'?2.9:1.05))+.25;
    const aw=(a.halfWidth??(a.type==='car'?1:.48))+.2,bw=(b.halfWidth??(b.type==='car'?1:.48))+.2;
    const signature=new Float64Array([A.id,B.id,al,bl,aw,bw]),key=numericKey(signature);
    let result=bodyPairs.get(key);if(result&&sameSignature(result.signature,signature))return result;
    let job=jobs.get(key);if(job&&!sameSignature(job.signature,signature)){jobs.delete(key);job=null;}
    if(!job){
      const front=new Uint32Array(A.n);front.fill(0xffffffff);
      job={key,signature,A,B,al,bl,aw,bw,front,i:0,j:0,candidates:new Uint32Array(B.n),count:-1,pA:-Infinity,pB:-Infinity,
        pending:{hit:{pA:Infinity,pB:Infinity,reason:'geometry pending'},pending:true,front}};
      jobs.set(key,job);memo.bodyN++;
      // Queue retention is bounded independently of completed cache entries.
      while(jobs.size>256)jobs.delete(jobs.keys().next().value);
    }
    runJob(job);
    return bodyPairs.get(key)||job.pending;
  }
  function runJob(job){
    if(workLeft<=0)return;const started=performance.now(),{A,B,al,bl,aw,bw,front}=job,ad=A.data,bd=B.data,broad=al+bl+aw+bw;
    while(job.i<A.n&&workLeft>0){
      const i=job.i,ia=i*6;
      if(job.count<0){
        const g=B.grid,x=ad[ia],z=ad[ia+1],x0=Math.max(0,Math.floor((x-broad-g.minX)/g.cell)),x1=Math.min(g.cols-1,Math.floor((x+broad-g.minX)/g.cell));
        const z0=Math.max(0,Math.floor((z-broad-g.minZ)/g.cell)),z1=Math.min(g.rows-1,Math.floor((z+broad-g.minZ)/g.cell));
        job.count=0;job.j=0;
        for(let bz=z0;bz<=z1;bz++)for(let bx=x0;bx<=x1;bx++)for(let k=g.heads[bx+bz*g.cols];k>=0;k=g.links[k])job.candidates[job.count++]=k;
        if(!job.count){job.i++;job.count=-1;workLeft--;continue;}
      }
      const j=job.candidates[job.j],jb=j*6,dx=bd[jb]-ad[ia],dz=bd[jb+1]-ad[ia+1];
      workLeft--;
      if(Math.abs(dx)<=broad&&Math.abs(dz)<=broad){
        const ax=ad[ia+4],az=ad[ia+5],bx=bd[jb+4],bz=bd[jb+5],parallel=Math.abs(ax*bx+az*bz),cross=Math.abs(ax*bz-az*bx);
        if(Math.abs(dx*ax+dz*az)<al+bl*parallel+bw*cross&&Math.abs(-dx*az+dz*ax)<aw+bl*cross+bw*parallel&&Math.abs(dx*bx+dz*bz)<bl+al*parallel+aw*cross&&Math.abs(-dx*bz+dz*bx)<bw+al*cross+aw*parallel){
          job.pA=Math.max(job.pA,ad[ia+2]);job.pB=Math.max(job.pB,bd[jb+2]);front[i]=Math.min(front[i],j);
        }
      }
      if(++job.j>=job.count){job.count=-1;job.i++;}
    }
    if(job.i===A.n){
      for(let i=front.length-2;i>=0;i--)front[i]=Math.min(front[i],front[i+1]);
      bodyPairs.set(job.key,{signature:job.signature,hit:Number.isFinite(job.pA)?{pA:job.pA,pB:job.pB,body:true,reason:'swept bodies'}:null,front,
        aJ:A.junction,bJ:B.junction,bytes:front.byteLength+job.signature.byteLength});jobs.delete(job.key);
    }
    const elapsed=performance.now()-started;memo.bodyMs+=elapsed;memo.frameBodyMs+=elapsed;
  }
  function clearCaches(){swept.clear();bodyPairs.clear();jobs.clear();sweepCache=new WeakMap();}
  function beginFrame(px,pz){
    workLeft=PAIR_WORK;memo.frameBodyMs=0;frame++;
    if(frame%20===1){
      const far=j=>j&&((j.x-px)**2+(j.z-pz)**2)>500**2;
      for(const [key,value] of swept)if(far(value.junction))swept.delete(key);
      for(const [key,value] of bodyPairs)if(far(value.aJ)||far(value.bJ))bodyPairs.delete(key);
      for(const [key,value] of jobs)if(far(value.A.junction)||far(value.B.junction))jobs.delete(key);
    }
    for(const job of jobs.values()){if(workLeft<=0)break;runJob(job);}
  }
  function physical(a,b){return bodyHit(a,b,sweep(a),sweep(b)).hit;}
  function blockedPath(m,position,b){
    if(m.next<0||!graph.edges[m.next>>1])return false;
    const A=sweep(m),d=A.data,al=(m.halfLength??1.05)+.2,aw=(m.halfWidth??.48)+.15;
    const bl=(b.type==='car'?2.9:1.05)+.2,bw=(b.type==='car'?1:.48)+.15,bx=Math.sin(b.h),bz=Math.cos(b.h),broad=al+bl+aw+bw;
    for(let i=0;i<A.n;i++){
      const k=i*6;if(d[k+2]<position)continue;
      const dx=b.x-d[k],dz=b.z-d[k+1];if(Math.abs(dx)>broad||Math.abs(dz)>broad)continue;
      const ax=d[k+4],az=d[k+5],parallel=Math.abs(ax*bx+az*bz),cross=Math.abs(ax*bz-az*bx);
      if(Math.abs(dx*ax+dz*az)<al+bl*parallel+bw*cross&&Math.abs(-dx*az+dz*ax)<aw+bl*cross+bw*parallel&&Math.abs(dx*bx+dz*bz)<bl+al*parallel+aw*cross&&Math.abs(-dx*bz+dz*bx)<bw+al*cross+aw*parallel)return true;
    }
    return false;
  }
  function followBound(a,b,position){
    const A=sweep(a),B=sweep(b),pair=bodyHit(a,b,A,B),table=pair.front;
    if(position>A.data[(A.n-1)*6+2])return Infinity;
    if(pair.pending)return -Infinity;
    let lo=0,hi=A.n-1;while(hi-lo>1){const mid=(lo+hi)>>1;if(A.data[mid*6+2]<=position)lo=mid;else hi=mid;}const index=lo;
    return position>A.data[(A.n-1)*6+2]||table[index]===0xffffffff?Infinity:B.data[table[index]*6+2]-.5;
  }
  function baseConflict(a,b) {
    if(!a||!b)return null;
    if(a.next<0||b.next<0)return a.approach===b.approach?null:{pA:Infinity,pB:Infinity};
    if(a.approach===b.approach){
      if(a.entryLat==null||b.entryLat==null||a.exitLat==null||b.exitLat==null)return null;
      const sweptHit=physical(a,b);
      if(!sweptHit)return null;
      return {...sweptHit,following:true,reason:a.next===b.next?'collides':Math.abs(a.entryLat-b.entryLat)<(a.halfWidth??.48)+(b.halfWidth??.48)+.3?'diverges-same-lane':'crosses'};
    }
    const ka=key(a),kb=key(b),pair=pairs.get(ka)?.get(kb);
    if(pair!==undefined)return selected(pair,a,b);
    let pA=-Infinity,pB=-Infinity;const slots=new Map(),reverse=new Map();
    for(const A of path(a))for(const B of path(b)){
      let pa=-Infinity,pb=-Infinity;
      for(const sa of A.segments)for(const sb of B.segments)if(close(sa,sb,2)){pa=Math.max(pa,sa[1].pos);pb=Math.max(pb,sb[1].pos);}
      if(Number.isFinite(pa)){
        const hit={pA:pa,pB:pb};slots.set((A.entryLane*8+A.exitLane)*64+B.entryLane*8+B.exitLane,hit);
        reverse.set((B.entryLane*8+B.exitLane)*64+A.entryLane*8+A.exitLane,{pA:pb,pB:pa});pA=Math.max(pA,pa);pB=Math.max(pB,pb);
      }
    }
    const hit=Number.isFinite(pA)?{pA,pB}:null,record=hit?{hit,slots}:null;
    if(!pairs.has(ka))pairs.set(ka,new Map());if(!pairs.has(kb))pairs.set(kb,new Map());
    pairs.get(ka).set(kb,record);pairs.get(kb).set(ka,hit?{hit:{pA:pB,pB:pA},slots:reverse}:null);return selected(record,a,b);
  }
  function conflict(a,b){
    if(!a||!b||a.approach===b.approach||a.next<0||b.next<0||a.entryLat==null||b.entryLat==null||a.exitLat==null||b.exitLat==null)return baseConflict(a,b);
    const actual=physical(a,b);
    if(!actual)return null;
    // A shared exit lane does not itself imply that separated physical slots
    // collide. Follow a preceding grant only where the exact bodies overlap.
    // The ordered frontier is valid at a crossing as well as a merge: a
    // candidate may use the clear part of its approach while the earlier
    // owner clears a remote crossing inside a compound box. Holding at the
    // line until the owner's last conflict point can starve a whole phase.
    const following=true;
    return {...actual,following,reason:'cross-approach slot'};
  }
  const byBox=new Map();
  for(const [ref,c] of controls){
    const e=graph.edges[ref>>1],node=graph.nodes?.[ref&1?e.a:e.b];if(!node)continue;
    if(!byBox.has(c.j))byBox.set(c.j,[]);
    for(const next of node.out)if((next>>1)!==(ref>>1)&&directionAllowed(graph.edges[next>>1],next&1))byBox.get(c.j).push({approach:ref,next,e:ref>>1,dir:ref&1,nextE:next>>1,nextDir:next&1});
  }
  for(const movements of byBox.values())for(let i=0;i<movements.length;i++)for(let k=i+1;k<movements.length;k++)conflict(movements[i],movements[k]);
  // Static movement pairs are indexed above; physical sweeps are generated
  // lazily for the committed route that actually reaches the box.
  return {conflict,paths,pairs,sweep,followBound,blockedPath,clearCaches,beginFrame,memo};
}
