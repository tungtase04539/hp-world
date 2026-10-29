import fs from 'node:fs';
import path from 'node:path';
import {openGame} from './launch.mjs';
const out=process.env.HPW_LIFE2_OUT||'C:/Users/Admin/hp-world-work/phaseD/ld/life2-evidence';fs.mkdirSync(out,{recursive:true});
const result={shots:[],errors:[],measurements:[]};
for(const quality of (process.env.HPW_LIFE2_QUALITY?[process.env.HPW_LIFE2_QUALITY]:['full','lite'])){
 const g=await openGame({port:Number(process.env.HPW_LIFE2_PORT||16960),quality,extra:'&time=16&timefreeze=1&weather=cold',viewport:{width:1366,height:768},mobile:process.env.HPW_LIFE2_MOBILE==='1',software:process.env.HPW_LIFE2_SOFTWARE==='1'});
 try{
  if(!g.hpReadyMs)throw Error('Game did not boot: '+g.errors.join(' | '));
  const pg=g.pg;await pg.waitForTimeout(1200);if(await pg.locator('#dialogue').isVisible().catch(()=>false))await pg.keyboard.press('Escape');
  await pg.evaluate(()=>{const d=document.querySelector('#dialogue');if(d)d.style.display='none';});
  for(const [id,x,z] of [['fish',-450,-52],['kite',0,80],['photo',40,45]].filter(([id])=>!process.env.HPW_LIFE2_ACTIVITY||process.env.HPW_LIFE2_ACTIVITY===id)){
   if(id!=='photo')await pg.evaluate(()=>window.__hp.teleport(-1056,210,Math.PI,.2,10));
   await pg.evaluate(async id=>{const {openActivity}=await import('/js/phone/activities.js');openActivity('thu-vui',{leisure:id});},id);
   await pg.locator('#activityOverlay').waitFor({state:'visible'});
   if(id==='fish'){
    if(!await pg.locator('.hobby-gear').evaluate(e=>e.open))await pg.locator('.hobby-gear summary').click();
    await pg.getByRole('button',{name:/Mua cần/}).click();await pg.getByRole('button',{name:/Mua 5 mồi/}).click();
   }
   if(id==='kite'){await pg.locator('.hobby-shop summary').click();await pg.locator('.hobby-kite-card button').first().click();}
   await pg.evaluate(async({id,x,z})=>{(await import('/js/ui3/activity-overlay.js')).closeActivity();__hp.teleport(x,z,.28,.5,12);await new Promise(r=>setTimeout(r,200));(await import('/js/phone/activities.js')).openActivity('thu-vui',{leisure:id});},{id,x,z});
   await pg.locator('#activityOverlay[open]').waitFor();
   await pg.waitForTimeout(950);
   const sample=await pg.evaluate(async()=>{let n=0,start=performance.now();await new Promise(resolve=>{function tick(){n++;if(performance.now()-start>=2000)resolve();else requestAnimationFrame(tick);}requestAnimationFrame(tick);});return {tier:window.__hp.tier,gpu:window.__hp.gpu,fps:Math.round(n*1000/(performance.now()-start)),marketFree:window.__hp.world?.isFree?.(-1056,210,.5),fishFree:window.__hp.world?.isFree?.(-450,-52,.5),activity:document.querySelector('#activityOverlay h1')?.textContent,buttons:[...document.querySelectorAll('#activityOverlay button')].map(x=>x.textContent).slice(0,8)};});result.measurements.push({quality,id,...sample});
   if(id==='fish')await pg.locator('[data-coach="life.fish.cast"]').click();
   if(id==='kite'){
    await pg.locator('[data-coach="life.kite.fly"]').first().click();
    await pg.locator('#activityOverlay .hobby-secondary').first().waitFor();
   }
   if(id==='photo')await pg.locator('.hobby-stamp .hobby-primary').first().click();
   await pg.waitForTimeout(300);
   if(id==='photo'&&await pg.evaluate(()=>window.__hp.scene.getObjectByName('life2_kites')?.children.length||0))throw Error('kite stayed visible after switching to check-in');
   if(id!=='photo'){
    const parts=await pg.evaluate(id=>window.__hp.scene.getObjectByName(id==='fish'?'life2_fishing':'life2_kites')?.children.length||0,id);
    if(parts<2)throw Error(`${id} has no visible activity prop`);
   }
   if(id==='fish'){
    await pg.evaluate(async()=>{(await import('/js/ui3/activity-overlay.js')).closeActivity();});
    await pg.evaluate(()=>window.__hp.teleport(-450,-52,.28,.5,12));
    await pg.waitForTimeout(150);
    const sceneShot=path.join(out,`${quality}-${id}-scene.jpg`);await pg.screenshot({path:sceneShot,quality:83});result.shots.push(sceneShot);
    await pg.evaluate(async()=>{(await import('/js/phone/activities.js')).openActivity('thu-vui',{leisure:'fish'});});
    const shot=path.join(out,`${quality}-${id}.jpg`);await pg.screenshot({path:shot,quality:83});result.shots.push(shot);
    continue;
   }
   const shot=path.join(out,`${quality}-${id}.jpg`);await pg.screenshot({path:shot,quality:83});result.shots.push(shot);
   if(id==='photo')await pg.locator('.hobby-stamp .hobby-secondary').first().click();
    await pg.evaluate(async()=>{(await import('/js/ui3/activity-overlay.js')).closeActivity();});
   if(id==='kite')await pg.evaluate(()=>window.__hp.teleport(0,80,0,-.1,15));
   await pg.waitForTimeout(id==='photo'?650:250);
   const sceneShot=path.join(out,`${quality}-${id}-scene.jpg`);await pg.screenshot({path:sceneShot,quality:83});result.shots.push(sceneShot);
   if(id==='photo')await pg.keyboard.press('Escape');
  }
  result.errors.push(...g.errors.map(x=>`${quality}: ${x}`));
 }catch(e){result.errors.push(`${quality}: ${e.stack||e}`);}finally{await g.close();}
}
fs.writeFileSync(path.join(out,'result.json'),JSON.stringify(result,null,2));
const cards=result.shots.map(file=>`<figure><img src="${path.basename(file)}"><figcaption>${path.basename(file)}</figcaption></figure>`).join('');
fs.writeFileSync(path.join(out,'quick_review.html'),`<!doctype html><html lang="vi"><meta charset="utf-8"><title>LD-LIFE2</title><style>body{background:#172631;color:#f8f1db;font:16px system-ui;margin:2rem}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(340px,1fr));gap:1rem}img{width:100%}figure{margin:0}</style><h1>Thú vui phố Cảng — xem nhanh</h1><p>Full và lite: câu cá, thả diều, check-in.</p><main>${cards}</main></html>`);
console.log(JSON.stringify({shots:result.shots.length,errors:result.errors,measurements:result.measurements},null,2));
if(result.errors.length)process.exitCode=1;
