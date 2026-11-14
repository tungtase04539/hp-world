// Offline R2c: square ownership and orchestration only. RSURF/XB1/XB2 own geometry.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import v8 from 'node:v8';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {gzipSync, gunzipSync} from 'node:zlib';
import {Worker, isMainThread, parentPort, workerData} from 'node:worker_threads';

const ROOT = path.resolve(fileURLToPath(new URL('../../', import.meta.url)));
const RING = path.join(ROOT, 'tools/data/ring');
export const OWN_SHA = '33d68c42829fe8114bf9497afec0e357c0e53b0dc460d5336d010f1fbe160c9b';
const CSV_SHA = '32fb2fbd593a86c1d8a3f146bc033448ea143fa0adb9a966e048061343ab8c11';
const PROFILES = ['T3', 'T2', 'T2M', 'T1', 'T0'];
const sha = value => createHash('sha256').update(value).digest('hex');
const read = file => JSON.parse(fs.readFileSync(file));
const text = value => JSON.stringify(value, null, 2) + '\n';
const readGz = file => JSON.parse(gunzipSync(fs.readFileSync(file)));
const keyOf = ([x,z]) => `${Math.floor(x / 450)},${Math.floor(z / 450)}`;
const wayIdOf = port => port.wayId ?? port.roadId ?? Number(String(port.edgeId).replace(/^(?:graph|roads?|alleys?):/, '').split(':')[0]);
const sorted = rows => [...rows].sort((a,b) => a < b ? -1 : a > b ? 1 : 0);
const raw = file => (file.endsWith('.gz') ? gunzipSync(fs.readFileSync(file)) : fs.readFileSync(file)).toString('utf8').replace(/\r\n/g, '\n');
function write(file, value) {
  fs.mkdirSync(path.dirname(file), {recursive:true});
  fs.writeFileSync(file + '.tmp', typeof value === 'string' || Buffer.isBuffer(value) ? value : text(value));
  fs.renameSync(file + '.tmp', file);
}
const writeGz = (file,value) => write(file,gzipSync(text(value), {level:9}));
const ownKeys = () => read(path.join(RING,'sectors.json')).sectors
  .filter(s => s.ring === 'B' && s.world !== 'out' && s.rMin > 6000 && s.x < 0 && s.z >= 0)
  .sort((a,b) => a.z - b.z || a.x - b.x).map(s => s.key);
let shared;
async function api() {
  // Same checkout import map as RSEAM; no packages, browser, or network required.
  return shared ??= (async () => {
    await import('../../tests/net/register.mjs');
    const [surface, cell, stream, regions, scale, adapter, schema, ring, data, mix, signatures, budget, seam] = await Promise.all([
      import('../gfx/ring_lib/surface.mjs'), import('../gfx/ring_lib/cell.mjs'),
      import('../gfx/ring_lib/stream.mjs'), import('../gfx/ring_regions.mjs'),
      import('../gfx/ring_scale.mjs'), import('../qa/mac/ring_env_probe.mjs'),
      import('../gfx/cityx_schema.mjs'), import('./ring_common.mjs'),
      import('../gfx/xb1_lib/data.mjs'), import('../gfx/xb1_lib/cellmix.mjs'),
      import('../../js/gfx/kits/signature.js'), import('../gfx/ring_budget.mjs'),
      import('./ring_seam_heights.mjs'),
    ]);
    return {surface,cell,stream,regions,scale,adapter,schema,ring,data,mix,signatures,budget,seam};
  })();
}

export function validateRingBRow(row) {
  if (!row || typeof row.id !== 'string' || typeof row.sourceId !== 'string' ||
      !/^[a-f0-9]{64}$/.test(row.sourceGeometrySha256 ?? '') ||
      row.id !== `${row.sourceId}:${row.sourceGeometrySha256.slice(0,20)}` ||
      !Array.isArray(row.footprint) || row.footprint.length < 3 ||
      !row.footprint.every(p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite)) ||
      ![row.cx,row.cz].every(Number.isFinite) || !Array.isArray(row.cells) || row.cells.length !== 1 ||
      row.cells[0] !== keyOf([row.cx,row.cz]) || sha(JSON.stringify(row.footprint)) !== row.sourceGeometrySha256)
    throw Error('invalid CSV-derived row: finite geometry, source identity and cell required');
  return true;
}

