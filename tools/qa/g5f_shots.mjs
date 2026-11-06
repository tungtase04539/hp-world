// One Chromium: box helper + CDP, or a local launcher holding gpulock on the host.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import net from 'node:net';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { PW_URL } from './pw.mjs';

const boxHelper='/opt/box/game-shot.mjs';
const moduleURL=value=>value.startsWith('file:')?value:pathToFileURL(path.resolve(value)).href;
export function resolvePlaywright(env=process.env) {
  if(env.PW_PATH)return moduleURL(env.PW_PATH);
  const local=moduleURL(PW_URL);
  return fs.existsSync(fileURLToPath(local))?local:moduleURL('/usr/local/lib/node_modules/playwright-core/index.mjs');
}
export function selectLauncher(mode='auto',helper=boxHelper) {
  if(!['auto','box','local'].includes(mode))throw Error('--launcher must be auto, box or local');
  if(mode==='box'&&!fs.existsSync(helper))throw Error('Box helper is unavailable: '+helper);
  return mode==='auto'?(fs.existsSync(helper)?'box':'local'):mode;
}

// Dependencies are supplied by the CLI so lifecycle tests need neither Chrome nor a GPU reservation.
export async function openLocalSession({root,chromium,software=false,acquireGpu,gpuChromeArgs}) {
  root=path.resolve(root);
  let browser=null,server=null,releaseGpu=null,closed=false;
  const close=async()=>{
    if(closed)return;closed=true;
    try {if(browser)await browser.close();}
    finally {
      try {if(server){server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}}
      finally {releaseGpu?.();releaseGpu=null;}
    }
  };
  try {
    if(!software)releaseGpu=await acquireGpu('G5f transit QA');
    const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8',
      '.json':'application/json','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.ico':'image/x-icon',
      '.woff2':'font/woff2','.woff':'font/woff','.glb':'model/gltf-binary','.wasm':'application/wasm',
      '.jpg':'image/jpeg','.webp':'image/webp','.ogg':'audio/ogg','.mp3':'audio/mpeg','.wav':'audio/wav'};
    server=http.createServer((req,res)=>{
      if(!['GET','HEAD'].includes(req.method)){res.writeHead(405).end();return;}
      let file;
      try {
        const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
        if(pathname.includes('\0'))throw Error('Invalid path');
        file=path.resolve(root,'.'+(pathname==='/'?'/index.html':pathname));
      }catch {res.writeHead(400).end();return;}
      if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}
      fs.stat(file,(error,stat)=>{
        if(error||!stat.isFile()){res.writeHead(404).end();return;}
        res.writeHead(200,{'Content-Type':mime[path.extname(file).toLowerCase()]||'application/octet-stream',
          'Content-Length':stat.size,'Cache-Control':'no-store'});
        if(req.method==='HEAD')res.end();
        else fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res);
      });
    });
    await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
    browser=await chromium.launch({executablePath:process.env.CHROME_PATH||(process.platform==='win32'?
      'C:/Program Files/Google/Chrome/Application/chrome.exe':'/usr/bin/chromium'),headless:true,
      args:[...(process.platform==='linux'?['--no-sandbox','--disable-dev-shm-usage']:[]),
        ...(software?['--use-angle=swiftshader','--enable-unsafe-swiftshader']:
          [...(process.platform==='win32'?['--use-angle=d3d11']:[]),'--enable-gpu','--ignore-gpu-blocklist',...gpuChromeArgs()]),
        '--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});
    const context=await browser.newContext({serviceWorkers:'block',viewport:{width:640,height:360},deviceScaleFactor:1});
    return {browser,context,port:server.address().port,close};
  }catch(error){await close();throw error;}
}

export async function runShooter(args=process.argv.slice(2)) {
const get=(key,fallback)=>{const i=args.indexOf(key);return i<0?fallback:args[i+1];};
const root=path.resolve(fileURLToPath(new URL('../../',import.meta.url)));
const out=path.resolve(get('--out',fs.existsSync(boxHelper)?'/work/evidence/g5f/shots':path.join(os.tmpdir(),'hp-qa','g5f-shots')));
fs.mkdirSync(out,{recursive:true});
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const freePort=()=>new Promise((resolve,reject)=>{
  const server=net.createServer();server.on('error',reject);
  server.listen(0,'127.0.0.1',()=>{const port=server.address().port;server.close(()=>resolve(port));});
});
const errors=[],shaderErrors=[],failedRequests=[],cases=[];
const summary={pass:false,launcher:null,sessions:1,fixture:'in-memory /__g5f_fixture',cases,errors,shaderErrors,failedRequests,
  note:'QA fixture and live world subset only; no FPS/performance or live G15 service claim.',
  stockDiag:'Same-session __hp.diag/traffic is a subset. Run stock tools/diag.mjs separately on the host under gpulock.'};
const save=()=>fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify(summary,null,2)+'\n');
let helper=null,browser=null,helperExit=null,local=null;

async function fixtureMain() {
  const THREE=await import('three');
  const {buildBusGeometry,buildFerryGeometry,loadBowEyeTexture}=await import('/js/v2/vehicle_kit_transit.js');
  const {KIT_U}=await import('/js/models_kit.js');
  await Promise.all([document.fonts.load('700 48px "Saira Condensed"','03'),document.fonts.load('600 28px "Be Vietnam Pro"','Bến Bính')]);
  const canvas=document.querySelector('#view'),renderer=new THREE.WebGLRenderer({canvas,antialias:false,preserveDrawingBuffer:true});
  renderer.setSize(800,450);renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(48,800/450,.03,250);
  const hemi=new THREE.HemisphereLight(0xc9e7ff,0x4c4941,2),sun=new THREE.DirectionalLight(0xffffff,3);sun.position.set(-8,15,10);
  scene.add(hemi,sun);let group=null,owned=[],body=null,overlay=null,ground=null,markers=[];
  // Procedural stage dressing only; production sky, roads and lights are untouched.
  const skies=[['#8fb5d1','#dce9e7'],['#080f1b','#354956']].map(([top,bottom],night)=>{
    const image=document.createElement('canvas');image.width=night?1024:2;image.height=night?512:256;
    const ctx=image.getContext('2d'),gradient=ctx.createLinearGradient(0,0,0,image.height);
    gradient.addColorStop(0,top);gradient.addColorStop(1,bottom);ctx.fillStyle=gradient;ctx.fillRect(0,0,image.width,image.height);
    if(night) {
      const stars=[[.1,.19],[.19,.35],[.28,.12],[.36,.29],[.44,.08],[.53,.21],[.61,.38],[.68,.13],[.73,.31],[.89,.36],[.94,.09],[.08,.44]];
      ctx.fillStyle='rgba(200,218,230,.65)';
      stars.forEach(([x,y],i)=>{ctx.beginPath();ctx.arc(x*image.width,y*image.height,i%3===0?1.2:.8,0,Math.PI*2);ctx.fill();});
      const x=image.width*.82,y=image.height*.15,halo=ctx.createRadialGradient(x,y,5,x,y,28);
      halo.addColorStop(0,'rgba(205,221,230,.15)');halo.addColorStop(1,'rgba(205,221,230,0)');
      ctx.fillStyle=halo;ctx.fillRect(x-28,y-28,56,56);
      ctx.fillStyle='#c1d2db';ctx.beginPath();ctx.arc(x,y,7,0,Math.PI*2);ctx.fill();
    }
    const texture=new THREE.CanvasTexture(image);texture.colorSpace=THREE.SRGBColorSpace;
    texture.generateMipmaps=false;texture.minFilter=THREE.LinearFilter;return texture;
  });
  const anchor=await loadBowEyeTexture({doc:document});let eyeDisposals=0;anchor.texture.addEventListener('dispose',()=>eyeDisposals++);
  function clear() {
    if(group)scene.remove(group);
    owned.forEach(dispose=>dispose());owned=[];group=new THREE.Group();scene.add(group);markers=[];
  }
  function point(p,color) {
    const g=new THREE.BoxGeometry(.14,.14,.14),m=new THREE.MeshBasicMaterial({color}),mesh=new THREE.Mesh(g,m);
    mesh.position.set(p[0],p[1]+.08,p[2]);group.add(mesh);markers.push(mesh);owned.push(()=>{g.dispose();m.dispose();});
  }
  async function view({kind='city_bus',profile='T1',night=false,view='exterior'}={}) {
    clear();KIT_U.uNight.value=night?1:0;
    renderer.toneMappingExposure=night?1.2:1;hemi.intensity=night?1.1:2;sun.intensity=night?.12:3;
    scene.background=skies[night?1:0];
    const bus=kind==='city_bus',g=bus?buildBusGeometry({profile,route:'03',interior:true,doorsOpen:true}):buildFerryGeometry({profile});
    const r=g.userData.resources,count=view==='batch'?2:1;
    const mesh=new THREE.InstancedMesh(g,r.material,count);g.setAttribute('aOpt',new THREE.InstancedBufferAttribute(new Float32Array(count),1));
    const matrices=count===2?[new THREE.Matrix4().makeTranslation(-4,0,0),new THREE.Matrix4().makeTranslation(4,0,0)]:[new THREE.Matrix4()];
    matrices.forEach((matrix,i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,bus?r.routeColor(i===0&&count===2?'01':'03'):r.instanceColor);});
    mesh.instanceMatrix.needsUpdate=true;mesh.frustumCulled=false;group.add(mesh);body=mesh;owned.push(()=>g.dispose());
    let displayRoutes=null;
    if(bus) {
      const entries=matrices.map((matrix,i)=>({matrix,routeNumber:i===0&&count===2?'01':'03',destination:i===0&&count===2?'Bến Bính':'Sân Lạch Tray'}));
      displayRoutes=entries.map(({routeNumber,destination})=>({routeNumber,destination}));
      overlay=r.createDisplayBatch({doc:document,entries});group.add(new THREE.Mesh(overlay.geometry,overlay.material));owned.push(()=>overlay.dispose());
      point(g.userData.doors.boardPoint,0x28c8d6);point(g.userData.doors.alightPoint,0xf7ad4b);
    } else {
      overlay=await r.createBowEyes({doc:document});group.add(new THREE.Mesh(overlay.geometry,overlay.material));owned.push(()=>overlay.dispose());
      const second=await loadBowEyeTexture({doc:document});if(second.texture!==anchor.texture)throw Error('eye identity differs across consumers');second.release();
      point(g.userData.sockets.boardPoint,0x28c8d6);
    }
    const planeG=new THREE.PlaneGeometry(150,150),planeM=new THREE.MeshStandardMaterial({color:bus?0x6c7477:0x397583,roughness:bus?.9:.3,
      transparent:!bus,opacity:bus?1:.55,depthWrite:bus});
    ground=new THREE.Mesh(planeG,planeM);ground.rotation.x=-Math.PI/2;ground.position.y=bus?-.015:g.userData.waterlineY;
    group.add(ground);owned.push(()=>{planeG.dispose();planeM.dispose();});
    if(bus) {
      const paintG=new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),paintM=new THREE.MeshStandardMaterial({color:0xcfd3c4,roughness:1});
      const lines=[[-6,0,60],[2,0,60]];
      for(let z=-27;z<=27;z+=6)lines.push([-2,z,3]);
      const paint=new THREE.InstancedMesh(paintG,paintM,lines.length);
      lines.forEach(([x,z,length],i)=>paint.setMatrixAt(i,new THREE.Matrix4().makeScale(.12,1,length).setPosition(x,ground.position.y+.006,z)));
      paint.instanceMatrix.needsUpdate=true;group.add(paint);owned.push(()=>{paint.dispose();paintG.dispose();paintM.dispose();});
    }
    let pos=bus?[-13,6.5,15]:[-12,5.5,15],target=bus?[0,1.25,0]:[0,.9,0],fov=48;
    if(view==='window') {pos=g.userData.sockets.seatCamera.pos;target=g.userData.sockets.seatCamera.lookAt;fov=g.userData.sockets.seatCamera.fovDeg;}
    if(view==='aisle') {pos=[0,1.65,-3.9];target=[0,1.35,4.5];fov=66;}
    if(view==='boarding') {pos=[-3.2,1.45,4.8];target=[-.4,1,4.5];fov=60;}
    if(view==='front-display') {pos=[-4,3.6,10];target=[0,2.1,4.5];fov=40;}
    if(view==='display-15m') {
      const part=g.userData.overlays.display.parts.findIndex(p=>p.id==='dest_front'),p=overlay.geometry.attributes.position;
      const centre=new THREE.Vector3();for(let i=part*4;i<part*4+4;i++)centre.add(new THREE.Vector3().fromBufferAttribute(p,i));
      centre.multiplyScalar(.25);target=centre.toArray();pos=[centre.x,centre.y,centre.z+15];fov=40;
    }
    if(view==='rear-display') {pos=[4,3.3,-10];target=[0,2,-4.5];fov=40;}
    if(view==='left-display') {pos=[7,3.5,8];target=[.7,2,3.7];fov=42;}
    if(view==='port-eye') {pos=[4.5,1.3,7.5];target=[.8,.7,4.9];fov=38;}
    if(view==='starboard-eye') {pos=[-4.5,1.3,7.5];target=[-.8,.7,4.9];fov=38;}
    if(view==='ferry-interior') {pos=g.userData.sockets.cameraRide.pos;target=g.userData.sockets.cameraRide.lookAt;fov=g.userData.sockets.cameraRide.fovDeg;}
    if(view==='batch') {pos=[-18,9,19];target=[0,1.3,0];fov=52;}
    camera.position.set(...pos);camera.fov=fov;camera.updateProjectionMatrix();camera.lookAt(...target);
    scene.updateMatrixWorld(true);renderer.render(scene,camera);
    const gl=renderer.getContext(),pixels=new Uint8Array(800*450*4);gl.readPixels(0,0,800,450,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
    let samples=0,sum=0,sum2=0;const colours=new Set();
    for(let i=0;i<pixels.length;i+=32){
      const y=.299*pixels[i]+.587*pixels[i+1]+.114*pixels[i+2];samples++;sum+=y;sum2+=y*y;
      colours.add(((pixels[i]>>3)<<10)|((pixels[i+1]>>3)<<5)|(pixels[i+2]>>3));
    }
    const pixelStats={mean:sum/samples,std:Math.sqrt(Math.max(0,sum2/samples-(sum/samples)**2)),colours:colours.size};
    document.querySelector('#caption').textContent=(bus?'Xe buýt':'Đò Bến Bính')+' / '+profile+' / '+(night?'21:00':'10:00')+' / '+view;
    const box=g.boundingBox;
    return {kind,profile,night,view,bodyTriangles:g.index.count/3,bodyBudget:g.userData.budget,
      interiorTriangles:g.userData.interior.triangles,bounds:{min:box.min.toArray(),max:box.max.toArray()},
      canopyTop:bus?null:g.userData.dimensions.canopyH,waterlineY:g.userData.waterlineY??null,draft:g.userData.draft??null,
      sockets:g.userData.sockets,doors:g.userData.doors||null,overlays:{triangles:overlay.triangles,calls:overlay.calls,textureBytes:overlay.textureBytes},
      bodyCalls:1,bodyInstances:count,materialTextureBytes:r.materialTextureBytes,actualFixtureCalls:renderer.info.render.calls,
      eyeShared:bus?null:overlay.texture===anchor.texture,eyeDisposals,displayRoutes,displayImage:bus?[overlay.texture.image.width,overlay.texture.image.height]:null,
      displaySampling:bus?{generateMipmaps:overlay.texture.generateMipmaps,minFilter:overlay.texture.minFilter,
        mipmapFilter:overlay.texture.minFilter===THREE.LinearMipmapLinearFilter,magFilter:overlay.texture.magFilter,anisotropy:overlay.texture.anisotropy}:null,
      lighting:{hemisphere:hemi.intensity,directional:sun.intensity,exposure:renderer.toneMappingExposure},
      yard:{sky:night?'gradient-stars-moon':'gradient',roadMarkings:bus,roadMarkingLengthM:bus?60:null},
      pixelStats,camera:{position:camera.position.toArray(),target,fov,distanceM:camera.position.distanceTo(new THREE.Vector3(...target))},
      gpu:renderer.getContext().getParameter(renderer.getContext().RENDERER)};
  }
  function capture2x() {
    const previous=renderer.getPixelRatio();
    try {
      // Rerender the same scene/camera at native 2x resolution; never upscale the original PNG.
      renderer.setPixelRatio(2);renderer.render(scene,camera);
      const bounds=new THREE.Box3().setFromObject(body),projected=new THREE.Box2();
      for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const z of [bounds.min.z,bounds.max.z]) {
        const p=new THREE.Vector3(x,y,z).project(camera);
        projected.expandByPoint(new THREE.Vector2((p.x+1)*canvas.width/2,(1-p.y)*canvas.height/2));
      }
      const centre=projected.getCenter(new THREE.Vector2()),crop=document.createElement('canvas');crop.width=640;crop.height=360;
      const sourceRect={x:Math.max(0,Math.min(canvas.width-crop.width,Math.round(centre.x-crop.width/2))),
        y:Math.max(0,Math.min(canvas.height-crop.height,Math.round(centre.y-crop.height/2))),width:crop.width,height:crop.height};
      // Copy source pixels around the projected vehicle bounds; camera, FOV and pixel scale stay fixed.
      crop.getContext('2d').drawImage(canvas,sourceRect.x,sourceRect.y,crop.width,crop.height,0,0,crop.width,crop.height);
      return {width:canvas.width,height:canvas.height,pixelRatio:2,png:canvas.toDataURL('image/png').split(',')[1],
        crop:{width:crop.width,height:crop.height,pixelRatio:2,sourceRect,bodyBounds:{min:projected.min.toArray(),max:projected.max.toArray()},
          png:crop.toDataURL('image/png').split(',')[1]}};
    } finally {renderer.setPixelRatio(previous);renderer.render(scene,camera);}
  }
  const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
  window.g5f={ready:true,view,capture2x,renderer:{unmasked:!!ext,renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)},
    dispose(){clear();scene.remove(group);scene.background=null;skies.forEach(texture=>texture.dispose());anchor.release();renderer.dispose();return {eyeDisposals};}};
}
const html='<!doctype html><html lang="vi"><meta charset="utf-8"><title>G5f transit fixture</title><link rel="icon" href="data:,">'+
  '<link rel="stylesheet" href="/css/ui3/fonts.css"><style>body{margin:0;background:#111;color:#efe8da;font:14px "Be Vietnam Pro",sans-serif}'+
  '#view{display:block;width:800px;height:450px}#caption{position:absolute;left:10px;top:8px;background:#14110cdd;padding:6px;border-radius:4px}</style>'+
  '<script type="importmap">{"imports":{"three":"/lib/three.module.js","three/addons/":"/lib/jsm/"}}</script>'+
  '<canvas id="view"></canvas><div id="caption"></div><script type="module">await ('+fixtureMain.toString()+')();</script></html>';

