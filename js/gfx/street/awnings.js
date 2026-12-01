// Pure source-space envelopes and placement matrices; no geometry/material allocation.
import {STREET_KIT, STREET_RULES} from './street_data.js';
import {rng, uniform, weighted} from './seed.js';

const RAD=Math.PI/180, cache=new Map();
export const freeze=value=>{
 if(value&&typeof value==='object'&&!Object.isFrozen(value)){Object.values(value).forEach(freeze);Object.freeze(value);}return value;
};
export const cellAt=pose=>Math.floor(pose.x/300)+':'+Math.floor(pose.z/300);
export function pointAt(pose,x=0,y=0,z=0){
 const c=Math.cos(pose.yaw),s=Math.sin(pose.yaw);
 return {x:pose.x+x*c+z*s,y:pose.y+y,z:pose.z-x*s+z*c,yaw:pose.yaw};
}
function box(points){return {min:[0,1,2].map(i=>Math.min(...points.map(p=>p[i]))),max:[0,1,2].map(i=>Math.max(...points.map(p=>p[i])))};}
function corners(b){const p=[];for(const x of [b.min[0],b.max[0]])for(const y of [b.min[1],b.max[1]])for(const z of [b.min[2],b.max[2]])p.push([x,y,z]);return p;}
function rotate([x,y,z],p){
 // Authored Euler XYZ, matching the existing kit builder (degrees).
 const rz=(p.rz||0)*RAD,ry=(p.ry||0)*RAD,rx=(p.rx||0)*RAD;
 [x,y]=[x*Math.cos(rz)-y*Math.sin(rz),x*Math.sin(rz)+y*Math.cos(rz)];
 [x,z]=[x*Math.cos(ry)+z*Math.sin(ry),-x*Math.sin(ry)+z*Math.cos(ry)];
 [y,z]=[y*Math.cos(rx)-z*Math.sin(rx),y*Math.sin(rx)+z*Math.cos(rx)];
 return [x+p.p[0],y+p.p[1],z+p.p[2]];
}
function partBounds(p){
 let points=[];
 if(p.t==='qcyl'){
  for(const x of [-p.s[0]/2,p.s[0]/2])for(let i=0;i<=32;i++)points.push([x,-p.s[1]*Math.sin(i*Math.PI/64),p.s[1]*Math.cos(i*Math.PI/64)]);
 }else{
  const plane=p.t==='p'||p.card||p.face||p.billboard;
  const size=plane?[p.s[0],p.s[1],0]:p.t==='c'?[2*Math.max(p.s[0],p.s[1]),p.s[2],2*Math.max(p.s[0],p.s[1])]:p.t==='b'?p.s:null;
  if(!size)throw Error('Unsupported facade source part '+p.t);
  points=corners({min:size.map(n=>-n/2),max:size.map(n=>n/2)});
  // Include the continuous sag extremum even if a coarse LOD only has edge vertices.
  if(p.cloth&&p.sag)for(const y of [-size[1]/2,size[1]/2])points.push([0,y-p.sag,0]);
 }
 return box(points.map(q=>rotate(q,p)));
}
export function itemEnvelope(id){
 if(cache.has(id))return cache.get(id);
 const item=STREET_KIT.items.find(i=>i.id===id);if(!item)throw Error('Unknown facade item '+id);
 const parts=item.parts.map(p=>({p,b:partBounds(p)}));
 const isCanopy=p=>['fabric','tarp','translucent'].includes(p.m)||(item.cat==='awning'&&p.m==='metal_rust');
 const fabric=parts.filter(v=>isCanopy(v.p));
 // The existing buildItemGeometry raises low canopies and extends their grounded posts.
 const lift=item.cat==='awning'&&fabric.length?Math.max(0,2.60001-Math.min(...fabric.map(v=>v.b.min[1]))):0;
 for(const {p,b} of parts)if(lift){
  if(isCanopy(p)||p.p[1]>2){b.min[1]+=lift;b.max[1]+=lift;}
  else if(p.t==='c'&&p.s[2]>1){b.min[1]*=(p.s[2]+lift)/p.s[2];b.max[1]*=(p.s[2]+lift)/p.s[2];}
 }
 const supports=item.cat==='awning'?parts.filter(v=>v.p.t==='c'&&v.p.s[2]>1&&v.p.p[1]<2):[];
 const canopy=parts.filter(v=>!supports.includes(v));
 const canopyBounds=box(canopy.flatMap(v=>corners(v.b)));
 // The dispatch builder reduces a quarter-barrel to boundPart(...,'p') at
 // LOD1. Its source-space card extends UP by radius/2, unlike the LOD0 arc.
 for(const p of item.parts.filter(p=>p.t==='qcyl')){
  const card={min:[p.p[0]-p.s[0]/2,p.p[1]-p.s[1]/2,p.p[2]+p.s[1]/2],max:[p.p[0]+p.s[0]/2,p.p[1]+p.s[1]/2,p.p[2]+p.s[1]/2]};
  for(let i=0;i<3;i++){canopyBounds.min[i]=Math.min(canopyBounds.min[i],card.min[i]);canopyBounds.max[i]=Math.max(canopyBounds.max[i],card.max[i]);}
 }
 const out=freeze({item:id,all:box(parts.flatMap(v=>corners(v.b))),canopy:canopyBounds,
  supports:supports.map(v=>v.b),fabric:box((fabric.length?fabric:parts).flatMap(v=>corners(v.b))),lift});
 cache.set(id,out);return out;
}
export function transformedBounds(bounds,pose,scale){return box(corners(bounds).map(p=>{
 const v=pointAt(pose,...p.map((n,i)=>n*scale[i]));return [v.x,v.y,v.z];
}));}
function groundRange(input,bounds){
 let lo=Infinity,hi=-Infinity;
 const nx=Math.max(1,Math.ceil((bounds.max[0]-bounds.min[0])/.2)),nz=Math.max(1,Math.ceil((bounds.max[2]-bounds.min[2])/.2));
 if((nx+1)*(nz+1)>16384)return null;
 for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){
  const y=input.groundY(bounds.min[0]+i/nx*(bounds.max[0]-bounds.min[0]),bounds.min[2]+j/nz*(bounds.max[2]-bounds.min[2]));
  if(!Number.isFinite(y))return null;lo=Math.min(lo,y);hi=Math.max(hi,y);
 }return [lo,hi];
}
export function awningCandidates(state,B,S,note){
 const C=state.choices[B.id],U=STREET_RULES.ground_uses[C.groundUse],family=STREET_RULES.families[B.family];
 if(!C.allowAwning)return [];
 const r=rng(B.side,B.id+':awning',3),chance=U.awning*STREET_RULES.classes[S.c.toUpperCase()].awnings*(C.multipliers.awnings??1);
 if(r()>=Math.min(1,chance))return [];
 const weights=family.awning_types;
 const marketTarp=C.overlays.includes('MARKET')&&r()<STREET_RULES.overlays.MARKET.tarp_tied;
 if(!weights&&!marketTarp){note(B.id,'awning-types-unavailable');return [];}
 const item=marketTarp?'awn_tarp_tied':weighted(r,weights),E=itemEnvelope(item),width=B.width-.1;
 // Actual wall-to-kerb distance wins over a nominal sidewalk width.
 const sidewalk=Math.min(S.xs.sw,(B.pose.x-S.ax)*S.nx+(B.pose.z-S.az)*S.nz-S.xs.curb);
 const depth=Math.min(uniform(r,[.8,2.4]),sidewalk-.6);
 if(width<=0||depth<=0){note(B.id,'awning-space-unavailable');return [];}
 const sx=width/(E.all.max[0]-E.all.min[0]),sz=depth/(E.all.max[2]-Math.min(0,E.all.min[2]));
 // Wall canopies keep authored pitch under depth changes. Posts cannot be translated up.
 const sy=E.supports.length?1:sz,scale=[sx,sy,sz];
 const pose=pointAt(B.pose,-(E.all.min[0]+E.all.max[0])*sx/2,0,Math.max(0,-E.all.min[2]*sz));
 const ground=groundRange(state.input,transformedBounds(E.canopy,pose,scale));
 if(!ground){note(B.id,'nonfinite-surface');return [];}
 if(E.supports.length){
  const feet=E.supports.map(b=>groundRange(state.input,transformedBounds({min:[b.min[0],0,b.min[2]],max:[b.max[0],0,b.max[2]]},pose,scale)));
  if(feet.some(f=>!f)||Math.max(...feet.map(f=>f[1]))-Math.min(...feet.map(f=>f[0]))>.001){note(B.id,'awning-support-slope');return [];}
  pose.y=feet[0][0];scale[1]=Math.max(scale[1],(ground[1]+2.6001-pose.y)/E.canopy.min[1]);
 }else pose.y=ground[1]+2.6001-E.canopy.min[1]*scale[1];
 const common={pass:3,collection:'facades',side:B.side,cell:cellAt(pose),bayId:B.id,groupId:B.id+'/awning',
  buildingIndex:B.buildingIndex,pose,scale};
 // The kit is rendered ONCE. Separate non-rendered reservations retain the two
 // actual post footprints instead of blocking the doorway between them.
 return [{...common,id:B.id+'/awning',kind:'awning',item,wallAttachment:true,canopy:true,canopyBounds:E.canopy},
  ...E.supports.map((body,i)=>({...common,id:B.id+'/awning/support'+i,kind:'facade_support',bucket:'awnings',renderRole:'clearance',body}))];
}

