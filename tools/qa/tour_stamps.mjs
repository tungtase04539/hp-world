import assert from 'node:assert/strict';
import fs from 'node:fs';
import {openGame} from './launch.mjs';
import {bootTestServer} from '../../server/test/helpers/client.mjs';
import {guest} from '../../server/test/core_util.mjs';
const out=new URL('../../../tour/TOUR-STAMPS/',import.meta.url);fs.mkdirSync(out,{recursive:true});
const captureOnly=process.env.HPW_TOUR_STAMPS_CAPTURE_ONLY==='1';
const results=[];let server,g;
try{
 server=await bootTestServer({INVITE_REQUIRED:'false',QUEST3_ENABLED:'true'},{ports:{game:11041,admin:11042}});
 const auth=await guest(server,'StampTour');
 // Returning-resident fixture: keep legacy tutorial/import writes outside stamp QA.
 await server.app.db.query('INSERT INTO onboarding(account_id,step,finished) VALUES($1,13,true)',[auth.account.id]);
 let onlineSession=JSON.stringify({[server.game]:{refreshToken:auth.refreshToken,account:auth.account}});
 for(const online of [true,false])for(const mobile of (captureOnly?[true]:[false,true])){
  console.log({online,mobile});
  const label=`${online?'online':'public-solo'}-${mobile?'phone':'pc'}`;
  const initialStorage=online?{'hp3d.mp.v1':onlineSession,['hp3d.badgesTried.'+auth.account.id]:'1'}:null;
  g=await openGame({port:online?11040:11043,quality:'lite',qa:online||!captureOnly,publicEntry:!online&&captureOnly,viewport:mobile?{width:390,height:844}:{width:1366,height:768},mobile,initialStorage,extra:online?'&server='+encodeURIComponent(server.game):'',captureNetwork:true});
  const p=g.pg;const row={label,tier:g.tier,gpu:g.gpu,errors:g.errors};results.push(row);
  if(online)await p.waitForFunction(()=>window.__hp.net?.status().mode==='online'&&window.__hp.net?.status().conn==='live',null,{timeout:45000});
  else assert.equal(await p.evaluate(async()=>(await import('/js/site_mode.js')).PUBLIC_SOLO_SITE),true);
  await p.waitForTimeout(1500);
  await p.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();});
  if(mobile&&await p.locator('#rotateDismiss').isVisible())await p.locator('#rotateDismiss').click();
  await p.evaluate(async()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();document.querySelector('#story3-panel')?.setAttribute('hidden','');window.stampEvents=[];window.factEvents=[];window.addEventListener('hp3d:stamp-added',e=>window.stampEvents.push(e.detail));window.addEventListener('hp3d:fact-card-closed',e=>window.factEvents.push(e.detail));(await import('/js/phone/registry.js')).openPhone('tour-stamps');});
  await p.waitForSelector('.tour-stamp');
  const alreadyManual=(await p.locator('[data-stamp="stamp.quanhoa"].collected').count())>0;
  await p.evaluate(()=>{for(const id of ['stamp.opera','stamp.breakfast','stamp.quanhoa','stamp.lechan','stamp.tambac','stamp.chosat','stamp.port'])window.dispatchEvent(new CustomEvent('hp3d:stamp',{detail:{id}}));});
  if(!alreadyManual){await p.waitForFunction(()=>window.stampEvents.length===6,null,{timeout:30000});
  await p.locator('[data-stamp="stamp.quanhoa"] button').click();}
  await p.waitForFunction(()=>window.stampEvents.length===7,null,{timeout:30000});
  await p.waitForFunction(()=>document.querySelectorAll('.tour-stamp.collected').length===7);assert.equal(await p.locator('.tour-stamp.collected').count(),7);
  await p.evaluate(()=>window.dispatchEvent(new CustomEvent('hp3d:stamp',{detail:{id:'stamp.opera'}})));
  await p.waitForFunction(()=>window.stampEvents.length===8);assert.equal(await p.evaluate(()=>window.stampEvents.at(-1).total),7);
  await p.locator("#phoneScreen").evaluate(e=>e.scrollTop=0);await p.waitForTimeout(500);
  await p.screenshot({path:new URL(label+'-album.png',out).pathname.replace(/^\/([A-Z]:)/,'$1')});
  await p.evaluate(()=>window.dispatchEvent(new CustomEvent('hp3d:fact-card',{detail:{id:'fact.opera.1'}})));
  await p.waitForSelector('.tour-fact[open]');await p.screenshot({path:new URL(label+'-fact.png',out).pathname.replace(/^\/([A-Z]:)/,'$1')});
  await p.locator('.tour-fact button').click();await p.waitForFunction(()=>window.factEvents.length===1);
  await p.evaluate(()=>window.dispatchEvent(new CustomEvent('hp3d:fact-card',{detail:{id:'fact.tambac.1'}})));await p.waitForSelector('.tour-fact[open]');await p.keyboard.press('Escape');await p.waitForFunction(()=>window.factEvents.length===2);
  if(!captureOnly){
  await p.reload();await p.waitForFunction(()=>window.__hp,null,{timeout:120000});await p.waitForTimeout(1800);
  await p.evaluate(async()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();document.querySelector('#appearanceChoice [data-gender="male"]')?.click();document.getElementById('startBtn')?.click();document.querySelector('#story3-panel')?.setAttribute('hidden','');(await import('/js/phone/registry.js')).openPhone('tour-stamps');});
  if(online)await p.waitForFunction(()=>window.__hp.net?.status().mode==='online'&&window.__hp.net?.status().conn==='live',null,{timeout:45000});
  await p.waitForTimeout(1500);
  await p.evaluate(async()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();document.querySelector('#story3-panel')?.setAttribute('hidden','');(await import('/js/phone/registry.js')).closePhone();(await import('/js/phone/registry.js')).openPhone('tour-stamps');});
  console.log('reload phone',await p.locator('#phoneScreen').innerText());
  await p.waitForSelector('.tour-stamp.collected',{timeout:45000});await p.waitForFunction(()=>document.querySelectorAll('.tour-stamp.collected').length===7);assert.equal(await p.locator('.tour-stamp.collected').count(),7);
  if(online)onlineSession=await p.evaluate(()=>localStorage.getItem('hp3d.mp.v1'));
  row.restored=7;
  }else{row.captured=true;await p.evaluate(()=>document.documentElement.dataset.pcText="large");assert.ok(await p.locator("#phoneScreen").evaluate(e=>e.scrollWidth<=e.clientWidth+1));await p.screenshot({path:new URL(label+"-large.png",out).pathname.replace(/^\/([A-Z]:)/,"$1")});}
  row.failedResponses=g.failedResponses;assert.deepEqual(g.errors,[]);await g.close();g=null;
 }
}catch(error){if(g){console.log('failure-state',await g.pg.evaluate(()=>({phone:document.querySelector('#phoneScreen')?.innerText,mode:window.__hp?.net?.status().mode,identity:window.__hp?.net?.hudIdentity?.(),start:document.querySelector('#startBtn')?.outerHTML})));await g.pg.screenshot({path:new URL('failure.png',out).pathname.replace(/^\/([A-Z]:)/,'$1')});}throw error;}finally{await g?.close();await server?.app.stop();fs.writeFileSync(new URL(captureOnly?'capture.json':'browser.json',out),JSON.stringify(results,null,2));}
console.log(JSON.stringify(results,null,2));
