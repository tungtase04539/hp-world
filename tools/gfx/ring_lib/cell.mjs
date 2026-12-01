// Thin adapter around b1. It owns no alternate geometry, packing or LOD policy.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {createHash} from 'node:crypto';
import {gunzipSync,gzipSync} from 'node:zlib';
import {buildCityxGfx} from '../cityx_build.mjs';
import {decodeCityxDocument} from '../cityx_schema.mjs';
import {resolveRingRegion} from '../ring_regions.mjs';
import {loadKits,prepare} from '../xb1_lib/data.mjs';
import {shape} from '../xb1_lib/geometry.mjs';
import {frontage,roadIndex} from '../../../js/gfx/kits/signature.js';
import {layout} from '../../../js/gfx/kits/grammar.js';
import {variantOf} from '../../../js/gfx/kits/variant.js';
import {planCards} from '../bake_kit_cards.mjs';
import {cardSurfaces} from '../../../js/gfx/kits/cards.js';
import {cellMix} from '../xb1_lib/cellmix.mjs';
import policy from '../../../content/gfx/cell_mix.json' with {type:'json'};
import materials from '../../../content/gfx/materials.json' with {type:'json'};
import {readHalo,readRows} from './stream.mjs';

const sha=v=>createHash('sha256').update(v).digest('hex');
// Resolve absent survey dimensions before either the collision tuples or b1's
// plan sees them. Keep complete source rows untouched (including their bytes).
function dimensions(row,kits){
  const validFloors=Number.isInteger(row.floors)&&row.floors>=1,validHeight=Number.isFinite(row.height)&&row.height>0;
  if(validFloors&&validHeight)return row;
  let floors=validFloors?row.floors:Number.isFinite(row.height)?Math.max(1,Math.min(60,Math.round(row.height/3.2))):null;
  if(validHeight)return {...row,floors};
  // Reuse the class kit's existing storeys, rather than inventing another
  // eave rule. Missing floor counts use that class's sampled layout default.
  const rec=prepare([{...row,floors}],kits)[0],raw=kits.raw[rec.type.kit],variant=kits.variants[rec.type.kit];
  let lay;
  if(raw&&variant){
    const params=variantOf(variant,rec.variantSeed,0,rec.ctx);
    lay=layout(rec,raw,params);
    floors??=1+lay.storeys.upper.length;
  }
  floors??=1;
  return {...row,floors,height:Number.isFinite(lay?.eave)&&lay.eave>0?lay.eave:floors*3.2};
}
export function planInput(plan,row,kits=loadKits()){
  row=dimensions(row,kits);
  const rec={...row,index:plan.fadeIndex-1,fadeIndex:plan.fadeIndex,kit:plan.kit,type:prepare([row],kits)[0].type,ctx:plan.variant.ctx,variantSeed:prepare([row],kits)[0].variantSeed};
  // b1 removes exact duplicate boundary vertices in geometry only. Reproduce
  // that existing adapter for the card planner, retaining the source footprint.
  const clean=[];for(const p of rec.footprint){const q=clean.at(-1);if(!q||q[0]!==p[0]||q[1]!==p[1])clean.push(p);}
  if(clean.length>2&&clean[0][0]===clean.at(-1)[0]&&clean[0][1]===clean.at(-1)[1])clean.pop();
  const front=rec.footprint[rec.frontEdge??0];rec.frontEdge=Math.max(0,clean.findIndex(p=>p[0]===front?.[0]&&p[1]===front?.[1]));rec.footprint=clean;
  rec.edgeRoles=clean.map(p=>row.edgeRoles?.[row.footprint.indexOf(p)]??'side');
  const raw=kits.raw[plan.kit],params=variantOf(kits.variants[plan.kit],rec.variantSeed,plan.variant.k,plan.variant.ctx),lay=layout(rec,raw,params);
  lay.eave=plan.eave; // copy b1's actual height adapter, not a new height rule
  if(Number.isFinite(row.height)&&Math.abs(lay.storeys.ground+lay.storeys.upper.reduce((a,b)=>a+b,0)-lay.eave)>1e-6){const ground=Math.min(4.2,Math.max(3.6,lay.storeys.ground)),floors=rec.floors;lay.storeys={...lay.storeys,ground,upper:Array.from({length:Math.max(0,floors-1)},()=>floors>1?Math.max(.2,(row.height-ground)/(floors-1)):row.height)};}
  return {rec,kitRaw:raw,params,lay,paints:kits.paints};
}

