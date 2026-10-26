import {openGame} from './launch.mjs';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
const out='C:/Users/Admin/hp-world-work/phaseD/mech/build-8';
await fs.mkdir(out,{recursive:true});
const phase=process.argv[2]||'after',results=JSON.parse(await fs.readFile(`${out}/${phase}.json`,'utf8').catch(()=>'[]'));
for(const mobile of [false,true]){
 const label=mobile?'phone':'pc';
 if(process.env.HPW_MECH8_DEVICE&&process.env.HPW_MECH8_DEVICE!==label)continue;
 const g=await openGame({port:11660,quality:'lite',mobile,software:process.env.HPW_MECH8_SOFTWARE==='1',viewport:mobile?{width:390,height:844}:{width:1365,height:900},extra:'&net=off',initialStorage:{'hp3d.coach.enabled':'off'}});
 try{
  if(g.errors.length)throw Error(g.errors.join('\n'));
  if(mobile&&await g.pg.locator('#rotateDismiss').isVisible())await g.pg.locator('#rotateDismiss').tap();
  await g.pg.evaluate(async()=>{const {openPhone}=await import('/js/phone/registry.js');openPhone('maps');});
  await g.pg.waitForTimeout(1000);
  await g.pg.screenshot({path:`${out}/${phase}-${label}-map.png`});
  const checks=[],act=async loc=>mobile?loc.tap():loc.click();
  if(phase==='after'){
   await g.pg.evaluate(async()=>{const {openPhone}=await import('/js/phone/registry.js');openPhone('lanes');});
   await g.pg.getByText('Chưa tới điểm quan sát.',{exact:false}).waitFor();checks.push('remote clue has no observation choices');
   await g.pg.screenshot({path:`${out}/after-${label}-clue.png`});
   // Explicit position fixture; board interaction and phone choices remain real inputs.
   await g.pg.evaluate(async()=>{const {LANDMARKS}=await import('/js/landmarks.js');const lm=LANDMARKS.find(l=>l.id==='station');window.__hp.teleport(lm.x,lm.z);});
   await g.pg.waitForTimeout(1800);
   const choices=g.pg.locator('.mech8-clue .pc-btn');
   await act(choices.nth(1));await g.pg.getByText('Chưa khớp.',{exact:false}).waitFor();
   await act(choices.nth(0));await g.pg.getByText('Đúng dấu hiệu!',{exact:false}).waitFor();checks.push('wrong feedback, retry and correct cue');
   await g.pg.screenshot({path:`${out}/after-${label}-observed.png`});
   await act(g.pg.getByRole('button',{name:'Cất điện thoại để quan sát',exact:true}));
   if(mobile)await g.pg.locator('#ctxBtn').tap();else await g.pg.keyboard.press('KeyE');
   await g.pg.waitForFunction(()=>!document.getElementById('infoPanel').classList.contains('hidden'));
   await g.pg.waitForFunction(()=>JSON.parse(localStorage.getItem('hp3d.map2.v1')).exploration.read.includes('station'));
   checks.push('real board interaction completes observation once');
   await act(g.pg.locator('#infoClose'));
   await g.pg.evaluate(async()=>{const {openPhone}=await import('/js/phone/registry.js');openPhone('lanes');});
   await g.pg.getByText('1/3 · manh mối đã giải',{exact:true}).waitFor();
   await g.pg.screenshot({path:`${out}/after-${label}-solved.png`});
   const saved=await g.pg.evaluate(()=>JSON.parse(localStorage.getItem('hp3d.map2.v1')));
   assert.deepEqual(saved.exploration.read,['station']);
   assert.ok(saved.exploration.cells.length>0);checks.push('map and clue persisted in existing key');
   const passport=await g.pg.evaluate(()=>JSON.parse(JSON.parse(localStorage.getItem('hp3d.quest3.v1')).payload).passport);
   assert.equal(passport.filter(id=>id==='station').length,1);checks.push('existing solo passport received exactly one station stamp');
   if(!mobile){
    const images=await g.pg.evaluate(async()=>{
     const {drawBase}=await import('/js/map2/render.js'),{ROADS_DT}=await import('/js/mapdata.js'),{createExploration}=await import('/js/map2/exploration.js');
     const road=ROADS_DT.find(r=>'wh'.includes(r.c)&&r.pts.length>1&&Math.hypot(...r.pts[0])<1200);
     const [a,b]=road.pts,x=(a[0]+b[0])/2,z=(a[1]+b[1])/2,e=createExploration(),c=document.createElement('canvas');c.width=c.height=500;
     const paint=()=>{drawBase(c.getContext('2d'),500,500,x,z,160,Math.PI,true,'clean',false,e);return c.toDataURL('image/png');};
     const before=paint();e.sample({x,z},1000);return {before,after:paint()};
    });
    assert.notEqual(images.before,images.after);
    for(const [name,data] of Object.entries(images))await fs.writeFile(`${out}/lane-fixture-${name}.png`,Buffer.from(data.split(',')[1],'base64'));
    checks.push('actual map painter reveals a sampled footway segment (explicit isolated rendering fixture)');
   }
   // Accessibility: touch size, large text, landscape, bilingual copy.
   const sizes=await g.pg.locator('.mech8-book button').evaluateAll(bs=>bs.map(b=>b.getBoundingClientRect().height));
   assert.ok(sizes.every(h=>h>=52));
   await g.pg.evaluate(async()=>{const {setLang}=await import('/js/i18n.js');setLang('en');document.documentElement.dataset.pcText='large';});
   await g.pg.waitForTimeout(1000);
   await g.pg.getByRole('heading',{name:'Lanes & stamps',exact:true}).waitFor();
   assert.ok(await g.pg.locator('.mech8-book').evaluate(n=>parseFloat(getComputedStyle(n).fontSize)>=20));
   if(mobile)await g.pg.setViewportSize({width:844,height:390});
   await g.pg.screenshot({path:`${out}/after-${label}-en-large.png`});
   assert.equal(await g.pg.locator('#phoneScreen').evaluate(n=>n.scrollWidth>n.clientWidth+2),false);checks.push('52px targets, EN, large text and phone landscape');
  }
  assert.deepEqual(g.errors,[]);
  const entry={label,tier:g.tier,gpu:g.gpu,software:process.env.HPW_MECH8_SOFTWARE==='1',positionFixture:phase==='after',input:mobile?'touch':'mouse/keyboard',checks,errors:g.errors};
  const previous=results.findIndex(r=>r.label===label);if(previous>=0)results[previous]=entry;else results.push(entry);
  await fs.writeFile(`${out}/${phase}.json`,JSON.stringify(results,null,2));
 }finally{await g.close();}
}
await fs.writeFile(`${out}/${phase}.json`,JSON.stringify(results,null,2));
console.log(JSON.stringify(results));
