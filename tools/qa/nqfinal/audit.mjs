// NQFINAL: audit the emitted buffers, independent of roof feature metadata.
import {triangles,summary} from '../nqcampus/probe.mjs';
import {geometryAudit} from '../nqcampus/layout_probe.mjs';

export function roofAudit(built){
  const T=built.T,features=built.info.campus.features,rows=[];
  for(const id of ['D6','D4','D2','J2']){
    const f=features.find(f=>f.id===id+'_roof'),tiles=triangles(built,f),top=f.ridge+built.k.F.y0;
    const ridgePoints=tiles.flat().filter(p=>Math.abs(p[1]-top)<.006);
    let ridgeLength=0;for(const a of ridgePoints)for(const b of ridgePoints)ridgeLength=Math.max(ridgeLength,Math.hypot(a[0]-b[0],a[2]-b[2]));
    const cap=features.find(g=>g.id===f.id+'_caps'),floating=[];
    if(cap?.ranges.length)for(const [j,t]of triangles(built,cap).entries()){
      const p=t.reduce((s,p)=>s.map((v,i)=>v+p[i]/3),[0,0,0]),origin=new T.Vector3(p[0],p[1]+.05,p[2]),ray=new T.Ray(origin,new T.Vector3(0,-1,0));
      let nearest=Infinity;
      for(const tri of tiles){const hit=ray.intersectTriangle(...tri.map(p=>new T.Vector3(...p)),true,new T.Vector3());if(hit)nearest=Math.min(nearest,origin.y-hit.y);}
      if(nearest>.1)floating.push({triangle:j,point:p,gap:nearest});
    }
    rows.push({id,ridgeLength,capTriangles:cap?.ranges.reduce((s,r)=>s+r.count/3,0)||0,floating});
  }
  return {rows,geometry:geometryAudit(built),summary:summary(built)};
}

// A small BVH keeps dense probes bounded on the shared host. Front faces
// match the actual culled mesh; atlas cards alone are double sided.
export function rayScene(built){
  const V=built.T.Vector3,records=[];
  for(const [key,b]of built.buffers)for(let j=0;j<b.i.length;j+=3){
    const p=b.i.slice(j,j+3).map(i=>new V(...b.p.slice(i*3,i*3+3)));
    const material=built.pend.builders.flatMap(B=>[...B.custom]).find(([mk])=>mk===b.mk)?.[1]?.m;
    records.push({p,key,j,twoSided:material?.side===built.T.DoubleSide,min:[0,1,2].map(i=>Math.min(...p.map(p=>p.getComponent(i)))),max:[0,1,2].map(i=>Math.max(...p.map(p=>p.getComponent(i))))});
  }
  const tree=rs=>{
    const min=[0,1,2].map(i=>Math.min(...rs.map(r=>r.min[i]))),max=[0,1,2].map(i=>Math.max(...rs.map(r=>r.max[i])));
    if(rs.length<=16)return {min,max,rs};
    const axis=[0,1,2].sort((a,b)=>(max[b]-min[b])-(max[a]-min[a]))[0];rs.sort((a,b)=>a.min[axis]+a.max[axis]-b.min[axis]-b.max[axis]);
    const m=rs.length>>1;return {min,max,left:tree(rs.slice(0,m)),right:tree(rs.slice(m))};
  };
  const root=tree(records),hit=new V();
  return (origin,direction,far=300,{backfaces=false,filter=()=>true}={})=>{
    const ray=new built.T.Ray(new V(...origin),new V(...direction).normalize());let nearest=far,result=null;
    const visit=n=>{
      let lo=0,hi=nearest;for(let i=0;i<3;i++){const o=ray.origin.getComponent(i),d=ray.direction.getComponent(i);if(Math.abs(d)<1e-12){if(o<n.min[i]-1e-7||o>n.max[i]+1e-7)return;}else{const a=(n.min[i]-o)/d,b=(n.max[i]-o)/d;lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b));if(lo>hi+1e-7)return;}}
      if(n.rs){for(const r of n.rs){if(!filter(r))continue;const p=ray.intersectTriangle(...r.p,!backfaces&&!r.twoSided,hit);if(p){const distance=p.distanceTo(ray.origin);if(distance>.0001&&distance<nearest){nearest=distance;result={point:p.toArray(),distance,key:r.key,triangle:r.j/3};}}}}else{visit(n.left);visit(n.right);}
    };visit(root);return result;
  };
}

export function ceilingAudit(built){
  const C=built.info.campus,E=C.elements,ray=rayScene(built),rows=[];
  const inside=(p,P)=>{let v=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const a=P[i],b=P[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])v=!v;}return v;};
  for(const id of ['D6','D7','D8','J1','J2']){
    const q=E[id],failures=[];let tested=0;
    for(let x=Math.ceil(Math.min(...q.poly.map(p=>p[0])));x<Math.max(...q.poly.map(p=>p[0]));x+=.65)for(let z=Math.ceil(Math.min(...q.poly.map(p=>p[1])));z<Math.max(...q.poly.map(p=>p[1]));z+=.65){
      if(!inside([x,z],q.poly))continue;
      // A roof deliberately cut for a light well or terrace is a real opening.
      const roof=C.features.find(f=>f.id===id+'_roof'),roofTris=triangles(built,roof);
      const covered=roofTris.some(t=>inside([x,z],t.map(p=>[p[0],p[2]])));if(!covered)continue;
      const y=2+q.upperFloor+1.65,eye=[x,y,z];tested++;
      const hit=ray(eye,[0,1,0],q.eave-q.upperFloor-1.45);
      if(!hit)failures.push({eye,expectedCeiling:2+q.eave-.22});
    }rows.push({id,tested,failures});
  }
  return {rows,tested:rows.reduce((s,r)=>s+r.tested,0),failures:rows.reduce((s,r)=>s+r.failures.length,0)};
}

export function doorBackingAudit(built){
  const C=built.info.campus,ray=rayScene(built),rows=[];
  for(const id of ['D7','D8']){
    const q=C.elements[id],a=C.features.find(f=>f.id===id+'_arcade'),[p0,p1]=a.face,L=Math.hypot(p1[0]-p0[0],p1[1]-p0[1]),u=p1.map((v,i)=>(v-p0[i])/L),n=[-u[1],u[0]];
    for(let bay=0;bay<q.bays;bay++){
      const stair=id==='D7'?(bay===2||bay===q.bays-1):bay===0;if(stair||bay%3!==1)continue;
      for(const dx of [-.45,0,.45])for(const eyeHeight of [.35,1.6,2.7]){
        const t=(bay+.5)*L/q.bays+dx,eye=[p0[0]+u[0]*t-n[0]*(q.verandaDepth-.4),2+eyeHeight,p0[1]+u[1]*t-n[1]*(q.verandaDepth-.4)],direction=[-n[0],0,-n[1]];
        const hit=ray(eye,direction,30);rows.push({id,bay,eye,direction,hit});
      }
    }
  }
  return {tested:rows.length,failures:rows.filter(r=>!r.hit),rows};
}
