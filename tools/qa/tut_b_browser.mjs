// Focused real-feature regression. QA positioning/replay is explicit, not a full-course run.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {openGame} from './launch.mjs';
const out=new URL('../../phaseD/tut/review_b/',import.meta.url);
fs.mkdirSync(out,{recursive:true});
const results=[];
for(const mobile of [false,true]){
 const g=await openGame({port:10130,quality:'lite',mobile,viewport:mobile?{width:390,height:844}:{width:1366,height:768},extra:'&time=12&timefreeze=1'});
 const p=g.pg,device=mobile?'mobile':'desktop';
 try{
  await p.keyboard.press('Escape');
  const rotate=p.locator('#rotateDismiss');if(mobile){await rotate.waitFor({state:'visible',timeout:5000}).catch(()=>{});if(await rotate.isVisible())await rotate.click();}
  const practice=async id=>{await p.evaluate(async id=>{window.__hp.resident.practice(id);const {openPhone}=await import('/js/phone/registry.js');openPhone();},id);};
  const shot=async id=>{await p.waitForTimeout(250);await p.screenshot({path:new URL(`${device}-${id}.png`,out).pathname.replace(/^\/([A-Za-z]:)/,'$1')});};
  let at=Date.now();await practice('home-enter');await p.locator('[data-coach="app.home"]').click();await shot('home-enter');await p.locator('[data-coach="home.enter"]').click();await p.waitForSelector('.homeRoom');
  assert.equal(await p.evaluate(()=>window.__hp.home.active),true);
  results.push({device,step:'home-enter',seconds:(Date.now()-at)/1000,mode:'replay with real input',pass:true});
  await p.evaluate(async()=>{window.__hp.resident.practice('home-place');const {openPhone}=await import('/js/phone/registry.js');openPhone('home');});
  await p.getByLabel('Chọn đồ nội thất').selectOption('home_plant');await shot('home-place');await p.locator('[data-coach="home.place"]').click();
  await p.waitForFunction(()=>window.__hp.home.snapshot.layout.some(x=>x.item==='home_plant'));
  await p.evaluate(async()=>{const {closePhone}=await import('/js/phone/registry.js');closePhone();await window.__hp.home.leave();});
  for(const kind of ['shop','mall']){
   at=Date.now();await p.evaluate(kind=>{window.__hp.resident.practice('interior-'+kind);const place=window.__hp.interior.places.find(x=>x.kind===kind);window.__hp.teleport(place.x,place.z);},kind);
   await shot('interior-'+kind);
   // Position setup bypasses travel only; the normal interaction key enters the room.
   await p.waitForTimeout(700);await p.keyboard.press('e');await p.waitForFunction(kind=>window.__hp.interior.snapshot?.place.kind===kind,kind,{timeout:10000});
   await shot('inside-'+kind);results.push({device,step:'interior-'+kind,seconds:(Date.now()-at)/1000,qaPositioning:true,pass:true});await p.evaluate(()=>window.__hp.interior.leave());
  }
  await practice('quan-open');await p.evaluate(()=>window.__hp.teleport(-1060,210));await p.locator('[data-coach="app.quan"]').click();
  await p.locator('[data-coach="quan.name"]').fill('Góc Phố');await p.getByLabel('Món chính').selectOption('banh_mi_cay');await shot('quan-open');await p.locator('[data-coach="quan.open"]').click();
  await p.locator('[data-coach="quan.ingredients"]').click();await p.waitForTimeout(300);
  await p.evaluate(()=>window.__hp.resident.practice('quan-cook'));await shot('quan-cook');await p.locator('[data-coach="quan.cook"]').click();
  for(let i=0;i<3;i++)await p.locator('[data-coach="quan.prepare"]').click();
  await p.waitForFunction(()=>JSON.parse(localStorage.getItem('hp3d.quan.solo.v1')).stall.stock===1);
  results.push({device,step:'quan-cook',dish:'banh_mi_cay',pass:true});
  await practice('photo');await p.locator('[data-coach="app.photo"]').click();await p.locator('[data-coach="photo.open"]').click();await shot('photo');
  const download=p.waitForEvent('download');await p.locator('[data-coach="photo.camera"]').click();await download;
  results.push({device,step:'photo',pass:true});assert.deepEqual(g.errors,[]);
 }finally{results.push({device,errors:g.errors,tier:g.tier,gpu:g.gpu});fs.writeFileSync(new URL('feature-browser.json',out),JSON.stringify(results,null,2));await g.close();}
}
