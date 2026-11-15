// CENTRALSTRIP private, native Metal audit. Ephemeral local servers; no deployment.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {acquireGpu,gpuChromeArgs} from '../gpulock.mjs';
import {PW_URL} from '../pw.mjs';
import {installGroundCapture,captureGround} from '../opsq_ground_probe.mjs';
import {checkGround} from '../opsq_ground_check.mjs';
import {checkStripGround,captureStripSeams} from './ground_check.mjs';
import {projectedFlags,flagVisibility,installFlagCapture} from './flag_visibility.mjs';
import {decodePng} from '../gfx/png.mjs';
const ROOT=fileURLToPath(new URL('../../../',import.meta.url));
const A=process.argv.slice(2),opt=(k,d)=>{const i=A.indexOf('--'+k);return i<0?d:A[i+1];};
const E=path.resolve(opt('out')),BASE=path.resolve(opt('base')),stage=opt('stage','base');
const cameras=JSON.parse(fs.readFileSync(path.join(E,'cameras.json')));
const captureViews=cameras.views.filter(v=>!opt('views')||opt('views').split(',').includes(v.id));
const runtimeFiles=['js/world.js','js/lm/centralstrip.js','js/lm/nhahat.js','js/lm/trienlam.js','js/lm/lechan.js','js/lm/quanhoa.js','js/lm/registry.js','js/lm/kit.js','content/v2/ui/landmark_labels.json'];
const sourceHashes=()=>Object.fromEntries(runtimeFiles.map(p=>[p,createHash('sha256').update(fs.readFileSync(path.join(ROOT,p))).digest('hex')]));
const report={stage,runs:[],errors:[],started:new Date().toISOString(),sourceHashes:sourceHashes(),baseSourceHashes:Object.fromEntries(runtimeFiles.map(p=>[p,createHash('sha256').update(fs.readFileSync(path.join(BASE,p))).digest('hex')])),cameras,cameraHash:createHash('sha256').update(fs.readFileSync(path.join(E,'cameras.json'))).digest('hex')};
const flush=()=>fs.writeFileSync(path.join(E,'native-'+stage+'.json'),JSON.stringify(report,null,2));
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.woff2':'font/woff2','.wasm':'application/wasm'};
async function serve(root){
 const server=http.createServer((req,res)=>{const p=decodeURIComponent(new URL(req.url,'http://localhost').pathname),f=path.resolve(root,'.'+(p==='/'?'/index.html':p));
 if(p==='/_centralstrip_fixture.html'){res.setHeader('Content-Type','text/html');res.end('<!doctype html><script type=\"importmap\">{\"imports\":{\"three\":\"/lib/three.module.js\",\"three/addons/\":\"/lib/jsm/\"}}</script>');return;}
 if(!f.startsWith(path.resolve(root)+path.sep)){res.writeHead(403);res.end();return;}
 fs.stat(f,(err,s)=>{if(err||!s.isFile()){res.writeHead(404);res.end();return;}res.setHeader('Content-Type',mime[path.extname(f)]||'application/octet-stream');fs.createReadStream(f).pipe(res);});});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));return {server,origin:'http://127.0.0.1:'+server.address().port};
}
async function boot(browser,origin,tier,v2=false,mobile=false){
 const ctx=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1448,height:1086},deviceScaleFactor:mobile?3:1,serviceWorkers:'block'});
 await ctx.route('**/*',route=>{const u=new URL(route.request().url());return ['data:','blob:'].includes(u.protocol)||u.origin===origin?route.continue():route.abort('blockedbyclient');});
 await ctx.addInitScript(()=>{const real=requestAnimationFrame.bind(window),pending=[];let paused=false;window.requestAnimationFrame=fn=>paused?(pending.push(fn),0):real(fn);window.__centralstripSetPaused=value=>{paused=value;if(!value)for(const fn of pending.splice(0))real(fn);};let s=1411;Math.random=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};localStorage.setItem('hp3d.coach.enabled','off');localStorage.setItem('hp3d.lastPos',JSON.stringify({x:15,z:80,t:Date.now()}));});
 const pg=await ctx.newPage(),errors=[],failedResponses=[],warnings=[];
 if(stage==='opsq')await installGroundCapture(pg);
 else if(['base','preedit','visual','final','mobile'].includes(stage))await installFlagCapture(pg);
 pg.on('pageerror',e=>errors.push('pageerror: '+e.message));pg.on('console',m=>{if(m.type()==='warning')warnings.push(m.text().slice(0,500));});pg.on('console',m=>{if(m.type()==='error')errors.push('console: '+m.text().slice(0,400));});
 pg.on('response',r=>{if(r.status()>=400)failedResponses.push({status:r.status(),path:new URL(r.url()).pathname});});
 await pg.goto(origin+'/index.html?qa=1&qaTier='+tier+'&quality='+(tier<=1?'lite':'full')+'&time=12&timefreeze=1&weather=clear&traffic=off'+(v2?'&v2=1':'&v2=0'),{waitUntil:'domcontentloaded',timeout:120000});
 await pg.waitForFunction(()=>window.__hp?.teleport,null,{timeout:180000});
 await pg.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();document.querySelector('#appearanceChoice [data-gender="male"]')?.click();document.getElementById('startBtn')?.click();const hp=__hp;hp.pinQuality(true);hp.world.lmProc?.releaseIdle?.();hp.camOcclusion?.(false);hp.traffic?.setEnabled(false);hp.player.group.visible=false;hp.resident?.coach?.setEnabled?.(false);hp.resident?.practice?.('later');});
 await pg.waitForFunction(()=>!window.__hp.world.lmProc?.pending,null,{timeout:120000});
 await pg.waitForFunction(()=>!document.getElementById('startBtn')?.classList.contains('loading'),null,{timeout:120000});
 await pg.evaluate(()=>{for(const id of ['titleScreen','hud','dialogue','prompt','toast','banner','touchControls','demoToolbar','gpuWarn']){const e=document.getElementById(id);if(e)e.style.display='none';}for(const e of document.querySelectorAll('dialog[open]'))e.close();});
 await pg.addStyleTag({content:'#coach-overlay,#resident-coach,.lean-coach-tip{display:none!important}'});
 const identity=await pg.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu,DPR:__hp.renderer.getPixelRatio(),browserDPR:devicePixelRatio,time:__hp.dayNight.t,weather:__hp.weather?.kind}));
 if(identity.tier!==tier||!/Apple|Metal/i.test(identity.gpu)||/SwiftShader|llvmpipe|software/i.test(identity.gpu))throw Error('native tier/GPU mismatch '+JSON.stringify(identity));
 return {ctx,pg,errors,failedResponses,warnings,identity};
}
async function camera(pg,v){
 await pg.setViewportSize({width:v.viewport[0],height:v.viewport[1]});
 return pg.evaluate(v=>{const hp=__hp,T=hp.THREE,w=hp.world,pose=a=>[a[0],w.groundHeightNoDeck(a[0],a[1])+a[2],a[1]],cam=new T.PerspectiveCamera(v.fov||55,v.viewport[0]/v.viewport[1],.05,12000);cam.position.set(...pose(v.eye));cam.lookAt(...pose(v.target));if(v.roll)cam.rotateZ(v.roll);cam.updateMatrixWorld(true);cam.updateProjectionMatrix();hp.teleport(v.eye[0],v.eye[1],0,.1,.1);hp._aerialCam=cam;hp.player.group.visible=false;hp.setTime(.5);
 const ties=(v.ties||[]).map(t=>{const q=new T.Vector3(...t.world).project(cam),pixel=[(q.x+1)*v.viewport[0]/2,(1-q.y)*v.viewport[1]/2];return {...t,projected:pixel,errorDiagonal:Math.hypot(pixel[0]-t.photo[0],pixel[1]-t.photo[1])/Math.hypot(...v.viewport)};});
 return {eye:cam.position.toArray(),target:pose(v.target),fov:cam.fov,roll:v.roll||0,viewport:v.viewport,ties};},v);
}
async function inventory(pg){return pg.evaluate(async()=>{
 const hp=__hp,w=hp.world,kits=(await import('/js/gfx/kits/runtime.js')).kitsState();let fades=0;hp.scene.traverse(o=>{if(o.userData.lmOriginalMaterial)fades++;});let tris=0,calls=0,textureBytes=0;const textures=new Set();
 hp.scene.traverse(o=>{if(o.isMesh&&o.geometry){calls++;tris+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3*(o.isInstancedMesh?o.count:1);}for(const m of Array.isArray(o.material)?o.material:[o.material])if(m)for(const k of ['map','normalMap','emissiveMap','alphaMap','roughnessMap','aoMap']){const t=m[k],im=t?.image;if(t&&!textures.has(t)&&im?.width&&im?.height){textures.add(t);textureBytes+=im.width*im.height*4*4/3;}}});
 const surfaceHits=[[-272,180],[-268,190],[208.8,35.1]].map(([x,z])=>{
   const ray=new hp.THREE.Raycaster(new hp.THREE.Vector3(x,15,z),new hp.THREE.Vector3(0,-1,0)),hits=[];
   hp.scene.traverse(m=>{if(!m.isMesh||m.isInstancedMesh||!m.geometry.attributes.position?.array)return;for(const h of ray.intersectObject(m,false))if(h.point.y>=1.8&&h.point.y<=2.5&&h.face?.normal.y>.8)hits.push({mesh:m.name,material:(Array.isArray(m.material)?m.material[h.face.materialIndex]:m.material)?.name,y:h.point.y});});
   return {x,z,hits:hits.sort((a,b)=>b.y-a.y).slice(0,8)};
 });
 return {kits,fades,contextLost:hp.renderer.getContext().isContextLost(),wholeScene:{tris,calls,textureBytes},vegetation:w.trees?.stats?.(),trees:(w.trees?.recs||[]).filter(r=>r.x>=-340&&r.x<=560&&r.z>=-240&&r.z<=260),lmProc:{built:w.lmProc?.built,pending:w.lmProc?.pending,complete:w.lmProc?.complete,error:w.lmProc?.error,fallback:w.lmProc?.fallback,cache:w.lmProc?.cache,slices:w.lmProc?.slices,fonts:w.lmProc?.fonts},strip:w.centralstrip,surfaceHits,render:{...hp.renderer.info.render},memory:{...hp.renderer.info.memory}};
});}
async function sample(pg,seconds){
  return pg.evaluate(async seconds=>{
    const hp=__hp,r=hp.renderer,original=r.render,frames=[],render=[],calls=[],triangles=[];
    let last=performance.now(),frameCPU=0,frameCalls=0,frameTriangles=0;
    r.render=function(...args){const start=performance.now();try{return original.apply(this,args);}finally{
      frameCPU+=performance.now()-start;frameCalls+=r.info.render.calls;frameTriangles+=r.info.render.triangles;
    }};
    const deadline=performance.now()+seconds*1000;
    try{while(performance.now()<deadline){await new Promise(requestAnimationFrame);const now=performance.now();frames.push(now-last);last=now;
      render.push(frameCPU);calls.push(frameCalls);triangles.push(frameTriangles);frameCPU=frameCalls=frameTriangles=0;
    }}finally{r.render=original;}
    const summarize=a=>{a.sort((a,b)=>a-b);return {n:a.length,p50:a[Math.floor(a.length*.5)],p95:a[Math.floor(a.length*.95)]};};
    return {raw:{frame:[...frames.slice(1)],renderCPU:[...render.slice(1)],calls:[...calls.slice(1)],triangles:[...triangles.slice(1)]},frame:summarize(frames.slice(1)),renderCPU:summarize(render.slice(1)),calls:summarize(calls.slice(1)),triangles:summarize(triangles.slice(1))};
  },seconds);
}

