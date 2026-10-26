import fs from 'node:fs';
import assert from 'node:assert/strict';
import {openGame} from './launch.mjs';
import {bootTestServer} from '../../server/test/helpers/client.mjs';
import {guest} from '../../server/test/core_util.mjs';
const out='C:/Users/Admin/hp-world-work/phaseD/tour/TOUR-CAM';
fs.mkdirSync(out,{recursive:true});
const results=[];let server,g;
try {
 for(const online of [false,true]) for(const mobile of [false,true]) {
  let extra='',initialStorage;
  if(online){server=await bootTestServer({INVITE_REQUIRED:'false',QUEST3_ENABLED:'true'},{ports:{game:11021,admin:11022}});const auth=await guest(server,'TourCam');initialStorage={'hp3d.mp.v1':JSON.stringify({[server.game]:{refreshToken:auth.refreshToken,account:auth.account}})};extra='&server='+encodeURIComponent(server.game);}
  g=await openGame({port:online?11020:11023,quality:mobile?'lite':'full',viewport:mobile?{width:390,height:844}:{width:1366,height:768},mobile,extra,initialStorage,publicEntry:!online});
  const p=g.pg,run={online,mobile,tier:g.tier,gpu:g.gpu,shots:[],errors:g.errors};results.push(run);
  if(online)await p.waitForFunction(()=>__hp.net?.status().mode==='online',null,{timeout:45000});
  else assert.equal(await p.evaluate(async()=>(await import('/js/site_mode.js')).PUBLIC_SOLO_SITE),true);
  await p.waitForTimeout(1500);
  await p.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();window.tourDone=[];window.addEventListener('hp3d:landmark-intro-done',e=>tourDone.push(e.detail));});
  for(const id of ['opera','quanhoa','lechan','lake','market','port']) {
   await p.evaluate(id=>window.dispatchEvent(new CustomEvent('hp3d:landmark-intro',{detail:{id,force:true}})),id);
   await p.waitForSelector('#tour-camera:not([hidden])',{timeout:60000});
   const before=await p.evaluate(()=>({x:__hp.pState.pos.x,z:__hp.pState.pos.z}));
   await p.keyboard.down('w');await p.waitForTimeout(400);await p.keyboard.up('w');
   const after=await p.evaluate(()=>({x:__hp.pState.pos.x,z:__hp.pState.pos.z}));
   assert.ok(Math.hypot(after.x-before.x,after.z-before.z)<.1,'intro locks movement');
   await p.screenshot({path:`${out}/${online?'online':'solo'}-${mobile?'phone':'pc'}-${id}.png`});
   if(id==='port')await p.waitForFunction(()=>document.querySelector('#tour-camera').hidden);
   else if(mobile)await p.locator('#tour-camera button').tap();else await p.keyboard.press('Escape');
   await p.waitForFunction(()=>!document.body.classList.contains('tour-camera'));
   run.shots.push(await p.evaluate(()=>tourDone.at(-1)));
  }
  assert.deepEqual(run.errors,[]);
  await g.close();g=null;await server?.app.stop();server=null;
 }
} finally {await g?.close();await server?.app.stop();fs.writeFileSync(out+'/browser.json',JSON.stringify(results,null,2));}
