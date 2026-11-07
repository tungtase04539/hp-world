import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {CITYX_TILE,CITYX_CORE,CITYX_BOUNDS,cityxInBounds} from '../../js/cityx_policy.js';
import {CITYX_ROADS,CITYX_ALLEYS,CITYX_AREAS} from '../data/cityx_osm.mjs';
import {rules as TYPE_RULES} from '../../js/gfx/kits/types.js';
import {loadCityx,loadCore,loadKits,prepare,readCSV} from './xb1_lib/data.mjs';
import {assign,gate as assignmentGate} from '../../js/gfx/kits/signature.js';
import {variantOf} from '../../js/gfx/kits/variant.js';
import {layout} from '../../js/gfx/kits/grammar.js';
import {buildLod1Chunks} from '../../js/gfx/kits/lod1.js';
import {buildLod2Chunks} from '../../js/gfx/kits/lod2.js';
import {cardSurfaces} from '../../js/gfx/kits/cards.js';
import {planCards} from '../gfx/bake_kit_cards.mjs';
import {validateCityxGfx,CITYX_GFX_SCHEMA} from './cityx_schema.mjs';
import materialsDefault from '../../content/gfx/materials.json' with {type:'json'};
import {STREET_RULES} from '../../js/gfx/street/street_data.js';
import {CITYX_ROADS as REGION_ROADS,CITYX_ALLEYS as REGION_ALLEYS,CITYX_AREAS as REGION_AREAS} from '../data/cityx_osm.mjs';
import {isWater as terrainWater} from '../../js/terrain.js';

export const CITYX_TYPES=Object.freeze(Object.fromEntries(Object.entries(TYPE_RULES.legacyByFamily).map(([k,v])=>[k,Object.freeze({...v})])));
const sha=b=>createHash('sha256').update(b).digest('hex');
const stableText=v=>JSON.stringify(v,(k,x)=>x&&typeof x==='object'&&!Array.isArray(x)&&!(x instanceof Uint8Array)&&!(x instanceof Float32Array)&&!(x instanceof Uint16Array)&&!(x instanceof Uint32Array)?Object.fromEntries(Object.entries(x).sort(([a],[b])=>a.localeCompare(b))):x);
const finite=x=>Number.isFinite(x);
const cellKey=(x,z)=>`${Math.floor(x/CITYX_TILE)},${Math.floor(z/CITYX_TILE)}`;

/** The ownership seam is shared by CITYX, future ring builders and QA. */
export const CITYX_REGION=Object.freeze({
  tile:CITYX_TILE,
  bounds:CITYX_BOUNDS,
  coreRadius:CITYX_CORE,
  bandRadius:1750,
  source:'overture-2026-09-23.0 + RB',
  roads:REGION_ROADS,
  alleys:REGION_ALLEYS,
  areas:REGION_AREAS,
  owns(point,record=null){
    const x=Array.isArray(point)?point[0]:point.x,z=Array.isArray(point)?point[1]:point.z,r=Math.hypot(x,z);
    if(!cityxInBounds(x,z)||r<CITYX_CORE)return false;
    if(record?.src==='band')return r<=1750;
    return r>1750;
  },
  ownership(record){
    const r=Math.hypot(record.cx,record.cz);
    return r<CITYX_CORE?'core':record.src==='band'&&r<=1750?'rb-band':r<=1750?'rb-band':'cityx';
  },
  roadEmission({roads=REGION_ROADS,alleys=REGION_ALLEYS}={}){return {roads,alleys};},
  waterAt(x,z){return terrainWater(x,z);},
  landuseAt(){return null;}
});

