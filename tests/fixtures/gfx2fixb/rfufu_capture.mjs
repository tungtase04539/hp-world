/** Native-only follow-up evidence. CLI: <tree> <out> <pc|phone> <off|on|diagnostic>. */
import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {nativeProbe,repository} from './native.mjs';

const [tree,out,device='pc',mode='off']=process.argv.slice(2);
if(!tree||!out||!['pc','phone'].includes(device)||!['off','on','diagnostic'].includes(mode))throw Error('Capture arguments required');
await fs.mkdir(out,{recursive:true});
const data=JSON.parse(await fs.readFile(path.join(repository,'tools/qa/gfx/golden_scenes.json'),'utf8'));
for(const scene of data.scenes)for(const camera of Object.values(scene.cameras))Object.assign(camera,camera.renders?.[device]??{});
const on=mode!=='off',config=device==='pc'?{viewport:{width:1280,height:720},deviceScaleFactor:1}:{viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:true,hasTouch:true};
const params=new URLSearchParams({...data.boot.params,qaTier:device==='pc'?'3':'1',gfx2:on?'1':'0'});
// Never inject the legacy golden virtual clock or change native scheduling.
const plan=mode==='diagnostic'?[['C3','main'],['C1','main'],['C4','main']]:on?[['C1','main'],['C2','main'],['C3','main'],['C4','main'],['C6','main']]:data.scenes.flatMap(s=>(['C7','C8'].includes(s.id)?['main']:['main','variant']).map(c=>[s.id,c]));
const manifest={schema:'gfx2fixb-rfufu-native/1',tree,device,mode,config,seed:314159,clock:'Native Date, performance, RAF; product QA freeze only',settleMs:15000,renderedFrames:40,plan,images:[],phase:'queue-gpu',startedAt:new Date().toISOString()};
const save=()=>fs.writeFile(path.join(out,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
await save();
try{
 const result=await nativeProbe({tree,assetsTree:repository,device:config,visit:async({page,context,origin,identity})=>{
  manifest.identity=identity;manifest.phase='boot';await save();
  const sourceTasks=[],watched=new Set(['/js/weatherfx.js','/js/traffic_rules.js','/js/traffic_signals.js']);
  manifest.observedSourceHashes={};
  page.on('response',response=>{
   const key=new URL(response.url()).pathname;
   if(watched.has(key))sourceTasks.push(response.body().then(bytes=>{const hash=createHash('sha256').update(bytes).digest('hex');if(manifest.observedSourceHashes[key]&&manifest.observedSourceHashes[key]!==hash)throw Error('Source changed during capture: '+key);manifest.observedSourceHashes[key]=hash;}));
  });
  await context.addInitScript(()=>{
   let rng=314159;Math.random=()=>{rng=(Math.imul(1664525,rng)+1013904223)>>>0;return rng/4294967296;};
   try{localStorage.setItem('hp3d.coach.enabled','off');}catch{}
  });
  await page.goto(origin+'/index.html?'+params,{waitUntil:'domcontentloaded',timeout:180000});
  await page.waitForFunction(()=>!!window.__hp?.teleport,null,{timeout:900000,polling:1000});
  await page.waitForFunction(()=>!document.getElementById('startBtn')?.classList.contains('loading'),null,{timeout:900000,polling:1000});
  await page.evaluate(()=>{
   for(const dialog of document.querySelectorAll('dialog[open]'))dialog.close();
   document.querySelector('#appearanceChoice button[data-gender="male"]')?.click();
   const solo=document.getElementById('mpSolo');
   if(solo&&!solo.disabled&&getComputedStyle(solo).display!=='none'&&!solo.classList.contains('hidden'))solo.click();else document.getElementById('startBtn')?.click();
  });
  await page.waitForFunction(()=>!document.getElementById('titleScreen')||document.getElementById('titleScreen').classList.contains('hidden'),null,{timeout:600000,polling:1000});
  await page.evaluate(async data=>{
   (await import('/js/ui3/activity-overlay.js')).closeActivity();(await import('/js/phone/registry.js')).closePhone();(await import('/js/ui.js')).closeDialogue();
   for(const d of document.querySelectorAll('dialog[open]'))d.close();
   document.querySelector('[data-coach="resident.later"]')?.click();
   const toolbar=document.getElementById('demoToolbar');if(toolbar)toolbar.hidden=true;
   for(const id of ['titleScreen','hud','dialogue','prompt','toast','banner','touchControls','gpuWarn','minimap']){const el=document.getElementById(id);if(el)el.style.display='none';}
   await import('/js/gfx/golden_hook.js');__hp.golden.load(data);
  },data);
  await page.addStyleTag({content:'body>*:not(#scene),body>*:not(#scene) *{visibility:hidden!important} #minimap{display:none!important;visibility:hidden!important}'});
  manifest.runtime=await page.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu,profile:__hp.gfx?.profile,draw:[__hp.renderer.domElement.width,__hp.renderer.domElement.height]}));
  if(!/Metal/.test(manifest.runtime.gpu))throw Error('Metal required: '+manifest.runtime.gpu);
  manifest.phase='capture';await save();
  const frames=async count=>page.evaluate(count=>new Promise((resolve,reject)=>{
   let n=0;const timer=setTimeout(()=>{off();reject(Error('Rendered frame deadline'));},180000);
   const off=__hp.hooks.on('rendered',()=>{if(++n>=count){off();clearTimeout(timer);resolve(n);}});
  }),count);
  const shot=async(label,entry)=>{
   const file=label+'.png',clip=await page.locator('#scene').boundingBox();
   await page.screenshot({path:path.join(out,file),clip,timeout:180000});
   const bytes=await fs.readFile(path.join(out,file));
   const state=await page.evaluate(async()=>{
    const h=__hp,bloom=h.post?.composer?.passes.find(p=>p.constructor.name==='UnrealBloomPass'),rain=h.scene.getObjectByName('weather_rain');
    const {WEATHER_SURFACE_U}=await import('/js/weather.js');const {trafficNow}=await import('/js/traffic_rules.js');
    return {golden:h.golden.state(),exposure:h.renderer.toneMappingExposure,sunEl:Math.asin(h.dayNight.sun.position.clone().sub(h.dayNight.sun.target.position).normalize().y)*180/Math.PI,bloom:bloom?{strength:bloom.strength,threshold:bloom.threshold,radius:bloom.radius}:null,rainTime:rain?.material.uniforms.uTime.value,wetTime:WEATHER_SURFACE_U.time.value,trafficTime:trafficNow(),glError:h.renderer.getContext().getError()};
   });
   const image={...entry,file,sha256:createHash('sha256').update(bytes).digest('hex'),state};manifest.images.push(image);await save();console.log(JSON.stringify({file,settled:entry.settle?.settled,bloom:state.bloom,rain:state.rainTime}));return image;
  };
  for(const [scene,cond]of plan){
   await page.evaluate(({scene,cond})=>__hp.golden.apply(scene,cond,'walk'),{scene,cond});
   const settle=await page.evaluate(()=>__hp.golden.settle({timeoutMs:15000,streetTimeoutMs:15000}));
   // Street acceptance is explicitly owned by GFX2FIXd. Retain its failed
   // settlement in every frame; do not turn this into a whole-scene pass.
   await frames(40);
   const entry={scene,cond,settle},label=scene+'_'+cond;
   await shot(label,entry);
   if(mode==='diagnostic'&&scene==='C3'){
    await page.evaluate(()=>{const h=__hp,pass=h.post.composer.passes.find(p=>p.uniforms?.gfx4d_sceneDepth);if(pass)pass.enabled=false;});await frames(3);await shot(label+'_height-off',{...entry,ablation:'height-off'});
    await page.evaluate(()=>{const b=__hp.post.composer.passes.find(p=>p.constructor.name==='UnrealBloomPass'),threshold=b.threshold*__hp.renderer.toneMappingExposure;Object.defineProperty(b,'threshold',{configurable:true,get:()=>threshold,set(){}});});await frames(3);await shot(label+'_linear-threshold',{...entry,ablation:'height-off, scene-linear bloom threshold'});
    await page.evaluate(()=>{const b=__hp.post.composer.passes.find(p=>p.constructor.name==='UnrealBloomPass');Object.defineProperty(b,'strength',{configurable:true,get:()=>0,set(){}});});await frames(3);await shot(label+'_no-bloom',{...entry,ablation:'height-off, bloom=0'});
    // Restore descriptors before the approved sunset/dawn controls.
    await page.evaluate(()=>{const b=__hp.post.composer.passes.find(p=>p.constructor.name==='UnrealBloomPass');Object.defineProperty(b,'threshold',{configurable:true,writable:true,value:0});Object.defineProperty(b,'strength',{configurable:true,writable:true,value:0});const p=__hp.post.composer.passes.find(p=>p.uniforms?.gfx4d_sceneDepth);if(p)p.enabled=true;});
   }
   if(mode==='on'&&scene==='C3'){
    await page.evaluate(()=>{const p=__hp.post.composer.passes.find(p=>p.uniforms?.gfx4d_sceneDepth);if(p)p.enabled=false;});await frames(3);await shot(label+'_height-off',{...entry,ablation:'height-off'});
    await page.evaluate(()=>{const p=__hp.post.composer.passes.find(p=>p.uniforms?.gfx4d_sceneDepth);if(p)p.enabled=true;});
   }
   if(mode==='on'&&['C1','C2','C6'].includes(scene))for(let i=2;i<=3;i++){await frames(30);await shot(label+'_t'+i,entry);}
   if(mode==='off'){
    const resource=await page.evaluate(async()=>{
     const {resources}=await import('/tests/fixtures/gfx2fixb/world_measure.js'),h=__hp,result=await resources(h);
     const hash=async a=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new Uint8Array(a.buffer,a.byteOffset,a.byteLength))),v=>v.toString(16).padStart(2,'0')).join('');
     result.instances=[];const objects=[];h.scene.traverse(o=>{if(o.isInstancedMesh)objects.push(o);});
     for(const o of objects)result.instances.push({name:o.name,count:o.count,matrix:await hash(o.instanceMatrix.array),color:o.instanceColor?await hash(o.instanceColor.array):null});
     return result;
    });
    await fs.writeFile(path.join(out,label+'-resources.json'),JSON.stringify(resource));
   }
  }
  await Promise.all(sourceTasks);
  return {images:manifest.images.length};
 }});
 Object.assign(manifest,{native:result,phase:'complete',endedAt:new Date().toISOString(),processResourcesAfterNativeClose:process.getActiveResourcesInfo()});await save();
}catch(error){manifest.phase='failed';manifest.error=error.stack;await save();throw error;}
// nativeProbe has already closed Chromium, the HTTP server and the GPU lease.
// Some Playwright response-body bookkeeping retains a Node timer after close.
// This CLI owns no further work; do not hold the next planned independent boot.
process.exit(0);
