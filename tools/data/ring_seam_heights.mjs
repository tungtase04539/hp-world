// Offline seam measurements only; geometry and terrain belong to RSURF.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads';

export const SEAM_HEIGHTS_SCHEMA='hp.ring.seam-heights/1';
// Informational box snapshot id, not a noibo commit or a Git lookup target.
const BOX_SNAPSHOT_ID='8ffd1e1cf20de73f65fb31c9b4d06b979d57098d';
const ROOT=fileURLToPath(new URL('../../',import.meta.url));
const QUADRANTS=['nw','ne','sw','se'];
const SURFACE_PATH='tools/gfx/ring_lib/surface.mjs';
const TOLERANCE_SOURCE=SURFACE_PATH+'#RING_SEAM_TOLERANCE';
const RING=path.join(ROOT,'tools/data/ring');
const compare=(a,b)=>a<b?-1:a>b?1:0;
const sha=b=>createHash('sha256').update(b).digest('hex');
const read=file=>JSON.parse(fs.readFileSync(file));
const sorted=value=>Array.isArray(value)?value.map(sorted):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort(compare).map(k=>[k,sorted(value[k])])):value;
const canonical=value=>JSON.stringify(sorted(value));
const rounded=value=>Number.isFinite(value)?Math.round(value*1000)/1000:null;
const quadrant=key=>{const [x,z]=key.split(',').map(Number);return (z<0?'n':'s')+(x<0?'w':'e');};
const owner=q=>'R2'+({nw:'a',ne:'b',sw:'c',se:'d'}[q]);
const r1Owner=q=>'R1'+({nw:'a',ne:'b',sw:'c',se:'d'}[q]);
let surfacePromise;
async function surfaceApi(){
  // Resolve the checkout's import map in plain Node, just like the RSURF tests.
  return surfacePromise??=(async()=>{await import('../../tests/net/register.mjs');return import('../gfx/ring_lib/surface.mjs');})();
}

/** All toQuadrant=ringB ports, including radial/R1-to-R1 ports, with side roles.
 * r1 ownership is global across the four inventories, never quadrant-filtered.
 */
export function ringBPorts(seams,sectors,ownedKeysByQuadrant){
  const rows=Array.isArray(sectors)?sectors:sectors.sectors;
  const own=new Set(rows.filter(s=>s.ring==='B'&&s.world!=='out'&&s.rMin>6000).map(s=>s.key));
  const r1=new Map();
  for(const q of QUADRANTS)for(const key of ownedKeysByQuadrant[q]??[]){
    if(r1.has(key)&&r1.get(key)!==q)throw new Error('Duplicate R1 ownership '+key);
    r1.set(key,q);
  }
  const side=key=>({key,role:own.has(key)?'r2:'+quadrant(key):r1.has(key)?'r1:'+r1.get(key):'none'});
  const out=[];
  for(const q of QUADRANTS){
    const file=seams[q];if(!file)continue;
    const ids=new Set();
    for(const p of file.ports??file.crossings??[]){
      if(p.toQuadrant!=='ringB')continue;
      if(!p.id||ids.has(p.id))throw new Error('Duplicate/missing seam id in '+q);
      ids.add(p.id);
      if(!p.fromKey||!p.toKey||p.point?.length!==2||!p.point.every(Number.isFinite))throw new Error('Malformed seam '+p.id);
      const a=side(p.fromKey),b=p.fromKey===p.toKey?null:side(p.toKey);
      const facing=own.has(p.fromKey)||own.has(p.toKey);
      const r2=[a,b].find(s=>s?.role.startsWith('r2:'));
      out.push({...p,quadrant:q,edgeId:p.edgeId??`${p.source}:${p.roadId??p.wayId??''}:${p.piece??''}`,
        kind:p.kind??(p.radius!==undefined?'radial':'cell'),facing,r2Owner:r2?owner(r2.role.slice(3)):null,a,b});
    }
  }
  return out.sort((a,b)=>compare(a.quadrant,b.quadrant)||compare(a.id,b.id));
}

/** Stable digest of the unmodified RSURF cell, not its timing diagnostics. */
export function surfaceCellSha256(cell){return sha(canonical(cell));}

