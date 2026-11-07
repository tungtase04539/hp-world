#!/usr/bin/env node
/** XB8a CPU-box evidence. One Chromium, context and active page across reloads.
 * Usage: node tools/qa/gfx/xb8a_shots.mjs --base /work/base-pre
 * --only <boot names> / --views <ids> are diagnostic subsets, never a full PASS.
 * All visual/performance judgement on physical GPUs belongs to XB8H.
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {decodePng,pixelStats} from './png.mjs';
import {BUDGET} from '../../../js/gfx/budget.js';
import {PROFILES,expectedCaptures,coverage,pixelDelta as delta,assessParity,programDiff,verdict} from './xb8a_gates.mjs';
const argv=process.argv.slice(2),arg=(k,d)=>{const i=argv.indexOf('--'+k);return i<0?d:argv[i+1];};
if(argv.includes('--help')){console.log('node tools/qa/gfx/xb8a_shots.mjs --base /work/base-pre [--out /work/evidence/xb8a/visual] [--only base_T1,base2_T1,off_T1,on_T1] [--views id,...] [--resume] [--frames 3] [--max-s 2100] [--summarize]\nChunks keep one Chromium/context/page; resume preserves individual captures. Summarize merges all chunks. Exit 0 can be PARTIAL; inspect gateVerdicts/missingViews.');process.exit(0);}
const root=path.resolve(arg('root',process.cwd())),base=path.resolve(arg('base','/work/base-pre')),out=path.resolve(arg('out','/work/evidence/xb8a/visual'));
const seed=Number(arg('seed','314159')),width=Number(arg('w','480')),height=Number(arg('h','270')),readyMs=Number(arg('ready-s','600'))*1000,settleMs=Number(arg('settle-s','90'))*1000,frames=Number(arg('frames','3'));
const chunkStarted=Date.now(),deadline=chunkStarted+Math.min(2250,Number(arg('max-s','2100')))*1000,expired=()=>Date.now()>=deadline-15000;
const selected=arg('only')?.split(','),selectedViews=arg('views')?.split(','),driveMs=60000;
if(!Number.isSafeInteger(seed)||!Number.isInteger(width)||!Number.isInteger(height)||width<64||height<64||width>960||height>540)throw Error('Invalid seed/viewport (PC <=960x540)');
if(!fs.existsSync(path.join(root,'js/horizon_city.js')))throw Error('Missing candidate tree '+root);
if(!Number.isInteger(frames)||frames<2||frames>8)throw Error('--frames must be 2..8');
const preFile=path.join(base,'js/horizon_city.js'),preSource=fs.existsSync(preFile)?fs.readFileSync(preFile,'utf8'):null;
const baseline={path:base,available:!!preSource,preXB8a:!!preSource&&!/horizonLook|horizon-buildings-gfx2/.test(preSource),horizonSha256:preSource?createHash('sha256').update(preSource).digest('hex'):null,
 archive:arg('base-archive','/work/attach/XB8aFUFU-basetar/base.tar')};
baseline.archiveSha256=fs.existsSync(baseline.archive)?createHash('sha256').update(fs.readFileSync(baseline.archive)).digest('hex'):null;
const standard=JSON.parse(fs.readFileSync(path.join(root,'tools/qa/views_std.json'))),golden=JSON.parse(fs.readFileSync(path.join(root,'tools/qa/gfx/golden_scenes.json')));
const c8=golden.scenes.find(x=>x.id==='C8').cameras.high;
const matrix=[{id:'C8',kind:'golden',...c8},{id:'edge1300',kind:'eye',eye:[1300,60,0],yaw:-Math.PI/2,pitch:.1},
 ...[1598,1620,1680].flatMap(r=>[-1,1].map(s=>({id:`r${r}_${s<0?'inside':'outside'}`,kind:'eye',eye:[r+s*2,24,0],yaw:s<0?-Math.PI/2:Math.PI/2,pitch:.12}))),
 {id:'cityx4km',kind:'eye',eye:[3900,55,0],yaw:-Math.PI/2,pitch:.1},
 // Street eye at this XZ is inside an existing wall. Keep the requested XZ/yaw
 // and raise the eye to 60 m so the far tower and its windows can be reviewed.
 {id:'night_tower',kind:'eye',eye:[1500,60,300],yaw:-1.5708,pitch:.05}];
const conditions=[{id:'day',hour:12,weather:'clear'},{id:'night',hour:21,weather:'clear'},{id:'fog',hour:12,weather:'fog'}];
const fullPlan=[...['T0','T1','T2M','T2','T3'].map(profile=>({name:`on_${profile}`,tree:root,profile,on:true})),
 ...['T1','T3'].flatMap(p=>[['base',base],['base2',base]].map(([n,tree])=>({name:`${n}_${p}`,tree,profile:p,on:false,identity:true}))),
 ...['T0','T1','T2M','T2','T3'].map(profile=>({name:`off_${profile}`,tree:root,profile,on:false,identity:['T1','T3'].includes(profile)})),
 ];
const plan=selected?selected.map(name=>fullPlan.find(p=>p.name===name)).filter(Boolean):fullPlan;
const expected=expectedCaptures(standard,matrix);
if(!plan.length||selected?.some(n=>!plan.some(p=>p.name===n)))throw Error('Unknown/empty --only');
fs.mkdirSync(out,{recursive:true});const sha=b=>createHash('sha256').update(b).digest('hex'),sleep=ms=>new Promise(r=>setTimeout(r,ms));
const toolSha256=sha(Buffer.concat([fs.readFileSync(new URL(import.meta.url)),fs.readFileSync(new URL('./xb8a_gates.mjs',import.meta.url))]));
const sourceHashes=Object.fromEntries(['js/main.js','js/horizon_city.js','js/horizon_worker.js','js/gfx/lod/horizon_look.js','js/gfx/lod/horizon_data.js','content/horizon/manifest.json','content/cityx/manifest.json'].map(file=>[file,sha(fs.readFileSync(path.join(root,file)))]));
const old=(argv.includes('--resume')||argv.includes('--summarize'))&&fs.existsSync(path.join(out,'summary.json'))?JSON.parse(fs.readFileSync(path.join(out,'summary.json'))):null;
if(old&&(old.toolSha256!==toolSha256||old.seed!==seed||old.frames!==frames||old.viewport.join()!==[width,height].join()||old.baseline.horizonSha256!==baseline.horizonSha256))throw Error('Refusing to mix evidence from a different tool/seed/viewport/frame count/baseline');
if(old&&JSON.stringify(old.sourceHashes)!==JSON.stringify(sourceHashes))throw Error('Refusing to mix different candidate sources');
const run={schema:'hp.qa.xb8a/2',startedAt:old?.startedAt??new Date().toISOString(),toolSha256,root,base,baseline,seed,frames,viewport:[width,height],plan:fullPlan.map(p=>p.name),boots:old?.boots??[],chunks:old?.chunks??[],comparisons:[],gates:{},pass:false,
 protocol:{browserSessions:old?.protocol.browserSessions??0,activePages:1,serviceWorkers:'block',assets:'local; absent full URLs use the supplied corresponding lite URL, with aliases recorded',time:'fixed Date; frozen render epoch; controlled monotonic LOD selection ticks; native IO deadlines',actors:'perfstatic; traffic off; hide player/NPCs for snapshots',wind:'weather force + fixed Date + deterministic draw epoch',pixels:'decoded RGBA vs pre-XB8a; independent base/base noise floor per view; strict camera/projection equality',settle:`queues + pending worker/fetch/image diagnostics, then ${frames} frames with identical animation time`,programJournal:'one separate 60-second window per captured boot; never reused from another boot',ownership:'GPU raster of live HLOD/terrain discard hooks against GPU reference; world geometry coverage is a separate open gate',realGpu:'geometry/composition only; XB8H owns real-GPU colour/timing'}};
const chunk=argv.includes('--summarize')?null:{id:run.chunks.length+1,startedAt:new Date().toISOString(),selected:plan.map(p=>p.name),browserSessions:0,maxS:(deadline-chunkStarted)/1000};
run.sourceHashes=sourceHashes;
if(chunk)run.chunks.push(chunk);
const save=()=>fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify(run,null,1)+'\n');save();
const readPrograms=(boot,snapshot)=>{const value=boot?.programSnapshots?.[snapshot];return typeof value==='string'?JSON.parse(gunzipSync(fs.readFileSync(path.join(out,value)))):value??[];};
let tree=root,current=null,browser,context,page,server;
const watchdog=argv.includes('--summarize')?null:setTimeout(()=>{run.stopReason='Chunk wall-clock bound reached; resume remaining captures';save();void browser?.close().catch(()=>{});},Math.max(1,deadline-Date.now()));
const mime={'.js':'text/javascript','.mjs':'text/javascript','.html':'text/html','.json':'application/json','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.webp':'image/webp','.glb':'model/gltf-binary','.wasm':'application/wasm','.woff2':'font/woff2','.ogg':'audio/ogg','.mp3':'audio/mpeg','.wav':'audio/wav','.gz':'application/gzip'};
function serverHandler(req,res){
 let rel;try{rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname);}catch{res.writeHead(400).end();return;}
 if(rel.split('/').includes('..')||rel.includes('\0')){res.writeHead(403).end();return;}
 let file=path.join(tree,rel==='/'?'index.html':rel.slice(1));
 // The attached render tree deliberately contains only these two content
 // datasets. Other game content is shared at dispatch, like the lite assets;
 // never substitute any missing render source or HLOD/CITYX dataset.
 if(tree===base&&!fs.existsSync(file)&&/^\/content\//.test(rel)&&!/^\/content\/(?:horizon|cityx)\//.test(rel)) {
  const shared=path.join(root,rel.slice(1));
  if(fs.existsSync(shared)&&fs.statSync(shared).isFile()){
   file=shared;current.sharedContent??=[];
   if(!current.sharedContent.some(x=>x.path===rel))current.sharedContent.push({path:rel,sha256:sha(fs.readFileSync(shared)),reason:'Non-render content omitted from supplied pre-XB8a render tree; shared at dispatch'});
  }
 }
 if(/^\/assets(?:_lite)?\//.test(rel)){
  const local=path.join(root,rel.slice(1)),lite=path.join(root,rel.replace(/^\/assets\//,'/assets_lite/').slice(1));
  if(fs.existsSync(local))file=local;else if(fs.existsSync(lite)){file=lite;if(current&&!current.aliases.some(x=>x.url===rel))current.aliases.push({url:rel,file:path.relative(root,lite)});}
 }
 if(!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404).end();return;}
 res.writeHead(200,{'Content-Type':mime[path.extname(file)]??'application/octet-stream','Cache-Control':'no-store'});
 // Keep Three UUID/renderer allocation RNG separate from world authoring RNG.
 // Identical QA transformation on base and candidate; no source on disk changes.
 if(rel==='/lib/three.core.js'||rel==='/lib/three.module.js'){
  let source=fs.readFileSync(file,'utf8').replaceAll('Math.random()','globalThis.__xb8aEngineRandom()');
  // A zero delta would suppress HLOD selection and CITYX handoff progress.
  if(rel.endsWith('three.core.js'))source+='\nClock.prototype.getDelta=()=>1/30;Timer.prototype.getDelta=()=>1/30;\n';
  res.end(source);return;
 }
 if(rel.startsWith('/js/')&&rel.endsWith('.js')) {
  let source=fs.readFileSync(file,'utf8');
  if(rel==='/js/main.js')source+='\nwindow.__xb8aCulling=()=>{updateNearCull();const a=window.__hp._aerialArea;const x=a?a.cx:pState.pos.x,z=a?a.cz:pState.pos.z;world.updateFarHide(x,z);autoRegisterInstances(scene);updateInstanceCull(x,z);};\n';
  // Per-module streams prevent extra gfx warm-up UUIDs/async actor callbacks
  // from changing procedurally authored world textures in another module.
  res.end(source.replaceAll('Math.random()',`globalThis.__xb8aRandom(${JSON.stringify(rel)})`));return;
 }
 fs.createReadStream(file).pipe(res);
}
function init({seed}){
 if(location.protocol==='about:')return;
 try{localStorage.clear();sessionStorage.clear();}catch{}
 let world=seed,engine=seed;Math.random=()=>((world=(Math.imul(world,1664525)+1013904223)>>>0)/4294967296);globalThis.__xb8aEngineRandom=()=>((engine=(Math.imul(engine,1664525)+1013904223)>>>0)/4294967296);
 const streams=new Map();globalThis.__xb8aRandom=name=>{let s=streams.get(name);if(s===undefined){s=seed;for(const c of name)s=Math.imul(s^c.charCodeAt(0),16777619)>>>0;}s=(Math.imul(s,1664525)+1013904223)>>>0;streams.set(name,s);return s/4294967296;};
 const nativeNow=performance.now.bind(performance);
 globalThis.__xb8aNativeNow=nativeNow;
 globalThis.__xb8aWithNow=(now,fn)=>{Object.defineProperty(performance,'now',{configurable:true,value:()=>now});try{return fn();}finally{Object.defineProperty(performance,'now',{configurable:true,value:nativeNow});}};
 const io=globalThis.__xb8aIO={fetches:0,workers:[],pending(){return {fetches:this.fetches,workers:this.workers.filter(w=>w.pending.size).map(w=>({url:w.url,pending:[...w.pending]}))};}};
 const fetchNative=fetch.bind(window);
 window.fetch=async(...a)=>{io.fetches++;try{const response=await fetchNative(...a);for(const method of ['json','text','arrayBuffer','blob']){const read=response[method].bind(response);response[method]=async(...args)=>{io.fetches++;try{return await read(...args);}finally{io.fetches--;}};}return response;}finally{io.fetches--;}};
 const NativeWorker=Worker;
 const messageKey=m=>String(m.id??(m.cell!=null?`cell:${m.cell}:${m.version}`:m.kind??(m.pong||m.ping?'ping':'unknown')));
 window.Worker=class extends NativeWorker {
  constructor(url,options){super(url,options);const row={url:String(url),pending:new Set()};this.__xb8aRow=row;io.workers.push(row);
   this.addEventListener('message',({data:m})=>{if(m.progress!=null)return;row.pending.delete(messageKey(m));});
   this.addEventListener('error',()=>row.pending.clear());}
  postMessage(m,...args){const key=messageKey(m);if(m.cancel)this.__xb8aRow.pending.delete(key);else if(m.type!=='init')this.__xb8aRow.pending.add(key);return super.postMessage(m,...args);}
  terminate(){this.__xb8aRow.pending.clear();return super.terminate();}
 };
 const NativeDate=Date;globalThis.Date=class extends NativeDate{constructor(...a){super(...(a.length?a:[NativeDate.UTC(2026,10,7,3)]));}static now(){return NativeDate.UTC(2026,10,7,3);}};
 const raf=requestAnimationFrame.bind(window),caf=cancelAnimationFrame.bind(window),pending=new Map();let seq=0,paused=false;
 window.requestAnimationFrame=fn=>{const id=++seq,item={fn,native:null};pending.set(id,item);if(!paused)item.native=raf(t=>{if(!paused){pending.delete(id);fn(t);}});return id;};
 window.cancelAnimationFrame=id=>{const item=pending.get(id);if(item?.native)caf(item.native);pending.delete(id);};
 window.__xb8aFrames={pause(){paused=true;for(const item of pending.values())if(item.native)caf(item.native);},resume(){if(!paused)return;paused=false;for(const[id,item]of pending)item.native=raf(t=>{if(!paused){pending.delete(id);item.fn(t);}});}};
}
async function installQA(){await page.evaluate(async()=>{
 const h=__hp,T=h.THREE;h.pinQuality(true);h.camOcclusion(false);h.traffic.setEnabled(false);h.dayNight.frozen=true;
 const assets=await import('/js/assets.js'),{LM}=await import('/js/mapdata.js'),{updateHorizon}=await import('/js/horizon.js'),{groundHeightNoDeck}=await import('/js/terrain.js'),{tagRoots,subsystemOf,beginSplit}=await import('/js/gfx/subsys.js'),{geometryBytes,textureBytes}=await import('/js/gfx/stats.js'),{WEATHER_SURFACE_U}=await import('/js/weather.js'),{listWarm}=await import('/js/gfx/warmup.js');
 function hide(){tagRoots(h.scene,h);h.player.group.visible=false;if(h.player.blob)h.player.blob.visible=false;for(const v of h.vehicles)v.mesh.visible=false;h.scene.traverse(o=>{if(o.userData?.labelEntry||['actors','traffic','npc'].includes(subsystemOf(o))||o.name==='npc4_local'||/^props_people(?:_|$)/.test(o.name))o.visible=false;});for(const a of h.npc4?.actors??[]){const n=a.namedRef;for(const o of [n?.rig?.group,n?.sprite,n?.board])if(o)o.visible=false;}}
 const cam=()=>h._aerialCam||h.camera;
 function place(v,c){__xb8aFrames.pause();h.aerialOff();h.camera.fov=v.fov??62;h.camera.aspect=innerWidth/innerHeight;h.camera.updateProjectionMatrix();h.setTime(c.hour/24);h.weather.force(c.weather,true);
  if(v.kind==='aerial'){h.teleport(v.x,v.z);h.aerial(v.x,v.z,v.half??340,v.alt??1200);}
  else if(v.kind==='pano')h.teleport(v.X,v.Z,-v.h*Math.PI/180,v.pitch??.02,.1);
  else if(v.kind==='golden'){
   const lm=LM[v.lm];if(!lm)throw Error('Missing C8 landmark '+v.lm);
   const x=lm[0]+v.dx,z=lm[1]+v.dz;h.teleport(x,z,v.yaw,v.pitch,.1);h.camera.position.set(x,groundHeightNoDeck(x,z)+v.eyeAboveGround,z);h.camera.rotation.set(0,0,0);h.camera.lookAt(x-Math.sin(v.yaw)*100,h.camera.position.y-Math.sin(v.pitch)*100,z-Math.cos(v.yaw)*100);h.camera.fov=v.fov;h.camera.updateProjectionMatrix();h._aerialCam=h.camera;
  }else if(v.kind==='eye'){
   h.teleport(v.eye[0],v.eye[2],v.yaw,v.pitch,.1);h.camera.position.fromArray(v.eye);h.camera.lookAt(v.eye[0]-Math.sin(v.yaw)*100,v.eye[1]-Math.sin(v.pitch??0)*100,v.eye[2]-Math.cos(v.yaw)*100);h._aerialCam=h.camera;
  }else h.teleport(v.x,v.z,v.yaw??0,v.pitch??.1,v.dist??8);
  const camera=cam();camera.updateMatrixWorld(true);h.dayNight.update(0,h.pState.pos,camera);hide();return {player:h.pState.pos.toArray(),camera:camera.matrixWorld.toArray(),projection:camera.projectionMatrix.toArray(),position:camera.position.toArray(),quaternion:camera.quaternion.toArray(),near:camera.near,far:camera.far};
 }
 function restore(p){const c=cam();h.pState.pos.fromArray(p.player);h.pState.vy=0;c.position.fromArray(p.position);c.quaternion.fromArray(p.quaternion);c.near=p.near;c.far=p.far;c.projectionMatrix.fromArray(p.projection);c.projectionMatrixInverse.copy(c.projectionMatrix).invert();c.updateMatrixWorld(true);return c;}
 let selectionTick=1000000000;
 function queues(){const s=h.world.shopSignAtlas?.stats;let images=0;h.scene.traverse(o=>{for(const m of [o.material].flat().filter(Boolean))for(const t of Object.values(m))if(t?.isTexture&&t.image?.complete===false)images++;});return {assets:assets.assetsBusy(),images,io:__xb8aIO.pending(),landmarks:h.world.lmProc?.pending??0,hlod:h.horizonCity.stats(),cityx:h.cityx?.stats()??null,sign:s?{pending:s.pending,required:s.required,resident:s.resident}:null};}
 const quiet=q=>!q.assets&&!q.images&&!q.landmarks&&!q.io.fetches&&!q.io.workers.length&&q.hlod.state==='ready'&&q.hlod.pending===0&&(!q.cityx||!q.cityx.pending&&q.cityx.handoff.transitioning===0&&q.cityx.retiring===0)&&(!q.sign||q.sign.pending===0&&q.sign.required<=q.sign.resident);
 async function settle(p,limit){__xb8aFrames.pause();const start=__xb8aNativeNow();let stable=0,last='',q,pumps=0;
  while(__xb8aNativeNow()-start<limit){
   __xb8aWithNow(selectionTick+=500,()=>{const c=restore(p);__xb8aCulling();assets.updateAssets(.5,h.pState.pos);assets.pumpAssetUploads(0);h.horizonCity.update(c,h.dayNight.night,.5);h.cityx?.update(h.pState.pos,c,h.dayNight.night,.5,[]);h.world.shopSignAtlas?.update(h.renderer,c);});
   q=queues();pumps++;const signature=JSON.stringify([q.assets,q.images,q.io,q.landmarks,q.hlod.pending,q.hlod.groups,q.hlod.resident,q.cityx?.pending,q.cityx?.keys,q.cityx?.handoff,q.sign]);
   stable=quiet(q)&&signature===last?stable+1:0;last=signature;
   if(pumps>=12&&stable>=4)break;
   await new Promise(r=>setTimeout(r,25));
  }return {pass:pumps>=12&&stable>=4,wallMs:__xb8aNativeNow()-start,pumps,queues:q};
 }
 function programs(){tagRoots(h.scene,h);const owners=new Map();
  function add(m,subsystem,object,warmId){for(const p of h.renderer.properties.get(m).programs?.values()??[]){if(!owners.has(p))owners.set(p,new Map());const key=m.customProgramCacheKey(),label=subsystem+'\0'+key+'\0'+(warmId??''),rows=owners.get(p);if(!rows.has(label))rows.set(label,{key,subsystem,warmId,count:0,objects:[]});const row=rows.get(label);row.count++;if(row.objects.length<3&&!row.objects.includes(object))row.objects.push(object);}}
  h.scene.traverse(o=>{for(const m of [o.material].flat().filter(Boolean))add(m,subsystemOf(o),o.name);});
  for(const w of listWarm())if(w.material)add(w.material,'warm',w.material.name,w.id);
  return h.renderer.info.programs.map(p=>({id:p.id,name:p.name,cacheKey:p.cacheKey,owners:[...(owners.get(p)?.values()??[])]}));}
 function draw(p,n){return __xb8aWithNow(2000000000,()=>{const c=restore(p),r=h.renderer,oldAuto=r.info.autoReset;
  try{hide();h.weather.update();h.weather.visuals(c);h.dayNight.update(0,h.pState.pos,c);h.dayNight.bakeEnv();h.world.shopSignAtlas?.update(h.renderer,c);h.world.updateDynMatrices();WEATHER_SURFACE_U.time.value=0;updateHorizon(c,h.scene,groundHeightNoDeck,null,h.horizonCity.ready,h.dayNight.clearAirFogDensity);tagRoots(h.scene,h);
   if(h.bloomPass){h.bloomPass.enabled=h.dayNight.night>.04;h.bloomPass.strength=h.dayNight.night*.6;h.bloomPass.threshold=1.06/r.toneMappingExposure;}
   p={...p,near:c.near,far:c.far,projection:c.projectionMatrix.toArray()};
   let split; r.info.autoReset=false;r.info.reset();r.shadowMap.needsUpdate=true;
   try{const framePixels=[];for(let i=0;i<n;i++){restore(p);r.info.reset();r.shadowMap.needsUpdate=true;if(i===n-1)split=beginSplit(h.scene,r);if(h.post.composer){h.post.scenePass.camera=c;h.post.composer.render(0);}else r.render(h.scene,c);framePixels.push(r.domElement.toDataURL('image/png'));}const png=framePixels.at(-1),parts=split.finish(),geometry=new Set(),textures=new Set();let geoBytes=0,texBytes=0;
    h.scene.traverse(o=>{if(o.geometry&&!geometry.has(o.geometry)){geometry.add(o.geometry);geoBytes+=geometryBytes(o.geometry);}for(const m of [o.material].flat().filter(Boolean))for(const v of Object.values(m))if(v?.isTexture&&!textures.has(v)){textures.add(v);texBytes+=textureBytes(v);}});
    const holder=h.scene.getObjectByName('horizon_hlod'),groups=holder?.children.map(o=>({name:o.name,vertices:o.geometry.attributes.position.count,triangles:o.geometry.attributes.position.count/3,ring:o.userData.horizonRing,sector:o.userData.horizonSector}))??[];
    const after=queues();return {png,framePixels,pose:{camera:c.matrixWorld.toArray(),projection:c.projectionMatrix.toArray()},hlod:h.horizonCity.stats(),cityx:h.cityx?.stats()??null,groups,counts:{calls:r.info.render.calls,triangles:r.info.render.triangles,parts},allocation:{geometryBytes:geoBytes,textureBytes:texBytes,memory:r.info.memory,programs:programs()},weather:h.weather.rendered,hours:h.dayNight.hours,queuesAfter:after,queuesReadyAfter:quiet(after)};
   }catch(e){split?.finish();throw e;}
  }finally{r.info.autoReset=oldAuto;}
 });
 }
 window.__xb8aQA={place,restore,settle,draw,queues,programs,hide};
});}
async function ownership(){return page.evaluate(async()=>{
 const h=__hp,T=h.THREE,r=h.renderer,holder=h.scene.getObjectByName('horizon_hlod'),b=holder?.children[0]?.material,terrain=h.scene.getObjectByName('horizon_ground')?.material;
 if(!b||!terrain)return {pass:false,reason:'Missing published HLOD/terrain material'};
 const stub=()=>({uniforms:{},vertexShader:'#include <common>\nvoid main(){ vec3 transformed=position; vec3 objectNormal=normal;\n#include <worldpos_vertex>\ngl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'#include <common>\nvoid main(){vec4 diffuseColor=vec4(1.);\n#include <alphatest_fragment>\ngl_FragColor=vec4(1.);}' });
 const target=new T.WebGLRenderTarget(96,16),camera=new T.OrthographicCamera(-1,1,1,-1,.1,10);camera.position.z=2;
 const rows=[],oldTarget=r.getRenderTarget(),oldClear=r.getClearColor(new T.Color()),oldAlpha=r.getClearAlpha();
 try{for(const [kind,source]of [['building',b],['terrain',terrain]]){
  const patched=stub();source.onBeforeCompile(patched);const range=kind==='terrain'?[1598,1680]:[1598,1620];
  for(const radius of [1596,1600,1618,1622,1678,1682])for(const fraction of [0,.25,.5,1]){
   const s={uniforms:{...patched.uniforms},vertexShader:patched.vertexShader,fragmentShader:patched.fragmentShader};
   // Raster the exact live owner discard hook on a fixed world-XZ sample.
   s.vertexShader=s.vertexShader.replaceAll('#include <worldpos_vertex>','').replace(/vHorizonXZ=\(modelMatrix\*vec4\(transformed,1\.\)\)\.xz;/,`vHorizonXZ=vec2(${radius}.,0.);`).replace('vHorizonCore=aHorizonCore;','vHorizonCore=0.;').replace('vHlodWorld=(modelMatrix*vec4(transformed,1.)).xyz;',`vHlodWorld=vec3(${radius}.,10.,0.);`);
   s.fragmentShader=s.fragmentShader.replaceAll('#include <alphatest_fragment>','');
   const mask=s.uniforms.uCityxMask?.value;
   const data=mask?.image?.data?.slice();if(data){for(let i=0;i<mask.image.data.length;i+=4)mask.image.data[i]=Math.round(fraction*255);mask.needsUpdate=true;}
   const material=new T.ShaderMaterial({uniforms:s.uniforms,vertexShader:s.vertexShader,fragmentShader:s.fragmentShader,depthTest:false,depthWrite:false});const geometry=new T.PlaneGeometry(2,2);geometry.setAttribute('aHorizonCore',new T.BufferAttribute(new Float32Array(4),1));const scene=new T.Scene();scene.add(new T.Mesh(geometry,material));const bytes=new Uint8Array(96*16*4);
   r.setRenderTarget(target);r.setClearColor(0,0);r.clear();r.render(scene,camera);r.readRenderTargetPixels(target,0,0,96,16,bytes);
   // Use the same GPU precision for the independent reference. CPU sin()
   // differs even at zero: SwiftShader's noise can equal exactly zero.
   const reference=new T.ShaderMaterial({uniforms:{uFraction:{value:Math.round(fraction*255)/255}},depthTest:false,depthWrite:false,
    vertexShader:'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`uniform float uFraction; void main(){float noise=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);float radial=smoothstep(${range[0]}.,${range[1]}.,${radius}.);if(noise>radial||noise<uFraction)discard;gl_FragColor=vec4(1.);}`});
   scene.children[0].material=reference;const expected=new Uint8Array(bytes.length);r.clear();r.render(scene,camera);r.readRenderTargetPixels(target,0,0,96,16,expected);
   let mismatches=0,hlodPixels=0;for(let i=3;i<bytes.length;i+=4){const actual=bytes[i]>0;hlodPixels+=Number(actual);mismatches+=Number(actual!==(expected[i]>0));}
   if(data){mask.image.data.set(data);mask.needsUpdate=true;}geometry.dispose();material.dispose();reference.dispose();rows.push({kind,radius,fraction,hlodPixels,mismatches});
  }
 }
 }finally{r.setRenderTarget(oldTarget);r.setClearColor(oldClear,oldAlpha);target.dispose();}
 return {pass:rows.every(x=>x.mismatches===0),worldCoverageReason:'Live surface coverage is not established by discard raster alone; inspect handoff views and run XB8H masks.',method:'Raster live discard versus independent GPU reference at six radii and four mask fractions. Does not establish independent world geometry coverage.',worldCoverageProven:false,rows};
});}
async function capture(boot,v,c,{phone=false,identity=false}={}){
 const id=(phone?'phone-':'')+c.id+'-'+v.id;
 if(boot.shots.some(s=>s.id===id))return;
 if(expired())throw Error('QA chunk deadline reached before '+id);
 boot.phase=id;save();
 const pose=await page.evaluate(({v,c})=>__xb8aQA.place(v,c),{v,c});
 const settled=await page.evaluate(({pose,limit})=>__xb8aQA.settle(pose,limit),{pose,limit:Math.max(1000,Math.min(settleMs,deadline-Date.now()-30000))});
 const row=await page.evaluate(({pose,frames})=>__xb8aQA.draw(pose,frames),{pose,frames}),bytes=Buffer.from(row.png.split(',')[1],'base64'),pixels=decodePng(bytes);delete row.png;
 row.frozenFrames={count:row.framePixels.length,sha256:row.framePixels.map(p=>sha(decodePng(Buffer.from(p.split(',')[1],'base64')).data))};delete row.framePixels;
 row.frozenFrames.identical=new Set(row.frozenFrames.sha256).size===1;
 settled.pass=settled.pass&&row.frozenFrames.identical&&row.queuesReadyAfter;
 const programs=row.allocation.programs,snapshot=sha(JSON.stringify(programs));boot.programSnapshots??={};
 if(!boot.programSnapshots[snapshot]){const file=path.join(boot.name,'programs-'+snapshot+'.json.gz');fs.writeFileSync(path.join(out,file),gzipSync(JSON.stringify(programs)));boot.programSnapshots[snapshot]=file;}
 delete row.allocation.programs;row.allocation.programSnapshot=snapshot;
 const file=path.join(boot.name,id+'.png');fs.writeFileSync(path.join(out,file),bytes);
 const result={profile:boot.profile,id,view:v.id,requestedView:v,condition:c.id,phone,file,sha256:sha(pixels.data),width:pixels.width,height:pixels.height,pixelStats:pixelStats(pixels),settled,chunk:chunk.id,annotation:'geometry/composition only',...row};
 if(identity){result.raw=path.join(boot.name,id+'.rgba.gz');fs.writeFileSync(path.join(out,result.raw),gzipSync(pixels.data));}
 boot.shots.push(result);save();console.log(`${boot.name} ${id} settled=${settled.pass} groups=${row.hlod.groups} pending=${row.hlod.pending}`);return result;
}
async function towerCrop(boot,shot) {
 if(!shot)return;
 const result=await page.evaluate(async({b64,pose})=>{
  const image=new Image();image.src='data:image/png;base64,'+b64;await image.decode();
  const h=__hp,T=h.THREE,c=__xb8aQA.restore(pose),w=image.width,H=image.height;
  const holder=h.scene.getObjectByName('horizon_hlod'),candidates=[];
  for(const object of holder?.children??[]){const a=object.geometry.attributes.position;
   for(let i=0;i<a.count;i++){const world=new T.Vector3().fromBufferAttribute(a,i).applyMatrix4(object.matrixWorld),p=world.clone().project(c);
    if(world.y>=80&&Math.abs(p.x)<.97&&Math.abs(p.y)<.97&&p.z>-1&&p.z<1)candidates.push({object,world,p});}}
  candidates.sort((a,b)=>b.world.y-a.world.y||Math.abs(a.p.x)-Math.abs(b.p.x));
  candidates.sort((a,b)=>Math.hypot(a.world.x-1500,a.world.z-300)-Math.hypot(b.world.x-1500,b.world.z-300)||b.world.y-a.world.y);
  const target=candidates[0];if(!target)return {pass:false,reason:'No tall HLOD tower projects inside the phone frame'};
  const a=target.object.geometry.attributes.position,centre=target.world,pts=[];
  for(let i=0;i<a.count;i++){const v=new T.Vector3().fromBufferAttribute(a,i).applyMatrix4(target.object.matrixWorld);if(Math.hypot(v.x-centre.x,v.z-centre.z)<=75)pts.push(v);}
  const maxY=Math.max(...pts.map(v=>v.y));
  const screen=pts.map(v=>v.project(c)).filter(v=>v.z>=-1&&v.z<=1);
  if(!screen.length||maxY<80)return {pass:false,reason:'No tall tower geometry',maxY,hit:centre.toArray()};
  const x=Math.max(0,Math.floor(Math.min(...screen.map(p=>(p.x*.5+.5)*w)))-2),y=Math.max(0,Math.floor(Math.min(...screen.map(p=>(.5-p.y*.5)*H)))-2);
  const x1=Math.min(w,Math.ceil(Math.max(...screen.map(p=>(p.x*.5+.5)*w)))+2),y1=Math.min(H,Math.ceil(Math.max(...screen.map(p=>(.5-p.y*.5)*H)))+2);
  const rect=[x,y,x1-x,y1-y];if(rect[2]<4||rect[3]<8)return {pass:false,reason:'Projected tower ROI too small',rect};
 const before=holder.visible;holder.visible=false;
  let background;try{background=__xb8aQA.draw(pose,2).png;}finally{holder.visible=before;}
  const bg=new Image();bg.src=background;await bg.decode();
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=H;const g=canvas.getContext('2d',{willReadFrequently:true});g.drawImage(image,0,0);const A=g.getImageData(x,y,rect[2],rect[3]).data;
  g.clearRect(0,0,w,H);g.drawImage(bg,0,0);const B=g.getImageData(x,y,rect[2],rect[3]).data;
  let changed=0;const colors=new Set();for(let i=0;i<A.length;i+=4){if(A[i]!==B[i]||A[i+1]!==B[i+1]||A[i+2]!==B[i+2])changed++;colors.add(A[i]*65536+A[i+1]*256+A[i+2]);}
  canvas.width=rect[2]*2;canvas.height=rect[3]*2;g.imageSmoothingEnabled=false;g.drawImage(image,x,y,rect[2],rect[3],0,0,canvas.width,canvas.height);
  return {pass:changed>32&&colors.size>1,rect,scale:2,pixels:rect[2]*rect[3],coveredPixels:changed,coverage:changed/(rect[2]*rect[3]),colors:colors.size,maxY,
   targetXZ:[1500,300],targetDistance:Math.hypot(centre.x-1500,centre.z-300),hit:{object:target.object.name,point:centre.toArray()},method:'HLOD roof nearest requested XZ inside frame identifies tower; projected 75m neighbourhood ROI; HLOD-hidden ablation proves non-background pixel coverage',annotation:'geometry/composition only',png:canvas.toDataURL('image/png')};
 },{b64:fs.readFileSync(path.join(out,shot.file)).toString('base64'),pose:boot.phonePose});
 if(result.png){result.file=path.join(boot.name,'phone-night-tower-2x.png');fs.writeFileSync(path.join(out,result.file),Buffer.from(result.png.split(',')[1],'base64'));delete result.png;}
 shot.towerCrop=result;save();
}
function compare(){
 const reviewFile=arg('review');if(reviewFile&&fs.existsSync(reviewFile)){const review=JSON.parse(fs.readFileSync(reviewFile));for(const b of run.boots.filter(b=>b.on)){const pairs=b.shots.filter(s=>s.view==='night_tower'&&s.condition==='night');const r=review[b.profile];b.nightReview={...r,pass:!!r?.pass&&pairs.length===2&&pairs.every(s=>r.sha256?.includes(s.sha256))};}}
 run.comparisons=[];
 for(const profile of ['T1','T3']){const a=run.boots.find(b=>b.name==='base_'+profile),aa=run.boots.find(b=>b.name==='base2_'+profile),b=run.boots.find(b=>b.name==='off_'+profile);
  for(const v of standard){const id='day-'+v.id,find=s=>s?.shots.find(r=>r.id===id),A=find(a),AA=find(aa),B=find(b);if(!A||!AA||!B){run.comparisons.push({profile,view:v.id,pass:false,reason:'Missing capture/control'});continue;}
   const load=s=>decodePng(path.join(out,s.file)),floor=delta(load(A),load(AA)),ab=delta(load(A),load(B));const settled=[A,AA,B].every(s=>s.settled.pass),poseEqual=JSON.stringify(A.pose)===JSON.stringify(AA.pose)&&JSON.stringify(A.pose)===JSON.stringify(B.pose);
   run.comparisons.push({profile,view:v.id,control:floor,comparison:ab,...assessParity(floor,ab,{preBaseline:baseline.preXB8a,settled,poseEqual}),settled,poseEqual});
  }
 }
 const triang=[];for(const p of ['T0','T1','T2M','T2','T3']){const on=run.boots.find(b=>b.name==='on_'+p),off=run.boots.find(b=>b.name==='off_'+p);for(const s of on?.shots??[]){if(s.phone)continue;const r=off?.shots.find(x=>x.id===s.id),a=s.groups.reduce((a,b)=>a+b.triangles,0),b=r?.groups.reduce((a,b)=>a+b.triangles,0)??null;triang.push({profile:p,id:s.id,on:a,off:b,terrainOn:s.hlod.terrainTriangles,terrainOff:r?.hlod.terrainTriangles??null,pass:!!r&&a===b&&s.hlod.geometryBytes===r.hlod.geometryBytes&&s.hlod.terrainTriangles===r.hlod.terrainTriangles});}}
 run.triangleComparison=triang;
 const allocation=[];
 for(const profile of PROFILES) {
  const on=run.boots.find(b=>b.name==='on_'+profile),off=run.boots.find(b=>b.name==='off_'+profile);
  const latest=b=>readPrograms(b,b?.shots.findLast(s=>!s.phone)?.allocation.programSnapshot);
  const A=latest(on),B=latest(off);
  allocation.push({profile,...programDiff(A,B,BUDGET[profile].programsOverBase),scope:'HLOD-owned renderer keys only; all extra keys retained for diagnosis'});
 }
 run.programAllocation=allocation;
 const boots=run.boots,shots=boots.flatMap(b=>b.shots),on=boots.filter(b=>b.on);
 run.coverage=coverage(expected,boots);run.missingViews=run.coverage.missing;
 const complete=run.coverage.missing.length===0;
 const driveBoots=fullPlan.filter(b=>b.on).map(b=>boots.find(x=>x.name===b.name));
 run.programJournal=driveBoots.map(b=>({boot:b?.name??null,durationMs:b?.drive?.durationMs??0,newPrograms:b?.drive?.creationEvents.length??null}));
 run.gates={fullCoverage:complete&&boots.every(b=>b.complete)&&run.coverage.duplicateRecords===0,
  flagOffPixels:run.comparisons.length===48&&run.comparisons.every(r=>r.pass),
  jsErrors:boots.every(b=>!b.pageerrors.length&&!b.consoleErrors.some(s=>!/Failed to load resource/.test(s))),
  resources:boots.every(b=>b.complete&&!b.brokenResources?.length&&!b.failedLastGlb?.length),
  postStartPrograms:driveBoots.every(b=>b?.drive?.durationMs>=driveMs&&b.drive.creationEvents.length===0&&(!b.on||b.drive.warmBefore&&b.drive.warmSince.length===0)),
  groupCaps:shots.length>0&&shots.every(s=>s.hlod.groups<=({T0:8,T1:24,T2M:32,T2:32,T3:32}[s.profile])),
  sourceCaps:shots.length>0&&shots.every(s=>s.hlod.resident+(s.hlod.landmarkTiles??0)<=s.hlod.limit),
  triangles:triang.length===150&&triang.every(r=>r.pass),
  pendingRetry:shots.length>0&&shots.every(s=>s.settled.pass&&s.hlod.pending===0&&s.hlod.errors.length===0&&(!s.cityx||!s.cityx.pending&&!s.cityx.error&&(!s.cityx.errors||s.cityx.errors.length===0))),
  frozenFrames:shots.length>0&&shots.every(s=>s.frozenFrames.identical),
  nonBlank:shots.length>0&&shots.every(s=>s.pixelStats.std>=4&&s.pixelStats.colors>=16),
  ownershipRaster:on.length===5&&on.every(b=>b.ownership?.pass),ownershipWorldPixels:false,
  towerComposition:on.length===5&&on.every(b=>b.shots.some(s=>s.phone&&s.towerCrop?.pass)),
  nightReview:on.length===5&&on.every(b=>b.nightReview?.pass===true),
  programAllocation:allocation.every(r=>r.pass),
  chunkSessions:run.chunks.every(c=>c.browserSessions===1&&(!c.finishedAt||c.wallS<2400))};
 run.gateVerdicts=Object.fromEntries(Object.entries(run.gates).map(([name,pass])=>[name,{verdict:verdict(pass,complete||['postStartPrograms','programAllocation','flagOffPixels'].includes(name)&&name!=='fullCoverage'&&
   (name==='programAllocation'?allocation.every(a=>a.totalOn&&a.totalOff):name==='flagOffPixels'?run.comparisons.every(c=>c.control):driveBoots.every(b=>b?.drive))),pass}]));
 if(!baseline.preXB8a){run.gateVerdicts.flagOffPixels={verdict:'PARTIAL',pass:false,label:'harness noise',reason:'Pre-XB8a baseline unavailable; parity rests on shader pins and flag-off unit tests'};run.gates.flagOffPixels=false;}
 run.gateVerdicts.ownershipWorldPixels={verdict:'PARTIAL',pass:false,reason:'Discard equivalence alone does not prove independent world surface coverage; XB8H'};
 run.gateVerdicts.nightReview={verdict:'PARTIAL',pass:false,reason:'SwiftShader geometry/composition only; real-GPU colour review belongs to XB8H'};
 run.pass=Object.values(run.gates).every(Boolean);run.failedGates=Object.entries(run.gates).filter(([,v])=>!v).map(([k])=>k);

}
if(argv.includes('--summarize')){if(!old)throw Error('Missing summary');compare();run.status=run.pass?'GO':'PARTIAL';run.partialReason=run.pass?null:'Unmet gates: '+run.failedGates.join(', ');save();console.log(JSON.stringify({status:run.status,failedGates:run.failedGates}));process.exit(0);}
try{
 server=http.createServer(serverHandler);await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 const {chromium}=await import(process.env.PW_PATH||'/usr/local/lib/node_modules/playwright-core/index.mjs');
 browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-networking','--disable-component-update','--no-first-run','--disable-sync','--disable-features=Translate,MediaRouter,OptimizationHints','--mute-audio','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});
 run.protocol.browserSessions++;chunk.browserSessions++;save();
 context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,serviceWorkers:'block'});await context.addInitScript(init,{seed});page=await context.newPage();page.setDefaultTimeout(readyMs);
 page.on('pageerror',e=>{current?.pageerrors.push(e.stack??String(e));save();});page.on('console',m=>{if(m.type()==='error'){current?.consoleErrors.push(m.text());save();}});
 page.on('response',r=>{if(r.status()>=400){current?.requests.push({path:new URL(r.url()).pathname,status:r.status()});save();}});
 page.on('requestfailed',r=>{if(r.failure()?.errorText!=='net::ERR_ABORTED')current?.requests.push({path:new URL(r.url()).pathname,error:r.failure()?.errorText});});
 await page.route('**/*',route=>{const u=new URL(route.request().url());return ['data:','blob:','about:'].includes(u.protocol)||u.origin===origin?route.continue():route.abort('blockedbyclient');});
 for(const item of plan){
  if(expired()){run.stopReason='QA deadline reached; remaining captures unproven';save();break;}
  if(argv.includes('--resume')&&run.boots.some(b=>b.name===item.name&&b.complete))continue;
  if(!fs.existsSync(path.join(item.tree,'index.html'))){run.stopReason='Missing source tree '+item.tree;save();continue;}
  const previous=run.boots.find(b=>b.name===item.name);
  const boot={...item,tier:item.profile==='T2M'?2:Number(item.profile.slice(1)),phase:'boot',startedAt:new Date().toISOString(),pageerrors:[],consoleErrors:[],requests:[],aliases:[],shots:[],complete:false,...previous};delete boot.fatal;boot.complete=false;run.boots=run.boots.filter(b=>b.name!==item.name);run.boots.push(boot);current=boot;fs.mkdirSync(path.join(out,boot.name),{recursive:true});save();
  try{
   await page.goto('about:blank');tree=boot.tree;await page.setViewportSize({width,height});
   const qs=new URLSearchParams({qa:'1',qaTier:String(boot.tier),qaProfile:boot.profile,quality:'lite',server:'off',assetsrc:'local',aq:'0',dynres:'off',time:'12:00',timefreeze:'1',perfstatic:'1',traffic:'off',labels:'0',weather:'clear',seed:String(seed),cityx:'1'});if(boot.on)qs.set('gfx2','lod');boot.url='/index.html?'+qs;
   const timeout=Math.max(1000,Math.min(readyMs,deadline-Date.now()));page.setDefaultTimeout(timeout);
   await page.goto(origin+boot.url,{waitUntil:'domcontentloaded',timeout});await page.waitForFunction(()=>window.__hp?.teleport,null,{timeout});await page.waitForFunction(()=>!document.getElementById('startBtn')?.classList.contains('loading'),null,{timeout});
   boot.renderer=await page.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu,profile:__hp.gfx?.profile?.id??null,webgl2:__hp.renderer.capabilities.isWebGL2,timing:__hp.timing}));
   console.log(boot.name+' ready; Start and program journal');
   await page.evaluate(()=>{const list=__hp.renderer.info.programs,push=list.push;window.__xb8aCreates=[];list.push=function(...p){__xb8aCreates.push(...p.map(v=>({id:v.id,cacheKey:v.cacheKey})));return push.apply(this,p);};window.__xb8aWarmBefore=__hp.gfx?.warmup?.snapshot()??null;document.querySelector('#appearanceChoice [data-gender="male"]')?.click();const b=document.getElementById('mpSolo');if(b&&!b.disabled&&getComputedStyle(b).display!=='none')b.click();else document.getElementById('startBtn')?.click();});
   await page.waitForFunction(()=>document.getElementById('titleScreen')?.classList.contains('hidden'),null,{timeout:readyMs});await installQA();
   if(boot.on&&!boot.drive){
   boot.phase='postStart60s';save();const started=Date.now();boot.drive={views:[]};
   for(let i=0;i<8;i++){const v=matrix[i%matrix.length],c=conditions[i%conditions.length];await page.evaluate(({v,c})=>{__xb8aQA.place(v,c);__xb8aFrames.resume();},{v,c});await sleep(7500);boot.drive.views.push({view:v.id,condition:c.id});save();}
   await page.evaluate(()=>__xb8aFrames.pause());Object.assign(boot.drive,{durationMs:Date.now()-started,...await page.evaluate(()=>({creationEvents:__xb8aCreates,warmBefore:__xb8aWarmBefore,warmSince:__xb8aWarmBefore?__hp.gfx.warmup.since(__xb8aWarmBefore):[]}))});save();
   }
   await page.evaluate(()=>__xb8aFrames.pause());
   boot.diag=await page.evaluate(()=>{const h=__hp;return {diag:h.diag(),traffic:h.traffic.check(),stats:h.traffic.stats(),npc4:h.npc4?.check(),boats:h.vehicles.map(v=>({type:v.type,x:v.pos.x,z:v.pos.z,height:h.gh(v.pos.x,v.pos.z),land:v.land}))};});
   const d=boot.diag,t=d.traffic,tv=Math.max(1,t.vehicles),tw=Math.max(1,t.walkers);d.problems=[...d.diag];for(const b of d.boats)if(!b.land&&b.height>-.6||b.land&&b.height<.3)d.problems.push('vehicle ground: '+b.type);for(const [key,limit]of [['wrongSide',.01*tv],['offRoad',.01*tv],['overlap',.01*tv],['wrongWay',0],['walkInBuilding',.01*tw],['walkOnRoad',.03*tw],['outside',0]])if(t[key]>limit)d.problems.push('traffic '+key+': '+t[key]);if(d.npc4&&(d.npc4.invalid.length||d.npc4.overCap))d.problems.push('NPC4 invalid/overCap');d.pass=d.problems.length===0;d.populationCheck='Not asserted with the explicitly frozen traffic/actors; physical live diag remains a HOST obligation.';
   if(boot.identity)for(const v of standard.filter(v=>!selectedViews||selectedViews.includes(v.id)))await capture(boot,v,conditions[0],{identity:true});
   if(!boot.name.startsWith('base'))for(const c of conditions)for(const v of matrix.filter(v=>!selectedViews||selectedViews.includes(v.id)))await capture(boot,v,c);
   if(boot.on&&(!selectedViews||argv.includes('--phone-in-subset'))){if(!boot.ownership)boot.ownership=await ownership();await page.setViewportSize({width:390,height:844});const phoneView={...matrix.at(-1),fov:125};boot.phonePose=await page.evaluate(({v,c})=>__xb8aQA.place(v,c),{v:phoneView,c:conditions[1]});await capture(boot,phoneView,conditions[1],{phone:true});const phone=boot.shots.find(s=>s.phone);if(!phone.towerCrop)await towerCrop(boot,phone);await page.setViewportSize({width,height});boot.nightReview={pass:null,reason:'Human review of PC/390x844 tower required; no inferred colour verdict from CPU renderer'};}
   boot.assetFetch=await page.evaluate(()=>__hp.assetFetchLog?.()??[]);const last=new Map(boot.assetFetch.map(r=>[r.url,r]));boot.failedLastGlb=[...last.values()].filter(r=>r.error);boot.brokenResources=boot.requests.filter(r=>/\.(?:m?js|glb)$/.test(r.path));boot.complete=expected.filter(s=>s.boot===boot.name).every(s=>boot.shots.some(x=>x.id===s.id));boot.phase=boot.complete?'complete':'subset';save();
  }catch(e){boot.fatal=e.stack??String(e);boot.phase='failed';save();console.error(boot.name,boot.fatal);if(expired()){run.stopReason='Chunk deadline; use --resume to continue exact missing captures';break;}}
  await page.goto('about:blank');current=null;
 }
 compare();run.completedAt=new Date().toISOString();save();console.log(JSON.stringify({pass:run.pass,failedGates:run.failedGates,boots:run.boots.map(b=>({name:b.name,complete:b.complete,shots:b.shots.length,fatal:b.fatal}))}));
}catch(e){run.fatal=e.stack??String(e);save();console.error(run.fatal);}
finally{clearTimeout(watchdog);await browser?.close().catch(()=>{});if(server)await new Promise(r=>server.close(r));if(chunk){chunk.finishedAt=new Date().toISOString();chunk.wallS=(Date.now()-chunkStarted)/1000;chunk.captured=run.boots.flatMap(b=>b.shots).filter(s=>s.chunk===chunk.id).length;fs.writeFileSync(path.join(out,'chunk-'+String(chunk.id).padStart(2,'0')+'.json'),JSON.stringify(chunk,null,1));}compare();}
run.status=run.pass?'GO':'PARTIAL';run.partialReason=run.pass?null:`Unmet gates: ${run.failedGates?.join(', ')||'boot failure'}; see summary.json.`;save();process.exitCode=run.fatal?1:0;
