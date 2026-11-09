// Node admission gate. Missing renderer/world measurements are failures, never
// estimates. No DOM, meshes, asset downloads or browser are created here.
import fs from 'node:fs';
import {registerHooks} from 'node:module';
import {pathToFileURL} from 'node:url';
import {setImmediate as yieldTurn} from 'node:timers/promises';
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads';

const root=new URL('../../',import.meta.url);
registerHooks({resolve(spec,context,next){
 if(spec==='three')return {url:new URL('lib/three.module.js',root).href,shortCircuit:true};
 if(spec.startsWith('three/addons/'))return {url:new URL('lib/jsm/'+spec.slice(13),root).href,shortCircuit:true};
 return next(spec,context);
}});
const [{prepareStreetInput},{placeStreet},{finishStreetDecalPlan},{dressingCosts,DRESSING_LIMITS,validateDressingCaps},
 {dressingItems},{STREET_RULES},{budgetFor,evaluate,PROFILES},{WORLD_BOUNDS},{rbData,rbGrid},{loadPlanTable},core]=await Promise.all([
 import('../../js/gfx/street/input.js'),import('../../js/gfx/street/place.js'),import('../../js/gfx/street/decals.js'),
 import('../../js/gfx/street/cull.js'),import('../../js/gfx/street/meshes.js'),import('../../js/gfx/street/street_data.js'),
 import('../../js/gfx/budget.js'),import('../../js/terrain.js'),import('../../js/rbdata.js'),
 import('../../js/gfx/kits/plan.js'),import('../../js/gfx/kits/plan_core_data.js')]);
const golden=JSON.parse(fs.readFileSync(new URL('tools/qa/gfx/golden_scenes.json',root)));
const CELL=300,collections=['items','wires','facades','signs','seats','bikes','bikeRows','decals'];
const costFields=['calls','triangles','submittedTriangles','shadowCalls','shadowTriangles','shadowSubmittedTriangles'];
const finite=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0;
const cellOf=r=>r.cell??Math.floor((r.pose?.x??r.x)/CELL)+':'+Math.floor((r.pose?.z??r.z)/CELL);
const compare=(a,b)=>a.localeCompare(b,undefined,{numeric:true});
const cellID=id=>typeof id==='string'&&/^-?\d+:-?\d+$/.test(id);
const viewFor=id=>{const [x,z]=id.split(':').map(Number);return {x:(x+.5)*CELL,z:(z+.5)*CELL};};

