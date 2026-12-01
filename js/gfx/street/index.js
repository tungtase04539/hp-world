import * as THREE from 'three';
import {clearDisc} from '../../clearance.js';
import {TIER,GPU_NAME} from '../../device.js';
import {qaAllowed} from '../../qagate.js';
import {STREET_ON,STREET_WIRES} from './flag.js';
import {streetProfile} from './profile.js';
import {placeStreet,placeStreetAsync,STREET_PASS_IDS} from './place.js';
import {createStreetYield,streetNow} from './yield.js';
import {prepareStreetInput} from './input.js';
import {prepareParkedInput} from './parked.js';
import {buildKitMeshes,buildWireMeshes} from './meshes.js';
import {streetMaterials} from './materials.js';
import {updateWireMaterial} from './wire_material.js';
import {itemLod,wireCellVisible,validateDressingCaps,dressingAdmission} from './cull.js';
import {STREET_SIGN_SYSTEM} from './street_data.js';
import {trimWires,WIRE_RADIUS} from './wires.js';
import {createStreetResidency,streetWireCells,disposeStreetGeometry} from './residency.js';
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

const visualCollections=['items','wires','facades','signs','seats','bikes','bikeRows','decals'];
const visualKey=plan=>JSON.stringify(visualCollections.map(k=>plan[k]),(key,value)=>key==='seq'?undefined:value);
const permanent=row=>(legacyItem(row)||row.pass===3)&&row.item!=='flag_holder'&&!['cart','kiosk'].includes(row.sign?.frame);
export function streetVisualParts(plan){
 validateDressingCaps(plan);
 const staticIds=new Set([...plan.items,...plan.facades].filter(permanent).map(r=>r.id));
 const fixed={...plan},timed={...plan};
 for(const key of visualCollections){
  const keep=row=>key==='wires'||staticIds.has(row.id);
  fixed[key]=plan[key].filter(keep);timed[key]=plan[key].filter(r=>!keep(r));
 }
 // The night uniform controls light intensity. Eligibility is static, so a
 // clock change does not need another lettering atlas or geometry allocation.
 fixed.signs=fixed.signs.map(sign=>({...sign,lit:['lightbox','cube','blade'].includes(sign.frame)&&STREET_SIGN_SYSTEM.shop_types[sign.shopType]?.night!=='none'}));
 fixed.facades=fixed.facades.map(row=>row.sign?{...row,sign:fixed.signs.find(s=>s.id===row.sign.id)??row.sign}:row);
 fixed.bikeLods={near:[],mid:[]};
 // Decal parent validation spans both resource owners. Carry IDs only in this
 // render-only view; the immutable public plan and its bytes stay unchanged.
 timed.input={...plan.input,bays:[...(plan.input?.bays??[]),...fixed.items.map(({id})=>({id})),...fixed.facades.map(({id})=>({id}))]};
 return [fixed,timed];
}
/** Aggregate the two real owners without summing limits, LOD IDs or shared
 * library storage. Per-cell batching and budget admission remain cumulative. */
