// Native Metal evidence. Local ports are allocated by the OS; one GPU lease.
// No source/asset writes and no private photograph is served to the game.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { acquireGpu,gpuChromeArgs } from '../gpulock.mjs';
import { PW_URL } from '../pw.mjs';

const ROOT=fileURLToPath(new URL('../../../',import.meta.url));
const A=process.argv.slice(2),opt=(k,d)=>{const i=A.indexOf('--'+k);return i<0?d:A[i+1];};
const E=path.resolve(opt('out')),BASE=path.resolve(opt('base')),stage=opt('stage','smoke');
const report={qaInstrumentation:'Object3D.add creation stack only; identical BASE/candidate; no scene mutation',stage,started:new Date().toISOString(),runs:[],errors:[],measurement:'frame-total renderer CPU and draw work'};
const runtimeFiles=['js/lm/nhaken.js','js/lm/nhaken_floor.js','js/lm/nhaken_materials.js','js/lm/registry.js','js/lm/index.js','js/world.js','js/landmarks.js'];
const sourceHashes=()=>Object.fromEntries(runtimeFiles.map(p=>[p,createHash('sha256').update(fs.readFileSync(path.join(ROOT,p))).digest('hex')]));
report.sourceHashes=sourceHashes();
report.streamAnchor={local:[0,18],reason:'same unobstructed player/streaming position in BASE and final; photographed camera follows frozen independent poses'};
const write=(name,value)=>fs.writeFileSync(path.join(E,name),JSON.stringify(value,null,2));
const flush=()=>write('native-'+stage+'.json',report);
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.woff2':'font/woff2','.wasm':'application/wasm'};
const compact='<!doctype html><meta charset="utf-8"><script type="importmap">{"imports":{"three":"/lib/three.module.js","three/addons/":"/lib/jsm/"}}</script>';
async function serve(root){
  const server=http.createServer((req,res)=>{
    const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    if(pathname==='/_nhaken_fixture.html'){res.setHeader('Content-Type','text/html');res.end(compact);return;}
    const file=path.resolve(root,'.'+(pathname==='/'?'/index.html':pathname));
    if(!file.startsWith(path.resolve(root)+path.sep)){res.writeHead(403);res.end();return;}
    if(pathname==='/lib/three.core.js'){
      res.setHeader('Content-Type','text/javascript');
      res.end(fs.readFileSync(file,'utf8')+`\nconst qaAdd=Object3D.prototype.add;Object3D.prototype.add=function(...objects){for(const o of objects)if(o?.userData&&!o.userData.qaCreation)o.userData.qaCreation=new Error().stack;return qaAdd.apply(this,objects);};`);return;
    }
    fs.stat(file,(err,s)=>{if(err||!s.isFile()){res.writeHead(404);res.end();return;}
      res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');
      fs.createReadStream(file).pipe(res);});
  });
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  return {server,origin:'http://127.0.0.1:'+server.address().port};
}
const views=[
  {id:'N000',eye:[0,1.65,20.5],target:[.6,4.5,0],fov:55},
  {id:'N010',eye:[0,1.65,28.5],target:[-.9,4.5,0],fov:55},
  {id:'N001',eye:[-14,1.65,20],target:[-8,3.5,0],fov:55},
  {id:'N003',eye:[14,1.65,20],target:[8,1.8,0],fov:55},
  {id:'N005',eye:[0,3.9,6.5],target:[0,.54,0],fov:65},
  {id:'park-control',eye:[-30,1.65,35],target:[-30,3.5,20],fov:55},
];
const th=Math.atan2(.631,.775),c=Math.cos(th),s=Math.sin(th);
const pose=p=>[475+p[0]*c+p[2]*s,p[1],-153-p[0]*s+p[2]*c];
const cameraFile=path.join(E,'cameras.json');
if(!fs.existsSync(cameraFile))write('cameras.json',{frozenBeforeAB:true,units:'metres above ground',origin:[475,-153],groundY:null,deckAboveGround:.54,viewport:[1600,1200],DPR:1,dayHour:10,weather:'clear',seed:1411,
  calibration:'One calibration from original framing and frozen estimated dimensions; floor seed 1.30 replaced by surveyed .54. Off-axis framing in the two obliques preserves the photographed setting.',
  views:views.map(v=>({...v,worldEyeXZ:pose(v.eye),worldTargetXZ:pose(v.target)}))});
