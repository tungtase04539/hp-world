// Offline whole-ring proof. No content or runtime imports are emitted.
// node --max-old-space-size=2048 tools/gfx/ring_scale.mjs --csv <licensed CSV>
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {Worker} from 'node:worker_threads';
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {execFileSync} from 'node:child_process';
import {rawCSV,parseRow,makeRecord,joinIndex,addCivicRanks} from '../data/ring_buildings.mjs';
import {fileSha} from '../data/ring_lib/b_io.mjs';
import {readRing,contentSha,sectorKey,R} from '../data/ring_common.mjs';
import {WORLD,ROADS_DT} from '../../js/mapdata.js';
import {LM_POLY} from '../../js/landmark_polys.js';
import {groundHeightNoDeck} from '../../js/terrain.js';
import {roadIndex} from '../../js/gfx/kits/signature.js';
import {shape} from './xb1_lib/geometry.mjs';
import {loadCore,loadKits,prepare,rowContexts} from './xb1_lib/data.mjs';
import {resolveRingRegion,sourceIdentity} from './ring_regions.mjs';
import {PartitionWriter,readRows,runCellQueue,fingerprintMatches,compare} from './ring_lib/stream.mjs';
import {sourceFingerprints,p95,summaryFromRun} from './ring_budget.mjs';
import {atomicJSON,readCheckpoint,representativeKeys} from './ring_lib/checkpoint.mjs';
import {planCards,bakeCards} from './bake_kit_cards.mjs';
import {planInput,measureFixture} from './ring_lib/cell.mjs';
import materials from '../../content/gfx/materials.json' with {type:'json'};

