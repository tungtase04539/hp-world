import fs from 'node:fs';
import assert from 'node:assert/strict';
import {PW_URL} from './pw.mjs';
import {HISTORY_SHOTS} from '../../js/shared/history7.js';
const out='C:/Users/Admin/hp-world-work/phaseD/mech/build-7';
fs.mkdirSync(out,{recursive:true});
let browser;const runs=[];
try{
 const {chromium}=await import(PW_URL);
 browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 for(const mobile of [false,true]){
  const c=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1366,height:900},hasTouch:mobile,isMobile:mobile,acceptDownloads:true});
  const p=await c.newPage(),r={mobile,method:'Small renderer/position fixture; real touch on phone; SwiftShader CPU; not world or performance acceptance',errors:[],downloads:[]};runs.push(r);
  p.on('pageerror',e=>r.errors.push(e.message));
  await p.goto('http://127.0.0.1:11640/tools/qa/mech7_fixture.html');
  await p.waitForSelector('[data-history="yaw"]');
  const click=async locator=>mobile?locator.tap():locator.click();
  for(const shot of HISTORY_SHOTS){
   if(shot.tier>1){await p.locator('[data-history="shot"]').selectOption(shot.id);await p.evaluate(s=>fixture.ctx.pState.pos.set(s.x,0,s.z),shot);}
   assert.equal(await p.locator('[data-history="capture"]').isDisabled(),true);
   for(const key of ['yaw','pitch']){
    const slider=p.locator(`[data-history="${key}"]`);await slider.scrollIntoViewIfNeeded();
    if(mobile){const b=await slider.boundingBox();await p.touchscreen.tap(b.x+b.width/2,b.y+b.height/2);}else{await slider.focus();await p.keyboard.press('Home');for(let i=0;i<(key==='yaw'?30:20);i++)await p.keyboard.press('ArrowRight');}
   }
   try{await p.waitForFunction(()=>!document.querySelector('[data-history="capture"]').disabled,null,{timeout:15000});}catch(e){r.failure=await p.evaluate(()=>({cue:document.querySelector('.history7-cue')?.textContent,yaw:document.querySelector('[data-history="yaw"]')?.value,pitch:document.querySelector('[data-history="pitch"]')?.value,meter:document.querySelector('progress')?.value,position:fixture.ctx.pState.pos.toArray()}));await p.screenshot({path:`${out}/controls-failure.png`});throw e;}
   if(shot.tier===1)await p.screenshot({path:`${out}/controls-${mobile?'phone':'pc'}-ready.png`});
   const download=p.waitForEvent('download');await click(p.locator('[data-history="capture"]'));
   const d=await download;await d.saveAs(`${out}/controls-${mobile?'phone':'pc'}-${shot.id}.png`);r.downloads.push(d.suggestedFilename());
   await p.waitForFunction(()=>JSON.parse(localStorage.getItem('hp3d.history.solo.v1'))?.completed.length>=Number(document.querySelector('[data-history="shot"]').selectedIndex)+1);
  }
  r.completed=await p.evaluate(()=>JSON.parse(localStorage.getItem('hp3d.history.solo.v1')));
  assert.equal(r.completed.completed.length,3);
  await p.keyboard.press('Escape');await p.evaluate(()=>fixture.photo.show({history:true}));
  await p.waitForFunction(()=>document.querySelector('.history7-eyebrow')?.textContent.startsWith('3/3'));
  await p.evaluate(()=>{fixture.photo.hide();document.documentElement.lang='en';fixture.photo.show({history:true});});
  await p.getByRole('heading',{name:'Then & now · Phố Cảng'}).waitFor();
  await p.emulateMedia({reducedMotion:'reduce'});
  await p.evaluate(()=>document.documentElement.dataset.pcText='large');
  r.layout=await p.locator('.history7-panel').evaluate(e=>({width:e.getBoundingClientRect().width,viewport:innerWidth,scrollWidth:document.documentElement.scrollWidth,buttons:[...e.querySelectorAll('button')].map(b=>b.getBoundingClientRect().height)}));
  assert.ok(r.layout.width<=r.layout.viewport);assert.ok(r.layout.buttons.every(h=>h>=44));
  assert.deepEqual(r.errors,[]);await c.close();
 }
}finally{await browser?.close();fs.writeFileSync(`${out}/controls.json`,JSON.stringify(runs,null,2));}
