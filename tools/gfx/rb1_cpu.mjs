// CPU evidence only. node --max-old-space-size=4096 tools/gfx/rb1_cpu.mjs --input <R0-ov> --out <owned dir>
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {register} from 'node:module';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';

// Resolve browser import-map names in Node; no WebGL/browser is started.
register('../../tests/net/loader.mjs',import.meta.url);
const ROOT=fileURLToPath(new URL('../../',import.meta.url));
const LABEL='CPU/Node exact, Apple M5 Ultra host, not phone';
const sha=b=>createHash('sha256').update(b).digest('hex');
const read=file=>JSON.parse(fs.readFileSync(file));
const readGz=file=>JSON.parse(gunzipSync(fs.readFileSync(file)));
const write=(file,value)=>{fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file+'.tmp',JSON.stringify(value)+'\n');fs.renameSync(file+'.tmp',file);};
const compare=(a,b)=>a<b?-1:a>b?1:0;
const TIERS={T3:3,T2:2,T2M:1,T1:1,T0:0};

// The inherited Darwin directory census races worker cleanup. A file that
// vanished after readdir has no remaining allocation. Ignore only ENOENT in
// the owned transient payload subtree; checkpoint/input errors still throw.
export async function withScaleResourceAdapter({scaleDir,fsModule=fs,platform=process.platform},callback){
  const {withDarwinResourceAdapter}=await import('../qa/mac/ring_env_probe.mjs');
  if(platform!=='darwin')return withDarwinResourceAdapter({scaleDir,fsModule,platform},callback);
  const P=path.posix,lstat=fsModule.lstatSync,readdir=fsModule.readdirSync,transient=P.join(P.resolve(scaleDir),'work','payloads');
  // The delegated census joins entries with the host's native separators.
  const posixFile=file=>typeof file==='string'?file.split(path.sep).join(P.sep):file;
  const vanished=(file,error)=>typeof file==='string'&&error.code==='ENOENT'&&(file===transient||file.startsWith(transient+P.sep));
  fsModule.lstatSync=function(file,...args){file=posixFile(file);try{return lstat.call(this,file,...args);}catch(e){if(vanished(file,e))return {blocks:0};throw e;}};
  fsModule.readdirSync=function(file,...args){file=posixFile(file);try{return readdir.call(this,file,...args);}catch(e){if(vanished(file,e))return [];throw e;}};
  try{return await withDarwinResourceAdapter({scaleDir,fsModule,platform},callback);}
  finally{fsModule.lstatSync=lstat;fsModule.readdirSync=readdir;}
}
export async function runCpu({input,out,analysisOnly=false}={}){
  if(!input||!out)throw Error('--input and --out are required');
  input=path.resolve(input);out=path.resolve(out);fs.mkdirSync(out,{recursive:true});
  const scale=path.join(out,'scale'),scratch=path.join(scale,'work');fs.mkdirSync(scratch,{recursive:true});
  if(!analysisOnly){
    const {runScale}=await import('./ring_scale.mjs');
    const result=await withScaleResourceAdapter({scaleDir:scale},()=>runScale({csv:path.join(input,'overture/ov_ring.csv'),ringData:path.join(ROOT,'tools/data/ring'),out:scale,scaleDir:scratch,sampleCells:0,probes:false,resume:true}));
    if(!result.complete)throw Error(`scale incomplete: ${result.completedCells}/${result.expectedCells}`);
    console.log(JSON.stringify({stage:'scale-complete',cells:result.completedCells,workersJoined:result.workersJoined}));
  }
  // Analysis is loaded after all three geometry workers have joined.
  return analyze({input,out,scale});
}

