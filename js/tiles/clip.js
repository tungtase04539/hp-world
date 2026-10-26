// Sutherland-Hodgman clip on XZ, preserving interpolated height.
export function clipTriangle(triangle,bbox) {
  let p=triangle;
  for(const [axis,value,sign]of [[0,bbox[0],1],[0,bbox[2],-1],[2,bbox[1],1],[2,bbox[3],-1]]) {
    const next=[];
    for(let i=0;i<p.length;i++) {
      const a=p[i],b=p[(i+1)%p.length],ia=(a[axis]-value)*sign>=0,ib=(b[axis]-value)*sign>=0;
      if(ia)next.push(a);
      if(ia!==ib){const t=(value-a[axis])/(b[axis]-a[axis]);next.push(a.map((v,j)=>v+(b[j]-v)*t));}
    }
    p=next;if(!p.length)break;
  }
  const out=[];for(let i=1;i<p.length-1;i++)out.push(...p[0],...p[i],...p[i+1]);return out;
}

// Subtract a convex XZ road rectangle from a polygon, retaining interpolated Y.
// Each outside fragment is final; only the remaining inside piece advances to
// the next half-plane. This avoids sampling slivers through crossing streets.
export function subtractConvex(polygon,ring){
 const area=ring.reduce((s,a,i)=>{const b=ring[(i+1)%ring.length];return s+a[0]*b[1]-b[0]*a[1];},0);
 const sign=area>=0?1:-1,out=[];let pending=polygon;
 for(let k=0;k<ring.length&&pending.length;k++){
  const a=ring[k],b=ring[(k+1)%ring.length];
  const side=p=>sign*((b[0]-a[0])*(p[2]-a[1])-(b[1]-a[1])*(p[0]-a[0]));
  const inside=[],outside=[];
  for(let i=0;i<pending.length;i++){
   const p=pending[i],q=pending[(i+1)%pending.length],dp=side(p),dq=side(q);
   (dp>=0?inside:outside).push(p);
   if((dp>=0)!==(dq>=0)){
    const t=dp/(dp-dq),v=p.map((x,j)=>x+(q[j]-x)*t);inside.push(v);outside.push(v);
   }
  }
  if(outside.length>=3)out.push(outside);pending=inside;
 }
 return out;
}
