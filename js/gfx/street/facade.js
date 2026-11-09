// Pass 3 only. Registration/activation and sign rasterisation are separate owners.
import {reservePlacement} from './layout.js';
import {signCandidates} from './signs.js';
import {awningCandidates,upperCandidates,freeze,transformedBounds} from './awnings.js';

const runs=new WeakMap(),compare=(a,b)=>a<b?-1:a>b?1:0;
function landmarkBlocked(input,row){
 for(const source of [row.body,row.canopyBounds].filter(Boolean)){
  const b=transformedBounds(source,row.pose,row.scale),nx=Math.max(1,Math.ceil((b.max[0]-b.min[0])/.2)),nz=Math.max(1,Math.ceil((b.max[2]-b.min[2])/.2));
  if((nx+1)*(nz+1)>16384)return true;
  for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){
   const x=b.min[0]+i/nx*(b.max[0]-b.min[0]),z=b.min[2]+j/nz*(b.max[2]-b.min[2]);
   if(input.featured(x,z)||input.nearPano(x,z,3))return true;
  }
 }return false;
}
function anchorsByBay(state){
 const map=new Map(state.input.bays.map(b=>[b.id,[...b.upperAnchors]]));
 for(const F of state.input.frontages)for(const anchor of F.upperAnchors){
  if(!anchor||typeof anchor!=='object')continue;
  let B=F.bays.find(b=>b.id===anchor.bayId);
  if(!B&&anchor.pose&&Number.isFinite(anchor.pose.x)&&Number.isFinite(anchor.pose.z)){
   B=[...F.bays].sort((a,b)=>Math.hypot(a.pose.x-anchor.pose.x,a.pose.z-anchor.pose.z)-Math.hypot(b.pose.x-anchor.pose.x,b.pose.z-anchor.pose.z)||compare(a.id,b.id))[0];
   if(B&&Math.hypot(B.pose.x-anchor.pose.x,B.pose.z-anchor.pose.z)>B.width/2+.1)B=null;
  }
  if(B)map.get(B.id).push(anchor);
 }
 for(const [id,anchors] of map)map.set(id,[...new Map(anchors.map((a,i)=>[a?.id??'invalid:'+i,a])).values()].sort((a,b)=>compare(a?.id??'',b?.id??'')));
 return B=>map.get(B.id)||[];
}
function run(state){
 if(state?.input?.schema!=='hp.street.input/1'||!state.choices||!Array.isArray(state.bays))throw Error('facadePass requires createDressingState');
 let run=runs.get(state);
 if(!run){
  const anchorsFor=anchorsByBay(state),signs=signCandidates(state,anchorsFor);
  run={visited:new Set(),anchorsFor,signs,diagnostics:new Map(),proposals:new Map()};runs.set(state,run);
  // The exact schema stays frozen; pose is now the actual face pose (including blades).
  state.signDescriptors=freeze([...signs.candidates.values()].map(r=>r.sign).filter(Boolean).sort((a,b)=>compare(a.id,b.id)));
 }
 const note=(id,reason)=>run.diagnostics.set(id+'|'+reason,{id,reason}),sides=new Map(state.input.sides.map(s=>[s.id,s]));
 const reserve=row=>{run.proposals.set(row.id,freeze(row));reservePlacement(state,row);};
 for(const B of [...state.bays].sort((a,b)=>compare(a.id,b.id))){
  if(run.visited.has(B.id))continue;run.visited.add(B.id);
  if(!B.eligible)continue;
  // The supplied landmark callback is also queried for high attachments: body-only
  // pano clearance alone cannot protect a landmark silhouette or camera cone.
  if(state.choices[B.id].overlays.includes('LANDMARK')&&(state.input.featured(B.pose.x,B.pose.z)||state.input.nearPano(B.pose.x,B.pose.z,3))){note(B.id,'landmark-view');continue;}
  const sign=run.signs.candidates.get(B.id);
  if(run.signs.notes.has(B.id))note(B.id,run.signs.notes.get(B.id));
  const candidates=[...(sign?[sign]:[]),...awningCandidates(state,B,sides.get(B.side),note)];
  if(B.family!=='french_villa'||state.choices[B.id].gate)candidates.push(...upperCandidates(state,B,run.anchorsFor(B),note));
  if(state.choices[B.id].overlays.includes('LANDMARK')&&candidates.some(row=>landmarkBlocked(state.input,row))){note(B.id,'landmark-view');continue;}
  for(const row of candidates)reserve(row);
  if(sign){
   state.ownership.push(freeze({id:sign.id,...(sign.sign?{signId:sign.sign.id}:{}),replacementId:sign.id,legacyIds:sign.legacyIds,ready:false,...(sign.ownerId?{ownerId:sign.ownerId}:{})}));
  }
 }
 state.ownership.sort((a,b)=>compare(a.id,b.id));
 state.stats.facade={diagnostics:[...run.diagnostics.values()].sort((a,b)=>compare(a.id,b.id)||compare(a.reason,b.reason))};
 // A worker returns ALL proposals, including private-occupancy losers. The
 // coordinator replays them through the same resolver before finish assigns seq.
 return freeze([...run.proposals.values()].sort((a,b)=>compare(a.id,b.id)));
}

export const facadePass=Object.freeze({id:3,name:'facade',run});
