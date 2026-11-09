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
const loadVisuals=()=>visualModule??=Promise.all([import('./render.js'),import('./cull.js')]).then(([render,cull])=>({...render,dressingAdmission:cull.dressingAdmission}));
// Static and scheduled producers have separate visual leases under one owner.
// A signature covers rendered content, excluding sequence and clock flags.
const visualKeys=['items','wires','facades','signs','seats','bikes','bikeRows','decals'];
function visualSlice(plan,staticPart){
 const out={...plan},staticRow=(key,row)=>{
  const pass=row.pass??(key==='wires'?2:key==='signs'||key==='facades'?3:1);
  return pass<=3||pass===4&&['bin','bollard'].includes(row.kind);
 };
 for(const key of visualKeys)out[key]=(plan[key]??[]).filter(row=>staticRow(key,row)===staticPart);
 // Lighting uses the real night uniform. The supported emitter types are
 // fixed geometry; their time flag must not force a new lettering atlas.
 out.signs=out.signs.map(s=>({...s,lit:true}));
 const bikes=new Set(out.bikes.map(b=>b.id));
 out.bikeLods=Object.fromEntries(Object.entries(plan.bikeLods??{}).map(([k,ids])=>[k,ids.filter(id=>bikes.has(id))]));
 out.input={...plan.input,bays:[...(plan.input?.bays??[]),...visualKeys.filter(k=>k!=='decals').flatMap(k=>plan[k]??[])]};
 return out;
}
const visualSignature=plan=>JSON.stringify(visualKeys.map(k=>plan[k]),(key,value)=>key==='seq'||key==='lit'?undefined:value);
const costKeys=['calls','triangles','submittedTriangles','shadowCalls','shadowTriangles','shadowSubmittedTriangles','visible'];
const sumCosts=rows=>Object.fromEntries(costKeys.map(k=>[k,rows.reduce((n,r)=>n+(typeof r?.[k]==='number'?r[k]:0),0)]));
function retainVisualOwner(build,admit,options){
 let parts=[],disposed=false,work=Promise.resolve(),epoch=0;
 const meshes=[],sync=()=>meshes.splice(0,meshes.length,...parts.flatMap(p=>p.visual.meshes));
 function frameStats(){
  const rows=parts.map(p=>p.visual.frameStats());if(!rows.length)return undefined;
  const total=sumCosts(rows),street=sumCosts(rows.map(r=>r.street)),cells=new Map();
  for(const r of rows)for(const c of r.cells){const prev=cells.get(c.cell);cells.set(c.cell,prev?{...sumCosts([prev,c]),cell:c.cell,kitCalls:prev.kitCalls+c.kitCalls,bikeCalls:prev.bikeCalls+c.bikeCalls,decalCalls:prev.decalCalls+c.decalCalls}:c);}
  const resources={};for(const row of rows)for(const [k,v]of Object.entries(row.resources))if(typeof v==='number')resources[k]=(resources[k]??0)+v;
  for(const key of ['limitBytes','sharedTextureBytes','sharedCpuBackingBytes'])resources[key]=Math.max(...rows.map(r=>r.resources[key]??0));
  resources.fits=rows.every(r=>r.resources.fits)&&resources.textureBytes+resources.sharedTextureBytes<=resources.limitBytes&&resources.cpuBackingBytes+resources.sharedCpuBackingBytes<=resources.limitBytes;
  const budget=admit(options.profile,total,street,{});
  budget.cellChecks=[...cells.values()].map(c=>({cell:c.cell,kitCalls:c.kitCalls,bikeCalls:c.bikeCalls,decalCalls:c.decalCalls,ok:c.kitCalls<=13&&c.bikeCalls<=2&&c.decalCalls<=1}));
  budget.ok&&=budget.cellChecks.every(c=>c.ok);
  return {...rows[0],...total,street,cells:[...cells.values()],resources,budget,ready:rows.every(r=>r.ready),
   callsTotal:total.calls+total.shadowCalls,trianglesPipeline:total.submittedTriangles+total.shadowSubmittedTriangles,
   perPass:Object.fromEntries(STREET_PASS_IDS.map(id=>{const parts=rows.map(r=>r.perPass[id]);return [id,{...sumCosts(parts),...Object.fromEntries(['textureBytes','canvases','renderTargets','canvasAndPixelBackingBytes','cpuBackingBytes','bakePeakBytes','leaseSlots'].map(k=>[k,parts.reduce((n,p)=>n+(p?.[k]??0),0)])),sharedLibraryTextureBytes:Math.max(...parts.map(p=>p?.sharedLibraryTextureBytes??0))}];})),
   diagnostics:Object.fromEntries(['signs','bikes','decals'].map(k=>[k,rows.map(r=>r.diagnostics?.[k]).find(Boolean)??null]))};
 }
 const api={meshes,get parts(){return parts.map(p=>p.visual);},
  get ready(){return work.then(()=>Promise.all(parts.map(p=>p.visual.ready))).then(()=>{sync();return api;});},
  refresh(next){
   const token=++epoch,created=[];
   work=(async()=>{
    try{
     const proposed=[true,false].map(staticPart=>{
      const plan=visualSlice(next,staticPart),signature=visualSignature(plan),old=parts.find(p=>p.staticPart===staticPart);
      if(old?.signature===signature)return old;
      const part={staticPart,signature,visual:build(plan,options)};created.push(part);return part;
     });
     await Promise.all(proposed.map(p=>p.visual.ready));
     if(disposed||token!==epoch)throw Error('Stale street refresh');
     for(const p of parts)if(!proposed.includes(p))p.visual.dispose();
     parts=proposed;sync();return api;
    }catch(error){for(const p of created)p.visual.dispose();throw error;}
   })();work.catch(()=>{});return work;
  },
  update(camera,view){
   for(const p of parts)p.visual.update(camera,view);sync();
   const stats=frameStats();if(stats&&(!stats.budget.ok||!admit(options.profile,stats,stats.street,view).ok||!stats.resources.fits))throw Error('Combined street visual budget exceeded');
  },frameStats,
  dispose(){if(disposed)return;disposed=true;epoch++;for(const p of parts)p.visual.dispose();parts=[];meshes.length=0;}
 };return api;
}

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

