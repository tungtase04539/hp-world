import fs from 'node:fs';
import assert from 'node:assert/strict';
import { PW_URL } from './pw.mjs';
import { acquireGpu,gpuChromeArgs } from './gpulock.mjs';
const release=await acquireGpu('TUT-A geometry fixtures');
const {chromium}=await import(PW_URL),browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--use-angle=d3d11',...gpuChromeArgs()]});
const out=new URL('../../phaseD/tut/review/',import.meta.url),results=[];
try{
 const p=await browser.newPage({viewport:{width:390,height:844}});const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto('http://127.0.0.1:10130/tests/fixtures/coach.html');await p.waitForFunction(()=>window.showStep);
 const ids=await p.evaluate(()=>window.steps.filter(s=>s.connected).map(s=>s.id));
 for(const id of ids){await p.evaluate(id=>window.showStep(id),id);await p.waitForTimeout(35);assert.equal(await p.locator('#coach-overlay').isVisible(),true);await p.screenshot({path:new URL(`fixture-${id}.png`,out).pathname.replace(/^\/([A-Za-z]:)/,'$1')});results.push({step:id,fixture:true,pass:true});}
 // Replacing a node and folding its HUD must move the live target, without a new point call.
 await p.evaluate(()=>{document.querySelector('main').innerHTML='<section class="hud-group"><button class="hud-toggle" data-coach="hud.right">Menu</button><div class="hud-body" hidden><button data-coach="control.test">Test</button></div></section>';window.coach.point('control.test',{text:'Mở cụm rồi chọn nút.'});});
 await p.waitForTimeout(50);assert.equal(await p.locator('.coach-target').getAttribute('data-coach'),'hud.right');
 await p.evaluate(()=>{document.querySelector('.hud-body').hidden=false;});await p.waitForTimeout(50);assert.equal(await p.locator('.coach-target').getAttribute('data-coach'),'control.test');
 await p.evaluate(()=>{document.querySelector('.hud-body').innerHTML='<button data-coach="control.test">Thay nút</button>';});await p.waitForTimeout(50);assert.equal(await p.locator('.coach-target').textContent(),'Thay nút');
 await p.evaluate(()=>window.coach.clear());assert.equal(await p.locator('#coach-overlay').isHidden(),true);
 await p.evaluate(()=>{document.querySelector('main').innerHTML='<button data-coach="hud.phone">Điện thoại</button><section id="phone" hidden><button data-coach="app.settings">Cài đặt</button></section>';window.coach.point('app.settings',{text:'Mở Cài đặt.',key:'P'});});
 await p.waitForTimeout(50);assert.equal(await p.locator('.coach-target').getAttribute('data-coach'),'hud.phone');
 await p.evaluate(()=>{document.getElementById('phone').hidden=false;});await p.waitForTimeout(50);assert.equal(await p.locator('.coach-target').getAttribute('data-coach'),'app.settings');
 results.push({case:'closed phone -> launcher -> exact app icon',pass:true});
 const mobile=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
 const touch=await mobile.newPage();await touch.goto('http://127.0.0.1:10130/tests/fixtures/coach.html');await touch.waitForFunction(()=>window.showStep);await touch.evaluate(()=>window.showStep('phone'));await touch.waitForTimeout(50);assert.match(await touch.locator('.coach-copy').textContent(),/Chạm/);await mobile.close();
 results.push({case:'touch device shows touch hint, not desktop shortcut',pass:true});
 assert.deepEqual(errors,[]);results.push({case:'fold/unfold/replaced node/clear',pass:true});
}finally{fs.writeFileSync(new URL('fixture-results.json',out),JSON.stringify(results,null,2));await browser.close();release();}
console.log(`${results.length} fixture cases passed`);
