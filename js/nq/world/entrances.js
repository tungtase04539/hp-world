import {SITE, POLY, toWorld} from '../site.js';

const finite = Number.isFinite;
function point(value, name) {
  if (!value || !finite(value.x) || !finite(value.z)) throw new TypeError('nq_world_point: ' + name);
  return {x:value.x, z:value.z};
}
function edgeDistance(p, a, b) {
  const dx=b[0]-a[0], dz=b[1]-a[1];
  const t=Math.max(0,Math.min(1,((p.x-a[0])*dx+(p.z-a[1])*dz)/(dx*dx+dz*dz)));
  return Math.hypot(p.x-a[0]-t*dx,p.z-a[1]-t*dz);
}
function boundaryDistance(p) {
  return Math.min(...POLY.map((a,i)=>edgeDistance(p,a,POLY[(i+1)%POLY.length])));
}
function strictlyInside(p) {
  if (boundaryDistance(p)<1e-8) return false;
  let inside=false;
  for(let i=0,j=POLY.length-1;i<POLY.length;j=i++) {
    const a=POLY[i],b=POLY[j];
    if ((a[1]>p.z)!==(b[1]>p.z) && p.x<(b[0]-a[0])*(p.z-a[1])/(b[1]-a[1])+a[0]) inside=!inside;
  }
  return inside;
}
function freeze(value) {
  if (value && typeof value==='object') {for(const child of Object.values(value))freeze(child);Object.freeze(value);}
  return value;
}
function copyYard(yard) {
  if (!yard || typeof yard!=='object') throw new TypeError('nq_world_yard');
  let corners;
  if (['u0','u1','v0','v1'].every(k=>finite(yard[k]))) {
    if (!(yard.u1>yard.u0 && yard.v1>yard.v0)) throw new TypeError('nq_world_yard');
    corners=[[yard.u0,yard.v0],[yard.u1,yard.v0],[yard.u1,yard.v1],[yard.u0,yard.v1]].map(([u,v])=>toWorld(u,v,yard.side));
  } else if (['x0','x1','z0','z1'].every(k=>finite(yard[k]))) {
    if (!(yard.x1>yard.x0 && yard.z1>yard.z0)) throw new TypeError('nq_world_yard');
    corners=[[yard.x0,yard.z0],[yard.x1,yard.z0],[yard.x1,yard.z1],[yard.x0,yard.z1]].map(([x,z])=>({x,z}));
  } else throw new TypeError('nq_world_yard');
  if (corners.some(p=>!strictlyInside(p))) throw new TypeError('nq_world_yard_outside');
  const copy={...yard};
  if (yard.corners) copy.corners=yard.corners.map((p,i)=>point(p,'yard_corner_'+i));
  if (yard.centre) copy.centre=point(yard.centre,'yard_centre');
  return copy;
}

// The fallback stall is 3 m from the south walkway towards the yard centre.
// It is an entrance standing point; NQ13 replaces it with NQ11 stall anchors.
export function anchorsFrom(site=SITE, overrides={}) {
  const source=site?.SITE ?? site;
  if (!source || !Array.isArray(source.gateWalkways) || source.gateWalkways.length!==2) throw new TypeError('nq_world_gate_walkways');
  const gates=source.gateWalkways.map(g=>{
    if (typeof g.id!=='string' || !g.id) throw new TypeError('nq_world_gate_id');
    return {id:g.id,...point(g,g.id)};
  });
  if (new Set(gates.map(g=>g.id)).size!==2) throw new TypeError('nq_world_gate_id');
  const d1={...point(source.d1,'d1'),yaw:source.d1.yaw};
  if (!finite(d1.yaw)) throw new TypeError('nq_world_d1_yaw');
  const flag=point(source.flagpole,'flagpole'),photo=point(source.photo,'photo');
  const yard=copyYard(source.yard),centre=point(source.yard.centre,'centre');
  const south=gates.reduce((a,b)=>a.z>b.z?a:b),length=Math.hypot(centre.x-south.x,centre.z-south.z);
  if (!(length>3)) throw new TypeError('nq_world_stall_direction');
  const fallback={x:south.x+3*(centre.x-south.x)/length,z:south.z+3*(centre.z-south.z)/length};
  const raw=overrides.stalls ?? [fallback];
  if (!Array.isArray(raw) || raw.length<1 || raw.length>2) throw new TypeError('nq_world_stalls');
  const stalls=raw.map((p,i)=>point(p,'stall_'+i));
  for(const p of [d1,flag,photo,...stalls,centre]) if(!strictlyInside(p)) throw new TypeError('nq_world_anchor_outside');
  for(const g of gates) if(!strictlyInside(g) && boundaryDistance(g)>2) throw new TypeError('nq_world_gate_outside');
  const classroom=source.doors?.L1?{...point(source.doors.L1,'L1'),yaw:source.doors.L1.yaw,bay:source.doors.L1.bay}:null;
  const namesakeClassrooms=source.doors?.L2?{...point(source.doors.L2,'L2'),y:source.doors.L2.y,yaw:source.doors.L2.yaw,floor:source.doors.L2.floor}:null;
  return freeze({gates,d1,flag,photo,stalls,yard,centre,...(classroom?{classroom}:{}),...(namesakeClassrooms?{namesakeClassrooms}:{})});
}
