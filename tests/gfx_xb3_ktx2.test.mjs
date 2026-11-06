import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { resolveObjectURL } from 'node:buffer';
import { Worker as NodeWorker } from 'node:worker_threads';
import { CompressedTexture } from 'three';
import { createTextureSystem } from '../js/gfx/textures.js';
import { createMaterialLibrary, poolPlan } from '../js/gfx/materials/library.js';
import { rowVariant } from '../js/gfx/materials/tokens.js';
import { BUDGET } from '../js/gfx/budget.js';
import { levelBytes, mapKind, predictFormat } from '../js/gfx/tex_formats.js';

const catalog=JSON.parse(await fs.readFile(new URL('../content/gfx/materials.json',import.meta.url)));
const rules=JSON.parse(await fs.readFile(new URL('../tools/gfx/tex_rules.json',import.meta.url))),budget={profiles:BUDGET,rules};
let encodeKtx2,missingSharp;
try { ({encodeKtx2}=await import('../tools/gfx/ktx2_pack.mjs')); }
catch(error){
 if(error.code!=='MODULE_NOT_FOUND'||!/^Cannot find module ['"]sharp['"]/.test(error.message))throw error;
 missingSharp='sharp is unavailable; real KTX2 encoding requires the supplied root/server dependencies';
}
const capsSets={desktop:{bptc:true,s3tc:true},phone:{astc:true,etc2:true},etc2:{etc2:true},s3tc:{s3tc:true},etc1:{etc1:true},rgba32:{}};
const profiles=['T3','T2','T2M','T1','T0'];
const extNames={WEBGL_compressed_texture_astc:'astc',EXT_texture_compression_bptc:'bptc',WEBGL_compressed_texture_s3tc:'s3tc',WEBGL_compressed_texture_etc:'etc2',WEBGL_compressed_texture_etc1:'etc1'};
function rendererFor(caps,copies=[]){return {
 extensions:{has:name=>!!caps[extNames[name]],get:()=>({getSupportedProfiles:()=>['ldr']})},
 capabilities:{getMaxAnisotropy:()=>4},initTexture(){},
 copyTextureToTexture(src,dst,_region,position,srcLevel,dstLevel){
  const mip=src.mipmaps?.[dstLevel]??{width:src.image.width,height:src.image.height,data:src.image.data};
  copies.push({srcLevel,dstLevel,layer:position.z,w:mip.width,h:mip.height,bytes:mip.data.byteLength});
 }
};}
// Adapt only browser I/O and Worker events. The actual KTX2Loader, its generated
// worker body, WASM decoder, configure(), mip selection and pool upload all run.
function nodeBrowserIO(t){
 const fetch=globalThis.fetch,saved=Object.getOwnPropertyDescriptor(globalThis,'Worker'),progress=Object.getOwnPropertyDescriptor(globalThis,'ProgressEvent'),workers=[];
 globalThis.fetch=async(input,options)=>{
  const url=new URL(typeof input==='string'?input:input.url);
  if(url.protocol!=='file:')return fetch(input,options);
  return new Response(await fs.readFile(url),{status:200});
 };
 globalThis.ProgressEvent??=class extends Event {constructor(type,init){super(type);Object.assign(this,init);}};
 globalThis.Worker=class {
  constructor(url){
   this.listeners=[];
   this.ready=resolveObjectURL(url).text().then(source=>{
    const worker=new NodeWorker(`const {parentPort,workerData}=require('node:worker_threads');
globalThis.self={addEventListener(_type,fn){parentPort.on('message',data=>fn({data}));},postMessage(data,transfer){parentPort.postMessage(data,transfer);}};
eval(workerData);`,{eval:true,workerData:source});
    worker.on('message',data=>this.listeners.forEach(fn=>fn({data})));
    worker.on('error',error=>{throw error;});return worker;
   });workers.push(this);
  }
  addEventListener(_type,fn){this.listeners.push(fn);}
  postMessage(data,transfer){this.ready.then(worker=>worker.postMessage(data,transfer));}
  terminate(){return this.stopped??=this.ready.then(worker=>worker.terminate());}
 };
 t.after(async()=>{
  await Promise.all(workers.map(worker=>worker.terminate()));globalThis.fetch=fetch;
  for(const [key,descriptor]of [['Worker',saved],['ProgressEvent',progress]])if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];
 });
}
function pixels(w,h,kind){
 const data=new Uint8Array(w*h*4);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)data.set(kind==='nrao'?[128,140,180,255]:[140+Math.round(20*Math.sin(x*2*Math.PI/w)),148,134,kind==='albedoA'&&x<w/2?0:255],(y*w+x)*4);
 return {data,w,h,hasAlpha:kind==='albedoA'};
}
async function fixtures(t){
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'xb3-mips-'));t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 const base=catalog.materials.find(r=>r.id==='wall_plaster_white_a'),decal=catalog.decals.find(r=>r.kind==='rgba'),mask=catalog.decals.find(r=>r.kind==='mask');
 const rows=[
  {...base,id:'paint',uid:'qa/paint',srcW:64,srcH:64},
  {...base,id:'lod',uid:'qa/lod',srcW:512,srcH:512,lite:256},
  {...base,id:'cut',uid:'qa/cut',kind:'cut',renderClass:'cut',alphaMeaning:'cutout',srcW:64,srcH:64},
  {...decal,id:'decal',uid:'qa/decal',srcW:64,srcH:32,use:'facade'},
  {...mask,id:'mask',uid:'qa/mask',srcW:32,srcH:16},
  {...base,id:'one',uid:'qa/one',srcW:1,srcH:1,lite:1},
  {...base,id:'unpublished',uid:'qa/unpublished',srcW:8,srcH:8}
 ].map(r=>({...r,w:r.srcW,h:r.srcH,hero:false,variant:null}));
 const cache=new Map(),manifestRows=[];
 for(const row of rows.filter(r=>r.id!=='unpublished')){
  const maps={};
  for(const map of row.kind==='mask'?['mask']:row.renderClass==='decal'?['albedo']:['albedo','nrao']){
   const kind=mapKind(row,map),key=[kind,row.w,row.h].join('-');
   if(!cache.has(key)){
    const bytes=await encodeKtx2([pixels(row.w,row.h,kind)],kind,rules,{tiling:false,premultipliedAlpha:row.renderClass==='decal'}),file=path.join(dir,key+'.ktx2');
    await fs.writeFile(file,bytes);cache.set(key,file);
   }
   maps[map]={full:cache.get(key),lite:cache.get(key)};
  }
  manifestRows.push({...row,maps});
 }
 return {rows,small:{...catalog,materials:rows.filter(r=>r.renderClass!=='decal'&&r.kind!=='mask'),decals:rows.filter(r=>r.renderClass==='decal'||r.kind==='mask')},manifest:{rows:manifestRows,files:[...cache.values()].map(path=>({path}))}};
}

