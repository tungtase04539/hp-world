import assert from 'node:assert/strict';
import {guest} from '../../server/test/core_util.mjs';
export async function checkRide(game,server,row){
 const auth=await guest(server,'TourPassenger'),context=await game.br.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
 const passenger=await context.newPage();
 try{
  await context.addInitScript(({origin,auth})=>localStorage.setItem('hp3d.mp.v1',JSON.stringify({[origin]:{refreshToken:auth.refreshToken,account:auth.account}})),{origin:server.game,auth});
  await passenger.goto(game.pg.url(),{waitUntil:'domcontentloaded'});
  await passenger.waitForFunction(()=>!!window.__hp?.teleport,null,{timeout:180000});
  await passenger.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();document.querySelector('#appearanceChoice [data-gender="male"]')?.click();document.getElementById('startBtn')?.click();});
  await passenger.waitForSelector('#story3-panel:not([hidden])');
  await passenger.addLocatorHandler(passenger.locator('#demoFeedbackDialog[open]'),()=>passenger.evaluate(()=>document.getElementById('demoFeedbackDialog')?.close()));
  if(await passenger.locator('#rotateDismiss').isVisible())await passenger.locator('#rotateDismiss').click();
  await passenger.locator('[data-story-action="intro_ride"]').click();await passenger.waitForSelector('[data-tutorial-ride]');
  await passenger.locator('[data-tutorial-ride] button').click();await passenger.waitForSelector('[data-tutorial-ride]',{state:'detached'});
  for(const page of [game.pg,passenger]){
   await page.keyboard.press('Escape');
   await page.evaluate(async()=>{
    for(const d of document.querySelectorAll('dialog[open]'))d.close();
    const {registerPhoneApp,openPhone,closePhone}=await import('/js/phone/registry.js');
    const un=registerPhoneApp({id:'ride-probe',title:{vi:'QA',en:'QA'},icon:'assets/uikit/icons/quest.svg',solo:false,mount(_host,c){window.__tourGameCtx=c.game;}});openPhone('ride-probe');closePhone();un();
    window.__rideEvents=[];__tourGameCtx.net.social.on('ride',e=>__rideEvents.push(e));
   });
  }
  await game.pg.evaluate(()=>document.getElementById('btnMoto').click());
  await game.pg.waitForFunction(()=>!!__hp.pState.mounted);await game.pg.waitForTimeout(1800);
  const driver=await game.pg.evaluate(()=>__hp.net.status().netId);
  const code=await passenger.evaluate(id=>__tourGameCtx.net.social.rideAsk(id),driver);assert.equal(code,0);
  await game.pg.locator('#rideCard button').first().waitFor({timeout:8000});
  await game.pg.screenshot({path:new URL('../../../tour/TOUR-ENGINE/ride-consent.png',import.meta.url).pathname.replace(/^\/([A-Za-z]:)/,'$1')});
  await game.pg.locator('#rideCard button').first().click();
  await passenger.waitForFunction(()=>!!__hp.pState.ride);
  row.checks.push('real adult passenger asks, rideCard renders, driver accepts');
  await passenger.evaluate(()=>__tourGameCtx.net.social.rideLeave(0));await passenger.waitForFunction(()=>!__hp.pState.ride);
 }catch(e){row.rideFailure=e.message;row.rideEvents=await game.pg.evaluate(()=>window.__rideEvents);row.passengerEvents=await passenger.evaluate(()=>window.__rideEvents);row.rideSessions=[...server.app.get('sessions').byAccount.values()].map(s=>({age:s.ageBand,caps:s.caps,mode:s.entity?.state,pos:{x:s.entity?.x,z:s.entity?.z}}));throw e;}
 finally{await context.close();}
}