const root=fileURLToPath(new URL('../../',import.meta.url));
const hash=b=>createHash('sha256').update(b).digest('hex');
const json=atomicJSON;
const gz=(file,value)=>{fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,gzipSync(JSON.stringify(value),{level:6}));};
const readGz=file=>JSON.parse(gunzipSync(fs.readFileSync(file)));
const inc=(obj,key,n=1)=>obj[key]=(obj[key]??0)+n;
export function resourceSnapshot(){
  const mem=process.memoryUsage(),work=fs.statfsSync('/work'),tmpfsBytes=(work.blocks-work.bfree)*work.bsize;
  const cgroup=Number(fs.readFileSync('/sys/fs/cgroup/memory.current','utf8'));
  return {rssBytes:mem.rss,heapBytes:mem.heapUsed,cgroupBytes:cgroup,tmpfsBytes,peakRSSKiB:process.resourceUsage().maxRSS};
}
export function enforceResources(sample=resourceSnapshot()){
  if(sample.cgroupBytes>5.25*1024**3||sample.tmpfsBytes>2.25*1024**3)throw Error('measured memory/scale deficit: cgroup or tmpfs safety bound exceeded');return sample;
}
export async function verifyInputs({csv,ringData}){
  const required=[csv,csv.replace(/\.csv$/i,'.source.json'),path.join(path.dirname(path.dirname(csv)),'MANIFEST.json')];
  const missing=required.filter(file=>!fs.existsSync(file));
  if(missing.length){const e=new Error('Required licensed ring inputs missing: '+missing.join(', '));e.missingInputs=missing;throw e;}
  const attach=path.dirname(path.dirname(csv)),manifest=JSON.parse(fs.readFileSync(path.join(attach,'MANIFEST.json'))),files=[];
  for(const e of manifest.files){const file=path.join(attach,e.path),actual=await fileSha(file);if(actual!==e.sha256||fs.statSync(file).size!==e.bytes)throw Error('attachment hash mismatch '+e.path);files.push({...e,actual});}
  const source=JSON.parse(fs.readFileSync(csv.replace(/\.csv$/i,'.source.json'))),csvSha=await fileSha(csv);
  if(source.sha256!==csvSha)throw Error('source pin mismatch');
  const rm=JSON.parse(fs.readFileSync(path.join(ringData,'MANIFEST.json')));
  if(rm.runs?.R0b?.csvSha!==csvSha)throw Error('R0b CSV pin mismatch');
  const logicals={};for(const key of ['sectors','roads','graph','water','features','buildings_summary','budget_estimate']){
    const entries=rm.files.filter(e=>e.logical===key);if(!entries.length)throw Error('missing logical '+key);
    for(const e of entries){if(e.location!=='repo')throw Error('required logical unavailable: '+key);if(contentSha(path.join(ringData,e.path))!==e.sha256Raw)throw Error('ring payload hash mismatch '+key);}
    const value=readRing(ringData,key);logicals[key]={entries:entries.map(e=>({path:e.path,sha256Raw:e.sha256Raw})),schema:value.schema};
  }
  return {files,csvSha,sourceSha:await fileSha(csv.replace(/\.csv$/i,'.source.json')),release:source.release,sourceRows:source.rows,logicals};
}
const contextRecord=r=>Object.fromEntries(['id','cells','ring','cx','cz','area','rectFill','longSide','width','frontDistance','streetKey','streetName','along','front','frontage'].map(k=>[k,r[k]]));
export async function partitionRing({csv,ringData,scaleDir='/work/scale',out}){
  const rowsDir=path.join(scaleDir,'rows'),contextDir=path.join(scaleDir,'contexts'),civicDir=path.join(scaleDir,'civic'),streetsDir=path.join(scaleDir,'streets');
  for(const dir of [rowsDir,contextDir,civicDir,streetsDir]){fs.rmSync(dir,{recursive:true,force:true});fs.mkdirSync(dir,{recursive:true});}
  const region=resolveRingRegion({ringData}),sectors=new Map(region.sectors.map(s=>[s.key,s])),water=readRing(ringData,'water'),features=readRing(ringData,'features');
  const env={roads:roadIndex([...ROADS_DT,...region.roads,...region.alleys.map(a=>({...a,c:'h'}))]),joins:joinIndex(features,water.polygons),height:groundHeightNoDeck,landmarks:LM_POLY,world:WORLD};
  const writers=[new PartitionWriter(rowsDir)],rows=writers[0];
  const seen=new Set(),uuids=new Set(),counts={bbox:0,invalid:0,exactDuplicates:0,duplicateUuids:0,within10km:0,core:0,bandCsvCoreOwned:0,outsideRadius:0,outsideSectors:0,A:0,B:0,cityxSubset:0,eligible:0,rbBand:0,skips:{},r0bOwnership:{rows:0,coreOwned:0,outside:0,A:0,B:0}},byCell={};
  let spillPeakBytes=0;
  const checkSpill=()=>{spillPeakBytes=writers.reduce((n,w)=>n+w.spillBytes+w.bufferedBytes,0);if(spillPeakBytes>600*1048576)throw Error('combined partition spill exceeds 600 MiB');enforceResources();};
  try{for await(const fields of rawCSV(csv)){
    counts.bbox++;const parsed=parseRow(fields);if(!parsed||!parsed.footprint.flat().every(Number.isFinite)){counts.invalid++;continue;}
    const r=Math.hypot(parsed.cx,parsed.cz),key=sectorKey(parsed.cx,parsed.cz),sector=sectors.get(key);
    counts.r0bOwnership.rows++;if(r<=R.BAND)counts.r0bOwnership.coreOwned++;else if(sector)counts.r0bOwnership[sector.ring]++;else counts.r0bOwnership.outside++;
    if(r<=R.OUTER)counts.within10km++;else counts.outsideRadius++;
    if(r<R.CORE){counts.core++;continue;}if(r<=R.BAND){counts.bandCsvCoreOwned++;continue;}if(!sector){counts.outsideSectors++;continue;}
    const id=sourceIdentity(parsed);if(uuids.has(parsed.id))counts.duplicateUuids++;uuids.add(parsed.id);if(seen.has(id.id)){counts.exactDuplicates++;continue;}seen.add(id.id);
    const rec=makeRecord({...parsed,id:id.id},sector,env);rec.sourceId=id.sourceId;rec.sourceGeometrySha256=id.sourceGeometrySha256;rec.sourceExact=true;rec.cells=[key];
    // Names are transient classification inputs. Persist only the approved
    // market-prefix predicate; no raw name/operator/business field is written.
    rec.marketName=/^Chợ /iu.test((parsed.name??'').normalize('NFC'));delete rec.tags.name;
    const reason=r>R.OUTER?'outside-radius':rec.flags.terrainWet?'terrain-water':rec.flags.osmWet?'osm-water':rec.flags.sliver?'sliver':null;
    rec.eligibleRing=reason===null;
    if(r<=R.OUTER){counts[sector.ring]++;counts.cityxSubset+=+rec.flags.inCityx;if(reason)inc(counts.skips,reason);else{counts.eligible++;inc(byCell,key);}}
    rows.add(key,rec);
    if(counts.bbox%4096===0)checkSpill();
    if(counts.bbox%16384===0)json(path.join(out,'partition-progress.json'),{counts,spillPeakBytes,resources:resourceSnapshot()});
  }}finally{for(const w of writers)w.close();}
  checkSpill();
  const contexts=new PartitionWriter(contextDir,{maxSpillBytes:600*1048576-spillPeakBytes});
  try{
    const civics=new PartitionWriter(civicDir,{maxSpillBytes:600*1048576-spillPeakBytes});
    for(const key of rows.keys())for await(const r of readRows(path.join(rowsDir,key+'.ndjson')))civics.add(`${Math.floor(r.cx/300)},${Math.floor(r.cz/300)}`,[r.id,key,r.cx,r.cz,r.area,r.rectFill,r.longSide,r.frontDistance]);
    civics.close();spillPeakBytes=Math.max(spillPeakBytes,rows.spillBytes+civics.spillBytes);
    for(const key of civics.keys()){const group=[];for await(const r of readRows(path.join(civicDir,key+'.ndjson')))group.push({id:r[0],cell:r[1],cx:r[2],cz:r[3],area:r[4],rectFill:r[5],longSide:r[6],frontDistance:r[7]===null?Infinity:r[7]});addCivicRanks(group);for(const r of group)if(r.civicGuessAllowed)contexts.add(r.cell,{id:r.id,civicGuessAllowed:true});}
    fs.rmSync(civicDir,{recursive:true,force:true});
    contexts.flush();
    const streets=new PartitionWriter(streetsDir,{maxSpillBytes:600*1048576-rows.spillBytes-contexts.spillBytes});
    for(const key of rows.keys())for await(const r of readRows(path.join(rowsDir,key+'.ndjson')))if(r.rectFill>=.85){const sh=hash(r.streetKey);streets.add(`${parseInt(sh.slice(0,8),16)},${parseInt(sh.slice(8,16),16)}`,[r.id,key,r.ring,r.rectFill,r.width,r.longSide,r.along,r.front,r.frontage]);}
    streets.close();spillPeakBytes=Math.max(spillPeakBytes,rows.spillBytes+streets.spillBytes+contexts.spillBytes);
    for(const key of streets.keys()){const group=[];for await(const r of readRows(path.join(streetsDir,key+'.ndjson')))group.push({id:r[0],cell:r[1],ring:r[2],rectFill:r[3],width:r[4],longSide:r[5],along:r[6],front:r[7],frontage:r[8],streetKey:key});const ctx=rowContexts(group);for(const r of group)if(ctx.has(r.id))contexts.add(r.cell,{id:r.id,rowInfo:ctx.get(r.id)});}
    fs.rmSync(streetsDir,{recursive:true,force:true});
    // The exact core-owned RB band is inserted once after raw-R0 reconciliation.
    for(const r of loadCore().records){const d=Math.hypot(r.cx,r.cz);if(d<R.CORE||d>R.BAND||groundHeightNoDeck(r.cx,r.cz)<1||r.width<2.5)continue;const key=sectorKey(r.cx,r.cz);if(!sectors.has(key))continue;
      const rec={...r,src:'band',cells:[key],sourceId:r.id,sourceGeometrySha256:hash(JSON.stringify(r.footprint)),sourceExact:true,eligibleRing:true,groundHeight:Math.max(...r.footprint.map(p=>groundHeightNoDeck(...p))),height:r.height,floors:r.floors};delete rec.streetName;
      rows.add(key,rec);counts.rbBand++;inc(byCell,key);
    }
  }finally{contexts.close();rows.close();}
  const summary={schema:'hp.gfx.ring-partitions/1',counts,keys:region.sectors.map(s=>s.key).sort(compare),ringByCell:Object.fromEntries(region.sectors.map(s=>[s.key,s.ring])),eligibleByCell:byCell,rowsDir,contextDir,spillPeakBytes,resources:enforceResources()};json(path.join(out,'partition.json'),summary);return summary;
}

