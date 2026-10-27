import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PW_URL} from '../tools/qa/pw.mjs';
import {SAVE_REMINDER_SELECTOR} from '../tools/qa/tour_overlay_policy.mjs';
test('save reminder waits behind cinematic and dismisses normally after ride without intercept deadlock',async()=>{
 const {chromium}=await import(PW_URL);
 // Pure HTML/CSS interaction regression: GPU and WebGL explicitly disabled.
 const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--disable-gpu','--disable-webgl','--disable-software-rasterizer']});
 try{
  const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  await p.setContent(`<style>.pc-save{position:fixed;inset:0;z-index:2;background:white}[data-tutorial-ride]{position:fixed;inset:0;z-index:9;background:cyan}</style><button id="continue">Continue</button><div class="pc-save"><button id="later" onclick="this.parentElement.hidden=true">Later</button></div><section data-tutorial-ride="active"><button id="endRide" onclick="this.parentElement.remove()">End ride</button></section>`);
  const calls=[];
  await p.addLocatorHandler(p.locator(SAVE_REMINDER_SELECTOR),async()=>{
   calls.push(await p.locator('[data-tutorial-ride]').count());
   await p.locator('#later').tap();
  });
  assert.equal(await p.locator(SAVE_REMINDER_SELECTOR).count(),0,'ride must exclude the lower reminder from hooks');
  await p.locator('#endRide').tap({timeout:5000});
  await p.locator('#continue').tap({timeout:5000});
  assert.deepEqual(calls,[0],'only dismiss after cinematic unmounts');
  assert.equal(await p.locator('.pc-save').isVisible(),false);
  assert.equal(await p.locator(SAVE_REMINDER_SELECTOR).count(),0,'hidden reminder remains excluded');
 }finally{await browser.close();}
});
