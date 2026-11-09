// Offline card planning/baking; generated binaries are evidence, never game source assets.
// bakeCards({inputs,keys,catalog,page,maxKeys=40,...}) delegates to xb2b_probe.mjs.
// Share a session with its withPage({bake:true}, async page => { ...bakes({page}) });
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {isDeepStrictEqual} from 'node:util';
import {loadCore,loadKits} from './xb1_lib/data.mjs';
import packed from '../../js/gfx/kits/plan_core_data.js';
import {loadPlanTable,recordFromPlan} from '../../js/gfx/kits/plan.js';
import {variantOf} from '../../js/gfx/kits/variant.js';
import {layout} from '../../js/gfx/kits/grammar.js';
import {normalizeKit} from '../../js/gfx/kits/dialects.js';
import {cardSurfaces} from '../../js/gfx/kits/cards.js';
import {buildingMassing,componentInputs} from '../../js/gfx/kits/massing.js';
import {KIT_RENDER} from '../../js/gfx/kits/render_consts.js';
import {predictFormat,chainBytes,mipCount} from '../../js/gfx/tex_formats.js';
const root=new URL('../../',import.meta.url),read=p=>JSON.parse(fs.readFileSync(new URL(p,root))),sha=b=>createHash('sha256').update(b).digest('hex'),source=p=>sha(fs.readFileSync(new URL(p,root)));
export const CARD_PACKING=Object.freeze({version:2,albedoA:['albedo.r × AO','albedo.g × AO','albedo.b × AO','128 untinted / 192 visible emit / 240 tinted'],nrao:['tangent normal X × .5 + .5','tangent normal Y × .5 + .5','inset / insetScaleM','255 reserved, no alpha weighting of numeric channels'],aoStrength:KIT_RENDER.cardAO,windowCell:'canonical LOD0 rectangles, class and uint24 identity in float metadata',normalY:'up; PNG row zero = top',maskDecode:'A.alpha: code=round((byte-128)/16); tint=code>=6; emit=3<=code<=5; numeric mips explicitly match the unchanged X0e reference'});
const round=x=>Math.round(x*1e6)/1e6,ceil4=x=>Math.max(KIT_RENDER.cardDimensionBlock,Math.ceil(x/KIT_RENDER.cardDimensionBlock)*KIT_RENDER.cardDimensionBlock);
export function coreInputs(){const {D}=loadCore(),table=loadPlanTable(packed),kits=loadKits(),inputs=[];for(let b=0;b<table.count;b++){const rec=recordFromPlan(table,D,b);if(!rec.type.kitted||!rec.kit)continue;const kitRaw=kits.raw[rec.kit],params=variantOf(kits.variants[rec.kit],rec.variantSeed,rec.k,rec.ctx);inputs.push({rec,kitRaw,params,lay:layout(rec,kitRaw,params),paints:kits.paints});}return {inputs,count:table.count,kits};}
function memory(sets,density,caps){return sets.reduce((bytes,s)=>{const w=Math.max(1,ceil4(s.widthM*64)*density/64)|0,h=Math.max(1,ceil4(s.heightM*64)*density/64)|0,levels=mipCount(w,h);return bytes+['albedoA','nrao'].reduce((n,map)=>n+chainBytes(w,h,levels,predictFormat(map,caps),s.layers.length),0);},0);}
/** Catalogue equality includes actual surface dimensions and source hashes, without wall-clock fields. */
export async function planCards({inputs,materials,keys,published=false,baked}={}){
 if(baked&&(!isDeepStrictEqual(baked.sources?.kitFiles,packed.sources)||baked.sources?.plan!==source('js/gfx/kits/plan_core_data.js')))
  throw Error('Stale bake: recorded plan sources differ from the current plan; re-bake before --from-bake');
 materials??=read('content/gfx/materials.json');const core=inputs?null:coreInputs();inputs??=core.inputs;
 const selected=keys===undefined?null:new Set(keys),byKey=new Map(),byFamily={},dimensions=new Map();let wallArea=0,surfaces=0;
 for(const input of inputs){normalizeKit(input.kitRaw);for(const s of cardSurfaces(input,{catalog:materials})){if(selected&&!selected.has(s.key))continue;const area=(s.x1-s.x0)*(s.y1-s.y0);wallArea+=area;surfaces++;let l=byKey.get(s.key);if(!l){l={key:s.key,family:s.family,style:s.style,wall:s.wall,wallClass:s.wallClass,window:s.window,bayKind:s.bayKind,storey:s.storey,closure:s.closure,age:s.age,bayWidthM:s.bayWidthM,storeyHeightM:s.storeyHeightM,windowRects:s.windowRects,albedo:s.albedo,tint:s.tintable,wet:s.wet,rough:s.rough,insetScaleM:KIT_RENDER.cardInsetM,representative:{index:input.rec.index,edge:s.edge,bay:s.bay,floor:s.floor},areaM2:0};byKey.set(s.key,l);dimensions.set(s.key,{maxW:0,maxH:0,minW:Infinity,minH:Infinity});}
  l.areaM2+=area;const d=dimensions.get(s.key);d.maxW=Math.max(d.maxW,s.bayWidthM);d.maxH=Math.max(d.maxH,s.storeyHeightM);d.minW=Math.min(d.minW,s.bayWidthM);d.minH=Math.min(d.minH,s.storeyHeightM);
 }}
 const grouped=new Map();for(const l of [...byKey.values()].sort((a,b)=>a.key.localeCompare(b.key))){const d=dimensions.get(l.key);l.dimensions=Object.fromEntries(Object.entries(d).map(([k,v])=>[k,round(v)]));l.bayWidthM=round(l.bayWidthM);l.storeyHeightM=round(l.storeyHeightM);l.areaM2=round(l.areaM2);
  // Blank wall strips tile one metre; other layers retain the maximum physical bay extent.
  l.bakeWidthM=l.window==='none'?1:d.maxW;l.bakeHeightM=l.window==='none'?1:d.maxH;
  const w=ceil4(l.bakeWidthM*64),h=ceil4(l.bakeHeightM*64),bucket=l.family+'_'+Math.ceil(w/64)+'x'+Math.ceil(h/64),group=grouped.get(bucket)??[];group.push(l);grouped.set(bucket,group);
  const row=byFamily[l.family]??(byFamily[l.family]={layers:0,sets:0,areaM2:0});row.layers++;row.areaM2+=l.areaM2;
 }
 const sets=[];for(const [bucket,layers]of grouped){const family=layers[0].family;for(let i=0;i<layers.length;i+=KIT_RENDER.cardMaxLayers){const ls=layers.slice(i,i+KIT_RENDER.cardMaxLayers),widthM=Math.max(...ls.map(l=>l.bakeWidthM)),heightM=Math.max(...ls.map(l=>l.bakeHeightM));byFamily[family].sets++;sets.push({id:bucket+'_'+i/KIT_RENDER.cardMaxLayers,family,widthM:round(widthM),heightM:round(heightM),full:{w:ceil4(widthM*64),h:ceil4(heightM*64),levels:mipCount(ceil4(widthM*64),ceil4(heightM*64))},lite:{w:Math.max(1,Math.floor(ceil4(widthM*64)/2)),h:Math.max(1,Math.floor(ceil4(heightM*64)/2)),levels:mipCount(Math.max(1,Math.floor(ceil4(widthM*64)/2)),Math.max(1,Math.floor(ceil4(heightM*64)/2)))},layers:ls.map((l,layer)=>({...l,layer})),files:null});}}
 for(const row of Object.values(byFamily))row.areaM2=round(row.areaM2);
 const profiles={},desktop={bptc:true,s3tc:true},phone={astc:true,etc2:true};for(const p of ['T3','T2','T2M','T1','T0']){const density=KIT_RENDER.cardDensity[p],limit=(KIT_RENDER.cardBudgetMiB[p]??KIT_RENDER.cardBudgetMiB.T1)*1048576,caps={};for(const [name,c]of Object.entries({desktop,phone})){const bytes=memory(sets,density,c);let whatFits=density;while(whatFits>1&&memory(sets,whatFits,c)>limit)whatFits/=2;caps[name]={bytes,MiB:bytes/1048576,fits:bytes<=limit,overBytes:Math.max(0,bytes-limit),densityPass:density>=KIT_RENDER.cardDensity[p],formats:Object.fromEntries(['albedoA','nrao'].map(m=>[m,predictFormat(m,c).name])),whatFits:{density:whatFits,bytes:memory(sets,whatFits,c),requiresOwner:whatFits<density}};}profiles[p]={density,limitBytes:limit,caps,sets:sets.map(s=>({id:s.id,w:Math.max(1,Math.floor(s.full.w*density/64)),h:Math.max(1,Math.floor(s.full.h*density/64)),levels:mipCount(Math.max(1,Math.floor(s.full.w*density/64)),Math.max(1,Math.floor(s.full.h*density/64)))}))};}
 if(baked)for(const set of sets){const b=baked.sets.find(b=>b.id===set.id);if(b&&b.layers.length===set.layers.length&&b.layers.every((l,i)=>l.key===set.layers[i].key)){set.files=b.files;set.layers=set.layers.map((l,i)=>({...l,windowRects:b.layers[i].windowRects}));}}
 const pass=Object.values(profiles).every(p=>Object.values(p.caps).every(c=>c.fits&&c.densityPass));
 if(published&&(!pass||!baked||baked.bake?.sample||!baked.bake?.encode?.every(e=>e.pass)||!sets.every(s=>s.files?.albedoA&&s.files?.nrao)))throw Error('DESIGN/publish gate: budget and a complete verified full bake are required');
 const sampleBake=baked?{sources:baked.sources,sample:!!baked.bake?.sample,verified:baked.bake?.encode?.every(e=>e.pass)??false,files:baked.bake?.files??[],sets:baked.sets.map(s=>({id:s.id,layers:s.layers.map(l=>({key:l.key,layer:l.layer,windowRects:l.windowRects})),full:s.full,lite:s.lite,files:s.files}))}:null;
 return {schema:'hp.gfx.kitcards/1',published,sampleBake,packing:CARD_PACKING,sources:{kits:source('content/gfx/kits/index.json'),kitFiles:packed.sources,plan:source('js/gfx/kits/plan_core_data.js'),materials:source('content/gfx/materials.json'),bake:source('tools/gfx/bake_kit_cards.mjs'),surfaces:source('js/gfx/kits/cards.js'),cardDetails:source('js/gfx/kits/card_details.js'),bakePage:source('tools/qa/gfx/xb2b_probe.html'),bakeRunner:source('tools/qa/gfx/xb2b_probe.mjs'),cardEncoder:source('tools/qa/gfx/xb2b_encode.mjs'),renderConstants:source('js/gfx/kits/render_consts.js')},coverage:{buildings:core?.count??inputs.length,kittedBuildings:inputs.length,surfaces,wallAreaM2:round(wallArea),exactAreaM2:round(wallArea),exactShare:1,nearest:[],byFamily},sets,profiles,gate:{pass,reason:pass?null:'DESIGN: minimum card density exceeds resident budget; no lower resolution published'}};
}
/** Runtime projection: dimensions, representatives and accumulated areas remain tool-side in planCards.
 * Dictionary columns retain every semantic key/address and all shader/fallback metadata. */
