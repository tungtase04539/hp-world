// Pure metre geometry shared only by offline preparation tools.
export const distance = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
export function boundsOf(pts) {
  let minX=Infinity,minZ=Infinity,maxX=-Infinity,maxZ=-Infinity;
  for (const [x,z] of pts) {minX=Math.min(minX,x);minZ=Math.min(minZ,z);maxX=Math.max(maxX,x);maxZ=Math.max(maxZ,z);}
  return {minX,maxX,minZ,maxZ};
}
export function overlap(a,b) {return a.minX<=b.maxX&&a.maxX>=b.minX&&a.minZ<=b.maxZ&&a.maxZ>=b.minZ;}
export function contains(b,x,z) {return x>=b.minX&&x<=b.maxX&&z>=b.minZ&&z<=b.maxZ;}
export function worldStatus(pts,world) {
  const b=boundsOf(pts);
  return !overlap(b,world)?'out':contains(world,b.minX,b.minZ)&&contains(world,b.maxX,b.maxZ)?'in':'partial';
}
export function pointSegment(p,a,b) {
  const dx=b[0]-a[0],dz=b[1]-a[1],l=dx*dx+dz*dz;
  const t=l?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/l)):0;
  return {point:[a[0]+t*dx,a[1]+t*dz],distance:Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dz)};
}
export function segmentIntersection(a,b,c,d) {
  const dx=b[0]-a[0],dz=b[1]-a[1],ex=d[0]-c[0],ez=d[1]-c[1],den=dx*ez-dz*ex;
  if(Math.abs(den)<1e-10)return null;
  const t=((c[0]-a[0])*ez-(c[1]-a[1])*ex)/den,u=((c[0]-a[0])*dz-(c[1]-a[1])*dx)/den;
  return t>=0&&t<=1&&u>=0&&u<=1?[a[0]+t*dx,a[1]+t*dz]:null;
}
export function* sampleLine(pts,step=10) {
  for(let i=1;i<pts.length;i++) {const a=pts[i-1],b=pts[i],l=distance(a,b);for(let s=0;s<l;s+=step){const t=s/l;yield [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];}}
}
export function midpoint(pts) {
  let total=0;for(let i=1;i<pts.length;i++)total+=distance(pts[i-1],pts[i]);let left=total/2;
  for(let i=1;i<pts.length;i++){const l=distance(pts[i-1],pts[i]);if(left<=l){const t=l?left/l:0;return [pts[i-1][0]+(pts[i][0]-pts[i-1][0])*t,pts[i-1][1]+(pts[i][1]-pts[i-1][1])*t];}left-=l;}return pts[0];
}
export function clipSegment(a,b,box) {
  let t0=0,t1=1;const dx=b[0]-a[0],dz=b[1]-a[1];
  for(const [p,q] of [[-dx,a[0]-box.minX],[dx,box.maxX-a[0]],[-dz,a[1]-box.minZ],[dz,box.maxZ-a[1]]]) {
    if(p===0){if(q<0)return null;continue;}const t=q/p;
    if(p<0){if(t>t1)return null;t0=Math.max(t0,t);}else{if(t<t0)return null;t1=Math.min(t1,t);}
  }
  return [[a[0]+dx*t0,a[1]+dz*t0],[a[0]+dx*t1,a[1]+dz*t1]];
}
export function clipLine(pts,box) {
  const parts=[];let run=[];const flush=()=>{if(run.length>=2)parts.push(run);run=[];};
  for(let i=1;i<pts.length;i++){const c=clipSegment(pts[i-1],pts[i],box);if(!c){flush();continue;}if(run.length&&distance(run.at(-1),c[0])>1e-7)flush();if(!run.length)run.push(c[0]);run.push(c[1]);}flush();return parts;
}
// Split exactly at cell edges; midpoint determines ownership, including on grid lines.
export function* gridSegments(pts,tile=450) {
  for(let i=1;i<pts.length;i++){
    const a=pts[i-1],b=pts[i],ts=[0,1];
    for(let axis=0;axis<2;axis++){const d=b[axis]-a[axis];if(!d)continue;for(let k=Math.floor(Math.min(a[axis],b[axis])/tile)+1;k*tile<Math.max(a[axis],b[axis]);k++){const t=(k*tile-a[axis])/d;if(t>0&&t<1)ts.push(t);}}
    ts.sort((x,y)=>x-y);
    for(let j=1;j<ts.length;j++){const u=ts[j-1],v=ts[j];if(v-u<1e-12)continue;const p=[a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u],q=[a[0]+(b[0]-a[0])*v,a[1]+(b[1]-a[1])*v],m=[(p[0]+q[0])/2,(p[1]+q[1])/2];yield {p,q,len:distance(p,q),key:`${Math.floor(m[0]/tile)},${Math.floor(m[1]/tile)}`,mid:m};}
  }
}
export function polygonCentroid(ring) {
  let area=0,x=0,z=0;for(let i=0;i<ring.length;i++){const a=ring[i],b=ring[(i+1)%ring.length],c=a[0]*b[1]-b[0]*a[1];area+=c;x+=(a[0]+b[0])*c;z+=(a[1]+b[1])*c;}
  return Math.abs(area)>1e-9?[x/(3*area),z/(3*area)]:ring.length?[ring.reduce((s,p)=>s+p[0],0)/ring.length,ring.reduce((s,p)=>s+p[1],0)/ring.length]:null;
}
// A source segment is within radius of a target polyline exactly when its parameter
// interval is covered by the union of target segment capsules (rectangle + end disks).
function diskInterval(a,b,c,r) {
  const dx=b[0]-a[0],dz=b[1]-a[1],ux=a[0]-c[0],uz=a[1]-c[1],A=dx*dx+dz*dz;
  if(!A)return Math.hypot(ux,uz)<=r?[0,1]:null;
  const B=2*(ux*dx+uz*dz),C=ux*ux+uz*uz-r*r,D=B*B-4*A*C;
  if(D<0)return null;const root=Math.sqrt(D),lo=Math.max(0,(-B-root)/(2*A)),hi=Math.min(1,(-B+root)/(2*A));return lo<=hi?[lo,hi]:null;
}
function slabInterval(lo,hi,value,delta,min,max) {
  if(!delta)return value>=min&&value<=max?[lo,hi]:null;
  let a=(min-value)/delta,b=(max-value)/delta;if(a>b)[a,b]=[b,a];lo=Math.max(lo,a);hi=Math.min(hi,b);return lo<=hi?[lo,hi]:null;
}
export function polylineWithin(source,target,radius) {
  if(!source.length||!target.length)return false;
  if(source.length===1)return target.slice(1).some((b,i)=>pointSegment(source[0],target[i],b).distance<=radius);
  for(let i=1;i<source.length;i++){
    const a=source[i-1],b=source[i],intervals=[];
    for(let j=1;j<target.length;j++){
      const c=target[j-1],d=target[j],len=distance(c,d),ex=len?(d[0]-c[0])/len:0,ez=len?(d[1]-c[1])/len:0;
      for(const center of [c,d]){const interval=diskInterval(a,b,center,radius);if(interval)intervals.push(interval);}
      if(!len)continue;
      const ux=(a[0]-c[0])*ex+(a[1]-c[1])*ez,ud=(b[0]-a[0])*ex+(b[1]-a[1])*ez;
      const vx=-(a[0]-c[0])*ez+(a[1]-c[1])*ex,vd=-(b[0]-a[0])*ez+(b[1]-a[1])*ex;
      let interval=slabInterval(0,1,ux,ud,0,len);if(interval)interval=slabInterval(...interval,vx,vd,-radius,radius);if(interval)intervals.push(interval);
    }
    intervals.sort((x,y)=>x[0]-y[0]);let end=0,covered=false;
    for(const [lo,hi] of intervals){if(lo>end+1e-10)break;end=Math.max(end,hi);if(end>=1-1e-10){covered=true;break;}}
    if(!covered)return false;
  }
  return true;
}
