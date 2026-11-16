// ENTRY1 local-only, native GPU harness. All identity/challenge responses are fixtures.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {openGame} from './launch.mjs';
export const E = process.env.ENTRY1_OUT || '/Users/macstudio/hp-world-work/jobs-out/ENTRY1';
const root=path.resolve(fileURLToPath(new URL('../../',import.meta.url)));
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png','.woff2':'font/woff2','.wasm':'application/wasm','.webmanifest':'application/manifest+json','.ogg':'audio/ogg'};
const fixtureId='11111111-2222-4333-8444-555555555555';
export const account={id:fixtureId,displayName:'Minh Cảng',nickname:'Minh Cảng',gender:0,ageBand:'18+',kind:'guest'};
const cloudSession=()=>({access_token:'fixture-cloud-access',refresh_token:'fixture-cloud-refresh',token_type:'bearer',expires_in:3600,expires_at:Math.floor(Date.now()/1000)+3600,user:{id:fixtureId,aud:'authenticated',role:'authenticated',is_anonymous:true,email:'',app_metadata:{provider:'anonymous',providers:['anonymous']},user_metadata:{},identities:[],created_at:'2026-01-01T00:00:00Z'}});
export function savedStorage(origin){return {'hp3d.mp.v1':JSON.stringify({[origin]:{refreshToken:'fixture-game-refresh',account}}),'phocang.identity.v1':JSON.stringify(cloudSession())};}
export async function startServer({serveRoot=root}={}){
 const assetSha=fs.readFileSync(path.join(serveRoot,'js/assets.js'),'utf8').match(/ASSETS_SHA = '([^']+)'/)[1];
 const audioSha=JSON.parse(fs.readFileSync(path.join(serveRoot,'content/audio/manifest.json'),'utf8')).storageSha;
 const missing=[],cache=new Map();
 const server=http.createServer((req,res)=>{
  try{
   const name=decodeURIComponent(new URL(req.url,'http://local').pathname).slice(1)||'index.html';
   if(name.split(/[\\/]/).includes('..')||name.startsWith('server/')){res.writeHead(403).end();return;}
   if(name==='favicon.ico'){res.writeHead(204).end();return;}
   let data;const f=path.join(serveRoot,name);
   if(fs.existsSync(f)&&fs.statSync(f).isFile())data=fs.readFileSync(f);
   else if(/^(assets|assets_lite)\//.test(name)){
    const part=name.match(/\.part(\d+)$/),original=part?name.slice(0,part.index):name;
    const key=(name.includes('/audio/')?audioSha:assetSha)+':'+original;
    if(!cache.has(key))cache.set(key,execFileSync('git',['show',key],{cwd:serveRoot,maxBuffer:256*1024*1024,timeout:60000,stdio:['ignore','pipe','pipe']}));
    data=cache.get(key);if(part)data=data.subarray(+part[1]*24*1024*1024,(+part[1]+1)*24*1024*1024);
   }else throw Error('missing');
   res.writeHead(200,{'Content-Type':mime[path.extname(name)]||'application/octet-stream','Cache-Control':'no-store'}).end(data);
  }catch{missing.push(req.url.split('?')[0]);res.writeHead(404).end();}
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const port=server.address().port;
 return {port,origin:'http://127.0.0.1:'+port,missing,close:async()=>{server.closeAllConnections();await new Promise(r=>server.close(r));},assetBytes:()=>Object.fromEntries([...cache].filter(([k])=>/N1_(Nam|Nu)\.glb$/.test(k)).map(([k,v])=>[k.split(':')[1],v.length]))};
}
export async function fixtures(pg,{mode='new',captchaMs=800,optionsMs=0,buildDelayMs=0}={}){
 const log={requests:[],aborted:[],webSockets:[],bodyBytes:[],refreshBeforeEntered:0,refreshAfterEntered:0};let refreshed=false;
 pg.on('response',async response=>{const pathname=new URL(response.url()).pathname;if(/N1_(?:Nam|Nu|body_male|body_female)\.glb/.test(pathname)){try{log.bodyBytes.push({path:pathname,bytes:(await response.body()).length});}catch{}}});
 pg.on('websocket',ws=>log.webSockets.push(new URL(ws.url()).pathname));
 await pg.context().route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url());const body=req.postDataJSON?.();
  const json=(data,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(data)});
  if(url.hostname==='challenges.cloudflare.com')return route.fulfill({contentType:'text/javascript',body:`window.turnstile={render:(box,o)=>{const e=document.createElement('div');e.style.cssText='min-height:44px;display:grid;place-items:center';e.textContent='✓';box.append(e);setTimeout(()=>o.callback('fixture-captcha'),${captchaMs});return 1;},reset(){},remove(){}};`});
  if(url.hostname==='jenbqabgxlnefxaoxeoc.supabase.co'){
   log.requests.push({path:url.pathname,keys:body?Object.keys(body):[]});
   if(url.pathname.endsWith('/authorize'))return route.fulfill({contentType:'text/html',body:'<title>OAuth fixture</title>'});
   if(url.pathname.endsWith('/user'))return json(cloudSession().user);
   return json(cloudSession());
  }
  if(!['127.0.0.1','localhost','[::1]'].includes(url.hostname)){log.aborted.push(url.origin+url.pathname);return route.abort();}
  if(url.pathname.startsWith('/v1/')){
   const entry={path:url.pathname,keys:body?Object.keys(body).sort():[],declaration:body?Object.fromEntries(['nickname','birthYear','gender','acceptTerms','policyVersion'].filter(k=>Object.hasOwn(body,k)).map(k=>[k,body[k]])):null};log.requests.push(entry);
   if(url.pathname.endsWith('/supabase/options')){
    if(optionsMs)await new Promise(r=>setTimeout(r,optionsMs));
    if(mode==='down')return json({error:'maintenance'},503);
    return json({enabled:true,url:'https://jenbqabgxlnefxaoxeoc.supabase.co',anonKey:'fixture-public-only',siteKey:'fixture-site-key',policyVersion:'entry1-fixture-policy'});
   }
   if(url.pathname.endsWith('/refresh')){
    const entered=await pg.evaluate(()=>!!window.__entry1Stats?.enteredAt).catch(()=>false);log[entered?'refreshAfterEntered':'refreshBeforeEntered']++;
    if(mode==='expired'&&!refreshed){refreshed=true;return json({error:'unauthorized'},401);}
    return json({accessToken:'fixture-game-access',refreshToken:'fixture-game-rotated',account});
   }
   if(url.pathname.endsWith('/supabase/session')){
    if(['nick_taken','age_blocked','registration_closed'].includes(mode))return json({error:mode},mode==='nick_taken'?409:403);
    return json({accessToken:'fixture-game-access',refreshToken:'fixture-game-new',account:{...account,gender:body.gender??0}});
   }
   if(url.pathname==='/v1/join'){await new Promise(r=>setTimeout(r,30000));return json({error:'maintenance'},503).catch(()=>{});}
   if(url.pathname==='/v1/status')return json({onlineApprox:0});
   // Joining is deliberately held. Optional authenticated demo endpoints are
   // unavailable until then; a bogus 200/{} would open its data-settings modal.
   if(url.pathname.startsWith('/v1/demo/'))return json({error:'offline'},503);
   return json({});
  }
  if(buildDelayMs&&url.pathname==='/js/main.js')await new Promise(r=>setTimeout(r,buildDelayMs));
  return route.continue();
 });
 await pg.addInitScript(()=>{
  window.__entry1Stats={origin:performance.timeOrigin,events:[],keys:[],deliveredKeys:[],inputTrace:[],longTasks:[],announcements:[],clicks:0,inputs:0,keydowns:0};
  const s=window.__entry1Stats;
  document.addEventListener('click',e=>{if(e.isTrusted){s.clicks++;if(e.target.closest('#brandPlay'))s.playAt=performance.now();if(e.target.closest('#entryV2Play,#outEntry [type=submit]'))s.submitAt=performance.now();}},true);
  document.addEventListener('keydown',e=>{if(e.isTrusted){s.keydowns++;if(e.target.id==='entryV2Name')s.deliveredKeys.push({key:e.key,pct:window.__hpEntry?.pct,at:performance.now()});}},true);
  document.addEventListener('input',e=>{if(e.isTrusted){s.inputs++;if(e.target.id==='entryV2Name')s.inputTrace.push(e.target.value);}},true);
  document.addEventListener('phocang:entered',e=>{s.enteredAt=performance.now();s.entered=e.detail;});
  for(const event of ['hp3d:boot-progress','hp3d:world-revealing','hp3d:world-started'])window.addEventListener(event,e=>{s.events.push({event,at:performance.now(),pct:e.detail?.pct});if(event==='hp3d:world-revealing'){s.revealingAt=performance.now();setTimeout(()=>{const card=document.querySelector('#entryV2 .entry-card');s.cardOpacityAfter200ms=card?Number(getComputedStyle(card).opacity):0;},180);}if(event==='hp3d:world-started')s.startedAt=performance.now();});
  try{new PerformanceObserver(list=>{for(const e of list.getEntries())if(['keydown','input','keypress','keyup'].includes(e.name))s.keys.push({name:e.name,duration:e.duration,at:e.startTime,pct:window.__hpEntry?.pct});}).observe({type:'event',durationThreshold:16,buffered:true});}catch{}
  try{new PerformanceObserver(list=>{for(const e of list.getEntries())s.longTasks.push({duration:e.duration,at:e.startTime,pct:window.__hpEntry?.pct,step:document.querySelector('#bootTxt')?.textContent});}).observe({type:'longtask',buffered:true});}catch{}
  new MutationObserver(()=>{const card=document.querySelector('#entryV2');if(card&&!s.cardAt)s.cardAt=performance.now();if(document.querySelector('#outEntry')&&!s.legacyFormAt)s.legacyFormAt=performance.now();const live=document.querySelector('#entryV2 [aria-live=polite]');if(live&&s.announcements.at(-1)!==live.textContent)s.announcements.push(live.textContent);}).observe(document,{subtree:true,childList:true,characterData:true});
  const write=Storage.prototype.setItem;s.privacyLeaks=[];
  Storage.prototype.setItem=function(key,value){if(/"birthYear"\s*:/.test(String(value))||(key==='hp3d.entryDraft.v1'&&/"2000"|"year"/.test(String(value))))s.privacyLeaks.push(key);return write.call(this,key,value);};
 });
 return log;
}
export async function launchEntry(server,{mode='new',mobile=false,viewport=mobile?{width:390,height:844}:{width:1280,height:800},quality=mobile?'lite':'full',entry2=true,captchaMs=800,optionsMs=0,buildDelayMs=0,beforeNavigate,theme='day'}={}){
 let log;
 const callback=mode==='callback', recovery=mode.startsWith('crash-');
 const g=await openGame({port:server.port,quality,qa:false,publicEntry:callback||recovery?'entry2-callback':'entry2',start:false,viewport,mobile,blockServiceWorkers:true,deviceScaleFactor:1,
  initialStorage:callback?{'phocang.identity.v1-code-verifier':'fixture-verifier','phocang.identity.v1':JSON.stringify(cloudSession())}:['returning','expired','switch','crash-entered'].includes(mode)?savedStorage(server.origin):null,
  extra:'&server='+encodeURIComponent(server.origin)+'&assetsrc=pages&entry2='+(entry2?'1':'0')+(callback?'&code=fixture-code':''),chromeArgs:['--autoplay-policy=user-gesture-required'],
  beforeNavigate:async pg=>{log=await fixtures(pg,{mode,captchaMs,optionsMs,buildDelayMs});await pg.context().addInitScript(theme=>localStorage.setItem('hp3d.ui3.theme',theme),theme);if(mobile)await pg.context().addInitScript(()=>Object.defineProperty(navigator,'userAgent',{value:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile Safari/604.1'}));if(recovery)await pg.addInitScript(entered=>{sessionStorage.setItem('hp3d.booting.v1',JSON.stringify({at:Date.now(),identity:entered,entry2:true,entered}));sessionStorage.setItem('hp3d.entryDraft.v1',JSON.stringify({name:'An Phượng',gender:'female'}));},mode==='crash-entered');await beforeNavigate?.(pg);}
 });
 return {...g,log};
}
const quantile=(values,p)=>values.length?[...values].sort((a,b)=>a-b)[Math.min(values.length-1,Math.floor(values.length*p))]:0;
export async function sample(g){return g.pg.evaluate(async()=>{const device=await import('./js/device.js');return {tier:window.__hp?.tier??device.TIER,gpu:window.__hp?.gpu??device.GPU_NAME,entry:window.__hpEntry,audio:window.__hpAudioCtx?.state,stats:window.__entry1Stats,gender:window.__hp?.pState?.gender};});}
export async function playAndMove(g){
 await g.pg.waitForFunction(()=>document.querySelector('#hud')&&!document.querySelector('#hud').classList.contains('hidden')&&!document.querySelector('#entryV2'),null,{timeout:180000});
 await g.pg.evaluate(()=>{window.__entry1Stats.controlAt=performance.now();window.__entry1Stats.keysAtControl=window.__entry1Stats.keydowns;});
 const before=await g.pg.evaluate(()=>({x:__hp.pState.pos.x,z:__hp.pState.pos.z}));
 await g.pg.keyboard.down('w');await g.pg.waitForTimeout(2000);await g.pg.keyboard.up('w');
 const after=await g.pg.evaluate(()=>({x:__hp.pState.pos.x,z:__hp.pState.pos.z}));assert.ok(Math.hypot(before.x-after.x,before.z-after.z)>.1,'W moves player');return {before,after};
}
export async function run(){
 fs.mkdirSync(E,{recursive:true});const server=await startServer(),results=[],aborted=[];
 try{
  for(const scenario of [{mode:'new'},{mode:'new',mobile:true},{mode:'returning'},{mode:'returning',mobile:true},{mode:'expired'},{mode:'down'}]){
   let g;const label=scenario.mode+(scenario.mobile?'-phone':'-pc');
   try{
    g=await launchEntry(server,scenario);await g.pg.locator('#entryV2').waitFor({timeout:30000});
    const opened=await g.pg.evaluate(()=>({at:performance.now(),focus:document.activeElement.id,audio:window.__hpAudioCtx?.state}));
    assert.equal(opened.audio,'running');
    if(scenario.mode==='new'){
     if(!scenario.mobile){await g.pg.waitForFunction(()=>window.__hpEntry?.state==='building+form'&&!window.__hpEntry.phase);assert.ok(await g.pg.locator('.entry-home').evaluate(n=>{const r=n.getBoundingClientRect();return n.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));}),'R19 progress strip cannot cover Back to home');}
     await g.pg.locator('#entryV2Name').fill('An Cảng');
     await g.pg.waitForFunction(()=>window.__hpEntry?.pct>=10,null,{timeout:30000});
     await g.pg.locator('#entryV2Name').focus();
     for(let i=0;i<30;i++){await g.pg.keyboard.press('a',{delay:5});await g.pg.keyboard.press('Backspace',{delay:5});}
     assert.equal(await g.pg.locator('#entryV2Name').inputValue(),'An Cảng');
     const delivered=await g.pg.evaluate(()=>__entry1Stats.deliveredKeys.filter(k=>['a','Backspace'].includes(k.key)&&k.pct>=10&&k.pct<=90));assert.equal(delivered.length,60,'all 60 keys arrive during 10–90%');
     const trace=await g.pg.evaluate(()=>__entry1Stats.inputTrace.slice(-60));assert.equal(trace.length,60);for(let i=0;i<60;i++)assert.equal(trace[i],i%2?'An Cảng':'An Cảnga');
     await g.pg.locator('#entryV2Year').fill('2000');
     for(let i=0;i<30;i++){await g.pg.keyboard.press('Tab');assert.equal(await g.pg.evaluate(()=>!!document.activeElement.closest('#entryV2')),true);}
     await g.pg.keyboard.press('Escape');assert.equal(await g.pg.locator('#entryV2').count(),1);
     const pct=await g.pg.evaluate(()=>window.__hpEntry.pct);assert.ok(pct<100);await g.pg.locator('#entryV2Play').click();
     await g.pg.waitForFunction(()=>window.__hpEntry?.phase==='waiting-build'||window.__hpEntry?.state==='entering',null,{timeout:30000});
     const exchange=g.log.requests.find(r=>r.path.endsWith('/supabase/session'));
     assert.equal(exchange.declaration.acceptTerms,true);assert.equal(exchange.declaration.birthYear,2000);
     const move=await playAndMove(g),data=await sample(g);assert.equal(data.audio,'running');assert.equal(data.gender,'male');assert.ok(data.stats.cardAt-data.stats.playAt<=500);assert.ok(data.stats.announcements.length<=5);assert.equal(data.stats.cardOpacityAfter200ms,0);
     const keys=data.stats.keys.filter(k=>k.pct>=10&&k.pct<=90).map(k=>k.duration);
     results.push({label,opened,pctAtPlay:pct,...data,move,latency:{samples:keys.length,p50:quantile(keys,.5),p95:quantile(keys,.95),max:Math.max(0,...keys)},requests:g.log.requests,bodyBytes:g.log.bodyBytes});
    }else{
     if(scenario.mode==='down'){await g.pg.waitForFunction(()=>window.__hpEntry?.state==='solo-fallback',null,{timeout:18000});await g.pg.locator('#entryV2Year').fill('2000');await g.pg.locator('#entryV2Play').click();}
     await playAndMove(g);const data=await sample(g);results.push({label,...data,requests:g.log.requests,refreshBeforeEntered:g.log.refreshBeforeEntered,refreshAfterEntered:g.log.refreshAfterEntered});
     if(scenario.mode!=='down'){assert.equal(g.log.refreshBeforeEntered,1);assert.ok(g.log.refreshAfterEntered<=1);}
     assert.equal(g.log.requests.filter(r=>r.path==='/v1/auth/guest').length,0);
     if(scenario.mode==='down')assert.equal(g.log.webSockets.length,0);
    }
    assert.ok(!g.errors.some(x=>x.startsWith('pageerror:')),g.errors.join('\n'));
    aborted.push(...g.log.aborted);
   }catch(e){results.push({label,error:String(e.stack||e),errors:g?.errors,sample:g?await sample(g).catch(()=>null):null,requests:g?.log?.requests});process.exitCode=1;}
   finally{if(g)await g.close();fs.writeFileSync(path.join(E,'browser.json'),JSON.stringify({results,assetBytes:server.assetBytes(),missing:server.missing},null,2));}
  }
 }finally{await server.close();fs.writeFileSync(path.join(E,'net_requests.json'),JSON.stringify({abortedNonLoopback:aborted,profiles:results.map(r=>({label:r.label,tier:r.tier,gpu:r.gpu}))},null,2));}
 console.log(JSON.stringify(results.map(r=>({label:r.label,error:r.error,tier:r.tier,gpu:r.gpu,latency:r.latency}))));
}
export async function runMore(){
 const server=await startServer(),results=[],clicks=[];
 const phoneGate=process.argv.includes('--phone-gate');
 const scenario=async(label,options,check)=>{let g;try{g=await launchEntry(server,options);const extra=await check(g);const data=await sample(g);assert.deepEqual(data.stats.privacyLeaks,[]);assert.deepEqual(g.log.aborted,[]);results.push({label,...extra,...data,requests:g.log.requests,bodyBytes:g.log.bodyBytes,errors:g.errors});}catch(e){results.push({label,error:String(e.stack||e),errors:g?.errors,sample:g?await sample(g).catch(()=>null):null,requests:g?.log.requests});process.exitCode=1;}finally{await g?.close();fs.writeFileSync(path.join(E,phoneGate?'browser_phone_final.json':'browser_more.json'),JSON.stringify(results,null,2));}};
 try{
  await scenario('phone-keyboard-captcha-inert-trusted',{mobile:true,viewport:{width:390,height:500},captchaMs:6000},async g=>{
   await g.pg.locator('#entryV2Name').fill('An Cảng');await g.pg.locator('#entryV2Year').fill('2000');
   await g.pg.evaluate(()=>{document.getElementById('entryV2Play').click();const node=document.createElement('div');node.id='entry1LateChild';node.append(document.createElement('button'));document.body.append(node);});
   await g.pg.waitForTimeout(100);assert.equal(g.log.requests.some(r=>r.path.endsWith('/supabase/session')),false);assert.equal(await g.pg.locator('#entry1LateChild').evaluate(n=>n.inert),true);
   await g.pg.locator('.entry-toggle button').first().press('Enter');await g.pg.waitForTimeout(20);
   await g.pg.evaluate(()=>document.querySelector('#entryV2 form').requestSubmit());await g.pg.waitForTimeout(100);
   assert.equal(await g.pg.evaluate(()=>window.__hpEntry.state),'building+form','Enter on a gender toggle cannot authorize an automatic consent submission');
   assert.equal(await g.pg.locator('#mpPanel').evaluate(n=>getComputedStyle(n).display),'none');
   await g.pg.locator('#entryV2Play').click();await g.pg.waitForFunction(()=>window.__hpEntry?.phase==='verifying',null,{timeout:5000});
   const geometry=await g.pg.evaluate(()=>{const view=visualViewport.height;return ['.entry-captcha','#entryV2Play'].map(selector=>{const n=document.querySelector(selector),r=n.getBoundingClientRect();return {selector,top:r.top,bottom:r.bottom,view,topmost:!!document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('#entryV2')};});});
   for(const r of geometry){assert.ok(r.top>=0&&r.bottom<=r.view);assert.ok(r.topmost);}
   const move=await playAndMove(g);
   const hudTopmost=await g.pg.evaluate(()=>{const buttons=[...document.querySelectorAll('#hud button')].filter(n=>n.getBoundingClientRect().width&&n.getBoundingClientRect().height);const r=buttons[0].getBoundingClientRect();return !!document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('#hud');});assert.ok(hudTopmost);assert.equal(await g.pg.locator('#rotateHint').evaluate(n=>getComputedStyle(n).display),'none');return {geometry,hudTopmost,move};
  });
  if(phoneGate){console.log('ENTRY1_PHONE_GATE '+JSON.stringify(results.map(r=>({label:r.label,error:r.error,tier:r.tier,gpu:r.gpu}))));return;}
  await scenario('callback-no-auto-build',{mode:'callback'},async g=>{
   await g.pg.getByRole('button',{name:'Vào phố',exact:true}).filter({visible:true}).last().waitFor({timeout:15000});
   await g.pg.waitForFunction(()=>document.querySelector('#entryV2')?.dataset.state==='returning',null,{timeout:15000});assert.equal(await g.pg.evaluate(()=>!!window.__hp),false);
   await g.pg.locator('#entryV2Play').click();const move=await playAndMove(g);
   for(const r of g.log.requests.filter(r=>r.path.endsWith('/supabase/session')))assert.deepEqual(r.declaration,{});return {move};
  });
  await scenario('R3-OAuth-iPhone-navigation',{mobile:true},async g=>{
   await g.pg.getByRole('button',{name:'Đã có nhân vật? Đăng nhập bằng Google',exact:true}).click();
   await g.pg.getByRole('button',{name:'Tiếp tục với Google',exact:true}).click();await g.pg.waitForURL('**/auth/v1/authorize**',{timeout:10000});
   await g.pg.goto(server.origin+'/index.html?entry2=1&quality=lite&server='+encodeURIComponent(server.origin));await g.pg.waitForTimeout(200);
   const recovery=await g.pg.evaluate(()=>({notice:!!document.getElementById('bootRecoveryNotice'),quality:localStorage.getItem('hp3d.quality')}));assert.equal(recovery.notice,false);assert.notEqual(recovery.quality,'lite');assert.equal(g.log.requests.some(r=>r.path.startsWith('/v1/auth/google/')),false);return {recovery};
  });
  for(const beforeMain of [true,false])await scenario('R7-female-'+(beforeMain?'before-main':'after-main'),{quality:'lite',buildDelayMs:beforeMain?1200:0},async g=>{
   if(!beforeMain)await g.pg.waitForFunction(()=>!!window.__hp,null,{timeout:30000});
   await g.pg.getByRole('button',{name:'Nữ',exact:true}).click();await g.pg.waitForTimeout(1000);
   await g.pg.locator('#entryV2Name').fill('An Cảng');await g.pg.locator('#entryV2Year').fill('2000');await g.pg.locator('#entryV2Play').click();const move=await playAndMove(g);assert.equal(await g.pg.evaluate(()=>__hp.pState.gender),'female');return {move,n1:await g.pg.evaluate(()=>__hp.player.n1Status?.())};
  });
  await scenario('R19-reduced-motion',{beforeNavigate:pg=>pg.emulateMedia({reducedMotion:'reduce'})},async g=>{
   await g.pg.locator('#entryV2Name').fill('An Cảng');await g.pg.locator('#entryV2Year').fill('2000');const duration=await g.pg.locator('.entry-card').evaluate(n=>getComputedStyle(n).transitionDuration);assert.match(duration,/^0s/);await g.pg.locator('#entryV2Play').click();return {duration,move:await playAndMove(g)};
  });
  for(const mobile of [false,true])for(const entry2 of [false,true])await scenario((entry2?'new':'legacy')+(mobile?'-phone':'-pc')+'-comparison',{mobile,entry2},async g=>{
   const form=entry2?g.pg.locator('#entryV2'):g.pg.locator('#outEntry');await form.waitFor({timeout:15000});
   const name=entry2?g.pg.locator('#entryV2Name'):form.locator('[name=nickname]');const year=entry2?g.pg.locator('#entryV2Year'):form.locator('[name=year]');
   await name.pressSequentially('An Cảng',{delay:100});await g.pg.waitForTimeout(1800);await year.fill('2000');if(!entry2)await form.locator('[name=terms]').check();
   if(!mobile)await g.pg.screenshot({path:path.join(E,'owner',entry2?'L_new.jpg':'L_legacy.jpg'),type:'jpeg',quality:90});
   const pctAtPlay=entry2?await g.pg.evaluate(()=>window.__hpEntry.pct):0;await form.locator('[type=submit]').click();
   if(mobile&&!entry2){await g.pg.locator('#rotateDismiss').waitFor({state:'visible',timeout:30000});await g.pg.locator('#rotateDismiss').click();}
   const move=await playAndMove(g),data=await sample(g),s=data.stats;
   clicks.push({flow:entry2?'ENTRY_V2':'legacy',device:mobile?'phone':'PC',clicks:s.clicks,inputEvents:s.inputs,inputFields:2,keys:s.keysAtControl,pctAtPlay,cardMs:(s.cardAt||s.legacyFormAt)-s.playAt,playToControlMs:s.controlAt-s.submitAt,totalMs:s.controlAt-s.playAt,tier:data.tier,gpu:data.gpu,typingDelayMs:1800});return {move};
  });
  let webkit;try{const {PW_URL}=await import('./pw.mjs');const pw=await import(PW_URL);webkit=fs.existsSync(pw.webkit.executablePath())?'installed; separate run required':'not run: Playwright WebKit is not installed';}catch(e){webkit='not run: '+e.message;}
  fs.writeFileSync(path.join(E,'entry_clicks.json'),JSON.stringify({records:clicks,webkit},null,2));
 }finally{await server.close();}
 console.log('ENTRY1_BROWSER_MORE '+JSON.stringify(results.map(r=>({label:r.label,error:r.error,tier:r.tier,gpu:r.gpu}))));
}
export async function runEdges(){
 const server=await startServer(),results=[];
 try{
  for(const mode of (process.argv.includes('--two-tabs')?[]:['callback','crash-form','crash-entered'])){let g;try{
   g=await launchEntry(server,{mode,quality:'lite',beforeNavigate:mode==='callback'?pg=>pg.addInitScript(()=>sessionStorage.setItem('hp3d.booting.v1',JSON.stringify({at:Date.now(),entry2:true,entered:true,identity:true}))):undefined});
   await g.pg.locator('#entryV2').waitFor({timeout:15000});
   if(mode==='callback'){
    await g.pg.waitForFunction(()=>document.querySelector('#entryV2Play')?.textContent==='Vào phố',null,{timeout:15000});assert.equal(await g.pg.evaluate(()=>!!window.__hp),false);assert.equal(await g.pg.locator('#bootRecoveryNotice').count(),0);await g.pg.locator('#entryV2Play').click();
   }else if(mode==='crash-form'){
    assert.equal(await g.pg.locator('#entryV2Name').inputValue(),'An Phượng');assert.equal(await g.pg.locator('#entryV2Year').inputValue(),'');await g.pg.locator('#entryV2Year').fill('2000');await g.pg.locator('#entryV2Play').click();
   }
   const move=await playAndMove(g),data=await sample(g);assert.equal(data.stats.events.filter(e=>e.event==='hp3d:world-started').length,1);assert.equal(g.log.requests.some(r=>r.path==='/v1/auth/guest'),false);
   const builds=await g.pg.evaluate(()=>performance.getEntriesByType('resource').filter(e=>new URL(e.name).pathname==='/js/bootguard.js').length);assert.equal(builds,1);
   results.push({mode,...data,move,builds,requests:g.log.requests});
  }catch(e){results.push({mode,error:String(e.stack||e),errors:g?.errors,sample:g?await sample(g).catch(()=>null):null});process.exitCode=1;}finally{await g?.close();}}
  let g,p2,secondLog;try{
   g=await launchEntry(server,{quality:'lite',beforeNavigate:pg=>pg.context().addInitScript(()=>{
    window.__entry1Locks=[];const request=navigator.locks.request.bind(navigator.locks);
    navigator.locks.request=function(name,options,callback){
     const fn=typeof options==='function'?options:callback;
     const wrap=async lock=>{window.__entry1Locks.push({name,event:'acquired',at:performance.now(),accountPresent:!!localStorage.getItem('hp3d.mp.v1')});try{return await fn(lock);}finally{window.__entry1Locks.push({name,event:'released',at:performance.now(),accountPresent:!!localStorage.getItem('hp3d.mp.v1')});}};
     return typeof options==='function'?request(name,wrap):request(name,options,wrap);
    };
   })});p2=await g.ctx.newPage();secondLog=await fixtures(p2);
   await p2.goto(server.origin+'/index.html?entry2=1&quality=lite&server='+encodeURIComponent(server.origin));await p2.locator('#brandPlay').click();
   for(const pg of [g.pg,p2]){await pg.locator('#entryV2Name').fill('An Cảng');await pg.locator('#entryV2Year').fill('2000');}
   await Promise.all([g.pg.locator('#entryV2Play').click(),p2.locator('#entryV2Play').click()]);
   for(const pg of [g.pg,p2])await pg.waitForFunction(()=>['waiting-build'].includes(window.__hpEntry?.phase)||['entering','playing','returning'].includes(window.__hpEntry?.state),null,{timeout:30000});
   const requests=[...g.log.requests,...secondLog.requests],signup=requests.filter(r=>r.path==='/auth/v1/signup').length,declared=requests.filter(r=>r.path.endsWith('/supabase/session')&&r.declaration?.acceptTerms).length;
   assert.equal(signup,1);assert.equal(declared,1);results.push({mode:'two-tabs',signup,declared,first:await sample(g),second:await sample({pg:p2})});
  }catch(e){results.push({mode:'two-tabs',error:String(e.stack||e),errors:g?.errors,requests:[...(g?.log.requests||[]),...(secondLog?.requests||[])],first:g?await sample(g).catch(()=>null):null,second:p2?await sample({pg:p2}).catch(()=>null):null,locks:g?await g.pg.evaluate(()=>__entry1Locks).catch(()=>null):null,locks2:p2?await p2.evaluate(()=>__entry1Locks).catch(()=>null):null});process.exitCode=1;}finally{await p2?.close();await g?.close();}
 }finally{await server.close();fs.writeFileSync(path.join(E,'browser_edges.json'),JSON.stringify(results,null,2));}
 console.log('ENTRY1_BROWSER_EDGES '+JSON.stringify(results.map(r=>({mode:r.mode,error:r.error,tier:r.tier,gpu:r.gpu,signup:r.signup,declared:r.declared}))));
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))await (process.argv.includes('--edges')?runEdges():process.argv.includes('--extended')?runMore():run());