test('XB3 real KTX2 mips agree with reduced plans for every profile and decoder target',{skip:missingSharp,timeout:120000},async t=>{
 nodeBrowserIO(t);const {rows,small,manifest}=await fixtures(t),evidence=[];
 for(const profile of profiles)for(const [capsName,caps]of Object.entries(capsSets)){
  const renderer=rendererFor(caps),system=createTextureSystem({renderer,profile,budget,manifest}),skip=profile==='T0'?0:1,loaded=[];
  const textures={ready:system.ready,info:()=>system.info(),async load(row,map){
   const source=await system.load(row,map),plan=poolPlan(row,profile,small,skip),target=predictFormat(mapKind(row,map),caps);
   assert.equal(source.mipmaps.length,plan.levels+(plan.extraMipSkip??0),profile+'/'+capsName+'/'+row.uid+'/'+map);
   const top=source.mipmaps[plan.extraMipSkip??0];assert.deepEqual([top.width,top.height],[plan.w,plan.h]);
   source.mipmaps.forEach(m=>assert.equal(m.data.byteLength,levelBytes(m.width,m.height,target)));
   loaded.push({uid:row.uid,map,w:source.image.width,h:source.image.height,levels:source.mipmaps.length,target:target.name});return source;
  }};
  const residency={profiles:{[profile]:{desktop:{extraMipSkip:skip},phone:{extraMipSkip:skip}}}},lib=createMaterialLibrary({renderer,profile,catalog:small,capacities:4,residency,texManifest:manifest,textures});
  try{
   await lib.ready;
   const active=rows.filter(r=>r.id!=='one'&&(profile!=='T0'||r.renderClass!=='decal'));
   const lease=await lib.acquire(active.map(r=>r.uid));while(lib.tick());
   for(const row of active){
    const placement=lib.place(row.uid),actual=lib.stats().pools.find(p=>p.key===placement.poolKey),plan=poolPlan(row,profile,small,skip);
    assert.notEqual(placement.layer,null);
    assert.deepEqual([actual.w,actual.h,actual.levels],row.id==='unpublished'?[4,4,1]:[plan.w,plan.h,plan.levels]);
    assert.equal(actual.fallback,row.id==='unpublished');
   }
   assert.equal(lib.stats().cpuPendingBytes,0);lib.release(lease);
   evidence.push({profile,capsName,skip,loaded});
  }finally{lib.dispose();system.dispose();}
 }
 t.diagnostic(JSON.stringify(evidence));
});

