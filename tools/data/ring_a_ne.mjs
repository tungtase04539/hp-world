// R1b: offline NE inventories and retained XB8c1 cells. No runtime admission.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads';
import {readRing,contentSha,R,TILE,sectorKey} from './ring_common.mjs';
import {partitionRing} from '../gfx/ring_scale.mjs';
import {processCell} from '../gfx/ring_lib/cell.mjs';
import {runCellQueue,compare,atomicJson,atomicWrite} from '../gfx/ring_lib/stream.mjs';
import {validateCityxGfx} from '../gfx/cityx_schema.mjs';
import {withDarwinResourceAdapter} from '../qa/mac/ring_env_probe.mjs';
import {p95} from '../gfx/ring_budget.mjs';
import {RING_BUDGET} from '../../js/gfx/budget.js';

const ROOT=fileURLToPath(new URL('../../',import.meta.url));
const RING=path.join(ROOT,'tools/data/ring');
const CSV_SHA='32fb2fbd593a86c1d8a3f146bc033448ea143fa0adb9a966e048061343ab8c11';
const SECTORS_SHA='51797e4bac2b9b70ade5734266132fa9123eed85346a05c0507891e7174ed768';
const TIERS=['T3','T2','T2M','T1','T0'];
const INVENTORIES=['seams.json','graph.json.gz','water.json.gz','rows.proposed.json'];
const SHARED=['tools/data/ring_common.mjs','tools/gfx/ring_scale.mjs','tools/gfx/ring_lib/cell.mjs','tools/gfx/ring_lib/stream.mjs','tools/gfx/cityx_schema.mjs','tools/qa/mac/ring_env_probe.mjs','tools/gfx/ring_budget.mjs','js/gfx/budget.js'];
const sha=b=>createHash('sha256').update(b).digest('hex');
const read=file=>JSON.parse(fs.readFileSync(file));
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const sortedObject=rows=>Object.fromEntries(rows.sort(([a],[b])=>compare(a,b)));

/** Recompute the closed-square 6 km selection, never the rounded R0 rMin. */
export function quadrantKeys(sectors){
  const rows=Array.isArray(sectors)?sectors:sectors.sectors;
  return rows.filter(s=>s.x>=0&&s.z<0&&Math.hypot(Math.max(s.x*TILE,0,-(s.x+1)*TILE),Math.max(s.z*TILE,0,-(s.z+1)*TILE))<=R.AB).map(s=>s.key).sort(compare);
}

/** Pure pin/key gate; malformed fixtures never start the expensive partition. */
export function verifyInputs({sector,sectors,sectorsSha256,csvSha256,sourceCsvSha256,pinnedCsvSha256}){
  if(sector?.schema!=='hp.ring-a.input/1'||sector.quadrant!=='ne'||sector.tile!==TILE||sector.playableRadius!==R.AB)throw Error('NE input schema/tile/radius mismatch');
  if(sectors?.schema!=='hp.ring.sectors/1'||sectors.tile!==TILE)throw Error('R0 sectors schema mismatch');
  if([csvSha256,sourceCsvSha256,pinnedCsvSha256].some(s=>s!==CSV_SHA))throw Error('CSV sha pin mismatch');
  if(sectorsSha256!==SECTORS_SHA||sector.source?.sha256!==sectorsSha256)throw Error('sectors sha pin mismatch');
  const keys=quadrantKeys(sectors),actual=sector.ownedKeys;
  if(!Array.isArray(actual)||new Set(actual).size!==actual.length||!same([...actual].sort(compare),keys))throw Error('NE key drift: require every owned key exactly once');
  const byKey=new Map(sectors.sectors.map(s=>[s.key,s.ring]));
  if(!same(Object.keys(sector.sourceRingByKey??{}).sort(compare),keys)||keys.some(k=>sector.sourceRingByKey[k]!==byKey.get(k)))throw Error('sourceRing drift');
  return {ownedKeys:keys,sourceRingByKey:sortedObject(keys.map(k=>[k,byKey.get(k)])),csvSha256,sectorsSha256};
}

