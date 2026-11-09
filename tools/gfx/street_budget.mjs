// Node audit of the real placement ABI. Unknown render costs remain failures.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {availableParallelism} from 'node:os';
import {registerHooks} from 'node:module';
import {createHash} from 'node:crypto';
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads';
import {setImmediate as yieldTurn} from 'node:timers/promises';
import {prepareStreetInput} from '../../js/gfx/street/input.js';
import {createStreetState,finishStreetState} from '../../js/gfx/street/place.js';
import {STREET_RULES,STREET_SIGN_SYSTEM,STREET_KIT} from '../../js/gfx/street/street_data.js';
import {PROFILES,BUDGET,evaluate} from '../../js/gfx/budget.js';
import {WORLD,LM,ROADS_DT} from '../../js/mapdata.js';
import {groundHeightNoDeck,isWater,lakeSD,ELEVATED_RI} from '../../js/terrain.js';
import {initClearance} from '../../js/clearance.js';
import {rbData,rbGrid} from '../../js/rbdata.js';
import {loadPlanTable} from '../../js/gfx/kits/plan.js';
import corePlan from '../../js/gfx/kits/plan_core_data.js';
import {prepareParkedInput} from '../../js/gfx/street/parked.js';
import {resolveCamera,conditionToHook} from '../qa/gfx/golden_lib.mjs';

