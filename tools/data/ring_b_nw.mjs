// R2aR: offline RSURF/RSEAM consumer. No runtime registration or admission.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {execFileSync,fork} from 'node:child_process';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {readRing,sectorKey} from './ring_common.mjs';
import {parseRow} from './ring_buildings.mjs';
import {clipSegment,gridSegments,boundsOf} from './ring_lib/geometry.mjs';
import {pointInPolygon} from './ring_water.mjs';
import {resolveRingRegion} from '../gfx/ring_regions.mjs';
import {atomicJson,atomicWrite,readHalo,readRows} from '../gfx/ring_lib/stream.mjs';
import {p95,sourceFingerprints} from '../gfx/ring_budget.mjs';
import {withDarwinResourceAdapter} from '../qa/mac/ring_env_probe.mjs';
import {samplePortSide,validateSidecar,hasSeamHeight,surfaceCellSha256} from './ring_seam_heights.mjs';

const ROOT=fileURLToPath(new URL('../../',import.meta.url));
const RING=path.join(ROOT,'tools/data/ring');
const SCRATCH='/work/evidence/scratch';
const CSV_SHA='32fb2fbd593a86c1d8a3f146bc033448ea143fa0adb9a966e048061343ab8c11';
const KEY_SHA='b2f3f3a585d9d53ac86bb069d797ff3e3b3b5299d1d1907138ec8dcb48fdab19';
const SECTORS_SHA='51797e4bac2b9b70ade5734266132fa9123eed85346a05c0507891e7174ed768';
const PROFILES=['T3','T2','T2M','T1','T0'];
const METRICS=['calls','tris','geometryBytes'];
const SURFACE='tools/gfx/ring_lib/surface.mjs';
const SIDECAR='content/cityx/ring_seam/nw.json';
const R1_SEAMS='content/cityx/ring_a/nw/seams.json';
const sha=b=>createHash('sha256').update(b).digest('hex');
const read=p=>JSON.parse(fs.readFileSync(p));
const compare=(a,b)=>a<b?-1:a>b?1:0;
const sorted=v=>Array.isArray(v)?v.map(sorted):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort(compare).map(k=>[k,sorted(v[k])])):v;
const text=v=>JSON.stringify(v)+'\n';
const digest=v=>sha(JSON.stringify(sorted(v)));
const normal=b=>Buffer.from(b.toString('utf8').replaceAll('\r\n','\n'));
const sourceSha=p=>sha(normal(fs.readFileSync(path.join(ROOT,p))));
const pick=(v,keys)=>Object.fromEntries(keys.filter(k=>v[k]!==undefined).map(k=>[k,v[k]]));
const ownedSectors=s=>s.sectors.filter(c=>c.ring==='B'&&c.world!=='out'&&c.rMin>6000&&c.x<0&&c.z<0).sort((a,b)=>a.z-b.z||a.x-b.x);
const putGz=(p,v)=>atomicWrite(p,gzipSync(text(v),{level:9,mtime:0}));
const getGz=p=>JSON.parse(gunzipSync(fs.readFileSync(p)));
const keyBox=k=>{const [x,z]=k.split(',').map(Number);return {minX:x*450,maxX:(x+1)*450,minZ:z*450,maxZ:(z+1)*450};};
const within=(root,p)=>p===root||p.startsWith(root+path.sep);
let apiPromise;
async function api(){
  return apiPromise??=(async()=>{
    // Use the repository's import map, as required by the RSURF/RSEAM APIs.
    await import('../../tests/net/register.mjs');
    const [surface,schema,builder,data,mix,signature,scale]=await Promise.all([
      import('../gfx/ring_lib/surface.mjs'),import('../gfx/cityx_schema.mjs'),import('../gfx/cityx_build.mjs'),
      import('../gfx/xb1_lib/data.mjs'),import('../gfx/xb1_lib/cellmix.mjs'),
      import('../../js/gfx/kits/signature.js'),import('../gfx/ring_scale.mjs')]);
    return {...surface,...schema,...builder,...data,...mix,...signature,...scale};
  })();
}

export function verifyRingBInputs({sectors,ownedKeys,ownedKeySha256,csvSha256,sourceCsvSha256}={}){
  if(sectors?.schema!=='hp.ring.sectors/1'||!Array.isArray(sectors.sectors))throw Error('sectors schema required');
  if(sectors.sectors.some(s=>!Number.isInteger(s.x)||!Number.isInteger(s.z)||s.key!==`${s.x},${s.z}`))throw Error('invalid owned key coordinates');
  const expected=ownedSectors(sectors).map(s=>s.key);
  if(!Array.isArray(ownedKeys)||expected.length!==104||new Set(ownedKeys).size!==104||JSON.stringify(ownedKeys)!==JSON.stringify(expected))throw Error('owned key drift');
  if(ownedKeySha256!==KEY_SHA||sha(ownedKeys.join('\n')+'\n')!==KEY_SHA)throw Error('owned key-sha drift');
  if(csvSha256!==CSV_SHA||sourceCsvSha256!==CSV_SHA)throw Error('CSV sha256 pin mismatch');
  return {ownedKeys:expected,ownedKeySha256:KEY_SHA,csvSha256:CSV_SHA};
}

export function validateCsvRow(fields){
  if(!Array.isArray(fields)||fields.length!==13||fields.some(v=>typeof v!=='string'))throw Error('invalid CSV row field count/types');
  const r=parseRow(fields);
  if(!r?.id||!r.footprint.flat().every(Number.isFinite)||!Number.isFinite(r.cx)||!Number.isFinite(r.cz))throw Error('invalid CSV row geometry/id');
  return r;
}

/** A pure reverse-obligation gate. A finite terrain fallback is never a hit. */
export function verifySeamObligations({seams,sidecar,ownedKeys}={}){
  const host=[],owned=new Set(ownedKeys??[]),expected=new Map();
  if(sidecar?.schema!=='hp.ring.seam-heights/1'||!Array.isArray(sidecar.host)||sidecar.host.length)
    host.push({owner:'RSEAM',reason:'unaccepted height sidecar'});
  for(const [id,p] of Object.entries(sidecar?.ports??{}))if(p.facing)for(const s of [p.a,p.b].filter(s=>s&&owned.has(s.key)))expected.set(id+'|'+s.key,{id,p,s});
  const tol=sidecar?.tolerance;
  if(seams?.schema!=='hp.ring-b.seams/1'||!Array.isArray(seams.obligations)||!tol
    ||seams.tol?.heightM!==tol.heightM||seams.tol?.endpointM!==tol.endpointM)host.push({owner:'R2a',reason:'obligation schema/tolerance'});
  const seen=new Set();let maxDy=0,maxDxz=0;
  for(const o of seams?.obligations??[]){
    const id=o.seamId+'|'+o.ownKey,e=expected.get(id);
    const dy=e&&Number.isFinite(o.y)&&Number.isFinite(e.s.y)?Math.abs(o.y-e.s.y):Infinity;
    if(!e||seen.has(id)||o.edgeId!==e.p.edgeId||JSON.stringify(o.point)!==JSON.stringify(e.p.point)
      ||!e.p.ok||!Number.isFinite(e.p.dy)||!['road','alley','deck'].includes(e.s.ySource)
      ||!['road','alley','deck'].includes(o.ySource)||!Number.isFinite(o.dxz)||o.dxz<0||o.dxz>tol.endpointM
      ||!Number.isFinite(e.s.dxz)||e.s.dxz>tol.endpointM||dy>tol.heightM
      ||o.tol?.heightM!==tol.heightM||o.tol?.endpointM!==tol.endpointM)
      host.push({owner:'RSURF',seamId:o.seamId,ownKey:o.ownKey,edgeId:o.edgeId,dy:Number.isFinite(dy)?dy:null,reason:'missing/mismatched own surface port'});
    seen.add(id);if(Number.isFinite(dy))maxDy=Math.max(maxDy,dy);if(Number.isFinite(o.dxz))maxDxz=Math.max(maxDxz,o.dxz);
  }
  for(const [id,{p,s}] of expected)if(!seen.has(id))host.push({owner:'R2a',seamId:id.split('|')[0],ownKey:s.key,edgeId:p.edgeId,reason:'missing reverse obligation'});
  return {ok:host.length===0,count:seen.size,expected:expected.size,maxDy,maxDxz,host};
}