function typed(v){
  if(!ArrayBuffer.isView(v))return v;
  return {type:v.constructor.name,size:v.length?Math.round(v.length/(v.length/(v.length||1))):1,data:Buffer.from(v.buffer,v.byteOffset,v.byteLength).toString('base64')};
}
const COMPONENTS={positions:3,normals:3,uvs:2,colors:3,gfxMat:1,gfxTint:3,gfxAux:4,kitBld:1,cardLayer:1,cardUV:2,cardRect:4,cardMetric:4,kitWin:1,kitWinFB:2,kitNight:4,kitGlow:4,index:1};
function encode(v,key=''){
  if(ArrayBuffer.isView(v))return {type:v.constructor.name,size:COMPONENTS[key]??1,data:Buffer.from(v.buffer,v.byteOffset,v.byteLength).toString('base64')};
  if(Array.isArray(v))return v.map(x=>encode(x,key));
  if(v&&typeof v==='object'){const o={};for(const [k,x]of Object.entries(v))o[k]=encode(x,k);return o;}
  return v;
}
function chunkJSON(c,cardKeys){
  const out={};for(const [k,v]of Object.entries(c)){if(k==='cardFaces'||k==='paramGroups')continue;if(ArrayBuffer.isView(v))out[k]=encode(v);else if(k!=='bbox')out[k]=v;}
  out.bbox=c.bbox;out.tris=c.tris;out.bytes=c.bytes;out.cardKeys=cardKeys;return out;
}
function stripPlanRecord(r,assigned,params,lay,fadeIndex,cardKeys){
  const tags=r.tags?{class:r.tags.class||null,subtype:r.tags.subtype||null,building:r.tags.building||null}:null;
  return {id:r.id,sourceId:r.sourceId||r.id,src:r.src,source:r.src,ownership:r.ownership,coreCount:44056,sourceGeometrySha256:r.sourceGeometrySha256||null,
    footprint:r.footprint,sourceFootprint:r.sourceFootprint||r.footprint,height:r.height,floors:r.floors,area:r.area,width:r.width,rectFill:r.rectFill,longSide:r.longSide,
    cx:r.cx,cz:r.cz,tags,streetClass:r.streetClass||'',frontDistance:r.frontDistance,frontEdge:r.frontEdge,
    family:r.type.family,kit:r.type.kit,sub:r.type.sub,rule:r.type.rule,legacy:r.type.legacy,
    fadeIndex,variant:{k:assigned.k,signature:assigned.sig,forced:!!assigned.forced,params},layout:{eave:lay.eave,storeys:lay.storeys,edges:lay.edges.map(e=>({edge:e.edge,length:e.length,role:e.role,bays:e.bays.map(b=>({w:b.w,kind:b.kind}))}))},cardKeys};
}
function asRecord(r,index,fadeIndex,ownership){
  const out={...r,index,fadeIndex,ownership,sourceId:r.sourceId||r.id,sourceGeometrySha256:r.sourceGeometrySha256||null};
  if(!out.footprint||!Array.isArray(out.footprint)||out.footprint.length<3)throw Error('CITYX record missing footprint '+r.id);
  if(!finite(out.height)&&finite(out.floors))out.height=3.9+Math.max(0,out.floors-1)*3.3;
  if(!finite(out.floors)&&finite(out.height))out.floors=Math.max(1,Math.round((out.height-3.9)/3.3)+1);
  return out;
}
function tileFor(r,region){
  const keys=Array.isArray(r.cells)&&r.cells.length?r.cells:[cellKey(r.cx,r.cz)];
  return [...new Set(keys)].filter(k=>{const [x,z]=k.split(',').map(Number);return Number.isInteger(x)&&Number.isInteger(z)&&region.owns([r.cx,r.cz],r);});
}
function readLegacy(outDir){
  const files=fs.readdirSync(outDir).filter(f=>/^[-\d]+_[-\d]+\.json\.gz$/.test(f)).sort();
  return files.map(file=>({file,bytes:fs.readFileSync(path.join(outDir,file))}));
}
function enrichSourceIdentity(records,csvFile){
  if(!csvFile||!fs.existsSync(csvFile))return records;
  const csv=readCSV(csvFile),core=loadCore(),bins=new Map(),put=(seed,x,z,row)=>{const key=`${seed}:${Math.floor(x/60)},${Math.floor(z/60)}`,list=bins.get(key)||[];list.push(row);bins.set(key,list);};
  for(const row of csv.rows)put(row.seed16,row.cx,row.cz,row);
  const coreBins=new Map();for(const row of core.records)put(`rb:${row.seed16}`,row.cx,row.cz,row);
  const zeroId='00000000-0000-0000-0000-000000000000';
  const nearest=(r,seed,sourceBins)=>{const candidates=[],cx=Math.floor(r.cx/60),cz=Math.floor(r.cz/60);for(let dx=-2;dx<=2;dx++)for(let dz=-2;dz<=2;dz++)for(const row of sourceBins.get(`${seed}:${cx+dx},${cz+dz}`)||[])candidates.push(row);return candidates.sort((a,b)=>Math.hypot(a.cx-r.cx,a.cz-r.cz)-Math.hypot(b.cx-r.cx,b.cz-r.cz)||String(a.id).localeCompare(String(b.id)))[0]||null;};
  return records.map(r=>{
    if(r.src==='band'){const rb=nearest(r,`rb:${r.seed16}`,coreBins)||core.records.find(x=>x.seed16===r.seed16&&Math.hypot(x.cx-r.cx,x.cz-r.cz)<15);if(rb){r.index=rb.index;r.sourceId=rb.id;r.sourceGeometrySha256=sha(stableText(rb.footprint));r.sourceFootprint=rb.footprint;r.ownership='rb-band';}return r;}
    const source=nearest(r,String(r.seed16),bins);if(source){const sourceHash=sha(stableText(source.footprint)),footHash=sha(stableText(r.footprint));r.sourceId=source.id||zeroId;r.sourceGeometrySha256=sourceHash;r.sourceFootprint=source.footprint;r.id=`cx:${r.sourceId}:${sourceHash.slice(0,16)}:${footHash.slice(0,16)}`;r.tags={...source.tags,name:null};if(Number.isFinite(source.height))r.height=source.height;if(Number.isFinite(source.floors))r.floors=source.floors;}else{r.sourceId=r.id;r.sourceGeometrySha256=sha(stableText(r.footprint));r.id=`cx:${r.sourceGeometrySha256.slice(0,32)}`;}return r;
  });
}
function writeJSONGz(file,value){const b=gzipSync(Buffer.from(JSON.stringify(value),{encoding:'utf8'}),{level:9});fs.writeFileSync(file,b);return b;}
function profileCost(entries){
  const sum={triangles:0,bytes:0,geometryBytes:0,cardBytes:0,residentBytes:0,transientBytes:0};
  for(const e of entries){sum.triangles+=e.tris||0;sum.bytes+=e.bytes||0;sum.geometryBytes+=e.geometryBytes||e.bytes||0;sum.cardBytes+=e.cardBytes||0;sum.residentBytes+=e.residentBytes||e.bytes||0;sum.transientBytes+=e.transientBytes||0;}return sum;
}
function heightsFor(rec,lay){
  if(finite(rec.height)&&rec.height>0&&Math.abs(lay.eave-rec.height)>1e-6){
    const floors=Math.max(1,rec.floors|0);const ground=Math.min(4.2,Math.max(3.6,lay.storeys.ground));const upper=floors>1?Math.max(.2,(rec.height-ground)/(floors-1)):rec.height;lay.storeys={...lay.storeys,ground,upper:Array.from({length:Math.max(0,floors-1)},()=>upper)};lay.eave=rec.height;
  }return lay;
}

