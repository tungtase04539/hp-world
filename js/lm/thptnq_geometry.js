// Polygon operations in metres. No world positions live in this helper.
import * as THREE from 'three';
export const add=(a,b)=>a.map((v,i)=>v+b[i]);
export const sub=(a,b)=>a.map((v,i)=>v-b[i]);
export const mul=(p,s)=>p.map(v=>v*s);
export const dot=(a,b)=>a[0]*b[0]+a[1]*b[1];
export const unit=p=>mul(p,1/Math.hypot(...p));
export const centre=P=>mul(P.reduce((a,p)=>add(a,p),[0,0]),1/P.length);
export const signedArea=P=>P.reduce((s,p,i)=>{const q=P[(i+1)%P.length];return s+p[0]*q[1]-p[1]*q[0];},0)/2;
export const inside=(p,P)=>{let yes=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const a=P[i],b=P[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])yes=!yes;}return yes;};
export function clip(P,f,positive=true){
  const Q=[];if(!P.length)return Q;
  for(let i=0;i<P.length;i++){
    const a=P[i],b=P[(i+1)%P.length],fa=f(a)*(positive?1:-1),fb=f(b)*(positive?1:-1);
    if(fa>=-1e-9)Q.push(a);
    if((fa>1e-9&&fb< -1e-9)||(fa< -1e-9&&fb>1e-9))Q.push(add(a,mul(sub(b,a),fa/(fa-fb))));
  }
  return Q.filter((p,i)=>Math.hypot(...sub(p,Q[(i+Q.length-1)%Q.length]))>1e-7);
}
export function triangles(P){
  return THREE.ShapeUtils.triangulateShape(P.map(p=>new THREE.Vector2(...p)),[]).map(t=>t.map(i=>P[i]));
}
// Subtract an arbitrary polygon by its non-overlapping earcut triangles.
export function difference(polys,holes){
  let out=polys;
  for(const H of holes)for(const tri of triangles(H)){
    const C=signedArea(tri)>0?tri:tri.slice().reverse(),next=[];
    for(const P of out){let rest=P;
      for(let i=0;i<3&&rest.length>=3;i++){
        const a=C[i],b=C[(i+1)%3],v=sub(b,a),f=p=>v[0]*(p[1]-a[1])-v[1]*(p[0]-a[0]);
        const outside=clip(rest,f,false);if(outside.length>=3&&Math.abs(signedArea(outside))>1e-8)next.push(outside);
        rest=clip(rest,f,true);
      }
    }out=next;
  }return out;
}
export function basis(a,b){const u=unit(sub(b,a));return {a,u,n:[-u[1],u[0]],L:Math.hypot(...sub(b,a))};}
export const at=(f,u,v)=>add(f.a,add(mul(f.u,u),mul(f.n,v)));
export const uv=(f,p)=>[dot(sub(p,f.a),f.u),dot(sub(p,f.a),f.n)];
export const rect=(f,u0,u1,v0,v1)=>[[u0,v0],[u1,v0],[u1,v1],[u0,v1]].map(p=>at(f,...p));
export function edgeStrip(a,b,depth=.18){const f=basis(a,b);return rect(f,0,f.L,0,depth);}