function allFiles(dir,prefix=''){
  return fs.readdirSync(dir,{withFileTypes:true}).sort((a,b)=>compare(a.name,b.name)).flatMap(e=>{
    if(e.isSymbolicLink())throw Error('symlink in payload');
    const rel=prefix+e.name;
    return e.isDirectory()?allFiles(path.join(dir,e.name),rel+'/'):e.isFile()?[rel]:[];
  });
}
function evidenceFor(dir,files){
  return files.map(p=>{
    const bytes=fs.readFileSync(path.join(dir,p)),raw=p.endsWith('.gz')?gunzipSync(bytes):bytes;
    return {path:p,bytes:bytes.length,sha256Raw:sha(normal(raw))};
  }).sort((a,b)=>compare(a.path,b.path));
}
const payloadFiles=out=>allFiles(out).filter(p=>!p.startsWith('_state/')&&!['sector.json','costs.json','telemetry.json','progress.json','failure.json','partition.json','partition-progress.json','build-audit.json'].includes(p));
function assertScratch(p){if(!within(SCRATCH,path.resolve(p)))throw Error('generation output/scaleDir must be under '+SCRATCH);}
function baseCommit(){return process.env.BASE??execFileSync('git',['rev-list','--max-parents=0','HEAD'],{cwd:ROOT,encoding:'utf8'}).trim();}
async function inputs(csv){
  const m=await api(),sectors=read(path.join(RING,'sectors.json')),keys=ownedSectors(sectors).map(s=>s.key);
  if(sourceSha('tools/data/ring/sectors.json')!==SECTORS_SHA)throw Error('sectors sha256 pin mismatch');
  verifyRingBInputs({sectors,ownedKeys:keys,ownedKeySha256:KEY_SHA,csvSha256:sha(fs.readFileSync(csv)),sourceCsvSha256:read(csv.replace(/\.csv$/i,'.source.json')).sha256});
  for(const q of ['nw','ne','sw','se'])if(read(path.join(ROOT,`content/cityx/ring_a/${q}/sector.json`)).ownedKeys.some(k=>keys.includes(k)))throw Error('R1 ownership overlap '+q);
  const sidecar=read(path.join(ROOT,SIDECAR));validateSidecar(sidecar,'nw');
  if(sidecar.host.length||sidecar.sources.seamsSha256!==sourceSha(R1_SEAMS)||!sidecar.sources.seamsSha256.startsWith('2465403621b5')
    ||sidecar.sources.surfaceSha256!==sourceSha(SURFACE)||sidecar.sources.sectorsSha256!==SECTORS_SHA)throw Object.assign(Error('RSEAM: stale sidecar provenance/host'),{owner:'RSEAM'});
  for(const name of ['endpointM','heightM'])if(sidecar.tolerance[name]!==m.RING_SEAM_TOLERANCE[name])throw Error('RSEAM tolerance drift');
  const facing=Object.values(sidecar.ports).filter(p=>p.facing&&[p.a,p.b].some(s=>s&&keys.includes(s.key)));
  if(facing.length!==142||facing.some(p=>!hasSeamHeight(p,sidecar.tolerance)))throw Error('RSEAM: expected 142 accepted facing ports');
  for(const k of keys.filter(k=>facing.some(p=>[p.a,p.b].some(s=>s?.key===k))))if(sidecar.cells[k]?.surfaceSha256!==sourceSha(SURFACE))throw Error('RSEAM own cell source pin '+k);
  const paths=['tools/data/ring_b_nw.mjs',SURFACE,SIDECAR,R1_SEAMS,'tools/data/ring/sectors.json','docs/gfx/ring_options.json'];
  const sources={base:baseCommit(),csvSha256:CSV_SHA,csvSourceSha256:sha(fs.readFileSync(csv.replace(/\.csv$/i,'.source.json'))),
    sectorsSha256:SECTORS_SHA,surfaceSha256:sourceSha(SURFACE),ringSeamSha256:sourceSha(SIDECAR),r1SeamsSha256:sourceSha(R1_SEAMS),
    files:Object.fromEntries(paths.map(p=>[p,sourceSha(p)])),shared:sourceFingerprints()};
  return {sectors,keys,sidecar,sources,fingerprint:digest(sources)};
}

