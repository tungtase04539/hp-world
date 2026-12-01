/** Deterministic metadata ingestion. Raster processing remains exclusively X0e. */
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { readDesign, PACKAGES } from './ingest_adapters.mjs';
import { BUDGET } from '../../js/gfx/budget.js';
import { brandHits } from '../ci_brand_grep.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
export function stable(o){return Array.isArray(o)?o.map(stable):o&&typeof o==='object'?Object.fromEntries(Object.keys(o).sort().map(k=>[k,stable(o[k])])):o;}
export const serial=o=>JSON.stringify(stable(o),null,2)+'\n';
const entries=o=>Array.isArray(o)?o.map(r=>[r.id,r]):Object.entries(o??{});
const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);
const map=(renderClass,tok)=>({renderClass,tok});
export const XD5_MAP={
 'wall.plaster':map('wall','wall.plaster_paint'),'wall.stucco':map('wall','wall.stucco_french'),
 'wall.tile':map('wall','wall.ceramic_tile'),'wall.stone':map('wall','wall.terrazzo_washed'),
 'wall.brick':map('wall','wall.brick_exposed'),'wall.concrete':map('wall','wall.concrete_bare'),
 'wall.cladding':map('metal','metal.steel_painted'),'wall.wood':map('wall','open.wood_raw'),
 'roof.clay':map('roof','roof.clay_tile'),'roof.glazed':map('roof','roof.clay_tile'),'roof.sheet':map('roof','roof.metal_galv'),'roof.flat':map('roof','roof.flat_waterproof'),
 'door.shutter':map('open','open.shutter_rollup'),'door.wood':map('open','open.wood_shutter_painted'),'door.glass':map('glass','open.glass_window'),
 'ground.asphalt':map('ground','ground.asphalt_new'),'ground.concrete':map('ground','ground.concrete_yard'),'ground.paver':map('ground','ground.paver_concrete'),
 'ground.kerb':map('ground','ground.kerb_granite'),'ground.iron':map('ground','metal.steel_rust'),'ground.stone':map('ground','ground.stone_paving'),
 'ground.soil':map('ground','ground.soil'),'ground.grass':map('ground','ground.grass'),'ground.gravel':map('ground','ground.gravel'),
 'veg.bark':map('wall','veg.bark'),'metal.painted':map('metal','metal.steel_painted'),'metal.bare':map('metal','metal.stainless'),'metal.rust':map('metal','metal.steel_rust'),
 'glass.facade':map('glass','wall.glass_curtain'),'fabric.canvas':map('wall','fabric.canvas_awning'),'trim.sheet':map('trim','wall.mould_trim'),
};
export const ALIASES={
 wall:'wall.plaster',wallFront:'wall.plaster',wall_paint:'wall.plaster',plaster:'wall.plaster',stucco:'wall.stucco',trim:'trim.sheet',
 wall_tile_glazed:'wall.tile',ceramic:'wall.tile',tile:'wall.tile',tile_wall:'wall.tile',wall_stone:'wall.stone',stone:'wall.stone',
 wall_acp:'wall.cladding',metal_panel:'wall.cladding',brick:'wall.brick',masonry:'wall.concrete',concrete:'wall.concrete',
 roof:'roof.clay',roofTile:'roof.clay',roof_tile:'roof.clay',roofMetal:'roof.sheet',roof_sheet:'roof.sheet',sheet_metal:'roof.sheet',metal_sheet:'roof.sheet',
 roofFlat:'roof.flat',roof_flat:'roof.flat',wood:'wall.wood',lacquer:'door.wood',glass:'door.glass',glass_facade:'glass.facade',metal:'metal.bare',
 paint:'metal.painted',matte:'wall.plaster',flat:'wall.plaster',plastic:'fabric.canvas',fabric:'fabric.canvas',foliage:'ground.grass',paver:'ground.paver',ground:'ground.concrete',
 cut:'door.glass',cutout:'door.glass',alpha_cut:'door.glass',atlas:'door.glass',translucent:'door.glass',facadeCard:'wall.plaster',decal:'fabric.canvas',mask:'fabric.canvas',
};
export const WET_MAP={
 asphalt_new:'ground.asphalt_new',asphalt_old_patched:'ground.asphalt_old',concrete_bare:'wall.concrete_bare',paver_cement:'ground.paver_concrete',paver_terracotta:'ground.paver_terracotta',
 terrazzo_washed_stone:'wall.terrazzo_washed',ceramic_tile_glazed:'wall.ceramic_tile',plaster_painted:'wall.plaster_paint',plaster_lime_stucco:'wall.stucco_french',brick_exposed:'wall.brick_exposed',
 stone_kerb_embankment:'ground.kerb_granite',roof_clay_tile:'roof.clay_tile',roof_metal_new:'roof.metal_galv',roof_metal_rusty:'roof.metal_rust',roof_flat_waterproofed:'roof.flat_waterproof',
 metal_painted_shutter:'open.shutter_rollup',glass_window:'open.glass_window',vehicle_paint:'veh.paint',wood:'open.wood_raw',fabric_awning_umbrella:'fabric.canvas_awning',plastic_stools_crates:'prop.plastic_stool',
 soil_bare:'ground.soil',gravel:'ground.gravel',grass:'ground.grass',foliage_tree:'veg.leaf_green',bark:'veg.bark',rubber_tyre:'veh.rubber',
};
export const PALETTE_FAMILY_NO={tube_house:[1],french_shophouse:[2],french_villa:[3],collective_housing:[4],highrise:[5],warehouse:[6],civic:[7],market:[8],pagoda:[9],all_shopfront:[1,2,3,4,5,6,7,8,9,10,11,12]};
const DETAIL=['wall.plaster_paint','wall.stucco_french','wall.concrete_bare','ground.concrete_yard','ground.asphalt_new','ground.asphalt_old','ground.soil'];
function alias(cls){if(cls==='emit'||cls==='emissive')return {renderClass:'emit',tok:null};const a=XD5_MAP[cls]??XD5_MAP[ALIASES[cls]];if(!a)throw Error('UNMAPPED_CLASS:'+cls);return {...a,...(['cut','cutout','alpha_cut','atlas','translucent'].includes(cls)?{renderClass:'cut'}:{}),...(cls==='decal'?{renderClass:'decal'}:{}),...(cls==='plastic'?{tok:'prop.plastic_stool'}:{}),...(cls==='foliage'?{tok:'veg.leaf_green'}:{})};}
function refine(row,base){
 const r={...base},id=row.id;
 if(row.class==='roof.sheet')r.tok=/fibrocement/.test(id)?'wall.concrete_bare':/rust/.test(id)?'roof.metal_rust':/red|blue|green|paint/.test(id)?'roof.metal_painted':'roof.metal_galv';
 if(row.class==='ground.asphalt'&&(/_b$|old|patch/.test(id)))r.tok='ground.asphalt_old';
 if(row.class==='ground.paver'&&/terracotta|nem/.test(id))r.tok='ground.paver_terracotta';
 if(row.class==='ground.stone'&&/^ke_/.test(id))r.tok='ground.embankment_stone';
 if(row.class==='wall.stone'&&/granite|marble/.test(id))r.tok='ground.stone_paving';
 if(row.class==='wall.tile'&&/terrazzo/.test(id))r.tok='wall.terrazzo_washed';
 if(row.kind==='trim')r.renderClass='trim';
 if(row.kind==='cut'||row.alphaFromDark)r.renderClass='cut';
 if(row.kind==='card')r.renderClass='cut';
 return r;
}
// Explicit metadata overlay for owner-approved redraws whose original design
// index still refuses the old PNG. Publication quality remains in textures.json.
export function applyMaterialRepairs(catalog,provenance,repairs,source){
 if(repairs.schema!=='hp.gfx.material-repairs/1'||!Array.isArray(repairs.rows))throw Error('INVALID_MATERIAL_REPAIRS');
 const c=structuredClone(catalog),p=structuredClone(provenance),tokens=new Set(c.tokens.map(t=>t.id)),seen=new Set();
 const rejected=new Set();
 for(const r of repairs.rejected??[]){
  if(!r||r.uid!==r.pkg+'/'+r.id||rejected.has(r.uid)||!r.reasons?.length||repairs.rows.some(x=>x.material?.uid===r.uid))throw Error('INVALID_REJECTED_MATERIAL_REPAIR');
  rejected.add(r.uid);c.materials=c.materials.filter(x=>x.uid!==r.uid);p.rows=p.rows.filter(x=>x.uid!==r.uid);
  const file='img/'+r.id+'.png';
  c.exclusions=c.exclusions.filter(x=>!(x.pkg===r.pkg&&x.file===file));
  c.exclusions.push({pkg:r.pkg,file,reason:'VISUAL_CHECK_FAIL',refused:true});
 }
 if(rejected.size){c.textureAliases=Object.fromEntries(Object.entries(c.textureAliases??{}).filter(([,uid])=>!rejected.has(uid)));c.exclusions.sort((a,b)=>(a.pkg+'/'+a.file).localeCompare(b.pkg+'/'+b.file));}
 for(const {material:r,provenance:v}of repairs.rows){
  if(!r||!v||seen.has(r.uid)||r.uid!==r.pkg+'/'+r.id||v.uid!==r.uid||!tokens.has(r.tok)||!Number.isFinite(r.tileM)||r.tileM<=0||v.sourceKind!=='ai'||v.visualTextCheck?.result!=='pass'||!v.visualTextCheck.by||!v.visualTextCheck.at||!v.promptRef||!v.ledgerTag)throw Error('INVALID_MATERIAL_REPAIR_ROW');
  seen.add(r.uid);c.materials=c.materials.filter(x=>x.uid!==r.uid);c.materials.push(r);p.rows=p.rows.filter(x=>x.uid!==r.uid);p.rows.push(v);
  c.exclusions=c.exclusions.filter(x=>!(x.pkg===r.pkg&&x.file==='img/'+r.id+'.png'&&x.reason==='VISUAL_CHECK_FAIL'));
 }
 for(const [alias,uid]of Object.entries(repairs.textureAliases??{}))if(!seen.has(uid)||typeof alias!=='string'||!alias)throw Error('INVALID_MATERIAL_REPAIR_ALIAS');
 c.textureAliases={...c.textureAliases,...repairs.textureAliases};c.materials.sort((a,b)=>a.uid.localeCompare(b.uid));p.rows.sort((a,b)=>a.uid.localeCompare(b.uid));
 if(source)for(const o of [c,p]){o.sources=o.sources.filter(s=>s.file!==source.file);o.sources.push(source);o.sources.sort((a,b)=>a.file.localeCompare(b.file));}
 return {catalog:c,provenance:p};
}
// The six street_budget decalRows are the owner-approved procedural overlay.
const PROC_DECAL_ROWS=new Set(['xd3_d_oil_drips','xd3_d_quan_spill','xd3_d_food_grease','xd3_d_wet_wash','xd3_d_market_litter','xd3_d_pole_base']);
export function applyProcDecals(catalog,provenance,proc,source){
 if(proc?.schema!=='hp.gfx.proc-decals/1'||!Array.isArray(proc.rows))throw Error('INVALID_PROC_DECALS');
 const c=structuredClone(catalog),p=structuredClone(provenance),tokens=new Set(c.tokens.map(t=>t.id)),seen=new Set();
 const text=value=>typeof value==='string'&&value.trim().length>0;
 for(const entry of proc.rows){
  const r=entry?.material,v=entry?.provenance;
  if(!r||!v||seen.has(r.uid)||r.pkg!=='XD3D'||r.uid!==r.pkg+'/'+r.id||!PROC_DECAL_ROWS.has(r.id)||v.uid!==r.uid||!tokens.has(r.tok)||r.kind!=='rgba'||r.renderClass!=='decal'||r.use!=='ground'||v.sourceKind!=='procedural'||v.visualTextCheck?.result!=='pass'||!text(v.visualTextCheck.by)||!text(v.visualTextCheck.at)||!text(v.promptRef)||!text(v.ledgerTag))throw Error('INVALID_PROC_DECAL_ROW');
  seen.add(r.uid);c.decals=c.decals.filter(x=>x.uid!==r.uid);c.decals.push(structuredClone(r));p.rows=p.rows.filter(x=>x.uid!==r.uid);p.rows.push(structuredClone(v));
 }
 // Match applyMaterialRepairs and ingestion: uid order, then source file order.
 c.decals.sort((a,b)=>a.uid.localeCompare(b.uid));p.rows.sort((a,b)=>a.uid.localeCompare(b.uid));
 if(source)for(const o of [c,p]){o.sources=o.sources.filter(s=>s.file!==source.file);o.sources.push({...source});o.sources.sort((a,b)=>a.file.localeCompare(b.file));}
 return {catalog:c,provenance:p};
}
export async function buildMaterials({design,xd6,out,kits=fileURLToPath(new URL('../../content/gfx/kits/',import.meta.url)),deferrals,repairs,procDecals}={}){
 const sources=[];
 async function read(file,tag,fallback){try{const b=await fs.readFile(file);sources.push({file:tag,sha256:sha(b)});return JSON.parse(b);}catch(e){if(e.code==='ENOENT'&&fallback!==undefined)return fallback;throw e;}}
 async function inventory(dir,prefix){for(const entry of (await fs.readdir(dir,{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name))){const p=path.join(dir,entry.name),rel=prefix+'/'+entry.name;if(entry.isDirectory())await inventory(p,rel);else if(/\.(json|md)$/i.test(entry.name)){const b=await fs.readFile(p);sources.push({file:rel,sha256:sha(b)});}}}
 await inventory(design,'design');await inventory(xd6,'XD6');
 const rules=await read(new URL('./tex_rules.json',import.meta.url),'tools/gfx/tex_rules.json');
 const deferred=deferrals?await read(deferrals,'tools/gfx/catalog_deferrals.json'):{schema:'hp.gfx.catalog-deferrals/1',rows:{}};
 if(deferred.schema!=='hp.gfx.catalog-deferrals/1'||!deferred.rows||typeof deferred.rows!=='object'||Array.isArray(deferred.rows))throw Error('INVALID_DEFERRALS');
 for(const [uid,record] of Object.entries(deferred.rows))if(record?.reason!=='DEFERRED_RESIDENCY_BUDGET')throw Error('INVALID_DEFERRAL_REASON:'+uid);
 const pendingDeferrals=new Set(Object.keys(deferred.rows));
 sources.push({file:'js/gfx/budget.js',sha256:sha(await fs.readFile(new URL('../../js/gfx/budget.js',import.meta.url)))});
 const input=await readDesign(design,rules,BUDGET),d1=JSON.parse(await fs.readFile(path.join(design,'XD1/data/materials_tk.json'))),d5=JSON.parse(await fs.readFile(path.join(design,'XD5/data/materials.json'))),d5c=JSON.parse(await fs.readFile(path.join(design,'XD5/data/decals.json'))),d5t=JSON.parse(await fs.readFile(path.join(design,'XD5/data/tk.json'))),d6=JSON.parse(await fs.readFile(path.join(xd6,'data/xd6_look.json')));
 const kitIndex=await read(path.join(kits,'index.json'),'content/gfx/kits/index.json',{kits:[]}),kitData={};
 for(const k of kitIndex.kits)kitData[k.family]=await read(path.join(kits,k.family+'.json'),'content/gfx/kits/'+k.family+'.json');
 const wetRows=d6.wet.classes,wetByTok=new Map(wetRows.filter(w=>WET_MAP[w.id]).map(w=>[WET_MAP[w.id],w]));
 const tokens=d1.materials.map(t=>{const w=wetByTok.get(t.id);return {id:t.id,class:t.class,albedo_srgb:Object.fromEntries(Object.entries(t.albedo_srgb).map(([k,v])=>[k,rgb(v)])),albedo_lum_linear:t.albedo_lum_linear,roughness:t.roughness,metalness:t.metalness,normalStrength:t.normalStrength,texelsPerMetre_T3:t.texelsPerMetre_T3,tileMetres:t.tileMetres,wetSource:w?'xd6':'xd1',wet:w?{id:w.id,porosity:w.porosity,albedoWetMul:w.albedoWetMul,satWetMul:w.satWetMul,roughDryTypical:w.roughDryTypical,roughWet:w.roughWet,dryTimeMul:w.dryTimeMul,puddles:+w.puddles}:{porosity:t.wet.porous,albedoWetMul:t.wet.dark,satWetMul:1,roughDryTypical:(t.roughness[0]+t.roughness[1])/2,roughWet:t.wet.rough,dryTimeMul:1,puddles:+t.wet.puddle,darkPorosity:1}};}).sort((a,b)=>a.id.localeCompare(b.id));
 const tokenById=new Map(tokens.map(t=>[t.id,t])),classMap={xd5:Object.fromEntries(Object.keys(d5t.classes).sort().map(c=>[c,alias(c)])),xd2:{},rows:{}},ambiguities=[],familyClasses={},families=kitIndex.kits.map(k=>k.family);
 function addClass(cls,origin){const a=alias(cls);classMap.xd2[cls]=a;if(!['wall','trim','cut','roof','glass','metal','emit','emissive','decal','mask'].includes(cls)&&!ambiguities.some(r=>r.class===cls))ambiguities.push({class:cls,...a,reasonId:'closest_xd1_surface',origin});return a;}
 for(const [family,k] of Object.entries(kitData)){
  const refs=new Set(),materials=k.materials??{};
  function walk(o){if(!o||typeof o!=='object')return;if(typeof o.m==='string'&&!o.m.startsWith('$'))refs.add(materials[o.m]?.class??o.m);for(const v of Object.values(o))walk(v);}
  walk(k.modules);for(const v of Object.values(materials))if(v.class)refs.add(v.class);for(const cls of k.classes??[])refs.add(cls);
  familyClasses[family]=[...refs].sort().filter(c=>addClass(c,'kit/'+family).renderClass!=='emit');
 }
 const indexByPkg={},f123=JSON.parse(await fs.readFile(path.join(design,'XD2-f123/data/materials.json'))),f456=JSON.parse(await fs.readFile(path.join(design,'XD2-f456/data/materials_f456.json')));
 for(const c of Object.keys(f123.classes??{}))addClass(c,'XD2-f123/classes');
 for(const t of Object.values(f123.tokens??{})){if(t.cls)addClass(t.cls,'XD2-f123/cls');if(t.pbr)addClass(t.pbr,'XD2-f123/pbr');}
 for(const t of Object.values(f456))if(t.class)addClass(t.class,'XD2-f456/class');
 const extra=JSON.parse(await fs.readFile(path.join(design,'xd2-f789/data/tk_extra.json')));for(const t of Object.values(extra))if(t.cls)addClass(t.cls,'xd2-f789/cls');
 for(const pkg of PACKAGES){const p=path.join(design,pkg,['XD2-f123','XD2-F10-12'].includes(pkg)?'img/index.json':'index.json'),idx=JSON.parse(await fs.readFile(p));indexByPkg[pkg]=new Map(entries(idx.items??idx.images??idx));}
 for(const t of indexByPkg['xd2-f789'].values())if(t.class)addClass(t.class,'xd2-f789/class');
 const d5ById=new Map(d5.materials.map(r=>[r.id,r])),decalById=new Map(d5c.decals.map(r=>[r.id,r])),materials=[],decals=[],provenance=[],exclusions=input.exclusions.map(e=>({pkg:e.pkg,...(e.id?{id:e.id}:{}),file:e.file,reason:e.reason,...(e.refused?{refused:true}:{})}));
 for(const row of input.rows.sort((a,b)=>a.uid.localeCompare(b.uid))){
  if(brandHits(JSON.stringify({uid:row.uid,id:row.id})).length){exclusions.push({pkg:row.pkg,sourceUidSha256:sha(row.uid),reason:'generic_material_id_brand_gate'});continue;}
  const authored=d5ById.get(row.id),dec=decalById.get(row.id),idx=indexByPkg[row.pkg].get(row.id)??{},f123tok=Object.values(f123.tokens??{}).find(t=>t.img===row.srcFile);
  const kd=Object.values(kitData).flatMap(k=>Object.values(k.materials??{})).find(t=>t.img===row.id||t.tex===row.id),generic=kd?.class??f123tok?.pbr??f123tok?.cls;
  const base=generic?addClass(generic,row.pkg):alias(row.class),resolved=refine(row,base);
  if(base.renderClass==='emit'){exclusions.push({pkg:row.pkg,id:row.id,file:row.srcFile,reason:'emit_owned_by_xb2_xb4c'});continue;}
  if(!tokenById.has(resolved.tok))throw Error('UNMAPPED_TOKEN:'+row.uid+':'+resolved.tok);
  if(pendingDeferrals.delete(row.uid)){exclusions.push({pkg:row.pkg,id:row.id,file:row.srcFile,reason:'DEFERRED_RESIDENCY_BUDGET',refused:true});continue;}
  if(resolved.tok!==alias(row.class).tok)classMap.rows[row.uid]=resolved;
  let family=authored?.family??idx.family??f123tok?.family;
  if(row.pkg==='XD2-f456')family=({4:'collective_old',5:'highrise_new',6:'port_warehouse'})[row.id.match(/^f([456])_/)?.[1]];
  if(typeof family==='number')family=kitIndex.kits.find(k=>k.familyNo===family)?.family??'f'+family;
  family??='shared';
  const alphaMeaning=row.kind==='mask'?'none':row.alphaFromDark||row.kind==='cut'&&row.hasAlpha?'cutout':row.hasAlpha?'coverage':row.metalMask?'metalMask':'none';
  const common={id:row.id,uid:row.uid,pkg:row.pkg,class:row.class,tok:resolved.tok,family,srcW:row.w,srcH:row.h,tiling:row.tiling,tileM:row.tileM??tokenById.get(resolved.tok).tileMetres,tint:row.tint,alphaMeaning,hero:row.hero,lite:row.lite};
  if(['decal','mask','poster'].includes(row.kind)){
   const kind=dec?.kind??(row.kind==='decal'?'rgba':row.kind),wet=/oil|algae|moss|damp/.test(row.id);
   decals.push({...common,kind,renderClass:kind==='mask'?'mask':'decal',use:dec?.use??'facade.vertical',anchor:dec?.anchor??'bottom',worldSizeM:dec?.worldSizeM??[1,1],roughOffset:wet?-.3:.1,...(kind==='poster'?{alphaTest:.5}:{})});
  }else{
   const detail=DETAIL.includes(resolved.tok)&&!['trim','cut','card'].includes(row.kind)&&!row.alphaFromDark;
   const r={...common,kind:row.kind,renderClass:resolved.renderClass,variant:authored?.variant??null,detail,puddle:!!tokenById.get(resolved.tok).wet.puddles};
   if(row.strips)r.strips=row.strips.map((s,i)=>({id:String(i),v0:s.v0,v1:s.v1}));
   if(authored?.xd2Families)r.xd2Families=[...new Set(authored.xd2Families.flatMap(n=>kitIndex.kits.filter(k=>PALETTE_FAMILY_NO[n]?.includes(k.familyNo)).map(k=>k.family)))].sort();
   if(authored&&typeof authored.tokens?.metal==='number'&&authored.tokens.metal!==d5t.classes[authored.class]?.metal)r.metalOverride=authored.tokens.metal;
   materials.push(r);
  }
  const v=row.provenance.visualTextCheck;if(!v?.by||!v.at||v.result!=='pass')throw Error('NO_VISUAL_CHECK:'+row.uid);
  provenance.push({uid:row.uid,sourceKind:'ai',model:row.provenance.source.replace(/^ai:/,''),ledgerTag:row.provenance.ledgerTag,promptRef:row.pkg+'/'+row.id,date:v.at.slice(0,10),processing:'X0e texproc + KTX2 ('+sha(JSON.stringify(stable(rules)))+')',visualTextCheck:v});
 }
 for(const uid of pendingDeferrals)throw Error('STALE_DEFERRAL:'+uid);
 const render={uploadSlice:{T3:2,T2:2,T2M:1,T1:1,T0:1},detail:{profiles:['T3','T2'],frequency:4,fadeM:[2,10],strength:.35,tokens:DETAIL},t1NearM:25,cutAlphaTest:f123.classes?.cut?.alphaTest??.5,glassEnv:.6,flatMetal:{roughness:f123.classes?.metal?.roughness??.35,metalness:f123.classes?.metal?.metalness??.7},verticalWet:.55,tableRows:8,side:{opaque:'FrontSide',cut:'DoubleSide',decal:'FrontSide'},sources:{uploadSlice:'XB3 provisional',detail:'XB3 provisional',t1NearM:'XD5/SPEC.md#8',cutAlphaTest:'XD2-f123/data/materials.json#classes.cut',glassEnv:'XD2-f123/data/materials.json#classes.glass',flatMetal:'XD2-f123/data/materials.json#classes.metal',verticalWet:'XD6/SPEC.md#5.1',side:'XB3 provisional'},texturePolicy:{runtime:rules.runtime,sizes:rules.sizes}};
 const wet={xd6:wetRows.filter(w=>!tokenById.has(WET_MAP[w.id])).map(w=>w.id).sort(),xd1:tokens.filter(t=>t.wetSource==='xd1').map(t=>t.id)};
 const uniqueSources=[...new Map(sources.map(s=>[s.file,s])).values()].sort((a,b)=>a.file.localeCompare(b.file));
 let catalog={schema:'hp.gfx.materials/1',sources:uniqueSources,tokens,guards:Object.fromEntries(Object.entries(d1.guards??{}).filter(([,v])=>Array.isArray(v))),classMap,materials,decals,render,unmapped:{classes:[],wet},exclusions:exclusions.sort((a,b)=>(a.pkg+'/'+a.file).localeCompare(b.pkg+'/'+b.file)),ambiguities:ambiguities.sort((a,b)=>a.class.localeCompare(b.class)),familyClasses,families,paletteFamilies:Object.fromEntries(Object.entries(PALETTE_FAMILY_NO).map(([k,v])=>[k,kitIndex.kits.filter(f=>v.includes(f.familyNo)).map(f=>f.family)])),wetMapping:WET_MAP};
 let ground={schema:'hp.gfx.provenance/1',sources:uniqueSources,rows:provenance};
 if(repairs){const bytes=await fs.readFile(repairs),updated=applyMaterialRepairs(catalog,ground,JSON.parse(bytes),{file:'content/gfx/material_repairs.json',sha256:sha(bytes)});catalog=updated.catalog;ground=updated.provenance;}
 if(procDecals){const bytes=await fs.readFile(procDecals),updated=applyProcDecals(catalog,ground,JSON.parse(bytes),{file:'content/gfx/proc_decals.json',sha256:sha(bytes)});catalog=updated.catalog;ground=updated.provenance;}
 for(const obj of [catalog,ground]){const hits=brandHits(serial(obj));if(hits.length)throw Error('BRAND_HITS:'+JSON.stringify(hits.slice(0,8)));}
 await fs.mkdir(out,{recursive:true});await fs.writeFile(path.join(out,'materials.json'),serial(catalog));await fs.writeFile(path.join(out,'provenance.json'),serial(ground));return catalog;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2),get=k=>args[args.indexOf(k)+1];
  const c=await buildMaterials({design:get('--design'),xd6:get('--xd6'),out:get('--out'),...(args.includes('--kits')?{kits:get('--kits')}:{}),...(args.includes('--deferrals')?{deferrals:get('--deferrals')}:{}),...(args.includes('--repairs')?{repairs:get('--repairs')}:{}),...(args.includes('--proc-decals')?{procDecals:get('--proc-decals')}:{})});
 console.log(JSON.stringify({tokens:c.tokens.length,materials:c.materials.length,decals:c.decals.length,exclusions:c.exclusions.length,unmapped:c.unmapped}));
}
