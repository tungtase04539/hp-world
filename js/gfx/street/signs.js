import {createCheckpoint,drain,stableSortSteps,arraySteps} from './slices.js';
// Exact COMMON descriptors, with placement-space poses. Canvas ownership belongs to the consumer.
import {STREET_KIT, STREET_RULES, STREET_SIGN_SYSTEM} from './street_data.js';
import {rng, uniform, weighted} from './seed.js';
import {freeze, pointAt, cellAt, itemEnvelope} from './awnings.js';

const compare=(a,b)=>a<b?-1:a>b?1:0;
function* legacyIdsSteps(anchors,frame,ownerId=null,cp=createCheckpoint()){
 const ids=new Set();
 for(const a of anchors){
  if(a?.kind==='sign_face'&&a.frame===frame&&(!ownerId||a.ownerId===ownerId))for(const id of Array.isArray(a.legacyIds)?a.legacyIds:[]){if(typeof id==='string'&&id.length>0||Number.isSafeInteger(id)&&id>=0)ids.add(id);yield* cp();}
  yield* cp();
 }
 return yield* stableSortSteps(yield* arraySteps(ids,cp),(a,b)=>compare(String(a),String(b)),cp);
}
function* vacantBandSteps(B,note,anchors,cp){
 // vacant has no shop/word join. Reuse the authored blank kit rather than
 // fabricating a shop descriptor, a palette distribution or a rental slogan.
 const item=STREET_KIT.items.find(i=>i.id===STREET_SIGN_SYSTEM.frames.band.item),E=itemEnvelope(item.id),bounds=E.all;
 const width=B.width-.1;if(width<=0){note('blank-sign-space-unavailable');return null;}
 const scale=[width/(bounds.max[0]-bounds.min[0]),1,1],body=E.all;
 const pose=pointAt(B.pose,-(bounds.min[0]+bounds.max[0])*scale[0]/2);
 if(B.family==='french_shophouse'){
  if(!Number.isFinite(B.archImpost)){note('arch-impost-unavailable');return null;}
  pose.y=Math.min(pose.y,B.pose.y+B.archImpost-.1-bounds.max[1]);
  if(pose.y+bounds.min[1]<B.pose.y+2.6){note('arch-sign-space-unavailable');return null;}
 }
 const id=B.id+'/sign';
 return {id,pass:3,kind:'sign',bucket:'signs',renderRole:'blank-sign',collection:'facades',item:item.id,
  side:B.side,cell:cellAt(pose),bayId:B.id,groupId:B.id+'/shop',buildingIndex:B.buildingIndex,
  pose,scale,body,wallAttachment:true,replacementId:id,legacyIds:yield* legacyIdsSteps(anchors,'band',null,cp)};
}
export function signCandidates(state,anchorsFor){return drain(signCandidatesSteps(state,anchorsFor));}
export function* signCandidatesSteps(state,anchorsFor,cp=createCheckpoint()){
 const sides=new Map(),base=new Map();
 for(const s of state.input.sides){sides.set(s.id,s);yield* cp();}
 for(const s of state.signDescriptors){base.set(s.bayId,s);yield* cp();}
 const candidates=new Map(),notes=new Map(),spatial=new Map(),gates=new Set();
 const bays=yield* stableSortSteps(yield* arraySteps(state.input.bays,cp),(a,b)=>compare(a.side,b.side)||a.along-b.along||compare(a.id,b.id),cp);
 let maxWidth=0;for(const b of bays){maxWidth=Math.max(maxWidth,b.width);yield* cp();}const grid=40;
 const nearby=(pose,r)=>{
  const result=[];for(let x=Math.floor((pose.x-r)/grid);x<=Math.floor((pose.x+r)/grid);x++)for(let z=Math.floor((pose.z-r)/grid);z<=Math.floor((pose.z+r)/grid);z++)result.push(...(spatial.get(x+':'+z)||[]));return result;
 };
 for(const B of bays){
  yield* cp();
  const note=reason=>notes.set(B.id,reason),C=state.choices[B.id],original=base.get(B.id),S=sides.get(B.side);
  if(C?.allowSigns&&C.groundUse==='vacant'){
   const r=rng(B.side,B.id+':sign',3);
   if(r()<Math.min(1,STREET_RULES.ground_uses.vacant.sign*STREET_RULES.classes[S.c.toUpperCase()].signs*(C.multipliers.signs??1))){
    if(C.gateOnly&&gates.has(B.buildingId)){note('gate-sign-already-selected');continue;}
    const row=yield* vacantBandSteps(B,note,anchorsFor(B),cp);if(row){candidates.set(B.id,row);if(C.gateOnly)gates.add(B.buildingId);}
   }
   continue;
  }
  if(C?.allowSigns&&!original&&!STREET_SIGN_SYSTEM.shop_types[C.shopType])note('sign-word-join-unavailable');
  if(!C||!original||!C.allowSigns)continue;
  const U=STREET_RULES.ground_uses[C.groundUse],family=STREET_RULES.families[B.family],shop=STREET_SIGN_SYSTEM.shop_types[C.shopType];
  const r=rng(B.side,B.id+':sign',3);
  if(r()>=Math.min(1,U.sign*STREET_RULES.classes[S.c.toUpperCase()].signs*(C.multipliers.signs??1)))continue;
  let frame=original.frame,palette=original.palette,substrate=original.substrate;
  if(frame==='plate'){note('player-plate-out-of-scope');continue;}
  if(C.gateOnly){
   if(gates.has(B.buildingId)){note('gate-sign-already-selected');continue;}
   frame='band';
  }
  const F=STREET_SIGN_SYSTEM.frames[frame];
  const neighbours=nearby(B.pose,Math.max(3.2,(B.width+maxWidth)/2+.3)).filter(({bay})=>
   Math.hypot(B.pose.x-bay.pose.x,B.pose.z-bay.pose.z)<=Math.max(3.2,(B.width+bay.width)/2+.3)&&
   B.normal[0]*bay.normal[0]+B.normal[2]*bay.normal[2]>.8);
  let palettes=Object.keys(shop.pal);
  if(B.family==='civic')palettes=palettes.filter(k=>['white_blue','navy_white'].includes(k));
  if(neighbours.some(n=>C.shopType===n.sign.shopType)){note('type-neighbour-unavailable');continue;}
  palettes=palettes.filter(k=>!neighbours.some(n=>k===n.sign.palette));
  if(!palettes.length){note(B.family==='civic'?'institution-palette-unavailable':'palette-neighbour-unavailable');continue;}
  if(!palettes.includes(palette))palette=weighted(r,Object.fromEntries(palettes.map(k=>[k,shop.pal[k]])));
  if(frame!==original.frame){
   const weights={};for(let i=0;i<F.substrate.length;i+=2)weights[F.substrate[i]]=F.substrate[i+1]*(family.sign_substrate_bias?.[F.substrate[i]]??1);
   substrate=weighted(r,weights);
  }
  let size=frame===original.frame?[...original.size]:[Math.max(.1,B.width-uniform(r,[.1,.5])),uniform(r,F.h_m)];
  let pose={...original.pose},wall=true,ownerId=null;
  if(C.gateOnly)pose.y=B.pose.y+3.2;
  if(frame==='blade'){
   const out=Math.max(uniform(r,F.out_m),size[0]/2+.02);
   pose=pointAt(pose,0,0,out);pose.yaw+=Math.PI/2;
  }else if(frame==='cart'||frame==='kiosk'){
   const A=anchorsFor(B).find(a=>a?.kind==='sign_face'&&a.frame===frame&&typeof a.ownerId==='string'&&a.ownerId&&a.pose&&['x','y','z','yaw'].every(k=>Number.isFinite(a.pose[k])));
   if(!A){note('sign-owner-anchor-unavailable');continue;}
   if(C.hourFactor===null){note('sign-owner-clock-unavailable');continue;}
   if(rng(B.side,B.id+':sign-hours',3)()>=C.hourFactor)continue;
   pose={x:A.pose.x,y:A.pose.y,z:A.pose.z,yaw:A.pose.yaw};ownerId=A.ownerId;wall=false;
  }else if(frame==='standee'||frame==='cube'){
   pose=pointAt(B.pose,0,frame==='cube'?.9:size[1]/2,.4);wall=false;
  }else pose=pointAt(pose,0,0,(F.depth_m??.08)/2+.01);
  if(frame==='banner'){
   if(nearby(pose,40.1).some(n=>n.sign.frame==='banner'&&Math.hypot(pose.x-n.sign.pose.x,pose.z-n.sign.pose.z)<40)){note('banner-spacing');continue;}
  }
  if(B.family==='french_shophouse'&&frame==='band'){
   if(!Number.isFinite(B.archImpost)){note('arch-impost-unavailable');continue;}
   pose.y=Math.min(pose.y,B.pose.y+B.archImpost-.1-size[1]/2);
   if(pose.y-size[1]/2<B.pose.y+2.6){note('arch-sign-space-unavailable');continue;}
  }
  // Never replace the authored words with a name, price, URL or an inferred label.
  const words={primary:original.words.primary,secondary:original.words.secondary};
  if(![...shop.words,...shop.alt].includes(words.primary)||words.secondary!==null&&!shop.sub.includes(words.secondary))throw Error('Unauthored facade words');
  const sign=freeze({id:original.id,bayId:B.id,groupId:original.groupId,cell:cellAt(pose),shopType:C.shopType,frame,palette,substrate,age:original.age,
   words,blade:frame==='blade',size,pose,lit:C.hour!==null&&(C.hour>=18||C.hour<6)&&shop.night!=='none'&&['lightbox','cube','blade'].includes(frame)});
  const depth=frame==='standee'?.45:frame==='cube'?.6:F.depth_m??.04;
  const body={min:[-.5,frame==='cube'?-1.5:-.5,-.5],max:[.5,.5,.5]};
  const row={id:sign.id,pass:3,kind:'sign',bucket:'signs',renderRole:'sign-face',collection:'facades',side:B.side,cell:sign.cell,bayId:B.id,
   groupId:sign.groupId,buildingIndex:B.buildingIndex,pose:sign.pose,scale:[...size,depth],body,wallAttachment:wall,sign,replacementId:sign.id,
   ...(ownerId?{ownerId,supportId:ownerId}:{})};
  // An adapter may supply actual legacy IDs on a real sign-face anchor. An empty
  // join is intentional: a bay ID must never be guessed to be an atlas row ID.
  row.legacyIds=yield* legacyIdsSteps(anchorsFor(B),frame,ownerId,cp);
  candidates.set(B.id,row);
  const key=Math.floor(B.pose.x/grid)+':'+Math.floor(B.pose.z/grid);if(!spatial.has(key))spatial.set(key,[]);spatial.get(key).push({bay:B,sign});
  if(C.gateOnly)gates.add(B.buildingId);
 }
 return {candidates,notes};
}
