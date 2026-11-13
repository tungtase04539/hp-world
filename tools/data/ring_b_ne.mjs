// Offline NE ring-B adapter. Surface, typing, assignment and LOD stay upstream.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {execFileSync} from 'node:child_process';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads';

const ROOT=path.resolve(fileURLToPath(new URL('../../',import.meta.url)));
const RING=path.join(ROOT,'tools/data/ring');
const SELF=fileURLToPath(import.meta.url);
export const OWN_SHA256='ca5ba2d62cf2ab6841c984e3b6ccc646b1f42149c66623d2fae38cb76fc1ab41';
export const CSV_SHA256='32fb2fbd593a86c1d8a3f146bc033448ea143fa0adb9a966e048061343ab8c11';
const PROFILES=['T3','T2','T2M','T1','T0'];
const SURFACE='tools/gfx/ring_lib/surface.mjs';
const SEAM='content/cityx/ring_seam/ne.json';
const compare=(a,b)=>a<b?-1:a>b?1:0;
const sha=b=>createHash('sha256').update(b).digest('hex');
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'));
const ordered=v=>Array.isArray(v)?v.map(ordered):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort(compare).map(k=>[k,ordered(v[k])])):v;
const text=v=>JSON.stringify(ordered(v))+'\n';
function atomic(file,bytes){fs.mkdirSync(path.dirname(file),{recursive:true});const tmp=file+'.tmp';fs.writeFileSync(tmp,bytes);fs.renameSync(tmp,file);}
const json=(file,v)=>atomic(file,text(v));
const gz=(file,v)=>atomic(file,gzipSync(Buffer.from(text(v)),{level:6,mtime:0}));
const raw=file=>{const b=fs.readFileSync(file);return Buffer.from((file.endsWith('.gz')?gunzipSync(b):b).toString('utf8').replaceAll('\r\n','\n'));};
const ungz=file=>JSON.parse(raw(file));
function files(dir,prefix=''){return fs.readdirSync(path.join(dir,prefix),{withFileTypes:true}).sort((a,b)=>compare(a.name,b.name)).flatMap(e=>e.isDirectory()?files(dir,path.join(prefix,e.name)):e.isFile()?[path.join(prefix,e.name).replaceAll('\\','/')]:[]);}
export function inventory(dir){return files(dir).map(p=>({path:p,bytes:fs.statSync(path.join(dir,p)).size,sha256Raw:sha(raw(path.join(dir,p)))}));}
function baseSha(){if(process.env.RING_B_BASE)return process.env.RING_B_BASE;try{return execFileSync('git',['rev-list','--max-parents=0','HEAD'],{cwd:ROOT,encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim();}catch{return 'worktree';}}
const gitBytes=(base,p)=>{try{return execFileSync('git',['show',base+':'+p],{cwd:ROOT,maxBuffer:40*1024**2,stdio:['ignore','pipe','ignore']});}catch{return fs.readFileSync(path.join(ROOT,p));}};

let apiPromise;
async function apis(){
  return apiPromise??=(async()=>{
    await import('../../tests/net/register.mjs');
    const [surface,regions,scale,stream,schema,data,mix,signature,common,budget]=await Promise.all([
      import('../gfx/ring_lib/surface.mjs'),import('../gfx/ring_regions.mjs'),import('../gfx/ring_scale.mjs'),
      import('../gfx/ring_lib/stream.mjs'),import('../gfx/cityx_schema.mjs'),import('../gfx/xb1_lib/data.mjs'),
      import('../gfx/xb1_lib/cellmix.mjs'),import('../../js/gfx/kits/signature.js'),import('./ring_common.mjs'),import('../gfx/ring_budget.mjs')
    ]);
    return {...surface,...regions,...scale,...stream,...schema,...data,...mix,...signature,...common,p95:budget.p95,sourceFingerprints:budget.sourceFingerprints};
  })();
}

export function ownedKeys(sectors=read(path.join(RING,'sectors.json')).sectors,expectedSha256=OWN_SHA256){
  const keys=sectors.filter(s=>s.ring==='B'&&s.world!=='out'&&s.rMin>6000&&s.x>=0&&s.z<0)
    .sort((a,b)=>a.z-b.z||a.x-b.x).map(s=>s.key);
  if(keys.length!==183||new Set(keys).size!==183||sha(keys.join('\n')+'\n')!==expectedSha256||expectedSha256!==OWN_SHA256)throw Error('R2b owned key-sha drift');
  for(const q of ['nw','ne','sw','se']){const f=path.join(ROOT,`content/cityx/ring_a/${q}/sector.json`);if(fs.existsSync(f)&&read(f).ownedKeys.some(k=>keys.includes(k)))throw Error('R2b foreign ring-A owner '+q);}
  return keys;
}

export function verifyInputs({csv,keySha256=OWN_SHA256,base=baseSha()}={}){
  const keys=ownedKeys(undefined,keySha256);
  if(!csv||sha(fs.readFileSync(csv))!==CSV_SHA256)throw Error('R2b CSV SHA mismatch');
  const sourceFile=csv.replace(/\.csv$/i,'.source.json'),source=read(sourceFile);
  if(source.sha256!==CSV_SHA256)throw Error('R2b CSV source SHA mismatch');
  const seamsPath='content/cityx/ring_a/ne/seams.json',side=read(path.join(ROOT,SEAM));
  const seamsSha256=sha(gitBytes(base,seamsPath)),surfaceSha256=sha(gitBytes(base,SURFACE));
  if(side.sources.seamsSha256!==seamsSha256)throw Error('RSEAM seamsSha256 does not equal BASE R1b seams');
  if(side.sources.surfaceSha256!==surfaceSha256||sha(fs.readFileSync(path.join(ROOT,SURFACE)))!==surfaceSha256)throw Error('RSEAM/RSURF surface source pin mismatch');
  if(side.host?.length)throw Error('RSEAM has unresolved host items');
  const contracts=['tools/data/ring_common.mjs','tools/gfx/ring_regions.mjs','tools/gfx/ring_scale.mjs','tools/gfx/ring_lib/cell.mjs',SURFACE,'tools/gfx/cityx_build.mjs','tools/gfx/cityx_schema.mjs','tools/gfx/xb1_lib/cellmix.mjs','docs/gfx/ring_options.json','tools/data/ring/MANIFEST.json'];
  const sources={BASE:base,csvSha256:CSV_SHA256,csvSourceSha256:sha(fs.readFileSync(sourceFile)),ownedKeysSha256:OWN_SHA256,
    sectorsSha256:sha(fs.readFileSync(path.join(RING,'sectors.json'))),surfaceSha256,seamsSha256,seamHeightsSha256:sha(fs.readFileSync(path.join(ROOT,SEAM))),
    toolSha256:sha(fs.readFileSync(SELF)),contracts:Object.fromEntries(contracts.map(p=>[p,sha(fs.readFileSync(path.join(ROOT,p)))]))};
  return {keys,sources,side,source};
}

/** The RSEAM sampler owns both the inward-point and horizontal-distance rules. */
export async function checkCellSeams({key,cell,terrain,sidecar=read(path.join(ROOT,SEAM))}){
  const {RING_SEAM_TOLERANCE}=await apis();
  const {samplePortSide,hasSeamHeight}=await import('./ring_seam_heights.mjs');
  const ports=[];
  for(const [id,p]of Object.entries(sidecar.ports)){
    if(!p.facing)continue;const side=[p.a,p.b].find(s=>s?.key===key);if(!side)continue;
    if(!hasSeamHeight(p,sidecar.tolerance))throw Error('RSEAM missing real seam height '+id);
    if(sidecar.cells[key]?.surfaceSha256!==sidecar.sources.surfaceSha256)throw Error('RSEAM cell source pin '+key);
    const sample=await samplePortSide({side:{key,role:'r2:ne'},port:p,cell,terrain});
    const dy=Number.isFinite(sample.y)?Math.abs(sample.y-side.y):null;
    const ok=['road','alley','deck'].includes(sample.ySource)&&Number.isFinite(sample.dxz)&&sample.dxz<=RING_SEAM_TOLERANCE.endpointM&&dy!==null&&dy<=RING_SEAM_TOLERANCE.heightM;
    const result={id,edgeId:p.edgeId,fromKey:key,toKey:[p.a,p.b].find(s=>s&&s.key!==key)?.key??key,point:p.point,
      y:sample.y,referenceY:side.y,ySource:sample.ySource,dxz:sample.dxz,dy,ok,owner:ok?null:'RSURF/RSEAM'};
    if(!ok){const e=Error('RSURF/RSEAM seam mismatch '+id);e.fixture=result;throw e;}ports.push(result);
  }
  return ports.sort((a,b)=>compare(a.id,b.id));
}

async function haloRows(partition,key,a){
  const rows=(await a.readHalo(partition.rowsDir,key,60)).filter(r=>r.eligibleRing),contexts=new Map();
  for(const k of new Set(rows.map(r=>r.cells[0])))for await(const c of a.readRows(path.join(partition.contextDir,k+'.ndjson')))contexts.set(c.id,{...contexts.get(c.id),...c});
  for(const row of rows){Object.assign(row,contexts.get(row.id)??{});if(row.frontDistance===null)row.frontDistance=Infinity;}
  return rows;
}
function stripNames(v){return Array.isArray(v)?v.map(stripNames):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).filter(([k])=>!/^(name|operator|brand|company|shopName|businessName)$/i.test(k)).map(([k,x])=>[k,stripNames(x)])):v;}
function prefixCards(v,prefix){
  if(Array.isArray(v))return v.map(x=>prefixCards(x,prefix));
  if(v&&typeof v==='object')return Object.fromEntries(Object.entries(v).map(([k,x])=>[k,k==='cardSets'?x.map(s=>prefix+s):k==='uids'?x.map(s=>s.startsWith('KITCARD/')?'KITCARD/'+prefix+s.slice(8):s):prefixCards(x,prefix)]));
  return v;
}
function cellCatalogue(c,prefix){
  return {...c,sets:c.sets.map(s=>({...s,id:prefix+s.id})),runtime:{...c.runtime,
    sets:Object.fromEntries(Object.entries(c.runtime?.sets??{}).map(([id,maps])=>[prefix+id,maps])),
    addresses:(c.runtime?.addresses??[]).map(([key,set,layer])=>[key,prefix+set,layer])}};
}