const decoded=new WeakMap(),alleyViews=new WeakMap();
function unpack(mesh){
  if(!mesh)return null;if(decoded.has(mesh))return decoded.get(mesh);
  const result=Object.fromEntries(Object.entries(mesh).map(([name,a])=>{
    if(!['Float32Array','Uint32Array','Int8Array','Uint8Array'].includes(a.type))throw new Error('Unsupported packed surface type '+a.type);
    const b=Buffer.from(a.data,'base64');return [name,new globalThis[a.type](b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength))];
  }));decoded.set(mesh,result);return result;
}
function classSurface(cell,kind){
  if(kind!=='alley')return {cell,sampleKind:kind,mesh:cell?.meshes?.roads};
  if(!cell?.meshes?.ground)return {cell:null,sampleKind:'ground',mesh:null};
  if(!alleyViews.has(cell)){
    const mesh=cell.meshes.ground,g=unpack(mesh),indices=[];
    // RSURF's authored alley strips are the concrete class in ground.aFac.z.
    // Exclude the 3600-vertex terrain grid, kerbs and other material classes.
    for(let i=0;i<(g.index?.length??0);i+=3){
      const ids=[g.index[i],g.index[i+1],g.index[i+2]];
      if(ids.every(v=>v>=3600&&g.aFac?.[v*4+2]===0))indices.push(...ids);
    }
    const index=new Uint32Array(indices),filtered={...mesh,index:{type:'Uint32Array',size:1,data:Buffer.from(index.buffer).toString('base64')}};
    alleyViews.set(cell,{cell:{meshes:{ground:filtered}},sampleKind:'ground',mesh:filtered});
  }
  return alleyViews.get(cell);
}
function segmentDistance(x,z,a,b){
  const dx=b[0]-a[0],dz=b[2]-a[2],length=dx*dx+dz*dz;
  const t=length?Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[2])*dz)/length)):0;
  return Math.hypot(x-a[0]-t*dx,z-a[2]-t*dz);
}
function triangleDistance(x,z,[a,b,c]){
  const cross=(p,q)=>(q[0]-p[0])*(z-p[2])-(q[2]-p[2])*(x-p[0]);
  const area=(b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]);
  const signs=[cross(a,b),cross(b,c),cross(c,a)];
  if(Math.abs(area)>1e-12&&(signs.every(v=>v>=0)||signs.every(v=>v<=0)))return 0;
  return Math.min(segmentDistance(x,z,a,b),segmentDistance(x,z,b,c),segmentDistance(x,z,c,a));
}
function nearestDistance(mesh,x,z){
  const g=unpack(mesh);if(!g?.index?.length)return null;
  let nearest=Infinity;
  for(let i=0;i<g.index.length;i+=3){
    const P=[0,1,2].map(j=>Array.from(g.position.subarray(g.index[i+j]*3,g.index[i+j]*3+3)));
    nearest=Math.min(nearest,triangleDistance(x,z,P));if(nearest===0)break;
  }
  return Number.isFinite(nearest)?nearest:null;
}
function nudgedPoint(key,point){
  const [x,z]=key.split(',').map(Number);
  return point.map((v,i)=>Math.max([x,z][i]*450+.02,Math.min(([x,z][i]+1)*450-.02,v)));
}

/** Samples only existing RSURF triangles. Missing class is explicit fallback. */
export async function samplePortSide({side,port,cell,terrain}){
  if(!side)return null;
  if(side.role==='none'||!cell)return {...side,y:null,ySource:'none',dxz:null};
  const {sampleSurfaceY,portSurfaceKind}=await surfaceApi();
  const kind=portSurfaceKind(port);
  const view=classSurface(cell,kind),[x,z]=nudgedPoint(side.key,port.point);
  const y=sampleSurfaceY(cell,x,z,{kind});
  const dxz=nearestDistance(view.mesh,...port.point);
  if(Number.isFinite(y))return {...side,y,ySource:kind,dxz};
  const fallback=terrain.height(x,z);
  return {...side,y:Number.isFinite(fallback)?fallback:null,ySource:Number.isFinite(fallback)?'terrain-fallback':'none',dxz};
}

const surfaceSide=s=>!!s&&Number.isFinite(s.y)&&['road','alley','deck'].includes(s.ySource);
const comparableSide=s=>surfaceSide(s)&&Number.isFinite(s.dxz);
/** A diagnostic terrain value is never a seam height measurement. */
export function seamHeightDelta(a,b){
  return comparableSide(a)&&comparableSide(b)?Math.abs(a.y-b.y):null;
}
export function hasSeamHeight(port,tolerance){
  return !!port&&Number.isFinite(port.dy)&&port.dy<=tolerance.heightM&&
    [port.a,port.b].every(s=>comparableSide(s)&&s.dxz<=tolerance.endpointM);
}

