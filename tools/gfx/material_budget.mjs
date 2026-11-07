/** Fixed XB3 pools: actual core kit use by default, with the original family bound opt-in. */
import fs from 'node:fs/promises';
import path from 'node:path';
import {gunzipSync,gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import os from 'node:os';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {BUDGET,PROFILES,SHARES,budgetFor} from '../../js/gfx/budget.js';
import {chainBytes,predictFormat,mipCount} from '../../js/gfx/tex_formats.js';
import {poolPlan} from '../../js/gfx/materials/tokens.js';
import {d13Views} from '../qa/gfx/perf_gate_lib.mjs';
import {stable} from './build_materials.mjs';
import {KIT_RENDER} from '../../js/gfx/kits/render_consts.js';
export const CAPS={desktop:{bptc:true,s3tc:true},phone:{astc:true,etc2:true}};
export const RESIDENCY_OPTIONS=Object.freeze({default:Object.freeze({T3:0,T2:0,T2M:0,T1:0,T0:0}),reduced:Object.freeze({T3:1,T2:1,T2M:1,T1:1,T0:0})});
const hash=b=>createHash('sha256').update(b).digest('hex');
const serial=o=>JSON.stringify(stable(o),null,2)+'\n';
const round4=n=>Math.ceil((n-1e-10)/4)*4;
// Allocation metadata is authoritative even after CPU mip buffers are freed.
export function poolTextureBytes(p,layers=p.capacity??p.layers){return chainBytes(p.w,p.h,p.levels??mipCount(p.w,p.h),p.target,layers);}
function skipFor(option,profile){const plan=RESIDENCY_OPTIONS[option];if(!plan)throw Error('Unknown residency option '+option);return plan[profile];}
function resizePool(p,skip){
 const base=p.source??{key:p.key,w:p.w,h:p.h,levels:p.levels??mipCount(p.w,p.h)},actualSkip=Math.min(skip,base.levels-1),w=Math.max(1,Math.floor(base.w/2**actualSkip)),h=Math.max(1,Math.floor(base.h/2**actualSkip));
 const result={...p,key:base.key.replace(/\d+x\d+$/,w+'x'+h),w,h,levels:base.levels-actualSkip};delete result.source;
 if(actualSkip)result.source=base;
 return result;
}
export function planResidency(pools,limit,tableRows,profile,option='default'){
 const extraMipSkip=skipFor(option,profile),selected=pools.map(p=>resizePool(p,extraMipSkip));
 if(new Set(selected.map(p=>p.key)).size!==selected.length)throw Error('Residency mip selection merges pool keys; remeasure rows');
 return {...allocateCapacities(selected,limit,tableRows),extraMipSkip};
}
function allocation(pools,headroom,tableRows){
 const rows=pools.map(p=>{
  const requested=round4(p.layers*headroom),capacity=Math.min(256,requested),textureBytes=poolTextureBytes(p,capacity),tableBytes=p.table?(capacity+(p.flatSlots??0))*tableRows*16:0,fallbackBytes=4*4*4*capacity;
  return {...p,capacity,requestedCapacity:requested,capacityLimited:p.layers>capacity,textureBytes,tableBytes,fallbackBytes,allocatedBytes:textureBytes+tableBytes+fallbackBytes};
 });return {headroom,pools:rows,allocatedBytes:rows.reduce((n,p)=>n+p.allocatedBytes,0),capacityLimited:rows.some(p=>p.capacityLimited)};
}
export function allocateCapacities(pools,limit,tableRows=8){
 if(!Number.isFinite(limit)||limit<0||pools.some(p=>!Number.isInteger(p.layers)||p.layers<1))throw Error('Invalid residency input');
 const candidates=new Set([1,1.25]);for(const p of pools)for(let n=round4(p.layers);n<=p.layers*1.25;n+=4)candidates.add(Math.max(1,Math.min(1.25,n/p.layers)));
 let result;for(const h of [...candidates].sort((a,b)=>b-a)){const a=allocation(pools,h,tableRows);if(a.allocatedBytes<=limit&&!a.capacityLimited){result=a;break;}}
 result??=allocation(pools,1,tableRows);return {...result,limit,fits:result.allocatedBytes<=limit&&!result.capacityLimited,overBytes:Math.max(0,result.allocatedBytes-limit)};
}
export function selectRows(catalog,families,profile){
 const familySet=new Set(families),aliases=new Set(families.flatMap(f=>catalog.familyClasses[f]??[])),targets=[...aliases].map(c=>catalog.classMap.xd2[c]).filter(Boolean);
 // Union of all XD5 §5 street classes: conservative even at sparse views.
 const ground=r=>r.pkg==='XD5'&&/^(road_asphalt_|paver_square_40_pattern_|paver_hex_grey_|paver_granite_slab_|paver_interlock_zigzag_|road_setts_granite_|kerb_|insert_)/.test(r.id);
 const materials=catalog.materials.filter(r=>{
  if(ground(r))return true;if(profile==='T0')return false;
  if(r.pkg!=='XD5')return familySet.size>0&&(r.family==='shared'||familySet.has(r.family));
  if(r.strips)return r.xd2Families?.some(f=>familySet.has(f));
  return targets.some(t=>r.tok===t.tok||catalog.classMap.xd5[r.class]?.tok===t.tok||t.renderClass==='cut'&&r.renderClass==='cut');
 });
 const decals=catalog.decals.filter(r=>{
  if(r.kind==='mask')return true;if(profile==='T0')return false;
  if(r.kind==='poster')return profile!=='T1';
  if(r.pkg==='XD5')return r.kind==='rgba'&&!r.use?.startsWith('ground');
  return familySet.has(r.family)||familySet.size>0&&r.family==='shared';
 });
 return [...materials,...decals].sort((a,b)=>a.uid.localeCompare(b.uid));
}
/** Ground and masks are the unchanged T0 selection; only facade decals retain the
 * family reserve. All other rows must be named by an actual kit chunk. */
export function selectUsedRows(catalog,{near=[],far=[],families=[]},profile){
 const rows=new Map([...catalog.materials,...catalog.decals].map(r=>[r.uid,r])),decals=new Set(catalog.decals.map(r=>r.uid));
 const selected=new Set(selectRows(catalog,[],'T0').map(r=>r.uid));
 for(const r of selectRows(catalog,families,profile))if(decals.has(r.uid))selected.add(r.uid);
 for(const uid of [...(profile==='T0'?[]:near),...far]){
  const r=rows.get(uid);if(!r)throw Error('XB3R unknown kit uid '+uid);
  if(profile!=='T0'||!decals.has(uid)||r.kind==='mask')selected.add(uid);
 }
 return [...selected].map(uid=>rows.get(uid)).sort((a,b)=>a.uid.localeCompare(b.uid));
}
export function selectResidencyRows(catalog,selection,input,profile){
 if(selection==='family')return selectRows(catalog,input.families,profile);
 if(selection==='used')return selectUsedRows(catalog,input,profile);
 throw Error('Unknown residency selection '+selection);
}
export const KIT_HYSTERESIS=.08; // XB2c provisional; render_consts has no kit LOD hysteresis yet.
const cellKey=(x,z)=>x+','+z;
const unique=values=>[...new Set(values)].sort();
function distanceToCell(x,z,tx,tz,cellM){
 return Math.hypot(Math.max(tx*cellM-x,0,x-(tx+1)*cellM),Math.max(tz*cellM-z,0,z-(tz+1)*cellM));
}
/** Closed rectangles meeting the disc, then the Chebyshev one-cell ring.
 * The alternative reading expands the disc itself by cellM. Both fit cellBlocks. */
export function residentCells(x,z,radius,{cellM=KIT_RENDER.cellM,hysteresis=KIT_HYSTERESIS,reading='ring'}={}){
 if(radius==null)return [];
 if(!['ring','expanded_disc'].includes(reading))throw Error('Unknown cell residence reading '+reading);
 const r=radius*(1+hysteresis)+(reading==='expanded_disc'?cellM:0),cells=new Map();
 for(let tx=Math.floor((x-r)/cellM)-1;tx<=Math.floor((x+r)/cellM)+1;tx++)for(let tz=Math.floor((z-r)/cellM)-1;tz<=Math.floor((z+r)/cellM)+1;tz++){
  if(distanceToCell(x,z,tx,tz,cellM)>r)continue;
  const ring=reading==='ring'?1:0;
  for(let dx=-ring;dx<=ring;dx++)for(let dz=-ring;dz<=ring;dz++)cells.set(cellKey(tx+dx,tz+dz),[tx+dx,tz+dz]);
 }
 return [...cells.values()].sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
}
function useCells(buildings){
 const cells=new Map();
 for(const b of buildings){const key=b.cell.join(',');let c=cells.get(key);if(!c){c={cell:b.cell,buildings:0,near:new Set(),families:new Set()};cells.set(key,c);}
  c.buildings++;c.families.add(b.family);for(const uid of b.near)c.near.add(uid);
 }
 return cells;
}
function unionCells(cells,coords){
 const near=new Set(),families=new Set();let buildings=0;
 for(const [x,z]of coords){const c=cells.get(cellKey(x,z));if(!c)continue;buildings+=c.buildings;for(const uid of c.near)near.add(uid);for(const f of c.families)families.add(f);}
 return {near:unique(near),families:unique(families),buildings};
}
/** Every nonempty 4x4 block, plus one empty block to cover positions outside core.
 * If r < cellM/2, p lies within cellM/2 of its nearest corner on each axis.
 * The small disc therefore meets only that corner's adjacent 2x2 cells; its ring
 * fits the 4x4 block. The expanded disc has r+cellM < 1.5*cellM, also inside it. */
export function cellBlocks(buildings,{cellM=KIT_RENDER.cellM}={}){
 const cells=useCells(buildings),corners=new Map();let maxX=0,maxZ=0;
 for(const {cell:[tx,tz]}of cells.values()){
  maxX=Math.max(maxX,tx);maxZ=Math.max(maxZ,tz);
  for(let i=tx-1;i<=tx+2;i++)for(let j=tz-1;j<=tz+2;j++)corners.set(cellKey(i,j),[i,j]);
 }
 corners.set(cellKey(maxX+3,maxZ+3),[maxX+3,maxZ+3]);
 return [...corners.values()].sort((a,b)=>a[0]-b[0]||a[1]-b[1]).map(([i,j])=>{
  const coords=[];for(let tx=i-2;tx<=i+1;tx++)for(let tz=j-2;tz<=j+1;tz++)coords.push([tx,tz]);
  return {id:'block:'+i+','+j,x:i*cellM,z:j*cellM,...unionCells(cells,coords)};
 });
}
export function countPools(rows,profile,caps,catalog,extraMipSkip=0){
 const map=new Map(),programs=new Map();
 function add(key,plan,target,table,flatSlots=0,source){const p=map.get(key)??{key,layers:0,w:plan.w,h:plan.h,levels:plan.levels,target,table,flatSlots,...(source?{source}:{})};p.layers++;map.set(key,p);}
 for(const row of rows){const p=poolPlan(row,profile,catalog,extraMipSkip),base=extraMipSkip?poolPlan(row,profile,catalog):null,source=key=>base?{key,w:base.w,h:base.h,levels:base.levels}:undefined;add(p.key,p,predictFormat(p.sourceKind,caps),p.mapKind!=='mask',['albedo','albedoA'].includes(p.mapKind)?2:0,source(base?.key));
  if(p.nrao)add(p.nraoKey,p,predictFormat('nrao',caps),false,0,source(base?.nraoKey));
  if(p.mapKind!=='mask'){const kind=p.mapKind==='decal'?'decal':row.renderClass==='cut'&&!['T1','T0'].includes(profile)?'cut':'opaque',kinds=programs.get(p.key)??new Set();kinds.add(kind);programs.set(p.key,kinds);}
 }
 const pools=[...map.values()].sort((a,b)=>a.key.localeCompare(b.key));
 return {pools,usedBytes:pools.reduce((n,p)=>n+poolTextureBytes(p),0),materialInstances:[...programs.values()].reduce((n,k)=>n+k.size,0),poolPrograms:Object.fromEntries([...programs].map(([k,v])=>[k,[...v].sort()]))};
}
function fitHints(pools,limit,tableRows){
 const hypothetical=[];if(!allocateCapacities(pools,limit,tableRows).fits)for(let skip=1;skip<=5;skip++){const a=allocateCapacities(pools.map(p=>resizePool(p,skip)),limit,tableRows);hypothetical.push({extraMipSkip:skip,allocatedBytes:a.allocatedBytes,headroom:a.headroom,fits:a.fits,capacityLimited:a.capacityLimited});if(a.fits)break;}
 return hypothetical;
}
export function replanResidency(input,{option='default',tableRows=8}={}){
 const result=structuredClone(input);skipFor(option,'T0');result.residencyOption=option;
 for(const [profile,sets]of Object.entries(result.profiles))for(const entry of Object.values(sets)){
  const allocation=planResidency(entry.pools,entry.limit,tableRows,profile,option);
  if(profile==='T0')continue; // Preserve the complete default T0 plan.
  const base=entry.pools.map(p=>resizePool(p,0)),worstPools=entry.worst.pools.map(p=>resizePool(p,allocation.extraMipSkip)),programKeys=new Map(entry.pools.map(p=>[p.key,resizePool(p,allocation.extraMipSkip).key]));
  Object.assign(entry,allocation,{whatWouldFit:allocation.fits?[]:fitHints(base,entry.limit,tableRows),worst:{...entry.worst,pools:worstPools,usedBytes:worstPools.reduce((n,p)=>n+poolTextureBytes(p,p.layers),0)}});
  if(entry.worstView){const pools=entry.worstView.pools.map(p=>resizePool(p,allocation.extraMipSkip));entry.worstView={...entry.worstView,pools,usedBytes:pools.reduce((n,p)=>n+poolTextureBytes(p,p.layers),0)};}
  entry.cell.poolPrograms=Object.fromEntries(Object.entries(entry.cell.poolPrograms).map(([key,kinds])=>[programKeys.get(key)??key,kinds]));
 }
 result.pass=Object.values(result.profiles).every(p=>Object.values(p).every(c=>c.fits));return result;
}
async function buildFamilyResidency({catalogFile,typingFile,out,evidence,option='default',fromResidency}={}){
 skipFor(option,'T0');
 if(fromResidency){
  const bytes=await fs.readFile(fromResidency),input=JSON.parse(bytes);
  if(input.schema!=='hp.gfx.material-residency/1')throw Error('Invalid source residency');
  // Do not reuse measured maxima after their source files have changed.
  for(const source of input.sources){if(source.file==='XB1/types_core.json.gz')continue;const actual=hash(await fs.readFile(source.file==='content/gfx/materials.json'?catalogFile:new URL('../../'+source.file,import.meta.url)));if(actual!==source.sha256)throw Error('Residency source changed: '+source.file);}
  const catalog=JSON.parse(await fs.readFile(catalogFile)),result=replanResidency(input,{option,tableRows:catalog.render.tableRows});
  result.replannedFrom={sha256:hash(bytes),kind:'recorded_pool_maxima_and_worst_view',viewRanking:'inherited_no_xb1_typing_input'};
  await fs.mkdir(out,{recursive:true});await fs.writeFile(path.join(out,'material_residency.json'),serial(result));
  if(evidence){await fs.mkdir(evidence,{recursive:true});await fs.writeFile(path.join(evidence,'residency_replan.json'),serial({source:fromResidency,sha256:hash(bytes),option,viewRanking:result.replannedFrom.viewRanking}));}
  return result;
 }
 const catalogBytes=await fs.readFile(catalogFile),catalog=JSON.parse(catalogBytes),typingBytes=await fs.readFile(typingFile),typing=JSON.parse(gunzipSync(typingBytes));
 const {loadCore,LM}=await import('./xb1_lib/data.mjs'),core=loadCore(),types=new Map(typing.map(t=>[t.id,t])),records=core.records.map(r=>{const t=types.get(r.id);if(!t)throw Error('Missing XB1 type '+r.id);return {id:r.id,x:r.cx,z:r.cz,family:t.kit??t.family};});
 const standardFile=new URL('../qa/views_std.json',import.meta.url),stdBytes=await fs.readFile(standardFile),views=d13Views(JSON.parse(stdBytes)).map(v=>({id:v.id,x:v.X??v.x,z:v.Z??v.z}));
 const sources=[{file:'content/gfx/materials.json',sha256:hash(catalogBytes)},{file:'XB1/types_core.json.gz',sha256:hash(typingBytes)},{file:'tools/qa/views_std.json',sha256:hash(stdBytes)}];
 const goldenFile=new URL('../qa/gfx/golden_scenes.json',import.meta.url);let golden;
 try{const bytes=await fs.readFile(goldenFile),data=JSON.parse(bytes);sources.push({file:'tools/qa/gfx/golden_scenes.json',sha256:hash(bytes)});golden=data.scenes.map(s=>{const c=s.cameras?.walk??{},a=LM[c.lm??s.anchor.lm];if(!a)throw Error('Missing golden landmark '+s.id);return {id:'golden_'+s.id,x:a[0]+(c.dx??s.anchor.subjectOffset?.[0]??0),z:a[1]+(c.dz??s.anchor.subjectOffset?.[1]??0)};});}
 catch(e){if(e.code!=='ENOENT')throw e;golden=['opera','market','lechan','station','port','lake'].map(id=>({id:'golden_'+id,x:LM[id][0],z:LM[id][1]}));golden.push({id:'golden_C2',x:(LM.opera[0]+LM.station[0])/2,z:(LM.opera[1]+LM.station[1])/2});}
 views.push(...golden);if(views.some(v=>!Number.isFinite(v.x)||!Number.isFinite(v.z)))throw Error('Invalid view coordinates');
 for(const file of ['js/gfx/budget.js','tools/gfx/tex_rules.json','js/mapdata.js','js/buildings_real.js'])sources.push({file,sha256:hash(await fs.readFile(new URL('../../'+file,import.meta.url)))});
 const cells=new Map();for(const r of records){const key=Math.floor(r.x/300)+','+Math.floor(r.z/300);if(!cells.has(key))cells.set(key,new Set());cells.get(key).add(r.family);}
 const profiles={},raw={views:{},cells:{}};
 for(const profile of PROFILES){const b=budgetFor(profile),radius=b.kitLodRadiusM[0],limit=b.gfx2TexMiB*1048576,viewRows=views.map(v=>{const nearby=radius==null?[]:records.filter(r=>Math.hypot(r.x-v.x,r.z-v.z)<=radius),families=[...new Set(nearby.map(r=>r.family))].filter(f=>catalog.families.includes(f)).sort();return {...v,buildings:nearby.length,families,rows:selectResidencyRows(catalog,'family',{families},profile)};});profiles[profile]={};raw.views[profile]={};
  for(const [capName,caps]of Object.entries(CAPS)){
   const measured=viewRows.map(v=>({id:v.id,x:v.x,z:v.z,buildings:v.buildings,families:v.families,materials:v.rows.length,...countPools(v.rows,profile,caps,catalog)})),maxima=new Map();
   for(const v of measured)for(const p of v.pools){const prev=maxima.get(p.key);if(!prev||p.layers>prev.layers)maxima.set(p.key,{...p,worstCountView:v.id});}
   const poolMaxima=[...maxima.values()].sort((a,b)=>a.key.localeCompare(b.key)),allocation=planResidency(poolMaxima,limit,catalog.render.tableRows,profile,option),selected=measured.map(v=>({...v,...countPools(viewRows.find(r=>r.id===v.id).rows,profile,caps,catalog,allocation.extraMipSkip)})),worst=[...selected].sort((a,b)=>b.usedBytes-a.usedBytes||a.id.localeCompare(b.id))[0];
   const hypothetical=allocation.fits?[]:fitHints(poolMaxima,limit,catalog.render.tableRows);
   const byCell=[...cells].map(([cell,families])=>{const rows=selectRows(catalog,profile==='T0'?[]:[...families].filter(f=>catalog.families.includes(f)),profile),n=countPools(rows,profile,caps,catalog,allocation.extraMipSkip);return {cell,materialInstances:n.materialInstances,poolPrograms:n.poolPrograms};}).sort((a,b)=>b.materialInstances-a.materialInstances||a.cell.localeCompare(b.cell));
   const programCount=profile==='T0'?3:profile==='T1'?4:7,share=SHARES[profile]?.callsTotal?.kits;
   profiles[profile][capName]={caps,radiusM:radius,worst:{id:worst.id,x:worst.x,z:worst.z,buildings:worst.buildings,families:worst.families,materials:worst.materials,usedBytes:worst.usedBytes,pools:worst.pools},...allocation,whatWouldFit:hypothetical,cell:{...byCell[0],limitTotal:share==null?null:b.callsTotal*share,limitMain:share==null||b.callsMain==null?null:b.callsMain*share},programs:{count:programCount,limit:b.programsOverBase,overHalf:programCount>b.programsOverBase/2}};
   raw.views[profile][capName]=selected;raw.cells[profile]=byCell;
  }
 }
 const result={schema:'hp.gfx.material-residency/1',residencyOption:option,sources:sources.sort((a,b)=>a.file.localeCompare(b.file)),buildingCount:records.length,standardViewCount:views.length-golden.length,goldenViewCount:golden.length,views,cellCount:cells.size,groundPolicy:'union_all_xd5_street_classes',fallbackReserve:'rgba8_4x4_per_allocated_layer',capacityPolicy:'per_pool_maximum_across_all_views',profiles,pass:Object.values(profiles).every(p=>Object.values(p).every(c=>c.fits))};
 await fs.mkdir(out,{recursive:true});await fs.writeFile(path.join(out,'material_residency.json'),serial(result));
 if(evidence){await fs.mkdir(evidence,{recursive:true});await fs.writeFile(path.join(evidence,'residency_views.json.gz'),gzipSync(serial(raw)));}
 return result;
}
/** The same counting/allocation code serves real core indices and small synthetic audits. */
export function measureUsedProfile({catalog,index,profile,views,option='default',cellM=KIT_RENDER.cellM,hysteresis=KIT_HYSTERESIS}){
 const b=budgetFor(profile),radius=b.kitLodRadiusM[0],limit=b.gfx2TexMiB*1048576,cells=useCells(index.buildings);
 if(radius!=null&&radius*(1+hysteresis)>=cellM/2)throw Error('XB3R LOD0 radius exceeds half a cell');
 const blocks=cellBlocks(index.buildings,{cellM}),withRows=v=>({...v,rows:selectResidencyRows(catalog,'used',{...v,far:index.far},profile)});
 const blockRows=blocks.map(withRows),viewRows=views.map(v=>withRows({...v,...unionCells(cells,residentCells(v.x,v.z,radius,{cellM,hysteresis}))}));
 const sets={},raw={blocks:{},views:{},cells:[]},checks={};
 const describe=v=>({id:v.id,x:v.x,z:v.z,buildings:v.buildings,families:v.families,materials:v.materials,usedBytes:v.usedBytes,pools:v.pools,rowUids:v.rowUids});
 for(const [capName,caps]of Object.entries(CAPS)){
  const measure=(v,skip=0)=>({id:v.id,x:v.x,z:v.z,buildings:v.buildings,families:v.families,materials:v.rows.length,rowUids:v.rows.map(r=>r.uid),...countPools(v.rows,profile,caps,catalog,skip)});
  const measured=blockRows.map(v=>measure(v)),maxima=new Map();
  for(const v of measured)for(const p of v.pools){const prev=maxima.get(p.key);if(!prev||p.layers>prev.layers)maxima.set(p.key,{...p,worstCountView:v.id});}
  const poolMaxima=[...maxima.values()].sort((a,b)=>a.key.localeCompare(b.key)),allocation=planResidency(poolMaxima,limit,catalog.render.tableRows,profile,option);
  const selected=blockRows.map(v=>measure(v,allocation.extraMipSkip)),selectedViews=viewRows.map(v=>measure(v,allocation.extraMipSkip)),worst=rows=>[...rows].sort((a,b)=>b.usedBytes-a.usedBytes||a.id.localeCompare(b.id))[0];
  // A cell's kits do not draw the global ground, mask or far sets. Retain the
  // facade-decal reserve here when comparing its material instances with call share.
  const decalIds=new Set(catalog.decals.filter(r=>r.kind!=='mask').map(r=>r.uid)),byCell=[...cells].map(([cell,c])=>{
   const ids=new Set(profile==='T0'?[]:c.near);for(const r of selectRows(catalog,[...c.families],profile))if(decalIds.has(r.uid))ids.add(r.uid);
   const rows=[...catalog.materials,...catalog.decals].filter(r=>ids.has(r.uid)),n=countPools(rows,profile,caps,catalog,allocation.extraMipSkip);
   return {cell,materialInstances:n.materialInstances,poolPrograms:n.poolPrograms};
  }).sort((a,b)=>b.materialInstances-a.materialInstances||a.cell.localeCompare(b.cell));
  const share=SHARES[profile]?.callsTotal?.kits,programCount=profile==='T0'?3:profile==='T1'?4:7;
  sets[capName]={caps,radiusM:radius,worst:describe(worst(selected)),worstView:describe(worst(selectedViews)),...allocation,
   whatWouldFit:allocation.fits?[]:fitHints(poolMaxima,limit,catalog.render.tableRows),cell:{...byCell[0],limitTotal:share==null?null:b.callsTotal*share,limitMain:share==null||b.callsMain==null?null:b.callsMain*share},
   programs:{count:programCount,limit:b.programsOverBase,overHalf:programCount>b.programsOverBase/2}};
  const reserved=new Map(allocation.pools.map(p=>[p.key,p.capacity]));
  checks[capName]=selectedViews.map(v=>({id:v.id,pass:v.pools.every(p=>p.layers<=(reserved.get(p.key)??0)),pools:v.pools.map(p=>({key:p.key,layers:p.layers,capacity:reserved.get(p.key)??0}))}));
  if(checks[capName].some(v=>!v.pass))throw Error('XB3R view exceeds reserved cell block capacity: '+profile+'/'+capName);
  raw.blocks[capName]=selected;raw.views[capName]=selectedViews;raw.cells=byCell;
 }
 return {sets,raw,checks,blockCount:blocks.length};
}

export async function buildResidency({selection='used',...args}={}){
 if(!['used','family'].includes(selection))throw Error('Unknown residency selection '+selection);
 if(selection==='family'||args.fromResidency)return buildFamilyResidency(args);
 const {catalogFile,typingFile,out,evidence,option='default',jobs=1,indexCache,onProgress}=args;
 skipFor(option,'T0');
 const catalogBytes=await fs.readFile(catalogFile),catalog=JSON.parse(catalogBytes),typingBytes=await fs.readFile(typingFile),typing=JSON.parse(gunzipSync(typingBytes));
 const {loadCore,LM}=await import('./xb1_lib/data.mjs'),core=loadCore(),types=new Map(typing.map(t=>[t.id,t]));
 for(const r of core.records)if(!types.has(r.id))throw Error('Missing XB1 type '+r.id);
 const stdBytes=await fs.readFile(new URL('../qa/views_std.json',import.meta.url)),views=d13Views(JSON.parse(stdBytes)).map(v=>({id:v.id,x:v.X??v.x,z:v.Z??v.z}));
 const sources=[{file:'content/gfx/materials.json',sha256:hash(catalogBytes)},{file:'XB1/types_core.json.gz',sha256:hash(typingBytes)},{file:'tools/qa/views_std.json',sha256:hash(stdBytes)}];
 let golden;
 try{
  const bytes=await fs.readFile(new URL('../qa/gfx/golden_scenes.json',import.meta.url)),data=JSON.parse(bytes);sources.push({file:'tools/qa/gfx/golden_scenes.json',sha256:hash(bytes)});
  golden=data.scenes.map(s=>{const c=s.cameras?.walk??{},a=LM[c.lm??s.anchor.lm];if(!a)throw Error('Missing golden landmark '+s.id);return {id:'golden_'+s.id,x:a[0]+(c.dx??s.anchor.subjectOffset?.[0]??0),z:a[1]+(c.dz??s.anchor.subjectOffset?.[1]??0)};});
 }catch(e){if(e.code!=='ENOENT')throw e;golden=['opera','market','lechan','station','port','lake'].map(id=>({id:'golden_'+id,x:LM[id][0],z:LM[id][1]}));golden.push({id:'golden_C2',x:(LM.opera[0]+LM.station[0])/2,z:(LM.opera[1]+LM.station[1])/2});}
 views.push(...golden);if(views.some(v=>!Number.isFinite(v.x)||!Number.isFinite(v.z)))throw Error('Invalid view coordinates');
 const {kitUseIndex}=await import('./kit_use.mjs'),index=await kitUseIndex({catalog,catalogFile,jobs,indexCache,onProgress});
 for(const b of index.profiles.T3.buildings){const t=types.get(b.id);if(!t||(t.kit??t.family)!==b.family)throw Error('XB3R plan/typing mismatch '+b.id);}
 for(const s of index.sources)if(!sources.some(r=>r.file===s.file))sources.push(s);
 const profiles={},raw={views:{},cells:{},blocks:{}},checks={};let blockCount;
 for(const profile of PROFILES){
  const m=measureUsedProfile({catalog,index:index.profiles[profile],profile,views,option});profiles[profile]=m.sets;blockCount=m.blockCount;
  raw.views[profile]=m.raw.views;raw.cells[profile]=m.raw.cells;raw.blocks[profile]=m.raw.blocks;checks[profile]=m.checks;
 }
 const cells=new Set(core.records.map(r=>cellKey(Math.floor(r.cx/KIT_RENDER.cellM),Math.floor(r.cz/KIT_RENDER.cellM))));
 const result={schema:'hp.gfx.material-residency/1',selection:'used',residencyOption:option,
  selectionModel:{lod0:'cell_block_4x4',cellM:KIT_RENDER.cellM,hysteresis:KIT_HYSTERESIS,states:index.profiles.T3.states,buildOptions:'default',far:'core_union_lod1_lod2',decals:'xb3_family_reserve',ground:'union_all_xd5_street_classes',masks:'all'},
  sources:sources.sort((a,b)=>a.file.localeCompare(b.file)),buildingCount:core.records.length,standardViewCount:views.length-golden.length,goldenViewCount:golden.length,views,cellCount:cells.size,blockCount,
  groundPolicy:'union_all_xd5_street_classes',fallbackReserve:'rgba8_4x4_per_allocated_layer',capacityPolicy:'per_pool_maximum_across_all_cell_blocks',profiles,
  pass:Object.values(profiles).every(p=>Object.values(p).every(c=>c.fits))};
 await fs.mkdir(out,{recursive:true});await fs.writeFile(path.join(out,'material_residency.json'),serial(result));
 if(evidence){await fs.mkdir(evidence,{recursive:true});await fs.writeFile(path.join(evidence,'residency_views.json.gz'),gzipSync(serial(raw)));await fs.writeFile(path.join(evidence,'views_vs_capacity.json'),serial(checks));}
 return result;
}

/** Byte comparison tolerates only the cross-platform gzip-container source SHA. */
export function compareResidencyBytes(recorded,generated){
 if(Buffer.compare(Buffer.from(recorded),Buffer.from(generated))===0)return {equal:true,typingOnly:false,changes:[]};
 const before=JSON.parse(recorded),after=JSON.parse(generated),typingFile='XB1/types_core.json.gz',a=before.sources.find(s=>s.file===typingFile),b=after.sources.find(s=>s.file===typingFile);
 const typingHashes=a&&b?{recorded:a.sha256,generated:b.sha256}:null;
 if(a&&b){a.sha256=b.sha256;if(serial(before)===String(generated)&&serial(JSON.parse(recorded))===String(recorded))return {equal:true,typingOnly:true,typingHashes,changes:[]};}
 const changes=[];
 for(const [profile,sets]of Object.entries(after.profiles))for(const [caps,s]of Object.entries(sets)){
  const old=before.profiles[profile]?.[caps],keys=new Set([...(old?.pools??[]).map(p=>p.key),...s.pools.map(p=>p.key)]);
  const changedPools=[...keys].sort().filter(k=>serial(old?.pools.find(p=>p.key===k)??null)!==serial(s.pools.find(p=>p.key===k)??null));
  changes.push({profile,caps,allocatedBytes:(old?.allocatedBytes??'?')+' -> '+s.allocatedBytes,fits:(old?.fits??'?')+' -> '+s.fits,changedPools:changedPools.join(', ')||'(none; metadata/source changed)'});
 }
 return {equal:false,typingOnly:false,typingHashes,changes};
}
export async function checkResidency({recordedFile='content/gfx/material_residency.json',catalogFile='content/gfx/materials.json',typingFile,jobs=1,indexCache,log=console.log}={}){
 const recorded=await fs.readFile(recordedFile),input=JSON.parse(recorded),tmp=await fs.mkdtemp(path.join(os.tmpdir(),'xb3r-check-'));
 try{
  if(!typingFile){
   const typingOut=path.join(tmp,'typing');await promisify(execFile)(process.execPath,[fileURLToPath(new URL('./type_buildings.mjs',import.meta.url)),'--core','--out',typingOut]);
   typingFile=path.join(typingOut,'types_core.json.gz');
  }
  await buildResidency({catalogFile,typingFile,out:tmp,option:input.residencyOption??'default',selection:input.selection??'family',jobs,indexCache,onProgress:r=>log(JSON.stringify(r))});
  const result=compareResidencyBytes(recorded,await fs.readFile(path.join(tmp,'material_residency.json')));
  if(result.typingOnly)log('NOTE: XB1/types_core.json.gz source SHA only: '+result.typingHashes.recorded+' -> '+result.typingHashes.generated);
  if(result.equal)log('XB3 residency is current');
  else{log('XB3 residency is stale\nprofile/caps | allocatedBytes | fits | changed pools');for(const r of result.changes)log(r.profile+'/'+r.caps+' | '+r.allocatedBytes+' | '+r.fits+' | '+r.changedPools);}
  return result;
 }finally{await fs.rm(tmp,{recursive:true,force:true});}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2),value=(k,d)=>args.includes(k)?args[args.indexOf(k)+1]:d;
 if(args.includes('--check')){
  const result=await checkResidency({catalogFile:value('--catalog','content/gfx/materials.json'),typingFile:value('--types'),jobs:Number(value('--jobs',1)),indexCache:value('--index-cache')});process.exitCode=result.equal?0:1;
 }else{
 const r=await buildResidency({catalogFile:value('--catalog','content/gfx/materials.json'),typingFile:value('--types','/work/evidence/xb3/typing/types_core.json.gz'),out:value('--out','content/gfx'),evidence:value('--evidence','/work/evidence/xb3'),option:value('--residency','default'),selection:value('--selection','used'),jobs:Number(value('--jobs',1)),indexCache:value('--index-cache'),onProgress:row=>console.log(JSON.stringify(row)),fromResidency:value('--from-residency')});
 console.log(JSON.stringify({option:r.residencyOption,pass:r.pass,buildings:r.buildingCount,views:r.views.length,profiles:Object.fromEntries(Object.entries(r.profiles).map(([p,sets])=>[p,Object.fromEntries(Object.entries(sets).map(([name,s])=>[name,{caps:s.caps,poolCaps:Object.fromEntries(s.pools.map(p=>[p.key,p.capacity])),extraMipSkip:s.extraMipSkip??0,allocatedBytes:s.allocatedBytes,limit:s.limit,headroom:s.headroom,fits:s.fits,overBytes:s.overBytes,capacityLimited:s.capacityLimited,worst:s.worst.id,materialInstances:s.cell.materialInstances}]))]))},null,2));if(!r.pass)process.exitCode=2;
 }
}
