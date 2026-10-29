import { edgePoint } from './roadgraph.js';
import { laneTurnPoint } from './traffic_path.js';
import { directionAllowed, turnAllowed } from './traffic_rules.js';

// Static swept lane paths, cached by directed approach/exit, independent of vehicles.
export function createMovementConflicts(graph,controls) {
  const paths=new Map(),pairs=new Map(),p={},q={};
  const lane=(e,dir,index=0)=>{
    const t=e.traffic,n=Math.max(1,(dir?t?.backward:t?.forward)||(e.oneway?t?.lanes:Math.floor((t?.lanes||2)/2))||1);
    const width=e.oneway?2*e.hw:e.hw;
    return (e.oneway?-e.hw:0)+(index+.5)*width/n;
  };
  function path(m) {
    const key=m.approach*4096+m.next;if(paths.has(key))return paths.get(key);
    const e=graph.edges[m.e],en=graph.edges[m.nextE],c=controls.get(m.approach),out=[];
    if(!en||!c){paths.set(key,out);return out;}
    const count=(e,d)=>Math.max(1,Math.min(6,(d?e.traffic?.backward:e.traffic?.forward)||(e.oneway?e.traffic?.lanes:Math.floor((e.traffic?.lanes||2)/2))||1));
    edgePoint(e,m.dir,e.L,p);edgePoint(en,m.nextDir,0,q);
    const cos=p.tx*q.tx+p.tz*q.tz,turn=p.tx*q.tz-p.tz*q.tx;
    for(let il=0;il<count(e,m.dir);il++)for(let ol=0;ol<count(en,m.nextDir);ol++){
    if(!turnAllowed(e,m.dir,il,cos>.7?'through':turn>0?'right':'left')||count(e,m.dir)>1&&cos<.7&&(turn>0?il!==count(e,m.dir)-1:il!==0))continue;
    const r=Math.max(1.5,Math.min(6,e.L*.4,en.L*.4)),lat=lane(e,m.dir,il),latNext=lane(en,m.nextDir,ol);
    const stop=c.stop,start=Math.min(stop,e.L-r),finish=Math.min(en.L,c.j.rad+3);
    let last=null,position=start-stop;
    for(let s=start;s<e.L+finish+.4;s+=.75) {
      const u=Math.min(s,e.L+finish)-e.L;
      if(Math.abs(u)<=r)laneTurnPoint(e,m.dir,en,m.nextDir,u,r,lat,latNext,p);
      else {const ee=u<0?e:en,dir=u<0?m.dir:m.nextDir;edgePoint(ee,dir,u<0?s:u,p);const l=u<0?lat:latNext;p.x-=p.tz*l;p.z+=p.tx*l;}
      const point={x:p.x,z:p.z,pos:position};
      if(last){position+=Math.hypot(point.x-last.x,point.z-last.z);point.pos=position;out.push([last,point]);}last=point;
    }
    // A short connector inside a compound junction is not a physical exit.
    function extend(edge,dir,previous,position,visited,depth) {
      const far=graph.nodes?.[dir?edge.a:edge.b];
      if(!far||depth>=6||Math.hypot(far.x-c.j.x,far.z-c.j.z)>=c.j.rad)return;
      for(const ref of far.out) {
        if((ref>>1)===graph.edges.indexOf(edge)||visited.has(ref)||!directionAllowed(graph.edges[ref>>1],ref&1))continue;
        const ee=graph.edges[ref>>1],d=ref&1;
        for(let laneIndex=0;laneIndex<count(ee,d);laneIndex++){
          let prev=previous,pos=position;const end=Math.min(ee.L,c.j.rad+3);
          for(let s=0;s<end+.75;s+=.75){edgePoint(ee,d,Math.min(s,end),q);const lat=lane(ee,d,laneIndex),pt={x:q.x-q.tz*lat,z:q.z+q.tx*lat,pos};if(prev){pos+=Math.hypot(pt.x-prev.x,pt.z-prev.z);pt.pos=pos;out.push([prev,pt]);}prev=pt;}
          if(end===ee.L){const nextVisited=new Set(visited);nextVisited.add(ref);extend(ee,d,prev,pos,nextVisited,depth+1);}
        }
      }
    }
    extend(en,m.nextDir,last,position,new Set([m.approach,m.next]),0);
    }
    paths.set(key,out);return out;
  }
  function close(A,B,margin=2) {
    if(Math.max(A[0].x,A[1].x)+margin<Math.min(B[0].x,B[1].x)||Math.max(B[0].x,B[1].x)+margin<Math.min(A[0].x,A[1].x)||Math.max(A[0].z,A[1].z)+margin<Math.min(B[0].z,B[1].z)||Math.max(B[0].z,B[1].z)+margin<Math.min(A[0].z,A[1].z))return false;
    const [a,b]=A,[c,d]=B,ux=b.x-a.x,uz=b.z-a.z,vx=d.x-c.x,vz=d.z-c.z,dx=c.x-a.x,dz=c.z-a.z;
    const det=ux*vz-uz*vx;
    if(Math.abs(det)>1e-8){const t=(dx*vz-dz*vx)/det,u=(dx*uz-dz*ux)/det;if(t>=0&&t<=1&&u>=0&&u<=1)return true;}
    const ds=(x,z,p,q)=>{const vx=q.x-p.x,vz=q.z-p.z,t=Math.max(0,Math.min(1,((x-p.x)*vx+(z-p.z)*vz)/(vx*vx+vz*vz||1)));return (x-p.x-t*vx)**2+(z-p.z-t*vz)**2;};
    return Math.min(ds(a.x,a.z,c,d),ds(b.x,b.z,c,d),ds(c.x,c.z,a,b),ds(d.x,d.z,a,b))<margin*margin;
  }
  function conflict(a,b) {
    if(!a||!b||a.approach===b.approach)return null;
    const ka=a.approach*4096+a.next,kb=b.approach*4096+b.next,key=ka*16777216+kb;
    if(pairs.has(key))return pairs.get(key);
    const margin=2;
    let pA=-Infinity,pB=-Infinity;
    for(const A of path(a))for(const B of path(b))if(close(A,B,margin)){pA=Math.max(pA,A[1].pos);pB=Math.max(pB,B[1].pos);}
    const hit=Number.isFinite(pA)?{pA,pB}:null;
    pairs.set(key,hit);pairs.set(kb*16777216+ka,hit?{pA:pB,pB:pA}:null);return hit;
  }
  // All junction-local legal pairs are prepared at boot, before the first frame.
  const byJ=new Map();
  for(const [ref,c] of controls){
    const e=graph.edges[ref>>1],node=graph.nodes?.[ref&1?e.a:e.b];if(!node)continue;
    if(!byJ.has(c.j))byJ.set(c.j,[]);
    for(const next of node.out)if(directionAllowed(graph.edges[next>>1],next&1))byJ.get(c.j).push({approach:ref,next,e:ref>>1,dir:ref&1,nextE:next>>1,nextDir:next&1});
  }
  for(const moves of byJ.values())for(let i=0;i<moves.length;i++)for(let k=i+1;k<moves.length;k++)conflict(moves[i],moves[k]);
  return {conflict,paths,pairs};
}
