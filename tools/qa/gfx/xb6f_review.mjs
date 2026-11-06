// Offline functional evidence, one Chromium at a time. No performance claims.
// --mode base|final|review --root DIR --base-root DIR --asset-root DIR --out DIR
// --views cam_high_center,game_6 --revert road,grass,tree_season (flag off)
// --sync-pose runs two zero-dt frames at a fixed clock for each identity pose.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { gzipSync, gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { PW_URL } from '../pw.mjs';
import { roadSightlines, runFollowup } from './xb6ffufu_review.mjs';
const args=process.argv.slice(2),arg=(k,d)=>{const i=args.indexOf('--'+k);return i<0?d:args[i+1];};
const root=path.resolve(arg('root',process.cwd())),out=arg('out','/work/evidence/xb6f'),mode=arg('mode','review'),review=mode==='review';
const baseRoot=path.resolve(arg('base-root','/work/xb6ffu-base')),assetRoot=path.resolve(arg('asset-root','/work/repo'));
const followup=args.includes('--followup'),hardware=args.includes('--hardware');
const compat=args.includes('--compat-preexisting');
if(compat&&(!followup||!review))throw Error('compat diagnostics require --followup --mode review');
const only=arg('only','all'),width=+arg('w',hardware?'1280':review?'640':'480'),height=+arg('h',hardware?'720':review?'360':'270');
const revertPaths={road:'js/gfx/surfaces/road.js',grass:'js/gfx/veg/grass.js',tree_season:'js/gfx/veg/tree_season.js'};
const reverts=arg('revert','').split(',').filter(Boolean);
const syncPose=args.includes('--sync-pose');
if(reverts.some(k=>!revertPaths[k])||(review&&reverts.length))throw Error('reverts require a flag-off run and road,grass,tree_season names');
if(review&&only!=='far'&&!fs.existsSync(path.join(baseRoot,'js/gfx/surfaces/road.js')))throw Error('missing --base-root road.js');
fs.mkdirSync(out,{recursive:true});
const report={mode,root,baseRoot,assetRoot,reverts,syncPose,viewport:{width,height},errors:[],failed:[],fallbacks:[],assetsServed:{},views:[],shots:[],note:'SwiftShader functional evidence only; full GLBs use the same supplied lite twins, logged with SHA-256 below. No real-GPU or performance claim.'};
const save=()=>fs.writeFileSync(path.join(out,mode+'.json'),JSON.stringify(report,null,2));
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.png':'image/png','.glb':'model/gltf-binary','.wasm':'application/wasm','.svg':'image/svg+xml','.woff2':'font/woff2'};
const server=http.createServer((req,res)=>{
 const rel=decodeURIComponent(new URL(req.url,'http://local').pathname);
 let f=path.resolve(root,'.'+rel);
 if(!f.startsWith(root+'/')){res.writeHead(403).end();return;}
 if(rel==='/js/gfx/surfaces/xb6f_base_road.js')f=path.join(baseRoot,'js/gfx/surfaces/road.js');
 if(rel==='/js/gfx/surfaces/xb6f_base_data.js')f=path.join(baseRoot,'js/gfx/surfaces/surface_data.js');
 if(rel==='/js/gfx/veg/xb6f_base_grass.js')f=path.join(baseRoot,'js/gfx/veg/grass.js');
 if(rel==='/js/xb6f_base_petals.js')f=path.join(baseRoot,'js/petals.js');
 for(const key of reverts)if(rel==='/'+revertPaths[key])f=path.join(baseRoot,revertPaths[key]);
 if(rel.startsWith('/assets_lite/'))f=path.resolve(assetRoot,'.'+rel);
 if(rel.startsWith('/assets/'))f=path.resolve(assetRoot,'.'+rel);
 if(!fs.existsSync(f)&&rel.startsWith('/assets/')&&rel.endsWith('.glb')){
  f=path.resolve(assetRoot,'.'+rel.replace('/assets/','/assets_lite/'));
  if(fs.existsSync(f)&&!report.fallbacks.includes(rel))report.fallbacks.push(rel);
 }
 try{let b=fs.readFileSync(f);
  if(rel==='/js/gfx/surfaces/xb6f_base_road.js')b=Buffer.from(b.toString().replace("from './surface_data.js'","from './xb6f_base_data.js'"));
  if(rel.endsWith('.glb')&&!report.assetsServed[rel])report.assetsServed[rel]={file:path.relative(assetRoot,f),bytes:b.length,sha256:createHash('sha256').update(b).digest('hex')};
  res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream','Cache-Control':'no-store'}).end(b);
 }catch{res.writeHead(404).end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const {chromium}=await import(PW_URL);
let browser;
try {
 browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage',...hardware?[]:['--use-angle=swiftshader','--enable-unsafe-swiftshader'],'--mute-audio']});
 const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,serviceWorkers:'block',reducedMotion:'reduce'}),pg=await context.newPage();
 pg.setDefaultTimeout(180000);
 pg.on('pageerror',e=>{report.errors.push(e.message);save();});
 pg.on('console',m=>{if(m.type()==='error'&&!m.text().includes('404')){report.errors.push(m.text());save();}});
 pg.on('response',r=>{if(r.status()>=400&&/\.(m?js|glb)(\?|$)/.test(r.url())){report.failed.push(r.url());save();}});
 report.compatibilityOnly=compat;
 report.qaShaderOverrides=[];
 if(compat){
  for(const [file,before,after,note] of [
   ['js/gfx/veg/leaf_light.js','directionalLightShadows[0].shadowMapSize,','directionalLightShadows[0].shadowMapSize, directionalLightShadows[0].shadowIntensity,','leaf_light.js: supply r186 shadowIntensity'],
   ['js/gfx/street/materials.js','totalEmissiveRadiance *= vColor;','totalEmissiveRadiance *= vColor.rgb;','street/materials.js: select vColor.rgb for emissive vec3']
  ]){
   const source=fs.readFileSync(path.join(root,file),'utf8');
   const body=file.endsWith('leaf_light.js')&&source.includes('directionalLightShadows[0].shadowIntensity')?source:source.replace(before,after);
   if(body!==source){report.qaShaderOverrides.push(note);await pg.route('**/'+file,route=>route.fulfill({contentType:'text/javascript',body}));}
  }
  if(!report.qaShaderOverrides.length)report.qaShaderOverrideNote='Sources already contain the r186 fixes; --compat-preexisting made no replacements.';
 }
 // Freeze simulation dt before boot; retain the real scheduling clock until
 // async loading finishes. This is a QA route override, never product code.
 await pg.route('**/js/main.js',async route=>{
  const s=fs.readFileSync(path.join(root,'js/main.js'),'utf8');
  if(!s.includes('const rawDt = Math.min(clock.getDelta(), 0.25);'))throw Error('main dt anchor');
  let body=s.replace('const rawDt = Math.min(clock.getDelta(), 0.25);','const rawDt = 0;');
  if(followup&&(only.split(',').includes('far')||only==='all'))body='import {ROADS_DT as __xbRoads} from "./mapdata.js";\n'+body.replace('world.freezeStatic(!WEAK_GPU);',`window.__xbSightlines=(${roadSightlines.toString()})(THREE,scene,world,__xbRoads,groundHeightNoDeck);\nworld.freezeStatic(!WEAK_GPU);`);
  body=body.replace('world.freezeStatic(!WEAK_GPU);',`
    scene.updateMatrixWorld(true);
    window.__xb6fPavingOracle=[[-280,150],[-280,166],[-278,180],[-272,184],[-100,137],[-90,135],[-120,141]].map(([x,z])=>{
      const ray=new THREE.Raycaster(new THREE.Vector3(x,8,z),new THREE.Vector3(0,-1,0));
      const objects=[];scene.traverse(o=>{if(o.isMesh&&!o.isInstancedMesh)objects.push(o);});
      return {x,z,hits:ray.intersectObjects(objects,false).filter(h=>h.point.y<3.5&&h.point.y>1.8&&h.face&&h.face.normal.clone().transformDirection(h.object.matrixWorld).y>.9).slice(0,4).map(h=>({name:h.object.name,y:h.point.y,material:h.object.material.name,repeat:h.object.material.map?.repeat.toArray(),triangle:[h.face.a,h.face.b,h.face.c].map(i=>new THREE.Vector3().fromBufferAttribute(h.object.geometry.attributes.position,i).applyMatrix4(h.object.matrixWorld).toArray())}))};
    });
    world.freezeStatic(!WEAK_GPU);`);
   await route.fulfill({contentType:'text/javascript',body});
 });
 await pg.addInitScript(()=>{
  const RealDate=Date,epoch=Date.parse('2026-06-10T03:00:00Z');
  window.Date=class extends RealDate{constructor(...a){super(...(a.length?a:[epoch]));}static now(){return epoch;}};
  let seed=123456789;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const get=HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext=function(type,opts){return get.call(this,type,/webgl/.test(type)?{...opts,preserveDrawingBuffer:true,antialias:false}:opts);};
  const raf=requestAnimationFrame,caf=cancelAnimationFrame;let paused=false,id=1;const queued=new Map();
  window.requestAnimationFrame=fn=>{const n=id++;if(paused)queued.set(n,fn);else raf(t=>{if(paused)queued.set(n,fn);else fn(t);});return n;};
  window.cancelAnimationFrame=n=>{queued.delete(n);caf(n);};
  window.__xb6f={pause(){paused=true;Object.defineProperty(performance,'now',{configurable:true,value:()=>100000});},
   step:()=>new Promise(resolve=>raf(()=>{const q=[...queued.values()];queued.clear();for(const fn of q)fn(100000);resolve();}))};
 });
 report.url=`http://127.0.0.1:${server.address().port}/index.html?quality=lite&qa=1&qaTier=${review?3:1}&perfstatic=1&timefreeze=1&time=10&weather=clear&traffic=off&aq=0&lufree=0${review?'&gfx2=1&date=06-10':''}`;save();
 await pg.goto(report.url,{waitUntil:'domcontentloaded',timeout:300000});
 await pg.waitForFunction(()=>window.__hp?.teleport&&!document.getElementById('startBtn')?.classList.contains('loading'),null,{timeout:900000});
 await pg.evaluate(()=>{document.querySelector('#appearanceChoice button[data-gender="male"]')?.click();document.getElementById('startBtn')?.click();});
 await pg.waitForFunction(()=>document.getElementById('titleScreen')?.classList.contains('hidden'),null,{timeout:180000});
 await pg.waitForFunction(()=>__hp.world.landuse.stats.ready,null,{timeout:120000});
 await pg.evaluate(async()=>{await __hp.world.trees.gfx2?.ready;__hp.pinQuality?.(true);});
 await pg.waitForFunction(async()=>{
  const a=await import('/js/assets.js');
  return !a.assetsBusy()&&a.assetLoadStats().every(d=>!d.preload||d.state==='done'||d.state==='failed');
 },null,{timeout:900000});
 report.assetsReady=await pg.evaluate(async()=>{const a=await import('/js/assets.js');return {load:a.assetLoadStats(),lod:a.assetLodStats()};});
 await pg.waitForTimeout(12000);
 report.actual=await pg.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu,trees:__hp.world.trees.recs.length,diag:__hp.diag(),horizon:__hp.horizonCity?.stats(),pavingOracle:window.__xb6fPavingOracle}));save();
 report.hardwareProof=!/SwiftShader|llvmpipe|software|Subzero/i.test(report.actual.gpu);
 report.note=report.hardwareProof?'Hardware renderer; functional/visual evidence only. Asset fallbacks are logged.':'SwiftShader functional evidence only; no real-GPU or performance claim. Asset fallbacks are logged.';
 if(hardware&&!report.hardwareProof)throw Error('Hardware requested but renderer is software: '+report.actual.gpu);
 await pg.evaluate(()=>{
  __xb6f.pause();for(const animation of document.getAnimations())animation.pause();
  const style=document.createElement('style');style.textContent='body>*:not(canvas){visibility:hidden!important}canvas{visibility:visible!important}';document.head.append(style);
 });
 await pg.waitForTimeout(1000);
 // Drain the already in-flight animation frame, then direct rendering has no
 // simulation updates. Tree uTime is 0 through reduced-motion on every render.
 async function render(v){return pg.evaluate(async v=>{
  const hp=__hp,T=hp.THREE;
  hp.teleport(v.x??v.X,v.z??v.Z,v.yaw??(v.h??0)*Math.PI/180,v.pitch??.03,v.dist??.01);
  if(v.time!==undefined){hp.setTime(v.time/24);hp.weather.force(v.weather||'clear',true);hp.weather.update();hp.weather.visuals(hp.camera);const sky=hp.dayNight.update(0,hp.pState.pos,hp.camera);hp.world.lechanLighting?.update(sky.night,hp.weather.current.precipitation);hp.world.updateDynMatrices();}
  if(v.preview){hp.gfx.veg.preview(v.preview);hp.world.trees.gfx2.state.flush();}
  let camera=hp.camera;
  if(v.fov!==undefined)camera.fov=v.fov;
  // Horizon readiness may change the main camera's far plane asynchronously.
  // Pin the entire projection as well as the pose for byte comparisons.
  camera.near=.3;camera.far=2600;camera.updateProjectionMatrix();
  if(v.kind==='aerial'){
   hp.aerial(v.x,v.z,v.half,1200);camera=hp._aerialCam;
  }
  if(v.position){camera.position.set(...v.position);camera.lookAt(...v.target);}
  camera.updateMatrixWorld(true);
  if(v.review){hp.world.trees.gfx2?.update(camera,performance.now());hp.world.updateDynMatrices();}
  hp.renderer.setRenderTarget(null);
  if(v.review){hp.renderer.shadowMap.needsUpdate=true;if(hp.post.composer)hp.post.composer.render(0);else hp.renderer.render(hp.scene,camera);}
  else hp.renderer.render(hp.scene,camera);
  const gl=hp.renderer.getContext(),a=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4);
  gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,a);
  let b='';for(let i=0;i<a.length;i+=8192)b+=String.fromCharCode(...a.subarray(i,i+8192));
  return {rgba:btoa(b),camera:{position:camera.position.toArray(),quaternion:camera.quaternion.toArray(),projection:camera.projectionMatrix.toArray()},veg:hp.world.trees.gfx2?.stats()};
 },{...v,review});}
 async function shot(v){await render(v);const r=await render(v);const png=await pg.evaluate(()=>document.getElementById('scene').toDataURL('image/png').split(',')[1]);fs.writeFileSync(path.join(out,v.id+'.png'),Buffer.from(png,'base64'));if(followup)fs.writeFileSync(path.join(out,v.id+'.rgba.gz'),gzipSync(Buffer.from(r.rgba,'base64')));report.shots.push({...v,camera:r.camera,veg:r.veg});save();return r;}
 if(!review){
  const requested=arg('views','').split(',').filter(Boolean),allViews=JSON.parse(fs.readFileSync(path.join(root,'tools/qa/views_std.json')));
  if(requested.some(id=>!allViews.some(v=>v.id===id)))throw Error('unknown --views name');
  const views=allViews.filter(v=>!requested.length||requested.includes(v.id));
  for(const v of views){
   if(syncPose)await pg.evaluate(async ({v,index})=>{
    // Do not retain culling/instance state from the boot camera. Advance only
    // the QA scheduling clock; rawDt remains zero and Date stays fixed.
    Object.defineProperty(performance,'now',{configurable:true,value:()=>10000000+index*1000});
    const hp=__hp;hp.aerialOff();
    hp.teleport(v.x??v.X,v.z??v.Z,v.yaw??(v.h??0)*Math.PI/180,v.pitch??.03,v.dist??.01);
    if(v.kind==='aerial')hp.aerial(v.x,v.z,v.half,1200);
    await __xb6f.step();await __xb6f.step();
   },{v,index:views.indexOf(v)});
   await render(v);const a=await render(v);await pg.waitForTimeout(1000);const b=await render(v);
   for(const [label,r] of [['a',a],['b',b]])fs.writeFileSync(path.join(out,mode+'_'+v.id+'_'+label+'.rgba.gz'),gzipSync(Buffer.from(r.rgba,'base64')));
   report.views.push({id:v.id,camera:a.camera,noise:compare(Buffer.from(a.rgba,'base64'),Buffer.from(b.rgba,'base64'))});save();
  }
  if(mode==='final'){
   report.comparison=views.map(v=>{const read=(m,s)=>gunzipSync(fs.readFileSync(path.join(out,m+'_'+v.id+'_'+s+'.rgba.gz')));return {id:v.id,noise:compare(read('base','a'),read('base','b')),delta:compare(read('base','a'),read('final','a'))};});
   report.mismatching=report.comparison.filter(v=>v.delta.pixels).map(v=>v.id);
   report.identity=report.mismatching.length===0;
  }
 }else if(followup){
  await runFollowup({pg,shot,render,out,report,save,only});
 }else{
  const tree=await pg.evaluate(()=>__hp.world.trees.recs.filter(r=>r.sp===2).sort((a,b)=>Math.hypot(a.x+234,a.z-166)-Math.hypot(b.x+234,b.z-166))[0]);
  report.phuong=tree;save();
  if(only!=='wet'){
  for(const preview of (only==='far'?[]:['ha','01-12']))await shot({id:'phuong_close_'+preview,x:tree.x,z:tree.z,position:[tree.x-20,tree.y+16,tree.z],target:[tree.x,tree.y+tree.H*.7,tree.z],preview});
  // A near-horizontal 300 m ray, 12 m above the crown target, clears grass.
  // Retain the separate high frame (70 m above target) at the same 3D distance.
  await shot({id:'phuong_300m_ha',x:tree.x,z:tree.z,position:[tree.x+Math.sqrt(300*300-12*12),tree.y+tree.H*.7+12,tree.z],target:[tree.x,tree.y+tree.H*.7,tree.z],preview:'ha'});
  await shot({id:'phuong_300m_west_ha',x:tree.x,z:tree.z,position:[tree.x-Math.sqrt(300*300-12*12),tree.y+tree.H*.7+12,tree.z],target:[tree.x,tree.y+tree.H*.7,tree.z],preview:'ha'});
  await shot({id:'phuong_300m_high_ha',x:tree.x,z:tree.z,position:[tree.x-Math.sqrt(300*300-70*70),tree.y+tree.H*.7+70,tree.z],target:[tree.x,tree.y+tree.H*.7,tree.z],preview:'ha'});
  }
  if(only!=='far'){
  if(only!=='wet'){
  await shot({id:'C7_plaza',x:-234,z:166,yaw:.5,pitch:.03,dist:.01,preview:'ha'});
  await shot({id:'C7_lawn',x:-110,z:155,position:[-110,3.1,155],target:[-112,2.2,150],preview:'ha'});
  }
  await pg.evaluate(async()=>{const {wetInput}=await import('/js/gfx/surfaces/wet_input.js');wetInput().update(480,{rain:1,wetness:1});});
  const wetView={x:220.7,z:-456.5,yaw:Math.PI/2,pitch:.03,dist:.01,time:20.5,weather:'showers'};
  await pg.evaluate(async()=>{
   const {applyRoadSurfaces}=await import('/js/gfx/surfaces/xb6f_base_road.js');
   const mats=new Set();__hp.scene.traverse(o=>{for(const m of o.material?(Array.isArray(o.material)?o.material:[o.material]):[])if(m.customProgramCacheKey().startsWith('roadnet-'))mats.add(m);});
   window.__xb6fRoadRestore=[];
   for(const m of mats){
    __xb6fRoadRestore.push([m,m.onBeforeCompile,m.customProgramCacheKey]);
    const old=m.clone();old.onBeforeCompile=m.__xb6Base.compile;old.customProgramCacheKey=()=>m.__xb6Base.key;delete old.userData.xb6Surfaces;
    applyRoadSurfaces(old,{THREE:__hp.THREE,profile:'T3'});
    m.dispose();m.onBeforeCompile=old.onBeforeCompile;m.customProgramCacheKey=()=>old.customProgramCacheKey()+'|xb6f-before';m.needsUpdate=true;
   }
  });
  await shot({id:'C5_showers_2030_before',...wetView});
  await pg.evaluate(()=>{for(const [m,compile,key] of __xb6fRoadRestore){m.dispose();m.onBeforeCompile=compile;m.customProgramCacheKey=key;m.needsUpdate=true;}delete window.__xb6fRoadRestore;});
  await shot({id:'C5_showers_2030_after',...wetView});
  const pair=['before','after'].map(k=>fs.readFileSync(path.join(out,'C5_showers_2030_'+k+'.png')).toString('base64'));
  const combined=await pg.evaluate(async pair=>{
   const imgs=await Promise.all(pair.map(async b=>{const i=new Image();i.src='data:image/png;base64,'+b;await i.decode();return i;}));
   const c=document.createElement('canvas');c.width=imgs[0].width*2;c.height=imgs[0].height+24;const g=c.getContext('2d');
   g.fillStyle='#101820';g.fillRect(0,0,c.width,c.height);g.fillStyle='#fff';g.font='14px sans-serif';
   imgs.forEach((i,n)=>{g.drawImage(i,n*i.width,24);g.fillText(n?'XB6FFU after':'XB6F before',n*i.width+8,17);});
   return c.toDataURL('image/png').split(',')[1];
  },pair);
  fs.writeFileSync(path.join(out,'C5_showers_2030_side_by_side.png'),Buffer.from(combined,'base64'));
  report.wet=await pg.evaluate(()=>({gameHour:__hp.dayNight.hours,weather:__hp.weather.current,surfaces:__hp.gfx.surfaces?.state()}));
  }
  report.canopy=await pg.evaluate(tree=>{
   const sys=__hp.world.trees,index=sys.recs.findIndex(r=>r.x===tree.x&&r.z===tree.z),out=[];
   for(const preview of ['ha','01-12']){sys.gfx2.preview(preview);sys.gfx2.state.flush();out.push({preview,channels:sys.gfx2.season.channels(2,sys.gfx2.state.hash(tree)),attribute:Array.from(sys.gfx2.state.values.slice(index*4,index*4+4))});}
   return out;
  },tree);save();
 }
 report.freeze=await pg.evaluate(()=>{
  const hp=__hp,trees=[];hp.scene.traverse(o=>{if(o.name.startsWith('trees_')&&o.material){const u=hp.renderer.properties.get(o.material).uniforms;trees.push({mesh:o.name,uTime:u?.uTime?.value});}});
  return {date:Date.now(),performance:performance.now(),reducedMotion:matchMedia('(prefers-reduced-motion: reduce)').matches,rawDt:0,trees};
 });
 report.assetErrors=await pg.evaluate(()=>{const m=new Map();for(const r of __hp.assetFetchLog?.()||[])m.set(r.url,r);return [...m.values()].filter(r=>r.error);});
 report.pass=!report.errors.length&&!report.failed.length&&!report.assetErrors.length&&(report.identity??true);save();if(!report.pass)process.exitCode=1;
 if(followup){report.acceptancePass=report.pass&&report.hardwareProof&&!compat;save();}
}catch(e){report.fatal=e.stack;save();process.exitCode=1;}
finally{await browser?.close();server.close();}
function compare(a,b){let pixels=0;const max=[0,0,0,0];for(let i=0;i<a.length;i+=4){let diff=false;for(let k=0;k<4;k++){const d=Math.abs(a[i+k]-b[i+k]);max[k]=Math.max(max[k],d);diff||=d>0;}pixels+=+diff;}return {pixels,max};}
