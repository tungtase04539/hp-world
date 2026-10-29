import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {openGame} from './launch.mjs';
import {serveActivities} from './act_overlay_host.mjs';
import {reference} from './act_style_a_reference.mjs';

const port=Number(process.env.ACT_A_PORT||16941);
const out=process.env.ACT_A_OUT||'C:/Users/Admin/hp-world-work/phaseD/ui3/act-style-a';
fs.mkdirSync(out,{recursive:true});
const report={method:'Real WebGL game and production activity DOM; only position and VN morning wall clock are QA fixtures. No activity results injected.',runs:[]};
const host=await serveActivities({port});let g;
const save=()=>fs.writeFileSync(path.join(out,'browser-final.json'),JSON.stringify(report,null,2));
try{
 for(const mobile of process.argv.includes('--pc-only')?[false]:[false,true]){
  console.log('Starting',mobile?'phone':'pc');
  g=await openGame({port,quality:'lite',mobile,viewport:mobile?{width:390,height:844}:{width:1280,height:720},seed:314159,blockServiceWorkers:true,extra:'&assetsrc=pages&qaTier=2&time=12&timefreeze=1',initialStorage:{'hp3d.coach.enabled':'false'},beforeNavigate:async page=>{
   page.on('pageerror',e=>console.error(e.message));
   // Install before createSoloLife captures Date.now; RAF/performance stay native.
   await page.addInitScript(()=>{const NativeDate=Date,offset=NativeDate.parse('2026-10-25T06:00:00+07:00')-NativeDate.now();globalThis.Date=class extends NativeDate{constructor(...args){super(...(args.length?args:[NativeDate.now()+offset]));}static now(){return NativeDate.now()+offset;}};});
  }});
  assert.ok(g.hpReadyMs,JSON.stringify(g.errors));await g.cleanUI();const p=g.pg;
  await p.evaluate(()=>{
   document.getElementById('rotateDismiss')?.click();document.querySelector('[data-coach="resident.later"]')?.click();
  });
  const run={mobile,tier:g.tier,gpu:g.gpu,checks:[],errors:g.errors,failedResponses:g.failedResponses};report.runs.push(run);save();
  const open=async id=>{
   await p.evaluate(async id=>{(await import('/js/ui3/activity-overlay.js')).closeActivity();const point=__hp.life.points.find(p=>p.id===id);__hp.teleport(point.x-1.5,point.z+2,.2,0,6);await new Promise(r=>setTimeout(r,350));__hp.life.open(id);},id);
   await p.locator('#activityOverlay[open]').waitFor();await p.waitForTimeout(200);
  };
  for(const theme of ['day','night']){
   await p.evaluate(theme=>{__hp.setTime(theme==='day'?.5:22/24);hp3dTheme.setMode('auto');},theme);
   for(const [kind,id]of [['cafe','opera-tea'],['shuttle','shuttle-opera'],['exercise','exercise-lake']]){
    await open(id);console.log(mobile?'phone':'pc',theme,kind);
    if(kind==='cafe'){
     if(await p.locator('[data-action=join]').count())await p.locator('[data-action=join]').click();
     await p.waitForFunction(()=>__hp.life.states.get('opera-tea')?.you>=0);
     const old=await p.evaluate(()=>__hp.life.states.get('opera-tea').balance);
     const choice=await p.locator('.act-life-drink:not(:disabled)').first().getAttribute('data-action');
     const price=await p.evaluate(async action=>(await import('/js/shared/life.js')).DRINKS.find(d=>'drink-'+d.id===action).price,choice);
     await p.locator(`[data-action="${choice}"]`).click();assert.equal(await p.evaluate(()=>__hp.life.states.get('opera-tea').balance),old);await p.locator('[data-action=order]').click();await p.waitForFunction(({old,price})=>__hp.life.states.get('opera-tea').balance===old-price,{old,price});
     run.checks.push(theme+': actual seat/order debits '+price);
    }else if(kind==='exercise'){
     if(await p.locator('[data-action=exercise]').isVisible())await p.locator('[data-action=exercise]').click();
     await p.waitForFunction(()=>__hp.life.states.get('exercise-lake')?.progress?.exercise?.point==='exercise-lake');
     await p.evaluate(()=>new Promise(resolve=>{
      const ex=__hp.life.states.get('exercise-lake').progress.exercise,delay=1000-((Date.now()-ex.start)%1000);
      setTimeout(()=>{document.querySelector('.act-shrink').dispatchEvent(new KeyboardEvent('keydown',{key:' ',code:'Space',bubbles:true,cancelable:true}));resolve();},delay);
     }));
     await p.waitForFunction(()=>__hp.life.states.get('exercise-lake').progress.exercise.hits>0);
     run.checks.push(theme+': Space from header increments actual exercise hits');
    }else{
     if(await p.locator('[data-action=join]').count())await p.locator('[data-action=join]').click({timeout:6000});
     await p.waitForFunction(()=>__hp.life.states.get('shuttle-opera')?.you>=0,null,{timeout:6000});
     let hit=false;
     for(let i=0;i<4&&!hit;i++){
      await p.evaluate(()=>new Promise(resolve=>{
       const f=__hp.life.states.get('shuttle-opera').flight;
       setTimeout(()=>{document.querySelector('[data-action=kick]').dispatchEvent(new PointerEvent('pointerdown',{button:0,bubbles:true,cancelable:true}));resolve();},Math.max(0,f.at+1600-Date.now()));
      }));
      await p.waitForTimeout(100);hit=await p.evaluate(()=>__hp.life.states.get('shuttle-opera').hits>0);
     }
     assert.ok(hit,'actual shuttle hit');run.checks.push(theme+': pointerdown kicks actual flight; fallback NPC seat');
    }
    await p.waitForTimeout(100);
    const prefix=`${mobile?'phone':'pc'}-${theme}-${kind}`;
    await p.locator('#activityOverlay').evaluate(e=>e.scrollTop=0);
    await p.screenshot({path:path.join(out,prefix+'.png'),scale:'css'});
    const footer=await p.locator('.act-life-bottom').boundingBox();assert.ok(footer.y>=0&&footer.y+footer.height<=(mobile?844:720)+1,'footer stays in viewport');
    if(mobile){await p.locator('.act-life-content').evaluate(e=>e.scrollTop=e.scrollHeight);await p.screenshot({path:path.join(out,prefix+'-details.png'),scale:'css'});await p.locator('.act-life-content').evaluate(e=>e.scrollTop=0);}
    const bounds=await p.locator('#activityOverlay').evaluate(e=>{const r=e.getBoundingClientRect();return{x:r.x,y:r.y,w:r.width,h:r.height,scroll:e.scrollWidth,client:e.clientWidth};});
    assert.ok(bounds.x>=0&&bounds.w<=(mobile?390:1280)&&bounds.scroll<=bounds.client+1,JSON.stringify(bounds));
    if(mobile)assert.equal(bounds.w,366);
    const targets=await p.locator('.act-life-content button:visible').evaluateAll(list=>list.map(e=>({action:e.dataset.action,w:e.getBoundingClientRect().width,h:e.getBoundingClientRect().height})));
    assert.ok(targets.every(r=>r.w>=44&&r.h>=44),JSON.stringify(targets));run.checks.push({prefix,bounds,targets});save();
    if(kind==='cafe'){await p.locator('.act-life-details summary').click();await p.locator('[data-action=leave]').click();await p.waitForFunction(()=>__hp.life.states.get('opera-tea')?.you<0);console.log('Cafe left');}
   }
  }
  await p.emulateMedia({reducedMotion:'reduce'});
  await p.waitForTimeout(100);assert.equal(await p.locator('.act-life-shell').getAttribute('data-reduced'),'true');
  assert.equal(await p.locator('.act-life-pulse').evaluate(e=>getComputedStyle(e,'::before').animationName),'none');
  assert.deepEqual(g.errors,[]);assert.deepEqual(g.failedResponses,[]);
  const ref=await g.ctx.newPage();
  for(const name of mobile?['PhoneCafe']:['Cafe','Shuttle','Exercise'])await reference(ref,{name,base:`http://127.0.0.1:${port}`,out:path.join(out,name+'-reference.png'),width:mobile?390:1440,height:mobile?844:900});
  await ref.close();
  await g.close();g=null;save();
 }
 report.ok=true;
}catch(e){report.error=e.stack;if(g){report.failure=await g.pg.evaluate(()=>({pos:{x:__hp.pState.pos.x,z:__hp.pState.pos.z},sit:__hp.pState.sit,states:[...__hp.life.states],text:document.querySelector('#activityOverlay')?.textContent})).catch(()=>null);await g.pg.screenshot({path:path.join(out,'failure.png')}).catch(()=>{});}throw e;}
finally{save();await g?.close();await new Promise(r=>host.close(r));}
