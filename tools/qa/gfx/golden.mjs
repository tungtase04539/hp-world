#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { loadScenes, validateScenes, renderProfile, bootUrl, imageName, VERSION } from './golden_lib.mjs';
import { retryCameras } from './random_views.mjs';
import { comparePng, pixelStats, decodePng } from './png.mjs';
import { planClip, captureClip, canvasScreenshot } from './clip.mjs';
export function virtualClockInit({seed=314159,epoch=1791072000000}={}) {
  const wallNow=Date.now.bind(Date),nativeNow=performance.now.bind(performance),raf=requestAnimationFrame.bind(window),cancel=cancelAnimationFrame.bind(window);
  let rng=seed>>>0,ms=0,timestamp=0,id=0,scheduled=null,held=false,stepMs=1000/30,budget=Infinity,visualPhase=null,scope=null;
  const pending=new Map(),after=[];
  Math.random=()=>{rng=(Math.imul(1664525,rng)+1013904223)>>>0;return rng/4294967296;};
  Object.defineProperty(performance,'now',{configurable:true,value:()=>scope??ms});Date.now=()=>epoch+(scope??ms);
  function schedule(){if(scheduled===null&&!held&&pending.size)scheduled=raf(pump);}
  function pump(){scheduled=null;if(held)return;timestamp+=1000/30;if(budget>0){ms+=stepMs;budget--;}
    const batch=[...pending.values()];pending.clear();for(const fn of batch)fn(timestamp);
    for(const done of after.splice(0))done();schedule();}
  window.requestAnimationFrame=fn=>{const key=++id;pending.set(key,fn);schedule();return key;};
  window.cancelAnimationFrame=key=>pending.delete(key);
  window.__goldenClock={wallNow,nativeNow,
    state:()=>({ms,timestamp,held,stepMs,visualPhase,budget:Number.isFinite(budget)?budget:null,rng}),
    resume(){held=false;schedule();},hold(){held=true;if(scheduled!==null){cancel(scheduled);scheduled=null;}},
    begin(value,frames=30){ms=value;budget=frames;stepMs=1000/30;held=false;schedule();},
    seed(value){rng=value>>>0;},
    beginShot(value){ms=Math.max(ms+1000,value);visualPhase=value+200;budget=Infinity;stepMs=1000/30;held=false;schedule();},
    visual(value){visualPhase=value;},
    withVisual(fn){const previous=scope;scope=visualPhase;try{return fn();}finally{scope=previous;}},
    advance(seconds=1/30){ms+=seconds*1000;},
    step(seconds=1/30){return new Promise(resolve=>{budget=1;stepMs=seconds*1000;held=false;after.push(()=>{this.hold();resolve();});schedule();});},
  };
  try {localStorage.setItem('hp3d.coach.enabled','false');} catch {}
}
// NDC thirds: the same nine rays work in landscape and portrait renders.
// null means the ray escapes to sky; it is not an obstruction.
export function shotQuality(pick,cam='walk') {
  const grid=[];let error=null;
  for(const ny of [1/3,0,-1/3])for(const nx of [-1/3,0,1/3]){
    try{const hit=pick(nx,ny);grid.push({nx,ny,dist:Number.isFinite(hit?.dist)?hit.dist:null,hit:hit??null});}
    catch(e){error=e.message;grid.push({nx,ny,dist:null,error:e.message});}
  }
  const center=grid[4],distances=grid.filter(p=>p.dist!==null).map(p=>p.dist);
  const minHitDist=distances.length?Math.min(...distances):null;
  const blocked=cam!=='high'&&((center.dist!==null&&center.dist<6)||(minHitDist!==null&&minHitDist<3));
  return {centerHitDist:center.dist,centerHit:center.hit??null,minHitDist,hitGrid:grid,blocked,error,pass:!blocked&&!error};
}
export function parseArgs(argv=process.argv.slice(2)) {
  const o={env:'box',tree:process.cwd(),render:'pc',label:'before',flags:'gfx2=0',scenes:'all',conds:'main,variant',cams:'walk,bike,high',clips:'none',out:'/work/evidence/x0c/runs',port:18270};
  for(let i=0;i<argv.length;i++){const k=argv[i].replace(/^--/,'');if(k==='plan'||k==='ablations'){o[k]=true;continue;}if(k==='compare'){o.compare=[argv[++i],argv[++i]];continue;}
    if(!(k in o)&&k!=='views')throw Error('Unknown option '+argv[i]);if(!argv[i+1]||argv[i+1].startsWith('--'))throw Error('Missing '+k);o[k]=argv[++i];}
  o.port=Number(o.port);o.tree=path.resolve(o.tree);if(!['before','new'].includes(o.label))throw Error('Invalid label');return o;
}
export function makePlan(json,o,views=null) {
  const profile=renderProfile(json,o.render,o.env), ids=o.scenes==='all'?json.scenes.map(s=>s.id):o.scenes.split(','),conds=o.conds.split(','),cams=o.cams.split(',');
  const data=structuredClone(json);
  for(const scene of data.scenes)for(const camera of Object.values(scene.cameras)){
    const override=camera.renders?.[o.render];
    if(override)for(const key of ['fov','yaw'])if(override[key]!==undefined)camera[key]=override[key];
  }
  const shots=[];
  for(const id of ids){const s=data.scenes.find(s=>s.id===id);if(!s)throw Error('Unknown scene '+id);
    for(const cond of conds)for(const cam of cams){if(!s.conditions[cond]||!s.cameras[cam])throw Error('Unknown condition/camera');shots.push({scene:id,cond,cam,file:imageName(id,cond,cam,o.label),cameraOverride:s.cameras[cam].renders?.[o.render]??null});}}
  if(views){if(views.schema!=='hp-random-views/1'||!Array.isArray(views.views))throw Error('Invalid views');
    const seen=new Set(data.scenes.map(s=>s.id));
    for(const v of views.views){if(!/^R[0-9]+$/.test(v.id)||seen.has(v.id))throw Error('Duplicate or invalid random-view id');seen.add(v.id);
      if(!v.camera||v.camera.eyeAboveGround!==1.6||!v.condition||!/^([01]?\d|2[0-3]):[0-5]\d$/.test(v.condition.hour)||v.condition.weather==='thunderstorm')throw Error('Invalid random view');
      const s={id:v.id,name:v.name||v.id,place:v.zone,anchor:{lm:v.camera.lm},conditions:{main:v.condition},cameras:{walk:v.camera}};data.scenes.push(s);shots.push({scene:v.id,cond:'main',cam:'walk',file:imageName(v.id,'main','walk',o.label),zone:v.zone,retryCameras:retryCameras(v)});}}
  return {schema:'hp-golden-plan/1',env:o.env,tree:o.tree,render:o.render,label:o.label,url:bootUrl(json,o.render,o),port:o.port,
    viewport:{width:profile.width,height:profile.height},dpr:profile.dpr,mobile:profile.mobile,touch:profile.touch,seed:json.boot.seed,
    initScripts:[{name:'seed-and-virtual-clock',args:{seed:json.boot.seed},source:virtualClockInit.toString()}],shots,data,
    clips:o.clips==='none'?[]:o.clips.split(',').map(spec=>{const[id,cond,cam]=spec.split(':');const s=json.scenes.find(s=>s.id===id);if(!s||!s.conditions[cond]||!s.cameras[cam])throw Error('Invalid clip selection');return{scene:id,cond,cam,...(o.env==='box'?{seconds:1,fps:12,viewport:{width:320,height:180},framesOnly:true}:json.clips)};})};
}
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.glb':'model/gltf-binary','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.wasm':'application/wasm','.woff2':'font/woff2','.gz':'application/gzip','.ogg':'audio/ogg','.mp3':'audio/mpeg'};
export async function startServer(tree,port,{env='box'}={}) {
  tree=fs.realpathSync(tree);const assetFallback={count:0,examples:[]},notFound=[];
  const server=http.createServer((req,res)=>{
    if(!['GET','HEAD'].includes(req.method)){res.writeHead(405).end();return;}
    let rel;try{rel=decodeURIComponent(new URL(req.url,'http://local').pathname).replace(/^\/+/, '')||'index.html';}catch{res.writeHead(400).end();return;}
    if(rel.includes('\0')||rel.includes('\\')||rel.split('/').includes('..')){res.writeHead(403).end();return;}
    let file=path.resolve(tree,rel);if(!file.startsWith(tree+path.sep)){res.writeHead(403).end();return;}
    if(!fs.existsSync(file)&&env==='box'&&rel.startsWith('assets/')){const lite=path.join(tree,'assets_lite',rel.slice(7));if(fs.existsSync(lite)){file=lite;assetFallback.count++;if(assetFallback.examples.length<30&&!assetFallback.examples.includes(rel))assetFallback.examples.push(rel);}}
    let stat;try{stat=fs.statSync(file);if(stat.isDirectory()){file=path.join(file,'index.html');stat=fs.statSync(file);}if(!stat.isFile()||!fs.realpathSync(file).startsWith(tree+path.sep))throw Error('outside');}catch{if(!notFound.includes(rel))notFound.push(rel);res.writeHead(404,{'Content-Type':'text/plain'}).end('404');return;}
    res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Content-Length':stat.size,'Cache-Control':'no-store'});if(req.method==='HEAD')res.end();else fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res);
  });
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',resolve);});
  return {server,assetFallback,notFound,close:()=>new Promise(r=>{server.close(r);server.closeAllConnections();})};
}
async function startGame(page,env){
  await page.waitForFunction(()=>!!window.__hp?.teleport,null,{timeout:900000,polling:1000});
  if(env==='box')await page.evaluate(()=>{const rt=__hp.post?.scenePass?.sceneRT;if(rt&&rt.samples){rt.samples=0;rt.dispose();}});
  await page.waitForFunction(()=>!document.getElementById('startBtn')?.classList.contains('loading'),null,{timeout:900000,polling:1000});
  await page.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();document.querySelector('#appearanceChoice button[data-gender="male"]')?.click();const s=document.getElementById('mpSolo');if(s&&!s.disabled&&getComputedStyle(s).display!=='none'&&!s.classList.contains('hidden'))s.click();else document.getElementById('startBtn')?.click();});
  await page.waitForFunction(()=>!document.getElementById('titleScreen')||document.getElementById('titleScreen').classList.contains('hidden'),null,{timeout:600000,polling:1000});
  await page.evaluate(async()=>{(await import('/js/ui3/activity-overlay.js')).closeActivity();(await import('/js/phone/registry.js')).closePhone();(await import('/js/ui.js')).closeDialogue();for(const d of document.querySelectorAll('dialog[open]'))d.close();document.querySelector('[data-coach="resident.later"]')?.click();});
  // Match the reference launcher's cleanUI before its top-level visibility rule.
  // Descendants in the touch HUD explicitly restore visibility in product CSS.
  await page.evaluate(()=>{const toolbar=document.getElementById('demoToolbar');if(toolbar)toolbar.hidden=true;
    for(const id of ['titleScreen','hud','dialogue','prompt','toast','banner','touchControls','gpuWarn','minimap']){const el=document.getElementById(id);if(el)el.style.display='none';}});
  await page.addStyleTag({content:'body>*:not(#scene),body>*:not(#scene) *{visibility:hidden!important} #minimap{display:none!important;visibility:hidden!important}'});
}
export function cornerDifference(full,corner) {
  const a=decodePng(full),b=decodePng(corner);let diffPixels=0;
  if(b.width>a.width||b.height>a.height)throw Error('Corner exceeds image');
  for(let y=0;y<b.height;y++)for(let x=0;x<b.width;x++){
    const ai=(y*a.width+a.width-b.width+x)*4,bi=(y*b.width+x)*4;
    if([0,1,2,3].some(c=>a.data[ai+c]!==b.data[bi+c]))diffPixels++;
  }
  return {diffPixels,pass:diffPixels===0,width:b.width,height:b.height};
}
export async function phoneCornerCheck(page,png) {
  const canvas=await page.locator('#scene').boundingBox(),size=Math.min(96,canvas.width,canvas.height);
  const style=await page.addStyleTag({content:'body>*:not(#scene){display:none!important} #minimap{display:none!important}'});
  try{const corner=await page.screenshot({clip:{x:canvas.x+canvas.width-size,y:canvas.y,width:size,height:size},timeout:180000});return cornerDifference(png,corner);}
  finally{await style.evaluate(el=>el.remove());}
}
export async function runCapture(o,plan,{afterShots=null}={}) {
  const dir=path.join(o.out,o.label+'-'+o.render);fs.mkdirSync(dir,{recursive:true});
  const t0=Date.now(),manifest={schema:'hp-golden-run/1',toolVersion:VERSION,tree:o.tree,head:execFileSync('git',['rev-parse','HEAD'],{cwd:o.tree,encoding:'utf8'}).trim(),env:o.env,render:o.render,label:o.label,flags:o.flags,url:plan.url,viewport:plan.viewport,dpr:plan.dpr,seed:plan.seed,scenes:plan.data.scenes,images:[],clips:[],failures:[],pageErrors:[],consoleErrors:[],requestFailures:[],startedAt:new Date().toISOString(),dirtyFiles:execFileSync('git',['status','--porcelain'],{cwd:o.tree,encoding:'utf8'}).trim().split('\n').filter(Boolean),sourceHashes:Object.fromEntries(['js/gfx/golden_hook.js','tools/qa/gfx/golden_scenes.json','tools/qa/gfx/golden.mjs','tools/qa/gfx/clip.mjs'].map(f=>[f,createHash('sha256').update(fs.readFileSync(path.join(o.tree,f))).digest('hex')]))};
  const save=()=>{manifest.wallSeconds=(Date.now()-t0)/1000;fs.writeFileSync(path.join(dir,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');};
  let server,browser,game,page;
  try{
    manifest.phase='serve';save();server=await startServer(o.tree,o.port,{env:o.env});manifest.assetFallback=server.assetFallback;manifest.notFound=server.notFound;
    const init=async pg=>{page=pg;pg.setDefaultTimeout(180000);pg.on('pageerror',e=>manifest.pageErrors.push(e.message));pg.on('console',m=>{if(m.type()==='error'&&manifest.consoleErrors.length<200)manifest.consoleErrors.push(m.text().slice(0,500));});pg.on('requestfailed',r=>manifest.requestFailures.push({path:new URL(r.url()).pathname,error:r.failure()?.errorText}));await pg.context().addInitScript(virtualClockInit,{seed:plan.seed});};
    if(o.env==='box'){
      const {chromium}=await import(process.env.PW_PATH||'/usr/local/lib/node_modules/playwright-core/index.mjs');
      browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',headless:true,timeout:180000,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-networking','--disable-component-update','--no-first-run','--disable-sync','--disable-features=Translate,MediaRouter,OptimizationHints','--mute-audio','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});
      const ctx=await browser.newContext({viewport:plan.viewport,deviceScaleFactor:plan.dpr,isMobile:plan.mobile,hasTouch:plan.touch,serviceWorkers:'block'});page=await ctx.newPage();await init(page);await page.goto(plan.url,{waitUntil:'domcontentloaded',timeout:300000});
    }else{
      // Deliberately lazy: neither --plan nor any box/node test imports gpulock.
      const {openGame}=await import('../launch.mjs');
      game=await openGame({port:o.port,quality:'',start:false,viewport:plan.viewport,deviceScaleFactor:plan.dpr,mobile:plan.mobile,seed:plan.seed,blockServiceWorkers:true,captureNetwork:true,qa:false,extra:new URL(plan.url).search.slice(1),beforeNavigate:init});browser=game.br;page=game.pg;
    }
    manifest.chromium=browser.version();manifest.phase='start game';save();await startGame(page,o.env);manifest.boxOverrides=o.env==='box'?{msaa:0}:null;manifest.bootSeconds=(Date.now()-t0)/1000;save();
    await page.evaluate(async data=>{await import('/js/gfx/golden_hook.js');window.__hp.golden.load(data);},plan.data);
    Object.assign(manifest,await page.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu,profile:__hp.gfx?.profile??null})));save();
    manifest.phase='boot warmup';save();
    manifest.bootWarmup=await page.evaluate(async()=>{__goldenClock.beginShot(60000);await __hp.golden.apply('C1','main','walk');return __hp.golden.settle();});
    manifest.readySeconds=(Date.now()-t0)/1000;save();
    manifest.phase='capture';save();
    for(const shot of plan.shots){const began=Date.now(),entry={...shot,warnings:[]};
      try{
        await page.evaluate(({shot,index})=>{window.__goldenClock.beginShot(60000+index*10000);return window.__hp.golden.apply(shot.scene,shot.cond,shot.cam);},{shot,index:plan.data.scenes.findIndex(s=>s.id===shot.scene)*6+['main','variant'].indexOf(shot.cond)*3+['walk','bike','high'].indexOf(shot.cam)});
        entry.settle=await page.evaluate(()=>window.__hp.golden.settle({minFrames:6}));
        entry.state=await page.evaluate(()=>__hp.golden.state());
        for(const key of ['cityxError','landmarkError'])if(entry.state.queues[key])entry.warnings.push(key+': '+entry.state.queues[key]);
        let quality=await page.evaluate(({source,cam})=>(0,eval)('('+source+')')((x,y)=>__hp.pick(x,y),cam),{source:shotQuality.toString(),cam:shot.cam});
        if(quality.blocked&&shot.retryCameras?.length){
          entry.rejectedViews=[{camera:entry.state.applied.camera,...quality}];
          for(const camera of shot.retryCameras){
            const data=structuredClone(plan.data);data.scenes.find(s=>s.id===shot.scene).cameras[shot.cam]=camera;
            await page.evaluate(async({data,shot})=>{__hp.golden.load(data);__goldenClock.beginShot(60000+Number(shot.scene.slice(1))*10000);await __hp.golden.apply(shot.scene,shot.cond,shot.cam);},{data,shot});
            entry.settle=await page.evaluate(()=>__hp.golden.settle());entry.state=await page.evaluate(()=>__hp.golden.state());
            quality=await page.evaluate(({source,cam})=>(0,eval)('('+source+')')((x,y)=>__hp.pick(x,y),cam),{source:shotQuality.toString(),cam:shot.cam});
            if(!quality.blocked)break;entry.rejectedViews.push({camera:entry.state.applied.camera,...quality});
          }
          await page.evaluate(data=>__hp.golden.load(data),plan.data);
        }
        Object.assign(entry,quality);
        if(quality.blocked){entry.settle.settled=false;entry.settle.reason='blocked view grid';entry.warnings.push('view blocked');}
        if(quality.error)entry.warnings.push('view grid: '+quality.error);
        const file=path.join(dir,shot.file);await canvasScreenshot(page,file);
        const buf=fs.readFileSync(file);entry.sha256=createHash('sha256').update(buf).digest('hex');entry.pixelStats=pixelStats(buf);
        if(o.render==='phone'){entry.phoneCorner=await phoneCornerCheck(page,buf);if(!entry.phoneCorner.pass)entry.warnings.push('phone corner overlay');}
        if(entry.pixelStats.std<4||entry.pixelStats.colors<16)entry.warnings.push('blank');
        if(!entry.settle.settled)entry.warnings.push('not settled');
        if(shot.cam!=='high'&&entry.centerHitDist!==null&&entry.centerHitDist<6)entry.warnings.push('center blocked');

      }catch(e){entry.error=e.stack;entry.warnings.push('capture error');}
      entry.seconds=(Date.now()-began)/1000;entry.pass=entry.warnings.length===0;if(!entry.pass)manifest.failures.push({file:entry.file,warnings:entry.warnings});manifest.images.push(entry);save();console.log(JSON.stringify({shot:shot.file,seconds:entry.seconds,settle:entry.settle?.settled,hit:entry.centerHitDist,warnings:entry.warnings}));
      if(manifest.images.length===3){manifest.firstThreeSecondsPerShot=manifest.images.reduce((n,x)=>n+x.seconds,0)/3;manifest.projectedABCMinutes=(manifest.firstThreeSecondsPerShot*(48+21+48)+(manifest.readySeconds??manifest.bootSeconds)*3)/60;save();}
    }
    if(o.ablations){const baseline=manifest.images.find(s=>s.scene==='C3'&&s.cond==='main'&&s.cam==='walk'&&s.sha256);if(baseline){manifest.ablations=await captureAblations(page,baseline,dir);save();}}
    // Optional diagnostics run after the accepted images in the same browser.
    // They cannot replace an image or change its recorded gate result.
    if(afterShots){manifest.phase='diagnostics';save();await afterShots({page,dir});}
    for(const request of plan.clips){const s=plan.data.scenes.find(s=>s.id===request.scene);await page.evaluate(async r=>{__goldenClock.resume();await __hp.golden.apply(r.scene,r.cond,r.cam);await __hp.golden.settle();},request);
      const original=page.viewportSize();if(o.env==='box')await page.setViewportSize(request.viewport);
      const clip=planClip(s,request.cond,{...plan.data.clips,...request}),rel='clips/'+request.scene+'_'+request.cond+'_'+request.cam;
      manifest.clips.push({directory:rel,...await captureClip(page,clip,path.join(dir,rel),{framesOnly:o.env==='box'})});if(o.env==='box')await page.setViewportSize(original);save();}
  if(manifest.pageErrors.length)manifest.failures.push({pageErrors:manifest.pageErrors.length});
    const missingScripts=manifest.notFound.filter(p=>/\.m?js$/.test(p));if(missingScripts.length)manifest.failures.push({missingScripts});
    manifest.phase='complete';save();
  }catch(e){manifest.fatal=e.stack;manifest.failures.push({fatal:e.message});save();}
  finally{save();if(game)await game.close();else if(browser)await browser.close();if(server)await server.close();}
  return manifest;
}
export function ablationPlan(){return [
  {lever:'seeded random',scene:'C3',cond:'main',action:'random'},
  {lever:'virtual clock',scene:'C3',cond:'main',action:'clock'},
  {lever:'sim pause',scene:'C3',cond:'main',action:'sim'},
  {lever:'wetness pin',scene:'C5',cond:'variant',action:'wetness',from:.6,to:0},
  {lever:'date',scene:'C7',cond:'main',action:'date',from:'2026-06-10',to:'2026-12-15'},
  {lever:'boot seed',scene:'C3',cond:'main',action:null,reason:'Boot geometry cannot be reconstructed by changing the seed after construction; no in-session necessity claim.'},
];}
export async function captureAblations(page,baseline,dir){
  const destination=path.join(dir,'ablations');fs.mkdirSync(destination,{recursive:true});
  const result={probes:[],limitations:['Zero-pixel probes are not evidence that a lever is needed. Boot seed is not proven by an in-session probe.']};
  for(const [i,probe]of ablationPlan().entries()){
    if(!probe.action){result.probes.push({...probe,status:'removed/not proven',diffPixels:null});continue;}
    const control=i+'-control.png',file=i+'-without.png';
    await page.evaluate(async p=>{
      const h=__hp,c=__goldenClock;c.beginShot(60000+Number(p.scene.slice(1))*10000);c.seed(314159);
      await h.golden.apply(p.scene,p.cond,'walk');await h.golden.settle();
    },probe);
    await canvasScreenshot(page,path.join(destination,control));
    const before=await page.evaluate(()=>__hp.golden.state());
    await page.evaluate(async p=>{
      const h=__hp,c=__goldenClock;
      if(p.action==='random')c.seed(271828);
      if(p.action==='clock')c.visual(null);
      if(p.action==='sim')h.golden.pause(false);
      if(p.action==='wetness')h.golden.wetness(0);
      if(p.action==='date')h.world.trees.setDate(12,15);
      await c.step(p.action==='clock'?2:1/30);h.golden.pause(true);
    },probe);
    await canvasScreenshot(page,path.join(destination,file));
    const diff=comparePng(path.join(destination,control),path.join(destination,file));
    result.probes.push({...probe,control,file,before,after:await page.evaluate(()=>__hp.golden.state()),...diff,status:diff.diffPixels?'needed ('+diff.diffPixels+' px differ without it)':'removed/not proven'});
    fs.writeFileSync(path.join(destination,'results.json'),JSON.stringify(result,null,2)+'\n');
  }
  fs.writeFileSync(path.join(destination,'results.json'),JSON.stringify(result,null,2)+'\n');return result;
}
function locateRun(input){const p=path.resolve(input);if(fs.statSync(p).isFile())return p;const direct=path.join(p,'manifest.json');if(fs.existsSync(direct))return direct;const found=fs.readdirSync(p).map(d=>path.join(p,d,'manifest.json')).filter(f=>fs.existsSync(f));if(found.length!==1)throw Error('Use a run directory or manifest path');return found[0];}
export function compareRuns(a,b,out){const ap=locateRun(a),bp=locateRun(b),A=JSON.parse(fs.readFileSync(ap)),B=JSON.parse(fs.readFileSync(bp));
  if(A.schema!=='hp-golden-run/1'||B.schema!==A.schema)throw Error('Invalid run manifest');const images=[];
  for(const x of A.images){const y=B.images.find(y=>y.scene===x.scene&&y.cond===x.cond&&y.cam===x.cam);if(!y)continue;try{images.push({file:x.file,...comparePng(path.join(path.dirname(ap),x.file),path.join(path.dirname(bp),y.file))});}catch(e){images.push({file:x.file,identical:false,error:e.message});}}
  const result={schema:'hp-golden-compare/1',a:ap,b:bp,images,identical:images.length>0&&images.every(x=>x.identical)};fs.writeFileSync(out||path.join(path.dirname(bp),'compare.json'),JSON.stringify(result,null,2)+'\n');return result;}
