// One refcounted XB3 pool set for every GFX2 consumer in this page session.
import { createMaterialLibrary } from './library.js';
import { createTokens, poolPlan } from './tokens.js';
import { BUDGET } from '../budget.js';
let sessionProfile,sessionPromise,inputPromise;
const root=new URL('../../../',import.meta.url);
async function json(file,optional=false){
 const r=await fetch(new URL(file,root));if(optional&&r.status===404)return null;
 if(!r.ok)throw Error('XB9 material input '+r.status+': '+file);return r.json();
}
export function loadMaterialInputs(){
 if(inputPromise)return inputPromise;
 const attempt=(async()=>{const [catalog,residency,mapping,texManifest]=await Promise.all([
  json('content/gfx/materials.json'),json('content/gfx/material_residency.json'),json('content/gfx/lm_materials.json'),json('content/gfx/textures.json',true)]);
  return {catalog,residency,mapping,texManifest};})().catch(error=>{
  if(inputPromise===attempt)inputPromise=undefined;
  throw error;
 });
 return inputPromise=attempt;
}
export function landmarkRows(mapping,catalog,texManifest){
 const tokens=createTokens(catalog),modules={},ids=new Set();
 const files=new Set((texManifest?.files??[]).map(f=>f.path)),published=new Map((texManifest?.rows??[]).map(r=>[r.uid,r]));
 const complete=row=>['albedo','nrao'].every(map=>['full','lite'].every(file=>files.has(published.get(row.uid)?.maps?.[map]?.[file])));
 for(const [name,module] of Object.entries(mapping.modules)){
  const selected={...mapping.rows,...module.rows},rows={};
  for(const [key,rule] of Object.entries(selected)){
   let row=rule.family?tokens.variantForAge(rule.family,module.age.value):tokens.resolve(rule.row);
   // A provisional age is a default, not an authored surface requirement.
   // Use approved art from the same family while its aged variant is absent.
   // Match the pool/UV/tint contract and require both published tier twins;
   // explicit rows and authored ages retain their original token fallback.
   if(rule.family&&module.age.provisional&&texManifest&&!complete(row)){
    const variants=catalog.materials.filter(r=>r.family===row.family).sort((a,b)=>a.variant.localeCompare(b.variant)),index=variants.indexOf(row);
    const compatible=['tok','kind','renderClass','srcW','srcH','lite','hero','tileM','tiling','alphaMeaning','tint'];
    row=variants.filter(r=>complete(r)&&compatible.every(k=>r[k]===row[k]))
     .sort((a,b)=>Math.abs(variants.indexOf(a)-index)-Math.abs(variants.indexOf(b)-index))[0]??row;
   }
   if(!row.tint||rule.mode!==2)throw Error('XB9 requires tint-enabled authored-metre rows: '+key);
   rows[key]=row;ids.add(row.uid);
  }
  modules[name]=rows;
 }
 return {modules,ids:[...ids].sort()};
}
/** Residency maxima contain counts, not identities. Reserve every extra row;
 * consumers sharing a UID still acquire the same library's refcounted slot. */
export function landmarkCapacities({profile,catalog,residency,rows=[],caps={}}){
 const set=residency.profiles[profile][caps.astc||caps.etc2?'phone':'desktop'],tokens=createTokens(catalog);
 const capacities=Object.fromEntries(set.pools.map(p=>[p.key,p.capacity])),grouped=new Map();
 const known=new Set(set.rowIds??[]);
 for(const id of new Set(rows)){
  const row=tokens.resolve(id);if(known.has(row.uid))continue;
  const pool=poolPlan(row,profile,catalog,set.extraMipSkip??0).key;
  const list=grouped.get(pool)??[];list.push(row.uid);grouped.set(pool,list);
 }
 const additions=[];
 for(const [pool,ids] of grouped){capacities[pool]=(capacities[pool]??0)+ids.length;if(capacities[pool]>256)throw Error('XB9 capacity exceeds XB3 layer cap: '+pool);additions.push({pool,rows:ids});}
 return {capacities,additions,rowIdentities:!!set.rowIds};
}
// Deliberately not async: callers receive the exact same Promise object.
export function sharedMaterialLibrary(options={}){
 const profile=typeof options.profile==='string'?options.profile:options.profile?.id;
 if(!BUDGET[profile])throw Error('Invalid shared material profile '+profile);
 if(sessionPromise){if(profile!==sessionProfile)throw Error('Shared material profile already fixed at '+sessionProfile);return sessionPromise;}
 sessionProfile=profile;
 let textures,ownsTextures=false,lib;
 const attempt=(async()=>{
  const inputs=options.catalog?options:await loadMaterialInputs(),catalog=inputs.catalog,residency=inputs.residency;
  const texManifest=options.texManifest===undefined?inputs.texManifest:options.texManifest;
  textures=options.textures;
  if(texManifest?.rows?.length&&!textures){
   const {createTextureSystem}=await import('../textures.js');
   textures=createTextureSystem({renderer:options.renderer,profile,budget:{profiles:BUDGET,rules:catalog.render.texturePolicy},manifest:texManifest});ownsTextures=true;await textures.ready;
  }
  const rows=options.rows??(inputs.mapping?landmarkRows(inputs.mapping,catalog,texManifest).ids:[]);
  const capacityPlan=landmarkCapacities({profile,catalog,residency,rows,caps:textures?.info().caps??{}});
  const wetUniform=options.wetUniform??(await import(new URL('../../weather.js',import.meta.url).href)).WEATHER_WET_U;
  const registerWarm=options.registerWarm??(await import(new URL('../warmup.js',import.meta.url).href)).registerWarm;
  lib=createMaterialLibrary({...options,profile,catalog,residency,texManifest,textures,wetUniform,registerWarm,capacities:options.capacities??capacityPlan.capacities});
  await lib.ready;lib.landmarkCapacityPlan=capacityPlan;
  if(ownsTextures){const dispose=lib.dispose;lib.dispose=()=>{dispose();textures.dispose();};}
  return lib;
 })().catch(error=>{
  // Only failed attempts unwind their owned resources; preserve the cause even
  // if either disposer fails, and leave successful page-session leases intact.
  try{lib?.dispose();}catch{}
  if(ownsTextures)try{textures.dispose();}catch{}
  if(sessionPromise===attempt){sessionPromise=undefined;sessionProfile=undefined;}
  throw error;
 });
 return sessionPromise=attempt;
}
