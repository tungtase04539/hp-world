// NQFENCE1: reserve the surveyed lot for its authored landmark. Generic city
// placements use this through the existing gate/clearance consumers.
import {NQ_PLAN} from './lm/thptnq_plan.js';
const ring=NQ_PLAN.lot,zone=Object.freeze({id:'thptnq-lot'});
const bounds=[Math.min(...ring.map(p=>p[0])),Math.max(...ring.map(p=>p[0])),Math.min(...ring.map(p=>p[1])),Math.max(...ring.map(p=>p[1]))];
const authoredTrees=Object.values(NQ_PLAN.elements).filter(q=>q.kind==='tree'&&q.include!==0).map(q=>q.point);
export function lotClearanceAt(x,z,radius=0,tree=false){
 // The inner face is 0.26 m inside the lot. A 0.30 m support setback extends
 // only 0.04 m into the street; neighbouring houses above the wall remain.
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