const cameras=JSON.parse(fs.readFileSync(cameraFile,'utf8'));

async function initContext(browser){
  const context=await browser.newContext({viewport:{width:1600,height:1200},deviceScaleFactor:1,serviceWorkers:'block'});
  await context.addInitScript(()=>{
    let seed=1411;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
    localStorage.setItem('hp3d.coach.enabled','off');
    localStorage.setItem('hp3d.lastPos',JSON.stringify({x:475,z:-153,t:Date.now()}));
  });
  return context;
}
async function boot(browser,origin,tier){
  const ctx=await initContext(browser),pg=await ctx.newPage(),errors=[],failedResponses=[];
  pg.on('pageerror',e=>errors.push('pageerror: '+e.message));
  pg.on('console',m=>{if(m.type()==='error')errors.push('console: '+m.text().slice(0,400));});
  pg.on('response',r=>{if(r.status()>=400)failedResponses.push({status:r.status(),path:new URL(r.url()).pathname});});
  const started=Date.now();
  await pg.goto(origin+'/index.html?qa=1&quality='+(tier===1?'lite':'full')+'&time=10&timefreeze=1&weather=clear&traffic=off',{waitUntil:'domcontentloaded',timeout:120000});
  await pg.waitForFunction(()=>window.__hp?.teleport,null,{timeout:180000});
  await pg.evaluate(()=>{
    for(const d of document.querySelectorAll('dialog[open]'))d.close();
    document.querySelector('#appearanceChoice [data-gender="male"]')?.click();
    document.getElementById('startBtn')?.click();
    const hp=__hp;hp.pinQuality(true);hp.world.lmProc?.releaseIdle?.();hp.camOcclusion?.(false);
    hp.traffic?.setEnabled(false);hp.player.group.visible=false;
    hp.resident?.coach?.setEnabled?.(false);hp.resident?.practice?.('later');
  });
  await pg.waitForFunction(()=>!window.__hp.world.lmProc?.pending,null,{timeout:120000});
  await pg.waitForFunction(()=>!document.getElementById('startBtn')?.classList.contains('loading'),null,{timeout:120000});
  await pg.evaluate(()=>{
    for(const id of ['titleScreen','hud','dialogue','prompt','toast','banner','touchControls','demoToolbar','gpuWarn']){const e=document.getElementById(id);if(e)e.style.display='none';}
    for(const e of document.querySelectorAll('dialog[open]'))e.close();
  });
  await pg.addStyleTag({content:'#coach-overlay,#resident-coach,.lean-coach-tip{display:none!important}'});
  const identity=await pg.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu,pr:__hp.renderer.getPixelRatio(),seed:1411,time:__hp.dayNight.t,weather:__hp.weather?.kind,readyMs:performance.now()}));
  if(identity.tier!==tier||!/Apple|Metal/i.test(identity.gpu)||/SwiftShader|llvmpipe|software/i.test(identity.gpu))throw Error('native tier/GPU mismatch '+JSON.stringify(identity));
  return {ctx,pg,errors,failedResponses,identity,bootMs:Date.now()-started};
}
async function camera(pg,view){
  return pg.evaluate(async({v,th})=>{
    const {DIMENSIONS:D}=await import('/js/lm/nhaken.js');
    const hp=__hp,T=hp.THREE,ground=hp.world.groundHeightNoDeck(475,-153),c=Math.cos(th),s=Math.sin(th);
    const p=a=>[475+a[0]*c+a[2]*s,ground+a[1],-153-a[0]*s+a[2]*c];
    const cam=new T.PerspectiveCamera(v.fov,1600/1200,.05,12000);
    cam.position.set(...p(v.eye));cam.lookAt(...p(v.target));cam.updateMatrixWorld(true);cam.updateProjectionMatrix();hp._aerialCam=cam;
    hp.teleport(475+18*s,-153+18*c,0,.1,.1);hp._aerialCam=cam;hp.player.group.visible=false;hp.setTime(10/24);
    const ring=r=>Array.from({length:8},(_,i)=>[r*Math.cos(Math.PI/8+i*Math.PI/4),r*Math.sin(Math.PI/8+i*Math.PI/4)]);
    const project=a=>{const q=new T.Vector3(...p(a)).project(cam);return [(q.x+1)*800,(1-q.y)*600];};
    const roof=ring(D.lowerRadius).map(([x,z])=>project([x,D.lowerEave,z])),upper=ring(D.upperRadius).map(([x,z])=>project([x,D.upperEave,z]));
    return {worldEye:cam.position.toArray(),worldTarget:p(v.target),FOV:cam.fov,deckY:ground+.54,
      projectedTies:{lowerLeft:roof.reduce((a,b)=>a[0]<b[0]?a:b),lowerRight:roof.reduce((a,b)=>a[0]>b[0]?a:b),upperLeft:upper.reduce((a,b)=>a[0]<b[0]?a:b),upperRight:upper.reduce((a,b)=>a[0]>b[0]?a:b),peak:project([0,D.finialTop,0]),deckCentre:project([0,.54,5.2*Math.cos(Math.PI/8)])}};
  },{v:view,th});
}
async function inventory(pg){return pg.evaluate(({th})=>{
  const hp=__hp,w=hp.world,T=hp.THREE,c=Math.cos(th),s=Math.sin(th),ground=w.groundHeightNoDeck(475,-153),walk=[];
  for(let z=-6.75;z<=6.75;z+=.25){const xw=475+z*s,zw=-153+z*c,p={x:xw,z:zw,y:ground};w.resolveCollisions(p,.35);
    walk.push({z,push:Math.hypot(p.x-xw,p.z-zw),support:w.decks.topAt(xw,zw,0)-ground});}
  const nearby=w.colliders.filter(q=>Math.hypot(q.x-475,q.z+153)<15).map(q=>({...q,d:Math.hypot(q.x-475,q.z+153)}));
  const palms=(w.trees?.recs||[]).filter(r=>Math.hypot(r.x-475,r.z+153)<40&&r.sp===5).map(r=>({x:r.x,z:r.z,sp:r.sp}));
  const treeSpecies=w.trees?.stats?.().bySpecies;
  let allTris=0,allCalls=0;const textures=new Set();let textureBytes=0;
  hp.scene.traverse(o=>{if(o.isMesh&&o.geometry){allCalls++;allTris+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3*(o.isInstancedMesh?o.count:1);}
    for(const m of Array.isArray(o.material)?o.material:[o.material])if(m)for(const k of ['map','normalMap','emissiveMap','alphaMap','roughnessMap','aoMap']){
      const t=m[k],im=t?.image;if(t&&!textures.has(t)&&im?.width&&im?.height){textures.add(t);textureBytes+=im.width*im.height*4*4/3;}}});
  return {ground,deck:ground+.54,walk,maxCapsulePush:Math.max(...walk.map(p=>p.push)),nearbyColliders:nearby,
    legacy54:nearby.filter(q=>q.r===5.4&&q.d<.1).length,treesNear:palms,treeSpecies,
    terraces:w.decks.terraces.filter(t=>t.id?.startsWith('nhaken_')),pavilion:w.lmProc?.built?.nhaken,
    installedVegetation:w.trees?.stats?.(),wholeScene:{calls:allCalls,triangles:allTris,textureBytes},render:{...hp.renderer.info.render},memory:{...hp.renderer.info.memory}};
},{th});}