export async function windowEvidence({out,scale,costs,profiles}){
  const {radiusSweep,windowPatterns}=await import('./rb1_lib.mjs');
  const {worstNeedCells}=await import('./ring_regions.mjs');
  const {wholeCardPlan}=await import('./ring_scale.mjs');
  const whole=readGz(path.join(scale,'card-plan.json.gz'));
  const bytes=cards=>Object.fromEntries(profiles.map(p=>[p,Math.max(...Object.values(cards.profiles[p].caps).map(c=>c.bytes))]));
  const wholeBytes=bytes(whole),byKey=new Map(costs.map(c=>[c.key,c])),radii=Object.fromEntries(profiles.map(p=>[p,radiusSweep(p)]));
  const allRadii=[...new Set(Object.values(radii).flat())].sort((a,b)=>a-b);
  const xs=costs.map(c=>Number(c.key.split(',')[0])),zs=costs.map(c=>Number(c.key.split(',')[1]));
  const planCache=new Map(),rows=[];
  async function plan(keys){
    const signature=keys.join(';');if(planCache.has(signature))return planCache.get(signature);
    const id=sha(signature),dir=path.join(out,'windows',id);fs.mkdirSync(dir,{recursive:true});
    const planned=await wholeCardPlan({files:keys.map(k=>path.join(scale,'checkpoints',k+'.json.gz')),out:dir});
    const allocatedBytes=bytes(planned.cards);
    for(const p of profiles)assert.ok(allocatedBytes[p]<=wholeBytes[p],`${p}/${id}: window card allocation exceeds whole plan`);
    const result={id,keys,cardKeys:planned.summary.keys,allocatedBytes,planSha256:sha(fs.readFileSync(path.join(dir,'card-plan.json.gz')))};
    planCache.set(signature,result);return result;
  }
  for(const radius of allRadii){
    const patterns=windowPatterns(radius),need=worstNeedCells(radius);assert.equal(Math.max(...patterns.map(p=>p.offsets.length)),need.count);
    const pad=Math.ceil(radius/450)+1,top=[],worst=Object.fromEntries(profiles.map(p=>[p,null]));let candidates=0;
    for(let x=Math.min(...xs)-pad;x<=Math.max(...xs)+pad;x++)for(let z=Math.min(...zs)-pad;z<=Math.max(...zs)+pad;z++)for(const pattern of patterns){
      const cells=pattern.offsets.map(([dx,dz])=>byKey.get(`${x+dx},${z+dz}`)).filter(Boolean);if(!cells.length)continue;candidates++;
      const records=cells.reduce((n,c)=>n+c.records,0),geometry=Object.fromEntries(profiles.map(p=>[p,cells.reduce((n,c)=>n+c.profiles[p].allocatedBytes,0)]));
      const keys=cells.map(c=>c.key).sort(compare),signature=keys.join(';');
      const candidate={anchorCell:`${x},${z}`,phaseId:pattern.id,keys,signature,records,geometryBytes:geometry};
      for(const p of profiles)if(!worst[p]||geometry[p]>worst[p].geometryBytes[p]||geometry[p]===worst[p].geometryBytes[p]&&compare(signature,worst[p].signature)<0)worst[p]=candidate;
      if((top.length<20||records>=top.at(-1).records)&&!top.some(c=>c.signature===signature)){
        top.push(candidate);top.sort((a,b)=>b.records-a.records||compare(a.signature,b.signature));if(top.length>20)top.pop();
      }
    }
    const selectedProfiles=profiles.filter(p=>radii[p].includes(radius)),buildingWindows=[];
    for(const candidate of top)buildingWindows.push({...candidate,plan:await plan(candidate.keys)});
    const perProfile={};
    for(const p of selectedProfiles){
      const geometryWindow={...worst[p],plan:await plan(worst[p].keys)},windows=[geometryWindow,...buildingWindows];
      const max=windows.slice().sort((a,b)=>b.plan.allocatedBytes[p]-a.plan.allocatedBytes[p]||compare(a.signature,b.signature))[0];
      perProfile[p]={worstGeometry:geometryWindow,maxWindowCardBytes:max.plan.allocatedBytes[p],maxCardWindow:max.plan.id,wholeCardBytes:wholeBytes[p],windowsChecked:windows.length};
    }
    rows.push({radius,needCells:need.count,phasePatterns:patterns.length,candidates,patterns,topBuildingWindows:buildingWindows,profiles:perProfile});
    console.log(JSON.stringify({stage:'windows',radius,patterns:patterns.length,candidates,uniquePlans:planCache.size}));
  }
  return {method:'all closed-disc masks in the rounded-square arrangement, translated over the entire ring bounding grid; distinct cell sets; geometry = actual geometry + face buffers; top 20 by building count; ties by sorted cell keys',
    cardMethod:'wholeCardPlan over the selected checkpoints, maximum planCards caps allocation per profile; no file-size proxy',wholeCardBytes:wholeBytes,radii,plans:planCache.size,rows};
}

