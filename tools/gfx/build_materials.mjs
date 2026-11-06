// Deterministic, raster-free ingestion. X0e owns texture acceptance and uid spelling.
import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {readDesign,PACKAGES} from './ingest_adapters.mjs';
import {BUDGET} from '../../js/gfx/budget.js';
import {brandHits} from '../ci_brand_grep.mjs';
export const stable=x=>Array.isArray(x)?x.map(stable):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,stable(x[k])])):x;
const sha=x=>createHash('sha256').update(x).digest('hex');
const root=fileURLToPath(new URL('../../',import.meta.url));
const entries=x=>Array.isArray(x)?x.map(r=>[r.id,r]):Object.entries(x??{});
const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);
// One XD6 row maps to one XD1 id. Broader neighbours deliberately retain XD1.
export const WET_MAP={asphalt_new:'ground.asphalt_new',asphalt_old_patched:'ground.asphalt_old',concrete_bare:'wall.concrete_bare',paver_cement:'ground.paver_concrete',paver_terracotta:'ground.paver_terracotta',terrazzo_washed_stone:'wall.terrazzo_washed',ceramic_tile_glazed:'wall.ceramic_tile',plaster_painted:'wall.plaster_paint',plaster_lime_stucco:'wall.stucco_french',brick_exposed:'wall.brick_exposed',stone_kerb_embankment:'ground.embankment_stone',roof_clay_tile:'roof.clay_tile',roof_metal_new:'roof.metal_galv',roof_metal_rusty:'roof.metal_rust',roof_flat_waterproofed:'roof.flat_waterproof',metal_painted_shutter:'open.shutter_rollup',glass_window:'open.glass_window',vehicle_paint:'veh.paint',wood:'open.wood_raw',fabric_awning_umbrella:'fabric.canvas_awning',plastic_stools_crates:'prop.plastic_stool',soil_bare:'ground.soil',gravel:'ground.gravel',grass:'ground.grass',foliage_tree:'veg.leaf_green',bark:'veg.bark',rubber_tyre:'veh.rubber',cloth_actor:'fabric.laundry'};
const detailClasses=['wall.plaster','wall.stucco','wall.concrete','ground.concrete','ground.asphalt','ground.soil'];
const aliases={
 wall:['wall','wall.plaster_paint'],wall_paint:['wall','wall.plaster_paint'],paint:['wall','wall.plaster_paint'],plaster:['wall','wall.plaster_paint'],stucco:['wall','wall.stucco_french'],
 trim:['trim','wall.mould_trim'],cut:['cut','open.glass_window'],cutout:['cut','open.glass_window'],alpha_cut:['cut','open.glass_window'],atlas:['cut','open.glass_window'],window_atlas:['cut','open.glass_window'],facadeCard:['cut','open.glass_window'],
 roof:['roof','roof.clay_tile'],roof_tile:['roof','roof.clay_tile'],roofTile:['roof','roof.clay_tile'],roofFlat:['roof','roof.flat_waterproof'],roof_flat:['roof','roof.flat_waterproof'],roof_sheet:['roof','roof.metal_galv'],roofMetal:['roof','roof.metal_galv'],sheet_metal:['roof','roof.metal_galv'],metal_sheet:['roof','roof.metal_galv'],translucent:['roof','roof.metal_galv'],
 glass:['glass','open.glass_window'],glass_facade:['glass','wall.glass_curtain'],metal:['metal','metal.steel_painted'],metal_panel:['metal','open.aluminium_frame'],
 concrete:['wall','wall.concrete_bare'],brick:['wall','wall.brick_exposed'],masonry:['wall','wall.brick_exposed'],stone:['wall','wall.terrazzo_washed'],wall_stone:['wall','wall.terrazzo_washed'],wall_acp:['wall','open.aluminium_frame'],wall_tile_glazed:['wall','wall.ceramic_tile'],ceramic:['wall','wall.ceramic_tile'],tile:['wall','wall.ceramic_tile'],tile_wall:['wall','wall.ceramic_tile'],
 wood:['wall','open.wood_raw'],lacquer:['wall','open.wood_shutter_painted'],fabric:['wall','fabric.canvas_awning'],ground:['ground','ground.concrete_yard'],paver:['ground','ground.paver_concrete'],
 plastic:['open','prop.plastic_stool'],flat:['open','prop.sign_panel'],matte:['open','prop.sign_panel'],foliage:['open','veg.leaf_green'],decal:['decal','wall.plaster_paint'],
 emit:['deferred','prop.sign_panel'],emissive:['deferred','prop.sign_panel']
};
export async function buildMaterials({design,xd6,out,kitDir=path.join(root,'content/gfx/kits')}={}){
 const sources=[];
 async function read(file,logical,optional=false){try{const data=await fs.readFile(file);sources.push({file:logical,sha256:sha(data)});return file.endsWith('.json')?JSON.parse(data):data.toString();}catch(e){if(optional&&e.code==='ENOENT')return null;throw e;}}
 const rules=await read(path.join(root,'tools/gfx/tex_rules.json'),'tools/gfx/tex_rules.json');
 for(const file of ['tools/gfx/build_materials.mjs','tools/gfx/ingest_adapters.mjs','js/gfx/budget.js'])await read(path.join(root,file),file);
 const rulesHash=sha(JSON.stringify(stable(rules)));
 const xd1=await read(path.join(design,'XD1/data/materials_tk.json'),'X0e-in/design/XD1/data/materials_tk.json');
 const xd5=await read(path.join(design,'XD5/data/materials.json'),'X0e-in/design/XD5/data/materials.json');
 const xd5Decals=await read(path.join(design,'XD5/data/decals.json'),'X0e-in/design/XD5/data/decals.json',true)??{};
 const tk5=await read(path.join(design,'XD5/data/tk.json'),'X0e-in/design/XD5/data/tk.json');
 const look=await read(path.join(xd6,'data/xd6_look.json'),'XB3-in/design/XD6/data/xd6_look.json');
 const packageData={},indexes={};
 for(const pkg of ['XD1',...PACKAGES]){
  await read(path.join(design,pkg,'SPEC.md'),`X0e-in/design/${pkg}/SPEC.md`,true);
  if(pkg==='XD1')continue;
  for(const rel of [pkg==='XD2-f123'||pkg==='XD2-F10-12'?'img/index.json':'index.json','listing.json','data/qc.json','qc/textcheck.json',...(pkg==='XD2-f123'?['data/materials.json']:pkg==='XD2-f456'?['data/materials_f456.json']:pkg==='xd2-f789'?['data/tk_extra.json']:[])]){
   const v=await read(path.join(design,pkg,rel),`X0e-in/design/${pkg}/${rel}`,true);
   if(rel.endsWith('index.json'))indexes[pkg]=Object.fromEntries(entries(v?.items??v?.images));
   if(rel.includes('materials')||rel.includes('tk_extra'))packageData[pkg]=v??{};
  }
 }
 await read(path.join(xd6,'SPEC.md'),'XB3-in/design/XD6/SPEC.md',true);
 const index=await read(path.join(kitDir,'index.json'),'content/gfx/kits/index.json');
 const kits=[];for(const kit of index.kits){const file=kit.sourceFile?.split('/').pop()??kit.family+'.json';kits.push({family:kit.family,familyNo:kit.familyNo,data:await read(path.join(kitDir,file),'content/gfx/kits/'+file)});}
 const normalised=await readDesign(design,rules,BUDGET);
 const wetByTok=new Map(look.wet.classes.map(w=>[WET_MAP[w.id],w]).filter(([id])=>id));
 const tokens=xd1.materials.map(t=>{
  const w=wetByTok.get(t.id),base=t.wet;
  return {id:t.id,class:t.class,albedo_srgb:Object.fromEntries(Object.entries(t.albedo_srgb).map(([k,v])=>[k,typeof v==='string'?rgb(v):v])),albedo_lum_linear:t.albedo_lum_linear,roughness:t.roughness,metalness:t.metalness,normalStrength:t.normalStrength,texelsPerMetre_T3:t.texelsPerMetre_T3,tileMetres:t.tileMetres,
   wetSource:w?'xd6':'xd1',wet:{albedoWetMul:w?.albedoWetMul??base.dark,satWetMul:w?.satWetMul??1,roughWet:w?.roughWet??base.rough,puddle:w?.puddles??base.puddle,dryTimeMul:w?.dryTimeMul??1,porosity:w?.porosity??base.porous}};
 }).sort((a,b)=>a.id.localeCompare(b.id));
 const tokenIds=new Set(tokens.map(t=>t.id)),classMap={},ambiguities=[];
 function add(cls,renderClass,tok,rule){if(!tokenIds.has(tok))return;classMap[cls]={renderClass,tok};if(rule)ambiguities.push({class:cls,tok,rule});}
 for(const cls of Object.keys(tk5.classes)){
  const tok=rules.xd1.primary[cls]??({'roof.glazed':'roof.clay_tile','ground.iron':'metal.steel_rust'})[cls];
  const renderClass=cls.startsWith('door.')?'open':cls==='trim.sheet'?'trim':cls.startsWith('ground.')?'ground':cls.startsWith('roof.')?'roof':cls.startsWith('metal.')?'metal':cls==='glass.facade'?'glass':'wall';
  add(cls,renderClass,tok,['roof.glazed','ground.iron','wall.cladding','wall.stone','metal.rust'].includes(cls)?'XD1_NEAREST_CLASS':undefined);
 }
 for(const [cls,[renderClass,tok]]of Object.entries(aliases))add(cls,renderClass,tok,'XD2_CLASS_DEFAULT');
 const refs=[];
 function collect(o,pkg,trail=''){
  if(!o||typeof o!=='object')return;
  if(typeof o.class==='string')refs.push({pkg,class:o.class,path:trail});
  if(typeof o.cls==='string')refs.push({pkg,class:o.cls,path:trail});
  if(typeof o.pbr==='string')refs.push({pkg,class:o.pbr,path:trail});
  if(Array.isArray(o.classes))for(const cls of o.classes)if(typeof cls==='string')refs.push({pkg,class:cls,path:trail+'.classes'});
  if(o.classes&&!Array.isArray(o.classes)&&typeof o.classes==='object')for(const cls of Object.keys(o.classes))refs.push({pkg,class:cls,path:trail+'.classes'});
  for(const [k,v]of Object.entries(o))if(k!=='classes')collect(v,pkg,trail?trail+'.'+k:k);
 }
 for(const [pkg,data]of Object.entries(packageData))collect(data,pkg);
 for(const [pkg,rows]of Object.entries(indexes))for(const [id,r]of Object.entries(rows))collect(r,pkg,id);
 for(const k of kits)collect(k.data,k.family);
 // XD2-f789 has no accepted rasters; its class vocabulary still needs aliases for kits.
 const unClasses=[...new Set(refs.map(r=>r.class).filter(c=>!classMap[c]))].sort();
 if(unClasses.length)throw Error('UNMAPPED_CLASS:'+unClasses.join(','));
 const mat5=new Map(entries(xd5.materials)),dec5=new Map(entries(xd5Decals.decals));
 const familyByNo=n=>index.kits.filter(k=>k.familyNo===n).map(k=>k.family);
 const paletteFamilyNos={french_shophouse:[2],french_villa:[3],tube_house:[1],collective_housing:[4],highrise:[5],warehouse:[6],pagoda:[9],civic:[7],market:[8],all_shopfront:[1,2,3,4,5,7,8,10,11,12]};
 const paletteFamilies=Object.fromEntries(Object.entries(paletteFamilyNos).map(([p,ns])=>[p,ns.flatMap(familyByNo).sort()]));
 const materials=[],decals=[],provenance=[],brandExclusions=[];
 for(const r of normalised.rows){
  if(brandHits(r.uid).length){brandExclusions.push({pkg:r.pkg,fileSha256:sha(r.srcFile),reason:'BRAND_UID_CONFLICT'});continue;}
  if(!r.provenance?.visualTextCheck?.by||r.provenance.visualTextCheck.result!=='pass')throw Error('NO_VISUAL_CHECK:'+r.uid);
  const src=indexes[r.pkg]?.[r.id]??{},auth=mat5.get(r.id)??{},d=dec5.get(r.id)??{};
  let mapped=classMap[r.class];if(!mapped)throw Error('UNMAPPED_CLASS:'+r.class);
  let tok=mapped.tok;
  if(r.class==='roof.sheet')tok=/rust|patchwork/i.test(r.id)?'roof.metal_rust':/blue|red|paint/i.test(r.id)?'roof.metal_painted':'roof.metal_galv';
  if(r.class==='ground.asphalt')tok=r.id.endsWith('_b')?'ground.asphalt_old':'ground.asphalt_new';
  if(r.class==='ground.paver'&&/terra|brick/.test(r.id))tok='ground.paver_terracotta';
  if(r.class==='ground.stone'&&r.id.startsWith('ke_'))tok='ground.embankment_stone';
  if(r.class==='metal.rust')tok='metal.steel_rust';
  if(r.class==='door.wood'&&/planks|raw/.test(r.id))tok='open.wood_raw';
  let family=src.family??null;
  if(typeof family==='number')family=familyByNo(family)[0];
  if(r.pkg==='XD2-f456')family=familyByNo(Number(r.id.match(/^f([456])_/i)?.[1]))[0];
  const xd2Families=r.pkg==='XD5'?(auth.xd2Families??[]).flatMap(p=>{if(!paletteFamilies[p])throw Error('UNMAPPED_PALETTE:'+p);return paletteFamilies[p];}):family==='shared'?index.kits.filter(k=>k.familyNo<=3).map(k=>k.family):family?[family]:[];
  const alphaMeaning=r.kind==='mask'?'none':r.kind==='decal'?'coverage':r.hasAlpha?'coverage':r.alphaFromDark?'cutout':r.metalMask?'metalMask':'none';
  if(['mat','trim','cut','card'].includes(r.kind)){
   const t=tokens.find(t=>t.id===tok);if(!t)throw Error('UNMAPPED_TOKEN:'+tok);
   const renderClass=r.kind==='trim'?'trim':r.kind==='cut'||r.kind==='card'||alphaMeaning==='cutout'?'cut':mapped.renderClass;
   const row={id:r.id,uid:r.uid,pkg:r.pkg,class:r.class,kind:r.kind,renderClass,tok,family:auth.family??family??r.id,variant:auth.variant??null,srcW:r.w,srcH:r.h,tileM:r.tileM??t.tileMetres,tiling:r.tiling,tint:r.tint,alphaMeaning,hero:r.hero,lite:r.lite,...(r.strips?{strips:r.strips}:{}),detail:detailClasses.includes(r.class)&&!['trim','cut','card'].includes(r.kind)&&alphaMeaning!=='cutout',puddle:t.wet.puddle,xd2Families:[...new Set(xd2Families)].sort()};
   if(r.pkg==='XD5'&&typeof auth.tokens?.metal==='number'&&auth.tokens.metal!==tk5.classes[auth.class].metal)row.metalOverride=auth.tokens.metal;
   if(tok!==mapped.tok){mapped.rows??={};mapped.rows[r.uid]={renderClass,tok};}
   materials.push(row);
  }else{
   const kind=r.kind==='decal'?'rgba':r.kind,roughOffset=/oil|algae|moss|damp/.test(r.id)?-.3:.1;
   decals.push({id:r.id,uid:r.uid,pkg:r.pkg,class:r.class,kind,use:d.use??'facade.vertical',anchor:d.anchor??'surface',worldSizeM:d.worldSizeM??[1,1],roughOffset,...(kind==='poster'?{alphaTest:.5}:{}),srcW:r.w,srcH:r.h,lite:r.lite,tiling:r.tiling,tileM:r.tileM??1,alphaMeaning:r.kind==='mask'?'none':'coverage',hero:false,xd2Families:[...new Set(xd2Families)].sort()});
  }
  const promptFile=r.pkg==='XD5'?(r.kind==='mat'||r.kind==='trim'?'prompts_mat.jsonl':'prompts_decal.jsonl'):['XD2-f123','XD2-F10-12'].includes(r.pkg)?'img/index.json':'index.json';
  provenance.push({uid:r.uid,sourceKind:'ai',model:r.provenance.source.replace(/^ai:/,''),ledgerTag:r.provenance.ledgerTag,promptRef:r.pkg+'/'+promptFile+'#'+r.id,date:r.provenance.visualTextCheck.at,processing:'X0e texproc + KTX2 ('+rulesHash+')',visualTextCheck:r.provenance.visualTextCheck});
 }
 const render={uploadSlice:{value:{T3:2,T2:2,T2M:1,T1:1,T0:1},source:'XB3 provisional'},detail:{value:{classes:detailClasses,frequency:4,fadeM:[2,10],strength:.35},source:'XB3 provisional'},t1NearM:{value:25,source:'XD5/SPEC.md#8'},cutAlphaTest:{value:.5,source:'XD2-f123/data/materials.json#classes.cut'},glassEnv:{value:.6,source:'XD2-f123/data/materials.json#classes.glass'},flatMetal:{value:{rough:.35,metal:.7},source:'XD2-f123/data/materials.json#classes.metal'},sides:{value:{opaque:'FrontSide',cut:'DoubleSide',decal:'FrontSide'},source:'XB3 provisional'},policy:{sizes:rules.sizes,runtime:rules.runtime,heroes:rules.heroes},tableRows:8};
 const exclusions=[...normalised.exclusions.map(e=>({pkg:e.pkg,...(e.id?{id:e.id}:{}),file:e.file,reason:e.reason})),...brandExclusions];
 const header={sources:[...new Map(sources.map(s=>[s.file,s])).values()].sort((a,b)=>a.file.localeCompare(b.file)),rulesHash};
 const catalog={schema:'hp.gfx.materials/1',header,tokens,classMap,materials:materials.sort((a,b)=>a.uid.localeCompare(b.uid)),decals:decals.sort((a,b)=>a.uid.localeCompare(b.uid)),render,paletteFamilies,wetMap:WET_MAP,ambiguities:ambiguities.sort((a,b)=>a.class.localeCompare(b.class)),unmapped:{classes:[],wet:{xd6:look.wet.classes.filter(w=>!tokenIds.has(WET_MAP[w.id])).map(w=>w.id).sort(),xd1:tokens.filter(t=>t.wetSource==='xd1').map(t=>t.id)}},exclusions:exclusions.sort((a,b)=>(a.pkg+'/'+a.file).localeCompare(b.pkg+'/'+b.file))};
 const prov={schema:'hp.gfx.provenance/1',header,rows:provenance.sort((a,b)=>a.uid.localeCompare(b.uid))};
 await fs.mkdir(out,{recursive:true});for(const [name,value]of [['materials.json',catalog],['provenance.json',prov]])await fs.writeFile(path.join(out,name),JSON.stringify(stable(value),null,2)+'\n');
 return {catalog,provenance:prov};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){const a=process.argv.slice(2),get=k=>a[a.indexOf(k)+1];const {catalog:c}=await buildMaterials({design:get('--design'),xd6:get('--xd6'),out:get('--out'),...(a.includes('--kits')?{kitDir:get('--kits')}:{})});console.log(JSON.stringify({materials:c.materials.length,decals:c.decals.length,tokens:c.tokens.length,exclusions:c.exclusions.length,unmapped:c.unmapped}));}