export function catalogModule(catalog){
 const fields=['style','wall','wallClass','window','bayKind','storey','closure','age','windowRects','albedo','tint','wet','rough','insetScaleM'];
 const values=[],indices=new Map(),index=value=>{
  const text=JSON.stringify(value);
  if(!indices.has(text)){indices.set(text,values.length);values.push(value);}
  return indices.get(text);
 };
 const sets=catalog.sets.map(set=>({...set,layers:set.layers.map(layer=>fields.map(key=>index(layer[key])))}));
 const data={fields,values,catalog:{...catalog,sets}};
 const packed=gzipSync(JSON.stringify(data),{level:9}).toString('base64');
 return '// GENERATED by tools/gfx/bake_kit_cards.mjs v1 — do not hand-edit\n'
  +"import {expandCardCatalog} from './cards.js';\n"
  +'export default await expandCardCatalog('+JSON.stringify(packed)+');\n';
}
/** Select keys before planning/packing; borrowed pages stay open (see withPage). */
export async function bakeCards(options={}){
 const {runBake,streetInputs}=await import('../qa/gfx/xb2b_probe.mjs');
 const inputs=options.inputs??(options.all?coreInputs().inputs:await streetInputs(options.families));
 // The existing baker crops in its input edge frame. Supply the exact component
 // frame for a wing/hall, keeping that building's canonical seed and identities.
 const expand=input=>{
  const composition=buildingMassing(input);
  return composition?.parts.length?componentInputs(input,composition).flatMap(expand):[input];
 };
 return runBake({...options,inputs:inputs.flatMap(expand)});
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){const args=process.argv.slice(2),get=(k,d)=>args.includes(k)?args[args.indexOf(k)+1]:d;if(!args.includes('--plan')&&!args.includes('--bake'))throw Error('Use --plan [--out catalog.js] or --bake --out <evidence> [--families tube_old,tube_90s,fr_shop]');
 if(args.includes('--plan')){const c=await planCards({published:args.includes('--published'),baked:get('--from-bake')?JSON.parse(fs.readFileSync(get('--from-bake'),'utf8')):undefined}),out=get('--out','js/gfx/kits/cards_data.js');fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,out.endsWith('.js')?catalogModule(c):JSON.stringify(c,null,2)+'\n');console.log(JSON.stringify({coverage:c.coverage,gate:c.gate,profiles:c.profiles},null,2));if(!c.gate.pass)process.exitCode=2;}
 if(args.includes('--bake'))bakeCards({out:get('--out','/work/evidence/xb2b/cards'),families:get('--families','tube_old,tube_90s,fr_shop').split(','),ktx2:get('--ktx2','/work/evidence/xb2b/ktx2'),all:args.includes('--all'),published:args.includes('--published')}).then(result=>{console.log(JSON.stringify({pass:result.pass,cards:result.cards,pngDeterminism:result.pngDeterminism,ktxDeterminism:result.ktxDeterminism,catalog:result.catalog}));process.exit(result.pass?0:2);}).catch(error=>{console.error(error);process.exit(1);});
}
