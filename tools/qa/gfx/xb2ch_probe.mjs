// Functional/identity probe for XB2cH. One Chromium, lite art, no timing claim.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { virtualClockInit } from './golden.mjs';
import { patchCellAtlasSource } from './xb10_probe.mjs';
import { canvasScreenshot } from './clip.mjs';
import { pixelStats } from './png.mjs';
import { inspectKits } from './xb2ch_inspect.mjs';

const args=process.argv.slice(2),arg=(k,d)=>args.includes('--'+k)?args[args.indexOf('--'+k)+1]:d;
const root=process.cwd(),tier=Number(arg('tier','1')),kits=args.includes('--kits'),base=arg('base',null);
const out=path.resolve(arg('out','/work/evidence/xb2ch/probe')),frames=Number(arg('frames','8'));
const settled=args.includes('--settled'),stableFrames=Number(arg('stable-frames','6'));
const drawSamples=args.includes('--draw-samples'),atomicCamera=args.includes('--atomic-camera');
const uploadAudit=args.includes('--upload-audit');
const hardware=args.includes('--gpu'),assetRoot=path.resolve(arg('asset-root',root));
if(hardware&&!process.env.HPWORLD_GPU_LOCK&&!process.env.HPWORLD_GPU_LOCK_DGPU)throw Error('GPU probe requires gpulock.mjs run --');
const ids=arg('scenes','C1,C2,C3,C4,C5,C6,C7,C8').split(',');
const conditions=arg('conditions','day,night').split(',');
fs.mkdirSync(out,{recursive:true});
const sha=b=>createHash('sha256').update(b).digest('hex');
const read=rel=>base?execFileSync('git',['show',base+':'+rel],{maxBuffer:64*1024*1024}):fs.readFileSync(path.join(root,rel));
const report={schema:'hp-xb2ch-functional/1',base,kits,tier,frames,settled,sourceHashes:{},overrides:[],phase:'boot',views:[],pageErrors:[],consoleErrors:[],warnings:[],missing:[],failed:[],httpErrors:[],pass:false};
report.protocol={seed:314159,viewport:[384,216],msaa:0,drawSettleFrames:6,stableFrames,ids,conditions,
 firstCamera:atomicCamera?'hold across first dependency await':'legacy beginShot before dependency await',
 qaSources:Object.fromEntries(['tools/qa/gfx/xb2ch_probe.mjs','tools/qa/gfx/xb2ch_inspect.mjs','tools/qa/gfx/golden.mjs'].map(file=>[file,sha(fs.readFileSync(path.join(root,file)))]))};
