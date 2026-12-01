// FIX-SET R2: real Chrome + HTTP/WS/PGlite, isolated loopback only.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import { gunzipSync } from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { setFlagsFromString } from 'node:v8';
import { openGame } from './launch.mjs';
setFlagsFromString('--no-wasm-tier-up --no-wasm-async-compilation --wasm-num-compilation-tasks=1 --no-wasm-lazy-compilation --no-wasm-code-gc');
const {bootTestServer}=await import('../../server/test/helpers/client.mjs');
const {guest}=await import('../../server/test/core_util.mjs');
const out=path.resolve(process.argv[2]||'C:/Users/Admin/hp-world-work/phaseD/ui3/fix-set/r2');
fs.mkdirSync(out,{recursive:true});
const root=process.cwd(),port=Number(process.env.FIXSET_PORT||16830),design='C:/Users/Admin/hp-world-work/design/v3',fallback='C:/Users/Admin/hp-world-work/phaseD/ui3/c-tokens/pages';
assert.ok(Number.isInteger(port)&&((port>=16830&&port<=16838)||(port>=17640&&port<=17677)||(port>=17760&&port<=17797)||(port>=17800&&port<=17837)||(port>=17880&&port<=17910)||(port>=17920&&port<=17957)),'FIX-SET static port allocation');
const report={head:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),method:'Real Chrome via gpulock; source game + pinned local Pages assets, real local HTTP/WS/PGlite; returning adult account and saved display preference fixtures. Clock fixture only for day/night/cache boundaries. No production calls or performance certification.',runs:[]};
const resumeIndex=process.argv.indexOf('--resume-phone');
if(resumeIndex>=0){
 const previous=path.resolve(process.argv[resumeIndex+1]),prior=JSON.parse(fs.readFileSync(path.join(previous,'browser.json'),'utf8')),pc=prior.runs.find(r=>r.label==='pc');
 assert.equal(prior.head,report.head,'Resume only an unchanged revision');assert.deepEqual(pc.errors,[]);assert.deepEqual(pc.failedResponses,[]);assert.ok(pc.checks.some(c=>c.reload));
 report.runs.push(pc);report.pcEvidenceSource=previous;
 for(const name of fs.readdirSync(previous))if(/^(pc-|reference-).*\.png$/.test(name))fs.copyFileSync(path.join(previous,name),path.join(out,name));
}
const save=()=>fs.writeFileSync(path.join(out,'browser.json'),JSON.stringify(report,null,2));
const blobs={'9c804c54595eb9dea64b834a3f4fbc8e':'wallB.jpg','171743c52d0161ca24e857f9787992e9':'wallA.jpg','12842e44b8060882cd97b4720fda89b5':'heroDay.jpg','ddffca2619aa3209da32a9d4d0125b64':'heroNight.jpg','ec0e2f6aff5f7b4d96afe035f23db954':'hudNight.jpg','dc4d7e49603545320eaa1db05d16eae6':'logoF3.webp'};
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png','.woff2':'font/woff2','.wasm':'application/wasm'};
const host=http.createServer((req,res)=>{
 const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname).slice(1)||'index.html';
 if(name==='v1/status'&&backend){void fetch(backend.game+'/v1/status').then(async r=>res.writeHead(r.status,{'Content-Type':'application/json'}).end(await r.text())).catch(()=>res.writeHead(502).end());return;}
 if(name.split(/[\\/]/).includes('..')||name.startsWith('server/'))return res.writeHead(403).end();
 try{
  if(name.startsWith('reference/')){
   const refs={settings:'Phone-Settings-Night','map-day':'Phone-Map-Day','map-night':'Phone-Map-Night'};
   const html=fs.readFileSync(path.join(design,'canvas',refs[name.slice(10)]+'.dc.html'),'utf8').replace('<head>','<head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="/assets/brand/favicon-32.png">').replace(/<script src="\.\/support.js"><\/script>/,'').replace(/<link[^>]+fonts.googleapis.com[^>]+>/,'<link rel="stylesheet" href="/css/ui3/fonts.css">').replace(/\/_blob\/([a-f0-9]+)/g,(s,id)=>blobs[id]?'/design-img/'+blobs[id]:s);
   return res.writeHead(200,{'Content-Type':mime['.html']}).end(html);
  }
  const file=name.startsWith('design-img/')?path.join(design,'img',path.basename(name)):path.join(root,name),backup=path.join(fallback,name);
  const bytes=fs.existsSync(file)?fs.readFileSync(file):fs.existsSync(backup)?fs.readFileSync(backup):gunzipSync(fs.readFileSync(backup+'.gz'));
  res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'}).end(bytes);
 }catch{res.writeHead(404).end();}
});
let backend,game;
try{
 await new Promise(r=>host.listen(port,'127.0.0.1',r));
 if(!process.argv.includes('--diag'))backend=await bootTestServer({INVITE_REQUIRED:'false',REGISTER_PER_IP_DAY:'1000'},{ports:{game:port+1,admin:port+2}});
 if(process.argv.includes('--diag')){
  const result=await new Promise((resolve,reject)=>{import('node:child_process').then(({spawn})=>{const p=spawn(process.execPath,['tools/diag.mjs','--port',String(port),'--quality','lite'],{stdio:['ignore','pipe','pipe'],windowsHide:true});let output='';p.stdout.on('data',d=>output+=d);p.stderr.on('data',d=>output+=d);p.on('error',reject);p.on('exit',code=>resolve({code,output}));});});
  fs.writeFileSync(path.join(out,'diag-lite.txt'),result.output);assert.equal(result.code,0,result.output);report.diagLite='PASS';
 }else for(const mobile of resumeIndex>=0?[true]:[false,true]){
  const label=mobile?'phone':'pc',viewport=mobile?{width:390,height:844}:{width:1280,height:720};
  const auth=await guest(backend,mobile?'KiemHai':'KiemMot');
  await backend.app.db.query('INSERT INTO onboarding(account_id,step,finished) VALUES($1,13,true) ON CONFLICT(account_id) DO UPDATE SET step=13,finished=true',[auth.account.id]);
  const serverSettings={uiTheme:'day',textScale:1,reduceMotion:false};
  await backend.app.db.query('INSERT INTO game.settings(account_id,value) VALUES($1,$2) ON CONFLICT(account_id) DO UPDATE SET value=EXCLUDED.value',[auth.account.id,JSON.stringify(serverSettings)]);
  const storage={'hp3d.mp.v1':JSON.stringify({[backend.game]:{refreshToken:auth.refreshToken,account:auth.account}}),'hp3d.coach.enabled':'false','hp3d.ui3.display':JSON.stringify({textScale:1.4,reduceMotion:true})};
  const run={label,checks:[],shots:[]};report.runs.push(run);save();let entryTask;
  game=await openGame({port,quality:'lite',viewport,mobile,qa:false,initialStorage:storage,captureNetwork:true,blockServiceWorkers:true,
   extra:'&assetsrc=pages&time=12&timefreeze=1&qaTier=1&server='+encodeURIComponent(backend.game),
   beforeNavigate:async p=>{p.once('domcontentloaded',()=>{entryTask=(async()=>{
    await p.waitForFunction(()=>typeof document.querySelector('[data-out-theme="night"]')?.onclick==='function');
    await p.locator('[data-out-theme="night"]').click();
    await p.screenshot({path:path.join(out,label+'-landing-night.png'),scale:'css'});
    await p.locator('#brandPlay').click();
    await p.waitForFunction(()=>document.getElementById('brandAge')?.open||document.body.classList.contains('brand-loading'));
    if(await p.locator('#brandAge').evaluate(n=>n.open)){await p.locator('#brandYear').fill('1990');await p.locator('#brandAgeForm button[type=submit]').click();}
   })().catch(e=>{run.entryFailure=e.stack;save();});});}
  });
  await entryTask;const p=game.pg;assert.ok(game.hpReadyMs,JSON.stringify(game.errors));
  run.tier=game.tier;run.gpu=game.gpu;save();
  await p.waitForFunction(()=>window.__hp?.net?.status().conn==='live',null,{timeout:45000});
  await p.waitForFunction(()=>document.querySelector('.pc-platform-launch'));
  await p.waitForFunction(()=>hp3dTheme.getMode()==='night');
  for(let n=0;n<100;n++){const row=await backend.app.db.one('SELECT value FROM game.settings WHERE account_id=$1',[auth.account.id]);if(row.value.uiTheme==='night')break;if(n===99)throw Error('landing choice was not saved');await p.waitForTimeout(100);}
  run.checks.push({id:6,result:'Landing night clicked before entry survives online hydration and is persisted over server day'});
  const display=()=>p.evaluate(()=>({scale:document.documentElement.style.getPropertyValue('--pc-size-text-scale'),motion:document.documentElement.dataset.pcMotion,cam:__hp.cam?.reduceMotion}));
  assert.equal((await display()).scale,'1.4');assert.equal((await display()).motion,'reduce');
  await p.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();document.getElementById('rotateDismiss')?.click();});
  const open=async id=>{await p.evaluate(async id=>(await import('/js/phone/registry.js')).openPhone(id),id);await p.waitForTimeout(350);};
  const shot=async name=>{const file=label+'-'+name+'.png';await p.screenshot({path:path.join(out,file),scale:'css'});run.shots.push(file);save();};
  await open('settings');
  const scale=p.locator('.u3-apps4-settings input[type=range]').last();
  await scale.fill('1.5');await scale.dispatchEvent('input');
  const motion=p.getByRole('switch',{name:/^Giảm hiệu ứng/});
  assert.ok(await motion.isChecked());
  for(const theme of ['day','night','auto']){
   const pick=p.locator('.u3-apps4-settings .a4-choices').first().locator('label').nth({auto:0,day:1,night:2}[theme]);
   if(mobile)await pick.tap();else await pick.click();
   await p.waitForTimeout(450);const state=await display();assert.equal(state.scale,'1.5');assert.equal(state.motion,'reduce');
   assert.equal(await scale.inputValue(),'1.5');assert.ok(await motion.isChecked());
  }
  run.checks.push({ids:[1,10],result:'Online hydration and all three appearance choices preserve 150% text and reduced motion, with matching controls'});save();
  for(const [theme,hour] of [['day',12],['night',22]]){
   await p.evaluate(hour=>{__hp.setTime(hour/24);hp3dTheme.setMode('auto');},hour);await p.waitForTimeout(1000);
   assert.equal(await p.evaluate(()=>document.documentElement.dataset.theme),theme);
   await p.locator('#phoneScreen').evaluate(n=>n.scrollTop=0);await shot(theme+'-settings');
   await scale.scrollIntoViewIfNeeded();await shot(theme+'-display');
   await open('map');await p.waitForTimeout(800);await shot(theme+'-map');
   await open('settings');
  }
  // Execute the actual renderer, then keep its tiles warm through dusk->night.
  await open('map');await p.evaluate(()=>{__hp.setTime(18.1/24);hp3dTheme.setMode('auto');});await p.waitForTimeout(1100);
  await p.evaluate(async()=>{window.__paletteBefore=(await import('/js/map2/render.js')).refreshPalette();window.__tilePaints=0;window.__originalFillRect=CanvasRenderingContext2D.prototype.fillRect;CanvasRenderingContext2D.prototype.fillRect=function(...args){if(this.canvas.width===512&&this.canvas.height===512)window.__tilePaints++;return window.__originalFillRect.apply(this,args);};});
  await p.evaluate(()=>__hp.setTime(18.6/24));await p.waitForTimeout(900);
  const cache=await p.evaluate(async()=>{const same=window.__paletteBefore===(await import('/js/map2/render.js')).refreshPalette();CanvasRenderingContext2D.prototype.fillRect=window.__originalFillRect;return {same,paints:window.__tilePaints,phase:hp3dTheme.getState().phase};});
  assert.ok(cache.same);assert.equal(cache.paints,0);assert.equal(cache.phase,'night');run.checks.push({id:14,...cache});save();
  // Native focused-button keyboard activation on the settings header.
  await p.evaluate(()=>{window.__guideClicks=0;document.addEventListener('click',e=>{if(e.target.closest('#phoneHeaderAction'))window.__guideClicks++;},true);});
  for(const key of ['Enter','Space']){await open('settings');const before=await p.evaluate(()=>window.__guideClicks);await p.locator('#phoneHeaderAction').focus();await p.keyboard.press(key);await p.waitForTimeout(100);assert.equal(await p.evaluate(()=>window.__guideClicks),before+1);}
  run.checks.push({keyboardSettings:'Enter and Space each open Guide exactly once'});save();
  await p.evaluate(async()=>(await import('/js/phone/registry.js')).closePhone());
  if(mobile){
   // Two real CDP contacts: keep joystick held while a second finger taps Jump.
   await p.waitForSelector('#btnJumpT:visible');
   await p.evaluate(async()=>{const input=await import('/js/input.js');input.consumeJump();window.__jumpActivations=[];for(const type of ['pointerdown','click'])document.getElementById('btnJumpT').addEventListener(type,()=>window.__jumpActivations.push({type,jump:input.consumeJump(),forward:__hp.input.forward}));});
   const cdp=await game.ctx.newCDPSession(p),jump=await p.locator('#btnJumpT').boundingBox();
   const a={x:88,y:708,id:1,radiusX:4,radiusY:4},b={x:jump.x+jump.width/2,y:jump.y+jump.height/2,id:2,radiusX:4,radiusY:4};
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[a]});
   await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{...a,y:678}]});
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...a,y:678},b]});
   await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[{...a,y:678}]});
   await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await p.waitForTimeout(150);
   const events=await p.evaluate(()=>window.__jumpActivations),count=events.filter(e=>e.jump).length;run.checks.push({multiTouchJumpActivations:count,events});
   assert.equal(count,1,'second-finger Jump sets the input edge exactly once');assert.equal(events[0].type,'pointerdown');assert.ok(events[0].forward>0,'joystick remains held');
   for(const key of ['Enter','Space']){const before=await p.evaluate(()=>window.__jumpActivations.filter(e=>e.jump).length);await p.locator('#btnJumpT').focus();await p.keyboard.press(key);await p.waitForTimeout(100);assert.equal(await p.evaluate(()=>window.__jumpActivations.filter(e=>e.jump).length),before+1);}
   run.checks.push({keyboard:'Enter and Space activate Jump once each'});await shot('touch-input');await cdp.detach();
  }
  // Account reconnect/reload must retain the same local display preferences.
  await p.evaluate(async()=>(await import('/js/boot_session.js')).markBootNavigation());
  await p.reload({waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>typeof document.querySelector('[data-out-theme="night"]')?.onclick==='function');
  await p.locator('#brandPlay').click();
  await p.waitForFunction(()=>document.getElementById('brandAge')?.open||document.body.classList.contains('brand-loading'));
  if(await p.locator('#brandAge').evaluate(n=>n.open)){await p.locator('#brandYear').fill('1990');await p.locator('#brandAgeForm button[type=submit]').click();}
  await p.waitForFunction(()=>window.__hp?.net?.status().conn==='live',null,{timeout:60000});await p.waitForTimeout(1200);
  assert.equal((await display()).scale,'1.5');assert.equal((await display()).motion,'reduce');run.checks.push({ids:[1,10],reload:'Saved local display remains after a new online session'});
  await open('settings');await p.locator('.u3-apps4-settings input[type=range]').last().scrollIntoViewIfNeeded();await shot('reloaded-display');
  run.errors=game.errors;run.failedResponses=game.failedResponses;assert.deepEqual(run.errors,[]);assert.deepEqual(run.failedResponses,[]);
  const ref=await game.ctx.newPage();await ref.setViewportSize({width:390,height:844});
  for(const id of ['settings','map-day','map-night']){await ref.goto('http://127.0.0.1:'+port+'/reference/'+id);await ref.evaluate(()=>document.fonts.ready);await ref.screenshot({path:path.join(out,'reference-'+id+'.png'),scale:'css'});}await ref.close();
  save();await game.close();game=null;
 }
 if(!process.argv.includes('--diag')){
  const {default:sharp}=await import('../../server/node_modules/sharp/dist/index.mjs');
  for(const run of report.runs)for(const theme of ['day','night'])for(const surface of ['settings','map']){
   const actual=path.join(out,`${run.label}-${theme}-${surface}.png`),reference=path.join(out,`reference-${surface==='map'?'map-'+theme:'settings'}.png`),meta=await sharp(actual).metadata(),refMeta=await sharp(reference).metadata();
   await sharp({create:{width:meta.width+refMeta.width,height:Math.max(meta.height,refMeta.height),channels:4,background:'transparent'}}).composite([{input:actual,left:0,top:0},{input:reference,left:meta.width,top:0}]).png().toFile(path.join(out,`${run.label}-${theme}-${surface}-comparison.png`));
  }
 }
 report.status=report.crossScopeFailures?.length?'NO-GO: '+report.crossScopeFailures.join('; '):'PASS';
 if(report.crossScopeFailures?.length)process.exitCode=1;
}catch(e){report.failure=e.stack;if(game){report.errors=game.errors;report.failedResponses=game.failedResponses;report.state=await game.pg.evaluate(()=>({theme:hp3dTheme.getState(),net:__hp?.net?.status(),platform:document.querySelectorAll('.pc-platform-launch').length})).catch(()=>null);report.settings=(await backend.app.db.query('SELECT value FROM game.settings')).rows;}await game?.pg.screenshot({path:path.join(out,'failure.png')}).catch(()=>{});throw e;}
finally{save();await game?.close();await backend?.app.stop();await new Promise(r=>host.close(r));}