export async function hlodEvidence(){
  const THREE=await import('../../lib/three.module.js');
  const policy=await import('../../js/horizon_policy.js');
  const {hlodSelect}=await import('./rb1_lib.mjs');
  const worker=await import('../../js/horizon_worker.js');
  const {simplifyHorizonGroup}=await import('../../js/horizon_simplify.js');
  const {LM}=await import('../../js/mapdata.js'),{groundHeightNoDeck}=await import('../../js/terrain.js');
  const manifest=read(path.join(ROOT,'content/horizon/manifest.json'));
  const assetSha=/export const ASSETS_SHA = '([a-f0-9]+)'/.exec(fs.readFileSync(path.join(ROOT,'js/assets.js'),'utf8'))?.[1];
  if(!assetSha)throw Error('immutable asset pin missing');
  const pins=new Map(manifest.files.map(f=>[f.path,f])),loaded=new Map(),decoded=new Map();
  const asset=file=>{
    if(!/^(assets|assets_lite)\/horizon\/[a-zA-Z0-9_.-]+$/.test(file))throw Error('unexpected asset path');
    const local=path.join(ROOT,file),pin=pins.get(file);if(!pin)throw Error('unlisted HLOD asset '+file);
    const b=fs.existsSync(local)?fs.readFileSync(local):execFileSync('git',['show',`${assetSha}:${file}`],{cwd:ROOT,timeout:30000,maxBuffer:64*1024*1024});
    assert.equal(b.length,pin.bytes,file);assert.equal(sha(b),pin.sha256,file);
    loaded.set(file,{...pin,source:fs.existsSync(local)?'checkout':'immutable asset commit'});return b;
  };
  const oldFetch=globalThis.fetch;
  globalThis.fetch=async url=>new Response(asset(String(url).replace('rb1://','')));
  const c8=read(path.join(ROOT,'tools/qa/gfx/golden_scenes.json')).scenes.find(s=>s.id==='C8').cameras.high;
  const x=LM[c8.lm][0]+c8.dx,z=LM[c8.lm][1]+c8.dz,y=groundHeightNoDeck(x,z)+c8.eyeAboveGround;
  const poses=[{id:'C8',position:[x,y,z],target:[x+Math.sin(c8.yaw)*100,y-Math.tan(c8.pitch)*100,z+Math.cos(c8.yaw)*100],fov:c8.fov},
    ...Array.from({length:4},(_,i)=>{const x=1700*Math.sin(i*Math.PI/2),z=1700*Math.cos(i*Math.PI/2),y=groundHeightNoDeck(x,z)+24;return {id:'compass_'+i,position:[x,y,z],target:[0,y-24,0],fov:62};}),
    {id:'aerial',position:[0,4200,0],target:[0,0,0],half:2600}];
  const variants=[{id:'current',maxRadiusM:null,mode:'current'},...[6000,10000].flatMap(maxRadiusM=>['outer','current'].map(mode=>({id:`O2-${maxRadiusM}-${mode}`,maxRadiusM,mode})))];
  const rows=[];let selectionIdentityChecks=0,groupIdentityChecks=0;
  function cameraFor(pose,tier){
    const camera=pose.half?new THREE.OrthographicCamera(-pose.half*4/3,pose.half*4/3,pose.half,-pose.half,1,4700):new THREE.PerspectiveCamera(pose.fov,4/3,.3,tier===0?1650:tier===1?2600:3200);
    camera.position.fromArray(pose.position);if(pose.half)camera.up.set(0,0,-1);camera.lookAt(...pose.target);camera.updateProjectionMatrix();camera.updateMatrixWorld(true);return camera;
  }
  function entriesFor(selected,pose,tier,variant){
    // Preserve the runtime T1 tall-landmark supplement and aerial core proxy.
    const landmarks=policy.horizonLandmarkTiles(manifest.tiles,pose.position[0],pose.position[2],tier,selected);
    const entries=[...selected,...landmarks].map(t=>({...t,url:`rb1://${variant}/horizon/${t.file}`}));
    if(pose.position[1]>1200&&manifest.core)entries.unshift({key:'core',x:0,z:0,file:manifest.core.file,url:`rb1://${variant}/horizon/${manifest.core.file}`,ring:0,sector:0,group:'r0s0',core:true});
    return entries;
  }
  async function groupsFor(entries,simplifyRings){
    const buckets=new Map();
    for(const entry of entries){
      const key=entry.url;if(!decoded.has(key))decoded.set(key,await worker.decodeHorizonTile({...entry,mode:'gfx2'}));
      const tile={...entry,...decoded.get(key)},group=buckets.get(entry.group)??[];group.push(tile);buckets.set(entry.group,group);
    }
    const groups=[];
    for(const [key,tiles]of buckets){
      const ring=tiles[0].ring,source=worker.mergeHorizonBuffers(tiles),output=simplifyRings.includes(ring)?simplifyHorizonGroup(source,{ring,maxError:3}):{...source,maxErrorM:0};
      if(!output.n)continue;
      const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(output.b,4,output.n*3),3));
      if(output.bounds)geometry.boundingSphere=new THREE.Sphere(new THREE.Vector3(...output.bounds.center),output.bounds.radius);else geometry.computeBoundingSphere();
      groups.push({key,ring,sector:tiles[0].sector,n:output.n,tris:output.n/3,bufferBytes:output.b.byteLength+output.core.byteLength,geometryBufferBytes:output.n*27,
        maxErrorM:output.maxErrorM??0,bounds:{center:geometry.boundingSphere.center.toArray(),radius:geometry.boundingSphere.radius},sha256:sha(Buffer.concat([Buffer.from(output.b),Buffer.from(output.core)]))});
      geometry.dispose();
    }
    return groups.sort((a,b)=>compare(a.key,b.key));
  }
  const totals=groups=>({calls:groups.length,tris:groups.reduce((n,g)=>n+g.tris,0),bufferBytes:groups.reduce((n,g)=>n+g.bufferBytes,0),geometryBufferBytes:groups.reduce((n,g)=>n+g.geometryBufferBytes,0)});
  try{
    for(const [profile,tier]of Object.entries(TIERS))for(const pose of poses)for(const variant of variants){
      const overrides=variant.maxRadiusM?{maxRadiusM:variant.maxRadiusM,rings:4,bounds:[0,800,1600,2400,variant.maxRadiusM]}:{};
      const selected=hlodSelect(manifest.tiles,pose.position[0],pose.position[2],pose.position[1],tier,overrides);
      const assetVariant=policy.horizonBudget(tier).variant,entries=entriesFor(selected,pose,tier,assetVariant);
      const simplifyRings=variant.mode==='outer'?[...new Set([...policy.horizonSimplifyRings(tier),1,2,3])]:policy.horizonSimplifyRings(tier);
      const groups=await groupsFor(entries,simplifyRings);
      if(variant.id==='current'){
        const reference=policy.horizonResidentTiles(manifest.tiles,pose.position[0],pose.position[2],pose.position[1],tier);assert.deepEqual(selected,reference);selectionIdentityChecks++;
        assert.deepEqual(groups,await groupsFor(entriesFor(reference,pose,tier,assetVariant),simplifyRings));groupIdentityChecks++;
      }
      const camera=cameraFor(pose,tier),frustum=new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
      const visible=groups.filter(g=>frustum.intersectsSphere(new THREE.Sphere(new THREE.Vector3(...g.bounds.center),g.bounds.radius)));
      const maxErrorM=Math.max(0,...groups.map(g=>g.maxErrorM));assert.ok(maxErrorM<=3);
      rows.push({profile,tier,pose:pose.id,variant:variant.id,selection:{maxRadiusM:overrides.maxRadiusM??policy.horizonBudget(tier).radius,rings:overrides.rings??policy.horizonRingCount(tier),bounds:overrides.bounds??policy.HORIZON_RING_BOUNDS,
        tileLimit:policy.horizonBudget(tier).limit,simplifyRings,residentTiles:selected.length,landmarkTiles:entries.filter(e=>e.landmarksOnly).length,core:entries.some(e=>e.core)},
        upper:totals(groups),frustum:totals(visible),maxErrorM,groups:groups.map(g=>({...g,frustum:visible.includes(g)}))});
      console.log(JSON.stringify({stage:'hlod',profile,pose:pose.id,variant:variant.id,calls:groups.length,tris:rows.at(-1).upper.tris}));
    }
  }finally{globalThis.fetch=oldFetch;worker.clearHorizonTileCache();}
  return {method:'real gfx2 decodeHorizonTile -> mergeHorizonBuffers -> simplifyHorizonGroup; nonempty runtime groups, tall-landmark supplement and aerial core included; Three bounding-sphere frustum test, no fog/occlusion/shadow/render simulation',
    bufferBytes:'worker packed buffer including 4-byte header plus core flags; geometryBufferBytes = renderer position/normal/color/UV/core typed attribute bytes (27 per vertex), excludes textures and targets',
    camera:{source:'tools/qa/gfx/xb8c1_probe.mjs + js/main.js',viewport:[512,384],poses,near:.3,farByTier:{0:1650,1:2600,2:3200,3:3200},aerialNear:1,aerialFar:4700},
    assetSha,manifestSha256:sha(fs.readFileSync(path.join(ROOT,'content/horizon/manifest.json'))),assets:[...loaded.values()].sort((a,b)=>compare(a.path,b.path)),variants,selectionIdentityChecks,groupIdentityChecks,rows};
}

