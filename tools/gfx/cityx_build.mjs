import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {CITYX_TILE,CITYX_CORE,CITYX_BOUNDS,cityxInBounds,cityxLodRecords,cityxBudget} from '../../js/cityx_policy.js';
import {CITYX_ROADS,CITYX_ALLEYS,CITYX_AREAS} from '../data/cityx_osm.mjs';
import {rules as TYPE_RULES} from '../../js/gfx/kits/types.js';
import {loadCore,loadKits,prepare} from './xb1_lib/data.mjs';
import {assign,gate as assignmentGate,roadIndex,frontage} from '../../js/gfx/kits/signature.js';
import {variantOf} from '../../js/gfx/kits/variant.js';
import {layout} from '../../js/gfx/kits/grammar.js';
import {buildLod1Chunks,mergeLod1Cells} from '../../js/gfx/kits/lod1.js';
import {assembleBuilding} from '../../js/gfx/kits/assemble.js';
import {buildLod2Chunks} from '../../js/gfx/kits/lod2.js';
import {cardSurfaces,fallbackPixels} from '../../js/gfx/kits/cards.js';
import {planCards} from '../gfx/bake_kit_cards.mjs';
import {validateCityxGfx,CITYX_GFX_SCHEMA,cityxPacker,decodeCityxDocument} from './cityx_schema.mjs';
import materialsDefault from '../../content/gfx/materials.json' with {type:'json'};
import {STREET_RULES} from '../../js/gfx/street/street_data.js';
import {CITYX_ROADS as REGION_ROADS,CITYX_ALLEYS as REGION_ALLEYS,CITYX_AREAS as REGION_AREAS} from '../data/cityx_osm.mjs';
import {shape,landmarkTest} from './xb1_lib/geometry.mjs';
import {LM_POLY} from '../../js/landmark_polys.js';
import {pointInPoly} from '../bgeom.mjs';
import {GFX2_RELIEF,GFX2_STRIDES,tileSurfaces} from '../cityx_detail.mjs';
import {isWater as terrainWater} from '../../js/terrain.js';

export const CITYX_TYPES=Object.freeze(Object.fromEntries(Object.entries(TYPE_RULES.legacyByFamily).map(([k,v])=>[k,Object.freeze({...v})])));
const sha=b=>createHash('sha256').update(b).digest('hex');
const stableText=v=>JSON.stringify(v,(k,x)=>x&&typeof x==='object'&&!Array.isArray(x)&&!(x instanceof Uint8Array)&&!(x instanceof Float32Array)&&!(x instanceof Uint16Array)&&!(x instanceof Uint32Array)?Object.fromEntries(Object.entries(x).sort(([a],[b])=>a.localeCompare(b))):x);
const finite=x=>Number.isFinite(x);
const cellKey=(x,z)=>`${Math.floor(x/CITYX_TILE)},${Math.floor(z/CITYX_TILE)}`;

