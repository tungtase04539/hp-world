import fs from 'node:fs';
import assert from 'node:assert/strict';
import path from 'node:path';
import {PW_URL} from './pw.mjs';
import {acquireGpu,gpuChromeArgs} from './gpulock.mjs';
const fixture=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
const out=path.resolve('phaseD/qa/online-verify'),games=[],results=[];
const save=()=>fs.writeFileSync(path.join(out,'browser.json'),JSON.stringify(results,null,2));
const release=await acquireGpu('online-verify four clients');let browser;
try{
 const {chromium}=await import(PW_URL);
 browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--enable-unsafe-swiftshader=false','--disable-background-timer-throttling','--disable-renderer-backgrounding',...gpuChromeArgs()]});
 for(let i=0;i<4;i++){
  const mobile=i>=2,auth=fixture.tokens[i];
  const ctx=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1366,height:768},hasTouch:mobile,isMobile:mobile,serviceWorkers:'block'});
  await ctx.addInitScript(auth=>{
   if(!localStorage.getItem('hp3d.mp.v1'))localStorage.setItem('hp3d.mp.v1',JSON.stringify({[auth.fixtureServer]:{refreshToken:auth.refreshToken,account:auth.account}}));
   localStorage.setItem('phocang.identity.v1',JSON.stringify({access_token:auth.fixtureIdentityToken,refresh_token:'fixture-only',token_type:'bearer',expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600,user:{id:auth.account.id,aud:'authenticated',role:'authenticated',is_anonymous:!auth.googleLinked,app_metadata:{provider:auth.googleLinked?'google':'anonymous',providers:auth.googleLinked?['google']:['anonymous']},user_metadata:{}}}));
  },{...auth,fixtureServer:fixture.game});
  const p=await ctx.newPage(),row={client:i+1,mobile,errors:[]};games.push({ctx,pg:p});results.push(row);save();
  p.on('pageerror',e=>row.errors.push(e.message));
  row.http=[];p.on('response',r=>{if(r.url().includes('/v1/'))row.http.push({path:new URL(r.url()).pathname,status:r.status()});});
  await p.goto('http://127.0.0.1:10920/?quality=lite&qa=1&assetsrc=pages&server='+encodeURIComponent(fixture.game));
  await p.waitForFunction(()=>!!window.__hp,null,{timeout:120000});
  await p.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();document.querySelector('#appearanceChoice [data-gender=male]')?.click();document.getElementById('startBtn')?.click();});
  await p.waitForFunction(()=>__hp.net?.status().conn==='live',null,{timeout:45000});row.connected=true;
  Object.assign(row,await p.evaluate(()=>({tier:__hp.tier,gpu:__hp.gpu})));
  await p.screenshot({path:path.join(out,`client-${i+1}.png`)});save();
 }
 for(let i=0;i<games.length;i++){
  const p=games[i].pg;await p.waitForTimeout(2000);results[i].status=await p.evaluate(()=>__hp.net.status());
  results[i].peers=await p.evaluate(()=>__hp.net.players());assert.ok(results[i].peers.length>=3);
  await p.screenshot({path:path.join(out,`together-${i+1}.png`)});
 }
 const journey=await (await import('./online_verify_checks.mjs')).onlineChecks(games.map(g=>g.pg));
 const p=games[0].pg;await p.evaluate(()=>__hp.net.drop());await p.waitForTimeout(1500);
 await p.waitForFunction(()=>__hp.net.status().conn==='live',{timeout:45000});results[0].reconnected=true;
 await p.reload();await p.waitForFunction(()=>!!window.__hp,null,{timeout:120000});await p.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();document.getElementById('startBtn')?.click();});await p.waitForFunction(()=>__hp.net?.status().conn==='live',null,{timeout:45000});results[0].reloadOnline=true;
 for(const row of results)assert.deepEqual(row.errors,[]);
 if(process.env.ONLINE_VERIFY_TOUR==='1')await (await import('./online_verify_tour.mjs')).runOnlineTour(p,{tier:results[0].tier,gpu:results[0].gpu,errors:results[0].errors});
 assert.ok(journey.every(row=>row.pass),'One or more journey checks failed; see journey-checks.json');
}catch(e){results.push({failure:e.stack});for(const [i,g] of games.entries()){results[i].lastState=await g.pg.evaluate(()=>({net:window.__hp?.net?.status(),text:document.body.innerText.slice(-5000)})).catch(()=>null);}for(const [i,g] of games.entries())await g.pg.screenshot({path:path.join(out,`failure-${i+1}.png`)}).catch(()=>{});throw e;}
finally{save();await browser?.close();release();}