export function combineStreetStats(plan,rows,view={}){
 const fields=['calls','triangles','submittedTriangles','shadowCalls','shadowTriangles','shadowSubmittedTriangles','visible'];
 const add=(parts,keys=fields)=>Object.fromEntries(keys.map(k=>[k,parts.reduce((n,p)=>n+(typeof p?.[k]==='number'?p[k]:0),0)]));
 const out={profile:plan.profile,...add(rows,fields.filter(k=>k!=='visible')),visible:Object.assign({},...rows.map(r=>r.visible??{})),
  street:add(rows.map(r=>r.street)),perPass:Object.fromEntries(STREET_PASS_IDS.map(id=>[id,add(rows.map(r=>r.perPass?.[id]),[...fields,'textureBytes','canvases','renderTargets','canvasAndPixelBackingBytes','cpuBackingBytes','bakePeakBytes','leaseSlots'])])),
  ready:rows.length===2&&rows.every(r=>r.ready===true),complete:rows.every(r=>r.complete===true),failure:rows.find(r=>r.failure)?.failure??null,contextLost:rows.some(r=>r.contextLost)};
 for(const id of STREET_PASS_IDS)out.perPass[id].sharedLibraryTextureBytes=Math.max(0,...rows.map(r=>r.perPass?.[id]?.sharedLibraryTextureBytes??0));
 const cells=new Map();for(const row of rows)for(const cell of row.cells??[]){const parts=cells.get(cell.cell)??[];parts.push(cell);cells.set(cell.cell,parts);}
 out.cells=[...cells].sort(([a],[b])=>a.localeCompare(b)).map(([cell,parts])=>({cell,...add(parts,[...fields,'kitCalls','bikeCalls','decalCalls'])}));
 out.callsTotal=out.calls+out.shadowCalls;out.trianglesPipeline=out.submittedTriangles+out.shadowSubmittedTriangles;
 if(rows.some(r=>r.budget)){
  out.budget=dressingAdmission(plan.profile,out,out.street,view);
  out.budget.cellChecks=out.cells.map(c=>({cell:c.cell,kitCalls:c.kitCalls,bikeCalls:c.bikeCalls,decalCalls:c.decalCalls,ok:c.kitCalls<=13&&c.bikeCalls<=2&&c.decalCalls<=1}));
  out.budget.ok&&=out.budget.cellChecks.every(c=>c.ok);
 }
 const resources=rows.map(r=>r.resources).filter(Boolean);
 out.residency=add(rows.map(r=>r.residency),['cells','pendingCells','pendingPages','admitted','evicted','textureBytes','cpuBytes','peakTextureBytes','peakCpuBytes']);
 out.residency.cells=new Set(rows.flatMap(r=>Object.values(r.residency?.categories??{}).flatMap(c=>c.cells))).size;
 if(resources.length){
  out.resources=add(resources,['geometryBytes','textureBytes','cpuBackingBytes','rangeMetadataRows','gpuBytes','textures','canvases','renderTargets','warmRegistrations','leaseSlots','bakePeakBytes']);
  out.resources.externalGeometryBytes=Math.max(0,...resources.map(r=>r.externalGeometryBytes??0));const duplicate=resources.reduce((n,r)=>n+(r.externalGeometryBytes??0),0)-out.resources.externalGeometryBytes;for(const key of ['geometryBytes','cpuBackingBytes','gpuBytes'])out.resources[key]-=duplicate;
  for(const key of ['sharedTextureBytes','sharedCpuBackingBytes'])out.resources[key]=Math.max(0,...resources.map(r=>r[key]??0));
  const limits=resources.map(r=>r.limitBytes).filter(Number.isFinite);out.resources.limitBytes=limits.length?Math.min(...limits):null;
  out.resources.owners=resources.map(r=>r.owners);out.resources.shared=resources.find(r=>r.shared)?.shared??null;
  out.resources.fits=resources.every(r=>r.fits!==false)&&(out.resources.limitBytes===null||(out.resources.textureBytes+out.resources.sharedTextureBytes<=out.resources.limitBytes&&out.resources.cpuBackingBytes+out.resources.sharedCpuBackingBytes<=out.resources.limitBytes));
 }
 const diagnostics=parts=>{
  const result={};for(const part of parts)for(const [key,value]of Object.entries(part)){
   if(typeof value==='number')result[key]=(result[key]??0)+value;
   else if(Array.isArray(value))result[key]=[...(result[key]??[]),...value];
   else if(value&&typeof value==='object')result[key]=diagnostics([result[key]??{},value]);
   else result[key]??=value;
  }return result;
 };
 out.diagnostics=Object.fromEntries(['signs','bikes','decals'].map(kind=>{const parts=rows.map(r=>r.diagnostics?.[kind]).filter(Boolean);return [kind,parts.length?diagnostics(parts):null];}));
 return out;
}
/** Stable resource owner. Only a changed static/timed partition is replaced. */
export function retainedStreetVisuals(plan,options,factory){
 const meshes=[],slots=[null,null],pendingOwners=new Set();let disposed=false,revision=0,ready=Promise.resolve(),lastPlan=plan,lastView={},lastCamera=options.camera;
 const synchronize=()=>meshes.splice(0,meshes.length,...slots.flatMap(s=>s?.owner.meshes??[]));
 function replacePlan(next){
  lastPlan=next;const generation=++revision,parts=streetVisualParts(next),pending=[];
  for(let i=0;i<2;i++){
   const key=visualKey(parts[i]);if(slots[i]?.key===key)continue;
   const owner=factory(parts[i],{...options,camera:lastCamera});pendingOwners.add(owner);pending.push({i,key,owner});
  }
  ready=(async()=>{
   try{
    await Promise.all(pending.map(s=>s.owner.ready));
    if(disposed||generation!==revision)throw Error('Stale street partition');
    for(const slot of pending){slots[slot.i]?.owner.dispose();slots[slot.i]=slot;pendingOwners.delete(slot.owner);}
    synchronize();return api;
   }catch(error){for(const slot of pending){slot.owner.dispose();pendingOwners.delete(slot.owner);}throw error;}
  })();ready.catch(()=>{});return ready;
 }
 const api={meshes,get ready(){return ready;},get plan(){return lastPlan;},get owners(){return slots.map(s=>s?.owner??null);},replacePlan,
  update(camera,view){lastCamera=camera;lastView=view??{};for(const owner of pendingOwners)owner.update(camera,view);for(const slot of slots)slot?.owner.update(camera,view);synchronize();
   const stats=api.frameStats();if(stats.resources&&(stats.resources.textureBytes+stats.resources.sharedTextureBytes>.85*stats.resources.limitBytes||stats.resources.cpuBackingBytes+stats.resources.sharedCpuBackingBytes>.85*stats.resources.limitBytes))throw Object.assign(Error('Street dressing resident resources exceed whole-profile budget'),{resources:stats.resources});if(stats.budget?.ok===false||stats.resources?.fits===false)throw Error('Combined street owners exceed literal budget: '+JSON.stringify(stats.budget));},
  frameStats(){return combineStreetStats(lastPlan,(slots.some(Boolean)?slots.map(s=>s?.owner).filter(Boolean):[...pendingOwners]).map(owner=>owner.frameStats()),lastView);},
  dispose(){if(disposed)return;disposed=true;revision++;for(const owner of pendingOwners)owner.dispose();pendingOwners.clear();for(const slot of slots)slot?.owner.dispose();slots.fill(null);meshes.length=0;}};
 replacePlan(plan);return api;
}