const root=new URL('../../',import.meta.url),CELL=300;
const sha=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const validCell=c=>typeof c==='string'&&/^-?\d+:-?\d+$/.test(c);
const finite=n=>Number.isFinite(n)&&n>=0;
const coordinate=row=>row.cell??Math.floor((row.pose?.x??row.x)/CELL)+':'+Math.floor((row.pose?.z??row.z)/CELL);
let costAPI;
async function costs(){
 if(!costAPI){
  // Read existing private topology builders in this Node-only module instance.
  // No source file is edited and no material/atlas/GPU factory is invoked.
  globalThis.window??=globalThis;globalThis.location??={search:'',hostname:'localhost'};
  const hook=registerHooks({resolve(spec,context,next){
   if(spec==='three')return {url:new URL('lib/three.module.js',root).href,shortCircuit:true};
   if(spec.startsWith('three/addons/'))return {url:new URL('lib/jsm/'+spec.slice(13),root).href,shortCircuit:true};
   return next(spec,context);
  },load(url,context,next){
   if(url.endsWith('/js/gfx/street/parked_render.js?node-cost'))return {format:'module',shortCircuit:true,source:fs.readFileSync(new URL('js/gfx/street/parked_render.js',root),'utf8')+'\nexport {realized,lodPolicy,activeTris,atlasLayout};'};
   if(url.endsWith('/js/gfx/street/sign_atlas.js?node-cost'))return {format:'module',shortCircuit:true,source:fs.readFileSync(new URL('js/gfx/street/sign_atlas.js',root),'utf8')+'\nexport {dimensions};'};
   if(url.endsWith('/js/gfx/street/sign_render.js?node-cost'))return {format:'module',shortCircuit:true,source:fs.readFileSync(new URL('js/gfx/street/sign_render.js',root),'utf8')+'\nexport {boundsOf};'};
   if(url.endsWith('/js/props.js?node-topology')){
    let source=fs.readFileSync(new URL('js/props.js',root),'utf8');
    const marker='  const GS = STREET_ON ? buildStreetDressing(';
    if(!source.includes(marker))throw Error('Legacy dispatch boundary changed');
    source=source.slice(0,source.indexOf(marker))+'  return {SL,poleI,poleLampI,trafoI,spans,glassI};\n}';
    source=source.replace(/^import .* from '(?:\.\/gfx\/street\/index\.js|\.\/models_kit\.js|\.\/trees\.js)';[^\n]*\n/gm,'');
    return {format:'module',shortCircuit:true,source};
   }
   return next(url,context);
  }});
  try{
   const log=console.info;console.info=(...args)=>console.error(...args);
   const [cull,meshes,parked,props,parts,sign,signRender,THREE]=await Promise.all([
    import('../../js/gfx/street/cull.js'),import('../../js/gfx/street/meshes.js'),
    import('../../js/gfx/street/parked_render.js?node-cost'),import('../../js/props.js?node-topology'),import('../../js/gfx/street/parts.js'),import('../../js/gfx/street/sign_atlas.js?node-cost'),import('../../js/gfx/street/sign_render.js?node-cost'),import('../../lib/three.module.js')]);
   costAPI={...cull,...meshes,parked,props,parts,sign,signRender,THREE};console.info=log;
  }finally{hook.deregister();}
 }
 return costAPI;
}
function worldInput(){
 const radius=Math.hypot(Math.max(Math.abs(WORLD.minX),Math.abs(WORLD.maxX)),Math.max(Math.abs(WORLD.minZ),Math.abs(WORLD.maxZ)));
 const roads=ROADS_DT.map((r,i)=>ELEVATED_RI.has(i)?{...r,c:'h'}:r);
 const surfaceY=costAPI.props.layRoadSurfaceY(roads,groundHeightNoDeck,2);
 initClearance({ROADS_DT:roads,groundHeight:surfaceY,isWater,LAND_H:2});
 const colliders=[],legacy=costAPI.props.buildProps({ROADS_DT:roads,LAND_H:2,radius,groundHeightNoDeck,isWater,lakeSD,surfaceY,
  footprints:{D:rbData(),grid:rbGrid()},colliders,addCollider:(x,z,r)=>colliders.push({x,z,r})});
 const canonical=prepareStreetInput({...legacy,hour:18,R_MAX:radius,groundY:surfaceY,planTable:loadPlanTable(corePlan)},
  {footprints:{D:rbData(),grid:rbGrid()}});
 return prepareParkedInput(canonical);
}
export function streetWorldCells(bounds=WORLD){
 if(!['minX','maxX','minZ','maxZ'].every(k=>Number.isFinite(bounds[k]))||bounds.minX>=bounds.maxX||bounds.minZ>=bounds.maxZ)throw Error('Invalid world bounds');
 const cells=[];
 for(let x=Math.floor(bounds.minX/CELL);x<Math.ceil(bounds.maxX/CELL);x++)
  for(let z=Math.floor(bounds.minZ/CELL);z<Math.ceil(bounds.maxZ/CELL);z++)cells.push(x+':'+z);
 return cells;
}
function activeCells(input){
 const cells=new Set(input.bays.map(b=>b.cell));
 for(const S of input.sides)for(let k=0;k<S.n;k++){
  const t=S.off+(k+.5)*3;
  // Include both street bands, including cells with no matched facade.
  for(const lat of [S.xs.curb,S.xs.fac])cells.add(coordinate({x:S.ax+S.ux*t+S.nx*lat,z:S.az+S.uz*t+S.nz*lat}));
 }
 for(const key of ['poleI','poleLampI','trafoI'])for(const p of input[key]??[])cells.add(coordinate(p));
 for(const span of input.spans??[])for(const p of span)if(p)cells.add(coordinate(p));
 return cells;
}
function counts(plan,dressingItems){
 const used={},ids={};
 const add=(cell,bucket,n,id)=>{const key=cell+'|'+bucket;used[key]=(used[key]??0)+n;(ids[key]??=[]).push(id);};
 for(const r of dressingItems(plan))add(r.cell,r.bucket,r.row.count??1,r.row.id);
 for(const r of plan.items??[])if((r.pass??1)<=2)add(coordinate(r),'poles',r.count??1,r.id);
 for(const r of plan.signs??[])add(r.cell,'signs',1,r.id);
 for(const r of plan.bikes??[])add(r.cell,'bikes_mid',r.count??1,r.id);
 for(const r of plan.decals??[])add(r.cell,'decals',r.count??1,r.id);
 const byId=new Map((plan.bikes??[]).map(b=>[b.id,b]));
 for(const id of plan.bikeLods?.near??[]){const b=byId.get(id);if(b)add(b.cell,'bikes_near',1,id);else throw Error('Orphan near bike '+id);}
 const spans=new Map();
 for(const w of plan.wires??[])if(w.strand!==undefined){const key=w.cell+'|'+w.span,rows=spans.get(key)??[];rows.push(w.id);spans.set(key,rows);}
 for(const [span,rows]of spans){const key=span.split('|')[0]+'|wire_strands_near';if(rows.length>(used[key]??0)){used[key]=rows.length;ids[key]=rows;}}
 return {used,ids};
}
const emptyPlan=profile=>({profile,items:[],wires:[],facades:[],signs:[],seats:[],bikes:[],bikeRows:[],decals:[],bikeLods:{near:[],mid:[]}});
function viewFor(cell){const [x,z]=cell.split(':').map(Number);return {position:{x:x*CELL+150,y:2,z:z*CELL+150},isOrthographicCamera:true,shadowPasses:1};}
async function measureCell(input,cell,profiles,options={}){
 const {dressingCosts,dressingItems,dressingAdmission}=await costs(),state=createStreetState(input,{cells:[cell]}),rows=[];
 for(const profile of profiles){
  let plan=finishStreetState(state,profile);
  if(options.mutatePlan)plan=options.mutatePlan(plan,cell,profile);
  let cap,error,measured;
  try{cap=counts(plan,dressingItems);}catch(e){error=e.message;}
  try{measured=options.measure?await options.measure(plan,viewFor(cell),{cell,profile}):nodeDressingCosts(plan,viewFor(cell),profile,dressingCosts,dressingAdmission);}
  catch(e){error=(error?error+'; ':'')+e.message;}
  rows.push({profile,cap,measured,error,clearance:clearanceSweep(plan,input)});
 }
 return rows;
}