function lineKeys(pts,owned){
  const b=boundsOf(pts),keys=[];
  for(let z=Math.max(-16,Math.floor(b.minZ/450)-1);z<=Math.min(-1,Math.floor(b.maxZ/450));z++)
    for(let x=Math.max(-16,Math.floor(b.minX/450)-1);x<=Math.min(-1,Math.floor(b.maxX/450));x++){
      const k=`${x},${z}`;if(owned.has(k)&&pts.slice(1).some((p,i)=>clipSegment(pts[i],p,keyBox(k))))keys.push(k);
    }
  return keys.sort(compare);
}
function polygonKeys(p,owned){
  const b=boundsOf(p.outer),keys=[];
  for(const k of owned){const box=keyBox(k);if(b.maxX<box.minX||b.minX>box.maxX||b.maxZ<box.minZ||b.minZ>box.maxZ)continue;
    const corners=[[box.minX,box.minZ],[box.maxX,box.minZ],[box.maxX,box.maxZ],[box.minX,box.maxZ]];
    if(corners.some(([x,z])=>pointInPolygon(x,z,p.outer,p.holes??[]))||[p.outer,...p.holes??[]].some(r=>r.some((q,i)=>clipSegment(q,r[(i+1)%r.length],box))))keys.push(k);
  }return keys.sort(compare);
}
const edgeId=e=>`${e.w}:${e.s}:${e.a}:${e.b}`;
function radialHits(a,b,r){
  const dx=b[0]-a[0],dz=b[1]-a[1],A=dx*dx+dz*dz;if(!A)return [];
  const B=2*(a[0]*dx+a[1]*dz),C=a[0]**2+a[1]**2-r*r,D=B*B-4*A*C;
  return D<=0?[]:[(-B-Math.sqrt(D))/(2*A),(-B+Math.sqrt(D))/(2*A)].filter(t=>t>=0&&t<=1);
}
function sourceInventories(keys){
  const owned=new Set(keys),graph=readRing(RING,'graph'),water=readRing(RING,'water'),poi=readRing(RING,'poi_candidates');
  const edges=[],nodeIds=new Set(),outgoing=new Map(),bridgesByKey=Object.fromEntries(keys.map(k=>[k,[]]));
  const add=p=>outgoing.set(p.id,p);
  for(const e of graph.edges){
    const touched=lineKeys(e.pts,owned);if(!touched.length)continue;
    const id=edgeId(e);edges.push({...pick(e,['w','s','a','b','c','hw','len','ow','br','tn','layer','pts']),ownedKeys:touched});nodeIds.add(e.a);nodeIds.add(e.b);
    if(e.br==='yes')for(const k of touched)bridgesByKey[k].push(e.w);
    let previous;
    for(const part of gridSegments(e.pts)){
      if(previous&&previous.key!==part.key&&owned.has(previous.key)!==owned.has(part.key)){
        const ownKey=owned.has(previous.key)?previous.key:part.key,otherKey=owned.has(previous.key)?part.key:previous.key,[x,z]=otherKey.split(',').map(Number);
        const recipient=x>=0&&z<0?'R2b':x<0&&z>=0?'R2c':null;
        if(recipient){const point=part.p,tag=['cell',id,ownKey,otherKey,point];add({id:'r2e:'+digest(tag).slice(0,24),kind:'cell',source:'graph',edgeId:id,ownKey,otherKey,recipient,point,bridge:e.br==='yes',layer:e.layer??0});}
      }previous=part;
    }
    for(let i=1;i<e.pts.length;i++)for(const t of radialHits(e.pts[i-1],e.pts[i],10000)){
      const a=e.pts[i-1],b=e.pts[i],point=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t],ownKey=sectorKey(...point);
      if(owned.has(ownKey))add({id:'r2e:'+digest(['radial',id,point]).slice(0,24),kind:'radial',radius:10000,source:'graph',edgeId:id,ownKey,otherKey:null,recipient:'R2e',point,bridge:e.br==='yes',layer:e.layer??0});
    }
  }
  const nodes=graph.nodes.filter(n=>nodeIds.has(n.id));
  if(nodeIds.size!==nodes.length)throw Object.assign(Error('R0 graph endpoint node missing'),{owner:'R0'});
  const polygons=water.polygons.map(p=>({p,keys:polygonKeys(p,owned)})).filter(v=>v.keys.length).map(({p,keys})=>({...pick(p,['id','kind','outer','holes','area']),ownedKeys:keys}));
  const candidates=[];
  for(const group of ['fronts','markets','busStops','destinations'])for(const row of poi[group]??[]){
    const key=sectorKey(row.x,row.z);if(!owned.has(key))continue;
    if(row.sector!==key||row.ring!=='B')throw Error('POI source ownership drift '+row.id);
    const reason=group==='busStops'&&(!row.snap||row.unsnapped)?'rejected:unsnapped':group==='destinations'&&row.routeM===null?'rejected:unreachable':'eligible:r0-candidate';
    candidates.push({...pick(row,['id','x','z','kind','src','buildingId','sourceIds','sourceEdge','area','stallsEstimate','road','edge','frontage','streetClass','score','snap','hub','areaHa','routeM','crowM']),group,key,sourceRing:'B',eligible:reason.startsWith('eligible:'),reason});
  }
  return {graph:{schema:'hp.ring-b.graph/1',quadrant:'nw',sourceSchema:graph.schema,clipping:'whole source edges intersecting owned squares, unchanged endpoint IDs',nodes,edges:edges.sort((a,b)=>compare(edgeId(a),edgeId(b)))},
    water:{schema:'hp.ring-b.water/1',quadrant:'nw',sourceSchema:water.schema,clipping:'whole intersecting polygons with holes; no new water mesh',polygons},
    rows:{schema:'hp.ring-b.rows-proposed/1',quadrant:'nw',sourceSchema:poi.schema,candidatesOnly:true,candidates:candidates.sort((a,b)=>compare(a.id,b.id))},
    outgoing:[...outgoing.values()].sort((a,b)=>compare(a.id,b.id)),bridgesByKey};
}

export function selectPreconditionKey(){
  const keys=ownedSectors(read(path.join(RING,'sectors.json'))).map(s=>s.key),own=new Set(keys),side=read(path.join(ROOT,SIDECAR));
  const facing=Object.values(side.ports).filter(p=>p.facing),r1=new Set(read(path.join(ROOT,'content/cityx/ring_a/nw/sector.json')).ownedKeys);
  const adjacent=keys.filter(k=>{const [x,z]=k.split(',').map(Number);return [[x-1,z],[x+1,z],[x,z-1],[x,z+1]].some(p=>r1.has(p.join(',')));});
  const graph=readRing(RING,'graph');
  const bridged=new Set(graph.edges.filter(e=>e.br==='yes').flatMap(e=>lineKeys(e.pts,own)));
  const bridgeKey=adjacent.find(k=>bridged.has(k));
  const count=k=>facing.filter(p=>[p.a,p.b].some(s=>s?.key===k)).length;
  const key=bridgeKey??[...adjacent].sort((a,b)=>count(b)-count(a)||keys.indexOf(a)-keys.indexOf(b))[0];
  return {key,adjacent,bridge:!!bridgeKey,ports:count(key)};
}

async function haloRows(rowsDir,contextDir,key){
  const rows=(await readHalo(rowsDir,key)).filter(r=>r.eligibleRing),contexts=new Map();
  for(const k of new Set(rows.map(r=>r.cells[0])))for await(const c of readRows(path.join(contextDir,k+'.ndjson')))contexts.set(c.id,{...contexts.get(c.id),...c});
  for(const r of rows){Object.assign(r,contexts.get(r.id)??{});if(r.frontDistance===null)r.frontDistance=Infinity;}return rows;
}