async function fileSha(file){const h=createHash('sha256');for await(const b of fs.createReadStream(file))h.update(b);return h.digest('hex');}
async function loadInputs(input){
  const attach=read(path.join(input,'MANIFEST.json')),overture=read(path.join(input,'OVERTURE_MANIFEST.json'));
  // Box-era ancillary files are superseded. Verify only the four allowed inputs.
  const paths=['sector.json','OVERTURE_MANIFEST.json','overture/ov_ring.csv','overture/ov_ring.source.json'];
  const inputShas={};
  for(const file of paths){
    const pin=attach.files.find(f=>f.path===file),full=path.join(input,file),digest=await fileSha(full);
    if(!pin||pin.sha256!==digest||pin.bytes!==fs.statSync(full).size)throw Error('attachment sha/bytes mismatch: '+file);
    inputShas[file]=digest;
  }
  for(const pin of overture.files){
    if(!['overture/ov_ring.csv','overture/ov_ring.source.json'].includes(pin.path))throw Error('unexpected Overture manifest path');
    if(inputShas[pin.path]!==pin.sha256||fs.statSync(path.join(input,pin.path)).size!==pin.bytes)throw Error('Overture manifest sha mismatch: '+pin.path);
  }
  const sectors=readRing(RING,'sectors'),manifest=read(path.join(RING,'MANIFEST.json'));
  const verified=verifyInputs({sector:read(path.join(input,'sector.json')),sectors,sectorsSha256:sha(fs.readFileSync(path.join(RING,'sectors.json'))),csvSha256:inputShas['overture/ov_ring.csv'],sourceCsvSha256:read(path.join(input,'overture/ov_ring.source.json')).sha256,pinnedCsvSha256:manifest.runs?.R0b?.csvSha});
  const ringShas={};
  for(const logical of ['sectors','graph','roads','water','bridges','poi_candidates','features']){
    const entries=manifest.files.filter(f=>f.logical===logical);
    if(!entries.length)throw Error('missing R0 logical '+logical);
    for(const e of entries){if(e.location!=='repo'||contentSha(path.join(RING,e.path))!==e.sha256Raw)throw Error('R0 logical sha mismatch: '+logical);ringShas[e.path]=e.sha256Raw;}
  }
  return {...verified,inputShas,ringShas,sectors,csv:path.join(input,'overture/ov_ring.csv')};
}

