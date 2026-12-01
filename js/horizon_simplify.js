// Height-binned footprint proxies for packed, non-indexed worker buffers.
// Roof hulls close onto a buried skirt apex, retaining complete building bodies.
export const HZ_SIMPLIFY_VERSION='hz-simplify/1';

function hull(points){
  const sorted=[...new Map(points.map(p=>[`${p[0]},${p[1]}`,p])).values()].sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  if(sorted.length<3)return [];
  const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  const half=list=>{const out=[];for(const p of list){while(out.length>1&&cross(out.at(-2),out.at(-1),p)<=0)out.pop();out.push(p);}return out;};
  const a=half(sorted),b=half([...sorted].reverse());a.pop();b.pop();return [...a,...b];
}

function hullDistance(a,b){
  const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  const inside=(p,h)=>h.every((v,i)=>cross(v,h[(i+1)%h.length],p)>=-1e-6);
  if(inside(a[0],b)||inside(b[0],a))return 0;
  const pointSegment=(p,a,b)=>{const x=b[0]-a[0],z=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*x+(p[1]-a[1])*z)/(x*x+z*z)));return Math.hypot(p[0]-a[0]-t*x,p[1]-a[1]-t*z);};
  let best=Infinity;
  for(let i=0;i<a.length;i++)for(let j=0;j<b.length;j++){
    const p=a[i],q=a[(i+1)%a.length],r=b[j],s=b[(j+1)%b.length];
    if(cross(p,q,r)*cross(p,q,s)<=0&&cross(r,s,p)*cross(r,s,q)<=0&&Math.max(Math.min(p[0],q[0]),Math.min(r[0],s[0]))<=Math.min(Math.max(p[0],q[0]),Math.max(r[0],s[0]))+1e-6&&Math.max(Math.min(p[1],q[1]),Math.min(r[1],s[1]))<=Math.min(Math.max(p[1],q[1]),Math.max(r[1],s[1]))+1e-6)return 0;
    best=Math.min(best,pointSegment(p,r,s),pointSegment(q,r,s),pointSegment(r,p,q),pointSegment(s,p,q));
  }
  return best;
}