export function validateRingBIndex(index) {
  const expected = ownKeys();
  if (index?.schema !== 'hp.ring-b.sector/1' || index.quadrant !== 'sw' || index.tile !== 450 || index.playableRadius !== 10000)
    throw Error('invalid ring-B sector schema');
  if (index.ownedKeySha256 !== OWN_SHA || sha((index.ownedKeys ?? []).join('\n') + '\n') !== OWN_SHA)
    throw Error('owned key SHA mismatch');
  if (expected.length !== 183 || JSON.stringify(index.ownedKeys) !== JSON.stringify(expected) ||
      JSON.stringify(sorted(Object.keys(index.cells ?? {}))) !== JSON.stringify(sorted(expected))) throw Error('owned key drift');
  const sectors = new Map(read(path.join(RING,'sectors.json')).sectors.map(s => [s.key,s]));
  for (const q of ['nw','ne','sw','se'])
    if (read(path.join(ROOT,'content/cityx/ring_a',q,'sector.json')).ownedKeys.some(k => expected.includes(k))) throw Error('foreign R1 owner');
  if (index.sources?.csvSha256 !== CSV_SHA || index.sources?.toolSha256 !== sha(fs.readFileSync(fileURLToPath(import.meta.url))) ||
      index.sources.surfaceSha256 !== sha(fs.readFileSync(path.join(ROOT,'tools/gfx/ring_lib/surface.mjs'))) ||
      index.sources.sidecarSha256 !== sha(fs.readFileSync(path.join(ROOT,'content/cityx/ring_seam/sw.json')))) throw Error('source SHA drift');
  for (const key of expected) {
    const c = index.cells[key];
    if (index.sourceRingByKey?.[key] !== 'B' || index.worldByKey?.[key] !== sectors.get(key).world ||
        !c.ground || c.foreignOwners !== 0 || !/^[a-f0-9]{64}$/.test(c.idsSha256 ?? '') ||
        !Number.isFinite(c.outsideWorldShare) || c.outsideWorldShare < 0 || c.outsideWorldShare > 1 || c.roadOverWater !== 0)
      throw Error('invalid ring-B cell '+key);
    for (const p of PROFILES) for (const m of ['calls','tris','geometryBytes','liteGzipBytes','fullGzipBytes'])
      if (!Number.isFinite(c.profiles?.[p]?.[m]) || c.profiles[p][m] < 0) throw Error('invalid count '+key+' '+p+' '+m);
  }
  if (index.costs?.claim !== 'none' || index.status !== 'complete' || !Array.isArray(index.inventory) ||
      index.inventory.some(f => !/^[\w.,/-]+$/.test(f.path) || f.path.includes('..') || !/^[a-f0-9]{64}$/.test(f.sha256Raw) || !Number.isInteger(f.bytes) || f.bytes < 0))
    throw Error('invalid status/cost/inventory');
  return true;
}

async function verified(csv, base) {
  if (!csv || sha(fs.readFileSync(csv)) !== CSV_SHA) throw Error('CSV SHA mismatch');
  const sourceFile = csv.replace(/\.csv$/i,'.source.json');
  if (read(sourceFile).sha256 !== CSV_SHA) throw Error('CSV sidecar pin mismatch');
  const keys = ownKeys();
  if (keys.length !== 183 || sha(keys.join('\n')+'\n') !== OWN_SHA) throw Error('owned key SHA drift');
  const sidecar = read(path.join(ROOT,'content/cityx/ring_seam/sw.json'));
  const surfaceSha256 = sha(fs.readFileSync(path.join(ROOT,'tools/gfx/ring_lib/surface.mjs')));
  if (sidecar.sources.surfaceSha256 !== surfaceSha256 || sidecar.host.length ||
      Object.values(sidecar.cells).some(c => c.surfaceSha256 !== surfaceSha256) ||
      sidecar.sources.seamsSha256 !== sha(fs.readFileSync(path.join(ROOT,'content/cityx/ring_a/sw/seams.json')))) throw Error('RSEAM provenance/host');
  const m = await api(), facing = Object.values(sidecar.ports).filter(p => keys.includes(p.a?.key) || keys.includes(p.b?.key));
  if (facing.length !== 116 || facing.some(p => !p.ok || !m.seam.hasSeamHeight(p,m.surface.RING_SEAM_TOLERANCE))) throw Error('RSEAM 116 finite ports required');
  return {keys, sources:{base,csvSha256:CSV_SHA,csvSidecarSha256:sha(fs.readFileSync(sourceFile)),
    toolSha256:sha(fs.readFileSync(fileURLToPath(import.meta.url))),surfaceSha256,
    sidecarSha256:sha(fs.readFileSync(path.join(ROOT,'content/cityx/ring_seam/sw.json'))),
    sectorsSha256:sha(fs.readFileSync(path.join(RING,'sectors.json'))),terrain:m.surface.ringTerrain().sources}};
}

async function haloRows(part,key,m) {
  // OWN is a union of full squares, including the fringe beyond 10 km.
  // Preserve the shared water/sliver exclusions, but not its radial cutoff.
  // Apply the same rule to neighbouring context, regardless of its owner.
  const rows = (await m.stream.readHalo(part.rowsDir,key,60)).filter(r => r.eligibleRing ||
    (Math.hypot(r.cx,r.cz) > 10000 && !r.flags.terrainWet && !r.flags.osmWet && !r.flags.sliver)), contexts = new Map();
  for (const k of new Set(rows.map(r => r.cells[0])))
    for await (const c of m.stream.readRows(path.join(part.contextDir,k+'.ndjson'))) contexts.set(c.id,{...contexts.get(c.id),...c});
  for (const r of rows) { validateRingBRow(r); Object.assign(r,contexts.get(r.id) ?? {}); if (r.frontDistance === null) r.frontDistance = Infinity; }
  return rows;
}

function stripTimes(value) {
  if (Array.isArray(value)) return value.map(stripTimes);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).filter(([k]) => !['ms','heapBytes','rssBytes','peakRSSKiB'].includes(k)).map(([k,v]) => [k,stripTimes(v)]));
  return value;
}