// Pin the complete relative import closure, including dynamically loaded shared
// modules and JSON imports. No directory/root scan and no installed dependencies.
function toolShas(){
  const found=new Map();
  function visit(relative){
    relative=relative.replaceAll('\\','/');if(found.has(relative))return;
    const full=path.join(ROOT,relative),bytes=fs.readFileSync(full);found.set(relative,sha(bytes));
    if(!/\.[cm]?js$/.test(relative))return;
    const imports=/(?:\bfrom\s*|\bimport\s*(?:\(\s*)?)["'](\.[^"']+)["']/g;
    for(const match of bytes.toString().matchAll(imports)){
      const next=path.resolve(path.dirname(full),match[1]);
      if(next.startsWith(ROOT)&&fs.existsSync(next)&&fs.statSync(next).isFile())visit(path.relative(ROOT,next));
    }
  }
  for(const f of SHARED)visit(f);
  found.set('docs/gfx/ring_options.json',sha(fs.readFileSync(path.join(ROOT,'docs/gfx/ring_options.json'))));
  return sortedObject([...found]);
}

function fileList(dir,prefix=''){
  return fs.readdirSync(path.join(dir,prefix),{withFileTypes:true}).sort((a,b)=>compare(a.name,b.name)).flatMap(e=>{
    const name=prefix?prefix+'/'+e.name:e.name;
    if(e.isDirectory())return fileList(dir,name);
    if(!e.isFile())throw Error('non-regular payload file '+name);
    return [name];
  });
}
function fileDescriptor(dir,file){
  const raw=fs.readFileSync(path.join(dir,file)),plain=file.endsWith('.gz')?gunzipSync(raw):raw;
  return {path:file,bytes:raw.length,sha256Raw:sha(raw),sha256Semantic:sha(Buffer.from(plain.toString('utf8').replaceAll('\r\n','\n')))};
}
function validateCell(dir,key){
  const manifest=read(path.join(dir,'manifest.json')),checked=validateCityxGfx(manifest,{dir,deep:true});
  if(!checked.ok||checked.tiles!==1||manifest.tiles[0].key!==key){
    const errorTally={};for(const e of checked.errors)errorTally[e]=(errorTally[e]??0)+1;
    throw Object.assign(Error('deep validation failed '+key+': '+JSON.stringify(errorTally)),{key,validation:{ok:checked.ok,tiles:checked.tiles,errorTally}});
  }
}
function compactCell(cell){
  // Measurements vary by run and remain in stdout evidence, never hashed data.
  const {ms,heapBytes,rssBytes,peakRSSKiB,...compact}=cell;return compact;
}
async function workerCell(options,key){
  const workDir=path.join(options.out,'cells',key);
  try{
    const cell=await processCell({key,rowsDir:options.rowsDir,contextDir:options.contextDir,ringData:RING,workDir,retain:true});
    validateCell(workDir,key);
    atomicWrite(path.join(workDir,'ring-cell.json.gz'),gzipSync(JSON.stringify(compactCell(cell))+'\n',{level:9,mtime:0}));
    const {records,sourceRecords,mainGzipBytes,fullSidecarGzipBytes,profiles,mix}=cell;
    return {key,cell:{records,sourceRecords,mainGzipBytes,fullSidecarGzipBytes,profiles,mix,files:fileList(workDir).map(f=>fileDescriptor(workDir,f))},evidence:{ms:cell.ms,rssBytes:cell.rssBytes,peakRSSKiB:cell.peakRSSKiB}};
  }catch(e){e.key=key;throw e;}
}
function workerHandle(options){
  const worker=new Worker(new URL(import.meta.url),{workerData:options,resourceLimits:{maxOldGenerationSizeMb:768}});
  let pending,dead;
  const fail=e=>{dead=e;pending?.reject(e);pending=null;};
  worker.on('error',fail);worker.on('exit',code=>fail(Error('NE worker exited '+code)));
  worker.on('message',m=>{const p=pending;pending=null;if(!p)return;if(m.ok)p.resolve(m.result);else p.reject(Object.assign(Error(m.message),{key:m.key,ringFailure:m.ringFailure,validation:m.validation}));});
  return {run(key){if(dead)return Promise.reject(dead);if(pending)throw Error('NE worker queue overflow');return new Promise((resolve,reject)=>{pending={resolve,reject};worker.postMessage({key});});},async close(){await worker.terminate();}};
}

// Closed-square segment intersection (Liang-Barsky); endpoints alone miss long
// graph edges and thin polygons crossing a cell without a vertex inside it.
function segmentRect(a,b,rect){
  let lo=0,hi=1;const dx=b[0]-a[0],dz=b[1]-a[1];
  for(const [p,q]of [[-dx,a[0]-rect[0]],[dx,rect[2]-a[0]],[-dz,a[1]-rect[1]],[dz,rect[3]-a[1]]]){
    if(p===0){if(q<0)return false;continue;}const t=q/p;if(p<0)lo=Math.max(lo,t);else hi=Math.min(hi,t);if(lo>hi)return false;
  }return true;
}
const rectFor=key=>{const [x,z]=key.split(',').map(Number);return [x*TILE,z*TILE,(x+1)*TILE,(z+1)*TILE];};
function intersectLine(pts,rect){for(let i=1;i<pts.length;i++)if(segmentRect(pts[i-1],pts[i],rect))return true;return false;}
function pointIn(p,ring){let yes=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[i],b=ring[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])yes=!yes;}return yes;}
function polygonRect(p,rect){
  const closed=r=>[...r,r[0]];
  if(intersectLine(closed(p.outer),rect))return true;
  const corners=[[rect[0],rect[1]],[rect[0],rect[3]],[rect[2],rect[1]],[rect[2],rect[3]]];
  if(corners.some(c=>pointIn(c,p.outer)&&!(p.holes??[]).some(h=>pointIn(c,h))))return true;
  return (p.holes??[]).some(h=>intersectLine(closed(h),rect));
}
function withoutNames(value){
  if(Array.isArray(value))return value.map(withoutNames);
  if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).filter(([k])=>!['name','names','streetName','streetKey','tags','operator','brand','near','river'].includes(k)).map(([k,v])=>[k,withoutNames(v)]));
  return value;
}
function quadrant(key){const [x,z]=key.split(',').map(Number);return (z<0?'n':'s')+(x<0?'w':'e');}
const roundedPoint=p=>p.map(v=>Number(v.toFixed(6)));