async function makeCell(job,key,terrain){
  const m=await api(),started=performance.now(),dir=path.join(job.checkpoints,key),payload=path.join(dir,'payload'),cp=path.join(dir,'checkpoint.json');
  const fingerprint=digest({inputs:job.fingerprint,base:job.sources.base,key});
  if(job.resume&&fs.existsSync(cp)){
    const stored=read(cp),r=stored.record;
    if(r?.fingerprint===fingerprint&&stored.sha256===digest(r)&&JSON.stringify(r.files)===JSON.stringify(evidenceFor(payload,allFiles(payload)))){
      const check=m.validateCityxGfx(read(path.join(payload,'manifest.json')),{dir:payload,deep:true});
      if(check.ok)return {...r,resumed:true};
    }
  }
  fs.rmSync(dir,{recursive:true,force:true});fs.mkdirSync(payload,{recursive:true});
  const surface=await m.ringSurfaceCell({key,terrain,ringData:RING,haloM:60});
  if(!surface.cell||surface.unsupported.length)throw Object.assign(Error('RSURF unsupported '+key+': '+JSON.stringify(surface.unsupported)),{owner:'RSURF',key,fixture:{key,unsupported:surface.unsupported,diagnostics:surface.diagnostics}});
  const obligations=[];
  const originals=new Map(read(path.join(ROOT,R1_SEAMS)).crossings.map(p=>[p.id,p]));
  for(const [seamId,p] of Object.entries(job.sidecar.ports))if(p.facing){
    const side=[p.a,p.b].find(s=>s?.key===key);if(!side)continue;
    const port=originals.get(seamId);if(!port||port.edgeId!==p.edgeId)throw Object.assign(Error('R1a port identity '+seamId),{owner:'R1a',key});
    const sample=await samplePortSide({side,port,cell:surface.cell,terrain});
    obligations.push({seamId,ownKey:key,edgeId:p.edgeId,point:p.point,samplePoint:port.point,y:sample.y,ySource:sample.ySource,dxz:sample.dxz,tol:pick(m.RING_SEAM_TOLERANCE,['heightM','endpointM'])});
  }
  const seamCheck=verifySeamObligations({seams:{schema:'hp.ring-b.seams/1',tol:m.RING_SEAM_TOLERANCE,obligations},sidecar:job.sidecar,ownedKeys:[key]});
  if(!seamCheck.ok)throw Object.assign(Error('RSURF own seam mismatch '+key),{owner:'RSURF',key,fixture:{key,seamCheck,obligations}});
  const outgoing=[];
  for(const port of job.outgoing.filter(p=>p.ownKey===key)){
    const s=await samplePortSide({side:{key,role:'r2:nw'},port,cell:surface.cell,terrain});
    const hit=['road','alley','deck'].includes(s.ySource)&&Number.isFinite(s.y)&&Number.isFinite(s.dxz)&&s.dxz<=m.RING_SEAM_TOLERANCE.endpointM;
    outgoing.push({...port,y:hit?s.y:null,ySource:hit?s.ySource:'none',dxz:s.dxz,terrainY:terrain.height(...port.point),claim:'none',reason:hit?'surface-height-for-R2e':'missing-class-surface-for-R2e'});
  }
  // RSURF.md requires this wrapper: it preserves the original processCell
  // context path, and delegates all typing/assignment/LOD/packing to b1.
  const measured=await m.processRingCell({key,rowsDir:job.rowsDir,contextDir:job.contextDir,ringData:RING,workDir:payload,retain:true,surface});
  const manifest=read(path.join(payload,'manifest.json')),check=m.validateCityxGfx(manifest,{dir:payload,deep:true});
  if(!check.ok||manifest.tiles.length!==1||manifest.tiles[0].key!==key)throw Object.assign(Error('RSURF/b1 deep validation '+key+': '+check.errors.join('; ')),{owner:'RSURF',key,fixture:{key,check}});
  const tile=manifest.tiles[0],decodeStarted=performance.now(),doc=getGz(path.join(payload,tile.file)),decoded=m.decodeCityxDocument(doc);
  const full=tile.fullFile?m.decodeCityxDocument(getGz(path.join(payload,tile.fullFile)),doc):null;
  const decodeBuffers=v=>{if(!v||typeof v!=='object')return;if(v.type&&typeof v.data==='string'){m.decodeCityxBuffer(v);return;}for(const x of Object.values(v))decodeBuffers(x);};
  decodeBuffers(decoded);if(full)decodeBuffers(full);
  const decodeMs=performance.now()-decodeStarted;
  const rows=await haloRows(job.rowsDir,job.contextDir,key),kits=m.loadKits(),prepared=m.prepare(rows,kits);
  const policy=read(path.join(ROOT,'content/gfx/cell_mix.json'));
  const mix=m.cellMix(prepared,policy).find(r=>r.cell===key)??{cell:key,n:0,top:null,overCap:false,waived:false,smallCount:0,smallShare:0,nonSmall:[]};
  let audit={G1:0,G2:0,W1:0,W2:0,W2SS:0,pairs:[],checked:false};
  if(mix.waived){
    const assigned=m.assign(prepared,kits.variants),scope=new Set(prepared.map((r,i)=>r.cells?.includes(key)?i:null).filter(i=>i!==null));
    audit={...m.strictAudit(prepared,assigned,kits.variants,scope),checked:true};
    if(['G1','G2','W1','W2SS'].some(k=>audit[k]!==0))throw Object.assign(Error('XB1R hard audit '+key+': '+JSON.stringify(audit)),{owner:'XB1R',key,fixture:{key,mix,audit}});
  }
  const groundTriangles=m.decodeCityxBuffer(surface.cell.meshes.ground.index).length/3,roadTriangles=surface.diagnostics.meshTriangles.roads;
  const bridgeWays=job.bridgesByKey[key]??[];
  if(bridgeWays.some(w=>!surface.diagnostics.decks.some(d=>d.wayId===w))||bridgeWays.length&&!roadTriangles)throw Object.assign(Error('RSURF missing supported deck '+key),{owner:'RSURF',key,fixture:{key,bridgeWays,decks:surface.diagnostics.decks}});
  if(!groundTriangles||surface.diagnostics.roadOverWater!==0)throw Object.assign(Error('RSURF ground/water audit '+key),{owner:'RSURF',key});
  const {ms:surfaceMs,...diagnostics}=surface.diagnostics;
  const record={key,fingerprint,groundTriangles,roadTriangles,empty:measured.sourceRecords===0&&roadTriangles===0,
    emptyBuildingReason:measured.sourceRecords?null:'no eligible source footprints in this owned cell',emptyRoadReason:roadTriangles?null:'RSURF emitted no road triangles from the complete R0 halo',
    outsideWorldShare:diagnostics.outsideWorldShare,fallbacks:diagnostics.fallbacks,roadOverWater:diagnostics.roadOverWater,unsupported:surface.unsupported,
    bridgeWays,diagnostics,surfaceCellSha256:surfaceCellSha256(surface.cell),records:measured.records,sourceRecords:measured.sourceRecords,
    profiles:measured.profiles,fullFile:tile.fullFile??null,obligations,outgoing,mix,audit,haloRows:rows.length,
    timing:{surfaceMs,decodeMs,wallMs:performance.now()-started,rssBytes:process.memoryUsage().rss,peakRSSKiB:process.resourceUsage().maxRSS},files:evidenceFor(payload,allFiles(payload))};
  atomicJson(cp,{sha256:digest(record),record});return record;
}