async function buildCell(key,options) {
  const started = performance.now(), m = await api(), terrain = m.surface.ringTerrain();
  const surface = await m.surface.ringSurfaceCell({key,terrain,ringData:RING,haloM:60});
  if (!surface.cell || surface.unsupported.length) { const e = Error('RSURF unsupported '+key); e.fixture = {key,unsupported:surface.unsupported,owner:'RSURF'}; throw e; }
  const rows = await haloRows(options.part,key,m), owned = new Set(options.keys);
  const original = m.regions.resolveRingRegion({ring:'B',ringData:RING});
  const region = {...original,
    owns(point,record) { return owned.has(record?.cells?.[0] ?? keyOf(point)); },
    ownership(record) { return record.ring === 'ringB' ? 'ring-b' : original.ownership(record); }};
  const dir = path.join(options.out,'_work/cells',key);
  fs.rmSync(dir,{recursive:true,force:true});
  const result = await m.surface.measureRingCell({key,rows,region,out:dir,retain:true,surface});
  const manifest = read(path.join(dir,'manifest.json')), deep = m.schema.validateCityxGfx(manifest,{dir,deep:true});
  if (!deep.ok || deep.tiles !== 1 || manifest.tiles[0].key !== key) throw Error('deep schema '+key+': '+deep.errors.join('; '));
  const tile = manifest.tiles[0], doc = readGz(path.join(dir,tile.file)), cell = m.schema.decodeCityxDocument(doc);
  const ids = cell.kit.plan.map(p => p.id), rowIds = new Set(rows.filter(r => r.cells[0] === key).map(r => r.id));
  if (!cell.meshes.ground || new Set(ids).size !== ids.length || ids.some(id => !rowIds.has(id))) throw Error('ground/identity/foreign owner '+key);
  if (surface.diagnostics.roadOverWater !== 0) throw Error('RSURF road over water '+key);
  const policy = read(path.join(ROOT,'content/gfx/cell_mix.json')), kits = m.data.loadKits();
  const prepared = m.data.prepare(rows,kits);
  // Match b1's source-ID type/context adapter exactly before auditing assignments.
  for (let i=0;i<prepared.length;i++) if (rows[i].sourceExact) {
    const typed = m.data.prepare([{...rows[i],id:rows[i].sourceId}],kits)[0]; prepared[i] = {...prepared[i],type:typed.type,ctx:typed.ctx};
  }
  const assignments = m.signatures.assign(prepared,kits.variants);
  const mix = m.mix.cellMix(prepared,policy).find(r => r.cell === key) ?? null;
  const scope = new Set(prepared.flatMap((r,i) => mix?.waived && r.cells.includes(key) ? [i] : []));
  const audit = m.mix.strictAudit(prepared,assignments,kits.variants,scope);
  if (['G1','G2','W1','W2SS'].some(k => audit[k] !== 0)) { const e=Error('XB1R strict audit '+key);e.fixture={key,mix,audit,owner:'XB1R'};throw e; }
  const seamInputs = read(path.join(ROOT,'content/cityx/ring_a/sw/seams.json')).crossings;
  const sidecar = read(path.join(ROOT,'content/cityx/ring_seam/sw.json')), ports = [];
  for (const source of seamInputs) {
    const p = sidecar.ports[source.id]; if (!p || !p.facing) continue;
    const side = p.a.key === key ? p.a : p.b?.key === key ? p.b : null; if (!side || !owned.has(key)) continue;
    const other = p.a.key === key ? p.b : p.a;
    const wayId = wayIdOf(source);
    if (!Number.isSafeInteger(wayId)) throw Error('RSEAM missing source way '+source.id);
    const sample = await m.seam.samplePortSide({side,port:source,cell:surface.cell,terrain});
    const dy = Number.isFinite(sample.y) && ['road','alley','deck'].includes(sample.ySource) ? Math.abs(sample.y-other.y) : null;
    const ownDy = Number.isFinite(sample.y) ? Math.abs(sample.y-side.y) : null;
    const ok = dy !== null && dy <= m.surface.RING_SEAM_TOLERANCE.heightM && ownDy <= m.surface.RING_SEAM_TOLERANCE.heightM && Number.isFinite(sample.dxz) && sample.dxz <= m.surface.RING_SEAM_TOLERANCE.endpointM;
    ports.push({id:source.id,wayId,source:source.source,point:source.point,fromKey:source.fromKey,toKey:source.toKey,
      ownKey:key,r1Key:other.key,y:sample.y,ySource:sample.ySource,r1Y:other.y,sidecarOwnY:side.y,dy,ownDy,dxz:sample.dxz,ok,
      reverse:{owner:'R1c',fromKey:key,toKey:other.key,wayId,y:sample.y}});
    if (!ok) {const e=Error('RSEAM/RSURF seam '+source.id);e.fixture=ports.at(-1);throw e;}
  }
  const bridges = [];
  for (const d of surface.diagnostics.decks) {
    const samples = d.pts.filter(p => keyOf(p) === key);
    let hits = 0;
    for (const [x,z,y] of samples) {
      const actual = m.surface.sampleSurfaceY(cell,x,z,{kind:'deck'});
      if (Number.isFinite(actual) && actual >= y-m.surface.RING_SEAM_TOLERANCE.heightM) hits++;
    }
    if (samples.length && !hits) throw Error('RSURF no emitted deck '+d.wayId+' '+key);
    if (hits) bridges.push({wayId:d.wayId,kind:d.kind,layer:d.layer ?? null,finiteHits:hits});
  }
  const costRows = [];
  for (const profile of PROFILES) {
    const t=performance.now(); const decoded=m.schema.decodeCityxDocument(readGz(path.join(dir,tile.file)));
    if (['T3','T2'].includes(profile) && tile.fullFile) m.schema.decodeCityxDocument(readGz(path.join(dir,tile.fullFile)),doc);
    if (decoded.key !== key) throw Error('decode identity');
    costRows.push({key,profile,...result.profiles[profile],liteGzipBytes:tile.downloadBytes,fullGzipBytes:tile.downloadBytes+(tile.fullBytes ?? 0),decodeMs:performance.now()-t});
  }
  const stable = {key,records:result.records,sourceRecords:result.sourceRecords,idsSha256:sha(sorted(ids).join('\n')+'\n'),foreignOwners:0,
    ground:true,empty:result.sourceRecords === 0,profiles:Object.fromEntries(costRows.map(({key,profile,decodeMs,...v}) => [profile,v])),
    outsideWorldShare:surface.diagnostics.outsideWorldShare,terrainWetShare:surface.diagnostics.terrainWetShare,osmWetShare:surface.diagnostics.osmWetShare,
    heightSource:'ringTerrain',fallbacks:stripTimes(surface.diagnostics.fallbacks),roadOverWater:surface.diagnostics.roadOverWater,bridges,
    mix:mix ? stripTimes(mix) : null,audit:stripTimes(audit),ports};
  const telemetry={key,ms:performance.now()-started,costRows,haloRows:rows.length,peakRSSKiB:process.resourceUsage().maxRSS};
  writeGz(path.join(dir,'result.json.gz'),stable);
  return {key,stable,telemetry};
}