/** Auxiliary R0 selection; source geometry and IDs survive, names never do. */
export function sectorInventories({ownedKeys,sourceRingByKey,graph,roads,water,bridges,poi}){
  const owned=new Set(ownedKeys),rects=ownedKeys.map(k=>[k,rectFor(k)]),ports=new Map();
  const keysFor=pts=>rects.filter(([,r])=>intersectLine(pts,r)).map(([k])=>k);
  function inspect(pts,meta){
    const lengths=[0];for(let i=1;i<pts.length;i++)lengths.push(lengths.at(-1)+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));
    const total=lengths.at(-1);if(!total)return;
    function at(d){let i=1;while(i<pts.length-1&&lengths[i]<d)i++;const span=lengths[i]-lengths[i-1],t=span?(d-lengths[i-1])/span:0;return [pts[i-1][0]+t*(pts[i][0]-pts[i-1][0]),pts[i-1][1]+t*(pts[i][1]-pts[i-1][1])];}
    const ownerKey=sectorKey(...at(total/2));
    function put(fromKey,toKey,point,toQuadrant,radius=null){
      const pairKeys=[fromKey,toKey].sort(compare),id=meta.source+':'+meta.edgeId+':'+(radius??'grid')+':'+pairKeys.join('|')+':'+roundedPoint(point).join(',');
      ports.set(id,{id,...meta,ownerKey,fromKey,toKey,fromQuadrant:'ne',toQuadrant,pairKeys,point:roundedPoint(point),...(radius===null?{}:{radius})});
    }
    for(let i=1;i<pts.length;i++){
      const a=pts[i-1],b=pts[i],dx=b[0]-a[0],dz=b[1]-a[1],span=lengths[i]-lengths[i-1];if(!span)continue;
      const cuts=new Set();
      for(const axis of [0,1])if(b[axis]!==a[axis])for(let n=Math.ceil(Math.min(a[axis],b[axis])/TILE);n<=Math.floor(Math.max(a[axis],b[axis])/TILE);n++)cuts.add((n*TILE-a[axis])/(b[axis]-a[axis]));
      for(const t of cuts){
        const d=lengths[i-1]+t*span,before=sectorKey(...at(d-1e-5)),after=sectorKey(...at(d+1e-5));
        if(before===after||owned.has(before)===owned.has(after))continue;
        const fromKey=owned.has(before)?before:after,toKey=fromKey===before?after:before;
        const rect=rectFor(toKey),min=Math.hypot(Math.max(rect[0],0,-rect[2]),Math.max(rect[1],0,-rect[3]));
        const max=Math.max(...[[rect[0],rect[1]],[rect[0],rect[3]],[rect[2],rect[1]],[rect[2],rect[3]]].map(p=>Math.hypot(...p)));
        put(fromKey,toKey,at(d),max<R.CORE?'core':min>R.AB?'ringB':quadrant(toKey));
      }
      for(const radius of [R.CORE,R.BAND,R.ROAD,R.AB]){
        const A=dx*dx+dz*dz,B=2*(a[0]*dx+a[1]*dz),C=a[0]*a[0]+a[1]*a[1]-radius*radius,D=B*B-4*A*C;
        if(D<=0)continue;
        for(const t of [(-B-Math.sqrt(D))/(2*A),(-B+Math.sqrt(D))/(2*A)]){
          if(t<0||t>1)continue;const d=lengths[i-1]+t*span,p=at(d),before=at(d-1e-5),after=at(d+1e-5);
          const inside=Math.hypot(...before)<radius?before:after,outside=inside===before?after:before;
          const from=radius===R.AB?inside:outside,to=radius===R.AB?outside:inside,fromKey=sectorKey(...from);
          if(owned.has(fromKey))put(fromKey,sectorKey(...to),p,radius===R.AB?'ringB':'core',radius);
        }
      }
    }
  }
  const selectedEdges=graph.edges.filter(e=>keysFor(e.pts).length),nodeIds=new Set(selectedEdges.flatMap(e=>[e.a,e.b]));
  for(const n of graph.nodes)if(owned.has(sectorKey(n.x,n.z)))nodeIds.add(n.id);
  for(const e of selectedEdges)inspect(e.pts,{source:'graph',edgeId:`${e.w}:${e.s}:${e.a}:${e.b}`,wayId:e.w,section:e.s,nodeIds:[e.a,e.b],layer:e.layer??0,oneway:e.ow??0,bridge:!!e.br});
  // Pieces omit these fields. Reuse graph metadata only when every section of
  // the same source way agrees; missing/ambiguous metadata stays explicit null.
  const byWay=new Map();for(const e of graph.edges){const values=byWay.get(e.w)??new Map();values.set(JSON.stringify([e.layer,e.ow,e.br]),e);byWay.set(e.w,values);}
  for(const [kind,list]of [['road',roads.roads??[]],['alley',roads.alleys??[]]])for(const r of list)if(keysFor(r.pts).length){
    const values=byWay.get(r.id),meta=values?.size===1?[...values.values()][0]:null;
    inspect(r.pts,{source:kind,edgeId:`${r.id}:${sha(JSON.stringify(r.pts)).slice(0,20)}`,wayId:r.id,nodeIds:[],layer:r.layer??meta?.layer??null,oneway:r.ow??meta?.ow??null,bridge:r.br!==undefined?!!r.br:meta?!!meta.br:null});
  }
  const entries=[];
  for(const category of ['markets','fronts','busStops','destinations'])for(const candidate of poi[category]??[]){
    const key=sectorKey(candidate.x,candidate.z);if(!owned.has(key))continue;
    const eligible=category!=='busStops'||!!candidate.snap;
    entries.push({...withoutNames(candidate),category,key,sourceRing:sourceRingByKey[key],eligible,reason:eligible?'r0-candidate-only':'r0-unsnapped-stop'});
  }
  entries.sort((a,b)=>compare(a.category,b.category)||compare(a.id,b.id));
  return {
    'seams.json':{schema:'hp.ring-a.seams/1',quadrant:'ne',tile:TILE,ownership:'source polyline half-length midpoint',radialRadii:[R.CORE,R.BAND,R.ROAD,R.AB],ports:[...ports.values()].sort((a,b)=>compare(a.id,b.id))},
    'graph.json.gz':{schema:graph.schema,quadrant:'ne',selection:'whole edges intersecting owned closed squares; endpoint nodes retained',nodes:graph.nodes.filter(n=>nodeIds.has(n.id)).map(withoutNames),edges:selectedEdges.map(withoutNames)},
    'water.json.gz':{schema:water.schema,quadrant:'ne',selection:'whole polygons with holes intersecting owned closed squares',polygons:water.polygons.filter(p=>rects.some(([,r])=>polygonRect(p,r))).map(withoutNames),bridges:bridges.bridges.filter(b=>b.sectors.some(k=>owned.has(k))).map(b=>({...withoutNames(b),rendered:false}))},
    'rows.proposed.json':{schema:'hp.ring-a.rows-proposed/1',quadrant:'ne',sourceSchema:poi.schema,candidatesOnly:true,rules:withoutNames(poi.rules),entries}
  };
}

