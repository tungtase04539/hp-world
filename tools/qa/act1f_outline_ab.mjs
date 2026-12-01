// One browser, alternating outline OFF/ON windows, synchronized completed renders.
// CPU: node tools/qa/act1f_outline_ab.mjs --windows 12 --frames 30
// RTX host: PW_PATH=... CHROME_PATH=... node tools/qa/act1f_outline_ab.mjs --gpu ...
// --game-url http://127.0.0.1:PORT runs the real city; requires a QA-enabled server.
// Isolated board cost is NOT the game's paired-FPS acceptance gate.
import {arg,out,serve,launch,save,enter,frames} from './act1f_browser.mjs';
const windows=Number(arg('windows','12')),count=Number(arg('frames','30')),tier=Number(arg('tier','1'));
if(windows<6||windows%2||count<3)throw Error('Use an even number of windows >=6, at least 3 frames each');
const html=`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}</style><script type="importmap">{"imports":{"three":"/lib/three.module.js","three/addons/":"/lib/jsm/"}}</script><script type="module">
import * as T from 'three'; import {createPieceSet} from '/js/act3d/chess-pieces.js';
const scene=new T.Scene(),camera=new T.PerspectiveCamera(50,390/844,.01,10),renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
renderer.setPixelRatio(3);renderer.setSize(390,844);renderer.toneMapping=T.ACESFilmicToneMapping;document.body.append(renderer.domElement);
scene.background=new T.Color('#18202b');scene.add(new T.HemisphereLight(0xcbd6e6,0x514132,.6));const light=new T.DirectionalLight(0xffffff,1);light.position.set(1,2,1);scene.add(light);
camera.position.set(0,.9,.35);camera.lookAt(0,.02,0);
const set=createPieceSet({tier:${tier}});scene.add(set.object3d);set.setNight(1);let slot=0;
for(const side of ['light','dark'])for(let file=0;file<8;file++)for(const rank of [0,1]){const kind=rank?'p':['r','n','b','q','k','b','n','r'][file];set.setKind(slot,kind,side);set.setPose(slot++,(file-3.5)*.075,0,(side==='light'?1:-1)*(3.5-rank)*.075,0,set.baseYaw(kind,side),0,1,true);}set.commit();
for(let f=0;f<8;f++)for(let r=0;r<8;r++){const m=new T.Mesh(new T.BoxGeometry(.075,.005,.075),new T.MeshStandardMaterial({color:(f+r)%2?'#e8d5b1':'#89532f'}));m.position.set((f-3.5)*.075,-.004,(r-3.5)*.075);scene.add(m);}
window.__ab={renderer,scene,camera,set}; window.__abReady=true;
</script>`;
const server=await serve({html}),browser=await launch();
const result={mode:process.argv.includes('--gpu')?'GPU':'CPU SwiftShader',scope:arg('game-url','')?'game':'isolated real piece geometry + 64 board cells',tier,windows:[],note:'Completed-render CPU timings are diagnostic only. Host must verify the real-GPU paired FPS >= -2% and p95 <= +5% gate separately.'};
try{
 const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:3,hasTouch:true,isMobile:true,serviceWorkers:'block'}),page=await context.newPage();
 const gameURL=arg('game-url','');
 if(gameURL){result.health=await enter(page,new URL(gameURL).origin,{tier});await page.evaluate(async()=>{await __hp.board3d.sit('chess-lake',{game:'chess'});});await page.waitForSelector('.board3d-hud [data-coach="life.chess.join"]');await page.evaluate(()=>document.querySelector('.board3d-hud [data-coach="life.chess.join"]').click());await page.waitForFunction(()=>__hp.board3d.state().phase==='playing');await frames(page,3);}
 else {await page.goto(server.origin+'/act1f.html');await page.waitForFunction(()=>window.__abReady);}
 result.device=await page.evaluate(game=>{const r=game?__hp.renderer:__ab.renderer,gl=r.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');return {gpu:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),dpr:devicePixelRatio,rendererRatio:r.getPixelRatio(),width:r.domElement.width,height:r.domElement.height};},!!gameURL);
 if(process.argv.includes('--gpu')&&/SwiftShader|llvmpipe/i.test(result.device.gpu))throw Error('--gpu resolved to a software renderer');
 for(let window=0;window<windows;window++){
  const on=!!(window%2);
  const row=await page.evaluate(async({on,count,game})=>{
   const {renderer,scene,camera}=game?__hp:__ab,hulls=[];scene.traverse(m=>{if(m.userData.chessOutline)hulls.push(m);});
   if(!hulls.length)throw Error('No outlines found');const original=hulls.map(m=>m.visible);for(const m of hulls)m.visible=on;
   const gl=renderer.getContext(),ms=[],frameMs=[];let cost,previousFrame;const readback=new Uint8Array(4);
   try{for(let i=0;i<count+3;i++){
    const timestamp=await new Promise(requestAnimationFrame);for(const m of hulls)m.visible=on;gl.finish();const start=performance.now();renderer.render(scene,camera);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,readback);gl.finish();const elapsed=performance.now()-start;
    if(i>=3){ms.push(elapsed);frameMs.push(timestamp-previousFrame);}previousFrame=timestamp;cost={calls:renderer.info.render.calls,triangles:renderer.info.render.triangles};
   }}finally{hulls.forEach((m,i)=>m.visible=original[i]);}
   return {on,ms,frameMs,cost};
  },{on,count,game:!!gameURL});
  result.windows.push(row);save('outline-ab.json',result);console.log(JSON.stringify({window,on,cost:row.cost}));
 }
 const median=a=>{a=a.slice().sort((a,b)=>a-b);return (a[Math.floor((a.length-1)/2)]+a[Math.floor(a.length/2)])/2;};
 for(const r of result.windows){r.medianMs=median(r.ms);r.medianFrameMs=median(r.frameMs);}
 result.medianMs={off:median(result.windows.filter(r=>!r.on).map(r=>r.medianMs)),on:median(result.windows.filter(r=>r.on).map(r=>r.medianMs))};
 result.frameMedianMs={off:median(result.windows.filter(r=>!r.on).map(r=>r.medianFrameMs)),on:median(result.windows.filter(r=>r.on).map(r=>r.medianFrameMs))};
 result.pairedMedianDeltaMs=median(result.windows.filter(r=>r.on).map((r,i)=>r.medianMs-result.windows[2*i].medianMs));
 result.pass=true;console.log(JSON.stringify(result.medianMs));
}catch(e){result.error=String(e);process.exitCode=1;}finally{save('outline-ab.json',result);await browser.close();await server.close();}