async function analyze({input,out,scale}){
  const started=performance.now(),progress=read(path.join(scale,'progress.json')),partition=read(path.join(scale,'partition.json'));
  const costs=readGz(path.join(scale,'cost-ledger.json.gz')),reconciliation=read(path.join(scale,'r0-reconciliation.json'));
  const {sourceFingerprints}=await import('./ring_budget.mjs'),{PROFILES}=await import('../../js/gfx/budget.js');
  assert.equal(progress.complete,true,'scale incomplete');assert.equal(progress.workersJoined,true,'workers not joined');assert.equal(costs.length,1632);
  assert.equal(new Set(costs.map(c=>c.key)).size,1632);assert.equal(partition.keys.length,1632);assert.equal(reconciliation.pass,true);
  assert.equal(costs.reduce((n,c)=>n+c.records,0),331498);assert.deepEqual(progress.fingerprints,sourceFingerprints());
  const checkpoints=costs.map(c=>{const file=path.join(scale,'checkpoints',c.key+'.json.gz'),b=fs.readFileSync(file),checkpoint=JSON.parse(gunzipSync(b));
    assert.equal(sha(b),progress.cellRuns[c.key].checkpointSha256,c.key);assert.equal(checkpoint.records,c.records);assert.deepEqual(checkpoint.profiles,c.profiles);return [c.key,sha(b)];});
  const partitionFingerprint=read(path.join(scale,'partition-fingerprint.json'));
  const identity={input:progress.inputs.csvSha,source:progress.inputs.sourceSha,geometry:progress.fingerprints.geometry,partition:sha(fs.readFileSync(path.join(scale,'partition-fingerprint.json'))),checkpoints:sha(Buffer.from(JSON.stringify(checkpoints)))};
  assert.equal(sha(fs.readFileSync(path.join(input,'overture/ov_ring.csv'))),identity.input);
  assert.equal(sha(fs.readFileSync(path.join(input,'overture/ov_ring.source.json'))),identity.source);
  const receiptFile=path.join(out,'scale-receipt.json');
  if(!fs.existsSync(receiptFile))write(receiptFile,{identity,elapsedMs:progress.elapsedMs,peakRSSKiB:progress.resources.peakRSSKiB,checkpointPeakRSSBytes:Math.max(...costs.map(c=>c.rssBytes)),rssScope:'one process including its three worker threads',workersJoined:true});
  const scaleReceipt=read(receiptFile);assert.deepEqual(scaleReceipt.identity,identity,'scale receipt changed');
  const windowsStart=performance.now(),windows=await windowEvidence({out,scale,costs,profiles:PROFILES}),windowsMs=performance.now()-windowsStart;
  const hlodStart=performance.now(),hlod=await hlodEvidence(),hlodMs=performance.now()-hlodStart;
  assert.equal(hlod.selectionIdentityChecks,30);assert.equal(hlod.groupIdentityChecks,30);
  const sourcePaths=['tools/gfx/rb1_lib.mjs','tools/gfx/rb1_cpu.mjs','tools/gfx/ring_scale.mjs','tools/gfx/ring_regions.mjs','tools/gfx/ring_budget.mjs','tools/gfx/bake_kit_cards.mjs',
    'tools/qa/mac/ring_env_probe.mjs','tools/qa/gfx/xb8c1_probe.mjs','tools/qa/gfx/golden_scenes.json','js/main.js','js/horizon_policy.js','js/horizon_worker.js','js/horizon_simplify.js','js/gfx/lod/horizon_buffers.js','js/gfx/lod/horizon_data.js','js/gfx/budget.js','content/horizon/manifest.json','content/gfx/materials.json'];
  const sources=Object.fromEntries(sourcePaths.map(file=>[file,sha(fs.readFileSync(path.join(ROOT,file)))]));
  const summary={schema:'hp.gfx.rb1-cpu/1',measurementLabel:LABEL,base:'079a7d6b7b106f66647e370bc1d227f7f7a529a4',sources,input:{...identity,tarSha256:'90a15616b8f4d1167b47008a950e5480a8adc09ccf6cdee317a6ecd28ce56a90'},
    scale:{directory:scale,partitionFingerprint,partitionFingerprintSha256:identity.partition,fingerprints:progress.fingerprints,expectedCells:1632,completedCells:costs.length,records:331498,reconciliation:true,workersJoined:true},
    windowColumns:['radiusM','needCells','wholeCardBytes','maxWindowCardBytes','worstGeometryBytes','windowsChecked','phasePatterns','candidateOrigins'],
    profiles:Object.fromEntries(PROFILES.map(p=>[p,{wholeCardBytes:windows.wholeCardBytes[p],windows:windows.rows.filter(r=>r.profiles[p]).map(r=>{const v=r.profiles[p];return [r.radius,r.needCells,v.wholeCardBytes,v.maxWindowCardBytes,v.worstGeometry.geometryBytes[p],v.windowsChecked,r.phasePatterns,r.candidates];})}])),
    hlod:{selectionIdentityChecks:hlod.selectionIdentityChecks,groupIdentityChecks:hlod.groupIdentityChecks,assetSha:hlod.assetSha,manifestSha256:hlod.manifestSha256,
      columns:['profile','pose','variant','residentCalls','residentTris','residentBufferBytes','residentGeometryBufferBytes','frustumCalls','frustumTris','frustumBufferBytes','frustumGeometryBufferBytes','maxErrorM'],
      rows:hlod.rows.map(r=>[r.profile,r.pose,r.variant,r.upper.calls,r.upper.tris,r.upper.bufferBytes,r.upper.geometryBufferBytes,r.frustum.calls,r.frustum.tris,r.frustum.bufferBytes,r.frustum.geometryBufferBytes,r.maxErrorM])},
    limits:['CPU counts and logical buffers only; no GPU timing, stream latency, phone measurements or budget admission','O2 preserves the runtime 24/64 tile cap and altitude bonus; a larger requested radius does not prove complete annular coverage','Window card maxima cover the geometry-worst window and top 20 building-count windows, not all possible card unions','Frustum rows count whole intersecting groups; no pixel, fog, occlusion or shadow simulation'],
    evidence:{full:path.join(out,'rb1_cpu_full.json'),scaleCostLedgerSha256:sha(fs.readFileSync(path.join(scale,'cost-ledger.json.gz'))),wholeCardPlanSha256:sha(fs.readFileSync(path.join(scale,'card-plan.json.gz')))}};
  const analysisIdentity=sha(Buffer.from(JSON.stringify(summary))),receiptPath=path.join(out,'analysis-receipt.json');
  const invocation={windowsMs,hlodMs,totalAnalysisMs:performance.now()-started,peakRSSKiB:process.resourceUsage().maxRSS,rssBytes:process.memoryUsage().rss};
  if(!fs.existsSync(receiptPath)||read(receiptPath).identity!==analysisIdentity)write(receiptPath,{identity:analysisIdentity,timings:invocation});
  summary.timings={scale:scaleReceipt,analysis:read(receiptPath).timings};
  const compact=JSON.stringify(summary)+'\n';assert.ok(Buffer.byteLength(compact)<=65536,'compact evidence exceeds 64 KiB');
  write(path.join(out,'rb1_cpu_full.json'),{schema:'hp.gfx.rb1-cpu-full/1',measurementLabel:LABEL,summary,invocation,windows,hlod});
  fs.writeFileSync(path.join(ROOT,'docs/gfx/rb1_cpu.json'),compact);
  console.log(JSON.stringify({stage:'finished',cells:costs.length,records:331498,compactBytes:Buffer.byteLength(compact),uniqueWindowPlans:windows.plans,hlodRows:hlod.rows.length,peakRSSKiB:invocation.peakRSSKiB}));
  return summary;
}

if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
  const args=process.argv.slice(2),get=k=>{const i=args.indexOf(k);return i<0?undefined:args[i+1];};
  try{await runCpu({input:get('--input'),out:get('--out'),analysisOnly:args.includes('--analysis-only')});}
  catch(e){console.error(e.stack);process.exitCode=1;}
}
