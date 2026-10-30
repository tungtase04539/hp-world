import {vehicleLeft,vehicleWidth} from './traffic_lanes.js';
import { edgePoint } from './roadgraph.js';
import { laneTurnPoint as defaultTurnPoint, lanePoint as defaultLanePoint } from './traffic_path.js';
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
  // Signed heading change of a movement at its node (right positive), cached per
  // approach and exit. Lateral coordinates of two different exit roads lie on
  // different axes; the order of the turns decides whether same-approach paths cross.
  const turns=new Map(),pq={};
  function turn(m){
    const k=m.approach*65536+m.next;let v=turns.get(k);if(v!=null)return v;
    const e=graph.edges[m.approach>>1],en=graph.edges[m.next>>1];
    edgePoint(e,m.approach&1,e.L,p);edgePoint(en,m.next&1,0,pq);
    v=Math.atan2(p.tx*pq.tz-p.tz*pq.tx,p.tx*pq.tx+p.tz*pq.tz);turns.set(k,v);return v;
  }
  function selected(pair,a,b){
    if(!pair)return null;
    if(a.entryLane==null||b.entryLane==null)return pair.hit;
    return pair.slots.get((a.entryLane*8+a.exitLane)*64+b.entryLane*8+b.exitLane)??null;
  }
  function conflict(a,b) {
    if(!a||!b)return null;
    if(a.next<0||b.next<0)return a.approach===b.approach?null:{pA:Infinity,pB:Infinity};
    if(a.approach===b.approach){
      // A lane reduction later in the committed chain is also a slot conflict.
      // Comparing only the first exit lets parallel entrants merge inside the
      // compound box, after both have already acquired right of way.
      if(a.entryLane!=null&&b.entryLane!=null&&a.entryLane!==b.entryLane&&a.chain&&b.chain){
        let pa=graph.edges[a.e].L-controls.get(a.approach).stop;
        for(let i=0;i<a.chain.length;i++){const ac=a.chain[i];let pb=graph.edges[b.e].L-controls.get(b.approach).stop;
          for(let k=0;k<b.chain.length;k++){const bc=b.chain[k];if(i>0&&k>0&&ac.ref===bc.ref&&ac.lane===bc.lane&&a.chain[i-1].lane!==b.chain[k-1].lane)return {pA:pa+Math.min(8,graph.edges[ac.ref>>1].L),pB:pb+Math.min(8,graph.edges[bc.ref>>1].L)};pb+=graph.edges[bc.ref>>1].L;}
          pa+=graph.edges[ac.ref>>1].L;
        }
      }
      if(a.entryLat==null||b.entryLat==null||a.exitLat==null||b.exitLat==null)return null;
      // One exit road: both lateral coordinates share its axis, a reversed order crosses.
      // Two exit roads: their lateral coordinates lie on different axes, so the
      // movement turning further right must also enter further right; otherwise
      // the paths cross. U-turns (|turn| >= 2.5 rad) have no such order and keep
      // only the shared-slot rule.
      const flips=a.next===b.next&&(a.entryLat-b.entryLat)*(a.exitLat-b.exitLat)<-.01;
      const ta=a.next!==b.next?turn(a):0,tb=a.next!==b.next?turn(b):0;
      const ordinaryCross=a.next!==b.next&&Math.abs(ta)<2.5&&Math.abs(tb)<2.5&&(a.entryLat-b.entryLat)*(tb-ta)>0;
      // A right-lane U-turn sweeps across the left-lane straight path.  Its
      // heading change is intentionally excluded from the ordinary turn-order
      // comparison above, but the physical lane order still has to serialize
      // this pair.  Keep the predicate symmetric because conflict() is called
      // in both argument orders.
      const uTurnA=Math.abs(ta)>=2.5,uTurnB=Math.abs(tb)>=2.5;
      const uTurnCross=a.next!==b.next&&(
        uTurnA&&!uTurnB&&a.entryLat>b.entryLat ||
        !uTurnA&&uTurnB&&b.entryLat>a.entryLat
      );
      const crosses=ordinaryCross||uTurnCross;
      const clearance=(a.halfWidth??.48)+(b.halfWidth??.48)+.3;
      // A lane-spread merge into one physical exit is not a side-by-side
      // following opportunity: both bodies enter that exit in one order.
      const mixedTypes=(a.type==='car'&&b.type==='bike')||(a.type==='bike'&&b.type==='car');
      // Treat a mixed car/bike pair as one physical merge only when the two
      // exit centres are within the same 2.6 m merge envelope.  A wider
      // lateral separation is a distinct lane-space claim and must not turn
      // into a false following hold upstream.
      const sameExitMerge=mixedTypes&&a.next===b.next&&a.entryLane!=null&&b.entryLane!=null&&
        a.exitLane===b.exitLane&&Math.abs(a.entryLat-b.entryLat)>=clearance&&Math.abs(a.exitLat-b.exitLat)<2.6;
      const collides=a.next===b.next&&Math.abs(a.exitLat-b.exitLat)<clearance&&Math.abs(a.entryLat-b.entryLat)>=clearance;
      const diverges=a.next!==b.next&&(Math.abs(a.entryLat-b.entryLat)<clearance||crosses);
      if(!flips&&!sameExitMerge&&!collides&&!diverges)return null;
      // Converging into one exit slot from the same approach is a following
      // relation: the second may start once the first is a body length ahead.
      if(sameExitMerge&&!flips&&!diverges)return {pA:8,pB:8};
      if(collides&&!flips&&!diverges)return {pA:2.5,pB:2.5};
      return {pA:graph.edges[a.e].L-controls.get(a.approach).stop+8,pB:graph.edges[b.e].L-controls.get(b.approach).stop+8};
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
  const byBox=new Map();
  for(const [ref,c] of controls){
    const e=graph.edges[ref>>1],node=graph.nodes?.[ref&1?e.a:e.b];if(!node)continue;
    if(!byBox.has(c.j))byBox.set(c.j,[]);
    for(const next of node.out)if((next>>1)!==(ref>>1)&&directionAllowed(graph.edges[next>>1],next&1))byBox.get(c.j).push({approach:ref,next,e:ref>>1,dir:ref&1,nextE:next>>1,nextDir:next&1});
  }
  for(const movements of byBox.values())for(let i=0;i<movements.length;i++)for(let k=i+1;k<movements.length;k++)conflict(movements[i],movements[k]);
  return {conflict,paths,pairs};
}