function workerHandle(job,slot){
  const execArgv=process.execArgv.filter(a=>!/^--max[-_]old[-_]space[-_]size/.test(a));
  const child=fork(fileURLToPath(import.meta.url),['--worker'],{cwd:ROOT,execArgv:[...execArgv,'--max-old-space-size=1536'],stdio:['ignore','inherit','inherit','ipc']});
  let pending,closed=false,readyResolve,readyReject;
  const ready=new Promise((resolve,reject)=>{readyResolve=resolve;readyReject=reject;});
  const exited=new Promise(resolve=>child.once('close',resolve));
  const failed=e=>{readyReject(e);pending?.reject(e);pending=null;};
  child.on('error',failed);
  child.on('exit',code=>{if(!closed)failed(Error('cell worker '+slot+' exited '+code));});
  child.on('message',message=>{
    if(message.type==='ready'){readyResolve();return;}
    if(message.type==='init-error'){readyReject(Error(message.error));return;}
    const current=pending;pending=null;if(!current)return;
    if(message.ok)current.resolve(message.record);
    else current.reject(Object.assign(Error(message.error),pick(message,['owner','key','fixture','ringFailure'])));
  });
  child.send({type:'init',job});
  return {async run(key){await ready;return new Promise((resolve,reject)=>{pending={resolve,reject};child.send({type:'cell',key});});},
    async close(){closed=true;if(child.connected)child.send({type:'close'});await exited;},
    terminate(){closed=true;child.kill('SIGTERM');}};
}
async function runWorker(){
  let job,terrain;
  process.on('message',async message=>{
    if(message.type==='close'){process.disconnect();return;}
    try{
      if(message.type==='partition'){
        const m=await api(),{csv,scaleDir,out}=message;
        await withDarwinResourceAdapter({scaleDir},()=>m.partitionRing({csv,ringData:RING,scaleDir,out}));
        process.send({type:'partition-done'});process.disconnect();return;
      }
      if(message.type==='init'){job=message.job;terrain=(await api()).ringTerrain({ringData:RING});process.send({type:'ready'});return;}
      if(message.type==='cell')process.send({ok:true,record:await makeCell(job,message.key,terrain)});
    }catch(e){process.send({type:['init','partition'].includes(message.type)?'init-error':'error',ok:false,error:e.message,key:message.key??e.key,owner:e.owner??(/Variant space exhausted/.test(e.message)?'XB1R':'RSURF'),fixture:e.fixture??null,ringFailure:e.ringFailure??null});
      if(message.type==='partition')process.disconnect();
    }
  });
}

async function partitionInProcess({csv,scaleDir,out,onChild=()=>{}}){
  // Release the large partition heap and loadCore cache when this process exits.
  // Cell workers and the parent must fit the same whole-box cgroup limit.
  const child=fork(fileURLToPath(import.meta.url),['--worker'],{cwd:ROOT,execArgv:['--max-old-space-size=2048'],stdio:['ignore','inherit','inherit','ipc']});
  onChild(child);
  let failure,done=false;
  child.on('message',m=>{if(m.type==='partition-done')done=true;else if(m.error)failure=Error(m.error);});
  child.send({type:'partition',csv,scaleDir,out});
  await new Promise((resolve,reject)=>{child.once('error',reject);child.once('close',code=>code===0&&done&&!failure?resolve():reject(failure??Error('partition process exited '+code)));});
  return read(path.join(out,'partition.json'));
}

