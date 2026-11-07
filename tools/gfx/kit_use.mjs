/** Offline UID inventory from the actual core kit builders; no geometry is retained. */
import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {fileURLToPath} from 'node:url';
import {PROFILES} from '../../js/gfx/budget.js';
import {KIT_RENDER} from '../../js/gfx/kits/render_consts.js';

const root=new URL('../../',import.meta.url),sha=b=>createHash('sha256').update(b).digest('hex');
const sorted=values=>[...new Set(values)].sort();

/** Only these non-XB3 addresses are owned by the kit/card consumers themselves. */
export function kitUids(chunks,catalog){
 const known=catalog instanceof Set?catalog:new Set([...catalog.materials,...catalog.decals].map(r=>r.uid)),out=new Set();
 for(const c of chunks)for(const uid of c.uids??[]){
  if(known.has(uid))out.add(uid);
  else if(!['flat:glass','flat:metal','emit'].includes(uid)&&!uid.startsWith('KITCARD/'))throw Error('XB3R unknown kit uid '+uid);
 }
 return sorted(out);
}

// Follow the builders' local module dependencies as well as the JSONs read by loadKits.
// The imported residency only assigns pool addresses: it cannot select a UID. Excluding
// that generated output avoids a circular cache/source dependency during regeneration.
async function inputSources(kits,catalogFile){
 const pending=['tools/gfx/kit_use.mjs','tools/gfx/xb1_lib/data.mjs','js/gfx/kits/plan_core_data.js','js/gfx/kits/cards_data.js',
  ...['plan','lod0','lod1','lod2','variant','grammar','shopfront'].map(n=>'js/gfx/kits/'+n+'.js'),
  'js/gfx/budget.js','tools/gfx/tex_rules.json','content/gfx/kits/index.json','content/gfx/kits/variant/paints.json',
  ...kits.index.kits.flatMap(({family})=>['content/gfx/kits/'+family+'.json','content/gfx/kits/variant/'+family+'.json']),
  ...(await fs.readdir(new URL('content/gfx/shopfront/',root))).filter(n=>n.endsWith('.json')).map(n=>'content/gfx/shopfront/'+n)];
 const files=new Map();
 while(pending.length){
  const file=pending.pop();if(files.has(file)||['content/gfx/material_residency.json','content/gfx/materials.json'].includes(file))continue;
  const url=new URL(file,root),stat=await fs.stat(url);if(!stat.isFile())continue;
  const bytes=await fs.readFile(url);files.set(file,sha(bytes));
  if(/\.(?:m?js)$/.test(file))for(const m of bytes.toString().matchAll(/(?:\bfrom\s*|\bimport\s*(?:\(\s*)?|\bnew URL\(\s*)['"](\.[^'"]+)['"]/g)){
   const dep=path.posix.normalize(path.posix.join(path.posix.dirname(file),m[1]));
   if(!dep.startsWith('../'))pending.push(dep);
  }
 }
 if(catalogFile)files.set('content/gfx/materials.json',sha(await fs.readFile(catalogFile)));
 return [...files].map(([file,sha256])=>({file,sha256})).sort((a,b)=>a.file.localeCompare(b.file));
}
function readStates(values){
 const states=new Set(['closed','open']);
 function walk(o){if(!o||typeof o!=='object')return;for(const [k,v]of Object.entries(o)){
  if(k==='state'&&typeof v==='string')states.add(v);else walk(v);
 }}
 values.forEach(walk);return sorted(states);
}

/** jobs is deliberately limited to one: full builder processes need about 2 GiB each.
 * indices is an optional plan-index sample for reproducibility audits, never a runtime cut.
 * Timings/RSS go to onProgress and are excluded from the deterministic index/cache bytes.
 */
export async function kitUseIndex({catalog,profiles=PROFILES,jobs=1,onProgress,catalogFile,indexCache,indices}={}){
 if(jobs!==1)throw Error('XB3R supports --jobs 1 only (bounded memory, no worker pool)');
 if(!catalog)throw Error('XB3R needs a material catalogue');
 profiles=PROFILES.filter(p=>profiles.includes(p));
 if(!profiles.length)throw Error('XB3R needs at least one known profile');
 const [{loadCore,loadKits},{loadPlanTable,recordFromPlan},{default:packed},{buildBuildingChunks},
  {buildLod1Chunks},{buildLod2Chunks},{default:cards},{variantOf},{layout},{shopfrontSlots,shopfrontData}]=await Promise.all([
  import('./xb1_lib/data.mjs'),import('../../js/gfx/kits/plan.js'),import('../../js/gfx/kits/plan_core_data.js'),
  import('../../js/gfx/kits/lod0.js'),import('../../js/gfx/kits/lod1.js'),import('../../js/gfx/kits/lod2.js'),
  import('../../js/gfx/kits/cards_data.js'),import('../../js/gfx/kits/variant.js'),import('../../js/gfx/kits/grammar.js'),
  import('../../js/gfx/kits/shopfront.js')]);
 const kits=loadKits(),states=readStates([...Object.values(kits.raw),shopfrontData]),sources=await inputSources(kits,catalogFile);
 const sample=indices==null?null:sorted(indices).map(Number).sort((a,b)=>a-b);
 const key=sha(JSON.stringify({schema:'hp.gfx.kit-use/1',sources,catalog:sha(JSON.stringify(catalog)),profiles,states,buildOptions:'default',indices:sample}));
 const cacheFile=indexCache&&path.join(indexCache,key+'.json.gz');
 if(cacheFile)try{
  const result=JSON.parse(gunzipSync(await fs.readFile(cacheFile)));
  onProgress?.({kind:'cache',hit:true,key,file:cacheFile});return result;
 }catch(e){if(e.code!=='ENOENT')throw e;}
 onProgress?.({kind:'cache',hit:false,key,file:cacheFile||null});
 const {D}=loadCore(),plan=loadPlanTable(packed),known=new Set([...catalog.materials,...catalog.decals].map(r=>r.uid));
 const planIndices=sample??Array.from({length:plan.count},(_,i)=>i),result={profiles:{},sources};
 for(const b of planIndices)if(!Number.isInteger(b)||b<0||b>=plan.count)throw Error('XB3R invalid plan index '+b);
 for(const profile of profiles){
  const start=performance.now(),buildings=[],allFar=new Set(),allNear=new Set(),statesBuilt=Object.fromEntries(states.map(s=>[s,0]));
  for(const b of planIndices){
   const rec=recordFromPlan(plan,D,b);if(!rec.type.kitted||!rec.kit)continue;
   try{
    const kitRaw=kits.raw[rec.kit],params=variantOf(kits.variants[rec.kit],rec.variantSeed,rec.k,rec.ctx),lay=layout(rec,kitRaw,params),input={rec,kitRaw,params,lay,paints:kits.paints},near=new Set();
    if(profile!=='T0')for(const state of shopfrontSlots(rec,lay).length?states:['closed']){
     const built=buildBuildingChunks({...input,state},{profile,catalog,budget:{residency:null,capacities:1}});
     for(const uid of kitUids(built.chunks,known))near.add(uid);statesBuilt[state]++;
    }
    const far=kitUids([...buildLod1Chunks(input,{profile,cards,catalog}).chunks,...buildLod2Chunks(input,{profile,catalog}).chunks],known);
    for(const uid of near)allNear.add(uid);for(const uid of far)allFar.add(uid);
    buildings.push({index:b,id:rec.id,family:rec.kit,cell:[Math.floor(rec.cx/KIT_RENDER.cellM),Math.floor(rec.cz/KIT_RENDER.cellM)],near:sorted(near),far});
   }catch(e){throw Error('XB3R building '+rec.id+' ('+profile+'): '+e.message,{cause:e});}
   if(buildings.length%500===0)onProgress?.({kind:'progress',profile,buildings:buildings.length,seconds:(performance.now()-start)/1000,peakRssBytes:process.resourceUsage().maxRSS*1024});
  }
  result.profiles[profile]={buildings,far:sorted(allFar),states};
  onProgress?.({kind:'profile',profile,buildings:buildings.length,nearUidCount:allNear.size,farUidCount:allFar.size,statesBuilt,
   seconds:(performance.now()-start)/1000,peakRssBytes:process.resourceUsage().maxRSS*1024});
 }
 if(cacheFile){
  await fs.mkdir(indexCache,{recursive:true});const tmp=cacheFile+'.'+process.pid+'.tmp';
  await fs.writeFile(tmp,gzipSync(JSON.stringify(result)+'\n'));await fs.rename(tmp,cacheFile);
 }
 return result;
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2),value=(k,d)=>args.includes(k)?args[args.indexOf(k)+1]:d;
 const catalogFile=value('--catalog','content/gfx/materials.json'),catalog=JSON.parse(await fs.readFile(catalogFile)),every=Number(value('--sample-every',1)),limit=Number(value('--limit',Infinity));
 if(!Number.isInteger(every)||every<1||!(limit>0))throw Error('Invalid index sample');
 const {default:packed}=await import('../../js/gfx/kits/plan_core_data.js');
 const indices=every===1&&!Number.isFinite(limit)?undefined:Array.from({length:Math.min(Math.ceil(packed.count/every),limit)},(_,i)=>i*every);
 const result=await kitUseIndex({catalog,catalogFile,profiles:value('--profiles',PROFILES.join(',')).split(','),jobs:Number(value('--jobs',1)),
  indexCache:value('--index-cache'),indices,onProgress:row=>console.log(JSON.stringify(row))});
 const out=value('--out');if(out){await fs.mkdir(path.dirname(out),{recursive:true});const bytes=JSON.stringify(result)+'\n';await fs.writeFile(out,out.endsWith('.gz')?gzipSync(bytes):bytes);}
}
