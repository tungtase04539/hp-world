import fs from 'node:fs';
import assert from 'node:assert/strict';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {PW_URL} from './pw.mjs';
import {acquireGpu,gpuChromeArgs} from './gpulock.mjs';
import {resumeSceneAction} from './tour_resume.mjs';
const fixture=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
const tourOnly=process.env.ONLINE_VERIFY_ONLY_TOUR==='1';
const out=path.resolve(process.env.ONLINE_VERIFY_OUT||'phaseD/qa/online-verify'),games=[],results=[];
const save=()=>fs.writeFileSync(path.join(out,'browser.json'),JSON.stringify(results,null,2));
const release=await acquireGpu('online-verify four clients');let browser;
try{
 const {chromium}=await import(PW_URL);
 browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--enable-unsafe-swiftshader=false','--disable-background-timer-throttling','--disable-renderer-backgrounding',...gpuChromeArgs()]});
 for(let i=0;i<(tourOnly?1:4);i++){
  const mobile=tourOnly?process.env.ONLINE_VERIFY_TOUR_DEVICE!=='pc':i>=2,auth=fixture.tokens[i];
  const bare=process.env.ONLINE_VERIFY_BARE_URL==='1'&&i===0;
  const ctx=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1366,height:768},hasTouch:mobile,isMobile:mobile,serviceWorkers:'block'});
  await ctx.addInitScript(auth=>{
   const ids=new Map(),tag=t=>{if(!ids.has(t))ids.set(t,ids.size+1);return ids.get(t);};window.ovTokens=[];
   const set=Storage.prototype.setItem;
   Storage.prototype.setItem=function(k,v){if(k==='hp3d.mp.v1')try{window.ovTokens.push({event:'store',token:tag(JSON.parse(v)[auth.fixtureServer]?.refreshToken)});}catch{}return set.call(this,k,v);};
   const fetch0=window.fetch;window.fetch=async(...args)=>{if(String(args[0]).endsWith('/v1/auth/refresh')){const b=JSON.parse(args[1].body);window.ovTokens.push({event:'refresh-send',token:tag(b.refreshToken)});const r=await fetch0(...args);const j=await r.clone().json();window.ovTokens.push({event:'refresh-response',status:r.status,token:j.refreshToken?tag(j.refreshToken):null});return r;}return fetch0(...args);};
   if(!localStorage.getItem('hp3d.mp.v1'))localStorage.setItem('hp3d.mp.v1',JSON.stringify({[auth.fixtureServer]:{refreshToken:auth.refreshToken,account:auth.account}}));
   localStorage.setItem('phocang.identity.v1',JSON.stringify({access_token:auth.fixtureIdentityToken,refresh_token:'fixture-only',token_type:'bearer',expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600,user:{id:auth.account.id,aud:'authenticated',role:'authenticated',is_anonymous:!auth.googleLinked,app_metadata:{provider:auth.googleLinked?'google':'anonymous',providers:auth.googleLinked?['google']:['anonymous']},user_metadata:{}}}));
  },{...auth,fixtureServer:bare?'https://play.phocang.app':fixture.game});
  if(bare)await ctx.addInitScript(localGame=>{
   // QA-only loopback transport proxy. Keep site defaults and server selection
   // untouched; no request may reach the public game infrastructure.
   const fetch0=window.fetch;
   window.fetch=(input,options)=>fetch0(typeof input==='string'&&input.startsWith('https://play.phocang.app/')?localGame+input.slice('https://play.phocang.app'.length):input,options);
   const NativeSocket=window.WebSocket;
   window.WebSocket=class extends NativeSocket {constructor(url,protocols){super(String(url).startsWith('wss://play.phocang.app/')?localGame.replace('http:','ws:')+String(url).slice('wss://play.phocang.app'.length):url,protocols);}};
   const NativeWorker=window.Worker;window.ov5DefaultTargets=[];
   window.Worker=class extends NativeWorker {postMessage(message,transfer){
    if(message?.t==='connect'&&String(message.url).startsWith('wss://play.phocang.app/')){
     ov5DefaultTargets.push(message.url);message={...message,url:localGame.replace('http:','ws:')+message.url.slice('wss://play.phocang.app'.length)};
    }
    return transfer===undefined?super.postMessage(message):super.postMessage(message,transfer);
   }};
  },fixture.game);
  const p=await ctx.newPage(),row={client:i+1,mobile,tourOnly,errors:[],console:[],failedRequests:[]};games.push({ctx,pg:p});results.push(row);save();
  p.on('pageerror',e=>row.errors.push(e.message));
  p.on('console',m=>{if(['error','warning'].includes(m.type()))row.console.push({type:m.type(),text:m.text()});});
  p.on('requestfailed',r=>row.failedRequests.push({url:r.url(),error:r.failure()?.errorText}));
  if(process.env.ONLINE_VERIFY_LOST_REFRESH==='1'&&i===(tourOnly?0:2)){
   let dropped=false;
   await p.route('**/v1/auth/refresh',async route=>{
    if(dropped)return route.continue();
    dropped=true;const response=await route.fetch();assert.equal(response.status(),200,'fault injection must rotate a real token first');
    row.rotatedResponseDropped=true;await route.abort('failed');
   });
  }
  row.http=[];p.on('response',r=>{if(r.url().includes('/v1/'))row.http.push({path:new URL(r.url()).pathname,status:r.status()});});
  await p.goto(`http://127.0.0.1:${process.env.ONLINE_VERIFY_PORT_BASE||10920}/?quality=lite&qa=1&assetsrc=pages`+(bare?'':'&server='+encodeURIComponent(fixture.game)));
  await p.bringToFront();
  await p.waitForFunction(()=>!!window.__hp,null,{timeout:240000});
  await p.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();document.querySelector('#appearanceChoice [data-gender=male]')?.click();document.getElementById('startBtn')?.click();});
  await p.waitForFunction(()=>__hp.net?.status().conn==='live',null,{timeout:45000});row.connected=true;
  if(bare){assert.equal(new URL(p.url()).searchParams.has('server'),false);const targets=await p.evaluate(()=>ov5DefaultTargets);assert.ok(targets.includes('wss://play.phocang.app/play'));row.bareUrl={online:true,transport:'QA loopback proxy',defaultServer:'wss://play.phocang.app',targets};}
  row.tokens=await p.evaluate(()=>window.ovTokens);
  Object.assign(row,await p.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu})));
  await p.screenshot({path:path.join(out,`client-${i+1}.png`)});save();
 }
 for(let i=0;i<games.length;i++){
  const p=games[i].pg;await p.waitForTimeout(2000);results[i].status=await p.evaluate(()=>__hp.net.status());
  results[i].peers=await p.evaluate(()=>__hp.net.players());if(!tourOnly)assert.ok(results[i].peers.length>=3);
  await p.screenshot({path:path.join(out,`together-${i+1}.png`)});
 }
 const journey=tourOnly?[]:await (await import('./online_verify_checks.mjs')).onlineChecks(games.map(g=>g.pg),fixture);
 const p=games[0].pg;
 if(process.env.OV9A_ACCEPTANCE!=='1'){
 await p.evaluate(()=>__hp.net.drop());await p.waitForTimeout(1500);
 await p.waitForFunction(()=>__hp.net.status().conn==='live',{timeout:45000});results[0].reconnected=true;
 await p.reload();await p.waitForFunction(()=>!!window.__hp,null,{timeout:240000});await p.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();document.getElementById('startBtn')?.click();});await p.waitForFunction(()=>__hp.net?.status().conn==='live',null,{timeout:45000});results[0].reloadOnline=true;
 }else{results[0].coldEntryWithoutPreTourReload=true;save();}
 for(const row of results)assert.deepEqual(row.errors,[]);
 if(process.env.ONLINE_VERIFY_TOUR==='1'){
  const tourIndex=tourOnly?0:Number(process.env.ONLINE_VERIFY_TOUR_CLIENT||0),p=games[tourIndex].pg,row=results[tourIndex];
  // The movement planner is a read-only QA helper, never a release asset.
  await p.route('**/tools/qa/tour_navigation.mjs',route=>route.fulfill({contentType:'text/javascript',body:fs.readFileSync(new URL('./tour_navigation.mjs',import.meta.url),'utf8')}));
  process.env.TOUR_QA_OUT=out.replaceAll('\\','/');
  let restarted=false;
  const tour=await (await import('./tour_content_real.mjs')).runRealTour({pg:p,mobile:row.mobile,publicEntry:false,tier:row.tier,gpu:row.gpu,errors:row.errors,onChapter:async(id,controls)=>{
   await p.screenshot({path:path.join(out,`tour-${id}.png`)});
   if(process.env.OV9A_ACCEPTANCE==='1'&&id==='story.2.1'){
    row.newcomer=await (await import('./ov9a_journey.mjs')).verifyNewcomer(p,out,controls);save();
   }
   if(id!=='story.3.1'||restarted)return false;
   if(process.env.OV9A_ACCEPTANCE==='1'){
    row.midTourBefore=await (await import('./ov9a_journey.mjs')).observeNotebook(p);save();
    await p.evaluate(()=>__hp.net.drop());await p.waitForTimeout(1500);
    await p.waitForFunction(()=>__hp.net.status().conn==='live',null,{timeout:45000});row.reconnected=true;save();
   }
   const r=spawnSync('docker',['compose','-p',process.env.ONLINE_VERIFY_PROJECT||'hp-online-verify','-f',fixture.compose,'restart','game'],{encoding:'utf8',windowsHide:true,timeout:120000});
   assert.equal(r.status,0,'mid-tour restart failed');
   await p.waitForFunction(()=>__hp.net?.status().conn==='live',null,{timeout:60000});
   await p.reload();await p.waitForFunction(()=>!!window.__hp,null,{timeout:240000});
   await p.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();document.getElementById('startBtn')?.click();});
   await p.waitForFunction(()=>__hp.net?.status().conn==='live',null,{timeout:45000});
   if(process.env.OV9A_ACCEPTANCE==='1'){row.reloadOnline=true;save();}
   // The story controller is mounted lazily after reload. Open it through the
   // player-facing HUD before inspecting its dataset; connecting alone does
   // not guarantee that a previously available scene has been rendered.
   // runRealTour's locator handlers dismiss feedback/rotation overlays during
   // this action. Clicking their dismiss buttons again races those handlers.
   await p.locator('.hud-objective-open').click({timeout:30000});
   await p.waitForFunction(()=>!!document.querySelector('#story3-panel')?.dataset.questId,null,{timeout:30000});
   const restored=await p.locator('#story3-panel').evaluate(el=>({...el.dataset}));
   const resume=resumeSceneAction(restored,id);
   if(resume){
    const next=p.locator(`[data-story-action="${resume}"]`);
    if(row.mobile)await next.tap();else await next.click();
   }
   await p.waitForFunction(id=>document.querySelector('#story3-panel')?.dataset.questId===id,id,{timeout:30000});
   row.midTourRestart={questId:id,reloaded:true,restoredQuest:restored.questId,resumeAction:resume};restarted=true;save();
   if(process.env.OV9A_ACCEPTANCE==='1'){
    const {observeNotebook}=await import('./ov9a_journey.mjs');
    row.midTourAfter=await observeNotebook(p);
    assert.deepEqual(row.midTourAfter,row.midTourBefore,'reload/restart must retain every saved main-story step and exact stamps');
    await p.evaluate(async()=>(await import('./js/phone/registry.js')).openPhone('tour-stamps'));
    await p.waitForFunction(n=>document.querySelectorAll('.tour-stamp.collected').length===n,row.midTourBefore.stamps.length,{timeout:30000});
    row.midTourRenderedStamps=await p.locator('.tour-stamp.collected').evaluateAll(els=>els.map(el=>el.dataset.stamp).sort());
    assert.deepEqual(row.midTourRenderedStamps,row.midTourBefore.stamps);
    await p.screenshot({path:path.join(out,'mid-tour-stamps-reloaded.png')});
    await p.locator('#phoneClose').click();await p.locator('.hud-objective-open').click();
    await p.waitForTimeout(1800);
    await p.waitForFunction(()=>document.querySelector('#story3-panel')?.dataset.questId==='story.3.1',null,{timeout:30000});
    row.midTourNotebookAndStampsPreserved=true;save();
   }
   await p.screenshot({path:path.join(out,'mid-tour-restart.png')});return true;
  }});
  await (await import('./tour_progress_snapshot.mjs')).captureTourProgress({port:Number(process.env.ONLINE_VERIFY_PORT_BASE||10920)+2,account:fixture.tokens[tourIndex].account.id,out,tour});
  if(process.env.TOUR_CAPTURE_ACTIVITIES==='1'){
   await p.reload();await p.waitForFunction(()=>!!window.__hp,null,{timeout:240000});
   await p.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();document.getElementById('startBtn')?.click();});
   await p.waitForFunction(()=>__hp.net?.status().conn==='live',null,{timeout:45000});
   await p.locator('.hud-objective-open').click();
   // After the main story is complete, the notebook normally selects the next
   // available side quest. Read the completed scene through its real selector.
   row.postTourSelection=[];
   for(let attempt=0;attempt<5;attempt++){
    // The phone mounts the existing panel immediately, while openStory also
    // refreshes its authoritative catalog asynchronously. Retry the read-only
    // selection if that pending mount replaces it. Never write quest state.
    await p.waitForTimeout(1500);
    await p.locator('.u3-story-picker').evaluate(e=>e.open=true);await p.locator('#story3-panel [data-story-select="quest"][data-quest-id="story.6.3"]').click();
    await p.waitForTimeout(1000);
    const state=await p.locator('#story3-panel').evaluate(el=>({...el.dataset,selected:el.querySelector('[data-story-select][aria-pressed="true"]')?.dataset.questId}));
    row.postTourSelection.push(state);save();
    if(state.questId==='story.6.3'&&state.status==='claimed')break;
   }
   await p.waitForFunction(()=>{const e=document.querySelector('#story3-panel');return e?.dataset.questId==='story.6.3'&&e?.dataset.status==='claimed';},null,{timeout:10000});
   row.postTourReload={questId:'story.6.3',status:'claimed'};save();
   await p.screenshot({path:path.join(out,'post-tour-reload.png')});
   await p.evaluate(async()=>(await import('./js/phone/registry.js')).openPhone('tour-stamps'));
   await p.waitForFunction(()=>document.querySelectorAll('.tour-stamp.collected').length===7,null,{timeout:30000});
   await p.screenshot({path:path.join(out,'seven-stamps-reloaded.png')});
  }
 }
 if(process.env.ONLINE_VERIFY_OPTIONAL_REAL==='1')await (await import('./ov9a2_optional.mjs')).verifyRealOptional({p:games[0].pg,out,fixture});
 assert.ok(journey.every(row=>row.pass),'One or more journey checks failed; see journey-checks.json');
}catch(e){results.push({failure:e.stack});for(const [i,g] of games.entries()){results[i].lastState=await g.pg.evaluate(()=>({net:window.__hp?.net?.status(),tokens:window.ovTokens,text:document.body.innerText.slice(-5000)})).catch(()=>null);}for(const [i,g] of games.entries())await g.pg.screenshot({path:path.join(out,`failure-${i+1}.png`)}).catch(()=>{});throw e;}
finally{save();await browser?.close();release();}
