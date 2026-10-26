import fs from 'node:fs';
import assert from 'node:assert/strict';
import {openGame} from './launch.mjs';
const out='C:/Users/Admin/hp-world-work/phaseD/mech/build-1';
fs.mkdirSync(out,{recursive:true});
const phase=process.argv[2]||'after',results=[];
for(const mobile of [false,true]){
 const label=mobile?'phone':'pc';
 const g=await openGame({port:11520,quality:'lite',mobile,viewport:mobile?{width:390,height:844}:{width:1366,height:768},initialStorage:{'hp3d.life2.solo.v1':JSON.stringify({coins:40000,items:{life2_rod:1,life2_bait:20,life2_bait_grain:20},stamps:[],daily:{day:'',earned:0}})}});
 try{
  assert.ok(g.hpReadyMs,'game boot');const p=g.pg;
  if(mobile){await p.locator('#rotateDismiss').waitFor({state:'visible'});await p.locator('#rotateDismiss').tap();}
  await p.evaluate(async()=>{document.querySelector('#dialogue')?.style.setProperty('display','none');window.__hp.teleport(-450,-52,0,.2,10);const {openPhone}=await import('/js/phone/registry.js');openPhone('activities',{activity:'thu-vui'});});
  const press=async locator=>mobile?locator.tap():locator.click();
  await press(p.getByRole('button',{name:'Thả mồi',exact:true}));
  await p.screenshot({path:`${out}/${phase}-${label}-wait.png`});
  if(phase!=='before'){
   assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('hp3d.experience.tried.v1')||'[]').includes('fish-tambac')),false);
   await p.locator('.life2-bob[data-phase="nibble"]').waitFor();
   await press(p.locator('[data-coach="life.fish.cast"]'));
   await p.getByText('Giật sớm: phao mới nhấp nhẹ. Đợi phao chìm rồi thử lại.',{exact:true}).first().waitFor();
   await p.screenshot({path:`${out}/${phase}-${label}-early.png`});
   await press(p.getByRole('button',{name:'Thả mồi',exact:true}));
   await p.locator('.life2-bob[data-phase="bite"]').waitFor();
   await p.screenshot({path:`${out}/${phase}-${label}-bite.png`});
   if(mobile)await press(p.locator('[data-coach="life.fish.cast"]'));else await p.locator('[data-coach="life.fish.cast"]').press('Enter');
   await p.locator('.life2-result[data-caught="true"]').waitFor();
   assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('hp3d.experience.tried.v1')||'[]').includes('fish-tambac')),true);
   await p.waitForTimeout(3100);
   await p.screenshot({path:`${out}/${phase}-${label}-caught.png`});
   assert.equal(await p.locator('.life2-result[data-caught="true"]').count(),1);
   await press(p.getByRole('button',{name:'Thả mồi',exact:true}));
   await p.locator('.life2-bob[data-phase="expired"]').waitFor();
   await press(p.locator('[data-coach="life.fish.cast"]'));
   await p.locator('.life2-result[data-caught="false"]').waitFor();
   await p.screenshot({path:`${out}/${phase}-${label}-late.png`});
   await p.getByLabel('Chọn mồi').selectOption('life2_bait_grain');
   await press(p.getByRole('button',{name:'Thả mồi',exact:true}));
   await p.evaluate(async()=>{const {closePhone}=await import('/js/phone/registry.js');closePhone();});
   await p.screenshot({path:`${out}/${phase}-${label}-scene.png`});
   assert.equal(await p.evaluate(()=>window.__hp.scene.getObjectByName('life2_fishing').children.length),3);
   await p.evaluate(async()=>{const {openPhone}=await import('/js/phone/registry.js');openPhone('activities',{activity:'thu-vui'});});
   await p.locator('.life2-bob[data-phase="bite"]').waitFor();
   await press(p.locator('[data-coach="life.fish.cast"]'));
   await p.locator('.life2-result[data-caught="true"]').waitFor();
   await press(p.getByRole('button',{name:'Thả mồi',exact:true}));
   await press(p.locator('[data-coach="life.fish.cast"]'));
   await p.locator('.life2-result[data-caught="false"]').waitFor();
   const saved=await p.evaluate(()=>JSON.parse(localStorage.getItem('hp3d.life2.solo.v1')));
   assert.equal(saved.fishingRounds,5);assert.equal(saved.items.life2_bait,17);assert.equal(saved.items.life2_bait_grain,18);assert.equal(saved.cast,null);
   results.push({label,rounds:5,catches:2,misses:3,keyboard:!mobile,baitConsumed:5});
  }
  results.push({label,input:mobile?'touch':'mouse',tier:g.tier,gpu:g.gpu,errors:g.errors});assert.deepEqual(g.errors,[]);
 }catch(error){results.push({label,error:String(error)});throw error;}
 finally{fs.writeFileSync(`${out}/${phase}.json`,JSON.stringify(results,null,2));await g.close();}
}
fs.writeFileSync(`${out}/${phase}.json`,JSON.stringify(results,null,2));
console.log(results);