function workerHandle(options) {
  const worker = new Worker(new URL(import.meta.url),{workerData:options,resourceLimits:{maxOldGenerationSizeMb:768}});
  let pending, dead;
  worker.on('message',m => {const p=pending;pending=null;if(!p)return;if(m.ok)p.resolve(m.result);else{const e=Error(m.error);e.fixture=m.fixture;e.key=m.key;p.reject(e);}});
  worker.on('error',e => {dead=e;pending?.reject(e);pending=null;});
  worker.on('exit',code => {if(pending){dead=Error('cell worker exited '+code);pending.reject(dead);pending=null;}});
  return {run:key => new Promise((resolve,reject) => {if(dead)return reject(dead);pending={resolve,reject};worker.postMessage({key});}),close:() => worker.terminate()};
}

// Only reference addresses are namespaced. Typed geometry and all LOD choices
// are preserved; the schema's packer writes the combined independent cell set.
function renameSets(value,prefix) {
  if (Array.isArray(value)) return value.map(v => renameSets(v,prefix));
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k,v]) => {
    if (k === 'cardSets') return [k,v.map(s => prefix+s)];
    if (k === 'uids') return [k,v.map(s => s.startsWith('KITCARD/') ? 'KITCARD/'+prefix+s.slice(8) : s)];
    if (k === 'poolKey' && typeof v === 'string' && v.startsWith('kitcard:')) return [k,'kitcard:'+v.slice(8).split('|').map(s=>prefix+s).join('|')];
    return [k,renameSets(v,prefix)];
  }));
  return value;
}
async function assemble(out,verified,cells) {
  const m=await api(), tiles=[], catalog={schema:'hp.gfx.kitcards/1',sets:[],runtime:{mode:'procedural-fallback',sets:{},addresses:[]}}, histograms={families:{},renderStyles:{}};
  let prototype;
  for (const key of verified.keys) {
    const dir=path.join(out,'_work/cells',key), manifest=read(path.join(dir,'manifest.json'));prototype ??= manifest;
    const tile=manifest.tiles[0], cards=readGz(path.join(dir,'cards.json.gz')), prefix='sw_'+key.replace(',','_')+'_';
    catalog.sets.push(...cards.sets.map(s => ({...s,id:prefix+s.id})));
    for (const [id,set] of Object.entries(cards.runtime.sets)) catalog.runtime.sets[prefix+id]=set;
    catalog.runtime.addresses.push(...cards.runtime.addresses.map(([k,id,layer]) => [k,prefix+id,layer]));
    const doc=readGz(path.join(dir,tile.file)), cell=renameSets(m.schema.decodeCityxDocument(doc),prefix);
    const packer=m.schema.cityxPacker(), packed=packer.document(cell), counts=packer.counts();
    writeGz(path.join(out,tile.file),packed);
    const updated={...tile,sha256:sha(fs.readFileSync(path.join(out,tile.file))),downloadBytes:fs.statSync(path.join(out,tile.file)).size};
    if (tile.fullFile) {
      const full=renameSets(m.schema.decodeCityxDocument(readGz(path.join(dir,tile.fullFile)),doc),prefix);
      writeGz(path.join(out,tile.fullFile),packer.document(full,counts));updated.fullSha256=sha(fs.readFileSync(path.join(out,tile.fullFile)));updated.fullBytes=fs.statSync(path.join(out,tile.fullFile)).size;
    }
    for (const p of PROFILES) {cells[key].profiles[p].liteGzipBytes=updated.downloadBytes;cells[key].profiles[p].fullGzipBytes=updated.downloadBytes+(updated.fullBytes ?? 0);}
    tiles.push(updated);
    for (const group of ['families','renderStyles']) for (const [k,n] of Object.entries(manifest.histograms[group] ?? {})) histograms[group][k]=(histograms[group][k] ?? 0)+n;
  }
  writeGz(path.join(out,'cards.json.gz'),catalog);
  const manifest={schema:'hp.gfx.cityx/1',region:prototype.region,tiles,sidecars:tiles.filter(t=>t.fullFile).length,
    sources:{...verified.sources,csvSha256:CSV_SHA},histograms,e6:prototype.e6,
    sharedCards:{file:'cards.json.gz',sha256:sha(fs.readFileSync(path.join(out,'cards.json.gz'))),downloadBytes:fs.statSync(path.join(out,'cards.json.gz')).size},legacyKeys:prototype.legacyKeys};
  write(path.join(out,'manifest.json'),manifest);
  const deep=m.schema.validateCityxGfx(manifest,{dir:out,deep:true});
  if (!deep.ok || deep.tiles !== 183) throw Error('combined deep schema: '+deep.errors.slice(0,8).join('; '));
  return manifest;
}

