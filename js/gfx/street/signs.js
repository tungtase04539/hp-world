// Placement only. The independent lettering factory owns frames, pixels and readiness.
import {STREET_KIT,STREET_RULES,STREET_SIGN_SYSTEM} from './street_data.js';
import {rng,uniform,weighted} from './seed.js';
import {baseCandidate,freeze,world} from './awnings.js';

const gateFamilies=new Set(['french_villa','warehouse','civic']);
const compare=(a,b)=>a<b?-1:a>b?1:0;
const probability=n=>Math.max(0,Math.min(1,n));
const eventWord=e=>e?.kind==='banner'&&e.active===true&&STREET_SIGN_SYSTEM.extra_words.includes(e.word)&&e.word!=='SỐ';
function activeEvent(state){return state.hour===null?null:Array.isArray(state.events)?state.events.find(eventWord)??null:null;}
function gateBay(input,B){
 const F=input.frontages.find(F=>F.id===B.frontageId);
 const id=F?.gate?.bayId??F?.bays.filter(b=>b.isGate).sort((a,b)=>compare(a.id,b.id))[0]?.id;
 return id===B.id;
}
function archDescriptor(B,C){
 // XB5b1 may conservatively omit a band whose default centre clips 2.6m.
 // A real, higher arch permits a source-authored band at a higher centre.
 if(B.family!=='french_shophouse'||C.frame!=='band'||!Number.isFinite(B.archImpost))return null;
 const shop=STREET_SIGN_SYSTEM.shop_types[C.shopType];if(!shop?.words.length)return null;
 const F=STREET_SIGN_SYSTEM.frames.band,r=rng(B.side,B.id+':arch-sign',3),family=STREET_RULES.families[B.family];
 const pick=rows=>rows[Math.floor(r()*rows.length)],primary=pick([...shop.words,...shop.alt]),secondary=r()<.5&&shop.sub.length?pick(shop.sub):null;
 const weights={};for(let i=0;i<F.substrate.length;i+=2)weights[F.substrate[i]]=F.substrate[i+1]*(family.sign_substrate_bias?.[F.substrate[i]]??1);
 const w=B.width-uniform(r,[.1,.5]),h=uniform(r,F.h_m),y=B.pose.y+Math.max(3.2,2.6+h/2);
 if(y+h/2>B.pose.y+B.archImpost-.1)return null;
 return {id:B.id+'/sign',bayId:B.id,groupId:B.id+'/shop',cell:B.cell,shopType:C.shopType,frame:'band',palette:C.palette,substrate:weighted(r,weights),age:uniform(r,family.sign_age),words:{primary,secondary},blade:false,size:[w,h],pose:{x:B.pose.x,y,z:B.pose.z,yaw:B.pose.yaw},lit:false};
}
function correctedDescriptor(state,B,source,note){
 const C=state.choices[B.id];source??=archDescriptor(B,C);if(!source||!C.allowSigns)return null;
 let sign={...source,size:[...source.size],pose:{...source.pose},words:{...source.words}};
 if(sign.frame==='plate'){note(B.id,'player-plate-owned-elsewhere');return null;}
 if(gateFamilies.has(B.family)){
  if(!gateBay(state.input,B))return null;
  const shop=STREET_SIGN_SYSTEM.shop_types[sign.shopType];
  if(!shop.frames.band){note(B.id,'gate-band-unavailable');return null;}
  sign.frame='band';sign.blade=false;sign.lit=false;
  const F=STREET_SIGN_SYSTEM.frames.band,r=rng(B.side,B.id+':gate-sign',3),weights={};
  sign.size=[B.width-uniform(r,[.1,.5]),uniform(r,F.h_m)];
  for(let i=0;i<F.substrate.length;i+=2)weights[F.substrate[i]]=F.substrate[i+1]*(STREET_RULES.families[B.family].sign_substrate_bias?.[F.substrate[i]]??1);
  sign.substrate=weighted(r,weights);
  sign.pose.y=B.pose.y+3.2;
  if(B.family==='civic'){
   const palettes=Object.keys(shop.pal).filter(k=>['white_blue','navy_white'].includes(k));
   if(!palettes.length){note(B.id,'civic-sign-palette-unavailable');return null;}
   if(!palettes.includes(sign.palette))sign.palette=palettes[Math.floor(r()*palettes.length)];
  }
 }
 const frame=sign.frame;
 if(frame==='blade'){
  const reach=Math.max(sign.size[0],uniform(rng(B.side,B.id+':blade-out',3),STREET_SIGN_SYSTEM.frames.blade.out_m));
  const p=world(B.pose,[0,0,reach/2]);sign.pose.x=p[0];sign.pose.z=p[2];sign.pose.yaw=B.pose.yaw+Math.PI/2;
 }else if(['standee','cube'].includes(frame)){
  const p=world(B.pose,[0,0,frame==='standee'?.38:.36]);sign.pose.x=p[0];sign.pose.z=p[2];
  sign.pose.y=B.pose.y+(frame==='cube'?.9:sign.size[1]/2);
 }else{
  const p=world(B.pose,[0,0,.06]);sign.pose.x=p[0];sign.pose.z=p[2];
 }
 if(B.family==='french_shophouse'&&frame==='band'){
  if(!Number.isFinite(B.archImpost)){note(B.id,'sign-arch-anchor-unavailable');return null;}
  sign.pose.y=Math.min(sign.pose.y,B.pose.y+B.archImpost-.1-sign.size[1]/2);
  if(sign.pose.y-sign.size[1]/2<B.pose.y+2.6){note(B.id,'sign-arch-clearance');return null;}
 }
 if(frame==='banner'){
  const event=activeEvent(state);if(!event){note(B.id,'banner-event-unavailable');return null;}
  sign.words={primary:event.word,secondary:null};
  const F=state.input.frontages.find(F=>F.id===B.frontageId);
  const t=F?(B.pose.x-F.A[0])*F.tangent[0]+(B.pose.z-F.A[1])*F.tangent[1]:0;
  if(!F||t-sign.size[0]/2<0||t+sign.size[0]/2>F.length){note(B.id,'banner-frontage-width-unavailable');return null;}
 }
 const shop=STREET_SIGN_SYSTEM.shop_types[sign.shopType];
 sign.lit=C.hour!==null&&(C.hour>=18||C.hour<6)&&shop.night!=='none'&&(frame==='lightbox'||frame==='cube'||(frame==='blade'&&sign.substrate==='xd3_t_sign_acrylic'));
 sign.cell=Math.floor(sign.pose.x/300)+':'+Math.floor(sign.pose.z/300);
 if(!sign.size.every(n=>Number.isFinite(n)&&n>0)){note(B.id,'sign-size-unavailable');return null;}
 return freeze(sign);
}