async function buildCell({key,partition,out,fingerprint}){
  const started=performance.now(),a=await apis(),terrain=a.ringTerrain({ringData:RING});
  const surface=await a.ringSurfaceCell({key,terrain,ringData:RING,haloM:60});
  if(!surface.cell){const e=Error('RSURF unsupported bridge blocks '+key);e.fixture={key,unsupported:surface.unsupported};throw e;}
  if(surface.diagnostics.roadOverWater!==0)throw Error('RSURF road over water '+key);
  const seamPorts=await checkCellSeams({key,cell:surface.cell,terrain});
  const rows=await haloRows(partition,key,a),base=a.resolveRingRegion({ring:'B',ringData:RING});
  const region={...base,owns([x,z]){return `${Math.floor(x/450)},${Math.floor(z/450)}`===key;}};
  const work=path.join(out,'work',key);fs.rmSync(work,{recursive:true,force:true});
  // RSURF's supported adapter delegates to measureCell -> buildCityxGfx with
  // the caller's full-square surface retained in baseCells.
  const measured=await a.measureRingCell({key,rows,region,out:work,retain:true,surface});
  const manifest=read(path.join(work,'manifest.json')),checked=a.validateCityxGfx(manifest,{dir:work,deep:true});
  if(checked.errors.length){const e=Error('RSURF full cell deep schema '+key);e.fixture={key,errors:checked.errors};throw e;}
  if(manifest.tiles.length!==1||manifest.tiles[0].key!==key)throw Error('R2b emitted foreign cell '+key);
  const tile={...manifest.tiles[0]},prefix='ne_'+key.replace(',','_')+'_';
  const payload=path.join(out,'payload'),catFile='catalogs/'+key.replace(',','_')+'.json.gz';
  const catalogue=cellCatalogue(ungz(path.join(work,'cards.json.gz')),prefix);gz(path.join(payload,catFile),catalogue);
  const packed=prefixCards(ungz(path.join(work,tile.file)),prefix);gz(path.join(payload,tile.file),packed);
  let full=null;if(tile.fullFile){full=prefixCards(ungz(path.join(work,tile.fullFile)),prefix);gz(path.join(payload,tile.fullFile),full);tile.fullSha256=sha(fs.readFileSync(path.join(payload,tile.fullFile)));tile.fullBytes=fs.statSync(path.join(payload,tile.fullFile)).size;}
  tile.sha256=sha(fs.readFileSync(path.join(payload,tile.file)));tile.downloadBytes=fs.statSync(path.join(payload,tile.file)).size;
  const t=performance.now(),decoded=a.decodeCityxDocument(packed),liteDecodeMs=performance.now()-t;
  const fullStarted=performance.now();if(full)a.decodeCityxDocument(full,packed);
  const fullDecodeMs=liteDecodeMs+(full?performance.now()-fullStarted:0),decodeMs=fullDecodeMs;
  if(!decoded.meshes.ground)throw Error('RSURF missing ground '+key);
  if(surface.cell.meshes.roads&&!decoded.meshes.roads)throw Error('RSURF dropped roads '+key);
  const prepared=a.prepare(rows,a.loadKits());
  for(let i=0;i<prepared.length;i++)if(rows[i].sourceExact&&rows[i].src!=='band'){const p=a.prepare([{...rows[i],id:rows[i].sourceId}],a.loadKits())[0];prepared[i]={...prepared[i],type:p.type,ctx:p.ctx};}
  const mixes=a.cellMix(prepared,read(path.join(ROOT,'content/gfx/cell_mix.json'))).filter(m=>m.cell===key);
  const assignment=a.assign(prepared,a.loadKits().variants),scope=new Set(prepared.map((r,i)=>r.cells?.includes(key)&&mixes.some(m=>m.waived)?i:null).filter(i=>i!==null));
  const audit=a.strictAudit(prepared,assignment,a.loadKits().variants,scope);
  if(['G1','G2','W1','W2SS'].some(k=>audit[k]!==0)){const e=Error('XB1R hard gate '+key);e.fixture={key,audit,mixes};throw e;}
  const {ms:surfaceMs,...diagnostics}=surface.diagnostics;
  const stable={key,tile,catalogue:catFile,sourceRecords:measured.sourceRecords,records:measured.records,empty:measured.sourceRecords===0,
    diagnostics:{...diagnostics,outsideWorldFallback:diagnostics.outsideWorldShare>0?'ringTerrain.height (no invented heights)':'none'},
    seamPorts,mix:mixes,audit,geometryCuts:measured.geometryCuts,ids:decoded.kit.plan.map(p=>p.id),
    surfaceSha256:sha(text(surface.cell)),fingerprint};
  const buildMs=performance.now()-started;
  const metrics={key,buildMs,measureMs:measured.ms,surfaceMs,decodeMs,liteDecodeMs,fullDecodeMs,profiles:Object.fromEntries(PROFILES.map(p=>[p,{...measured.profiles[p],liteGzipBytes:tile.downloadBytes,fullGzipBytes:tile.downloadBytes+(tile.fullBytes??0),fullSidecarGzipBytes:tile.fullBytes??0,decodeMs:['T3','T2'].includes(p)?fullDecodeMs:liteDecodeMs,buildMs}])),
    rssBytes:process.memoryUsage().rss,peakRSSKiB:process.resourceUsage().maxRSS};
  json(path.join(out,'checkpoints',key+'.json'),{stable,metrics,files:[tile.file,tile.fullFile,catFile].filter(Boolean).map(p=>({path:p,sha256Raw:sha(raw(path.join(payload,p)))}))});
  fs.rmSync(work,{recursive:true,force:true});
  return {stable,metrics};
}