function segmentSquare(a,b,key) {
  const [x,z]=key.split(',').map(Number);let lo=0,hi=1;
  for (let i=0;i<2;i++) {const min=[x,z][i]*450,max=min+450,d=b[i]-a[i];if(d===0){if(a[i]<min||a[i]>max)return false;}else{const u=(min-a[i])/d,v=(max-a[i])/d;lo=Math.max(lo,Math.min(u,v));hi=Math.min(hi,Math.max(u,v));if(lo>hi)return false;}}
  return true;
}
function touched(points,keys) {return keys.filter(k => points.some((p,i) => i>0 && segmentSquare(points[i-1],p,k)));}

async function inventories(out,verified,cells) {
  const m=await api(), graph=m.ring.readRing(RING,'graph'), water=m.ring.readRing(RING,'water'), poi=m.ring.readRing(RING,'poi_candidates');
  const edges=graph.edges.flatMap(e => {const keys=touched(e.pts,verified.keys);return keys.length ? [{...e,ownedKeys:keys}] : [];}),nodes=new Set(edges.flatMap(e => [e.a,e.b]));
  writeGz(path.join(out,'graph.json.gz'),{schema:'hp.ring-b.graph/1',quadrant:'sw',nodes:graph.nodes.filter(n => nodes.has(n.id)),edges});
  const polygons=water.polygons.flatMap(p => {
    const xs=p.outer.map(p=>p[0]),zs=p.outer.map(p=>p[1]),bounds=[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)];
    const keys=verified.keys.filter(k => {const [x,z]=k.split(',').map(Number);return x*450<=bounds[2]&&(x+1)*450>=bounds[0]&&z*450<=bounds[3]&&(z+1)*450>=bounds[1];});
    return keys.length ? [{...p,ownedKeys:keys}] : [];
  });
  writeGz(path.join(out,'water.json.gz'),{schema:'hp.ring-b.water/1',quadrant:'sw',heightSource:'ringTerrain',geometryEmitted:false,polygons});
  const candidates=[];
  for (const category of ['markets','fronts','busStops','destinations']) for (const p of poi[category] ?? []) {
    const key=keyOf([p.x,p.z]);if(!verified.keys.includes(key))continue;
    candidates.push({id:p.id,category,key,x:p.x,z:p.z,kind:p.kind ?? null,buildingId:p.buildingId ?? null,score:p.score ?? null,
      eligible:category!=='busStops'||!!p.snap,source:'R0:'+category,reason:category==='busStops'&&!p.snap?'unsnapped':'source-candidate'});
  }
  candidates.sort((a,b)=>String(a.id).localeCompare(String(b.id)));
  write(path.join(out,'rows.proposed.json'),{schema:'hp.ring-b.rows-proposed/1',quadrant:'sw',candidatesOnly:true,active:false,sourceSchema:poi.schema,candidates});
  const ports6k=verified.keys.flatMap(k=>cells[k].ports).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
  if (ports6k.length !== 116 || new Set(ports6k.map(p=>p.id)).size !== 116 || ports6k.some(p=>!p.ok)) throw Error('RSEAM 116 distinct obligations required');
  const deferred=[],seen=new Set(),terrain=m.surface.ringTerrain(),cache=new Map();
  const own=new Set(verified.keys);
  for (const e of edges) for (let i=1;i<e.pts.length;i++) {
    const a=e.pts[i-1],b=e.pts[i],d=b.map((v,j)=>v-a[j]),events=[];
    for (const [axis,owner] of [[1,'R2a'],[0,'R2d']]) if (d[axis] && -a[axis]/d[axis]>=0 && -a[axis]/d[axis]<=1) events.push({t:-a[axis]/d[axis],owner,boundary:axis===1?'z=0':'x=0'});
    const A=d[0]**2+d[1]**2,B=2*(a[0]*d[0]+a[1]*d[1]),C=a[0]**2+a[1]**2-10000**2,D=B*B-4*A*C;
    if(A>0&&D>=0)for(const t of [(-B-Math.sqrt(D))/(2*A),(-B+Math.sqrt(D))/(2*A)])if(t>=0&&t<=1)events.push({t,owner:'R2e',boundary:'r=10000'});
    for (const event of events) {
      const point=a.map((v,j)=>v+d[j]*event.t),near=[-.001,.001].map(dt=>keyOf(a.map((v,j)=>v+d[j]*(event.t+dt/Math.max(1,Math.hypot(...d))))));
      const key=near.find(k=>own.has(k));if(!key)continue;
      const id=sha(JSON.stringify([e.w,e.s,event.boundary,point.map(v=>Math.round(v*1000)/1000)])).slice(0,24);if(seen.has(id))continue;seen.add(id);
      if(!cache.has(key))cache.set(key,await m.surface.ringSurfaceCell({key,terrain}));
      const port={wayId:e.w,source:'graph',bridge:e.br==='yes'||e.br==='viaduct',point};
      const side=await m.seam.samplePortSide({side:{key,role:'r2:sw'},port,cell:cache.get(key).cell,terrain});
      deferred.push({id,wayId:e.w,layer:e.layer ?? 0,bridge:e.br ?? null,point,key,toKeys:near.filter(k=>k!==key),owner:event.owner,boundary:event.boundary,
        y:['road','alley','deck'].includes(side.ySource)?side.y:null,ySource:side.ySource,dxz:side.dxz,terrainY:terrain.height(...point),claim:'none',aggregateOwner:'R2e'});
    }
  }
  const seams={schema:'hp.ring-b.seams/1',quadrant:'sw',sources:{sidecarSha256:verified.sources.sidecarSha256,seamsSha256:read(path.join(ROOT,'content/cityx/ring_seam/sw.json')).sources.seamsSha256,surfaceSha256:verified.sources.surfaceSha256},
    tolerance:{endpointM:m.surface.RING_SEAM_TOLERANCE.endpointM,heightM:m.surface.RING_SEAM_TOLERANCE.heightM,source:'tools/gfx/ring_lib/surface.mjs#RING_SEAM_TOLERANCE'},ports6k,deferred:deferred.sort((a,b)=>a.id<b.id?-1:1)};
  write(path.join(out,'seams.json'),seams);
  return seams;
}

