import * as THREE from 'three';
import {clearDisc} from '../../clearance.js';
import {TIER,GPU_NAME} from '../../device.js';
import {qaAllowed} from '../../qagate.js';
import {STREET_ON,STREET_WIRES} from './flag.js';
import {streetProfile} from './profile.js';
import {placeStreet,STREET_PASS_IDS} from './place.js';
import {prepareStreetInput} from './input.js';
import {prepareParkedInput} from './parked.js';
import {buildKitMeshes,buildWireMeshes} from './meshes.js';
import {streetMaterials} from './materials.js';
import {updateWireMaterial} from './wire_material.js';
import {itemLod,wireCellVisible} from './cull.js';
export {STREET_ON,streetMaterials};

const sideId=S=>S.id??`${S.ri}:${S.si}:${S.side}`;
const pose=row=>row.pose??row;
const legacyItem=row=>(row.pass??(['pole','attachment','lamp','meter'].includes(row.kind)?1:7))<=2;

export function adaptInput(input,ctx={}){
 const SL=input.SL;
 // Keep the established public sides alias and dispatch callbacks for pass1/2.
 const legacy=SL?{...input,sides:SL.sides,inBuilding:SL.inBuilding,onCarriage:SL.onCarriage,nearPano:SL.nearPano,clearDisc,
  openReal:SL.openReal,obstHit:(x,z,r)=>SL.obst.hit(x,z,r),
  groundY:(x,z)=>Math.max(ctx.groundHeightNoDeck(x,z),ctx.LAND_H)+(SL.onCarriage(x,z)?.11:.18),
  featured:SL.featured,wideAt:(...p)=>SL.roadIdx.wideAt(...p),crossSection:SL.XS}:input;
 const groundY=ctx.surfaceY??input.surfaceY??input.groundY;
 const preparedStreetInput=prepareParkedInput(prepareStreetInput({...legacy,...(groundY?{groundY}:{} )},ctx),
  ctx.streetDensityAt?{densityAt:ctx.streetDensityAt}:{});
 return {...legacy,...(groundY?{groundY}:{}),legacyInput:legacy,preparedStreetInput};
}

function categories(row){
 if(row.pass===6&&row.kind==='bike')return ['bikes'];
 if(row.kind==='umbrella')return ['umbrellas'];
 if(row.pass===5)return ['seating'];
 if(row.item?.startsWith('stall_table'))return row.item.endsWith('_umb')?['stalls','umbrellas']:['stalls'];
 if(row.kind==='cart'||row.item?.startsWith('cart_')||row.item==='ganh'||row.item==='kiosk_steel')return row.item?.endsWith('_umb')?['carts','umbrellas']:['carts'];
 if(row.item?.startsWith('bin_'))return ['bins'];
 if(row.sign&&['standee','cube'].includes(row.sign.frame))return ['standees'];
 return [];
}
function batchCategory(name,row){
 if(/^props_bike/.test(name))return 'bikes';
 if(name==='props_clutter')return ['seating','umbrellas','carts','bins',null,null][row.v]??null;
 if(name==='props_aframes')return 'standees';
 if(name==='props_market_ground'&&row.v===0)return 'stalls';
 if(name==='props_market_ground2'&&row.v===3)return 'seating';
 if(name==='props_market_over'&&[0,1,4].includes(row.v))return 'umbrellas';
 if(name==='props_market_produce')return 'stalls';
 return null;
}

/** Synchronous owner; GPU work starts only when a real renderer is available.
 * Failed/pending generations keep the established pole/wire renderer and all
 * uncovered legacy placements. No shared material/library is disposed here. */