function worldSource(){
 const D=rbData(),grid=rbGrid(),table=loadPlanTable(core.default);
 const input=prepareStreetInput({hour:12},{footprints:{D,grid},planTable:table});
 const expectedCells=[];
 for(let x=Math.floor(WORLD_BOUNDS.minX/CELL);x<=Math.floor(WORLD_BOUNDS.maxX/CELL);x++)
  for(let z=Math.floor(WORLD_BOUNDS.minZ/CELL);z<=Math.floor(WORLD_BOUNDS.maxZ/CELL);z++)expectedCells.push(x+':'+z);
 // A side's full facade band, including its endpoints, defines potentially
 // occupied cells. All callbacks, frontages, bays and neighbours stay canonical.
 const active=new Set();
 for(const S of input.sides){
  const x=S.ax+S.ux*S.L,z=S.az+S.uz*S.L,pad=S.xs.fac+20;
  for(let i=Math.floor((Math.min(S.ax,x)-pad)/CELL);i<=Math.floor((Math.max(S.ax,x)+pad)/CELL);i++)
   for(let j=Math.floor((Math.min(S.az,z)-pad)/CELL);j<=Math.floor((Math.max(S.az,z)+pad)/CELL);j++)active.add(i+':'+j);
 }
 for(const B of input.bays)active.add(B.cell);
 for(const id of active)if(!expectedCells.includes(id))expectedCells.push(id);
 return {kind:'real-world',input,expectedCells:expectedCells.sort(compare),active,inventoryMissing:true,
  facts:{bounds:WORLD_BOUNDS,rbBuildings:D.nB,planBuildings:table.count,compatible:table.count===D.nB,
   input:input.completeness,hour:12,missing:['runtime poleI/poleLampI/trafoI/spans','legacy SL market evidence and runtime clearance occupancy',
    'ready atlas/card/decal cost model','correlated whole-world samples']}};
}
function selectCell(plan,id){
 const selected={...plan};
 for(const key of collections)selected[key]=(plan[key]??[]).filter(r=>cellOf(r)===id);
 const ids=new Set(collections.flatMap(k=>selected[k]).map(r=>r.id));
 selected.bikeLods={near:(plan.bikeLods?.near??[]).filter(id=>ids.has(id)),mid:(plan.bikeLods?.mid??[]).filter(id=>ids.has(id))};
 selected.groups=(plan.groups??[]).map(g=>({...g,members:g.members.filter(id=>ids.has(id))})).filter(g=>g.members.length);
 return selected;
}
function finishCell(state,id,profile){
 // Planning has already used the complete canonical world. Finalization only
 // needs the referenced parent facts and sides; localize its JSON snapshot so
 // profile trimming does not repeatedly serialize every city frontage.
 const rows=collections.flatMap(k=>state[k]??[]),wanted=new Set(rows.flatMap(r=>[r.bayId,r.parentId]).filter(Boolean));
 const bays=state.input.bays.filter(B=>B.cell===id||wanted.has(B.id)),sideIds=new Set([...rows.map(r=>r.side),...bays.map(B=>B.side)]);
 const fronts=new Set(bays.map(B=>B.frontageId));
 const input={...state.input,sides:state.input.sides.filter(S=>sideIds.has(S.id)),bays,frontages:state.input.frontages.filter(F=>fronts.has(F.id))};
 const choices=Object.fromEntries(bays.map(B=>[B.id,state.choices[B.id]]));
 return finishStreetDecalPlan({...state,input,choices},profile);
}
function capRows(plan,id){
 const counts=new Map(),ids=new Map(),caps=STREET_RULES.caps.instances[plan.profile];
 const add=(bucket,row,n=row.count??1)=>{counts.set(bucket,(counts.get(bucket)??0)+n);const a=ids.get(bucket)??[];a.push(row.id);ids.set(bucket,a);};
 for(const r of dressingItems(plan))add(r.bucket,r.row);
 for(const r of plan.items??[])if(r.kind==='pole')add('poles',r);
 for(const r of plan.signs??[])add('signs',r);
 for(const r of plan.bikes??[])add('bikes_mid',r);
 const bikes=new Map((plan.bikes??[]).map(r=>[r.id,r]));
 for(const near of plan.bikeLods?.near??[])if(bikes.has(near))add('bikes_near',bikes.get(near));
 for(const r of plan.decals??[])add('decals',r);
 const out=Object.entries(caps).filter(([key])=>key!=='wire_strands_near').map(([row,limit])=>({cell:id,profile:plan.profile,row:'caps.'+row,
  actual:counts.get(row)??0,limit:typeof limit==='number'?limit:null,policy:limit,worstIDs:(ids.get(row)??[]).sort().slice(0,16)}));
 const spans=new Map();for(const wire of plan.wires??[])if(wire.strand!==undefined){const a=spans.get(wire.span)??[];a.push(wire.id);spans.set(wire.span,a);}
 for(const [span,rows]of spans)out.push({cell:id,profile:plan.profile,row:'caps.wire_strands_near/'+span,actual:rows.length,limit:caps.wire_strands_near,worstIDs:rows.slice(0,16)});
 return out;
}

/** Check a complete cell domain, or an explicitly requested world subset.
 * `source` is a deterministic fixture/measurement seam: {expectedCells,input,
 * planForCell(id,profile),measure(plan,view),worldSample(id,profile,view)}.
 * It is labelled fixture scope and cannot certify the default real world.
 * Plans are consumed and released one cell at a time; results contain counts.
 */