function inventory(out) {
  return sorted(fs.readdirSync(out).filter(f=>f!=='sector.json'&&!f.startsWith('_')&&f!=='telemetry.json')).map(p=>({path:p,bytes:fs.statSync(path.join(out,p)).size,sha256Raw:sha(raw(path.join(out,p)))}));
}

export async function buildRingBSector(options) {
  if (!options || typeof options.out !== 'string' || !options.out || typeof options.csv !== 'string') throw Error('csv and out required');
  const started=performance.now(),out=path.resolve(options.out),csv=path.resolve(options.csv);
  if (out===ROOT||out.startsWith(ROOT+path.sep)||out===path.dirname(csv)||path.dirname(csv).startsWith(out+path.sep)) throw Error('external, disjoint output required');
  const base=options.base ?? process.env.BASE ?? execFileSync('git',['rev-list','--max-parents=0','HEAD'],{cwd:ROOT,encoding:'utf8'}).trim();
  const checked=await verified(csv,base),fingerprint=sha(text(checked)),checkpoint=path.join(out,'_work/checkpoint.json');
  if (options.resume && fs.existsSync(path.join(out,'sector.json'))) {const s=read(path.join(out,'sector.json'));validateRingBIndex(s);if(JSON.stringify(s.sources)!==JSON.stringify(checked.sources))throw Error('resume source mismatch');await validateOutput(out);return s;}
  if (fs.existsSync(out)&&fs.readdirSync(out).length&&!options.resume) throw Error('output must be empty; use --resume with matching sources');
  fs.mkdirSync(out,{recursive:true});
  const m=await api(); let part,cells={},telemetry=[];
  if(options.resume&&fs.existsSync(checkpoint)) {const old=read(checkpoint);if(old.fingerprint!==fingerprint)throw Error('resume fingerprint mismatch');part=old.part;cells=old.cells;telemetry=old.telemetry;
    for(const key of Object.keys(cells)){const dir=path.join(out,'_work/cells',key),expected=old.cellInventories[key];const actual=sorted(fs.readdirSync(dir)).map(p=>[p,sha(raw(path.join(dir,p)))]);if(JSON.stringify(actual)!==JSON.stringify(expected))throw Error('resume cell digest '+key);}
  } else {
    const scaleDir=path.join(out,'_work/partition');
    part=await m.adapter.withDarwinResourceAdapter({scaleDir},()=>m.scale.partitionRing({csv,ringData:RING,scaleDir,out:path.join(out,'_work')}));
  }
  const cellInventories={};
  for(const key of Object.keys(cells)){const dir=path.join(out,'_work/cells',key);cellInventories[key]=sorted(fs.readdirSync(dir)).map(p=>[p,sha(raw(path.join(dir,p)))]);}
  const save=()=>write(checkpoint,{schema:'hp.ring-b.checkpoint/1',fingerprint,part,cells,telemetry,cellInventories});save();
  // Leave one CPU and its memory headroom for partition/checkpoint/pack work.
  const count=Math.min(3,os.availableParallelism()),handles=[];let cursor=0,failed;
  const pending=checked.keys.filter(k=>!cells[k]);
  // Match the shared cell worker's 768 MiB limit even with the CLI's 2048 flag.
  const parentFlag=process.execArgv.find(s=>/^--max-old-space-size=/.test(s))?.split('=')[1] ?? '0';
  try {
    v8.setFlagsFromString('--max-old-space-size=768');
    for(let i=0;i<Math.min(count,pending.length);i++)handles.push(workerHandle({out,part,keys:checked.keys}));
    // Workers inherit the V8 startup size; allow their ready isolates to start
    // before restoring the parent setting when the pool is closed.
    await Promise.all(handles.map(async worker=>{while(!failed&&cursor<pending.length){const key=pending[cursor++];try{const result=await worker.run(key);cells[key]=result.stable;telemetry.push(result.telemetry);
      const dir=path.join(out,'_work/cells',key);cellInventories[key]=sorted(fs.readdirSync(dir)).map(p=>[p,sha(raw(path.join(dir,p)))]);save();
      const resource=m.scale.enforceResources();console.log(JSON.stringify({stage:'cell',key,done:Object.keys(cells).length,ms:result.telemetry.ms,peakRSSKiB:result.telemetry.peakRSSKiB,cgroupBytes:resource.cgroupBytes,tmpfsBytes:resource.tmpfsBytes}));
    }catch(e){failed=e;failed.key??=key;}}}));
    if(failed)throw failed;
  }catch(e){write(path.join(out,'_work/failure.json'),{key:e.key,message:e.message,fixture:e.fixture ?? null,owner:/RSURF/.test(e.message)?'RSURF':/Variant space exhausted|XB1/.test(e.message)?'XB1R':'R2c'});throw e;}
  finally {await Promise.allSettled(handles.map(h=>h.close()));v8.setFlagsFromString('--max-old-space-size='+parentFlag);}
  const manifest=await assemble(out,checked,cells),seams=await inventories(out,checked,cells);
  const rendered=new Set(Object.values(cells).flatMap(c=>c.bridges.map(b=>b.wayId))),bridges=m.ring.readRing(RING,'bridges').bridges.filter(b=>b.sectors.some(k=>checked.keys.includes(k)));
  if(bridges.length!==37||bridges.some(b=>!rendered.has(b.id)))throw Error('RSURF bridge coverage '+bridges.filter(b=>!rendered.has(b.id)).map(b=>b.id));
  const sectors=new Map(read(path.join(RING,'sectors.json')).sectors.map(s=>[s.key,s]));
  // Repacking changes download bytes only; decode timings stay evidence-only.
  for(const t of telemetry)for(const r of t.costRows){
    const tile=manifest.tiles.find(v=>v.key===t.key),start=performance.now(),doc=readGz(path.join(out,tile.file));
    m.schema.decodeCityxDocument(doc);
    if(['T3','T2'].includes(r.profile)&&tile.fullFile)m.schema.decodeCityxDocument(readGz(path.join(out,tile.fullFile)),doc);
    r.decodeMs=performance.now()-start;r.liteGzipBytes=tile.downloadBytes;r.fullGzipBytes=tile.downloadBytes+(tile.fullBytes ?? 0);
  }
  const limits=read(path.join(ROOT,'docs/gfx/ring_options.json')).profiles,profiles={};
  for(const p of PROFILES){const counts={};for(const metric of ['calls','tris','geometryBytes'])counts[metric]=m.budget.p95(checked.keys.map(k=>cells[k].profiles[p][metric]));
    const ratios=Object.fromEntries(Object.entries(counts).map(([metric,n])=>[metric,n/limits[p].perCell[metric]]));
    const over=checked.keys.filter(k=>['calls','tris','geometryBytes'].some(metric=>cells[k].profiles[p][metric]>limits[p].perCell[metric]));
    profiles[p]={p95:counts,ratios,ratio:Math.max(...Object.values(ratios)),overKeys:over};
    console.log('RING_B_COST_P95: '+p+' calls='+counts.calls+' tris='+counts.tris+' bytes='+counts.geometryBytes+' ratio='+profiles[p].ratio);
  }
  const sector={schema:'hp.ring-b.sector/1',quadrant:'sw',tile:450,playableRadius:10000,ownedKeys:checked.keys,ownedKeySha256:OWN_SHA,
    sourceRingByKey:Object.fromEntries(checked.keys.map(k=>[k,'B'])),worldByKey:Object.fromEntries(checked.keys.map(k=>[k,sectors.get(k).world])),sources:checked.sources,
    manifest:{path:'manifest.json',sha256Raw:sha(raw(path.join(out,'manifest.json')))},inventory:inventory(out),
    cells:Object.fromEntries(checked.keys.map(k=>{const {ports,...c}=cells[k];return [k,c];})),
    costs:{basis:'hp.gfx.ring-options/1',claim:'none',fits:null,profiles,farCellOver:{T1:profiles.T1.overKeys,T0:profiles.T0.overKeys}},
    bridges:{total:37,rendered:37,ways:bridges.map(b=>({wayId:b.id,name:b.name ?? b.n ?? null,layer:b.layer,rendered:true}))},
    host:checked.keys.filter(k=>cells[k].mix?.overCap&&!cells[k].mix.waived).map(key=>({key,owner:'HOST',kind:'mix-over-cap'})),status:'complete'};
  validateRingBIndex(sector);write(path.join(out,'sector.json'),sector);
  const indexBytes=['sector.json','seams.json','rows.proposed.json'].reduce((n,p)=>n+fs.statSync(path.join(out,p)).size,0);
  if(indexBytes>4*1024**2)throw Error('index exceeds 4 MiB');
  write(path.join(out,'telemetry.json'),{base,partitionCounts:part.counts,partitionSpillPeakBytes:part.spillPeakBytes,cells:telemetry.sort((a,b)=>a.key<b.key?-1:1),elapsedMs:performance.now()-started,peakRSSKiB:process.resourceUsage().maxRSS});
  console.log('RING_B_SEAM6K: PASS 116/116 maxDy='+Math.max(...seams.ports6k.map(p=>p.dy))+' maxEndpoint='+Math.max(...seams.ports6k.map(p=>p.dxz)));
  return sector;
}