export function buildStreetDressing(input,ctx){
 const profile=ctx.streetProfile??streetProfile(),adapted=adaptInput(input,ctx),base=adapted.preparedStreetInput;
 let plan=placeStreet(adapted,{profile}),staticPlan=plan,disposed=false,current=null,pending=null,epoch=0,failure=null,lost=false;
 // `lit` is part of the immutable sign factory's vertex data. A clock change
 // which changes it must replace that owner too; a night uniform alone cannot
 // turn on faces which were constructed with streetGlow=0.
 const geometryKey=p=>JSON.stringify([p.items,p.wires,p.facades,p.signs,p.seats,p.bikes,p.bikeRows,p.decals],(k,v)=>k==='seq'?undefined:v);
 let geometry=geometryKey(plan);
 const legacyPlan={...plan,items:plan.items.filter(legacyItem)};
 for(const c of legacyPlan.colliders){ctx.addCollider?.(c.x,c.z,c.r);input.SL?.obst.add(c.x,c.z,c.r);}
 const kit=buildKitMeshes(legacyPlan),wires=STREET_WIRES?buildWireMeshes(legacyPlan):[],fallback=[...kit.batches,...wires].map(b=>b.mesh);
 const meshes=[...fallback];for(const mesh of fallback)ctx.scene.add(mesh);
 const dir=new THREE.Vector3(),last=new THREE.Vector3(Infinity,Infinity,Infinity),lastDir=new THREE.Vector3(),matrix=new THREE.Matrix4(),quat=new THREE.Quaternion(),axis=new THREE.Vector3(0,1,0),scale=new THREE.Vector3(1,1,1),position=new THREE.Vector3();
 const legacyBatches=[],legacyColliders=[],coverageMap=new Map(),coverageIds=new Set(),updates=[];
 let hiddenWires=false,hiddenKit=false,force=true,legacyChanged=false,clockKey=null,nightStep=-1,cameraNow,atlas=null,readyFlag=false,frame=null,replans=0,builds=0;
 let resolveFirst,rejectFirst;
 const firstReady=new Promise((yes,no)=>{resolveFirst=yes;rejectFirst=no;});firstReady.catch(()=>{});
 let ready=firstReady;
 const key=(cat,S,k)=>cat+'|'+sideId(S)+'|'+k;
 function slotAt(p,cat){
  let best=null,score=Infinity;
  for(const S of base.nearSides(p.x,p.z,1)){
   const along=(p.x-S.ax)*S.ux+(p.z-S.az)*S.uz,lat=(p.x-S.ax)*S.nx+(p.z-S.az)*S.nz;
   if(along<0||along>S.L||lat<S.xs.curb-1.5||lat>S.xs.fac+1)continue;
   const d=Math.abs(lat-(S.xs.curb+S.xs.fac)/2);
   if(d<score){best=key(cat,S,Math.max(0,Math.min(S.n-1,Math.floor((along-S.off)/3))));score=d;}
  }
  return best;
 }
 function legacyKeys(cat,row){
  if(!cat)return [];
  const direct=row.side&&Number.isInteger(row.slot)?key(cat,{id:row.side},row.slot):slotAt(pose(row),cat);
  return direct?[direct]:[];
 }
 function reconcile(){
  for(const b of legacyBatches){
   for(let i=0;i<b.keys.length;i++)b.mask[i]=Number(b.keys[i].some(k=>coverageMap.has(k)));
   b.cull.idx.fill(-1);b.cull.last=-1;
  }
  for(const record of legacyColliders){
   const covered=record.keys.some(k=>coverageMap.has(k));
   // world.colIdx retains these exact objects. Moving the owned circle, as the
   // world's ghost-collider cleanup does, also retires its cached grid entry.
   // Final legacy emission may already have rejected this support. Acquire
   // only an unchanged circle, and restore only our own detached coordinates.
   if(covered&&!record.retired&&record.collider.x===record.x&&record.collider.z===record.z){
    record.collider.x=1e7;record.collider.z=1e7;record.retired=true;
   }else if(!covered&&record.retired){
    if(record.collider.x===1e7&&record.collider.z===1e7){record.collider.x=record.x;record.collider.z=record.z;}
    record.retired=false;
   }
  }
  legacyChanged=true;syncAtlas();
 }
 function setCoverage(on){
  readyFlag=on;coverageMap.clear();coverageIds.clear();
  if(on){
   for(const row of [...plan.items,...plan.facades,...plan.seats,...plan.bikes])for(const cat of categories(row)){
    // A frontage may be wider than a street slot. Own the actual placed slot,
    // not its nearest frontage's centre (which would leave duplicate stalls).
    const k=slotAt(pose(row),cat);if(!k)continue;
    if(!coverageMap.has(k))coverageMap.set(k,new Set());coverageMap.get(k).add(row.groupId??row.id);
   }
   const signs=new Set(plan.signs.map(s=>s.id));
   for(const owner of plan.ownership)if(signs.has(owner.signId??owner.id))for(const id of owner.legacyIds??[])coverageIds.add(id);
  }
  reconcile();
 }
 const atlasPredicate=id=>readyFlag&&coverageIds.has(id);
 function syncAtlas(){
  if(disposed)return;
  const next=ctx.shopSignAtlas??globalThis.window?.__hp?.world?.shopSignAtlas;
  if(next!==atlas){atlas?.setStreetCoverage?.(null);atlas=next??null;}
  atlas?.setStreetCoverage?.(readyFlag&&coverageIds.size?atlasPredicate:null);
 }
 function facts(){
  const hp=globalThis.window?.__hp,provided=ctx.streetFacts?.()??{};
  const t=ctx.dayNight??hp?.dayNight,w=provided.weather??ctx.weather?.current??hp?.weather?.current??input.weather??null;
  const hour=Object.hasOwn(provided,'hour')?provided.hour:Number.isFinite(t?.t)?t.t*24:input.hour??null;
  // The existing QA date owner is also the real tree-season date owner. Lunar
  // and holiday facts remain explicit; no calendar is synthesized here.
  const date=provided.date??ctx.date??hp?.world?.trees?.getDate?.()??input.date??null;
  const weather=w?{...w,wet:w.wet??w.wetness??w.precipitation??0}:null;
  return {hour:Number.isFinite(hour)?((hour%24)+24)%24:null,date,weather,events:provided.events??input.events??null,lunar:provided.lunar??input.lunar??null};
 }
 function factKey(f){
  const w=f.weather;
  const date=f.date&&typeof f.date==='object'?[f.date.year??null,f.date.month,f.date.day]:f.date;
  return JSON.stringify([f.hour===null?null:Math.floor(f.hour),date,w?.state??null,!!(w?.wet||w?.rain||w?.wetness>0||w?.precipitation>.05),f.events,f.lunar]);
 }
 function removeCurrent(){
  setCoverage(false);pending?.dispose();pending=null;current?.dispose();current=null;
  meshes.splice(0,meshes.length,...fallback);frame=null;
 }
 function launch(renderer){
  const token=++epoch;builds++;let candidate;
  pending={dispose(){}};
  const work=(async()=>{
   // In particular, OFF must not import the vehicle/card/material owner graph.
   const factory=ctx.streetVisualsFactory??(await import('./render.js')).buildStreetVisuals;
   if(disposed||lost||token!==epoch)throw Error('Stale street activation');
   candidate=factory(plan,{...ctx.streetVisualOptions,renderer,profile,
    shadowPasses:ctx.streetShadowPasses??0,castShadow:ctx.streetShadowPasses>0});
   pending=candidate;
   await candidate.ready;
   if(disposed||token!==epoch){candidate.dispose();throw Error('Stale street activation');}
   const measured=candidate.frameStats();
   if(measured.ready!==true)throw Error('Street factory did not publish readiness');
   pending=null;current=candidate;failure=null;
   for(const mesh of current.meshes)ctx.scene.add(mesh);
   meshes.splice(0,meshes.length,...fallback,...current.meshes);
   // Readiness includes a successful view update, not just asset acquisition.
   force=true;if(cameraNow)update(cameraNow);
   if(!readyFlag)throw Error(failure?.message??'Street view is not ready');
   resolveFirst(api);return api;
  })().catch(error=>{if(token!==epoch)candidate?.dispose();else failed(error,token);throw error;});
  work.catch(()=>{});ready=work;
 }
 function failed(error,token){
  if(disposed||token!==epoch)return;
  failure={message:error.message,phase:'activation'};removeCurrent();rejectFirst(error);force=true;
 }
 function publish(){if(qaAllowed()&&globalThis.window?.__hp){window.__hp.gfx||={};window.__hp.gfx.street=api;}}
 function updateFallback(camera,view){
  for(const b of kit.batches){b.mesh.count=0;b.activeTriangles=0;}
  for(const item of legacyPlan.items){
   const lod=itemLod(item,view,profile);if(lod<0)continue;
   position.set(item.x,item.y,item.z);quat.setFromAxisAngle(axis,item.yaw);matrix.compose(position,quat,scale);
   for(const b of kit.batches)if(b.lod===lod&&b.variants.has(item.item)){
    const i=b.mesh.count++;b.mesh.setMatrixAt(i,matrix);b.mesh.geometry.attributes.aVariant.setX(i,b.variants.get(item.item));b.activeTriangles+=kit.costs[item.item][lod][b.key];
   }
  }
  for(const b of kit.batches){b.mesh.visible=!current&&!hiddenKit&&b.mesh.count>0;b.mesh.instanceMatrix.needsUpdate=true;b.mesh.geometry.attributes.aVariant.needsUpdate=true;}
  for(const b of wires)b.mesh.visible=!current&&!hiddenWires&&wireCellVisible(b.cell,view,profile,b.bounds);
  for(const mesh of fallback)mesh.castShadow=mesh.userData.streetCast;
 }
 function update(camera){
  if(disposed)return;const start=performance.now();cameraNow=camera;publish();syncAtlas();
  const f=facts(),nextKey=factKey(f);
  if(clockKey===null){clockKey=nextKey;if(nextKey!==factKey(base))refresh(f);}
  else if(nextKey!==clockKey){clockKey=nextKey;refresh(f);}
  const renderer=ctx.renderer??globalThis.window?.__hp?.renderer;
  if(renderer?.domElement&&renderer.domElement!==listenedTarget){
   listenedTarget?.removeEventListener('webglcontextlost',contextLost);listenedTarget?.removeEventListener('webglcontextrestored',onRestored);
   listenedTarget=renderer.domElement;listenedTarget.addEventListener('webglcontextlost',contextLost);listenedTarget.addEventListener('webglcontextrestored',onRestored);
  }
  if(renderer&&!lost&&!current&&!pending&&!failure)launch(renderer);
  camera.getWorldDirection(dir);
  const night=ctx.streetNight?.()??ctx.dayNight?.night??globalThis.window?.__hp?.dayNight?.night??(ctx.sharedMats?.lampGlow?.emissiveIntensity??0)/1.6;
  const step=Math.round(night*64);
  if(!force&&last.distanceToSquared(camera.position)<=4&&lastDir.dot(dir)>Math.cos(3*Math.PI/180)&&step===nightStep)return;
  force=false;last.copy(camera.position);lastDir.copy(dir);nightStep=step;
  const view={position:camera.position,direction:dir,isOrthographicCamera:camera.isOrthographicCamera};
  if(renderer)updateWireMaterial(profile,camera,renderer.domElement?.height??360);
  const mats=streetMaterials();mats.emit.emissiveIntensity=night*1.9;
  if(current){
   try{
    current.update(camera,{night,shadowPasses:ctx.streetShadowPasses??0,worldSample:ctx.streetWorldSample?.()});frame=current.frameStats();
    if(!frame.ready||frame.contextLost||frame.failure)throw Error(frame.failure?.message??'Street readiness lost');
    if(!readyFlag)setCoverage(true);
    for(const mesh of current.meshes){
     const wire=mesh.name.includes('wire');if(wire?!STREET_WIRES||hiddenWires:hiddenKit)mesh.visible=false;
    }
   }catch(error){failure={message:error.message,phase:'update'};removeCurrent();}
  }
  updateFallback(camera,view);
  if(qaAllowed()&&updates.length<1000)updates.push(performance.now()-start);
 }
 function refresh(f){
  replans++;
  const preparedStreetInput=Object.freeze({...base,...f});
  const next=placeStreet({...adapted,preparedStreetInput},{profile,staticPlan}),nextGeometry=geometryKey(next);
  plan=next;
  if(nextGeometry!==geometry){epoch++;removeCurrent();failure=null;geometry=nextGeometry;}
  force=true;
 }
 function frameStats(){
  const materials={opaque:{calls:0,triangles:0,submittedTriangles:0},emit:{calls:0,triangles:0,submittedTriangles:0},wires:{calls:0,triangles:0,submittedTriangles:0}};
  const legacy={calls:0,triangles:0,submittedTriangles:0,shadowTriangles:0,shadowSubmittedTriangles:0,materials};
  for(const b of kit.batches)if(b.mesh.visible&&b.mesh.count){legacy.calls++;legacy.triangles+=b.activeTriangles;legacy.submittedTriangles+=kit.costs.variants[b.lod][b.key]*b.mesh.count;
   materials[b.key].calls++;materials[b.key].triangles+=b.activeTriangles;materials[b.key].submittedTriangles+=kit.costs.variants[b.lod][b.key]*b.mesh.count;
   if(b.mesh.castShadow){legacy.shadowTriangles+=b.activeTriangles;legacy.shadowSubmittedTriangles+=kit.costs.variants[b.lod][b.key]*b.mesh.count;}}
  for(const b of wires)if(b.mesh.visible){legacy.calls++;legacy.triangles+=b.triangles;legacy.submittedTriangles+=b.triangles;materials.wires.calls++;materials.wires.triangles+=b.triangles;materials.wires.submittedTriangles+=b.triangles;}
  return {materials,...(frame??legacy),profile,tier:TIER,gpu:GPU_NAME,ready:readyFlag,contextLost:lost,failure,passIds:STREET_PASS_IDS,passCounts:plan.passCounts,
   legacyCoverage:{slots:coverageMap.size,signIds:coverageIds.size,retiredColliders:legacyColliders.filter(c=>c.retired).length},replans,builds};
 }
 function stats(){const sorted=[...updates].sort((a,b)=>a-b);return {...plan.stats,profile,passIds:STREET_PASS_IDS,passCounts:plan.passCounts,frame:frameStats(),updateMedianMs:sorted.length?sorted[Math.floor(sorted.length/2)]:null,updateSamples:sorted.length};}
 function setVisible(kind,on){if(!qaAllowed())return;if(kind==='wires')hiddenWires=!on;else if(kind==='kit')hiddenKit=!on;else return;force=true;if(cameraNow)update(cameraNow);}
 function bindLegacyBatch(cull,list){
  const keys=list.map(row=>legacyKeys(batchCategory(cull.mesh.name,row),row));
  if(!keys.some(k=>k.length))return;
  const mask=new Uint8Array(list.length);cull.streetMask=mask;legacyBatches.push({cull,keys,mask});reconcile();
 }
 function bindLegacyColliders(lists,colliders,start){
  const at=new Map();
  const add=(cat,row)=>{const k=row.x+':'+row.z,keys=legacyKeys(cat,row);if(!at.has(k))at.set(k,[]);at.get(k).push(...keys);};
  for(const [cat,rows]of Object.entries(lists))if(cat!=='people')for(const row of rows)add(cat,row);
  const people=new Set((lists.people??[]).map(row=>row.x+':'+row.z));
  for(let i=start;i<colliders.length;i++){const collider=colliders[i],k=collider.x+':'+collider.z,keys=at.get(k);if(keys?.length&&!people.has(k))legacyColliders.push({collider,keys:[...new Set(keys)],x:collider.x,z:collider.z});}
  reconcile();
 }
 function contextLost(event){event?.preventDefault?.();if(disposed)return;lost=true;epoch++;removeCurrent();failure={phase:'context',message:'Street context lost'};force=true;}
 function restore(){if(disposed)return Promise.reject(Error('Street dressing disposed'));lost=false;failure=null;force=true;if(cameraNow)update(cameraNow);return ready;}
 function dispose(){
  if(disposed)return;disposed=true;epoch++;removeCurrent();atlas?.setStreetCoverage?.(null);atlas=null;
  rejectFirst(Error('Street dressing disposed before readiness'));
  for(const mesh of fallback){mesh.removeFromParent();mesh.geometry.dispose();mesh.dispose?.();}
  meshes.length=0;legacyBatches.length=0;legacyColliders.length=0;
  const target=ctx.renderer?.domElement??listenedTarget;target?.removeEventListener('webglcontextlost',contextLost);target?.removeEventListener('webglcontextrestored',onRestored);
  if(globalThis.window?.__hp?.gfx?.street===api)delete window.__hp.gfx.street;
 }
 const onRestored=()=>{restore().catch(()=>{});};
 let listenedTarget=ctx.renderer?.domElement;
 listenedTarget?.addEventListener('webglcontextlost',contextLost);listenedTarget?.addEventListener('webglcontextrestored',onRestored);
 const api={get plan(){return plan;},meshes,get ready(){return ready;},update,stats,frameStats,setVisible,dispose,restore,contextLost,
  covers:(cat,S,k)=>readyFlag&&coverageMap.has(key(cat,S,k)),coverage:()=>[...coverageMap].map(([slot,ids])=>({slot,ids:[...ids].sort(),ready:true})),
  bindLegacyBatch,bindLegacyColliders,takeLegacyChange(){const value=legacyChanged;legacyChanged=false;return value;}};
 return api;
}
