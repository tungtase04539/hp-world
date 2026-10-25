import fs from 'node:fs';
import assert from 'node:assert/strict';
import { openGame } from './launch.mjs';
const out=new URL('../../phaseD/tut/review/',import.meta.url),results=[];
fs.mkdirSync(out,{recursive:true});
const g=await openGame({port:10130,quality:'lite',viewport:{width:1366,height:768},extra:'&time=12&timefreeze=1'});
try {
  assert.ok(g.hpReadyMs,'world boot');const p=g.pg;
  await p.waitForFunction(()=>window.__hp?.resident&&document.querySelector('#resident-coach:not([hidden])'));
  // Clear the existing introductory dialogue using its ordinary close control.
  await p.keyboard.press('Escape');
  await p.screenshot({path:new URL('game-01-linh.png',out).pathname.replace(/^\/([A-Za-z]:)/,'$1')});
  results.push({case:'game boot + Linh world marker',pass:true});
  // Actual player input completes walking; no completion/teleport calls.
  await p.locator('[data-coach="resident.skip"]').click();
  await p.keyboard.down('w');await p.waitForTimeout(4000);await p.keyboard.up('w');
  const walking=await p.evaluate(()=>window.__hp.resident.progress.state.done.walk);
  results.push({case:'game walking with keyboard',pass:walking==='done',observed:walking});
  // Exercise actual guide/phone apps. Replay uses the user-visible Cẩm nang.
  await p.keyboard.press('p');
  await p.locator('[data-coach="app.resident-guide"]').click();
  await p.locator('#phone details').nth(1).locator('summary').click();
  await p.locator('[data-coach="resident.step.phone"]').click();
  await p.keyboard.press('Escape');await p.keyboard.press('p');
  await p.screenshot({path:new URL('game-02-phone.png',out).pathname.replace(/^\/([A-Za-z]:)/,'$1')});
  results.push({case:'guide replay then phone home',pass:true});
  // Geometry tests run against real phone/HUD DOM in the rendered game.
  for(const [width,height] of [[1366,768],[1920,1080],[390,844],[360,740],[844,390]]){
    await p.setViewportSize({width,height});
    if(await p.locator('#rotateDismiss').isVisible())await p.locator('#rotateDismiss').click();
    await p.evaluate(()=>window.__hp.resident.coach.point('app.settings',{text:'Mở Cài đặt nhé.',pulse:true,key:'P'}));
    await p.waitForTimeout(160);
    const r=await p.evaluate(()=>{const q=document.querySelector('.coach-tip').getBoundingClientRect(),t=document.querySelector('.coach-target');return {x:q.x,y:q.y,right:q.right,bottom:q.bottom,target:t?.dataset.coach};});
    assert.equal(r.target,'app.settings');assert.ok(r.x>=0&&r.y>=0&&r.right<=width+1&&r.bottom<=height+1,JSON.stringify(r));
    await p.screenshot({path:new URL(`phone-${width}x${height}.png`,out).pathname.replace(/^\/([A-Za-z]:)/,'$1')});
    results.push({case:`real phone target ${width}x${height}`,pass:true});
  }
  await p.emulateMedia({reducedMotion:'reduce'});
  const motion=await p.evaluate(()=>getComputedStyle(document.querySelector('.coach-ring')).animationName);assert.equal(motion,'none');
  results.push({case:'reduced motion',pass:true});
  await p.locator('[data-coach="app.settings"]').click();
  await p.locator('[data-coach="settings.coach"]').uncheck();
  assert.equal(await p.locator('#coach-overlay').isHidden(),true);
  await p.locator('[data-coach="settings.coach"]').check();
  results.push({case:'settings opt out and restore hints',pass:true});
  assert.deepEqual(g.errors,[]);
} finally {
  fs.writeFileSync(new URL('browser-results.json',out),JSON.stringify({results,errors:g.errors,tier:g.tier,gpu:g.gpu},null,2));
  await g.close();
}
assert.equal(results.every(r=>r.pass),true,JSON.stringify(results));
console.log(JSON.stringify(results));