async function validateOutput(out) {
  const m=await api(),sector=read(path.join(out,'sector.json'));validateRingBIndex(sector);
  if(JSON.stringify(inventory(out))!==JSON.stringify(sector.inventory))throw Error('inventory mismatch');
  const manifest=read(path.join(out,'manifest.json')),deep=m.schema.validateCityxGfx(manifest,{dir:out,deep:true});
  if(!deep.ok||deep.tiles!==183||new Set(manifest.tiles.map(t=>t.key)).size!==183||manifest.tiles.some(t=>!sector.ownedKeys.includes(t.key)))throw Error('deep/owner output '+deep.errors.slice(0,4));
  const allIds=new Set();
  for(const tile of manifest.tiles){
    const doc=readGz(path.join(out,tile.file)),cell=m.schema.decodeCityxDocument(doc);
    if(!cell.meshes.ground)throw Error('missing ground '+tile.key);
    for(const p of cell.kit.plan){if(allIds.has(p.id))throw Error('duplicate stable id '+p.id);allIds.add(p.id);}
    const full=tile.fullFile ? m.schema.decodeCityxDocument(readGz(path.join(out,tile.fullFile)),doc) : null;
    for(const lod of [cell.kit.lod1,cell.kit.lod2,full?.lod1].filter(Boolean))for(const entry of lod.entries)for(const chunk of entry.chunks)
      if(chunk.kind==='card'&&JSON.stringify(chunk.uids)!==JSON.stringify(chunk.cardSets.map(s=>'KITCARD/'+s)))throw Error('card UID/set address mismatch '+tile.key);
  }
  const seams=read(path.join(out,'seams.json'));
  const sourcePorts=new Map(read(path.join(ROOT,'content/cityx/ring_a/sw/seams.json')).crossings.map(p=>[p.id,p]));
  if(seams.ports6k.length!==116||seams.ports6k.some(p=>!p.ok||!Number.isSafeInteger(p.wayId)||p.wayId!==wayIdOf(sourcePorts.get(p.id))||p.reverse.wayId!==p.wayId||p.dy>m.surface.RING_SEAM_TOLERANCE.heightM||p.dxz>m.surface.RING_SEAM_TOLERANCE.endpointM))throw Error('seam validation');
  if(sector.bridges?.total!==37||sector.bridges?.rendered!==37)throw Error('bridge coverage');
  const graph=readGz(path.join(out,'graph.json.gz')),water=readGz(path.join(out,'water.json.gz')),rows=read(path.join(out,'rows.proposed.json'));
  if(graph.edges.some(e=>e.ownedKeys.some(k=>!sector.ownedKeys.includes(k)))||water.polygons.some(p=>p.ownedKeys.some(k=>!sector.ownedKeys.includes(k)))||!rows.candidatesOnly||rows.active||rows.candidates.some(p=>!sector.ownedKeys.includes(p.key)))throw Error('graph/water/row ownership');
  return sector;
}
export async function checkRingBSectors(a,b) {
  const A=await validateOutput(a),B=await validateOutput(b);
  if(JSON.stringify(A)!==JSON.stringify(B))throw Error('independent sector mismatch');
  if(JSON.stringify(A.inventory)!==JSON.stringify(B.inventory))throw Error('independent inventory mismatch');
  const digest=sha(text(A.inventory));console.log('RING_B_DET: PASS '+digest);return {pass:true,sha256:digest,keys:183,bridges:37,deepErrors:0};
}