const box=(key,pad=0)=>{const [x,z]=key.split(',').map(Number);return [x*450-pad,z*450-pad,(x+1)*450+pad,(z+1)*450+pad];};
const bbox=pts=>[Math.min(...pts.map(p=>p[0])),Math.min(...pts.map(p=>p[1])),Math.max(...pts.map(p=>p[0])),Math.max(...pts.map(p=>p[1]))];
const intersects=(a,b)=>a[0]<=b[2]&&a[2]>=b[0]&&a[1]<=b[3]&&a[3]>=b[1];
let boundaryOwners,sectorLookup;
function boundaryOwner(key){
  if(!boundaryOwners){
    boundaryOwners=new Map();sectorLookup=new Map(read(path.join(RING,'sectors.json')).sectors.map(s=>[s.key,s]));
    for(const [q,owner]of [['nw','R1a'],['ne','R1b'],['sw','R1c'],['se','R1d']]){
      const f=path.join(ROOT,`content/cityx/ring_a/${q}/sector.json`);
      if(fs.existsSync(f))for(const k of read(f).ownedKeys)boundaryOwners.set(k,owner);
    }
  }
  if(boundaryOwners.has(key))return boundaryOwners.get(key);
  const [x,z]=key.split(',').map(Number),s=sectorLookup.get(key);
  if(!s||s.world==='out')return 'R2e';
  return z>=0?'R2d':x<0?'R2a':'R2e';
}
function boundaryPorts(keys,graph,roads){
  const own=new Set(keys),ports=new Map(),owners=new Map();
  const owner=key=>{if(!owners.has(key))owners.set(key,boundaryOwner(key));return owners.get(key);};
  const keyAt=p=>`${Math.floor(p[0]/450)},${Math.floor(p[1]/450)}`;
  function line(pts,meta){
    for(let i=1;i<pts.length;i++){
      const a=pts[i-1],b=pts[i],dx=b[0]-a[0],dz=b[1]-a[1],ts=[];
      for(const [j,d]of [[0,dx],[1,dz]])if(d)for(let n=Math.ceil(Math.min(a[j],b[j])/450);n*450<=Math.max(a[j],b[j]);n++){const t=(n*450-a[j])/d;if(t>0&&t<1)ts.push({t,kind:'cell'});}
      const A=dx*dx+dz*dz,B=2*(a[0]*dx+a[1]*dz),C=a[0]**2+a[1]**2-10000**2,D=B*B-4*A*C;
      if(A&&D>=0)for(const t of [(-B-Math.sqrt(D))/(2*A),(-B+Math.sqrt(D))/(2*A)])if(t>=0&&t<=1)ts.push({t,kind:'outer10km'});
      for(const {t,kind}of ts){const point=[a[0]+t*dx,a[1]+t*dz],epsilon=1e-7/Math.max(1,Math.hypot(dx,dz)),before=keyAt([point[0]-epsilon*dx,point[1]-epsilon*dz]),after=keyAt([point[0]+epsilon*dx,point[1]+epsilon*dz]);
        if(kind==='cell'&&(before===after||own.has(before)===own.has(after)))continue;
        const fromKey=own.has(before)?before:own.has(after)?after:null;if(!fromKey)continue;
        const toKey=fromKey===before?after:before;if(kind==='cell'&&own.has(toKey))continue;
        const id='r2b:'+sha(text({meta,point:point.map(v=>Math.round(v*1e6)/1e6),kind})).slice(0,24);
        ports.set(id,{id,...meta,kind,fromKey,toKey,point,toOwner:kind==='outer10km'?'R2e':owner(toKey),heightOwner:'RSURF',obligation:'R2e aggregation only'});
      }
    }
  }
  for(const e of graph.edges)line(e.pts,{source:'graph',edgeId:`${e.w}:${e.s}:${e.a}:${e.b}`,wayId:e.w,layer:e.layer??0,bridge:e.br??null});
  for(const [source,list]of [['road',roads.roads],['alley',roads.alleys]])for(const r of list)line(r.pts,{source,edgeId:`${r.id}:${sha(JSON.stringify(r.pts)).slice(0,20)}`,wayId:r.id,layer:r.layer??null,bridge:r.br??null});
  return [...ports.values()].sort((a,b)=>compare(a.id,b.id));
}