// Spend the download allowance on visible street fronts and prominent buildings.
// Ranking depends only on source geometry/context; stable IDs break exact ties.
export const CITYX_LOD1_SHARE=1/256;
export function cityxLod1Importance(rec){
  const distance=Number.isFinite(rec.frontDistance)?rec.frontDistance:Infinity;
  return [rec.lm?1:0,rec.height>=30?1:0,['p','s'].includes(rec.streetClass)&&distance<=12?1:0,
    distance<=12?1:0,rec.height,rec.frontage||0,-Math.min(distance,1000)];
}
export function selectCityxLod1(records,share=CITYX_LOD1_SHARE){
  const ranked=records.slice().sort((a,b)=>{const A=cityxLod1Importance(a),B=cityxLod1Importance(b);for(let i=0;i<A.length;i++)if(A[i]!==B[i])return B[i]-A[i];return a.id<b.id?-1:a.id>b.id?1:0;});
  return new Set(ranked.slice(0,Math.ceil(ranked.length*share)).map(r=>r.id));
}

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
    // Collection already decided ownership from the original source ring.
    // Road clipping may move its centroid across the seam or outer boundary.
    if(record?.sourceExact&&record.cells?.length)return true;
    const x=Array.isArray(point)?point[0]:point.x,z=Array.isArray(point)?point[1]:point.z,r=Math.hypot(x,z);
    if(!cityxInBounds(x,z)||r<CITYX_CORE)return false;
    if(record?.src==='band')return r<=1750;
    return r>1750;
  },
  ownership(record){
    if(record.sourceExact&&record.src!=='band')return 'cityx';
    const r=Math.hypot(record.cx,record.cz);
    return r<CITYX_CORE?'core':record.src==='band'&&r<=1750?'rb-band':r<=1750?'rb-band':'cityx';
  },
  roadEmission({roads=REGION_ROADS,alleys=REGION_ALLEYS,areas=REGION_AREAS}={}){return {roads,alleys,areas};},
  waterAt(x,z){return terrainWater(x,z);},
  landuseAt(x,z){const area=REGION_AREAS.find(a=>pointInPoly(a.pts,x,z));return area?.landuse??({2:'green',3:'brownfield',4:'parking'}[area?.kind]??null);}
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
const pick=(value,keys)=>Object.fromEntries(keys.filter(key=>key in value).map(key=>[key,value[key]]));
function compactFaces(faces){
  const cell=v=>pick(v,['fullRect','hash','floor','bay','night','glow','tint','fx','depth']);
  return faces.map(f=>({metric:f.metric,depth:f.depth,cells:f.cells.map(cell),
    patches:f.patches?.map(v=>pick(v,['rect','bank','layer','repeat','wet','surface','lum'])),
    materials:f.materials?.map(v=>pick(v,['fullRect','albedo','metal','wet','rough','surface'])),
    displays:f.displays?.map(cell)}));
}
function chunkJSON(c){
  const out={};for(const [k,v]of Object.entries(c)){
    if(k==='paramGroups')continue;
    out[k]=k==='cardFaces'?compactFaces(v):ArrayBuffer.isView(v)?encode(v,k):v;
  }return out;
}
function compactPlan(p,cell){
  const r=stripPlanRecord(p.rec,p.assigned,p.params,p.lay,p.fadeIndex,p.cardKeys);
  // Geometry and all shader inputs are in the real kit buffers. Variant
  // parameters/layout can be reproduced from the pinned kit + seed/context.
  r.variant={k:p.assigned.k,seed:p.rec.variantSeed,ctx:p.rec.ctx};
  r.eave=p.lay.eave;
  delete r.layout;delete r.cardKeys;delete r.coreCount;delete r.source;
  delete r.sourceFootprint;
  r.buildingIndex=cell.buildings.findIndex(b=>JSON.stringify(b[0])===JSON.stringify(r.footprint));
  if(r.buildingIndex<0)throw Error('Collision/kit footprint mismatch '+r.id);
  delete r.footprint;return r;
}
function stripPlanRecord(r,assigned,params,lay,fadeIndex,cardKeys){
  const tags=r.tags?{class:r.tags.class||null,subtype:r.tags.subtype||null,building:r.tags.building||null}:null;
  return {id:r.id,sourceId:r.sourceId||r.id,src:r.src,source:r.src,ownership:r.ownership,coreCount:44056,sourceExact:!!r.sourceExact,sourceWktSha256:r.sourceWktSha256??null,sourceHeight:r.sourceHeight??null,sourceFloors:r.sourceFloors??null,sourceGeometrySha256:r.sourceGeometrySha256||null,
    footprint:r.footprint,sourceFootprint:r.sourceFootprint||r.footprint,height:r.height,floors:r.floors,area:r.area,width:r.width,rectFill:r.rectFill,longSide:r.longSide,
    cx:r.cx,cz:r.cz,tags,streetClass:r.streetClass||'',frontDistance:Number.isFinite(r.frontDistance)?r.frontDistance:null,frontEdge:r.frontEdge,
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
function cleanRing(P){
  // Last resort for exact duplicate boundary vertices only. A triangulator
  // cannot fix the 0/0 frame produced by LOD2's zero-length wall edge. The
  // source/collision polygon is retained; every affected ID is reported.
  const out=[];for(const p of P){const last=out.at(-1);if(!last||last[0]!==p[0]||last[1]!==p[1])out.push(p);}
  if(out.length>2&&out[0][0]===out.at(-1)[0]&&out[0][1]===out.at(-1)[1])out.pop();
  return out.length>=3?out:P;
}
function tileFor(r,region){
  const keys=Array.isArray(r.cells)&&r.cells.length?r.cells:[`${Math.floor(r.cx/region.tile)},${Math.floor(r.cz/region.tile)}`];
  return [...new Set(keys)].filter(k=>{const [x,z]=k.split(',').map(Number);return Number.isInteger(x)&&Number.isInteger(z)&&region.owns([r.cx,r.cz],r);});
}
function readLegacy(outDir){
  const files=fs.readdirSync(outDir).filter(f=>/^[-\d]+_[-\d]+\.json\.gz$/.test(f)).sort();
  return files.map(file=>({file,bytes:fs.readFileSync(path.join(outDir,file))}));
}
/** Exact identities captured at the accepted CSV/RB row, before geometry clipping. */
export function recordsFromGenerated({buildings,sourceRecords,tiles,groundAt,detail},region=CITYX_REGION){
  const core=loadCore(),index=roadIndex([...region.roads,...region.alleys.map(r=>({...r,c:'h'}))]),cells=new Map();
  for(const t of tiles)for(const b of t.buildings){const a=cells.get(b)||[];a.push(t.key);cells.set(b,a);}
  const records=[];
  for(const b of buildings){const source=sourceRecords.get(b);if(!source)throw Error('Missing accepted-row provenance');
    const geometry=shape(b[0]);let r;
    if(source.source==='band'){
      const rb=core.records[source.rbIndex];r={...rb,src:'band',ring:'band',sourceId:rb.id,footprint:b[0],sourceFootprint:rb.footprint,height:b[1],sourceGeometrySha256:sha(stableText(rb.footprint))};
    }else{
      const sourceHash=sha(stableText(source.originalFootprint)),footHash=sha(stableText(b[0]));
      r={src:'cityx',ring:'cityx',id:`cx:${source.uuid}:${sourceHash.slice(0,16)}:${footHash.slice(0,16)}`,sourceId:source.uuid,seed16:b[5],footprint:b[0],sourceFootprint:source.originalFootprint,
        sourceWktSha256:source.geometrySha256,sourceGeometrySha256:sourceHash,sourceHeight:source.height,sourceFloors:source.floors,
        height:source.height??b[1],floors:source.floors??Math.max(1,Math.round((b[1]-3.9)/3.3)+1),tags:source.tags,rb:null,wallColour:b[3],lm:!!landmarkTest(b[0],LM_POLY),frenchQuarter:false,landuse:null,rowInfo:null,...geometry};
      Object.assign(r,frontage(r,index));r.edgeRoles=b[0].map((_,i)=>i===r.frontEdge?'front':'side');
    }
    r.sourceExact=true;r.cells=cells.get(b)||[];r.oldCode=b[2];r.groundHeight=Math.max(...b[0].map(p=>groundAt(...p)));r.collision=b;
    records.push(r);
  }
  return records;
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
  try{const result=builder(input,options);for(const c of result.chunks){if(!c.positions.every(Number.isFinite)||!c.normals.every(Number.isFinite)||!c.index.every(i=>i>=0&&i<c.positions.length/3))throw Error('Non-finite geometry or invalid index');}return result;}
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
export async function buildCityxGfx({region=CITYX_REGION,rows,roads=region.roads,alleys=region.alleys,areas=region.areas,water=region.waterAt,kits=loadKits(),materials=materialsDefault,streetRules=STREET_RULES,outDir=region.outDir,csvFile=region.csvFile,buildGeometry=true,collected=null,baseCells=region.cells}={}){
  const emitted=region.roadEmission?.({roads,alleys,areas,region})||{};
  roads=emitted.roads??roads;alleys=emitted.alleys??alleys;areas=emitted.areas??areas;baseCells=emitted.cells??baseCells;
  const callbackRoadIndex=roads!==region.roads?roadIndex([...roads,...alleys.map(r=>({...r,c:'h'}))]):null;
  if(!rows){if(!csvFile)throw Error('buildCityxGfx requires rows or region.csvFile');const {generate}=await import('../gen_cityx.mjs');collected=await generate(csvFile,null,{collect:true,gfx2:true});rows=collected.gfxRecords;}
  const seen=new Map(),input=[];
  for(const row of rows){
    const rec={...row,sourceId:row.sourceId||row.id,sourceGeometrySha256:row.sourceGeometrySha256||sha(stableText(row.footprint))};
    const key=rec.id+':'+sha(stableText(rec.footprint)).slice(0,16);if(seen.has(key))continue;seen.set(key,rec);
    rec.landuse=region.landuseAt?.(rec.cx,rec.cz,rec)??rec.landuse;rec.water=!!water?.(rec.cx,rec.cz);
    if(callbackRoadIndex)Object.assign(rec,frontage(rec,callbackRoadIndex));
    rec.ownership=region.ownership(rec);if(rec.ownership==='core')continue;
    input.push(rec);
  }
  input.sort((a,b)=>String(a.id).localeCompare(String(b.id))||a.sourceGeometrySha256.localeCompare(b.sourceGeometrySha256));
  const prepared=prepare(input,kits);
  for(let i=0;i<prepared.length;i++)if(input[i].sourceExact&&input[i].src!=='band'){const sourceType=prepare([{...input[i],id:input[i].sourceId}],kits)[0];prepared[i]={...prepared[i],type:sourceType.type,ctx:sourceType.ctx};}
  const result=assign(prepared,kits.variants);
  const global=prepared.map((r,i)=>({...r,...result[i]}));
  const coreCount=44056,nonCore=global.filter(r=>r.src!=='band').sort((a,b)=>String(a.id).localeCompare(String(b.id))||a.sourceGeometrySha256.localeCompare(b.sourceGeometrySha256));
  const nonCoreIndex=new Map(nonCore.map((r,i)=>[r.id+':'+r.sourceGeometrySha256,coreCount+1+i]));
  const plans=[];
  for(let i=0;i<global.length;i++){
    const r=global[i],a=result[i],rawKit=kits.raw[a.kit];
    if(!r.type.kitted||!rawKit)continue;
    const params=variantOf(kits.variants[a.kit],r.variantSeed,a.k,r.ctx);
    const fadeIndex=r.src==='band'&&Number.isInteger(r.index)?r.index+1:nonCoreIndex.get(r.id+':'+r.sourceGeometrySha256);
    const rec=asRecord(r,fadeIndex-1,fadeIndex,r.ownership);rec.type=r.type;rec.kit=rawKit.family;rec.variantSeed=r.variantSeed;rec.ctx=r.ctx;rec.frontEdge=r.frontEdge;rec.front=r.front;rec.frontage=r.frontage;rec.streetWidth=Number.isFinite(r.frontDistance)?Math.max(1,2*r.frontDistance):10;rec.groundHeight=r.groundHeight??0;
    const clean=cleanRing(rec.footprint),frontPoint=rec.footprint[rec.frontEdge??0],frontEdge=Math.max(0,clean.findIndex(p=>p[0]===frontPoint?.[0]&&p[1]===frontPoint?.[1]));
    const geometryRec={...rec,footprint:clean,frontEdge,edgeRoles:clean.map(p=>rec.edgeRoles?.[rec.footprint.indexOf(p)]||'side')};const lay=heightsFor(geometryRec,layout(geometryRec,rawKit,params));const cardKeys=[...new Set(cardSurfaces({rec:geometryRec,kitRaw:rawKit,params,lay},{catalog:materials}).map(s=>s.key))].sort();
    plans.push({rec,geometryRec,assigned:a,params,rawKit,lay,fadeIndex,cardKeys});
  }
  const cardInputs=plans.map(p=>({rec:p.geometryRec,kitRaw:p.rawKit,params:p.params,lay:p.lay,paints:kits.paints}));
  const cards=await planCards({inputs:cardInputs,materials});
  const diagnostics={haloMeters:60,assignment:assignmentGate(plans.map(p=>({...p.rec,type:{...p.rec.type,kitted:true}})),plans.map(p=>p.assigned),kits.variants),families:{},renderStyles:{},records:plans.length,sourceRows:input.length};
  for(const p of plans){diagnostics.families[p.rec.type.family]=(diagnostics.families[p.rec.type.family]||0)+1;const rs=p.rec.type.legacy?.rsName||'CIVIC';diagnostics.renderStyles[rs]=(diagnostics.renderStyles[rs]||0)+1;}
  const byCell=new Map();
  for(const p of plans)for(const key of tileFor(p.rec,region)){const a=byCell.get(key)||[];a.push(p);byCell.set(key,a);}
  if(!outDir){
    const geometry=[];
    if(buildGeometry)for(const p of plans){const inRec={rec:p.geometryRec,kitRaw:p.rawKit,params:p.params,lay:p.lay,paints:kits.paints,catalog:materials};geometry.push({id:p.rec.id,lod1T3:buildKitLod(buildLod1Chunks,inRec,{profile:'T3',cards,catalog:materials}),lod1T1:buildKitLod(buildLod1Chunks,inRec,{profile:'T1',cards,catalog:materials}),lod2:buildKitLod(buildLod2Chunks,inRec,{profile:'T1',catalog:materials})});}
    return {schema:CITYX_GFX_SCHEMA,region:{tile:region.tile,bounds:region.bounds,coreRadius:region.coreRadius,bandRadius:region.bandRadius},coreCount:44056,plan:plans.map(p=>stripPlanRecord(p.rec,p.assigned,p.params,p.lay,p.fadeIndex,p.cardKeys)),cards,diagnostics,geometry,rows:input,roads,alleys,areas,water,streetRules,haloMeters:60,regionCallbacks:{landuse:true,water:true,roadEmission:!!region.roadEmission}};
  }
  fs.mkdirSync(outDir,{recursive:true});
  const legacy=baseCells?baseCells.map(c=>({file:`${c.x}_${c.z}.json.gz`,bytes:gzipSync(JSON.stringify(c))})):collected?readLegacy(path.resolve('content/cityx')):readLegacy(outDir);if(!baseCells&&legacy.length!==104)throw Error('CITYX legacy output must contain 104 cells before GFX2: '+legacy.length);
  const tiles=[],sidecars=[],failures=[],geometryCuts=[],profileTotals={},buildSourceHashes=Object.fromEntries([['builder','./cityx_build.mjs'],['schema','./cityx_schema.mjs'],['generator','../gen_cityx.mjs'],['detail','../cityx_detail.mjs'],['assemble','../../js/gfx/kits/assemble.js']].map(([k,f])=>[k,sha(fs.readFileSync(new URL(f,import.meta.url)))]));
  fs.writeFileSync(path.join(outDir,'build-audit.json'),JSON.stringify({records:plans.length,sourceRows:input.length,footprintWorkarounds:plans.filter(p=>p.rec.footprint.length!==p.geometryRec.footprint.length).map(p=>({id:p.rec.id,cells:p.rec.cells,reason:'exact duplicate boundary vertex',sourceVertices:p.rec.footprint.length,geometryVertices:p.geometryRec.footprint.length}))},null,2));
  const fallback=fallbackPixels(cards),fallbackBytes=Object.values(fallback.sets).reduce((n,set)=>n+Object.values(set).reduce((s,a)=>s+a.data.byteLength,0),0);
  const runtimeCards={catalog:cards,layerOf:key=>fallback.addresses.get(key)};
  const runtime={mode:'procedural-fallback',sets:Object.fromEntries(Object.entries(fallback.sets).map(([id,maps])=>[id,Object.fromEntries(Object.entries(maps).map(([name,image])=>[name,{...image,data:encode(image.data)}]))])),addresses:[...fallback.addresses].map(([key,a])=>[key,a.set,a.layer])};
  const sharedCards=writeJSONGz(path.join(outDir,'cards.json.gz'),{...cards,runtime});
  const propAssets=collected?.internals.createCityxPropAssets();
  for(const {file,bytes}of legacy){
    const cell=JSON.parse(gunzipSync(bytes)),entries=(byCell.get(cell.key)||[]).sort((a,b)=>a.fadeIndex-b.fadeIndex||a.rec.id.localeCompare(b.rec.id));
    const detailedIds=selectCityxLod1(entries.map(p=>p.rec));
    if(buildGeometry!==true)throw Error('Cell output requires actual XB2 LOD1 T3/T1 and LOD2 buffers');
    const lite=[],full=[],low=[];
    for(const p of entries){const inputRec={rec:p.geometryRec,kitRaw:p.rawKit,params:p.params,lay:p.lay,paints:kits.paints,catalog:materials};
      try{
        const assembly=assembleBuilding({...inputRec,profile:'T1',catalog:materials});
        const l1=buildKitLod(buildLod1Chunks,{...inputRec,assembly},{profile:'T1',cards:runtimeCards,catalog:materials}),f1=buildKitLod(buildLod1Chunks,inputRec,{profile:'T3',cards:runtimeCards,catalog:materials}),l2=buildKitLod(buildLod2Chunks,{...inputRec,assembly},{profile:'T1',catalog:materials});
        const detailed=detailedIds.has(p.rec.id);
        p.retainedLod=detailed?1:2;
        if(detailed){lite.push({id:p.rec.id,rec:p.rec,...l1});full.push({id:p.rec.id,rec:p.rec,...f1});}low.push({id:p.rec.id,rec:p.rec,...l2});
      }catch(error){failures.push({id:p.rec.id,cell:cell.key,error:error.message,fixture:error.cityxFailure});}
    }
    if(failures.some(f=>f.cell===cell.key)){fs.writeFileSync(path.join(outDir,'failures.json'),JSON.stringify(failures,null,2));continue;}
    const cardKeys=[...new Set(entries.flatMap(p=>p.cardKeys))].sort();
    const encodeLod=(list,profile)=>({profile,entries:mergeLod1Cells(list,{cellM:region.tile}).map(e=>({id:e.key,ids:e.ids,tris:e.chunk.tris,bytes:e.chunk.bytes,chunks:[chunkJSON(e.chunk)]}))});
    const kit={plan:entries.map(p=>({...compactPlan(p,cell),retainedLod:p.retainedLod})),lod1:encodeLod([...low,...lite],'T1'),lod2:encodeLod(low,'T1'),cardKeys};
    let fullLod=encodeLod([...low,...full],'T3');
    kit.lod1.levelById=Object.fromEntries(entries.filter(p=>p.retainedLod===1).map(p=>[p.rec.id,1]));fullLod.levelById=kit.lod1.levelById;
    geometryCuts.push({key:cell.key,policy:'importance-ranked per cell: landmark, height >=30m, main-road frontage <=12m, street frontage <=12m, height, frontage, distance, stable ID',requestedShare:CITYX_LOD1_SHARE,built:entries.length,retainedLod1:entries.filter(p=>p.retainedLod===1).length,cutIdsSha256:sha(entries.filter(p=>p.retainedLod===2).map(p=>p.rec.id).sort().join('\n'))});
    if(cell.meshes.buildings){kit.legacyNight={aFac:cell.meshes.buildings.aFac,aFp:cell.meshes.buildings.aFp};if(entries.some(p=>p.rec.src==='band'))kit.legacyBand=cell.meshes.buildings;delete cell.meshes.buildings;}
    // Collision tuples and protected roads/band/mall remain in their legacy slots.
    // Replacement kit buffers own building rendering; do not download both walls.
    if(collected){
      const t=collected.tiles.find(t=>t.key===cell.key),{detail,groundAt,fronts,internals}=collected;
      t.fronts=t.buildings.map(b=>{const f=fronts.get(b);return [f.edge,f.source,f.rc,Number.isFinite(f.distance)?Math.round(f.distance*100)/100:-1,f.sign];});
      tileSurfaces(t,detail,region.tile);
      for(let i=0;i<3600;i++){const x=t.meshes.ground.position[i*3],z=t.meshes.ground.position[i*3+2],nx=detail.height(x-15,z)-detail.height(x+15,z),nz=detail.height(x,z-15)-detail.height(x,z+15),length=Math.hypot(nx,30,nz);t.meshes.ground.normal.splice(i*3,3,nx/length,30/length,nz/length);}
      for(let i=3;i<3600*4;i+=4)t.meshes.ground.aFp[i]=1;
      const legacyGround=cell.meshes.ground,actual=internals.pack(t.meshes.ground);
      // Keep the non-grid surfaces and indices byte-preserved. GFX2 changes only
      // the first 900 regular terrain quads; the same grid supplies contact.
      for(const k of ['position','normal','color','aFac','aFp']){const old=legacyGround[k],next=actual[k];if(!old||!next)continue;const A=Buffer.from(old.data,'base64'),B=Buffer.from(next.data,'base64'),n=3600*old.size*globalThis[old.type].BYTES_PER_ELEMENT;B.copy(A,0,0,n);legacyGround[k]={...old,data:A.toString('base64')};}
      cell.fronts=t.fronts;
      const dressing=internals.buffer();for(const b of t.buildings){const f=fronts.get(b),start=dressing.position.length;if(f.sign>=0||f.awning)internals.signFace(dressing,b,f);const base=Math.max(...b[0].map(p=>groundAt(...p)));for(let i=start+1;i<dressing.position.length;i+=3)dressing.position[i]+=base-2;}
      if(dressing.index.length)cell.meshes.fronts=internals.pack(dressing);
      kit.frontPolicy=t.buildings.map(b=>{const r=detail.records.get(b),f=fronts.get(b);return {id:r.id,sign:f.sign,awning:!!f.awning,family:r.type.family,kit:r.type.kit,streetClass:r.streetClass,distance:Number.isFinite(f.distance)?f.distance:null,edge:f.edge,groundUse:r.groundUse||'retail'};});
      kit.propGround=cell.props.map(p=>groundAt(p[0],p[1]));
      kit.avenue={...detail.avenue,impossible:detail.avenue.impossible.filter(p=>p.x>=cell.x*region.tile&&p.x<=(cell.x+1)*region.tile&&p.z>=cell.z*region.tile&&p.z<=(cell.z+1)*region.tile)};
    }
    const meshCost={triangles:0,bytes:0,calls:0};
    for(const g of Object.values(cell.meshes)){meshCost.calls++;meshCost.triangles+=Buffer.from(g.index.data,'base64').length/globalThis[g.index.type].BYTES_PER_ELEMENT/3;for(const v of Object.values(g))meshCost.bytes+=Buffer.from(v.data,'base64').length;}
    const profileCosts={};
    for(const [profile,tier]of [['T3',3],['T2',2],['T2M',2],['T1',1],['T0',0]]){
      let props=cityxLodRecords(cell.props,tier);const stride=tier===0?GFX2_STRIDES[cell.key]:0;if(stride){const counts=[0,0,0];props=props.filter(p=>counts[p[2]]++%stride===0);}
      const pc=propAssets?collected.internals.cityxPropCost(props,propAssets.geometries):{triangles:0,bytes:0,calls:0};
      const lod=profile==='T0'?kit.lod2:profile==='T3'||profile==='T2'?fullLod:kit.lod1,kc=profileCost(lod.entries),calls=lod.entries.reduce((n,e)=>n+e.chunks.length,0);
      const geometryBytes=meshCost.bytes+pc.bytes+kc.bytes;
      const faceBytes=lod.entries.flatMap(e=>e.chunks).reduce((n,c)=>{if(!c.cardFaces?.length)return n;const texels=c.cardFaces.reduce((s,f)=>s+3+6*f.cells.length+5*(f.patches?.length||0)+4*(f.materials?.length||0)+6*(f.displays?.length||0),0),width=Math.min(1024,Math.max(1,texels));return n+width*Math.max(1,Math.ceil(texels/width))*16;},0);
      profileCosts[profile]={triangles:meshCost.triangles+pc.triangles+kc.triangles,calls:meshCost.calls+pc.calls+calls,bytes:geometryBytes+faceBytes,geometryBytes,faceBytes,cardBytes:fallbackBytes,residentBytes:geometryBytes+faceBytes+fallbackBytes,transientBytes:2*(geometryBytes+faceBytes),props:props.length,stride:stride||1};
      profileTotals[profile]=(profileTotals[profile]||0)+geometryBytes;
    }
    const next={...cell,kit},packer=cityxPacker(),packed=packer.document(next),baseCounts=packer.counts(),outBytes=writeJSONGz(path.join(outDir,file),packed),liteSig=stableText(kit.lod1.entries),fullSig=stableText(fullLod.entries);
    let fullFile,fullSha256,fullBytes;if(liteSig!==fullSig){fullFile=file.replace('.json.gz','.full.json.gz');const fb=writeJSONGz(path.join(outDir,fullFile),packer.document({lod1:fullLod},baseCounts));fullSha256=sha(fb);fullBytes=fb.length;sidecars.push(fullFile);}
    tiles.push({key:cell.key,x:cell.x,z:cell.z,file,sha256:sha(outBytes),downloadBytes:outBytes.length,tierCosts:['T0','T1','T2','T3'].map(p=>profileCosts[p]),profileCosts,fullFile,fullSha256,fullBytes});
    console.log('GFX2',cell.key,entries.length,outBytes.length,fullBytes||0);
  }
  propAssets?.dispose();
  if(failures.length)throw Error(`${failures.length} CITYX LOD failures; see failures.json`);

  const counts={};for(const p of plans){counts[p.rec.type.family]=(counts[p.rec.type.family]||0)+1;}
  const manifest={schema:CITYX_GFX_SCHEMA,region:{tile:region.tile,bounds:region.bounds,coreRadius:region.coreRadius,bandRadius:region.bandRadius},tiles,sidecars:sidecars.length,sources:{csvSha256:csvFile&&fs.existsSync(csvFile)?sha(fs.readFileSync(csvFile)):sha(stableText(input)),legacyManifestSha256:sha(fs.readFileSync(path.resolve('content/cityx/manifest.json'))),tools:buildSourceHashes},histograms:{families:counts,renderStyles:diagnostics.renderStyles},e6:{regionCallbacks:{landuse:!!region.landuseAt,water:!!water,roadEmission:!!region.roadEmission},geometryCut:{policy:'importance-per-cell/1',share:CITYX_LOD1_SHARE,footprintWorkarounds:plans.filter(p=>p.rec.footprint.length!==p.geometryRec.footprint.length).length},haloMeters:60,relief:{broadAmplitude:3,maxRise:4.8,clearance:24,fade:60,grid:15},stride:{'4,2':4,'5,5':8},signs:{cell:4,neighbourhood:8,minDistance:55},awnings:{streetRulesSha256:sha(stableText(streetRules))}},sharedCards:{file:'cards.json.gz',sha256:sha(sharedCards),downloadBytes:sharedCards.length,fallbackBytes,plannedProfiles:cards.profiles},diagnostics:{...diagnostics,footprintWorkarounds:plans.filter(p=>p.rec.footprint.length!==p.geometryRec.footprint.length).map(p=>({id:p.rec.id,cells:p.rec.cells,reason:'exact duplicate boundary vertex causes 0/0 LOD2 wall frame',sourceVertices:p.rec.footprint.length,geometryVertices:p.geometryRec.footprint.length})),cardCoverage:cards.coverage,cardGate:cards.gate,geometryCuts,profileTotals},legacyKeys:['key','x','z','buildings','props','junctions','meshes','fronts','alleys','nav','kit']};
  fs.writeFileSync(path.join(outDir,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
  const totalGzip=fs.readdirSync(outDir).filter(f=>/\.json\.gz$/.test(f)).reduce((n,f)=>n+fs.statSync(path.join(outDir,f)).size,0);
  if(totalGzip>60*1048576)throw Error(`CITYX GFX2 download cap exceeded: ${totalGzip} bytes; per-cell sizes are in manifest.json`);
  const checked=validateCityxGfx(manifest,{dir:outDir,deep:false});if(!checked.ok)throw Error('GFX2 schema: '+checked.errors.slice(0,5).join('; '));
  return manifest;
}

export async function planCityx(options={}){
  const region={...(options.region||CITYX_REGION)};delete region.outDir;delete region.csvFile;
  return buildCityxGfx({...options,region,outDir:undefined,buildGeometry:false});
}