// Independent cells use local fallback addresses. Assemble a shared catalogue by
// content-addressing existing fallback images and renaming resource references.
// Typed buffers, card layer numbers, faces, geometry and materials are untouched;
// the public cityxPacker owns both wire dictionaries (including FULL references).
async function assemble(out,records,job,inventory){
  const m=await api(),owned=new Set(records.map(r=>r.key)),shared=resolveRingRegion({ring:'B',ringData:RING});
  for(const file of payloadFiles(out))fs.rmSync(path.join(out,file));
  const region={...shared,owns(point,row){return shared.owns(point,row)&&owned.has(shared.classify(point,row).key);}};
  const manifest=await m.buildCityxGfx({region,rows:[],baseCells:[],outDir:out});
  const catalogue=getGz(path.join(out,'cards.json.gz'));catalogue.sets=[];
  catalogue.runtime={mode:'procedural-fallback',sets:{},addresses:[]};
  const layerSets=new Map(),addresses=new Map(),tiles=[],costRows=[],cells={},obligations=[],outgoing=[],telemetry=[];
  const families={};
  for(const r of records){
    m.enforceResources();
    const dir=path.join(job.checkpoints,r.key,'payload'),local=read(path.join(dir,'manifest.json')),tile={...local.tiles[0]},cards=getGz(path.join(dir,'cards.json.gz'));
    const remap=new Map();
    for(const [id,maps] of Object.entries(cards.runtime.sets)){
      const global='fallback-'+digest(maps).slice(0,24);remap.set(id,global);catalogue.runtime.sets[global]=maps;
    }
    for(const set of cards.sets)for(const layer of set.layers)if(!layerSets.has(layer.key))layerSets.set(layer.key,layer);
    for(const [key,set,layer] of cards.runtime.addresses)addresses.set(key,[key,remap.get(set),layer]);
    const sourceDoc=getGz(path.join(dir,tile.file)),cell=m.decodeCityxDocument(sourceDoc);
    const full=tile.fullFile?m.decodeCityxDocument(getGz(path.join(dir,tile.fullFile)),sourceDoc):null;
    const rename=v=>{
      if(!v||typeof v!=='object')return;
      if(v.kind==='card'){
        v.cardSets=v.cardSets.map(s=>remap.get(s)??s);
        v.uids=v.uids.map(s=>s.startsWith('KITCARD/')?'KITCARD/'+(remap.get(s.slice(8))??s.slice(8)):s);
        v.poolKey='kitcard:'+v.cardSets.join('|');
      }
      for(const [k,x] of Object.entries(v))if(k!=='data')rename(x);
    };
    rename(cell);if(full)rename(full);
    const packer=m.cityxPacker(),packed=packer.document(cell),base=packer.counts();putGz(path.join(out,tile.file),packed);
    tile.sha256=sha(fs.readFileSync(path.join(out,tile.file)));tile.downloadBytes=fs.statSync(path.join(out,tile.file)).size;
    if(full){putGz(path.join(out,tile.fullFile),packer.document(full,base));tile.fullSha256=sha(fs.readFileSync(path.join(out,tile.fullFile)));tile.fullBytes=fs.statSync(path.join(out,tile.fullFile)).size;}
    for(const plan of cell.kit.plan)families[plan.kit]=(families[plan.kit]??0)+1;
    tiles.push(tile);obligations.push(...r.obligations);outgoing.push(...r.outgoing);telemetry.push({key:r.key,...r.timing,resumed:!!r.resumed,haloRows:r.haloRows});
    putGz(path.join(out,'surfaces',r.key+'.json.gz'),{schema:'hp.ring-b.surface/1',key:r.key,surfaceSha256:job.sources.surfaceSha256,
      surfaceCellSha256:r.surfaceCellSha256,diagnostics:r.diagnostics,unsupported:r.unsupported,bridgeWays:r.bridgeWays});
    cells[r.key]=pick(r,['records','sourceRecords','empty','emptyBuildingReason','groundTriangles','roadTriangles','emptyRoadReason','outsideWorldShare','fallbacks','roadOverWater','unsupported','bridgeWays','fullFile','surfaceCellSha256']);
    for(const profile of PROFILES){
      const p=tile.profileCosts[profile];costRows.push({key:r.key,profile,calls:p.calls,tris:p.triangles,geometryBytes:p.geometryBytes,
        gzipFullBytes:tile.downloadBytes+(tile.fullBytes??0),gzipLiteBytes:tile.downloadBytes,decodeMs:r.timing.decodeMs,wallMs:r.timing.wallMs});
    }
  }
  // Catalogue keys are semantic; runtime chunk addresses refer to the existing
  // content-addressed one-layer token images, independently of catalogue layers.
  catalogue.sets=[{id:'ring-b-nw',layers:[...layerSets].sort(([a],[b])=>compare(a,b)).map(([,l],i)=>({...l,layer:i}))}];
  catalogue.runtime.addresses=[...addresses].sort(([a],[b])=>compare(a,b)).map(([,v])=>v);
  putGz(path.join(out,'cards.json.gz'),catalogue);
  const cardBytes=fs.readFileSync(path.join(out,'cards.json.gz'));
  manifest.tiles=tiles;manifest.sidecars=tiles.filter(t=>t.fullFile).length;
  manifest.sources.csvSha256=CSV_SHA;
  manifest.histograms={families,renderStyles:{}};
  manifest.sharedCards={...manifest.sharedCards,sha256:sha(cardBytes),downloadBytes:cardBytes.length,
    fallbackBytes:Object.values(catalogue.runtime.sets).flatMap(maps=>Object.values(maps)).reduce((n,im)=>n+Buffer.from(im.data.data,'base64').length,0)};
  manifest.diagnostics={...manifest.diagnostics,records:records.reduce((n,r)=>n+r.records,0),sourceRows:records.reduce((n,r)=>n+r.sourceRecords,0)};
  atomicJson(path.join(out,'manifest.json'),manifest);
  const seams={schema:'hp.ring-b.seams/1',quadrant:'nw',tol:{...m.RING_SEAM_TOLERANCE,source:SURFACE+'#RING_SEAM_TOLERANCE'},
    sources:{sidecarPath:SIDECAR,sidecarSha256:job.sources.ringSeamSha256,r1SeamsPath:R1_SEAMS,r1SeamsSha256:job.sources.r1SeamsSha256,surfaceSha256:job.sources.surfaceSha256},
    obligations:obligations.sort((a,b)=>compare(a.seamId,b.seamId)||compare(a.ownKey,b.ownKey)),
    r2ePorts:outgoing.sort((a,b)=>compare(a.id,b.id)),claim:'none',host:[]};
  const checked=verifySeamObligations({seams,sidecar:job.sidecar,ownedKeys:[...owned]});
  if(!checked.ok)throw Object.assign(Error('RING_B_SEAM6K failed'),{owner:'RSURF',fixture:checked});
  atomicJson(path.join(out,'seams.json'),seams);
  putGz(path.join(out,'graph.json.gz'),inventory.graph);putGz(path.join(out,'water.json.gz'),inventory.water);atomicJson(path.join(out,'rows.proposed.json'),inventory.rows);
  atomicJson(path.join(out,'telemetry.json'),telemetry);atomicJson(path.join(out,'costs.json'),costRows);
  const perCell=read(path.join(ROOT,'docs/gfx/ring_options.json')).profiles,summaries={};
  for(const profile of PROFILES){
    const rows=costRows.filter(r=>r.profile===profile),values=Object.fromEntries(METRICS.map(k=>[k,p95(rows.map(r=>r[k]))]));
    const ratio=Object.fromEntries(METRICS.map(k=>[k,values[k]/perCell[profile].perCell[k]]));
    const farCellOver=['T1','T0'].includes(profile)?rows.filter(r=>METRICS.some(k=>r[k]/perCell[profile].perCell[k]>1)).map(r=>r.key):[];
    summaries[profile]={...values,ratio,farCellOver,perCell:perCell[profile].perCell};
    console.log(`RING_B_COST_P95: ${profile} calls=${values.calls} tris=${values.tris} bytes=${values.geometryBytes} ratio=${JSON.stringify(ratio)}`);
  }
  const files=evidenceFor(out,payloadFiles(out)),byKey=new Map(job.sectors.sectors.map(s=>[s.key,s]));
  const index={schema:'hp.ring-b.sector/1',quadrant:'nw',tile:450,playableRadius:10000,ownedKeys:records.map(r=>r.key),ownedKeySha256:records.length===104?KEY_SHA:sha(records.map(r=>r.key).join('\n')+'\n'),
    sourceRingByKey:Object.fromEntries(records.map(r=>[r.key,'B'])),worldByKey:Object.fromEntries(records.map(r=>[r.key,byKey.get(r.key).world])),sources:job.sources,
    manifest:{path:'manifest.json',sha256Raw:files.find(f=>f.path==='manifest.json').sha256Raw},inventory:files,cells,
    costs:{claim:'none',budgetChoice:'O0',optionsSha256:sourceSha('docs/gfx/ring_options.json'),units:{calls:'draw calls',tris:'triangles',geometryBytes:'decoded geometry bytes',gzipFullBytes:'LITE plus optional FULL, excluding shared cards',gzipLiteBytes:'LITE payload',decodeMs:'CPU gunzip, wire and typed-buffer decode of LITE plus FULL',wallMs:'whole cell, including shared builder and audit'},rows:costRows,p95:summaries},
    mix:{cells:records.map(r=>({key:r.key,mix:r.mix,audit:r.audit,haloRows:r.haloRows})),host:records.filter(r=>r.mix.overCap&&!r.mix.waived).map(r=>({owner:'HOST',key:r.key,reason:'not-waived family cap',mix:r.mix}))},
    determinism:{inventoriesInclude:'all retained payloads, including surfaces/graph/water/rows/seams',telemetryExcluded:'sector cost timers, costs.json, telemetry.json and _state/; no volatile values in payload inventory'},
    status:records.length===104?'measured':'probe'};
  atomicJson(path.join(out,'sector.json'),index);
  console.log(`RING_B_SEAM6K: ${records.length===104?'PASS':'PROBE'} ${checked.count}/${checked.expected} maxDy=${checked.maxDy} tol=${m.RING_SEAM_TOLERANCE.heightM}`);
  return index;
}