async function inventoriesFor(keys,cells,a){
  const rectangles=keys.map(k=>box(k,60)),owns=new Set(keys),graph=a.readRing(RING,'graph'),roads=a.readRing(RING,'roads'),water=a.readRing(RING,'water'),bridges=a.readRing(RING,'bridges'),poi=a.readRing(RING,'poi_candidates');
  const selected=pts=>pts?.length&&rectangles.some(r=>intersects(bbox(pts),r));
  const edges=graph.edges.filter(e=>selected(e.pts)),nodeIds=new Set(edges.flatMap(e=>[e.a,e.b]));
  const waterDoc={schema:water.schema,quadrant:'ne',selection:'whole source polygons whose bounds intersect owned squares plus 60m global halo; holes retained',polygons:water.polygons.filter(p=>selected(p.outer??p.rings?.[0]??p.pts??[])).map(stripNames),
    bridges:bridges.bridges.filter(b=>b.sectors.some(k=>owns.has(k))).map(b=>({...stripNames(b),rendered:cells.some(c=>c.diagnostics.decks.some(d=>d.wayId===b.id)),unsupported:false}))};
  const entries=[];for(const category of ['fronts','markets','busStops'])for(const candidate of poi[category]??[]){const key=`${Math.floor(candidate.x/450)},${Math.floor(candidate.z/450)}`;if(owns.has(key))entries.push({...stripNames(candidate),key,category,eligible:category!=='busStops'||!!candidate.snap,active:false});}
  entries.sort((a,b)=>compare(a.category,b.category)||compare(a.id,b.id));
  return {graph:{schema:graph.schema,quadrant:'ne',selection:'whole source edges in global 60m halo; all endpoint nodes retained',nodes:graph.nodes.filter(n=>nodeIds.has(n.id)).map(stripNames),edges:edges.map(stripNames)},water:waterDoc,
    rows:{schema:'hp.ring-b.rows-proposed/1',quadrant:'ne',candidatesOnly:true,active:false,sourceSchema:poi.schema,entries},peerPorts:boundaryPorts(keys,{edges},roads)};
}