function budgetRecord(cells){
  const options=read(path.join(ROOT,'docs/gfx/ring_options.json')),profiles={};
  for(const tier of TIERS){profiles[tier]={};for(const metric of ['calls','tris','geometryBytes']){
    const values=Object.values(cells).map(c=>c.profiles[tier][metric]),stats={p95:p95(values),max:Math.max(...values),sum:values.reduce((a,b)=>a+b,0)};
    const references={ringOptions:options.profiles[tier].perCell[metric],ringBudget:RING_BUDGET[tier].source.perCell[metric]};
    if(!Object.values(references).every(v=>Number.isFinite(v)&&v>0))throw Error('invalid per-cell budget reference '+tier+'.'+metric);
    profiles[tier][metric]={...stats,maxKeys:Object.keys(cells).filter(k=>cells[k].profiles[tier][metric]===stats.max),references,ratios:Object.fromEntries(Object.entries(references).map(([name,v])=>[name,Object.fromEntries(Object.entries(stats).map(([k,n])=>[k,n/v]))]))};
  }}
  return {basis:'hp.gfx.ring-options/1',claim:'none',fits:null,profiles};
}

export async function buildRingASector({input,out,scratch}){
  input=path.resolve(input);out=path.resolve(out);scratch=path.resolve(scratch);
  for(const [a,b]of [[out,input],[scratch,input],[out,scratch],[scratch,out]])if(a===b||a.startsWith(b+path.sep))throw Error('input/output/scratch must be disjoint');
  if(fs.existsSync(out)&&fs.readdirSync(out).length)throw Error('output must be fresh');
  fs.mkdirSync(out,{recursive:true});fs.mkdirSync(scratch,{recursive:true});
  const verified=await loadInputs(input),start=performance.now();
  console.log(JSON.stringify({event:'inputs',keys:verified.ownedKeys.length,csvSha256:verified.csvSha256,sectorsSha256:verified.sectorsSha256}));
  const partition=await withDarwinResourceAdapter({scaleDir:scratch},()=>partitionRing({csv:verified.csv,ringData:RING,scaleDir:scratch,out:scratch}));
  const resourceEvidence=process.platform==='darwin'?'darwin-adapter: cgroup=process RSS':'native Linux resourceSnapshot';
  console.log(JSON.stringify({event:'partition',counts:partition.counts,spillPeakBytes:partition.spillPeakBytes,resources:partition.resources,resourceEvidence,wallMs:performance.now()-start}));
  const missing=verified.ownedKeys.filter(k=>!partition.keys.includes(k));if(missing.length)throw Error('partition key drift: '+missing.join(' '));
  const options={out,rowsDir:partition.rowsDir,contextDir:partition.contextDir};let completed=0;
  let results;
  try{results=await runCellQueue(verified.ownedKeys,Array.from({length:3},()=>workerHandle(options)),r=>{
    completed++;console.log(JSON.stringify({event:'cell',key:r.key,completed,records:r.cell.records,...r.evidence}));
  });}catch(e){console.error(JSON.stringify({event:'builder-stop',key:e.key??e.ringFailure?.key??null,completed,message:e.message,ringFailure:e.ringFailure??null,validation:e.validation??null}));throw e;}
  const cells=sortedObject(results.map(r=>[r.key,r.cell]));
  const inventories=sectorInventories({...verified,graph:readRing(RING,'graph'),roads:readRing(RING,'roads'),water:readRing(RING,'water'),bridges:readRing(RING,'bridges'),poi:readRing(RING,'poi_candidates')});
  const inventoryHashes={},inventoryLocations={};let committedBytes=0;
  for(const [file,value]of Object.entries(inventories)){
    const plain=Buffer.from(JSON.stringify(value)+'\n'),bytes=file.endsWith('.gz')?gzipSync(plain,{level:9,mtime:0}):plain;
    atomicWrite(path.join(out,file),bytes);inventoryHashes[file]=sha(bytes);
    const committed=bytes.length<=1.5*1024**2;inventoryLocations[file]={bytes:bytes.length,committed};if(committed)committedBytes+=bytes.length;
  }
  const index={schema:'hp.ring-a.sector/1',quadrant:'ne',tile:TILE,playableRadius:R.AB,ownedKeys:verified.ownedKeys,sourceRingByKey:verified.sourceRingByKey,sources:{csvSha256:verified.csvSha256,sectorsSha256:verified.sectorsSha256,inputShas:verified.inputShas,ringShas:verified.ringShas,toolShas:toolShas()},cells,inventories:inventoryHashes,inventoryLocations,budget:budgetRecord(cells),hostItems:results.flatMap(r=>r.cell.mix.filter(m=>m.overCap&&!m.waived).map(m=>({kind:'mix-over-cap',key:r.key,mix:m}))),determinism:{verified:false,runs:1},status:'measured'};
  if(committedBytes+Buffer.byteLength(JSON.stringify(index,null,2)+'\n')>4*1024**2)throw Error('committed index/inventory cap exceeds 4 MiB');
  atomicJson(path.join(out,'sector.json'),index);
  console.log(JSON.stringify({event:'complete',keys:results.length,records:results.reduce((n,r)=>n+r.cell.records,0),wallMs:performance.now()-start,peakRSSKiB:process.resourceUsage().maxRSS,resourceEvidence,partitionCounts:partition.counts}));
  return index;
}

