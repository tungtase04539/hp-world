// Deterministic Node topology admission. Raster/whole-pipeline GPU rows have
// explicit applicability; unknown topology and omitted cost rows fail closed.
import fs from 'node:fs';
import {registerHooks} from 'node:module';
import {pathToFileURL} from 'node:url';
import {setImmediate as yieldTurn} from 'node:timers/promises';
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads';

const root=new URL('../../',import.meta.url);
registerHooks({resolve(spec,context,next){
 if(spec==='three')return {url:new URL('lib/three.module.js',root).href,shortCircuit:true};
 if(spec.startsWith('three/addons/'))return {url:new URL('lib/jsm/'+spec.slice(13),root).href,shortCircuit:true};
 const resolved=next(spec,context);
 if(resolved.url.endsWith('/js/device.js'))return {url:'data:text/javascript,export const TIER=3,LITE=false,HAS_TOUCH=false,IS_MOBILE=false,IS_IOS=false,GPU_NAME="node-topology",GFX={},GRAPHICS={data:false};',shortCircuit:true};
 return resolved;
},load(url,context,next){
 // Read-only instrumentation of the actual legacy planner and private bike
 // topology. Do not copy/fork these algorithms or initialize a GPU renderer.
 if(url.endsWith('/js/props.js?streetBudgetInput')){
  const source=fs.readFileSync(new URL(url),'utf8'),anchor='  const tPoles = performance.now();';
  if(source.split(anchor).length!==2)throw Error('Legacy capture boundary changed');
  return {format:'module',shortCircuit:true,source:source.replace(anchor,'  return { SL, poleI, poleLampI, trafoI, spans, glassI };\n'+anchor)};
 }
 if(url.endsWith('/js/gfx/street/parked_render.js?streetBudgetTopology'))return {format:'module',shortCircuit:true,
  source:fs.readFileSync(new URL(url),'utf8')+'\nexport {realized,activeTris,lodPolicy,atlasLayout};\n'};
 return next(url,context);
}});
const [{prepareStreetInput},{placeStreet},{finishStreetDecalPlan},{dressingCosts,DRESSING_LIMITS,validateDressingCaps},
 {dressingItems,buildDressingGeometry,dressingMatrix,dressingCamera,dressingLod},{STREET_RULES,STREET_SIGN_SYSTEM,STREET_KIT},{budgetFor,evaluate,PROFILES},{WORLD_BOUNDS},{rbData,rbGrid},{loadPlanTable},core]=await Promise.all([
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

const zero=()=>({calls:0,triangles:0,submittedTriangles:0,shadowCalls:0,shadowTriangles:0,shadowSubmittedTriangles:0,visible:0});
const bikeTopology=new Map(),bikeSources=new Map(),bikeMeasurements={};
let bikeAPI;
function signPages(plan){
 const profile=plan.profile,A=STREET_SIGN_SYSTEM.lettering.atlas,[long,short]=A.band_px[profile];
 const size=['T0','T1'].includes(profile)?512:A.page_px,unit=profile==='T0'?short:short/2,grid=size/unit,pages=[],entries=new Map();
 for(const sign of [...plan.signs].sort((a,b)=>a.id<b.id?-1:1))for(const kind of profile==='T0'?['card']:['near','card']){
  const scale=kind==='card'&&profile!=='T0'?.5:1;
  const dims=sign.frame==='blade'?[short,long]:sign.frame==='standee'?[long/2,long]:sign.frame==='cube'?[long/2,long/2]:[long,short];
  const [w,h]=dims.map(n=>n*scale/unit);let page=-1;
  for(let i=0;page<0;i++){
   pages[i]??=new Uint8Array(grid*grid);
   for(let y=0;y<=grid-h&&page<0;y++)for(let x=0;x<=grid-w;x++){
    let free=true;for(let yy=y;free&&yy<y+h;yy++)for(let xx=x;xx<x+w;xx++)if(pages[i][yy*grid+xx]){free=false;break;}
    if(!free)continue;
    for(let yy=y;yy<y+h;yy++)for(let xx=x;xx<x+w;xx++)pages[i][yy*grid+xx]=1;
    page=i;break;
   }
  }
  entries.set(sign.id+'|'+kind,page);
 }
 return {entries,pages:pages.length,textureBytes:pages.length*size*size*4};
}
/** Exact submitted topology: cull's kit model plus the executing parked
 * geometry functions, fixed sign quads/atlas slots and ground-decal quads.
 * No fonts, pixels or mocked GPU readiness are needed to count triangles. */
export async function nodeDressingCosts(plan,view){
 const {streetVisualParts,combineStreetStats}=await import('../../js/gfx/street/index.js');
 const parts=[];for(const part of streetVisualParts(plan))parts.push(await costDressingPart(part,view));
 const cost=combineStreetStats(plan,parts,view),second=parts[1];cost.model=parts[0].model;
 cost.model.signPages+=second.model.signPages;cost.model.signTextureBytes+=second.model.signTextureBytes;
 cost.model.decals.planned+=second.model.decals.planned;cost.model.decals.policyDisabled+=second.model.decals.policyDisabled;
 cost.model.owners='static + timed, same partition as index.js';
 return dressingCosts(plan,{...view,costModel:{measure:()=>cost}});
}
async function costDressingPart(plan,view){
 validateDressingCaps(plan);
 const kit={...plan,signs:[],bikes:[],bikeRows:[],decals:[],bikeLods:{near:[],mid:[]}};
 const cost=dressingCosts(kit,view),profile=plan.profile,camera=dressingCamera(view.camera,view),p=camera.position;
 const cells=new Map(cost.cells.map(c=>[c.cell,c])),groups=new Map();
 const add=(key,cell,pass,submitted,active=submitted,n=1)=>{
  let g=groups.get(key);if(!g){g={...zero(),cell,pass};groups.set(key,g);}
  g.triangles+=active;g.submittedTriangles+=submitted;g.visible+=n;
 };
 const atlas=signPages(plan);
 const actualFaces=new Set(plan.facades.filter(r=>r.renderRole==='sign-face').map(r=>r.id));
 for(const sign of plan.signs){
  const [w,h]=sign.size,{x,y,z}=sign.pose;
  const {Box3,Vector3}=await import('three');
  const yaw=sign.pose.yaw+(sign.blade&&!actualFaces.has(sign.id)?Math.PI/2:0),c=Math.cos(yaw),s=Math.sin(yaw);
  const bounds=new Box3().setFromPoints([[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]].map(([dx,dy])=>new Vector3(x+c*dx+s*.002,y+dy,z-s*dx+c*.002)));
  const lod=dressingLod({bounds},camera,profile);if(lod<0)continue;
  const kind=lod===0&&!['T0','T1'].includes(profile)?'near':'card';
  cost.visible[sign.id]=kind;
  add('sign|'+atlas.entries.get(sign.id+'|'+kind),sign.cell,3,2);
 }
 if(plan.bikes.length){
  bikeAPI??=await import('../../js/gfx/street/parked_render.js?streetBudgetTopology');
  const policy=bikeAPI.lodPolicy(profile),near=new Set(plan.bikeLods.near),distance=new Map(plan.bikes.map(b=>[b.id,Math.hypot(b.pose.x-p.x,b.pose.z-p.z)]));
  const far=new Set();
  for(const row of plan.bikeRows)if(policy.cards&&row.members.every(id=>distance.get(id)>policy.far&&distance.get(id)<=policy.cull)){
   far.add(row.id);add('bike|'+row.cell+'|1',row.cell,6,2,2,row.members.length);
  }
  for(const b of plan.bikes){
   const d=distance.get(b.id);if(d>policy.cull||far.has(b.rowId))continue;
   const lod=policy.near>0&&near.has(b.id)&&d<=policy.near?0:1,key=JSON.stringify([b.type,lod,b.extras]);
   let topology=bikeTopology.get(key);
   if(!topology){const g=bikeAPI.realized(b,lod,bikeSources,bikeMeasurements);try{topology={submitted:g.index.count/3,active:bikeAPI.activeTris(g)};bikeTopology.set(key,topology);}finally{g.dispose();}}
   add('bike|'+b.cell+'|'+lod,b.cell,6,topology.submitted,topology.active);
  }
 }
 const parents=new Set([...collections.filter(k=>k!=='decals').flatMap(k=>plan[k]??[]),...(plan.input?.bays??[])].map(r=>r.id));
 const decalRows=new Set(Object.values(STREET_RULES.ground_uses).flatMap(v=>Object.keys(v.decals??{})).concat(['xd3_d_pole_base','xd3_d_quan_spill','xd3_d_wet_wash','xd3_d_market_litter','xd3_d_oil_drips']));
 let disabled=0;
 for(const d of plan.decals){
  if(!parents.has(d.parentId))throw Error('Orphan decal '+d.id);
  if(!decalRows.has(d.materialRow))throw Error('Unknown decal art topology '+d.materialRow);
  if(['T0','T1'].includes(profile)){disabled++;continue;}
  if(!Array.isArray(d.quad)||d.quad.length!==4||d.quad.flat().some(n=>!Number.isFinite(n)))throw Error('Invalid decal quad '+d.id);
  const b=d.bounds,r=STREET_RULES.caps.lod_radius_m[profile][2],dx=Math.max(b[0]-p.x,0,p.x-b[3]),dz=Math.max(b[2]-p.z,0,p.z-b[5]);
  if(!camera.isOrthographicCamera&&dx*dx+dz*dz>=r*r)continue;
  add('decal|'+d.cell,d.cell,8,2);
 }
 for(const g of groups.values()){
  g.calls=1;
  const cell=cells.get(g.cell)??{...zero(),cell:g.cell,kitCalls:0,bikeCalls:0,decalCalls:0};cells.set(g.cell,cell);
  for(const target of [cost,cost.street,cost.perPass[g.pass],cell])for(const key of costFields)target[key]=(target[key]??0)+g[key];
  for(const target of [cost.street,cost.perPass[g.pass],cell])target.visible=(target.visible??0)+g.visible;
  cell[g.pass===6?'bikeCalls':g.pass===8?'decalCalls':'kitCalls']++;
 }
 cost.cells=[...cells.values()];cost.callsTotal=cost.calls+cost.shadowCalls;cost.trianglesPipeline=cost.submittedTriangles+cost.shadowSubmittedTriangles;
 cost.model={kind:'node-topology',signPages:atlas.pages,signTextureBytes:atlas.textureBytes,decals:{planned:plan.decals.length,policyDisabled:disabled,artRaster:'not-applicable: topology only; XD3 pixels unpublished'}};
 return dressingCosts(plan,{...view,costModel:{measure:()=>cost}});
}

export async function clearanceFor(plan,input){
 const {Vector3}=await import('three'),point=new Vector3(),classes=Object.keys(STREET_KIT.material_classes);
 const result={awning:{min:null,id:null,vertices:0,limit:2.6},wire:{min:null,id:null,vertices:0,limit:2.65},crossWire:{min:null,id:null,vertices:0,limit:5.5},pole:{min:null,id:null,count:0,limit:0},offenders:[]};
 const record=(kind,value,id,limit,extra={})=>{const row=result[kind];if(row.min===null||value<row.min){row.min=value;row.id=id;row.limit=limit;}
  if(value<limit-.001)result.offenders.push({kind,id,actual:value,limit,...extra});};
 for(const rec of dressingItems(plan).filter(r=>r.row.kind==='awning')){
  const matrix=dressingMatrix(rec);
  for(const lod of [0,1,2]){const g=buildDressingGeometry(rec.row,lod,plan.profile,'opaque');
   try{const a=g.attributes.position,m=g.attributes.aMat;for(let i=0;i<a.count;i++)if(['fabric','tarp','umbrella','translucent','metal_rust'].includes(classes[m.getX(i)])){
    point.fromBufferAttribute(a,i).applyMatrix4(matrix);result.awning.vertices++;
    record('awning',point.y-input.groundY(point.x,point.z),rec.row.id,2.6,{lod});
   }}finally{g.dispose();}
  }
 }
 for(const wire of plan.wires)for(let i=0;i<wire.pts.length;i+=3){
  const [x,y,z]=wire.pts.slice(i,i+3),kind=wire.cross?'crossWire':'wire',limit=wire.cross?(input.onCarriage(x,z)?6:5.5):2.65;
  result[kind].vertices++;record(kind,y-input.groundY(x,z),wire.id,limit);
 }
 for(const pole of plan.items.filter(r=>r.kind==='pole')){result.pole.count++;record('pole',pole.y-input.groundY(pole.x,pole.z),pole.id,0);}
 // Retain one row per offending object/LOD; never hide which cell fails.
 result.offenders=[...new Map(result.offenders.map(r=>[r.kind+'|'+r.id+'|'+r.lod,r])).values()];
 for(const key of ['awning','wire','crossWire','pole'])if(result[key].min===null)Object.assign(result[key],{applicable:false,reason:'no retained '+key+' in this cell/profile'});
 return result;
}

export async function worldSource(){
 const D=rbData(),grid=rbGrid(),table=loadPlanTable(core.default);
 const [terrain,{ROADS_DT},{initClearance},{buildProps},{adaptInput}]=await Promise.all([
  import('../../js/terrain.js'),import('../../js/mapdata.js'),import('../../js/clearance.js'),
  import('../../js/props.js?streetBudgetInput'),import('../../js/gfx/street/index.js')]);
 initClearance({ROADS_DT,groundHeight:terrain.groundHeightNoDeck,LAND_H:2,isWater:terrain.isWater});
 const colliders=[],ctx={...terrain,ROADS_DT,LAND_H:2,scene:{add(){}},footprints:{D,grid},planTable:table,
  colliders,addCollider(x,z,r){colliders.push({x,z,r});}};
 const legacy=buildProps(ctx),adapted=adaptInput({...legacy,hour:12},ctx),input=adapted.preparedStreetInput;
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
 const legacyState=placeStreet(adapted,{legacyOnly:true});
 return {kind:'real-world',input,legacyInput:adapted.legacyInput,legacyState,expectedCells:expectedCells.sort(compare),active,measure:nodeDressingCosts,
  facts:{bounds:WORLD_BOUNDS,rbBuildings:D.nB,planBuildings:table.count,compatible:table.count===D.nB,
   input:input.completeness,hour:12,poles:legacy.poleI.length,lamps:legacy.poleLampI.length,trafos:legacy.trafoI.length,spans:legacy.spans.length,
   model:'actual props placement through tPoles, RB footprints, authored market evidence, terrain/road clearance; no runtime landmark/tree colliders',
   art:'XD3 decal topology costed; unpublished pixels are not renderer readiness',missing:[]}};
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
 const local=selectCell(state,id),rows=collections.flatMap(k=>local[k]??[]),wanted=new Set(rows.flatMap(r=>[r.bayId,r.parentId]).filter(Boolean));
 const bays=state.input.bays.filter(B=>B.cell===id||wanted.has(B.id)),sideIds=new Set([...rows.map(r=>r.side),...bays.map(B=>B.side)]);
 const fronts=new Set(bays.map(B=>B.frontageId));
 const input={...state.input,sides:state.input.sides.filter(S=>sideIds.has(S.id)),bays,frontages:state.input.frontages.filter(F=>fronts.has(F.id)),
  poleI:[],poleLampI:[],trafoI:[],spans:[],treeAnchors:[]};
 const choices=Object.fromEntries(bays.map(B=>[B.id,state.choices[B.id]]));
 const ids=new Set(rows.map(r=>r.id));
 return finishStreetDecalPlan({...local,input,choices,colliders:state.colliders.filter(c=>cellOf(c)===id),
  ownership:state.ownership.filter(o=>ids.has(o.id)),stats:{...state.stats,spans:state.stats.spans.filter(s=>local.wires.some(w=>w.span===s.id))}},profile);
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
  const started=performance.now(),S=source??await worldSource(),requested=profiles==='all'?PROFILES:typeof profiles==='string'?[profiles]:[...profiles];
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
     const worker=new Worker(new URL(import.meta.url),{workerData:{streetBudgetJob:{cells:owned,profiles:requested,maxPlanningMs}},resourceLimits:{maxOldGenerationSizeMb:1200}});
     let received=false;
     worker.once('message',part=>{received=true;resolve(part);});
     worker.once('error',error=>resolve({workerError:error.message,owned}));
     worker.once('exit',code=>{if(!received)resolve({workerError:'worker exited without a result ('+code+')',owned});});
    });
   }));
   for(const part of parts){
    if(part.workerError){for(const id of part.owned)issue(id,'all','cell.plan',null,null,part.workerError);continue;}
    result.cells.push(...part.cells);result.visitedCells.push(...part.visitedCells);
    for(const failure of part.failures)if(failure.cell!=='*'){result.failures.push(failure);result.complete=false;}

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
    if(!S.planForCell)state=placeStreet({preparedStreetInput:S.input,legacyInput:S.legacyInput??S.input},{cells:[id],stateOnly:true,legacyState:S.legacyState});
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
     if(S.kind==='real-world'){
      entry.world={applicable:false,reason:'Node per-cell topology; correlated full-pipeline camera/GPU samples belong to XB5b golden matrix'};
      entry.clearance=await clearanceFor(plan,S.input);
      for(const fail of entry.clearance.offenders)issue(id,profile,'clearance.'+fail.kind,fail.actual,fail.limit,'transformed clearance',[fail.id]);
     }else{
      const sample=await S.worldSample?.(id,profile,view),world=sample?evaluate(profile,sample):null;
      if(!Number.isSafeInteger(sample?.n)||sample.n<1)issue(id,profile,'world.samples',sample?.n,null,'missing positive sample count');
      for(const row of ['callsTotal',...(budgetFor(profile).callsMain===null?[]:['callsMain']),'trisTotal','gfx2TexMiB','programsOverBase']){
       const measured=world?.rows.find(r=>r.key===row),r={cell:id,profile,row:'world.'+row,actual:measured?.value??null,limit:budgetFor(profile)[row],worstIDs:[]};gate(r);entry.rows.push(r);
      }
     }
     // Cell costs are local submissions, not an aggregate of all neighbouring
     // visible cells. Until an actual full-view model is supplied, fail closed.

     plan=null;
    }
   }catch(error){issue(id,'all','cell.plan',null,null,error.message);}
   state=null;onCell?.({cell:id,visited:result.visitedCells.length,total:chosen.length,failures:result.failures.length});await yieldTurn();
  }
  const goldenScenes=source?.goldenScenes??golden.scenes;
  for(const profile of requested)for(const scene of goldenScenes)for(const condition of ['main','variant'])for(const camera of ['walk','bike','high']){
   const row={id:scene.id+'/'+condition+'/'+camera,profile,actual:null,limit:DRESSING_LIMITS[profile],complete:false};
   result.golden.push({...row,applicable:false,reason:'Node topology gate; correlated full-view GPU/raster measurement belongs to XB5b golden matrix'});
  }
  result.complete&&=result.visitedCells.length===expected.length;
  result.ok=result.complete&&result.failures.length===0;
  result.summary={expected:expected.length,visited:result.visitedCells.length,empty:result.emptyCells.length,planned:result.cells.length,
   goldenViews:result.golden.length,missingCostRows:chosen.filter(id=>!S.active||S.active.has(id)).length*requested.length-result.cells.filter(c=>c.costs).length,failures:result.failures.length,elapsedMs:performance.now()-started};
  return result;
 }
}

if(!isMainThread&&workerData?.streetBudgetJob){
 const job=workerData.streetBudgetJob,S=await worldSource();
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