/** Deep-check payload, sources, graph/water/rows and the reverse surface samples. */
export async function validateRingBSector(out,{complete=true}={}){
  const m=await api(),index=read(path.join(out,'sector.json')),seams=read(path.join(out,'seams.json')),sidecar=read(path.join(ROOT,SIDECAR));
  const keys=ownedSectors(read(path.join(RING,'sectors.json'))).map(s=>s.key),actual=index.ownedKeys;
  const require=(ok,reason)=>{if(!ok)throw Error('check: '+reason);};
  require(index.schema==='hp.ring-b.sector/1'&&index.quadrant==='nw'&&index.tile===450&&index.playableRadius===10000,'sector schema');
  require(Array.isArray(actual)&&actual.length===new Set(actual).size&&actual.every(k=>keys.includes(k)),'unique owned keys');
  require(!complete||JSON.stringify(actual)===JSON.stringify(keys)&&index.ownedKeySha256===KEY_SHA&&index.status==='measured','104 owned keys');
  require(index.sources.surfaceSha256===sourceSha(SURFACE)&&index.sources.ringSeamSha256===sourceSha(SIDECAR)&&index.sources.r1SeamsSha256===sourceSha(R1_SEAMS),'surface/seam source pins');
  for(const [p,pin] of Object.entries(index.sources.files))require(sourceSha(p)===pin,'source pin '+p);
  require(index.sources.base===baseCommit()&&index.sources.csvSha256===CSV_SHA,'BASE/CSV pins');
  const sectors=new Map(read(path.join(RING,'sectors.json')).sectors.map(s=>[s.key,s]));
  require(actual.every(k=>index.sourceRingByKey[k]==='B'&&index.worldByKey[k]===sectors.get(k).world),'source ring/WORLD ownership');
  require(index.costs.claim==='none'&&index.costs.budgetChoice==='O0','no admission claim');
  require(JSON.stringify(index.inventory)===JSON.stringify(evidenceFor(out,payloadFiles(out))),'inventory bytes/SHA');
  require(index.manifest.sha256Raw===index.inventory.find(f=>f.path==='manifest.json')?.sha256Raw,'manifest pin');
  const manifest=read(path.join(out,'manifest.json')),checked=m.validateCityxGfx(manifest,{dir:out,deep:true});
  require(checked.ok,'deep geometry: '+checked.errors.join('; '));
  require(JSON.stringify(manifest.tiles.map(t=>t.key))===JSON.stringify(actual),'manifest owned keys');
  const seamCheck=verifySeamObligations({seams,sidecar,ownedKeys:actual});require(seamCheck.ok,'seams '+JSON.stringify(seamCheck.host));
  require(seams.sources.sidecarSha256===sourceSha(SIDECAR)&&seams.sources.r1SeamsSha256===sourceSha(R1_SEAMS)&&seams.sources.surfaceSha256===sourceSha(SURFACE),'seam provenance');
  for(const name of ['heightM','endpointM'])require(seams.tol[name]===m.RING_SEAM_TOLERANCE[name],'tolerance '+name);
  const r1=new Map(read(path.join(ROOT,R1_SEAMS)).crossings.map(p=>[p.id,p]));
  const terrain=m.ringTerrain({ringData:RING});
  for(const tile of manifest.tiles){
    const cell=m.decodeCityxDocument(getGz(path.join(out,tile.file))),s=getGz(path.join(out,'surfaces',tile.key+'.json.gz')),c=index.cells[tile.key];
    require(m.decodeCityxBuffer(cell.meshes.ground.index).length/3===c.groundTriangles&&c.groundTriangles>0,'ground '+tile.key);
    require((cell.meshes.roads?m.decodeCityxBuffer(cell.meshes.roads.index).length/3:0)===c.roadTriangles&&(c.roadTriangles>0||!!c.emptyRoadReason),'roads '+tile.key);
    require(s.diagnostics.roadOverWater===0&&c.roadOverWater===0&&s.unsupported.length===0,'water/unsupported '+tile.key);
    require(s.surfaceSha256===index.sources.surfaceSha256&&s.diagnostics.outsideWorldShare===c.outsideWorldShare&&c.outsideWorldShare>=0&&c.outsideWorldShare<=1,'partial WORLD '+tile.key);
    require(c.bridgeWays.every(w=>s.diagnostics.decks.some(d=>d.wayId===w&&d.pts.length&&d.pts.every(p=>p.length===3&&p.every(Number.isFinite)))),'deck '+tile.key);
    for(const o of seams.obligations.filter(o=>o.ownKey===tile.key)){
      const sampled=await samplePortSide({side:{key:tile.key,role:'r2:nw'},port:r1.get(o.seamId),cell,terrain});
      require(['road','alley','deck'].includes(sampled.ySource)&&Number.isFinite(sampled.y)&&Math.abs(sampled.y-o.y)<=m.RING_SEAM_TOLERANCE.heightM&&sampled.dxz<=m.RING_SEAM_TOLERANCE.endpointM,'packed own port '+o.seamId);
    }
    for(const profile of PROFILES){
      const cost=index.costs.rows.find(r=>r.key===tile.key&&r.profile===profile),p=tile.profileCosts[profile];
      require(cost&&['calls','tris','geometryBytes','gzipFullBytes','gzipLiteBytes','decodeMs','wallMs'].every(k=>Number.isFinite(cost[k])&&cost[k]>=0),'finite costs '+tile.key+'/'+profile);
      require(cost.calls===p.calls&&cost.tris===p.triangles&&cost.geometryBytes===p.geometryBytes&&cost.gzipLiteBytes===tile.downloadBytes&&cost.gzipFullBytes===tile.downloadBytes+(tile.fullBytes??0),'surface-inclusive cost '+tile.key+'/'+profile);
    }
  }
  require(index.costs.rows.length===actual.length*5,'five cost rows per cell');
  const hard=index.mix.cells.filter(r=>r.mix.waived);require(hard.every(r=>r.audit.checked&&['G1','G2','W1','W2SS'].every(k=>r.audit[k]===0)),'XB1R hard audit');
  const graph=getGz(path.join(out,'graph.json.gz')),nodeIds=new Set(graph.nodes.map(n=>n.id)),sourceGraph=new Map(readRing(RING,'graph').edges.map(e=>[edgeId(e),e]));
  require(graph.schema==='hp.ring-b.graph/1','graph schema');
  for(const e of graph.edges){const source=sourceGraph.get(edgeId(e));require(source&&nodeIds.has(e.a)&&nodeIds.has(e.b)&&e.ownedKeys.every(k=>actual.includes(k))&&JSON.stringify(e.pts)===JSON.stringify(source.pts),'source graph edge '+edgeId(e));}
  const water=getGz(path.join(out,'water.json.gz')),sourceWater=new Map(readRing(RING,'water').polygons.map(p=>[p.id,p]));
  require(water.schema==='hp.ring-b.water/1','water schema');
  for(const p of water.polygons){const source=sourceWater.get(p.id);require(source&&JSON.stringify(p.outer)===JSON.stringify(source.outer)&&JSON.stringify(p.holes)===JSON.stringify(source.holes)&&p.ownedKeys.every(k=>actual.includes(k)),'source water polygon '+p.id);}
  const rows=read(path.join(out,'rows.proposed.json')),poi=readRing(RING,'poi_candidates');
  require(rows.schema==='hp.ring-b.rows-proposed/1'&&rows.candidatesOnly===true,'proposed rows only');
  for(const r of rows.candidates){const source=poi[r.group]?.find(s=>s.id===r.id);require(source&&source.x===r.x&&source.z===r.z&&r.key===sectorKey(r.x,r.z)&&actual.includes(r.key)&&source.ring==='B','source POI '+r.id);}
  const expectedInventories=sourceInventories(actual);
  require(digest(graph)===digest(expectedInventories.graph)&&digest(water)===digest(expectedInventories.water)&&digest(rows)===digest(expectedInventories.rows),'complete source graph/water/row inventories');
  require(JSON.stringify(seams.r2ePorts.map(p=>p.id))===JSON.stringify(expectedInventories.outgoing.map(p=>p.id))&&seams.r2ePorts.every(p=>p.claim==='none'&&(p.y===null&&p.reason==='missing-class-surface-for-R2e'||Number.isFinite(p.y)&&['road','alley','deck'].includes(p.ySource))),'R2e source ports');
  const result={ok:true,keys:actual.length,deep:checked,seams:seamCheck,inventorySha256:digest(index.inventory),bytes:index.inventory.reduce((n,f)=>n+f.bytes,0),largest:[...index.inventory].sort((a,b)=>b.bytes-a.bytes)[0]};
  atomicJson(path.join(out,'_state','validation.json'),result);return result;
}

export async function checkRingBSectors(a,b){
  const first=await validateRingBSector(a),again=await validateRingBSector(b);
  if(first.inventorySha256!==again.inventorySha256||JSON.stringify(read(path.join(a,'sector.json')).inventory)!==JSON.stringify(read(path.join(b,'sector.json')).inventory))throw Error('check: independent inventories differ');
  console.log('RING_B_DET: PASS '+first.inventorySha256);return first;
}