export function checkStreetBudget({profiles=PROFILES,cells=null,source=null,maxPlanningMs=900000,onCell=null}={}){
 return run();
 async function run(){
  const started=performance.now(),S=source??worldSource(),requested=profiles==='all'?PROFILES:typeof profiles==='string'?[profiles]:[...profiles];
  if(!requested.length||new Set(requested).size!==requested.length||requested.some(p=>!PROFILES.includes(p)))throw Error('Invalid street profiles');
  const expected=[...S.expectedCells];
  if(!expected.length||expected.some(id=>!cellID(id))||new Set(expected).size!==expected.length)throw Error('Invalid/empty canonical cell domain');
  const chosen=cells===null?expected:[...cells],canonical=new Set(expected),chosenSet=new Set(chosen);
  if(!chosen.length||chosen.some(id=>!cellID(id)||!canonical.has(id))||new Set(chosen).size!==chosen.length)throw Error('Invalid/empty street cell subset');
  const result={schema:'hp.street.budget/1',scope:source?'fixture':cells===null?'real-world':'real-world-subset',profiles:requested,
   cellSize:CELL,expectedCells:expected,requestedCells:chosen,visitedCells:[],emptyCells:[],cells:[],golden:[],worst:{},failures:[],
   limits:Object.fromEntries(requested.map(p=>[p,{...DRESSING_LIMITS[p],wholeWorldTriangles:budgetFor(p).trisTotal}])),facts:S.facts??null,complete:true,ok:false};
  const issue=(cell,profile,row,actual,limit,reason,worstIDs=[])=>{result.failures.push({cell,profile,row,actual:finite(actual)?actual:null,limit:finite(limit)?limit:null,reason,worstIDs});result.complete=false;};
  const gate=row=>{
   if(row.limit===null){row.ok=null;return;}
   row.ok=finite(row.actual)&&finite(row.limit)&&row.actual<=row.limit;
   if(!row.ok)issue(row.cell,row.profile,row.row,row.actual,row.limit,finite(row.actual)?'excess':'missing measurement',row.worstIDs);
  };
  for(const missing of S.facts?.missing??[])issue('*','all','source',null,null,missing);
  if(S.input?.completeness?.complete===false)issue('*','all','input.completeness',null,null,JSON.stringify(S.input.completeness.essentialMissing));
  // Explicit subsets retain S.input unaltered. Omitting cells never turns a
  // partial measurement into a whole-world certificate.
  for(const id of expected)if(!chosenSet.has(id))issue(id,'all','cell.coverage',null,1,'omitted canonical cell');
  // Three bounded worker threads plus this coordinator fit the four-CPU box.
  // Each thread recreates the SAME canonical world, retaining all neighbour
  // callbacks and choices, and releases each cell plan before its next job.
  if(!source&&cells===null&&isMainThread){
   const active=chosen.filter(id=>S.active.has(id));
   result.emptyCells=chosen.filter(id=>!S.active.has(id));result.visitedCells.push(...result.emptyCells);
   const parts=await Promise.all(Array.from({length:Math.min(3,active.length)},(_,i)=>{
    const owned=active.filter((_,j)=>j%Math.min(3,active.length)===i);
    return new Promise(resolve=>{
     const worker=new Worker(new URL(import.meta.url),{workerData:{streetBudgetJob:{cells:owned,profiles:requested,maxPlanningMs}},resourceLimits:{maxOldGenerationSizeMb:512}});
     let received=false;
     worker.once('message',part=>{received=true;resolve(part);});
     worker.once('error',error=>resolve({workerError:error.message,owned}));
     worker.once('exit',code=>{if(!received&&code)resolve({workerError:'worker exit '+code,owned});});
    });
   }));
   for(const part of parts){
    if(part.workerError){for(const id of part.owned)issue(id,'all','cell.plan',null,null,part.workerError);continue;}
    result.cells.push(...part.cells);result.visitedCells.push(...part.visitedCells);
    for(const failure of part.failures)if(failure.cell!=='*'){result.failures.push(failure);result.complete=false;}
    for(const entry of part.cells)issue(entry.cell,entry.profile,'view.neighbours',null,null,'full-view renderer model unavailable; local cell costs cannot certify a camera');
    for(const [profile,rows]of Object.entries(part.worst))for(const [row,value]of Object.entries(rows))
     if(!result.worst[profile]?.[row]||value.actual>result.worst[profile][row].actual)(result.worst[profile]??={})[row]=value;
   }
   result.cells.sort((a,b)=>compare(a.cell,b.cell)||requested.indexOf(a.profile)-requested.indexOf(b.profile));
   result.visitedCells.sort(compare);
  }else for(const id of chosen){
   if(performance.now()-started>maxPlanningMs){issue(id,'all','cell.plan',null,null,'planning deadline; remaining cells are unmeasured');continue;}
   result.visitedCells.push(id);
   if(S.active&&!S.active.has(id)){result.emptyCells.push(id);continue;}
   let state=null;
   try{
    // Full canonical state: subsets restrict ownership only, never truncate a
    // side, the neighbouring choices, clearance indices or source evidence.
    if(!S.planForCell)state=placeStreet({preparedStreetInput:S.input,legacyInput:S.input},{cells:[id],stateOnly:true});
    for(const profile of requested){
     let plan;
     try{plan=selectCell(S.planForCell?await S.planForCell(id,profile):finishCell(state,id,profile),id);}
     catch(error){issue(id,profile,'cell.plan',null,null,error.message);continue;}
     const passCounts=Object.fromEntries([1,2,3,4,5,6,7,8].map(p=>[p,0]));
     for(const k of collections)if(k!=='signs')for(const row of plan[k]){const p=row.pass??(k==='wires'?2:['pole','attachment','lamp','meter'].includes(row.kind)?1:null);if(p)passCounts[p]++;}
     const entry={cell:id,profile,passCounts,rows:capRows(plan,id),costs:null};
     if(S.inventoryMissing){entry.passCounts[1]=null;entry.passCounts[2]=null;entry.rows.find(r=>r.row==='caps.poles').actual=null;}
     result.cells.push(entry);for(const row of entry.rows)gate(row);
     try{validateDressingCaps(plan);}catch(error){issue(id,profile,'caps.schema',null,null,error.message);}
     const view={camera:viewFor(id),shadowPasses:0};
     // Real cull ABI. A fixture's measure callback must invoke it too; its
     // result is validated below instead of trusting a claimed budget.ok.
     try{
      const costs=S.measure?await S.measure(plan,view):dressingCosts(plan,view);
      entry.costs=costs;const ids=collections.flatMap(k=>plan[k]).map(r=>r.id).sort().slice(0,16),limits=DRESSING_LIMITS[profile];
      // A complete marker never substitutes for actual numeric rows, including
      // shadow and T0 (whose session triangle share is deliberately null).
      for(const [owner,measurement]of [['session2',costs],['street',costs.street],
       ...[1,2,3,4,5,6,7,8].map(pass=>['pass'+pass,costs.perPass?.[pass]])])
       for(const field of costFields)if(!finite(measurement?.[field]))issue(id,profile,'costs.'+owner+'.'+field,null,null,'missing measurement',ids);
      for(const [row,actual,limit]of [['calls',costs.calls,limits.calls],['callsStreetTotal',costs.street?.calls,limits.callsStreetTotal],
       ['triangles',costs.submittedTriangles,limits.triangles],['trianglesStreetTotal',costs.street?.submittedTriangles,limits.trianglesStreetTotal],
       ['trianglesPipelineLowerBound',(costs.street?.submittedTriangles??NaN)+(costs.street?.shadowSubmittedTriangles??NaN),budgetFor(profile).trisTotal]]){
       const r={cell:id,profile,row,actual:finite(actual)?actual:null,limit,worstIDs:ids};gate(r);entry.rows.push(r);
      }
      const batchCells=Array.isArray(costs.cells)?costs.cells:[],seenBatchCells=new Set();
      if(!Array.isArray(costs.cells)||costs.street?.calls>0&&batchCells.length===0)
       issue(id,profile,'costs.cells',null,null,'missing per-cell batch measurements',ids);
      for(const c of batchCells){
       if(!c||!cellID(c.cell)||c.cell!==id||seenBatchCells.has(c.cell)){
        issue(id,profile,'costs.cells',null,null,'invalid, foreign or duplicate per-cell batch measurement',ids);continue;
       }
       seenBatchCells.add(c.cell);
       for(const [row,limit]of [['kitCalls',13],['bikeCalls',2],['decalCalls',1]]){
       const r={cell:c.cell,profile,row:'batch.'+row,actual:c[row]??null,limit,worstIDs:ids};gate(r);entry.rows.push(r);
       }
      }
      if(!Array.isArray(costs.cells)||!costs.complete)issue(id,profile,'costs.complete',null,null,'missing complete batch measurements',ids);
      for(const row of ['calls','submittedTriangles'])if(!result.worst[profile]?.[row]||costs[row]>result.worst[profile][row].actual){
       (result.worst[profile]??={})[row]={cell:id,profile,row,actual:costs[row],worstIDs:ids};
      }
     }catch(error){issue(id,profile,'dressingCosts',null,null,error.message);}
     const sample=await S.worldSample?.(id,profile,view),world=sample?evaluate(profile,sample):null;
     if(!Number.isSafeInteger(sample?.n)||sample.n<1)issue(id,profile,'world.samples',sample?.n,null,'missing positive sample count');
     for(const row of ['callsTotal',...(budgetFor(profile).callsMain===null?[]:['callsMain']),'trisTotal','gfx2TexMiB','programsOverBase']){
      const measured=world?.rows.find(r=>r.key===row),r={cell:id,profile,row:'world.'+row,actual:measured?.value??null,limit:budgetFor(profile)[row],worstIDs:[]};gate(r);entry.rows.push(r);
     }
     // Cell costs are local submissions, not an aggregate of all neighbouring
     // visible cells. Until an actual full-view model is supplied, fail closed.
     if(!source)issue(id,profile,'view.neighbours',null,null,'full-view renderer model unavailable; local cell costs cannot certify a camera');
     plan=null;
    }
   }catch(error){issue(id,'all','cell.plan',null,null,error.message);}
   state=null;onCell?.({cell:id,visited:result.visitedCells.length,total:chosen.length,failures:result.failures.length});await yieldTurn();
  }
  const goldenScenes=source?.goldenScenes??golden.scenes;
  for(const profile of requested)for(const scene of goldenScenes)for(const condition of ['main','variant'])for(const camera of ['walk','bike','high']){
   const row={id:scene.id+'/'+condition+'/'+camera,profile,actual:null,limit:DRESSING_LIMITS[profile],complete:false};
   result.golden.push(row);issue(row.id,profile,'golden.dressingCosts',null,null,'ready full-view model and correlated whole-world sample unavailable');
  }
  result.complete&&=result.visitedCells.length===expected.length;
  result.ok=result.complete&&result.failures.length===0;
  result.summary={expected:expected.length,visited:result.visitedCells.length,empty:result.emptyCells.length,planned:result.cells.length,
   goldenViews:result.golden.length,failures:result.failures.length};
  return result;
 }
}