async function nativeCanvas(browser,origin,tier){
  const ctx=await initContext(browser),pg=await ctx.newPage();
  await pg.goto(origin+'/_nhaken_fixture.html?qa=1&quality='+(tier===1?'lite':'full')+'&lmproc=only:nhaken');
  const result=await pg.evaluate(async tier=>{
    const {drawNhakenFloor,FLOOR_PALETTE:P}=await import('/js/lm/nhaken_floor.js'),size=tier===1?512:1024;
    const cv=document.createElement('canvas');cv.width=cv.height=size;const g=cv.getContext('2d',{willReadFrequently:true});drawNhakenFloor(g,size,1411);
    const data=g.getImageData(0,0,size,size).data,R=size*3.2/10.4;
    const colors=Object.entries(P).map(([k,v])=>[k,[1,3,5].map(i=>parseInt(v.slice(i,i+2),16))]);
    const sample=(x,y)=>{const out=[0,0,0];let n=0;for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){
      const at=((Math.round(y)+dy)*size+Math.round(x)+dx)*4;for(let k=0;k<3;k++)out[k]+=data[at+k];n++;}return out.map(v=>v/n);};
    const classify=rgb=>colors.map(([k,c])=>[k,c.reduce((n,v,i)=>n+(v-rgb[i])**2,0)]).sort((a,b)=>a[1]-b[1])[0][0];
    const sectors=Array.from({length:2048},(_,i)=>{const a=i*Math.PI*2/2048;return classify(sample(size/2+R*.84*Math.cos(a),size/2+R*.84*Math.sin(a)));});
    const redRuns=sectors.filter((k,i)=>k==='red'&&sectors[(i+2047)%2048]!=='red').length;
    const ring=Array.from({length:360},(_,i)=>{const a=i*Math.PI/180;return classify(sample(size/2+R*.971*Math.cos(a),size/2+R*.971*Math.sin(a)));});
    const radii=Array.from({length:180},(_,i)=>{const a=i*Math.PI/90;for(let r=1.018;r>.93;r-=.001){if(classify(sample(size/2+R*r*Math.cos(a),size/2+R*r*Math.sin(a)))==='black')return r;}return 0;});
    const pixels=Array.from({length:400},(_,i)=>data[((10+Math.floor(i/20))*size+10+i%20)*4]);
    const mean=pixels.reduce((a,b)=>a+b)/pixels.length,variance=pixels.reduce((a,b)=>a+(b-mean)**2,0)/pixels.length;
    const samples={};for(const [key] of colors){const found=[];for(let y=10;y<size-10&&found.length<3;y+=7)for(let x=10;x<size-10&&found.length<3;x+=7){const rgb=sample(x,y);if(classify(rgb)===key)found.push({xy:[x,y],rgb});}samples[key]=found;}
    return {tier,size,redRuns,ringClosed:ring.every(k=>k==='black'),circularity:(Math.max(...radii)-Math.min(...radii))/radii.reduce((a,b)=>a+b,0)*radii.length,grainVariance:variance,samples,png:cv.toDataURL('image/png')};
  },tier);
  fs.writeFileSync(path.join(E,'canvas-T'+tier+'.png'),Buffer.from(result.png.split(',')[1],'base64'));delete result.png;
  await ctx.close();return result;
}
async function workerProof(browser,origin,tier){
  const ctx=await initContext(browser),results=[];
  for(const cache of ['miss','hit']){
    const pg=await ctx.newPage();await pg.goto(origin+'/_nhaken_fixture.html?qa=1&quality='+(tier===1?'lite':'full')+'&lmproc=only:nhaken');
    const row=await pg.evaluate(async()=>{
      const [T,index,terrain,bridges]=await Promise.all([import('/lib/three.module.js'),import('/js/lm/index.js'),import('/js/terrain.js'),import('/js/bridges.js')]);
      const world={lmMasses:[],facadeMats:[],decks:bridges.makeDeckIndex([]),farHideList:[]},scene=new T.Scene(),solids=[],colliders=[],plants=[];
      const state=await index.buildProcLandmarks(scene,{world,LAND_H:2,groundHeightNoDeck:terrain.groundHeightNoDeck,colliders,lmSolids:solids,
        addCollider(x,z,r){colliders.push({x,z,r});},lmSolid(ring,key){solids.push({ring,key});},veg:{plant(...args){plants.push(args);}}});
      state.releaseIdle?.();await state.done;
      const floor=scene.children.filter(o=>o.name==='lmp_nhaken_nhaken_floor');
      return {fallback:state.fallback,complete:state.complete,error:state.error,cache:state.cache,pavilion:state.built.nhaken,floors:floor.length,
        terraces:world.decks.terraces.length,solids:solids.length,plants:plants.length,floorSize:floor[0]?.material.map.image.width};
    });
    results.push({requested:cache,...row});await pg.close();
  }
  await ctx.close();return {tier,runs:results};
}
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
    return {frame:summarize(frames.slice(1)),renderCPU:summarize(render.slice(1)),calls:summarize(calls.slice(1)),triangles:summarize(triangles.slice(1))};
  },seconds);
}

