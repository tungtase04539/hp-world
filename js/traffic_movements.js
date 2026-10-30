import {vehicleLeft,vehicleWidth} from './traffic_lanes.js';
import { edgePoint } from './roadgraph.js';
import { laneTurnPoint as defaultTurnPoint, laneTurnMode, lanePoint as defaultLanePoint } from './traffic_path.js';
import { directionAllowed } from './traffic_rules.js';
import { insideBox } from './traffic_boxes.js';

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
  const swept=new Map(),sweepCache=new WeakMap();
  function sweep(m,exact=false){
    const cached=!exact&&m.profile&&sweepCache.get(m);
    if(cached&&cached.profile===m.profile&&cached.entryLat===m.entryLat&&cached.approach===m.approach&&cached.next===m.next)return cached.sweep;
    const remember=result=>{if(!exact&&m.profile)sweepCache.set(m,{profile:m.profile,entryLat:m.entryLat,approach:m.approach,next:m.next,sweep:result});return result;};
    const bin=v=>Math.round(v*4)/4,entry=exact?m.entryLat:bin(m.entryLat);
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
    const profile=(fallback||[{ref:m.next,lat:m.exitLat,radius:m.radius??Math.max(1.5,Math.min(6,e.L*.4,en.L*.4))}]).map(v=>({...v,lat:exact?v.lat:bin(v.lat),radius:exact?v.radius:Math.round(v.radius*2)/2}));
    let prev=e,prevDir=m.approach&1,prevLat=m.entryLat;
    const raw=fallback||[{ref:m.next,lat:m.exitLat,radius:m.radius??Math.max(1.5,Math.min(6,e.L*.4,en.L*.4))}];
    for(let i=0;i<profile.length;i++){
      const v=raw[i],ne=graph.edges[v.ref>>1];
      profile[i].mode=laneTurnMode(prev,prevDir,ne,v.ref&1,v.radius,prevLat,v.lat);
      prev=ne;prevDir=v.ref&1;prevLat=v.lat;
    }
    const k=m.approach+':'+entry+':'+profile.map(v=>v.ref+','+v.lat+','+v.radius+','+v.mode).join(';');
    if(swept.has(k))return remember(swept.get(k));
    const legs=[{ref:m.approach,lat:entry},...profile],points=[];
    const start=Math.min(c.stop-8,e.L-profile[0].radius),finish=Math.min(graph.edges[profile.at(-1).ref>>1].L,profile.at(-1).radius+8);
    let base=-c.stop,distance=0,last;
    for(let i=0;i<legs.length;i++){
      const leg=legs[i],ee=graph.edges[leg.ref>>1],dir=leg.ref&1,prev=legs[i-1],next=legs[i+1];
      const stop=i===legs.length-1?finish:ee.L;
      for(let s=i===0?start:0;s<stop+.49;s+=.5){
        const at=Math.min(s,stop);
        if(next&&at>ee.L-next.radius)laneTurnPoint(ee,dir,graph.edges[next.ref>>1],next.ref&1,at-ee.L,next.radius,leg.lat,next.lat,p,next.mode);
        else if(prev&&at<leg.radius)laneTurnPoint(graph.edges[prev.ref>>1],prev.ref&1,ee,dir,at,leg.radius,prev.lat,leg.lat,p,leg.mode);
        else lanePoint(ee,dir,at,leg.lat,p);
        if(last)distance+=Math.hypot(p.x-last.x,p.z-last.z);
        const point={x:p.x,z:p.z,pos:base+at,distance};points.push(point);last=point;
      }
      base+=ee.L;
    }
    const result={key:k,points,distance,end:finish};swept.set(k,result);return remember(result);
  }
  const bodyPairs=new Map();
  function bodyHit(a,b,A,B){
    const al=(a.halfLength??(a.type==='car'?2.9:1.05))+.25,bl=(b.halfLength??(b.type==='car'?2.9:1.05))+.25;
    const aw=(a.halfWidth??(a.type==='car'?1:.48))+.2,bw=(b.halfWidth??(b.type==='car'?1:.48))+.2;
    const key=A.key+'|'+B.key+'|'+al+':'+bl+':'+aw+':'+bw;
    let result=bodyPairs.get(key);if(result)return result;
    const direction=(points,i)=>{const a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)],d=Math.hypot(b.x-a.x,b.z-a.z)||1;return [(b.x-a.x)/d,(b.z-a.z)/d];};
    const ad=A.directions||(A.directions=A.points.map((_,i)=>direction(A.points,i))),bd=B.directions||(B.directions=B.points.map((_,i)=>direction(B.points,i)));
    // Each suffix records the earliest follower point occupied by any future
    // leader body. The follower cannot pass that frontier along the curve.
    const front=new Uint32Array(A.points.length);front.fill(0xffffffff);let pA=-Infinity,pB=-Infinity;
    for(let i=0;i<A.points.length;i++)for(let j=0;j<B.points.length;j++){
      const a=A.points[i],b=B.points[j],dx=b.x-a.x,dz=b.z-a.z;
      if(Math.abs(dx)>al+bl+aw+bw||Math.abs(dz)>al+bl+aw+bw)continue;
      const [ax,az]=ad[i],[bx,bz]=bd[j],parallel=Math.abs(ax*bx+az*bz),cross=Math.abs(ax*bz-az*bx);
      if(Math.abs(dx*ax+dz*az)>=al+bl*parallel+bw*cross||Math.abs(-dx*az+dz*ax)>=aw+bl*cross+bw*parallel||Math.abs(dx*bx+dz*bz)>=bl+al*parallel+aw*cross||Math.abs(-dx*bz+dz*bx)>=bw+al*cross+aw*parallel)continue;
      pA=Math.max(pA,a.pos);pB=Math.max(pB,b.pos);front[i]=Math.min(front[i],j);
    }
    for(let i=front.length-2;i>=0;i--)front[i]=Math.min(front[i],front[i+1]);
    result={hit:Number.isFinite(pA)?{pA,pB,reason:'swept bodies'}:null,front};bodyPairs.set(key,result);return result;
  }
  function physical(a,b){return bodyHit(a,b,sweep(a),sweep(b)).hit;}
  function followBound(a,b,position){
    const A=sweep(a),B=sweep(b),table=bodyHit(a,b,A,B).front;
    let lo=0,hi=A.points.length-1;while(hi-lo>1){const mid=(lo+hi)>>1;if(A.points[mid].pos<=position)lo=mid;else hi=mid;}const index=lo;
    return position>A.points.at(-1).pos||table[index]===0xffffffff?Infinity:B.points[table[index]].pos-.5;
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
    const hit=baseConflict(a,b);
    if(!a||!b||a.approach===b.approach||a.next<0||b.next<0||a.entryLat==null||b.entryLat==null||a.exitLat==null||b.exitLat==null)return hit;
    const clearance=(a.halfWidth??.48)+(b.halfWidth??.48)+.3;
    if(a.next===b.next&&a.exitLane===b.exitLane&&Math.abs(a.exitLat-b.exitLat)<Math.max(clearance,a.type!==b.type?2.6:clearance))return {pA:2.5,pB:2.5,following:true,reason:'cross-approach slot'};
    const actual=physical(a,b);return actual?{...actual,reason:'cross-approach slot'}:null;
  }
  const byBox=new Map();
  for(const [ref,c] of controls){
    const e=graph.edges[ref>>1],node=graph.nodes?.[ref&1?e.a:e.b];if(!node)continue;
    if(!byBox.has(c.j))byBox.set(c.j,[]);
    for(const next of node.out)if((next>>1)!==(ref>>1)&&directionAllowed(graph.edges[next>>1],next&1))byBox.get(c.j).push({approach:ref,next,e:ref>>1,dir:ref&1,nextE:next>>1,nextDir:next&1});
  }
  for(const movements of byBox.values())for(let i=0;i<movements.length;i++)for(let k=i+1;k<movements.length;k++)conflict(movements[i],movements[k]);
  // Prime common lane geometries at creation. Committed chains and their
  // body-pair frontiers are memoized when first used; repeated frame queries
  // reuse the profile geometry and a compact point-index frontier.
  for(const movements of byBox.values())for(const m of movements){
    const e=graph.edges[m.e],en=graph.edges[m.nextE],width=vehicleWidth(e)/count(e,m.dir);
    for(let lane=0;lane<count(e,m.dir);lane++)for(const type of ['bike','car'])for(let offset=.125;offset<width;offset+=.25){
      const lo=Math.min(lane,count(en,m.nextDir)-1),entryLat=vehicleLeft(e)+lane*width+offset;
      const nw=vehicleWidth(en)/count(en,m.nextDir),left=vehicleLeft(en)+lo*nw,half=type==='car'?1.05:.5;
      const exitLat=Math.max(left+half+.15,Math.min(left+nw-half-.15,left+.5*nw+(offset-width*.5)*nw/width));
      const proto={...m,entryLane:lane,exitLane:lo,entryLat,type,halfWidth:type==='car'?1:.48,exitLat,radius:Math.max(1.5,Math.min(6,e.L*.4,en.L*.4))};
      sweep(proto);
    }
  }
  return {conflict,paths,pairs,sweep,followBound};
}
