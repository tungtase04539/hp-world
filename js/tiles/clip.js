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
