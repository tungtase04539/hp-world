// NQFENCE1: reserve the surveyed lot for its authored landmark. Generic city
// placements use this through the existing gate/clearance consumers.
import {NQ_PLAN} from './lm/thptnq_plan.js';
const ring=NQ_PLAN.lot,zone=Object.freeze({id:'thptnq-lot'});
const bounds=[Math.min(...ring.map(p=>p[0])),Math.max(...ring.map(p=>p[0])),Math.min(...ring.map(p=>p[1])),Math.max(...ring.map(p=>p[1]))];
const authoredTrees=Object.values(NQ_PLAN.elements).filter(q=>q.kind==='tree'&&q.include!==0).map(q=>q.point);
export function lotClearanceAt(x,z,radius=0,tree=false){
 // Reserve the lot and a 4 cm support tolerance at its surveyed corners.
 // Even the narrowest inner face is 0.26 m inside: 0.26 + 0.04 = 0.30 m.
 const r=Math.max(0,radius)+.04;
 if(x<bounds[0]-r||x>bounds[1]+r||z<bounds[2]-r||z>bounds[3]+r)return null;
 const mode=new URLSearchParams(globalThis.location?.search||'').get('lmproc');
 if(mode==='off'||mode?.startsWith('only:')&&!mode.slice(5).split(',').includes('thptnq'))return null;
 if(tree&&authoredTrees.some(p=>Math.hypot(x-p[0],z-p[1])<.001))return null;
 let inside=false,d=Infinity;
 for(let i=0,j=ring.length-1;i<ring.length;j=i++){
  const a=ring[j],b=ring[i],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz)));
  d=Math.min(d,Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t));
  if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])inside=!inside;
 }
 return inside||d<r?zone:null;
}

// NQFENCE1: a neighbouring building may have its centre and >80% of its area
// outside while its back wall/collision still enters N1. Test the whole ring.
export function lotFootprintBlocked(P){
 if(P.length<3)return false;
 const xs=P.map(p=>p[0]),zs=P.map(p=>p[1]);
 if(Math.max(...xs)<bounds[0]-.04||Math.min(...xs)>bounds[1]+.04||Math.max(...zs)<bounds[2]-.04||Math.min(...zs)>bounds[3]+.04)return false;
 if(!lotClearanceAt(...ring[0]))return false; // same lmproc opt-out
 if(P.some(p=>lotClearanceAt(...p)))return true;
 const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 for(let i=0;i<P.length;i++)for(let j=0;j<ring.length;j++){
  const a=P[i],b=P[(i+1)%P.length],c=ring[j],d=ring[(j+1)%ring.length];
  if(cross(a,b,c)*cross(a,b,d)<0&&cross(c,d,a)*cross(c,d,b)<0)return true;
  // A long outside edge can approach the lot while both of its vertices
  // remain far away. Vertex-only tests miss that support clearance.
  const dx=b[0]-a[0],dz=b[1]-a[1],l2=dx*dx+dz*dz;
  const t=l2?Math.max(0,Math.min(1,((c[0]-a[0])*dx+(c[1]-a[1])*dz)/l2)):0;
  if(Math.hypot(c[0]-a[0]-dx*t,c[1]-a[1]-dz*t)<.04)return true;
 }
 let contains=false;const [x,z]=ring[0];
 for(let i=0,j=P.length-1;i<P.length;j=i++){
  const a=P[i],b=P[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])contains=!contains;
 }
 return contains;
}
