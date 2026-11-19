// ROADCLEAR1. Pure geometry rules shared by decorative spawners and paving.
import { bridgeSurfaceSegments } from './bridge_clearance.js';

// Test the whole footprint, including the middle of long decorative bars. A
// corner-only test misses a lane crossing a bar whose ends are both in a park.
export function roadBoxFits(x, z, halfX, halfZ, hit, margin = .12) {
  const hx = Math.abs(halfX) + margin, hz = Math.abs(halfZ) + margin;
  const nx = Math.max(1, Math.ceil(hx * 2 / .15)), nz = Math.max(1, Math.ceil(hz * 2 / .15));
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++)
    if (hit(x - hx + 2 * hx * i / nx, z - hz + 2 * hz * j / nz)) return false;
  return true;
}

const fields = [['position', 3], ['normal', 3], ['uv', 2], ['aSurf', 4], ['aZeb', 2]];
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
function split(poly, plane) {
  const inside = [], outside = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], da = plane(a), db = plane(b);
    (da >= 0 ? inside : outside).push(a);
    if ((da < 0) !== (db < 0)) { const v = mix(a, b, da / (da - db)); inside.push(v); outside.push(v); }
  }
  return { inside, outside };
}
const area3 = (a, b, c) => {
  const u = [b[0]-a[0],b[1]-a[1],b[2]-a[2]], v = [c[0]-a[0],c[1]-a[1],c[2]-a[2]];
  return Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]);
};
function prism(s) {
  const dx=s.b[0]-s.a[0],dz=s.b[1]-s.a[1],length=Math.hypot(dx,dz);
  if(length<1e-8)return null;
  const ux=dx/length,uz=dz/length,half=s.half-1+.02,slope=(s.b[2]-s.a[2])/length;
  const along=p=>(p[0]-s.a[0])*ux+(p[2]-s.a[1])*uz;
  const across=p=>-(p[0]-s.a[0])*uz+(p[2]-s.a[1])*ux;
  const height=p=>s.a[2]+slope*along(p);
  return { planes:[p=>along(p)+.02,p=>length+.02-along(p),p=>half-across(p),p=>half+across(p),p=>p[1]-height(p)+.04,p=>height(p)+.5-p[1]],height };
}

// Subtract every deck prism from emitted paving triangles. Interpolate ALL
// attributes and keep untouched buffers by identity. Roads/markings are never
// passed here. Height planes retain legitimate sidewalks under elevated decks.
export function clipBridgePaving(g) {
  if (!g?.position?.length) return g;
  let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity;
  for(let i=0;i<g.position.length;i+=3){x0=Math.min(x0,g.position[i]);x1=Math.max(x1,g.position[i]);z0=Math.min(z0,g.position[i+2]);z1=Math.max(z1,g.position[i+2]);}
  const segments=bridgeSurfaceSegments(x0,z0,x1,z1).map(prism).filter(Boolean);
  if(!segments.length)return g;
  const out=Object.fromEntries(fields.map(([name])=>[name,[]]));out.index=[];
  let changed=false,removed=0,vc=0;
  const emit=(a,b,c)=>{
    if(area3(a,b,c)<1e-8)return;
    for(const v of [a,b,c]){let at=0;for(const [name,n]of fields){out[name].push(...v.slice(at,at+n));at+=n;}out.index.push(vc++);}
  };
  for(let i=0;i<g.index.length;i+=3){
    const original=[0,1,2].map(k=>{const id=g.index[i+k];return fields.flatMap(([name,n])=>Array.from(g[name].subarray(id*n,id*n+n)));});
    let pieces=[original];
    for(const {planes}of segments){
      const next=[];
      for(const poly of pieces){
        // Most tile triangles are far from this segment. A separating plane
        // avoids allocations and, critically, preserves their original values.
        if(planes.some(p=>poly.every(v=>p(v)<0))){next.push(poly);continue;}
        let remaining=poly;const outside=[];
        for(const plane of planes){const parts=split(remaining,plane);if(parts.outside.length>=3)outside.push(parts.outside);remaining=parts.inside;if(remaining.length<3)break;}
        if(remaining.length>=3&&remaining.slice(1,-1).some((v,k)=>area3(remaining[0],v,remaining[k+2])>1e-8)){
          changed=true;removed++;next.push(...outside);
        }else next.push(poly);
      }
      pieces=next;if(!pieces.length)break;
    }
    for(const poly of pieces)for(let j=1;j+1<poly.length;j++)emit(poly[0],poly[j],poly[j+1]);
  }
  if(!changed)return g;
  const result=Object.fromEntries(fields.map(([name])=>[name,Float32Array.from(out[name])]));
  result.index=(vc>65535?Uint32Array:Uint16Array).from(out.index);
  result.roadclear={removedPieces:removed,trianglesBefore:g.index.length/3,trianglesAfter:out.index.length/3};
  return result;
}