export async function main(argv,callbacks){const o=parseArgs(argv);if(o.compare){const r=compareRuns(...o.compare);console.log(JSON.stringify(r,null,2));return r.identical?0:1;}
  const json=await loadScenes(new URL('tools/qa/gfx/golden_scenes.json',pathToFileURL(o.tree+path.sep)));
  const [{LM,ROADS_DT},{decodeRB},{RB_B64}]=await Promise.all(['js/mapdata.js','js/buildings_data.js','js/buildings_real.js'].map(f=>import(pathToFileURL(path.join(o.tree,f)).href)));
  const problems=validateScenes(json,{LM,roads:ROADS_DT,footprints:decodeRB(RB_B64)});if(problems.length)throw Error(problems.join('\n'));
  const plan=makePlan(json,o,o.views?JSON.parse(fs.readFileSync(o.views,'utf8')):null);
  if(o.plan){const {data,...printable}=plan;console.log(JSON.stringify(printable,null,2));return 0;}
  const r=await runCapture(o,plan,callbacks);console.log(JSON.stringify({out:path.join(o.out,o.label+'-'+o.render),images:r.images.length,failures:r.failures.length,wallSeconds:r.wallSeconds}));return r.failures.length?1:0;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))main(process.argv.slice(2)).then(code=>{process.exitCode=code;}).catch(e=>{console.error(e.stack);process.exitCode=1;});
