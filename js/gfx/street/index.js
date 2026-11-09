import {prepareStreetInput} from './input.js';
import {placeStreet,retainLegacyStreetInput,STREET_PASS_IDS} from './place.js';
import {STREET_ON,STREET_WIRES} from './flag.js';
import {STREET_RULES} from './street_data.js';
import {streetProfile} from './profile.js';
import {clearDisc} from '../../clearance.js';
import {qaAllowed} from '../../qagate.js';
import {TIER,GPU_NAME} from '../../device.js';
export {STREET_ON};
export {streetMaterials} from './materials.js';
let visualModule;
const loadVisuals=()=>visualModule??=import('./render.js');

// Keep the dispatch adapter solely for pass 1/2. Ground dressing uses surfaceY.
function legacyInput(input,ctx){
 if(!input.SL)return input;
 const {SL}=input;
 return {...input,sides:SL.sides,inBuilding:SL.inBuilding,onCarriage:SL.onCarriage,nearPano:SL.nearPano,clearDisc,
  openReal:SL.openReal,obstHit:(x,z,r)=>SL.obst.hit(x,z,r),
  groundY:(x,z)=>Math.max(ctx.groundHeightNoDeck(x,z),ctx.LAND_H)+(SL.onCarriage(x,z)?.11:.18),
  featured:SL.featured,wideAt:(...p)=>SL.roadIdx.wideAt(...p),crossSection:SL.XS};
}
export function adaptInput(input={},ctx={}){
 if(input.schema==='hp.street.input/1')return retainLegacyStreetInput(input,input);
 const prepared=prepareStreetInput({...input,groundY:ctx.surfaceY??input.surfaceY??input.groundY??ctx.groundHeightNoDeck},ctx);
 return retainLegacyStreetInput(prepared,legacyInput(input,ctx));
}
const collections=['items','facades','seats','bikes'];
function category(row){
 const id=row.item??'';
 if(row.kind==='pole'||row.kind==='lamp'||row.kind==='attachment'||row.kind==='meter')return 'poles';
 if(row.pass===6&&row.kind==='bike')return 'bikes';
 if(id.startsWith('bin_'))return 'bins';
 if(id.startsWith('umb_')||row.kind==='umbrella')return 'umbrellas';
 if(id.startsWith('cart_')||id==='ganh')return 'carts';
 if(id.startsWith('stall_'))return 'stalls';
 if(id==='sign_standee'||row.kind==='sign'&&row.sign?.frame==='standee')return 'standees';
 if(row.pass===5&&(id.startsWith('stool_')||id.startsWith('table_')))return 'seating';
 return null;
}
const slotKey=(category,side,slot)=>category+'|'+side+'|'+slot;
const position=row=>row.pose??row;

/** A coverage ledger is allocated only by the enabled factory. Placement rows
 * remain private until readiness succeeds; no category-wide suppression. */
