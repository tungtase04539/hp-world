// HELMET1: two actual packaged browser clients and a disposable localhost server.
// Ephemeral guest credentials exist only in memory; evidence records no tokens.
import fs from 'node:fs';
import {serve} from './serve.mjs';
import {openGame} from '../launch.mjs';
import {bootTestServer} from '../../../server/test/helpers/client.mjs';
import {guest} from '../../../server/test/core_util.mjs';
const stage=process.argv[2]||'after',out=`/Users/macstudio/hp-world-work/jobs-out/HELMET_SHARED/${stage}-network`;
fs.mkdirSync(out,{recursive:true});const report={transport:'two browsers, real localhost WebSocket/PGlite, ephemeral ports',runs:[]};
const save=()=>fs.writeFileSync(`${out}/network.json`,JSON.stringify(report,null,2));
let server,backend,driver,viewer;
try {
 server=await serve(process.env.HELMET_DIST||'E/dist-after');
 backend=await bootTestServer({INVITE_REQUIRED:'false',QUEST3_ENABLED:'true',LIFE_ENABLED:'true'});
 for(const tier of [3,1]) {
  const row={tier};report.runs.push(row);save();
  async function client(name){const auth=await guest(backend,name);return openGame({port:server.port,quality:'full',mobile:tier===1,
   viewport:tier===1?{width:430,height:932}:{width:1280,height:720},blockServiceWorkers:true,
   initialStorage:{'hp3d.mp.v1':JSON.stringify({[backend.game]:{refreshToken:auth.refreshToken,account:auth.account}})},
   extra:`&qaTier=${tier}&assetsrc=pages&server=${encodeURIComponent(backend.game)}`,
   beforeNavigate:async p=>p.route('**/*',async route=>{const u=new URL(route.request().url());if(u.hostname!=='127.0.0.1')return route.abort();
    if(u.pathname==='/v1/status')return route.fulfill({response:await route.fetch({url:backend.game+'/v1/status'})});return route.continue();})});}
  driver=await client('NguoiLaiMu'+tier);viewer=await client('NguoiXemMu'+tier);
  for(const g of [driver,viewer]){await g.pg.waitForFunction(()=>__hp.net?.status().conn==='live',null,{timeout:60000});await g.pg.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();document.getElementById('rotateDismiss')?.click();});}
  const id=await driver.pg.evaluate(()=>__hp.net.status().netId);await viewer.pg.waitForFunction(id=>__hp.net.players().some(p=>p.netId===id),id,{timeout:30000});
  if(tier===3){await driver.pg.keyboard.press('Escape');await driver.pg.locator('#hud-pc-menu button').filter({hasText:'Gọi / cất xe'}).click();}
  else {await driver.pg.locator('#btnRideT').tap();await driver.pg.waitForTimeout(300);if(!await driver.pg.evaluate(()=>!!__hp.pState.mounted))await driver.pg.locator('#btnRideT').tap();}
  await driver.pg.waitForFunction(()=>!!__hp.pState.mounted,null,{timeout:10000});
  await driver.pg.keyboard.down('w');await driver.pg.waitForTimeout(350);await driver.pg.keyboard.up('w');
  await viewer.pg.waitForFunction(()=>__hp.net.avatars().stats().bikes+__hp.net.avatars().stats().bikesFar>0,null,{timeout:15000});
  row.driver=await driver.pg.evaluate(()=>({helmet:__hp.player.helmetStatus(),tier:__hp.tier,gpu:__hp.gpu}));
  row.viewer=await viewer.pg.evaluate(id=>({peer:__hp.net.players().find(p=>p.netId===id),stats:__hp.net.avatars().stats(),tier:__hp.tier,gpu:__hp.gpu}),id);
  await viewer.pg.evaluate(id=>{const h=__hp,p=h.net.avatars().poseOf(id);h._aerialCam=h.camera;h.camera.position.set(p.x+2.4,p.y+1.8,p.z+3);h.camera.lookAt(p.x,p.y+1.15,p.z);},id);
  for(const night of [false,true]){await viewer.pg.evaluate(n=>__hp.setTime(n?22/24:.5),night);await viewer.pg.waitForTimeout(300);await viewer.pg.screenshot({path:`${out}/tier${tier}-remote-${night?'night':'day'}.png`,scale:'css'});}
  await driver.pg.keyboard.press('e');await driver.pg.waitForFunction(()=>!__hp.pState.mounted);
  await viewer.pg.waitForFunction(()=>__hp.net.avatars().stats().bikes+__hp.net.avatars().stats().bikesFar===0,null,{timeout:15000});row.dismounted=true;
  // Force the existing reconnect path; no new protocol or state field.
  await driver.pg.evaluate(()=>__hp.net.drop());await driver.pg.waitForFunction(()=>__hp.net.status().conn!=='live',null,{timeout:10000});
  await driver.pg.waitForFunction(()=>__hp.net.status().conn==='live',null,{timeout:60000});row.reconnected=true;
  row.errors={driver:driver.errors,viewer:viewer.errors};row.failedResponses={driver:driver.failedResponses,viewer:viewer.failedResponses};save();
  await driver.close();driver=null;await viewer.close();viewer=null;
 }
}catch(e){report.failure=e.stack;report.errors={driver:driver?.errors,viewer:viewer?.errors};await viewer?.pg.screenshot({path:`${out}/failure.png`}).catch(()=>{});process.exitCode=1;}
finally{save();await driver?.close();await viewer?.close();await backend?.app.stop();await server?.close();}
console.log(JSON.stringify({runs:report.runs.map(r=>({tier:r.tier,dismounted:r.dismounted,reconnected:r.reconnected,errors:r.errors})),failure:report.failure?.split('\n')[0]}));
