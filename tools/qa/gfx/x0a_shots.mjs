// Deterministic colour/composition QA. One Chromium, no performance claims.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
const args=process.argv.slice(2), arg=(k,d)=>args.includes('--'+k)?args[args.indexOf('--'+k)+1]:d;
const tree=path.resolve(arg('tree','.')), assetTree=path.resolve(arg('assets-tree',tree));
const tier=+arg('tier','1'), out=path.resolve(arg('out','shots'));
const views=JSON.parse(fs.readFileSync(arg('views','tools/qa/views_std.json'),'utf8'));
const times=arg('times','10,21').split(',').map(Number), width=+arg('w','640'), height=+arg('h','360');
const ablations=arg('ablations','normal').split(','), seed=+arg('seed','160');
const rendererMode=arg('renderer','software'), assetMode=arg('asset-mode',rendererMode==='gpu'?'exact':'lite-alias');
const cameraPose=arg('camera-pose','teleport'), hideNPCs=args.includes('--hide-npcs');
if(!['software','gpu'].includes(rendererMode))throw Error('renderer must be software or gpu');
if(!(rendererMode==='gpu'?[2,3]:[1,3]).includes(tier))throw Error('software tiers: 1/3; real GPU tiers: 2/3');
if(!['exact','lite-alias'].includes(assetMode)||rendererMode==='gpu'&&assetMode!=='exact')throw Error('real GPU requires exact assets');
if(!['teleport','live'].includes(cameraPose))throw Error('camera-pose must be teleport or live (diagnosis only)');
if(args.includes('--resume'))throw Error('Fresh boots required: resume cannot establish parity');
if(fs.existsSync(path.join(out,'boot.json')))throw Error('Output already has boot.json; preserve each attempt in a new directory');
fs.mkdirSync(out,{recursive:true});
const boot={tree,assetTree,tier,seed,rendererMode,assetMode,cameraPose,hideNPCs,toolSHA256:createHash('sha256').update(fs.readFileSync(new URL(import.meta.url))).digest('hex'),views:[],console:[],pageerrors:[],requests:[],servedAssets:{},started:new Date().toISOString(),protocol:'X0aFFUFU-3',note:'Colour/composition only; no performance claims or noise subtraction. MSAA0; clear weather; fixed wall clock; perfstatic; teleport pose/projection restored before lighting/render; NPC visibility recorded at capture.'};
const save=()=>fs.writeFileSync(path.join(out,'boot.json'),JSON.stringify(boot,null,2));
save();
const mime={'.js':'text/javascript','.mjs':'text/javascript','.html':'text/html','.json':'application/json','.wasm':'application/wasm','.css':'text/css','.glb':'model/gltf-binary','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{
 let rel;try{rel=decodeURIComponent(new URL(req.url,'http://local').pathname);}catch{res.writeHead(400).end();return;}
 // Always serve the measurement helper from this tool, including for older trees.
 if(rel==='/__x0a_capture.mjs'){
  res.writeHead(200,{'Content-Type':'text/javascript','Cache-Control':'no-store'});
  res.end(fs.readFileSync(new URL('./x0a_capture.mjs',import.meta.url),'utf8'));return;
 }
 let file=path.resolve(tree,'.'+rel+(rel.endsWith('/')?'index.html':''));
 if(!file.startsWith(tree+path.sep)){res.writeHead(403).end();return;}
 if(/^\/assets(?:_lite)?\//.test(rel)){
  file=path.resolve(assetTree,'.'+rel);
  // The box supplies lite only. Alias from the first request, identically for all boots.
  if(assetMode==='lite-alias'&&rel.startsWith('/assets/')&&/\.glb(?:\.part\d+)?$/i.test(rel)){
   const lite=path.join(assetTree,'assets_lite',rel.slice('/assets/'.length));if(fs.existsSync(lite))file=lite;
  }
 }
 fs.stat(file,(err,st)=>{
  if(err||!st.isFile()){res.writeHead(404).end();return;}
  res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});
  if(rel==='/js/main.js'){
   // Disable scene MSAA before warm compilation, not just after Start.
   const src=fs.readFileSync(file,'utf8');const anchor='samples: GFX.msaa';
   if(!src.includes(anchor)){res.end(src);return;}
   res.end(src.replace(anchor,'samples: 0'));return;
  }
  if(/^\/lib\/three\.(module|core)\.js$/.test(rel)){
   // UUID/engine bookkeeping must not consume the game seed differently between releases.
   // Serve-only QA transformation, never write vendor sources.
   const src=fs.readFileSync(file,'utf8').replaceAll('Math.random()', 'globalThis.__x0aEngineRandom()');
   res.end(`globalThis.__x0aEngineRandom ??= (()=>{let s=${seed};return ()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);})();\n`+src);return;
  }
  if(/^\/assets(?:_lite)?\//.test(rel))boot.servedAssets[rel]={path:path.relative(assetTree,file),bytes:st.size};
  fs.createReadStream(file).pipe(res);
 });
});
await new Promise(r=>server.listen(+arg('port','8178'),'127.0.0.1',r));
const {chromium}=await import(process.env.PW_PATH||(rendererMode==='gpu'?(await import('../pw.mjs')).PW_URL:'/usr/local/lib/node_modules/playwright-core/index.mjs'));
let browser,releaseGpu,gpuArgs=[];
const watchdog=setTimeout(()=>{boot.fatal='tour timeout 100 minutes';save();browser?.close();server.close();},100*60e3);
try{
 if(rendererMode==='gpu'){
  if(!process.env.CHROME_PATH)throw Error('Real GPU requires an explicit CHROME_PATH');
  const {acquireGpu,gpuChromeArgs}=await import('../gpulock.mjs');releaseGpu=await acquireGpu('X0aFFUFU shots');gpuArgs=gpuChromeArgs();
 }
 browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,timeout:180000,args:['--no-sandbox','--disable-dev-shm-usage',...(rendererMode==='software'?['--use-angle=swiftshader','--enable-unsafe-swiftshader']:gpuArgs),'--disable-background-networking','--disable-component-update','--no-first-run','--disable-sync','--disable-features=Translate,MediaRouter,OptimizationHints','--mute-audio','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});
 const ctx=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,serviceWorkers:'block',hasTouch:args.includes('--phone'),isMobile:args.includes('--phone'),...(args.includes('--phone')?{userAgent:'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Mobile Safari/537.36'}:{})});
 await ctx.addInitScript(({seed})=>{
  let s=seed;Math.random=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);
  const NativeDate=Date,epoch=Date.UTC(2026,10,5,3);
  globalThis.Date=class extends NativeDate{constructor(...a){super(...(a.length?a:[epoch]));}static now(){return epoch;}};
  const raf=requestAnimationFrame.bind(window),caf=cancelAnimationFrame.bind(window),pending=new Map();let next=0,paused=false;
  window.requestAnimationFrame=cb=>{const id=++next;const item={cb,native:null};pending.set(id,item);if(!paused)item.native=raf(t=>{if(!paused){pending.delete(id);cb(t);}});return id;};
  window.cancelAnimationFrame=id=>{const item=pending.get(id);if(item?.native)caf(item.native);pending.delete(id);};
  window.__x0aFrames={pause(){paused=true;for(const item of pending.values())if(item.native)caf(item.native);},resume(){if(!paused)return;paused=false;for(const [id,item]of pending){item.native=raf(t=>{if(!paused){pending.delete(id);item.cb(t);}});}}};
 },{seed});
 const page=await ctx.newPage();page.setDefaultTimeout(240000);
 globalThis.x0aPage=page;
 boot.phase='boot';save();
 page.on('console',m=>{if(['error','warning'].includes(m.type())){boot.console.push({type:m.type(),text:m.text()});save();}});
 page.on('pageerror',e=>{boot.pageerrors.push(e.stack||String(e));save();});
 const pendingRequests=new Set();page.on('request',r=>pendingRequests.add(r));
 page.on('requestfinished',r=>pendingRequests.delete(r));
 page.on('requestfailed',r=>{pendingRequests.delete(r);boot.requests.push({url:r.url(),error:r.failure()?.errorText});});
 page.on('response',r=>{if(r.status()>=400)boot.requests.push({url:r.url(),status:r.status()});});
 const start=Date.now();
 await page.goto(`http://127.0.0.1:${server.address().port}/index.html?quality=lite&qa=1&qaTier=${tier}&time=${times[0]}&timefreeze=1&weather=clear&perfstatic=1&aq=0&labels=0`,{waitUntil:'domcontentloaded',timeout:300000});
 await page.waitForFunction(()=>!!window.__hp?.teleport,null,{timeout:900000});boot.hpReadyMs=Date.now()-start;save();
 await page.evaluate(()=>__hp.pinQuality(true));
 await page.waitForFunction(()=>!document.getElementById('startBtn')?.classList.contains('loading'),null,{timeout:900000});
 await page.evaluate(()=>{document.querySelector('#appearanceChoice button[data-gender="male"]')?.click();const b=document.getElementById('mpSolo');if(b&&!b.disabled&&getComputedStyle(b).display!=='none')b.click();else document.getElementById('startBtn')?.click();});
 await page.waitForFunction(()=>!document.getElementById('titleScreen')||document.getElementById('titleScreen').classList.contains('hidden'),null,{timeout:600000});
 if(args.includes('--diag')){const {checkHerokit}=await import(pathToFileURL(path.join(tree,'tools/check_herokit.mjs')).href);const {collectDiagnostics}=await import('./x0a_diagnostics.mjs');boot.diagnostics=await collectDiagnostics(page,await checkHerokit());save();}
 Object.assign(boot,await page.evaluate(async()=>{
  const hp=__hp,T=await import('/lib/three.module.js');hp.pinQuality(true);hp.traffic.setEnabled(false);hp.camOcclusion(false);hp.player.group.visible=false;hp.weather.force('clear',true);hp.dayNight.frozen=true;
  const sp=hp.post.scenePass;if(sp){sp.sceneRT.samples=0;sp.sceneRT.dispose();}
  // Save unmodified branch settings so every ablation starts from the same state.
  window.__x0aOriginal={tone:hp.renderer.toneMapping,space:hp.renderer.outputColorSpace,environment:hp.scene.environment};
  const gl=hp.renderer.getContext(),dbg=gl.getExtension('WEBGL_debug_renderer_info');
  return {REVISION:T.REVISION,actualTier:hp.tier,gpu:hp.gpu,glRenderer:dbg?gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL):null,glVendor:dbg?gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL):null,perfStatic:hp.perfStatic,programsAtStart:hp.renderer.info.programs.length,renderSetup:{canvasAntialias:gl.getContextAttributes().antialias,sceneSamples:sp?.sceneRT.samples??0,pixelRatio:hp.renderer.getPixelRatio(),width:hp.renderer.domElement.width,height:hp.renderer.domElement.height}};
 }));save();
 if(rendererMode==='gpu'&&(!boot.gpu||!boot.glRenderer||/swiftshader|llvmpipe|software|softpipe|unknown/i.test(boot.gpu+' '+boot.glRenderer)))throw Error('Real GPU required; software/unknown renderer rejected');
 if(boot.actualTier!==tier)throw Error('Requested tier was not applied');
 if(boot.renderSetup.canvasAntialias||boot.renderSetup.sceneSamples)throw Error('MSAA must be disabled in both tiers');
 if(args.includes('--landmarks')){
  // Reuse the actual tools/tour.mjs camera selection (ray/footprint/tree tests).
  // Only the browser launcher differs in the CPU box.
  const {parse,walk}=await import('../../gfx/patch_audit.mjs');
  const source=fs.readFileSync(path.resolve('tools/tour.mjs'),'utf8');let selector;
  walk(parse(source),n=>{if(n.type==='AssignmentExpression'&&n.left.name==='stops'&&n.right.type==='AwaitExpression')selector=n.right.argument.arguments?.[0];});
  if(!selector||selector.type!=='ArrowFunctionExpression')throw Error('tools/tour camera selector not found');
  const choose=Function('return ('+source.slice(selector.start,selector.end)+')')();
  const stops=await page.evaluate(choose,Math.max(1,+arg('candidates','6')));
  if(!stops.length)throw Error('No landmark tour stops');
  boot.tourStops=stops;views.splice(0,views.length,...stops.map(s=>({id:'tour_'+s.name,kind:'cam',x:s.x,z:s.z,yaw:s.yaw,pitch:s.pitch,dist:s.dist})));save();
 }
 for(const hour of times)for(const v of views){
  boot.phase='settle';boot.current={hour,view:v.id};save();
  const pose=await page.evaluate(async({v,hour})=>{
   // Resolve imports before teleport; awaiting a new dynamic import afterwards
   // allows physics/RAF to move the very pose we are trying to record.
   const [{surfaceY,groundHeightNoDeck},{updateHorizon}]=await Promise.all([import('/js/world.js'),import('/js/horizon.js')]);
   __x0aFrames.pause();const hp=__hp;hp.setTime(hour/24);hp.weather.force('clear',true);
   if(v.kind==='aerial')hp.aerial(v.x,v.z,v.half||400,v.alt||1200);
   else{hp.aerialOff();if(v.kind==='pano')hp.teleport(v.X,v.Z,-v.h*Math.PI/180,v.pitch??.02,.1);else hp.teleport(v.x,v.z,v.yaw??0,v.pitch??.1,v.dist??8);}
   hp.player.group.visible=false;hp.traffic.setEnabled(false);
   const camera=hp._aerialCam||hp.camera;camera.updateMatrixWorld(true);
   // Horizon near depends on camera altitude, so a saved matrix alone does not
   // lock AO/depth projection. Recompute the existing policy at the fixed pose.
   updateHorizon(camera,hp.scene,groundHeightNoDeck,null,camera.far===90000,hp.dayNight.clearAirFogDensity);
   const pose={player:hp.pState.pos.toArray(),position:camera.position.toArray(),quaternion:camera.quaternion.toArray(),matrixWorld:camera.matrixWorld.toArray(),projection:camera.projectionMatrix.toArray(),clip:{near:camera.near,far:camera.far},surfaceY:surfaceY(hp.pState.pos.x,hp.pState.pos.z,hp.pState.pos.y)};
   __x0aFrames.resume();return pose;
  },{v,hour});
  // Pending fetches, upload state, atlas residency and visible content all participate.
  let same=0,last='',state,samples=0;
  for(;samples<480&&same<4;samples++){
   await page.waitForTimeout(1000);
   state=await page.evaluate(async()=>{const hp=__hp,a=await import('/js/assets.js');const atlas=hp.world.shopSignAtlas;for(let i=0;atlas&&i<24;i++){atlas.update(hp.renderer,hp._aerialCam||hp.camera);if(atlas.stats.pending===0&&atlas.stats.required===atlas.stats.resident)break;await new Promise(r=>setTimeout(r,0));}const assets=a.assetLoadStats();const sign=hp.world.shopSignAtlas?.stats;return {memory:hp.renderer.info.memory,assets:assets.map(x=>[x.url,x.state]),busy:a.assetsBusy(),sign:sign?{required:sign.required,resident:sign.resident,pending:sign.pending}:null,cityx:hp.cityx?.stats?.(),landmarks:hp.world.lmProc?{pending:hp.world.lmProc.pending,complete:hp.world.lmProc.complete}:null,meshes:hp.scene.children.length};});
   const key=JSON.stringify(state),netBusy=[...pendingRequests].some(r=>/\.(?:glb|js|wasm|woff2)(?:\?|$)/.test(r.url()));
   const settled=!state.busy&&!netBusy&&(!state.landmarks||state.landmarks.complete)&&(!state.sign||state.sign.pending===0&&state.sign.required===state.sign.resident);
   same=settled&&key===last?same+1:0;last=key;
   boot.current={hour,view:v.id,samples,same,state,netBusy};save();
  }
  if(same<4){boot.unstable??=[];boot.unstable.push({hour,view:v.id,state});save();throw Error('Streaming did not settle: '+v.id);}
  for(const ablation of ablations){
   boot.phase='capture';boot.current.ablation=ablation;save();
   const result=await page.evaluate(async({hour,v,ablation,pose,cameraPose,hideNPCs})=>{
    __x0aFrames.pause();const hp=__hp,T=await import('/lib/three.module.js'),r=hp.renderer,sc=hp.scene,camera=hp._aerialCam||hp.camera;
    const {inspectCaptureTree}=await import('/__x0a_capture.mjs');
    window.__x0aCaptureMessages??=new Set();
    const captureSupport=await inspectCaptureTree(hp,{revision:T.REVISION,warn:message=>{if(!__x0aCaptureMessages.has(message)){__x0aCaptureMessages.add(message);console.warn(message);}}});
    camera.updateMatrixWorld(true);
    const beforeLock={player:hp.pState.pos.toArray(),vy:hp.pState.vy,camera:camera.matrixWorld.toArray(),projection:camera.projectionMatrix.toArray()};
    if(cameraPose==='teleport'){
     hp.pState.pos.fromArray(pose.player);hp.pState.vy=0;
     camera.position.fromArray(pose.position);camera.quaternion.fromArray(pose.quaternion);camera.updateMatrixWorld(true);
     camera.near=pose.clip.near;camera.far=pose.clip.far;
     camera.projectionMatrix.fromArray(pose.projection);camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    }
    const savedNow=performance.now.bind(performance);Object.defineProperty(performance,'now',{configurable:true,value:()=>1000000000});
    try{
     // Converge fog exactly; frozen hour still permits camera-dependent lighting/shadow fitting.
     hp.dayNight.update(100,hp.pState.pos,camera);hp.dayNight.bakeEnv();hp.world.updateDynMatrices();
     const weatherU=(await import('/js/weather.js')).WEATHER_SURFACE_U;weatherU.time.value=0;
     hp.player.group.visible=false;hp.traffic.setEnabled(false);
     // Hide render objects only, after RAF is paused. Do not toggle NPC controllers,
     // which would re-enable fallback people or alter collision/gameplay state.
     const hiddenNPCs=[];
     if(hideNPCs){
      sc.traverse(o=>{if(o.name==='npc4_local'||/^props_people(?:_|$)/.test(o.name)){o.visible=false;hiddenNPCs.push(o.name);}});
      const root=sc.getObjectByName('npc4_local');
      if(!root||!hp.npc4?.actors?.length)throw Error('Cannot verify hidden NPCs without NPC4 root/actors');
      for(const a of hp.npc4.actors){const n=a.namedRef;if(n)for(const o of [n.rig?.group,n.sprite,n.board])if(o){o.visible=false;hiddenNPCs.push('named:'+n.data.id+':'+o.type);}}
     }
     const lights=[];sc.traverse(o=>{if(o.isLight)lights.push({o,intensity:o.intensity});});
     const env=sc.environment,exposure=r.toneMappingExposure,tone=r.toneMapping,space=r.outputColorSpace;
     const mats=new Set();sc.traverse(o=>{for(const m of Array.isArray(o.material)?o.material:[o.material])if(m)mats.add(m);});
     const energies=new Map([...mats].filter(m=>m.isMeshLambertMaterial||m.isMeshPhongMaterial).map(m=>[m,{compile:m.onBeforeCompile,key:m.customProgramCacheKey}]));
     const final=hp.post.finalPass,bloom=hp.bloomPass,oldFinal=final?.enabled;
     if(ablation==='tone-off')r.toneMapping=T.NoToneMapping;
     else if(ablation==='linear-output')r.outputColorSpace=T.LinearSRGBColorSpace;
     else if(ablation==='final-off'&&final)final.enabled=false;
     else if(ablation==='lights-pi')for(const {o,intensity}of lights)o.intensity=intensity*Math.PI;
     else if(ablation==='lights-inv-pi')for(const {o,intensity}of lights)o.intensity=intensity/Math.PI;
     else if(ablation==='env-off')sc.environment=null;
     else if(ablation==='lambert-env-off')for(const [m,old]of energies){m.onBeforeCompile=function(sh,renderer){old.compile.call(this,sh,renderer);sh.fragmentShader=sh.fragmentShader.replace('#include <lights_fragment_maps>',T.ShaderChunk.lights_fragment_maps.replace('#if defined( STANDARD ) || defined( LAMBERT ) || defined( PHONG )','#if defined( STANDARD )'));};m.customProgramCacheKey=()=>old.key.call(m)+'|x0af-no-lambert-env';m.needsUpdate=true;}
     const render=()=>{r.shadowMap.needsUpdate=true;if(hp.post.composer){hp.post.scenePass.camera=camera;hp.post.composer.render(0);}else r.render(sc,camera);};
     render();render();
     const png=r.domElement.toDataURL('image/png');
     const poseError=Math.max(...camera.matrixWorld.elements.map((x,i)=>Math.abs(x-pose.matrixWorld[i])));
     const projectionError=Math.max(...camera.projectionMatrix.elements.map((x,i)=>Math.abs(x-pose.projection[i])));
     if(cameraPose==='teleport'&&poseError>1e-9)throw Error('Camera moved during capture: '+poseError);
     if(cameraPose==='teleport'&&projectionError>1e-9)throw Error('Projection moved during capture: '+projectionError);
     const snapshot={hour:hp.dayNight.hours,weather:hp.weather.rendered,exposure:r.toneMappingExposure,tone:r.toneMapping,output:r.outputColorSpace,camera:camera.matrixWorld.toArray(),projection:camera.projectionMatrix.toArray(),pose:{mode:cameraPose,canonical:pose,beforeLock,maxError:poseError,projectionError},captureSupport,npcVisibility:{hidden:hideNPCs,objects:hiddenNPCs,rootVisible:sc.getObjectByName('npc4_local')?.visible??null},lights:lights.map(({o})=>({type:o.type,color:o.color.toArray(),intensity:o.intensity})),passes:hp.post.composer?.passes.map(p=>({name:p.constructor.name,enabled:p.enabled})),environment:!!sc.environment,lambertMaterials:energies.size,ao:hp.post.scenePass?.aoEnabled??false,bloom:bloom?{enabled:bloom.enabled,strength:bloom.strength,threshold:bloom.threshold}:null};
     for(const {o,intensity}of lights)o.intensity=intensity;if(ablation==='lambert-env-off')for(const [m,old]of energies){m.onBeforeCompile=old.compile;m.customProgramCacheKey=old.key;m.needsUpdate=true;}
     sc.environment=env;r.toneMapping=tone;r.outputColorSpace=space;r.toneMappingExposure=exposure;if(final)final.enabled=oldFinal;
     return {png,snapshot};
    }finally{Object.defineProperty(performance,'now',{configurable:true,value:savedNow});}
   },{hour,v,ablation,pose,cameraPose,hideNPCs});
   const name=`t${tier}-h${String(hour).padStart(2,'0')}-${v.id}${ablation==='normal'?'':'-'+ablation}.png`;
   const bytes=Buffer.from(result.png.split(',')[1],'base64');fs.writeFileSync(path.join(out,name),bytes);
   const {createRequire}=await import('node:module');const sharp=createRequire(new URL('../../../server/package.json',import.meta.url))('sharp');const pixels=await sharp(bytes).stats();
   if(!pixels.channels.some(c=>c.stdev>1))throw Error('Blank canvas: '+name);
   boot.views.push({id:v.id,hour,ablation,file:name,sha256:createHash('sha256').update(bytes).digest('hex'),stable:true,pixels:pixels.channels.map(c=>({mean:c.mean,stdev:c.stdev})),samples,state,snapshot:result.snapshot});save();console.log(name);
  }
 }
 if(args.includes('--phone')){await page.screenshot({path:path.join(out,'phone-ui.png'),timeout:240000});boot.phone={width,height,orientation:width>height?'landscape':'portrait',ui:'phone-ui.png'};}
 if(args.includes('--audit')){const {auditRuntime}=await import(pathToFileURL(path.resolve('tools/gfx/patch_audit_runtime.mjs')).href);boot.audit=await page.evaluate(auditRuntime);}
 Object.assign(boot,await page.evaluate(()=>({programs:__hp.renderer.info.programs.length,memory:__hp.renderer.info.memory,assetFetch:__hp.assetFetchLog?.(),diag:__hp.diag(),traffic:__hp.traffic.check()})));
 boot.complete=boot.views.length===views.length*times.length*ablations.length;
 boot.compileClean=!boot.pageerrors.length&&!boot.console.some(m=>/THREE\.WebGLProgram: Shader Error|\[post\].*(?:khác|không tìm)|THREE\..*(?:deprecated|removed|renamed)/i.test(m.text))&&(!boot.audit||!boot.audit.misses.length&&!boot.audit.errors.length);
 if(!boot.compileClean)process.exitCode=1;
}catch(e){boot.fatal=String(e.stack||e);process.exitCode=1;}
finally{save();clearTimeout(watchdog);try{await browser?.close();}finally{releaseGpu?.();server.close();}}