try {
  const software=args.includes('--software');
  if(software&&args.includes('--gpu'))throw Error('--gpu and --software cannot be combined');
  const mode=selectLauncher(get('--launcher',args.includes('--gpu')||software?'local':'auto'));
  if(software&&mode==='box')throw Error('--software is only for the local launcher');
  const quality=get('--quality','lite');if(!['lite','full'].includes(quality))throw Error('--quality must be lite or full');
  summary.launcher=mode==='box'?boxHelper:'local Playwright + '+(software?'SwiftShader':'gpulock');
  summary.hardwareRequested=mode==='local'&&!software;
  summary.sourceHashes=Object.fromEntries(['tools/qa/g5f_shots.mjs','js/v2/vehicle_kit_transit.js','js/v2/vehicle_kit_data.js',
    'assets/v2/d7/ferry_bow_eye.svg'].map(file=>[file,createHash('sha256').update(fs.readFileSync(path.join(root,file))).digest('hex')]));
  const asset=fs.readFileSync(path.join(root,'assets/v2/d7/ferry_bow_eye.svg'));
  summary.eyeSha256=createHash('sha256').update(asset).digest('hex');
  if(summary.eyeSha256!=='7263f49f82b6a0b5e4a2f9ab9beaba6c50bd73551c1af5b60931ab78cf6da7a1')throw Error('Bow-eye master SHA256 mismatch');
  const observed=new WeakSet();
  const observe=page=>{
    if(observed.has(page))return;observed.add(page);
    page.on('pageerror',e=>errors.push(String(e.message||e)));
    page.on('console',m=>{if(m.type()==='error'){const s=m.text();(/shader|WebGLProgram|VALIDATE_STATUS|GL_INVALID/.test(s)?shaderErrors:errors).push(s.slice(0,3000));}});
    page.on('requestfailed',r=>{if(!/ERR_ABORTED/.test(r.failure()?.errorText||''))failedRequests.push({url:r.url(),error:r.failure()?.errorText});});
    page.on('response',r=>{if(r.status()>=400)failedRequests.push({url:r.url(),status:r.status()});});
  };
  summary.playwright=resolvePlaywright();
  let chromium;
  try {({chromium}=await import(summary.playwright));}
  catch(e) {throw Error('Playwright not found at '+summary.playwright+' - set PW_PATH to playwright-core/index.mjs ('+e.code+')');}
  let context,port,world=null;
  if(mode==='box') {
    port=await freePort();const chromePort=await freePort(),log=fs.openSync(path.join(out,'game-shot.log'),'w');
    helper=spawn(process.execPath,[boxHelper,'--root',root,'--out',out,'--name','world','--port',String(port),
      '--path','/index.html?quality='+quality+'&aq=0&labels=0&timefreeze=1&weather=clear','--time','10','--shots','2','--every-s','180',
      '--settle-s','5','--frames','0','--w','640','--h','360','--title-shot','off','--ready-timeout-s','600','--timeout-s','1200',
      '--chrome-arg','--remote-debugging-port='+chromePort],{cwd:root,stdio:['ignore',log,log]});
    fs.closeSync(log);helper.on('exit',(code,signal)=>{helperExit={code,signal};});
    helper.on('error',error=>{helperExit={code:1,error:String(error)};});
    for(let i=0;i<120;i++){try{browser=await chromium.connectOverCDP('http://127.0.0.1:'+chromePort,{timeout:1500});break;}catch{if(helperExit)throw Error('helper exited before CDP');await pause(1000);}}
    if(!browser)throw Error('Cannot attach to helper Chromium');
    context=browser.contexts()[0];
  }else {
    const {acquireGpu,gpuChromeArgs}=await import('./gpulock.mjs');
    local=await openLocalSession({root,chromium,software,acquireGpu,gpuChromeArgs});
    ({browser,context,port}=local);
  }
  summary.chromium=browser.version();context.pages().forEach(observe);context.on('page',observe);
  if(mode==='local') {
    world=await context.newPage();observe(world);
    await world.goto('http://127.0.0.1:'+port+'/index.html?quality='+quality+'&qa=1&aq=0&labels=0&timefreeze=1&weather=clear&time=10',
      {waitUntil:'domcontentloaded',timeout:120000});
    await world.waitForFunction(()=>!!window.__hp&&!!document.querySelector('#startBtn')&&
      !document.querySelector('#startBtn').classList.contains('loading'),null,{timeout:600000});
    summary.entry=await world.evaluate(()=>{
      for(const dialog of document.querySelectorAll('dialog[open]'))dialog.close();
      document.querySelector('#appearanceChoice [data-gender="male"]')?.click();
      const ok=el=>el&&!el.disabled&&!el.classList.contains('hidden')&&getComputedStyle(el).display!=='none';
      const solo=document.querySelector('#mpSolo'),start=document.querySelector('#startBtn');
      if(ok(solo)){solo.click();return 'mpSolo';}if(ok(start)){start.click();return 'startBtn';}return 'none';
    });
  }
  for(let i=0;i<600;i++){
    world=context.pages().find(p=>p.url().includes('/index.html'));
    if(world&&await world.evaluate(()=>!!window.__hp&&document.querySelector('#titleScreen')?.classList.contains('hidden')).catch(()=>false))break;
    world=null;if(helperExit)throw Error('helper exited before world entry');await pause(1000);
    if(i%30===0)console.log('waiting for world entry',i);
  }
  if(!world)throw Error('World entry timeout');summary.worldEntered=true;observe(world);await pause(5000);
  summary.world=await world.evaluate(()=>{
    const hp=window.__hp;return {tier:hp.tier,gpu:hp.gpu,diag:hp.diag(),traffic:hp.traffic.check(),stats:hp.traffic.stats(),npc4:hp.npc4?.check(),assetFetch:hp.assetFetchLog?.()};
  });
  fs.writeFileSync(path.join(out,'world_live_diag.json'),JSON.stringify(summary.world,null,2)+'\n');save();
  // Keep the helper's world tab and browser, while stopping QA-only frame scheduling.
  await world.evaluate(()=>{window.requestAnimationFrame=()=>0;});
  await world.screenshot({path:path.join(out,'world-live.png'),timeout:180000});
  await context.route('**/__g5f_fixture',route=>route.fulfill({status:200,contentType:'text/html; charset=utf-8',body:html}));
  const stage=await context.newPage();observe(stage);await stage.setViewportSize({width:800,height:450});
  await stage.goto('http://127.0.0.1:'+port+'/__g5f_fixture',{waitUntil:'load',timeout:120000});
  await stage.waitForFunction(()=>window.g5f?.ready,null,{timeout:120000});
  summary.stageRenderer=await stage.evaluate(()=>window.g5f.renderer);
  summary.hardwareProof=summary.stageRenderer.unmasked&&!/swiftshader|llvmpipe|software|lavapipe|basic render|\bwarp\b/i.test(summary.stageRenderer.renderer);
  if(summary.hardwareRequested&&!summary.hardwareProof)throw Error('Hardware renderer is not verified: '+summary.stageRenderer.renderer);
  const capture=async options=>{
    const record=await stage.evaluate(options=>window.g5f.view(options),options);
    const file=record.kind+'-'+record.profile+'-'+(record.night?'night':'day')+'-'+record.view+'.png';
    await stage.screenshot({path:path.join(out,file),timeout:120000});
    if(record.view==='display-15m') {
      const {png,crop,...detail}=await stage.evaluate(()=>window.g5f.capture2x());
      const label=record.displayRoutes.map(r=>'Tuyến '+r.routeNumber+' / '+r.destination).join('; ')+' / '+record.profile+' / '+
        (record.night?'21:00':'10:00')+' / '+record.view+' / '+record.camera.distanceM+' m / FOV '+record.camera.fov+'°';
      detail.file=file.replace(/\.png$/,'-2x.png');fs.writeFileSync(path.join(out,detail.file),Buffer.from(png,'base64'));
      record.detail2x={...detail,label};
      const {png:cropPng,...cropDetail}=crop;cropDetail.file=file.replace(/\.png$/,'-2x-crop.png');
      fs.writeFileSync(path.join(out,cropDetail.file),Buffer.from(cropPng,'base64'));
      record.crop2x={...cropDetail,source:detail.file,label,note:'Unscaled crop of the native 2x canvas; same scene and camera.'};
    }
    cases.push({...record,file});save();
  };
  for(const profile of ['T1','T3'])for(const night of [false,true])for(const kind of ['city_bus','do_ben_binh']) {
    await capture({kind,profile,night,view:'exterior'});console.log('captured',kind,profile,night?'night':'day');
  }
  for(const view of ['window','aisle','boarding','front-display','rear-display','left-display','batch'])
    await capture({kind:'city_bus',profile:'T3',night:view.includes('display'),view});
  await capture({kind:'city_bus',profile:'T3',night:true,view:'display-15m'});
  for(const view of ['port-eye','starboard-eye','ferry-interior'])await capture({kind:'do_ben_binh',profile:'T3',night:false,view});
  const thumbnails=cases.map(c=>({label:c.kind+' '+c.profile+' '+(c.night?'night':'day')+' '+c.view,data:fs.readFileSync(path.join(out,c.file)).toString('base64')}));
  const sheet=await stage.evaluate(async rows=>{
    const canvas=document.createElement('canvas');canvas.width=4*320;canvas.height=Math.ceil(rows.length/4)*200;
    const ctx=canvas.getContext('2d');ctx.fillStyle='#14110c';ctx.fillRect(0,0,canvas.width,canvas.height);
    for(let i=0;i<rows.length;i++){
      const image=new Image();image.src='data:image/png;base64,'+rows[i].data;await image.decode();
      const x=(i%4)*320,y=Math.floor(i/4)*200;ctx.drawImage(image,x,y,320,180);
      ctx.font='12px sans-serif';ctx.fillStyle='#efe8da';ctx.fillText(rows[i].label,x+4,y+194,312);
    }
    return canvas.toDataURL('image/jpeg',.9).split(',')[1];
  },thumbnails);
  fs.writeFileSync(path.join(out,'contact-sheet.jpg'),Buffer.from(sheet,'base64'));
  fs.writeFileSync(path.join(out,'measurements.json'),JSON.stringify(cases,null,2)+'\n');
  summary.disposal=await stage.evaluate(()=>window.g5f.dispose());await stage.close();
  if(helper) {
    while(!helperExit)await pause(1000);
    summary.helperExit=helperExit;const h=JSON.parse(fs.readFileSync(path.join(out,'world/summary.json'),'utf8'));
    summary.helperPass=h.pass;summary.helperErrors={pageerrors:h.pageerrors,consoleErrors:h.consoleErrors,sameOriginFailed:h.sameOriginFailed};
    summary.launcherPass=helperExit.code===0&&h.pass&&h.consoleErrors.length===0;
  }else summary.launcherPass=summary.worldEntered;
  // Match the helper's final-attempt GLB check, including aborted loads with no HTTP failure.
  if(!helper)summary.assetFetch=await world.evaluate(()=>{
    if(typeof window.__hp.assetFetchLog!=='function')return null;
    const last=new Map();for(const entry of window.__hp.assetFetchLog()||[])if(entry?.url)last.set(entry.url,entry);
    const failed=[...last.values()].filter(entry=>entry.error);return {urls:last.size,failed};
  });
  const t=summary.world.traffic,s=summary.world.stats,n=summary.world.npc4;
  summary.liveDiagPass=summary.world.diag.length===0&&t.wrongSide<=.01*Math.max(1,t.vehicles)&&t.offRoad<=.01*Math.max(1,t.vehicles)&&
    t.overlap<=.01*Math.max(1,t.vehicles)&&!t.wrongWay&&t.walkInBuilding<=.01*Math.max(1,t.walkers)&&t.walkOnRoad<=.03*Math.max(1,t.walkers)&&
    !t.outside&&!!s.bikes&&!!s.cars&&!!(s.walkers||n?.active)&&!(n&&(n.invalid.length||n.overCap));
  const display=cases.find(c=>c.view==='display-15m');
  summary.display15mPass=!!display&&Math.abs(display.camera.distanceM-15)<1e-5&&display.displaySampling.generateMipmaps&&display.displaySampling.mipmapFilter&&
    display.detail2x?.pixelRatio===2&&display.detail2x.width===1600&&display.detail2x.height===900&&
    display.crop2x?.pixelRatio===2&&display.crop2x.width===640&&display.crop2x.height===360&&display.crop2x.source===display.detail2x.file;
  summary.pass=summary.launcherPass&&summary.liveDiagPass&&summary.display15mPass&&!(summary.assetFetch?.failed.length)&&
    errors.length===0&&shaderErrors.length===0&&failedRequests.length===0&&cases.length===19&&
    cases.every(c=>c.bodyTriangles<=c.bodyBudget&&c.pixelStats.std>4&&c.pixelStats.colours>=16&&(c.eyeShared===null||c.eyeShared))&&summary.disposal.eyeDisposals===1;
  save();
}catch(error){summary.pass=false;summary.fatal=String(error.stack||error);save();}
finally {
  if(helper&&!helperExit)helper.kill('SIGTERM');
  try {if(local)await local.close();else if(browser)await browser.close();}
  catch(error){summary.pass=false;summary.cleanupError=String(error);}
  save();
}
return summary;
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const summary=await runShooter();
  console.log(JSON.stringify({pass:summary.pass,cases:summary.cases.length,launcher:summary.launcher,fatal:summary.fatal||null}));
  process.exitCode=summary.pass?0:1;
}
