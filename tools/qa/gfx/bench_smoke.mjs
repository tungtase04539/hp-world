// One sequential browser per tier, exactly two boots. Same entry/SwiftShader policy as game-shot.
// Evidence is saved after each stage; this is NOT a GPU performance measurement.
import fs from 'node:fs';
import path from 'node:path';
import { staticServer, enterSolo } from './perf_gate_lib.mjs';
const root=path.resolve(process.argv[2]||'.'),out='/work/evidence/x0b';fs.mkdirSync(out,{recursive:true});
const {chromium}=await import(process.env.PW_PATH||'/usr/local/lib/node_modules/playwright-core/index.mjs');
const server=await staticServer(root,{liteFallback:true});
const all={kind:'SwiftShader functional smoke only',boots:0,tiers:[],liteSubstitutions:server.substitutions};
const save=()=>fs.writeFileSync(path.join(out,'smoke_summary.json'),JSON.stringify(all,null,2));
const stageFile=path.join(out,'smoke_stage.json');
let browser;
try {
for(const tier of [1,3]) {
  const report={tier,phase:'boot',errors:[],requests:[],splits:[]};all.tiers.push(report);save();
  const stage=s=>{report.phase=s;console.log(`T${tier}: ${s}`);fs.writeFileSync(stageFile,JSON.stringify({tier,stage:s,at:Date.now()}));save();};
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,timeout:180000,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-networking','--disable-component-update','--no-first-run','--disable-sync','--disable-features=Translate,MediaRouter,OptimizationHints','--mute-audio','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});all.boots++;save();
  const context=await browser.newContext({viewport:{width:640,height:360},deviceScaleFactor:1,serviceWorkers:'block'}),page=await context.newPage();page.setDefaultTimeout(180000);
  page.on('pageerror',e=>{report.errors.push(e.message);save();});page.on('response',r=>{if(r.status()>=400){report.requests.push({status:r.status(),path:new URL(r.url()).pathname});save();}});
  await page.goto(`http://127.0.0.1:${server.port}/?qa=1&qaTier=${tier}&perfstatic=1&timefreeze=1&time=10&weather=clear&traffic=off&aq=0`,{waitUntil:'domcontentloaded',timeout:300000});
  await enterSolo(page);stage('inert');
  report.inert=await page.evaluate(()=>{const h=__hp,s=h.gfx.stats;window.__x0original={render:h.renderer.render,shadow:h.renderer.shadowMap.render};return {active:s.active,renderName:h.renderer.render.name,shadowName:h.renderer.shadowMap.render.name,hookSubscriptions:s.diagnostics().hookSubscriptions,dom:!!document.querySelector('#gfx-perf-hud,#gfx-bench-result'),keys:Object.keys(h.gfx)};});save();
  await page.evaluate(()=>{for(const id of ['gpuWarn','hud','prompt','toast','banner','touchControls']){const el=document.getElementById(id);if(el)el.style.display='none';}});
  stage('identity');
  report.identity=await page.evaluate(async()=>{
    const h=__hp,r=h.renderer,s=h.gfx.stats,gl=r.getContext(),w=gl.drawingBufferWidth,hgt=gl.drawingBufferHeight;
    // Same frozen simulation state, same synchronous composer pipeline. Read pixels before
    // returning to the event loop; avoid unrelated time uniforms/player animation in captures.
    const draw=()=>{if(h.post.composer){h.post.scenePass.camera=h.camera;h.post.composer.render();}else r.render(h.scene,h.camera);const bytes=new Uint8Array(w*hgt*4);gl.readPixels(0,0,w,hgt,gl.RGBA,gl.UNSIGNED_BYTE,bytes);return bytes;};
    const savedNow=Object.getOwnPropertyDescriptor(performance,'now'),stamp=performance.now();
    Object.defineProperty(performance,'now',{value:()=>stamp,configurable:true});
    const delta=(a,b)=>{let n=0,max=0,changed=0;for(let i=0;i<a.length;i++){const d=Math.abs(a[i]-b[i]);n+=d;max=Math.max(max,d);if(d)changed++;}return {mean:n/a.length,max,changed};};
    try {draw();draw();draw();const a=draw(),b=draw();s.start();s.frameBegin(stamp);h.hooks.emit('frame',0,0,{...h});const c=draw();h.hooks.emit('rendered');s.stop();
      return {noise:delta(a,b),statsOn:delta(b,c),sameFunctions:r.render===window.__x0original.render&&r.shadowMap.render===window.__x0original.shadow,width:w,height:hgt,clock:'synchronous fixed performance.now; restored'};
    }finally{if(savedNow)Object.defineProperty(performance,'now',savedNow);else delete performance.now;}
  });save();
  stage('scene-tree');
  const tree=await page.evaluate(()=>{
    const count=o=>{let n=0;o.traverse(q=>{if(q.isMesh)n++;});return n;};
    const walk=(o,level)=>({name:o.name,type:o.type,children:o.children.length,meshes:count(o),gfxSys:o.userData.gfxSys||null,...(level<3?{nodes:o.children.map(c=>walk(c,level+1))}:{})});return walk(__hp.scene,0);
  });fs.writeFileSync(path.join(out,`scene_tree_t${tier}.json`),JSON.stringify(tree,null,1));
  // Allow the operator to refine the rule table from this dump before split import.
  // Optional checkpoint files keep the same browser alive; never launch a replacement boot.
  if(process.env.X0B_SMOKE_PAUSE==='1'){
    stage('await-rules');await new Promise(resolve=>{const timer=setInterval(()=>{if(fs.existsSync(path.join(out,`continue_t${tier}`))){clearInterval(timer);resolve();}},2000);});
  }
  stage('split');
  for(const pose of [[0,57,Math.PI],[-1146,270,Math.PI],[492.25,-452.4,0]]){
    const split=await page.evaluate(async pose=>{
      const h=__hp,mod=await import('/js/gfx/subsys.js?smoke='+Date.now());mod.tagRoots(h.scene,h);h.gfx.stats.start();h.teleport(...pose,0,.1);await new Promise(r=>{const off=h.hooks.on('rendered',()=>{off();r();});});h.gfx.stats.split(true);h.renderer.shadowMap.needsUpdate=true;
      const sample=await new Promise(resolve=>{const off=h.hooks.on('rendered',()=>{const s=h.gfx.stats.sample();if(s?.subsystems){off();resolve(s);}});});
      h.gfx.stats.split(false);const sub=Object.values(sample.subsystems),main=sub.reduce((n,r)=>n+r.callsMain,0),shadow=sub.reduce((n,r)=>n+r.callsShadow,0),tris=sub.reduce((n,r)=>n+r.trisMain+r.trisShadow,0);
      const untagged=[];h.scene.traverse(o=>{if(o.isMesh&&mod.subsystemOf(o)==='other')untagged.push({name:o.name,parent:o.parent?.name,type:o.type});});
      return {pose,sample,otherMainShare:sample.calls.main?sample.subsystems.other.callsMain/sample.calls.main:0,attributionCalls:main+shadow,attributionTris:tris,callError:(main+shadow)-(sample.calls.main+sample.calls.shadow),trisError:tris-(sample.tris.main+sample.tris.shadow),identityCalls:sample.calls.main+sample.calls.shadow+sample.calls.post+sample.calls.other===sample.calls.total,identityTris:sample.tris.main+sample.tris.shadow+sample.tris.post+sample.tris.other===sample.tris.total,untagged};
    },pose);report.splits.push(split);save();
  }
  stage('bench');
  const bench=await page.evaluate(async()=>{const result=await __hp.gfx.bench.run({scenes:['C1','C5'],dwell:4});const {validateBench}=await import('/js/gfx/bench_schema.js');return {result,validation:validateBench(result)};});
  fs.writeFileSync(path.join(out,`bench_t${tier}.json`),JSON.stringify(bench.result,null,2));report.bench={validation:bench.validation,survived:bench.result.survived,abortReason:bench.result.abortReason,scenes:bench.result.scenes.map(s=>({id:s.id,camera:s.camera,n:s.stats.n}))};save();
  await page.setViewportSize({width:390,height:844});await page.screenshot({path:path.join(out,`result_t${tier}.png`),timeout:300000});await page.evaluate(()=>{document.getElementById('gfx-bench-result')?.remove();__hp.gfx.hud.show();});await page.screenshot({path:path.join(out,`hud_t${tier}.png`),timeout:300000});await page.evaluate(()=>__hp.gfx.hud.hide());await page.setViewportSize({width:640,height:360});
  stage('route-check');
  const route=await page.evaluate(async()=>{const {resolveRoute}=await import('/js/gfx/bench_route.js'),{groundHeight}=await import('/js/terrain.js');return resolveRoute().map(s=>({...s,checks:Object.entries(s.cameras).map(([name,c])=>{const ground=groundHeight(c.x,c.z),top=__hp.footprints.topAt(c.x,c.z);return {name,...c,ground,top,eyeY:ground+c.height,groundSane:ground>=1.2&&ground<=15,clear:name!=='walk'||top<ground+1.6};})}));});
  const checkFile=path.join(out,'route_check.json'),existing=fs.existsSync(checkFile)?JSON.parse(fs.readFileSync(checkFile)):{};existing[`T${tier}`]=route;fs.writeFileSync(checkFile,JSON.stringify(existing,null,2));report.routeValid=route.every(s=>s.checks.every(c=>c.groundSane&&c.clear));save();
  if(tier===1)for(const s of route){await page.evaluate(async s=>{const h=__hp,c=s.cameras.walk,{groundHeight}=await import('/js/terrain.js');h.setTime(s.conditions.main.hour/24);h.weather.force(s.conditions.main.weather,true);h.teleport(c.x,c.z,c.yaw,0,.1);window.__x0cam?.();window.__x0cam=h.hooks.on('camera',()=>{const y=groundHeight(c.x,c.z)+c.height;h.camera.position.set(c.x,y,c.z);h.camera.lookAt(c.x+Math.sin(c.yaw),y,c.z+Math.cos(c.yaw));});},s);await page.waitForTimeout(2000);await page.screenshot({path:path.join(out,`route_${s.id}.png`),timeout:300000});}
  await page.evaluate(()=>{window.__x0cam?.();__hp.gfx.stats.stop();});report.restored=await page.evaluate(()=>({render:__hp.renderer.render===__x0original.render,shadow:__hp.renderer.shadowMap.render===__x0original.shadow}));
  report.assetLog=await page.evaluate(()=>__hp.assetFetchLog?.());stage('done');await browser.close();browser=null;
}
all.pass=all.tiers.every(t=>!t.inert.active&&!t.inert.dom&&t.inert.hookSubscriptions===0&&t.identity.sameFunctions&&t.identity.statsOn.mean<=t.identity.noise.mean&&t.identity.statsOn.max<=t.identity.noise.max&&t.splits.every(s=>s.identityCalls&&s.identityTris&&Math.abs(s.callError)<=.02*(s.sample.calls.main+s.sample.calls.shadow)&&Math.abs(s.trisError)<=.02*(s.sample.tris.main+s.sample.tris.shadow))&&t.bench.validation.ok&&t.bench.survived&&t.routeValid&&t.restored.render&&t.restored.shadow&&!t.errors.length);
all.otherGoal=all.tiers.every(t=>t.splits.every(s=>s.otherMainShare<=.05));
if(!all.pass||!all.otherGoal)process.exitCode=1;
} catch(error){all.fatal=String(error.stack||error);save();process.exitCode=1;}
finally {if(browser)await browser.close();await server.close();save();}