export function createStreetCoverage(){
 let ready=false,slots=new Map(),sides=[],signs=new Set(),version=0,legacySigns=[],plan=null;
 function matchSigns(){
  if(!ready||!legacySigns.length)return;
  const protectedFaces=new Set((plan.ownership??[]).filter(r=>r.ownerId).flatMap(r=>[r.signId,r.replacementId,r.id]));
  const byCell=new Map();for(const s of plan.signs??[]){
   if(protectedFaces.has(s.id))continue;
   const key=Math.floor(s.pose.x/16)+':'+Math.floor(s.pose.z/16),rows=byCell.get(key)??[];rows.push(s);byCell.set(key,rows);
  }
  for(const old of legacySigns){
   if(old.ownerId||old.owner==='G8'||old.owner==='XB2')continue;
   for(let x=Math.floor(old.x/16)-1;x<=Math.floor(old.x/16)+1;x++)for(let z=Math.floor(old.z/16)-1;z<=Math.floor(old.z/16)+1;z++)
    for(const s of byCell.get(x+':'+z)??[]){
     if(s.ownerId||s.blade||s.frame==='standee'||s.frame==='cart'||s.frame==='kiosk')continue;
     const dx=old.x-s.pose.x,dz=old.z-s.pose.z,yaw=s.pose.yaw;
     if(Math.cos(old.rot-yaw)<.95||Math.abs(dx*Math.sin(yaw)+dz*Math.cos(yaw))>.35)continue;
     if(Math.abs(dx*Math.cos(yaw)-dz*Math.sin(yaw))<s.size[0]/2&&Math.abs(old.y-s.pose.y)<s.size[1]/2+.425)signs.add(old.id);
    }
  }
 }
 return {
  get ready(){return ready;},get version(){return version;},get size(){return slots.size;},
  replace(next,on){
   plan=next;slots=new Map();signs=new Set();sides=plan?.input?.sides??[];ready=!!on;version++;
   if(!ready)return;
   const bySide=new Map(sides.map(s=>[s.id,s]));
   for(const key of collections)for(const row of plan[key]??[]){
    const cat=category(row),S=bySide.get(row.side),p=position(row);if(!cat||!S)continue;
    const along=(p.x-S.ax)*S.ux+(p.z-S.az)*S.uz,k=Math.floor((along-S.off)/3);
    const id=slotKey(cat,S.id,k),ids=slots.get(id)??[];ids.push(row.id);slots.set(id,ids);
   }
   const faces=new Set((plan.signs??[]).map(s=>s.id));
   for(const row of plan.ownership??[])if(faces.has(row.signId??row.replacementId)&&!row.ownerId)
    for(const id of row.legacyIds??[])signs.add(id);
   matchSigns();
  },
  attachLegacySigns(rows){legacySigns=rows??[];this.replace(plan,ready);},
  has(cat,S,k){return ready&&slots.has(slotKey(cat,typeof S==='string'?S:S.id??`${S.ri}:${S.si}:${S.side}`,k));},
  matches(cat,row){
   if(!ready||!cat||row.road)return false;
   if(cat==='stalls'&&row.v!==undefined&&row.v!==0)return false;
   if(cat==='umbrellas'&&row.v!==undefined&&![0,1,4].includes(row.v))return false;
   if(row.side&&Number.isInteger(row.slot))return this.has(cat,row.side,row.slot);
   const p=position(row);if(!Number.isFinite(p.x)||!Number.isFinite(p.z))return false;
   for(const S of sides){
    const dx=p.x-S.ax,dz=p.z-S.az,t=dx*S.ux+dz*S.uz,l=dx*S.nx+dz*S.nz;
    if(t<0||t>S.L||l<S.xs.curb-.4||l>S.xs.fac+.4)continue;
    if(this.has(cat,S,Math.floor((t-S.off)/3)))return true;
   }
   return false;
  },
  sign(id){return ready&&signs.has(id);},
  snapshot(){return {ready,version,slots:[...slots].map(([slot,ids])=>({slot,ids})),signIds:[...signs]};}
 };
}

function meshCategory(name,row){
 if(/^props_bike(?:_|s_)/.test(name))return 'bikes';
 if(name==='props_clutter')return ['seating','umbrellas','carts','bins',null,null][row.v]??null;
 if(name==='props_aframes')return 'standees';
 if(name==='props_market_over')return [0,1,4].includes(row.v)?'umbrellas':null;
 if(name==='props_market_ground')return row.v===0?'stalls':null;
 if(name==='props_furniture')return row.v<=2?'poles':null;
 if(name==='props_furniture_far')return row.v<=1?'poles':null;
 if(name==='props_lamp_glow')return row.v===1?'poles':null;
 return null;
}

