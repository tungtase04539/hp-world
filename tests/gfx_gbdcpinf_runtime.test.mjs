await import('./net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {registerHooks} from 'node:module';

const THREE=await import('three');
const {createTokens,rowVariant}=await import('../js/gfx/materials/tokens.js');
const {predictFormat,levelBytes}=await import('../js/gfx/tex_formats.js');
const {buildStreetDecals}=await import('../js/gfx/street/decal_render.js');
const {producerState,producerPlan,rendererDouble}=await import('./fixtures/gfx_xb5b6/scene.mjs');
const read=file=>JSON.parse(fs.readFileSync(new URL('../content/gfx/'+file,import.meta.url)));
const catalog=read('materials.json'),residency=read('material_residency.json');
const ids=catalog.decals.filter(row=>row.pkg==='XD3D').map(row=>row.uid);
// Independent publication fixture: this regression isolates activation from
// whether the asset repin has landed yet.
const manifest=read('textures.json');
for(const uid of ids)if(!manifest.rows.some(row=>row.uid===uid)){
 const id=uid.split('/')[1],maps={albedo:{full:'assets/gfx/tex/xd3d/'+id+'.albedo.ktx2',lite:'assets_lite/gfx/tex/xd3d/'+id+'.albedo.ktx2'}};
 manifest.rows.push({uid,kind:'decal',maps});manifest.files.push(...Object.values(maps.albedo).map(path=>({path})));
}

for(const profile of ['T2M','T1','T0'])test('GBDCpinF kit activation '+(profile==='T2M'?'shares the live manifest at ':'preserves token-only policy at ')+profile,async t=>{
 const runtimeURL=new URL('../js/gfx/kits/runtime.js?gbdcpinf='+profile,import.meta.url).href;
 const sharedURL=new URL('../js/gfx/materials/shared.js?gbdcpinf='+profile,import.meta.url).href;
 const loads=[],requests=[],created=[],key=Symbol.for('hp.test.gbdcpinf.'+profile);
 globalThis[key]={createTextureSystem(options){
  created.push(options);
  return {ready:Promise.resolve(),info:()=>({caps:{bptc:true}}),dispose(){},async load(entry,map){
   loads.push({uid:entry.uid,map});const row=[...catalog.materials,...catalog.decals].find(row=>row.uid===entry.uid);
   const variant=rowVariant(row,profile,catalog),target=predictFormat(map==='nrao'?'nrao':row.kind==='rgba'?'albedoA':'albedo',{bptc:true});
   return new THREE.CompressedTexture(Array.from({length:variant.levels},(_,level)=>{
    const width=Math.max(1,variant.w>>level),height=Math.max(1,variant.h>>level);
    return {width,height,data:new Uint8Array(levelBytes(width,height,target))};
   }),variant.w,variant.h,target.format);
  }};
 }};
 const hook=registerHooks({
  resolve(spec,context,next){
   if(context.parentURL===sharedURL&&spec==='../textures.js')return {url:'data:text/javascript,'+encodeURIComponent(`export const createTextureSystem=globalThis[Symbol.for(${JSON.stringify(Symbol.keyFor(key))})].createTextureSystem;`),shortCircuit:true};
   return next(spec,context);
  },
  load(url,context,next){
   const result=next(url,context);
   if(url===runtimeURL)return {...result,format:'module',source:fs.readFileSync(new URL(url),'utf8')+'\nexport function installTestSession(state){session=state;}\n'};
   return result;
  }
 });
 t.after(()=>{hook.deregister();delete globalThis[key];});
 const responses={'materials.json':catalog,'material_residency.json':residency,'lm_materials.json':read('lm_materials.json'),'textures.json':manifest};
 t.mock.method(globalThis,'fetch',async url=>{
  const parsed=new URL(url);assert.ok(parsed.pathname.includes('/content/gfx/'));
  const file=parsed.pathname.split('/').at(-1);assert.ok(Object.hasOwn(responses,file),'hermetic manifest inputs only');requests.push(file);
  return {ok:true,status:200,json:async()=>responses[file]};
 });
 const shared=await import(sharedURL),runtime=await import(runtimeURL);
 const renderer=rendererDouble(),oldWindow=globalThis.window;
 globalThis.window={__hp:{renderer,gfx:{profile}}};t.after(()=>{globalThis.window=oldWindow;});
 const boundary=Error('GBDCpinF activation reached the library boundary');let captured,programKeys;
 const state={on:true,readinessSettled:true,loggedError:true,THREE,D:{nB:0},materials:catalog,residency,shadowOn:false,
  budget:await import('../js/gfx/budget.js'),batch:{multiDrawSupported:()=>false},wet:{WEATHER_WET_U:{value:0}},warm:{registerWarm(){}},
  shared:{...shared,async sharedMaterialLibrary(options){
   captured=options;const lib=await shared.sharedMaterialLibrary({...options,capacities:8});
   // Stop after the actual library barrier; later kit geometry is unrelated.
   programKeys=lib.programKeys;lib.programKeys=()=>{throw boundary;};return lib;
  }}};
 runtime.installTestSession(state);
 const lib=await runtime.kitsLibrary();assert.ok(lib);lib.programKeys=programKeys;t.after(()=>lib.dispose());
 assert.match(state.error,/GBDCpinF activation reached the library boundary/);
 if(profile==='T2M'){
  assert.ok(captured.texManifest===manifest,'kit activation must forward the live manifest with its catalog');
  assert.deepEqual(requests.sort(),Object.keys(responses).sort());assert.equal(created.length,1);assert.equal(created[0].manifest,manifest);
 }else{
  assert.equal(captured.texManifest,undefined);assert.deepEqual(requests,[]);assert.deepEqual(created,[]);
  assert.equal(lib.info().fallbackPools.length,lib.info().pools.length);
  const lease=await lib.acquire([catalog.materials[0].uid]);lib.release(lease);assert.deepEqual(loads,[]);
 }
 const api=buildStreetDecals(producerPlan(producerState(),profile),{renderer,library:lib,tokens:createTokens(catalog),texManifest:captured.texManifest});
 try{
  await api.ready;const stats=api.frameStats();assert.equal(stats.missingArt,0);
  if(profile==='T2M'){
   assert.ok(stats.rendered>0);assert.equal(stats.rendered,stats.retained);assert.ok(loads.some(row=>ids.includes(row.uid)));
   for(const uid of new Set(loads.map(row=>row.uid)))assert.ok(ids.includes(uid));
   assert.equal(lib.info().fallbackPools.includes(lib.place(ids[0]).poolKey),false);
  }else{assert.equal(stats.rendered,0);assert.equal(stats.policyDisabled,stats.planned-stats.orphaned);assert.deepEqual(loads,[]);}
 }finally{api.dispose();}
});

test('GBDCpinF explicit catalog without a manifest source retains the token-only fallback',async t=>{
 t.mock.method(globalThis,'fetch',()=>{assert.fail('token-only caller must not load inputs');});
 const {sharedMaterialLibrary}=await import('../js/gfx/materials/shared.js?gbdcpinf=token-only');
 const lib=await sharedMaterialLibrary({profile:'T2M',catalog,residency,capacities:8,wetUniform:{value:0},registerWarm(){}});
 try{assert.equal(lib.info().fallbackPools.length,lib.info().pools.length);const lease=await lib.acquire([ids[0]]);assert.notEqual(lib.place(ids[0]).layer,null);lib.release(lease);}finally{lib.dispose();}
});
