import fs from 'node:fs';
import assert from 'node:assert/strict';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {PW_URL} from './pw.mjs';
import {acquireGpu,gpuChromeArgs} from './gpulock.mjs';
import {resumeSceneAction} from './tour_resume.mjs';
const fixture=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
const tourOnly=true;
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
  await p.goto(`http://127.0.0.1:${process.env.ONLINE_VERIFY_PORT_BASE||14080}/?quality=lite&qa=1&assetsrc=pages`+(bare?'':'&server='+encodeURIComponent(fixture.game)));
  await p.bringToFront();
  await p.waitForFunction(()=>!!window.__hp,null,{timeout:240000});
  await p.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();document.querySelector('#appearanceChoice [data-gender=male]')?.click();document.getElementById('startBtn')?.click();});
  await p.waitForFunction(()=>__hp.net?.status().conn==='live',null,{timeout:45000});row.connected=true;
  if(bare){assert.equal(new URL(p.url()).searchParams.has('server'),false);const targets=await p.evaluate(()=>ov5DefaultTargets);assert.ok(targets.includes('wss://play.phocang.app/play'));row.bareUrl={online:true,transport:'QA loopback proxy',defaultServer:'wss://play.phocang.app',targets};}
  row.tokens=await p.evaluate(()=>window.ovTokens);
  Object.assign(row,await p.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu})));
  await p.screenshot({path:path.join(out,`client-${i+1}.png`)});save();
 }