// Count actual render submissions by object/material, including merged world
// calls. This separates the pavilion buckets from shared vegetation and props.
async function attribute(pg) {
  return pg.evaluate(async()=>{
    const hp=__hp, rows={}, saved=[];
    hp.scene.traverse(o=>{if(!o.isMesh)return;const prior=o.onBeforeRender;saved.push([o,prior]);
      o.onBeforeRender=function(renderer,scene,camera,geometry,material,group){
        const key=this.uuid;
        rows[key]??={uuid:this.uuid,creation:this.userData.qaCreation,ancestry:(()=>{const a=[];for(let p=this;p;p=p.parent)a.push({name:p.name,type:p.type,position:p.position.toArray(),dyn:!!p.userData.dyn});return a;})(),worldMatrix:this.matrixWorld.toArray(),name:this.name,material:material.name,type:material.type,calls:0,
          triangles:(geometry.index?.count??geometry.attributes.position.count)/3,
          instances:this.isInstancedMesh?this.count:1,vertexColors:material.vertexColors,
          map:material.map?.name||null,color:material.color?.getHexString(),program:material.customProgramCacheKey(),
          attributes:Object.keys(geometry.attributes),centre:geometry.boundingSphere?.center.toArray(),radius:geometry.boundingSphere?.radius};
        rows[key].calls++;prior.call(this,renderer,scene,camera,geometry,material,group);
      };});
    let frames=0;const render=hp.renderer.render;
    hp.renderer.render=function(...args){if(args[0]===hp.scene)frames++;return render.apply(this,args);};
    try{for(let i=0;i<6;i++)await new Promise(requestAnimationFrame);}
    finally{hp.renderer.render=render;for(const [o,prior]of saved)o.onBeforeRender=prior;}
    return {renderPasses:frames,rows:Object.values(rows).map(r=>({...r,callsPerRender:r.calls/frames}))};
  });
}