const UPPER={ac_unit:['ac',.35],laundry_line:['laundry',.25],balcony_plants:['plants',.30],bird_cage:['cages',.06]};
export function upperCandidates(state,B,anchors,note){
 const result=[],family=STREET_RULES.families[B.family];
 anchors=anchors.filter(a=>{if(a&&typeof a==='object')return true;note(B.id,'invalid-upper-anchor');return false;});
 const slots=anchors.filter(a=>!['sign_face','roof'].includes(a.kind)&&a.item!=='inox_tank'&&a.item!=='flag_holder');
 if(B.floors>1&&!slots.length)note(B.id,'upper-anchor-unavailable');
 if(!anchors.some(a=>a.item==='inox_tank'&&a.kind==='roof'))note(B.id,'roof-anchor-unavailable');
 const holidays=Array.isArray(state.events)?state.events.filter(e=>e?.kind==='holiday'&&e.active===true&&typeof e.id==='string'):[];
 if(holidays.length&&!anchors.some(a=>a.item==='flag_holder'))note(B.id,'holiday-anchor-unavailable');
 for(const A of anchors){
  if(A.kind==='sign_face')continue;
  const p=A.pose;
  if(typeof A.id!=='string'||!A.id||!p||!['x','y','z'].every(k=>Number.isFinite(p[k]))){note(B.id,'invalid-upper-anchor');continue;}
  if(A.bayId&&A.bayId!==B.id)continue;
  const types=A.item?[A.item]:Object.keys(UPPER);
  for(const item of types){
   if(UPPER[item]){
    if(B.floors<2||p.y<=B.pose.y+2.6){note(A.id,'not-upper-slot');continue;}
    const [key,rate]=UPPER[item];if(rng(B.side,A.id+':'+item,3)()>=Math.min(1,rate*(family.mult[key]??1)))continue;
   }else if(item==='flag_holder'){
    if(!holidays.some(e=>e.id===A.eventId)){note(A.id,'holiday-event-unavailable');continue;}
    if(p.y<=B.pose.y+2.6){note(A.id,'not-upper-slot');continue;}
   }else if(item==='inox_tank'){
    if(A.kind!=='roof'||p.y<=B.pose.y+2.6){note(A.id,'roof-anchor-unavailable');continue;}
   }else {note(A.id,'unknown-upper-item');continue;}
   const E=itemEnvelope(item),scale=[Math.min(1,(B.width-.1)/(E.all.max[0]-E.all.min[0])),1,1];
   if(scale[0]<=0)continue;
   const pose={x:p.x,y:p.y,z:p.z,yaw:Number.isFinite(p.yaw)?p.yaw:B.pose.yaw};
   // AC source is ground-relative; other upper pieces are authored relative to their anchor.
   if(item==='ac_unit')pose.y-=STREET_KIT.items.find(i=>i.id===item).parts[0].p[1];
   const centred=pointAt(pose,-(E.all.min[0]+E.all.max[0])*scale[0]/2);
   const id=A.id+'/'+item;
   result.push({id,pass:3,kind:'facade_clutter',collection:'facades',item,side:B.side,cell:cellAt(centred),bayId:B.id,
    groupId:id,anchorId:A.id,buildingIndex:B.buildingIndex,pose:centred,scale,wallAttachment:true,body:E.all});
  }
 }
 return result;
}
