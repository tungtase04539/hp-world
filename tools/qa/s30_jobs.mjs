import fs from 'node:fs';
import path from 'node:path';
import {openGame} from './launch.mjs';

const out=path.resolve(process.env.HPW_JOBS_OUT||'phaseD/story30/jobs_review');fs.mkdirSync(out,{recursive:true});
const results=[];
const fast=process.env.HPW_JOBS_FAST==='1'||process.env.HPW_FUNCTIONAL_ONLY==='1';
for(const {quality,viewport,mobile} of [{quality:'lite',viewport:{width:1366,height:768},mobile:false},{quality:'full',viewport:{width:390,height:844},mobile:true}].filter(s=>!process.env.HPW_JOBS_ONLY||s.quality===process.env.HPW_JOBS_ONLY)){
 let g;
 try{
  console.log('Opening',quality,viewport);
  g=await openGame({port:Number(process.env.HPW_S30_PORT||10520),quality,viewport,mobile,software:process.env.HPW_JOBS_SOFTWARE==='1'});const p=g.pg;
  console.log('Boot',quality,{hpReadyMs:g.hpReadyMs,startReadyMs:g.startReadyMs,errors:g.errors});
  if(!mobile)console.log('Interior anchors',await p.evaluate(()=>window.__hp.interior?.places.filter(x=>['rb-20832','rb-4191'].includes(x.id)).map(x=>x.id)));
  if(!g.hpReadyMs)throw Error('world did not become ready');
  await p.waitForFunction(()=>window.__hp?.experience?.spots?.length>0,null,{timeout:30000});
  await p.evaluate(()=>document.getElementById('titleScreen')?.remove());
  await p.evaluate(()=>document.getElementById('rotateDismiss')?.click());
  await g.cleanUI();
  const catalog=await p.evaluate(()=>window.__hp.experience.spots.map(s=>({id:s.id,x:s.x,z:s.z,kind:s.kind})));
  await p.evaluate(()=>window.dispatchEvent(new CustomEvent('hp3d:phone-open',{detail:{app:'map',layer:'experience'}})));
  await p.locator('#map2Experience').waitFor();
  const eventOpened=await p.evaluate(()=>!document.getElementById('phone').hidden&&[...document.querySelectorAll('#map2Layers button')].some(b=>/Trải nghiệm|Experiences/.test(b.textContent)&&b.getAttribute('aria-pressed')==='true'));
  if(!fast)await p.screenshot({path:path.join(out,`map-${quality}.png`)});
  await p.locator('.map2ExperienceFilters button').filter({hasText:'Cờ tướng'}).first().evaluate(el=>el.click());
  const filterOk=await p.evaluate(()=>[...document.querySelectorAll('.map2ExperienceRow')].length===1&&document.querySelector('.map2ExperienceRow')?.textContent.includes('Cờ tướng'));
  await p.locator('.map2ExperienceFilters button').filter({hasText:'Tất cả'}).first().evaluate(el=>el.click());
  const row=p.locator('.map2ExperienceRow').first();await row.click();await p.locator('#map2Place button').first().click();
  const route=await p.evaluate(()=>window.__hp.map2?.route||document.getElementById('map2Info')?.textContent);
  await p.evaluate(()=>document.getElementById('phoneClose')?.click());
  const captures=[];
  for(const [i,s] of (fast?[]:catalog.filter(s=>['cafe','chess','fish','kite','quan','mall'].includes(s.kind))).entries()){
   await p.evaluate(({x,z})=>window.__hp.teleport(x,z),s);await p.waitForTimeout(900);
   const perf=await p.evaluate(()=>({tier:window.__hp.tier,gpu:window.__hp.gpu,calls:window.__hp.renderer.info.render.calls,triangles:window.__hp.renderer.info.render.triangles,signs:[...document.querySelectorAll('.experienceSign:not([hidden])')].length,iconCount:window.__hp.experience.icons.count}));
   captures.push({id:s.id,...perf});if(!mobile)await p.screenshot({path:path.join(out,`point-${i+1}-${s.kind}.png`)});
  }
  const perfCompare=[];
  for(const [x,z,label] of (fast?[]:[[0,80,'opera'],[-1060,210,'market']])){
   await p.evaluate(({x,z})=>{window.__hp.teleport(x,z);window.__hp.experience.options.signs=false;},{x,z});await p.waitForTimeout(1200);
   const off=await p.evaluate(()=>({calls:window.__hp.renderer.info.render.calls,triangles:window.__hp.renderer.info.render.triangles}));
   await p.evaluate(()=>window.__hp.experience.options.signs=true);await p.waitForTimeout(1200);
   const on=await p.evaluate(()=>({calls:window.__hp.renderer.info.render.calls,triangles:window.__hp.renderer.info.render.triangles,signs:[...document.querySelectorAll('.experienceSign:not([hidden])')].length,iconCount:window.__hp.experience.icons.count}));
   perfCompare.push({label,off,on,tier:g.tier,gpu:g.gpu});
  }
  // A real solo LIFE command drives completion; the discovery layer only observes its result.
  await p.evaluate(()=>window.__hp.teleport(17.6,68.57));await p.waitForTimeout(600);
  await p.evaluate(()=>window.__hp.life?.open('opera-tea'));
  await p.locator('[data-coach="life.cafe.join"]').click();
  await p.waitForTimeout(800);
  await p.locator('.act-life-details summary').click();await p.locator('[data-action=leave]').click();
  await p.waitForFunction(()=>window.__hp.life.states.get('opera-tea')?.you<0,null,{timeout:10000});
  const soloTrials=[];
  if(!mobile){
   for(const trial of [{id:'chess-opera',source:'chess-opera',x:-23.49,z:107.5,button:'Ngồi chơi'},{id:'shuttle-opera',source:'shuttle-opera',x:-9,z:102,button:'Vào vòng đá cầu'}]){
    console.log('Trial start',trial.id);
    await p.evaluate(t=>{document.getElementById('phoneClose')?.click();window.__hp.teleport(t.x,t.z);window.__hp.life.open(t.source);},trial);
    let completed=false;
    for(let attempt=0;attempt<4&&!completed;attempt++){
     await p.locator('.pc-life button').filter({hasText:trial.button}).first().evaluate(el=>el.click());
     await p.waitForTimeout(1000);
     const state=await p.evaluate(()=>({tried:[...window.__hp.experience.tried],notice:document.querySelector('.life-notice')?.textContent,active:window.__hp.life.active?.id}));
     console.log('Trial state',trial.id,attempt,state);completed=state.tried.includes(trial.id);
    }
    if(!completed)throw Error('Could not complete '+trial.id);
    soloTrials.push(trial.id);
    if(trial.id==='chess-opera'){await p.getByRole('button',{name:'Tuỳ chọn',exact:true}).click();await p.getByRole('button',{name:'Bỏ ván, rời bàn',exact:true}).click();}
    else{await p.locator('.act-life-details summary').click();await p.locator('[data-action=leave]').click();}
    await p.waitForFunction(id=>window.__hp.life.states.get(id)?.you<0,trial.source,{timeout:10000});
   }
   await p.evaluate(async()=>{document.getElementById('phoneClose')?.click();window.__hp.teleport(40,45);const {openPhone}=await import('/js/phone/registry.js');openPhone('activities',{activity:'thu-vui'});});
   await p.waitForTimeout(800);
   console.log('Trial start photo-opera',await p.evaluate(()=>({x:window.__hp.pState.pos.x,z:window.__hp.pState.pos.z})));
   await p.locator('[data-coach="life.checkin.tab"]').evaluate(el=>el.click());
   await p.locator('[data-coach="life.checkin"]').first().evaluate(el=>el.click());
   await p.waitForTimeout(500);console.log('Trial state photo-opera',await p.evaluate(()=>({tried:[...window.__hp.experience.tried],notice:document.querySelector('.life2-notice')?.textContent})));
   await p.waitForFunction(()=>window.__hp.experience.tried.has('photo-opera'),null,{timeout:10000});soloTrials.push('photo-opera');
   for(const trial of [{id:'shop-opera',source:'rb-20832',x:-22.69653904544685,z:-36.520835751735994},{id:'mall-central',source:'rb-4191',x:-182.02056648741222,z:85.88553822875814}]){
    console.log('Trial start',trial.id);
    await p.evaluate(async t=>{document.getElementById('phoneClose')?.click();window.__hp.teleport(t.x,t.z);await window.__hp.interior.enter(window.__hp.interior.places.find(p=>p.id===t.source));},trial);
    await p.waitForFunction(id=>window.__hp.experience.tried.has(id),trial.id,{timeout:10000});soloTrials.push(trial.id);
    await p.evaluate(()=>window.__hp.interior.leave());
   }
  }
  const tried=await p.evaluate(()=>[...window.__hp.experience.tried]);
  results.push({quality,viewport,mobile,eventOpened,filterOk,route,cafeOk:tried.includes('cafe-opera'),soloTrials,tried,catalogCount:catalog.length,captures,perfCompare,errors:g.errors.filter(e=>!e.startsWith('console: Failed to load resource:')),resourceErrors:g.errors.filter(e=>e.startsWith('console: Failed to load resource:'))});
 }catch(error){results.push({quality,viewport,mobile,error:String(error),errors:(g?.errors||[]).filter(e=>!e.startsWith('console: Failed to load resource:'))});process.exitCode=1;}
 finally{await g?.close();}
}
fs.writeFileSync(path.join(out,'browser.json'),JSON.stringify(results,null,2));
console.log(JSON.stringify(results.map(r=>({quality:r.quality,eventOpened:r.eventOpened,cafeOk:r.cafeOk,tried:r.tried,errors:r.errors,error:r.error})),null,2));
if(results.some(r=>r.error||r.errors?.length||!r.eventOpened||!r.filterOk||!r.route||!r.cafeOk))process.exitCode=1;