const save=()=>fs.writeFileSync(path.join(out,'result.json'),JSON.stringify(report,null,2)+'\n');
const sources=['js/main.js','js/world.js','js/citygen.js','js/npc4.js','js/gfx/kits/runtime.js','js/gfx/kits/worker.js','js/gfx/kits/cache.js','js/gfx/materials/kit_emit.js','js/gfx/materials/facade_card.js','js/gfx/kits/render_consts.js','content/gfx/material_residency.json'];
for(const rel of sources)report.sourceHashes[rel]=sha(read(rel));
const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.wasm':'application/wasm','.css':'text/css','.glb':'model/gltf-binary','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.jpg':'image/jpeg','.ktx2':'image/ktx2'};
let server,browser,releaseGpu,browserAudit;
try{
 if(hardware){const {acquireGpu}=await import('../gpulock.mjs');releaseGpu=await acquireGpu('GBG1 XB2c strict probe',120000);}
 server=http.createServer((req,res)=>{
  let rel;try{rel=decodeURIComponent(new URL(req.url,'http://local').pathname).replace(/^\/+/, '')||'index.html';}catch{res.writeHead(400).end();return;}
  if(rel.split('/').includes('..')||rel.includes('\\')||rel.includes('\0')){res.writeHead(403).end();return;}
  try{
   let file=path.join(root,rel),data;
   if(base&&!/^assets(?:_lite)?\//.test(rel))data=read(rel);
   else{if(!fs.existsSync(file)&&/^assets(?:_lite)?\//.test(rel))file=path.join(assetRoot,rel);if(!fs.existsSync(file)&&rel.startsWith('assets/'))file=path.join(assetRoot,'assets_lite',rel.slice(7));data=fs.readFileSync(file);}
   if(rel==='js/cellsink.js'){
    const before=sha(data);data=Buffer.from(patchCellAtlasSource(data.toString(),314159));
    report.overrides.push({rel,reason:'same seeded cell-atlas allocator in both trees',before,after:sha(data)});
   }
   if(rel==='js/gfx/kits/runtime.js'&&kits){
    // Inspection only: renderer/program/coverage observations of the actual session.
    data=Buffer.from(data.toString().replace('const clock=()=>performance.now();','const clock=()=>globalThis.__goldenClock?.nativeNow()??performance.now();')+'\nexport const xb2chInspect=()=>session;\n');
    report.overrides.push({rel,reason:'native CPU clock for idle work, inspection export; visual clock unchanged'});
   }
   res.writeHead(200,{'Content-Type':types[path.extname(rel)]||'application/octet-stream','Content-Length':data.length,'Cache-Control':'no-store'});res.end(data);
  }catch{if(!report.missing.includes(rel))report.missing.push(rel);res.writeHead(404).end();}
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const origin='http://127.0.0.1:'+server.address().port;
 const {PW_URL}=await import('../pw.mjs'),{gpuChromeArgs}=await import('../gpulock.mjs');
 const pw=await import(hardware?PW_URL:'/usr/local/lib/node_modules/playwright-core/index.mjs'),{chromium}=pw;
 if(hardware){const {createBrowserAudit}=await import('./xb5b_accept.mjs');process.env.HPW_CHROME_AUDIT=path.join(out,'chrome-processes.jsonl');browserAudit=createBrowserAudit(pw);}
 browser=await chromium.launch({executablePath:hardware?(process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'):'/usr/bin/chromium',timeout:60000,args:['--no-sandbox','--disable-dev-shm-usage',...(hardware?['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist',...gpuChromeArgs()]:['--use-angle=swiftshader','--enable-unsafe-swiftshader']),'--disable-background-networking','--mute-audio','--disable-background-timer-throttling','--disable-renderer-backgrounding']});
 const context=await browser.newContext({viewport:{width:384,height:216},deviceScaleFactor:1,serviceWorkers:'block'});
 await context.addInitScript(virtualClockInit,{seed:314159});
 if(uploadAudit)await context.addInitScript(()=>{
  globalThis.__xb2chUploads=[];
  const P=WebGL2RenderingContext.prototype;
  for(const method of ['texStorage2D','texSubImage2D','generateMipmap']){
   const original=P[method];P[method]=function(...args){
    const value=original.apply(this,args),error=this.getError();
    if(error&&__xb2chUploads.length<80){
     const src=args.at(-1),textures=[];
     window.__hp?.scene?.traverse(o=>{for(const material of [o.material].flat().filter(Boolean))for(const [slot,t]of Object.entries(material))if(t?.isTexture&&t.image===src)textures.push({object:o.name,visible:o.visible,material:material.name,slot,uuid:t.uuid});});
     __xb2chUploads.push({method,error,args:args.map(v=>typeof v==='object'?{type:v?.constructor?.name,width:v?.width,height:v?.height}:v),textures,stack:new Error().stack});
    }
    return value;
   };
  }
 });
 await context.addInitScript(()=>{
  // Freeze simulation dt identically; keep rAF streaming and visual-clock control.
  let hp;Object.defineProperty(window,'__hp',{configurable:true,get:()=>hp,set(v){hp=v;for(const type of ['Timer','Clock'])if(v.THREE?.[type])v.THREE[type].prototype.getDelta=()=>0;}});
  const P=WebGL2RenderingContext.prototype,link=P.linkProgram,param=P.getProgramParameter,get=P.getParameter;
  P.getParameter=function(p){return p===this.MAX_VERTEX_ATTRIBS?16:get.call(this,p);};
  globalThis.__xb2chLinks=[];
  P.linkProgram=function(program){link.call(this,program);const linked=param.call(this,program,this.LINK_STATUS),attributes=[];let locations=0;
   if(linked)for(let i=0;i<param.call(this,program,this.ACTIVE_ATTRIBUTES);i++){const a=this.getActiveAttrib(program,i),columns=a.type===this.FLOAT_MAT4?4:a.type===this.FLOAT_MAT3?3:a.type===this.FLOAT_MAT2?2:1;locations+=columns*a.size;attributes.push(a.name);}
   const shaders=(this.getAttachedShaders(program)??[]).map(shader=>{const source=this.getShaderSource(shader)??'';return {stage:this.getShaderParameter(shader,this.SHADER_TYPE)===this.VERTEX_SHADER?'vertex':'fragment',type:source.match(/#define SHADER_TYPE\s+(\S+)/)?.[1]??null,name:source.match(/#define SHADER_NAME\s+(\S+)/)?.[1]??null};});
   __xb2chLinks.push({linked,locations,attributes,shaders,log:this.getProgramInfoLog(program)});
  };
 });
 const page=await context.newPage();page.setDefaultTimeout(300000);
 page.on('pageerror',e=>{report.pageErrors.push(e.message);save();});
 page.on('console',m=>{if(m.type()==='error')report.consoleErrors.push(m.text().slice(0,1000));else if(m.type()==='warning'&&report.warnings.length<150)report.warnings.push(m.text().slice(0,600));});
 page.on('requestfailed',r=>report.failed.push({url:r.url(),error:r.failure()?.errorText}));
 page.on('response',r=>{if(r.status()>=400){report.httpErrors.push({url:r.url(),status:r.status(),resourceType:r.request().resourceType()});save();}});
 const qs=new URLSearchParams({qa:'1',quality:'lite',qaTier:String(tier),server:'off',aq:'0',labels:'0',time:'19:30',timefreeze:'1',weather:'clear',date:'2026-10-04',traffic:'off'});
 if(kits){qs.set('gfx2','kits');qs.set('qaProfile','T'+tier);}
 report.url=origin+'/index.html?'+qs;save();await page.goto(report.url,{waitUntil:'domcontentloaded',timeout:300000});
 await page.waitForFunction(()=>!!window.__hp?.teleport,null,{timeout:900000,polling:1000});
 // Same documented software override in base and candidate. Full art unavailable.
 await page.evaluate(()=>{const rt=__hp.post?.scenePass?.sceneRT;if(rt?.samples){rt.samples=0;rt.dispose();}});
 report.overrides.push({reason:'box MSAA samples=0; full GLBs fall back to supplied lite twins'});
 await page.waitForFunction(()=>!document.getElementById('startBtn')?.classList.contains('loading'),null,{timeout:900000,polling:1000});
 report.start=await page.evaluate(()=>({kits:__hp.gfx?.kits??null,horizon:__hp.horizonCity.stats(),programs:__hp.renderer.info.programs.map(p=>({key:p.cacheKey,name:p.name})),linkCount:__xb2chLinks.length,warm:__hp.gfx?.warmup?.snapshot()}));save();
 await page.evaluate(()=>{document.querySelector('#appearanceChoice button[data-gender="male"]')?.click();const s=document.getElementById('mpSolo');(s&&!s.disabled&&!s.classList.contains('hidden')?s:document.getElementById('startBtn'))?.click();});
 await page.waitForFunction(()=>document.getElementById('titleScreen')?.classList.contains('hidden'),null,{timeout:300000,polling:1000});
 await page.evaluate(async drawSamples=>{
  __goldenClock.hold();await __hp.world.lmProc?.done;
  const {install}=await import('/js/gfx/golden_hook.js');install(__hp);__hp.pinQuality(true);__hp.camOcclusion(false);
  const before=__hp.scene.onAfterRender,beforeDraw=__hp.scene.onBeforeRender;globalThis.__xb2chRenderSerial=0;
  globalThis.__xb2chDrawSamples=drawSamples;globalThis.__xb2chDraws=[];
  __hp.scene.onBeforeRender=function(...a){beforeDraw?.apply(this,a);globalThis.__xb2chDraws=[];};
  __hp.scene.onAfterRender=function(...a){before?.apply(this,a);globalThis.__xb2chScene={...__hp.renderer.info.render};globalThis.__xb2chRenderSerial++;};
  globalThis.__xb2chDrawPrograms=[];const r=__hp.renderer,draw=r.renderBufferDirect;
  r.renderBufferDirect=function(camera,scene,geometry,material,object,group){const value=draw.apply(this,arguments),program=r.properties.get(material).currentProgram;
   if(__xb2chDrawSamples&&scene===__hp.scene)__xb2chDraws.push({name:object.name,parent:object.parent?.name,type:object.type,material:material.name,vertices:geometry.index?.count??geometry.attributes.position?.count,instances:object.count??1});
   if(program&&__xb2chDrawPrograms.length<3000&&!__xb2chDrawPrograms.some(p=>p.key===program.cacheKey&&p.object===object.name))__xb2chDrawPrograms.push({key:program.cacheKey,material:material.name,type:material.type,object:object.name});return value;};
 },drawSamples);
 await page.addStyleTag({content:'body>*:not(#scene),body>*:not(#scene) *{visibility:hidden!important}'});
 const json=JSON.parse(read('tools/qa/gfx/golden_scenes.json'));
 // All eight golden walk poses under the same explicit day/night conditions.
 for(const s of json.scenes)s.conditions={day:{hour:'12:00',weather:'clear',date:'2026-10-04'},night:{hour:'19:30',weather:'clear',date:'2026-10-04'}};
 await page.evaluate(data=>__hp.golden.load(data),json);
 report.renderer=await page.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu,chromium:navigator.userAgent}));
 if(hardware&&(!report.renderer.gpu||/swiftshader|software|unknown/i.test(report.renderer.gpu)))throw Error('Real GPU renderer required');
 for(const [index,scene]of json.scenes.map((scene,index)=>[index,scene]).filter(([,scene])=>ids.includes(scene.id)))for(const condition of conditions){
  report.phase=scene.id+'_'+condition;save();
  const row={id:report.phase};
  // apply() loads its dependency before placing the camera. Keep rAF held
  // across that await so the previous pose cannot populate this shot's atlas/LOD.
  await page.evaluate(async({id,condition,index,atomicCamera})=>{__goldenClock.beginShot(60000+index*10000+(condition==='night'?5000:0));if(atomicCamera)__goldenClock.hold();await __hp.golden.apply(id,condition,'walk');__goldenClock.hold();},{id:scene.id,condition,index,atomicCamera});
  row.prepared=await page.evaluate(()=>__hp.golden.state().applied.prepare);
  if(settled)row.settle=await page.evaluate(async stableFrames=>{
   let previous='',stable=0;const samples=[],began=__goldenClock.wallNow();
   __hp.golden.pause(true);
   while(stable<stableFrames&&__goldenClock.wallNow()-began<240000){
    await __goldenClock.step(1/30);
    const q=__hp.golden.state().queues,info=__hp.renderer.info;
    const sample={...__xb2chScene,geometries:info.memory.geometries,textures:info.memory.textures,
     queues:q};delete sample.frame;
    const signature=JSON.stringify(sample),clear=!q.landmarks&&!q.assets&&!q.shopSigns&&!q.horizon;
    stable=clear?(signature===previous?stable+1:1):0;previous=signature;samples.push({stable,...sample});
   }
   return {ready:stable===stableFrames,samples};
  },stableFrames);
  row.drawSettle=await page.evaluate(async()=>{
   let previous='',stable=0;const samples=[];
   for(let i=0;i<30&&stable<6;i++){
    const before=__xb2chRenderSerial;let steps=0;
    do{await __goldenClock.step(1/30);steps++;}while(__xb2chRenderSerial===before&&steps<12);
    if(__xb2chRenderSerial===before)break;
    const current=JSON.stringify({calls:__xb2chScene.calls,triangles:__xb2chScene.triangles});
    stable=current===previous?stable+1:1;previous=current;samples.push({stable,...JSON.parse(current),...(__xb2chDrawSamples?{draws:__xb2chDraws}: {})});
   }
   return {ready:stable>=6,samples};
  });
  row.samples=await page.evaluate(async frames=>{const samples=[];for(let i=0;i<frames;i++){
   const previous=__xb2chRenderSerial;let steps=0;
   do{await __goldenClock.step(1/30);steps++;}while(__xb2chRenderSerial===previous&&steps<12);
   if(__xb2chRenderSerial===previous)throw Error('No rendered world frame');
   samples.push({calls:__xb2chScene.calls,triangles:__xb2chScene.triangles,steps,...(__xb2chDrawSamples?{draws:__xb2chDraws}: {})});
  }__goldenClock.hold();return samples;},frames);
  row.state=await page.evaluate(()=>{const s=__hp.golden.state();return {camera:s.camera,dayNight:s.dayNight,weather:s.weather,trees:s.trees,queues:s.queues,clock:s.clock,kits:__hp.gfx?.kits??null};});
  row.signAtlas=await page.evaluate(()=>{const a=__hp.world.shopSignAtlas;if(!a)return null;return {stats:{...a.stats},count:a.mesh.count,
   slots:Array.from(a.lru.owner.subarray(0,a.mesh.count),(index,cell)=>({cell,index,id:a.signs[index]?.id??null}))};});
  if(kits)row.inspection=await page.evaluate(inspectKits);
  const file=path.join(out,row.id+'.png');await canvasScreenshot(page,file);row.sha256=sha(fs.readFileSync(file));row.pixels=pixelStats(file);
  report.views.push(row);save();console.log(JSON.stringify({view:row.id,prepared:row.prepared.ready,samples:row.samples,sha:row.sha256}));
 }
 report.after=await page.evaluate(()=>({kits:__hp.gfx?.kits??null,horizon:__hp.horizonCity.stats(),programs:__hp.renderer.info.programs.map(p=>({key:p.cacheKey,name:p.name})),links:__xb2chLinks,drawPrograms:__xb2chDrawPrograms}));
 if(uploadAudit)report.uploadAudit=await page.evaluate(()=>__xb2chUploads);
 const old=new Set(report.start.programs.map(p=>p.key));report.programsAfterStart=report.after.programs.filter(p=>!old.has(p.key));
 report.linksAfterStart=report.after.links.slice(report.start.linkCount);
 report.assetFetch=await page.evaluate(()=>{
  const rows=__hp.assetFetchLog?.()??[],last=new Map(rows.map(r=>[r.url,r]));
  return {entries:rows.length,urls:last.size,failed:[...last.values()].filter(r=>r.error)};
 });
 report.resourceFailures=report.failed.filter(r=>r.error!=='net::ERR_ABORTED');
 report.diag=await page.evaluate(()=>__hp.diag?.()??null);
 report.behavior=await page.evaluate(async()=>{
  const h=__hp,{fabricData,fabricAtlasInfo}=await import('/js/citygen.js'),D=fabricData();
  const hash=value=>{let n=2166136261;for(const b of ArrayBuffer.isView(value)?new Uint8Array(value.buffer,value.byteOffset,value.byteLength):new TextEncoder().encode(JSON.stringify(value))){n^=b;n=Math.imul(n,16777619);}return (n>>>0).toString(16);};
  const data=Object.fromEntries(Object.entries(D).filter(([,v])=>ArrayBuffer.isView(v)).map(([k,v])=>[k,hash(v)]));
  const samples=[];for(let i=0;i<10000;i++){const x=-1600+(i%100)*32,z=-1600+Math.floor(i/100)*32,p={x,z};h.world.fabric.collide(p,.45);samples.push([h.world.fabric.at(x,z),p.x,p.z,h.world.surfaceY(x,z),h.world.spawnY?.(x,z)]);}
  return {data,samples:hash(samples),frontEdges:hash(h.world.fabric.frontEdges),atlas:fabricAtlasInfo()};
 });
 fs.writeFileSync(path.join(out,'behavior.json.gz'),gzipSync(JSON.stringify(report.behavior)));delete report.behavior.atlas;
 report.pass=!report.pageErrors.length&&!report.consoleErrors.length&&!report.missing.length&&!report.httpErrors.length&&!report.resourceFailures.length&&!report.assetFetch.failed.length&&report.views.every(v=>v.prepared.ready&&v.drawSettle.ready&&(!settled||v.settle.ready)&&v.pixels.std>=4)&&(!kits||report.start.kits?.ready===true);
 report.phase='complete';save();
}catch(e){report.error=String(e.stack||e);save();process.exitCode=1;}
finally{await browser?.close();if(browserAudit){report.browserAudit=browserAudit.finish();report.pass=report.pass&&report.browserAudit.status==='PASS';}if(server)await new Promise(resolve=>{server.close(resolve);server.closeAllConnections();});releaseGpu?.();save();}
if(!report.pass)process.exitCode=1;