// Count actual render submissions by object/material, including merged world
// calls. This separates the pavilion buckets from shared vegetation and props.

async function workerProof(browser,origin,tier){
 const ctx=await browser.newContext(),rows=[];
 await ctx.route('**/*',route=>{const u=new URL(route.request().url());return ['data:','blob:'].includes(u.protocol)||u.origin===origin?route.continue():route.abort('blockedbyclient');});
 for(const requested of ['miss','hit']){
  const pg=await ctx.newPage();await pg.goto(origin+'/_centralstrip_fixture.html?qa=1&quality='+(tier===1?'lite':'full')+'&lmproc=only:nhahat,trienlam,lechan,quanhoa');
  const r=await pg.evaluate(async()=>{const [T,index,terrain]=await Promise.all([import('/lib/three.module.js'),import('/js/lm/index.js'),import('/js/terrain.js')]);const world={lmMasses:[],facadeMats:[],farHideList:[]},scene=new T.Scene(),colliders=[],solids=[],plants=[];
   const state=await index.buildProcLandmarks(scene,{world,LAND_H:2,groundHeightNoDeck:terrain.groundHeightNoDeck,colliders,lmSolids:solids,addCollider(x,z,r){colliders.push({x,z,r});},lmSolid(ring,key){solids.push({ring,key});},veg:{plant(...args){plants.push(args);}}});state.releaseIdle?.();await state.done;
   return {apis:{Worker:typeof Worker,OffscreenCanvas:typeof OffscreenCanvas,createImageBitmap:typeof createImageBitmap,workerMarker:!!globalThis.__LM_WORKER},fallback:state.fallback,complete:state.complete,error:state.error,cache:state.cache,built:state.built,plants,solids,colliders};});rows.push({requested,...r});await pg.close();
 }
 await ctx.close();return {tier,rows};
}
async function comparisonSheets(browser){
 const P=opt('photos',process.env.MAC_ATTACH_DIR?path.join(process.env.MAC_ATTACH_DIR,'jobs-out/PHOTOREF_1411'):null);if(!P)throw Error('--photos must name the private attached PHOTOREF directory');const pg=await browser.newPage();
 const data=p=>{const ext=path.extname(p)==='.jpg'?'jpeg':'png';return 'data:image/'+ext+';base64,'+fs.readFileSync(p).toString('base64');};
 fs.mkdirSync(path.join(E,'private'),{recursive:true});
 for(const v of cameras.views){const rows=[1,3].map(tier=>({tier,images:[data(path.join(P,v.photo)),data(path.join(E,'base-T'+tier+'-'+v.id+'.png')),data(path.join(E,'final-T'+tier+'-'+v.id+'.png'))]}));
  const result=await pg.evaluate(async({rows,id})=>{const cv=document.createElement('canvas');cv.width=1728;cv.height=928;const g=cv.getContext('2d');g.fillStyle='#eeeeee';g.fillRect(0,0,cv.width,cv.height);for(let r=0;r<rows.length;r++){for(let j=0;j<3;j++){const im=new Image();im.src=rows[r].images[j];await im.decode();g.drawImage(im,j*576,r*464+32,576,432);g.fillStyle='#222222';g.font='18px sans-serif';g.fillText(id+' T'+rows[r].tier+' '+['owner reference (private)','pinned BASE','candidate'][j],j*576+8,r*464+23);}}return cv.toDataURL('image/png');},{rows,id:v.id});
  fs.writeFileSync(path.join(E,'private',v.id+'-photo-base-final.png'),Buffer.from(result.split(',')[1],'base64'));
 }
 await pg.close();
}
let lease,browser;const servers=[];
try{
 const base=await serve(BASE),final=await serve(ROOT);servers.push(base.server,final.server);report.origins={base:base.origin,final:final.origin};
 console.log('CENTRALSTRIP_GPU waiting for native Metal lease');lease=await acquireGpu('CENTRALSTRIP '+stage,1200000);
 const args=[...gpuChromeArgs(),'--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows','--mute-audio'];
 if(!args.includes('--use-angle=metal')||args.some(a=>/swiftshader|d3d11/i.test(a)))throw Error('Metal-only launcher required');
 const {chromium}=await import(PW_URL);browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args,timeout:120000});report.launch={headless:true,args};
 for(const tier of (stage==='sheets'?[]:opt('tiers')?opt('tiers').split(',').map(Number):stage==='mobile'?[1]:[1,3])){
  if(stage==='worker'){
   report.runs.push(await workerProof(browser,final.origin,tier));flush();
  }else if(stage==='opsq'){
   const g=await boot(browser,final.origin,tier);
   await g.pg.waitForTimeout(6000);
   const capture=await captureGround(g.pg);
   capture.sourceHash=createHash('sha256').update(['js/world.js','js/foot_surface.js','js/lm/quanhoa.js'].map(f=>fs.readFileSync(path.join(ROOT,f))).join('\n')).digest('hex');
   capture.sourceSha=execFileSync('git',['rev-parse','HEAD'],{cwd:ROOT,encoding:'utf8',timeout:10000}).trim();capture.sourceFiles=sourceHashes();capture.capturedAt=new Date().toISOString();capture.errors=g.errors;
   const baseline=JSON.parse(fs.readFileSync(path.join(ROOT,'tests/fixtures/opsq/base_t3.json')));
   const raw=checkGround(capture,{base:baseline});capture.stripSeams=await captureStripSeams(g.pg,raw.fails.filter(f=>f.rule==='C3'));
   const result=checkStripGround(capture,{base:baseline});
   const name='opsq-T'+tier;fs.writeFileSync(path.join(E,name+'.json'),JSON.stringify(capture)+'\n');fs.writeFileSync(path.join(E,name+'.check.json'),JSON.stringify(result,null,2)+'\n');
   report.runs.push({tier,identity:g.identity,ok:result.ok,stats:result.stats,scan:capture.scan,errors:g.errors});flush();console.log('CENTRALSTRIPF_OPSQ '+JSON.stringify(report.runs.at(-1)));
   if(!result.ok)process.exitCode=1;await g.ctx.close();
  }else if(stage==='perf'||stage==='noise'){
   const pages={base:await boot(browser,base.origin,tier)};await pages.base.pg.evaluate(()=>__centralstripSetPaused(true));
   if(stage==='perf'){pages.final=await boot(browser,final.origin,tier);await pages.final.pg.evaluate(()=>__centralstripSetPaused(true));}
   const schedule=[...Array.from({length:3},(_,noise)=>({kind:'base',noise})),...(stage==='perf'?Array.from({length:6},(_,pair)=>(pair%2?['final','base']:['base','final']).map(kind=>({kind,pair}))).flat():[])];
   for(const item of schedule){
    if(JSON.stringify(sourceHashes())!==JSON.stringify(report.sourceHashes))throw Error('runtime source changed during matched performance capture');
    const g=pages[item.kind],row={tier,...item,identity:g.identity,errors:g.errors,failedResponses:g.failedResponses,warnings:g.warnings,views:[]};console.log('CENTRALSTRIP_PERF '+JSON.stringify({tier,...item}));await g.pg.evaluate(()=>__centralstripSetPaused(false));
    // Representative changed boulevard plus protected pavilion control. Keep
    // each view's full 10 s warm-up and 30 s raw sample as a distinct bin.
    for(const id of ['N160','N003']){const v=cameras.views.find(v=>v.id===id),annotation=await camera(g.pg,v);await g.pg.waitForTimeout(10000);row.views.push({id,control:id==='N003',annotation,timings:await sample(g.pg,30)});}
    row.inventory=await inventory(g.pg);report.runs.push(row);flush();await g.pg.evaluate(()=>__centralstripSetPaused(true));
   }
   for(const g of Object.values(pages))await g.ctx.close();
  }else if(stage==='shelter'){
   const row={tier,modes:[]},v={id:'shelter',eye:[-25,25,1.7],target:[-31.74,19.58,1.5],viewport:[1448,1086]};report.runs.push(row);
   for(const on of [false,true]){
    const g=await boot(browser,final.origin,tier,on);
    if(on){
     await g.pg.locator('.v2-origin [data-origin-focus="start"]').waitFor({state:'visible',timeout:45000});
     await g.pg.locator('.v2-origin [data-origin-focus="start"]').click();
     const accept=g.pg.locator('.v2-origin-confirm [data-origin-focus="accept"]');
     await g.pg.waitForTimeout(250);if(await accept.isVisible())await accept.click();
     await g.pg.waitForFunction(()=>!document.querySelector('.v2-origin')?.getClientRects().length,null,{timeout:30000});
     await g.pg.waitForFunction(()=>!!__hp.scene.getObjectByName('g15-street'),null,{timeout:30000});
    }
    const annotation=await camera(g.pg,v);await g.pg.waitForTimeout(2000);
    if(on){const close=g.pg.locator('button:visible').filter({hasText:/^\s*(Đóng|Close)\s*$/}).first();if(await close.count())await close.click();await g.pg.waitForTimeout(300);}
    const roof=await g.pg.evaluate(()=>{
     const hp=__hp,T=hp.THREE,c=Math.cos(-1.52),s=Math.sin(-1.52),gy=hp.world.groundHeightNoDeck(-31.74,19.58);let area=0,triangles=0;const points=[];
     hp.scene.updateMatrixWorld(true);hp.scene.traverse(m=>{if(!m.isMesh||!m.geometry||!(m.userData.gfxSys==='street'||m.name.startsWith('centralstrip_')))return;const P=m.geometry.attributes.position,I=m.geometry.index?.array||Array.from({length:P.count},(_,i)=>i);for(let i=0;i<I.length;i+=3){const p=[0,1,2].map(j=>new T.Vector3().fromBufferAttribute(P,I[i+j]).applyMatrix4(m.matrixWorld)),q=p.map(p=>{const x=p.x+31.74,z=p.z-19.58;return [x*c-z*s,p.y-gy,x*s+z*c];});if(q.every(p=>Math.abs(p[0])<2.15&&Math.abs(p[2])<.95&&p[1]>2.35&&p[1]<2.85)){const cross=new T.Vector3().subVectors(p[1],p[0]).cross(new T.Vector3().subVectors(p[2],p[0]));if(cross.y/cross.length()>.99&&cross.length()/2>1){area+=cross.length()/2;triangles++;points.push(...q);}}}});
     return {topArea:area,topTriangles:triangles,width:points.length?Math.max(...points.map(p=>p[0]))-Math.min(...points.map(p=>p[0])):0,depth:points.length?Math.max(...points.map(p=>p[2]))-Math.min(...points.map(p=>p[2])):0,originModalVisible:!!document.querySelector('.v2-origin')?.getClientRects().length,blockingUi:[...document.querySelectorAll('button')].some(b=>b.getClientRects().length&&/^\s*(Đóng|Close)\s*$/.test(b.textContent))};
    });
    const shot='shelter-'+(on?'ON':'OFF')+'-T'+tier+'.png';await g.pg.screenshot({path:path.join(E,shot)});
    row.modes.push({on,identity:g.identity,annotation,roof,inventory:await inventory(g.pg),shot,errors:g.errors,warnings:g.warnings});flush();await g.ctx.close();
   }
   flush();
  }else if(stage==='mobile'){
   const kind=opt('kind','final'),prefix='mobile-'+kind+'-T'+tier+'-',g=await boot(browser,kind==='base'?base.origin:final.origin,tier,false,true),row={tier,kind,identity:g.identity,errors:g.errors,failedResponses:g.failedResponses,warnings:g.warnings,views:[]};
   for(const id of ['N014','N155']){
    if(!captureViews.some(v=>v.id===id))continue;
    const original=cameras.views.find(v=>v.id===id),v={...original,...original.mobile,viewport:[390,844],ties:[]},annotation=await camera(g.pg,v);
    if(opt('render-dpr'))await g.pg.evaluate(pr=>__hp.setPR(pr),g.identity.DPR);
    await g.pg.waitForTimeout(1500);
    const production=opt('render-dpr')?{shot:prefix+id+'-production.png',raster:await g.pg.evaluate(()=>({browserDPR:devicePixelRatio,rendererDPR:__hp.renderer.getPixelRatio(),drawingBuffer:__hp.renderer.getDrawingBufferSize(new __hp.THREE.Vector2()).toArray()}))}:null;
    if(production)await g.pg.screenshot({path:path.join(E,production.shot)});
    if(opt('render-dpr'))await g.pg.evaluate(pr=>__hp.setPR(pr),+opt('render-dpr'));
    await g.pg.waitForTimeout(1500);
    const raster=await g.pg.evaluate(()=>({browserDPR:devicePixelRatio,rendererDPR:__hp.renderer.getPixelRatio(),drawingBuffer:__hp.renderer.getDrawingBufferSize(new __hp.THREE.Vector2()).toArray()}));
    if(opt('render-dpr')&&raster.rendererDPR!==+opt('render-dpr'))throw Error('requested render DPR was not applied '+JSON.stringify(raster));
    const shot=prefix+id+'.png';await g.pg.screenshot({path:path.join(E,shot)});
    const sign=await g.pg.evaluate(()=>{
     const hp=__hp,T=hp.THREE,points=[];let texture=null;
     hp.scene.traverse(m=>{for(const part of m.userData.centralstripParts||[])if(part.kind==='fuel_sign'){
      const P=m.geometry.attributes.position,I=m.geometry.index?.array;if(!P?.array||!I)return;
      for(let i=part.start;i<part.start+part.count;i++){const p=new T.Vector3().fromBufferAttribute(P,I[i]).applyMatrix4(m.matrixWorld).project(hp._aerialCam);points.push([(p.x+1)*innerWidth/2,(1-p.y)*innerHeight/2]);}
      const im=m.material.map?.image;texture=im?{width:im.width,height:im.height}:null;
     }});return {points,texture};
    });
    if(id==='N014'&&sign.points.length){
     const xs=sign.points.map(p=>p[0]),ys=sign.points.map(p=>p[1]),x=Math.max(0,Math.floor(Math.min(...xs))-8),y=Math.max(0,Math.floor(Math.min(...ys))-8);
     const clip={x,y,width:Math.min(390-x,Math.ceil(Math.max(...xs))+8-x),height:Math.min(844-y,Math.ceil(Math.max(...ys))+8-y)};
     if(clip.width>0&&clip.height>0){
      sign.crop=prefix+id+'-sign.png';sign.cropCSS=clip;
      await g.pg.screenshot({path:path.join(E,sign.crop),clip});
     }
    }
    row.views.push({id,annotation,shot,raster,sign,...(production?{production}:{})});
   }
   row.inventory=await inventory(g.pg);report.runs.push(row);flush();await g.ctx.close();
  }else{
   const kind=stage==='base'?'base':stage==='preedit'?'preedit':'final',g=await boot(browser,kind==='base'?base.origin:final.origin,tier),row={tier,kind,identity:g.identity,errors:g.errors,failedResponses:g.failedResponses,warnings:g.warnings,views:[]};
   console.log('CENTRALSTRIP_GPU '+JSON.stringify({tier,kind}));
   for(const v of captureViews){const annotation=await camera(g.pg,v);await g.pg.waitForTimeout(1500);const timings=await sample(g.pg,1),shot=kind+'-T'+tier+'-'+v.id+'.png';await g.pg.screenshot({path:path.join(E,shot)});const flags=v.id==='N155'?await projectedFlags(g.pg):null,visibility=flags?flagVisibility(decodePng(path.join(E,shot)),flags):null;row.views.push({id:v.id,annotation,timings,shot,...(flags?{flags,visibility}:{})});if(visibility){fs.writeFileSync(path.join(E,'flag-visibility-'+kind+'-T'+tier+'.json'),JSON.stringify({sourceHashes:kind==='base'?report.baseSourceHashes:report.sourceHashes,annotation,shot,projectedFlags:flags,...visibility},null,2)+'\n');console.log('CENTRALSTRIP_FLAGS '+JSON.stringify({kind,tier,visible:visibility.visible,total:visibility.total,pass:visibility.pass}));}}
   row.inventory=await inventory(g.pg);report.runs.push(row);flush();
   if(stage==='final'){
    const v={id:'shelter',eye:[-25,25,1.7],target:[-31.74,19.58,1.5],viewport:[1448,1086]};await camera(g.pg,v);await g.pg.waitForTimeout(1500);await g.pg.screenshot({path:path.join(E,'shelter-OFF-T'+tier+'.png')});
    await camera(g.pg,cameras.views.find(v=>v.id==='N163'));await g.pg.evaluate(()=>__hp.setTime(21/24));await g.pg.waitForTimeout(1500);await g.pg.screenshot({path:path.join(E,'night-T'+tier+'.png')});
    const on=await boot(browser,final.origin,tier,true);await camera(on.pg,v);await on.pg.waitForTimeout(3000);await on.pg.screenshot({path:path.join(E,'shelter-ON-T'+tier+'.png')});row.shelterOn={identity:on.identity,inventory:await inventory(on.pg),errors:on.errors,warnings:on.warnings};flush();await on.ctx.close();
    row.worker=await workerProof(browser,final.origin,tier);flush();
   }
   await g.ctx.close();
  }
 }
 if(JSON.stringify(sourceHashes())!==JSON.stringify(report.sourceHashes))throw Error('runtime source changed during native evidence capture');
 if(stage==='final'||stage==='sheets')await comparisonSheets(browser);

}catch(e){report.errors.push(e.stack||String(e));console.error(e.stack||e);process.exitCode=1;}
finally{if(browser)await browser.close();lease?.();for(const s of servers){s.closeAllConnections();await new Promise(r=>s.close(r));}report.finished=new Date().toISOString();report.serversStopped=true;flush();}