async function paletteProof(pg,view) {
  return pg.evaluate(async({th,id})=>{
    const hp=__hp,T=hp.THREE,cam=hp._aerialCam,ground=hp.world.groundHeightNoDeck(475,-153);
    const {PALETTE}=await import('/js/lm/nhaken.js'),{FLOOR_PALETTE}=await import('/js/lm/nhaken_floor.js');
    const c=Math.cos(th),s=Math.sin(th),world=a=>new T.Vector3(475+a[0]*c+a[2]*s,ground+a[1],-153-a[0]*s+a[2]*c);
    const ray=new T.Raycaster(),objects=[];
    hp.scene.traverseVisible(o=>{if(o.isMesh&&o.layers.test(cam.layers)&&!/^sky/.test(o.name))objects.push(o);});
    const rows={shafts:[],tiles:[],floorCream:[]},rejects=[];
    const candidates=[];
    if(id==='N000'){
      for(const x of [-1.837,1.837])for(const y of [1.8,2.5,3.2])candidates.push(['shafts',[x,y,4.69]]);
      for(const x of [-.8,0,.8]){
        candidates.push(['tiles',[x,5.73,4.320]]);
        candidates.push(['tiles',[x*.4,8.615,1.8335]]);
      }
    }else if(id==='N005')for(let x=-1.5;x<=1.5;x+=.25)for(let z=-1.5;z<=1.5;z+=.25)candidates.push(['floorCream',[x,.54,z]]);
    const pixels=new Map();
    for(const [key,local]of candidates){
      const target=world(local),screen=target.clone().project(cam);ray.setFromCamera(new T.Vector2(screen.x,screen.y),cam);
      const hit=ray.intersectObjects(objects,false)[0];
      if(!hit||hit.point.distanceTo(target)>.10){rejects.push({key,local,reason:'occluded',hit:hit?.object.name});continue;}
      const color=hit.object.geometry.attributes.color;
      if(key!=='floorCream'){
        const want=new T.Color(PALETTE[key==='shafts'?'shaft':'tile']);
        if(!color||new T.Color().fromBufferAttribute(color,hit.face.a).toArray().some((v,i)=>Math.abs(v-want.toArray()[i])>.04)){
          rejects.push({key,local,reason:'different surface',hit:hit.object.name});continue;}
      }else{
        const map=hit.object.material.map;if(!map||!hit.uv||hit.uv.x>.5)continue;
        if(!pixels.has(map)){const cv=document.createElement('canvas');cv.width=map.image.width;cv.height=map.image.height;const g=cv.getContext('2d',{willReadFrequently:true});g.drawImage(map.image,0,0);pixels.set(map,{w:cv.width,h:cv.height,data:g.getImageData(0,0,cv.width,cv.height).data});}
        const im=pixels.get(map),x=Math.min(im.w-1,Math.floor(hit.uv.x*im.w)),y=Math.min(im.h-1,Math.floor((1-hit.uv.y)*im.h)),at=(y*im.w+x)*4;
        const rgb=[...im.data.slice(at,at+3)],cream=new T.Color(FLOOR_PALETTE.cream);const want=cream.getHexString().match(/../g).map(v=>parseInt(v,16));
        if(Math.hypot(...rgb.map((v,i)=>v-want[i]))>16)continue;
      }
      const q=hit.point.clone().project(cam);
      rows[key].push({local,world:hit.point.toArray(),xy:[(q.x+1)*800,(1-q.y)*600],mesh:hit.object.name,uv:hit.uv?.toArray()});
    }
    return {method:'first visible full-world ray hit and matching vertex paint / cream atlas texel; separate shadow-free render',rows,rejects};
  },{th,id:view.id});
}

