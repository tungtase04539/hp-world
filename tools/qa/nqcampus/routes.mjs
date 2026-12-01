import {ringDist,mid,sampleRoute} from './layout_probe.mjs';
import {SITE} from '../../../js/nq/site.js';
const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(p,s)=>p.map(v=>v*s),unit=p=>mul(p,1/Math.hypot(...p));
export function clearanceAt(built,p,y=2.08){
  let d=Infinity;
  for(const s of built.pend.solids)if(2+s.h>y+.03)d=Math.min(d,ringDist(p,s.ring));
  for(const [x,z,r]of built.pend.colliders)d=Math.min(d,Math.hypot(p[0]-x,p[1]-z)-r);
  for(const [,x,z,o]of built.pend.plants)if(2+o.h>y)d=Math.min(d,Math.hypot(p[0]-x,p[1]-z)-.55);
  return d;
}
export function groundPlanner(built,{step=.25,radius=.45}={}){
  const cache=new Map(),xs=built.k.poly.map(p=>p[0]),zs=built.k.poly.map(p=>p[1]),x0=Math.floor(Math.min(...xs))-3,z0=Math.floor(Math.min(...zs))-3,nx=Math.ceil((Math.max(...xs)-x0+3)/step),nz=Math.ceil((Math.max(...zs)-z0+3)/step);
  const at=i=>[x0+(i%nx)*step,z0+Math.floor(i/nx)*step],idx=p=>Math.round((p[1]-z0)/step)*nx+Math.round((p[0]-x0)/step);
  const safe=i=>{if(i<0||i>=nx*nz)return false;if(cache.has(i))return cache.get(i);const p=at(i),d=clearanceAt(built,p),okay=d>=radius&&ringDist(p,built.k.poly)<2.5&&!built.info.campus.stairs.some(s=>ringDist(p,s.poly)<-.02);cache.set(i,okay);return okay;};
  function search(from,to){
    const a=idx(from),end=idx(to),heap=[],dist=new Map([[a,0]]),prev=new Map(),closed=new Set();
    const push=(i,g)=>{const p=at(i),q={i,g,f:g+Math.hypot(p[0]-to[0],p[1]-to[1])};heap.push(q);let n=heap.length-1;while(n){const k=(n-1)>>1;if(heap[k].f<=q.f)break;heap[n]=heap[k];n=k;}heap[n]=q;};
    const pop=()=>{const q=heap[0],last=heap.pop();if(heap.length){let n=0;while(n*2+1<heap.length){let k=n*2+1;if(k+1<heap.length&&heap[k+1].f<heap[k].f)k++;if(last.f<=heap[k].f)break;heap[n]=heap[k];n=k;}heap[n]=last;}return q;};
    if(!safe(a)||!safe(end))throw Error('route endpoint clearance '+JSON.stringify({from,to,start:clearanceAt(built,from),end:clearanceAt(built,to)}));
    push(a,0);let found;
    while(heap.length){const q=pop();if(closed.has(q.i))continue;closed.add(q.i);if(q.i===end){found=q.i;break;}
      for(const [dx,dz]of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){
        const i=q.i+dx+dz*nx;if(closed.has(i)||!safe(i)||dx&&dz&&(!safe(q.i+dx)||!safe(q.i+dz*nx)))continue;
        const g=q.g+step*Math.hypot(dx,dz);if(g<(dist.get(i)??Infinity)){dist.set(i,g);prev.set(i,q.i);push(i,g);}
      }
    }
    if(found===undefined)throw Error('no .45 m route '+JSON.stringify({from,to,visited:closed.size}));
    const path=[];for(let i=found;i!==undefined;i=prev.get(i))path.push(at(i));path.reverse();return [from,...path,to];
  }return search;
}
export function buildRoutes(built){
  const eventRings=[SITE.photo,SITE.board,...SITE.stalls].map(q=>{const a=q.yaw*Math.PI/180,c=Math.cos(a),s=Math.sin(a);return {h:3,ring:[[-q.w/2,-q.d/2],[q.w/2,-q.d/2],[q.w/2,q.d/2],[-q.w/2,q.d/2]].map(([x,z])=>[q.x+x*c+z*s,q.z-x*s+z*c])};});
  const routed={...built,pend:{...built.pend,solids:[...built.pend.solids,...eventRings]}};
  const L=built.info.layout,C=built.info.campus,search=groundPlanner(routed),yard=mid(L.yard),n=unit(sub(L.clock.point,L.gate.point)),g=L.gate;
  const routes={},gate=[];
  for(let i=0;i<2;i++){
    // NQGATE1 decision 2: the 65-degree leaf needs a small turn after the
    // street anchor. Use the existing capsule planner around its real solid.
    const p=g.pedestrian[i],outside=add(p,mul(n,-1.5)),inner=add(p,mul(n,3));gate.push({outside,inner});routes['G1_'+i]=[outside,p,...search(p,inner),...search(inner,yard)];
  }
  const flight=id=>C.stairs.find(s=>s.id===id),edge=(P,i)=>mid([P[i],P[(i+1)%4]]),s1=flight('S1'),sf=unit(sub(edge(s1.poly,2),edge(s1.poly,0))),foot=add(edge(s1.poly,0),mul(sf,-.6)),top=add(edge(s1.poly,2),mul(sf,.7));
  routes.podium=[...search(yard,foot),edge(s1.poly,0),edge(s1.poly,2),top];
  const side=L.sideGate,angle=side.facing_deg*Math.PI/180,si=[-Math.sin(angle),Math.cos(angle)],outside=add(side.point,mul(si,-1.2)),inside=add(side.point,mul(si,2));
  const ramp=C.surfaces.find(q=>q.id==='D9'),P=ramp.poly,u=unit(sub(P[1],P[0])),rf=mid([P[0],P[3]]),rt=mid([P[1],P[2]]),rfoot=add(rf,mul(u,.35)),rtop=add(rt,mul(u,-.35));
  routes.G2_D9=[outside,side.point,inside,...search(inside,rfoot),rtop];
  for(const id of ['S2','S8','S9']){
    const lower=flight(id+'_lower'),upper=flight(id+'_upper'),a=edge(lower.poly,0),b=edge(lower.poly,2),c=edge(upper.poly,0),d=edge(upper.poly,2),v=unit(sub(b,a)),start=add(a,mul(v,-.65)),back=add(mid([b,c]),mul(v,.65));
    routes[id]=[...search(yard,start),a,b,back,c,d,add(d,mul(v,-.7))];
  }
  {
    const upper=flight('S2_upper'),a=edge(upper.poly,0),d=edge(upper.poly,2),v=unit(sub(d,a)),dot=(a,b)=>a[0]*b[0]+a[1]*b[1];
    const rear=Math.min(...C.footprints.D7.map(p=>dot(sub(p,a),v))),start=add(a,mul(v,rear-1));
    // Start on Y5 at grade. The G2-to-D9 route separately covers the lane;
    // entering through the ramp's side would intentionally climb its deck.
    routes.S2_passage=[start,a,d,add(d,mul(v,1.4))];
  }
  const d3=L.doors.D3,d3dir=unit(sub([d3.x,d3.z],mid(L.footprints.D3))),d3out=add([d3.x,d3.z],mul(d3dir,1)),d3in=add([d3.x,d3.z],mul(d3dir,-1));
  routes.D3=[...search(yard,d3out),d3in];
  const d4=mid(L.footprints.D4),shed=C.footprints.N1,P8=C.footprints.D8,west=mid([P8[1],P8[2]]),lane=mid([west,mid([L.footprints.D4[2],L.footprints.D4[3]])]),rear=add(mid([shed[2],shed[3]]),[0,-1]);
  routes.Y6_N1=[...search(yard,lane),...search(lane,rear)];
  return {routes,gate,yard,eventRings};
}