test('XB3 real one-level KTX2 clamps the extra skip and degrades its incompatible pool once',{skip:missingSharp,timeout:120000},async t=>{
 nodeBrowserIO(t);const {rows,small,manifest}=await fixtures(t),row=rows.find(r=>r.id==='one'),messages=[];
 t.mock.method(console,'warn',(...args)=>messages.push(args.join(' ')));
 for(const profile of profiles.filter(p=>p!=='T0'))for(const [capsName,caps]of Object.entries(capsSets)){
  const renderer=rendererFor(caps),textures=createTextureSystem({renderer,profile,budget,manifest}),residency={profiles:{[profile]:{desktop:{extraMipSkip:1},phone:{extraMipSkip:1}}}},lib=createMaterialLibrary({renderer,profile,catalog:small,capacities:4,residency,texManifest:manifest,textures});
  try{
   await lib.ready;const plan=poolPlan(row,profile,small,1);assert.equal(plan.extraMipSkip,0);assert.equal(plan.levels,1);
   for(let attempt=0;attempt<2;attempt++){const lease=await lib.acquire([row.uid]);assert.notEqual(lib.place(row.uid).layer,null);lib.release(lease);}
   assert.ok(lib.info().fallbackPools.includes(plan.key),profile+'/'+capsName);assert.equal(lib.stats().pendingUploads,0);
  }finally{lib.dispose();textures.dispose();}
 }
 assert.equal(messages.length,24);assert.ok(messages.every(m=>/^XB3:.*KTX2 selected size mismatch .*token colours/.test(m)),messages.join('\n'));
});

test('XB3 malformed mip rejects only its row and releases the failed layer',async()=>{
 const profile='T3',skip=1,caps={bptc:true,s3tc:true};
 const bad=catalog.materials.find(r=>r.id==='door_grille_folding_a'),good=catalog.materials.find(r=>r.id==='wall_plaster_white_a');
 const small={...catalog,materials:[bad,good],decals:[]},rows=[bad,good];
 const manifestRows=rows.map(row=>({...row,maps:{albedo:{full:row.uid+'.albedo'},nrao:{full:row.uid+'.nrao'}}}));
 const manifest={rows:manifestRows,files:manifestRows.flatMap(row=>Object.values(row.maps).map(map=>({path:map.full})))};
 const sourceFor=(row,map,corrupt)=>{
  const sourcePlan=rowVariant(row,profile,small),target=predictFormat(mapKind(row,map),caps);
  const mips=Array.from({length:sourcePlan.levels},(_,i)=>{
   const width=Math.max(1,sourcePlan.w>>i),height=Math.max(1,sourcePlan.h>>i);
   const bytes=levelBytes(width,height,target)+(corrupt&&map==='albedo'&&i===skip?1:0);
   return {width,height,data:new Uint8Array(bytes).fill(23+i)};
  });
  return new CompressedTexture(mips,sourcePlan.w,sourcePlan.h,target.format);
 };
 const loaded=[];
 const textures={ready:Promise.resolve(),info:()=>({caps}),async load(row,map){loaded.push(row.uid+'/'+map);return sourceFor(row,map,row.uid===bad.uid);},dispose(){}};
 const renderer={initTexture(){},copyTextureToTexture(){}};
 const residency={profiles:{[profile]:{desktop:{extraMipSkip:skip}}}};
 const lib=createMaterialLibrary({renderer,profile,catalog:small,capacities:2,residency,texManifest:manifest,textures});
 try{
  await lib.ready;
  await assert.rejects(()=>lib.acquire([bad.uid]),/Texture pool mip mismatch/);
  assert.equal(lib.place(bad.uid).layer,null);
  const failedPools=lib.stats().pools.filter(pool=>pool.key===poolPlan(bad,profile,small,skip).key||pool.key===poolPlan(bad,profile,small,skip).nraoKey);
  assert.ok(failedPools.length>=2);assert.ok(failedPools.every(pool=>pool.used===0&&pool.pending===0));
  assert.equal(lib.stats().pendingUploads,0);
  const lease=await lib.acquire([good.uid]);
  assert.notEqual(lib.place(good.uid).layer,null);
  assert.ok(loaded.includes(good.uid+'/albedo'));assert.ok(loaded.includes(good.uid+'/nrao'));
  while(lib.tick());
  assert.equal(lib.stats().pendingUploads,0);lib.release(lease);
 }finally{lib.dispose();}
});