async function r0Reconcile(partition,ringData,out){
  const reference=readRing(ringData,'buildings_summary'),kits=loadKits(),actual={ownership:partition.counts.r0bOwnership,rings:{A:{count:0,eligible:0,families:{}},B:{count:0,eligible:0,families:{}}}};
  for(const key of partition.keys){const contexts=new Map();for await(const c of readRows(path.join(partition.contextDir,key+'.ndjson')))contexts.set(c.id,{...contexts.get(c.id),...c});const records=[];
    for await(const r of readRows(path.join(partition.rowsDir,key+'.ndjson'))){if(r.src==='band')continue;const c=contexts.get(r.id)??{};records.push({...r,...c,id:r.sourceId,frontDistance:r.frontDistance===null?Infinity:r.frontDistance,tags:{...r.tags,...(r.marketName?{name:'Chợ generic'}:{})}});}
    for(const r of prepare(records,kits)){const sum=actual.rings[r.ring.slice(-1)];sum.count++;sum.eligible+=+(!r.flags.terrainWet&&!r.flags.osmWet&&!r.flags.sliver);inc(sum.families,r.type.family);}
  }
  const differences=[];for(const [k,v]of Object.entries(reference.ownership))if(actual.ownership[k]!==v)differences.push({scope:'ownership',key:k,expected:v,actual:actual.ownership[k]});
  for(const ring of ['A','B']){const want=reference.rings[ring],got=actual.rings[ring];for(const [key,wanted]of [['count',want.count],['eligible',want.eligible.count]])if(got[key]!==wanted)differences.push({scope:ring,key,expected:wanted,actual:got[key]});for(const key of new Set([...Object.keys(want.families),...Object.keys(got.families)]))if((want.families[key]??0)!==(got.families[key]??0))differences.push({scope:ring,key:'family:'+key,expected:want.families[key]??0,actual:got.families[key]??0});}
  const result={pass:differences.length===0,actual,reference:{ownership:reference.ownership,rings:reference.rings},differences};json(path.join(out,'r0-reconciliation.json'),result);return result;
}