function costsFor(cells,metrics,a){
  const options=read(path.join(ROOT,'docs/gfx/ring_options.json')),profiles={},rows=[];
  for(const p of PROFILES){const reference=options.profiles[p].perCell,values=cells.map(c=>({...c.tile.profileCosts[p],tris:c.tile.profileCosts[p].triangles}));
    profiles[p]={reference,p95:Object.fromEntries(['calls','tris','geometryBytes'].map(k=>[k,a.p95(values.map(v=>v[k]))]))};
    profiles[p].ratio=Object.fromEntries(['calls','tris','geometryBytes'].map(k=>[k,profiles[p].p95[k]/reference[k]]));
    for(const cell of cells){const m=metrics.find(m=>m.key===cell.key),v=values[cells.indexOf(cell)];rows.push({key:cell.key,profile:p,calls:v.calls,tris:v.tris,geometryBytes:v.geometryBytes,liteGzipBytes:cell.tile.downloadBytes,fullGzipBytes:cell.tile.downloadBytes+(cell.tile.fullBytes??0),fullSidecarGzipBytes:cell.tile.fullBytes??0,decodeMs:m.profiles[p].decodeMs,measureMs:m.measureMs,buildMs:m.buildMs,ratio:Object.fromEntries(['calls','tris','geometryBytes'].map(k=>[k,v[k]/reference[k]]))});}
  }
  const farCellOver=rows.filter(r=>['T1','T0'].includes(r.profile)&&Object.values(r.ratio).some(v=>v>1)).map(r=>({key:r.key,profile:r.profile,ratio:r.ratio}));
  return {schema:'hp.ring-b.costs/1',claim:'none',ringBudgetChoice:'interim O0 (ring OFF)',profiles,rows,farCellOver};
}

