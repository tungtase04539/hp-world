// Explicit native Metal acceptance runner; never imported by the Node tests.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
import {acquireGpu,gpuChromeArgs} from '../gpulock.mjs';
import {PW_URL} from '../pw.mjs';

const ROOT=path.resolve(fileURLToPath(new URL('../../../',import.meta.url)));
const E=path.resolve(process.argv[2]||'');
assert.ok(process.argv[2],'native.mjs <evidence-directory> [--preview|--nq-on-smoke|--diag-only]');
const inventoryOnly=process.argv.includes('--inventory-only'),capturesOnly=process.argv.includes('--captures-only'),preview=process.argv.includes('--preview'),nqOn=process.argv.includes('--nq-on-smoke'),diagOnly=process.argv.includes('--diag-only'),result={preview,nqOn,diagOnly,capturesOnly,inventoryOnly,at:new Date().toISOString(),runs:[],samples:[],errors:[],ok:false};
const sourceHashes=()=>Object.fromEntries(['thptnq.js','thptnq_campus.js','thptnq_campus_materials.js'].map(f=>[f,createHash('sha256').update(fs.readFileSync(path.join(ROOT,'js/lm',f))).digest('hex')]));
result.sourceBefore=sourceHashes();
const cameras=JSON.parse(fs.readFileSync(path.join(E,'cameras.json'),'utf8'));
const save=(name,data)=>fs.writeFileSync(path.join(E,name),JSON.stringify(data,null,2)+'\n');
const progress=()=>save(inventoryOnly?'inventory.json':diagOnly?'diag-retry.json':nqOn?'nq-enabled.json':preview?'native-preview.json':'native.json',result);
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.wasm':'application/wasm','.glb':'model/gltf-binary','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.woff2':'font/woff2','.ogg':'audio/ogg','.mp3':'audio/mpeg','.svg':'image/svg+xml'};
async function serve(root){
  const server=http.createServer((req,res)=>{
    try{
      const rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\//,'')||'index.html';
      let file=path.resolve(root,rel);if(!file.startsWith(root+path.sep))throw Error('path');
      if(!fs.existsSync(file)&&root!==ROOT)file=path.resolve(ROOT,rel);
      if(!file.startsWith(ROOT+path.sep)&&!file.startsWith(root+path.sep))throw Error('path');
      if(!fs.statSync(file).isFile())throw Error('missing');
      res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');res.setHeader('Cache-Control','no-store');
      const stream=fs.createReadStream(file);stream.on('error',()=>res.destroy());stream.pipe(res);
    }catch{res.writeHead(404);res.end('Not found');}
  });
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  return {server,port:server.address().port};
}
let browser,release,servers=[];
const active=new Set();
const median=a=>{const b=a.slice().sort((a,b)=>a-b);return b.length%2?b[(b.length-1)/2]:(b[b.length/2-1]+b[b.length/2])/2;};
const quantile=(a,q)=>a.slice().sort((a,b)=>a-b)[Math.min(a.length-1,Math.floor(a.length*q))];
const mad=a=>{const m=median(a);return median(a.map(v=>Math.abs(v-m)));};
async function boot(version,tier,port,phone=false){
  const row={version,requestedTier:tier,phone,errors:[],pageErrors:[],shaderErrors:[],http:[],blockedExternal:[]};result.runs.push(row);progress();
  const context=await browser.newContext({viewport:phone?{width:390,height:844}:{width:1600,height:1200},deviceScaleFactor:phone?3:1,serviceWorkers:'block'});
  await context.addInitScript(()=>{
    let state=14112026;Math.random=()=>{state=(Math.imul(1664525,state)+1013904223)>>>0;return state/4294967296;};
    const raf=window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame=fn=>raf(ts=>{
      const p=window.__nqMeasure,serial=p?.serial,start=performance.now();if(p&&fn.name==='animate'){p.renderCPU=0;p.sceneStats={};}fn(ts);
      if(p?.active&&fn.name==='animate'&&p.serial!==serial){p.frames.push({cpu:performance.now()-start,renderCPU:p.renderCPU,interval:p.last?ts-p.last:null,...p.sceneStats,textures:window.__hp?.renderer.info.memory.textures});p.last=ts;p.renderCPU=0;}
    });
  });
  await context.route('**/*',route=>{
    const u=new URL(route.request().url());
    if(u.protocol==='http:'&&u.hostname==='127.0.0.1')return route.continue();
    row.blockedExternal.push(u.origin+u.pathname);return route.abort('blockedbyclient');
  });
  const page=await context.newPage();page.setDefaultTimeout(120000);
  page.on('pageerror',e=>{row.pageErrors.push(e.message);row.errors.push(e.message);});
  page.on('console',m=>{if(m.type()==='error'){row.errors.push(m.text().slice(0,500));if(/shader|GL_INVALID|WebGL.*error/i.test(m.text()))row.shaderErrors.push(m.text());}if(m.type()==='warning'&&/\[(lmproc|nq)\]/.test(m.text()))(row.warnings||=[]).push(m.text().slice(0,1000));});
  page.on('response',r=>{if(r.status()>=400)row.http.push({path:new URL(r.url()).pathname,status:r.status()});});
  const start=Date.now();
  await page.goto(`http://127.0.0.1:${port}/index.html?qa=1&qaTier=${tier}&time=10&timefreeze=1&perfstatic=1&nq2011=${nqOn?1:0}`,{waitUntil:'domcontentloaded',timeout:120000});
  await page.waitForFunction(()=>window.__hp?.teleport,null,{timeout:120000});
  await page.evaluate(phone=>{
    const hp=window.__hp;hp.pinQuality(true);hp.setPR(phone?3:1);hp.weather.force('clear',true);hp.setTime(10/24);
    for(const d of document.querySelectorAll('dialog[open]'))d.close();
    document.querySelector('#appearanceChoice [data-gender="male"]')?.click();document.querySelector('#startBtn')?.click();
    for(const id of ['titleScreen','hud','dialogue','prompt','toast','banner','touchControls','demoToolbar']){const el=document.getElementById(id);if(el)el.style.display='none';}
    document.querySelector('[data-coach="resident.later"]')?.click();document.querySelector('.lean-coach-close')?.click();
  },phone);
  await page.waitForFunction(()=>window.__hp?.world?.lmProc?.built&&Object.hasOwn(window.__hp.world.lmProc.built,'thptnq'),null,{timeout:120000});
  if(nqOn){await page.waitForFunction(()=>window.__hp?.nq?.ready,null,{timeout:120000});await page.evaluate(()=>window.__hp.nq.ready);}
  Object.assign(row,await page.evaluate(()=>{
    const hp=window.__hp,gl=hp.renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
    const p=window.__nqMeasure={active:false,frames:[],renderCPU:0,serial:0,sceneStats:{},last:0};
    const render=hp.renderer.render;
    hp.renderer.render=function(scene,camera){const start=performance.now(),out=render.call(this,scene,camera);p.renderCPU+=performance.now()-start;p.serial++;
      if(this.info.render.calls>(p.sceneStats.calls||0))p.sceneStats={calls:this.info.render.calls,triangles:this.info.render.triangles};return out;};
    return {tier:hp.tier,gpu:hp.gpu,renderer:gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER),dpr:hp.renderer.getPixelRatio(),layout:hp.world.lmProc.built.thptnq,procKeys:Object.keys(hp.world.lmProc),worker:{fallback:hp.world.lmProc.fallback,cache:hp.world.lmProc.cache,sourceHash:hp.world.lmProc.sourceHash}};
  }));row.readyMs=Date.now()-start;
  assert.equal(row.tier,tier);assert.equal(row.dpr,phone?3:1);assert.match(row.renderer,/Metal|Apple/);assert.doesNotMatch(row.renderer,/SwiftShader|software|llvmpipe/i);
  const cdp=await context.newCDPSession(page);const run={page,context,cdp,row};active.add(run);progress();
  await page.waitForFunction(()=>window.__nqMeasure?.serial>30,null,{timeout:120000});
  await page.addStyleTag({content:'body * { visibility:hidden !important; } canvas[data-nqcampus-view] { visibility:visible !important; }'});
  await page.evaluate(()=>window.__hp.renderer.domElement.setAttribute('data-nqcampus-view',''));
  row.atlas=await page.evaluate(async()=>{
    let atlas,shutter;__hp.scene.traverse(o=>{for(const m of Array.isArray(o.material)?o.material:o.material?[o.material]:[]){if(m.name==='lm_sign_thptnq')atlas=m;if(m.name==='lm_nq_louvres')shutter=m;}});
    const image=atlas.map.image,W=image.width,cv=document.createElement('canvas');cv.width=W;cv.height=image.height;
    const g=cv.getContext('2d',{willReadFrequently:true});
    const hash=async image=>{g.clearRect(0,0,W,cv.height);g.save();if(image instanceof ImageBitmap&&atlas.map.flipY){g.translate(0,image.height);g.scale(1,-1);}g.drawImage(image,0,0);g.restore();const bytes=g.getImageData(0,0,W,W).data;return [...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(v=>v.toString(16).padStart(2,'0')).join('');};
    const street=await hash(image),emissiveStreet=await hash(atlas.emissiveMap.image);
    const source=await (await fetch('/js/lm/thptnq.js')).text(),a=source.indexOf('  const W = lite ? 512'),b=source.indexOf('  paintCampusAtlas(g, W);',a);
    const workerDocument={createElement(name){const cv=document.createElement(name),get=cv.getContext.bind(cv);cv.getContext=(kind,options)=>get(kind,kind==='2d'?{...options,willReadFrequently:true}:options);return cv;}};
    const original=new Function('document','lite',source.slice(a,b)+'return cv;')(workerDocument,W===512);
    const originalStreet=await hash(original);
    const {paintCampusAtlas}=await import('/js/lm/thptnq_campus_materials.js');
    paintCampusAtlas(original.getContext('2d'),W);
    const paintedStreet=await hash(original);
    return {width:W,height:image.height,street,originalStreet,paintedStreet,streetTexelsPreserved:paintedStreet===originalStreet,transportImage:image.constructor.name,transportFlipY:atlas.map.flipY,emissiveStreet,shutterSide:shutter?.side,emissive:atlas.emissive.toArray()};
  });progress();
  return run;
}
async function freeze(run,on){await run.cdp.send('Page.setWebLifecycleState',{state:on?'frozen':'active'});}
async function ensureWorldCameras(run){
  if(cameras.views.every(v=>v.eyeWorld))return;
  const views=await run.page.evaluate(async views=>{
    const {toWorld}=await import('/js/nq/site.js');const {groundHeightNoDeck}=await import('/js/terrain.js');
    return views.map(v=>{const convert=([u,w,h])=>{const p=toWorld(u,w);return [p.x,groundHeightNoDeck(p.x,p.z)+h,p.z];};return {...v,eyeWorld:convert(v.eyeN),targetWorld:convert(v.targetN)};});
  },cameras.views);
  cameras.views=views;save('cameras.json',cameras);
}
async function view(run,cam){
  await run.page.evaluate(cam=>{
    const hp=window.__hp,c=hp._aerialCam||hp.camera.clone();c.fov=55;c.aspect=innerWidth/innerHeight;c.position.set(...cam.eyeWorld);c.lookAt(...cam.targetWorld);c.updateProjectionMatrix();c.updateMatrixWorld(true);hp._aerialCam=c;
    hp.teleport(cam.eyeWorld[0],cam.eyeWorld[2],0,.2,.1);hp._aerialCam=c;hp.player.group.visible=false;
  },cam);
}
async function shots(run,capture=true){
  await ensureWorldCameras(run);
  const dir=path.join(E,preview?'preview':'A4',run.row.version,'T'+run.row.tier);fs.mkdirSync(dir,{recursive:true});
  for(const cam of cameras.views){
    if(!capture)break;
    if(run.row.version!=='BASE'&&/N049_|N050_/.test(cam.photo)&&run.row.layout?.campus?.classroom?.deferred)continue;
    await view(run,cam);await run.page.waitForTimeout(200);
    await run.page.screenshot({path:path.join(dir,path.basename(cam.photo).replace(/\.jpg$/,'.png')),timeout:30000});
  }
  const trees=await run.page.evaluate(async()=>{
    const hp=window.__hp,c=hp.world.lmProc.built.thptnq?.campus;
    const {toWorld,SITE}=await import('/js/nq/site.js'),{groundHeightNoDeck}=await import('/js/terrain.js'),{pushOut}=await import('/js/nq/glue/collision.js');
    const nqColliders=hp.nq?.state().colliders||[];
    const plants=hp.world.trees?.recs.filter(r=>r.x>-291&&r.x<-192&&r.z>216&&r.z<335).map(r=>({x:r.x,z:r.z,H:r.H,kit:r.kit,sp:r.sp}));
    const routes=Object.fromEntries(Object.entries(c?.routes||{}).map(([id,ps])=>[id,ps.map(([u,v])=>toWorld(u,v))]));
    for(const g of SITE.gateWalkways)routes[g.id]=[{x:g.x,z:g.z},g.inner,SITE.yard.centre];
    let blocked=0,maxRise=0;const examples=[];
    for(const [id,ps]of Object.entries(routes)){
      let y=Math.max(groundHeightNoDeck(ps[0].x,ps[0].z),hp.world.decks.yAt(ps[0].x,ps[0].z,2.48));
      for(let j=1;j<ps.length;j++){const a=ps[j-1],b=ps[j],n=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/.25);
        for(let i=0;i<=n;i++){
          const x=a.x+(b.x-a.x)*i/n,z=a.z+(b.z-a.z)*i/n,ground=groundHeightNoDeck(x,z),next=Math.max(ground,hp.world.decks.yAt(x,z,y));maxRise=Math.max(maxRise,next-y);y=next;
          const p={x,y,z};if(y-ground<=2.5)hp.world.resolveCollisions(p,.45);if(nqColliders.length)pushOut(p,nqColliders,.45);
          const delta=Math.hypot(x-p.x,z-p.z);if(delta>.01){blocked++;if(examples.length<20)examples.push({id,x,z,y,delta,landmark:hp.world.landmarkHit(x,z,.45),circles:hp.world.colliders?.filter(c=>Math.hypot(c.x-x,c.z-z)<c.r+1).map(c=>({x:c.x,z:c.z,r:c.r,proc:c.proc}))});}
        }
      }
    }
    const expected=c?[...c.beds.flatMap(b=>b.trees.map(v=>toWorld((b.u0+b.u1)/2,v))),toWorld(55,19.3),toWorld(c.rear.tree.u,c.rear.tree.v)]:[];
    const ownedPlants=expected.map(p=>plants.filter(r=>Math.hypot(r.x-p.x,r.z-p.z)<.03));
    return {tier:hp.tier,gpu:hp.gpu,plants,ownedPlants,surfaces:hp.world.decks?.terraces.filter(t=>t.id?.startsWith('nq_')),campus:c,legacyGhost:hp.world.colliders.filter(q=>q.r===7.6&&Math.hypot(q.x+246.20836958125474,q.z-231.53429417941638)<.05),liveAccess:{blocked,maxRise,nqColliderCount:nqColliders.length,examples}};
  });run.row.installed=trees;progress();
}
async function deterministic(run){
  run.row.deterministic=[];
  await run.page.evaluate(()=>__hp.setTime(10/24));
  for(const [bin,cam]of [['yard',cameras.views[0]],['street',{eyeWorld:[-183,3.65,274.6],targetWorld:[-200,6,274.6]}]]){
    await view(run,cam);await run.page.waitForTimeout(500);
    await run.page.evaluate(()=>{const p=__nqMeasure;p.frames=[];p.last=0;p.active=true;});
    await run.page.waitForFunction(()=>__nqMeasure.frames.length>=60,null,{timeout:30000});
    const frames=await run.page.evaluate(()=>{__nqMeasure.active=false;return __nqMeasure.frames;});
    run.row.deterministic.push({bin,frames:frames.length,calls:median(frames.map(f=>f.calls)),callRange:[Math.min(...frames.map(f=>f.calls)),Math.max(...frames.map(f=>f.calls))],triangles:median(frames.map(f=>f.triangles)),triangleRange:[Math.min(...frames.map(f=>f.triangles)),Math.max(...frames.map(f=>f.triangles))],textures:median(frames.map(f=>f.textures)),cpu:{p50:quantile(frames.map(f=>f.cpu),.5),p95:quantile(frames.map(f=>f.cpu),.95)},stalls:frames.filter(f=>f.cpu>100).length});
    if(bin==='street')await run.page.screenshot({path:path.join(E,`street-${run.row.version}-T${run.row.tier}.png`)});
  }
  run.row.textureInventory=await run.page.evaluate(()=>{
    const textures=new Map(),add=t=>{if(t?.isTexture)textures.set(t.uuid,t);};
    __hp.scene.traverse(o=>{for(const m of Array.isArray(o.material)?o.material:o.material?[o.material]:[])for(const v of Object.values(m))add(v);});
    add(__hp.scene.background);add(__hp.scene.environment);
    const rows=[...textures.values()].map(t=>{
      const image=Array.isArray(t.image)?t.image[0]:t.image,w=image?.width||0,h=image?.height||0,layers=Array.isArray(t.image)?t.image.length:1;
      return {name:t.name||'',width:w,height:h,layers,mipmaps:t.generateMipmaps,rgba8MipEstimateBytes:Math.ceil(w*h*layers*4*(t.generateMipmaps?4/3:1)),format:t.format,type:t.type};
    });return {method:'Resident scene texture dimensions; RGBA8 plus generated mip chain estimate, not driver VRAM or a timing gate',rows,bytes:rows.reduce((n,r)=>n+r.rgba8MipEstimateBytes,0)};
  });
  progress();
}
async function sample(run,tag,attempt=0){
  const yard=cameras.views[0],street={eyeWorld:[-183,3.65,274.6],targetWorld:[-200,6.0,274.6]};
  await run.page.evaluate(()=>{__hp.setTime(10/24);__hp.weather.force('clear',true);});
  await view(run,yard);await run.page.waitForTimeout(10000);
  const bins=[];
  for(const [bin,cam]of [['yard',yard],['street',street]]){
    await view(run,cam);
    await run.page.evaluate(()=>{const p=window.__nqMeasure;p.frames=[];p.renderCPU=0;p.last=0;p.active=true;});
    await run.page.waitForTimeout(15000);
    const frames=await run.page.evaluate(()=>{const p=window.__nqMeasure;p.active=false;return p.frames;});
    assert.ok(frames.length>=30,'real rendered frames in sample');
    const metrics={};for(const key of ['cpu','renderCPU'])metrics[key]={p50:quantile(frames.map(f=>f[key]),.5),p95:quantile(frames.map(f=>f[key]),.95)};
    bins.push({bin,frames:frames.length,metrics,calls:quantile(frames.map(f=>f.calls),.5),triangles:quantile(frames.map(f=>f.triangles),.5),textures:quantile(frames.map(f=>f.textures),.5),stalls:frames.filter(f=>f.cpu>100).length});
  }
  const row={tier:run.row.tier,gpu:run.row.gpu,version:run.row.version,tag,attempt,warmSeconds:10,sampleSeconds:30,bins};result.samples.push(row);progress();console.log('NQCAMPUS_SAMPLE '+JSON.stringify(row));
}
async function liveWalk(final,tier){
  final.row.walk=await final.page.evaluate(async()=>{
    const hp=window.__hp,{toWorld}=await import('/js/nq/site.js');hp._aerialCam=null;hp.setTime(21/24);
    const start=toWorld(56.8,19.0);hp.teleport(start.x,start.z,0,.15,3);hp.pState.pos.y=2.48;
    const end=toWorld(56.8,13.4),dx=end.x-start.x,dz=end.z-start.z;
    const yaw=Math.atan2(-dx,-dz);hp.teleport(start.x,start.z,yaw,.15,3);hp.pState.pos.y=2.48;
    return {start:{x:hp.pState.pos.x,y:hp.pState.pos.y,z:hp.pState.pos.z},target:end,yaw};
  });
  const walkStarted=Date.now();
  await final.page.keyboard.down('w');
  try{
    await final.page.waitForFunction(({target,startY})=>Math.hypot(__hp.pState.pos.x-target.x,__hp.pState.pos.z-target.z)<=.3&&__hp.pState.pos.y-startY>=1.8,{target:final.row.walk.target,startY:final.row.walk.start.y},{timeout:15000,polling:'raf'});
  }finally{await final.page.keyboard.up('w');}
  final.row.walk.inputMilliseconds=Date.now()-walkStarted;
  final.row.walk.end=await final.page.evaluate(()=>({x:__hp.pState.pos.x,y:__hp.pState.pos.y,z:__hp.pState.pos.z}));
  const walk=final.row.walk;
  walk.displacement=Math.hypot(walk.end.x-walk.start.x,walk.end.z-walk.start.z);walk.rise=walk.end.y-walk.start.y;
  walk.distanceToLanding=Math.hypot(walk.end.x-walk.target.x,walk.end.z-walk.target.z);
  assert.ok(walk.displacement>=4.5&&walk.rise>=1.8&&walk.distanceToLanding<=.5,'real W-input climbs the supported stair flight onto the landing');
  await final.page.screenshot({path:path.join(E,`night-stair-T${tier}.png`)});progress();
}
async function acceptance(tier,base,final,attempt=0){
  await freeze(final,true);await freeze(base,false);
  for(let i=0;i<3;i++)await sample(base,'noise-'+i,attempt);
  for(let i=0;i<6;i++)for(const run of (i%2?[final,base]:[base,final])){
    await freeze(run===base?final:base,true);await freeze(run,false);await sample(run,'pair-'+i,attempt);
  }
  await freeze(base,true);await freeze(final,false);await liveWalk(final,tier);
}
async function ownerShots(run){
  const dir=path.join(E,'owner');fs.mkdirSync(dir,{recursive:true});
  const selected=cameras.views.filter(c=>/N037\.jpg|N041\.jpg|N043_|N065\.jpg|N124\.jpg/.test(c.photo));
  for(const hour of [10,21]){
    await run.page.evaluate(hour=>__hp.setTime(hour/24),hour);
    for(const cam of selected){
      if(run.row.phone&&cam.photo==='N041.jpg')continue;
      await view(run,cam);await run.page.waitForTimeout(350);
      const name=path.basename(cam.photo).replace(/\.jpg$/,'');
      await run.page.screenshot({path:path.join(dir,`${name}-T${run.row.tier}-${run.row.phone?'phone390x844-DPR3':'desktop1600x1200-DPR1'}-${hour===21?'night21':'day10'}.png`)});
    }
  }
  run.row.captureViewport=await run.page.evaluate(()=>({css:[innerWidth,innerHeight],dpr:devicePixelRatio,renderDpr:__hp.renderer.getPixelRatio(),buffer:[__hp.renderer.domElement.width,__hp.renderer.domElement.height]}));
  await run.page.evaluate(()=>__hp.setTime(10/24));progress();
}
function compareTier(tier,attempt){
  const comparisons=[];
  for(const bin of ['yard','street'])for(const metric of ['cpu','renderCPU'])for(const percentile of ['p50','p95']){
    const rows=result.samples.filter(s=>s.tier===tier&&s.attempt===attempt),get=s=>s.bins.find(b=>b.bin===bin).metrics[metric][percentile];
    const noise=rows.filter(s=>s.tag.startsWith('noise')).map(get),base=rows.filter(s=>s.version==='BASE'&&s.tag.startsWith('pair')).map(get),final=rows.filter(s=>s.version==='final').map(get);
    const b=median(base),f=median(final),noiseFraction=mad(noise)/median(noise),allow=Math.min(.05*b,Math.max(.02*b,2*mad(noise)));
    comparisons.push({tier,attempt,bin,metric,percentile,base:b,final:f,baseNoise:noise,noiseFraction,allow,regression:f-b,pass:noiseFraction<=.05&&f-b<=allow});
  }return comparisons;
}
async function diagnose(port){
  const log=fs.openSync(path.join(E,diagOnly?'diag-retry.log':'diag.log'),'w');
  try{
    const child=spawn('python3',[path.join(E,'deadline.py'),'240','node','tools/diag.mjs','--port',String(port)],{cwd:ROOT,stdio:['ignore',log,log]});
    return await new Promise(resolve=>child.once('exit',resolve));
  }finally{fs.closeSync(log);}
}
try{
  if(diagOnly){
    servers.push(await serve(ROOT));result.port=servers[0].port;result.diagExit=await diagnose(result.port);result.ok=result.diagExit===0;
  }else{
  release=await acquireGpu('NQCAMPUS native Metal',900000);
  const {chromium}=await import(PW_URL);
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,timeout:30000,args:[...gpuChromeArgs(),'--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});
  servers.push(await serve(ROOT));
  if(inventoryOnly){
    for(const tier of [0,1,2,3]){
      const run=await boot('inventory-final',tier,servers[0].port);await ensureWorldCameras(run);await shots(run,false);await deterministic(run);
      await run.context.close();active.delete(run);progress();
    }
  }
  else if(nqOn){
    for(const tier of [1,3]){
      const run=await boot('NQ-enabled-smoke',tier,servers[0].port);
      await run.page.evaluate(async()=>{const {SITE}=await import('/js/nq/site.js');__hp.teleport(SITE.yard.centre.x,SITE.yard.centre.z,0,.1,3);});await run.page.waitForTimeout(1500);
      await shots(run,false);
      run.row.nq=await run.page.evaluate(async()=>{
        const hp=window.__hp,{SITE,inYard}=await import('/js/nq/site.js'),state=hp.nq.state();
        const anchors=SITE.gateWalkways.map(g=>({id:g.id,inner:g.inner,inYard:inYard(g.inner.x,g.inner.z,.45)}));
        const mesh=hp.scene.children.find(m=>m.name==='lmp_thptnq_flat');
        const landmarkCloth=mesh?{indices:mesh.geometry.index.count,drawRange:mesh.geometry.drawRange,hidden:mesh.geometry.drawRange.count<mesh.geometry.index.count}:null;
        return {ready:true,anchors,centreInYard:inYard(SITE.yard.centre.x,SITE.yard.centre.z,.45),role:state.role,yard:state.yard,colliders:state.colliders,landmarkCloth,apiKeys:Object.keys(hp.nq),qaKeys:Object.keys(hp.nq.qa)};
      });
      assert.equal(run.row.installed.liveAccess.blocked,0);assert.equal(run.row.nq.centreInYard,true);
      assert.ok(run.row.nq.yard.includes('flag'));assert.equal(run.row.nq.landmarkCloth?.hidden,true,'one visible optional NQ cloth');
      await run.context.close();active.delete(run);progress();
    }
  }
  else if(preview){
    const run=await boot('development-preview',Number(process.env.NQCAMPUS_PREVIEW_TIER||3),servers[0].port);await shots(run);
    if(process.argv.includes('--surface-probe')){
      await view(run,cameras.views.find(c=>c.photo==='N041.jpg'));await run.page.waitForTimeout(300);
      run.row.surfaceProbe=await run.page.evaluate(async()=>{
        const T=await import('/lib/three.module.js'),camera=__hp._aerialCam,ray=new T.Raycaster();
        const hits=[];for(const xy of [[.1,.1],[.4,0],[-.2,-.2]]){ray.setFromCamera(new T.Vector2(...xy),camera);const h=ray.intersectObjects(__hp.scene.children,true)[0];if(h)hits.push({name:h.object.name,material:h.object.material.name,uv:h.uv?.toArray(),point:h.point.toArray()});}
        const changed=[];__hp.scene.traverse(o=>{if(o.material?.name==='lm_sign_thptnq'){changed.push({name:o.name,receiveShadow:o.receiveShadow});o.receiveShadow=false;}});return {hits,changed};
      });
      await run.page.waitForTimeout(300);await run.page.screenshot({path:path.join(E,'surface-without-received-shadow.png')});
      await run.page.evaluate(async()=>{
        const T=await import('/lib/three.module.js');__hp.scene.traverse(o=>{if(o.material?.name==='lm_sign_thptnq'){o.receiveShadow=true;o.material.shadowSide=T.BackSide;}if(o.isLight&&o.shadow)o.shadow.needsUpdate=true;});__hp.renderer.shadowMap.needsUpdate=true;
      });
      await run.page.waitForTimeout(500);await run.page.screenshot({path:path.join(E,'surface-backside-shadow.png')});
    }
    await run.page.evaluate(()=>{__nqMeasure.active=true;__nqMeasure.frames=[];});await run.page.waitForTimeout(1000);run.row.perfSanity=await run.page.evaluate(()=>({frames:__nqMeasure.frames.length,last:__nqMeasure.frames.at(-1)}));await run.context.close();active.delete(run);
  }
  else{
    servers.push(await serve(path.join(E,'base-tree')));
    save('owned-servers.json',{pid:process.pid,cwd:ROOT,ports:servers.map(s=>s.port)});
    result.comparisons=[];
    for(const tier of [1,3]){
      const base=await boot('BASE',tier,servers[1].port);await shots(base);await freeze(base,true);
      const final=await boot('final',tier,servers[0].port);await shots(final);
      if(capturesOnly){
        await deterministic(final);await freeze(final,true);await freeze(base,false);await deterministic(base);await freeze(base,true);await freeze(final,false);
        await liveWalk(final,tier);if(tier===3)await ownerShots(final);
        for(const run of [base,final]){await run.context.close();active.delete(run);}
        continue;
      }
      await acceptance(tier,base,final);
      let comparisons=compareTier(tier,0);
      if(comparisons.some(c=>c.noiseFraction>.05)){console.log('NQCAMPUS_NOISE_REPEAT T'+tier);await acceptance(tier,base,final,1);comparisons=compareTier(tier,1);}
      result.comparisons.push(...comparisons);progress();
      for(const run of [base,final]){await run.context.close();active.delete(run);}
    }
    const phone=await boot('final-phone',1,servers[0].port,true);await ownerShots(phone);await phone.context.close();active.delete(phone);
    // The host permits one Chrome child per Apple lease. Give the diagnostic
    // its own lease after closing this browser, while our ephemeral server stays.
    await browser.close();browser=null;release?.();release=null;
    if(!capturesOnly)result.diagExit=await diagnose(servers[0].port);
  }
  result.ok=result.runs.every(r=>!r.pageErrors.length&&!r.shaderErrors.length)&&(inventoryOnly||preview||nqOn||capturesOnly||result.comparisons.every(c=>c.pass));
  }
}catch(error){result.errors.push(error.stack);console.error(error.stack);}
finally{
  result.sourceAfter=sourceHashes();result.sourceFrozen=JSON.stringify(result.sourceBefore)===JSON.stringify(result.sourceAfter);
  if(!result.sourceFrozen){result.ok=false;result.errors.push('production source changed during capture');}
  const base404=new Set(result.runs.filter(r=>r.version==='BASE').flatMap(r=>r.http.filter(h=>h.status===404).map(h=>h.path)));
  result.boot404=result.runs.filter(r=>r.version.startsWith('final')).map(r=>({version:r.version,tier:r.tier,paths:[...new Set(r.http.filter(h=>h.status===404).map(h=>h.path))],newPaths:[...new Set(r.http.filter(h=>h.status===404&&!base404.has(h.path)).map(h=>h.path))]}));
  for(const run of active)await run.context.close().catch(()=>{});
  await browser?.close();for(const {server}of servers){server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}release?.();progress();
}
console.log('NQCAMPUS_NATIVE '+JSON.stringify({ok:result.ok,preview,errors:result.errors,runs:result.runs.map(r=>({version:r.version,tier:r.tier,gpu:r.gpu,errors:r.errors.length}))}));
if(!result.ok)process.exitCode=1;
