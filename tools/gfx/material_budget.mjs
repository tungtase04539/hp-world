/** Worst-case metadata residency. Uses every variant of each selected class/family. */
import fs from 'node:fs/promises';
import path from 'node:path';
import {gunzipSync,gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {BUDGET,PROFILES,SHARES,budgetFor} from '../../js/gfx/budget.js';
import {chainBytes,predictFormat} from '../../js/gfx/tex_formats.js';
import {poolPlan} from '../../js/gfx/materials/tokens.js';
import {d13Views} from '../qa/gfx/perf_gate_lib.mjs';
import {stable} from './build_materials.mjs';
export const CAPS={desktop:{bptc:true,s3tc:true},phone:{astc:true,etc2:true}};
const hash=b=>createHash('sha256').update(b).digest('hex');
const serial=o=>JSON.stringify(stable(o),null,2)+'\n';
const round4=n=>Math.ceil((n-1e-10)/4)*4;
function allocation(pools,headroom,tableRows){
 const rows=pools.map(p=>{
  const requested=round4(p.layers*headroom),capacity=Math.min(256,requested),textureBytes=chainBytes(p.w,p.h,p.levels,p.target,capacity),tableBytes=p.table?(capacity+(p.flatSlots??0))*tableRows*16:0,fallbackBytes=4*4*4*capacity;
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
export function countPools(rows,profile,caps,catalog){
 const map=new Map(),programs=new Map();
 function add(key,plan,target,table,flatSlots=0){const p=map.get(key)??{key,layers:0,w:plan.w,h:plan.h,levels:plan.levels,target,table,flatSlots};p.layers++;map.set(key,p);}
 for(const row of rows){const p=poolPlan(row,profile,catalog);add(p.key,p,predictFormat(p.sourceKind,caps),p.mapKind!=='mask',['albedo','albedoA'].includes(p.mapKind)?2:0);
  if(p.nrao)add(p.nraoKey,p,predictFormat('nrao',caps),false);
  if(p.mapKind!=='mask'){const kind=p.mapKind==='decal'?'decal':row.renderClass==='cut'&&!['T1','T0'].includes(profile)?'cut':'opaque',kinds=programs.get(p.key)??new Set();kinds.add(kind);programs.set(p.key,kinds);}
 }
 const pools=[...map.values()].sort((a,b)=>a.key.localeCompare(b.key));
 return {pools,usedBytes:pools.reduce((n,p)=>n+chainBytes(p.w,p.h,p.levels,p.target,p.layers),0),materialInstances:[...programs.values()].reduce((n,k)=>n+k.size,0),poolPrograms:Object.fromEntries([...programs].map(([k,v])=>[k,[...v].sort()]))};
}
export async function buildResidency({catalogFile,typingFile,out,evidence}={}){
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
 for(const profile of PROFILES){const b=budgetFor(profile),radius=b.kitLodRadiusM[0],limit=b.gfx2TexMiB*1048576,viewRows=views.map(v=>{const nearby=radius==null?[]:records.filter(r=>Math.hypot(r.x-v.x,r.z-v.z)<=radius),families=[...new Set(nearby.map(r=>r.family))].filter(f=>catalog.families.includes(f)).sort();return {...v,buildings:nearby.length,families,rows:selectRows(catalog,families,profile)};});profiles[profile]={};raw.views[profile]={};
  for(const [capName,caps]of Object.entries(CAPS)){
   const measured=viewRows.map(v=>({id:v.id,x:v.x,z:v.z,buildings:v.buildings,families:v.families,materials:v.rows.length,...countPools(v.rows,profile,caps,catalog)})),maxima=new Map();
   for(const v of measured)for(const p of v.pools){const prev=maxima.get(p.key);if(!prev||p.layers>prev.layers)maxima.set(p.key,{...p,worstCountView:v.id});}
   const worst=[...measured].sort((a,b)=>b.usedBytes-a.usedBytes||a.id.localeCompare(b.id))[0],allocation=allocateCapacities([...maxima.values()].sort((a,b)=>a.key.localeCompare(b.key)),limit,catalog.render.tableRows);
   const hypothetical=[];if(!allocation.fits)for(let skip=1;skip<=5;skip++){const smaller=[...maxima.values()].map(p=>({...p,w:Math.max(1,p.w>>skip),h:Math.max(1,p.h>>skip),levels:Math.max(1,p.levels-skip)})),a=allocateCapacities(smaller,limit,catalog.render.tableRows);hypothetical.push({extraMipSkip:skip,allocatedBytes:a.allocatedBytes,headroom:a.headroom,fits:a.fits,capacityLimited:a.capacityLimited});if(a.fits)break;}
   const byCell=[...cells].map(([cell,families])=>{const rows=selectRows(catalog,profile==='T0'?[]:[...families].filter(f=>catalog.families.includes(f)),profile),n=countPools(rows,profile,caps,catalog);return {cell,materialInstances:n.materialInstances,poolPrograms:n.poolPrograms};}).sort((a,b)=>b.materialInstances-a.materialInstances||a.cell.localeCompare(b.cell));
   const programCount=profile==='T0'?3:profile==='T1'?4:7,share=SHARES[profile]?.callsTotal?.kits;
   profiles[profile][capName]={caps,radiusM:radius,worst:{id:worst.id,x:worst.x,z:worst.z,buildings:worst.buildings,families:worst.families,materials:worst.materials,usedBytes:worst.usedBytes,pools:worst.pools},...allocation,whatWouldFit:hypothetical,cell:{...byCell[0],limitTotal:share==null?null:b.callsTotal*share,limitMain:share==null||b.callsMain==null?null:b.callsMain*share},programs:{count:programCount,limit:b.programsOverBase,overHalf:programCount>b.programsOverBase/2}};
   raw.views[profile][capName]=measured;raw.cells[profile]=byCell;
  }
 }
 const result={schema:'hp.gfx.material-residency/1',sources:sources.sort((a,b)=>a.file.localeCompare(b.file)),buildingCount:records.length,standardViewCount:views.length-golden.length,goldenViewCount:golden.length,views,cellCount:cells.size,groundPolicy:'union_all_xd5_street_classes',fallbackReserve:'rgba8_4x4_per_allocated_layer',capacityPolicy:'per_pool_maximum_across_all_views',profiles,pass:Object.values(profiles).every(p=>Object.values(p).every(c=>c.fits))};
 await fs.mkdir(out,{recursive:true});await fs.writeFile(path.join(out,'material_residency.json'),serial(result));
 if(evidence){await fs.mkdir(evidence,{recursive:true});await fs.writeFile(path.join(evidence,'residency_views.json.gz'),gzipSync(serial(raw)));}
 return result;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2),value=(k,d)=>args.includes(k)?args[args.indexOf(k)+1]:d;
 const r=await buildResidency({catalogFile:value('--catalog','content/gfx/materials.json'),typingFile:value('--types','/work/evidence/xb3/typing/types_core.json.gz'),out:value('--out','content/gfx'),evidence:value('--evidence','/work/evidence/xb3')});
 console.log(JSON.stringify({pass:r.pass,buildings:r.buildingCount,views:r.views.length,profiles:Object.fromEntries(Object.entries(r.profiles).map(([p,sets])=>[p,Object.fromEntries(Object.entries(sets).map(([name,s])=>[name,{allocatedBytes:s.allocatedBytes,limit:s.limit,headroom:s.headroom,overBytes:s.overBytes,capacityLimited:s.capacityLimited,worst:s.worst.id,materialInstances:s.cell.materialInstances}]))]))},null,2));if(!r.pass)process.exitCode=2;
}