// ROADCLEAR2: the rendered road triangles are the kerb authority, including
// junction fillets, snapped mouths and the asphalt between parallel ribbons.
// Keep this index local to one world; callers explicitly register paving with it.
export function createCarriagewayClipper(tiles) {
  const cell = 16, grid = new Map(), records = [];
  const key = (x, z) => x + ',' + z;
  for (const tile of tiles.values()) {
    const g = tile.roads;
    if (!g) continue;
    for (let i = 0; i < g.index.length; i += 3) {
      const ids = [g.index[i], g.index[i + 1], g.index[i + 2]];
      if (g.aSurf[ids[0] * 4] > 1) continue; // pedestrian paving is not a carriageway
      const t = ids.map(id => Array.from(g.position.subarray(id * 3, id * 3 + 3)));
      const [a, b, c] = t, signed = (b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]);
      if (signed >= -1e-8) continue;
      const x0=Math.min(a[0],b[0],c[0]),x1=Math.max(a[0],b[0],c[0]),z0=Math.min(a[2],b[2],c[2]),z1=Math.max(a[2],b[2],c[2]);
      const height = p => a[1] + ((p[0]-a[0])*(c[2]-a[2])-(p[2]-a[2])*(c[0]-a[0]))/signed*(b[1]-a[1])
        + ((b[0]-a[0])*(p[2]-a[2])-(b[2]-a[2])*(p[0]-a[0]))/signed*(c[1]-a[1]);
      const planes=t.map((p,j)=>{const q=t[(j+1)%3],dx=q[0]-p[0],dz=q[2]-p[2];return v=>dz*(v[0]-p[0])-dx*(v[2]-p[2]);});
      const r={x0,x1,z0,z1,planes,height}; records.push(r);
      for(let x=Math.floor(x0/cell);x<=Math.floor(x1/cell);x++)for(let z=Math.floor(z0/cell);z<=Math.floor(z1/cell);z++){
        const k=key(x,z);if(!grid.has(k))grid.set(k,[]);grid.get(k).push(r);
      }
    }
  }
  const near=(x0,z0,x1,z1)=>{
    const found=new Set();
    for(let x=Math.floor(x0/cell);x<=Math.floor(x1/cell);x++)for(let z=Math.floor(z0/cell);z<=Math.floor(z1/cell);z++)
      for(const r of grid.get(key(x,z))||[])if(r.x1>=x0&&r.x0<=x1&&r.z1>=z0&&r.z0<=z1)found.add(r);
    return found;
  };
  const roadAt=(x,z,y)=>{
    const p=[x,y,z];
    for(const r of grid.get(key(Math.floor(x/cell),Math.floor(z/cell)))||[])
      if(r.planes.every(f=>f(p)>=-1e-8)&&y>=r.height(p)-.5&&y<=r.height(p)+.8)return r.height(p);
    return null;
  };
  function clip(g, { schema = fields, kerb = false } = {}) {
    if(!g?.position?.length)return g;
    const output=Object.fromEntries(schema.map(([name])=>[name,[]]));output.index=[];
    const read=id=>schema.flatMap(([name,n])=>Array.from(g[name].subarray(id*n,id*n+n)));
    let changed=false,removed=0,count=0;
    const edges=new Map();
    const pointKey=v=>[v[0],v[1],v[2]].map(n=>Math.round(n*10000)).join(',');
    const edgeKey=(a,b)=>{const ka=pointKey(a),kb=pointKey(b);return ka<kb?ka+'|'+kb:kb+'|'+ka;};
    const topEdges=new Map();
    if(kerb)for(let i=0;i<g.index.length;i+=3){
      const tri=[read(g.index[i]),read(g.index[i+1]),read(g.index[i+2])];
      if(tri.some(v=>v[4]<.9))continue;
      for(let j=0;j<3;j++){const k=edgeKey(tri[j],tri[(j+1)%3]);topEdges.set(k,(topEdges.get(k)||0)+1);}
    }
    const emit=(a,b,c)=>{
      if(area3(a,b,c)<1e-8)return;
      for(const v of [a,b,c]){let at=0;for(const [name,n]of schema){output[name].push(...v.slice(at,at+n));at+=n;}output.index.push(count++);}
    };
    const cutEdge=(a,b,original)=>{
      if(!kerb||a[4]<.9||b[4]<.9)return;
      const dx=b[0]-a[0],dz=b[2]-a[2],L=Math.hypot(dx,dz);if(L<1e-4)return;
      // Existing boundary faces are clipped along with the top. Do not put a
      // second coplanar curb over them; only close newly exposed boundaries.
      for(let j=0;j<3;j++){
        const p=original[j],q=original[(j+1)%3];if(topEdges.get(edgeKey(p,q))!==1)continue;
        const ex=q[0]-p[0],ez=q[2]-p[2],length=Math.hypot(ex,ez);
        if(length>1e-8&&[a,b].every(v=>Math.abs(ex*(v[2]-p[2])-ez*(v[0]-p[0]))/length<1e-5))return;
      }
      const x=(a[0]+b[0])/2,z=(a[2]+b[2])/2,y=(a[1]+b[1])/2,nx=-dz/L,nz=dx/L;
      const left=roadAt(x+nx*.002,z+nz*.002,y),right=roadAt(x-nx*.002,z-nz*.002,y);
      if((left===null)===(right===null))return;
      const h=left??right;if(y-h<.02||y-h>.6)return;
      const k=edgeKey(a,b);
      if(!edges.has(k))edges.set(k,{a,b,nx:nx*(left!==null?1:-1),nz:nz*(left!==null?1:-1),h,L});
    };
    for(let i=0;i<g.index.length;i+=3){
      const original=[read(g.index[i]),read(g.index[i+1]),read(g.index[i+2])];
      const x0=Math.min(...original.map(v=>v[0])),x1=Math.max(...original.map(v=>v[0])),z0=Math.min(...original.map(v=>v[2])),z1=Math.max(...original.map(v=>v[2]));
      let pieces=[original],touched=false;
      for(const r of near(x0,z0,x1,z1)){
        const planes=[...r.planes,p=>p[1]-r.height(p)+.5,p=>r.height(p)+.8-p[1]],next=[];
        for(const poly of pieces){
          if(planes.some(p=>poly.every(v=>p(v)<=1e-9))){next.push(poly);continue;}
          let remaining=poly;const outside=[];
          for(const plane of planes){const s=split(remaining,plane);if(s.outside.length>=3)outside.push(s.outside);remaining=s.inside;if(remaining.length<3)break;}
          if(remaining.length>=3&&remaining.slice(1,-1).some((v,k)=>area3(remaining[0],v,remaining[k+2])>1e-8)){
            changed=true;touched=true;removed++;next.push(...outside);
          }else next.push(poly);
        }
        pieces=next;if(!pieces.length)break;
      }
      for(const poly of pieces){
        if(touched)for(let j=0;j<poly.length;j++)cutEdge(poly[j],poly[(j+1)%poly.length],original);
        for(let j=1;j+1<poly.length;j++)emit(poly[0],poly[j],poly[j+1]);
      }
    }
    if(!changed)return g;
    // Close freshly exposed kerbs down to the actual asphalt. These faces have
    // zero horizontal area; they cannot hide an uncut paving patch or make a gap.
    for(const {a,b,nx,nz,h,L}of edges.values()){
      const v=(p,y,u)=>[p[0],y,p[2],nx,0,nz,u,y-h,6,512,0,0,-1e4,1e4];
      const A=v(a,a[1],0),B=v(b,b[1],L),C=v(b,h,L),D=v(a,h,0);
      const facing=(B[2]-A[2])*(C[1]-A[1])-(B[1]-A[1])*(C[2]-A[2]);
      const dot=facing*nx+((B[1]-A[1])*(C[0]-A[0])-(B[0]-A[0])*(C[1]-A[1]))*nz;
      if(dot<0){emit(A,B,C);emit(A,C,D);}else{emit(A,C,B);emit(A,D,C);}
    }
    const result={...g};
    for(const [name]of schema)result[name]=new g[name].constructor(output[name]);
    result.index=(count>65535?Uint32Array:Uint16Array).from(output.index);
    result.roadclear2={removedPieces:removed,kerbEdges:edges.size,trianglesBefore:g.index.length/3,trianglesAfter:output.index.length/3};
    return result;
  }
  clip.roadAt=roadAt;clip.triangles=records.length;
  return clip;
}