/** Placement journal: defer candidate callbacks until coverage is known, then
 * execute only uncovered slots. A failed owner replays suppressed callbacks once.
 * Callbacks own placement/occupancy, and a flush observer uploads their new rows. */
export function legacyPlacementJournal(covers){
 const entries=[];let pending=true,failed=false,observer=null,flushing=false;
 function flush(){
  if(pending||flushing)return;flushing=true;let changed=false;
  try{for(const row of entries)if(!row.done&&(failed||!covers(row.category,row.side,row.slot))){row.done=true;row.place();changed=true;}}
  finally{flushing=false;}
  if(changed)observer?.();
 }
 return {defer(category,side,slot,place){
  if(failed||!pending&&!covers(category,side,slot))return false;
  entries.push({category,side,slot,place,done:false});return true;
 },settle(ok){pending=false;failed=!ok;flush();},onFlush(fn){observer=fn;},
 stats(){return {pending,queued:entries.filter(r=>!r.done).length,replayed:entries.filter(r=>r.done).length};}};
}

/** Synchronous owner; GPU work starts only when a real renderer is available.
 * Failed/pending generations keep the established pole/wire renderer and all
 * uncovered legacy placements. No shared material/library is disposed here. */
export function buildStreetDressing(input,ctx){
 const profile=ctx.streetProfile??streetProfile(),adapted=adaptInput(input,ctx),base=adapted.preparedStreetInput;
 const streetplans=qaAllowed()?new URLSearchParams(globalThis.location?.search??'').get('streetplans'):null;
 const deferred=base.bays.length>256||streetplans!==null;
 const initialPlanStartedAtMs=streetNow();
 const seed=deferred?placeStreet(adapted,{profile,legacyOnly:true}):null;
 let plan=deferred?{version:1,profile,input:{hour:base.hour,date:base.date,weather:base.weather},items:seed.items,wires:trimWires(seed.wires,profile),colliders:seed.colliders,
  stats:seed.stats,facades:[],signs:[],seats:[],bikes:[],bikeRows:[],decals:[],groups:[],ownership:[],bikeLods:{near:[],mid:[]},passIds:STREET_PASS_IDS,
  passCounts:{1:seed.items.length,2:trimWires(seed.wires,profile).length,3:0,4:0,5:0,6:0,7:0,8:0}}:placeStreet(adapted,{profile});
 let staticPlan=deferred?null:plan,needsInitialPlan=deferred,planning=false,planEpoch=0,disposed=false,current=null,pending=null,epoch=0,failure=null,lost=false;
 let staticFacts=deferred?null:structuredClone({hour:base.hour,date:base.date,weather:base.weather,events:base.events,lunar:base.lunar}),planOriginFacts=staticFacts,
  planSource='live',planKey=null,qaPlanLoader=null,planFetch=null;
 let pendingFacts=null,bootPending=deferred,bootTimer=null,bootPreviousKey=null,bootFirstParts=null,bootUpdates=0;
 const bootFactChanges=[],refreshCauses=[],waiters=new Set();let taskYield=createStreetYield();
 let planStartedAtMs=deferred?null:initialPlanStartedAtMs,firstReadyAtMs=null,lastPlanMs=deferred?null:streetNow()-initialPlanStartedAtMs,
  lastPlanSlices=0,lastPlanYields=0,cancelledPlans=0,coalescedRefreshes=0,
  firstPlanMs=lastPlanMs,firstPlanSlices=0,planBusyMs=0,activationsWhilePlanning=0;
 const geometryKey=visualKey;
 let geometry=geometryKey(plan);
 const legacyPlan={...plan,items:plan.items.filter(legacyItem)};
 for(const c of legacyPlan.colliders){ctx.addCollider?.(c.x,c.z,c.r);input.SL?.obst.add(c.x,c.z,c.r);}
 const kit=buildKitMeshes(legacyPlan),wires=[],fallback=kit.batches.map(b=>b.mesh);
 const fallbackResidency=createStreetResidency({categories:{wires:{cells:STREET_WIRES?streetWireCells(legacyPlan.wires):[],radius:WIRE_RADIUS[profile][1]}},
  onAdmit(kind,cell){const batches=buildWireMeshes({...legacyPlan,wires:cell.rows});wires.push(...batches);for(const b of batches){fallback.push(b.mesh);ctx.scene.add(b.mesh);}return batches;},
  onEvict(kind,cell,batches){for(const b of batches){disposeStreetGeometry(b.mesh);wires.splice(wires.indexOf(b),1);fallback.splice(fallback.indexOf(b.mesh),1);}}});
 const meshes=[...fallback];for(const mesh of fallback)ctx.scene.add(mesh);
 const dir=new THREE.Vector3(),last=new THREE.Vector3(Infinity,Infinity,Infinity),lastDir=new THREE.Vector3(),matrix=new THREE.Matrix4(),quat=new THREE.Quaternion(),axis=new THREE.Vector3(0,1,0),scale=new THREE.Vector3(1,1,1),position=new THREE.Vector3();
 const legacyBatches=[],legacyColliders=[],coverageMap=new Map(),coverageIds=new Set(),updates=[];
 let hiddenWires=false,hiddenKit=false,force=true,legacyChanged=false,clockKey=null,nightStep=-1,cameraNow,atlas=null,readyFlag=false,frame=null,replans=0,builds=0;
 let resolveFirst,rejectFirst;
 let firstReady=new Promise((yes,no)=>{resolveFirst=yes;rejectFirst=no;});firstReady.catch(()=>{});
 let ready=firstReady;
 const placements=legacyPlacementJournal((cat,S,k)=>coverageMap.has(key(cat,S,k)));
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
  if(on&&firstReadyAtMs===null)firstReadyAtMs=streetNow();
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
  if(on)placements.settle(true);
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
  const snapshot=value=>value&&typeof value==='object'?structuredClone(value):value;
  return {hour:Number.isFinite(hour)?((hour%24)+24)%24:null,date:snapshot(date),weather,events:snapshot(provided.events??input.events??null),lunar:snapshot(provided.lunar??input.lunar??null)};
 }
 function factKey(f){
  const w=f.weather;
  const date=f.date&&typeof f.date==='object'?[f.date.year??null,f.date.month,f.date.day]:f.date;
  return JSON.stringify([f.hour===null?null:Math.floor(f.hour),date,w?.state??null,!!(w?.wet||w?.rain||w?.wetness>0||w?.precipitation>.05),f.events,f.lunar]);
 }
 function planTriggerKey(f){return JSON.stringify([f.hour===null?null:Math.floor(f.hour),(f.weather?.wet??f.weather?.rain??0)>0,f.events,f.lunar]);}
 function changedFacts(before,after){
  const components=key=>{const p=JSON.parse(key);return [p[0],p[1],[p[2],p[3]],p[4],p[5]];};
  const a=components(factKey(before)),b=components(factKey(after));
  return ['hour','date','weather','events','lunar'].filter((name,i)=>JSON.stringify(a[i])!==JSON.stringify(b[i]));
 }
 function clearBootTimer(){if(bootTimer!==null){clearTimeout(bootTimer);bootTimer=null;}}
 function observeBootFacts(nextKey){
  if(bootUpdates>=2)return;
  const parts=JSON.parse(nextKey),components=[parts[0],parts[1],[parts[2],parts[3]],parts[4],parts[5]];
  if(bootUpdates++===0)bootFirstParts=components;
  else{
   const names=['hour','date','weather','events','lunar'];
   for(let i=0;i<names.length;i++)if(JSON.stringify(components[i])!==JSON.stringify(bootFirstParts[i]))bootFactChanges.push(names[i]);
   bootFirstParts=null;
  }
 }
 function boot(f,nextKey){
  if(bootPreviousKey===null){
   // A real timer is independent of both patched QA clocks and future frames.
   bootTimer=setTimeout(()=>{
    bootTimer=null;if(disposed||lost||!bootPending||planning||failure)return;
    bootPending=false;refresh(facts());
   },3000);
  }
  const stable=bootPreviousKey===nextKey;bootPreviousKey=nextKey;
  if(stable&&f.weather!==null&&f.date!==null){bootPending=false;clearBootTimer();refresh(f);}
 }
 function residencySettled(){const r=current?.frameStats().residency;return !r||r.pendingCells===0&&r.pendingPages===0;}
 function isSettled(){return readyFlag&&!planning&&!needsInitialPlan&&!pending&&residencySettled()&&(!pendingFacts||planTriggerKey(pendingFacts)===clockKey);}
 function hasFirstReady(){return firstReadyAtMs!==null&&current!==null&&residencySettled();}
 function settlement(mode,ms){return mode==='firstReady'?{ready:readyFlag,planning,firstReadyAtMs,ms,mode}:{ready:true,planning:false,ms,source:planSource};}
 function notifySettled(error=null){
  error??=disposed?Error('Street dressing disposed'):failure?Object.assign(Error(failure.message),{resources:failure.resources??null}):null;
  const now=streetNow();
  for(const waiter of waiters){
   if(!error&&!(waiter.mode==='firstReady'?hasFirstReady():isSettled()))continue;
   waiters.delete(waiter);clearTimeout(waiter.timer);
   if(error)waiter.reject(error);else waiter.resolve(settlement(waiter.mode,now-waiter.start));}
 }
 function whenSettled({timeoutMs=30000,firstReady=false}={}){
  return new Promise((resolve,reject)=>{
   if(!qaAllowed())return reject(Error('Street whenSettled requires local QA'));
   if(disposed)return reject(Error('Street dressing disposed'));
   if(failure)return reject(Object.assign(Error(failure.message),{resources:failure.resources??null}));
   if(!Number.isFinite(timeoutMs)||timeoutMs<=0)return reject(Error('Positive finite street settlement timeout required'));
   const mode=firstReady?'firstReady':'strict';
   if(firstReady?hasFirstReady():isSettled())return resolve(settlement(mode,0));
   if(waiters.size>=32)return reject(Error('Street settlement waiter limit reached'));
   const waiter={resolve,reject,mode,start:streetNow(),timer:null};
   waiter.timer=setTimeout(()=>{waiters.delete(waiter);reject(Error('Street settlement timeout'));},timeoutMs);waiters.add(waiter);
  });
 }
 function removeCurrent(){
  setCoverage(false);pending?.dispose();pending=null;current?.dispose();current=null;
  meshes.splice(0,meshes.length,...fallback);frame=null;
 }
 function launch(renderer){
  const token=++epoch;builds++;let candidate;
  if(planning)activationsWhilePlanning++;
  pending={dispose(){}};
  const work=(async()=>{
   // In particular, OFF must not import the vehicle/card/material owner graph.
   const factory=ctx.streetVisualsFactory??(await import('./render.js')).buildStreetVisuals;
   if(disposed||lost||token!==epoch)throw Error('Stale street activation');
   fallbackResidency.update(null);
   candidate=retainedStreetVisuals(plan,{...ctx.streetVisualOptions,renderer,profile,camera:cameraNow,scene:ctx.scene,sceneRT:ctx.streetVisualOptions?.sceneRT??ctx.streetRenderTarget??globalThis.window?.__hp?.post?.scenePass?.sceneRT??renderer.getRenderTarget?.(),additionalBatches:()=>kit.batches,
    onResidencySettled(){force=true;if(cameraNow)update(cameraNow);notifySettled();},
    shadowPasses:ctx.streetShadowPasses??0,castShadow:ctx.streetShadowPasses>0},factory);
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
   if(!readyFlag)throw Object.assign(Error(failure?.message??'Street scene is not ready'),{resources:failure?.resources??null});
   resolveFirst(api);notifySettled();return api;
  })().catch(error=>{if(token!==epoch)candidate?.dispose();else failed(error,token);throw error;});
  work.catch(()=>{});ready=work;
 }
 function failed(error,token){
  if(disposed||token!==epoch||failure)return;
  failure={message:error.message,phase:'activation',resources:error.resources??null};removeCurrent();placements.settle(false);rejectFirst(error);notifySettled(error);force=true;
 }
 function publish(){if(qaAllowed()&&globalThis.window?.__hp){window.__hp.gfx||={};window.__hp.gfx.street=api;}}
 function updateFallback(camera,view){
  fallbackResidency.update(current||pending?null:view);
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
  const f=facts(),nextKey=planTriggerKey(f);
  observeBootFacts(factKey(f));
  if(!lost&&!failure){
   if(planning)pendingFacts=nextKey===clockKey?null:f;
   else if(needsInitialPlan){if(bootPending)boot(f,nextKey);else refresh(f);}
   else if(clockKey===null){clockKey=nextKey;if(nextKey!==planTriggerKey(base))refresh(f);}
   else if(nextKey!==clockKey)refresh(f);
  }
  const renderer=ctx.renderer??globalThis.window?.__hp?.renderer;
  if(renderer?.domElement&&renderer.domElement!==listenedTarget){
   listenedTarget?.removeEventListener('webglcontextlost',contextLost);listenedTarget?.removeEventListener('webglcontextrestored',onRestored);
   listenedTarget=renderer.domElement;listenedTarget.addEventListener('webglcontextlost',contextLost);listenedTarget.addEventListener('webglcontextrestored',onRestored);
  }
  if(renderer&&!lost&&!current&&!pending&&!failure&&!needsInitialPlan)launch(renderer);
  if(pending&&pending!==current)try{pending.update?.(camera);}catch(error){failed(error,epoch);}
  camera.getWorldDirection(dir);
  const night=ctx.streetNight?.()??ctx.dayNight?.night??globalThis.window?.__hp?.dayNight?.night??(ctx.sharedMats?.lampGlow?.emissiveIntensity??0)/1.6;
  const step=Math.round(night*64);
  if(!force&&last.distanceToSquared(camera.position)<=4&&lastDir.dot(dir)>Math.cos(3*Math.PI/180)&&step===nightStep){notifySettled();return;}
  force=false;last.copy(camera.position);lastDir.copy(dir);nightStep=step;
  const view={position:camera.position,direction:dir,isOrthographicCamera:camera.isOrthographicCamera};
  if(renderer)updateWireMaterial(profile,camera,renderer.domElement?.height??360);
  const mats=streetMaterials();mats.emit.emissiveIntensity=night*1.9;
  if(current){
   try{
    current.update(camera,{night,shadowPasses:ctx.streetShadowPasses??0,worldSample:ctx.streetWorldSample?.()});frame=current.frameStats();
    if(!frame.ready||frame.contextLost||frame.failure)throw Error(frame.failure?.message??'Street readiness lost');
    if(!pending&&!readyFlag)setCoverage(true);
    for(const mesh of current.meshes){
     if(!mesh.parent)ctx.scene.add(mesh);
     const wire=mesh.name.includes('wire');if(wire?!STREET_WIRES||hiddenWires:hiddenKit)mesh.visible=false;
    }
   }catch(error){failure={message:error.message,phase:'update',resources:error.resources??null};removeCurrent();placements.settle(false);notifySettled(error);}
  }
  updateFallback(camera,view);
  meshes.splice(0,meshes.length,...fallback,...(current?.meshes??[]));
  if(qaAllowed()&&updates.length<1000)updates.push(performance.now()-start);
  notifySettled();
 }
 function refresh(f){
  if(planning){pendingFacts=planTriggerKey(f)===clockKey?null:f;return;}
  if(firstPlanMs!==null&&refreshCauses.length<32)refreshCauses.push({atMs:streetNow(),changed:changedFacts(plan.input,f)});
  replans++;clockKey=planTriggerKey(f);planStartedAtMs=streetNow();lastPlanMs=null;lastPlanSlices=0;lastPlanYields=0;planBusyMs=0;
  const preparedStreetInput=Object.freeze({...base,...f});
  if(qaAllowed()&&planOriginFacts===null)planOriginFacts=structuredClone(f);
  if(deferred){
   const token=++planEpoch,scheduler=taskYield;planning=true;
   let work;
   if(streetplans!==null){
    const controller=new AbortController();planFetch=controller;
    work=import('../street_qa/plans.js').then(async m=>{
     if(disposed||token!==planEpoch)throw Error('Stale street planning');
     qaPlanLoader??=m.createStreetPlanLoader(streetplans);
     const loaded=await qaPlanLoader.load(profile,f,staticFacts,{signal:controller.signal});
     if(disposed||token!==planEpoch)throw Error('Stale street planning');
     planKey=loaded.key;planSource='injected';return loaded.plan;
    }).catch(error=>{
     if(error.message.startsWith('QA plan missing'))throw error;
     throw Error('QA plan missing '+error.message);
    });
   }else work=placeStreetAsync({...adapted,preparedStreetInput},{profile,staticPlan,legacyState:seed,yieldTask:async()=>{
    const yielded=await scheduler.yieldTask();
    if(disposed||token!==planEpoch)throw Error('Stale street planning');
    if(yielded)lastPlanYields++;
   },onSlice:({ms})=>{lastPlanSlices++;planBusyMs+=ms;}});
   work.then(next=>{
    if(disposed||token!==planEpoch)return;
    planFetch=null;staticFacts??=structuredClone(f);
    lastPlanMs=streetNow()-planStartedAtMs;
    if(firstPlanMs===null){firstPlanMs=lastPlanMs;firstPlanSlices=lastPlanSlices;}
    planning=false;needsInitialPlan=false;staticPlan??=next;acceptPlan(next);
    const queued=pendingFacts;pendingFacts=null;
    if(queued&&planTriggerKey(queued)!==clockKey){coalescedRefreshes++;refresh(queued);}
    force=true;if(cameraNow)update(cameraNow);notifySettled();
   }).catch(error=>{if(disposed||token!==planEpoch)return;planFetch?.abort();planFetch=null;lastPlanMs=streetNow()-planStartedAtMs;planning=false;pendingFacts=null;
    clockKey=planTriggerKey(plan.input);failure={phase:'planning',message:error.message};placements.settle(false);rejectFirst(error);notifySettled(error);});
   return;
  }
  acceptPlan(placeStreet({...adapted,preparedStreetInput},{profile,staticPlan}));lastPlanMs=streetNow()-planStartedAtMs;
 }
 function acceptPlan(next){
  const nextGeometry=geometryKey(next);
  plan=next;
  if(nextGeometry!==geometry){
   geometry=nextGeometry;
   if(current){
    const owner=current,token=++epoch;setCoverage(false);pending=owner;
    ready=owner.replacePlan(next).then(()=>{
     if(disposed||token!==epoch)throw Error('Stale street refresh');
     pending=null;force=true;if(cameraNow)update(cameraNow);notifySettled();return api;
    }).catch(error=>{failed(error,token);throw error;});ready.catch(()=>{});
   }else{epoch++;removeCurrent();failure=null;}
  }
  force=true;
 }
 function frameStats(){
  const materials={opaque:{calls:0,triangles:0,submittedTriangles:0},emit:{calls:0,triangles:0,submittedTriangles:0},wires:{calls:0,triangles:0,submittedTriangles:0}};
  const legacy={calls:0,triangles:0,submittedTriangles:0,shadowTriangles:0,shadowSubmittedTriangles:0,materials};
  for(const b of kit.batches)if(b.mesh.visible&&b.mesh.count){legacy.calls++;legacy.triangles+=b.activeTriangles;legacy.submittedTriangles+=kit.costs.variants[b.lod][b.key]*b.mesh.count;
   materials[b.key].calls++;materials[b.key].triangles+=b.activeTriangles;materials[b.key].submittedTriangles+=kit.costs.variants[b.lod][b.key]*b.mesh.count;
   if(b.mesh.castShadow){legacy.shadowTriangles+=b.activeTriangles;legacy.shadowSubmittedTriangles+=kit.costs.variants[b.lod][b.key]*b.mesh.count;}}
  for(const b of wires)if(b.mesh.visible){legacy.calls++;legacy.triangles+=b.triangles;legacy.submittedTriangles+=b.triangles;materials.wires.calls++;materials.wires.triangles+=b.triangles;materials.wires.submittedTriangles+=b.triangles;}
  return {materials,...(current?.frameStats()??frame??pending?.frameStats()??legacy),profile,tier:TIER,gpu:GPU_NAME,ready:readyFlag,contextLost:lost,failure,passIds:STREET_PASS_IDS,passCounts:plan.passCounts,
   legacyPlacement:placements.stats(),legacyCoverage:{slots:coverageMap.size,signIds:coverageIds.size,retiredColliders:legacyColliders.filter(c=>c.retired).length},planning,needsInitialPlan,replans,builds,
   planStartedAtMs,firstReadyAtMs,lastPlanMs,lastPlanSlices,lastPlanYields,cancelledPlans,coalescedRefreshes,bootFactChanges:[...bootFactChanges],planSource,planKey,
   firstPlanMs,firstPlanSlices,planBusyMs,activationsWhilePlanning,refreshCauses:refreshCauses.map(row=>({...row,changed:[...row.changed]})),...taskYield.stats(),
   ...(qaAllowed()?{planFacts:facts(),planOriginFacts:planOriginFacts??staticFacts}: {})};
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
 function cancelPlanning(){
  if(planning){cancelledPlans++;lastPlanMs=streetNow()-planStartedAtMs;needsInitialPlan=true;}
  planFetch?.abort();planFetch=null;
  planEpoch++;planning=false;pendingFacts=null;clearBootTimer();
 }
 function contextLost(event){
  event?.preventDefault?.();if(disposed||lost)return;lost=true;epoch++;cancelPlanning();taskYield.dispose();removeCurrent();fallbackResidency.update(null);
  const error=Error('Street context lost');failure={phase:'context',message:error.message};placements.settle(false);rejectFirst(error);notifySettled(error);force=true;
 }
 function restore(){
  if(disposed)return Promise.reject(Error('Street dressing disposed'));
  if(lost)taskYield=createStreetYield();
  if(failure&&!readyFlag){firstReady=new Promise((yes,no)=>{resolveFirst=yes;rejectFirst=no;});firstReady.catch(()=>{});ready=firstReady;}
  lost=false;failure=null;bootPending=false;clearBootTimer();force=true;if(cameraNow)update(cameraNow);return ready;
 }
 function dispose(){
  if(disposed)return;disposed=true;epoch++;cancelPlanning();taskYield.dispose();removeCurrent();placements.settle(false);atlas?.setStreetCoverage?.(null);atlas=null;notifySettled();
  rejectFirst(Error('Street dressing disposed before readiness'));
  fallbackResidency.dispose();
  for(const mesh of fallback){mesh.removeFromParent();mesh.geometry.dispose();mesh.dispose?.();}
  meshes.length=0;legacyBatches.length=0;legacyColliders.length=0;
  const target=ctx.renderer?.domElement??listenedTarget;target?.removeEventListener('webglcontextlost',contextLost);target?.removeEventListener('webglcontextrestored',onRestored);
  if(globalThis.window?.__hp?.gfx?.street===api)delete window.__hp.gfx.street;
 }
 const onRestored=()=>{restore().catch(()=>{});};
 let listenedTarget=ctx.renderer?.domElement;
 listenedTarget?.addEventListener('webglcontextlost',contextLost);listenedTarget?.addEventListener('webglcontextrestored',onRestored);
 const api={get plan(){return plan;},get visualOwner(){return current;},meshes,get ready(){return ready;},update,stats,frameStats,whenSettled,setVisible,dispose,restore,contextLost,
  covers:(cat,S,k)=>readyFlag&&coverageMap.has(key(cat,S,k)),coverage:()=>[...coverageMap].map(([slot,ids])=>({slot,ids:[...ids].sort(),ready:true})),
  deferLegacy:placements.defer,onLegacyFlush:placements.onFlush,bindLegacyBatch,bindLegacyColliders,takeLegacyChange(){const value=legacyChanged;legacyChanged=false;return value;}};
 return api;
}