export async function checkSectors(a,b){
  const indices=[];
  for(const dir of [a,b]){
    const s=read(path.join(dir,'sector.json')),expected=quadrantKeys(readRing(RING,'sectors'));
    if(s.schema!=='hp.ring-a.sector/1'||s.quadrant!=='ne'||!same(s.ownedKeys,expected)||new Set(s.ownedKeys).size!==146||!same(Object.keys(s.cells),expected))throw Error('check: sector key drift');
    for(const key of expected){
      const cellDir=path.join(dir,'cells',key);validateCell(cellDir,key);
      const actual=fileList(cellDir).map(f=>fileDescriptor(cellDir,f));
      if(!same(actual,s.cells[key].files))throw Error('check: payload descriptor drift '+key);
      const compact=JSON.parse(gunzipSync(fs.readFileSync(path.join(cellDir,'ring-cell.json.gz'))));
      for(const field of ['records','sourceRecords','mainGzipBytes','fullSidecarGzipBytes','profiles','mix'])if(!same(compact[field],s.cells[key][field]))throw Error('check: compact/index drift '+key+' '+field);
    }
    for(const file of INVENTORIES)if(sha(fs.readFileSync(path.join(dir,file)))!==s.inventories[file])throw Error('check: inventory sha drift '+file);
    if(!same(budgetRecord(s.cells),s.budget))throw Error('check: budget aggregates drift');
    indices.push(s);
  }
  const without=s=>{const {determinism,...rest}=s;return rest;};
  if(!same(without(indices[0]),without(indices[1])))throw Error('check: independent runs differ');
  const determinism={verified:true,runs:2,sha256Raw:true,sha256Semantic:true,inventories:true,sector:true,deepValidatedCells:146};
  for(const [i,dir]of [a,b].entries())atomicJson(path.join(dir,'sector.json'),{...indices[i],determinism});
  return {ok:true,keys:146,deepValidations:292,sha256Raw:true,sha256Semantic:true,inventories:true,sector:true};
}

if(!isMainThread){
  parentPort.on('message',async({key})=>{
    try{parentPort.postMessage({ok:true,result:await workerCell(workerData,key)});}
    catch(e){parentPort.postMessage({ok:false,key,message:e.message,ringFailure:e.ringFailure??null,validation:e.validation??null});}
  });
}else if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
  try{
    const args=process.argv.slice(2);
    if(args[0]==='--check'&&args.length===3)console.log(JSON.stringify(await checkSectors(path.resolve(args[1]),path.resolve(args[2]))));
    else{
      if(args.length!==6||!['--input','--out','--scratch'].every(k=>args.includes(k)))throw Error('Use --input IN --out DIR --scratch DIR, or --check A B');
      const get=k=>args[args.indexOf(k)+1];await buildRingASector({input:get('--input'),out:get('--out'),scratch:get('--scratch')});
    }
  }catch(e){console.error(JSON.stringify({error:e.message,key:e.key??null,ringFailure:e.ringFailure??null,validation:e.validation??null}));process.exitCode=1;}
}