export async function measureCell({key,rows,region,out,retain=false}){
  const start=performance.now(),kits=loadKits();
  rows=rows.map(row=>dimensions(row,kits));
  const [x,z]=key.split(',').map(Number),own=rows.filter(r=>r.cells?.includes(key));
  const cell={key,x,z,buildings:own.map(r=>[r.footprint,r.height,0,0xd0c0a0,0x888888,r.seed16??0]),props:[],junctions:[],meshes:{},fronts:own.map(r=>[r.frontEdge,0,0,Number.isFinite(r.frontDistance)?r.frontDistance:-1,-1]),alleys:[],nav:[]};
  fs.mkdirSync(out,{recursive:true});
  let result;
  try{result=await buildCityxGfx({region,rows,outDir:out,baseCells:[cell]});}
  catch(e){e.ringFailure={key,call:'buildCityxGfx({region, rows: halo, outDir, baseCells: [cell]})',message:e.message,details:fs.existsSync(path.join(out,'failures.json'))?JSON.parse(fs.readFileSync(path.join(out,'failures.json'))):null};throw e;}
  const tile=result.tiles[0],main=fs.readFileSync(path.join(out,tile.file)),doc=JSON.parse(gunzipSync(main)),decoded=decodeCityxDocument(doc),cards=JSON.parse(gunzipSync(fs.readFileSync(path.join(out,'cards.json.gz'))));
  const byId=new Map(own.map(r=>[r.id,r])),reps=[];
  for(const p of decoded.kit.plan){const row=byId.get(p.id);if(!row)throw Error('b1 emitted foreign plan '+p.id);reps.push({plan:p,row});}
  const inputs=reps.map(r=>planInput(r.plan,r.row,kits)),ownCards=await planCards({inputs,materials});
  const memory=process.memoryUsage(),profiles={};
  for(const [p,c]of Object.entries(tile.profileCosts))profiles[p]={calls:c.calls,tris:c.triangles,geometryBytes:c.geometryBytes,faceBytes:c.faceBytes,allocatedBytes:c.bytes,fallbackBytes:c.cardBytes};
  const mix=cellMix(prepare(own,kits),policy).filter(r=>r.cell===key).map(({nonSmall,...r})=>r);
  const measurements={key,records:decoded.kit.plan.length,sourceRecords:own.length,profiles,mainGzipBytes:main.length,fullSidecarGzipBytes:tile.fullBytes??0,payloadSha256:sha(main),fullSha256:tile.fullSha256??null,sharedCardGzipBytes:result.sharedCards.downloadBytes,fallbackBytes:result.sharedCards.fallbackBytes,cardCoverage:ownCards.coverage,mix,geometryCuts:result.diagnostics.geometryCuts,ms:performance.now()-start,heapBytes:memory.heapUsed,rssBytes:memory.rss,peakRSSKiB:process.resourceUsage().maxRSS};
  // Each surface key carries real dimension extrema plus the actual input that
  // attained them. Only compact plans/keys survive after the payload is measured.
  // A layer's dimensions aggregate every matching surface in this cell. Keep
  // the few plans that actually attain each extrema so the whole-ring plan can
  // reproduce those dimensions without retaining every building/footprint.
  const byIndex=new Map(inputs.map((input,i)=>[input.rec.index,i])),keyRefs=new Map();
  for(const [i,input] of inputs.entries())for(const s of cardSurfaces(input,{catalog:materials})){
    const d={w:s.bayWidthM,h:s.storeyHeightM},old=keyRefs.get(s.key);
    if(!old)keyRefs.set(s.key,{maxW:i,maxH:i,minW:i,minH:i,values:{maxW:d.w,maxH:d.h,minW:d.w,minH:d.h}});
    else for(const [name,value] of [['maxW',d.w],['maxH',d.h],['minW',d.w],['minH',d.h]]){
      const better=name.startsWith('max')?value>old.values[name]:value<old.values[name];
      if(better){old.values[name]=value;old[name]=i;}
    }
  }
  const needed=new Set();
  const layers=ownCards.sets.flatMap(s=>s.layers.map(l=>{
    const rep=byIndex.get(l.representative.index);if(rep!==undefined)needed.add(rep);
    const refs=keyRefs.get(l.key)??{maxW:rep,maxH:rep,minW:rep,minH:rep};
    for(const i of Object.values(refs).filter(Number.isInteger))needed.add(i);
    return {...l,rep,refs:{maxW:refs.maxW,maxH:refs.maxH,minW:refs.minW,minH:refs.minH}};
  }));
  const selected=[...needed].sort((a,b)=>a-b),remap=new Map(selected.map((i,n)=>[i,n]));
  for(const l of layers){l.rep=remap.get(l.rep);for(const k of Object.keys(l.refs))l.refs[k]=remap.get(l.refs[k]);}
  const compact={schema:'hp.gfx.ring-cell/1',...measurements,layers,reps:selected.map(i=>reps[i])};
  if(!retain)for(const f of fs.readdirSync(out))fs.rmSync(path.join(out,f),{recursive:true,force:true});
  return compact;
}

export async function processCell({key,rowsDir,contextDir,ringData,workDir,retain=false}){
  const rows=(await readHalo(rowsDir,key)).filter(r=>r.eligibleRing),contexts=new Map();
  const neighbourKeys=new Set(rows.map(r=>r.cells[0]));
  for(const k of neighbourKeys)for await(const c of readRows(path.join(contextDir,k+'.ndjson')))contexts.set(c.id,{...contexts.get(c.id),...c});
  for(const row of rows){Object.assign(row,contexts.get(row.id)??{});if(row.frontDistance===null)row.frontDistance=Infinity;}
  const region=resolveRingRegion({ringData});
  return measureCell({key,rows,region,out:workDir,retain});
}

export async function measureFixture(){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'xb8c1-cell-'));
  try{
    const footprint=[[2000,0],[2005,0],[2005,12],[2000,12]],region=resolveRingRegion({roads:{roads:[],alleys:[],areas:[]},water:[],features:{landuse:[]}}),row={id:'fixture',src:'ring',footprint,...shape(footprint),floors:3,height:10.5,tags:{},rb:null,lm:false,ring:'ringA',cells:['4,0'],seed16:1};
    Object.assign(row,frontage(row,roadIndex([])));row.edgeRoles=footprint.map((_,i)=>i===row.frontEdge?'front':'side');
    const small=await buildCityxGfx({region,rows:[row],buildGeometry:true});
    const measured=await measureCell({key:'4,0',rows:[row],region,out:dir});
    return {...measured,parity:small.plan.length===measured.records&&small.geometry[0].lod2.tris<=measured.profiles.T0.tris};
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
}