function buildKitLod(builder,input,options){
  try{return builder(input,options);}
  catch(cause){
    const rec=input.rec;
    const error=new Error(`${builder.name}(input, {profile: ${JSON.stringify(options.profile)}}) failed for ${rec.id} (${input.kitRaw.family}): ${cause.message}`,{cause});
    error.cityxFailure={call:builder.name,profile:options.profile,id:rec.id,sourceId:rec.sourceId,kitFamily:input.kitRaw.family,rec,params:input.params,lay:input.lay};
    throw error;
  }
}

/**
 * Build the GFX2 projection. When rows are supplied this is a pure planner;
 * `outDir` adds the legacy generator's already-written cells and emits the
 * hp.gfx.cityx/1 dataset around them.
 */
export async function buildCityxGfx({region=CITYX_REGION,rows,roads=region.roads,alleys=region.alleys,areas=region.areas,water=region.waterAt,kits=loadKits(),materials=materialsDefault,streetRules=STREET_RULES,outDir=region.outDir,csvFile=region.csvFile,buildGeometry=true}={}){
  if(!rows){if(!csvFile)throw Error('buildCityxGfx requires rows or region.csvFile');rows=enrichSourceIdentity(loadCityx(csvFile).records,csvFile);}
  else if(csvFile)rows=enrichSourceIdentity(rows,csvFile);
  const seen=new Map(),input=[];
  for(const row of rows){
    const rec={...row,sourceId:row.sourceId||row.id,sourceGeometrySha256:row.sourceGeometrySha256||sha(stableText(row.footprint))};
    const key=rec.id+':'+sha(stableText(rec.footprint)).slice(0,16);if(seen.has(key))continue;seen.set(key,rec);
    rec.ownership=region.ownership(rec);if(rec.ownership==='core')continue;
    input.push(rec);
  }
  input.sort((a,b)=>String(a.id).localeCompare(String(b.id))||a.sourceGeometrySha256.localeCompare(b.sourceGeometrySha256));
  const prepared=prepare(input,kits);
  const result=assign(prepared,kits.variants);
  const global=prepared.map((r,i)=>({...r,...result[i]}));
  const coreCount=44056,nonCore=global.filter(r=>r.src!=='band').sort((a,b)=>String(a.id).localeCompare(String(b.id))||a.sourceGeometrySha256.localeCompare(b.sourceGeometrySha256));
  const nonCoreIndex=new Map(nonCore.map((r,i)=>[r.id+':'+r.sourceGeometrySha256,coreCount+1+i]));
  const plans=[],lodInputs=[];
  for(let i=0;i<global.length;i++){
    const r=global[i],a=result[i],params=variantOf(kits.variants[a.kit],r.variantSeed,a.k,r.ctx),rawKit=kits.raw[a.kit];
    if(!r.type.kitted||!rawKit)continue;
    const fadeIndex=r.src==='band'&&Number.isInteger(r.index)?r.index+1:nonCoreIndex.get(r.id+':'+r.sourceGeometrySha256);
    const rec=asRecord(r,fadeIndex-1,fadeIndex,r.ownership);rec.type=r.type;rec.kit=rawKit.family;rec.variantSeed=r.variantSeed;rec.ctx=r.ctx;rec.frontEdge=r.frontEdge;rec.front=r.front;rec.frontage=r.frontage;rec.streetWidth=Number.isFinite(r.frontDistance)?Math.max(1,2*r.frontDistance):10;rec.groundHeight=0;
    const lay=heightsFor(rec,layout(rec,rawKit,params));const cardKeys=[...new Set(cardSurfaces({rec,kitRaw:rawKit,params,lay},{catalog:materials}).map(s=>s.key))].sort();
    plans.push({rec,assigned:a,params,rawKit,lay,fadeIndex,cardKeys});
  }
  const cardInputs=plans.map(p=>({rec:p.rec,kitRaw:p.rawKit,params:p.params,lay:p.lay,paints:kits.paints}));
  const cards=await planCards({inputs:cardInputs,materials});
  const diagnostics={haloMeters:60,assignment:assignmentGate(plans.map(p=>({...p.rec,type:{...p.rec.type,kitted:true}})),plans.map(p=>p.assigned),kits.variants),families:{},renderStyles:{},records:plans.length,sourceRows:input.length};
  for(const p of plans){diagnostics.families[p.rec.type.family]=(diagnostics.families[p.rec.type.family]||0)+1;const rs=p.rec.type.legacy?.rsName||'CIVIC';diagnostics.renderStyles[rs]=(diagnostics.renderStyles[rs]||0)+1;}
  const byCell=new Map();
  for(const p of plans)for(const key of tileFor(p.rec,region)){const a=byCell.get(key)||[];a.push(p);byCell.set(key,a);}
  if(!outDir){
    const geometry=[];
    if(buildGeometry)for(const p of plans){const inRec={rec:p.rec,kitRaw:p.rawKit,params:p.params,lay:p.lay,paints:kits.paints,catalog:materials};geometry.push({id:p.rec.id,lod1T3:buildKitLod(buildLod1Chunks,inRec,{profile:'T3',cards,catalog:materials}),lod1T1:buildKitLod(buildLod1Chunks,inRec,{profile:'T1',cards,catalog:materials}),lod2:buildKitLod(buildLod2Chunks,inRec,{profile:'T1',catalog:materials})});}
    return {schema:CITYX_GFX_SCHEMA,region:{tile:region.tile,bounds:region.bounds,coreRadius:region.coreRadius,bandRadius:region.bandRadius},coreCount:44056,plan:plans.map(p=>stripPlanRecord(p.rec,p.assigned,p.params,p.lay,p.fadeIndex,p.cardKeys)),cards,diagnostics,geometry,rows:input,roads,alleys,areas,water,streetRules,haloMeters:60};
  }
  const legacy=readLegacy(outDir);if(legacy.length!==104)throw Error('CITYX legacy output must contain 104 cells before GFX2: '+legacy.length);
  const tiles=[],sidecars=[];const allHashes=[];
  for(const {file,bytes}of legacy){
    const cell=JSON.parse(gunzipSync(bytes));const entries=(byCell.get(cell.key)||[]).sort((a,b)=>a.fadeIndex-b.fadeIndex||a.rec.id.localeCompare(b.rec.id));
    if(buildGeometry!==true)throw Error('Cell output requires actual XB2 LOD1 T3/T1 and LOD2 buffers');
    const lite=[],full=[];for(const p of entries){const inputRec={rec:p.rec,kitRaw:p.rawKit,params:p.params,lay:p.lay,paints:kits.paints,catalog:materials};
      const l1=buildKitLod(buildLod1Chunks,inputRec,{profile:'T1',cards,catalog:materials}),f1=buildKitLod(buildLod1Chunks,inputRec,{profile:'T3',cards,catalog:materials}),l2=buildKitLod(buildLod2Chunks,inputRec,{profile:'T1',catalog:materials});
      const encodeLod=(lod)=>({id:lod.id,tris:lod.tris,bytes:lod.bytes,chunks:lod.chunks.map(c=>chunkJSON(c,p.cardKeys))});
      lite.push({id:p.rec.id,plan:stripPlanRecord(p.rec,p.assigned,p.params,p.lay,p.fadeIndex,p.cardKeys),data:encodeLod(l1),lod2:encodeLod(l2)});
      full.push({id:p.rec.id,data:encodeLod(f1)});
    }
    const cardKeys=[...new Set(entries.flatMap(p=>p.cardKeys))].sort();
    const kit={plan:lite.map(e=>e.plan),lod1:{profile:'T1',entries:lite.map(e=>e.data)},lod2:{profile:'T1',entries:lite.map(e=>e.lod2)},cardKeys};
    const next={...cell,kit};const outBytes=writeJSONGz(path.join(outDir,file),next);const liteSig=stableText(kit.lod1.entries),fullSig=stableText(full.map(x=>x.data));
    let fullFile,fullSha256,fullBytes;if(liteSig!==fullSig){fullFile=file.replace('.json.gz','.full.json.gz');const fb=writeJSONGz(path.join(outDir,fullFile),{lod1:{profile:'T3',entries:full}});fullSha256=sha(fb);fullBytes=fb.length;sidecars.push(fullFile);}
    const costs=[0,1,2,3].map(t=>{const source=t===0?kit.lod2.entries:kit.lod1.entries;const c=profileCost(source);return {...c,triangles:c.triangles,bytes:c.bytes};});
    const profileCosts=Object.fromEntries(['T3','T2','T2M','T1','T0'].map(p=>[p,{...costs[p==='T3'?3:p==='T2'?2:p==='T2M'?2:p==='T1'?1:0]}]));
    const t={key:cell.key,x:cell.x,z:cell.z,file,sha256:sha(outBytes),downloadBytes:outBytes.length,tierCosts:costs,profileCosts,fullFile,fullSha256,fullBytes};
    tiles.push(t);allHashes.push({file,sha256:t.sha256,fullFile,fullSha256});
  }
  const counts={};for(const p of plans){counts[p.rec.type.family]=(counts[p.rec.type.family]||0)+1;}
  const manifest={schema:CITYX_GFX_SCHEMA,region:{tile:region.tile,bounds:region.bounds,coreRadius:region.coreRadius,bandRadius:region.bandRadius},tiles,sidecars:sidecars.length,sources:{csvSha256:csvFile&&fs.existsSync(csvFile)?sha(fs.readFileSync(csvFile)):null,legacyManifestSha256:fs.existsSync(path.join(outDir,'manifest.json'))?sha(fs.readFileSync(path.join(outDir,'manifest.json'))):null,tools:{builder:sha(fs.readFileSync(new URL('./cityx_build.mjs',import.meta.url))),schema:sha(fs.readFileSync(new URL('./cityx_schema.mjs',import.meta.url)))}},histograms:{families:counts,renderStyles:diagnostics.renderStyles},e6:{haloMeters:60,relief:{broadAmplitude:3,maxRise:4.8,clearance:24,fade:60,grid:15},stride:{'4,2':4,'5,5':8},signs:{cell:4,neighbourhood:8,minDistance:55},awnings:{streetRulesSha256:sha(stableText(streetRules))}},diagnostics:{...diagnostics,cardCoverage:cards.coverage,cardGate:cards.gate},legacyKeys:['key','x','z','buildings','props','junctions','meshes','fronts','alleys','nav','kit']};
  fs.writeFileSync(path.join(outDir,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
  const checked=validateCityxGfx(manifest,{dir:outDir,deep:false});if(!checked.ok)throw Error('GFX2 schema: '+checked.errors.slice(0,5).join('; '));
  return manifest;
}

export async function planCityx(options={}){
  const region={...(options.region||CITYX_REGION)};delete region.outDir;delete region.csvFile;
  return buildCityxGfx({...options,region,outDir:undefined,buildGeometry:false});
}
