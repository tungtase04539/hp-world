// Pass 3 only. Registration/activation and sign rasterisation are separate owners.
import {reservePlacementSteps} from './layout.js';
import {createCheckpoint,drain,stableSortSteps,arraySteps,mapSteps,filterSteps,freezeSteps} from './slices.js';
import {signCandidatesSteps} from './signs.js';
import {awningCandidates,upperCandidates,freeze,transformedBounds} from './awnings.js';

const runs=new WeakMap(),compare=(a,b)=>a<b?-1:a>b?1:0;
function* landmarkBlockedSteps(input,row,cp){
 for(const source of [row.body,row.canopyBounds].filter(Boolean)){
  const b=transformedBounds(source,row.pose,row.scale),nx=Math.max(1,Math.ceil((b.max[0]-b.min[0])/.2)),nz=Math.max(1,Math.ceil((b.max[2]-b.min[2])/.2));
  if((nx+1)*(nz+1)>16384)return true;
  for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){
   const x=b.min[0]+i/nx*(b.max[0]-b.min[0]),z=b.min[2]+j/nz*(b.max[2]-b.min[2]);
   if(input.featured(x,z)||input.nearPano(x,z,3))return true;yield* cp();
  }
 }return false;
}
function* anchorsByBaySteps(state,cp){
 const map=new Map();for(const b of state.input.bays){map.set(b.id,yield* arraySteps(b.upperAnchors,cp));yield* cp();}
 for(const F of state.input.frontages)for(const anchor of F.upperAnchors){
  yield* cp();if(!anchor||typeof anchor!=='object')continue;
  let B=F.bays.find(b=>b.id===anchor.bayId);
  if(!B&&anchor.pose&&Number.isFinite(anchor.pose.x)&&Number.isFinite(anchor.pose.z)){
   B=(yield* stableSortSteps(yield* arraySteps(F.bays,cp),(a,b)=>Math.hypot(a.pose.x-anchor.pose.x,a.pose.z-anchor.pose.z)-Math.hypot(b.pose.x-anchor.pose.x,b.pose.z-anchor.pose.z)||compare(a.id,b.id),cp))[0];
   if(B&&Math.hypot(B.pose.x-anchor.pose.x,B.pose.z-anchor.pose.z)>B.width/2+.1)B=null;
  }
  if(B)map.get(B.id).push(anchor);
 }
 for(const [id,anchors] of map){
  const unique=new Map();for(let i=0;i<anchors.length;i++){unique.set(anchors[i]?.id??'invalid:'+i,anchors[i]);yield* cp();}
  map.set(id,yield* stableSortSteps(yield* arraySteps(unique.values(),cp),(a,b)=>compare(a?.id??'',b?.id??''),cp));
 }
 return B=>map.get(B.id)||[];
}
function run(state){return drain(steps(state));}
function* steps(state,cp=createCheckpoint()){
 if(state?.input?.schema!=='hp.street.input/1'||!state.choices||!Array.isArray(state.bays))throw Error('facadePass requires createDressingState');
 let run=runs.get(state);
 if(!run){
  const anchorsFor=yield* anchorsByBaySteps(state,cp),signs=yield* signCandidatesSteps(state,anchorsFor,cp);
  run={visited:new Set(),anchorsFor,signs,diagnostics:new Map(),proposals:new Map()};
  // The exact schema stays frozen; pose is now the actual face pose (including blades).
  const descriptors=[];for(const r of signs.candidates.values()){if(r.sign)descriptors.push(r.sign);yield* cp();}
  state.signDescriptors=yield* freezeSteps(yield* stableSortSteps(descriptors,(a,b)=>compare(a.id,b.id),cp),cp);
 }
 if(runs.has(state))run={...run,visited:new Set(run.visited),diagnostics:new Map(run.diagnostics),proposals:new Map(run.proposals)};
 const note=(id,reason)=>run.diagnostics.set(id+'|'+reason,{id,reason}),sides=new Map();
 for(const s of state.input.sides){sides.set(s.id,s);yield* cp();}
 for(const B of yield* stableSortSteps(yield* arraySteps(state.bays,cp),(a,b)=>compare(a.id,b.id),cp)){
  yield* cp();
  if(run.visited.has(B.id))continue;run.visited.add(B.id);
  if(!B.eligible)continue;
  // The supplied landmark callback is also queried for high attachments: body-only
  // pano clearance alone cannot protect a landmark silhouette or camera cone.
  if(state.choices[B.id].overlays.includes('LANDMARK')&&(state.input.featured(B.pose.x,B.pose.z)||state.input.nearPano(B.pose.x,B.pose.z,3))){note(B.id,'landmark-view');continue;}
  const sign=run.signs.candidates.get(B.id);
  if(run.signs.notes.has(B.id))note(B.id,run.signs.notes.get(B.id));
  const candidates=[...(sign?[sign]:[]),...awningCandidates(state,B,sides.get(B.side),note)];
  if(B.family!=='french_villa'||state.choices[B.id].gate)candidates.push(...upperCandidates(state,B,run.anchorsFor(B),note));
  let blocked=false;if(state.choices[B.id].overlays.includes('LANDMARK'))for(const row of candidates){if(yield* landmarkBlockedSteps(state.input,row,cp)){blocked=true;break;}}
  if(blocked){note(B.id,'landmark-view');continue;}
  for(const row of candidates){run.proposals.set(row.id,yield* freezeSteps(row,cp));yield* reservePlacementSteps(state,row,cp);}
  if(sign){
   state.ownership.push(freeze({id:sign.id,...(sign.sign?{signId:sign.sign.id}:{}),replacementId:sign.id,legacyIds:sign.legacyIds,ready:false,...(sign.ownerId?{ownerId:sign.ownerId}:{})}));
  }
 }
 yield* stableSortSteps(state.ownership,(a,b)=>compare(a.id,b.id),cp);
 state.stats.facade={diagnostics:yield* stableSortSteps(yield* arraySteps(run.diagnostics.values(),cp),(a,b)=>compare(a.id,b.id)||compare(a.reason,b.reason),cp)};
 // A worker returns ALL proposals, including private-occupancy losers. The
 // coordinator replays them through the same resolver before finish assigns seq.
 const result=yield* freezeSteps(yield* stableSortSteps(yield* arraySteps(run.proposals.values(),cp),(a,b)=>compare(a.id,b.id),cp),cp);
 runs.set(state,run);return result;
}

export const facadePass=Object.freeze({id:3,name:'facade',run,steps});
