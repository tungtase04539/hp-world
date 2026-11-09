// Node audit of the real placement ABI. Unknown render costs remain failures.
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {registerHooks} from 'node:module';
import {createHash} from 'node:crypto';
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads';
import {setImmediate as yieldTurn} from 'node:timers/promises';
import {prepareStreetInput} from '../../js/gfx/street/input.js';
import {createStreetState,finishStreetState} from '../../js/gfx/street/place.js';
import {STREET_RULES} from '../../js/gfx/street/street_data.js';
import {PROFILES,BUDGET,evaluate} from '../../js/gfx/budget.js';
import {WORLD,LM} from '../../js/mapdata.js';
import {rbData,rbGrid} from '../../js/rbdata.js';
import {loadPlanTable} from '../../js/gfx/kits/plan.js';
import corePlan from '../../js/gfx/kits/plan_core_data.js';
import {resolveCamera,conditionToHook} from '../qa/gfx/golden_lib.mjs';

const root=new URL('../../',import.meta.url),CELL=300;
const sha=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const validCell=c=>typeof c==='string'&&/^-?\d+:-?\d+$/.test(c);
const finite=n=>Number.isFinite(n)&&n>=0;
const coordinate=row=>row.cell??Math.floor((row.pose?.x??row.x)/CELL)+':'+Math.floor((row.pose?.z??row.z)/CELL);
let costAPI;
async function costs(){
 if(!costAPI){
  // index.html's import map, with no browser/device/world stubs.
  const hook=registerHooks({resolve(spec,context,next){
   if(spec==='three')return {url:new URL('lib/three.module.js',root).href,shortCircuit:true};
   if(spec.startsWith('three/addons/'))return {url:new URL('lib/jsm/'+spec.slice(13),root).href,shortCircuit:true};
   return next(spec,context);
  }});
  try{const [cull,meshes]=await Promise.all([import('../../js/gfx/street/cull.js'),import('../../js/gfx/street/meshes.js')]);costAPI={...cull,dressingItems:meshes.dressingItems};}
  finally{hook.deregister();}
 }
 return costAPI;
}
function worldInput(){
 return prepareStreetInput({hour:18,R_MAX:Math.hypot(Math.max(Math.abs(WORLD.minX),Math.abs(WORLD.maxX)),Math.max(Math.abs(WORLD.minZ),Math.abs(WORLD.maxZ))),planTable:loadPlanTable(corePlan)},
  {footprints:{D:rbData(),grid:rbGrid()}});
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
 const {dressingCosts,dressingItems}=await costs(),state=createStreetState(input,{cells:[cell]}),rows=[];
 for(const profile of profiles){
  let plan=finishStreetState(state,profile);
  if(options.mutatePlan)plan=options.mutatePlan(plan,cell,profile);
  let cap,error,measured;
  try{cap=counts(plan,dressingItems);}catch(e){error=e.message;}
  try{measured=options.measure?await options.measure(plan,viewFor(cell),{cell,profile}):dressingCosts(plan,viewFor(cell),profile);}
  catch(e){error=(error?error+'; ':'')+e.message;}
  rows.push({profile,cap,measured,error});
 }
 return rows;
}

// A single reusable worker bounds synchronous producer work. A timed-out cell
// is an explicit missing measurement, never an empty cell or a sampled pass.
function cellWorker(profiles){
 let worker=null;
 async function terminate(){const old=worker;worker=null;if(old)await old.terminate();}
 return {terminate,async run(cell,timeoutMs){
  if(!worker)worker=new Worker(new URL(import.meta.url),{workerData:{streetBudgetCellWorker:true,profiles},resourceLimits:{maxOldGenerationSizeMb:1024}});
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
 * A missing whole-world or golden measurement necessarily fails admission. */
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
 const failures=[],results={},audit={schema:'hp.street.budget/1',complete:false,ok:false,profiles:[...profiles],cellSize:CELL,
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
 const worker=options.input?null:cellWorker(profiles),deadline=Date.now()+(options.deadlineMs??1080000);
 try{
  for(const cell of selected){
   if(!active.has(cell)){
    for(const profile of profiles)results[profile].cells.push({cell,counts:{},costRef:'emptyCost'});
    processed++;continue;
   }
   let rows;
   try{
    if(Date.now()>=deadline)throw Error('World audit deadline reached before cell measurement');
    rows=worker?await worker.run(cell,Math.min(30000,Math.max(1,deadline-Date.now()))):await measureCell(canonical,cell,profiles,options);
   }catch(error){rows=profiles.map(profile=>({profile,error:error.message}));}
   for(const {profile,cap,measured,error}of rows){
    const ids=cap?Object.values(cap.ids).flat():[],record={cell,counts:cap?.used??null,cost:measured?{...measured,visible:undefined}:null};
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
 }finally{await worker?.terminate();}
 audit.coverage.evaluated=processed;
 for(const profile of profiles){
  if(!results[profile].worst)fail(profile,'worst','measurement',null,true,'No measured active cell',[],true);
  for(const view of goldenViews()){
   const evidence=options.worldSamples?.[profile]?.views?.[view.id],row={...view,cost:evidence?.cost??null};results[profile].golden.push(row);
   if(!row.cost)fail(profile,view.id,'golden-measurement',null,true,'Missing actual dressingCosts at source view/condition',[],true);
   else inspectCost(profile,view.id,row.cost,evidence.ids??[]);
  }
  const sample=options.worldSamples?.[profile]?.sample,result=sample?evaluate(profile,sample):null;results[profile].wholeWorld=result;
  for(const key of ['callsTotal','trisTotal','gfx2TexMiB','programsOverBase',...(BUDGET[profile].callsMain===null?[]:['callsMain'])]){
   const row=result?.rows.find(r=>r.key===key);
   if(row?.ok!==true)fail(profile,'whole-world',key,row?.value,BUDGET[profile][key],'Missing or excessive correlated pipeline measurement',[],typeof row?.ok!=='boolean');
  }
 }
 audit.complete=!incomplete&&processed===selected.length;audit.ok=audit.complete&&!failures.length;return audit;
}

if(!isMainThread&&workerData?.streetBudgetCellWorker){
 const input=worldInput();
 parentPort.on('message',async cell=>{try{parentPort.postMessage({rows:await measureCell(input,cell,workerData.profiles)});}catch(error){parentPort.postMessage({error:error.stack});}});
}else if(isMainThread&&process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
 const args=process.argv.slice(2),at=args.indexOf('--profile'),profile=at<0?'all':args[at+1],fixtureAt=args.indexOf('--fixture');
 try{
  const fixture=fixtureAt<0?{}:(await import(pathToFileURL(path.resolve(args[fixtureAt+1])))).budgetFixture();
  const result=await checkStreetBudget({...fixture,profiles:profile==='all'?PROFILES:profile?.split(','),
   onProgress:row=>{if(row.processed%25===0)process.stderr.write(JSON.stringify(row)+'\n');}});
  if(args.includes('--json'))process.stdout.write(JSON.stringify(result)+'\n');
  else {console.log(`STREET_BUDGET complete=${result.complete} ok=${result.ok} cells=${result.coverage.evaluated}/${result.coverage.expected}`);for(const f of result.failures)console.error(JSON.stringify(f));}
  process.exitCode=result.ok?0:1;
 }catch(error){console.error(error.stack);process.exitCode=1;}
}
