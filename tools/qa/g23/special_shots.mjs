// G23 visual QA: one Chromium session, modelled on /opt/box/game-shot.mjs.
// SwiftShader render counts are logged for regression only; no timing verdict is made.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const {chromium}=await import(process.env.PW_PATH||'/usr/local/lib/node_modules/playwright-core/index.mjs');

const quick=process.argv.includes('--fix-round');
const resume=process.argv.includes('--resume');
const interiorOnly=process.argv.includes('--from-interiors');
const ROOT=path.resolve(process.argv.find((v,i)=>i>1&&!v.startsWith('--'))??'/work/repo'),OUT=process.env.G23_OUT||'/work/evidence/g23/shots',W=quick?390:640,H=quick?844:360;
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json','.css':'text/css; charset=utf-8','.glb':'model/gltf-binary','.png':'image/png','.woff2':'font/woff2','.svg':'image/svg+xml'};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));const shots=[],doorChecks=[];const errors=[];const consoleErrors=[];
if(interiorOnly){const previous=JSON.parse(fs.readFileSync(path.join(OUT,'progress.json'),'utf8'));shots.push(...previous.shots.slice(0,2));doorChecks.push(...previous.doorChecks);}
function serve(req,res){let rel;try{rel=decodeURIComponent(new URL(req.url,'http://x').pathname);}catch{res.writeHead(400).end();return;}rel=path.posix.normalize(rel).replace(/^\/+/, '');if(rel.split('/').includes('..')){res.writeHead(403).end();return;}const file=path.join(ROOT,rel),type=MIME[path.extname(file).toLowerCase()]??'application/octet-stream';fs.stat(file,(e,st)=>{if(e||!st.isFile()){res.writeHead(404).end();return;}res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-store','Access-Control-Allow-Origin':'*'});fs.createReadStream(file).pipe(res);});}
const server=http.createServer(serve);await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
const port=server.address().port,url=`http://127.0.0.1:${port}/index.html?quality=lite&v2=1&qa=1&qaTier=1`;
const browser=resume?await chromium.connectOverCDP('http://127.0.0.1:9222'):await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,chromiumSandbox:false,timeout:180000,args:['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-networking','--disable-component-update','--no-first-run','--disable-sync','--disable-features=Translate,MediaRouter,OptimizationHints','--mute-audio','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows','--remote-debugging-port=9222']});
const context=resume?browser.contexts()[0]:await browser.newContext({viewport:{width:W,height:H},hasTouch:quick,deviceScaleFactor:1,serviceWorkers:'block'}),page=resume?context.pages()[0]:await context.newPage();
page.on('pageerror',e=>errors.push(String(e?.stack||e)));page.on('console',m=>{if(m.type()==='error')consoleErrors.push(m.text());});
try{
  console.log('PHASE connected '+page.url());
  if(!resume){
  await page.goto(url,{waitUntil:'domcontentloaded',timeout:900000});const ready=Date.now()+900000;
  while(Date.now()<ready&&!await page.evaluate(()=>!!window.__hp?.teleport).catch(()=>false))await sleep(1000);
  if(!await page.evaluate(()=>!!window.__hp?.teleport))throw Error('window.__hp timeout');
  while(Date.now()<ready&&!await page.evaluate(()=>{const b=document.getElementById('startBtn');return !b||!b.classList.contains('loading');}).catch(()=>false))await sleep(1000);
  await page.evaluate(()=>document.querySelector('#appearanceChoice button[data-gender="male"]')?.click());
  await page.evaluate(()=>{
    document.getElementById('rotateDismiss')?.click();
    const visible=b=>b&&!b.disabled&&b.getBoundingClientRect().width>0;
    const solo=document.getElementById('mpSolo'),start=document.getElementById('startBtn');
    if(visible(solo))solo.click();else if(visible(start))start.click();else throw Error('No ready solo/start control');
  });
  while(Date.now()<ready&&!await page.evaluate(()=>!document.getElementById('titleScreen')||document.getElementById('titleScreen').classList.contains('hidden')).catch(()=>false))await sleep(1000);
  if(await page.evaluate(()=>!!document.getElementById('titleScreen')&&!document.getElementById('titleScreen').classList.contains('hidden')))throw Error('game title did not close');
  }
  // G18 adds an origin picker after Start. Complete that real UI before QA;
  // titleScreen.hidden alone does not prove that the world is visible.
  await page.evaluate(()=>document.querySelector('.v2-origin-footer button')?.click());
  await page.waitForFunction(()=>!document.querySelector('.v2-origin'),null,{timeout:120000,polling:1000});
  await page.evaluate(()=>{
    document.querySelector('.v2-story-book:not([hidden]) > button')?.click();
    const menu=document.querySelector('.u3-pc-menu');
    [...(menu?.querySelectorAll('button')??[])].find(b=>/Đóng menu|Close menu/.test(b.textContent))?.click();
  });
  await page.setViewportSize({width:W,height:H});
  console.log('PHASE ready: origin/story/menu closed');
  const baselineErrors=errors.length,baselineConsole=consoleErrors.length;
  await page.evaluate(async quick=>{
    const hp=window.__hp;window.__g23?.dispose();const mod=await import('/js/interior/special/index.js?g23qa=final6');
    const game={interior:hp.interior,pState:hp.pState,tier:quick?3:hp.tier,releaseKeys:hp.releaseKeys,dismountNow:hp.dismountNow,ui:{toast:msg=>console.info('[g23 toast]',msg)},teleport:hp.teleport};
    const c=await import('/js/shared/v2/clock.js'),started=Date.now(),at=Math.floor(c.V2_CLOCK_EPOCH_MS+c.GAME_DAY_S*1000/3);
    window.__g23=mod.installSpecialPlaces(game,{enabled:true,now:()=>at+Date.now()-started});
    const style=document.querySelector('link[data-g23-special]');if(style)style.href='/css/v2/special.css?g23qa=final';
    window.__g23RenderRestore?.();
    const original=hp.renderer.render;let seq=0;
    hp.renderer.render=function(scene,camera){const result=original.call(this,scene,camera);window.__g23Rendered={seq:++seq,cell:scene.children.find(o=>o.name?.startsWith('special-cell:'))?.name.slice('special-cell:'.length)??null,aspect:camera.aspect,calls:this.info.render.calls,triangles:this.info.render.triangles};return result;};
    window.__g23RenderRestore=()=>{hp.renderer.render=original;};
  },quick);
  const stockBefore=await page.evaluate(()=>getComputedStyle(document.getElementById('touchControls')).display);
  async function shot(name){
    console.log('PHASE waiting frame '+name);
    const seq=await page.evaluate(()=>window.__g23Rendered?.seq??0);
    console.log('PHASE sequence '+seq);
    const until=Date.now()+300000;
    while(!await page.evaluate(({start,name})=>{const r=window.__g23Rendered,s=window.__g23?.snapshot,c=s?.cell??null;return !!(r&&r.seq>start&&r.cell===c&&!document.querySelector('.v2-origin')&&(name!=='nhahat_hall_show'||s.stats.curtain>=.999));},{start:seq,name})){
      if(Date.now()>until)throw Error('render readiness timeout '+name);
      await sleep(1000);
    }
    console.log('PHASE frame ready '+name);
    await page.evaluate(async()=>{await document.fonts.ready;return true;});
    const file=path.join(OUT,`${String(shots.length+1).padStart(2,'0')}_${name}.png`);await fs.promises.mkdir(OUT,{recursive:true});console.log('PHASE capture '+name);await page.screenshot({path:file,timeout:300000});
    const meta=await page.evaluate(name=>{const hp=window.__hp,r=window.__g23Rendered;return {name,tier:hp.tier,gpu:hp.gpu,calls:r.calls,triangles:r.triangles,aspect:r.aspect,viewport:{w:innerWidth,h:innerHeight},position:{x:hp.pState.pos.x,z:hp.pState.pos.z},active:hp.interior.active,stockDisplay:getComputedStyle(document.getElementById('touchControls')).display,cell:window.__g23?.snapshot?.cell??null,stats:window.__g23?.snapshot?.stats??null};},name);
    shots.push({...meta,file});fs.writeFileSync(path.join(OUT,'progress.json'),JSON.stringify({shots,doorChecks,pageerrors:errors,consoleErrors},null,2));console.log('SHOT '+name+' '+JSON.stringify(meta));
  }
  async function door(id,name){const d=await page.evaluate(id=>window.__g23.places.find(p=>p.id===id).door,id);await page.evaluate(d=>window.__hp.teleport(d.x,d.z,d.yaw,.25,10),d);await sleep(1000);const check=await page.evaluate(async d=>{const p=window.__hp.pState.pos,a=(await import('/js/gamehooks.js')).interactions(p).find(x=>x.kind==='special-door');return {distance:Math.hypot(p.x-d.x,p.z-d.z),prompt:!!a,label:a?.label??null};},d);doorChecks.push({id,door:d,...check});if(check.distance>.3||!check.prompt)throw Error(`${id} door check ${JSON.stringify(check)}`);await shot(name);}
  if(quick){
    if(!await page.evaluate(()=>__g23.enter('cho_sat_hall')))throw Error('market entry failed');await page.evaluate(()=>__g23.setPosition({x:5.2,z:2.85}));await shot('live_market_hud');
    await page.evaluate(()=>__g23.leave());
    if(!await page.evaluate(()=>__g23.enter('nha_hat_lobby')))throw Error('theatre entry failed');
    await page.evaluate(async()=>{await __g23.setCell('nhahat_khan_phong');__g23.setPosition({x:11,z:9.2});__g23.setShowStateOverride('show');});await shot('nhahat_hall_show');
    await page.evaluate(()=>__g23.leave());
    const stockAfter=await page.evaluate(()=>getComputedStyle(document.getElementById('touchControls')).display);
    if(stockAfter!==stockBefore||shots.some(s=>s.stockDisplay!=='none'))throw Error('live stock controls did not hide/restore');
    fs.writeFileSync(path.join(OUT,'stock-controls.json'),JSON.stringify({before:stockBefore,after:stockAfter,inside:shots.map(s=>s.stockDisplay)},null,2));
  }else{
  if(!interiorOnly){await door('cho_sat_hall','street_chosat');await door('nha_hat_lobby','street_nhahat');}
  if(!await page.evaluate(()=>window.__g23.enter('cho_sat_hall')))throw Error('market entry failed');await page.evaluate(()=>window.__g23.setPosition({x:8.8,z:10.65}));await shot('chosat_1A_npc');
  await page.evaluate(async()=>{await window.__g23.setCell('chosat_1C');window.__g23.setPosition({x:15,z:17.7});});await shot('chosat_1C_foodcourt');
  await page.evaluate(async()=>{await window.__g23.setCell('chosat_2B');window.__g23.setPosition({x:15,z:12.4});});await shot('chosat_2B');
  await page.evaluate(async()=>{await window.__g23.setCell('chosat_1A');window.__g23.setLotStates({'lot.k3.chosat_001':{holder:'me',open:true,tempClosed:false,name:'Anh Nam'}});window.__g23.setPosition({x:5.2,z:2.85});});await shot('chosat_open_held');
  await page.evaluate(()=>window.__g23.leave());await shot('street_after_chosat');
  if(!await page.evaluate(()=>window.__g23.enter('nha_hat_lobby')))throw Error('theatre entry failed');await page.evaluate(()=>window.__g23.setPosition({x:8,z:5.5}));await shot('nhahat_lobby');await page.evaluate(async()=>{await window.__g23.setCell('nhahat_khan_phong');window.__g23.setPosition({x:11,z:9.2});window.__g23.setShowStateOverride('idle');});await shot('nhahat_hall_idle');await page.evaluate(()=>window.__g23.setShowStateOverride('show'));await shot('nhahat_hall_show');await page.evaluate(()=>{window.__g23.setPosition({x:4.15,z:11});const a=window.__g23.actions().find(x=>x.id.startsWith('seat:'));return a&&window.__g23.act(a.id);});await shot('nhahat_hall_seated');await page.setViewportSize({width:390,height:844});await shot('nhahat_hall_portrait');
  }
  const final={url:page.url(),tier:await page.evaluate(()=>window.__hp.tier),gpu:await page.evaluate(()=>window.__hp.gpu),doorChecks,shots,pageerrors:errors.slice(baselineErrors),consoleErrors:consoleErrors.slice(baselineConsole),counts:{pageerrors:errors.length-baselineErrors,consoleErrors:consoleErrors.length-baselineConsole}};
  fs.writeFileSync(path.join(OUT,'summary.json'),JSON.stringify(final,null,2));fs.writeFileSync(path.join(OUT,'log.json'),JSON.stringify(final,null,2));console.log(JSON.stringify(final));
  if(final.counts.pageerrors||final.counts.consoleErrors)process.exitCode=1;
}catch(error){fs.mkdirSync(OUT,{recursive:true});fs.writeFileSync(path.join(OUT,'failure.json'),JSON.stringify({error:String(error?.stack||error),shots,pageerrors:errors,consoleErrors},null,2));console.error(error);process.exitCode=1;
}finally{
  // QA maintenance can attach to this same browser when a failure needs diagnosis.
  // This never starts a second browser or repeats the world boot.
  if(process.env.G23_KEEP_BROWSER==='1'){
    fs.mkdirSync(OUT,{recursive:true});fs.writeFileSync(path.join(OUT,'browser-open.txt'),'CDP http://127.0.0.1:9222; create close-browser.txt to finish.\n');
    while(!fs.existsSync(path.join(OUT,'close-browser.txt')))await sleep(30000);
  }
  await page.evaluate(()=>window.__g23RenderRestore?.()).catch(()=>{});
  await browser.close();server.close();
}