function clearanceSweep(plan,input){
 const metrics=Object.fromEntries(['awningCloth','poleFoot','wireBody','wireCross'].map(k=>[k,{checked:0,min:null,cell:null,id:null,required:k==='awningCloth'?2.6:k==='poleFoot'?0:k==='wireBody'?2.65:5.5}])),offenders=[];
 const sample=(key,value,required,id,cell,point)=>{
  const row=metrics[key];row.checked++;
  if(row.min===null||value<row.min)Object.assign(row,{min:value,required,id,cell,point});
  if(!Number.isFinite(value)||value<required-1e-4)if(offenders.length<100)offenders.push({key,value,required,id,cell,point});
 };
 for(const r of costAPI.dressingItems(plan).filter(r=>r.row.kind==='awning'))for(const lod of [0,1,2]){
  const g=costAPI.buildDressingGeometry(r.row,lod,plan.profile,'opaque');
  try{g.applyMatrix4(costAPI.dressingMatrix(r));const p=g.attributes.position,m=g.attributes.aMat;
   for(let i=0;i<p.count;i++)if(['fabric','tarp','translucent','metal_rust'].includes(costAPI.parts.MATERIAL_CLASSES[m.getX(i)])){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);sample('awningCloth',y-input.groundY(x,z),2.6,r.row.id,r.cell,[x,y,z]);
   }
  }finally{g.dispose();}
 }
 for(const r of plan.items.filter(r=>r.kind==='pole'))sample('poleFoot',r.y-input.groundY(r.x,r.z),0,r.id,coordinate(r),[r.x,r.y,r.z]);
 for(const r of plan.wires)for(let i=0;i<r.pts.length;i+=3){const [x,y,z]=r.pts.slice(i,i+3),required=r.cross?(input.onCarriage(x,z)?6:5.5):2.65;
  sample(r.cross?'wireCross':'wireBody',y-input.groundY(x,z),required,r.id,r.cell,[x,y,z]);
 }
 return {metrics,ok:!offenders.length,offenders};
}