export async function buildRingBSector(options){
  const {csv,out,check,resume=false,workers=1,keys:requested}=options??{};
  if(typeof out!=='string'||!out)throw Error('--out required');
  if(check)return checkRingBSectors(path.resolve(out),path.resolve(check));
  if(typeof csv!=='string'||!csv)throw Error('--csv required');
  if(!Number.isInteger(Number(workers))||workers<1||workers>4)throw Error('--workers must be an integer 1..4');
  assertScratch(out);
  if(!resume&&fs.existsSync(out)&&fs.readdirSync(out).length)throw Error('fresh output required; use --resume for fingerprinted checkpoints');
  fs.mkdirSync(out,{recursive:true});
  const started=performance.now(),m=await api(),verified=await inputs(csv);
  let selected=requested?Array.isArray(requested)?requested:requested.split(';'):verified.keys;
  if(!selected.length||new Set(selected).size!==selected.length||selected.some(k=>!verified.keys.includes(k)))throw Error('unknown/duplicate OWN --keys');
  selected=verified.keys.filter(k=>selected.includes(k));
  const state=path.join(out,'_state'),scaleDir=path.join(state,'scale'),partitionFile=path.join(state,'partition-cache.json');assertScratch(scaleDir);fs.mkdirSync(state,{recursive:true});
  const progress={schema:'hp.ring-b.progress/1',base:verified.sources.base,fingerprint:verified.fingerprint,expected:104,scheduled:selected.length,completed:0,workers:Number(workers),workerHeapMiB:1536,stage:'partition',peakCgroupBytes:0,peakTmpfsBytes:0,peakParentRSSBytes:0,cells:{}};
  const save=()=>atomicJson(path.join(out,'progress.json'),{...progress,elapsedMs:performance.now()-started});
  let handles=[],resourceFailure;
  const monitor=()=>{try{const s=m.enforceResources();progress.peakCgroupBytes=Math.max(progress.peakCgroupBytes,s.cgroupBytes);progress.peakTmpfsBytes=Math.max(progress.peakTmpfsBytes,s.tmpfsBytes);progress.peakParentRSSBytes=Math.max(progress.peakParentRSSBytes,s.rssBytes);save();}
    catch(e){resourceFailure=e;progress.resourceFailure=e.message;for(const h of handles)h.terminate();save();}};
  monitor();if(resourceFailure)throw resourceFailure;
  const interval=setInterval(monitor,1000);
  try{
    const partitionFingerprint=digest({csv:verified.sources.csvSha256,source:verified.sources.csvSourceSha256,base:verified.sources.base,shared:verified.sources.shared,halo:60});
    let partition;
    if(resume&&fs.existsSync(partitionFile)){const c=read(partitionFile);if(c.fingerprint===partitionFingerprint&&fs.existsSync(c.partition.rowsDir)&&fs.existsSync(c.partition.contextDir)
      &&JSON.stringify(c.files)===JSON.stringify(evidenceFor(scaleDir,allFiles(scaleDir))))partition=c.partition;}
    if(!partition){
      // Never call ring_scale.verifyInputs: box MANIFEST is a different contract.
      partition=await partitionInProcess({csv,scaleDir,out:state,onChild:child=>{handles=[{terminate:()=>child.kill('SIGTERM'),async close(){if(child.connected)child.kill('SIGTERM');}}];}});
      handles=[];
      atomicJson(partitionFile,{fingerprint:partitionFingerprint,partition,files:evidenceFor(scaleDir,allFiles(scaleDir))});
    }
    progress.partitionMs=performance.now()-started;progress.partition={counts:partition.counts,spillPeakBytes:partition.spillPeakBytes};progress.stage='cells';monitor();if(resourceFailure)throw resourceFailure;
    const inventory=sourceInventories(selected),partitionDigest=digest(read(partitionFile).files),job={...verified,fingerprint:digest({inputs:verified.fingerprint,partitionDigest}),rowsDir:partition.rowsDir,contextDir:partition.contextDir,checkpoints:path.join(state,'checkpoints'),resume,outgoing:inventory.outgoing,bridgesByKey:inventory.bridgesByKey};
    handles=Array.from({length:Math.min(Number(workers),selected.length)},(_,slot)=>workerHandle(job,slot));
    let cursor=0,failure;const results=[];
    await Promise.all(handles.map(async h=>{while(!failure&&!resourceFailure&&cursor<selected.length){const key=selected[cursor++];try{
      const record=await h.run(key);results.push(record);progress.completed++;progress.cells[key]={wallMs:record.timing.wallMs,peakRSSKiB:record.timing.peakRSSKiB,resumed:!!record.resumed};
      monitor();console.log('RING_B_CELL: '+key+' '+progress.completed+'/'+selected.length+' '+Math.round(record.timing.wallMs)+'ms');
    }catch(e){failure??=e;}}}));
    await Promise.all(handles.map(h=>h.close()));handles=[];
    if(resourceFailure)throw resourceFailure;if(failure)throw failure;
    progress.stage='assemble';save();const rank=new Map(selected.map((k,i)=>[k,i]));results.sort((a,b)=>rank.get(a.key)-rank.get(b.key));
    const index=await assemble(out,results,job,inventory);
    const validation=await validateRingBSector(out,{complete:!requested});progress.stage='finished';monitor();if(resourceFailure)throw resourceFailure;
    if(requested&&selected.length===1)console.log(`RING_B_PRE: PASS ${selected[0]} ${Math.round(performance.now()-started)}`);
    console.log(JSON.stringify({stage:'finished',keys:selected.length,wallMs:performance.now()-started,peakCgroupBytes:progress.peakCgroupBytes,peakTmpfsBytes:progress.peakTmpfsBytes,peakWorkerRSSKiB:Math.max(...results.map(r=>r.timing.peakRSSKiB)),validation}));
    return index;
  }catch(e){progress.stage='failed';progress.error=e.message;progress.owner=e.owner??null;save();atomicJson(path.join(out,'failure.json'),{error:e.message,owner:e.owner??null,key:e.key??null,fixture:e.fixture??null,ringFailure:e.ringFailure??null,completed:progress.completed,expected:104});throw e;}
  finally{clearInterval(interval);await Promise.allSettled(handles.map(h=>h.close()));}
}

async function main(args){
  if(args.length===1&&args[0]==='--worker'){await runWorker();return;}
  const names={'--csv':'csv','--out':'out','--check':'check','--workers':'workers','--keys':'keys'},options={};
  for(let i=0;i<args.length;i++){
    if(args[i]==='--resume'&&!options.resume){options.resume=true;continue;}
    const flag=args[i],key=names[flag],v=args[++i];if(!key||!v||v.startsWith('--')||options[key]!==undefined)throw Error('invalid argument '+flag);
    options[key]=key==='workers'?Number(v):v;
  }
  await buildRingBSector(options);
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url)main(process.argv.slice(2)).catch(e=>{console.error(JSON.stringify({error:e.message,owner:e.owner??null,key:e.key??null}));process.exitCode=1;});
