// One helper-owned CPU Chromium; the transit fixture is served from memory through the same context.
import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const args=process.argv.slice(2),get=(key,fallback)=>{const i=args.indexOf(key);return i<0?fallback:args[i+1];};
const root=fileURLToPath(new URL('../../',import.meta.url));
const out=path.resolve(get('--out','/work/evidence/g5f/shots'));fs.mkdirSync(out,{recursive:true});
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const freePort=()=>new Promise((resolve,reject)=>{
  const server=net.createServer();server.on('error',reject);
  server.listen(0,'127.0.0.1',()=>{const port=server.address().port;server.close(()=>resolve(port));});
});
const errors=[],shaderErrors=[],failedRequests=[],cases=[];
const summary={launcher:'/opt/box/game-shot.mjs',sessions:1,fixture:'in-memory /__g5f_fixture',cases,errors,shaderErrors,failedRequests,
  note:'CPU SwiftShader: functionality and topology only; no FPS/GPU performance or live G15 service claim.',
  stockDiag:'tools/diag.mjs imports openGame and always launches a browser. The helper has no exported reuse hook. Same-session __hp.diag/traffic is recorded; stock CLI remains a host gate.'};
const save=()=>fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify(summary,null,2)+'\n');
let helper=null,browser=null,helperExit=null;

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
    renderer.toneMappingExposure=night?1.2:1;hemi.intensity=night?.42:2;sun.intensity=night?.12:3;
    scene.background=new THREE.Color(night?0x101c29:0xbdd7df);
    const bus=kind==='city_bus',g=bus?buildBusGeometry({profile,route:'03',interior:true,doorsOpen:true}):buildFerryGeometry({profile});
    const r=g.userData.resources,count=view==='batch'?2:1;
    const mesh=new THREE.InstancedMesh(g,r.material,count);g.setAttribute('aOpt',new THREE.InstancedBufferAttribute(new Float32Array(count),1));
    const matrices=count===2?[new THREE.Matrix4().makeTranslation(-4,0,0),new THREE.Matrix4().makeTranslation(4,0,0)]:[new THREE.Matrix4()];
    matrices.forEach((matrix,i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,bus?r.routeColor(i===0&&count===2?'01':'03'):r.instanceColor);});
    mesh.instanceMatrix.needsUpdate=true;mesh.frustumCulled=false;group.add(mesh);body=mesh;owned.push(()=>g.dispose());
    if(bus) {
      const entries=matrices.map((matrix,i)=>({matrix,routeNumber:i===0&&count===2?'01':'03',destination:i===0&&count===2?'Bến Bính':'Sân Lạch Tray'}));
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
    let pos=bus?[-13,6.5,15]:[-12,5.5,15],target=bus?[0,1.25,0]:[0,.9,0],fov=48;
    if(view==='window') {pos=g.userData.sockets.seatCamera.pos;target=g.userData.sockets.seatCamera.lookAt;fov=g.userData.sockets.seatCamera.fovDeg;}
    if(view==='aisle') {pos=[0,1.65,-3.9];target=[0,1.35,4.5];fov=66;}
    if(view==='boarding') {pos=[-3.2,1.45,4.8];target=[-.4,1,4.5];fov=60;}
    if(view==='front-display') {pos=[-4,3.6,10];target=[0,2.1,4.5];fov=40;}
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
      eyeShared:bus?null:overlay.texture===anchor.texture,eyeDisposals,displayImage:bus?[overlay.texture.image.width,overlay.texture.image.height]:null,
      pixelStats,camera:{position:camera.position.toArray(),target,fov},gpu:renderer.getContext().getParameter(renderer.getContext().RENDERER)};
  }
  window.g5f={ready:true,view,dispose(){clear();scene.remove(group);anchor.release();renderer.dispose();return {eyeDisposals};}};
}
const html='<!doctype html><html lang="vi"><meta charset="utf-8"><title>G5f transit fixture</title><link rel="icon" href="data:,">'+
  '<link rel="stylesheet" href="/css/ui3/fonts.css"><style>body{margin:0;background:#111;color:#efe8da;font:14px "Be Vietnam Pro",sans-serif}'+
  '#view{display:block;width:800px;height:450px}#caption{position:absolute;left:10px;top:8px;background:#14110cdd;padding:6px;border-radius:4px}</style>'+
  '<script type="importmap">{"imports":{"three":"/lib/three.module.js","three/addons/":"/lib/jsm/"}}</script>'+
  '<canvas id="view"></canvas><div id="caption"></div><script type="module">await ('+fixtureMain.toString()+')();</script></html>';

