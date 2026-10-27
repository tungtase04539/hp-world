// Observers and player-facing UI only. No gameplay state, positions or clocks are written.
import assert from 'node:assert/strict';
import {capturePhoneNet} from './ov5_net.mjs';
export async function observeNotebook(page){
 if(!await page.evaluate(()=>!!window.ov5FeatureNet?.quest3)){
  await capturePhoneNet(page);
  await page.locator('.hud-objective-open').click();
  await page.locator('#story3-panel:not([hidden])').waitFor();
 }
 const saved=await page.evaluate(async()=>{
  const q=await ov5FeatureNet.quest3.sync(),s=await ov5FeatureNet.tourStamps();
  if(!q.ok||!s.ok)throw Error('Cannot read authoritative notebook/stamps');
  return {progress:q.data.progress.filter(p=>p.questId.startsWith('story.')).map(({questId,status,stepId,version})=>({questId,status,stepId,version})).sort((a,b)=>a.questId.localeCompare(b.questId)),stamps:[...s.data.stamps].sort()};
 });
 await page.locator('#phoneClose').click();
 await page.locator('#phoneLauncher').click();
 await page.locator('[data-coach="app.story-messages"]').click();
 saved.notes=await page.locator('#phoneScreen').innerText();
 assert.ok(saved.notes.length>20,'the real saved notebook must contain messages');
 await page.locator('#phoneClose').click();await page.locator('.hud-objective-open').click();
 return saved;
}
export async function verifyNewcomer(page,out,controls){
 const notebook=await observeNotebook(page);
 for(const id of ['story.1.1','story.1.2','story.1.3'])assert.ok(notebook.progress.some(q=>q.questId===id&&q.status==='claimed'));
 await page.locator('#phoneClose').click();
 await page.locator('#phoneLauncher').click();
 await page.locator('[data-coach="app.story-messages"]').click();
 await page.getByRole('button',{name:'Xem chỗ Trải nghiệm',exact:true}).click();
 await page.locator('.map2ExperienceRow').first().waitFor();
 const first=await page.locator('.map2ExperienceRow').first().innerText();
 await page.locator('.map2ExperienceRow').first().click();
 await page.locator('#map2Place').waitFor();
 const details=await page.locator('#map2Place').innerText();
 assert.ok(details.includes('Chỉ đường'));assert.ok(details.length>40);
 await page.locator('#map2Place').scrollIntoViewIfNeeded();
 await page.screenshot({path:out+'/newcomer-first-experience.png'});
 await page.locator('#phoneClose').click();
 await page.locator('.hud-objective-open').click();
 // Continue the first-time exploration into an actual nearby activity. Reuse
 // the exact real-input walking controls used by the uninterrupted TOUR.
 await controls.walk({x:17.6,z:68.57});
 await page.locator('#phoneClose').click();await page.locator('#phoneLauncher').click();
 await page.locator('[data-coach="app.activities"]').click();
 await page.locator('[data-coach="activity.activities"]').click();
 await page.locator('[data-coach="life.cafe.view"]').first().click();
 const response=page.waitForResponse(r=>r.url().endsWith('/v1/life')&&r.request().method()==='POST'&&r.request().postDataJSON()?.action==='join');
 const [joined]=await Promise.all([response,page.locator('[data-coach="life.cafe.join"]').click()]);
 const activity=await joined.json();assert.equal(joined.status(),200);assert.equal(activity.ok,true);
 await page.waitForFunction(()=>[...(window.__hp.experience?.tried??[])].includes('cafe-opera'),null,{timeout:20000});
 await page.getByRole('button',{name:'Rời hoạt động',exact:true}).waitFor();
 await page.screenshot({path:out+'/newcomer-first-activity.png'});
 await page.getByRole('button',{name:'Rời hoạt động',exact:true}).click();
 await page.waitForFunction(()=>!__hp.pState.sit,null,{timeout:15000});
 await page.locator('#phoneClose').click();await page.locator('.hud-objective-open').click();
 return {online:true,chapter1Claimed:true,entry:'Story messages → Xem chỗ Trải nghiệm → map card → real walking → cafe join',first,details,notebook,activity:{point:'opera-tea',status:joined.status(),ok:activity.ok,tried:'cafe-opera'}};
}
