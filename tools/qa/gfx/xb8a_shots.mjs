#!/usr/bin/env node
/** XB8a CPU-box evidence. One Chromium, context and active page across reloads.
 * Usage: node tools/qa/gfx/xb8a_shots.mjs --base /work/base
 * --only <boot names> / --views <ids> are diagnostic subsets, never a full PASS.
 * All visual/performance judgement on physical GPUs belongs to XB8H.
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {decodePng,pixelStats} from './png.mjs';
import {BUDGET} from '../../../js/gfx/budget.js';
const argv=process.argv.slice(2),arg=(k,d)=>{const i=argv.indexOf('--'+k);return i<0?d:argv[i+1];};
if(argv.includes('--help')){console.log('node tools/qa/gfx/xb8a_shots.mjs --base /work/base [--out /work/evidence/xb8a/visual] [--only base_T1,base2_T1,off_T1,on_T1] [--views id,...] [--resume] [--review file.json --summarize]\nExit 0: completed GO or explicit PARTIAL; 1: runner failure. Always inspect status/failedGates.');process.exit(0);}
const root=path.resolve(arg('root',process.cwd())),base=path.resolve(arg('base','/work/base')),out=path.resolve(arg('out','/work/evidence/xb8a/visual'));
const seed=Number(arg('seed','314159')),width=Number(arg('w','480')),height=Number(arg('h','270')),readyMs=Number(arg('ready-s','900'))*1000,settleMs=Number(arg('settle-s','120'))*1000;
const deadline=Date.now()+Number(arg('max-s','7200'))*1000,expired=()=>Date.now()>=deadline;
const selected=arg('only')?.split(','),selectedViews=arg('views')?.split(','),driveMs=60000;
if(!Number.isSafeInteger(seed)||!Number.isInteger(width)||!Number.isInteger(height)||width<64||height<64||width>960||height>540)throw Error('Invalid seed/viewport (PC <=960x540)');
for(const dir of [root,base])if(!fs.existsSync(path.join(dir,'js/horizon_city.js')))throw Error('Missing source tree '+dir);
const standard=JSON.parse(fs.readFileSync(path.join(root,'tools/qa/views_std.json'))),golden=JSON.parse(fs.readFileSync(path.join(root,'tools/qa/gfx/golden_scenes.json')));
const c8=golden.scenes.find(x=>x.id==='C8').cameras.high;
const matrix=[{id:'C8',kind:'golden',...c8},{id:'edge1300',kind:'eye',eye:[1300,60,0],yaw:-Math.PI/2,pitch:.1},
 ...[1598,1620,1680].flatMap(r=>[-1,1].map(s=>({id:`r${r}_${s<0?'inside':'outside'}`,kind:'eye',eye:[r+s*2,24,0],yaw:s<0?-Math.PI/2:Math.PI/2,pitch:.12}))),
 {id:'cityx4km',kind:'eye',eye:[3900,55,0],yaw:-Math.PI/2,pitch:.1},
 // Street eye at this XZ is inside an existing wall. Keep the requested XZ/yaw
 // and raise the eye to 60 m so the far tower and its windows can be reviewed.
 {id:'night_tower',kind:'eye',eye:[1500,60,300],yaw:-1.5708,pitch:.05}];
const conditions=[{id:'day',hour:12,weather:'clear'},{id:'night',hour:21,weather:'clear'},{id:'fog',hour:12,weather:'fog'}];
const plan=[...['T0','T1','T2M','T2','T3'].map(profile=>({name:`on_${profile}`,tree:root,profile,on:true})),
 ...['T1','T3'].flatMap(p=>[['base',base],['base2',base]].map(([n,tree])=>({name:`${n}_${p}`,tree,profile:p,on:false,identity:true}))),
 ...['T0','T1','T2M','T2','T3'].map(profile=>({name:`off_${profile}`,tree:root,profile,on:false,identity:['T1','T3'].includes(profile)})),
 ].filter(p=>!selected||selected.includes(p.name));
if(!plan.length||selected?.some(n=>!plan.some(p=>p.name===n)))throw Error('Unknown/empty --only');
fs.mkdirSync(out,{recursive:true});const sha=b=>createHash('sha256').update(b).digest('hex'),sleep=ms=>new Promise(r=>setTimeout(r,ms));
const toolSha256=sha(fs.readFileSync(new URL(import.meta.url)));
const old=(argv.includes('--resume')||argv.includes('--summarize'))&&fs.existsSync(path.join(out,'summary.json'))?JSON.parse(fs.readFileSync(path.join(out,'summary.json'))):null;
if(old&&(old.toolSha256!==toolSha256||old.seed!==seed||old.viewport.join()!==[width,height].join()))throw Error('Refusing to mix evidence from a different tool/seed/viewport');
const run={schema:'hp.qa.xb8a/1',startedAt:new Date().toISOString(),toolSha256:sha(fs.readFileSync(new URL(import.meta.url))),root,base,seed,viewport:[width,height],plan:plan.map(p=>p.name),boots:old?.boots??[],comparisons:[],gates:{},pass:false,
 protocol:{browserSessions:argv.includes('--summarize')?old?.protocol.browserSessions??0:(old?.protocol.browserSessions??0)+1,activePages:1,serviceWorkers:'block',assets:'local; absent full URLs use the supplied corresponding lite URL, with aliases recorded',time:'fixed Date; dayNight frozen; 1/30 simulation step; native performance.now for IO/deadlines',actors:'perfstatic; traffic off; hide player/NPCs for snapshots',wind:'weather force + fixed Date + deterministic draw epoch',pixels:'decoded RGBA, independent base/base control per view; measured noise is annotated, never called exact',ownership:'GPU raster of live HLOD/terrain discard hooks against GPU reference; world geometry coverage is a separate open gate',realGpu:'XB8H only; no timing/FPS/display colour claims'}};
const save=()=>fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify(run,null,1)+'\n');save();
let tree=root,current=null,browser,context,page,server;
const mime={'.js':'text/javascript','.mjs':'text/javascript','.html':'text/html','.json':'application/json','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.webp':'image/webp','.glb':'model/gltf-binary','.wasm':'application/wasm','.woff2':'font/woff2','.ogg':'audio/ogg','.mp3':'audio/mpeg','.wav':'audio/wav','.gz':'application/gzip'};
function serverHandler(req,res){
 let rel;try{rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname);}catch{res.writeHead(400).end();return;}
 if(rel.split('/').includes('..')||rel.includes('\0')){res.writeHead(403).end();return;}
 let file=path.join(tree,rel==='/'?'index.html':rel.slice(1));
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
 fs.createReadStream(file).pipe(res);
}
function init({seed}){
 if(location.protocol==='about:')return;
 try{localStorage.clear();sessionStorage.clear();}catch{}
 let world=seed,engine=seed;Math.random=()=>((world=(Math.imul(world,1664525)+1013904223)>>>0)/4294967296);globalThis.__xb8aEngineRandom=()=>((engine=(Math.imul(engine,1664525)+1013904223)>>>0)/4294967296);
 const NativeDate=Date;globalThis.Date=class extends NativeDate{constructor(...a){super(...(a.length?a:[NativeDate.UTC(2026,10,7,3)]));}static now(){return NativeDate.UTC(2026,10,7,3);}};
 const raf=requestAnimationFrame.bind(window),caf=cancelAnimationFrame.bind(window),pending=new Map();let seq=0,paused=false;
 window.requestAnimationFrame=fn=>{const id=++seq,item={fn,native:null};pending.set(id,item);if(!paused)item.native=raf(t=>{if(!paused){pending.delete(id);fn(t);}});return id;};
 window.cancelAnimationFrame=id=>{const item=pending.get(id);if(item?.native)caf(item.native);pending.delete(id);};
 window.__xb8aFrames={pause(){paused=true;for(const item of pending.values())if(item.native)caf(item.native);},resume(){if(!paused)return;paused=false;for(const[id,item]of pending)item.native=raf(t=>{if(!paused){pending.delete(id);item.fn(t);}});}};
}
async function installQA(){await page.evaluate(async()=>{
 const h=__hp,T=h.THREE;h.pinQuality(true);h.camOcclusion(false);h.traffic.setEnabled(false);h.dayNight.frozen=true;
 const assets=await import('/js/assets.js'),{LM}=await import('/js/mapdata.js'),{updateHorizon}=await import('/js/horizon.js'),{groundHeightNoDeck}=await import('/js/terrain.js'),{tagRoots,subsystemOf,beginSplit}=await import('/js/gfx/subsys.js'),{geometryBytes,textureBytes}=await import('/js/gfx/stats.js');
 function hide(){h.player.group.visible=false;if(h.player.blob)h.player.blob.visible=false;h.scene.traverse(o=>{if(o.name==='npc4_local'||/^props_people(?:_|$)/.test(o.name))o.visible=false;});for(const a of h.npc4?.actors??[]){const n=a.namedRef;for(const o of [n?.rig?.group,n?.sprite,n?.board])if(o)o.visible=false;}}
 const cam=()=>h._aerialCam||h.camera;
 function place(v,c){__xb8aFrames.pause();h.aerialOff();h.camera.fov=62;h.camera.aspect=innerWidth/innerHeight;h.camera.updateProjectionMatrix();h.setTime(c.hour/24);h.weather.force(c.weather,true);
  if(v.kind==='aerial')h.aerial(v.x,v.z,v.half??340,v.alt??1200);
  else if(v.kind==='pano')h.teleport(v.X,v.Z,-v.h*Math.PI/180,v.pitch??.02,.1);
  else if(v.kind==='golden'){
   const lm=LM[v.lm];if(!lm)throw Error('Missing C8 landmark '+v.lm);
   const x=lm[0]+v.dx,z=lm[1]+v.dz;h.teleport(x,z,v.yaw,v.pitch,.1);h.camera.position.set(x,groundHeightNoDeck(x,z)+v.eyeAboveGround,z);h.camera.rotation.set(0,0,0);h.camera.lookAt(x-Math.sin(v.yaw)*100,h.camera.position.y-Math.sin(v.pitch)*100,z-Math.cos(v.yaw)*100);h.camera.fov=v.fov;h.camera.updateProjectionMatrix();h._aerialCam=h.camera;
  }else if(v.kind==='eye'){
   h.teleport(v.eye[0],v.eye[2],v.yaw,v.pitch,.1);h.camera.position.fromArray(v.eye);h.camera.lookAt(v.eye[0]-Math.sin(v.yaw)*100,v.eye[1]-Math.sin(v.pitch??0)*100,v.eye[2]-Math.cos(v.yaw)*100);h._aerialCam=h.camera;
  }else h.teleport(v.x,v.z,v.yaw??0,v.pitch??.1,v.dist??8);
  const camera=cam();camera.updateMatrixWorld(true);hide();return {player:h.pState.pos.toArray(),camera:camera.matrixWorld.toArray(),projection:camera.projectionMatrix.toArray(),position:camera.position.toArray(),quaternion:camera.quaternion.toArray(),near:camera.near,far:camera.far};
 }
 function restore(p){const c=cam();h.pState.pos.fromArray(p.player);h.pState.vy=0;c.position.fromArray(p.position);c.quaternion.fromArray(p.quaternion);c.near=p.near;c.far=p.far;c.projectionMatrix.fromArray(p.projection);c.projectionMatrixInverse.copy(c.projectionMatrix).invert();c.updateMatrixWorld(true);return c;}
 function queues(){const s=h.world.shopSignAtlas?.stats;return {assets:assets.assetsBusy(),landmarks:h.world.lmProc?.pending??0,hlod:h.horizonCity.stats(),cityx:h.cityx?.stats()??null,sign:s?{pending:s.pending,required:s.required,resident:s.resident}:null};}
 async function settle(p,limit){__xb8aFrames.resume();await new Promise(r=>requestAnimationFrame(r));__xb8aFrames.pause();const start=performance.now();let stable=0,last='',q;
  while(performance.now()-start<limit){const c=restore(p);assets.updateAssets(1/30,h.pState.pos);assets.pumpAssetUploads(8);h.horizonCity.update(c,h.dayNight.night,.5);h.cityx?.update(h.pState.pos,c,h.dayNight.night,.5,[]);h.world.shopSignAtlas?.update(h.renderer,c);
   q=queues();const signature=JSON.stringify([q.assets,q.landmarks,q.hlod.pending,q.hlod.groups,q.hlod.resident,q.cityx?.pending,q.cityx?.loaded,q.cityx?.handoff,q.sign]);
   const quiet=!q.assets&&!q.landmarks&&q.hlod.state==='ready'&&q.hlod.pending===0&&(!q.cityx||!q.cityx.pending&&q.cityx.handoff.transitioning===0)&&(!q.sign||q.sign.pending===0&&q.sign.required<=q.sign.resident);
   stable=quiet&&signature===last?stable+1:0;last=signature;if(stable>=3)break;await new Promise(r=>setTimeout(r,100));
  }return {pass:stable>=3,wallMs:performance.now()-start,queues:q};
 }
 function programs(){tagRoots(h.scene,h);const owners=new Map();h.scene.traverse(o=>{for(const m of [o.material].flat().filter(Boolean))for(const p of h.renderer.properties.get(m).programs?.values()??[]){if(!owners.has(p))owners.set(p,new Map());const key=m.customProgramCacheKey(),subsystem=subsystemOf(o),label=subsystem+'\0'+key,rows=owners.get(p);if(!rows.has(label))rows.set(label,{key,subsystem,count:0,objects:[]});const row=rows.get(label);row.count++;if(row.objects.length<3&&!row.objects.includes(o.name))row.objects.push(o.name);}});return h.renderer.info.programs.map(p=>({id:p.id,cacheKey:p.cacheKey,owners:[...(owners.get(p)?.values()??[])]}));}
 async function draw(p){const c=restore(p),native=performance.now.bind(performance),r=h.renderer,oldAuto=r.info.autoReset;
  Object.defineProperty(performance,'now',{configurable:true,value:()=>1000000000});
  try{hide();h.weather.update();h.weather.visuals(c);h.dayNight.update(100,h.pState.pos,c);h.dayNight.bakeEnv();h.world.updateDynMatrices();(await import('/js/weather.js')).WEATHER_SURFACE_U.time.value=0;updateHorizon(c,h.scene,groundHeightNoDeck,null,h.horizonCity.ready,h.dayNight.clearAirFogDensity);tagRoots(h.scene,h);
   const split=beginSplit(h.scene,r);r.info.autoReset=false;r.info.reset();r.shadowMap.needsUpdate=true;
   try{if(h.post.composer){h.post.scenePass.camera=c;h.post.composer.render(0);}else r.render(h.scene,c);const png=r.domElement.toDataURL('image/png'),parts=split.finish(),geometry=new Set(),textures=new Set();let geoBytes=0,texBytes=0;
    h.scene.traverse(o=>{if(o.geometry&&!geometry.has(o.geometry)){geometry.add(o.geometry);geoBytes+=geometryBytes(o.geometry);}for(const m of [o.material].flat().filter(Boolean))for(const v of Object.values(m))if(v?.isTexture&&!textures.has(v)){textures.add(v);texBytes+=textureBytes(v);}});
    const holder=h.scene.getObjectByName('horizon_hlod'),groups=holder?.children.map(o=>({name:o.name,vertices:o.geometry.attributes.position.count,triangles:o.geometry.attributes.position.count/3,ring:o.userData.horizonRing,sector:o.userData.horizonSector}))??[];
    return {png,pose:{camera:c.matrixWorld.toArray(),projection:c.projectionMatrix.toArray()},hlod:h.horizonCity.stats(),cityx:h.cityx?.stats()??null,groups,counts:{calls:r.info.render.calls,triangles:r.info.render.triangles,parts},allocation:{geometryBytes:geoBytes,textureBytes:texBytes,memory:r.info.memory,programs:programs()},weather:h.weather.rendered,hours:h.dayNight.hours};
   }catch(e){split.finish();throw e;}
  }finally{r.info.autoReset=oldAuto;Object.defineProperty(performance,'now',{configurable:true,value:native});}
 }
 window.__xb8aQA={place,restore,settle,draw,queues,programs,hide};
});}
function delta(A,B){if(A.width!==B.width||A.height!==B.height)throw Error('Pixel dimensions differ');let diffPixels=0,maxDelta=0,sum=0;for(let i=0;i<A.data.length;i+=4){let changed=false;for(let c=0;c<4;c++){const d=Math.abs(A.data[i+c]-B.data[i+c]);changed||=d>0;maxDelta=Math.max(maxDelta,d);sum+=d;}if(changed)diffPixels++;}return {identical:diffPixels===0,diffPixels,maxDelta,meanAbs:sum/A.data.length};}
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
 if(expired())throw Error('QA deadline reached before '+c.id+'-'+v.id);
 const id=(phone?'phone-':'')+c.id+'-'+v.id;boot.phase=id;save();
 const pose=await page.evaluate(({v,c})=>__xb8aQA.place(v,c),{v,c});
 const settled=await page.evaluate(({pose,limit})=>__xb8aQA.settle(pose,limit),{pose,limit:settleMs});
 const row=await page.evaluate(p=>__xb8aQA.draw(p),pose),bytes=Buffer.from(row.png.split(',')[1],'base64'),pixels=decodePng(bytes);delete row.png;
 const programs=row.allocation.programs,snapshot=sha(JSON.stringify(programs));boot.programSnapshots??={};boot.programSnapshots[snapshot]=programs;delete row.allocation.programs;row.allocation.programSnapshot=snapshot;
 const file=path.join(boot.name,id+'.png');fs.writeFileSync(path.join(out,file),bytes);
 const result={profile:boot.profile,id,view:v.id,condition:c.id,phone,file,sha256:sha(pixels.data),width:pixels.width,height:pixels.height,pixelStats:pixelStats(pixels),settled,...row};
 if(identity){result.raw=path.join(boot.name,id+'.rgba.gz');fs.writeFileSync(path.join(out,result.raw),gzipSync(pixels.data));}
 boot.shots.push(result);save();console.log(`${boot.name} ${id} settled=${settled.pass} groups=${row.hlod.groups} pending=${row.hlod.pending}`);return result;
}
function compare(){
 const reviewFile=arg('review');if(reviewFile&&fs.existsSync(reviewFile)){const review=JSON.parse(fs.readFileSync(reviewFile));for(const b of run.boots.filter(b=>b.on)){const pairs=b.shots.filter(s=>s.view==='night_tower'&&s.condition==='night');const r=review[b.profile];b.nightReview={...r,pass:!!r?.pass&&pairs.length===2&&pairs.every(s=>r.sha256?.includes(s.sha256))};}}
 run.comparisons=[];
 for(const profile of ['T1','T3']){const a=run.boots.find(b=>b.name==='base_'+profile),aa=run.boots.find(b=>b.name==='base2_'+profile),b=run.boots.find(b=>b.name==='off_'+profile);
  for(const v of standard){const id='day-'+v.id,find=s=>s?.shots.find(r=>r.id===id),A=find(a),AA=find(aa),B=find(b);if(!A||!AA||!B){run.comparisons.push({profile,view:v.id,pass:false,reason:'Missing capture/control'});continue;}
   const load=s=>decodePng(path.join(out,s.file)),floor=delta(load(A),load(AA)),ab=delta(load(A),load(B));const settled=[A,AA,B].every(s=>s.settled.pass),poseEqual=JSON.stringify(A.pose)===JSON.stringify(AA.pose)&&JSON.stringify(A.pose)===JSON.stringify(B.pose),exact=floor.identical&&ab.identical;
   run.comparisons.push({profile,view:v.id,control:floor,comparison:ab,exact,toleranceAnnotated:!floor.identical,pass:settled&&poseEqual&&(exact||!floor.identical&&ab.diffPixels<=floor.diffPixels&&ab.maxDelta<=floor.maxDelta&&ab.meanAbs<=floor.meanAbs),settled,poseEqual});
  }
 }
 const triang=[];for(const p of ['T0','T1','T2M','T2','T3']){const on=run.boots.find(b=>b.name==='on_'+p),off=run.boots.find(b=>b.name==='off_'+p);for(const s of on?.shots??[]){if(s.phone)continue;const r=off?.shots.find(x=>x.id===s.id),a=s.groups.reduce((a,b)=>a+b.triangles,0),b=r?.groups.reduce((a,b)=>a+b.triangles,0)??null;triang.push({profile:p,id:s.id,on:a,off:b,terrainOn:s.hlod.terrainTriangles,terrainOff:r?.hlod.terrainTriangles??null,pass:!!r&&a===b&&s.hlod.geometryBytes===r.hlod.geometryBytes&&s.hlod.terrainTriangles===r.hlod.terrainTriangles});}}
 run.triangleComparison=triang;
 const allocation=[];for(const p of ['T0','T1','T2M','T2','T3']){const on=run.boots.find(b=>b.name==='on_'+p),off=run.boots.find(b=>b.name==='off_'+p);if(!on||!off){allocation.push({profile:p,pass:false,reason:'Missing paired profile'});continue;}const latest=b=>b.programSnapshots?.[b.shots.findLast(s=>!s.phone)?.allocation.programSnapshot]??[],A=latest(on),B=latest(off),env=list=>list.filter(x=>/horizon-(?:buildings|terrain|core)/.test(x.cacheKey)||x.owners.some(o=>['water','sky','hlod','cityx'].includes(o.subsystem)||o.objects.some(n=>/^horizon_/.test(n))));
  const keys=l=>new Set(l.map(p=>p.cacheKey)),envA=keys(env(A)),envB=keys(env(B)),extra=[...envA].filter(k=>!envB.has(k));allocation.push({profile:p,totalOn:A.length,totalOff:B.length,combinedEnvironmentOn:envA.size,combinedEnvironmentOff:envB.size,extra:extra.length,limit:BUDGET[p].programsOverBase,totalExtra:Math.max(0,A.length-B.length),pass:A.length>0&&B.length>0&&extra.length<=BUDGET[p].programsOverBase&&Math.max(0,A.length-B.length)<=BUDGET[p].programsOverBase,extraKeys:extra});}
 run.programAllocation=allocation;
 const boots=run.boots.filter(b=>plan.some(p=>p.name===b.name)),shots=boots.flatMap(b=>b.shots),on=boots.filter(b=>b.on);
 run.gates={fullCoverage:!selected&&!selectedViews&&boots.length===14&&boots.every(b=>b.complete),flagOffPixels:run.comparisons.length===48&&run.comparisons.every(r=>r.pass),jsErrors:boots.every(b=>!b.pageerrors.length&&!b.consoleErrors.some(s=>!/Failed to load resource/.test(s))),resources:boots.every(b=>b.complete&&!b.brokenResources?.length&&!b.failedLastGlb?.length),postStartPrograms:boots.every(b=>b.drive?.durationMs>=driveMs&&b.drive.creationEvents.length===0&&(!b.on||b.drive.warmBefore&&b.drive.warmSince.length===0)),groupCaps:shots.length>0&&shots.every(s=>s.hlod.groups<=({T0:8,T1:24,T2M:32,T2:32,T3:32}[s.profile])),sourceCaps:shots.length>0&&shots.every(s=>s.hlod.resident+(s.hlod.landmarkTiles??0)<=s.hlod.limit),triangles:triang.length===150&&triang.every(r=>r.pass),pendingRetry:shots.length>0&&shots.every(s=>s.settled.pass&&s.hlod.pending===0&&s.hlod.errors.length===0&&(!s.cityx||!s.cityx.pending&&!s.cityx.error&&(!s.cityx.errors||s.cityx.errors.length===0))),ownershipRaster:on.length===5&&on.every(b=>b.ownership?.pass),ownershipWorldPixels:false,nightReview:on.length===5&&on.every(b=>b.nightReview?.pass===true),programAllocation:allocation.every(r=>r.pass)};
 run.pass=Object.values(run.gates).every(Boolean);run.failedGates=Object.entries(run.gates).filter(([,v])=>!v).map(([k])=>k);
}
if(argv.includes('--summarize')){if(!old)throw Error('Missing summary');Object.assign(run,old);compare();run.status=run.pass?'GO':'PARTIAL';run.partialReason=run.pass?null:'Unmet gates: '+run.failedGates.join(', ');save();console.log(JSON.stringify({status:run.status,failedGates:run.failedGates}));process.exit(0);}
try{
 server=http.createServer(serverHandler);await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 const {chromium}=await import(process.env.PW_PATH||'/usr/local/lib/node_modules/playwright-core/index.mjs');
 browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-networking','--disable-component-update','--no-first-run','--disable-sync','--disable-features=Translate,MediaRouter,OptimizationHints','--mute-audio','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});
 context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,serviceWorkers:'block'});await context.addInitScript(init,{seed});page=await context.newPage();page.setDefaultTimeout(readyMs);
 page.on('pageerror',e=>{current?.pageerrors.push(e.stack??String(e));save();});page.on('console',m=>{if(m.type()==='error'){current?.consoleErrors.push(m.text());save();}});
 page.on('response',r=>{if(r.status()>=400){current?.requests.push({path:new URL(r.url()).pathname,status:r.status()});save();}});
 page.on('requestfailed',r=>{if(r.failure()?.errorText!=='net::ERR_ABORTED')current?.requests.push({path:new URL(r.url()).pathname,error:r.failure()?.errorText});});
 await page.route('**/*',route=>{const u=new URL(route.request().url());return ['data:','blob:','about:'].includes(u.protocol)||u.origin===origin?route.continue():route.abort('blockedbyclient');});
 for(const item of plan){
  if(expired()){run.stopReason='QA deadline reached; remaining captures unproven';save();break;}
  if(argv.includes('--resume')&&run.boots.some(b=>b.name===item.name&&b.complete))continue;
  const boot={...item,tier:item.profile==='T2M'?2:Number(item.profile.slice(1)),phase:'boot',startedAt:new Date().toISOString(),pageerrors:[],consoleErrors:[],requests:[],aliases:[],shots:[],complete:false};run.boots=run.boots.filter(b=>b.name!==item.name);run.boots.push(boot);current=boot;fs.mkdirSync(path.join(out,boot.name),{recursive:true});save();
  try{
   await page.goto('about:blank');tree=boot.tree;await page.setViewportSize({width,height});
   const qs=new URLSearchParams({qa:'1',qaTier:String(boot.tier),qaProfile:boot.profile,quality:'lite',server:'off',assetsrc:'local',aq:'0',dynres:'off',time:'12:00',timefreeze:'1',perfstatic:'1',traffic:'off',weather:'clear',seed:String(seed),cityx:'1'});if(boot.on)qs.set('gfx2','lod');boot.url='/index.html?'+qs;
   const timeout=Math.max(1000,Math.min(readyMs,deadline-Date.now()));page.setDefaultTimeout(timeout);
   await page.goto(origin+boot.url,{waitUntil:'domcontentloaded',timeout});await page.waitForFunction(()=>window.__hp?.teleport,null,{timeout});await page.waitForFunction(()=>!document.getElementById('startBtn')?.classList.contains('loading'),null,{timeout});
   boot.renderer=await page.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu,profile:__hp.gfx?.profile?.id??null,webgl2:__hp.renderer.capabilities.isWebGL2,timing:__hp.timing}));
   await page.evaluate(()=>{const list=__hp.renderer.info.programs,push=list.push;window.__xb8aCreates=[];list.push=function(...p){__xb8aCreates.push(...p.map(v=>({id:v.id,cacheKey:v.cacheKey})));return push.apply(this,p);};window.__xb8aWarmBefore=__hp.gfx?.warmup?.snapshot()??null;document.querySelector('#appearanceChoice [data-gender="male"]')?.click();const b=document.getElementById('mpSolo');if(b&&!b.disabled&&getComputedStyle(b).display!=='none')b.click();else document.getElementById('startBtn')?.click();});
   await page.waitForFunction(()=>document.getElementById('titleScreen')?.classList.contains('hidden'),null,{timeout:readyMs});await installQA();
   boot.phase='postStart60s';save();const started=Date.now();boot.drive={views:[]};
   for(let i=0;i<8;i++){const v=matrix[i%matrix.length],c=conditions[i%conditions.length];await page.evaluate(({v,c})=>{__xb8aQA.place(v,c);__xb8aFrames.resume();},{v,c});await sleep(7500);boot.drive.views.push({view:v.id,condition:c.id});save();}
   await page.evaluate(()=>__xb8aFrames.pause());Object.assign(boot.drive,{durationMs:Date.now()-started,...await page.evaluate(()=>({creationEvents:__xb8aCreates,warmBefore:__xb8aWarmBefore,warmSince:__xb8aWarmBefore?__hp.gfx.warmup.since(__xb8aWarmBefore):[]}))});save();
   boot.diag=await page.evaluate(()=>{const h=__hp;return {diag:h.diag(),traffic:h.traffic.check(),stats:h.traffic.stats(),npc4:h.npc4?.check(),boats:h.vehicles.map(v=>({type:v.type,x:v.pos.x,z:v.pos.z,height:h.gh(v.pos.x,v.pos.z),land:v.land}))};});
   const d=boot.diag,t=d.traffic,tv=Math.max(1,t.vehicles),tw=Math.max(1,t.walkers);d.problems=[...d.diag];for(const b of d.boats)if(!b.land&&b.height>-.6||b.land&&b.height<.3)d.problems.push('vehicle ground: '+b.type);for(const [key,limit]of [['wrongSide',.01*tv],['offRoad',.01*tv],['overlap',.01*tv],['wrongWay',0],['walkInBuilding',.01*tw],['walkOnRoad',.03*tw],['outside',0]])if(t[key]>limit)d.problems.push('traffic '+key+': '+t[key]);if(d.npc4&&(d.npc4.invalid.length||d.npc4.overCap))d.problems.push('NPC4 invalid/overCap');d.pass=d.problems.length===0;d.populationCheck='Not asserted with the explicitly frozen traffic/actors; physical live diag remains a HOST obligation.';
   if(boot.identity)for(const v of standard.filter(v=>!selectedViews||selectedViews.includes(v.id)))await capture(boot,v,conditions[0],{identity:true});
   if(!boot.name.startsWith('base'))for(const c of conditions)for(const v of matrix.filter(v=>!selectedViews||selectedViews.includes(v.id)))await capture(boot,v,c);
   if(boot.on){boot.ownership=await ownership();await page.setViewportSize({width:390,height:844});await capture(boot,matrix.at(-1),conditions[1],{phone:true});await page.setViewportSize({width,height});boot.nightReview={pass:null,reason:'Human review of PC/390x844 tower required; no inferred colour verdict from CPU renderer'};}
   boot.assetFetch=await page.evaluate(()=>__hp.assetFetchLog?.()??[]);const last=new Map(boot.assetFetch.map(r=>[r.url,r]));boot.failedLastGlb=[...last.values()].filter(r=>r.error);boot.brokenResources=boot.requests.filter(r=>/\.(?:m?js|glb)$/.test(r.path));boot.complete=true;boot.phase='complete';save();
  }catch(e){boot.fatal=e.stack??String(e);boot.phase='failed';save();console.error(boot.name,boot.fatal);}
  await page.goto('about:blank');current=null;
 }
 compare();run.completedAt=new Date().toISOString();save();console.log(JSON.stringify({pass:run.pass,failedGates:run.failedGates,boots:run.boots.map(b=>({name:b.name,complete:b.complete,shots:b.shots.length,fatal:b.fatal}))}));
}catch(e){run.fatal=e.stack??String(e);save();console.error(run.fatal);}
finally{await browser?.close().catch(()=>{});if(server)await new Promise(r=>server.close(r));}
run.status=run.pass?'GO':'PARTIAL';run.partialReason=run.pass?null:`Unmet gates: ${run.failedGates?.join(', ')||'boot failure'}; see summary.json.`;save();process.exitCode=run.fatal?1:0;
