import { edgePoint } from './roadgraph.js';
import { laneTurnPoint } from './traffic_path.js';
import { directionAllowed } from './traffic_rules.js';

// Static swept lane paths, cached by directed approach/exit, independent of vehicles.
export function createMovementConflicts(graph,controls) {
  const paths=new Map(),pairs=new Map(),p={},q={};
  const lane=(e,dir)=>{
    const t=e.traffic,n=Math.max(1,(dir?t?.backward:t?.forward)||(e.oneway?t?.lanes:Math.floor((t?.lanes||2)/2))||1);
    const width=e.oneway?2*e.hw:e.hw;
    return e.hw-width/(2*n);
  };
  function path(m) {
    const key=m.approach+':'+m.next;if(paths.has(key))return paths.get(key);
    const e=graph.edges[m.e],en=graph.edges[m.nextE],c=controls.get(m.approach),out=[];
    if(!en||!c){paths.set(key,out);return out;}
    const r=Math.max(1.5,Math.min(6,e.L*.4,en.L*.4)),lat=lane(e,m.dir),latNext=lane(en,m.nextDir);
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
    const far=graph.nodes?.[m.nextDir?en.a:en.b];
    if(far&&Math.hypot(far.x-c.j.x,far.z-c.j.z)<c.j.rad)for(const ref of far.out) {
      if((ref>>1)===m.nextE||!directionAllowed(graph.edges[ref>>1],ref&1))continue;
      const ee=graph.edges[ref>>1],dir=ref&1;let prev=last;
      for(let s=0;s<=Math.min(ee.L,c.j.rad+3);s+=.75){edgePoint(ee,dir,s,q);const l=lane(ee,dir);const pt={x:q.x-q.tz*l,z:q.z+q.tx*l,pos:position+s};if(prev)out.push([prev,pt]);prev=pt;}
    }
    paths.set(key,out);return out;
  }
  function close(A,B,margin=2) {
    const [a,b]=A,[c,d]=B,ux=b.x-a.x,uz=b.z-a.z,vx=d.x-c.x,vz=d.z-c.z,dx=c.x-a.x,dz=c.z-a.z;
    const det=ux*vz-uz*vx;
    if(Math.abs(det)>1e-8){const t=(dx*vz-dz*vx)/det,u=(dx*uz-dz*ux)/det;if(t>=0&&t<=1&&u>=0&&u<=1)return true;}
    const ds=(x,z,p,q)=>{const vx=q.x-p.x,vz=q.z-p.z,t=Math.max(0,Math.min(1,((x-p.x)*vx+(z-p.z)*vz)/(vx*vx+vz*vz||1)));return (x-p.x-t*vx)**2+(z-p.z-t*vz)**2;};
    return Math.min(ds(a.x,a.z,c,d),ds(b.x,b.z,c,d),ds(c.x,c.z,a,b),ds(d.x,d.z,a,b))<margin*margin;
  }
  function conflict(a,b) {
    if(!a||!b||a.approach===b.approach)return null;
    const ka=a.approach+':'+a.next,kb=b.approach+':'+b.next,key=ka+'|'+kb;
    if(pairs.has(key))return pairs.get(key);
    // One-way streets use their entire carriageway, including negative lateral
    // offsets. A single outer-lane centreline cannot represent that envelope.
    // Keep the two-way opposite-straight exemption geometric, while covering
    // every legal one-way lane without any per-frame path construction.
    const span=m=>Math.max(...[graph.edges[m.e],graph.edges[m.nextE]].map(e=>e?.oneway?e.hw:0));
    const margin=2+span(a)+span(b);
    let pA=-Infinity,pB=-Infinity;
    for(const A of path(a))for(const B of path(b))if(close(A,B,margin)){pA=Math.max(pA,A[1].pos);pB=Math.max(pB,B[1].pos);}
    const hit=Number.isFinite(pA)?{pA,pB}:null;
    pairs.set(key,hit);pairs.set(kb+'|'+ka,hit?{pA:pB,pB:pA}:null);return hit;
  }
  return {conflict,paths,pairs};
}