if(!isMainThread&&workerData?.streetBudgetJob){
 const job=workerData.streetBudgetJob,S=worldSource();
 const report=await checkStreetBudget({...job,cells:null,source:{...S,expectedCells:job.cells,goldenScenes:[]},
  onCell:row=>process.stderr.write(JSON.stringify({worker:true,...row})+'\n')});
 parentPort.postMessage(report);
}else if(isMainThread&&process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 try{
  const args=process.argv.slice(2);let profiles=PROFILES,json=false,source=null;
  for(let i=0;i<args.length;i++){
   if(args[i]==='--json')json=true;
   else if(args[i]==='--profile'){const value=args[++i];profiles=value==='all'?PROFILES:value?.split(',');if(!profiles)throw Error('Missing profile');}
   else if(args[i]==='--fixture'){
    const fixture=JSON.parse(fs.readFileSync(args[++i],'utf8'));
    source={expectedCells:fixture.expectedCells,goldenScenes:[],planForCell:(id,p)=>fixture.plans[id]?.[p],
     worldSample:(id,p)=>fixture.samples?.[id]?.[p]};
   }
   else throw Error('Unknown option '+args[i]);
  }
  const report=await checkStreetBudget({profiles,source,onCell:row=>{if(row.visited%10===0)process.stderr.write(JSON.stringify(row)+'\n');}});
  process.stdout.write(JSON.stringify(json?report:{...report.summary,ok:report.ok,complete:report.complete,failures:report.failures},null,json?0:2)+'\n');
  process.exitCode=report.ok?0:1;
 }catch(error){process.stdout.write(JSON.stringify({schema:'hp.street.budget/1',ok:false,complete:false,error:error.message})+'\n');process.exitCode=1;}
}
