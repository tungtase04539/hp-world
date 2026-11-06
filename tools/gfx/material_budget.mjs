/** Worst-case *allocated* array storage. Importing this file does not type the city. */
import fs from 'node:fs/promises';import path from 'node:path';import {createHash} from 'node:crypto';import {gunzipSync} from 'node:zlib';import {fileURLToPath,pathToFileURL} from 'node:url';import {spawnSync} from 'node:child_process';
import {BUDGET,SHARES,budgetFor} from '../../js/gfx/budget.js';
import {predictFormat,pickVariant,chainBytes} from '../../js/gfx/tex_formats.js';
import {d13Views} from '../qa/gfx/perf_gate_lib.mjs';
import {stable} from './build_materials.mjs';
export const CAPS=Object.freeze({desktop:{bptc:true,s3tc:true},phone:{astc:true,etc2:true}});
export function sizePools(demand,{budgetBytes,headroom=1.25,flatSlots=51}={}){
 if(demand.some(p=>p.layers>256))throw Error('Pool demand exceeds guaranteed 256 layers: '+demand.filter(p=>p.layers>256).map(p=>p.key).join(','));
 function size(h){const pools=demand.map(p=>{const capacity=Math.min(256,Math.max(4,Math.ceil(p.layers*h/4)*4)),textureBytes=chainBytes(p.w,p.h,p.levels,p.target,capacity),fallbackBytes=4*4*4*capacity,tableBytes=p.table?(capacity+flatSlots)*8*16:0;return {...p,capacity,textureBytes,fallbackBytes,tableBytes,allocated:Math.max(textureBytes,fallbackBytes)+tableBytes};});return {pools,bytes:pools.reduce((n,p)=>n+p.allocated,0)};}
 let h=headroom,value=size(h);if(value.bytes>budgetBytes){const base=size(1);if(base.bytes>budgetBytes){h=1;value=base;}else{let lo=1,hi=headroom;for(let i=0;i<45;i++){const mid=(lo+hi)/2;if(size(mid).bytes<=budgetBytes)lo=mid;else hi=mid;}h=Math.floor(lo*1e6)/1e6;value=size(h);}}
 return {...value,headroom:h,budgetBytes,fits:value.bytes<=budgetBytes,overBytes:Math.max(0,value.bytes-budgetBytes)};
}
export function poolDemand(rows,profile,caps,catalog){
 const map=new Map(),policy={profiles:BUDGET,rules:catalog.render.policy};
 function add(key,kind,v,row,table){if(!map.has(key))map.set(key,{key,mapKind:kind,w:v.w,h:v.h,levels:v.levels,uids:new Set(),table,target:predictFormat(kind==='decal'?'albedoA':kind,caps)});map.get(key).uids.add(row.uid);}
 for(const row of rows){const v=pickVariant(profile,{...row,w:row.srcW,h:row.srcH},policy),kind=row.kind==='mask'?'mask':['rgba','poster'].includes(row.kind)?'decal':row.alphaMeaning!=='none'?'albedoA':'albedo';add(kind+':'+v.w+'x'+v.h,kind,v,row,!['nrao','mask'].includes(kind));if(profile!=='T0'&&!['decal','mask'].includes(kind))add('nrao:'+v.w+'x'+v.h,'nrao',v,row,false);}
 // A single numeric array must not overwrite RGB/alpha slots of the same size.
 return [...map.values()].map(p=>{const own=p.uids.size,twin=map.get('nrao:'+p.w+'x'+p.h),layers=twin&&['albedo','albedoA'].includes(p.mapKind)?twin.uids.size:own;return {...p,uids:undefined,usedLayers:own,layers};}).sort((a,b)=>a.key.localeCompare(b.key));
}
export function residentRows(catalog,families,profile,familyClasses={}){
 const present=new Set(families),classes=new Set(families.flatMap(f=>familyClasses[f]??[]));
 for(const r of catalog.materials)if(r.pkg!=='XD5'&&r.xd2Families.some(f=>present.has(f)))classes.add(r.class);
 const ground=['ground.asphalt','ground.paver','ground.kerb','ground.iron','ground.stone','ground.concrete'];
 const rows=catalog.materials.filter(r=>r.pkg==='XD5'?(ground.includes(r.class)||(profile!=='T0'&&(classes.has(r.class)||r.xd2Families.some(f=>present.has(f))))):(profile!=='T0'&&r.xd2Families.some(f=>present.has(f))));
 if(profile!=='T0')for(const r of catalog.decals){if(profile==='T1'&&(r.kind==='poster'||/^dec_poster/.test(r.id)))continue;if(r.kind==='mask'||r.pkg==='XD5'&&(r.kind==='poster'||!r.use.startsWith('ground'))||r.pkg!=='XD5'&&r.xd2Families.some(f=>present.has(f)))rows.push(r);}
 return rows.sort((a,b)=>a.uid.localeCompare(b.uid));
}
export function kitClasses(data,catalog){
 const classes=new Set();
 function include(alias){const mapped=catalog.classMap[alias];if(!mapped||mapped.renderClass==='deferred')return;for(const [cls,m]of Object.entries(catalog.classMap))if(cls.includes('.')&&m.tok===mapped.tok)classes.add(cls);}
 function walk(o){if(!o||typeof o!=='object')return;for(const [key,value]of Object.entries(o)){if(['class','cls','pbr','m','mat'].includes(key)&&typeof value==='string')include(value);if(value&&typeof value==='object')walk(value);}}
 // Dialects 1–3 and 7–9 use part.m, not a materials block. Walk their
 // actual parts as well as explicit material dictionaries in dialects 4–12.
 walk(data);return [...classes].sort();
}
export async function materialBudget({catalogFile,out,typesDir='/work/evidence/xb3/typing'}={}){
 const root=fileURLToPath(new URL('../../',import.meta.url)),catalog=JSON.parse(await fs.readFile(catalogFile,'utf8')),index=JSON.parse(await fs.readFile(path.join(root,'content/gfx/kits/index.json'),'utf8'));
 let types;try{types=JSON.parse(gunzipSync(await fs.readFile(path.join(typesDir,'types_core.json.gz'))));}catch(e){if(e.code!=='ENOENT')throw e;const run=spawnSync(process.execPath,['tools/gfx/type_buildings.mjs','--core','--out',typesDir],{cwd:root,encoding:'utf8',maxBuffer:1024*1024});await fs.mkdir(typesDir,{recursive:true});await fs.writeFile(path.join(typesDir,'typing_run.txt'),run.stdout+run.stderr);if(run.status!==0)throw Error('XB1 typing failed '+run.status);types=JSON.parse(gunzipSync(await fs.readFile(path.join(typesDir,'types_core.json.gz'))));}
 const {loadCore,LM}=await import('./xb1_lib/data.mjs'),records=loadCore().records,byId=new Map(types.map(t=>[t.id,t.family]));
 const standard=JSON.parse(await fs.readFile(path.join(root,'tools/qa/views_std.json'),'utf8')),views=d13Views(standard).map(v=>({id:v.id,x:v.X??v.x,z:v.Z??v.z}));
 let golden;try{golden=JSON.parse(await fs.readFile(path.join(root,'tools/qa/gfx/golden_scenes.json'),'utf8')).scenes.map(s=>{const a=s.anchor;let p;if(a.lm)p=LM[a.lm];else if(a.midpoint)p=a.midpoint.map(k=>LM[k]).reduce((p,v)=>[p[0]+v[0]/a.midpoint.length,p[1]+v[1]/a.midpoint.length],[0,0]);else if(a.x!=null)p=[a.x,a.z];if(!p)throw Error('Unknown golden anchor '+s.id);return {id:s.id,x:p[0],z:p[1]};});}catch(e){if(e.code!=='ENOENT')throw e;golden=[...['opera','market','lechan','station','port','lake'].map(id=>({id,x:LM[id][0],z:LM[id][1]})),{id:'C2',x:(LM.opera[0]+LM.station[0])/2,z:(LM.opera[1]+LM.station[1])/2}];}
 views.push(...golden);
 if(views.some(v=>!Number.isFinite(v.x)||!Number.isFinite(v.z)))throw Error('Non-finite view');
 const familyClasses={};
 for(const kit of index.kits){const data=JSON.parse(await fs.readFile(path.join(root,'content/gfx/kits',kit.sourceFile.split('/').pop()),'utf8'));
  familyClasses[kit.family]=kitClasses(data,catalog);
 }
 const profiles={};
 for(const profile of Object.keys(BUDGET)){
  const b=budgetFor(profile),radius=b.kitLodRadiusM[0],perView=[];
  for(const v of views){const families=new Set();let buildings=0;if(radius!=null)for(const r of records)if((r.cx-v.x)**2+(r.cz-v.z)**2<=radius**2){const f=byId.get(r.id);if(!f)throw Error('Untyped core building '+r.id);families.add(f);buildings++;}const rows=residentRows(catalog,[...families],profile,familyClasses);perView.push({view:v.id,buildings,families:[...families].sort(),rows});}
  profiles[profile]={};
  for(const [capName,caps]of Object.entries(CAPS)){
   const measured=perView.map(v=>{const demand=poolDemand(v.rows,profile,caps,catalog),overflow=demand.filter(p=>p.layers>256);const sized=sizePools(demand.map(p=>({...p,layers:Math.min(p.layers,256)})),{budgetBytes:b.gfx2TexMiB*1048576,flatSlots:catalog.tokens.length});if(overflow.length){sized.fits=false;sized.overflow=overflow.map(p=>({key:p.key,layers:p.layers}));}return {view:v.view,buildings:v.buildings,families:v.families,rowCount:v.rows.length,demand,...sized};});
   // Pool-wise maxima make one fixed creation safe for *every* view, even when maxima occur in different views.
   const max=new Map();for(const v of measured)for(const p of v.demand){const old=max.get(p.key);if(!old||old.layers<p.layers)max.set(p.key,{...p,capacityView:v.view});}
   for(const p of max.values())if(['albedo','albedoA'].includes(p.mapKind)){const twin=max.get('nrao:'+p.w+'x'+p.h);if(twin)p.layers=twin.layers;}
   const demand=[...max.values()].sort((a,b)=>a.key.localeCompare(b.key)),overflow=demand.filter(p=>p.layers>256),allocated=sizePools(demand.map(p=>({...p,layers:Math.min(p.layers,256)})),{budgetBytes:b.gfx2TexMiB*1048576,flatSlots:catalog.tokens.length});if(overflow.length){allocated.fits=false;allocated.overflow=overflow.map(p=>({key:p.key,layers:p.layers}));}
   const worst=measured.slice().sort((a,b)=>b.bytes-a.bytes||a.view.localeCompare(b.view))[0],minimum=sizePools(demand.map(p=>({...p,layers:Math.min(p.layers,256)})),{budgetBytes:0,flatSlots:catalog.tokens.length});
   const cutKeys=new Set(perView.flatMap(v=>v.rows.filter(r=>r.renderClass==='cut'||r.alphaMeaning==='cutout').map(r=>{const v=pickVariant(profile,{...r,w:r.srcW,h:r.srcH},{profiles:BUDGET,rules:catalog.render.policy});return (r.alphaMeaning!=='none'?'albedoA':'albedo')+':'+v.w+'x'+v.h;})));
   const colour=allocated.pools.filter(p=>['albedo','albedoA'].includes(p.mapKind)),cutPools=colour.filter(p=>cutKeys.has(p.key));
   const materialInstancesPerCell=colour.length+(['T1','T0'].includes(profile)?0:cutPools.length)+(profile==='T0'?0:allocated.pools.filter(p=>p.mapKind==='decal').length),programs=profile==='T0'?3:profile==='T1'?4:7,share=SHARES[profile]?.callsTotal.kits;
   let whatFits=null;
   if(!allocated.fits){for(let skip=1;skip<=12;skip++){const reduced=demand.map(p=>({...p,layers:Math.min(p.layers,256),w:Math.max(1,p.w>>skip),h:Math.max(1,p.h>>skip),levels:Math.max(1,p.levels-skip)})),fit=sizePools(reduced,{budgetBytes:b.gfx2TexMiB*1048576,flatSlots:catalog.tokens.length,headroom:1});if(fit.fits){whatFits={extraMipLevels:skip,bytes:fit.bytes,headroom:fit.headroom,layerOverflow:overflow.map(p=>({key:p.key,layers:p.layers})),pools:fit.pools.map(p=>({key:p.key,w:p.w,h:p.h,capacity:p.capacity,bytes:p.allocated}))};break;}}}
   profiles[profile][capName]={...allocated,worstView:worst.view,worstViewBytes:worst.bytes,worstFamilies:worst.families,worstPools:worst.pools,minimumBytes:minimum.bytes,minimumPools:minimum.pools.map(p=>({key:p.key,capacity:p.capacity,allocated:p.allocated})),whatFits,views:measured.map(v=>({view:v.view,bytes:v.bytes,rowCount:v.rowCount,buildings:v.buildings,families:v.families})),materialInstancesPerCell,kitsCallsTotal:share==null?null:share*b.callsTotal,kitsCallsMain:share==null||b.callsMain==null?null:share*b.callsMain,programs,programsOverBase:b.programsOverBase,overHalfProgramShare:programs>b.programsOverBase/2};
  }
 }
 const result={schema:'hp.gfx.material_residency/1',catalogSha256:createHash('sha256').update(await fs.readFile(catalogFile)).digest('hex'),coreBuildings:records.length,standardViews:views.length-golden.length,goldenAnchors:golden.length,paletteFamilies:catalog.paletteFamilies,familyClasses,profiles,fits:Object.values(profiles).every(p=>Object.values(p).every(p=>p.fits))};
 await fs.mkdir(path.dirname(out),{recursive:true});await fs.writeFile(out,JSON.stringify(stable(result),null,2)+'\n');return result;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){const a=process.argv.slice(2),get=(k,d)=>a.includes(k)?a[a.indexOf(k)+1]:d,r=await materialBudget({catalogFile:get('--catalog','content/gfx/materials.json'),out:get('--out','content/gfx/material_residency.json'),typesDir:get('--types-dir','/work/evidence/xb3/typing')});console.log(JSON.stringify({fits:r.fits,coreBuildings:r.coreBuildings,standardViews:r.standardViews,goldenAnchors:r.goldenAnchors,profiles:Object.fromEntries(Object.entries(r.profiles).map(([p,cs])=>[p,Object.fromEntries(Object.entries(cs).map(([c,r])=>[c,{bytes:r.bytes,headroom:r.headroom,worst:r.worstView,fits:r.fits}]))]))}));if(!r.fits)process.exitCode=2;}
