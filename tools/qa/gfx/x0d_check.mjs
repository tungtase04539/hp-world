// One Chromium process per invocation. SwiftShader: logic/images/counts only.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { pngPixels, comparePixels, edgeCrop } from './x0d_compare.mjs';
import { waitForIdle, initCaptureClock } from './x0dfu_state.mjs';
import { isHardwareGpu } from './x0dfu_gpu.mjs';

const args=process.argv.slice(2),get=(k,d)=>{const i=args.indexOf('--'+k);return i<0?d:args[i+1];};
const root=path.resolve(get('root',process.cwd())),assetRoot=path.resolve(get('assets-root','/work/repo'));
const mode=get('mode','off'),tier=get('tier','1'),phone=args.includes('--phone'),name=get('name',`${mode}-${phone?'phone':'t'+tier}`);
const deterministic=args.includes('--deterministic'),driveOnly=args.includes('--drive-only');
const pairedRef=get('paired-ref');
const pairedFirst=get('paired-first');
const pairedLimit=Number(get('paired-limit','30'));
const hardware=args.includes('--gpu');
const idleTimeoutMs=Number(get('idle-timeout-ms','180000'));
const bootTimeoutMs=Number(get('boot-timeout-ms','900000'));
const renderTimeoutMs=Number(get('render-timeout-ms','90000'));
const wallTimeoutMs=Number(get('wall-timeout-ms',pairedRef?'3600000':'2100000'));
for(const [key,value] of Object.entries({idleTimeoutMs,bootTimeoutMs,renderTimeoutMs,wallTimeoutMs}))if(!Number.isFinite(value)||value<=0)throw Error(`Invalid ${key}`);
if(pairedRef&&mode!=='off')throw Error('--paired-ref requires --mode off');
const out=path.resolve(get('out',`/work/evidence/x0d/${name}`)),views=JSON.parse(fs.readFileSync(new URL('../views_std.json',import.meta.url)));
if(pairedFirst&&(!pairedRef||!views.some(view=>view.id===pairedFirst)))throw Error('--paired-first requires --paired-ref and a standard view ID');
if(!Number.isInteger(pairedLimit)||pairedLimit<1||pairedLimit>views.length+6)throw Error('Invalid --paired-limit');
if(!['off','on'].includes(mode)||!['1','3'].includes(tier))throw Error('Expected --mode off|on --tier 1|3');
fs.mkdirSync(out,{recursive:true});
const start=Date.now(),S={name,mode,root,head:execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim(),phone,tierRequested:tier,
  phase:'init',startedAt:new Date().toISOString(),note:'SwiftShader: no FPS/frame-time/GPU-time conclusions. CPU duration is only the pin API call.',
  pageErrors:[],consoleErrors:[],consoleWarnings:[],requestFailures:[],notFound:[],assetFallback:[],shots:[],pass:false};
S.deterministic=deterministic;S.assetRoot=assetRoot;
S.hardwareRequested=hardware;S.hardwareProof=false;
S.driveOnly=driveOnly;S.limits={idleTimeoutMs,bootTimeoutMs,renderTimeoutMs,wallTimeoutMs};
const save=()=>{S.wallSeconds=(Date.now()-start)/1000;fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify(S,null,2)+'\n');};
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
S.sourceHashes=Object.fromEntries(['js/main.js','js/post.js','js/graphics_settings.js','js/gfx/index.js','js/gfx/warmup.js','js/gfx/lut.js','js/gfx/microbench.js','tools/qa/gfx/x0d_check.mjs']
  .map(file=>[file,fs.existsSync(path.join(root,file))?sha(fs.readFileSync(path.join(root,file))):null]));
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const mime={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.mjs':'application/javascript; charset=utf-8','.json':'application/json',
  '.css':'text/css','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml','.woff2':'font/woff2','.glb':'model/gltf-binary','.ogg':'audio/ogg','.mp3':'audio/mpeg','.gz':'application/gzip'};