export function simplifyHorizonGroup(buffers, {ring, maxError=3}={}){
  const srcTris=Number.isSafeInteger(buffers?.n)&&buffers.n>=0?buffers.n/3:0;
  const fallback=()=>({...buffers,srcTris,outTris:srcTris,maxErrorM:0});
  if(!Number.isInteger(ring)||ring<0||ring>3||!Number.isFinite(maxError)||maxError<=0)return fallback();
  const n=buffers?.n,b=buffers?.b,core=buffers?.core;
  if(!Number.isSafeInteger(n)||n<0||n%3||!(b instanceof ArrayBuffer)||b.byteLength!==4+n*18||!(core instanceof Uint8Array)||core.length!==n)return fallback();
  if(new DataView(b).getUint32(0,true)!==n)return fallback();
  const pos=new Float32Array(b,4,n*3),normal=new Int8Array(b,4+n*12,n*3),color=new Uint8Array(b,4+n*15,n*3);
  for(const value of pos)if(!Number.isFinite(value))return fallback();
  if(!n)return fallback();

  // Exact shared vertices recover the baked building components without tile
  // metadata. A triangle with even one protected vertex is copied in full.
  const count=n/3,parent=new Int32Array(count),vertices=new Map(),retained=[];
  parent.fill(-1);
  const find=i=>{let root=i;while(parent[root]!==root)root=parent[root];while(parent[i]!==i){const next=parent[i];parent[i]=root;i=next;}return root;};
  for(let t=0;t<count;t++){
    const i=t*3;
    if(core[i]||core[i+1]||core[i+2]){retained.push(t);continue;}
    parent[t]=t;
    for(let j=0;j<3;j++){
      const k=(i+j)*3,key=`${pos[k]},${pos[k+1]},${pos[k+2]}`,old=vertices.get(key);
      if(old===undefined)vertices.set(key,t);
      else {const a=find(t),b=find(old);if(a!==b)parent[Math.max(a,b)]=Math.min(a,b);}
    }
  }
  const components=new Map();
  for(let t=0;t<count;t++)if(parent[t]>=0){const root=find(t);if(!components.has(root))components.set(root,[]);components.get(root).push(t);}

  // Only ring zero pairs nearby forms (at most two per proxy). Farther rings
  // retain individual footprints. Height ranges use terrain-adjusted vertices.
  const buckets=new Map(),waiting=new Map(),cell=64,span=2*maxError-1e-4;
  let componentId=0,culledError=0;
  for(const triangles of components.values()){
    const points=[],roofColor=[0,0,0],wallColor=[0,0,0];let lo=Infinity,hi=-Infinity,bottom=Infinity,roofs=0,walls=0,x=0,z=0;
    for(const t of triangles)for(let j=0;j<3;j++){
      const k=(t*3+j)*3;bottom=Math.min(bottom,pos[k+1]);
      if(normal[k+1]>=89){points.push([pos[k],pos[k+2]]);lo=Math.min(lo,pos[k+1]);hi=Math.max(hi,pos[k+1]);x+=pos[k];z+=pos[k+2];roofs++;for(let c=0;c<3;c++)roofColor[c]+=color[k+c];}
      else {walls++;for(let c=0;c<3;c++)wallColor[c]+=color[k+c];}
    }
    // These flat patches are already painted in the land raster. Elevated
    // ground and bridge decks stay authored; discarded height is <= maxError.
    if(!walls){if(roofs&&Math.max(Math.abs(lo),Math.abs(hi))<=maxError)culledError=Math.max(culledError,Math.abs(lo),Math.abs(hi));else for(const t of triangles)retained.push(t);continue;}
    if(!roofs||hi-lo>span){for(const t of triangles)retained.push(t);continue;}
    const outline=hull(points),bx=Math.floor(x/roofs/cell),bz=Math.floor(z/roofs/cell),height=Math.floor((hi+lo)/2/(2*maxError));
    if(outline.length<3){for(const t of triangles)retained.push(t);continue;}
    let bucket=null,best=maxError+1e-6;
    for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++)for(const candidate of waiting.get(`${bx+dx},${bz+dz},${height}`)||[]){
      if(ring!==0||candidate.members!==1||Math.max(candidate.hi,hi)-Math.min(candidate.lo,lo)>span)continue;
      const distance=hullDistance(outline,candidate.outline);if(distance<best){best=distance;bucket=candidate;}
    }
    if(!bucket){
      bucket={triangles:[],points:[],lo,hi,bottom,roofColor:[0,0,0],wallColor:[0,0,0],roofs:0,walls:0,members:0,outline};
      const key=`${bx},${bz},${height}`;let list=waiting.get(key);if(!list)waiting.set(key,list=[]);list.push(bucket);buckets.set(String(componentId++),[bucket]);
    }
    bucket.members++;
    for(const t of triangles)bucket.triangles.push(t);for(const p of points)bucket.points.push(p);bucket.lo=Math.min(bucket.lo,lo);bucket.hi=Math.max(bucket.hi,hi);bucket.bottom=Math.min(bucket.bottom,bottom);
    bucket.roofs+=roofs;bucket.walls+=walls;for(let c=0;c<3;c++){bucket.roofColor[c]+=roofColor[c];bucket.wallColor[c]+=wallColor[c];}
  }
  const proxyPos=[],proxyNormal=[],proxyColor=[];let maxErrorM=culledError;
  const emit=(a,b,c,n,col)=>{for(const p of [a,b,c]){proxyPos.push(...p);proxyNormal.push(...n);proxyColor.push(...col);}};
  for(const list of buckets.values())for(const bucket of list){
    const outline=hull(bucket.points),top=Math.fround((bucket.lo+bucket.hi)/2),bottom=Math.fround(bucket.bottom),error=Math.max(Math.abs(top-bucket.lo),Math.abs(top-bucket.hi));
    const walls=outline.length,triangles=outline.length-2+walls;
    if(outline.length<3||top<=bottom||triangles>=bucket.triangles.length||error>maxError){for(const t of bucket.triangles)retained.push(t);continue;}
    const cx=outline.reduce((s,p)=>s+p[0],0)/outline.length,cz=outline.reduce((s,p)=>s+p[1],0)/outline.length;
    let radius=0;for(const p of outline)radius=Math.max(radius,Math.hypot(p[0]-cx,p[1]-cz));
    // One triangle per side replaces the two-triangle vertical quad. Burying
    // the shared apex limits the visible ground inset to min(.5, maxError) m.
    const apex=[Math.fround(cx),Math.fround(bottom-Math.max(16,radius*(top-bottom)/Math.min(.5,maxError))),Math.fround(cz)];
    if(!apex.every(Number.isFinite)){for(const t of bucket.triangles)retained.push(t);continue;}
    const roof=bucket.roofColor.map(v=>Math.round(v/bucket.roofs)),wall=bucket.walls?bucket.wallColor.map(v=>Math.round(v/bucket.walls)):roof;
    const at=(p,y)=>[p[0],y,p[1]];
    for(let i=1;i+1<outline.length;i++)emit(at(outline[0],top),at(outline[i+1],top),at(outline[i],top),[0,127,0],roof);
    for(let i=0;i<outline.length;i++){
      const a=at(outline[i],top),b=at(outline[(i+1)%outline.length],top),u=b.map((v,k)=>v-a[k]),v=apex.map((q,k)=>q-a[k]),cross=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],length=Math.hypot(...cross),normal=cross.map(q=>Math.round(q/length*127));
      emit(a,b,apex,normal,wall);
    }
    maxErrorM=Math.max(maxErrorM,error);
  }
  // Keep source triangles in their original relative order, including mixed
  // core flags, signed normals and colours. Only proxy vertices have new data.
  retained.sort((a,b)=>a-b);
  const outN=retained.length*3+proxyPos.length/3;
  if(outN>=n)return fallback();
  const out=new ArrayBuffer(4+outN*18),outCore=new Uint8Array(outN);
  new DataView(out).setUint32(0,outN,true);
  const outPos=new Float32Array(out,4,outN*3),outNormal=new Int8Array(out,4+outN*12,outN*3),outColor=new Uint8Array(out,4+outN*15,outN*3);
  let cursor=0;
  for(const t of retained){const start=t*9;outPos.set(pos.subarray(start,start+9),cursor*3);outNormal.set(normal.subarray(start,start+9),cursor*3);outColor.set(color.subarray(start,start+9),cursor*3);outCore.set(core.subarray(t*3,t*3+3),cursor);cursor+=3;}
  outPos.set(proxyPos,cursor*3);outNormal.set(proxyNormal,cursor*3);outColor.set(proxyColor,cursor*3);
  // Source bounds plus the roof-height allowance cover the visible proxy and
  // protected forms. Buried apex vertices must not inflate frustum residency.
  // Only four numbers cross to the main thread, never source triangles.
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(let i=0;i<n;i++)for(let k=0;k<3;k++){min[k]=Math.min(min[k],pos[i*3+k]);max[k]=Math.max(max[k],pos[i*3+k]);}
  const center=min.map((v,k)=>(v+max[k])/2);let radiusSq=0;
  for(let i=0;i<n;i++){const x=pos[i*3]-center[0],y=pos[i*3+1]-center[1],z=pos[i*3+2]-center[2];radiusSq=Math.max(radiusSq,x*x+y*y+z*z);}
  // maxErrorM bounds roof quantization and discarded flat-patch heights.
  return {n:outN,b:out,core:outCore,srcTris,outTris:outN/3,maxErrorM,bounds:{center,radius:Math.sqrt(radiusSq)+maxError}};
}