const costFields=['calls','triangles','submittedTriangles','shadowCalls','shadowTriangles','shadowSubmittedTriangles','visible'];
const emptyCostRow=()=>Object.fromEntries(costFields.map(k=>[k,0]));
function addCostRow(dst,src){for(const key of costFields)dst[key]=(dst[key]??0)+(Number.isFinite(src?.[key])?src[key]:0);return dst;}
function addCell(result,cell,part){
 let row=result.cells.find(c=>c.cell===cell);
 if(!row){row={...emptyCostRow(),cell,kitCalls:0,bikeCalls:0,decalCalls:0};result.cells.push(row);}
 addCostRow(row,part);row.kitCalls+=(part.kitCalls??0);row.bikeCalls+=(part.bikeCalls??0);row.decalCalls+=(part.decalCalls??0);
}
function addPass(result,pass,part){
 result.perPass[pass]??=emptyCostRow();addCostRow(result.perPass[pass],part);
}
function addVisualCost(result,plan,profile,dressingAdmission){
 const signByCell=new Map(),bikeByCell=new Map(),decalByCell=new Map(),signFaces=new Set((plan.facades??[]).filter(r=>r.renderRole==='sign-face').map(r=>r.id));
 for(const s of plan.signs??[]){const a=signByCell.get(s.cell)??[];a.push(s);signByCell.set(s.cell,a);}
 for(const b of plan.bikes??[]){const a=bikeByCell.get(b.cell)??[];a.push(b);bikeByCell.set(b.cell,a);}
 for(const d of plan.decals??[]){if(!STREET_KIT.material_classes.decal.tex.includes(d.materialRow))throw Error('Unknown decal art cost '+d.materialRow);const a=decalByCell.get(d.cell)??[];a.push(d);decalByCell.set(d.cell,a);}
 for(const [cell,rows] of signByCell){
  const pageSize=['T1','T0'].includes(profile)?512:STREET_SIGN_SYSTEM.lettering.atlas.page_px;
  const short=STREET_SIGN_SYSTEM.lettering.atlas.band_px[profile][1],unit=profile==='T0'?short:short/2,grid=pageSize/unit,pages=[],selected=new Set();
  const selectedKinds=new Map(rows.map(s=>{
   const adjusted=s.blade&&signFaces.has(s.id)?{...s,pose:{...s.pose,yaw:s.pose.yaw-Math.PI/2}}:s;
   const b=costAPI.signRender.boundsOf(adjusted),bounds=new costAPI.THREE.Box3(new costAPI.THREE.Vector3(...b.min),new costAPI.THREE.Vector3(...b.max));
   const lod=costAPI.dressingLod({bounds},viewFor(cell),profile);
   return [s.id,lod<0?null:lod===0&&!['T0','T1'].includes(profile)?'near':'card'];
  }));
  for(const sign of [...rows].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0))for(const kind of profile==='T0'?['card']:['near','card']){
   const [w,h]=costAPI.sign.dimensions(profile,sign.frame,kind).map(v=>v/unit);let pageIndex=-1;
   for(let pi=0;pageIndex<0;pi++){
    if(!pages[pi])pages.push(new Uint8Array(grid*grid));
    const page=pages[pi];
    for(let y=0;y<=grid-h&&pageIndex<0;y++)for(let x=0;x<=grid-w;x++){
     let free=true;for(let dy=0;dy<h&&free;dy++)for(let dx=0;dx<w;dx++)if(page[(y+dy)*grid+x+dx]){free=false;break;}
     if(!free)continue;
     for(let dy=0;dy<h;dy++)page.fill(1,(y+dy)*grid+x,(y+dy)*grid+x+w);
     pageIndex=pi;break;
    }
   }
   if(kind===selectedKinds.get(sign.id))selected.add(pageIndex);
  }
  const visible=[...selectedKinds.values()].filter(Boolean).length;
  (result.signAtlas??=[]).push({cell,requiredPages:pages.length,maxPages:4,planned:rows.length,visible,ok:pages.length<=4});
  const part={...emptyCostRow(),calls:selected.size,triangles:visible*2,submittedTriangles:visible*2,visible};
  addPass(result,3,part);addCostRow(result.street,part);addCostRow(result,part);addCell(result,cell,{...part,kitCalls:part.calls});
  result.perPass[3].textureBytes=(result.perPass[3].textureBytes??0)+pages.length*pageSize**2*4;
  result.perPass[3].canvases=(result.perPass[3].canvases??0)+pages.length+1;
  result.perPass[3].canvasAndPixelBackingBytes=(result.perPass[3].canvasAndPixelBackingBytes??0)+pages.length*(pageSize**2*4+grid**2*4)+STREET_SIGN_SYSTEM.lettering.atlas.band_px[profile][0]**2*4;
 }
 const policy=costAPI.parked.lodPolicy(profile),near=new Set(plan.bikeLods?.near??[]),cache=new Map(),topologies=new Map();
 try{for(const [cell,bikes]of bikeByCell){
  const view=viewFor(cell).position,farRows=new Set((plan.bikeRows??[]).filter(row=>policy.cards&&row.members.every(id=>{
   const b=bikes.find(b=>b.id===id);if(!b)return false;const d=Math.hypot(b.pose.x-view.x,b.pose.z-view.z);return d>policy.far&&d<=policy.cull;
  })).map(r=>r.id));
  if(policy.cards&&(plan.bikeRows??[]).length){const A=costAPI.parked.atlasLayout(plan.bikeRows.length,profile);result.perPass[6].textureBytes=A.width*A.height*4;result.perPass[6].renderTargets=1;}
  const part=emptyCostRow(),lods=new Set(),cards=new Set();
  for(const b of bikes){
   const distance=Math.hypot(b.pose.x-view.x,b.pose.z-view.z);if(distance>policy.cull)continue;
   const lod=near.has(b.id)&&distance<=policy.near&&policy.near>0?0:1;lods.add(lod);part.visible++;
   if(farRows.has(b.rowId)){if(!cards.has(b.rowId)){part.triangles+=2;part.submittedTriangles+=2;cards.add(b.rowId);}continue;}
   const key=JSON.stringify([b.type,lod,b.extras,b.seed]);let value=topologies.get(key);
   if(!value){const g=costAPI.parked.realized(b,lod,cache,{});try{value={submitted:(g.index?.count??g.attributes.position.count)/3,active:costAPI.parked.activeTris(g)};}finally{g.dispose();}topologies.set(key,value);}
   part.triangles+=value.active;part.submittedTriangles+=value.submitted;
   if(lod===0&&!['T0','T1'].includes(profile)){part.shadowTriangles+=value.active;part.shadowSubmittedTriangles+=value.submitted;}
  }
  part.calls=lods.size;part.shadowCalls=lods.has(0)&&!['T0','T1'].includes(profile)?1:0;
  addPass(result,6,part);addCostRow(result.street,part);addCostRow(result,part);addCell(result,cell,{...part,bikeCalls:part.calls});
 }}finally{for(const g of cache.values())if(g?.isBufferGeometry)g.dispose();}
 if(!['T0','T1'].includes(profile))for(const [cell,decals] of decalByCell){
  // XD3 ground decal rows share one RGBA array pool. Artwork availability is
  // explicitly separate from its two-triangle submitted topology.
  const part={...emptyCostRow(),calls:1,triangles:decals.length*2,submittedTriangles:decals.length*2,visible:decals.length};
  addPass(result,8,part);addCostRow(result.street,part);addCostRow(result,part);addCell(result,cell,{...part,decalCalls:1});
 }
 result.decalArt={model:'STREET_KIT.material_classes.decal: one batched RGBA array, two triangles per authored quad',source:'content/gfx/street_kit.json',materialRows:[...new Set(plan.decals.map(d=>d.materialRow))].sort(),liveArtReadiness:'not-applicable: Node costs authored topology; publication/leases require renderer evidence',planned:plan.decals.length,rendered:['T0','T1'].includes(profile)?0:plan.decals.length,policyDisabled:['T0','T1'].includes(profile)?plan.decals.length:0};
 result.cells.sort((a,b)=>a.cell.localeCompare(b.cell));
 result.street.callsTotal=result.street.calls+result.street.shadowCalls;result.callsTotal=result.calls+result.shadowCalls;
 result.trianglesPipeline=result.submittedTriangles+result.shadowSubmittedTriangles;
 result.street.trianglesPipeline=result.street.submittedTriangles+result.street.shadowSubmittedTriangles;
 result.complete=true;result.budget=dressingAdmission(profile,result,result.street,{});
 result.budget.cellChecks=result.cells.map(c=>({cell:c.cell,kitCalls:c.kitCalls,bikeCalls:c.bikeCalls,decalCalls:c.decalCalls,ok:c.kitCalls<=13&&c.bikeCalls<=2&&c.decalCalls<=1}));
 result.budget.ok&&=result.budget.cellChecks.every(c=>c.ok);return result;
}
function nodeDressingCosts(plan,view,profile,dressingCosts,dressingAdmission){
 const basePlan={...plan,signs:[],bikes:[],bikeRows:[],decals:[]};
 // The kit and legacy topology are measured with the same authored geometry
 // model as the renderer. Signs/cards, parked rows and decals are then added
 // from their immutable Node topology, so no browser atlas or WebGL lease is
 // needed to certify a cell.
 const result=JSON.parse(JSON.stringify(dressingCosts(basePlan,view,profile)));
 addVisualCost(result,plan,profile,dressingAdmission);
 for(const row of Object.values(result.perPass))for(const key of ['textureBytes','canvases','renderTargets','canvasAndPixelBackingBytes','cpuBackingBytes','bakePeakBytes','leaseSlots','sharedLibraryTextureBytes'])row[key]=Number.isFinite(row[key])?row[key]:0;
 return result;
}

