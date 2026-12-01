// Full rendered UI against the disposable production Compose. Positions are
// fixtures; elapsed delivery time, dialogue decisions and receipts are real.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {quest3PublicPoints} from '../../server/src/game/quest3_world.js';
import {questNpcPublicPoints} from '../../js/quest_mapbridge.js';
import {capturePhoneNet} from './ov5_net.mjs';
const read=name=>JSON.parse(fs.readFileSync(`content/dot3q/${name}.json`,'utf8'));
export async function verifyOptionalContent({pages,fixture,db,out,relocate}) {
 const points=quest3PublicPoints(),npcs=questNpcPublicPoints(read('npcs').npcs,Object.fromEntries(points.map(p=>[p.id,p])));
 const point=t=>t?.npcId?npcs[t.npcId]:points.find(p=>p.id===t?.landmarkId);
 const evidence={method:'All 63 live optional quests via rendered production story UI and HTTP/PG receipts. Local signed identity, completed legacy onboarding, funds and accepted positions are fixtures. No quest/reward/clock injection; delivery minimum elapsed time is respected. Not a world-travel or income-duration claim.',clients:[],http:[],started:new Date().toISOString()};
 const save=()=>fs.writeFileSync(path.join(out,'optional-ui.json'),JSON.stringify(evidence,null,2));
 save();
 for(const p of pages){await capturePhoneNet(p);if(await p.evaluate(()=>__hp.interior.active))await p.getByRole('button',{name:'Ra phố',exact:true}).click();}
 try {
 const outcomes=await Promise.allSettled([['side',0,'vi'],['weekly',1,'en'],['daily',2,'en'],['season',3,'vi']].map(async([family,i,language])=>{
  const p=pages[i],mobile=i>=2,id=fixture.tokens[i].account.id;
  const row={family,client:i+1,mobile,language,quests:[]};evidence.clients.push(row);save();
  await p.evaluate(async l=>(await import('/js/i18n.js')).setLang(l),language);
  await p.addLocatorHandler(p.locator('#rotateHint:visible'),()=>p.locator('#rotateDismiss').click());
  await p.addLocatorHandler(p.locator('#demoFeedbackDialog[open]'),()=>p.evaluate(()=>document.getElementById('demoFeedbackDialog').close()));
  const press=async l=>mobile?l.tap():l.click();
  const panel=p.locator('#story3-panel');
  const open=()=>p.evaluate(async()=>{(await import('/js/phone/registry.js')).openPhone('quests',{story:true});});
  const state=async()=>{const r=await p.evaluate(()=>ov5FeatureNet.quest3.sync());assert.equal(r.ok,true);return r.data;};
  async function command(kind,option) {
   const selector=`[data-story-action="${kind}"]${option?`[data-option-id="${option}"]`:''}`;
   const button=panel.locator(selector+':visible');
   const [r]=await Promise.all([p.waitForResponse(r=>r.url().endsWith('/v1/quest3/intent')&&r.request().method()==='POST'&&r.request().postDataJSON()?.kind===kind,{timeout:45000}),press(button.first())]);
   const body=await r.json();evidence.http.push({client:i+1,quest:r.request().postDataJSON().targetId,kind,status:r.status()});save();
   assert.equal(r.status(),200,JSON.stringify(body));
   await p.waitForTimeout(400);return body;
  }
  async function arrive(target) {
   const dest=point(target);assert.ok(dest,'public target '+JSON.stringify(target));
   await p.evaluate(async()=>(await import('/js/phone/registry.js')).closePhone());
   await relocate([i],dest);await p.waitForTimeout(1200);await open();return dest;
  }
  for(const q of read(family).quests){
   console.log('optional UI',i+1,q.id);
   await arrive(q.giver);
   await panel.locator('.u3-story-picker').evaluate(e=>e.open=true);await panel.locator(`[data-story-select="quest"][data-quest-id="${q.id}"]`).click();
   await p.waitForFunction(id=>document.querySelector('#story3-panel')?.dataset.questId===id,q.id);
   await command('start');
   let carried=null,done=false;
   for(let guard=0;guard<100;guard++){
    const progress=(await state()).progress.find(x=>x.questId===q.id&&x.status!=='claimed');
    assert.ok(progress,q.id+' active progress');
    if(progress.status==='done'){done=true;break;}
    const step=q.steps.find(s=>s.id===progress.stepId);assert.ok(step,q.id+' step');
    const dialogue=progress.choices?.dialogue;
    if(dialogue?.nodeId){
     await arrive(dialogue.target);
     await press(panel.locator('[data-story-action="choice"]:enabled').first());
     await p.waitForTimeout(700);
     continue;
    }
    const branch=step.anyOf?.find(b=>b.kind==='goto')??step;
    const target=branch.target??q.giver,dest=await arrive(target);
    // Accepted movement may complete a goto step before a redundant button
    // can be clicked. Read the real authority instead of resending old input.
    const arrived=(await state()).progress.find(x=>x.questId===q.id&&x.status!=='claimed');
    if(arrived?.stepId!==progress.stepId||arrived?.status!==progress.status)continue;
    if(branch.kind==='deliver'&&carried){
     const wait=Math.hypot(carried.point.x-dest.x,carried.point.z-dest.z)/17.6*1000-(Date.now()-carried.at)+1200;
     if(wait>0)await p.waitForTimeout(wait);
    }
    const option=branch.kind==='photo'?(branch===step?'read_board':`branch.${branch.id}.read_board`):branch===step?undefined:`branch.${branch.id}`;
    await command(branch.kind,option);
    if(branch.kind==='collect')carried={point:dest,at:Date.now()};
   }
   assert.ok(done,q.id+' completes');
   await p.screenshot({path:path.join(out,`optional-${q.id}.png`)});
   const paid=await command('claim');
   assert.ok(paid.progress.some(x=>x.questId===q.id&&x.status==='claimed'),q.id+' durable claim');
   const stored=await db.one("SELECT status FROM game.quest_progress WHERE account_id=$1 AND quest_id=$2 ORDER BY updated_at DESC LIMIT 1",[id,q.id]);
   assert.equal(stored.status,'claimed');row.quests.push({id:q.id,status:stored.status});save();
  }
  row.status='PASS';save();
 }));
 const failures=outcomes.filter(r=>r.status==='rejected');
 if(failures.length)throw new AggregateError(failures.map(r=>r.reason),'Optional UI failures: '+failures.map(r=>r.reason.message).join('; '));
 assert.equal(evidence.clients.reduce((n,c)=>n+c.quests.length,0),63);
 const query=()=>db.query("SELECT account_id,quest_id,status,step_id,choices FROM game.quest_progress WHERE quest_id LIKE 'side.%' OR quest_id LIKE 'daily.%' OR quest_id LIKE 'weekly.%' OR quest_id LIKE 'season.%' ORDER BY account_id,quest_id");
 const before=(await query()).rows;
 const r=spawnSync('docker',['compose','-p',process.env.ONLINE_VERIFY_FEATURE_PROJECT||'hp-ov5-features','-f',path.join(fixture.scratch,'compose.json'),'restart','game'],{encoding:'utf8',windowsHide:true,timeout:120000});assert.equal(r.status,0,'content server restart');
 for(const p of pages)await p.waitForFunction(()=>__hp.net.status().conn==='live',null,{timeout:60000});
 assert.deepEqual((await query()).rows,before);
 evidence.restartPreservesAll63=true;evidence.status='PASS';save();
 }catch(e){evidence.failure=e.stack;evidence.status='FAIL';for(const [i,p]of pages.entries()){evidence.clients.find(c=>c.client===i+1).lastText=await p.locator('#story3-panel').innerText().catch(()=>null);await p.screenshot({path:path.join(out,`optional-failure-${i+1}.png`)}).catch(()=>{});}save();throw e;}
}
