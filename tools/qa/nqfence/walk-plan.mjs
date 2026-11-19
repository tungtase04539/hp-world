// NQFENCE1: nearest accessible inner path, derived from the production plan.
await import('../../../tests/net/register.mjs');
const fs=await import('node:fs');
const {prepare}=await import('../nqcampus/collision_audit.mjs');
const {pointIn}=await import('../nqcampus/cam_audit.mjs');
const {ringDist}=await import('../nqcampus/layout_probe.mjs');
const {ctx,playerBlocked}=await prepare(),P=ctx.POLY,step=.1,radius=.46;
const x0=Math.floor(Math.min(...P.map(p=>p[0]))),z0=Math.floor(Math.min(...P.map(p=>p[1]))),nx=Math.ceil((Math.max(...P.map(p=>p[0]))-x0)/step)+1,nz=Math.ceil((Math.max(...P.map(p=>p[1]))-z0)/step)+1;
const at=i=>[x0+i%nx*step,z0+Math.floor(i/nx)*step],safe=new Set();
for(let i=0;i<nx*nz;i++){
 const [x,z]=at(i),y=ctx.surfaceY(x,z,2.08);
 if(pointIn(P,x,z)&&ringDist([x,z],P)<-.5&&y<2.3&&!ctx.block(x,z,radius)&&!playerBlocked(x,z,2.08,radius))safe.add(i);
}
const neighbours=i=>[1,-1,nx,-nx].map(d=>i+d).filter(j=>safe.has(j));
const nearest=(p,ids)=>ids.reduce((best,i)=>{const q=at(i),d=Math.hypot(q[0]-p[0],q[1]-p[1]);return d<best.d?{i,d}:best;},{d:Infinity});
const start=nearest([ctx.SITE.yard.centre.x,ctx.SITE.yard.centre.z],[...safe]).i,queue=[start],seen=new Set(queue);
for(let j=0;j<queue.length;j++)for(const i of neighbours(queue[j]))if(!seen.has(i)){seen.add(i);queue.push(i);}
const targets=[];
for(let edge=0;edge<P.length;edge++){
 const a=P[edge],b=P[(edge+1)%P.length],L=Math.hypot(b[0]-a[0],b[1]-a[1]);
 for(let t=.5;t<L;t++){
  const p=a.map((v,k)=>v+(b[k]-v)*t/L),near=nearest(p,queue);
  targets.push({edge,metre:Math.floor(t),boundary:p,point:at(near.i),distance:near.d,i:near.i});
 }
}
function search(a,b){
 const q=[a],prev=new Map([[a,null]]);
 for(let j=0;j<q.length&&!prev.has(b);j++)for(const i of neighbours(q[j]))if(seen.has(i)&&!prev.has(i)){prev.set(i,q[j]);q.push(i);}
 if(!prev.has(b))throw Error('disconnected perimeter path');const out=[];
 for(let i=b;i!==null;i=prev.get(i))out.push(i);return out.reverse();
}
const indices=[targets[0].i];
const clearSegment=(a,b)=>{
 const A=at(a),B=at(b),steps=Math.ceil(Math.hypot(B[0]-A[0],B[1]-A[1])/.05);
 for(let i=0;i<=steps;i++){
  const t=steps?i/steps:0,x=A[0]+(B[0]-A[0])*t,z=A[1]+(B[1]-A[1])*t;
  if(!pointIn(P,x,z)||ctx.surfaceY(x,z,2.08)>2.3||ctx.block(x,z,radius)||playerBlocked(x,z,2.08,radius))return false;
 }return true;
};
for(const t of [...targets.slice(1),targets[0]]){
 const leg=search(indices.at(-1),t.i);
 // Keep every metre's selected target, while replacing grid stair-steps with
 // continuously collision-checked straight input segments between targets.
 for(let i=0;i<leg.length-1;){let j=leg.length-1;while(j>i+1&&!clearSegment(leg[i],leg[j]))j--;indices.push(leg[j]);i=j;}
}
// Remove immediate retraces to redundant nearest-point samples, but keep every
// selected target in the route. Straight grid runs may be compressed safely.
const points=indices.map(at),route=[];
for(let i=0;i<points.length;i++){
 const a=points[i-1],b=points[i],c=points[i+1];
 if(!a||!c||(b[0]-a[0])*(c[1]-b[1])!==(b[1]-a[1])*(c[0]-b[0])||(b[0]-a[0])*(c[0]-b[0])+(b[1]-a[1])*(c[1]-b[1])<=0)route.push(b);
}
const length=route.slice(1).reduce((s,p,i)=>s+Math.hypot(p[0]-route[i][0],p[1]-route[i][1]),0);
const out={step,radius,connectedNodes:seen.size,length,targets:targets.map(({i,...r})=>r),route};
fs.writeFileSync(process.argv[2]||'E/fence-walk.json',JSON.stringify(out));
console.log(JSON.stringify({connectedNodes:seen.size,length,waypoints:route.length,metres:targets.length,maxInwardDistance:Math.max(...targets.map(t=>t.distance))}));