// Reusable workers shard synchronous producer work. A timed-out cell
// is an explicit missing measurement, never an empty cell or a sampled pass.
function cellWorker(profiles){
 let worker=null;
 async function terminate(){const old=worker;worker=null;if(old)await old.terminate();}
 return {terminate,async run(cell,timeoutMs){
  if(!worker)worker=new Worker(new URL(import.meta.url),{workerData:{streetBudgetCellWorker:true,profiles},execArgv:process.execArgv.filter(a=>!a.startsWith('--input-type')),resourceLimits:{maxOldGenerationSizeMb:1024}});
  const w=worker;
  try{return await new Promise((resolve,reject)=>{
   const clean=()=>{clearTimeout(timer);w.off('message',message);w.off('error',error);w.off('exit',exit);};
   const message=value=>{clean();value.error?reject(Error(value.error)):resolve(value.rows);};
   const error=e=>{clean();reject(e);},exit=code=>error(Error('Cell worker exited '+code));
   const timer=setTimeout(()=>error(Error('Cell planning exceeded '+timeoutMs+'ms')),timeoutMs);
   w.once('message',message);w.once('error',error);w.once('exit',exit);w.postMessage(cell);
  });}catch(e){await terminate();throw e;}
 }};
}
function goldenViews(){
 const source=JSON.parse(fs.readFileSync(new URL('tools/qa/gfx/golden_scenes.json',root)));
 const out=[];
 for(const scene of source.scenes)for(const condition of ['main','variant'])for(const key of ['walk','bike','high'])for(const render of ['pc','phone']){
  const c=scene.cameras[key],camera=resolveCamera({...scene,cameras:{...scene.cameras,[key]:{...c,...c.renders?.[render]}}},key,LM);
  out.push({id:scene.id+'/'+condition+'/'+key+'/'+render,camera,condition:scene.conditions[condition],hook:conditionToHook(scene.conditions[condition])});
 }
 return out;
}
function budgetRows(cost,limits){return [
 ['calls',cost?.calls,limits.calls],['callsStreetTotal',cost?.street?.calls,limits.callsStreetTotal],
 ['triangles',cost?.submittedTriangles,limits.triangles],['trianglesStreetTotal',cost?.street?.submittedTriangles,limits.trianglesStreetTotal],
 ];}