export function prepareSigns(state,note){
 const source=new Map(state.signDescriptors.map(S=>[S.bayId,S])),sides=new Map(state.input.sides.map(S=>[S.id,S])),selected=new Map(),banners=[];
 // Read the entire canonical input, including cells assigned to another worker.
 for(const B of state.input.bays){
  const C=state.choices[B.id],S=sides.get(B.side),U=STREET_RULES.ground_uses[C.groundUse];
  if(!B.eligible||!C.allowSigns)continue;
  const p=probability(U.sign*STREET_RULES.classes[S.c.toUpperCase()].signs*(C.multipliers.signs??1));
  if(rng(B.side,B.id+':sign-presence',3)()>=p)continue;
  const localNote=(id,reason)=>note(B.id,id,reason),sign=correctedDescriptor(state,B,source.get(B.id),localNote);
  if(!sign)continue;
  if(['standee','cube','cart','kiosk'].includes(sign.frame)&&(C.hourFactor===null||C.hourFactor<=0)){note(B.id,B.id,'sign-closed-or-clock-unavailable');continue;}
  if(sign.frame==='banner'){
   const street=S.roadId??S.ri;
   if(banners.some(b=>b.street===street&&Math.hypot(b.x-B.pose.x,b.z-B.pose.z)<40)){note(B.id,B.id,'banner-spacing');continue;}
   banners.push({street,x:B.pose.x,z:B.pose.z});
  }
  selected.set(B.id,sign);
 }
 return selected;
}

export function signCandidate(state,B,sign,note){
 if(!sign)return null;
 let owner=null;
 if(['cart','kiosk'].includes(sign.frame)){
  const item=STREET_SIGN_SYSTEM.frames[sign.frame].item;
  owner=[...state.items,...state.facades].filter(p=>p.item===item&&p.bayId===B.id).sort((a,b)=>compare(a.id,b.id))[0];
  if(!owner){note(B.id,'sign-host-unavailable');return null;}
  const p=owner.pose||{x:owner.x,y:owner.y,z:owner.z,yaw:owner.yaw},scale=owner.scale||[1,1,1];
  const face=STREET_KIT.items.find(i=>i.id===item)?.parts.find(p=>p.face===sign.frame);
  if(!face||!['x','y','z','yaw'].every(k=>Number.isFinite(p[k]))||!Array.isArray(scale)||scale.length!==3||!scale.every(n=>Number.isFinite(n)&&n>0)){note(B.id,'sign-host-transform-unavailable');return null;}
  // Use the host's authored face, not an assumed y=2m or another cart mesh.
  const at=world(p,face.p.map((v,i)=>(v+(i===2?.002:0))*scale[i]));
  sign=freeze({...sign,groupId:owner.groupId??owner.id,size:[sign.size[0]*scale[0],sign.size[1]*scale[1]],pose:{x:at[0],y:at[1],z:at[2],yaw:p.yaw},cell:Math.floor(at[0]/300)+':'+Math.floor(at[2]/300)});
 }
 const [w,h]=sign.size,depth=STREET_SIGN_SYSTEM.frames[sign.frame].depth_m??(sign.blade?.12:.04);
 let box={min:[-.5,-.5,-depth/2],max:[.5,.5,depth/2]},scale=[w,h,1];
 // Floor frames include their feet/body, rather than just the printed face.
 if(sign.frame==='standee')box={min:[-.5,-.5,-.23],max:[.5,.5,.23]};
 if(sign.frame==='cube')box={min:[-.5,-1.5,-.3],max:[.5,.5,.3]};
 const id=sign.id+'/face';
 return {...baseCandidate(B,id,'sign',{...sign.pose},scale,box),collection:'facades',bucket:'signs',renderRole:'sign_face',sign,replacementId:id,
  wallAttachment:!['standee','cube','cart','kiosk'].includes(sign.frame),frameItem:owner?null:STREET_SIGN_SYSTEM.frames[sign.frame].item,
  ...(owner?{ownerId:owner.id,supportId:owner.id,groupId:owner.groupId??owner.id,faceOnly:true}:{})};
}