function workerHandle(options){
  const w=new Worker(new URL(import.meta.url),{workerData:{ringB:true,...options},resourceLimits:{maxOldGenerationSizeMb:2048}});let pending;
  w.on('message',m=>{if(!pending)return;const p=pending;pending=null;if(m.ok)p.resolve(m.result);else{const e=Error(m.message);e.fixture=m.fixture;e.ringFailure=m.ringFailure;p.reject(e);}});
  w.on('error',e=>{pending?.reject(e);pending=null;});w.on('exit',code=>{if(pending){pending.reject(Error('R2b worker exited '+code));pending=null;}});
  return {run(key){return new Promise((resolve,reject)=>{pending={resolve,reject};w.postMessage({key});});},close:()=>w.terminate()};
}

export async function buildRingBSector(options={}){
  const {csv,out,resume=false,workers=1}=options;
  if(!out)throw Error('R2b --out is required');if(!Number.isInteger(workers)||workers<1||workers>4)throw Error('R2b workers must be 1..4');
  const dest=path.resolve(out);if(dest===ROOT||dest.startsWith(ROOT+path.sep))throw Error('R2b payload must remain outside repo');
  const verified=verifyInputs(options),a=await apis();
  if(typeof options.keys==='string'&&!/^-?\d+,-?\d+(?:,-?\d+,-?\d+)*$/.test(options.keys))throw Error('R2b malformed key list');
  const selected=options.keys===undefined?verified.keys:Array.isArray(options.keys)?options.keys:options.keys.match(/-?\d+,-?\d+/g);
  if(!selected.length||new Set(selected).size!==selected.length||selected.some(k=>!verified.keys.includes(k)))throw Error('R2b unknown/duplicate OWN key');
  const keys=verified.keys.filter(k=>selected.includes(k));
  const sources={...verified.sources,geometry:a.sourceFingerprints().geometry,upstream:a.sourceFingerprints().upstream,terrain:a.ringTerrain({ringData:RING}).sources};
  const fingerprint=sha(text({sources,keys,halo:60})),stateFile=path.join(dest,'state.json');
  if(fs.existsSync(stateFile)){if(!resume)throw Error('R2b output must be fresh or --resume');if(read(stateFile).fingerprint!==fingerprint)throw Error('R2b resume fingerprint mismatch');}
  else{if(fs.existsSync(dest)&&fs.readdirSync(dest).length)throw Error('R2b output must be fresh');fs.mkdirSync(dest,{recursive:true});json(stateFile,{schema:'hp.ring-b.checkpoint/1',fingerprint,sources,keys});}
  let partition;if(resume&&fs.existsSync(path.join(dest,'partition.json')))partition=read(path.join(dest,'partition.json'));
  else partition=await a.partitionRing({csv,ringData:RING,scaleDir:path.join(dest,'partitions'),out:dest});
  console.log(JSON.stringify({event:'partition',keys:keys.length,counts:partition.counts,spillPeakBytes:partition.spillPeakBytes,fingerprint}));
  const results=[],pending=[];
  for(const key of keys){const f=path.join(dest,'checkpoints',key+'.json');if(resume&&fs.existsSync(f)){const c=read(f);if(c.stable.fingerprint!==fingerprint||c.files.some(e=>sha(raw(path.join(dest,'payload',e.path)))!==e.sha256Raw))throw Error('R2b checkpoint digest mismatch '+key);results.push({stable:c.stable,metrics:c.metrics});}else pending.push(key);}
  let cursor=0,failure;const pool=Array.from({length:Math.min(workers,pending.length)},()=>workerHandle({out:dest,partition,fingerprint}));
  try{await Promise.all(pool.map(async w=>{while(!failure&&cursor<pending.length){const key=pending[cursor++];try{const r=await w.run(key);results.push(r);json(path.join(dest,'progress.json'),{fingerprint,done:results.length,total:keys.length,lastKey:key});console.log(JSON.stringify({event:'cell',key,done:results.length,total:keys.length,ms:r.metrics.buildMs,peakRSSKiB:r.metrics.peakRSSKiB}));}catch(e){failure=e;json(path.join(dest,'failure.json'),{key,done:results.length,message:e.message,fixture:e.fixture??null,ringFailure:e.ringFailure??null});}}}));if(failure)throw failure;}
  finally{await Promise.allSettled(pool.map(w=>w.close()));}
  results.sort((a,b)=>keys.indexOf(a.stable.key)-keys.indexOf(b.stable.key));const cells=results.map(r=>r.stable),metrics=results.map(r=>r.metrics),payload=path.join(dest,'payload');
  const catalogues=cells.map(c=>ungz(path.join(payload,c.catalogue))),first=catalogues[0];
  const catalogue={...first,sets:catalogues.flatMap(c=>c.sets),runtime:{...first.runtime,sets:Object.assign({},...catalogues.map(c=>c.runtime.sets)),addresses:catalogues.flatMap(c=>c.runtime.addresses)}};gz(path.join(payload,'cards.json.gz'),catalogue);
  const [xMin,zMin,xMax,zMax]=[Math.min(...keys.map(k=>box(k)[0])),Math.min(...keys.map(k=>box(k)[1])),Math.max(...keys.map(k=>box(k)[2])),Math.max(...keys.map(k=>box(k)[3]))];
  const manifest={schema:'hp.gfx.cityx/1',region:{tile:450,bounds:{minX:xMin,maxX:xMax,minZ:zMin,maxZ:zMax},coreRadius:1600,bandRadius:1750},tiles:cells.map(c=>c.tile),sidecars:cells.filter(c=>c.tile.fullFile).length,
    sources:{csvSha256:CSV_SHA256,tools:sources.contracts},histograms:{families:{}},e6:{haloMeters:60,source:'RSURF measureRingCell -> measureCell -> buildCityxGfx'},
    sharedCards:{file:'cards.json.gz',sha256:sha(fs.readFileSync(path.join(payload,'cards.json.gz'))),downloadBytes:fs.statSync(path.join(payload,'cards.json.gz')).size,fallbackBytes:catalogues.reduce((n,c)=>n+Object.values(c.runtime.sets).reduce((s,m)=>s+Object.values(m).reduce((t,im)=>t+Buffer.from(im.data.data,'base64').length,0),0),0)}};
  json(path.join(payload,'manifest.json'),manifest);
  const checked=a.validateCityxGfx(manifest,{dir:payload,deep:true});if(checked.errors.length){json(path.join(dest,'validation.json'),checked);throw Error('R2b aggregate deep schema: '+checked.errors.slice(0,8).join('; '));}
  const inv=await inventoriesFor(keys,cells,a);gz(path.join(payload,'graph.json.gz'),inv.graph);gz(path.join(payload,'water.json.gz'),inv.water);
  const seamPorts=cells.flatMap(c=>c.seamPorts).sort((a,b)=>compare(a.id,b.id)),costs=costsFor(cells,metrics,a);
  const seams={schema:'hp.ring-b.seams/1',quadrant:'ne',tile:450,sources:{seamHeightsSha256:sources.seamHeightsSha256,seamsSha256:sources.seamsSha256,surfaceSha256:sources.surfaceSha256},tolerance:{...a.RING_SEAM_TOLERANCE,source:SURFACE+'#RING_SEAM_TOLERANCE'},reverseObligations:seamPorts,portsForR2e:inv.peerPorts};
  const ss=new Map(a.readRing(RING,'sectors').sectors.map(s=>[s.key,s]));
  const index={schema:'hp.ring-b.sector/1',quadrant:'ne',tile:450,playableRadius:10000,ownedKeys:keys,sourceRingByKey:Object.fromEntries(keys.map(k=>[k,'B'])),worldByKey:Object.fromEntries(keys.map(k=>[k,ss.get(k).world])),sources,
    manifestSha256:sha(raw(path.join(payload,'manifest.json'))),inventory:inventory(payload),cells:Object.fromEntries(cells.map(c=>[c.key,c])),costs:{claim:'none',ringBudgetChoice:costs.ringBudgetChoice,profiles:costs.profiles,farCellOver:costs.farCellOver},status:keys.length===183?'measured; independent check required':'precondition subset'};
  const indexDir=path.join(dest,'index');json(path.join(indexDir,'sector.json'),index);json(path.join(indexDir,'seams.json'),seams);json(path.join(indexDir,'rows.proposed.json'),inv.rows);
  if(files(indexDir).reduce((n,f)=>n+fs.statSync(path.join(indexDir,f)).size,0)>4*1024**2)throw Error('R2b committed index exceeds 4 MiB');
  json(path.join(dest,'costs.json'),costs);json(path.join(dest,'metrics.json'),metrics);json(path.join(dest,'cellmix.json'),{cells:cells.map(c=>({key:c.key,mix:c.mix,audit:c.audit})),host:cells.flatMap(c=>c.mix.filter(m=>m.overCap&&!m.waived).map(m=>({key:c.key,...m}))),hard:Object.fromEntries(['G1','G2','W1','W2SS'].map(k=>[k,cells.reduce((n,c)=>n+c.audit[k],0)]))});
  json(path.join(dest,'validation.json'),checked);
  console.log('RING_B_SEAM6K: '+(seamPorts.length===120?'PASS':'SUBSET')+' '+seamPorts.length+'/120');
  for(const p of PROFILES){const c=costs.profiles[p];console.log(`RING_B_COST_P95: ${p} calls=${c.p95.calls} tris=${c.p95.tris} bytes=${c.p95.geometryBytes} ratio=${JSON.stringify(c.ratio)}`);}
  return index;
}

