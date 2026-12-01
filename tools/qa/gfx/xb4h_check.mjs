/** Offline CPU-box functional/identity runner. One Chromium and one context per
 * boot, sequential boots. No timing or display-colour conclusions. */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { decodePng } from './png.mjs';
import { comparePixels } from './x0d_compare.mjs';

const args=process.argv.slice(2),arg=(k,d)=>{const i=args.indexOf('--'+k);return i<0?d:args[i+1];};
const root=path.resolve(arg('root','/work/repo')),base=path.resolve(arg('base','/work/base')),assetRoot=path.resolve(arg('assets',root)),out=path.resolve(arg('out','/work/evidence/xb4h/boots'));
const hash=data=>createHash('sha256').update(data).digest('hex'),sleep=ms=>new Promise(r=>setTimeout(r,ms));
const views=JSON.parse(fs.readFileSync(path.join(root,'tools/qa/views_std.json'))),golden=JSON.parse(fs.readFileSync(path.join(root,'tools/qa/gfx/golden_scenes.json')));
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.wasm':'application/wasm','.glb':'model/gltf-binary','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.css':'text/css','.ogg':'audio/ogg','.mp3':'audio/mpeg','.wav':'audio/wav'};
const selected=arg('only')?.split(',');
const identityViews=arg('identity-views')?.split(',');
const seed=Number(arg('seed','314159'));
const width=Number(arg('width','640')),height=Number(arg('height','360'));
if(!Number.isSafeInteger(seed)||!Number.isInteger(width)||!Number.isInteger(height))throw Error('Invalid capture parameters');
const plan=[['base_T1',base,1,null,false],['base_T3',base,3,null,false],['base2_T1',base,1,null,false],['base2_T3',base,3,null,false],['baseline_on_T1',base,1,'T1',true],['baseline_on_T3',base,3,'T3',true],['off_T1',root,1,null,false],['off_T3',root,3,null,false],['off_T2M',root,2,'T2M',false],['on_T3',root,3,'T3',true],['on_T2M',root,2,'T2M',true],['on_T1',root,1,'T1',true]].filter(row=>selected?selected.includes(row[0]):!/^base2_|^baseline_/.test(row[0])).sort((a,b)=>selected?selected.indexOf(a[0])-selected.indexOf(b[0]):0);
fs.mkdirSync(out,{recursive:true});
const run={protocol:'XB4H-2',toolSha256:hash(fs.readFileSync(new URL(import.meta.url))),started:new Date().toISOString(),plan:plan.map(([name])=>name),boots:[],note:'SwiftShader: functional composition and byte identity only. MSAA forced off before target construction; DPR1. Heavy full URLs use supplied lite twins when missing; every alias/missing resource is listed.'};
const save=()=>fs.writeFileSync(path.join(out,'run.json'),JSON.stringify(run,null,2));save();
const {chromium}=await import(process.env.PW_PATH||'/usr/local/lib/node_modules/playwright-core/index.mjs');
let stop=false,sharedBrowser;
for(const [name,tree,tier,profile,on]of plan){
 const dir=path.join(out,name);fs.mkdirSync(dir,{recursive:true});
 const result={name,tree,tier,profile,on,phase:'launch',pageerrors:[],consoleErrors:[],warnings:[],requests:[],aliases:[],identity:[],counts:[],gallery:[],consoleInfo:[],pass:false};run.boots.push(result);
 const checkpoint=phase=>{if(phase)result.phase=phase;fs.writeFileSync(path.join(dir,'summary.json'),JSON.stringify(result,null,2));save();};
 let browser,context,server,monitor;
 const watchdog=setTimeout(()=>{result.fatal='boot deadline 35 min';checkpoint('timeout');browser?.close().catch(()=>{});},35*60000);
 try{
  server=http.createServer((req,res)=>{
   const rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname),parts=rel.split('/');
   if(parts.includes('..')){res.writeHead(403).end();return;}
   let file=path.join(tree,rel==='/'?'index.html':rel.slice(1));
   // Explicit sparse snapshot: saved baseline sources, unchanged files from
   // root. Never infer a Git ancestor in the one-commit box snapshot.
   if(tree===base&&args.includes('--base-overlay')&&!fs.existsSync(file))file=path.join(root,rel==='/'?'index.html':rel.slice(1));
   if(/^\/assets(?:_lite)?\//.test(rel)){
    const same=path.join(assetRoot,rel.slice(1)),lite=path.join(assetRoot,rel.replace(/^\/assets\//,'/assets_lite/').slice(1));
    if(fs.existsSync(same))file=same;else if(fs.existsSync(lite)){file=lite;result.aliases.push({url:rel,file:path.relative(assetRoot,lite)});}
   }
   if(!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404).end();return;}
   res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');res.setHeader('Cache-Control','no-store');
   if(rel==='/lib/three.core.js'||rel==='/lib/three.module.js'){
    let s=`globalThis.__xb4hEngineRandom ??= (()=>{let seed=${seed};return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);})();\n`+fs.readFileSync(file,'utf8').replaceAll('Math.random()','globalThis.__xb4hEngineRandom()');
    if(rel==='/lib/three.core.js'&&args.includes('--freeze-dt'))s+='\nClock.prototype.getDelta=()=>0;Timer.prototype.getDelta=()=>0;\n';
    if(rel==='/lib/three.module.js')s+='\nObject.defineProperty(WebGLRenderTarget.prototype,"samples",{configurable:true,get(){return 0;},set(value){}});\n';
    res.end(s);return;
   }
   if(args.includes('--trace-rng')&&rel.startsWith('/js/')&&rel.endsWith('.js')){
    const original=fs.readFileSync(file,'utf8');
    const source=original.replaceAll('Math.random()',(_match,offset)=>`globalThis.__xb4hTraceRandom(Math.random(),${JSON.stringify(rel+':'+(original.slice(0,offset).split('\n').length))})`);
    res.end(source);return;
   }
   fs.createReadStream(file).pipe(res);
  });
  await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
  browser=sharedBrowser??await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-networking','--disable-component-update','--no-first-run','--disable-sync','--disable-features=Translate,MediaRouter,OptimizationHints','--mute-audio','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});
  if(args.includes('--one-process'))sharedBrowser=browser;
  const browserSession=await browser.newBrowserCDPSession();
  result.process={node:process.pid,browser:(await browserSession.send('SystemInfo.getProcessInfo')).processInfo.filter(p=>p.type==='browser').map(p=>p.id),version:browser.version()};await browserSession.detach();
  const phone=profile==='T2M';context=await browser.newContext({viewport:{width:phone?390:width,height:phone?Number(arg('phone-height',540)):height},deviceScaleFactor:1,serviceWorkers:'block',isMobile:phone,hasTouch:phone,reducedMotion:args.includes('--stable-start')?'reduce':'no-preference'});
  await context.addInitScript(({exhaustive,initialSeed})=>{
   // Existing main/warmup QA contract, not a production warmer change. Avoid
   // comparing two differently expired 1.5s material warm-up rosters.
   if(exhaustive)window.__xb10NativeClock={parityActive:true,now:performance.now.bind(performance)};
   let seed=initialSeed,engine=initialSeed;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);globalThis.__xb4hEngineRandom=()=>((engine=(Math.imul(engine,1664525)+1013904223)>>>0)/4294967296);
   globalThis.__xb4hRng={};globalThis.__xb4hTraceRandom=(value,file)=>{const row=__xb4hRng[file]??={count:0,hash:2166136261,first:[]};row.count++;row.hash=Math.imul(row.hash^Math.floor(value*4294967296),16777619)>>>0;if(row.first.length<8)row.first.push(value);return value;};
   const OriginalDate=Date;window.__xb4hClock={ms:OriginalDate.UTC(2026,10,6,3)};
   globalThis.Date=class extends OriginalDate{constructor(...a){super(...(a.length?a:[__xb4hClock.ms]));}static now(){return __xb4hClock.ms;}};
   // golden_hook also needs a progressing wall clock for its finite stream
   // gate. Gameplay remains on the stubbed __xb4hClock above; this small QA
   // facade deliberately omits advance(), so golden captures use the existing
   // frame scheduler without changing gameplay time.
   globalThis.__goldenClock={wallNow:()=>OriginalDate.now(),resume(){},hold(){},withVisual(fn){return fn();},state:()=>({held:false,ms:performance.now()})};
   const raf=requestAnimationFrame.bind(window),caf=cancelAnimationFrame.bind(window),pending=new Map();let seq=0,paused=false;
   window.requestAnimationFrame=fn=>{const id=++seq,item={fn,native:null};pending.set(id,item);if(!paused)item.native=raf(t=>{if(!paused){pending.delete(id);fn(t);}});return id;};
   window.cancelAnimationFrame=id=>{const item=pending.get(id);if(item?.native)caf(item.native);pending.delete(id);};
   window.__xb4hFrames={pause(){paused=true;for(const item of pending.values())if(item.native)caf(item.native);},resume(){if(!paused)return;paused=false;for(const[id,item]of pending)item.native=raf(t=>{if(!paused){pending.delete(id);item.fn(t);}});}};
  },{exhaustive:args.includes('--exhaustive'),initialSeed:seed});
  const page=await context.newPage();page.setDefaultTimeout(240000);
  page.on('pageerror',e=>{result.pageerrors.push(e.stack||String(e));checkpoint();});
  page.on('console',m=>{if(m.type()==='log'||m.type()==='info'){if(result.consoleInfo.length<200){result.consoleInfo.push(m.text().slice(0,500));checkpoint();}}if(m.type()==='error'){result.consoleErrors.push(m.text());checkpoint();}else if(m.type()==='warning'&&result.warnings.length<120){result.warnings.push(m.text());checkpoint();}});
  page.on('response',r=>{if(r.status()>=400){result.requests.push({url:r.url().replace(origin,''),status:r.status()});checkpoint();}});
  page.on('requestfailed',r=>{result.requests.push({url:r.url().replace(origin,''),error:r.failure()?.errorText});checkpoint();});
  const qs=new URLSearchParams({qa:'1',qaTier:String(tier),quality:'lite',perfstatic:'1',timefreeze:'1',time:'10',weather:'clear',traffic:'off',aq:'0',server:'off',seed:String(seed)});
  if(on)qs.set('gfx2','sky,light,weather');if(profile==='T2M')qs.set('qaProfile','T2M');
  result.url='/index.html?'+qs;checkpoint('boot');await page.goto(origin+result.url,{waitUntil:'domcontentloaded',timeout:300000});
  monitor=setInterval(()=>{page.evaluate(()=>{const h=window.__hp,info=h?.gfx?.xb4?.info?.();return {hp:!!h,loading:document.getElementById('startBtn')?.className,programs:h?.renderer?.info.programs.length,timing:h?.timing??null,xb4:info?{firstCompile:info.firstCompile,warmState:info.warmState,draws:info.draws,compiled:info.materialPatches.compiled,clouds:info.sky?.clouds}:null};}).then(state=>{result.monitor=state;(result.startup??=[]).push({at:new Date().toISOString(),...state});checkpoint();}).catch(()=>{});},30000);
  async function rejectBootFailure(){if(await page.locator('#bootLoopDialog').count()){
   const failure=await page.evaluate(async()=>{try{await import('/js/main.js');return {message:document.getElementById('bootLoopDialog')?.innerText};}catch(error){return {message:error.message,stack:error.stack};}});
   result.bootFailure=failure;throw Error('Game boot failed: '+(failure.stack||failure.message));
  }}
  await page.waitForFunction(()=>document.getElementById('bootLoopDialog')||window.__hp?.teleport,null,{timeout:900000});await rejectBootFailure();checkpoint('hp ready');
  await page.waitForFunction(()=>document.getElementById('bootLoopDialog')||!document.getElementById('startBtn')?.classList.contains('loading'),null,{timeout:900000});await rejectBootFailure();checkpoint('world ready');
  if(args.includes('--stable-start')){
   checkpoint('settle before Start');
   result.beforeStart=await page.evaluate(async()=>{
    __xb4hFrames.resume();const fonts=await Promise.race([document.fonts.ready.then(()=>true),new Promise(r=>setTimeout(()=>r(false),30000))]);
    await __hp.world.lmProc?.done;__xb4hFrames.pause();
    const a=await import('/js/assets.js');let quiet=0,ticks=0;
    while(quiet<50&&ticks++<1500){a.updateAssets(1/30,__hp.pState.pos);a.pumpAssetUploads(8);quiet=a.assetsBusy()?0:quiet+1;await new Promise(r=>setTimeout(r,20));}
    __xb4hFrames.resume();return {fonts,landmarks:__hp.world.lmProc?.pending,assetQuiet:quiet>=50,ticks,parityWarmup:__hp.parityWarmup??null};
   });
  }
  result.readyPrograms=await programs('ready');
  // Arm BEFORE Start: retaining only surviving programs or waiting three
  // seconds misses creation/disposal and the first playable frame's compiles.
  await page.evaluate(()=>{
   const h=__hp,list=h.renderer.info.programs,push=list.push;window.__xb4hEnvironment=h.scene.environment;window.__xb4hCompiles=[];
   list.push=function(...values){for(const p of values)__xb4hCompiles.push({id:p.id,name:p.name,cacheKey:p.cacheKey,vertex:h.renderer.getContext().getShaderSource(p.vertexShader),fragment:h.renderer.getContext().getShaderSource(p.fragmentShader)});return push.apply(this,values);};
  });
  await page.evaluate(()=>{document.querySelector('#appearanceChoice button[data-gender="male"]')?.click();const b=document.getElementById('mpSolo');if(b&&!b.disabled&&getComputedStyle(b).display!=='none')b.click();else document.getElementById('startBtn')?.click();});
  await page.waitForFunction(()=>document.getElementById('titleScreen')?.classList.contains('hidden'),null,{timeout:300000});await page.waitForTimeout(3000);clearInterval(monitor);checkpoint('started +3s');
  result.renderer=await page.evaluate(()=>{const h=__hp,gl=h.renderer.getContext();return {tier:h.tier,gpu:h.gpu,viewport:[h.renderer.domElement.width,h.renderer.domElement.height],msaa:h.post.scenePass?.sceneRT.samples??0,antialias:gl.getContextAttributes().antialias,profile:h.gfx?.profile??null};});
  async function programs(label){
   const sources=await page.evaluate(()=>{const r=__hp.renderer,gl=r.getContext(),owners=new Map();__hp.scene.traverse(o=>{for(const m of [o.material].flat().filter(Boolean))for(const p of r.properties.get(m).programs?.values()??[]){if(!owners.has(p))owners.set(p,[]);owners.get(p).push({object:o.name,parent:o.parent?.name,material:m.name,type:m.type,blending:m.blending,ownBlend:Object.getOwnPropertyDescriptor(m,'blending')?.value,transparent:m.transparent,version:m.version,key:m.customProgramCacheKey()});}});return r.info.programs.map(p=>({id:p.id,name:p.name,cacheKey:p.cacheKey,owners:owners.get(p)??[],vertex:gl.getShaderSource(p.vertexShader),fragment:gl.getShaderSource(p.fragmentShader)})).sort((a,b)=>a.cacheKey.localeCompare(b.cacheKey));});
   fs.writeFileSync(path.join(dir,label+'.sources.json.gz'),gzipSync(JSON.stringify(sources)));
   const shadowKeys=await page.evaluate(()=>__hp.gfx?.xb4?.info().shadowProgramKeys??[]);
   const rows=sources.map(({vertex,fragment,...p})=>({...p,vertexSha256:hash(vertex??''),fragmentSha256:hash(fragment??''),complete:!!vertex&&!!fragment,xb4Owned:shadowKeys.includes(p.cacheKey)||/gfx4[abcd]_|gfx2:xb4|XB4H/.test(p.cacheKey+' '+p.name+' '+vertex+' '+fragment)}));
   fs.writeFileSync(path.join(dir,label+'.programs.json'),JSON.stringify(rows,null,1));return rows;
  }
  result.startPrograms=await programs('start');
  if(args.includes('--boot-shot')){
   const shot=await page.evaluate(()=>{const h=__hp,c=h._aerialCam||h.camera;__xb4hFrames.pause();if(h.post.composer){h.post.scenePass.camera=c;h.post.composer.render(0);}else h.renderer.render(h.scene,c);return {png:h.renderer.domElement.toDataURL('image/png'),hours:h.dayNight.hours,weather:h.weather.rendered?.state,player:h.pState.pos.toArray(),camera:c.matrixWorld.toArray(),projection:c.projectionMatrix.toArray()};});
   const bytes=Buffer.from(shot.png.split(',')[1],'base64');fs.writeFileSync(path.join(dir,'boot.png'),bytes);delete shot.png;result.bootShot={at:'Start +3s',file:'boot.png',sha256:hash(bytes),...shot};
   await page.evaluate(()=>__xb4hFrames.resume());checkpoint();
  }
  result.descriptors=await page.evaluate(async()=>{const T=await import('/lib/three.module.js');return Object.fromEntries(['MeshLambertMaterial','MeshPhongMaterial','MeshStandardMaterial','MeshPhysicalMaterial'].map(n=>[n,Object.fromEntries(Object.entries(Object.getOwnPropertyDescriptors(T[n].prototype)).map(([k,d])=>[k,Object.fromEntries(Object.entries(d).map(([p,v])=>[p,typeof v==='function'?v.toString():v]))]))]));});
  if(args.includes('--trace-state')){const state=await page.evaluate(async()=>{const {sceneState}=await import('/tools/qa/gfx/xb4hfu_state.mjs');return sceneState(__hp);});fs.writeFileSync(path.join(dir,'start.scene.json.gz'),gzipSync(JSON.stringify(state)));}
  result.infoAtStart=await page.evaluate(()=>__hp.gfx?.xb4?.info()??null);checkpoint();
  await page.evaluate(async()=>{
   const h=__hp;for(const name of ['Timer','Clock'])if(h.THREE?.[name])h.THREE[name].prototype.getDelta=()=>0;h.pinQuality(true);h.traffic.setEnabled(false);h.camOcclusion(false);h.dayNight.frozen=true;h.player.group.visible=false;
   const [{surfaceY,groundHeightNoDeck},{updateHorizon},{beginSplit}]=await Promise.all([import('/js/world.js'),import('/js/horizon.js'),import('/js/gfx/subsys.js')]);
   const hide=()=>{h.player.group.visible=false;if(h.player.blob)h.player.blob.visible=false;h.scene.traverse(o=>{if(o.name==='npc4_local'||/^props_people(?:_|$)/.test(o.name))o.visible=false;});for(const a of h.npc4?.actors??[]){const n=a.namedRef;for(const o of [n?.rig?.group,n?.sprite,n?.board])if(o)o.visible=false;}};
   const cam=()=>h._aerialCam||h.camera;
   function place(v,hour,state){__xb4hFrames.pause();h.setTime(hour/24);h.weather.force(state,true);h.aerialOff();if(v.kind==='aerial')h.aerial(v.x,v.z,v.half||400,v.alt||1200);else if(v.kind==='pano')h.teleport(v.X,v.Z,-v.h*Math.PI/180,v.pitch??.02,.1);else h.teleport(v.x,v.z,v.yaw??0,v.pitch??.1,v.dist??8);
    const camera=cam();camera.updateMatrixWorld(true);updateHorizon(camera,h.scene,groundHeightNoDeck,null,camera.far===90000,h.dayNight.clearAirFogDensity);hide();
    return {player:h.pState.pos.toArray(),position:camera.position.toArray(),quaternion:camera.quaternion.toArray(),world:camera.matrixWorld.toArray(),projection:camera.projectionMatrix.toArray(),near:camera.near,far:camera.far,surfaceY:surfaceY(h.pState.pos.x,h.pState.pos.z,h.pState.pos.y)};
   }
   async function settle(){
    __xb4hFrames.resume();let previous='',same=0;const samples=[];
    for(let i=0;i<120&&same<3;i++){await new Promise(r=>setTimeout(r,1000));const atlas=h.world.shopSignAtlas;for(let j=0;atlas&&j<24;j++){atlas.update(h.renderer,cam());if(atlas.stats.pending===0&&atlas.stats.required===atlas.stats.resident)break;await new Promise(r=>setTimeout(r,0));}const a=await import('/js/assets.js'),s=h.world.shopSignAtlas?.stats,state={busy:a.assetsBusy(),lm:h.world.lmProc?.pending??0,sign:s?{pending:s.pending,required:s.required,resident:s.resident}:null,memory:{...h.renderer.info.memory}};samples.push(state);const stamp=JSON.stringify(state);same=!state.busy&&!state.lm&&(!state.sign||state.sign.pending===0&&state.sign.required===state.sign.resident)&&stamp===previous?same+1:0;previous=stamp;}
    __xb4hFrames.pause();return {stable:same>=3,samples};
   }
   async function draw(pose,measure=false){
    __xb4hFrames.pause();const camera=cam();h.pState.pos.fromArray(pose.player);h.pState.vy=0;camera.position.fromArray(pose.position);camera.quaternion.fromArray(pose.quaternion);camera.near=pose.near;camera.far=pose.far;camera.projectionMatrix.fromArray(pose.projection);camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();camera.updateMatrixWorld(true);
    const priorNow=performance.now.bind(performance);Object.defineProperty(performance,'now',{configurable:true,value:()=>1000000000});
    const r=h.renderer,oldAuto=r.info.autoReset;let split,ownRender,packed={calls:0,triangles:0};
    try{
     const w=h.weather.update();h.weather.visuals(camera);h.dayNight.update(100,h.pState.pos,camera);h.dayNight.bakeEnv();h.world.updateDynMatrices();(await import('/js/weather.js')).WEATHER_SURFACE_U.time.value=0;hide();
     if(measure){r.info.autoReset=false;r.info.reset();split=beginSplit(h.scene,r);ownRender=r.render;r.render=function(sc,c){const rt=r.getRenderTarget(),before={...r.info.render},value=ownRender.call(this,sc,c);if(rt?.texture?.name?.startsWith('gfx4b.')){packed.calls+=r.info.render.calls-before.calls;packed.triangles+=r.info.render.triangles-before.triangles;}return value;};}
     const render=()=>{r.shadowMap.needsUpdate=true;if(h.post.composer){h.post.scenePass.camera=camera;h.post.composer.render(0);}else r.render(h.scene,camera);};render();
     const png=r.domElement.toDataURL('image/png'),sums={callsMain:0,callsShadow:packed.calls,trisMain:0,trisShadow:packed.triangles};
     if(split)for(const row of Object.values(split.finish()))for(const k of Object.keys(sums))sums[k]+=row[k];
     const error=Math.max(...camera.matrixWorld.elements.map((v,i)=>Math.abs(v-pose.world[i]))),projectionError=Math.max(...camera.projectionMatrix.elements.map((v,i)=>Math.abs(v-pose.projection[i])));
     return {png,state:{hours:h.dayNight.hours,weather:{state:w.state,cloud:w.cloud,precipitation:w.precipitation,wetness:w.wetness,fog:w.fog},camera:camera.matrixWorld.toArray(),projection:camera.projectionMatrix.toArray(),exposure:r.toneMappingExposure,error,projectionError},counts:measure?{...sums,callsTotal:r.info.render.calls,trisTotal:r.info.render.triangles,programs:r.info.programs.length}:null};
    }finally{split?.finish();if(ownRender)r.render=ownRender;r.info.autoReset=oldAuto;Object.defineProperty(performance,'now',{configurable:true,value:priorNow});}
   }
   window.__xb4hQA={place,settle,draw,hide};
  });
  async function capture(v,hour,state='clear',identity=true){
   checkpoint('view '+v.id+' '+hour);
   const pose=await page.evaluate(({v,hour,state})=>__xb4hQA.place(v,hour,state),{v,hour,state});
   const settled=await page.evaluate(()=>__xb4hQA.settle());
   if(args.includes('--trace-state')&&identity&&(arg('state-views')?.split(',').includes(v.id)??result.identity.length===0)){const state=await page.evaluate(async()=>{const {sceneState}=await import('/tools/qa/gfx/xb4hfu_state.mjs');return sceneState(__hp);});fs.writeFileSync(path.join(dir,`h${hour}-${v.id}.scene.json.gz`),gzipSync(JSON.stringify(state)));}
   const first=await page.evaluate(p=>__xb4hQA.draw(p,true),pose),bytes=Buffer.from(first.png.split(',')[1],'base64'),pixels=decodePng(bytes),id=`h${hour}-${v.id}`;
   if(identity){const second=await page.evaluate(p=>__xb4hQA.draw(p),pose),again=decodePng(Buffer.from(second.png.split(',')[1],'base64'));const floor=comparePixels(pixels,again);fs.writeFileSync(path.join(dir,id+'.rgba.gz'),gzipSync(pixels.data));result.identity.push({id,file:id+'.rgba.gz',width:pixels.width,height:pixels.height,sha256:hash(pixels.data),floor,pose,state:first.state,settled});}
   else result.counts.push({id,hour,weather:state,...first.counts,state:first.state,settled});
   if(args.includes('--snapshots'))fs.writeFileSync(path.join(dir,id+'.png'),bytes);
   checkpoint();
  }
  if(!on&&!args.includes('--no-identity')){for(const v of views.filter(v=>!identityViews||identityViews.includes(v.id)))await capture(v,10);for(const v of views.slice(0,6).filter(v=>!identityViews||identityViews.includes(v.id)))await capture(v,21);}
  if(args.includes('--hotspot')){
   checkpoint('fixed hotspot');
   const view={id:'hotspot',x:25,z:60,yaw:Math.atan2(25,60),pitch:.1,dist:14};
   const pose=await page.evaluate(v=>__xb4hQA.place(v,21,'clear'),view);
   const settled=await page.evaluate(()=>__xb4hQA.settle());
   // Keep actual vehicles at their deterministic frozen-clock positions.
   await page.evaluate(()=>{__hp.traffic.setEnabled(true);__hp.traffic.update(0,0,__hp.pState.pos,__hp.camera.position,__hp.camera);});
   const shot=await page.evaluate(p=>__xb4hQA.draw(p,true),pose);
   fs.writeFileSync(path.join(dir,'hotspot.png'),Buffer.from(shot.png.split(',')[1],'base64'));delete shot.png;result.hotspot={view,pose,settled,...shot};checkpoint();
  }
  checkpoint('drive 60s');
  const beforeDrive=await programs('before_drive'),oldKeys=new Set(result.readyPrograms.map(p=>p.cacheKey));
  const driveStart=Date.now();result.drive=[];
  for(let i=0;i<(args.includes('--no-drive')?0:8);i++){
   const v=views[i*3%views.length],hour=[10,17+20/60,21,5.75][i%4],state=['clear','showers','thunderstorm','fog'][i%4];
   await page.evaluate(({v,hour,state})=>{__xb4hClock.ms+=7500;__xb4hQA.place(v,hour,state);__xb4hFrames.resume();},{v,hour,state});await page.waitForTimeout(7500);
   result.drive.push({view:v.id,hour,state});checkpoint();
  }
  result.driveWallMs=Date.now()-driveStart;await page.evaluate(()=>__xb4hFrames.pause());
  const afterDrive=await programs('after_drive');result.latePrograms=afterDrive.filter(p=>!oldKeys.has(p.cacheKey));result.beforeDrivePrograms=beforeDrive.length;
  const ownedKeys=await page.evaluate(()=>__hp.gfx?.xb4?.info().shadowProgramKeys??[]);
  const events=await page.evaluate(()=>__xb4hCompiles);fs.writeFileSync(path.join(dir,'late_creation.sources.json.gz'),gzipSync(JSON.stringify(events)));
  result.lateCreationEvents=events.map(({vertex,fragment,...p})=>({...p,vertexSha256:hash(vertex??''),fragmentSha256:hash(fragment??''),xb4Owned:ownedKeys.includes(p.cacheKey)||/gfx4[abcd]_|gfx2:xb4|XB4H/.test(p.cacheKey+' '+p.name+' '+vertex+' '+fragment)}));
  result.ownedLatePrograms=result.lateCreationEvents.filter(p=>p.xb4Owned);
  for(const [i,hour,state]of (args.includes('--no-counts')?[]:[[0,10,'clear'],[7,21,'clear'],[2,21,'showers']]))await capture(views[i],hour,state,false);
  if(args.includes('--opera')){
   checkpoint('opera comparison');
   await page.evaluate(async data=>{const hook=await import('/js/gfx/golden_hook.js');hook.install(__hp).load(data);__xb4hFrames.resume();await __hp.golden.apply('C1','variant','walk');},golden);
   const settled=await page.evaluate(()=>__hp.golden.settle({timeoutMs:90000,minFrames:6,stableFrames:3}));
   const shot=await page.evaluate(()=>{__xb4hFrames.pause();const h=__hp,c=h._aerialCam||h.camera;h.world.updateDynMatrices();const draw=()=>{if(h.post.composer){h.post.scenePass.camera=c;h.post.composer.render(0);}else h.renderer.render(h.scene,c);};draw();return {png:h.renderer.domElement.toDataURL('image/png'),state:h.golden.state(),light:h.gfx?.xb4?.info().light};});
   fs.writeFileSync(path.join(dir,'opera_21.png'),Buffer.from(shot.png.split(',')[1],'base64'));delete shot.png;result.opera={...shot,settled};checkpoint();
   if(on){
    const controls=await page.evaluate(()=>{
     const h=__hp,c=h._aerialCam||h.camera,bloom=h.bloomPass,render=bloom?.render;
     // Same frame/camera/exposure, isolate bloom without changing its source.
     if(bloom)bloom.render=()=>{};
     try{h.post.scenePass.camera=c;h.post.composer.render(0);return {withoutBloom:h.renderer.domElement.toDataURL('image/png')};}
     finally{if(bloom)bloom.render=render;}
    });
    fs.writeFileSync(path.join(dir,'opera_21_nobloom.png'),Buffer.from(controls.withoutBloom.split(',')[1],'base64'));
   }
  }
  if(on&&profile!=='T1'&&!args.includes('--no-gallery')){
   checkpoint('golden setup');if(args.includes('--gallery-width'))await page.setViewportSize({width:Number(arg('gallery-width')),height:Number(arg('gallery-height','360'))});await page.evaluate(async data=>{const hook=await import('/js/gfx/golden_hook.js');hook.install(__hp).load(data);__xb4hFrames.resume();},golden);
   const shots=[['C1','main'],['C1','variant'],['C3','main'],['C4','main'],['C4','variant'],['C4','variant','jun20'],['C5','main'],['C6','variant'],['C8','main']];
   for(const [scene,condition,pin]of shots){
    checkpoint('golden '+scene+' '+condition+' '+(pin??'filed'));
    const setup=await page.evaluate(async({scene,condition,pin})=>{__xb4hFrames.resume();const h=__hp,entry=h.golden.list().find(s=>s.id===scene),camera='walk'in entry.cameras?'walk':Object.keys(entry.cameras)[0];const state=await h.golden.apply(scene,condition,camera);if(pin)h.world.trees.setDate(6,20);return {camera,state};},{scene,condition,pin});
    const settled=await page.evaluate(()=>__hp.golden.settle({timeoutMs:90000,minFrames:6,stableFrames:3}));
    const filename=scene+'_'+condition+(pin?'_'+pin:'')+'_'+profile+'.png';
    const png=await page.evaluate(()=>{__xb4hFrames.pause();const h=__hp,c=h._aerialCam||h.camera;h.world.updateDynMatrices();if(h.post.composer){h.post.scenePass.camera=c;h.post.composer.render(0);}else h.renderer.render(h.scene,c);return h.renderer.domElement.toDataURL('image/png');});
    const bytes=Buffer.from(png.split(',')[1],'base64'),pixels=decodePng(bytes);let nonblack=0;for(let i=0;i<pixels.data.length;i+=4)if(pixels.data[i]||pixels.data[i+1]||pixels.data[i+2])nonblack++;
    if(nonblack<pixels.width*pixels.height*.001)throw Error('Blank golden capture '+filename);
    fs.writeFileSync(path.join(dir,filename),bytes);
    result.gallery.push({file:filename,scene,condition,pin:pin?'2026-06-20':'as filed',...setup,settled,date:await page.evaluate(()=>__hp.world.trees.getDate())});checkpoint();
   }
  }
  const allEvents=await page.evaluate(()=>__xb4hCompiles);fs.writeFileSync(path.join(dir,'all_late_creation.sources.json.gz'),gzipSync(JSON.stringify(allEvents)));
  result.allLateCreationEvents=allEvents.map(({vertex,fragment,...p})=>({...p,vertexSha256:hash(vertex??''),fragmentSha256:hash(fragment??''),xb4Owned:ownedKeys.includes(p.cacheKey)||/gfx4[abcd]_|gfx2:xb4|XB4H/.test(p.cacheKey+' '+p.name+' '+vertex+' '+fragment)}));
  result.sourceProtocol={seed,freezeDt:args.includes('--freeze-dt'),exhaustive:args.includes('--exhaustive'),width,height,clockMs:Date.UTC(2026,10,6,3),baseOverlay:args.includes('--base-overlay')};
  result.ownedLateAtEnd=result.allLateCreationEvents.filter(p=>p.xb4Owned);result.programsAtEnd=await programs('end');
  result.rng=await page.evaluate(()=>__xb4hRng);result.infoAtEnd=await page.evaluate(()=>__hp.gfx?.xb4?.info()??null);result.assetFetch=await page.evaluate(()=>__hp.assetFetchLog?.()??null);result.environmentStable=await page.evaluate(()=>__hp.scene.environment===__xb4hEnvironment);
  result.diag=await page.evaluate(()=>({world:__hp.diag(),traffic:__hp.traffic.check(),npc4:__hp.npc4?.check()}));
  result.budget=await page.evaluate(async()=>{const {budgetFor}=await import('/js/gfx/budget.js');return budgetFor(__hp.gfx?.profile?.id??'T'+__hp.tier);});
  const lastAssets=new Map((result.assetFetch??[]).map(row=>['/'+row.url.replace(/^\//,''),row]));
  const brokenResources=result.requests.filter(r=>/\.(?:js|mjs|glb)(?:\?|$)/i.test(r.url)&&!(r.error==='net::ERR_ABORTED'&&/\.glb(?:\?|$)/i.test(r.url)&&lastAssets.get(r.url.split('?')[0])?.error===null));
  result.brokenResources=brokenResources;result.failedLastGlb=[...lastAssets.values()].filter(row=>row.error);
  result.criteria={pageerrors:result.pageerrors.length===0,consoleErrors:result.consoleErrors.length===0,resources:brokenResources.length===0,assets:result.failedLastGlb.length===0,environment:result.environmentStable,firstCompile:!on||result.infoAtStart?.firstCompile?.passed===true,ownedLate:result.ownedLateAtEnd.length===0,identity:result.identity.every(v=>v.settled.stable&&v.state.error===0&&v.state.projectionError===0)};
  result.failedCriteria=Object.entries(result.criteria).filter(([,passed])=>!passed).map(([name])=>name);
  result.pass=result.failedCriteria.length===0;
  checkpoint('complete');
 }catch(error){result.fatal=error.stack||String(error);checkpoint('failed');if(!on)stop=true;}
 finally{clearTimeout(watchdog);clearInterval(monitor);await context?.close().catch(()=>{});if(!sharedBrowser)await browser?.close().catch(()=>{});if(server)await new Promise(r=>server.close(r));checkpoint();}
 if(stop)break;
}
await sharedBrowser?.close();run.completed=new Date().toISOString();run.pass=run.boots.length===plan.length&&run.boots.every(b=>b.pass);save();console.log(JSON.stringify({pass:run.pass,boots:run.boots.map(({name,phase,pass,fatal,pageerrors,ownedLatePrograms})=>({name,phase,pass,fatal,pageerrors:pageerrors.length,ownedLate:ownedLatePrograms?.length??null}))},null,2));
process.exitCode=run.pass?0:1;
