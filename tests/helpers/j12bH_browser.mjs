// Offline browser support for J12bH. No network services, generated assets or game changes.
import http from 'node:http';import fs from 'node:fs';import path from 'node:path';
import {chromium} from '/usr/local/lib/node_modules/playwright-core/index.mjs';
export async function browserFixture({width=640,height=360,touch=false,dpr=1}={}){
 const root=process.cwd(),mime={'.js':'text/javascript','.mjs':'text/javascript','.html':'text/html','.css':'text/css','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2','.glb':'model/gltf-binary','.ogg':'audio/ogg','.mp3':'audio/mpeg','.wasm':'application/wasm'};
 const server=http.createServer((req,res)=>{
  const url=new URL(req.url,'http://localhost'),before=url.pathname.startsWith('/before/'),relative=decodeURIComponent(before?url.pathname.slice(8):url.pathname).replace(/^\/+/,''),base=before?'/work/j12bh-base':root;
  if(relative.includes('..')){res.writeHead(403).end();return;}
  if(relative==='j12bh-probe'){
   res.writeHead(200,{'Content-Type':'text/html'}).end('<!doctype html><meta charset="utf-8"><script type="importmap">{"imports":{"three":"/lib/three.module.js","three/addons/":"/lib/jsm/"}}</script><body style="margin:0;background:#102030"></body>');return;
  }
  const file=path.join(base,relative||'index.html');fs.stat(file,(error,st)=>{if(error||!st.isFile()){res.writeHead(404).end();return;}
   res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store','Content-Length':st.size});fs.createReadStream(file).pipe(res);
  });
 });await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:dpr,isMobile:touch,hasTouch:touch,serviceWorkers:'block'}),page=await context.newPage();
 const errors={page:[],console:[],failed:[],http:[]};page.on('pageerror',e=>errors.page.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.console.push(m.text());});page.on('requestfailed',r=>errors.failed.push({url:r.url(),error:r.failure()?.errorText}));page.on('response',r=>{if(r.status()>=400)errors.http.push({url:r.url(),status:r.status()});});
 const origin='http://127.0.0.1:'+server.address().port;
 return {browser,context,page,origin,errors,async close(){await browser.close();await new Promise(r=>server.close(r));}};
}
export async function bootGame(f,{tier=1,hour=10}={}){
 await f.page.addInitScript(()=>{
  const native=requestAnimationFrame.bind(window),pending=new Map();let next=0;
  window.__j12={paused:false,clock:1793481600000,game:null};Date.now=()=>window.__j12.clock;
  window.requestAnimationFrame=callback=>{const id=++next;native(t=>{if(window.__j12.paused)pending.set(id,callback);else callback(t);});return id;};
  window.__j12.resume=()=>{window.__j12.paused=false;const calls=[...pending.values()];pending.clear();for(const callback of calls)native(callback);};
  localStorage.setItem('hp3d.life2.solo.v1',JSON.stringify({coins:40000,items:{life2_kite_phuong:1,life2_rod:1,life2_bait:20},stamps:[],daily:{day:'',earned:0}}));
  localStorage.setItem('hp.audio.v1',JSON.stringify({music:0,master:.5}));
 });
 await f.page.goto(f.origin+'/index.html?quality=lite&qa=1&qaTier='+tier+'&weather=clear&aq=0&time='+hour+'&timefreeze=1',{waitUntil:'domcontentloaded',timeout:120000});
 await f.page.waitForFunction(()=>window.__hp&&document.getElementById('startBtn')&&!document.getElementById('startBtn').classList.contains('loading'),{},{timeout:600000,polling:2000});
 await f.page.evaluate(()=>{document.querySelector('#appearanceChoice button[data-gender="male"]')?.click();const portrait=[...document.querySelectorAll('button')].find(b=>/Vẫn chơi màn hình dọc/.test(b.textContent));portrait?.click();const s=document.getElementById('mpSolo');if(s&&!s.disabled&&s.offsetWidth)s.click();else document.getElementById('startBtn').click();});
 await f.page.waitForFunction(()=>document.getElementById('titleScreen')?.classList.contains('hidden'),{},{timeout:240000,polling:1000});
 await f.page.evaluate(()=>new Promise(resolve=>{__hp.pinQuality();const off=__hp.hooks.on('frame',(_dt,_t,game)=>{__j12.game=game;off();resolve();});}));
 await f.page.evaluate(()=>new Promise(resolve=>{let n=0;const off=__hp.hooks.on('rendered',()=>{if(++n>=3){__j12.paused=true;off();resolve();}});}));
 await f.page.evaluate(async()=>{
  const T=__hp.THREE,game=__j12.game,src=await(await fetch('/js/main.js')).text(),body=src.slice(src.indexOf('function updateCamera(dt) {'),src.indexOf('\ncamera.position.set(SPAWN.x'));
  // Execute the unchanged production orbit function with its real game objects.
  const deps={THREE:T,pState:game.pState,cam:game.cam,camera:game.camera,fp:__hp.footprints,surfaceY:game.surfaceY,gamehooks:__hp.hooks,wrapPI:a=>Math.atan2(Math.sin(a),Math.cos(a)),_tgt:new T.Vector3(),_tgtS:game.pState.pos.clone().add(new T.Vector3(0,2.2,0)),_des:new T.Vector3()};
  __j12.orbit=new Function(...Object.keys(deps),body+';return updateCamera;')(...Object.values(deps));
  __j12.step=(seconds,steer=0,line=0)=>{
   const k=__hp.kite,g=__j12.game;for(let i=0;i<Math.ceil(seconds*60);i++){
    __j12.clock+=1000/60;g.player.animate(1/60,0,__j12.clock/1000);g.player.tickN1?.(1/60);k.session.update(1/60,__j12.clock/1000,steer,line);__j12.orbit(1/60);
   }
   g.world.updateDynMatrices();
  };
  __j12.render=()=>{__hp.world.updateDynMatrices();__hp.renderer.render(__hp.scene,__hp.camera);};
 });
}
// The manual orbit and main's orbit each own a smoothed target. A teleport must
// snap both before a launch; otherwise the screenshot driver drags the camera
// hundreds of metres from the previous park while the game itself is paused.
export async function settleTeleport(f){
 await f.page.evaluate(()=>new Promise(resolve=>{
  __hp.kite?.freeze(true);__j12.game.cam.snap=true;
  const off=__hp.hooks.on('rendered',()=>{__j12.paused=true;off();resolve();});__j12.resume();
 }));
 await f.page.evaluate(()=>{__j12.game.cam.snap=true;__j12.orbit(0);});
}