async function nightProof(pg) {
  return pg.evaluate(({th})=>{
    const hp=__hp,T=hp.THREE,cam=hp._aerialCam,c=Math.cos(th),s=Math.sin(th),ground=hp.world.groundHeightNoDeck(475,-153);
    const ray=new T.Raycaster(),objects=[];
    hp.scene.traverseVisible(o=>{if(o.isMesh&&o.layers.test(cam.layers)&&!/^sky/.test(o.name))objects.push(o);});
    const points=[];
    for(const side of [-1,1]) {
      for(const y of [1.8,2.5,3.2])points.push({role:'shaft',local:[side*1.837,y,4.68]});
      for(const y of [.79,.94])points.push({role:'rail',local:[side*3.147,y,3.147]});
      points.push({role:'frame',local:[side*3.192,1.145,3.192]});
      points.push({role:'lens',local:[side*6.7,3.7,6.99]});
    }
    return points.map(({role,local})=>{
      const p=new T.Vector3(475+local[0]*c+local[2]*s,ground+local[1],-153-local[0]*s+local[2]*c),q=p.clone().project(cam);
      ray.setFromCamera(new T.Vector2(q.x,q.y),cam);const hit=ray.intersectObjects(objects,false)[0];
      return {role,local,xy:[(q.x+1)*800,(1-q.y)*600],distance:hit?.point.distanceTo(p),mesh:hit?.object.name,uv:hit?.uv?.toArray(),material:hit?.object.material.name};
    });
  },{th});
}