/** Returns a Promise. cells select ownership; neighbours always come from the
 * complete canonical input. Test/host evidence ports never alter source limits.
 * Renderer-only rows are explicitly non-applicable in real Node runs. Fixture
 * evidence remains required so omission mutations cannot become passes. */
export function checkStreetBudget({profiles=PROFILES,cells,...evidence}={}){
 return run({profiles,cells,...evidence});
}
async function run(options){
 const {DRESSING_LIMITS,dressingCosts}=await costs();
 const profiles=options.profiles==='all'?PROFILES:typeof options.profiles==='string'?[options.profiles]:options.profiles;
 if(!Array.isArray(profiles)||!profiles.length||new Set(profiles).size!==profiles.length||profiles.some(p=>!PROFILES.includes(p)))throw Error('Invalid street profiles');
 const canonical=options.input??worldInput(),bounds=options.bounds??WORLD;
 const universe=options.expectedCells??streetWorldCells(bounds),wanted=options.cells??universe;
 if(!Array.isArray(universe)||!universe.length||universe.some(c=>!validCell(c))||new Set(universe).size!==universe.length)throw Error('Invalid expected street cells');
 if(!Array.isArray(wanted)||!wanted.length||wanted.some(c=>!validCell(c)))throw Error('Invalid street cells');
 const selected=[...new Set(wanted)],selectedSet=new Set(selected),expected=new Set(universe),active=activeCells(canonical);
 const failures=[],results={},audit={schema:'hp.street.budget/2',complete:false,ok:false,profiles:[...profiles],cellSize:CELL,
  source:{input:canonical.completeness,scope:'Every 300m cell of WORLD, including empty cells',worldBounds:bounds,fixture:!!options.input,canonicalHash:sha([canonical.sides,canonical.frontages,canonical.bays])},
  coverage:{expected:universe.length,evaluated:0,missing:universe.filter(c=>!selectedSet.has(c)),unexpected:selected.filter(c=>!expected.has(c)),cells:selected},
  limits:DRESSING_LIMITS,results,failures};
 let incomplete=false,processed=0;
 const fail=(profile,cell,row,actual,limit,detail,ids=[],missing=false)=>{incomplete||=missing;failures.push({profile,cell,row,actual:actual??null,limit:limit??null,detail,ids});};
 if(!canonical.completeness?.complete)fail('*','*','input',null,true,'Missing essential input: '+(canonical.completeness?.essentialMissing??['completeness']).join(','),[],true);
 if(!options.input&&canonical.completeness?.source.plan!=='core-compatible')fail('*','*','core-plan',null,true,'Compatible core plan required',[],true);
 if(audit.coverage.missing.length)fail('*','*','cells',selected.length,universe.length,'Omitted world cells',audit.coverage.missing,true);
 if(audit.coverage.unexpected.length)fail('*','*','cells',selected.length,universe.length,'Unexpected cells',audit.coverage.unexpected,true);
 if(selected.length!==wanted.length)fail('*','*','cells',wanted.length,selected.length,'Duplicate cells',[],true);
 if(!options.input&&!canonical.poleI.length&&!canonical.poleLampI.length&&!canonical.trafoI.length)
  fail('*','*','legacy-stream',null,true,'Node input has no dispatch pole/span evidence; pass-1/2 measurement unavailable',[],true);
 function inspectCost(profile,cell,measured,ids){
  if(measured?.complete!==true){fail(profile,cell,'measurement',null,true,'Incomplete dressingCosts',ids,true);return;}
  for(const [row,actual,limit]of budgetRows(measured,DRESSING_LIMITS[profile]))
   if(!finite(actual)||limit!==null&&actual>limit)fail(profile,cell,row,actual,limit,finite(actual)?'Budget exceeded':'Missing or invalid measurement',ids,!finite(actual));
  const fields=['calls','triangles','submittedTriangles','shadowCalls','shadowTriangles','shadowSubmittedTriangles'];
  for(const [name,row]of [['session2',measured],['street',measured.street],...Array.from({length:8},(_,i)=>['pass'+(i+1),measured.perPass?.[i+1]])])
   for(const key of fields)if(!finite(row?.[key]))fail(profile,cell,name+'.'+key,row?.[key],null,'Missing or invalid cost row',ids,true);
  for(const atlas of measured.signAtlas??[])if(!atlas.ok)fail(profile,atlas.cell,'signAtlas.pages',atlas.requiredPages,atlas.maxPages,'All near/card leases are pinned by sign_render; required pages exceed the unchanged atlas maximum');
  if(!Array.isArray(measured.cells)||measured.street?.calls>0&&!measured.cells.length)fail(profile,cell,'batch-cells',null,true,'Missing cell call measurements',ids,true);
  for(const c of measured.cells??[]){
   if(!validCell(c.cell))fail(profile,cell,'batch-cell-id',null,true,'Invalid measured cell',ids,true);
   for(const [row,limit]of [['kitCalls',13],['bikeCalls',2],['decalCalls',1]])
    if(!finite(c[row])||c[row]>limit)fail(profile,c.cell,row,c[row],limit,'XD3 cell batching',ids,!finite(c[row]));
  }
  const pipeline=measured.street?.submittedTriangles+measured.street?.shadowSubmittedTriangles;
  if(!finite(pipeline)||pipeline>BUDGET[profile].trisTotal)fail(profile,cell,'pipeline-lower-bound',pipeline,BUDGET[profile].trisTotal,'Whole-world ceiling; shadows reported separately',ids,!finite(pipeline));
 }
 for(const profile of profiles){
  const emptyCost=dressingCosts(emptyPlan(profile),viewFor('0:0'),profile);inspectCost(profile,'empty',emptyCost,[]);
  results[profile]={cells:[],emptyCost,worst:null,golden:[],wholeWorldTriangleLimit:BUDGET[profile].trisTotal,wholeWorld:null};
 }
 const workerCount=options.input?0:Math.min(4,availableParallelism()),workers=Array.from({length:workerCount},()=>cellWorker(profiles));
 const deadline=Date.now()+(options.deadlineMs??1080000),measurements=new Map();
 const activeSelected=selected.filter(cell=>active.has(cell));
 if(workers.length){
  let cursor=0;
  await Promise.all(workers.map(async worker=>{
   while(cursor<activeSelected.length){
    const cell=activeSelected[cursor++];let rows;
    try{if(Date.now()>=deadline)throw Error('World audit deadline reached before cell measurement');
     rows=await worker.run(cell,Math.min(120000,Math.max(1,deadline-Date.now())));
    }catch(error){rows=profiles.map(profile=>({profile,error:error.message}));}
    measurements.set(cell,rows);options.onProgress?.({measured:measurements.size,active:activeSelected.length,cell});
   }
  }));
 }
 audit.execution={workers:workerCount,activeCells:activeSelected.length,planCache:'one full T3 producer state per cell reused by all profiles; legacy stream cached per worker'};
 try{
  for(const cell of selected){
   if(!active.has(cell)){
    for(const profile of profiles)results[profile].cells.push({cell,counts:{},costRef:'emptyCost'});
    processed++;continue;
   }
   let rows;
   try{
    if(Date.now()>=deadline)throw Error('World audit deadline reached before cell measurement');
    rows=measurements.get(cell)??await measureCell(canonical,cell,profiles,options);
   }catch(error){rows=profiles.map(profile=>({profile,error:error.message}));}
   for(const {profile,cap,measured,error,clearance}of rows){
    const ids=cap?Object.values(cap.ids).flat():[],record={cell,clearance,counts:cap?.used??null,cost:measured?{...measured,visible:undefined}:null};
    for(const c of clearance?.offenders??[])fail(profile,cell,'clearance.'+c.key,c.value,c.required,'Transformed clearance violated',[c.id]);
    if(!cap)fail(profile,cell,'counts',null,true,'Actual placement counts unavailable',[],true);
    for(const [key,actual]of Object.entries(cap?.used??{})){
     const [owner,bucket]=key.split('|'),limit=STREET_RULES.caps.instances[profile][bucket];
     if(limit===undefined||!finite(actual)||typeof limit==='number'&&actual>limit)fail(profile,owner,'caps.'+bucket,actual,limit,'Actual placements against unchanged authored cap',cap.ids[key],limit===undefined||!finite(actual));
    }
    if(error){record.error=error;fail(profile,cell,'measurement',null,true,error,ids,true);}
    if(measured){
     inspectCost(profile,cell,measured,ids);
     const previous=results[profile].worst;
     if(finite(measured.street?.submittedTriangles)&&(!previous||measured.street.submittedTriangles>previous.submittedTriangles))
      results[profile].worst={cell,submittedTriangles:measured.street.submittedTriangles,activeTriangles:measured.street.triangles,shadowSubmittedTriangles:measured.street.shadowSubmittedTriangles,ids,cost:record.cost};
    }
    results[profile].cells.push(record);
   }
   processed++;audit.coverage.evaluated=processed;
   options.onProgress?.({processed,total:selected.length,cell,failures:failures.length});
   await yieldTurn();
  }
 }finally{await Promise.all(workers.map(worker=>worker.terminate()));}
 audit.coverage.evaluated=processed;
 for(const profile of profiles){
  if(!results[profile].worst)fail(profile,'worst','measurement',null,true,'No measured active cell',[],true);
  for(const view of goldenViews()){
   const evidence=options.worldSamples?.[profile]?.views?.[view.id],row={...view,cost:evidence?.cost??null};
   if(row.cost){inspectCost(profile,view.id,row.cost,evidence.ids??[]);results[profile].golden.push({...row,applicability:'applicable'});}
   else if(!options.input)results[profile].golden.push({...row,applicability:'not-applicable',reason:'Node topology has no correlated renderer/font/atlas evidence; cell Node model remains authoritative'});
   else {results[profile].golden.push({...row,applicability:'required',reason:'Fixture omitted golden evidence'});fail(profile,view.id,'golden-measurement',null,true,'Missing actual dressingCosts at source view/condition',[],true);}
  }
  const sample=options.worldSamples?.[profile]?.sample,result=sample?evaluate(profile,sample):null;
  results[profile].wholeWorld=result?{applicability:'applicable',value:result}:!options.input?{applicability:'not-applicable',reason:'Node run has no correlated whole-world renderer sample; every canonical cell was audited with the Node topology model'}:{applicability:'required',reason:'Fixture omitted whole-world evidence'};
  const worldRows=result?.rows??[];
  if(!result&&!options.input)results[profile].wholeWorld.rows=['callsTotal','callsMain','trisTotal','gfx2TexMiB','programsOverBase'].map(key=>({key,applicability:'not-applicable',reason:results[profile].wholeWorld.reason}));
  for(const key of ['callsTotal','trisTotal','gfx2TexMiB','programsOverBase',...(BUDGET[profile].callsMain===null?[]:['callsMain'])]){
   const row=worldRows.find(r=>r.key===key);
   if(result&&row?.ok!==true)fail(profile,'whole-world',key,row?.value,BUDGET[profile][key],'Missing or excessive correlated pipeline measurement',[],typeof row?.ok!=='boolean');
   else if(!result&&options.input)fail(profile,'whole-world',key,null,BUDGET[profile][key],'Fixture omitted correlated whole-world evidence',[],true);
  }
 }
 audit.complete=!incomplete&&processed===selected.length;audit.ok=audit.complete&&!failures.length;return audit;
}