export async function checkSectors(first,again){
  const a=await apis(),expected=ownedKeys();
  const indices=[];
  for(const out of [first,again]){
    const index=read(path.join(out,'index/sector.json')),seams=read(path.join(out,'index/seams.json')),rows=read(path.join(out,'index/rows.proposed.json')),dir=path.join(out,'payload');
    if(text(index.ownedKeys)!==text(expected)||new Set(index.ownedKeys).size!==183)throw Error('R2b check requires all 183 unique OWN keys');
    if(index.schema!=='hp.ring-b.sector/1'||index.quadrant!=='ne'||index.tile!==450||index.playableRadius!==10000||Object.keys(index.cells).length!==183||Object.keys(index.cells).some(k=>!expected.includes(k)))throw Error('R2b foreign owner/index schema');
    const sectors=new Map(a.readRing(RING,'sectors').sectors.map(s=>[s.key,s]));
    for(const key of expected){if(index.sourceRingByKey[key]!=='B'||index.worldByKey[key]!==sectors.get(key).world)throw Error('R2b source ownership/WORLD drift '+key);}
    if(text(inventory(dir))!==text(index.inventory))throw Error('R2b payload inventory drift');
    if(sha(raw(path.join(dir,'manifest.json')))!==index.manifestSha256)throw Error('R2b manifest hash drift');
    const manifest=read(path.join(dir,'manifest.json')),check=a.validateCityxGfx(manifest,{dir,deep:true});if(check.errors.length)throw Error('R2b schema/geometry check '+check.errors.join('; '));
    if(text(manifest.tiles.map(t=>t.key).sort(compare))!==text([...expected].sort(compare)))throw Error('R2b manifest coverage');
    if(seams.reverseObligations.length!==120||new Set(seams.reverseObligations.map(p=>p.id)).size!==120||seams.reverseObligations.some(p=>!p.ok||p.dy>seams.tolerance.heightM||p.dxz>seams.tolerance.endpointM))throw Error('R2b seam gate');
    const graph=ungz(path.join(dir,'graph.json.gz')),nodes=new Set(graph.nodes.map(n=>n.id));if(graph.edges.some(e=>!nodes.has(e.a)||!nodes.has(e.b)))throw Error('R2b graph dangling node');
    const water=ungz(path.join(dir,'water.json.gz'));if(water.bridges.some(b=>b.unsupported))throw Error('R2b unsupported bridge');
    if(!rows.candidatesOnly||rows.active!==false||rows.entries.some(r=>!expected.includes(r.key)||r.active!==false)||new Set(rows.entries.map(r=>r.id)).size!==rows.entries.length)throw Error('R2b proposed rows');
    const terrain=a.ringTerrain({ringData:RING});
    for(const key of expected){const c=index.cells[key];if(c.diagnostics.roadOverWater!==0||!Number.isFinite(c.diagnostics.outsideWorldShare)||['G1','G2','W1','W2SS'].some(k=>c.audit[k]!==0))throw Error('R2b cell surface/mix '+key);const doc=a.decodeCityxDocument(ungz(path.join(dir,c.tile.file)));if(!doc.meshes.ground||c.diagnostics.meshTriangles.roads>0&&!doc.meshes.roads||new Set(c.ids).size!==c.ids.length)throw Error('R2b missing ground/roads/stable ids '+key);if(c.seamPorts.length){const sampled=await checkCellSeams({key,cell:doc,terrain});if(text(sampled)!==text(c.seamPorts))throw Error('R2b retained seam geometry drift '+key);}}
    for(const p of seams.portsForR2e)if(p.toOwner!==(p.kind==='outer10km'?'R2e':boundaryOwner(p.toKey)))throw Error('R2b peer owner drift '+p.id);
    indices.push(index);
  }
  if(text(indices[0].inventory)!==text(indices[1].inventory))throw Error('R2b independent inventories differ');
  for(const file of ['seams.json','rows.proposed.json'])if(!raw(path.join(first,'index',file)).equals(raw(path.join(again,'index',file))))throw Error('R2b independent '+file+' differ');
  const digest=sha(text(indices[0].inventory));console.log('RING_B_DET: PASS '+digest);return {ok:true,sha256:digest,keys:183};
}

async function cli(argv){
  const options={};for(let i=0;i<argv.length;i++){const flag=argv[i];if(flag==='--resume'){options.resume=true;continue;}if(!['--csv','--out','--keys','--check','--workers'].includes(flag)||!argv[i+1])throw Error('R2b unknown/missing option '+flag);options[flag.slice(2)]=flag==='--workers'?Number(argv[++i]):argv[++i];}
  if(options.check){if(!options.out)throw Error('R2b --check needs --out <first> --check <again>');await checkSectors(options.out,options.check);}else await buildRingBSector(options);
}
if(!isMainThread&&workerData?.ringB){parentPort.on('message',async({key})=>{try{parentPort.postMessage({ok:true,result:await buildCell({...workerData,key})});}catch(e){parentPort.postMessage({ok:false,message:e.message,fixture:e.fixture,ringFailure:e.ringFailure});}});}
else if(isMainThread&&process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url){try{await cli(process.argv.slice(2));}catch(e){console.error('R2b: '+(e.stack??e));process.exitCode=1;}}