// ROADCLEAR2: called by the roadnet mesh emitter before any mesh is published.
export function clipRoadnetPaving(net) {
  const clip=createCarriagewayClipper(net.tiles);
  for(const tile of net.tiles.values())tile.sidewalk=clip(tile.sidewalk,{kerb:true});
  net.surfaceAt.clipPaving=clip;
}

// Explicit producer registration for an authored apron. All vertex attributes
// and the object's local transform survive; no dependency on Three is needed.
export function clipPavingMesh(mesh,clip) {
  if(!clip||!mesh?.geometry?.attributes.position)return;
  mesh.updateMatrixWorld(true);
  const original=mesh.geometry,world=original.clone().applyMatrix4(mesh.matrixWorld);
  const schema=Object.entries(world.attributes).map(([name,a])=>[name,a.itemSize]);
  // Position must lead the packed vertex consumed by the plane equations.
  schema.sort((a,b)=>(a[0]==='position'?-1:b[0]==='position'?1:0));
  const raw=Object.fromEntries(schema.map(([name])=>[name,world.attributes[name].array]));
  raw.index=world.index?.array||Uint32Array.from({length:world.attributes.position.count},(_,i)=>i);
  const result=clip(raw,{schema});
  if(result===raw){world.dispose();return;}
  if(!result.index.length){mesh.removeFromParent();world.dispose();original.dispose();return;}
  for(const [name,n]of schema){const a=world.attributes[name];world.setAttribute(name,new a.constructor(result[name],n,a.normalized));}
  world.setIndex(new (world.index?.constructor||world.attributes.position.constructor)(result.index,1));
  world.clearGroups();world.applyMatrix4(mesh.matrixWorld.clone().invert());
  world.computeBoundingBox();world.computeBoundingSphere();
  mesh.geometry=world;original.dispose();mesh.userData.roadclear2=result.roadclear2;
}