let lease,browser;const servers=[];
try{
  const final=await serve(ROOT),base=await serve(BASE);servers.push(final.server,base.server);
  report.origins={base:base.origin,final:final.origin};
  write('owned-servers.json',{pid:process.pid,cwd:ROOT,...report.origins});
  console.log('NHAKEN2H_GPU waiting for native Metal lease');
  lease=await acquireGpu('NHAKEN2H '+stage,1200000);
  const args=[...gpuChromeArgs(),'--ignore-gpu-blocklist','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows','--mute-audio'];
  if(!args.includes('--use-angle=metal')||args.some(a=>/swiftshader|d3d11/i.test(a)))throw Error('Metal-only launcher required');
  const {chromium}=await import(PW_URL);browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args,timeout:120000});report.launch={headless:true,args};
  if(['smoke','all','captures','attribute','final'].includes(stage)){
    report.canvas=[];report.worker=[];
    for(const tier of [1,3]){
      if(stage!=='attribute'){
        report.canvas.push(await nativeCanvas(browser,final.origin,tier));
        report.worker.push(await workerProof(browser,final.origin,tier));flush();
      }
      for(const [kind,origin] of (stage==='final'?[['final',final.origin]]:[['base',base.origin],['final',final.origin]])){
        console.log('NHAKEN2H_GPU world '+kind+' T'+tier);const g=await boot(browser,origin,tier);
        const row={kind,tier,...g.identity,bootMs:g.bootMs,inventory:await inventory(g.pg),errors:g.errors,failedResponses:g.failedResponses,shots:[],shotMetrics:{},palette:{}};
        for(const v of cameras.views){const annotation=await camera(g.pg,v);await g.pg.waitForTimeout(500);const costs=await sample(g.pg,1);const draws=await attribute(g.pg);const name=kind+'-T'+tier+'-'+v.id+'.png';await g.pg.screenshot({path:path.join(E,name)});row.shots.push(name);row.shotMetrics[v.id]={...annotation,costs,draws};}
        if(kind==='final'){
          row.photo={};
          for(const id of ['N000','N010']) {
            const v={...cameras.views.find(v=>v.id===id),eye:[0,1.65,id==='N000'?15.5:20.5],target:[id==='N000'?.6:-.9,id==='N000'?6.0:5.4,0]};
            row.photo[id]={annotation:await camera(g.pg,v),pose:v,reason:'refit monument span from the attached original; same 55 degree FOV and eye height'};
            await g.pg.waitForTimeout(500);
            await g.pg.screenshot({path:path.join(E,'photo-T'+tier+'-'+id+'.png')});
          }
          for(const v of cameras.views.filter(v=>['N000','N005'].includes(v.id))){
            await camera(g.pg,v);await g.pg.evaluate(()=>{__hp._nhakenShadows=[];__hp.scene.traverse(o=>{if(o.isMesh){__hp._nhakenShadows.push([o,o.receiveShadow]);o.receiveShadow=false;}});});
            await g.pg.waitForTimeout(500);row.palette[v.id]=await paletteProof(g.pg,v);
            await g.pg.screenshot({path:path.join(E,'palette-T'+tier+'-'+v.id+'.png')});
            await g.pg.evaluate(()=>{for(const [o,value]of __hp._nhakenShadows)o.receiveShadow=value;delete __hp._nhakenShadows;});
          }
          await camera(g.pg,cameras.views[0]);
          await g.pg.evaluate(()=>__hp.setTime(21/24));await g.pg.waitForTimeout(1000);
          row.night=await nightProof(g.pg);
          await g.pg.screenshot({path:path.join(E,'final-T'+tier+'-night.png')});
        }
        report.runs.push(row);flush();await g.ctx.close();
      }
    }
  }
  if(['perf','all','quiet'].includes(stage)){
    const park={id:'park-control',eye:[-30,1.65,35],target:[-30,3.5,20],fov:55};
    for(const tier of [1,3]){
      const initial=Array.from({length:3},(_,i)=>({kind:'base',baseline:i}));
      const schedule=stage==='quiet'?initial:[...initial,...Array.from({length:6},(_,pair)=>pair%2?[{kind:'final',pair},{kind:'base',pair}]:[{kind:'base',pair},{kind:'final',pair}]).flat()];
      for(const item of schedule){
        if(JSON.stringify(sourceHashes())!==JSON.stringify(report.sourceHashes))throw Error('runtime source changed during paired capture');
        console.log('NHAKEN2_PERF '+JSON.stringify({tier,...item}));
        const g=await boot(browser,item.kind==='base'?base.origin:final.origin,tier),bins={};
        await camera(g.pg,cameras.views[0]);await g.pg.waitForTimeout(10000);
        for(const [bin,v] of [['entrance',cameras.views[0]],['interior',cameras.views[4]],['park-control',park]]){await camera(g.pg,v);bins[bin]=await sample(g.pg,10);}
        report.runs.push({...item,tier,identity:g.identity,bootMs:g.bootMs,bins,inventory:await inventory(g.pg),errors:g.errors,failedResponses:g.failedResponses});flush();await g.ctx.close();
      }
    }
  }
}catch(error){report.errors.push(error.stack||String(error));console.error(error.stack||error);process.exitCode=1;}
finally{
  if(browser)await browser.close();lease?.();for(const server of servers)await new Promise(r=>server.close(r));
  report.finished=new Date().toISOString();report.serversStopped=true;flush();
}
