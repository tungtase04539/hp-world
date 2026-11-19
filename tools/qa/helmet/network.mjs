// HELMET1: two isolated packaged clients under one GPU/browser lease.
// Ephemeral guest credentials exist only in memory; evidence records no tokens.
import fs from 'node:fs';
import {serve} from './serve.mjs';
import {openGame} from '../launch.mjs';
import {bootTestServer} from '../../../server/test/helpers/client.mjs';
import {guest} from '../../../server/test/core_util.mjs';
const stage=process.argv[2]||'after',out=`/Users/macstudio/hp-world-work/jobs-out/HELMET_SHARED/${stage}-network`;
fs.mkdirSync(out,{recursive:true});const report={transport:'two isolated browser contexts, real localhost WebSocket/PGlite, ephemeral ports',runs:[]};
const save=()=>fs.writeFileSync(`${out}/network.json`,JSON.stringify(report,null,2));
let server,backend,driver,viewer;
try {
 server=await serve(process.env.HELMET_DIST||'E/dist-after');
 backend=await bootTestServer({INVITE_REQUIRED:'false',QUEST3_ENABLED:'true',LIFE_ENABLED:'true'});
 for(const tier of [3,1]) {
  const row={tier};report.runs.push(row);save();
  const routeLocal=async route=>{const u=new URL(route.request().url());
   // The packaged public-status URL is intercepted before any external request.
   if(u.pathname==='/v1/status')return route.fulfill({response:await route.fetch({url:backend.game+'/v1/status'}),headers:{'access-control-allow-origin':'*'}});
   if(u.hostname!=='127.0.0.1')return route.abort();return route.continue();};
  async function client(name){const auth=await guest(backend,name);return openGame({port:server.port,quality:'full',mobile:tier===1,
   viewport:tier===1?{width:430,height:932}:{width:1280,height:720},blockServiceWorkers:true,
   initialStorage:{'hp3d.mp.v1':JSON.stringify({[backend.game]:{refreshToken:auth.refreshToken,account:auth.account}})},
   extra:`&qaTier=${tier}&assetsrc=pages&server=${encodeURIComponent(backend.game)}`,
   beforeNavigate:async p=>p.route('**/*',routeLocal)});}
  driver=await client('NguoiLaiMu'+tier);
  const auth=await guest(backend,'NguoiXemMu'+tier),ctx=await driver.br.newContext({viewport:tier===1?{width:430,height:932}:{width:1280,height:720},hasTouch:tier===1,isMobile:tier===1,deviceScaleFactor:1,serviceWorkers:'block'});
  await ctx.addInitScript(value=>localStorage.setItem('hp3d.mp.v1',value),JSON.stringify({[backend.game]:{refreshToken:auth.refreshToken,account:auth.account}}));
  const pg=await ctx.newPage();viewer={pg,errors:[],failedResponses:[],close:()=>ctx.close()};
  pg.on('pageerror',e=>viewer.errors.push(e.message));pg.on('console',m=>{if(m.type()==='error')viewer.errors.push(m.text().slice(0,300));});
  pg.on('requestfailed',r=>{const u=new URL(r.url());viewer.failedResponses.push({host:u.hostname,path:u.pathname,error:r.failure()?.errorText});});
  await pg.route('**/*',routeLocal);await pg.goto(`http://127.0.0.1:${server.port}/index.html?qa=1&quality=full&qaTier=${tier}&assetsrc=pages&server=${encodeURIComponent(backend.game)}`,{waitUntil:'domcontentloaded'});
  await pg.waitForFunction(()=>!!window.__hp?.teleport,null,{timeout:120000});
  await pg.evaluate(()=>{document.querySelector('#appearanceChoice [data-gender="male"]')?.click();document.getElementById('startBtn')?.click();__hp.pinQuality(true);});
  for(const g of [driver,viewer]){await g.pg.waitForFunction(()=>__hp.net?.status().conn==='live',null,{timeout:60000});await g.pg.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();document.getElementById('rotateDismiss')?.click();});}
  const id=await driver.pg.evaluate(()=>__hp.net.status().netId);await viewer.pg.waitForFunction(id=>__hp.net.players().some(p=>p.netId===id),id,{timeout:30000});
  const mount=async()=>{if(tier===3){await driver.pg.keyboard.press('Escape');await driver.pg.locator('#hud-pc-menu button').filter({hasText:'Gọi / cất xe'}).click();}
   else {await driver.pg.locator('#btnRideT').tap();await driver.pg.waitForTimeout(300);if(!await driver.pg.evaluate(()=>!!__hp.pState.mounted))await driver.pg.locator('#btnRideT').tap();}
   await driver.pg.waitForFunction(()=>!!__hp.pState.mounted,null,{timeout:10000});};
  row.cycles=[];
  for(let cycle=0;cycle<10;cycle++){
  await mount();await driver.pg.keyboard.down('w');await driver.pg.waitForTimeout(150);await driver.pg.keyboard.up('w');
  await viewer.pg.waitForFunction(()=>__hp.net.avatars().stats().bikes+__hp.net.avatars().stats().bikesFar>0,null,{timeout:15000});
  row.driver=await driver.pg.evaluate(()=>({helmet:__hp.player.helmetStatus(),tier:__hp.tier,gpu:__hp.gpu}));
  row.viewer=await viewer.pg.evaluate(id=>({peer:__hp.net.players().find(p=>p.netId===id),stats:__hp.net.avatars().stats(),tier:__hp.tier,gpu:__hp.gpu}),id);
  await viewer.pg.evaluate(id=>{const h=__hp,p=h.net.avatars().poseOf(id);h._aerialCam=h.camera;h.camera.position.set(p.x+2.4,p.y+1.8,p.z+3);h.camera.lookAt(p.x,p.y+1.15,p.z);},id);
  await viewer.pg.evaluate(n=>__hp.setTime(n?22/24:.5),cycle>=5);await viewer.pg.waitForTimeout(300);
  await viewer.pg.evaluate(()=>{for(const dialog of document.querySelectorAll('dialog[open]'))dialog.close();});
  await viewer.pg.screenshot({path:`${out}/tier${tier}-remote-mount-${cycle}.png`,scale:'css'});
  await driver.pg.keyboard.press('e');await driver.pg.waitForFunction(()=>!__hp.pState.mounted);
  await viewer.pg.waitForFunction(()=>__hp.net.avatars().stats().bikes+__hp.net.avatars().stats().bikesFar===0,null,{timeout:15000});row.cycles.push({cycle,driver:row.driver,remote:row.viewer.stats,dismounted:true});save();
  }row.dismounted=true;
  // Force the existing reconnect path; no new protocol or state field.
  await driver.pg.evaluate(()=>__hp.net.drop());await driver.pg.waitForFunction(()=>__hp.net.status().conn!=='live',null,{timeout:10000});
  await driver.pg.waitForFunction(()=>__hp.net.status().conn==='live',null,{timeout:60000});row.reconnected=true;
  await mount();await viewer.pg.waitForFunction(()=>__hp.net.avatars().stats().bikes+__hp.net.avatars().stats().bikesFar>0,null,{timeout:15000});
  row.afterReconnect={helmet:await driver.pg.evaluate(()=>__hp.player.helmetStatus()),remote:await viewer.pg.evaluate(()=>__hp.net.avatars().stats())};await driver.pg.keyboard.press('e');
  row.errors={driver:driver.errors,viewer:viewer.errors};row.failedResponses={driver:driver.failedResponses,viewer:viewer.failedResponses};save();
  await viewer.close();viewer=null;await driver.close();driver=null;
 }
}catch(e){report.failure=e.stack;report.errors={driver:driver?.errors,viewer:viewer?.errors};await viewer?.pg.screenshot({path:`${out}/failure.png`}).catch(()=>{});process.exitCode=1;}
finally{save();await viewer?.close();await driver?.close();await backend?.app.stop();await server?.close();}
console.log(JSON.stringify({runs:report.runs.map(r=>({tier:r.tier,dismounted:r.dismounted,reconnected:r.reconnected,errors:r.errors})),failure:report.failure?.split('\n')[0]}));