function workerHandle(options){
  const worker=new Worker(new URL('./ring_lib/worker.mjs',import.meta.url),{workerData:options,resourceLimits:{maxOldGenerationSizeMb:768}});let pending;
  worker.on('message',message=>{const p=pending;pending=null;if(!p)return;if(message.ok)p.resolve(message);else{const e=new Error(message.error);e.failure=message.failure;p.reject(e);}});
  worker.on('error',e=>{pending?.reject(e);pending=null;});worker.on('exit',code=>{if(pending){pending.reject(Error('worker exited '+code));pending=null;}});
  let closed=false;
  return {run(key,fingerprints){if(pending||closed)throw Error('worker queue overflow or closed');return new Promise((resolve,reject)=>{pending={resolve,reject};worker.postMessage({key,fingerprints});});},async close(){if(!closed){closed=true;await worker.terminate();}}};
}
export async function wholeCardPlan({files,out}){
  const extrema=new Map(),representatives=new Map(),totals={surfaces:0,wallAreaM2:0,buildings:0};
  for(const file of files){const c=readGz(file);totals.surfaces+=c.cardCoverage.surfaces;totals.wallAreaM2+=c.cardCoverage.wallAreaM2;totals.buildings+=c.records;
    for(const l of c.layers){const refs=Object.values(l.refs??{rep:l.rep}).map(i=>c.reps[i]).filter(Boolean),old=extrema.get(l.key);if(!old){extrema.set(l.key,{...l,refs:[...refs]});continue;}old.areaM2+=l.areaM2;
      for(const [k,f]of [['maxW',Math.max],['maxH',Math.max],['minW',Math.min],['minH',Math.min]]){const value=f(old.dimensions[k],l.dimensions[k]);if(value!==old.dimensions[k]){old.dimensions[k]=value;old.refs.push(...refs);}}
    }
  }
  for(const l of extrema.values())for(const rep of l.refs)representatives.set(rep.row.id,rep);
  const kits=loadKits(),compact=[...representatives.values()].sort((a,b)=>compare(a.row.id,b.row.id)),inputs=compact.map(r=>planInput(r.plan,r.row,kits));
  const cards=await planCards({inputs,materials,keys:[...extrema.keys()].sort(compare)});
  for(const l of cards.sets.flatMap(s=>s.layers)){const expected=extrema.get(l.key);if(!expected||Object.keys(l.dimensions).some(k=>Math.abs(l.dimensions[k]-expected.dimensions[k])>1e-5))throw Error('whole-ring key dimension mismatch '+l.key);}
  const existing=(await import('../../js/gfx/kits/cards_data.js')).default,old=new Set(existing.sets.flatMap(s=>s.layers.map(l=>l.key))),delta=cards.sets.flatMap(s=>s.layers.map(l=>l.key)).filter(k=>!old.has(k)).sort(compare);
  const selected=delta.length<=40?delta:Array.from({length:40},(_,i)=>delta[Math.floor(i*(delta.length-1)/39)]);
  gz(path.join(out,'card-plan.json.gz'),cards);gz(path.join(out,'card-representatives.json.gz'),compact);gz(path.join(out,'key-extrema.json.gz'),[...extrema].map(([key,l])=>({key,dimensions:l.dimensions,areaM2:l.areaM2})));
  return {cards,inputs,summary:{keys:extrema.size,deltaKeys:delta.length,selectedKeys:selected,representatives:compact.length,coverage:totals,published:existing.published,gate:cards.gate,profiles:cards.profiles}};
}