async function main(args) {
  if(args[0]==='--check'&&args.length===3)return checkRingBSectors(path.resolve(args[1]),path.resolve(args[2]));
  const options={},names={'--csv':'csv','--out':'out','--check':'check'};
  for(let i=0;i<args.length;i++){if(args[i]==='--resume'){options.resume=true;continue;}const name=names[args[i]];if(!name||!args[i+1]||options[name])throw Error('usage: --csv CSV --out DIR [--check DIR2] [--resume]');options[name]=args[++i];}
  if(options.check&&options.out&&fs.existsSync(path.join(options.out,'sector.json'))){await verified(options.csv,read(path.join(options.out,'sector.json')).sources.base);return checkRingBSectors(path.resolve(options.out),path.resolve(options.check));}
  await buildRingBSector(options);if(options.check)await checkRingBSectors(path.resolve(options.out),path.resolve(options.check));
}
if(!isMainThread) parentPort.on('message',async({key})=>{try{parentPort.postMessage({ok:true,result:await buildCell(key,workerData)});}catch(e){parentPort.postMessage({ok:false,key,error:e.stack,fixture:e.fixture ?? e.ringFailure ?? null});}});
else if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href) main(process.argv.slice(2)).catch(e=>{console.error(e.stack);process.exitCode=1;});
