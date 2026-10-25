// Saved-state fixtures exercise the real coach runtime, not the whole food minigame.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { openGame } from './launch.mjs';
import { STEPS } from '../../js/coach/catalog.js';
const results=[];
for(const reload of [false,true]){
  const done={};
  for(const step of STEPS){if(step.id==='food')break;if(reload||step.id!=='linh')done[step.id]='skipped';}
  const g=await openGame({port:10138,quality:'lite',initialStorage:{
    'hp3d.resident.v1.solo':JSON.stringify({version:1,done}),
    'hp3d.progress.v1':JSON.stringify({food:reload}),
  }});
  try{
    if(!reload){
      await g.pg.evaluate(async()=>{const {completeFood}=await import('/js/quests.js');completeFood();});
      // Let the old edge observer consume the meal while another lesson is active.
      await g.pg.waitForTimeout(1000);
      assert.notEqual(await g.pg.evaluate(()=>window.__hp.resident.progress.state.done.food),'done');
      await g.pg.evaluate(()=>window.__hp.resident.signal('talk:guide'));
    }
    await g.pg.waitForFunction(()=>window.__hp.resident.progress.state.done.food==='done',{},{timeout:10000});
    const saved=await g.pg.evaluate(()=>localStorage.getItem('hp3d.progress.v1'));
    const lesson=await g.pg.evaluate(()=>{window.__hp.resident.practice('food');return window.__hp.resident.taskText;});
    await g.pg.waitForFunction(lesson=>window.__hp.resident.taskText!==lesson,lesson,{timeout:10000});
    assert.equal(await g.pg.evaluate(()=>localStorage.getItem('hp3d.progress.v1')),saved);
    assert.deepEqual(g.errors,[]);
    results.push({case:reload?'saved meal at boot':'meal before lesson',pass:true,errors:g.errors,tier:g.tier,gpu:g.gpu});
  }finally{await g.close();}
}
fs.writeFileSync(process.env.HPW_TUT_FOOD_OUT||'phaseD/tut/review_b/food-browser.json',JSON.stringify(results,null,2));