if(!isMainThread&&workerData?.streetBudgetCellWorker){
 await costs();const input=worldInput();
 parentPort.on('message',async cell=>{try{parentPort.postMessage({rows:await measureCell(input,cell,workerData.profiles)});}catch(error){parentPort.postMessage({error:error.stack});}});
}else if(isMainThread&&process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
 const args=process.argv.slice(2),at=args.indexOf('--profile'),profile=at<0?'all':args[at+1],fixtureAt=args.indexOf('--fixture');
 try{
  const fixture=fixtureAt<0?{}:(await import(pathToFileURL(path.resolve(args[fixtureAt+1])))).budgetFixture();
  const result=await checkStreetBudget({...fixture,profiles:profile==='all'?PROFILES:profile?.split(','),
   onProgress:row=>{if(row.measured%10===0||row.processed%1000===0)process.stderr.write(JSON.stringify(row)+'\n');}});
  if(args.includes('--json'))process.stdout.write(JSON.stringify(result)+'\n');
  else {console.log(`STREET_BUDGET complete=${result.complete} ok=${result.ok} cells=${result.coverage.evaluated}/${result.coverage.expected}`);for(const f of result.failures)console.error(JSON.stringify(f));}
  process.exitCode=result.ok?0:1;
 }catch(error){console.error(error.stack);process.exitCode=1;}
}