export async function runScale({csv,ringData='tools/data/ring',profiles=['T3','T2','T2M','T1','T0'],out='/work/evidence/xb8c1ff/scale',scaleDir='/work/scale',pilotCells=0,sampleCells=0,resume=false,probes=true,ledgerFile=path.join(path.dirname(out),'ledger.json')}={}){
  fs.mkdirSync(out,{recursive:true});const started=Date.now(),base=execFileSync('git',['rev-list','--max-parents=0','HEAD'],{cwd:root,encoding:'utf8'}).trim(),previous=resume&&fs.existsSync(ledgerFile)?JSON.parse(fs.readFileSync(ledgerFile)):null;
  const progress={schema:'hp.gfx.ring-scale/1',complete:false,startedAt:new Date().toISOString(),base,baseMessage:execFileSync('git',['show','-s','--format=%B',base],{cwd:root,encoding:'utf8'}).trim(),profiles,workerCount:3,workerHeapMiB:768,cells:{},completedCells:0,expectedCells:readRing(ringData,'sectors').sectors.length,scope:sampleCells||pilotCells?'measured sample':'whole-ring',fingerprints:sourceFingerprints()};
  const save=()=>{const state={...progress,elapsedMs:Date.now()-started,resources:resourceSnapshot()};json(path.join(out,'progress.json'),state);json(ledgerFile,state);};
  save();
  try{
    progress.inputs=await verifyInputs({csv,ringData});save();
    // Callable small fixture and caller-owned API validation without launching
    // a browser. The only CPU browser session begins after all workers join.
    progress.fixture=await measureFixture();
    const fake={on(){},off(){},async goto(){},async waitForFunction(){}};
    progress.bakerApi=await bakeCards({out:path.join(out,'api-fixture'),inputs:[],keys:[],catalog:materials,page:fake});if(!progress.bakerApi.pass||progress.bakerApi.cards!==0)throw Error('bakeCards caller-owned fixture failed');
    const fingerprints=progress.fingerprints;
    if(previous?.inputs&&!fingerprintMatches(previous.fingerprints,fingerprints))throw Error('stale run fingerprint; rerun without --resume');
    const partFile=path.join(out,'partition.json');
    if(resume&&fs.existsSync(partFile)&&(!fs.existsSync(path.join(out,'partition-fingerprint.json'))||!fingerprintMatches(JSON.parse(fs.readFileSync(path.join(out,'partition-fingerprint.json'))),{input:progress.inputs.csvSha,tool:fingerprints.sources})))throw Error('missing/stale partition fingerprint; rerun without --resume');
    const partition=resume&&fs.existsSync(partFile)?JSON.parse(fs.readFileSync(partFile)):await partitionRing({csv,ringData,scaleDir,out});
    if(!fs.existsSync(partition.rowsDir)||!fs.existsSync(partition.contextDir))throw Error('partition scratch missing; rerun without --resume');
    json(path.join(out,'partition-fingerprint.json'),{input:progress.inputs.csvSha,tool:fingerprints.sources});
    progress.partition={counts:partition.counts,spillPeakBytes:partition.spillPeakBytes};save();
    const reconciliation=await r0Reconcile(partition,ringData,out);progress.reconciliation={pass:reconciliation.pass,differences:reconciliation.differences};
    const checkpoints=path.join(out,'checkpoints');fs.mkdirSync(checkpoints,{recursive:true});
    const keys=sampleCells||pilotCells?representativeKeys(partition,sampleCells||pilotCells):partition.keys;progress.expectedCells=partition.keys.length;progress.scheduledCells=keys.length;save();
    const probeKeys=representativeKeys({...partition,keys},10);
    const options={rowsDir:partition.rowsDir,contextDir:partition.contextDir,ringData:path.resolve(ringData),workDir:path.join(scaleDir,'payloads'),checkpoints,probeKeys,probeDir:path.join(scaleDir,'probe-payloads')};
    const handles=Array.from({length:3},(_,slot)=>workerHandle({...options,slot}));
    const wrappers=handles.map(h=>({async run(key){enforceResources();const fp={input:progress.inputs.csvSha,tool:fingerprints.sources,profiles,rows:hash(fs.existsSync(path.join(partition.rowsDir,key+'.ndjson'))?fs.readFileSync(path.join(partition.rowsDir,key+'.ndjson')):''),contexts:hash(fs.existsSync(path.join(partition.contextDir,key+'.ndjson'))?fs.readFileSync(path.join(partition.contextDir,key+'.ndjson')):'')},file=path.join(checkpoints,key+'.json.gz');
      if(resume){const c=readCheckpoint(file,fp,previous?.cells?.[key]?.checkpointSha256);if(c&&(!probeKeys.includes(key)||c.payloads&&fs.existsSync(c.payloads.main)))return {key,file,resumed:true,checkpointSha256:c.checkpointSha256,records:c.records,ms:c.ms};}
      return h.run(key,fp);},close:()=>h.close()}));
    const monitor=setInterval(()=>{try{const sample=enforceResources();progress.peakCgroupBytes=Math.max(progress.peakCgroupBytes??0,sample.cgroupBytes);progress.peakTmpfsBytes=Math.max(progress.peakTmpfsBytes??0,sample.tmpfsBytes);save();}catch(e){progress.resourceFailure=e.message;for(const h of handles)h.close();}},5000);
    let completed;try{completed=await runCellQueue(keys,wrappers,r=>{progress.completedCells++;progress.lastCell=r.key;progress.cells[r.key]={file:r.file,checkpointSha256:r.checkpointSha256,records:r.records,ms:r.ms,resumed:!!r.resumed};save();});}finally{clearInterval(monitor);await Promise.allSettled(handles.map(h=>h.close()));progress.workersJoined=true;save();}
    progress.workersJoined=true;save();
    const costs=completed.map(r=>{const c=readGz(r.file);return {key:c.key,records:c.records,profiles:c.profiles,mainGzipBytes:c.mainGzipBytes,fullSidecarGzipBytes:c.fullSidecarGzipBytes,ms:c.ms,heapBytes:c.heapBytes,rssBytes:c.rssBytes,payloadSha256:c.payloadSha256,mix:c.mix,payloads:c.payloads};});gz(path.join(out,'cost-ledger.json.gz'),costs);
    progress.familyCap={scope:progress.scope,A:{dense:0,overCap:0,waived:0,notWaived:0,keys:[]},B:{dense:0,overCap:0,waived:0,notWaived:0,keys:[]}};
    const capPolicy=JSON.parse(fs.readFileSync(path.join(root,'content/gfx/cell_mix.json')));
    for(const c of costs)for(const mix of c.mix){const row=progress.familyCap[partition.ringByCell[c.key]];if(!row)continue;
      row.dense+=+(mix.n>=capPolicy.familyCap.minBuildings);row.overCap+=+mix.overCap;row.waived+=+mix.waived;
      if(mix.overCap&&!mix.waived){row.notWaived++;row.keys.push({key:c.key,top:mix.top,smallShare:mix.smallShare});}
    }
    const planned=await wholeCardPlan({files:completed.map(r=>r.file),out});progress.cardPlan=planned.summary;
    const measured={};for(const p of profiles)measured[p]={cell:{calls:p95(costs.map(c=>c.profiles[p].calls)),tris:p95(costs.map(c=>c.profiles[p].tris)),geometryBytes:p95(costs.map(c=>c.profiles[p].allocatedBytes))},cards:{plannedBytes:Math.max(...Object.values(planned.cards.profiles[p].caps).map(c=>c.bytes)),fallbackBytes:Math.max(...costs.map(c=>c.profiles[p].fallbackBytes))}};
    progress.profileMeasurements=measured;save();
    if(probes&&!pilotCells){const {runRingProbe}=await import('../qa/gfx/xb8c1_probe.mjs');progress.probe=await runRingProbe({out:path.join(out,'probe'),profiles,inputs:planned.inputs,selectedKeys:planned.summary.selectedKeys,ringCells:costs.filter(c=>probeKeys.includes(c.key)),partition,checkpoints,ringData,workersJoined:true});}
    progress.complete=!pilotCells&&!sampleCells&&progress.completedCells===progress.expectedCells&&reconciliation.pass&&!progress.resourceFailure;save();return progress;
  }catch(e){progress.error=e.stack;progress.missingInputs=e.missingInputs??[];progress.failure=e.failure??e.ringFailure??null;save();throw e;}
  finally{json(path.join(out,'summary.json'),summaryFromRun(progress));}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
  const args=process.argv.slice(2),get=(k,d)=>{const i=args.indexOf(k);return i<0?d:args[i+1];};
  if(!get('--csv'))throw Error('--csv is required');
  try{const result=await runScale({csv:path.resolve(get('--csv')),ringData:path.resolve(get('--ring-data','tools/data/ring')),profiles:get('--profiles','T3,T2,T2M,T1,T0').split(','),out:path.resolve(get('--out','/work/evidence/xb8c1ff/scale')),scaleDir:path.resolve(get('--scratch','/work/scale')),pilotCells:Number(get('--pilot-cells','0')),sampleCells:Number(get('--sample-cells','0')),resume:args.includes('--resume'),probes:!args.includes('--no-probes')});console.log(JSON.stringify({complete:result.complete,completedCells:result.completedCells,expectedCells:result.expectedCells}));if(!result.complete)process.exitCode=2;}catch(e){console.error(e.stack);process.exitCode=1;}
}
