import assert from 'node:assert/strict';
import fs from 'node:fs';
import {openGame} from './launch.mjs';
const out='C:/Users/Admin/hp-world-work/phaseD/c2/c2a-evidence/intro';
fs.mkdirSync(out,{recursive:true});
const g=await openGame({port:10200,quality:'lite'}),result={continuousCertified:false};
try{
 const p=g.pg;
 await p.waitForFunction(()=>window.__hp?.resident);
 await p.evaluate(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();});
 result.before=await p.evaluate(()=>({task:__hp.resident.taskText,done:__hp.resident.progress.state.done}));
 await p.keyboard.down('w');try{await p.waitForTimeout(5000);}finally{await p.keyboard.up('w');}
 result.after=await p.evaluate(()=>({task:__hp.resident.taskText,done:__hp.resident.progress.state.done}));
 assert.equal(result.after.done.walk,'done','real keyboard walking completes the first S30 lesson');
 await p.evaluate(async()=>{(await import('/js/phone/registry.js')).openPhone('resident-guide');});
 await p.locator('[data-coach="resident.step.keys"]').waitFor({state:'attached'});
 result.catalog=await p.evaluate(async()=>{
  const {STEPS}=await import('/js/coach/catalog.js');return {steps:STEPS.length,plannedMinutes:STEPS.reduce((s,v)=>s+v.minutes,0),disconnected:STEPS.filter(s=>!s.connected).map(s=>s.id),disabled:[...document.querySelectorAll('[data-coach^="resident.step."]:disabled')].map(e=>e.dataset.coach)};
 });
 for(const id of result.catalog.disconnected)assert.ok(result.catalog.disabled.includes('resident.step.'+id));
 result.fullCourseBlockers=result.catalog.disconnected;
 await p.screenshot({path:out+'/guide-vi.png'});
 await p.evaluate(async()=>{(await import('/js/i18n.js')).setLang('en');});
 assert.match(await p.locator('#phone').innerText(),/Guide|New resident/);
 await p.screenshot({path:out+'/guide-en.png'});
 result.errors=g.errors;assert.deepEqual(g.errors,[]);
}finally{fs.writeFileSync(out+'/result.json',JSON.stringify(result,null,2));await g.close();}
