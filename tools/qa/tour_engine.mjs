import fs from 'node:fs';
import assert from 'node:assert/strict';
import {openGame} from './launch.mjs';
import {bootTestServer} from '../../server/test/helpers/client.mjs';
import {guest} from '../../server/test/core_util.mjs';
import {recordTourDuration} from './tour_duration.mjs';
const out=new URL('../../../tour/TOUR-ENGINE/',import.meta.url);
fs.mkdirSync(out,{recursive:true});
const results=[];
const publicSite=process.env.HPW_TOUR_ENGINE_PUBLIC==='1';
let server,g;
const save=()=>fs.writeFileSync(new URL(publicSite?'browser-public.json':'browser.json',out),JSON.stringify(results,null,2));
try{
 if(!publicSite)server=await bootTestServer({INVITE_REQUIRED:'false',QUEST3_ENABLED:'true',LIFE_ENABLED:'true'},{ports:{game:11001,admin:11002}});
 for(const mobile of [false,true])for(const online of publicSite?[false]:[true,false]){
  const row={mode:online?'online':'solo',mobile,checks:[],startedAt:new Date().toISOString()};results.push(row);save();
  const auth=online?await guest(server,'TourEngine'):null;
  const initialStorage=auth?{'hp3d.mp.v1':JSON.stringify({[server.game]:{refreshToken:auth.refreshToken,account:auth.account}})}:null;
  g=await openGame({port:publicSite?11004:11000,quality:'lite',mobile,viewport:mobile?{width:390,height:844}:{width:1366,height:768},initialStorage,extra:online?'&server='+encodeURIComponent(server.game):'',captureNetwork:true});
  const p=g.pg;row.tier=g.tier;row.gpu=g.gpu;row.errors=g.errors;
  await p.addLocatorHandler(p.locator('#demoFeedbackDialog[open]'),()=>p.evaluate(()=>document.getElementById('demoFeedbackDialog')?.close()));
  await p.addLocatorHandler(p.locator('#rotateHint:visible'),()=>p.locator('#rotateDismiss').click());
  p.on('console',m=>{if(m.type()==='warning')console.log('WARN',m.text());});
  p.on('response',async r=>{if(r.url().includes('/quest3/intent')){const data=await r.json();console.log('INTENT',r.status(),data.revision,data.progress?.[0]?.choices?.dialogue?.nodeId??data.error);}});
  const timing=await recordTourDuration(p,{fixture:true});
  if(online)await p.waitForFunction(()=>__hp.net?.status().mode==='online');
  await p.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();});
  await p.waitForSelector('#story3-panel:not([hidden])',{timeout:30000});
  // Focused regression fixture: movement/time acceptance is measured separately
  // by tour_duration.mjs. This run does not certify a continuous tour.
  if(online){
   const ride=p.locator('[data-story-action="intro_ride"]');
   if(await ride.isVisible()){
    await ride.click();await p.waitForSelector('[data-tutorial-ride]');
    await p.locator('[data-tutorial-ride] button').click();
    await p.waitForSelector('[data-tutorial-ride]',{state:'detached',timeout:30000});
   }
  }else await p.evaluate(()=>__hp.teleport(20.1,68.57));
  await p.waitForTimeout(2200);
  await p.locator('[data-story-action="start"]').click();
  await p.locator('[data-story-action="talk"]').click();
  await p.waitForFunction(()=>document.querySelector('#story3-panel').dataset.nodeId==='n0');
  await p.locator('[data-story-action="choice"]').first().click();
  await p.waitForFunction(()=>document.querySelector('#story3-panel').dataset.nodeId==='n1',{},{timeout:8000});
  row.checks.push('story.1.1 n0 â†’ n1');
  row.duration=await timing.finish();
  row.publicSolo=await p.evaluate(async()=>(await import('/js/site_mode.js')).PUBLIC_SOLO_SITE);
  if(publicSite){assert.equal(row.publicSolo,true);assert.equal(g.webSockets.length,0);assert.ok(!g.networkRequests.some(u=>new URL(u).pathname.startsWith('/v1/')));}
  await p.screenshot({path:new URL(`${publicSite?'public-':''}${row.mode}-${mobile?'phone':'pc'}-dialogue.png`,out).pathname.replace(/^\/([A-Za-z]:)/,'$1')});
  await (await import('./tour_engine_steps.mjs')).checkSteps(p,row);
  if(online&&!mobile)await (await import('./tour_engine_ride.mjs')).checkRide(g,server,row);
  await p.screenshot({path:new URL(`${publicSite?'public-':''}${row.mode}-${mobile?'phone':'pc'}.png`,out).pathname.replace(/^\/([A-Za-z]:)/,'$1')});
  assert.deepEqual(g.errors,[]);row.finishedAt=new Date().toISOString();save();
  await g.close();g=null;
 }
}catch(e){results.at(-1).failure=e.stack;if(g){results.at(-1).state=await g.pg.evaluate(()=>({pos:__hp.pState.pos,story:document.querySelector('#story3-panel')?.innerText,net:__hp.net?.status()}));await g.pg.screenshot({path:new URL('failure.png',out).pathname.replace(/^\/([A-Za-z]:)/,'$1')});}save();throw e;}
finally{if(g)await g.close();if(server)await server.app.stop();save();}