let browser,server,page,fullProgramsAtStart,releaseGpu;
const watchdog=setTimeout(()=>{S.fatal=`Wall watchdog at ${S.phase}`;save();browser?.close().finally(()=>process.exit(3));},wallTimeoutMs);
async function serve(){
  server=http.createServer((req,res)=>{
    const rel=decodeURIComponent(new URL(req.url,'http://local').pathname).replace(/^\/+/, '')||'index.html';
    if(rel.split('/').includes('..')||rel.includes('\0')||rel.includes('\\')){res.writeHead(403).end();return;}
    if(rel==='__x0dfu_base_post.js'&&pairedRef){
      try{const body=execFileSync('git',['show',`${pairedRef}:js/post.js`],{cwd:root});res.writeHead(200,{'Content-Type':'application/javascript','Cache-Control':'no-store'}).end(body);}
      catch{res.writeHead(404).end('Baseline post.js unavailable');}return;
    }
    let file=path.join(root,rel);
    if(/^tools\/qa\/gfx\/x0dfu_[a-z]+\.mjs$/.test(rel))file=path.join(import.meta.dirname,path.basename(rel));
    if(!fs.existsSync(file)&&/^(assets|assets_lite)\//.test(rel)){
      const shared=path.join(assetRoot,rel),lite=path.join(assetRoot,rel.replace(/^assets\//,'assets_lite/'));
      if(fs.existsSync(shared))file=shared;
      else if(fs.existsSync(lite)){file=lite;if(!S.assetFallback.includes(rel))S.assetFallback.push(rel);}
    }
    let st;try{st=fs.statSync(file);if(st.isDirectory()){file=path.join(file,'index.html');st=fs.statSync(file);}if(!st.isFile())throw Error('file');}
    catch{if(!S.notFound.includes(rel))S.notFound.push(rel);res.writeHead(404).end('404');return;}
    res.writeHead(200,{'Content-Type':mime[path.extname(file).toLowerCase()]||'application/octet-stream','Content-Length':st.size,'Cache-Control':'no-store'});
    if(req.method==='HEAD')res.end();else fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res);
  });
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});return `http://127.0.0.1:${server.address().port}`;
}
async function dumpPrograms(label){
  const all=await page.evaluate(()=>{const r=__hp.renderer,gl=r.getContext();return r.info.programs.map(p=>{
    const sources=gl.getAttachedShaders(p.program).map(s=>({type:gl.getShaderParameter(s,gl.SHADER_TYPE),source:gl.getShaderSource(s)})).sort((a,b)=>a.type-b.type);
    sources.sort((a,b)=>b.type-a.type); // VERTEX_SHADER, then FRAGMENT_SHADER.
    return {id:p.id,name:p.name,cacheKey:p.cacheKey,sources};
  }).sort((a,b)=>a.cacheKey.localeCompare(b.cacheKey));});
  for(const p of all)p.sha256=sha(p.sources.map(s=>s.source).join('\n'));
  fs.writeFileSync(path.join(out,`${label}.json.gz`),gzipSync(JSON.stringify(all),{level:9}));
  return all.map(({sources,...p})=>p);
}
async function frames(n=2){
  await page.evaluate(({n,timeoutMs})=>new Promise((resolve,reject)=>{
    let count=0;const timer=setTimeout(()=>{stop();reject(Error(`No rendered event: ${count}/${n}; hidden=${document.hidden}; contextLost=${__hp.renderer.getContext().isContextLost()}`));},timeoutMs);
    const stop=__hp.hooks.on('rendered',()=>{if(++count>=n){stop();clearTimeout(timer);resolve();}});
  }),{n,timeoutMs:renderTimeoutMs});
}
async function pose(view,hours=10){
  await page.evaluate(({v,hours})=>{
    window.__x0dfuReleasePose?.();
    const h=__hp;h.setTime(hours/24);h.weather.force('clear',true);h.camOcclusion?.(false);h.traffic?.setEnabled?.(false);
    if(v.kind==='aerial')h.aerial(v.x,v.z,v.half??400,v.alt??1200);
    else {h.aerialOff();if(v.kind==='pano')h.teleport(v.X,v.Z,-v.h*Math.PI/180,v.pitch??.02,.1);else h.teleport(v.x,v.z,v.yaw??0,v.pitch??.1,v.dist??8);}
    h.player.group.visible=false;
  },{v:view,hours});
  if(deterministic)await page.evaluate(async()=>{const {freezePose}=await import('/tools/qa/gfx/x0dfu_state.mjs');window.__x0dfuReleasePose=freezePose(__hp);});
  await frames(2);
  if(deterministic){await idle();return;}
  // Stable streaming is a structure/count condition, never a timing benchmark.
  let last='',same=0;
  for(let i=0;i<8&&same<2;i++){
    const sig=await page.evaluate(()=>JSON.stringify([__hp.renderer.info.memory,__hp.assetFetchLog?.().length,__hp.world.shopSignAtlas?.stats?.pending]));
    same=sig===last?same+1:0;last=sig;if(same<2)await sleep(500);
  }
}
async function idle(){return waitForIdle(async()=>{
  const state=await page.evaluate(async()=>{const {gameIdleState}=await import('/tools/qa/gfx/x0dfu_state.mjs');return gameIdleState();});
  fs.writeFileSync(path.join(out,'idle-progress.json'),JSON.stringify({at:new Date().toISOString(),...state}));return state;
},{timeoutMs:idleTimeoutMs});}
async function offPairs(){
  S.pairedRef=execFileSync('git',['rev-parse',pairedRef],{cwd:root,encoding:'utf8'}).trim();S.pairs=[];save();
  await page.evaluate(async()=>{const [{createOffPair},base,device]=await Promise.all([import('/tools/qa/gfx/x0dfu_pair.mjs'),import('/__x0dfu_base_post.js'),import('/js/device.js')]);globalThis.__x0dfuPair=createOffPair(__hp,base,device);});
  try {
    const dayViews=pairedFirst?[views.find(view=>view.id===pairedFirst),...views.filter(view=>view.id!==pairedFirst)]:views;
    S.pairViewOrder=dayViews.map(view=>view.id);S.pairedLimit=pairedLimit;save();
    pairs: for(const [hour,selected] of [[10,dayViews],[21,views.slice(0,6)]])for(const view of selected){
      if(S.pairs.length>=pairedLimit)break pairs;
      await pose(view,hour);
      const pair=await page.evaluate(()=>__x0dfuPair.capture()),images={};
      for(const key of ['a','b','aa']){
        images[key]={width:pair.width,height:pair.height,data:Buffer.from(pair[key].bytes)};
        const raw=`pair-${hour}-${view.id}-${key}.rgba.gz`;fs.writeFileSync(path.join(out,raw),gzipSync(images[key].data,{level:9}));
        for(const p of pair[key].programs)p.sha256=sha(p.sources.map(s=>s.source).join('\n'));
        fs.writeFileSync(path.join(out,`pair-${hour}-${view.id}-${key}-programs.json.gz`),gzipSync(JSON.stringify(pair[key].programs),{level:9}));
      }
      const hashes=key=>[...new Set(pair[key].programs.map(p=>p.sha256))].sort();
      S.pairs.push({id:view.id,hour,pose:pair.pose,comparison:comparePixels(images.a,images.b),aa:comparePixels(images.a,images.aa),programIdentical:JSON.stringify(hashes('a'))===JSON.stringify(hashes('b'))});save();
    }
  } finally {await page.evaluate(()=>__x0dfuPair.dispose());}
}
let pngCount=0;
async function capture(id,kind,{keep=false}={}){
  const buffer=await page.screenshot({clip:{x:0,y:0,width:phone?390:640,height:phone?844:360},scale:'css',timeout:240000}),pixels=await pngPixels(buffer);
  const raw=`${kind}-${id}.rgba.gz`;fs.writeFileSync(path.join(out,raw),gzipSync(pixels.data,{level:9}));
  let std=0,sum=0,sq=0,n=0;
  for(let i=0;i<pixels.data.length;i+=16){const x=(pixels.data[i]+pixels.data[i+1]+pixels.data[i+2])/3;sum+=x;sq+=x*x;n++;}
  std=Math.sqrt(Math.max(0,sq/n-(sum/n)**2));
  const row={id,kind,raw,width:pixels.width,height:pixels.height,sha256:sha(pixels.data),std};
  row.pose=await page.evaluate(()=>{const h=__hp,c=h._aerialCam||h.camera;return {camera:c.position.toArray(),quaternion:c.quaternion.toArray(),player:h.player.group.position.toArray(),exposure:h.renderer.toneMappingExposure};});
  if(keep&&pngCount<5){row.png=`${kind}-${id}.png`;fs.writeFileSync(path.join(out,row.png),buffer);pngCount++;}
  S.shots.push(row);save();return pixels;
}
async function smoke(){
  S.describe=await page.evaluate(()=>__hp.gfx.pipeline.describe());
  S.composer=await page.evaluate(()=>!!__hp.post.composer);
  if(!phone&&tier==='3')S.pin=await page.evaluate(async()=>{const {measurePin}=await import('/tools/qa/gfx/x0dfu_gpu.mjs');return measurePin(__hp);});
  S.fpsOptions=await page.evaluate(()=>[...document.querySelectorAll('select[data-graphics="fps"] option')].map(x=>x.value));
  S.caps=await page.evaluate(async()=>{
    const {GRAPHICS}=await import('/js/device.js'),original={...GRAPHICS};
    const set=change=>{dispatchEvent(new CustomEvent('hp-graphics-change',{detail:{...original,...change}}));return __hp.gfx.pipeline.describe().frameCap;};
    const result={auto:set({fps:'auto',battery:false}),requested120:set({fps:'120',battery:false}),battery:set({fps:'auto',battery:true}),explicit30:set({fps:'30',battery:false})};set(original);return result;
  });
  S.microbench=await page.evaluate(()=>__hp.gfx.profile.bench??null);
  S.cachedBench=await page.evaluate(()=>{try{return JSON.parse(localStorage.getItem('hp3d.gfx.mbench.v1'));}catch{return null;}});
  if(!phone&&tier==='1'){
    await pose(views[0]);
    S.pin=await page.evaluate(()=>{
      const h=__hp,targets=[h.post.scenePass.sceneRT,h.post.scenePass.aoRT,h.post.scenePass.blurRT],restores=[];let resizeCalls=0,disposeCalls=0;
      for(const rt of targets)for(const key of ['setSize','dispose']){const original=rt[key];restores.push(()=>{rt[key]=original;});rt[key]=function(...args){if(key==='setSize')resizeCalls++;else disposeCalls++;return original.apply(this,args);};}
      const t=__x0dVisual.nativeNow();h.gfx.dynres.pin(.6);const cpuMs=__x0dVisual.nativeNow()-t,description=h.gfx.pipeline.describe();
      for(const restore of restores)restore();return {cpuMs,resizeCalls,disposeCalls,description,viewport:targets[0].viewport.toArray()};
    });
    await frames(2);const pin=await capture('scale06','pin',{keep:true});
    const rowBlack=[];for(let y=0;y<pin.height;y++){let lit=0;for(let x=0;x<pin.width;x++){const i=(y*pin.width+x)*4;if(pin.data[i]+pin.data[i+1]+pin.data[i+2]>8)lit++;}if(!lit)rowBlack.push(y);}
    S.pin.blackRows=rowBlack;await page.evaluate(()=>__hp.gfx.dynres.pin(1));
    await page.evaluate(()=>{__hp.gfx.lut.useIdentity();__hp.post.finalPass.setFxaa(true);});await frames(2);const aa=await capture('edge-on','fxaa',{keep:true});
    await page.evaluate(()=>__hp.post.finalPass.setFxaa(false));await frames(2);const raw=await capture('edge-off','fxaa',{keep:true});S.fxaaDifference=comparePixels(aa,raw);
    S.fxaaCrop=await edgeCrop(aa,raw,path.join(out,'fxaa-crop.png'));
  }
  if(!phone){await page.evaluate(()=>{__hp.gfx.lut.useIdentity();__hp.post.finalPass.setSharpen(0);__hp.gfx.dynres.pin(1);if(__hp.gfx.profile.id==='T1')__hp.post.finalPass.setFxaa(false);});}
}
try{
  const origin=await serve(),{chromium}=await import(process.env.PW_PATH||'/usr/local/lib/node_modules/playwright-core/index.mjs');
  S.phase='launch';save();
  let adapterArgs=['--use-angle=swiftshader','--enable-unsafe-swiftshader'];
  if(hardware){const {acquireGpu,gpuChromeArgs}=await import('../gpulock.mjs');releaseGpu=await acquireGpu(`X0dFU ${name}`);adapterArgs=gpuChromeArgs();}
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,chromiumSandbox:false,timeout:180000,
    args:['--no-sandbox','--disable-dev-shm-usage',...adapterArgs,'--disable-background-networking','--disable-component-update',
      '--no-first-run','--disable-sync','--disable-features=Translate,MediaRouter,OptimizationHints','--mute-audio','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});
  S.chromium=browser.version();
  const context=await browser.newContext({viewport:{width:phone?390:640,height:phone?844:360},deviceScaleFactor:phone?3:1,isMobile:phone,hasTouch:phone,serviceWorkers:'block',reducedMotion:deterministic?'reduce':'no-preference',
    ...(phone?{userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1'}:{})});
  page=await context.newPage();page.setDefaultTimeout(300000);await context.addInitScript(initCaptureClock);
  page.on('pageerror',e=>{S.pageErrors.push(e.message);save();});page.on('console',m=>{
    if(m.type()==='error'&&S.consoleErrors.length<80){S.consoleErrors.push(m.text().slice(0,800));save();}
    if(m.type()==='warning'&&S.consoleWarnings.length<40){S.consoleWarnings.push(m.text().slice(0,800));save();}
  });
  page.on('requestfailed',r=>{if(r.url().startsWith(origin)&&!/ERR_ABORTED/.test(r.failure()?.errorText??''))S.requestFailures.push({url:r.url().slice(origin.length),error:r.failure()?.errorText});});
  const params=new URLSearchParams({qa:'1',quality:'lite',perfstatic:'1',timefreeze:'1',time:'10',weather:'clear',traffic:'off',aq:'0',labels:'0'});
  if(mode==='on')params.set('gfx2',deterministic?'core,grade':'1');
  if(!phone)params.set('qaTier',tier);S.url=`${origin}/index.html?${params}`;S.phase='world';save();
  await page.goto(S.url,{waitUntil:'domcontentloaded',timeout:300000});
  await page.waitForFunction(()=>!!window.__hp?.teleport,null,{timeout:bootTimeoutMs,polling:1000});
  Object.assign(S,await page.evaluate(()=>({gpu:__hp.gpu,tier:__hp.tier})));
  if(hardware&&!isHardwareGpu(S.gpu))throw Error(`Hardware lane rejected renderer: ${S.gpu}`);
  S.hardwareProof=hardware&&isHardwareGpu(S.gpu);
  S.boxOverrides=hardware?null:await page.evaluate(()=>{const rt=__hp.post?.scenePass?.sceneRT;if(rt&&rt.samples){const configured=rt.samples;rt.samples=0;rt.dispose();return {msaa:0,configured};}return {msaa:0};});
  await page.waitForFunction(()=>!document.getElementById('startBtn')?.classList.contains('loading'),null,{timeout:bootTimeoutMs,polling:1000});
  S.phase='start';save();
  await page.evaluate(()=>{
    for(const d of document.querySelectorAll('dialog[open]'))d.close();document.querySelector('#appearanceChoice button[data-gender="male"]')?.click();
    const solo=document.getElementById('mpSolo');if(solo&&!solo.disabled&&!solo.classList.contains('hidden')&&getComputedStyle(solo).display!=='none')solo.click();else document.getElementById('startBtn')?.click();
  });
  await page.waitForFunction(()=>document.getElementById('titleScreen')?.classList.contains('hidden'),null,{timeout:bootTimeoutMs,polling:1000});
  if(mode==='on')S.warmSnapshot=await page.evaluate(()=>__hp.gfx.warmup.snapshot());
  S.programsAtStart=await dumpPrograms('programs-start');
  await sleep(3000);S.programsAfterStart=await dumpPrograms('programs-plus3');
  if(deterministic){S.phase='asset-idle';save();S.idle=await idle();S.programsAtIdle=await dumpPrograms('programs-idle');}
  Object.assign(S,await page.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu,profile:__hp.gfx?.profile??null,warm:__hp.timing.warm})));
  await page.evaluate(async()=>{
    const h=__hp;h.pinQuality?.(true);h.traffic?.setEnabled?.(false);h.camOcclusion?.(false);
    (await import('/js/ui3/activity-overlay.js')).closeActivity();(await import('/js/phone/registry.js')).closePhone();(await import('/js/ui.js')).closeDialogue();
    for(const d of document.querySelectorAll('dialog[open]'))d.close();
    h.hooks.on('frame',()=>{h.player.group.visible=false;if(h.player.blob)h.player.blob.visible=false;h.scene.traverse(o=>{if(/^(npc4_|traffic_)/.test(o.name??'')||o.isSprite)o.visible=false;});});
  });
  await page.addStyleTag({content:'body>*:not(#scene),body>*:not(#scene) *{visibility:hidden!important} #minimap{display:none!important}'});
  if(mode==='on'&&!driveOnly){S.phase='smoke';save();await smoke();}
  S.phase='shots';save();
  if(!phone&&!driveOnly){
    for(let i=0;i<views.length;i++){
      await pose(views[i],10);const a=await capture(views[i].id,'day',{keep:mode==='off'&&i===0});
      if(i===0){await frames(2);const b=await capture('view1-repeat','aa');S.aa=comparePixels(a,b);}
    }
    if(mode==='off')for(let i=0;i<6;i++){await pose(views[i],21);await capture(views[i].id,'night',{keep:i===0});}
    if(mode==='on'&&tier==='3'){
      await page.evaluate(()=>__hp.gfx.lut.useIdentity(false));
      for(const hour of [12,21]){await pose(views[0],hour);await frames(10);await capture(String(hour),'grade',{keep:true});}
    }
  }else if(phone&&!driveOnly)await capture('phone','phone',{keep:true});
  S.phase='drive60';save();const driveStart=Date.now();
  for(let i=0;i<8;i++){
    S.driveStep={view:i+1,hour:i<3?10:i<6?21:6,weather:i<3?'clear':i<6?'showers':'fog'};save();
    try{
      await pose(views[i],S.driveStep.hour);
      await page.evaluate(state=>__hp.weather.force(state,true),S.driveStep.weather);await frames(1);
    }catch(error){S.driveError=error.message;save();break;}
    S.driveViews=i+1;save();
    const remaining=driveStart+(i+1)*7500-Date.now();if(remaining>0)await sleep(remaining);
  }
  S.driveSeconds=(Date.now()-driveStart)/1000;S.programsAfterDrive=await dumpPrograms('programs-drive');
  const old=new Set(S.programsAtStart.map(p=>p.cacheKey));S.latePrograms=S.programsAfterDrive.filter(p=>!old.has(p.cacheKey));
  S.lateOwned=S.latePrograms.filter(p=>p.name?.startsWith('X0d.'));
  if(mode==='on'){
    S.finalDescribe=await page.evaluate(()=>__hp.gfx.pipeline.describe());S.lut=await page.evaluate(()=>__hp.gfx.lut.describeAll());
    S.warmSince=await page.evaluate(snap=>__hp.gfx.warmup.since(snap),S.warmSnapshot);
    S.warmNoOwnedLate=S.warmSince.every(p=>!p.name?.startsWith('X0d.'));
    if(!driveOnly){
    S.smokeChecks={composer:S.composer,auto60:S.caps.auto===60,battery30:S.caps.battery===30,explicit30:S.caps.explicit30===30,
      warmNoOwnedLate:S.warmSince.every(p=>!p.name?.startsWith('X0d.'))};
    if(phone)Object.assign(S.smokeChecks,{phoneT1:S.describe.profile==='T1',phoneSource:['phone-default','phone-bench'].includes(S.describe.source),
      no120:!S.fpsOptions.includes('120'),benchBounded:S.microbench?.elapsedMs<=400,benchCached:!!S.cachedBench,benchClean:S.microbench?.clean===true});
    else if(tier==='1')Object.assign(S.smokeChecks,{profileT1:S.describe.profile==='T1',fxaa:S.describe.aa==='FXAA',lut1:S.describe.lutTaps===1,
      edgeBlends:S.fxaaDifference.diffPixels>0,pinScale:S.pin.description.scale===.6,noRealloc:S.pin.resizeCalls===0&&S.pin.disposeCalls===0,
      pinCpuBound:S.pin.cpuMs<=2,covered:S.pin.blackRows.length===0});
    else Object.assign(S.smokeChecks,{profileT3:S.describe.profile==='T3',msaa4:S.describe.aa==='MSAA'&&S.describe.msaaSamples===4,lut3:S.describe.lutTaps===3,
      option120:S.fpsOptions.includes('120'),cap120:S.caps.requested120===120});
    }
  }
  S.assetFetch=await page.evaluate(()=>__hp.assetFetchLog?.()??null);
  const last=new Map();for(const r of Array.isArray(S.assetFetch)?S.assetFetch:[])last.set(r.url,r);
  S.lastAssetFailures=[...last.values()].filter(r=>r.status==='error'||r.error);
  if(pairedRef){S.phase='off-pairs';save();await offPairs();S.pairChecks={complete:S.pairs.length===views.length+6,
    pixels:S.pairs.every(p=>p.comparison.identical),aa:S.pairs.every(p=>p.aa.identical),programs:S.pairs.every(p=>p.programIdentical)};}
  S.passScope=driveOnly?'drive-only':'full';S.pass=!S.driveError&&!S.pageErrors.length&&!S.consoleErrors.some(e=>/Shader Error|VALIDATE_STATUS|WebGLProgram/.test(e))&&!S.requestFailures.some(r=>/\.(?:m?js|glb)(?:\?|$)/i.test(r.url))&&!S.notFound.some(r=>/\.(?:m?js|glb)$/i.test(r))&&S.shots.every(x=>x.std>3)&&!S.lateOwned.length&&Object.values(S.smokeChecks??{}).every(Boolean)&&Object.values(S.pairChecks??{}).every(Boolean);
  S.phase='done';save();
}catch(error){
  S.fatal=error.stack;S.phase='failed';save();
  if(page)try{
    let timer;
    try{S.programsAtFailure=await Promise.race([dumpPrograms('programs-failure'),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Failure snapshot deadline')),10000);})]);}
    finally{clearTimeout(timer);}
    const initial=new Set((S.programsAtStart??[]).map(p=>p.cacheKey));S.lateAtFailure=S.programsAtFailure.filter(p=>!initial.has(p.cacheKey));
  }catch(snapshotError){S.failureSnapshotError=snapshotError.message;}
  save();
}
finally{
  clearTimeout(watchdog);save();await browser?.close().catch(()=>{});await new Promise(resolve=>{if(!server)return resolve();server.close(resolve);server.closeAllConnections();});
  releaseGpu?.();
  console.log(JSON.stringify({name,pass:S.pass,phase:S.phase,fatal:S.fatal,pageErrors:S.pageErrors,consoleErrors:S.consoleErrors.length,shots:S.shots.length,late:S.latePrograms?.length,lateOwned:S.lateOwned?.length,wallSeconds:S.wallSeconds}));
}
process.exitCode=S.pass?0:1;