function atomicJson(file,value){
  fs.mkdirSync(path.dirname(file),{recursive:true});const temp=file+'.'+process.pid+'.tmp';
  fs.writeFileSync(temp,canonical(value)+'\n');fs.renameSync(temp,file);
}
function sourceClosure(){
  const found=new Map();
  function visit(relative){
    if(found.has(relative))return;
    const file=path.join(ROOT,relative);if(!fs.existsSync(file)||!fs.statSync(file).isFile())return;
    const bytes=fs.readFileSync(file);found.set(relative,sha(bytes));
    if(!/\.[cm]?js$/.test(relative))return;
    for(const m of bytes.toString().matchAll(/(?:\bfrom\s*|\bimport\s*(?:\(\s*)?)["'](\.[^"']+)["']/g)){
      const next=path.resolve(path.dirname(file),m[1]);if(next.startsWith(ROOT))visit(path.relative(ROOT,next));
    }
  }
  visit('tools/data/ring_seam_heights.mjs');visit(SURFACE_PATH);visit('lib/three.module.js');
  return Object.fromEntries([...found].sort(([a],[b])=>compare(a,b)));
}
function loadInventories(){
  const sectorsPath=path.join(RING,'sectors.json'),sectors=read(sectorsPath),seams={},owned={},sources={};
  const surfaceSha256=sha(fs.readFileSync(path.join(ROOT,SURFACE_PATH)));
  for(const q of QUADRANTS){
    const seamsPath=`content/cityx/ring_a/${q}/seams.json`,bytes=fs.readFileSync(path.join(ROOT,seamsPath));
    const sector=read(path.join(ROOT,`content/cityx/ring_a/${q}/sector.json`));
    seams[q]=JSON.parse(bytes);owned[q]=sector.ownedKeys;
    const seamsSha256=sha(bytes);if(seamsSha256!==sector.inventories['seams.json'])throw new Error('R1 inventory SHA drift '+q);
    const committed=read(path.join(ROOT,`content/cityx/ring_seam/${q}.json`));
    if(committed.sources.surfaceSha256!==surfaceSha256||Object.values(committed.cells).some(c=>c.surfaceSha256!==null&&c.surfaceSha256!==surfaceSha256)){
      throw new Error('RSURF source differs from committed sidecars ('+q+'); regenerate sidecars');
    }
    sources[q]={seamsPath,seamsSha256,sectorsSha256:sha(fs.readFileSync(sectorsPath)),surfaceSha256};
  }
  return {sectors,seams,owned,sources};
}
function selectIds(value,all){
  if(value===undefined)return null;
  if(Array.isArray(value)){for(const id of value)if(!all.some(p=>p.id===id))throw new Error('Unknown seam id '+id);return new Set(value);}
  // Some source IDs contain commas themselves; match complete known IDs first.
  const candidates=[...new Set(all.map(p=>p.id))].sort((a,b)=>b.length-a.length||compare(a,b)),ids=[];
  let rest=value;
  while(rest){const id=candidates.find(id=>rest===id||rest.startsWith(id+','));if(!id)throw new Error('Unknown seam id list '+rest);ids.push(id);rest=rest.slice(id.length+1);}
  if(!ids.length)throw new Error('Empty seam id list');return new Set(ids);
}

async function buildCells({keys,cache,fingerprint,resume,terrain}){
  const {ringSurfaceCell}=await surfaceApi();const metrics=[];
  for(const key of keys){
    const file=path.join(cache,key+'.json');
    if(resume&&fs.existsSync(file)){
      const saved=read(file);
      if(saved.fingerprint===fingerprint&&saved.key===key&&saved.surfaceSha256===(saved.cell?surfaceCellSha256(saved.cell):null)){
        metrics.push({key,ms:0,cached:true,rssBytes:process.memoryUsage().rss,peakRSSKiB:process.resourceUsage().maxRSS});continue;
      }
    }
    const start=performance.now(),result=await ringSurfaceCell({key,terrain,ringData:RING,haloM:60});
    const metric={key,ms:performance.now()-start,cached:false,rssBytes:process.memoryUsage().rss,peakRSSKiB:process.resourceUsage().maxRSS};
    atomicJson(file,{fingerprint,key,surfaceSha256:result.cell?surfaceCellSha256(result.cell):null,...result});
    metrics.push(metric);console.log('RSEAM_CELL '+key+' ms='+rounded(metric.ms)+' rss='+metric.rssBytes);
  }
  return metrics;
}
function workerCells(data){
  return new Promise((resolve,reject)=>{
    const worker=new Worker(new URL(import.meta.url),{workerData:{rseam:true,...data}});let result;
    worker.on('message',message=>{result=message;});worker.on('error',reject);
    worker.on('exit',code=>code===0&&result?resolve(result):reject(new Error('RSEAM worker exited '+code)));
  });
}
function hostOwner(port,a,b,tolerance){
  for(const s of [a,b].filter(Boolean)){
    const [x,z]=s.key.split(',').map(Number),[X,Z]=port.point;
    if(Math.max(x*450-X,X-(x+1)*450,z*450-Z,Z-(z+1)*450)>tolerance.endpointM)return r1Owner(port.quadrant);
  }
  return 'RSURF';
}

export async function buildSeamHeights({quadrants=QUADRANTS,out,ports,workers=1,resume=false,csv}={}){
  if(!out)throw new Error('--out is required');
  if(!Number.isInteger(workers)||workers<1||workers>4)throw new RangeError('workers must be 1..4');
  if(typeof quadrants==='string')quadrants=[quadrants];
  if(!quadrants.length||quadrants.some(q=>!QUADRANTS.includes(q))||new Set(quadrants).size!==quadrants.length)throw new RangeError('Invalid quadrants');
  // CSV is deliberately unused: the RSURF API consumes committed R0 logicals.
  void csv;
  const setupStart=performance.now(),inputs=loadInventories(),all=ringBPorts(inputs.seams,inputs.sectors,inputs.owned),ids=selectIds(ports,all);
  const selected=all.filter(p=>quadrants.includes(p.quadrant)&&(!ids||ids.has(p.id)));
  if(!selected.length)throw new Error('No selected ring-B ports');
  const api=await surfaceApi(),terrain=api.ringTerrain({ringData:RING}),tolerance=api.RING_SEAM_TOLERANCE;
  const fingerprint=sha(canonical({schema:SEAM_HEIGHTS_SCHEMA,base:BOX_SNAPSHOT_ID,sources:inputs.sources,terrain:terrain.sources,tools:sourceClosure(),haloM:60}));
  out=path.resolve(out);const cache=path.join(out,'cache',fingerprint);
  fs.mkdirSync(cache,{recursive:true});
  const keys=[...new Set(selected.flatMap(p=>[p.a,p.b].filter(s=>s&&s.role!=='none').map(s=>s.key)))].sort(compare);
  const setupMs=performance.now()-setupStart;
  const chunks=Array.from({length:Math.min(workers,keys.length)},()=>[]);keys.forEach((key,i)=>chunks[i%chunks.length].push(key));
  const running=chunks.slice(1).map(keys=>workerCells({keys,cache,fingerprint,resume}));
  const ownMetrics=await buildCells({keys:chunks[0],cache,fingerprint,resume,terrain});
  const metrics=[ownMetrics,...await Promise.all(running)].flat().sort((a,b)=>compare(a.key,b.key));
  const built=new Map(keys.map(key=>[key,read(path.join(cache,key+'.json'))]));
  const sidecars={},host=[];
  for(const q of QUADRANTS.filter(q=>quadrants.includes(q))){
    const list=selected.filter(p=>p.quadrant===q),cells={},measured={},localHost=[];let gated=0,pass=0;
    for(const p of list){
      for(const s of [p.a,p.b].filter(s=>s&&s.role!=='none'))cells[s.key]={role:s.role,surfaceSha256:built.get(s.key).cell?inputs.sources[q].surfaceSha256:null};
      const a=await samplePortSide({side:p.a,port:p,cell:built.get(p.a.key)?.cell,terrain});
      const b=await samplePortSide({side:p.b,port:p,cell:p.b?built.get(p.b.key)?.cell:null,terrain});
      const dy=seamHeightDelta(a,b);
      const distinctBuilt=!!(b&&built.get(a.key)?.cell&&built.get(b.key)?.cell);
      if(distinctBuilt)gated++;
      const distances=[a,b].filter(Boolean).map(s=>s.dxz);
      const excess=distinctBuilt&&(dy===null||dy>tolerance.heightM||rounded(dy)>tolerance.heightM||distances.some(d=>d===null||d>tolerance.endpointM));
      const missing=p.facing&&(!surfaceSide(a)||!surfaceSide(b));
      const ok=!excess&&!missing&&[a,b].filter(Boolean).every(s=>comparableSide(s)&&s.dxz<=tolerance.endpointM);
      if(distinctBuilt&&ok)pass++;
      if(excess||missing){
        const entry={id:p.id,quadrant:q,edgeId:p.edgeId,keys:[p.fromKey,p.toKey],dy:rounded(dy),dxz:distances.map(rounded),owner:hostOwner(p,a,b,tolerance)};
        localHost.push(entry);host.push(entry);
      }
      const roundSide=s=>s?{...s,y:rounded(s.y),dxz:rounded(s.dxz)}:null;
      measured[p.id]={edgeId:p.edgeId,source:p.source,kind:p.kind,layer:p.layer??0,bridge:!!p.bridge,point:p.point.map(rounded),facing:p.facing,r2Owner:p.r2Owner,a:roundSide(a),b:roundSide(b),yTerrain:rounded(terrain.height(...p.point)),dy:rounded(dy),ok};
    }
    const sidecar={schema:SEAM_HEIGHTS_SCHEMA,quadrant:q,base:BOX_SNAPSHOT_ID,sources:inputs.sources[q],tolerance:{endpointM:tolerance.endpointM,heightM:tolerance.heightM,source:TOLERANCE_SOURCE},
      counts:{ringB:list.length,facing:list.filter(p=>p.facing).length,gated,pass,host:localHost.length},cells,ports:measured,host:localHost};
    if(Buffer.byteLength(canonical(sidecar)+'\n')>1024**2)throw new Error('Sidecar exceeds 1 MiB '+q);
    atomicJson(path.join(out,q+'.json'),sidecar);sidecars[q]=sidecar;
  }
  atomicJson(path.join(out,'metrics.json'),{schema:SEAM_HEIGHTS_SCHEMA,base:BOX_SNAPSHOT_ID,fingerprint,setupMs,workers,cells:metrics});
  atomicJson(path.join(out,'host.json'),host);
  return {sidecars,host,metrics,setupMs,fingerprint,cache};
}

export function validateSidecar(side,q){
  if(side?.schema!==SEAM_HEIGHTS_SCHEMA||side.quadrant!==q)throw new Error('Sidecar schema/quadrant mismatch '+q);
  if(!/^[a-f0-9]{40}$/.test(side.base??'')||side.sources?.seamsPath!==`content/cityx/ring_a/${q}/seams.json`)throw new Error('Sidecar provenance mismatch '+q);
  for(const field of ['seamsSha256','sectorsSha256','surfaceSha256'])if(!/^[a-f0-9]{64}$/.test(side.sources?.[field]??''))throw new Error('Sidecar source digest mismatch '+q);
  if(!Number.isFinite(side.tolerance?.endpointM)||!Number.isFinite(side.tolerance?.heightM)||side.tolerance.endpointM<=0||side.tolerance.heightM<=0||side.tolerance.source!==TOLERANCE_SOURCE)throw new Error('Sidecar tolerance mismatch '+q);
  const rows=Object.values(side.ports??{}),count=side.counts;
  if(!count||rows.length!==count.ringB||rows.filter(p=>p.facing).length!==count.facing)throw new Error('Sidecar port counts mismatch '+q);
  for(const c of Object.values(side.cells??{}))if(!/^r[12]:(nw|ne|sw|se)$/.test(c.role)||c.surfaceSha256!==null&&(!/^[a-f0-9]{64}$/.test(c.surfaceSha256??'')||c.surfaceSha256!==side.sources.surfaceSha256))throw new Error('Sidecar cell mismatch '+q);
  for(const p of rows){
    if(!Array.isArray(p.point)||p.point.length!==2||!p.point.every(Number.isFinite)||!Number.isFinite(p.yTerrain)||typeof p.facing!=='boolean'||typeof p.ok!=='boolean')throw new Error('Sidecar port shape mismatch '+q);
    for(const s of [p.a,p.b].filter(Boolean)){
      if(!/^-?\d+,-?\d+$/.test(s.key??'')||!(/^(none|r[12]:(nw|ne|sw|se))$/.test(s.role))||!['road','alley','deck','terrain-fallback','none'].includes(s.ySource))throw new Error('Sidecar side mismatch '+q);
      if(s.y!==null&&!Number.isFinite(s.y)||s.dxz!==null&&(!Number.isFinite(s.dxz)||s.dxz<0))throw new Error('Sidecar side measurement mismatch '+q);
      if(s.role!=='none'&&side.cells?.[s.key]?.role!==s.role)throw new Error('Sidecar side ownership mismatch '+q);
    }
    if(!p.a||p.b&&p.a.key===p.b.key||p.dy!==null&&(!Number.isFinite(p.dy)||p.dy<0)||!p.b&&p.dy!==null)throw new Error('Sidecar pair mismatch '+q);
    const sides=[p.a,p.b].filter(Boolean),gated=p.b&&side.cells?.[p.a.key]?.surfaceSha256&&side.cells?.[p.b.key]?.surfaceSha256;
    if(p.dy!==null&&sides.some(s=>!comparableSide(s))||p.ok&&(sides.some(s=>!comparableSide(s)||s.dxz>side.tolerance.endpointM)||gated&&p.dy===null))throw new Error('Sidecar surface measurement mismatch '+q);
  }
  const gated=rows.filter(p=>p.b&&side.cells?.[p.a.key]?.surfaceSha256&&side.cells?.[p.b.key]?.surfaceSha256);
  if(count.gated!==gated.length||count.pass!==gated.filter(p=>p.ok).length||count.host!==side.host?.length)throw new Error('Sidecar gate counts mismatch '+q);
  return true;
}
export async function checkSeamHeights(a,b){
  const inputs=loadInventories(),all=ringBPorts(inputs.seams,inputs.sectors,inputs.owned),hash=createHash('sha256');
  const {RING_SEAM_TOLERANCE:tolerance}=await surfaceApi();
  for(const q of QUADRANTS){
    const A=fs.readFileSync(path.join(a,q+'.json')),B=fs.readFileSync(path.join(b,q+'.json'));
    if(!A.equals(B))throw new Error('Sidecars differ '+q);
    const side=JSON.parse(A);validateSidecar(side,q);
    if(side.base!==BOX_SNAPSHOT_ID||canonical(side.sources)!==canonical(inputs.sources[q])||side.tolerance.endpointM!==tolerance.endpointM||side.tolerance.heightM!==tolerance.heightM)throw new Error('Sidecar source/tolerance drift '+q);
    const expected=all.filter(p=>p.quadrant===q).map(p=>p.id).sort(compare);
    if(canonical(Object.keys(side.ports).sort(compare))!==canonical(expected))throw new Error('Sidecar incomplete '+q);
    hash.update(q+'\n').update(A);
  }
  const digest=hash.digest('hex');console.log('RING_SEAM_DET: PASS '+digest);return digest;
}
async function cli(argv){
  if(argv[0]==='--check'){if(argv.length!==3)throw new Error('--check A B');await checkSeamHeights(argv[1],argv[2]);return;}
  const options={};
  for(let i=0;i<argv.length;i++){
    const flag=argv[i];if(flag==='--resume'){options.resume=true;continue;}
    if(!['--out','--quadrant','--ports','--workers','--csv'].includes(flag)||!argv[i+1]||argv[i+1].startsWith('--'))throw new Error('Unknown/missing option '+flag);
    const value=argv[++i];if(flag==='--quadrant')(options.quadrants??=[]).push(value);else options[flag.slice(2)]=flag==='--workers'?Number(value):value;
  }
  const result=await buildSeamHeights(options),counts=Object.values(result.sidecars).map(s=>s.counts),pass=counts.reduce((n,c)=>n+c.pass,0),gated=counts.reduce((n,c)=>n+c.gated,0);
  const facing=Object.values(result.sidecars).flatMap(s=>Object.values(s.ports).filter(p=>p.facing).map(p=>({port:p,tolerance:s.tolerance})));
  console.log('RING_SEAM_PRECONDITION: '+facing.filter(({port,tolerance})=>hasSeamHeight(port,tolerance)).length+'/'+facing.length+' have a height');
  console.log('RING_SEAM_GATE: '+(result.host.length?'FAIL':'PASS')+' '+pass+'/'+gated+' host='+result.host.length);
  if(result.host.length)process.exitCode=1;
}
if(!isMainThread&&workerData?.rseam){
  const {ringTerrain}=await surfaceApi(),terrain=ringTerrain({ringData:RING});
  parentPort.postMessage(await buildCells({...workerData,terrain}));
}else if(isMainThread&&process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){
  try{await cli(process.argv.slice(2));}catch(e){console.error('RSEAM: '+(e.stack??e));process.exitCode=1;}
}
