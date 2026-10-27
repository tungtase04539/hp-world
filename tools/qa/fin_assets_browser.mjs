// Asset acceptance only: QA teleport is used to visit every stream region/door,
// not to certify travel, quest completion, duration or mobile hardware performance.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {openGame} from './launch.mjs';
const out=path.resolve(process.env.FIN_ASSETS_OUT||'C:/Users/Admin/hp-world-work/phaseD/qa/fin-assets');
const fixture=process.argv[2]?JSON.parse(fs.readFileSync(process.argv[2],'utf8')):null;
const rows=[], mode=fixture?'online':'solo',appsOnly=process.env.FIN_ASSETS_APPS_ONLY==='1';
const save=()=>fs.writeFileSync(path.join(out,`browser-${mode}${appsOnly?'-apps':''}.json`),JSON.stringify(rows,null,2));
const portBase=Number(process.env.FIN_ASSETS_PORT_BASE||12380);
const bare=!!fixture&&process.env.FIN_ASSETS_BARE_URL==='1';
assert.ok(Number.isInteger(portBase)&&((portBase>=12380&&portBase<=12396)||(portBase>=12560&&portBase<=12576)||portBase===13300||portBase===13780||portBase===14020||portBase===14410),'owned asset port range');
const cases=(fixture?[['phocang',12380,false],['phocang',12380,true]]:[['phocang',12380,false],['phocang',12380,true],['haiphong3d',12381,false],['haiphong3d',12381,true]]).filter(c=>!process.env.FIN_ASSETS_CASES||process.env.FIN_ASSETS_CASES.split(',').includes(`${c[0]}-${c[2]?'phone':'pc'}`));
for(const [site,originalPort,mobile] of cases){
 const port=portBase+originalPort-12380;
 const label=`${site}-${mode}-${mobile?'phone':'pc'}${appsOnly?'-apps':''}`,row={label,mobile,quality:mobile?'lite':'full',method:'Exact built Pages artifact; QA positions for asset coverage, real keyboard/touch and phone controls. No gameplay/performance certification.',apps:[],rooms:[],districts:[],http:[],pageErrors:[],requestFailures:[],screens:[]};rows.push(row);save();let g,browser;
 const storage={'hp3d.coach.enabled':'false','hp3d.lang':mobile?'en':'vi','hp3d.progress.v1':JSON.stringify({flowers:2,food:true,discovered:['opera']})};
 if(fixture){const auth=fixture.tokens[mobile?1:0];storage['hp3d.mp.v1']=JSON.stringify({[bare?'https://play.phocang.app':fixture.game]:{refreshToken:auth.refreshToken,account:auth.account}});storage['phocang.identity.v1']=JSON.stringify({access_token:auth.fixtureIdentityToken,refresh_token:'fixture-only',token_type:'bearer',expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600,user:{id:auth.account.id,aud:'authenticated',role:'authenticated',is_anonymous:false,app_metadata:{provider:'google',providers:['google']},user_metadata:{}}});}
 const shot=async name=>{const file=`${label}-${name}.png`;await g.pg.screenshot({path:path.join(out,file)});row.screens.push(file);save();};
 try{
  g=await openGame({port,quality:row.quality,mobile,viewport:mobile?{width:390,height:844}:{width:1366,height:768},software:process.env.FIN_ASSETS_SOFTWARE==='1',extra:'&assetsrc=pages'+(bare?'':'&server='+encodeURIComponent(fixture?.game||'off')),initialStorage:storage,blockServiceWorkers:true,beforeNavigate:async pg=>{
   browser=pg.context().browser();
   if(bare)await pg.addInitScript(localGame=>{
    // Preserve the built production defaults; transport only is loopback.
    window.ov9DefaultTargets=[];const fetch0=window.fetch,NativeSocket=window.WebSocket,NativeWorker=window.Worker;
    window.fetch=(input,options)=>fetch0(typeof input==='string'&&input.startsWith('https://play.phocang.app/')?localGame+input.slice('https://play.phocang.app'.length):input,options);
    window.WebSocket=class extends NativeSocket{constructor(url,protocols){super(String(url).startsWith('wss://play.phocang.app/')?localGame.replace('http:','ws:')+String(url).slice('wss://play.phocang.app'.length):url,protocols);}};
    window.Worker=class extends NativeWorker{postMessage(message,transfer){if(message?.t==='connect'&&String(message.url).startsWith('wss://play.phocang.app/')){ov9DefaultTargets.push(message.url);message={...message,url:localGame.replace('http:','ws:')+message.url.slice('wss://play.phocang.app'.length)};}return transfer===undefined?super.postMessage(message):super.postMessage(message,transfer);}};
   },fixture.game);
   pg.context().on('response',r=>{const u=new URL(r.url());if(/^https?:$/.test(u.protocol))row.http.push({path:u.pathname,host:u.host,status:r.status()});});
   pg.context().on('requestfailed',r=>{const u=new URL(r.url());row.requestFailures.push({path:u.pathname,error:r.failure()?.errorText});});
   pg.on('pageerror',e=>{row.pageErrors.push(e.message);(row.errorStacks??=[]).push(e.stack);});
  }});
  assert.ok(g.hpReadyMs,'world boot');row.tier=g.tier;row.gpu=g.gpu;
  const p=g.pg;
  await p.addLocatorHandler(p.locator('#rotateHint:visible'),()=>p.locator('#rotateDismiss').click());
  await p.addLocatorHandler(p.locator('#demoFeedbackDialog[open]'),()=>p.evaluate(()=>document.getElementById('demoFeedbackDialog')?.close()));
  row.version=await p.evaluate(()=>fetch('/version.json').then(r=>r.json()));
  if(fixture){await p.waitForFunction(()=>__hp.net?.status().conn==='live',null,{timeout:60000});row.connected=true;if(bare){assert.equal(new URL(p.url()).searchParams.has('server'),false);const targets=await p.evaluate(()=>ov9DefaultTargets);assert.ok(targets.includes('wss://play.phocang.app/play'));row.bareUrl={online:true,defaultServer:'wss://play.phocang.app',transport:'QA loopback proxy',targets};}}
  // Resident/story extensions are deliberately installed asynchronously after
  // __hp appears. Wait for those public apps before freezing the inventory.
  await p.waitForFunction(async()=>{const apps=(await import('/js/phone/registry.js')).visiblePhoneApps();return ['resident-guide','story-messages'].every(id=>apps.some(a=>a.id===id));},null,{timeout:90000});
  await p.waitForTimeout(2000);
  await p.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();});
  // Network assets must also work with actual touch input, not just keyboard at
  // a narrow viewport. This is Chrome touch emulation, not a physical phone.
  if(mobile){const c=await p.context().newCDPSession(p);await c.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:75,y:735}]});await c.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:75,y:690}]});await p.waitForTimeout(500);await c.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await c.detach();row.realTouchEvents=true;}
  else{await p.keyboard.down('w');await p.waitForTimeout(500);await p.keyboard.up('w');}
  await p.evaluate(async()=>{(await import('/js/phone/registry.js')).openPhone();});
  const apps=await p.evaluate(async()=>(await import('/js/phone/registry.js')).visiblePhoneApps().map(a=>a.id));
  for(const id of apps){
   await p.evaluate(async()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();(await import('/js/phone/registry.js')).openPhone();});
   const tile=p.locator(`[data-coach="app.${id}"]`);if(mobile)await tile.tap();else await tile.click();await p.waitForTimeout(900);
   // Visit available tabs without buying/changing player data.
   const tabs=p.locator('#phoneScreen [role=tab], #phoneScreen .pc-tabs button, #phoneScreen .club-actions button, #phoneScreen [data-focus^="tab-"]');for(let i=0;i<await tabs.count();i++){if(await tabs.nth(i).isVisible()&&await tabs.nth(i).isEnabled()){if(mobile)await tabs.nth(i).tap();else await tabs.nth(i).click();await p.waitForTimeout(500);}}
   if(id==='photo'){
    const open=p.locator('[data-coach="photo.open"]');if(mobile)await open.tap();else await open.click();await p.locator('.d4-photo:not([hidden])').waitFor();await p.waitForTimeout(500);await shot('camera');const back=p.locator('.d4-photo [data-coach="photo.back"]');if(mobile)await back.tap();else await back.click();
   }
   await shot('app-'+id);row.apps.push(id);save();
   const current=await p.evaluate(async()=>(await import('/js/phone/registry.js')).visiblePhoneApps().map(a=>a.id));for(const other of current)if(!apps.includes(other))apps.push(other);
  }
  await p.evaluate(async()=>(await import('/js/phone/registry.js')).closePhone());
  await p.evaluate(async()=>{await __hp.home.enter();});await p.waitForTimeout(800);assert.ok(await p.evaluate(()=>__hp.home.active),'home entered');await shot('home');await p.evaluate(async()=>{await __hp.home.leave();});
  if(fixture){
   // Saved spawn fixture is the mall door, shared by the real authority/client.
   await p.waitForTimeout(1500);
   const mall=await p.evaluate(()=>__hp.interior.places.find(p=>p.kind==='mall'));
   row.mallAttempt=await p.evaluate(async id=>{
    const place=__hp.interior.places.find(p=>p.id===id),before={x:__hp.pState.pos.x,z:__hp.pState.pos.z,interior:__hp.interior.active,home:__hp.home.active};
    await __hp.interior.enter(place);
    return {place:{id:place.id,x:place.x,z:place.z},before,after:{x:__hp.pState.pos.x,z:__hp.pState.pos.z},distance:Math.hypot(before.x-place.x,before.z-place.z),room:__hp.interior.snapshot?.place.id,toast:document.getElementById('toast')?.innerText};
   },mall.id);save();
   assert.equal(await p.evaluate(()=>__hp.interior.snapshot?.place.id),mall.id,'production mall join');row.rooms.push(mall.id);
   const zones=p.locator('.interiorControls button').filter({hasText:/THỜI TRANG|SIÊU THỊ|KHU ẨM THỰC|KHU VUI CHƠI|SÂN KHẤU|ĐIỆN THOẠI/});
   for(let i=0;i<await zones.count();i++){if(mobile)await zones.nth(i).tap();else await zones.nth(i).click();await p.waitForTimeout(400);}
   await shot('mall');await p.evaluate(()=>__hp.interior.leave());
  }
  if(!fixture&&!appsOnly){
   const points=await p.evaluate(async()=>{const {SPAWNS}=await import('/js/shared/spawns.js');const {LM}=await import('/js/mapdata.js');return [...SPAWNS,...Object.entries(LM).filter(([,p])=>Number.isFinite(p.x)&&Number.isFinite(p.z)).map(([id,p])=>({id,...p}))];});
   for(const point of points){await p.evaluate(q=>__hp.teleport(q.x,q.z,q.yaw||0,.3,18),point);await p.waitForTimeout(1800);row.districts.push(point.id);if(row.districts.length<=8)await shot('district-'+point.id);save();}
   const places=await p.evaluate(()=>__hp.interior.places.map(p=>({id:p.id,x:p.x,z:p.z,kind:p.kind})));
   for(const place of places){await p.evaluate(async q=>{__hp.teleport(q.x,q.z);await __hp.interior.enter(__hp.interior.places.find(p=>p.id===q.id));},place);await p.waitForTimeout(500);assert.equal(await p.evaluate(()=>__hp.interior.snapshot?.place.id),place.id,'room '+place.id);row.rooms.push(place.id);if(process.env.FIN_ASSETS_FAIL_FAST==='1')assert.deepEqual(row.pageErrors,[],row.errorStacks?.join('\n'));
    if(place.kind==='mall'){const zones=p.locator('.interiorControls button').filter({hasText:/THỜI TRANG|SIÊU THỊ|KHU ẨM THỰC|KHU VUI CHƠI|SÂN KHẤU|ĐIỆN THOẠI/});for(let i=0;i<await zones.count();i++){if(mobile)await zones.nth(i).tap();else await zones.nth(i).click();await p.waitForTimeout(300);}await shot('mall');}
    if(row.rooms.length===1)await shot('interior');await p.evaluate(()=>__hp.interior.leave());save();
   }
  }
  await p.waitForTimeout(5000);row.httpResourceConsole=g.errors.filter(e=>/^console: Failed to load resource: the server responded with a status of /.test(e));row.consoleErrors=g.errors.filter(e=>!row.httpResourceConsole.includes(e));row.missing=row.http.filter(r=>r.status===404);save();
  row.assets=await p.evaluate(async()=>({n1:__hp.player.n1Status?.(),landmarks:(await import('/js/assets.js')).assetLoadStats(),npc4:__hp.npc4?.check?.()}));
  if(row.assets.n1){assert.equal(row.assets.n1.fallback,false,'N1 source delivery');assert.equal(row.assets.n1.error,null);}
  assert.deepEqual(row.assets.landmarks.filter(a=>a.fails>0),[],'landmark delivery must not rely on failed/retried assets');
  assert.deepEqual(row.pageErrors,[]);assert.deepEqual(row.missing,[]);assert.deepEqual(row.consoleErrors,[]);row.status='PASS';
 }catch(error){row.status='FAIL';row.failure=error.stack;if(g)await shot('failure').catch(()=>{});process.exitCode=1;}
 finally{if(g)await g.close();else await browser?.close();save();console.log(label,row.status,'apps',row.apps.length,'rooms',row.rooms.length,'404',row.http.filter(r=>r.status===404).length);}
 if(row.status==='FAIL')break;
}
