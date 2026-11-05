import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PW_URL} from '../tools/qa/pw.mjs';
import {SAVE_REMINDER_SELECTOR} from '../tools/qa/tour_overlay_policy.mjs';
import {envSkip,pathHas} from './helpers/env_gate.mjs';
const chrome=process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe';
test('save reminder waits behind cinematic and dismisses normally after ride without intercept deadlock',{skip:envSkip('F-TOUR browser',{missing:pathHas(chrome)?[]:[chrome],owner:'F-TOUR',hint:'node tools/qa/gpulock.mjs run -- node --test --test-concurrency=1 tests/tour_overlay_policy.test.mjs'})},async()=>{
 const {chromium}=await import(PW_URL);
 // Pure HTML/CSS interaction regression: GPU and WebGL explicitly disabled.
 const browser=await chromium.launch({executablePath:chrome,headless:true,args:['--disable-gpu','--disable-webgl','--disable-software-rasterizer']});
 try{
  const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  await p.setContent(`<style>.pc-save{position:fixed;inset:0;z-index:2;background:white}[data-tutorial-ride]{position:fixed;inset:0;z-index:9;background:cyan}</style><button id="continue">Continue</button><div class="pc-save"><button id="later" onclick="this.parentElement.hidden=true">Later</button></div><section data-tutorial-ride="active"><button id="endRide" onclick="this.parentElement.remove()">End ride</button></section>`);
  const calls=[];
  await p.addLocatorHandler(p.locator(SAVE_REMINDER_SELECTOR),async()=>{
   calls.push(await p.evaluate(()=>!!document.querySelector('[data-tutorial-ride], dialog[open], #tour-camera:not([hidden])')));
   await p.locator('#later').tap();
  });
  assert.equal(await p.locator(SAVE_REMINDER_SELECTOR).count(),0,'ride must exclude the lower reminder from hooks');
  await p.locator('#endRide').tap({timeout:5000});
  await p.locator('#continue').tap({timeout:5000});
  assert.deepEqual(calls,[false],'only dismiss after cinematic unmounts');
  assert.equal(await p.locator('.pc-save').isVisible(),false);
  assert.equal(await p.locator(SAVE_REMINDER_SELECTOR).count(),0,'hidden reminder remains excluded');
  await p.evaluate(()=>{
   document.querySelector('.pc-save').hidden=false;
   const d=document.createElement('dialog');d.innerHTML='<button id="closeFact">Close fact</button>';d.querySelector('button').onclick=()=>d.close();document.body.append(d);d.showModal();
  });
  assert.equal(await p.locator(SAVE_REMINDER_SELECTOR).count(),0,'native modal must exclude the lower reminder');
  await p.locator('#closeFact').tap({timeout:5000});await p.locator('#continue').tap({timeout:5000});
  await p.evaluate(()=>{
   document.querySelector('.pc-save').hidden=false;
   const c=document.createElement('div');c.id='tour-camera';c.style='position:fixed;inset:0;z-index:10;background:cyan';c.innerHTML='<button id="endCamera">End camera</button>';c.querySelector('button').onclick=()=>c.hidden=true;document.body.append(c);
  });
  assert.equal(await p.locator(SAVE_REMINDER_SELECTOR).count(),0,'intro camera must also exclude the reminder');
  await p.locator('#endCamera').tap({timeout:5000});await p.locator('#continue').tap({timeout:5000});
  assert.deepEqual(calls,[false,false,false]);
 }finally{await browser.close();}
});
