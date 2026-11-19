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