try {
  const asset=fs.readFileSync(path.join(root,'assets/v2/d7/ferry_bow_eye.svg'));
  summary.eyeSha256=createHash('sha256').update(asset).digest('hex');
  if(summary.eyeSha256!=='7263f49f82b6a0b5e4a2f9ab9beaba6c50bd73551c1af5b60931ab78cf6da7a1')throw Error('Bow-eye master SHA256 mismatch');
  const port=await freePort(),chromePort=await freePort(),log=fs.openSync(path.join(out,'game-shot.log'),'w');
  helper=spawn(process.execPath,['/opt/box/game-shot.mjs','--root',root,'--out',out,'--name','world','--port',String(port),
    '--path','/index.html?quality=lite&aq=0&labels=0&timefreeze=1&weather=clear','--time','10','--shots','2','--every-s','180',
    '--settle-s','5','--frames','0','--w','640','--h','360','--title-shot','off','--ready-timeout-s','600','--timeout-s','1200',
    '--chrome-arg','--remote-debugging-port='+chromePort],{cwd:root,stdio:['ignore',log,log]});
  fs.closeSync(log);helper.on('exit',(code,signal)=>{helperExit={code,signal};});
  const {chromium}=await import(process.env.PW_PATH||'/usr/local/lib/node_modules/playwright-core/index.mjs');
  for(let i=0;i<120;i++){try{browser=await chromium.connectOverCDP('http://127.0.0.1:'+chromePort,{timeout:1500});break;}catch{if(helperExit)throw Error('helper exited before CDP');await pause(1000);}}
  if(!browser)throw Error('Cannot attach to helper Chromium');
  summary.chromium=browser.version();const context=browser.contexts()[0];
  const observe=page=>{
    page.on('pageerror',e=>errors.push(String(e.message||e)));
    page.on('console',m=>{if(m.type()==='error'){const s=m.text();(/shader|WebGLProgram|VALIDATE_STATUS|GL_INVALID/.test(s)?shaderErrors:errors).push(s.slice(0,3000));}});
    page.on('requestfailed',r=>{if(!/ERR_ABORTED/.test(r.failure()?.errorText||''))failedRequests.push({url:r.url(),error:r.failure()?.errorText});});
    page.on('response',r=>{if(r.status()>=400)failedRequests.push({url:r.url(),status:r.status()});});
  };
  let world=null;
  for(let i=0;i<600;i++){
    world=context.pages().find(p=>p.url().includes('/index.html'));
    if(world&&await world.evaluate(()=>!!window.__hp&&document.querySelector('#titleScreen')?.classList.contains('hidden')).catch(()=>false))break;
    world=null;if(helperExit)throw Error('helper exited before world entry');await pause(1000);
    if(i%30===0)console.log('waiting for world entry',i);
  }
  if(!world)throw Error('World entry timeout');observe(world);await pause(5000);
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
  const capture=async options=>{
    const record=await stage.evaluate(options=>window.g5f.view(options),options);
    const file=record.kind+'-'+record.profile+'-'+(record.night?'night':'day')+'-'+record.view+'.png';
    await stage.screenshot({path:path.join(out,file),timeout:120000});cases.push({...record,file});save();
  };
  for(const profile of ['T1','T3'])for(const night of [false,true])for(const kind of ['city_bus','do_ben_binh']) {
    await capture({kind,profile,night,view:'exterior'});console.log('captured',kind,profile,night?'night':'day');
  }
  for(const view of ['window','aisle','boarding','front-display','rear-display','left-display','batch'])
    await capture({kind:'city_bus',profile:'T3',night:view.includes('display'),view});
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
  while(!helperExit)await pause(1000);
  summary.helperExit=helperExit;const h=JSON.parse(fs.readFileSync(path.join(out,'world/summary.json'),'utf8'));
  summary.helperPass=h.pass;summary.helperErrors={pageerrors:h.pageerrors,consoleErrors:h.consoleErrors,sameOriginFailed:h.sameOriginFailed};
  const t=summary.world.traffic,s=summary.world.stats,n=summary.world.npc4;
  summary.liveDiagPass=summary.world.diag.length===0&&t.wrongSide<=.01*Math.max(1,t.vehicles)&&t.offRoad<=.01*Math.max(1,t.vehicles)&&
    t.overlap<=.01*Math.max(1,t.vehicles)&&!t.wrongWay&&t.walkInBuilding<=.01*Math.max(1,t.walkers)&&t.walkOnRoad<=.03*Math.max(1,t.walkers)&&
    !t.outside&&!!s.bikes&&!!s.cars&&!!(s.walkers||n?.active)&&!(n&&(n.invalid.length||n.overCap));
  summary.pass=helperExit.code===0&&h.pass&&errors.length===0&&shaderErrors.length===0&&failedRequests.length===0&&cases.length===18&&
    cases.every(c=>c.bodyTriangles<=c.bodyBudget&&c.pixelStats.std>4&&c.pixelStats.colours>=16&&(c.eyeShared===null||c.eyeShared))&&summary.disposal.eyeDisposals===1;
  save();process.exitCode=summary.pass?0:1;
}catch(error){summary.fatal=String(error.stack||error);save();process.exitCode=1;}
finally {
  if(helper&&!helperExit)helper.kill('SIGTERM');
  if(browser)await browser.close().catch(()=>{});
  save();
}
