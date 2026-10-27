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
export async function verifyNewcomer(page,out){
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
 await page.screenshot({path:out+'/newcomer-first-experience.png'});
 await page.locator('#phoneClose').click();
 await page.locator('.hud-objective-open').click();
 return {online:true,chapter1Claimed:true,entry:'Story messages → Xem chỗ Trải nghiệm → first real map card',first,details,notebook};
}
