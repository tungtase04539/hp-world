import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import sharp from '../../server/node_modules/sharp/dist/index.mjs';
import {openGame} from './launch.mjs';
import {serveActivities} from './act_overlay_host.mjs';

const port=Number(process.env.ACT_COMPACT_PORT||17761),out=path.resolve(process.env.ACT_COMPACT_OUT||'C:/Users/Admin/hp-world-work/act-compact-out/checks');
fs.mkdirSync(out,{recursive:true});
const host=await serveActivities({port}),report={method:'Real game with HUD enabled, mixed saved collapsed/expanded preferences, no cleanUI. Native modal focus, CSS restoration and frozen-frame pixel comparisons. QA temporarily queues main-world RAF callbacks while two screenshots export the same city frame, then resumes the queued callbacks. Product source/render loop and wall clock stay unchanged.',runs:[]};let g;
const save=()=>fs.writeFileSync(path.join(out,'checks.json'),JSON.stringify(report,null,2));
const outside='body>:not(#scene,#activityOverlay,#coach-overlay,#mpOver,#mpGone,script,style,link)';
function hud(){return {prefs:localStorage.getItem('hp3d.hud.v1.solo'),objectiveCompact:document.getElementById('hud-objective')?.classList.contains('is-compact'),groups:[...document.querySelectorAll('.hud-group')].map(e=>({id:e.id,collapsed:e.classList.contains('is-folded'),hidden:e.hidden,bodyInert:document.getElementById(e.id+'-body')?.inert,bodyAriaHidden:document.getElementById(e.id+'-body')?.getAttribute('aria-hidden'),expanded:e.querySelector('button')?.getAttribute('aria-expanded'),visibility:getComputedStyle(e).visibility,display:getComputedStyle(e).display}))};}
try{
 for(const viewport of [{width:1280,height:720},{width:390,height:844}]){
  g=await openGame({port,quality:'lite',viewport,mobile:viewport.width<701,blockServiceWorkers:true,extra:'&assetsrc=pages&time=12&timefreeze=1',initialStorage:{'hp3d.coach.enabled':'off','hp3d.hud.v1.solo':JSON.stringify({auto:false,collapsed:{left:true,map:true,top:false,bottom:true},manual:{left:true,map:true,top:true,bottom:true}})}});
  assert.ok(g.hpReadyMs,JSON.stringify(g.errors));const p=g.pg;
  await p.waitForTimeout(1500);
  await p.evaluate(async()=>{document.getElementById('rotateDismiss')?.click();document.querySelector('[data-coach="resident.later"]')?.click();(await import('/js/ui.js')).closeDialogue();__hp.coach?.clear();});
  for(const theme of ['day','night']){
   await p.evaluate(theme=>{__hp.setTime(theme==='day'?.5:22/24);hp3dTheme.setMode(theme);},theme);
   const row={viewport,theme,tier:g.tier,gpu:g.gpu};report.runs.push(row);
   row.before=await p.evaluate(hud);assert.ok(row.before.groups.some(e=>e.display!=='none'&&e.visibility==='visible'),'HUD must be enabled before opening');
   assert.ok(row.before.groups.some(e=>e.collapsed)&&row.before.groups.some(e=>!e.collapsed),'fixture must contain actual collapsed and expanded groups');
   await p.screenshot({path:path.join(out,`${viewport.width}-${theme}-hud-before.png`),scale:'css'});
   await p.evaluate(async()=>{const point=__hp.life.points.find(p=>p.id==='opera-tea');__hp.teleport(point.x-1.5,point.z+2,.2,0,6);await new Promise(r=>setTimeout(r,220));__hp.life.open(point.id);});
   await p.locator('#activityOverlay[open]').waitFor();await p.waitForTimeout(180);
   row.hidden=await p.locator(outside).evaluateAll(list=>list.flatMap(e=>[e,...e.querySelectorAll('*')]).filter(e=>!['SCRIPT','STYLE','LINK'].includes(e.tagName)).every(e=>getComputedStyle(e).visibility==='hidden'));
   assert.ok(row.hidden,'all outside DOM HUD, including descendant visibility overrides');
   row.focusLeaks=await p.locator(outside).evaluateAll(list=>list.flatMap(e=>[e,...e.querySelectorAll('button,a,input,select,[tabindex]')]).filter(e=>{e.focus({preventScroll:true});return document.activeElement===e;}).map(e=>e.id));assert.deepEqual(row.focusLeaks,[]);
   for(let i=0;i<12;i++){await p.keyboard.press('Tab');assert.equal(await p.evaluate(()=>document.activeElement===document.body||document.getElementById('activityOverlay').contains(document.activeElement)),true);}
   // Freeze one rendered scene so that traffic cannot create false pixel changes.
   await p.evaluate(()=>{window.__compactRAF={raf:requestAnimationFrame,cancel:cancelAnimationFrame,queue:new Map(),id:1};window.requestAnimationFrame=fn=>{const id=__compactRAF.id++;__compactRAF.queue.set(id,fn);return id;};window.cancelAnimationFrame=id=>{if(!__compactRAF.queue.delete(id))__compactRAF.cancel(id);};});await p.waitForTimeout(100);
   const first=await p.screenshot({path:path.join(out,`${viewport.width}-${theme}-hud-hidden.png`),scale:'css'});
   await p.evaluate(css=>{const e=document.createElement('style');e.id='qa-hud-knockout';e.textContent=css;document.head.append(e);},outside+','+outside+' *{visibility:hidden!important;opacity:0!important;transition:none!important}');
   const second=await p.screenshot({path:path.join(out,`${viewport.width}-${theme}-hud-knockout.png`),scale:'css'});
   const rect=await p.locator('#activityOverlay').boundingBox();
   await p.evaluate(()=>{document.getElementById('qa-hud-knockout').remove();window.requestAnimationFrame=__compactRAF.raf;window.cancelAnimationFrame=__compactRAF.cancel;for(const fn of __compactRAF.queue.values())requestAnimationFrame(fn);delete window.__compactRAF;});
   const a=await sharp(first).resize(viewport.width,viewport.height).removeAlpha().raw().toBuffer({resolveWithObject:true}),b=await sharp(second).resize(viewport.width,viewport.height).removeAlpha().raw().toBuffer();
   let compared=0,different=0;for(let y=0;y<a.info.height;y++)for(let x=0;x<a.info.width;x++){
    if(x>rect.x-24&&x<rect.x+rect.width+24&&y>rect.y-24&&y<rect.y+rect.height+24)continue;
    compared++;const i=(y*a.info.width+x)*3;if(Math.max(Math.abs(a.data[i]-b[i]),Math.abs(a.data[i+1]-b[i+1]),Math.abs(a.data[i+2]-b[i+2]))>2)different++;
   }
   row.outsidePixels={compared,different};assert.equal(different,0,'no HUD pixels outside the panel');
   await p.locator('.act-shrink').click();await p.waitForTimeout(160);row.afterMinimize=await p.evaluate(hud);assert.deepEqual(row.afterMinimize,row.before);assert.equal(await p.locator('#activityMinimized').isVisible(),true);
   await p.evaluate(async()=>(await import('/js/phone/registry.js')).openPhone('activities'));await p.locator('#phone:not([hidden])').waitFor();
   row.pillHiddenForPhone=await p.locator('#activityMinimized').evaluate(e=>{e.focus();return getComputedStyle(e).visibility==='hidden'&&document.activeElement!==e;});assert.ok(row.pillHiddenForPhone,'minimised pill cannot cover or take focus from the phone');
   await p.evaluate(async()=>(await import('/js/phone/registry.js')).closePhone());assert.equal(await p.locator('#activityMinimized').isVisible(),true);
   await p.locator('#activityMinimized').click();await p.waitForTimeout(160);assert.ok(await p.locator('#activityOverlay').isVisible());
   await p.locator('.act-exit').click();await p.waitForTimeout(160);row.afterClose=await p.evaluate(hud);assert.deepEqual(row.afterClose,row.before);assert.equal(await p.locator('#activityMinimized').count(),0);
   await p.emulateMedia({reducedMotion:'reduce'});
   await p.evaluate(()=>__hp.life.open('opera-tea'));await p.locator('#activityOverlay[open]').waitFor();
   row.reduced=await p.locator(outside).evaluateAll(list=>list.flatMap(e=>[e,...e.querySelectorAll('*')]).every(e=>getComputedStyle(e).transitionDuration.split(',').every(s=>parseFloat(s)===0)));assert.ok(row.reduced);
   await p.evaluate(async()=>{(await import('/js/ui3/activity-overlay.js')).closeActivity();});await p.emulateMedia({reducedMotion:'no-preference'});save();
  }
  assert.deepEqual(g.errors,[]);assert.deepEqual(g.failedResponses,[]);await g.close();g=null;
 }
 report.ok=true;
}catch(error){report.error=error.stack;if(g)await g.pg.screenshot({path:path.join(out,'failure.png'),scale:'css'}).catch(()=>{});throw error;}
finally{save();await g?.close();await new Promise(r=>host.close(r));}
