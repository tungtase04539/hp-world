import { edgePoint } from './roadgraph.js';
import { laneTurnPoint } from './traffic_path.js';
import { directionAllowed } from './traffic_rules.js';
import { insideBox } from './traffic_boxes.js';
import {createTrafficRoutes,trafficLanes} from './traffic_routes.js';

export function createMovementConflicts(graph,controls,routes=createTrafficRoutes(graph,controls)) {
  const paths=new Map(),pairs=new Map(),p={};let stamp=0;
  const cell=(x,z)=>(x+8192)*16384+z+8192,cellSize=4;
  const count=trafficLanes;
  const lat=(e,dir,lane)=>(e.oneway?-e.hw:0)+(lane+.5)*(e.oneway?2*e.hw:e.hw)/count(e,dir);
  const key=m=>m.route?0x100000000+m.route.id:m.approach*4096+m.next;
  function path(m) {
    const k=key(m);if(paths.has(k))return paths.get(k);
    const e=graph.edges[m.e],en=graph.edges[m.nextE],c=controls.get(m.approach),out=[];
    if(!en||!c){paths.set(k,out);return out;}
    // Sweep every legal lane rather than inflating the whole one-way carriageway.
    for(let li=0;li<count(e,m.dir);li++)for(let lo=0;lo<count(en,m.nextDir);lo++){
      if(m.route&&!m.route.lanes[lo])continue;
      const segments=[],refs=[m.approach,...(m.route?.refs||[m.next])],lats=[lat(e,m.dir,li)];
      let lane=lo;
      for(let k=1;k<refs.length;k++){const ref=refs[k],ee=graph.edges[ref>>1];lane=Math.min(lane,count(ee,ref&1)-1);lats.push(lat(ee,ref&1,lane));}
      const radii=[];
      for(let k=0;k<refs.length-1;k++)radii.push(Math.max(1.5,Math.min(Math.max(6,Math.abs(lats[k])+4,Math.abs(lats[k+1])+4),graph.edges[refs[k]>>1].L*.4,graph.edges[refs[k+1]>>1].L*.4)));
      let base=-c.stop,last=null;
      for(let k=0;k<refs.length;k++){
        const ref=refs[k],ee=graph.edges[ref>>1],dir=ref&1,start=k===0?Math.min(c.stop,ee.L-radii[0]):0;
        const finish=k===refs.length-1?Math.min(ee.L,c.j.rad+8):ee.L;
        for(let s=start;s<=finish+.74;s+=.75){
          const at=Math.min(s,finish);
          if(k<refs.length-1&&at>ee.L-radii[k]){const nr=refs[k+1];laneTurnPoint(ee,dir,graph.edges[nr>>1],nr&1,at-ee.L,radii[k],lats[k],lats[k+1],p);}
          else if(k>0&&at<radii[k-1]){const pr=refs[k-1];laneTurnPoint(graph.edges[pr>>1],pr&1,ee,dir,at,radii[k-1],lats[k-1],lats[k],p);}
          else{edgePoint(ee,dir,at,p);p.x-=p.tz*lats[k];p.z+=p.tx*lats[k];}
          const pt={x:p.x,z:p.z,pos:base+at};if(last)segments.push([last,pt]);last=pt;
        }
        base+=ee.L;
      }
      const cells=new Map();let minX=Infinity,minZ=Infinity,maxX=-Infinity,maxZ=-Infinity;
      for(let i=0;i<segments.length;i++){
        const [a,b]=segments[i];minX=Math.min(minX,a.x,b.x);minZ=Math.min(minZ,a.z,b.z);maxX=Math.max(maxX,a.x,b.x);maxZ=Math.max(maxZ,a.z,b.z);
        for(let x=Math.floor((Math.min(a.x,b.x)-2)/cellSize);x<=Math.floor((Math.max(a.x,b.x)+2)/cellSize);x++)
          for(let z=Math.floor((Math.min(a.z,b.z)-2)/cellSize);z<=Math.floor((Math.max(a.z,b.z)+2)/cellSize);z++){
            const key=cell(x,z);let bucket=cells.get(key);if(!bucket)cells.set(key,bucket=[]);bucket.push(i);
          }
      }
      out.push({entryLane:li,exitLane:lo,segments,cells,marks:new Float64Array(segments.length),minX,minZ,maxX,maxZ});
    }
    paths.set(k,out);return out;
  }
  function close(A,B,margin=2) {
    const [a,b]=A,[c,d]=B,ux=b.x-a.x,uz=b.z-a.z,vx=d.x-c.x,vz=d.z-c.z,dx=c.x-a.x,dz=c.z-a.z;
    if(Math.max(a.x,b.x)+margin<Math.min(c.x,d.x)||Math.max(c.x,d.x)+margin<Math.min(a.x,b.x)||
      Math.max(a.z,b.z)+margin<Math.min(c.z,d.z)||Math.max(c.z,d.z)+margin<Math.min(a.z,b.z))return false;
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
  function conflict(a,b) {
    if(!a||!b)return null;
    if(a.next<0||b.next<0)return a.approach===b.approach?null:{pA:Infinity,pB:Infinity};
    if(a.approach===b.approach){
      if(a.entryLat==null||b.entryLat==null||a.exitLat==null||b.exitLat==null)return null;
      const flips=(a.entryLat-b.entryLat)*(a.exitLat-b.exitLat)<-.01;
      const clearance=(a.halfWidth??.48)+(b.halfWidth??.48)+.3;
      const collides=a.next===b.next&&Math.abs(a.exitLat-b.exitLat)<clearance&&Math.abs(a.entryLat-b.entryLat)>=clearance;
      if(!flips&&!collides)return null;
      return {pA:graph.edges[a.e].L-controls.get(a.approach).stop+8,pB:graph.edges[b.e].L-controls.get(b.approach).stop+8};
    }
    const ka=key(a),kb=key(b),pair=pairs.get(ka)?.get(kb);
    if(pair!==undefined)return selected(pair,a,b);
    let pA=-Infinity,pB=-Infinity;const slots=new Map(),reverse=new Map();
    for(const A of path(a))for(const B of path(b)){
      if(A.maxX+2<B.minX||B.maxX+2<A.minX||A.maxZ+2<B.minZ||B.maxZ+2<A.minZ)continue;
      let pa=-Infinity,pb=-Infinity;
      for(const sa of A.segments){
        const mark=++stamp,[p,q]=sa;
        for(let x=Math.floor(Math.min(p.x,q.x)/cellSize);x<=Math.floor(Math.max(p.x,q.x)/cellSize);x++)
          for(let z=Math.floor(Math.min(p.z,q.z)/cellSize);z<=Math.floor(Math.max(p.z,q.z)/cellSize);z++)
            for(const index of B.cells.get(cell(x,z))||[]){
              if(B.marks[index]===mark)continue;B.marks[index]=mark;
              const sb=B.segments[index];if(close(sa,sb,2)){pa=Math.max(pa,sa[1].pos);pb=Math.max(pb,sb[1].pos);}
            }
      }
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
    for(const next of node.out)if((next>>1)!==(ref>>1)&&directionAllowed(graph.edges[next>>1],next&1)){
      const rs=routes.get(ref,next),base={approach:ref,next,e:ref>>1,dir:ref&1,nextE:next>>1,nextDir:next&1};
      if(rs.length)for(const route of rs)byBox.get(c.j).push({...base,route});else byBox.get(c.j).push(base);
    }
  }
  for(const movements of byBox.values())for(let i=0;i<movements.length;i++)for(let k=i+1;k<movements.length;k++)conflict(movements[i],movements[k]);
  return {conflict,paths,pairs,routes,byBox};
}