export function buildStreetDressing(input={},ctx={}){
 const profile=ctx.profile??streetProfile();
 let prepared,legacy,plan,bootError=null;
 try{prepared=adaptInput(input,ctx);legacy=legacyInput(input,ctx);plan=placeStreet(prepared,{profile});}
 catch(error){
  bootError=error;plan={profile,input:{sides:[]},items:[],wires:[],facades:[],signs:[],seats:[],bikes:[],bikeRows:[],decals:[],colliders:[],ownership:[],
   stats:{},passIds:STREET_PASS_IDS,passCounts:Object.fromEntries(STREET_PASS_IDS.map(id=>[id,0]))};
 }
 let activePlan=plan,current=null,pending=null,pendingWork=null,disposed=false,failure=null,generation=0;
 let runtime=null,lastKey=null,lastCamera=null,lastView={},coverageDirty=false,refreshes=0,atlas=null,lost=false;
 let forceVisual=true,lastVisual=null,updates=[];
 let canvas=null;
 const coverage=createStreetCoverage(),meshes=[],lists=[],bindings=[],colliders=[],newColliders=[];
 const colliderStart=ctx.colliders?.length??0,hidden={kit:false,wires:!STREET_WIRES};
 // A twin transformer replaces the old centre support with two actual shafts.
 // Retain the original object so the world's existing collision index remains
 // reversible; unrelated lamp/cabinet colliders are never selected here.
 const twinCentres=[];
 for(const p of input.trafoI??[])if(plan.items.some(r=>r.item==='pole_twin_trafo'&&r.x===p.x&&r.z===p.z)){
  const object=ctx.colliders?.find(c=>c.x===p.x&&c.z===p.z&&c.r===.45);
  if(object)twinCentres.push({object,x:object.x,z:object.z});
 }
 let resolveReady,rejectReady;
 const initialReady=new Promise((resolve,reject)=>{resolveReady=resolve;rejectReady=reject;});initialReady.catch(()=>{});
 const signPredicate=id=>coverage.sign(id);
 function syncLegacy(){
  for(const {list,rows,cat}of lists){list.length=0;for(const row of rows)if(!coverage.matches(cat,row))list.push(row);}
  for(const binding of bindings)for(let i=0;i<binding.rows.length;i++){
   const row=binding.parents?.[i]??binding.rows[i],cat=binding.parents?'stalls':meshCategory(binding.mesh.name,row);
   binding.mask[i]=coverage.matches(cat,row)?1:0;
  }
  for(const {object,x,z,cat,row}of colliders){object.x=coverage.matches(cat,row)?1e7:x;object.z=z;}
  for(const {object,x,z}of twinCentres){object.x=coverage.ready?1e7:x;object.z=z;}
  for(const row of newColliders)row.object.x=coverage.ready&&row.active?row.x:1e7;
  coverageDirty=true;
  if(atlas)atlas.setStreetCoverage(coverage.ready?signPredicate:null);
  ctx.onCoverage?.(coverage.snapshot());
 }
 function publishCoverage(on){coverage.replace(activePlan,on);syncLegacy();}
 function addPlanColliders(){
  for(const row of newColliders){row.active=false;row.object.x=1e7;}
  for(const c of plan.colliders??[]){
   const prior=newColliders.find(row=>row.x===c.x&&row.z===c.z&&row.r===c.r);
   if(prior){prior.active=true;prior.object.x=c.x;continue;}
   const start=ctx.colliders?.length??0;ctx.addCollider?.(c.x,c.z,c.r);
   const object=ctx.colliders?.[start];if(object)newColliders.push({object,x:c.x,z:c.z,r:c.r,active:true});
  }
 }
 function runtimeFacts(view){
  const hp=ctx.runtime?.()??globalThis.window?.__hp;
  const day=ctx.dayNight??hp?.dayNight,w= view.weather??ctx.weather?.rendered??ctx.weather??hp?.weather?.rendered??input.weather;
  const phase=Number.isFinite(day?.t)?day.t%1:null;
  const hour=view.hour??(phase!==null?(phase<0?phase+1:phase)*24:input.hour??null);
  const sourceDate=view.date??ctx.date?.()??hp?.world?.trees?.getDate?.()??input.date??null;
  // Tree diagnostics also contain interpolated bloom shares. They are not a
  // calendar change and must never trigger a city replan during interpolation.
  const date=sourceDate&&typeof sourceDate==='object'?Object.fromEntries(['year','month','day','doy'].filter(k=>sourceDate[k]!==undefined).map(k=>[k,sourceDate[k]])):sourceDate;
  const wet=(w?.wet??w?.wetness??w?.rain??w?.precipitation??0)>0;
  // Producers use the hourly curve and wet/dry presence, never a fluctuating
  // intensity. Readiness can appear without camera motion.
  const facts={hour:Number.isFinite(hour)?Math.floor(hour):null,date,weather:{state:w?.state??null,wet:wet?1:0,rain:wet?1:0},
   lunar:view.lunar??input.lunar??null,events:view.events??input.events??null};
  return {hp,facts,key:JSON.stringify(facts),night:view.night??day?.night??ctx.night??0};
 }
 function fail(error,phase){
  generation++;pending?.dispose();pending=null;pendingWork=null;
  failure={phase,message:error?.message??String(error)};publishCoverage(false);
  current?.dispose();current=null;meshes.length=0;rejectReady(error);
 }
 function mount(visual,next,token){
  if(disposed||token!==generation){visual.dispose();return;}
  const old=current;current=visual;plan=activePlan=next;meshes.splice(0,meshes.length,...visual.meshes);
  for(const mesh of meshes)ctx.scene?.add(mesh);
  old?.dispose();pending=null;pendingWork=null;failure=null;forceVisual=true;
  addPlanColliders();
  publishCoverage(true);resolveReady(api);
 }
 function start(next,renderer){
  if(renderer.domElement!==canvas){
   unlisten();canvas=renderer.domElement;
   canvas?.addEventListener?.('webglcontextlost',onLost);
   canvas?.addEventListener?.('webglcontextrestored',onRestored);
  }
  const token=++generation;
  pendingWork=loadVisuals().then(({buildStreetVisuals})=>{
   if(token!==generation||disposed)return;
   const visual=buildStreetVisuals(next,{profile,renderer,library:ctx.library,materialOptions:ctx.materialOptions,
    signs:ctx.signs,bikes:ctx.bikes,decals:ctx.decals,texManifest:ctx.texManifest,registerWarm:ctx.registerWarm,
    castShadow:ctx.castShadow===true,shadowPasses:ctx.shadowPasses??0});
   pending=visual;
   return visual.ready.then(()=>mount(visual,next,token));
  }).catch(error=>{if(token!==generation||disposed)return;fail(error,'ready');throw error;});
  pendingWork.catch(()=>{});
 }
 function unlisten(){
  canvas?.removeEventListener?.('webglcontextlost',onLost);
  canvas?.removeEventListener?.('webglcontextrestored',onRestored);
 }
 function onLost(){lost=true;publishCoverage(false);}
 function onRestored(){
  // Let the visual factory install its new ready promise first. No city-sized
  // frameStats snapshot is needed in the normal frame loop.
  const token=generation,owner=current??pending;
  Promise.resolve().then(()=>owner?.ready).then(()=>{
   if(disposed||token!==generation||!owner)return;
   lost=false;forceVisual=true;if(owner===current){meshes.splice(0,meshes.length,...owner.meshes);publishCoverage(true);}
  }).catch(error=>{if(!disposed&&token===generation)fail(error,'restore');});
 }
 function update(camera,view={}){
  if(disposed||bootError)return;lastCamera=camera;lastView=view;
  const R=runtimeFacts(view);runtime=R.hp;
  const nextAtlas=ctx.shopSignAtlas??runtime?.world?.shopSignAtlas;
  if(nextAtlas&&nextAtlas!==atlas){atlas?.setStreetCoverage(null);atlas=nextAtlas;coverage.attachLegacySigns(atlas.signs);atlas.setStreetCoverage(coverage.ready?signPredicate:null);}
  if(qaAllowed()&&runtime){runtime.gfx??={};runtime.gfx.street=api;}
  if(R.key!==lastKey){
   lastKey=R.key;
   const nextInput=retainLegacyStreetInput({...prepared,...R.facts},legacy);
   try{plan=placeStreet(nextInput,{profile});refreshes++;}catch(error){fail(error,'plan');return;}
   // Cancel stale asynchronous work. The previous ready owner survives until
   // the replacement is admitted; failure restores its legacy coverage.
   if(pending){generation++;pending.dispose();pending=null;}
   failure=null;
   const renderer=ctx.renderer??runtime?.renderer;
   if(renderer)start(plan,renderer);
  }else if(!current&&!pendingWork&&!pending&&!failure&&(ctx.renderer??runtime?.renderer))start(plan,ctx.renderer??runtime.renderer);
  if(!current||lost)return;
  try{
   const p=camera.position??camera,e=camera.matrixWorld?.elements,d=view.direction??camera.direction;
   const x=p.x,y=p.y??0,z=p.z,dx=d?.x??(e?-e[8]:0),dy=d?.y??(e?-e[9]:0),dz=d?.z??(e?-e[10]:1),night=Math.round(R.night*100)/100;
   const changed=forceVisual||!lastVisual||Math.hypot(x-lastVisual.x,y-lastVisual.y,z-lastVisual.z)>2||
    Math.abs(dx-lastVisual.dx)+Math.abs(dy-lastVisual.dy)+Math.abs(dz-lastVisual.dz)>.02||night!==lastVisual.night||
    camera.fov!==lastVisual.fov||camera.aspect!==lastVisual.aspect||camera.zoom!==lastVisual.zoom||view.worldSample!==undefined;
   if(!changed)return;
   const started=qaAllowed()?performance.now():null;
   current.update(camera,{...view,night:R.night,shadowPasses:view.shadowPasses??ctx.shadowPasses??0,worldSample:view.worldSample??ctx.worldSample});
   lastVisual={x,y,z,dx,dy,dz,night,fov:camera.fov,aspect:camera.aspect,zoom:camera.zoom};forceVisual=false;
   if(started!==null&&updates.length<1000)updates.push(performance.now()-started);
   if(!coverage.ready)publishCoverage(true);
   for(const mesh of meshes){const wire=mesh.name.includes('wire');if(wire?hidden.wires:hidden.kit)mesh.visible=false;}
  }catch(error){fail(error,'update');}
 }
 function frameStats(){
  const frame=current?.frameStats(),street=frame?.street;
  const materials=Object.fromEntries(['opaque','emit','wires'].map(k=>[k,{calls:0,triangles:0,submittedTriangles:0}]));
  for(const mesh of meshes){
   const match=/^gfx_street_(opaque|emit)_\d$/.exec(mesh.name),key=match?.[1]??(mesh.name.startsWith('gfx_street_wire_')?'wires':null);
   if(!key||!mesh.visible||mesh.isInstancedMesh&&!mesh.count)continue;
   const g=mesh.geometry,triangles=(g.index?.count??g.attributes.position.count)/3,n=mesh.isInstancedMesh?mesh.count:1,m=materials[key];
   m.calls++;m.submittedTriangles+=triangles*n;
   if(!mesh.isInstancedMesh){m.triangles+=triangles;continue;}
   const counts=new Map(),variants=g.attributes.aVar,selection=g.attributes.aVariant;
   for(let i=0;i<variants.count;i+=3){const v=variants.getX(i);counts.set(v,(counts.get(v)??0)+1);}
   for(let i=0;i<mesh.count;i++)m.triangles+=counts.get(selection.getX(i))??0;
  }
  return {...frame,...street,session2:frame?{calls:frame.calls,triangles:frame.triangles,submittedTriangles:frame.submittedTriangles}:null,
   materials,profile,tier:TIER,gpu:GPU_NAME,ready:coverage.ready,failure,passIds:STREET_PASS_IDS,passCounts:plan.passCounts,refreshes};
 }
 const api={get plan(){return plan;},meshes,get ready(){
   if(failure)return Promise.reject(Error(failure.message));
   return pendingWork?.then(()=>api)??(pending??current)?.ready.then(()=>api)??initialReady;
  },coverage,
  get legacyCoverage(){return coverage.ready;},get failure(){return failure;},update,
  frameStats,
  stats:()=>{const times=[...updates].sort((a,b)=>a-b);return {...plan.stats,profile,frame:frameStats(),coverage:coverage.snapshot(),updateMedianMs:times.length?times[Math.floor(times.length/2)]:null,updateSamples:times.length};},
  setVisible(kind,on){if(!qaAllowed()||!(kind in hidden))return;hidden[kind]=!on;forceVisual=true;if(lastCamera)update(lastCamera,lastView);},
  coverageChanged(){const value=coverageDirty;coverageDirty=false;return value;},
  registerLegacy(entries){
   const candidates=(ctx.colliders??[]).slice(colliderStart);
   const at=new Map();for(const object of candidates){const key=object.x.toFixed(4)+','+object.z.toFixed(4);const rows=at.get(key)??[];rows.push(object);at.set(key,rows);}
   for(const [cat,list]of entries){const rows=[...list];lists.push({cat,list,rows});
    if(['bins','carts','stalls'].includes(cat))for(const row of rows)for(const object of at.get(row.x.toFixed(4)+','+row.z.toFixed(4))??[])
     if(Math.abs(object.x-row.x)<.001&&Math.abs(object.z-row.z)<.001&&object.r<=.6&&!colliders.some(c=>c.object===object))colliders.push({object,x:object.x,z:object.z,cat,row});
   }
   // Produce is a child of a real legacy table. Only the table's raised top
   // joins; baskets and ground heaps remain independent legacy content.
   const tables=lists.filter(v=>v.cat==='stalls').flatMap(v=>v.rows).filter(r=>r.v===0&&!r.road);
   for(const b of bindings)if(b.mesh.name==='props_market_produce')b.parents=b.rows.map(row=>tables.find(t=>{
    const dx=row.x-t.x,dz=row.z-t.z,c=Math.cos(t.heading??0),s=Math.sin(t.heading??0),scale=t.sc??[1,1,1];
    return Math.abs(dx*c-dz*s)<=.7*scale[0]&&Math.abs(dx*s+dz*c)<=.4*scale[2]&&
     Number.isFinite(row.y)&&Number.isFinite(t.y)&&row.y>t.y+.5*scale[1]&&row.y<t.y+scale[1];
   })??{road:true});
   syncLegacy();
  },
  bindLegacy(mesh,rows){
   if(mesh.name!=='props_market_produce'&&!rows.some(row=>meshCategory(mesh.name,row)))return;
   const mask=new Uint8Array(rows.length);mesh.userData.streetCoverage=mask;
   bindings.push({mesh,rows:[...rows],mask});
   for(let i=0;i<rows.length;i++)mask[i]=coverage.matches(meshCategory(mesh.name,rows[i]),rows[i])?1:0;
  },
  dispose(){
   if(disposed)return;disposed=true;generation++;publishCoverage(false);unlisten();pending?.dispose();current?.dispose();pending=current=null;pendingWork=null;meshes.length=0;
   atlas?.setStreetCoverage(null);for(const {mesh}of bindings)delete mesh.userData.streetCoverage;
   if(runtime?.gfx?.street===api)delete runtime.gfx.street;rejectReady(Error('Street dressing disposed'));
  }
 };
 // buildProps runs before renderer/dayNight. Do not allocate their resources
 // until update supplies the real enabled runtime, or an explicit test port.
 if(bootError)fail(bootError,'input');
 else if(ctx.renderer){
  const R=runtimeFacts({});lastKey=R.key;
  try{plan=placeStreet(retainLegacyStreetInput({...prepared,...R.facts},legacy),{profile});start(plan,ctx.renderer);}
  catch(error){fail(error,'plan');}
 }
 return api;
}
export {STREET_RULES};