// Legacy generators run against private proposal occupancy. Only the commit
// below can reserve a live slot or install a collider; fallback rows remain
// available for the existing instance buffers and exact restoration.
export function beginStreetLegacyPlacement({SL,ctx,makeGrid},coverage){
 const sides=SL.sides,obst=SL.obst,base={...obst},oldCollider=ctx.addCollider,oldSL=SL.addCollider;
 const states=sides.map(S=>({S,live:S.occ,before:S.occ.slice()})),obstacles=[],colliders=[];
 const categories=['seating','umbrellas','carts','standees','bins','stalls','bikes'];
 // Snapshot the category/slot decision before any legacy generator runs.
 const decisions=new Map(sides.map(S=>[S,Array.from({length:S.n},(_,k)=>categories.reduce((mask,cat,i)=>mask|(coverage.has(cat,S,k)?1<<i:0),0))]));
 const initial={matches(cat,row){
  const i=categories.indexOf(cat);if(i<0||row.road||cat==='stalls'&&row.v!==undefined&&row.v!==0||cat==='umbrellas'&&row.v!==undefined&&![0,1,4].includes(row.v))return false;
  return slots(row).some(([S,k])=>decisions.get(S)[k]&(1<<i));
 }};
 let overlay=makeGrid(),entries=[],preserved=[],finished=false,ledger=initial;
 for(const s of states){s.proposal=s.before.slice();s.S.occ=s.proposal;}
 obst.add=(x,z,r)=>{obstacles.push({x,z,r});overlay.add(x,z,r);};
 obst.hit=(...p)=>base.hit(...p)||overlay.hit(...p);
 obst.rectHit=(...p)=>base.rectHit(...p)||overlay.rectHit(...p);
 ctx.addCollider=SL.addCollider=(x,z,r)=>colliders.push({x,z,r,object:null});
 const at=(p)=>p.x+','+p.z;
 const sideGrid=new Map();
 for(const S of sides){const X=SL.XS(S),pad=X.fac+1;
  for(let x=Math.floor((Math.min(S.ax,S.ax+S.ux*S.L)-pad)/300);x<=Math.floor((Math.max(S.ax,S.ax+S.ux*S.L)+pad)/300);x++)
   for(let z=Math.floor((Math.min(S.az,S.az+S.uz*S.L)-pad)/300);z<=Math.floor((Math.max(S.az,S.az+S.uz*S.L)+pad)/300);z++){
    const key=x+':'+z,rows=sideGrid.get(key)??[];rows.push(S);sideGrid.set(key,rows);
   }
 }
 function slots(row){
  if(row.road)return [];
  const p=position(row),out=[];
  for(const S of sideGrid.get(Math.floor(p.x/300)+':'+Math.floor(p.z/300))??[]){
   const dx=p.x-S.ax,dz=p.z-S.az,t=dx*S.ux+dz*S.uz,l=dx*S.nx+dz*S.nz,X=SL.XS(S),k=Math.floor((t-S.off)/3);
   if(k>=0&&k<S.n&&t>=0&&t<=S.L&&l>=X.curb-.4&&l<=X.fac+.4)out.push([S,k]);
  }
  return out;
 }
 function sync(next=coverage){
  ledger=next;if(!finished)return;
  const removed=new Set(),kept=new Set(),claims=new Map(sides.map(S=>[S,new Map()]));
  const claim=(row,bits,hidden)=>{for(const [S,k]of slots(row)){
   const m=claims.get(S),c=m.get(k)??{removed:0,kept:0};c[hidden?'removed':'kept']|=bits;m.set(k,c);
  }};
  for(const e of entries){
   e.list.length=0;
   for(const row of e.rows){const hidden=ledger.matches(e.cat,row);(hidden?removed:kept).add(at(position(row)));
    claim(row,e.cat==='bikes'?SL.OCC.BIKE:e.cat==='stalls'?SL.OCC.MKT:e.cat==='umbrellas'?SL.OCC.SHOP|SL.OCC.MKT:SL.OCC.SHOP,hidden);
    if(!hidden)e.list.push(row);
   }
  }
  // Mixed market variants, utility furniture and people remain independent
  // owners. Shared bits are removed only when no surviving owner needs them.
  for(const row of preserved){kept.add(at(position(row)));claim(row,SL.OCC.SHOP|SL.OCC.MKT,false);}
  for(const s of states)for(let k=0;k<s.live.length;k++){
   const c=claims.get(s.S).get(k),managed=s.proposal[k]&~s.before[k],hidden=c?c.removed&~c.kept:0;
   s.live[k]=(s.live[k]&~managed)|(managed&~hidden);
  }
  overlay=makeGrid();
  for(const op of obstacles)if(!removed.has(at(op))||kept.has(at(op)))overlay.add(op.x,op.z,op.r);
  for(const op of colliders){const hidden=removed.has(at(op))&&!kept.has(at(op));
   if(!op.object&&!hidden){const start=ctx.colliders?.length??0;oldCollider?.(op.x,op.z,op.r);op.object=ctx.colliders?.[start]??null;}
   if(op.object){op.object.x=hidden?1e7:op.x;op.object.z=op.z;}
  }
 }
 return {
  commit({categories,keep=[]}){
   if(finished)throw Error('Legacy placement already committed');
   entries=categories.map(([cat,list])=>({cat,list,rows:[...list]}));preserved=keep;
   for(const s of states)s.S.occ=s.live;
   ctx.addCollider=oldCollider;SL.addCollider=oldSL;obst.add=base.add;finished=true;sync(initial);
  },
  sync,
  abort(){for(const s of states)s.S.occ=s.live;Object.assign(obst,base);ctx.addCollider=oldCollider;SL.addCollider=oldSL;},
  stageBuffers(){for(const e of entries)e.list.splice(0,e.list.length,...e.rows);},
  snapshot(){return {categories:entries.map(e=>({category:e.cat,candidates:e.rows.length,placed:e.list.length})),colliders:colliders.filter(c=>c.object&&c.object.x!==1e7).length};}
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
 const prospective=createStreetCoverage(),transactions=[];let fallback=false;
 const legacyLedger=()=>coverage.ready?coverage:transactions.length&&!fallback&&!failure&&!disposed?prospective:coverage;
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
  const ledger=legacyLedger();for(const t of transactions)t.sync(ledger);
  for(const {list,rows,cat}of lists){list.length=0;for(const row of rows)if(!ledger.matches(cat,row))list.push(row);}
  for(const binding of bindings)for(let i=0;i<binding.rows.length;i++){
   const row=binding.parents?.[i]??binding.rows[i],cat=binding.parents?'stalls':meshCategory(binding.mesh.name,row);
   binding.mask[i]=ledger.matches(cat,row)?1:0;
  }
  for(const {object,x,z,cat,row}of colliders){object.x=ledger.matches(cat,row)?1e7:x;object.z=z;}
  for(const {object,x,z}of twinCentres){object.x=coverage.ready?1e7:x;object.z=z;}
  for(const row of newColliders)row.object.x=coverage.ready&&row.active?row.x:1e7;
  coverageDirty=true;
  if(atlas)atlas.setStreetCoverage(coverage.ready?signPredicate:null);
  ctx.onCoverage?.(coverage.snapshot());
 }
 function publishCoverage(on){fallback=!on;coverage.replace(activePlan,on);syncLegacy();}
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
  if(old!==visual)old?.dispose();pending=null;pendingWork=null;failure=null;forceVisual=true;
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
  pendingWork=loadVisuals().then(({buildStreetVisuals,dressingAdmission})=>{
   if(token!==generation||disposed)return;
   const visual=current??retainVisualOwner(buildStreetVisuals,dressingAdmission,{profile,renderer,library:ctx.library,materialOptions:ctx.materialOptions,
    signs:ctx.signs,bikes:ctx.bikes,decals:ctx.decals,texManifest:ctx.texManifest,registerWarm:ctx.registerWarm,
    castShadow:ctx.castShadow===true,shadowPasses:ctx.shadowPasses??0});
   pending=visual;
   return visual.refresh(next).then(()=>mount(visual,next,token));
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
   if(pending&&pending!==current){generation++;pending.dispose();pending=null;}
   failure=null;
   const renderer=ctx.renderer??runtime?.renderer;if(renderer)start(plan,renderer);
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
 const api={get plan(){return plan;},get visualOwner(){return current;},meshes,get ready(){
   if(failure)return Promise.reject(Error(failure.message));
   return pendingWork?.then(()=>api)??(pending??current)?.ready.then(()=>api)??initialReady;
  },coverage,
  get legacyCoverage(){return coverage.ready;},get failure(){return failure;},update,
  frameStats,
  stats:()=>{const times=[...updates].sort((a,b)=>a-b);return {...plan.stats,profile,frame:frameStats(),coverage:coverage.snapshot(),updateMedianMs:times.length?times[Math.floor(times.length/2)]:null,updateSamples:times.length};},
  setVisible(kind,on){if(!qaAllowed()||!(kind in hidden))return;hidden[kind]=!on;forceVisual=true;if(lastCamera)update(lastCamera,lastView);},
  beginLegacyPlacement(options){const transaction=beginStreetLegacyPlacement(options,!fallback&&!failure&&!disposed&&!coverage.ready?prospective:coverage);transactions.push(transaction);return transaction;},
  stageLegacyBuffers(){for(const t of transactions)t.stageBuffers();},
  coverageChanged(){const value=coverageDirty;coverageDirty=false;return value;},
  registerLegacy(entries){
   const candidates=(ctx.colliders??[]).slice(colliderStart);
   const at=new Map();for(const object of candidates){const key=object.x.toFixed(4)+','+object.z.toFixed(4);const rows=at.get(key)??[];rows.push(object);at.set(key,rows);}
   for(const [cat,list]of entries){const rows=[...list];lists.push({cat,list,rows});
    if(!transactions.length&&['bins','carts','stalls'].includes(cat))for(const row of rows)for(const object of at.get(row.x.toFixed(4)+','+row.z.toFixed(4))??[])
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
   for(let i=0;i<rows.length;i++)mask[i]=legacyLedger().matches(meshCategory(mesh.name,rows[i]),rows[i])?1:0;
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
 prospective.replace(plan,!bootError);
 return api;
}
export {STREET_RULES};
